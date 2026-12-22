# 打開就上課（測試版）

Richard 12/22 選的：先量現況，再做獨立測試版，不動正式版。目標＝打開 App 不用選任何東西，2 秒內老師開口。

- 網址：`open.html`（手機自動用手機版，`?phone=1` 可強制）。外框 → `open-learn.html`。做法同 `line/`：`boot.js` 抓最新正式版頁面再插程式，正式版更新時自動跟上。
- `opener.js`（最前面）：從 IndexedDB `mixa_study` 的 `open/next` 拿備好的圖和聲音直接播，不等學習頁、不等 AI。沒有備好的就用 `starters.js` 通用開場（聲音第一次現念，之後存在 `open/start/ID`）。
- `lesson.js`（學習頁最後面）：把開場放進對話紀錄；三分鐘短課的說明接在分鏡要求最後面（三段：接答案、講為什麼、收尾留懸念）；收尾時準備下一次的開場。
- 不改上課核心，也不改 localStorage 的上課設定。依賴：`app.html` 的 `F.T.src='app-learn.html';F.N.src='app-notes.html';`（剛好一處，改了會載入失敗）、bridge 的 `const G = { hist…`（改了會退回備註方式）、`__claude.call` 的 `task:'sbdraw'`、`__mixPlanHold`、`__mixCacheWarm`、`__triLive.turn`。
- 花費保護：學生還沒回答前不預熱；問完一分鐘沒回答就關麥克風；連續三次打開沒回答就不自動出聲、也不準備下一次。
- 瀏覽器可能不准網頁自動出聲：圖先出來，碰畫面任何地方就開始。
- 記錄：localStorage `nt_open_log`（pic 圖出來、voice 出聲、ans 回答、next 老師接話，單位秒）。關掉：`nt_open_off=1`。
