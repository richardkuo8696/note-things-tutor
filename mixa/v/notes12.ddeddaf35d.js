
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
  html{--lnS:var(--ntst,env(safe-area-inset-top,0px))}html.lnN{--lnH:calc(68px + var(--lnS));--lnT:calc(10px + var(--lnS));--lnI:var(--v5ink,#1b1b1b);--lnA:var(--v5g2,#e5533d);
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
  @media(min-width:900px){html.lnN:is([data-nh-10],zz.zz.zz) #nqToast#nqToast,html.lnN:is([data-nh-10],zz.zz.zz) ._toast_1aewd_1{left:78%!important}}
  /* 省效能狀態（nq-smooth）有一組藍灰底色優先權更高，深色時面板會偏藍、「問 Claude」那列淺色時偏藍白 → 一律用同一組白金／黑金 */
  html.gd.gd.gd.gd.nq-smooth :is(aside,section,form).glass:is(.solid,:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)){background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important}
  /* 頁面總覽的小鍵 */
  html.gd #nqPg#nqPg .sh{background:var(--gdPanO)!important;border:0!important;box-shadow:var(--gdPanS)!important}html.gd #nqPg#nqPg .tc .mo{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}html.gd #nqPg#nqPg :is(.seg,.sq,.hd .x){background:var(--gdF)!important;border-color:transparent!important}html.gd #nqPg#nqPg .seg button:is(.on,[aria-pressed=true],[aria-selected=true]){background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}   /* 原本深色時底是藍灰、小鍵是整顆白 */
  html.lnN #nqPg .seg button{min-height:40px;padding:0 18px;border-radius:20px;font-size:15px}html.lnN #nqPg .seg{border-radius:23px;padding:3px}html.lnN #nqPg .hd .x{width:44px;height:44px}html.lnN #nqPg .sq .ix{min-height:40px;padding-inline:16px;border-radius:20px}html.lnN #nqPg .tc .mo{width:32px;height:32px}html.lnN #nqPg .tc .mo::after{content:"";position:absolute;inset:-7px}
  /* 頁面總覽：離開底邊浮著、內距放寬；下面那條筆記列和圓鍵先讓開（以前被切掉一半）；每頁的「⋯」回到縮圖右下角 */
  html.lnN #nqPg .sh{bottom:14px;width:min(780px,calc(100vw - 28px));transform:translate(-50%,calc(100% + 40px))}html.lnN #nqPg.show .sh{transform:translate(-50%,0)}
  html.lnN #nqPg .hd{padding:18px 20px 10px}html.lnN #nqPg .hd b,html.lnN #nqPg .hd small,html.lnN #nqPg .hd .x,html.lnN #nqPg .seg{margin-top:0}html.lnN #nqPg .sq{height:50px;margin:0 20px 12px;padding:0 5px 0 16px;border-radius:25px}
  html.lnN #nqPg .gr{padding:6px 20px 22px;gap:16px}html.lnN #nqPg .tc{align-content:start}html.lnN #nqPg .tc .im{border-radius:14px}html.lnN #nqPg .tc .mo{position:absolute;top:auto;right:8px;bottom:33px}html.lnN #nqPg .tc .lb{font-size:13px;height:20px;opacity:.85}
  html.lnN:is([data-nh-11],#zz) #lnFst#lnFst{visibility:hidden!important}   /* 正在打字：空白頁中間那張「拿起筆」的圖讓開，不跟文字疊在一起 */
  html.lnN #nqTxEd#nqTxEd{border-radius:12px!important}
  /* 選到文字方塊：框和圓點往外讓一圈，不壓在字上 */
  html.lnN #nqImgBox.text .fr{inset:-12px -16px;border-radius:12px}html.lnN #nqImgBox.text .tx{left:16px;top:12px}html.lnN #nqImgBox.text .h[data-h$=w]{translate:-16px 0}html.lnN #nqImgBox.text .h[data-h$=e]{translate:16px 0}html.lnN #nqImgBox.text .h[data-h=nw]{translate:-16px -12px}html.lnN #nqImgBox.text .h[data-h=ne]{translate:16px -12px}html.lnN #nqImgBox.text .h[data-h=sw]{translate:-16px 12px}html.lnN #nqImgBox.text .h[data-h=se]{translate:16px 12px}html.lnN #nqImgBox.text.on~#nqImgBar{translate:0 -16px}
  /* 縮圖的「⋯」選單：跟其他選單同一個樣子，每項前面有圖示；「前往」收起來，點縮圖就會過去 */
  html.lnN #nqPg .menu{padding:8px;border-radius:24px;min-width:200px;background:var(--gdPan,var(--gp))!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--lnI);box-shadow:var(--gdPanS,var(--glS))}html.lnN #nqPg .menu [data-a=go]{display:none}
  html.lnN #nqPg .menu button{display:flex;align-items:center;gap:14px;height:46px;padding:0 16px;border-radius:16px;font-size:15px}html.lnN #nqPg .menu button:active,html.lnN #nqPg .menu button:hover{background:var(--gdF,var(--gc))}
  html.lnN #nqPg .menu button[data-a]:not([data-a^="to:"])::before{content:"";flex:none;width:20px;height:20px;background:var(--gdLn,var(--lnA));-webkit-mask:var(--i) center/contain no-repeat;mask:var(--i) center/contain no-repeat}html.lnN #nqPg .menu button.bad{color:#b4483a}html.lnN #nqPg .menu button.bad::before{background:currentColor}html.lnN.lnDk #nqPg .menu button.bad{color:#ef9184}
  html.lnN #nqPg .menu [data-a="dup"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Crect%20x=%228.5%22%20y=%228.5%22%20width=%2211%22%20height=%2211%22%20rx=%223%22/%3E%3Cpath%20d=%22M15%205.5A1.5%201.5%200%200%200%2013.500%204.500h-6a3%203%200%200%200-3%203v6A1.500%201.500%200%200%200%205.500%2015%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="bm"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M7%204.500h10a1%201%200%200%201%201%201v14l-6-4.200-6%204.200v-14a1%201%200%200%201%201-1z%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="ren"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M5%2019l1-4L16%205l3%203L9%2018z%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="mv"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M4%208a2%202%200%200%201%202-2h3l2%202h7a2%202%200%200%201%202%202v7a2%202%200%200%201-2%202H6a2%202%200%200%201-2-2z%22/%3E%3Cpath%20d=%22M9.500%2013.500h5M12.500%2011.200l2.300%202.300-2.300%202.300%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="img"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Crect%20x=%224%22%20y=%225%22%20width=%2216%22%20height=%2214%22%20rx=%223%22/%3E%3Ccircle%20cx=%229%22%20cy=%2210%22%20r=%221.500%22/%3E%3Cpath%20d=%22M5%2017l4.500-4%203%202.500%203-3L20%2016.500%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="hist"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M4.500%2012a7.500%207.500%200%201%200%202.300-5.400L4.500%209M4.500%204.500V9H9M12%208v4.300l3%201.700%22/%3E%3C/svg%3E")}html.lnN #nqPg .menu [data-a="del"]{--i:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23000%22%20stroke-width=%221.700%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22M5%207h14M9.500%207V4.500h5V7M7%207l.8%2012.500h8.400L17%207M10.500%2011v5M13.500%2011v5%22/%3E%3C/svg%3E")}
  html.lnN main>:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5){transition:translate .55s cubic-bezier(.28,.4,.1,1)}html.lnN:is([data-nh-12],#zz.zz) main>:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5):has(#lnMoN){translate:0 120px}html.lnN:is([data-nh-12],#zz.zz) #nqAI#nqAI{opacity:0!important;pointer-events:none!important}
  /* 套索、物件、框選截圖的操作列和手勢小卡：原本各是半透明灰、藍灰，壓在紙上變一塊灰 */
  html.gd main ._wrap_wqv0i_1>.glass.glass:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5):is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5),html.gd #nqImgBar#nqImgBar,html.gd #nqSnap#nqSnap .bar,html.gd #nqGest#nqGest .cd{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPanS)!important}
  html.gd #nqImgBar#nqImgBar{border-radius:24px;padding:5px}html.gd #nqImgBar#nqImgBar button{border-radius:19px;color:inherit}html.gd #nqSnap#nqSnap .bar{border-radius:26px}html.gd #nqSnap#nqSnap .bar button{border-radius:20px;color:inherit}html.gd #nqGest#nqGest .cd{border-radius:28px}html.gd #nqGest#nqGest .cd>button{border-radius:22px;min-height:44px}
  html.gd :is(#nqImgBar#nqImgBar,#nqSnap#nqSnap .bar) button.pri,html.gd #nqGest#nqGest .cd>button,html.gd #nqTxDone#nqTxDone{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  html.gd:is([data-nh-13],#zz.zz) main ._wrap_wqv0i_1>.glass:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5){opacity:0!important;pointer-events:none!important}   /* 一次只有一條操作列 */
  html.gd:not(.gdK) #nqImgBar#nqImgBar button.bad{color:#b5392c!important}
  html.gd #nqSnap#nqSnap .dim{background:rgba(58,46,24,.30)}html.gd #nqSnap#nqSnap .sel{box-shadow:0 0 0 200vmax rgba(58,46,24,.36);outline-color:#fffaf0}
  @media(min-width:900px){html.lnN:is([data-nh-4],#zz.zz) #nqToast#nqToast,html.lnN:is([data-nh-4],#zz.zz) ._toast_1aewd_1{left:78%!important}}
  html.gd #nqFind .bx.bx{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;box-shadow:var(--gdPanS)!important;border:0!important;color:var(--gdInk)!important}
  @media(max-width:899px) and (max-height:760px){html.lnN:is([data-nh-4],#zz.zz) #nqToast#nqToast,html.lnN:is([data-nh-4],#zz.zz) ._toast_1aewd_1{top:auto!important;bottom:84px!important}}   /* 並排矮的時候，操作列就在上面 */
  html.lnN.lnR2 ._toast_1aewd_1{top:calc(var(--safe-t,0px) + 134px)!important}html.lnN.lnR2 #nqFind#nqFind .bx.bx{margin-top:72px!important}   /* 直拿時上面有兩排：短訊息別蓋到工具列，搜尋別被左上的切換鍵蓋住 */
  html.gd ._key_nn30s_22.nq-none,html.gd ._key_nn30s_22._eq_nn30s_36{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  html.gd ._key_nn30s_22._num_nn30s_32{background:var(--gdP)!important;box-shadow:var(--gdPs)!important;color:var(--gdInk)!important}
  html.gd.gdK #lnSky{background:none}
  html.lnN.gd #nqAI{box-sizing:border-box!important;background:var(--gdMic)!important;color:var(--gdMicOn)!important;border:2px solid transparent!important;box-shadow:var(--gdMicS)!important}
  html.lnN.gd aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._preset_1471r_37,._brushBtn_1471r_129,:is(._preview_1471r_61,._preview_nn30s_14,._preview_rziz4_50)){background:var(--gc)!important;border-radius:14px!important}
  html.lnN.gd aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._preset_1471r_37,._brushBtn_1471r_129):is([aria-pressed=true],.nq-none,._active_f8zd9_15){background:var(--gdA)!important;box-shadow:var(--gdAs)!important;border-color:transparent!important}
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
  html.lnN.lnV aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-side]{top:76px!important;max-height:calc(100dvh - 92px)!important;width:min(404px,calc(100vw - 108px))!important;max-width:none!important}
  html.lnN.lnV aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-side=left]{left:80px!important;right:auto!important}html.lnN.lnV aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-side=right]{left:auto!important;right:88px!important}
  html.lnN ${TB}::before,html.lnN ${TB}::after{display:none!important}
  html.lnN ${TB} ._active_f8zd9_15{opacity:0!important;visibility:hidden}
  html.lnN ${TB} :is(._dot_a0upv_16,._dot_f8zd9_31){display:none!important}
  html.lnN ${TB} :is(._sep_a0upv_22,._sep_f8zd9_43){background:transparent!important}
  html.lnN ${TB} .ib{background:none!important;box-shadow:none!important;color:var(--lnI)!important;opacity:.66;transition:opacity .2s,scale .15s}
  html.lnN ${TB} .ib svg{transition:translate .55s cubic-bezier(.28,.4,.1,1)}
  html.lnN ${TB} .ib:hover,html.lnN ${TB} .ib[aria-pressed=true]{opacity:1}html.lnN ${TB} .ib:disabled{opacity:.24}
  html.lnN ${TB} .ib:has(.nqHlS){opacity:1}html.lnN ${TB} .ib:not([aria-pressed=true],:hover) .nqHlS~path{opacity:.66}   /* 沒選到時只有圖示變淡，顏色那條不變淡 */
  html.lnN ${TB} button._tool_f8zd9_13[aria-pressed=true] svg{translate:0 -4px}
  html.lnN ${TB}
  #lnBead{position:absolute;left:0;top:50%;width:46px;height:42px;margin:-21px 0 0 -23px;border-radius:17px;z-index:-1;pointer-events:none;background:var(--gb);box-shadow:inset 0 0 0 1px var(--gdFl,rgba(127,127,127,.2));transition:translate .55s cubic-bezier(.28,.4,.1,1),box-shadow .3s,opacity .2s}
  #lnBead svg{position:absolute;left:50%;bottom:4px;width:28px;height:10px;margin-left:-14px;overflow:visible;fill:none;stroke:var(--bc,#1b1b1b);stroke-linecap:round;stroke-linejoin:round}
  #lnBead .bk{display:none}   /* 細邊直接畫在線的下面：平板為了寫字快，濾鏡是關掉的 */
  @media(prefers-reduced-motion:reduce){#lnBead{transition:none}}
  /* 常用顏色 */
  html.lnN #nqSw{${GL};translate:0 2px;border-radius:24px!important;padding:9px 12px!important;gap:11px!important}
  html.lnN #nqSw .lab{display:none!important}
  html.lnN #nqSw .swEl{width:26px;height:26px;box-shadow:inset 0 0 0 1px rgba(127,127,127,.28)!important}
  html.lnN #nqSw .swEl.cur{transform:none;outline:2.5px solid var(--lnI);outline-offset:2.5px}
  /* 左下 */
  html.lnN ${PB}{${GL};border-radius:22px!important;padding-left:8px!important;padding-right:6px!important;left:max(var(--safe-l,0px),14px)!important;bottom:max(var(--safe-b,0px),14px)!important;transition:opacity .25s ease,translate .55s cubic-bezier(.28,.4,.1,1)}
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
  html.lnN main ._dock_l4mik_1:has(>form:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5)){left:var(--dkL,50%)!important;width:var(--dkW,360px)!important;min-width:0!important;bottom:var(--rB)!important}
  html.lnN main ._dock_l4mik_1>form:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5){height:48px!important;box-sizing:border-box!important;border-radius:24px!important;padding:3px!important}
  html.lnN:not(.lnBc) ${PB} ._title_a0upv_8>span{max-width:var(--bT,220px)!important;opacity:1!important}
  html.lnN.lnBc ${PB} ._title_a0upv_8>span{max-width:0!important;opacity:0;transition:max-width .55s cubic-bezier(.28,.4,.1,1),opacity .14s!important}
  html.lnN.lnBh.nq-ai ${PB}{opacity:0!important;pointer-events:none!important}   /* 很窄（並排的一半）：問 AI 開著時頁碼列先讓開，輸入列用整排 */
  html.lnN #nqWelcome .wH{display:none!important}html.lnN #nqWelcome#nqWelcome{padding:8px!important}html.lnN #nqWelcome .wC button{height:40px!important;border-radius:20px!important;padding:0 15px!important}   /* 只留選項，少蓋住一點紙 */
  html.lnN ${PB}::before,html.lnN ${PB}::after{display:none!important}
  html.lnN ${PB} .ib{color:var(--lnI)!important;opacity:.72;border-radius:14px!important}html.lnN ${PB} .ib:hover{opacity:1}
  html.lnN ${PB} :is(._sep_a0upv_22,._sep_f8zd9_43){display:none!important}
  html.lnN ${PB} :is(._count_a0upv_23,._count_wqv0i_7){cursor:pointer;padding:0 10px!important;line-height:40px!important;height:40px;box-sizing:content-box;font-size:15px!important;font-variant-numeric:tabular-nums}
  html.lnN ${PB} > :is([aria-label="符合寬度"],[aria-label="刪除這一頁"],[aria-label="頁面總覽"],[aria-label="匯出 PDF"]){display:none!important}
  html.lnN ${PB} :is(._count_a0upv_23,._count_wqv0i_7) i{opacity:1!important;color:color-mix(in srgb,var(--lnI) 66%,transparent)!important}html.lnN:not(.gd) ${PB} :is(._count_a0upv_23,._count_wqv0i_7),html.lnN:not(.gd) ${PB} :is(._count_a0upv_23,._count_wqv0i_7) i{color:color-mix(in srgb,var(--lnI) 80%,transparent)!important}
  #lnMoN{all:unset;box-sizing:border-box;width:40px;height:40px;display:grid;place-items:center;border-radius:14px;cursor:pointer;color:var(--lnI);opacity:.72;-webkit-tap-highlight-color:transparent}#lnMoN:hover{opacity:1}#lnMoN svg{transition:rotate .55s cubic-bezier(.28,.4,.1,1)}
  @media(max-width:430px){html.lnN main>:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5):has(>#lnMoN)>*{flex:none}html.lnN main>:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5):has(>#lnMoN)>._title_a0upv_8{flex:0 1 auto!important;min-width:0!important}html.lnN main>:is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5)>#lnMoN{width:40px}}   /* 窄分割：筆記名縮短，「更多」不可以被切掉 */
  #lnMoN:focus-visible{outline:2px solid var(--lnA);outline-offset:-2px}
  html.lnN #nqAI{background:#1b1b1d!important;color:#fff!important;border:1px solid rgba(255,255,255,.2)!important;box-shadow:0 10px 24px -14px rgba(0,0,0,.5)!important;transition:opacity .25s ease,scale .2s!important}html.lnN #nqAI svg{color:inherit!important;stroke:currentColor!important}
  html.lnN:not(.gd) #nqAI{background:var(--v5g2)!important;color:var(--v5on)!important}   /* 紙本、深夜藍、黑板、自訂：跟著那個風格的強調色，不要一顆黑的 */
  /* 送出第一句：建議卡原地讓給對話，以前會先被頂上去再縮掉 */
  html.lnN ._dock_l4mik_1:has(>._thread_l4mik_27) #nqWelcome{display:none!important}
  html.lnN ._dock_l4mik_1>._thread_l4mik_27{transform-origin:50% 100%!important}
  /* 「有什麼想問的」卡片從對話列後面升上來，不是從一個點放大（.06：筆記頁會把接近 0 的透明度改成縮放） */
  html.lnN #nqWelcome#nqWelcome{scale:1!important;transform:none!important;opacity:.06;translate:0 26px;transition:opacity .14s ease,translate .28s cubic-bezier(.28,.4,.1,1)!important}html.lnN #nqWelcome#nqWelcome.on{opacity:1;translate:0 0}
  /* 對話列開著時，圓鍵的星星轉成叉叉：一看就知道再按一下會收起來 */
  html.lnN #nqAI svg{transition:scale .55s cubic-bezier(.28,.4,.1,1),rotate .55s cubic-bezier(.28,.4,.1,1)}html.lnN #nqAI[aria-pressed="true"] svg{scale:0;rotate:90deg}
  html.lnN #nqAI::after{content:"";position:absolute;inset:0;margin:auto;width:18px;height:18px;border-radius:2px;background:linear-gradient(currentColor 0 0) center/18px 2.4px no-repeat,linear-gradient(currentColor 0 0) center/2.4px 18px no-repeat;rotate:-45deg;scale:0;transition:scale .55s cubic-bezier(.28,.4,.1,1),rotate .55s cubic-bezier(.28,.4,.1,1);pointer-events:none}html.lnN #nqAI[aria-pressed="true"]::after{scale:1;rotate:45deg}
  /* 滑桿：細線加一顆小圓鈕；數字用同一種字體，不用打字機字 */
  html.lnN{--mono:Inter,"Noto Sans TC",system-ui,sans-serif}html.lnN ._slider_rziz4_2 input::-webkit-slider-runnable-track{height:3px!important}html.lnN ._slider_rziz4_2 input::-webkit-slider-thumb{width:20px;height:20px;margin-top:-8.5px!important;box-shadow:0 0 0 1px rgba(40,30,12,.16),0 1px 3px rgba(20,16,8,.18)}
  /* 捲動條 */
  html.lnN #nqBar{top:calc(var(--lnH) + 20px)!important}
  /* 一條線加一個握把，頁碼在握把旁邊（12/27 起沒有一頁一個圓點）。滑桿不接觸控，誰能拖由 page-slide.js 判斷，紙邊才寫得到字 */
  html.lnN #nqBar#nqBar{pointer-events:none!important}
  html.lnN #nqBar #nqTrack{display:block;opacity:.2!important;width:2px!important;right:11px!important;background:var(--lnP,#1b1b1b)!important;transition:none}
  html.lnN #nqBar #nqThumb{width:6px!important;right:9px!important;border-radius:6px!important;background:var(--lnA,#b07d23)!important;box-shadow:none!important;opacity:1!important;transition:width .28s cubic-bezier(.28,.4,.1,1),right .28s cubic-bezier(.28,.4,.1,1)!important}html.lnN #nqBar #nqThumb::after{display:none}
  html.lnN #nqBar.drag #nqThumb{width:12px!important;right:6px!important}
  html.lnN #nqBar #nqTip{right:14px;opacity:1;transform:translateY(-50%);transform-origin:right center;padding:5px 7px!important;border:0!important;border-radius:11px!important;font:600 12px/1 var(--mono)!important;font-variant-numeric:tabular-nums!important;color:var(--lnP,#1b1b1b)!important;background:color-mix(in srgb,var(--lnF,#fcfaf5) 86%,transparent)!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;transition:transform .28s cubic-bezier(.28,.4,.1,1)!important}
  html.lnN #nqBar #nqTip i{display:none;font-style:normal;font-weight:500;opacity:.7}html.lnN #nqBar.drag #nqTip i{display:inline}
  html.lnN #nqBar.drag #nqTip{transform:translate(-44px,-50%) scale(1.5);color:var(--lnF,#fcfaf5)!important;background:var(--lnP,#1b1b1b)!important}   /* 拖的時候放大、往裡讓開，不被手指蓋住 */
  /* 工具列放右邊時，滑桿換到左邊，頁碼在它右側；兩個疊在一起手指會按錯 */
  html.lnN.lnPL #nqBar#nqBar{left:0;right:auto;top:84px!important}html.lnN.lnPL #nqBar #nqTrack{left:11px;right:auto!important}html.lnN.lnPL #nqBar #nqThumb{left:9px;right:auto!important;transition:width .28s cubic-bezier(.28,.4,.1,1),left .28s cubic-bezier(.28,.4,.1,1)!important}html.lnN.lnPL #nqBar.drag #nqThumb{left:6px;right:auto!important}
  html.lnN.lnPL #nqBar #nqTip{left:14px;right:auto;transform-origin:left center}html.lnN.lnPL #nqBar.drag #nqTip{transform:translate(44px,-50%) scale(1.5)}
  /* 面板、選單、對話框 */
  html.lnN,html.lnN body{--acc:var(--lnA)!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11),html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM,#nqWelcome),html.lnN main form.glass.solid{${GL};background:var(--gp)!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11){border-radius:26px!important}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)::before,html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)::after,html.lnN main form.glass.solid::before,html.lnN main form.glass.solid::after{display:none!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11):not([data-side=left]):not([data-side=right]){top:calc(var(--lnH) + 8px)!important;max-height:calc(100dvh - var(--lnH) - 22px)!important}
  html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM,#nqWelcome){border-radius:22px!important}
  html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM):is(#nqMoreM,#nqImgMenu,#nqPBM):not(.on){transform:none;transition:opacity .16s ease,translate .28s cubic-bezier(.28,.4,.1,1),scale .28s cubic-bezier(.28,.4,.1,1),visibility 0s .2s!important}   /* 收起：邊縮邊淡，不要彈簧先跳一格 */
  html.lnN main form.glass.solid{border-radius:26px!important}
  /* 筆的面板：暖色、不透到紙上的格線；常用的筆一次全看得到（原本橫著捲，第四枝被切掉）；顏色排成一排 */
  html.lnN.gd aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11){background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;box-shadow:var(--gdPanS)!important}
  html.lnN section._thread_l4mik_27 :is(._error_l4mik_58,._error_nn30s_18,._error_r2n8g_29){display:flex!important;align-items:center;justify-content:space-between;gap:14px;background:var(--gdF)!important;color:var(--gdInk)!important;border-radius:18px!important;padding:10px 10px 10px 16px!important;min-height:44px;font-size:15px!important;line-height:1.5!important}
  html.lnN .lnRe{all:unset;box-sizing:border-box;flex:none;height:44px;padding:0 20px;border-radius:22px;background:var(--gdM);box-shadow:var(--gdMs);color:var(--gdOn);font-size:15px;font-weight:600;display:grid;place-items:center;cursor:pointer;transition:scale .16s}
  html.lnN #ntTell#ntTell{top:calc(var(--lnH,64px) + 12px)}   /* 連線提示放工具列下面，不蓋住工具 */
  /* 筆、螢光筆、橡皮擦的面板開在按的那顆鍵正下方，「⋯」裡選的接在選單那一側，不用把手移到畫面中間（--lnAx 在 axis()） */
  html.lnN.lnAx aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11):not([data-side=left]):not([data-side=right]){left:var(--lnAx)!important;right:auto!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11):not([data-side=left]):not([data-side=right]){transform-origin:0 0!important}   /* 面板用 translate(-50%) 置中，原點要寫 0 才會收回上緣正中（按鍵下方）；以前往右下角歪著縮 */
  html.lnN.lnAxR:is([data-nh-14],zz.zz.zz) #nqAI#nqAI{opacity:0!important;pointer-events:none!important}   /* 長面板會碰到右下角的圓鍵：開著時先讓開 */
  @media(min-width:900px){html.lnN.lnAxR:is([data-nh-14],zz.zz.zz) #nqToast#nqToast#nqToast,html.lnN.lnAxR:is([data-nh-14],zz.zz.zz) ._toast_1aewd_1._toast_1aewd_1{left:30%!important}}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen]:not([data-side=left]):not([data-side=right]){width:min(404px,calc(100vw - 24px))!important;max-width:none!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) h2{font-size:17px!important;font-weight:600!important}
  html.lnN ${PB}>button{font-size:15px}
  /* 筆面板的節奏：段落之間 14、標題到內容 8；預覽自己一段，下緣留白才到分隔線 */
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen] ._section_rziz4_67{padding:14px 0!important}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen] ._section_rziz4_67:first-child{padding-top:0!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen] ._section_rziz4_67>header{margin:0!important;height:20px;min-height:0!important;padding:0!important}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._section_rziz4_67 h3{font-weight:600!important;line-height:20px!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen] :is(._preview_1471r_61,._preview_nn30s_14,._preview_rziz4_50){margin:0 0 14px!important;flex:none!important;height:36px!important}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen] label._slider_rziz4_2{padding-top:0!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._sliderHead_rziz4_3{align-items:baseline!important;line-height:20px!important}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._sliderHead_rziz4_3>b{font-size:13px!important;font-weight:500!important;line-height:20px!important;font-variant-numeric:tabular-nums}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._presets_1471r_37{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:8px!important;overflow:visible!important;margin:0!important;padding:0!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._presets_1471r_37>button{width:auto!important;min-width:0!important;height:52px!important;padding:6px!important;display:grid!important;place-items:center!important;align-content:center!important;gap:2px!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._presets_1471r_37>button span{font-size:12px!important;white-space:nowrap;padding:0!important;text-align:center}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._presets_1471r_37>button canvas{width:78px!important;max-width:100%;height:24px!important}
  html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen] ._swatches_rziz4_39{display:grid!important;grid-template-columns:repeat(9,minmax(0,1fr))!important;gap:7px!important}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)[data-nq-pen] :is(._swatch_rziz4_39,._swatch_wqv0i_25){width:auto!important;height:auto!important;aspect-ratio:1}
  html.lnN.lnDk aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._swatch_rziz4_39,._swatch_wqv0i_25){outline:1px solid rgba(255,240,210,.28);outline-offset:0}   /* 深色面板上看得到黑色那顆 */
  html.lnN:is([data-nh-10],zz.zz.zz) #nqSw#nqSw{opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 面板開著就有顏色可選，外面那排小色點收起來 */
  html.lnN.gd :is(#nqMoreM,#nqImgMenu,#nqPBM){background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;box-shadow:var(--gdPanS)!important;padding:8px!important}
  html.lnN :is(#nqMoreM,#nqImgMenu) button{min-height:46px!important;border-radius:16px!important;font-size:15px!important;color:var(--lnI)!important}html.lnN.gd :is(#nqMoreM,#nqImgMenu) button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}html.lnN.gd :is(#nqMoreM,#nqImgMenu) button:active{background:var(--gdF)!important}
  /* 左下「更多」：直的選單，圖示加名稱（原本是五個沒有字的圖示） */
  #lnPgM{position:fixed;z-index:40;min-width:210px;padding:8px;border-radius:24px;background:var(--gdPan,var(--gp));-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--lnI);box-shadow:var(--gdPanS,var(--glS));opacity:0;visibility:hidden;translate:0 8px;scale:.96;transform-origin:20% 100%;transition:opacity .2s,translate .55s cubic-bezier(.28,.4,.1,1),scale .55s cubic-bezier(.28,.4,.1,1),visibility 0s .25s}
  html.lnO #lnPgM{opacity:1;visibility:visible;translate:0 0;scale:1;transition-delay:0s}
  #lnPgM button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:14px;width:100%;height:48px;padding:0 16px;border-radius:16px;font-size:15px;cursor:pointer;-webkit-tap-highlight-color:transparent}#lnPgM button:active,#lnPgM button:hover{background:var(--gdF,var(--gc))}#lnPgM button:focus-visible{outline:2px solid var(--lnA);outline-offset:-2px}#lnPgM svg{width:20px;height:20px;color:var(--gdLn,var(--lnA))}
  #lnPgM button.del{color:#b4483a}#lnPgM button.del svg{color:inherit}html.lnDk #lnPgM button.del{color:#ef9184}#lnPgM hr{border:0;height:1px;margin:6px 14px;background:var(--gdFl,var(--glE))}
  /* 用形狀的時候，工具列要看得出來（平常收在「更多」裡） */
  html.lnN ${TB} button._tool_f8zd9_13[aria-label="形狀"][aria-label]{display:grid!important;position:relative!important;width:0!important;min-width:0!important;padding:0!important;margin:0!important;opacity:0!important;overflow:hidden;visibility:hidden;pointer-events:none;transition:width .55s cubic-bezier(.28,.4,.1,1),min-width .55s cubic-bezier(.28,.4,.1,1),opacity .2s!important}
  html.lnN:not(.lnShp) ${TV}${AN} button._tool_f8zd9_13[aria-label="形狀"][aria-label]{height:0!important;min-height:0!important}
  html.lnN.lnShp ${TB} button._tool_f8zd9_13[aria-label="形狀"][aria-label]{width:44px!important;min-width:44px!important;opacity:1!important;visibility:visible;pointer-events:auto}
  @media(max-width:600px){html.lnN.lnShp ${TB} button._tool_f8zd9_13[aria-label="形狀"][aria-label]{width:32px!important;min-width:32px!important}html.lnN.lnShp ${TB} :is(._sep_a0upv_22,._sep_f8zd9_43){margin-left:0!important;margin-right:0!important}html.lnN.lnShp ${TB}>button:not(._tool_f8zd9_13){width:29px!important;min-width:29px!important}}   /* 分割畫面：多一顆形狀時「更多」會被推到畫面外 */
  /* 其他面板、對話框：同一種珍珠白／黑金；分段鍵、主要按鍵、圖示也同一套 */
  html.lnN.gd :is(section.glass.solid,:is(._box_1v79y_9,._box_1yi4o_6).glass,.nq-none.glass){background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}
  html.lnN.gd :is(section.glass.solid,:is(._box_1v79y_9,._box_1yi4o_6).glass,.nq-none.glass)::before,html.lnN.gd :is(section.glass.solid,:is(._box_1v79y_9,._box_1yi4o_6).glass,.nq-none.glass)::after{display:none!important}
  html.lnN.gd ._seg_rziz4_20{background:var(--gdF)!important;border-radius:18px!important}html.lnN.gd ._seg_rziz4_20>:is(._thumb_1ryp0_55,._thumb_rziz4_30){background:var(--gdP)!important;border-radius:15px!important;box-shadow:var(--gdPs)!important}
  html.lnN.gd :is(:is(._primary_1ryp0_46,._primary_1v79y_45,._primary_1yi4o_31,._primary_r2n8g_73),._go_1ryp0_37,._send_l4mik_20,._badge_1v79y_17,#nqGest .ok){background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important;border:0!important}
  html.lnN.gd.gdK section._thread_l4mik_27 p:not([class]):not(._answer_l4mik_40 p){color:var(--gdOn)!important}html.lnN.gd ._toast_1aewd_1{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk)!important;box-shadow:var(--gdPanS)!important;border:0!important}
  html.lnN.gd :is(._btn_1v79y_35,._btn_1yi4o_26){border-radius:22px!important;height:44px!important}html.lnN.gd ._go_1ryp0_37{height:40px!important;padding:0 16px!important;border-radius:20px!important}
  html.lnN.gd ._countdown_1ryp0_4{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}html.lnN.gd ._countdown_1ryp0_4 *{color:inherit!important}
  html.lnN.gd :is(._action_1ryp0_29,._barRow_1471r_173,._answer_l4mik_40,._mini_l4mik_52){background:var(--gdF)!important;border-color:var(--gdFl)!important}html.lnN.gd :is(._action_1ryp0_29,._barRow_1471r_173){border-radius:18px!important}
  html.lnN.gd aside .nqpBtn{background:var(--gdF)!important;color:var(--gdInk)!important;border-radius:18px!important}
  html.lnN:not(.gd) aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11){--sub:color-mix(in srgb,var(--ink) 72%,var(--lnSq))!important}   /* 自訂顏色：小字原本不到 4.5 比 1 */
  /* 黑板、紙本、深夜藍：重點色直接當字色太淡（紙本只有 2.7 比 1），混一點墨色；選中的格子原本是固定的灰，改成跟著底色 */
  html.lnN:not(.gdK) aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._preset_1471r_37,._brushBtn_1471r_129,._tile_1471r_87,._tool_f8zd9_13):is([aria-pressed=true],[aria-checked=true],.nq-none,._active_f8zd9_15),html.lnN:not(.gdK) aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._key_nn30s_22._op_nn30s_34{color:color-mix(in srgb,var(--acc) 38%,var(--ink))!important}html.lnN:not(.gdK) aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._preset_1471r_37,._brushBtn_1471r_129,._tile_1471r_87):is([aria-pressed=true],[aria-checked=true],.nq-none,._active_f8zd9_15)>span{color:inherit!important}
  html.lnN:not(.gd) aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._seg_rziz4_20 button:not([aria-pressed=true]):not([aria-checked=true]):not([aria-selected=true]),html.lnN:not(.gd) aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._key_nn30s_22._key_nn30s_22:not(._op_nn30s_34):not(._eq_nn30s_36):not(._fn_nn30s_35){color:color-mix(in srgb,var(--ink) 82%,transparent)!important}
  html.lnN.lnDk:not(.gd) aside ._seg_rziz4_20>:is(._thumb_1ryp0_55,._thumb_rziz4_30){background:color-mix(in srgb,var(--ink) 20%,var(--lnSq))!important}html.lnN:not(.gd) aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._key_nn30s_22._eq_nn30s_36{color:#1d1810!important}html.lnN aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._key_nn30s_22._fn_nn30s_35{color:color-mix(in srgb,#ff3b30 55%,var(--ink))!important}
  /* 設定的搜尋框捲動時停在上面：底下墊不透明的底，字才不會從框裡透出來 */
  html.lnN{--lnSq:var(--nqSurf,#fdfbf7)}html.lnN.gd{--lnSq:#fdfcfb}html.lnN.gd.gdK{--lnSq:#1c1c1d}
  html.lnN aside #nqSetQ{border-radius:20px!important;background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  html.lnN aside #nqSetQ::before{content:"";position:absolute;z-index:-2;inset:-14px -20px -6px;background:linear-gradient(var(--lnSq) 82%,transparent)}html.lnN aside #nqSetQ::after{content:"";position:absolute;z-index:-1;inset:0;border-radius:20px;background:var(--gdF,rgba(127,127,127,.12))}
  html.lnN aside[aria-label="橡皮擦"] :is(._row_1471r_67,._row_nn30s_41,._row_r2n8g_53)>label:only-of-type{flex:1!important;max-width:none!important;width:100%!important}
  html.lnN aside[aria-label="印章"] p:is(._empty_1471r_193,._empty_1m6kt_193,._empty_1ryp0_43,._empty_nn30s_78){font-size:0!important;padding:18px 20px 24px!important;opacity:1!important}html.lnN aside[aria-label="印章"] p:is(._empty_1471r_193,._empty_1m6kt_193,._empty_1ryp0_43,._empty_nn30s_78)::after{content:"用套索圈起常用的圖或公式，按「存成印章」，之後就能從這裡蓋到任何一頁。";font-size:15px;line-height:1.7;opacity:.75}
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
  #lnGive{all:unset;box-sizing:border-box;position:fixed;z-index:40;right:18px;bottom:calc(max(var(--safe-b,0px),18px) + 58px);height:46px;padding:0 18px 0 14px;border-radius:23px;display:flex;align-items:center;gap:8px;font:600 15px/1 "Noto Sans TC","PingFang TC",system-ui,sans-serif;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;background:var(--gdP,var(--v5g1,#fff));color:var(--gdInk,var(--v5on,#222));box-shadow:var(--gdPs,0 6px 18px rgba(0,0,0,.16));opacity:0;translate:0 10px;scale:.96;pointer-events:none;visibility:hidden;transition:opacity .28s ease,translate .55s cubic-bezier(.28,.4,.1,1),scale .2s,visibility 0s .3s}
  #lnGive.on{opacity:1;translate:none;scale:1;pointer-events:auto;visibility:visible;transition-delay:0s}#lnGive svg{width:19px;height:19px;color:var(--gdLn,currentColor)}#lnGive:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:3px}html.lnLH #lnGive{right:auto;left:18px}html.lnW #lnGive{opacity:0!important;pointer-events:none!important}
  @media(prefers-reduced-motion:reduce){#lnGive{transition:none}}
  html.gd #nqRuler#nqRuler{background:linear-gradient(180deg,#fffdf7e0,#f1e6cfe0)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-radius:4px 4px 14px 14px;color:#4a3d22;box-shadow:0 10px 26px rgba(70,50,10,.2),inset 0 0 0 1px rgba(168,124,40,.34)}html.gd #nqRuler .edge{background:linear-gradient(90deg,#b07f28,#e2c27a,#b07f28)}html.gd #nqRuler :is(.rot,.x){background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}
  .lnStp{all:unset;box-sizing:border-box;display:block;margin:4px auto 14px;height:46px;padding:0 22px;border-radius:23px;font:600 15px/46px "Noto Sans TC","PingFang TC",system-ui,sans-serif;cursor:pointer;background:var(--gdM,#222);color:var(--gdOn,#fff);box-shadow:var(--gdMs,none)}.lnStp:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:3px}
  [role=toolbar][aria-label^="已選取"]{max-width:calc(100vw - 16px);overflow-x:auto;scrollbar-width:none;height:64px!important;border-radius:22px!important;padding:0 8px!important;box-sizing:border-box}[role=toolbar][aria-label^="已選取"] button{flex:none;width:54px!important;height:56px!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:14px!important}[role=toolbar][aria-label^="已選取"] button::after{content:attr(data-s);position:static!important;font:500 12px/1 "Noto Sans TC","PingFang TC",system-ui,sans-serif;opacity:.86}
  [data-lnt]{font-size:0!important}[data-lnt]::after{content:attr(data-lnt);font-size:15px}
  #lnFst{position:fixed;z-index:1;left:50%;top:46%;translate:-50% -50%;display:grid;justify-items:center;gap:6px;color:#2b2720;text-align:center;pointer-events:none;opacity:.06;visibility:hidden;transition:opacity .35s ease,visibility 0s .35s;font:600 22px/1.5 "Noto Sans TC","PingFang TC",system-ui,sans-serif}#lnFst.on{opacity:1;visibility:visible;transition-delay:0s}/* .06：0.05 以下會被筆記的動態一致化換成縮到一個點，字會被捏成一團 */#lnFst.dk{color:#f3eee4}
  #lnFst svg{width:min(260px,52vw);fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;margin-bottom:12px}#lnFst path{stroke-dasharray:1 1.2;stroke-dashoffset:1.1;transition:stroke-dashoffset 0s .4s}#lnFst path:last-child{stroke:#b07f28}
  #lnFst.on path{stroke-dashoffset:0;transition:none;animation:lnFs .5s .3s ease-in-out backwards}#lnFst.on path:nth-child(2){animation-delay:.9s}#lnFst.on path:nth-child(3){animation-duration:1.3s;animation-delay:1.6s}/* 收起時線和字一起淡掉，不是線先瞬間不見 */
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
    const p = pbar(); if (!p) return; const t = p.querySelector('._title_a0upv_8>span'), ai = H.classList.contains('nq-ai'), k0 = [innerWidth, ai, p.childElementCount, t && t.textContent, (p.querySelector(':is(._count_a0upv_23,._count_wqv0i_7)') || {}).textContent, H.classList.contains('lnLH')].join(); if (k0 === rk) return; rk = k0;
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
    const b = NAME[U.tool] && n.querySelector('button._tool_f8zd9_13[aria-label="' + NAME[U.tool] + '"]'); if (!b) { bead.style.opacity = 0; key = ''; bx = null; return; }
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
  addEventListener('click', e => { const c = e.target.closest && e.target.closest(PB + ' :is(._count_a0upv_23,._count_wqv0i_7)'); if (c) try { window.__nqPages(); } catch (x) {} });
  /* 從「更多」選形狀：第一下只換工具、看不出變化，順便把形狀面板打開，才挑得到直線、箭頭、圓形 */
  addEventListener('click', e => { if (e.target.closest && e.target.closest('#nqMoreM [data-l="形狀"]')) setTimeout(() => { try { const U = window.__hnqUI.get(), b = bar() && bar().querySelector('button[aria-label="形狀"]'); if (b && U.tool === 'shape' && !U.panel) b.click(); } catch (x) {} }, 120); }, true);
  /* 工具列在左右側時，「更多工具」開在它旁邊（原本往下開，會超出畫面） */
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('#nqMore'), n = bar(); if (!b || !n || !n.matches(TV)) return; requestAnimationFrame(() => { const m = D.getElementById('nqMoreM'); if (!m || !m.classList.contains('on')) return; const q = n.getBoundingClientRect(), r = b.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight; m.style.left = (n.dataset.side === 'left' ? q.right + 10 : q.left - w - 10) + 'px'; m.style.top = clamp(r.bottom - h, 12, innerHeight - h - 12) + 'px'; }); }, true);
  function pages() { const p = pbar(); if (p && mo.parentElement !== p) p.appendChild(mo); const c = p && p.querySelector(':is(._count_a0upv_23,._count_wqv0i_7)'); if (c && !c.title) { c.title = '頁面總覽'; } }

  /* ---------- 桌面顏色＝整個 App 的底色；線在紙上時用看得清楚的顏色 ---------- */
  let dk = '', dkE = null;
  function desk() { const e = ed(); let c = bg(); if (!sky.isConnected) { const m = D.querySelector('main'); m && m.prepend(sky); } if (!edg.isConnected) { const m = D.querySelector('main'); m && m.prepend(edg); } try { const q = parent.document.documentElement.classList; ['gd', 'gdK'].forEach(k => H.classList.toggle(k, q.contains(k))); const k = parent.document.documentElement.dataset.lk || ''; if ((H.dataset.lk || '') !== k) { if (k) H.dataset.lk = k; else delete H.dataset.lk; } } catch (x) {} H.classList.toggle('lnDk', lum(c) < 110); if (!e) return; try { const a = H.dataset.lk && window.__ntLooks ? window.__ntLooks.LK[H.dataset.lk].ln : parent.document.documentElement.style.getPropertyValue('--lnA'); if (a) H.style.setProperty('--lnA', a); } catch (x) {} window.__ntPage && window.__ntPage.sync(e); const c0 = c; c = back(e) ? 'transparent' : c; if ((c === 'transparent' || /^#[0-9a-f]{6}$/i.test(c)) && (e !== dkE || c !== dk || e.desk !== c)) { dkE = e; dk = c; try { e.setDesk(c); } catch (x) {} skin(e); H.style.setProperty('--desk', c0, 'important'); if (e.fitted !== false) try { e.cameraChanged(); } catch (x) {}   /* 只重畫，不動視角 */  }
    let p = '#fcfaf5'; try { p = window.__hnqUI && window.__ntPage.ink(e.doc.pages[e.pageIndex]) || p; } catch (x) {} let q = c0; try { const z = e.r.slots[e.pageIndex]; if (z && e.cam.x + (z.x + z.w) * e.cam.scale > e.r.size.w - 14) q = p; } catch (x) {} p = q; window.__ntVar('--lnF', p,'#nqTip'); const l = lum(p); window.__ntVar('--lnP', l > 110 ? '#1b1b1b' : '#f0eee9','#nqTrack,#nqTip'); }

  /* ---------- 第一次打開：空白紙上的一句話 ---------- */
  const fst = el('div', 'lnFst', '<svg viewBox="0 0 220 112" aria-hidden="true"><path pathLength="1" d="M12 92C70 90 140 93 210 91"/><path pathLength="1" d="M26 106C25 72 27 40 25 8"/><path pathLength="1" d="M26 90C66 88 78 26 114 25S158 72 204 78"/></svg>拿起筆，直接寫'); let fd = false; try { fd = localStorage.getItem('nt_np_wrote') === '1'; } catch (e) {}
  const fstEnd = () => { fd = true; try { localStorage.setItem('nt_np_wrote', '1'); } catch (e) {} fst.classList.remove('on'); setTimeout(() => fst.remove(), 500); };
  let saw = false; function first() {
    if (fd) { const e = ed(), P = e && e.doc && e.doc.pages; if (!saw && P && P.some(p => p.strokes.length)) { saw = true; fstEnd(); } return; } const e = ed(), P = e && e.doc && e.doc.pages; if (!P || !P.length) return; if (P.length > 1 || P[0].strokes.length || P[0].background || (P[0].images && P[0].images.length) || (P[0].paper && ((P[0].paper.template && P[0].paper.template.blocks || []).length || P[0].paper.pdf || P[0].paper.image))) return fstEnd();
    const busy = [...D.querySelectorAll('#ntFiles,#nqOnb,#nqWelcome.on,#nqFind.on,#nqMoreM,#nqRuler,#nqProt,main > aside,section._thread_l4mik_27,[role=dialog]')].some(x => x.id !== 'nqSnap' && x.offsetWidth && (!x.checkVisibility || x.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) || H.classList.contains('lnO') || innerHeight < 420; if (!fst.isConnected) sky.after(fst);   /* 放在紙的正上方、所有面板下面 */ fst.classList.toggle('dk', lum(window.__ntPage ? window.__ntPage.ink(P[0]) : '#ffffff') < 110); fst.classList.toggle('on', !busy && innerWidth > 0);
  }
  addEventListener('pointerdown', () => { fd = true; fst.classList.remove('on'); }, true);   /* 碰任何地方就退開，這次不再回來（還沒寫過字的話，下次打開再出現） */

  /* ---------- 並排上課：把這一頁交給正在上課的老師 ----------
     以前右邊寫完只能問筆記自己的 AI，左邊正在上課的老師看不到（他問你一題，你在筆記上算完，沒辦法給他看）。
     圖走核心的正式入口 __v15.showImg（大腦和畫圖都看得到），再用 __qsend 說一句話。核心沒有這個入口就不出現這顆鍵。 */
  const gv = el('button', 'lnGive', '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H5M11 6l-6 6 6 6"/></svg><span>給老師看</span>'); gv.type = 'button'; const sent = new WeakMap(); let gB = false;
  const cls = () => { try { const f = parent !== window && parent.document.getElementById('fT'), c = f && getComputedStyle(f), w = f && f.contentWindow, L = w && w.__triLive; return f.offsetWidth > 80 && c.visibility !== 'hidden' && c.display !== 'none' && !w.document.hidden && L && L.readyState === 1 && w.__qsend && w.__v15 && w.__v15.showImg ? w : null; } catch (e) { return null; } };
  const cur = () => { const e = ed(), P = e && e.doc && e.doc.pages; return P && P[e.pageIndex || 0]; };
  function give() { const p = cur(), n = p && p.strokes.length, ai = [...D.querySelectorAll('section._thread_l4mik_27,#ntFiles,[role=dialog]')].some(x => x.offsetWidth && (!x.checkVisibility || x.checkVisibility({ opacityProperty: true, visibilityProperty: true }))); const on = gB || !!(n && sent.get(p) !== n && !H.classList.contains('lnW') && !ai && innerWidth > 200 && cls()); if (on && !gv.isConnected) { D.body.append(gv); gv.offsetWidth; } if (on) try { const q = k => parent.document.getElementById(k).getBoundingClientRect(), T = q('fT'), N = q('fN'); gv.firstChild.style.rotate = T.bottom <= N.top + 9 ? '90deg' : T.left > N.left ? '180deg' : ''; } catch (x) {} /* 箭頭指向老師那一邊 */ gv.classList.toggle('on', on); gv.tabIndex = on ? 0 : -1; }
  gv.onclick = async () => { if (gB) return; const p = cur(), w = cls(); if (!p || !w) return; gB = true; const n = p.strokes.length, t = gv.lastChild; try { const u = await window.__hnqPageImg(p, 1200, 'image/jpeg', .85), d = u && (typeof u === 'string' ? u : u.toDataURL ? u.toDataURL('image/jpeg', .85) : await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(u); })); if (!d || !cls()) throw 0;
      w.__v15.showImg(d.slice(d.indexOf(',') + 1)); w.__qsend('我把筆記這一頁給你看，幫我看我寫的對不對，哪裡要改。'); sent.set(p, n); t.textContent = '老師在看'; } catch (e) { t.textContent = '沒傳成功，再按一次'; }
    setTimeout(() => { gB = false; give(); setTimeout(() => { t.textContent = '給老師看'; }, 400); }, 1500); };

  /* 手寫轉文字：對話裡不秀那一大串指令，轉好的字可以一下放回紙上（以前只能複製，再自己開文字方塊貼上） */
  const HWT = '請把圖中的手寫內容逐字轉成打字文字';
  /* 一送出就換，不等下一次巡視（以前那串指令會先露出一秒多） */
  { const go = () => { const f = window.__hnqAskSnip; if (!f || f.lnT) return !!f; const w = window.__hnqAskSnip = function (b, t) { if (String(t || '').startsWith(HWT)) { const t0 = performance.now(), k = () => { toTxt(); if (performance.now() - t0 < 2500) requestAnimationFrame(k); }; k(); } return f.apply(this, arguments); }; w.lnT = 1; return true; }; const iv = setInterval(() => { if (go()) clearInterval(iv); }, 500); }
  function toTxt() { let T; try { T = window.__hnqAsk.get(); } catch (e) { return; } if (!T || !T.turns || !T.turns.some(t => t.role === 'user' && t.text.startsWith(HWT))) return;
    const w = D.createTreeWalker(D.querySelector('section._thread_l4mik_27') || D.createElement('i'), 4); let x; const hit = []; while ((x = w.nextNode())) if (x.data.startsWith(HWT)) hit.push(x.parentElement);
    hit.forEach(e => { e.dataset.lnt = '把手寫的轉成文字'; });
    D.querySelectorAll('section._thread_l4mik_27 button').forEach(b => { if (b.textContent !== '複製' || b.previousElementSibling && b.previousElementSibling.className.includes('lnPut')) return; const B = hit.filter(e => e.compareDocumentPosition(b) & 4).pop(); if (!B) return; const us = T.turns.filter(t => t.role === 'user'), all = hit.indexOf(B), ask = us.filter(t => t.text.startsWith(HWT))[all], r = ask && T.turns[T.turns.indexOf(ask) + 1]; if (!r || !r.text || T.busy || b.parentElement.parentElement.contains(B)) return;
      if (!b.parentElement.parentElement.textContent.includes(r.text.trim().slice(0, 6).replace(/[$\\].*/, ''))) return;
      const p = b.cloneNode(false); p.className = b.className + ' lnPut'; p.textContent = '放到筆記'; p.onclick = async () => { const s = r.text; if (/[$\\]/.test(s) && window.__nqPx) { p.disabled = true; try { await window.__nqPx.load(); } catch (e) {} p.disabled = false; } /* 數學式先載好排版，高度才量得準；紙上會畫成真正的式子 */ const c = D.querySelector('button[aria-label="隱藏 AI 對話"]'); if (c) c.click(); setTimeout(() => window.__nqTextBox(s.trim()), 260); }; b.before(p); requestAnimationFrame(() => p.scrollIntoView({ block: 'nearest' })); }); }

  window.__ntVar('--lnAx', '640px','aside');   /* 先建好那條規則，第一次點才不用當場加樣式表 */
  /* 寫字時按鈕都在，手掌會靠到左下、右下那兩塊：筆還在寫、剛離開 0.25 秒內、或接觸面很大的觸控都不算。上面的工具列手掌碰不到，筆一離開就能按 */
  { let pen = 0, lift = -1e9, eat = 0; const now = () => performance.now(), low = e => e.target.closest && e.target.closest('#nqAI,' + PB), stop = e => { e.preventDefault(); e.stopImmediatePropagation(); }, P = new Set();
    addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') { if (e.target.tagName === 'CANVAS') pen = e.pointerId + 1; return; } eat = 0; if (low(e) && (pen || now() - lift < 250 || Math.max(e.width || 0, e.height || 0) > 45)) { P.add(e.pointerId); stop(e); } }, true);
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (pen === e.pointerId + 1) { pen = 0; lift = now(); } if (P.delete(e.pointerId)) { eat = now(); stop(e); } }, true);
    addEventListener('pointermove', e => { if (pen === e.pointerId + 1 && !e.buttons) { pen = 0; lift = now(); } }, { capture: true, passive: true });   /* 筆的「抬起」偶爾會被系統吃掉 */
    addEventListener('click', e => { if (eat && now() - eat < 400 && low(e)) { eat = 0; stop(e); } }, true); }
  /* 工具面板的位置：記住最後按的是工具列哪一顆。別處的按鍵（例如設定）開的面板維持置中 */
  D.addEventListener('click', e => { const b = e.target.closest?.('button'); if (!e.isTrusted || !b || b.closest('aside,#nqMoreM,#nqSw')) return;   /* 選單會代按藏起來的鍵，不算 */
    const r = b.getBoundingClientRect(), H = D.documentElement, on = (b.id === 'nqMore' || /^(?:筆(?!記)|螢光筆|橡皮擦|套索)/.test(b.getAttribute('aria-label') || '')) && r.top < 140 && innerWidth > 460;
    H.classList.toggle('lnAx', on); H.classList.toggle('lnAxR', on && r.left > innerWidth / 2); if (on) window.__ntVar('--lnAx', Math.round(Math.max(214, Math.min(innerWidth - 214, r.left + r.width / 2))) + 'px','aside'); }, true);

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
  const putAway = all => { const x = D.querySelector(all ? 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) button[aria-label="關閉"]' : 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11):is([aria-label^="筆"],[aria-label^="螢光筆"],[aria-label="橡皮擦"],[aria-label="形狀"],[aria-label^="套索"],[data-nq-pen]) button[aria-label="關閉"]'); if (x) x.click(); };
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

/* 筆、螢光筆、橡皮擦的粗細滑桿（12/28 Richard：常用的細度全擠在最左邊，很難調，中間反而用不到）。
   根因：滑桿是等距的。鋼筆 0.5～24，平常用的 1～5 只佔左邊兩成，手指動 1.6px 就差 0.1。
   做法：每種筆有五個常用粗細，放在滑桿的一、三、五、七、九成，預設值在正中間；兩格之間照比例變粗。
   五個點畫在滑桿正下方、對齊各自的位置，點一下直接跳過去。只改滑桿怎麼對應，存的值、範圍、舊筆畫都不變。
   元件本身在 notes/index.html 的 dd，由 app/build.py 接上（「app 粗細滑桿」）。測試 app/test/penwidth.js */
(() => {
  const AT = [0, .1, .3, .5, .7, .9, 1], T = {   /* 最細、五個常用、最粗；頭尾要和 dd 的 min、max 一樣 */
    fountain: [.5, 1, 1.8, 2.6, 4.5, 9, 24], ballpoint: [.5, .8, 1.4, 2, 3.2, 6, 16], pencil: [.5, 1, 1.6, 2.4, 4.5, 9, 24],
    marker: [.5, 2, 4, 7, 12, 22, 40], brush: [.5, 3, 5.5, 9, 16, 28, 48], highlighter: [6, 8, 12, 18, 25, 36, 48], eraser: [4, 6, 9, 14, 24, 40, 60] };
  window.__ntW = k => { const v = T[k]; if (!v) return null; const st = k === 'eraser' ? 1 : .1, lo = v[0], hi = v[6], fix = x => Math.min(hi, Math.max(lo, +(Math.round(x / st) * st).toFixed(1)));
    return { st, picks: v.slice(1, 6).map((w, i) => ({ w, at: AT[i + 1] })), fix,
      pos: x => { x = Math.min(hi, Math.max(lo, +x || lo)); let i = 0; while (i < 5 && x > v[i + 1]) i++; return AT[i] + (AT[i + 1] - AT[i]) * Math.log(x / v[i]) / Math.log(v[i + 1] / v[i]); },
      val: p => { p = Math.min(1, Math.max(0, p)); let i = 0; while (i < 5 && p > AT[i + 1]) i++; return fix(v[i] * Math.pow(v[i + 1] / v[i], (p - AT[i]) / (AT[i + 1] - AT[i]))); } }; };
  const s = document.createElement('style'); s.id = 'ntPenW'; s.textContent = `
  .ntW{width:100%}
  .ntWd{position:relative;height:34px;margin:-8px 10px 6px}   /* 10＝滑桿圓鈕的一半，點和圓鈕才會對齊 */
  .ntWd button{all:unset;box-sizing:border-box;position:absolute;top:0;width:20%;height:34px;translate:-50% 0;display:grid;place-items:center;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent}
  .ntWd i{display:block;width:var(--d);height:var(--d);border-radius:50%;background:currentColor;opacity:.34;transition:opacity .2s,background-color .2s}
  .ntWd button[aria-pressed=true] i{opacity:1;background:var(--gdLn,var(--acc));outline:1.5px solid var(--gdLn,var(--acc));outline-offset:3px}
  .ntWd button:focus-visible{outline:2px solid var(--gdLn,var(--acc));outline-offset:-2px;border-radius:12px}
  .ntW input[type=range]{height:36px!important}.ntW>label{padding-bottom:0!important;margin-bottom:0!important}
  [data-nq-pen] [data-nq-k="筆觸"]>header{display:none!important}   /* 「筆觸」下面第一行就是「粗細」，標題多餘，空間讓給五個點 */`;
  document.head.appendChild(s);
})();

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
  ${A}.fl1 header{padding:calc(var(--fhC) - 23px) calc(14px + max(var(--ntsl,env(safe-area-inset-left,0px)),var(--ntsr,env(safe-area-inset-right,0px)))) 13px var(--fhR)!important;min-height:0!important;gap:10px}${A}.fl1 .nfBody{padding:0 calc(14px + max(var(--ntsl,env(safe-area-inset-left,0px)),var(--ntsr,env(safe-area-inset-right,0px)))) 14px;gap:12px}${A}.fl1 header>:not(.nfGrow){flex:none;white-space:nowrap}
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
  ${A} #nfDlg.lnAt .nfSheet{position:absolute;left:var(--lnMx);top:var(--lnMy);width:336px;max-height:calc(100% - 24px);padding:12px;border-radius:26px;transform-origin:var(--lnMo);transform:scale(.86);transition:transform .28s cubic-bezier(.28,.4,.1,1)}
  ${A} #nfDlg.lnAt.on .nfSheet{transform:none}
  ${A} #nfDlg.lnAt .nfRow{display:none}${A} #nfDlg.lnAt .nfOpts{margin-top:0}${A} #nfDlg.lnAt h2{margin:6px 14px 8px;font-size:15px}${A} #nfDlg.lnAt.lnAt0 h2{display:none}
  ${A} #nfDlg .nfOpts.lnO{gap:2px}${A} #nfDlg .nfOpts.lnO button{background:none;min-height:52px;gap:14px;font-size:15px}${A} #nfDlg .nfOpts.lnO button:is(:hover,:active){background:var(--gdF)}${A} #nfDlg .nfOpts.lnO svg{width:22px;height:22px;flex:none;fill:none;stroke:var(--gdLn);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}${A} #nfDlg .nfOpts.lnO hr{width:calc(100% - 28px);margin:6px 14px;border:0;border-top:1px solid var(--gdFl)}
  /* 一鍵講義：黏在底部的那塊改用漸層接上去，沒有接縫 */
  ${F} #ntHo .hoMini .hoGoB{box-shadow:var(--gdMs)!important;border-radius:30px!important}${F} #ntHo .hoMini .hoTiny{background:linear-gradient(transparent,var(--gdPanF) 26px)!important}
  /* 頁尾那行小字的底往上長，把「生成」整顆墊住：不然內容捲過去時會從按鍵和小字中間的縫露出來 */
  ${A} #ntHo .hoMini .hoTiny{margin-top:-86px!important;padding-top:88px!important;pointer-events:none}${A} #ntHo .hoMini .hoGoB{z-index:3!important}
  html.nt-files.nt-files-now:not(.nt-files-out) #ntFiles#ntFiles{animation:none!important}
  /* 完成訊息跟筆記的短訊息同一種 */
  ${F} #nfToast#nfToast{top:22px;bottom:auto;padding:12px 20px;border-radius:22px;background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk)!important;box-shadow:var(--gdPanS)!important;translate:0 -14px;transition:opacity .2s ease,translate .55s cubic-bezier(.28,.4,.1,1);transform:translateX(-50%)}${F} #nfToast.on{translate:none}
  ${F} #ntHo .hoMini .hoChips.hoChips{grid-template-columns:repeat(auto-fit,minmax(56px,1fr))}${F} #ntHo .hoMini .hoChips button b{white-space:nowrap}
  ${A} #nfList .dvHero :is(h3,p){text-wrap:balance}
  /* AI 整理 */
  html.gd:not(.gdK) body:is([data-nh-15],zz[zz]) #ntFiles#ntFiles{opacity:1!important}   /* 原本會半透明，後面的深色桌面透上來變一片灰 */
  html #ntHo#ntHo .hoPick.hoPick{inset:76px 16px 16px}@media(max-width:699px){html #ntHo#ntHo .hoPick.hoPick{inset:68px 6px 6px}}   /* 選排版：返回鍵原本被左上的切換鍵蓋住，按不到 */
  @media(min-width:700px) and (orientation:portrait){html #ntHo#ntHo .hoPick.hoPick{bottom:auto;max-height:calc(100% - 92px)}html #ntHo#ntHo .hoPkBig.hoPkBig img{flex:0 1 auto;width:100%;height:auto}}
  html #ntHo#ntHo .hoPick.hoPick{z-index:9}html #ntHo#ntHo:has(.hoPick.on) .hoSheet:not(:has(.hoPick)){visibility:hidden}   /* 底下「生成」的層級是 3，會浮在排版選擇上面 */
  @media(min-width:560px) and (max-width:999px) and (max-height:860px){html #ntHo#ntHo{padding:74px 20px 12px}html #ntHo#ntHo .hoSheet{max-height:100%}}   /* 直拿開鍵盤、上下並排：視窗頂到上緣，標題被左上切換列蓋住 */
  html.gd #ntHo .hoPick.hoPick{border-radius:28px;background:var(--gdPanO);box-shadow:var(--gdPanS)}html.gd #ntHo#ntHo .hoPkGrid.hoPkGrid button,html.gd #ntHo#ntHo .hoPkGrid.hoPkGrid button.on{box-shadow:none!important;background:none!important}html #ntHo#ntHo .hoPkGrid .hoPkTh.hoPkTh{outline:1.5px solid transparent;outline-offset:3px;transition:outline-color .24s ease}html #ntHo#ntHo .hoPkGrid button b{transition:color .24s ease}html #ntHo#ntHo .hoPkGrid button.on .hoPkTh.hoPkTh{outline-color:var(--gdLn,var(--accent))}html.gd #ntHo#ntHo .hoPkGrid button.on b{color:var(--gdLn)}html.gd #ntHo .hoPkTop.hoPkTop .nfBtn.ico{width:44px;height:44px}html.gd #ntHo .hoPkTop.hoPkTop .nfBtn.pri{min-height:44px}
  /* AI 整理後面的霧：和檔案頁其他視窗同一層做法，整片淡進淡出；nqOut＝正在收 */
  div:has(>section[aria-label="AI 整理"])::before{content:"";position:absolute;inset:0;z-index:-1;background:color-mix(in srgb,var(--v5bg) 76%,transparent);animation:ntVeilIn .28s ease backwards;transition:opacity .3s ease}html.gd div:has(>section[aria-label="AI 整理"])::before{background:var(--gdVeil)}div.nqOut:has(>section[aria-label="AI 整理"])::before{animation:ntScrimOut .28s ease-in-out both}
  html.gd section[aria-label="AI 整理"]{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}html.gd section[aria-label="AI 整理"]::before,html.gd section[aria-label="AI 整理"]::after{display:none!important}
  html.gd section[aria-label="AI 整理"] ._stats_r2n8g_91>span{background:var(--gdF)!important;border:0!important;border-radius:20px!important}
  html.gd section[aria-label="AI 整理"] .nqOrgR{min-height:44px}html.gd section[aria-label="AI 整理"] :is(._primary_1ryp0_46,._primary_1v79y_45,._primary_1yi4o_31,._primary_r2n8g_73){height:46px;padding:0 24px;border-radius:23px;background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}
  /* 黑板、紙本、深夜藍等風格沒有白金／黑金那組顏色：這幾塊共用的樣式改拿該風格自己的紙色、字色、重點色 */
  html:not(.gd) :is(#ntFiles #nfList,#ntFiles #nfHead,#ntFiles #nfFolders,#ntFiles>header,#v5Add,#v5Gear,#ntFiles #nfDlg,#ntFiles .lnStart,section[aria-label="AI 整理"],section._thread_l4mik_27){--gdP:color-mix(in srgb,var(--ink) 5%,var(--sheet,var(--v5bg,#888)));--gdPs:inset 0 0 0 1px var(--line),0 12px 26px -16px rgba(0,0,0,.4);--gdInk:var(--ink);--gdLn:var(--accent,var(--acc));--gdFl:var(--line);--gdF:color-mix(in srgb,var(--accent,var(--acc)) 16%,transparent);--gdM:var(--accent,var(--acc));--gdMs:none;--gdOn:#fff}
  section[aria-label="AI 整理"] :is(._error_l4mik_58,._error_nn30s_18,._error_r2n8g_29){background:var(--gdF)!important;color:var(--gdInk)!important;border-radius:16px!important;font-size:15px!important}
  html:not(.gd) #ntFiles#ntFiles #nfList .nfItem.cur>b{color:color-mix(in srgb,var(--accent) 45%,var(--ink))}html:not(.gd) #ntFiles#ntFiles{--mut:color-mix(in srgb,var(--ink) 76%,var(--sheet))!important}   /* 小字原本在紙本上只有 4 比 1 */
  html:not(.gd) #ntFiles#ntFiles #nfDlg.lnAt .nfSheet{background:var(--gdP);box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 14%,transparent),0 24px 60px -16px rgba(0,0,0,.5),0 6px 18px -6px rgba(0,0,0,.28)}   /* 小選單和後面的清單同色，要有邊和影子才分得開 */
  html:not(.gd) #ntFiles#ntFiles{--scrim:color-mix(in srgb,var(--v5bg) 76%,transparent)}
  /* 空的資料夾：和「上課紀錄」同一種樣子（圖、標題、按鍵） */
  #ntFiles#ntFiles #nfList .nfEmpty.lnEm{display:grid;justify-items:center;gap:0;margin:0 auto;padding:44px 16px 24px;color:var(--gdInk,var(--ink))}#ntFiles#ntFiles .lnEm>svg{width:112px;height:84px}#ntFiles#ntFiles .lnEm .a3{stroke:var(--gdLn,var(--accent))}
  #ntFiles#ntFiles #nfList .nfEmpty.lnEm>p{margin:14px 0 18px!important;font-size:17px!important;font-weight:600;line-height:1.4;color:inherit!important;opacity:1}#ntFiles#ntFiles .lnEm .hoBar{justify-content:center}
  /* 備份與同步：兩張卡對齊下面的清單；水位是淡淡一層，不是一塊實心金 */
  #ntFiles#ntFiles#ntFiles .mgCups{max-width:none;padding:8px 0 20px}#ntFiles#ntFiles#ntFiles .mgCup{border-radius:24px;height:184px;padding:20px 22px 30px}#ntFiles#ntFiles#ntFiles .mgCup b{font-size:17px;font-weight:600}#ntFiles#ntFiles#ntFiles .mgCup span{font-size:14px}#ntFiles#ntFiles#ntFiles .mgCup em{transition:transform .9s cubic-bezier(.28,.4,.1,1),opacity .5s}#ntFiles#ntFiles#ntFiles .mgCup:not(.on) em{opacity:.3}html.gd[data-lk][data-lk] #ntFiles#ntFiles#ntFiles .mgCup{--cA:var(--gdLn);--cB:color-mix(in srgb,var(--gdLn) 82%,#000)}
  #ntFiles#ntFiles #nfList .nfEmpty.lnE{margin:18px auto 0}#ntFiles#ntFiles #nfList .nfEmpty.lnE .hoBar{display:none}
  #ntFiles#ntFiles .lnStart{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:14px;padding:20px 0 8px;animation:dvIn .55s cubic-bezier(.28,.4,.1,1) both}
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

/* 膠帶、便利貼、放大書寫（12/27，Richard 選的三個）。說明在 app/stick.md，檢查 node app/test/stick.js
   膠帶、便利貼怎麼存、怎麼畫在 notes/index.html 的 nqL；移動、改大小、換色、刪除用原本調整圖片的那一套（__nqImg）。這裡只管點、拉、放大窗 */
(() => {
  if (window.LINE_PAGE !== 'notes' || window.__nqStick) return;
  const H = document.documentElement, D = document, ED = () => window.__hnqEditor && window.__hnqEditor(), X = () => window.__nqPst, V = () => window.__nqImg;
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const el = (t, id, h) => { const e = D.createElement(t); if (id) e.id = id; if (h) e.innerHTML = h; return e; }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const I = d => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, col = k => clamp(+get('nt_col_' + k, 0) || 0, 0, 5);
  const color = (k, c) => { put('nt_col_' + k, c); bar.draw(); };

  /* 這一點最上面的膠帶或便利貼：blocks 裡的第幾個 */
  function at(pg, x, y) {
    const B = pg.paper && pg.paper.template && pg.paper.template.blocks || [], hit = b => { const r = X().rect(b, pg); return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; };
    for (let i = B.length - 1; i >= 0; i--) if ((B[i].kind === 'tape' || B[i].kind === 'note') && hit(B[i])) return i; return -1;
  }
  const where = (cx, cy) => { const E = ED(); if (!E) return null; for (const s of E.r.slots) { const G = V().geo(s.id); if (!G) continue; const [x, y] = G.toP(cx, cy); if (x >= 0 && y >= 0 && x <= G.page.width && y <= G.page.height) return { pid: s.id, G, x, y }; } return null; };
  function shut(pid, i, v) { const E = ED(), pg = E.doc.page(pid), B = V().blocksOf(pg).slice(), b = B[i]; if (!b) return; B[i] = { ...b, shut: v || undefined }; if (!v) delete B[i].shut; E.clearSelection(); V().setBlocks(pg, B, 'shut' + Date.now()); }
  const full = pg => { if (V().blocksOf(pg).length < 40) return false; V().toast('這頁物件太多了'); return true; };

  /* 掀開：畫一段收短的膠帶蓋過去，底下馬上就是露出來的樣子 */
  function flip(pid, i) {
    const G = V().geo(pid), b = V().blocksOf(G.page)[i], open = !X().open.has(b.nid); X().flip(b.nid); bar.draw(); if (RM) return;
    const r = X().rect(b, G.page), [l, t] = G.toS(r.x, r.y), d = el('div'); d.className = 'ntPeel'; Object.assign(d.style, { left: l + 'px', top: t + 'px', width: r.w * G.s + 'px', height: r.h * G.s + 'px', background: X().C[b.c] }); D.body.append(d);
    const a = [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }]; d.animate(open ? a : a.reverse(), { duration: 220, easing: 'cubic-bezier(.28,.4,.1,1)' }).onfinish = () => d.remove();
  }

  /* ---------- 拿著膠帶時下面那一條：顏色、全部露出來、完成 ---------- */
  let arm = false; const bar = el('div', 'ntTape', [0, 1, 2, 3, 4, 5].map(i => '<button type="button" class="c" data-c="' + i + '" aria-label="' + ['黃', '粉', '藍', '綠', '紫', '橘'][i] + '色"></button>').join('') + '<button type="button" data-a="all"></button><button type="button" class="ok" data-a="ok">完成</button>'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', '膠帶');
  const tapes = () => { const E = ED(); return E ? E.doc.pages.flatMap(p => X().of(p).filter(b => b.kind === 'tape')) : []; };
  bar.draw = () => { if (!X() || !bar.isConnected) return; bar.querySelectorAll('.c').forEach((b, i) => { b.style.setProperty('--c', X().C[i]); b.setAttribute('aria-pressed', i === col('tape')); }); const T = tapes(), a = bar.querySelector('[data-a=all]'); a.hidden = !T.length; a.textContent = T.some(b => !X().open.has(b.nid)) ? '全部露出' : '全部蓋上'; };
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) return color('tape', b.dataset.c); if (b.dataset.a === 'ok') return tape(false); const T = tapes(), o = T.some(t => !X().open.has(t.nid)); T.forEach(t => o ? X().open.add(t.nid) : X().open.delete(t.nid)); X().touch(); bar.draw(); };
  function tape(on = !arm) { if (on === arm) return; if (on) { if (H.classList.contains('nq-laser')) window.__nqLaserSet(false); ED()?.clearSelection(); } arm = on; H.classList.toggle('nt-tape', on); bar.draw(); window.__ntGest?.lit(); clearInterval(tape.t); if (on) { lift(); tape.t = setInterval(lift, 300); } }
  /* AI 對話列開著：色盤往上移，不要疊在輸入框上 */
  const lift = () => { const f = document.querySelector('main ._dock_l4mik_1 form'), d = f && f.offsetWidth && f.closest('._dock_l4mik_1'); let top = 1e9; if (d) for (const c of d.children) { const r = c.getBoundingClientRect(); if (r.height > 20 && getComputedStyle(c).visibility !== 'hidden') top = Math.min(top, r.top); } const v = top < innerHeight - 20 ? Math.round(innerHeight - top + 10) + 'px' : ''; if (bar.style.bottom !== v) bar.style.bottom = v; };

  /* 便利貼：放在畫面中間，錯開已經有的 */
  function note() {
    const E = ED(), pid = V() && V().curPid(), G = pid && V().geo(pid); if (!G || full(G.page)) return; tape(false); const pg = G.page, W = pg.width, Hh = pg.height, w = Math.min(230, W * .5), h = 190, hr = E.host.getBoundingClientRect(); let [x, y] = G.toP(hr.left + hr.width / 2, hr.top + hr.height * .42); x = clamp(x - w / 2, 8, W - w - 8); y = clamp(y - h / 2, 8, Hh - h - 8);
    const B = V().blocksOf(pg); for (let i = 0; i < 12 && B.some(b => b.kind === 'note' && Math.hypot(b.x * W - x, b.y * Hh - y) < 20); i++) { x = clamp(x + 28, 8, W - w - 8); y = clamp(y + 28, 8, Hh - h - 8); }
    V().setBlocks(pg, [...B, { kind: 'note', nid: X().id(), x: x / W, y: y / Hh, w: w / W, h: h / Hh, c: col('note'), text: '', accent: false }], 'note' + Date.now());
    const U = window.__hnqUI; if (U && !/^(pen|highlighter)$/.test(U.get().tool)) U.set(s => ({ ...s, tool: 'pen' }));
  }

  /* ---------- 點和拉 ---------- */
  let T = null, R = null, penT = -1e9; const ghost = el('div', 'ntTg'), stop = e => { e.stopPropagation(); e.preventDefault(); };
  const box = (r, G) => { let x = Math.min(r.x0, r.x1), y = Math.min(r.y0, r.y1), w = Math.abs(r.x1 - r.x0), h = Math.abs(r.y1 - r.y0); if (h < 20 && w >= h) { y = (r.y0 + r.y1) / 2 - 14; h = 28; } else if (w < 20) { x = (r.x0 + r.x1) / 2 - 14; w = 28; } const W = G.page.width, Hh = G.page.height, X1 = clamp(x + w, 0, W), Y1 = clamp(y + h, 0, Hh); x = clamp(x, 0, W); y = clamp(y, 0, Hh); return { x, y, w: X1 - x, h: Y1 - y }; };
  const show = () => { const b = box(R, R.G), [l, t] = R.G.toS(b.x, b.y); Object.assign(ghost.style, { left: l + 'px', top: t + 'px', width: b.w * R.G.s + 'px', height: b.h * R.G.s + 'px', background: X().C[col('tape')] }); };
  addEventListener('pointerdown', e => {
    const E = ED(); if (!E || !X() || !V()) return; const touch = e.pointerType === 'touch', now = performance.now(); if (!touch) penT = now; if (R && e.pointerId !== R.id) { ghost.classList.remove('on'); R = null; } if (T && e.pointerId !== T.id) T = null;
    if (!e.target || e.target.tagName !== 'CANVAS' || !E.host.contains(e.target) || (e.pointerType === 'mouse' && e.button) || H.classList.contains('nq-imgedit') || H.classList.contains('nq-laser')) return;
    if (touch && ((e.width || 0) > 38 || (e.height || 0) > 38 || now - penT < 700)) return; const p = where(e.clientX, e.clientY);
    if (arm && p && (!touch || (!E.input.penSeen && !E.input.touches.size))) { stop(e); if (!full(p.G.page)) { R = { id: e.pointerId, pid: p.pid, G: p.G, x0: p.x, y0: p.y, x1: p.x, y1: p.y, cx: e.clientX, cy: e.clientY }; } return; }
    const i = p ? at(p.G.page, p.x, p.y) : -1; if (i < 0) { if (touch && p && Z && !E.input.touches.size) T = { id: e.pointerId, a: 'zoom', p, x: e.clientX, y: e.clientY, t: now }; return; }
    const b = V().blocksOf(p.G.page)[i], r = X().rect(b, p.G.page), lasso = E.tool.tool === 'lasso', open = X().open.has(b.nid); let a = null;
    if (b.kind === 'tape') a = !open ? (lasso ? null : 'flip') : touch || (p.x > r.x + r.w - 20 && p.y < r.y + 20) ? 'flip' : null; else a = b.shut ? 'open' : p.y <= r.y + 24 ? (p.x > r.x + r.w - 32 ? 'shut' : 'move') : null;
    if (!a) return; const hold = !touch || a !== 'flip'; if (hold) stop(e);   /* 蓋著的膠帶上不能寫也不能擦；手指在膠帶上滑還是捲動頁面 */
    T = { id: e.pointerId, a, i, nid: b.nid, pid: p.pid, hold, x: e.clientX, y: e.clientY, t: now }; const me = T; if (!touch) setTimeout(() => { if (T === me && !me.far) { T = null; V().pick(me.pid, me.i); } }, 550);
  }, true);
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch' && e.buttons) penT = performance.now();
    if (R && e.pointerId === R.id) { stop(e); const [x, y] = R.G.toP(e.clientX, e.clientY); R.x1 = x; R.y1 = y; if (Math.hypot(e.clientX - R.cx, e.clientY - R.cy) > 8) { R.on = true; ghost.classList.add('on'); } return show(); }
    if (!T || e.pointerId !== T.id) return; if (T.hold) stop(e); if (T.far || Math.hypot(e.clientX - T.x, e.clientY - T.y) < 7) return; T.far = true;
    if (T.a === 'move' || T.a === 'shut') { const t = T; T = null; V().grab(t.pid, t.i, { pointerId: e.pointerId, x: t.x, y: t.y }); }
  }, true);
  const up = e => {
    if (R && e.pointerId === R.id) { stop(e); const r = R; R = null; ghost.classList.remove('on'); if (e.type === 'pointercancel') return; const pg = ED().doc.page(r.pid); if (!pg) return;
      if (!r.on) { const i = at(pg, r.x0, r.y0); if (i >= 0 && V().blocksOf(pg)[i].kind === 'tape') flip(r.pid, i); return; }
      const b = box(r, r.G), W = pg.width, Hh = pg.height; if (b.w < 6 || b.h < 6) return; V().setBlocks(pg, [...V().blocksOf(pg), { kind: 'tape', nid: X().id(), x: b.x / W, y: b.y / Hh, w: b.w / W, h: b.h / Hh, c: col('tape'), text: '', accent: false }], 'tape' + Date.now()); bar.draw(); return; }
    if (!T || e.pointerId !== T.id) return; const t = T; T = null; if (t.hold) stop(e); if (e.type === 'pointercancel' || t.far || performance.now() - t.t > 500 || H.classList.contains('nq-imgedit')) return;
    if (t.a === 'zoom') return zoomTo(t.p); const i = V().blocksOf(ED().doc.page(t.pid)).findIndex(b => b.nid === t.nid); if (i < 0) return;
    if (t.a === 'flip') flip(t.pid, i); else if (t.a !== 'move') shut(t.pid, i, t.a === 'shut');
  };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);

  /* 拖曳、改大小時的樣子：便利貼連上面的字一起動 */
  function paint(sv, G, b0, b, w, h) {
    let c = sv.firstElementChild; if (!c || c.tagName !== 'CANVAS') { c = D.createElement('canvas'); sv.replaceChildren(c); } const k = (devicePixelRatio || 1), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k)); if (c.width !== cw) c.width = cw; if (c.height !== ch) c.height = ch;
    const g = c.getContext('2d'), s = G.s * k, pg = G.page, same = Math.abs(b0.w - b.w) < 1e-9 && Math.abs(b0.h - b.h) < 1e-9, q = { ...b, shut: undefined }; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.setTransform(s, 0, 0, s, -b.x * pg.width * s, -b.y * pg.height * s); window.__nqInk.en(g, { nq: q, B: X().rect(q, pg) });
    if (b.kind === 'note') { if (same) g.translate((b.x - b0.x) * pg.width, (b.y - b0.y) * pg.height); for (const t of ['highlighter', 'pen']) for (const x of pg.strokes) if (x.kind === t && x.style.nt === b.nid) window.__nqInk.en(g, x, __ntPage.ink(pg)); }
  }

  /* ---------- 放大書寫：下面大框寫，照比例縮小寫進頁面 ---------- */
  let Z = null, S = null, off = null, adv = 0, raf = 0, dirty = 0;
  const pane = el('div', 'nqZW', '<canvas></canvas><canvas></canvas><i class="ez"></i><div class="zb"><button type="button" data-z="-1" aria-label="往左">' + I('<path d="M14.500 6 8.500 12l6 6"/>') + '</button><button type="button" data-z="1" aria-label="往右">' + I('<path d="m9.500 6 6 6-6 6"/>') + '</button><button type="button" data-z="n" aria-label="換行">' + I('<path d="M19 6v5a3 3 0 0 1-3 3H5.500M9 10.500 5.500 14 9 17.500"/>') + '</button><button type="button" data-z="s" aria-label="字的大小">' + I('<path d="M3 18 7.500 7 12 18M4.500 14.500h6M14 18l3-7.500 3 7.500M15 15.500h4"/>') + '</button><button type="button" data-z="x" aria-label="關閉">' + I('<path d="m7 7 10 10M17 7 7 17"/>') + '</button></div>'), [cb, cl] = pane.querySelectorAll('canvas');
  const frame = el('div', 'ntZF', '<span aria-hidden="true">' + I('<path d="M12 4v16M4 12h16M12 4l-2.500 2.500M12 4l2.500 2.500M12 20l-2.500-2.500M12 20l2.500-2.500M4 12l2.500-2.500M4 12l2.500 2.500M20 12l-2.500-2.500M20 12l-2.500 2.500"/>') + '</span>'); pane.setAttribute('role', 'region'); pane.setAttribute('aria-label', '放大書寫');
  const page = () => ED() && ED().doc.page(Z.pid), SZ = [36, 48, 66];
  const fitZ = () => { const r = cb.getBoundingClientRect(), k = devicePixelRatio || 1; Z.cw = r.width || 1; Z.ch = r.height || 1; for (const c of [cb, cl]) { c.width = Math.round(Z.cw * k); c.height = Math.round(Z.ch * k); } Z.h = SZ[Z.sz]; const pg = page(); Z.w = Math.min(pg.width * .9, Z.h * Z.cw / Z.ch); Z.h = Z.w * Z.ch / Z.cw; Z.x = clamp(Z.x, 0, pg.width - Z.w); Z.y = clamp(Z.y, 0, pg.height - Z.h); };
  const set = (g, c) => { const k = c.width / Z.w; g.setTransform(k, 0, 0, k, -Z.x * k, -Z.y * k); return k; };
  function base() { const pg = page(); if (!pg) return zoom(false); const g = cb.getContext('2d'), N = window.__nqInk, A = { x: Z.x, y: Z.y, w: Z.w, h: Z.h }; const k = set(g, cb); g.save(); N.Wn(g, pg, A, k / (devicePixelRatio || 1)); for (const s of N.L(pg)) { if (!s.nq) { const b = s.__b || (s.points.length && bound(s)); if (!b || b[0] > A.x + A.w + 20 || b[2] < A.x - 20 || b[1] > A.y + A.h + 20 || b[3] < A.y - 20) continue; } N.en(g, s, __ntPage.ink(pg)); } g.restore(); }
  const BC = new WeakMap(), bound = s => { let b = BC.get(s); if (!b) { b = [1e9, 1e9, -1e9, -1e9]; for (const p of s.points) { if (p.x < b[0]) b[0] = p.x; if (p.y < b[1]) b[1] = p.y; if (p.x > b[2]) b[2] = p.x; if (p.y > b[3]) b[3] = p.y; } BC.set(s, b); } return b; };
  const place = () => { if (!Z) return; const G = V().geo(Z.pid); if (!G) return; const [l, t] = G.toS(Z.x, Z.y); Object.assign(frame.style, { left: l + 'px', top: t + 'px', width: Z.w * G.s + 'px', height: Z.h * G.s + 'px' }); };
  const live = () => { const g = cl.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cl.width, cl.height); if (!S || !S.d) return; const i = S.d.ink(true), pg = page(); set(g, cl); for (const p of i.paths) window.__nqInk.tn(g, p, i.style, i.kind, window.__nqInk.bg(pg, i.paths)); };
  const tick = t => { raf = 0; if (!Z) return; if (S && S.d && S.d.tick(t)) dirty |= 2; if (dirty & 1) { base(); place(); } if (dirty & 2) live(); dirty = 0; if (S && S.d && S.d.waiting) ask(0); }, ask = n => { dirty |= n; raf = raf || requestAnimationFrame(tick); };
  /* 小框要看得到：不能躲在工具列或大框後面 */
  const see = () => { const E = ED(), G = V().geo(Z.pid); if (!G) return; const t = G.toS(Z.x, Z.y)[1], b = t + Z.h * G.s, nav = D.querySelector('main > nav[aria-label="工具列"]'), n = nav && nav.getBoundingClientRect(), lo = (n && n.width > n.height ? n.bottom : 0) + 14, hi = innerHeight - pane.offsetHeight - paneB() - 14, d = t < lo ? lo - t : b > hi ? hi - b : 0; if (d) E.panBy(0, d / (E.r.live.getBoundingClientRect().height / E.r.size.h || 1)); const l = G.toS(Z.x, 0)[0], r = l + Z.w * G.s, dx = l < 8 ? 8 - l : r > innerWidth - 8 ? innerWidth - 8 - r : 0; if (dx) E.panBy(dx, 0); };
  const paneB = () => parseFloat(getComputedStyle(pane).bottom) || 0;
  function go(x, y, pid) { const pg0 = Z.pid; if (pid) Z.pid = pid; const pg = page(); x = clamp(x, 0, pg.width - Z.w); y = clamp(y, 0, pg.height - Z.h); const a = { x: Z.x, y: Z.y }, t0 = performance.now(), my = Z.mv = {}; if (RM || pg0 !== Z.pid) { Z.x = x; Z.y = y; see(); return ask(1); }
    const st = () => { if (!Z || Z.mv !== my) return; const k = Math.min(1, (performance.now() - t0) / 180), q = 1 - (1 - k) ** 3; Z.x = a.x + (x - a.x) * q; Z.y = a.y + (y - a.y) * q; ask(1); if (k < 1) requestAnimationFrame(st); else see(); }; Z.tx = x; Z.ty = y; st(); }
  const settle = () => { if (Z.mv) { Z.mv = null; if (Z.tx != null) { Z.x = Z.tx; Z.y = Z.ty; } } Z.tx = null; clearTimeout(adv); };
  const step = () => { const p = page().paper, s = p.pattern === 'lines' || p.pattern === 'cornell' ? p.spacing : 0; return s ? Math.max(1, Math.ceil(Z.h * .66 / s)) * s : Z.h * .82; };
  function line() { settle(); const E = ED(), pg = page(), y = Z.y + step(); if (y + Z.h <= pg.height - 4) return go(Z.x0, y); let i = E.doc.pages.findIndex(p => p.id === Z.pid) + 1; if (i >= E.doc.pages.length) E.addPage(); go(Z.x0, 34, E.doc.pages[i].id); }
  function right(x) { settle(); const mx = page().width * .97 - Z.w; if (Z.x >= mx - 1) return line(); go(Math.min(x, mx), Z.y); }
  function zoomTo(p) { settle(); Z.x0 = clamp(p.x - Z.w * .1, 0, p.G.page.width - Z.w); go(Z.x0, p.y - Z.h * .6, p.pid); }
  function zoom(on = !Z) {
    if (!on) { if (!Z) return; clearTimeout(adv); if (S) end(null); Z = null; S = null; off && off(); off = null; pane.classList.remove('on'); frame.classList.remove('on'); H.classList.remove('nt-zoom'); window.__ntGest?.lit(); return; }
    const E = ED(), pid = V() && V().curPid(), pg = pid && E.doc.page(pid); if (!pg) return; tape(false); E.clearSelection(); let y = 0; for (const s of pg.strokes) y = Math.max(y, bound(s)[3]); for (const b of V().blocksOf(pg)) y = Math.max(y, X().rect(b, pg).y + X().rect(b, pg).h);
    Z = { pid, x: pg.width * .06, y: y ? y + 8 : pg.height * .06, x0: pg.width * .06, sz: clamp(+get('nt_zw', 1), 0, 2) }; if (y > pg.height - 70) { const G = V().geo(pid); Z.y = clamp(G.toP(0, innerHeight * .3)[1], 0, pg.height - 60); }
    pane.classList.add('on'); frame.classList.add('on'); H.classList.add('nt-zoom'); fitZ(); const s = page().paper; if (s.pattern === 'lines') Z.y = clamp(Math.ceil((Z.y + Z.h * .72) / s.spacing) * s.spacing - Z.h * .72, 0, pg.height - Z.h); see(); ask(3);
    const a = E.doc.onChange(e => { if (!Z) return; if (e.kind === 'load' || !E.doc.page(Z.pid)) return zoom(false); ask(1); }), b = E.events.on ? E.events.on('camera', () => place()) : null; off = () => { a(); typeof b === 'function' && b(); }; window.__ntGest?.lit();
  }
  /* 筆：用引擎同一支筆（粗細、壓力、停住變形狀都一樣）；橡皮擦也用引擎的，大小照放大倍率換算 */
  const toPg = e => ({ x: Z.x + (e.clientX - S.r.left) / S.r.width * Z.w, y: Z.y + (e.clientY - S.r.top) / S.r.height * Z.h, p: e.pointerType === 'pen' ? clamp(e.pressure, 0, 1) : .5 }), sm = e => ({ sx: e.clientX - S.r.left, sy: e.clientY - S.r.top, t: e.timeStamp });
  const rub = p => { const E = ED(), s = E.r.slots.find(s => s.id === Z.pid), t = E.tool; if (!s) return; try { E.tool = { ...t, eraserSize: t.eraserSize * E.cam.scale * Z.w / Z.cw }; E.eraseTo({ x: s.x + p.x, y: s.y + p.y }); } finally { E.tool = t; } };
  function end(e) { const s = S; if (!s) return; S = null; if (s.er) { ED().lastErase = null; ED().scene.cursor = null; return; } ask(2); const cut = e && e.type === 'pointercancel'; if (!cut && window.__ntScratch && window.__ntScratch(ED(), s.d)) return; const L = s.d.strokes(); if (!L.length || cut) return; ED().doc.commit({ kind: 'strokes', removed: [], added: L }); let r = 0; for (const t of L) r = Math.max(r, bound(t)[2]); if (r > Z.x + Z.w * .78) adv = setTimeout(() => Z && !S && right(r - Z.w * .16), 480); }
  cl.addEventListener('pointerdown', e => { const E = ED(); e.preventDefault(); if (!Z || S || (e.pointerType === 'mouse' && e.button) || (e.pointerType === 'touch' && (E.input.penSeen || (e.width || 0) > 38))) return; if (e.pointerType === 'pen') { E.input.penSeen = true; E.input.lastPenT = performance.now(); } settle(); try { cl.setPointerCapture(e.pointerId); } catch (x) {}
    const t = E.tool.tool; S = { id: e.pointerId, r: cl.getBoundingClientRect() }; const p = toPg(e), m = sm(e); if (t === 'eraser') { S.er = true; E.eraseKey = X().id(); E.lastErase = null; return rub(p); }
    globalThis.__nqInkK = Math.round(100 / Math.max(1, Z.cw / Z.w)) / 100; S.d = new window.__nqInk.Or(Z.pid, p, m.sx, m.sy, /^(pen|highlighter|shape)$/.test(t) ? E.tool : { ...E.tool, tool: 'pen' }, m.t); ask(2); });
  cl.addEventListener('pointermove', e => { if (!S || e.pointerId !== S.id) return; if (e.pointerType === 'pen') ED().input.lastPenT = performance.now(); let c = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!c.length) c = [e]; if (S.er) return c.forEach(q => rub(toPg(q))); const n = e.getPredictedEvents ? e.getPredictedEvents() : [], m = sm(e); S.d.add(c.map(toPg), n.map(toPg), m.sx, m.sy, c.map(sm)); ask(2); });
  for (const k of ['pointerup', 'pointercancel']) cl.addEventListener(k, e => { if (S && e.pointerId === S.id) end(e); });
  pane.querySelector('.zb').onclick = e => { const b = e.target.closest('button'), k = b && b.dataset.z; if (!k || !Z) return; if (k === 'x') return zoom(false); if (k === 'n') return line(); if (k === 's') { settle(); Z.sz = (Z.sz + 1) % 3; put('nt_zw', Z.sz); fitZ(); see(); return ask(3); } if (k === '1') right(Z.x + Z.w * .6); else { settle(); go(Z.x - Z.w * .6, Z.y); } };
  { let g = null; frame.addEventListener('pointerdown', e => { if (!Z) return; stop(e); settle(); const G = V().geo(Z.pid); g = { id: e.pointerId, x: e.clientX, y: e.clientY, zx: Z.x, zy: Z.y, s: G.s }; try { frame.setPointerCapture(e.pointerId); } catch (x) {} });
    frame.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const pg = page(); Z.x = clamp(g.zx + (e.clientX - g.x) / g.s, 0, pg.width - Z.w); Z.y = clamp(g.zy + (e.clientY - g.y) / g.s, 0, pg.height - Z.h); ask(1); });
    for (const k of ['pointerup', 'pointercancel']) frame.addEventListener(k, e => { if (g && e.pointerId === g.id) { g = null; Z.x0 = Z.x; see(); ask(1); } }); }
  addEventListener('resize', () => { if (Z) requestAnimationFrame(() => { if (Z) { fitZ(); see(); ask(3); } }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && (arm || Z)) { e.stopPropagation(); arm ? tape(false) : zoom(false); } }, true);
  addEventListener('click', e => { if (arm && e.target.closest && e.target.closest('main > nav[aria-label="工具列"] button._tool_f8zd9_13,main > nav .pbt')) tape(false); }, true);
  for (const n of [bar, pane]) ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'wheel'].forEach(t => n.addEventListener(t, e => e.stopPropagation(), { passive: true }));

  const css = el('style', 'ntStickCss'); css.textContent = `.ntPeel,#ntTg{position:fixed;z-index:16;pointer-events:none;border-radius:2px}#ntTg{display:none;opacity:.85}#ntTg.on{display:block}
  #ntTape{position:fixed;z-index:2147482990;left:50%;bottom:calc(24px + var(--ntsb,env(safe-area-inset-bottom,0px)));translate:-50% 20px;display:flex;align-items:center;gap:4px;padding:6px 8px;border-radius:26px;opacity:0;visibility:hidden;transition:opacity .18s,translate .55s cubic-bezier(.28,.4,.1,1),visibility 0s .2s;color:var(--lnI,#1c1c1e);background:var(--gdPan,rgba(252,252,253,.98));box-shadow:var(--gdPanS,0 8px 30px rgba(0,0,0,.18));-webkit-backdrop-filter:var(--gdPanB,none);backdrop-filter:var(--gdPanB,none)}
  html.nt-tape #ntTape{opacity:1;visibility:visible;translate:-50% 0;transition-delay:0s}
  html #ntTape button{all:unset;box-sizing:border-box;height:44px;min-width:44px;padding:0 14px;border-radius:22px;display:grid;place-items:center;font:500 15px/1 -apple-system,"Noto Sans TC",system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:scale .15s}html #ntTape button[hidden]{display:none}html #ntTape button:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
  html #ntTape .c{padding:0}html #ntTape .c::before{content:"";width:24px;height:24px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.14)}html #ntTape .c[aria-pressed=true]::before{box-shadow:0 0 0 2.500px var(--gdPan0,#fff),0 0 0 5px currentColor}html #ntTape .ok{font-weight:600}
  #ntTape{width:max-content;white-space:nowrap}@media(max-width:900px){#ntTape{bottom:calc(84px + var(--ntsb,env(safe-area-inset-bottom,0px)))}}
  html.nt-tape main canvas{cursor:crosshair}
  html #nqZW#nqZW{bottom:calc(16px + var(--ntsb,env(safe-area-inset-bottom,0px)));background:var(--gdPan,rgba(252,252,253,.98));box-shadow:var(--gdPanS,0 8px 30px rgba(0,0,0,.2))!important;color:var(--lnI,#1c1c1e);border-radius:26px!important;transition:transform .55s cubic-bezier(.28,.4,.1,1),opacity .2s,visibility 0s .34s}html #nqZW#nqZW.on{transition-delay:0s}
  #nqZW canvas{left:10px!important;top:10px!important;width:calc(100% - 72px)!important;height:calc(100% - 20px)!important;border-radius:17px}#nqZW .ez{position:absolute;top:10px;bottom:10px;right:62px;width:calc((100% - 72px)*.22);border-radius:0 17px 17px 0;background:rgba(127,127,127,.06);pointer-events:none}
  html #nqZW .zb.zb{width:62px;border:0;gap:2px;align-content:space-evenly;padding:6px 0}html #nqZW#nqZW .zb button{width:44px;height:min(44px,17%);min-height:32px;border-radius:16px;background:none!important;opacity:1}
  #ntZF{position:fixed;z-index:15;display:none;border-radius:4px;box-shadow:0 0 0 1.600px var(--nqA,#0a84ff);background:rgba(var(--nqAr,10,132,255),.05);pointer-events:none;color:var(--nqA,#0a84ff)}#ntZF.on{display:block}#ntZF span{pointer-events:auto;touch-action:none;cursor:move;position:absolute;right:-22px;bottom:-22px;width:44px;height:44px;display:grid;place-items:center}#ntZF svg{box-sizing:border-box;width:30px;height:30px;padding:5px;border-radius:50%;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.28)}
  html.lnN.nt-zoom :is(#nqAI,#lnMoN,main > div.glass.solid:has(> button[aria-label="頁面總覽"])):not(#_#_){opacity:0!important;pointer-events:none!important}`;
  const boot = () => { D.head.append(css); D.body.append(ghost, bar, frame, pane); bar.draw(); }; D.body ? boot() : addEventListener('DOMContentLoaded', boot);
  window.__nqStick = { at, tape, note, shut, paint, color, get armed() { return arm; }, get zoomed() { return !!Z; }, z: () => Z }; window.__nqZoom = zoom;
})();

/*NT_RUB*/
/* 拿筆來回塗、轉圈就擦掉底下的筆跡（12/27 Richard）。說明在 app/scratch.md
   這個動作有專利訴訟（gest.md）。Richard 12/27 22:18 決定上架版也可以帶；律師若有意見：build.py 把 SCRATCH 換成空字串（或刪掉頁面裡 NT_RUB 到 NT_RUB_END 那段註解之間），功能就完全沒有了
   （引擎只留一個空的掛鉤 __ntScratch，設定的開關也是有這支才會出現）。
   nt_rub_<App>＝1 開、0 關；沒改過＝照那個 App 本來有沒有。 */
(() => {
  if (window.__ntRub) return;
  const DEF = { goodnotes: 1, onenote: 1, apple: 2 };   /* 2＝塗完筆要停一下才擦（Apple 的做法）；Note Things、Samsung、Notability 官方說明沒有，預設關 */
  const app = () => { try { return localStorage.getItem('nt_gest') || 'own'; } catch (e) { return 'own'; } };
  const on = k => { let v = null; try { v = localStorage.getItem('nt_rub_' + k); } catch (e) {} return v === null ? !!DEF[k] : v === '1'; };
  const toggle = k => { const v = !on(k); try { v === !!DEF[k] ? localStorage.removeItem('nt_rub_' + k) : localStorage.setItem('nt_rub_' + k, v ? '1' : '0'); } catch (e) {} return v; };
  window.__ntRub = { on, toggle, name: '塗一塗擦掉', row: k => [DEF[k] === 2 ? '筆來回塗，停一下' : '筆快速來回塗、轉圈', '擦掉底下的字'] };
  if (window.LINE_PAGE !== 'notes') return;

  /* ---------- 這一筆花多久、最後停了多久（用筆真正的時間，不受畫面卡住影響） ---------- */
  let T = null;
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') T = { id: e.pointerId, t0: e.timeStamp, x: e.clientX, y: e.clientY, tm: e.timeStamp, len: 0, up: 0 }; }, true);
  const step = e => { if (!T || e.pointerId !== T.id) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const p of L.length ? L : [e]) { const d = Math.hypot(p.clientX - T.x, p.clientY - T.y); if (d > 3) { T.len += d; T.x = p.clientX; T.y = p.clientY; T.tm = p.timeStamp; } } };
  addEventListener('pointermove', step, true); addEventListener('pointerup', e => { if (T && e.pointerId === T.id) T.up = e.timeStamp; }, true);

  /* ---------- 幾何 ---------- */
  const even = (P, n) => { let L = 0; const D = [0]; for (let i = 1; i < P.length; i++) D.push(L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)); if (!L) return { p: [P[0]], L: 0 }; const o = []; let j = 1; for (let i = 0; i <= n; i++) { const d = L * i / n; while (j < P.length - 1 && D[j] < d) j++; const f = (d - D[j - 1]) / (D[j] - D[j - 1] || 1), a = P[j - 1], b = P[j]; o.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); } return { p: o, L }; };
  const hull = P => { const S = [...P].sort((a, b) => a.x - b.x || a.y - b.y), c = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(S), ...half(S.reverse())]; };
  const area = h => Math.abs(h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
  /* 離外框多遠：正的在裡面 */
  const depth = (h, p) => { let m = 1e9; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l) m = Math.min(m, ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / l); } return m; };
  /* 來回幾次：試十二個方向，取來回最多的；每一趟要走過整體寬度的一半以上才算 */
  function sweeps(p) {
    let best = { n: 0, ext: 0, at: [] };
    for (let k = 0; k < 12; k++) {
      const c = Math.cos(k * Math.PI / 12), s = Math.sin(k * Math.PI / 12), v = p.map(q => q.x * c + q.y * s), lo = Math.min(...v), hi = Math.max(...v), H = (hi - lo) * .5; if (!H) continue;
      let d = 0, e = 0, a = 0, b = 0, at = []; for (let i = 1; i < v.length; i++) {
        if (!d) { if (v[i] > v[b]) b = i; if (v[i] < v[a]) a = i; if (v[b] - v[a] > H) { d = b > a ? 1 : -1; e = i; } continue; }
        if ((v[i] - v[e]) * d > 0) e = i; else if ((v[e] - v[i]) * d > H) { at.push(e); d = -d; e = i; } }
      if (at.length > best.n) best = { n: at.length, ext: hi - lo, at };
    }
    return best;
  }
  const cross = (a, b, c, d) => { const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  /* 底下那一筆自己就是塗黑、陰影線：再塗一層是加深，不是要擦 */
  function shade(P) { if (P.length < 12) return false; const { p, L } = even(P, 160), w = sweeps(p); if (w.n < 5) return false; const A = area(hull(p)); if (L / Math.sqrt(A || 1) > 11) return true; let s = 0; for (let i = 1; i < w.at.length; i++) { const a = p[w.at[i - 1]], b = p[w.at[i]]; let l = 0; for (let j = w.at[i - 1]; j < w.at[i]; j++) l += Math.hypot(p[j + 1].x - p[j].x, p[j + 1].y - p[j].y); if (Math.hypot(b.x - a.x, b.y - a.y) > l * .94) s++; } return s >= (w.at.length - 1) * .7; }

  /* 這一筆是不是在擦：回傳要擦掉的筆跡，不是就回傳空的 */
  function find(P, S, t) {
    if (P.length < 12) return []; const { p, L } = even(P, 240), w = sweeps(p); if (w.n < 4 || w.n / t < 5) return [];   /* 至少五趟、一秒五趟以上：慢慢畫的線圈、陰影線不算 */
    let h = hull(p); if (h.length < 3) return []; const A = area(h), xs = p.map(q => q.x), ys = p.map(q => q.y), bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (depth(h, { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length }) < 0) h = h.reverse();
    const mid = { x: (bx[0] + bx[2]) / 2, y: (bx[1] + bx[3]) / 2 }, thin = A / Math.max(bx[2] - bx[0], bx[3] - bx[1], 1), pad = Math.max(1.5, thin * .12), inn = p.filter(q => depth(h, q) > thin * .22).length / p.length;
    if (inn < .12 && w.n < 8) return [];   /* 中間是空的：在圈重點，不是在塗 */
    const hit = [], tiny = []; let X = 0, deep = 0, all = 0;
    for (const s of S) {
      const q = s.points; if (s.kind !== 'pen' || !q || !q.length) continue; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const u of q) { a = Math.min(a, u.x); b = Math.min(b, u.y); c = Math.max(c, u.x); d = Math.max(d, u.y); } if (c < bx[0] - pad || a > bx[2] + pad || d < bx[1] - pad || b > bx[3] + pad) continue;
      const e = even(q, 60), D = e.p.map(u => depth(h, u)), inside = D.filter(v => v > -pad).length / D.length; if (inside < .65) continue;   /* 大部分都在塗的範圍裡才擦；只碰到一角的長線、座標軸不動 */
      let n = 0; for (let i = 1; i < e.p.length; i++) for (let j = 1; j < p.length; j++) if (cross(e.p[i - 1], e.p[i], p[j - 1], p[j])) n++;
      if (!n) { const m = Math.max(3, thin * .22) ** 2; if (inside > .8 && e.p.filter(u => p.some(v => (u.x - v.x) ** 2 + (u.y - v.y) ** 2 < m)).length > e.p.length * .7) tiny.push(s); continue; }   /* 和塗的方向平行，沒有交叉：靠別筆確定是在擦之後，貼著的一起擦 */
      const k = shade(q); hit.push(s); if (k) continue; X += n; all += e.L; deep += e.L * D.filter(v => v > thin * .16).length / D.length;
    }
    if (X < 3 || deep < all * .35) return [];   /* 底下的線都貼著外圍：在幫畫好的框塗黑 */
    return [...hit, ...tiny];
  }

  /* 引擎放開筆時問一聲：true＝這一筆是在擦，不要留下來 */
  window.__ntScratch = (E, d) => { try {
    const k = app(); if (!on(k) || !T || !d || d.tool.tool !== 'pen' || d.from) return false; const hold = DEF[k] === 2; if (d.snapped && !hold) return false; if (hold && (T.up || performance.now()) - T.tm < 260) return false;
    const t = (T.tm - T.t0) / 1000; if (t < .2 || t > 6 || T.len < 90 || T.len / t < 350) return false;
    const g = E.doc.page(d.pageId); if (!g) return false; const R = find(d.points, window.__nqInk.V ? window.__nqInk.V(g) : g.strokes, t); if (!R.length) return false;
    E.doc.commit({ kind: 'strokes', removed: R, added: [] }); return true;
  } catch (e) { return false; } };
  window.__ntRub.find = find;
})();

/*NT_RUB_END*/
/* 操作風格的名稱和小動畫（12/27 Richard：正式版畫面不出現任何別家 App 名稱，但要看得懂是哪一種）
   設定（gest.js）和匯入（move.js）共用，畫面上的字只在這裡改。鍵是內部代號（nt_gest、nt_from），不可以顯示出來。
   n＝名稱，g＝最好認的動作，look＝那種 App 長什麼樣子，art＝自己畫的手勢小動畫。說明在 app/gest.md */
(() => {
  if (window.__ntStyle) return;
  const f = (x, y, c) => '<circle class="osF ' + c + '" cx="' + x + '" cy="' + y + '" r="5.500"/>', INK = 'M13 21c5-9 9-9 11-1s6 8 10-1 8-8 11 0 7 6 13-3';
  const PEN = (c, b) => '<g class="' + c + '"><path class="osW" d="m24 22 3-7.500 11-11 5 5-11 11z"/><path d="m24 22 3-7.500 11-11 5 5-11 11zM27 14.500l5 5"/>' + (b ? '<path class="osB" d="m33.500 13.500 3.500-3.500"/>' : '') + '</g>';
  const art = (k, s) => '<svg class="osA os-' + k + '" aria-hidden="true" viewBox="0 0 72 48" width="72" height="48" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><rect class="osP" x="1.500" y="1.500" width="69" height="45" rx="9"/><path class="osI" pathLength="1" d="' + INK + '"/>' + s + '</svg>';
  const S = {
    own: { n: 'Note Things', g: '筆尖按住不動，擦掉', look: '原本的操作', art: art('own', '<circle class="osR" cx="24" cy="21" r="8"/>' + PEN('osN')) },
    goodnotes: { n: '雙點', g: '兩指點兩下，復原', look: '上方一排工具，有分頁標籤', art: art('two', f(29, 36, 'osT2') + f(44, 34, 'osT2')) },
    samsung: { n: '側鍵', g: '按住筆的側鍵，擦掉', look: '平板內建的筆記（安卓）', art: art('side', PEN('osM', 1)) },
    notability: { n: '單點', g: '兩指點一下，復原', look: '一條長長往下捲的紙', art: art('one', f(29, 36, 'osT1') + f(44, 34, 'osT1')) },
    apple: { n: '三指滑', g: '三指往左滑，復原', look: '平板內建的筆記（iPad）', art: art('swipe', '<g class="osS">' + f(34, 37, '') + f(47, 34, '') + f(60, 37, '') + '</g>') },
    onenote: { n: '塗抹', g: '筆來回塗，擦掉', look: '左邊一排分頁，紙沒有邊界', art: art('rub', '<path class="osZ" pathLength="1" d="m13 27 7-15 4 17 7-18 5 18 6-18 5 17 6-16 4 13"/>') }
  };
  /* 只播三次就停在原本的樣子，不會一直耗電；不用 opacity（筆記頁的省效能程式會改寫它） */
  const css = document.createElement('style'); css.id = 'ntOpCss';
  css.textContent = `.osA{display:block;flex:none;overflow:hidden}.osP{stroke-opacity:.28}.osI{stroke-width:2.4}.osF{fill:currentColor;fill-opacity:.32;stroke:none}.osW{fill:var(--osBg,#fff);stroke:none}.osB{stroke-width:4.500}.osZ{stroke-opacity:.5;stroke-width:3.400}.osR{stroke-opacity:.4}
  .osA :is(.osF,.osR){transform-box:fill-box;transform-origin:center}.osI,.osZ{stroke-dasharray:1 2}
  @media(prefers-reduced-motion:no-preference){.osA *{animation:0s cubic-bezier(.28,.4,.1,1) .5s 3}
  .osA .osI{animation-name:osGone;animation-duration:3s}.osA .osT1{animation-name:osTap1;animation-duration:3s}.osA .osT2{animation-name:osTap2;animation-duration:3s}.osA .osS{animation-name:osSwipe;animation-duration:3s}.osA .osM{animation-name:osRun;animation-duration:3s}.osA .osR{animation-name:osRing;animation-duration:3s}.osA .osZ{animation-name:osRub;animation-duration:3s;animation-timing-function:linear}}
  
  
  
  
  
  
  `;
  (document.head || document.documentElement).append(css);
  window.__ntStyle = k => S[k] || S.own; window.__ntStyle.keys = Object.keys(S);
})();

/* 熟悉的手勢（12/27 Richard：第一次打開先問原本用哪個筆記 App，手勢照舊；之後在設定改）。說明與來源在 app/gest.md
   nt_gest = own｜goodnotes｜samsung｜notability｜apple｜onenote（沒有＝own，和以前完全一樣）
   筆記頁：聽手指、套用；學習頁：設定裡的「筆記操作」。開場畫面放一個空的 <div data-nt-gest>，這裡看 nt_from（選到的 App）自己填。
   「塗一塗擦掉」獨立在 app/scratch.js，可以整個拿掉；「畫圈就選取」不做：這兩個手勢有專利訴訟（gest.md）。 */
(() => {
  if (window.__ntGest) return;
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const AND = /Android/.test(navigator.userAgent);
  /* tb＝工具列多放哪幾顆；pp＝紙張面板最前面放哪幾種（都是引擎自己畫的線）。two／three＝幾指點幾下；swipe＝三指左右滑；four＝四指點一下收起工具列；back＝擦完自動換回筆。只放官方說明查得到的。這裡的鍵只是內部代號，畫面上的名稱和小動畫在 app/opstyle.js */
  const P = {
    own: {},
    goodnotes: { two: 2, three: 2, tb: ['tape', 'shape', 'text', 'laser', 'note', 'zoom', 'ruler'], pp: ['blank', 'dots', 'grid', ['lines', 24], ['lines', 36], 'cornell'] },
    samsung: { spen: 1, tb: ['note', 'conv', 'text', 'zoom', 'shape'], pp: ['blank', ['lines', 28], ['lines', 40], 'grid', 'dots', 'staff'] },
    notability: { two: 1, three: 1, swipe: 1, four: 1, back: 1, tb: ['tape', 'text', 'zoom', 'note', 'ruler', 'laser'], pp: ['blank', ['lines', 30], 'grid', 'dots', ['grid', 40], ['dots', 40]] },
    apple: { swipe: 1, tb: ['ruler', 'text', 'conv'], pp: ['blank', ['lines', 24], ['lines', 34], ['lines', 46], ['grid', 22], ['grid', 40]] },
    onenote: { tb: ['shape', 'text', 'ruler', 'laser'], pp: ['blank', ['lines', 24], ['lines', 34], ['grid', 18], ['grid', 28], ['grid', 44]] }
  };
  const I = d => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const TL = { shape: ['形狀'],   /* 引擎本來就有，平常收在「更多」 */
    text: ['文字方塊', I('<path d="M5 7V5h14v2M12 5v14M9.500 19h5"/>'), () => window.__nqTextBox()],
    ruler: ['直尺', I('<path d="M3.500 15.500 15.500 3.500l5 5-12 12z"/><path d="m7 12 2 2M10 9l2.500 2.500M13 6l2 2"/>'), () => window.__nqToolbox('ruler')],
    laser: ['雷射筆', I('<path d="m4 20 8.500-8.500"/><circle cx="15.500" cy="8.500" r="2"/><path d="M15.500 2.800v1.400M21.200 8.500h-1.400M19.500 4.500l-1 1M19.500 12.500l-1-1"/>'), () => window.__nqLaserSet(!H.classList.contains('nq-laser'))],
    conv: ['手寫轉文字', I('<path d="M4 7V5h10v2M9 5v12M6.500 17h5"/><path d="M15 12.500c1.500-1.200 2.600-1.200 3.400 0 .7 1-.3 2.600-1.900 3.500h3"/>'), () => window.__nqToolbox('text')],
    tape: ['膠帶', I('<path d="M3 9h18v6H3z"/><path d="m7 15 4-6M12 15l4-6"/>'), () => window.__nqStick.tape()],
    note: ['便利貼', I('<path d="M4.500 4.500h15v9.500l-5.500 5.500H4.500z"/><path d="M19.500 14H14v5.500M8 9h8"/>'), () => window.__nqStick.note()],
    zoom: ['放大書寫', I('<rect x="3" y="10.500" width="18" height="10" rx="2.500"/><path d="M6.500 16.500c1.300-3.200 2.700-3.200 3.400-.6s2 2.600 3.200-.4M14.500 3.500H21v3.300h-6.500z"/>'), () => window.__nqZoom()],
    table: ['表格', I('<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M3.500 10h17M3.500 14.500h17M9.500 5v14M15 5v14"/>'), () => window.__nqInsert.table()],
    axes: ['座標軸', I('<path d="M5 20V4M5 4 3 6.500M5 4l2 2.500M4 19h17M21 19l-2.500-2M21 19l-2.500 2"/>'), () => window.__nqInsert.axes()] };
  /* 工具列上本來就有、收在「更多」裡的鍵：釘上去時按下＝代按原本那顆 */
  const VIA = { snap: '框選截圖', stamp: '印章', paper: '紙張', calc: '計算機', review: '複習' }; for (const k in VIA) TL[k] = [VIA[k], '', () => press(VIA[k])];
  /* 平常就在上面的；筆、橡皮擦、插入圖片、更多固定，不給拿掉 */
  const STD = { hl: '螢光筆', lasso: '套索', ai: 'AI 筆', undo: '復原', redo: '重做' }, SK = Object.keys(STD);
  const navEl = () => document.querySelector('main > nav[aria-label="工具列"]'), press = l => { const b = navEl() && navEl().querySelector('button[aria-label="' + l + '"]'); if (!b) return; H.classList.add('nq-moreopen'); b.click(); setTimeout(() => H.classList.remove('nq-moreopen'), 400); };
  const H = document.documentElement, PN = { blank: '空白', dots: '點格', grid: '方格', lines: '橫線', cornell: '康乃爾', staff: '五線譜' };
  const cur = () => { const k = get('nt_gest', 'own'); return P[k] ? k : 'own'; };
  /* 釘在上方的：每種操作各記一份 nt_pin_<App>；沒改過＝現在的樣子加上那個 App 才有的（預設版一顆都不多） */
  const def = k => [...SK, ...(P[k].tb || [])], mine = k => { try { const a = JSON.parse(get('nt_pin_' + k, 'null')); return Array.isArray(a) ? a.filter(x => STD[x] || TL[x]) : null; } catch (e) { return null; } }, pinned = k => mine(k) || def(k);
  const pin = x => { const k = cur(), a = x == null ? null : pinned(k).includes(x) ? pinned(k).filter(y => y !== x) : [...pinned(k), x]; put('nt_pin_' + k, a && [...a].sort().join() !== def(k).sort().join() ? JSON.stringify(a) : null); pins(); redraw(); }, redraw = () => document.querySelectorAll('.ntGe').forEach(e => e.__draw && e.__draw());
  const set = k => { if (!P[k]) return; put('nt_gest', k); apply(); document.querySelectorAll('.ntGe').forEach(e => e.__draw && e.__draw()); };
  const rows = k => { const p = P[k], L = [], t = n => n > 1 ? '點兩下' : '點一下';
    if (p.two) L.push(['兩指' + t(p.two), '復原']); if (p.three) L.push(['三指' + t(p.three), '重做']); if (k === 'own') L.push(['三指點一下', '重做']);
    if (p.swipe) L.push(['三指往左、往右滑', '復原、重做']); if (p.four) L.push(['四指點一下', '收起工具列']);
    if (AND) L.push(['按住筆側鍵', '橡皮擦']); if (k === 'own') L.push(['筆尖按住不動', '橡皮擦']);
    if (p.back) L.push(['擦完', '自動換回筆']); const R = window.__ntRub; if (R && R.on(k)) L.push(R.row(k)); L.push(['畫完停住', '變成標準形狀']); L.push(['兩指', '縮放、移動']); if (p.tb) L.unshift(['工具列多了', p.tb.map(k => TL[k][0]).join('、')]); return L; };

  /* ---------- 套用到筆記引擎 ---------- */
  function apply() {
    const M = window.__hnqSet; if (!M) return; const k = cur(), on = get('nt_gest_on', 'own');
    if (k !== 'own' && on === 'own') { const s = M.get(); put('nt_gest_old', JSON.stringify({ e: s.eraserSwitch, t: s.gestures.threeFingerTap, c: get('nqp:spenClick', ''), h: get('nqp:spenHold', '') })); }
    if (k === 'own') { if (on === 'own') return kit(k); let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {}
      M.set(s => ({ ...s, eraserSwitch: o.e || 'hold', gestures: { ...s.gestures, threeFingerTap: o.t || 'redo' } })); put('nqp:spenClick', o.c || null); put('nqp:spenHold', o.h || null); put('nt_gest_old', null); }
    else { const s = M.get(); if (s.eraserSwitch !== 'button' || s.gestures.threeFingerTap !== 'none') M.set(s => ({ ...s, eraserSwitch: 'button', gestures: { ...s.gestures, threeFingerTap: 'none' } }));   /* 三指改由這裡判斷，引擎那個關掉，不然會做兩次 */
      let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {} put('nqp:spenClick', P[k].spen ? 'off' : o.c || null); put('nqp:spenHold', P[k].spen ? 'eraser' : o.h || null); }
    put('nt_gest_on', k); kit(k);
  }

  /* ---------- 工具列和紙張：只多放他原本那個 App 有的，圖示和線都是我們自己的 ---------- */
  function kit(k) {
    const p = P[k], M = window.__hnqSet, n = {};
    const L = (p.pp || []).map(x => { const [t, sp] = Array.isArray(x) ? x : [x, 28]; n[t] = (n[t] || 0) + 1; return [t, sp]; }), many = t => n[t] > 1, seen = {};
    const add = L.map(([t, sp]) => { seen[t] = (seen[t] || 0) + 1; return { id: 'g-' + t + sp, name: PN[t] + (many(t) ? (n[t] === 2 ? ['窄', '寬'] : ['窄', '中', '寬'])[seen[t] - 1] : ''), paper: { color: '#ffffff', pattern: t, spacing: sp, lineColor: '#8e8e99', lineOpacity: .35 } }; });
    const s = M.get(), old = s.paperPresets, want = [...add, ...old.filter(q => !String(q.id).startsWith('g-'))];   /* 他自己存的紙張一張都不動 */
    if (JSON.stringify(old.map(q => q.id)) !== JSON.stringify(want.map(q => q.id))) M.set(x => ({ ...x, paperPresets: want }));
    for (const e of document.querySelectorAll('#nqGest .r')) if (e.firstChild.textContent === '按住筆尖不動') e.style.display = k === 'own' ? '' : 'none';   /* 選了別家就沒有這個手勢，小卡也不要寫 */
    pins();
  }
  /* 放得下幾顆就放幾顆，其他左右滑。左上切換鍵加原本的工具列約 980，一顆 50，筆盒每多一支筆 34；拿下一顆就多一個位置。
     直拿或小平板本來就會排成兩排（notes-ui 的 lnR2），工具列自己一排，扣掉切換鍵約 312 再算 */
  const room = (off, want) => { const nav = navEl(), v = nav && nav.dataset.side && nav.dataset.side !== 'top'; if (v) return 0; const w = innerWidth - 975 + 50 * off - 34 * Math.max(0, document.querySelectorAll('#nqPB .pbt').length - 5), f = x => Math.max(0, Math.floor(x / 50)), a = f(w); return a >= want || innerWidth >= 1100 ? a : f(w + 279); };
  function pins() {
    const nav = navEl(); if (!nav) return; const all = pinned(cur()), off = SK.filter(x => !all.includes(x)), n = room(off.length, all.filter(x => TL[x]).length), x0 = n ? all.filter(x => TL[x] && (x !== 'shape')) : [], shp = all.includes('shape') && (x0.length ? n > 1 : n > 0), w = x0, k = shp ? ['shape', ...x0] : x0, mo = nav.querySelector('#nqMore'); let s = document.getElementById('ntPin'); H.classList.toggle('ntShp', shp); H.dataset.ntTb = k.join(' '); H.dataset.ntOff = off.join(' '); H.classList.toggle('ntOwn', cur() === 'own');
    /* 拿下來的收進「更多」，排最前面 */
    const mx = window.__nqMoreExtra; if (mx) { const key = off.join(); if (mx.k !== key) { mx.k = key; for (let i = mx.length; i--;) if (mx[i][0].startsWith('__s_')) mx.splice(i, 1); mx.unshift(...off.map(x => { const b = nav.querySelector('button[aria-label="' + STD[x] + '"]'); return ['__s_' + x, STD[x], b ? b.innerHTML : '', () => press(STD[x])]; })); } }
    if (!w.length) { if (s) s.remove(); return; } const fit = Math.max(1, n - (shp ? 1 : 0));
    if (!s) { s = document.createElement('span'); s.id = 'ntPin'; }
    if (s.dataset.k !== w.join()) { s.dataset.k = w.join(); w.forEach(x => { if (VIA[x]) { const b = nav.querySelector('button[aria-label="' + VIA[x] + '"]'); if (b) TL[x][1] = b.innerHTML; } }); s.replaceChildren(...w.map(x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.dataset.p = x; b.setAttribute('aria-label', TL[x][0] + (VIA[x] ? '（上方）' : '')); b.innerHTML = TL[x][1]; b.onclick = e => { e.stopPropagation(); if (x !== 'laser') window.__nqLaserSet && H.classList.contains('nq-laser') && window.__nqLaserSet(false); TL[x][2](); lit(); setTimeout(lit, 400); }; return b; })); }
    s.style.setProperty('--n', Math.min(fit, w.length)); s.classList.toggle('more', w.length > fit); if (s.parentElement !== nav) nav.insertBefore(s, mo); /* 「更多」還沒長出來也先放，順序看 order，不用等下一輪 */ lit();   /* 釘得比放得下的多：這一段可以左右滑 */
  }
  const lit = () => { const s = document.getElementById('ntPin'); if (!s) return; const R = document.getElementById('nqRuler'), on = { ruler: !!(R && R.classList.contains('on')), laser: H.classList.contains('nq-laser'), tape: !!(window.__nqStick && window.__nqStick.armed), zoom: !!(window.__nqStick && window.__nqStick.zoomed) }; for (const b of s.children) if (b.dataset.p in on) { b.classList.toggle('on', on[b.dataset.p]); b.setAttribute('aria-pressed', on[b.dataset.p]); } };

  /* ---------- 手指：剛寫完、手掌、不是同時落下的都不算 ---------- */
  if (window.LINE_PAGE === 'notes') {
    let G = null, last = null, penT = -1e9, penOn = false, rub = false; const act = a => window.__nqAct && window.__nqAct(a);
    const paper = e => { const E = window.__hnqEditor && window.__hnqEditor(); return !!(E && E.host && e.target && e.target.tagName === 'CANVAS' && E.host.contains(e.target)); };
    const TAP = 350, GAP = 450;
    addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') { if (e.pointerType === 'pen') { penOn = true; penT = performance.now(); if (G) G.ok = false; last = null; } rub = paper(e) && !!P[cur()].back; return; }
      if (cur() === 'own' || !paper(e)) return; const now = performance.now();
      if (!G) G = { t: now, on: new Map(), max: 0, ok: !penOn && now - penT > 700, far: false };
      if (now - G.t > 250 || (e.width || 0) > 38 || (e.height || 0) > 38) G.ok = false;
      G.on.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); G.max = Math.max(G.max, G.on.size);
      if (G.ok && G.max >= 3 && P[cur()].swipe) G.hold = true;
    }, true);
    addEventListener('pointermove', e => {
      if (e.pointerType === 'pen') { penT = performance.now(); return; } if (!G) return; const f = G.on.get(e.pointerId); if (!f) return;
      f.x = e.clientX; f.y = e.clientY; if (Math.hypot(f.x - f.x0, f.y - f.y0) > 12) G.far = true;
      if (G.hold && G.ok) e.stopPropagation();   /* 三指滑動時頁面不要跟著跑 */
    }, true);
    const up = e => {
      if (e.pointerType !== 'touch') {
        if (e.pointerType === 'pen') { penOn = false; penT = performance.now(); }
        if (rub) { rub = false; const U = window.__hnqUI, sw = window.__nqSpenState && window.__nqSpenState().swapped; if (U && U.get().tool === 'eraser' && !sw) setTimeout(() => U.get().tool === 'eraser' && U.set(s => ({ ...s, tool: s.lastInkTool || 'pen' })), 0); }
        return; }
      if (!G) return; const f = G.on.get(e.pointerId); if (!f) return; if (e.type === 'pointercancel') G.ok = false;
      G.all = (G.all || []).concat({ x: f.x - f.x0, y: f.y - f.y0 }); G.on.delete(e.pointerId); if (G.on.size) return;
      const g = G, now = performance.now(), p = P[cur()], dt = now - g.t; G = null; if (!g.ok || g.max < 2) { last = null; return; }
      if (!g.far && dt < TAP) {
        const n = g.max, need = n === 2 ? p.two : n === 3 ? p.three : n === 4 ? p.four : 0, a = n === 2 ? 'undo' : n === 3 ? 'redo' : 'toggleToolbar'; if (!need) { last = null; return; }
        if (need === 1 || (last && last.n === n && g.t - last.t < GAP)) { last = null; act(a); } else last = { n, t: now };
        return; }
      last = null;
      if (g.max === 3 && p.swipe && dt < 700 && g.all.length === 3) { const d = Math.sign(g.all[0].x); if (g.all.every(q => q.x * d > 50 && Math.abs(q.x) > 2 * Math.abs(q.y))) act(d < 0 ? 'undo' : 'redo'); }
    };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    /* 拿雷射筆時改按別的工具＝收起雷射筆；引擎重畫工具列會把這幾顆拿掉，補回去 */
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('main > nav[aria-label="工具列"] button._tool_f8zd9_13,main > nav .pbt'); if (b && H.classList.contains('nq-laser') && !H.classList.contains('nq-laserpen')) window.__nqLaserSet(false); setTimeout(lit, 60); }, true);
    setInterval(() => { if (!document.hidden) pins(); }, 1500); addEventListener('resize', () => pins());
    let n = 0; const boot = setInterval(() => { if (window.__hnqSet) { clearInterval(boot); apply(); } else if (++n > 200) clearInterval(boot); }, 150);
  }
  addEventListener('storage', e => { if (e.key && e.key.startsWith('nt_pin_')) { if (window.LINE_PAGE === 'notes') pins(); redraw(); } if (e.key === 'nt_gest') { apply(); document.querySelectorAll('.ntGe').forEach(x => x.__draw && x.__draw()); } });

  /* ---------- 畫面：選一個，下面列出會有的手勢 ---------- */
  const css = document.createElement('style'); css.id = 'ntGeCss';
  css.textContent = `.ntGe{text-align:left}.ntGe .ntGeC{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}
  html body .ntGe.ntGe .ntGeC button{all:unset;box-sizing:border-box;min-height:44px;padding:0 18px;border-radius:22px;display:inline-flex;align-items:center;font-size:15px;font-weight:500;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));-webkit-tap-highlight-color:transparent;transition:scale .15s}
.ntGeP{margin:4px 0 18px}.ntGeP>b{display:block;font-size:15px;font-weight:600;margin:0 0 8px}html body .ntGe.ntGe .ntGeR{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;margin:-6px 0 0 -4px;border-radius:22px;font-size:15px;cursor:pointer;text-decoration:underline;text-underline-offset:4px}html body .ntGe.ntGe .ntGeR[hidden]{display:none}html body .ntGe.ntGe .ntGeC button:is([aria-checked=true],[aria-pressed=true]):not(#_#_#_#_){font-weight:600;background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important}
  html body .ntGe.ntGe .ntGeC button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}
  .ntGe dl{margin:0;display:grid;grid-template-columns:max-content 1fr;font-size:15px;line-height:1.5}.ntGe dt,.ntGe dd{margin:0;padding:10px 0;border-top:1px solid var(--gdFl,rgba(127,127,127,.22))}.ntGe dt{padding-right:28px;font-weight:600}.ntGe dt:first-of-type,.ntGe dd:first-of-type{border-top:0}
  .ntGe .ntGeS{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,232px),1fr));gap:10px;margin:6px 0 20px}
  html body .ntGe.ntGe .ntGeS button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;min-height:72px;padding:10px 14px 10px 10px;border-radius:20px;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));--osBg:var(--gdPanF,#f1f1f3);-webkit-tap-highlight-color:transparent;transition:scale .15s}
  .ntGeS span{min-width:0;font-size:15px;font-weight:600;line-height:1.35}.ntGeS i{font-style:normal;text-wrap:balance;display:block;margin-top:2px;font-size:13px;font-weight:400;line-height:1.4}
  html body .ntGe.ntGe .ntGeS button[aria-checked=true]:not(#_#_#_#_){background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important;--osBg:var(--gdM,#1d1d1f)}
  html body .ntGe.ntGe .ntGeS button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}`;
  if (window.LINE_PAGE === 'notes') { const B = 'main > nav[aria-label="工具列"]', T = 'html.lnN.ntShp ' + B + ':not([data-side=left]):not([data-side=right]):not(#_#_)';
    css.textContent += `#ntPin{order:12;display:flex;flex:none;align-items:center;width:calc(var(--n)*50px);overflow-x:auto;scrollbar-width:none;scroll-snap-type:x proximity}#ntPin::-webkit-scrollbar{display:none}#ntPin.more{-webkit-mask:linear-gradient(90deg,transparent 0,#000 12px calc(100% - 14px),transparent);mask:linear-gradient(90deg,transparent 0,#000 12px calc(100% - 14px),transparent)}html.lnN #ntPin>button{flex:none;width:44px!important;margin:0 3px!important;scroll-snap-align:center}
    ${SK.map(k => 'html[data-nt-off~=' + k + ']:not(.nq-moreopen) ' + B + ':not(#_#_#_) button[aria-label="' + STD[k] + '"]').join()}{display:none!important}
    ${Object.keys(TL).filter(k => k !== 'text').map(k => 'html[data-nt-tb~=' + k + '] #nqMoreM [data-l="' + (VIA[k] || { shape: '形狀', conv: '__text' }[k] || '__' + k) + '"]').join()}{display:none!important}
    html.ntOwn #nqImgMenu :is([data-a=table],[data-a=axes],[data-a=gest]),html:not(.ntOwn) #nqMoreM :is([data-l=__table],[data-l=__axes],[data-l=__gest]){display:none!important}
    @media(min-width:700px){html #nqMoreM.on,html #nqMoreM{display:grid;grid-template-columns:repeat(2,minmax(168px,1fr))}#nqMoreM button.sep{grid-column:1/-1}}html.lnN #ntPin>button.on{background:var(--gdF,rgba(127,127,127,.16))!important;border-radius:14px!important}
    ${T} button._tool_f8zd9_13[aria-label="形狀"]{width:44px!important;min-width:44px!important;opacity:1!important;visibility:visible;pointer-events:auto}`; }
  (document.head || document.documentElement).append(css);
  /* from：開場用，只給「原本的」和「Note Things」兩個選；不給就列出全部（設定） */
  function mount(el, from) {
    if (!el) return; el.classList.add('ntGe'); const keys = from && P[from] && from !== 'own' ? [from, 'own'] : Object.keys(P); if (from && P[from] && get('nt_gest_from') !== from) { put('nt_gest_from', from); set(from); }   /* 重畫時不要蓋掉他剛改選的 */
    el.innerHTML = '<div class="ntGeS" role="radiogroup" aria-label="筆記操作"></div><dl></dl>'; const c = el.firstChild, dl = el.children[1]; let pb = null, rb = null;
    if (!from) { pb = document.createElement('div'); pb.className = 'ntGeP'; pb.innerHTML = '<b>上方工具列</b><div class="ntGeC" role="group" aria-label="上方工具列"></div>'; const g = pb.lastChild; for (const x of [...SK, ...Object.keys(TL)]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.x = x; b.textContent = STD[x] || TL[x][0]; b.onclick = e => { e.stopPropagation(); pin(x); }; g.append(b); } const r = document.createElement('button'); r.type = 'button'; r.className = 'ntGeR'; r.textContent = '恢復預設'; r.onclick = e => { e.stopPropagation(); pin(null); }; pb.append(r); dl.before(pb);
      if (window.__ntRub) { rb = document.createElement('div'); rb.className = 'ntGeP'; rb.innerHTML = '<b>筆的手勢</b><div class="ntGeC"><button type="button" data-rub></button></div>'; const b = rb.querySelector('button'); b.textContent = window.__ntRub.name; b.onclick = e => { e.stopPropagation(); window.__ntRub.toggle(cur()); redraw(); }; dl.before(rb); } }
    keys.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'radio'); const s = window.__ntStyle(k); b.setAttribute('aria-label', s.n + '：' + s.g + '。' + s.look); b.innerHTML = s.art + '<span>' + s.n + '<i>' + s.look + '</i></span>'; b.onclick = e => { e.stopPropagation(); set(k); const v = b.firstChild; v.replaceWith(v.cloneNode(true)); /* 選了就再示範一次 */ }; c.append(b); });
    el.__draw = () => { const k = cur(); [...c.children].forEach(b => b.setAttribute('aria-checked', b.dataset.k === k)); if (pb) { const a = pinned(k); pb.querySelectorAll('[data-x]').forEach(b => b.setAttribute('aria-pressed', a.includes(b.dataset.x))); pb.lastChild.hidden = !mine(k); } if (rb) rb.querySelector('button').setAttribute('aria-pressed', window.__ntRub.on(k)); dl.replaceChildren(...rows(k).filter(x => !pb || x[0] !== '工具列多了').flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); };
    el.__draw();
  }
  /* 開場、「從其他 App 搬過來」（app/move.js）留的空位：一出現就填。用動畫事件偵測，不必一直盯著整頁 */
  css.textContent += '[data-nt-gest]:empty{display:block;min-height:1px;animation:ntGeIn .01s!important}[data-nt-gest]{margin-top:22px}';
  addEventListener('animationstart', e => { if (e.animationName === 'ntGeIn' && get('nt_from')) mount(e.target, get('nt_from')); }, true);
  window.__ntGest = { mount, set, cur, pin, pins, lit: () => lit(), pinned: () => pinned(cur()), apps: Object.keys(P) };

  /* ---------- 設定：平板的學習頁（筆記頁在旁邊那一頁）；手機沒有筆記頁，不放 ---------- */
  if (window.LINE_PAGE === 'learn' && parent !== window) {
    let n = 0; const go = () => { const s = document.getElementById('settings'), a = s && s.querySelector('#u2Adv'); if (!a) { if (++n < 60) setTimeout(go, 500); return; }
      if (s.querySelector('.ntGestBlk')) return; const d = document.createElement('div'); d.className = 'ntGestBlk'; d.innerHTML = '<b>筆記操作</b><div></div>'; mount(d.lastChild); a.before(d); };
    setTimeout(go, 1500);
  }
})();

/* 翻頁滑桿：手指好抓、停得準、不擋筆（12/27 Richard：「讓手指更好地去滑動那個滑桿」「不要一點一點」「左側顯示第幾頁」）
   以前難拖的原因：
   1. 握把看起來只有 4 px 寬，手指要剛好按在那 44 px 高的一小段；按在旁邊（包括那些圓點）完全沒反應。
   2. 接觸面大於 32 px 就當手掌，拇指按下去常常超過；寫完 1.5 秒內也一律不理。
   3. 整條 30 px 寬都蓋在紙上：筆寫到紙邊，會變成跳頁。
   4. 上下兩端有一段拖了紙不動；頁數多的時候 1 頁只有十幾 px，停不準。
   現在：滑桿本身不接觸控（紙邊照樣能寫字），按下去時由這裡判斷是不是要拖。放開時對齊到標籤寫的那一頁。
   樣子在 notes-ui.js「捲動條」；位置換算只有一份，在 notes/index.html 的 range()。測試 node app/test/pageslide.js */
(() => {
  'use strict';
  const D = document, bar = D.getElementById('nqBar'), th = D.getElementById('nqThumb'); if (!bar || !th) return;
  const WIDE = 52, TALL = 26, PALM = 64, PEN = 500, SNAP = 60;   /* 手指離螢幕邊多遠內算；握把上下各多抓多少；多大算手掌；筆離開多久後手指才能拖；一頁在滑桿上不到幾 px 就對齊到頁 */
  const now = () => performance.now(), ed = () => { try { return window.__hnqEditor(); } catch (e) { return null; } }, kill = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  let d = null, penT = -1e9;
  const paper = t => t && t.tagName === 'CANVAS' && t.clientWidth > innerWidth / 2;   /* 上面蓋著面板、選單時不搶 */
  const go = y => { const e = ed(), g = window.__nqRange(), r = bar.getBoundingClientRect(); if (e && g) e.panBy(0, g.yMax - Math.max(0, Math.min(1, (y - r.top - d.grab) / Math.max(1, r.height - th.offsetHeight))) * g.span - e.cam.y); };
  function end(snap) {
    const o = d, e = ed(); d = null; bar.classList.remove('drag'); if (!snap || !o.moved || !e) return;
    /* 手指離開螢幕時會抖一下：最後 0.1 秒只動一點點，就用抖之前的那一頁 */
    const t = now(), k = o.log.filter(q => t - q[0] > 100).pop(), l = o.log[o.log.length - 1]; let i = e.pageIndex; if (k && l && Math.abs(l[1] - k[1]) < 10) i = k[2];
    const n = e.r.slots.length, z = e.r.slots[i]; if (!z || i === o.page || (bar.clientHeight - th.offsetHeight) / n >= SNAP) return;
    window.__nqCamTo({ ...e.cam, y: window.__nqTopY() - z.y * e.cam.scale });
  }
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') { penT = now(); if (d && d.touch) end(false); }
    if (d) { if (e.pointerType === 'touch') kill(e); return; }   /* 拖的時候另一根手指或手掌碰到紙，不要變成縮放 */
    const touch = e.pointerType === 'touch', L = document.documentElement.classList.contains('lnPL'), x = L ? e.clientX : innerWidth - e.clientX;
    if (x > WIDE || e.button || !paper(e.target) || !bar.classList.contains('on') || getComputedStyle(bar).visibility === 'hidden' || !ed()) return;
    const r = th.getBoundingClientRect(), more = touch ? TALL : 4, on = e.clientY >= r.top - more && e.clientY <= r.bottom + more;
    if (touch ? !on || !e.isPrimary || Math.max(e.width || 0, e.height || 0) > PALM || now() - penT < PEN : x > 20 || (!on && e.pointerType !== 'mouse')) return;
    kill(e); window.__nqCamStop && window.__nqCamStop(); try { bar.setPointerCapture(e.pointerId); } catch (q) {}
    d = { id: e.pointerId, touch, y: e.clientY, grab: on ? e.clientY - r.top : r.height / 2, page: ed().pageIndex, log: [], moved: false }; bar.classList.add('drag'); if (!on) { d.moved = true; go(e.clientY); }
  }, true);
  addEventListener('pointermove', e => {
    if (e.pointerType === 'pen') { penT = now(); if (d && d.touch) return end(false); }
    if (!d || e.pointerId !== d.id) return; kill(e); if (!d.moved) { if (Math.abs(e.clientY - d.y) < 4) return; d.moved = true; d.grab += e.clientY - d.y; }   /* 手只是放著不算拖；開始動的時候不跳 */
    go(e.clientY); d.log.push([now(), e.clientY, ed().pageIndex]); if (d.log.length > 60) d.log.splice(0, 30);
  }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (d && e.pointerId === d.id) { kill(e); end(t === 'pointerup'); } }, true);
  addEventListener('blur', () => { if (d) end(false); });
})();

/* 紙的上下緣：Vision Pro 那種化開（12/28 Richard：「模糊是希望有 vision pro 效果」「漸層與元件交互質感作用」「不要過於凸顯」「我說的漸層是黑或是白的那種上下的」）
   10:27 他說「一層一層、奇怪的跳動、沒有質感」。根因：
     一層一層＝以前用三張糊度不同的圖疊起來，交界看得到三個影子。現在只有一張，每個點自己有一個糊度，從 0 連續變大。
     跳動＝以前捲動時隔一格才畫（糊的比紙慢一格），又一次縮成四分之一，細筆畫時有時無。現在每一格都跟紙一起畫，原尺寸抓下來再一級一級濾過縮小。
   做法：把紙的上下兩段抓成一張小圖，交給顯示卡（WebGL）縮成一串越來越小的圖，每個點依糊度在相鄰兩級之間平滑取色。不用 backdrop-filter（寫字時每格都要重算）。
   糊度＝離上下邊多近＋離按鍵多近，合成同一個場，所以按鍵周圍和上下緣是連著的，不會各是一圈。
   顏色：越糊越飽和一點（墨水自己暈開），加一點點看不見的細粒子，漸層才不會出現色帶。紙的上下邊往紙裡面化；左右邊照樣筆直清楚（他說左右不加），紙的亮度不會漏到深色桌面（變一團白光，他不要）。
   寫字：按鍵和化開都維持原樣，不重畫、不變淡（10:11 他說的）。筆畫進來時，只有筆附近那一段讓開，模糊和漸層一起退，字才看得到、顏色才對；停筆 4 秒再慢慢合起來。
     以前看事件是不是落在畫布上，筆從紙中間畫進來時事件其實落在外層（引擎抓住了筆），所以沒有讓開，筆跡像被切斷（18:31 他說的）。
   黑或白的漸層也由這裡畫，曲線和 notes-ui.js #lnEd 一樣（那邊是還沒畫好、或沒有 WebGL 時用的）。關掉：localStorage nt_glass=0。測試 node app/test/edgeveil.js */
(() => {
  'use strict';
  { const X = 'html.lqN:not(#_#_#_#_#_#_#_#_)', st = document.createElement('style'); st.textContent = `${X} main > nav[aria-label="工具列"],${X} main > div.glass.solid:has(> button[aria-label="頁面總覽"]){background:none!important;box-shadow:none!important;border-color:transparent!important}${X} #nqAI{background:none!important;box-shadow:none!important;color:var(--lqOn)!important;outline:0!important}`; document.head.appendChild(st); }
  const D = document, H = D.documentElement, edg = window.__lnEdge; if (!edg) return; try { if (localStorage.getItem('nt_glass') === '0') return; } catch (e) {}
  /* 橫拿的螢幕矮，同樣的高度看起來佔很多：範圍收到七成、糊度也低一點（12/28 18:27 Richard：橫版太明顯，直版還好）。12/30 他說整體再不要那麼糊、但還是要有：糊度直拿 1→.68、橫拿 .7→.46，範圍不變，所以變化更緩、銜接更順。黑或白的漸層同一個比例，要和 notes-ui.js 的 lnW 一樣 */
  let TOP = 46, BOT = 40, GAIN = 1, GT = 116, GB = 92; const HALO = 14; const fit = () => { const w = edg.classList.contains('lnW'); [TOP, BOT, GAIN, GT, GB] = w ? [34, 30, .46, 100, 84] : [46, 40, .68, 116, 92]; return w; };   /* 1/1 Richard：玻璃後面不要有任何底。糊只留在畫面最邊邊，按鍵後面的字要清楚透過來 */
  const MORE = 48, N = 5, PN = 8;   /* 上下各多高；多抓一段才糊得到邊；按鍵外面多寬；縮幾級；最多幾顆按鍵 */
  /* 1/1（平板會卡）：以前一張和螢幕一樣大的畫布，捲動時每一格都要清掉、疊上去，中間八成是空的。現在上、下各一張，只有用得到的高度；
     抓紙的小畫布也各用各的，不會因為上下高度不同而每一格重開兩次。畫出來的每一點和以前一樣 */
  const cvs = [0, 1].map(() => { const c = D.createElement('canvas'); c.className = 'vb'; c.dataset.nqGhost = c.dataset.moGhost = '1'; return c; }), cv = cvs[0], srcs = [0, 1].map(() => { const c = D.createElement('canvas'); return [c, c.getContext('2d')]; }), sx = srcs[0][1], at0 = [0, 0], hh = [0, 0];   /* at0、hh：每張畫布在畫面上的起點和高 */
  const ed = () => { try { return window.__hnqEditor(); } catch (e) { return null; } }, now = () => performance.now();
  let W = 0, V = 0, DP = 1, lk = null, E = null, pills = [], aim = [], hT = 0, hB = 0, stale = true, penT = -1e9, tm = 0, mv = 0, G = null, rev = 0;

  /* ---- 顯示卡 ---- */
  const VS = 'attribute vec2 a;varying vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0.,1.);}', P = 'precision highp float;varying vec2 u;';
  /* 縮一半：先糊再縮（1331 的濾波，四次取樣就夠），細筆畫移動時亮度不會忽明忽暗 */
  const DOWN = P + 'uniform sampler2D s;uniform vec2 d;void main(){gl_FragColor=(texture2D(s,u+d)+texture2D(s,u-d)+texture2D(s,u+vec2(d.x,-d.y))+texture2D(s,u+vec2(-d.x,d.y)))*.25;}';
  /* 上下緣的漸層：按鍵那一段停在差不多六成，圖示才讀得到、後面的字也還在；再往裡平滑淡掉。t＝離邊多近（1 是最邊） */
  const GR = 'float gd(float t){t=clamp(t,0.,1.);return .5*smoothstep(0.,1.,t*2.)+.5*t*t;}', gr = t => { t = Math.min(1, Math.max(0, t)); const k = Math.min(1, t * 2); return .5 * k * k * (3 - 2 * k) + .5 * t * t; };
  /* 筆附近讓開的那一段：o＝左、右、讓開多少 */
  const HOLE = 'uniform vec3 o;float hole(float x){vec2 q=clamp(vec2(x-o.x+120.,o.y+120.-x)/120.,0.,1.);q=q*q*(3.-2.*q);return o.z*q.x*q.y;}';
  /* 化開：每個點依糊度在相鄰兩級之間平滑取色。只算一半大小（本來就是糊的，看不出來，省四分之三），糊度本身放在透明度那一格 */
  const MIX = P + `uniform sampler2D ${Array.from({ length: N }, (_, i) => 's' + (i + 1))};uniform vec2 v;uniform float a0,y0,sh,oh,eT,eB,ga;${HOLE}uniform vec3 bg;
    vec4 cub(sampler2D s,vec2 t,vec2 n){vec2 q=t*n-.5,f=fract(q),i=q-f,g=1.-f,w0=g*g*g/6.,w1=2./3.-.5*f*f*(2.-f),w2=2./3.-.5*g*g*(2.-g),w3=f*f*f/6.,a=w0+w1,b=w2+w3;vec2 A=(i-.5+w1/a)/n,B=(i+1.5+w3/b)/n;return (texture2D(s,A)*a.x+texture2D(s,vec2(B.x,A.y))*b.x)*a.y+(texture2D(s,vec2(A.x,B.y))*a.x+texture2D(s,B)*b.x)*b.y;}
    float ease(float t){t=clamp(t,0.,1.);return t*t*(3.-2.*t);}
    void main(){vec2 c=vec2(u.x*v.x,y0+u.y*oh),t=vec2(u.x,(c.y-a0)/sh);
      float e=ease(max(1.-c.y/eT,1.-(v.y-c.y)/eB));
      float f=e*ga*(1.-hole(c.x));if(f<.002){gl_FragColor=vec4(bg,0.);return;}
      float l=max(1.,pow(f,.8)*${N}.);vec2 n=vec2(v.x,sh);vec4 z=vec4(0.);
      ${Array.from({ length: N }, (_, i) => `{float w=max(0.,1.-abs(l-${i + 1}.));if(w>0.)z+=w*cub(s${i + 1},t,floor(n/${2 ** (i + 1)}.+.5));}`).join('')}
      float m=z.a;vec3 col=z.rgb/max(m,.004);col=clamp(mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.+.22*f),0.,1.);
      gl_FragColor=vec4(mix(bg,col,ease((m-.5)*2.)),f);}`;
  /* 上畫面：剛開始糊的那一小段和原尺寸的紙接起來，外面照紙的形狀切齊 */
  const OUT = P + `uniform sampler2D s,h;uniform float a0,y0,sh,oh;uniform vec2 pg;uniform vec3 bg;uniform float gh,vh,dp;uniform vec4 p[${PN}];uniform float r[${PN}];${GR}${HOLE}void main(){vec4 b=texture2D(h,vec2(u.x,1.-u.y));float y=y0+(1.-u.y)*oh,g=gd(1.-(y0>0.?vh-y:y)/gh);float H=hole(gl_FragCoord.x/dp);if(H>.001){vec2 c=vec2(gl_FragCoord.x/dp,y);for(int i=0;i<${PN};i++){if(p[i].z<1.)break;vec2 h=p[i].zw*.5,w=abs(c-p[i].xy-h)-h+r[i];H*=smoothstep(4.,44.,length(max(w,0.))+min(max(w.x,w.y),0.)-r[i]);}g*=1.-.92*H;}if(b.a<.003){gl_FragColor=vec4(bg*g,g);return;}   /* 正在寫的地方漸層讓開，看得清楚；按鍵旁邊不讓，圖示才讀得到 */
      
      vec4 q=texture2D(s,vec2(u.x,(y0+(1.-u.y)*oh-a0)/sh));float l=pow(b.a,.8)*${N}.,al=b.a<.003?0.:q.a*smoothstep(0.,.5,l)*clamp(gl_FragCoord.x-pg.x*dp+.5,0.,1.)*clamp(pg.y*dp-gl_FragCoord.x+.5,0.,1.);vec3 col=mix(q.rgb/max(q.a,.004),b.rgb,min(l,1.));
      col+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*(1.+2.*b.a)/255.;gl_FragColor=vec4(clamp(col,0.,1.)*al*(1.-g)+bg*g,al*(1.-g)+g);}`;
  /* 液態玻璃的按鍵（12/30，光學在 glass.js）：紙的那一小段已經抓在顯示卡上，按鍵範圍直接拿它折射，不必再抓一次，捲動時也不多傳任何東西。
     s0 是原尺寸，s1～s3 一級比一級糊：靠邊用清楚的（看得到線彎進來），中間用糊的（字才讀得到）。q.w＝這一顆有沒有顏色（AI 圓鍵） */
  const OPT = window.__ntOpt, GLASS = OPT && 'precision highp float;varying vec2 u;' + `uniform sampler2D s0,s1,s2,s3;uniform vec4 bx,r,q;uniform vec2 pg;uniform float vw,a0,sh,dp;uniform vec3 bg,pr,ve;${GR}${OPT}
    /* ka＝紙蓋了多少。桌面那半不畫任何底色，直接露出後面真的桌面（12/31 19:14 Richard：不要白霧，直接透明就好） */
    float ed1(float x,float w){return smoothstep(-w,w,x-pg.x)*smoothstep(-w,w,pg.y-x);}
    vec4 raw(vec2 p,float l){vec2 t=vec2(p.x/vw,(p.y-a0)/sh);vec4 c=l<=0.?texture2D(s0,t):l>=3.?texture2D(s3,t):l<1.?mix(texture2D(s0,t),texture2D(s1,t),l):l<2.?mix(texture2D(s1,t),texture2D(s2,t),l-1.):mix(texture2D(s2,t),texture2D(s3,t),min(l-2.,1.));return c;}
    vec4 at(vec2 p,float l,float w){return raw(p,l)*ed1(p.x,w);}
    vec4 at(vec2 p,float l){return at(p,l,.5/dp+exp2(l)*.8-.8);}
    void main(){vec2 p=bx.xy+vec2(u.x,1.-u.y)*bx.zw;float d=rb(p,r,q.x),s=rb(p-vec2(0.,6.),r,q.x),al=q.z,cv=clamp(.5-d*dp,0.,1.);if(d>=32.){gl_FragColor=vec4(0.);return;}
      /* 1/1 平板會卡：離邊 32 以外沒有影子、按鍵深處沒有光邊，後面的亮暗用不到就不取樣，畫出來一樣 */
      vec4 z=d<-13.?vec4(1.):(raw(p,3.)+raw(p+vec2(15.,5.),3.)+raw(p-vec2(15.,5.),3.)+raw(p+vec2(5.,-13.),3.)+raw(p-vec2(5.,-13.),3.))*.2*ed1(p.x,.5/dp);float Lz=dot(z.rgb+bg*(1.-z.a),vec3(.2126,.7152,.0722)),dk=1.-smoothstep(.3,.55,Lz),h=(d>-1.?mix(.46,.12,smoothstep(.1,.5,Lz)):0.)*(.72*exp(-pow(max(s,0.)/17.,2.)*2.2)+.28*exp(-max(d,0.)/2.2));
      if(cv<=0.){gl_FragColor=vec4(0.,0.,0.,h*al*(1.-smoothstep(24.,32.,d)));return;}
      float b=min(19.,r.w*.98);vec2 e=vec2(.6,0.),g=d<-b?vec2(0.):vec2(rb(p+e.xy,r,q.x)-rb(p-e.xy,r,q.x),rb(p+e.yx,r,q.x)-rb(p-e.yx,r,q.x));g=length(g)>1e-4?normalize(g):vec2(0.);
      float v=1.-clamp(-d/b,0.,1.),m=bend(v,b,17.),l=0.,ca=-1.;vec4 c;if(m>.4){vec4 x=at(p-g*m*.97,l),y=at(p-g*m,l),w=at(p-g*m*1.03,l);c=vec4(x.r,y.g,w.b,y.a);ca=at(p,0.,.5/dp).a;}else c=at(p,l);
      float f=v*v*v*v,hi=shine(g);
      /* 紙在這裡、但彎過來的是桌面：要蓋住底下的紙 */
      float A=max(c.a,ca);vec3 k=c.rgb+bg*max(0.,A-c.a);
      /* 上下緣的漸層也透過玻璃看得到，不然玻璃會比旁邊亮一塊，又像墊了底色 */
      float gr=gd(1.-(ve.z>.5?ve.y-p.y:p.y)/ve.x);k=k*(1.-gr)+bg*gr;A=A*(1.-gr)+gr;
      if(q.w>.5){float t=mix(.74,.46,smoothstep(.2,.95,v));k=mix(k,pr*(.99+.05*f),t);A=mix(A,1.,t);}
      float o=(1.-dk*.6)*.18*exp(-pow((d+.2)/.8,2.))*(1.-.6*hi);k*=1.-o;A+=o*(1.-A);o=mix(.10,.16,dk)*f*(1.-hi);k*=1.-o;A+=o*(1.-A);
      o=min(1.,smoothstep(-1.55,-.35,d)*hi*mix(.68,.56,dk)+exp(d/3.2)*hi*mix(.06,.08,dk));k=k*(1.-o)+o;A=A*(1.-o)+o;
      gl_FragColor=vec4(min(k,vec3(A))*cv,A*cv+h*(1.-cv))*al;}`;
  const lost = () => G.v.some(q => q.g.isContextLost());
  function boot() { const v = cvs.map(view); return v.every(Boolean) ? { v, ok: false } : null; }
  function view(cv) {
    const g = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!g) return null;
    const pr = fs => { const o = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) console.warn('veil', g.getShaderInfoLog(h)); g.attachShader(o, h); } g.bindAttribLocation(o, 0, 'a'); g.linkProgram(o); return g.getProgramParameter(o, g.LINK_STATUS) ? { o, l: new Proxy({}, { get: (c, k) => k in c ? c[k] : (c[k] = g.getUniformLocation(o, k)) }) } : null; };
    const down = pr(DOWN), mix = pr(MIX), out = pr(OUT), gls = GLASS ? pr(GLASS) : null; if (!down || !mix || !out) return null;
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.disable(g.BLEND); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const chain = () => Array.from({ length: N + 1 }, (_, i) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return { t, f: i ? g.createFramebuffer() : null, w: 0, h: 0 }; });
    return { g, down, mix, out, gls, c: chain(), h: chain()[1] };
  }
  const span = () => [[0, Math.min(V, hT + MORE), 0, hT], [Math.max(0, V - hB - MORE), Math.min(V, hB + MORE), V - hB, hB]];   /* 抓的起點、高；畫的起點、高 */
  /* 畫進一張小圖（大小變了才重開） */
  function into(g, b, w, h) { w = Math.max(1, Math.floor(w + .5)); h = Math.max(1, Math.floor(h + .5)); g.bindFramebuffer(g.FRAMEBUFFER, b.f); if (b.w !== w || b.h !== h) { b.w = w; b.h = h; g.bindTexture(g.TEXTURE_2D, b.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, b.t, 0); } g.viewport(0, 0, w, h); }
  /* 抓一段進顯示卡，縮成一串 */
  function feed(i, h) {
    const { g, down, c: L } = G.v[i], src = srcs[i][0]; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, L[0].t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); L[0].w = W; L[0].h = h; g.useProgram(down.o); g.uniform1i(down.l.s, 0);
    for (let k = 1; k <= N; k++) { const a = L[k - 1], b = L[k]; into(g, b, W / 2 ** k, h / 2 ** k); g.bindTexture(g.TEXTURE_2D, a.t); g.uniform2f(down.l.d, .75 / a.w, .75 / a.h); g.drawArrays(g.TRIANGLES, 0, 3); }
  }
  const rgb = () => { sx.save(); sx.setTransform(1, 0, 0, 1, 0, 0); sx.fillStyle = '#ddd'; sx.fillStyle = getComputedStyle(H).getPropertyValue('--v5bg').trim() || '#ddd'; const s = sx.fillStyle; sx.restore(); return s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255) : (s.match(/[\d.]+/g) || [221, 221, 221]).slice(0, 3).map(v => v / 255); };
  const holes = [0, 1].map(() => ({ a: 0, b: 0, ta: 0, tb: 0, v: 0, on: false, t: 0 }));   /* 上、下：現在的左右、要去的左右、讓開多少 */
  let bgc = [.87, .87, .87], side = [0, 9999];   /* 桌面顏色；紙的左右邊在哪裡 */
  /* 這一張要多高：化開的那段＋按鍵和它的影子。起點對齊 32，按鍵變形時不會每一格重開 */
  const SH = 38, half = p => p[1] + p[3] / 2 < V / 2 ? 0 : 1, big = p => p[3] > 90 && p[2] > 90;
  function room() { let a = hT, b = V - hB; for (const p of pills.concat(aim)) if (!big(p)) half(p) ? b = Math.min(b, p[1] - SH) : a = Math.max(a, p[1] + p[3] + SH); a = Math.min(V, Math.ceil(a / 32) * 32); b = Math.max(0, Math.floor(b / 32) * 32);
    [[0, a], [b, V - b]].forEach(([t, h], i) => { const c = cvs[i], w = Math.round(W * DP), d = Math.round(h * DP); if (hh[i] === h && at0[i] === t && c.width === w && c.height === d) return; at0[i] = t; hh[i] = h; c.width = w; c.height = d; c.style.top = t + 'px'; c.style.height = h + 'px'; }); }
  function draw() {
    if (!G || !G.ok || lost()) return; room(); const sp = span();
    sp.forEach(([a0, , y, o], i) => { const { g, mix, out, c, h } = G.v[i], l = mix.l, L = out.l, cv = cvs[i], q = holes[i], bind = (k, t) => { g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, t); }, at = u => { g.uniform1f(u.a0, a0); g.uniform1f(u.y0, y); g.uniform1f(u.sh, c[0].h); g.uniform1f(u.oh, o); g.uniform3f(u.o, q.a, q.b, q.v * q.v * (3 - 2 * q.v)); g.uniform3fv(u.bg, bgc); };
      g.activeTexture(g.TEXTURE0); g.useProgram(mix.o); g.uniform2f(l.v, W, V); g.uniform1f(l.eT, TOP + safe()); g.uniform1f(l.eB, BOT); g.uniform1f(l.ga, GAIN); into(g, h, W / 2, o / 2); for (let k = 1; k <= N; k++) { bind(k, c[k].t); g.uniform1i(l['s' + k], k); } at(l); g.drawArrays(g.TRIANGLES, 0, 3); g.activeTexture(g.TEXTURE0);
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(out.o); g.uniform1i(L.s, 0); g.uniform1i(L.h, 1); { const P4 = new Float32Array(PN * 4), R = new Float32Array(PN); pills.slice(0, PN).forEach((p, i) => { P4.set(p.slice(0, 4), i * 4); R[i] = p[4]; }); g.uniform4fv(L.p, P4); g.uniform1fv(L.r, R); } g.uniform2f(L.pg, side[0], side[1]); g.uniform1f(L.vh, V); g.uniform1f(L.dp, DP);
      bind(0, c[0].t); bind(1, h.t); g.viewport(0, Math.round((at0[i] + hh[i] - y - o) * DP), cv.width, Math.round(o * DP)); at(L); g.uniform1f(L.gh, i ? GB : GT + safe()); g.drawArrays(g.TRIANGLES, 0, 3); g.activeTexture(g.TEXTURE0); });
    drops(sp); edg.classList.add('gl');
  }

  /* 每一顆按鍵畫成玻璃。顏色跟著外觀，和 glass.js 的 tone() 一樣 */
  const rgb6 = v => { const m = /#(\w{6})/.exec(v || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16) / 255) : null; };
  const TK = () => ['gd', 'gdK', 'lnDk', 'lnMx'].map(c => H.classList.contains(c) ? 1 : 0).join('') + (H.dataset.lk || '') + (H.dataset.u2look || '');
  function tone() { const s = getComputedStyle(H), k = H.dataset.lk || '', dk = H.classList.contains('gdK') ? 1 : 0, p = k === 'paper' ? rgb6('#b8452f') : k ? rgb6(s.getPropertyValue('--gdLn')) || [.6, .5, .3] : rgb6(dk ? '#d9b873' : '#b98d3c'); H.style.setProperty('--lqOn', p[0] * .3 + p[1] * .59 + p[2] * .11 > .64 ? '#1c1710' : '#ffffff'); return { key: TK(), dk, pr: p }; }
  const files = () => { try { return !!window.__ntFiles.shown(); } catch (e) { return false; } }, away = () => { try { return parent !== window && (!parent.document.body.matches('.N,.Q,.S') || files()); } catch (e) { return false; } }, bar = () => { try { return parent !== window && parent.document.body.matches('.N,.Q') && !files() && !(parent.__ntLens && parent.__ntLens.nav && parent.__ntLens.nav()); } catch (e) { return false; } };
  const mine = on => { H.classList.toggle('lqN', on); try { if (parent !== window) parent.document.documentElement.classList.toggle('lqN', on && bar()); } catch (e) {} };
  function drops(sp) {
    const pc = window.__ntPace; if (!G.v[0].gls || pc && pc.cheap || !H.classList.contains('gd') || window.__ntLens && window.__ntLens.bars()) { if (lk) { lk = null; mine(false); } return; } if (!lk || lk.key !== TK()) lk = tone();
    for (let i = 0; i < 2; i++) { const { g, gls, c } = G.v[i], l = gls.l, t0 = at0[i], t1 = t0 + hh[i]; let any = false; for (const p of pills) { if (half(p) !== i || big(p)) continue;
      if (!any) { any = true; g.useProgram(gls.o); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.uniform1f(l.vw, W); g.uniform1f(l.dp, DP); g.uniform2f(l.pg, side[0], side[1]); g.uniform3fv(l.bg, bgc); g.uniform3fv(l.pr, lk.pr); for (let k = 0; k < 4; k++) { g.uniform1i(l['s' + k], k); g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, c[k].t); } g.uniform1f(l.a0, sp[i][0]); g.uniform1f(l.sh, c[0].h); g.uniform3f(l.ve, i ? GB : GT + safe(), V, i); }
      const x = Math.max(0, p[0] - SH), y = Math.max(t0, p[1] - SH), x1 = Math.min(W, p[0] + p[2] + SH), y1 = Math.min(t1, p[1] + p[3] + SH); if (x1 <= x || y1 <= y) continue; const a = Math.round(x * DP), b = Math.round((t1 - y1) * DP), w = Math.round((x1 - x) * DP), h = Math.round((y1 - y) * DP);
      g.viewport(a, b, w, h); g.uniform4f(l.bx, a / DP, t1 - (b + h) / DP, w / DP, h / DP); g.uniform4f(l.r, p[0] + p[2] / 2, p[1] + p[3] / 2, p[2] / 2, p[3] / 2); g.uniform4f(l.q, p[4], 0, (p[5] ?? 100) / 100, p[6] || 0); g.drawArrays(g.TRIANGLES, 0, 3); }
      if (any) { g.disable(g.BLEND); g.activeTexture(g.TEXTURE0); } }
    if (!H.classList.contains('lqN')) mine(true);
  }

  /* 浮在紙上的按鍵在哪裡（左上切換列在外框） */
  const PILL = ['main > nav[aria-label="工具列"]', 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])', '#nqAI', '._dock_l4mik_1 form'];
  function find() {
    const out = [], add = (e, fx, fy) => { if (!e) return; const r = e.getBoundingClientRect(), c = e.ownerDocument.defaultView.getComputedStyle(e); if (r.width < 8 || c.visibility === 'hidden') return; let al = 1; for (let q = e; q && q !== e.ownerDocument.body; q = q.parentElement) al *= +q.ownerDocument.defaultView.getComputedStyle(q).opacity; if (al < .05) return; const x = r.left - fx, y = r.top - fy; if (x > W || y > V || x + r.width < 0 || y + r.height < 0) return; out.push([x, y, r.width, r.height, Math.min(r.height / 2, parseFloat(c.borderTopLeftRadius) || 0), al * 100, e.id === 'nqAI' ? 1 : 0].map(Math.round)); };
    for (const s of PILL) add(D.querySelector(s), 0, 0); try { if (parent !== window) { let fx = 0, fy = 0; for (let q = frameElement; q; q = q.offsetParent) { fx += q.offsetLeft; fy += q.offsetTop; }   /* 用排版的位置，不用畫面上的：換頁進場時整頁在輕輕移動，照畫面量會以為切換列一直在動 */ const on = bar(); if (on) add(parent.document.getElementById('nav'), fx, fy); if (parent.document.documentElement.classList.contains('lqN') !== (on && H.classList.contains('lqN'))) mine(H.classList.contains('lqN')); } } catch (e) {}
    return out;
  }
  const safe = () => parseFloat(getComputedStyle(H).getPropertyValue('--lnS')) || 0;
  const reach = () => { const mid = V / 2; hT = Math.max(TOP, GT) + safe(); hB = Math.max(BOT, GB); for (const [, t, , h] of pills) { if (t + h / 2 < mid) hT = Math.max(hT, t + h + HALO); else hB = Math.max(hB, V - t + HALO); } hT = Math.ceil(Math.min(hT, mid)); hB = Math.ceil(Math.min(hB, mid)); };

  /* 筆跡那張只有引擎在捲動中（__glOn）才是空的、可以略過。不可以看它有沒有被 thin.js 藏起來：停下來的那一格這裡先畫、thin.js 才放回去，玻璃後面的字會不見（1/1 16:54 Richard） */
  /* 把紙的上下兩段照現在畫面上的樣子抓下來（紙、筆跡、捲動時用的整頁圖），只抓紙面 */
  /* 選單底下那一塊紙（glass.js 用）：q 已經移到畫面座標 */
  function grab(q, y, h) {
    const e = E; if (!e || !e.r.slots) return false; const b = e.r.paper.parentElement, k = e.cam.scale; q.fillStyle = `rgb(${bgc.map(v => Math.round(v * 255))})`; q.fillRect(0, y, W, h); q.save(); q.beginPath(); for (const z of e.r.slots) q.rect(e.cam.x + z.x * k, e.cam.y + z.y * k, z.w * k, z.h * k); q.clip();
    for (const c of b.querySelectorAll('canvas')) { if (!c.width || c === e.r.live || c === e.r.ink && e.__glOn) continue; const r = c.getBoundingClientRect(); if (r.width > 1 && r.top < y + h && r.bottom > y) try { q.drawImage(c, r.left, r.top, r.width, r.height); } catch (x) {} } q.restore(); return true;
  }
  /* 紙的左右邊動了（縮放、左右移）：壓在紙邊上的圖示要馬上重看自己在哪一邊 */
  let sk = '', mt = 0; const moved = () => { if (mt) return; mt = setTimeout(() => { mt = 0; for (const w of [window, parent]) try { w.__ntLens && w.__ntLens.tones(); } catch (e) {} }, 60); };
  function paint() {
    const e = E; if (!e || !W || !G || D.hidden || lost()) return; stale = true; if (away()) return; stale = false; const b = e.r.paper.parentElement, o = b.getBoundingClientRect(), k = e.cam.scale, list = [], sl = e.r.slots.map(q => [e.cam.x + q.x * k, e.cam.y + q.y * k, q.w * k, q.h * k]).filter(q => q[1] < V && q[1] + q[3] > 0); side = [Math.min(...sl.map(q => q[0])), Math.max(...sl.map(q => q[0] + q[2]))]; if (!sl.length) side = [0, W]; { const k = side.map(Math.round).join(); if (k !== sk) { sk = k; moved(); } }
    for (const c of b.querySelectorAll('canvas')) { if (!c.width || c === e.r.live || c === e.r.ink && e.__glOn) continue; const r = c.getBoundingClientRect(); if (r.width < 2 || r.bottom < o.top || r.top > o.bottom || r.right < o.left || r.left > o.right) continue; list.push([c, r]); }
    span().forEach(([y, h], i) => { const [src, sx] = srcs[i];
      if (src.width !== W || src.height !== h) { src.width = W; src.height = h; } sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, W, h); sx.save(); sx.beginPath(); for (const q of sl) sx.rect(q[0], q[1] - y, q[2], q[3]); sx.clip();
      for (const [c, r] of list) if (r.top < y + h && r.bottom > y) try { sx.drawImage(c, r.left, r.top - y, r.width, r.height); } catch (q) {} sx.restore();
      /* 紙的左右邊往外延伸一段再糊，邊緣才不會往裡面縮成圓角（畫的時候照紙的邊切齊） */
      for (const [l, t, w, q] of sl) { const a = Math.ceil(l) + 1, z = Math.floor(l + w) - 2, u = Math.max(0, t - y), n = Math.min(h, t - y + q) - u; if (n <= 0 || w < 8) continue; if (a > 1 && l - side[0] < 1) sx.drawImage(src, a, u, 1, n, a - 61, u, 61, n); if (z < W - 2 && side[1] - l - w < 1) sx.drawImage(src, z, u, 1, n, z, u, 61, n); }
      feed(i, h);
    }); G.ok = true; draw();
  }

  /* 按鍵收合、展開、換位置：那一圈慢慢變成新的形狀，不要跳 */
  const same = (a, b) => a.length === b.length && a.every((p, i) => p.every((v, j) => Math.abs(v - b[i][j]) < 1));
  function shape(force) {
    const n = find(); if (!force && same(n, aim)) return; aim = n; cancelAnimationFrame(mv);
    if (force || n.length !== pills.length || matchMedia('(prefers-reduced-motion:reduce)').matches) { pills = n; reach(); paint(); return; }
    const a = pills, fade = G && G.ok && a.every((p, i) => p.slice(0, 5).every((v, j) => Math.abs(v - n[i][j]) < 1)), t0 = now(), go = () => { const t = Math.min(1, (now() - t0) / 320), k = 1 - (1 - t) ** 3; pills = a.map((p, i) => p.map((v, j) => v + (n[i][j] - v) * k)); if (t < 1) { draw(); mv = requestAnimationFrame(go); } else if (fade) draw(); else ext(n); };
    /* 紙只在範圍變了才重抓：先抓夠前後兩種位置，中間每一格只重畫玻璃 */ const ext = l => { const o = hT + ',' + hB, q = pills; pills = l; reach(); pills = q; if (o !== hT + ',' + hB || !G || !G.ok) paint(); else draw(); }; if (!fade) ext(a.concat(n)); mv = requestAnimationFrame(go);
  }
  const busy = () => now() - penT < 700, later = ms => { clearTimeout(tm); tm = setTimeout(() => { if (busy() || pen) return later(400); if (stale) paint(); }, ms); };
  function hook() {
    const e = ed(); if (!e || e === E) return; E = e; if (e.__veil) return; e.__veil = 1; let cam = ''; const f = e.frame;
    /* 跟在引擎畫完的同一格後面：鏡頭動了就每一格跟著畫（隔格畫會比紙慢，看起來在跳）；寫字時多了筆跡，等手停下來再畫；復原、貼上這類就馬上畫 */
    e.frame = function (t) { const ink = this.dirty.paper || this.dirty.ink || this.pendingAppend, r = f.call(this, t), c = this.cam, k = c.x + ',' + c.y + ',' + c.scale; if (this !== E) return r; if (k !== cam) { cam = k; if (window.__ntPace && window.__ntPace.watch) window.__ntPace.watch(); for (const q of holes) shut(q); paint(); stale = true; later(260); } else if (ink) { rev++; if (busy() || pen) { stale = true; later(260); } else paint(); } return r; };
    stale = true; later(60);
  }
  /* 筆畫到（或快要到）上下那一帶：附近先讓開，跟著筆變寬，停筆 4 秒合起來。只重畫最後兩步，不重抓紙面 */
  let hr = 0, ht = 0; const move = t => { const d = Math.min(50, t - ht || 16); ht = t; let go = false; for (const q of holes) { const v = q.v; q.v = Math.max(0, Math.min(1, v + (q.on ? d / 130 : -d / 700))); const k = 1 - Math.exp(-d / 40); for (const [c, e] of [['a', 'ta'], ['b', 'tb']]) { const g = q[e] - q[c]; q[c] = Math.abs(g) < .5 ? q[e] : (go = true, q[c] + g * k); } if (q.v !== v) go = true; } draw(); hr = go ? requestAnimationFrame(move) : 0; };
  const run = () => { if (!hr) { ht = 0; hr = requestAnimationFrame(move); } }, shut = q => { clearTimeout(q.t); if (q.on) { q.on = false; run(); } };
  let pen = 0; const near = e => { const y = e.clientY, i = y < hT + 30 ? 0 : y > V - hB - 30 ? 1 : -1; if (i < 0) return; const q = holes[i], l = e.clientX - 34, r = e.clientX + 34; if (!q.on) { q.on = true; if (q.v === 0) { q.a = q.ta = l; q.b = q.tb = r; } } q.ta = Math.min(q.ta, l); q.tb = Math.max(q.tb, r); if (q.a !== q.ta || q.b !== q.tb || q.v < 1) run(); clearTimeout(q.t); q.t = setTimeout(() => { if (pen) return near(e); if (stale) paint(); shut(q); }, 4000); };
  const paper = e => E && e.target && E.host && E.host.contains(e.target), hand = e => e.pointerType === 'touch' && !(E && E.draft);   /* 手指是捲動，除非真的在畫 */
  addEventListener('pointerdown', e => { if (!paper(e)) return; if (e.pointerType === 'touch') { if (!pen) pen = e.pointerId + 1; return; } pen = e.pointerId + 1;   /* 手掌不可以搶走正在寫的筆 */ penT = now(); stale = true; near(e); later(720); }, { capture: true, passive: true });
  addEventListener('pointermove', e => { if (pen === e.pointerId + 1 && !hand(e)) near(e); }, { capture: true, passive: true });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (pen !== e.pointerId + 1) return; pen = 0; if (e.pointerType !== 'touch') { penT = now(); stale = true; later(720); } }, { capture: true, passive: true });
  const size = () => { const w = innerWidth, h = innerHeight; if (w === W && h === V) return false; W = w; V = h; DP = Math.min(2, devicePixelRatio || 1); return true; }, all = () => { if (size()) shape(true); };
  /* 某一塊紙多亮（0～1；不在紙上＝null）。lens.js 用來決定玻璃上的字要深要淺。鏡頭和內容沒變就用上次的，正在寫字也用上次的 */
  /* 1/1：以前每問一塊就把整張紙畫進記憶體裡的小畫布讀一次，捲動時工具列一排圖示就讀十幾次，每次都要等顯示卡交還整張紙。
     現在整個畫面先在顯示卡上縮成八分之一，一次讀回來，同一輪問的大家共用 */
  const SN = 8, tiny = D.createElement('canvas'), tx = tiny.getContext('2d', { willReadFrequently: false }), memo = new Map(); let sn = null;
  const snap = key => { if (sn && sn.key === key && now() - sn.t < 120) return sn; const e = E, c = e.cam, k = c.scale, w = Math.ceil(W / SN), h = Math.ceil(V / SN); if (tiny.width !== w || tiny.height !== h) { tiny.width = w; tiny.height = h; } tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, w, h); tx.setTransform(1 / SN, 0, 0, 1 / SN, 0, 0); tx.save(); tx.beginPath(); for (const z of e.r.slots) tx.rect(c.x + z.x * k, c.y + z.y * k, z.w * k, z.h * k); tx.clip();
    for (const q of e.r.paper.parentElement.querySelectorAll('canvas')) { if (!q.width || q === e.r.live || q === e.r.ink && e.__glOn) continue; const r = q.getBoundingClientRect(); if (r.width > 1 && r.top < V && r.bottom > 0) try { tx.drawImage(q, r.left, r.top, r.width, r.height); } catch (x) {} } tx.restore(); return sn = { key, t: now(), w, h, d: tx.getImageData(0, 0, w, h).data }; };
  const lum = b => { const e = E; if (!e || !e.r.slots || !e.r.paper) return null; const c = e.cam, id = [b.left, b.top, b.width, b.height].map(Math.round).join(), key = [c.x, c.y, c.scale, rev, TK()].map(v => typeof v === 'number' ? Math.round(v * 10) : v).join(), m = memo.get(id); if (m && (m.key === key || busy() || pen)) return m.v; const k = c.scale, cx = b.left + b.width / 2, cy = b.top + b.height / 2; let on = 0; for (const z of e.r.slots) { const w = Math.min(b.left + b.width, c.x + (z.x + z.w) * k) - Math.max(b.left, c.x + z.x * k), h = Math.min(b.top + b.height, c.y + (z.y + z.h) * k) - Math.max(b.top, c.y + z.y * k); if (w > 0 && h > 0) on += w * h; } on /= b.width * b.height; let v = null;
    if (on > .02) try { const { d, w, h } = snap(key), lim = (q, m) => Math.min(m, Math.max(0, q)), x0 = lim(Math.round(b.left / SN), w - 1), x1 = lim(Math.round((b.left + b.width) / SN), w), y0 = lim(Math.round(b.top / SN), h - 1), y1 = lim(Math.round((b.top + b.height) / SN), h), u = rgb(), ub = u[0] * .2126 + u[1] * .7152 + u[2] * .0722, gt = GT + safe(); let t = 0, al = 0, n = 0;
      for (let j = y0; j < Math.max(y1, y0 + 1); j++) { const y = (j + .5) * SN, q = gr(Math.max(1 - y / gt, 1 - (V - y) / GB));   /* 上下緣的漸層蓋在紙上，字看的是蓋完的亮暗 */ for (let i = x0; i < Math.max(x1, x0 + 1); i++) { const o = (j * w + i) * 4, a = d[o + 3] / 255; al += a; n++; t += ((d[o] * .2126 + d[o + 1] * .7152 + d[o + 2] * .0722) / 255 * a + ub * (1 - a)) * (1 - q) + ub * q; } }
      v = t / n; if (al / n < on * .6) { sn = null; return m ? m.v : null; }   /* 紙還沒畫出來（剛切回來）：不要把桌面的黑當成紙的顏色記住 */ } catch (x) {}
    if (memo.size > 40) memo.clear(); memo.set(id, { key, v }); return v; };
  /* 上下緣的漸層一律是桌面的顏色：深色外觀往深、淺色外觀往淺（1/1 Richard：深色模式配白紙，上下卻是白的。之前會改用紙的顏色，不要加回去） */
  const ends = () => { if (busy() || pen || D.hidden || !W || away()) return; const b = rgb(); if (b.some((q, i) => Math.abs(q - bgc[i]) > .01)) { bgc = b; stale = true; later(60); } };
  let sf = -1, bg = '', wd = fit(); const tick = () => { if (D.hidden || !innerWidth) return; hook(); if (away()) { mine(H.classList.contains('lqN')); return; } if (stale && !busy() && !pen) later(0); edg.__wide && edg.__wide(); if (edg.classList.contains('lnW') !== wd) { wd = fit(); if (W) shape(true); } all(); if (busy()) return; const s = safe(), b = getComputedStyle(H).getPropertyValue('--v5bg'); if (s !== sf) { sf = s; shape(true); } else shape(); if (b !== bg) { bg = b; rev++; ends(); later(120); } };
  G = boot(); if (!G) return; edg.append(...cvs); { const w = () => { const f = D.getElementById('ntFiles'); if (!f) return void setTimeout(w, 800); let o = files(); new MutationObserver(() => { const v = files(); if (o !== v) { o = v; tick(); if (!v && stale) paint(); } }).observe(f, { attributes: true }); }; w(); }   /* 檔案頁一收起來就照現在的紙畫 */
  /* 第一次切到筆記會停一下（1/1 Richard「一開始切」）：顯示卡在第一次真的畫的時候才把著色器編好，剛好卡在換頁動畫中間。開好 App、閒下來時每支先畫一小點，一次一支 */
  { const L = G.v.flatMap(q => ['down', 'mix', 'out', 'gls'].map(k => [q, q[k]])).filter(x => x[1]), idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 4000 }) : f => setTimeout(f, 300), one = () => { if (G.ok || lost() || D.hidden) return; const x = L.shift(); if (!x) return; const [q, p] = x, g = q.g; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, 1, 1); if (p === q.gls) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); } g.useProgram(p.o); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.flush(); setTimeout(() => idle(one), 250); }; setTimeout(() => idle(one), 1500); }
  /* 平板省電時會把顯示卡的東西收走：先藏起來，還回來再重建 */
for (const c of cvs) { c.addEventListener('webglcontextlost', e => { e.preventDefault(); cvs.forEach(q => q.style.visibility = 'hidden'); edg.classList.remove('gl'); lk = null; mine(false); }); c.addEventListener('webglcontextrestored', () => { if (lost()) return;   /* 兩張都還回來才重建 */ G = boot() || G; paint(); cvs.forEach(q => q.style.visibility = ''); }); }
  addEventListener('resize', () => setTimeout(tick, 60)); setInterval(tick, 400); setInterval(ends, 450); tick();
  window.__ntVeil = { lum, get side() { return side; }, get desk() { const u = rgb(); return u[0] * .2126 + u[1] * .7152 + u[2] * .0722; }, touch: () => { rev++; }, tick, paint, grab, cv, cvs, px: (x, y) => { paint(); const d = new Uint8Array(4), i = y < hh[0] ? 0 : y >= at0[1] ? 1 : -1; if (i < 0) return [0, 0, 0, 0]; const { g } = G.v[i]; g.readPixels(Math.round(x * DP), cvs[i].height - 1 - Math.round((y - at0[i]) * DP), 1, 1, g.RGBA, g.UNSIGNED_BYTE, d); return [...d]; }, holes, get pills() { return pills; } };
})();

/* iPad：紙的畫布內容被系統弄丟時自己補畫（12/28）。
   iPad 的畫布是另一支系統程式（GPU 行程）在畫，記憶體不夠、App 退到背景或機器太慢時它會重來，已經送出的塗色會整塊不見。
   雲端模擬器第 31、33、44 次都遇到：引擎記得的桌面色是對的，紙也在，紙的四周卻是黑的；引擎以為已經畫好了，所以會一直黑到下一次捲動。
   做法：畫完停下來後看幾個點，該有顏色的地方是全黑或全透明，就換一張新的底重畫；回到 App 時一律重畫一次。
   只看一個點就要從顯示卡讀回來，所以先縮到自己的小畫布再讀，不直接讀紙的畫布（讀多了瀏覽器會把它改成慢的那種）。測試 app/test/heal.js。 */
(() => {
  if (!/NoteThingsIOS/.test(navigator.userAgent)) return;
  const D = document, ed = () => { try { return window.__hnqEditor && window.__hnqEditor(); } catch (e) { return null; } };
  const cv = D.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const at = (c, x, y) => { cx.clearRect(0, 0, 1, 1); cx.drawImage(c, Math.floor(x), Math.floor(y), 1, 1, 0, 0, 1, 1); return cx.getImageData(0, 0, 1, 1).data; };
  const dark = h => { const m = /^#([0-9a-f]{6})/i.exec(h || ''); if (!m) return true; const n = parseInt(m[1], 16); return (n >> 16) + (n >> 8 & 255) + (n & 255) < 24; };   /* 本來就接近全黑的顏色看不出來，不判斷 */
  const lost = d => d[3] < 8 || d[0] + d[1] + d[2] === 0;
  function broken(e) {
    const r = e.r, c = r.paper, k = r.dpr * e.cam.scale, pages = r.slots.map(s => [r.dpr * e.cam.x + s.x * k, r.dpr * e.cam.y + s.y * k, s.w * k, s.h * k, e.doc.pages[s.index]]), W = c.width, V = c.height; if (!W || !V) return false;
    /* 紙的外面：左右中間、四個角，沒被紙蓋到的點，有一個不見就算 */
    if (typeof e.desk === 'string' && e.desk !== 'transparent' && !dark(e.desk)) for (const [x, y] of [[2, V / 2], [W - 3, V / 2], [2, 2], [W - 3, 2], [2, V - 3], [W - 3, V - 3]]) if (!pages.some(p => x > p[0] - 4 && x < p[0] + p[2] + 4 && y > p[1] - 4 && y < p[1] + p[3] + 4) && lost(at(c, x, y))) return true;
    /* 紙上：看得到的那一段取四點，全部不見才算（講義圖片裡可能真的有黑色） */
    for (const [x, y, w, h, p] of pages) { const l = Math.max(0, x), t = Math.max(0, y), a = Math.min(W, x + w) - l, b = Math.min(V, y + h) - t; if (!p || a < 40 || b < 40 || dark(p.paper && p.paper.color)) continue; return [[.1, .1], [.9, .3], [.3, .9], [.7, .6]].every(([u, v]) => lost(at(c, l + a * u, t + b * v))); }
    return false;
  }
  function redraw(e) {
    const r = e.r; for (const c of [r.paper, r.ink, r.live]) c.width = c.width;   /* 換一張新的底，舊的可能已經不能用 */
    e.fillDesk(); if (e.__pc) { for (const q of e.__pc.values()) q.cv && q.cv.remove(); e.__pc.clear(); } for (const k of ['paper', 'ink', 'live']) e.markDirty(k);
  }
  let tm = 0, n = 0, E = null; const stat = window.__ntHeal = { fixed: 0, check: () => look() };
  const later = ms => { clearTimeout(tm); tm = setTimeout(look, ms); };
  function look() {
    const e = ed(); if (!e || D.hidden || !e.host.offsetWidth) return false; if (e.mode !== 'idle' || e.gestureCam || e.__glOn || e.raf) { later(700); return false; }
    let bad = false; try { bad = broken(e); } catch (x) { return false; }
    if (!bad) { n = 0; return false; } if (n >= 4) return true;   /* 補了四次還是不行就別再試，等下一次有變化 */
    stat.fixed++; redraw(e); later(600 * 2 ** n++); return true;
  }
  setInterval(() => { const e = ed(); if (!e || e === E) return; E = e; const f = e.r.drawPaper; e.r.drawPaper = function (...a) { const v = f.apply(this, a); later(900); return v; }; later(900); }, 500);
  const back = () => { if (D.hidden) return; const e = ed(); n = 0; if (e && e.mode === 'idle') redraw(e); later(900); };
  D.addEventListener('visibilitychange', back); addEventListener('pageshow', e => { if (e.persisted) back(); });
})();

/* 筆記頁：空的畫布不要每一格都疊到畫面上（1/1 Richard：平板會卡，外觀不變）。
   紙、筆跡、正在寫的那一層各是一張和螢幕一樣大的畫布。捲動時引擎改用現成的整頁圖，筆跡那張、正在寫的那張都是空的。
   空的畫布顯示卡照樣要一點一點疊。這裡只藏「引擎自己說是空的」：要用時在同一格先顯示再畫，看不到差別。用 visibility，位置和大小照舊量得到。 */
(() => {
  'use strict';
  let E = null; const ed = () => { try { return window.__hnqEditor(); } catch (e) { return null; } };
  const show = (c, on) => { const v = on ? '' : 'hidden'; if (c && c.style.visibility !== v) c.style.visibility = v; };
  setInterval(() => { const e = ed(); if (!e || e === E || !e.r || !e.r.drawLive) return; E = e; if (e.__thin) return; e.__thin = 1; const r = e.r, f = e.frame;
    /* 只在捲動、縮放的時候藏（引擎的 __glOn），停下來就放回去：平板寫字那層是低延遲的，要一直在，第一筆才不會慢 */
    const look = () => { const go = !!e.__glOn; show(r.ink, !go); show(r.live, !(go && r.__lb === 'E' && !e.draft)); };
    e.frame = function (t) { const v = f.call(this, t); look(); return v; }; look(); }, 500);
})();

/* 並排上課：老師看得到旁邊的筆記頁，也能把題目寫上去（12/27 Richard：左邊開著老師、右邊自己寫或畫，想連貫地一來一往）
   根因：以前筆記頁只有按「給老師看」才交出一張圖，之後 5 分鐘都用那張舊圖；老師出題只會另開一本，把正在寫的那頁換掉。
   這支在筆記頁跑，把 __ntSide 放到學習頁給 mix-voice.js／bridge.js 用：
     on()   並排、正在上課、筆記開著
     get()  停筆後先拍好的最新一張 { d 圖, ink 上次看過之後他又寫了, has 頁面上有沒有東西 }，不用等、不叫 AI
     ready() 剛停筆就問時，等最新那張拍好
     seen() 這張給老師看過了
     put(題目) 寫到開著的那一頁；放不下、或那頁是講義，就在後面加一頁。不換筆記本
   說明與開關見 app/side.md。mixa_side=0 關。 */
(function () {
  if (parent === window) return;
  const off = () => { try { return localStorage.getItem('mixa_side') === '0'; } catch (e) { return false; } };
  const T = () => { try { return parent.document.getElementById('fT').contentWindow; } catch (e) { return null; } };
  const ed = () => window.__hnqEditor && window.__hnqEditor(), lib = () => window.__hnqLib && window.__hnqLib().get();
  const on = () => { try { if (off()) return false; const f = parent.document.getElementById('fT'), w = T(), c = parent.getComputedStyle(f), L = w.__triLive, l = lib();
    return innerWidth > 200 && !document.hidden && f.offsetWidth > 80 && c.visibility !== 'hidden' && c.display !== 'none' && !!L && L.readyState === 1 && !!l && !!l.currentId && l.status !== 'loading' && !!ed() && !(window.__ntFiles && window.__ntFiles.shown()); } catch (e) { return false; } };
  const at = () => { const e = ed(), P = e.doc.pages, k = Math.min(Math.max(0, e.pageIndex || 0), P.length - 1); return { P, k, p: P[k] }; };
  const mine = s => !(s.style && s.style.ai), blk = p => (p.paper && p.paper.template && p.paper.template.blocks) || [];
  const sheet = p => !!(p.background || p.paper && (p.paper.pdf || p.paper.image));   /* 講義、照片：不要寫在上面 */
  const has = p => p.strokes.length > 0 || sheet(p) || blk(p).length > 0 || !!(p.images && p.images.length);

  /* 看過的筆跡：第一次看到這一頁時，頁面上原本就有的不算「新寫的」 */
  const base = new Map(), quiet = ms => !(ed() && ed().draft) && performance.now() - (window.__nqPenT || -1e9) > ms;
  const look = p => base.set(p.id, new Set(p.strokes.map(s => s.id)));
  const fresh = p => { const b = base.get(p.id); return !!b && p.strokes.some(s => mine(s) && !b.has(s.id)); };
  /* 新寫的在這一頁的哪裡：老師評語才說得出位置 */
  const where = p => { const b = base.get(p.id), N = b ? p.strokes.filter(s => mine(s) && !b.has(s.id)) : []; if (!N.length) return ''; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; N.forEach(s => s.points.forEach(q => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }));
    const x = (x0 + x1) / 2 / (p.width || 794), y = (y0 + y1) / 2 / (p.height || 1123), v = y < .34 ? '上' : y > .66 ? '下' : '', h = x < .34 ? '左' : x > .66 ? '右' : ''; return h + v ? h + v + '方' : '中間'; };
  let shot = null, busy = false, tried = null;
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
  async function snap(p) { busy = true; tried = p; const s = p.strokes, q = p.paper; try { const b = await window.__hnqPageImg(p, 1200, 'image/jpeg', .85), d = b && await b64(b); if (d) shot = { id: p.id, s, q, d }; } catch (e) { console.warn('[並排] 拍不到這一頁', e); } busy = false; }
  const same = (x, p) => !!x && x.id === p.id && x.s === p.strokes && x.q === p.paper;
  setInterval(() => { const w = T(); if (w && !w.__ntSide && !off()) { w.__ntSide = api; tablet(w); } if (!on()) { if (base.size) { base.clear(); shot = null; } tried = null; return; }
    const p = at().p; if (!p) return; if (!base.has(p.id)) look(p); if (busy || same(shot, p) || !has(p) || !quiet(450) || tried === p && shot && shot.id !== p.id) return; snap(p); }, 350);

  /* 剛停筆就問：最新的那張還沒拍好就等一下（通常 0.1～0.3 秒），不要拿舊的 */
  async function ready(ms) { const t = performance.now() + ms, n = r => setTimeout(r, 40); while (on() && performance.now() < t) { const p = at().p; if (!p || !has(p) || same(shot, p)) return; if (!busy && !(ed() && ed().draft)) snap(p); await new Promise(n); } }

  /* ---------- 題目寫到頁面上 ---------- */
  const isQ = b => b.kind === 'text' && b.dark && /^\d+\. /.test(b.text || '');   /* 存檔只留引擎認得的欄位，題目靠這個認 */
  const clean = s => String(s || '').replace(/\\n(?![a-z])/g, '\n').replace(/\*\*|__|`/g, '').replace(/^\s*#+\s*/gm, '').trim();
  const cx = document.createElement('canvas').getContext('2d'), SZ = 19, GAP = 26, ROOM = 170, X = 44;
  const high = (t, w) => { cx.font = SZ + 'px sans-serif'; return t.split('\n').reduce((h, l) => { const big = /\\(d?frac|int|sum|prod|lim|begin)/.test(l), n = cx.measureText(l.replace(/\\[a-zA-Z]+/g, 'm').replace(/[{}$]/g, '')).width; return h + Math.max(1, Math.ceil(n * 1.06 / w)) * SZ * (big ? 2.5 : 1.6); }, 0) + 8; };
  const bottom = p => { const H = p.height || 1123; let y = 0; p.strokes.forEach(s => s.points.forEach(q => { if (q.y > y) y = q.y; })); blk(p).forEach(b => { y = Math.max(y, (b.y + (b.h || .03)) * H + (isQ(b) ? ROOM : 0)); }); (p.images || []).forEach(i => { y = Math.max(y, (i.y || 0) + (i.h || i.height || 0)); }); return Math.min(y, H); };
  async function put(items) {
    if (!on()) throw new Error('沒有並排開著的筆記'); const L = (items || []).map(x => clean(x && x.q)).filter(Boolean).slice(0, 6); if (!L.length) throw new Error('沒有題目');
    for (let i = 0; i < 20 && !quiet(500); i++) await new Promise(r => setTimeout(r, 150));   /* 他正在寫就等他停一下，最多 3 秒 */
    let first = null, ids = [];
    await window.__hnqEdit(lib().currentId, window.__hnqLibApi.key(), ps => {
      const cur = at().p, k0 = Math.max(0, ps.findIndex(p => p.id === cur.id)), out = ps.slice(); let k = k0, p = out[k], y, no = blk(p).filter(isQ).length; first = null; ids = [];
      const page = () => { p = window.__hnqBlank(Object.assign({}, p.paper, { template: null, pdf: undefined, image: undefined })); out.splice(++k, 0, p); y = 64; };
      if (sheet(p) || blk(p).length > 30) page(); else y = bottom(p) ? bottom(p) + GAP : 64;
      for (const q of L) { const text = (++no) + '. ' + q; let W = p.width || 794, H = p.height || 1123, h = high(text, W - X * 2); if (y + h + ROOM > H && y > 64) { page(); W = p.width || 794; H = p.height || 1123; h = high(text, W - X * 2); }
        const t = p.paper.template, b = { kind: 'text', x: X / W, y: y / H, w: (W - X * 2) / W, h: Math.min(h, H - y) / H, text, accent: false, size: SZ, dark: true };
        p = out[k] = Object.assign({}, p, { paper: Object.assign({}, p.paper, { template: { name: t && t.name || '練習', blocks: blk(p).concat(b) } }) }); if (!first) first = { id: p.id, y: b.y }; if (!ids.includes(p.id)) ids.push(p.id); y += h + ROOM; }
      return out; });
    show(first); return { n: L.length, ids };
  }
  /* 題目不在看得到的範圍才捲過去；他正在寫就不動畫面 */
  function show(f) { setTimeout(() => { const e = ed(), z = e && e.r && e.r.slots.find(s => s.id === f.id); if (!z || !quiet(900)) return; const y = z.y + f.y * z.h, sy = y * e.cam.scale + e.cam.y; if (sy > 70 && sy < innerHeight * .62) return;
    const to = { x: e.cam.x, y: Math.round(innerHeight * .18 - y * e.cam.scale), scale: e.cam.scale }; if (window.__nqCamTo) window.__nqCamTo(to); else { e.cam = Object.assign({}, e.cam, to); e.cameraChanged(); } }, 260); }

  /* 大腦用 push_question 出題時，並排就寫在這一頁；沒並排、或寫不進去，照舊另開一本 */
  function tablet(w) { const B = w.__tablet; if (!B || B.sd) return; const f = B.push; B.sd = 1; B.push = async a => { if (on()) try { const r = await put(a && a.items); if (w.__mixSide) w.__mixSide.did(a.items, r.ids); return '已把 ' + r.n + ' 題寫在學生旁邊開著的筆記頁上。請他直接寫在題目下面，寫完說一聲，你就會看到。現在先停下來等他。'; } catch (e) { console.warn('[並排] 題目寫不進去', e); } return f(a); }; }
  const api = { on, put, ready, get: () => { if (!on()) return null; const p = at().p; if (!p) return null; const h = has(p), ok = h && shot && shot.id === p.id; return { id: p.id, d: ok && same(shot, p) ? shot.d : '', where: where(p), page: at().k + 1, pages: at().P.length, ink: fresh(p), has: h, sheet: sheet(p) }; }, seen: () => { try { look(at().p); } catch (e) {} } };
  window.__ntSideN = api;
})();

