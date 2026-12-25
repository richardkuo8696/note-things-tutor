/* 流體變形（12/25 Richard：按叉叉只是直接縮小，要像水一樣流動、變形，而且每個東西要有關聯）
   根因：筆記頁把所有面板的進出都改成「朝手指點的地方縮放到 2%」。按叉叉時手指在叉叉上，面板就往叉叉縮，
   跟原本打開它的那顆鍵沒有關係；形狀也從頭到尾是同一個長方形，看起來就只是縮小。
   做法：記住面板是哪顆鍵打開的，收起時流回那顆鍵。面板切成一疊薄片，靠近鍵的先走、遠的晚一點跟上，中間自然變細，像水被吸進去；
   打開是同一條路倒著走。水的形狀畫在一張和面板差不多大的小畫布上（一個色塊），面板本身只換透明度和裁切，不重新排版。
   影子和外框也跟著同一個形狀走（12/25 Richard：外框和陰影突然跳過去）：以前路上只畫一圈淡影，到最後一格才換成面板真正的大影子。
   現在讀面板自己的 box-shadow，每一格照水的形狀畫在一張四到六分之一大小的畫布上再放大（影子本來就是糊的，看不出差別，也不必讓整塊面板即時模糊），
   一滴水時影子又小又貼，長大才慢慢散開，最後一格和面板真正的影子一樣。
   收回要像展開倒過來（12/25 Richard：縮回去不連貫，像硬疊一塊東西上去）。根因：內容在前 60 毫秒就淡光，剩下的路只有一塊全白的色塊蓋在已經變亮的頁面上；到了鍵上又是整塊蓋住字再突然不見。
   現在內容跟著水的形狀一起被帶走、一起變小，邊走邊淡；快到鍵的時候水自己淡進鍵裡；背景的霧和形狀同時走完。展開、收回走同一條路。
   只在進出那 0.3 秒跑，跑完畫布就清掉、不佔顯示記憶體；沒有常駐的計時器。
   用法：__ntFluid.open(面板, {src: 鍵})、__ntFluid.close(面板, {src: 鍵}) 回傳 {finished, effect}（跟 animate() 一樣用）；找不到來源鍵或開了「減少動態效果」回傳 null，照舊的走。 */
(() => {
  const RM = matchMedia('(prefers-reduced-motion:reduce)'), D = document;
  const LAG = .5, N = 24, SHOW = [.3, .8];   /* 遠近兩端差多少、切幾片、內容從幾成開始看得見到完全清楚 */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t);
  /* 時間和速度（12/25 Richard：還是卡卡的，不要移動那麼快）。根因不是掉格：以前展開 320 毫秒、一起步就最快，遠端那頭 0.1 秒就衝完全程，
     600 px 的路第一格跳 63 px、最快一格跳 155 px，60 幀再穩看起來也是一格一格跳。現在照距離給 440～600 毫秒，頭尾都是慢慢起步、慢慢停，最快一格約 45 px；展開、收回同一條曲線。 */
  const pace = p => .62 * p + .38 * soft(p), span = G => clamp(400 + .32 * Math.hypot(G.P.near + G.S.sg * G.P.len - G.S.u, G.P.mid - G.S.c), 440, 600);
  const from = new WeakMap(), live = new Map(); let last = null;
  /* 筆記頁把 animate() 包了好幾層（放慢、把淡入改成縮放），這裡直接用原生的 */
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
  /* ---------- 顏色：照面板的底色（漸層就照它的每一段），圓形的來源鍵再混一點鍵的顏色 ---------- */
  const COL = /rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)/g;
  function paint(e) { const c = getComputedStyle(e), g = c.backgroundImage.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/g), s = g && g.at(-1).match(COL); if (s && s.length > 1) return s; const b = c.backgroundColor; return /rgba?\(.*, 0\)|transparent/.test(b) ? null : [b, b]; }
  const edge = c => { const m = c.boxShadow.match(/(rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)) 0px 0px 0px (0\.\d+|1|1\.5)px(?! inset)/); return m ? m[1] : parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== 'none' ? c.borderTopColor : null; };
  const shades = c => c.boxShadow.split(/,(?![^(]*\))/).map(t => { const q = t.match(COL), n = t.replace(COL, '').match(/-?[\d.]+px/g); return q && n && !/inset/.test(t) ? { c: q[0], x: parseFloat(n[0]), y: parseFloat(n[1]), b: parseFloat(n[2] || 0), s: parseFloat(n[3] || 0) } : null; }).filter(q => q && (q.b > 1 || Math.abs(q.y) > 1) && q.b < 200 && q.s < 60);

  /* ---------- 畫布：一塊面板用兩張（影子在下、水在上），最多兩組，輪流用 ---------- */
  const pool = [], FAR = 4000;   /* 影子畫在外面多遠，只留影子 */
  const cv = n => { const c = D.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.dataset.nqGhost = '1'; c.className = n; return c; };
  function canvas(host, z) { let c = pool.find(x => !x.on); if (!c) { c = cv('ntFluid'); c.sh = cv('ntFluidS'); c.tmp = D.createElement('canvas'); pool.push(c); } c.on = 1; for (const e of [c.sh, c]) { e.style.cssText = `position:fixed;left:0;top:0;margin:0;transform-origin:0 0;pointer-events:none;z-index:${z};contain:strict`; if (e.parentNode !== host) host.append(e); } return c; }
  const drop = c => { c.on = 0; for (const e of [c, c.sh, c.tmp]) { e.width = e.height = 0; e.style.display = 'none'; e.style.opacity = ''; } };

  /* ---------- 形狀：k＝1 是整塊面板，0 是縮在鍵裡的一滴 ---------- */
  function outline(k, P, S) {
    const L = [], R = [], v = S.v, sg = S.sg;
    for (let i = 0; i <= N; i++) {
      const s = .5 - .5 * Math.cos(Math.PI * i / N), a = clamp(k * (1 + LAG) - LAG * (1 - s), 0, 1), e = soft(a), w = Math.pow(soft(a), 1.35), neck = S.r * (1 - .5 * Math.sin(Math.PI * Math.min(1, k * 1.4)));   /* 還沒流到的那一段：中途細一點，不會細成一根線 */
      const u = mix(S.u + sg * (2 * s - 1) * S.r, P.near + sg * s * P.len, e), c = mix(S.c, P.mid, soft(Math.min(1, a * 1.25))) + Math.sin(s * 7 + k * 8) * 22 * a * (1 - a), h = mix(neck, P.half, w);
      L.push(v ? [c - h, u] : [u, c - h]); R.push(v ? [c + h, u] : [u, c + h]);
    }
    return cap(L, R, v ? 1 : 0, mix(P.rad, Math.max(P.rad, Math.min(P.half, P.len / 2)), soft(clamp((1 - k) * 1.35, 0, 1))), S.r), L.concat(R.reverse());
  }
  /* 兩頭收圓：照當下真正的長度算。只照最後的長度算，剛流出來那幾格會是切平的 */
  function cap(L, R, a, rad, r) {
    const b = 1 - a, H = L.map((p, i) => (R[i][b] - p[b]) / 2), u0 = L[0][a], u1 = L[N][a], half = Math.abs(u1 - u0) / 2, q0 = Math.min(rad, half, Math.max(H[2], r * .5)), q1 = Math.min(rad, half, Math.max(H[N - 2], r * .5));
    for (let i = 0; i <= N; i++) { const d0 = Math.abs(L[i][a] - u0), d1 = Math.abs(u1 - L[i][a]), q = d0 < d1 ? q0 : q1, d = Math.min(d0, d1); if (d >= q || q < 1) continue; const t = Math.sqrt(q * q - (q - d) * (q - d)), h = Math.min(H[i], Math.max(t * H[i] / q, H[i] - q + t)), m = (L[i][b] + R[i][b]) / 2; L[i][b] = m - h; R[i][b] = m + h; }
  }
  function geo(el, sr) {
    const r = el.getBoundingClientRect(), bx = sr.left + sr.width / 2, by = sr.top + sr.height / 2, gx = Math.max(r.left - bx, bx - r.right, 0), gy = Math.max(r.top - by, by - r.bottom, 0), v = gy >= gx;
    const sg = v ? (by <= r.top + r.height / 2 ? 1 : -1) : (bx <= r.left + r.width / 2 ? 1 : -1), rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
    return { r, S: { v, sg, u: v ? by : bx, c: v ? bx : by, r: Math.min(sr.width, sr.height, 44) * .36 }, P: { near: v ? (sg > 0 ? r.top : r.bottom) : (sg > 0 ? r.left : r.right), len: v ? r.height : r.width, mid: v ? r.left + r.width / 2 : r.top + r.height / 2, half: (v ? r.width : r.height) / 2, rad } };
  }

  const set = (e, k, v) => v == null ? e.style.removeProperty(k) : e.style.setProperty(k, v, 'important');
  const POSE = ['scale', 'translate', 'transform'], pose = new WeakMap();   /* 打開時的位置和大小：收的時候 class 已經拿掉，樣式會先縮回去，要照打開的樣子收 */
  function tidy(J, gone) { const { el, body } = J; ['opacity', 'will-change', ...POSE, 'visibility', 'pointer-events'].forEach(k => set(el, k, null)); J.loose(1); set(body, 'clip-path', null); if (gone && !J.stay) { set(el, 'visibility', 'hidden'); } else if (J.stay) void el.offsetWidth; set(el, 'transition', null); drop(J.c); live.delete(el); }

  function start(el, out, o) {
    if (RM.matches || !el || !el.isConnected || el.dataset.nqGhost || /toast|_tip_/i.test(el.id + ' ' + el.className)) return null;   /* 提示訊息不是從鍵裡出來的 */ const body = o.body || el, was = live.get(el);
    if (was) { if (was.out === out) return was.api; was.out = out; was.v0 = was.k; was.t = 0; was.fresh(); return was.api; }   /* 半路反悔：從現在的形狀接著走 */
    const src = source(el, o.src), sr = shown(src); if (!sr) return null; const cs0 = getComputedStyle(el); if (cs0.display === 'none' || (!o.stay && cs0.visibility === 'hidden') || cs0.display === 'inline') return null;
    const up = getComputedStyle(el.parentElement), box0 = up.zIndex !== 'auto' && up.position !== 'static'; if (!/fixed|absolute/.test(cs0.position) && !box0) return null;   /* 放在遮罩裡置中的視窗也可以，水畫在它和遮罩中間 */
    if (out && pose.has(el)) { set(el, 'transition', 'none'); POSE.forEach((k, i) => set(el, k, pose.get(el)[i])); }
    const w0 = body.offsetWidth, h0 = body.offsetHeight; if (w0 < 90 || h0 < 40 || w0 * h0 > innerWidth * innerHeight * .62) return null;
    const cols = paint(body); if (!cols) return null; from.set(el, src);
    if (!out) { el.getAnimations().forEach(q => q.cancel()); if (!o.stay) set(el, 'animation', 'none'); }   /* 舊的進場動畫（縮放）停掉，不然量到的是縮小時的位置 */
    const z = o.z ?? (box0 && (cs0.zIndex === 'auto' || cs0.position === 'static') ? -1 : (parseInt(cs0.zIndex) || 1) - 1), csb = getComputedStyle(body), shs = shades(csb), thin = cols.some(q => { const m = q.match(/[,/] ?([\d.]+)\)$/); return m && /rgba|\//.test(q) && +m[1] < .97; }), c = canvas(o.host || el.parentElement, z), line = edge(csb), round = getComputedStyle(src).borderRadius === '50%' && paint(src), tint = round && round[Math.min(1, round.length - 1)], x = c.getContext('2d');
    const calm = () => o.stay || el.getAnimations().forEach(q => q.cancel());   /* 開的路上別的程式又補一段進場縮放：停掉，不然記下來的是縮放到一半的大小，收的第一格會跳 */
    const J = { el, body, out, c, k: out ? 1 : 0, v0: out ? 1 : 0, t: 0, stay: o.stay }; live.set(el, J);
    /* 內容跟著形狀：把面板整塊對到水當下的外框（只動 transform，不重新排版）。home0＝沒有任何位移縮放時的左上角 */
    const org = body.style.transformOrigin; let home0 = null;
    const seat = () => { set(body, 'transform-origin', '0 0'); POSE.forEach(k => set(body, k, 'none')); const q = body.getBoundingClientRect(); home0 = { x: q.left, y: q.top, w: q.width || 1, h: q.height || 1 }; };
    const free = J.loose = all => { set(body, 'transform-origin', null); set(body, 'box-shadow', null); if (org) body.style.transformOrigin = org; POSE.forEach((k, i) => set(body, k, !all && J.out && body === el && pose.has(el) ? pose.get(el)[i] : null)); if (!all && o.stay && body === el) set(el, 'scale', '1'); };
    const lay = () => [body.offsetLeft, body.offsetTop, body.offsetWidth, body.offsetHeight, el.offsetLeft, el.offsetTop].join(); let was0 = '';
    let ok, G = geo(body, sr), box = null, prev = 0, hit = 0;
    J.fresh = () => { const p = new Promise(q => { ok = q; }); J.api = { finished: p, effect: { getComputedTiming: () => ({ endTime: J.out ? 1200 : 600 }) } }; hit = 0; set(el, 'pointer-events', J.out ? 'none' : null); }; J.fresh();
    set(el, 'transition', 'none'); set(el, 'will-change', 'opacity, transform'); if (!out) set(el, 'opacity', '0'); if (o.stay) { set(el, 'scale', '1'); set(el, 'visibility', 'visible'); }
    if (!out) live.forEach(q => { if (q.out && q !== J && q.c.parentNode === c.parentNode) for (const e of [q.c, q.c.sh]) e.style.zIndex = Math.min(z - 1, +e.style.zIndex || 0); });   /* 選單正在流回去、視窗正在開：收的那個走在下面，不蓋到新的 */
    const SS = w0 * h0 > 2e5 ? 6 : 4, pd = Math.min(150, 12 + Math.max(0, ...shs.map(q => q.b + Math.max(0, q.s) + Math.max(Math.abs(q.x), Math.abs(q.y))))), y = c.sh.getContext('2d'), tmp = c.tmp, t2 = tmp.getContext('2d');   /* 每組各用各的：選單正在收、視窗正在開，兩個同時跑時大小不一樣 */
    const size = () => { const { r } = G, l = Math.floor(Math.min(r.left, sr.left) - 4), t = Math.floor(Math.min(r.top, sr.top) - 4), w = Math.ceil(Math.max(r.right, sr.right) + 4 - l), h = Math.ceil(Math.max(r.bottom, sr.bottom) + 4 - t); if (box && box.l === l && box.t === t && box.w === w && box.h === h) return; const q = Math.min(devicePixelRatio || 1, 1.5); box = { l, t, w, h, q };
      const fit = (e, l, t, w, h, q) => { e.width = Math.ceil(w * q); e.height = Math.ceil(h * q); e.style.width = e.width / q + 'px'; e.style.height = e.height / q + 'px'; e.style.transform = `translate(${l}px,${t}px)`; }; fit(c, l, t, w, h, q); if (shs.length) { fit(c.sh, l - pd, t - pd, w + pd * 2, h + pd * 2, 1 / SS); tmp.width = c.sh.width; tmp.height = c.sh.height; } };
    const shape = p => { const w = new Path2D(), n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let a = m(p[n - 1], p[0]); w.moveTo(a[0], a[1]); for (let i = 0; i < n; i++) { const b = m(p[i], p[(i + 1) % n]); w.quadraticCurveTo(p[i][0], p[i][1], b[0], b[1]); } w.closePath(); return w; };
    /* 影子：同一個形狀，照面板自己的每一層影子畫；外擴是負的就先把形狀削小 */
    const stamp = (g, w, grow) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, tmp.width, tmp.height); g.setTransform(1 / SS, 0, 0, 1 / SS, (pd - box.l) / SS, (pd - box.t) / SS); g.globalCompositeOperation = 'source-over'; g.fillStyle = g.strokeStyle = '#000'; g.lineJoin = 'round'; g.fill(w); if (grow) { g.lineWidth = Math.abs(grow) * 2; if (grow < 0) g.globalCompositeOperation = 'destination-out'; g.stroke(w); } };
    const shade = (w, k) => { if (!shs.length) return; const f = mix(.28, 1, k), M = c.sh.width; y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = 'source-over'; y.shadowColor = 'transparent'; y.clearRect(0, 0, M, c.sh.height);
      for (const q of shs) { stamp(t2, w, q.s * f); y.shadowColor = q.c; y.shadowBlur = q.b * f / SS; y.shadowOffsetX = q.x * f / SS + FAR; y.shadowOffsetY = q.y * f / SS; y.drawImage(tmp, -FAR, 0); }
      if (thin) { stamp(t2, w, -SS); y.shadowColor = 'transparent'; y.globalCompositeOperation = 'destination-out'; y.drawImage(tmp, 0, 0); } };   /* 半透明的面板底下不能透出影子 */
    const draw = k => {
      if (k >= 1) { free(); x.clearRect(0, 0, 1e5, 1e5); y.clearRect(0, 0, 1e5, 1e5); set(el, 'opacity', '1'); set(body, 'clip-path', null); return; }   /* 整塊面板：用它自己的影子，兩個疊著會變深 */
      const p = outline(k, G.P, G.S); const v = G.S.v, a = v ? 1 : 0, M = p.length - 1; let t = 1e9, b = -1e9, m = 0, hw = 0; for (let i = 0; i <= N; i++) { t = Math.min(t, p[i][1]); b = Math.max(b, p[M - i][1]); const h = (p[M - i][1 - a] - p[i][1 - a]) / 2; if (h > hw) hw = h, m = (p[M - i][1 - a] + p[i][1 - a]) / 2; } x.setTransform(box.q, 0, 0, box.q, -box.l * box.q, -box.t * box.q); x.clearRect(box.l, box.t, box.w, box.h);
      const w = shape(p); shade(w, k);
      const g = x.createLinearGradient(0, t, 0, b); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); x.fillStyle = g; x.fill(w);
      if (tint && k < .6) { x.globalAlpha = soft(1 - k / .6) * .9; x.fillStyle = tint; x.fill(w); x.globalAlpha = 1; } if (line) { x.strokeStyle = line; x.lineWidth = 1; x.stroke(w); }
      const op = soft(clamp((k - SHOW[0]) / (SHOW[1] - SHOW[0]), 0, 1)), melt = String(soft(clamp(k / .14, 0, 1))); set(el, 'opacity', String(op)); c.style.opacity = c.sh.style.opacity = melt;
      if (op > 0) { if (!home0) seat(); /* 內容放在水最胖的那一段（離鍵遠的那頭），只會變小不會被拉大 */
        const ln = Math.abs(p[N][a] - p[0][a]), g = Math.min(ln, G.P.len * mix(.55, 1, k)), z0 = p[N][a] - (G.S.sg > 0 ? g : 0), sx = Math.max(.05, v ? hw * 2 / home0.w : g / home0.w), sy = Math.max(.05, v ? g / home0.h : hw * 2 / home0.h), l = v ? m - hw : z0, t = v ? z0 : m - hw;
        set(body, 'box-shadow', 'none'); set(body, 'transform', `matrix(${sx},0,0,${sy},${l - home0.x},${t - home0.y})`); set(body, 'clip-path', 'polygon(' + p.map(q => `${((q[0] - l) / sx).toFixed(1)}px ${((q[1] - t) / sy).toFixed(1)}px`).join() + ')'); } else set(body, 'clip-path', null);
    };
    const land = () => { const s = src, g = s.querySelector('svg') || s; if (window.__ntBump) return window.__ntBump(s); play(g, [{ scale: '1 1' }, { scale: '1.2 .84', offset: .28 }, { scale: '.93 1.08', offset: .58 }, { scale: '1 1' }], { duration: 440, easing: 'ease-out' }); };
    const end = () => { const done = ok, keep = () => { const c = getComputedStyle(el); pose.set(el, POSE.map(k => c[k])); }; if (!J.out && !J.stay) calm(), keep(); tidy(J, J.out); if (!J.out && J.stay) keep();   /* 還關著 transition 的時候記：放開之後量到的是半路上的大小，收的第一格會跳一下 */
      done(); };
    const step = now => {
      if (live.get(el) !== J) return; if (!el.isConnected) { tidy(J); ok(); return; }
      J.t += prev ? clamp(now - prev, 0, 34) : 0; prev = now;   /* 剛打開那一格常常很長：慢的格子不跳過，照順序走完 */
      const p = clamp(J.t / (span(G) * Math.max(.35, Math.abs(J.v0 - (J.out ? 0 : 1)))), 0, 1); J.k = mix(J.v0, J.out ? 0 : 1, pace(p));
      if (!J.out && J.t < 90) { const s = lay(); if (s !== was0) { was0 = s; calm(); free(); G = geo(body, sr); home0 = null; } }   /* 剛打開時別的程式還會補東西進來：大小或位置真的變了才重量，每一格都量會卡 */
      size(); draw(J.k); if (J.out && J.k < .2 && !hit) { hit = 1; land(); }
      if (p >= 1) end(); else requestAnimationFrame(step);
    };
    size(); draw(J.k); requestAnimationFrame(step); return J.api;
  }
  /* 有背景遮罩的視窗（檔案頁的對話框、一鍵講義、使用說明）：視窗流回鍵裡的同時，背景自己淡掉，兩個都走完才清掉內容 */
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
  window.__ntFluid = { bye, open: (el, o = {}) => start(el, false, o), close: (el, o = {}) => start(el, true, o), has: el => live.has(el) || from.has(el), busy: el => live.has(el), stop: el => { const J = live.get(el); J && tidy(J); } };
})();
