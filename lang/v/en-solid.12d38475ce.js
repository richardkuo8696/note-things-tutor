/* MIX A 立體幾何 solid（Richard 12/21 22:42：「方塊模型等等，所有內容自由創作優化」）
   根因：引擎沒有立體圖，講柱體、錐體、球、正多面體、截面、展開圖時只能畫平面示意或寫字。
   做法：模型只寫 shape 與尺寸（cube a、cuboid a b c、cylinder r h、cone r h、sphere r、prism n、pyramid n、frustum、tetra/octa/icosa/dodeca），
         引擎建立 3D 網格，慢慢繞垂直軸轉一圈：看得到的面有光影、看得到的稜是實線、被擋住的稜是虛線（課本畫法），曲面只畫輪廓線；
         section 畫水平截面（跟著轉）、net:true 在旁邊畫展開圖、formula:true 寫出體積與表面積（有數字就算出來）。
   凸的立體轉的時候看得到的面不會互相蓋到，所以畫的先後固定也正確（每個關鍵格只切換面要不要顯示）。 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return;
  const R = SB.R, { el, txt, INK, SUB, ACC, AW, num, live } = G;
  const anim = (node, a) => el('animate', { repeatCount: 'indefinite', ...a }, node);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nz = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const rotY = (v, t) => { const c = Math.cos(t), s = Math.sin(t); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
  const shade = (c, k) => { const m = /^#?([0-9a-f]{6})$/i.exec(c); if (!m) return c; const n = parseInt(m[1], 16); const f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join(''); };
  const LIGHT = nz([-.45, .85, .6]);
  const P2 = (x, y) => x.toFixed(1) + ',' + y.toFixed(1);
  const fmt = v => { if (!isFinite(v)) return '?'; const r = Math.round(v * 100) / 100; return String(r); };
  /* ---------- 網格 ---------- */
  const ring = (n, r, y, ph = 0) => [...Array(n)].map((_, i) => { const a = ph + i * 2 * Math.PI / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  const mesh = {
    box: (a, b, c) => { const V = []; for (const x of [-a / 2, a / 2]) for (const y of [-b / 2, b / 2]) for (const z of [-c / 2, c / 2]) V.push([x, y, z]); const id = (i, j, k) => i * 4 + j * 2 + k;
      return { V, F: [[id(1, 0, 0), id(1, 1, 0), id(1, 1, 1), id(1, 0, 1)], [id(0, 0, 0), id(0, 0, 1), id(0, 1, 1), id(0, 1, 0)], [id(0, 1, 0), id(0, 1, 1), id(1, 1, 1), id(1, 1, 0)], [id(0, 0, 0), id(1, 0, 0), id(1, 0, 1), id(0, 0, 1)], [id(0, 0, 1), id(1, 0, 1), id(1, 1, 1), id(0, 1, 1)], [id(0, 0, 0), id(0, 1, 0), id(1, 1, 0), id(1, 0, 0)]].map(v => ({ v })) }; },
    /* 柱／台／錐：底半徑 r1、頂半徑 r2（0＝錐）、n 邊（大 n＝圓的，側面平滑） */
    loft: (n, r1, r2, h, smooth, ph) => { const V = ring(n, r1, -h / 2, ph), F = []; const top = r2 > 1e-9; if (top) V.push(...ring(n, r2, h / 2, ph)); else V.push([0, h / 2, 0]);
      F.push({ v: [...Array(n)].map((_, i) => i) });   /* 底 */ if (top) F.push({ v: [...Array(n)].map((_, i) => 2 * n - 1 - i) });
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push({ v: top ? [i, n + i, n + j, j] : [i, n, j], s: smooth }); } return { V, F }; },
    sphere: (r) => { const la = 12, lo = 24, V = [[0, r, 0]], F = []; for (let i = 1; i < la; i++) V.push(...ring(lo, r * Math.sin(Math.PI * i / la), r * Math.cos(Math.PI * i / la))); V.push([0, -r, 0]); const S = V.length - 1, at = (i, j) => 1 + (i - 1) * lo + (j % lo);
      for (let j = 0; j < lo; j++) F.push({ v: [0, at(1, j + 1), at(1, j)], s: 1 }); for (let i = 1; i < la - 1; i++) for (let j = 0; j < lo; j++) F.push({ v: [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], s: 1 }); for (let j = 0; j < lo; j++) F.push({ v: [at(la - 1, j), at(la - 1, j + 1), S], s: 1 }); return { V, F }; },
    /* 正多面體：頂點後用凸包（每三點找平面、所有點在同側）組面 */
    platonic: (name, R0) => { const t = (1 + Math.sqrt(5)) / 2; let V;
      if (name === 'tetra') V = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
      else if (name === 'octa') V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      else if (name === 'icosa') V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
      else { V = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) V.push([a, b, c]); for (const a of [-1, 1]) for (const b of [-1, 1]) { V.push([0, a / t, b * t], [a / t, b * t, 0], [a * t, 0, b / t]); } }
      const L = Math.hypot(...V[0]); V = V.map(v => v.map(x => x * R0 / L)); return { V, F: hull(V) }; } };
  const hull = V => { const F = [], seen = new Set(), n = V.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { let N = cross(sub(V[j], V[i]), sub(V[k], V[i])); if (Math.hypot(...N) < 1e-9) continue; N = nz(N); const d = dot(N, V[i]); let pos = 0, neg = 0; for (let q = 0; q < n; q++) { const s = dot(N, V[q]) - d; if (s > 1e-6) pos++; else if (s < -1e-6) neg++; } if (pos && neg) continue; if (pos) N = N.map(x => -x);
      const on = []; for (let q = 0; q < n; q++) if (Math.abs(dot(N, V[q]) - dot(N, V[i])) < 1e-6) on.push(q); const key = on.slice().sort((a, b) => a - b).join(','); if (seen.has(key)) continue; seen.add(key);
      const c = on.reduce((s, q) => [s[0] + V[q][0] / on.length, s[1] + V[q][1] / on.length, s[2] + V[q][2] / on.length], [0, 0, 0]), u = nz(sub(V[on[0]], c)), w = cross(N, u); on.sort((a, b) => Math.atan2(dot(sub(V[a], c), w), dot(sub(V[a], c), u)) - Math.atan2(dot(sub(V[b], c), w), dot(sub(V[b], c), u))); F.push({ v: on }); } return F; };
  const normal = (M, f) => { const c = f.v.reduce((s, q) => [s[0] + M.V[q][0], s[1] + M.V[q][1], s[2] + M.V[q][2]], [0, 0, 0]).map(x => x / f.v.length); let N = nz(cross(sub(M.V[f.v[1]], M.V[f.v[0]]), sub(M.V[f.v[2]], M.V[f.v[0]]))); if (dot(N, c) < 0) N = N.map(x => -x); return N; };
  /* 形狀名稱 → 種類 */
  const SH = [['cube', /^(cube|正方體|立方體|hexahedron)$/i], ['cuboid', /cuboid|box|rect|長方體|rectangular/i], ['cylinder', /cylinder|圓柱/i], ['frustum', /frustum|圓台|圓臺|稜台|角錐台|台/i], ['cone', /cone|圓錐/i], ['sphere', /sphere|ball|球/i], ['pyramid', /pyramid|角錐|稜錐|金字塔/i], ['prism', /prism|角柱|稜柱/i],
    ['tetra', /tetra|正四面體/i], ['octa', /octa|正八面體/i], ['icosa', /icosa|正二十面體/i], ['dodeca', /dodeca|正十二面體/i], ['cube', /cube|方/i]];
  R.solid = async (p) => {
    p = p || {}; const dk = document.documentElement.classList.contains('dk'), IK = dk ? '#e6e6ea' : INK, SB2 = dk ? '#a0a0aa' : SUB;
    const nm = String(p.shape || p.type || p.solid || p.name || 'cube'); const kind = (SH.find(([, re]) => re.test(nm)) || ['cube'])[0];
    const N1 = v => { const x = num(v); return isFinite(x) && x > 0 ? x : null; };
    const ngon = Math.max(3, Math.min(12, Math.round(num(p.n || p.sides || (/三/.test(nm) ? 3 : /四/.test(nm) ? 4 : /五/.test(nm) ? 5 : /六/.test(nm) ? 6 : 4))) || 4));
    let a = N1(p.a || p.side || p.edge || p.l || p.length), b = N1(p.b || p.h || p.height), c = N1(p.c || p.w || p.width || p.depth), r = N1(p.r || p.radius || (p.d || p.diameter ? num(p.d || p.diameter) / 2 : null)), h = N1(p.h || p.height), r2 = N1(p.r2 || p.top || p.rtop);
    let M, dims = []; const U = p.unit ? String(p.unit) : '';
    if (kind === 'cube') { a = a || 2; M = mesh.box(a, a, a); }
    else if (kind === 'cuboid') { a = a || 3; b = b || 2; c = c || 2; M = mesh.box(a, b, c); }
    else if (kind === 'cylinder') { r = r || 1.4; h = h || 3; M = mesh.loft(40, r, r, h, 1, 0); }
    else if (kind === 'cone') { r = r || 1.6; h = h || 3; M = mesh.loft(40, r, 0, h, 1, 0); }
    else if (kind === 'frustum') { r = r || 1.8; h = h || 2.4; r2 = r2 && r2 < r ? r2 : r * .5; const rn = /圓|cone|circ/i.test(nm) || !/稜|角|pyr/i.test(nm); M = mesh.loft(rn ? 40 : ngon, r, r2, h, rn ? 1 : 0, rn ? 0 : -Math.PI / 2 + Math.PI / ngon); }
    else if (kind === 'sphere') { r = r || 1.6; M = mesh.sphere(r); }
    else if (kind === 'pyramid') { a = a || 2.4; h = h || 2.6; const rr = a / (2 * Math.sin(Math.PI / ngon)); M = mesh.loft(ngon, rr, 0, h, 0, Math.PI / ngon - Math.PI / 2 + (ngon === 4 ? 0 : 0)); }
    else if (kind === 'prism') { a = a || 1.8; h = h || 3; const rr = a / (2 * Math.sin(Math.PI / ngon)); M = mesh.loft(ngon, rr, rr, h, 0, Math.PI / ngon - Math.PI / 2); }
    else { M = mesh.platonic(kind, 1.6); }
    /* 尺寸換成畫面大小：最大邊長約 260px（手機 220） */
    const ext = Math.max(...M.V.map(v => Math.hypot(v[0], v[2]))) * 2, ht = Math.max(...M.V.map(v => v[1])) - Math.min(...M.V.map(v => v[1])), Sc = (AW() < 700 ? 200 : 250) / Math.max(ext, ht * 1.05, .1);
    const pitch = (p.pitch != null ? num(p.pitch) : 22) * Math.PI / 180, cp = Math.cos(pitch), spn = Math.sin(pitch);
    const proj = v => [v[0] * Sc, -(v[1] * cp - v[2] * spn) * Sc], fwd = [0, spn, cp];
    const spin = p.spin !== false && p.rotate !== false, K = spin ? 48 : 1, PER = Math.max(6, Math.min(40, num(p.period) || 16)), th0 = (p.yaw != null ? num(p.yaw) : -28) * Math.PI / 180;
    const thetas = [...Array(K + 1)].map((_, i) => th0 + (spin ? i * 2 * Math.PI / K : 0));
    const base = p.color && /^#/.test(String(p.color)) ? String(p.color) : ['#5b8def', '#3fb07a', '#f0a33a', '#9a72d8', '#2fb2c4', '#e2665a'][[...nm].reduce((s, ch) => s + ch.charCodeAt(0), 0) % 6];
    const sv = el('svg', {}); if (dk) sv.classList.add('realc');
    /* 旋轉體（球、圓柱、圓錐、圓台）怎麼轉都長一樣：直接畫光滑曲面＋漸層，不用幾十個小面逐格動畫（12/22：球一次凍住畫面 1 秒以上，面跟面之間還有接縫） */
    const RV = kind === 'sphere' || M.F.some(f => f.s) && /^(cylinder|cone|frustum)$/.test(kind);
    if (RV) { const g = el('g', { 'data-k': 'sd:m', class: 'artc' }, sv), df = el('defs', {}, g), id = 'sr' + Math.random().toString(36).slice(2, 7), grad = (t, at, S) => { const q = el(t, { id: id + t[0], ...at }, df); S.forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, q)); return `url(#${id}${t[0]})`; }, ed0 = dk ? '#dfe3ea' : shade(base, -.42), f1 = v => +v.toFixed(1);
      const y0 = Math.min(...M.V.map(v => v[1])), y1 = Math.max(...M.V.map(v => v[1])), line = (d, hid) => el('path', { d, fill: 'none', stroke: ed0, 'stroke-width': hid ? 1.6 : 2.6, 'stroke-linecap': 'round', 'stroke-dasharray': hid ? '6 6' : null, opacity: hid ? .5 : 1 }, g), half = (y, q, front) => { const rx = q * Sc, ry = q * spn * Sc, cy = -y * cp * Sc; return `M${f1(-rx)},${f1(cy)} A${f1(rx)},${f1(ry)} 0 0 ${front ? 0 : 1} ${f1(rx)},${f1(cy)}`; };
      const secR = Y => kind === 'sphere' ? Math.sqrt(Math.max(0, r * r - Y * Y)) : kind === 'cylinder' ? r : r + ((kind === 'cone' ? 0 : r2) - r) * (Y - y0) / (y1 - y0);
      if (kind === 'sphere') { const R0 = r * Sc; el('circle', { cx: 0, cy: 0, r: R0, fill: grad('radialGradient', { cx: '36%', cy: '30%', r: '78%' }, [[0, shade(base, .62)], [.35, shade(base, .2)], [.75, shade(base, -.08)], [1, shade(base, -.34)]]), 'fill-opacity': .92 }, g); line(half(0, r, 0), 1); line(half(0, r, 1)); el('ellipse', { cx: -R0 * .36, cy: -R0 * .44, rx: R0 * .2, ry: R0 * .12, fill: '#fff', opacity: .3, transform: `rotate(-32 ${f1(-R0 * .36)} ${f1(-R0 * .44)})` }, g); }
      else { const rt = kind === 'cone' ? 0 : kind === 'cylinder' ? r : r2, D = (y1 - y0) * cp / Math.max(spn, 1e-6), sf = Math.max(-1, Math.min(1, (r - rt) / D)), cf = Math.sqrt(1 - sf * sf), P3 = (q, y, sg) => [sg * q * cf * Sc, (-y * cp - q * spn * sf) * Sc], bl = P3(r, y0, -1), br = P3(r, y0, 1), tl = P3(rt, y1, -1), tr = P3(rt, y1, 1), ry = r * spn * Sc;
        const side = grad('linearGradient', { x1: 0, x2: 1, y1: 0, y2: 0 }, [[0, shade(base, -.12)], [.28, shade(base, .42)], [.6, shade(base, .04)], [1, shade(base, -.3)]]);
        el('path', { d: `M${f1(tl[0])},${f1(tl[1])} L${f1(bl[0])},${f1(bl[1])} A${f1(r * Sc)},${f1(ry)} 0 1 0 ${f1(br[0])},${f1(br[1])} L${f1(tr[0])},${f1(tr[1])}${rt ? ` A${f1(rt * Sc)},${f1(rt * spn * Sc)} 0 0 1 ${f1(tl[0])},${f1(tl[1])}` : ''} Z`, fill: side, 'fill-opacity': .92 }, g);
        if (rt) el('ellipse', { cx: 0, cy: f1(-y1 * cp * Sc), rx: f1(rt * Sc), ry: f1(rt * spn * Sc), fill: shade(base, .5), stroke: ed0, 'stroke-width': 2.6 }, g);
        line(half(y0, r, 0), 1); line(half(y0, r, 1)); line(`M${f1(tl[0])},${f1(tl[1])} L${f1(bl[0])},${f1(bl[1])}`); line(`M${f1(tr[0])},${f1(tr[1])} L${f1(br[0])},${f1(br[1])}`); }
      if (p.section != null && p.section !== false) { const fr = p.section === true ? .5 : Math.max(.02, Math.min(.98, num(p.section))), Y = y0 + (y1 - y0) * (isFinite(fr) ? fr : .5), q = secR(Y); el('ellipse', { cx: 0, cy: f1(-Y * cp * Sc), rx: f1(q * Sc), ry: f1(q * spn * Sc), fill: ACC, 'fill-opacity': .38, stroke: ACC, 'stroke-width': 2.4 }, g); } }
    const stage = spin ? live(sv, 'sd') : el('g', { 'data-k': 'sd:m' }, sv);
    const A = (node, attr, vals, disc) => { if (!spin) return; if (vals.every(v => v === vals[0])) { node.setAttribute(attr, vals[0]); return; } anim(node, { attributeName: attr, values: vals.join(';'), dur: PER + 's', calcMode: disc ? 'discrete' : 'linear' }); };
    const VK = (RV ? [thetas[0]] : thetas).map(t => M.V.map(v => rotY(v, t))), PK = VK.map(Vs => Vs.map(proj));
    if (!RV) { const FN = M.F.map(f => normal(M, f)), visK = thetas.map(t => FN.map(N => dot(rotY(N, t), fwd) > 1e-4));
    /* 稜：兩個相鄰面；平滑面之間只在輪廓（一面看得到、一面看不到）時畫 */
    const EM = new Map(); M.F.forEach((f, fi) => f.v.forEach((q, i) => { const w = f.v[(i + 1) % f.v.length], k = q < w ? q + '_' + w : w + '_' + q; if (!EM.has(k)) EM.set(k, { a: Math.min(q, w), b: Math.max(q, w), f: [] }); EM.get(k).f.push(fi); }));
    const E = [...EM.values()];
    const shown = (e, k) => { const sm = e.f.length === 2 && M.F[e.f[0]].s && M.F[e.f[1]].s; const vs = e.f.map(fi => visK[k][fi]); if (sm) return vs[0] !== vs[1] ? 'v' : 'n'; return vs.some(Boolean) ? 'v' : 'h'; };
    const segD = (e, k) => 'M' + P2(...PK[k][e.a]) + 'L' + P2(...PK[k][e.b]);
    const gH = el('g', {}, stage), gF = el('g', {}, stage), gV = el('g', {}, stage);
    const lw = 2.6, ec = dk ? '#dfe3ea' : '#2b2f36';
    for (const e of E) { { const w = SB.yld && SB.yld(); if (w) await w; } const st = thetas.map((_, k) => shown(e, k)); if (st.every(s => s === 'n')) continue; const ds = thetas.map((_, k) => segD(e, k));
      if (st.some(s => s === 'h')) { const ph = el('path', { d: ds[0], stroke: ec, 'stroke-width': 1.6, 'stroke-dasharray': '6 5', opacity: st[0] === 'h' ? .55 : 0, fill: 'none' }, gH); A(ph, 'd', ds); A(ph, 'opacity', st.map(s => s === 'h' ? .55 : 0), 1); }
      if (st.some(s => s === 'v')) { const pv = el('path', { d: ds[0], stroke: ec, 'stroke-width': lw, 'stroke-linecap': 'round', opacity: st[0] === 'v' ? 1 : 0, fill: 'none' }, gV); A(pv, 'd', ds); A(pv, 'opacity', st.map(s => s === 'v' ? 1 : 0), 1); } }
    M.F.forEach((f, fi) => { const vv = thetas.map((_, k) => visK[k][fi]); if (!vv.some(Boolean)) return; const ds = thetas.map((_, k) => 'M' + f.v.map(q => P2(...PK[k][q])).join('L') + 'Z'), fl = thetas.map(t => shade(base, Math.max(-.28, Math.min(.22, (dot(rotY(FN[fi], t), LIGHT) - .4) * .5))));
      const pf = el('path', { d: ds[0], fill: fl[0], 'fill-opacity': .78, stroke: f.s ? fl[0] : 'none', 'stroke-width': f.s ? .8 : 0, 'stroke-linejoin': 'round', opacity: vv[0] ? 1 : 0 }, gF); A(pf, 'd', ds); A(pf, 'fill', fl); if (f.s) A(pf, 'stroke', fl); A(pf, 'opacity', vv.map(v => v ? 1 : 0), 1); });
    /* 截面：水平面 y = 高度比例（0 底、1 頂） */
    if (p.section != null && p.section !== false) { const ys = M.V.map(v => v[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), fr = p.section === true ? .5 : Math.max(.02, Math.min(.98, num(p.section))), Y = y0 + (y1 - y0) * (isFinite(fr) ? fr : .5);
      const pts = []; E.forEach(e => { const A3 = M.V[e.a], B3 = M.V[e.b]; if ((A3[1] - Y) * (B3[1] - Y) < 0) { const t = (Y - A3[1]) / (B3[1] - A3[1]); pts.push([A3[0] + (B3[0] - A3[0]) * t, Y, A3[2] + (B3[2] - A3[2]) * t]); } });
      if (pts.length >= 3) { pts.sort((u, v) => Math.atan2(u[2], u[0]) - Math.atan2(v[2], v[0])); const ds = thetas.map(t => 'M' + pts.map(q => P2(...proj(rotY(q, t)))).join('L') + 'Z'); const ps = el('path', { d: ds[0], fill: ACC, 'fill-opacity': .32, stroke: ACC, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, gV); A(ps, 'd', ds); } } }
    /* 尺寸標示：沿某條稜或半徑，跟著轉 */
    const marks = []; let hDim = ''; const lab = (P, Q, t, off) => marks.push({ P, Q, t, off });
    const Ys = M.V.map(v => v[1]), yb = Math.min(...Ys), yt = Math.max(...Ys);
    if (p.dims !== false) {
      if (kind === 'cube' || kind === 'cuboid') { const [aa, bb, cc] = kind === 'cube' ? [a, a, a] : [a, b, c]; lab([-aa / 2, -bb / 2, cc / 2], [aa / 2, -bb / 2, cc / 2], (p.la || fmt(aa)) + U, [0, 26]); if (kind === 'cuboid') { lab([aa / 2, -bb / 2, cc / 2], [aa / 2, bb / 2, cc / 2], (p.lb || fmt(bb)) + U, [30, 0]); lab([aa / 2, -bb / 2, cc / 2], [aa / 2, -bb / 2, -cc / 2], (p.lc || fmt(cc)) + U, [26, 14]); } }
      else if (kind === 'cylinder' || kind === 'cone' || kind === 'frustum') { lab([0, yb, 0], [r, yb, 0], 'r = ' + fmt(r) + U, [0, 22]); hDim = 'h = ' + fmt(h) + U; }
      else if (kind === 'sphere') { lab([0, 0, 0], [r, 0, 0], 'r = ' + fmt(r) + U, [0, -14]); }
      else if (kind === 'pyramid' || kind === 'prism') { hDim = 'h = ' + fmt(h) + U; if (num(p.a || p.side || p.edge || p.l || p.length) > 0) { const Bv = M.V.filter(v => Math.abs(v[1] - yb) < 1e-6), e = Bv.map((v, i) => [v, Bv[(i + 1) % Bv.length]]).filter(([u, w]) => Math.abs(Math.hypot(u[0] - w[0], u[2] - w[2]) - a) < 1e-3).sort((s, t) => t[0][2] + t[1][2] - s[0][2] - s[1][2])[0]; if (e) lab(e[0], e[1], 'a = ' + fmt(a) + U, [0, 26]); } } }
    if (marks.length) { const gM = el('g', {}, stage); marks.forEach((m, i) => { const ds = thetas.map(t => 'M' + P2(...proj(rotY(m.P, t))) + 'L' + P2(...proj(rotY(m.Q, t)))); const pm = el('path', { d: ds[0], stroke: ACC, 'stroke-width': 2.6, 'stroke-dasharray': m.P[0] === 0 && m.P[2] === 0 ? '7 5' : 'none', fill: 'none' }, gM); A(pm, 'd', ds);
        const xs = thetas.map(t => { const u = proj(rotY(m.P, t)), w = proj(rotY(m.Q, t)); const mx0 = (u[0] + w[0]) / 2, my0 = (u[1] + w[1]) / 2, L = Math.hypot(mx0, my0); /* 往外推（離開立體中心），轉到哪都不壓在面上 */ return L > 20 ? [mx0 + mx0 / L * 30, my0 + my0 / L * 24 + 6] : [mx0 + m.off[0], my0 + m.off[1] + 6]; });
        const tt = el('text', { x: xs[0][0].toFixed(1), y: xs[0][1].toFixed(1), 'font-size': 18, 'font-weight': 700, fill: ACC, 'text-anchor': 'middle', 'paint-order': 'stroke', stroke: dk ? '#1c1c1f' : '#fff', 'stroke-width': 4 }, gM); tt.textContent = m.t; if (spin) { tt.setAttribute('visibility', 'hidden'); el('set', { attributeName: 'visibility', to: 'visible', begin: '0s', fill: 'freeze' }, tt); }   /* 跟著轉的字：版面檢查不要去搬它（搬了會留下引線） */ A(tt, 'x', xs.map(q => q[0].toFixed(1))); A(tt, 'y', xs.map(q => q[1].toFixed(1))); }); }
    /* 版面用的外框（看不到，給引擎算大小）＋地面影子 */
    const all = PK.flat(), mnX = Math.min(...all.map(q => q[0])) - 40, mxX = Math.max(...all.map(q => q[0])) + 40, mnY = Math.min(...all.map(q => q[1])) - 10, mxY = Math.max(...all.map(q => q[1])) + 30;
    const gB = el('g', { 'data-k': 'sd:b' }); sv.insertBefore(gB, sv.firstChild); el('rect', { x: mnX, y: mnY, width: mxX - mnX, height: mxY - mnY, fill: 'none', stroke: 'none' }, gB);
    el('ellipse', { cx: 0, cy: Math.max(...all.map(q => q[1])) + 12, rx: (mxX - mnX) / 2 - 30, ry: 9, fill: '#000', 'fill-opacity': dk ? .3 : .09 }, gB);
    let bot = mxY + 26, right = mxX;
    /* 高：不會隨轉動改變，畫成左邊一條固定的尺寸線（兩端短橫線） */
    if (hDim) { const yA = -(yt * cp) * Sc, yB = -(yb * cp) * Sc, xL = mnX + 6, gD = el('g', { 'data-k': 'sd:h' }, sv); el('path', { d: `M${P2(xL, yA)}L${P2(xL, yB)}M${P2(xL - 7, yA)}L${P2(xL + 7, yA)}M${P2(xL - 7, yB)}L${P2(xL + 7, yB)}`, stroke: ACC, 'stroke-width': 2.4, fill: 'none' }, gD);
      txt(sv, hDim, xL - 12, (yA + yB) / 2 + 6, { anchor: 'end', size: 18, weight: 700, fill: ACC, k: 'sd:hl' }); }
    /* 展開圖 */
    if (p.net) { const narrow = AW() < 700, s = 130 / Math.max(ext, ht, .1) * (narrow ? .8 : .9), g = el('g', { 'data-k': 'sd:net' }, sv), fc = shade(base, .25), sc = shade(base, -.35);
      const poly = (pts, cc) => el('path', { d: 'M' + pts.map(q => P2(q[0], q[1])).join('L') + 'Z', fill: cc || fc, stroke: sc, 'stroke-width': 1.8, 'stroke-linejoin': 'round' }, g);
      const circ = (x, y, rr) => el('circle', { cx: x, cy: y, r: rr, fill: fc, stroke: sc, 'stroke-width': 1.8 }, g);
      const items = []; let W0 = 0, H0 = 0;
      if (kind === 'cube' || kind === 'cuboid') { const [A1, B1, C1] = (kind === 'cube' ? [a, a, a] : [a, b, c]).map(v => v * s); /* 十字：頂、前、底、後 直排，左右在前面兩側 */ const col = [[C1, A1], [B1, A1], [C1, A1], [B1, A1]]; let y = 0; col.forEach(([hh, ww]) => { items.push(['r', C1, y, ww, hh]); y += hh; }); items.push(['r', 0, C1, C1, B1], ['r', C1 + A1, C1, C1, B1]); W0 = 2 * C1 + A1; H0 = y; }
      else if (kind === 'cylinder') { const L = 2 * Math.PI * r * s, H1 = h * s, R1 = r * s; items.push(['r', 0, 2 * R1, L, H1], ['c', R1 + 6, R1, R1], ['c', R1 + 6, 3 * R1 + H1, R1]); W0 = L; H0 = 4 * R1 + H1; }
      else if (kind === 'cone') { const l = Math.hypot(r, h), L1 = l * s, ang = 2 * Math.PI * r / l, R1 = r * s; const pts = [[0, 0]]; for (let i = 0; i <= 40; i++) { const t = Math.PI / 2 - ang / 2 + ang * i / 40; pts.push([L1 * Math.cos(t), L1 * Math.sin(t)]); } items.push(['p', pts.map(q => [q[0] + L1, q[1]])], ['c', L1, L1 + R1 + 2, R1]); W0 = 2 * L1; H0 = L1 + 2 * R1 + 4; }
      else if (kind === 'prism') { const A1 = a * s, H1 = h * s, n0 = ngon; for (let i = 0; i < n0; i++) items.push(['r', i * A1, 0, A1, H1]); const rr = A1 / (2 * Math.sin(Math.PI / n0)), ap = rr * Math.cos(Math.PI / n0); const pg = (cx, cy, up) => [...Array(n0)].map((_, i) => { const t = (up ? -1 : 1) * Math.PI / 2 + Math.PI / n0 + i * 2 * Math.PI / n0; return [cx + rr * Math.cos(t), cy + rr * Math.sin(t)]; }); items.push(['p', pg(A1 / 2, -ap, 0)], ['p', pg(A1 / 2, H1 + ap, 1)]); W0 = n0 * A1; H0 = H1; }
      else if (kind === 'pyramid') { const A1 = a * s, rr = A1 / (2 * Math.sin(Math.PI / ngon)), ap = rr * Math.cos(Math.PI / ngon), sl = Math.hypot(h * s, ap); const V0 = [...Array(ngon)].map((_, i) => { const t = Math.PI / 2 + Math.PI / ngon + i * 2 * Math.PI / ngon; return [rr * Math.cos(t), rr * Math.sin(t)]; }); items.push(['p', V0]);
        for (let i = 0; i < ngon; i++) { const P = V0[i], Q = V0[(i + 1) % ngon], m = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], L = Math.hypot(...m) || 1; items.push(['p', [P, Q, [m[0] + m[0] / L * sl, m[1] + m[1] / L * sl]]]); } }
      if (items.length) { const xs = [], ys = []; items.forEach(it => { if (it[0] === 'r') { xs.push(it[1], it[1] + it[3]); ys.push(it[2], it[2] + it[4]); } else if (it[0] === 'c') { xs.push(it[1] - it[3], it[1] + it[3]); ys.push(it[2] - it[3], it[2] + it[3]); } else it[1].forEach(q => { xs.push(q[0]); ys.push(q[1]); }); });
        const x0 = Math.min(...xs), y0 = Math.min(...ys), wN = Math.max(...xs) - x0, hN = Math.max(...ys) - y0, ox = narrow ? -wN / 2 - x0 : mxX + 30 - x0, oy = narrow ? bot + 30 - y0 : -hN / 2 - y0;
        items.forEach(it => { if (it[0] === 'r') poly([[ox + it[1], oy + it[2]], [ox + it[1] + it[3], oy + it[2]], [ox + it[1] + it[3], oy + it[2] + it[4]], [ox + it[1], oy + it[2] + it[4]]]); else if (it[0] === 'c') circ(ox + it[1], oy + it[2], it[3]); else poly(it[1].map(q => [ox + q[0], oy + q[1]])); });
        txt(sv, '展開圖', ox + x0 + wN / 2, oy + y0 - 12, { size: 17, weight: 700, fill: SB2, k: 'sd:nl' }); if (narrow) bot = oy + y0 + hN + 30; else right = ox + x0 + wN; void W0; void H0; } }
    /* 公式：體積、表面積（有數字就算） */
    if (p.formula) { const pi = Math.PI; let F = []; const u3 = U ? ' ' + U + '³' : '', u2 = U ? ' ' + U + '²' : '';
      if (kind === 'cube') F = [`V = a³ = ${fmt(a ** 3)}${u3}`, `Surface area = 6a² = ${fmt(6 * a * a)}${u2}`];
      else if (kind === 'cuboid') F = [`V = abc = ${fmt(a * b * c)}${u3}`, `Surface area = 2(ab+bc+ca) = ${fmt(2 * (a * b + b * c + c * a))}${u2}`];
      else if (kind === 'cylinder') F = [`V = πr²h = ${fmt(r * r * h)}π ≈ ${fmt(pi * r * r * h)}${u3}`, `Surface area = 2πr² + 2πrh ≈ ${fmt(2 * pi * r * r + 2 * pi * r * h)}${u2}`];
      else if (kind === 'cone') F = [`V = ⅓πr²h ≈ ${fmt(pi * r * r * h / 3)}${u3}`, `母線 l = √(r²+h²) ${Number.isInteger(Math.hypot(r, h)) ? '=' : '≈'} ${fmt(Math.hypot(r, h))}${U}`, `Surface area = πr² + πrl ≈ ${fmt(pi * r * r + pi * r * Math.hypot(r, h))}${u2}`];
      else if (kind === 'sphere') F = [`V = ⁴⁄₃πr³ ≈ ${fmt(4 / 3 * pi * r ** 3)}${u3}`, `Surface area = 4πr² ≈ ${fmt(4 * pi * r * r)}${u2}`];
      else if (kind === 'prism' || kind === 'pyramid') { const Ab = ngon * a * a / (4 * Math.tan(pi / ngon)); F = kind === 'prism' ? [`V = 底面積 × h ≈ ${fmt(Ab * h)}${u3}`] : [`V = ⅓ × 底面積 × h ≈ ${fmt(Ab * h / 3)}${u3}`]; }
      else if (kind === 'frustum') F = [`V = ⅓πh(R² + Rr + r²) ≈ ${fmt(pi * h * (r * r + r * r2 + r2 * r2) / 3)}${u3}`];
      F.forEach((s2, i) => { txt(sv, s2, 0, bot + i * 28, { size: 19, weight: 700, fill: IK, k: 'sd:f' + i }); }); bot += F.length * 28; }
    if (p.title) txt(sv, String(p.title), 0, mnY - 16, { size: 21, weight: 700, fill: SB2, k: 'sd:t' });
    if (p.note) txt(sv, String(p.note), 0, bot + 4, { size: 18, fill: SB2, k: 'sd:no' });
    void right; return sv; };
  ['solid3d', 'shape3d', '3d', 'polyhedron', 'geometry3d', 'cylinder', 'cone', 'sphere', 'prism', 'pyramid', 'cuboid', 'frustum', '立體', '立體圖形', '柱體', '錐體'].forEach(k => { if (!R[k]) R[k] = q => R.solid({ ...q, shape: q && (q.shape || q.type) || k, kind: 'solid', as: k }); });
  /* ---------- fold：展開圖摺成正方體／長方體（每個關鍵格一組畫面，面依深度排序；摺好停一下再攤開，循環） ---------- */
  R.fold = async (p) => {
    p = p || {}; const dk = document.documentElement.classList.contains('dk'), IK = dk ? '#e6e6ea' : INK, SB2 = dk ? '#a0a0aa' : SUB;
    const N1 = v => { const x = num(v); return isFinite(x) && x > 0 ? Math.min(10, x) : null; };
    const a = N1(p.a || p.l || p.length) || 2, b = N1(p.b || p.h || p.height) || (p.a ? a : 2), c = N1(p.c || p.w || p.width) || (p.a ? a : 2);
    const NM = Array.isArray(p.labels) ? p.labels.map(String) : String(p.labels || '').split(/[,，、\s]+/).filter(Boolean); const L6 = ['底', '前', '後', '左', '右', '頂'].map((d, i) => NM[i] != null ? NM[i] : (p.labels === false ? '' : d));
    const COL = ['#f6d23a', '#2fb35a', '#2f6fe0', '#f28a2a', '#e0423a', '#f7f7f4'];
    /* 底面 a×c 在 y=0；前後（高 b）掛在 z 邊，左右（高 b）掛在 x 邊，頂掛在後面那片的遠端 */
    const faces = phi => { const s = Math.sin(phi), co = Math.cos(phi), s2 = Math.sin(2 * phi), c2 = Math.cos(2 * phi);
      const F = [], q = (pts, i) => F.push({ pts, i });
      q([[0, 0, 0], [a, 0, 0], [a, 0, c], [0, 0, c]], 0);
      const fr = (x, d) => [x, d * s, c + d * co], bk = (x, d) => [x, d * s, -d * co], lf = (z, d) => [-d * co, d * s, z], rt = (z, d) => [a + d * co, d * s, z];
      q([fr(0, 0), fr(a, 0), fr(a, b), fr(0, b)], 1); q([bk(0, 0), bk(a, 0), bk(a, b), bk(0, b)], 2); q([lf(0, 0), lf(c, 0), lf(c, b), lf(0, b)], 3); q([rt(0, 0), rt(c, 0), rt(c, b), rt(0, b)], 4);
      const tp = (x, e) => [x, b * s + e * s2, -b * co - e * c2]; q([tp(0, 0), tp(a, 0), tp(a, c), tp(0, c)], 5); return F; };
    const cam = (() => { const yaw = 32 * Math.PI / 180, pit = 34 * Math.PI / 180, f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)], r = nz([f[2], 0, -f[0]]), u = cross(f, r); return { f, r, u }; })();
    const ctr = [a / 2, b / 2, c / 2], big = Math.max(a + 2 * b, c + 2 * b + c), Sc = (AW() < 700 ? 230 : 300) / big;
    const proj = v => { const w = sub(v, ctr); return [dot(w, cam.r) * Sc, -dot(w, cam.u) * Sc]; };
    const sv = el('svg', {}); if (dk) sv.classList.add('realc');
    const look = phi => faces(phi).map(f => { const cen = f.pts.reduce((s0, v) => [s0[0] + v[0] / 4, s0[1] + v[1] / 4, s0[2] + v[2] / 4], [0, 0, 0]), N = nz(cross(sub(f.pts[1], f.pts[0]), sub(f.pts[3], f.pts[0])));
      const fac = dot(N, cam.f), outside = f.i === 0 ? -1 : 1, front = fac * outside < 0 ? .0 : -.22, m = proj(cen);
      return { i: f.i, z: dot(sub(cen, ctr), cam.f), d: 'M' + f.pts.map(proj).map(q => P2(...q)).join('L') + 'Z', c: shade(COL[f.i], Math.abs(fac) < .05 ? -.1 : front - (1 - Math.abs(fac)) * .12), x: m[0].toFixed(1), y: (m[1] + 7).toFixed(1), on: Math.abs(fac) > .25 }; });
    /* 時間軸：攤平停 1.2s → 摺 2.6s → 停 1.6s → 攤開 1.6s。
       12/22：以前是 30 張定格輪流顯示（一秒 7 張，看起來一頓一頓，又有一千多個字疊在一起拖慢重疊檢查）→ 改成六個面自己連續變形 */
    const H0 = 1.2, TF = 2.6, H1 = 1.6, TU = 1.6, TOT = H0 + TF + H1 + TU, KF = 26, KU = 18, ez = x => x < .5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x), KY = [[0, 0]];
    for (let i = 0; i <= KF; i++) KY.push([H0 + TF * i / KF, ez(i / KF) * Math.PI / 2]); for (let i = 0; i <= KU; i++) KY.push([H0 + TF + H1 + TU * i / KU, (1 - ez(i / KU)) * Math.PI / 2]);
    const FS = KY.map(k => look(k[1])), KT = KY.map(k => Math.min(1, k[0] / TOT).toFixed(5)).join(';'), OD = FS.map(F => F.slice().sort((x, y) => x.z - y.z).map(f => f.i).join(''));
    const still = el('g', { 'data-k': 'fd:flat' }, sv), lv = live(sv, 'fd');
    const an = (node, attr, vals, mode) => { if (vals.every(v => v === vals[0])) { node.setAttribute(attr, vals[0]); return; } el('animate', { attributeName: attr, values: vals.join(';'), keyTimes: KT, dur: TOT + 's', calcMode: mode || 'linear', repeatCount: 'indefinite' }, node); };
    /* 誰在前面會隨角度變：前後順序相同的一段共用一組，換順序時才換下一組 */
    const runs = []; OD.forEach((o, k) => { const r = runs[runs.length - 1]; if (r && r.o === o) r.b = k; else runs.push({ o, a: k, b: k }); });
    runs.forEach((r, ri) => { const g = el('g', ri ? { visibility: 'hidden' } : {}, lv), t0 = KY[r.a][0] / TOT, t1 = ri + 1 < runs.length ? KY[runs[ri + 1].a][0] / TOT : 1;
      if (runs.length > 1) { const T0 = ['0'], V0 = [t0 > 0 ? 'hidden' : 'visible']; if (t0 > 0) { T0.push(t0.toFixed(5)); V0.push('visible'); } if (t1 < 1) { T0.push(t1.toFixed(5)); V0.push('hidden'); } el('animate', { attributeName: 'visibility', values: V0.join(';'), keyTimes: T0.join(';'), dur: TOT + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, g); }
      [...r.o].forEach(ch => { const i = +ch, S = FS.map(F => F[i]), q = el('path', { d: S[r.a].d, fill: S[r.a].c, stroke: '#2b2f36', 'stroke-width': 2, 'stroke-linejoin': 'round', 'fill-opacity': .96 }, g); an(q, 'd', S.map(f => f.d)); an(q, 'fill', S.map(f => f.c));
        if (L6[i]) { const t = el('text', { x: S[r.a].x, y: S[r.a].y, 'font-size': 19, 'font-weight': 700, fill: '#1d2127', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round', 'text-anchor': 'middle', opacity: S[r.a].on ? 1 : 0 }, g); t.textContent = L6[i]; an(t, 'x', S.map(f => f.x)); an(t, 'y', S.map(f => f.y)); an(t, 'opacity', S.map(f => f.on ? 1 : 0), 'discrete'); } }); });
    /* 版面外框：涵蓋攤平與摺好 */ const ext = [0, .5, 1].flatMap(t => faces(t * Math.PI / 2).flatMap(f => f.pts.map(proj))), x0 = Math.min(...ext.map(q => q[0])) - 10, x1 = Math.max(...ext.map(q => q[0])) + 10, y0 = Math.min(...ext.map(q => q[1])) - 10, y1 = Math.max(...ext.map(q => q[1])) + 10;
    el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: 'none', stroke: 'none' }, still);
    if (p.title) txt(sv, String(p.title), (x0 + x1) / 2, y0 - 14, { size: 21, weight: 700, fill: SB2, k: 'fd:t' });
    if (p.note) txt(sv, String(p.note), (x0 + x1) / 2, y1 + 30, { size: 18, fill: SB2, k: 'fd:n' });
    void IK; return sv; };
  ['fold', 'folding', 'net_fold', 'unfold', 'cube_net', 'cubenet', '摺紙', '展開圖', '摺疊'].forEach(k => { if (!R[k]) R[k] = q => R.fold({ ...q, kind: 'fold', as: k }); });
})();
