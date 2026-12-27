# samsung-notes 0.2.0（MIT，https://www.npmjs.com/package/samsung-notes）
讀三星筆記 .sdocx 的程式，原檔照抄（reader.js、parse.js、scene.js，LICENSE 一起放）。
app/build.py 的 `SDOCX` 把三個檔接成一段放進筆記頁（window.__ntSdocx），接的時候改兩個地方：
- 解壓縮改用 app/move.js 自己的（不帶 fflate）。
- 筆跡不轉成外框圖，交給 app/move.js 變成可以再改的筆跡（不帶 perfect-freehand）。
