# 一條線（介面測試版）

Richard 12/22：用 Opus 5.6 找他想不到的設計、功能。正式版（app.html、app-learn.html、app-phone.html）不動。

- 平板／電腦：`line.html`（外框）→ `line-learn.html`（學習頁）；手機自動用 `app-phone.html`，網址加 `?phone=1` 可強制手機版。
- 這兩頁只有幾行：`boot.js` 抓最新的正式版頁面，插進 `line.js` 再寫出來，所以正式版更新時測試版自動跟上，不用重建。
- `line.js` 只加一層：讀 body 狀態、`#sbOutline`、`#sbOv` 的分鏡 iframe、`__mixResume._data()`；送話一律走 `__qsend`。不改上課核心。
- 畫布：首頁整頁一張（只有在動才重畫）；上課時縮成底部 90px 一條、每秒 30 格。首頁光點用 transform 動畫。
- 思考中的外框光：`glow.js`。什麼時候亮看回合真實狀態（`tick()`）：確認講完才亮、第一張圖或老師開口就收，一題只亮一次；不理 `__mixWait` 事件（搶先回答會讓它一直開關）。`boot.js` 把正式版頁面裡的 `const WAIT=(()=>{` 換成優先用它（剛好一處才換，否則照用正式版動畫）。中間不放東西；顏色表 `HUE` 依 `ntskin`。正式版的細框 `#v15glow` 在這裡不顯示。
- 圖形在 `G`（每個都是起點終點在基準線上的一筆畫），科目對應在 `KW`。加新圖形：回傳 [x 0..1, y 負為上] 的點，`A` 填寬高比。
- 除錯：`__ntLine.st()`。
