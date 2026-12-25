/* 流體變形（12/25 Richard：按叉叉只是直接縮小，要像水一樣流動、變形，而且每個東西要有關聯）
   根因：筆記頁把所有面板的進出都改成「朝手指點的地方縮放到 2%」。按叉叉時手指在叉叉上，面板就往叉叉縮，
   跟原本打開它的那顆鍵沒有關係；形狀也從頭到尾是同一個長方形，看起來就只是縮小。
   做法：記住面板是哪顆鍵打開的，收起時流回那顆鍵。面板切成一疊薄片，靠近鍵的先走、遠的晚一點跟上，中間自然變細，像水被吸進去；
   打開是同一條路倒著走。水的形狀畫在一張和面板差不多大的小畫布上（一個色塊），面板本身只換透明度和裁切，不重新排版。
   只在進出那 0.3 秒跑，跑完畫布就清掉、不佔顯示記憶體；沒有常駐的計時器。
   用法：__ntFluid.open(面板, {src: 鍵})、__ntFluid.close(面板, {src: 鍵}) 回傳 {finished, effect}（跟 animate() 一樣用）；找不到來源鍵或開了「減少動態效果」回傳 null，照舊的走。 */
(() => {
  const RM = matchMedia('(prefers-reduced-motion:reduce)'), D = document;
  const IN = 320, OUT = 360, LAG = .8, N = 24, SHOW = .82;   /* 毫秒、毫秒、遠近兩端差多少、切幾片、開到幾成時內容出現 */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t);
  const from = new WeakMap(), live = new Map(); let last = null;
  /* 筆記頁把 animate() 包了好幾層（放慢、把淡入改成縮放），這裡直接用原生的 */
  const play = (e, k, o) => { try { const a = new Animation(new KeyframeEffect(e, k, o), D.timeline); a.play(); return a; } catch (x) { return null; } };
  addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button,[role=button]'); if (b) last = { b, t: performance.now() }; }, { capture: true, passive: true });

  const shown = b => { if (!b || !b.isConnected) return null; const r = b.getBoundingClientRect(); return r.width > 8 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight ? r : null; };
  function source(el, given) {
    if (given) return shown(given) ? given : null; const old = from.get(el); if (shown(old)) return old;
    const nm = el.getAttribute('aria-label'), nav = nm && [...D.querySelectorAll('nav button')].find(b => b.getAttribute('aria-label') === nm); if (shown(nav)) return nav;   /* 工具的設定面板和工具鍵同名 */
    return last && performance.now() - last.t < 900 && !el.contains(last.b) && shown(last.b) ? last.b : null;
  }
  /* ---------- 顏色：照面板的底色（漸層就照它的每一段），圓形的來源鍵再混一點鍵的顏色 ---------- */
  const COL = /rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)/g;
  function paint(e) { const c = getComputedStyle(e), g = c.backgroundImage.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/g), s = g && g.at(-1).match(COL); if (s && s.length > 1) return s; const b = c.backgroundColor; return /rgba?\(.*, 0\)|transparent/.test(b) ? null : [b, b]; }
  const edge = e => { const m = getComputedStyle(e).boxShadow.match(/(rgba?\([^)]*\)) 0px 0px 0px (0\.\d+|1|1\.5)px(?! inset)/); return m && m[1]; };

  /* ---------- 畫布：最多兩張，輪流用 ---------- */
  const pool = [];
  function canvas(host, z) { let c = pool.find(x => !x.on); if (!c) { c = D.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.dataset.nqGhost = '1'; c.className = 'ntFluid'; pool.push(c); } c.on = 1; c.style.cssText = `position:fixed;left:0;top:0;margin:0;pointer-events:none;z-index:${z};contain:strict`; if (c.parentNode !== host) host.append(c); return c; }
  const drop = c => { c.on = 0; c.width = c.height = 0; c.style.display = 'none'; };

  /* ---------- 形狀：k＝1 是整塊面板，0 是縮在鍵裡的一滴 ---------- */
  function outline(k, P, S) {
    const L = [], R = [], v = S.v, sg = S.sg, q = mix(P.rad, Math.min(P.half, P.len / 2), soft(clamp((1 - k) * 1.5, 0, 1)));   /* 越往裡收角越圓，尾巴才像水滴 */
    for (let i = 0; i <= N; i++) {
      const s = .5 - .5 * Math.cos(Math.PI * i / N), a = clamp(k * (1 + LAG) - LAG * (1 - s), 0, 1), e = soft(a), w = Math.pow(a, 2.3), d = Math.min(s, 1 - s) * P.len;
      const full = d < q ? P.half - q + Math.sqrt(Math.max(0, q * q - (q - d) * (q - d))) : P.half, ball = S.r * Math.sqrt(Math.max(0, 1 - (2 * s - 1) * (2 * s - 1)));
      const u = mix(S.u + sg * (2 * s - 1) * S.r, P.near + sg * s * P.len, e), c = mix(S.c, P.mid, soft(Math.min(1, a * 1.25))) + Math.sin(s * 7 + k * 8) * 22 * a * (1 - a), h = mix(ball, full, w);
      L.push(v ? [c - h, u] : [u, c - h]); R.push(v ? [c + h, u] : [u, c + h]);
    }
    return L.concat(R.reverse());
  }
  function geo(el, sr) {
    const r = el.getBoundingClientRect(), bx = sr.left + sr.width / 2, by = sr.top + sr.height / 2, gx = Math.max(r.left - bx, bx - r.right, 0), gy = Math.max(r.top - by, by - r.bottom, 0), v = gy >= gx;
    const sg = v ? (by <= r.top + r.height / 2 ? 1 : -1) : (bx <= r.left + r.width / 2 ? 1 : -1), rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
    return { r, S: { v, sg, u: v ? by : bx, c: v ? bx : by, r: Math.min(sr.width, sr.height, 44) * .36 }, P: { near: v ? (sg > 0 ? r.top : r.bottom) : (sg > 0 ? r.left : r.right), len: v ? r.height : r.width, mid: v ? r.left + r.width / 2 : r.top + r.height / 2, half: (v ? r.width : r.height) / 2, rad } };
  }

  const set = (e, k, v) => v == null ? e.style.removeProperty(k) : e.style.setProperty(k, v, 'important');
  const KEEP = ['opacity', 'clip-path', 'will-change', 'transition', 'scale', 'visibility', 'pointer-events'];
  function tidy(J, gone) { const { el, body } = J; ['opacity', 'will-change', 'scale', 'visibility', 'pointer-events'].forEach(k => set(el, k, null)); set(body, 'clip-path', null); if (gone && !J.stay) { set(el, 'visibility', 'hidden'); } else if (J.stay) void el.offsetWidth; set(el, 'transition', null); drop(J.c); live.delete(el); }

  function start(el, out, o) {
    if (RM.matches || !el || !el.isConnected || el.dataset.nqGhost || /toast|_tip_/i.test(el.id + ' ' + el.className)) return null;   /* 提示訊息不是從鍵裡出來的 */ const body = o.body || el, was = live.get(el);
    if (was) { if (was.out === out) return was.api; was.out = out; was.v0 = was.k; was.t = 0; was.fresh(); return was.api; }   /* 半路反悔：從現在的形狀接著走 */
    const src = source(el, o.src), sr = shown(src); if (!sr) return null; const cs0 = getComputedStyle(el); if (cs0.display === 'none' || (!o.stay && cs0.visibility === 'hidden') || !/fixed|absolute/.test(cs0.position)) return null;
    const w0 = body.offsetWidth, h0 = body.offsetHeight; if (w0 < 90 || h0 < 40 || w0 * h0 > innerWidth * innerHeight * .62) return null;
    const cols = paint(body); if (!cols) return null; from.set(el, src);
    if (!out) { el.getAnimations().forEach(q => q.cancel()); if (!o.stay) set(el, 'animation', 'none'); }   /* 舊的進場動畫（縮放）停掉，不然量到的是縮小時的位置 */
    const z = o.z ?? (parseInt(getComputedStyle(el).zIndex) || 1) - 1, c = canvas(o.host || el.parentElement, z), line = edge(body), round = getComputedStyle(src).borderRadius === '50%' && paint(src), tint = round && round[Math.min(1, round.length - 1)], x = c.getContext('2d');
    const J = { el, body, out, c, k: out ? 1 : 0, v0: out ? 1 : 0, t: 0, stay: o.stay }; live.set(el, J);
    let ok, G = geo(body, sr), box = null, prev = 0, hit = 0;
    J.fresh = () => { const p = new Promise(q => { ok = q; }); J.api = { finished: p, effect: { getComputedTiming: () => ({ endTime: J.out ? OUT * 2 : IN }) } }; hit = 0; set(el, 'pointer-events', J.out ? 'none' : null); }; J.fresh();
    set(el, 'transition', 'none'); set(el, 'will-change', 'opacity'); if (!out) set(el, 'opacity', '0'); if (o.stay) { set(el, 'scale', '1'); set(el, 'visibility', 'visible'); }
    const size = () => { const { r } = G, p = 26, l = Math.floor(Math.min(r.left, sr.left) - p), t = Math.floor(Math.min(r.top, sr.top) - p), w = Math.ceil(Math.max(r.right, sr.right) + p - l), h = Math.ceil(Math.max(r.bottom, sr.bottom) + p - t); if (box && box.l === l && box.t === t && box.w === w && box.h === h) return; const q = Math.min(devicePixelRatio || 1, 1.5); box = { l, t, w, h, q }; c.width = w * q; c.height = h * q; c.style.width = w + 'px'; c.style.height = h + 'px'; c.style.transform = `translate(${l}px,${t}px)`; };
    const draw = k => {
      const p = outline(k, G.P, G.S), { r } = G; x.setTransform(box.q, 0, 0, box.q, -box.l * box.q, -box.t * box.q); x.clearRect(box.l, box.t, box.w, box.h);
      x.beginPath(); const n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let a = m(p[n - 1], p[0]); x.moveTo(a[0], a[1]); for (let i = 0; i < n; i++) { const b = m(p[i], p[(i + 1) % n]); x.quadraticCurveTo(p[i][0], p[i][1], b[0], b[1]); } x.closePath();
      x.lineJoin = 'round'; x.strokeStyle = 'rgba(60,44,16,.035)'; for (const w of [26, 16, 8]) { x.lineWidth = w; x.stroke(); }   /* 疊三圈淡色當影子，比即時模糊便宜很多 */
      const g = x.createLinearGradient(0, r.top, 0, r.bottom); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); x.fillStyle = g; x.fill();
      if (tint && k < .6) { x.globalAlpha = soft(1 - k / .6) * .9; x.fillStyle = tint; x.fill(); x.globalAlpha = 1; } if (line) { x.strokeStyle = line; x.lineWidth = 1; x.stroke(); }
      const op = clamp((k - SHOW) / (1 - SHOW), 0, 1); set(el, 'opacity', String(op)); set(body, 'clip-path', op > 0 && k < 1 ? 'polygon(' + p.map(q => `${(q[0] - r.left).toFixed(1)}px ${(q[1] - r.top).toFixed(1)}px`).join() + ')' : null);
    };
    const land = () => { const s = src, g = s.querySelector('svg') || s; if (window.__ntBump) return window.__ntBump(s); play(g, [{ scale: '1 1' }, { scale: '1.2 .84', offset: .28 }, { scale: '.93 1.08', offset: .58 }, { scale: '1 1' }], { duration: 440, easing: 'ease-out' }); };
    const end = () => { const done = ok; tidy(J, J.out);
      if (!J.out) { const v = G.S.v, f = (a, b) => ({ scale: v ? `${b} ${a}` : `${a} ${b}` }); play(body, [f(1, 1), { ...f(1.016, .994), offset: .3 }, { ...f(.996, 1.002), offset: .65 }, f(1, 1)], { duration: 380, easing: 'ease-in-out' }); }
      done(); };
    const step = now => {
      if (live.get(el) !== J) return; if (!el.isConnected) { tidy(J); ok(); return; }
      J.t += prev ? clamp(now - prev, 0, 34) : 0; prev = now;   /* 剛打開那一格常常很長：慢的格子不跳過，照順序走完 */
      const p = clamp(J.t / ((J.out ? OUT : IN) * Math.max(.35, Math.abs(J.v0 - (J.out ? 0 : 1)))), 0, 1); J.k = J.out ? J.v0 * (1 - .55 * Math.pow(p, 1.15) - .45 * soft(p)) : mix(J.v0, 1, 1 - Math.pow(1 - p, 2.2));
      if (!J.out && J.t < 90) G = geo(body, sr);
      size(); draw(J.k); if (J.out && J.k < .2 && !hit) { hit = 1; land(); }
      if (p >= 1) end(); else requestAnimationFrame(step);
    };
    size(); draw(J.k); requestAnimationFrame(step); return J.api;
  }
  window.__ntFluid = { open: (el, o = {}) => start(el, false, o), close: (el, o = {}) => start(el, true, o), has: el => live.has(el) || from.has(el), busy: el => live.has(el), stop: el => { const J = live.get(el); J && tidy(J); } };
})();
