# 並排上課：老師看得到旁邊的筆記頁（12/27）

Richard 12/27：左邊開著老師、右邊自己寫或畫，寫完直接問「好不好」；題目直接出到右邊那一頁。

- `app/side.js`（在筆記頁跑）：停筆約 0.5 秒就拍好那一頁，放在學習頁的 `window.__ntSide`。不叫 AI。
- `mixa/mix-voice.js`（SDON、sideFor、sideTxt、sideTake）：他明確要老師看那一頁（你看我寫的、筆記、講義、批改、我寫好了…）、或剛寫了新東西時才附圖；只說「我算出來是六」「右邊那條線」不算；沒變不重送。圖和文字都在這次的 user 訊息，不動快取。
- 出題：分鏡 JSON 最外層 `"page":[{"q","a"}]`，寫到開著的那一頁；放不下或那頁是講義，就在後面加一頁。寫不進去才照舊另開一本。大腦的 push_question 在並排時也走這裡。
- `beta/bridge.js` 的 sideOwn：這些話分鏡老師做完就好，不再叫大腦（不然回答兩次）。
- 關掉：`localStorage mixa_side=0`。沒並排時送出去的內容和以前一字不差。
- 測試：`node mixa/test/side.js`、`node mixa/test/side.js off`。
- 限制：附圖的那段不能「提早想」，會慢一點。
