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
    const a = [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }]; d.animate(open ? a : a.reverse(), { duration: 220, easing: 'cubic-bezier(.3,.7,.3,1)' }).onfinish = () => d.remove();
  }

  /* ---------- 拿著膠帶時下面那一條：顏色、全部露出來、完成 ---------- */
  let arm = false; const bar = el('div', 'ntTape', [0, 1, 2, 3, 4, 5].map(i => '<button type="button" class="c" data-c="' + i + '" aria-label="' + ['黃', '粉', '藍', '綠', '紫', '橘'][i] + '色"></button>').join('') + '<button type="button" data-a="all"></button><button type="button" class="ok" data-a="ok">完成</button>'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', '膠帶');
  const tapes = () => { const E = ED(); return E ? E.doc.pages.flatMap(p => X().of(p).filter(b => b.kind === 'tape')) : []; };
  bar.draw = () => { if (!X() || !bar.isConnected) return; bar.querySelectorAll('.c').forEach((b, i) => { b.style.setProperty('--c', X().C[i]); b.setAttribute('aria-pressed', i === col('tape')); }); const T = tapes(), a = bar.querySelector('[data-a=all]'); a.hidden = !T.length; a.textContent = T.some(b => !X().open.has(b.nid)) ? '全部露出' : '全部蓋上'; };
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) return color('tape', b.dataset.c); if (b.dataset.a === 'ok') return tape(false); const T = tapes(), o = T.some(t => !X().open.has(t.nid)); T.forEach(t => o ? X().open.add(t.nid) : X().open.delete(t.nid)); X().touch(); bar.draw(); };
  function tape(on = !arm) { if (on === arm) return; if (on) { if (H.classList.contains('nq-laser')) window.__nqLaserSet(false); ED()?.clearSelection(); } arm = on; H.classList.toggle('nt-tape', on); bar.draw(); window.__ntGest?.lit(); clearInterval(tape.t); if (on) { lift(); tape.t = setInterval(lift, 300); } }
  /* AI 對話列開著：色盤往上移，不要疊在輸入框上 */
  const lift = () => { const f = document.querySelector('main [class*="_dock_"] form'), d = f && f.offsetWidth && f.closest('[class*="_dock_"]'); let top = 1e9; if (d) for (const c of d.children) { const r = c.getBoundingClientRect(); if (r.height > 20 && getComputedStyle(c).visibility !== 'hidden') top = Math.min(top, r.top); } const v = top < innerHeight - 20 ? Math.round(innerHeight - top + 10) + 'px' : ''; if (bar.style.bottom !== v) bar.style.bottom = v; };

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
  addEventListener('click', e => { if (arm && e.target.closest && e.target.closest('main > nav[aria-label="工具列"] button[class*="_tool_"],main > nav .pbt')) tape(false); }, true);
  for (const n of [bar, pane]) ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'wheel'].forEach(t => n.addEventListener(t, e => e.stopPropagation(), { passive: true }));

  const css = el('style', 'ntStickCss'); css.textContent = `.ntPeel,#ntTg{position:fixed;z-index:16;pointer-events:none;border-radius:2px}#ntTg{display:none;opacity:.85}#ntTg.on{display:block}
  #ntTape{position:fixed;z-index:2147482990;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));translate:-50% 20px;display:flex;align-items:center;gap:4px;padding:6px 8px;border-radius:26px;opacity:0;visibility:hidden;transition:opacity .18s,translate .28s cubic-bezier(.2,.9,.25,1),visibility 0s .2s;color:var(--lnI,#1c1c1e);background:var(--gdPan,rgba(252,252,253,.98));box-shadow:var(--gdPanS,0 8px 30px rgba(0,0,0,.18));-webkit-backdrop-filter:var(--gdPanB,none);backdrop-filter:var(--gdPanB,none)}
  html.nt-tape #ntTape{opacity:1;visibility:visible;translate:-50% 0;transition-delay:0s}
  html #ntTape button{all:unset;box-sizing:border-box;height:44px;min-width:44px;padding:0 14px;border-radius:22px;display:grid;place-items:center;font:500 15px/1 -apple-system,"Noto Sans TC",system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:scale .15s}html #ntTape button[hidden]{display:none}html #ntTape button:active{scale:.94}html #ntTape button:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
  html #ntTape .c{padding:0}html #ntTape .c::before{content:"";width:24px;height:24px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.14)}html #ntTape .c[aria-pressed=true]::before{box-shadow:0 0 0 2.500px var(--gdPan0,#fff),0 0 0 5px currentColor}html #ntTape .ok{font-weight:600}
  #ntTape{width:max-content;white-space:nowrap}@media(max-width:900px){#ntTape{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}
  html.nt-tape main canvas{cursor:crosshair}
  html #nqZW#nqZW{bottom:calc(16px + env(safe-area-inset-bottom,0px));background:var(--gdPan,rgba(252,252,253,.98));box-shadow:var(--gdPanS,0 8px 30px rgba(0,0,0,.2))!important;color:var(--lnI,#1c1c1e);border-radius:26px!important;transition:transform .34s cubic-bezier(.2,.9,.25,1),opacity .2s,visibility 0s .34s}html #nqZW#nqZW.on{transition-delay:0s}
  #nqZW canvas{left:10px!important;top:10px!important;width:calc(100% - 72px)!important;height:calc(100% - 20px)!important;border-radius:17px}#nqZW .ez{position:absolute;top:10px;bottom:10px;right:62px;width:calc((100% - 72px)*.22);border-radius:0 17px 17px 0;background:rgba(127,127,127,.06);pointer-events:none}
  html #nqZW .zb.zb{width:62px;border:0;gap:2px;align-content:space-evenly;padding:6px 0}html #nqZW#nqZW .zb button{width:44px;height:min(44px,17%);min-height:32px;border-radius:16px;background:none!important;opacity:1}
  #ntZF{position:fixed;z-index:15;display:none;border-radius:4px;box-shadow:0 0 0 1.600px var(--nqA,#0a84ff);background:rgba(var(--nqAr,10,132,255),.05);pointer-events:none;color:var(--nqA,#0a84ff)}#ntZF.on{display:block}#ntZF span{pointer-events:auto;touch-action:none;cursor:move;position:absolute;right:-22px;bottom:-22px;width:44px;height:44px;display:grid;place-items:center}#ntZF svg{box-sizing:border-box;width:30px;height:30px;padding:5px;border-radius:50%;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.28)}
  html.lnN.nt-zoom :is(#nqAI,#lnMoN,main > div.glass.solid:has(> button[aria-label="頁面總覽"])):not(#_#_){opacity:0!important;pointer-events:none!important}`;
  const boot = () => { D.head.append(css); D.body.append(ghost, bar, frame, pane); bar.draw(); }; D.body ? boot() : addEventListener('DOMContentLoaded', boot);
  window.__nqStick = { at, tape, note, shut, paint, color, get armed() { return arm; }, get zoomed() { return !!Z; }, z: () => Z }; window.__nqZoom = zoom;
})();
