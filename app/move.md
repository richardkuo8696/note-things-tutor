# 從其他 App 搬過來（12/27，app/move.js）

Richard：一個連接鈕，找到其他筆記 App 的資料夾，整個搬進來、之後自己同步，最好跟原本一模一樣。

## 規則
- 只讀，來源那邊的檔案絕對不動。
- 正式版、上架版只收各家自己匯出的 PDF（和照片、壓縮檔）。**不讀原始檔**：Goodnotes、Notability 的條款都不准反向工程、也不准拿來做競爭產品；三星服務條款不准反向工程。.goodnotes／.note／.ntb／.one／.sdocx 遇到就跳過，告訴使用者改選 PDF。
- 三星 .sdocx（筆跡能再改）只有測試版會打包：`MOVE_RAW=1 python3 app/build.py`。不可以合併進 main，除非 Richard 說可以。程式在 vendor/samsung-notes（MIT）。
- 不用別家的 logo，不寫「官方合作」。

## 入口
檔案頁「新增」→ 從其他 App 搬過來、「備份與同步」最下面、空白檔案頁的卡片、開場引導最後一步（water.js 的 bring）。頁面是檔案頁的 `sel = 'move'`。

## 畫面（12/27 21:07 Richard：太複雜、按鈕太多，只要一個鍵）
- 第一頁只有一顆大鍵「選資料夾」（外殼不能選資料夾就是「選檔案」），按了就整批搬。底下一行小字「還沒匯出？看怎麼做」才會看到五個 App 和步驟；每個 App 那頁也只有一顆主鍵。不要再加鍵。
- 搬來的全部放進筆記裡的一個資料夾：「三星的檔案」「Goodnotes 的檔案」…；不知道是哪個 App 就是「之前的檔案」。知道的依據：nt_from、資料夾名稱有三星、裡面有 .sdocx。認編號（nt_move 的 box），他改名也找得到。
- 原本的子資料夾記在筆記本的 folder，檔案頁在那個資料夾裡分組顯示（files.js 的 grp）。
- 裡面沒有 PDF：說「這裡沒有 PDF」，一顆「看怎麼匯出」直接到那個 App 的步驟。

## 來源
| 種類 | 怎麼拿 | 之後自己同步 |
|---|---|---|
| 選檔案 | 可多選、可以是壓縮檔（Goodnotes 選資料夾匯出就是一個壓縮檔） | 不會 |
| 資料夾 | 平板、iPad App 用外殼的 NTMove（NTMove.java、ios/App/MoveFolder.swift；要新的安裝檔才有）；電腦用 showDirectoryPicker | 會 |
| Google 雲端硬碟 | 自己找名字是 Goodnotes、Notability 的資料夾 | 會 |

- 雲端硬碟要另外一把唯讀權杖（drive.readonly，mixa/drive.js 的 readToken）。原本的 drive.file 看不到別的 App 建的檔案。只有按「連雲端硬碟」才開 Google 視窗；過期就顯示「按一下，再連一次」。
- drive.readonly 是 Google 的「受限」權限：公開給名單外的人用之前要過 Google 驗證。
- iPad 外殼沒有 Google 登入，所以沒有雲端硬碟；可以選資料夾、選檔案。

## 同步
檔案頁開著、沒在上課，每個來源 10 分鐘看一次。帳記在 IndexedDB `nt_move`（led＝哪一份變成哪一本、src＝連了哪些、old＝換下來等著清的檔）。
- 沒變：不下載。變了：同一本換掉那幾頁的底，多的頁接在後面。
- 自己在上面寫過：頁數一樣就只換底，字留著；頁數不一樣就另放一本新的（對不準是哪一頁，硬換字會跑掉）。
- 自己丟進垃圾桶的，同步不會再放回來；自己再選一次檔案才會。
- 換下來的舊 PDF：確定沒有任何一本還在用才刪。

## 給別的程式
- 選了哪個 App 寫在 localStorage `nt_from`（goodnotes｜notability｜samsung｜onenote｜apple），同時發 `nt-from` 事件。手勢層（app/gest.js）用。
- 某個 App 的步驟那頁留一個空的 `<div data-nt-gest></div>`（搬好的那頁拿掉了，要簡單）。

## 檢查
`node app/test/move.js`（zip、drive、native；MOVE_PDFS=資料夾 可以拿真的 PDF 來搬）；`view` 拍畫面；`raw` 要先用 MOVE_RAW=1 建。
沒測過：真的 Google 帳號、真的 Goodnotes／Notability／三星匯出的檔、真平板。
