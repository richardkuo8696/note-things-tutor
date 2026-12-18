# Note Things 2D（手機）：分鏡引擎 v2 即時版＋語音

獨立測試版，不動其他版本。
- 引擎：engine.html／sb.js／lib/ 取自 engine-lab/web（分支 claude/project-thread-f0wutp），engine.html 多了 `gate`（旁白念完才換格）。
- 流程：第 1 段 Sonnet 5.5 effort low 串流邊寫邊播＋背景看圖檢查；第 2、3 段前一段播放時 effort high 寫＋medium 檢查；回來不是 JSON 就重寫一次。
- 語音：ElevenLabs Scribe 即時聽寫（講完自動送出）、ElevenLabs 念每格旁白（念稿前處理 speak.js 由 build.py 從 cine/ 產生）。
- 金鑰：設定裡填 Anthropic 與 ElevenLabs，只存在手機 localStorage。
- APK：note-things repo 的「Android 2D」workflow（套件 com.notethings.phone2d）。
