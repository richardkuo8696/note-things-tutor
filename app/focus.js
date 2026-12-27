/* 寫字時周圍的按鈕縮放模糊退開，手拿開再滑回來（12/27 Richard：「讓使用者更沉浸於寫字」「恢復必須非常絲滑，不能有任何卡頓」）
   根本問題：瀏覽器的 filter:blur 動畫不能交給合成層，每一格都要主程式算，正在寫字就會搶（12/27 用瀏覽器的追蹤紀錄確認：compositeFailed）。
   所以模糊不是即時算的：閒著的時候先把每一塊按鈕畫成兩張小圖（微糊、往中心拉開的縮放模糊），動的時候只是清楚的那層淡掉、模糊的兩層接上來，三層一起縮。
   以前：左下、右下在下筆 0.22 秒後直接變全透明，靠 <html> 換 class（整頁樣式要重算）；上面兩條工具列完全不動。四個角落各做各的。
   現在：四個角落、捲動條都由這一支管，同一個進度 p（0＝原樣，1＝退開），縮小、三層的濃淡都是 p 的函式。
   不卡的做法：
   1. 整段彈簧先算好交給瀏覽器的合成層跑（只動 scale、opacity，不要加 filter；工具列的樣式有 transform:none!important，會壓過動畫，所以不用 transform），每一格都不用程式，寫字的程式再忙也不會掉格。
   2. 隨時可以打斷：從當下的位置和速度接著走，所以連續寫字、停一下又寫都不會跳。
   3. 筆離開紙不等於手拿開：筆還懸在紙上（S Pen、有懸停的 Apple Pencil）就繼續退開，不會一個字閃一次；筆往按鈕移過去就馬上回來。
   4. 退開時按鈕畫得比較小，按下去照「原本的位置」算是哪一顆，不會按錯。
   5. 能不能按和看起來回來了沒是兩件事（12/27 22:14 Richard：「寫完馬上要用橡皮擦，不要再等那一下，但還是要有柔和的過渡」）：筆一離開紙，第一下就算數，動畫自己在後面走完。
      以前覺得要等：筆抬起 0.7 秒才開始回來，再走 0.8 秒，看不清楚就不敢按（模擬時橡皮擦其實按得到）；另外寫完 0.25 秒內手指按到按鈕邊邊會被當手掌，可能漏掉。
   6. 什麼時候回來看「要不要用工具」，不是看「筆抬起來了沒」（12/28 01:11 Richard：「寫一個算式有時會提筆，四個角落不斷模糊與恢復，很不好看」）：
      根本問題是以前只看時間，筆抬起 0.45 秒就當成手拿開，想一下、換行都會閃一次。現在整段書寫都待在退開的樣子；筆朝按鈕過去、碰到按鈕、手指點一下紙，才馬上回來。
      什麼都沒做就等 3.2 秒才慢慢浮回來；剛浮回來他又接著寫，代表等得不夠久，下次等長一點（最多 8 秒）。第一下本來就算數（第 5 點），所以待久一點不會讓他等。
   7. 模糊的樣子（同一則，附 Vision Pro 的圖；「但不要過於凸顯」）：沒有外框，越來越糊的三張接力，最後化成很寬、很淡的一團顏色融進底色；中間那張留一點點，看得出工具在哪，寫完才按得準。
   給別支程式接（紙的四周漸層）：__ntFocus.join(元素,{opacity:p=>…,scale:p=>…}) 跟著同一條彈簧走；事件 ntfocus {to,ms}；away() 整段書寫都是 true。
   關掉：localStorage nt_calm=0（按鈕就一直不動）。測試 node app/test/focus.js */
(() => {
  'use strict';
  try { if (localStorage.getItem('nt_calm') === '0') return; } catch (e) {}
  const D = document, RM = matchMedia('(prefers-reduced-motion:reduce)'), now = () => performance.now();
  const AWAY = .5, BACK = .55, SLOW = .95, DIM = .62, DIMP = .24;   /* 退開、要用工具時回來、放著沒動自己回來的彈簧反應時間（秒，都不回彈）；退開後模糊的那張剩多少濃度；蓋在紙上的（左下、右下）再淡一點，深色外觀才不會是一塊灰 */
  const HOLD = 3200, LONG = 8000, AHEAD = 260;   /* 筆離開後多久沒動靜才自己回來，最短、最長；照筆現在的方向和速度，幾毫秒內會到按鈕就先回來 */
  let up = null; try { up = parent !== window && parent.document.getElementById('nav') ? parent : null; } catch (e) {}
  const PILL = ['main > nav[aria-label="工具列"]', 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])', '#nqAI'], FADE = ['#nqBar', '.nqTbMore'];

  const sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  /* 四層在進度 p 的濃淡：清楚的、微糊的、更糊的（留一點影子）、化開的（d＝最後剩多少） */
  const MIX = [p => 1 - sm(0, .42, p), p => sm(0, .26, p) * (1 - sm(.3, .66, p)) * .9, (p, d) => sm(.24, .6, p) * (1 - (d < DIM ? .82 : .45) * sm(.6, 1, p)) * (.2 + d * .75), (p, d) => sm(.45, 1, p) * d];
  /* 前面幾張跟著按鈕一起縮；化開的那張往外散 */
  const SIZE = (i, k, p) => i === 3 ? .92 + .1 * p : 1 - (1 - k) * p;

  /* ---------- 先畫好的模糊小圖 ---------- */
  /* CUT：每張四周留多寬（糊得少的留少，顯示卡少疊一點） */
  const Q = .25, PAD = 84, CUT = [20, 40, 84], shots = new Map(), solid = v => { const m = (String(v).match(/rgba?\([^)]+\)/g) || []).map(q => q.match(/[\d.]+/g).map(Number)).filter(q => q.length < 4 || q[3] > .04); if (!m.length) return ''; const n = m.length, z = i => m.reduce((t, q) => t + (q[i] === undefined ? 1 : q[i]), 0) / n; return `rgba(${Math.round(z(0))},${Math.round(z(1))},${Math.round(z(2))},${z(3).toFixed(3)})`; };
  const cv = (w, h) => { const c = D.createElement('canvas'); c.width = w; c.height = h; return c; };
  const icon = (W, v) => new Promise(ok => { const k = v.cloneNode(true), a = [v, ...v.querySelectorAll('*')], b = [k, ...k.querySelectorAll('*')], r = v.getBoundingClientRect(); a.forEach((e, i) => { const c = W.getComputedStyle(e); b[i].removeAttribute('class'); b[i].setAttribute('style', ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'color'].map(q => q + ':' + c.getPropertyValue(q)).join(';')); }); k.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); k.setAttribute('width', r.width); k.setAttribute('height', r.height); const m = new Image(); m.onload = () => ok([m, r]); m.onerror = () => ok(null); m.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(k)); });
  /* 把一塊按鈕大略畫出來：底色、圓角、文字、圖示。之後會糊掉，不用一模一樣 */
  async function shot(e, W) {
    const R = e.getBoundingClientRect(), w = Math.ceil((R.width + PAD * 2) * Q), h = Math.ceil((R.height + PAD * 2) * Q), c = cv(w, h), x = c.getContext('2d'), ops = []; x.setTransform(Q, 0, 0, Q, (PAD - R.left) * Q, (PAD - R.top) * Q);
    const walk = (q, op) => { const s = W.getComputedStyle(q), r = q.getBoundingClientRect(), o = op * +s.opacity; if (s.display === 'none' || s.visibility === 'hidden' || o < .05) return; if (s.display === 'contents') { for (const n of q.children) walk(n, o); return; } if (r.width < 1 || r.height < 1) return; if (q.namespaceURI !== 'http://www.w3.org/1999/xhtml') { if (q.localName === 'svg') ops.push({ v: icon(W, q), o }); return; }
      const sz = s.backgroundSize.split(/,\s*/), im = s.backgroundImage.split(/,\s*(?=[a-z-]+-gradient|url|none)/).filter((v, i) => sz[i % sz.length] === 'auto'), f = solid(s.backgroundColor) || solid(im[0]), bc = solid(s.borderTopColor) || solid(im[1]), bw = parseFloat(s.borderTopWidth) || 0, rad = Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.width / 2, r.height / 2) * (/%/.test(s.borderTopLeftRadius) ? 99 : 1); if (f || (bw && bc)) ops.push({ r, f, rad: Math.min(rad, r.width / 2, r.height / 2), bw, bc, o });
      for (const n of q.childNodes) { if (n.nodeType === 1) walk(n, o); else if (n.nodeType === 3 && n.data.trim()) { const g = D.createRange.call(n.ownerDocument); g.selectNodeContents(n); const b = g.getBoundingClientRect(); if (b.width) ops.push({ t: n.data.trim(), b, font: `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, c: s.color, o }); } } };
    walk(e, 1);
    for (const o of ops) { if (o.v) { const m = await o.v; if (m) { x.globalAlpha = o.o; try { x.drawImage(m[0], m[1].left, m[1].top, m[1].width, m[1].height); } catch (z) {} } continue; } x.globalAlpha = o.o;
      if (o.t) { x.font = o.font; x.fillStyle = o.c; x.textBaseline = 'middle'; x.fillText(o.t, o.b.left, o.b.top + o.b.height / 2, o.b.width + 1); continue; }
      const { left: l, top: t, width: a, height: b } = o.r, k = o.rad; x.beginPath(); x.moveTo(l + k, t); x.arcTo(l + a, t, l + a, t + b, k); x.arcTo(l + a, t + b, l, t + b, k); x.arcTo(l, t + b, l, t, k); x.arcTo(l, t, l + a, t, k); x.closePath(); if (o.f) { x.fillStyle = o.f; x.fill(); } if (o.bw && o.bc) { x.lineWidth = o.bw; x.strokeStyle = o.bc; x.stroke(); } }
    return c;
  }
  /* 兩張錯開一點取平均，疊幾輪就糊開（Safari 不認得 ctx.filter；一次疊十幾張會因為進位偏粉紅，所以一次只疊兩張）。soft＝往四周糊開 r；zoom＝放大和縮小的疊在一起，圖示往中心拉出殘影 */
  const two = (src, A, B) => { const c = cv(src.width, src.height), x = c.getContext('2d'); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .5; for (const [dx, dy, s] of [A, B]) { const a = src.width * s, b = src.height * s; x.drawImage(src, (src.width - a) / 2 + dx, (src.height - b) / 2 + dy, a, b); } return c; };
  const soft = (c, r) => { for (const m of [.8, .5, .3]) for (let i = 0; i < 4; i++) { const t = .785 * i, x = r * Q * m * Math.cos(t), y = r * Q * m * Math.sin(t); c = two(c, [x, y, 1], [-x, -y, 1]); } return c; }, zoom = (c, k) => { for (const m of [.25, .125, .0625, .03]) c = two(c, [0, 0, 1 + k * m], [0, 0, 1 - k * m]); return c; };
  async function bake(e, W) {
    const o = shots.get(e) || { L: [], W }; if (o.busy) return; o.busy = true; o.dirty = false; try {
      const c = await shot(e, W), R = e.getBoundingClientRect(), k = Math.min(.12, 20 / Math.max(R.width, R.height)), m1 = soft(c, 2.4), m2 = soft(zoom(m1, k), 3.6), im = [m1, m2, soft(m2, 15)], z = W === window ? (e.id === 'nqAI' ? 2147482994 : 19) : 49;
      if (S) { o.dirty = true; return; }
      im.forEach((m, i) => { const g = o.L[i] || (o.L[i] = W.document.createElement('canvas')), c = PAD - CUT[i]; g.width = m.width - c * Q * 2; g.height = m.height - c * Q * 2; g.getContext('2d').drawImage(m, -c * Q, -c * Q); g.dataset.nqGhost = '1'; g.dataset.moGhost = '1'; g.className = 'ntCalm'; g.setAttribute('aria-hidden', 'true'); g.style.cssText = `position:fixed!important;margin:0!important;border:0!important;background:none!important;pointer-events:none!important;transition:none!important;display:none;opacity:0;will-change:scale,opacity;z-index:${z};left:${R.left - CUT[i]}px;top:${R.top - CUT[i]}px;width:${g.width / Q}px;height:${g.height / Q}px`; if (!g.isConnected) W.document.documentElement.append(g); });
      o.w = R.width; o.h = R.height; if (!shots.has(e)) { o.mo = new MutationObserver(() => { o.dirty = true; soon(); }); o.mo.observe(e, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'disabled', 'aria-label', 'data-side'] }); shots.set(e, o); }
    } catch (x) {} finally { o.busy = false; }
  }
  const all = () => [...PILL.flatMap(s => [...D.querySelectorAll(s)]).map(e => [e, window]), ...(up ? [[up.document.getElementById('nav'), up]] : [])];
  /* 手停下來、有空才畫，一次一塊 */
  let sT = 0; function soon(ms = 700) { clearTimeout(sT); sT = setTimeout(() => (window.__ntFluid && window.__ntFluid.calm || (f => setTimeout(f, 300)))(async () => {
    for (const [e, o] of shots) if (!e.isConnected) { o.mo.disconnect(); o.L.forEach(g => g.remove()); shots.delete(e); }
    for (const [e, W] of all()) { if (S) return soon(1500); const o = shots.get(e), r = e.getBoundingClientRect(); if (r.width < 3 || (o && !o.dirty && Math.abs(o.w - r.width) + Math.abs(o.h - r.height) < 1)) continue; await bake(e, W); await new Promise(q => setTimeout(q, 30)); }
  }), ms); }
  const stale = () => { shots.forEach(o => { o.dirty = true; }); soon(); };
  new MutationObserver(stale).observe(D.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-lk'] }); addEventListener('resize', stale); setTimeout(() => soon(0), 2500);

  const joins = new Map();
  let set = [], S = null, g = 0, wcT = 0;
  const pos = t => { const A = S.x - S.g; return S.g + (A + (S.v + S.w * A) * t) * Math.exp(-S.w * t); }, vel = t => { const A = S.x - S.g, B = S.v + S.w * A; return (B - S.w * (A + B * t)) * Math.exp(-S.w * t); };
  const at = () => { if (!S) return [0, 0]; const a = set.find(q => q.a && q.e.isConnected), t = Math.min(((a && a.a.currentTime) || 0), S.T) / 1000; return t * 1000 >= S.T ? [S.g, 0] : [pos(t), vel(t)]; };
  const seen = (e, W) => { const c = W.getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 2 && c.visibility !== 'hidden' && +c.opacity > .5 ? { r, plain: c.scale === 'none' || c.scale === '1' } : null; };

  /* 只在從原樣開始退開時量一次；之後打斷、回來都用同一份 */
  function pick() {
    set = []; let fx = 0, fy = 0; if (up) try { const r = frameElement.getBoundingClientRect(); fx = r.left; fy = r.top; } catch (e) {}
    const add = (e, W, x, y, pill) => { const s = seen(e, W); if (!s) return; const r = s.r, m = Math.max(r.width, r.height); set.push({ e, W, pill, paper: W === window && !e.matches('nav'), dim: W === window && !e.matches('nav') ? DIMP : DIM, plain: s.plain, k: Math.max(.8, Math.min(.93, 1 - 26 / m)), x: r.left + x, y: r.top + y, w: r.width, h: r.height, bs: pill ? [...(e.matches('button') ? [e] : e.querySelectorAll('button'))].map(b => { const q = b.getBoundingClientRect(); return { b, l: q.left + x, t: q.top + y, r: q.right + x, d: q.bottom + y }; }).filter(q => q.r > q.l) : [] }); };
    for (const s of PILL) D.querySelectorAll(s).forEach(e => add(e, window, fx, fy, true)); for (const s of FADE) D.querySelectorAll(s).forEach(e => add(e, window, fx, fy, false));
    if (up) add(up.document.getElementById('nav'), up, 0, 0, true); set.fx = fx; set.fy = fy;
  }
  const wc = v => set.forEach(q => { q.e.style.willChange = v; });
  const run = (e, W, K) => { const a = new W.Animation(new W.KeyframeEffect(e, K, { duration: S.T, fill: 'both' }), e.ownerDocument.timeline); a.play(); return a; };   /* 筆記頁把 animate() 包了好幾層（會放慢），用原生的 */
  function go(to, slow) {
    if (to === g && !(S && S.slow && !slow)) return; const [x, v] = at(); if (to && !S) { if (wcT) wc(''); clearTimeout(wcT); wcT = 0; pick(); wc('scale,opacity'); } if (!set.length) return; g = to;
    const w = 2 * Math.PI / (to ? AWAY : slow ? SLOW : BACK); S = { x, v, g: to, w, T: 0, slow: !!slow }; let t = .2; while (t < 2.2 && (Math.abs(pos(t) - to) > .0015 || Math.abs(vel(t)) > .02)) t += 1 / 60; S.T = Math.round(t * 1000);
    const n = Math.ceil(S.T / 25), P = Array.from({ length: n + 1 }, (_, i) => i === n ? to : Math.max(0, Math.min(1, pos(S.T / 1000 * i / n)))), me = S; let left = 0; D.dispatchEvent(new CustomEvent('ntfocus', { detail: { to, ms: S.T } }));
    for (const q of set) {
      const o = q.pill && shots.get(q.e), G = o && o.L.length === 3 ? o.L : [], size = q.plain && !RM.matches, f = G.length ? MIX : q.pill ? [p => 1 - p * (1 - DIM * .6)] : [p => 1 - p], old = [q.a, ...(q.g || [])];
      if (G.length && !old[0]) G.forEach((g, i) => { g.style.left = q.x - (q.W === window ? set.fx : 0) - CUT[i] + 'px'; g.style.top = q.y - (q.W === window ? set.fy : 0) - CUT[i] + 'px'; g.style.display = 'block'; });
      const K = i => P.map(p => { const k = { opacity: +f[i](p, q.dim).toFixed(4) }; if (size) k.scale = SIZE(i, q.k, p).toFixed(5); return k; });
      try { q.a = run(q.e, q.W, K(0)); q.g = G.map((g, i) => run(g, q.W, K(i + 1))); left++; q.a.finished.then(() => { if (--left || S !== me) return; if (!to) rest(); }, () => {}); } catch (e) { q.a = null; } old.forEach(a => a && a.cancel());
    }
    for (const [e, j] of joins) { const old = j.a; j.a = null; if (e.isConnected) try { j.a = run(e, e.ownerDocument.defaultView, P.map(p => { const k = {}; if (j.opacity) k.opacity = +j.opacity(p).toFixed(4); if (j.scale && !RM.matches) k.scale = j.scale(p).toFixed(5); return k; })); } catch (z) {} old && old.cancel(); }
  }
  /* 回到原樣：最後一格就是原樣，拿掉動畫不會跳。圖層多留 20 秒，馬上再寫就不用重新準備 */
  function rest() { set.forEach(q => { [q.a, ...(q.g || [])].forEach(a => a && a.cancel()); q.a = q.g = null; const o = shots.get(q.e); o && o.L.forEach(g => { g.style.display = 'none'; }); }); joins.forEach(j => { j.a && j.a.cancel(); j.a = null; }); S = null; if ([...shots.values()].some(o => o.dirty)) soon(); const L = set; clearTimeout(wcT); wcT = setTimeout(() => { wcT = 0; L.forEach(q => { q.e.style.willChange = ''; }); }, 20000); }

  let down = 0, dT = 0, bT = 0, last = 0, lift = -1e9, ux = 0, uy = 0, H = [], prev = -1e9, wd = 0;
  let hold = HOLD, auto = -1e9, tap = null;
  const back = ms => { clearTimeout(dT); clearTimeout(bT); if (!ms) return S && go(0); if (g) bT = setTimeout(() => { auto = now(); go(0, true); }, ms); };
  const draws = () => { try { return !/lasso|image|text|hand/.test(window.__hnqUI.get().tool); } catch (e) { return true; } };
  /* 筆落下 70 毫秒後才開始，第一點墨水先出來；只點一下不動作，但連續寫的短筆畫算 */
  function pen(e) { down = e.pointerId + 1; last = now(); if (auto > 0) { hold = last - auto < 4000 ? Math.min(LONG, hold * 1.6) : Math.max(HOLD, hold * .9); auto = -1e9; } clearTimeout(bT); clearTimeout(dT); const f = () => go(1); if (last - prev < 900) dT = setTimeout(f, 16); else dT = setTimeout(f, 70); prev = last; clearInterval(wd); wd = setInterval(() => { if (!g && !down) clearInterval(wd); else if (down && now() - last > 6000) { down = 0; back(0); } }, 2000); }   /* 筆的「抬起」偶爾會被系統吃掉，不能一直停在退開 */
  const inn = (q, x, y, m) => x > q.x - m && x < q.x + q.w + m && y > q.y - m && y < q.y + q.h + m;
  /* 懸著的筆是不是要去按按鈕：已經在按鈕上，或離開剛寫的地方、朝著按鈕過去。在工具列旁邊寫字的小移動不算 */
  function coming(x, y) { const t = now(); H.push([x, y, t]); while (H.length > 2 && t - H[0][2] > 80) H.shift(); if (set.some(q => q.pill && inn(q, x, y, 0))) return true; if (Math.hypot(x - ux, y - uy) < 60) return false; const [a, b, c] = H[0], d = t - c; if (d < 12) return false; const X = x + (x - a) / d * AHEAD, Y = y + (y - b) / d * AHEAD; return set.some(q => q.pill && [.25, .5, .75, 1].some(k => inn(q, x + (X - x) * k, y + (Y - y) * k, 10))); }

  /* 退開時按下去：照原本的位置找是哪一顆鍵 */
  let want = null, eat = 0;
  const hit = (x, y) => { for (const q of set) if (q.pill && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) return { q, b: (q.bs.find(b => x >= b.l && x <= b.r && y >= b.t && y <= b.d) || {}).b }; return null; };
  function listen(W, main) {
    const X = e => e.clientX + (main ? set.fx || 0 : 0), Y = e => e.clientY + (main ? set.fy || 0 : 0), kill = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    W.addEventListener('pointerdown', e => {
      want = null; eat = 0; const finger = e.pointerType === 'touch', big = Math.max(e.width || 0, e.height || 0) > 45, h0 = S && at()[0] > .01 ? hit(X(e), Y(e)) : null, palm = finger && (down || big || (now() - lift < 250 && !(h0 && h0.b && !h0.q.paper)));   /* 手掌會放在紙上（左下、右下），不會放在最上面：上面那兩條筆一離開就能按 */
      if (h0 && !palm) { const h = h0; { back(0); if (h.b && h.b.isConnected && !h.b.disabled) { want = { b: h.b, id: e.pointerId, x: X(e), y: Y(e) }; kill(e); } return; } }
      if (main && !finger && !e.button && e.target.tagName === 'CANVAS' && draws()) return pen(e);
      if (finger && main && e.target.tagName === 'CANVAS') { if (g && !palm) back(hold); tap = !palm && !tap && now() - lift > 600 ? { id: e.pointerId, x: X(e), y: Y(e), t: now() } : null; return; }   /* 手指捲紙、縮放是在找地方繼續寫，不算要用工具；點一下才算 */
      if (!palm) back(0);
    }, true);
    const end = e => { if (tap && tap.id === e.pointerId) { const t = tap; tap = null; if (e.type === 'pointerup' && now() - t.t < 250 && Math.hypot(X(e) - t.x, Y(e) - t.y) < 10) back(0); } if (want && want.id === e.pointerId) { const w = want; want = null; kill(e); eat = now(); if (e.type === 'pointerup' && Math.hypot(X(e) - w.x, Y(e) - w.y) < 24) { window.__ntTap = w.b; try { w.b.click(); } finally { window.__ntTap = null; } } return; } if (down === e.pointerId + 1) { down = 0; last = lift = now(); ux = X(e); uy = Y(e); H = []; clearTimeout(dT); back(hold); } };
    W.addEventListener('pointerup', end, true); W.addEventListener('pointercancel', end, true);
    W.addEventListener('click', e => { if (e.isTrusted && now() - eat < 400) { eat = 0; kill(e); } }, true);
    W.addEventListener('blur', () => { if (!D.hasFocus() && !down) back(0); });
  }
  listen(window, true); if (up) listen(up, false);
  /* 懸在紙上的筆：手還在 */
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; if (e.buttons) { last = now(); return; } if (!g) return; if (down === e.pointerId + 1) down = 0; if (coming(e.clientX + set.fx, e.clientY + set.fy)) return back(0); if (e.pointerType === 'pen') { last = now(); back(hold); } }, { capture: true, passive: true });
  D.documentElement.addEventListener('pointerleave', e => { if (e.pointerType === 'pen' && !down) back(hold); });
  D.addEventListener('visibilitychange', () => { if (D.hidden) { down = 0; back(0); } });
  addEventListener('resize', () => { down = 0; back(0); });
  window.__ntFocus = { shots, p: () => at()[0], away: () => !!g, set: () => set, back: () => back(0), hold: () => hold, join: (e, o) => { const q = joins.get(e); q && q.a && q.a.cancel(); joins.set(e, { ...o, a: null }); return () => { const j = joins.get(e); j && j.a && j.a.cancel(); joins.delete(e); }; } };
})();
