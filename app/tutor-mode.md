# 家教模式

Richard 12/22：主畫面旁邊加一顆「家教模式」，像老師幫學生排課、上課；沒按就跟原本一樣。
Richard 12/28：點進去要有行事曆，可以自己點、也可以請它自動排，要流暢連貫；他擔心規劃型的 AI 容易有 bug、讓人厭煩。

## 規則
- 一個畫面：行事曆一直在，旁邊（直拿和手機在下面）只換「現在這一天」。不要再做成一頁一頁換。
- 日期、時數、漏課順延、搬動、自己加課全部由 `tutor-plan.js` 算。AI（Sonnet）只把考試範圍切成一堂一堂，一場考試一次；沒網路、沒回應、格式不對就用 `plain()` 照學生寫的範圍切，並留「請老師再細分」。
- 簡單的話（「週三不行」「一月十二號考微積分，極限到連鎖律」）由 `hear()` 直接懂，聽不懂才問 AI。
- 使用者搬過的課 `pin`，程式不動它，只有過期或超過考試日才放開。沒事（`settled`）就一堂都不動。別堂被動到時列出從哪天到哪天；每一步可以「復原」。
- 加第二科時，別科不動就放得下，就不動別科（`fit`）。
- 考完的那科，沒上的課收進 `exam.rest`，改考試日會回來。

## 檔案
- `app/build.py` 把 `tutor-plan.js`、`tutor-mode.js` 寫進 `app-learn.html`、`app-phone.html`。改完要重跑。
- 資料 `localStorage nt_tutor`：`exams[]`、`lessons[]`（`e`＝哪一場考試、`at`、`min`、`pin`、`own`＝自己加的）、`avail`、`off`、`days`（那天上過了）。最外層的 `exam`、`subject`… 是最近一場的複本，給舊版程式讀。舊資料由 `upgrade()` 自動轉。
- 上課沿用原本流程：包住 `__claude.call` 的 `task:'sbdraw'`，回來的 JSON 後面放 `plans`＋`pick`。
- 依賴：`__mixOutline`、`__mixOutlineReset`、`__mixPlanHold`、`__triLive`、`__mixBr.claude`／`qtts`、核心提示「【開課先給路線】…"no_plan":true）。」（改了建置會停下來提醒）、`__ntHandout.open`、`__ntFiles`、伺服器 `/usage`。
- 沒做：提醒通知、答錯過幾天再考、拍考試範圍、跨裝置同步、方案限制（599 以上才有家教模式，屬於上架版）。

## 測試（不花錢）
- `TZ=Asia/Taipei node app/test/tutor-plan.test.js`：計算＋一萬步隨機檢查。
- `node app/test/tutor.js`：13 種情況。`PHONE=1`、`W= H=`、`LOOK=chalk`、`OUT=資料夾`、`ONLY=名稱`。
- `node app/test/tutor-monkey.js 500 種子`：整個畫面亂按。
