/* 深夜藍、黑板、紙本三種外觀的特色（12/25 Richard：不要每種都是金色點綴，背景要有流動的光，但不能吃效能）。
   根因：這三種外觀以前只有底色不同，點綴色都用同一個預設金色，按鍵也沒有自己的樣子。
   做法：和白金／黑金共用同一套元件樣式（html.gd），這裡只換一組顏色與材質變數，所以每個面板、按鍵都一起變。
   外框、學習頁、筆記頁、手機都載入這一份。色票的點綴色在 app/build.py 的 lookpal()。
   流動的光：幾張 96 像素的小圖放大成柔光，只動 transform（合成層），一秒只走 10 格；寫字、縮放、上課中、看不到時停住。
   nt_flow=0 不要流動。 */
(() => {
  'use strict';
  const D = document, H = D.documentElement;
  const svg = (w, h, b) => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${b}</svg>`) + '")';
  /* 紋路：r,g,b＝顏色 0～1；k＝濃度；fx,fy＝粗細（兩個不同就是有方向的纖維） */
  const grain = (r, g, b, k, fx, fy, oct, sz, cut = .5) => svg(sz, sz, `<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${fx} ${fy}' numOctaves='${oct}' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 ${-k * cut}'/></filter><rect width='100%' height='100%' filter='url(#n)'/>`);
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const stars = (n, sz) => { sd = 11; let s = ''; for (let i = 0; i < n; i++) s += `<circle cx='${(rnd() * sz).toFixed(1)}' cy='${(rnd() * sz).toFixed(1)}' r='${(.4 + rnd()).toFixed(2)}' fill='#dff2ff' opacity='${(.2 + rnd() * .55).toFixed(2)}'/>`; return svg(sz, sz, s); };
  /* 紙裡夾的長纖維 */
  const fibre = () => { sd = 23; let s = ''; for (let i = 0; i < 34; i++) { const x = rnd() * 420, y = rnd() * 420, a = rnd() * 6.28, l = 14 + rnd() * 34, c = (rnd() - .5) * 18; s += `<path d='M${x.toFixed(0)} ${y.toFixed(0)}q${(Math.cos(a) * l / 2 + c).toFixed(0)} ${(Math.sin(a) * l / 2 - c).toFixed(0)} ${(Math.cos(a) * l).toFixed(0)} ${(Math.sin(a) * l).toFixed(0)}' stroke='${i % 4 ? '#7d5a2c' : '#fffaf0'}' stroke-opacity='${i % 4 ? .2 : .7}' stroke-width='${(.5 + rnd() * .6).toFixed(1)}' fill='none'/>`; } return svg(420, 420, s); };
  /* 板擦擦過的痕跡 */
  const smear = () => svg(900, 640, "<filter id='b' x='-20%' y='-40%' width='140%' height='180%'><feGaussianBlur stdDeviation='16'/></filter><g fill='none' stroke='#f2f7ef' stroke-linecap='round' filter='url(#b)'><path d='M60 150C220 60 420 210 620 110' stroke-width='58' stroke-opacity='.055'/><path d='M260 330C460 250 640 400 860 300' stroke-width='74' stroke-opacity='.045'/><path d='M30 520C200 440 380 580 560 500' stroke-width='50' stroke-opacity='.05'/></g>");

  const LK = {
    midnight: {
      dark: 1, bc: '#070c1a', ink: '#e8f2ff', mut: '#9ab0d6', pane: '#111a34', on: '#04142a', ln: '#62cfff', pic: '#1f7fe0', ring: '98,207,255',
      st: () => stars(30, 340), bi: () => `linear-gradient(rgba(110,190,255,.055) 1px,transparent 1px) 0 0/56px 56px,linear-gradient(90deg,rgba(110,190,255,.055) 1px,transparent 1px) 0 0/56px 56px,radial-gradient(80% 60% at 78% -8%,#17305f 0%,rgba(23,48,95,0) 70%),radial-gradient(70% 55% at 6% 108%,#24195a 0%,rgba(36,25,90,0) 70%),linear-gradient(165deg,#0a1226,#060a16)`,
      M: 'linear-gradient(150deg,#b4efff 0%,#5fcbff 42%,#4a93ff 100%)', Ms: 'inset 0 1px 0 rgba(255,255,255,.38),0 0 0 .75px rgba(140,222,255,.6),0 0 20px -4px rgba(74,176,255,.6),0 8px 18px -10px rgba(0,0,0,.6)',
      P: 'linear-gradient(180deg,#1b2a50,#121d3b)', Ps: 'inset 0 1px 0 rgba(180,230,255,.10),0 0 0 1px rgba(98,207,255,.34),0 0 16px -5px rgba(74,176,255,.42),0 8px 16px -10px rgba(0,0,0,.7)',
      G: 'linear-gradient(180deg,rgba(24,38,74,.96),rgba(13,21,44,.96))', Gs: 'inset 0 1px 0 rgba(180,230,255,.10),0 0 0 .75px rgba(98,207,255,.22),0 0 24px -8px rgba(74,176,255,.35),0 14px 30px -12px rgba(0,0,0,.7)', E: 'rgba(98,207,255,.20)',
      pb: '#0d1530', Pan: 'linear-gradient(180deg,#16224a,#0d1530)', PanS: 'inset 0 1px 0 rgba(180,230,255,.10),0 0 0 1px rgba(98,207,255,.26),0 0 46px -14px rgba(74,176,255,.36),0 34px 70px -24px rgba(0,0,0,.85)',
      F: 'rgba(130,200,255,.085)', Fl: 'rgba(120,205,255,.24)', Veil: 'rgba(5,9,20,.72)', line: 'rgba(120,205,255,.18)', Sw: 'linear-gradient(180deg,#5fcbff,#3f8dff)', gp: 'linear-gradient(180deg,rgba(24,38,74,.96),rgba(13,21,44,.96))',
      card: { bg: '#111b38', bd: '1px solid rgba(98,207,255,.38)', r: 16, sh: '0 0 0 1px rgba(98,207,255,.08),0 0 26px rgba(74,160,255,.22)' },
      flow: [['40,150,255', .34, '-22%', '-46%', 86, 92, 0], ['120,80,255', .30, '46%', '34%', 84, 96, 1], ['50,230,225', .20, '34%', '-52%', 78, 84, 2]]
    },
    chalk: {
      dark: 1, bc: '#1b2a22', ink: '#f1f5ec', mut: '#b2c4b4', pane: '#26392f', on: '#3b1814', ln: '#f6b1a6', pic: '#d9705f', ring: '246,177,166',
      bi: () => `${smear()} 0 0/1200px 853px,${grain(1, 1, 1, .62, .62, .62, 2, 220)},radial-gradient(70% 60% at 50% 30%,#2b4236 0%,rgba(43,66,54,0) 72%),linear-gradient(180deg,#22342a,#182720)`,
      M: 'linear-gradient(180deg,#fac4ba,#f0a397)', Ms: 'inset 0 0 0 1.5px rgba(255,246,240,.42),0 0 0 3px rgba(246,177,166,.13),0 8px 16px -10px rgba(0,0,0,.7)',
      P: 'linear-gradient(180deg,#30473a,#2a3f34)', Ps: 'inset 0 0 0 1.5px rgba(241,245,236,.40),0 0 0 3px rgba(241,245,236,.045),0 8px 14px -10px rgba(0,0,0,.6)',
      G: 'linear-gradient(180deg,rgba(45,67,55,.97),rgba(34,52,43,.97))', Gs: 'inset 0 0 0 1px rgba(241,245,236,.24),0 12px 26px -14px rgba(0,0,0,.7)', E: 'rgba(241,245,236,.10)',
      pb: '#24372d', Pan: 'linear-gradient(180deg,#2e4539,#24372d)', PanS: 'inset 0 0 0 1.5px rgba(241,245,236,.30),0 30px 64px -24px rgba(0,0,0,.8)',
      F: 'rgba(241,245,236,.075)', Fl: 'rgba(241,245,236,.26)', Veil: 'rgba(18,30,24,.74)', line: 'rgba(241,245,236,.18)', Sw: 'linear-gradient(180deg,#f8bcb1,#ec9b8e)', gp: 'linear-gradient(180deg,rgba(45,67,55,.97),rgba(34,52,43,.97))',
      card: { bg: '#24372d', bd: '2px dashed rgba(241,245,236,.42)', r: 8, sh: 'none', tex: 1 },
      flow: [['214,240,220', .10, '-18%', '-30%', 90, 100, 0], ['246,190,176', .07, '40%', '20%', 84, 96, 1]]
    },
    paper: {
      dark: 0, bc: '#e3d5b8', ink: '#2a2520', mut: '#6b5c45', pane: '#faf3e2', on: '#fdf7e8', ln: '#2b5490', ring: '43,84,144',
      bi: () => `${fibre()} 0 0/420px 420px,${grain(.36, .24, .08, .55, .011, .34, 3, 260)},${grain(.3, .2, .08, .5, .85, .85, 1, 180)},radial-gradient(90% 70% at 22% 0%,rgba(255,248,226,.75),rgba(255,248,226,0) 70%),linear-gradient(170deg,#ecdfc4,#dccba8)`,
      M: 'linear-gradient(180deg,#3a68a8,#27508a)', Ms: 'inset 0 1px 0 rgba(255,255,255,.18),0 2px 0 #1b3a68,0 9px 16px -10px rgba(27,58,104,.8)',
      P: 'linear-gradient(180deg,#fdf7e8,#f6ecd5)', Ps: '0 0 0 1px rgba(112,82,38,.32),0 2px 0 rgba(112,82,38,.26),0 9px 16px -11px rgba(84,58,20,.55)',
      G: 'linear-gradient(180deg,rgba(252,246,231,.98),rgba(245,236,214,.98))', Gs: '0 0 0 1px rgba(112,82,38,.26),0 2px 0 rgba(112,82,38,.16),0 14px 28px -16px rgba(84,58,20,.55)', E: 'rgba(255,250,236,.4)',
      pb: '#f5ebd3', Pan: 'linear-gradient(180deg,#fcf6e7,#f5ebd3)', PanS: '0 0 0 1px rgba(112,82,38,.28),0 3px 0 rgba(112,82,38,.18),0 34px 64px -28px rgba(84,58,20,.65)',
      F: 'rgba(112,82,38,.09)', Fl: 'rgba(112,82,38,.28)', Veil: 'rgba(228,214,186,.80)', line: 'rgba(112,82,38,.24)', Sw: 'linear-gradient(180deg,#3a68a8,#27508a)', gp: 'linear-gradient(180deg,rgba(252,246,231,.98),rgba(245,236,214,.98))',
      card: { bg: '#fcf6e8', bd: '1px solid rgba(112,82,38,.38)', r: 5, sh: '0 2px 0 rgba(112,82,38,.16),0 18px 30px -20px rgba(84,58,20,.55)', tex: 1 },
      flow: [['255,247,218', .55, '-20%', '-40%', 80, 96, 0], ['255,238,196', .40, '44%', '10%', 74, 90, 1]]
    }
  };
  const S = k => `html.gd[data-lk=${k}][data-lk][data-lk]`;
  let css = `
  .lkFlow,.lkFlow canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.lkFlow{overflow:hidden}`;
  for (const [k, t] of Object.entries(LK)) css += `
  ${S(k)}{--gdBc:${t.bc};--gdBi:none;--gdM:${t.M};--gdMs:${t.Ms};--gdOn:${t.on};--gdP:${t.P};--gdPs:${t.Ps};--gdE:${t.E};--gdG:${t.G};--gdGs:${t.Gs};--gdInk:${t.ink};--gdLn:${t.ln};--gdF:${t.F};--gdFl:${t.Fl};--gdPan:${t.Pan};--gdPanS:${t.PanS};--gdVeil:${t.Veil};--gdSw:${t.Sw}}
  ${S(k)} body.ui2[data-theme]{--ink:${t.ink}!important;--pane:${t.pane}!important;--line:${t.line}!important;--accent:${t.ln};--on-accent:${t.on};--mut:${t.mut}!important}
  ${S(k)} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(${t.ring},.45)!important}${S(k)} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:${t.ln}!important}
  ${S(k)} body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])):focus,${S(k)} #ntGate#ntGate input:focus,${S(k)} #ntt#ntt input:focus{box-shadow:0 0 0 3px rgba(${t.ring},.22)!important}
  ${S(k)} #nav #segi::after{background:${t.ln}!important}
  ${S(k)} #lnMenu{background:${t.Pan};box-shadow:${t.PanS};border-color:transparent}
  ${S(k)}.lnN{--gp:${t.gp};--gc:${t.F}}${S(k)}.lnN #nqAI{background:${t.M}!important;color:${t.on}!important;box-shadow:${t.Ms}!important}
  ${S(k)} #ntFiles#ntFiles,${S(k)} #nqOnb{--mut:${t.mut};--accent:${t.ln};--sheet:${t.pane};--gdF1:${t.dark ? 'rgba(255,255,255,.035)' : 'rgba(255,251,240,.5)'};--tint:rgba(${t.ring},.15)}
  ${S(k)} #ntFiles#ntFiles{background:${t.bi()}!important;background-color:${t.bc}!important}
  ${S(k)} #lnSky{background:none!important;z-index:0}
  ${S(k)} :is(#ntt#ntt,#mxRec#mxRec,#ntGate#ntGate,#lnView){background:${t.bi()}!important;background-color:${t.bc}!important;background-attachment:fixed!important}
  ${S(k)}.ln body.ui2.ui2 #settings#settings.lnSec>.row:has(#sclose){background:linear-gradient(180deg,transparent,${t.pb} 34%)!important}
  ${S(k)}.lnN{--lnSq:${t.pane}}${S(k)} #ntFiles#ntFiles #ntHo .hoMini .hoTiny{background:linear-gradient(transparent,${t.pb} 40%)!important}${S(k)} #lnMenu .sw7 u{box-shadow:0 0 0 2px ${t.pane}}
  ${S(k)} #sbOv{background:transparent!important${t.dark ? ';mix-blend-mode:lighten' : ''}}
  ${S(k)} #lnFst path:last-child{stroke:${t.dark ? t.pic : t.ln}}`;
  /* 按鍵自己的樣子 */
  css += `
  ${S('paper')} body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{background:radial-gradient(70% 60% at 36% 24%,rgba(255,214,190,.28),rgba(255,214,190,0)),linear-gradient(180deg,#cf4f37,#b03722)!important;box-shadow:0 0 0 1px #8f2b19,0 2px 0 #7d2414,0 10px 18px -10px rgba(140,40,20,.8)!important}   /* 紙本：麥克風是一顆朱紅印章 */
  ${S('paper')} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(190,68,44,.4)!important}${S('paper')} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:#be442c!important}
  ${S('chalk')} body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{outline:2px dashed rgba(255,246,240,.5);outline-offset:4px}
  ${S('chalk')} body.ux.ui2[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{opacity:0!important}`;

  let flowOn = true; try { flowOn = localStorage.getItem('nt_flow') !== '0'; } catch (e) {}
  /* 流動的光。原本三團各佔一整層，畫面靜止時也要一直疊三層滿版半透明，筆記頁用電多一倍以上；
     改成先畫在一張 80×50 的小畫布，一秒 8 次，瀏覽器放大時自然糊開，螢幕上永遠只有一層。
     f.still(true) 停住（提筆、縮放時）；上課中、頁面看不到、使用者關掉動態效果時也不畫。 */
  const W = 80, HH = 50, calm = matchMedia('(prefers-reduced-motion:reduce)');
  function blob([c, a]) { const v = D.createElement('canvas'); v.width = v.height = 64; const x = v.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [.25, .82], [.5, .44], [.75, .13], [1, 0]].forEach(([p, k]) => g.addColorStop(p, `rgba(${c},${a * k})`)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return v; }
  const away = () => { try { const e = window.frameElement; if (!e) return false; const s = parent.getComputedStyle(e); return s.visibility === 'hidden' || +s.opacity < .05; } catch (e) { return false; } };
  const busy = () => H.classList.contains('ntSkinStill') || D.body.classList.contains('live') || D.body.classList.contains('ai');
  function flow(k) {
    const f = D.createElement('div'); f.className = 'lkFlow'; f.setAttribute('aria-hidden', 'true'); if (LK[k].st) f.style.background = LK[k].st(); f.still = () => {};
    if (!flowOn) return f;
    const v = D.createElement('canvas'), x = v.getContext('2d'); v.width = W; v.height = HH; f.append(v);
    const B = LK[k].flow.map((b, i) => ({ v: blob(b), x: parseFloat(b[2]) / 100, y: parseFloat(b[3]) / 100, w: b[4] / 100, h: b[5] * 1.3 / 100, s: 1 / (15 + i * 3.7), p: i * 2.1 }));
    let t = 0, n = 0, hold = false, off = false, was = false;
    const draw = () => { x.clearRect(0, 0, W, HH); for (const b of B) { const a = t * b.s + b.p; x.drawImage(b.v, (b.x + Math.sin(a) * .22) * W, (b.y + Math.cos(a * .8) * .17) * HH, b.w * W, b.h * HH); } };
    draw();
    const id = setInterval(() => {
      if (f.isConnected) was = true; else { if (was) clearInterval(id); return; }
      if (hold || D.hidden || calm.matches || busy()) return;
      if (n++ % 6 === 0) off = away(); if (off) return;
      t += .125; draw();
    }, 125);
    f.still = b => { hold = b; };
    return f;
  }
  const back = k => `${LK[k].bi()}`;
  window.__ntLooks = { LK, css, flow, back, has: k => !!LK[k], mark: P => { const k = P && LK[P.id] ? P.id : ''; if (k) { if (H.dataset.lk !== k) H.dataset.lk = k; } else if (H.dataset.lk) delete H.dataset.lk; return !!k; } };
})();
