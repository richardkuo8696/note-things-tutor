# 高畫質 PDF（app/pdf-out.js，12/29）

原因：以前整頁先畫成一張 JPEG（1600 或 2246 px）再包成 PDF，字、線、手寫全部變成像素，而且匯出視窗預設是「標準」，所以放大就糊。

現在（畫質「高畫質」，預設）：
- 講義底圖：把原本 PDF 的那一頁直接嵌進去，字和線都是原檔的向量。
- 手寫：把引擎畫的筆畫外框轉成曲線（誤差 0.08 單位），底紋、格線也是向量。
- 文字框、數學式、膠帶、便利貼：384 dpi 圖塊；插入的圖片用原始解析度。
- 有密碼、註解或隱藏圖層的 PDF：該頁改用 4400 px 圖，內容才不會少。
- 有書籤的頁會變成 PDF 目錄。

用法：`window.__ntPdf.build(pages, {title, outline, on, stop})` 回傳 Blob。引擎的掛鉤在 app/build.py 的 `pdf_hook`；pdf-lib（vendor/pdf-lib，MIT）第一次匯出才載入。
「小檔案」仍是原本的 JPEG 做法。一鍵生成的講義 24 頁以內改畫 300 dpi（android/web/handout.js）。
