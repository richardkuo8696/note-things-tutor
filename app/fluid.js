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
  function curve(S, f, g) { const a = f(S.at(0)), b = f(g), n = Math.ceil(S.T / 24); if (!LIN || Math.abs(b - a) < 1e-4) return 'cubic-bezier(.2,.7,.2,1)'; let s = '0'; for (let i = 1; i < n; i++) s += ',' + ((f(S.at(S.T / 1000 * i / n)) - a) / (b - a)).toFixed(4); return `linear(${s},1)`; }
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
  const SOFT = 'aside[class*="_sheet_"],#ntTour .tuSheet,#nfDlg>div,#ntHo>div,#clov,#ntAgentPanel'; let mem = null;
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
