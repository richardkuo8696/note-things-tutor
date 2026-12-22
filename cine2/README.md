# cine2：3D 引擎測試版（借用 2D 引擎的做法）

舊 3D（cine/）畫錯的根本原因：形狀、公尺、位置、鏡頭都由模型自己寫。這一版跟 2D 引擎一樣，模型只給「元件種類＋題目數字」，其他全部由程式算。

- `rigs-*.js` 元件；`stage.js` 取景、標籤、數值列；`screen.js` 把 `mixa/engine.html` 當看板；`lesson.js` 分鏡整理；`prompt.js` 元件說明。
- `prompt2d.js`、`srv.js`、`places.js` 是 `build.py` 從 mixa/、vcmp/ 抽出來的，不要手改。改完任何檔案跑 `python3 cine2/build.py`（會換版本號）。
- 檢查：`node test/unit.mjs`、`calc.js`（數值）、`sweep.js 2 0`／`2 1`（出框、重疊、跳動）、`fuzz.js 1`（亂寫參數）、`stream.js`（整條流程）、`page.js`（截圖）。
- 正式版（app.html、mixa.html）沒有連到這裡。
