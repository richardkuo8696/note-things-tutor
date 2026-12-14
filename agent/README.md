# Note Things 助理測試版（agent.html）

手機版「老師＋生活助理代理人」的獨立測試版。主線 `index.html` 與 `v15.html` 都不動。

- 產生：`python3 v15/build.py && python3 agent/build.py` → `agent.html`
- 網頁：https://richardkuo8696.github.io/note-things-tutor/agent.html（合併後）
- App 外殼：`android-agent/`（套件 `tw.richard.v15agent`，可與 1.5 測試版並存）。`.github/workflows/agent-apk.yml` 只做編譯檢查，不發佈 Release。

## 怎麼運作
1. 老師（語音）多兩個背景工具：`assistant`（把日常瑣事交給代理人）、`confirm`（他同意或拒絕寄信／刪除）。
2. 代理人＝Claude 帶工具（`agent.js` 的 `TOOLS`）：提醒／待辦／行程／習慣、讀書計畫、筆記、字卡、寄信草稿、例行事項、記憶、旅遊行程、清單、記帳、導航、手機動作（鬧鐘、計時、行事曆、分享、天氣），加上網搜尋。日常簡單的事用 Haiku，旅遊、規劃、比較、查資料、看照片用 Sonnet；不用 Opus。
3. 結果一律畫成動畫卡（時鐘、時間軸、清單、字卡、信封、行程、打勾清單、花費長條、比較、路線），再請老師用說的轉述。沒開語音時用手機語音念；無語音模式只顯示動畫＋文字。
4. 寄出、刪除一律先問；付款不做。
5. 主動功能：到時提醒、到期前追蹤、早安簡報、晚間回顧、習慣打卡、每日查新消息（設定頁可設時間）。
6. 原生（`window.NativeAgent`）：提醒排程（關 App 也會響、開機重排）、通知上的「完成／10 分鐘後」、桌面小工具、快速設定「問老師」、長按圖示捷徑（說話、打字、今天）、系統鬧鐘與計時器、行事曆新增畫面、郵件草稿、地圖導航、大概位置。

資料只存在裝置上（localStorage `ag_*`）。
