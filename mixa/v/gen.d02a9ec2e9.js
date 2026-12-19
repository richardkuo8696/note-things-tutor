/* MIX A 通用面板（任何科目都用得到的圖）＋深色模式
   Richard 12/20：手機深色模式畫板整片白、只出一張小文字卡（說「三個基本閘」卻沒畫）。根因：
   ① 分鏡只有「text」這種純文字卡可當萬用備案，沒有通用的圖可選 → 這裡補上 7 種任何科目都能用的圖：
      bars（數量比較）、compare（兩三樣東西對照）、steps（流程步驟）、venn（交集）、card（名詞卡）、pie（比例）、numline（數線／真實比例時間軸）
   ② 分鏡畫面只有白底一套顏色 → 深色模式時整個舞台反相成深色（色相保持），照片類圖片再反相回來；外層頁面告訴我們 App 的底色。
   畫法跟 sb.js 其他面板一樣：回傳 SVG，同一個東西給同一個 data-k（下一格會平滑變過去）；
   data-grow="y|x" 的長條會從底長出來、數值字會從舊數字數到新數字（sb.js 的轉場處理）。 */
(function () {
  const R = SB.R, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, par) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (par) par.appendChild(e); return e; };
  const txt = (par, s, x, y, o) => { o = o || {}; const t = el('text', { x, y, 'font-size': o.size || 22, fill: o.fill || INK, 'text-anchor': o.anchor || 'middle', 'font-weight': o.weight || null, 'data-k': o.k || null, 'dominant-baseline': o.base || null }, par); t.textContent = String(s == null ? '' : s); return t; };
  const INK = '#1d1d22', SUB = '#6b6b75', ACC = '#e0662b';
  const CN = { '紅': '#d1453b', '橘': '#e0662b', '橙': '#e0662b', '黃': '#d9a400', '綠': '#2e9d55', '青': '#1aa3a3', '藍': '#2f6fd6', '紫': '#8b4fc9', '灰': '#8a8a8a', '黑': '#1d1d22' };
  const PAL = ['#2f6fd6', '#e0662b', '#2e9d55', '#8b4fc9', '#1aa3a3', '#d9a400', '#d1453b', '#8a8a8a'];
  const col = (c, i) => { const s = String(c || '').replace(/色$/, ''); return CN[s] || (/^#|^rgb/.test(s) ? s : PAL[i % PAL.length]); };
  const soft = (hex, a) => { const m = String(hex).match(/^#([0-9a-f]{6})$/i); if (!m) return '#f1f1f4'; const n = parseInt(m[1], 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, k = a == null ? .14 : a; return `rgb(${Math.round(255 - (255 - r) * k)},${Math.round(255 - (255 - g) * k)},${Math.round(255 - (255 - b) * k)})`; };
  const W = (s, px) => [...String(s == null ? '' : s)].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .56), 0) * px;   // 估字寬
  const wrap = (s, px, maxW) => { const out = []; let line = ''; for (const ch of String(s == null ? '' : s)) { if (W(line + ch, px) > maxW && line) { out.push(line); line = ''; } line += ch; } if (line) out.push(line); return out; };
  /* 舞台可用寬度（手機上舞台較窄）：面板太寬會被迫縮小到字級底線以下、改成鏡頭推近只看一部分，所以寬的圖先照舞台寬度排 */
  const AW = () => { const st = document.getElementById('stage'); return Math.max(480, ((st && st.clientWidth) || 1280) - 100); };
  const num = v => { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[, ]/g, '')); return isFinite(n) ? n : 0; };
  const fmt = v => { const a = Math.abs(v); return (a >= 1000 || Number.isInteger(v)) ? Math.round(v).toLocaleString('en-US') : (+v.toPrecision(3)).toString(); };
  const arr = v => Array.isArray(v) ? v : v == null ? [] : [v];
  const items = v => arr(v).map((x, i) => typeof x === 'object' && x ? x : { label: String(x) });
  const marker = (sv, c) => { const id = 'gm' + Math.random().toString(36).slice(2, 8); let d = sv.querySelector('defs') || el('defs', {}, sv); const m = el('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse', markerUnits: 'strokeWidth' }, d); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m); return `url(#${id})`; };

  /* ---------- bars：數量比較（長條圖），比例由引擎算 ---------- */
  R.bars = async p => {
    const sv = el('svg', {}), L = items(p.items), hl = new Set(arr(p.hl).map(Number)), unit = p.unit ? String(p.unit) : '';
    const vals = L.map(it => num(it.v != null ? it.v : it.value)), mx = p.max != null ? num(p.max) : Math.max(...vals.map(Math.abs), 1e-9), hasNeg = vals.some(v => v < 0);
    if (String(p.dir || '') === 'h') {
      const lw = Math.max(60, ...L.map(it => W(it.label, 22))) + 16, BW = 420, bh = 40, gap = 20;
      L.forEach((it, i) => { const y = i * (bh + gap), v = vals[i], w = Math.max(3, Math.abs(v) / mx * BW), c = col(it.color, i), k = 'b:' + (it.id || it.label);
        txt(sv, it.label, lw - 16, y + bh / 2, { anchor: 'end', base: 'central', size: 22, k: 'bl:' + (it.id || it.label), weight: hl.has(i) ? 700 : null });
        el('rect', { x: lw, y, width: w, height: bh, rx: 8, fill: hl.size && !hl.has(i) ? soft(c, .45) : c, 'data-k': k, 'data-grow': 'x' }, sv);
        txt(sv, fmt(v) + unit, lw + w + 12, y + bh / 2, { anchor: 'start', base: 'central', size: 21, fill: hl.has(i) ? ACC : SUB, weight: 600, k: 'bv:' + (it.id || it.label) });
        if (it.note) txt(sv, it.note, lw + w + 12 + W(fmt(v) + unit, 21) + 14, y + bh / 2, { anchor: 'start', base: 'central', size: 18, fill: SUB, k: 'bn:' + (it.id || it.label) }); });
      el('line', { x1: lw, y1: -8, x2: lw, y2: L.length * (bh + gap) - gap + 8, stroke: '#9a9aa3', 'stroke-width': 2 }, sv);
    } else {
      const H = 280, bw = Math.max(56, Math.min(120, Math.max(...L.map(it => W(it.label, 21))) + 4)), gap = Math.max(26, bw * .45), base = hasNeg ? H * Math.max(...vals) / (Math.max(...vals) - Math.min(...vals) || 1) : H;
      const sc = hasNeg ? H / ((Math.max(...vals, 0) - Math.min(...vals, 0)) || 1) : H / mx;
      L.forEach((it, i) => { const x = i * (bw + gap), v = vals[i], h = Math.max(3, Math.abs(v) * sc), y = v >= 0 ? base - h : base, c = col(it.color, i), id = it.id || it.label;
        el('rect', { x, y, width: bw, height: h, rx: 8, fill: hl.size && !hl.has(i) ? soft(c, .45) : c, 'data-k': 'b:' + id, 'data-grow': v >= 0 ? 'y' : 'y-' }, sv);
        txt(sv, fmt(v) + unit, x + bw / 2, v >= 0 ? y - 12 : y + h + 26, { size: 21, weight: 600, fill: hl.has(i) ? ACC : SUB, k: 'bv:' + id });
        txt(sv, it.label, x + bw / 2, (hasNeg ? H : base) + 34, { size: 22, weight: hl.has(i) ? 700 : null, k: 'bl:' + id });
        if (it.note) txt(sv, it.note, x + bw / 2, (hasNeg ? H : base) + 62, { size: 18, fill: SUB, k: 'bn:' + id }); });
      el('line', { x1: -10, y1: base, x2: L.length * (bw + gap) - gap + 10, y2: base, stroke: '#9a9aa3', 'stroke-width': 2 }, sv);
    }
    if (p.title) txt(sv, p.title, 0, -44, { anchor: 'start', size: 20, fill: SUB, k: 'bt' });
    return sv;
  };

  /* ---------- compare：兩三樣東西並排對照（可加列名讓同一項對齊） ---------- */
  R.compare = async p => {
    const sv = el('svg', {}), C = items(p.cols || p.items), rows = arr(p.rows).map(String), hl = arr(p.hl).map(String);
    const n = Math.max(1, ...C.map(c => arr(c.items || c.points).length), rows.length), rl0 = rows.length ? Math.max(...rows.map(r => W(r, 20))) + 30 : 0, natural = Math.max(...C.map(c => Math.max(W(c.title, 26), ...arr(c.items || c.points).map(s => Math.min(W(s, 21), 300))))) + 40,
      cw = Math.max(170, Math.min(340, natural, (AW() - rl0 - 22 * (C.length - 1)) / Math.max(1, C.length))), rl = rows.length ? Math.max(...rows.map(r => W(r, 20))) + 30 : 0, gap = 22;
    const lines = C.map(c => arr(c.items || c.points).map(s => wrap(s, 21, cw - 36)));
    const rh = []; for (let r = 0; r < n; r++) rh.push(Math.max(1, ...lines.map(L => (L[r] || ['']).length)) * 30 + 26);
    const HH = 64; let y = HH + 14; const ys = rh.map(h => { const a = y; y += h + 8; return a; });
    C.forEach((c, i) => { const x = rl + i * (cw + gap), cc = col(c.color, i), id = c.id || c.title || i;
      el('rect', { x, y: 0, width: cw, height: y - 8 + 6, rx: 16, fill: soft(cc, .07), stroke: soft(cc, .35), 'stroke-width': 1.5, 'data-k': 'cmb:' + id }, sv);
      el('rect', { x, y: 0, width: cw, height: HH, rx: 16, fill: cc, 'data-k': 'cmh:' + id }, sv); el('rect', { x, y: HH - 16, width: cw, height: 16, fill: cc }, sv);
      txt(sv, c.title || '', x + cw / 2, HH / 2 + 1, { size: 26, weight: 700, fill: '#fff', base: 'central', k: 'cmt:' + id });
      lines[i].forEach((ls, r) => { const hot = hl.includes(i + ':' + r) || hl.includes(String(r)); const g = el('g', { 'data-k': 'cmi:' + id + ':' + r }, sv);
        if (hot) el('rect', { x: x + 8, y: ys[r] - 4, width: cw - 16, height: rh[r] - 10, rx: 10, fill: soft(ACC, .16) }, g);
        el('circle', { cx: x + 22, cy: ys[r] + 16, r: 4.5, fill: cc }, g);
        ls.forEach((s, j) => txt(g, s, x + 36, ys[r] + 23 + j * 30, { anchor: 'start', size: 21, weight: hot ? 700 : null })); }); });
    rows.forEach((r, i) => txt(sv, r, rl - 20, ys[i] + 23, { anchor: 'end', size: 20, fill: SUB, weight: 600, k: 'cmr:' + r }));
    if (C.length === 2 && p.vs !== false) { const x = rl + cw + gap / 2; el('circle', { cx: x, cy: HH / 2, r: 22, fill: '#fff', stroke: '#c9c9d0', 'stroke-width': 1.5 }, sv); txt(sv, 'vs', x, HH / 2 + 1, { size: 18, weight: 700, fill: SUB, base: 'central' }); }
    return sv;
  };

  /* ---------- steps：流程步驟（編號圓＋箭頭），hl＝現在講到第幾步（之前的會打勾變淡） ---------- */
  R.steps = async p => {
    const sv = el('svg', {}), L = items(p.items || p.steps), cur = p.hl == null ? -1 : num(p.hl), col0 = String(p.dir || '') === 'col' || L.length > 5 || L.length * 170 > AW();
    const R0 = 30, am = marker(sv, '#a5a5ad');
    if (!col0) { const cw = Math.max(150, Math.min(230, Math.max(...L.map(it => Math.min(W(it.label, 22), 210))) + 30));
      L.forEach((it, i) => { const cx = i * cw + cw / 2, st = i < cur ? 'done' : i === cur ? 'now' : 'todo', id = it.id || i; const g = el('g', { 'data-k': 'st:' + id }, sv);
        el('circle', { cx, cy: R0, r: R0, fill: st === 'now' ? ACC : st === 'done' ? '#e9e9ee' : '#fff', stroke: st === 'now' ? ACC : '#bdbdc5', 'stroke-width': 2.5 }, g);
        txt(g, st === 'done' ? '✓' : i + 1, cx, R0 + 1, { size: 24, weight: 700, base: 'central', fill: st === 'now' ? '#fff' : st === 'done' ? '#9a9aa3' : INK });
        wrap(it.label, 22, cw - 20).forEach((s, j) => txt(g, s, cx, R0 * 2 + 34 + j * 28, { size: 22, weight: st === 'now' ? 700 : null, fill: st === 'done' ? '#8a8a93' : INK }));
        if (it.note) wrap(it.note, 18, cw - 20).forEach((s, j) => txt(g, s, cx, R0 * 2 + 34 + (wrap(it.label, 22, cw - 20).length) * 28 + 4 + j * 24, { size: 18, fill: SUB }));
        if (i < L.length - 1) el('line', { x1: cx + R0 + 10, y1: R0, x2: cx + cw - R0 - 12, y2: R0, stroke: '#a5a5ad', 'stroke-width': 2.5, 'marker-end': am, 'data-k': 'sa:' + i }, sv); }); }
    else { const gy = 92;
      L.forEach((it, i) => { const cy = i * gy + R0, st = i < cur ? 'done' : i === cur ? 'now' : 'todo', id = it.id || i; const g = el('g', { 'data-k': 'st:' + id }, sv);
        el('circle', { cx: R0, cy, r: R0, fill: st === 'now' ? ACC : st === 'done' ? '#e9e9ee' : '#fff', stroke: st === 'now' ? ACC : '#bdbdc5', 'stroke-width': 2.5 }, g);
        txt(g, st === 'done' ? '✓' : i + 1, R0, cy + 1, { size: 24, weight: 700, base: 'central', fill: st === 'now' ? '#fff' : st === 'done' ? '#9a9aa3' : INK });
        txt(g, it.label, R0 * 2 + 22, it.note ? cy - 6 : cy + 1, { anchor: 'start', size: 23, weight: st === 'now' ? 700 : null, base: 'central', fill: st === 'done' ? '#8a8a93' : INK });
        if (it.note) txt(g, it.note, R0 * 2 + 22, cy + 22, { anchor: 'start', size: 18, fill: SUB, base: 'central' });
        if (i < L.length - 1) el('line', { x1: R0, y1: cy + R0 + 6, x2: R0, y2: cy + gy - R0 - 8, stroke: '#a5a5ad', 'stroke-width': 2.5, 'marker-end': am, 'data-k': 'sa:' + i }, sv); }); }
    return sv;
  };

  /* ---------- venn：兩三個集合的交集 ---------- */
  R.venn = async p => {
    const sv = el('svg', {}), S = items(p.sets).slice(0, 3), both = arr(p.both || p.common).map(String), hl = arr(p.hl).map(String), r = 170;
    const C = S.length === 3 ? [[-95, -60], [95, -60], [0, 100]] : [[-110, 0], [110, 0]];
    S.forEach((s, i) => { const c = col(s.color, i), [x, y] = C[i] || [0, 0], hot = hl.includes(String(i)) || hl.includes(s.label);
      el('circle', { cx: x, cy: y, r, fill: c, 'fill-opacity': hot ? .26 : .14, stroke: c, 'stroke-width': hot ? 4 : 2.5, 'data-k': 'vs:' + (s.id || s.label || i) }, sv);
      const lx = S.length === 3 ? x * 1.9 : x * 1.25, ly = S.length === 3 ? (y < 0 ? y - r - 8 : y + r + 34) : -r - 16;
      txt(sv, s.label || '', lx, ly, { size: 26, weight: 700, fill: c, k: 'vl:' + (s.id || s.label || i) });
      const own = arr(s.items).map(String), ox = S.length === 3 ? x * 1.35 : x * 1.45, oy = S.length === 3 ? y * 1.35 : 0;
      own.forEach((t, j) => txt(sv, t, ox, oy + (j - (own.length - 1) / 2) * 30, { size: 21, k: 'vi:' + i + ':' + t })); });
    const cy = S.length === 3 ? 0 : 0; both.forEach((t, j) => txt(sv, t, 0, cy + (j - (both.length - 1) / 2) * 30, { size: 21, weight: 700, k: 'vb:' + t }));
    return sv;
  };

  /* ---------- card：名詞／概念卡（大字名詞＋一句定義＋例子），取代只有幾行字的文字框 ---------- */
  R.card = async p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1), Wd = Math.max(340, Math.min(560, AW(), Math.max(W(term, 44) + (p.en ? W(p.en, 22) + 16 : 0) + 70, Math.min(W(p.def, 24), 470) + 70, ...arr(p.points).map(x => W(x, 22) + 90))));
    let y = 0; const g = el('g', {}, sv);
    el('rect', { x: 0, y: 0, width: 8, height: 10, rx: 4, fill: c, 'data-k': 'cdbar' }, g);
    const t1 = txt(g, term, 34, 50, { anchor: 'start', size: 44, weight: 800, k: 'cdt' }); y = 50;
    if (p.en) { txt(g, p.en, 34 + W(term, 44) + 16, 50, { anchor: 'start', size: 22, fill: SUB, k: 'cde' }); }
    y += 22; el('line', { x1: 34, y1: y, x2: Wd - 30, y2: y, stroke: '#e3e3e8', 'stroke-width': 2 }, g); y += 12;
    wrap(p.def || '', 24, Wd - 70).forEach((s, j) => { y += 36; txt(g, s, 34, y, { anchor: 'start', size: 24, k: 'cdd' + j }); });
    arr(p.points).forEach((s, j) => { y += 36; el('circle', { cx: 42, cy: y - 8, r: 4.5, fill: c }, g); txt(g, s, 58, y, { anchor: 'start', size: 22, k: 'cdp' + j }); });
    if (p.eg) { y += 18; const ls = wrap(p.eg, 20, Wd - 90); el('rect', { x: 30, y: y, width: Wd - 60, height: ls.length * 30 + 22, rx: 10, fill: soft(c, .12), 'data-k': 'cdeg' }, g); ls.forEach((s, j) => txt(g, s, 46, y + 32 + j * 30, { anchor: 'start', size: 20, fill: '#45454d', k: 'cdg' + j })); y += ls.length * 30 + 22; }
    g.querySelector('rect').setAttribute('height', y + 20);
    return sv;
  };

  /* ---------- pie：比例（圓餅／甜甜圈），百分比由引擎算 ---------- */
  R.pie = async p => {
    const sv = el('svg', {}), L = items(p.items), vals = L.map(it => Math.max(0, num(it.v != null ? it.v : it.value))), tot = vals.reduce((a, b) => a + b, 0) || 1, hl = new Set(arr(p.hl).map(Number));
    const r = 150, ri = p.donut === false ? 0 : 78; let a = -Math.PI / 2;
    const arc = (a0, a1, R1, R0) => { const lg = a1 - a0 > Math.PI ? 1 : 0, P = (R, t) => [R * Math.cos(t), R * Math.sin(t)]; const [x0, y0] = P(R1, a0), [x1, y1] = P(R1, a1); if (!R0) return `M0,0 L${x0},${y0} A${R1},${R1} 0 ${lg} 1 ${x1},${y1} Z`; const [x2, y2] = P(R0, a1), [x3, y3] = P(R0, a0); return `M${x0},${y0} A${R1},${R1} 0 ${lg} 1 ${x1},${y1} L${x2},${y2} A${R0},${R0} 0 ${lg} 0 ${x3},${y3} Z`; };
    const labs = [];
    L.forEach((it, i) => { const f = vals[i] / tot, a1 = a + f * Math.PI * 2 - (L.length > 1 ? .012 : 0), c = col(it.color, i), mid = (a + a1) / 2, pop = hl.has(i) ? 12 : 0, id = it.id || it.label;
      const g = el('g', { 'data-k': 'pg:' + id, transform: pop ? `translate(${pop * Math.cos(mid)},${pop * Math.sin(mid)})` : null }, sv);
      el('path', { d: arc(a, Math.max(a + .001, a1), r, ri), fill: hl.size && !hl.has(i) ? soft(c, .5) : c, 'data-k': 'ps:' + id }, g);
      labs.push({ it, i, mid, f, id }); a += f * Math.PI * 2; });
    labs.forEach(({ it, i, mid, f, id }) => { const side = Math.cos(mid) >= 0 ? 1 : -1, x0 = (r + 6) * Math.cos(mid), y0 = (r + 6) * Math.sin(mid), x1 = (r + 30) * Math.cos(mid), y1 = (r + 30) * Math.sin(mid), x2 = x1 + side * 22;
      el('path', { d: `M${x0},${y0} L${x1},${y1} L${x2},${y1}`, stroke: '#a5a5ad', 'stroke-width': 1.6, fill: 'none' }, sv);
      const t = txt(sv, it.label, x2 + side * 8, y1 - 4, { anchor: side > 0 ? 'start' : 'end', size: 21, weight: hl.has(i) ? 700 : null, k: 'pl:' + id });
      txt(sv, (+(f * 100).toFixed(f < .1 ? 1 : 0)) + '%', x2 + side * 8, y1 + 22, { anchor: side > 0 ? 'start' : 'end', size: 19, fill: hl.has(i) ? ACC : SUB, weight: 600, k: 'pv:' + id }); });
    if (ri && p.center) txt(sv, p.center, 0, 2, { size: 24, weight: 700, base: 'central', k: 'pc' });
    sv.setAttribute('data-placelabels', '1'); return sv;
  };

  /* ---------- numline：數線／真實比例的時間軸（位置照數值算） ---------- */
  R.numline = async p => {
    const sv = el('svg', {}), a = num(p.from), b = num(p.to), Wd = Math.max(380, Math.min(900, num(p.width) || 720, AW() - 80)), X = v => (num(v) - a) / ((b - a) || 1) * Wd;
    const span = b - a, nice = x => { const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; }, st = p.step ? num(p.step) : nice(span / 10);
    const am = marker(sv, '#6b6b75');
    el('line', { x1: -14, y1: 0, x2: Wd + 22, y2: 0, stroke: '#6b6b75', 'stroke-width': 2.5, 'marker-end': am }, sv);
    for (let v = Math.ceil(a / st) * st, k = 0; v <= b + 1e-9 && k < 40; v += st, k++) { const x = X(v); el('line', { x1: x, y1: -8, x2: x, y2: 8, stroke: '#6b6b75', 'stroke-width': 2 }, sv); txt(sv, p.ticks && p.ticks[String(+v.toFixed(6))] != null ? p.ticks[String(+v.toFixed(6))] : fmt(+v.toFixed(6)), x, 36, { size: 18, fill: SUB }); }
    arr(p.range || p.ranges).forEach((g, i) => { const c = col(g.color, i), x0 = X(g.from), x1 = X(g.to), op = arr(g.open), id = g.id || g.label || i; const gg = el('g', { 'data-k': 'nr:' + id }, sv);
      el('rect', { x: Math.min(x0, x1), y: -40 - i * 34, width: Math.abs(x1 - x0), height: 10, rx: 5, fill: c, 'data-grow': 'x' }, gg);
      [[x0, op[0]], [x1, op[1]]].forEach(([x, o]) => el('circle', { cx: x, cy: -35 - i * 34, r: 8, fill: o ? '#fff' : c, stroke: c, 'stroke-width': 3 }, gg));
      if (g.label) txt(gg, g.label, (x0 + x1) / 2, -52 - i * 34, { size: 20, weight: 700, fill: c }); });
    arr(p.arrows).forEach((g, i) => { const x0 = X(g.from), x1 = X(g.to), y = -22 - (arr(p.range || p.ranges).length) * 34 - 40, c = col(g.color, i + 1), hgt = Math.min(70, Math.abs(x1 - x0) * .35 + 20); const gg = el('g', { 'data-k': 'na:' + (g.id || g.label || i) }, sv);
      el('path', { d: `M${x0},-6 Q${(x0 + x1) / 2},${-6 - hgt * 2} ${x1},-8`, fill: 'none', stroke: c, 'stroke-width': 2.8, 'marker-end': marker(sv, c) }, gg);
      if (g.label) txt(gg, g.label, (x0 + x1) / 2, -14 - hgt, { size: 20, weight: 700, fill: c }); });
    arr(p.marks || p.points).forEach((m, i) => { const x = X(m.x != null ? m.x : m.at), c = col(m.color, i + 1), id = m.id || m.label || i; const g = el('g', { 'data-k': 'nm:' + id }, sv);
      el('circle', { cx: x, cy: 0, r: 9, fill: c, stroke: '#fff', 'stroke-width': 2.5 }, g);
      if (m.label) txt(g, m.label, x, 70 + (i % 2) * 28, { size: 21, weight: 700, fill: c });
      if (m.note) txt(g, m.note, x, 96 + (i % 2) * 28, { size: 18, fill: SUB }); });
    sv.setAttribute('data-placelabels', '1'); return sv;
  };

  /* ---------- 深色模式：外層頁面告訴我們 App 的底色 ---------- */
  const css = document.createElement('style');
  css.textContent = 'html.dk,html.dk body{background:var(--dkbg,#1c1c1f)!important}' +
    'html.dk #stage{filter:invert(1) hue-rotate(180deg) contrast(var(--dkc,.78)) saturate(.92)}' +
    /* 照片、圖示圖片要再反相回來（不然人臉、地圖會變底片） */
    'html.dk #stage img,html.dk #stage image,html.dk #stage video{filter:saturate(1.087) contrast(var(--dki,1.28)) hue-rotate(180deg) invert(1)}' +
    'html.dk .panel{box-shadow:none!important;border-color:#dcdce2!important}';
  document.head.appendChild(css);
  function theme(m) { const d = document.documentElement; d.classList.toggle('dk', !!m.dark);
    if (m.dark) { const L = Math.min(.3, Math.max(.04, +m.lum || .11)); const c = 1 - 2 * L; d.style.setProperty('--dkc', c.toFixed(3)); d.style.setProperty('--dki', (1 / c).toFixed(3)); if (m.bg) d.style.setProperty('--dkbg', m.bg); } }
  addEventListener('message', ev => { const m = ev.data || {}; if (m.cmd === 'theme') theme(m); });
  try { const q = new URLSearchParams(location.search); if (q.get('dk') === '1') theme({ dark: 1, lum: +q.get('lum') || .11, bg: q.get('bg') || '' }); } catch (e) { }
})();
