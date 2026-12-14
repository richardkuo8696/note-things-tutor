/* Kinema — space3d：3D 場景（一個演員就是一個可以拖曳旋轉的 3D 視窗）
   操作者寫的還是同一種 JSON：{id:'s', type:'space3d', objects:[{type:'surface', fn:'sin(x)*cos(y)'}, …]}
   兩條繪圖路徑，同一份幾何：
     1. 有 Three.js（延遲載入，2D 場景完全不用付出代價）→ WebGL 畫有光影、深度正確的曲面與實體
     2. 沒有 Three.js／WebGL 開不起來／裝置太弱 → 引擎自己投影，用畫家演算法畫（一樣能轉、一樣的配色）
   線條、座標軸、標籤永遠由引擎的 2D 畫筆畫在上面，所以字體、描邊、主題顏色跟其他演員一致。
   載入 Three.js：Kinema.load3d('路徑/three.min.js')；或先設 Kinema.threeUrl，場景裡出現 space3d 時自動載入。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb, RAD = Math.PI / 180, root = typeof window !== 'undefined' ? window : globalThis;
  const v3 = (a, d) => (Array.isArray(a) ? [+a[0] || 0, +a[1] || 0, +a[2] || 0] : d || [0, 0, 0]);
  const fnOf = (src, n) => { try { return K.parseFn(String(src)); } catch (e) { n.scene.warn(e.message); return () => 0; } };

  /* ---------- 延遲載入 Three.js ---------- */
  K.threeUrl = K.threeUrl || null; K.use3d = true; K._players = K._players || new Set();
  let loading = null;
  K.load3d = function (url) {
    if (root.THREE) return Promise.resolve(root.THREE);
    url = url || K.threeUrl; if (!url || typeof document === 'undefined') return Promise.reject(new Error('沒有設定 Three.js 的位置（Kinema.threeUrl）'));
    if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = url; s.async = true; s.onload = () => { try { const T3 = root.THREE, gl = renderer(32, 32); if (gl) { const sc = new T3.Scene(), cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 10), g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.computeVertexNormals(); const m = new T3.MeshPhongMaterial({ transparent: true, opacity: 0.6, side: T3.DoubleSide }); sc.add(new T3.Mesh(g, m)); sc.add(new T3.HemisphereLight(0xffffff, 0x555566, 1)); sc.add(new T3.DirectionalLight(0xffffff, 1)); cam.position.set(0, 0, 5); gl.render(sc, cam); g.dispose(); m.dispose(); } } catch (e) {}      /* 先編譯好著色器，第一個 3D 場景出現時不會頓 */
      K._players.forEach(p => { try { p.cache.key = ''; p.render(true); } catch (e) {} }); res(root.THREE); }; s.onerror = () => { loading = null; rej(new Error('Three.js 載入失敗：' + url)); }; document.head.appendChild(s); });
    return loading;
  };
  /* 共用一個 WebGL 繪圖器（瀏覽器的 WebGL context 數量有限，不能一個演員開一個） */
  let GL = null, glFailed = false;
  function renderer(w, h) {
    const T3 = root.THREE; if (!T3 || !K.use3d || glFailed) return null;
    if (!GL) { try { GL = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); GL.setPixelRatio(1); GL.setClearColor(0x000000, 0); GL.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); glFailed = true; }); } catch (e) { glFailed = true; K.threeError = String(e && e.message || e); return null; } }
    const sz = GL.getSize(new T3.Vector2()); if (sz.x !== w || sz.y !== h) GL.setSize(w, h, false);
    return GL;
  }
  K.status3d = () => ({ three: !!root.THREE, webgl: !!GL && !glFailed, failed: glFailed, error: K.threeError || null });

  /* ---------- 幾何：每種物件回傳 {mesh:{pos, idx}, lines:[[點…]], labels:[{at, text}]}，k 是 0~1 的進度 ---------- */
  function grid(nu, nv, f) {       /* 參數曲面 → 三角網格 */
    const pos = new Float32Array((nu + 1) * (nv + 1) * 3), idx = []; let p = 0;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i / nu, j / nv); pos[p++] = q[0]; pos[p++] = q[1]; pos[p++] = q[2]; }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    return { pos, idx, nu, nv };
  }
  function isoLines(m, every) {    /* 每隔幾格抽一條線當格線 */
    const out = [], P = (i, j) => { const a = (i * (m.nv + 1) + j) * 3; return [m.pos[a], m.pos[a + 1], m.pos[a + 2]]; };
    for (let i = 0; i <= m.nu; i += every) { const l = []; for (let j = 0; j <= m.nv; j++) l.push(P(i, j)); out.push(l); }
    for (let j = 0; j <= m.nv; j += every) { const l = []; for (let i = 0; i <= m.nu; i++) l.push(P(i, j)); out.push(l); }
    return out;
  }
  const RES = { high: 36, mid: 26, low: 16, static: 16 };
  const B = {
    surface(o, k, n, res) {
      const R = n.R3, xr = o.x || [-R, R], yr = o.y || [-R, R], f = o._f || (o._f = fnOf(o.fn || 'x*y/3', n)), m = grid(res, res, (u, v) => { const x = xr[0] + (xr[1] - xr[0]) * u, y = yr[0] + (yr[1] - yr[0]) * v; let z = f({ x, y }); if (!isFinite(z)) z = 0; return [x, y, U.clamp(z * k, -R * 1.5, R * 1.5)]; });
      return { mesh: m, lines: isoLines(m, Math.max(2, Math.round(res / 9))), lineAlpha: 0.55, opacity: o.opacity == null ? 0.62 : +o.opacity };
    },
    revolve(o, k, n, res) {         /* 旋轉體：y=f(x) 繞 x 軸（或 axis:'y' 繞 y 軸）轉 k×360° */
      const r = o.range || [0, 2], f = o._f || (o._f = fnOf(o.fn || 'sqrt(x)', n)), ang = Math.max(0.0001, k) * Math.PI * 2, ay = o.axis === 'y', nu = Math.max(8, Math.round(res * 0.8)), nv = Math.max(10, Math.round(res * Math.max(0.25, k)));
      const m = grid(nu, nv, (u, v) => { const x = r[0] + (r[1] - r[0]) * u, y = f(x) || 0, a = ang * v; return ay ? [x * Math.cos(a), x * Math.sin(a), y] : [x, y * Math.cos(a), y * Math.sin(a)]; });
      const prof = []; for (let i = 0; i <= nu; i++) { const x = r[0] + (r[1] - r[0]) * i / nu, y = f(x) || 0; prof.push(ay ? [x, 0, y] : [x, y, 0]); }
      const lines = [prof]; if (k > 0.02) { const e = []; for (let i = 0; i <= nu; i++) { const a = (i * (nv + 1) + nv) * 3; e.push([m.pos[a], m.pos[a + 1], m.pos[a + 2]]); } lines.push(e); for (const i of [0, nu]) { const l = []; for (let j = 0; j <= nv; j++) { const a = (i * (nv + 1) + j) * 3; l.push([m.pos[a], m.pos[a + 1], m.pos[a + 2]]); } lines.push(l); } }
      return { mesh: k > 0.01 ? m : null, lines, lineAlpha: 0.9, opacity: o.opacity == null ? 0.6 : +o.opacity, strong: 1 };
    },
    plane(o, k, n) {
      const R = (o.size || n.R3) * k, nr = v3(o.normal, [0, 0, 1]), L = Math.hypot(nr[0], nr[1], nr[2]) || 1, nn = nr.map(c => c / L), c = o.at ? v3(o.at) : nn.map(q => q * (+o.d || 0));
      let a = Math.abs(nn[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; const u = cross(nn, a), ul = Math.hypot(u[0], u[1], u[2]); u.forEach((q, i) => { u[i] = q / ul; }); const w = cross(nn, u);
      const m = grid(4, 4, (s, t) => { const x = (s * 2 - 1) * R, y = (t * 2 - 1) * R; return [c[0] + u[0] * x + w[0] * y, c[1] + u[1] * x + w[1] * y, c[2] + u[2] * x + w[2] * y]; });
      return { mesh: m, lines: isoLines(m, 1), lineAlpha: 0.5, opacity: o.opacity == null ? 0.35 : +o.opacity };
    },
    sphere(o, k, n, res) { const c = v3(o.at), r = (o.r == null ? 1 : +o.r) * k, m = grid(res, Math.round(res / 2), (u, v) => { const a = u * 2 * Math.PI, b = (v - 0.5) * Math.PI; return [c[0] + r * Math.cos(b) * Math.cos(a), c[1] + r * Math.cos(b) * Math.sin(a), c[2] + r * Math.sin(b)]; }); return { mesh: m, lines: isoLines(m, Math.max(3, Math.round(res / 6))), lineAlpha: 0.35, opacity: o.opacity == null ? 0.8 : +o.opacity }; },
    torus(o, k, n, res) { const c = v3(o.at), R1 = (o.r == null ? 1.2 : +o.r) * k, r2 = (o.tube == null ? 0.4 : +o.tube) * k, m = grid(res, Math.round(res / 2), (u, v) => { const a = u * 2 * Math.PI, b = v * 2 * Math.PI; return [c[0] + (R1 + r2 * Math.cos(b)) * Math.cos(a), c[1] + (R1 + r2 * Math.cos(b)) * Math.sin(a), c[2] + r2 * Math.sin(b)]; }); return { mesh: m, lines: isoLines(m, Math.max(3, Math.round(res / 6))), lineAlpha: 0.35, opacity: o.opacity == null ? 0.8 : +o.opacity }; },
    cylinder(o, k, n, res) { const c = v3(o.at), r = o.r == null ? 0.8 : +o.r, h = (o.h == null ? 2 : +o.h) * k, r2 = o.type === 'cone' ? 0 : (o.r2 == null ? r : +o.r2), m = grid(res, 2, (u, v) => { const a = u * 2 * Math.PI, rr = r + (r2 - r) * v; return [c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a), c[2] + h * v]; }); const ring = (z, rr) => { const l = []; for (let i = 0; i <= res; i++) { const a = i / res * 2 * Math.PI; l.push([c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a), c[2] + z]); } return l; }; return { mesh: m, lines: [ring(0, r), ring(h, Math.max(0.001, r2)), [[c[0] + r, c[1], c[2]], [c[0] + r2, c[1], c[2] + h]], [[c[0] - r, c[1], c[2]], [c[0] - r2, c[1], c[2] + h]]], lineAlpha: 0.8, opacity: o.opacity == null ? 0.7 : +o.opacity }; },
    box(o, k) { const c = v3(o.at), s = (Array.isArray(o.size) ? o.size : [o.size || 1.5, o.size || 1.5, o.size || 1.5]).map(q => q * k / 2), P = [], idx = [0, 1, 2, 2, 1, 3, 4, 6, 5, 5, 6, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 6, 3, 7, 0, 2, 4, 4, 2, 6, 1, 5, 3, 3, 5, 7]; for (let i = 0; i < 8; i++) P.push([c[0] + (i & 1 ? s[0] : -s[0]), c[1] + (i & 2 ? s[1] : -s[1]), c[2] + (i & 4 ? s[2] : -s[2])]); const pos = new Float32Array(24); P.forEach((p, i) => pos.set(p, i * 3)); const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]; return { mesh: { pos, idx, flat: true }, lines: E.map(e => [P[e[0]], P[e[1]]]), lineAlpha: 0.9, opacity: o.opacity == null ? 0.55 : +o.opacity }; },
    vector(o, k) { const a = v3(o.from), b = v3(o.to, [1, 1, 1]), e = a.map((q, i) => q + (b[i] - q) * k); return { lines: [[a, e]], arrow: k > 0.05 ? [a, e] : null, lineAlpha: 1, lw: 2.6, labels: o.label && k > 0.6 ? [{ at: e, text: o.label }] : [] }; },
    line(o, k) { const a = v3(o.from), b = v3(o.to, [1, 0, 0]); return { lines: [[a, a.map((q, i) => q + (b[i] - q) * k)]], lineAlpha: 1, dash: o.dash ? [5, 5] : null }; },
    point(o, k) { return { dots: k > 0.3 ? [v3(o.at)] : [], labels: o.label && k > 0.6 ? [{ at: v3(o.at), text: o.label }] : [] }; },
    curve(o, k, n, res) { const r = o.range || [0, 6.283], fs = o._fs || (o._fs = U.arr(o.fn || ['cos(t)', 'sin(t)', 't/3']).map(s => fnOf(s, n))), N = res * 5, l = []; for (let i = 0; i <= Math.round(N * k); i++) { const t = r[0] + (r[1] - r[0]) * i / N; l.push([fs[0]({ t, x: t }) || 0, fs[1] ? fs[1]({ t, x: t }) || 0 : 0, fs[2] ? fs[2]({ t, x: t }) || 0 : 0]); } return { lines: l.length > 1 ? [l] : [], lineAlpha: 1, lw: 2.6 }; },
    field(o, k, n) {                /* 向量場：格點上的小箭頭 */
      const R = n.R3 * 0.85, N = Math.max(2, Math.min(5, +o.n || 4)), fs = o._fs || (o._fs = U.arr(o.fn || ['-y', 'x', '0']).map(s => fnOf(s, n))), out = [], arrows = []; let mx = 1e-6; const raw = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let l = 0; l < (o.flat ? 1 : N); l++) { const p = { x: -R + 2 * R * i / (N - 1), y: -R + 2 * R * j / (N - 1), z: o.flat ? 0 : -R + 2 * R * l / (N - 1) }, v = [fs[0](p) || 0, fs[1] ? fs[1](p) || 0 : 0, fs[2] ? fs[2](p) || 0 : 0], m = Math.hypot(v[0], v[1], v[2]); mx = Math.max(mx, m); raw.push([p, v]); }
      const sc = 2 * R / (N - 1) * 0.8 / mx * k; raw.forEach(([p, v]) => { const a = [p.x, p.y, p.z], b = [p.x + v[0] * sc, p.y + v[1] * sc, p.z + v[2] * sc]; out.push([a, b]); if (Math.hypot(v[0], v[1], v[2]) * sc > 0.08) arrows.push([a, b]); });
      return { lines: out, arrows, lineAlpha: 0.9, lw: 1.5, head: 5 };
    }
  };
  B.cone = B.cylinder;
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  K.objects3d = Object.keys(B);

  A('space3d', {
    subject: '3d', space: 'flow', grow: true, fullDirty: false,
    doc: '3D 視窗：可以用手指／滑鼠拖曳旋轉、兩指或滾輪縮放。裡面放 objects。座標 z 朝上。有 Three.js 時畫出光影曲面，沒有時自動改用線框投影。動作：orbit（轉視角）、grow（讓某個物件長出來／旋轉體掃出來）',
    props: {
      objects: "物件陣列，每個 {id, type, color, …}。type：surface {fn:'sin(x)*cos(y)', x:[-3,3], y:[-3,3]}｜revolve {fn:'sqrt(x)', range:[0,4], axis:'x'}（旋轉體）｜plane {normal:[1,1,1], d:0}｜vector {from:[0,0,0], to:[1,2,1], label:'$\\\\vec v$'}｜point {at:[1,1,1], label}｜line {from, to}｜curve {fn:['cos(t)','sin(t)','t/3'], range:[0,12]}｜field {fn:['-y','x','0'], n:4}｜sphere {at, r}｜box {at, size}｜cylinder {at, r, h}｜cone {at, r, h}｜torus {r, tube}。物件加 k:0 表示一開始還沒長出來（之後用 grow）",
      range: '座標範圍（±多少，預設 3）', yaw: '水平視角（度，預設 35）', pitch: '俯視角（度，預設 22）', zoom: '縮放（預設 1）', axes: 'false 不畫座標軸', w: '寬（px，預設自動）', ratio: '高寬比（預設 0.72）', name: '下方名稱'
    },
    state(n) { const s = n.spec, st = { yaw: s.yaw == null ? 35 : +s.yaw, pitch: s.pitch == null ? 22 : +s.pitch, zoom: s.zoom == null ? 1 : +s.zoom }; U.arr(s.objects).forEach((o, i) => { st['k' + i] = o && o.k != null ? +o.k : 1; }); return st; },
    init(n, R) {
      const s = n.spec, S = R.S, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      const ratio = +s.ratio || 0.72; n.w3 = Math.min(maxW, +s.w || Math.max(S * 20, R.H * 0.68 / ratio)); n.h3 = n.w3 * ratio; n.R3 = +s.range || 3; n.S3 = S;
      n.objs = U.arr(s.objects).filter(o => o && typeof o === 'object').map((o, i) => { if (!B[o.type]) n.scene.warn('space3d「' + n.id + '」沒有「' + o.type + '」這種物件（可用：' + K.objects3d.join('、') + '）'); return o; });
      n.tb = s.name ? R.text(String(s.name), { size: S * 0.85 }) : null;
      n.lab = {}; n.axl = ['x', 'y', 'z'].map(c => R.text('$' + c + '$', { size: S * 0.8 }));
      n.bx = [0, 0, n.w3, n.h3 + (n.tb ? n.tb.h + S * 0.3 : 0)]; n.user = n.user || { yaw: 0, pitch: 0, zoom: 1 }; n.geoKey = null;
      if (!root.THREE && K.threeUrl && K.use3d) K.load3d().catch(() => {});
    },
    box: n => n.bx,
    reveal: () => 1.4,
    readState(n) { return { 視角: [Math.round(n.st.yaw + n.user.yaw), Math.round(n.st.pitch + n.user.pitch)], 物件: n.objs.map((o, i) => (o.id || o.type + i) + '（' + o.type + (o.fn ? ' ' + JSON.stringify(o.fn) : '') + '）' + (n.st['k' + i] < 0.02 ? '還沒出現' : n.st['k' + i] < 0.98 ? '出現到 ' + Math.round(n.st['k' + i] * 100) + '%' : '')), 繪圖: root.THREE && GL && !glFailed ? 'Three.js' : '線框備援' }; },
    /* 拖曳旋轉／縮放（Player 會把指標事件轉進來；座標是演員框內的 px） */
    pointer(n, type, x, y, ev) {
      if (type === 'down') { if (x < 0 || y < 0 || x > n.w3 || y > n.h3) return false; n.drag = { x, y, yaw: n.user.yaw, pitch: n.user.pitch }; return true; }
      if (type === 'move' && n.drag) { n.user.yaw = n.drag.yaw - (x - n.drag.x) * 0.5; n.user.pitch = U.clamp(n.drag.pitch + (y - n.drag.y) * 0.4, -89 - n.st.pitch, 89 - n.st.pitch); return true; }
      if (type === 'up') { const d = !!n.drag; n.drag = null; return d; }
      if (type === 'zoom') { if (x < 0 || y < 0 || x > n.w3 || y > n.h3) return false; n.user.zoom = U.clamp(n.user.zoom * ev, 0.4, 4); return true; }
      if (type === 'reset') { n.user = { yaw: 0, pitch: 0, zoom: 1 }; return true; }
      return false;
    },
    dispose(n) { if (n.t3) { n.t3.meshes.forEach(m => { if (m) { m.geometry.dispose(); m.material.dispose(); } }); n.t3 = null; } n.img = null; },
    draw(n, pen) {
      const st = n.st, T = pen.T, Q = pen.Q, ctx = pen.ctx, w = n.w3, h = n.h3, S = n.S3;
      const yaw = (st.yaw + n.user.yaw) * RAD, pit = (st.pitch + n.user.pitch) * RAD, zoom = st.zoom * n.user.zoom, sc = Math.min(w, h) / 2 / (n.R3 * 1.27) * zoom, cx = w / 2, cy = h / 2;
      const d = [Math.cos(pit) * Math.cos(yaw), Math.cos(pit) * Math.sin(yaw), Math.sin(pit)], rt = [-Math.sin(yaw), Math.cos(yaw), 0], up = [-Math.sin(pit) * Math.cos(yaw), -Math.sin(pit) * Math.sin(yaw), Math.cos(pit)];
      const P = p => [cx + (p[0] * rt[0] + p[1] * rt[1]) * sc, cy - (p[0] * up[0] + p[1] * up[1] + p[2] * up[2]) * sc, p[0] * d[0] + p[1] * d[1] + p[2] * d[2]];
      const res = RES[Q.name] || 26, rev = U.clamp(st.p, 0, 1);
      /* 幾何：進度 k 有變才重建 */
      const ks = n.objs.map((o, i) => +(U.clamp(st['k' + i] == null ? 1 : st['k' + i], 0, 1) * K.easeOf('out')(U.clamp(rev * 1.3 - 0.15 * Math.min(i, 2), 0, 1))).toFixed(3));
      if (!n.geo || n.geoRes !== res) { n.geo = []; n.geoK = []; n.geoRes = res; }
      const changed = [];
      n.objs.forEach((o, i) => { if (n.geoK[i] !== ks[i] || !n.geo[i]) { n.geo[i] = B[o.type] && ks[i] > 0.001 ? B[o.type](o, ks[i], n, res) : {}; n.geoK[i] = ks[i]; changed.push(i); } });
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      const colOf = (o, i) => pen.col(o.color || ['blue', 'teal', 'gold', 'purple', 'green', 'red'][i % 6]);
      /* --- 曲面／實體：Three.js 或畫家演算法 --- */
      const hasMesh = n.geo.some(g => g.mesh);
      const dpr = Math.min(pen.dpr || 1, Q.dpr || 1), gl = hasMesh ? renderer(Math.round(w * dpr), Math.round(h * dpr)) : null;
      if (gl) {
        const T3 = root.THREE;
        if (!n.t3) { const scn = new T3.Scene(), cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 500), key = new T3.DirectionalLight(0xffffff, 1.5), amb = new T3.HemisphereLight(0xffffff, 0x555566, 1.25); scn.add(amb); scn.add(key); cam.up.set(0, 0, 1); n.t3 = { scn, cam, key, meshes: [] }; changed.length = 0; n.objs.forEach((o, i) => changed.push(i)); }
        const t3 = n.t3;
        changed.forEach(i => {
          const g = n.geo[i], old = t3.meshes[i]; if (old) { t3.scn.remove(old); old.geometry.dispose(); old.material.dispose(); t3.meshes[i] = null; }
          if (!g || !g.mesh) return;
          const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(g.mesh.pos, 3)); geo.setIndex(g.mesh.idx); geo.computeVertexNormals();
          const mat = new T3.MeshPhongMaterial({ color: new T3.Color(colOf(n.objs[i], i)), transparent: g.opacity < 0.999, opacity: g.opacity, side: T3.DoubleSide, shininess: 55, specular: new T3.Color(0x444444), flatShading: !!g.mesh.flat, depthWrite: g.opacity > 0.75 });
          const m = new T3.Mesh(geo, mat); t3.scn.add(m); t3.meshes[i] = m;
        });
        const key3 = [yaw, pit, zoom, w, h, dpr, ks.join(','), T.bg].join('|');
        if (n.imgKey !== key3 || !n.img) {
          const cam = t3.cam, hw = w / 2 / sc, hh = h / 2 / sc; cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.position.set(d[0] * 60, d[1] * 60, d[2] * 60); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
          t3.key.position.set(d[0] * 2 + rt[0] * 1.5 + up[0] * 2.5, d[1] * 2 + rt[1] * 1.5 + up[1] * 2.5, d[2] * 2 + up[2] * 2.5);
          gl.render(t3.scn, cam);
          if (!n.img) n.img = document.createElement('canvas'); const iw = Math.round(w * dpr), ih = Math.round(h * dpr); if (n.img.width !== iw || n.img.height !== ih) { n.img.width = iw; n.img.height = ih; }
          const ic = n.img.getContext('2d'); ic.clearRect(0, 0, iw, ih); ic.drawImage(gl.domElement, 0, 0); n.imgKey = key3; n.renders = (n.renders | 0) + 1;
        }
        ctx.drawImage(n.img, 0, 0, w, h); n.mode = 'three';
      } else if (hasMesh) {
        /* 備援：三角形由遠到近畫（畫家演算法），用法向量算明暗 */
        const tris = [], L = [d[0] * 0.5 + up[0] * 0.75 + rt[0] * 0.4, d[1] * 0.5 + up[1] * 0.75 + rt[1] * 0.4, d[2] * 0.5 + up[2] * 0.75], Ll = Math.hypot(L[0], L[1], L[2]);
        n.geo.forEach((g, gi) => { if (!g.mesh) return; const pos = g.mesh.pos, idx = g.mesh.idx, pp = []; for (let i = 0; i < pos.length; i += 3) pp.push(P([pos[i], pos[i + 1], pos[i + 2]])); for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2], ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], e1 = [pos[b * 3] - ax, pos[b * 3 + 1] - ay, pos[b * 3 + 2] - az], e2 = [pos[c * 3] - ax, pos[c * 3 + 1] - ay, pos[c * 3 + 2] - az], nr = cross(e1, e2), nl = Math.hypot(nr[0], nr[1], nr[2]) || 1; tris.push({ z: pp[a][2] + pp[b][2] + pp[c][2], a: pp[a], b: pp[b], c: pp[c], sh: Math.abs(nr[0] * L[0] + nr[1] * L[1] + nr[2] * L[2]) / nl / Ll, gi }); } });
        tris.sort((p, q) => p.z - q.z); const a0 = ctx.globalAlpha;
        for (const t of tris) { const g = n.geo[t.gi], col = colOf(n.objs[t.gi], t.gi); ctx.globalAlpha = a0 * g.opacity * 0.9; ctx.fillStyle = K.mix(K.mix(T.bg, col, 0.45), col, 0.25 + 0.75 * t.sh); ctx.beginPath(); ctx.moveTo(t.a[0], t.a[1]); ctx.lineTo(t.b[0], t.b[1]); ctx.lineTo(t.c[0], t.c[1]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6; ctx.stroke(); }
        ctx.globalAlpha = a0; n.mode = 'fallback';
      } else n.mode = 'lines';
      /* --- 座標軸、線、箭頭、點、標籤：一律用引擎的畫筆（跟 2D 演員同一種筆觸） --- */
      const a0 = ctx.globalAlpha, R3 = n.R3;
      const line = (pts, style) => { if (pts.length < 2) return; const q = pts.map(P); pen.part(G.poly(q.map(p => [p[0], p[1]])), style); };
      const axSeg = [], placed = [];
      if (n.spec.axes !== false) { const ax = [[R3 * 1.12, 0, 0], [0, R3 * 1.12, 0], [0, 0, R3 * 1.12]]; ax.forEach((e, i) => { const a = P(e.map(q => -q * 0.9)), b = P(e); axSeg.push([a[0], a[1], b[0], b[1]]); ctx.globalAlpha = a0 * 0.75 * rev; pen.arrow(a[0], a[1], b[0], b[1], { stroke: 'grey', lw: 1.3, head: 6, glow: false }); ctx.globalAlpha = a0 * rev; pen.text(n.axl[i], b[0] + (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1] || 1e-6) * S * 0.6, b[1] + (b[1] - a[1]) / Math.hypot(b[0] - a[0] || 1e-6, b[1] - a[1]) * S * 0.6, { color: 'grey' }); }); }
      n.geo.forEach((g, i) => {
        const o = n.objs[i], col = o.color || ['blue', 'teal', 'gold', 'purple', 'green', 'red'][i % 6];
        if (g.lines) { ctx.globalAlpha = a0 * (g.lineAlpha == null ? 1 : g.lineAlpha); g.lines.forEach(l => line(l, { stroke: g.mesh && !g.strong ? 'ink' : col, lw: g.lw || (g.mesh ? 0.9 : 2), dash: g.dash, glow: !g.mesh })); }
        ctx.globalAlpha = a0;
        const heads = g.arrows || (g.arrow ? [g.arrow] : []); heads.forEach(ar => { const a = P(ar[0]), b = P(ar[1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 4) { const an = Math.atan2(b[1] - a[1], b[0] - a[0]), hd = g.head || 9; pen.part(G.poly([[b[0], b[1]], [b[0] - hd * Math.cos(an - 0.4), b[1] - hd * Math.sin(an - 0.4)], [b[0] - hd * Math.cos(an + 0.4), b[1] - hd * Math.sin(an + 0.4)]], true), { fill: col, stroke: col, lw: 1, glow: false }); } });
        (g.dots || []).forEach(p => { const q = P(p); pen.part(G.circle(q[0], q[1], S * 0.22), { fill: col, stroke: col, lw: 1 }); });
        /* 標籤在四個角落裡挑一個：離座標軸線最遠、不壓到已經放好的標籤 */
        (g.labels || []).forEach(lb => {
          const key = i + '|' + lb.text, tb = n.lab[key] || (n.lab[key] = n.R.text(String(lb.text), { size: S * 0.85 })), q = P(lb.at); let best = null, bs = -1e9;
          for (const [sx, sy] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
            const x = U.clamp(q[0] + sx * (tb.w / 2 + S * 0.45), tb.w / 2, w - tb.w / 2), y = U.clamp(q[1] + sy * (tb.h / 2 + S * 0.3), tb.h / 2, h - tb.h / 2), r = [x - tb.w / 2, y - tb.h / 2, x + tb.w / 2, y + tb.h / 2]; let sc2 = sy < 0 ? 2 : 0;
            for (const sg of axSeg) { for (let k = 0; k <= 8; k++) { const px = sg[0] + (sg[2] - sg[0]) * k / 8, py = sg[1] + (sg[3] - sg[1]) * k / 8; if (px > r[0] - 3 && px < r[2] + 3 && py > r[1] - 3 && py < r[3] + 3) sc2 -= 12; } }
            for (const o2 of placed) if (r[0] < o2[2] && r[2] > o2[0] && r[1] < o2[3] && r[3] > o2[1]) sc2 -= 60;
            if (sc2 > bs) { bs = sc2; best = [x, y, r]; }
          }
          placed.push(best[2]); pen.text(tb, best[0], best[1], { color: col });
        });
      });
      ctx.restore();
      if (n.tb) pen.text(n.tb, w / 2, h + S * 0.3, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
    }
  });

  V('orbit', { subject: '3d', doc: '轉動 3D 視角（平滑）', args: { orbit: 'space3d id', yaw: '水平轉到幾度（或用 by 轉多少度）', by: '再轉幾度（例如 360 轉一圈）', pitch: '俯視角轉到幾度', zoom: '縮放到多少', dur: '秒' },
    compile(a, C) { const n = C.node(a.orbit); if (!n || n.type !== 'space3d') return; const dur = a.dur == null ? 2.5 : +a.dur, ease = a.ease || 'inout'; if (a.by != null) C.tween(n, 'yaw', n.logic.yaw + +a.by, dur, { ease }); else if (a.yaw != null) C.tween(n, 'yaw', +a.yaw, dur, { ease }); if (a.pitch != null) C.tween(n, 'pitch', +a.pitch, dur, { ease }); if (a.zoom != null) C.tween(n, 'zoom', +a.zoom, dur, { ease }); } });
  V('grow', { subject: '3d', doc: "讓 3D 物件長出來：曲面從平面升起、旋轉體掃出來、向量伸出去。物件要先寫 k:0。寫法 'space3d的id.物件id'", args: { grow: "'視窗id.物件id'（物件沒有 id 就用它的順序 0、1、2…）", to: '長到多少（0~1，預設 1）', dur: '秒' },
    compile(a, C) {
      const ref = String(a.grow), i = ref.indexOf('.'), n = C.node(i > 0 ? ref.slice(0, i) : ref); if (!n || n.type !== 'space3d') return; const key = i > 0 ? ref.slice(i + 1) : '0', objs = U.arr(n.spec.objects);
      let oi = objs.findIndex(o => o && String(o.id) === key); if (oi < 0 && /^\d+$/.test(key)) oi = +key; if (oi < 0 || !objs[oi]) { C.warn('grow：「' + n.id + '」裡沒有物件「' + key + '」'); return; }
      C.tween(n, 'k' + oi, a.to == null ? 1 : +a.to, a.dur == null ? 2.5 : +a.dur, { ease: a.ease || 'inout' });
    } });
})(Kinema);
