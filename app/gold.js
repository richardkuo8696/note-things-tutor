/* 白金／黑金（12/22 Richard：白底配金色、黑金；學習和筆記要同一套，不要死白，要有漸層和一點暗的地方）
   外框、學習頁、筆記頁三頁都載入這一份，顏色只在這裡定義一次。
   只取代「跟隨系統／明亮／深色」三個預設風格；使用者自己選的紙本、深夜藍、自訂顏色照舊。 */
(() => {
  'use strict';
  if (window.__ntGold || (() => { try { return localStorage.getItem('nt_line') === '0'; } catch (e) { return false; } })()) return;   /* 關掉「一條線介面」＝原本的配色 */
  const L = { id: 'gold', dark: false, bg: '#ece8df', s1: '#fbf9f5', s2: '#efebe2', ink: '#211d17', mut: '#756d60', dim: '#a39a8b', hair: 'rgba(96,74,32,.14)', hi: 'rgba(255,255,255,.85)', g1: '#d9b566', g2: '#a87b29', on: '#ffffff', sh: '0 1px 0 rgba(255,255,255,.9) inset,0 14px 34px -14px rgba(84,64,26,.28),0 2px 6px rgba(84,64,26,.07)' };
  const K = { id: 'goldnight', dark: true, bg: '#141311', s1: '#211f1b', s2: '#2b2823', ink: '#f3eee4', mut: '#aba290', dim: '#7d7566', hair: 'rgba(226,192,120,.14)', hi: 'rgba(255,240,208,.07)', g1: '#efd595', g2: '#d3a954', on: '#241b09', sh: '0 1px 0 rgba(255,236,196,.08) inset,0 16px 36px -14px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.3)' };
  /* 珍珠白：左上有光、右下沉一點；黑金：左上一點暖光 */
  const BG = {
    gold: 'radial-gradient(95% 85% at 18% -8%,#fffefb 0%,rgba(255,254,251,0) 62%),radial-gradient(80% 75% at 104% 104%,rgba(201,176,124,.30) 0%,rgba(201,176,124,0) 66%),linear-gradient(168deg,#f8f6f1 0%,#f0ece4 55%,#e8e3d8 100%)',
    goldnight: 'radial-gradient(90% 80% at 16% -10%,rgba(196,156,80,.17) 0%,rgba(196,156,80,0) 60%),radial-gradient(80% 70% at 104% 106%,rgba(196,156,80,.10) 0%,rgba(196,156,80,0) 62%),linear-gradient(168deg,#1d1b18 0%,#151412 55%,#0f0e0d 100%)'
  };
  /* 底色一定要寫：分鏡引擎靠它判斷深淺；漸層固定在螢幕上，疊起來的層才接得起來 */
  const bg = k => `background-color:${k === 'gold' ? L.bg : K.bg}!important;background-image:${BG[k]}!important;background-attachment:fixed!important`;
  const METAL = 'radial-gradient(75% 55% at 34% 14%,rgba(255,252,238,.85),rgba(255,252,238,0) 70%),linear-gradient(155deg,#f4dfa9 0%,#dcb768 34%,#b98a37 68%,#d9b566 100%)';
  const vars = `--gdM:${METAL};--gdMs:inset 0 1px 0 rgba(255,250,232,.85),inset 0 -1px 1px rgba(104,72,16,.35),0 0 0 .5px rgba(128,92,30,.45),0 10px 22px -8px rgba(150,108,34,.55),0 2px 5px rgba(120,86,28,.22);--gdOn:#2a1f0a;`;
  const glass = `html.gd{${vars}--gdP:linear-gradient(180deg,#fffefc 0%,#f8f5ee 60%,#f1ede3 100%);--gdPs:inset 0 1px 0 #fff,inset 0 -1px 0 rgba(150,118,56,.10),0 0 0 .75px rgba(150,118,56,.26),0 8px 20px -10px rgba(84,64,26,.32),0 1px 3px rgba(84,64,26,.08);--gdE:rgba(255,255,255,.85);--gdG:linear-gradient(180deg,rgba(255,254,251,.80),rgba(250,247,240,.58) 55%,rgba(253,251,246,.72));--gdGs:inset 0 1px 0 #fff,inset 0 -10px 16px -13px rgba(188,150,74,.30),0 0 0 .75px rgba(150,118,56,.22),0 14px 30px -14px rgba(84,64,26,.34);--gdInk:#211d17;--gdLn:#a87b29}
  html.gd.gdK{--gdP:linear-gradient(180deg,#322e28 0%,#25221d 60%,#1d1b17 100%);--gdPs:inset 0 1px 0 rgba(255,234,190,.16),0 0 0 .75px rgba(214,172,92,.30),0 10px 22px -10px rgba(0,0,0,.7);--gdE:rgba(230,194,120,.20);--gdG:linear-gradient(180deg,rgba(60,55,47,.82),rgba(33,30,26,.80) 55%,rgba(42,38,32,.82));--gdGs:inset 0 1px 0 rgba(255,234,190,.20),inset 0 -10px 16px -13px rgba(214,172,92,.28),0 0 0 .5px rgba(0,0,0,.5),0 14px 30px -12px rgba(0,0,0,.65);--gdInk:#f3eee4;--gdLn:#d9b260}`;
  const add = (d, css) => { const s = d.createElement('style'); s.id = 'ntGoldCss'; s.textContent = glass + css; d.head.appendChild(s); };
  const mark = P => { const c = document.documentElement.classList; c.toggle('gd', !!P && !!BG[P.id]); c.toggle('gdK', !!P && P.id === 'goldnight'); };
  /* 外框：預設風格換成白金／黑金 */
  const pal = P => { const q = ['system', 'light', 'dark'].includes(P.id) ? Object.assign({}, P.dark ? K : L) : P; mark(q); return q; };
  window.__ntGold = { L, K, BG, add, mark, pal, pics: { light: { d: L.bg, s: L.s1, i: L.ink, sub: L.mut, a: L.g2 }, dark: { d: K.bg, s: K.s1, i: K.ink, sub: K.mut, a: K.g2 } } };

  if (window.LINE_PAGE === 'learn' || window.LINE_PAGE === 'phone') {
    add(document, `
  html.gd body.ui2[data-theme]{--ink:#211d17;--pane:#fbf9f5;--line:rgba(96,74,32,.16);--accent:#a87b29;--on-accent:#fff;--mut:#756d60;${bg('gold')}}
  html.gd.gdK body.ui2[data-theme]{--ink:#f3eee4;--pane:#24211d;--line:rgba(226,192,120,.18);--accent:#d3a954;--on-accent:#241b09;--mut:#aba290;${bg('goldnight')}}
  html.gd #sbOv{${bg('gold')}}html.gd.gdK #sbOv{${bg('goldnight')}}
  html.gd #lnView{${bg('gold')}}html.gd.gdK #lnView{${bg('goldnight')}}
  /* 深色時分鏡是反相出來的，底會留一塊中性黑：取較亮的顏色，黑底就融進黑金底色 */
  html.gd.gdK :is(#sbOv,#lnView) iframe{mix-blend-mode:lighten}
  html.gd #u2Aur{display:none!important}
  /* 麥克風＝整個 App 唯一一顆大金鈕 */
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{background:var(--gdM)!important;border:0!important;box-shadow:var(--gdMs)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn svg{stroke:var(--gdOn)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn :is(.bar,.v15wv i){background:var(--gdOn)!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(184,140,58,.42)!important;border-width:1.5px!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:#c79c4a!important;border-width:1.5px!important}
  /* 其他圓鈕、膠囊：珍珠白（或墨黑）面，細金邊 */
  html.gd body.ui2 :is(#mxKb,#mxMicP),html.gd body.ux.u2home:not(.v15m) #inkBar button[data-t=add][data-t][data-t],html.gd body #nttBtn#nttBtn:not(.on),html.gd #lnMo,html.gd .lnPill.w,html.gd #lnRc{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}
  html.gd body.ui2.mxMicPaused #mxMicP#mxMicP,html.gd body .mxVoice.mxVoice{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}html.gd .mxVoice i{background:var(--gdP);color:var(--gdInk);box-shadow:0 0 0 1px var(--gdLn)}
  html.gd .lnPill:not(.w),html.gd body #nttBtn#nttBtn.on{background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  html.gd body.ui2 :is(#rail,#v15depth,#v15mute,#ntq){color:var(--gdInk)}
  html.gd body.ui2 :is(#settings,#themes,.pop){background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important;-webkit-backdrop-filter:blur(20px) saturate(1.5)!important;backdrop-filter:blur(20px) saturate(1.5)!important}
  html.gd body:not(.u2home) #inkBar{background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important}
  html.gd #lnHome h1{color:var(--gdInk)}
  html.gd #lnRt button.now i{background:var(--gdM);border:0;box-shadow:0 0 0 .5px rgba(128,92,30,.5),0 2px 5px rgba(150,108,34,.45)}`);
    /* 沒有外框（手機）：跟著頁面自己的深淺色 */
    let top = true; try { top = !(parent !== window && parent.__v5Look); } catch (e) {}
    const look0 = window.__ntLook; if (look0) window.__ntLook = P => { mark(P); look0(P); };
    if (top) { const me = () => { const P = document.body.dataset.theme === 'ntd' ? K : L, H = document.documentElement; mark(P); if (H.dataset.u2look !== P.id) { H.dataset.u2look = P.id; H.style.setProperty('--u2bg', P.bg); H.style.setProperty('--u2acc', P.g2); } }; me(); new MutationObserver(me).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] }); }
    else try { const P = parent.__v5PalNow(); if (P) window.__ntLook(P); } catch (e) {}
    /* 分鏡卡片：珍珠白、細金邊，圖還是主角；深色時整個舞台會反相，所以 .dk 寫的是反相前的顏色（出來是暖黑） */
    setInterval(() => { const on = document.documentElement.classList.contains('gd'); document.querySelectorAll('iframe[src*="engine.html"]').forEach(f => { try { const d = f.contentDocument; if (!d || !d.head) return; let s = d.getElementById('gdStg'); if (!s) { s = d.createElement('style'); s.id = 'gdStg'; s.textContent = 'html.gdS.gdS.gdS .panel{background:linear-gradient(165deg,#fcf8ef,#f6efe2 60%,#efe5d2)!important;border-color:rgba(168,123,41,.42)!important;box-shadow:inset 0 0 0 1.5px rgba(255,252,244,.75),0 1px 2px rgba(84,64,26,.06),0 16px 34px -16px rgba(84,64,26,.30)!important}html.gdS.gdS.gdS.dk .panel{background:linear-gradient(165deg,#e6dfd2,#eee8dd)!important;border-color:rgba(112,72,0,.62)!important;box-shadow:inset 0 0 0 1px rgba(120,84,14,.10)!important}html.gdS.gdS.gdS .panel text[paint-order][stroke="#fff"]{stroke:#f6efe2}html.gdS.gdS.gdS.dk .panel text[paint-order][stroke="#fff"]{stroke:#eae4d8}html.gdS.gdS.gdS:not(.dk) #title:after{background:linear-gradient(90deg,#d9b566,#a87b29)!important}'; d.head.appendChild(s); } d.documentElement.classList.toggle('gdS', on); } catch (e) {} }); }, 900);
  }
})();
