/* 面板、選單、視窗的進出。整個 App 只有這一種（12/25 夜 Richard：「太急太快」「外圍應該要有一些模糊化，現在太利」「更好的水流流動質感」；更早說過不要把元件拉長變形）
   做法：一團邊緣柔化的水霧（面板的顏色）從按的那顆鍵流到面板的位置，後面跟著一道慢半拍的尾流；面板在霧裡慢慢浮出來，霧散掉的時候邊緣才變清楚。面板本身不變形，只淡入＋輕移＋96%→100%。
   收起是同一段倒著放（快一點），半路反悔就從現在的樣子走回去，不會跳。
   為什麼不卡：柔邊是事先畫好的一小張圖（192×192，閒著的時候畫），動的時候只改它的位置、大小、透明度，瀏覽器的合成層自己跑。不要改成 filter:blur 或每一格重算模糊，那個在平板上每一格都要重畫。
   用法：window.__ntFluid.open(面板, {src: 按的鍵})、.close(面板, {src: 鍵})，回傳 {finished, effect}；面板要是 position 固定或絕對、已經顯示。src 可以不給，會自己找剛剛按的那顆鍵。
     回傳 null＝減少動態效果、小提示等不該動的，照原本的方式顯示或藏就好。stay＝面板一直留在頁面上（筆記的對話列），收完由它自己的樣式藏。
     calm(做的事)：等手停下來、瀏覽器有空才做，用來先排練第一次打開（看不見的時候先排一次版）。
     bye(背景, 視窗, 清掉內容)：有背景遮罩的視窗收起。只要水霧不要面板動畫：mist(元件, 起點元件)。不要另外寫面板的進場動畫，兩個疊在一起會閃。 */
(() => {
  const RM = matchMedia('(prefers-reduced-motion:reduce)'), D = document;
  const T = 560, TC = 420, EZ = 'cubic-bezier(.3,.05,.15,1)', FAR = 18;   /* 展開、收起多久，曲線，從多遠的地方過來 */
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
    const { el } = J; if (live.get(el) !== J) return; live.delete(el); clearTimeout(J.tm); J.fog && J.fog.end(); set(el, 'transition', 'none');
    set(el, 'visibility', gone && !J.stay ? 'hidden' : null); ['will-change', 'pointer-events', 'opacity', ...POSE].forEach(k => set(el, k, null)); void el.offsetWidth; set(el, 'transition', null);
  }
  /* 水霧：每個頁面兩張小圖（主體、尾流），放在 html 底下（放 body 會被「檔案頁打開時藏掉其他東西」一起藏）。平常透明度幾乎是 0、不佔畫面更新 */
  const M = 192, BOX = 122, SIG = 14, pool = [], N2 = 2;
  function paint(c, col) {
    if (c.__col === col) return; c.__col = col; const g = c.getContext('2d'), p = (M - BOX) / 2, R = 34; g.clearRect(0, 0, M, M);
    g.shadowColor = col; g.shadowBlur = SIG * 2; g.shadowOffsetX = M * 2; g.fillStyle = '#000'; g.beginPath(); const x = p - M * 2, e = x + BOX, f = p + BOX;   /* 形狀畫在畫布外面，只留它的柔邊影子：Safari 不認得 ctx.filter */
    g.moveTo(x + R, p); g.arcTo(e, p, e, f, R); g.arcTo(e, f, x, f, R); g.arcTo(x, f, x, p, R); g.arcTo(x, p, e, p, R); g.closePath(); g.fill();
  }
  function warm() { while (pool.length < N2 * 2) { const c = D.createElement('canvas'); c.width = c.height = M; c.setAttribute('aria-hidden', 'true'); c.dataset.nqGhost = '1'; c.className = 'ntMist';
    c.style.cssText = `position:fixed!important;left:0!important;top:0!important;width:${M}px!important;height:${M}px!important;margin:0!important;border:0!important;background:none!important;pointer-events:none!important;z-index:2147483000;transform-origin:0 0!important;transition:none!important;opacity:.001;will-change:transform,opacity;contain:strict`; D.documentElement.append(c); pool.push(c); paint(c, pool.length % 2 ? 'rgb(214,190,138)' : 'rgb(255,255,255)'); } }
  const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 6000 }) : setTimeout(f, 1500);
  let touch = 0; ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(t => addEventListener(t, () => { touch = performance.now(); }, { capture: true, passive: true }));
  /* 趁空檔做：手停了 1.2 秒以上、頁面看得到才跑，不會跟寫字搶。給「第一次點就要順」的排練用 */
  const calm = (f, n = 0) => idle(() => n > 40 ? 0 : performance.now() - touch < 1200 || D.hidden ? setTimeout(() => calm(f, n + 1), 900) : f());
  if (!RM.matches) setTimeout(() => calm(warm), 2500);
  const solid = s => { const L = (s || '').match(/rgba?\([^)]+\)/g); if (!L) return ''; const v = L.map(q => q.match(/[\d.]+/g).map(Number)).filter(q => q.length < 4 || q[3] >= .35); return v.length ? `rgb(${[0, 1, 2].map(i => Math.round(v.reduce((n, q) => n + q[i], 0) / v.length)).join()})` : ''; };   /* 漸層底取平均色 */
  function tone(el, cs) { for (const e of [el, el.firstElementChild]) if (e) { const c = e === el ? cs : getComputedStyle(e), k = solid(c.backgroundColor) || solid(c.backgroundImage); if (k) return k; } const v = solid(getComputedStyle(D.body).backgroundColor); return v || 'rgb(250,249,246)'; }
  let turn = 0;
  /* a＝起點框、b＝面板框。回傳可以往前、倒著走的一段 */
  function flow(a, b, col, back) {
    warm(); const i = turn++ % N2 * 2, t = pool[i], m = pool[i + 1];   /* 尾流在下、主體在上 */ [m, t].forEach(c => { c.__a && c.__a.cancel(); }); paint(m, col);
    const k = (M - BOX) / 2, at = (r, g) => { const w = (r.width + g * 2) / BOX, h = (r.height + g * 2) / BOX; return `translate(${(r.left - g - k * w).toFixed(1)}px,${(r.top - g - k * h).toFixed(1)}px) scale(${w.toFixed(4)},${h.toFixed(4)})`; };
    const g = Math.min(26, Math.min(b.width, b.height) * .09), big = b.width * b.height > innerWidth * innerHeight * .6 ? .7 : 1, mid = f => ({ left: a.left + (b.left - a.left) * f, top: a.top + (b.top - a.top) * f, width: a.width + (b.width - a.width) * f, height: a.height + (b.height - a.height) * f });
    const go = (c, K, d) => { const q = play(c, K, { duration: T, fill: 'both' }); if (q) { c.__a = q; if (back) { q.currentTime = T; q.playbackRate = -T / TC; } } return q; };
    const E = 'cubic-bezier(.4,0,.15,1)', L = [
      go(m, [{ transform: at(a, -2), opacity: 0, easing: E }, { opacity: .84 * big, offset: .14 }, { opacity: .92 * big, offset: .42 }, { transform: at(b, g * .5), offset: .58, easing: 'ease-out' }, { transform: at(b, g), opacity: 0 }]),
      go(t, [{ transform: at(a, 0), opacity: 0 }, { transform: at(mid(.03), 3), opacity: .42 * big, offset: .12, easing: E }, { opacity: .3 * big, offset: .45 }, { transform: at(b, g * 1.5), opacity: 0, offset: .8 }, { transform: at(b, g * 1.5), opacity: 0 }])].filter(Boolean);
    return { dir(out) { L.forEach(q => { q.updatePlaybackRate ? q.updatePlaybackRate(out ? -T / TC : 1) : (q.playbackRate = out ? -T / TC : 1); q.play(); }); }, end() { L.forEach(q => q.cancel()); } };
  }
  const DOWN = 'cubic-bezier(.8,0,.75,.9)';   /* EZ 倒過來：收起＝展開倒著放 */
  function start(el, out, o) {
    if (RM.matches || !el || !el.isConnected || el.dataset.nqGhost || /toast|_tip_/i.test(el.id + ' ' + el.className)) return null;
    const was = live.get(el); if (was) { if (was.out !== out) { was.out = out; was.run(); } return was.api; }   /* 半路反悔：從現在的樣子走回去 */
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.display === 'inline' || (!o.stay && cs.visibility === 'hidden') || (cs.position === 'static' && getComputedStyle(el.parentElement).position === 'static') || el.offsetWidth < 24 || el.offsetHeight < 16) return null;
    if (!out) { el.getAnimations().forEach(q => q.cancel()); if (!o.stay) set(el, 'animation', 'none'); }   /* 舊的進場動畫停掉，不要兩個疊著 */
    set(el, 'transition', 'none'); const old = out && pose.get(el), c = getComputedStyle(el), P = old || (o.stay ? ['1', 'none', c.transform] : POSE.map(k => c[k])); pose.set(el, P); POSE.forEach((k, i) => set(el, k, P[i])); if (o.stay) set(el, 'visibility', 'visible');
    const src = source(el, o.src), sr = shown(src), r = el.getBoundingClientRect(); if (src) from.set(el, src); mine.add(el);
    let x = 0, y = 8; if (sr) { x = sr.left + sr.width / 2 - r.left - r.width / 2; y = sr.top + sr.height / 2 - r.top - r.height / 2; const k = Math.min(1, FAR / (Math.hypot(x, y) || 1)); x = Math.round(x * k); y = Math.round(y * k); }
    const [tx, ty = '0px'] = P[1] === 'none' ? ['0px'] : P[1].split(' '), sc = P[0] === 'none' ? '1' : P[0];   /* 加在面板自己的位置上，置中的視窗不會跑掉 */
    const at = [['1', `${tx} ${ty}`, sc], ['0', `calc(${tx} + ${x}px) calc(${ty} + ${y}px)`, sc.split(' ').map(v => v * .96).join(' ')]], put = s => ['opacity', 'translate', 'scale'].forEach((k, i) => set(el, k, at[s][i]));
    /* 用寫在元素上的 transition，不用動畫：樣式表裡標 !important 的位置、透明度會壓過動畫，壓不過 transition */
    const J = { el, out, stay: o.stay, fog: flow(sr || { left: r.left + r.width * .3, top: r.top + r.height * .3, width: r.width * .4, height: r.height * .4 }, r, tone(el, cs), out) }; let ok; live.set(el, J); set(el, 'will-change', 'opacity, transform');
    J.run = () => {
      const p = new Promise(q => { ok = q; }), done = ok, dir = J.out, t = dir ? TC : T, n = J.n = (J.n || 0) + 1; J.api = { finished: p, effect: { getComputedTiming: () => ({ endTime: t + 160 }) } }; set(el, 'pointer-events', dir ? 'none' : null);
      set(el, 'transition', dir ? `opacity ${t * .54}ms ease-in-out ${t * .3}ms,translate ${t}ms ${DOWN},scale ${t}ms ${DOWN}` : `opacity ${t * .5}ms ease-in-out ${t * .23}ms,translate ${t}ms ${EZ},scale ${t}ms ${EZ}`); put(dir ? 1 : 0); if (n > 1) J.fog.dir(dir);
      const end = () => { if (live.get(el) !== J || J.n !== n) return; tidy(J, dir); done(); }; clearTimeout(J.tm); J.tm = setTimeout(end, t + 160);   /* 保險：分頁在背景時 transition 不會走 */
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
    M.mo.disconnect(); const mv = [], T = 260, E = 'cubic-bezier(.3,.7,.2,1)';
    for (let p of host) for (; p && el.contains(p); p = p.parentElement) for (const k of p.children) { const a = at.get(k); if (!a || add.has(k) || mv.some(q => q[0] === k)) continue; const b = k.getBoundingClientRect(), dy = a.top - o.top - (b.top - now.top), dx = a.left - o.left - (b.left - now.left); if (![...host].some(h => h !== k && k.contains(h)) && Math.abs(dy) + Math.abs(dx) > 2) mv.push([k, dx, dy]); }
    if (gone.size && getComputedStyle(el).position === 'static') { el.style.position = 'relative'; setTimeout(() => el.style.removeProperty('position'), 320); } const S = el.scrollTop;
    for (const k of gone) { const a = at.get(k), g = k.cloneNode(true); g.querySelectorAll('svg *').forEach(q => { q.style.strokeDashoffset = '0'; }); g.querySelectorAll('[id]').forEach(q => q.removeAttribute('id')); g.removeAttribute('id'); g.classList.add('ntSoft'); g.dataset.nqGhost = '1'; g.setAttribute('aria-hidden', 'true'); g.inert = true;
      g.style.cssText += `;position:absolute!important;left:${a.left - o.left - el.clientLeft}px!important;top:${a.top - o.top - el.clientTop + S}px!important;width:${a.width}px!important;height:${a.height}px!important;margin:0!important;pointer-events:none!important;animation:none!important;box-sizing:border-box!important`; el.append(g); const f = play(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' }), rm = () => { g.__nqOut = true; g.parentNode && g.parentNode.removeChild(g); };   /* __nqOut：筆記頁不要再幫它做一次退場 */ f ? f.finished.then(rm, rm) : rm(); }
    add.forEach(k => play(k, [{ opacity: 0 }, { opacity: 1 }], { duration: T, delay: gone.size ? 70 : 0, easing: 'ease-out', fill: 'backwards' }));
    mv.forEach(([k, x, y]) => play(k, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: T, easing: E }));
    const dw = now.width - o.width, box = r => ({ width: r.width + 'px', height: r.height + 'px', minHeight: '0px', maxHeight: 'none', overflow: 'hidden' }); if (Math.abs(dh) < 2 && Math.abs(dw) < 2 && Math.abs(now.left - o.left) + Math.abs(now.top - o.top) < 2) return;
    const a = play(el, [box(o), box(now)], { duration: T, easing: E }), r1 = el.getBoundingClientRect(), x = o.left - r1.left, y = o.top - r1.top; if (a && Math.abs(x) + Math.abs(y) > 2 && getComputedStyle(el).translate === 'none') play(el, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: T, easing: E });   /* 先套上舊的大小再量差多少：置中的視窗變矮時上緣會自己往下走 */
  }
  addEventListener('pointerdown', note, { capture: true, passive: true });
  const mist = (el, src) => { if (RM.matches || !el) return; const b = el.getBoundingClientRect(), a = shown(src); if (b.width > 8) flow(a || b, b, tone(el, getComputedStyle(el)), false); };
  window.__ntFluid = { bye, mist, calm, open: (el, o = {}) => start(el, false, o), close: (el, o = {}) => start(el, true, o), has: el => live.has(el) || mine.has(el), busy: el => live.has(el), stop: el => { const J = live.get(el); J && tidy(J); } };
})();
