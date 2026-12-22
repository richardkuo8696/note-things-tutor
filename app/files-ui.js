/* 檔案頁、一鍵講義、AI 整理（12/22 夜）：和學習頁、筆記同一套白金／黑金。
   根因：檔案頁有自己的一組顏色變數（android/web/files.css），換主題時沒有跟著換，所以選取是灰的、主要按鍵是黑的、遮罩是灰黑的。
   這裡只把那組變數接到 gold.js，再補清單的樣子；功能和資料都沒動。 */
(() => {
  if (!window.__ntLineN) return; const D = document, css = D.createElement('style'); css.id = 'ntFilesUi'; const F = 'html.gd #ntFiles#ntFiles';
  css.textContent = `
  ${F},html.gd #nqOnb{--pane:var(--gdF1);--ink:var(--gdInk);--mut:#7c7364;--line:var(--gdFl);--fill:var(--gdF);--fill-h:var(--gdFl);--accent:#a87b29;--on-accent:var(--gdOn);--sheet:#fdfbf6;--field:var(--gdF);--field-line:var(--gdFl);--tint:rgba(190,148,66,.14);--scrim:var(--gdVeil);--ctl-r:16px;--gdF1:rgba(255,254,250,.66)}
  html.gd.gdK #ntFiles#ntFiles,html.gd.gdK #nqOnb{--mut:#a89e8b;--accent:#d8b065;--sheet:#26221d;--gdF1:rgba(255,236,200,.035)}
  ${F}{background:radial-gradient(90% 150px at 18% 0,rgba(255,254,250,.9),rgba(255,254,250,0)),radial-gradient(70% 60% at 106% 108%,rgba(190,160,100,.26),rgba(190,160,100,0) 70%),var(--v5bg)!important}
  html.gd.gdK #ntFiles#ntFiles{background:radial-gradient(90% 160px at 16% 0,rgba(196,156,80,.16),rgba(196,156,80,0)),radial-gradient(70% 60% at 106% 108%,rgba(196,156,80,.10),rgba(196,156,80,0) 70%),var(--v5bg)!important}
  /* 右上的鍵 */
  ${F} :is(.nfBtn,.nfMini:not(.ico)),html.gd #v5Add#v5Add,html.gd #v5Gear#v5Gear{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;border-radius:23px!important;box-shadow:var(--gdPs)!important;font-weight:600;transition:scale .16s!important}
  ${F} header :is(.nfBtn,#v5Add,#v5Gear){height:46px;min-width:46px}${F} #nfAI{width:auto!important;padding:0 18px!important}${F} #nfAI span{display:inline!important}
  html.gd #v5Add#v5Add{width:auto;padding:0 20px 0 16px;display:flex!important;align-items:center;gap:6px;font:600 14px/1 inherit}html.gd #v5Add#v5Add::after{content:"新增";font-size:14px;letter-spacing:.03em}
  ${F} :is(.nfBtn.pri,#hoGo,#hoSave),html.gd #v5Add#v5Add{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  ${F} :is(.nfBtn,.nfMini):active,html.gd :is(#v5Add,#v5Gear):active{transform:none;scale:.95}
  html.gd #v5Pop#v5Pop{background:var(--gdPan);border:0;border-radius:24px;padding:8px;box-shadow:var(--gdPanS)}html.gd #v5Pop button{min-height:48px;border-radius:16px;font-size:15px;color:var(--gdInk)}html.gd #v5Pop button:hover{background:var(--gdF)}html.gd #v5Pop svg{color:var(--gdLn)}
  /* 左邊資料夾 */
  ${F} :is(#nfFolders,main){border-radius:26px;box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 0 0 .75px var(--gdFl)}html.gd.gdK #ntFiles#ntFiles :is(#nfFolders,main){box-shadow:inset 0 1px 0 rgba(255,234,190,.08),0 0 0 .75px var(--gdFl)}
  ${F} #nfSel{border-radius:16px;background:var(--gdP);box-shadow:var(--gdPs)}
  ${F} #nfSel::after{content:"";position:absolute;left:0;top:50%;width:3px;height:20px;margin-top:-10px;border-radius:2px;background:var(--gdM)}
  ${F} #nfFolders button.main{font-weight:500}${F} #nfFolders button{border-radius:16px;margin:0!important;padding-left:14px}${F} #nfFolders button.on{color:var(--gdInk);font-weight:650}${F} #nfFolders button.on i{color:var(--accent)}
  /* 檔案：左邊是一本小本子 */
  ${F} main,${F} #nfFolders{background:var(--gdF1)!important}
  ${F} #nfHead{padding:22px 26px 12px}${F} #nfHead b{font-size:22px;letter-spacing:0}
  ${F} #nfList{padding:0 14px 18px}${F} #nfList .nfItem{min-height:72px;border:0;border-radius:18px;padding:0 6px 0 12px;gap:16px;contain-intrinsic-size:auto 72px;position:relative}
  ${F} #nfList .nfItem::after{content:"";position:absolute;left:70px;right:12px;bottom:0;height:1px;background:var(--gdF)}${F} #nfList .nfItem:last-child::after{display:none}
  ${F} #nfList .nfItem>i{width:42px;height:50px;flex:none;align-items:center;justify-content:center;border-radius:6px 11px 11px 6px;background:var(--gdP);box-shadow:inset 3px 0 0 var(--c0,var(--gdLn)),var(--gdPs)}${F} #nfList .nfItem[style*="--c:"]>i{--c0:var(--c)}
  ${F} #nfList .nfItem>b{font-size:16px;color:var(--gdInk)}${F} #nfList .nfItem.cur>b{color:var(--gdInk)}${F} #nfList .nfItem.cur{background:var(--gdF)}${F} #nfList .nfMini.ico{border-radius:16px}
  /* 視窗 */
  ${F} :is(#ntHo .hoSheet,#nfDlg .nfSheet){background:var(--gdPan);border-radius:28px;box-shadow:var(--gdPanS);color:var(--gdInk)}
  ${F} #ntHo input[type=text],${F} #ntHo textarea,${F} #nfDlg input{border-radius:18px;padding:13px 18px;font-size:16px}
  ${F} #ntHo .hoChips button,${F} #ntHo .hoCont,${F} #nfDlg .nfOpts button{border-radius:18px;background:var(--gdF);box-shadow:none}
  ${F} #ntHo .hoChips button.on,${F} #ntHo .hoCont.on,${F} #nfDlg .nfOpts button.on{background:var(--gdP);box-shadow:inset 0 0 0 1.5px var(--gdLn),0 6px 14px -8px rgba(150,108,34,.5)}
  ${F} #ntHo .hoLv button.on i{background:var(--gdM);border-color:var(--accent)}${F} #ntHo .hoLv button.past i{background:var(--accent);border-color:var(--accent)}${F} #ntHo .hoLv button.on b{text-decoration:none;color:var(--accent)}
  ${F} #ntHo .hoStg li.on i{border-color:var(--accent)}${F} #ntHo .hoStg li.done i{background:var(--accent);border-color:var(--accent)}
  /* 「更多」：跟學習頁的更多一樣，圖示加文字，不用一條條灰底 */
  ${F} #nfDlg .nfOpts.lnO{gap:2px}${F} #nfDlg .nfOpts.lnO button{background:none;min-height:52px;gap:14px;font-size:16px}${F} #nfDlg .nfOpts.lnO button:is(:hover,:active){background:var(--gdF)}${F} #nfDlg .nfOpts.lnO svg{width:22px;height:22px;flex:none;fill:none;stroke:var(--gdLn);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}${F} #nfDlg .nfOpts.lnO hr{width:calc(100% - 28px);margin:6px 14px;border:0;border-top:1px solid var(--gdFl)}
  /* 一鍵講義：黏在底部的那塊改用漸層接上去，沒有接縫 */
  ${F} #ntHo .hoMini .hoGoB{box-shadow:var(--gdMs)!important;border-radius:30px!important}${F} #ntHo .hoMini .hoTiny{background:linear-gradient(transparent,#f6f1e8 40%)!important}html.gd.gdK #ntFiles#ntFiles #ntHo .hoMini .hoTiny{background:linear-gradient(transparent,#1d1b17 40%)!important}
  html.nt-files.nt-files-now:not(.nt-files-out) #ntFiles#ntFiles{animation:none!important}
  /* AI 整理 */
  html.gd div:has(>section[aria-label="AI 整理"]){background:var(--gdVeil)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  html.gd section[aria-label="AI 整理"]{background:var(--gdPan)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}html.gd section[aria-label="AI 整理"]::before,html.gd section[aria-label="AI 整理"]::after{display:none!important}
  html.gd section[aria-label="AI 整理"] [class*="_stats_"]>span{background:var(--gdF)!important;border:0!important;border-radius:20px!important}
  html.gd section[aria-label="AI 整理"] .nqOrgR{min-height:44px}html.gd section[aria-label="AI 整理"] [class*="_primary_"]{height:46px;padding:0 24px;border-radius:23px;background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  html:not(.gd) #ntFiles#ntFiles{--scrim:color-mix(in srgb,var(--v5bg) 76%,transparent)}
  html.gd #nqOnb{background:var(--gdPan)!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}`;
  D.head.append(css);
  const G = { 改成: '<path d="M12 4a8 8 0 1 0 0 16z"/><circle cx="12" cy="12" r="8"/>', 新資料夾: '<path d="M4 18V7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18M12 11v5M9.500 13.500h5"/>', 選裝置: '<rect x="6" y="3.500" width="12" height="17" rx="2.500"/><path d="M11 17.500h2"/>', 使用說明: '<circle cx="12" cy="12" r="8.500"/><path d="M9.800 9.600a2.300 2.300 0 1 1 3.300 2.200c-.8.400-1.100.9-1.100 1.700M12 16.300h.01"/>', 一鍵: '<path d="M5 8h8M17 8h2M5 16h2M11 16h8"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>', 匯入講義: '<path d="M6 4h8l4 4v12H6zM12 10v6M9.500 13.500L12 16l2.500-2.500"/>', 匯出: '<path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5"/>', 匯入備份: '<path d="M12 4v11M8 11l4 4 4-4M5 14v5h14v-5"/>' };
  const deck = () => { const o = D.querySelector('#nfDlg .nfOpts:not(.lnO)'); if (!o || !/新資料夾/.test(o.textContent) || !/匯入備份/.test(o.textContent)) return; o.classList.add('lnO'); [...o.children].forEach(b => { const k = Object.keys(G).find(k => b.textContent.startsWith(k)); if (!k || b.querySelector('svg')) return; b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true">' + G[k] + '</svg>'); if (/使用說明|匯出/.test(k)) b.before(D.createElement('hr')); }); };
  let mo = null; const arm = () => { const f = D.getElementById('ntFiles'); if (!f) return; if (mo) mo.disconnect(); mo = new MutationObserver(deck); mo.observe(f, { childList: true, subtree: true }); wo.disconnect(); }, wo = new MutationObserver(arm); wo.observe(D.body || D.documentElement, { childList: true }); arm();
})();
