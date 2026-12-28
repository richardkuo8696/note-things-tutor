/* 深夜藍、黑板、紙本三種外觀的特色（12/25 Richard：不要每種都是金色點綴，背景要有流動的光，但不能吃效能）。
   根因：這三種外觀以前只有底色不同，點綴色都用同一個預設金色，按鍵也沒有自己的樣子。
   做法：和白金／黑金共用同一套元件樣式（html.gd），這裡只換一組顏色與材質變數，所以每個面板、按鍵都一起變。
   外框、學習頁、筆記頁、手機都載入這一份。色票的點綴色在 app/build.py 的 lookpal()。
   流動的光：一張 80×50 的小畫布放大成柔光，一秒畫 12 次；寫字、縮放、上課中、看不到時停住。
   深夜藍不要白色的點、紙本不要一條一條的線（12/25 Richard）。
   nt_flow=0 不要流動。 */
(() => {
  'use strict';
  const D = document, H = D.documentElement;
  const svg = (w, h, b) => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${b}</svg>`) + '")';
  /* 紋路：r,g,b＝顏色 0～1；k＝濃度；fx,fy＝粗細 */
  const grain = (r, g, b, k, fx, fy, oct, sz, cut = .5) => svg(sz, sz, `<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${fx} ${fy}' numOctaves='${oct}' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 ${-k * cut}'/></filter><rect width='100%' height='100%' filter='url(#n)'/>`);
  /* 紙面：細緻均勻的顆粒加一點凹凸，沒有任何方向的線條 */
  const tooth = () => svg(240, 240, "<filter id='t' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' seed='5' stitchTiles='stitch'/><feDiffuseLighting surfaceScale='.9' lighting-color='#fff'><feDistantLight azimuth='235' elevation='58'/></feDiffuseLighting><feColorMatrix values='0 0 0 0 .33 0 0 0 0 .22 0 0 0 0 .07 -1.5 0 0 0 1.35'/></filter><rect width='100%' height='100%' filter='url(#t)'/>");
  /* 板擦擦過的痕跡 */
  const smear = () => { let q = 11, b = ''; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) { const x = r() * 700 - 60, y = 30 + r() * 580, w = 300 + r() * 380, d = r() * 46 - 23, t = r() * 40 - 20, a = r() < .8 ? '#eef5e8' : '#0b1710'; for (let j = 0; j < 13; j++) { const o = j * 5.2 - 32, e = r() * 46; b += `<path d='M${(x + e) | 0} ${(y + o) | 0}Q${(x + w / 2) | 0} ${(y + o + d) | 0} ${(x + w - e) | 0} ${(y + o + t) | 0}' stroke='${a}' stroke-width='${(3 + r() * 5).toFixed(1)}' stroke-opacity='${(.008 + r() * .026).toFixed(3)}'/>`; } }
    return svg(900, 640, `<filter id='b' x='-5%' y='-5%' width='110%' height='110%'><feGaussianBlur stdDeviation='1.6'/></filter><g fill='none' stroke-linecap='round' filter='url(#b)'>${b}</g>`); };

  /* 紋路先算成一般圖片再用。根因（12/26 Richard：紙本、深夜藍、黑板的動畫微微卡）：這些紋路是 SVG 濾鏡，只要那一塊要重畫，瀏覽器就把整片噪點重算一次；
     開檔案頁、換分頁、面板動的時候都會重畫。算好的圖片只要貼上去。還沒算好之前先沒有紋路，底色一樣 */
  const TEX = { tooth: [tooth, 240, 240, 2], age: [() => grain(.36, .24, .08, .16, .012, .012, 2, 520), 520, 520, .5], dust: [() => grain(.93, .97, .9, .3, .5, .5, 3, 260, .54), 260, 260, 1], smear: [smear, 900, 640, .8], rub: [() => grain(0, 0, 0, 5.2, .5, .7, 3, 200, .28), 200, 200, 2] }, USE = { paper: ['tooth', 'age'], chalk: ['smear', 'dust', 'rub'] };
  const tex = n => `var(--lkT-${n},linear-gradient(transparent,transparent)) 0 0/`, made = {};
  function bake(k) {
    for (const n of USE[k] || []) { if (made[n]) continue; made[n] = 1; const [f, w, h, q] = TEX[n], u = f(), m = Math.max(.25, q * (q > 1 ? Math.min(2, Math.max(1, devicePixelRatio || 1)) / 2 : 1)), i = new Image();
      const put = v => { const s = D.createElement('style'); s.textContent = `html{--lkT-${n}:${v}}`; (D.head || H).append(s); };
      i.onload = () => { try { const c = D.createElement('canvas'); c.width = w * m; c.height = h * m; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); c.toBlob(b => put(b ? `url("${URL.createObjectURL(b)}")` : u)); } catch (e) { put(u); } }; i.onerror = () => put(u); i.src = u.slice(5, -2); }
  }

  const LK = {
    midnight: {
      dark: 1, bc: '#070c1a', ink: '#e8f2ff', mut: '#b0c2e3', pane: '#111a34', on: '#04142a', ln: '#62cfff', pic: '#1f7fe0', ring: '98,207,255',
      bi: () => `linear-gradient(rgba(110,190,255,.055) 1px,transparent 1px) 0 0/56px 56px,linear-gradient(90deg,rgba(110,190,255,.055) 1px,transparent 1px) 0 0/56px 56px,radial-gradient(80% 60% at 78% -8%,#17305f 0%,rgba(23,48,95,0) 70%),radial-gradient(70% 55% at 6% 108%,#24195a 0%,rgba(36,25,90,0) 70%),linear-gradient(165deg,#0a1226,#060a16)`,
      M: 'linear-gradient(135deg,#7fd8ff,#57a8ff)', Ms: '0 0 24px -8px rgba(74,176,255,.65)',
      P: '#121c39', Ps: '0 0 0 1px rgba(120,205,255,.24)',
      G: 'rgba(14,23,48,.97)', Gs: '0 0 0 1px rgba(120,205,255,.18),0 16px 36px -18px rgba(0,0,0,.8)', E: 'transparent',
      pb: '#0d1530', Pan: '#0f1833', PanS: '0 0 0 1px rgba(120,205,255,.22),0 40px 80px -30px rgba(0,0,0,.9)',
      F: 'rgba(130,200,255,.085)', Fl: 'rgba(120,205,255,.24)', Veil: 'rgba(5,9,20,.72)', line: 'rgba(120,205,255,.18)', Sw: '#4fb1ff', gp: '#0f1833', core: 'linear-gradient(180deg,#0f1a38,#060b1a)', ringc: '#2d6fd0,#9fe6ff 12%,#e3f8ff 17%,#5fbfff 30%,#2a63c4 45%,#7fd8ff 58%,#d6f4ff 64%,#4a93ff 78%,#2d6fd0',
      card: { bg: '#111b38', bd: '1px solid rgba(98,207,255,.38)', r: 16, sh: '0 0 0 1px rgba(98,207,255,.08),0 0 26px rgba(74,160,255,.22)' },
      flow: [['40,150,255', .34, '-22%', '-46%', 86, 92, 0], ['120,80,255', .30, '46%', '34%', 84, 96, 1], ['50,230,225', .20, '34%', '-52%', 78, 84, 2]]
    },
    chalk: {
      dark: 1, bc: '#1b2a22', ink: '#f1f5ec', mut: '#b2c4b4', pane: '#26392f', on: '#3b1814', ln: '#f6b1a6', pic: '#d9705f', ring: '246,177,166',
      bi: () => `${tex('smear')}max(100vw,1200px) auto,${tex('dust')}260px 260px,radial-gradient(70% 60% at 50% 30%,#2b4236 0%,rgba(43,66,54,0) 72%),linear-gradient(180deg,#22342a,#182720)`,
      M: '#f4b3a8', Ms: 'none',
      P: '#2a4034', Ps: 'inset 0 0 0 1.25px rgba(241,245,236,.30)',
      G: 'rgba(36,55,45,.97)', Gs: 'inset 0 0 0 1px rgba(241,245,236,.20),0 16px 32px -20px rgba(0,0,0,.7)', E: 'transparent',
      pb: '#24372d', Pan: '#263a30', PanS: 'inset 0 0 0 1.25px rgba(241,245,236,.24),0 40px 72px -30px rgba(0,0,0,.8)',
      F: 'rgba(241,245,236,.075)', Fl: 'rgba(241,245,236,.26)', Veil: 'rgba(18,30,24,.74)', line: 'rgba(241,245,236,.18)', Sw: '#ec9f92', gp: '#263a30', core: 'linear-gradient(180deg,#1a2820,#101a14)', ringc: '#b9776c,#f6c9c0 12%,#fff0ec 17%,#eaa498 32%,#a8685e 46%,#f0b5aa 60%,#ffe7e2 66%,#d98f83 82%,#b9776c',
      card: { bg: '#24372d', bd: '2px dashed rgba(241,245,236,.42)', r: 8, sh: 'none', tex: 1 },
      flow: [['214,240,220', .10, '-18%', '-30%', 90, 100, 0], ['246,190,176', .07, '40%', '20%', 84, 96, 1]]
    },
    paper: {
      dark: 0, bc: '#e3d5b8', ink: '#2a2520', mut: '#6b5c45', pane: '#faf3e2', on: '#fdf7e8', ln: '#2b5490', ring: '43,84,144',
      bi: () => `${tex('tooth')}240px 240px,${tex('age')}520px 520px,radial-gradient(90% 70% at 22% 0%,rgba(255,248,226,.75),rgba(255,248,226,0) 70%),linear-gradient(170deg,#ecdfc4,#dccba8)`,
      M: '#2b5490', Ms: 'none',
      P: '#fbf5e5', Ps: '0 0 0 1px rgba(112,82,38,.24)',
      G: 'rgba(250,244,228,.98)', Gs: '0 0 0 1px rgba(112,82,38,.2),0 14px 30px -20px rgba(84,58,20,.5)', E: 'transparent',
      pb: '#f5ebd3', Pan: '#faf4e4', PanS: '0 0 0 1px rgba(112,82,38,.22),0 36px 70px -34px rgba(84,58,20,.6)',
      F: 'rgba(112,82,38,.09)', Fl: 'rgba(112,82,38,.28)', Veil: 'rgba(228,214,186,.80)', line: 'rgba(112,82,38,.24)', Sw: '#2b5490', gp: '#faf4e4', core: 'linear-gradient(180deg,#2b5490,#1f4176)', ringc: '#16305a,#8fb0dc 12%,#dbe8f8 17%,#5b85c0 32%,#16305a 46%,#7fa3d4 60%,#cfdff4 66%,#3f6aa8 82%,#16305a',
      card: { bg: '#fcf6e8', bd: '1px solid rgba(112,82,38,.38)', r: 5, sh: '0 22px 40px -32px rgba(84,58,20,.5)', tex: 1 },
      flow: [['255,247,218', .55, '-20%', '-40%', 80, 96, 0], ['255,238,196', .40, '44%', '10%', 74, 90, 1]]
    }
  };
  const S = k => `html.gd[data-lk=${k}][data-lk][data-lk]`;
  let css = `
  .lkFlow,.lkFlow canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.lkFlow{overflow:hidden}`;
  for (const [k, t] of Object.entries(LK)) css += `
  ${S(k)}{--gdBc:${t.bc};--gdBi:none;--gdM:${t.M};--gdMs:${t.Ms};--gdOn:${t.on};--gdP:${t.P};--gdPs:${t.Ps};--gdE:${t.E};--gdG:${t.G};--gdGs:${t.Gs};--gdInk:${t.ink};--gdLn:${t.ln};--gdF:${t.F};--gdFl:${t.Fl};--gdPanF:${t.Pan};--gdPanO:${t.Pan};--gdPan:${t.Pan}${t.dark ? 'b8' : 'd0'};--gdPanB:blur(26px) saturate(1.5)${t.dark ? ' brightness(.3)' : ''};--gdPanS:${t.PanS};--gdVeil:${t.Veil};--gdSw:${t.Sw};--gdA:${t.P};--gdAs:inset 0 0 0 1.5px ${t.ln};--gdMic:${t.core} padding-box,conic-gradient(from 215deg,${t.ringc}) border-box;--gdMicS:0 10px 24px -14px rgba(0,0,0,.6);--gdMicOn:${k === 'paper' ? '#fdf7e8' : t.ln}}
  ${S(k)}.ntNoGl.ntNoGl{--gdPan:${t.Pan};--gdPanB:none}   /* 觸控平板、手機不用即時模糊：上面那條的優先權比 gold.js 高，會把它蓋掉，這三種外觀在平板上一直偷偷開著模糊，是微卡的主因 */
  ${S(k)} body.ui2[data-theme]{--ink:${t.ink}!important;--pane:${t.pane}!important;--line:${t.line}!important;--accent:${t.ln};--on-accent:${t.on};--mut:${t.mut}!important}
  ${S(k)} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(${t.ring},.45)!important}${S(k)} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:${t.ln}!important}
  ${S(k)} body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])):focus,${S(k)} #ntGate#ntGate input:focus,${S(k)} #ntt#ntt input:focus{box-shadow:0 0 0 3px rgba(${t.ring},.22)!important}
  ${S(k)} #lnMenu{background:${t.Pan};box-shadow:${t.PanS};border-color:transparent}
  ${S(k)}.lnN{--gp:${t.gp};--gc:${t.F}}
  ${S(k)} #ntFiles#ntFiles,${S(k)} #nqOnb{--mut:${t.mut};--accent:${t.ln};--sheet:${t.pane};--gdF1:${t.dark ? 'rgba(255,255,255,.035)' : 'rgba(255,251,240,.5)'};--tint:rgba(${t.ring},.15)}
  ${S(k)} #ntFiles#ntFiles{background:${t.bi()}!important;background-color:${t.bc}!important}
  ${S(k)} #lnSky{background:none!important;z-index:0}
  ${S(k)} :is(#ntt#ntt,#mxRec#mxRec,#ntGate#ntGate){background:${t.bi()}!important;background-color:${t.bc}!important;background-attachment:fixed!important}
  ${S(k)}.ln body.ui2.ui2 #settings#settings.lnSec>.row:has(#sclose){background:linear-gradient(180deg,transparent,${t.Pan} 34%)!important}
  ${S(k)}.lnN{--lnSq:${t.Pan}}${S(k)} #ntFiles#ntFiles #ntHo .hoMini .hoTiny{background:linear-gradient(transparent,${t.Pan} 26px)!important}${S(k)} #lnMenu .sw7 u{box-shadow:0 0 0 2px ${t.pane}}
  ${S(k)} #lnView#lnView{background:none!important}${S(k)}.lnVw #sbOv{opacity:0!important}   /* 回看舊圖：直接透出同一張底，不另外鋪一塊（邊緣會看到接縫）；現在的圖先藏起來 */
  ${S(k)} #sbOv{background:transparent!important${t.dark ? ';mix-blend-mode:lighten' : ''}}
  ${S(k)} #lnFst path:last-child{stroke:${t.dark ? t.pic : t.ln}}`;
  /* 按鍵自己的樣子 */
  css += `
  ${S('paper')} body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{background:linear-gradient(#b8452f,#b8452f) padding-box,conic-gradient(from 215deg,#d27a65,#f3c9bb 16%,#dd9380 40%,#efbfb0 64%,#d27a65) border-box!important;box-shadow:0 10px 22px -14px rgba(120,36,20,.7)!important}   /* 紙本：麥克風是一顆朱紅印章 */
  ${S('paper')} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(190,68,44,.4)!important}${S('paper')} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:#be442c!important}
  ${S('chalk')} body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{outline:2px dashed rgba(255,246,240,.5);outline-offset:4px}
  ${S('chalk')} body.ux.ui2[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{opacity:0!important}
  ${S('chalk')} #lnHome h1{-webkit-mask:var(--lkT-rub,linear-gradient(#000,#000)) 0 0/200px 200px,linear-gradient(rgba(0,0,0,.4),rgba(0,0,0,.4));mask:var(--lkT-rub,linear-gradient(#000,#000)) 0 0/200px 200px,linear-gradient(rgba(0,0,0,.4),rgba(0,0,0,.4))}@media(max-width:700px){${S('chalk')} #lnHome h1{-webkit-mask:var(--lkT-rub,linear-gradient(#000,#000)) 0 0/200px 200px,linear-gradient(rgba(0,0,0,.66),rgba(0,0,0,.66));mask:var(--lkT-rub,linear-gradient(#000,#000)) 0 0/200px 200px,linear-gradient(rgba(0,0,0,.66),rgba(0,0,0,.66))}}`;   /* 大標題是用粉筆寫的：字裡面有沒塗滿的顆粒 */

  let flowOn = true; try { flowOn = localStorage.getItem('nt_flow') !== '0'; } catch (e) {}
  /* 流動的光。原本三團各佔一整層，畫面靜止時也要一直疊三層滿版半透明，筆記頁用電多一倍以上；
     改成先畫在一張 80×50 的小畫布，一秒 12 次，瀏覽器放大時自然糊開，螢幕上永遠只有一層。
     f.still(true) 停住（提筆、縮放時）；上課中、頁面看不到、使用者關掉動態效果時也不畫。 */
  const W = 80, HH = 50, calm = matchMedia('(prefers-reduced-motion:reduce)');
  function blob([c, a]) { const v = D.createElement('canvas'); v.width = v.height = 64; const x = v.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [.25, .82], [.5, .44], [.75, .13], [1, 0]].forEach(([p, k]) => g.addColorStop(p, `rgba(${c},${a * k})`)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return v; }
  const away = () => { try { const e = window.frameElement; if (!e) return false; const s = parent.getComputedStyle(e); return s.visibility === 'hidden' || +s.opacity < .05; } catch (e) { return false; } };
  /* 按了任何東西的一秒內、面板在動的時候流光先停：它是滿版的，每畫一次整個畫面就要重疊一次，會跟動畫搶。慢到一圈 21 秒，停一下看不出來 */
  let tap = -1e9; const hit = () => { tap = performance.now(); }; { const W0 = [window]; try { for (let w = window; w !== w.parent; w = w.parent) { w.parent.document; W0.push(w.parent); } } catch (e) {} W0.forEach(w => { try { w.addEventListener('pointerdown', hit, { capture: true, passive: true }); } catch (e) {} }); }
  const busy = () => H.classList.contains('ntSkinStill') || D.body.classList.contains('live') || D.body.classList.contains('ai');
  function flow(k) {
    const f = D.createElement('div'); f.className = 'lkFlow'; f.setAttribute('aria-hidden', 'true'); f.still = () => {};
    if (!flowOn) return f;
    const v = D.createElement('canvas'), x = v.getContext('2d'); v.width = W; v.height = HH; f.append(v);
    const B = LK[k].flow.map((b, i) => ({ v: blob(b), x: parseFloat(b[2]) / 100, y: parseFloat(b[3]) / 100, w: b[4] / 100, h: b[5] * 1.3 / 100, s: 1 / (3.4 + i * 1.3), p: i * 2.1 }));
    let t = 0, n = 0, hold = false, off = false, was = false;
    const draw = () => { x.clearRect(0, 0, W, HH); for (const b of B) { const a = t * b.s + b.p; x.drawImage(b.v, (b.x + Math.sin(a) * .34) * W, (b.y + Math.cos(a * .8) * .26) * HH, b.w * W, b.h * HH); } };
    draw();
    const id = setInterval(() => {
      if (f.isConnected) was = true; else { if (was) clearInterval(id); return; }
      if (hold || D.hidden || calm.matches || busy() || performance.now() - tap < 1100 || (window.__ntFluid && window.__ntFluid.moving())) return;
      if (n++ % 10 === 0) off = away(); if (off) return;
      t += .08; draw();
    }, 80);
    f.still = b => { hold = b; };
    return f;
  }
  const back = k => { bake(k); return LK[k].bi(); };
  window.__ntLooks = { LK, css, flow, back, has: k => !!LK[k], mark: P => { const k = P && LK[P.id] ? P.id : ''; if (k) { if (H.dataset.lk !== k) H.dataset.lk = k; bake(k); } else if (H.dataset.lk) delete H.dataset.lk; return !!k; } };
})();
