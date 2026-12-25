# 手機複習技能（12/25）
只在手機版（app-phone.html）。`nt_skills=0` 整個關掉。
- `skills-core.js`：間隔複習（1、3、7、14、30 天，有考試就不排到考後）、換數字樣板與驗算、對答案。純計算，測試 `node app/test/skills-core.js`。
- `skills.js`：畫面與 AI。資料在 localStorage `nt_skills_data`（只在這支手機，還沒有同步）。
- 測試：`node app/test/skills.js /tmp/sk [a|b]`（a 畫面、b 上課中）。

## 為什麼以前叫不到
MIX A 之後，學生說的話直接給分鏡老師，助理的工具一次都不會被呼叫；首頁入口 `#agModes` 也被藏起來。
現在：包住 `__claude.call` 的 `sbdraw`，學生說「做成字卡／複習字卡／錯題再考／這題加進錯題／考前衝刺」就由程式直接做，不叫老師，不動上課核心。

## 什麼時候會叫 AI
- 做卡（課、講義：Haiku，不夠好才換 Sonnet 5.6；照片、主題：Sonnet 5.6）。有教材時，每張卡要附教材原句，程式找不到那句就丟掉。
- 錯題第一次建樣板（Sonnet 5.6）。之後換數字、算答案、對答案都不叫 AI。樣板要過三關：代回原題等於原答案、第二條算式成立、隨機 20 組都算得出來。算不成樣板的題目改成普通翻卡。
- 下課 6 秒後自動做一次卡（同一堂只補新內容；`nt_skills_data.auto=0` 關）。

## 坑
- 不要在本畫面的刪除鍵用 class `x`：back.js 的返回鍵會去按最後一個 `button.x`，等於按返回就刪掉。
- `.vw` 不要加 will-change:transform，叉叉會跟著捲走，返回鍵就找不到它。
