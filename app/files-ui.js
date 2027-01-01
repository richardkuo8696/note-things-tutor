/* 檔案頁、一鍵講義、AI 整理（12/22 夜）：和學習頁、筆記同一套白金／黑金。
   根因：檔案頁有自己的一組顏色變數（android/web/files.css），換主題時沒有跟著換，所以選取是灰的、主要按鍵是黑的、遮罩是灰黑的。
   這裡只把那組變數接到 gold.js，再補清單的樣子；功能和資料都沒動。 */
(() => {
  if (!window.__ntLineN) return; const D = document, css = D.createElement('style'); css.id = 'ntFilesUi'; const F = 'html.gd #ntFiles#ntFiles', A = 'html:is(.gd,:not(.gd)) #ntFiles#ntFiles';   /* A：每種外觀都要有的版面（尺寸、位置、線條）。只寫在 F 底下的話，黑板、紙本等外觀的圖示會撐滿、變成黑色色塊 */
  css.textContent = `
  ${F},html.gd #nqOnb{--pane:var(--gdF1);--ink:var(--gdInk);--mut:#6a6255;--line:var(--gdFl);--fill:var(--gdF);--fill-h:var(--gdFl);--accent:#a87b29;--on-accent:var(--gdOn);--sheet:#fdfbf6;--field:var(--gdF);--field-line:var(--gdFl);--tint:rgba(190,148,66,.14);--scrim:var(--gdVeil);--ctl-r:16px;--gdF1:rgba(255,254,250,.66)}
  html.gd.gdK #ntFiles#ntFiles,html.gd.gdK #nqOnb{--mut:#a89e8b;--accent:#d8b065;--sheet:#26221d;--gdF1:rgba(255,236,200,.035)}
  ${F}{background:var(--gdBi) fixed,var(--v5bg)!important}
  /* 右上的鍵 */
  ${A} :is(.nfBtn,.nfMini:not(.ico)),html:is(.gd,:not(.gd)) #v5Add#v5Add,html:is(.gd,:not(.gd)) #v5Gear#v5Gear{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;border-radius:23px!important;box-shadow:var(--gdPs)!important;font-weight:600;transition:scale .16s!important}
  ${A} header :is(.nfBtn,#v5Add,#v5Gear){height:46px;min-width:46px}${A} #nfAI{width:auto!important;padding:0 18px!important}${A} #nfAI span{display:inline!important}
  html:is(.gd,:not(.gd)) #v5Add#v5Add{width:auto;padding:0 20px 0 16px;display:flex!important;align-items:center;gap:6px;font:600 15px/1 inherit}html:is(.gd,:not(.gd)) #v5Add#v5Add::after{content:"新增";font-size:15px;letter-spacing:0}
  ${A} :is(.nfBtn.pri,#hoGo,#hoSave),html:is(.gd,:not(.gd)) #v5Add#v5Add{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  ${A} :is(.nfBtn,.nfMini):active,html:is(.gd,:not(.gd)) :is(#v5Add,#v5Gear):active{transform:none}
  html.gd #v5Pop#v5Pop{background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0;border-radius:24px;padding:8px;box-shadow:var(--gdPanS)}html.gd #v5Pop button{min-height:48px;border-radius:16px;font-size:15px;color:var(--gdInk)}html.gd #v5Pop button:hover{background:var(--gdF)}html.gd #v5Pop svg{color:var(--gdLn)}
  /* 右上的鍵和外框左上的切換列同一條水平線，左右邊緣也跟它切齊（位置由 line() 量好）。直拿放不下字時依序只留圖示：一鍵生成講義 → AI 整理 → 新增；
     以前直拿一定掉到第二排，橫拿也低了 11 px */
  ${A}.fl1 header{padding:calc(var(--fhC) - 23px) calc(14px + max(env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))) 13px var(--fhR)!important;min-height:0!important;gap:10px}${A}.fl1 .nfBody{padding:0 calc(14px + max(env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))) 14px;gap:12px}${A}.fl1 header>:not(.nfGrow){flex:none;white-space:nowrap}
  ${A} header #nfHo span{display:inline!important}${A} header #nfHo{width:auto!important;padding:0 16px!important}
  ${A}.flA #nfHo span{display:none!important}${A}.flA #nfHo{width:46px!important;padding:0!important}
  ${A}.flB #nfAI span{display:none!important}${A}.flB #nfAI{width:46px!important;padding:0!important}
  html:is(.gd,:not(.gd)) #ntFiles.flC #v5Add#v5Add{width:46px;padding:0;justify-content:center}html:is(.gd,:not(.gd)) #ntFiles.flC #v5Add#v5Add::after{display:none}
  ${A} .nfRow .nfBtn{width:auto!important;min-width:76px;padding:0 18px!important}   /* 760 以下的平板直拿：視窗裡的字鍵被壓成 44 寬，「取消」「移到垃圾桶」疊在一起 */
  ${A} .nfRow .nfBtn.danger{color:#fff!important;background:var(--danger)!important;box-shadow:none!important}
  ${A} .nfCr{font-style:normal}@media(max-width:899px){${A} .nfCr{display:none}}   /* 直拿：一行放得下，不要寫到一半變成點點 */
  @media(min-width:641px) and (max-width:760px){${A} #nfFolders{flex-basis:190px}}
  /* 左邊資料夾 */
  ${F} :is(#nfFolders,main){border-radius:26px;box-shadow:0 0 0 1px var(--gdFl)}html.gd.gdK #ntFiles#ntFiles :is(#nfFolders,main){box-shadow:0 0 0 1px var(--gdFl)}
  html #v5Gear#v5Gear svg,html #v5Gear#v5Gear svg *{stroke-width:1.85!important}${F} #nfSel{border-radius:16px;background:var(--gdF);box-shadow:none}
  ${A} #nfFolders button.main{font-weight:500}${A} #nfFolders button{border-radius:16px;margin:0!important;padding-left:14px}${A} #nfFolders button.tr{margin-top:auto!important}${A} #nfFolders button.on{color:var(--gdInk);font-weight:600}${A} #nfFolders button.on i{color:var(--accent)}
  /* 檔案：左邊是一本小本子 */
  ${F} main,${F} #nfFolders{background:var(--gdF1)!important}
  ${A} #nfHead{padding:22px 26px 12px}${A} #nfHead b{font-size:22px;letter-spacing:0}
  ${A} #nfList{padding:0 14px 18px}${A} #nfList .nfItem{min-height:72px;border:0;border-radius:18px;padding:0 6px 0 12px;gap:16px;contain-intrinsic-size:auto 72px;position:relative}
  ${A} #nfList .nfItem::after{content:"";position:absolute;left:70px;right:12px;bottom:0;height:1px;background:var(--gdF)}${A} #nfList .nfItem:last-child::after{display:none}
  ${A} #nfList .nfItem>i{width:42px;height:50px;flex:none;align-items:center;justify-content:center;border-radius:6px 11px 11px 6px;background:var(--gdP);box-shadow:inset 3px 0 0 var(--c0,var(--gdLn)),var(--gdPs)}${A} #nfList .nfItem[style*="--c:"]>i{--c0:var(--c)}
  ${A} #nfList .nfItem>b{font-size:15px;color:var(--gdInk)}${A} #nfList .nfItem.cur>b{color:var(--gdInk)}${A} #nfList .nfItem.cur{background:var(--gdF)}${A} #nfList .nfMini.ico{border-radius:16px}
  /* 名稱一行、說明在下面一行：平板直拿、並排時名稱才不會被說明擠掉 */
  ${A} #nfList .nfItem{display:grid;grid-template-columns:auto minmax(0,1fr);grid-auto-columns:auto;grid-template-rows:1fr 1fr;gap:3px 16px}${A} #nfList .nfItem>*{grid-row:1/3}${A} #nfList .nfItem>i{align-self:center}${A} #nfList .nfItem>b{grid-area:1/2;align-self:end;line-height:1.35}${A} #nfList .nfItem>span{grid-area:2/2;align-self:start;display:block;overflow:hidden;text-overflow:ellipsis;line-height:1.4}${A} #nfList .nfItem>:is(button,.nfMini){align-self:center}${A} #nfList .lvItem>span{padding-left:0}${A} #nfList .lvItem{gap:3px 12px;padding-block:0}${A} #nfList .lvItem .lvB{height:44px;min-height:44px;padding:0 16px;border-radius:22px!important}
  ${F} #nfFolders button :is(svg,i){flex:none}
  /* 視窗 */
  ${F} :is(#ntHo .hoSheet,#nfDlg .nfSheet){background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border-radius:28px;box-shadow:var(--gdPanS);color:var(--gdInk)}
  ${F} #ntHo input[type=text],${F} #ntHo textarea,${F} #nfDlg input{border-radius:18px;padding:13px 18px;font-size:16px}
  ${F} #ntHo .hoChips button,${F} #ntHo .hoCont,${F} #nfDlg .nfOpts button{border-radius:18px;background:var(--gdF);box-shadow:none}
  ${F} #ntHo .hoChips button.on,${F} #ntHo .hoCont.on,${F} #nfDlg .nfOpts button.on{background:var(--gdP);box-shadow:var(--gdAs)}
  ${F} #ntHo .hoLv button.on i{background:var(--gdM);border-color:var(--accent)}${F} #ntHo .hoLv button.past i{background:var(--accent);border-color:var(--accent)}${F} #ntHo .hoLv button.on b{text-decoration:none;color:color-mix(in srgb,var(--accent) 55%,var(--gdInk))}
  ${F} #ntHo .hoStg li.on i{border-color:var(--accent)}${F} #ntHo .hoStg li.done i{background:var(--accent);border-color:var(--accent)}
  /* 「更多」：跟學習頁的更多一樣，圖示加文字，不用一條條灰底 */
  /* 「⋯」的選單：從按下去的那顆鍵長出來，不再跳到畫面正中間、整頁變暗（跟「新增」、學習頁的「⋯」一致）。點旁邊就收 */
  ${A} #nfDlg#nfDlg.lnAt{padding:0}${A} #nfDlg#nfDlg.lnAt::before{display:none}
  ${A} #nfDlg.lnAt .nfSheet{position:absolute;left:var(--lnMx);top:var(--lnMy);width:336px;max-height:calc(100% - 24px);padding:12px;border-radius:26px;transform-origin:var(--lnMo);transform:scale(.86);transition:transform .26s cubic-bezier(.2,.9,.25,1)}
  ${A} #nfDlg.lnAt.on .nfSheet{transform:none}
  ${A} #nfDlg.lnAt .nfRow{display:none}${A} #nfDlg.lnAt .nfOpts{margin-top:0}${A} #nfDlg.lnAt h2{margin:6px 14px 8px;font-size:15px}${A} #nfDlg.lnAt.lnAt0 h2{display:none}
  ${A} #nfDlg .nfOpts.lnO{gap:2px}${A} #nfDlg .nfOpts.lnO button{background:none;min-height:52px;gap:14px;font-size:15px}${A} #nfDlg .nfOpts.lnO button:is(:hover,:active){background:var(--gdF)}${A} #nfDlg .nfOpts.lnO svg{width:22px;height:22px;flex:none;fill:none;stroke:var(--gdLn);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}${A} #nfDlg .nfOpts.lnO hr{width:calc(100% - 28px);margin:6px 14px;border:0;border-top:1px solid var(--gdFl)}
  /* 一鍵講義：黏在底部的那塊改用漸層接上去，沒有接縫 */
  ${F} #ntHo .hoMini .hoGoB{box-shadow:var(--gdMs)!important;border-radius:30px!important}${F} #ntHo .hoMini .hoTiny{background:linear-gradient(transparent,var(--gdPanF) 26px)!important}
  /* 頁尾那行小字的底往上長，把「生成」整顆墊住：不然內容捲過去時會從按鍵和小字中間的縫露出來 */
  ${A} #ntHo .hoMini .hoTiny{margin-top:-86px!important;padding-top:88px!important;pointer-events:none}${A} #ntHo .hoMini .hoGoB{z-index:3!important}
  html.nt-files.nt-files-now:not(.nt-files-out) #ntFiles#ntFiles{animation:none!important}
  /* 完成訊息跟筆記的短訊息同一種 */
  ${F} #nfToast#nfToast{top:22px;bottom:auto;padding:12px 20px;border-radius:22px;background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk)!important;box-shadow:var(--gdPanS)!important;translate:0 -14px;transition:opacity .2s ease,translate .5s cubic-bezier(.2,.9,.2,1);transform:translateX(-50%)}${F} #nfToast.on{translate:none}
  ${F} #ntHo .hoMini .hoChips.hoChips{grid-template-columns:repeat(auto-fit,minmax(56px,1fr))}${F} #ntHo .hoMini .hoChips button b{white-space:nowrap}
  ${A} #nfList .dvHero :is(h3,p){text-wrap:balance}
  /* AI 整理 */
  html.gd:not(.gdK) body:has(section[aria-label="AI 整理"]) #ntFiles#ntFiles{opacity:1!important}   /* 原本會半透明，後面的深色桌面透上來變一片灰 */
  html #ntHo#ntHo .hoPick.hoPick{inset:76px 16px 16px}@media(max-width:699px){html #ntHo#ntHo .hoPick.hoPick{inset:68px 6px 6px}}   /* 選排版：返回鍵原本被左上的切換鍵蓋住，按不到 */
  @media(min-width:700px) and (orientation:portrait){html #ntHo#ntHo .hoPick.hoPick{bottom:auto;max-height:calc(100% - 92px)}html #ntHo#ntHo .hoPkBig.hoPkBig img{flex:0 1 auto;width:100%;height:auto}}
  html #ntHo#ntHo .hoPick.hoPick{z-index:9}html #ntHo#ntHo:has(.hoPick.on) .hoSheet:not(:has(.hoPick)){visibility:hidden}   /* 底下「生成」的層級是 3，會浮在排版選擇上面 */
  @media(min-width:560px) and (max-width:999px) and (max-height:860px){html #ntHo#ntHo{padding:74px 20px 12px}html #ntHo#ntHo .hoSheet{max-height:100%}}   /* 直拿開鍵盤、上下並排：視窗頂到上緣，標題被左上切換列蓋住 */
  html.gd #ntHo .hoPick.hoPick{border-radius:28px;background:var(--gdPanO);box-shadow:var(--gdPanS)}html.gd #ntHo#ntHo .hoPkGrid.hoPkGrid button,html.gd #ntHo#ntHo .hoPkGrid.hoPkGrid button.on{box-shadow:none!important;background:none!important}html #ntHo#ntHo .hoPkGrid .hoPkTh.hoPkTh{outline:1.5px solid transparent;outline-offset:3px;transition:outline-color .24s ease}html #ntHo#ntHo .hoPkGrid button b{transition:color .24s ease}html #ntHo#ntHo .hoPkGrid button.on .hoPkTh.hoPkTh{outline-color:var(--gdLn,var(--accent))}html.gd #ntHo#ntHo .hoPkGrid button.on b{color:var(--gdLn)}html.gd #ntHo .hoPkTop.hoPkTop .nfBtn.ico{width:44px;height:44px}html.gd #ntHo .hoPkTop.hoPkTop .nfBtn.pri{min-height:44px}
  /* AI 整理後面的霧：和檔案頁其他視窗同一層做法，整片淡進淡出；nqOut＝正在收 */
  div:has(>section[aria-label="AI 整理"])::before{content:"";position:absolute;inset:0;z-index:-1;background:color-mix(in srgb,var(--v5bg) 76%,transparent);animation:ntVeilIn .28s ease backwards;transition:opacity .3s ease}html.gd div:has(>section[aria-label="AI 整理"])::before{background:var(--gdVeil)}div.nqOut:has(>section[aria-label="AI 整理"])::before{animation:ntScrimOut .28s ease-in-out both}@keyframes ntVeilIn{from{opacity:.06}}
  html.gd section[aria-label="AI 整理"]{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}html.gd section[aria-label="AI 整理"]::before,html.gd section[aria-label="AI 整理"]::after{display:none!important}
  html.gd section[aria-label="AI 整理"] [class*="_stats_"]>span{background:var(--gdF)!important;border:0!important;border-radius:20px!important}
  html.gd section[aria-label="AI 整理"] .nqOrgR{min-height:44px}html.gd section[aria-label="AI 整理"] [class*="_primary_"]{height:46px;padding:0 24px;border-radius:23px;background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  /* 黑板、紙本、深夜藍等風格沒有白金／黑金那組顏色：這幾塊共用的樣式改拿該風格自己的紙色、字色、重點色 */
  html:not(.gd) :is(#ntFiles #nfList,#ntFiles #nfHead,#ntFiles #nfFolders,#ntFiles>header,#v5Add,#v5Gear,#ntFiles #nfDlg,#ntFiles .lnStart,section[aria-label="AI 整理"],section[class*="_thread_"]){--gdP:color-mix(in srgb,var(--ink) 5%,var(--sheet,var(--v5bg,#888)));--gdPs:inset 0 0 0 1px var(--line),0 12px 26px -16px rgba(0,0,0,.4);--gdInk:var(--ink);--gdLn:var(--accent,var(--acc));--gdFl:var(--line);--gdF:color-mix(in srgb,var(--accent,var(--acc)) 16%,transparent);--gdM:var(--accent,var(--acc));--gdMs:none;--gdOn:#fff}
  section[aria-label="AI 整理"] [class*="_error_"]{background:var(--gdF)!important;color:var(--gdInk)!important;border-radius:16px!important;font-size:15px!important}
  html:not(.gd) #ntFiles#ntFiles #nfList .nfItem.cur>b{color:color-mix(in srgb,var(--accent) 45%,var(--ink))}html:not(.gd) #ntFiles#ntFiles{--mut:color-mix(in srgb,var(--ink) 76%,var(--sheet))!important}   /* 小字原本在紙本上只有 4 比 1 */
  html:not(.gd) #ntFiles#ntFiles #nfDlg.lnAt .nfSheet{background:var(--gdP);box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 14%,transparent),0 24px 60px -16px rgba(0,0,0,.5),0 6px 18px -6px rgba(0,0,0,.28)}   /* 小選單和後面的清單同色，要有邊和影子才分得開 */
  html:not(.gd) #ntFiles#ntFiles{--scrim:color-mix(in srgb,var(--v5bg) 76%,transparent)}
  /* 空的資料夾：和「上課紀錄」同一種樣子（圖、標題、按鍵） */
  #ntFiles#ntFiles #nfList .nfEmpty.lnEm{display:grid;justify-items:center;gap:0;margin:0 auto;padding:44px 16px 24px;color:var(--gdInk,var(--ink))}#ntFiles#ntFiles .lnEm>svg{width:112px;height:84px}#ntFiles#ntFiles .lnEm .a3{stroke:var(--gdLn,var(--accent))}
  #ntFiles#ntFiles #nfList .nfEmpty.lnEm>p{margin:14px 0 18px!important;font-size:17px!important;font-weight:600;line-height:1.4;color:inherit!important;opacity:1}#ntFiles#ntFiles .lnEm .hoBar{justify-content:center}
  /* 備份與同步：兩張卡對齊下面的清單；水位是淡淡一層，不是一塊實心金 */
  #ntFiles#ntFiles#ntFiles .mgCups{max-width:none;padding:8px 0 20px}#ntFiles#ntFiles#ntFiles .mgCup{border-radius:24px;height:184px;padding:20px 22px 30px}#ntFiles#ntFiles#ntFiles .mgCup b{font-size:17px;font-weight:600}#ntFiles#ntFiles#ntFiles .mgCup span{font-size:14px}#ntFiles#ntFiles#ntFiles .mgCup em{transition:transform .9s cubic-bezier(.3,.7,.2,1),opacity .5s}#ntFiles#ntFiles#ntFiles .mgCup:not(.on) em{opacity:.3}html.gd[data-lk][data-lk] #ntFiles#ntFiles#ntFiles .mgCup{--cA:var(--gdLn);--cB:color-mix(in srgb,var(--gdLn) 82%,#000)}
  #ntFiles#ntFiles #nfList .nfEmpty.lnE{margin:18px auto 0}#ntFiles#ntFiles #nfList .nfEmpty.lnE .hoBar{display:none}
  #ntFiles#ntFiles .lnStart{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:14px;padding:20px 0 8px;animation:dvIn .45s cubic-bezier(.2,.8,.2,1) both}
  #ntFiles#ntFiles .lnStart button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;display:flex;flex-direction:column;gap:4px;padding:20px 22px;border-radius:24px;background:var(--gdP);box-shadow:var(--gdPs);color:var(--gdInk);transition:scale .16s}#ntFiles#ntFiles .lnStart button:focus-visible{outline:2px solid var(--gdLn);outline-offset:3px}
  #ntFiles#ntFiles .lnStart svg{width:96px;height:72px;margin:0 0 8px}#ntFiles#ntFiles .lnStart .a3{stroke:var(--gdLn)}#ntFiles#ntFiles .lnStart b{font-size:17px;font-weight:600}#ntFiles#ntFiles .lnStart span{font-size:13px;color:var(--mut)}
  @media(min-width:641px) and (max-width:899px){#ntFiles#ntFiles .lnStart{grid-template-columns:1fr 1fr}}   /* 直拿：四張排成 2×2，不要 3 張＋1 張 */
  @media(max-width:640px){#ntFiles#ntFiles .lnStart{grid-template-columns:1fr;gap:10px;padding:16px 4px}#ntFiles#ntFiles .lnStart button{display:grid;grid-template-columns:48px 1fr;column-gap:12px;padding:12px 14px;align-items:center}#ntFiles#ntFiles .lnStart svg{width:48px;height:36px;margin:0;grid-row:1/3}#ntFiles#ntFiles .lnStart b{align-self:end}#ntFiles#ntFiles .lnStart span{align-self:start}}
  @media(max-height:500px) and (min-width:760px){html #ntFiles#ntFiles #ntHo .hoSheet{translate:86px 0}}   /* 手機橫拿：視窗頂到上緣，往右讓開左上切換列，標題才看得到 */
  @media(max-width:760px){#ntFiles#ntFiles :is(#nfList,.nfEmpty) .nfBtn:not(.ico){width:auto!important;min-width:0!important;padding:0 14px!important;border-radius:22px!important;white-space:nowrap!important;font-size:15px!important}#ntFiles#ntFiles :is(#nfList,.nfEmpty) .nfBtn:not(.ico) span{display:inline!important}}
  @media(max-width:640px){#ntFiles#ntFiles :is(#v5Add,#nfAI){white-space:nowrap!important}#ntFiles#ntFiles #nfAI span{display:none!important}#ntFiles#ntFiles #nfAI{width:46px!important;padding:0!important;justify-content:center!important}
    #ntFiles#ntFiles #nfHead{flex-wrap:wrap}#ntFiles#ntFiles #nfHead>*{white-space:nowrap}
    html #ntFiles#ntFiles #nfList .nfItem.lvItem{display:grid!important;grid-template-columns:auto auto auto 1fr!important;grid-template-rows:auto auto auto!important;height:auto!important;gap:2px 10px;padding-block:12px}
    #ntFiles#ntFiles #nfList .lvItem>i{display:none!important}#ntFiles#ntFiles #nfList .lvItem>b{grid-area:1/1/2/5!important}#ntFiles#ntFiles #nfList .lvItem>span{grid-area:2/1/3/5!important;white-space:normal}#ntFiles#ntFiles #nfList .lvItem>button{grid-row:3!important;margin-top:8px}}   /* 手機：字鍵不可擠成圓圈、不可斷成兩行 */
  html.gd #nqOnb{background:var(--gdPanO)!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}`;
  D.head.append(css);
  const G = { 講義設定: '<path d="M5 8h8M17 8h2M5 16h2M11 16h8"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>', 重播: '<path d="M8 5.500v13l10.500-6.500z"/>', 重新做: '<rect x="3" y="5.500" width="13" height="13" rx="2.500"/><path d="M16 10.500l5-3v9l-5-3z"/>', 做成影片: '<rect x="3" y="5.500" width="13" height="13" rx="2.500"/><path d="M16 10.500l5-3v9l-5-3z"/>', 存成: '<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14"/>', 刪除: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 改成: '<path d="M12 4a8 8 0 1 0 0 16z"/><circle cx="12" cy="12" r="8"/>', 新資料夾: '<path d="M4 18V7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18M12 11v5M9.500 13.500h5"/>', 選裝置: '<rect x="6" y="3.500" width="12" height="17" rx="2.500"/><path d="M11 17.500h2"/>', 使用說明: '<circle cx="12" cy="12" r="8.500"/><path d="M9.800 9.600a2.300 2.300 0 1 1 3.300 2.200c-.8.400-1.100.9-1.100 1.700M12 16.300h.01"/>', 一鍵: '<path d="M5 8h8M17 8h2M5 16h2M11 16h8"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>', 匯入講義: '<path d="M6 4h8l4 4v12H6zM12 10v6M9.500 13.500L12 16l2.500-2.500"/>', 匯出: '<path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5"/>', 匯入備份: '<path d="M12 4v11M8 11l4 4 4-4M5 14v5h14v-5"/>', 改名: '<path d="M5 19l1-4L16.500 4.500l3 3L9 18z"/>', 移到資料夾: '<path d="M4 18V7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18M9 13.500h6M13 11.200l2.300 2.300L13 15.800"/>', 移到垃圾桶: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10.500 11v5M13.500 11v5"/>' };
  const deck = () => { const o = D.querySelector('#nfDlg .nfOpts:not(.lnO)'); if (!o || ![...o.children].every(b => Object.keys(G).some(k => b.textContent.startsWith(k)))) return; o.classList.add('lnO'); [...o.children].forEach(b => { const k = Object.keys(G).find(k => b.textContent.startsWith(k)); if (!k || b.querySelector('svg')) return; b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true">' + G[k] + '</svg>'); if (/使用說明|匯出|垃圾桶|刪除/.test(k) && b.previousElementSibling) b.before(D.createElement('hr')); }); };
  let hit = null; addEventListener('click', e => { const b = e.target.closest && e.target.closest('#ntFiles button'); if (b && !b.closest('#nfDlg')) hit = { r: b.getBoundingClientRect(), t: performance.now(), top: !b.closest('#nfList') }; }, true);
  const at = () => { const d = D.getElementById('nfDlg'); if (!d) return; const o = d.querySelector('.nfOpts.lnO'), s = d.querySelector('.nfSheet'); if (o && o.dataset.at) return;
    const ok = o && s && hit && performance.now() - hit.t < 400 && d.clientWidth > 620; d.classList.toggle('lnAt', !!ok); if (!o) return; o.dataset.at = 1; if (!ok) return; d.classList.toggle('lnAt0', hit.top);
    const q = d.getBoundingClientRect(), r = hit.r, w = 336, h = s.offsetHeight, x = Math.max(12, Math.min(q.width - w - 12, r.right - q.left - w)); let y = r.bottom - q.top + 8, up = 0; if (y + h > q.height - 12) { const u = r.top - q.top - 8 - h; if (u > 12) { y = u; up = 1; } else y = Math.max(12, q.height - 12 - h); }
    d.style.setProperty('--lnMx', x + 'px'); d.style.setProperty('--lnMy', y + 'px'); d.style.setProperty('--lnMo', (r.left + r.width / 2 - q.left - x) + 'px ' + (up ? '100%' : '0')); };
  /* 還沒有內容的「上課影片」「雲端硬碟」：跟「裝置資料夾」一樣，中間一張圖、一句話、一顆主要的鍵（鍵還是原本那顆，只搬位置） */
  const ART = {
    vid: '<rect class="a1" x="22" y="16" width="76" height="50" rx="8"/><path class="a3" d="M53 32l17 9-17 9z"/><path class="a2" d="M36 78h48"/>',
    cloud: '<path class="a1" d="M36 64a15 15 0 0 1-2-29.800 24 24 0 0 1 46-3.200A17 17 0 0 1 84 64z"/><path class="a3" d="M60 58V40M52 47l8-8 8 8"/>' };
  const empty = () => { const l = D.getElementById('nfList'), bar = l && l.querySelector(':scope > .hoBar'), info = l && l.querySelector(':scope > .hoInfo'); if (!bar || !info || l.querySelector('.nfItem')) return;
    const k = bar.querySelector('[data-c=go]') ? 'cloud' : bar.querySelector('[data-v]') ? 'vid' : ''; if (!k) return; const h = D.createElement('div'); h.className = 'dvHero';
    h.innerHTML = '<div class="dvArt" aria-hidden="true"><svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + ART[k] + '</svg></div>' + (k === 'vid' ? '<h3>上過的課都在這裡</h3><p>可以重播整堂課，也可以做成一支重點短片。</p>' : '<h3>多一份備份</h3><p>資料平常都在這台裝置上。連了自己的 Google 雲端硬碟，換裝置也看得到。</p>');
    const m = l.querySelector(':scope > .hoMsg'); info.remove(); l.prepend(h); h.append(bar); if (m) h.append(m);
    if (k === 'cloud') { const p = D.createElement('p'); p.className = 'hoSub'; p.textContent = 'App 只看得到自己存進去的檔案。'; h.append(p); const t = bar.querySelector('span'); if (t) t.textContent = '連接 Google 雲端硬碟'; } };
  /* 齒輪打開的是「外觀」：名字和圖示跟著改 */
  const gear = () => { const g = D.getElementById('v5Gear'); if (g && !g.dataset.ln) { g.dataset.ln = 1; g.setAttribute('aria-label', '外觀'); g.title = '外觀'; g.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.600-2.200-.5-1.500.3-2.800 1.900-2.800H18a2.500 2.500 0 0 0 2.500-2.500c0-5.200-3.800-9.500-8.500-9.500z"/><path d="M7.800 12h.01M10 8h.01M14.500 7.800h.01" stroke-width="2.6"/></svg>'; } };
  const note = () => { const n = D.querySelector('#nfList .lvNote'), t = '按下面的「做成影片」，老師會把那堂課剪成短片。'; if (n && n.textContent !== t) n.textContent = t; };
  /* 第一次打開檔案頁：以前先跳三頁說明擋在前面，關掉後是一大片空白。現在直接把那三件事做成可以按的卡片放在空白處，檔案多了自己消失。
     三頁說明還在：「更多」裡的「使用說明」。 */
  if (window.__ntTour) window.__ntTour.maybe = () => {};
  const PIC = {
    /* 同一套：左邊主體（圓角 8、同高），右邊一個金色動作；線都是 2 */
    imp: '<rect class="a1" x="2" y="8" width="42" height="56" rx="8"/><path class="a1" d="M13 24h20M13 36h20M13 48h11"/><path class="a3" d="M86 36H58M67 27l-9 9 9 9"/>',
    ho: '<rect class="a1" x="2" y="8" width="42" height="56" rx="8"/><path class="a1" d="M13 24h11M13 36h20M13 48h20"/><path class="a3" d="M72 22c1.300 9 5 12.700 14 14-9 1.300-12.700 5-14 14-1.300-9-5-12.700-14-14 9-1.300 12.700-5 14-14z"/>',
    move: '<rect class="a1" x="2" y="16" width="30" height="40" rx="7"/><rect class="a1" x="64" y="8" width="30" height="56" rx="7"/><path class="a3" d="M38 36h19M50 28l8 8-8 8"/>',
    sync: '<path class="a1" d="M2 20a8 8 0 0 1 8-8h9l7 8h18a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H10a8 8 0 0 1-8-8z"/><path class="a3" d="M74 50V22M65 31l9-9 9 9"/>' };
  let kept = null;   /* 清單只是重畫（例如「剛剛」變「2 分鐘前」）：同樣的卡片原樣放回去，不要整排再淡入一次 */
  const start = () => { const l = D.getElementById('nfList'), on = D.querySelector('#nfFolders button.on'), old = l && l.querySelector(':scope > .lnStart'); if (!l || !on) return;
    const e = l.querySelector(':scope > .nfEmpty'), n = l.querySelectorAll('.nfItem').length, want = /^\s*(全部|筆記)/.test(on.textContent) && (e || (n && n < 3)); if (!want) { if (old) old.remove(); kept = null; return; } if (old) return;
    const dev = window.__ntMerge && !window.__ntMerge.linked(), w = D.createElement('div'); w.className = 'lnStart';
    w.innerHTML = [['imp', '匯入講義', 'PDF、Word、PPT、照片，直接在上面寫'], window.__ntMove && ['move', '一鍵匯入專案', '以前的筆記全部搬進來'], ['ho', '一鍵生成講義', '打一個主題就好'], dev && ['sync', '自動備份', '資料夾、雲端硬碟']].filter(Boolean).map(x => '<button type="button" data-e="' + x[0] + '"><svg aria-hidden="true" viewBox="0 0 96 72" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + PIC[x[0]] + '</svg><b>' + x[1] + '</b><span>' + x[2] + '</span></button>').join(''); if (e) e.classList.add('lnE');
    const same = kept === w.innerHTML && !l.classList.contains('sw'); kept = w.innerHTML; if (same) { w.style.animation = 'none'; [...w.children].forEach(b => { b.style.animation = 'none'; }); } l.append(w); };
  const bare = () => { const e = D.querySelector('#nfList>.nfEmpty:not(.lnE):not(.lnEm)'), p = e && e.querySelector(':scope>p'); if (!p || !e.querySelector(':scope>.hoBar')) return; e.classList.add('lnEm'); p.textContent = p.textContent.replace(/。$/, '');
    p.insertAdjacentHTML('beforebegin', '<svg aria-hidden="true" viewBox="0 0 96 72" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path class="a1" d="M16 24a8 8 0 0 1 8-8h14l7 8h27a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8z"/><path class="a3" d="M48 36v16M40 44h16"/></svg>'); };
  /* 右上那排鍵要放在哪：量外框切換列的中心和右緣，不夠寬就一顆一顆收字 */
  let lk = ''; const line = window.__ntFilesLine = () => {
    const f = D.getElementById('ntFiles'); if (!f || !D.documentElement.classList.contains('nt-files')) return; let c = 36, x = 14, on = true;
    try { const n = parent !== window && parent.document.getElementById('nav').getBoundingClientRect(), q = window.frameElement.getBoundingClientRect(); if (n && n.width) { if (n.top < q.top + 60 && n.bottom > q.top) c = Math.max(30, Math.round((n.top + n.bottom) / 2 - q.top)); if (n.left < q.right - 40 && n.right > q.left + 4 && n.top < q.top + 60 && n.bottom > q.top) x = Math.round(n.right - q.left) + 10; } else on = parent === window; } catch (e) { on = false; }
    const k = [innerWidth, c, x, on, !!D.getElementById('v5Add')].join(); if (k === lk) return; lk = k; const h = f.querySelector('header'), C = f.classList;
    C.remove('flA', 'flB', 'flC'); C.add('fl1'); f.style.setProperty('--fhC', c + 'px'); f.style.setProperty('--fhR', x + 'px');
    const fits = () => h.scrollWidth <= h.clientWidth; for (const n of ['flA', 'flB', 'flC']) { if (fits()) break; C.add(n); } if (!on || !fits()) C.remove('fl1');
  };
  addEventListener('resize', () => setTimeout(line, 0)); setInterval(() => { if (!D.hidden) line(); }, 500);
  const all = () => { line(); deck(); at(); empty(); gear(); note(); start(); bare(); };
  /* 「AI 整理」是檔案頁的視窗：切去筆記時先收起來，回檔案頁再出現，整理到一半不會中斷 */
  let wf = false; new MutationObserver(() => { const f = D.documentElement.classList.contains('nt-files'); if (f === wf) return; wf = f; if (f) line(); const v = D.querySelector('section[aria-label="AI 整理"]'); if (v && v.parentElement) { v.parentElement.style.display = f ? '' : 'none'; D.documentElement.classList.toggle('nt-org', f); } }).observe(D.documentElement, { attributes: true, attributeFilter: ['class'] });
  addEventListener('keydown', e => { const b = e.key === 'Escape' && !e.isComposing && D.querySelector('#nfDlg.on [data-x="0"]'); if (b) { e.stopPropagation(); b.click(); } }, true);   /* 鍵盤保護殼：Esc 收起視窗 */
  let mo = null; const arm = () => { const f = D.getElementById('ntFiles'); if (!f) return; if (mo) mo.disconnect(); mo = new MutationObserver(all); all(); mo.observe(f, { childList: true, subtree: true }); wo.disconnect(); }, wo = new MutationObserver(arm); wo.observe(D.body || D.documentElement, { childList: true }); arm();
})();
