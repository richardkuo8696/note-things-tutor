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
