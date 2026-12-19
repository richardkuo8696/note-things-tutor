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
