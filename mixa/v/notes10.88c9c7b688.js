window.LINE_PAGE="notes";
/* 不說廢話（12/25 Richard：不用有這種解釋性文字，例如「筆盒已收起」）。
   畫面上看得出來的事、教人怎麼操作的句子，一律不跳提示。三頁所有提示都先問這一支，名單只有這一份。
   留著的：錯誤、還在跑的進度、看不到結果的事（備份、匯出、複製）、可以復原的刪除、「再按一次」的確認。
   要看原本的提示：localStorage nt_hush=0 */
(() => {
  'use strict';
  let off = false; try { off = localStorage.getItem('nt_hush') === '0'; } catch (e) {}
  const R = [
    /^筆盒已(收起|展開)/, /^已(移出|放進)筆盒/, /^(雷射筆：|沿著直尺|拖曳移動|拉邊改大小|點一下要調整|點 × 刪除)/, /^標籤：/, /^\d+ 列 × \d+ 欄$/, /^(筆記模式|出題模式)$/, /^已設定$/,
    /^已刪除(文字|表格|座標軸|圖片|空白方塊)?$/, /^已移到最上層$/, /^已放到筆記$/, /^已(加|移除)書籤$/, /^已複製這一頁$/, /^已調整頁面順序$/, /^已(改名|移動|還原|復原|重做)$/, /^已還原(，按復原可以取消|設定)$/, /^已(貼上題目|更新這一題)$/,
    /^講義(會跟著筆記|不跟著)翻/, /^(已開：停筆|已關閉安靜批改|已關閉自動動畫|回答完由 Claude 判斷)/, /^提問時(會附上目前頁面|不附頁面)$/, /^已(儲存講義設定|選資料夾)/, /^已套用/, /^已恢復(預設設定|聲音)$/, /^已取消(匯入|匯出|釘選)/, /^已釘選/, /^已加入常用色$/, /^已建立錯題複習$/,
    /^(這堂課的重點已放進筆記|已把 \d+ 份課堂重點放進筆記)$/, /^已靜音/, /^文字輸入模式：/, /^(深度模式：|回到一般模式)/, /^已(刪除|移出雲端空間)「/, /^已整理好重點$/, /^整理建議好了$/, /^總複習畫好了/, /^(Claude )?畫好了$/, /^看完了$/
  ];
  window.__ntHush = t => !off && R.some(r => r.test(String(t == null ? '' : t).trim()));
})();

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

/* 每種外觀自己的元件樣子（12/26 Richard：每個元件在不同的背景風格與主題，都要有自己的特色）。
   白金＝珠寶盒：珍珠面，外細線加內圈一道金色細線。
   黑金＝腕錶面盤：上緣一道香檳金光，面板頂端有錶圈的短刻度。
   深夜藍＝全息儀表：切角，另外兩角有青色角框；選到是左邊亮條加往右淡掉的光。
   黑板＝粉筆：邊線是粉筆畫的（兩筆、有斷點），主要按鍵是斜斜塗滿的粉筆，選到是底下畫一道。
   紙本＝文具：卡片右上摺角，選到是螢光筆畫過，分隔是打孔線，主要按鍵是雙線標籤。
   教學元件的那一份在 mixa/look.js，方向相同。
   規則：
   1. 全部是靜態的：背景圖層、內陰影、圓角。不用動畫、即時模糊、SVG filter，也不加新的 DOM（這三種外觀最怕每一格重算）。
   2. 顏色取自 gold.js 的 --gd* 和 looks.js 的 LK，這裡不另外定主色。
   3. 只改樣子，不改大小和位置，不然各頁排版要重測。
   4. 切角、摺角用 corner-shape；不支援的瀏覽器（iPad）會退回圓角，仍然好看。
   nt_kit=0 關掉。 */
(() => {
  'use strict';
  try { if (localStorage.getItem('nt_kit') === '0') return; } catch (e) {}
  const url = s => 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
  /* 一組選擇器攤開成一條一條，優先權加在 html 上（:not(#_…)）。不要寫成 :is(整組)：瀏覽器沒辦法先用 id／class 篩，每個元件都要比對一百多條，切頁多約 80 ms（慢 4 倍時） */
  const cut1 = l => { const o = []; let d = 0, b = ''; for (const c of l) { if (c === '(') d++; else if (c === ')') d--; if (c === ',' && !d) { o.push(b); b = ''; } else b += c; } return o.concat(b); };
  /* 每一頁只放自己有的元件：[class*=…]、:has() 寫在學習頁，會讓那頁每次換 class 都多檢查一輪 */
  const PAGE = window.LINE_PAGE, NOTE = /lnBead|_sheet_|aside|^main|#ntFiles|#nf|#nq|#ntHo|#v5|lnStart|mgCup|aria-label|lnPgM|_(preset|brushBtn|swatch|slider|primary)_/, SHELL = /^#(nav|seg|setp|set\b(?!tings)|dnT|pgT)/;
  const here = q => (SHELL.test(q.trim()) ? 'shell' : NOTE.test(q) ? 'notes' : 'learn') === (PAGE === 'phone' ? 'learn' : PAGE);
  const up = (P, l, x = '') => cut1(l).filter(here).map(q => `${P}:not(#_#_#_#_#_) ${q}${x}`).join();
  const NAV = 'main > nav[aria-label="工具列"]', PG = 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])';
  const G = {
    panel: '#settings,#clov,#cvPanel,#catDel,#ntAgentPanel,.ntq-card,#lnMenu,#agMenu,#v5Pop,#ntHo .hoSheet,#nfDlg .nfSheet,section[aria-label="AI 整理"],aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11),#nqPg .sh,#nqPg .menu,#nqMoreM,#nqImgMenu,#nttEnd,.mxCard,#ntGate .bx,#setp',
    bar: `#nav,${NAV},${PG},#nqImgBar,#nqSnap .bar`,
    card: '.lnStart button,.mgCup,#mxRec .it,#lnMenu .tl button',
    pane: '#nfFolders,#ntFiles main',
    key: '#ntFiles .nfBtn,#ntFiles .nfMini:not(.ico),#v5Add,#v5Gear,#settings button:not(#lnSetNav button,.x),#ntAgentPanel button,.ntq-btns button,#ntt button:not(.t,.x),#ntGate form button,.mxBtn,.lnPill,#nttBtn,#lnEnd,#nttEnd button,#catDel button,section[aria-label="AI 整理"] :is(._primary_1ryp0_46,._primary_1v79y_45,._primary_1yi4o_31,._primary_r2n8g_73)',
    dot: '#mxKb,#mxMicP,#lnMo,#lnRc,#inkBar button[data-t=add]',
    main: '#ntFiles .nfBtn.pri,#hoGo,#hoSave,#v5Add,#settings button:is(.pri,.go,#ssave),#ntAgentPanel button:is(.pri,.go),.ntq-btns button.pri,#ntt button:is(.p,.sel):not(.t,.x),#ntGate form button,.mxBtn.pri,.lnPill:not(.w),#nttBtn.on,#nttEnd button.p,section[aria-label="AI 整理"] :is(._primary_1ryp0_46,._primary_1v79y_45,._primary_1yi4o_31,._primary_r2n8g_73)',
    tool: '#lnBead',
    row: '#nfFolders button.on,#lnSetNav button.on,#ntFiles #nfList .nfItem.cur,#segi',
    opt: 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._preset_1471r_37,._brushBtn_1471r_129)[aria-pressed=true],#lnMenu .tl .on,#ntHo .hoChips button.on,#ntHo .hoCont.on,#nfDlg .nfOpts button.on',
    chip: 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._preset_1471r_37,._brushBtn_1471r_129,:is(._preview_1471r_61,._preview_nn30s_14,._preview_rziz4_50))',
    sw: 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) :is(._swatch_rziz4_39,._swatch_wqv0i_25)',
    /* 輸入框、小方塊：只跟著換圓角 */
    fld: '#settings :is(select,textarea,input[type=text],input[type=url],input[type=password]),#ntAgentPanel textarea,#ntHo input[type=text],#ntHo textarea,#nfDlg input,#ntt input,.ntq-two>*,#ntHo .hoChips button,#ntHo .hoCont,#nqPg .sq,#nqPg .sq .ix,#nqPg .seg,#nqPg .seg button,#lnMenu .sg,#lnMenu .sg button',
    hr: '#lnMenu hr,#nfDlg hr,#nqMoreM hr,#nqPg .menu hr,.lnPgM hr,#lnPgM hr',
    book: '#ntFiles #nfList .nfItem>i',
    chk: '#settings input[type=checkbox],#dnT i,#pgT i'
  };
  const LINE = '#ntFiles #nfList .nfItem:not(:last-child)::after', THUMB = 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._slider_rziz4_2 input::-webkit-slider-thumb', TRACK = 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11) ._slider_rziz4_2 input::-webkit-slider-runnable-track';
  const css = [];
  /* o：{組名: 樣式}；on＝開關打開時；knob、knobOn＝開關的圓鈕 */
  const look = (P, o) => { for (const k in o) {
    if (k === 'vars') css.push(`${P}{${o[k]}}`);
    else if (/^(line|thumb|track)$/.test(k) && PAGE !== 'notes') continue;
    else if (k === 'line') css.push(`${P} ${LINE}{${o[k]}}`);
    else if (k === 'thumb') css.push(`${P} ${THUMB}{${o[k]}}`);
    else if (k === 'track') css.push(`${P} ${TRACK}{${o[k]}}`);
    else if (k === 'on') css.push(`${up(P, '#settings input[type=checkbox]:checked,#set.dn #dnT i,#set.pg #pgT i')}{${o[k]}}`);
    else if (k === 'knob') css.push(`${[up(P, '#settings input[type=checkbox]', '::before'), up(P, '#dnT i,#pgT i', '::after')].filter(Boolean).join()}{${o[k]}}`);
    else if (k === 'knobOn') css.push(`${[up(P, '#settings input[type=checkbox]:checked', '::before'), up(P, '#set.dn #dnT i,#set.pg #pgT i', '::after')].filter(Boolean).join()}{${o[k]}}`);
    else if (k === 'segi') css.push(`${up(P, '#segi')}{${o[k]}}`);
    else css.push(`${up(P, G[k])}{${o[k]}}`);
  } };
  const L = k => `html.gd[data-lk=${k}][data-lk][data-lk][data-lk]`, I = ';', imp = s => s.replace(/;/g, '!important;') + '!important';
  const lg = (d, ...s) => `linear-gradient(${d},${s.join()})`;

  /* ---------- 白金：珠寶盒 ---------- */
  { const P = 'html.gd:not(.gdK):not([data-lk])', ring = (d, c, a) => `inset 0 0 0 ${d}px ${c},inset 0 0 0 ${d + 1}px rgba(176,138,66,${a})`;
    look(P, {
      vars: `--ktB:${lg('0deg', 'rgba(176,138,66,.34)', 'rgba(176,138,66,.34)')} 50% calc(100% - 5px)/calc(100% - 52px) 1px no-repeat;--gdPs:0 0 0 1px rgba(32,26,14,.105),${ring(2.5, '#fdfcfa', .3)};--gdMs:0 0 0 1px #1a1815,${ring(2.5, '#211e19', .75)}`,
      panel: imp(`box-shadow:${ring(5, '#fdfcfa', .34)},var(--gdPanS)`),
      card: imp(`box-shadow:0 0 0 1px rgba(32,26,14,.105),${ring(5, '#fdfcfa', .32)}`),
      opt: imp(`box-shadow:inset 0 0 0 1.5px #b08a42,${ring(4, '#fffdf8', .5)}`),
      row: imp(`background:var(--gdA);box-shadow:inset 0 0 0 1px rgba(176,138,66,.5)`),
      tool: imp(`background:#fffdf8;box-shadow:inset 0 0 0 1.25px #b08a42,${ring(3.5, '#fffdf8', .4)}`),
      segi: imp(`background:var(--gdA);box-shadow:inset 0 0 0 1px rgba(176,138,66,.55)`),
      hr: imp(`opacity:1;background:${lg('90deg', 'transparent', 'rgba(176,138,66,.55) 50%', 'transparent')}`),
      line: imp(`background:${lg('90deg', 'rgba(176,138,66,.34)', 'rgba(176,138,66,.06)')}`),
      thumb: imp(`background:radial-gradient(circle,#b08a42 0 2.5px,#fffdf8 3px);box-shadow:inset 0 0 0 1.5px #b08a42,0 1px 4px rgba(60,42,10,.24)`),
      knob: imp(`background:#fffdf8;box-shadow:inset 0 0 0 1px rgba(176,138,66,.6),0 1px 2px rgba(20,16,8,.2)`),
      knobOn: imp(`background:radial-gradient(circle,#b08a42 0 2.5px,#fffdf8 3px);box-shadow:inset 0 0 0 1.5px #c9a55c`)
    }); }

  /* ---------- 黑金：腕錶面盤 ---------- */
  { const P = 'html.gd.gdK:not([data-lk])', tick = (h, a, s) => `repeating-linear-gradient(90deg,rgba(236,214,166,${a}) 0 1px,transparent 1px ${s}px) 50% 0/${h[0]} ${h[1]}px no-repeat`;
    const bezel = w => `${tick([w, 6], .62, 40)},${tick([w, 3], .34, 8)}`, glint = (w, a) => `radial-gradient(50% 100% at 50% 0,rgba(240,218,168,${a}),transparent) 50% 0/${w} 1.5px no-repeat`;
    look(P, {
      vars: `--gdPs:0 0 0 1px rgba(255,248,232,.115),inset 0 1px 0 rgba(240,218,168,.22);--gdA:${lg('180deg', 'rgba(224,194,130,.26)', 'rgba(224,194,130,.05) 62%')},#1f1e1b;--gdAs:inset 0 1.5px 0 #ecd6a6,0 0 0 1px rgba(224,194,130,.34)`,
      panel: imp(`background:${bezel('min(241px,62%)')},var(--gdPan)`),
      card: imp(`background:${bezel('81px')},var(--gdP);box-shadow:var(--gdPs)`),
      opt: imp(`background:var(--gdA);box-shadow:var(--gdAs)`),
      bar: imp(`box-shadow:inset 0 1px 0 rgba(240,218,168,.24),var(--gdGs)`),
      main: imp(`background:repeating-linear-gradient(90deg,rgba(255,250,235,.16) 0 1px,transparent 1px 3px),${lg('180deg', '#f1ddb0', '#d9bd82')};box-shadow:inset 0 0 0 1px rgba(255,244,214,.5)`),
      tool: imp(`background:${glint('90%', 1)},${lg('180deg', 'rgba(224,194,130,.24)', 'rgba(224,194,130,.04)')};box-shadow:inset 0 0 0 1px rgba(224,194,130,.24)`),
      row: imp(`background:${glint('86%', .95)},${lg('180deg', 'rgba(224,194,130,.1)', 'rgba(224,194,130,.03)')}`),
      hr: imp(`opacity:1;background:${lg('90deg', 'transparent', 'rgba(236,214,166,.4) 50%', 'transparent')}`),
      line: imp(`background:${lg('90deg', 'rgba(236,214,166,.26)', 'rgba(236,214,166,.04)')}`),
      track: imp(`height:12px;border-radius:2px;background:repeating-linear-gradient(90deg,rgba(236,214,166,.42) 0 1px,transparent 1px 5%) 0 100%/100% 5px no-repeat,${lg('90deg', '#dcc08a 0 var(--pct)', 'rgba(255,248,232,.16) var(--pct) 100%')} 0 0/100% 3px no-repeat`),
      thumb: imp(`width:10px;height:26px;margin-top:-10px;border-radius:5px;background:${lg('90deg', '#c9a865', '#f6e6c0 45%', '#b9944e')};box-shadow:0 2px 6px rgba(0,0,0,.6)`),
      knob: imp(`background:radial-gradient(circle,#8d816a 0 2px,#2b2a27 2.5px);box-shadow:inset 0 0 0 1.5px #8d816a`),
      knobOn: imp(`background:radial-gradient(circle,#ecd6a6 0 2px,#1b1a18 2.5px);box-shadow:inset 0 0 0 1.5px #1b1a18`)
    }); }

  /* ---------- 深夜藍：全息儀表 ---------- */
  { const C = '#62cfff', c = a => `rgba(120,205,255,${a})`, P = L('midnight'), b = (x, y, w, h) => `${lg('0deg', C, C)} ${x} ${y}/${w}px ${h}px no-repeat`;
    /* 右上、左下各一個角框；左上、右下是切角 */
    const frame = (i, n) => { const r = `calc(100% - ${i}px)`; return [b(r, i + 'px', n, 1.5), b(r, i + 'px', 1.5, n), b(i + 'px', r, n, 1.5), b(i + 'px', r, 1.5, n)].join(); };
    const cut = (r, s) => `border-radius:${r}px;border-top-left-radius:${s}px;border-bottom-right-radius:${s}px;corner-top-left-shape:bevel;corner-bottom-right-shape:bevel`;
    const beam = `${lg('0deg', C, C)} 0 50%/2.5px 56% no-repeat,${lg('90deg', c(.26), c(.03))}`;
    look(P, {
      vars: `--gdAs:inset 0 0 0 1px ${c(.55)},inset 0 -2px 0 ${C};--gdA:${lg('0deg', c(.24), c(.05))},#121c39`,
      panel: imp(`${cut(10, 22)};background:${frame(6, 14)},var(--gdPan)`),
      bar: imp(cut(10, 16)),
      card: imp(`${cut(8, 18)};background:${frame(6, 10)},var(--gdP)`),
      pane: imp(cut(10, 22)),
      key: imp(cut(8, 12)),
      dot: imp(cut(10, 13)),
      main: imp(`background:${lg('180deg', 'rgba(255,255,255,.34) 0 1.5px', 'transparent 1.5px')},linear-gradient(135deg,#7fd8ff,#57a8ff)`),
      row: imp(`border-radius:6px;background:${beam};box-shadow:none`),
      tool: imp(`${cut(5, 11)};background:${lg('0deg', C + ' 0 2px', c(.3) + ' 2px', c(.06))};box-shadow:inset 0 0 0 1px ${c(.4)}`),
      chip: imp('border-radius:6px'),
      fld: imp('border-radius:7px'),
      opt: imp(`${cut(6, 12)};background:var(--gdA);box-shadow:var(--gdAs)`),
      sw: imp('border-radius:7px'),
      hr: imp(`opacity:1;background:${lg('90deg', `${C} 0 14px`, c(.2) + ' 14px calc(100% - 14px)', `${C} calc(100% - 14px)`)}`),
      line: imp(`background:${lg('90deg', C + ' 0 10px', c(.14) + ' 10px')}`),
      book: imp(`border-radius:4px;border-top-right-radius:12px;corner-top-right-shape:bevel`),
      /* 分段格：一格一格亮起來 */
      track: imp(`height:8px;border-radius:0;background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 2px),#0f1833 calc(5% - 2px) 5%),${lg('90deg', `${C} 0 var(--pct)`, c(.2) + ' var(--pct) 100%')}`),
      thumb: imp(`width:12px;height:26px;margin-top:-9px;border-radius:3px;background:#e3f8ff;box-shadow:0 0 0 1px ${C},0 0 10px rgba(74,176,255,.8)`),
      chk: imp('border-radius:7px'),
      on: imp(`background:${c(.26)};box-shadow:inset 0 0 0 1.5px ${C}`),
      knob: imp(`border-radius:4px;background:#7e94bd;box-shadow:none`),
      knobOn: imp(`background:${C};box-shadow:0 0 10px rgba(74,176,255,.7)`)
    }); }

  /* ---------- 黑板：粉筆 ---------- */
  { const P = L('chalk'), W = '#f1f5ec', K = '#f6b1a6';
    /* 粉筆框：兩筆，第二筆淡一點、位置差一點，線上有斷點 */
    const box = (rx, o, c = W) => { const r = (d, x, w, a, da) => `<rect x='${d}' y='${d}' rx='${x}' style='width:calc(100% - ${2 * d}px);height:calc(100% - ${2 * d}px)' stroke-width='${w}' stroke-opacity='${(a * o).toFixed(2)}' stroke-dasharray='${da}'/>`;
      return url(`<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' fill='none' stroke='${c}'>${r(1.4, rx, .9, .95, '7 .7 13 .5 4 1.1 21 .6 9 .9')}${r(2, rx - .6, .8, .8, '3 1.2 11 .8 6 .5 2 1.4 17 1')}${r(2.6, Math.max(2, rx - 1.2), .6, .6, '5 2.500 9 4 2 1.500 13 3')}</svg>`); };
    const flat = 'box-shadow:none', drop = 'box-shadow:0 40px 72px -30px rgba(0,0,0,.8)';
    const scr = (c, w) => url(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 8' preserveAspectRatio='none' fill='none' stroke='${c}' stroke-linecap='round'><path d='M2 4.500C22 2.200 46 5.800 66 3.600S92 3 98 4.200' stroke-width='${w}' vector-effect='non-scaling-stroke'/><path d='M9 6.400C34 4.800 58 7 86 5.600' stroke-width='${w * .6}' stroke-opacity='.6' vector-effect='non-scaling-stroke'/></svg>`);
    const hatch = url("<svg xmlns='http://www.w3.org/2000/svg' width='46' height='46' stroke='#fff' stroke-linecap='round'><path d='M-4 14L14-4M-4 27L27-4M-4 38L38-4M-2 50L50-2M10 50L50 10M22 50L50 22M35 50L50 35' stroke-width='2.200' stroke-opacity='.2'/><path d='M-4 20L20-4M4 50L50 4M28 50L50 28' stroke='#8d3d30' stroke-width='1.200' stroke-opacity='.18'/></svg>");
    look(P, {
      vars: `--gdPs:none;--gdP:${box(21, .5)},#2b4236;--gdA:${box(15, .95, K)},#31493c;--gdAs:none;--ktB:${lg('0deg', 'rgba(241,245,236,.3)', 'rgba(241,245,236,.3)')} 50% calc(100% - 1.5px)/calc(100% - 52px) 1.2px no-repeat`,
      panel: imp(`background:${box(25, .46)},var(--gdPan);${drop}`),
      bar: imp(`background:var(--gdG);box-shadow:0 14px 30px -18px rgba(0,0,0,.75),inset 0 0 0 1px rgba(241,245,236,.07)`),
      tool: imp(`background:${box(17, .8, K)},${hatch},rgba(246,177,166,.13);${flat}`),
      card: imp(`background:${box(20, .5)},#2b4236;${flat}`),
      pane: imp(`background:rgba(13,24,18,.26);${flat}`),
      main: imp(`background:${hatch},#f4b3a8;${flat}`),
      row: imp(`background:${scr(K, 2)} 50% 100%/calc(100% - 28px) 9px no-repeat;${flat}`),
      segi: imp(`background:${scr(K, 2)} 50% calc(100% - 1px)/calc(100% - 22px) 8px no-repeat;${flat}`),
      opt: imp(`background:var(--gdA);${flat}`),
      sw: imp('border-radius:46% 54% 52% 48%/54% 47% 53% 46%'),
      hr: imp(`opacity:1;height:3px;background:${scr(W, 1.2)} 0 0/100% 3px no-repeat`),
      line: imp(`height:2px;background:repeating-linear-gradient(90deg,rgba(241,245,236,.3) 0 9px,transparent 9px 15px)`),
      book: imp(`background:${box(7, .5)},#2b4236;box-shadow:inset 4px 0 0 var(--c0,var(--gdLn))`),
      track: imp(`height:8px;border-radius:4px;background:repeating-linear-gradient(115deg,rgba(27,42,34,.34) 0 1px,transparent 1px 5px),${lg('90deg', `${K} 0 var(--pct)`, 'rgba(241,245,236,.22) var(--pct) 100%')}`),
      thumb: imp(`width:14px;height:28px;margin-top:-10px;border-radius:4px 5px 4px 6px;rotate:9deg;background:${lg('180deg', '#fff6f3 0 5px', '#f0a99d 5px')};box-shadow:0 2px 5px rgba(0,0,0,.4)`),
      chk: imp(`background:${box(12, .7)};${flat}`),
      on: imp(`background:${box(12, .95, K)},rgba(246,177,166,.22);${flat}`),
      knob: imp(`background:none;box-shadow:inset 0 0 0 1.75px rgba(241,245,236,.8);scale:.82;border-radius:47% 53% 51% 49%/53% 48% 52% 47%`),
      knobOn: imp(`background:${hatch},${K};box-shadow:none`)
    }); }

  /* ---------- 紙本：文具 ---------- */
  { const P = L('paper'), BR = a => `rgba(112,82,38,${a})`;
    const fold = n => `${lg('225deg', 'transparent 50%', '#e2cfa2 50%', '#f3e7c8 78%', BR(.16))} 100% 0/${n}px ${n}px no-repeat`, ear = (r, n) => `border-radius:${r}px;border-top-right-radius:${n}px;corner-top-right-shape:bevel`;
    /* 螢光筆畫過：兩端不齊 */
    const mark = url("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 40' preserveAspectRatio='none'><path d='M3 8C40 4 120 7 197 3L199 33C140 37 60 34 2 38Z' fill='#f7d34f' fill-opacity='.5'/><path d='M1 14L6 9V34L0 30Z' fill='#e9bb2c' fill-opacity='.28'/></svg>");
    const holes = `radial-gradient(circle,${BR(.5)} 1.1px,transparent 1.5px) 0 50%/7px 3px repeat-x`;
    look(P, {
      vars: `--gdPs:0 0 0 1px ${BR(.26)},0 1.5px 0 1px ${BR(.13)};--gdMs:inset 0 0 0 2.5px #2b5490,inset 0 0 0 3.5px rgba(253,247,232,.6)`,
      panel: imp(`${ear(8, 24)};background:${fold(24)},var(--gdPan)`),
      bar: imp('border-radius:12px'),
      card: imp(`${ear(5, 20)};background:${fold(20)},var(--gdP)`),
      pane: imp('border-radius:6px'),
      key: imp('border-radius:9px'),
      dot: imp('border-radius:13px'),
      main: imp('border-radius:9px;box-shadow:var(--gdMs)'),
      row: imp(`border-radius:4px;background:${mark} 50% 50%/calc(100% - 8px) 78% no-repeat;box-shadow:none`),
      tool: imp(`border-radius:5px;background:${mark} 50% 50%/100% 96% no-repeat;box-shadow:none`),
      chip: imp('border-radius:6px'),
      fld: imp('border-radius:5px'),
      opt: imp(`border-radius:5px;background:${mark} 50% 50%/100% 100% no-repeat,#fbf5e5;box-shadow:inset 0 0 0 1.5px #2b5490`),
      hr: imp(`opacity:1;height:3px;background:${holes}`),
      line: imp(`height:3px;background:${holes}`),
      book: imp(`${ear(3, 13)};background:${fold(13)},var(--gdP)`),
      /* 尺 */
      track: imp(`height:12px;border-radius:2px;background:repeating-linear-gradient(90deg,${BR(.55)} 0 1px,transparent 1px 10%) 0 100%/100% 7px no-repeat,repeating-linear-gradient(90deg,${BR(.38)} 0 1px,transparent 1px 2%) 0 100%/100% 4px no-repeat,${lg('90deg', '#2b5490 0 var(--pct)', BR(.24) + ' var(--pct) 100%')} 0 0/100% 3px no-repeat`),
      thumb: imp(`width:16px;height:26px;margin-top:-13px;border-radius:3px 3px 8px 8px;background:${lg('180deg', '#fdf7e8 0 5px', '#2b5490 5px')};box-shadow:0 0 0 1px #1f4176,0 3px 6px -2px rgba(84,58,20,.5)`),
      chk: imp('border-radius:6px'),
      on: imp(`background:#2b5490;box-shadow:inset 0 0 0 2px #2b5490,inset 0 0 0 3px rgba(253,247,232,.5)`),
      knob: imp(`border-radius:4px;background:#fdf7e8;box-shadow:0 0 0 1px ${BR(.4)}`),
      knobOn: imp('box-shadow:none')
    }); }

  /* 選到的那一列自己有樣子，底下不要再墊一塊灰、也不要再畫分隔線 */
  css.push(`${up('html.gd', '#ntFiles #nfSel')}{background:none!important}\n${up('html.gd', '#ntFiles #nfList .nfItem.cur', '::after')}{display:none!important}`);
  css.push(`${up('html.gd', '#ntAgentPanel .row button.x')}{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}\n${up('html.gd[data-lk]', '#nqPg')}{--nqA:var(--gdLn)}${up('html.gd[data-lk]', '#nqPg .sq .ix')}{background:var(--gdF)!important;color:var(--gdLn)!important}\n${up('html.gd[data-lk]', '#nqPg .tc.cur .im')}{box-shadow:0 0 0 2.5px var(--gdLn)!important}`);
  /* 設定底部那排鍵是黏住的，底色要蓋到最底，不然往下捲時最後 9px 會露出後面的字（12/28）。面板底邊的裝飾線由 --ktB 補回來，最底下左右各讓 26px 給圓角和角框 */
  css.push(`${up('html.gd', '#settings.lnSec>.row:has(#sclose),#ntHo .hoMini .hoTiny')}{background:var(--ktB,linear-gradient(transparent,transparent) 0 0/0 0),linear-gradient(180deg,transparent,var(--gdPanF) 34%) 50% 0/calc(100% - 52px) calc(100% - 1.5px) no-repeat,linear-gradient(180deg,transparent,var(--gdPanF) 34%) 50% 0/calc(100% - 36px) calc(100% - 9px) no-repeat!important}`);

  css.push(`${up(L('paper'), '#ntFiles #nfList .nfItem.cur')}{background-size:calc(100% - 4px) 96%!important}`);   /* 兩行字都要在螢光筆裡面 */
  /* 黑板的檔案列：選到的那列左邊一道粉筆、底下抹開一層粉，不要一條線壓在下一排卡片上 */
  css.push(`${up(L('chalk'), '#ntFiles #nfList .nfItem.cur')}{background:linear-gradient(${'90deg'},#f6b1a6 0 2.5px,rgba(241,245,236,.13) 2.5px,rgba(241,245,236,.03) 88%)!important;border-radius:3px 16px 16px 3px!important}`);

  window.__ntKit = { css: css.join('\n').split('\n').filter(l => !/^\s*\{/.test(l)).join('\n') };
})();

/* 面板、選單、視窗的進出。整個 App 只有這一種。
   要求（12/26 凌晨 Richard：「流體效果可以跟 Apple UI 一樣有質感」；前一晚：「太急太快」「外圍要模糊化」「第一次就不要卡」）
   照 Apple 公開的說明做（WWDC18 Designing Fluid Interfaces、WWDC25 Meet Liquid Glass）：
   1. 用彈簧，不用固定曲線：只有兩個數字，反應時間（SPR 的第一個，秒）和阻尼（第二個，1＝完全不回彈）。
   2. 面板以按下的那顆鍵為中心等比例長出來，收起沿同一條路回到那顆鍵；不拉長、不擠扁。
   3. 隨時可以打斷：算出當下的位置和速度，新的一段從那裡接下去，不停頓、不重來。
   4. 分兩層，移動最快的那段看到的是柔的：先是一塊和面板同色、邊緣約 30 px 都化開的底長出來，面板本身（清楚的字和硬邊）等走到三成才開始浮現、八成才全清楚，柔底同時退掉。
      12/26 Richard 在平板上說「模糊過渡還是非常生硬」：以前面板走到三成就全清楚，一整塊帶著字的硬框在縮放，只有最外圈約 10 px 是柔的。不要再把面板改早出現。
   所有東西（位置、大小、透明度、柔邊）都是同一個進度 p（0＝在鍵上，1＝打開）的函式，所以展開和收起一定一致。
   為什麼不卡：柔邊是事先畫好的一小張圖（192×192，閒著的時候畫），整段彈簧先算好交給瀏覽器的合成層跑，每一格都不用程式。不要改成 filter:blur 或每一格重算模糊。
   用法：window.__ntFluid.open(面板, {src: 按的鍵})、.close(面板, {src: 鍵})，回傳 {finished, effect}；面板要是 position 固定或絕對、已經顯示。src 可以不給，會自己找剛剛按的那顆鍵。
     回傳 null＝減少動態效果、小提示等不該動的，照原本的方式顯示或藏就好。stay＝面板一直留在頁面上（筆記的對話列），收完由它自己的樣式藏。
     calm(做的事)：等手停下來、瀏覽器有空才做，用來先排練第一次打開（看不見的時候先排一次版）。
     ease：同一種彈簧的 {duration, easing}，直接給 animate() 用（分頁的底板、任何要滑過去的東西）。
     bye(背景, 視窗, 清掉內容)：有背景遮罩的視窗收起。不要另外寫面板的進場動畫，兩個疊在一起會閃。 */
(() => {
  const RM = matchMedia('(prefers-reduced-motion:reduce)'), D = document;
  const SPR = [[.6, .94], [.5, 1], [.24, 1]];   /* 展開、收起的彈簧：[反應時間, 阻尼]；第三個＝在選單裡選了東西，選單快快收掉，不和新開的視窗疊著 */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  /* 從位置 x0、速度 v0 走到 g：at(秒) 回傳位置，T＝停下來要幾毫秒 */
  function spring(x0, v0, g, [resp, z]) {
    const w = 2 * Math.PI / resp, k = Math.min(z, .9995), wd = w * Math.sqrt(1 - k * k), A = x0 - g, B = (v0 + k * w * A) / wd, at = t => g + Math.exp(-k * w * t) * (A * Math.cos(wd * t) + B * Math.sin(wd * t)), vel = t => (at(t + .001) - at(Math.max(0, t - .001))) / (t < .001 ? t + .001 : .002);
    let t = .1; while (t < 1.2 && (Math.abs(at(t) - g) > .003 || Math.abs(vel(t)) > .04)) t += 1 / 60; return { at, vel, T: Math.round(t * 1000) };
  }
  const LIN = window.CSS && CSS.supports('transition-timing-function', 'linear(0,1)');
  /* 把 f(p) 沿著彈簧走的樣子變成 CSS 的 linear() 曲線 */
  function curve(S, f, g) { const a = f(S.at(0)), b = f(g), n = Math.ceil(S.T / 24); if (!LIN || Math.abs(b - a) < 1e-4) return 'cubic-bezier(.28,.4,.1,1)'; let s = '0'; for (let i = 1; i < n; i++) s += ',' + ((f(S.at(S.T / 1000 * i / n)) - a) / (b - a)).toFixed(4); return `linear(${s},1)`; }
  const from = new WeakMap(), mine = new WeakSet(), live = new Map(); let last = null;
  /* 筆記頁把 animate() 包了好幾層（會放慢），這裡直接用原生的 */
  const play = (e, k, o) => { try { const a = new Animation(new KeyframeEffect(e, k, o), D.timeline); a.play(); return a; } catch (x) { return null; } };
  addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button,[role=button]'); if (b) last = { b, t: performance.now() }, hold(b); }, { capture: true, passive: true });

  /* 選單裡的鍵打開視窗：選單自己會收掉，視窗就從打開選單的那顆鍵出來、回去，不會流回一個已經不在的地方 */
  const home = new WeakMap(); function hold(b) { for (let p = b.parentElement; p; p = p.parentElement) if (from.has(p)) return home.set(b, { p, up: from.get(p) }); }
  const real = b => { const h = b && home.get(b); if (!h) return b; const j = live.get(h.p); return !h.p.isConnected || (j && j.out) || !b.isConnected || getComputedStyle(b).visibility === 'hidden' ? real(h.up) : b; };
  const shown = b => { if (!b || !b.isConnected) return null; const r = b.getBoundingClientRect(); return r.width > 8 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight ? r : null; };
  function source(el, given) {
    given = real(given); if (given) return shown(given) ? given : null; const old = real(from.get(el)); if (shown(old)) return old;
    const nm = el.getAttribute('aria-label'), nav = nm && [...D.querySelectorAll('nav button')].find(b => b.getAttribute('aria-label') === nm); if (shown(nav)) return nav;   /* 工具的設定面板和工具鍵同名 */
    return last && performance.now() - last.t < 900 && !el.contains(last.b) && shown(real(last.b)) ? real(last.b) : null;
  }
  const set = (e, k, v) => v == null ? e.style.removeProperty(k) : e.style.setProperty(k, v, 'important');
  const POSE = ['scale', 'translate', 'transform'], pose = new WeakMap();   /* 打開時的位置和大小：收的時候 class 已經拿掉，樣式會先變，要照打開的樣子收 */
  function tidy(J, gone) {
    const { el } = J; if (live.get(el) !== J) return; live.delete(el); clearTimeout(J.tm); clearTimeout(J.gt); J.fog && J.fog.end(); set(el, 'transition', 'none'); J.free && J.free();
    set(el, 'visibility', gone && !J.stay ? 'hidden' : null); ['will-change', 'pointer-events', 'opacity', ...POSE].forEach(k => set(el, k, null)); if (J.glass) blur(el, null); if (gone && J.glass) set(el, 'background-color', null); void el.offsetWidth;
    if (gone || !J.glass) return set(el, 'transition', null);
    set(el, 'transition', 'background-color .36s ease'); set(el, 'background-color', null); el.__ntGl = setTimeout(() => { if (!live.has(el)) set(el, 'transition', null); }, 400);
  }
  /* 玻璃面板動的時候先用實色的底，停下來才慢慢變透。背後的模糊只要面板在動，每一格都要整塊重算，是「⋯」選單掉格的原因 */
  const blur = (el, v) => ['backdrop-filter', '-webkit-backdrop-filter'].forEach(k => set(el, k, v));
  const lens = el => { const L = window.__ntLens; if (el.dataset.lq !== 'panel' || !L || !L.on || document.documentElement.classList.contains('ntSm')) return false; L.wake(el); return true; };   /* 電腦的即時折射面板：從頭到尾都是玻璃，不換實色、不墊白霧（12/30 晚 Richard：一下有一下沒有） */
  const glassy = cs => { const b = cs.backdropFilter || cs.webkitBackdropFilter; return !!b && b !== 'none'; };
  /* 柔邊：每個頁面兩張小圖輪流用，放在 html 底下（放 body 會被「檔案頁打開時藏掉其他東西」一起藏）。平常 display:none：只是透明的話，瀏覽器每一格還是要替它們合成，上課時整段多耗兩成（12/26 量過） */
  const M = 192, BOX = 122, pool = [];
  function paint(c, col, sig, R) {
    const key = col + sig + '/' + R; if (c.__k === key) return; c.__k = key; const g = c.getContext('2d'), p = (M - BOX) / 2; g.clearRect(0, 0, M, M);
    g.shadowColor = col; g.shadowBlur = sig * 2; g.shadowOffsetX = M * 2; g.fillStyle = '#000'; g.beginPath(); const x = p - M * 2, e = x + BOX, f = p + BOX;   /* 形狀畫在畫布外面，只留它的柔邊影子：Safari 不認得 ctx.filter */
    g.moveTo(x + R, p); g.arcTo(e, p, e, f, R); g.arcTo(e, f, x, f, R); g.arcTo(x, f, x, p, R); g.arcTo(x, p, e, p, R); g.closePath(); g.fill();
  }
  /* WebKit（iPad）把面板縮小時，裡面 position:sticky 的東西會照縮小後的高度算，「生成」鍵會壓到上面幾列。動的時候先換成一樣位置的 relative，停下來還原 */
  const WK = /AppleWebKit/.test(navigator.userAgent) && !/Chrom|Android/.test(navigator.userAgent);
  function pin(el) {
    const L = [...el.querySelectorAll('*')].filter(e => /sticky/.test(getComputedStyle(e).position)), A = L.map(e => e.getBoundingClientRect().top); if (!L.length) return null;
    L.forEach(e => { set(e, 'position', 'relative'); set(e, 'top', '0px'); set(e, 'bottom', 'auto'); }); const B = L.map(e => e.getBoundingClientRect().top); L.forEach((e, i) => { set(e, 'top', (A[i] - B[i]).toFixed(1) + 'px'); });
    return () => L.forEach(e => ['position', 'top', 'bottom'].forEach(k => set(e, k, null)));
  }
  function warm() { while (pool.length < 2) { const c = D.createElement('canvas'); c.width = c.height = M; c.setAttribute('aria-hidden', 'true'); c.dataset.nqGhost = '1'; c.className = 'ntMist';
    c.style.cssText = `position:fixed!important;left:0!important;top:0!important;width:${M}px!important;height:${M}px!important;margin:0!important;border:0!important;background:none!important;pointer-events:none!important;z-index:2147483000;transform-origin:0 0!important;transition:none!important;display:none;will-change:transform,opacity;contain:strict`; D.documentElement.append(c); pool.push(c); paint(c, 'rgb(255,255,255)', 8, 12); } }
  const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 6000 }) : setTimeout(f, 1500);
  let touch = 0; ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(t => addEventListener(t, () => { touch = performance.now(); }, { capture: true, passive: true }));
  /* 趁空檔做：手停了 1.2 秒以上、頁面看得到才跑，不會跟寫字搶。給「第一次點就要順」的排練用 */
  const calm = (f, n = 0) => idle(() => n > 40 ? 0 : performance.now() - touch < 1200 || D.hidden ? setTimeout(() => calm(f, n + 1), 900) : f());
  if (!RM.matches) setTimeout(() => calm(warm), 2500);
  const solid = s => { const L = (s || '').match(/rgba?\([^)]+\)/g); if (!L) return ''; const v = L.map(q => q.match(/[\d.]+/g).map(Number)).filter(q => q.length < 4 || q[3] >= .35); return v.length ? `rgb(${[0, 1, 2].map(i => Math.round(v.reduce((n, q) => n + q[i], 0) / v.length)).join()})` : ''; };   /* 漸層底取平均色 */
  /* 柔底的顏色＝面板自己的底。面板本身沒有底、是由幾塊拼起來的（筆記的問 AI 列），就取裡面最大一塊有底的；
     真的找不到才用這個外觀的面板色。以前找不到時一律用米白，深色外觀打開問 AI 就亮起一條白光（12/27 Richard 的 iPad）。
     這種拼起來的面板也不墊柔底（bare）：柔底是一整塊方的，中間的空隙會跟著變黑，在白紙上像一團墨 */
  const bare = (el, cs) => !solid(cs.backgroundColor) && !solid(cs.backgroundImage) && !!el.querySelector(':scope>form'), NOFOG = { run() {}, end() {} };
  function tone(el, cs) {
    const of = c => solid(c.backgroundColor) || solid(c.backgroundImage); let k = of(cs); if (k) return k; const A = el.offsetWidth * el.offsetHeight * .15; let best = 0;
    for (const e of el.querySelectorAll(':scope>*,:scope>*>*')) { const a = e.offsetWidth * e.offsetHeight; if (!(a > A && a > best)) continue; const q = of(getComputedStyle(e)); if (q) { best = a; k = q; } }
    return k || solid(cs.getPropertyValue('--gdPanF')) || hex(cs.getPropertyValue('--gdPanF')) || solid(getComputedStyle(D.body).backgroundColor) || (/dark/.test(cs.colorScheme) || lum(cs.color) > 140 ? 'rgb(28,28,29)' : 'rgb(250,249,246)');
  }
  const hex = s => { const m = /^\s*#([\da-f]{6})/i.exec(s || ''), n = m && parseInt(m[1], 16); return m ? `rgb(${n >> 16},${n >> 8 & 255},${n & 255})` : ''; }, lum = c => { const v = (String(c).match(/[\d.]+/g) || [0, 0, 0]).map(Number); return v[0] * .3 + v[1] * .59 + v[2] * .11; };
  let turn = 0;
  /* at(p)＝面板在進度 p 的框（中心、寬、高）。run(彈簧) 可以一直換：打斷時從新的彈簧接著走 */
  function soft(at, col) {
    warm(); const c = pool[turn++ % 2], e = at(1), z = Math.sqrt(e.w * e.h) / BOX, G = 8; c.__a && c.__a.cancel(); const me = c.__m = {}; c.style.display = 'block'; paint(c, col, +clamp(30 / z, 4, 14).toFixed(1), +clamp(28 / z, 4, 50).toFixed(1));
    const box = p => { const q = at(p), X = (q.w + G * 2) / BOX, Y = (q.h + G * 2) / BOX; return `translate(${(q.x - M / 2 * X).toFixed(1)}px,${(q.y - M / 2 * Y).toFixed(1)}px) scale(${X.toFixed(4)},${Y.toFixed(4)})`; };
    let a = null;
    return { run(S) { a && a.cancel(); const n = Math.ceil(S.T / 32), K = []; for (let j = 0; j <= n; j++) { const p = S.at(S.T / 1000 * j / n); K.push({ transform: box(p), opacity: sm(.02, .3, p) * .93 * (1 - sm(.5, .98, p)) }); } a = c.__a = play(c, K, { duration: S.T, fill: 'both' }); }, end() { a && a.cancel(); if (c.__m === me) c.style.display = 'none'; } };
  }
  function start(el, out, o) {
    if (RM.matches || !el || !el.isConnected || el.dataset.nqGhost || /toast|_tip_/i.test(el.id + ' ' + el.className)) return null;
    const was = live.get(el); if (was) { if (was.out !== out) { was.out = out; was.run(); } return was.api; }   /* 半路反悔：從現在的樣子走回去 */
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.display === 'inline' || (!o.stay && cs.visibility === 'hidden') || (cs.position === 'static' && getComputedStyle(el.parentElement).position === 'static') || el.offsetWidth < 24 || el.offsetHeight < 16) return null;
    if (!out) { el.getAnimations().forEach(q => q.cancel()); if (!o.stay) set(el, 'animation', 'none'); }   /* 舊的進場動畫停掉，不要兩個疊著 */
    set(el, 'transition', 'none'); const old = out && pose.get(el), c = getComputedStyle(el), P = old || (o.stay ? ['1', 'none', c.transform] : POSE.map(k => c[k])); pose.set(el, P); POSE.forEach((k, i) => set(el, k, P[i])); if (o.stay) set(el, 'visibility', 'visible');
    if (out && window.__ntRipOff) window.__ntRipOff(el);
    const src = source(el, o.src), sr = shown(src), r = el.getBoundingClientRect(); if (src) from.set(el, src); mine.add(el);
    /* 從面板上離那顆鍵最近的一點長出來（圓心放在那裡，縮小的時候不會跑出畫面），再往鍵靠一點。s0 是一開始的大小，大視窗不要縮太小，不然移動太遠會顯得急 */
    const s0 = o.stay ? .7 : clamp(1 - 290 / Math.max(r.width, r.height), .34, .66), cx = r.left + r.width / 2, cy = r.top + r.height / 2, kx = sr ? sr.left + sr.width / 2 : cx, ky = sr ? sr.top + sr.height / 2 : cy + 24, ax = clamp(kx, r.left, r.right), ay = sr ? clamp(ky, r.top, r.bottom) : cy, dx = clamp((kx - ax) * .15, -10, 10), dy = clamp((ky - ay) * .15, -10, 10);   /* a＝面板上離鍵最近的那一點，整段都釘在那裡 */
    const [ox, oy] = c.transformOrigin.split(' ').map(parseFloat), tm = /^matrix/.test(P[2]) ? new DOMMatrix(P[2]) : { e: 0, f: 0 }, x = (ax - r.left + tm.e - ox) * (1 - s0) + dx, y = (ay - r.top + tm.f - oy) * (1 - s0) + dy;   /* 每個面板自己的縮放圓心不一樣，換算成要補多少位移（scale 會連 transform 裡的位移一起縮，所以要扣掉） */
    const [tx, ty = '0px'] = P[1] === 'none' ? ['0px'] : P[1].split(' '), sc = P[0] === 'none' ? '1' : P[0];   /* 加在面板自己的位置上，置中的視窗不會跑掉 */
    const at = [['1', `${tx} ${ty}`, sc], ['0', `calc(${tx} + ${x.toFixed(1)}px) calc(${ty} + ${y.toFixed(1)}px)`, sc.split(' ').map(v => v * s0).join(' ')]], put = s => ['opacity', 'translate', 'scale'].forEach((k, i) => set(el, k, at[s][i])), see = p => sm(.3, .8, p);
    /* 用寫在元素上的 transition，不用動畫：樣式表裡標 !important 的位置、透明度會壓過動畫，壓不過 transition */
    const J = { el, out, stay: o.stay, quick: out && last && performance.now() - last.t < 900 && el.contains(last.b) && !/關閉|取消|完成/.test((last.b.ariaLabel || '') + last.b.textContent), glass: !lens(el) && glassy(cs) && (cs.getPropertyValue('--gdPanF').trim() || tone(el, cs)), fog: lens(el) || bare(el, cs) ? NOFOG : soft(p => { const k = s0 + (1 - s0) * p; return { x: ax + (cx - ax) * k + dx * (1 - p), y: ay + (cy - ay) * k + dy * (1 - p), w: r.width * k, h: r.height * k }; }, tone(el, cs)) }; J.free = WK && pin(el); let ok; live.set(el, J); clearTimeout(el.__ntGl); if (J.glass && !out) { blur(el, 'none'); set(el, 'background-color', J.glass); } set(el, 'will-change', 'opacity, transform');
    J.run = () => {
      const now = performance.now(), dir = J.out, g = dir ? 0 : 1, K = SPR[dir ? (J.quick ? 2 : 1) : 0], u = J.S ? Math.min((now - J.t0) / 1000, J.S.T / 1000) : 0, S = J.S ? spring(J.S.at(u), J.S.vel(u), g, K) : spring(1 - g, 0, g, K), t = S.T; if (J.S) { const v = clamp(S.at(0), -.05, 1.05); set(el, 'transition', 'none'); set(el, 'opacity', see(v)); set(el, 'translate', `calc(${tx} + ${(x * (1 - v)).toFixed(2)}px) calc(${ty} + ${(y * (1 - v)).toFixed(2)}px)`); set(el, 'scale', sc.split(' ').map(q => q * (s0 + (1 - s0) * v)).join(' ')); void el.offsetWidth; }   /* 打斷：先釘在當下的樣子。直接改方向的話，瀏覽器會自作主張把時間縮短，速度就接不起來 */
      J.S = S; J.t0 = now;
      const p = new Promise(q => { ok = q; }), done = ok, n = J.n = (J.n || 0) + 1; J.api = { finished: p, effect: { getComputedTiming: () => ({ endTime: t + 160 }) } }; set(el, 'pointer-events', dir ? 'none' : null);
      const mv = curve(S, v => v, g); set(el, 'transition', `opacity ${t}ms ${curve(S, see, g)},translate ${t}ms ${mv},scale ${t}ms ${mv}${J.glass ? ',background-color .12s linear' : ''}`); put(dir ? 1 : 0); if (J.glass) { set(el, 'background-color', J.glass); if (out) J.gt ||= setTimeout(() => live.get(el) === J && blur(el, 'none'), 130); } J.fog.run(S);
      const end = () => { if (live.get(el) !== J || J.n !== n) return; tidy(J, dir); done(); if (!dir && !J.stay && window.__ntFeel) window.__ntFeel.land(el); }; clearTimeout(J.tm); J.tm = setTimeout(end, t + 160);   /* 保險：分頁在背景時 transition 不會走 */
      Promise.all(el.getAnimations().filter(q => q.transitionProperty).map(q => q.finished)).then(end, () => {});
    };
    put(out ? 0 : 1); void el.offsetWidth; J.run(); return J.api;
  }
  /* 有背景遮罩的視窗（檔案頁的對話框、一鍵講義、使用說明）：視窗收起的同時，背景自己淡掉，兩個都走完才清掉內容 */
  function bye(box, sheet, clear) {
    const a = sheet && box.classList.contains('on') && start(sheet, true, {}); box.classList.remove('on'); const end = () => { box.classList.remove('bye'); if (!box.classList.contains('on')) clear(); };
    if (a) { box.classList.add('bye'); a.finished.then(end); } else setTimeout(end, 260);
  }
  /* 面板裡面換內容（多一列、少一列、換下一步）：以前舊的瞬間不見、下面的瞬間補上、外框瞬間變矮。
     按下去的時候先記住每一塊在哪；內容一換，舊的那塊淡掉、留下來的從原位滑過去、新的淡進來、外框跟著長高或縮矮。只在按了面板裡的東西之後一秒內看著。 */
  const SOFT = 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11),#ntTour .tuSheet,#nfDlg>div,#ntHo>div,#clov,#ntAgentPanel'; let mem = null;
  function note(e) {
    const el = e.target.closest && e.target.closest(SOFT); if (!el || RM.matches || live.has(el)) return; if (mem) mem.mo.disconnect();
    const o = el.getBoundingClientRect(), at = new Map(); let n = 0; const go = (p, d) => { for (const k of p.children) { if (n > 90) return; const r = k.getBoundingClientRect(); if (r.width * r.height < 60 || k instanceof SVGElement) continue; n++; at.set(k, r); if (d < 4) go(k, d + 1); } }; go(el, 0);
    const M = mem = { el, o, at, mo: new MutationObserver(L => swap(M, L)) }; M.mo.observe(el, { childList: true, subtree: true }); setTimeout(() => { M.mo.disconnect(); if (mem === M) mem = null; }, 1000);
  }
  function swap(M, L) {
    const { el, o, at } = M; if (!el.isConnected || live.has(el) || el.offsetWidth < 90) return; const gone = new Set(), add = new Set(), host = new Set();
    for (const m of L) { if (m.target.closest('svg,.ntSoft')) continue; for (const k of m.removedNodes) if (at.has(k) && !k.isConnected && !k.dataset.nqGhost) gone.add(k), host.add(m.target); for (const k of m.addedNodes) if (k.nodeType === 1 && k.isConnected && !k.classList.contains('ntSoft') && !k.dataset.nqGhost && !(k instanceof SVGElement) && getComputedStyle(k).position !== 'absolute' && k.offsetHeight > 14) add.add(k), host.add(m.target); }
    if (!host.size) return; const now = el.getBoundingClientRect(), dh = now.height - o.height, big = [...gone].reduce((s, k) => s + at.get(k).width * at.get(k).height, 0) + [...add].reduce((s, k) => s + k.offsetWidth * k.offsetHeight, 0); if (big < 3000 || big > 9e5) return;
    M.mo.disconnect(); const mv = [], Q = spring(0, 0, 1, SPR[1]), T = Q.T, E = curve(Q, v => v, 1);
    for (let p of host) for (; p && el.contains(p); p = p.parentElement) for (const k of p.children) { const a = at.get(k); if (!a || add.has(k) || mv.some(q => q[0] === k)) continue; const b = k.getBoundingClientRect(), dy = a.top - o.top - (b.top - now.top), dx = a.left - o.left - (b.left - now.left); if (![...host].some(h => h !== k && k.contains(h)) && Math.abs(dy) + Math.abs(dx) > 2) mv.push([k, dx, dy]); }
    if (gone.size && getComputedStyle(el).position === 'static') { el.style.position = 'relative'; setTimeout(() => el.style.removeProperty('position'), 320); } const S = el.scrollTop;
    for (const k of gone) { const a = at.get(k), g = k.cloneNode(true); g.querySelectorAll('svg *').forEach(q => { q.style.strokeDashoffset = '0'; }); g.querySelectorAll('[id]').forEach(q => q.removeAttribute('id')); g.removeAttribute('id'); g.classList.add('ntSoft'); g.dataset.nqGhost = '1'; g.setAttribute('aria-hidden', 'true'); g.inert = true;
      g.style.cssText += `;position:absolute!important;left:${a.left - o.left - el.clientLeft}px!important;top:${a.top - o.top - el.clientTop + S}px!important;width:${a.width}px!important;height:${a.height}px!important;margin:0!important;pointer-events:none!important;animation:none!important;box-sizing:border-box!important`; el.append(g); const f = play(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' }), rm = () => { g.__nqOut = true; g.parentNode && g.parentNode.removeChild(g); };   /* __nqOut：筆記頁不要再幫它做一次退場 */ f ? f.finished.then(rm, rm) : rm(); }
    add.forEach(k => play(k, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: gone.size ? 70 : 0, easing: 'ease-out', fill: 'backwards' }));
    mv.forEach(([k, x, y]) => play(k, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: T, easing: E }));
    const dw = now.width - o.width, box = r => ({ width: r.width + 'px', height: r.height + 'px', minHeight: '0px', maxHeight: 'none', overflow: 'hidden' }); if (Math.abs(dh) < 2 && Math.abs(dw) < 2 && Math.abs(now.left - o.left) + Math.abs(now.top - o.top) < 2) return;
    const a = play(el, [box(o), box(now)], { duration: T, easing: E }), r1 = el.getBoundingClientRect(), x = o.left - r1.left, y = o.top - r1.top; if (a && Math.abs(x) + Math.abs(y) > 2 && getComputedStyle(el).translate === 'none') play(el, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: T, easing: E });   /* 先套上舊的大小再量差多少：置中的視窗變矮時上緣會自己往下走 */
  }
  addEventListener('pointerdown', note, { capture: true, passive: true });
  const Q0 = spring(0, 0, 1, [.42, 1]);
  window.__ntFluid = { ease: { duration: Q0.T, easing: curve(Q0, v => v, 1) }, bye, calm, open: (el, o = {}) => start(el, false, o), close: (el, o = {}) => start(el, true, o), has: el => live.has(el) || mine.has(el), busy: el => live.has(el), moving: () => live.size > 0, in: e => { for (const k of live.keys()) if (k !== e && k.contains(e)) return true; return false; }, stop: el => { const J = live.get(el); J && tidy(J); } };
})();

/* 白金／黑金（12/22 Richard：白底配金色、黑金；學習和筆記要同一套，不要死白，要有漸層和一點暗的地方）
   外框、學習頁、筆記頁三頁都載入這一份，顏色只在這裡定義一次。
   只取代「跟隨系統／明亮／深色」三個預設風格；使用者自己選的紙本、深夜藍、自訂顏色照舊。 */
(() => {
  'use strict';
  if (window.__ntGold || (() => { try { return localStorage.getItem('nt_dev_line') === '0' || localStorage.getItem('nt_dev_ui2') === '0'; } catch (e) { return false; } })()) return;   /* 關掉「一條線介面」＝原本的配色 */
  /* 觸控平板：毛玻璃（backdrop-filter）每一格都要把底下重新模糊一次，捲動、縮放會掉格 → 拿掉模糊、底色補到幾乎不透明（ntSm）。
     判斷和筆記頁的 nq-smooth 相同；工具列的毛玻璃一律寫 var(--ntBl,blur(…))，不要直接寫 blur */
  { let p = null; try { p = localStorage.getItem('nq:smooth'); } catch (e) {} const m = q => matchMedia(q).matches; if (p === '1' || (p !== '0' && m('(any-pointer: coarse)') && !m('(pointer: fine) and (hover: hover)'))) document.documentElement.classList.add('ntSm'); }
  const L = { id: 'gold', dark: false, bg: '#f7f5f1', s1: '#fdfcfb', s2: '#f3f1ec', ink: '#1c1a16', mut: '#665d50', dim: '#9c968c', hair: 'rgba(32,26,14,.10)', hi: 'rgba(255,255,255,.85)', g1: '#c9a55c', g2: '#a67c33', on: '#ffffff', sh: '0 0 0 1px rgba(32,26,14,.09),0 18px 40px -24px rgba(32,24,8,.32)' };
  const K = { id: 'goldnight', dark: true, bg: '#0f0f10', s1: '#18181a', s2: '#212123', ink: '#f3f0ea', mut: '#a8a298', dim: '#78736b', hair: 'rgba(255,248,232,.11)', hi: 'rgba(255,240,208,.05)', g1: '#ecd6a6', g2: '#dcc08a', on: '#1d170b', sh: '0 0 0 1px rgba(255,248,232,.10),0 18px 40px -20px rgba(0,0,0,.8)' };
  /* 珍珠白：左上有光、右下沉一點；黑金：左上一點暖光 */
  const BG = {
    gold: 'radial-gradient(120% 80% at 24% -12%,#ffffff 0%,rgba(255,255,255,0) 66%),linear-gradient(172deg,#fcfbf9 0%,#f7f5f1 58%,#f0ede6 100%)',
    goldnight: 'radial-gradient(110% 70% at 24% -14%,rgba(255,246,226,.065) 0%,rgba(255,246,226,0) 64%),linear-gradient(172deg,#151516 0%,#0f0f10 58%,#0a0a0b 100%)'
  };
  /* 底色一定要寫：分鏡引擎靠它判斷深淺；漸層固定在螢幕上，疊起來的層才接得起來 */
  const bg = () => 'background-color:var(--gdBc)!important;background-image:var(--gdBi)!important;background-attachment:fixed!important';   /* 顏色在 glass 的 --gdBc／--gdBi；深夜藍、黑板、紙本由 looks.js 換掉 */
  const LKS = window.__ntLooks;
  /* 材質（12/25 夜 Richard：太塑膠、太像玩具，要科技感又有質感）。
     根因：每顆鍵都疊了四層假立體（上亮下暗的漸層、上緣白亮邊、金色粗圈、下方投影），金色鍵再加一塊反光，看起來就是上了亮漆的塑膠。
     規則：
     1. 光只有一種：面是平的，邊是一條 1 px 的細線。鍵不投影；只有真的浮在上面的東西（選單、視窗、工具列）才有影子，而且很淡、很散。
     2. 金色只做細節（圈、線、字、小圖示），不拿來塗滿一大塊。淺色的主要按鍵是墨黑配香檳金字，深色反過來。
     3. AI 的入口（麥克風、AI 圓鍵）是同一個記號：黑色的芯、一圈車削過的金環（--gdMic）。
     4. 選到的東西＝一圈金色細線（--gdA、--gdAs），不是另一塊實心金。 */
  /* 玻璃（12/26 Richard：流體效果要跟 Apple 的介面一樣有質感）。浮在上面、開一下就收的東西（選單、面板、視窗、提示）是同一種薄玻璃：
     半透明底 --gdPan、背後柔化 --gdPanB、邊緣一道左上亮右下暗的細光（在 --gdPanS 裡）、背後變淡 --gdVeil；現成 class 是 .ntGlass。
     內容卡、清單、鍵不用玻璃，用不透明的 --gdPanO 或 --gdP。一直在畫面上的工具列照舊走 --ntBl（觸控平板不模糊，寫字縮放才不會每格重算）。
     深色玻璃要先把背後壓暗（brightness），不然壓在白紙上會變一塊灰。
     觸控平板和手機（ntSm）不用即時模糊，打開時會掉格（12/26 量過）：html.ntNoGl 改用事先調好的 --gdPanO，同樣的細光和影子，看起來是同一種材質；nt_glass=0 也走這裡。--gdPanF 是它底部的單色，給黏在底下的那排鍵墊底。 */
  { let n = 0; try { n = localStorage.getItem('nt_glass') === '0'; } catch (e) {} if (n || document.documentElement.classList.contains('ntSm') || !(CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))) document.documentElement.classList.add('ntNoGl'); }
  const RING = 'conic-gradient(from 215deg,#8d6a2c,#e9cf95 9%,#fff3d2 15%,#d2ac62 24%,#8d6a2c 38%,#d9b873 50%,#fdeec7 60%,#c59c4e 70%,#86632a 84%,#8d6a2c) border-box';
  const vars = `--gdM:linear-gradient(180deg,#28251f,#1a1815);--gdMs:0 0 0 1px #1a1815;--gdOn:#f3dfb0;--gdMic:linear-gradient(180deg,#26231e,#131210) padding-box,${RING};--gdMicS:0 0 0 1px rgba(60,42,10,.22),0 10px 24px -12px rgba(40,28,6,.55);--gdMicOn:#f4e0b2;`;
  const glass = `html.gd{--gdBc:${L.bg};--gdBi:${BG.gold};${vars}--gdP:#fdfcfa;--gdPs:0 0 0 1px rgba(32,26,14,.105);--gdE:transparent;--gdG:rgba(253,252,250,.86);--gdGs:0 0 0 1px rgba(32,26,14,.085),0 12px 32px -20px rgba(32,24,8,.30);--gdInk:#1c1a16;--gdLn:#9c7430;--gdA:#fffdf8;--gdAs:inset 0 0 0 1.5px #b08a42}
  html.ntSm{--ntBl:none}html.gd.ntSm{--gdG:rgba(253,252,250,.97)}
  html.gd.gdK{--gdBc:${K.bg};--gdBi:${BG.goldnight};--gdM:linear-gradient(180deg,#ecd6a6,#dfc48c);--gdMs:0 0 0 1px rgba(255,240,205,.16);--gdOn:#1d170b;--gdMic:linear-gradient(180deg,#1b1a18,#0a0a0a) padding-box,${RING};--gdMicS:0 0 0 1px rgba(0,0,0,.6),0 0 30px -10px rgba(226,192,120,.34);--gdP:#1c1c1d;--gdPs:0 0 0 1px rgba(255,248,232,.115);--gdG:rgba(24,24,25,.97);--gdGs:0 0 0 1px rgba(255,248,232,.10),0 16px 36px -18px rgba(0,0,0,.8);--gdInk:#f3f0ea;--gdLn:#dcc08a;--gdA:#24221d;--gdAs:inset 0 0 0 1.5px #c9a865}
  html.gd{--gdF:rgba(104,84,44,.062);--gdFl:rgba(84,62,24,.17);--gdPanF:#faf9f6;--gdPanO:linear-gradient(170deg,#ffffff,#fcfbf9 34%,#faf9f6 72%);--gdPan:rgba(252,251,247,.8);--gdPanB:blur(26px) saturate(1.7);--gdPanS:inset 1px 1px 0 -.25px rgba(255,255,255,.95),inset -1px -1px 0 -.25px rgba(255,255,255,.5),0 0 0 1px rgba(32,26,14,.085),0 40px 80px -36px rgba(32,24,8,.38),0 8px 24px -16px rgba(32,24,8,.16);--gdVeil:rgba(243,241,236,.66)}
  html.gd.gdK{--gdF:rgba(255,248,232,.06);--gdFl:rgba(255,248,232,.145);--gdPanF:#151516;--gdPanO:linear-gradient(170deg,#1f1f20,#19191a 34%,#151516 72%);--gdPan:rgba(24,24,25,.8);--gdPanB:blur(26px) saturate(1.5) brightness(.3);--gdPanS:inset 1px 1px 0 -.25px rgba(255,244,220,.26),inset -1px -1px 0 -.25px rgba(255,244,220,.09),0 0 0 1px rgba(0,0,0,.5),0 40px 80px -30px rgba(0,0,0,.9);--gdVeil:rgba(6,6,7,.56)}
  /* 字的階梯（12/26）：大標 28～60／600／1.15，頁標題 22／600／1.3，小標題 17／600／1.4，內文和按鍵 15／400～500／1.5，說明 13／400／1.5，圖下小字 12。粗細只用 400、500、600，數字一律等寬。
     學習頁以前寫了 font-synthesis:none：平板的中文字型只有一種粗細，等於全部粗細都失效，只剩大小在分層次。 */
  body{font-synthesis:weight!important;font-synthesis-weight:auto!important;font-variant-numeric:tabular-nums}
  html body #clov#clov>header>#clovT,html body .ntq-card.ntq-card>h3{font-size:17px;font-weight:600;line-height:1.4}html body #settings#settings>div>b,html #ntt#ntt h2,html #ntFiles#ntFiles #nfHead b{font-weight:600}
  html body #settings#settings>.row button{font-size:15px;font-weight:500}html #ntFiles#ntFiles>header .nfBtn{font-size:15px}html aside .nqPenAdv.nqPenAdv{font-size:13px!important}
  html body :is(#clov #clovX,#qHead .mxVoice){position:relative}html body :is(#clov #clovX,#qHead .mxVoice)::after{content:"";position:absolute;inset:-5px}html body #settings .mxMicBlk button{min-height:44px}   /* 看起來一樣，按得到的範圍 46 */
  /* 手機：視窗靠下，拇指按得到；上緣留給標題 */
  @media(max-width:600px) and (orientation:portrait){html body.v15m .ntq-scrim.ntq-scrim{align-items:flex-end;place-items:end center;padding-bottom:calc(150px + var(--ntsb,env(safe-area-inset-bottom,0px)))}}
  /* 還沒有重點：一張圖、一句話 */
  html body.ui2.ui2 #clovB>.empty:only-child::before{content:"";display:block;width:112px;height:84px;margin:0 auto 12px;background:currentColor;-webkit-mask:var(--ntNo) center/contain no-repeat;mask:var(--ntNo) center/contain no-repeat;--ntNo:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 72' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='20' y='8' width='42' height='56' rx='8'/%3E%3Cpath d='M31 24h20M31 36h20M31 48h11M70 34l5 5 9-11'/%3E%3C/svg%3E")}
  html body #settings .mxDrv .mxDrvF{color:inherit!important;opacity:.76!important;font-size:13px}
  .ntGlass{background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB);backdrop-filter:var(--gdPanB);box-shadow:var(--gdPanS);border:0;border-radius:28px}
  html.gd body.nt-split{--gdPan:var(--gdPanO);--gdPanB:none}   /* 並排時兩頁一起合成，省效能的規則會關掉模糊 → 退回實色 */
  html.gd.ntNoGl.ntNoGl.ntNoGl{--gdPan:var(--gdPanO);--gdPanB:none}@media(prefers-reduced-transparency:reduce){html.gd.gd.gd.gd{--gdPan:var(--gdPanO);--gdPanB:none}}`;
  const add = (d, css) => { const s = d.createElement('style'); s.id = 'ntGoldCss'; s.textContent = glass + css + (LKS ? LKS.css : '') + (window.__ntKit ? window.__ntKit.css : ''); d.head.appendChild(s); };
  const mark = P => { const c = document.documentElement.classList; const k = !!LKS && LKS.mark(P); c.toggle('gd', k || !!P && !!BG[P.id]); c.toggle('gdK', k ? !!P.dark : !!P && P.id === 'goldnight'); };
  /* 外框：預設風格換成白金／黑金 */
  const pal = P => { const q = ['system', 'light', 'dark'].includes(P.id) ? Object.assign({}, P.dark ? K : L) : P; mark(q); return q; };
  window.__ntGold = { L, K, BG, add, mark, pal, pics: { light: { d: L.bg, s: L.s1, i: L.ink, sub: L.mut, a: L.g2 }, dark: { d: K.bg, s: K.s1, i: K.ink, sub: K.mut, a: K.g2 } } };

  if (window.LINE_PAGE === 'learn' || window.LINE_PAGE === 'phone') {
    add(document, `
  html.gd body.ui2[data-theme]{--ink:#1c1a16;--pane:#fcfbf9;--line:rgba(32,26,14,.12);--accent:#9c7430;--on-accent:#fff;--mut:#665d50;${bg('gold')}}
  html.gd.gdK body.ui2[data-theme]{--ink:#f3f0ea;--pane:#18181a;--line:rgba(255,248,232,.13);--accent:#dcc08a;--on-accent:#1d170b;--mut:#a8a298;${bg('goldnight')}}
  html.gd body.ui2 #cvPanel .cvi:is(:hover,.on){background:var(--gdF)!important}
  /* 做成影片的進度小卡、上課紀錄和播放器（mixa/lessons.js 自己帶灰底黑鍵） */
  html.gd body .mxCard.mxCard{bottom:min(calc(100dvh - var(--lnLY,100dvh) + 58px),46dvh);padding:20px;border:0;border-radius:28px;background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk);box-shadow:var(--gdPanS);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;font-size:15px;animation:gdCard .55s cubic-bezier(.28,.4,.1,1) both}@keyframes gdCard{from{opacity:0;translate:0 14px;scale:.97}}
  html.gd body .mxCard b{font-size:17px;font-weight:600}html.gd body .mxCard p{opacity:.76;margin-bottom:14px}
  html.gd body .mxBtn.mxBtn{min-height:46px;padding:0 20px;border:0;border-radius:23px;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs);transition:scale .16s}html.gd body .mxBtn.mxBtn.pri{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd body .mxBar{background:var(--gdF);box-shadow:inset 0 0 0 1px var(--gdFl)}html.gd body .mxBar i{background:var(--gdLn);border-radius:3px}
  html.gd #mxRec#mxRec{${bg('gold')};color:var(--gdInk);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;font-size:15px}html.gd.gdK #mxRec#mxRec{${bg('goldnight')}}
  html.gd #mxRec#mxRec :is(.hd,.cs){border:0;padding-top:14px}html.gd.u2shell #mxRec#mxRec .hd{padding-left:min(320px,42vw)}html.gd #mxRec#mxRec .hd b{font-size:17px;font-weight:600}
  html.gd #mxRec#mxRec :is(.mxX,.ib){height:44px;border:0;border-radius:22px;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}html.gd #mxRec#mxRec .ib{width:44px}html.gd #mxRec#mxRec .ib.on{color:var(--gdLn)}html.gd #mxRec#mxRec .ib[data-a=play]{width:56px;height:56px;border-radius:28px;background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd #mxRec#mxRec .ls{padding:12px 20px 24px}html.gd #mxRec#mxRec .it{max-width:860px;margin:0 auto 12px;padding:18px 20px;border:0;border-radius:24px;background:var(--gdPanO);box-shadow:var(--gdPs)}html.gd #mxRec#mxRec .it b{font-size:17px}html.gd #mxRec#mxRec small{opacity:.74;font-size:13px}html.gd #mxRec#mxRec .it .tg{border:0;background:var(--gdF);font-size:13px;padding:3px 12px;border-radius:12px;margin-top:8px}
  html.gd #mxRec#mxRec .sub{border:0;font-size:17px}html.gd #mxRec#mxRec .ctl{gap:12px;margin:0 16px 12px;padding:10px 14px;border-radius:36px;background:var(--gdG);box-shadow:var(--gdGs)}html.gd #mxRec#mxRec .prog i{background:var(--gdF);box-shadow:inset 0 0 0 1px var(--gdFl)}html.gd #mxRec#mxRec .prog u{background:var(--gdLn)}html.gd #mxRec#mxRec .prog s{background:var(--gdFl)}
  html.gd #mxRec#mxRec .ch{padding:4px 20px 16px;gap:8px}html.gd #mxRec#mxRec .ch button{min-height:44px;padding:0 18px;border:0;border-radius:22px;font-size:15px;background:var(--gdF)}html.gd #mxRec#mxRec .ch button.on{background:var(--gdP);box-shadow:var(--gdPs);color:var(--gdInk);font-weight:600}
  html.gd #mxRec#mxRec .seg{border:0;border-radius:22px;background:var(--gdF);padding:3px}html.gd #mxRec#mxRec .seg button{min-height:38px;padding:0 16px;border-radius:19px}html.gd #mxRec#mxRec .seg button.on{background:var(--gdP);box-shadow:var(--gdPs);color:var(--gdInk)}
  @media(max-width:640px) and (orientation:portrait){html.u2shell #mxRec#mxRec .hd{padding:70px 14px 6px!important}}   /* 手機直拿：標題放到左上切換列下面，原本被蓋住 */
  html.gd #mxRec#mxRec .stg{background:none!important}html.gd #mxRec .stg iframe{-webkit-mask:linear-gradient(transparent,#000 2%,#000 94%,transparent);mask:linear-gradient(transparent,#000 2%,#000 94%,transparent)}html.gd.gdK #mxRec .stg iframe{mix-blend-mode:lighten}
  html.gd #mxRec#mxRec .cs{width:100%;max-width:900px;box-sizing:border-box;margin:0 auto;padding-inline:20px}html.gd #mxRec#mxRec .it .mxBtn:last-child:not(:only-child):not(.pri){flex:0 0 auto;margin-left:auto;background:none;box-shadow:none;opacity:.74}
  @media(max-width:560px){html.gd #mxRec#mxRec .ctl{border-radius:30px;justify-content:center;gap:10px}html.gd #mxRec#mxRec .prog{order:-2;flex:1 1 60%}html.gd #mxRec#mxRec .tm{order:-1}html.gd #mxRec#mxRec .seg button{padding:0 12px}}
  @media(prefers-reduced-motion:reduce){html.gd body .mxCard.mxCard{animation:none}}
  /* 登入頁：原本是半透明白蓋在首頁上（後面的字透出來像沒載入好），而且深淺只看系統不看 App 的外觀 */
  html.gd #ntGate#ntGate{${bg('gold')};color:var(--gdInk);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif}html.gd.gdK #ntGate#ntGate{${bg('goldnight')}}
  html.gd #ntGate#ntGate .bx{width:min(400px,calc(100vw - 32px));box-sizing:border-box;padding:40px 32px 28px;border:0;border-radius:32px;background:var(--gdPanO);box-shadow:var(--gdPanS);animation:gdGate .55s cubic-bezier(.28,.4,.1,1) both}@keyframes gdGate{from{opacity:0;translate:0 16px;scale:.97}}
  html.gd #ntGate#ntGate .ntLogo{width:92px;height:92px;margin-bottom:20px;color:var(--gdInk)}html.gd #ntGate#ntGate .ntLs{fill:var(--gdLn)}
  html.gd #ntGate#ntGate h2{font-size:28px;font-weight:600;letter-spacing:.01em;margin-bottom:8px}html.gd #ntGate#ntGate .sub{font-size:15px;color:inherit;opacity:.74;margin-bottom:24px}
  html.gd #ntGate#ntGate .alt{color:inherit;opacity:.8;font-size:15px;min-height:44px;padding:0 16px;margin-top:8px;text-decoration:none}html.gd #ntGate#ntGate:has(form.on) .alt{display:none}html.gd #ntGate#ntGate .gbtn:empty{display:none}
  html.gd #ntGate#ntGate input{min-width:0;height:52px;box-sizing:border-box;padding:0 18px;border-radius:26px;font-size:16px;color:inherit;background:var(--gdF);border:1px solid var(--gdFl);outline:0}html.gd #ntGate#ntGate input:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}
  html.gd #ntGate#ntGate form button{height:52px;padding:0 24px;border-radius:26px;font-size:15px;font-weight:600;background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs);cursor:pointer}
  html.gd #ntGate#ntGate .ntgM{font-size:13px;color:#a33a24}html.gd.gdK #ntGate#ntGate .ntgM{color:#f0a58f}html.gd #ntGate#ntGate .ntgM:empty{display:none}
  @media(prefers-reduced-motion:reduce){html.gd #ntGate#ntGate .bx{animation:none}}
  html.gd #sbOv{${bg('gold')}}html.gd.gdK #sbOv{${bg('goldnight')}}
  html.gd #lnView{${bg('gold')}}html.gd.gdK #lnView{${bg('goldnight')}}
  /* 深色時分鏡是反相出來的，底會留一塊中性黑：取較亮的顏色，黑底就融進黑金底色 */
  html.gd.gdK :is(#sbOv,#lnView) iframe{mix-blend-mode:lighten}
  html[data-u2look]:not(.gd) body.ui2 #ntt#ntt{background:var(--skbg,none),var(--u2bg)!important}body[data-theme=ntd] #ntt input{color-scheme:dark}   /* 家教模式：和首頁同一張底，不要一片素色 */
  html[data-ntskin]:not(.gd) body[data-theme=ntd] :is(#sbOv,#lnView iframe){mix-blend-mode:lighten}   /* 黑板的粉筆底紋、深夜藍的星點要接得起來，舞台不可自成一塊深色方塊 */
  html.gd #u2Aur{display:none!important}
  /* 麥克風＝整個 App 唯一一顆大金鈕 */
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{box-sizing:border-box!important;background:var(--gdMic)!important;border:2.5px solid transparent!important;box-shadow:var(--gdMicS)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn svg{stroke:var(--gdMicOn)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn :is(.bar,.v15wv i){background:var(--gdMicOn)!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(184,140,58,.42)!important;border-width:1.5px!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:#c79c4a!important;border-width:1.5px!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR{border-width:1px!important}html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR::before,html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR::after{border-width:1px!important}   /* 聲音往外擴的圈：細線，和金環同一種粗細 */
  /* 語音鍵的光：連線＝外圈一道細光繞、在想＝光沿著金環走、在聽＝外圈跟音量、在說＝細線往外擴。在想那道只轉 transform，外面用遮罩留一圈，不用每格重畫 */
  /* 圖示粗細：不管多大，畫出來都約 1.5px（24 格的圖示：22px→1.64、20px→1.8、19px→1.9、18px→2）；數字等寬 */
  html.ln #lnMenu .bt svg,html.ln #lnMenu .rw svg:not([viewBox="0 0 30 30"]),html.ln #vbtn svg{stroke-width:1.64}html.ln #lnMenu .rw svg[viewBox="0 0 30 30"]{stroke-width:2.05}html.lnN #nqImgBtn svg{stroke-width:1.64!important}
  html.ln body.ui2 #mxKb#mxKb#mxKb,html.ln body.ui2 #mxMicP#mxMicP#mxMicP{border-radius:50%!important}html body #settings .mxCloudBlk .st{opacity:.86!important;color:inherit!important}
  html.gd body{font-variant-numeric:tabular-nums}html.gd .ntq-two b{font-size:32px!important;font-weight:600!important;letter-spacing:-.035em;line-height:1.1}
  body.ux.ui2[data-ux=conn] #vbtn#vbtn#vbtn#vbtn .uxR{padding:1.5px!important;background:conic-gradient(from var(--uxA),transparent 0 8%,var(--gdLn,#c79c4a) 44%,transparent 46% 58%,var(--gdLn,#c79c4a) 94%,transparent 96%)!important;animation-duration:1.5s!important}
  body.ux.ui2[data-ux=think] #vbtn#vbtn#vbtn#vbtn .uxR{inset:-2.5px!important;transform:none!important;border:0!important;padding:2.5px;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:none!important}
  body.ux.ui2[data-ux=think] #vbtn#vbtn#vbtn#vbtn .uxR::after{display:none!important}
  body.ux.ui2[data-ux=think] #vbtn#vbtn#vbtn#vbtn .uxR::before{inset:auto!important;left:50%!important;top:50%!important;width:calc(100% + 24px);aspect-ratio:1;border:0!important;opacity:1!important;translate:-50% -50%;background:conic-gradient(transparent 0 12%,var(--gdMicL,#fffaf0) 44%,transparent 46% 62%,var(--gdMicL,#fffaf0) 94%,transparent 96%);animation:gdOrb 2.4s linear infinite!important;will-change:transform}@keyframes gdOrb{to{transform:rotate(360deg)}}
  @media(prefers-reduced-motion:reduce){body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR::before{animation-duration:8s!important}}
  /* 其他圓鈕、膠囊：珍珠白（或墨黑）面，細金邊 */
  html.gd body.ui2 :is(#mxKb,#mxMicP),html.gd body.ux.u2home:not(.v15m) #inkBar button[data-t=add][data-t][data-t],html.gd body #nttBtn#nttBtn:not(.on),html.gd body:not(.v15m) #lnEnd,html.gd #lnMo,html.gd .lnPill.w,html.gd #solveBar#solveBar button:not([data-k=next]),html.gd #lnRc{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}
  html.gd body.ui2.mxMicPaused #mxMicP#mxMicP,html.gd body .mxVoice.mxVoice{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}html.gd .mxVoice i{background:var(--gdP);color:var(--gdInk);box-shadow:0 0 0 1px var(--gdLn)}
  html.gd .lnPill:not(.w),html.gd #solveBar#solveBar button[data-k=next],html.gd body #nttBtn#nttBtn.on{background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  html.gd body.ui2 :is(#rail,#v15depth,#v15mute,#ntq){color:var(--gdInk)}
  html.gd body.ux.ui2.ui2 #cvBar button{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}html.gd body.ui2 #cvBadge{background:var(--gdF)!important;color:inherit!important}
  html.gd body.ui2 :is(#settings,#themes,.pop){background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important;-webkit-backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))!important;backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))!important}
  html.gd body:not(.u2home) #inkBar{background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important}
  html.gd #lnHome h1{color:var(--gdInk)}
  /* 畫筆選到的那一格：一圈金色細線 */
  html.gd body.ux.ui2.ui2 #inkBar button[data-t][data-t].act{background:var(--gdA)!important;box-shadow:var(--gdAs)!important}html.gd body.ux.ui2.ui2 #inkBar button[data-t][data-t].act svg{stroke:var(--gdLn)!important}
  /* 面板、視窗：全部同一種珍珠白（黑金），欄位凹下去、主要按鈕是金色；遮罩是帶一點暖色的霧，不是死白或灰 */
  body.ui2.ui2:not(:has(#settings.show,#clov.show))::after{transition:opacity .28s ease,visibility 0s .28s}   /* 收的時候霧跟著視窗一起走完 */
  html.gd body.ui2.ui2::after{background-color:var(--gdVeil)!important}
  html[data-u2look]:not(.gd) body.ui2.ui2::after{background-color:color-mix(in srgb,var(--u2bg) 74%,transparent)!important}   /* 黑板、紙本等風格：設定後面的遮罩用該風格的底色，不要一片灰或死白 */html.gd .ntq-scrim.ntq-scrim{background:var(--gdVeil)}
  html:not(.gd) body.ui2.ui2:not(.v15m) :is(#settings,#clov,#cvPanel,#catDel,#ntAgentPanel){border-radius:26px!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#cvPanel,#catDel,#ntAgentPanel),html.gd .ntq-card.ntq-card{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}
  html.gd .ntq-root{--ntq-ink:var(--gdInk);--ntq-soft:var(--gdF);--ntq-line:var(--gdFl);--ntq-acc:var(--gdLn);--ntq-mute:var(--mut)}
  html.gd body.ui2.ui2 :is(#settings,#clov,#cvPanel,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])){background-color:var(--gdF)!important;border:1px solid var(--gdFl)!important;border-radius:14px!important;color:var(--gdInk)!important;color-scheme:light}html.gd.gdK body.ui2.ui2 :is(#settings,#ntAgentPanel) :is(textarea,select,input){color-scheme:dark}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])):focus{outline:0!important;border-color:var(--gdLn)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel,#cvPanel header,#catDel) button:not(.x):not(#agCvX):not(.pri):not(.go):not(.danger){background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel,#cvPanel header) button:is(.pri,.go,#ssave){background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  /* 三個小視窗（交辦、課堂重點、AI 用量）：背後一樣變淡、按鍵一樣、沒東西時縮小不留空白 */
  #ntAgentVeil{position:fixed;inset:0;z-index:68;background:var(--gdVeil,color-mix(in srgb,var(--u2bg,var(--bg)) 74%,transparent));opacity:0;visibility:hidden;pointer-events:none;transition:opacity .28s ease,visibility 0s .28s}#ntAgentPanel.on~#ntAgentVeil{opacity:1;visibility:visible;transition:opacity .3s ease,visibility 0s}
  body.v15m #clov#clov .it .t b{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.4}body.v15m:is([data-nh-9],#zz.zz) #rail#rail{opacity:0!important;pointer-events:none!important}   /* 長標題兩行；選深淺色時底下的選單先讓開 */
  html body.ui2.ui2.v15m #clov:has(#clovB>.empty:only-child){inset:8px!important;height:fit-content!important;margin:auto!important}   /* 手機版面四邊都釘住，縮窄後要自己置中 */
  html body.ui2.ui2 #clov:has(#clovB>.empty:only-child){width:min(460px,calc(100vw - 32px))!important}html body.ui2.ui2 #clov:has(#clovB>.empty:only-child) :is(#clovF,#clovS){display:none!important}
  html body #agCvX#agCvX{position:relative}html body #agCvX#agCvX::after{content:"";position:absolute;inset:-8px}
  html.gd body.ux.ux #inkBar#inkBar button.uxHov:not(.act):not(:disabled){background:var(--gdF)!important}
  html.gd.gd body #triThink#triThink{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}html.gd.gd body #gst#gst{background:var(--gdP)!important;color:var(--gdInk)!important;border-color:transparent!important;box-shadow:var(--gdPs)!important}html.gd.gd body #triThink#triThink i{background:var(--gdLn)!important}
  html body.ui2.ui2 #clovB>.empty:only-child{padding:26px 22px 34px;font-size:15px;line-height:1.6;color:var(--gdInk,var(--ink));text-wrap:balance}
  html.gd .ntq-btns.ntq-btns button{height:46px;border-radius:23px;border:0;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs);font-size:15px}html.gd .ntq-btns.ntq-btns button.pri{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd .ntq-card.ntq-card{padding:22px 24px 24px}html.gd .ntq-card.ntq-card h3 button{width:44px;height:44px;margin:-8px -12px -8px 0;border-radius:22px}html.gd .ntq-card.ntq-card summary{min-height:44px;display:flex;align-items:center;gap:8px;cursor:pointer}html.gd .ntq-card.ntq-card summary::before{content:"";width:6px;height:6px;border:solid var(--gdLn);border-width:0 1.6px 1.6px 0;rotate:-45deg;transition:rotate .25s}html.gd .ntq-card.ntq-card details[open]>summary::before{rotate:45deg}
  html.gd.ln body.ui2.u2home:has(:is(#settings,#clov).show) button[data-t=add]{opacity:0!important;pointer-events:none!important;transition:opacity .25s}
  html.gd body.ui2.ui2 #ntAgentPanel{padding:26px!important}html.gd body.ui2.ui2 #ntAgentPanel h3{font-size:17px;margin-bottom:6px}html.gd body.ui2.ui2 #ntAgentPanel p{font-size:13px}html.gd body.ui2.ui2 #ntAgentPanel textarea{min-height:92px;font-size:16px;padding:14px 16px}html.gd body.ui2.ui2 #ntAgentPanel .chips button{font-size:13px;min-height:40px;padding:0 16px}html.gd body.ui2.ui2 #ntAgentPanel .row button{font-size:15px;min-height:44px;padding:0 22px;border-radius:22px}
  html.gd body.ui2.ui2 #cvPanel header button:not(#agCvX){height:36px;padding:0 14px;border-radius:18px;font-size:13px}
  /* 勾選框＝開關 */
  /* 設定的開關：每種外觀都是同一種滑動開關（原本只有白金有，其他外觀的「進階」還會把字擠成一直排） */
  html.gd{--gdSw:#1c1a16}html.gd.gdK{--gdSw:#c9a865}
  html body.ui2.ui2 #settings input[type=checkbox]{-webkit-appearance:none!important;appearance:none!important;flex:none!important;box-sizing:border-box;position:relative;width:46px!important;height:28px!important;min-height:0!important;margin:0!important;border:0!important;border-radius:14px!important;background:var(--gdF,color-mix(in srgb,var(--ink) 12%,transparent))!important;box-shadow:inset 0 0 0 1px var(--gdFl,color-mix(in srgb,var(--ink) 16%,transparent))!important;cursor:pointer;transition:background-color .25s!important}
  html body.ui2.ui2 #settings input[type=checkbox]::before{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(20,16,8,.28);transition:translate .55s cubic-bezier(.28,.4,.1,1)}
  html body.ui2.ui2 #settings input[type=checkbox]:checked{background:var(--gdSw,var(--u2acc,var(--ink)))!important;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18)!important}html body.ui2.ui2 #settings input[type=checkbox]:checked::before{translate:18px 0}
  html body.ui2.ui2 #settings input[type=radio]{accent-color:var(--gdLn,var(--u2acc,var(--ink)))!important;width:20px!important;height:20px!important}html body.ui2.ui2 #settings input:is([type=checkbox],[type=radio]):focus-visible{outline:2px solid var(--gdLn,var(--u2acc,var(--ink)));outline-offset:2px}
  /* 家教模式 */
  html.gd #ntt#ntt{${bg('gold')};color:var(--gdInk)}html.gd.gdK #ntt#ntt{${bg('goldnight')}}
  html.gd #ntt#ntt button:not(.t):not(.x){background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}html.gd #ntt#ntt button:is(.p,.sel):not(.t):not(.x),html.gd body #nttEnd#nttEnd button.p{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd #ntt#ntt input{background:var(--gdF);border:1px solid var(--gdFl);color-scheme:light}html.gd.gdK #ntt#ntt input{color-scheme:dark}html.gd #ntt#ntt input:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}
  html.gd body.ui2.ui2.v15m #v15scrim#v15scrim{background:color-mix(in srgb,var(--gdVeil) 78%,transparent)!important}   /* 手機「科目與設定」：和「＋」選單同一種面板，後面不要一片灰 */
  html.gd body.ui2.ui2.v15m.v15rail #rail#rail{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:26px!important;box-shadow:var(--gdPanS)!important}html.gd body.ui2.ui2.v15m.v15rail #rail#rail :is(button,.nm){color:var(--gdInk)!important;opacity:1}html.gd body.ui2.ui2.v15m.v15rail #rail#rail button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}
  html.gd body.ui2.ui2 #agMenu#agMenu{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:26px!important;box-shadow:var(--gdPanS)!important;padding:8px!important}html.gd body.ui2.ui2 #agMenu#agMenu button{color:var(--gdInk)!important;border-radius:18px!important}html.gd body.ui2.ui2 #agMenu#agMenu button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}html.gd body.ui2.ui2 #agMenu#agMenu button:active{background:var(--gdF)!important}
  html.gd body.ui2.v15m #v15kb#v15kb #agPlus#agPlus{background:var(--gdF)!important;color:var(--gdInk)!important;box-shadow:none!important;border:0!important}
  /* 對話清單：每一則原本是一塊灰底，改成一條細線隔開 */
  html.gd body #cvPanel#cvPanel #cvList .cvi.cvi{background:none!important;border-radius:16px;position:relative}html.gd body #cvPanel#cvPanel #cvList .cvi:is(:hover,:active,.on,.sel){background:var(--gdF)!important}html.gd body #cvPanel#cvPanel #cvList .cvi+.cvi::after{content:"";position:absolute;left:14px;right:14px;top:0;height:1px;background:var(--gdFl);opacity:.6}
  html.gd #nttEnd#nttEnd{background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk);box-shadow:var(--gdPanS)}
  html.gd #lnRt button.now i{background:var(--gdLn);border:0;box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}`);
    /* 沒有外框（手機）：跟著頁面自己的深淺色 */
    let top = true; try { top = !(parent !== window && parent.__v5Look); } catch (e) {}
    const look0 = window.__ntLook; if (look0) window.__ntLook = P => { mark(P); look0(P); };
    if (top) { const me = window.__ntGold.me = () => { if (window.__ntPL) return; const P = document.body.dataset.theme === 'ntd' ? K : L, H = document.documentElement; mark(P); if (H.dataset.u2look !== P.id) { H.dataset.u2look = P.id; H.style.setProperty('--u2bg', P.bg); H.style.setProperty('--u2acc', P.g2); } }; me(); new MutationObserver(me).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] }); }
    else try { const P = parent.__v5PalNow(); if (P) window.__ntLook(P); } catch (e) {}
    /* 分鏡卡片：珍珠白、細金邊，圖還是主角；深色時整個舞台會反相，所以 .dk 寫的是反相前的顏色（出來是暖黑） */
    setInterval(() => { const on = document.documentElement.classList.contains('gd') && !document.documentElement.dataset.lk; document.querySelectorAll('iframe[src*="engine.html"]').forEach(f => { try { const d = f.contentDocument; if (!d || !d.head) return; let s = d.getElementById('gdStg'); if (!s) { s = d.createElement('style'); s.id = 'gdStg'; s.textContent = 'html.gdS.gdS.gdS .panel{border-radius:16px!important;background:#fefdfa!important;border-color:rgba(32,26,14,.13)!important;box-shadow:0 24px 48px -36px rgba(32,24,8,.30)!important}html.gdS.gdS.gdS.dk .panel{border-radius:16px!important;background:#edecea!important;border-color:rgba(20,14,0,.17)!important;box-shadow:none!important}html.gdS.gdS.gdS .panel text[paint-order][stroke="#fff"]{stroke:#fdfcfa}html.gdS.gdS.gdS.dk .panel text[paint-order][stroke="#fff"]{stroke:#e7e6e4}html.gdS.gdS.gdS:not(.dk) #title:after{background:#b08a42!important}html.gdS.gdS.gdS.dk #title:after{background:#4a3407!important}' +
      /* 老師出的題目：橘紅框改成金色，跟整個畫面同一套 */ 'html.gdS.gdS.gdS [data-k="ask:b"]>rect[data-ask=card]{fill:#fffcf4;stroke:#bb8d3a}html.gdS.gdS.gdS [data-k="ask:b"]>rect[data-ask=tag]{fill:#a5772a}html.gdS.gdS.gdS [data-k="ask:b"]~rect{stroke:#bb8d3a}html.gdS.gdS.gdS [data-k="ask:b"]>g>rect{stroke:#bb8d3a;stroke-opacity:.55}html.gdS.gdS.gdS [data-k="ask:b"]>g>circle{fill:#bb8d3a;fill-opacity:.2}html.gdS.gdS.gdS [data-k="ask:b"]>g>text:first-of-type{fill:#8a6116}html.gdS.gdS.gdS.dk [data-k="ask:b"]>rect[data-ask=card]{fill:#efe6d3;stroke:#8f6410}html.gdS.gdS.gdS.dk [data-k="ask:b"]>rect[data-ask=tag]{fill:#83590a}html.gdS.gdS.gdS.dk [data-k="ask:b"]~rect{stroke:#8f6410}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>rect{stroke:#8f6410;stroke-opacity:.55}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>circle{fill:#8f6410;fill-opacity:.2}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>text:first-of-type{fill:#6f4a00}' +
      /* 「題目」小標籤：淡金底配深金字，外框是細線；原本實心金色一塊加粗框 */ 'html.gdS.gdS.gdS.gdS [data-k="ask:b"]>rect[data-ask=card]{stroke-width:1.5px}html.gdS.gdS.gdS.gdS [data-k="ask:b"]>rect[data-ask=tag]{fill:#f3e8d0}html.gdS.gdS.gdS.gdS [data-k="ask:b"]>text:first-of-type:not([data-k]){fill:#85601c}html.gdS.gdS.gdS.gdS.dk [data-k="ask:b"]>rect[data-ask=card]{fill:#edecea}html.gdS.gdS.gdS.gdS.dk [data-k="ask:b"]>rect[data-ask=tag]{fill:#d8cbad}html.gdS.gdS.gdS.gdS.dk [data-k="ask:b"]>text:first-of-type:not([data-k]){fill:#4a3407}' +
      /* 黑板、深夜藍：線和按鍵本來就是金色，題目和標題底線不要另外跳一個橘紅 */ 'html #title#title:empty:after{opacity:0!important}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>rect[data-ask=card],html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]~rect,html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>rect{stroke:#8f6410}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>rect[data-ask=tag]{fill:#83590a}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>circle{fill:#8f6410;fill-opacity:.2}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>text:first-of-type{fill:#6f4a00}html.gdQ.gdQ.gdQ.dk #title:after{background:#4a3407!important}' +
      /* 自訂顏色：題目卡和標題底線跟著他選的重點色 */ 'html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect[data-ask=card]{fill:color-mix(in srgb,var(--lnQ) 6%,#fff)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect[data-ask=card],html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]~rect,html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>rect{stroke:var(--lnQ)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect[data-ask=tag]{fill:color-mix(in srgb,var(--lnQ) 88%,#000)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>circle{fill:var(--lnQ);fill-opacity:.2}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>text:first-of-type{fill:color-mix(in srgb,var(--lnQ) 72%,#000)}html.gdC.gdC.gdC:not(.dk) #title:after{background:var(--lnQ)!important}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect[data-ask=card]{fill:color-mix(in srgb,var(--lnQ) 14%,transparent)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect[data-ask=card],html.gdC.gdC.gdC.dk [data-k="ask:b"]~rect,html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>rect{stroke:var(--lnQ)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect[data-ask=tag]{fill:color-mix(in srgb,var(--lnQ) 62%,#fff)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>circle{fill:var(--lnQ);fill-opacity:.2}html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>text:first-of-type{fill:var(--lnQ)}html.gdC.gdC.gdC.dk #title:after{background:var(--lnQ)!important}'; d.head.appendChild(s); } d.documentElement.classList.toggle('gdS', on); const lk = document.documentElement.dataset.lk, cu = document.documentElement.dataset.u2look === 'custom' || !!lk, ac = cu && document.documentElement.style.getPropertyValue('--u2acc').trim(); d.documentElement.classList.toggle('gdC', !!ac); if (ac && d.documentElement.style.getPropertyValue('--lnQ') !== ac) d.documentElement.style.setProperty('--lnQ', ac); d.documentElement.classList.toggle('gdQ', !on && !lk && document.body.dataset.theme === 'ntd' && !!document.documentElement.dataset.ntskin); } catch (e) {} }); }, 900);
  }
})();

