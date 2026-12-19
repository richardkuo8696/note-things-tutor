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

## 開關

- `localStorage.mixa_kin = '0'`：關掉 kin（變回純分鏡引擎，方便對照）。
- 金鑰跟正式版、`vk.html`、`vs.html` 共用：`ntut_claude_key`、`tri_el_key`。

## 測試

只用假 API（Playwright 攔 HTTP）跑過：RC 相移振盪器（有 kin 清單、Haiku 填運放元件、面板跟著重排不重播）、學畫畫（沒有 kin 清單）、`vs.html` 照常。真模型的第一格秒數與一次過率還沒量。
