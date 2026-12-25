# Note Things iPad 版

用 WKWebView 包正式版網頁（`app.html`：MIX A＋筆記），和 `android/` 並存、互不影響。

- `bundle.sh`：把網頁收進 `Web/`（不進 repo）。`project.yml`：Xcode 專案來源（XcodeGen）。
- `App/WebFiles.swift`：網頁來源固定是 `notethings://localhost`，筆記綁在這個來源，**上線後不可改**。伺服器 `qwen-relay/worker.js` 的 `DEF_ORIGINS` 要有它，不然不能登入。
- `App/shell.js`：接給網頁的物件（`NativeDL`、`NativeNotes`、`NativeEdge`），名稱同 Android。
- `App/pencil.js`：Apple Pencil。沒有壓力的筆（USB-C 款）改用固定粗細；點兩下、擠壓、工具盤、斜寫螢光筆。只由這個外殼注入，不影響 Android 和 S Pen。
- `App/WebUpdate.swift`：開 App 時抓 Release `ipad-web` 的新網頁，下次開啟換上；失敗或新版打不開就退回。`pack.py` 打包，`.github/workflows/ipad-web.yml` 在 main 上線時發布。改到 `App/` 裡的程式才需要重裝 App。
- `UITests/`：雲端 iPad 模擬器檢查並截圖。
- 打包：GitHub Actions「Note Things iPad」（`.github/workflows/ios.yml`），產出未簽章 `.ipa` 和截圖，放在 Release `ipad-build-N`。

還沒做：簽章與 TestFlight（要 Apple 開發者帳號）、Google 登入與雲端硬碟授權、選裝置資料夾。
