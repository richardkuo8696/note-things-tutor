# MIX A 引擎（12/19 Richard 要的）

Kinema 元件的精準、精緻 ＋ 分鏡引擎的流暢、什麼科目都能畫，合成一個引擎。測試頁：`mixa.html`（正式主線＋三段式語音，跟 `vs.html` 同一套，只換畫圖引擎）。

## 怎麼運作

1. **骨架＝分鏡引擎即時 v3**（`sbe/`）：Sonnet effort low 串流寫分鏡 JSON，第 0 格寫好就播、邊寫邊接；排版、補動畫、重疊偵測重畫、數值宣告、幾何計算都沿用分鏡引擎。
2. **Kinema 元件＝分鏡裡的一種面板 `kin`**：
   - 依科目＋這次要畫的內容挑 1～3 個**專業**學科包（電路、電子、物理、數位邏輯、微積分、線代、光學、電磁、化學…），只把這幾包的元件清單放進 Sonnet 的提示詞（約多 600 字）。
   - 畫面主體剛好有對應元件時，Sonnet 寫 `{"kind":"kin","pack":"electronics","want":"…"}`，只寫要什麼，不寫細節。
   - 這塊面板一串流出來，就平行請 **Haiku**（effort low，正式版同一套 Kinema 提示詞，只帶相關學科包）照 `want` 寫 Kinema 場景；邊寫邊送進畫面，`K.validate` 沒過就照錯誤訊息重寫一次；兩次都失敗就顯示 `want` 的文字（不留白）。
   - 第 0 格不放 kin（要等 Haiku 約 2–3 秒），所以第一格出現的速度跟分鏡引擎一樣。
3. **沒有專業學科包的科目**（學畫畫、語文、歷史、日常…）不給 kin 清單，就是純分鏡引擎（scene、geo、plot、graph、tree…）。

## 檔案

- `mixa/build.py`：產生 `mixa.html` 與 `mixa/engine.html`。正式版、`sbe/` 或 `beta/bridge.js` 更新後重跑：`python3 mixa/build.py`
- `mixa/mix-voice.js`：外層（從 `vcmp/sb-voice.js` 改來）：挑學科包、kin 清單、Haiku 填元件。
- `mixa/kin-host.js`：iframe 裡的 kin 面板：Kinema 播放器放進分鏡面板、跟著縮放、串流更新不重播。
- `sbe/sb.js` 只加了三個掛鉤（`SB.R`、`SB.onPanel`、`data-minf`），`vs.html` 行為不變。
- Beta 規則「後面的圖改 Sonnet 畫」不套用在 kin 面板（`build.py` 改 bridge 的判斷），照計畫用 Haiku。

## 12/19 實測後修正（PR 189）

- 快取：App 的離線快取對同網域 js 先給舊檔、忽略 `?v=`，第一次開 mixa 拿到 vs 存的舊 `sb.js` → kin 面板印出「undefined」。現在 `build.py` 把 kinema、sb、kin-host 複製成內容雜湊檔名（`mixa/v/`）。引擎遇到不認得的面板改顯示它要畫的內容。
- 大頁面：MIX A 畫面蓋滿整個畫板，舞台大小跟著畫板長寬比（`engine.html?w=&h=`），沒有小視窗；深度模式的「精細版」也走 MIX A（Sonnet effort medium）。
- 電路：Kinema `opamp` 加 `ladder`（RC 梯形網路＋從輸出回授，RC 相移振盪器）；分鏡 circuit 網表加運放 `U 名稱 正 負 輸出`、電晶體 `Q 名稱 C B E`；提示詞：元件畫不出整張接法時改用 circuit。外層頁面內嵌的 Kinema 也換成最新 dist（Haiku 才看得到新屬性）。
- 秒數標籤點開：列出畫圖收到的要求原文與來源（老師要求／自動補圖／精細版），離題時看得出是誰送的。

## 語音

語音用 vlab.html 那套靈敏設定（`window.__vlab=1`）：一開口 0.25 秒老師就停、搶先回答、專有名詞提示、念稿不轉簡＋念法修正、即時顯示聽到的字；各項在語音設定裡可以單獨關。

## 開關

- `localStorage.mixa_kin = '0'`：關掉 kin（變回純分鏡引擎，方便對照）。
- 金鑰跟正式版、`vk.html`、`vs.html` 共用：`ntut_claude_key`、`tri_el_key`。

## 測試

只用假 API（Playwright 攔 HTTP）跑過：RC 相移振盪器（有 kin 清單、Haiku 填運放元件、面板跟著重排不重播）、學畫畫（沒有 kin 清單）、`vs.html` 照常。真模型的第一格秒數與一次過率還沒量。

## 語音與畫面同步（12/19，Richard：語音講什麼、畫面就顯示什麼；不可讓動畫或開口變慢）
- 根因：兩個作者（老師的話由對話的 Sonnet 寫、畫面由分鏡的 Sonnet 只照短短的 request 寫，分鏡的 say 從來沒念出來）＋兩個時鐘（分鏡照 say 字數自己計時換格，跟念到哪無關）；另外「老師講了一段沒畫圖→自動補一張」會照別段文字補圖。
- 改法（只在 mixa.html：`window.__mixSync=1`，localStorage `mixa_sync=0` 關）：
  - 一個作者：show 一叫，分鏡每格的 say 就是要念的話。mix-voice.js 串流時逐字讀出 say，交給 bridge.js 的 `window.__mixHub` 用老師的聲音念；老師（bridge 的 Sonnet）只寫 request、過場一句、問問題（SYNC_SYS／SYNC_AFTER）。
  - 一個時鐘：bridge 記下每格第一個字在念稿裡的位置，ElevenLabs 回逐字時間後算出那個字開始播的時刻，叫 `__sbv.cue(id,k)` → 引擎 `{cmd:'goto'}`（sb.js 的 spec.cue：不自己計時，第 k 格在 cue 那刻才出現）。插話時聲音停、畫面停在那格。
  - 學生說話的第一段：不先叫 Haiku 想畫什麼（省約 1 秒），學生原話＋最近對話直接交給分鏡老師邊畫邊講；開場一句照舊馬上念，第一格照舊一寫好就上屏。
  - 老師在念上一段時又叫 show：新分鏡先寫好，第一格等念到它的第一個字才換上（不會講著舊的、看著新的）。
  - 同步時不另外自動補圖；背景重寫重疊格時保留原本的 say（已經在念了）。一回合最多兩段分鏡，第三次 show 回「先停下問學生」。
- 測試（假 API、假 ElevenLabs 每字 0.3 秒，/tmp/mt/sync1.js）：換格時間＝念到那格第一個字的時間（誤差 <0.05 秒）；第二段等第一段念完才上；插話後不再換格。

## 千問聽寫與念稿（12/19，Richard 通話要求；念稿用他複製的聲音）
- 中轉站：qwen-relay/worker.js（Cloudflare Worker，部署步驟見 qwen-relay/README.md）。千問即時 WS 只吃 Authorization 標頭，瀏覽器加不了。
- bridge.js：makeQwStt（qwen-audio-3.1-asr-flash-streaming，run-task＋16k PCM 二進位，sentence_end 判斷一句結束）、QTTS（qwen-audio-3.1-tts-flash＋複製聲音代號，每回合一個 task、事先備好一條連線）、TTS 依 beta_ttsp 切換。MIX A 預設聽寫 mixa_stt=qw、念稿 beta_ttsp=qw；ElevenLabs 可在設定切回。
- 千問沒有逐字時間 → 語音同步改用語速估算（每念完一回合用實際字數／音訊長度校正，存 qw_rate），比 ElevenLabs 逐字時間粗。

## 停住、開口不停、念出括號（12/19 晚，Richard 按卡同意照建議修）
- 根因一（停住＋念出「（停下等學生回答）」同一個）：分鏡旁白沒有「我要問你、等你」的欄位，模型把動作寫進 say 被念出來；程式只能用問號猜老師是不是在等學生（設問句、「要練習還是換主題？」都被當成在等，30 秒才提醒），沒問問題時 App 的催促又被麥克風一點聲音重新計時（實測 20～40 秒）；一回合最多兩段分鏡。
  - 分鏡 JSON 加最外層 `"ask"`：真的要學生回答的問題，接在最後一格念完；沒有 ask＝不等。say 不准問問題、不准舞台說明。
  - bridge `contArm`：有 ask 或老師自己最後一句是問句（「要不要練習／換主題」不算）→ 等；35 秒沒聲音只提醒一次。否則聲音念完、人聲偵測 1.2 秒安靜就請老師接著教（最多連續 8 次；老師連兩次沒開口就停）。程式自己發起的回合會延續「還在等回答」。App 原本的「沒問問題就催」與「工具回覆後沒出聲就催回答」在同步時關掉（`window.__mixCont`）。`mixa_cont=0` 用回舊的。
  - 一回合最多三段分鏡，第四段回「先結束這回合」，念完再自動接著教。
  - `speakable` 濾掉括號舞台說明（STAGE_RE）、老師寫在括號裡的打算（META_RE，括號內一長串中文）、殘留的 `{=…}` 與大括號；串流時沒關的括號先留著（最多 90 字）。SYNC_SYS 加「你輸出的每一個字都會念出來」。
- 根因二（開口老師照講）：人聲 0.25 秒就停，但 1.5 秒內聽寫沒出字就當雜音、叫老師接著講；千問出字比 ElevenLabs 慢。現在用千問時：你還有聲音就一直等（最多 20 秒），停下後再等 VAD＋0.9 秒還沒字才當雜音。
- 另修：say 裡的 `{=算式|位數}` 先在外層算好再念（跟引擎同一套函式、spec.vars＋各格 set），串流中未完成的 `{` 不先念（原本會念出「{」且那格後面的字全掉）。
- 測試（真 Sonnet＋假千問中轉，Haiku 扮學生，/tmp/mt/real3.js）：r4～r8 共 5 堂、每堂 4～5 分鐘；修後念稿沒有括號或算式、問問題會等、沒回答 35 秒提醒一次、學生回答後接著教。
## 流暢度（12/19，Richard：動畫更快、質感更好、UI 不卡）
- 根因：引擎 iframe 跟 App 同一條執行緒。邊寫邊播每多一格就 `extend` 整段重載，以前每次都把前面所有面板重畫（電路排版、擺字、重疊修正），降速 4 倍時每次凍住整個 App 1.1–1.5 秒。
- `sbe/sb.js`：畫過的面板依內容記起來直接沿用（kin 除外）；擺字先找近處、近處沒乾淨位置才整張粗掃（以前每個字都掃整張圖）；排版長計算每 12ms 讓出一次（`SB.yld`）；還沒開始的補間不每格重寫樣式；不透明度回到 1 就拿掉 filter；面板 `contain:layout style`。
- `mixa/mix-voice.js`：開 App 閒下來（約 1.5 秒後）就先載好動畫 iframe，第一次畫圖不用再等約 6 MB 程式載入；畫板長寬比差很多（轉向）才重建。
- 質感（秒數不變）：出現、描線改先快後慢（ease-out）、新面板淡入＋微微浮上、面板柔和陰影、字體反鋸齒。
- 量測（假模型、無頭 Chromium 降速 4 倍、平板 1280×800）：第一格 2.3→1.2 秒、最長凍住 1.6→0.4 秒、凍住總時間 3.5→1.5 秒；擺字結果與舊版相同或差幾 px。腳本在 /tmp/pf（會消失）。

## 12/20 深色模式、通用圖、轉場（mixa/gen.js）
- 根因（Richard 手機截圖：深色模式整片白、開場只有一張小文字卡、字太小）：①舞台固定 1280 寬，手機畫板約 400 寬 → 整個畫面縮成 0.3 倍；②開場規則寫「一個 scene 或 text」，除了 text 沒有通用的圖可選；③分鏡畫面只有白底一套色。
- 修：舞台大小跟著畫板（縮放最多到 0.62 倍）；gen.js 新增 7 種通用圖 bars／compare／steps／venn／card／pie／numline，提示詞規定每格要有圖、text 只當配角；深色時舞台反相（色相保持、照片再反相回來），底色跟 App 一樣，換主題即時跟著換。
- 轉場（sbe/sb.js，所有面板共用）：面板彈入／淡出上浮、搬移改快出慢停、實心小東西彈出、字浮入、長條從基線長高、同一個 key 的形狀直接變尺寸、只改數字的字會數過去。
- 檢查：/tmp/gt/shot.js（深色／淺色、手機 645×1000／平板 1280×800 截圖）。

## 12/20 看圖就會用＋連線預熱（Richard：保存 build 1220.0114 為最完美版後，要更即時流暢、看不懂字也 0.3 秒會用；功能與架構不變）
- 保存：`versions/mixa-1220.html`（說明在 `versions/README.md`）。
- 實測（無頭 Chromium 降速 4 倍）：按鈕從按下到畫面更新都在 50 毫秒內，沒有卡頓；使用者感覺的「慢」主要是每一句的網路與模型時間，所以這次只做不動流程的部分。
- `mixa/speed.js`：preconnect（Anthropic、千問中轉站、ElevenLabs）；開 App 閒下來、按語音鍵（pointerdown）、切回分頁、上課中超過 50 秒沒請求時，送一個 body `{}` 的空請求給 Anthropic（回 400、不跑模型不收費），先做完 CORS 預檢和 HTTP/2 連線。`mixa_warm=0` 關。
- `mixa/ux.js`：語音鍵狀態＝顏色＋動態（黑＋呼吸光圈＝按我、橘轉圈＝連線中、綠＋光圈跟音量＝在聽、紫＝在想、藍水波＝老師在講）；功能色全 App 一致（新增綠、寫字藍、橡皮擦橘、清除紅、科目紫、筆記黃、設定灰、對話紀錄青），開著／選中時實心；第一次打開有手在語音鍵上點的動畫（按過就不再出現，`mixa_ux_seen`）；按鈕按下去馬上縮一下；沒金鑰的標籤加鑰匙圖示。只讀 body 的 class 和 `__triLive.turn`，不碰流程。`mixa_ux=0` 關。
- 注意：手機版語音鍵有 `body.v15m.live #v15kb #vbtn#vbtn` 高優先權規則，ux.js 用 `#vbtn#vbtn#vbtn` 蓋過。

## 學生學習檔案（12/20，Richard 要的「專屬自己的 skill」）
- 根因：老師每堂課從零開始，沒有長期記憶。檔案在 `mixa/learner.js`（build 時嵌進 mixa.html），存 localStorage `mixa_learner`。
- 學生檔案（教法偏好、講法、深度、常犯錯，約 1500 字）＋每科檔案（教過的內容與深度、例題、題目、錯題、比較、下次接著教，約 3000 字）。
- 讀：bridge 的 sysText 把「學生檔案＋目前這一科」接在老師提示詞後面。寫：每回合結束記一筆暫存；每 6 回合、學生說「記住…」、下課（連線關閉）、頁面隱藏時，Haiku 改寫檔案；沒送成功就留到下次開頁面再整理。
- 以「我：」開頭的行是學生自己寫的，AI 不改（程式也會補回）。設定頁「學習檔案」可看、改、現在整理、匯出、匯入、清除。localStorage `mixa_lp=0` 關。
- 教學 skill（12/20）：上課中說「我喜歡這堂課的教法」「把這堂課所有更正做成 skill」，老師呼叫 bridge 自己處理的工具 `save_skill`（不經過 App；老師漏了，原話符合 SKILL_RE 時程式補做）。Haiku 讀整堂對話寫成一份 skill（每份約 1200 字內，最多 20 份），之後上課只放「每科都用」和「這一科」的 skill（合計約 3600 字內），系統提示詞第二段加快取。設定頁可暫停、改、刪。
- 雲端硬碟（12/20 第 0 步：自用版）：`mixa/drive.js`，Google Identity Services 短效權杖＋drive.file，雲端硬碟「Note Things/學習檔案.json」；連上先合併（各項較新的為準）再上傳，之後本機有變動 5 秒後上傳。用戶端 ID 在 `mixa/build.py` 的 `GDRIVE_CID`（Google Cloud 專案 note-things-drive，測試模式）。APK 內嵌網頁不能登入 Google。
- 雲端硬碟改成使用者自己選資料夾（12/20）：Google Picker（Picker API 已開，金鑰只限 Picker API 與 github.io／note-things-tutor.pages.dev），App 只在選的資料夾裡建、讀寫自己的「學習檔案.json」；drive.file 下看不到資料夾原有檔案與子資料夾。OAuth 來源也加了 https://note-things-tutor.pages.dev。

## 上課紀錄＋精華影片重播（mixa/lessons.js，12/20）
- 上課時每段分鏡（每格畫面、老師念的話、每格出現的時間）、Kinema 元件場景、學生說的話存進 IndexedDB `mixa_study`（路徑當鍵：`lessons/日期.json`）。`window.__mixStudy` 是這個學習資料夾（put/get/del/keys），雲端同步用。
- 結束語音、學生說要下課、或老師呼叫 `end_lesson`，而且已經上了約 4 段、4 分鐘以上 → 小卡：看重播／整理精華（同一堂問過後要再多 4 段才再出現）。精華好了可「存成影片」：看不見的分鏡畫面逐格推時間＋html-to-image 拍照，WebCodecs H.264＋AAC（不支援就 Opus），mixa/lib/mp4-muxer.js（MIT）封裝成 MP4 下載。 問要不要整理成精華影片（會多花一點 token）。按整理：Sonnet 挑段落、重排、改寫講稿＋串場 → 千問複製聲音逐格配音 → WebCodecs Opus 約 28 kbps 存 `lessons/日期.hl.audio`，精華稿 `lessons/日期.hl.json`。
- 上課紀錄頁：設定裡「上課紀錄」或網址 `#lessons`。精華版（有聲音）／原版（無聲、照原本換格時間），上一格／下一格、點進度條或段落跳、字幕開關。
- 開關：localStorage `mixa_rec=0` 不記錄；`mixa_rec_cc=0` 關字幕。之後可加匯出 MP4。

## 雲端空間（mixa/cloud.js＋qwen-relay/files.js，12/20）
- 每個帳號在伺服器（Cloudflare R2，Worker 綁定 FILES）一個資料夾：`u/<SHA-256(email) 前 16 碼>/`，用同一張登入通行證，只碰得到自己的。
- `up/<科目>/<檔名>`：使用者上傳的講義、文件、照片。只收 PDF、圖片、Word、PowerPoint、Excel、文字檔；不收影片和音檔；單檔 20MB；每人 300MB（`FILE_QUOTA_MB`；之後加購：D1 `storage_plan(uid, mb)`）。
- `study/`：學習檔案（`study/學習檔案.json`）、上課紀錄（`study/lessons/…`，有二進位的存成 `.bin`），不算容量；上課紀錄只留最近 50 堂（`LESSON_KEEP`），`study/lessons/pins.json` 釘選的不刪，伺服器在新增一堂時自動淘汰。
- 網頁：設定「雲端空間」或網址 `#cloud`。容量條（80% 提醒、滿了擋上傳＋清理建議）、分頁（講義／文件／圖片／上課紀錄）、依科目分組、預覽／下載／刪除（按兩下）、全部下載（zip）、這台裝置的 App 講義一鍵上傳、雲端的 App 講義放回這台。
- 自動同步：學習檔案改了、上課紀錄存檔／刪檔 5 秒後；開頁 4 秒後；每 5 分鐘；切到背景。`mixa_cloud=0` 關。上傳講義時原檔一起存雲端，`mixa_cloud_ho=0` 關。
- 開通：Cloudflare 建 R2 儲存桶 → `qwen-relay/wrangler.jsonc` 加 `"r2_buckets": [{ "binding": "FILES", "bucket_name": "…" }]`。
- **12/20 改：先存在使用者自己的 Google 雲端硬碟**（R2 要綁付款方式，Richard 決定先不開）。預設 `mixa_cloud_be` 不是 `r2` 就用雲端硬碟：用 drive.js 的權杖和他選的資料夾，子資料夾「檔案／科目」「上課紀錄」「學習資料」；檔案描述欄記 `nt:路徑`、appProperties `nt=1, r=資料夾 ID`。規則同伺服器（300MB、20MB、50 堂＋釘選），刪除＝移到雲端硬碟垃圾桶。
- **從雲端硬碟加入**：drive.file 看不到資料夾裡原有的檔案 → 用 Picker 多選（選了才有權限），只加標記（appProperties `k=up, s=科目`），原地不搬；在雲端頁「移出」只拿掉標記，原檔不動。Google 文件格式要先下載成 PDF／Word。
- **老師讀得到**：提示詞第二段放雲端檔案清單（最多 40 個），老師工具 `cloud_files`、`cloud_read`（md／txt／csv／json、PDF 文字層、Word／PowerPoint／Excel、App 講義；一頁 8000 字）。掃描 PDF 和圖片請學生按「給老師看」（交給講義功能逐頁整理）。build.py `cloud_hooks()`；`window.__Up` 給讀 PDF／Office 用。

## 外觀的特色（look.js，12/26）
- 五種外觀（白金、黑金、深夜藍、黑板、紙本）各有自己的卡片、色塊材質、線條、步驟圓圈、表格和格線。圖放上舞台那一刻換裝（`SB.skin` → `SB.dress`），元件照舊用淺色的顏色畫，不用自己處理外觀。
- 外觀從外層頁面的 `html.gd`、`.gdK`、`data-lk` 讀；單獨開 `engine.html?look=paper` 可以直接看。深色外觀要再加 `&dk=1&lum=.1&bg=rgb(…)`。
- 只換顏色和材質，不改座標、字、大小；同一個色系不換色。不用濾鏡和動畫。原色在 `data-f0`／`data-s0`。
- 下一格的圖趁空檔先換好（`SB.ready`），換格那一刻不用再算。
- 檢查：`node mixa/test/looks.js`（字、座標、大小和原樣一致），`LOOK=chalk node mixa/test/contrast.js`（字看不看得清楚）。
