# 一鍵匯入專案（12/27，app/move.js、app/first.js）

Richard：一個連接鈕，找到其他筆記 App 的資料夾，整個搬進來、之後自己同步，最好跟原本一模一樣。

## 規則
- 只讀，來源那邊的檔案絕對不動。
- **畫面上不出現任何別家 App 或公司的名字**（12/27 22:50 Richard）。用看得出來的樣子描述（`look()`，和手勢設定共用 app/opstyle.js 的 look），圖自己畫（move.js 的 ART），不用標誌。只有 Google 雲端硬碟留名字，不然不知道連到哪。`node app/test/move.js first` 會檢查。
- Goodnotes、Notability、OneNote 的原始檔都不讀（條款不准反向工程），遇到就跳過，告訴使用者改選 PDF。
- 三星 .sdocx（筆跡能再改）：他自己用的正式版有，上架版一定要 `MOVE_RAW=0 python3 app/build.py`，只收 PDF。程式在 vendor/samsung-notes（MIT）。

## 第一次打開（app/first.js）
順序：一鍵匯入專案（可跳過）→ 登入 → 開場引導。就是檔案頁的 move 那一頁拿掉旁邊的東西，沒有第二套畫面。
localStorage `nt_first`：new＝還沒做完；in＝做完或跳過（water.js 看到 in 就一定跑引導，不管已經有筆記）；old＝原本就在用的人，不出現。判斷在 build.py 的 FIRST0，要排在 <head> 最前面，別的程式還沒寫東西之前。手機版（app-phone.html）沒有筆記，不出現。

## 入口
檔案頁「新增」、「備份與同步」最下面、空白檔案頁的卡片，都叫「一鍵匯入專案」。頁面是檔案頁的 `sel = 'move'`。

## 畫面（12/27 21:07 Richard：太複雜、按鈕太多，只要一個鍵）
- 第一頁只有一顆大鍵，按了直接開選資料夾（外殼不能選資料夾就是選檔案）。底下一行小字「還沒匯出？看怎麼做」才會看到五種筆記的樣子和步驟；每一種也只有一顆主鍵。不要再加鍵。
- 做不到的：Android、iPad 不准讀別的 App 裡面的檔案，所以一定要先匯出、選一次資料夾。
- 搬來的全部放進筆記裡的「匯入的筆記」。以前建的「三星的檔案」「之前的檔案」認編號（nt_move 的 box）照舊用，不改名。
- 原本的子資料夾記在筆記本的 folder，檔案頁在那個資料夾裡分組顯示（files.js 的 grp）。
- 裡面沒有 PDF：說「這裡沒有 PDF」，一顆「看怎麼匯出」直接到那一種的步驟。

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
`node app/test/move.js`（first、zip、drive、native、raw；MOVE_PDFS=資料夾 可以拿真的 PDF 來搬）；`view` 拍畫面。
沒測過：真的 Google 帳號、真的 Goodnotes／Notability／三星匯出的檔、真平板。
