# 語言版（en.html）

一份字典加一份規則就是一種語言。正式版（app.html、app-learn.html…）和核心程式都不改，全部在另外產生的頁面上處理。

- `en.json`：`ui` 是介面的字，`fig` 是圖裡的字，左邊中文、右邊英文。`{}` 是會變的部分；順序不同時英文那邊寫 `{0}`、`{1}`。`punct` 標點、`locale` 日期寫法、`skip` 不要翻的地方（選擇器）。
- `en.js`：老師用什麼語言講、聽到的整句指令（stop → 暫停）、念稿的念法。
- `lang.js`：每種語言共用。程式照樣寫中文，畫上去之前換掉；程式讀回畫面上的字時還給它中文。
- `build.js`：產生 `en.html`、`en-learn.html`、`en-notes.html`、`en-phone.html`、`mixa/en.engine.html`、`lang/v/*`。這些都不要手改。

## 正式版有改動時
併進來，跑完原本三支 `build.py` 後再跑 `node lang/build.js`。核心改到 `PATCH` 列的地方會直接停下來說是哪一處。新加的中文還沒翻時照樣顯示中文，用下面的檢查找出來。

## 加一種語言
複製 `en.json`、`en.js` 成 `ja.json`、`ja.js`，翻右邊、改規則，再跑 `node lang/build.js` 就有 `ja.html`。

## 檢查
- `node lang/test/unit.js`：指令、念稿、回音判斷。
- `node lang/test/look.js 輸出資料夾 tl|tp|ph|pl learn,notes,files all`：每個按鍵點一次，列出還沒翻的、超出按鍵的，並拍照。
- `node lang/test/figs.js 1/4`：圖的範例用中英兩種引擎各畫一次，列出沒翻的、多出來的疊字。
