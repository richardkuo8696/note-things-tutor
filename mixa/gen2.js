/* MIX A 各科元件第二批（Richard 12/20 16:01 台灣：大幅優化電路、電子、電磁、線代、微積分、自動控制、化學化工、物理、語文、素描）
   原則跟 gen.js 一樣：模型只給「題目的數字或式子」，答案、比例、排版、動畫都由引擎算（模型自己算最容易錯）。
   共用工具來自 gen.js 的 window.__GEN。新元件的提示詞說明在 mixa/mix-voice.js 的 GENX（依科目只給相關的幾組）。 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return;
  /* 安全網只包 gen.js、gen2.js 自己的元件（分鏡原生面板不動） */
  const NET0 = G.preKinds || new Set(Object.keys(SB.R));
  const R = SB.R, { el, txt, INK, SUB, ACC, col, soft, AW, num, arr, mixC, W } = G;
  const BLUE = '#2f6fd6', ORG = '#e0662b', GRN = '#2e9d55', PUR = '#8b4fc9', RED = '#d1453b', TEAL = '#1aa3a3', GOLD = '#d9a400', GRY = '#8a8a96';
  const PAL = [BLUE, ORG, GRN, PUR, TEAL, RED, GOLD];
  /* ---- 小工具 ---- */
  const f2 = (v, d) => { if (!isFinite(v)) return '∞'; const a = Math.abs(v); if (a !== 0 && (a >= 1e5 || a < 1e-3)) { const e = Math.floor(Math.log10(a)), m = v / Math.pow(10, e); return (+m.toFixed(2)) + '×10' + sup(e); } return String(+v.toFixed(d == null ? (a >= 100 ? 1 : a >= 10 ? 2 : 3) : d)); };
  const SUPM = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }, SUBM = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋' };
  const sup = n => String(n).split('').map(c => SUPM[c] || c).join(''), subs = s => String(s).split('').map(c => SUBM[c] || c).join('');
  const fadeIn = (e, begin, dur) => { const o1 = +e.getAttribute('opacity') || 1; e.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: o1, begin: (+begin).toFixed(2) + 's', dur: (dur || .35) + 's', fill: 'freeze' }, e); return e; };
  const drawIn = (e, begin, dur) => { e.setAttribute('pathLength', 1); e.setAttribute('stroke-dasharray', 1); e.setAttribute('stroke-dashoffset', 1); el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, begin: (+begin).toFixed(2) + 's', dur: (+dur).toFixed(2) + 's', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.4 0 .6 1' }, e); return e; };
  const T = (par, s, x, y, o) => { o = o || {}; const t = txt(par, s, x, y, o); if (o.begin != null) fadeIn(t, o.begin); return t; };
  const pathD = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  const arrowHead = (sv, x1, y1, x2, y2, c, s) => { const a = Math.atan2(y2 - y1, x2 - x1), L = s || 9; return el('path', { d: `M${x2},${y2} L${(x2 - L * Math.cos(a - .42)).toFixed(1)},${(y2 - L * Math.sin(a - .42)).toFixed(1)} L${(x2 - L * Math.cos(a + .42)).toFixed(1)},${(y2 - L * Math.sin(a + .42)).toFixed(1)}z`, fill: c }, sv); };
  const arrow = (sv, x1, y1, x2, y2, c, w, k) => { const g = el('g', { 'data-k': k || null }, sv); el('line', { x1, y1, x2, y2, stroke: c, 'stroke-width': w || 2.2, 'stroke-linecap': 'round' }, g); arrowHead(g, x1, y1, x2, y2, c); return g; };
  const ph = () => AW() < 760;
  /* 二維向量容錯：少一個分量或全是 0 就用預設 */
  const v2d = (v, d) => { const a = arr(v).map(num); return a.length >= 2 && (a[0] || a[1]) ? a.slice(0, 2) : d; };
  /* 區間容錯：a、b 一樣或反了 */
  const ivl = (a, b, da, db) => { a = num(a != null ? a : da); b = num(b != null ? b : db); if (a > b) [a, b] = [b, a]; if (!(b - a > 1e-9)) b = a + (db - da || 1); return [a, b]; };
  const clip = (sv, x, y, w, h) => { const id = 'cl' + Math.random().toString(36).slice(2, 8), d = sv.querySelector('defs') || el('defs', {}, sv), c = el('clipPath', { id }, d); el('rect', { x, y, width: w, height: h }, c); return `url(#${id})`; };
  /* 素描類 realc 不反相：深色模式下要墊一張「畫紙」，黑字黑線才看得到 */
  const paper = (sv, w, h, x0, y0) => { const r = el('rect', { x: (x0 || 0) - 8, y: (y0 || 0) - 8, width: w + 16, height: h + 16, rx: 12, fill: '#f7f6f2', 'data-k': 'paper' }); sv.insertBefore(r, sv.firstChild); sv.classList.add('realc'); };
  const fin = (sv, w, h, x0, y0) => { sv.setAttribute('data-fixed', `${x0 || 0} ${y0 || 0} ${w} ${h}`); sv.dataset.minf = '17';
    return sv; };
  /* 出場節奏：一步一步出來，但整張圖在 2.6 秒內到齊。以前最後幾行要等 3～5 秒，老師已經講到了畫面還是空的。
     有真正的運動（落下、滑動）時只稍微加快，免得物理動作看起來不自然 */
  const pace = sv => { const an = [...sv.querySelectorAll('animate,animateTransform,animateMotion,set')].map(e => { const b = parseFloat(e.getAttribute('begin') || 0), d = parseFloat(e.getAttribute('dur') || 0); return { e, b, d, loop: e.getAttribute('repeatCount') === 'indefinite', ok: /^[\d.]+s?$/.test(e.getAttribute('begin') || '0'), show: /^(opacity|stroke-dashoffset)$/.test(e.getAttribute('attributeName') || '') }; });
    if (an.some(a => !a.ok)) return; const one = an.filter(a => !a.loop), end = Math.max(0, ...one.map(a => a.b + a.d)); if (end <= 2.6) return;
    const k = Math.max(2.6 / end, one.some(a => !a.show && a.d >= 1.5) ? .75 : .3);
    an.forEach(a => { a.e.setAttribute('begin', (a.b * k).toFixed(2) + 's'); if (!a.loop && a.d) a.e.setAttribute('dur', Math.max(.18, a.d * k).toFixed(2) + 's'); }); };
  /* 所有元件畫好後共用的收尾（sbe/sb.js renderPanel0 呼叫）：
     1. 12～15 級的小標籤放大一點（平板上看不清楚）；擠到別的字會由重疊檢查挪開
     2. 分段出場的元件加快到齊
     3. 裡面寫字的黑框白底節點（樹、圖、陣列格、狀態機、二分搜尋…）換成和流程圖、步驟同一套：淡色底、柔和的邊 */
  const lumH = c => { let m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) { const q = /^#([0-9a-f]{3})$/i.exec(c || ''); if (!q) return c === 'white' ? 255 : c === 'black' ? 0 : null; m = [0, q[1].replace(/./g, z => z + z)]; } const n = parseInt(m[1], 16); return .3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255); };
  const KEEPBOX = /circuit|logic|gate|ckt|flipflop|lab|scene|kin|music|staff|rubik|solid|fold|clock|ruler|dice|protractor|coin|shading|hatching|proportion|poem|blocks|lewis|atom|orbital|mol|svg/;
  const softBox = (sv, kind) => { if (KEEPBOX.test(kind) || sv.classList.contains('realc')) return; const T0 = [...sv.querySelectorAll('text')].map(t => [t, +t.getAttribute('x'), +t.getAttribute('y')]);
    sv.querySelectorAll('rect,circle,ellipse').forEach(e => { const st = lumH(e.getAttribute('stroke')), fl = e.getAttribute('fill'), lf = lumH(fl); if (st == null || st > 70 || e.closest('defs,marker,clipPath') || +e.getAttribute('stroke-width') < 1.4) return; const none = !fl || fl === 'none'; if (!none && (lf == null || lf < 200)) return;
      const n = k => +e.getAttribute(k) || 0, B = e.tagName === 'rect' ? [n('x'), n('y'), n('width'), n('height')] : (r => [n('cx') - r[0], n('cy') - r[1], 2 * r[0], 2 * r[1]])(e.tagName === 'circle' ? [n('r'), n('r')] : [n('rx'), n('ry')]); if (B[2] > 330 || B[3] > 200) return;
      if (!T0.some(([t, x, y]) => t.parentNode === e.parentNode && x >= B[0] && x <= B[0] + B[2] && y >= B[1] && y <= B[1] + B[3] + 2)) return;
      e.setAttribute('stroke', '#aebfe0'); e.setAttribute('stroke-width', Math.min(2, +e.getAttribute('stroke-width') || 2)); if (!none && lf > 252) e.setAttribute('fill', '#f3f7fe');
      e.querySelectorAll('animate').forEach(a => { const k = a.getAttribute('attributeName'); if (k === 'stroke' || k === 'fill') ['values', 'from', 'to'].forEach(q => { const v = a.getAttribute(q); if (v) a.setAttribute(q, v.split(';').map(c => { const l = lumH(c.trim()); return k === 'stroke' ? (l != null && l < 70 ? '#aebfe0' : c) : (l != null && l > 252 ? '#f3f7fe' : c); }).join(';')); }); });
      if (e.tagName === 'rect' && !+e.getAttribute('rx') && B[2] < 200 && !/table|kmap|truth|grid|heap|array|matrix|stack|queue|memory|cell/.test(kind)) e.setAttribute('rx', 6); }); };
  SB.post = (sv, kind) => { if (sv && sv.querySelectorAll && String(sv.tagName).toLowerCase() === 'svg' && !sv.dataset.posted) try { softBox(sv, String(kind)); } catch (e) { console.warn('softBox', e); }
    if (!sv || !sv.querySelectorAll || String(sv.tagName).toLowerCase() !== 'svg' || !sv.getAttribute('data-fixed') || sv.dataset.posted) return; sv.dataset.posted = 1;
    if (!/^(dcsolve|gramschmidt)$/.test(kind)) sv.querySelectorAll('text').forEach(t => { const f = +t.getAttribute('font-size'); if (f >= 11 && f < 16.5) t.setAttribute('font-size', Math.min(16.5, f * 1.15).toFixed(1)); });
    pace(sv); };
  /* 座標框：回傳 X(v)、Y(v) 換算；log:true 時 x 是對數刻度 */
  const axes = (sv, o) => { const { x, y, w, h, xr, yr, k } = o, lg = !!o.log, L = v => lg ? Math.log10(v) : v;
    const X = v => x + (L(v) - L(xr[0])) / (L(xr[1]) - L(xr[0])) * w, Y = v => y + h - (v - yr[0]) / (yr[1] - yr[0]) * h;
    const g = el('g', { 'data-k': k + ':ax' }, sv), gc = '#e4e4ea';
    if (lg) { for (let e = Math.floor(L(xr[0])); e <= Math.ceil(L(xr[1])); e++) { const v = Math.pow(10, e); if (v >= xr[0] * .999 && v <= xr[1] * 1.001) { el('line', { x1: X(v), x2: X(v), y1: y, y2: y + h, stroke: gc, 'stroke-width': 1.2 }, g); if (o.xt !== false) txt(g, o.xfmt ? o.xfmt(v) : (e >= -2 && e <= 3 ? String(v) : '10' + sup(e)), X(v), y + h + 20, { size: 14, fill: SUB }); }
        for (let m = 2; m < 10; m++) { const u = m * v; if (u > xr[0] && u < xr[1]) el('line', { x1: X(u), x2: X(u), y1: y, y2: y + h, stroke: gc, 'stroke-width': .6 }, g); } } }
    else (o.xticks || []).forEach(v => { el('line', { x1: X(v), x2: X(v), y1: y, y2: y + h, stroke: gc, 'stroke-width': 1 }, g); if (o.xt !== false) txt(g, o.xfmt ? o.xfmt(v) : f2(v), X(v), y + h + 20, { size: 14, fill: SUB }); });
    (o.yticks || []).forEach(v => { el('line', { x1: x, x2: x + w, y1: Y(v), y2: Y(v), stroke: gc, 'stroke-width': 1 }, g); txt(g, o.yfmt ? o.yfmt(v) : f2(v), x - 8, Y(v) + 5, { size: 14, fill: SUB, anchor: 'end' }); });
    el('rect', { x, y, width: w, height: h, fill: 'none', stroke: '#b9b9c2', 'stroke-width': 1.2, rx: 3 }, g);
    if (o.zero && yr[0] < 0 && yr[1] > 0) el('line', { x1: x, x2: x + w, y1: Y(0), y2: Y(0), stroke: '#9a9aa3', 'stroke-width': 1.4 }, g);
    if (o.xl) txt(g, o.xl, x + w, y + h + 40, { size: 15, fill: SUB, anchor: 'end', weight: 600 });
    if (o.yl) txt(g, o.yl, x + 4, y - 10, { size: 15, fill: SUB, anchor: 'start', weight: 600 });
    return { X, Y, g }; };
  const niceTicks = (a, b, n) => { const span = b - a || 1, st0 = span / (n || 5), mg = Math.pow(10, Math.floor(Math.log10(st0))), st = [1, 2, 2.5, 5, 10].map(m => m * mg).find(s => s >= st0) || st0, out = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) out.push(+v.toFixed(10)); return out; };

  /* ======== 多項式與複數（自動控制、電路共用）======== */
  const C = { add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]], mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1] || 1e-300; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, abs: a => Math.hypot(a[0], a[1]) };
  /* 多項式＝係數陣列，最高次在前：s²+3s+2 → [1,3,2] */
  const P = { trim: p => { let i = 0; while (i < p.length - 1 && Math.abs(p[i]) < 1e-12) i++; return p.slice(i); },
    add: (a, b) => { const n = Math.max(a.length, b.length), A = Array(n - a.length).fill(0).concat(a), B = Array(n - b.length).fill(0).concat(b); return P.trim(A.map((v, i) => v + B[i])); },
    mul: (a, b) => { const r = Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; })); return P.trim(r); },
    scale: (a, k) => a.map(v => v * k), pow: (a, n) => { let r = [1]; for (let i = 0; i < n; i++) r = P.mul(r, a); return r; },
    evalC: (p, z) => p.reduce((acc, c) => C.add(C.mul(acc, z), [c, 0]), [0, 0]),
    roots: p => { p = P.trim(p); const n = p.length - 1; if (n < 1) return []; const a = p.map(v => v / p[0]); let z = Array.from({ length: n }, (_, i) => { const t = 2 * Math.PI * i / n + .4; return [.9 * Math.cos(t) * (1 + Math.abs(a[n]) ** (1 / n)), .9 * Math.sin(t) * (1 + Math.abs(a[n]) ** (1 / n))]; });
      for (let it = 0; it < 500; it++) { let mv = 0; z = z.map((zi, i) => { let den = [1, 0]; z.forEach((zj, j) => { if (j !== i) den = C.mul(den, C.sub(zi, zj)); }); const d = C.div(P.evalC(a, zi), den); mv = Math.max(mv, C.abs(d)); return C.sub(zi, d); }); if (mv < 1e-13) break; }
      return z.map(r => [Math.abs(r[0]) < 1e-9 ? 0 : r[0], Math.abs(r[1]) < 1e-7 ? 0 : r[1]]).sort((u, v) => u[0] - v[0] || u[1] - v[1]); },
    str: (p, v) => { v = v || 's'; p = P.trim(p); const n = p.length - 1; let s = ''; p.forEach((c, i) => { const e = n - i; if (Math.abs(c) < 1e-12) return; const a = Math.abs(c), sg = c < 0 ? ' − ' : (s ? ' + ' : ''), cs = (a === 1 && e > 0) ? '' : f2(a); s += (s ? sg : (c < 0 ? '−' : '')) + cs + (e > 0 ? v + (e > 1 ? sup(e) : '') : ''); }); return s || '0'; } };
  /* 解析 "10/(s(s+2)(s+5))"、"(s+1)/(s^2+2s+5)"、"K/(s+1)" 這種式子 → {num,den}（K 用 k 參數代入） */
  const parseTF = (src, K) => { const s0 = String(src || '').replace(/\s+/g, '').replace(/[·×*]/g, '*').replace(/[−–]/g, '-').replace(/^[A-Za-z]+\(s\)=/, '');
    let i = 0, s = s0; const peek = () => s[i];
    const expr = () => { let r = term(); while (peek() === '+' || peek() === '-') { const op = s[i++]; const t = term(); r = op === '+' ? R2.add(r, t) : R2.add(r, R2.neg(t)); } return r; };
    const term = () => { let r = power(); for (;;) { const c = peek(); if (c === '*') { i++; r = R2.mul(r, power()); } else if (c === '/') { i++; r = R2.div(r, power()); } else if (c === '(' || c === 's' || c === 'K' || c === 'k' || (c && /[0-9.]/.test(c) && /[s)]/.test(s[i - 1] || ''))) r = R2.mul(r, power()); else break; } return r; };
    const power = () => { let b = atom(); if (peek() === '^') { i++; let n = ''; while (/[0-9]/.test(peek() || '')) n += s[i++]; b = R2.pow(b, +n || 1); } return b; };
    const atom = () => { const c = peek(); if (c === '-') { i++; return R2.neg(atom()); } if (c === '(') { i++; const r = expr(); if (peek() === ')') i++; return r; } if (c === 's') { i++; return { n: [1, 0], d: [1] }; } if (c === 'K' || c === 'k') { i++; return { n: [K == null ? 1 : K], d: [1] }; }
      let m = ''; while (/[0-9.eE]/.test(peek() || '')) m += s[i++]; if (!m) { i++; return { n: [1], d: [1] }; } return { n: [+m], d: [1] }; };
    const R2 = { add: (a, b) => ({ n: P.add(P.mul(a.n, b.d), P.mul(b.n, a.d)), d: P.mul(a.d, b.d) }), mul: (a, b) => ({ n: P.mul(a.n, b.n), d: P.mul(a.d, b.d) }), div: (a, b) => ({ n: P.mul(a.n, b.d), d: P.mul(a.d, b.n) }), neg: a => ({ n: P.scale(a.n, -1), d: a.d }), pow: (a, k) => ({ n: P.pow(a.n, k), d: P.pow(a.d, k) }) };
    try { const r = expr(); return r; } catch (e) { return { n: [1], d: [1, 1] }; } };
  /* 從參數拿到轉移函數：tf 字串｜num/den 陣列｜zeros/poles/k｜wn+zeta（標準二階）｜tau（一階）｜R,L,C（串聯 RLC 電容電壓） */
  const getTF = p => { if (p.tf || p.G || p.H || p.expr) return parseTF(p.tf || p.G || p.expr || p.H, p.K != null ? num(p.K) : null);
    if (p.num || p.den) return { n: arr(p.num || [1]).map(num), d: arr(p.den || [1, 1]).map(num) };
    if (p.poles || p.zeros) { let n = [1], d = [1]; arr(p.zeros).forEach(z => { n = P.mul(n, [1, -num(z)]); }); arr(p.poles).forEach(z => { d = P.mul(d, [1, -num(z)]); }); return { n: P.scale(n, p.k != null ? num(p.k) : p.K != null ? num(p.K) : 1), d }; }
    if (p.R != null && p.L != null && p.C != null) { const L = num(p.L), Cc = num(p.C), Rr = num(p.R); return { n: [1], d: [L * Cc, Rr * Cc, 1] }; }
    if (p.wn != null || p.zeta != null) { const w = num(p.wn || 1), z = num(p.zeta != null ? p.zeta : .5), k = p.K != null ? num(p.K) : 1; return { n: [k * w * w], d: [1, 2 * z * w, w * w] }; }
    if (p.tau != null) { const k = p.K != null ? num(p.K) : 1; return { n: [k], d: [num(p.tau), 1] }; }
    return { n: [1], d: [1, 2 * .4, 1] }; };
  const tfStr = tf => { const N = P.str(tf.n), D = P.str(tf.d); return D === '1' ? N : (tf.n.length > 1 ? '(' + N + ')' : N) + ' / (' + D + ')'; };
  /* 步階響應：可控標準式狀態空間＋RK4（任何真分式都能模擬） */
  const stepResp = (tf, tEnd, N) => { let n = P.trim(tf.n), d = P.trim(tf.d); const a0 = d[0]; d = d.map(v => v / a0); n = n.map(v => v / a0); const ord = d.length - 1; if (ord < 1) return Array.from({ length: N + 1 }, (_, i) => [i * tEnd / N, n[n.length - 1] / (d[0] || 1)]);
    const b = Array(ord + 1 - n.length).fill(0).concat(n), D0 = b[0], cc = []; for (let i = 1; i <= ord; i++) cc.push(b[i] - D0 * d[i]);
    const f = (x) => { const dx = Array(ord).fill(0); for (let i = 0; i < ord - 1; i++) dx[i] = x[i + 1]; let s = 1; for (let i = 0; i < ord; i++) s -= d[ord - i] * x[i]; dx[ord - 1] = s; return dx; };
    const out = (x) => { let y = D0; for (let i = 0; i < ord; i++) y += cc[ord - 1 - i] * x[i]; return y; };
    let x = Array(ord).fill(0); const h = tEnd / N, sub = 8, hh = h / sub, res = [[0, out(x)]];
    for (let k = 1; k <= N; k++) { for (let j = 0; j < sub; j++) { const k1 = f(x), k2 = f(x.map((v, i) => v + hh / 2 * k1[i])), k3 = f(x.map((v, i) => v + hh / 2 * k2[i])), k4 = f(x.map((v, i) => v + hh * k3[i])); x = x.map((v, i) => v + hh / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); } res.push([k * h, out(x)]); }
    return res; };
  const dcGain = tf => { const n = P.trim(tf.n), d = P.trim(tf.d), dn = d[d.length - 1]; return Math.abs(dn) < 1e-12 ? Infinity : n[n.length - 1] / dn; };
  const slowest = tf => { const r = P.roots(tf.d); if (!r.length) return 1; const re = Math.max(...r.map(z => z[0])); return re < -1e-9 ? -1 / re : null; };
  window.__CTRL = { P, C, parseTF, getTF, stepResp };

  /* ---------- rref：高斯消去法。模型自己算列運算最容易算錯分數 → 引擎用分數精確算，每一步列運算、軸元、結果（唯一解／無限多解／無解）都由引擎決定 ---------- */
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const Fr = (n, d) => { d = d == null ? 1 : d; if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
  const toFr = v => { if (Array.isArray(v)) return Fr(v[0], v[1]); const s = String(v).trim(); if (/^-?\d+\s*\/\s*-?\d+$/.test(s)) { const [a, b] = s.split('/').map(Number); return Fr(a, b); } const x = num(v); for (let d = 1; d <= 1000; d++) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-9) return Fr(n, d); } return [x, 1]; };
  const FA = { add: (a, b) => Fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]), sub: (a, b) => Fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]), mul: (a, b) => Fr(a[0] * b[0], a[1] * b[1]), div: (a, b) => Fr(a[0] * b[1], a[1] * b[0]), z: a => a[0] === 0, s: a => a[1] === 1 ? String(a[0]).replace('-', '−') : (a[0] < 0 ? '−' : '') + Math.abs(a[0]) + '/' + a[1] };
  R.rref = async p => {
    const sv = el('svg', {}), small = ph(); let M = arr(p.rows || p.matrix || p.m || p.A).map(r => arr(r).map(toFr)); if (!M.length) M = [[1, 2, 3], [2, 5, 7]].map(r => r.map(toFr));
    if (p.b) { const b = arr(p.b); M = M.map((r, i) => r.concat([toFr(b[i] != null ? b[i] : 0)])); }
    const rows = M.length, cols = Math.max(...M.map(r => r.length)); M = M.map(r => r.concat(Array(cols - r.length).fill([0, 1])));
    const aug = p.aug != null ? !!p.aug : !!p.b, nv = aug ? cols - 1 : cols, mode = String(p.mode || 'rref'), vars = arr(p.vars).length ? arr(p.vars).map(String) : (nv <= 4 ? ['x', 'y', 'z', 'w'].slice(0, nv) : Array.from({ length: nv }, (_, i) => 'x' + subs(i + 1)));
    const RN = i => 'R' + subs(i + 1), steps = [{ M: M.map(r => r.slice()), op: '原矩陣', piv: null }]; let r0 = 0; const pivCols = [];
    for (let c = 0; c < nv && r0 < rows; c++) {
      let pr = -1; for (let r = r0; r < rows; r++) if (!FA.z(M[r][c])) { pr = r; break; } if (pr < 0) continue;
      if (pr !== r0) { [M[pr], M[r0]] = [M[r0], M[pr]]; steps.push({ M: M.map(r => r.slice()), op: `${RN(r0)} ↔ ${RN(pr)}`, piv: [r0, c] }); }
      const pv = M[r0][c]; if (mode === 'rref' && !(pv[0] === 1 && pv[1] === 1)) { M[r0] = M[r0].map(v => FA.div(v, pv)); steps.push({ M: M.map(r => r.slice()), op: `${RN(r0)} ÷ ${FA.s(pv)}`.replace('÷ −', '÷ (−') + (pv[0] < 0 ? ')' : ''), piv: [r0, c] }); }
      const ops = []; for (let r = 0; r < rows; r++) { if (r === r0 || (mode !== 'rref' && r < r0) || FA.z(M[r][c])) continue; const f = FA.div(M[r][c], M[r0][c]); M[r] = M[r].map((v, j) => FA.sub(v, FA.mul(f, M[r0][j]))); const fa = [Math.abs(f[0]), f[1]], fs = fa[0] === 1 && fa[1] === 1 ? '' : FA.s(fa); ops.push(`${RN(r)} ${f[0] < 0 ? '+' : '−'} ${fs}${RN(r0)}`); }
      if (ops.length) steps.push({ M: M.map(r => r.slice()), op: ops.join('，'), piv: [r0, c] });
      pivCols.push(c); r0++; }
    /* 結果判讀 */
    let verdict = ''; if (aug) { const bad = M.some(r => r.slice(0, nv).every(FA.z) && !FA.z(r[nv])); if (bad) verdict = '出現 0 = 非零 → 無解（矛盾）';
      else if (pivCols.length < nv) verdict = `軸元 ${pivCols.length} 個 < 未知數 ${nv} 個 → 無限多解（自由變數 ${vars.filter((_, j) => !pivCols.includes(j)).join('、')}）`;
      else if (mode === 'rref') verdict = '唯一解：' + pivCols.map((c, i) => `${vars[c]} = ${FA.s(M[i][nv])}`).join('，'); else verdict = `軸元 ${pivCols.length} 個 = 未知數個數 → 唯一解（往回代入）`; }
    else verdict = `rank = ${pivCols.length}` + (rows === cols ? (pivCols.length === rows ? '（可逆）' : '（不可逆，det = 0）') : '');
    /* 排版：每一步一個小矩陣，中間箭頭上寫列運算；最多 8 步，太多就只留最後 8 步 */
    let S = steps; const maxS = p.upto != null ? Math.max(1, Math.round(num(p.upto)) + 1) : 99; S = S.slice(0, maxS); const keep = small ? 6 : 8; const cut = S.length > keep ? S.length - keep : 0; if (cut) S = [S[0]].concat(S.slice(cut + 1));
    const cw = Math.max(...S.map(s => Math.max(...s.M.flat().map(v => FA.s(v).length)))) * 10 + 22, ch = 34, mw = cols * cw + (aug ? 10 : 0) + 20, mh = rows * ch + 10;
    const opW = Math.max(110, ...S.slice(1).map(s => Math.min(220, s.op.length * 11))), per = small ? ((mw + opW + 30) * 2 - opW < AW() - 20 ? 2 : 1) : (mw + opW + 40) * 3 < 1100 ? 3 : 2, gx = mw + opW + 20, gy = mh + 70, T0 = .25, dt = +(p.step || (S.length > 5 ? .6 : .85));
    S.forEach((s, i) => { const row = Math.floor(i / per), colI = i % per, x0 = colI * gx + (colI ? 0 : 0), y0 = row * gy + 30, g = el('g', { 'data-k': 'rr:m' + i }, sv), b = T0 + i * dt;
      if (i) { const ax0 = colI ? x0 - opW - 12 : -1, ay = y0 + mh / 2; if (colI) { const a = arrow(g, ax0 + 4, ay, x0 - 10, ay, ORG, 2.2); fadeIn(a, b - .2); T(g, s.op, (ax0 + x0) / 2 - 4, ay - 12, { size: 14, weight: 700, fill: ORG, begin: b - .2 }); } else T(g, '→ ' + s.op, x0, y0 - 10, { size: 14, weight: 700, fill: ORG, anchor: 'start', begin: b - .2 }); }
      const bk = (x, dir) => el('path', { d: `M${x + dir * 8},${y0} L${x},${y0} L${x},${y0 + mh} L${x + dir * 8},${y0 + mh}`, fill: 'none', stroke: INK, 'stroke-width': 2 }, g); bk(x0, 1); bk(x0 + mw, -1);
      if (aug) el('line', { x1: x0 + 10 + nv * cw + 5, x2: x0 + 10 + nv * cw + 5, y1: y0 + 4, y2: y0 + mh - 4, stroke: SUB, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, g);
      s.M.forEach((r, ri) => r.forEach((v, cj) => { const xx = x0 + 10 + cj * cw + cw / 2 + (aug && cj >= nv ? 10 : 0), yy = y0 + 5 + ri * ch + ch / 2 + 6, hot = s.piv && s.piv[0] === ri && s.piv[1] === cj;
        if (hot) el('rect', { x: xx - cw / 2 + 2, y: yy - 21, width: cw - 4, height: 28, rx: 7, fill: soft(ORG, .2) }, g);
        txt(g, FA.s(v), xx, yy, { size: 18, weight: hot ? 800 : 500, fill: hot ? ORG : INK }); }));
      if (i === 0) T(g, cut ? `（中間省略 ${cut} 步）` : '', x0, y0 + mh + 22, { size: 13, fill: SUB, anchor: 'start' });
      if (i) fadeIn(g, b); });
    const nr = Math.ceil(S.length / per), W0 = Math.min(S.length, per) * gx - opW - 20, yv = nr * gy + 18;
    const vt = T(sv, verdict, 0, yv, { size: 18, weight: 700, fill: /無解/.test(verdict) ? RED : GRN, anchor: 'start', begin: T0 + S.length * dt, k: 'rr:v' });
    if (p.note) T(sv, p.note, 0, yv + 28, { size: 15, fill: SUB, anchor: 'start', k: 'rr:n' }); void vt;
    return fin(sv, Math.max(W0, verdict.length * 17), yv + (p.note ? 40 : 14)); };

  /* ---------- step：步階響應（自動控制、RC／RL／RLC 暫態）。一階 tau、二階 wn+zeta、串聯 RLC、或任何轉移函數 tf；
     zetas 給多個阻尼比會疊在一起比較。最大超越量、峰值時間、上升時間、2% 安定時間都從算出的曲線量（不是背公式） ---------- */
  R.step = async p => {
    const sv = el('svg', {}), small = ph(), Wd = Math.min(small ? AW() - 60 : 620, 660), Hd = small ? 250 : 290, x0 = 56, y0 = 14;
    let list = []; if (Array.isArray(p.zetas)) list = p.zetas.map(z => ({ tf: getTF({ ...p, zeta: num(z), zetas: null }), label: 'ζ = ' + num(z) }));
    else if (Array.isArray(p.items)) list = p.items.map((q, i) => ({ tf: getTF(q), label: q.label || ('#' + (i + 1)) }));
    else list = [{ tf: getTF(p), label: p.label || '' }];
    list = list.slice(0, 5);
    let tEnd = num(p.t || p.tEnd || 0); if (!tEnd) { const sl = list.map(q => slowest(q.tf)).filter(v => v); tEnd = sl.length ? Math.max(...sl) * 6 : 10; }
    const N = 300, data = list.map(q => stepResp(q.tf, tEnd, N)); const ys = data.flat().map(d => d[1]).filter(isFinite), ymax = Math.max(...ys, 1e-9), ymin = Math.min(0, ...ys);
    const yr = [ymin < -1e-6 ? ymin * 1.1 : 0, ymax * 1.18], A = axes(sv, { x: x0, y: y0, w: Wd, h: Hd, xr: [0, tEnd], yr, xticks: niceTicks(0, tEnd, small ? 4 : 6), yticks: niceTicks(yr[0], yr[1], 5), xl: p.xl || 't (s)', yl: p.yl || 'y(t)', k: 'st', zero: true });
    const dur = +(p.dur || 2.2), one = list.length === 1; let info = [];
    data.forEach((d, i) => { const c = one ? BLUE : PAL[i % PAL.length], pa = el('path', { d: pathD(d.map(q => [A.X(q[0]), A.Y(Math.max(yr[0], Math.min(yr[1], q[1])))])), fill: 'none', stroke: c, 'stroke-width': 3, 'stroke-linejoin': 'round', 'data-k': 'st:c' + i }, sv); drawIn(pa, .3 + i * .35, dur);
      const fv = dcGain(list[i].tf), fvOk = isFinite(fv) && Math.abs(d[N][1] - fv) < Math.abs(fv) * .05 + 1e-6, pk = d.reduce((m, q) => q[1] > m[1] ? q : m, d[0]);
      const Mp = fvOk && fv > 0 ? Math.max(0, (pk[1] - fv) / fv * 100) : null; let tr = null, ts = null; if (fvOk && fv) { const a = d.find(q => q[1] >= .1 * fv), b = d.find(q => q[1] >= .9 * fv); if (a && b) tr = b[0] - a[0]; for (let k = N; k >= 0; k--) if (Math.abs(d[k][1] - fv) > .02 * Math.abs(fv)) { ts = d[Math.min(N, k + 1)][0]; break; } }
      info.push({ c, fv, fvOk, pk, Mp, tr, ts, label: list[i].label });
      if (!one) { const lx = x0 + Wd - 118, ly = y0 + 22 + i * 22, lg = el('g', { 'data-k': 'st:l' + i }, sv); el('line', { x1: lx, x2: lx + 22, y1: ly - 5, y2: ly - 5, stroke: c, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, lg); txt(lg, list[i].label, lx + 30, ly, { size: 14, weight: 700, fill: c, anchor: 'start' }); fadeIn(lg, .3 + i * .35); } });
    const I = info[0], bAt = .3 + dur;
    if (one && I.fvOk) { el('line', { x1: x0, x2: x0 + Wd, y1: A.Y(I.fv), y2: A.Y(I.fv), stroke: GRN, 'stroke-width': 1.4, 'stroke-dasharray': '6 4', 'data-k': 'st:fv' }, sv); T(sv, '終值 ' + f2(I.fv), x0 + Wd - 4, A.Y(I.fv) + 18, { size: 14, fill: GRN, anchor: 'end', weight: 700, begin: bAt, k: 'st:fvt' });
      if (I.ts != null && p.band !== false) { const bd = el('rect', { x: x0, y: A.Y(I.fv * 1.02), width: Wd, height: Math.max(1, A.Y(I.fv * .98) - A.Y(I.fv * 1.02)), fill: soft(GRN, .18), 'data-k': 'st:bd' }, sv); fadeIn(bd, bAt); const l = el('line', { x1: A.X(I.ts), x2: A.X(I.ts), y1: y0, y2: y0 + Hd, stroke: TEAL, 'stroke-width': 1.4, 'stroke-dasharray': '4 4', 'data-k': 'st:ts' }, sv); fadeIn(l, bAt + .3); T(sv, 'tₛ ≈ ' + (+I.ts.toPrecision(2)) + ' s', A.X(I.ts) + 5, y0 + Hd - 8, { size: 14, fill: TEAL, anchor: 'start', weight: 700, begin: bAt + .3, k: 'st:tst' }); }
      if (I.Mp != null && I.Mp > .5) { const cx = A.X(I.pk[0]), cy = A.Y(I.pk[1]); const d0 = el('circle', { cx, cy, r: 5.5, fill: ORG, 'data-k': 'st:pk' }, sv); fadeIn(d0, bAt + .5); const l = el('line', { x1: cx, x2: cx, y1: cy, y2: y0 + Hd, stroke: ORG, 'stroke-width': 1.2, 'stroke-dasharray': '3 4', 'data-k': 'st:tp' }, sv); fadeIn(l, bAt + .5); T(sv, `Mₚ = ${f2(I.Mp, 1)}%　tₚ ≈ ${+I.pk[0].toPrecision(2)} s`, cx + 9, cy - 8, { size: 14, fill: ORG, anchor: 'start', weight: 700, begin: bAt + .5, k: 'st:mp' }); } }
    /* 下方說明：系統式子與量測結果 */
    let line1 = '', line2 = p.note || ''; const z = p.zeta != null ? num(p.zeta) : null;
    if (p.R != null && p.L != null && p.C != null) { const wn = 1 / Math.sqrt(num(p.L) * num(p.C)), zz = num(p.R) / 2 * Math.sqrt(num(p.C) / num(p.L)); line1 = `串聯 RLC：ωₙ = 1/√(LC) = ${f2(wn)} rad/s，ζ = (R/2)√(C/L) = ${f2(zz)}`; if (!line2) line2 = zz < 1 ? 'ζ < 1 欠阻尼：會衝過頭再來回振盪' : zz === 1 ? 'ζ = 1 臨界阻尼：最快且不超越' : 'ζ > 1 過阻尼：慢慢爬上去、不振盪'; }
    else if (one && p.tau != null) { line1 = `一階系統 τ = ${f2(num(p.tau))} s：到 63.2% 要 1τ，約 5τ（${f2(5 * num(p.tau))} s）幾乎到終值`; const t1 = num(p.tau); if (t1 <= tEnd) { const yy = .632 * I.fv; const d1 = el('circle', { cx: A.X(t1), cy: A.Y(yy), r: 5.5, fill: ORG, 'data-k': 'st:tau' }, sv); fadeIn(d1, bAt); T(sv, `t = τ，63.2%`, A.X(t1) + 9, A.Y(yy) + 18, { size: 14, fill: ORG, anchor: 'start', weight: 700, begin: bAt, k: 'st:taut' }); } }
    else if (one && z != null) line1 = `二階系統 ωₙ = ${f2(num(p.wn || 1))}，ζ = ${f2(z)}` + (z < 1 ? `：理論 Mₚ = e^(−πζ/√(1−ζ²)) = ${f2(Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) * 100, 1)}%` : z === 1 ? '：臨界阻尼' : '：過阻尼');
    else if (one) line1 = 'G(s) = ' + tfStr(list[0].tf) + (I.tr != null ? `　上升時間 tᵣ ≈ ${f2(I.tr)} s` : '');
    else line1 = list.length && p.zetas ? 'ζ 越小，衝得越高、振盪越久；ζ ≥ 1 就不再超越' : '';
    if (one && !I.fvOk) line2 = line2 || '輸出沒有趨近定值 → 系統不穩定（有極點在右半平面或虛軸上）';
    T(sv, line1, x0, y0 + Hd + 64, { size: small ? 13 : 15, weight: 700, fill: INK, anchor: 'start', k: 'st:t1' }); if (line2) T(sv, line2, x0, y0 + Hd + 88, { size: small ? 13 : 14, fill: SUB, anchor: 'start', k: 'st:t2' });
    return fin(sv, x0 + Wd + 10, y0 + Hd + 98, -4, 0); };

  /* ---------- bode：波德圖（大小 dB＋相位），轉移函數由引擎算真實曲線與漸近線、標轉角頻率、斜率、−3 dB 頻寬 ---------- */
  R.bode = async p => {
    const sv = el('svg', {}), small = ph(), Wd = Math.min(small ? AW() - 70 : 600, 640), Hm = small ? 150 : 175, Hp = small ? 110 : 125, x0 = 62, y0 = 14;
    let tf; if (p.filter || p.type) { const ty = String(p.filter || p.type), wc = p.fc != null ? 2 * Math.PI * num(p.fc) : p.R != null && p.C != null ? 1 / (num(p.R) * num(p.C)) : p.wc != null ? num(p.wc) : 1000; tf = /high/.test(ty) ? { n: [1 / wc, 0], d: [1 / wc, 1] } : /band/.test(ty) ? { n: [2 * .5 / wc, 0], d: [1 / wc / wc, 2 * .5 / wc, 1] } : { n: [1], d: [1 / wc, 1] }; } else tf = getTF(p);
    const hz = !!(p.hz || p.fc != null), U = hz ? 2 * Math.PI : 1, xf = v => v >= 1e6 ? (v / 1e6) + 'M' : v >= 1000 ? (v / 1000) + 'k' : String(+v.toPrecision(3));
    /* 橫軸用顯示單位 x（Hz 或 rad/s），算的時候 ω = U·x；格線落在整數十倍 */
    const z = P.roots(tf.n).map(r => C.abs(r) / U), pl = P.roots(tf.d).map(r => C.abs(r) / U), brk = z.concat(pl).filter(v => v > 1e-12);
    const lo = p.from != null ? num(p.from) : brk.length ? Math.pow(10, Math.floor(Math.log10(Math.min(...brk))) - 1) : .01, hi = p.to != null ? num(p.to) : brk.length ? Math.pow(10, Math.ceil(Math.log10(Math.max(...brk) * 1.0001)) + 1) : 100;
    const Hx = x => C.div(P.evalC(tf.n, [0, U * x]), P.evalC(tf.d, [0, U * x]));
    const N = 240, pts = []; let prev = null, off = 0; for (let i = 0; i <= N; i++) { const w = lo * Math.pow(hi / lo, i / N), H = Hx(w); let ang = Math.atan2(H[1], H[0]) * 180 / Math.PI; if (prev != null) { while (ang + off - prev > 180) off -= 360; while (ang + off - prev < -180) off += 360; } ang += off; prev = ang; pts.push([w, 20 * Math.log10(C.abs(H) || 1e-12), ang]); }
    const mags = pts.map(q => q[1]), mmax = Math.ceil(Math.max(...mags) / 20) * 20 + 10, mmin = Math.max(Math.floor(Math.min(...mags) / 20) * 20, mmax - 120), phs = pts.map(q => q[2]), pmax = Math.ceil(Math.max(...phs) / 45) * 45, pmin = Math.floor(Math.min(...phs) / 45) * 45;
    const A1 = axes(sv, { x: x0, y: y0, w: Wd, h: Hm, xr: [lo, hi], yr: [mmin, mmax], log: true, xt: false, yticks: niceTicks(mmin, mmax, 4), yl: '|H| (dB)', k: 'bd1' });
    const pr = [pmin === pmax ? pmin - 45 : pmin, pmax === pmin ? pmax + 45 : pmax], y2 = y0 + Hm + 30, A2 = axes(sv, { x: x0, y: y2, w: Wd, h: Hp, xr: [lo, hi], yr: pr, log: true, xfmt: xf, yticks: (pr[1] - pr[0] <= 180 ? [pr[0], (pr[0] + pr[1]) / 2, pr[1]] : niceTicks(pr[0], pr[1], 3)), xl: hz ? 'f (Hz)' : 'ω (rad/s)', yl: '相位 (°)', k: 'bd2' });
    const kz = P.roots(tf.n).filter(r => C.abs(r) < 1e-9).length, kp = P.roots(tf.d).filter(r => C.abs(r) < 1e-9).length;
    const asy = w => { const H = Hx(lo * 1e-3); let base = 20 * Math.log10(C.abs(H)) + (kz - kp) * 20 * Math.log10(w / (lo * 1e-3)); z.filter(v => v > 1e-9).forEach(c => { if (w > c) base += 20 * Math.log10(w / c); }); pl.filter(v => v > 1e-9).forEach(c => { if (w > c) base -= 20 * Math.log10(w / c); }); return base; };
    const ap = []; for (let i = 0; i <= N; i++) { const w = lo * Math.pow(hi / lo, i / N); ap.push([A1.X(w), A1.Y(Math.max(mmin, Math.min(mmax, asy(w))))]); }
    if (p.asymptote !== false) { const a = el('path', { d: pathD(ap), fill: 'none', stroke: GRY, 'stroke-width': 2, 'stroke-dasharray': '7 5', 'data-k': 'bd:as' }, sv); drawIn(a, .2, 1.2); }
    const m = el('path', { d: pathD(pts.map(q => [A1.X(q[0]), A1.Y(Math.max(mmin - 40, Math.min(mmax + 40, q[1])))])), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'bd:m', 'clip-path': clip(sv, x0, y0, Wd, Hm) }, sv); drawIn(m, .5, 1.8);
    const ph2 = el('path', { d: pathD(pts.map(q => [A2.X(q[0]), A2.Y(q[2])])), fill: 'none', stroke: ORG, 'stroke-width': 3, 'data-k': 'bd:p' }, sv); drawIn(ph2, .9, 1.8);
    /* 轉角頻率與斜率標籤 */
    const uniq = [...new Set(brk.map(v => +v.toPrecision(4)))].sort((a, b) => a - b).slice(0, 4);
    uniq.forEach((c, i) => { const xx = A1.X(c); const l = el('line', { x1: xx, x2: xx, y1: y0, y2: y2 + Hp, stroke: PUR, 'stroke-width': 1.2, 'stroke-dasharray': '3 4', 'data-k': 'bd:c' + i }, sv); fadeIn(l, 2.3 + i * .2); T(sv, (hz ? 'f' : 'ω') + 'c = ' + xf(c), xx + 4, y0 + 16 + (i % 2) * 18, { size: 13, weight: 700, fill: PUR, anchor: 'start', begin: 2.3 + i * .2, k: 'bd:ct' + i }); });
    /* 每段斜率 */
    const segs = [lo].concat(uniq, [hi]); for (let i = 0; i < segs.length - 1; i++) { const a = segs[i], b = segs[i + 1]; if (b / a < 3) continue; const mid = Math.sqrt(a * b), sl = Math.round((asy(mid * 1.5) - asy(mid / 1.5)) / Math.log10(2.25) / 10) * 10; T(sv, (sl > 0 ? '+' : sl < 0 ? '−' : '') + Math.abs(sl) + ' dB/dec', A1.X(mid), Math.max(y0 + 30, A1.Y(Math.max(mmin, Math.min(mmax, asy(mid)))) - 10), { size: 13, fill: GRY, weight: 700, begin: 2.6, k: 'bd:s' + i }); }
    /* −3 dB 頻寬（低通／帶通時） */
    const pk = Math.max(...mags), bw = pts.find((q, i) => i > 0 && pts[i - 1][1] >= pk - 3 && q[1] < pk - 3); let ln = 'H(s) = ' + tfStr(tf);
    if (p.filter || p.type) ln = (String(p.filter || p.type).includes('high') ? '高通' : String(p.filter || p.type).includes('band') ? '帶通' : '低通') + `濾波器　截止 ${hz ? 'f' : 'ω'}c = ${xf(uniq[0] || 1)}${hz ? ' Hz' : ' rad/s'}（−3 dB、相位 ${String(p.filter || p.type).includes('high') ? '+45°' : '−45°'}）`;
    if (bw && !(p.filter || p.type)) ln += `　−3 dB 在 ${hz ? 'f' : 'ω'} ≈ ${xf(bw[0])}`;
    T(sv, ln, x0, y2 + Hp + 58, { size: small ? 13 : 15, weight: 700, fill: INK, anchor: 'start', k: 'bd:t' }); if (p.note) T(sv, p.note, x0, y2 + Hp + 82, { size: 14, fill: SUB, anchor: 'start', k: 'bd:n' });
    return fin(sv, x0 + Wd + 10, y2 + Hp + (p.note ? 92 : 68), -6, 0); };

  /* ---------- blockdiag：方塊圖（回授控制系統）。forward 方塊依序串接、feedback 回授方塊、比較器正負號；
     方塊是 s 的式子時，引擎直接算出閉迴路 T(s) = G/(1 + GH)（負回授）並化成一個分式；訊號小點沿迴路流動 ---------- */
  const isTF = v => /^[0-9sSkK+\-*/^().\s·×−]+$/.test(String(v)) && /s/.test(String(v));
  R.blockdiag = async p => {
    const sv = el('svg', {}), small = ph(), fw = arr(p.forward || p.blocks || p.G || ['G(s)']).map(String).slice(0, 4), fbRaw = p.feedback != null ? p.feedback : p.H != null ? p.H : '1', fb = fbRaw === false || fbRaw === null || fbRaw === 'none' ? null : String(fbRaw), sg = String(p.sign || '-') === '+' ? '+' : '−';
    const bw = fw.map(b => Math.max(small ? 70 : 84, Math.min(240, [...b].length * (small ? 10 : 11.5) + 26))), bh = 50, gap = small ? 34 : 46, sx = 70, sr = 17, y = 70;
    let x = sx + sr + gap; const pos = fw.map((b, i) => { const r = [x, bw[i]]; x += bw[i] + gap; return r; }), xo = x + 10, Wt = xo + 60;
    const g = el('g', { 'data-k': 'bk:f' }, sv), ln = (x1, y1, x2, y2, k) => arrow(g, x1, y1, x2, y2, INK, 2, k);
    T(g, p.in || 'R(s)', 6, y - 12, { size: 16, weight: 700, anchor: 'start', fill: BLUE }); ln(6, y, sx - sr - 2, y);
    el('circle', { cx: sx, cy: y, r: sr, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g); el('line', { x1: sx - sr * .7, y1: y - sr * .7, x2: sx + sr * .7, y2: y + sr * .7, stroke: INK, 'stroke-width': 1.4 }, g); el('line', { x1: sx - sr * .7, y1: y + sr * .7, x2: sx + sr * .7, y2: y - sr * .7, stroke: INK, 'stroke-width': 1.4 }, g);
    txt(g, '+', sx - 9, y - sr - 6, { size: 17, weight: 800 }); if (fb) txt(g, sg, sx - 16, y + sr + 18, { size: 19, weight: 800, fill: RED });
    let px = sx + sr; pos.forEach(([bx, w], i) => { ln(px, y, bx - 2, y); el('rect', { x: bx, y: y - bh / 2, width: w, height: bh, rx: 8, fill: soft(BLUE, .1), stroke: BLUE, 'stroke-width': 2, 'data-k': 'bk:b' + i }, g); txt(g, fw[i], bx + w / 2, y + 6, { size: small ? 15 : 17, weight: 700, fill: INK }); px = bx + w; if (i === 0 && fb) T(g, p.err || 'E(s)', px - w - gap / 2, y - 12, { size: 13, fill: SUB }); });
    ln(px, y, Wt - 4, y); T(g, p.out || 'C(s)', Wt, y - 12, { size: 16, weight: 700, anchor: 'end', fill: GRN });
    const fy = y + 92; let loop = '';
    if (fb) { const hw = Math.max(70, Math.min(220, [...fb].length * 11.5 + 26)), hx = (sx + xo) / 2 - hw / 2; el('circle', { cx: xo, cy: y, r: 4, fill: INK }, g);
      el('polyline', { points: `${xo},${y} ${xo},${fy} ${hx + hw},${fy}`, fill: 'none', stroke: INK, 'stroke-width': 2 }, g); arrowHead(g, hx + hw + 20, fy, hx + hw + 2, fy, INK);
      el('rect', { x: hx, y: fy - bh / 2, width: hw, height: bh, rx: 8, fill: soft(ORG, .1), stroke: ORG, 'stroke-width': 2, 'data-k': 'bk:h' }, g); txt(g, fb, hx + hw / 2, fy + 6, { size: small ? 15 : 17, weight: 700 });
      el('polyline', { points: `${hx},${fy} ${sx},${fy} ${sx},${y + sr + 2}`, fill: 'none', stroke: INK, 'stroke-width': 2 }, g); arrowHead(g, sx, fy, sx, y + sr + 2, INK);
      loop = `M${sx + sr},${y} L${xo},${y} L${xo},${fy} L${sx},${fy} L${sx},${y + sr}`;
      if (p.flow !== false) { const lv = el('g', { 'data-k': 'bk:lv', 'data-late': 1 }, sv); for (let i = 0; i < 3; i++) G.mover(lv, loop, 3.6, ORG, i * 1.2, 5); } }
    /* 閉迴路公式 */
    const sym = fw.length > 1 ? fw.map(b => /[+\-]/.test(b) ? '(' + b + ')' : b).join('·') : fw[0], hs = fb && fb !== '1' ? (/[+\-]/.test(fb) ? '(' + fb + ')' : fb) : '';
    let l1 = fb ? `閉迴路 T(s) = C/R = ${sym} / (1 ${sg === '−' ? '+' : '−'} ${sym}${hs ? '·' + hs : ''})` : `串聯：T(s) = ${sym}`, l2 = p.note || '';
    if (fw.every(isTF) && (!fb || isTF(fb) || /^[0-9.]+$/.test(fb))) { try { let Gt = { n: [1], d: [1] }; fw.forEach(b => { const q = parseTF(b, p.K != null ? num(p.K) : null); Gt = { n: P.mul(Gt.n, q.n), d: P.mul(Gt.d, q.d) }; });
        let Tt = Gt; if (fb) { const H = parseTF(fb); const GH = { n: P.mul(Gt.n, H.n), d: P.mul(Gt.d, H.d) }; Tt = { n: P.mul(Gt.n, H.d), d: sg === '−' ? P.add(GH.d, GH.n) : P.add(GH.d, P.scale(GH.n, -1)) }; }
        const k = Tt.d[0]; Tt = { n: Tt.n.map(v => v / k), d: Tt.d.map(v => v / k) }; const rts = P.roots(Tt.d), st = rts.every(r => r[0] < -1e-9);
        l2 = `= ${tfStr(Tt)}　閉迴路極點 ${rts.map(r => r[1] ? `${f2(r[0], 2)}${r[1] > 0 ? '+' : '−'}${f2(Math.abs(r[1]), 2)}j` : f2(r[0], 2)).join('、')} → ${st ? '穩定' : '不穩定'}` + (p.note ? '　' + p.note : ''); window.__lastTF = Tt; } catch (e) { } }
    T(sv, l1, 0, fy + 66, { size: small ? 14 : 16, weight: 700, anchor: 'start', k: 'bk:t1', begin: .6 }); if (l2) T(sv, l2, 0, fy + 92, { size: small ? 13 : 15, fill: SUB, anchor: 'start', k: 'bk:t2', begin: .9 });
    return fin(sv, Math.max(Wt + 6, l1.length * 13), fy + 104, 0, 30); };

  /* ---------- rootlocus：根軌跡。開迴路 G(s)H(s)＝K·N/D，引擎對 K 從 0 掃到很大、解 D + K·N = 0 的根，
     一條條畫出軌跡（從極點出發、往零點或無窮遠）；算出穿越虛軸的臨界 K 與頻率；給 K 時標出當時的閉迴路極點 ---------- */
  R.rootlocus = async p => {
    const sv = el('svg', {}), small = ph(), tf = getTF({ ...p, K: 1, k: 1 }), n = P.trim(tf.n), d = P.trim(tf.d), np = d.length - 1;
    const poles = P.roots(d), zeros = P.roots(n); if (np < 1) return sv;
    /* K 從 0 掃到 10⁴：根移動太多的地方自動補點（分離點附近變化很快） */
    const sc0 = Math.max(1, ...poles.concat(zeros).map(z => C.abs(z))), rootsAt = K => K ? P.roots(P.add(d, P.scale(n, K))) : poles.slice();
    const match = (prev, rs) => { const used = new Set(); return prev.map(pz => { let best = -1, bd = 1e99; rs.forEach((r, j) => { if (used.has(j)) return; const dd = C.abs(C.sub(r, pz)); if (dd < bd) { bd = dd; best = j; } }); used.add(best); return rs[best] || pz; }); };
    const br = Array.from({ length: np }, () => []); let prev = poles.slice(), pK = 0; br.forEach((b, i) => b.push([0, prev[i]]));
    let budget = 6000; const push = (K, depth) => { const cur = match(prev, rootsAt(K)), mv = Math.max(...cur.map((z, i) => (C.abs(z) > 6 * sc0 && C.abs(prev[i]) > 6 * sc0) ? 0 : C.abs(C.sub(z, prev[i])))); budget--; if (mv > .03 * sc0 && depth < 9 && budget > 0) {   /* 跑到畫面外很遠的根（往 −∞ 的漸近線）不再細分：以前 (s+3)/(s(s+1)) 每一點都細分到底，畫 1.7 秒、SVG 740 KB */ push((pK + K) / 2, depth + 1); push(K, depth + 1); return; } prev = cur; pK = K; cur.forEach((z, i) => br[i].push([K, z])); };
    for (let i = 0; i <= 200; i++) push(Math.pow(10, -3 + i * 7 / 200), 0);
    const Ks = br[0].map(q => q[0]);
    /* 視窗：極點零點附近，往外留一些 */
    const R0 = 1.5 * Math.max(1, ...poles.concat(zeros).map(z => C.abs(z))) + 1, all = poles.concat(zeros, br.flat().map(q => q[1]).filter(z => C.abs(z) <= R0)), rx = all.map(z => z[0]), ix = all.map(z => Math.abs(z[1])), span = Math.max(2, Math.max(...rx) - Math.min(...rx));
    let xmin = Math.min(...rx) - span * .12, xmax = Math.max(Math.max(...rx) + span * .12, span * .25), ym = Math.max(...ix, 1) * 1.15;
    const Wd = Math.min(small ? AW() - 60 : 520, 560), Hd = small ? 300 : 340, ax = 44, ay = 16; if ((xmax - xmin) / (2 * ym) < Wd / Hd) { const c = (xmax + xmin) / 2, hw = ym * Wd / Hd; xmin = c - hw; xmax = c + hw; } else ym = (xmax - xmin) / 2 * Hd / Wd;
    const A = axes(sv, { x: ax, y: ay, w: Wd, h: Hd, xr: [xmin, xmax], yr: [-ym, ym], xticks: niceTicks(xmin, xmax, 5), yticks: niceTicks(-ym, ym, 4), xl: 'σ（實部）', yl: 'jω（虛部）', k: 'rl', zero: true });
    el('line', { x1: A.X(0), x2: A.X(0), y1: ay, y2: ay + Hd, stroke: '#9a9aa3', 'stroke-width': 1.4 }, sv);
    if (p.shade !== false && xmax > 0) { const r = el('rect', { x: A.X(0), y: ay, width: ay + Wd + ax - A.X(0) - ay, height: Hd, fill: soft(RED, .08), 'data-k': 'rl:rhp' }, sv); void r; T(sv, '不穩定區', ax + Wd - 6, ay + 20, { size: 13, fill: RED, anchor: 'end', weight: 700, k: 'rl:rt' }); }
    const cp = clip(sv, ax, ay, Wd, Hd);
    br.forEach((b, i) => { const pa = el('path', { d: pathD(b.map(([, z]) => [A.X(z[0]), A.Y(z[1])])), fill: 'none', stroke: PAL[i % PAL.length], 'stroke-width': 3, 'stroke-linejoin': 'round', 'clip-path': cp, 'data-k': 'rl:b' + i }, sv); drawIn(pa, .5 + i * .15, 2); });
    poles.forEach((z, i) => { const x = A.X(z[0]), y = A.Y(z[1]), g = el('g', { 'data-k': 'rl:p' + i }, sv); el('line', { x1: x - 7, y1: y - 7, x2: x + 7, y2: y + 7, stroke: INK, 'stroke-width': 3 }, g); el('line', { x1: x - 7, y1: y + 7, x2: x + 7, y2: y - 7, stroke: INK, 'stroke-width': 3 }, g); });
    zeros.forEach((z, i) => el('circle', { cx: A.X(z[0]), cy: A.Y(z[1]), r: 7, fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'data-k': 'rl:z' + i }, sv));
    /* 臨界 K：最大實部由負轉正 */
    let crit = null; for (let k = 1; k < Ks.length; k++) { const m0 = Math.max(...br.map(b => b[k - 1][1][0])), m1 = Math.max(...br.map(b => b[k][1][0])); if (m0 < 0 && m1 >= 0) { let lo = Ks[k - 1], hi = Ks[k]; for (let it = 0; it < 50; it++) { const mid = (lo + hi) / 2, mr = Math.max(...P.roots(P.add(d, P.scale(n, mid))).map(r => r[0])); if (mr < 0) lo = mid; else hi = mid; } const rr = P.roots(P.add(d, P.scale(n, hi))); crit = { K: hi, w: Math.max(...rr.map(r => Math.abs(r[1]))) }; break; } }
    if (crit) { [1, -1].forEach(sg => { const c0 = el('circle', { cx: A.X(0), cy: A.Y(sg * crit.w), r: 6, fill: RED, 'data-k': 'rl:c' + sg }, sv); fadeIn(c0, 2.7); }); T(sv, `K = ${f2(crit.K, 3)}，ω = ${f2(crit.w, 3)}`, A.X(0) + 9, A.Y(crit.w) - 9, { size: 14, weight: 700, fill: RED, anchor: 'start', begin: 2.7, k: 'rl:ct' }); }
    if (p.K != null) { const Kv = num(p.K), rr = P.roots(P.add(d, P.scale(n, Kv))); rr.forEach((r, i) => { const c0 = el('circle', { cx: A.X(r[0]), cy: A.Y(r[1]), r: 7, fill: GRN, stroke: '#fff', 'stroke-width': 2, 'data-k': 'rl:k' + i }, sv); fadeIn(c0, 2.9); }); }
    const l1 = `G(s)H(s) = K · ${tfStr({ n, d })}　× 開迴路極點　○ 零點`, l2 = p.note || (crit ? `0 < K < ${f2(crit.K, 3)} 時穩定；超過就有極點跑進右半平面` : Math.max(...br.map(b => b[b.length - 1][1][0])) < 0 ? '任何 K > 0 都穩定（軌跡都留在左半平面）' : '');
    T(sv, l1, ax, ay + Hd + 50, { size: small ? 13 : 15, weight: 700, anchor: 'start', k: 'rl:t1' }); if (l2) T(sv, l2, ax, ay + Hd + 74, { size: small ? 13 : 14, fill: crit ? RED : SUB, anchor: 'start', k: 'rl:t2', begin: 2.7 });
    return fin(sv, ax + Wd + 10, ay + Hd + 84, -4, 0); };

  /* ---------- scope：示波器波形（電子學：整流、濾波漣波、截波、PWM、AM、RC 充放電、相位差）。
     preset 由引擎算真正的波形（例如濾波電容的漣波照放電時間常數算），或 traces 自己給 v(t) 式子；每條線從左掃到右 ---------- */
  R.scope = async p => {
    const sv = el('svg', {}), small = ph(), Wd = Math.min(small ? AW() - 60 : 640, 680), Hd = small ? 230 : 270, x0 = 52, y0 = 14;
    if (/bode|波德|頻率響應/i.test(String(p.preset || p.type || p.circuit || ''))) return R.bode({ ...p, type: p.filter, preset: null });   /* 寫成示波器的波德圖：以前會默默畫成一條正弦波 */
    const ty = String(p.preset || p.type || p.circuit || ''), Vp = num(p.Vp || p.Vm || p.amp || 10), fq = num(p.f || p.freq || 60) > 0 ? num(p.f || p.freq || 60) : 60, Tp = 1 / fq, Vd = p.Vd != null ? num(p.Vd) : .7, cyc = num(p.cycles || 3);
    let tr = [], tEnd = cyc * Tp, note = p.note || '', yl = p.yl || 'v (V)';
    const sinv = t => Vp * Math.sin(2 * Math.PI * fq * t);
    if (/half/.test(ty)) { tr = [{ f: sinv, label: 'vᵢₙ', c: GRY, dash: 1 }, { f: t => Math.max(0, sinv(t) - Vd), label: 'vₒᵤₜ（半波）', c: BLUE }]; note = note || `二極體只在正半週導通，輸出峰值 = Vp − 0.7 = ${f2(Vp - Vd)} V，頻率仍是 ${fq} Hz`; }
    else if (/full|bridge/.test(ty)) { const dd = /bridge/.test(ty) ? 2 * Vd : Vd; tr = [{ f: sinv, label: 'vᵢₙ', c: GRY, dash: 1 }, { f: t => Math.max(0, Math.abs(sinv(t)) - dd), label: 'vₒᵤₜ（全波）', c: BLUE }]; note = note || `兩個半週都翻上來，輸出頻率變 2f = ${2 * fq} Hz，峰值 ≈ ${f2(Vp - dd)} V（${/bridge/.test(ty) ? '橋式經過 2 顆二極體' : '中心抽頭'}）`; }
    else if (/filter|ripple|cap/.test(ty)) { const Rl = num(p.R || 1000), Cc = num(p.C || 470e-6), full = !/half/.test(String(p.rect || 'full')), Vm = Vp - (full ? 2 * Vd : Vd), tau = Rl * Cc; const N = 1200; let v = 0; const arrV = []; for (let i = 0; i <= N; i++) { const t = i / N * tEnd, src = full ? Math.abs(sinv(t)) - 2 * Vd : sinv(t) - Vd; v = Math.max(src, v * Math.exp(-(tEnd / N) / tau)); arrV.push(v); }
      const rect = t => Math.max(0, (full ? Math.abs(sinv(t)) - 2 * Vd : sinv(t) - Vd)); const Vr = Vm / ((full ? 2 : 1) * fq * Rl * Cc);
      tr = [{ f: rect, label: '整流後（沒電容）', c: GRY, dash: 1 }, { arr: arrV, label: 'vₒᵤₜ（加電容）', c: BLUE }]; note = note || `漣波 Vr ≈ Vm/(${full ? '2' : ''}fRC) = ${f2(Vr)} V：電容越大、負載越輕，漣波越小`; }
    else if (/clip|limit/.test(ty)) { const Vc = num(p.Vref != null ? p.Vref : 5); tr = [{ f: sinv, label: 'vᵢₙ', c: GRY, dash: 1 }, { f: t => /both|double/.test(ty) ? Math.max(-(Vc + Vd), Math.min(Vc + Vd, sinv(t))) : Math.min(Vc + Vd, sinv(t)), label: 'vₒᵤₜ（截波）', c: BLUE }]; note = note || `超過 Vref + 0.7 = ${f2(Vc + Vd)} V 時二極體導通，把頂端削平`; }
    else if (/pwm/.test(ty)) { const D = Math.max(0, Math.min(1, num(p.duty != null ? p.duty : .3))); tr = [{ f: t => ((t * fq) % 1) < D ? Vp : 0, label: `PWM（工作週期 ${Math.round(D * 100)}%）`, c: BLUE, step: 1 }, { f: () => Vp * D, label: `平均 = ${f2(Vp * D)} V`, c: ORG, dash: 1 }]; note = note || '開的時間比例越大，平均電壓越高（馬達越快、燈越亮）'; }
    else if (/am/.test(ty)) { const fc = num(p.fc || fq * 10), m = num(p.m != null ? p.m : .5); tEnd = 2 / fq; tr = [{ f: t => Vp * (1 + m * Math.sin(2 * Math.PI * fq * t)) * Math.sin(2 * Math.PI * fc * t), label: `AM 已調波（m = ${m}）`, c: BLUE, fine: 1 }, { f: t => Vp * (1 + m * Math.sin(2 * Math.PI * fq * t)), label: '包絡線＝訊息', c: ORG, dash: 1 }]; note = note || '載波的振幅跟著訊息變；m > 1 會過調變失真'; }
    else if (/rc|square/.test(ty)) { const tau = p.R != null && p.C != null ? num(p.R) * num(p.C) : num(p.tau || Tp / 8); const N = 1200; let v = 0; const arrV = [], sq = t => ((t * fq) % 1) < .5 ? Vp : 0; for (let i = 0; i <= N; i++) { const t = i / N * tEnd; v += (sq(t) - v) * (1 - Math.exp(-(tEnd / N) / tau)); arrV.push(v); } tr = [{ f: sq, label: '方波輸入', c: GRY, dash: 1, step: 1 }, { arr: arrV, label: 'v_C（電容電壓）', c: BLUE }]; note = note || `τ = RC = ${f2(tau)} s：τ 比半週期小就充得滿，大就變成三角波`; }
    else if (/phase/.test(ty)) { const phd = num(p.phase != null ? p.phase : 90); tr = [{ f: sinv, label: p.l1 || 'v', c: BLUE }, { f: t => num(p.Ip || Vp * .7) * Math.sin(2 * Math.PI * fq * t - phd * Math.PI / 180), label: p.l2 || ('i（落後 ' + phd + '°）'), c: ORG }]; note = note || `相位差 ${phd}° ＝ 時間差 ${f2(phd / 360 * Tp * 1000)} ms`; }
    else tr = arr(p.traces || p.items).slice(0, 4).map((q, i) => { let f; try { const src = String(q.f || q.v || q.expr || 'sin(t)').replace(/\bpi\b/g, 'π'); f = G.tgCompile(src, ['t']); f(0); } catch (e) { f = () => 0; } return { f, label: q.label || '', c: col(q.color, i), dash: q.dash }; });
    if (p.t != null || p.tEnd != null) tEnd = num(p.t || p.tEnd);
    if (!tr.length) tr = [{ f: sinv, label: 'v', c: BLUE }];
    const N = 900, data = tr.map(q => { if (q.arr) return q.arr.map((v, i) => [i / (q.arr.length - 1) * tEnd, v]); const out = []; for (let i = 0; i <= N; i++) { const t = i / N * tEnd; let v; try { v = q.f(t); } catch (e) { v = 0; } out.push([t, isFinite(v) ? v : 0]); } return out; });
    const ys = data.flat().map(d => d[1]), ymx = Math.max(...ys, 0), ymn = Math.min(...ys, 0), pad = (ymx - ymn) * .12 || 1, yr = [ymn - (ymn < 0 ? pad : 0), ymx + pad];
    const tu = tEnd < .01 ? [1000, 'ms'] : tEnd < 10 ? [1000, 'ms'] : [1, 's'];
    /* 示波器風格：深綠格線 8×10 格 */
    const A = axes(sv, { x: x0, y: y0, w: Wd, h: Hd, xr: [0, tEnd], yr, xticks: niceTicks(0, tEnd, small ? 4 : 6), xfmt: v => f2(v * tu[0]), yticks: niceTicks(yr[0], yr[1], 5), xl: 't (' + tu[1] + ')', yl, k: 'sc', zero: true });
    data.forEach((d, i) => { const q = tr[i], pa = el('path', { d: pathD(d.map(([t, v]) => [A.X(t), A.Y(v)])), fill: 'none', stroke: q.c, 'stroke-width': q.dash ? 2 : 3, 'stroke-dasharray': q.dash ? '6 5' : null, 'stroke-linejoin': 'round', 'data-k': 'sc:c' + i }, sv); if (q.dash) fadeIn(pa, .2 + i * .4, .5); else drawIn(pa, .2 + i * .5, 2.2);
      const lg = el('g', { 'data-k': 'sc:l' + i }, sv), lx = x0 + 10 + i * Math.min(230, Wd / tr.length), ly = y0 + Hd + 58; el('line', { x1: lx, x2: lx + 22, y1: ly - 5, y2: ly - 5, stroke: q.c, 'stroke-width': 3, 'stroke-dasharray': q.dash ? '5 4' : null }, lg); txt(lg, q.label, lx + 28, ly, { size: small ? 13 : 14, weight: 700, fill: q.c, anchor: 'start' }); });
    if (note) T(sv, note, x0, y0 + Hd + 86, { size: small ? 13 : 15, fill: INK, weight: 600, anchor: 'start', k: 'sc:n', begin: 1.4 });
    return fin(sv, x0 + Wd + 10, y0 + Hd + 96, -4, 0); };

  /* ---------- induction：法拉第電磁感應＋冷次定律。磁鐵真的進出線圈，旁邊磁通量 Φ(t) 和感應電動勢 ε = −N dΦ/dt 同步畫出、
     游標跟著走、檢流計指針跟著 ε 左右擺；ε 由 Φ 數值微分得到（不是背的） ---------- */
  R.induction = async p => {
    const sv = el('svg', {}), small = ph(), Nt = num(p.N || p.turns || 50), per = +(p.period || 4), Wd = small ? Math.min(AW() - 40, 560) : 640;
    const cx = small ? Wd / 2 : 170, cy = 120, cw = 70, ch = 110, amp = small ? 120 : 125, NS = 160;
    /* 磁鐵位置 x(t) = 中心偏移 amp·cos，Φ 隨距離高斯衰減 */
    const xs = [], ph0 = [], ems = []; for (let i = 0; i <= NS; i++) { const t = i / NS * per, x = amp * Math.cos(2 * Math.PI * t / per); xs.push(x); ph0.push(Math.exp(-Math.pow((x) / 70, 2))); }
    for (let i = 0; i <= NS; i++) { const a = ph0[(i + NS - 1) % NS], b = ph0[(i + 1) % NS]; ems.push(-(b - a) / (2 * per / NS)); }
    const emax = Math.max(...ems.map(Math.abs)) || 1;
    /* 線圈 */
    const g = el('g', { 'data-k': 'id:coil' }, sv); for (let i = 0; i < 7; i++) { const x = cx - cw / 2 + i * cw / 6; el('ellipse', { cx: x, cy, rx: 9, ry: ch / 2, fill: 'none', stroke: '#b5651d', 'stroke-width': 3.4 }, g); }
    el('path', { d: `M${cx - cw / 2},${cy + ch / 2} L${cx - cw / 2},${cy + ch / 2 + 40} L${cx - 30},${cy + ch / 2 + 40} M${cx + 30},${cy + ch / 2 + 40} L${cx + cw / 2},${cy + ch / 2 + 40} L${cx + cw / 2},${cy + ch / 2}`, fill: 'none', stroke: INK, 'stroke-width': 2 }, g);
    el('circle', { cx, cy: cy + ch / 2 + 40, r: 28, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g); txt(g, 'G', cx, cy + ch / 2 + 62, { size: 12, fill: SUB, weight: 700 }); txt(g, `N = ${Nt} 匝`, cx, cy - ch / 2 - 12, { size: 15, weight: 700, fill: '#b5651d' });
    const nd = el('line', { x1: cx, y1: cy + ch / 2 + 40, x2: cx, y2: cy + ch / 2 + 16, stroke: RED, 'stroke-width': 3, 'stroke-linecap': 'round', 'data-k': 'id:nd' }, sv);
    el('animateTransform', { attributeName: 'transform', type: 'rotate', values: ems.map(e => `${(e / emax * 55).toFixed(1)} ${cx} ${cy + ch / 2 + 40}`).join(';'), dur: per + 's', repeatCount: 'indefinite' }, nd);
    /* 磁鐵（N 紅 S 藍），沿線圈軸線左右移動 */
    const mg = el('g', { 'data-k': 'id:mag', transform: `translate(${xs[0].toFixed(1)},0)` }, sv); el('rect', { x: cx - 50, y: cy - 16, width: 50, height: 32, fill: RED, rx: 3 }, mg); el('rect', { x: cx, y: cy - 16, width: 50, height: 32, fill: BLUE, rx: 3 }, mg);
    txt(mg, 'N', cx - 25, cy + 7, { size: 18, weight: 800, fill: '#fff' }); txt(mg, 'S', cx + 25, cy + 7, { size: 18, weight: 800, fill: '#fff' });
    el('animateTransform', { attributeName: 'transform', type: 'translate', values: xs.map(x => `${x.toFixed(1)},0`).join(';'), dur: per + 's', repeatCount: 'indefinite' }, mg);
    /* 圖：Φ(t)、ε(t) */
    const gx = small ? 50 : 330, gy0 = small ? cy + ch / 2 + 100 : 20, gw = small ? Wd - 60 : 300, gh = 92;
    const plot = (vals, y, c, lab, sym) => { const A = axes(sv, { x: gx, y, w: gw, h: gh, xr: [0, per], yr: sym ? [-1.15, 1.15] : [0, 1.15], xticks: [], yticks: [], k: 'id:' + lab, zero: sym });
      const pa = el('path', { d: pathD(vals.map((v, i) => [A.X(i / NS * per), A.Y(v)])), fill: 'none', stroke: c, 'stroke-width': 3, 'data-k': 'id:c' + lab }, sv); drawIn(pa, .2, 1.5); txt(sv, lab, gx + 2, y - 7, { size: 15, weight: 700, fill: c, anchor: 'start' });
      const cur = el('line', { x1: gx, x2: gx, y1: y, y2: y + gh, stroke: GRY, 'stroke-width': 1.6, 'data-k': 'id:cur' + lab, 'data-late': 1 }, sv); el('animateTransform', { attributeName: 'transform', type: 'translate', values: `0,0;${gw},0`, dur: per + 's', repeatCount: 'indefinite' }, cur);
      const dot = el('circle', { r: 5, fill: c, 'data-late': 1 }, sv); el('animateMotion', { path: pathD(vals.map((v, i) => [A.X(i / NS * per), A.Y(v)])), dur: per + 's', repeatCount: 'indefinite', calcMode: 'linear' }, dot); };
    plot(ph0, gy0 + 18, PUR, '磁通量 Φ', false); plot(ems.map(e => e / emax), gy0 + gh + 50, ORG, '感應電動勢 ε', true);
    const ly = small ? gy0 + 2 * gh + 86 : Math.max(cy + ch / 2 + 104, gy0 + 2 * gh + 80);
    T(sv, `ε = −N dΦ/dt：Φ 變化越快，ε 越大；磁鐵停下 Φ 不變 → ε = 0`, small ? 6 : 10, ly, { size: small ? 13 : 15, weight: 700, anchor: 'start', k: 'id:t1' });
    T(sv, p.note || '冷次定律：感應電流的磁場總是「反抗」磁通量的變化（靠近時相斥、離開時相吸）', small ? 6 : 10, ly + 24, { size: small ? 13 : 14, fill: SUB, anchor: 'start', k: 'id:t2' });
    return fin(sv, small ? Wd : gx + gw + 10, ly + 34, small ? 0 : -10, small ? cy - ch / 2 - 34 : 0); };

  /* ---------- capacitor：平行板電容器。給 A、d、V（可加 κ 介電質），引擎算 C = κε₀A/d、Q = CV、E = V/d、U = ½CV²；
     板上電荷數量跟 Q 成比例、中間畫均勻電場線；next 格改 d 或 κ 就看得到數字怎麼變 ---------- */
  R.capacitor = async p => {
    const sv = el('svg', {}), small = ph(), A0 = num(p.A || p.area || 0.01), d = num(p.d || p.gap || 0.001), V = num(p.V != null ? p.V : 12), k = num(p.k || p.kappa || p.er || 1), e0 = 8.854e-12;
    const Cc = k * e0 * A0 / d, Q = Cc * V, E = V / d, U = .5 * Cc * V * V, unitF = v => v >= 1e-6 ? f2(v * 1e6) + ' μF' : v >= 1e-9 ? f2(v * 1e9) + ' nF' : f2(v * 1e12) + ' pF', unitC = v => v >= 1e-6 ? f2(v * 1e6) + ' μC' : v >= 1e-9 ? f2(v * 1e9) + ' nC' : f2(v * 1e12) + ' pC';
    const pw = 260, gap = Math.max(70, Math.min(200, 70 + Math.log10(d / 1e-4 + 1) * 70)), x0 = 30, yT = 50, yB = yT + gap;
    if (k > 1) { const r = el('rect', { x: x0 + 8, y: yT + 6, width: pw - 16, height: gap - 12, rx: 6, fill: soft(TEAL, .22), 'data-k': 'cp:k' }, sv); fadeIn(r, .2); T(sv, `介電質 κ = ${k}`, x0 + pw + 10, yT + gap / 2 + 5, { size: 14, fill: TEAL, weight: 700, anchor: 'start', k: 'cp:kt' }); }
    el('rect', { x: x0, y: yT - 8, width: pw, height: 8, rx: 3, fill: RED, 'data-k': 'cp:p1' }, sv); el('rect', { x: x0, y: yB, width: pw, height: 8, rx: 3, fill: BLUE, 'data-k': 'cp:p2' }, sv);
    const nq = Math.max(3, Math.min(12, Math.round(3 + Math.log10(Q / 1e-12 + 1) * 1.6)));
    for (let i = 0; i < nq; i++) { const x = x0 + (i + .5) * pw / nq; T(sv, '+', x, yT - 14, { size: 18, weight: 800, fill: RED, begin: .3 + i * .04, k: 'cp:q+' + i }); T(sv, '−', x, yB + 30, { size: 18, weight: 800, fill: BLUE, begin: .3 + i * .04, k: 'cp:q-' + i }); }
    const nE = 6; for (let i = 0; i < nE; i++) { const x = x0 + (i + .5) * pw / nE, a = arrow(sv, x, yT + 6, x, yB - 6, ORG, 2, 'cp:e' + i); fadeIn(a, .7 + i * .05); }
    el('line', { x1: x0 - 14, x2: x0 - 14, y1: yT, y2: yB, stroke: SUB, 'stroke-width': 1.4 }, sv); txt(sv, `d = ${f2(d * 1000)} mm`, x0 - 20, (yT + yB) / 2 + 5, { size: 14, fill: SUB, anchor: 'end', weight: 700 });
    txt(sv, `+${f2(V)} V`, x0 + pw + 10, yT, { size: 15, weight: 700, fill: RED, anchor: 'start' }); txt(sv, '0 V', x0 + pw + 10, yB + 8, { size: 15, weight: 700, fill: BLUE, anchor: 'start' }); txt(sv, 'E', x0 + pw / 2, (yT + yB) / 2 + 6, { size: 17, weight: 800, fill: ORG });
    const rx = small ? x0 : x0 + pw + (k > 1 ? 150 : 80), ry = small ? yB + 70 : yT - 10, rows = [['C = κε₀A/d', unitF(Cc)], ['Q = CV', unitC(Q)], ['E = V/d', f2(E) + ' V/m'], ['U = ½CV²', f2(U) + ' J']];
    rows.forEach((r, i) => { const g = el('g', { 'data-k': 'cp:r' + i }, sv); txt(g, r[0], rx, ry + 30 + i * 38, { size: 18, weight: 700, anchor: 'start' }); txt(g, '= ' + r[1], rx + 140, ry + 30 + i * 38, { size: 18, weight: 700, fill: i ? INK : BLUE, anchor: 'start' }); fadeIn(g, 1 + i * .25); });
    T(sv, `A = ${f2(A0 * 1e4)} cm²` + (k > 1 ? `　κ 讓 C 變 ${k} 倍` : ''), rx, ry + 30 + 4 * 38, { size: 14, fill: SUB, anchor: 'start', k: 'cp:a' });
    if (p.note) T(sv, p.note, rx, ry + 54 + 4 * 38, { size: 14, fill: SUB, anchor: 'start', k: 'cp:n' });
    const H = Math.max(yB + 40, ry + 70 + 4 * 38); return fin(sv, small ? Math.max(x0 + pw + 70, rx + 300) : rx + 320, H, -60, 10); };

  /* ---------- lorentz：帶電粒子在均勻磁場中（勞侖茲力 F = qv×B）。粒子真的繞圓、速度與力的箭頭跟著轉；
     半徑 r = mv/|q|B、週期 T = 2πm/|q|B 由引擎算；正負電荷繞的方向由右手定則決定 ---------- */
  R.lorentz = async p => {
    const sv = el('svg', {}), small = ph(), q = num(p.q != null ? p.q : 1.6e-19), m = num(p.m || 9.11e-31), v = num(p.v || 1e6), B = num(p.B || 0.01), out = /out|⊙|出/.test(String(p.dir || 'in')), Wd = small ? 330 : 380, Hd = 300;
    const r = m * v / (Math.abs(q) * B), Tp = 2 * Math.PI * m / (Math.abs(q) * B), ccw = (q > 0) !== out;   /* F = qv×B：B 入紙面＋正電荷 → 逆時針；B 出紙面＋正電荷 → 順時針 */
    const g = el('g', { 'data-k': 'lz:b' }, sv); for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { const x = 25 + i * (Wd - 50) / 6, y = 25 + j * (Hd - 50) / 5; if (out) { el('circle', { cx: x, cy: y, r: 6, fill: 'none', stroke: GRY, 'stroke-width': 1.4 }, g); el('circle', { cx: x, cy: y, r: 1.8, fill: GRY }, g); } else { el('path', { d: `M${x - 5},${y - 5}L${x + 5},${y + 5}M${x - 5},${y + 5}L${x + 5},${y - 5}`, stroke: GRY, 'stroke-width': 1.4 }, g); } }
    const cx = Wd / 2, cy = Hd / 2, rr = 100, path = `M${cx},${cy + rr} A${rr},${rr} 0 1 ${ccw ? 0 : 1} ${cx},${cy - rr} A${rr},${rr} 0 1 ${ccw ? 0 : 1} ${cx},${cy + rr}`;
    const c0 = el('path', { d: path, fill: 'none', stroke: q > 0 ? RED : BLUE, 'stroke-width': 2, 'stroke-dasharray': '6 5', 'data-k': 'lz:path' }, sv); fadeIn(c0, .3);
    const pg = el('g', { 'data-k': 'lz:pt', 'data-late': 1 }, sv), sgn = ccw ? 1 : -1;
    /* 粒子在原點 (0,0) 畫：速度沿 +x（切線）、力指向圓心 −y；animateMotion rotate=auto 會一起轉 */
    arrow(pg, 0, 0, 52, 0, GRN, 3); arrow(pg, 0, 0, 0, -sgn * 46, ORG, 3); el('circle', { r: 11, fill: q > 0 ? RED : BLUE }, pg); txt(pg, q > 0 ? '+' : '−', 0, 6, { size: 16, weight: 800, fill: '#fff' });
    txt(pg, 'v', 58, 5, { size: 15, weight: 800, fill: GRN, anchor: 'start' }); txt(pg, 'F', 8, -sgn * 46 + (sgn > 0 ? 4 : 14), { size: 15, weight: 800, fill: ORG, anchor: 'start' });
    el('animateMotion', { path, dur: '4s', repeatCount: 'indefinite', rotate: 'auto' }, pg);
    txt(sv, out ? 'B ⊙ 指出紙面' : 'B ⊗ 指入紙面', Wd - 8, Hd + 20, { size: 14, fill: SUB, anchor: 'end', weight: 700 });
    const rx = small ? 0 : Wd + 24, ry = small ? Hd + 40 : 40, lines = [['F = qvB（垂直 v，當向心力）', ''], ['qvB = mv²/r → r = mv / |q|B', f2(r) + ' m'], ['T = 2πm / |q|B', f2(Tp) + ' s'], [`${q > 0 ? '正' : '負'}電荷、B ${out ? '出' : '入'}紙面 → ${ccw ? '逆' : '順'}時針`, '']];
    lines.forEach((L, i) => { const g2 = el('g', { 'data-k': 'lz:r' + i }, sv); txt(g2, L[0], rx, ry + i * 36, { size: 16, weight: 700, anchor: 'start' }); if (L[1]) txt(g2, '= ' + L[1], rx + (small ? 250 : 280), ry + i * 36, { size: 16, weight: 700, fill: BLUE, anchor: 'start' }); fadeIn(g2, .6 + i * .3); });
    T(sv, p.note || '磁力永遠垂直速度 → 只改方向、不改速率（不作功）', rx, ry + 4 * 36, { size: 14, fill: SUB, anchor: 'start', k: 'lz:n' });
    return fin(sv, small ? Math.max(Wd, 380) : rx + 400, small ? ry + 4 * 36 + 12 : Hd + 30); };

  /* ---------- emwave：電磁波（E、B 互相垂直、同相、都垂直傳播方向），斜投影立體圖、波真的往前跑；標 λ、c = fλ ---------- */
  R.emwave = async p => {
    const sv = el('svg', {}), small = ph(), L = small ? 360 : 520, x0 = 70, y0 = 150, dx = -.5, dy = .42, A = 80, nW = 2, fr = 24, lam = num(p.lambda || 0), f = num(p.f || 0);
    const P2 = (s, e, b) => [x0 + s * L / 100 + b * dx, y0 - e + b * dy];
    const axis = el('g', { 'data-k': 'em:ax' }, sv); arrow(axis, x0, y0, x0 + L + 30, y0, INK, 2); txt(axis, 'v = c', x0 + L + 38, y0 + 5, { size: 15, fill: SUB, anchor: 'start', weight: 700 });
    arrow(axis, x0, y0, x0, y0 - A - 30, BLUE, 1.6); txt(axis, 'E', x0 - 8, y0 - A - 34, { size: 16, weight: 800, fill: BLUE }); arrow(axis, x0, y0, x0 + 80 * dx, y0 + 80 * dy, ORG, 1.6); txt(axis, 'B', x0 + 80 * dx - 8, y0 + 80 * dy + 16, { size: 16, weight: 800, fill: ORG });
    const wave = (k, ph0) => { const E = [], B = [], st = []; for (let i = 0; i <= 120; i++) { const s = i / 120 * 100, v = Math.sin(2 * Math.PI * (s / 100 * nW) - ph0); E.push(P2(s, A * v, 0)); B.push(P2(s, 0, -A * .8 * v)); if (i % 6 === 0) st.push([P2(s, 0, 0), P2(s, A * v, 0), P2(s, 0, -A * .8 * v)]); } return { E, B, st }; };
    const frames = Array.from({ length: fr }, (_, i) => wave(0, i / fr * 2 * Math.PI)), dur = '2.4s';
    const mk = (key, c, w) => { const pa = el('path', { d: pathD(frames[0][key]), fill: 'none', stroke: c, 'stroke-width': w, 'data-k': 'em:' + key }, sv); el('animate', { attributeName: 'd', values: frames.map(F => pathD(F[key])).join(';'), dur, repeatCount: 'indefinite' }, pa); return pa; };
    const stE = el('path', { d: frames[0].st.map(q => `M${q[0][0].toFixed(1)},${q[0][1].toFixed(1)}L${q[1][0].toFixed(1)},${q[1][1].toFixed(1)}`).join(''), stroke: soft(BLUE, .5), 'stroke-width': 1.4, 'data-k': 'em:se' }, sv);
    el('animate', { attributeName: 'd', values: frames.map(F => F.st.map(q => `M${q[0][0].toFixed(1)},${q[0][1].toFixed(1)}L${q[1][0].toFixed(1)},${q[1][1].toFixed(1)}`).join('')).join(';'), dur, repeatCount: 'indefinite' }, stE);
    const stB = el('path', { d: frames[0].st.map(q => `M${q[0][0].toFixed(1)},${q[0][1].toFixed(1)}L${q[2][0].toFixed(1)},${q[2][1].toFixed(1)}`).join(''), stroke: soft(ORG, .5), 'stroke-width': 1.4, 'data-k': 'em:sb' }, sv);
    el('animate', { attributeName: 'd', values: frames.map(F => F.st.map(q => `M${q[0][0].toFixed(1)},${q[0][1].toFixed(1)}L${q[2][0].toFixed(1)},${q[2][1].toFixed(1)}`).join('')).join(';'), dur, repeatCount: 'indefinite' }, stB);
    mk('E', BLUE, 3); mk('B', ORG, 3);
    const lx1 = x0 + L / nW * .25, lx2 = x0 + L / nW * 1.25; el('path', { d: `M${lx1},${y0 + 60} L${lx2},${y0 + 60} M${lx1},${y0 + 52} L${lx1},${y0 + 68} M${lx2},${y0 + 52} L${lx2},${y0 + 68}`, stroke: PUR, 'stroke-width': 2, 'data-k': 'em:l' }, sv); txt(sv, 'λ', (lx1 + lx2) / 2, y0 + 54, { size: 17, weight: 800, fill: PUR });
    let l1 = 'E ⊥ B ⊥ 傳播方向，兩者同相；c = fλ = 3×10⁸ m/s，E = cB'; if (lam && !f) l1 = `λ = ${f2(lam)} m → f = c/λ = ${f2(3e8 / lam)} Hz`; else if (f && !lam) l1 = `f = ${f2(f)} Hz → λ = c/f = ${f2(3e8 / f)} m`;
    T(sv, l1, x0, y0 + 108, { size: small ? 14 : 16, weight: 700, anchor: 'start', k: 'em:t1' }); T(sv, p.note || '變化的電場產生磁場、變化的磁場產生電場，互相帶著往前跑（不需要介質）', x0, y0 + 132, { size: small ? 13 : 14, fill: SUB, anchor: 'start', k: 'em:t2' });
    return fin(sv, x0 + L + 90, y0 + 142, 0, 20); };

  /* 式子編譯：用錯變數（例如 polar 寫成 x）或算不出來時回 null，元件改用預設，不會整張圖 NaN */
  const cmp = (src, vs) => { try { const f = G.tgCompile(String(src).replace(/\bpi\b/g, 'π'), vs); if (!f) return null; const t = [.731, 1.37].map(a => { try { return f(...vs.map((_, i) => a + i * .29)); } catch (e) { return NaN; } }); if (!t.some(isFinite)) return null; return (...a) => { try { return f(...a); } catch (e) { return NaN; } }; } catch (e) { return null; } };
  /* ---------- vectors：二維向量運算（加減、純量倍、內積與夾角、投影、張成 span）。座標、角度、投影長度都由引擎算 ---------- */
  R.vectors = async p => {
    /* 老師寫成一串向量 vectors:[{from,to,label}]：以前整個沒讀到，畫出預設的 (3,1)、(1,2)，內容是錯的 */
    const VL = arr(p.vectors || p.items || p.list).map(q => { if (Array.isArray(q)) return { d: q.slice(0, 2).map(num) }; if (!q || typeof q !== 'object') return null; const t = q.to || q.v || q.vec || q.value || q.comp || (q.x != null ? [q.x, q.y] : null); if (!Array.isArray(t)) return null; const f = Array.isArray(q.from) ? q.from : [0, 0]; return { d: [num(t[0]) - num(f[0]), num(t[1]) - num(f[1])], n: q.label || q.name || q.id }; }).filter(Boolean);
    if (VL.length && !p.u && !p.v) { const [a, b] = VL, nm = [a.n || 'u', (b && b.n) || 'v']; const sv = await R.vectors({ ...p, vectors: null, items: null, list: null, u: a.d, v: b ? b.d : [0, 0], op: p.op || (b ? 'none' : 'scale'), k: b ? p.k : p.k != null ? p.k : 1 }); if (a.n || (b && b.n)) sv.querySelectorAll('text').forEach(t => { [...t.childNodes].forEach(c => { if (c.nodeType === 3) c.nodeValue = c.nodeValue.replace(/(^|[^A-Za-z])([uv])(?![A-Za-z])/g, (m, h, z) => h + (z === 'u' ? nm[0] : nm[1])); }); }); return sv; }
    const sv = el('svg', {}), small = ph(), u = v2d(p.u || p.a, [3, 1]), v = v2d(p.v || p.b, [1, 2]), op = String(p.op || 'add'), k = num(p.k != null ? p.k : 2);
    const dot = u[0] * v[0] + u[1] * v[1], nu = Math.hypot(...u), nv = Math.hypot(...v), ang = Math.acos(Math.max(-1, Math.min(1, dot / (nu * nv || 1)))) * 180 / Math.PI, pc = dot / (nv * nv || 1), pr = [v[0] * pc, v[1] * pc];
    const res = op === 'sub' ? [u[0] - v[0], u[1] - v[1]] : op === 'scale' ? [u[0] * k, u[1] * k] : op === 'proj' ? pr : [u[0] + v[0], u[1] + v[1]];
    const pts = [u, v, res, [0, 0], pr], m = Math.max(3, ...pts.flat().map(Math.abs)) + 1, Sz = small ? 340 : 400, sc = Sz / 2 / m, cx = Sz / 2, cy = Sz / 2, X = x => cx + x * sc, Y = y => cy - y * sc;
    const g = el('g', { 'data-k': 'vc:g' }, sv); for (let i = -Math.floor(m); i <= Math.floor(m); i++) { el('line', { x1: X(i), x2: X(i), y1: 0, y2: Sz, stroke: i ? '#ececf1' : '#9a9aa3', 'stroke-width': i ? 1 : 1.6 }, g); el('line', { y1: Y(i), y2: Y(i), x1: 0, x2: Sz, stroke: i ? '#ececf1' : '#9a9aa3', 'stroke-width': i ? 1 : 1.6 }, g); }
    const vec = (a, b, c, lab, begin, k2, dash, side = 1) => { const gg = el('g', { 'data-k': 'vc:' + k2 }, sv); el('line', { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), stroke: c, 'stroke-width': 3.4, 'stroke-dasharray': dash ? '7 5' : null, 'stroke-linecap': 'round' }, gg); arrowHead(gg, X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), c, 13); if (lab) { const mx = (X(a[0]) + X(b[0])) / 2, my = (Y(a[1]) + Y(b[1])) / 2, dx = -(Y(b[1]) - Y(a[1])), dy = X(b[0]) - X(a[0]), L = Math.hypot(dx, dy) || 1; txt(gg, lab, mx + dx / L * 16 * side, my + dy / L * 16 * side + 5, { size: 17, weight: 800, fill: c }); } fadeIn(gg, begin); return gg; };
    let line = '';
    if (op === 'span') { const det = u[0] * v[1] - u[1] * v[0], ind = Math.abs(det) > 1e-9; if (ind) { const r = el('rect', { x: 0, y: 0, width: Sz, height: Sz, fill: soft(PUR, .12), 'data-k': 'vc:sp' }, sv); fadeIn(r, 1); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const q = [a * u[0] + b * v[0], a * u[1] + b * v[1]]; if (Math.abs(q[0]) < m && Math.abs(q[1]) < m) { const d = el('circle', { cx: X(q[0]), cy: Y(q[1]), r: 3, fill: PUR }, sv); fadeIn(d, 1.2 + (Math.abs(a) + Math.abs(b)) * .08); } } }
      else { const t = m * 2 / (nu || 1), l = el('line', { x1: X(-u[0] * t), y1: Y(-u[1] * t), x2: X(u[0] * t), y2: Y(u[1] * t), stroke: PUR, 'stroke-width': 6, opacity: .25, 'data-k': 'vc:sp' }, sv); fadeIn(l, 1); }
      vec([0, 0], u, BLUE, 'u', .2, 'u'); vec([0, 0], v, ORG, 'v', .5, 'v'); line = ind ? `det[u v] = ${f2(det)} ≠ 0 → 線性獨立，span 是整個平面` : 'det = 0 → u、v 共線（線性相依），span 只是一條直線'; }
    else { vec([0, 0], u, BLUE, 'u', .2, 'u'); if (op !== 'scale') vec([0, 0], v, ORG, 'v', .5, 'v');
      if (op === 'add') { vec(u, res, ORG, '', 1, 'v2', 1); vec(v, res, BLUE, '', 1.1, 'u2', 1); vec([0, 0], res, GRN, 'u+v', 1.5, 'r'); line = `u + v = (${f2(u[0])} + ${f2(v[0])}, ${f2(u[1])} + ${f2(v[1])}) = (${f2(res[0])}, ${f2(res[1])})　頭接尾／平行四邊形`; }
      else if (op === 'none') line = '';
      else if (op === 'sub') { vec(v, u, GRN, 'u−v', 1.2, 'r'); line = `u − v = (${f2(res[0])}, ${f2(res[1])})：從 v 的頭指到 u 的頭`; }
      else if (op === 'scale') { vec([0, 0], res, GRN, k + 'u', 1, 'r'); line = `${k}u = (${f2(res[0])}, ${f2(res[1])})：方向${k < 0 ? '相反' : '不變'}、長度 ×${Math.abs(k)}`; }
      else { vec([0, 0], pr, GRN, '投影', 1.2, 'r', 0, -2.2); /* 投影一定和 v 共線：標籤放 v 的另一側 */ const pl = el('line', { x1: X(u[0]), y1: Y(u[1]), x2: X(pr[0]), y2: Y(pr[1]), stroke: GRY, 'stroke-width': 2, 'stroke-dasharray': '5 4', 'data-k': 'vc:pp' }, sv); fadeIn(pl, 1.2);
        const a0 = Math.atan2(v[1], v[0]), a1 = Math.atan2(u[1], u[0]), rr = 34; const arc = el('path', { d: `M${X(0) + rr * Math.cos(a0)},${Y(0) - rr * Math.sin(a0)} A${rr},${rr} 0 0 ${a1 > a0 ? 0 : 1} ${X(0) + rr * Math.cos(a1)},${Y(0) - rr * Math.sin(a1)}`, fill: 'none', stroke: PUR, 'stroke-width': 2, 'data-k': 'vc:arc' }, sv); fadeIn(arc, .8);
        line = op === 'proj' ? `proj_v u = (u·v / |v|²) v = (${f2(dot)}/${f2(nv * nv)}) v = (${f2(pr[0])}, ${f2(pr[1])})` : `u·v = ${f2(u[0])}·${f2(v[0])} + ${f2(u[1])}·${f2(v[1])} = ${f2(dot)}　cos θ = u·v/(|u||v|) → θ = ${f2(ang, 1)}°`; } }
    const l2 = p.note || (op === 'dot' ? (Math.abs(dot) < 1e-9 ? '內積 = 0 → 互相垂直' : dot > 0 ? '內積 > 0 → 夾角小於 90°' : '內積 < 0 → 夾角大於 90°') : op === 'proj' ? '投影＝u 在 v 方向上的「影子」；虛線（u − proj）垂直 v' : '');
    const bx = small ? 0 : Sz + 24, by = small ? Sz + 34 : 60; T(sv, `u = (${f2(u[0])}, ${f2(u[1])})` + (op !== 'scale' ? `　v = (${f2(v[0])}, ${f2(v[1])})` : ''), bx, by, { size: 22, weight: 800, anchor: 'start', k: 'vc:t0' });
    const wl = wrapC(line, 19, small ? Sz : 410), l2s = l2 ? wrapC(l2, 17, small ? Sz : 410) : []; wl.forEach((t, i) => T(sv, t, bx, by + 42 + i * 28, { size: 19, weight: 700, fill: GRN, anchor: 'start', begin: 1.4, k: 'vc:t1' + i })); l2s.forEach((t, i) => T(sv, t, bx, by + 54 + wl.length * 28 + i * 25, { size: 17, fill: SUB, anchor: 'start', begin: 1.6, k: 'vc:t2' + i }));
    return fin(sv, small ? Sz : Sz + 440, small ? by + 60 + wl.length * 28 + l2s.length * 25 : Sz); };

  /* ---------- limit：極限（兩側逼近）。左右各一個點沿曲線往 a 靠近、旁邊表格列出越來越近的 x 與 f(x)，空心點標「洞」；
     左右極限不同就判斷「極限不存在」；值都是引擎代入算的 ---------- */
  R.limit = async p => { const q0 = String(p.expr || p.tex || p.latex || p.src || ''); if (/\\lim|\\frac/.test(q0) && !p.f && !p.fn && !p.left) return R.tex({ ...p, kind: 'tex', src: q0 });   /* 給的是整條 LaTeX：照寫，不要畫成預設範例 */
    const sv = el('svg', {}), small = ph(), a = num(p.a != null ? p.a : p.at != null ? p.at : 1), fL = cmp(p.left || p.f || p.fn || p.expr || '(x^2-1)/(x-1)', ['x']), fR = cmp(p.right || p.f || p.fn || p.expr || '(x^2-1)/(x-1)', ['x']);
    if (!fL || !fR) throw new Error('limit：式子看不懂');
    const sp = num(p.span || 2), xr = [a - sp, a + sp], ev = (f, x) => { try { const v = f(x); return isFinite(v) ? v : NaN; } catch (e) { return NaN; } };
    const Lm = ev(fL, a - 1e-7), Rm = ev(fR, a + 1e-7), same = isFinite(Lm) && isFinite(Rm) && Math.abs(Lm - Rm) < 1e-4 * Math.max(1, Math.abs(Lm)), fa = p.fa != null ? num(p.fa) : (p.left || p.right) ? NaN : ev(fL, a);
    const N = 200, seg = (f, x0, x1) => { const out = []; for (let i = 0; i <= N; i++) { const x = x0 + (x1 - x0) * i / N; const y = ev(f, x); if (isFinite(y)) out.push([x, y]); } return out; }, Lp = seg(fL, xr[0], a - 1e-6), Rp = seg(fR, a + 1e-6, xr[1]);
    const ys = Lp.concat(Rp).map(q => q[1]).filter(v => Math.abs(v) < 1e6), ymn = Math.min(...ys), ymx = Math.max(...ys), pad = (ymx - ymn) * .15 || 1, Wd = small ? Math.min(AW() - 60, 360) : 380, Hd = 260, x0 = 44, y0 = 14;
    const A = axes(sv, { x: x0, y: y0, w: Wd, h: Hd, xr, yr: [ymn - pad, ymx + pad], xticks: niceTicks(xr[0], xr[1], 5), yticks: niceTicks(ymn - pad, ymx + pad, 4), xl: 'x', yl: 'y', k: 'lm', zero: true });
    const cp = clip(sv, x0, y0, Wd, Hd), mkP = (pts, k) => el('path', { d: pathD(pts.map(q => [A.X(q[0]), A.Y(q[1])])), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'clip-path': cp, 'data-k': k }, sv); drawIn(mkP(Lp, 'lm:l'), .2, 1); drawIn(mkP(Rp, 'lm:r'), .2, 1);
    el('line', { x1: A.X(a), x2: A.X(a), y1: y0, y2: y0 + Hd, stroke: GRY, 'stroke-width': 1.4, 'stroke-dasharray': '5 4', 'data-k': 'lm:a' }, sv); txt(sv, 'x = ' + f2(a), A.X(a) + 4, y0 + Hd - 6, { size: 13, fill: SUB, anchor: 'start' });
    [[Lm, 'L'], [Rm, 'R']].forEach(([v, s2]) => { if (!isFinite(v)) return; const c0 = el('circle', { cx: A.X(a), cy: A.Y(v), r: 6.5, fill: '#fff', stroke: BLUE, 'stroke-width': 2.6, 'data-k': 'lm:h' + s2 }, sv); fadeIn(c0, 1.1); });
    if (isFinite(fa) && !(same && Math.abs(fa - Lm) < 1e-9)) { const c1 = el('circle', { cx: A.X(a), cy: A.Y(fa), r: 6, fill: BLUE, 'data-k': 'lm:fa' }, sv); fadeIn(c1, 1.1); }
    /* 兩個逼近點 */
    const appr = (f, side, c) => { const xs = [1, .5, .25, .12, .06, .03, .015, .007].map(h => a + side * h * sp / 1.2), d = pathD(xs.map(x => [A.X(x), A.Y(ev(f, x))]).filter(q => isFinite(q[1]))); const dt = el('circle', { r: 7, fill: c, 'data-late': 1, 'data-k': 'lm:d' + side }, sv); el('animateMotion', { path: d, dur: '2.6s', repeatCount: 'indefinite', keyTimes: '0;1', keySplines: '.2 .7 .3 1', calcMode: 'spline' }, dt); return xs; };
    appr(fL, -1, ORG); appr(fR, 1, GRN);
    /* 表格 */
    const hs = [.1, .01, .001], tx = small ? 0 : x0 + Wd + 30, ty = small ? y0 + Hd + 50 : 30, rows = [['x → a⁻', 'f(x)', 'x → a⁺', 'f(x)']].concat(hs.map(h => [f2(a - h, 4), f2(ev(fL, a - h), 4), f2(a + h, 4), f2(ev(fR, a + h), 4)]));
    rows.forEach((r, i) => { const g = el('g', { 'data-k': 'lm:tr' + i }, sv); r.forEach((c, j) => txt(g, c, tx + j * 78 + 34, ty + i * 30, { size: i ? 15 : 14, weight: i ? 500 : 800, fill: i === 0 ? SUB : j < 2 ? ORG : GRN })); fadeIn(g, .6 + i * .35); });
    const verdict = same ? `lim(x→${f2(a)}) f(x) = ${f2(Lm, 4)}` + (isNaN(fa) ? '（f(a) 沒定義也沒關係：極限只看靠近）' : '') : (isFinite(Lm) && isFinite(Rm) ? `左極限 ${f2(Lm, 4)} ≠ 右極限 ${f2(Rm, 4)} → 極限不存在` : '靠近時 f(x) 沒有趨近一個數（發散）→ 極限不存在');
    const vx = small ? 0 : tx, vy = small ? ty + 4 * 30 + 10 : ty + 4 * 30 + 20; G.wrap(verdict, 16, small ? Wd + 40 : 320).forEach((t, i) => T(sv, t, vx, vy + i * 24, { size: 16, weight: 800, fill: same ? GRN : RED, anchor: 'start', begin: 1.8, k: 'lm:v' + i }));
    if (p.note) T(sv, p.note, vx, vy + 54, { size: 14, fill: SUB, anchor: 'start', k: 'lm:n' });
    return fin(sv, small ? Wd + 60 : tx + 330, small ? vy + 64 : Math.max(Hd + 50, vy + 64)); };

  /* ---------- revolution：旋轉體體積（圓盤法／墊圈法）。曲線繞 x 軸轉出立體（斜看的橢圓切片一片片出現），體積 V = π∫(f² − g²)dx 由引擎數值積分 ---------- */
  R.revolution = async p => {
    const sv = el('svg', {}), small = ph(), f = cmp(p.f || p.fn || 'sqrt(x)', ['x']), gg = p.g ? cmp(p.g, ['x']) : null, a = num(p.a != null ? p.a : 0), b = num(p.b != null ? p.b : 4);
    if (!f) return sv; const ev = (h, x) => { try { const v = h(x); return isFinite(v) ? v : 0; } catch (e) { return 0; } };
    const N = 120, xs = Array.from({ length: N + 1 }, (_, i) => a + (b - a) * i / N), fm = Math.max(...xs.map(x => Math.abs(ev(f, x)))) || 1, Wd = small ? Math.min(AW() - 60, 380) : 460, sc = Math.min(Wd / (b - a), 120 / fm), x0 = 40, cy = 150;
    const X = x => x0 + (x - a) * sc, Yp = y => cy - y * sc, ry = 0.32;
    el('line', { x1: x0 - 20, x2: X(b) + 40, y1: cy, y2: cy, stroke: '#9a9aa3', 'stroke-width': 1.6, 'data-k': 'rv:ax' }, sv); txt(sv, 'x', X(b) + 46, cy + 5, { size: 15, fill: SUB });
    /* 立體外形：上下輪廓＋橢圓切片 */
    const top = xs.map(x => [X(x), Yp(ev(f, x))]), bot = xs.map(x => [X(x), Yp(-ev(f, x))]).reverse(); const body = el('path', { d: pathD(top.concat(bot)) + 'Z', fill: soft(BLUE, .14), stroke: 'none', 'data-k': 'rv:body' }, sv); fadeIn(body, 1.2);
    const nS = 9; for (let i = 0; i <= nS; i++) { const x = a + (b - a) * i / nS, r = Math.abs(ev(f, x)) * sc, ri = gg ? Math.abs(ev(gg, x)) * sc : 0, e = el('ellipse', { cx: X(x), cy, rx: Math.max(1, r * ry), ry: r, fill: 'none', stroke: BLUE, 'stroke-width': 1.4, opacity: .8, 'data-k': 'rv:s' + i }, sv); fadeIn(e, 1.3 + i * .1); if (gg && ri > 1) { const e2 = el('ellipse', { cx: X(x), cy, rx: ri * ry, ry: ri, fill: '#fff', stroke: ORG, 'stroke-width': 1.2, 'data-k': 'rv:w' + i }, sv); fadeIn(e2, 1.3 + i * .1); } }
    const cf = el('path', { d: pathD(top), fill: 'none', stroke: BLUE, 'stroke-width': 3.2, 'data-k': 'rv:f' }, sv); drawIn(cf, .2, 1); const cb = el('path', { d: pathD(bot), fill: 'none', stroke: BLUE, 'stroke-width': 1.6, 'stroke-dasharray': '5 4', 'data-k': 'rv:fb' }, sv); fadeIn(cb, 1.1);
    if (gg) { const gt = el('path', { d: pathD(xs.map(x => [X(x), Yp(ev(gg, x))])), fill: 'none', stroke: ORG, 'stroke-width': 2.6, 'data-k': 'rv:g' }, sv); drawIn(gt, .4, 1); }
    /* 一片代表切片 */
    const xm = a + (b - a) * .62, rm = Math.abs(ev(f, xm)) * sc, sl = el('g', { 'data-k': 'rv:sl' }, sv); el('rect', { x: X(xm) - 5, y: cy - rm, width: 10, height: 2 * rm, fill: soft(ORG, .5), stroke: ORG, 'stroke-width': 1.5 }, sl); txt(sl, gg ? 'R、r' : 'r = f(x)', X(xm) + 12, cy - rm / 2, { size: 14, weight: 700, fill: ORG, anchor: 'start' }); txt(sl, 'dx', X(xm), cy + rm + 18, { size: 13, fill: ORG, weight: 700 }); fadeIn(sl, 2.4);
    let V = 0; for (let i = 0; i < 2000; i++) { const x = a + (b - a) * (i + .5) / 2000, R1 = ev(f, x), r1 = gg ? ev(gg, x) : 0; V += Math.PI * (R1 * R1 - r1 * r1) * (b - a) / 2000; }
    const fs = String(p.f || 'sqrt(x)'), l1 = gg ? `墊圈法 V = π∫(R² − r²)dx = π∫[(${fs})² − (${p.g})²]dx（${f2(a)} 到 ${f2(b)}）` : `圓盤法 V = π∫[f(x)]²dx = π∫(${fs})²dx（${f2(a)} 到 ${f2(b)}）`, l2 = `= ${f2(V, 4)}` + (Math.abs(V / Math.PI - Math.round(V / Math.PI * 12) / 12) < 1e-6 ? `（= ${f2(V / Math.PI, 4)}π）` : '');
    T(sv, l1, x0 - 20, cy + fm * sc + 46, { size: small ? 13 : 15, weight: 700, anchor: 'start', k: 'rv:t1', begin: 2.6 }); T(sv, l2, x0 - 20, cy + fm * sc + 72, { size: 17, weight: 800, fill: GRN, anchor: 'start', k: 'rv:t2', begin: 2.8 });
    if (p.note) T(sv, p.note, x0 - 20, cy + fm * sc + 96, { size: 14, fill: SUB, anchor: 'start', k: 'rv:n' });
    return fin(sv, Math.max(X(b) + 60, l1.length * 13), cy + fm * sc + 104, 0, cy - fm * sc - 20); };

  /* ---------- contour：二變數函數等高線圖＋梯度（多變數微積分）。引擎用 marching squares 畫等高線、在格點畫梯度箭頭（指向上坡、垂直等高線）；
     給 point 時標出那一點的梯度向量與數值 ---------- */
  R.contour = async p => {
    const sv = el('svg', {}), small = ph(), f = cmp(p.f || p.fn || 'x^2 + y^2', ['x', 'y']); if (!f) return sv;
    const rg = arr(p.range || [-3, 3]).map(num), xr = [rg[0], rg[1]], yr = [rg.length > 2 ? rg[2] : rg[0], rg.length > 3 ? rg[3] : rg[1]], Sz = small ? Math.min(AW() - 70, 320) : 360, x0 = 40, y0 = 10, ev = (x, y) => { try { const v = f(x, y); return isFinite(v) ? v : NaN; } catch (e) { return NaN; } };
    const A = axes(sv, { x: x0, y: y0, w: Sz, h: Sz, xr, yr, xticks: niceTicks(xr[0], xr[1], 4), yticks: niceTicks(yr[0], yr[1], 4), xl: 'x', yl: 'y', k: 'ct', zero: true });
    const n = 60, grid = []; for (let j = 0; j <= n; j++) { grid.push([]); for (let i = 0; i <= n; i++) grid[j].push(ev(xr[0] + (xr[1] - xr[0]) * i / n, yr[0] + (yr[1] - yr[0]) * j / n)); }
    const vals = grid.flat().filter(isFinite), lo = Math.min(...vals), hi = Math.max(...vals), lv = p.levels ? arr(p.levels).map(num) : niceTicks(lo, hi, 9).filter(v => v > lo && v < hi);
    lv.forEach((L, li) => { let d = ''; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]], P0 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], seg = [];
        for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4]; if ((a - L) * (b - L) < 0) { const t = (L - a) / (b - a), pa = P0[e], pb = P0[(e + 1) % 4]; seg.push([pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t]); } }
        for (let q = 0; q + 1 < seg.length; q += 2) { const [s1, s2] = [seg[q], seg[q + 1]].map(([i2, j2]) => [A.X(xr[0] + (xr[1] - xr[0]) * i2 / n), A.Y(yr[0] + (yr[1] - yr[0]) * j2 / n)]); d += `M${s1[0].toFixed(1)},${s1[1].toFixed(1)}L${s2[0].toFixed(1)},${s2[1].toFixed(1)}`; } }
      const t = lv.length > 1 ? li / (lv.length - 1) : .5, pa = el('path', { d, fill: 'none', stroke: mixC('#2f6fd6', '#d1453b', t), 'stroke-width': 2, 'data-k': 'ct:l' + li }, sv); fadeIn(pa, .2 + li * .12); });
    /* 梯度箭頭 */
    if (p.grad !== false) { const h = 1e-4, gs = []; const m = 7; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = xr[0] + (xr[1] - xr[0]) * (i + .5) / m, y = yr[0] + (yr[1] - yr[0]) * (j + .5) / m, gx = (ev(x + h, y) - ev(x - h, y)) / 2 / h, gy = (ev(x, y + h) - ev(x, y - h)) / 2 / h; if (isFinite(gx) && isFinite(gy)) gs.push([x, y, gx, gy]); }
      const gm = Math.max(...gs.map(q => Math.hypot(q[2], q[3]))) || 1, L = Sz / m * .42, gg = el('g', { 'data-k': 'ct:gr' }, sv); gs.forEach(([x, y, gx, gy]) => { const r = Math.hypot(gx, gy) / gm; if (r < .05) return; const X1 = A.X(x), Y1 = A.Y(y), X2 = X1 + gx / gm * L / Math.max(r, .4) * r, Y2 = Y1 - gy / gm * L / Math.max(r, .4) * r; el('line', { x1: X1, y1: Y1, x2: X2, y2: Y2, stroke: GRY, 'stroke-width': 1.6 }, gg); arrowHead(gg, X1, Y1, X2, Y2, GRY, 7); }); fadeIn(gg, 1.4); }
    let l1 = `f(x, y) = ${p.f || 'x^2 + y^2'}　等高線上 f 一樣高`; const pt = p.point ? arr(p.point).map(num) : null;
    if (pt) { const h = 1e-5, gx = (ev(pt[0] + h, pt[1]) - ev(pt[0] - h, pt[1])) / 2 / h, gy = (ev(pt[0], pt[1] + h) - ev(pt[0], pt[1] - h)) / 2 / h, gm = Math.hypot(gx, gy) || 1, X1 = A.X(pt[0]), Y1 = A.Y(pt[1]); const g2 = arrow(sv, X1, Y1, X1 + gx / gm * 60, Y1 - gy / gm * 60, ORG, 3.4, 'ct:pg'); fadeIn(g2, 2); const dd = el('circle', { cx: X1, cy: Y1, r: 6, fill: ORG, 'data-k': 'ct:pt' }, sv); fadeIn(dd, 1.9); l1 = `∇f(${f2(pt[0])}, ${f2(pt[1])}) = (${f2(gx, 3)}, ${f2(gy, 3)})　|∇f| = ${f2(Math.hypot(gx, gy), 3)}（最陡的上坡方向）`; }
    T(sv, l1, x0, y0 + Sz + 50, { size: small ? 13 : 15, weight: 700, anchor: 'start', k: 'ct:t1', begin: 1.6 }); T(sv, p.note || '灰色箭頭＝梯度：指向上坡最陡的方向，而且永遠垂直等高線；線越密坡越陡', x0, y0 + Sz + 74, { size: small ? 12 : 14, fill: SUB, anchor: 'start', k: 'ct:t2' });
    return fin(sv, Math.max(x0 + Sz + 10, small ? 0 : 560), y0 + Sz + 84, -4, 0); };

  /* ---------- series：無窮級數（幾何、p 級數、調和、交錯調和，或自訂 aₙ）。長條＝每一項 aₙ，折線＝部分和 Sₙ，
     收斂的畫出極限虛線；判斷用的是對應的檢定（幾何看 |r|、p 級數看 p），自訂式子只說數值觀察 ---------- */
  R.series = async p => {
    const sv = el('svg', {}), small = ph(), ty = String(p.type || (p.r != null ? 'geometric' : p.p != null ? 'p' : p.an || p.term ? 'custom' : 'geometric')), n = Math.max(5, Math.min(40, Math.round(num(p.n || 20))));
    let an, lim = null, why = '', name = '';
    if (/geo/.test(ty)) { const a = num(p.a != null ? p.a : 1), r = num(p.r != null ? p.r : .5); an = k => a * Math.pow(r, k - 1); name = `Σ ${f2(a)}·(${f2(r)})ⁿ⁻¹`; if (Math.abs(r) < 1) { lim = a / (1 - r); why = `幾何級數 |r| = ${f2(Math.abs(r))} < 1 → 收斂到 a/(1−r) = ${f2(lim, 4)}`; } else why = `幾何級數 |r| ≥ 1 → 發散`; }
    else if (/alt/.test(ty)) { an = k => Math.pow(-1, k + 1) / k; lim = Math.log(2); name = 'Σ (−1)ⁿ⁺¹/n'; why = '交錯級數：項的絕對值遞減到 0 → 收斂（到 ln 2 ≈ 0.6931），但 Σ1/n 發散 → 條件收斂'; }
    else if (/harm/.test(ty)) { an = k => 1 / k; name = 'Σ 1/n'; why = '調和級數：項 → 0 但部分和會慢慢無限長大 → 發散（p = 1）'; }
    else if (/^p/.test(ty)) { const pp = num(p.p != null ? p.p : 2); an = k => 1 / Math.pow(k, pp); name = `Σ 1/n^${pp}`; if (pp > 1) { lim = pp === 2 ? Math.PI * Math.PI / 6 : pp === 4 ? Math.pow(Math.PI, 4) / 90 : null; if (lim == null) { let s2 = 0; for (let k = 1; k < 2e5; k++) s2 += an(k); lim = s2 + 1 / ((pp - 1) * Math.pow(2e5, pp - 1)); } why = `p 級數 p = ${pp} > 1 → 收斂` + (pp === 2 ? '（到 π²/6 ≈ 1.6449）' : `（≈ ${f2(lim, 4)}）`); } else why = `p 級數 p = ${pp} ≤ 1 → 發散`; }
    else { const fz = cmp(String(p.an || p.term || '1/n^2').replace(/\bn\b/g, 'x'), ['x']); an = k => { try { return fz(k); } catch (e) { return 0; } }; name = 'Σ ' + (p.an || p.term || '1/n²'); let s1 = 0, s2 = 0; for (let k = 1; k <= 1000; k++) s1 += an(k); s2 = s1; for (let k = 1001; k <= 4000; k++) s2 += an(k); why = Math.abs(s2 - s1) < 1e-3 * Math.max(1, Math.abs(s1)) ? `數值觀察：S₁₀₀₀ ≈ ${f2(s1, 4)}、S₄₀₀₀ ≈ ${f2(s2, 4)}，看起來收斂（要用檢定證明）` : `數值觀察：部分和還在明顯變化（S₁₀₀₀ ≈ ${f2(s1, 3)}、S₄₀₀₀ ≈ ${f2(s2, 3)}）→ 可能發散，要用檢定判斷`; }
    const terms = [], S = []; let acc = 0; for (let k = 1; k <= n; k++) { const t = an(k); terms.push(t); acc += t; S.push(acc); }
    const all = terms.concat(S, lim != null ? [lim] : [], [0]), ymx = Math.max(...all), ymn = Math.min(...all), pad = (ymx - ymn) * .1 || 1, Wd = small ? Math.min(AW() - 60, 380) : 560, Hd = 250, x0 = 50, y0 = 16;
    const A = axes(sv, { x: x0, y: y0, w: Wd, h: Hd, xr: [0, n + 1], yr: [ymn - (ymn < 0 ? pad : 0), ymx + pad], xticks: niceTicks(0, n, 5).filter(v => v > 0), yticks: niceTicks(ymn, ymx + pad, 4), xl: 'n', k: 'sr', zero: true });
    const bw = Wd / (n + 1) * .55; terms.forEach((t, i) => { const r = el('rect', { x: A.X(i + 1) - bw / 2, y: Math.min(A.Y(t), A.Y(0)), width: bw, height: Math.abs(A.Y(t) - A.Y(0)), fill: soft(t >= 0 ? BLUE : RED, .45), 'data-k': 'sr:b' + i }, sv); fadeIn(r, .2 + i * .05); });
    if (lim != null) { const l = el('line', { x1: x0, x2: x0 + Wd, y1: A.Y(lim), y2: A.Y(lim), stroke: GRN, 'stroke-width': 2, 'stroke-dasharray': '7 5', 'data-k': 'sr:lim' }, sv); fadeIn(l, 1.6); T(sv, '極限 ' + f2(lim, 4), x0 + Wd - 4, A.Y(lim) - 8, { size: 14, weight: 700, fill: GRN, anchor: 'end', begin: 1.6, k: 'sr:lt' }); }
    const sp = el('path', { d: pathD(S.map((v, i) => [A.X(i + 1), A.Y(v)])), fill: 'none', stroke: ORG, 'stroke-width': 3, 'data-k': 'sr:s' }, sv); drawIn(sp, .5, 1.8); S.forEach((v, i) => { const c0 = el('circle', { cx: A.X(i + 1), cy: A.Y(v), r: 3.4, fill: ORG, 'data-k': 'sr:p' + i }, sv); fadeIn(c0, .5 + i * 1.8 / n); });
    const lg = el('g', { 'data-k': 'sr:lg', transform: `translate(${Wd - 260},${Hd * .5})` }, sv); el('rect', { x: x0 + 10, y: y0 + 10, width: 14, height: 14, fill: soft(BLUE, .45) }, lg); txt(lg, '每一項 aₙ', x0 + 30, y0 + 22, { size: 13, anchor: 'start', fill: SUB }); el('line', { x1: x0 + 110, x2: x0 + 130, y1: y0 + 17, y2: y0 + 17, stroke: ORG, 'stroke-width': 3 }, lg); txt(lg, '部分和 Sₙ', x0 + 136, y0 + 22, { size: 13, anchor: 'start', fill: SUB });
    T(sv, `${name}　S${subs(n)} = ${f2(S[n - 1], 4)}`, x0, y0 + Hd + 50, { size: small ? 14 : 16, weight: 700, anchor: 'start', k: 'sr:t1' });
    G.wrap(p.note || why, 14, Wd + 20).forEach((t, i) => T(sv, t, x0, y0 + Hd + 76 + i * 22, { size: 14, weight: 700, fill: lim != null || /收斂/.test(why) && !/發散/.test(why) ? GRN : RED, anchor: 'start', k: 'sr:t2' + i, begin: 2 }));
    return fin(sv, x0 + Wd + 10, y0 + Hd + 106, -6, 0); };

  /* ======== 化學：化學式解析、原子量 ======== */
  const AM = { H: 1.008, He: 4.003, Li: 6.94, Be: 9.012, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.18, Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078, Ti: 47.867, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Br: 79.904, Ag: 107.87, Sn: 118.71, I: 126.9, Ba: 137.33, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2, U: 238.03, Se: 78.97, Sr: 87.62, Rb: 85.47, Cs: 132.91, As: 74.92, Ga: 69.72, Ge: 72.63 };
  const parseF = f => { const s = String(f).replace(/[₀-₉]/g, c => '0123456789'['₀₁₂₃₄₅₆₇₈₉'.indexOf(c)]).replace(/\s+/g, ''); let i = 0; const grp = () => { const m = {}; while (i < s.length && s[i] !== ')' && s[i] !== ']') { let sub; if (s[i] === '(' || s[i] === '[') { i++; sub = grp(); i++; } else if (/[A-Z]/.test(s[i])) { let e = s[i++]; while (/[a-z]/.test(s[i] || '')) e += s[i++]; sub = { [e]: 1 }; } else if (s[i] === '·' || s[i] === '*' || s[i] === '.') { i++; let k = ''; while (/[0-9]/.test(s[i] || '')) k += s[i++]; const rest = grp(); for (const e in rest) m[e] = (m[e] || 0) + rest[e] * (+k || 1); continue; } else { i++; continue; } let n = ''; while (/[0-9]/.test(s[i] || '')) n += s[i++]; for (const e in sub) m[e] = (m[e] || 0) + sub[e] * (+n || 1); } return m; }; return grp(); };
  const molar = f => { const m = parseF(f); let w = 0; for (const e in m) w += (AM[e] || 0) * m[e]; return w; };
  const prettyF = f => String(f).replace(/(\d+)/g, (d, _, off, str) => /[A-Za-z)\]]/.test(str[off - 1] || '') ? subs(d) : d);
  /* ---------- rxn：化學反應式配平＋計量（莫耳、質量、限量試劑）。係數由引擎解原子守恆的整數解；給 given 時算出每個物質的莫耳與質量 ---------- */
  R.rxn = async p => { if (!p.eq && !p.equation && (p.reactants || p.products)) p = { ...p, eq: arr(p.reactants).map(q => q && typeof q === 'object' ? q.f || q.formula || q.label || q.name : q).join(' + ') + ' -> ' + arr(p.products).map(q => q && typeof q === 'object' ? q.f || q.formula || q.label || q.name : q).join(' + ') };
    const sv = el('svg', {}), small = ph(), eq = String(p.eq || p.equation || p.reaction || 'C3H8 + O2 -> CO2 + H2O').replace(/⟶|→|=>|⇌|=/g, '->'), [lhs, rhs] = eq.split('->').map(x => (x || '').split(/\s\+\s|\+(?=[A-Z(\d])/).map(t => t.trim().replace(/^\d+\s*/, '')).filter(Boolean));
    const sp = lhs.concat(rhs), els = [...new Set(sp.flatMap(f => Object.keys(parseF(f))))];
    /* 原子守恆矩陣 → 分數高斯消去求零空間 */
    const M = els.map(e => sp.map((f, j) => toFr((parseF(f)[e] || 0) * (j < lhs.length ? 1 : -1)))); const rows = M.length, cols = sp.length; let r0 = 0; const piv = [];
    for (let c = 0; c < cols && r0 < rows; c++) { let pr = -1; for (let r = r0; r < rows; r++) if (!FA.z(M[r][c])) { pr = r; break; } if (pr < 0) continue; [M[pr], M[r0]] = [M[r0], M[pr]]; const pv = M[r0][c]; M[r0] = M[r0].map(v => FA.div(v, pv)); for (let r = 0; r < rows; r++) if (r !== r0 && !FA.z(M[r][c])) { const f = M[r][c]; M[r] = M[r].map((v, j) => FA.sub(v, FA.mul(f, M[r0][j]))); } piv.push(c); r0++; }
    const free = [...Array(cols).keys()].filter(c => !piv.includes(c)); let coef = null;
    if (free.length === 1) { const fc = free[0], x = Array(cols).fill([0, 1]); x[fc] = [1, 1]; piv.forEach((c, i) => { x[c] = FA.mul([-1, 1], M[i][fc]); }); const L = x.reduce((a, v) => a * v[1] / gcd(a, v[1]), 1); let ints = x.map(v => v[0] * L / v[1]); const g0 = ints.reduce((a, v) => gcd(a, v), 0); ints = ints.map(v => v / g0); if (ints.every(v => v > 0)) coef = ints; else if (ints.every(v => v < 0)) coef = ints.map(v => -v); }
    const cf = coef || sp.map(() => 1), fs = small ? 24 : 32;
    /* 方程式：係數用橘色彈出 */
    /* 每個分子畫成立體小球（顏色照化學慣例）：係數是幾就真的畫幾個，左右各數一次就看得出原子守恆 */
    const AT = { H: ['#eef1f6', 15], C: ['#4b5059', 21], O: ['#e2463b', 20], N: ['#3f6fd8', 20], Cl: ['#45b556', 23], Na: ['#8d63d2', 24], S: ['#e9c22f', 23], Mg: ['#7fc241', 23], Fe: ['#c56a34', 24], Cu: ['#c9784a', 24], Ca: ['#5aa88f', 25], K: ['#a066d8', 25], Al: ['#9fa8b6', 23], P: ['#ee8b2d', 22], Zn: ['#7f8fb0', 23], Ag: ['#b9c0ca', 24], F: ['#7fd0a0', 18], Br: ['#a5432f', 24], I: ['#6b3fa0', 25] }, dfs = el('defs', { class: 'artc' }, sv), pid = 'rx' + Math.random().toString(36).slice(2, 7), gr = {};
    const cx9 = document.createElement('canvas').getContext('2d'), tw = (s, z, w) => { cx9.font = `${w || 600} ${z}px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`; return Math.max(cx9.measureText(String(s)).width, W(s, z) * .9) + 1; };
    const ball = (g, e, x, y) => { const [c, r] = AT[e] || ['#8aa0b8', 22]; if (!gr[e]) { gr[e] = pid + e; const q = el('radialGradient', { id: gr[e], cx: '35%', cy: '30%', r: '75%' }, dfs); el('stop', { offset: 0, 'stop-color': mixC(c, '#ffffff', .7) }, q); el('stop', { offset: .45, 'stop-color': c }, q); el('stop', { offset: 1, 'stop-color': mixC(c, '#000000', .32) }, q); } el('circle', { cx: x, cy: y, r, fill: `url(#${gr[e]})`, class: 'artc' }, g); };   /* artc：深色外觀不換色，氫就是白的、碳就是黑的 */
    const mol = f => { const c = parseF(f), L = Object.entries(c), n = L.reduce((a, q) => a + q[1], 0); if (!n || n > 9) return null; const R9 = e => (AT[e] || [0, 22])[1]; if (n === 1) return [[L[0][0], 0, 0]]; if (L.length === 1 && n === 2) { const r = R9(L[0][0]); return [[L[0][0], -r * .72, 0], [L[0][0], r * .72, 0]]; }
      if (c.O === 1 && c.H === 1 && n === 3) { const m = L.find(q => q[0] !== 'O' && q[0] !== 'H'); if (m) return [[m[0], -34, 0], ['O', 0, 0], ['H', 25, 10]]; } if (n === 2) { const [a, b] = [L[0][0], L[1][0]], d = (R9(a) + R9(b)) * .74; return [[a, -d / 2, 0], [b, d / 2, 0]]; }
      const cen = L.filter(q => q[0] !== 'H').sort((a, b) => a[1] - b[1] || R9(b[0]) - R9(a[0]))[0] || L[0], rest = L.flatMap(([e, k]) => Array(k - (e === cen[0] ? 1 : 0)).fill(e)); const bent = rest.length === 2 && /^(O|S)$/.test(cen[0]) && rest.every(e => e === 'H' || e === 'O'), ang = i => bent ? Math.PI * (.5 + (i ? 1 : -1) * .29) : rest.length === 2 ? i * Math.PI : -Math.PI / 2 + (rest.length % 2 ? 0 : Math.PI / rest.length) + i * 2 * Math.PI / rest.length;
      const pt = rest.map((e, i) => { const d = (R9(cen[0]) + R9(e)) * (rest.length > 5 ? .95 : .76); return [e, Math.cos(ang(i)) * d, Math.sin(ang(i)) * d]; }); return [...pt.filter(q => q[2] < 0), [cen[0], 0, 0], ...pt.filter(q => q[2] >= 0)]; };
    const ms = sp.map(mol), drawM = ms.every(Boolean) && cf.reduce((a, b) => a + b, 0) <= 16 && !p.given, mk = small ? .8 : 1, bx = ms.map(m => { if (!m) return null; const e = m.map(([q, a, b]) => [a - (AT[q] || [0, 22])[1], a + (AT[q] || [0, 22])[1], b - (AT[q] || [0, 22])[1], b + (AT[q] || [0, 22])[1]]); return [Math.min(...e.map(q => q[0])), Math.max(...e.map(q => q[1])), Math.min(...e.map(q => q[2])), Math.max(...e.map(q => q[3]))]; });
    const fw = f => tw(prettyF(f), fs, 600), per = cf.map(c => c > 3 ? 2 : 1), eqw = sp.map((f, j) => (cf[j] !== 1 ? tw(cf[j], fs, 800) + 3 : 0) + fw(f)), mw = sp.map((f, j) => drawM ? (bx[j][1] - bx[j][0] + 8) * mk * per[j] : 0), CW = sp.map((f, j) => Math.max(eqw[j], mw[j]));
    let x = 0; const yq = 40, g = el('g', { 'data-k': 'rx:eq' }, sv), CX = [], gp = small ? 30 : 42; sp.forEach((f, j) => { if (j) { const ar = j === lhs.length, w = ar ? gp * 1.9 : gp; if (ar) el('path', { d: `M${x + w * .2},${yq - fs * .33} h${w * .6} m-9,-6 l9,6 l-9,6`, fill: 'none', stroke: INK, 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': 'rx:ar' }, g); else txt(g, '+', x + w / 2, yq, { size: fs }); x += w; }
      let xx = x + (CW[j] - eqw[j]) / 2; CX[j] = x + CW[j] / 2; if (cf[j] !== 1) { T(g, String(cf[j]), xx, yq, { size: fs, weight: 800, fill: ORG, anchor: 'start', begin: .6 + j * .15 }); xx += tw(cf[j], fs, 800) + 3; } txt(g, prettyF(f), xx, yq, { size: fs, weight: 600, anchor: 'start' }); x += CW[j]; });
    const W0 = x + 6; let ty = yq + 34;
    if (drawM) { const rh = bx.map(b => (b[3] - b[2] + 10) * mk), rows = cf.map((c, j) => Math.ceil(c / per[j])), HH = Math.max(...rows.map((r, j) => r * rh[j])), y0 = yq + 26; sp.forEach((f, j) => { for (let k = 0; k < cf[j]; k++) { const cw1 = (bx[j][1] - bx[j][0] + 8) * mk, inR = Math.min(per[j], cf[j] - Math.floor(k / per[j]) * per[j]), cx = CX[j] + ((k % per[j]) - (inR - 1) / 2) * cw1 - (bx[j][0] + bx[j][1]) / 2 * mk, cy = y0 + (HH - rows[j] * rh[j]) / 2 + (Math.floor(k / per[j]) + .5) * rh[j] - (bx[j][2] + bx[j][3]) / 2 * mk;
        const o = el('g', { 'data-k': `rx:m${j}_${k}`, transform: `translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${mk})` }, sv), o2 = el('g', {}, o); ms[j].forEach(([e, a, b]) => ball(o2, e, a, b)); fadeIn(o2, .3 + j * .25 + k * .08); } }); ty = y0 + HH + 18; }
    /* 原子數檢查表：每種原子左右各幾個 */
    { let xx = 0; const cz = small ? 17 : 19, L9 = els.map(e => { const L = lhs.reduce((a, f, j) => a + (parseF(f)[e] || 0) * cf[j], 0), Rr = rhs.reduce((a, f, j) => a + (parseF(f)[e] || 0) * cf[j + lhs.length], 0), t = `${L} ${L === Rr ? '=' : '≠'} ${Rr}`; return [e, L === Rr, t, 37 + tw(e, cz, 800) + tw(t, cz, 700) + 24]; }), tot = L9.reduce((a, q) => a + q[3] + 10, -10); let yy = ty; const lim = Math.max(W0, small ? 340 : 0); if (tot < lim * 1.2) xx = (lim - tot) / 2;
      L9.forEach(([e, ok, t, w], i) => { if (xx && xx + w > lim + 4) { xx = 0; yy += 48; } const gg = el('g', { 'data-k': 'rx:c' + i }, sv), c = ok ? GRN : RED; el('rect', { x: xx, y: yy, width: w, height: 38, rx: 19, fill: soft(c, .12) }, gg); ball(el('g', { transform: `translate(${xx + 20},${yy + 19}) scale(${11 / ((AT[e] || [0, 22])[1])})` }, gg), e, 0, 0); txt(gg, e, xx + 37, yy + 20, { size: cz, weight: 800, anchor: 'start', base: 'central' }); txt(gg, t, xx + w - 14, yy + 20, { size: cz, weight: 700, fill: c, anchor: 'end', base: 'central' }); fadeIn(gg, 1.2 + i * .15); xx += w + 10; }); ty = yy - 40; }
    let y = ty + 100, W1 = 0;
    /* 計量 */
    const given = p.given || null; if (given && coef) { const giv = Object.entries(given).map(([f, v]) => { const sv2 = String(v), n = /mol/.test(sv2) ? num(sv2) : /kg/.test(sv2) ? num(sv2) * 1000 / molar(f) : num(sv2) / molar(f), j = sp.findIndex(q => q.replace(/\s/g, '') === f.replace(/\s/g, '')); return { f, n, j }; }).filter(q => q.j >= 0);
      if (giv.length) { const re = giv.filter(q => q.j < lhs.length), lim = (re.length ? re : giv).reduce((a, q) => q.n / cf[q.j] < a.n / cf[a.j] ? q : a), ext = lim.n / cf[lim.j];
        const hd = ['物質', '係數', 'M (g/mol)', '反應掉／生成 (mol)', '質量 (g)'], cws = small ? [72, 42, 70, 110, 120] : [100, 56, 96, 150, 150]; let xx = 0; const gh = el('g', { 'data-k': 'rx:th' }, sv); hd.forEach((h, i) => { txt(gh, h, xx + cws[i] / 2, y, { size: 13, weight: 800, fill: SUB }); xx += cws[i]; }); fadeIn(gh, 1.8);
        sp.forEach((f, j) => { const n = ext * cf[j], m = n * molar(f), isG = giv.find(q => q.j === j), row = [prettyF(f), cf[j], f2(molar(f), 2), (j < lhs.length ? '−' : '+') + f2(n, 3), f2(m, 3) + (isG && lim.j !== j && j < lhs.length ? `（剩 ${f2(isG.n * molar(f) - m, 3)}）` : '')]; let xq = 0; const gr = el('g', { 'data-k': 'rx:tr' + j }, sv); if (lim.j === j) el('rect', { x: -4, y: y + 10 + j * 28, width: cws.reduce((a, b) => a + b) + 8, height: 26, rx: 6, fill: soft(ORG, .16) }, gr); row.forEach((c, i) => { txt(gr, String(c), xq + cws[i] / 2, y + 28 + j * 28, { size: 15, weight: i === 0 || (isG && i === 4) ? 700 : 500, fill: isG && i >= 3 ? BLUE : INK }); xq += cws[i]; }); fadeIn(gr, 2 + j * .2); });
        y += 40 + sp.length * 28; W1 = Math.max(W1, cws.reduce((a, b) => a + b)); G.wrap((giv.length > 1 ? `限量試劑：${prettyF(lim.f)}（n ÷ 係數最小），` : '') + `反應進行 ${f2(ext, 3)} 次「一份反應」：每個物質的莫耳 = 係數 × ${f2(ext, 3)}`, 14, W1).forEach(t => { T(sv, t, 0, y, { size: 14, weight: 700, fill: ORG, anchor: 'start', begin: 2.6, k: 'rx:lim' + y }); y += 22; }); y += 2; } }
    T(sv, p.note || (coef ? '反應前後，每種原子一樣多' : '這個式子找不到唯一的配平（檢查化學式）'), Math.max(W0, W1) / 2, y + 2, { size: small ? 15 : 17, fill: coef ? SUB : RED, anchor: 'middle', k: 'rx:n' });
    return fin(sv, Math.max(W0, W1, 300), y + 14, -6, 0); };

  /* ---------- phase：相圖（水、CO₂ 或自訂三相點／臨界點）。曲線用克勞修斯-克拉培隆式從真實數據算（log P 軸），
     給 point 時由引擎判斷那個溫度壓力下是固、液、氣或超臨界 ---------- */
  R.phase = async p => {
    const sv = el('svg', {}), small = ph(), sub0 = String(p.substance || p.type || 'water').toLowerCase(), co2 = /co2|二氧化碳/.test(sub0);
    const D = co2 ? { tp: [-56.6, 5.11], cp: [31.0, 72.8], mp1: null, sub1: [-78.5, 1], slope: 1, name: 'CO₂' } : { tp: [0.01, 0.006], cp: [374, 218], mp1: [0, 1], bp1: [100, 1], slope: -1, name: '水 H₂O' };
    const K = c => c + 273.15, ccLine = (a, b) => { const B = Math.log(b[1] / a[1]) / (1 / K(a[0]) - 1 / K(b[0])); return T0 => a[1] * Math.exp(B * (1 / K(a[0]) - 1 / K(T0))); };
    const vap = ccLine(D.tp, D.cp), sublim = co2 ? ccLine(D.sub1, D.tp) : (T0 => D.tp[1] * Math.exp(51000 / 8.314 * (1 / K(D.tp[0]) - 1 / K(T0))));
    const melt = P0 => co2 ? D.tp[0] + (Math.log10(P0) - Math.log10(D.tp[1])) * 6 : D.tp[0] - (P0 - D.tp[1]) * .0074;   /* 固液線：CO₂ 往右斜，水往左斜（實際很陡，這裡誇大才看得出來） */
    const Tr = co2 ? [-100, 66] : [-80, 490], Pr = co2 ? [0.3, 300] : [0.0008, 600], Wd = small ? Math.min(AW() - 70, 360) : 540, Hd = 330, x0 = 56, y0 = 14;
    const X = t => x0 + (t - Tr[0]) / (Tr[1] - Tr[0]) * Wd, Y = P0 => y0 + Hd - (Math.log10(P0) - Math.log10(Pr[0])) / (Math.log10(Pr[1]) - Math.log10(Pr[0])) * Hd;
    const ag = el('g', { 'data-k': 'pd:ax' }, sv); el('rect', { x: x0, y: y0, width: Wd, height: Hd, fill: 'none', stroke: '#b9b9c2', rx: 3 }, ag);
    for (let e = Math.ceil(Math.log10(Pr[0])); e <= Math.floor(Math.log10(Pr[1])); e++) { const v = Math.pow(10, e); el('line', { x1: x0, x2: x0 + Wd, y1: Y(v), y2: Y(v), stroke: '#ececf1' }, ag); txt(ag, v >= 1 ? String(v) : '10' + sup(e), x0 - 6, Y(v) + 5, { size: 13, fill: SUB, anchor: 'end' }); }
    niceTicks(Tr[0], Tr[1], 5).forEach(t => txt(ag, String(t), X(t), y0 + Hd + 18, { size: 13, fill: SUB })); txt(ag, 'T (°C)', x0 + Wd, y0 + Hd + 38, { size: 14, fill: SUB, anchor: 'end', weight: 600 }); txt(ag, 'P (atm，對數)', x0, y0 - 2, { size: 14, fill: SUB, anchor: 'start', weight: 600 });
    /* 區域底色（用多邊形近似）＋三條線 */
    const vp = [], sp2 = [], mp = []; for (let i = 0; i <= 60; i++) { const t = D.tp[0] + (D.cp[0] - D.tp[0]) * i / 60; vp.push([X(t), Y(vap(t))]); } for (let i = 0; i <= 60; i++) { const t = Tr[0] + (D.tp[0] - Tr[0]) * i / 60, P0 = sublim(t); if (P0 > Pr[0] * .5) sp2.push([X(t), Y(Math.max(P0, Pr[0]))]); }
    for (let i = 0; i <= 40; i++) { const P0 = D.tp[1] * Math.pow(Pr[1] / D.tp[1], i / 40); mp.push([X(melt(P0)), Y(P0)]); }
    const cp2 = clip(sv, x0, y0, Wd, Hd); [[sp2, 'sub', BLUE], [vp, 'vap', RED], [mp, 'melt', GRN]].forEach(([pts, k, c], i) => { const pa = el('path', { d: pathD(pts), fill: 'none', stroke: c, 'stroke-width': 3, 'clip-path': cp2, 'data-k': 'pd:' + k }, sv); drawIn(pa, .2 + i * .4, 1); });
    const tpd = el('circle', { cx: X(D.tp[0]), cy: Y(D.tp[1]), r: 6, fill: PUR, 'data-k': 'pd:tp' }, sv); fadeIn(tpd, 1.5); T(sv, `三相點 ${D.tp[0]}°C, ${D.tp[1]} atm`, X(D.tp[0]) + (co2 ? 10 : 10), Y(D.tp[1]) + 22, { size: 13, weight: 700, fill: PUR, anchor: 'start', begin: 1.5, k: 'pd:tpt' });
    const cpd = el('circle', { cx: X(D.cp[0]), cy: Y(D.cp[1]), r: 6, fill: ORG, 'data-k': 'pd:cp' }, sv); fadeIn(cpd, 1.7); T(sv, `臨界點 ${D.cp[0]}°C, ${D.cp[1]} atm`, X(D.cp[0]) - 14, Y(D.cp[1]) - 6, { size: 14.5, weight: 700, fill: ORG, anchor: 'end', begin: 1.7, k: 'pd:cpt' });
    const lab = [['固體', co2 ? -85 : -45, co2 ? 60 : 30], ['液體', co2 ? 5 : 160, co2 ? 120 : 60], ['氣體', co2 ? 10 : 230, co2 ? 1 : .02], ['超臨界', co2 ? 48 : 430, co2 ? 200 : 260]];
    lab.forEach(([s2, t, P0], i) => T(sv, s2, X(t), Y(P0), { size: i === 3 ? 13 : 17, weight: 800, fill: [BLUE, TEAL, GRY, ORG][i], begin: 1.9 + i * .1, k: 'pd:l' + i }));
    el('line', { x1: x0, x2: x0 + Wd, y1: Y(1), y2: Y(1), stroke: GRY, 'stroke-width': 1.3, 'stroke-dasharray': '6 4', 'data-k': 'pd:1atm' }, sv); txt(sv, '1 atm', x0 + Wd - 4, Y(1) - 6, { size: 12, fill: SUB, anchor: 'end' });
    let l1 = co2 ? '1 atm 時 CO₂ 在 −78.5°C 直接昇華（乾冰），三相點在 5.1 atm 以上才會有液體' : '水的固液線往左斜：加壓會讓冰融化（冰比水輕）；1 atm 時 0°C 熔、100°C 沸';
    if (p.point) { const pt = arr(p.point).map(num), t = pt[0], P0 = pt[1], st = (t > D.cp[0] && P0 > D.cp[1]) ? '超臨界流體' : P0 < (t < D.tp[0] ? sublim(t) : vap(Math.min(t, D.cp[0]))) && !(t > D.cp[0] && P0 > D.cp[1]) ? (t > D.cp[0] ? '氣體' : '氣體') : (t < melt(P0) ? '固體' : '液體');
      const d0 = el('circle', { cx: X(Math.max(Tr[0], Math.min(Tr[1], t))), cy: Y(Math.max(Pr[0], Math.min(Pr[1], P0 > 0 ? P0 : Pr[0]))), r: 7, fill: '#fff', stroke: INK, 'stroke-width': 3, 'data-k': 'pd:pt' }, sv); fadeIn(d0, 2.3); l1 = `${t}°C、${P0} atm 的 ${D.name} 是「${st}」`; }
    T(sv, l1, 0, y0 + Hd + 64, { size: small ? 13 : 15, weight: 700, anchor: 'start', k: 'pd:t1', begin: 2.3 }); if (p.note) T(sv, p.note, 0, y0 + Hd + 88, { size: 14, fill: SUB, anchor: 'start', k: 'pd:n' });
    return fin(sv, x0 + Wd + 10, y0 + Hd + (p.note ? 96 : 72), 0, 0); };

  /* ---------- kinetics：反應速率（零、一、二級）。濃度對時間＋線性化圖（ln[A] 或 1/[A] 對 t 是直線），半衰期由引擎算並標出 ---------- */
  R.kinetics = async p => {
    const sv = el('svg', {}), small = ph(), ord = Math.round(num(p.order != null ? p.order : 1)), k = num(p.k || .1), A0 = num(p.A0 || p.a0 || 1), unit = p.unit || 'M';
    const conc = t => ord === 0 ? Math.max(0, A0 - k * t) : ord === 1 ? A0 * Math.exp(-k * t) : A0 / (1 + k * A0 * t), th = ord === 0 ? A0 / (2 * k) : ord === 1 ? Math.LN2 / k : 1 / (k * A0), tEnd = num(p.t || th * (ord === 0 ? 2 : 4));
    const Wd = small ? Math.min(AW() - 70, 340) : 300, Hd = 210, x0 = 50, y0 = 22, gap = small ? 0 : 90;
    const A1 = axes(sv, { x: x0, y: y0, w: Wd, h: Hd, xr: [0, tEnd], yr: [0, A0 * 1.1], xticks: niceTicks(0, tEnd, 4), yticks: niceTicks(0, A0, 4), xl: 't', yl: `[A] (${unit})`, k: 'kn1' });
    const N = 160, c1 = el('path', { d: pathD(Array.from({ length: N + 1 }, (_, i) => { const t = tEnd * i / N; return [A1.X(t), A1.Y(conc(t))]; })), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'kn:c' }, sv); drawIn(c1, .2, 1.6);
    for (let j = 1; j <= (ord === 1 ? 3 : 1); j++) { const tj = ord === 1 ? th * j : th, yv = A0 / Math.pow(2, j); if (tj > tEnd) break; const g = el('g', { 'data-k': 'kn:h' + j }, sv); el('polyline', { points: `${A1.X(0)},${A1.Y(yv)} ${A1.X(tj)},${A1.Y(yv)} ${A1.X(tj)},${A1.Y(0)}`, fill: 'none', stroke: ORG, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' }, g); el('circle', { cx: A1.X(tj), cy: A1.Y(yv), r: 5, fill: ORG }, g); txt(g, j === 1 ? 't½' : j + 't½', A1.X(tj) + 6, A1.Y(yv) - 8, { size: 13, weight: 700, fill: ORG, anchor: 'start' }); fadeIn(g, 1.5 + j * .3); }
    /* 線性化 */
    const lin = ord === 0 ? [t => conc(t), '[A]', '斜率 = −k'] : ord === 1 ? [t => Math.log(conc(t)), 'ln[A]', '斜率 = −k'] : [t => 1 / conc(t), '1/[A]', '斜率 = +k'], vs = Array.from({ length: N + 1 }, (_, i) => lin[0](tEnd * i / N * (ord === 0 ? Math.min(1, A0 / k / tEnd) : 1))).filter(isFinite), lmn = Math.min(...vs), lmx = Math.max(...vs), pd = (lmx - lmn) * .1 || 1;
    const x2 = small ? x0 : x0 + Wd + gap, y2 = small ? y0 + Hd + 70 : y0, A2 = axes(sv, { x: x2, y: y2, w: Wd, h: Hd, xr: [0, tEnd], yr: [lmn - pd, lmx + pd], xticks: niceTicks(0, tEnd, 4), yticks: niceTicks(lmn - pd, lmx + pd, 4), xl: 't', yl: lin[1], k: 'kn2' });
    const c2 = el('path', { d: pathD(Array.from({ length: N + 1 }, (_, i) => { const t = tEnd * i / N; return [A2.X(t), A2.Y(lin[0](t))]; }).filter(q => isFinite(q[1]))), fill: 'none', stroke: GRN, 'stroke-width': 3, 'data-k': 'kn:l', 'clip-path': clip(sv, x2, y2, Wd, Hd) }, sv); drawIn(c2, 1, 1.4); T(sv, lin[2] + ' 的直線', x2 + Wd - 6, y2 + 20, { size: 14, weight: 700, fill: GRN, anchor: 'end', begin: 2.2, k: 'kn:lt' });
    const law = ['[A] = [A]₀ − kt，t½ = [A]₀/2k（越濃越久）', 'ln[A] = ln[A]₀ − kt，t½ = ln2 / k（跟濃度無關）', '1/[A] = 1/[A]₀ + kt，t½ = 1/(k[A]₀)（越濃越快）'][Math.max(0, Math.min(2, ord))];
    let yb = small ? y2 + Hd + 58 : y0 + Hd + 60; G.wrap(`${ord} 級反應：${law}`, small ? 13 : 15, small ? Wd + 20 : 2 * Wd + gap).forEach((t, i) => { T(sv, t, x0, yb, { size: small ? 13 : 15, weight: 700, anchor: 'start', k: 'kn:t1' + i }); yb += 24; }); T(sv, p.note || `k = ${f2(k)}，[A]₀ = ${f2(A0)} ${unit} → t½ = ${f2(th, 3)}`, x0, yb + 2, { size: 14, fill: ORG, weight: 700, anchor: 'start', k: 'kn:t2', begin: 1.8 });
    return fin(sv, small ? x0 + Wd + 10 : x2 + Wd + 10, yb + 12, -6, 0); };

  /* ---------- mccabe：McCabe-Thiele 蒸餾塔板數（化工單元操作）。相對揮發度 α 的平衡線、精餾段／提餾段操作線、q 線，
     引擎從塔頂 (xD, xD) 一階一階畫到 xB 以下，數出理論板數、進料板與最小回流比 ---------- */
  R.mccabe = async p => {
    const sv = el('svg', {}), small = ph(), a = num(p.alpha || p.a || 2.5) > 1 ? num(p.alpha || p.a || 2.5) : 2.5, xD = num(p.xD || .95), xB = num(p.xB || .05), zF = num(p.zF || p.xF || .5), q = num(p.q != null ? p.q : 1), Rr = num(p.R || p.reflux || 2);
    const eqy = x => a * x / (1 + (a - 1) * x), eqx = y => y / (a - (a - 1) * y), rect = x => Rr / (Rr + 1) * x + xD / (Rr + 1);
    /* q 線與精餾線交點 */
    let xi, yi; if (Math.abs(q - 1) < 1e-9) { xi = zF; yi = rect(zF); } else { const mq = q / (q - 1), bq = -zF / (q - 1); xi = (bq - xD / (Rr + 1)) / (Rr / (Rr + 1) - mq); yi = rect(xi); }
    const strip = x => yi + (yi - xB) / (xi - xB) * (x - xi), op = x => x >= xi ? rect(x) : strip(x);
    /* 最小回流：q 線與平衡線交點（夾點） */
    let xp = zF; if (Math.abs(q - 1) > 1e-9) { let lo = 0, hi = 1; for (let it = 0; it < 60; it++) { const m = (lo + hi) / 2, yq = q / (q - 1) * m - zF / (q - 1); if ((eqy(m) - yq) * (eqy(lo) - (q / (q - 1) * lo - zF / (q - 1))) > 0) lo = m; else hi = m; } xp = (lo + hi) / 2; } const yp = eqy(xp), Rmin = (xD - yp) / (yp - xp);
    const Sz = small ? Math.min(AW() - 70, 340) : 380, x0 = 50, y0 = 14, X = v => x0 + v * Sz, Y = v => y0 + Sz - v * Sz;
    const A = axes(sv, { x: x0, y: y0, w: Sz, h: Sz, xr: [0, 1], yr: [0, 1], xticks: [0, .2, .4, .6, .8, 1], yticks: [0, .2, .4, .6, .8, 1], xl: 'x（液相）', yl: 'y（汽相）', k: 'mc' }); void A;
    el('line', { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: GRY, 'stroke-width': 1.4, 'data-k': 'mc:d' }, sv);
    const ec = el('path', { d: pathD(Array.from({ length: 81 }, (_, i) => [X(i / 80), Y(eqy(i / 80))])), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'mc:eq' }, sv); drawIn(ec, .2, 1);
    const l1 = el('line', { x1: X(xi), y1: Y(yi), x2: X(xD), y2: Y(xD), stroke: GRN, 'stroke-width': 2.4, 'data-k': 'mc:r' }, sv); fadeIn(l1, .9); const l2 = el('line', { x1: X(xB), y1: Y(xB), x2: X(xi), y2: Y(yi), stroke: PUR, 'stroke-width': 2.4, 'data-k': 'mc:s' }, sv); fadeIn(l2, 1); const l3 = el('line', { x1: X(zF), y1: Y(zF), x2: X(xi), y2: Y(yi), stroke: ORG, 'stroke-width': 2, 'stroke-dasharray': '5 4', 'data-k': 'mc:q' }, sv); fadeIn(l3, 1.1);
    /* 階梯 */
    let x = xD, y = xD, n = 0, feed = 0; const st = []; while (n < 40) { const xn = eqx(y); st.push([x, y, xn]); n++; if (!feed && xn <= xi) feed = n; if (xn <= xB) break; const yn = op(xn); if (yn <= xn + 1e-6) { n = Infinity; break; } x = xn; y = yn; }
    const sd = Math.min(.18, 1.6 / Math.max(1, st.length)); st.forEach(([xa, ya, xn], i) => { const yn = i + 1 < st.length ? st[i + 1][1] : xn, d = `M${X(xa)},${Y(ya)} L${X(xn)},${Y(ya)} L${X(xn)},${Y(Math.max(i + 1 < st.length ? yn : xn, 0))}`, pa = el('path', { d, fill: 'none', stroke: RED, 'stroke-width': 2, 'data-k': 'mc:st' + i }, sv); fadeIn(pa, 1.4 + i * sd); if (st.length <= 14) T(sv, String(i + 1), X(xn) - 4, Y(ya) - 6, { size: 12, weight: 800, fill: RED, anchor: 'end', begin: 1.4 + i * sd, k: 'mc:sn' + i }); });
    [[xD, 'x_D'], [zF, 'z_F'], [xB, 'x_B']].forEach(([v, s2], i) => { const d0 = el('circle', { cx: X(v), cy: Y(v), r: 4.5, fill: INK, 'data-k': 'mc:p' + i }, sv); void d0; txt(sv, s2.replace('_D', 'ᴅ').replace('_F', 'ꜰ').replace('_B', 'ʙ'), X(v) + 6, Y(v) + 18, { size: 13, weight: 700, fill: INK, anchor: 'start' }); });
    const tx = small ? 0 : x0 + Sz + 30, ty = small ? y0 + Sz + 50 : 40, lines = isFinite(n) ? [[`理論板數 ≈ ${n} 板（含再沸器）`, RED], [`進料板：第 ${feed} 板`, ORG], [`回流比 R = ${f2(Rr)}，最小 Rmin ≈ ${f2(Rmin, 3)}`, GRN], [`α = ${f2(a)}，q = ${f2(q)}`, SUB]] : [[`R = ${f2(Rr)} 小於最小回流比 ${f2(Rmin, 3)} → 永遠到不了（夾點）`, RED]];
    lines.forEach(([t, c], i) => T(sv, t, tx, ty + i * 30, { size: 16, weight: 700, fill: c, anchor: 'start', begin: 1.2 + i * .15, k: 'mc:t' + i }));
    G.wrap(p.note || '藍＝平衡線、綠＝精餾段操作線、紫＝提餾段、橘虛線＝q 線；每一階＝一塊理論板', 13, 320).forEach((t, i) => T(sv, t, tx, ty + lines.length * 30 + 6 + i * 20, { size: 13, fill: SUB, anchor: 'start', k: 'mc:n' + i }));
    return fin(sv, small ? x0 + Sz + 10 : tx + 330, small ? ty + lines.length * 30 + 20 : y0 + Sz + 40, -4, 0); };

  /* ---------- pvcycle：熱力循環 P–V 圖（卡諾、奧圖、狄賽爾，或自訂過程）。等溫 PV = 常數、絕熱 PVᵞ = 常數、等容、等壓都由引擎算曲線；
     圍起來的面積＝淨功，標出各段吸放熱，效率用公式算 ---------- */
  R.pvcycle = async p => {
    const sv = el('svg', {}), small = ph(), ty = String(p.type || p.cycle || 'carnot').toLowerCase(), g = num(p.gamma || (/otto|diesel/.test(ty) ? 1.4 : 1.67)), nR = 1;
    let st = [], segs = [], eff = '', nm = '';
    const iso = (a, b) => t => { const V = a[0] + (b[0] - a[0]) * t; return [V, a[0] * a[1] / V]; }, adi = (a, b) => t => { const V = a[0] + (b[0] - a[0]) * t; return [V, a[1] * Math.pow(a[0] / V, g)]; }, lin = (a, b) => t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (/otto/.test(ty)) { const r = num(p.r || 8), V1 = 1, P1 = 1, V2 = V1 / r, P2 = P1 * Math.pow(r, g), P3 = P2 * num(p.heat || 2.2), P4 = P3 / Math.pow(r, g); st = [[V1, P1], [V2, P2], [V2, P3], [V1, P4]]; segs = [[adi, '絕熱壓縮'], [lin, '等容加熱 Q_in'], [adi, '絕熱膨脹（作功）'], [lin, '等容放熱 Q_out']]; nm = `奧圖循環（汽油引擎），壓縮比 r = ${r}`; eff = `η = 1 − 1/r^(γ−1) = ${f2((1 - Math.pow(r, 1 - g)) * 100, 1)}%`; }
    else if (/diesel/.test(ty)) { const r = num(p.r || 18), rc = num(p.rc || 2), V1 = 1, P1 = 1, V2 = V1 / r, P2 = P1 * Math.pow(r, g), V3 = V2 * rc, P4 = P2 * Math.pow(V3 / V1, g); st = [[V1, P1], [V2, P2], [V3, P2], [V1, P4]]; segs = [[adi, '絕熱壓縮'], [lin, '等壓加熱 Q_in'], [adi, '絕熱膨脹'], [lin, '等容放熱']]; nm = `狄賽爾循環，r = ${r}，截止比 rc = ${rc}`; eff = `η = 1 − (rc^γ − 1)/(γ r^(γ−1)(rc − 1)) = ${f2((1 - (Math.pow(rc, g) - 1) / (g * Math.pow(r, g - 1) * (rc - 1))) * 100, 1)}%`; }
    else { const TH = num(p.TH || 500), TC = num(p.TC || 300), V1 = 1, V2 = num(p.ratio || 3), P1 = nR * TH / V1, P2 = nR * TH / V2, V3 = V2 * Math.pow(TH / TC, 1 / (g - 1)), P3 = nR * TC / V3, V4 = V1 * Math.pow(TH / TC, 1 / (g - 1)), P4 = nR * TC / V4; st = [[V1, P1], [V2, P2], [V3, P3], [V4, P4]]; segs = [[iso, '等溫吸熱 Q_H'], [adi, '絕熱膨脹'], [iso, '等溫放熱 Q_C'], [adi, '絕熱壓縮']]; nm = `卡諾循環 T_H = ${TH} K、T_C = ${TC} K`; eff = `η = 1 − T_C/T_H = ${f2((1 - TC / TH) * 100, 1)}%（同溫度間最高的效率）`; }
    const pts = []; segs.forEach(([fn], i) => { const a = st[i], b = st[(i + 1) % st.length], f = fn(a, b); for (let j = 0; j <= 40; j++) pts.push(f(j / 40)); });
    const Vs = pts.map(q => q[0]), Ps = pts.map(q => q[1]), Wd = small ? Math.min(AW() - 60, 360) : 420, Hd = 280, x0 = 50, y0 = 16, Vr = [0, Math.max(...Vs) * 1.12], Pr = [0, Math.max(...Ps) * 1.12];
    const A = axes(sv, { x: x0, y: y0, w: Wd, h: Hd, xr: Vr, yr: Pr, xticks: [], yticks: [], xl: 'V', yl: 'P', k: 'pv' });
    const area = el('path', { d: pathD(pts.map(q => [A.X(q[0]), A.Y(q[1])])) + 'Z', fill: soft(GOLD, .3), stroke: 'none', 'data-k': 'pv:w' }, sv); fadeIn(area, 2.2); T(sv, 'W（淨功）', A.X((Math.min(...Vs) + Math.max(...Vs)) / 2), A.Y((Math.min(...Ps) + Math.max(...Ps)) / 2.4), { size: 15, weight: 800, fill: '#a07800', begin: 2.4, k: 'pv:wt' });
    segs.forEach(([fn, lab], i) => { const a = st[i], b = st[(i + 1) % st.length], f = fn(a, b), sp = Array.from({ length: 41 }, (_, j) => f(j / 40)), c = /吸|加熱|Q_in|Q_H/.test(lab) ? RED : /放/.test(lab) ? BLUE : PUR, pa = el('path', { d: pathD(sp.map(q => [A.X(q[0]), A.Y(q[1])])), fill: 'none', stroke: c, 'stroke-width': 3, 'data-k': 'pv:s' + i }, sv); drawIn(pa, .3 + i * .45, .5);
      const m = sp[20], m2 = sp[22]; arrowHead(sv, A.X(m[0]), A.Y(m[1]), A.X(m2[0]), A.Y(m2[1]), c, 11).setAttribute('data-k', 'pv:a' + i);
      T(sv, `${i + 1}→${(i + 1) % st.length + 1}　${lab}`, x0 + Wd + 16, y0 + 40 + i * 28, { size: 14, weight: 700, fill: c, anchor: 'start', begin: .3 + i * .45, k: 'pv:l' + i }); });
    st.forEach((q, i) => { const d0 = el('circle', { cx: A.X(q[0]), cy: A.Y(q[1]), r: 5, fill: INK, 'data-k': 'pv:p' + i }, sv); void d0; txt(sv, String(i + 1), A.X(q[0]) - 8, A.Y(q[1]) - 8, { size: 14, weight: 800, anchor: 'end' }); });
    T(sv, nm, x0, y0 + Hd + 40, { size: small ? 13 : 15, weight: 700, anchor: 'start', k: 'pv:t1' }); T(sv, eff, x0, y0 + Hd + 66, { size: 16, weight: 800, fill: GRN, anchor: 'start', begin: 2.4, k: 'pv:t2' }); T(sv, p.note || '紅＝吸熱、藍＝放熱、紫＝絕熱（不吸放熱）；順時針繞一圈＝對外作功', x0, y0 + Hd + 90, { size: 13, fill: SUB, anchor: 'start', k: 'pv:t3' });
    return fin(sv, x0 + Wd + 190, y0 + Hd + 100, -10, 0); };

  /* ======== 語文 ======== */
  /* ---------- poem：詩詞（絕句、律詩、詞）。一句一句像寫字一樣出現；韻腳自動圈在偶數句末（也可自己給 rhyme），pairs 標對仗的兩句、字對字連線；
     notes 在字旁加註；vertical:true 直書右到左 ---------- */
  R.poem = async p => {
    const sv = el('svg', {}), small = ph(), lines = arr(p.lines || p.text || []).map(String).map(t => t.replace(/[，。！？、；：,.!?]/g, '').trim()).filter(Boolean).slice(0, 12), vert = !!p.vertical && !small;
    if (!lines.length) return sv; const maxL = Math.max(...lines.map(l => [...l].length)), fs = small ? (maxL > 7 ? 24 : 28) : (maxL > 9 ? 28 : 34), gap = fs * 1.25, lg = fs * (vert ? 1.6 : 1.9);
    const rhyme = p.rhyme ? new Set(arr(p.rhyme).map(Number)) : new Set(lines.map((_, i) => i).filter(i => i % 2 === 1 || (i === 0 && lines.length >= 4 && p.firstRhyme))), notes = p.notes || {}, pairs = arr(p.pairs).map(q => Array.isArray(q) ? q.map(Number) : [num(q.a), num(q.b)]);
    const top = (p.title ? 56 : 10) + (p.author ? 0 : 0); if (p.title) { T(sv, p.title, 0, 28, { size: 24, weight: 800, anchor: 'start', k: 'pm:t' }); if (p.author) T(sv, p.author, [...p.title].length * 25 + 14, 28, { size: 16, fill: SUB, anchor: 'start', k: 'pm:a' }); }
    const pos = (i, j) => vert ? [(lines.length - 1 - i) * lg + fs / 2, top + j * gap + fs] : [j * gap + fs / 2, top + i * lg + fs];
    const pairSet = new Map(); pairs.forEach(([a, b], k) => { pairSet.set(a, k); pairSet.set(b, k); });
    lines.forEach((l, i) => { const ch = [...l], b0 = .2 + i * .4; if (pairSet.has(i)) { const [x1, y1] = pos(i, 0), [x2, y2] = pos(i, ch.length - 1), bg = el('rect', vert ? { x: x1 - fs * .7, y: y1 - fs * 1.05, width: fs * 1.4, height: y2 - y1 + fs * 1.5, rx: 10 } : { x: x1 - fs * .7, y: y1 - fs * 1.05, width: x2 - x1 + fs * 1.4, height: fs * 1.5, rx: 10 }, sv); bg.setAttribute('fill', soft([TEAL, PUR, GOLD][pairSet.get(i) % 3], .14)); bg.setAttribute('data-k', 'pm:bg' + i); fadeIn(bg, b0); }
      ch.forEach((c, j) => { const [x, y] = pos(i, j), last = j === ch.length - 1, rh = last && rhyme.has(i), t = txt(sv, c, x, y, { size: fs, weight: rh ? 800 : 500, fill: rh ? ORG : INK, k: 'pm:' + i + ':' + j }); t.setAttribute('font-family', '"Noto Serif TC","Songti TC","PMingLiU",serif'); fadeIn(t, b0 + j * .06, .3);
        if (rh) { const ci = el('circle', { cx: x, cy: y - fs * .36, r: fs * .62, fill: 'none', stroke: ORG, 'stroke-width': 2, 'data-k': 'pm:r' + i }, sv); fadeIn(ci, b0 + ch.length * .06 + .2); } }); });
    /* 對仗：字對字連線 */
    pairs.forEach(([a, b], k) => { if (!lines[a] || !lines[b]) return; const n = Math.min([...lines[a]].length, [...lines[b]].length), g = el('g', { 'data-k': 'pm:pr' + k }, sv); for (let j = 0; j < n; j++) { const [x1, y1] = pos(a, j), [x2, y2] = pos(b, j); el('line', vert ? { x1: x1 - fs * .55, y1: y1 - fs * .35, x2: x2 + fs * .55, y2: y2 - fs * .35 } : { x1, y1: y1 + fs * .22, x2, y2: y2 - fs * .95, stroke: '' }, g).setAttribute('stroke', soft([TEAL, PUR, GOLD][k % 3], .9)); } g.setAttribute('stroke-width', 1.6); g.setAttribute('stroke-dasharray', '3 3'); fadeIn(g, .4 + lines.length * .4); });
    /* 註解：找出字的位置 */
    let ny = vert ? top + maxL * gap + 40 : top + lines.length * lg + 24, nW = 0; Object.entries(notes).slice(0, 5).forEach(([w, n], k) => { lines.forEach((l, i) => { const j = l.indexOf(w); if (j < 0) return; const [x, y] = pos(i, j); const u = el('line', vert ? { x1: x + fs * .62, y1: y - fs * .9, x2: x + fs * .62, y2: y - fs * .9 + [...w].length * gap - gap * .2 } : { x1: x - fs * .5, y1: y + fs * .22, x2: x - fs * .5 + [...w].length * gap - gap * .2, y2: y + fs * .22 }, sv); u.setAttribute('stroke', BLUE); u.setAttribute('stroke-width', 2.4); u.setAttribute('data-k', 'pm:u' + k); fadeIn(u, 1 + lines.length * .4 + k * .25); });
      const t = T(sv, `「${w}」${n}`, 0, ny + k * 26, { size: 15, fill: BLUE, weight: 600, anchor: 'start', begin: 1 + lines.length * .4 + k * .25, k: 'pm:n' + k }); void t; nW = Math.max(nW, ([...w].length + [...String(n)].length + 2) * 15); });
    const nN = Math.min(5, Object.keys(notes).length), yy = ny + nN * 26 + (nN ? 8 : 0), info = p.note || (rhyme.size ? `韻腳：${[...rhyme].filter(i => lines[i]).map(i => [...lines[i]].pop()).join('、')}` + (pairs.length ? '；同色底的兩句對仗（字字相對）' : '') : '');
    if (info) T(sv, info, 0, yy + 8, { size: 15, weight: 700, fill: ORG, anchor: 'start', k: 'pm:i', begin: .6 + lines.length * .4 });
    const W1 = vert ? lines.length * lg : maxL * gap; return fin(sv, Math.max(W1, nW, info.length * 15, p.title ? 260 : 0), yy + 20, -10, 0); };

  /* ---------- gloss：文言文逐字解釋。原文每個詞一格、底下小字寫意思（詞性、通假、古今異義），hl 標現在講的詞，最後翻成白話 ---------- */
  R.gloss = async p => {
    const sv = el('svg', {}), small = ph(), ws = arr(p.words || p.items).map(w => typeof w === 'string' ? { t: w } : { t: String(w.t || w.w || w.word || ''), n: String(w.n || w.note || w.m || w.mean || ''), tag: w.tag || w.type || '' }), hl = new Set(arr(p.hl).map(Number)), fs = small ? 28 : 34, maxW = small ? AW() - 30 : 820;
    let x = 0, y = 40, rowH = 0; const cells = ws.map((w, i) => { const cw = Math.max([...w.t].length * fs * 1.05, Math.min(130, Math.max(...G.wrap(w.n, 14, 120).map(l => [...l].length * 14.2)) || 0)) + 18; if (x + cw > maxW && x) { x = 0; y += rowH + 30; rowH = 0; } const nl = w.n ? G.wrap(w.n, 14, cw - 6) : [], h = fs + 18 + nl.length * 19 + (w.tag ? 20 : 0); const c = { x, y, cw, nl, w, i, h }; x += cw + 8; rowH = Math.max(rowH, h); return c; });
    let W1 = 0; cells.forEach(({ x, y, cw, nl, w, i, h }) => { const g = el('g', { 'data-k': 'gl:' + i }, sv), on = hl.has(i); el('rect', { x, y: y - fs, width: cw, height: h, rx: 10, fill: on ? soft(ORG, .16) : w.n ? soft(BLUE, .06) : 'none', stroke: on ? ORG : 'none', 'stroke-width': 2 }, g);
      const t = txt(g, w.t, x + cw / 2, y + 4, { size: fs, weight: 700, fill: on ? ORG : INK }); t.setAttribute('font-family', '"Noto Serif TC","Songti TC","PMingLiU",serif');
      if (w.tag) txt(g, w.tag, x + cw / 2, y + 24, { size: 12, weight: 700, fill: PUR }); nl.forEach((l, k) => txt(g, l, x + cw / 2, y + (w.tag ? 44 : 26) + k * 19, { size: 14, fill: on ? ORG : BLUE, weight: 600 })); fadeIn(g, .2 + i * .22); W1 = Math.max(W1, x + cw); });
    const yb = y + rowH + 6; let ln = 0; if (p.tr || p.translation) G.wrap('白話：' + (p.tr || p.translation), 17, Math.min(maxW, Math.max(W1, 420))).forEach((l, k) => { T(sv, l, 0, yb + 10 + k * 26, { size: 17, weight: 700, fill: GRN, anchor: 'start', begin: .4 + ws.length * .22, k: 'gl:tr' + k }); ln++; });
    if (p.note) T(sv, p.note, 0, yb + 16 + ln * 26, { size: 14, fill: SUB, anchor: 'start', k: 'gl:n' });
    return fin(sv, Math.max(W1, 300), yb + 26 + ln * 26 + (p.note ? 18 : 0), -4, 0); };

  /* ---------- tense：英文時態時間線。依時態名稱由引擎畫課本的標準示意（點、持續、到現在為止、在另一件事之前…）並寫出公式；
     sentence 是例句（可在 hl 標動詞部分） ---------- */
  const TENSE = { 'simple present': ['repeat', 'V / V-s', '習慣、事實、常態'], 'present simple': ['repeat', 'V / V-s', '習慣、事實、常態'], 'simple past': ['past', 'V-ed（過去式）', '過去某時已經結束'], 'past simple': ['past', 'V-ed（過去式）', '過去某時已經結束'], 'simple future': ['future', 'will + V', '未來會發生'], 'future simple': ['future', 'will + V', '未來會發生'],
    'present progressive': ['nowp', 'am/is/are + V-ing', '說話的此刻正在進行'], 'present continuous': ['nowp', 'am/is/are + V-ing', '說話的此刻正在進行'], 'past progressive': ['pastp', 'was/were + V-ing', '過去某一刻正在進行'], 'past continuous': ['pastp', 'was/were + V-ing', '過去某一刻正在進行'], 'future progressive': ['futp', 'will be + V-ing', '未來某一刻正在進行'], 'future continuous': ['futp', 'will be + V-ing', '未來某一刻正在進行'],
    'present perfect': ['tonow', 'have/has + p.p.', '從過去持續到現在，或過去發生、影響到現在'], 'past perfect': ['before', 'had + p.p.', '過去某件事「之前」就已經完成（過去的過去）'], 'future perfect': ['futdone', 'will have + p.p.', '到未來某時為止已經完成'],
    'present perfect progressive': ['tonowp', 'have/has been + V-ing', '從過去一直做到現在（還在做）'], 'present perfect continuous': ['tonowp', 'have/has been + V-ing', '從過去一直做到現在（還在做）'], 'past perfect progressive': ['beforep', 'had been + V-ing', '過去某時之前一直在做'], 'past perfect continuous': ['beforep', 'had been + V-ing', '過去某時之前一直在做'] };
  const TZH = { '現在簡單式': 'simple present', '簡單現在式': 'simple present', '過去簡單式': 'simple past', '簡單過去式': 'simple past', '未來簡單式': 'simple future', '現在進行式': 'present progressive', '過去進行式': 'past progressive', '未來進行式': 'future progressive', '現在完成式': 'present perfect', '過去完成式': 'past perfect', '未來完成式': 'future perfect', '現在完成進行式': 'present perfect progressive', '過去完成進行式': 'past perfect progressive' };
  R.tense = async p => {
    const sv = el('svg', {}), small = ph(), raw = String(p.tense || p.name || 'present perfect').trim(), key = TZH[raw] || raw.toLowerCase().replace(/tense/, '').trim(), D = TENSE[key] || TENSE['present perfect'], ty = D[0];
    const Wd = small ? Math.min(AW() - 30, 520) : 640, y = 120, X = t => 20 + (t + 1) * (Wd - 40) / 2;   /* t: −1 過去 … 0 現在 … 1 未來 */
    const g = el('g', { 'data-k': 'tn:ax' }, sv); el('line', { x1: 10, x2: Wd, y1: y, y2: y, stroke: INK, 'stroke-width': 2.4 }, g); arrowHead(g, Wd - 20, y, Wd, y, INK, 12);
    [[-0.85, 'Past 過去'], [0, 'Now 現在'], [0.85, 'Future 未來']].forEach(([t, l]) => { el('line', { x1: X(t), x2: X(t), y1: y - 8, y2: y + 8, stroke: INK, 'stroke-width': 2 }, g); txt(g, l, X(t), y + 30, { size: 15, weight: 700, fill: t === 0 ? ORG : SUB }); });
    el('line', { x1: X(0), x2: X(0), y1: 30, y2: y + 8, stroke: ORG, 'stroke-width': 1.6, 'stroke-dasharray': '5 4' }, g);
    const dot = (t, c, k, b) => { const d = el('circle', { cx: X(t), cy: y - 28, r: 9, fill: c, 'data-k': 'tn:' + k }, sv); fadeIn(d, b); return d; }, cross = (t, c, k, b) => { const d = el('path', { d: `M${X(t) - 8},${y - 36} L${X(t) + 8},${y - 20} M${X(t) - 8},${y - 20} L${X(t) + 8},${y - 36}`, stroke: c, 'stroke-width': 3.4, 'data-k': 'tn:' + k }, sv); fadeIn(d, b); };
    const bar = (t0, t1, c, k, b, wavy, arr2) => { let d; if (wavy) { d = `M${X(t0)},${y - 28}`; const n = Math.max(4, Math.round((X(t1) - X(t0)) / 14)); for (let i = 1; i <= n; i++) d += ` Q${X(t0) + (X(t1) - X(t0)) * (i - .5) / n},${y - 28 + (i % 2 ? -10 : 10)} ${X(t0) + (X(t1) - X(t0)) * i / n},${y - 28}`; } else d = `M${X(t0)},${y - 28} L${X(t1)},${y - 28}`; const pa = el('path', { d, fill: 'none', stroke: c, 'stroke-width': 5, 'stroke-linecap': 'round', 'data-k': 'tn:' + k }, sv); drawIn(pa, b, .9); if (arr2) { const h = arrowHead(sv, X(t1) - 10, y - 28, X(t1) + 4, y - 28, c, 14); fadeIn(h, b + .9); } };
    const lab = (t, s2, c, k, b, dy) => T(sv, s2, X(t), y - 50 - (dy || 0), { size: 14, weight: 700, fill: c, begin: b, k: 'tn:l' + k });
    if (ty === 'repeat') { [-0.8, -0.45, -0.1, 0.25, 0.6].forEach((t, i) => cross(t, BLUE, 'x' + i, .3 + i * .15)); lab(0, '一再發生／一直是如此', BLUE, 0, 1.1, 18); }
    else if (ty === 'past') { dot(-0.5, BLUE, 'd', .4); lab(-0.5, '發生並結束', BLUE, 0, .6); }
    else if (ty === 'future') { dot(0.55, BLUE, 'd', .4); lab(0.55, '將會發生', BLUE, 0, .6); }
    else if (ty === 'nowp') { bar(-0.18, 0.18, BLUE, 'b', .3, 1); lab(0, '此刻正在做', BLUE, 0, 1.1, 14); }
    else if (ty === 'pastp') { bar(-0.7, -0.3, BLUE, 'b', .3, 1); cross(-0.5, RED, 'x', 1.1); lab(-0.5, '那時正在做（被另一件事打斷）', BLUE, 0, 1.2, 14); }
    else if (ty === 'futp') { bar(0.35, 0.75, BLUE, 'b', .3, 1); cross(0.55, RED, 'x', 1.1); lab(0.55, '那時會正在做', BLUE, 0, 1.2, 14); }
    else if (ty === 'tonow') { bar(-0.6, 0, BLUE, 'b', .3, 0, 1); lab(-0.3, '從過去 → 到現在（for / since）', BLUE, 0, 1.2, 14); }
    else if (ty === 'tonowp') { bar(-0.6, 0, BLUE, 'b', .3, 1, 1); lab(-0.3, '從過去一直做到現在、還在做', BLUE, 0, 1.2, 14); }
    else if (ty === 'before') { dot(-0.7, BLUE, 'd1', .3); dot(-0.3, RED, 'd2', .8); lab(-0.7, '先完成（had p.p.）', BLUE, 0, .5, 34); lab(-0.3, '過去的另一件事（V-ed）', RED, 1, 1, 0); const a = arrow(sv, X(-0.68), y - 6, X(-0.32), y - 6, GRY, 1.6, 'tn:ar'); fadeIn(a, 1.3); }
    else if (ty === 'beforep') { bar(-0.85, -0.35, BLUE, 'b', .3, 1, 1); dot(-0.3, RED, 'd2', 1.1); lab(-0.6, '一直在做', BLUE, 0, 1, 14); lab(-0.3, '過去某時', RED, 1, 1.2, 0); }
    else if (ty === 'futdone') { dot(0.4, BLUE, 'd', .3); el('line', { x1: X(0.7), x2: X(0.7), y1: y - 48, y2: y + 8, stroke: RED, 'stroke-width': 2.4, 'data-k': 'tn:dl' }, sv); lab(0.4, '在那之前完成', BLUE, 0, .5, 14); lab(0.7, 'by + 未來時間', RED, 1, .9, -6); }
    const by = y + 70; T(sv, `${raw}${TZH[raw] ? '（' + TZH[raw] + '）' : ''}`, 0, by, { size: 18, weight: 800, anchor: 'start', k: 'tn:n' }); T(sv, '公式：' + D[1], 0, by + 30, { size: 17, weight: 700, fill: ORG, anchor: 'start', k: 'tn:f' }); T(sv, '用法：' + D[2], 0, by + 58, { size: 15, fill: INK, anchor: 'start', k: 'tn:u' });
    let yy = by + 58; if (p.sentence || p.example) { yy += 34; const sx = String(p.sentence || p.example), hlw = arr(p.hl).map(String); const t = T(sv, '例：' + sx, 0, yy, { size: 17, weight: 600, fill: BLUE, anchor: 'start', k: 'tn:s', begin: 1.4 }); void t; if (p.tr) { yy += 26; T(sv, p.tr, 22, yy, { size: 15, fill: SUB, anchor: 'start', k: 'tn:tr', begin: 1.5 }); } void hlw; }
    if (p.note) { yy += 26; T(sv, p.note, 0, yy, { size: 14, fill: SUB, anchor: 'start', k: 'tn:no' }); }
    return fin(sv, Wd + 10, yy + 12, 0, 20); };

  /* ---------- morph：英文字根字首字尾拆解。每一塊依種類上色（字首藍、字根橘、字尾綠），下面寫意思，再「加起來」得到整個字的意思；family 列同字根的字 ---------- */
  R.morph = async p => {
    const sv = el('svg', {}), small = ph(), parts = arr(p.parts).map(q => typeof q === 'string' ? { t: q } : { t: String(q.t || q.part || ''), type: String(q.type || q.kind || ''), m: String(q.m || q.mean || q.meaning || '') }), word = String(p.word || parts.map(q => q.t).join(''));
    const C2 = t => /pre|字首/.test(t) ? BLUE : /suf|字尾/.test(t) ? GRN : ORG, N2 = t => /pre|字首/.test(t) ? '字首' : /suf|字尾/.test(t) ? '字尾' : '字根', fs = small ? 30 : 40;
    let x = 0; const y = 60; parts.forEach((q, i) => { const w = Math.max([...q.t].length * fs * .6 + 24, [...q.m].length * 16 + 16), g = el('g', { 'data-k': 'mo:' + i }, sv), c = C2(q.type); el('rect', { x, y: y - fs, width: w, height: fs + 16, rx: 10, fill: soft(c, .15), stroke: c, 'stroke-width': 2 }, g); txt(g, q.t, x + w / 2, y, { size: fs, weight: 700, fill: c }); txt(g, N2(q.type), x + w / 2, y - fs - 10, { size: 13, weight: 700, fill: c }); txt(g, q.m, x + w / 2, y + 42, { size: 16, weight: 700, fill: INK }); if (i < parts.length - 1) txt(g, '+', x + w + 12, y + 42, { size: 18, fill: SUB }); fadeIn(g, .2 + i * .4); x += w + 24; });
    const W1 = x; let sumY = y + 92; G.wrap(`${parts.map(q => q.m).filter(Boolean).join(' + ')}  →  ${word}${p.mean ? '：' + p.mean : ''}`, 19, Math.max(W1, 360)).forEach((t, i) => { T(sv, t, 0, sumY + i * 28, { size: 19, weight: 800, fill: PUR, anchor: 'start', begin: .4 + parts.length * .4, k: 'mo:sum' + i }); if (i) sumY += 28; });
    let yy = sumY; const fam = arr(p.family || p.related); if (fam.length) { yy += 36; T(sv, '同字根：', 0, yy, { size: 15, weight: 700, fill: SUB, anchor: 'start', k: 'mo:fh' }); let fx = 72; fam.slice(0, 6).forEach((f, i) => { const s2 = typeof f === 'string' ? f : (f.w || f.word || '') + (f.m ? '（' + f.m + '）' : ''); T(sv, s2, fx, yy, { size: 15, weight: 600, fill: ORG, anchor: 'start', begin: 1 + parts.length * .4 + i * .15, k: 'mo:f' + i }); fx += [...s2].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 15 : 8.6), 0) + 20; }); }
    if (p.note) { yy += 28; T(sv, p.note, 0, yy, { size: 14, fill: SUB, anchor: 'start', k: 'mo:n' }); }
    return fin(sv, Math.max(W1, 360), yy + 14, 0, 10); };

  /* ======== 素描 ======== */
  /* ---------- shading：球體明暗五調子（素描基礎）。依光源方向算出高光、亮面、明暗交界線、反光、投影的位置，一層層標出，下面 9 階明度尺 ---------- */
  R.shading = async p => {
    const sv = el('svg', {}), small = ph(), lt = String(p.light || 'left-top'), ang = /right/.test(lt) ? (/bottom|下/.test(lt) ? -40 : 40) : (/bottom|下/.test(lt) ? -140 : 140), a = ang * Math.PI / 180, lx = Math.cos(a), ly = -Math.sin(a), Rr = small ? 90 : 105, cx = 170, cy = 150;
    const id = 'sh' + Math.random().toString(36).slice(2, 7), defs = el('defs', {}, sv), rg = el('radialGradient', { id, cx: (50 + lx * 28) + '%', cy: (50 + ly * 28) + '%', r: '78%', fx: (50 + lx * 34) + '%', fy: (50 + ly * 34) + '%' }, defs);
    [[0, '#ffffff'], [.12, '#ececec'], [.42, '#a9a9ab'], [.66, '#4a4a4e'], [.78, '#3a3a3e'], [.92, '#6b6b70'], [1, '#7d7d82']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, rg));
    const sh = el('ellipse', { cx: cx - lx * Rr * 1.1, cy: cy + Rr * .92, rx: Rr * 1.25, ry: Rr * .26, fill: '#3a3a3e', opacity: .55, 'data-k': 'sd:cast' }, sv); fadeIn(sh, .3); el('line', { x1: 10, x2: 340, y1: cy + Rr * .95, y2: cy + Rr * .95, stroke: '#c9c9cf', 'stroke-width': 1.2, 'data-k': 'sd:gr' }, sv);
    const ball = el('circle', { cx, cy, r: Rr, fill: `url(#${id})`, 'data-k': 'sd:ball' }, sv); fadeIn(ball, .1, .8);
    /* 光源 */ const sx = cx + lx * Rr * 1.9, sy = cy + ly * Rr * 1.5, sun = el('g', { 'data-k': 'sd:sun' }, sv); el('circle', { cx: sx, cy: sy, r: 14, fill: GOLD }, sun); for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; el('line', { x1: sx + 18 * Math.cos(t), y1: sy + 18 * Math.sin(t), x2: sx + 25 * Math.cos(t), y2: sy + 25 * Math.sin(t), stroke: GOLD, 'stroke-width': 2.4 }, sun); } fadeIn(sun, .2); const la = arrow(sv, sx - lx * 26, sy - ly * 26, cx + lx * Rr * .9, cy + ly * Rr * .9, GOLD, 2, 'sd:ray'); fadeIn(la, .4);
    /* 明暗交界線（垂直光線方向的大圓，斜看成弧） */ const tx = -ly, ty2 = lx, term = el('path', { d: `M${cx + tx * Rr},${cy + ty2 * Rr} A${Rr},${Rr * .38} ${Math.atan2(ty2, tx) * 180 / Math.PI} 0 0 ${cx - tx * Rr},${cy - ty2 * Rr}`, fill: 'none', stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '6 4', 'data-k': 'sd:term' }, sv); fadeIn(term, 1.2);
    const zones = [['高光', cx + lx * Rr * .5, cy + ly * Rr * .5, '最亮的一點，留白'], ['亮面', cx + lx * Rr * .15, cy + ly * Rr * .15, '受光面'], ['明暗交界線', cx - lx * Rr * .35, cy - ly * Rr * .35, '最暗的地方，決定立體感'], ['反光', cx - lx * Rr * .86, cy - ly * Rr * .86, '地面反射的微光，比亮面暗'], ['投影', cx - lx * Rr * 1.1, cy + Rr * .92, '最貼近物體處最黑']];
    const tx0 = small ? 10 : 400, lyy = small ? cy + Rr + 80 : 40; zones.forEach(([n, x, y, d], i) => { const g = el('g', { 'data-k': 'sd:z' + i }, sv), yt = lyy + i * (small ? 26 : 50); el('circle', { cx: x, cy: y, r: 6, fill: ORG, stroke: '#fff', 'stroke-width': 2 }, g); txt(g, String(i + 1), x, y - 10, { size: 13, weight: 800, fill: ORG }); txt(g, `${i + 1}. ${n}`, tx0, yt, { size: 16, weight: 800, anchor: 'start' }); txt(g, d, tx0 + (small ? 130 : 0), yt + (small ? 0 : 20), { size: 13, fill: SUB, anchor: 'start' }); fadeIn(g, 1 + i * .45); });
    /* 明度尺 */ const vy = small ? lyy + 5 * 26 + 20 : cy + Rr + 70; for (let i = 0; i < 9; i++) { const v = Math.round(255 - i * 255 / 8), r = el('rect', { x: 10 + i * 36, y: vy, width: 36, height: 30, fill: `rgb(${v},${v},${v})`, stroke: '#b9b9c2', 'stroke-width': .8, 'data-k': 'sd:v' + i }, sv); fadeIn(r, 2.6 + i * .05); } T(sv, p.note || '明度 1（白）→ 9（黑）：先分大塊亮暗，再畫中間調', 10, vy + 52, { size: 13, fill: SUB, anchor: 'start', k: 'sd:vt' });
    paper(sv, small ? 340 : 680, vy + 42, 0, 20); return fin(sv, small ? 340 : 680, vy + 62, 0, 20); };

  /* ---------- proportion：人臉或全身比例（素描、人物畫）。輔助線一條條畫出：臉＝眼睛在頭高一半、三庭五眼；全身＝8 頭身各節點 ---------- */
  R.proportion = async p => {
    const sv = el('svg', {}), small = ph(), ty = String(p.type || p.subject || 'face');
    if (/figure|body|全身|身體/.test(ty)) { const n = Math.max(3, Math.min(9, num(p.heads || 8))), hh = (small ? 44 : 50) * Math.min(1.25, 8 / n), H = n * hh, cx = 150, y0 = 20, Y = k => y0 + k * hh, adult = n >= 7;
      /* 8 頭身的標準輪廓（單位＝頭高），其他頭身：頭不變、脖子以下等比縮放 */ const mp = y => y <= 1 ? y : 1 + (y - 1) * (n - 1) / 7, kx = adult ? 1 : .86;
      const arm = [[.17, .98], [.18, 1.2], [.5, 1.33], [.86, 1.46], [1, 1.8], [1.02, 2.4], [1.08, 2.95], [1.14, 3.5], [1.17, 3.85], [1.26, 4.15], [1.2, 4.45], [1.08, 4.5], [1.02, 4.2], [1.03, 3.85], [.95, 3.2], [.85, 2.7], [.79, 2.3], [.72, 1.98]], leg = [[.72, 1.98], [.66, 2.4], [.55, 2.95], [.6, 3.4], [.69, 3.85], [.69, 4.3], [.61, 5.1], [.49, 5.95], [.53, 6.5], [.43, 7.1], [.3, 7.62], [.52, 7.88], [.56, 7.98], [.2, 8]], inn = [[.2, 8], [.16, 7.6], [.2, 7], [.16, 6.45], [.17, 5.95], [.13, 5], [.05, 4.2], [0, 4.12]];
      const P0 = (q, d) => [cx + d * q[0] * hh * kx, Y(mp(q[1]))], cr = L => { let o = ''; for (let i = 0; i + 1 < L.length; i++) { const a = L[i - 1] || L[i], b = L[i], c = L[i + 1], e = L[i + 2] || c; o += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`; } return o; };
      const half = d => [arm, leg, inn].map(L => cr(L.map(q => P0(q, d)))), R1 = half(1), back = [inn, leg, arm].map(L => cr(L.slice().reverse().map(q => P0(q, -1)))), st = P0(arm[0], 1), dd = `M${st[0]},${st[1]}` + R1.join('') + back.join('') + 'Z';
      [...Array(Math.floor(n))].forEach((_, i) => { const r = el('rect', { x: cx - 118, y: Y(i), width: 236, height: hh, fill: i % 2 ? '#fff' : '#f4f6fb', 'data-k': 'pp:h' + i }, sv); fadeIn(r, .05 + i * .06); txt(sv, String(i + 1), cx - 104, Y(i) + hh / 2 + 6, { size: 17, weight: 700, fill: '#a4a9b8' }); });
      const fig = el('g', { 'data-k': 'pp:body' }, sv); el('path', { d: dd, fill: '#dfe6f3', stroke: '#5c6b8a', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, fig); el('path', { d: `M${cx},${Y(0)} C${cx + hh * .42},${Y(0)} ${cx + hh * .42},${Y(.5)} ${cx + hh * .33},${Y(.72)} Q${cx + hh * .2},${Y(1)} ${cx},${Y(1)} Q${cx - hh * .2},${Y(1)} ${cx - hh * .33},${Y(.72)} C${cx - hh * .42},${Y(.5)} ${cx - hh * .42},${Y(0)} ${cx},${Y(0)}Z`, fill: '#cfd9ec', stroke: '#5c6b8a', 'stroke-width': 2.2 }, fig);
      el('path', { d: `M${cx - hh * .38 * kx},${Y(mp(1.95))} Q${cx - hh * .16 * kx},${Y(mp(2.12))} ${cx},${Y(mp(1.98))} Q${cx + hh * .16 * kx},${Y(mp(2.12))} ${cx + hh * .38 * kx},${Y(mp(1.95))} M${cx},${Y(mp(2.9))} v5`, fill: 'none', stroke: '#8d9ab8', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, fig); fadeIn(fig, .25, .5);
      [[0, '頭頂'], [1, '下巴'], [2, '乳頭'], [3, '肚臍'], [4, adult ? '胯下，剛好一半' : '胯下'], [6, '膝蓋'], [8, '腳底']].forEach(([k, s2], i) => { const y = Y(mp(k)), on = k === 4; const l = el('line', { x1: cx - 118, x2: cx + 128, y1: y, y2: y, stroke: on ? ORG : '#b4bccd', 'stroke-width': on ? 2.4 : 1.2, 'stroke-dasharray': on ? null : '5 5', 'data-k': 'pp:l' + i }, sv); fadeIn(l, .5 + i * .12); T(sv, s2, cx + 138, y + 6, { size: 18, weight: on ? 800 : 600, fill: on ? ORG : INK, anchor: 'start', begin: .55 + i * .12, k: 'pp:m' + i }); });
      T(sv, p.note || (adult ? `成人約 ${n} 個頭高，手垂下來指尖到大腿中間` : `這個比例是 ${n} 個頭高：年紀越小，頭佔得越大`), 32, y0 + H + 38, { size: 18, weight: 700, fill: INK, anchor: 'start', k: 'pp:n' });
      return fin(sv, 440, y0 + H + 50, 0, 0); }
    const W0 = small ? 220 : 250, H0 = W0 * 1.35, cx = 40 + W0 / 2, top = 30, g = el('g', { 'data-k': 'pp:face' }, sv), Y = f => top + H0 * f;
    const head = el('path', { d: `M${cx},${top} C${cx + W0 * .62},${top} ${cx + W0 * .56},${Y(.62)} ${cx + W0 * .34},${Y(.86)} Q${cx},${Y(1.04)} ${cx - W0 * .34},${Y(.86)} C${cx - W0 * .56},${Y(.62)} ${cx - W0 * .62},${top} ${cx},${top}Z`, fill: '#fff', stroke: INK, 'stroke-width': 2.4 }, g); drawIn(head, .2, 1);
    const ew = W0 / 5, guides = [[.5, '眼睛在頭高的一半', BLUE], [.36, '眉毛（上庭／中庭分界）', PUR], [.66, '鼻底（中庭／下庭分界）', GRN], [.78, '嘴巴在鼻底到下巴的 1/3', ORG]];
    guides.forEach(([f, s2, c], i) => { const l = el('line', { x1: cx - W0 * .62, x2: cx + W0 * .62, y1: Y(f), y2: Y(f), stroke: c, 'stroke-width': 1.4, 'stroke-dasharray': '6 4', 'data-k': 'pp:g' + i }, sv); fadeIn(l, 1 + i * .5); T(sv, s2, cx + W0 * .66, Y(f) + 5, { size: 14, weight: 700, fill: c, anchor: 'start', begin: 1 + i * .5, k: 'pp:gt' + i }); });
    for (let k = 0; k < 6; k++) { const x = cx - 2.5 * ew + k * ew, l = el('line', { x1: x, x2: x, y1: Y(.44), y2: Y(.56), stroke: GRY, 'stroke-width': 1 }, sv); fadeIn(l, 3); }
    const fe = el('g', { 'data-k': 'pp:feat', fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round' }, sv); [-1, 1].forEach(sg => { el('path', { d: `M${cx + sg * 1.5 * ew - ew * .45},${Y(.5)} Q${cx + sg * 1.5 * ew},${Y(.47)} ${cx + sg * 1.5 * ew + ew * .45},${Y(.5)} Q${cx + sg * 1.5 * ew},${Y(.525)} ${cx + sg * 1.5 * ew - ew * .45},${Y(.5)}` }, fe); el('path', { d: `M${cx + sg * 1.5 * ew - ew * .5},${Y(.37)} Q${cx + sg * 1.5 * ew},${Y(.34)} ${cx + sg * 1.5 * ew + ew * .55},${Y(.37)}` }, fe); el('path', { d: `M${cx + sg * W0 * .47},${Y(.38)} q${sg * 14},10 ${sg * 2},${H0 * .27}` }, fe); });
    el('path', { d: `M${cx - ew * .2},${Y(.52)} L${cx - ew * .45},${Y(.65)} Q${cx},${Y(.68)} ${cx + ew * .45},${Y(.65)}` }, fe); el('path', { d: `M${cx - ew * .75},${Y(.78)} Q${cx},${Y(.81)} ${cx + ew * .75},${Y(.78)}` }, fe); drawIn(fe, 3.2, 1.4);
    const nl = G.wrap(p.note || '三庭五眼：髮際→眉、眉→鼻底、鼻底→下巴三段等長；臉寬約 5 個眼睛寬，兩眼間距 = 1 個眼睛；耳朵在眉到鼻底之間', small ? 13 : 14, small ? W0 + 200 : W0 + 300); nl.forEach((t, i) => T(sv, t, 0, Y(1.04) + 36 + i * 22, { size: small ? 13 : 14, weight: 700, fill: INK, anchor: 'start', k: 'pp:n' + i }));
    return fin(sv, small ? W0 + 260 : W0 + 330, Y(1.04) + 46 + (nl.length - 1) * 22, 0, 0); };

  /* ---------- hatching：素描筆觸（排線、交叉排線、點描、塗抹漸層）。每一格由淺到深一筆筆畫出來，示範怎麼用線的疏密做出明度 ---------- */
  R.hatching = async p => {
    const sv = el('svg', {}), small = ph(), types = arr(p.types || ['hatch', 'cross', 'stipple', 'blend']).map(String).slice(0, 4), S = small ? 130 : 150, gp = 24, names = { hatch: '排線', cross: '交叉排線', stipple: '點描', blend: '塗抹漸層', contour: '環繞線' };
    let rnd = 7; const R2 = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
    types.forEach((ty, i) => { const x0 = (i % (small ? 2 : 4)) * (S + gp), y0 = Math.floor(i / (small ? 2 : 4)) * (S + 60), g = el('g', { 'data-k': 'ht:' + i }, sv); el('rect', { x: x0, y: y0, width: S, height: S, fill: '#fff', stroke: '#c9c9cf', rx: 4 }, g);
      const cpth = clip(sv, x0, y0, S, S), lay = el('g', { 'clip-path': cpth }, g); let d = '';
      if (ty === 'stipple') { for (let k = 0; k < 520; k++) { const u = Math.pow(R2(), .55); const x = x0 + u * S, y = y0 + R2() * S; el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 1.3, fill: '#2a2a2e' }, lay); } }
      else if (ty === 'blend') { const id = 'hb' + i + Math.random().toString(36).slice(2, 5), lgd = el('linearGradient', { id }, sv.querySelector('defs') || el('defs', {}, sv)); el('stop', { offset: 0, 'stop-color': '#f4f4f4' }, lgd); el('stop', { offset: 1, 'stop-color': '#2f2f33' }, lgd); el('rect', { x: x0, y: y0, width: S, height: S, fill: `url(#${id})` }, lay); }
      else if (ty === 'contour') { for (let k = 0; k < 14; k++) d += `M${x0 - 10},${y0 + 10 + k * 11} Q${x0 + S / 2},${y0 - 14 + k * 11} ${x0 + S + 10},${y0 + 10 + k * 11}`; }
      else { for (let k = -S; k < S * 2; k += 0) { const t = Math.max(0, Math.min(1, (k + S * .2) / (S * 1.4))), sp = 14 - 11 * t; d += `M${x0 + k},${y0 + S + 4} L${x0 + k + S * .7},${y0 - 4}`; k += sp; }
        if (ty === 'cross') { for (let k = 0; k < S * 1.6; k += 0) { const t = k / (S * 1.6), sp = 16 - 12 * t; if (t > .35) d += `M${x0 + k - S * .4},${y0 - 4} L${x0 + k + S * .3},${y0 + S + 4}`; k += sp; } } }
      if (d) { const pa = el('path', { d, fill: 'none', stroke: '#2a2a2e', 'stroke-width': 1.3, 'stroke-linecap': 'round' }, lay); drawIn(pa, .3 + i * .5, 1.6); } else fadeIn(lay, .3 + i * .5, 1);
      txt(g, names[ty] || ty, x0 + S / 2, y0 + S + 26, { size: 16, weight: 800 }); txt(g, '淺 → 深', x0 + S / 2, y0 + S + 46, { size: 12, fill: SUB }); fadeIn(g, .1 + i * .5, .3); });
    const rows = small ? Math.ceil(types.length / 2) : 1; let yb = rows * (S + 60) + 14; G.wrap(p.note || '線越密、越多層交叉 → 越暗；順著物體的形狀排線會更有立體感', 14, (small ? 2 : Math.min(4, types.length)) * (S + gp) - 10).forEach((t, i) => { T(sv, t, 0, yb + i * 22, { size: 14, weight: 700, fill: INK, anchor: 'start', k: 'ht:n' + i }); if (i) yb += 0; }); yb += 22 * (G.wrap(p.note || '線越密、越多層交叉 → 越暗；順著物體的形狀排線會更有立體感', 14, (small ? 2 : Math.min(4, types.length)) * (S + gp) - 10).length - 1);
    paper(sv, (small ? 2 : Math.min(4, types.length)) * (S + gp), yb + 12, 0, 0); return fin(sv, (small ? 2 : Math.min(4, types.length)) * (S + gp), yb + 12, 0, 0); };

  /* ======== 第三批：物理（高中＋大學普物）與電路 ======== */
  /* 答案太長要換行時，在逗號、箭頭、等號前面斷，單位不會單獨掉到下一行 */
  const wrapC = (s, z, mw) => { const f = t => W(t, z) * 1.07 <= mw; if (f(s)) return [s]; const out = []; let cur = '';
    String(s).split(/(?<=[，；、])|(?= → )|(?=（)|(?<=　)/).forEach(c => { if (!cur || f(cur + c)) cur += c; else { out.push(cur); cur = c; } }); if (cur) out.push(cur);
    return out.flatMap(t => f(t.trim()) ? [t.trim()] : G.wrap(t.trim(), z, mw / 1.07)); };
  /* 右側（手機在下方）的計算結果欄：每一項＝左邊一條色條、上面小標、下面大字答案。
     12/22：以前標籤和答案同樣大小、同樣粗，十行擠在一起分不出哪個是答案；答案太長會衝出框外 */
  const rowsAt = (sv, rows, x, y, o) => { o = o || {}; const gap = o.gap || 34, st = !!o.stack, mw = ph() ? 326 : 376, LB = 16.5, fit = s => [19, 18, 17, 16].find(z => W(s, z) * 1.07 <= mw) || 17;
    const kx = st ? 0 : Math.max(o.kx || 150, ...rows.map(r => r[1] != null && r[0] ? W(r[0], 16) + 22 : 0)); let yy = y;
    rows.forEach((r, i) => { const g = el('g', { 'data-k': (o.k || 'rw') + i }, sv), vc = r[3] || BLUE, lab = r[0] ? String(r[0]) : '', val = r[1] != null ? String(r[1]) : null, tn = val == null;
      if (st && lab && !tn) { const z = fit(val), ls = wrapC(val, z, mw), h = 25 + (ls.length - 1) * (z + 6);
        el('rect', { x, y: yy - 14, width: 4, height: h + 20, rx: 2, fill: vc, opacity: .85 }, g);
        txt(g, lab, x + 16, yy, { size: LB, weight: 600, anchor: 'start', fill: r[2] && r[2] !== INK ? r[2] : SUB });
        ls.forEach((t, k) => txt(g, t, x + 16, yy + 25 + k * (z + 6), { size: z, weight: 800, anchor: 'start', fill: vc })); yy += h + Math.max(rows.length > 4 ? 33 : 38, gap + 4); }
      else { const z = o.size && o.size >= 17 ? o.size : 17; if (lab) txt(g, lab, x, yy, { size: tn ? z : 16, weight: tn ? 700 : 600, anchor: 'start', fill: r[2] || INK });
        if (!tn) { const ls = wrapC(val, z, Math.max(ph() ? 130 : 280, ph() ? mw - kx : 480 - kx)); ls.forEach((t, k) => txt(g, t, x + (lab ? kx : 0), yy + k * (z + 6), { size: z, weight: 800, anchor: 'start', fill: vc })); yy += (ls.length - 1) * (z + 6); } yy += Math.max(gap, 32); }
      fadeIn(g, (o.begin || 1) + i * .2); }); return yy; };
  /* 補充說明：淡底圓角小框，和計算結果分得開 */
  const noteAt = (sv, s, x, y, w, k) => { const z = 16.5, ls = G.wrap(String(s), z, w - 42), lh = 24, h = ls.length * lh + 18; el('rect', { x, y: y - 12, width: Math.min(w, Math.max(...ls.map(t => W(t, z) * 1.04)) + 30), height: h, rx: 11, fill: '#f3f3f6', 'data-k': k + 'bx' }, sv);
    /* 補充說明最後才出現，不要算式還沒出來就先看到底下一個灰框 */ const g = el('g', {}, sv); g.appendChild(sv.lastChild.previousSibling);
    ls.forEach((t, i) => T(g, t, x + 14, y + 11 + i * lh, { size: z, fill: SUB, anchor: 'start', k: k + i })); fadeIn(g, 2.2); return y + h; };
  const nmColor = nm => { if (nm < 380) return PUR; if (nm > 750) return '#b03030'; const st = [[380, '#7a3cc9'], [450, '#2f5fe0'], [495, '#1aa3a3'], [530, '#2e9d55'], [580, '#d9b400'], [610, '#e0802b'], [660, '#d1453b'], [750, '#a02020']]; for (let i = 1; i < st.length; i++) if (nm <= st[i][0]) return mixC(st[i - 1][1], st[i][1], (nm - st[i - 1][0]) / (st[i][0] - st[i - 1][0])); return RED; };

  /* ---------- buoyancy：浮力（阿基米德）。浮、沉、懸浮、浸入比例、浮力與重量都由引擎算，物體真的落下再停在平衡位置 ---------- */
  R.buoyancy = async p => {
    const sv = el('svg', {}), small = ph(), g0 = 9.8, rf = num(p.rho || p.rhoF || p.fluid || 1000);
    let V = num(p.V || p.vol || 0.001), m = p.m != null ? num(p.m) : null, ro = p.rhoObj != null ? num(p.rhoObj) : null; if (m == null) m = (ro != null ? ro : 600) * V; ro = m / V;
    const fr = ro / rf, floats = fr < .995, sinks = fr > 1.005, frac = Math.min(1, fr), W = m * g0, Fb = rf * g0 * V * frac, Nn = sinks ? W - rf * g0 * V : 0;
    const tx = 20, tw = 280, wt = 120, tb = 330, S = 84, bx = tx + tw / 2 - S / 2;
    const fy = floats ? wt - S * (1 - frac) : sinks ? tb - S : (wt + tb) / 2 - S / 2;
    const wtr = el('rect', { x: tx, y: wt, width: tw, height: tb - wt, fill: soft(BLUE, .18), 'data-k': 'by:w' }, sv); void wtr;
    el('path', { d: `M${tx},${wt - 70} L${tx},${tb} L${tx + tw},${tb} L${tx + tw},${wt - 70}`, fill: 'none', stroke: '#8a8a96', 'stroke-width': 3, 'data-k': 'by:t' }, sv);
    el('line', { x1: tx, x2: tx + tw, y1: wt, y2: wt, stroke: BLUE, 'stroke-width': 2, 'data-k': 'by:s' }, sv);
    const bg = el('g', { 'data-k': 'by:b', transform: 'translate(0,0)' }, sv);
    el('rect', { x: bx, y: fy, width: S, height: S, rx: 6, fill: soft(ORG, .55), stroke: ORG, 'stroke-width': 2 }, bg);
    txt(bg, `ρ = ${f2(ro)}`, bx + S / 2, fy + S / 2 + 6, { size: 14, weight: 700 });
    const d0 = (wt - 100) - fy; el('animateTransform', { attributeName: 'transform', type: 'translate', values: `0,${d0.toFixed(1)};0,${(sinks ? 0 : 10).toFixed(1)};0,${(sinks ? 0 : -4).toFixed(1)};0,0`, keyTimes: '0;.6;.82;1', dur: '1.4s', begin: '.3s', fill: 'freeze' }, bg);
    const mx = Math.max(W, Fb, Nn) || 1, sc = 95 / mx, cx = bx + S / 2, cy = fy + S / 2;
    const fa = el('g', { 'data-k': 'by:f' }, sv);
    arrow(fa, cx - 14, cy, cx - 14, cy + W * sc, RED, 3); txt(fa, `W = ${f2(W)} N`, cx - 20, cy + W * sc + 4, { size: 14, weight: 700, fill: RED, anchor: 'end' });
    arrow(fa, cx + 14, cy, cx + 14, cy - Fb * sc, BLUE, 3); txt(fa, `F浮 = ${f2(Fb)} N`, sinks ? bx - 8 : cx + 20, cy - Fb * sc + 12, { size: 14, weight: 700, fill: BLUE, anchor: sinks ? 'end' : 'start' });
    if (sinks && Nn > 0) { arrow(fa, cx + 34, tb - 2, cx + 34, tb - 2 - Nn * sc, GRN, 3); txt(fa, `N = ${f2(Nn)} N`, cx + 40, tb - 10 - Nn * sc, { size: 14, weight: 700, fill: GRN, anchor: 'start' }); }
    fadeIn(fa, 1.8);
    const rx = small ? tx : tx + tw + 50, ry = small ? Math.max(tb + 50, cy + W * sc + 44) : 70;
    const res = floats ? `ρ物 < ρ液 → 浮在液面，浸入 ${f2(frac * 100, 1)}%` : sinks ? 'ρ物 > ρ液 → 沉到底（底部撐住剩下的重量）' : 'ρ物 = ρ液 → 懸浮在任何深度';
    let yy = rowsAt(sv, [['ρ物 = m / V', `= ${f2(m)} / ${f2(V)} = ${f2(ro)} kg/m³`], ['ρ液', `= ${f2(rf)} kg/m³`, INK, INK], ['F浮 = ρ液 g V排', `= ${f2(Fb)} N`], ['W = mg', `= ${f2(W)} N`, INK, RED]], rx, ry, { k: 'by:r', kx: 160 });
    T(sv, res, rx, yy + 6, { size: 17, weight: 800, fill: floats ? BLUE : sinks ? RED : GRN, anchor: 'start', k: 'by:res', begin: 2.2 });
    yy = noteAt(sv, p.note || (floats ? '浮著時 F浮 = W：排開的液體重量剛好等於物體重量' : '浮力只看排開液體的體積，和物體多重無關'), rx, yy + 34, small ? 330 : 380, 'by:n');
    return fin(sv, small ? Math.max(tx + tw + 30, 360) : rx + 400, Math.max(tb + 20, yy + 10), 0, 0); };

  /* ---------- bernoulli：白努利＋連續方程式（管子變細 → 流速變快 → 壓力變小）。流體粒子在細管真的跑比較快，壓力計液柱高度由引擎算 ---------- */
  R.bernoulli = async p => {
    const sv = el('svg', {}), small = ph(), rho = num(p.rho || 1000), g0 = 9.8;
    const A1 = num(p.A1 || (p.d1 ? Math.PI * num(p.d1) ** 2 / 4 : 0.02)), A2 = num(p.A2 || (p.d2 ? Math.PI * num(p.d2) ** 2 / 4 : 0.005)), v1 = num(p.v1 || 2), P1 = num(p.P1 != null ? p.P1 : 150000), dh = num(p.dh || 0);
    const v2 = v1 * A1 / A2, P2 = P1 + .5 * rho * (v1 * v1 - v2 * v2) - rho * g0 * dh;
    const yc = 210, H1 = 90, H2 = Math.max(26, Math.min(110, H1 * Math.sqrt(A2 / A1))), xa = 10, xb = 150, xc = 210, xd = small ? 330 : 360;
    el('path', { d: `M${xa},${yc - H1 / 2} L${xb},${yc - H1 / 2} L${xc},${yc - H2 / 2} L${xd},${yc - H2 / 2} M${xa},${yc + H1 / 2} L${xb},${yc + H1 / 2} L${xc},${yc + H2 / 2} L${xd},${yc + H2 / 2}`, fill: 'none', stroke: '#6a6a74', 'stroke-width': 3, 'data-k': 'bn:p' }, sv);
    el('path', { d: `M${xa},${yc - H1 / 2} L${xb},${yc - H1 / 2} L${xc},${yc - H2 / 2} L${xd},${yc - H2 / 2} L${xd},${yc + H2 / 2} L${xc},${yc + H2 / 2} L${xb},${yc + H1 / 2} L${xa},${yc + H1 / 2}Z`, fill: soft(BLUE, .16), 'data-k': 'bn:f' }, sv);
    const s1 = 1, s2 = v2 / v1, t1 = (xb - xa) / s1, tm = (xc - xb) / ((s1 + s2) / 2), t2 = (xd - xc) / s2, Tt = t1 + tm + t2, kt = `0;${(t1 / Tt).toFixed(3)};${((t1 + tm) / Tt).toFixed(3)};1`, dur = Math.max(1.6, Math.min(4, Tt / 60)).toFixed(2) + 's';
    [-.6, 0, .6].forEach((o, j) => { for (let i = 0; i < 3; i++) { const c = el('circle', { cx: xa, cy: yc + o * H1 / 2, r: 4, fill: BLUE, opacity: .85 }, sv); el('animate', { attributeName: 'cx', values: `${xa};${xb};${xc};${xd}`, keyTimes: kt, dur, begin: (i / 3 * parseFloat(dur) + j * .13).toFixed(2) + 's', repeatCount: 'indefinite' }, c); el('animate', { attributeName: 'cy', values: `${yc + o * H1 / 2};${yc + o * H1 / 2};${yc + o * H2 / 2};${yc + o * H2 / 2}`, keyTimes: kt, dur, begin: (i / 3 * parseFloat(dur) + j * .13).toFixed(2) + 's', repeatCount: 'indefinite' }, c); } });
    const Pm = Math.max(P1, P2, 1), hp = v => Math.max(4, v / Pm * 110), m1 = (xa + xb) / 2, m2 = (xc + xd) / 2;
    [[m1, yc - H1 / 2, P1, 'P₁', 'v₁', v1], [m2, yc - H2 / 2, P2, 'P₂', 'v₂', v2]].forEach(([x, top, P, ln, vn, vv], i) => { const g = el('g', { 'data-k': 'bn:m' + i }, sv); el('rect', { x: x - 9, y: top - 130, width: 18, height: 130, fill: 'none', stroke: '#8a8a96', 'stroke-width': 1.6 }, g); const col = el('rect', { x: x - 7, y: top - hp(Math.max(P, 0)), width: 14, height: hp(Math.max(P, 0)), fill: soft(BLUE, .55) }, g); el('animate', { attributeName: 'height', from: 0, to: hp(Math.max(P, 0)), dur: '1s', begin: (.5 + i * .3) + 's', fill: 'freeze' }, col); el('animate', { attributeName: 'y', from: top, to: top - hp(Math.max(P, 0)), dur: '1s', begin: (.5 + i * .3) + 's', fill: 'freeze' }, col);
      txt(g, `${ln} = ${f2(P / 1000)} kPa`, x + 16, top - 110, { size: 14, weight: 700, anchor: 'start', fill: INK }); txt(g, `${vn} = ${f2(vv)} m/s`, x, yc + (i ? H2 : H1) / 2 + 26, { size: 15, weight: 800, fill: i ? ORG : BLUE }); });
    const rx = small ? xa : xd + 40, ry = small ? yc + H1 / 2 + 70 : 60;
    let yy = rowsAt(sv, [['A₁v₁ = A₂v₂', `→ v₂ = ${f2(v1)}×${f2(A1)}/${f2(A2)} = ${f2(v2)} m/s`, INK, ORG], ['P₁ + ½ρv₁² = P₂ + ½ρv₂²' + (dh ? ' + ρgΔh' : ''), null], ['', `P₂ = ${f2(P2 / 1000)} kPa`, INK, P2 < 0 ? RED : BLUE]], rx, ry, { k: 'bn:r', gap: 30, size: 16, stack: true });
    yy = noteAt(sv, p.note || (P2 < 0 ? '算出壓力為負：實際上液體會汽化（空蝕），代表這個流速不可能' : '管子變細 → 同樣的流量要跑更快 → 動能變大，壓力就變小'), rx, yy + 10, small ? 330 : 360, 'bn:n');
    return fin(sv, small ? Math.max(xd + 20, 360) : rx + 380, Math.max(yc + H1 / 2 + 40, yy + 10), 0, 0); };

  /* ---------- photoelectric：光電效應。KE_max = hf − φ、截止頻率、截止電壓都由引擎算；頻率不夠時電子打不出來（再亮也沒用） ---------- */
  const WF = { Na: 2.28, 鈉: 2.28, K: 2.3, 鉀: 2.3, Cs: 2.14, 銫: 2.14, Ca: 2.87, 鈣: 2.87, Zn: 4.31, 鋅: 4.31, Cu: 4.7, 銅: 4.7, Al: 4.28, 鋁: 4.28, Ag: 4.73, 銀: 4.73, Pt: 6.35, 鉑: 6.35, Fe: 4.5, 鐵: 4.5 };
  R.photoelectric = async p => {
    const sv = el('svg', {}), small = ph(), h = 4.1357e-15, c = 3e8, mt = String(p.metal || '');
    const phi = num(p.phi != null ? p.phi : p.W != null ? p.W : (WF[mt] || 2.28)), lam = p.lambda != null ? num(p.lambda) * (num(p.lambda) > 1e-3 ? 1e-9 : 1) : p.nm != null ? num(p.nm) * 1e-9 : null, f = p.f != null ? num(p.f) : lam ? c / lam : 7e14;
    const E = h * f, KE = E - phi, f0 = phi / h, nm = c / f * 1e9, lc = nmColor(nm), ok = KE > 0;
    const px = 40, py = 60, ph2 = 200;
    el('rect', { x: px, y: py, width: 22, height: ph2, fill: '#9a9aa6', rx: 3, 'data-k': 'pe:m' }, sv); txt(sv, mt || `φ = ${f2(phi)} eV`, px + 11, py + ph2 + 26, { size: 15, weight: 700 });
    for (let i = 0; i < 3; i++) { const y = py + 40 + i * 60; let d = ''; for (let k = 0; k <= 40; k++) { const x = 250 - k * 4.6, yy = y - 60 + k * 1.3 + Math.sin(k * 1.1) * 6; d += (k ? 'L' : 'M') + x.toFixed(1) + ',' + yy.toFixed(1); } const w = el('path', { d, fill: 'none', stroke: lc, 'stroke-width': 2.4, 'data-k': 'pe:l' + i }, sv); drawIn(w, .2 + i * .15, .6); }
    T(sv, `光 f = ${f2(f)} Hz（${f2(nm, 0)} nm）`, 160, py - 30, { size: 14, weight: 700, fill: lc, k: 'pe:lt' });
    const sp = ok ? Math.max(.5, Math.min(2.2, 2.4 / Math.sqrt(KE + .05))) : 0;
    for (let i = 0; i < 5; i++) { const y = py + 25 + i * 38; const e = el('circle', { cx: px + 30, cy: y, r: 5, fill: GOLD, stroke: '#8a6a00', 'stroke-width': 1 }, sv);
      if (ok) { el('animate', { attributeName: 'cx', values: `${px + 30};${px + 230}`, dur: sp.toFixed(2) + 's', begin: (1 + i * .23).toFixed(2) + 's', repeatCount: 'indefinite' }, e); el('animate', { attributeName: 'cy', values: `${y};${y + (i - 2) * 22}`, dur: sp.toFixed(2) + 's', begin: (1 + i * .23).toFixed(2) + 's', repeatCount: 'indefinite' }, e); }
      else el('animate', { attributeName: 'cx', values: `${px + 30};${px + 34};${px + 30}`, dur: '.4s', repeatCount: 'indefinite' }, e); }
    T(sv, ok ? '電子被打出來' : '打不出電子（頻率不夠，再亮也沒用）', px, py + ph2 + 52, { size: 15, weight: 800, fill: ok ? GRN : RED, anchor: 'start', k: 'pe:st', begin: 1 });
    const gx = small ? 60 : 340, gy = small ? py + ph2 + 90 : 50, gw = small ? 260 : 300, gh = 200, fm = Math.max(f, f0) * 1.5, Km = h * fm - phi;
    const U = 1e14, ax = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, fm / U], yr: [-phi * 1.1, Math.max(Km, .5) * 1.1], k: 'pe', zero: true, xticks: niceTicks(0, fm / U, 4), yticks: niceTicks(-phi, Km, 4), xl: 'f（×10¹⁴ Hz）', yl: 'KE_max（eV）' });
    const ln = el('path', { d: `M${ax.X(0)},${ax.Y(-phi)} L${ax.X(f0 / U)},${ax.Y(0)}`, stroke: GRY, 'stroke-width': 2, 'stroke-dasharray': '6 5', fill: 'none', 'data-k': 'pe:d' }, sv); fadeIn(ln, 1.2);
    const l2 = el('path', { d: `M${ax.X(f0 / U)},${ax.Y(0)} L${ax.X(fm / U)},${ax.Y(Km)}`, stroke: BLUE, 'stroke-width': 3, fill: 'none', 'data-k': 'pe:k' }, sv); drawIn(l2, 1.2, .8);
    const dot = el('circle', { cx: ax.X(f / U), cy: ax.Y(Math.max(0, KE)), r: 7, fill: ok ? GRN : RED, 'data-k': 'pe:pt' }, sv); fadeIn(dot, 2);
    T(sv, `f₀ = ${f2(f0)} Hz`, ax.X(f0 / U) + 8, ax.Y(0) + 24, { size: 13, weight: 700, fill: PUR, anchor: 'start', k: 'pe:f0', begin: 1.4 }); T(sv, `−φ`, ax.X(0) + 8, ax.Y(-phi) + 5, { size: 13, fill: SUB, anchor: 'start', k: 'pe:mp', begin: 1.4 });
    const rx = small ? 20 : gx, ry = gy + gh + 60;
    let yy = rowsAt(sv, [['E = hf', `= ${f2(E)} eV`], ['KE_max = hf − φ', ok ? `= ${f2(E)} − ${f2(phi)} = ${f2(KE)} eV` : `= ${f2(KE)} < 0 → 沒有光電子`, INK, ok ? GRN : RED], ['截止電壓 V₀ = KE/e', ok ? `= ${f2(KE)} V` : '—']], rx, ry, { k: 'pe:r', kx: 170, gap: 30, size: 16, stack: small });
    yy = noteAt(sv, p.note || '斜率就是普朗克常數 h（每種金屬都一樣）；光的強度只改變電子「數量」，不改變每顆的能量', rx, yy + 4, small ? 330 : 400, 'pe:n');
    return fin(sv, small ? 380 : gx + gw + 120, yy + 10, 0, 0); };

  /* ---------- standing：駐波（弦、開管、閉管），每個諧音的 λ、f、波節波腹由引擎算；弦真的在振動 ---------- */
  R.standing = async p => {
    const sv = el('svg', {}), small = ph(), ty = /closed|閉/.test(String(p.type || '')) ? 'closed' : /open|開|管/.test(String(p.type || '')) ? 'open' : 'string';
    const Lm = num(p.L || 1), v = num(p.v || (ty === 'string' ? 100 : 340)); let ns = arr(p.ns || p.n || (ty === 'closed' ? [1, 3, 5] : [1, 2, 3])).map(n => Math.max(1, Math.round(num(n))));
    if (ty === 'closed') ns = ns.map(n => n % 2 ? n : n + 1); ns = [...new Set(ns)].slice(0, 4);
    const W = small ? 300 : 380, x0 = 30, A = 26, rh = 96;
    ns.forEach((n, i) => { const y = 40 + i * rh, g = el('g', { 'data-k': 'sw:' + n }, sv);
      const shape = x => ty === 'string' ? Math.sin(n * Math.PI * x) : ty === 'open' ? Math.cos(n * Math.PI * x) : Math.sin(n * Math.PI * x / 2);
      const lam = ty === 'closed' ? 4 * Lm / n : 2 * Lm / n, fq = v / lam;
      if (ty === 'string') { el('circle', { cx: x0, cy: y, r: 4, fill: INK }, g); el('circle', { cx: x0 + W, cy: y, r: 4, fill: INK }, g); }
      else { el('path', { d: `M${x0},${y - A - 8} L${x0 + W},${y - A - 8} M${x0},${y + A + 8} L${x0 + W},${y + A + 8}`, stroke: '#8a8a96', 'stroke-width': 2.4 }, g); if (ty === 'closed') el('line', { x1: x0, x2: x0, y1: y - A - 8, y2: y + A + 8, stroke: INK, 'stroke-width': 5 }, g); }
      const pts = k => Array.from({ length: 81 }, (_, j) => [x0 + j / 80 * W, y - A * shape(j / 80) * k]);
      el('path', { d: pathD(pts(1)) + pathD(pts(-1)), fill: 'none', stroke: soft(BLUE, .35), 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, g);
      const fr = 12, vals = Array.from({ length: fr + 1 }, (_, t) => pathD(pts(Math.cos(2 * Math.PI * t / fr)))).join(';');
      const wv = el('path', { d: pathD(pts(1)), fill: 'none', stroke: BLUE, 'stroke-width': 3 }, g); el('animate', { attributeName: 'd', values: vals, dur: (1.4 / Math.sqrt(n)).toFixed(2) + 's', repeatCount: 'indefinite' }, wv);
      const nodes = ty === 'string' ? Array.from({ length: n + 1 }, (_, k) => k / n) : ty === 'open' ? Array.from({ length: n }, (_, k) => (k + .5) / n) : Array.from({ length: Math.floor(n / 2) + 1 }, (_, k) => 2 * k / n).filter(x => x <= 1 + 1e-9);
      nodes.forEach(x => el('circle', { cx: x0 + x * W, cy: y, r: 4.5, fill: RED }, g));
      txt(g, `n = ${n}`, x0 + W + 16, y - 6, { size: 16, weight: 800, anchor: 'start' }); txt(g, `λ = ${f2(lam)} m　f = ${f2(fq)} Hz`, x0 + W + 16, y + 16, { size: 14, weight: 700, anchor: 'start', fill: SUB });
      fadeIn(g, .2 + i * .45); });
    const yb = 40 + ns.length * rh - 30, rule = ty === 'string' ? `弦（兩端固定）：λₙ = 2L/n，fₙ = nv/2L` : ty === 'open' ? '開管（兩端開）：λₙ = 2L/n，fₙ = nv/2L' : '閉管（一端閉）：只有奇數諧音，λₙ = 4L/n，fₙ = nv/4L';
    const rl = G.wrap(rule + `（L = ${f2(Lm)} m，v = ${f2(v)} m/s）`, small ? 15 : 16, W + (small ? 140 : 180)); rl.forEach((t, i) => T(sv, t, x0, yb + 10 + i * 24, { size: small ? 15 : 16, weight: 700, anchor: 'start', k: 'sw:r' + i, begin: .3 + ns.length * .45 }));
    const yy = noteAt(sv, p.note || '紅點＝波節（不動），兩紅點中間振最大的地方＝波腹；n 越大，波越短、音越高', x0, yb + 12 + rl.length * 24, W + (small ? 140 : 150), 'sw:n');
    return fin(sv, x0 + W + (small ? 170 : 200), yy + 8, 0, 0); };

  /* 電路小零件（水平或垂直的電阻鋸齒、電壓源） */
  const resZ = (par, x1, y1, x2, y2, c) => { const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux, a = L * .25, b = L * .75, n = 6; let d = `M${x1},${y1} L${x1 + ux * a},${y1 + uy * a}`; for (let i = 1; i <= n; i++) { const t = a + (b - a) * (i - .5) / n, s = i % 2 ? 7 : -7; d += ` L${(x1 + ux * t + nx * s).toFixed(1)},${(y1 + uy * t + ny * s).toFixed(1)}`; } d += ` L${x1 + ux * b},${y1 + uy * b} L${x2},${y2}`; return el('path', { d, fill: 'none', stroke: c || INK, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, par); };
  const wire = (par, pts) => el('path', { d: pathD(pts), fill: 'none', stroke: INK, 'stroke-width': 2.2 }, par);
  const vsrc = (par, x, y1, y2, lab) => { const m = (y1 + y2) / 2; wire(par, [[x, y1], [x, m - 20]]); wire(par, [[x, m + 20], [x, y2]]); el('circle', { cx: x, cy: m, r: 20, fill: 'none', stroke: INK, 'stroke-width': 2.2 }, par); txt(par, '+', x, m - 4, { size: 15, weight: 800 }); txt(par, '−', x, m + 15, { size: 15, weight: 800 }); if (lab) txt(par, lab, x - 26, m + 5, { size: 14, weight: 700, anchor: 'end' }); };
  const rlab = (par, s, x, y, a) => txt(par, s, x, y, { size: 13, weight: 700, anchor: a || 'middle', fill: SUB });
  const fR = v => v >= 1e6 ? f2(v / 1e6) + ' MΩ' : v >= 1e3 ? f2(v / 1e3) + ' kΩ' : f2(v) + ' Ω';

  /* ---------- thevenin：戴維寧等效（分壓電路 Vs–R1–R2，再串 R3 到 a、b 端接負載 RL）。Vth、Rth、負載電流功率、最大功率轉移曲線全由引擎算 ---------- */
  R.thevenin = async p => {
    const sv = el('svg', {}), small = ph(), Vs = num(p.Vs || p.V || 12), R1 = num(p.R1 || 4000), R2 = num(p.R2 || 12000), R3 = num(p.R3 || 0), RL = p.RL != null ? num(p.RL) : null;
    const Vth = Vs * R2 / (R1 + R2), Rth = R1 * R2 / (R1 + R2) + R3, Pmax = Vth * Vth / (4 * Rth);
    const g1 = el('g', { 'data-k': 'th:o' }, sv), t = 30, b = 170, xs = 30, xm = 150, xo = R3 ? 270 : 200;
    vsrc(g1, xs, t, b, `${f2(Vs)} V`); resZ(g1, xs, t, xm, t); rlab(g1, 'R₁ ' + fR(R1), (xs + xm) / 2, t - 14); resZ(g1, xm, t, xm, b); rlab(g1, 'R₂ ' + fR(R2), xm + 12, (t + b) / 2 + 4, 'start');
    if (R3) { resZ(g1, xm, t, xo, t); rlab(g1, 'R₃ ' + fR(R3), (xm + xo) / 2, t - 14); } else wire(g1, [[xm, t], [xo, t]]);
    wire(g1, [[xs, b], [xo, b]]); el('circle', { cx: xo, cy: t, r: 4.5, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g1); el('circle', { cx: xo, cy: b, r: 4.5, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g1); txt(g1, 'a', xo + 12, t + 5, { size: 15, weight: 800, anchor: 'start' }); txt(g1, 'b', xo + 12, b + 5, { size: 15, weight: 800, anchor: 'start' });
    fadeIn(g1, .1);
    const ox = small ? 30 : xo + 150, oy = small ? b + 60 : 0, g2 = el('g', { 'data-k': 'th:e', transform: `translate(${ox - 30},${oy})` }, sv);
    vsrc(g2, 30, t, b, `${f2(Vth)} V`); resZ(g2, 30, t, 150, t, BLUE); txt(g2, 'Rth ' + fR(Rth), 90, t - 14, { size: 14, weight: 800, fill: BLUE }); wire(g2, [[30, b], [150, b]]);
    if (RL != null) { wire(g2, [[150, t], [190, t]]); wire(g2, [[150, b], [190, b]]); resZ(g2, 190, t, 190, b, ORG); txt(g2, 'RL ' + fR(RL), 202, (t + b) / 2 + 4, { size: 14, weight: 800, fill: ORG, anchor: 'start' }); }
    else { el('circle', { cx: 150, cy: t, r: 4.5, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g2); el('circle', { cx: 150, cy: b, r: 4.5, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g2); }
    txt(g2, '等效電路', 90, b + 30, { size: 14, weight: 700, fill: SUB }); fadeIn(g2, 1.2);
    if (!small) { const ar = arrow(sv, xo + 30, (t + b) / 2, xo + 66, (t + b) / 2, BLUE, 3, 'th:ar'); fadeIn(ar, 1); }
    const ry = (small ? oy + b + 60 : b + 60);
    const rows = [['Vth（a、b 開路電壓）', `= ${f2(Vs)} × ${fR(R2)}/(${fR(R1)} + ${fR(R2)}) = ${f2(Vth)} V`], ['Rth（電源短路看進去）', `= R₁∥R₂${R3 ? ' + R₃' : ''} = ${fR(Rth)}`]];
    if (RL != null) { const IL = Vth / (Rth + RL); rows.push(['接 RL：I = Vth/(Rth+RL)', `= ${f2(IL * 1000)} mA，P = ${f2(IL * IL * RL * 1000)} mW`, INK, ORG]); }
    let yy = rowsAt(sv, rows, 20, ry, { k: 'th:r', kx: 210, gap: 30, size: 15, begin: 1.5, stack: small });
    if (!small || RL != null) { const gx = small ? 70 : 600, gy = small ? yy + 20 : ry - 10, gw = small ? 250 : 260, gh = 130, rm = Rth * 4, P = r => Vth * Vth * r / ((Rth + r) * (Rth + r)) * 1000;
      const ax = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, rm], yr: [0, Pmax * 1000 * 1.15], k: 'th', xticks: [0, Rth, 2 * Rth, 3 * Rth, 4 * Rth], xfmt: v => v ? fR(v).replace(' ', '') : '0', yticks: niceTicks(0, Pmax * 1000, 3), xl: 'RL', yl: 'P（mW）' });
      const cv = el('path', { d: pathD(Array.from({ length: 81 }, (_, i) => [ax.X(i / 80 * rm), ax.Y(P(i / 80 * rm))])), fill: 'none', stroke: GRN, 'stroke-width': 3, 'data-k': 'th:c' }, sv); drawIn(cv, 2, .8);
      T(sv, `RL = Rth 時最大：${f2(Pmax * 1000)} mW`, gx + gw, gy - 10, { size: 13, weight: 800, fill: GRN, anchor: 'end', k: 'th:pm', begin: 2.6 });
      if (RL != null && RL <= rm) { const d = el('circle', { cx: ax.X(RL), cy: ax.Y(P(RL)), r: 6, fill: ORG, 'data-k': 'th:pt' }, sv); fadeIn(d, 2.8); }
      yy = Math.max(yy, gy + gh + 50); }
    return fin(sv, small ? 380 : 880, yy, 0, 0); };

  /* ---------- rlc：串聯 RLC 共振（電流–頻率曲線、共振頻率 f₀、品質因數 Q、頻寬；給 f 算 XL、XC、Z、相位）全由引擎算 ---------- */
  R.rlc = async p => {
    const sv = el('svg', {}), small = ph(), Rr = num(p.R || 10), L = num(p.L || 0.01), Cc = num(p.C || 1e-6), V = num(p.V || 10), f = p.f != null ? num(p.f) : null;
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * Cc)), Q = Math.sqrt(L / Cc) / Rr, BW = f0 / Q, I = x => V / Math.hypot(Rr, 2 * Math.PI * x * L - 1 / (2 * Math.PI * x * Cc)), Im = V / Rr;
    const fl = f0 * (Math.sqrt(1 + 1 / (4 * Q * Q)) - 1 / (2 * Q)), fh = fl + BW;
    const gx = 70, gy = 30, gw = small ? 270 : 380, gh = 200, kq = Math.max(1.4, Math.min(10, 1 + 8 / Q)), lin = kq <= 3, xr = [f0 / kq, f0 * kq];
    const ax = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr, yr: [0, Im * 1.15], log: !lin, xticks: lin ? niceTicks(xr[0], xr[1], 4).filter(v => v >= xr[0] && v <= xr[1]) : null, k: 'rl', yticks: niceTicks(0, Im, 4), xfmt: v => v >= 1e6 ? f2(v / 1e6) + 'M' : v >= 1e3 ? f2(v / 1e3) + 'k' : f2(v), xl: 'f（Hz）', yl: 'I（A）' });
    const pts = Array.from({ length: 241 }, (_, i) => { const x = xr[0] * Math.pow(kq * kq, i / 240); return [ax.X(x), ax.Y(I(x))]; }), cv = el('path', { d: pathD(pts), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'rl:c' }, sv); drawIn(cv, .3, 1);
    const hp = el('g', { 'data-k': 'rl:bw' }, sv); el('line', { x1: gx, x2: gx + gw, y1: ax.Y(Im / Math.SQRT2), y2: ax.Y(Im / Math.SQRT2), stroke: GRY, 'stroke-dasharray': '5 4', 'stroke-width': 1.4 }, hp);
    if (fl > xr[0] && fh < xr[1]) { el('line', { x1: ax.X(fl), x2: ax.X(fh), y1: ax.Y(Im / Math.SQRT2), y2: ax.Y(Im / Math.SQRT2), stroke: PUR, 'stroke-width': 4 }, hp); txt(hp, `頻寬 ${f2(BW)} Hz`, ax.X(fh) + 6, ax.Y(Im / Math.SQRT2) + 18, { size: 13, weight: 700, fill: PUR, anchor: 'start' }); }
    txt(hp, 'I/√2', gx + gw - 4, ax.Y(Im / Math.SQRT2) - 6, { size: 12, fill: SUB, anchor: 'end' }); fadeIn(hp, 1.4);
    const pk = el('g', { 'data-k': 'rl:pk' }, sv); el('line', { x1: ax.X(f0), x2: ax.X(f0), y1: ax.Y(0), y2: ax.Y(Im), stroke: ORG, 'stroke-width': 1.6, 'stroke-dasharray': '4 3' }, pk); txt(pk, `f₀ = ${f2(f0)} Hz`, ax.X(f0), ax.Y(Im) - 10, { size: 14, weight: 800, fill: ORG }); fadeIn(pk, 1.2);
    const rows = [['f₀ = 1/(2π√LC)', `= ${f2(f0)} Hz（XL = XC，Z = R）`], ['Q = (1/R)√(L/C)', `= ${f2(Q)}　頻寬 = f₀/Q = ${f2(BW)} Hz`], ['共振電流 I = V/R', `= ${f2(Im)} A`]];
    if (f != null) { const w = 2 * Math.PI * f, XL = w * L, XC = 1 / (w * Cc), Z = Math.hypot(Rr, XL - XC), phd = Math.atan2(XL - XC, Rr) * 180 / Math.PI;
      rows.push([`f = ${f2(f)} Hz`, `XL = ${f2(XL)} Ω，XC = ${f2(XC)} Ω，Z = ${f2(Z)} Ω`, INK, GRN], ['', `I = ${f2(V / Z)} A，相位 ${f2(phd, 1)}°（${Math.abs(phd) < .5 ? '純電阻' : phd > 0 ? '電感性：電壓超前電流' : '電容性：電流超前電壓'}）`, INK, GRN]);
      if (f > xr[0] && f < xr[1]) { const d = el('circle', { cx: ax.X(f), cy: ax.Y(I(f)), r: 6.5, fill: GRN, 'data-k': 'rl:pt' }, sv); fadeIn(d, 1.8); } }
    const rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 70 : gy + 20;
    let yy = rowsAt(sv, rows, rx, ry, { k: 'rl:r', kx: 170, gap: 30, size: 15, begin: 1.5, stack: true });
    yy = noteAt(sv, p.note || 'R 越小 → Q 越大 → 曲線越尖、越會挑頻率（收音機調台就是靠這個）', rx, yy + 4, small ? 330 : 380, 'rl:n');
    return fin(sv, small ? 380 : rx + 480, Math.max(gy + gh + 50, yy + 8), 0, 0); };


  /* ======== 第三批之二：電子學偏壓、MOSFET、高斯定律、電化學 ======== */
  /* ---------- bjtbias：BJT 分壓偏壓（戴維寧化簡基極 → IB、IC、VCE、工作區）＋輸出特性曲線與直流負載線、Q 點，全由引擎算 ---------- */
  R.bjtbias = async p => {
    const sv = el('svg', {}), small = ph(), VCC = num(p.VCC || p.Vcc || 12), R1 = num(p.R1 || 47000), R2 = num(p.R2 || 10000), RC = num(p.RC || p.Rc || 2200), RE = num(p.RE != null ? p.RE : p.Re != null ? p.Re : 1000), bt = num(p.beta || p.β || 100), VBE = num(p.VBE || 0.7);
    const VBB = VCC * R2 / (R1 + R2), RB = R1 * R2 / (R1 + R2); let IB = (VBB - VBE) / (RB + (bt + 1) * RE), IC = bt * IB, VCE = VCC - IC * RC - (IC + IB) * RE, reg = '主動區（放大）';
    if (IB <= 0) { IB = 0; IC = 0; VCE = VCC; reg = '截止區（VBB < 0.7 V，沒有電流）'; } else if (VCE < .2) { VCE = .2; IC = (VCC - .2) / (RC + RE); reg = '飽和區（VCE ≈ 0.2 V，當開關用）'; }
    const g = el('g', { 'data-k': 'bj:s' }, sv), xb = 60, xc = 200, top = 30, gnd = 290, yb = 160;
    wire(g, [[xb, top], [xc, top]]); txt(g, `VCC = ${f2(VCC)} V`, (xb + xc) / 2, top - 10, { size: 14, weight: 700 });
    resZ(g, xb, top, xb, yb); rlab(g, 'R₁ ' + fR(R1), xb - 10, (top + yb) / 2, 'end'); resZ(g, xb, yb, xb, gnd); rlab(g, 'R₂ ' + fR(R2), xb - 10, (yb + gnd) / 2, 'end');
    resZ(g, xc, top, xc, 125); rlab(g, 'RC ' + fR(RC), xc + 12, 80, 'start');
    wire(g, [[xb, yb], [150, yb]]); el('line', { x1: 150, x2: 150, y1: yb - 22, y2: yb + 22, stroke: INK, 'stroke-width': 3.4 }, g);
    wire(g, [[150, yb - 10], [xc, 125]]); wire(g, [[150, yb + 10], [xc, 195]]); arrowHead(g, 150, yb + 10, xc - 12, 190, INK, 10); el('circle', { cx: 168, cy: yb, r: 34, fill: 'none', stroke: INK, 'stroke-width': 1.6 }, g);
    if (RE > 0) { resZ(g, xc, 195, xc, gnd); rlab(g, 'RE ' + fR(RE), xc + 12, 245, 'start'); } else wire(g, [[xc, 195], [xc, gnd]]);
    wire(g, [[xb, gnd], [xc, gnd]]); el('path', { d: `M${(xb + xc) / 2 - 12},${gnd + 6} h24 M${(xb + xc) / 2 - 7},${gnd + 11} h14`, stroke: INK, 'stroke-width': 2 }, g); fadeIn(g, .1);
    const ic = el('g', { 'data-k': 'bj:i' }, sv); arrow(ic, xc + 70, 110, xc + 70, 150, ORG, 2.4); txt(ic, `IC = ${f2(IC * 1000)} mA`, xc + 78, 136, { size: 14, weight: 800, fill: ORG, anchor: 'start' }); arrow(ic, 92, yb + 12, 126, yb + 12, PUR, 2); txt(ic, `IB = ${f2(IB * 1e6)} μA`, 106, yb + 32, { size: 13, weight: 700, fill: PUR }); fadeIn(ic, 1.4);
    const gx = small ? 60 : 420, gy = small ? gnd + 60 : 40, gw = small ? 270 : 330, gh = 210, Imx = VCC / (RC + RE) * 1000;
    const ax = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, VCC * 1.05], yr: [0, Imx * 1.25], k: 'bj', xticks: niceTicks(0, VCC, 4), yticks: niceTicks(0, Imx * 1.2, 4), xl: 'VCE（V）', yl: 'IC（mA）' });
    const IBq = Math.max(IB, Imx / 1000 / bt / 3), fam = [.5, 1, 1.5, 2].map(m => m * IBq);
    fam.forEach((ib, i) => { const pts = []; for (let k = 0; k <= 60; k++) { const v = k / 60 * VCC * 1.05, ii = bt * ib * (1 - Math.exp(-v / .12)) * (1 + v / 100) * 1000; if (ii > Imx * 1.25) break; pts.push([ax.X(v), ax.Y(ii)]); } const c = el('path', { d: pathD(pts), fill: 'none', stroke: soft(BLUE, .75), 'stroke-width': 2, 'data-k': 'bj:c' + i }, sv); drawIn(c, .5 + i * .12, .5); if (pts.length > 50) txt(sv, `${f2(ib * 1e6)} μA`, gx + gw - 4, pts[pts.length - 1][1] - 6, { size: 12, fill: SUB, anchor: 'end' }); });
    const ll = el('line', { x1: ax.X(0), y1: ax.Y(Imx), x2: ax.X(VCC), y2: ax.Y(0), stroke: ORG, 'stroke-width': 2.6, 'data-k': 'bj:ll' }, sv); drawIn(ll, 1.3, .6);
    T(sv, '直流負載線', ax.X(VCC * .05) + 8, ax.Y(Imx * .95) - 10, { size: 13, weight: 700, fill: ORG, anchor: 'start', k: 'bj:llt', begin: 1.6 });
    const q = el('g', { 'data-k': 'bj:q' }, sv); el('circle', { cx: ax.X(VCE), cy: ax.Y(IC * 1000), r: 7, fill: GRN }, q); txt(q, 'Q', ax.X(VCE) + 10, ax.Y(IC * 1000) - 8, { size: 16, weight: 800, fill: GRN, anchor: 'start' }); fadeIn(q, 2);
    const rx = 20, ry = Math.max(small ? gy + gh + 60 : gnd + 50, 0);
    let yy = rowsAt(sv, [['VBB = VCC·R₂/(R₁+R₂)', `= ${f2(VBB)} V，RB = R₁∥R₂ = ${fR(RB)}`], ['IB = (VBB − 0.7)/(RB + (β+1)RE)', `= ${f2(IB * 1e6)} μA → IC = βIB = ${f2(IC * 1000)} mA`], ['VCE = VCC − IC·RC − IE·RE', `= ${f2(VCE)} V`], ['工作區', reg, INK, reg[0] === '主' ? GRN : RED]], rx, ry, { k: 'bj:r', kx: 280, gap: 30, size: 15, begin: 1.6, stack: small });
    return fin(sv, small ? 380 : gx + gw + 30, yy, 0, 0); };

  /* ---------- mosfet：NMOS 輸出特性（截止／三極（線性）／飽和、邊界 VDS = VGS − Vt），給 VDD、RD 由引擎解出 Q 點 ---------- */
  R.mosfet = async p => {
    const sv = el('svg', {}), small = ph(), Vt = num(p.Vt || p.Vth || 1), k = Math.abs(num(p.k || p.kn || 2e-3)) || 2e-3, VGS = num(p.VGS || p.Vgs || 3), VDD = p.VDD != null ? num(p.VDD) : null, RD = p.RD != null && num(p.RD) > 0 ? num(p.RD) : null;   /* k 寫成負的、RD 給 0：負載線會變無限大 */
    const Id = (vgs, vds) => { const ov = vgs - Vt; if (ov <= 0) return 0; return vds < ov ? k * (ov * vds - vds * vds / 2) : .5 * k * ov * ov; };
    const vgsL = arr(p.VGSs || [Vt + .5, Vt + 1, Vt + 1.5, Vt + 2].concat([VGS])).map(num).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).slice(-5);
    const Vmx = Math.max(VDD || 0, (Math.max(...vgsL) - Vt) * 2, 4), Imx = Math.max(.5 * k * (Math.max(...vgsL) - Vt) ** 2, VDD && RD ? VDD / RD : 0) * 1000 * 1.15;
    const gx = 70, gy = 40, gw = small ? 270 : 360, gh = 230, ax = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, Vmx], yr: [0, Imx], k: 'ms', xticks: niceTicks(0, Vmx, 5), yticks: niceTicks(0, Imx, 4), xl: 'VDS（V）', yl: 'ID（mA）' });
    const tri = el('path', { d: `M${ax.X(0)},${ax.Y(0)} ` + Array.from({ length: 41 }, (_, i) => { const v = i / 40 * Vmx; const i2 = .5 * k * v * v * 1000; return i2 <= Imx ? `L${ax.X(v).toFixed(1)},${ax.Y(i2).toFixed(1)}` : ''; }).join(' '), fill: 'none', stroke: PUR, 'stroke-width': 2, 'stroke-dasharray': '6 4', 'data-k': 'ms:b' }, sv); fadeIn(tri, .3);
    T(sv, '三極區', ax.X(Vmx * .06), ax.Y(Imx * .92), { size: 13, weight: 700, fill: PUR, anchor: 'start', k: 'ms:tl', begin: .4 }); T(sv, '飽和區（ID 幾乎不隨 VDS 變）', ax.X(Vmx * .97), ax.Y(Imx * .96), { size: 13, weight: 700, fill: PUR, anchor: 'end', k: 'ms:sl', begin: .4 });
    vgsL.forEach((vg, i) => { const pts = Array.from({ length: 61 }, (_, j) => { const v = j / 60 * Vmx; return [ax.X(v), ax.Y(Id(vg, v) * 1000)]; }), hl = Math.abs(vg - VGS) < 1e-9, c = el('path', { d: pathD(pts), fill: 'none', stroke: hl ? BLUE : soft(BLUE, .55), 'stroke-width': hl ? 3.2 : 2, 'data-k': 'ms:c' + i }, sv); drawIn(c, .5 + i * .15, .5); T(sv, `VGS = ${f2(vg)} V`, gx + gw + 6, pts[60][1] + 4, { size: 12, weight: hl ? 800 : 500, fill: hl ? BLUE : SUB, anchor: 'start', k: 'ms:l' + i, begin: .8 + i * .15 }); });
    const ov = VGS - Vt; let reg, IDq = null, VDSq = null;
    if (ov <= 0) reg = '截止（VGS < Vt，ID = 0）';
    if (VDD != null && RD != null) { if (ov > 0) { const Is = .5 * k * ov * ov, Vs = VDD - Is * RD; if (Vs >= ov) { IDq = Is; VDSq = Vs; reg = '飽和區（VDS ≥ VGS − Vt）'; } else { let lo = 0, hi = ov; for (let it = 0; it < 60; it++) { const m = (lo + hi) / 2, f = VDD - k * (ov * m - m * m / 2) * RD - m; if (f > 0) lo = m; else hi = m; } VDSq = (lo + hi) / 2; IDq = (VDD - VDSq) / RD; reg = '三極區（VDS < VGS − Vt，像可變電阻）'; } } else { IDq = 0; VDSq = VDD; }
      const ll = el('line', { x1: ax.X(0), y1: ax.Y(VDD / RD * 1000), x2: ax.X(VDD), y2: ax.Y(0), stroke: ORG, 'stroke-width': 2.4, 'data-k': 'ms:ll' }, sv); drawIn(ll, 1.4, .6);
      const q = el('g', { 'data-k': 'ms:q' }, sv); el('circle', { cx: ax.X(VDSq), cy: ax.Y(IDq * 1000), r: 7, fill: GRN }, q); txt(q, 'Q', ax.X(VDSq) + 10, ax.Y(IDq * 1000) + 18, { size: 16, weight: 800, fill: GRN, anchor: 'start' }); fadeIn(q, 2); }
    else if (ov > 0) reg = `VDS ≥ ${f2(ov)} V 時飽和，ID = ${f2(.5 * k * ov * ov * 1000)} mA`;
    const rx = small ? 20 : gx + gw + 110, ry = small ? gy + gh + 60 : 60, rows = [['飽和：ID = ½k(VGS − Vt)²', null], ['三極：ID = k[(VGS − Vt)VDS − VDS²/2]', null], [`Vt = ${f2(Vt)} V，k = ${f2(k * 1000)} mA/V²`, null, SUB]];
    if (IDq != null) rows.push(['Q 點', `ID = ${f2(IDq * 1000)} mA，VDS = ${f2(VDSq)} V`, INK, GRN]); rows.push(['', reg, INK, ov > 0 ? GRN : RED]);
    const yy = rowsAt(sv, rows, rx, ry, { k: 'ms:r', gap: 30, size: 15, begin: 1.4, stack: true });
    return fin(sv, small ? 380 : rx + 330, Math.max(gy + gh + 50, yy), 0, 0); };

  /* ---------- gauss：高斯定律（實心絕緣球、導體球、無限長線、無限大平面）。高斯面掃過去，右邊 E(r) 圖上的點同步移動；場強由引擎算 ---------- */
  R.gauss = async p => {
    const sv = el('svg', {}), small = ph(), kc = 8.99e9, e0 = 8.854e-12, sh = String(p.shape || p.type || 'sphere'), Rr = num(p.R || 0.1), Q = num(p.Q != null ? p.Q : 1e-9), lam = num(p.lambda || 1e-9), sg = num(p.sigma || 1e-9);
    const typ = /cond|導體|shell|殼/.test(sh) ? 'cond' : /line|線|cyl|柱/.test(sh) ? 'line' : /plane|面|sheet|板/.test(sh) ? 'plane' : 'solid';
    const E = r => typ === 'cond' ? (r < Rr ? 0 : kc * Q / (r * r)) : typ === 'solid' ? (r < Rr ? kc * Q * r / Rr ** 3 : kc * Q / (r * r)) : typ === 'line' ? lam / (2 * Math.PI * e0 * r) : sg / (2 * e0);
    const rm = typ === 'plane' ? 0.4 : 3 * Rr, cx = 150, cy = 160, S = 120 / rm;
    const g = el('g', { 'data-k': 'gs:o' }, sv);
    if (typ === 'plane') { el('rect', { x: cx - 4, y: cy - 120, width: 8, height: 240, fill: soft(RED, .6) }, g); for (let i = 0; i < 7; i++) { const y = cy - 105 + i * 35; arrow(g, cx + 8, y, cx + 70, y, ORG, 2); arrow(g, cx - 8, y, cx - 70, y, ORG, 2); txt(g, '+', cx, y + 5, { size: 13, weight: 800, fill: '#fff' }); } }
    else { const r0 = typ === 'line' ? 6 : Rr * S; el('circle', { cx, cy, r: r0, fill: typ === 'cond' ? 'none' : soft(RED, .35), stroke: RED, 'stroke-width': typ === 'cond' ? 4 : 2 }, g); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; arrow(g, cx + (r0 + 6) * Math.cos(a), cy + (r0 + 6) * Math.sin(a), cx + (r0 + 56) * Math.cos(a), cy + (r0 + 56) * Math.sin(a), ORG, 1.8); } if (typ === 'line') txt(g, '線電荷（垂直紙面）', cx, cy + 150, { size: 13, fill: SUB }); }
    fadeIn(g, .1);
    const gx = small ? 60 : 330, gy = small ? 340 : 50, gw = small ? 270 : 320, gh = 200, Emax = typ === 'plane' ? E(1) * 1.4 : Math.max(E(Rr), typ === 'line' ? E(rm / 8) : 0) * 1.15;
    const ax = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, rm], yr: [0, Emax], k: 'gs', xticks: niceTicks(0, rm, 4), yticks: niceTicks(0, Emax, 4), xl: typ === 'plane' ? 'x（m）' : 'r（m）', yl: 'E（N/C）' });
    const pts = []; for (let i = 1; i <= 120; i++) { const r = i / 120 * rm, e = E(r); if (e <= Emax) pts.push([ax.X(r), ax.Y(e)]); else if (pts.length) break; }
    const cv = el('path', { d: pathD(pts), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'gs:c' }, sv); drawIn(cv, .4, .9);
    if (typ === 'cond' || typ === 'solid') { const v = el('line', { x1: ax.X(Rr), x2: ax.X(Rr), y1: gy, y2: gy + gh, stroke: RED, 'stroke-dasharray': '4 4', 'stroke-width': 1.4, 'data-k': 'gs:R' }, sv); fadeIn(v, .6); T(sv, 'R', ax.X(Rr) + 6, gy + 16, { size: 14, weight: 800, fill: RED, anchor: 'start', k: 'gs:Rl', begin: .6 }); }
    if (typ !== 'plane') { const rs = Array.from({ length: 9 }, (_, i) => rm * (.12 + i * .1)), ev = rs.map(r => Math.min(E(r), Emax)), dur = '5s', kt = rs.map((_, i) => (i / 8).toFixed(3)).join(';');
      const gsC = el('circle', { cx, cy, r: rs[0] * S, fill: soft(GRN, .08), stroke: GRN, 'stroke-width': 2.2, 'stroke-dasharray': '7 5', 'data-k': 'gs:gs' }, sv); el('animate', { attributeName: 'r', values: rs.map(r => (r * S).toFixed(1)).join(';'), keyTimes: kt, dur, begin: '1.4s', repeatCount: 'indefinite' }, gsC);
      const dt = el('circle', { cx: ax.X(rs[0]), cy: ax.Y(ev[0]), r: 6.5, fill: GRN, 'data-k': 'gs:pt' }, sv); el('animate', { attributeName: 'cx', values: rs.map(r => ax.X(r).toFixed(1)).join(';'), keyTimes: kt, dur, begin: '1.4s', repeatCount: 'indefinite' }, dt); el('animate', { attributeName: 'cy', values: ev.map(e => ax.Y(e).toFixed(1)).join(';'), keyTimes: kt, dur, begin: '1.4s', repeatCount: 'indefinite' }, dt);
      T(sv, '高斯面', cx + 70, cy - 128, { size: 13, weight: 700, fill: GRN, k: 'gs:gl', begin: 1.4 }); }
    const law = typ === 'solid' ? [['r < R：只包住部分電荷', 'E = kQr/R³（從中心線性變大）'], ['r ≥ R：像點電荷', 'E = kQ/r²']] : typ === 'cond' ? [['導體：電荷全在表面', 'r < R 時 E = 0'], ['r ≥ R', 'E = kQ/r²']] : typ === 'line' ? [['圓柱高斯面：E·2πrL = λL/ε₀', 'E = λ/(2πε₀r)（∝ 1/r）']] : [['盒狀高斯面：2EA = σA/ε₀', `E = σ/2ε₀ = ${f2(E(1))} N/C（和距離無關）`]];
    const rx = small ? 20 : gx, ry = gy + gh + 64;
    let yy = rowsAt(sv, [['∮E·dA = Q_enc/ε₀', null]].concat(law), rx, ry, { k: 'gs:r', gap: 28, size: 15, begin: 1.2, stack: true });
    if (p.r != null && typ !== 'plane') { const r = num(p.r); yy = rowsAt(sv, [[`r = ${f2(r)} m`, `E = ${f2(E(r))} N/C`, INK, GRN]], rx, yy, { k: 'gs:v', kx: 120, gap: 28, size: 15, begin: 1.8 }); }
    return fin(sv, small ? 380 : gx + gw + 40, Math.max(yy, cy + 170), 0, 0); };

  /* ---------- galvanic：伽凡尼電池（鋅銅電池等）。誰是陽極、E°cell、電子與鹽橋離子的流向、能斯特修正、ΔG 都由引擎查表算 ---------- */
  const EST = { Li: [-3.04, 1, '鋰'], K: [-2.93, 1, '鉀'], Ca: [-2.87, 2, '鈣'], Na: [-2.71, 1, '鈉'], Mg: [-2.37, 2, '鎂'], Al: [-1.66, 3, '鋁'], Zn: [-.76, 2, '鋅'], Fe: [-.44, 2, '鐵'], Ni: [-.25, 2, '鎳'], Sn: [-.14, 2, '錫'], Pb: [-.13, 2, '鉛'], Cu: [.34, 2, '銅'], Ag: [.8, 1, '銀'], Au: [1.5, 3, '金'] };
  const ZH = Object.fromEntries(Object.entries(EST).map(([k, v]) => [v[2], k]));
  R.galvanic = async p => {
    const sv = el('svg', {}), small = ph(), nm = s => { s = String(s || '').trim(); return EST[s] ? s : ZH[s] || ZH[s.replace(/片|棒|電極/g, '')] || null; };
    let A = nm(p.anode || p.a || 'Zn'), Cn = nm(p.cathode || p.c || 'Cu'); if (!A) A = 'Zn'; if (!Cn) Cn = 'Cu'; if (EST[A][0] > EST[Cn][0]) [A, Cn] = [Cn, A];
    const [Ea, za] = EST[A], [Ec, zc] = EST[Cn], gcd = (a, b) => b ? gcd(b, a % b) : a, n = za * zc / gcd(za, zc), E0 = Ec - Ea;
    const ca = num(p.ca || p.cA || 1), cc = num(p.cc || p.cC || 1), Qr = Math.pow(ca, n / za) / Math.pow(cc, n / zc), Ecell = E0 - .0592 / n * Math.log10(Qr), dG = -n * 96485 * Ecell / 1000;
    const ion = (m, z) => m + (z > 1 ? sup(z) : '') + '⁺';
    const bw = 130, bh = 130, b1 = 30, b2 = small ? 210 : 250, by = 120, g = el('g', { 'data-k': 'gv:b' }, sv);
    [[b1, A, ca, za, GRY], [b2, Cn, cc, zc, ORG]].forEach(([x, m, c, z, colr], i) => { el('path', { d: `M${x},${by} L${x},${by + bh} L${x + bw},${by + bh} L${x + bw},${by}`, fill: 'none', stroke: '#8a8a96', 'stroke-width': 3 }, g); el('rect', { x: x + 2, y: by + 30, width: bw - 4, height: bh - 32, fill: soft(i ? BLUE : TEAL, .2) }, g); el('rect', { x: x + bw / 2 - 12, y: by - 20, width: 24, height: bh - 10, fill: i ? '#c8763a' : '#9a9aa6', rx: 2 }, g); txt(g, `${m}（${EST[m][2]}）`, x + bw / 2, by + bh + 24, { size: 15, weight: 800 }); txt(g, `${ion(m, z)} ${f2(c)} M`, x + bw / 2, by + bh + 44, { size: 13, fill: SUB }); });
    const xm = (b1 + bw + b2) / 2; el('path', { d: `M${b1 + bw - 25},${by + 60} L${b1 + bw - 25},${by + 8} L${b2 + 25},${by + 8} L${b2 + 25},${by + 60}`, fill: 'none', stroke: soft(GOLD, .7), 'stroke-width': 16, 'stroke-linejoin': 'round' }, g); txt(g, '鹽橋', xm, by + 30, { size: 13, weight: 700, fill: SUB });
    const ax1 = b1 + bw / 2, ax2 = b2 + bw / 2, wy = 30; wire(g, [[ax1, by - 20], [ax1, wy], [ax2, wy], [ax2, by - 20]]); el('circle', { cx: xm, cy: wy, r: 18, fill: '#fff', stroke: INK, 'stroke-width': 2 }, g); txt(g, 'V', xm, wy + 6, { size: 15, weight: 800 });
    [[ax1, '陽極 −', '氧化', BLUE, -1], [ax2, '陰極 ＋', '還原', RED, 1]].forEach(([x, a1, a2, c, d]) => { txt(g, a1, x + d * 18, by - 42, { size: 17, weight: 800, fill: c, anchor: d < 0 ? 'end' : 'start' }); txt(g, a2, x + d * 18, by - 21, { size: 16.5, weight: 600, fill: SUB, anchor: d < 0 ? 'end' : 'start' }); }); fadeIn(g, .1);
    for (let i = 0; i < 4; i++) { const e = el('circle', { cx: ax1, cy: by - 20, r: 4.5, fill: GOLD, stroke: '#7a5a00', 'stroke-width': 1, 'data-k': 'gv:e' + i }, sv); const vs = `${ax1},${by - 20};${ax1},${wy};${ax2},${wy};${ax2},${by - 20}`; el('animateMotion', { path: `M${ax1},${by - 20} L${ax1},${wy} L${ax2},${wy} L${ax2},${by - 20}`, dur: '2.4s', begin: (1 + i * .6) + 's', repeatCount: 'indefinite' }, e); e.setAttribute('cx', 0); e.setAttribute('cy', 0); e.setAttribute('opacity', 0); el('set', { attributeName: 'opacity', to: 1, begin: (1 + i * .6) + 's' }, e); void vs; }
    T(sv, 'e⁻ →', xm + 30, wy - 12, { size: 14, weight: 800, fill: GOLD, anchor: 'start', k: 'gv:el', begin: 1 });
    const rx = small ? 20 : b2 + bw + 50, ry = small ? by + bh + 80 : 30;
    const rows = [['陽極', `${A} → ${ion(A, za)} + ${za}e⁻　E° = ${f2(Ea)} V`, INK, BLUE], ['陰極', `${ion(Cn, zc)} + ${zc}e⁻ → ${Cn}　E° = ${f2(Ec)} V`, INK, RED], ['E°cell = E°陰 − E°陽', `= ${f2(Ec)} − (${f2(Ea)}) = ${f2(E0)} V`, INK, GRN]];
    if (ca !== 1 || cc !== 1) rows.push(['能斯特 E = E° − (0.0592/n) log Q', `n = ${n}，Q = ${f2(Qr)} → E = ${f2(Ecell)} V`, INK, GRN]);
    rows.push(['ΔG = −nFE', `= ${f2(dG)} kJ（< 0 自發）`]);
    let yy = rowsAt(sv, rows, rx, ry, { k: 'gv:r', gap: 30, size: 15, begin: 1.4, stack: true });
    yy = noteAt(sv, p.note || '比較活潑（E° 較低）的金屬當陽極被氧化；電子經導線從陽極流到陰極，鹽橋的離子補電荷平衡', rx, yy + 4, small ? 330 : 360, 'gv:n');
    return fin(sv, small ? 400 : rx + 380, Math.max(by + bh + 60, yy + 6), 0, 0); };


  /* ---------- rolling：斜面滾動比賽（環、圓盤、實心球、滑塊…）。a = g sinθ /(1 + I/mr²)、到底時間由引擎算，物體真的邊滾邊轉、按時間先後抵達 ---------- */
  const ROLL = { ring: [1, '圓環', 'I = mr²'], hoop: [1, '圓環', 'I = mr²'], 環: [1, '圓環', 'I = mr²'], shell: [2 / 3, '空心球', 'I = ⅔mr²'], 空心球: [2 / 3, '空心球', 'I = ⅔mr²'], disk: [.5, '圓盤', 'I = ½mr²'], cylinder: [.5, '實心圓柱', 'I = ½mr²'], 圓盤: [.5, '圓盤', 'I = ½mr²'], 圓柱: [.5, '實心圓柱', 'I = ½mr²'], sphere: [.4, '實心球', 'I = ⅖mr²'], ball: [.4, '實心球', 'I = ⅖mr²'], 實心球: [.4, '實心球', 'I = ⅖mr²'], block: [0, '滑塊（無摩擦）', '不轉'], 滑塊: [0, '滑塊（無摩擦）', '不轉'] };
  R.rolling = async p => {
    const sv = el('svg', {}), small = ph(), th = Math.max(5, Math.min(60, num(p.angle || p.theta || 30))), Ls = num(p.L || p.length || 2), g0 = 9.8, ts = th * Math.PI / 180;
    const objs = arr(p.objects || p.items || ['ring', 'disk', 'sphere']).map(o => ROLL[String(o).trim()] ? [String(o).trim(), ...ROLL[String(o).trim()]] : null).filter(Boolean).slice(0, 4);
    const res = objs.map(([k, c, n, f]) => { const a = g0 * Math.sin(ts) / (1 + c), t = Math.sqrt(2 * Ls / a), v = a * t; return { k, c, n, f, a, t, v }; }), tmax = Math.max(...res.map(r => r.t)), sc = 3.2 / tmax;
    const order = res.map(r => r.t).slice().sort((a, b) => a - b), r0 = 13, lanes = res.length, gap = 2 * r0 + 12;
    const W = small ? 290 : 380, H = Math.min(W * Math.tan(ts), 200), x0 = 30, yT = 30 + (lanes - 1) * gap, yB = yT + H, xR = x0 + H / Math.tan(ts), ux = Math.cos(ts), uy = Math.sin(ts), Lp = Math.hypot(xR - x0, H);
    el('path', { d: `M${x0},${yT} L${xR},${yB} L${x0},${yB}Z`, fill: soft(GRY, .18), stroke: '#8a8a96', 'stroke-width': 2, 'data-k': 'rl2:i' }, sv); txt(sv, `${f2(th)}°`, xR - 46, yB - 8, { size: 15, weight: 700, fill: SUB });
    res.forEach((o, i) => { const cl = PAL[i % PAL.length], oy = -i * gap, g = el('g', { 'data-k': 'rl2:o' + i }, sv);
      if (i) el('line', { x1: x0, y1: yT + oy, x2: xR, y2: yB + oy, stroke: soft(cl, .7), 'stroke-width': 2, 'stroke-dasharray': '6 4' }, g);
      const s0 = 6, s1 = Lp - 2 * r0 - 6, cX = s => x0 + ux * s + uy * r0, cY = s => yT + oy + uy * s - ux * r0;
      const body = el('g', { transform: `translate(${cX(s0).toFixed(1)},${cY(s0).toFixed(1)})` }, g), rot = el('g', {}, body);
      if (o.c === 0) el('rect', { x: -r0, y: -r0, width: 2 * r0, height: 2 * r0, rx: 3, fill: soft(cl, .5), stroke: cl, 'stroke-width': 2, transform: `rotate(${th})` }, rot);
      else { el('circle', { cx: 0, cy: 0, r: r0, fill: o.c === 1 ? 'none' : o.c < .45 ? cl : soft(cl, .55), stroke: cl, 'stroke-width': o.c === 1 ? 4 : 2 }, rot); el('line', { x1: 0, y1: 0, x2: 0, y2: -r0, stroke: o.c < .45 ? '#fff' : INK, 'stroke-width': 2 }, rot); }
      const dur = (o.t * sc).toFixed(2) + 's', kts = Array.from({ length: 11 }, (_, j) => j / 10), sAt = t => s0 + (s1 - s0) * t * t;
      el('animateTransform', { attributeName: 'transform', type: 'translate', values: kts.map(t => `${cX(sAt(t)).toFixed(1)},${cY(sAt(t)).toFixed(1)}`).join(';'), keyTimes: kts.map(t => t.toFixed(2)).join(';'), dur, begin: '.8s', fill: 'freeze' }, body);
      if (o.c > 0) el('animateTransform', { attributeName: 'transform', type: 'rotate', values: kts.map(t => ((sAt(t) - s0) / r0 * 180 / Math.PI).toFixed(1)).join(';'), keyTimes: kts.map(t => t.toFixed(2)).join(';'), dur, begin: '.8s', fill: 'freeze' }, rot);
      const rk = order.indexOf(o.t) + 1, tag = el('g', { 'data-k': 'rl2:t' + i }, sv); txt(tag, `第 ${rk} 名`, xR + 10, yB + oy + 4, { size: 14, weight: 800, fill: cl, anchor: 'start' }); tag.setAttribute('opacity', 0); el('set', { attributeName: 'opacity', to: 1, begin: (0.8 + o.t * sc).toFixed(2) + 's' }, tag); });
    const rx = small ? 20 : xR + 90, ry = small ? yB + 50 : 40;
    const rows = res.map((o, i) => [`${o.n}（${o.f}）`, `a = ${f2(o.a)} m/s²，t = ${f2(o.t)} s，v = ${f2(o.v)} m/s`, PAL[i % PAL.length], INK]);
    let yy = rowsAt(sv, [['a = g sinθ / (1 + I/mr²)', null]].concat(rows), rx, ry, { k: 'rl2:r', gap: 28, size: 15, begin: 1, stack: true });
    yy = noteAt(sv, p.note || '轉動慣量越大（質量越靠外圈），越多位能拿去「轉」，往下跑得越慢；和質量、半徑無關', rx, yy + 4, small ? 330 : 360, 'rl2:n');
    return fin(sv, small ? 380 : rx + 380, Math.max(yB + 40, yy + 6), 0, 0); };

  /* ---------- relativity：狹義相對論光鐘（時間膨脹、長度收縮）。γ 由引擎算；靜止的鐘與移動的鐘並排跑，移動的光走斜線、滴答比較慢 ---------- */
  R.relativity = async p => {
    const sv = el('svg', {}), small = ph(), b = Math.min(.999, Math.abs(num(p.v != null ? (num(p.v) > 1 ? num(p.v) / 3e8 : num(p.v)) : p.beta != null ? p.beta : .8))), gm = 1 / Math.sqrt(1 - b * b), t0 = num(p.t0 || 1), L0 = num(p.L0 || 1);
    const Hc = 150, T0 = 1.2, y0 = 50, cx = 60, W = small ? 300 : 380;
    const g1 = el('g', { 'data-k': 'rv:a' }, sv); el('rect', { x: cx - 22, y: y0, width: 44, height: Hc, fill: 'none', stroke: '#8a8a96', 'stroke-width': 2, rx: 4 }, g1); el('line', { x1: cx - 18, x2: cx + 18, y1: y0 + 4, y2: y0 + 4, stroke: INK, 'stroke-width': 3 }, g1); el('line', { x1: cx - 18, x2: cx + 18, y1: y0 + Hc - 4, y2: y0 + Hc - 4, stroke: INK, 'stroke-width': 3 }, g1);
    const ph1 = el('circle', { cx, cy: y0 + 8, r: 6, fill: GOLD }, g1); el('animate', { attributeName: 'cy', values: `${y0 + 8};${y0 + Hc - 8};${y0 + 8}`, dur: (2 * T0).toFixed(2) + 's', repeatCount: 'indefinite' }, ph1); txt(g1, '靜止的鐘', cx, y0 + Hc + 26, { size: 14, weight: 700 }); fadeIn(g1, .1);
    const T1 = T0 * gm, x1 = cx + 90, dx = Math.min(W - 120, b * 260), g2 = el('g', { 'data-k': 'rv:b' }, sv);
    const box = el('g', {}, g2); el('rect', { x: -22, y: y0, width: 44, height: Hc, fill: 'none', stroke: BLUE, 'stroke-width': 2, rx: 4 }, box); el('line', { x1: -18, x2: 18, y1: y0 + 4, y2: y0 + 4, stroke: INK, 'stroke-width': 3 }, box); el('line', { x1: -18, x2: 18, y1: y0 + Hc - 4, y2: y0 + Hc - 4, stroke: INK, 'stroke-width': 3 }, box);
    const dur2 = (2 * T1).toFixed(2) + 's'; box.setAttribute('transform', `translate(${x1},0)`); el('animateTransform', { attributeName: 'transform', type: 'translate', values: `${x1},0;${x1 + dx},0`, dur: dur2, repeatCount: 'indefinite' }, box);
    const ph2 = el('circle', { cx: x1, cy: y0 + 8, r: 6, fill: GOLD }, g2); el('animate', { attributeName: 'cy', values: `${y0 + 8};${y0 + Hc - 8};${y0 + 8}`, dur: dur2, repeatCount: 'indefinite' }, ph2); el('animate', { attributeName: 'cx', values: `${x1};${x1 + dx}`, dur: dur2, repeatCount: 'indefinite' }, ph2);
    el('path', { d: `M${x1},${y0 + 8} L${x1 + dx / 2},${y0 + Hc - 8} L${x1 + dx},${y0 + 8}`, fill: 'none', stroke: soft(GOLD, .8), 'stroke-width': 2, 'stroke-dasharray': '6 5' }, g2);
    arrow(g2, x1 + dx / 2 - 30, y0 + Hc + 22, x1 + dx / 2 + 30, y0 + Hc + 22, BLUE, 2.4); txt(g2, `v = ${f2(b)}c`, x1 + dx / 2, y0 + Hc + 46, { size: 14, weight: 800, fill: BLUE }); fadeIn(g2, .4);
    T(sv, '光走斜線（比較長）→ 每滴答一次要更久', x1, y0 - 16, { size: 13, weight: 700, fill: SUB, anchor: 'start', k: 'rv:c', begin: .8 });
    const rx = small ? 20 : x1 + dx + 70, ry = small ? y0 + Hc + 90 : y0;
    let yy = rowsAt(sv, [['γ = 1/√(1 − v²/c²)', `= ${f2(gm)}`], ['時間膨脹 Δt = γΔt₀', `= ${f2(gm)} × ${f2(t0)} s = ${f2(gm * t0)} s`, INK, ORG], ['長度收縮 L = L₀/γ', `= ${f2(L0)} m / ${f2(gm)} = ${f2(L0 / gm)} m`, INK, GRN]], rx, ry, { k: 'rv:r', gap: 28, size: 15, begin: 1, stack: true });
    yy = noteAt(sv, p.note || '光速對每個人都一樣，所以移動中的時鐘在我們看來走得比較慢；速度越接近 c，γ 越大', rx, yy + 4, small ? 330 : 330, 'rv:n');
    return fin(sv, small ? 380 : rx + 340, Math.max(y0 + Hc + 60, yy + 6), 0, 0); };


  /* ======== 第三批之三：PID、運放增益、三相電、安培定律、熱交換器、極座標 ======== */
  /* ---------- pid：同一個受控體配 P、PI、PID（或自訂 Kp Ki Kd）比較閉迴路步階響應；超越量、安定時間、穩態誤差由引擎模擬量出 ---------- */
  R.pid = async p => {
    const sv = el('svg', {}), small = ph(), Gs = getTF({ tf: p.G || p.plant || p.tf || '1/((s+1)(s+2))' });
    let cs = Array.isArray(p.controllers) ? p.controllers : Array.isArray(p.items) ? p.items : null;
    if (!cs) { const Kp = num(p.Kp || 10), Ki = num(p.Ki || 8), Kd = num(p.Kd || 2); cs = [{ Kp }, { Kp, Ki }, { Kp, Ki, Kd }]; }
    const list = cs.slice(0, 4).map(c => { const Kp = num(c.Kp || 0), Ki = num(c.Ki || 0), Kd = num(c.Kd || 0), Cn = P.trim([Kd, Kp, Ki]), Cd = Ki ? [1, 0] : [1];
      const Cn2 = Ki ? Cn : P.trim([Kd, Kp]), num_ = P.mul(Cn2, Gs.n), den = P.add(P.mul(Cd, Gs.d), num_), nm = c.name || [Kp ? 'P' : '', Ki ? 'I' : '', Kd ? 'D' : ''].join('') || '—';
      return { tf: { n: num_, d: den }, nm, Kp, Ki, Kd }; });
    let tEnd = num(p.t || 0); if (!tEnd) { const sl = list.map(q => slowest(q.tf)).filter(v => v && isFinite(v)); tEnd = sl.length ? Math.min(40, Math.max(3, Math.max(...sl) * 6)) : 10; }
    const N = 300, data = list.map(q => stepResp(q.tf, tEnd, N)), yr = [0, Math.min(2.2, Math.max(1.3, ...data.flat().map(d => d[1]).filter(isFinite)) * 1.08)];
    const gx = 60, gy = 20, gw = small ? 270 : 420, gh = small ? 220 : 270, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, tEnd], yr, xticks: niceTicks(0, tEnd, small ? 4 : 6), yticks: niceTicks(0, yr[1], 5), xl: 't（s）', yl: 'y(t)', k: 'pd' });
    const ref = el('line', { x1: A.X(0), x2: A.X(tEnd), y1: A.Y(1), y2: A.Y(1), stroke: GRY, 'stroke-dasharray': '6 4', 'stroke-width': 1.4, 'data-k': 'pd:ref' }, sv); fadeIn(ref, .1); T(sv, '目標 = 1', A.X(tEnd) - 4, A.Y(1) - 6, { size: 12, fill: SUB, anchor: 'end', k: 'pd:rt' });
    const rows = [];
    data.forEach((d, i) => { const c = PAL[i % PAL.length], pa = el('path', { d: pathD(d.map(q => [A.X(q[0]), A.Y(Math.max(yr[0], Math.min(yr[1], q[1])))])), fill: 'none', stroke: c, 'stroke-width': 3, 'data-k': 'pd:c' + i }, sv); drawIn(pa, .3 + i * .45, 1.8);
      const rts = P.roots(list[i].tf.d), uns = rts.some(r => r[0] >= -1e-9), fv = d[N][1], pk = Math.max(...d.map(q => q[1])), Mp = Math.max(0, (pk - 1) * 100); let ts = null; if (!uns) for (let k = N; k >= 0; k--) if (Math.abs(d[k][1] - fv) > .02 * Math.abs(fv || 1)) { ts = d[Math.min(N, k + 1)][0]; break; }
      const q = list[i], gains = [q.Kp ? `Kp=${f2(q.Kp)}` : '', q.Ki ? `Ki=${f2(q.Ki)}` : '', q.Kd ? `Kd=${f2(q.Kd)}` : ''].filter(Boolean).join(' ');
      rows.push([`${q.nm}（${gains}）`, uns ? '不穩定（閉迴路極點在右半平面）' : `超越 ${f2(Mp, 1)}%，安定 ${ts != null ? f2(ts) + ' s' : '—'}，穩態誤差 ${f2(Math.abs(1 - fv) * 100, 1)}%`, c, uns ? RED : INK]); });
    const rx = small ? 20 : gx + gw + 30, ry = small ? gy + gh + 60 : gy + 20;
    let yy = rowsAt(sv, [[`受控體 G(s) = ${p.G || p.plant || p.tf || '1/((s+1)(s+2))'}`, null, SUB]].concat(rows), rx, ry, { k: 'pd:r', gap: 28, size: 14, begin: 1, stack: true });
    yy = noteAt(sv, p.note || 'P：反應快但有穩態誤差；I：把穩態誤差消掉但容易晃；D：看變化率提前煞車，減少超越', rx, yy + 4, small ? 330 : 330, 'pd:n');
    return fin(sv, small ? 380 : rx + 350, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- opgain：運算放大器反相／非反相／隨耦器。增益、輸出波形（超過電源會被削平）由引擎算 ---------- */
  R.opgain = async p => {
    const sv = el('svg', {}), small = ph(), ty = /non|非反相|同相/.test(String(p.type || '')) ? 'non' : /follow|隨耦|buffer/.test(String(p.type || '')) ? 'fol' : 'inv';
    const Rf = num(p.Rf || 10000), R1 = num(p.R1 || p.Rin || 1000), Vp = num(p.Vin || p.Vp || 1), Vs = num(p.Vsat || p.Vcc || 12), Av = ty === 'inv' ? -Rf / R1 : ty === 'non' ? 1 + Rf / R1 : 1;
    const g = el('g', { 'data-k': 'og:s' }, sv), ox = 150, oy = 110; el('path', { d: `M${ox},${oy - 50} L${ox},${oy + 50} L${ox + 90},${oy} Z`, fill: '#fff', stroke: INK, 'stroke-width': 2.4 }, g); txt(g, '−', ox + 14, oy - 22, { size: 18, weight: 800 }); txt(g, '+', ox + 14, oy + 32, { size: 18, weight: 800 });
    const inm = [ox, oy - 26], inp = [ox, oy + 26], out = [ox + 90, oy], vo = [ox + 140, oy]; wire(g, [out, vo]); el('circle', { cx: vo[0], cy: vo[1], r: 4, fill: INK }, g); txt(g, 'Vout', vo[0] + 8, vo[1] + 5, { size: 14, weight: 800, anchor: 'start' });
    const gnd = (x, y) => { el('path', { d: `M${x},${y} v10 M${x - 10},${y + 10} h20 M${x - 6},${y + 15} h12`, stroke: INK, 'stroke-width': 2, fill: 'none' }, g); };
    if (ty === 'fol') { wire(g, [inm, [ox - 20, inm[1]], [ox - 20, oy - 70], [ox + 115, oy - 70], [ox + 115, oy]]); wire(g, [inp, [20, inp[1]]]); txt(g, 'Vin', 16, inp[1] + 5, { size: 14, weight: 800, anchor: 'end' }); }
    else { wire(g, [[ox - 20, inm[1]], inm]); wire(g, [[ox - 20, inm[1]], [ox - 20, oy - 80]]); resZ(g, ox - 20, oy - 80, ox + 115, oy - 80); wire(g, [[ox + 115, oy - 80], [ox + 115, oy]]); rlab(g, 'Rf ' + fR(Rf), ox + 48, oy - 94);
      if (ty === 'inv') { resZ(g, 20, inm[1], ox - 20, inm[1]); rlab(g, 'R₁ ' + fR(R1), (20 + ox - 20) / 2, inm[1] - 14); txt(g, 'Vin', 16, inm[1] + 5, { size: 14, weight: 800, anchor: 'end' }); wire(g, [inp, [ox - 30, inp[1]], [ox - 30, inp[1] + 14]]); gnd(ox - 30, inp[1] + 14); }
      else { resZ(g, ox - 20, inm[1], ox - 20, oy + 70); rlab(g, 'R₁ ' + fR(R1), ox - 30, oy + 40, 'end'); gnd(ox - 20, oy + 70); wire(g, [inp, [20, inp[1]]]); txt(g, 'Vin', 16, inp[1] + 5, { size: 14, weight: 800, anchor: 'end' }); } }
    fadeIn(g, .1);
    const gx = small ? 50 : 380, gy = small ? 230 : 30, gw = small ? 280 : 320, gh = 180, ym = Math.max(Vs, Math.abs(Av * Vp), Vp) * 1.15, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, 2], yr: [-ym, ym], k: 'og', zero: true, xticks: [0, .5, 1, 1.5, 2], xfmt: v => v + 'T', yticks: niceTicks(-ym, ym, 4), xl: 't', yl: 'V' });
    const wv = (fn, c, k, b) => { const pa = el('path', { d: pathD(Array.from({ length: 161 }, (_, i) => { const t = i / 80; return [A.X(t), A.Y(fn(t))]; })), fill: 'none', stroke: c, 'stroke-width': 3, 'data-k': k }, sv); drawIn(pa, b, 1.2); };
    const sat = Math.abs(Av * Vp) > Vs; [Vs, -Vs].forEach((v, i) => { const l = el('line', { x1: gx, x2: gx + gw, y1: A.Y(v), y2: A.Y(v), stroke: soft(RED, .6), 'stroke-dasharray': '4 4', 'stroke-width': 1.2, 'data-k': 'og:s' + i }, sv); fadeIn(l, .3); });
    wv(t => Vp * Math.sin(2 * Math.PI * t), BLUE, 'og:i', .4); wv(t => Math.max(-Vs, Math.min(Vs, Av * Vp * Math.sin(2 * Math.PI * t))), ORG, 'og:o', 1.2);
    T(sv, 'Vin', gx + 8, gy + 16, { size: 13, weight: 800, fill: BLUE, anchor: 'start', k: 'og:li' }); T(sv, 'Vout', gx + 44, gy + 16, { size: 13, weight: 800, fill: ORG, anchor: 'start', k: 'og:lo' }); T(sv, `±${f2(Vs)} V 電源`, gx + gw - 4, A.Y(Vs) - 6, { size: 12, fill: RED, anchor: 'end', k: 'og:ls' });
    const fm = ty === 'inv' ? 'Av = −Rf/R₁' : ty === 'non' ? 'Av = 1 + Rf/R₁' : 'Av = 1（隨耦器）', nm = ty === 'inv' ? '反相放大器' : ty === 'non' ? '非反相放大器' : '電壓隨耦器';
    const rx = small ? 20 : 30, ry = small ? gy + gh + 60 : 250;
    let yy = rowsAt(sv, [[nm, null], [fm, `= ${f2(Av)}${ty === 'inv' ? '（負號＝反相 180°）' : ''}`], ['Vout 峰值', sat ? `${f2(Math.abs(Av * Vp))} V 超過電源 → 被削平在 ±${f2(Vs)} V` : `= ${f2(Math.abs(Av * Vp))} V`, INK, sat ? RED : GRN]], rx, ry, { k: 'og:r', gap: 28, size: 15, begin: 1.4, stack: small, kx: 150 });
    yy = noteAt(sv, p.note || '理想運放：兩輸入端電壓相等（虛短路）、不吃電流（虛斷路），用這兩點就能推出增益', rx, yy + 4, small ? 330 : 640, 'og:n');
    return fin(sv, small ? 380 : gx + gw + 30, yy + 6, 0, 0); };

  /* ---------- threephase：三相交流（三個相量同步旋轉＋右邊波形的游標同步掃過；Y／Δ 的線電壓、線電流、功率由引擎算） ---------- */
  R.threephase = async p => {
    const sv = el('svg', {}), small = ph(), dl = /delta|Δ|三角/.test(String(p.conn || p.type || '')), Vp = num(p.Vphase || p.Vp || (p.VL ? num(p.VL) / (dl ? 1 : Math.sqrt(3)) : 220)), Z = p.Z != null ? num(p.Z) : null, pf = num(p.pf || 0.8);
    const VL = dl ? Vp : Vp * Math.sqrt(3), cx = 120, cy = 150, Rr = 95, dur = '3s', cl = [RED, GOLD, BLUE], nm = ['A', 'B', 'C'];
    const ring = el('circle', { cx, cy, r: Rr, fill: 'none', stroke: '#e0e0e6', 'stroke-width': 1.4, 'data-k': 'tp:c' }, sv); void ring;
    const rg = el('g', { 'data-k': 'tp:ph' }, sv); [0, -120, 120].forEach((a, i) => { const t = a * Math.PI / 180, x = cx + Rr * Math.cos(t), y = cy - Rr * Math.sin(t); arrow(rg, cx, cy, x, y, cl[i], 3.2); txt(rg, nm[i], cx + (Rr + 16) * Math.cos(t), cy - (Rr + 16) * Math.sin(t) + 5, { size: 15, weight: 800, fill: cl[i] }); });
    el('animateTransform', { attributeName: 'transform', type: 'rotate', values: `0 ${cx} ${cy};-360 ${cx} ${cy}`, dur, begin: '1s', repeatCount: 'indefinite' }, rg);
    const gx = small ? 50 : 280, gy = small ? 280 : 50, gw = small ? 280 : 340, gh = 200, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, 1], yr: [-1.2, 1.2], k: 'tp', zero: true, xticks: [0, 1 / 3, 2 / 3, 1], xfmt: v => ['0', '120°', '240°', '360°'][Math.round(v * 3)], yticks: [], xl: 'ωt' });
    [0, -1 / 3, 1 / 3].forEach((ph0, i) => { const pa = el('path', { d: pathD(Array.from({ length: 121 }, (_, j) => { const t = j / 120; return [A.X(t), A.Y(Math.sin(2 * Math.PI * (t + ph0) + Math.PI / 2))]; })), fill: 'none', stroke: cl[i], 'stroke-width': 2.6, 'data-k': 'tp:w' + i }, sv); drawIn(pa, .2 + i * .25, .8); });
    const cur = el('line', { x1: A.X(0), x2: A.X(0), y1: gy, y2: gy + gh, stroke: INK, 'stroke-width': 1.6, 'data-k': 'tp:cur' }, sv); el('animate', { attributeName: 'x1', values: `${A.X(0)};${A.X(1)}`, dur, begin: '1s', repeatCount: 'indefinite' }, cur); el('animate', { attributeName: 'x2', values: `${A.X(0)};${A.X(1)}`, dur, begin: '1s', repeatCount: 'indefinite' }, cur);
    T(sv, '任何時刻三相加起來 = 0', gx + gw, gy - 12, { size: 13, weight: 700, fill: SUB, anchor: 'end', k: 'tp:z', begin: 1 });
    const rows = [[dl ? 'Δ 接：V線 = V相' : 'Y 接：V線 = √3 V相', `= ${f2(VL)} V（相電壓 ${f2(Vp)} V）`]];
    if (Z) { const Ip = Vp / Z, IL = dl ? Ip * Math.sqrt(3) : Ip, Pw = Math.sqrt(3) * VL * IL * pf; rows.push([dl ? 'Δ 接：I線 = √3 I相' : 'Y 接：I線 = I相', `= ${f2(IL)} A（每相 Z = ${f2(Z)} Ω）`], ['P = √3 V線 I線 cosθ', `= ${f2(Pw / 1000)} kW（pf = ${f2(pf)}）`, INK, GRN]); }
    const rx = small ? 20 : 30, ry = small ? gy + gh + 70 : 300;
    let yy = rowsAt(sv, rows, rx, ry, { k: 'tp:r', gap: 28, size: 15, begin: 1.4, stack: small, kx: 200 });
    yy = noteAt(sv, p.note || '三個相差 120°，台灣配電相電壓 220 V、線電壓 380 V；三相送電用的導線比單相省', rx, yy + 4, small ? 330 : 600, 'tp:n');
    return fin(sv, small ? 380 : gx + gw + 30, yy + 6, 0, 0); };

  /* ---------- ampere：安培定律（長直導線：同心磁力線在流動、安培迴路、B(r) 圖；螺線管：內部均勻 B = μ₀nI） ---------- */
  R.ampere = async p => {
    const sv = el('svg', {}), small = ph(), mu = 4 * Math.PI * 1e-7, I = num(p.I || 5), sol = /sol|螺線|coil/.test(String(p.type || p.shape || ''));
    if (sol) { const n = num(p.n || (p.N && p.L ? num(p.N) / num(p.L) : 1000)), B = mu * n * I, g = el('g', { 'data-k': 'am:s' }, sv), x0 = 40, w = small ? 280 : 340, y0 = 70, h = 100;
      for (let i = 0; i < 12; i++) { const x = x0 + 14 + i * (w - 28) / 11; el('ellipse', { cx: x, cy: y0 + h / 2, rx: 8, ry: h / 2, fill: 'none', stroke: '#c8763a', 'stroke-width': 3 }, g); }
      for (let j = 0; j < 4; j++) { const y = y0 + 20 + j * 20, l = el('line', { x1: x0, x2: x0 + w, y1: y, y2: y, stroke: BLUE, 'stroke-width': 2, 'stroke-dasharray': '10 8' }, g); el('animate', { attributeName: 'stroke-dashoffset', values: '18;0', dur: '.8s', repeatCount: 'indefinite' }, l); arrowHead(g, x0 + w - 10, y, x0 + w + 4, y, BLUE, 9); }
      const lp = el('rect', { x: x0 + w * .35, y: y0 + 30, width: w * .3, height: h + 40, fill: 'none', stroke: GRN, 'stroke-width': 2, 'stroke-dasharray': '6 4' }, g); void lp; txt(g, '安培迴路', x0 + w * .5, y0 + h + 90, { size: 13, weight: 700, fill: GRN }); fadeIn(g, .1);
      const rx = small ? 20 : x0 + w + 50, ry = small ? y0 + h + 130 : 70;
      let yy = rowsAt(sv, [['∮B·dl = μ₀ I_enc', null], ['B·L = μ₀(nL)I', null], ['B = μ₀ n I', `= ${f2(B * 1000)} mT（n = ${f2(n)} 匝/m，I = ${f2(I)} A）`, INK, GRN]], rx, ry, { k: 'am:r', gap: 28, size: 15, begin: 1, stack: true });
      yy = noteAt(sv, p.note || '螺線管內部磁場均勻、外面幾乎是 0；只跟每公尺匝數與電流有關，和半徑無關', rx, yy + 4, small ? 330 : 330, 'am:n');
      return fin(sv, small ? 380 : rx + 350, Math.max(y0 + h + 110, yy + 6), 0, 0); }
    const r = num(p.r || 0.02), Bf = x => mu * I / (2 * Math.PI * x), cx = 140, cy = 150, g = el('g', { 'data-k': 'am:w' }, sv);
    el('circle', { cx, cy, r: 12, fill: soft(ORG, .5), stroke: ORG, 'stroke-width': 2 }, g); el('circle', { cx, cy, r: 3.5, fill: ORG }, g); txt(g, `I = ${f2(I)} A（流出紙面）`, cx, cy + 140, { size: 13, weight: 700, fill: ORG });
    [36, 66, 100].forEach((rr, i) => { const c = el('circle', { cx, cy, r: rr, fill: 'none', stroke: BLUE, 'stroke-width': 2 - i * .3, 'stroke-dasharray': '12 9' }, g); el('animate', { attributeName: 'stroke-dashoffset', values: `0;${21}`, dur: (0.6 + i * .3) + 's', repeatCount: 'indefinite' }, c); arrowHead(g, cx + rr, cy + 6, cx + rr, cy - 6, BLUE, 9); });
    const lp = el('circle', { cx, cy, r: 66, fill: 'none', stroke: GRN, 'stroke-width': 3, opacity: .55 }, g); void lp; txt(g, '安培迴路（半徑 r）', cx, cy - 76, { size: 12, weight: 700, fill: GRN }); fadeIn(g, .1);
    const gx = small ? 60 : 320, gy = small ? 320 : 50, gw = small ? 270 : 300, gh = 190, rm = r * 4, Bm = Bf(r / 3), A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, rm], yr: [0, Bm * 1.1], k: 'am', xticks: niceTicks(0, rm, 4), yticks: niceTicks(0, Bm, 4), yfmt: v => f2(v * 1e6), xl: 'r（m）', yl: 'B（μT）' });
    const pts = []; for (let i = 1; i <= 120; i++) { const x = i / 120 * rm; if (Bf(x) <= Bm * 1.1) pts.push([A.X(x), A.Y(Bf(x))]); } const cv = el('path', { d: pathD(pts), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'am:c' }, sv); drawIn(cv, .5, .9);
    const dt = el('circle', { cx: A.X(r), cy: A.Y(Bf(r)), r: 6.5, fill: GRN, 'data-k': 'am:pt' }, sv); fadeIn(dt, 1.3);
    const rx = small ? 20 : gx, ry = gy + gh + 60;
    let yy = rowsAt(sv, [['∮B·dl = B·2πr = μ₀I', null], ['B = μ₀I/(2πr)', `= ${f2(Bf(r) * 1e6)} μT（r = ${f2(r)} m）`, INK, GRN]], rx, ry, { k: 'am:r', gap: 28, size: 15, begin: 1.2, stack: true });
    yy = noteAt(sv, p.note || '右手定則：拇指指電流方向，四指彎的方向就是磁力線方向；距離加倍，B 變一半', rx, yy + 4, small ? 330 : 320, 'am:n');
    return fin(sv, small ? 380 : gx + gw + 40, Math.max(cy + 160, yy + 6), 0, 0); };

  /* ---------- heatx：雙套管熱交換器（順流／逆流），沿管長的冷熱流溫度曲線、LMTD、Q＝UA·LMTD 由引擎算 ---------- */
  R.heatx = async p => {
    const sv = el('svg', {}), small = ph(), ctr = !/par|順/.test(String(p.flow || p.type || 'counter')), Thi = num(p.Thi || 150), Tho = num(p.Tho || 90), Tci = num(p.Tci || 30), Tco = num(p.Tco || 70), U = p.U != null ? num(p.U) : null, Ar = p.A != null ? num(p.A) : null;
    const d1 = ctr ? Thi - Tco : Thi - Tci, d2 = ctr ? Tho - Tci : Tho - Tco, ok = d1 > 0 && d2 > 0, lm = !ok ? NaN : Math.abs(d1 - d2) < 1e-9 ? d1 : (d1 - d2) / Math.log(d1 / d2);
    const g = el('g', { 'data-k': 'hx:p' }, sv), x0 = 74, w = small ? 270 : 380, y0 = 30;
    el('rect', { x: x0, y: y0, width: w, height: 60, rx: 8, fill: soft(BLUE, .22), stroke: BLUE, 'stroke-width': 2 }, g); el('rect', { x: x0, y: y0 + 18, width: w, height: 24, fill: soft(RED, .45), stroke: RED, 'stroke-width': 2 }, g);
    const fl = (y, c, rev) => { const l = el('line', { x1: x0 + 6, x2: x0 + w - 6, y1: y, y2: y, stroke: c, 'stroke-width': 2.4, 'stroke-dasharray': '12 10' }, g); el('animate', { attributeName: 'stroke-dashoffset', values: rev ? '0;22' : '22;0', dur: '.9s', repeatCount: 'indefinite' }, l); };
    fl(y0 + 30, RED, false); fl(y0 + 8, BLUE, ctr); fl(y0 + 52, BLUE, ctr);
    txt(g, `熱 ${f2(Thi)}°C →`, x0 - 4, y0 + 35, { size: 12, weight: 800, fill: RED, anchor: 'end' }); txt(g, ctr ? `← 冷 ${f2(Tci)}°C 從右邊進` : `冷 ${f2(Tci)}°C 從左邊進 →`, ctr ? x0 + w : x0, y0 + 78, { size: 12, weight: 800, fill: BLUE, anchor: ctr ? 'end' : 'start' }); fadeIn(g, .1);
    const gx = x0, gy = y0 + 120, gh = 200, Tm = Math.max(Thi, Tco) + 10, Tn = Math.min(Tci, Tho) - 10, A = axes(sv, { x: gx, y: gy, w, h: gh, xr: [0, 1], yr: [Tn, Tm], k: 'hx', xticks: [0, .5, 1], xfmt: v => v ? (v === 1 ? 'L' : '') : '0', yticks: niceTicks(Tn, Tm, 4), xl: '管長位置', yl: 'T（°C）' });
    if (ok) { const dT = x => Math.abs(d1 - d2) < 1e-9 ? d1 : d1 * Math.pow(d2 / d1, x), Th = x => Thi - (Thi - Tho) * (d1 - dT(x)) / ((d1 - d2) || 1e-9) * (Math.abs(d1 - d2) < 1e-9 ? 0 : 1) - (Math.abs(d1 - d2) < 1e-9 ? (Thi - Tho) * x : 0), Tc = x => Th(x) - dT(x);
      const mk = (fn, c, k, b) => { const pa = el('path', { d: pathD(Array.from({ length: 61 }, (_, i) => [A.X(i / 60), A.Y(fn(i / 60))])), fill: 'none', stroke: c, 'stroke-width': 3, 'data-k': k }, sv); drawIn(pa, b, 1); };
      mk(Th, RED, 'hx:h', .4); mk(Tc, BLUE, 'hx:c', .7);
      [[0, d1, 'ΔT₁'], [1, d2, 'ΔT₂']].forEach(([x, d, l], i) => { const gg = el('g', { 'data-k': 'hx:d' + i }, sv); el('line', { x1: A.X(x) + (i ? -8 : 8), x2: A.X(x) + (i ? -8 : 8), y1: A.Y(Th(x)), y2: A.Y(Tc(x)), stroke: PUR, 'stroke-width': 2.4 }, gg); txt(gg, `${l} = ${f2(d)}`, A.X(x) + (i ? -14 : 14), (A.Y(Th(x)) + A.Y(Tc(x))) / 2 + 5, { size: 13, weight: 800, fill: PUR, anchor: i ? 'end' : 'start' }); fadeIn(gg, 1.6); }); }
    const rx = small ? 20 : x0 + w + 50, ry = small ? gy + gh + 60 : 50, rows = [[ctr ? '逆流' : '順流', `熱 ${f2(Thi)}→${f2(Tho)}°C，冷 ${f2(Tci)}→${f2(Tco)}°C`, INK, INK]];
    if (!ok) rows.push(['溫度交叉', '這組溫度在' + (ctr ? '逆' : '順') + '流做不到（ΔT ≤ 0）', INK, RED]);
    else { rows.push(['LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂)', `= ${f2(lm)} °C`, INK, GRN]); if (U && Ar) rows.push(['Q = U·A·LMTD', `= ${f2(U * Ar * lm / 1000)} kW`, INK, GRN]); else if (U && p.Q) rows.push(['需要面積 A = Q/(U·LMTD)', `= ${f2(num(p.Q) / (U * lm))} m²`, INK, GRN]); }
    const d1p = Thi - Tci, d2p = Tho - Tco; if (ctr && d2p > 0) rows.push(['同樣溫度改順流', `LMTD = ${f2((d1p - d2p) / Math.log(d1p / d2p))} °C（比較小 → 要更大面積）`, SUB, SUB]); else if (ctr && ok) rows.push(['同樣溫度改順流', '做不到：冷流出口高於熱流出口（只有逆流可以）', SUB, RED]);
    let yy = rowsAt(sv, rows, rx, ry, { k: 'hx:r', gap: 28, size: 15, begin: 1.4, stack: true });
    yy = noteAt(sv, p.note || '逆流時兩流體溫差沿管長比較平均，平均溫差較大、效率較高，所以工廠多用逆流', rx, yy + 4, small ? 330 : 330, 'hx:n');
    return fin(sv, small ? 380 : rx + 360, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- polar：極座標曲線 r = f(θ)，隨 θ 掃描畫出、標出目前的 θ 射線；給 area 由引擎算 ½∫r²dθ 並塗色 ---------- */
  R.polar = async p => {
    const sv = el('svg', {}), small = ph(), src = String(p.r || p.f || '1+cos(t)').replace(/θ|theta/g, 't'), f = cmp(src, ['t']) || (t => 1 + Math.cos(t)), ang = v => typeof v === 'string' && /π|pi/.test(v) ? (cmp(v.replace(/pi/g, 'π'), ['t']) || (() => NaN))(0) : num(v), t1 = p.t1 != null ? ang(p.t1) : 2 * Math.PI, t0 = p.t0 != null ? ang(p.t0) : 0; let Ar = null, ab = null;
    const N = 360, pts = Array.from({ length: N + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / N, r = f(t); return [r * Math.cos(t), r * Math.sin(t)]; }).filter(q => isFinite(q[0]) && isFinite(q[1]));
    const m = Math.max(1, ...pts.map(q => Math.max(Math.abs(q[0]), Math.abs(q[1])))) * 1.12, S = small ? 300 : 340, sc = S / 2 / m, cx = S / 2 + 10, cy = S / 2 + 10, X = x => cx + x * sc, Y = y => cy - y * sc;
    const gg = el('g', { 'data-k': 'pl:g' }, sv); const st = niceTicks(0, m, 3).filter(v => v > 0); st.forEach(v => { el('circle', { cx, cy, r: v * sc, fill: 'none', stroke: '#e4e4ea', 'stroke-width': 1 }, gg); txt(gg, f2(v), cx + v * sc + 2, cy - 4, { size: 11, fill: SUB, anchor: 'start' }); });
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; el('line', { x1: cx, y1: cy, x2: cx + m * sc * Math.cos(a), y2: cy - m * sc * Math.sin(a), stroke: '#ececf1', 'stroke-width': 1 }, gg); }
    [['0', 0], ['π/2', Math.PI / 2], ['π', Math.PI], ['3π/2', 3 * Math.PI / 2]].forEach(([l, a]) => txt(gg, l, cx + (m * sc + 14) * Math.cos(a), cy - (m * sc + 14) * Math.sin(a) + 5, { size: 13, fill: SUB, weight: 700 }));
    if (p.area) { const [a, b] = arr(p.area).map(ang), M = 400; Ar = 0; const ap = [[X(0), Y(0)]]; for (let i = 0; i <= M; i++) { const t = a + (b - a) * i / M, r = f(t); if (i) { const rm = f(t - (b - a) / M / 2); Ar += .5 * rm * rm * (b - a) / M; } ap.push([X(r * Math.cos(t)), Y(r * Math.sin(t))]); }
      const sh = el('path', { d: pathD(ap) + 'Z', fill: soft(GRN, .35), stroke: 'none', 'data-k': 'pl:a' }, sv); fadeIn(sh, 3); ab = [a, b]; }
    const cv = el('path', { d: pathD(pts.map(q => [X(q[0]), Y(q[1])])), fill: 'none', stroke: BLUE, 'stroke-width': 3.2, 'data-k': 'pl:c' }, sv); drawIn(cv, .4, 2.4);
    const ray = el('line', { x1: cx, y1: cy, x2: cx, y2: cy, stroke: ORG, 'stroke-width': 2, 'data-k': 'pl:ray' }, sv), kt = Array.from({ length: 41 }, (_, i) => i / 40), endp = kt.map(u => { const t = t0 + (t1 - t0) * u, r = f(t); return [X(r * Math.cos(t)), Y(r * Math.sin(t))]; });
    el('animate', { attributeName: 'x2', values: endp.map(q => q[0].toFixed(1)).join(';'), dur: '2.4s', begin: '.4s', fill: 'freeze' }, ray); el('animate', { attributeName: 'y2', values: endp.map(q => q[1].toFixed(1)).join(';'), dur: '2.4s', begin: '.4s', fill: 'freeze' }, ray);
    const rx = small ? 20 : S + 60, ry = small ? S + 50 : 50, rows = [[`r = ${String(p.r || p.f || '1+cos(θ)').replace(/\bt\b/g, 'θ')}`, `θ 從 ${f2(t0)} 到 ${f2(t1)}`, INK, SUB], ['x = r cosθ，y = r sinθ', null, SUB]];
    if (Ar != null) rows.push(['面積 = ½∫ r² dθ', `= ${f2(Ar)}（θ ∈ [${f2(ab[0])}, ${f2(ab[1])}]）`, INK, GRN]);
    let yy = rowsAt(sv, rows, rx, ry, { k: 'pl:r', gap: 28, size: 15, begin: 1, stack: true });
    yy = noteAt(sv, p.note || '橘色射線轉到哪裡，r 就是那個角度離原點多遠；面積用「很多小扇形 ½r²dθ」加起來', rx, yy + 4, small ? 330 : 330, 'pl:n');
    return fin(sv, small ? 380 : rx + 350, Math.max(S + 30, yy + 6), 0, 0); };


  /* ======== 第四批：晶體結構、最小平方法、牛頓法、素描基本形體 ======== */
  /* ---------- crystal：立方晶格（sc／bcc／fcc）慢慢旋轉的單位晶胞；每格原子數、配位數、a 與 r 關係、堆積率、（給 r、M）密度由引擎算 ---------- */
  R.crystal = async p => {
    const sv = el('svg', {}), small = ph(), ty = /fcc|面心/.test(String(p.type || '')) ? 'fcc' : /bcc|體心/.test(String(p.type || '')) ? 'bcc' : 'sc';
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]], at = C.map(q => [q, 'c']);
    if (ty === 'bcc') at.push([[.5, .5, .5], 'b']); if (ty === 'fcc') [[.5, .5, 0], [.5, .5, 1], [.5, 0, .5], [.5, 1, .5], [0, .5, .5], [1, .5, .5]].forEach(q => at.push([q, 'f']));
    const E = []; C.forEach((a, i) => C.forEach((b, j) => { if (j > i && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) === 1) E.push([a, b]); }));
    const S = small ? 120 : 140, cx = 170, cy = 170, fr = 24, el0 = .3, prj = (q, k) => { const t = 2 * Math.PI * k / fr + .6, x = q[0] - .5, z = q[2] - .5, y = q[1] - .5, X = x * Math.cos(t) - z * Math.sin(t), Z = x * Math.sin(t) + z * Math.cos(t), Y = y * Math.cos(el0) + Z * Math.sin(el0); return [cx + X * S * 1.25, cy - Y * S * 1.25, Z]; };
    const ed = el('path', { d: E.map(([a, b]) => { const A = prj(a, 0), B = prj(b, 0); return `M${A[0].toFixed(1)},${A[1].toFixed(1)}L${B[0].toFixed(1)},${B[1].toFixed(1)}`; }).join(''), fill: 'none', stroke: GRY, 'stroke-width': 1.6, 'data-k': 'cr:e' }, sv);
    const dur = '12s', frames = Array.from({ length: fr + 1 }, (_, k) => k); el('animate', { attributeName: 'd', values: frames.map(k => E.map(([a, b]) => { const A = prj(a, k), B = prj(b, k); return `M${A[0].toFixed(1)},${A[1].toFixed(1)}L${B[0].toFixed(1)},${B[1].toFixed(1)}`; }).join('')).join(';'), dur, begin: '1.2s', repeatCount: 'indefinite' }, ed);
    const cl = { c: BLUE, f: GRN, b: ORG }, rr = { sc: .5, bcc: Math.sqrt(3) / 4, fcc: Math.sqrt(2) / 4 }[ty] * S * 1.25 * .42;
    at.forEach(([q, k], i) => { const P0 = prj(q, 0), c = el('circle', { cx: P0[0], cy: P0[1], r: rr * (k === 'c' ? .8 : 1), fill: soft(cl[k], .55), stroke: cl[k], 'stroke-width': 1.6, 'data-k': 'cr:a' + i }, sv); fadeIn(c, .2 + i * .05);
      el('animate', { attributeName: 'cx', values: frames.map(t => prj(q, t)[0].toFixed(1)).join(';'), dur, begin: '1.2s', repeatCount: 'indefinite' }, c); el('animate', { attributeName: 'cy', values: frames.map(t => prj(q, t)[1].toFixed(1)).join(';'), dur, begin: '1.2s', repeatCount: 'indefinite' }, c); });
    const info = { sc: ['簡單立方 SC', '8×⅛ = 1', 6, 'a = 2r', Math.PI / 6], bcc: ['體心立方 BCC', '8×⅛ + 1 = 2', 8, 'a = 4r/√3（體對角線 = 4r）', Math.PI * Math.sqrt(3) / 8], fcc: ['面心立方 FCC', '8×⅛ + 6×½ = 4', 12, 'a = 4r/√2（面對角線 = 4r）', Math.PI / (3 * Math.sqrt(2))] }[ty];
    const nAt = { sc: 1, bcc: 2, fcc: 4 }[ty], rows = [[info[0], null], ['每個晶胞原子數', info[1]], ['配位數', String(info[2])], ['邊長與半徑', info[3]], ['堆積率', `${f2(info[4] * 100, 1)}%`, INK, GRN]];
    if (p.r && p.M) { const r = num(p.r) * 1e-10 * (num(p.r) > 20 ? .01 : 1), a = { sc: 2 * r, bcc: 4 * r / Math.sqrt(3), fcc: 4 * r / Math.SQRT2 }[ty], rho = nAt * num(p.M) / (6.022e23 * Math.pow(a * 100, 3)); rows.push(['密度 ρ = nM/(N_A a³)', `= ${f2(rho)} g/cm³（a = ${f2(a * 1e12)} pm）`, INK, GRN]); }
    const rx = small ? 20 : 360, ry = small ? 360 : 50;
    let yy = rowsAt(sv, rows, rx, ry, { k: 'cr:r', gap: 30, size: 15, begin: 1, stack: true });
    yy = noteAt(sv, p.note || '角落原子被 8 個晶胞共用（各算 ⅛），面上的被 2 個共用（各算 ½），中心的完全屬於這格', rx, yy + 4, small ? 330 : 330, 'cr:n');
    return fin(sv, small ? 380 : rx + 340, Math.max(small ? 340 : 340, yy + 6), 0, 0); };

  /* ---------- lsq：最小平方法直線擬合（散佈點、擬合線、殘差線段依序長出來；正規方程 AᵀA x = Aᵀb、a、b、R² 由引擎算） ---------- */
  R.lsq = async p => {
    const sv = el('svg', {}), small = ph(), pts = arr(p.points || p.data || [[1, 2], [2, 3], [3, 5], [4, 4], [5, 6]]).map(q => arr(q).map(num)).filter(q => q.length >= 2 && isFinite(q[0]) && isFinite(q[1])).slice(0, 30); if (pts.length < 2 || new Set(pts.map(q => q[0])).size < 2) pts.splice(0, pts.length, [1, 2], [2, 3], [3, 5], [4, 4], [5, 6]);
    const n = pts.length, Sx = pts.reduce((s, q) => s + q[0], 0), Sy = pts.reduce((s, q) => s + q[1], 0), Sxx = pts.reduce((s, q) => s + q[0] * q[0], 0), Sxy = pts.reduce((s, q) => s + q[0] * q[1], 0), det = n * Sxx - Sx * Sx;
    const b = det ? (n * Sxy - Sx * Sy) / det : 0, a = (Sy - b * Sx) / n, my = Sy / n, SSE = pts.reduce((s, q) => s + (q[1] - a - b * q[0]) ** 2, 0), SST = pts.reduce((s, q) => s + (q[1] - my) ** 2, 0), R2 = SST ? 1 - SSE / SST : 1;
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), xa = Math.min(0, ...xs), xb = Math.max(...xs) * 1.1 + .5, ya = Math.min(0, ...ys, a + b * xa, a + b * xb), yb = Math.max(...ys, a + b * xb) * 1.12 + .3;
    const gx = 60, gy = 30, gw = small ? 270 : 360, gh = 250, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [xa, xb], yr: [ya, yb], k: 'lq', zero: true, xticks: niceTicks(xa, xb, 5), yticks: niceTicks(ya, yb, 5), xl: p.xl || 'x', yl: p.yl || 'y' });
    pts.forEach((q, i) => { const d = el('circle', { cx: A.X(q[0]), cy: A.Y(q[1]), r: 6, fill: BLUE, 'data-k': 'lq:p' + i }, sv); fadeIn(d, .2 + i * .08); });
    const ln = el('line', { x1: A.X(xa), y1: A.Y(a + b * xa), x2: A.X(xb), y2: A.Y(a + b * xb), stroke: ORG, 'stroke-width': 3, 'data-k': 'lq:l' }, sv); drawIn(ln, .8, .8);
    pts.forEach((q, i) => { const r = el('line', { x1: A.X(q[0]), y1: A.Y(q[1]), x2: A.X(q[0]), y2: A.Y(a + b * q[0]), stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '4 3', 'data-k': 'lq:r' + i }, sv); fadeIn(r, 1.7 + i * .1); });
    T(sv, `y = ${f2(a)} ${b < 0 ? '−' : '+'} ${f2(Math.abs(b))}x`, A.X(xb) - 6, A.Y(a + b * xb) - 12, { size: 15, weight: 800, fill: ORG, anchor: 'end', k: 'lq:eq', begin: 1.4 });
    const rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 60 : gy + 10;
    let yy = rowsAt(sv, [['正規方程 AᵀA·[a b]ᵀ = Aᵀy', null], ['', `[${n} ${f2(Sx)}; ${f2(Sx)} ${f2(Sxx)}]·[a b]ᵀ = [${f2(Sy)} ${f2(Sxy)}]ᵀ`, INK, INK], ['斜率 b = (nΣxy − ΣxΣy)/(nΣx² − (Σx)²)', `= ${f2(b)}`], ['截距 a = ȳ − b·x̄', `= ${f2(a)}`], ['殘差平方和 SSE', `= ${f2(SSE)}　R² = ${f2(R2)}`, INK, GRN]], rx, ry, { k: 'lq:r', gap: 28, size: 14, begin: 1.2, stack: true });
    yy = noteAt(sv, p.note || '紅色虛線是每個點的誤差（殘差）；最小平方法就是讓這些誤差的平方加起來最小，等於把 y 投影到 A 的行空間', rx, yy + 4, small ? 330 : 340, 'lq:n');
    return fin(sv, small ? 380 : rx + 360, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- newton：牛頓法求根（每一步畫切線→和 x 軸交點→下一個 x，一步一步出現；表格 x_k、f(x_k) 由引擎算） ---------- */
  R.newton = async p => {
    const sv = el('svg', {}), small = ph(), src = String(p.f || 'x^2-2'), f = cmp(src, ['x']) || (x => x * x - 2), df = x => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5, nI = Math.max(1, Math.min(6, num(p.n || p.steps || 4)));
    const xs = [num(p.x0 != null ? p.x0 : 3)]; for (let i = 0; i < nI; i++) { const x = xs[i], d = df(x); if (!d || !isFinite(d)) break; const nx = x - f(x) / d; if (!isFinite(nx)) break; xs.push(nx); }
    const lo0 = Math.min(...xs), hi0 = Math.max(...xs), pad = Math.max(.5, (hi0 - lo0) * .25), xa = lo0 - pad, xb = hi0 + pad; let fy = []; for (let i = 0; i <= 200; i++) { const x = xa + (xb - xa) * i / 200, y = f(x); if (isFinite(y)) fy.push([x, y]); }
    const ylo = Math.min(0, ...fy.map(q => q[1])), yhi = Math.max(0, ...fy.map(q => q[1])), yr = [ylo - (yhi - ylo) * .08, yhi + (yhi - ylo) * .08];
    const gx = 60, gy = 30, gw = small ? 270 : 380, gh = 260, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [xa, xb], yr, k: 'nw', zero: true, xticks: niceTicks(xa, xb, 5), yticks: niceTicks(yr[0], yr[1], 4), xl: 'x', yl: 'f(x)' });
    const cv = el('path', { d: pathD(fy.map(q => [A.X(q[0]), A.Y(q[1])])), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'nw:f' }, sv); drawIn(cv, .2, .8);
    xs.slice(0, -1).forEach((x, i) => { const y = f(x), x1 = xs[i + 1], g = el('g', { 'data-k': 'nw:s' + i }, sv), b = 1.1 + i * .9, c = PAL[(i + 1) % PAL.length];
      el('line', { x1: A.X(x), y1: A.Y(0), x2: A.X(x), y2: A.Y(y), stroke: GRY, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, g); el('line', { x1: A.X(x), y1: A.Y(y), x2: A.X(x1), y2: A.Y(0), stroke: c, 'stroke-width': 2.4 }, g);
      el('circle', { cx: A.X(x), cy: A.Y(y), r: 5, fill: c }, g); el('circle', { cx: A.X(x1), cy: A.Y(0), r: 5, fill: '#fff', stroke: c, 'stroke-width': 2 }, g); if (i < 3) txt(g, `x${subs(i + 1)}`, A.X(x1), A.Y(0) + (i % 2 ? -10 : 22), { size: 13, weight: 800, fill: c }); fadeIn(g, b, .4); });
    T(sv, 'x₀', A.X(xs[0]), A.Y(0) + 22, { size: 13, weight: 800, fill: INK, k: 'nw:x0', begin: 1 });
    const rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 60 : gy + 10;
    const rows = [[`f(x) = ${src}`, null], ['x_{k+1} = x_k − f(x_k)/f′(x_k)', null, PUR]].concat(xs.map((x, i) => [`x${subs(i)}`, `= ${x.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}　f = ${f2(f(x))}`, INK, i === xs.length - 1 ? GRN : INK]));
    let yy = rowsAt(sv, rows, rx, ry, { k: 'nw:r', gap: 26, size: 14, begin: 1, kx: 46 });
    yy = noteAt(sv, p.note || '每一步用切線代替曲線，切線碰到 x 軸的地方就是下一個猜測；靠近根時每步正確位數約加倍', rx, yy + 4, small ? 330 : 320, 'nw:n');
    return fin(sv, small ? 380 : rx + 340, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- forms：素描基本形體（立方體、圓柱、圓錐、球）：先畫結構線（含看不見的虛線），再上亮面／灰面／暗面與投影，像真的作畫順序 ---------- */
  R.forms = async p => {
    const sv = el('svg', {}), small = ph(), types = arr(p.types || p.shapes || ['cube', 'cylinder', 'cone', 'sphere']).map(String).slice(0, 4), lt = /right|右/.test(String(p.light || '')) ? 1 : -1;
    const L = '#f4f4f6', M = '#b9b9c2', D = '#6c6c76', SH = '#4a4a52', S = small ? 110 : 120, gp = small ? 24 : 40, cols = small ? 2 : Math.min(4, types.length);
    const nm = { cube: '立方體', cylinder: '圓柱', cone: '圓錐', sphere: '球體' };
    types.forEach((ty, i) => { const ox = (i % cols) * (S + gp) + 20, oy = Math.floor(i / cols) * (S + 110) + 30, g = el('g', { 'data-k': 'fm:' + i }, sv), b0 = .2 + i * .6, cx = ox + S / 2;
      const line = (d, dash, b) => { const pa = el('path', { d, fill: 'none', stroke: '#2a2a2e', 'stroke-width': dash ? 1 : 1.8, 'stroke-dasharray': dash ? '4 4' : null, 'stroke-linecap': 'round' }, g); drawIn(pa, b, .5); };
      const face = (d, c, b) => { const pa = el('path', { d, fill: c, stroke: 'none' }, g); g.insertBefore(pa, g.firstChild); fadeIn(pa, b, .5); };
      const shadow = (d, b) => { const pa = el('path', { d, fill: SH, opacity: .35, stroke: 'none' }, g); g.insertBefore(pa, g.firstChild); fadeIn(pa, b, .5); };
      if (ty === 'cube') { const s = S * .62, dx = s * .42, dy = s * .3, x = cx - (s + dx) / 2, y = oy + dy + 10;
        const F = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], B = F.map(q => [q[0] + dx, q[1] - dy]), P = a => 'M' + a.map(q => q.map(v => v.toFixed(1)).join(',')).join('L') + 'Z';
        line(P(F), 0, b0); line(`M${F[0]}L${B[0]}L${B[1]}L${F[1]}M${B[1]}L${B[2]}L${F[2]}`, 0, b0 + .2); line(`M${B[0]}L${B[3]}L${B[2]}M${B[3]}L${F[3]}`, 1, b0 + .35);
        face(P(F), lt < 0 ? M : D, b0 + .9); face(P([F[0], B[0], B[1], F[1]]), L, b0 + .9); face(P([F[1], B[1], B[2], F[2]]), lt < 0 ? D : M, b0 + .9); shadow(P([F[2], B[2], [B[2][0] + 40 * -lt * -1, B[2][1] + 8], [F[2][0] + 40 * -lt * -1, F[2][1] + 6]]), b0 + 1.1); }
      else if (ty === 'cylinder') { const rw = S * .32, rh = rw * .35, top = oy + 18, bot = oy + S * .78, l = cx - rw, r = cx + rw;
        line(`M${l},${top} A${rw},${rh} 0 1 0 ${r},${top} A${rw},${rh} 0 1 0 ${l},${top}`, 0, b0); line(`M${l},${top} L${l},${bot} M${r},${top} L${r},${bot}`, 0, b0 + .2); line(`M${l},${bot} A${rw},${rh} 0 0 0 ${r},${bot}`, 0, b0 + .3); line(`M${l},${bot} A${rw},${rh} 0 0 1 ${r},${bot}`, 1, b0 + .35);
        const gid = 'fmg' + Math.random().toString(36).slice(2, 7), dfs = sv.querySelector('defs') || el('defs', {}, sv), lg = el('linearGradient', { id: gid, x1: lt < 0 ? 0 : 1, x2: lt < 0 ? 1 : 0, y1: 0, y2: 0 }, dfs); [[0, M], [.28, L], [.62, M], [.86, D], [1, '#8a8a94']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, lg));
        face(`M${l},${top} L${l},${bot} A${rw},${rh} 0 0 0 ${r},${bot} L${r},${top} Z`, `url(#${gid})`, b0 + .9); face(`M${l},${top} A${rw},${rh} 0 1 0 ${r},${top} A${rw},${rh} 0 1 0 ${l},${top}`, L, b0 + .9); shadow(`M${cx},${bot + rh} L${cx - lt * 70},${bot + 4} L${cx - lt * 60},${bot - rh} Z`, b0 + 1.1); }
      else if (ty === 'cone') { const rw = S * .34, rh = rw * .33, ap = [cx, oy + 8], bot = oy + S * .8, l = cx - rw, r = cx + rw;
        line(`M${ap}L${l},${bot} M${ap}L${r},${bot}`, 0, b0); line(`M${l},${bot} A${rw},${rh} 0 0 0 ${r},${bot}`, 0, b0 + .2); line(`M${l},${bot} A${rw},${rh} 0 0 1 ${r},${bot}`, 1, b0 + .3); line(`M${ap}L${cx},${bot}`, 1, b0 + .35);
        const gid = 'fmg' + Math.random().toString(36).slice(2, 7), dfs = sv.querySelector('defs') || el('defs', {}, sv), lg = el('linearGradient', { id: gid, x1: lt < 0 ? 0 : 1, x2: lt < 0 ? 1 : 0, y1: 0, y2: 0 }, dfs); [[0, M], [.3, L], [.65, M], [1, D]].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, lg));
        face(`M${ap}L${l},${bot} A${rw},${rh} 0 0 0 ${r},${bot} Z`, `url(#${gid})`, b0 + .9); shadow(`M${l + 8},${bot + 4} L${cx - lt * 90},${bot - 4} L${r - 8},${bot + 6} Z`, b0 + 1.1); }
      else { const R0 = S * .36, cy = oy + S * .45; line(`M${cx - R0},${cy} A${R0},${R0} 0 1 0 ${cx + R0},${cy} A${R0},${R0} 0 1 0 ${cx - R0},${cy}`, 0, b0); line(`M${cx - R0},${cy} A${R0},${R0 * .3} 0 0 0 ${cx + R0},${cy}`, 1, b0 + .2); line(`M${cx},${cy - R0} A${R0 * .3},${R0} 0 0 0 ${cx},${cy + R0}`, 1, b0 + .3);
        const gid = 'fmr' + Math.random().toString(36).slice(2, 7), dfs = sv.querySelector('defs') || el('defs', {}, sv), rg = el('radialGradient', { id: gid, cx: lt < 0 ? .35 : .65, cy: .32, r: .75 }, dfs); [[0, '#fff'], [.3, L], [.62, M], [.82, D], [1, '#8a8a94']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, rg));
        face(`M${cx - R0},${cy} A${R0},${R0} 0 1 0 ${cx + R0},${cy} A${R0},${R0} 0 1 0 ${cx - R0},${cy}`, `url(#${gid})`, b0 + .9); shadow(`M${cx - R0 * .7},${cy + R0 * .95} a${R0 * 1.1},${R0 * .22} 0 1 0 ${R0 * 2},0 a${R0 * 1.1},${R0 * .22} 0 1 0 ${-R0 * 2},0`, b0 + 1.1); }
      txt(g, nm[ty] || ty, cx, oy + S + 30, { size: 16, weight: 800 }); });
    const rows = Math.ceil(types.length / cols), yb = rows * (S + 110) + 10, W = cols * (S + gp) + 20;
    const st = el('g', { 'data-k': 'fm:st' }, sv); const per = Math.max(1, Math.floor((W - 20) / 230)); [['① 結構線', '#2a2a2e'], ['② 看不見的邊（虛線）', '#2a2a2e'], ['③ 亮面', L], ['④ 灰面', M], ['⑤ 暗面＋投影', D]].forEach(([t, c], i) => { const x = 20 + (i % per) * 230, y = yb + Math.floor(i / per) * 28; el('rect', { x, y: y - 13, width: 16, height: 16, rx: 4, fill: c, stroke: '#8a8a96', 'stroke-width': 1 }, st); txt(st, t, x + 26, y, { size: 16.5, weight: 700, anchor: 'start' }); }); fadeIn(st, 1);
    const yn = noteAt(sv, p.note || `光從${lt < 0 ? '左' : '右'}上來：先用直線抓出形體與透視，再分三大面（亮、灰、暗），最後加投影把形體「放」在桌面上`, 20, yb + Math.ceil(5 / per) * 28 + 4, W - 20, 'fm:n');
    paper(sv, Math.max(W, small ? 360 : 0), yn + 6, 0, 0); return fin(sv, Math.max(W, small ? 360 : 0), yn + 6, 0, 0); };


  /* ======== 電路求解：跟 circuit 面板同一份 SPICE 網表，引擎用節點分析（MNA）算出每個節點電壓、每個元件的電流與功率 ======== */
  const siv = s => { const m = String(s == null ? '' : s).trim().replace(/[ΩVAWF]|ohm/gi, '').match(/^([-+]?[\d.]+(?:e[-+]?\d+)?)\s*(meg|[kKmMuμnpG])?/); if (!m) return NaN; const k = { meg: 1e6, M: 1e6, G: 1e9, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, μ: 1e-6, n: 1e-9, p: 1e-12 }[m[2]] || 1; return +m[1] * k; };
  const mna = lines => { const els = [], nodes = new Set(), warn = [];
    lines.forEach(l => { const t = String(l).trim().split(/\s+/); if (t.length < 3 || /^[*#]/.test(t[0])) return; const nm = t[0], ty = nm[0].toUpperCase(), a = t[1], b = t[2], vs = t.slice(3).join(' ');
      let kind = null, val = siv(vs);
      if (ty === 'R' || ty === 'X') { kind = 'R'; if (!(val > 0)) { val = ty === 'X' ? 10 : NaN; } } else if (ty === 'V' || ty === 'B') kind = 'V'; else if (ty === 'I') kind = 'I'; else if (ty === 'L' || ty === 'A') { kind = 'V'; val = 0; } else if (ty === 'C' || ty === 'M') kind = 'open'; else if (ty === 'S') { kind = /open|斷|off/i.test(vs) ? 'open' : 'V'; val = 0; } else { warn.push(nm); return; }
      if (kind === 'R' && !(val > 0)) { warn.push(nm); return; } if (kind !== 'open' && !isFinite(val)) { warn.push(nm); return; }
      els.push({ nm, ty, kind, a, b, val }); [a, b].forEach(n => { if (n !== '0' && !/^gnd$/i.test(n)) nodes.add(n); }); });
    const N = [...nodes], idx = n => (n === '0' || /^gnd$/i.test(n)) ? -1 : N.indexOf(n), vsrc = els.filter(e => e.kind === 'V'), sz = N.length + vsrc.length;
    const A = Array.from({ length: sz }, () => Array(sz).fill(0)), z = Array(sz).fill(0);
    els.forEach(e => { const i = idx(e.a), j = idx(e.b); if (e.kind === 'R') { const g = 1 / e.val; if (i >= 0) A[i][i] += g; if (j >= 0) A[j][j] += g; if (i >= 0 && j >= 0) { A[i][j] -= g; A[j][i] -= g; } }
      else if (e.kind === 'I') { if (i >= 0) z[i] -= e.val; if (j >= 0) z[j] += e.val; }
      else if (e.kind === 'V') { const k = N.length + vsrc.indexOf(e); if (i >= 0) { A[i][k] += 1; A[k][i] += 1; } if (j >= 0) { A[j][k] -= 1; A[k][j] -= 1; } z[k] = e.val; } });
    for (let c = 0; c < sz; c++) { let pr = c; for (let r = c + 1; r < sz; r++) if (Math.abs(A[r][c]) > Math.abs(A[pr][c])) pr = r; if (Math.abs(A[pr][c]) < 1e-14) return { err: '電路有浮接或短路迴路（矩陣奇異），檢查網表', N, els }; [A[c], A[pr]] = [A[pr], A[c]]; [z[c], z[pr]] = [z[pr], z[c]];
      for (let r = 0; r < sz; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) { for (let k = c; k < sz; k++) A[r][k] -= f * A[c][k]; z[r] -= f * z[c]; } } }
    const x = z.map((v, i) => v / A[i][i]), V = n => { const i = idx(n); return i < 0 ? 0 : x[i]; };
    els.forEach(e => { e.v = V(e.a) - V(e.b); if (e.kind === 'R') e.i = e.v / e.val; else if (e.kind === 'V') e.i = -x[N.length + vsrc.indexOf(e)]; else if (e.kind === 'I') e.i = e.val; else e.i = 0; e.p = e.kind === 'R' || e.kind === 'I' ? e.v * e.i : e.kind === 'open' ? 0 : -e.v * e.i; });  /* 吸收功率：電流 a→b 流過元件時 = V_ab·I */
    return { N, V, els, warn }; };
  window.__MNA = mna;
  R.dcsolve = async p => {
    const sv = el('svg', {}), small = ph(), lines = Array.isArray(p.netlist) ? p.netlist : String(p.netlist || p.net || p.circuit || 'V1 1 0 12\nR1 1 2 4k\nR2 2 0 12k').split(/\n|;/), S = mna(lines);
    if (S.err) { T(sv, S.err, 20, 40, { size: 16, weight: 800, fill: RED, anchor: 'start', k: 'dc:e' }); return fin(sv, 500, 60, 0, 0); }
    const nodes = ['0'].concat(S.N), vs = nodes.map(S.V), vmax = Math.max(0, ...vs), vmin = Math.min(0, ...vs), gx = 70, gy = 30, gh = 260, gw = small ? 110 : 150, Y = v => gy + gh - (v - vmin) / ((vmax - vmin) || 1) * gh;
    const ax = el('g', { 'data-k': 'dc:ax' }, sv); el('line', { x1: gx, x2: gx, y1: gy - 6, y2: gy + gh + 6, stroke: SUB, 'stroke-width': 1.6 }, ax); txt(ax, '電位（V）', gx, gy - 14, { size: 13, fill: SUB, weight: 700 }); niceTicks(vmin, vmax, 4).forEach(v => { el('line', { x1: gx - 5, x2: gx, y1: Y(v), y2: Y(v), stroke: SUB }, ax); txt(ax, f2(v), gx - 8, Y(v) + 4, { size: 12, fill: SUB, anchor: 'end' }); });
    const used = []; nodes.forEach((n, i) => { const v = vs[i], g = el('g', { 'data-k': 'dc:n' + n }, sv), y = Y(v); let ly = y; while (used.some(u => Math.abs(u - ly) < 18)) ly += 18; used.push(ly);
      const ln = el('line', { x1: gx, x2: gx + gw, y1: y, y2: y, stroke: n === '0' ? GRY : PAL[i % PAL.length], 'stroke-width': 3 }, g); el('animate', { attributeName: 'y1', from: Y(0), to: y, dur: '.8s', begin: (.3 + i * .12) + 's', fill: 'freeze' }, ln); el('animate', { attributeName: 'y2', from: Y(0), to: y, dur: '.8s', begin: (.3 + i * .12) + 's', fill: 'freeze' }, ln);
      txt(g, `${n === '0' ? '接地 0' : '節點 ' + n} = ${f2(v)} V`, gx + gw + 8, ly + 5, { size: 14, weight: 800, fill: n === '0' ? SUB : PAL[i % PAL.length], anchor: 'start' }); fadeIn(g, .3 + i * .12); });
    const tx = small ? 20 : gx + gw + 170, ty = small ? gy + gh + 50 : gy, cw = small ? [54, 82, 122, 90] : [70, 100, 140, 110], hd = ['元件', '電壓', '電流', '功率'];
    const tb = el('g', { 'data-k': 'dc:t' }, sv); let xx = tx; hd.forEach((h, i) => { txt(tb, h, xx, ty + 6, { size: 13, weight: 800, fill: SUB, anchor: 'start' }); xx += cw[i]; }); fadeIn(tb, .8);
    const fmtI = i => Math.abs(i) < 1 ? f2(i * 1000) + ' mA' : f2(i) + ' A', fmtP = w => Math.abs(w) < 1 ? f2(w * 1000) + ' mW' : f2(w) + ' W';
    const show = S.els.slice(0, 12); show.forEach((e, r) => { const g = el('g', { 'data-k': 'dc:r' + r }, sv), y = ty + 32 + r * 26; let x = tx; const sup = e.kind === 'V' || e.kind === 'I', cells = [e.nm, f2(e.v) + ' V', e.kind === 'open' ? '—' : fmtI(Math.abs(e.i)) + (e.kind === 'R' ? (e.i >= 0 ? ` ${e.a}→${e.b}` : ` ${e.b}→${e.a}`) : ''), e.kind === 'open' ? '—' : (e.p < -1e-12 ? '供給 ' : '吸收 ') + fmtP(Math.abs(e.p))];
      cells.forEach((c, i) => { txt(g, c, x, y, { size: 13, weight: i ? 600 : 800, fill: i === 3 && e.p < -1e-12 ? GRN : i === 0 && sup ? ORG : INK, anchor: 'start' }); x += cw[i]; }); fadeIn(g, 1 + r * .12); });
    const tot = S.els.reduce((s, e) => s + e.p, 0), yb = ty + 40 + show.length * 26;
    T(sv, `功率檢查：供給 = 吸收（總和 ${f2(Math.abs(tot) < 1e-9 ? 0 : tot)} W）${S.warn.length ? '　未計入：' + S.warn.join('、') : ''}`, tx, yb, { size: 13, weight: 700, fill: Math.abs(tot) < 1e-6 ? GRN : RED, anchor: 'start', k: 'dc:pw', begin: 1.6 });
    const yy = noteAt(sv, p.note || '節點電壓法：選接地當 0 V，對每個節點寫 KCL（流進 = 流出）；電流由高電位流向低電位', tx, yb + 26, small ? 330 : 400, 'dc:nt');
    return fin(sv, small ? 380 : tx + 420, Math.max(gy + gh + 40, yy + 6), 0, 0); };


  /* ======== 語文第二批：英文句構（clause）與國文修辭（rhetoric），共用「分塊＋底下標角色」的排版 ======== */
  const chunkRow = (sv, parts, x0, y0, maxW, colOf, labOf, k, FS) => { FS = FS || 26; let x = x0, y = y0; const pos = [];
    parts.forEach((pt, i) => { const tw = Math.max(G.W ? G.W(pt.t, FS) : String(pt.t).length * FS * .55, labOf(pt) ? String(labOf(pt)).length * 13 + 10 : 0) + 12; if (x + tw > x0 + maxW && x > x0) { x = x0; y += FS + 64; }
      const c = colOf(pt), g = el('g', { 'data-k': k + i }, sv); txt(g, pt.t, x + tw / 2, y, { size: FS, weight: 700, fill: c }); el('path', { d: `M${x + 3},${y + 8} v6 h${tw - 6} v-6`, fill: 'none', stroke: c, 'stroke-width': 2.2 }, g); if (labOf(pt)) txt(g, labOf(pt), x + tw / 2, y + 32, { size: 13, weight: 800, fill: c }); fadeIn(g, .2 + i * .22);
      pos.push({ x, y, w: tw }); x += tw + 8; }); return { pos, yEnd: y + 40 }; };

  const ROLE = { S: ['主詞 S', BLUE], V: ['動詞 V', RED], O: ['受詞 O', ORG], IO: ['間接受詞', ORG], DO: ['直接受詞', ORG], C: ['補語 C', GRN], OC: ['受詞補語', GRN], M: ['修飾語', GRY], rel: ['關係子句', PUR], adv: ['副詞子句', TEAL], noun: ['名詞子句', GOLD], conj: ['連接詞', GRY], prep: ['介系詞片語', GRY] };
  R.clause = async p => {
    const sv = el('svg', {}), small = ph(), parts = arr(p.parts || p.chunks || []).map(q => typeof q === 'string' ? { t: q } : { ...q, t: String(q.t || q.text || ''), r: String(q.r || q.role || '') }).filter(q => q.t);
    const maxW = small ? 330 : 720, { pos, yEnd } = chunkRow(sv, parts, 10, 50, maxW, q => (ROLE[q.r] || [0, INK])[1], q => (ROLE[q.r] || [q.r])[0], 'cl:', small ? 22 : 26);
    parts.forEach((q, i) => { if (q.to == null || !pos[+q.to]) return; const a = pos[i], b = pos[+q.to], x1 = a.x + 14, x2 = b.x + b.w / 2; /* 先行詞在上一行：從子句頂端往上連到先行詞標籤下方，不穿過字 */
      if (b.y < a.y) { const yb = b.y + 44, pa = el('path', { d: `M${x1},${a.y - 26} C${x1},${yb + 18} ${x2},${yb + 22} ${x2},${yb}`, fill: 'none', stroke: PUR, 'stroke-width': 2, 'data-k': 'cl:ar' + i }, sv); drawIn(pa, 1 + i * .2, .6); arrowHead(sv, x2, yb + 14, x2, yb, PUR, 9); return; }
      const yt = Math.min(a.y, b.y) - 34, pa = el('path', { d: `M${x1},${a.y - 24} C${x1},${yt - 20} ${x2},${yt - 20} ${x2},${b.y - 26}`, fill: 'none', stroke: PUR, 'stroke-width': 2, 'data-k': 'cl:ar' + i }, sv); drawIn(pa, 1 + i * .2, .6); arrowHead(sv, x2 + .1, b.y - 40, x2, b.y - 26, PUR, 9); });
    const core = parts.filter(q => /^(S|V|O|IO|DO|C|OC)$/.test(q.r)).map(q => q.r === 'IO' || q.r === 'DO' ? 'O' : q.r === 'OC' ? 'C' : q.r), sig = core.join('');
    const PAT = { SV: ['S + V', '第一句型（完全不及物）'], SVC: ['S + V + C', '第二句型（不完全不及物：連綴動詞）'], SVO: ['S + V + O', '第三句型（完全及物）'], SVOO: ['S + V + O + O', '第四句型（授與動詞：間接＋直接受詞）'], SVOC: ['S + V + O + C', '第五句型（不完全及物：受詞補語）'] }[sig];
    const rows = []; if (PAT) rows.push(['句型', `${PAT[0]}　${PAT[1]}`, INK, BLUE]); if (parts.some(q => q.r === 'rel')) rows.push(['關係子句', '紫色箭頭指向它修飾的先行詞', INK, PUR]); if (p.tr) rows.push(['翻譯', String(p.tr), INK, GRN]);
    let yy = rowsAt(sv, rows, 10, yEnd + 34, { k: 'cl:r', gap: 30, size: 15, begin: 1.2, kx: 90, stack: small });
    if (p.note) yy = noteAt(sv, p.note, 10, yy + 4, maxW, 'cl:n');
    return fin(sv, maxW + 20, yy + 6, 0, 0); };

  const RH = { 譬喻: '用相似的東西來比方說明（喻體＋喻詞＋喻依）', 轉化: '把甲事物的特性轉給乙：擬人、擬物、形象化', 誇飾: '故意誇大或縮小事實，加強印象', 映襯: '把兩種相反的觀念或事物並列，互相對照', 排比: '三個以上結構相似、語氣一致的句子連著用', 對偶: '字數相等、句法相同、平仄相對的兩句', 層遞: '依大小、輕重、先後一層一層推進', 設問: '心中有答案卻故意提問（提問＋回答）', 激問: '答案在問題的反面，用問句加強語氣', 頂真: '前一句的結尾當下一句的開頭', 類疊: '同一個字詞或語句重複使用', 借代: '不直說本名，借相關的東西來代替' };
  const RR = { 喻體: BLUE, 喻詞: RED, 喻依: GRN, 本體: BLUE, 轉化: PUR, 誇飾: ORG, 正: BLUE, 反: RED, 問: PUR, 答: GRN, 重複: ORG, 借: ORG, 代: TEAL };
  R.rhetoric = async p => {
    const sv = el('svg', {}), small = ph(), ty = String(p.type || '譬喻'), parts = arr(p.parts || []).map(q => typeof q === 'string' ? { t: q } : { ...q, t: String(q.t || ''), r: String(q.r || q.role || '') }).filter(q => q.t), lines = arr(p.lines || []).map(String);
    const maxW = small ? 330 : 720; let y = 30;
    T(sv, `${ty}`, 10, y, { size: 22, weight: 800, fill: ACC, anchor: 'start', k: 'rh:t' }); T(sv, RH[ty] || '', 10 + ty.length * 23 + 14, y, { size: 14, fill: SUB, anchor: 'start', k: 'rh:d' }); y += 56;
    if (parts.length) { const r = chunkRow(sv, parts, 10, y, maxW, q => RR[q.r] || INK, q => q.r || '', 'rh:', small ? 22 : 28); y = r.yEnd + 6; }
    if (lines.length) { lines.slice(0, 6).forEach((l, i) => { const g = el('g', { 'data-k': 'rh:l' + i }, sv); txt(g, l, 24, y + i * 40, { size: small ? 20 : 24, weight: 700, anchor: 'start' }); el('rect', { x: 10, y: y + i * 40 - 22, width: 5, height: 28, fill: PAL[i % PAL.length], rx: 2 }, g); fadeIn(g, .3 + i * .35); }); y += lines.length * 40 + 6; }
    const rows = [];
    if (ty === '譬喻' && parts.length) { const has = r => parts.some(q => q.r === r), w = (parts.find(q => q.r === '喻詞') || {}).t || '';
      const sub = !has('喻體') && has('喻依') ? ['借喻', '只剩喻依（喻體、喻詞都省略）'] : !has('喻詞') ? ['略喻', '省略喻詞'] : /是|為|成|變成|當作/.test(w) ? ['暗喻（隱喻）', '喻詞是「是、為、成」這類'] : ['明喻', '喻詞是「像、如、似、彷彿」這類'];
      rows.push(['判斷', `${sub[0]}：${sub[1]}`, INK, GRN]); }
    if (p.explain) rows.push(['說明', String(p.explain), INK, INK]);
    let yy = rowsAt(sv, rows, 10, y + 10, { k: 'rh:r', gap: 30, size: 15, begin: 1.2, kx: 60, stack: small });
    if (p.note) yy = noteAt(sv, p.note, 10, yy + 4, maxW, 'rh:n');
    return fin(sv, maxW + 20, yy + 6, 0, 0); };


  /* ======== 第五批：羅斯表、IEEE 754、二補數、均值定理、Gram-Schmidt ======== */
  /* ---------- routh：羅斯–赫維茲表（一列一列算出來；第一欄變號次數＝右半平面極點數；0 用 ε 代、整列 0 用輔助多項式微分） ---------- */
  R.routh = async p => {
    const sv = el('svg', {}), small = ph(); let cf = Array.isArray(p.coef) ? p.coef.map(num) : null, src = String(p.poly || p.eq || p.char || '');
    if (!cf && p.G) { const g = getTF({ tf: p.G }), K = num(p.K != null ? p.K : 1); cf = P.add(g.d, P.scale(g.n, K)); src = `1 + ${K}·G(s) = 0`; }
    if (!cf) { const t = parseTF(src.replace(/=\s*0$/, '') || 's^3+2s^2+3s+4'); cf = P.trim(t.n); }
    cf = P.trim(cf); const n = cf.length - 1, cols = Math.ceil((n + 1) / 2), eps = 1e-6, T0 = [], notes = [];
    T0.push(cf.filter((_, i) => i % 2 === 0)); T0.push(cf.filter((_, i) => i % 2 === 1)); T0.forEach(r => { while (r.length < cols) r.push(0); });
    for (let i = 2; i <= n; i++) { const a = T0[i - 2], b = T0[i - 1].slice(); if (b.every(v => Math.abs(v) < 1e-12)) { const pw = n - i + 1; const aux = a.map((v, j) => v * (pw - 2 * j)); T0[i - 1] = aux.map(v => v); notes.push(`s${sup(n - i + 1)} 整列為 0 → 用上一列的輔助多項式微分`); }
      const bb = T0[i - 1]; if (Math.abs(bb[0]) < 1e-12) { bb[0] = eps; notes.push(`s${sup(n - i + 1)} 列第一個是 0 → 用 ε 代替`); }
      const row = []; for (let j = 0; j < cols; j++) { const x = (bb[0] * (a[j + 1] || 0) - a[0] * (bb[j + 1] || 0)) / bb[0]; row.push(Math.abs(x) < 1e-12 ? 0 : x); } T0.push(row); }
    const first = T0.slice(0, n + 1).map(r => r[0]); let ch = 0; for (let i = 1; i < first.length; i++) if (Math.sign(first[i]) !== Math.sign(first[i - 1]) && first[i] !== 0 && first[i - 1] !== 0) ch++;
    const cw = small ? 70 : 90, rh = 34, x0 = 70, y0 = 60, fmt = v => Math.abs(v - eps) < 1e-9 ? 'ε' : f2(v);
    T(sv, `特性方程式：${P.str(cf)} = 0`, 10, 26, { size: 16, weight: 800, anchor: 'start', k: 'ro:eq' });
    const fc = el('rect', { x: x0 - 6, y: y0 - 2, width: cw, height: rh * (n + 1) + 4, rx: 8, fill: soft(ORG, .15), stroke: ORG, 'stroke-width': 1.6, 'data-k': 'ro:fc' }, sv); fadeIn(fc, .9 + n * .3);
    T0.slice(0, n + 1).forEach((r, i) => { const g = el('g', { 'data-k': 'ro:r' + i }, sv), y = y0 + i * rh + 22; txt(g, `s${sup(n - i)}`, x0 - 18, y, { size: 15, weight: 800, fill: PUR, anchor: 'end' }); r.slice(0, cols).forEach((v, j) => txt(g, fmt(v), x0 + j * cw + cw / 2 - 6, y, { size: 15, weight: j ? 600 : 800, fill: j ? INK : v < 0 ? RED : BLUE })); fadeIn(g, .2 + i * .3); });
    el('line', { x1: x0 - 30, x2: x0 + cols * cw, y1: y0 + rh * 2 - 2, y2: y0 + rh * 2 - 2, stroke: '#d8d8de', 'stroke-width': 1 }, sv);
    const rts = P.roots(cf), rhp = rts.filter(z => z[0] > 1e-7).length, jw = rts.filter(z => Math.abs(z[0]) <= 1e-7).length;
    const rx = small ? 10 : x0 + cols * cw + 40, ry = small ? y0 + rh * (n + 1) + 40 : y0 + 10;
    const rows = [['第一欄變號次數', `${ch} 次 → 右半平面有 ${ch} 個極點`, INK, ch ? RED : GRN], ['結論', ch ? '不穩定' : jw ? '臨界穩定（虛軸上有極點）' : '穩定（第一欄同號）', INK, ch ? RED : jw ? GOLD : GRN], ['驗算（直接解根）', `右半平面 ${rhp} 個、虛軸上 ${jw} 個`, SUB, SUB]].concat(notes.slice(0, 2).map(t => ['特殊情況', t, INK, PUR]));
    let yy = rowsAt(sv, rows, rx, ry, { k: 'ro:x', gap: 28, size: 15, begin: 1.2 + n * .3, stack: true });
    yy = noteAt(sv, p.note || '每個新格子 = −(上兩列交叉相乘的行列式) ÷ 上一列第一個；只要看第一欄的正負號', rx, yy + 4, small ? 330 : 300, 'ro:n');
    return fin(sv, small ? 380 : rx + 320, Math.max(y0 + rh * (n + 1) + 30, yy + 6), 0, 0); };

  /* ---------- ieee754：浮點數格式（單精度 32 位／雙精度 64 位）：符號、指數（加 bias）、尾數一格一格亮起來，換算步驟由引擎算 ---------- */
  R.ieee754 = async p => {
    const sv = el('svg', {}), small = ph(), dbl = /64|double|雙/.test(String(p.bits || p.type || '')), v = num(p.value != null ? p.value : p.v != null ? p.v : -6.25);
    const eb = dbl ? 11 : 8, mb = dbl ? 52 : 23, bias = dbl ? 1023 : 127, buf = new DataView(new ArrayBuffer(8)); let bits = '';
    if (dbl) { buf.setFloat64(0, v); for (let i = 0; i < 8; i++) bits += buf.getUint8(i).toString(2).padStart(8, '0'); } else { buf.setFloat32(0, v); for (let i = 0; i < 4; i++) bits += buf.getUint8(i).toString(2).padStart(8, '0'); }
    const sgn = bits[0], ex = bits.slice(1, 1 + eb), man = bits.slice(1 + eb), E = parseInt(ex, 2), e = E - bias, frac = man.replace(/0+$/, ''), hex = parseInt(bits.slice(0, 32), 2).toString(16).toUpperCase().padStart(8, '0') + (dbl ? parseInt(bits.slice(32), 2).toString(16).toUpperCase().padStart(8, '0') : '');
    const showN = dbl ? 1 + eb + 20 : 32, bw = small ? (dbl ? 9.6 : 10) : (dbl ? 17 : 21), x0 = 10, y0 = 60;
    for (let i = 0; i < showN; i++) { const c = i === 0 ? RED : i <= eb ? BLUE : GRN, g = el('g', { 'data-k': 'fp:' + i }, sv), x = x0 + i * bw + (i > 0 ? 6 : 0) + (i > eb ? 6 : 0); el('rect', { x, y: y0, width: bw - 2, height: 30, rx: 3, fill: soft(c, bits[i] === '1' ? .7 : .15), stroke: c, 'stroke-width': 1 }, g); txt(g, bits[i], x + bw / 2 - 1, y0 + 21, { size: small ? 11 : 15, weight: 800, fill: INK }); fadeIn(g, .2 + (i === 0 ? 0 : i <= eb ? .6 : 1.2) + i * .01); }
    if (dbl) txt(sv, '…', x0 + showN * bw + 20, y0 + 21, { size: 16, weight: 800 });
    const lab = (s, x, c, k) => T(sv, s, x, y0 - 10, { size: 13, weight: 800, fill: c, anchor: 'start', k }); lab('符號', x0, RED, 'fp:ls'); lab(`指數 ${eb} 位`, x0 + Math.max(bw + 6, 36), BLUE, 'fp:le'); lab(`尾數 ${mb} 位`, x0 + (1 + eb) * bw + 12, GRN, 'fp:lm');
    const rows = !isFinite(v) || isNaN(v) ? [['特殊值', isNaN(v) ? 'NaN：指數全 1、尾數不為 0' : '∞：指數全 1、尾數全 0', INK, RED]] : v === 0 ? [['零', '指數、尾數全 0（符號位決定 +0／−0）', INK, BLUE]] : E === 0 ? [['非正規數', `指數全 0：值 = 0.尾數 × 2${sup(1 - bias)}`, INK, PUR]] :
      [['① 正負', `${v < 0 ? '負數 → 符號位 1' : '正數 → 符號位 0'}`, INK, RED], ['② 二進位科學記號', `|${f2(Math.abs(v))}| = 1.${frac || '0'}₂ × 2${sup(e)}`, INK, INK], ['③ 指數加偏移', `${e} + ${bias} = ${E} = ${ex}₂`, INK, BLUE], ['④ 尾數', `小數點後的 ${frac || '0'}，後面補 0 到 ${mb} 位`, INK, GRN], ['十六進位', `0x${hex}`, INK, PUR]];
    let yy = rowsAt(sv, rows, 10, y0 + 70, { k: 'fp:r', gap: 28, size: 15, begin: 1.6, kx: 150, stack: small });
    yy = noteAt(sv, p.note || `${dbl ? '雙' : '單'}精度：值 = (−1)^符號 × 1.尾數 × 2^(指數 − ${bias})；整數部分的 1 不存（隱藏位）`, 10, yy + 4, small ? 330 : 640, 'fp:n');
    return fin(sv, small ? 360 : Math.max(680, x0 + showN * bw + 40), yy + 6, 0, 0); };

  /* ---------- twos：二補數（取反再加一、加法進位與溢位判斷），每一步的位元列依序出現 ---------- */
  R.twos = async p => {
    const sv = el('svg', {}), small = ph(), nb = Math.max(4, Math.min(16, num(p.bits || 8))), a = Math.round(num(p.a != null ? p.a : p.value != null ? p.value : -5)), b = p.b != null ? Math.round(num(p.b)) : null, M = 1 << nb, lo = -(M >> 1), hi = (M >> 1) - 1;
    const enc = x => ((x % M) + M) % M, bs = x => enc(x).toString(2).padStart(nb, '0'), bw = small ? Math.min(28, 300 / nb) : 34, x0 = 150, rowsB = [];
    if (b == null) { const ab = Math.abs(a); rowsB.push([`+${ab}`, bs(ab), INK]); if (a < 0) { rowsB.push(['取反（0↔1）', bs(~ab), ORG]); rowsB.push(['再加 1', bs(a), GRN]); } }
    else { rowsB.push([`a = ${a}`, bs(a), BLUE]); rowsB.push([`b = ${b}`, bs(b), BLUE]); const s = enc(a) + enc(b), carry = s >= M ? 1 : 0, r = enc(s), rv = r >= (M >> 1) ? r - M : r; rowsB.push(['a + b', bs(r), (a + b > hi || a + b < lo) ? RED : GRN]); rowsB.res = { carry, rv, ovf: a + b > hi || a + b < lo }; }
    rowsB.forEach(([lb, bits, c], i) => { const y = 40 + i * 46, g = el('g', { 'data-k': 'tw:' + i }, sv); txt(g, lb, x0 - 14, y + 20, { size: 15, weight: 800, anchor: 'end', fill: c }); [...bits].forEach((ch, j) => { const x = x0 + j * bw; el('rect', { x, y, width: bw - 3, height: 30, rx: 4, fill: soft(c, ch === '1' ? .55 : .1), stroke: c, 'stroke-width': 1 }, g); txt(g, ch, x + bw / 2 - 1.5, y + 21, { size: small ? 13 : 16, weight: 800 }); }); fadeIn(g, .3 + i * .6); });
    if (b != null) el('line', { x1: x0 - 4, x2: x0 + nb * bw, y1: 40 + 2 * 46 - 8, y2: 40 + 2 * 46 - 8, stroke: INK, 'stroke-width': 2 }, sv);
    T(sv, '最高位＝符號位（1 代表負）', x0, 28, { size: 12, fill: SUB, anchor: 'start', k: 'tw:sb' });
    const rr = []; rr.push([`${nb} 位元範圍`, `${lo} ～ ${hi}`]); if (b == null) { if (a < lo || a > hi) rr.push(['超出範圍', `${a} 用 ${nb} 位元表示不了`, INK, RED]); else rr.push([`${a} 的二補數`, `${bs(a)}（十六進位 ${enc(a).toString(16).toUpperCase()}）`, INK, GRN]); }
    else { const R0 = rowsB.res; rr.push(['結果', `${R0.rv}${R0.carry ? '（最高位的進位直接丟掉）' : ''}`, INK, R0.ovf ? RED : GRN]); rr.push(['溢位？', R0.ovf ? `是：正確答案 ${a + b} 超出範圍（兩數同號、結果卻變號）` : '沒有', INK, R0.ovf ? RED : GRN]); }
    let yy = rowsAt(sv, rr, 20, 40 + rowsB.length * 46 + 30, { k: 'tw:r', gap: 28, size: 15, begin: .4 + rowsB.length * .6, kx: 130, stack: small });
    yy = noteAt(sv, p.note || '負數 = 正數取反再加 1；這樣減法可以直接用加法電路做', 20, yy + 4, small ? 330 : 560, 'tw:n');
    return fin(sv, small ? 360 : Math.max(600, x0 + nb * bw + 30), yy + 6, 0, 0); };

  /* ---------- mvt：均值定理（割線斜率；切點從 a 滑到 c，切線轉到和割線平行；所有 c 由引擎數值找出） ---------- */
  R.mvt = async p => {
    const sv = el('svg', {}), small = ph(), src = String(p.f || 'x^3-3x'), f = cmp(src, ['x']) || (x => x * x * x - 3 * x), [a, b] = ivl(p.a, p.b, -2, 2), df = x => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5, m = (f(b) - f(a)) / (b - a);
    const cs = []; const N = 600; let prev = df(a) - m; for (let i = 1; i <= N; i++) { const x = a + (b - a) * i / N, d = df(x) - m; if (Math.sign(d) !== Math.sign(prev) && i < N) { let lo = x - (b - a) / N, hi = x; for (let k = 0; k < 50; k++) { const md = (lo + hi) / 2; if (Math.sign(df(md) - m) === Math.sign(df(lo) - m)) lo = md; else hi = md; } cs.push((lo + hi) / 2); } prev = d; }
    const pad = (b - a) * .15, xa = a - pad, xb = b + pad, pts = Array.from({ length: 201 }, (_, i) => { const x = xa + (xb - xa) * i / 200; return [x, f(x)]; }).filter(q => isFinite(q[1])), ylo = Math.min(...pts.map(q => q[1])), yhi = Math.max(...pts.map(q => q[1])), yp = (yhi - ylo) * .12 || 1;
    const gx = 60, gy = 30, gw = small ? 270 : 400, gh = 260, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [xa, xb], yr: [ylo - yp, yhi + yp], k: 'mv', zero: true, xticks: niceTicks(xa, xb, 5), yticks: niceTicks(ylo - yp, yhi + yp, 4), xl: 'x', yl: 'f(x)' });
    const cv = el('path', { d: pathD(pts.map(q => [A.X(q[0]), A.Y(q[1])])), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'data-k': 'mv:f' }, sv); drawIn(cv, .2, .8);
    const sc = el('line', { x1: A.X(a), y1: A.Y(f(a)), x2: A.X(b), y2: A.Y(f(b)), stroke: ORG, 'stroke-width': 2.6, 'data-k': 'mv:s' }, sv); drawIn(sc, .9, .5); [[a, 'a'], [b, 'b']].forEach(([x, l], i) => { const d = el('circle', { cx: A.X(x), cy: A.Y(f(x)), r: 5.5, fill: ORG, 'data-k': 'mv:e' + i }, sv); fadeIn(d, .9); T(sv, l, A.X(x), A.Y(f(x)) + (f(x) > (ylo + yhi) / 2 ? -12 : 22), { size: 14, weight: 800, fill: ORG, k: 'mv:el' + i, begin: .9 }); });
    const L = (xb - xa) * .28, tl = x => { const s = df(x); return [A.X(x - L), A.Y(f(x) - s * L), A.X(x + L), A.Y(f(x) + s * L)]; };
    cs.slice(0, 3).forEach((c, i) => { const kt = Array.from({ length: 21 }, (_, j) => a + (c - a) * j / 20), ln = el('line', { x1: tl(a)[0], y1: tl(a)[1], x2: tl(a)[2], y2: tl(a)[3], stroke: GRN, 'stroke-width': 2.4, 'data-k': 'mv:t' + i }, sv), dt = el('circle', { cx: A.X(a), cy: A.Y(f(a)), r: 6, fill: GRN }, sv);
      ['x1', 'y1', 'x2', 'y2'].forEach((at, q) => el('animate', { attributeName: at, values: kt.map(x => tl(x)[q].toFixed(1)).join(';'), dur: '2s', begin: (1.6 + i * .5) + 's', fill: 'freeze' }, ln)); el('animate', { attributeName: 'cx', values: kt.map(x => A.X(x).toFixed(1)).join(';'), dur: '2s', begin: (1.6 + i * .5) + 's', fill: 'freeze' }, dt); el('animate', { attributeName: 'cy', values: kt.map(x => A.Y(f(x)).toFixed(1)).join(';'), dur: '2s', begin: (1.6 + i * .5) + 's', fill: 'freeze' }, dt);
      T(sv, `c${cs.length > 1 ? subs(i + 1) : ''}`, A.X(c), A.Y(f(c)) + 24, { size: 14, weight: 800, fill: GRN, k: 'mv:c' + i, begin: 3.6 + i * .5 }); });
    const rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 60 : gy + 10;
    let yy = rowsAt(sv, [[`f(x) = ${src}，[${f2(a)}, ${f2(b)}]`, null], ['割線斜率 (f(b) − f(a))/(b − a)', `= ${f2(m)}`, INK, ORG], ["找 c 使 f′(c) = 割線斜率", cs.length ? cs.map(c => 'c = ' + f2(c)).join('，') : '找不到（檢查是否連續可微）', INK, GRN]], rx, ry, { k: 'mv:r', gap: 28, size: 15, begin: 1.2, stack: true });
    yy = noteAt(sv, p.note || '連續又可微的曲線，中間一定有一點的切線和兩端的割線平行（瞬時變化率 = 平均變化率）', rx, yy + 4, small ? 330 : 320, 'mv:n');
    return fin(sv, small ? 380 : rx + 340, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- gramschmidt：格拉姆–施密特正交化（二維：v₂ 減掉在 u₁ 上的投影 → 垂直的 u₂，再正規化成 e₁、e₂），步驟依序出現 ---------- */
  R.gramschmidt = async p => {
    const sv = el('svg', {}), small = ph(), v1 = v2d(p.v1 || p.a, [3, 1]), v2 = v2d(p.v2 || p.b, [2, 2]), dot = (x, y) => x[0] * y[0] + x[1] * y[1], nrm = x => Math.hypot(x[0], x[1]);
    const u1 = v1, c = dot(v2, u1) / dot(u1, u1), pr = [u1[0] * c, u1[1] * c], u2 = [v2[0] - pr[0], v2[1] - pr[1]], e1 = u1.map(x => x / nrm(u1)), e2 = nrm(u2) > 1e-12 ? u2.map(x => x / nrm(u2)) : [0, 0];
    const m = Math.max(2, ...[v1, v2, pr, u2].flat().map(Math.abs)) + .8, Sz = small ? 300 : 340, sc = Sz / 2 / m, cx = Sz / 2, cy = Sz / 2, X = x => cx + x * sc, Y = y => cy - y * sc;
    const g = el('g', { 'data-k': 'gs2:g' }, sv); for (let i = -Math.floor(m); i <= Math.floor(m); i++) { el('line', { x1: X(i), x2: X(i), y1: 0, y2: Sz, stroke: i ? '#ececf1' : '#9a9aa3', 'stroke-width': i ? 1 : 1.6 }, g); el('line', { y1: Y(i), y2: Y(i), x1: 0, x2: Sz, stroke: i ? '#ececf1' : '#9a9aa3', 'stroke-width': i ? 1 : 1.6 }, g); }
    el('circle', { cx, cy, r: sc, fill: 'none', stroke: soft(PUR, .5), 'stroke-dasharray': '4 4' }, g);
    const vec = (a, b, c0, lab, begin, k, dash, side, tip) => { const gg = el('g', { 'data-k': 'gs2:' + k }, sv); el('line', { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), stroke: c0, 'stroke-width': 3.2, 'stroke-dasharray': dash ? '7 5' : null, 'stroke-linecap': 'round' }, gg); arrowHead(gg, X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), c0, 12); if (lab) { const t = tip ? 1 : .5, mx = X(a[0]) + (X(b[0]) - X(a[0])) * t, my = Y(a[1]) + (Y(b[1]) - Y(a[1])) * t, dx = -(Y(b[1]) - Y(a[1])), dy = X(b[0]) - X(a[0]), L = Math.hypot(dx, dy) || 1, sd = side || 1; txt(gg, lab, mx + dx / L * 16 * sd, my + dy / L * 16 * sd + 5, { size: 16, weight: 800, fill: c0 }); } fadeIn(gg, begin); return gg; };
    vec([0, 0], v1, BLUE, 'v₁ = u₁', .2, 'v1'); vec([0, 0], v2, ORG, 'v₂', .5, 'v2', 0, -1); vec([0, 0], pr, GRY, 'proj', 1.2, 'pr', 1, -1, 1); const ua = vec(pr, v2, GRN, 'u₂', 1.8, 'u2a', 1); ua.setAttribute('transform', 'translate(0,0)'); el('animateTransform', { attributeName: 'transform', type: 'translate', values: `0,0;${(-pr[0] * sc).toFixed(1)},${(pr[1] * sc).toFixed(1)}`, dur: '.8s', begin: '2.4s', fill: 'freeze' }, ua); /* u₂ 平移回原點，看得出和 u₁ 垂直 */
    vec([0, 0], e1, PUR, 'e₁', 3.3, 'e1', 0, -1, 1); if (nrm(u2) > 1e-12) vec([0, 0], e2, PUR, 'e₂', 3.5, 'e2', 0, -1, 1);
    const rx = small ? 20 : Sz + 50, ry = small ? Sz + 40 : 40, F = v => `(${f2(v[0])}, ${f2(v[1])})`;
    let yy = rowsAt(sv, [['u₁ = v₁', F(u1), INK, BLUE], ['投影 = (v₂·u₁ / u₁·u₁) u₁', `= (${f2(dot(v2, u1))}/${f2(dot(u1, u1))}) u₁ = ${F(pr)}`, INK, GRY], ['u₂ = v₂ − 投影', `= ${F(u2)}（u₁·u₂ = ${f2(Math.abs(dot(u1, u2)) < 1e-9 ? 0 : dot(u1, u2))}）`, INK, GRN], ['正規化 e = u/|u|', `e₁ = ${F(e1)}，e₂ = ${F(e2)}`, INK, PUR]], rx, ry, { k: 'gs2:r', gap: 28, size: 15, begin: 1, stack: true });
    yy = noteAt(sv, p.note || '把 v₂ 在 u₁ 方向的「影子」扣掉，剩下的就和 u₁ 垂直；再把長度縮成 1，得到標準正交基底', rx, yy + 4, small ? 330 : 340, 'gs2:n');
    return fin(sv, small ? 380 : rx + 360, Math.max(Sz + 10, yy + 6), 0, 0); };

  /* ======== 第六批：電路 Y-Δ、變壓器、功因修正、整流濾波、奈氏圖、二重積分 ======== */
  /* ---------- deltay：Y ↔ Δ 轉換（三個節點 a、b、c 位置固定，兩種接法並排；公式代數字由引擎算） ---------- */
  R.deltay = async p => {
    const sv = el('svg', {}), small = ph(), toY = !/^y/i.test(String(p.from || (p.Rab != null || p.R_ab != null ? 'D' : p.Ra != null ? 'Y' : 'D')));
    const g3 = (a, b, c, d) => [a, b, c].map((v, i) => num(v != null ? v : d[i]));
    let Ya, Yb, Yc, Dab, Dbc, Dca;
    if (toY) { [Dab, Dbc, Dca] = g3(p.Rab ?? p.R_ab ?? p.R1, p.Rbc ?? p.R_bc ?? p.R2, p.Rca ?? p.R_ca ?? p.R3, [30, 60, 90]); const S = Dab + Dbc + Dca; Ya = Dab * Dca / S; Yb = Dab * Dbc / S; Yc = Dbc * Dca / S; }
    else { [Ya, Yb, Yc] = g3(p.Ra ?? p.R1, p.Rb ?? p.R2, p.Rc ?? p.R3, [10, 20, 30]); const N = Ya * Yb + Yb * Yc + Yc * Ya; Dab = N / Yc; Dbc = N / Ya; Dca = N / Yb; }
    const fo = v => fR(v), node = (g, x, y, l, dx, dy) => { el('circle', { cx: x, cy: y, r: 5, fill: INK }, g); txt(g, l, x + dx, y + dy, { size: 16, weight: 800 }); };
    const tri = (ox, oy) => ({ a: [ox + 110, oy], b: [ox, oy + 180], c: [ox + 220, oy + 180] });
    const drawY = (ox, oy, k, begin, c) => { const g = el('g', { 'data-k': k }, sv), P0 = tri(ox, oy), n = [ox + 110, oy + 112];
      resZ(g, n[0], n[1], ...P0.a, c); resZ(g, n[0], n[1], ...P0.b, c); resZ(g, n[0], n[1], ...P0.c, c); el('circle', { cx: n[0], cy: n[1], r: 4, fill: INK }, g);
      txt(g, 'Ra ' + fo(Ya), n[0] + 12, oy + 58, { size: 13, weight: 800, fill: c, anchor: 'start' }); txt(g, 'Rb ' + fo(Yb), ox + 42, oy + 128, { size: 13, weight: 800, fill: c, anchor: 'end' }); txt(g, 'Rc ' + fo(Yc), ox + 178, oy + 128, { size: 13, weight: 800, fill: c, anchor: 'start' });
      node(g, ...P0.a, 'a', 0, -12); node(g, ...P0.b, 'b', -14, 6); node(g, ...P0.c, 'c', 14, 6); txt(g, 'Y（星形）', ox + 110, oy + 222, { size: 15, weight: 800, fill: SUB }); fadeIn(g, begin); };
    const drawD = (ox, oy, k, begin, c) => { const g = el('g', { 'data-k': k }, sv), P0 = tri(ox, oy);
      resZ(g, ...P0.a, ...P0.b, c); resZ(g, ...P0.b, ...P0.c, c); resZ(g, ...P0.c, ...P0.a, c);
      txt(g, 'Rab ' + fo(Dab), ox + 42, oy + 80, { size: 13, weight: 800, fill: c, anchor: 'end' }); txt(g, 'Rca ' + fo(Dca), ox + 178, oy + 80, { size: 13, weight: 800, fill: c, anchor: 'start' }); txt(g, 'Rbc ' + fo(Dbc), ox + 110, oy + 208, { size: 13, weight: 800, fill: c });
      node(g, ...P0.a, 'a', 0, -12); node(g, ...P0.b, 'b', -14, 6); node(g, ...P0.c, 'c', 14, 6); txt(g, 'Δ（三角形）', ox + 110, oy + 238, { size: 15, weight: 800, fill: SUB }); fadeIn(g, begin); };
    const x1 = 70, x2 = small ? 70 : 430, y1 = 30, y2 = small ? 300 : 30;
    if (toY) { drawD(x1, y1, 'dy:d', .1, INK); drawY(x2, y2, 'dy:y', 1.2, BLUE); } else { drawY(x1, y1, 'dy:y', .1, INK); drawD(x2, y2, 'dy:d', 1.2, BLUE); }
    if (!small) { const ar = arrow(sv, 320, 120, 400, 120, BLUE, 3, 'dy:ar'); fadeIn(ar, .9); T(sv, toY ? 'Δ → Y' : 'Y → Δ', 360, 104, { size: 14, weight: 800, fill: BLUE, k: 'dy:at', begin: .9 }); }
    const ry = (small ? y2 + 270 : 300);
    const rows = toY ? [['Δ→Y：Ra = Rab·Rca / ΣRΔ', `= ${f2(Dab)}×${f2(Dca)} / ${f2(Dab + Dbc + Dca)} = ${fo(Ya)}`], ['Rb = Rab·Rbc / ΣRΔ', `= ${fo(Yb)}`], ['Rc = Rbc·Rca / ΣRΔ', `= ${fo(Yc)}`]]
      : [['Y→Δ：Rab = (RaRb+RbRc+RcRa) / Rc', `= ${f2(Ya * Yb + Yb * Yc + Yc * Ya)} / ${f2(Yc)} = ${fo(Dab)}`], ['Rbc = Σ / Ra', `= ${fo(Dbc)}`], ['Rca = Σ / Rb', `= ${fo(Dca)}`]];
    let yy = rowsAt(sv, rows, 20, ry, { k: 'dy:r', kx: 320, gap: 30, size: 15, begin: 1.6, stack: small });
    yy = noteAt(sv, p.note || (toY ? '口訣：Y 的電阻＝夾著它的兩個 Δ 電阻相乘 ÷ 三個加總' : '口訣：Δ 的電阻＝Y 兩兩相乘加總 ÷ 對面那一個') + (Math.abs(Ya - Yb) + Math.abs(Yb - Yc) < 1e-9 ? '；三個都一樣時 RΔ = 3RY' : ''), 20, yy + 4, small ? 340 : 700, 'dy:n');
    return fin(sv, small ? 380 : 720, yy + 6, 0, 0); };

  /* ---------- transformer：理想變壓器（匝數比 → 電壓、電流、反射阻抗；線圈與鐵芯，能量方向動畫） ---------- */
  R.transformer = async p => {
    const sv = el('svg', {}), small = ph(), N1 = num(p.N1 || 1000), N2 = num(p.N2 || 100), V1 = num(p.V1 || p.V || 110), RL = p.RL != null ? num(p.RL) : 10, a = N1 / N2;
    const V2 = V1 / a, I2 = V2 / RL, I1 = I2 / a, Rin = RL * a * a;
    const g = el('g', { 'data-k': 'tf:s' }, sv), t = 40, b = 200, xs = 50, xc1 = 170, xc2 = 250, xl = 370;
    vsrc(g, xs, t, b, `${f2(V1)} V`); wire(g, [[xs, t], [xc1, t], [xc1, 70]]); wire(g, [[xs, b], [xc1, b], [xc1, 170]]);
    const coil = (x, dir, n) => { let d = `M${x},70`; const h = 100 / n; for (let i = 0; i < n; i++) d += ` a${h / 2},${h / 2} 0 0 ${dir > 0 ? 1 : 0} 0,${h}`; return el('path', { d, fill: 'none', stroke: ORG, 'stroke-width': 2.6 }, g); };
    coil(xc1, 1, Math.min(6, Math.max(3, Math.round(3 * Math.sqrt(a >= 1 ? a : 1))))); coil(xc2, -1, Math.min(6, Math.max(3, Math.round(3 * Math.sqrt(a <= 1 ? 1 / a : 1)))));
    [203, 217].forEach(x => el('line', { x1: x, x2: x, y1: 60, y2: 180, stroke: INK, 'stroke-width': 2.4 }, g));
    wire(g, [[xc2, 70], [xc2, t], [xl, t]]); wire(g, [[xc2, 170], [xc2, b], [xl, b]]); resZ(g, xl, t, xl, b, BLUE); txt(g, 'RL ' + fR(RL), xl + 12, (t + b) / 2 + 4, { size: 14, weight: 800, fill: BLUE, anchor: 'start' });
    txt(g, `N₁ = ${f2(N1)}`, xc1 - 12, 125, { size: 14, weight: 800, anchor: 'end', fill: ORG }); txt(g, `N₂ = ${f2(N2)}`, xc2 + 14, 125, { size: 14, weight: 800, anchor: 'start', fill: ORG });
    el('circle', { cx: xc1 + 10, cy: 74, r: 3.5, fill: INK }, g); el('circle', { cx: xc2 - 10, cy: 74, r: 3.5, fill: INK }, g); fadeIn(g, .1);
    const fl = el('path', { d: 'M210,62 L210,178', stroke: PUR, 'stroke-width': 0, fill: 'none', 'data-k': 'tf:fx' }, sv);
    const ring = el('rect', { x: 192, y: 52, width: 36, height: 136, rx: 8, fill: 'none', stroke: PUR, 'stroke-width': 2, 'stroke-dasharray': '6 6', 'data-k': 'tf:ph' }, sv); el('animate', { attributeName: 'stroke-dashoffset', from: 0, to: -24, dur: '1s', repeatCount: 'indefinite' }, ring); fadeIn(ring, .8); fl.remove();
    T(sv, '磁通 Φ 在鐵芯裡繞', 210, 228, { size: 13, weight: 700, fill: PUR, k: 'tf:pt', begin: .9 });
    const lab = el('g', { 'data-k': 'tf:v' }, sv); txt(lab, `V₂ = ${f2(V2)} V`, xl - 10, t - 12, { size: 15, weight: 800, fill: GRN }); txt(lab, `I₁ = ${f2(I1)} A`, 110, t - 12, { size: 14, weight: 800, fill: GRN }); txt(lab, `I₂ = ${f2(I2)} A`, 310, b + 24, { size: 14, weight: 800, fill: GRN }); fadeIn(lab, 1.4);
    const rx = small ? 20 : 470, ry = small ? 270 : 40, typ = a > 1 ? '降壓變壓器' : a < 1 ? '升壓變壓器' : '1:1 隔離變壓器';
    let yy = rowsAt(sv, [['匝數比 a = N₁/N₂', `= ${f2(a)}（${typ}）`], ['V₂ = V₁ / a', `= ${f2(V2)} V`], ['I₂ = V₂ / RL', `= ${f2(I2)} A`], ['I₁ = I₂ / a', `= ${f2(I1)} A（電壓降幾倍，電流就升幾倍）`], ['一次側看進去 R = a²·RL', `= ${fR(Rin)}`, INK, PUR], ['功率 V₁I₁ = V₂I₂', `= ${f2(V1 * I1)} W（理想：不耗能）`, INK, GRN]], rx, ry, { k: 'tf:r', kx: 200, gap: 30, size: 15, begin: 1.6, stack: true });
    yy = noteAt(sv, p.note || '阻抗匹配：想讓 RL 吃到最大功率，就選 a 讓 a²·RL 等於電源內阻（喇叭、天線常用）', rx, yy + 4, small ? 340 : 380, 'tf:n');
    return fin(sv, small ? 380 : rx + 400, Math.max(260, yy + 6), 0, 0); };

  /* ---------- powerfactor：功率三角形與功因修正（P 不變，並聯電容把 Q 降下來；算 Qc 與 C） ---------- */
  R.powerfactor = async p => {
    const sv = el('svg', {}), small = ph(), P = num(p.P || 10), pf1 = Math.min(.999, num(p.pf || p.pf1 || .7)), pf2 = Math.min(1, num(p.target || p.pf2 || .95)), V = num(p.V || 220), f = num(p.f || 60), un = p.unit || 'kW';
    const th1 = Math.acos(pf1), th2 = Math.acos(pf2), Q1 = P * Math.tan(th1), Q2 = P * Math.tan(th2), Qc = Q1 - Q2, S1 = P / pf1, S2 = P / pf2, kk = /^k/i.test(un) ? 1e3 : /^M/.test(un) ? 1e6 : 1, Cf = Qc * kk / (2 * Math.PI * f * V * V);
    const qu = un.replace(/W$/i, 'VAR'), su = un.replace(/W$/i, 'VA'), sc = Math.min((small ? 160 : 280) / P, 220 / Q1), ox = small ? 80 : 100, oy = 260, X = ox + P * sc;
    const g0 = el('g', { 'data-k': 'pf:o' }, sv); el('polygon', { points: `${ox},${oy} ${X},${oy} ${X},${oy - Q1 * sc}`, fill: soft(ORG, .85), stroke: 'none' }, g0);
    const lP = el('line', { x1: ox, y1: oy, x2: X, y2: oy, stroke: BLUE, 'stroke-width': 4, 'data-k': 'pf:P' }, sv); drawIn(lP, .1, .5);
    const lQ = el('line', { x1: X, y1: oy, x2: X, y2: oy - Q1 * sc, stroke: ORG, 'stroke-width': 4, 'data-k': 'pf:Q' }, sv); drawIn(lQ, .5, .4);
    const lS = el('line', { x1: ox, y1: oy, x2: X, y2: oy - Q1 * sc, stroke: RED, 'stroke-width': 4, 'data-k': 'pf:S' }, sv); drawIn(lS, .8, .4); fadeIn(g0, .8);
    T(sv, `P = ${f2(P)} ${un}（真正做功）`, (ox + X) / 2, oy + 24, { size: 14, weight: 800, fill: BLUE, k: 'pf:Pl', begin: .3 });
    T(sv, `Q = ${f2(Q1)} ${qu}`, X + 10, oy - Q1 * sc * .75, { size: 14, weight: 800, fill: ORG, anchor: 'start', k: 'pf:Ql', begin: .6 });
    T(sv, `S = ${f2(S1)} ${su}`, (ox + X) / 2 - 14, oy - Q1 * sc / 2 - 12, { size: 14, weight: 800, fill: RED, anchor: 'end', k: 'pf:Sl', begin: .9 });
    const arc = el('path', { d: `M${ox + 44},${oy} A44,44 0 0 0 ${ox + 44 * Math.cos(th1)},${oy - 44 * Math.sin(th1)}`, fill: 'none', stroke: INK, 'stroke-width': 1.6, 'data-k': 'pf:a' }, sv); fadeIn(arc, 1);
    T(sv, `θ₁ = ${f2(th1 * 180 / Math.PI, 1)}°`, ox - 8, oy - 8, { size: 13, weight: 800, k: 'pf:at', anchor: 'end', begin: 1 });
    const n = el('g', { 'data-k': 'pf:n' }, sv); el('line', { x1: ox, y1: oy, x2: X, y2: oy - Q2 * sc, stroke: GRN, 'stroke-width': 4 }, n); el('line', { x1: X + 3, y1: oy - Q1 * sc, x2: X + 3, y2: oy - Q2 * sc, stroke: PUR, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: .7 }, n);
    txt(n, `Qc = ${f2(Qc)} ${qu}`, X + 12, oy - (Q1 + Q2) * sc / 2 + 18, { size: 14, weight: 800, fill: PUR, anchor: 'start' }); txt(n, `S′ = ${f2(S2)} ${su}`, X + 12, Math.max(oy - Q2 * sc + 18, oy - (Q1 + Q2) * sc / 2 + 42), { size: 14, weight: 800, fill: GRN, anchor: 'start' }); fadeIn(n, 2);
    const rx = small ? 20 : X + 150, ry = small ? oy + 60 : 40;
    let yy = rowsAt(sv, [['原本 pf = cos θ₁', `= ${f2(pf1)} → Q₁ = P·tan θ₁ = ${f2(Q1)} ${qu}`], ['目標 pf = cos θ₂', `= ${f2(pf2)} → Q₂ = ${f2(Q2)} ${qu}`], ['電容要補 Qc = Q₁ − Q₂', `= ${f2(Qc)} ${qu}`, INK, PUR], ['C = Qc / (ωV²)', `= ${f2(Cf * 1e6)} μF（${f2(V)} V、${f2(f)} Hz）`, INK, PUR], ['電流變成', `原來的 ${f2(S2 / S1 * 100, 1)}%（S 從 ${f2(S1)} 降到 ${f2(S2)} ${su}）`, INK, GRN]], rx, ry, { k: 'pf:r', kx: 190, gap: 30, size: 15, begin: 2.2, stack: true });
    yy = noteAt(sv, p.note || '馬達是電感性（電流落後），電容的電流超前，剛好抵掉一部分 Q；P 完全不變，線路電流變小、損耗變少', rx, yy + 4, small ? 340 : 360, 'pf:no');
    return fin(sv, small ? 380 : rx + 380, Math.max(oy + 40, yy + 6), 0, 0); };

  /* ---------- rectifier：半波／全波（中心抽頭）／橋式整流＋電容濾波（引擎逐點模擬電容充放電、量漣波） ---------- */
  R.rectifier = async p => {
    const sv = el('svg', {}), small = ph(), ty = /半|half/i.test(p.type || '') ? 'half' : /橋|bridge/i.test(p.type || '') ? 'bridge' : /全|full|center/i.test(p.type || '') ? 'full' : 'bridge';
    const Vm = num(p.Vm || p.Vp || 17) > 0 ? num(p.Vm || p.Vp || 17) : 17, f = num(p.f || 60) > 0 ? num(p.f || 60) : 60, RL = num(p.RL || 1000), Cf = p.C != null ? num(p.C) : 470e-6, Vd = p.Vd != null ? num(p.Vd) : .7, nd = ty === 'bridge' ? 2 : 1, Vp = Math.max(0, Vm - nd * Vd), fr = ty === 'half' ? f : 2 * f;
    const cyc = 3, Tt = cyc / f, N = 900, dt = Tt / N, rect = t => { const s = Vm * Math.sin(2 * Math.PI * f * t), r = ty === 'half' ? Math.max(0, s) : Math.abs(s); return Math.max(0, r - nd * Vd); };
    const tauC = RL * Cf; let v = 0; const out = [], inp = []; for (let i = 0; i <= N; i++) { const t = i * dt, r = rect(t); v = Cf > 0 ? Math.max(r, v * Math.exp(-dt / tauC)) : r; out.push([t, v]); inp.push([t, Vm * Math.sin(2 * Math.PI * f * t)]); }
    const tail = out.slice(Math.floor(N / cyc)), vmax = Math.max(...tail.map(q => q[1])), vmin = Math.min(...tail.map(q => q[1])), Vr = vmax - vmin, Vdc = tail.reduce((s, q) => s + q[1], 0) / tail.length, VrA = Cf > 0 ? Vp / (fr * RL * Cf) : null;
    const gx = 60, gy = 30, gw = small ? 280 : 460, gh = 230, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, Tt * 1000], yr: [-Vm * 1.1, Vm * 1.25], k: 'rc', zero: true, xticks: niceTicks(0, Tt * 1000, 5), yticks: niceTicks(-Vm, Vm, 4), xl: 't（ms）', yl: 'V' });
    const ci = el('path', { d: pathD(inp.map(q => [A.X(q[0] * 1000), A.Y(q[1])])), fill: 'none', stroke: GRY, 'stroke-width': 2, 'stroke-dasharray': '5 4', 'data-k': 'rc:in' }, sv); drawIn(ci, .1, .8);
    const rr = el('path', { d: pathD(out.map((q, i) => [A.X(q[0] * 1000), A.Y(rect(q[0]))])), fill: 'none', stroke: soft(ORG, .45), 'stroke-width': 2, 'data-k': 'rc:rr' }, sv); drawIn(rr, .7, .8);
    const co = el('path', { d: pathD(out.map(q => [A.X(q[0] * 1000), A.Y(q[1])])), fill: 'none', stroke: BLUE, 'stroke-width': 3.2, 'data-k': 'rc:out' }, sv); drawIn(co, 1.4, 1.4);
    if (Cf > 0 && Vr > Vm * .01) { const xb = gx + gw - 18, br = el('g', { 'data-k': 'rc:vr' }, sv); el('path', { d: `M${xb - 6},${A.Y(vmax)} h12 M${xb},${A.Y(vmax)} V${A.Y(vmin)} M${xb - 6},${A.Y(vmin)} h12`, stroke: PUR, 'stroke-width': 2.2, fill: 'none' }, br); txt(br, `漣波 ${f2(Vr)} V`, xb - 10, A.Y(vmax) - 10, { size: 13, weight: 800, fill: PUR, anchor: 'end' }); fadeIn(br, 2.8); }
    T(sv, (ty === 'half' ? '橘：只留正半週' : '橘：負半週翻上來') + '　藍：加電容後', gx + gw, gy - 10, { size: 13, weight: 700, fill: ORG, anchor: 'end', k: 'rc:t1', begin: 1 });
    const nm = { half: '半波整流（1 顆二極體）', full: '全波整流（中心抽頭，2 顆）', bridge: '橋式整流（4 顆，每次走 2 顆）' }[ty];
    const rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 70 : gy + 10;
    const rows = [['電路', nm, INK, INK], ['峰值 Vp = Vm − ' + (nd === 2 ? '2' : '') + 'VD', `= ${f2(Vm)} − ${f2(nd * Vd)} = ${f2(Vp)} V`], ['漣波頻率', `${f2(fr)} Hz（${ty === 'half' ? '= f' : '= 2f'}）`]];
    if (Cf > 0) rows.push(['漣波 Vr ≈ Vp/(f·RL·C)', `≈ ${f2(VrA)} V（模擬 ${f2(Vr)} V）`, INK, PUR], ['輸出直流 Vdc ≈ Vp − Vr/2', `≈ ${f2(Vdc)} V`, INK, GRN]);
    else rows.push(['沒有電容：Vdc', `= ${ty === 'half' ? 'Vp/π' : '2Vp/π'} = ${f2(ty === 'half' ? Vp / Math.PI : 2 * Vp / Math.PI)} V`, INK, GRN]);
    rows.push(['二極體逆向耐壓 PIV', `≥ ${f2(ty === 'full' ? 2 * Vm - Vd : ty === 'bridge' ? Vm - Vd : Vm)} V`, INK, RED]);
    let yy = rowsAt(sv, rows, rx, ry, { k: 'rc:r', kx: 200, gap: 30, size: 15, begin: 2, stack: true });
    yy = noteAt(sv, p.note || 'C 越大或負載電流越小 → 放電越慢 → 漣波越小；全波每半週就補電一次，所以漣波只有半波的一半', rx, yy + 4, small ? 340 : 330, 'rc:n');
    return fin(sv, small ? 380 : rx + 350, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- nyquist：奈氏圖（G(jω) 走一圈、−1 點、包圍次數 N = Z − P；增益／相位邊限）Z 直接由閉迴路特徵方程式的根算，不靠目測 ---------- */
  R.nyquist = async p => {
    const sv = el('svg', {}), small = ph(), tf = getTF(p.tf || p.G || p.num || p.poles ? p : { tf: '10/((s+1)(s+2)(s+3))' }), Gj = w => C.div(P.evalC(tf.n, [0, w]), P.evalC(tf.d, [0, w]));
    const olp = P.roots(tf.d), Pn = olp.filter(r => r[0] > 1e-9).length, jw = olp.some(r => Math.abs(r[0]) < 1e-9), clr = P.roots(P.add(tf.d, tf.n)), Zn = clr.filter(r => r[0] > 1e-9).length, Nn = Zn - Pn;
    const ws = Array.from({ length: 700 }, (_, i) => Math.pow(10, -3 + 6 * i / 699)), pts = ws.map(w => Gj(w)).filter(z => isFinite(z[0]) && isFinite(z[1]));
    const mags = pts.map(z => C.abs(z)).sort((u, v) => u - v), cap = Math.max(1.6, Math.min(mags[Math.floor(mags.length * (jw ? .7 : .98))] || 2, 40));
    const vis = pts.filter(z => C.abs(z) <= cap * 1.4), xs = vis.map(z => z[0]).concat([-1.2, 0]), ys = vis.map(z => z[1]).concat(vis.map(z => -z[1]));
    let xa = Math.min(...xs), xb = Math.max(...xs, .2), ya = Math.min(...ys), yb = Math.max(...ys); const pd = Math.max(xb - xa, yb - ya) * .08; xa -= pd; xb += pd; ya -= pd; yb += pd;
    const gw = small ? 290 : 380, gh = Math.max(180, Math.min(300, gw * (yb - ya) / (xb - xa))), gx = 60, gy = 30;
    const A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [xa, xb], yr: [ya, yb], k: 'ny', zero: true, xticks: niceTicks(xa, xb, 5), yticks: niceTicks(ya, yb, 4), xl: 'Re', yl: 'Im' });
    el('line', { x1: A.X(0), x2: A.X(0), y1: gy, y2: gy + gh, stroke: '#9a9aa3', 'stroke-width': 1.4 }, A.g);
    const cl = clip(sv, gx, gy, gw, gh), segs = [], cur = []; pts.forEach(z => { if (C.abs(z) <= cap * 1.4) cur.push(z); else if (cur.length) { segs.push(cur.splice(0)); } }); if (cur.length) segs.push(cur);
    const dOf = (s, m) => pathD(s.map(z => [A.X(z[0]), A.Y(m * z[1])]));
    segs.forEach((s, i) => { const c1 = el('path', { d: dOf(s, 1), fill: 'none', stroke: BLUE, 'stroke-width': 3, 'clip-path': cl, 'data-k': 'ny:p' + i }, sv); drawIn(c1, .3, 1.4); const c2 = el('path', { d: dOf(s, -1), fill: 'none', stroke: soft(BLUE, .5), 'stroke-width': 2, 'stroke-dasharray': '6 4', 'clip-path': cl, 'data-k': 'ny:m' + i }, sv); fadeIn(c2, 1.6); });
    const main = segs.sort((u, v) => v.length - u.length)[0] || [];
    if (main.length > 10) { const k = Math.floor(main.length * .35), z0 = main[k], z1 = main[k + 3]; arrowHead(sv, A.X(z0[0]), A.Y(z0[1]), A.X(z1[0]), A.Y(z1[1]), BLUE, 13); const dt = el('circle', { r: 6, fill: ORG, 'data-k': 'ny:dot' }, sv); el('animateMotion', { path: dOf(main, 1), dur: '4s', begin: '1.8s', repeatCount: 'indefinite' }, dt); fadeIn(dt, 1.8); }
    const m1 = el('g', { 'data-k': 'ny:m1' }, sv); el('circle', { cx: A.X(-1), cy: A.Y(0), r: 6, fill: RED }, m1); txt(m1, '−1', A.X(-1), A.Y(0) + 22, { size: 14, weight: 800, fill: RED }); fadeIn(m1, .2);
    let wpc = null, wgc = null; for (let i = 1; i < ws.length; i++) { const a0 = Gj(ws[i - 1]), a1 = Gj(ws[i]); if (wpc == null && Math.sign(a0[1]) !== Math.sign(a1[1]) && (a0[0] + a1[0]) / 2 < 0) wpc = ws[i]; if (wgc == null && (C.abs(a0) - 1) * (C.abs(a1) - 1) <= 0) wgc = ws[i]; }
    const GM = wpc ? 1 / C.abs(Gj(wpc)) : Infinity, PM = wgc ? 180 + Math.atan2(Gj(wgc)[1], Gj(wgc)[0]) * 180 / Math.PI : null, PMn = PM == null ? null : ((PM + 540) % 360) - 180;
    if (wpc && GM < 50) { const z = Gj(wpc), g2 = el('g', { 'data-k': 'ny:gm' }, sv); el('circle', { cx: A.X(z[0]), cy: A.Y(0), r: 5, fill: PUR }, g2); txt(g2, `−1/GM`, A.X(z[0]) + (z[0] < -1 ? -8 : 8), A.Y(0) - 12, { size: 12, weight: 800, fill: PUR, anchor: z[0] < -1 ? 'end' : 'start' }); fadeIn(g2, 2); }
    const st = Zn === 0, rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 60 : gy + 10;
    let yy = rowsAt(sv, [['G(s)', `= (${P.str(tf.n)}) / (${P.str(tf.d)})`, INK, INK], ['開迴路右半面極點 P', `= ${Pn}${jw ? '（jω 軸上有極點，繞小半圓避開）' : ''}`], ['順時針繞 −1 的圈數 N', `= ${Nn}`], ['閉迴路右半面極點 Z = N + P', `= ${Zn} → ${st ? '穩定' : '不穩定'}`, INK, st ? GRN : RED], ['增益邊限 GM', wpc ? `= ${f2(GM)} 倍（${f2(20 * Math.log10(GM), 1)} dB）` : '∞（相位到不了 −180°）', INK, PUR], ['相位邊限 PM', PMn != null ? `= ${f2(PMn, 1)}°` : '—（|G| 一直小於 1）', INK, PUR]], rx, ry, { k: 'ny:r', kx: 210, gap: 30, size: 15, begin: 2.2, stack: true });
    yy = noteAt(sv, p.note || '實線是 ω 從 0 到 ∞，虛線是負頻率的鏡像；曲線離 −1 越遠，系統越穩、越不容易振盪', rx, yy + 4, small ? 340 : 360, 'ny:n');
    return fin(sv, small ? 380 : rx + 380, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- doubleint：二重積分（區域 g₁(x) ≤ y ≤ g₂(x)、a ≤ x ≤ b；細長條掃過去累加；也給換序後的 y 範圍）數值由引擎算 ---------- */
  R.doubleint = async p => {
    const sv = el('svg', {}), small = ph(), s1 = String(p.g1 || p.lower || 'x^2'), s2 = String(p.g2 || p.upper || 'x'), fs = String(p.f || '1'), [a, b] = ivl(p.a, p.b, 0, 1);
    const g1 = cmp(s1, ['x']) || (x => x * x), g2 = cmp(s2, ['x']) || (x => x), F = cmp(fs, ['x', 'y']) || (() => 1);
    const lo = x => Math.min(g1(x), g2(x)), hi = x => Math.max(g1(x), g2(x)), n = 80, m = 60, pr = q => String(q).replace(/\^\(?(-?\d+)\)?/g, (_, e) => sup(e)).replace(/\*/g, '·').replace(/sqrt/g, '√'); let I = 0, Ar = 0;
    let xm = a, dm = -1; for (let i = 0; i <= 60; i++) { const x = a + (b - a) * (.15 + .7 * i / 60), d = hi(x) - lo(x); if (d > dm) { dm = d; xm = x; } }
    for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + .5) / n, y0 = lo(x), y1 = hi(x), dx = (b - a) / n, dy = (y1 - y0) / m; Ar += (y1 - y0) * dx; for (let j = 0; j < m; j++) I += F(x, y0 + (j + .5) * dy) * dx * dy; }
    const xsN = Array.from({ length: 121 }, (_, i) => a + (b - a) * i / 120), yl = Math.min(...xsN.map(lo)), yh = Math.max(...xsN.map(hi)), px = (b - a) * .15, py = (yh - yl) * .15 || .5;
    const gw = small ? 280 : 340, gh = 260, gx = 60, gy = 30, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [a - px, b + px], yr: [Math.min(0, yl - py), yh + py], k: 'di', zero: true, xticks: niceTicks(a - px, b + px, 5), yticks: niceTicks(Math.min(0, yl - py), yh + py, 4), xl: 'x', yl: 'y' });
    const reg = el('path', { d: pathD(xsN.map(x => [A.X(x), A.Y(hi(x))]).concat(xsN.slice().reverse().map(x => [A.X(x), A.Y(lo(x))]))) + 'Z', fill: soft(BLUE, .78), stroke: 'none', 'data-k': 'di:R' }, sv); fadeIn(reg, .9);
    [[g1, ORG, s1, 'di:g1'], [g2, GRN, s2, 'di:g2']].forEach(([g, c, s, k], i) => { const xx = Array.from({ length: 121 }, (_, j) => a - px + (b - a + 2 * px) * j / 120), cv = el('path', { d: pathD(xx.map(x => [A.X(x), A.Y(g(x))]).filter(q => q[1] > gy - 5 && q[1] < gy + gh + 5)), fill: 'none', stroke: c, 'stroke-width': 2.8, 'data-k': k }, sv); drawIn(cv, .1 + i * .3, .6); const up = (g(xm) >= (lo(xm) + hi(xm)) / 2); T(sv, 'y = ' + pr(s), A.X(xm) + (up ? -10 : 10), Math.max(gy + 14, Math.min(gy + gh - 8, A.Y(g(xm)) + (up ? -12 : 22))), { size: 14, weight: 800, fill: c, anchor: up ? 'end' : 'start', k: k + 't', begin: .5 + i * .3 }); });
    [a, b].forEach((x, i) => { const ln = el('line', { x1: A.X(x), x2: A.X(x), y1: A.Y(lo(x)), y2: A.Y(hi(x)), stroke: SUB, 'stroke-width': 1.4, 'stroke-dasharray': '4 3', 'data-k': 'di:e' + i }, sv); fadeIn(ln, .8); });
    const w = Math.max(6, gw * (b - a) / (b - a + 2 * px) / 14), strip = el('rect', { x: A.X(a), y: gy, width: w, height: gh, fill: ORG, opacity: .55, 'data-k': 'di:st' }, sv);
    const kN = 24, xsK = Array.from({ length: kN + 1 }, (_, i) => a + (b - a - (b - a) / 14) * i / kN), kt = xsK.map((_, i) => (i / kN).toFixed(3)).join(';');
    el('animate', { attributeName: 'x', values: xsK.map(x => A.X(x).toFixed(1)).join(';'), keyTimes: kt, dur: '4s', begin: '1.4s', repeatCount: 'indefinite' }, strip);
    el('animate', { attributeName: 'y', values: xsK.map(x => A.Y(hi(x + (b - a) / 28)).toFixed(1)).join(';'), keyTimes: kt, dur: '4s', begin: '1.4s', repeatCount: 'indefinite' }, strip);
    el('animate', { attributeName: 'height', values: xsK.map(x => Math.max(1, A.Y(lo(x + (b - a) / 28)) - A.Y(hi(x + (b - a) / 28))).toFixed(1)).join(';'), keyTimes: kt, dur: '4s', begin: '1.4s', repeatCount: 'indefinite' }, strip); fadeIn(strip, 1.4);
    const one = /^\s*1\s*$/.test(fs), rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 60 : gy + 10;
    let yy = rowsAt(sv, [['先 y 後 x', `∫[${f2(a)}→${f2(b)}] ∫[${pr(s1)}→${pr(s2)}] ${one ? '1' : '(' + pr(fs) + ')'} dy dx`, INK, INK], ['裡面（固定 x，一條直條）', `y 從 ${pr(s1)} 走到 ${pr(s2)}`], ['外面（直條從左掃到右）', `x 從 ${f2(a)} 到 ${f2(b)}`], [one ? '面積' : '積分值', `= ${f2(I)}`, INK, GRN]].concat(one ? [] : [['區域面積（參考）', `= ${f2(Ar)}`, INK, GRY]]), rx, ry, { k: 'di:r', kx: 210, gap: 30, size: 15, begin: 1.8, stack: true });
    yy = noteAt(sv, p.note || '換序（先 x 後 y）時：改用橫條，把兩條邊界改寫成 x = …，y 的範圍看區域最低到最高點；被積函數積不出來時換序常常就能算', rx, yy + 4, small ? 340 : 340, 'di:n');
    return fin(sv, small ? 380 : rx + 360, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ======== 第七批：化學平衡 ICE、限量試劑、傳輸線、英文被動語態、條件句 ======== */
  /* 化學式：數字變下標；係數與化學式分開 */
  const chemF = s => String(s).replace(/(\D)(\d+)/g, (_, a, d) => a + subs(d));
  const parseEq = s => { const sides = String(s || '').split(/⇌|<=>|<->|⇄|→|->|=/).map(x => x.trim()); const side = (t, sg) => (t || '').split(/\s+\+\s+/).map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^(\d*\.?\d*)\s*(.+)$/); return { f: m[2].trim(), n: +(m[1] || 1) * sg }; }); return side(sides[0], -1).concat(side(sides[1], 1)); };
  /* ---------- ice：化學平衡 ICE 表（引擎二分法解 x，不用近似；長條圖從初始長到平衡） ---------- */
  R.ice = async p => {
    const sv = el('svg', {}), small = ph(), sp = parseEq(p.eq || p.reaction || 'N2 + 3H2 <=> 2NH3'), K = num(p.K || p.Kc || 0.5), ini = p.init || p.initial || {}, I0 = sp.map(s => Math.max(0, num(ini[s.f] != null ? ini[s.f] : 0)));
    const Q = x => sp.reduce((a, s, i) => a * Math.pow(Math.max(I0[i] + s.n * x, 1e-300), s.n), 1);
    let lo = -Infinity, hi = Infinity; sp.forEach((s, i) => { const b = -I0[i] / s.n; if (s.n < 0) hi = Math.min(hi, b); else lo = Math.max(lo, b); });
    if (!isFinite(lo)) lo = -10; if (!isFinite(hi)) hi = 10; let a = lo + (hi - lo) * 1e-12, b = hi - (hi - lo) * 1e-12;
    for (let k = 0; k < 200; k++) { const m = (a + b) / 2; if (Math.log(Q(m)) > Math.log(K)) b = m; else a = m; } const x = (a + b) / 2, E = sp.map((s, i) => I0[i] + s.n * x), Q0 = Q(0), sg = v => v !== 0 && Math.abs(v) < .01 ? String(+v.toPrecision(3)) : f2(v);
    const nm = sp.map(s => chemF(s.f)), cw = small ? 70 : 100, x0 = small ? 50 : 70, y0 = 30, rh = 34, tw = x0 + cw * sp.length;
    const hd = el('g', { 'data-k': 'ic:h' }, sv); sp.forEach((s, i) => { txt(hd, (Math.abs(s.n) !== 1 ? Math.abs(s.n) : '') + nm[i], x0 + cw * (i + .5), y0 + 6, { size: 16, weight: 800, fill: s.n < 0 ? BLUE : ORG }); if (i < sp.length - 1) txt(hd, sp[i + 1].n > 0 && s.n < 0 ? '⇌' : '+', x0 + cw * (i + 1), y0 + 6, { size: 15, weight: 700, fill: SUB }); }); el('line', { x1: 10, x2: tw, y1: y0 + 16, y2: y0 + 16, stroke: '#c9c9d2', 'stroke-width': 1.2 }, hd); fadeIn(hd, .1);
    const xs = v => (v >= 0 ? '+' : '−') + (Math.abs(v) === 1 ? '' : f2(Math.abs(v))) + 'x';
    [['I 初始', I0.map(v => f2(v)), INK], ['C 變化', sp.map(s => xs(s.n)), PUR], ['E 平衡', sp.map((s, i) => sg(E[i])), GRN]].forEach(([l, vs, c], r) => { const g = el('g', { 'data-k': 'ic:r' + r }, sv), yy = y0 + 16 + rh * (r + 1); txt(g, l, 8, yy - 8, { size: 14, weight: 800, anchor: 'start', fill: c }); vs.forEach((v, i) => txt(g, v, x0 + cw * (i + .5), yy - 8, { size: 15, weight: 700, fill: c })); fadeIn(g, .5 + r * .5); });
    const by = y0 + 16 + rh * 3 + 30, bh = 110, mx = Math.max(...I0, ...E, 1e-9), bw = Math.min(40, cw * .45), bg = el('g', { 'data-k': 'ic:b' }, sv);
    el('line', { x1: 10, x2: tw, y1: by + bh, y2: by + bh, stroke: '#b9b9c2', 'stroke-width': 1.2 }, bg);
    sp.forEach((s, i) => { const cx = x0 + cw * (i + .5), h0 = I0[i] / mx * bh, h1 = E[i] / mx * bh, r = el('rect', { x: cx - bw / 2, y: by + bh - h0, width: bw, height: Math.max(h0, .01), rx: 3, fill: s.n < 0 ? BLUE : ORG }, bg);
      el('animate', { attributeName: 'height', from: Math.max(h0, .01), to: Math.max(h1, .01), begin: '2.2s', dur: '1.2s', fill: 'freeze' }, r); el('animate', { attributeName: 'y', from: by + bh - h0, to: by + bh - h1, begin: '2.2s', dur: '1.2s', fill: 'freeze' }, r); txt(bg, nm[i], cx, by + bh + 20, { size: 13, weight: 700, fill: SUB }); });
    fadeIn(bg, 1.8); T(sv, '濃度：初始 → 平衡', 10, by - 10, { size: 13, weight: 700, fill: SUB, anchor: 'start', k: 'ic:bt', begin: 1.8 });
    const dir = Math.abs(Q0 - K) / K < 1e-9 ? '已在平衡' : Q0 < K ? 'Q < K → 往右（生成物）移動' : 'Q > K → 往左（反應物）移動', rx = small ? 10 : tw + 40, ry = small ? by + bh + 50 : y0 + 10;
    const px = sp.filter(s => s.n > 0).map(s => `[${chemF(s.f)}]${s.n !== 1 ? sup(s.n) : ''}`).join(''), rc = sp.filter(s => s.n < 0).map(s => `[${chemF(s.f)}]${s.n !== -1 ? sup(-s.n) : ''}`).join('');
    const sm = sp.map((s, i) => I0[i] > 0 && s.n < 0 ? Math.abs(s.n * x) / I0[i] : 0).reduce((u, v) => Math.max(u, v), 0);
    let yy = rowsAt(sv, [['K = ' + px + ' / ' + rc, `= ${f2(K)}`, INK, INK], ['一開始 Q', `= ${f2(Q0)} → ${dir}`], ['解出 x', `= ${sg(x)}（引擎直接解，不用近似）`, INK, PUR], ['平衡濃度', sp.map((s, i) => `${nm[i]} ${sg(E[i])}`).join('、'), INK, GRN], ['5% 近似可不可以用', sm > 0 ? (sm < .05 ? `可以（x 只占 ${f2(sm * 100, 1)}%）` : `不行（x 占 ${f2(sm * 100, 1)}%，要解方程式）`) : '—', INK, sm < .05 ? GRN : RED]], rx, ry, { k: 'ic:x', kx: 200, gap: 30, size: 15, begin: 1.6, stack: true });
    return fin(sv, small ? 380 : rx + 400, Math.max(by + bh + 40, yy + 6), 0, 0); };

  /* ---------- limiting：限量試劑（每種反應物「夠做幾份反應」＝莫耳/係數，最短的就是限量；剩多少、生成多少全由引擎算；可給克數自動算分子量） ---------- */
  const molarM = f => { let i = 0; const s = String(f).replace(/[·.]/g, '');
    const grp = () => { let m = 0; while (i < s.length && s[i] !== ')') { let u = 0; if (s[i] === '(') { i++; u = grp(); i++; } else { const mt = s.slice(i).match(/^([A-Z][a-z]?)/); if (!mt) { i++; continue; } u = AM[mt[1]] || 0; i += mt[1].length; } const d = s.slice(i).match(/^\d+/); if (d) { u *= +d[0]; i += d[0].length; } m += u; } return m; }; return grp(); };
  R.limiting = async p => {
    const sv = el('svg', {}), small = ph(), sp = parseEq(p.eq || p.reaction || '2H2 + O2 -> 2H2O'), mol = p.mol || p.moles || {}, gm = p.g || p.grams || p.mass || {};
    const R0 = sp.filter(s => s.n < 0), P0 = sp.filter(s => s.n > 0); R0.forEach(s => { s.M = molarM(s.f); s.mol = mol[s.f] != null ? num(mol[s.f]) : gm[s.f] != null ? num(gm[s.f]) / s.M : 1; s.g = gm[s.f] != null; s.run = s.mol / -s.n; }); P0.forEach(s => { s.M = molarM(s.f); });
    const ext = Math.min(...R0.map(s => s.run)), lim = R0.find(s => s.run === ext), mr = Math.max(...R0.map(s => s.run)), bw = small ? 150 : 340, x0 = small ? 70 : 130, y0 = 50, rh = 50;
    T(sv, '每種反應物夠反應幾「份」（莫耳 ÷ 係數）', 10, y0 - 22, { size: 14, weight: 800, fill: SUB, anchor: 'start', k: 'lm:t', begin: .1 });
    R0.forEach((s, i) => { const yy = y0 + i * rh, g = el('g', { 'data-k': 'lm:b' + i }, sv), w = s.run / mr * bw, isL = s === lim; txt(g, chemF(s.f), x0 - 12, yy + 22, { size: 17, weight: 800, anchor: 'end', fill: isL ? RED : BLUE });
      const r = el('rect', { x: x0, y: yy + 4, width: w, height: 26, rx: 5, fill: soft(isL ? RED : BLUE, .3) }, g); el('animate', { attributeName: 'width', from: 0, to: w, begin: (.3 + i * .3).toFixed(2) + 's', dur: '.7s', fill: 'freeze' }, r);
      const ul = el('rect', { x: x0, y: yy + 4, width: ext / mr * bw, height: 26, rx: 5, fill: isL ? RED : BLUE, opacity: 0 }, g); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: '1.6s', dur: '.4s', fill: 'freeze' }, ul);
      txt(g, small ? `${f2(s.run)} 份` : `${f2(s.mol)} mol ÷ ${-s.n} = ${f2(s.run)}`, x0 + 8, yy + 22, { size: 13, weight: 800, anchor: 'start', fill: '#fff' }); fadeIn(g, .2 + i * .3);
      if (!isL) T(sv, `剩 ${f2(s.mol + s.n * ext)} mol`, x0 + w + 8, yy + 22, { size: 13, weight: 800, fill: GRN, anchor: 'start', k: 'lm:e' + i, begin: 2 }); else T(sv, small ? '限量試劑' : '最先用完＝限量試劑', x0 + w + 8, yy + 22, { size: 13, weight: 800, fill: RED, anchor: 'start', k: 'lm:l', begin: 1.6 }); });
    const ly = y0 + R0.length * rh + 6, cut = el('line', { x1: x0 + ext / mr * bw, x2: x0 + ext / mr * bw, y1: y0 - 4, y2: ly, stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '5 4', 'data-k': 'lm:c' }, sv); fadeIn(cut, 1.6);
    const rows = [['限量試劑', `${chemF(lim.f)}（只夠 ${f2(ext)} 份）`, INK, RED]];
    if (R0.some(s => s.g)) R0.filter(s => s.g).forEach(s => rows.push([`${chemF(s.f)} 莫耳 = 克 ÷ M`, `= ${f2(s.mol * s.M)} ÷ ${f2(s.M)} = ${f2(s.mol)} mol`]));
    P0.forEach(s => rows.push([`生成 ${chemF(s.f)} = ${s.n} × ${f2(ext)}`, `= ${f2(s.n * ext)} mol` + (s.M ? `（${f2(s.n * ext * s.M)} g）` : ''), INK, ORG]));
    R0.filter(s => s !== lim).forEach(s => rows.push([`${chemF(s.f)} 過量剩下`, `= ${f2(s.mol + s.n * ext)} mol` + (s.M ? `（${f2((s.mol + s.n * ext) * s.M)} g）` : ''), INK, GRN]));
    let yy = rowsAt(sv, rows, 10, ly + 40, { k: 'lm:r', kx: 250, gap: 30, size: 15, begin: 2.2, stack: small });
    yy = noteAt(sv, p.note || '不是「量最少的」就是限量：要先除以係數，比的是「夠做幾份反應」', 10, yy + 4, small ? 350 : 620, 'lm:n');
    return fin(sv, small ? 380 : 680, yy + 6, 0, 0); };

  /* ---------- tline：傳輸線（反射係數 Γ、VSWR、回波損耗、駐波包絡與瞬時波形動畫、輸入阻抗） ---------- */
  const cpx = v => { if (Array.isArray(v)) return [num(v[0]), num(v[1] || 0)]; if (typeof v === 'number') return [v, 0]; const s = String(v == null ? '' : v).replace(/\s+/g, '').replace(/[ij]/, 'j'); if (s === 'open' || s === '∞' || s === 'inf') return [1e12, 0]; if (s === 'short') return [0, 0]; const m = s.match(/^([-+]?[\d.]+(?:e[-+]?\d+)?)?(?:([-+])j?([\d.]*)j?)?$/); if (!m) return [num(s), 0]; const re = +(m[1] || 0), im = m[2] ? (m[2] === '-' ? -1 : 1) * (+(m[3] || 1)) : 0; return /j/.test(s) && !m[2] && m[1] ? [0, re] : [re, im]; };
  R.tline = async p => {
    const sv = el('svg', {}), small = ph(), Z0 = num(p.Z0 || 50), ZL = cpx(p.ZL != null ? p.ZL : '100'), Gm = C.div(C.sub(ZL, [Z0, 0]), C.add(ZL, [Z0, 0])), g = C.abs(Gm), VS = g >= .9999 ? Infinity : (1 + g) / (1 - g), RL = g > 0 ? -20 * Math.log10(g) : Infinity, th = Math.atan2(Gm[1], Gm[0]);
    const gx = 60, gy = 40, gw = small ? 280 : 440, gh = small ? 170 : 200, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [1, 0], yr: [-2.1, 2.1], k: 'tl', zero: true, xticks: [1, .75, .5, .25, 0], xfmt: v => v ? f2(v) + 'λ' : '負載', yticks: [-2, -1, 0, 1, 2], xl: '離負載距離 d', yl: 'V（入射＝1）' });
    const N = 160, ds = Array.from({ length: N + 1 }, (_, i) => i / N), env = d => C.abs(C.add([1, 0], C.mul(Gm, [Math.cos(-4 * Math.PI * d), Math.sin(-4 * Math.PI * d)])));
    /* 以負載為 d=0：V(d) = e^{jβd} + Γ e^{−jβd} */
    const Vd = (d, wt) => { const b = 2 * Math.PI * d, inc = [Math.cos(b + wt), Math.sin(b + wt)], ref = C.mul(Gm, [Math.cos(-b + wt), Math.sin(-b + wt)]); return inc[0] + ref[0]; };
    const e1 = el('path', { d: pathD(ds.map(d => [A.X(d), A.Y(env(d))])), fill: 'none', stroke: ORG, 'stroke-width': 2.6, 'data-k': 'tl:e' }, sv), e2 = el('path', { d: pathD(ds.map(d => [A.X(d), A.Y(-env(d))])), fill: 'none', stroke: ORG, 'stroke-width': 2.6, 'stroke-dasharray': '6 4', 'data-k': 'tl:e2' }, sv); drawIn(e1, .3, 1); fadeIn(e2, .9);
    const fr = 16, vals = Array.from({ length: fr + 1 }, (_, k) => pathD(ds.map(d => [A.X(d), A.Y(Vd(d, 2 * Math.PI * k / fr))]))).join(';'), w = el('path', { d: pathD(ds.map(d => [A.X(d), A.Y(Vd(d, 0))])), fill: 'none', stroke: BLUE, 'stroke-width': 2.4, 'data-k': 'tl:w' }, sv); el('animate', { attributeName: 'd', values: vals, dur: '2s', begin: '1.4s', repeatCount: 'indefinite' }, w); fadeIn(w, 1.4);
    const dmin = (((th + Math.PI) / (4 * Math.PI)) % .5 + .5) % .5, dmax = (dmin + .25) % .5;
    if (g > .02 && g < .999) { [[dmin, 'Vmin', PUR], [dmax, 'Vmax', GRN]].forEach(([d, l, c], i) => { const gg = el('g', { 'data-k': 'tl:m' + i }, sv); el('line', { x1: A.X(d), x2: A.X(d), y1: gy, y2: gy + gh, stroke: c, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, gg); txt(gg, `${l} ${f2(d, 3)}λ`, A.X(d), gy - 8 - i * 15, { size: 12, weight: 800, fill: c }); fadeIn(gg, 2); }); }
    const ld = el('g', { 'data-k': 'tl:ld' }, sv); el('rect', { x: gx + gw + 8, y: gy + gh / 2 - 22, width: 26, height: 44, rx: 4, fill: soft(RED, .7), stroke: RED, 'stroke-width': 1.6 }, ld); txt(ld, 'ZL', gx + gw + 21, gy + gh / 2 + 5, { size: 12, weight: 800, fill: RED }); fadeIn(ld, .2);
    const zs = z => z[0] >= 1e11 ? '開路' : `${f2(z[0])}${z[1] ? (z[1] < 0 ? ' − j' : ' + j') + f2(Math.abs(z[1])) : ''} Ω`, rows = [['反射係數 Γ = (ZL − Z₀)/(ZL + Z₀)', `= ${f2(g)}∠${f2(th * 180 / Math.PI, 1)}°`], ['駐波比 VSWR = (1+|Γ|)/(1−|Γ|)', `= ${f2(VS)}`], ['回波損耗 RL = −20 log|Γ|', isFinite(RL) ? `= ${f2(RL, 1)} dB` : '= ∞（完全匹配，沒有反射）'], ['反射功率', `= |Γ|² = ${f2(g * g * 100, 1)}%`, INK, g < .2 ? GRN : RED]];
    if (p.l != null || p.len != null) { const l = num(p.l != null ? p.l : p.len), t = Math.tan(2 * Math.PI * l), Zin = C.mul([Z0, 0], C.div(C.add(ZL, [0, Z0 * t]), C.add([Z0, 0], C.mul([0, t], ZL)))); rows.push([`線長 ${f2(l)}λ 的輸入阻抗 Zin`, `= ${zs(Zin)}`, INK, PUR]); }
    const rx = small ? 20 : gx + gw + 60, ry = small ? gy + gh + 70 : gy;
    let yy = rowsAt(sv, [['Z₀ / ZL', `${f2(Z0)} Ω ／ ${zs(ZL)}`, INK, INK]].concat(rows), rx, ry, { k: 'tl:r', kx: 230, gap: 30, size: 15, begin: 1.8, stack: true });
    { const n = p.note || '入射波和反射波疊加成駐波：橘線是電壓振幅的包絡，藍線是某一瞬間；ZL = Z₀ 時包絡是平的（匹配）'; if (small) yy = noteAt(sv, n, rx, yy + 4, 340, 'tl:n'); else yy = Math.max(yy, noteAt(sv, n, gx, gy + gh + 62, gw, 'tl:n')); }
    return fin(sv, small ? 380 : rx + 350, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- passive：英文主動 → 被動（模型只給 S、V（原形）、O、時態；be 動詞、過去分詞、代名詞受格由引擎做） ---------- */
  const PPI = { be: 'been', begin: 'begun', break: 'broken', bring: 'brought', build: 'built', buy: 'bought', catch: 'caught', choose: 'chosen', come: 'come', cut: 'cut', do: 'done', draw: 'drawn', drink: 'drunk', drive: 'driven', eat: 'eaten', fall: 'fallen', feed: 'fed', feel: 'felt', find: 'found', fly: 'flown', forget: 'forgotten', forgive: 'forgiven', freeze: 'frozen', get: 'gotten', give: 'given', go: 'gone', grow: 'grown', hang: 'hung', have: 'had', hear: 'heard', hide: 'hidden', hit: 'hit', hold: 'held', hurt: 'hurt', keep: 'kept', know: 'known', lay: 'laid', lead: 'led', leave: 'left', lend: 'lent', let: 'let', lose: 'lost', make: 'made', mean: 'meant', meet: 'met', pay: 'paid', put: 'put', read: 'read', ride: 'ridden', ring: 'rung', see: 'seen', sell: 'sold', send: 'sent', set: 'set', shake: 'shaken', shoot: 'shot', show: 'shown', shut: 'shut', sing: 'sung', speak: 'spoken', spend: 'spent', steal: 'stolen', strike: 'struck', sweep: 'swept', swim: 'swum', take: 'taken', teach: 'taught', tear: 'torn', tell: 'told', think: 'thought', throw: 'thrown', understand: 'understood', wake: 'woken', wear: 'worn', win: 'won', write: 'written' };
  const pp = v => { v = String(v).toLowerCase().trim(); if (PPI[v]) return PPI[v]; if (/e$/.test(v)) return v + 'd'; if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + 'ied'; if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(v)) return v + v.slice(-1) + 'ed'; if (/(?:mit|fer|pel|trol)$/.test(v)) return v + v.slice(-1) + 'ed'; return v + 'ed'; };
  const OBJ = { i: 'me', he: 'him', she: 'her', we: 'us', they: 'them', who: 'whom' }, SUBJ = { me: 'I', him: 'he', her: 'she', us: 'we', them: 'they' };
  const PTI = { be: 'was', write: 'wrote', eat: 'ate', take: 'took', give: 'gave', see: 'saw', do: 'did', go: 'went', speak: 'spoke', break: 'broke', choose: 'chose', drive: 'drove', ride: 'rode', steal: 'stole', wake: 'woke', wear: 'wore', tear: 'tore', begin: 'began', drink: 'drank', ring: 'rang', sing: 'sang', swim: 'swam', fly: 'flew', draw: 'drew', grow: 'grew', know: 'knew', throw: 'threw', show: 'showed', fall: 'fell', forget: 'forgot', forgive: 'forgave', freeze: 'froze', hide: 'hid', shake: 'shook', get: 'got', come: 'came' };
  const ving = v => /ie$/.test(v) ? v.slice(0, -2) + 'ying' : /[^e]e$/.test(v) && v !== 'be' ? v.slice(0, -1) + 'ing' : /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(v) ? v + v.slice(-1) + 'ing' : v + 'ing';
  const actV = (v, key, S, md) => { v = v.toLowerCase(); const s0 = S.toLowerCase(), I = s0 === 'i', pl = /^(we|they|you)$/.test(s0) || /\band\b/.test(s0) || (/s$/.test(s0.split(/\s+/).pop()) && !/(ss|us|is)$/.test(s0) && !/^(he|she|it|this)$/.test(s0)), sg3 = !I && !pl;
    const s3 = /(s|sh|ch|x|z|o)$/.test(v) ? v + 'es' : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + 'ies' : v === 'have' ? 'has' : v + 's';
    return { present: sg3 ? s3 : v, past: PTI[v] || pp(v), future: 'will ' + v, 'present perfect': (sg3 ? 'has ' : 'have ') + pp(v), 'past perfect': 'had ' + pp(v), 'present progressive': (I ? 'am ' : pl ? 'are ' : 'is ') + ving(v), 'past progressive': (pl ? 'were ' : 'was ') + ving(v), modal: (md || 'can') + ' ' + v }[key] || v; };
  R.passive = async p => {
    const sv = el('svg', {}), small = ph(), S = String(p.S || p.subject || 'Tom'), V = String(p.V || p.verb || 'write').trim(), O = String(p.O || p.object || 'a letter'), tn = String(p.tense || 'past').toLowerCase();
    const o2 = SUBJ[O.toLowerCase()] || O, pl = /^(we|they|you|i)$/i.test(o2) || (/s$/i.test(o2.split(/\s+/).pop()) && !/(ss|us|is)$/i.test(o2)) || /\band\b/i.test(o2), I = /^i$/i.test(o2);
    const BE = { present: I ? 'am' : pl ? 'are' : 'is', past: pl || /^you$/i.test(o2) ? 'were' : 'was', future: 'will be', 'present perfect': pl || I ? 'have been' : 'has been', 'past perfect': 'had been', 'present progressive': (I ? 'am' : pl ? 'are' : 'is') + ' being', 'past progressive': (pl ? 'were' : 'was') + ' being', modal: (p.modal || 'can') + ' be' };
    const key = Object.keys(BE).find(k => tn.includes(k.split(' ')[0]) && (k.split(' ').length === 1 ? !/perfect|progressive|continuous/.test(tn) : tn.includes(k.split(' ')[1]) || (k.endsWith('progressive') && tn.includes('continuous')))) || (/will|future|未來/.test(tn) ? 'future' : /現在完成/.test(tn) ? 'present perfect' : /過去完成/.test(tn) ? 'past perfect' : /現在進行/.test(tn) ? 'present progressive' : /過去進行/.test(tn) ? 'past progressive' : /現在/.test(tn) ? 'present' : /can|could|must|should|may|助動詞/.test(tn) ? 'modal' : 'past');
    const s2 = OBJ[S.toLowerCase()] || S, cap = t => t.charAt(0).toUpperCase() + t.slice(1), act = p.active || null;
    const FS = small ? 17 : 20, cw = t => Math.max(40, t.length * FS * .56 + 22), chip = (par, t, x, y, c, k) => { const g = el('g', { 'data-k': k }, par), w = cw(t); el('rect', { x, y: y - FS, width: w, height: FS + 14, rx: 8, fill: soft(c, .12), stroke: c, 'stroke-width': 1.6 }, g); txt(g, t, x + w / 2, y + 1, { size: FS, weight: 800, fill: c }); return [g, w]; };
    const lay = (parts, y, k, b0) => { let x = 10, yy = y; const out = []; parts.forEach((pt, i) => { const w = cw(pt[0]); if (x + w > (small ? 370 : 900)) { x = 10; yy += FS + 26; } const [g] = chip(sv, pt[0], x, yy, pt[1], k + i); fadeIn(g, b0 + i * (pt[2] || .3)); out.push([x, yy, w]); x += w + 10; }); return yy; };
    T(sv, '主動 Active', 10, 24, { size: 14, weight: 800, fill: SUB, anchor: 'start', k: 'ps:t0', begin: .1 });
    const vAct = p.Vact || p.activeVerb || actV(V, key, S, p.modal), y1 = lay([[cap(S), BLUE], [vAct, ORG], [O, GRN]], 60, 'ps:a', .2);
    const y2t = y1 + 56; T(sv, '被動 Passive（受詞變主詞、主詞放 by 後面）', 10, y2t, { size: 14, weight: 800, fill: SUB, anchor: 'start', k: 'ps:t1', begin: 1 });
    const y2 = lay([[cap(o2), GRN], [BE[key], PUR], [pp(V), ORG], ['by ' + s2, BLUE]], y2t + 38, 'ps:b', 1.3);
    let yy = rowsAt(sv, [['時態', key + '（be 動詞跟著時態變：' + BE[key] + '）', INK, PUR], ['公式', 'S′ + be + p.p.（過去分詞）+ by + O′', INK, INK], ['過去分詞', `${V} → ${pp(V)}${PPI[V.toLowerCase()] ? '（不規則）' : ''}`, INK, ORG]].concat(s2 !== S ? [['代名詞變受格', `${S} → ${s2}`, INK, BLUE]] : []).concat(o2 !== O ? [['受格變主格', `${O} → ${o2}`, INK, GRN]] : []), 10, y2 + 50, { k: 'ps:r', kx: 120, gap: 30, size: 15, begin: 2.2, stack: small });
    yy = noteAt(sv, p.note || '什麼時候用被動：不知道或不重要是誰做的（by 誰常省略），或想強調「被做的那個東西」', 10, yy + 4, small ? 350 : 620, 'ps:n');
    return fin(sv, small ? 380 : 700, yy + 6, 0, 0); };

  /* ---------- conditional：英文條件句（0／1／2／3 類與混合；給句子由引擎判斷類型；時間軸標出在說哪個時間、真的還是假的） ---------- */
  const CND = [['0', '一般事實', 'If + 現在式, 現在式', 'If you heat ice, it melts.', 0, true], ['1', '未來可能發生', 'If + 現在式, will + 原形', 'If it rains, I will stay home.', 1, true], ['2', '與現在事實相反', 'If + 過去式（be 用 were）, would + 原形', 'If I were you, I would study.', 0, false], ['3', '與過去事實相反', 'If + had + p.p., would have + p.p.', 'If I had studied, I would have passed.', -1, false], ['mixed', '過去條件、現在結果', 'If + had + p.p., would + 原形', 'If I had slept, I would be fine now.', -1, false]];
  R.conditional = async p => {
    const sv = el('svg', {}), small = ph(), s0 = String(p.sentence || p.s || ''), s = s0.toLowerCase();
    let ty = p.type != null ? String(p.type) : !s ? '2' : /had\s+\w+.*would\s+have/.test(s) ? '3' : /had\s+\w+.*would\s+(?!have)/.test(s) ? 'mixed' : /\bwill\b|'ll\b/.test(s) ? '1' : /\bwould\b|\bcould\b|\bmight\b/.test(s) ? '2' : '0';
    const row = CND.find(r => r[0] === ty) || CND[2], Wd = small ? 350 : 760, cw = small ? [40, 300] : [60, 150, 330, 0];
    let y = 24; T(sv, '條件句五種（引擎判斷：第 ' + (row[0] === 'mixed' ? '混合' : row[0]) + ' 類）', 10, y, { size: 15, weight: 800, fill: SUB, anchor: 'start', k: 'cd:t', begin: .1 }); y += 18;
    CND.forEach((r, i) => { const on = r === row, g = el('g', { 'data-k': 'cd:r' + i }, sv), h = small ? 52 : 36; el('rect', { x: 6, y, width: Wd, height: h - 4, rx: 7, fill: on ? soft(ORG, .14) : 'none', stroke: on ? ORG : '#d6d6de', 'stroke-width': on ? 2 : 1 }, g);
      txt(g, r[0] === 'mixed' ? '混合' : r[0], 26, y + 21, { size: 15, weight: 800, fill: on ? ORG : SUB });
      if (small) { txt(g, r[1], 52, y + 19, { size: 14, weight: 800, anchor: 'start', fill: on ? INK : SUB }); txt(g, r[2], 52, y + 39, { size: 13, weight: 700, anchor: 'start', fill: on ? BLUE : SUB }); }
      else { txt(g, r[1], 60, y + 22, { size: 14, weight: 800, anchor: 'start', fill: on ? INK : SUB }); txt(g, r[2], 210, y + 22, { size: 14, weight: 700, anchor: 'start', fill: on ? BLUE : SUB }); }
      fadeIn(g, .2 + i * .15); y += h; });
    y += 30; const tx = t => 30 + (t + 1) * (Wd - 60) / 2, ax = el('g', { 'data-k': 'cd:ax' }, sv); el('line', { x1: 20, x2: Wd, y1: y + 30, y2: y + 30, stroke: INK, 'stroke-width': 2.2 }, ax); arrowHead(ax, Wd - 16, y + 30, Wd, y + 30, INK, 11);
    [[-1, '過去'], [0, '現在'], [1, '未來']].forEach(([t, l]) => { el('line', { x1: tx(t), x2: tx(t), y1: y + 24, y2: y + 36, stroke: INK, 'stroke-width': 2 }, ax); txt(ax, l, tx(t), y + 56, { size: 14, weight: 700, fill: SUB }); }); fadeIn(ax, 1.2);
    const mk = el('g', { 'data-k': 'cd:mk' }, sv), real = row[5], c = real ? GRN : RED; el('circle', { cx: tx(row[4]), cy: y + 30, r: 11, fill: c }, mk); txt(mk, real ? '真的可能' : '假設：事實相反', tx(row[4]) + (row[4] < 0 ? -12 : row[4] > 0 ? 12 : 0), y + 8, { size: 14, weight: 800, fill: c, anchor: row[4] < 0 ? 'start' : row[4] > 0 ? 'end' : 'middle' });
    if (row[0] === 'mixed') { el('circle', { cx: tx(0), cy: y + 30, r: 9, fill: ORG }, mk); txt(mk, '結果在現在', tx(0) + 40, y + 8, { size: 13, weight: 800, fill: ORG }); el('path', { d: `M${tx(-1) + 12},${y + 22} Q${(tx(-1) + tx(0)) / 2},${y - 4} ${tx(0) - 12},${y + 22}`, fill: 'none', stroke: ORG, 'stroke-width': 2 }, mk); }
    fadeIn(mk, 1.6); y += 80;
    let yy = rowsAt(sv, [['句子', s0 || row[3], INK, INK], ['類型', `${row[0] === 'mixed' ? '混合' : '第 ' + row[0]} 類：${row[1]}`, INK, ORG], ['公式', row[2], INK, BLUE]].concat(!row[5] ? [['真正的意思（事實）', p.fact || (row[0] === '2' ? '現在其實不是這樣' : row[0] === '3' ? '過去其實沒有發生' : '過去沒發生，所以現在不是這樣'), INK, RED]] : []), 10, y, { k: 'cd:x', kx: 150, gap: 30, size: 15, begin: 2, stack: small || (s0.length > 40) });
    yy = noteAt(sv, p.note || '口訣：往過去退一格＝跟事實相反（現在→過去式、過去→had p.p.）', 10, yy + 4, small ? 350 : 700, 'cd:n');
    return fin(sv, small ? 380 : Wd + 20, yy + 6, 0, 0); };

  /* ======== 第八批：部分分式＋反拉普拉斯、CMOS 反相器 VTC、餘因子展開、明度階 ======== */
  /* 小型線性方程組（高斯消去，部分選主元） */
  const solveLin = (A, b) => { const n = b.length, M = A.map((r, i) => r.concat([b[i]])); for (let c = 0; c < n; c++) { let pv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[pv][c])) pv = r; [M[c], M[pv]] = [M[pv], M[c]]; const d = M[c][c] || 1e-300; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / d; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } } return M.map((r, i) => r[n] / (r[i] || 1e-300)); };
  const polyDiv = (n, d) => { n = n.slice(); const q = []; while (n.length >= d.length) { const c = n[0] / d[0]; q.push(c); for (let i = 0; i < d.length; i++) n[i] -= c * d[i]; n.shift(); } return { q: q.length ? q : [0], r: n.length ? n : [0] }; };
  /* ---------- partialfrac：部分分式展開＋反拉普拉斯（重根、共軛複根都會；係數由引擎解，f(t) 畫出來） ---------- */
  R.partialfrac = async p => {
    const sv = el('svg', {}), small = ph(), src = String(p.F || p.f || p.tf || p.expr || '(s+3)/((s+1)(s+2))'), tf = parseTF(src), d0 = tf.d[0], N = P.scale(tf.n, 1 / d0), D = P.scale(tf.d, 1 / d0), dv = polyDiv(N, D);
    const rts = P.roots(D), grp = []; rts.forEach(r => { if (r[1] < -1e-7) return; const g = grp.find(q => Math.hypot(q.r[0] - r[0], q.r[1] - r[1]) < 1e-4); if (g) g.m++; else grp.push({ r: r, m: 1 }); });
    const basis = []; grp.forEach(g => { if (Math.abs(g.r[1]) < 1e-7) for (let k = 1; k <= g.m; k++) basis.push({ t: 'r', p: g.r[0], k }); else { const a = -2 * g.r[0], b = g.r[0] * g.r[0] + g.r[1] * g.r[1]; basis.push({ t: 'cs', a, b, al: g.r[0], be: g.r[1] }, { t: 'c1', a, b, al: g.r[0], be: g.r[1] }); } });
    const ev = (bs, s) => bs.t === 'r' ? 1 / Math.pow(s - bs.p, bs.k) : (bs.t === 'cs' ? s : 1) / (s * s + bs.a * s + bs.b), rem = s => P.evalC(dv.r, [s, 0])[0] / P.evalC(D, [s, 0])[0];
    const pts = basis.map((_, i) => 0.37 + 1.71 * i + Math.max(0, ...rts.map(r => r[0])) + 0.5), co = basis.length ? solveLin(pts.map(s => basis.map(b => ev(b, s))), pts.map(rem)) : [];
    const cf = v => Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : f2(v), one = v => Math.abs(Math.abs(v) - 1) < 1e-6, ex = q => 'e' + (cf(q) === '1' ? '' : cf(q) === '-1' ? '⁻' : sup(cf(q))) + 'ᵗ', c1 = v => one(v) ? (v < 0 ? '−' : '') : cf(v), sgn = (v, first) => (v < 0 ? (first ? '−' : ' − ') : (first ? '' : ' + ')), pc = q => q === 0 ? 's' : `(s ${q > 0 ? '−' : '+'} ${cf(Math.abs(q))})`;
    const terms = [], lap = [], fns = []; let first = true;
    if (dv.q.length > 1 || Math.abs(dv.q[0]) > 1e-9) { terms.push((first ? '' : ' + ') + P.str(dv.q)); first = false; lap.push(dv.q.length === 1 ? `${cf(dv.q[0])}δ(t)` : 'δ 項'); }
    for (let i = 0; i < basis.length; i++) { const b = basis[i], c = co[i]; if (b.t === 'r') { if (Math.abs(c) < 1e-9) continue; const den = pc(b.p) + (b.k > 1 ? sup(b.k) : ''); terms.push(sgn(c, first) + `${cf(Math.abs(c))}/${den}`); first = false; const fac = [1, 1, 2, 6, 24][b.k - 1] || 1, cc = c / fac; lap.push(`${sgn(cc, lap.length === 0)}${!one(cc) || b.k === 1 && b.p === 0 ? cf(Math.abs(cc)) : ''}${b.k > 1 ? 't' + (b.k > 2 ? sup(b.k - 1) : '') : ''}${b.p !== 0 ? ex(b.p) : ''}`); fns.push(t => cc * Math.pow(t, b.k - 1) * Math.exp(b.p * t)); }
      else if (b.t === 'cs') { const A = c, B = co[i + 1], al = b.al, be = b.be, qd = `(s² ${b.a >= 0 ? '+' : '−'} ${cf(Math.abs(b.a))}s + ${cf(b.b)})`; terms.push(sgn(1, first) + `(${Math.abs(A) < 1e-9 ? '' : c1(A) + 's'}${Math.abs(B) < 1e-9 ? '' : (Math.abs(A) < 1e-9 ? (B < 0 ? '−' : '') : B < 0 ? ' − ' : ' + ') + cf(Math.abs(B))})/${qd}`); first = false; const sc = (B + A * al) / be; const tc = Math.abs(A) > 1e-9 ? `${c1(A)}cos ${cf(be)}t` : '', ts2 = Math.abs(sc) > 1e-9 ? `${tc ? (sc < 0 ? ' − ' : ' + ') : sc < 0 ? '−' : ''}${one(sc) ? '' : cf(Math.abs(sc))}sin ${cf(be)}t` : ''; lap.push(`${lap.length ? ' + ' : ''}${al !== 0 ? ex(al) : ''}${tc && ts2 && al !== 0 ? '[' + tc + ts2 + ']' : tc + ts2}`); fns.push(t => Math.exp(al * t) * (A * Math.cos(be * t) + sc * Math.sin(be * t))); i++; } }
    const fs = t => fns.reduce((a, f) => a + f(t), 0), pr = q => q.replace(/\^(\d)/g, (_, e) => sup(e)).replace(/\*/g, '·');
    let y = 30; const W = small ? 350 : 820, top = el('g', { 'data-k': 'pf2:F' }, sv); txt(top, 'F(s) = ' + pr(src.replace(/^[A-Za-z]+\(s\)\s*=\s*/, '')), 10, y, { size: 19, weight: 800, anchor: 'start' }); fadeIn(top, .1);
    y += 36; T(sv, '極點：' + grp.map(g => (Math.abs(g.r[1]) < 1e-7 ? cf(g.r[0]) : `${cf(g.r[0])} ± j${cf(g.r[1])}`) + (g.m > 1 ? `（${g.m} 重根）` : '')).join('、'), 10, y, { size: 15, weight: 700, fill: PUR, anchor: 'start', k: 'pf2:p', begin: .5 });
    y += 40; const exS = 'F(s) = ' + terms.join(''), lines = G.wrap(exS, 18, W); lines.forEach((l, i) => T(sv, l, 10, y + i * 28, { size: 18, weight: 800, fill: BLUE, anchor: 'start', k: 'pf2:e' + i, begin: 1 + i * .2 })); y += lines.length * 28 + 10;
    const simple = basis.find(b => b.t === 'r' && b.k === 1 && !grp.find(g => Math.abs(g.r[0] - b.p) < 1e-6 && g.m > 1));
    if (simple) { const dD = P.add(D.map((c, i) => c * (D.length - 1 - i)).slice(0, -1), [0]), r0 = P.evalC(dv.r, [simple.p, 0])[0] / P.evalC(dD, [simple.p, 0])[0]; T(sv, `例：s = ${cf(simple.p)} 這項用遮蓋法：把 ${pc(simple.p)} 蓋掉、代 s = ${cf(simple.p)} → ${cf(r0)}`, 10, y, { size: 14, weight: 700, fill: SUB, anchor: 'start', k: 'pf2:cv', begin: 1.6 }); y += 30; }
    const ll = G.wrap('f(t) = ' + (lap.join('') || '0') + '（t ≥ 0）', 18, W); ll.forEach((l, i) => T(sv, l, 10, y + i * 28, { size: 18, weight: 800, fill: GRN, anchor: 'start', k: 'pf2:L' + i, begin: 2 + i * .2 })); y += ll.length * 28 + 10;
    if (fns.length) { const sl = Math.min(...grp.map(g => Math.abs(g.r[0])).filter(v => v > 1e-6)), Tm = Math.min(30, isFinite(sl) ? 5 / sl : 10), ts = Array.from({ length: 201 }, (_, i) => Tm * i / 200), vs = ts.map(fs), lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), pd = (hi - lo) * .12 || 1;
      const A = axes(sv, { x: 60, y: y + 10, w: small ? 280 : 420, h: 150, xr: [0, Tm], yr: [lo - pd, hi + pd], k: 'pf2', zero: true, xticks: niceTicks(0, Tm, 5), yticks: niceTicks(lo - pd, hi + pd, 4), xl: 't', yl: 'f(t)' }); fadeIn(A.g, 2.2);
      const cv = el('path', { d: pathD(ts.map((t, i) => [A.X(t), A.Y(vs[i])])), fill: 'none', stroke: GRN, 'stroke-width': 3, 'data-k': 'pf2:c' }, sv); drawIn(cv, 2.4, 1.2); y += 218; }
    y = noteAt(sv, p.note || '每個極點對應一種時間行為：實數負極點→指數衰減，重根→多一個 t，共軛複根→振盪；極點越靠左衰減越快', 10, y + 4, W, 'pf2:n');
    return fin(sv, small ? 380 : W + 20, y + 6, 0, 0); };

  /* ---------- inverter：CMOS 反相器電壓轉移曲線（平方律模型逐點解 Vout；VIL、VIH、VM、雜訊邊限 NML、NMH 由引擎算） ---------- */
  R.inverter = async p => {
    const sv = el('svg', {}), small = ph(), VDD = num(p.VDD || 5), Vtn = num(p.Vtn || 1), Vtp = Math.abs(num(p.Vtp || 1)), r = num(p.ratio || p.r || 1);
    const In = (vi, vo) => { const ov = vi - Vtn; if (ov <= 0) return 0; return vo >= ov ? ov * ov / 2 : ov * vo - vo * vo / 2; }, Ip = (vi, vo) => { const ov = VDD - vi - Vtp, vsd = VDD - vo; if (ov <= 0) return 0; return r * (vsd >= ov ? ov * ov / 2 : ov * vsd - vsd * vsd / 2); };
    const vout = vi => { let a = 0, b = VDD; for (let k = 0; k < 80; k++) { const m = (a + b) / 2; if (In(vi, m) - Ip(vi, m) > 0) b = m; else a = m; } return (a + b) / 2; };
    const n = 2000, xs = Array.from({ length: n + 1 }, (_, i) => VDD * i / n), ys = xs.map(vout); let VIL = null, VIH = null, VM = null;
    for (let i = 1; i < n; i++) { const s = (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1]); if (VIL == null && s <= -1) VIL = xs[i]; if (VIL != null && VIH == null && s > -1 && xs[i] > VIL) VIH = xs[i]; if (VM == null && ys[i] <= xs[i]) { const d0 = ys[i - 1] - xs[i - 1], d1 = ys[i] - xs[i]; VM = xs[i - 1] + (xs[i] - xs[i - 1]) * d0 / (d0 - d1 || 1); } }
    const gx = 70, gy = 30, gw = small ? 260 : 320, gh = 260, A = axes(sv, { x: gx, y: gy, w: gw, h: gh, xr: [0, VDD], yr: [0, VDD * 1.05], k: 'iv', xticks: niceTicks(0, VDD, 5), yticks: niceTicks(0, VDD, 5), xl: 'Vin（V）', yl: 'Vout（V）' });
    const dg = el('line', { x1: A.X(0), y1: A.Y(0), x2: A.X(VDD), y2: A.Y(VDD), stroke: GRY, 'stroke-width': 1.2, 'stroke-dasharray': '5 4', 'data-k': 'iv:d' }, sv); fadeIn(dg, .2);
    const cv = el('path', { d: pathD(xs.map((x, i) => [A.X(x), A.Y(ys[i])])), fill: 'none', stroke: BLUE, 'stroke-width': 3.4, 'data-k': 'iv:c' }, sv); drawIn(cv, .3, 1.2);
    [[VIL, 'VIL', ORG], [VM, 'VM', PUR], [VIH, 'VIH', ORG]].forEach(([v, l, c], i) => { if (v == null) return; const g = el('g', { 'data-k': 'iv:m' + i }, sv); el('line', { x1: A.X(v), x2: A.X(v), y1: gy, y2: gy + gh, stroke: c, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, g); txt(g, l, A.X(v), gy - 8 - (i === 1 ? 14 : 0), { size: 13, weight: 800, fill: c }); fadeIn(g, 1.6 + i * .2); });
    const dot = el('circle', { r: 6, fill: RED, 'data-k': 'iv:dot' }, sv); el('animateMotion', { path: pathD(xs.map((x, i) => [A.X(x), A.Y(ys[i])])), dur: '4s', begin: '2.4s', repeatCount: 'indefinite' }, dot); fadeIn(dot, 2.4);
    const NML = VIL, NMH = VDD - VIH, rx = small ? 20 : gx + gw + 40, ry = small ? gy + gh + 60 : gy + 10;
    let yy = rowsAt(sv, [['VDD、Vtn、|Vtp|、kp/kn', `${f2(VDD)} V、${f2(Vtn)} V、${f2(Vtp)} V、${f2(r)}`, INK, INK], ['VIL（斜率 −1）', `= ${f2(VIL)} V`, INK, ORG], ['VIH（斜率 −1）', `= ${f2(VIH)} V`, INK, ORG], ['切換點 VM（Vin = Vout）', `= ${f2(VM)} V${Math.abs(VM - VDD / 2) < .02 ? '（對稱：剛好 VDD/2）' : ''}`, INK, PUR], ['雜訊邊限 NML = VIL − 0', `= ${f2(NML)} V`, INK, GRN], ['NMH = VDD − VIH', `= ${f2(NMH)} V`, INK, GRN]], rx, ry, { k: 'iv:r', kx: 220, gap: 30, size: 15, begin: 2, stack: true });
    yy = noteAt(sv, p.note || '輸入低 → PMOS 導通把輸出拉到 VDD；輸入高 → NMOS 導通拉到 0；中間那段兩顆都在飽和區，增益最大。kp/kn 變大 → VM 往右移', rx, yy + 4, small ? 340 : 360, 'iv:n');
    return fin(sv, small ? 380 : rx + 380, Math.max(gy + gh + 50, yy + 6), 0, 0); };

  /* ---------- cofactor：行列式餘因子展開（沿第一列；劃掉列與行、正負號棋盤、子行列式值、總和全由引擎算，分數精確） ---------- */
  const detN = M => { const n = M.length; if (n === 1) return M[0][0]; if (n === 2) return M[0][0] * M[1][1] - M[0][1] * M[1][0]; let s = 0; for (let j = 0; j < n; j++) s += (j % 2 ? -1 : 1) * M[0][j] * detN(M.slice(1).map(r => r.filter((_, k) => k !== j))); return s; };
  R.cofactor = async p => {
    const sv = el('svg', {}), small = ph(), M = (Array.isArray(p.matrix || p.rows || p.m) ? (p.matrix || p.rows || p.m) : [[2, 1, 3], [0, -1, 4], [1, 2, 0]]).map(r => arr(r).map(num)), n = M.length, row = Math.max(0, Math.min(n - 1, (p.row || 1) - 1));
    const cs = small ? 34 : 44, bx = 20, by = 40, mat = (g, x, y, A, hi) => { A.forEach((r, i) => r.forEach((v, j) => txt(g, f2(v), x + cs * (j + .5), y + cs * (i + .7), { size: 18, weight: 700, fill: hi && hi(i, j) || INK }))); const h = cs * A.length, w = cs * A[0].length; el('path', { d: `M${x + 6},${y} h-6 v${h} h6 M${x + w - 6},${y} h6 v${h} h-6`, fill: 'none', stroke: INK, 'stroke-width': 2 }, g); };
    const g0 = el('g', { 'data-k': 'cf:A' }, sv); txt(g0, 'det A =', bx, by + cs * n / 2 + 6, { size: 17, weight: 800, anchor: 'start' }); mat(g0, bx + 70, by, M, (i, j) => i === row ? ORG : null); fadeIn(g0, .1);
    const sg = el('g', { 'data-k': 'cf:sg' }, sv), sx = bx + 70 + cs * n + 50; txt(sg, '正負號', sx + cs * n / 2, by - 10, { size: 13, weight: 700, fill: SUB }); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) txt(sg, (i + j) % 2 ? '−' : '+', sx + cs * (j + .5), by + cs * (i + .7), { size: 18, weight: 800, fill: i === row ? ORG : SUB }); fadeIn(sg, .6);
    let y = by + cs * n + 40, tot = 0; const parts = [], cols = small ? 1 : Math.min(n, 3), cw = small ? 340 : 280;
    for (let j = 0; j < n; j++) { const mn = M.filter((_, i) => i !== row).map(r => r.filter((_, k) => k !== j)), dm = detN(mn), s = (row + j) % 2 ? -1 : 1, term = s * M[row][j] * dm; tot += term; parts.push(term);
      const ox = bx + (j % cols) * cw, oy = y + Math.floor(j / cols) * (cs * (n - 1) + 70), g = el('g', { 'data-k': 'cf:t' + j }, sv);
      txt(g, `${s > 0 ? '+' : '−'} ${f2(M[row][j])} ×`, ox, oy + cs * (n - 1) / 2 + 6, { size: 16, weight: 800, anchor: 'start', fill: ORG });
      const mx = ox + 74; if (n > 1) mat(g, mx, oy, mn); txt(g, `= ${f2(term)}`, mx + cs * (n - 1) / 2, oy + cs * (n - 1) + 24, { size: 15, weight: 800, fill: BLUE });
      fadeIn(g, 1.2 + j * .7);
      const st = el('g', { 'data-k': 'cf:x' + j }, sv); el('line', { x1: bx + 70, x2: bx + 70 + cs * n, y1: by + cs * (row + .5), y2: by + cs * (row + .5), stroke: RED, 'stroke-width': 2.4, opacity: .7 }, st); el('line', { x1: bx + 70 + cs * (j + .5), x2: bx + 70 + cs * (j + .5), y1: by, y2: by + cs * n, stroke: RED, 'stroke-width': 2.4, opacity: .7 }, st);
      st.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', values: '0;1;1;0', keyTimes: '0;.1;.85;1', begin: (1.2 + j * .7).toFixed(2) + 's', dur: '.7s', fill: 'freeze' }, st); }
    y += Math.ceil(n / cols) * (cs * (n - 1) + 70) + 10;
    let yy = rowsAt(sv, [['加起來', parts.map((v, i) => (i ? (v < 0 ? ' − ' : ' + ') : (v < 0 ? '−' : '')) + f2(Math.abs(v))).join('') + ` = ${f2(tot)}`, INK, GRN], ['det A', `= ${f2(tot)}${Math.abs(tot) < 1e-9 ? '（= 0：不可逆、列向量線性相依）' : '（≠ 0：可逆）'}`, INK, Math.abs(tot) < 1e-9 ? RED : GRN]], bx, y, { k: 'cf:r', kx: 90, gap: 30, size: 16, begin: 1.2 + n * .7, stack: small });
    yy = noteAt(sv, p.note || '挑 0 最多的那一列（或行）展開最省事；每一項＝元素 × 正負號 × 劃掉同列同行後剩下的小行列式', bx, yy + 4, small ? 340 : 780, 'cf:n');
    return fin(sv, small ? 380 : Math.max(sx + cs * n + 30, bx + cols * cw), yy + 6, 0, 0); };

  /* ---------- valuescale：素描明度階（白到黑 N 階）＋立方體三個面對應明度，教「瞇眼看、先分大明暗」 ---------- */
  R.valuescale = async p => {
    const sv = el('svg', {}), small = ph(), n = Math.max(3, Math.min(11, Math.round(num(p.steps || p.n || 9)))), W = small ? 340 : 640, sw = W / n, y0 = 40, gy = v => { const c = Math.round(245 - (245 - 25) * v); return `rgb(${c},${c},${c})`; };
    T(sv, `明度階（${n} 階：1 最亮 → ${n} 最暗）`, 10, 20, { size: 15, weight: 800, anchor: 'start', k: 'vs:t', begin: .1 });
    for (let i = 0; i < n; i++) { const g = el('g', { 'data-k': 'vs:s' + i }, sv), v = i / (n - 1); el('rect', { x: 10 + i * sw, y: y0, width: sw - 2, height: 56, fill: gy(v), stroke: '#999', 'stroke-width': .6 }, g); txt(g, String(i + 1), 10 + i * sw + sw / 2, y0 + 78, { size: 14, weight: 700, fill: '#555' }); fadeIn(g, .2 + i * .08); }
    const ix = k => 10 + (k - 1) * sw + sw / 2, cx = small ? 130 : 190, cy = 270, s = 90, lt = Math.round(n * .2) || 1, md = Math.round(n * .5), dk = Math.round(n * .8);
    const face = (pts, v, k, b) => { const f = el('polygon', { points: pts.map(q => q.join(',')).join(' '), fill: gy((v - 1) / (n - 1)), stroke: '#333', 'stroke-width': 1.4, 'data-k': k }, sv); fadeIn(f, b); return f; };
    const top = [[cx, cy - s], [cx + s, cy - s * .55], [cx, cy - s * .1], [cx - s, cy - s * .55]], left = [[cx - s, cy - s * .55], [cx, cy - s * .1], [cx, cy + s * .9], [cx - s, cy + s * .45]], right = [[cx, cy - s * .1], [cx + s, cy - s * .55], [cx + s, cy + s * .45], [cx, cy + s * .9]];
    const sh = el('polygon', { points: `${cx + s},${cy + s * .45} ${cx},${cy + s * .9} ${cx + s * 1.9},${cy + s * .75} ${cx + s * 2.3},${cy + s * .35}`, fill: gy(Math.min(1, (dk + 1) / (n - 1))), opacity: .85, 'data-k': 'vs:cast' }, sv); fadeIn(sh, 1.8);
    face(top, lt, 'vs:ft', 1.1); face(left, md, 'vs:fl', 1.3); face(right, dk, 'vs:fr', 1.5);
    const sun = el('g', { 'data-k': 'vs:sun' }, sv); el('circle', { cx: cx - s * 1.1, cy: cy - s * 1.35, r: 14, fill: '#f2c230', stroke: '#c99a00', 'stroke-width': 1.5 }, sun); arrow(sun, cx - s * .95, cy - s * 1.2, cx - s * .45, cy - s * .75, '#c99a00', 2.2); fadeIn(sun, .9);
    [[lt, top, '亮面'], [md, left, '灰面'], [dk, right, '暗面']].forEach(([v, f, l], i) => { const fx = f.reduce((a, q) => a + q[0], 0) / 4, fy = f.reduce((a, q) => a + q[1], 0) / 4, ln = el('path', { d: `M${ix(v)},${y0 + 86} L${fx},${fy}`, stroke: [ORG, BLUE, PUR][i], 'stroke-width': 1.6, 'stroke-dasharray': '4 3', fill: 'none', 'data-k': 'vs:l' + i }, sv); drawIn(ln, 2 + i * .3, .5); T(sv, `${l}＝${v} 階`, fx, fy + 5, { size: 13, weight: 800, fill: i === 2 ? '#fff' : '#222', k: 'vs:lb' + i, begin: 2.2 + i * .3 }); });
    T(sv, '投影＝最暗', cx + s * 1.6, cy + s * .62, { size: 13, weight: 800, fill: '#fff', k: 'vs:cl', begin: 2.4 });
    const rx = small ? 10 : cx + s * 2.5 + 20, ry = small ? cy + s + 40 : 190; let yy = ry;
    ['1. 瞇眼看：細節消失，只剩大塊明暗', '2. 先分兩大塊：受光（亮、灰）和背光（暗、投影）', '3. 同一面的明度要統一，別東一塊西一塊', '4. 交界線最暗、反光不能比亮面亮'].forEach((t, i) => { yy = noteAt(sv, t, rx, yy, small ? 340 : W - rx + 10, 'vs:n' + i) + 6; });
    paper(sv, small ? 360 : W + 10, Math.max(cy + s + 20, yy), 0, 0);
    return fin(sv, small ? 360 : W + 10, Math.max(cy + s + 20, yy), 0, 0); };

  /* ---------- ask：老師出的題目，直接當畫面裡的一塊面板（12/20 Richard：不要浮動的問題卡，題目要畫在畫面上，其他東西縮小讓位） ---------- */
  R.ask = async p => {
    const sv = el('svg', {}), small = ph(), q = String(p.q || p.text || p.question || '').trim() || '（題目）', FS = small ? 22 : 28, lab = String(p.label || '題目'), one = W(q, FS) * 1.05;
    /* 卡片寬度跟著題目長度：短題目一行剛好、長題目折成兩三行的方塊。以前一律 960 寬，和圖並排時整張被縮到看不清楚，前面的圖還被收掉 */
    const W0 = small ? 360 : Math.min(860, Math.max(one <= 460 ? Math.max(360, one + 160) : Math.max(500, Math.sqrt(one * FS * 4.6) + 150), 36 + arr(p.choices || p.options || p.opts).slice(0, 6).reduce((q, c) => q + 78 + W(String(c && typeof c === 'object' ? c.label ?? c.text ?? c.t ?? '' : c), 23), 0)));   /* 選項排得下一列就排一列 */
    const lines = G.wrap(q, FS, W0 - 150), h1 = lines.length * FS * 1.45 + 44;
    /* 選項（choices）：以前寫了也不會出現，學生不知道有哪些可以選 */
    const CH = arr(p.choices || p.options || p.opts).map(c => String(c && typeof c === 'object' ? c.label ?? c.text ?? c.t ?? '' : c).replace(/^\s*[（(]?[A-Ha-h][).）、．]\s*/, '')).filter(Boolean).slice(0, 6), cf = small ? 19 : 23, cp = []; let cx = 24, cy = h1 - 4; CH.forEach((c, i) => { const w = Math.min(W0 - 48, W(c, cf) + 66); if (cx > 24 && cx + w > W0 - 20) { cx = 24; cy += cf + 34; } cp.push([c, i, cx, cy, w]); cx += w + 12; }); const h = CH.length ? cy + cf + 44 : h1;
    const g = el('g', { 'data-k': 'ask:b' }, sv); el('rect', { x: 0, y: 0, width: W0, height: h, rx: 18, fill: soft(ORG, .1), stroke: ORG, 'stroke-width': 2.5 }, g);
    el('rect', { x: 22, y: h1 / 2 < 60 ? h1 / 2 - 20 : 24, width: 84, height: 40, rx: 10, fill: ORG }, g); txt(g, lab, 64, h1 / 2 < 60 ? h1 / 2 + 7 : 51, { size: 21, weight: 800, fill: '#fff' });
    lines.forEach((l, i) => txt(g, l, 128, 22 + FS * 1.12 + i * FS * 1.45, { size: FS, weight: 800, anchor: 'start', k: 'ask:l' + i }));
    cp.forEach(([c, i, x, y, w]) => { const u = el('g', { 'data-k': 'ask:c' + i }, g), hh = cf + 22; el('rect', { x, y, width: w, height: hh, rx: hh / 2, fill: '#fff', stroke: soft(ORG, .45), 'stroke-width': 1.5 }, u); el('circle', { cx: x + hh / 2, cy: y + hh / 2, r: hh / 2 - 6, fill: soft(ORG, .2) }, u); txt(u, 'ABCDEF'[i], x + hh / 2, y + hh / 2, { size: cf - 4, weight: 800, fill: ORG, base: 'central' }); txt(u, c, x + hh + 6, y + hh / 2, { size: cf, weight: 600, anchor: 'start', base: 'central' }); });
    g.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: '0s', dur: '.35s', fill: 'freeze' }, g);
    el('animateTransform', { attributeName: 'transform', type: 'translate', from: '0 14', to: '0 0', begin: '0s', dur: '.45s', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.2 .8 .2 1' }, g);
    const pl = el('rect', { x: 0, y: 0, width: W0, height: h, rx: 18, fill: 'none', stroke: ORG, 'stroke-width': 2.5, opacity: 0 }, sv); el('animate', { attributeName: 'opacity', values: '0;.8;0', begin: '.5s', dur: '1.6s', repeatCount: '2' }, pl);
    sv.dataset.cap = 1.05; sv.dataset.bare = 1;   /* 和別的圖並排時不要被放得比主圖的字還大（12/22 抓 bug B40） */ return fin(sv, W0, h, 0, 0); };

  /* ======== 老師常寫、以前沒有的種類（12/22）：畫不出結構時只剩一串圓點，或只剩標題 ======== */
  const nm2 = x => x && typeof x === 'object' ? String(x.label ?? x.name ?? x.title ?? x.text ?? x.t ?? '') : String(x ?? '');
  /* 數列：一格一格，上面用小拱橋標每一步差多少 */
  R.progression = R.sequence_numbers = R.number_sequence = R.numseq = async p => { const L = arr(p.items || p.terms || p.values || p.numbers).map(nm2), sv = el('svg', {}), n = L.length, fz = 30, cw = Math.max(72, ...L.map(t => W(t, fz) + 34)), gp = 34, X = i => i * (cw + gp), nums = L.map(Number), D = p.diff ?? p.d ?? p.ratio ?? p.step, dt = i => D != null ? (Array.isArray(D) ? D[i] : typeof D === 'number' ? (p.ratio != null ? '×' : D >= 0 ? '+' : '') + D : D) : isFinite(nums[i + 1] - nums[i]) ? (nums[i + 1] - nums[i] >= 0 ? '+' : '−') + Math.abs(+(nums[i + 1] - nums[i]).toFixed(4)) : '', mk = G.marker(sv, ORG);
    L.forEach((t, i) => { const g = el('g', { 'data-k': 'pg' + i }, sv); el('rect', { x: X(i), y: 0, width: cw, height: 66, rx: 16, fill: soft(BLUE, .1), stroke: soft(BLUE, .38), 'stroke-width': 1.8 }, g); txt(g, t, X(i) + cw / 2, 34, { size: fz, weight: 750, base: 'central' }); if (p.index !== false) txt(g, 'a' + '₀₁₂₃₄₅₆₇₈₉'[(i + 1) % 10], X(i) + cw / 2, 94, { size: 18, fill: SUB });
      if (i < n - 1) { const a = X(i) + cw / 2 + 8, b = X(i + 1) + cw / 2 - 8, h = el('g', { 'data-k': 'pd' + i }, sv); el('path', { d: `M${a},-8 Q${(a + b) / 2},-44 ${b},-10`, fill: 'none', stroke: ORG, 'stroke-width': 2.4, 'marker-end': mk }, h); txt(h, String(dt(i) ?? ''), (a + b) / 2, -40, { size: 21, weight: 800, fill: ORG }); fadeIn(h, .3 + i * .25); } }); sv.dataset.minf = '20'; return sv; };
  /* 色票：真的把顏色塗出來 */
  R.palette = R.colors = R.swatches = R.color_palette = async p => { const C = arr(p.colors || p.items || p.swatches).map(c => c && typeof c === 'object' ? { c: c.color || c.hex || c.value, t: c.label || c.name } : { c, t: null }), T9 = arr(p.labels || p.names), sv = el('svg', { class: '' }), n = C.length, w = n > 5 ? 110 : 140, per = small9() ? 3 : 6; C.forEach((q, i) => { const x = i % per * (w + 18), y = Math.floor(i / per) * (w + 60), g = el('g', { 'data-k': 'sw' + i }, sv); el('rect', { x, y, width: w, height: w, rx: 22, fill: /^[a-z#(),.%\d\s]+$/i.test(String(q.c)) ? q.c : col(q.c, i), class: 'artc' }, g); el('path', { d: `M${x + 14},${y + 20} q4,-8 14,-8 h${w * .34}`, stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none', opacity: .35, class: 'artc' }, g); txt(g, String(q.t || T9[i] || q.c || ''), x + w / 2, y + w + 32, { size: 21, weight: 700 }); }); sv.dataset.minf = '19'; return sv; };
  const small9 = () => AW() < 760;
  /* 溫度計：玻璃管、紅色液柱升到讀數 */
  R.thermometer = R.temperature = async p => { const a = num(p.min ?? 0), b = p.max != null ? num(p.max) : 100, v = num(p.value ?? p.v ?? p.temp ?? 25), sv = el('svg', {}), H = 330, Y = t => H - 20 - (Math.max(a, Math.min(b, t)) - a) / ((b - a) || 1) * (H - 50), id = 'th' + Math.random().toString(36).slice(2, 7), df = el('defs', { class: 'artc' }, sv), gr = el('linearGradient', { id, x1: 0, x2: 1, y1: 0, y2: 0 }, df); [[0, '#c5352c'], [.4, '#f0695e'], [1, '#c5352c']].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, gr));
    const U = p.unit || '°C', g = el('g', { class: 'artc', 'data-k': 'th:b' }, sv); el('path', { d: `M-19,8 Q-19,-12 0,-12 Q19,-12 19,8 L19,${H - 8} A40,40 0 1 1 -19,${H - 8} Z`, fill: '#f3f7fb', stroke: '#a9b6c4', 'stroke-width': 3 }, g); el('circle', { cx: 0, cy: H + 26, r: 30, fill: `url(#${id})` }, g);
    const bar = el('rect', { x: -8, y: Y(v), width: 16, height: H + 16 - Y(v), rx: 8, fill: `url(#${id})`, 'data-k': 'th:v' }, g); el('animate', { attributeName: 'y', from: H, to: Y(v), begin: '0s', dur: '1.2s', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.2 .7 .2 1' }, bar); el('animate', { attributeName: 'height', from: 16, to: H + 16 - Y(v), begin: '0s', dur: '1.2s', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.2 .7 .2 1' }, bar); el('path', { d: `M-12,14 V${H - 20}`, stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: .7 }, g);
    for (let i = 0; i <= 10; i++) { const t = a + (b - a) * i / 10, y = Y(t), big = i % 2 === 0; el('line', { x1: 26, y1: y, x2: big ? 42 : 35, y2: y, stroke: SUB, 'stroke-width': big ? 2.2 : 1.4 }, sv); if (big) txt(sv, String(+t.toFixed(1)), 50, y, { size: 19, fill: SUB, anchor: 'start', base: 'central', k: 'th:t' + i }); }
    const y = Y(v); el('path', { d: `M104,${y} l17,-11 v22 z`, fill: RED, 'data-k': 'th:p' }, sv); txt(sv, String(v) + U, 138, y, { size: 48, weight: 850, anchor: 'start', base: 'central', fill: RED, k: 'th:n' }); if (p.label || p.title) txt(sv, String(p.label || p.title), 138, y + 44 > H + 40 ? y - 44 : y + 44, { size: 24, weight: 650, anchor: 'start', base: 'central', fill: SUB, k: 'th:l' }); sv.dataset.minf = '19'; return sv; };
  /* 幾張資料表並排（資料庫、比較兩組數據） */
  R.tables = async p => { const d = document.createElement('div'); d.style.cssText = `display:inline-flex;gap:${small9() ? 18 : 44}px;align-items:flex-start;${small9() ? 'flex-direction:column' : ''}`; for (const [i, t] of arr(p.items || p.tables).entries()) { const b = document.createElement('div'); if (t.title || t.name) { const h = document.createElement('div'); h.dataset.k = 'tbh' + i; h.style.cssText = `font-size:24px;font-weight:800;margin:0 0 8px 8px;color:${[BLUE, ORG, GRN][i % 3]}`; h.textContent = t.title || t.name; b.appendChild(h); } const q = await R.table({ ...t, kind: 'table', title: null, id: p.id }); q.querySelectorAll && q.querySelectorAll('[data-k]').forEach(e => { e.dataset.k = 'T' + i + e.dataset.k; }); b.appendChild(q); d.appendChild(b); } return d; };
  { const t0 = R.table; R.table = p => { const I = arr(p && (p.items || p.tables)); return I.length && I.every(t => t && typeof t === 'object' && Array.isArray(t.rows)) && !p.rows ? R.tables(p) : t0(p); }; }
  /* 改寫：上面原句、下面改好的句子，中間一支箭頭 */
  R.transform = R.rewrite = R.before_after = async p => { const A = nm2(p.from ?? p.before ?? p.a ?? p.left ?? arr(p.items)[0]), B = nm2(p.to ?? p.after ?? p.b ?? p.right ?? arr(p.items)[1]), lab = String(p.label || p.rule || p.how || ''), sv = el('svg', {}), fz = small9() ? 28 : 36, L1 = G.wrap(A, fz, Math.min(AW() - 40, 760)), L2 = G.wrap(B, fz, Math.min(AW() - 40, 760)), lh = fz * 1.4; let y = 0; const mk = G.marker(sv, ORG);
    L1.forEach((t, i) => { txt(sv, t, 0, y, { size: fz, weight: 600, fill: SUB, k: 'tf:a' + i }); y += lh; }); const y1 = y - lh * .55; const g = el('g', { 'data-k': 'tf:ar' }, sv); el('path', { d: `M0,${y1} v44`, stroke: ORG, 'stroke-width': 3.4, 'stroke-linecap': 'round', 'marker-end': mk }, g); if (lab) txt(g, lab, 18, y1 + 26, { size: 20, weight: 700, fill: ORG, anchor: 'start' }); y = y1 + 62 + fz; const g2 = el('g', { 'data-k': 'tf:b' }, sv); L2.forEach((t, i) => { txt(g2, t, 0, y, { size: fz, weight: 800, k: 'tf:b' + i }); y += lh; }); fadeIn(g2, .6); return sv; };
  /* 規則、定理：名字、式子、例子都要出現 */
  R.rule = R.theorem = R.law = R.principle = p => { const f = p.formula ?? p.tex ?? p.latex ?? p.eq ?? p.def ?? p.text ?? p.statement ?? ''; return R.card({ kind: 'card', id: p.id, term: String(p.title || p.name || p.term || p.label || f), def: String(p.title || p.name || p.term || p.label ? f : ''), points: arr(p.examples || p.items || p.points || p.example).map(nm2) }); };
  R.percent = R.percentage = p => R.gauge({ kind: 'gauge', id: p.id, style: 'dial', label: p.label || p.title || '', v: num(p.value ?? p.v ?? p.percent), min: 0, max: 100, unit: '%', color: p.color });
  /* 食物鏈：畫出動物，箭頭是能量往哪裡去 */
  R.food_chain = R.foodchain = p => { const I = arr(p.items || p.chain || p.nodes).map(nm2); return I.length > 1 && I.length < 7 ? R.scene({ kind: 'scene', id: p.id, items: I.map(label => ({ label })), arrows: I.slice(1).map((_, i) => ({ from: i, to: i + 1, label: p.arrow || (i ? '' : '被吃') })) }) : R.steps({ ...p, kind: 'steps' }); };

  /* ======== 安全網：元件畫出 NaN（參數看不懂）時，一次拿掉一個參數重畫，找到是哪個參數壞掉；
     重畫成功就在圖下方註明「某參數看不懂、改用預設」，都不行就丟錯讓分鏡改顯示文字，不會給學生看一張壞圖 ======== */
  const NETK = Object.keys(R).filter(k => !NET0.has(k));
  NETK.forEach(k => { const f0 = R[k]; if (typeof f0 !== 'function' || f0.__net) return;
    const bad = sv => !sv || /NaN|undefined|Infinity/.test(sv.outerHTML.replace(/data-k="[^"]*"/g, ''));   /* Infinity：電阻給 0 或負數、斜率 0 之類，畫出無限大的座標 */
    const w = async (p, ...rest) => { p = p && typeof p === 'object' ? p : {}; let sv = null; try { sv = await f0(p, ...rest); } catch (e) { sv = null; } if (!(sv instanceof Element)) { if (sv) return sv; } else if (!bad(sv)) return sv;
      for (const key of Object.keys(p).filter(x => x !== 'kind' && x !== 'note')) { const q = Object.assign({}, p); delete q[key]; let s2 = null; try { s2 = await f0(q, ...rest); } catch (e) { s2 = null; } if (s2 instanceof Element && !bad(s2)) { console.warn(k + '：參數 ' + key + ' = ' + JSON.stringify(p[key]).slice(0, 60) + ' 看不懂，改用預設'); try { SB.issues.push({ kind: 'param-drop', panel: p.id, msg: k + '.' + key }); } catch (e) { } return s2; }   /* 12/21：除錯字不畫在學生看的圖上（同地圖「找不到」的教訓），只寫主控台 */ }
      throw new Error(k + '：參數無法畫圖'); };
    w.__net = 1; R[k] = w; });

})();
