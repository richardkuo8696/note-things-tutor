# 整夜打磨（2026-12-22 19:00 → 12-23 08:00 台灣）
- 正式版保留點：main 25a46c0；固定副本 `versions/official-1222/app.html`，功能紀錄在同一個資料夾的 README。
- 整合分支：`claude/project-thread-u85bay`。測試網址：https://claude-project-thread-u85bay.note-things-tutor.pages.dev/app.html
- **整夜不合進 main**（main 一更新就會送到 Richard 的平板）。`qwen-relay/` 也不改（正式伺服器共用），要改先寫成建議。

## 合併
1. 從 `origin/claude/project-thread-u85bay` 開自己的分支，一件事一個小 PR，base 設成這條分支。
2. **只提交原始檔**。`mixa.html mixa-s.html app.html app-*.html v5*.html login.html mixa/engine.html mixa/v/` 是產生檔，本機建來測就好，提交前 `git checkout` 還原；合併後 GitHub Actions「升級版自動重建」會重建並提交。
   還原後若 mixa/v 有新檔要刪掉。
3. 合併前：`python3 mixa/build.py && python3 v5/build.py && python3 app/build.py`、`node night/syntax.js …`、自己那區的測試。合併自己的 PR 用 REST squash。
4. 每個 PR 內文寫：改了什麼、改前後數字、怎麼測的。沒測的要寫沒測。退步就 revert。

## 檔案分工（要改別人的檔案，先傳訊息給負責人）
| 區 | 檔案 |
|---|---|
| 核心 | mixa/mix-voice.js、beta/、mixa/build.py、mixa/boot.js、textmode.js、lessons.js、learner.js、resume.js、v15/、app/tutor-*.js |
| 元件 | sbe/、engine/、mixa/ 的 gen gen2 styles geo lab cube solid tools marks ckt art mathtext kin-host |
| 介面 | app/ 的 line-ui flow gold line-glow notes-ui、v5/、mixa/ 的 ui2 ux motion mic-ui teach-ui mobile skin |
| 性能 | app/build.py、sw.js、notes/ 的繪圖與儲存、mixa/speed.js、載入順序；其他檔案的效能修正交給負責人或先講好 |
| 抓 bug | mixa/ 的 server cloud drive ocr、app/ 的 notes-math*、notes/ 其餘；別區的 bug 附重現步驟交給負責人 |

## 起點數字與總清單
見 `night/STATUS.md`。
