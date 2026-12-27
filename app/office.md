# 筆記匯入 Word、PPT（2026-12-27）

檔案頁「匯入」選 .docx、.pptx，會變成一本可以直接寫的筆記，跟匯入 PDF 一樣。全部在裝置上做，沒有 AI、沒有伺服器、沒有費用。

## 怎麼做
1. `app/office.js`（筆記頁，`window.__ntOffice`）把檔案交給一個關起來的 iframe（`sandbox="allow-scripts"`，沒有 same-origin，另有 CSP），別人給的檔案碰不到筆記和登入。
2. 框裡的 `vendor/office/office.js` 排版，每頁交回一張 JPEG。PPT 用 pptx-renderer；Word 用 docx-preview 加上自己的分頁（一頁一欄，照 Word 存在檔案裡的換頁位置）。Word 裡的圖表、形狀、SmartArt 包成一張投影片交給 pptx-renderer 畫；WMF／EMF（MathType 公式）另外畫。
3. 圖包成 PDF，後面跟匯入 PDF 走同一條路，所以檔案頁、「搬過來」、學習頁加的檔案都能用。

`office.js` 約 1.7 MB，第一次匯入 Word／PPT 才下載，之後 service worker 留著；APK 裡直接帶著。

## 範圍
- 收 .docx .docm .dotx .pptx .pptm .ppsx .potx。舊的 .doc、.ppt 會請他另存成新格式；有密碼、壞掉、太大都會說。
- 頁面是圖，字不能選。動畫只有最後的樣子。
- 平板沒有標楷體、微軟正黑體這些字型，用內建的代替，複雜版面可能差一兩行。
- 圖表標題和部分座標字可能跟原檔不同。

## 改它
- 引擎：改 `vendor/office/engine.js`，照 `vendor/office/build.js` 開頭的指令重打包，再跑 `python3 v5/build.py && python3 app/build.py`。
- docx-preview 的修正寫在 `build.js` 的 `FIX`；升級後對不上會停下來。
- 套件授權在 `vendor/office/LICENSES.txt`。

## 檢查
`node app/test/office.js`（main、bad、learn 可以分開跑）。測試檔是自己做的。
還沒用真的老師檔案、真平板、iPad 測過。Android 選檔視窗在 App 裡不設限種類，是照系統行為推測的，也還沒在真機看過。
