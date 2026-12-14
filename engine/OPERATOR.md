# Kinema 操作手冊（給 Sonnet／Opus／Gemini）

你是**操作者**，Kinema 是**引擎**。分工很清楚：

| 你決定（創意） | 引擎決定（規則） |
|---|---|
| 有哪些東西：火車、台車、座標軸、陣列… | 它們長什麼樣子（火車的外形、輪子、配色） |
| 發生什麼事：前進、相撞、交換、變形 | 怎麼動才真實（運動方程式、動量守恆、輪子轉速、碰撞火花） |
| 每一步要講的一句話（字幕） | 排版（分區、取景、標籤位置）、不重疊、不出界 |
| 哪個重點要強調 | 文字效果（描邊→填色）、節奏、緩動、四個主題的配色、畫質與效能 |

所以**不要**自己算像素座標、不要指定色碼、不要安排文字位置、不要寫 CSS／SVG 動畫。只寫一份 JSON 場景。

## 30 秒上手

```json
{
  "title": "完全非彈性碰撞",
  "actors": [
    { "id": "g", "type": "ground" },
    { "id": "t", "type": "train", "at": [-5, 0], "mass": 4, "label": "$m_1$" },
    { "id": "c", "type": "cart",  "at": [2, 0],  "mass": 2, "label": "$m_2$" },
    { "id": "f", "type": "formula", "tex": "m_1v_1=(m_1+m_2)v'" }
  ],
  "steps": [
    { "caption": "火車以 3 m/s 前進，台車靜止" },
    { "caption": "撞上後黏在一起", "do": [ { "collide": ["t", "c"], "v": [3, 0], "e": 0 } ] },
    { "caption": "共同速度是 2 m/s", "do": [ { "highlight": "f" } ] }
  ]
}
```

```js
const check = Kinema.validate(spec);          // 先檢查（見下方「自我修正」）
const player = Kinema.play(container, spec);  // 播放
```

就這樣。你沒寫火車從哪裡開始減速、公式放哪、標籤放哪——引擎算出剛好相撞的時刻、碰後速度（動量守恆）、把公式放到側欄、把標籤放到不擋東西的位置。

## 場景格式

```
{ title?, actors: [演員…], steps?: [步驟…], world?: {…}, arrange?: 'row'|'column' }
```

### 演員 actors
每個演員：`{ id, type, …該種演員的屬性 }`。完整清單在 [CATALOG.md](CATALOG.md)（或執行時 `Kinema.describe('physics')`）。

兩種演員：
- **世界類**（火車、方塊、座標軸、平面、箭頭…）：用 `at: [x, y]` 放在世界座標。物理場景 1 單位＝1 公尺、y 向上、地面在 y=0，車輛與方塊的 `at` 是**底部中央**。有 `axes` 時座標就是圖上的座標。鏡頭會自動取景：整段動畫中任何東西到過的地方都保證在畫面內。
- **圖表類**（text、formula、list、table、array、circuit、kmap、matrix…）：**不要給 at**，引擎自動排版。場景裡有世界類演員時，它們自動放到側欄；沒有時排在舞台中央（一列或一欄）。想指定就寫 `"in": "side"` 或 `"in": "stage"`。

共通屬性：`color`（只能用色名：`ink blue yellow green red teal gold purple grey accent`）、`label`（標籤，位置由引擎決定）、`show: false`（開場先不出現）。

### 步驟 steps
每一步：`{ caption?, do?: [動作…], seq?, hold?, wait? }`
- `caption`：這一步的字幕（一句話；畫面下方固定兩行的位置，太長會自動縮小）。
- `do`：動作陣列。預設**同時開始**（自動錯開 0.14 秒，看起來比較順）；加 `"seq": true` 就一個做完再做下一個。
- 每個動作可加 `delay`（延後幾秒）。
- `hold`：這一步做完後停幾秒（預設依字幕長度）。
- `"wait": "cue"`：在這一步前停住，等主程式呼叫 `player.next()`（配合語音講到這裡再放）。

沒有被任何 `show` 動作點名的演員，**開場自動依序進場**；所以最簡單的場景只要 actors 就會動。

### 文字
任何文字都可以混排 `$TeX$` 和 `**強調**`。內建排版支援：分數、上下標、根號、`\vec \overline \hat \bar`、`\int \sum \lim`、希臘字母、矩陣（`\begin{bmatrix}…\end{bmatrix}`、`pmatrix`、`cases`）、`\textcolor{red}{…}`。JSON 裡反斜線要寫兩個：`"\\frac{1}{2}"`。

## 各科怎麼用（每科一個最短範例）

**物理**——給初始條件，物理由引擎算：
```json
{ "actors": [ {"id":"g","type":"ground"}, {"id":"b","type":"ball","at":[-3,0.25],"r":0.25} ],
  "steps": [ { "do": [ {"launch":"b","speed":7,"angle":60} ] } ] }
```
動作：`drive`（等速）、`accelerate`（等加速）、`launch`（拋體，含虛線軌跡）、`collide`（一維碰撞，`e`=1 彈性／0 黏住）、`oscillate`（簡諧）、`swing`（單擺）、`slide`（斜面）、`spin`。力用 `vector` 黏在物體上：`{"type":"vector","on":"b","dir":-90,"len":1.2,"label":"$mg$"}`。要顯示即時數值：`{"type":"readout","text":"v = {} m/s","watch":"b.vx"}`。

**微積分**——一個 `axes`，其餘都畫在上面；改屬性就會平滑變化：
```json
{ "actors": [ {"id":"ax","type":"axes","x":[-1,4],"y":[-1,9]}, {"id":"f","type":"plot","fn":"x^2"},
              {"id":"s","type":"secant","a":1,"h":1.5} ],
  "steps": [ { "caption":"h 越小，割線越接近切線", "do": [ {"set":"s","h":0.01,"dur":2.5} ] } ] }
```
`point`／`tangent` 的 `a`、`area` 的 `to`、`riemann` 的 `n` 都能用 `set` 動。斜率 `m`、面積 `val`、黎曼和 `sum` 可用 `readout` 顯示。

**數位邏輯**——只說誰接誰，引擎負責擺放、走線、算輸出：
```json
{ "actors": [ {"id":"c","type":"circuit","inputs":["A","B","C"],
     "gates":[{"id":"g1","kind":"and","in":["A","B"]},{"id":"n1","kind":"not","in":["C"]},{"id":"g2","kind":"or","in":["g1","n1"]}],
     "outputs":{"F":"g2"}} ],
  "steps": [ { "do": [ {"signal":"c","set":{"A":1,"B":1}} ] } ] }
```
另有 `truthtable`（給布林式自動算）、`kmap`（`{set:id, g:2}` 圈出前兩組）、`waveform`、`gate`。

**計概／程式**——`array` + `swap`／`compare`／`mark`／`pointer`；`stack` + `push`／`pop`；`queue` + `enqueue`／`dequeue`；`tree` + `visit`；`bits` + `setbits`；`flow`。
```json
{ "actors": [ {"id":"a","type":"array","values":[5,2,9,1]} ],
  "steps": [ { "seq": true, "do": [ {"pointer":"a","name":"i","at":0}, {"compare":"a","i":0,"j":1}, {"swap":"a","i":0,"j":1} ] } ] }
```

**線性代數**——`plane` + `transform`（格線變形）、`vec`、`matrix` + `setmatrix`（列運算）。
```json
{ "actors": [ {"id":"pl","type":"plane","basis":true,"square":true}, {"id":"v","type":"vec","v":[1,2],"label":"$\\vec v$"} ],
  "steps": [ { "do": [ {"transform":"pl","matrix":[[2,1],[0,1]]} ] } ] }
```

**想畫引擎沒有的東西**——用 `sprite`：給 SVG path，引擎負責縮放、筆觸、配色、書寫效果：
```json
{ "id":"r","type":"sprite","at":[0,0],"w":1.1,"parts":[ {"d":"M0 -60 Q14 -40 14 -10 L14 20 L-14 20 L-14 -10 Q-14 -40 0 -60 Z","stroke":"blue","fill":"blue","fa":0.18} ] }
```
之後它就跟內建演員一樣可以 `move`、`rotate`、`collide`、貼 `vector`。

13 個完整範例在 [examples/examples.js](examples/examples.js)，展示頁 [demo/index.html](demo/index.html) 可以直接改 JSON 試。

## 引擎保證的事（你不用處理，也不要試圖繞過）

1. **不出界**：鏡頭依整段時間軸取景；文字放不下會先換行、再縮小；舞台有裁切當最後防線。
2. **不重疊**：標籤在八個方位中挑不擋東西的位置；圖表類演員自動排開；字幕、標題、側欄、舞台各有自己的區域。
3. **顏色一定看得清楚**：只用主題色。硬塞色碼而且跟背景對比不足時，引擎會換成最接近的主題色；寫在填色形狀上的字會自動選對比高的顏色。
4. **連貫**：東西是「畫出來」的（描邊→填色），不會突然冒出；同時出現的東西自動錯開；每一步結束會留時間給人看。
5. **真實**：運動用運動方程式而不是緩動曲線；碰撞用動量守恆算；輪子轉速跟移動距離一致；單擺週期依擺長算。
6. **哪裡都能跑**：四個主題（和之後新增的主題）自動適配；慢的平板自動降畫質。

## 自我修正：先 validate 再播

```js
const r = Kinema.validate(spec);
// r = { ok, errors: [...], warnings: [...], duration, steps }
```
- `errors` 一定要修：打錯的種類／動作（會提示「是不是 train？」）、找不到的 id、東西出界、文字重疊、物理上辦不到（例如左邊的車追不上右邊的）。
- `warnings` 建議修：未知屬性（會被忽略）、內容太擠（縮到 60% 以下）、標籤蓋到別的東西。
- 訊息是中文、指名哪個演員，直接照著改再送一次即可。**ok 為 true 才播。**

## 寫出好動畫的原則

- **一個場景只講一件事。** 演員 3～7 個最好看；超過就拆成兩個場景（引擎會警告太擠）。
- **字少。** 字幕一句話；側欄放關鍵式子和 2～3 條重點，不要放段落。
- **先靜後動。** 第一步先讓人看清楚有什麼，再開始動。
- **用 `highlight` 指出現在講的東西**，比多寫字有效。
- **數值讓 `readout` 顯示**，不要把會變的數字寫死在文字裡。
- **讓引擎算。** 寫 `collide` 而不是兩個 `move`；寫 `launch` 而不是自己描拋物線；寫 `signal` 而不是自己改線的顏色。
- 配合語音：每一步加 `"wait":"cue"`，講到那裡再 `player.next()`。

## player API

```js
const p = Kinema.play(container, spec, { theme: 'auto', quality: 'auto', autoplay: true, inset: { bottom: 110 },
                                         onStep(i), onCue(i), onEnd(), onQuality(tier) });
p.play(); p.pause(); p.replay(); p.next(); p.step(i); p.seek(seconds);
p.setTheme('paper'); p.setQuality('low'); p.stats(); p.report; p.warnings; p.destroy();
```
- `inset`：四邊要讓出來的空間（例如下方的語音鍵），引擎會把內容排在裡面。
- 講義用：`Kinema.embed(元素, spec)`（捲到才播、點一下重播、列印自動變白底靜態圖）；`Kinema.still(spec, {width, height, theme:'print'})` 回傳畫好的 canvas；`Kinema.toPNG(spec, …)` 回傳圖片網址。
- function calling：`Kinema.toolSchema('physics')` 回傳 `animate` 工具的宣告（說明裡已含該科的清單）。

## 寫得短，才會快（實測：生成時間幾乎全花在字數上）

Sonnet 手寫一張 SVG 約 2700 字、9 秒。用 Kinema 的現成演員，同樣的畫面約 300 到 900 字。
- 不要自己畫形狀，先查 `CATALOG.md` 有沒有現成演員（火車、單擺、溜冰選手…）。
- 物理交給動作算：`collide`、`launch`、`swing`、`spin`。不要自己列每一格的位置。
- 省略預設值；JSON 不要縮排、不要換行。
- 照「title、actors、steps」的順序寫，前端就能邊收邊播。

範例：溜冰選手收手變快（487 字，角動量守恆由引擎算）

```json
{"title":"角動量守恆：$I\\omega$ 不變","actors":[{"id":"g","type":"ground"},{"id":"s","type":"skater","at":[0,0]},{"id":"w","type":"readout","text":"$\\omega$ = {} 圈/秒","watch":"s.omega"}],"steps":[{"caption":"雙手張開：轉得慢","do":[{"show":"all"},{"spin":"s","dur":3,"omega":0.5}]},{"caption":"收手：轉得快","do":[{"spin":"s","arms":0,"dur":3}]}]}
```

## 計概：優先佇列、堆積、樹的角色說明

- 優先佇列用 `pqueue`，一個項目一張卡片：`{"v":"A","note":"重症","pri":1}`。`insert`、`extract` 會自己排位置。
- 堆積用 `heap`，只給層序陣列。`{"insert":"h","value":2}`、`{"extract":"h"}` 會自己比較、上浮、下沉，不要自己寫交換。
- 樹的節點可加 `note`（放在圓圈正下方，同一層同高），兄弟虛線用 `links:[["B","C","兄弟節點"]]`。
- 要框住某個節點：`{"frame":"t.B"}`（留著）或 `{"highlight":"t.B"}`（閃一下）。框的位置是引擎照真實外框算的，不要自己畫方框。

## 使用者說畫錯了：用 patch 改，不要重畫

你會收到「畫面現況」的文字（每個演員的 id、內容、位置）。要修正時只送修改：

```json
[{"set":"t.5","v":7},{"set":"n","text":"新的字"},{"remove":"old"},{"add":{"id":"x","type":"text","text":"補充"}}]
```

改完會再收到新的畫面現況，確認真的改到了再回答使用者。

## 3D、波、向量場、變形（要用再用）

```json
{"title":"旋轉體","actors":[{"id":"s","type":"space3d","range":4,"objects":[{"id":"r","type":"revolve","fn":"sqrt(x)","range":[0,4],"k":0}]}],"steps":[{"caption":"繞 x 軸掃一圈","do":[{"show":"all"},{"grow":"s.r","dur":3}]},{"do":[{"orbit":"s","by":90}]}]}
```

- 3D 只在真的需要立體感時用（曲面、旋轉體、空間向量、平面）。平面上的東西用 2D 演員，比較清楚也比較快。
- 物件寫 `k:0` 代表先不出現，之後用 `grow` 長出來。學生可以自己拖曳旋轉。
- 會自己動的：`wave`、`flowfield`，用 `{"run":"id","dur":5}`。函數變形用 `morph`。
- 進場可選 `how`：slide、drop、pop。講到某個東西時用 `{"spotlight":"id"}`，講完 `{"spotlight":"off"}`。
