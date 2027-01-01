/* 平板筆記（12/22 Richard：介面大幅優化、加自己的設計風格；13:28 又說筆和橡皮擦那裡不好看，要圓角、玻璃的效果）
   1. 工具列、左下頁碼列、面板、選單、AI 對話框全部是同一種圓角玻璃：看得到底下的紙滑過去，上緣一道亮邊。
   2. 選到的工具上有一顆「玻璃珠」，換工具時滑過去；珠子底部是一小筆，用你手上那支筆的顏色和粗細。
   3. 左下只留本子名稱、頁碼、加頁；符合寬度、刪頁、匯出收進「更多」；點頁碼就是頁面總覽。
   4. 右邊捲動條是一條線加一個握把，旁邊寫第幾頁（拖曳在 page-slide.js）。
   5. 筆在寫的時候，工具列和按鈕都留在原位、不變淡、不模糊（12/28 Richard 改的，取代前一晚的「縮放模糊退開」）；只擋手掌（最下面）。
   只加一層：讀 __hnqUI（工具）、__hnqSet（筆）、__hnqEditor（頁面、相機），不改筆記程式和資料。 */
(() => {
  'use strict';
  if (window.__ntLineN || (() => { try { return localStorage.getItem('nt_dev_line') === '0' || localStorage.getItem('nt_dev_ui2') === '0'; } catch (e) { return false; } })()) return;   /* 關掉「一條線介面」＝原本的筆記介面 */
  const D = document, H = D.documentElement, el = (t, id, h) => { const e = D.createElement(t); if (id) e.id = id; if (h) e.innerHTML = h; return e; };
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NV = 'main > nav[aria-label="工具列"]', AN = ':is([data-side],:not([data-side]))', TB = NV + AN + AN, TT = NV + ':not([data-side=left]):not([data-side=right])', TV = NV + ':is([data-side=left],[data-side=right])';   /* TB 不管放哪邊、TT 放上方、TV 放左右側 */
  const PB = 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])';
  const css = el('style', 'ntLineCss');
  /* k 深或淺的墨水、c 細邊的顏色、base 外觀本來就會撞色的那種、no 玻璃翻面後不撞的、yes 翻面後才撞的 */
  const INK = (k, c, base, no, yes) => { const A = [base, 'html.lnN ' + yes], L = `#lnBead[data-ik=${k}] .bk`, M = `.nqHlS[data-ik=${k}]`, D = `.pbd i[data-ik=${k}]`, N = 'html.lnN ' + no, all = q => A.map(a => `${a} ${q}`).join();
    return `${all(L)}{display:inline;stroke:${c}}${N} ${L}{display:none}${all(M)}{filter:drop-shadow(0 0 .4px ${c}) drop-shadow(0 0 .4px ${c}) drop-shadow(0 0 .4px ${c})}${N} ${M}{filter:none}${all(D)}{box-shadow:0 0 0 1px ${c}!important}${N} ${D}{box-shadow:none!important}`; };
  const GL = `background:var(--gl)!important;-webkit-backdrop-filter:var(--ntBl,blur(18px) saturate(1.7))!important;backdrop-filter:var(--ntBl,blur(18px) saturate(1.7))!important;border:1px solid var(--glE)!important;box-shadow:var(--glS)!important;color:var(--lnI)!important`;
  css.textContent = `
  html{--lnS:env(safe-area-inset-top,0px)}html.lnN{--lnH:calc(68px + var(--lnS));--lnT:calc(10px + var(--lnS));--lnI:var(--v5ink,#1b1b1b);--lnA:var(--v5g2,#e5533d);
    --gl:rgba(255,255,255,.72);--glE:transparent;--glS:0 0 0 1px rgba(0,0,0,.09),0 12px 32px -20px rgba(0,0,0,.3);
    --gp:rgba(250,249,247,.96);--gb:rgba(0,0,0,.06);--gc:rgba(255,255,255,.5)}
  html.lnN.ntSm{--gl:rgba(253,253,252,.97)}
  html.lnN.lnDk{--gl:rgba(36,36,39,.86);--glE:transparent;--glS:0 0 0 1px rgba(255,255,255,.12),0 16px 36px -18px rgba(0,0,0,.8);
    --gp:rgba(32,32,35,.96);--gb:rgba(255,255,255,.12);--gc:rgba(255,255,255,.08)}
  html.lnN.lnDk.ntSm{--gl:rgba(36,36,39,.98)}
  /* 白金／黑金：和學習頁同一套（gold.js） */
  html.lnN.gd,html.lnN.gd.ntSm{--gl:var(--gdG)}html.lnN.gd{--lnI:var(--gdInk);--glE:var(--gdE);--glS:var(--gdGs);--gp:var(--gdPanO);--gb:var(--gdF);--gc:var(--gdF)}
  /* 桌面不是一片平的灰：上緣有光、右下沉一點，和學習頁的底色接得起來 */
  #lnBk{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;contain:strict}
  /* 紙面上下兩端慢慢融進狀態列、導覽列的底色（App 外殼用的是同一個 --v5bg），不要一刀切。只是兩條不動的漸層，不用即時模糊，寫字不會變慢 */
  #lnEd{position:fixed;inset:0;z-index:1;pointer-events:none}
  /* 12/28 Richard：像 Vision Pro、不要過於凸顯。最靠邊接得上底色，往內很快變淡，尾巴拉長到看不出在哪裡結束 */
  #lnEd::before,#lnEd::after{content:"";position:absolute;z-index:1;left:0;right:0;top:0;height:calc(116px + var(--lnS,0px));--e:var(--v5bg,#d5d4d0);background:linear-gradient(color-mix(in srgb,var(--e) 100.0%,transparent) 0.0%,color-mix(in srgb,var(--e) 92.0%,transparent) 8.3%,color-mix(in srgb,var(--e) 84.7%,transparent) 16.7%,color-mix(in srgb,var(--e) 78.1%,transparent) 25.0%,color-mix(in srgb,var(--e) 72.2%,transparent) 33.3%,color-mix(in srgb,var(--e) 67.0%,transparent) 41.7%,color-mix(in srgb,var(--e) 62.5%,transparent) 50.0%,color-mix(in srgb,var(--e) 55.0%,transparent) 58.3%,color-mix(in srgb,var(--e) 42.6%,transparent) 66.7%,color-mix(in srgb,var(--e) 28.1%,transparent) 75.0%,color-mix(in srgb,var(--e) 14.4%,transparent) 83.3%,color-mix(in srgb,var(--e) 4.1%,transparent) 91.7%,transparent)}
  #lnEd::after{top:auto;bottom:0;height:92px;rotate:180deg}#lnEd.lnW::before{height:calc(100px + var(--lnS,0px))}#lnEd.lnW::after{height:84px}#lnEd.gl::before,#lnEd.gl::after{display:none}   /* 橫拿收小（12/28 18:27） */
  /* 內容自己化開的那一張由 app/edge-veil.js 畫；這裡只有位置。黑或白的漸層疊在上面，淡淡的 */
  #lnEd canvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
  html.gd #lnSky{position:fixed;inset:0;z-index:1;pointer-events:none;background:none}
  html.lnN.gd.gdK :is(${PB},${TB}){background:#1c1c1d!important}   /* 壓在淺色紙上，半透明會變成一塊灰 */
  /* 短訊息只有一種樣子、一個位置（原本有一半是底部的深灰藥丸） */
  html.lnN #nqToast#nqToast{top:calc(var(--safe-t,0px) + 76px);bottom:auto!important;padding:11px 20px;border-radius:22px!important;background:var(--gdPan,var(--gp))!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--lnI)!important;box-shadow:var(--gdPanS,var(--glS))!important}html.lnN.lnR2 #nqToast#nqToast{top:calc(var(--safe-t,0px) + 134px)}html.lnN #nqToast#nqToast::before,html.lnN #nqToast#nqToast::after{display:none!important}
  /* 中間有面板開著，短訊息讓到面板右邊，不壓在面板上 */
  @media(min-width:900px){html.lnN:has(aside[class*="_sheet_"]:not([data-side=right])) #nqToast#nqToast,html.lnN:has(aside[class*="_sheet_"]:not([data-side=right])) [class*="_toast_"]{left:78%!important}}
  /* 省效能狀態（nq-smooth）有一組藍灰底色優先權更高，深色時面板會偏藍、「問 Claude」那列淺色時偏藍白 → 一律用同一組白金／黑金 */
  html.gd.gd.gd.gd.nq-smooth :is(aside,section,form).glass:is(.solid,[class*="_sheet_"]){background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important}
  /* 頁面總覽的小鍵 */
  html.gd #nqPg#nqPg .sh{background:var(--gdPanO)!important;border:0!important;box-shadow:var(--gdPanS)!important}html.gd #nqPg#nqPg .tc .mo{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}html.gd #nqPg#nqPg :is(.seg,.sq,.hd .x){background:var(--gdF)!important;border-color:transparent!important}html.gd #nqPg#nqPg .seg button:is(.on,[aria-pressed=true],[aria-selected=true]){background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}   /* 原本深色時底是藍灰、小鍵是整顆白 */
  html.lnN #nqPg .seg button{min-height:40px;padding:0 18px;border-radius:20px;font-size:15px}html.lnN #nqPg .seg{border-radius:23px;padding:3px}html.lnN #nqPg .hd .x{width:44px;height:44px}html.lnN #nqPg .sq .ix{min-height:40px;padding-inline:16px;border-radius:20px}html.lnN #nqPg .tc .mo{width:32px;height:32px}html.lnN #nqPg .tc .mo::after{content:"";position:absolute;inset:-7px}
  /* 頁面總覽：離開底邊浮著、內距放寬；下面那條筆記列和圓鍵先讓開（以前被切掉一半）；每頁的「⋯」回到縮圖右下角 */
  html.lnN #nqPg .sh{bottom:14px;width:min(780px,calc(100vw - 28px));transform:translate(-50%,calc(100% + 40px))}html.lnN #nqPg.show .sh{transform:translate(-50%,0)}
  html.lnN #nqPg .hd{padding:18px 20px 10px}html.lnN #nqPg .hd b,html.lnN #nqPg .hd small,html.lnN #nqPg .hd .x,html.lnN #nqPg .seg{margin-top:0}html.lnN #nqPg .sq{height:50px;margin:0 20px 12px;padding:0 5px 0 16px;border-radius:25px}
  html.lnN #nqPg .gr{padding:6px 20px 22px;gap:16px}html.lnN #nqPg .tc{align-content:start}html.lnN #nqPg .tc .im{border-radius:14px}html.lnN #nqPg .tc .mo{position:absolute;top:auto;right:8px;bottom:33px}html.lnN #nqPg .tc .lb{font-size:13px;height:20px;opacity:.85}
  html.lnN:has(#nqTxEd) #lnFst#lnFst{visibility:hidden!important}   /* 正在打字：空白頁中間那張「拿起筆」的圖讓開，不跟文字疊在一起 */
  html.lnN #nqTxEd#nqTxEd{border-radius:12px!important}
  /* 選到文字方塊：框和圓點往外讓一圈，不壓在字上 */
  html.lnN #nqImgBox.text .fr{inset:-12px -16px;border-radius:12px}html.lnN #nqImgBox.text .tx{left:16px;top:12px}html.lnN #nqImgBox.text .h[data-h$=w]{translate:-16px 0}html.lnN #nqImgBox.text .h[data-h$=e]{translate:16px 0}html.lnN #nqImgBox.text .h[data-h=nw]{translate:-16px -12px}html.lnN #nqImgBox.text .h[data-h=ne]{translate:16px -12px}html.lnN #nqImgBox.text .h[data-h=sw]{translate:-16px 12px}html.lnN #nqImgBox.text .h[data-h=se]{translate:16px 12px}html.lnN #nqImgBox.text.on~#nqImgBar{translate:0 -16px}
  /* 縮圖的「⋯」選單：跟其他選單同一個樣子，每項前面有圖示；「前往」收起來，點縮圖就會過去 */
  html.lnN #nqPg .menu{padding:8px;border-radius:24px;min-width:200px;background:var(--gdPan,var(--gp))!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--lnI);box-shadow:var(--gdPanS,var(--glS))}html.lnN #nqPg .menu [data-a=go]{display:none}
  html.lnN #nqPg .menu button{display:flex;align-items:center;gap:14px;height:46px;padding:0 16px;border-radius:16px;font-size:15px}html.lnN #nqPg .menu button:active,html.lnN #nqPg .menu button:hover{background:var(--gdF,var(--gc))}
  html.lnN #nqPg .menu button[data-a]:not([data-a^="to:"])::before{content:"";flex:none;width:20px;height:20px;background:var(--gdLn,var(--lnA));-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat}html.lnN #nqPg .menu button.bad{color:#b4483a}html.lnN #nqPg .menu button.bad::before{background:currentColor}html.lnN.lnDk #nqPg .menu button.bad{color:#ef9184}
  html.lnN #nqPg .menu [data-a="dup"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Crect%20x=%228.5%22%20y=%228.5%22%20width=%2211%22%20height=%2211%22%20rx=%223%22/%3E%3Cpath%20d=%22M15%205.5A1.5%201.5%200%200%200%2013.500%204.500h-6a3%203%200%200%200-3%203v6A1.500%201.500%200%200%200%205.500%2015%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="bm"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M7%204.500h10a1%201%200%200%201%201%201v14l-6-4.200-6%204.200v-14a1%201%200%200%201%201-1z%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="ren"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M5%2019l1-4L16%205l3%203L9%2018z%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="mv"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M4%208a2%202%200%200%201%202-2h3l2%202h7a2%202%200%200%201%202%202v7a2%202%200%200%201-2%202H6a2%202%200%200%201-2-2z%22/%3E%3Cpath%20d=%22M9.500%2013.500h5M12.500%2011.200l2.300%202.300-2.300%202.300%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="img"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Crect%20x=%224%22%20y=%225%22%20width=%2216%22%20height=%2214%22%20rx=%223%22/%3E%3Ccircle%20cx=%229%22%20cy=%2210%22%20r=%221.500%22/%3E%3Cpath%20d=%22M5%2017l4.500-4%203%202.500%203-3L20%2016.500%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="hist"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M4.500%2012a7.500%207.500%200%201%200%202.300-5.400L4.500%209M4.500%204.500V9H9M12%208v4.300l3%201.700%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="del"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M5%207h14M9.500%207V4.500h5V7M7%207l.8%2012.500h8.400L17%207M10.500%2011v5M13.500%2011v5%22/%3E%3C/svg%3E")}
  html.lnN main>[class*="_bar_"]{transition:translate .32s cubic-bezier(.22,1,.36,1)}html.lnN:has(#nqPg.show) main>[class*="_bar_"]:has(#lnMoN){translate:0 120px}html.lnN:has(#nqPg.show) #nqAI#nqAI{opacity:0!important;pointer-events:none!important}
  /* 套索、物件、框選截圖的操作列和手勢小卡：原本各是半透明灰、藍灰，壓在紙上變一塊灰 */
  html.gd main [class*="_wrap_"]>.glass.glass[class*="_bar_"][class*="_bar_"],html.gd #nqImgBar#nqImgBar,html.gd #nqSnap#nqSnap .bar,html.gd #nqGest#nqGest .cd{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPanS)!important}
  html.gd #nqImgBar#nqImgBar{border-radius:24px;padding:5px}html.gd #nqImgBar#nqImgBar button{border-radius:19px;color:inherit}html.gd #nqSnap#nqSnap .bar{border-radius:26px}html.gd #nqSnap#nqSnap .bar button{border-radius:20px;color:inherit}html.gd #nqGest#nqGest .cd{border-radius:28px}html.gd #nqGest#nqGest .cd>button{border-radius:22px;min-height:44px}
  html.gd :is(#nqImgBar#nqImgBar,#nqSnap#nqSnap .bar) button.pri,html.gd #nqGest#nqGest .cd>button,html.gd #nqTxDone#nqTxDone{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  html.gd:has(#nqImgBar.on,#nqTxEd,#nqSnap.on) main [class*="_wrap_"]>.glass[class*="_bar_"]{opacity:0!important;pointer-events:none!important}   /* 一次只有一條操作列 */
  html.gd:not(.gdK) #nqImgBar#nqImgBar button.bad{color:#b5392c!important}
  html.gd #nqSnap#nqSnap .dim{background:rgba(58,46,24,.30)}html.gd #nqSnap#nqSnap .sel{box-shadow:0 0 0 200vmax rgba(58,46,24,.36);outline-color:#fffaf0}
  @media(min-width:900px){html.lnN:has(#nqImgBar.on) #nqToast#nqToast,html.lnN:has(#nqImgBar.on) [class*="_toast_"]{left:78%!important}}
  html.gd #nqFind .bx.bx{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;box-shadow:var(--gdPanS)!important;border:0!important;color:var(--gdInk)!important}
  @media(max-width:899px) and (max-height:760px){html.lnN:has(#nqImgBar.on) #nqToast#nqToast,html.lnN:has(#nqImgBar.on) [class*="_toast_"]{top:auto!important;bottom:84px!important}}   /* 並排矮的時候，操作列就在上面 */
  html.lnN.lnR2 [class*="_toast_"]{top:calc(var(--safe-t,0px) + 134px)!important}html.lnN.lnR2 #nqFind#nqFind .bx.bx{margin-top:72px!important}   /* 直拿時上面有兩排：短訊息別蓋到工具列，搜尋別被左上的切換鍵蓋住 */
  html.gd [class*="_key_"][class*="_equals_"],html.gd [class*="_key_"][class*="_eq_"]{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  html.gd [class*="_key_"][class*="_num_"]{background:var(--gdP)!important;box-shadow:var(--gdPs)!important;color:var(--gdInk)!important}
  html.gd.gdK #lnSky{background:none}
  html.lnN.gd #nqAI{box-sizing:border-box!important;background:var(--gdMic)!important;color:var(--gdMicOn)!important;border:2px solid transparent!important;box-shadow:var(--gdMicS)!important}
  html.lnN.gd aside[class*="_sheet_"] :is([class*="_preset_"],[class*="_brushBtn_"],[class*="_preview_"]){background:var(--gc)!important;border-radius:14px!important}
  html.lnN.gd aside[class*="_sheet_"] :is([class*="_preset_"],[class*="_brushBtn_"]):is([aria-pressed=true],[class*="_on_"],[class*="_active_"]){background:var(--gdA)!important;box-shadow:var(--gdAs)!important;border-color:transparent!important}
  /* 代表墨水的線、色點、預覽：顏色就是紙上看到的，不跟著介面變。只有和底色太近的才加一圈很細的邊：深墨水在深底上是淺邊，淺墨水在淺底上是深邊。
     底是深是淺看玻璃當下（data-lq-t），沒翻的看外觀（12/30） */
  ${INK('d', 'rgba(255,246,228,.95)', 'html.lnN.lnDk', '[data-lq-t=l]', '[data-lq-t=d]')}
  ${INK('l', 'rgba(40,30,12,.62)', 'html.lnN:not(.lnDk)', '[data-lq-t=d]', '[data-lq-t=l]')}
  /* 面板裡的筆跡預覽：面板和紙一深一淺時，底下墊一小塊真正的紙，看到的就是寫出來的樣子 */
  :is(html.lnN.lnDk aside canvas[data-pp=l],html.lnN:not(.lnDk) aside canvas[data-pp=d]){background:var(--pp);border-radius:9px}
  html.lnN .pbd i{outline:0;box-shadow:none!important}html.lnN .pbd.on i{outline:2px solid var(--lnI);outline-offset:2.5px}
  html.lnN.lnR2{--lnH:calc(126px + var(--lnS));--lnT:calc(68px + var(--lnS))}
  /* 工具列 */
  html.lnN ${TB}{${GL}}
  html.lnN ${TT}${AN}{top:var(--lnT)!important;bottom:auto!important;height:52px!important;min-height:0!important;margin:0!important;padding-top:0!important;padding-bottom:0!important;left:auto!important;right:14px!important;transform:none!important;border-radius:26px!important;clip-path:none!important;animation:none!important;transition:none!important;overflow:visible!important}
  html.lnN.lnR2 ${TT}${AN}{left:14px!important;right:auto!important;transform:none!important}   /* 真的放不下才兩排：和上面那排左緣對齊 */
  html.lnN.lnTi ${TT}${AN} .ib{max-width:var(--tiW,41px)!important;min-width:0!important}   /* 直拿：每顆窄一點，跟外框的切換排成一排 */
  /* 放左側、右側：貼著邊，上面避開切換鍵、下面避開頁碼列；面板和選單開在旁邊 */
  html.lnN.lnV{--lnH:var(--lnS)}
  html.lnN ${TV}${AN}{top:76px!important;bottom:76px!important;left:14px!important;right:auto!important;width:54px!important;height:max-content!important;min-height:0!important;max-height:calc(100dvh - 152px)!important;margin:auto 0!important;padding:6px 0!important;box-sizing:border-box;align-items:center!important;transform:none!important;border-radius:27px!important;clip-path:none!important;animation:none!important;transition:none!important;overflow:hidden auto!important;scrollbar-width:none;touch-action:pan-y}
  html.lnN ${NV}[data-side=right]${AN}${AN}{left:auto!important;right:22px!important}
  html.lnN.lnV #lnBead{left:50%;top:0}html.lnN.lnV #nqPB{display:flex!important;flex-direction:column!important;align-items:center!important;margin:0!important;padding:0!important;border:0!important}html.lnN.lnV #nqPB :is(.pbd,.pbt){margin:0!important}
  html.lnN.lnV aside[class*="_sheet_"][data-side]{top:76px!important;max-height:calc(100dvh - 92px)!important;width:min(404px,calc(100vw - 108px))!important;max-width:none!important}
  html.lnN.lnV aside[class*="_sheet_"][data-side=left]{left:80px!important;right:auto!important}html.lnN.lnV aside[class*="_sheet_"][data-side=right]{left:auto!important;right:88px!important}
  html.lnN ${TB}::before,html.lnN ${TB}::after{display:none!important}
  html.lnN ${TB} [class*="_active_"]{opacity:0!important;visibility:hidden}
  html.lnN ${TB} [class*="_dot_"]{display:none!important}
  html.lnN ${TB} [class*="_sep_"]{background:transparent!important}
  html.lnN ${TB} .ib{background:none!important;box-shadow:none!important;color:var(--lnI)!important;opacity:.66;transition:opacity .2s,scale .15s}
  html.lnN ${TB} .ib svg{transition:translate .35s cubic-bezier(.2,.9,.3,1.2)}
  html.lnN ${TB} .ib:hover,html.lnN ${TB} .ib[aria-pressed=true]{opacity:1}html.lnN ${TB} .ib:disabled{opacity:.24}
  html.lnN ${TB} .ib:has(.nqHlS){opacity:1}html.lnN ${TB} .ib:not([aria-pressed=true],:hover) .nqHlS~path{opacity:.66}   /* 沒選到時只有圖示變淡，顏色那條不變淡 */
  html.lnN ${TB} button[class*="_tool_"][aria-pressed=true] svg{translate:0 -4px}
  html.lnN ${TB}
  #lnBead{position:absolute;left:0;top:50%;width:46px;height:42px;margin:-21px 0 0 -23px;border-radius:17px;z-index:-1;pointer-events:none;background:var(--gb);box-shadow:inset 0 0 0 1px var(--gdFl,rgba(127,127,127,.2));transition:translate .32s cubic-bezier(.3,.1,.2,1),box-shadow .3s,opacity .2s}
  #lnBead svg{position:absolute;left:50%;bottom:4px;width:28px;height:10px;margin-left:-14px;overflow:visible;fill:none;stroke:var(--bc,#1b1b1b);stroke-linecap:round;stroke-linejoin:round}
  #lnBead .bk{display:none}   /* 細邊直接畫在線的下面：平板為了寫字快，濾鏡是關掉的 */
  @media(prefers-reduced-motion:reduce){#lnBead{transition:none}}
  /* 常用顏色 */
  html.lnN #nqSw{${GL};translate:0 2px;border-radius:24px!important;padding:9px 12px!important;gap:11px!important}
  html.lnN #nqSw .lab{display:none!important}
  html.lnN #nqSw .swEl{width:26px;height:26px;box-shadow:inset 0 0 0 1px rgba(127,127,127,.28)!important}
  html.lnN #nqSw .swEl.cur{transform:none;outline:2.5px solid var(--lnI);outline-offset:2.5px}
  /* 左下 */
  html.lnN ${PB}{${GL};border-radius:22px!important;padding-left:8px!important;padding-right:6px!important;left:max(var(--safe-l,0px),14px)!important;bottom:max(var(--safe-b,0px),14px)!important;transition:opacity .25s ease,translate .25s ease}
  /* 慣用左手：頁碼列到右下、圓鍵到左下，寫字的手不會擋到（原本左右同時拉住，整條變成滿寬） */
  
  /* 下面這一排只有一條線：頁碼列、問 AI 的輸入列、圓鍵同高 48、同樣離底 --rB；左右和紙的邊緣切齊。
     以前三個各自定位（離底 14、68、20，高 48、52、46），直拿時最明顯。輸入列的左右由 row() 算好放在 --dkL、--dkW */
  html.lnN{--rB:max(var(--safe-b,0px),16px);--rX:20px}
  @media(max-width:559px){html.lnN{--rX:12px}}
  html.lnN ${PB}${AN}{left:var(--rX)!important;right:auto!important;bottom:var(--rB)!important;height:48px!important;box-sizing:border-box!important;border-radius:24px!important}
  html.lnN.lnLH ${PB}${AN}{left:auto!important;right:var(--rX)!important}
  html.lnN #nqAI#nqAI{width:48px!important;height:48px!important;box-sizing:border-box!important;right:var(--rX)!important;bottom:var(--rB)!important}
  html.lnN.lnLH #nqAI#nqAI{left:var(--rX)!important;right:auto!important;bottom:var(--rB)!important}
  html.lnN #nqAI#nqAI.tuck{opacity:1;scale:1;pointer-events:auto}
  html.lnN main [class*="_dock_"]:has(>form[class*="_bar_"]){left:var(--dkL,50%)!important;width:var(--dkW,360px)!important;min-width:0!important;bottom:var(--rB)!important}
  html.lnN main [class*="_dock_"]>form[class*="_bar_"]{height:48px!important;box-sizing:border-box!important;border-radius:24px!important;padding:3px!important}
  html.lnN:not(.lnBc) ${PB} [class*="_title_"]>span{max-width:var(--bT,220px)!important;opacity:1!important}
  html.lnN.lnBc ${PB} [class*="_title_"]>span{max-width:0!important;opacity:0;transition:max-width .28s cubic-bezier(.28,.4,.1,1),opacity .14s!important}
  html.lnN.lnBh.nq-ai ${PB}{opacity:0!important;pointer-events:none!important}   /* 很窄（並排的一半）：問 AI 開著時頁碼列先讓開，輸入列用整排 */
  html.lnN #nqWelcome .wH{display:none!important}html.lnN #nqWelcome#nqWelcome{padding:8px!important}html.lnN #nqWelcome .wC button{height:40px!important;border-radius:20px!important;padding:0 15px!important}   /* 只留選項，少蓋住一點紙 */
  html.lnN ${PB}::before,html.lnN ${PB}::after{display:none!important}
  html.lnN ${PB} .ib{color:var(--lnI)!important;opacity:.72;border-radius:14px!important}html.lnN ${PB} .ib:hover{opacity:1}
  html.lnN ${PB} [class*="_sep_"]{display:none!important}
  html.lnN ${PB} [class*="_count_"]{cursor:pointer;padding:0 10px!important;line-height:40px!important;height:40px;box-sizing:content-box;font-size:15px!important;font-variant-numeric:tabular-nums}
  html.lnN ${PB} > :is([aria-label="符合寬度"],[aria-label="刪除這一頁"],[aria-label="頁面總覽"],[aria-label="匯出 PDF"]){display:none!important}
  html.lnN ${PB} [class*="_count_"] i{opacity:1!important;color:color-mix(in srgb,var(--lnI) 66%,transparent)!important}html.lnN:not(.gd) ${PB} [class*="_count_"],html.lnN:not(.gd) ${PB} [class*="_count_"] i{color:color-mix(in srgb,var(--lnI) 80%,transparent)!important}
  #lnMoN{all:unset;box-sizing:border-box;width:40px;height:40px;display:grid;place-items:center;border-radius:14px;cursor:pointer;color:var(--lnI);opacity:.72;-webkit-tap-highlight-color:transparent}#lnMoN:hover{opacity:1}#lnMoN svg{transition:rotate .3s cubic-bezier(.2,.8,.2,1)}
  @media(max-width:430px){html.lnN main>[class*="_bar_"]:has(>#lnMoN)>*{flex:none}html.lnN main>[class*="_bar_"]:has(>#lnMoN)>[class*="_title_"]{flex:0 1 auto!important;min-width:0!important}html.lnN main>[class*="_bar_"]>#lnMoN{width:40px}}   /* 窄分割：筆記名縮短，「更多」不可以被切掉 */
  #lnMoN:focus-visible{outline:2px solid var(--lnA);outline-offset:-2px}
  html.lnN #nqAI{background:#1b1b1d!important;color:#fff!important;border:1px solid rgba(255,255,255,.2)!important;box-shadow:0 10px 24px -14px rgba(0,0,0,.5)!important;transition:opacity .25s ease,scale .2s!important}html.lnN #nqAI svg{color:inherit!important;stroke:currentColor!important}
  html.lnN:not(.gd) #nqAI{background:var(--v5g2)!important;color:var(--v5on)!important}   /* 紙本、深夜藍、黑板、自訂：跟著那個風格的強調色，不要一顆黑的 */
  /* 送出第一句：建議卡原地讓給對話，以前會先被頂上去再縮掉 */
  html.lnN [class*="_dock_"]:has(>[class*="_thread_"]) #nqWelcome{display:none!important}
  html.lnN [class*="_dock_"]>[class*="_thread_"]{transform-origin:50% 100%!important}
  /* 「有什麼想問的」卡片從對話列後面升上來，不是從一個點放大（.06：筆記頁會把接近 0 的透明度改成縮放） */
  html.lnN #nqWelcome#nqWelcome{scale:1!important;transform:none!important;opacity:.06;translate:0 26px;transition:opacity .14s ease,translate .26s cubic-bezier(.2,.8,.2,1)!important}html.lnN #nqWelcome#nqWelcome.on{opacity:1;translate:0 0}
  /* 對話列開著時，圓鍵的星星轉成叉叉：一看就知道再按一下會收起來 */
  html.lnN #nqAI svg{transition:scale .28s cubic-bezier(.2,.8,.2,1),rotate .28s cubic-bezier(.2,.8,.2,1)}html.lnN #nqAI[aria-pressed="true"] svg{scale:0;rotate:90deg}
  html.lnN #nqAI::after{content:"";position:absolute;inset:0;margin:auto;width:18px;height:18px;border-radius:2px;background:linear-gradient(currentColor 0 0) center/18px 2.4px no-repeat,linear-gradient(currentColor 0 0) center/2.4px 18px no-repeat;rotate:-45deg;scale:0;transition:scale .28s cubic-bezier(.2,.8,.2,1),rotate .28s cubic-bezier(.2,.8,.2,1);pointer-events:none}html.lnN #nqAI[aria-pressed="true"]::after{scale:1;rotate:45deg}
  /* 滑桿：細線加一顆小圓鈕；數字用同一種字體，不用打字機字 */
  html.lnN{--mono:Inter,"Noto Sans TC",system-ui,sans-serif}html.lnN [class*="_slider_"] input::-webkit-slider-runnable-track{height:3px!important}html.lnN [class*="_slider_"] input::-webkit-slider-thumb{width:20px;height:20px;margin-top:-8.5px!important;box-shadow:0 0 0 1px rgba(40,30,12,.16),0 1px 3px rgba(20,16,8,.18)}
  /* 捲動條 */
  html.lnN #nqBar{top:calc(var(--lnH) + 20px)!important}
  /* 一條線加一個握把，頁碼在握把旁邊（12/27 起沒有一頁一個圓點）。滑桿不接觸控，誰能拖由 page-slide.js 判斷，紙邊才寫得到字 */
  html.lnN #nqBar#nqBar{pointer-events:none!important}
  html.lnN #nqBar #nqTrack{display:block;opacity:.2!important;width:2px!important;right:11px!important;background:var(--lnP,#1b1b1b)!important;transition:none}
  html.lnN #nqBar #nqThumb{width:6px!important;right:9px!important;border-radius:6px!important;background:var(--lnA,#b07d23)!important;box-shadow:none!important;opacity:1!important;transition:width .22s cubic-bezier(.2,.8,.2,1),right .22s cubic-bezier(.2,.8,.2,1)!important}html.lnN #nqBar #nqThumb::after{display:none}
  html.lnN #nqBar.drag #nqThumb{width:12px!important;right:6px!important}
  html.lnN #nqBar #nqTip{right:14px;opacity:1;transform:translateY(-50%);transform-origin:right center;padding:5px 7px!important;border:0!important;border-radius:11px!important;font:600 12px/1 var(--mono)!important;font-variant-numeric:tabular-nums!important;color:var(--lnP,#1b1b1b)!important;background:color-mix(in srgb,var(--lnF,#fcfaf5) 86%,transparent)!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;transition:transform .22s cubic-bezier(.2,.8,.2,1)!important}
  html.lnN #nqBar #nqTip i{display:none;font-style:normal;font-weight:500;opacity:.7}html.lnN #nqBar.drag #nqTip i{display:inline}
  html.lnN #nqBar.drag #nqTip{transform:translate(-44px,-50%) scale(1.5);color:var(--lnF,#fcfaf5)!important;background:var(--lnP,#1b1b1b)!important}   /* 拖的時候放大、往裡讓開，不被手指蓋住 */
  /* 工具列放右邊時，滑桿換到左邊，頁碼在它右側；兩個疊在一起手指會按錯 */
  html.lnN.lnPL #nqBar#nqBar{left:0;right:auto;top:84px!important}html.lnN.lnPL #nqBar #nqTrack{left:11px;right:auto!important}html.lnN.lnPL #nqBar #nqThumb{left:9px;right:auto!important;transition:width .22s cubic-bezier(.2,.8,.2,1),left .22s cubic-bezier(.2,.8,.2,1)!important}html.lnN.lnPL #nqBar.drag #nqThumb{left:6px;right:auto!important}
  html.lnN.lnPL #nqBar #nqTip{left:14px;right:auto;transform-origin:left center}html.lnN.lnPL #nqBar.drag #nqTip{transform:translate(44px,-50%) scale(1.5)}
  /* 面板、選單、對話框 */
  html.lnN,html.lnN body{--acc:var(--lnA)!important}
  html.lnN aside[class*="_sheet_"],html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM,#nqWelcome),html.lnN main form.glass.solid{${GL};background:var(--gp)!important}
  html.lnN aside[class*="_sheet_"]{border-radius:26px!important}html.lnN aside[class*="_sheet_"]::before,html.lnN aside[class*="_sheet_"]::after,html.lnN main form.glass.solid::before,html.lnN main form.glass.solid::after{display:none!important}
  html.lnN aside[class*="_sheet_"]:not([data-side=left]):not([data-side=right]){top:calc(var(--lnH) + 8px)!important;max-height:calc(100dvh - var(--lnH) - 22px)!important}
  html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM,#nqWelcome){border-radius:22px!important}
  html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM):is(#nqMoreM,#nqImgMenu,#nqPBM):not(.on){transform:none;transition:opacity .16s ease,translate .2s cubic-bezier(.4,0,.8,.6),scale .2s cubic-bezier(.4,0,.8,.6),visibility 0s .2s!important}   /* 收起：邊縮邊淡，不要彈簧先跳一格 */
  html.lnN main form.glass.solid{border-radius:26px!important}
  /* 筆的面板：暖色、不透到紙上的格線；常用的筆一次全看得到（原本橫著捲，第四枝被切掉）；顏色排成一排 */
  html.lnN.gd aside[class*="_sheet_"]{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;box-shadow:var(--gdPanS)!important}
  html.lnN section[class*="_thread_"] [class*="_error_"]{display:flex!important;align-items:center;justify-content:space-between;gap:14px;background:var(--gdF)!important;color:var(--gdInk)!important;border-radius:18px!important;padding:10px 10px 10px 16px!important;min-height:44px;font-size:15px!important;line-height:1.5!important}
  html.lnN .lnRe{all:unset;box-sizing:border-box;flex:none;height:44px;padding:0 20px;border-radius:22px;background:var(--gdM);box-shadow:var(--gdMs);color:var(--gdOn);font-size:15px;font-weight:600;display:grid;place-items:center;cursor:pointer;transition:scale .16s}
  html.lnN #ntTell#ntTell{top:calc(var(--lnH,64px) + 12px)}   /* 連線提示放工具列下面，不蓋住工具 */
  /* 筆、螢光筆、橡皮擦的面板開在按的那顆鍵正下方，「⋯」裡選的接在選單那一側，不用把手移到畫面中間（--lnAx 在 axis()） */
  html.lnN.lnAx aside[class*="_sheet_"]:not([data-side=left]):not([data-side=right]){left:var(--lnAx)!important;right:auto!important}
  html.lnN aside[class*="_sheet_"]:not([data-side=left]):not([data-side=right]){transform-origin:0 0!important}   /* 面板用 translate(-50%) 置中，原點要寫 0 才會收回上緣正中（按鍵下方）；以前往右下角歪著縮 */
  html.lnN.lnAxR:has(aside[class*="_sheet_"]:not([data-side=left]):not([data-side=right])) #nqAI#nqAI{opacity:0!important;pointer-events:none!important}   /* 長面板會碰到右下角的圓鍵：開著時先讓開 */
  @media(min-width:900px){html.lnN.lnAxR:has(aside[class*="_sheet_"]:not([data-side=left]):not([data-side=right])) #nqToast#nqToast#nqToast,html.lnN.lnAxR:has(aside[class*="_sheet_"]:not([data-side=left]):not([data-side=right])) [class*="_toast_"][class*="_toast_"]{left:30%!important}}
  html.lnN aside[class*="_sheet_"][data-nq-pen]:not([data-side=left]):not([data-side=right]){width:min(404px,calc(100vw - 24px))!important;max-width:none!important}
  html.lnN aside[class*="_sheet_"] h2{font-size:17px!important;font-weight:600!important}
  html.lnN ${PB}>button{font-size:15px}
  /* 筆面板的節奏：段落之間 14、標題到內容 8；預覽自己一段，下緣留白才到分隔線 */
  html.lnN aside[class*="_sheet_"][data-nq-pen] [class*="_section_"]{padding:14px 0!important}html.lnN aside[class*="_sheet_"][data-nq-pen] [class*="_section_"]:first-child{padding-top:0!important}
  html.lnN aside[class*="_sheet_"][data-nq-pen] [class*="_section_"]>header{margin:0!important;height:20px;min-height:0!important;padding:0!important}html.lnN aside[class*="_sheet_"] [class*="_section_"] h3{font-weight:600!important;line-height:20px!important}
  html.lnN aside[class*="_sheet_"][data-nq-pen] [class*="_preview_"]{margin:0 0 14px!important;flex:none!important;height:36px!important}html.lnN aside[class*="_sheet_"][data-nq-pen] label[class*="_slider_"]{padding-top:0!important}
  html.lnN aside[class*="_sheet_"] [class*="_sliderHead_"]{align-items:baseline!important;line-height:20px!important}html.lnN aside[class*="_sheet_"] [class*="_sliderHead_"]>b{font-size:13px!important;font-weight:500!important;line-height:20px!important;font-variant-numeric:tabular-nums}
  html.lnN aside[class*="_sheet_"] [class*="_presets_"]{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:8px!important;overflow:visible!important;margin:0!important;padding:0!important}
  html.lnN aside[class*="_sheet_"] [class*="_presets_"]>button{width:auto!important;min-width:0!important;height:52px!important;padding:6px!important;display:grid!important;place-items:center!important;align-content:center!important;gap:2px!important}
  html.lnN aside[class*="_sheet_"] [class*="_presets_"]>button span{font-size:12px!important;white-space:nowrap;padding:0!important;text-align:center}html.lnN aside[class*="_sheet_"] [class*="_presets_"]>button canvas{width:78px!important;max-width:100%;height:24px!important}
  html.lnN aside[class*="_sheet_"][data-nq-pen] [class*="_swatches_"]{display:grid!important;grid-template-columns:repeat(9,minmax(0,1fr))!important;gap:7px!important}html.lnN aside[class*="_sheet_"][data-nq-pen] [class*="_swatch_"]{width:auto!important;height:auto!important;aspect-ratio:1}
  html.lnN.lnDk aside[class*="_sheet_"] [class*="_swatch_"]{outline:1px solid rgba(255,240,210,.28);outline-offset:0}   /* 深色面板上看得到黑色那顆 */
  html.lnN:has(aside[class*="_sheet_"]:not([data-side=right])) #nqSw#nqSw{opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 面板開著就有顏色可選，外面那排小色點收起來 */
  html.lnN.gd :is(#nqMoreM,#nqImgMenu,#nqPBM){background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;box-shadow:var(--gdPanS)!important;padding:8px!important}
  html.lnN :is(#nqMoreM,#nqImgMenu) button{min-height:46px!important;border-radius:16px!important;font-size:15px!important;color:var(--lnI)!important}html.lnN.gd :is(#nqMoreM,#nqImgMenu) button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}html.lnN.gd :is(#nqMoreM,#nqImgMenu) button:active{background:var(--gdF)!important}
  /* 左下「更多」：直的選單，圖示加名稱（原本是五個沒有字的圖示） */
  #lnPgM{position:fixed;z-index:40;min-width:210px;padding:8px;border-radius:24px;background:var(--gdPan,var(--gp));-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--lnI);box-shadow:var(--gdPanS,var(--glS));opacity:0;visibility:hidden;translate:0 8px;scale:.96;transform-origin:20% 100%;transition:opacity .2s,translate .32s cubic-bezier(.2,.9,.25,1),scale .32s cubic-bezier(.2,.9,.25,1),visibility 0s .25s}
  html.lnO #lnPgM{opacity:1;visibility:visible;translate:0 0;scale:1;transition-delay:0s}
  #lnPgM button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:14px;width:100%;height:48px;padding:0 16px;border-radius:16px;font-size:15px;cursor:pointer;-webkit-tap-highlight-color:transparent}#lnPgM button:active,#lnPgM button:hover{background:var(--gdF,var(--gc))}#lnPgM button:focus-visible{outline:2px solid var(--lnA);outline-offset:-2px}#lnPgM svg{width:20px;height:20px;color:var(--gdLn,var(--lnA))}
  #lnPgM button.del{color:#b4483a}#lnPgM button.del svg{color:inherit}html.lnDk #lnPgM button.del{color:#ef9184}#lnPgM hr{border:0;height:1px;margin:6px 14px;background:var(--gdFl,var(--glE))}
  /* 用形狀的時候，工具列要看得出來（平常收在「更多」裡） */
  html.lnN ${TB} button[class*="_tool_"][aria-label="形狀"][aria-label]{display:grid!important;position:relative!important;width:0!important;min-width:0!important;padding:0!important;margin:0!important;opacity:0!important;overflow:hidden;visibility:hidden;pointer-events:none;transition:width .32s cubic-bezier(.2,.9,.25,1),min-width .32s cubic-bezier(.2,.9,.25,1),opacity .2s!important}
  html.lnN:not(.lnShp) ${TV}${AN} button[class*="_tool_"][aria-label="形狀"][aria-label]{height:0!important;min-height:0!important}
  html.lnN.lnShp ${TB} button[class*="_tool_"][aria-label="形狀"][aria-label]{width:44px!important;min-width:44px!important;opacity:1!important;visibility:visible;pointer-events:auto}
  @media(max-width:600px){html.lnN.lnShp ${TB} button[class*="_tool_"][aria-label="形狀"][aria-label]{width:32px!important;min-width:32px!important}html.lnN.lnShp ${TB} [class*="_sep_"]{margin-left:0!important;margin-right:0!important}html.lnN.lnShp ${TB}>button:not([class*="_tool_"]){width:29px!important;min-width:29px!important}}   /* 分割畫面：多一顆形狀時「更多」會被推到畫面外 */
  /* 其他面板、對話框：同一種珍珠白／黑金；分段鍵、主要按鍵、圖示也同一套 */
  html.lnN.gd :is(section.glass.solid,[class*="_box_"].glass,[class*="_dialog_"].glass){background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}
  html.lnN.gd :is(section.glass.solid,[class*="_box_"].glass,[class*="_dialog_"].glass)::before,html.lnN.gd :is(section.glass.solid,[class*="_box_"].glass,[class*="_dialog_"].glass)::after{display:none!important}
  html.lnN.gd [class*="_seg_"]{background:var(--gdF)!important;border-radius:18px!important}html.lnN.gd [class*="_seg_"]>[class*="_thumb_"]{background:var(--gdP)!important;border-radius:15px!important;box-shadow:var(--gdPs)!important}
  html.lnN.gd :is([class*="_primary_"],[class*="_go_"],[class*="_send_"],[class*="_badge_1v"],#nqGest .ok){background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important;border:0!important}
  html.lnN.gd.gdK section[class*="_thread_"] p:not([class]):not([class*="_answer_"] p){color:var(--gdOn)!important}html.lnN.gd [class*="_toast_"]{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk)!important;box-shadow:var(--gdPanS)!important;border:0!important}
  html.lnN.gd [class*="_btn_"]{border-radius:22px!important;height:44px!important}html.lnN.gd [class*="_go_"]{height:40px!important;padding:0 16px!important;border-radius:20px!important}
  html.lnN.gd [class*="_countdown_"]{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}html.lnN.gd [class*="_countdown_"] *{color:inherit!important}
  html.lnN.gd :is([class*="_action_"],[class*="_barRow_"],[class*="_answer_"],[class*="_mini_"]){background:var(--gdF)!important;border-color:var(--gdFl)!important}html.lnN.gd :is([class*="_action_"],[class*="_barRow_"]){border-radius:18px!important}
  html.lnN.gd aside .nqpBtn{background:var(--gdF)!important;color:var(--gdInk)!important;border-radius:18px!important}
  html.lnN:not(.gd) aside[class*="_sheet_"]{--sub:color-mix(in srgb,var(--ink) 72%,var(--lnSq))!important}   /* 自訂顏色：小字原本不到 4.5 比 1 */
  /* 黑板、紙本、深夜藍：重點色直接當字色太淡（紙本只有 2.7 比 1），混一點墨色；選中的格子原本是固定的灰，改成跟著底色 */
  html.lnN:not(.gdK) aside[class*="_sheet_"] :is([class*="_preset_"],[class*="_brushBtn_"],[class*="_tile_"],[class*="_tool_"]):is([aria-pressed=true],[aria-checked=true],[class*="_on_"],[class*="_active_"]),html.lnN:not(.gdK) aside[class*="_sheet_"] [class*="_key_"][class*="_op_"]{color:color-mix(in srgb,var(--acc) 38%,var(--ink))!important}html.lnN:not(.gdK) aside[class*="_sheet_"] :is([class*="_preset_"],[class*="_brushBtn_"],[class*="_tile_"]):is([aria-pressed=true],[aria-checked=true],[class*="_on_"],[class*="_active_"])>span{color:inherit!important}
  html.lnN:not(.gd) aside[class*="_sheet_"] [class*="_seg_"] button:not([aria-pressed=true]):not([aria-checked=true]):not([aria-selected=true]),html.lnN:not(.gd) aside[class*="_sheet_"] [class*="_key_"][class*="_key_"]:not([class*="_op_"]):not([class*="_eq_"]):not([class*="_fn_"]){color:color-mix(in srgb,var(--ink) 82%,transparent)!important}
  html.lnN.lnDk:not(.gd) aside [class*="_seg_"]>[class*="_thumb_"]{background:color-mix(in srgb,var(--ink) 20%,var(--lnSq))!important}html.lnN:not(.gd) aside[class*="_sheet_"] [class*="_key_"][class*="_eq_"]{color:#1d1810!important}html.lnN aside[class*="_sheet_"] [class*="_key_"][class*="_fn_"]{color:color-mix(in srgb,#ff3b30 55%,var(--ink))!important}
  /* 設定的搜尋框捲動時停在上面：底下墊不透明的底，字才不會從框裡透出來 */
  html.lnN{--lnSq:var(--nqSurf,#fdfbf7)}html.lnN.gd{--lnSq:#fdfcfb}html.lnN.gd.gdK{--lnSq:#1c1c1d}
  html.lnN aside #nqSetQ{border-radius:20px!important;background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  html.lnN aside #nqSetQ::before{content:"";position:absolute;z-index:-2;inset:-14px -20px -6px;background:linear-gradient(var(--lnSq) 82%,transparent)}html.lnN aside #nqSetQ::after{content:"";position:absolute;z-index:-1;inset:0;border-radius:20px;background:var(--gdF,rgba(127,127,127,.12))}
  html.lnN aside[aria-label="橡皮擦"] [class*="_row_"]>label:only-of-type{flex:1!important;max-width:none!important;width:100%!important}
  html.lnN aside[aria-label="印章"] p[class*="_empty_"]{font-size:0!important;padding:18px 20px 24px!important;opacity:1!important}html.lnN aside[aria-label="印章"] p[class*="_empty_"]::after{content:"用套索圈起常用的圖或公式，按「存成印章」，之後就能從這裡蓋到任何一頁。";font-size:15px;line-height:1.7;opacity:.75}
  /* 小的鍵：看起來一樣，按得到的範圍加大 */
  html.lnN #nqSw .swEl{position:relative}html.lnN #nqSw .swEl::after{content:"";position:absolute;inset:-9px -6px}html.lnN ${TB} button[aria-label*="筆盒"]{min-width:40px!important}
  html.lnN .nqPenAdv{color:var(--lnI)!important;opacity:.75}
  /* 九顆選項一次攤開太多：先給最常用的三顆（檢查、提示、解），其他按「更多」 */
  html.lnN #nqWelcome[data-sig=note] .wC button[data-k="1"]{order:-4}html.lnN #nqWelcome[data-sig=note] .wC button[data-k="4"]{order:-3}html.lnN #nqWelcome[data-sig=note] .wC button[data-k="0"]{order:-2}html.lnN #nqWelcome[data-sig=note] .wC button.lnMr{order:-1}
  html.lnN #nqWelcome[data-sig=note]:not(.lnAll) .wC button:not([data-k="0"],[data-k="1"],[data-k="4"],.lnMr),html.lnN #nqWelcome.lnAll .lnMr{display:none!important}
  html.lnN #nqWelcome .wH span{display:none}html.lnN #nqPB .pbd.add i{color:var(--lnI)!important;opacity:.7}
  html.lnN #nqWelcome .wC button{animation-delay:0s!important}
  html.lnN #nqWelcome .wC button{background:var(--gc)!important;color:var(--lnI)!important;border:1px solid var(--glE)!important;border-radius:16px!important;box-shadow:none!important}`;
  /* 第一次打開的空白紙：畫一筆給你看，寫了就不再出現 */
  css.textContent += `
  #lnGive{all:unset;box-sizing:border-box;position:fixed;z-index:40;right:18px;bottom:calc(max(var(--safe-b,0px),18px) + 58px);height:46px;padding:0 18px 0 14px;border-radius:23px;display:flex;align-items:center;gap:8px;font:600 15px/1 "Noto Sans TC","PingFang TC",system-ui,sans-serif;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;background:var(--gdP,var(--v5g1,#fff));color:var(--gdInk,var(--v5on,#222));box-shadow:var(--gdPs,0 6px 18px rgba(0,0,0,.16));opacity:0;translate:0 10px;scale:.96;pointer-events:none;visibility:hidden;transition:opacity .28s ease,translate .42s cubic-bezier(.2,.9,.2,1),scale .2s,visibility 0s .3s}
  #lnGive.on{opacity:1;translate:none;scale:1;pointer-events:auto;visibility:visible;transition-delay:0s}#lnGive svg{width:19px;height:19px;color:var(--gdLn,currentColor)}#lnGive:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:3px}html.lnLH #lnGive{right:auto;left:18px}html.lnW #lnGive{opacity:0!important;pointer-events:none!important}
  @media(prefers-reduced-motion:reduce){#lnGive{transition:none}}
  html.gd #nqRuler#nqRuler{background:linear-gradient(180deg,#fffdf7e0,#f1e6cfe0)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-radius:4px 4px 14px 14px;color:#4a3d22;box-shadow:0 10px 26px rgba(70,50,10,.2),inset 0 0 0 1px rgba(168,124,40,.34)}html.gd #nqRuler .edge{background:linear-gradient(90deg,#b07f28,#e2c27a,#b07f28)}html.gd #nqRuler :is(.rot,.x){background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}
  .lnStp{all:unset;box-sizing:border-box;display:block;margin:4px auto 14px;height:46px;padding:0 22px;border-radius:23px;font:600 15px/46px "Noto Sans TC","PingFang TC",system-ui,sans-serif;cursor:pointer;background:var(--gdM,#222);color:var(--gdOn,#fff);box-shadow:var(--gdMs,none)}.lnStp:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:3px}
  [role=toolbar][aria-label^="已選取"]{max-width:calc(100vw - 16px);overflow-x:auto;scrollbar-width:none;height:64px!important;border-radius:22px!important;padding:0 8px!important;box-sizing:border-box}[role=toolbar][aria-label^="已選取"] button{flex:none;width:54px!important;height:56px!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:14px!important}[role=toolbar][aria-label^="已選取"] button::after{content:attr(data-s);position:static!important;font:500 12px/1 "Noto Sans TC","PingFang TC",system-ui,sans-serif;opacity:.86}
  [data-lnt]{font-size:0!important}[data-lnt]::after{content:attr(data-lnt);font-size:15px}
  #lnFst{position:fixed;z-index:1;left:50%;top:46%;translate:-50% -50%;display:grid;justify-items:center;gap:6px;color:#2b2720;text-align:center;pointer-events:none;opacity:.06;visibility:hidden;transition:opacity .35s ease,visibility 0s .35s;font:600 22px/1.5 "Noto Sans TC","PingFang TC",system-ui,sans-serif}#lnFst.on{opacity:1;visibility:visible;transition-delay:0s}/* .06：0.05 以下會被筆記的動態一致化換成縮到一個點，字會被捏成一團 */#lnFst.dk{color:#f3eee4}
  #lnFst svg{width:min(260px,52vw);fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;margin-bottom:12px}#lnFst path{stroke-dasharray:1 1.2;stroke-dashoffset:1.1;transition:stroke-dashoffset 0s .4s}#lnFst path:last-child{stroke:#b07f28}
  #lnFst.on path{stroke-dashoffset:0;transition:none;animation:lnFs .5s .3s ease-in-out backwards}#lnFst.on path:nth-child(2){animation-delay:.9s}#lnFst.on path:nth-child(3){animation-duration:1.3s;animation-delay:1.6s}@keyframes lnFs{from{stroke-dashoffset:1.1}}/* 收起時線和字一起淡掉，不是線先瞬間不見 */
  @media(prefers-reduced-motion:reduce){#lnFst path{stroke-dashoffset:0;animation:none!important}}`;
  D.head.appendChild(css); window.__ntGold && window.__ntGold.add(D, '');

  const sky = el('div', 'lnSky'); sky.setAttribute('aria-hidden', 'true');
  const edg = el('div', 'lnEd'); edg.setAttribute('aria-hidden', 'true');
  /* 看整個 App 是不是橫的，不看這一頁：橫拿並排時這一頁是直的，但一樣矮 */
  const wide = () => { let w = innerWidth, h = innerHeight; try { w = parent.innerWidth; h = parent.innerHeight; } catch (e) {} if (w && h) edg.classList.toggle('lnW', w > h); }; wide(); addEventListener('resize', wide); edg.__wide = wide;
  window.__lnEdge = edg;   /* app/edge-veil.js 往裡面放模糊的畫布 */
  const bead = el('div', 'lnBead'); bead.setAttribute('aria-hidden', 'true');
  const bar = () => D.querySelector(TB), pbar = () => D.querySelector(PB);
  const ed = () => { try { return window.__hnqEditor && window.__hnqEditor(); } catch (e) { return null; } };

  /* ---------- 排版：跟外框左上的切換同一排放得下就一排，放不下兩排 ---------- */
  let navR = 0, lk = '';
  function navSpan() { try { if (parent === window) return 0; const n = parent.document.getElementById('nav').getBoundingClientRect(), f = window.frameElement.getBoundingClientRect(); if (!n.width || n.left > f.right - 40 || n.right < f.left + 4 || n.top > f.top + 60 || n.bottom < f.top) return 0; return n.right - f.left; } catch (e) { return 0; } }
  /* 左上切換列（外框）和右上工具列共用同一個上緣：工具列直接量切換列在哪裡，不要兩邊各算各的。
     以前外框照螢幕大小算（6～12px）、這裡固定 10px，又只有外框讀得到系統列的高度，兩塊就差幾個像素（12/27 Richard） */
  let topS = null; const lnS = () => { let v = 0; try { if (parent === window) return 0; const n = parent.document.getElementById('nav').getBoundingClientRect(), f = window.frameElement.getBoundingClientRect(); if (n.height && f.top < n.top + 20) v = Math.max(0, Math.round((n.top + n.height / 2 - f.top - 36) * 2) / 2); } catch (e) { return topS || 0; } if (v !== topS) { topS = v; H.style.setProperty('--lnS', v + 'px'); } return v; };
  /* 上面盡量排成一排。放不下時依序：外框的「學習／筆記」只留圖示 → 工具每顆窄一點 → 還是不行才兩排。
     只有大小或工具有變才重量一次，平常每半秒只比對，不會一直觸發排版 */
  let fit = '', fitT = false; const PH = () => { try { return parent !== window && parent.document.documentElement; } catch (e) { return null; } };
  function oneRow(n, on) {
    const P = PH(), F = H.classList.contains('nt-files'), sp0 = navSpan(), sig = () => [on, F, innerWidth, navSpan(), n.offsetWidth, H.classList.contains('lnTi')].join(); if (sig() === fit) return fitT;
    const nv = v => { if (!P || P.classList.contains('nvC') === v) return; P.classList.toggle('nvC', v); try { parent.segPos(); } catch (e) {} }, ti = v => H.classList.toggle('lnTi', v);
    if (F) { nv(false); fit = sig(); window.__ntFilesLine && window.__ntFilesLine(); return fitT; }   /* 檔案頁上面放得下，切換列的字留著 */
    const ok = () => { navR = navSpan(); return !(navR > 0) || navR + 10 + n.offsetWidth + 14 <= innerWidth; };
    ti(false); if (sp0 > 0 || !on || (P && P.ownerDocument.body.classList.contains('S'))) nv(false); fitT = false;
    if (on && !ok()) { nv(true); if (!ok()) { ti(true); H.style.setProperty('--tiW', '41px'); if (!ok()) H.style.setProperty('--tiW', '38px'); if (!ok()) { ti(false); nv(false); ok(); fitT = true; } } } else navR = navSpan();
    fit = sig(); key = ''; return fitT;
  }
  /* 下面那一排：輸入列放在頁碼列和圓鍵中間，盡量置中；頁碼列的名字擋到就先收起來 */
  let rk = ''; function row() {
    const p = pbar(); if (!p) return; const t = p.querySelector('[class*="_title_"]>span'), ai = H.classList.contains('nq-ai'), k0 = [innerWidth, ai, p.childElementCount, t && t.textContent, (p.querySelector('[class*="_count_"]') || {}).textContent, H.classList.contains('lnLH')].join(); if (k0 === rk) return; rk = k0;
    const W = innerWidth, X = W < 560 ? 12 : 20, G = 10, was = H.classList.contains('lnBc'); if (t) t.style.setProperty('transition', 'none', 'important');
    H.classList.remove('lnBc'); H.style.removeProperty('--bT'); const full = p.offsetWidth; if (t) H.style.setProperty('--bT', (t.offsetWidth + 1) + 'px'); H.classList.add('lnBc'); const small = p.offsetWidth; if (!was) { H.classList.remove('lnBc'); void p.offsetWidth; } if (t) t.style.removeProperty('transition');
    const L = H.classList.contains('lnLH'), box = pw => { const a = pw ? X + pw + G : X, b = X + 48 + G, w = Math.min(560, W - a - b), l = L ? b : a, r = W - (L ? a : b); return [Math.max(l + w / 2, Math.min(W / 2, r - w / 2)), w]; };
    let c = false, h = false, B = box(full); if (B[1] < 560) { c = true; B = box(small); } if (B[1] < 300) { h = true; B = box(0); }
    H.classList.toggle('lnBc', ai ? c : X + full + G + 48 + X > W); H.classList.toggle('lnBh', h); H.style.setProperty('--dkL', Math.round(B[0]) + 'px'); H.style.setProperty('--dkW', Math.round(B[1]) + 'px');
  }
  let nf = false; new MutationObserver(() => { const f = H.classList.contains('nt-files'); if (f !== nf) { nf = f; layout(); } else if (H.classList.contains('lnN')) row(); }).observe(H, { attributes: true, attributeFilter: ['class'] });
  function layout() {
    lnS();
    const n = bar(), ok = !!n; H.classList.toggle('lnN', ok); if (!ok) return;
    if (bead.parentElement !== n) { n.appendChild(bead); key = ''; }
    const V = n.matches(TV); H.classList.toggle('lnV', V); H.classList.toggle('lnPL', V && n.dataset.side === 'right'); try { H.classList.toggle('lnLH', window.__hnqSet.get().hand === 'left'); } catch (e) {} const two = V ? (navR = navSpan(), oneRow(n, 0), false) : oneRow(n, 1); H.classList.toggle('lnR2', two); row();
    const k = [innerWidth, innerHeight, two, V && n.dataset.side].join(); if (k !== lk) { lk = k; key = ''; const e = ed(); if (e) window.__ntView.size(e); }   /* 工具列換排、換邊：視角交給 view-keep.js，不要在這裡縮放或跳頁 */
  }
  const barH = () => H.classList.contains('lnV') ? (navR > 0 ? 64 : 4) : (H.classList.contains('lnR2') ? 126 : 68) + (topS || 0);
  window.__nqTopY = () => H.classList.contains('lnN') ? barH() + 12 : 28;   /* 頁面從工具列下面開始；往上捲時從玻璃底下經過 */

  /* ---------- 玻璃珠：選到的工具 ---------- */
  let key = '', bx = null, bv = null;
  const lum = h => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return isNaN(n) ? 128 : ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000; };
  /* 紙的畫布不透明，換大小會整塊變黑；鏡頭還在動時引擎不會重填桌面色，直向進並排就黑邊一秒 → 一換大小就先填桌面色 */
  const skin = e => { const r = e.r; if (!r || r.__lnFill || !r.pctx) return; r.__lnFill = 1; const o = r.resize; r.resize = function (...a) { const c = o.apply(this, a); if (c) { const p = this.pctx; p.setTransform(1, 0, 0, 1, 0, 0); if (e.desk === 'transparent') p.clearRect(0, 0, this.paper.width, this.paper.height); else { p.fillStyle = e.desk; p.fillRect(0, 0, this.paper.width, this.paper.height); } } return c; }; };
  /* 深夜藍、黑板、紙本（looks.js）：紙張周圍露出後面那張有紋路、光會慢慢流動的底，紙面本身不動。
     紙的畫布平常不透明（比較省），選到這三種外觀才換成透明的一張。提筆、縮放、捲動時光先停住，停手 1.6 秒才繼續；看不到筆記時也停。 */
  const lkB = el('div', 'lnBk'); lkB.setAttribute('aria-hidden', 'true'); let lkK = '', lkF = null, lkT = 0, lkS = false;
  const still = v => { if (v === lkS) return; lkS = v; if (lkF) lkF.still(v); };
  const touch = () => { if (!lkF) return; still(true); clearTimeout(lkT); lkT = setTimeout(() => still(false), 1600); };
  ['pointerdown', 'pointermove', 'wheel'].forEach(t => addEventListener(t, e => { if (t !== 'pointermove' || e.buttons) touch(); }, { capture: true, passive: true }));
  function back(e) {
    const X = window.__ntLooks, k = X && X.has(H.dataset.lk) ? H.dataset.lk : '';
    if (k !== lkK) { lkK = k; lkB.replaceChildren(); lkF = null; if (k) { lkB.style.background = X.back(k); lkF = X.flow(k); lkS = false; lkB.append(lkF); } }
    if (!k) { lkB.remove(); return false; }
    if (!lkB.isConnected) { const m = D.querySelector('main'); m && m.prepend(lkB); }
    const r = e && e.r; if (!r || !r.pctx) return false;
    if (!e.__lkD) { e.__lkD = 1; const o = e.setDesk; e.setDesk = function (c) { return o.call(this, lkK ? 'transparent' : c); }; }   /* 引擎換外觀時會自己把桌面塗回純色，一換就露出一秒 */
    if (r.pctx.getContextAttributes && !r.pctx.getContextAttributes().alpha) { const o = r.paper, n = o.cloneNode(false); n.width = o.width; n.height = o.height; const x = n.getContext('2d'); if (!x) return false; o.replaceWith(n); r.paper = n; r.pctx = x; e.markDirty('paper'); }
    return true;
  }
  const bg = () => getComputedStyle(H).getPropertyValue('--v5bg').trim() || '#d5d4d0';
  const NAME = { pen: '筆', highlighter: '螢光筆', eraser: '橡皮擦', lasso: '套索', ai: 'AI 筆', shape: '形狀' };
  /* 珠子底部那一小筆（28×10） */
  const MARK = {
    shape: () => '<path d="M4 8L24 2.500" stroke-width="2.4"/>',
    pen: w => `<path d="M4 6.6C9.5 2.4 16.5 8.8 24 4" stroke-width="${w}"/>`,
    highlighter: () => '<path d="M5 5H23" stroke-width="6.5" opacity=".85"/>',
    eraser: () => '<path d="M4 6H8.5M19.5 6H24" stroke-width="2.4"/><path d="M12 6h.01M16 6h.01" stroke-width="2.4" opacity=".35"/>',
    lasso: () => '<path d="M4 6H24" stroke-width="2.4" stroke-dasharray="3.2 4.6"/>',
    ai: () => '<path d="M4 6H18" stroke-width="2.4"/><path d="M24 6h.01" stroke-width="4.6"/>'
  };
  function follow() {
    let U, S; try { U = window.__hnqUI.get(); S = window.__hnqSet.get(); } catch (e) { return; } const n = bar(); if (!n) return;
    if (H.classList.contains('lnShp') !== (U.tool === 'shape')) { H.classList.toggle('lnShp', U.tool === 'shape'); [90, 200, 340].forEach(t => setTimeout(follow, t)); }
    const b = NAME[U.tool] && n.querySelector('button[class*="_tool_"][aria-label="' + NAME[U.tool] + '"]'); if (!b) { bead.style.opacity = 0; key = ''; bx = null; return; }
    const r = b.getBoundingClientRect(), q = n.getBoundingClientRect(), V = H.classList.contains('lnV'), x = V ? Math.round(r.top + r.height / 2 - q.top - n.clientTop + n.scrollTop) : Math.round(r.left + r.width / 2 - q.left - n.clientLeft + n.scrollLeft), at = V ? '0 ' + x + 'px' : x + 'px 0', s = getComputedStyle(H), dk = H.classList.contains('lnDk');
    const p = S.pens.find(p => p.id === S.activePenId) || S.pens[0], h = S.highlighters.find(p => p.id === S.activeHighlighterId) || S.highlighters[0], t = U.tool;
    const I = window.__ntPage, real = t === 'pen' || t === 'highlighter', c = real ? I.show((t === 'pen' ? p : h).style.color) : t === 'ai' ? s.getPropertyValue('--lnA').trim() : 'var(--lnI)'; const w = clamp(p.style.width * .95, 1.8, 4.6).toFixed(1);
    { const e = n.querySelector('.nqHlS'), q = I.show(h.style.color); if (e && e.dataset.c !== q) { e.dataset.c = q; e.style.stroke = q; e.dataset.ik = I.near(q); } }   /* 螢光筆圖示底下那條：也是真正的顏色 */
    const k = [t, x, c, w, dk, V].join(); if (k === key) return; key = k; if (V !== bv) { bv = V; bx = null; }
    bead.dataset.ik = real ? I.near(c) : ''; bead.style.setProperty('--bc', c); const m = MARK[t](w);
    bead.innerHTML = '<svg viewBox="0 0 28 10">' + (real ? '<g class="bk">' + m.replace(/stroke-width="([\d.]+)"/g, (q, v) => `stroke-width="${+v + 1.6}"`).replace(/ opacity="[^"]*"/, '') + '</g>' : '') + m + '</svg>';
    const d = bx === null ? 0 : Math.abs(x - bx), F = window.__ntFeel, draw = F && /^(chalk|paper)$/.test(F.kind());   /* 黑板、紙本：記號在新的筆上原地淡進來，不是滑過去 */
    if (bx === null || draw) { bead.style.transition = 'none'; bead.style.translate = at; bead.offsetWidth; bead.style.transition = ''; } else bead.style.translate = at;
    bead.style.opacity = 1; bx = x; if (d > 4 && draw) F.mark(bead); else if (d > 4 && !RM) bead.animate([{ scale: '1 1' }, { scale: 1 + Math.min(.45, d / 260) + ' .84', offset: .35 }, { scale: '.95 1.05', offset: .75 }, { scale: '1 1' }], { duration: 440, easing: 'ease-out' });
  }

  /* ---------- 左下：更多、頁碼＝總覽 ---------- */
  const mo = el('button', 'lnMoN', '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>'); mo.type = 'button';
  const openMore = on => { if (on) pmFill(); H.classList.toggle('lnO', on); mo.setAttribute('aria-expanded', on); mo.setAttribute('aria-label', on ? '收起' : '更多：符合寬度、刪除這一頁、頁面總覽、匯出 PDF'); }; openMore(false);
  const pm = el('div', 'lnPgM'); pm.setAttribute('role', 'menu'); const pmFill = () => { const p = pbar(); if (!p) return; pm.replaceChildren(); [['頁面總覽'], ['符合寬度', '符合螢幕寬度'], ['匯出 PDF'], 0, ['刪除這一頁', '刪除這一頁', 'del']].forEach(x => { if (!x) return pm.append(el('hr')); const o = p.querySelector('button[aria-label="' + x[0] + '"]'); if (!o) return; const b = el('button', '', o.innerHTML); b.type = 'button'; b.setAttribute('role', 'menuitem'); if (x[2]) b.className = x[2]; b.append(x[1] || x[0]); b.disabled = o.disabled; b.onclick = () => { openMore(false); o.click(); }; pm.append(b); });
    if (pm.parentElement !== D.body) { D.body.append(pm); pm.offsetWidth; } const r = p.getBoundingClientRect(); pm.style.left = Math.max(12, Math.min(r.right - 210, innerWidth - 226)) + 'px'; pm.style.bottom = innerHeight - r.top + 10 + 'px'; };
  mo.onclick = () => openMore(!H.classList.contains('lnO'));
  addEventListener('pointerdown', e => { if (H.classList.contains('lnO') && !mo.contains(e.target) && !(e.target.closest && e.target.closest('#lnPgM'))) openMore(false); }, true);
  addEventListener('click', e => { const c = e.target.closest && e.target.closest(PB + ' [class*="_count_"]'); if (c) try { window.__nqPages(); } catch (x) {} });
  /* 從「更多」選形狀：第一下只換工具、看不出變化，順便把形狀面板打開，才挑得到直線、箭頭、圓形 */
  addEventListener('click', e => { if (e.target.closest && e.target.closest('#nqMoreM [data-l="形狀"]')) setTimeout(() => { try { const U = window.__hnqUI.get(), b = bar() && bar().querySelector('button[aria-label="形狀"]'); if (b && U.tool === 'shape' && !U.panel) b.click(); } catch (x) {} }, 120); }, true);
  /* 工具列在左右側時，「更多工具」開在它旁邊（原本往下開，會超出畫面） */
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('#nqMore'), n = bar(); if (!b || !n || !n.matches(TV)) return; requestAnimationFrame(() => { const m = D.getElementById('nqMoreM'); if (!m || !m.classList.contains('on')) return; const q = n.getBoundingClientRect(), r = b.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; m.style.left = (n.dataset.side === 'left' ? q.right + 10 : q.left - w - 10) + 'px'; m.style.top = clamp(r.bottom - h, 12, innerHeight - h - 12) + 'px'; }); }, true);
  function pages() { const p = pbar(); if (p && mo.parentElement !== p) p.appendChild(mo); const c = p && p.querySelector('[class*="_count_"]'); if (c && !c.title) { c.title = '頁面總覽'; } }

  /* ---------- 桌面顏色＝整個 App 的底色；線在紙上時用看得清楚的顏色 ---------- */
  let dk = '', dkE = null;
  function desk() { const e = ed(); let c = bg(); if (!sky.isConnected) { const m = D.querySelector('main'); m && m.prepend(sky); } if (!edg.isConnected) { const m = D.querySelector('main'); m && m.prepend(edg); } try { const q = parent.document.documentElement.classList; ['gd', 'gdK'].forEach(k => H.classList.toggle(k, q.contains(k))); const k = parent.document.documentElement.dataset.lk || ''; if ((H.dataset.lk || '') !== k) { if (k) H.dataset.lk = k; else delete H.dataset.lk; } } catch (x) {} H.classList.toggle('lnDk', lum(c) < 110); if (!e) return; try { const a = H.dataset.lk && window.__ntLooks ? window.__ntLooks.LK[H.dataset.lk].ln : parent.document.documentElement.style.getPropertyValue('--lnA'); if (a) H.style.setProperty('--lnA', a); } catch (x) {} window.__ntPage && window.__ntPage.sync(e); const c0 = c; c = back(e) ? 'transparent' : c; if ((c === 'transparent' || /^#[0-9a-f]{6}$/i.test(c)) && (e !== dkE || c !== dk || e.desk !== c)) { dkE = e; dk = c; try { e.setDesk(c); } catch (x) {} skin(e); H.style.setProperty('--desk', c0, 'important'); if (e.fitted !== false) try { e.cameraChanged(); } catch (x) {}   /* 只重畫，不動視角 */  }
    let p = '#fcfaf5'; try { p = window.__hnqUI && window.__ntPage.ink(e.doc.pages[e.pageIndex]) || p; } catch (x) {} let q = c0; try { const z = e.r.slots[e.pageIndex]; if (z && e.cam.x + (z.x + z.w) * e.cam.scale > e.r.size.w - 14) q = p; } catch (x) {} p = q; H.style.setProperty('--lnF', p); const l = lum(p); H.style.setProperty('--lnP', l > 110 ? '#1b1b1b' : '#f0eee9'); }

  /* ---------- 第一次打開：空白紙上的一句話 ---------- */
  const fst = el('div', 'lnFst', '<svg viewBox="0 0 220 112" aria-hidden="true"><path pathLength="1" d="M12 92C70 90 140 93 210 91"/><path pathLength="1" d="M26 106C25 72 27 40 25 8"/><path pathLength="1" d="M26 90C66 88 78 26 114 25S158 72 204 78"/></svg>拿起筆，直接寫'); let fd = false; try { fd = localStorage.getItem('nt_np_wrote') === '1'; } catch (e) {}
  const fstEnd = () => { fd = true; try { localStorage.setItem('nt_np_wrote', '1'); } catch (e) {} fst.classList.remove('on'); setTimeout(() => fst.remove(), 500); };
  let saw = false; function first() {
    if (fd) { const e = ed(), P = e && e.doc && e.doc.pages; if (!saw && P && P.some(p => p.strokes.length)) { saw = true; fstEnd(); } return; } const e = ed(), P = e && e.doc && e.doc.pages; if (!P || !P.length) return; if (P.length > 1 || P[0].strokes.length || P[0].background || (P[0].images && P[0].images.length) || (P[0].paper && ((P[0].paper.template && P[0].paper.template.blocks || []).length || P[0].paper.pdf || P[0].paper.image))) return fstEnd();
    const busy = [...D.querySelectorAll('#ntFiles,#nqOnb,#nqWelcome.on,#nqFind.on,#nqMoreM,#nqRuler,#nqProt,main > aside,section[class*="_thread_"],[role=dialog]')].some(x => x.id !== 'nqSnap' && x.offsetWidth && (!x.checkVisibility || x.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) || H.classList.contains('lnO') || innerHeight < 420; if (!fst.isConnected) sky.after(fst);   /* 放在紙的正上方、所有面板下面 */ fst.classList.toggle('dk', lum(window.__ntPage ? window.__ntPage.ink(P[0]) : '#ffffff') < 110); fst.classList.toggle('on', !busy && innerWidth > 0);
  }
  addEventListener('pointerdown', () => { fd = true; fst.classList.remove('on'); }, true);   /* 碰任何地方就退開，這次不再回來（還沒寫過字的話，下次打開再出現） */

  /* ---------- 並排上課：把這一頁交給正在上課的老師 ----------
     以前右邊寫完只能問筆記自己的 AI，左邊正在上課的老師看不到（他問你一題，你在筆記上算完，沒辦法給他看）。
     圖走核心的正式入口 __v15.showImg（大腦和畫圖都看得到），再用 __qsend 說一句話。核心沒有這個入口就不出現這顆鍵。 */
  const gv = el('button', 'lnGive', '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H5M11 6l-6 6 6 6"/></svg><span>給老師看</span>'); gv.type = 'button'; const sent = new WeakMap(); let gB = false;
  const cls = () => { try { const f = parent !== window && parent.document.getElementById('fT'), c = f && getComputedStyle(f), w = f && f.contentWindow, L = w && w.__triLive; return f.offsetWidth > 80 && c.visibility !== 'hidden' && c.display !== 'none' && !w.document.hidden && L && L.readyState === 1 && w.__qsend && w.__v15 && w.__v15.showImg ? w : null; } catch (e) { return null; } };
  const cur = () => { const e = ed(), P = e && e.doc && e.doc.pages; return P && P[e.pageIndex || 0]; };
  function give() { const p = cur(), n = p && p.strokes.length, ai = [...D.querySelectorAll('section[class*="_thread_"],#ntFiles,[role=dialog]')].some(x => x.offsetWidth && (!x.checkVisibility || x.checkVisibility({ opacityProperty: true, visibilityProperty: true }))); const on = gB || !!(n && sent.get(p) !== n && !H.classList.contains('lnW') && !ai && innerWidth > 200 && cls()); if (on && !gv.isConnected) { D.body.append(gv); gv.offsetWidth; } if (on) try { const q = k => parent.document.getElementById(k).getBoundingClientRect(), T = q('fT'), N = q('fN'); gv.firstChild.style.rotate = T.bottom <= N.top + 9 ? '90deg' : T.left > N.left ? '180deg' : ''; } catch (x) {} /* 箭頭指向老師那一邊 */ gv.classList.toggle('on', on); gv.tabIndex = on ? 0 : -1; }
  gv.onclick = async () => { if (gB) return; const p = cur(), w = cls(); if (!p || !w) return; gB = true; const n = p.strokes.length, t = gv.lastChild; try { const u = await window.__hnqPageImg(p, 1200, 'image/jpeg', .85), d = u && (typeof u === 'string' ? u : u.toDataURL ? u.toDataURL('image/jpeg', .85) : await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(u); })); if (!d || !cls()) throw 0;
      w.__v15.showImg(d.slice(d.indexOf(',') + 1)); w.__qsend('我把筆記這一頁給你看，幫我看我寫的對不對，哪裡要改。'); sent.set(p, n); t.textContent = '老師在看'; } catch (e) { t.textContent = '沒傳成功，再按一次'; }
    setTimeout(() => { gB = false; give(); setTimeout(() => { t.textContent = '給老師看'; }, 400); }, 1500); };

  /* 手寫轉文字：對話裡不秀那一大串指令，轉好的字可以一下放回紙上（以前只能複製，再自己開文字方塊貼上） */
  const HWT = '請把圖中的手寫內容逐字轉成打字文字';
  /* 一送出就換，不等下一次巡視（以前那串指令會先露出一秒多） */
  { const go = () => { const f = window.__hnqAskSnip; if (!f || f.lnT) return !!f; const w = window.__hnqAskSnip = function (b, t) { if (String(t || '').startsWith(HWT)) { const t0 = performance.now(), k = () => { toTxt(); if (performance.now() - t0 < 2500) requestAnimationFrame(k); }; k(); } return f.apply(this, arguments); }; w.lnT = 1; return true; }; const iv = setInterval(() => { if (go()) clearInterval(iv); }, 500); }
  function toTxt() { let T; try { T = window.__hnqAsk.get(); } catch (e) { return; } if (!T || !T.turns || !T.turns.some(t => t.role === 'user' && t.text.startsWith(HWT))) return;
    const w = D.createTreeWalker(D.querySelector('section[class*="_thread_"]') || D.createElement('i'), 4); let x; const hit = []; while ((x = w.nextNode())) if (x.data.startsWith(HWT)) hit.push(x.parentElement);
    hit.forEach(e => { e.dataset.lnt = '把手寫的轉成文字'; });
    D.querySelectorAll('section[class*="_thread_"] button').forEach(b => { if (b.textContent !== '複製' || b.previousElementSibling && b.previousElementSibling.className.includes('lnPut')) return; const B = hit.filter(e => e.compareDocumentPosition(b) & 4).pop(); if (!B) return; const us = T.turns.filter(t => t.role === 'user'), all = hit.indexOf(B), ask = us.filter(t => t.text.startsWith(HWT))[all], r = ask && T.turns[T.turns.indexOf(ask) + 1]; if (!r || !r.text || T.busy || b.parentElement.parentElement.contains(B)) return;
      if (!b.parentElement.parentElement.textContent.includes(r.text.trim().slice(0, 6).replace(/[$\\].*/, ''))) return;
      const p = b.cloneNode(false); p.className = b.className + ' lnPut'; p.textContent = '放到筆記'; p.onclick = async () => { const s = r.text; if (/[$\\]/.test(s) && window.__nqPx) { p.disabled = true; try { await window.__nqPx.load(); } catch (e) {} p.disabled = false; } /* 數學式先載好排版，高度才量得準；紙上會畫成真正的式子 */ const c = D.querySelector('button[aria-label="隱藏 AI 對話"]'); if (c) c.click(); setTimeout(() => window.__nqTextBox(s.trim()), 260); }; b.before(p); requestAnimationFrame(() => p.scrollIntoView({ block: 'nearest' })); }); }

  H.style.setProperty('--lnAx', '640px');   /* 先建好那條規則，第一次點才不用當場加樣式表 */
  /* 寫字時按鈕都在，手掌會靠到左下、右下那兩塊：筆還在寫、剛離開 0.25 秒內、或接觸面很大的觸控都不算。上面的工具列手掌碰不到，筆一離開就能按 */
  { let pen = 0, lift = -1e9, eat = 0; const now = () => performance.now(), low = e => e.target.closest && e.target.closest('#nqAI,' + PB), stop = e => { e.preventDefault(); e.stopImmediatePropagation(); }, P = new Set();
    addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') { if (e.target.tagName === 'CANVAS') pen = e.pointerId + 1; return; } eat = 0; if (low(e) && (pen || now() - lift < 250 || Math.max(e.width || 0, e.height || 0) > 45)) { P.add(e.pointerId); stop(e); } }, true);
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (pen === e.pointerId + 1) { pen = 0; lift = now(); } if (P.delete(e.pointerId)) { eat = now(); stop(e); } }, true);
    addEventListener('pointermove', e => { if (pen === e.pointerId + 1 && !e.buttons) { pen = 0; lift = now(); } }, { capture: true, passive: true });   /* 筆的「抬起」偶爾會被系統吃掉 */
    addEventListener('click', e => { if (eat && now() - eat < 400 && low(e)) { eat = 0; stop(e); } }, true); }
  /* 工具面板的位置：記住最後按的是工具列哪一顆。別處的按鍵（例如設定）開的面板維持置中 */
  D.addEventListener('click', e => { const b = e.target.closest?.('button'); if (!e.isTrusted || !b || b.closest('aside,#nqMoreM,#nqSw')) return;   /* 選單會代按藏起來的鍵，不算 */
    const r = b.getBoundingClientRect(), H = D.documentElement, on = (b.id === 'nqMore' || /^(?:筆(?!記)|螢光筆|橡皮擦|套索)/.test(b.getAttribute('aria-label') || '')) && r.top < 140 && innerWidth > 460;
    H.classList.toggle('lnAx', on); H.classList.toggle('lnAxR', on && r.left > innerWidth / 2); if (on) H.style.setProperty('--lnAx', Math.round(Math.max(214, Math.min(innerWidth - 214, r.left + r.width / 2))) + 'px'); }, true);

  /* 筆記 AI 出錯時給學生看的話；第二個值＝能不能重送 */
  window.__nqErr = (code, msg, old) => /點數|花費已到上限/.test(msg) ? [/這個月/.test(msg) ? '這個月的額度用完了，下個月會自動補滿。筆記照常能寫。' : '今天的額度用完了，明天會自動補滿。筆記照常能寫。', 0]
    : code === 'rate_limited' ? ['老師現在有點忙，等幾秒再送。', 1] : /還沒登入|登入|not_granted|session_expired/.test(code + msg) ? ['登入過期了，到「學習」重新登入就能接著問。', 0]
    : /沒接上/.test(msg) ? ['老師剛才沒接上。', 1] : (window.__ntNet && __ntNet.down()) || /網路|fetch|連不到|Network|Load failed/i.test(msg) ? ['網路斷了，這句還沒送出去。', 1] : old ? [old.replace(/這個檢視/g, '現在').replace(/ ?Claude ?/g, '老師'), 0] : ['老師剛才沒接上。', 1];

  /* 編輯紙上的數學文字：框裡不露出原始碼。show 給學生改，back 把沒動到的式子換回原本的寫法；動過的那一段照他打的存 */
  window.__lnTx = src => { const M = window.__nqMx; if (!M) return null; let full; try { full = M.fix(src).replace(/\u200b/g, ''); } catch (e) { return null; } const seg = [], SU = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ', SD = '₀₁₂₃₄₅₆₇₈₉₊₋ₙ', un = (A, x) => [...x].map(c => '0123456789+-n'[A.indexOf(c)]).join('');
    const up = x => x.replace(/([\w)\]])([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+)/g, (m, a, b) => a + '^(' + un(SU, b) + ')').replace(/([A-Za-z])([₀-₉₊₋ₙ]+)/g, (m, a, b) => a + '_(' + un(SD, b) + ')');   // 改過的式子裡的 ³、₁ 換成真正的上下標，排版才會一樣大
    const show = full.replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$/g, (m, a, b) => { const p = M.plain(a || b); seg.push([p, m]); return p; }).replace(/＄/g, '$'); if (!seg.length) return null;
    return { show, back: t => { if (t === show) return src; let at = 0, out = ''; const w = c => /[A-Za-z0-9]/.test(c || ''); for (const [p, m] of seg) { if (!p) continue; let i = at - 1; do i = t.indexOf(p, i + 1); while (i >= 0 && (w(p[0]) && w(t[i - 1]) || w(p[p.length - 1]) && w(t[i + p.length]))); if (i < 0) continue; out += up(t.slice(at, i)) + m; at = i + p.length; } return out + up(t.slice(at)); } }; };

  /* 印章還是空的：以前只有一段說明，看完要自己關掉、再去工具列找套索 → 一顆鍵直接拿起套索 */
  function stampGo() { const a = D.querySelector('aside[aria-label="印章"]'); if (!a || a.querySelector('.lnStp')) return; const p = [...a.querySelectorAll('p')].find(x => x.textContent.startsWith('還沒有印章')); if (!p) return;
    const b = el('button', '', '用套索圈一個'); b.type = 'button'; b.className = 'lnStp'; b.onclick = () => { const x = a.querySelector('button[aria-label="關閉"]'); if (x) x.click(); setTimeout(() => { const l = bar() && bar().querySelector('button[aria-label="套索"]'); if (l && l.getAttribute('aria-pressed') !== 'true') l.click(); }, 60); }; p.after(b); }
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('aside[aria-label="印章"]') || n.querySelector('aside[aria-label="印章"]'))) return stampGo(); }).observe(D.documentElement, { childList: true, subtree: true });   /* 面板一出來就放好按鍵，不要等下一次巡查才長高 */

  /* 選單只聽得到自己這一頁的點擊：按外框或另一半畫面時它不會關，換大小後還會停在半空中 */
  const shut = () => { if (D.querySelector('#nqMoreM.on,#nqImgMenu.on,#nqPBM.on')) D.querySelectorAll('#nqMoreM.on,#nqImgMenu.on,#nqPBM.on').forEach(x => x.classList.remove('on')); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && D.querySelector('#nqMoreM.on,#nqImgMenu.on,#nqPBM.on')) { shut(); e.stopPropagation(); } }, true);
  addEventListener('blur', shut); let wid = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - wid) > 40) shut(); wid = innerWidth; }); try { if (parent !== window) parent.document.addEventListener('pointerdown', shut, true); } catch (e) {}

  /* 工具面板：開「⋯」時先收，兩塊才不會疊在一起；在紙上寫完第一筆也收（等放開才收，不打擾正在寫的那一筆） */
  const putAway = all => { const x = D.querySelector(all ? 'aside[class*="_sheet_"] button[aria-label="關閉"]' : 'aside[class*="_sheet_"]:is([aria-label^="筆"],[aria-label^="螢光筆"],[aria-label="橡皮擦"],[aria-label="形狀"],[aria-label^="套索"],[data-nq-pen]) button[aria-label="關閉"]'); if (x) x.click(); };
  D.addEventListener('pointerdown', e => { if (e.isTrusted && e.target.closest?.('#nqMore')) putAway(true); else if (e.isTrusted && e.isPrimary && e.target.tagName === 'CANVAS' && e.target.closest('main') && !e.target.closest('aside')) addEventListener('pointerup', () => setTimeout(() => putAway(), 0), { once: true, capture: true }); }, true);

  const f0 = window.__v5Fuse; window.__v5Fuse = g => { try { f0 && f0(Object.assign({}, g, { enter: false })); } catch (e) {} setTimeout(slow, 30); };
  function slow() { if (D.hidden || !innerWidth) return; layout(); pages(); desk(); follow(); first(); give(); toTxt(); stampGo(); { const m = D.querySelector('#nqImgMenu [data-a=edit]'), p = cur(); if (m && p) { const no = !((((p.paper || {}).template || {}).blocks || []).length || (p.images && p.images.length)); if (m.hidden !== no) { m.hidden = no; m.style.display = no ? 'none' : ''; } } } }
  /* 單獨打開筆記頁（沒有外框傳配色）：自己套白金／黑金，不然一半深一半淺，左下的字看不見 */
  if (parent === window && window.__ntGold && window.__v5Pal) { const m = matchMedia('(prefers-color-scheme:dark)'), go = () => { try { window.__v5Pal(window.__ntGold.pal({ id: 'system', dark: m.matches })); slow(); } catch (e) {} }; setTimeout(go, 0); m.addEventListener('change', go); }
  try { window.__hnqUI.subscribe && window.__hnqUI.subscribe(() => requestAnimationFrame(follow)); } catch (e) {}
  const mores = () => { const w = D.getElementById('nqWelcome'); if (!w) return; if (!w.classList.contains('on')) { if (w.classList.contains('lnAll')) w.classList.remove('lnAll'); return; }
    const c = w.querySelector('.wC'); if (w.dataset.sig !== 'note' || !c || c.querySelector('.lnMr')) return; const b = D.createElement('button'); b.type = 'button'; b.className = 'lnMr'; b.textContent = '更多'; b.onclick = e => { e.stopPropagation(); w.classList.add('lnAll'); }; c.append(b); };
  if (parent !== window) try { new MutationObserver(() => desk()).observe(parent.document.documentElement, { attributes: true, attributeFilter: ['data-lk'] }); } catch (e) {}
  setInterval(slow, 500); setInterval(() => { if (!D.hidden) { follow(); mores(); } }, 120); addEventListener('resize', () => setTimeout(slow, 40)); slow();
  window.__ntLineN = { slow, st: () => ({ navR, bx, two: H.classList.contains('lnR2'), key, desk: dk }) };
})();
