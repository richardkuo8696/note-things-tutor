# Kinema 引擎設計說明（給維護引擎的人）

操作者怎麼用請看 [OPERATOR.md](OPERATOR.md)；演員與動作清單看 [CATALOG.md](CATALOG.md)。這份講引擎**為什麼這樣做**、規則是什麼、要怎麼擴充、上架前還要做什麼。

## 定位

把「會不會畫」和「畫什麼」分開。引擎是 Blender，模型是操作 Blender 的人：模型交一份 JSON（有什麼、發生什麼），引擎負責長相、排版、動作手感、效能。好處是品質不再取決於模型當下寫的 SVG 好不好，而且規則只要在引擎修一次，所有場景一起變好。

## 檔案

```
engine/
  src/core.js      工具、緩動、主題與對比保護、畫質分級、幾何、登錄表
  src/text.js      文字排版（混排、換行、縮放）、輕量 TeX、描邊→填色書寫
  src/scene.js     節點、畫筆 Pen、時間軸編譯、排版（分區／取景／標籤避讓）、檢查 audit、通用動作
  src/player.js    Canvas 繪製、省運算、播放控制、still／embed
  src/common.js    通用演員      src/calculus.js  微積分     src/physics.js  物理
  src/logic.js     數位邏輯      src/cs.js        計概        src/linalg.js   線代
  src/describe.js  catalog／describe／validate／toolSchema
  dist/kinema.js   合併後的單一檔案（python3 engine/build.py 產生；無相依套件、無 eval）
  examples/        13 個範例場景（demo 與測試共用）
  demo/index.html  展示頁：切主題、切畫質、改 JSON
  test/run.js      無頭 Chrome 渲染測試
  tools/gen-catalog.js  由登錄表產生 CATALOG.md
```
改完 `src/` 後：`python3 engine/build.py && node engine/tools/gen-catalog.js && node engine/test/run.js`。

## 流程

```
spec ──► Scene：建節點 ─► 編譯時間軸（世界座標，跟畫面大小無關）
                         │
畫面大小／主題／畫質 ──► layout()：分區 → 自動排版 → 鏡頭取景 → 標籤避讓 → 再取景 → audit
                         │
每一幀 ──► evaluate(t)：由軌道算出每個節點的狀態（可任意跳時間）──► Player 畫到 Canvas
```
時間軸是**純函數**：`evaluate(t)` 不依賴上一幀，所以可以拖曳、倒退、輸出任一格靜態圖、在測試裡逐格掃描。

## 規則（這些是引擎的「審美」，改之前想清楚）

### 排版：怎麼保證不出界、不重疊
- **分區**：標題（上）、字幕（下，固定兩行高）、側欄（橫向放右、直向放下，寬度貼合內容）、舞台（其餘）。區與區之間有間距，內容各自只能待在自己的區。`inset` 可讓出語音鍵等介面的位置。
- **兩種座標**：世界類演員用世界座標＋鏡頭；圖表類是 px 大小、自動排開。兩者不混用，所以縮放鏡頭不會讓字變小到看不見，也不會讓表格被壓扁。
- **鏡頭取景**（`Scene.fit`）：取樣整條時間軸（約 160 個時間點），收集每個演員出現過的範圍。範圍分成「會跟鏡頭縮放的世界部分」和「固定 px 的部分（標籤、刻度字）」，用二分搜尋找出放得下的最大比例尺。放不下才整體縮小（`z`），低於 60% 會警告操作者拆場景。
- **標籤避讓**（`Scene.solveLabels`）：每個標籤在 8 個方位裡選成本最低的；成本＝跟其他演員、其他標籤重疊的面積（跨時間累加）＋出界懲罰。線狀演員（曲線、座標軸、箭頭、地面）提供沿線的小障礙物，所以標籤避開的是「線」而不是整個外框。
- **文字放不下**：先換行 → 再縮字 → 該區整體縮小。世界形狀裡的字（方塊上的質量）會縮到形狀內。
- **最後防線**：舞台有裁切；`audit()` 逐時間點檢查出界與文字重疊，結果在 `player.report`，`validate()` 會把它變成給操作者的錯誤訊息。
- **顏色**：只接受主題色名。色碼對背景對比 < 3 會換成最近的主題色（`K.color`）；填色上的字用 `K.onColor` 選對比高的。

### 連貫：怎麼讓動畫順
- 進場一律是「畫出來」：先描邊（進度 0→70%）、再填色（40%→100%）；文字逐字描邊再填色。複合演員內部有順序（先框、再線、再字）。
- 同一步的動作自動錯開 0.14 秒；開場演員依序進場；每一步做完留「閱讀時間」（依字幕長度）。
- 緩動只有一套（`K.ease`），預設 `smooth`（五次平滑）；強調是統一的「輕微放大＋外框亮一下」。
- 換內容（`retext`、`setmatrix`、`setbits`）用交叉淡化或翻面，版面預留最大尺寸，所以換字不會擠到別人。
- 鏡頭移動（`focus`）是兩個取景框之間的平滑內插。

### 真實：怎麼讓人相信
- 物理動作是運動方程式的函數軌道（`x = x₀ + v₀t + ½at²`、拋物線、`A cos ωt`），不是緩動曲線。
- `collide` 由兩者外框算出剛好接觸的時刻，碰後速度用動量守恆與恢復係數算，再加火花與短暫震動。
- 輪子的轉角＝位移 ÷ 半徑；單擺週期預設 `2π√(L/g)`；地上有影子，移動時有速度線（低畫質關閉）。
- 邏輯電路的輸出是真的算出來的，訊號依層級沿線傳遞。

## 效能：GPU／CPU 不夠時怎麼省

已經做在引擎裡的（`player.js`、`core.js` 的 `K.tiers`）：

| 手段 | 說明 |
|---|---|
| 沒動就不畫 | 停留、暫停、播完時不重畫；`requestAnimationFrame` 只在播放時跑。講解動畫大約一半時間在停留。 |
| 靜止層快取 | 繪製順序最前面那一段靜止的演員先畫到離屏畫布，之後每幀貼一張圖＋重畫在動的。 |
| 四級畫質 | `high`（2x 解析度、發光、逐字描邊、60fps）→ `mid`（1.5x、無發光）→ `low`（1x、逐字淡入、30fps、無影子／速度線、曲線取樣減半）→ `static`（不補間，每步一張畫面）。像素數 high→low 少 4 倍，是最有效的一招。 |
| 自動降級 | 依裝置核心數／記憶體猜起始畫質；播放中連續跟不上就降一級，只降不升。 |
| 看不到就停 | 捲出畫面或分頁在背景時停止；系統設定「減少動態效果」時直接用 `static`。 |
| 繪圖指令少 | 單一 Canvas、Path2D 與文字量測都有快取、靜態文字合併成整串繪製。 |

實測（無頭 Chrome、軟體繪圖，`node engine/test/run.js`）：CPU 降速 6 倍時，固定 `high` 約 19 fps；自動模式會降到 `low` 並維持約 30 fps。**尚未在實體平板上量過**——上架前要在目標機型（例如 Tab S10 Lite）用展示頁右下角的數字實測。

## 上架成 App 之前建議再做的優化（依效益排序）

1. **實機量測與門檻校正**：在 2～3 台目標平板跑展示頁，記錄各畫質的 fps，校正 `K.guessTier` 與降級門檻。這一步不做，其他都是猜的。
2. **壓縮與分包**：`dist/kinema.js` 目前約 220 KB 未壓縮；minify＋gzip 後估計 40 KB 上下（未實測）。各科模組可以改成用到才載入。
3. **字型**：Canvas 文字依賴系統／網頁字型。App 內建一套子集化的中文字型（只含常用字）可避免字型載入前後版面跳動，也讓各裝置長得一樣。
4. **OffscreenCanvas＋Worker**：把繪製搬到 Worker，語音與介面不會被動畫卡住。時間軸已經是純函數，搬過去不用改場景格式。
5. **素材預先點陣化**：`low` 畫質時把火車這類複雜演員先畫成小圖再貼（一個 drawImage 取代幾十個路徑）。
6. **省電**：電量低或裝置發燙時把幀率上限降到 30（`navigator.getBattery`、Android 的 thermal API 透過原生橋接）；App 退到背景時 `player.pause()`。
7. **WebGL／WebGPU 後端**：只有在單一場景超過數百個圖元時才值得做；目前的場景規模 Canvas 2D 足夠。Pen 是唯一碰 Canvas 的地方，換後端只要換 Pen 和 text.draw。
8. **匯出影片**：時間軸可逐格取樣，接 WebCodecs 就能把講解輸出成 mp4 分享。
9. **安全**：引擎沒有 `eval`、不插入 HTML，函數式用自己的解析器，符合嚴格 CSP；上架版記得讓模型輸出的 JSON 先過 `validate()`。
10. **遙測**：把 `player.stats()`（畫質、fps、降級次數）匿名回報，才知道使用者的裝置實際表現。

## 怎麼擴充

### 加一種演員
```js
Kinema.defActor('pulley', {
  subject: 'physics',
  doc: '滑輪…',                       // 會出現在 CATALOG 與模型的提示裡
  props: { at: '[x,y] 圓心', r: '半徑' },
  state: n => ({ r: +n.spec.r || 0.4 }),   // 可以被 set 動作改變、可補間的屬性
  init(n, R) { … },                   // 量文字、建形狀；R.text() 排文字、R.S 是基準字級
  box: n => [-n.st.r, -n.st.r, n.st.r, n.st.r],   // 本地外框（世界單位、y 向下）——取景與避讓靠它
  draw(n, pen) { pen.part(Kinema.geom.circle(0, 0, n.st.r), { stroke: n.st.color || 'blue' }); }
});
```
- 只用 `pen.part／line／arrow／text` 畫，就會自動得到書寫效果、主題配色、畫質分級。
- `space: 'flow'` 表示圖表類（px 大小、自動排版）；不寫是世界類。
- 選用：`obstacles(n)`（讓標籤避開你的線）、`labelHost(n)`（標籤要貼在哪一點）、`derive(n)`（每幀算出衍生屬性給 readout）、`deps(n)`（依附的演員）、`anchors(n)`。

### 加一種動作
```js
Kinema.defVerb('brake', {
  subject: 'physics', doc: '煞車到停', args: { brake: 'id', a: '減速度' },
  compile(a, C) { const n = C.node(a.brake); … C.fn(n, 'x', dur, (u, t) => …); }
});
```
`C.tween`（補間）、`C.fn`（函數軌道）、`C.set`（瞬間切換）、`C.show／hide`、`C.add`（臨時加輔助演員）、`C.warn`（給操作者的訊息）。

### 加一科
新增 `src/<科目>.js`，在 `build.py` 的 `ORDER` 加上名稱，`describe.js` 的 `SUBJECTS` 加上中文名。加範例到 `examples/examples.js`，測試會自動涵蓋。

### 加主題
主程式只要在 `body[data-theme=…]` 提供 `--bg` 與 `--c-ink --c-blue --c-yellow --c-green --c-red --c-teal --c-gold --c-purple --c-grey`，引擎（`theme: 'auto'`）就會直接使用，並依背景深淺決定要不要發光。展示頁的「森林」主題就是這樣加的，引擎沒有為它寫任何程式。想微調線寬、圓角、發光強度才需要在 `K.themes` 加一筆。

## 接進主程式（尚未做）

目前引擎是獨立資料夾，**還沒接進 `index.html`**（另一條線正在改主程式，避免衝突）。接法：
1. 建置時把 `dist/kinema.js` 內嵌進頁面。
2. 給 Gemini／Claude 一個 `animate` 工具：宣告用 `Kinema.toolSchema(科目)`。
3. 工具被呼叫時：`Kinema.validate(spec)`；有錯就把 `errors` 回傳給模型重寫；通過就在畫板開一塊容器 `Kinema.play(el, spec, { inset })`。
4. 語音同步：步驟加 `wait:'cue'`，講到時 `player.next()`。
5. 若頁面已有 MathJax：`Kinema.text.mathjax = t => MathJax.tex2svg(t, {display:false})`，內建排版看不懂的指令會交給它。
6. 講義／總整理：HTML 版用 `Kinema.embed`，PDF 版用 `Kinema.still(spec, { theme: 'print' })`。

## 已知限制

- 內建 TeX 是輕量版：多行對齊（`align`）只做基本排列；罕見指令要靠 MathJax 接口。
- 電路走線保證不穿過邏輯閘，但線與線可能交叉。
- 碰撞只有一維；斜面上的物體沒有自動算摩擦與加速度（`slide` 的時間由操作者給）。
- 還沒有：電學元件（電阻、電容、電池）、滑輪、轉動（力矩）專用演員、3D。
- 實體平板的效能還沒量過（見上）。

## 邊生成邊播放（Kinema.stream）

```js
const s = Kinema.stream(容器, { theme: 'auto', onstep: (n, s) => {} });
// 模型每吐一段文字：
s.push(chunk);
// 寫完：
s.end();          // s.player 是播放器，s.spec 是完整場景
```

- `Kinema.partialJSON(text)` 會把還沒寫完的 JSON 補成可解析的樣子，只留完整的物件。
- 每多一個完整步驟就接著演，已演過的時間不會重來；最後一個步驟在確定寫完之前不演。
- 目前第一個畫面要等「第一個步驟寫完」才出現（溜冰範例是第 413／487 字）。演員多的場景，
  鏡頭可能在新步驟進來時微調一次，因為鏡頭是看整段時間軸決定的。
- 實測依據（2026-12-12）：Sonnet 5.5 手寫 SVG 2685 字花 9.0 秒，等第一個字 0.7 秒，畫到畫面 0 秒。
  所以成本就是輸出字數，範例場景目前是 463 到 966 字。

## 讓模型看得到畫面、照使用者說的改（inspect.js）

起因：使用者說「10 沒有出現」，模型看不到畫面，也改不了。現在：

```js
player.snapshotText()   // 精簡文字：每個演員的 id、類型、看不看得見、位置、內容、現在的狀態、版面問題
player.snapshot()       // 同樣內容的 JSON（含 parts：樹的每個節點、卡片上每行字的實際位置）
player.patch(ops)       // 依 id 局部修改，回傳 { ok, errors, snapshot }
Kinema.patch(spec, ops) // 純函式版本，回傳 { spec, errors }
```

ops：`{"set":"id", 屬性…}`、`{"set":"樹id.節點", "v":10, "note":"根", "color":"gold"}`、`{"add":{…}}`、
`{"remove":"id"}`、`{"title":"…"}`、`{"caption":[步驟, "…"]}`、`{"addStep":{…}}`、`{"removeStep":i}`。

- patch 不會重頭播：畫面停在原本的時間；`addStep` 會從原本的結尾接著演新步驟。
- 改完的場景過不了 validate 就不套用，畫面維持原樣，錯誤訊息寫在 errors（有列出畫面上現有的 id）。
- 建議接法：每次畫完、每次 patch 完，把 `snapshotText()` 當成（系統：畫面現況）回報給語音模型；
  使用者說「沒有出現／改成／拿掉」時，讓模型呼叫 patch 工具而不是重畫。
- 文字對比：寫在有底色形狀上的字，對比不到 3 會自動換成墨色或背景色中較清楚的那個。

## 3D（space3d.js）

- 一個 `space3d` 演員就是一個 3D 視窗，裡面放 `objects`：surface、revolve（旋轉體）、plane、vector、point、line、curve、field、sphere、box、cylinder、cone、torus。z 朝上。
- Three.js 延遲載入：設 `Kinema.threeUrl = '…/engine/vendor/three.min.js'`（r160，MIT，約 670 KB），場景裡第一次出現 space3d 才下載。
  也可以自己呼叫 `Kinema.load3d(url)`。載入時會先編譯著色器。2D 場景不受影響，kinema.js 本身只多約 20 KB。
- 兩條繪圖路徑、同一份幾何：有 Three.js 且 WebGL 可用 → 有光影、深度正確的網格；否則引擎自己投影（畫家演算法）。
  `Kinema.status3d()` 回報目前用哪一條；`Kinema.use3d = false` 可強制走備援。所有 3D 演員共用一個 WebGL context。
- 線條、座標軸、箭頭、標籤一律由引擎的 2D 畫筆畫在上面，所以字體、描邊、主題顏色跟 2D 演員一致。
- 互動：在視窗裡拖曳旋轉、滾輪或兩指縮放。Player 只在按下的位置落在 3D 視窗內才攔事件（stopPropagation），其他地方照常讓外層畫板平移。
- 動作：`{"orbit":"s","by":120,"pitch":40}`、`{"grow":"s.物件id"}`（物件先寫 `k:0`；曲面升起、旋轉體掃出、向量伸出）。
- 畫質分級：網格解析度 high 36、mid 26、low 16；WebGL 畫布解析度跟著 dpr 上限走。
- 快照：`snapshotText()` 會列出視角、每個物件、現在用 Three.js 還是備援。

## 效果模組（effects.js 等）

- `wave`（行進波／駐波，`medium:true` 顯示介質質點）、`flowfield`（向量場箭頭＋流動粒子），用 `{"run":"id","dur":5}` 讓時間前進。都是決定性的，可以拖時間軸。
- `{"morph":"plotId","fn":"x-x^3/6"}`：函數圖形平滑變形。
- 進場 `show` 的 how：write、fade、pop、slide、drop；`hide` 的 how：fade、shrink。
- `{"spotlight":"id"}`：其他演員變暗；`{"spotlight":"off"}` 恢復。`{"burst":"id"}`：慶祝粒子。

## 效能（2026-12-12 晚實測）

做法：
1. 只重畫有變動的區域（髒矩形）。算不準的情況（鏡頭在動、火花、粒子噴發、剛換快取）自動整張重畫。`test/dirty.js` 逐格比對「局部重畫」與「整張重畫」的像素，必須一致。
2. 平板／手機起始畫質 mid（dpr 上限 1.5、柔光改用雙層描邊，不用模糊）。
3. 自動降畫質時不重新排版，只換畫布解析度。
4. 版面檢查（audit）改成有人讀 `report` 才算，不佔開場時間；取景取樣 160 → 84。
5. `Kinema.warm()`：App 啟動後閒置時呼叫一次，把文字量測與 JIT 預熱，第一個場景不會頓。

量法：`node engine/test/perf.js [CPU降速倍數] [畫質] [three]`，模擬 1280×800、dpr 2、觸控，實際用 requestAnimationFrame 播完每個範例。
無頭 Chromium 沒有 GPU（軟體繪圖），數字偏保守；沒有在真的平板上量過。

| 條件 | 超過 33 ms 的格數 | 最慢一格 |
|---|---|---|
| 改之前，CPU 降速 4 倍 | 5.65% | 717 ms |
| 改之後，不降速（兩次量測） | 0.02% 到 0.08% | 33 到 83 ms |
| 改之後，降速 2 倍 | 0.16% | 50 ms |
| 改之後，降速 4 倍（兩次量測） | 1.3% 到 1.6% | 100 ms |
| 3D 用 Three.js（軟體 WebGL），不降速 | 3.3% | 250 ms（著色器編譯，之後已改成預先編譯） |
| 3D 用 Three.js（軟體 WebGL），降速 4 倍 | 17% | 400 ms |

3D 在沒有 GPU 的環境很慢是預期的（WebGL 用 CPU 模擬）；同樣場景走線框備援在降速 4 倍下是 47 到 57 fps。真的平板有 GPU，要實機量才知道。

## 實機流暢度記錄與節拍（2026-12-13）

- `player.perf()`／`Kinema.perfLog`／`Kinema.perfText()`／`Kinema.onPerf = (r, player) => {}`：每段動畫播完、停下來等語音、暫停或銷毀時記一筆。
  `r.line` 是可以直接貼回來的一行：每秒格數、螢幕更新率、卡頓格比例、最慢一格、引擎自己每格花多久、引擎外拖慢的比例、畫質、畫布像素、局部重畫比例、降級次數、放在 svg 還是 html。
  `r.verdict`：`順`／`引擎畫太慢`（要降畫質或簡化場景）／`引擎外拖慢`（引擎每格很快，但整頁的格子慢：光暈、轉場、語音等其他東西）。
- `Kinema.quality = 'low'`（或 high／mid／static／auto）：App 設定一次指定所有動畫的畫質；個別 `play` 的 `quality` 選項優先。
- 節拍：依實際螢幕更新率畫（90／120Hz 的平板不再被 60 格上限砍成 45 格）；引擎自己畫不完，或最低畫質還跟不上，就固定每 2～3 次更新畫一格。`low` 不再鎖 30 格。
- `theme:'auto'` 的監看只在配色真的變了才重新排版；body 的 class／style 雜訊（老師開始講話、拖曳畫板）不再觸發重排。

## 並排／分割畫面（2026-12-19）

- 畫布解析度會乘上「畫布在螢幕上被縮小的比例」（固定寬高的播放器才算；最低 0.75）。並排模式或畫板縮小時不再照全尺寸畫，像素少約三到六成；切換並排時視窗 resize 會自動重挑，不重新排版。
- `Kinema.setBudget({ fps, quality, dpr })`：App 知道自己吃緊（並排、另一半在手寫）時呼叫，正在播的動畫立刻套用；`Kinema.setBudget(null)` 還原。fps 會取螢幕更新率的整數分之一（90Hz 給 45＝每兩次畫一格；60Hz 給 45 沒有效果，要 30）。
- `Kinema.splitView()`：觸控裝置上視窗小於螢幕七成時為 true；流暢度記錄那一行會標「並排」與目前的預算。
