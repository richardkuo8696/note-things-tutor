# Note Things iPad 版

用 WKWebView 包正式版網頁（`app.html`：MIX A＋筆記），和 `android/` 並存、互不影響。

- `bundle.sh`：把網頁收進 `Web/`（不進 repo）。`project.yml`：Xcode 專案來源（XcodeGen）。
- `App/WebFiles.swift`：網頁來源固定是 `notethings://localhost`，筆記綁在這個來源，**上線後不可改**。伺服器 `qwen-relay/worker.js` 的 `DEF_ORIGINS` 要有它，不然不能登入。
- `App/shell.js`：接給網頁的物件（`NativeDL`、`NativeNotes`、`NativeEdge`），名稱同 Android。
- `UITests/`：雲端 iPad 模擬器檢查並截圖。
- 打包：GitHub Actions「Note Things iPad」（`.github/workflows/ios.yml`），產出未簽章 `.ipa` 和截圖，放在 Release `ipad-build-N`。

還沒做：簽章與 TestFlight（要 Apple 開發者帳號）、Google 登入與雲端硬碟授權、選裝置資料夾、網頁自動更新、Apple Pencil 點兩下。
