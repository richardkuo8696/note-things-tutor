# 第二晚打磨（2026-12-25 23:18 → 12-26 07:00 台灣）
- 退回點：main `7a085cd954c1993c8145e52ae261bc9b410c6b65`（PR 877）。退回＝在 main `git revert -m 1 <今晚的合併>`。
- 整合分支：`claude/project-thread-u85bay`（23:20 已重設成和 main 相同）。今晚的 PR 一律 base 這條，不直接進 main；監督檢查後約 05:45 一次進 main。
- 只用模擬與假 AI，不花 AI 費用；`qwen-relay/`、`mixa/mix-voice.js`、`beta/`（bridge）、收音斷句今晚不動。不刪功能、不改筆記資料格式。

## 時程（台灣）
第一批 01:30 前進整合分支；之後每批做完就進。05:00 停止新東西，05:20 只修監督退回的，05:30 凍結，05:45 進 main，06:40 安裝檔完成。

## 合併
1. 小 PR、只交原始檔；產生檔（mixa*.html app*.html v5*.html login.html mixa/engine.html mixa/v/）由「升級版自動重建」重建。
2. 合併前：接上最新整合分支 → 三個 build.py → `node night/syntax.js` → 自己那區測試；**有一項沒過就不合併**。REST squash。
3. PR 內文：對應他哪一句話、前後數字、截圖位置、沒測的。截圖放 /mnt/project-files/night-1225/<哪一路>/。

## 檔案分工（改別人的檔案先傳訊息）
| 路 | 擁有的檔案 |
|---|---|
| 元件 | sbe/ engine/ mixa/ 的元件、act move styles gen* figs* 等 |
| 動畫 | app/tap.js fluid.js flow.js back.js lazy-frames.js build.py root_vars.py split.py、mixa/motion.js |
| 質感 | app/gold.js looks.js phone-look.js shell-bar.css files-ui.js more.js tell.js type-ui.js settings-ui.js notes-ui.js；line-ui.js 裡的靜態樣式（圓角、邊、影子、字、底） |
| 語音 | app/line-ui.js 的線、按鍵位置、手勢邏輯；line-glow.js、mixa/mic-ui.js；新程式放獨立新檔 |
- line-ui.js 兩路共用：質感只改樣式值，語音改邏輯和位置；語音新鍵的材質一律用 gold.js 的 --gd* 變數，不自己寫顏色。
- 進出場、按下、模糊只由動畫那路提供（fluid／tap）；別路要動畫就呼叫它，不自己寫 transition。
- build.py 加一行掛新檔可以自己加，不用問。

## 監督怎麼驗（逐條對原話）
- 動畫：全新開啟後**第一次**點 vs 第三次點，最長一格、掉幀數、總時長；退回點與新版交錯量至少三輪；CPU 慢 4 倍。逐格圖看得到柔邊、縮放。大小、位置不可跳。
- 質感：同畫面前後對照（平板白金、黑金、手機、設定、檔案、筆記）。
- 語音：每個常用動作的步數與滑動距離前後表；7 種外觀、橫直向不壓到圖和題目。
- 元件：轉場 150 毫秒連拍；重疊數、出圖時間、老師要填的欄位數前後對照。
