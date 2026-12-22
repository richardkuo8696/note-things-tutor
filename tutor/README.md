# 家教模式（測試版）

Richard 12/22：主畫面旁邊加一顆「家教模式」，像老師幫學生排課、上課；沒按就跟現在一樣。正式版不動。

- 網址：`tutor.html`（手機自動用手機版，`?phone=1` 可強制）。`boot.js` 抓最新正式版頁面，在學習頁最後面插 `plan.js`、`tutor.js`，正式版更新時自動跟上。
- `plan.js`：日期、時段、額度、預留、漏課往後移。純計算，不叫 AI。每月／每日上限各留兩成；四個時段以上留約 15% 補課；最後一次是考前總複習。
- `tutor.js`：問四件事（說、打字、點都可以）→ Sonnet 只把範圍切成一堂一堂 → 討論修改 → 定案 → 問要不要做講義（開原本的「一鍵講義」，由學生按生成）→ 上課。
- 上課沿用原本流程：包住 `__claude.call` 的 `task:'sbdraw'`，要求後面加這堂課的說明，回來的 JSON 最後面放 `plans`＋`pick`，所以進度條、一節一節往下都是核心原本的功能。上到哪一節存在 `nt_tutor`。
- 依賴：`app.html` 的 `F.T.src='app-learn.html';`（剛好一處）、`__mixOutline`、`__mixOutlineReset`、`__mixPlanHold`、`__triLive`、`__mixBr.claude`／`qtts`、核心提示「【開課先給路線】…"no_plan":true）。」這段文字（改了就不會被拿掉，兩邊說明會打架）、`__ntHandout.open`、`__ntFiles`、伺服器 `/usage`。
- 沒做：方案與講義次數（商業版）、家長、到時間提醒通知、跨裝置同步。
- 測試：`TZ=Asia/Taipei node plan.test.js`、`tut.js`，在 `/mnt/project-files/tutor-mode/test/`。
