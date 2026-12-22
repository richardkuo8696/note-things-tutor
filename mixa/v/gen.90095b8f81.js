/* MIX A 通用面板（任何科目都用得到的圖）＋深色模式
   Richard 12/20：手機深色模式畫板整片白、只出一張小文字卡（說「三個基本閘」卻沒畫）。根因：
   ① 分鏡只有「text」這種純文字卡可當萬用備案，沒有通用的圖可選 → 這裡補上 7 種任何科目都能用的圖：
      bars（數量比較）、compare（兩三樣東西對照）、steps（流程步驟）、venn（交集）、card（名詞卡）、pie（比例）、numline（數線／真實比例時間軸）
   ② 分鏡畫面只有白底一套顏色 → 深色模式時整個舞台反相成深色（色相保持），照片類圖片再反相回來；外層頁面告訴我們 App 的底色。
   畫法跟 sb.js 其他面板一樣：回傳 SVG，同一個東西給同一個 data-k（下一格會平滑變過去）；
   data-grow="y|x" 的長條會從底長出來、數值字會從舊數字數到新數字（sb.js 的轉場處理）。 */
(function () {
  window.__minfPct = .2;
  const R = SB.R, NS = 'http://www.w3.org/2000/svg', PRE_KINDS = new Set(Object.keys(SB.R));
  const el = (tag, a, par) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (par) par.appendChild(e); return e; };
  const txt = (par, s, x, y, o) => { o = o || {}; const t = el('text', { x, y, 'font-size': o.size || 22, fill: o.fill || INK, 'text-anchor': o.anchor || 'middle', 'font-weight': o.weight || null, 'data-k': o.k || null, 'dominant-baseline': o.base || null }, par); t.textContent = String(s == null ? '' : s); return t; };
  const INK = '#1d1d22', SUB = '#6b6b75', ACC = '#e0662b';
  const CN = { '紅': '#d1453b', '橘': '#e0662b', '橙': '#e0662b', '黃': '#d9a400', '綠': '#2e9d55', '青': '#1aa3a3', '藍': '#2f6fd6', '紫': '#8b4fc9', '灰': '#8a8a8a', '黑': '#1d1d22', red: '#d1453b', orange: '#e0662b', yellow: '#d9a400', gold: '#d9a400', green: '#2e9d55', teal: '#1aa3a3', cyan: '#1aa3a3', blue: '#2f6fd6', purple: '#8b4fc9', violet: '#8b4fc9', gray: '#8a8a8a', grey: '#8a8a8a', black: '#1d1d22', pink: '#d4508a', brown: '#9a6a3a' };
  /* 顏色名：模型常寫英文 gray／red，以前只認中文，英文名會被當成「沒指定」而換成色盤下一色（CLK 寫 gray 卻變藍） */
  const PAL = ['#2f6fd6', '#e0662b', '#2e9d55', '#8b4fc9', '#1aa3a3', '#d9a400', '#d1453b', '#8a8a8a'];
  const col = (c, i) => { const s = String(c || '').replace(/色$/, '').trim(); return CN[s] || CN[s.toLowerCase()] || (/^#|^rgb/.test(s) ? s : PAL[i % PAL.length]); };
  const soft = (hex, a) => { const m = String(hex).match(/^#([0-9a-f]{6})$/i); if (!m) return '#f1f1f4'; const n = parseInt(m[1], 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, k = a == null ? .14 : a; return `rgb(${Math.round(255 - (255 - r) * k)},${Math.round(255 - (255 - g) * k)},${Math.round(255 - (255 - b) * k)})`; };
  const W = (s, px) => [...String(s == null ? '' : s)].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .56), 0) * px;   // 估字寬
  /* 換行：標點不放行首、最後一行不只剩一個字（「亮」單獨一行很醜）、英文單字不從中間切 */
  /* 一個「字」＝連續的非中文、非空白字元（英文字、數字、算式 f⁻¹(b)=a 都不從中間斷） */
  const WD = /^[^\s\u2E80-\u9FFF\uFF00-\uFFEF]$/;
  const wrap = (s, px, maxW) => { const out = []; let line = ''; /* 「R = 1 kΩ」這種短算式不要從中間斷行（\u0001＝黏住的空格） */ const str = String(s == null ? '' : s).replace(/[A-Za-z0-9α-ωΑ-Ω₀-₉ₐ-ₜ_.%]{1,6} ?[=≈<>≤≥] ?-?[\d.]+(?: ?[A-Za-zμΩ°%/²³⁻¹·]{1,6})?/g, m => m.length <= 18 ? m.replace(/ /g, '\u0001') : m);
    for (const ch of str) { if (W(line + ch, px) > maxW && line) { if (/^[，。、；：！？）」』,.;:!?)]$/.test(ch)) { line += ch; continue; } const m = WD.test(line.slice(-1)) && WD.test(ch) ? line.match(/^(.*[\s\u2E80-\u9FFF\uFF00-\uFFEF])([^\s\u2E80-\u9FFF\uFF00-\uFFEF]+)$/) : null; if (m && m[1].trim()) { out.push(m[1].trimEnd()); line = m[2]; } else { out.push(line); line = ''; } } line += ch; }
    if (line) out.push(line);
    if (out.length > 1 && [...out[out.length - 1]].length === 1 && [...out[out.length - 2]].length >= 4) { const pv = [...out[out.length - 2]]; out[out.length - 1] = pv.pop() + out[out.length - 1]; out[out.length - 2] = pv.join(''); }
    return out.map(x => x.replace(/\u0001/g, ' ').trim()).filter(Boolean); };
  /* 舞台可用寬度（手機上舞台較窄）：面板太寬會被迫縮小到字級底線以下、改成鏡頭推近只看一部分，所以寬的圖先照舞台寬度排 */
  const AW = () => { const st = document.getElementById('stage'); return Math.max(480, ((st && st.clientWidth) || 1280) - 100); };
  /* 數字容錯：模型常寫 "2pi"、"π/4"、"1/2"、"√2"、"4.7k"、"10 kΩ"、"220 μF"、"5 mA"；以前 parseFloat 只取開頭數字（"2pi"→2、"1/2"→1、"10k"→10）畫錯也不報。
     M 與結尾的 m 不當倍率（0.1 M 是莫耳濃度、5 m 是公尺） */
  const SIK = { k: 1e3, K: 1e3, M: 1e6, G: 1e9, m: 1e-3, u: 1e-6, μ: 1e-6, µ: 1e-6, n: 1e-9, p: 1e-12 };
  const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const s = String(v == null ? '' : v).trim().replace(/,/g, '').replace(/−/g, '-');
    if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return +s;
    const si = s.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*([kKMGmuμµnp])\s*(Ω|ohm|F|H|A|V|W|Hz|s\b|$)/);
    if (si && !(si[3] === '' && (si[2] === 'M' || si[2] === 'm'))) return +si[1] * SIK[si[2]];
    if (/π|pi|sqrt|√|\d\s*\/\s*[\d(π√]|\^/i.test(s) && /^[-+\d\s.*/^()πpisqrt√]+$/i.test(s)) { try { const f = tgCompile(s.replace(/pi/gi, 'π').replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)').replace(/√/g, 'sqrt'), []), r = f(); if (isFinite(r)) return r; } catch (e) { } }
    const n = parseFloat(s.replace(/\s/g, '')); return isFinite(n) ? n : 0; };
  const fmt = v => { const a = Math.abs(v); return (a >= 1000 || Number.isInteger(v)) ? Math.round(v).toLocaleString('en-US') : (+v.toPrecision(3)).toString(); };
  const arr = v => Array.isArray(v) ? v : v == null ? [] : [v];
  /* 模型也會寫成 ["第 1 秒", 1]、["名稱", "說明"]（12/22 抓 bug B13：以前長條全是 0、標籤不見） */
  const items = v => arr(v).map((x, i) => Array.isArray(x) ? { label: String(x[0] == null ? '' : x[0]), ...(x[1] == null ? {} : typeof x[1] === 'number' || /^\s*[-−+]?[\d.,]+\s*%?\s*$/.test(x[1]) ? { v: num(String(x[1]).replace('%', '')), ...(x[2] != null ? { note: String(x[2]) } : {}) } : { note: String(x[1]) }) } : typeof x === 'object' && x ? (x.label == null && (x.t != null || x.text != null || x.name != null) ? { ...x, label: String(x.t != null ? x.t : x.text != null ? x.text : x.name) } : x) : { label: String(x) });
  const marker = (sv, c) => { const id = 'gm' + Math.random().toString(36).slice(2, 8); let d = sv.querySelector('defs') || el('defs', {}, sv); const m = el('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse', markerUnits: 'strokeWidth' }, d); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m); return `url(#${id})`; };

  /* 會一直動的小動畫（畫完才淡入，sb.js 的 data-late）：現在這一步的脈衝光圈、沿著路徑跑的小點 */
  const live = (sv, k) => el('g', { 'data-k': 'lv:' + k, 'data-late': 1, 'pointer-events': 'none' }, sv);
  const pulse = (g, x, y, r, c) => { const ci = el('circle', { cx: x, cy: y, r, fill: 'none', stroke: c || ACC, 'stroke-width': 3, opacity: 0 }, g);
    el('animate', { attributeName: 'r', values: `${r};${r + 16}`, dur: '1.8s', repeatCount: 'indefinite' }, ci); el('animate', { attributeName: 'opacity', values: '.55;0', dur: '1.8s', repeatCount: 'indefinite' }, ci); return ci; };
  const mover = (g, d, dur, c, begin, r) => { const ci = el('circle', { r: r || 5.5, fill: c || ACC, opacity: 0 }, g);
    el('animateMotion', { path: d, dur: dur + 's', begin: (begin || 0) + 's', repeatCount: 'indefinite', rotate: 'auto' }, ci);
    el('animate', { attributeName: 'opacity', values: '0;.9;.9;0', keyTimes: '0;.12;.85;1', dur: dur + 's', begin: (begin || 0) + 's', repeatCount: 'indefinite' }, ci); return ci; };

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
      const H = 280; let bw = Math.max(56, Math.min(120, Math.max(...L.map(it => W(it.label, 21))) + 4)), gap = Math.max(26, bw * .45); { const per = (AW() + 20) / L.length; if (bw + gap > per) { gap = Math.max(14, per * .3); bw = Math.max(34, per - gap); } }   /* 窄舞台（手機）：長條變細，不要整張被裁掉 */
      const base = hasNeg ? H * Math.max(...vals) / (Math.max(...vals) - Math.min(...vals) || 1) : H;
      const sc = hasNeg ? H / ((Math.max(...vals, 0) - Math.min(...vals, 0)) || 1) : H / mx;
      const uOnce = unit && Math.max(...vals.map(v => W(fmt(v) + unit, 21))) > bw + gap * .7;   /* 數字＋單位比長條寬（會跟隔壁疊）：單位只在左上寫一次 */
      if (uOnce) txt(sv, '單位：' + unit, -10, (hasNeg ? 0 : base - H) - 48, { anchor: 'start', size: 19, fill: SUB, k: 'bu' });
      L.forEach((it, i) => { const x = i * (bw + gap), v = vals[i], h = Math.max(3, Math.abs(v) * sc), y = v >= 0 ? base - h : base, c = col(it.color, i), id = it.id || it.label;
        el('rect', { x, y, width: bw, height: h, rx: 8, fill: hl.size && !hl.has(i) ? soft(c, .45) : c, 'data-k': 'b:' + id, 'data-grow': v >= 0 ? 'y' : 'y-' }, sv);
        txt(sv, fmt(v) + (uOnce ? '' : unit), x + bw / 2, v >= 0 ? y - 12 : y + h + 26, { size: 21, weight: 600, fill: hl.has(i) ? ACC : SUB, k: 'bv:' + id });
        txt(sv, it.label, x + bw / 2, (hasNeg ? H : base) + 34, { size: 22, weight: hl.has(i) ? 700 : null, k: 'bl:' + id });
        if (it.note) txt(sv, it.note, x + bw / 2, (hasNeg ? H : base) + 62, { size: 18, fill: SUB, k: 'bn:' + id }); });
      el('line', { x1: -10, y1: base, x2: L.length * (bw + gap) - gap + 10, y2: base, stroke: '#9a9aa3', 'stroke-width': 2 }, sv);
    }
    if (p.title) txt(sv, p.title, 0, -44, { anchor: 'start', size: 20, fill: SUB, k: 'bt' });
    return sv;
  };

  /* ---------- compare：兩三樣東西並排對照（可加列名讓同一項對齊） ---------- */
  R.compare = async p => {
    const sv = el('svg', {}), C = items(p.cols || p.items || [p.left, p.right, p.third].filter(Boolean)), rows = arr(p.rows).map(String), hl = arr(p.hl).map(String);
    const n = Math.max(1, ...C.map(c => arr(c.items || c.points).length), rows.length), rl0 = rows.length ? Math.max(...rows.map(r => W(r, 20))) + 30 : 0, natural = Math.max(...C.map(c => Math.max(W(c.title, 26), ...arr(c.items || c.points).map(s => Math.min(W(s, 21), 300))))) + 40,
      cw = Math.max(170, Math.min(340, natural, (AW() - rl0 - 22 * (C.length - 1)) / Math.max(1, C.length))), rl = rows.length ? Math.max(...rows.map(r => W(r, 20))) + 30 : 0, gap = 22;
    const lines = C.map(c => arr(c.items || c.points).map(s => wrap(s, 21, cw - 40)));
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
        if (st === 'now') pulse(live(sv, 'st' + id), cx, R0, R0);
        if (i < L.length - 1) el('line', { x1: cx + R0 + 10, y1: R0, x2: cx + cw - R0 - 12, y2: R0, stroke: '#a5a5ad', 'stroke-width': 2.5, 'marker-end': am, 'data-k': 'sa:' + i }, sv); }); }
    else { const gy = 92;
      L.forEach((it, i) => { const cy = i * gy + R0, st = i < cur ? 'done' : i === cur ? 'now' : 'todo', id = it.id || i; const g = el('g', { 'data-k': 'st:' + id }, sv);
        el('circle', { cx: R0, cy, r: R0, fill: st === 'now' ? ACC : st === 'done' ? '#e9e9ee' : '#fff', stroke: st === 'now' ? ACC : '#bdbdc5', 'stroke-width': 2.5 }, g);
        txt(g, st === 'done' ? '✓' : i + 1, R0, cy + 1, { size: 24, weight: 700, base: 'central', fill: st === 'now' ? '#fff' : st === 'done' ? '#9a9aa3' : INK });
        txt(g, it.label, R0 * 2 + 22, it.note ? cy - 6 : cy + 1, { anchor: 'start', size: 23, weight: st === 'now' ? 700 : null, base: 'central', fill: st === 'done' ? '#8a8a93' : INK });
        if (it.note) txt(g, it.note, R0 * 2 + 22, cy + 22, { anchor: 'start', size: 18, fill: SUB, base: 'central' });
        if (st === 'now') pulse(live(sv, 'st' + id), R0, cy, R0);
        if (i < L.length - 1) el('line', { x1: R0, y1: cy + R0 + 6, x2: R0, y2: cy + gy - R0 - 8, stroke: '#a5a5ad', 'stroke-width': 2.5, 'marker-end': am, 'data-k': 'sa:' + i }, sv); }); }
    return sv;
  };

  /* ---------- venn：兩三個集合的交集 ---------- */
  R.venn = async p => {
    /* 圓的大小跟內容走：字少就用小圓（整張圖小、字相對大），字多才放大；三圓的位置照半徑等比例 */
    const sv = el('svg', {}), S = items(p.sets).slice(0, 3), both = arr(p.both || p.common).map(String), hl = arr(p.hl).map(String), FS = 23;
    const wmax = Math.max(60, ...S.flatMap(s => arr(s.items).map(t => W(String(t), FS))), ...both.map(t => W(t, FS + 1)));
    const nmax = Math.max(1, ...S.map(s => arr(s.items).length), both.length), three = S.length === 3;
    const r = Math.round(Math.max(three ? 130 : 120, Math.min(200, Math.max((three ? 1.35 : 1.25) * wmax + 30, nmax * 34 + (three ? 70 : 40)))));
    const k = r / 170, C = three ? [[-95 * k, -60 * k], [95 * k, -60 * k], [0, 100 * k]] : [[-110 * k, 0], [110 * k, 0]];
    S.forEach((s, i) => { const c = col(s.color, i), [x, y] = C[i] || [0, 0], hot = hl.includes(String(i)) || hl.includes(s.label);
      el('circle', { cx: x, cy: y, r, fill: c, 'fill-opacity': hot ? .26 : .14, stroke: c, 'stroke-width': hot ? 4 : 2.5, 'data-k': 'vs:' + (s.id || s.label || i) }, sv);
      const lx = three ? x * 1.9 : x * 1.25, ly = three ? (y < 0 ? y - r - 10 : y + r + 36) : -r - 16;
      txt(sv, s.label || '', lx, ly, { size: 27, weight: 700, fill: c, k: 'vl:' + (s.id || s.label || i) });
      const own = arr(s.items).map(String), ox = three ? x * 1.4 : x * 1.5, oy = three ? y * 1.4 : 0;
      own.forEach((t, j) => txt(sv, t, ox, oy + (j - (own.length - 1) / 2) * 32, { size: FS, k: 'vi:' + i + ':' + t, base: 'central' })); });
    both.forEach((t, j) => txt(sv, t, 0, (j - (both.length - 1) / 2) * 32, { size: FS + 1, weight: 700, k: 'vb:' + t, base: 'central' }));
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
    /* 標籤：左右兩欄，照角度排好後由上往下推開（小切片擠在一起也不重疊），引線從切片拉到欄位 */
    const pct = f => { const v = f * 100; return (v >= 10 ? Math.round(v) : v >= 1 ? +v.toFixed(1) : v > 0 ? +v.toPrecision(2) : 0) + '%'; };
    const GAP = 50, cols = { 1: [], '-1': [] };
    labs.forEach(o => { o.side = Math.cos(o.mid) >= 0 ? 1 : -1; o.ty = (r + 30) * Math.sin(o.mid); cols[o.side].push(o); });
    /* 兩個方向一起推開（只往下推會讓擠在頂端的小切片把大切片的標籤推到很下面，引線橫切過圓） */
    Object.values(cols).forEach(L2 => { L2.sort((a, b) => a.ty - b.ty); for (let it = 0; it < 60; it++) { let moved = 0; for (let k = 1; k < L2.length; k++) { const d = L2[k - 1].ty + GAP - L2[k].ty; if (d > .5) { L2[k - 1].ty -= d / 2; L2[k].ty += d / 2; moved = 1; } } if (!moved) break; } });
    /* 引線：切片邊 → 往外到外圈 → 沿外圈繞到標籤高度（不切過別的切片）→ 水平到欄位；標籤在圓的上下方時繞到圓頂／圓底再直上直下 */
    labs.forEach(({ it, i, mid, f, id, side, ty }) => { const R2 = r + 26, xc = side * (r + 52), P = t => [R2 * Math.cos(t), R2 * Math.sin(t)];
      const inside = Math.abs(ty) < R2, tt = inside ? Math.atan2(ty, side * Math.sqrt(R2 * R2 - ty * ty)) : (ty < 0 ? -Math.PI / 2 : Math.PI / 2);
      let d = tt - mid; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const [x1, y1] = P(mid), [x2, y2] = P(mid + d), seg = Math.abs(d) > .02 ? ` A${R2},${R2} 0 0 ${d > 0 ? 1 : 0} ${x2},${y2}` : '';
      el('path', { d: `M${(r + 4) * Math.cos(mid)},${(r + 4) * Math.sin(mid)} L${x1},${y1}${seg}${inside ? '' : ` L${x2},${ty}`} L${xc},${ty}`, stroke: '#a5a5ad', 'stroke-width': 1.6, fill: 'none', 'stroke-linejoin': 'round', 'data-k': 'pk:' + id }, sv);
      txt(sv, it.label, xc + side * 8, ty - 4, { anchor: side > 0 ? 'start' : 'end', size: 21, weight: hl.has(i) ? 700 : null, k: 'pl:' + id });
      txt(sv, pct(f), xc + side * 8, ty + 21, { anchor: side > 0 ? 'start' : 'end', size: 19, fill: hl.has(i) ? ACC : SUB, weight: 600, k: 'pv:' + id }); });
    if (ri && p.center) txt(sv, p.center, 0, 2, { size: 24, weight: 700, base: 'central', k: 'pc' });
    return sv;
  };

  /* ---------- numline：數線／真實比例的時間軸（位置照數值算） ---------- */
  R.numline = async p => {
    p = { ...p }; if (p.from == null && p.min != null) p.from = p.min; if (p.to == null && p.max != null) p.to = p.max;   /* 別名：min/max、標記的 v/value 也接受 */
    p.marks = arr(p.marks || p.points).map(m => m && typeof m === 'object' ? { ...m, x: m.x != null ? m.x : m.at != null ? m.at : m.v != null ? m.v : m.value } : { x: m });
    if (p.from == null || p.to == null || num(p.from) === num(p.to)) { const xs = p.marks.map(m => num(m.x)).concat(arr(p.range || p.ranges).flatMap(g => [num(g.from), num(g.to)])), lo = Math.min(0, ...xs), hi = Math.max(1, ...xs), pad = Math.max(1, Math.ceil((hi - lo) * .15)); p.from = Math.floor(lo) - pad; p.to = Math.ceil(hi) + pad; }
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
      const nR = arr(p.range || p.ranges).length, yb = nR ? -(nR * 34 + 34) : -6;   /* 有區間時，跳躍弧從區間上方起跳（虛線落到數線），不要穿過區間條 */
      if (nR) [x0, x1].forEach(x => el('line', { x1: x, y1: -10, x2: x, y2: yb, stroke: c, 'stroke-width': 1.5, 'stroke-dasharray': '3 4', opacity: .7 }, gg));
      el('path', { d: `M${x0},${yb} Q${(x0 + x1) / 2},${yb - hgt * 2} ${x1},${yb - 2}`, fill: 'none', stroke: c, 'stroke-width': 2.8, 'marker-end': marker(sv, c) }, gg);
      if (g.label) txt(gg, g.label, (x0 + x1) / 2, yb - 8 - hgt, { size: 20, weight: 700, fill: c }); });
    const rows = [];
    p.marks.forEach((m, i) => { const x = X(m.x), c = col(m.color, i + 1), id = m.id || m.label || i; const g = el('g', { 'data-k': 'nm:' + id }, sv);
      el('circle', { cx: x, cy: 0, r: 9, fill: c, stroke: '#fff', 'stroke-width': 2.5 }, g);
      if (m.label) { const w = W(m.label, 21) / 2 + 8; let row = 0; while ((rows[row] || []).some(([a, b]) => x + w > a && x - w < b)) row++; (rows[row] = rows[row] || []).push([x - w, x + w]); txt(g, m.label, x, 68 + row * 28, { size: 21, weight: 700, fill: c }); }
      if (m.note) txt(g, m.note, x, 96 + (i % 2) * 28, { size: 18, fill: SUB }); });
    sv.setAttribute('data-placelabels', '1'); return sv;
  };

  /* ---------- timeline：事件依先後排成一條線（卡片上下交錯，不重疊） ---------- */
  R.timeline = async p => {
    const sv = el('svg', {}), L = items(p.items || p.events), cur = p.hl == null ? -1 : num(p.hl), n = L.length;
    const gap = Math.max(130, Math.min(220, (AW() - 40) / Math.max(1, Math.ceil(n / 2) + .5))), vert = n * gap / 2 > AW() * 1.05 || String(p.dir || '') === 'col';
    if (!vert) { const len = (n - 1) * gap / 2 + 60; el('line', { x1: -30, y1: 0, x2: len + 10, y2: 0, stroke: '#9a9aa3', 'stroke-width': 3, 'stroke-linecap': 'round' }, sv);
      L.forEach((it, i) => { const x = i * gap / 2, up = i % 2 === 0, c = i === cur ? ACC : col(it.color, 0), id = it.id || it.label || i, g = el('g', { 'data-k': 'tl:' + id }, sv);
        el('line', { x1: x, y1: 0, x2: x, y2: up ? -34 : 34, stroke: soft(c, .6), 'stroke-width': 2 }, g); el('circle', { cx: x, cy: 0, r: i === cur ? 10 : 7, fill: c, stroke: '#fff', 'stroke-width': 3 }, g);
        const ls = wrap(it.label, 21, gap - 16), y0 = up ? -48 - ls.length * 27 - (it.t != null ? 28 : 0) : 56;
        if (it.t != null) txt(g, it.t, x, up ? y0 + 22 : y0 + 2, { size: 20, weight: 800, fill: c });
        ls.forEach((s, j) => txt(g, s, x, (up ? y0 + 22 + (it.t != null ? 28 : 0) : y0 + 2 + (it.t != null ? 28 : 0)) + j * 27, { size: 21, weight: i === cur ? 700 : null }));
        if (it.note) txt(g, it.note, x, up ? y0 - 6 : y0 + 2 + (it.t != null ? 28 : 0) + ls.length * 27, { size: 18, fill: SUB });
        if (i === cur) pulse(live(sv, 'tl' + id), x, 0, 10); }); }
    else { el('line', { x1: 0, y1: -20, x2: 0, y2: n * 78, stroke: '#9a9aa3', 'stroke-width': 3, 'stroke-linecap': 'round' }, sv);
      L.forEach((it, i) => { const y = i * 78 + 10, c = i === cur ? ACC : col(it.color, 0), id = it.id || it.label || i, g = el('g', { 'data-k': 'tl:' + id }, sv);
        el('circle', { cx: 0, cy: y, r: i === cur ? 10 : 7, fill: c, stroke: '#fff', 'stroke-width': 3 }, g);
        if (it.t != null) txt(g, it.t, -22, y + 1, { anchor: 'end', size: 20, weight: 800, fill: c, base: 'central' });
        txt(g, it.label, 24, it.note ? y - 8 : y + 1, { anchor: 'start', size: 22, weight: i === cur ? 700 : null, base: 'central' });
        if (it.note) txt(g, it.note, 24, y + 20, { anchor: 'start', size: 18, fill: SUB, base: 'central' });
        if (i === cur) pulse(live(sv, 'tl' + id), 0, y, 10); }); }
    return sv;
  };

  /* ---------- cycle：循環（水循環、細胞週期、PDCA…）：節點排一圈，弧形箭頭依序接回起點 ---------- */
  R.cycle = async p => {
    const sv = el('svg', {}), L = items(p.items || p.steps), n = Math.max(2, L.length), cur = p.hl == null ? -1 : num(p.hl);
    const bw = Math.max(110, Math.min(200, Math.max(...L.map(it => W(it.label, 22))) + 34)), R0 = Math.max(150, (bw + 30) * n / (2 * Math.PI) + 40, n > 5 ? (bw * .75 + 64) * n / (2 * Math.PI) : 0), am = marker(sv, '#9a9aa3');
    const pos = L.map((_, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return [R0 * Math.cos(a), R0 * Math.sin(a), a]; });
    /* 箭頭弧從框的邊緣出發：沿圓周方向，框在頂／底是橫的（半寬 bw/2）、在兩側是直的（半高 h/2），所以每個節點的留白角度不一樣 */
    const hh = L.map(it => it.note ? 32 : 24), padA = (i, a) => { const sx = Math.abs(Math.sin(a)), cx = Math.abs(Math.cos(a)); return (Math.min(sx > .01 ? bw / 2 / sx : 1e9, cx > .01 ? hh[i] / cx : 1e9) + 12) / R0; };
    L.forEach((_, i) => { const a0 = pos[i][2], a1 = pos[(i + 1) % n][2] + (i + 1 === n ? Math.PI * 2 : 0), s0 = a0 + padA(i, a0), s1 = a1 - padA((i + 1) % n, a1) - 4 / R0; if (s1 - s0 < 10 / R0) return;
      const P = t => [R0 * Math.cos(t), R0 * Math.sin(t)], [x0, y0] = P(s0), [x1, y1] = P(s1);
      el('path', { d: `M${x0},${y0} A${R0},${R0} 0 ${s1 - s0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`, fill: 'none', stroke: '#9a9aa3', 'stroke-width': 2.5, 'marker-end': am, 'data-k': 'ca:' + i }, sv); });
    L.forEach((it, i) => { const [x, y] = pos[i], c = col(it.color, i), now = i === cur, id = it.id || it.label || i, g = el('g', { 'data-k': 'cn:' + id }, sv), h = it.note ? 64 : 48;
      el('rect', { x: x - bw / 2, y: y - h / 2, width: bw, height: h, rx: h / 2, fill: now ? ACC : soft(c, .16), stroke: now ? ACC : c, 'stroke-width': 2 }, g);
      txt(g, it.label, x, it.note ? y - 9 : y + 1, { size: 22, weight: 700, base: 'central', fill: now ? '#fff' : INK });
      if (it.note) txt(g, it.note, x, y + 16, { size: 18, base: 'central', fill: now ? '#fff' : SUB }); });
    if (p.center) txt(sv, p.center, 0, 1, { size: 26, weight: 800, base: 'central', fill: SUB, k: 'cc' });
    if (p.flow !== false) { const lg = live(sv, 'cy'); sv.insertBefore(lg, sv.firstChild); mover(lg, `M0,${-R0} A${R0},${R0} 0 1 1 -0.01,${-R0}`, Math.max(5, n * 1.6), ACC, 0, 6); }
    return sv;
  };

  /* ---------- quad：四象限（兩個軸各分高低），東西放進對應象限 ---------- */
  R.quad = async p => {
    const sv = el('svg', {}), S = Math.min(250, (AW() - 120) / 2), it = items(p.items), xl = arr(p.x || ['低', '高']).map(String), yl = arr(p.y || ['低', '高']).map(String), q = arr(p.names || p.quads).map(String);
    const fills = ['#2f6fd6', '#2e9d55', '#d9a400', '#e0662b'];
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([cx, cy], k) => { const x = cx * S, y = (1 - cy) * S; el('rect', { x: x + 3, y: y + 3, width: S - 6, height: S - 6, rx: 14, fill: soft(fills[k], .1), 'data-k': 'qq' + k }, sv); if (q[k]) txt(sv, q[k], x + S / 2, y + 38, { size: 25, weight: 700, fill: fills[k], k: 'qn' + k }); });
    el('line', { x1: 0, y1: S * 2 + 6, x2: S * 2 + 24, y2: S * 2 + 6, stroke: '#6b6b75', 'stroke-width': 2.5, 'marker-end': marker(sv, '#6b6b75') }, sv);
    el('line', { x1: -6, y1: S * 2, x2: -6, y2: -24, stroke: '#6b6b75', 'stroke-width': 2.5, 'marker-end': marker(sv, '#6b6b75') }, sv);
    if (p.xlabel) txt(sv, p.xlabel, S, S * 2 + 62, { size: 21, weight: 700, k: 'qxl' }); if (p.ylabel) txt(sv, p.ylabel, -18, -36, { size: 21, weight: 700, anchor: 'start', k: 'qyl' });
    xl.forEach((s, i) => txt(sv, s, i * S + S / 2, S * 2 + 32, { size: 18, fill: SUB })); yl.forEach((s, i) => txt(sv, s, -16, (1 - i) * S + S / 2, { size: 18, fill: SUB, anchor: 'end', base: 'central' }));
    /* 每個象限的項目：整塊置中、項目靠左對齊（圓點對齊成一條直線），圓點用象限的顏色；太多太長就縮字 */
    const byQ = [[], [], [], []]; it.forEach(o => { const qv = Math.round(num(o.q != null ? o.q : o.quad)); byQ[Math.max(0, Math.min(3, (qv || 1) - 1))].push(o); });
    byQ.forEach((L, k) => { if (!L.length) return; const cx = k % 2, cy = k > 1 ? 1 : 0, c = fills[k], fs = Math.max(18, Math.min(25, (S - 60) / Math.max(1, ...L.map(o => W(o.label, 1))), (S - 60) / L.length / 1.75));
      const lh = fs * 1.75, bwid = Math.max(...L.map(o => W(o.label, fs))) + 20, x0 = cx * S + Math.max(14, (S - bwid) / 2), y0 = (1 - cy) * S + (q[k] ? 66 : 30);
      L.forEach((o, j) => { const y = y0 + j * lh, g = el('g', { 'data-k': 'qi:' + (o.id || o.label) }, sv); el('circle', { cx: x0 + 5, cy: y - fs * .32, r: 5.5, fill: o.color ? col(o.color, k) : c }, g); txt(g, o.label, x0 + 18, y, { size: fs, anchor: 'start' }); }); });
    return sv;
  };

  /* ---------- dots：圖示格（100 個點裡塗幾個）＝機率、比例、統計的直覺 ---------- */
  R.dots = async p => {
    const sv = el('svg', {}), n = Math.max(1, Math.min(400, Math.round(num(p.n || p.total || 100)))), cols = Math.round(num(p.cols)) || (n <= 20 ? n : n <= 100 ? 10 : 20), r = n > 100 ? 9 : 13, g = r * 2 + 8;
    const groups = arr(p.groups).length ? items(p.groups) : [{ v: num(p.hl != null ? p.hl : p.k), label: p.label, color: p.color || '橘' }];
    let at = 0; const owner = []; groups.forEach((gp, gi) => { for (let k = 0; k < Math.round(num(gp.v)); k++) owner[at++] = gi; });
    for (let i = 0; i < n; i++) { const o = owner[i], c = o == null ? '#d5d5dc' : col(groups[o].color, o + 1); el('circle', { cx: (i % cols) * g, cy: Math.floor(i / cols) * g, r, fill: c, 'data-k': 'd' + i }, sv); }
    const rows = Math.ceil(n / cols); let ly = rows * g + 22;
    groups.forEach((gp, gi) => { if (!gp.label && gp.v == null) return; const c = col(gp.color, gi + 1), gg = el('g', { 'data-k': 'dl' + gi }, sv); el('circle', { cx: 6, cy: ly - 7, r: 8, fill: c }, gg); txt(gg, (gp.label ? gp.label + '　' : '') + fmt(num(gp.v)) + ' / ' + n, 22, ly, { anchor: 'start', size: 21, weight: 700, fill: c }); ly += 32; });
    return sv;
  };

  /* ---------- gauge：刻度尺（pH、溫度、分數、風險…）：區段上色，指針指到數值 ---------- */
  R.gauge = async p => {
    const sv = el('svg', {}), a = num(p.min), b = p.max != null ? num(p.max) : 100, v = num(p.v != null ? p.v : p.value), Wd = Math.max(380, Math.min(680, AW() - 80)), X = t => (Math.max(a, Math.min(b, t)) - a) / ((b - a) || 1) * Wd;
    const Z = arr(p.zones).length ? items(p.zones) : [{ to: b, color: '藍' }]; let from = a;
    Z.forEach((z, i) => { const to = z.to != null ? num(z.to) : b, c = col(z.color, i); el('rect', { x: X(from), y: 0, width: Math.max(1, X(to) - X(from)), height: 22, fill: c, 'fill-opacity': .85, rx: i === 0 || i === Z.length - 1 ? 11 : 0, 'data-k': 'gz' + i }, sv); if (z.label) txt(sv, z.label, (X(from) + X(to)) / 2, 56, { size: 19, fill: c, weight: 700, k: 'gzl' + i }); from = to; });
    const st = (() => { const s = (b - a) / 8, e = Math.pow(10, Math.floor(Math.log10(s))), f = s / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; })();
    for (let t = Math.ceil(a / st) * st, k = 0; t <= b + 1e-9 && k < 30; t += st, k++) txt(sv, fmt(+t.toFixed(6)), X(t), 86, { size: 18, fill: SUB });
    const g = el('g', { 'data-k': 'gp' }, sv), x = X(v); el('path', { d: `M${x},-6 l-11,-20 h22 z`, fill: INK }, g); txt(g, (p.label ? p.label + ' ' : '') + fmt(v) + (p.unit || ''), x, -38, { size: 24, weight: 800 });
    return sv;
  };

  /* ---------- formula：式子拆解（每個符號下面寫它是什麼），任何公式都能用 ---------- */
  R.formula = async p => { p = normP('formula', p);
    const d = document.createElement('div'); d.style.cssText = 'display:inline-flex;align-items:flex-start;gap:6px;padding:10px 14px 4px';
    const lab0 = o => o && typeof o === 'object' ? o.label || o.note || o.name || o.desc || o.meaning : null, whole = p.tex || p.src || p.eq;
    /* 整條式子＋各符號的說明（"tex"＋"parts":[{t,note}]）：以前只畫 parts，式子本身不見 → 上面放整條式子，下面一排說明 */
    if (whole) { const L = arr(p.parts).filter(o => o && lab0(o)); d.dataset.minf = '22'; d.style.cssText = 'display:inline-flex;flex-direction:column;align-items:center;gap:14px;padding:12px 18px'; const tx = (s, z, c, k) => { const m = document.createElement('div'); m.className = 'texl'; m.dataset.k = k; m.style.cssText = `font-size:${z}px;line-height:1.3;padding:2px${c ? ';color:' + c : ''}`; try { m.innerHTML = katex.renderToString((k === 'fpw' ? '\\displaystyle ' : '') + String(s), { throwOnError: false, strict: false }); } catch (e) { m.textContent = s; } return m; };   /* 單獨一塊的式子：h→0 寫在 lim 正下方、分數用整大小（B12） */
      d.appendChild(tx(whole, 44, null, 'fpw')); if (L.length) { const row = document.createElement('div'); row.style.cssText = `display:grid;grid-template-columns:repeat(${Math.min(L.length, AW() < 760 ? 2 : 4)},auto);gap:10px 14px`; L.forEach((o, i) => { const c = col(o.color, i), b = document.createElement('div'); b.dataset.k = 'fpl' + i; b.style.cssText = `display:flex;align-items:center;gap:10px;padding:6px 16px;border-radius:14px;background:${soft(c, .1)}`; b.appendChild(tx(o.t || o.tex || o.sym || '', 27, c, 'fps' + i)); const s = document.createElement('div'); s.style.cssText = 'font-size:20px;font-weight:600;color:#33333b;white-space:nowrap'; s.textContent = lab0(o) + (o.unit ? '（' + o.unit + '）' : ''); b.appendChild(s); row.appendChild(b); }); d.appendChild(row); } return d; }
    const parts = arr(p.parts).map(o => o && typeof o === 'object' && !o.label && lab0(o) ? { ...o, label: lab0(o) } : o);
    parts.forEach((pt, i) => { const o = typeof pt === 'string' ? { t: pt } : pt, c = o.label ? col(o.color, i) : null; const box = document.createElement('div'); box.style.cssText = 'display:flex;flex-direction:column;align-items:center;min-width:16px'; box.dataset.k = 'fp' + i + ':' + o.t;
      const m = document.createElement('div'); m.className = 'texl'; m.style.cssText = 'font-size:40px;padding:2px 2px;line-height:1.3' + (c ? ';color:' + c : ''); try { m.innerHTML = katex.renderToString(String(o.t), { throwOnError: false, strict: false }); } catch (e) { m.textContent = o.t; } box.appendChild(m);
      if (o.label) { const ln = document.createElement('div'); ln.style.cssText = `width:70%;height:3px;border-radius:2px;background:${c};margin:4px 0 6px`; box.appendChild(ln); const lb = document.createElement('div'); lb.style.cssText = `font-size:19px;color:${c};font-weight:700;white-space:nowrap;line-height:1.35`; lb.textContent = o.label; box.appendChild(lb); if (o.unit) { const u = document.createElement('div'); u.style.cssText = 'font-size:18px;color:#6b6b75;white-space:nowrap'; u.textContent = o.unit; box.appendChild(u); } }
      d.appendChild(box); });
    return d;
  };

  /* ---------- io：輸入 → 過程 → 輸出（反應、函數機器、系統、光合作用…） ---------- */
  /* io 的直式版：輸入一排在上、過程框在中、輸出一排在下（窄舞台用） */
  const ioV = (sv, I, O, box, p, am) => {
    const c = col(p.color, 1), lim = AW() - 40, pw = s => W(s, 21) + 34;
    const rows = L => { const R2 = [[]]; let w = 0; L.forEach(s => { const x = pw(s); if (w + x > lim && R2[R2.length - 1].length) { R2.push([]); w = 0; } R2[R2.length - 1].push(s); w += x + 14; }); return R2.filter(r => r.length); };
    const place = (L, y0) => { const out = []; rows(L).forEach((r, ri) => { const tw = r.reduce((a, s) => a + pw(s) + 14, -14); let x = -tw / 2; r.forEach(s => { out.push({ s, x, w: pw(s), y: y0 + ri * 52 }); x += pw(s) + 14; }); }); return out; };
    const PI = place(I, 0), ih = PI.length ? PI[PI.length - 1].y + 40 : 0, bw = Math.max(220, W(box, 26) + 60), bh = p.note ? 96 : 76, by = ih + 64;
    const PO = place(O, by + bh + 64);
    el('rect', { x: -bw / 2, y: by, width: bw, height: bh, rx: 18, fill: soft(c, .14), stroke: c, 'stroke-width': 2.5, 'data-k': 'iob' }, sv);
    txt(sv, box, 0, by + bh / 2 + (p.note ? -12 : 1), { size: 26, weight: 800, base: 'central', k: 'iot' }); if (p.note) txt(sv, p.note, 0, by + bh / 2 + 22, { size: 18, fill: SUB, base: 'central', k: 'ion' });
    const pill = (o, side, i, n) => { const g = el('g', { 'data-k': (side ? 'io+' : 'io-') + o.s }, sv);
      el('rect', { x: o.x, y: o.y, width: o.w, height: 40, rx: 20, fill: '#fff', stroke: '#b9b9c2', 'stroke-width': 1.6 }, g); txt(g, o.s, o.x + o.w / 2, o.y + 21, { size: 21, base: 'central' });
      const cx = o.x + o.w / 2, bxp = (i - (n - 1) / 2) * Math.min(46, (bw - 40) / Math.max(1, n - 1));
      const [x0, y0, x1, y1] = side ? [bxp, by + bh + 8, cx, o.y - 10] : [cx, o.y + 48, bxp, by - 10];
      el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#6b6b75', 'stroke-width': 2.2, 'marker-end': am }, g);
      if (p.flow !== false) mover(live(sv, (side ? 'o' : 'i') + i), `M${x0},${y0} L${x1},${y1}`, 1.4, side ? c : '#6b6b75', side ? .8 + i * .2 : i * .2, 4.5); };
    PI.forEach((o, i) => pill(o, 0, i, PI.length)); PO.forEach((o, i) => pill(o, 1, i, PO.length));
    if (p.inLabel) txt(sv, p.inLabel, 0, -16, { size: 18, fill: SUB, k: 'iol' }); if (p.outLabel) txt(sv, p.outLabel, 0, PO.length ? PO[PO.length - 1].y + 66 : by + bh + 40, { size: 18, fill: SUB, k: 'ior' });
    return sv;
  };
  R.io = async p => {
    const sv = el('svg', {}), I = arr(p.in || p.inputs).map(String), O = arr(p.out || p.outputs).map(String), box = String(p.box || p.process || ''), am = marker(sv, '#6b6b75');
    const iw = Math.max(90, ...I.map(s => W(s, 21) + 30)), ow = Math.max(90, ...O.map(s => W(s, 21) + 30)), bw = Math.max(150, W(box, 26) + 50), bh = Math.max(100, Math.max(I.length, O.length) * 52 + 20), gap = Math.max(60, Math.min(110, (AW() - iw - ow - bw) / 2));
    if (iw + ow + bw + 120 > AW()) return ioV(sv, I, O, box, p, am);   /* 手機上三欄排不下（會被裁掉）：改成上→中→下 */
    const bx = iw + gap, ox = bx + bw + gap, c = col(p.color, 1);
    el('rect', { x: bx, y: -bh / 2, width: bw, height: bh, rx: 18, fill: soft(c, .14), stroke: c, 'stroke-width': 2.5, 'data-k': 'iob' }, sv); txt(sv, box, bx + bw / 2, p.note ? -10 : 1, { size: 26, weight: 800, base: 'central', k: 'iot' }); if (p.note) txt(sv, p.note, bx + bw / 2, 24, { size: 18, fill: SUB, base: 'central', k: 'ion' });
    const col0 = (L, x0, w, side) => L.forEach((s, i) => { const y = (i - (L.length - 1) / 2) * 52, g = el('g', { 'data-k': (side ? 'io+' : 'io-') + s }, sv);
      el('rect', { x: x0, y: y - 20, width: w, height: 40, rx: 20, fill: '#fff', stroke: '#b9b9c2', 'stroke-width': 1.6 }, g); txt(g, s, x0 + w / 2, y + 1, { size: 21, base: 'central' });
      const ax0 = side ? bx + bw + 8 : x0 + w + 8, ax1 = side ? x0 - 10 : bx - 10, ya = side ? y * .3 : y, yb = side ? y : y * .3; el('line', { x1: ax0, y1: ya, x2: ax1, y2: yb, stroke: '#6b6b75', 'stroke-width': 2.2, 'marker-end': am }, g);
      if (p.flow !== false) mover(live(sv, (side ? 'o' : 'i') + i), `M${ax0},${ya} L${ax1 - 8},${yb}`, 1.6, side ? col(p.color, 1) : '#6b6b75', side ? .8 + i * .2 : i * .2, 4.5); });
    col0(I, 0, iw, 0); col0(O, ox, ow, 1);
    if (p.inLabel) txt(sv, p.inLabel, iw / 2, -bh / 2 - 18, { size: 18, fill: SUB, k: 'iol' }); if (p.outLabel) txt(sv, p.outLabel, ox + ow / 2, -bh / 2 - 18, { size: 18, fill: SUB, k: 'ior' });
    return sv;
  };

  /* ---------- stat：大數字（關鍵數值一眼看到）：一到四個並排 ---------- */
  R.stat = async p => {
    const sv = el('svg', {}), L = items(p.items || [p]).slice(0, 4), per = L.length > 2 && (AW() - 20) / L.length - 16 < 190 ? 2 : L.length, cw = Math.max(190, Math.min(260, (AW() - 20) / Math.max(1, per) - 16));   /* 手機上三四個放不下一排：改兩個一排 */
    L.forEach((it, i) => { const x = (i % per) * (cw + 18), y0 = Math.floor(i / per) * 168, c = col(it.color, i), id = it.id || it.label || i, g = el('g', { 'data-k': 'sx:' + id, transform: y0 ? `translate(0,${y0})` : null }, sv);
      el('rect', { x, y: 0, width: cw, height: 150, rx: 18, fill: soft(c, .1), 'data-k': 'sb:' + id }, g);
      const vs = String(it.v != null ? it.v : it.value != null ? it.value : ''), us = it.unit ? Math.max(15, Math.min(22, 22 * cw * .5 / W(it.unit, 22))) : 0, uw = it.unit ? W(it.unit, us) + 6 : 0, fs = Math.max(24, Math.min(52, (cw - 32 - uw) / Math.max(1, W(vs, 1))));   /* 數字＋單位一起量，放不下先縮單位再縮數字，不會超出卡片 */
      const vw = W(vs, fs), t = txt(g, vs, it.unit ? x + (cw - vw - uw) / 2 : x + cw / 2, 78, { anchor: it.unit ? 'start' : 'middle', size: fs, weight: 800, fill: c, k: 'sv:' + id }); if (it.unit) { const u = el('tspan', { 'font-size': us, fill: SUB, dx: 6 }, t); u.textContent = it.unit; }
      wrap(it.label || '', 23, cw - 24).slice(0, 2).forEach((s, j) => txt(g, s, x + cw / 2, 116 + j * 25, { size: 23, weight: 600, fill: '#45454d' })); });
    return sv;
  };

  /* ---------- pyramid：金字塔層級（需求層次、食物鏈、能量塔、學習金字塔）：上窄下寬，items 由上到下 ---------- */
  R.pyramid = async p => {
    const sv = el('svg', {}), L = items(p.items || p.levels), n = Math.max(1, L.length), hl = new Set(arr(p.hl).map(Number)), H = 62, Bw = Math.max(360, Math.min(560, AW() - (L.some(x => x.note) ? 260 : 40)));
    L.forEach((it, i) => { const y0 = i * (H + 6), w0 = Bw * (i + .8) / (n + .8), w1 = Bw * (i + 1.8) / (n + .8), mw = (w0 + w1) / 2 - 18, fz = Math.max(15, Math.min(22, 22 * mw / Math.max(1, W(it.label, 22)))), c = col(it.color, i), id = it.id || it.label || i, hot = hl.has(i), g = el('g', { 'data-k': 'py:' + id }, sv);
      el('path', { d: `M${-w0 / 2},${y0} L${w0 / 2},${y0} L${w1 / 2},${y0 + H} L${-w1 / 2},${y0 + H} Z`, fill: hot ? c : soft(c, .2), stroke: c, 'stroke-width': hot ? 3 : 1.6, 'stroke-linejoin': 'round' }, g);
      txt(g, it.label, 0, y0 + H / 2 + 1, { size: fz, weight: 700, base: 'central', fill: hot ? '#fff' : INK });
      if (it.note) { const xr = Bw / 2 + 30; el('line', { x1: w1 / 2 - (w1 - w0) / 4 + 6, y1: y0 + H / 2, x2: xr - 8, y2: y0 + H / 2, stroke: '#c5c5cd', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' }, g); txt(g, it.note, xr, y0 + H / 2 + 1, { anchor: 'start', size: 19, fill: SUB, base: 'central' }); } });
    sv.dataset.minf = 20;   /* 塔尖的小字不算主字級：整張可以照 20px 縮，不要因為塔尖字小就被裁掉右邊說明 */
    if (p.up || p.down) { const ah = marker(sv, SUB), x = -Bw / 2 - 34, yb = n * (H + 6) - 6; el('line', { x1: x, y1: p.up ? yb : 0, x2: x, y2: p.up ? 6 : yb - 6, stroke: SUB, 'stroke-width': 2.5, 'marker-end': ah, 'data-k': 'pya' }, sv);
      const t = txt(sv, p.up || p.down, x - 14, yb / 2, { anchor: 'middle', size: 19, fill: SUB, k: 'pyt' }); t.setAttribute('transform', `rotate(-90 ${x - 14} ${yb / 2})`); }
    return sv;
  };

  /* ---------- balance：天平（等式兩邊、比較輕重）：左右放東西，傾斜由兩邊重量算；相等就水平並顯示＝ ---------- */
  R.balance = async p => {
    const sv = el('svg', {}), Lf = items(p.left), Rt = items(p.right), wsum = (A, v) => v != null ? num(v) : A.reduce((q, it) => q + (it.w != null ? num(it.w) : 1), 0);
    const anyW = p.lw != null || p.rw != null || Lf.concat(Rt).some(it => it.w != null), lw = anyW ? wsum(Lf, p.lw) : 1, rw = anyW ? wsum(Rt, p.rw) : 1, mx = Math.max(lw, rw, 1e-9), ang = Math.max(-14, Math.min(14, (rw - lw) / mx * 14)), eq = Math.abs(rw - lw) < 1e-9;
    const half = Math.max(170, Math.min(260, (AW() - 120) / 2)), r = ang * Math.PI / 180, ly = -half * Math.sin(r), ry = half * Math.sin(r), top = 0;
    el('path', { d: `M-46,230 L46,230 L0,${top + 6} Z`, fill: '#ececf1', stroke: '#9a9aa3', 'stroke-width': 2, 'stroke-linejoin': 'round', 'data-k': 'bst' }, sv);
    el('rect', { x: -80, y: 228, width: 160, height: 10, rx: 5, fill: '#b9b9c2', 'data-k': 'bbs' }, sv);
    el('line', { x1: -half * Math.cos(r), y1: top + ly, x2: half * Math.cos(r), y2: top + ry, stroke: INK, 'stroke-width': 6, 'stroke-linecap': 'round', 'data-k': 'bbm' }, sv);
    el('circle', { cx: 0, cy: top, r: 9, fill: INK, 'data-k': 'bpv' }, sv);
    const pan = (A, sx, sy, side) => { const pw = Math.max(150, Math.min(half * 1.1, 60 + Math.max(...A.map(it => W(it.label, 27) + 34), 0) * Math.min(3, A.length))), py = sy + 120;
      el('path', { d: `M${sx},${sy} L${sx - pw / 2 + 10},${py} M${sx},${sy} L${sx + pw / 2 - 10},${py}`, stroke: '#9a9aa3', 'stroke-width': 1.6, fill: 'none', 'data-k': 'bstr' + side }, sv);
      el('path', { d: `M${sx - pw / 2},${py} Q${sx},${py + 34} ${sx + pw / 2},${py}`, fill: '#f4f4f7', stroke: '#6b6b75', 'stroke-width': 2.4, 'data-k': 'bpan' + side }, sv);
      const per = Math.min(3, Math.max(1, A.length)), bw = (pw - 24) / per; A.forEach((it, i) => { const row = Math.floor(i / per), k = i % per, n0 = Math.min(per, A.length - row * per), x = sx - n0 * bw / 2 + k * bw + bw / 2, y = py - 32 - row * 62, c = col(it.color, side === 'L' ? 0 : 1), id = it.id || it.label + i, g = el('g', { 'data-k': 'bi' + side + ':' + id }, sv);
        el('rect', { x: x - bw / 2 + 4, y: y - 27, width: bw - 8, height: 54, rx: 12, fill: soft(c, .18), stroke: c, 'stroke-width': 2.4 }, g); txt(g, it.label, x, y + 1, { size: 27, weight: 800, base: 'central' }); }); };
    pan(Lf, -half * Math.cos(r), top + ly, 'L'); pan(Rt, half * Math.cos(r), top + ry, 'R');
    if (eq && p.sign !== false) txt(sv, '=', 0, 120, { size: 44, weight: 800, fill: ACC, k: 'beq', base: 'central' });
    if (p.label) txt(sv, p.label, 0, 282, { size: 24, weight: 600, fill: SUB, k: 'blb' });
    return sv;
  };

  /* ---------- fraction：分數（長條或圓）：n/d 塗幾格；items 多個就上下對齊比大小或看等值 ---------- */
  R.fraction = async p => {
    const sv = el('svg', {}), L = p.items ? items(p.items) : [{ n: p.n, d: p.d, label: p.label, color: p.color }], circ = String(p.style || '') === 'circle', Bw = Math.max(320, Math.min(560, AW() - 160));
    L.forEach((it, i) => { const n = Math.max(0, Math.round(num(it.n))), d = Math.max(1, Math.min(48, Math.round(num(it.d)))), c = col(it.color, i), id = it.id || i, g = el('g', { 'data-k': 'fr:' + id }, sv), lab = it.label != null ? String(it.label) : `${n}/${d}`;
      if (!circ) { const y = i * 92, sw = Bw / d; for (let k = 0; k < d; k++) el('rect', { x: k * sw, y, width: sw, height: 56, fill: k < n ? c : soft(c, .1), 'fill-opacity': k < n ? .85 : 1, stroke: k < n ? '#fff' : soft(c, .4), 'stroke-width': 2, 'data-k': `fc:${id}:${k}` }, g);
        el('rect', { x: 0, y, width: Bw, height: 56, rx: 6, fill: 'none', stroke: c, 'stroke-width': 2.4 }, g); txt(g, lab, Bw + 26, y + 29, { anchor: 'start', size: 28, weight: 800, fill: c, base: 'central' }); }
      else { const R0 = 110, cx = i * (R0 * 2 + 90); for (let k = 0; k < d; k++) { const a0 = -Math.PI / 2 + k / d * 2 * Math.PI, a1 = a0 + 2 * Math.PI / d, P = a => [cx + R0 * Math.cos(a), R0 * Math.sin(a)], [x0, y0] = P(a0), [x1, y1] = P(a1);
          el('path', { d: d === 1 ? `M${cx - R0},0 A${R0},${R0} 0 1 1 ${cx + R0},0 A${R0},${R0} 0 1 1 ${cx - R0},0 Z` : `M${cx},0 L${x0},${y0} A${R0},${R0} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1} Z`, fill: k < n ? c : soft(c, .1), 'fill-opacity': k < n ? .85 : 1, stroke: k < n ? '#fff' : soft(c, .4), 'stroke-width': 2, 'stroke-linejoin': 'round', 'data-k': `fc:${id}:${k}` }, g); }
        el('circle', { cx, cy: 0, r: R0, fill: 'none', stroke: c, 'stroke-width': 2.4 }, g); txt(g, lab, cx, R0 + 44, { size: 28, weight: 800, fill: c }); } });
    return sv;
  };

  /* ---------- check：條件清單（✓ 成立、✗ 不成立、空的＝還沒判斷）：判斷題、條件、檢查步驟 ---------- */
  R.check = async p => {
    const sv = el('svg', {}), L = items(p.items), Wd = Math.max(300, Math.min(AW() - 40, 60 + Math.max(...L.map(it => Math.max(W(it.label, 23), W(it.note || '', 19))), 160) + 40)); let y = 0;
    if (p.title) { txt(sv, p.title, 0, 6, { anchor: 'start', size: 25, weight: 800, k: 'ckt' }); y = 36; }
    L.forEach((it, i) => { const st = it.ok === true || it.ok === 'ok' || it.ok === 1 ? 'ok' : it.ok === false || it.ok === 'no' || it.ok === 0 ? 'no' : 'q', id = it.id || it.label || i, g = el('g', { 'data-k': 'ck:' + id }, sv), h = it.note ? 72 : 56, c = st === 'ok' ? '#2e9d55' : st === 'no' ? '#d1453b' : '#a5a5ad';
      el('rect', { x: 0, y, width: Wd, height: h - 8, rx: 12, fill: st === 'q' ? '#fafafc' : soft(c, .1), stroke: st === 'q' ? '#e3e3e8' : soft(c, .45), 'stroke-width': 1.5 }, g);
      const cy = y + (h - 8) / 2; el('circle', { cx: 30, cy, r: 15, fill: st === 'q' ? '#fff' : c, stroke: c, 'stroke-width': 2 }, g);
      if (st === 'ok') el('path', { d: `M22,${cy} L28,${cy + 6} L39,${cy - 6}`, stroke: '#fff', 'stroke-width': 3.4, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      else if (st === 'no') el('path', { d: `M24,${cy - 6} L36,${cy + 6} M36,${cy - 6} L24,${cy + 6}`, stroke: '#fff', 'stroke-width': 3.4, fill: 'none', 'stroke-linecap': 'round' }, g);
      txt(g, it.label, 58, it.note ? cy - 9 : cy + 1, { anchor: 'start', size: 23, weight: st === 'q' ? null : 700, base: 'central', fill: st === 'no' ? '#8a8a93' : INK });
      if (it.note) txt(g, it.note, 58, cy + 18, { anchor: 'start', size: 19, base: 'central', fill: st === 'q' ? SUB : c });
      y += h; });
    if (p.result) { const ok = L.every(it => it.ok === true || it.ok === 'ok' || it.ok === 1); el('rect', { x: 0, y: y + 4, width: Wd, height: 54, rx: 12, fill: ok ? '#2e9d55' : '#d1453b', 'data-k': 'ckr' }, sv); txt(sv, p.result, Wd / 2, y + 32, { size: 24, weight: 800, fill: '#fff', base: 'central', k: 'ckrt' }); }
    return sv;
  };

  /* ---------- sentence：句子拆解（文法、詞性、句型、翻譯對照）：每個字下面標詞性，hl 強調 ---------- */
  R.sentence = async p => {
    const sv = el('svg', {}), Wd = items(p.words).map(x => ({ ...x, t: String(x.t != null ? x.t : x.label) })), hl = new Set(arr(p.hl).map(Number)), maxW = Math.max(420, AW() - 40), FS = 34;
    const lines = []; let line = [], x = 0; Wd.forEach((w, i) => { const tw = Math.max(W(w.t, FS) + 10, w.tag ? W(w.tag, 18) + 14 : 0); if (x + tw > maxW && line.length) { lines.push(line); line = []; x = 0; } line.push({ ...w, i, x, tw }); x += tw + (/^[\x00-\x7f]+$/.test(w.t) ? 18 : 6); }); if (line.length) lines.push(line);
    let y = 0; const tags = Wd.some(w => w.tag);
    lines.forEach(L => { L.forEach(w => { const c = w.color ? col(w.color, 0) : w.tag ? PAL[(['主', '動', '受', '形', '副', '介', '連', '補'].findIndex(k => String(w.tag).includes(k)) + 8) % 8] : INK, hot = hl.has(w.i), g = el('g', { 'data-k': 'sw:' + w.i }, sv), cx = w.x + w.tw / 2;
        if (hot) el('rect', { x: w.x - 4, y: y - FS + 2, width: w.tw + 8, height: FS + 14, rx: 8, fill: soft(ACC, .18) }, g);
        txt(g, w.t, cx, y, { size: FS, weight: hot ? 800 : 600, fill: hot ? ACC : INK });
        if (w.tag) { el('path', { d: `M${w.x + 2},${y + 14} V${y + 20} H${w.x + w.tw - 2} V${y + 14}`, stroke: c, 'stroke-width': 2.4, fill: 'none', 'stroke-linecap': 'round' }, g); txt(g, w.tag, cx, y + 44, { size: 18, weight: 700, fill: c }); } });
      y += tags ? 96 : 58; });
    if (p.tr) wrap(p.tr, 22, maxW).forEach((s, j) => txt(sv, s, 0, y + j * 30 - 6, { anchor: 'start', size: 22, fill: SUB, k: 'str' + j }));
    return sv;
  };

  /* ---------- chat：對話泡泡（語言會話、角色對話、歷史人物對話）：第一個說話的人在左邊 ---------- */
  R.chat = async p => {
    const sv = el('svg', {}), M = arr(p.msgs || p.lines).map(m => typeof m === 'object' && m ? m : { t: String(m) }), who0 = M.length ? M[0].who : null, maxB = Math.max(260, Math.min(460, AW() * .62)), Wd = Math.max(420, Math.min(AW() - 40, 640)); let y = 0;
    M.forEach((m, i) => { const left = (m.side ? m.side === 'left' : m.who === who0), c = left ? '#2f6fd6' : '#e0662b', ls = wrap(m.t || '', 24, maxB - 36), tr = m.tr ? wrap(m.tr, 19, maxB - 36) : [], bw = Math.min(maxB, Math.max(...ls.map(s => W(s, 24)), ...tr.map(s => W(s, 19)), 40) + 36), bh = ls.length * 32 + tr.length * 26 + 26, x = left ? 0 : Wd - bw, g = el('g', { 'data-k': 'ch:' + i }, sv);
      if (m.who) { txt(g, m.who, left ? x + 6 : x + bw - 6, y + 4, { anchor: left ? 'start' : 'end', size: 18, weight: 700, fill: c }); y += 12; }
      el('rect', { x, y, width: bw, height: bh, rx: 18, fill: left ? '#eef3fd' : '#fdf0e8', stroke: left ? '#c9d8f5' : '#f3cfb8', 'stroke-width': 1.5 }, g);
      el('path', { d: left ? `M${x + 14},${y + bh - 2} L${x - 6},${y + bh + 10} L${x + 30},${y + bh - 2}` : `M${x + bw - 14},${y + bh - 2} L${x + bw + 6},${y + bh + 10} L${x + bw - 30},${y + bh - 2}`, fill: left ? '#eef3fd' : '#fdf0e8', stroke: 'none' }, g);
      ls.forEach((s, j) => txt(g, s, x + 18, y + 34 + j * 32, { anchor: 'start', size: 24, fill: INK }));
      tr.forEach((s, j) => txt(g, s, x + 18, y + 34 + ls.length * 32 + j * 26 - 4, { anchor: 'start', size: 19, fill: SUB }));
      y += bh + 26; });
    return sv;
  };

  /* ---------- derive：推導（每一步在「=」對齊，右邊寫這步做了什麼；下一格多一行就只畫新的那行） ---------- */
  const K = (t, o) => { try { return katex.renderToString(String(t), { throwOnError: false, strict: false, ...(o || {}), trust: false }); } catch (e) { return String(t); } };
  R.derive = async p => {
    const d = document.createElement('div'); d.className = 'drv'; const L = arr(p.steps || p.lines || p.items), hl = new Set(arr(p.hl).map(Number)), tb = document.createElement('table'); d.appendChild(tb);
    L.forEach((st0, i) => { let st = st0; if (typeof st === 'string') { const k = st.indexOf('='); st = k > 0 ? { l: st.slice(0, k), r: st.slice(k + 1) } : { r: st }; } st = st || {};
      const tr = tb.insertRow(); tr.dataset.k = 'dv:' + i; if (hl.has(i)) tr.className = 'hot'; const rel = st.op || (st.l != null || i > 0 ? '=' : '');
      const c1 = tr.insertCell(), c2 = tr.insertCell(), c3 = tr.insertCell(), c4 = tr.insertCell(); c1.className = 'l'; c2.className = 'op'; c3.className = 'r'; c4.className = 'n';
      c1.innerHTML = st.l != null ? K(st.l) : ''; c2.innerHTML = rel ? K(rel) : ''; c3.innerHTML = K(st.r != null ? st.r : st.t != null ? st.t : ''); c4.textContent = st.note || st.why || ''; });
    return d;
  };
  /* ---------- matrix：矩陣／行列式（KaTeX），可強調某列、某行、某格；name 寫在左邊 ---------- */
  R.matrix = async p => {
    const rows = arr(p.rows || p.m).map(r => arr(r)), hl = p.hl || {}, hr = new Set(arr(hl.row).map(Number)), hc = new Set(arr(hl.col).map(Number)), hcell = new Set(arr(hl.cells || hl.cell).map(String)), env = { '(': 'pmatrix', '|': 'vmatrix', '{': 'Bmatrix', '': 'matrix' }[p.bracket != null ? String(p.bracket) : '['] || 'bmatrix';
    const body = rows.map((r, i) => r.map((v, j) => { const t = String(v); return hr.has(i) || hc.has(j) || hcell.has(i + ',' + j) ? `\\textcolor{#e0662b}{\\boldsymbol{${t}}}` : t; }).join(' & ')).join(' \\\\ ');
    const d = document.createElement('div'); d.className = 'mtx'; d.dataset.k = 'mx'; d.innerHTML = K((p.name ? p.name + ' = ' : '') + `\\begin{${env}} ${body} \\end{${env}}` + (p.after ? ' ' + p.after : ''), { displayMode: true });
    if (p.note) { const n = document.createElement('div'); n.className = 'mtn'; n.textContent = p.note; d.appendChild(n); }
    return d;
  };

  /* ---------- code：程式碼（任何語言）：行號、簡單上色、hl 強調現在講的行、notes 在行旁寫說明、out 是執行結果；下一格多一行就只畫新的那行 ---------- */
  const KW = new Set('if elif else for while in return def class import from as with try except finally lambda and or not None True False pass break continue yield global function var let const new this null undefined true false public private static void int float double char bool boolean string String include using namespace struct switch case default do echo fn mut impl print printf scanf cout cin endl begin end then module wire reg assign always input output'.split(' '));
  const hiCode = s => { const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); let out = '', m; const re = /(#(?!include)[^\n]*|\/\/[^\n]*|--[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b(?=\s*\()|\b([A-Za-z_#]\w*)\b/g; let i = 0;
    while ((m = re.exec(s))) { out += esc(s.slice(i, m.index)); const t = esc(m[0]); out += m[1] ? `<span class="cc">${t}</span>` : m[2] ? `<span class="cs">${t}</span>` : m[3] ? `<span class="cn">${t}</span>` : m[4] ? (KW.has(m[4]) ? `<span class="ck">${t}</span>` : `<span class="cf">${t}</span>`) : KW.has(m[5]) || /^#\w+/.test(m[5]) ? `<span class="ck">${t}</span>` : t; i = m.index + m[0].length; }
    return out + esc(s.slice(i)); };
  R.code = async p => {
    const src = Array.isArray(p.lines) ? p.lines.join('\n') : String(p.src != null ? p.src : p.code != null ? p.code : ''), L = src.replace(/\t/g, '    ').replace(/\n+$/, '').split('\n'), hl = new Set(arr(p.hl).map(Number)), notes = p.notes || {};
    const narrow = AW() < 760, d = document.createElement('div'); d.className = 'cdx'; d.dataset.minf = '17';
    if (p.title || p.lang) { const h = document.createElement('div'); h.className = 'cdh'; h.dataset.k = 'cdh'; h.textContent = String(p.title || p.lang); d.appendChild(h); }
    const tb = document.createElement('table'); d.appendChild(tb);
    L.forEach((ln, i) => { const tr = tb.insertRow(); tr.dataset.k = 'cl:' + i + ':' + ln; if (hl.has(i)) tr.className = 'hot'; const a = tr.insertCell(), b = tr.insertCell(); a.className = 'no'; a.textContent = i + 1; b.className = 'ln'; b.innerHTML = hiCode(ln) || '&nbsp;';
      const n = notes[i] != null ? notes[i] : notes[String(i)]; if (n != null) { if (narrow) { const t2 = tb.insertRow(); t2.dataset.k = 'cn:' + i; t2.className = 'nt'; t2.insertCell(); const c = t2.insertCell(); c.textContent = '↑ ' + n; } else { const c = tr.insertCell(); c.className = 'nt'; c.textContent = '← ' + n; } } });
    if (p.out != null) { const o = document.createElement('div'); o.className = 'cdo'; o.dataset.k = 'cdo:' + p.out; const h = document.createElement('span'); h.textContent = p.outLabel || '輸出'; o.appendChild(h); const pre = document.createElement('pre'); pre.textContent = String(p.out); o.appendChild(pre); d.appendChild(o); }
    return d; };

  /* ---------- forces：受力圖（自由體圖）：物體在中間，力的箭頭長度依大小比例；dir 用 up/down/left/right 或角度（從右邊逆時針）；incline 斜面角度；components 畫分量 ---------- */
  const DIRS = { up: 90, down: 270, left: 180, right: 0, '上': 90, '下': 270, '左': 180, '右': 0, ne: 45, nw: 135, sw: 225, se: 315 };
  const subTxt = (par, s, x, y, o) => { const str = String(s), k = str.indexOf('_'), t = txt(par, k > 0 ? str.slice(0, k) : str, x, y, o); if (k > 0) { const u = el('tspan', { 'font-size': Math.round((o.size || 22) * .68), dy: 6 }, t); u.textContent = str.slice(k + 1).replace(/[{}]/g, ''); } return t; };
  const richTxt = (par, s, x, y, o) => { const t = txt(par, '', x, y, o), parts = String(s).split(/(_\{[^}]*\}|_[A-Za-z0-9]+)/); parts.forEach(q => { if (!q) return; const sub = /^_/.test(q), sp = el('tspan', sub ? { 'font-size': Math.round((o.size || 22) * .68), dy: 6 } : { dy: 0 }, t); sp.textContent = sub ? q.replace(/^_\{?|\}$/g, '') : q; if (sub) { const back = el('tspan', { dy: -6, 'font-size': o.size || 22 }, t); back.textContent = '\u200b'; } }); return t; };
  R.forces = async p => {
    const sv = el('svg', {}), F = items(p.forces || p.items || p.arrows), inc = num(p.incline || 0), shape = String(p.body || p.shape || 'box'), rot = -inc;
    const mags = F.map(f => Math.abs(num(f.mag != null ? f.mag : f.v != null ? f.v : 1)) || 1), mx = Math.max(...mags, 1e-9), BW = shape === 'dot' ? 14 : shape === 'ball' ? 92 : 110, BH = shape === 'dot' ? 14 : shape === 'ball' ? 92 : 80;
    const ang = f => { const d = f.dir != null ? f.dir : f.angle != null ? f.angle : f.a; return typeof d === 'number' || /^-?[\d.]+$/.test(String(d)) ? num(d) : DIRS[String(d).toLowerCase()] != null ? DIRS[String(d).toLowerCase()] : 0; };
    const gnd = p.ground !== false && (p.ground || inc || F.some(f => /N|支持|正向/.test(String(f.label || ''))));
    const ra = rot * Math.PI / 180, R2 = (x, y) => [x * Math.cos(ra) - y * Math.sin(ra), x * Math.sin(ra) + y * Math.cos(ra)];
    if (gnd) { const g = el('g', { 'data-k': 'fgnd' }, sv), L0 = 230, [x0, y0] = R2(-L0, BH / 2), [x1, y1] = R2(L0, BH / 2);
      if (inc) { const [bx, by] = [x1, y0]; el('path', { d: `M${x0},${y0} L${x1},${y1} L${x1},${y0} Z`, fill: '#f1f1f4', stroke: '#9a9aa3', 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
        const r0 = 46; el('path', { d: `M${x0 + r0},${y0} A${r0},${r0} 0 0 0 ${x0 + r0 * Math.cos(ra)},${y0 + r0 * Math.sin(ra)}`, fill: 'none', stroke: SUB, 'stroke-width': 1.6 }, g); txt(g, Math.abs(inc) + '°', x0 + r0 + 24, y0 - 8, { size: 18, fill: SUB }); void bx; void by; }
      else { el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#6b6b75', 'stroke-width': 2.4 }, g); for (let x = -L0 + 10; x < L0; x += 22) el('line', { x1: x, y1: BH / 2 + 2, x2: x - 12, y2: BH / 2 + 14, stroke: '#b9b9c2', 'stroke-width': 1.5 }, g); } }
    const fl = el('g', {}, sv), body = el('g', { 'data-k': 'fbody', transform: `rotate(${rot})` }, sv);   /* 箭頭從物體中心出發，物體蓋在上面（看起來從邊緣長出來，m 不被線切到） */
    if (shape === 'ball') el('circle', { cx: 0, cy: 0, r: BW / 2, fill: '#eef3fd', stroke: '#2f6fd6', 'stroke-width': 2.4 }, body);
    else if (shape === 'dot') el('circle', { cx: 0, cy: 0, r: 8, fill: INK }, body);
    else el('rect', { x: -BW / 2, y: -BH / 2, width: BW, height: BH, rx: 8, fill: '#eef3fd', stroke: '#2f6fd6', 'stroke-width': 2.4 }, body);
    if (p.label && shape !== 'dot') subTxt(body, p.label, 0, 9, { size: 26, weight: 800, fill: '#2f6fd6' });
    const used = []; let ymax = gnd ? BH / 2 : 0; F.forEach((f, i) => { const a = ang(f) * Math.PI / 180, ux = Math.cos(a), uy = -Math.sin(a), c = col(f.color, [6, 0, 2, 3, 1, 4][i % 6]), len = 70 + 110 * mags[i] / mx, id = f.id || f.label || i;
      const edge = shape === 'dot' ? 8 : shape === 'ball' ? BW / 2 : Math.min(Math.abs(ux) > 1e-6 ? (BW / 2) / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? (BH / 2) / Math.abs(uy) : 1e9);
      const st = f.from === 'center' ? 0 : (f.at === 'edge' || /N|支持|正向/.test(String(f.label || ''))) ? edge : 0, sx = ux * st, sy = uy * st, ex = sx + ux * (len + (st ? 0 : edge)), ey = sy + uy * (len + (st ? 0 : edge)), g = el('g', { 'data-k': 'fa:' + id }, fl); ymax = Math.max(ymax, ey);
      if (p.components && Math.abs(ux) > .05 && Math.abs(uy) > .05) { el('line', { x1: sx, y1: sy, x2: ex, y2: sy, stroke: c, 'stroke-width': 2, 'stroke-dasharray': '6 5', opacity: .7, 'marker-end': marker(sv, c) }, g); el('line', { x1: sx, y1: sy, x2: sx, y2: ey, stroke: c, 'stroke-width': 2, 'stroke-dasharray': '6 5', opacity: .7, 'marker-end': marker(sv, c) }, g); el('line', { x1: ex, y1: sy, x2: ex, y2: ey, stroke: c, 'stroke-width': 1.2, 'stroke-dasharray': '2 4', opacity: .5 }, g); }
      el('line', { x1: sx, y1: sy, x2: ex, y2: ey, stroke: c, 'stroke-width': 5, 'stroke-linecap': 'round', 'marker-end': marker(sv, c) }, g);
      if (f.label) { let lx = ex + ux * 30, ly = ey + uy * 30 + 8; while (used.some(([x, y]) => Math.abs(x - lx) < 60 && Math.abs(y - ly) < 30)) { lx += -uy * 34; ly += ux * 34; } used.push([lx, ly]); subTxt(g, f.label, lx, ly, { size: 26, weight: 800, fill: c }); if (f.note) txt(g, f.note, lx, ly + 24, { size: 17, fill: SUB }); } });
    if (p.net) txt(sv, p.net, 0, ymax + 82, { size: 22, weight: 700, fill: ACC, k: 'fnet' });
    return sv; };

  /* ---------- tape：線段圖（應用題的份數、比例、和差問題）：每列一條，段落長度依數值，brace 標總和或問號 ---------- */
  R.tape = async p => {
    const sv = el('svg', {}), RW = items(p.rows || p.items), labW = Math.max(0, ...RW.map(r => W(r.label || '', 22))) + (RW.some(r => r.label) ? 24 : 0), tot = r => arr(r.parts || r.segs).reduce((q, s) => q + Math.abs(num(typeof s === 'object' && s ? (s.v != null ? s.v : s.n) : s)) || 0, 0) || num(r.v) || 1;
    const mx = Math.max(...RW.map(tot), 1e-9), Bw = Math.max(260, Math.min(620, AW() - labW - 60)), sc = Bw / mx, H = 46; let y = 0;
    RW.forEach((r, i) => { const c = col(r.color, i), id = r.id || r.label || i, g = el('g', { 'data-k': 'tp:' + id }, sv), P = arr(r.parts || r.segs).length ? arr(r.parts || r.segs).map(s => typeof s === 'object' && s ? s : { v: s }) : [{ v: tot(r) }];
      if (p.braceTop !== false && r.top) { const x1 = tot(r) * sc; el('path', { d: `M${labW},${y + 10} q0,-10 10,-10 H${labW + x1 / 2 - 10} q10,0 10,-10 q0,10 10,10 H${labW + x1 - 10} q10,0 10,10`, fill: 'none', stroke: SUB, 'stroke-width': 1.8 }, g); txt(g, r.top, labW + x1 / 2, y - 18, { size: 21, weight: 700, fill: ACC }); y += 0; }
      if (r.label) txt(g, r.label, labW - 18, y + 14 + H / 2, { anchor: 'end', size: 22, weight: 700, base: 'central' });
      let x = labW; P.forEach((s, k) => { const w = Math.max(14, Math.abs(num(s.v != null ? s.v : s.n)) * sc), sc2 = s.color ? col(s.color, k) : c, q = s.q || s.unknown;
        el('rect', { x, y: y + 14, width: w, height: H, fill: q ? '#fff' : soft(sc2, .22), stroke: sc2, 'stroke-width': 2, 'stroke-dasharray': q ? '6 5' : null, 'data-k': `ts:${id}:${k}`, 'data-grow': 'x' }, g);
        const lb = s.label != null ? String(s.label) : q ? '?' : ''; if (lb) txt(g, lb, x + w / 2, y + 15 + H / 2, { size: W(lb, 20) > w - 8 ? 16 : 20, weight: 700, base: 'central', fill: q ? ACC : INK }); x += w; });
      if (r.total != null || r.bottom != null) { const x1 = x - labW, yb = y + 14 + H + 6; el('path', { d: `M${labW},${yb} q0,10 10,10 H${labW + x1 / 2 - 10} q10,0 10,10 q0,-10 10,-10 H${x - 10} q10,0 10,-10`, fill: 'none', stroke: SUB, 'stroke-width': 1.8 }, g); txt(g, String(r.total != null ? r.total : r.bottom), labW + x1 / 2, yb + 44, { size: 21, weight: 700, fill: ACC }); y += 50; }
      y += H + 34; });
    if (p.note) txt(sv, p.note, labW, y + 6, { anchor: 'start', size: 19, fill: SUB, k: 'tpn' });
    return sv; };

  /* ---------- timing：數位時序圖（CLK、D、Q 的高低電位隨時間）。數位邏輯／正反器／計數器都靠它，
     以前只能用 plot 畫折線（沒有斜邊、沒有 X 未知區、沒有時脈邊緣對齊線）。
     wave 字元：0 1 低高、p/n 時脈（正／負緣）、x 未知（斜線）、z 高阻抗（中線）、. 延續前一格、= 或 2–9 資料段（data 給字） ---------- */
  R.timing = async p => {
    const sv = el('svg', {}), S = items(p.signals || p.rows || p.items || p.waves).map((s, i) => typeof s === 'string' ? { name: 'S' + i, wave: s } : s);
    const wv = s => { let w = String(s.wave != null ? s.wave : s.values != null ? (Array.isArray(s.values) ? s.values.join('') : s.values) : s.clock || /^(clk|clock)$/i.test(s.name || s.label || '') ? 'p'.repeat(+s.cycles || 0) : '').replace(/[\s,|]/g, ''); return w; };
    let n = Math.max(1, ...S.map(s => wv(s).length), +p.cycles || 0); S.forEach(s => { if (!wv(s).length && (s.clock || /^(clk|clock)$/i.test(s.name || s.label || ''))) s.wave = 'p'.repeat(n); });
    n = Math.max(1, ...S.map(s => wv(s).length));
    const nm = s => String(s.name != null ? s.name : s.label != null ? s.label : ''), labW = Math.max(40, ...S.map(s => W(nm(s), 22))) + 22;
    const T = Math.max(26, Math.min(76, (AW() - labW - 30) / n)), H = 34, GAP = 26, sl = Math.min(5, T * .14), top = p.marks ? 30 : 6, X = c => labW + c * T;
    const rowY = i => top + i * (H + GAP), y1 = i => rowY(i), y0 = i => rowY(i) + H, ym = i => rowY(i) + H / 2, yEnd = rowY(S.length - 1) + H + 8;
    /* 格線：每個週期一條淡線；有時脈時，正緣（上升）位置用比較明顯的虛線，讓人一眼看出「D 在這一刻被取樣」 */
    const gg = el('g', { 'data-k': 'tm:grid' }, sv), ck = S.find(s => /p|n/i.test(wv(s)) || s.clock);
    for (let c = 0; c <= n; c++) el('line', { x1: X(c), y1: top - 4, x2: X(c), y2: yEnd, stroke: '#e6e6ec', 'stroke-width': 1 }, gg);
    if (ck && p.edges !== false) { const w = wv(ck); for (let c = 0; c < n; c++) { const ch = w[c] === '.' ? 'p' : w[c]; const ex = ch === 'n' || ch === 'N' ? X(c) + T / 2 : X(c); if (/[pPnN.]/.test(w[c] || '')) el('line', { x1: ex, y1: top - 4, x2: ex, y2: yEnd, stroke: '#c9c9d4', 'stroke-width': 1.2, 'stroke-dasharray': '3 4' }, gg); } }
    let hid = 0; const hatch = c => { const id = 'th' + Math.random().toString(36).slice(2, 7) + hid++; const d = sv.querySelector('defs') || el('defs', {}, sv), pt = el('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, d); el('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: c, 'stroke-width': 1.4, 'stroke-opacity': .55 }, pt); return `url(#${id})`; };
    S.forEach((s, i) => { const c = s.color ? col(s.color, i) : ck === s ? SUB : col(null, i), id = nm(s) || i, g = el('g', { 'data-k': 'tm:' + id }, sv), w = wv(s), D = items(s.data || s.labels);
      txt(g, nm(s), labW - 16, ym(i), { anchor: 'end', size: 22, weight: 700, base: 'central', fill: c });
      /* 把字元轉成「段」：每段 {k: 'lv'(0/1)|'x'|'z'|'d'(資料), v, c0, c1}；時脈每格拆成兩個半格 */
      const seg = []; let prev = null, di = 0; const push = (k, v, a, b, lab) => { const L = seg[seg.length - 1]; if (L && L.k === k && L.v === v && L.c1 === a && k !== 'd') L.c1 = b; else seg.push({ k, v, c0: a, c1: b, lab }); };
      for (let k = 0; k < n; k++) { let ch = w[k] == null ? '.' : w[k]; if (ch === '.') ch = prev == null ? 'x' : prev === 'd' ? '.d' : prev; 
        if (ch === '.d') { seg[seg.length - 1].c1 = k + 1; continue; }
        prev = ch; const lc = ch.toLowerCase();
        if (lc === 'p') { push('lv', 1, k, k + .5); push('lv', 0, k + .5, k + 1); }
        else if (lc === 'n') { push('lv', 0, k, k + .5); push('lv', 1, k + .5, k + 1); }
        else if (ch === '0' || ch === 'l' || ch === 'L') push('lv', 0, k, k + 1);
        else if (ch === '1' || ch === 'h' || ch === 'H') push('lv', 1, k, k + 1);
        else if (lc === 'x') push('x', 0, k, k + 1);
        else if (lc === 'z') push('z', 0, k, k + 1);
        else { const lab = D[di++]; seg.push({ k: 'd', v: 0, c0: k, c1: k + 1, lab: lab == null ? '' : (typeof lab === 'object' ? (lab.label || lab.t || '') : lab) }); prev = 'd'; } }
      /* 高電位底下鋪一層淡色，看得出「什麼時候是 1」；畫線全用 M/L 點，前後兩格同樣點數時會變形過去 */
      seg.forEach((q, j) => { if (q.k !== 'lv' || q.v !== 1) return; const a = X(q.c0), b = X(q.c1), s0 = j && seg[j - 1].k !== 'd' && seg[j - 1].k !== 'x' ? sl : 0, s1 = j + 1 < seg.length ? sl : 0; /* 淡色跟著斜邊走（不是方塊），上下緣跟線貼齊 */
        el('path', { d: `M${a},${y0(i)} L${a + s0},${y1(i)} L${b},${y1(i)} L${b + s1},${y0(i)} Z`, fill: soft(c, .13), 'data-k': `tmf:${id}:${j}`, 'data-grow': 'y' }, g); });
      const pts = []; let part = 0; const flush = () => { if (pts.length > 1) el('path', { d: 'M' + pts.map(q2 => q2.map(v => v.toFixed(1)).join(',')).join(' L'), fill: 'none', stroke: c, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'data-k': `tmw:${id}:${part++}` }, g); pts.length = 0; };
      seg.forEach((q, j) => { const a = X(q.c0), b = X(q.c1);
        if (q.k === 'lv' || q.k === 'z') { const yy = q.k === 'z' ? ym(i) : q.v ? y1(i) : y0(i), pk = j ? seg[j - 1].k : null;
          /* 電位之間的轉換做成小斜邊（示波器上也不是直角）；從 x／資料段出來時由中線斜出去 */
          if (!pts.length) { if (pk === 'x' || pk === 'd') { pts.push([a, ym(i)]); pts.push([a + sl, yy]); } else pts.push([a, yy]); } else pts.push([a + sl, yy]);
          pts.push([b, yy]); }
        else { flush(); const e = Math.min(sl, (b - a) / 3); /* x、資料段：六角形（兩頭斜角），資料寫字、未知畫斜線 */
          el('path', { d: `M${a},${ym(i)} L${a + e},${y1(i)} L${b - e},${y1(i)} L${b},${ym(i)} L${b - e},${y0(i)} L${a + e},${y0(i)} Z`, fill: q.k === 'x' ? hatch(SUB) : soft(c, .16), stroke: q.k === 'x' ? SUB : c, 'stroke-width': 2, 'data-k': `tmd:${id}:${j}` }, g);
          if (q.k === 'd' && q.lab !== '') { const s2 = String(q.lab), fs = Math.min(20, Math.max(12, (b - a - 2 * e - 4) / Math.max(1, s2.length) * 1.7)); txt(g, s2, (a + b) / 2, ym(i) + 1, { size: fs, weight: 700, base: 'central', fill: INK, k: `tml:${id}:${j}` }); } } });
      flush();
      if (s.note) txt(g, s.note, X(n) + 12, ym(i), { anchor: 'start', size: 17, fill: SUB, base: 'central' }); });
    /* 標記：某一刻（第幾格，可小數）畫一條橘色直線＋上方標字，例如「t1」「Q 改變」 */
    items(p.marks || p.markers).forEach((m, k) => { const at = num(typeof m === 'object' ? (m.at != null ? m.at : m.t != null ? m.t : m.x) : m), lb = typeof m === 'object' ? (m.label || m.text || '') : '', c = typeof m === 'object' && m.color ? col(m.color, 0) : ACC;
      if (!isFinite(at)) return; const x = X(Math.max(0, Math.min(n, at))), g = el('g', { 'data-k': 'tmm:' + k }, sv); el('line', { x1: x, y1: top - 6, x2: x, y2: yEnd, stroke: c, 'stroke-width': 2 }, g); if (lb) txt(g, lb, x, top - 12, { size: 18, weight: 700, fill: c }); });
    if (p.note) txt(sv, p.note, labW, yEnd + 30, { anchor: 'start', size: 19, fill: SUB, k: 'tmn' });
    sv.dataset.minf = '18'; return sv; };

  /* ---------- fsm：狀態圖（有限狀態機、Moore／Mealy、序列偵測器、自動機）。以前只能交給流程圖（Mermaid），
     自己轉圈（self-loop）會畫成很遠的繞線、來回兩條箭頭疊在一起、接受狀態沒有雙圈。
     → 狀態排在橢圓上，來回的箭頭各自往外彎、自己轉圈朝外、標籤放在弧線外側；current 標出目前狀態（下一格換掉就會亮到下一個） ---------- */
  R.fsm = async p => {
    const sv = el('svg', {}), sid = s => String(s && typeof s === 'object' ? (s.id != null ? s.id : s.label) : s);
    const T0 = arr(p.transitions || p.edges || p.arrows || p.links).map(t => { if (Array.isArray(t)) return { from: sid(t[0]), to: sid(t[1]), label: t[2] }; if (typeof t === 'string') { const m = t.match(/^\s*(.+?)\s*(?:-+>|→)\s*(.+?)\s*(?:[:：]\s*(.*))?$/); return m ? { from: m[1], to: m[2], label: m[3] } : null; } return t && { from: sid(t.from != null ? t.from : t.a != null ? t.a : t.source), to: sid(t.to != null ? t.to : t.b != null ? t.b : t.target), label: t.label != null ? t.label : t.on != null ? t.on : t.input != null ? (t.output != null ? t.input + '/' + t.output : t.input) : '' }; }).filter(t => t && t.from && t.to);
    let S = arr(p.states || p.nodes).map(s => typeof s === 'object' && s ? { ...s, id: sid(s) } : { id: String(s) });
    T0.forEach(t => [t.from, t.to].forEach(x => { if (!S.some(s => s.id === x)) S.push({ id: x }); }));
    const acc = new Set(arr(p.accept || p.final || p.accepting).map(String)), st0 = String(p.start != null ? p.start : (S.find(s => s.start) || S[0] || {}).id);
    const n = S.length; if (!n) return sv; const Rr = 36, aw = AW();
    /* 同一對狀態的多條轉換合成一條，標籤用逗號接起來 */
    const E = []; T0.forEach(t => { const e = E.find(q => q.from === t.from && q.to === t.to); const lb = t.label == null ? '' : String(t.label); if (e) { if (lb) e.label = e.label ? e.label + ', ' + lb : lb; } else E.push({ from: t.from, to: t.to, label: lb }); });
    const rx = n <= 2 ? Math.min(aw / 2 - 90, 170) : Math.max(130, Math.min(aw / 2 - 110, 70 + n * 48)), ry = n <= 2 ? 0 : Math.max(95, Math.min(170, rx * .62)), cx = rx + 110, cy = ry + 90;
    const P = {}; S.forEach((s, i) => { const th = Math.PI + 2 * Math.PI * i / n + (n >= 4 && n % 2 === 0 ? Math.PI / n : 0); P[s.id] = [cx + rx * Math.cos(th), cy + ry * Math.sin(th)]; });
    const C = [cx, cy], hit = (a, b, ex) => S.some(s => { if (ex.includes(s.id)) return false; const [x, y] = P[s.id], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(a[0] + u * dx - x, a[1] + u * dy - y) < Rr + 14; });
    const eg = el('g', { 'data-k': 'fsm:e' }, sv), cur = new Set(arr(p.current || p.active || p.highlight).map(String)), hot = new Set(arr(p.hot || p.fire || p.taken).map(t => Array.isArray(t) ? t.join('>') : String(t).replace(/\s*(?:-+>|→)\s*/, '>')));
    const LB = []; E.forEach((e, k) => { const a = P[e.from], b = P[e.to], on = hot.has(e.from + '>' + e.to), c = on ? ACC : '#55555f', mk = marker(sv, c), g = el('g', { 'data-k': `ft:${e.from}>${e.to}` }, eg);
      let lx, ly, d;
      if (e.from === e.to) { /* 自己轉圈：朝離中心最遠的方向（只有一個狀態就朝上） */ let ph = n === 1 || (Math.hypot(a[0] - cx, a[1] - cy) < 1) ? -Math.PI / 2 : Math.atan2(a[1] - cy, a[0] - cx); if (n === 2) ph = -Math.PI / 2;
        const p1 = [a[0] + Rr * Math.cos(ph - .55), a[1] + Rr * Math.sin(ph - .55)], p2 = [a[0] + (Rr + 3) * Math.cos(ph + .55), a[1] + (Rr + 3) * Math.sin(ph + .55)], L = Rr * 3.1, c1 = [a[0] + L * Math.cos(ph - .78), a[1] + L * Math.sin(ph - .78)], c2 = [a[0] + L * Math.cos(ph + .78), a[1] + L * Math.sin(ph + .78)];
        d = `M${p1[0].toFixed(1)},${p1[1].toFixed(1)} C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; const rl = Rr * 1.86 + 16 + W(e.label, 19) * .5 * Math.abs(Math.cos(ph)); lx = a[0] + rl * Math.cos(ph); ly = a[1] + rl * Math.sin(ph); }
      else { const rev = E.some(q => q.from === e.to && q.to === e.from), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let nx = -dy / L, ny = dx / L;
        /* 彎的方向：來回兩條各往自己的左手邊彎；擋到別的狀態時往離中心遠的那邊彎 */
        let bend = rev ? .2 : hit(a, b, [e.from, e.to]) ? .32 : 0; if (!rev && bend) { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; } }
        const q = [(a[0] + b[0]) / 2 + nx * bend * L, (a[1] + b[1]) / 2 + ny * bend * L], u1 = Math.atan2(q[1] - a[1], q[0] - a[0]), u2 = Math.atan2(q[1] - b[1], q[0] - b[0]), s1 = [a[0] + Rr * Math.cos(u1), a[1] + Rr * Math.sin(u1)], s2 = [b[0] + (Rr + 3) * Math.cos(u2), b[1] + (Rr + 3) * Math.sin(u2)];
        d = `M${s1[0].toFixed(1)},${s1[1].toFixed(1)} Q${q[0].toFixed(1)},${q[1].toFixed(1)} ${s2[0].toFixed(1)},${s2[1].toFixed(1)}`;
        const mxp = .25 * s1[0] + .5 * q[0] + .25 * s2[0], myp = .25 * s1[1] + .5 * q[1] + .25 * s2[1]; let ox = nx, oy = ny; if (!bend) { if ((mxp - cx) * ox + (myp - cy) * oy < 0 && !(n <= 2)) { ox = -ox; oy = -oy; } if (n <= 2) { ox = 0; oy = -1; } }
        const off = 14 + W(e.label, 19) * .5 * Math.abs(ox), bz = t => [(1 - t) * (1 - t) * s1[0] + 2 * t * (1 - t) * q[0] + t * t * s2[0], (1 - t) * (1 - t) * s1[1] + 2 * t * (1 - t) * q[1] + t * t * s2[1]];
        /* 兩條線在中點交叉時（四個狀態的對角線）兩個標籤會疊在一起 → 沿著線往兩頭試，挑不碰到別的標籤、別的狀態的位置 */
        const lw = W(e.label, 19) + 10; let best = null; for (const t of [.5, .36, .64, .26, .74]) { const m = bz(t), X0 = m[0] + ox * off, Y0 = m[1] + oy * (off - 2) + 6, bad = LB.some(B => Math.abs(B[0] - X0) < (B[2] + lw) / 2 && Math.abs(B[1] - Y0) < 26) || S.some(s2_ => Math.hypot(P[s2_.id][0] - X0, P[s2_.id][1] - Y0) < Rr + 14); if (!bad) { best = [X0, Y0]; break; } if (!best) best = [X0, Y0]; }
        lx = best[0]; ly = best[1]; }
      if (e.label) LB.push([lx, ly, W(e.label, 19) + 10]);
      el('path', { d, fill: 'none', stroke: c, 'stroke-width': on ? 3.2 : 2.2, 'marker-end': mk, 'data-k': `fte:${e.from}>${e.to}` }, g);
      if (e.label) { const t = txt(g, e.label, lx, ly, { size: 19, weight: 700, fill: on ? ACC : INK, base: 'central', k: `ftl:${e.from}>${e.to}` }); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', 5); t.setAttribute('stroke-linejoin', 'round'); } });
    /* 起始箭頭：從外側指進起始狀態 */
    if (P[st0] && p.start !== false) { const a = P[st0]; let ph = n <= 2 ? Math.PI : Math.atan2(a[1] - cy, a[0] - cx); const self = E.some(e => e.from === st0 && e.to === st0); if (self && n > 2) ph += 1.45; const s1 = [a[0] + (Rr + 42) * Math.cos(ph), a[1] + (Rr + 42) * Math.sin(ph)], s2 = [a[0] + (Rr + 3) * Math.cos(ph), a[1] + (Rr + 3) * Math.sin(ph)];
      el('path', { d: `M${s1[0].toFixed(1)},${s1[1].toFixed(1)} L${s2[0].toFixed(1)},${s2[1].toFixed(1)}`, stroke: INK, 'stroke-width': 2.4, fill: 'none', 'marker-end': marker(sv, INK), 'data-k': 'fsm:start' }, sv); if (p.startLabel !== false) txt(sv, p.startLabel || 'start', s1[0] + 18 * Math.cos(ph), s1[1] + 18 * Math.sin(ph) + 6, { size: 16, fill: SUB, anchor: Math.cos(ph) < -.3 ? 'end' : Math.cos(ph) > .3 ? 'start' : 'middle', k: 'fsm:sl' }); }
    S.forEach((s, i) => { const [x, y] = P[s.id], on = cur.has(s.id), isA = s.accept || s.final || acc.has(s.id), c = on ? ACC : s.color ? col(s.color, i) : INK, g = el('g', { 'data-k': 'fs:' + s.id }, sv);
      el('circle', { cx: x, cy: y, r: Rr, fill: on ? soft(ACC, .22) : '#fff', stroke: c, 'stroke-width': on ? 3.4 : 2.4, 'data-k': 'fsc:' + s.id }, g); if (isA) el('circle', { cx: x, cy: y, r: Rr - 6, fill: 'none', stroke: c, 'stroke-width': 2, 'data-k': 'fsa:' + s.id }, g);
      const nm = String(s.label != null ? s.label : s.id), out = s.out != null ? String(s.out) : s.output != null ? String(s.output) : '';
      const fs = Math.min(22, (2 * Rr - 16) / Math.max(1, W(nm, 1))); txt(g, nm, x, out ? y - 8 : y + 1, { size: fs, weight: 700, base: 'central', fill: on ? ACC : INK });
      if (out) { el('line', { x1: x - Rr * .62, y1: y + 6, x2: x + Rr * .62, y2: y + 6, stroke: '#c8c8d0', 'stroke-width': 1.2 }, g); txt(g, out, x, y + 19, { size: 16, weight: 700, base: 'central', fill: SUB }); } });
    if (p.note) txt(sv, p.note, cx, cy + ry + Rr + 74, { size: 19, fill: SUB, k: 'fsn' });
    sv.dataset.minf = '19'; return sv; };

  /* ---------- optics：透鏡／面鏡成像光路圖（凸透鏡、凹透鏡、凹面鏡、凸面鏡）。以前只能用 geo 一條條手畫，
     模型常算錯像的位置、三條主光線交不到同一點。→ 只給 f、物距、物高，程式用 1/p + 1/q = 1/f 算出像，
     三條主光線（平行→過焦點、過光心直走、過焦點→平行）由幾何直接畫，一定交在像的頂端；虛像用虛線延長。
     x、y 分開縮放（仿射變換保留直線和交點，作圖仍然正確），物體很矮也看得清楚 ---------- */
  R.optics = async p => {
    const sv = el('svg', {}), tp = (String(p.type || p.lens || p.mirror || 'convex') + ' ' + String(p.as === 'mirror' ? 'mirror' : '')).toLowerCase(), mir = /mirror|鏡面|面鏡/.test(tp) || p.mirror != null && p.lens == null && !/lens/.test(tp), conc = /concave|凹|diverg/.test(tp);
    let f = Math.abs(num(p.f != null ? p.f : p.focal != null ? p.focal : 10)) || 10; f = mir ? (conc ? f : -f) : (conc ? -f : f);
    const d = Math.abs(num(p.d != null ? p.d : p.do != null ? p.do : p.u != null ? p.u : p.object != null && typeof p.object !== 'object' ? p.object : 2.5 * Math.abs(f))) || 2.5 * Math.abs(f), h = num(p.h != null ? p.h : p.height != null ? p.height : 1) || 1;
    const inf = Math.abs(d - f) < 1e-9, di = inf ? Infinity : 1 / (1 / f - 1 / d), far = !isFinite(di) || Math.abs(di) > 8 * Math.max(d, Math.abs(f)), m = far ? 0 : -di / d, hi = m * h, real = !far && di > 0;
    const sx = x => mir ? -x : x;   /* 鏡子：穿過鏡面之後的路徑在透鏡座標裡算，再左右翻回來 */
    const imgX = far ? null : sx(di), af = Math.abs(f), xsAll = (mir ? [-d, 0, conc ? -af : af, conc ? -2 * af : 2 * af] : [-d, 0, f, -f, 2 * f, -2 * f]).concat(far ? [] : [imgX]), x0 = Math.min(...xsAll) - Math.abs(f) * .35, x1 = Math.max(...xsAll) + Math.abs(f) * .35;
    const Wd = Math.max(360, Math.min(900, AW() - 40)), kx = Wd / (x1 - x0), ymx = Math.max(Math.abs(h), far ? 0 : Math.abs(hi)) * 1.35, Hh = Math.max(150, Math.min(200, Wd * .24)), ky = Hh / ymx;
    const X = x => (x - x0) * kx, Y = y => Hh - y * ky, P = (x, y) => X(x).toFixed(1) + ',' + Y(y).toFixed(1), xL = x0, xR = x1;
    el('line', { x1: X(x0), y1: Y(0), x2: X(x1), y2: Y(0), stroke: '#b8b8c2', 'stroke-width': 1.4, 'stroke-dasharray': '7 5', 'data-k': 'op:axis' }, sv);
    /* 鏡片／鏡面 */
    const lg = el('g', { 'data-k': 'op:lens' }, sv), LH = Math.max(Math.abs(h), far ? 0 : Math.abs(hi), Math.abs(h * f / (f - d)) || 0) * 1.12 * ky, Lh = Math.min(Hh * 1.05, Math.max(LH, Hh * .8)), cx0 = X(0);
    if (!mir) { const bw = 12; el('path', { d: conc ? `M${cx0 - bw},${Hh - Lh} Q${cx0 - 2},${Hh} ${cx0 - bw},${Hh + Lh} L${cx0 + bw},${Hh + Lh} Q${cx0 + 2},${Hh} ${cx0 + bw},${Hh - Lh} Z` : `M${cx0},${Hh - Lh} Q${cx0 + bw * 2},${Hh} ${cx0},${Hh + Lh} Q${cx0 - bw * 2},${Hh} ${cx0},${Hh - Lh} Z`, fill: 'rgba(80,150,230,.16)', stroke: '#3d7fd0', 'stroke-width': 2 }, lg); }
    else { const bow = conc ? 16 : -16; el('path', { d: `M${cx0 + bow},${Hh - Lh} Q${cx0 - bow},${Hh} ${cx0 + bow},${Hh + Lh}`, fill: 'none', stroke: '#3d7fd0', 'stroke-width': 3 }, lg); for (let yy = Hh - Lh + 8; yy < Hh + Lh; yy += 14) { const t = (yy - (Hh - Lh)) / (2 * Lh), xb = (1 - t) * (1 - t) * (cx0 + bow) + 2 * t * (1 - t) * (cx0 - bow) + t * t * (cx0 + bow); el('line', { x1: xb + 2, y1: yy, x2: xb + 11, y2: yy - 8, stroke: '#9bb8dc', 'stroke-width': 1.3 }, lg); } }
    /* 焦點、2F（曲率中心） */
    const pts = mir ? [[-Math.abs(f), 'F'], [-2 * Math.abs(f), 'C']].map(([x, n]) => [conc ? x : -x, n]) : [[-Math.abs(f), 'F'], [Math.abs(f), "F'"], [-2 * Math.abs(f), '2F'], [2 * Math.abs(f), "2F'"]];
    pts.forEach(([x, n]) => { if (x < x0 || x > x1) return; const g = el('g', { 'data-k': 'op:pt:' + n }, sv); el('circle', { cx: X(x), cy: Y(0), r: 4.5, fill: INK }, g); txt(g, n, X(x), Y(0) + 26, { size: 18, weight: 700, fill: SUB }); });
    /* 三條主光線：在透鏡座標算「打到鏡片前」與「穿過之後」，之後的部分翻回（鏡子） */
    const C3 = ['#d1453b', '#2e9d55', '#2f6fd6'], rays = [], fx = -f, y3 = h * f / (f - d);
    rays.push({ hit: [0, h], dir: f > 0 ? [f, -h] : [-f, h], back: [f, 0] });          /* 1. 平行主軸 → 折向（或好像來自）焦點 */
    rays.push({ hit: [0, 0], dir: [d, -h], back: null });                               /* 2. 過光心（鏡子：打到頂點，對稱反射） */
    if (isFinite(y3) && Math.abs(y3) * ky < Hh * 1.25) rays.push({ hit: [0, y3], dir: [1, 0], back: null });   /* 3. 朝焦點 → 平行射出 */
    const rg = el('g', { 'data-k': 'op:rays' }, sv); let yLow = Hh + Lh;
    rays.forEach((r, i) => { const c = C3[i], g = el('g', { 'data-k': 'op:r' + i }, rg), mk = marker(sv, c);
      el('path', { d: `M${P(-d, h)} L${P((r.hit[0] - d) / 2, (r.hit[1] + h) / 2)}`, stroke: c, 'stroke-width': 2.2, fill: 'none', 'marker-end': mk }, g);
      el('path', { d: `M${P((r.hit[0] - d) / 2, (r.hit[1] + h) / 2)} L${P(r.hit[0], r.hit[1])}`, stroke: c, 'stroke-width': 2.2, fill: 'none' }, g);
      /* 穿出：延伸到畫面邊（鏡子是往左邊）；在中途加一個箭頭 */
      const [dx, dy] = r.dir, lim = Math.max(Lh / ky, Math.abs(r.hit[1]) * 1.7), xe = mir ? -x0 : x1; let t = (xe - r.hit[0]) / dx, ye = r.hit[1] + dy * t; if (Math.abs(ye) > lim) { t = (Math.sign(ye) * lim - r.hit[1]) / dy; ye = r.hit[1] + dy * t; }
      const ex = [sx(r.hit[0] + dx * t), ye]; yLow = Math.max(yLow, Y(ye)); const mid = [(r.hit[0] + ex[0]) / 2, (r.hit[1] + ex[1]) / 2];
      el('path', { d: `M${P(r.hit[0], r.hit[1])} L${P(mid[0], mid[1])}`, stroke: c, 'stroke-width': 2.2, fill: 'none', 'marker-end': mk }, g);
      el('path', { d: `M${P(mid[0], mid[1])} L${P(ex[0], ex[1])}`, stroke: c, 'stroke-width': 2.2, fill: 'none' }, g);
      /* 虛像：反向延長線（虛線）回到像的頂端 */
      if (!far && !real) el('path', { d: `M${P(r.hit[0], r.hit[1])} L${P(imgX, hi)}`, stroke: c, 'stroke-width': 1.6, fill: 'none', 'stroke-dasharray': '5 5', opacity: .8 }, g); });
    /* 物體、像：直立箭頭 */
    const arrow = (x, y, c, k, dash, lb) => { const g = el('g', { 'data-k': k }, sv); el('path', { d: `M${P(x, 0)} L${P(x, y)}`, stroke: c, 'stroke-width': 4, fill: 'none', 'stroke-dasharray': dash ? '7 5' : null, 'marker-end': marker(sv, c), 'data-k': k + ':a' }, g); if (lb) txt(g, lb, X(x), y > 0 ? Y(y) - 14 : Y(y) + 30, { size: 19, weight: 700, fill: c, k: k + ':t' }); };
    arrow(-d, h, ACC, 'op:obj', false, p.objLabel || '物');
    if (!far) arrow(imgX, hi, '#8b4fc9', 'op:img', !real, p.imgLabel || (real ? '實像' : '虛像'));
    const auto = far ? '物體在焦點上：不成像（光線平行射出）' : `${real ? '實像' : '虛像'}、${hi * h < 0 ? '倒立' : '正立'}、${Math.abs(Math.abs(m) - 1) < .03 ? '等大' : Math.abs(m) > 1 ? '放大' : '縮小'}（放大率 ${(Math.round(m * 100) / 100)}）`;
    const nt = p.note != null ? p.note : p.auto === false ? '' : auto; if (nt) txt(sv, nt, X(x0), yLow + 40, { anchor: 'start', size: 19, fill: SUB, k: 'op:n' });
    sv.dataset.minf = '18'; return sv; };

  /* ---------- network：圖論的圖（節點＋有權重的邊）：最短路徑、BFS/DFS、最小生成樹、網路拓撲、社群關係。
     流程圖（Mermaid）會把它排成一層一層的樹，權重標籤擠在線上、看不出哪條是走過的路。
     → 力導向排版（固定起點，每次結果一樣），權重放在線的中點（白底），path 走過的邊加粗上色、visited 塗淡色、
     current 亮橘；節點旁的小標籤（v）放距離或順序，下一格改數字會數過去 ---------- */
  R.network = async p => {
    const sv = el('svg', {}), sid = s => String(s && typeof s === 'object' ? (s.id != null ? s.id : s.label) : s);
    const E = arr(p.edges || p.links || p.connections).map(t => { if (Array.isArray(t)) return { a: sid(t[0]), b: sid(t[1]), w: t[2] }; if (typeof t === 'string') { const m = t.match(/^\s*(.+?)\s*(-+>|→|--|-|—)\s*(.+?)\s*(?:[:：]\s*(.*))?$/); return m ? { a: m[1], b: m[3], w: m[4], dir: /[>→]/.test(m[2]) } : null; } return t && { a: sid(t.from != null ? t.from : t.a != null ? t.a : t.source), b: sid(t.to != null ? t.to : t.b != null ? t.b : t.target), w: t.w != null ? t.w : t.weight != null ? t.weight : t.label, dir: t.dir || t.directed, color: t.color }; }).filter(e => e && e.a && e.b);
    const okId = x => x != null && x !== '' && x !== 'undefined' && x !== 'null';   /* 邊少寫一端、點沒有名字：丟掉那一條，其他照畫 */ for (let i = E.length - 1; i >= 0; i--) if (!E[i] || !okId(E[i].a) || !okId(E[i].b)) E.splice(i, 1);
    let N = arr(p.nodes || p.vertices).map(s => typeof s === 'object' && s ? { ...s, id: sid(s) } : { id: String(s) }).filter(s => okId(s.id)); E.forEach(e => [e.a, e.b].forEach(x => { if (!N.some(s => s.id === x)) N.push({ id: x }); }));
    const n = N.length; if (!n) return sv; const dirAll = !!(p.directed || p.digraph), R0 = Math.max(20, Math.min(28, 30 - n * .4)), aw = AW(), BW = Math.max(320, Math.min(860, aw - 60)), BH = aw < 760 ? Math.max(300, Math.min(620, BW * 1.15)) : Math.max(260, Math.min(420, BW * .55));
    /* 排版：有給 pos 就用；否則從圓周出發做力導向（相鄰互吸、所有點互斥），跑固定次數，最後縮放進框 */
    const idx = {}; N.forEach((s, i) => idx[s.id] = i); let X = N.map((s, i) => [Math.cos(2 * Math.PI * i / n + Math.PI) * 1, Math.sin(2 * Math.PI * i / n + Math.PI) * .7]);
    const given = N.every(s => Array.isArray(s.pos) || (s.x != null && s.y != null)); if (given) X = N.map(s => Array.isArray(s.pos) ? [num(s.pos[0]), -num(s.pos[1])] : [num(s.x), -num(s.y)]);
    else if (n > 2) { const k = Math.sqrt(1 / n) * 1.25; for (let it = 0; it < 400; it++) { const D = X.map(() => [0, 0]), tmp = .12 * (1 - it / 400) + .005;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let dx = X[i][0] - X[j][0], dy = X[i][1] - X[j][1], d = Math.hypot(dx, dy) || 1e-3; const f = k * k / d; D[i][0] += dx / d * f; D[i][1] += dy / d * f; D[j][0] -= dx / d * f; D[j][1] -= dy / d * f; }
        E.forEach(e => { const i = idx[e.a], j = idx[e.b]; if (i === j) return; let dx = X[i][0] - X[j][0], dy = X[i][1] - X[j][1], d = Math.hypot(dx, dy) || 1e-3; const f = d * d / k; D[i][0] -= dx / d * f; D[i][1] -= dy / d * f; D[j][0] += dx / d * f; D[j][1] += dy / d * f; });
        X = X.map((q, i) => { const L = Math.hypot(D[i][0], D[i][1]) || 1, m = Math.min(L, tmp); return [q[0] + D[i][0] / L * m, q[1] + D[i][1] / L * m * 1.15]; }); } }
    /* 版面方向跟框一致：手機是直的框，橫長的圖轉 90 度（不然放大後超出畫面） */
    if (!given && n > 2) { const w0 = Math.max(...X.map(q => q[0])) - Math.min(...X.map(q => q[0])), h0 = Math.max(...X.map(q => q[1])) - Math.min(...X.map(q => q[1])); if ((w0 > h0 * 1.15) !== (BW > BH * 1.15) && Math.abs(w0 - h0) > .15 * Math.max(w0, h0)) X = X.map(q => [q[1], q[0]]); }
    const xs = X.map(q => q[0]), ys = X.map(q => q[1]), mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys), sx = (BW - 2 * R0 - 40) / ((mxx - mnx) || 1), sy = (BH - 2 * R0 - 40) / ((mxy - mny) || 1), sc = n <= 2 ? Math.min(sx, 400) : Math.min(sx, sy * 1.6);
    /* 節點半徑跟著名字長度（Router、Printer 不再縮成小字）；任兩點至少隔 2.9 個半徑，不夠就整張放大（手機上不會擠成一團） */
    const RN = {}; N.forEach(s => { const nm = String(s.label != null ? s.label : s.id); RN[s.id] = Math.max(R0, Math.min(52, W(nm, 18) / 2 + 11)); });
    let syy = Math.min(sy, sc), sxx = sc; { let need = 1; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = (X[i][0] - X[j][0]) * sxx, dy = (X[i][1] - X[j][1]) * syy, d = Math.hypot(dx, dy) || 1e-3, want = (RN[N[i].id] + RN[N[j].id]) * 1.45 + 18; if (d < want) need = Math.max(need, want / d); } need = Math.min(need, 3); sxx *= need; syy *= need; }
    const RM = Math.max(...Object.values(RN)), padX = Math.max(0, (BW - 2 * RM - 40 - (mxx - mnx) * sxx) / 2);
    const P = {}; N.forEach((s, i) => P[s.id] = [RM + 20 + (X[i][0] - mnx) * sxx + padX, RM + 34 + (X[i][1] - mny) * syy]);
    const path = arr(p.path || p.route).map(String), PE = new Set(); for (let i = 0; i + 1 < path.length; i++) { PE.add(path[i] + '|' + path[i + 1]); PE.add(path[i + 1] + '|' + path[i]); } arr(p.tree || p.mst || p.hot).forEach(t => { const q = Array.isArray(t) ? t.map(String) : String(t).split(/\s*(?:-+>|→|--|-|—|>|\|)\s*/); if (q.length > 1) { PE.add(q[0] + '|' + q[1]); PE.add(q[1] + '|' + q[0]); } });
    const vis = new Set(arr(p.visited || p.done).map(String).concat(path)), cur = new Set(arr(p.current || p.active).map(String)), dim = PE.size && p.dim !== false;
    const eg = el('g', { 'data-k': 'nw:e' }, sv);
    E.forEach((e, k) => { const a = P[e.a], b = P[e.b], on = PE.has(e.a + '|' + e.b), c = on ? ACC : e.color ? col(e.color, k) : dim ? '#c4c4cc' : '#6e6e78', dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, dir = e.dir || dirAll;
      const rev = dir && E.some(q => q.a === e.b && q.b === e.a), bend = rev ? 16 : 0, nx = -uy, ny = ux, s1 = [a[0] + ux * RN[e.a], a[1] + uy * RN[e.a]], s2 = [b[0] - ux * (RN[e.b] + (dir ? 3 : 0)), b[1] - uy * (RN[e.b] + (dir ? 3 : 0))], q = [(a[0] + b[0]) / 2 + nx * bend * 2, (a[1] + b[1]) / 2 + ny * bend * 2];
      const g = el('g', { 'data-k': `nwe:${e.a}|${e.b}` }, eg); el('path', { d: bend ? `M${s1[0].toFixed(1)},${s1[1].toFixed(1)} Q${q[0].toFixed(1)},${q[1].toFixed(1)} ${s2[0].toFixed(1)},${s2[1].toFixed(1)}` : `M${s1[0].toFixed(1)},${s1[1].toFixed(1)} L${s2[0].toFixed(1)},${s2[1].toFixed(1)}`, stroke: c, 'stroke-width': on ? 4.5 : 2.4, fill: 'none', 'stroke-linecap': 'round', 'marker-end': dir ? marker(sv, c) : null, 'data-k': `nwl:${e.a}|${e.b}` }, g);
      if (e.w != null && e.w !== '') { const mx = bend ? .25 * s1[0] + .5 * q[0] + .25 * s2[0] : (a[0] + b[0]) / 2, my = bend ? .25 * s1[1] + .5 * q[1] + .25 * s2[1] : (a[1] + b[1]) / 2, t = txt(g, e.w, mx, my + 1, { size: 18, weight: 700, base: 'central', fill: on ? ACC : dim ? '#8a8a94' : INK, k: `nww:${e.a}|${e.b}` }); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', 7); t.setAttribute('stroke-linejoin', 'round'); } });
    N.forEach((s, i) => { const [x, y] = P[s.id], on = cur.has(s.id), vi = vis.has(s.id), c = on ? ACC : s.color ? col(s.color, i) : vi && PE.size ? ACC : INK, g = el('g', { 'data-k': 'nwn:' + s.id }, sv);
      const R0 = RN[s.id]; el('circle', { cx: x, cy: y, r: R0, fill: on ? soft(ACC, .3) : vi ? soft(ACC, .13) : '#fff', stroke: c, 'stroke-width': on ? 3.4 : 2.4, 'data-k': 'nwc:' + s.id }, g);
      const nm = String(s.label != null ? s.label : s.id); txt(g, nm, x, y + 1, { size: Math.min(20, Math.max(15, (2 * R0 - 10) / Math.max(1, W(nm, 1)))), weight: 700, base: 'central', fill: on ? ACC : INK });
      const v = s.v != null ? s.v : s.value != null ? s.value : s.dist != null ? s.dist : s.d; if (v != null && v !== '') { const vs = String(v), bw = Math.max(26, W(vs, 16) + 12), bx = x + R0 * .7, by = y - R0 * .95; el('rect', { x: bx - bw / 2, y: by - 12, width: bw, height: 24, rx: 12, fill: on ? ACC : '#2f2f36', 'data-k': 'nwb:' + s.id }, g); txt(g, vs, bx, by + 1, { size: 15, weight: 700, base: 'central', fill: '#fff', k: 'nwv:' + s.id }); } });
    if (p.note) txt(sv, p.note, 20, Math.max(...Object.values(P).map(q => q[1])) + RM + 44, { anchor: 'start', size: 19, fill: SUB, k: 'nwn' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- wave：波（行進波、駐波、縱波）。以前用 plot 畫一條靜止的 sin，看不出「在動」、λ 和振幅要自己標、駐波的節點腹點常標錯位置。
     → 程式算好一個週期的 8～16 個畫面，用 SVG 動畫讓波真的在跑／在振動；λ、A 用括號自動標，駐波的節點（N）腹點（A）由 n 算位置 ---------- */
  R.wave = async p => {
    const sv = el('svg', {}), tp = (String(p.type || p.mode || '') + ' ' + String(p.as || '') + (p.n != null || p.harmonic != null ? ' standing' : '')).toLowerCase() || 'travel', stand = /stand|駐|string|弦|pipe|管/.test(tp), lon = /long|縱|sound|聲|spring/.test(tp) && !stand;
    const aw = AW(), Wd = Math.max(340, Math.min(860, aw - 60)), A = Math.max(34, Math.min(80, Wd * .1)), cy = A + 46, c = col(p.color, 1), F = 16, dur = (num(p.period) || 1.6) + 's', anim = p.animate !== false;
    const nH = Math.max(1, Math.round(num(p.n || p.harmonic || 3))), lamPx = stand ? 2 * Wd / nH : Math.max(120, Math.min(Wd / 2.2, num(p.waves) ? Wd / num(p.waves) : Wd / 2.5));
    const pathAt = (fn, N) => { const q = []; for (let i = 0; i <= N; i++) { const x = Wd * i / N; q.push(x.toFixed(1) + ',' + (cy - fn(x)).toFixed(1)); } return 'M' + q.join(' L'); };
    el('line', { x1: 0, y1: cy, x2: Wd, y2: cy, stroke: '#c9c9d2', 'stroke-width': 1.3, 'stroke-dasharray': '6 5', 'data-k': 'wv:axis' }, sv);
    const g = el('g', { 'data-k': 'wv:main' }, sv), N = 160, k = 2 * Math.PI / lamPx;
    if (lon) { /* 縱波：一排直線，疏密跟著 cos 移動；下方畫對應的壓力曲線 */
      const M = Math.round(Wd / 13), lines = []; for (let i = 0; i <= M; i++) { const x0 = Wd * i / M, ln = el('line', { x1: x0, y1: cy - A, x2: x0, y2: cy + A, stroke: c, 'stroke-width': 2 }, g); lines.push([ln, x0]); }
      if (anim) lines.forEach(([ln, x0]) => { const vals = []; for (let f = 0; f <= F; f++) { const ph = 2 * Math.PI * f / F, x = x0 + 24 * Math.sin(k * x0 - ph); vals.push(x.toFixed(1)); } ['x1', 'x2'].forEach(at => el('animate', { attributeName: at, values: vals.join(';'), dur, repeatCount: 'indefinite' }, ln)); });
      const pr = el('path', { d: pathAt(x => -A * .55 * Math.cos(k * x) - A * 1.9, N), fill: 'none', stroke: SUB, 'stroke-width': 1.8, 'data-k': 'wv:press' }, sv); if (anim) { const vals = []; for (let f = 0; f <= F; f++) { const ph = 2 * Math.PI * f / F; vals.push(pathAt(x => -A * .55 * Math.cos(k * x - ph) - A * 1.9, N)); } el('animate', { attributeName: 'd', values: vals.join(';'), dur, repeatCount: 'indefinite' }, pr); } txt(sv, p.pressLabel || '壓力', Wd + 8, cy + A * 1.9, { anchor: 'start', size: 16, fill: SUB, base: 'central' }); }
    else if (stand) { /* 駐波：兩端固定，包絡線虛線，弦在包絡線之間上下振動 */
      const env = x => A * Math.sin(Math.PI * nH * x / Wd);
      el('path', { d: pathAt(env, N), fill: 'none', stroke: c, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', opacity: .55 }, g); el('path', { d: pathAt(x => -env(x), N), fill: 'none', stroke: c, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', opacity: .55 }, g);
      const s = el('path', { d: pathAt(env, N), fill: 'none', stroke: c, 'stroke-width': 3.2, 'stroke-linecap': 'round', 'data-k': 'wv:s' }, g);
      if (anim) { const vals = []; for (let f = 0; f <= F; f++) { const a = Math.cos(2 * Math.PI * f / F); vals.push(pathAt(x => env(x) * a, N)); } el('animate', { attributeName: 'd', values: vals.join(';'), dur, repeatCount: 'indefinite' }, s); }
      [0, Wd].forEach(x => el('rect', { x: x - (x ? 0 : 10), y: cy - A - 14, width: 10, height: 2 * A + 28, fill: '#8a8a94' }, g));
      if (p.marks !== false) { for (let i = 0; i <= nH; i++) { const x = Wd * i / nH; el('circle', { cx: x, cy, r: 6, fill: INK }, sv); txt(sv, 'N', x, cy + A + 34, { size: 17, weight: 700, fill: INK, k: 'wvN' + i }); }
        for (let i = 0; i < nH; i++) { const x = Wd * (i + .5) / nH; el('circle', { cx: x, cy, r: 5, fill: ACC }, sv); txt(sv, 'A', x, cy + A + 34, { size: 17, weight: 700, fill: ACC, k: 'wvA' + i }); }
        txt(sv, p.legend || 'N 節點（不動）　A 腹點（振幅最大）', 0, cy + A + 66, { anchor: 'start', size: 17, fill: SUB, k: 'wv:lg' }); }
      if (p.lambda !== false && nH >= 2) { const x0 = 0, x1 = 2 * Wd / nH, yb = cy - A - 26; el('path', { d: `M${x0},${yb + 8} V${yb} H${x1} V${yb + 8}`, fill: 'none', stroke: ACC, 'stroke-width': 2 }, sv); txt(sv, 'λ', (x0 + x1) / 2, yb - 8, { size: 22, weight: 700, fill: ACC, k: 'wv:lam' }); } }
    else { /* 行進波：整條 sin 往右跑；λ 標在兩個波峰之間，A 標在第一個波峰 */
      const fn = ph => x => A * Math.sin(k * x - ph), s = el('path', { d: pathAt(fn(0), N), fill: 'none', stroke: c, 'stroke-width': 3.2, 'stroke-linecap': 'round', 'data-k': 'wv:s' }, g);
      if (anim) { const vals = []; for (let f = 0; f <= F; f++) vals.push(pathAt(fn(2 * Math.PI * f / F), N)); el('animate', { attributeName: 'd', values: vals.join(';'), dur, repeatCount: 'indefinite' }, s);
        const lv = live(sv, 'wvdir'); el('path', { d: `M${Wd - 70},${cy + A + 30} H${Wd - 10}`, stroke: SUB, 'stroke-width': 2.2, 'marker-end': marker(sv, SUB) }, lv); txt(lv, p.vLabel || 'v', Wd - 40, cy + A + 22, { size: 18, weight: 700, fill: SUB }); }
      const xc1 = lamPx / 4, xc2 = xc1 + lamPx, yb = cy - A - 18;
      if (p.lambda !== false) { el('path', { d: `M${xc1},${yb + 8} V${yb} H${xc2} V${yb + 8}`, fill: 'none', stroke: ACC, 'stroke-width': 2, 'data-k': 'wv:lb' }, sv); txt(sv, p.lambdaLabel || 'λ', (xc1 + xc2) / 2, yb - 8, { size: 22, weight: 700, fill: ACC, k: 'wv:lam' }); }
      if (p.amp !== false) { const xa = xc2 + lamPx * .5 + 4 > Wd - 30 ? xc1 - 18 : xc1 + lamPx * .5; el('path', { d: `M${xa - 6},${cy - A} H${xa + 6} M${xa},${cy - A} V${cy} M${xa - 6},${cy} H${xa + 6}`, fill: 'none', stroke: '#2f6fd6', 'stroke-width': 2, 'data-k': 'wv:ab' }, sv); txt(sv, p.ampLabel || 'A', xa + 14, cy - A / 2, { anchor: 'start', size: 21, weight: 700, fill: '#2f6fd6', base: 'central', k: 'wv:amp' }); } }
    if (p.note) txt(sv, p.note, 0, cy + A + (stand ? 100 : lon ? A * 1.5 + 36 : 72), { anchor: 'start', size: 19, fill: SUB, k: 'wv:n' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- levels：能階圖（氫原子、光譜線、雷射、分子能階）與半導體能帶（本質／n 型／p 型）。
     以前用 table 或 plot 硬湊，能階不是照能量比例、靠近 0 的能階標籤疊在一起、躍遷箭頭和光子畫不出來。
     → 線照能量比例放；標籤太擠時往上下推開（線不動，用細引線連過去）；每條躍遷一欄，往下＝放出光子（波浪線）、往上＝吸收 ---------- */
  R.levels = async p => {
    const sv = el('svg', {}), aw = AW(), tp = String(p.type || p.mode || p.as || '').toLowerCase();
    if (/band|能帶|semi|n-type|p-type|intrinsic|pn/.test(tp)) return bandDia(p, tp);
    const L = items(p.levels || p.items || p.states).map((q, i) => ({ ...q, E: num(q.E != null ? q.E : q.e != null ? q.e : q.energy != null ? q.energy : q.v != null ? q.v : i), id: String(q.id != null ? q.id : q.n != null ? q.n : q.label) }));
    if (!L.length) return sv; const unit = p.unit || 'eV', Emin = Math.min(...L.map(q => q.E)), Emax = Math.max(...L.map(q => q.E)), H = Math.max(260, Math.min(420, 70 * L.length)), Y = E => 30 + (Emax - E) / ((Emax - Emin) || 1) * H;
    const T = arr(p.transitions || p.jumps || p.arrows).map(t => Array.isArray(t) ? { from: String(t[0]), to: String(t[1]), label: t[2] } : { ...t, from: String(t.from), to: String(t.to) }).filter(t => L.some(q => q.id === t.from) && L.some(q => q.id === t.to));
    const labW = Math.max(...L.map(q => W(q.label, 20))) + 16, eW = Math.max(...L.map(q => W((Math.round(q.E * 100) / 100) + ' ' + unit, 17))) + 14, colW = 64, LW = Math.max(Math.min(aw * .5, 440), Math.min(aw - labW - eW - 80, 130 + T.length * colW * 1.4)), x0 = labW + 10, x1 = x0 + LW;
    /* 標籤推開：由下往上排，至少隔 24px */
    const ys = L.map(q => Y(q.E)), ord = L.map((q, i) => i).sort((a, b) => ys[b] - ys[a]), ly = ys.slice(); for (let r = 0; r < 3; r++) { for (let k = 1; k < ord.length; k++) { const a = ord[k - 1], b = ord[k]; if (ly[a] - ly[b] < 24) ly[b] = ly[a] - 24; } }
    const shift = Math.min(0, Math.min(...ly) - 14); if (shift < 0) { /* 推到太上面就整串往下 */ }
    L.forEach((q, i) => { const g = el('g', { 'data-k': 'lvl:' + q.id }, sv), y = ys[i], c = q.color ? col(q.color, i) : INK;
      el('line', { x1: x0, y1: y, x2: x1, y2: y, stroke: c, 'stroke-width': q.E === Emin ? 3.2 : 2.4, 'data-k': 'lvl:l:' + q.id }, g);
      const yy = ly[i] - shift; if (Math.abs(yy - y) > 1.5) el('path', { d: `M${x0 - 4},${y} L${x0 - 10},${yy}`, stroke: '#b5b5be', 'stroke-width': 1, fill: 'none' }, g);
      txt(g, q.label != null ? q.label : q.id, x0 - 14, yy, { anchor: 'end', size: 20, weight: 700, base: 'central', fill: c });
      if (p.values !== false) txt(g, (Math.round(q.E * 1000) / 1000) + ' ' + unit, x1 + 10, yy, { anchor: 'start', size: 17, base: 'central', fill: SUB }); });
    if (p.ionize !== false && Emax === 0) { el('line', { x1: x0, y1: Y(0) - 0, x2: x1, y2: Y(0), stroke: '#9a9aa4', 'stroke-width': 1.4, 'stroke-dasharray': '6 5' }, sv); }
    T.forEach((t, k) => { const a = L.find(q => q.id === t.from), b = L.find(q => q.id === t.to), down = b.E < a.E, c = t.color ? col(t.color, k) : down ? ['#d1453b', '#2e9d55', '#2f6fd6', '#8b4fc9', '#e0662b'][k % 5] : SUB, x = x0 + 50 + k * ((LW - 80) / Math.max(1, T.length - 1 || 1)) * (T.length > 1 ? 1 : 0), g = el('g', { 'data-k': `lvt:${t.from}>${t.to}` }, sv);
      const ya = Y(a.E), yb = Y(b.E); el('path', { d: `M${x},${ya + (down ? 3 : -3)} L${x},${yb + (down ? -3 : 3)}`, stroke: c, 'stroke-width': 3, fill: 'none', 'marker-end': marker(sv, c) }, g);
      /* 光子：放出時從箭頭中段往右下甩出一條波浪線；吸收時從左邊打進來 */
      const ym = (ya + yb) / 2, wl = 7 + k % 3 * 2, q = []; for (let i = 0; i <= 28; i++) { const u = i / 28, px = down ? x + 8 + u * 58 : x - 66 + u * 58, py = ym + (down ? u * 16 : -16 + u * 16) + Math.sin(u * Math.PI * 2 * 3.5) * 6; q.push(px.toFixed(1) + ',' + py.toFixed(1)); void wl; }
      if (p.photons !== false) el('path', { d: 'M' + q.join(' L'), stroke: c, 'stroke-width': 2, fill: 'none', 'marker-end': down ? marker(sv, c) : null }, g);
      if (t.label != null && t.label !== '') txt(g, t.label, down ? x + 70 : x - 70, down ? ym + 22 : ym - 22, { anchor: down ? 'start' : 'end', size: 16, weight: 700, fill: c }); });
    if (p.note) txt(sv, p.note, 0, 30 + H + 46, { anchor: 'start', size: 19, fill: SUB, k: 'lv:n' });
    sv.dataset.minf = '17'; return sv;
    /* 半導體能帶：上 Ec 導帶、下 Ev 價帶，EF 依型別放（n 型靠近 Ec、p 型靠近 Ev、本質在中間），導帶畫電子、價帶畫電洞 */
    function bandDia(p, tp) { const sv = el('svg', {}), Wd = Math.max(320, Math.min(720, aw - 140)), top = 30, Hc = 60, gap = 150, ev = top + Hc + gap, nT = /n-?type|n 型|^n$|\bn\b/.test(tp) && !/pn/.test(tp), pT = /p-?type|p 型|^p$|\bp\b/.test(tp) && !/pn/.test(tp);
      el('rect', { x: 0, y: top, width: Wd, height: Hc, fill: soft('#2f6fd6', .16), stroke: '#2f6fd6', 'stroke-width': 2, 'data-k': 'bd:cb' }, sv); el('rect', { x: 0, y: ev, width: Wd, height: Hc, fill: soft('#d1453b', .14), stroke: '#d1453b', 'stroke-width': 2, 'data-k': 'bd:vb' }, sv);
      txt(sv, p.cbLabel || '導帶', 14, top + Hc / 2, { anchor: 'start', size: 18, weight: 700, base: 'central', fill: '#2f6fd6' }); txt(sv, p.vbLabel || '價帶', 14, ev + Hc / 2, { anchor: 'start', size: 18, weight: 700, base: 'central', fill: '#d1453b' });
      txt(sv, 'Ec', Wd + 12, top + Hc, { anchor: 'start', size: 20, weight: 700, base: 'central', fill: '#2f6fd6' }); txt(sv, 'Ev', Wd + 12, ev, { anchor: 'start', size: 20, weight: 700, base: 'central', fill: '#d1453b' });
      const yF = nT ? top + Hc + gap * .18 : pT ? ev - gap * .18 : top + Hc + gap / 2; el('line', { x1: 0, y1: yF, x2: Wd, y2: yF, stroke: ACC, 'stroke-width': 2.4, 'stroke-dasharray': '9 6', 'data-k': 'bd:ef' }, sv); txt(sv, 'EF', Wd + 12, yF, { anchor: 'start', size: 20, weight: 700, base: 'central', fill: ACC, k: 'bd:eft' });
      const Eg = p.Eg != null ? p.Eg : p.eg; el('path', { d: `M${Wd * .12},${top + Hc + 4} V${ev - 4}`, stroke: SUB, 'stroke-width': 1.6, 'marker-end': marker(sv, SUB), 'marker-start': marker(sv, SUB) }, sv); txt(sv, 'Eg' + (Eg != null ? ' = ' + Eg + ' eV' : ''), Wd * .12 + 10, (top + Hc + ev) / 2, { anchor: 'start', size: 18, weight: 700, base: 'central', fill: SUB });
      if (!nT && !pT) txt(sv, '', 0, 0, {});
      if (nT || pT) { const dy = nT ? top + Hc + 16 : ev - 16; for (let i = 0; i < 7; i++) { const x = Wd * (.3 + i * .095); el('line', { x1: x - 12, y1: dy, x2: x + 12, y2: dy, stroke: nT ? '#2f6fd6' : '#d1453b', 'stroke-width': 2 }, sv); } txt(sv, nT ? '施體能階 Ed' : '受體能階 Ea', Wd * .97, dy + (nT ? 18 : -18), { anchor: 'end', size: 15, fill: SUB }); }
      const ne = nT ? 9 : pT ? 2 : 4, nh = pT ? 9 : nT ? 2 : 4, rnd = i => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      for (let i = 0; i < ne; i++) el('circle', { cx: Wd * (.24 + .72 * (i + .5) / ne), cy: top + 14 + rnd(i) * 22, r: 7, fill: '#2f6fd6', 'data-k': 'bd:e' + i }, sv);
      for (let i = 0; i < nh; i++) el('circle', { cx: Wd * (.24 + .72 * (i + .5) / nh), cy: ev + Hc - 14 - rnd(i + 9) * 22, r: 7, fill: '#fff', stroke: '#d1453b', 'stroke-width': 2.4, 'data-k': 'bd:h' + i }, sv);
      const nt2 = p.note != null ? p.note : nT ? 'n 型：電子多（多數載子），EF 靠近導帶' : pT ? 'p 型：電洞多（多數載子），EF 靠近價帶' : '本質半導體：電子數 = 電洞數，EF 在中間'; txt(sv, nt2, 0, ev + Hc + 40, { anchor: 'start', size: 19, fill: SUB, k: 'bd:n' });
      sv.dataset.minf = '17'; return sv; } };

  /* ---------- profile：反應能量圖（反應座標 vs 能量）：活化能 Ea、ΔH、放熱／吸熱、加催化劑後較低的峰、中間產物。
     用 plot 畫時模型要自己湊函數，峰常歪掉、Ea／ΔH 的箭頭得手畫還常對錯位置。→ 只給反應物、產物、過渡態能量，曲線用平滑 S 形接起來，箭頭由程式量 ---------- */
  R.profile = async p => {
    const sv = el('svg', {}), aw = AW(), dhW = W(p.dHLabel || (p.dH != null ? 'ΔH = ' + p.dH : 'ΔH < 0'), 18) + 30, Wd = Math.max(300, Math.min(760, aw - 150 - dhW)), Hh = aw < 760 ? 340 : 300, gv = (o, d) => o == null ? d : typeof o === 'object' ? num(o.E != null ? o.E : o.e != null ? o.e : o.v) : num(o), gl = (o, d) => o && typeof o === 'object' && o.label != null ? o.label : d;
    const Er = gv(p.reactants != null ? p.reactants : p.start, 0), Ep = gv(p.products != null ? p.products : p.end, -40), peaks = arr(p.peaks || p.ts || (p.Ea != null ? [Er + num(p.Ea)] : p.peak != null ? [p.peak] : [Math.max(Er, Ep) + 50])).map(q => gv(q, 0)), mids = arr(p.intermediates || p.mid).map(q => gv(q, 0));
    const cat = p.catalyst != null && p.catalyst !== false ? (p.catalyst === true ? peaks.map(v => Er + (v - Er) * .55) : arr(p.catalyst).map(q => gv(q, 0))) : null;
    /* 節點序列：反應物 → 峰 → (中間產物 → 峰)… → 產物 */
    const seq = [Er]; peaks.forEach((v, i) => { seq.push(v); if (i < peaks.length - 1) seq.push(mids[i] != null ? mids[i] : (v + Ep) / 2); }); seq.push(Ep);
    const all = seq.concat(cat || []), lo = Math.min(...all), hi = Math.max(...all), Y = E => 20 + (hi - E) / ((hi - lo) || 1) * Hh, X = t => 60 + t * Wd;
    const curve = (S, c, dash, k) => { const n = S.length - 1, pts = []; for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1], t0 = i / n, t1 = (i + 1) / n; for (let j = (i ? 1 : 0); j <= 24; j++) { const u = j / 24, e = a + (b - a) * (u * u * (3 - 2 * u)); pts.push([X(t0 + (t1 - t0) * u), Y(e)]); } }
      /* 前後各留一段平的（反應物、產物的平台） */ const P0 = [[X(0) - 50, Y(S[0])]].concat(pts, [[X(1) + 50, Y(S[n])]]); return el('path', { d: 'M' + P0.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'), fill: 'none', stroke: c, 'stroke-width': 3.2, 'stroke-dasharray': dash ? '8 6' : null, 'stroke-linejoin': 'round', 'data-k': k }, sv); };
    el('path', { d: `M10,${Y(hi) - 20} V${Hh + 40} H${X(1) + 80 + dhW}`, fill: 'none', stroke: INK, 'stroke-width': 2, 'marker-end': marker(sv, INK), 'data-k': 'pf:ax' }, sv);
    txt(sv, p.yLabel || '能量', 18, Y(hi) - 28, { anchor: 'start', size: 17, fill: SUB }); txt(sv, p.xLabel || '反應進行 →', X(1) + 60 + dhW, Hh + 66, { anchor: 'end', size: 17, fill: SUB });
    curve(seq, '#2f6fd6', false, 'pf:c');
    if (cat) { const cs = [Er]; cat.forEach((v, i) => { cs.push(v); if (i < cat.length - 1) cs.push(mids[i] != null ? mids[i] : (v + Ep) / 2); }); cs.push(Ep); while (cs.length < seq.length) cs.splice(cs.length - 1, 0, cs[cs.length - 2]); curve(cs.length === seq.length ? cs : seq, ACC, true, 'pf:cat'); txt(sv, p.catLabel || '加催化劑', X(.5 / peaks.length) + 30, Y(cat[0]) - 10, { anchor: 'start', size: 17, weight: 700, fill: ACC, k: 'pf:catl' }); }
    txt(sv, gl(p.reactants, '反應物'), X(0) - 20, Y(Er) - 14, { size: 18, weight: 700, fill: INK, k: 'pf:r' }); txt(sv, gl(p.products, '產物'), X(1) + 20, Y(Ep) - 14, { size: 18, weight: 700, fill: INK, k: 'pf:p' });
    /* Ea：從反應物平台量到第一個峰（垂直雙向箭頭，放在峰的左側一點） */
    const pk = Y(peaks[0]), xe = X(.5 / (peaks.length * 2 - 1 + 1)) - 26; el('line', { x1: X(0) - 50, y1: Y(Er), x2: xe + 30, y2: Y(Er), stroke: '#b5b5be', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, sv);
    if (p.showEa !== false) { el('path', { d: `M${xe},${Y(Er) - 3} V${pk + 3}`, stroke: '#d1453b', 'stroke-width': 2.2, 'marker-end': marker(sv, '#d1453b'), 'marker-start': marker(sv, '#d1453b'), 'data-k': 'pf:ea' }, sv); txt(sv, p.EaLabel || ('Ea' + (p.Ea != null ? ' = ' + p.Ea : '')), xe - 8, (Y(Er) + pk) / 2, { anchor: 'end', size: 18, weight: 700, base: 'central', fill: '#d1453b', k: 'pf:eat' }); }
    /* ΔH：右邊，從反應物高度量到產物高度 */
    if (p.showDH !== false && Math.abs(Er - Ep) > 1e-9) { const xh = X(1) + 66; el('line', { x1: X(0), y1: Y(Er), x2: xh + 10, y2: Y(Er), stroke: '#b5b5be', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, sv); el('path', { d: `M${xh},${Y(Er) + (Ep < Er ? 3 : -3)} V${Y(Ep) + (Ep < Er ? -3 : 3)}`, stroke: '#2e9d55', 'stroke-width': 2.2, 'marker-end': marker(sv, '#2e9d55'), 'data-k': 'pf:dh' }, sv);
      const l1 = p.dHLabel || ('ΔH' + (p.dH != null ? ' = ' + p.dH : Ep < Er ? ' < 0' : ' > 0')), l2 = p.dHLabel ? '' : Ep < Er ? '放熱' : '吸熱', ym = (Y(Er) + Y(Ep)) / 2; txt(sv, l1, xh + 10, ym - (l2 ? 11 : 0), { anchor: 'start', size: 18, weight: 700, base: 'central', fill: '#2e9d55', k: 'pf:dht' }); if (l2) txt(sv, l2, xh + 10, ym + 14, { anchor: 'start', size: 17, base: 'central', fill: '#2e9d55', k: 'pf:dht2' }); }
    if (p.note) txt(sv, p.note, 10, Hh + 96, { anchor: 'start', size: 19, fill: SUB, k: 'pf:n' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- dist：機率分布（統計）。以前常態分布只能用 plot 自己寫 exp 公式，面積、σ 刻度、陰影都要模型算，常算錯或沒標；
     → 給 μ、σ、要塗的範圍，引擎畫曲線、標 σ 刻度、算面積（機率）寫在陰影裡。另有二項／卜瓦松（長條）、直方圖、盒鬚圖 ---------- */
  R.dist = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, Wd = Math.max(360, Math.min(820, aw - 90)), Hh = ph ? 300 : 260, base = Hh + 30;
    const ty = String(p.type || p.dist || p.as || '').toLowerCase(), fmt = v => { const a = Math.abs(v); return a >= 1000 ? String(Math.round(v)) : String(+v.toFixed(a >= 100 ? 1 : a >= 1 ? 2 : 3)); };
    const erf = x => { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + .3275911 * x), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return s * y; };
    const Phi = z => .5 * (1 + erf(z / Math.SQRT2)), pct = a => a >= .9995 ? (a * 100).toFixed(2) + '%' : a < .001 ? (a * 100).toFixed(3) + '%' : (a * 100).toFixed(1).replace(/\.0$/, '') + '%';
    /* 塗哪一段：{from,to}｜{lt:x}｜{gt:x}｜[a,b]｜頂層 from/to/lt/gt */
    const rng = () => { let s = p.shade != null ? p.shade : p.area != null ? p.area : (p.from != null || p.to != null || p.lt != null || p.gt != null) ? p : null; if (s == null || s === false) return null; if (Array.isArray(s)) return [s[0] == null ? -Infinity : num(s[0]), s[1] == null ? Infinity : num(s[1])];
      if (typeof s === 'object') { if (s.lt != null || s.le != null || s.below != null) return [-Infinity, num(s.lt != null ? s.lt : s.le != null ? s.le : s.below)]; if (s.gt != null || s.ge != null || s.above != null) return [num(s.gt != null ? s.gt : s.ge != null ? s.ge : s.above), Infinity]; if (s.from == null && s.to == null) return null; /* shade:{} 什麼範圍都沒給：不塗色（以前顯示 P(X ≤ Infinity)） */ return [s.from == null ? -Infinity : num(s.from), s.to == null ? Infinity : num(s.to)]; } return null; };
    const R0 = (r => r && (isNaN(r[0]) || isNaN(r[1]) || r[0] === -Infinity && r[1] === Infinity) ? null : r)(rng()), hc = col(p.color || '藍', 0);
    const axis = (x0, x1, k) => el('path', { d: `M${x0},${base} H${x1}`, stroke: INK, 'stroke-width': 2, fill: 'none', 'marker-end': marker(sv, INK), 'data-k': k }, sv);
    /* ---- 盒鬚圖 ---- */
    if (/box/.test(ty)) { const its = arr(p.items || p.groups || (p.data || p.min != null ? [p] : [])).map((it, i) => { const d = arr(it.data || it.values).map(num).sort((a, b) => a - b), qt = q => { if (!d.length) return 0; const h = (d.length - 1) * q, lo = Math.floor(h); return d[lo] + (d[Math.min(lo + 1, d.length - 1)] - d[lo]) * (h - lo); };
        let f = d.length ? { min: d[0], q1: qt(.25), med: qt(.5), q3: qt(.75), max: d[d.length - 1] } : { min: num(it.min), q1: num(it.q1), med: num(it.median != null ? it.median : it.med), q3: num(it.q3), max: num(it.max) }, out = [];
        if (d.length && it.outliers !== false) { const iqr = f.q3 - f.q1, lo = f.q1 - 1.5 * iqr, hi = f.q3 + 1.5 * iqr; out = d.filter(v => v < lo || v > hi); const inn = d.filter(v => v >= lo && v <= hi); if (inn.length) { f.min = inn[0]; f.max = inn[inn.length - 1]; } }
        return { f, out, label: it.label || it.name || '', c: col(it.color, i) }; });
      if (!its.length) return sv; const all = its.flatMap(o => [o.f.min, o.f.max].concat(o.out)), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo || 1) * .08, X = v => 60 + (v - lo + pad) / (hi - lo + 2 * pad) * Wd, bh = 54, gap = its.length > 1 ? 70 : 0, lw = Math.max(0, ...its.map(o => W(o.label, 19))) + (its.some(o => o.label) ? 20 : 0);
      const g = el('g', { transform: `translate(${lw},0)` }, sv), yb = (its.length === 1 ? 110 : 40) + its.length * (bh + 74) + 10;
      its.forEach((o, i) => { const y = (its.length === 1 ? 110 : 40) + i * (bh + 74), f = o.f, k = 'bx' + i, c = o.c; if (o.label) txt(sv, o.label, lw - 14, y + bh / 2, { anchor: 'end', size: 19, weight: 700, base: 'central', k: k + ':l' });
        el('path', { d: `M${X(f.min)},${y + bh / 2} H${X(f.q1)} M${X(f.q3)},${y + bh / 2} H${X(f.max)} M${X(f.min)},${y + 12} V${y + bh - 12} M${X(f.max)},${y + 12} V${y + bh - 12}`, stroke: INK, 'stroke-width': 2.4, fill: 'none', 'data-k': k + ':w' }, g);
        el('rect', { x: X(f.q1), y, width: Math.max(2, X(f.q3) - X(f.q1)), height: bh, rx: 6, fill: soft(c, .22), stroke: c, 'stroke-width': 2.6, 'data-k': k + ':b', 'data-grow': 'x' }, g);
        el('path', { d: `M${X(f.med)},${y - 2} V${y + bh + 2}`, stroke: c, 'stroke-width': 4, 'data-k': k + ':m' }, g);
        o.out.forEach((v, j) => { el('circle', { cx: X(v), cy: y + bh / 2, r: 5, fill: '#fff', stroke: '#d1453b', 'stroke-width': 2.2, 'data-k': k + ':o' + j }, g); txt(g, fmt(v), X(v), y + bh + 24, { size: 16, weight: 700, fill: '#d1453b', k: k + ':ov' + j }); if (its.length === 1 && j === 0) txt(g, '離群值', X(v), y + bh / 2 - 16, { size: 14, fill: '#d1453b', k: k + ':on' }); });
        /* 五個數字寫在盒子下面、名稱寫在上面；跟左邊那個太近就換到第二排 */ const vs = [['最小', f.min], ['Q₁', f.q1], ['中位數', f.med], ['Q₃', f.q3], ['最大', f.max]], endR = [-1e9, -1e9], endN = [-1e9, -1e9];
        vs.forEach(([n, v], j) => { const x = X(v), w = W(fmt(v), 17), r = x - w / 2 > endR[0] + 8 ? 0 : 1; endR[r] = x + w / 2; txt(g, fmt(v), x, y + bh + 24 + r * 22, { size: 17, weight: 700, fill: j === 2 ? c : INK, k: k + ':v' + j });
          if (its.length === 1) { const wn = W(n, 14), rn = x - wn / 2 > endN[0] + 8 ? 0 : 1; endN[rn] = x + wn / 2; txt(g, n, x, y - 10 - rn * 18, { size: 14, fill: SUB, k: k + ':n' + j }); } });
        if (its.length === 1 && p.iqr !== false) { const yq = y - 62; el('path', { d: `M${X(f.q1)},${yq} H${X(f.q3)}`, stroke: '#2e9d55', 'stroke-width': 2, 'marker-start': marker(sv, '#2e9d55'), 'marker-end': marker(sv, '#2e9d55'), 'data-k': k + ':iq' }, g); txt(g, 'IQR = ' + fmt(f.q3 - f.q1), (X(f.q1) + X(f.q3)) / 2, yq - 10, { size: 16, weight: 700, fill: '#2e9d55', k: k + ':iqt' }); } });
      if (p.note) txt(sv, p.note, 10, yb + 44, { anchor: 'start', size: 18, fill: SUB, k: 'bx:n' }); 
      sv.dataset.minf = '17'; return sv; }
    /* ---- 離散：二項、卜瓦松、自訂機率表、直方圖 ---- */
    const isHist = /hist/.test(ty) || (!ty && p.data && !p.mu), isBin = /binom/.test(ty) || (p.n != null && p.p != null), isPoi = /pois/.test(ty) || p.lambda != null, isPmf = /pmf|discrete/.test(ty) || Array.isArray(p.probs) || (Array.isArray(p.items) && p.items.length > 0 && p.items.every(it => typeof it === 'number' || (it && it.p != null)));
    if (isHist || isBin || isPoi || isPmf) { let ks = [], ps = [], lab = [], tot = 1, wide = false, edges = null;
      if (isBin) { const n = Math.max(1, Math.min(40, Math.round(num(p.n)))), q = num(p.p); let c = 1; for (let k = 0; k <= n; k++) { if (k) c = c * (n - k + 1) / k; ks.push(k); ps.push(c * Math.pow(q, k) * Math.pow(1 - q, n - k)); } }
      else if (isPoi) { const L = num(p.lambda != null ? p.lambda : p.mean) || 1, kmax = Math.min(40, Math.ceil(L + 4 * Math.sqrt(L) + 2)); let t = Math.exp(-L); for (let k = 0; k <= kmax; k++) { if (k) t = t * L / k; ks.push(k); ps.push(t); } }
      else if (isHist) { const d = arr(p.data).map(num); if (!d.length) return sv; const mn = Math.min(...d), mx = Math.max(...d), nb = Math.max(3, Math.min(16, Math.round(num(p.bins) || Math.ceil(Math.log2(d.length) + 1)))), raw = ((mx - mn) || 1) / nb, mag = Math.pow(10, Math.floor(Math.log10(raw))), bw = num(p.width) || [1, 2, 2.5, 5, 10].map(q => q * mag).find(q => q >= raw * .999), b0 = p.start != null ? num(p.start) : Math.floor(mn / bw) * bw, m = Math.max(1, Math.ceil((mx - b0) / bw + 1e-9)); edges = []; for (let i = 0; i <= m; i++) edges.push(b0 + i * bw); ps = new Array(m).fill(0); d.forEach(v => { ps[Math.min(m - 1, Math.max(0, Math.floor((v - b0) / bw + 1e-9)))]++; }); ks = ps.map((_, i) => i); tot = d.length; wide = true; }
      else { const its = arr(p.items || p.probs); its.forEach((it, i) => { if (typeof it === 'object') { ks.push(it.x != null ? it.x : it.k != null ? it.k : it.label != null ? it.label : i); ps.push(num(it.p != null ? it.p : it.v)); } else { ks.push(p.xs ? p.xs[i] : i); ps.push(num(it)); } }); }
      if (!ps.length) return sv; const n = ps.length, pm = Math.max(...ps) || 1, bw = Wd / n, X = i => 60 + i * bw, H = v => v / pm * Hh, inR = k => R0 && typeof k === 'number' && k >= R0[0] - 1e-9 && k <= R0[1] + 1e-9;
      el('path', { d: `M40,${30} V${base}`, stroke: INK, 'stroke-width': 1.6, fill: 'none', 'data-k': 'ds:ay' }, sv); axis(40, 80 + Wd, 'ds:ax');
      let acc = 0; const every = Math.max(1, Math.ceil(n / (ph ? 10 : 16)));
      ps.forEach((v, i) => { const on = inR(ks[i]) || (arr(p.hl).includes(ks[i])), c = R0 || p.hl ? (on ? hc : soft(hc, .35)) : hc; if (on) acc += v; const w = wide ? bw - 2 : Math.max(6, bw * .62), x = wide ? X(i) + 1 : X(i) + (bw - w) / 2;
        el('rect', { x, y: base - H(v), width: w, height: Math.max(.5, H(v)), rx: wide ? 2 : 4, fill: c, 'data-k': 'ds:b' + i, 'data-grow': 'y' }, sv);
        if (!wide && i % every === 0) txt(sv, String(ks[i]), X(i) + bw / 2, base + 24, { size: 16, fill: SUB, k: 'ds:x' + i });
        if (wide && v && n <= 14) txt(sv, String(v), X(i) + bw / 2, base - H(v) - 8, { size: 15, weight: 700, fill: INK, k: 'ds:c' + i });
        if (!wide && n <= 8) txt(sv, fmt(v), X(i) + bw / 2, base - H(v) - 8, { size: 15, weight: 700, fill: on || !R0 ? INK : SUB, k: 'ds:c' + i }); });
      if (edges) edges.forEach((e, i) => { if (i % every === 0 || i === edges.length - 1) txt(sv, fmt(e), 60 + i * bw, base + 24, { size: 15, fill: SUB, k: 'ds:e' + i }); });
      txt(sv, p.yLabel || (isHist ? '次數' : 'P(X = k)'), 44, 18, { anchor: 'start', size: 16, fill: SUB }); txt(sv, p.xLabel || (isHist ? '' : 'k'), 80 + Wd, base + 26, { anchor: 'end', size: 17, fill: SUB });
      /* 平均線＋標題式 */ const mu = isBin ? num(p.n) * num(p.p) : isPoi ? num(p.lambda != null ? p.lambda : p.mean) : null; if (mu != null && p.showMean !== false) { const xm = X(ks.indexOf(Math.round(mu)) >= 0 ? 0 : 0) + (mu - ks[0] + .5) * bw; el('path', { d: `M${xm},${base} V${20}`, stroke: ACC, 'stroke-width': 2, 'stroke-dasharray': '6 5', 'data-k': 'ds:mu' }, sv); txt(sv, (isBin ? 'np = ' : 'λ = ') + fmt(mu), xm + 8, 34, { anchor: 'start', size: 17, weight: 700, fill: ACC, k: 'ds:mut' }); }
      if (R0 && !isHist) { const s = (R0[0] === -Infinity ? 'P(X ≤ ' + fmt(R0[1]) + ')' : R0[1] === Infinity ? 'P(X ≥ ' + fmt(R0[0]) + ')' : 'P(' + fmt(R0[0]) + ' ≤ X ≤ ' + fmt(R0[1]) + ')') + ' = ' + (acc / tot).toFixed(4).replace(/0+$/, '').replace(/\.$/, ''); txt(sv, p.areaLabel || s, 80 + Wd, -12, { anchor: 'end', size: 19, weight: 700, fill: hc, k: 'ds:area' }); }
      const ttl = isBin ? `B(n = ${p.n}, p = ${p.p})` : isPoi ? `Poisson(λ = ${p.lambda != null ? p.lambda : p.mean})` : ''; if (ttl && p.showTitle !== false) txt(sv, ttl, 80 + Wd, R0 ? 12 : -12, { anchor: 'end', size: 17, fill: SUB, k: 'ds:ttl' });
      if (p.note) txt(sv, p.note, 10, base + 62, { anchor: 'start', size: 18, fill: SUB, k: 'ds:n' }); sv.dataset.minf = '16'; return sv; }
    /* ---- 連續：常態（可疊幾條比較） ---- */
    const curves = arr(p.items || p.curves).length ? arr(p.items || p.curves).map((c, i) => ({ mu: num(c.mu != null ? c.mu : c.mean), s: num(c.sigma != null ? c.sigma : c.sd) || 1, label: c.label || '', c: col(c.color, i) })) : [{ mu: num(p.mu != null ? p.mu : p.mean), s: num(p.sigma != null ? p.sigma : p.sd != null ? p.sd : p.std) || 1, label: p.label || '', c: hc }];
    const sym = p.mu == null && p.mean == null && p.sigma == null && p.sd == null && !arr(p.items || p.curves).length, lo = Math.min(...curves.map(c => c.mu - 3.6 * c.s)), hi = Math.max(...curves.map(c => c.mu + 3.6 * c.s)), f = (c, x) => Math.exp(-.5 * ((x - c.mu) / c.s) ** 2) / (c.s * Math.sqrt(2 * Math.PI)), fm = Math.max(...curves.map(c => f(c, c.mu)));
    const X = x => 60 + (x - lo) / (hi - lo) * Wd, Y = y => base - y / fm * Hh, pth = (c, a, b) => { const pts = []; for (let i = 0; i <= 160; i++) { const x = a + (b - a) * i / 160; pts.push(X(x).toFixed(1) + ',' + Y(f(c, x)).toFixed(1)); } return pts; };
    axis(40, 80 + Wd, 'nd:ax'); const c0 = curves[0];
    /* 68-95-99.7：三種深淺的帶＋每帶的百分比 */
    if (p.rule || p.empirical) { [[3, .12], [2, .22], [1, .38]].forEach(([k, a]) => { const pts = pth(c0, c0.mu - k * c0.s, c0.mu + k * c0.s); el('polygon', { points: `${X(c0.mu - k * c0.s)},${base} ${pts.join(' ')} ${X(c0.mu + k * c0.s)},${base}`, fill: soft(c0.c, a), 'data-k': 'nd:r' + k }, sv); });
      [[.5, '34.1%'], [1.5, '13.6%'], [2.5, '2.1%']].forEach(([z, s], j) => [-1, 1].forEach(sg => { const x = c0.mu + sg * z * c0.s, yy = j < 2 ? (Y(f(c0, x)) + base) / 2 + 8 : Y(f(c0, x)) - 22; txt(sv, s, X(x), yy, { size: j < 2 ? 18 : 15, weight: 700, fill: j < 2 ? INK : SUB, k: 'nd:rp' + j + sg }); }));
      const br = (k, y, s) => { el('path', { d: `M${X(c0.mu - k * c0.s)},${y} H${X(c0.mu + k * c0.s)}`, stroke: SUB, 'stroke-width': 1.6, 'marker-start': marker(sv, SUB), 'marker-end': marker(sv, SUB), 'data-k': 'nd:br' + k }, sv); txt(sv, s, X(c0.mu), y - 7, { size: 15, weight: 700, fill: SUB, k: 'nd:brt' + k }); };
      br(1, base + 70, '68%'); br(2, base + 96, '95%'); br(3, base + 122, '99.7%'); }
    else if (R0) { const a = Math.max(lo, R0[0]), b = Math.min(hi, R0[1]), pts = pth(c0, a, b); el('polygon', { points: `${X(a)},${base} ${pts.join(' ')} ${X(b)},${base}`, fill: soft(c0.c, .4), 'data-k': 'nd:sh' }, sv);
      const P = Phi((R0[1] - c0.mu) / c0.s) - Phi((R0[0] - c0.mu) / c0.s), xc = (a + b) / 2, wpx = X(b) - X(a), s = p.areaLabel || (p.showP ? 'P = ' + P.toFixed(4) : pct(P)), yin = (Y(f(c0, xc)) + base) / 2 + 6;
      if (wpx > W(s, 20) + 12 && base - Y(f(c0, xc)) > 46) { const t = txt(sv, s, X(xc), yin, { size: 20, weight: 700, fill: INK, k: 'nd:pa' }); t.setAttribute('stroke', soft(c0.c, .4)); t.setAttribute('stroke-width', 8); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke-linejoin', 'round'); }
      else { const xr = R0[1] === Infinity || b >= hi - 1e-9 ? X(a) + 30 : R0[0] === -Infinity || a <= lo + 1e-9 ? X(b) - 30 : X(xc), yt = Y(f(c0, Math.min(Math.max(xc, lo), hi))) - 60, sw = W(s, 19) + 10, side0 = xr > 60 + Wd / 2 ? 1 : -1, side = side0, tx = side > 0 ? Math.min(xr + 40, 84 + Wd - sw) : Math.max(xr - 40, sw - 4), inv = px => lo + (px - 60) / Wd * (hi - lo), L0 = side > 0 ? tx : tx - sw, L1 = side > 0 ? tx + sw : tx; let ym = base - 70; for (let q = L0; q <= L1; q += 6) ym = Math.min(ym, Y(f(c0, inv(q))) - 14); ym = Math.max(ym, 24); el('path', { d: `M${xr},${base - 8} L${tx},${ym + 6}`, stroke: SUB, 'stroke-width': 1.4, 'data-k': 'nd:pl' }, sv); txt(sv, s, tx + side * 6, ym, { anchor: side > 0 ? 'start' : 'end', size: 19, weight: 700, fill: INK, k: 'nd:pa' }); }
      [[R0[0], a], [R0[1], b]].forEach(([r, v], j) => { if (!isFinite(r) || v <= lo || v >= hi) return; el('path', { d: `M${X(v)},${base} V${Y(f(c0, v))}`, stroke: c0.c, 'stroke-width': 2, 'data-k': 'nd:bd' + j }, sv); }); }
    curves.forEach((c, i) => { el('path', { d: 'M' + pth(c, lo, hi).join(' L'), fill: 'none', stroke: c.c, 'stroke-width': 3.4, 'stroke-linejoin': 'round', 'data-k': 'nd:c' + i }, sv);
      if (c.label) { const xl = c.mu + c.s * .9; txt(sv, c.label, X(xl) + 10, Y(f(c, xl)) - 8, { anchor: 'start', size: 18, weight: 700, fill: c.c, k: 'nd:cl' + i }); } });
    /* 平均線、σ 刻度：一條曲線時刻在 μ±kσ；幾條比較時只標各自的 μ */
    if (curves.length === 1) { el('path', { d: `M${X(c0.mu)},${base} V${Y(fm) - 6}`, stroke: SUB, 'stroke-width': 1.4, 'stroke-dasharray': '5 5', 'data-k': 'nd:mu' }, sv);
      for (let k = -3; k <= 3; k++) { const x = X(c0.mu + k * c0.s); el('path', { d: `M${x},${base - 6} V${base + 6}`, stroke: INK, 'stroke-width': 2, 'data-k': 'nd:t' + k }, sv); const sl = k === 0 ? 'μ' : (k < 0 ? 'μ−' : 'μ+') + (Math.abs(k) === 1 ? '' : Math.abs(k)) + 'σ';
        if (sym) txt(sv, sl, x, base + 26, { size: 17, weight: k ? null : 700, fill: k ? SUB : INK, k: 'nd:tl' + k }); else { txt(sv, fmt(c0.mu + k * c0.s), x, base + 26, { size: 17, weight: k ? null : 700, fill: INK, k: 'nd:tl' + k }); if (!(p.rule || p.empirical)) txt(sv, k === 0 ? 'μ' : (k > 0 ? '+' : '−') + (Math.abs(k) === 1 ? '' : Math.abs(k)) + 'σ', x, base + 48, { size: 14, fill: SUB, k: 'nd:tz' + k }); } } }
    else curves.forEach((c, i) => { if (curves.findIndex(d => Math.abs(d.mu - c.mu) < 1e-9) < i) return; el('path', { d: `M${X(c.mu)},${base - 6} V${base + 6}`, stroke: c.c, 'stroke-width': 2.4, 'data-k': 'nd:t' + i }, sv); txt(sv, fmt(c.mu), X(c.mu), base + 26, { size: 17, weight: 700, fill: c.c, k: 'nd:tl' + i }); });
    /* 指定的點（某個人的分數）：直線到曲線＋圓點＋名字 */
    arr(p.marks || p.points).forEach((m, i) => { const x = num(typeof m === 'object' ? m.x : m), lb = typeof m === 'object' ? (m.label || '') : ''; if (x < lo || x > hi) return; const y = Y(f(c0, x)); el('path', { d: `M${X(x)},${base} V${y}`, stroke: ACC, 'stroke-width': 2.2, 'data-k': 'nd:m' + i }, sv); el('circle', { cx: X(x), cy: y, r: 6, fill: ACC, 'data-k': 'nd:md' + i }, sv); if (lb) txt(sv, lb + (curves.length === 1 && !sym ? `（z = ${fmt((x - c0.mu) / c0.s)}）` : ''), X(x), y - 14, { size: 17, weight: 700, fill: ACC, k: 'nd:mt' + i }); });
    if (p.title !== false && !sym && curves.length === 1) txt(sv, p.title || `N(μ = ${fmt(c0.mu)}, σ = ${fmt(c0.s)})`, 80 + Wd, 14, { anchor: 'end', size: 17, fill: SUB, k: 'nd:ttl' });
    if (p.note) txt(sv, p.note, 10, base + (p.rule || p.empirical ? 156 : 80), { anchor: 'start', size: 18, fill: SUB, k: 'nd:n' });
    sv.dataset.minf = '16'; return sv; };

  /* ---------- ptree：機率樹狀圖。以前只能用 graph（流程圖）畫，分支上的機率擠在線上、葉子的乘積要模型自己算（常算錯）；
     → 給每層分支的名稱和機率，引擎由左往右排、機率寫在分支線上方、葉子自動乘出整條路徑的機率（分數就約分），hl 標出要的路徑 ---------- */
  R.ptree = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760;
    const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
    const rat = v => { const s = String(v == null ? '' : v).trim(), m = s.match(/^(-?\d+)\s*\/\s*(\d+)$/); if (m) return [+m[1], +m[2]]; const x = parseFloat(s); if (!isFinite(x)) return null; const m2 = s.match(/^-?\d+(?:\.(\d+))?$/); if (m2) { const d = Math.pow(10, (m2[1] || '').length), n = Math.round(x * d), g = gcd(n, d); return [n / g, d / g]; } return [x, 1]; };
    const mul = (a, b) => { if (!a || !b) return null; const n = a[0] * b[0], d = a[1] * b[1], g = Number.isInteger(n) && Number.isInteger(d) ? gcd(n, d) : 1; return [n / g, d / g]; };
    const show = r => !r ? '' : r[1] === 1 ? String(+r[0].toFixed(4)) : r[1] <= 1000 && Number.isInteger(r[0]) ? r[0] + '/' + r[1] : String(+(r[0] / r[1]).toFixed(4));
    const kids = n => arr(n && (n.branches || n.children || n.items || n.kids)).map(c => typeof c === 'string' ? { label: c } : c);
    let root = p.root && typeof p.root === 'object' ? p.root : { label: p.root || p.start || '', branches: p.branches || p.children || p.items };
    /* levels 簡寫：[[{label,p}…], [{label,p}…]] 每層一樣的分支（取後放回、丟兩次硬幣） */
    if (!kids(root).length && Array.isArray(p.levels)) { const build = d => d >= p.levels.length ? [] : arr(p.levels[d]).map(c => ({ ...(typeof c === 'string' ? { label: c } : c), branches: build(d + 1) })); root = { label: root.label || '', branches: build(0) }; }
    const hl = arr(p.hl || p.path).map(String), leaves = [], nodes = [];
    let depth = 0; const walk = (n, d, path, pr) => { depth = Math.max(depth, d); const ch = kids(n); const o = { n, d, path, pr, ch: [] }; nodes.push(o); if (!ch.length) { o.leaf = leaves.length; leaves.push(o); } else ch.forEach(c => o.ch.push(walk(c, d + 1, path.concat(String(c.label != null ? c.label : c.name || '')), mul(pr, rat(c.p != null ? c.p : c.prob))))); return o; };
    const top = walk(root, 0, [], [1, 1]); if (!leaves.length) return sv;
    const lab = o => String(o.n.label != null ? o.n.label : o.n.name || ''), maxL = Math.max(...nodes.map(o => W(lab(o), 20))), showProd = p.product !== false, pw = showProd ? Math.max(...leaves.map(o => W(o.path.join(p.sep || '') + ' = ' + show(o.pr), 17))) + 24 : 0;
    const Wd = Math.max(360, Math.min(900, aw - 60)), colW = Math.max(ph ? 110 : 150, Math.min(240, (Wd - pw - maxL - 30) / Math.max(1, depth))), gapY = ph ? 58 : 50;
    const y = o => o.ch.length ? (y(o.ch[0]) + y(o.ch[o.ch.length - 1])) / 2 : 30 + o.leaf * gapY, r0 = lab(top) ? (W(lab(top), 20) + 18) / 2 : 0, X = d => 20 + r0 + d * colW, onPath = o => hl.length && o.path.length <= hl.length && o.path.every((s, i) => s === hl[i]);
    const hc = col(p.color || '橘', 0), lc = '#9a9aa6';
    const draw = (o, i) => { const x0 = X(o.d), y0 = y(o), w0 = W(lab(o), 20);
      o.ch.forEach((c, j) => { const x1 = X(c.d), y1 = y(c), on = onPath(c), sx = x0 + (o.d === 0 && !lab(o) ? 0 : w0 / 2 + 10), ex = x1 - W(lab(c), 20) / 2 - 10, k = 'pt:' + c.path.join('>');
        el('path', { d: `M${sx},${y0} L${ex},${y1}`, stroke: on ? hc : lc, 'stroke-width': on ? 3.6 : 2.2, fill: 'none', 'stroke-linecap': 'round', 'data-k': k + ':e' }, sv);
        const pv = c.n.p != null ? c.n.p : c.n.prob; if (pv != null) { const mx = (sx + ex) / 2, my = (y0 + y1) / 2, up = y1 <= y0, t = txt(sv, String(pv), mx, my + (up ? -10 : 22), { size: 17, weight: 700, fill: on ? hc : '#2f6fd6', k: k + ':p' }); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', 6); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke-linejoin', 'round'); }
        const cx = x1, cy = y1, lw = W(lab(c), 20) + 18; el('rect', { x: cx - lw / 2, y: cy - 17, width: lw, height: 34, rx: 17, fill: on ? soft(hc, .2) : '#f6f6f8', stroke: on ? hc : '#d6d6dc', 'stroke-width': on ? 2.4 : 1.4, 'data-k': k + ':b' }, sv); txt(sv, lab(c), cx, cy, { size: 19, weight: 700, base: 'central', fill: INK, k: k + ':t' });
        if (!c.ch.length && showProd) { const s = (p.sep != null || c.path.every(s => s.length <= 2) ? c.path.join(p.sep != null ? p.sep : '') : '') , v = show(c.pr); if (v) { const t2 = txt(sv, (s ? s + '：' : '') + v, cx + lw / 2 + 16, cy, { anchor: 'start', size: 17, weight: on ? 700 : null, base: 'central', fill: on ? hc : SUB, k: k + ':pr' }); } }
        draw(c, j); }); };
    if (lab(top)) { el('rect', { x: X(0) - r0, y: y(top) - 17, width: 2 * r0, height: 34, rx: 17, fill: '#f6f6f8', stroke: '#d6d6dc', 'stroke-width': 1.4, 'data-k': 'pt:root:b' }, sv); txt(sv, lab(top), X(0), y(top), { size: 19, weight: 700, base: 'central', k: 'pt:root:t' }); }
    draw(top, 0);
    /* 要的路徑加總（hl 給多條時）：hlSum true */ if (p.note || p.total) txt(sv, p.note || p.total, 10, 30 + leaves.length * gapY + 18, { anchor: 'start', size: 18, fill: SUB, k: 'pt:n' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- unitcircle：單位圓三角函數。以前用 geo／plot 自己算點座標，sin、cos 線段常畫反、特殊角的值寫錯、角度弧沒畫；
     → 給角度（30、"π/6"、"135°"），引擎畫半徑、cos（水平藍）、sin（垂直紅）、tan（切線綠）、角度弧，特殊角寫出精確值 ---------- */
  R.unitcircle = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, Rr = ph ? 170 : 165;
    const pa = v => { if (v == null || v === '') return null; if (typeof v === 'number') return p.rad ? v * 180 / Math.PI : v; let s = String(v).replace(/\s/g, '').replace(/pi/gi, 'π'); if (/°$/.test(s)) return parseFloat(s); if (/π/.test(s)) { const m = s.match(/^(-?\d*\.?\d*)π(?:\/(\d+))?$/); if (m) { const a = m[1] === '' ? 1 : m[1] === '-' ? -1 : parseFloat(m[1]); return a * 180 / (m[2] ? +m[2] : 1); } } const x = parseFloat(s); return isFinite(x) ? (p.rad ? x * 180 / Math.PI : x) : null; };
    const cT = { 0: '1', 30: '√3/2', 45: '√2/2', 60: '1/2', 90: '0' }, sT = { 0: '0', 30: '1/2', 45: '√2/2', 60: '√3/2', 90: '1' }, tT = { 0: '0', 30: '√3/3', 45: '1', 60: '√3', 90: '不存在' };
    /* 精確值：參考角＋象限決定正負 */ const exact = d0 => { if (Math.abs(d0 - Math.round(d0)) > 1e-9) return null; const d = ((Math.round(d0) % 360) + 360) % 360, ref = d <= 90 ? d : d <= 180 ? 180 - d : d <= 270 ? d - 180 : 360 - d; if (!(ref in cT)) return null;
      const sc = d < 90 || d > 270 ? 1 : -1, ss = d < 180 ? 1 : -1, sg = (v, k) => v === '0' || v === '不存在' || k > 0 ? v : '−' + v; return { c: sg(cT[ref], sc), s: sg(sT[ref], ss), t: sg(tT[ref], sc * ss) }; };
    const radStr = d => { const r = Math.round(d); if (Math.abs(d - r) > 1e-9) return (d * Math.PI / 180).toFixed(2); if (r === 0) return '0'; const g = (a, b) => b ? g(b, a % b) : a, k = g(Math.abs(r), 180), n = r / k, m = 180 / k; return (n === 1 ? '' : n === -1 ? '−' : n) + 'π' + (m === 1 ? '' : '/' + m); };
    const deg = pa(p.angle != null ? p.angle : p.theta != null ? p.theta : p.deg), ang = deg == null ? null : deg * Math.PI / 180, O = [Rr + 70, Rr + 60], P = (x, y) => [O[0] + x * Rr, O[1] - y * Rr], show = new Set(arr(p.show || (deg == null ? [] : ['sin', 'cos'])).map(s => String(s).toLowerCase()));
    const cS = '#2f6fd6', sS = '#d1453b', tS = '#2e9d55';
    el('path', { d: `M${O[0] - Rr - 40},${O[1]} H${O[0] + Rr + 46}`, stroke: INK, 'stroke-width': 1.8, fill: 'none', 'marker-end': marker(sv, INK), 'data-k': 'uc:x' }, sv); el('path', { d: `M${O[0]},${O[1] + Rr + 40} V${O[1] - Rr - 46}`, stroke: INK, 'stroke-width': 1.8, fill: 'none', 'marker-end': marker(sv, INK), 'data-k': 'uc:y' }, sv);
    txt(sv, 'x', O[0] + Rr + 50, O[1] + 24, { size: 18, fill: SUB }); txt(sv, 'y', O[0] + 16, O[1] - Rr - 40, { size: 18, fill: SUB });
    el('circle', { cx: O[0], cy: O[1], r: Rr, fill: 'none', stroke: '#8b8b96', 'stroke-width': 2.4, 'data-k': 'uc:c' }, sv);
    (p.special ? [] : [[1, 0, '1', 12, 22], [-1, 0, '−1', -14, 22], [0, 1, '1', -14, -8], [0, -1, '−1', -18, 18]]).forEach(([x, y, s, dx, dy], i) => { const q = P(x, y); txt(sv, s, q[0] + dx, q[1] + dy, { size: 16, fill: SUB, k: 'uc:u' + i }); });
    if (p.signs || p.quadrants) { const sg = p.signs === 'astc' || p.quadrants === 'astc' ? [['All', '全正'], ['S', 'sin +'], ['T', 'tan +'], ['C', 'cos +']] : [['(+, +)', ''], ['(−, +)', ''], ['(−, −)', ''], ['(+, −)', '']]; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], i) => { const m = (45 + 90 * i) * Math.PI / 180, th = ang == null ? null : Math.atan2(Math.sin(ang), Math.cos(ang)), d1 = th == null ? 9 : Math.atan2(Math.sin(th - m), Math.cos(th - m)), d2 = th == null || !show.has('tan') ? 9 : Math.atan2(Math.sin(th + Math.PI - m), Math.cos(th + Math.PI - m)), dd = Math.abs(d1) < Math.abs(d2) ? d1 : d2, mm = Math.abs(dd) < .5 ? m - Math.sign(dd || 1) * .5 : m, q = P(.6 * Math.cos(mm), .6 * Math.sin(mm)); txt(sv, sg[i][0], q[0], q[1] - (sg[i][1] ? 8 : -6), { size: 19, weight: 700, fill: '#9a9aa6', k: 'uc:q' + i }); if (sg[i][1]) txt(sv, sg[i][1], q[0], q[1] + 16, { size: 14, fill: '#9a9aa6', k: 'uc:qs' + i }); }); }
    /* 特殊角：圓上每個特殊角一個點＋弧度 */
    if (p.special) { const ds = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330]; ds.forEach(d => { const a = d * Math.PI / 180, q = P(Math.cos(a), Math.sin(a)), r2 = Rr + (ph ? 24 : 28), lx = O[0] + Math.cos(a) * r2, ly = O[1] - Math.sin(a) * r2; el('circle', { cx: q[0], cy: q[1], r: 4, fill: '#8b8b96', 'data-k': 'uc:s' + d }, sv); const ax = d % 180 === 0, ay = d % 180 === 90, t = txt(sv, p.special === 'deg' ? d + '°' : radStr(d), lx + (ay ? 14 : 0) + (d === 0 ? -6 : d === 180 ? 6 : 0), ly + 6 + (ax ? -14 : 0) + (d === 90 ? 8 : d === 270 ? -4 : 0), { size: 14, fill: SUB, k: 'uc:sl' + d }); t.setAttribute('text-anchor', ay ? 'start' : Math.cos(a) > 0 ? 'start' : 'end'); }); }
    let vals = null;
    if (ang != null) { const c = Math.cos(ang), s = Math.sin(ang), Q = P(c, s), F = P(c, 0); vals = exact(deg);
      /* 角度弧 */ const ra = 38, sweep = Math.abs(deg) % 360 || (deg ? 360 : 0), lg = sweep > 180 ? 1 : 0, A = [O[0] + ra, O[1]], B = [O[0] + ra * Math.cos(ang), O[1] - ra * Math.sin(ang)]; if (sweep) el('path', { d: `M${A[0]},${A[1]} A${ra},${ra} 0 ${lg} ${deg > 0 ? 0 : 1} ${B[0].toFixed(1)},${B[1].toFixed(1)}`, fill: 'none', stroke: ACC, 'stroke-width': 2.4, 'marker-end': marker(sv, ACC), 'data-k': 'uc:arc' }, sv);
      const am = ang / 2, alr = ra + 22; txt(sv, p.angleLabel || 'θ', O[0] + alr * Math.cos(am), O[1] - alr * Math.sin(am) + 7, { size: 19, weight: 700, fill: ACC, k: 'uc:th' });
      if (show.has('tan') && Math.abs(c) > .08) { const T = P(1, Math.tan(ang)), lim = Math.abs(Math.tan(ang)) < 2.2; if (lim) { el('path', { d: `M${O[0]},${O[1]} L${T[0]},${T[1]}`, stroke: tS, 'stroke-width': 1.6, 'stroke-dasharray': '6 5', fill: 'none', 'data-k': 'uc:tx' }, sv); el('path', { d: `M${P(1, 0)[0]},${P(1, 0)[1]} L${T[0]},${T[1]}`, stroke: tS, 'stroke-width': 4, 'data-k': 'uc:tan' }, sv); txt(sv, 'tan θ', T[0] + 10, (P(1, 0)[1] + T[1]) / 2 + 6, { anchor: 'start', size: 17, weight: 700, fill: tS, k: 'uc:tant' }); el('circle', { cx: T[0], cy: T[1], r: 4.5, fill: tS, 'data-k': 'uc:tp' }, sv); } }
      el('path', { d: `M${O[0]},${O[1]} L${Q[0]},${Q[1]}`, stroke: INK, 'stroke-width': 3, 'data-k': 'uc:r' }, sv); txt(sv, '1', (O[0] + Q[0]) / 2 - 12 * s, (O[1] + Q[1]) / 2 - 12 * c + 6, { size: 17, fill: SUB, k: 'uc:r1' });
      if (show.has('cos')) { el('path', { d: `M${O[0]},${O[1]} L${F[0]},${F[1]}`, stroke: cS, 'stroke-width': 5, 'stroke-linecap': 'round', 'data-k': 'uc:cos' }, sv); txt(sv, 'cos θ', (O[0] + F[0]) / 2, O[1] + (s >= 0 ? 26 : -12), { size: 17, weight: 700, fill: cS, k: 'uc:cost' }); }
      if (show.has('sin')) { el('path', { d: `M${F[0]},${F[1]} L${Q[0]},${Q[1]}`, stroke: sS, 'stroke-width': 5, 'stroke-linecap': 'round', 'data-k': 'uc:sin' }, sv); const t = txt(sv, 'sin θ', F[0] + (c >= 0 ? 10 : -10), (F[1] + Q[1]) / 2 + 6, { anchor: c >= 0 ? 'start' : 'end', size: 17, weight: 700, fill: sS, k: 'uc:sint' }); }
      else el('path', { d: `M${F[0]},${F[1]} L${Q[0]},${Q[1]}`, stroke: '#b5b5be', 'stroke-width': 1.4, 'stroke-dasharray': '4 4', 'data-k': 'uc:sd' }, sv);
      el('circle', { cx: Q[0], cy: Q[1], r: 7, fill: ACC, 'data-k': 'uc:P' }, sv);
      const pl = p.pointLabel || (vals ? `(${vals.c}, ${vals.s})` : `(${c.toFixed(2)}, ${s.toFixed(2)})`), lx = Q[0] + (c >= 0 ? 12 : -12), ly = Q[1] + (s >= 0 ? -14 : 26); txt(sv, 'P' + pl, lx, ly, { anchor: c >= 0 ? 'start' : 'end', size: 18, weight: 700, fill: ACC, k: 'uc:Pt' }); }
    /* 數值：平板放右邊、手機放下面 */
    if (ang != null && p.values !== false) { const c = Math.cos(ang), s = Math.sin(ang), rows = [['θ', (Math.round(deg * 100) / 100) + '° = ' + radStr(deg), ACC], ['sin θ', vals ? vals.s : s.toFixed(3), sS], ['cos θ', vals ? vals.c : c.toFixed(3), cS]]; if (show.has('tan') || p.values === 'all') rows.push(['tan θ', vals ? vals.t : Math.abs(c) < 1e-9 ? '不存在' : (s / c).toFixed(3), tS]);
      const x0 = ph ? 30 : O[0] + Rr + 90, y0 = ph ? O[1] + Rr + 80 : O[1] - rows.length * 22; rows.forEach(([a, b, cc], i) => { const y = y0 + i * (ph ? 36 : 44); txt(sv, a, x0, y, { anchor: 'start', size: 20, weight: 700, fill: cc, k: 'uc:v' + i }); txt(sv, '= ' + b, x0 + 72, y, { anchor: 'start', size: 20, weight: 700, fill: INK, k: 'uc:vv' + i }); }); }
    if (p.note) txt(sv, p.note, 10, O[1] + Rr + (ph && ang != null ? 80 + 4 * 36 + 10 : 80), { anchor: 'start', size: 18, fill: SUB, k: 'uc:n' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- punnett：棋盤方格（遺傳）。以前用 table 畫，配子、格子裡的基因型、比例都要模型自己排，常把 aA 寫反、比例算錯；
     → 給雙親基因型（"Aa"、"AaBb"），引擎拆配子、填格子（大寫在前）、依顯隱性上色、底下寫基因型與表現型比例 ---------- */
  R.punnett = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760;
    const g1 = String(p.p1 || p.mother || p.a || (arr(p.parents)[0]) || 'Aa').replace(/\s/g, ''), g2 = String(p.p2 || p.father || p.b || (arr(p.parents)[1]) || 'Aa').replace(/\s/g, '');
    /* X 連鎖：寫 "XᴬXᵃ"、"XAXa"、"XaY" 都可以 */ const xl = /X/.test(g1 + g2) && /Y/.test(g1 + g2);
    const genes = g => { if (xl) { const m = g.match(/X[A-Za-z]?|Y/g) || []; return [m]; } const out = []; for (let i = 0; i + 1 < g.length; i += 2) out.push([g[i], g[i + 1]]); return out; };
    const gam = g => { const gs = genes(g); return gs.reduce((acc, pair) => acc.flatMap(a => [...new Set(pair)].length === 1 && !xl ? [a + pair[0]] : pair.map(x => a + x)), ['']).filter((v, i, a) => p.unique === false || a.indexOf(v) === i); };
    const G1 = gam(g1), G2 = gam(g2), n = G1.length, m = G2.length;
    const ord = s => [...s].sort((a, b) => (a.toLowerCase() === b.toLowerCase() ? (a === a.toUpperCase() ? -1 : 1) : 0)).join('');
    const combine = (a, b) => { if (xl) { const xs = [a, b].sort((u, v) => u === 'Y' ? 1 : v === 'Y' ? -1 : (u < v ? -1 : 1)); return xs.join(''); } let s = ''; for (let i = 0; i < a.length; i++) s += ord(a[i] + b[i]); return s; };
    const traits = p.traits || {}, T0 = Object.values(traits)[0], tn = (d, L) => { const t = traits[L] || traits[L.toLowerCase()] || (xl ? T0 : null); return t ? (Array.isArray(t) ? t[d ? 0 : 1] : (d ? t : '非' + t)) : null; };
    const pheno = gt => { if (xl) { const xs = gt.match(/X[A-Za-z]?/g) || [], male = /Y/.test(gt), up = x => x.length > 1 && x[1] === x[1].toUpperCase(), dom = xs.some(up); return (male ? '男' : '女') + (dom ? (!male && !xs.every(up) ? '・帶因' : '・顯') : '・隱'); }
      let s = ''; for (let i = 0; i < gt.length; i += 2) s += gt[i] === gt[i].toUpperCase() ? gt[i].toUpperCase() + '_' : gt[i].toLowerCase() + gt[i].toLowerCase(); return s; };
    const L0 = ((g1 + g2).match(/X([A-Za-z])/) || [])[1] || 'A', pname = ph0 => { if (xl) { const sx = ph0[0], k = ph0.slice(2), d = k !== '隱', t = tn(d, L0.toUpperCase()); return sx + (t ? ' ' + t : d ? ' 顯性' : ' 隱性') + (k === '帶因' ? '（帶因）' : ''); }
      const parts = []; for (let i = 0; i < ph0.length; i += 2) { const L = ph0[i].toUpperCase(), d = ph0[i + 1] === '_', t = tn(d, L); parts.push(t || ph0.slice(i, i + 2)); } return parts.join('、'); };
    /* X 連鎖的等位基因寫成上標（Xᴬ）*/ const sup = t => { if (!xl || !t) return t; const s0 = t.textContent; t.textContent = ''; (s0.match(/X[A-Za-z]?|Y|[^XY]+/g) || []).forEach(tok => { if (/^X[A-Za-z]$/.test(tok)) { el('tspan', {}, t).textContent = 'X'; const q = el('tspan', { dy: -8, 'font-size': '0.7em' }, t); q.textContent = tok[1]; el('tspan', { dy: 8 }, t).textContent = '\u200b'; } else el('tspan', {}, t).textContent = tok; }); return t; };
    const cells = G1.map(a => G2.map(b => combine(a, b))), phs = [...new Set(cells.flat().map(pheno))].sort((a, b) => (b.match(/_/g) || []).length - (a.match(/_/g) || []).length), PAL2 = ['#2f6fd6', '#2e9d55', '#e0662b', '#9b59b6', '#d1453b', '#16a3a3'], pc = ph0 => PAL2[phs.indexOf(ph0) % PAL2.length];
    const cs = Math.max(56, Math.min(ph ? 96 : 110, (Math.min(aw, ph ? aw : 640) - 120) / Math.max(n, m))), fs = Math.max(15, Math.min(24, cs / (G1[0].length * 2 > 4 ? 3.6 : 2.6))), x0 = 90, y0 = 90;
    sup(txt(sv, p.label1 || ('♀ ' + g1), x0 - 14, y0 - 54, { anchor: 'end', size: 18, weight: 700, fill: '#d1453b', k: 'pn:p1' })); sup(txt(sv, p.label2 || ('♂ ' + g2), x0 + m * cs / 2, y0 - 54, { size: 18, weight: 700, fill: '#2f6fd6', k: 'pn:p2' }));
    G2.forEach((b, j) => sup(txt(sv, b, x0 + j * cs + cs / 2, y0 - 16, { size: fs + 2, weight: 700, fill: '#2f6fd6', k: 'pn:g2' + j })));
    G1.forEach((a, i) => sup(txt(sv, a, x0 - 16, y0 + i * cs + cs / 2, { anchor: 'end', size: fs + 2, weight: 700, base: 'central', fill: '#d1453b', k: 'pn:g1' + i })));
    const hl = new Set(arr(p.hl).map(String));
    cells.forEach((row, i) => row.forEach((gt, j) => { const ph0 = pheno(gt), c = pc(ph0), on = hl.size ? hl.has(gt) || hl.has(ph0) || hl.has(pname(ph0)) : true; el('rect', { x: x0 + j * cs, y: y0 + i * cs, width: cs, height: cs, fill: on ? soft(c, .2) : '#f6f6f8', stroke: '#c9c9d0', 'stroke-width': 1.6, 'data-k': `pn:c${i}_${j}` }, sv); sup(txt(sv, gt, x0 + j * cs + cs / 2, y0 + i * cs + cs / 2, { size: fs, weight: 700, base: 'central', fill: on ? c : '#b5b5be', k: `pn:t${i}_${j}` })); }));
    el('rect', { x: x0, y: y0, width: m * cs, height: n * cs, fill: 'none', stroke: INK, 'stroke-width': 2.4, rx: 4, 'data-k': 'pn:box' }, sv);
    /* 比例：基因型（化簡）與表現型 */ const cnt = (f) => { const mp = new Map(); cells.flat().forEach(gt => { const k = f(gt); mp.set(k, (mp.get(k) || 0) + 1); }); return [...mp]; }, gcd = (a, b) => b ? gcd(b, a % b) : a;
    const ratio = list => { const g = list.reduce((q, [, v]) => gcd(q, v), 0) || 1; return list.map(([k, v]) => [k, v / g]); };
    const gtR = ratio(cnt(x => x).sort((a, b) => a[0] < b[0] ? -1 : 1)), phR = ratio(cnt(pheno).sort((a, b) => phs.indexOf(a[0]) - phs.indexOf(b[0])));
    let ty = y0 + n * cs + 46; const tx = ph ? 10 : x0 + m * cs + 50, tyStart = ph ? ty : y0 + 20; ty = tyStart;
    if (p.ratio !== false) { txt(sv, '基因型', tx, ty, { anchor: 'start', size: 17, fill: SUB, k: 'pn:gl' });
      if (gtR.length <= 4) { const s = gtR.map(([k]) => k).join(' : ') + '\u2003=\u2003' + gtR.map(([, v]) => v).join(' : '); sup(txt(sv, s, tx, ty + 28, { anchor: 'start', size: 19, weight: 700, fill: INK, k: 'pn:gr' })); ty += 70; }
      else { /* 種類多（雙基因 9 種）：每列 3 個「AaBb ×4」 */ const per = 3, cw = Math.max(...gtR.map(([k, v]) => W(k + ' ×' + v, 17))) + 22; gtR.forEach(([k, v], i) => sup(txt(sv, k + ' ×' + v, tx + (i % per) * cw, ty + 28 + Math.floor(i / per) * 26, { anchor: 'start', size: 17, weight: 700, fill: INK, k: 'pn:gr' + i }))); ty += 28 + Math.ceil(gtR.length / per) * 26 + 22; } }
    if (p.ratio !== false) { txt(sv, '表現型', tx, ty, { anchor: 'start', size: 17, fill: SUB, k: 'pn:pl' }); let yy = ty + 28; const per = ph ? 1 : 1; phR.forEach(([k, v], i) => { el('rect', { x: tx, y: yy - 8, width: 16, height: 16, rx: 4, fill: pc(k), 'data-k': 'pn:pk' + i }, sv); txt(sv, pname(k) + '\u2003' + v, tx + 26, yy, { anchor: 'start', size: 19, weight: 700, fill: pc(k), base: 'central', k: 'pn:pt' + i }); yy += 32; }); txt(sv, '比例 ' + phR.map(([, v]) => v).join(' : '), tx, yy + 6, { anchor: 'start', size: 18, weight: 700, fill: INK, k: 'pn:pr' }); ty = yy + 40; }
    if (p.note) txt(sv, p.note, 10, Math.max(ty, y0 + n * cs + 46) + 10, { anchor: 'start', size: 18, fill: SUB, k: 'pn:n' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- market：供需圖（經濟）。以前用 plot 畫兩條線，均衡點、虛線投影、移動後的新均衡、價格上下限的短缺量、消費者／生產者剩餘都要模型算座標，常對不上；
     → 給需求、供給（"P = 100 - 2Q" 或預設），引擎算均衡、畫投影、shift 畫移動箭頭與新均衡、ceiling／floor 畫短缺或過剩、surplus 塗剩餘三角形 ---------- */
  R.market = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, Wd = ph ? Math.min(aw - 120, 440) : Math.min(520, aw - 420), Hh = ph ? 400 : 380;
    const lin = (v, d) => { if (v == null) return d; if (typeof v === 'object') return { a: num(v.a != null ? v.a : v.intercept), b: num(v.b != null ? v.b : v.slope) }; const s = String(v).replace(/\s/g, '').replace(/^P=/i, '').replace(/[−–]/g, '-'), m = s.match(/([-+]?\d*\.?\d*)\*?Q/i), b = m ? (m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : parseFloat(m[1])) : 0, a = parseFloat(s.replace(/([-+]?\d*\.?\d*)\*?Q/i, '') || '0') || 0; return { a, b }; };
    const D = lin(p.demand, { a: 10, b: -1 }), S = lin(p.supply, { a: 2, b: 1 }); if (D.b > 0) D.b = -D.b;   /* P = a + bQ */
    const eq = (d, s) => { const q = (s.a - d.a) / (d.b - s.b); return [q, d.a + d.b * q]; };
    const sh = v => v == null ? 0 : typeof v === 'number' ? v : /right|增|右|up|上/.test(v) ? 1 : /left|減|左|down|下/.test(v) ? -1 : 0, shD = sh(p.shift && (p.shift.demand != null ? p.shift.demand : p.shift.D)), shS = sh(p.shift && (p.shift.supply != null ? p.shift.supply : p.shift.S));
    const [q0, p0] = eq(D, S), dP = Math.abs(p0) * .5 || 2, D2 = shD ? { a: D.a + (Math.abs(shD) === 1 ? shD * dP : shD), b: D.b } : null, S2 = shS ? { a: S.a - (Math.abs(shS) === 1 ? shS * dP : shS), b: S.b } : null;
    const [q1, p1] = eq(D2 || D, S2 || S), dQ = d => -d.a / d.b, Qx = Math.max(dQ(D), D2 ? dQ(D2) : 0, q0 * 1.6, q1 * 1.4) * 1.02, Px = Math.max(D.a, D2 ? D2.a : 0, S.a + S.b * Qx, S2 ? S2.a + S2.b * Qx : 0, p0 * 1.6) * 1.04;
    const X = q => 70 + q / Qx * Wd, Y = v => 30 + (1 - v / Px) * Hh, base = Y(0), fmt = v => String(+v.toFixed(2)), dc = '#2f6fd6', scc = '#d1453b';
    el('path', { d: `M70,${base} H${80 + Wd}`, stroke: INK, 'stroke-width': 2, fill: 'none', 'marker-end': marker(sv, INK), 'data-k': 'mk:x' }, sv); el('path', { d: `M70,${base} V20`, stroke: INK, 'stroke-width': 2, fill: 'none', 'marker-end': marker(sv, INK), 'data-k': 'mk:y' }, sv);
    txt(sv, p.yLabel || '價格 P', 62, 12, { anchor: 'start', size: 17, fill: SUB }); txt(sv, p.xLabel || '數量 Q', 80 + Wd, base + 30, { anchor: 'end', size: 17, fill: SUB });
    const clipL = (l, k, c, lab, faint) => { const qA = Math.max(0, l.b < 0 ? 0 : Math.max(0, -l.a / l.b)), qB = l.b < 0 ? Math.min(Qx, dQ(l)) : Math.min(Qx, (Px - l.a) / l.b), P1 = [X(qA), Y(l.a + l.b * qA)], P2 = [X(qB), Y(l.a + l.b * qB)]; el('path', { d: `M${P1[0].toFixed(1)},${P1[1].toFixed(1)} L${P2[0].toFixed(1)},${P2[1].toFixed(1)}`, stroke: faint ? soft(c, .45) : c, 'stroke-width': faint ? 2.6 : 3.4, fill: 'none', 'stroke-linecap': 'round', 'data-k': k }, sv); const end = l.b < 0 ? P2 : P2; txt(sv, lab, end[0] + 8, end[1] + (l.b < 0 ? -6 : 18), { anchor: 'start', size: 19, weight: 700, fill: faint ? soft(c, .6) : c, k: k + 't' }); };
    /* 剩餘三角形 */ if (p.surplus) { const [qq, pp] = D2 || S2 ? [q1, p1] : [q0, p0], d = D2 || D, s = S2 || S; el('polygon', { points: `${X(0)},${Y(d.a)} ${X(qq)},${Y(pp)} ${X(0)},${Y(pp)}`, fill: soft(dc, .28), 'data-k': 'mk:cs' }, sv); el('polygon', { points: `${X(0)},${Y(Math.max(0, s.a))} ${X(qq)},${Y(pp)} ${X(0)},${Y(pp)}`, fill: soft(scc, .28), 'data-k': 'mk:ps' }, sv);
      txt(sv, '消費者剩餘', X(qq * .3), (Y(d.a) + 2 * Y(pp)) / 3 + 6, { size: 16, weight: 700, fill: dc, k: 'mk:cst' }); txt(sv, '生產者剩餘', X(qq * .3), (Y(Math.max(0, s.a)) + 2 * Y(pp)) / 3 + 6, { size: 16, weight: 700, fill: scc, k: 'mk:pst' }); }
    clipL(D, 'mk:d', dc, D2 ? 'D₁' : 'D', !!D2); clipL(S, 'mk:s', scc, S2 ? 'S₁' : 'S', !!S2); if (D2) clipL(D2, 'mk:d2', dc, 'D₂'); if (S2) clipL(S2, 'mk:s2', scc, 'S₂');
    const proj = (q, v, k, lp, lq, c) => { el('path', { d: `M70,${Y(v)} H${X(q)} V${base}`, stroke: '#9a9aa6', 'stroke-width': 1.4, 'stroke-dasharray': '5 5', fill: 'none', 'data-k': k + 'l' }, sv); el('circle', { cx: X(q), cy: Y(v), r: 6.5, fill: c || INK, 'data-k': k }, sv); txt(sv, lp, 62, Y(v), { anchor: 'end', size: 17, weight: 700, base: 'central', fill: c || INK, k: k + 'p' }); txt(sv, lq, X(q), base + 24, { size: 17, weight: 700, fill: c || INK, k: k + 'q' }); };
    const num0 = p.demand != null || p.supply != null, two = D2 || S2;
    proj(q0, p0, 'mk:e', two ? 'P₁' + (num0 ? ' ' + fmt(p0) : '') : 'P*' + (num0 ? ' ' + fmt(p0) : ''), (two ? 'Q₁' : 'Q*') + (num0 ? ' ' + fmt(q0) : ''), two ? '#6b6b75' : INK); txt(sv, two ? 'E₁' : 'E', X(q0) + 10, Y(p0) - 12, { anchor: 'start', size: 18, weight: 700, fill: two ? '#6b6b75' : INK, k: 'mk:et' });
    if (two) { proj(q1, p1, 'mk:e2', 'P₂' + (num0 ? ' ' + fmt(p1) : ''), 'Q₂' + (num0 ? ' ' + fmt(q1) : ''), ACC); txt(sv, 'E₂', X(q1) + 10, Y(p1) - 12, { anchor: 'start', size: 18, weight: 700, fill: ACC, k: 'mk:e2t' });
      /* 移動箭頭：在曲線中段，從舊線指到新線；避開價格上下限那幾條線 */ const busy = ['ceiling', 'floor'].filter(k => p[k] != null).map(k => { const v = p[k] === true ? (k === 'ceiling' ? p1 * .7 : p1 * 1.3) : num(p[k]); return [Y(v), Y(v) + 26]; }).flat().concat([Y(p0), Y(p1)]); const arrowShift = (l1, l2, c, k) => { const lo = l1.b < 0 ? Math.min(q0, q1) : l2.a > l1.a ? Math.max(q0, q1) : 0, hi = l1.b < 0 ? dQ(l1) : l2.a > l1.a ? Qx * .92 : Math.min(q0, q1), qm = [.55, .8, .3, .45, .7, .2, .9].map(f => lo + (hi - lo) * f).map(q => [q, Math.min(99, ...busy.map(y => Math.abs(Y(l1.a + l1.b * q) - y)))]).reduce((b, c) => b[1] >= 30 ? b : c[1] > b[1] ? c : b)[0], a1 = [X(qm), Y(l1.a + l1.b * qm)], q2 = (l1.a + l1.b * qm - l2.a) / l2.b, a2 = [X(q2), Y(l1.a + l1.b * qm)]; if (Math.abs(a2[0] - a1[0]) > 24) el('path', { d: `M${a1[0] + Math.sign(a2[0] - a1[0]) * 8},${a1[1]} H${a2[0] - Math.sign(a2[0] - a1[0]) * 10}`, stroke: c, 'stroke-width': 2.6, 'marker-end': marker(sv, c), 'data-k': k }, sv); };
      if (D2) arrowShift(D, D2, dc, 'mk:da'); if (S2) arrowShift(S, S2, scc, 'mk:sa'); }
    /* 價格上限／下限：水平線＋短缺或過剩量 */ [['ceiling', '價格上限', '短缺'], ['floor', '價格下限', '過剩']].forEach(([key, nm, gap]) => { if (p[key] == null) return; const DD = D2 || D, SS = S2 || S, pe = two ? p1 : p0, v = p[key] === true ? (key === 'ceiling' ? pe * .7 : pe * 1.3) : num(p[key]), qd = (v - DD.a) / DD.b, qs = (v - SS.a) / SS.b, c = key === 'ceiling' ? '#2e9d55' : '#9b59b6';
      el('path', { d: `M70,${Y(v)} H${X(Qx * .98)}`, stroke: c, 'stroke-width': 2.6, 'data-k': 'mk:' + key }, sv); txt(sv, nm + (num0 ? ' ' + fmt(v) : ''), X(Qx * .98), Y(v) - 10, { anchor: 'end', size: 17, weight: 700, fill: c, k: 'mk:' + key + 't' });
      const a = Math.min(qd, qs), b = Math.max(qd, qs), yb = Y(v) + 26; [qd, qs].forEach((q, i) => el('path', { d: `M${X(q)},${Y(v)} V${base}`, stroke: '#b5b5be', 'stroke-width': 1.2, 'stroke-dasharray': '4 4', 'data-k': 'mk:' + key + 'v' + i }, sv)); el('path', { d: `M${X(a)},${yb} H${X(b)}`, stroke: c, 'stroke-width': 2.4, 'marker-start': marker(sv, c), 'marker-end': marker(sv, c), 'data-k': 'mk:' + key + 'g' }, sv); txt(sv, gap + (num0 ? ' ' + fmt(b - a) : ''), (X(a) + X(b)) / 2, yb + 22, { size: 17, weight: 700, fill: c, k: 'mk:' + key + 'gt' }); });
    if (p.note) txt(sv, p.note, 10, base + 62, { anchor: 'start', size: 18, fill: SUB, k: 'mk:n' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- orbitals：電子組態軌域圖（化學）。以前用 cells／table 排，模型自己決定填幾個箭頭，常違反洪德定則、Cr／Cu 例外寫錯、離子拿錯電子；
     → 給元素（"O"、"Fe"、Z＝26、離子 charge），引擎依構築原理填電子（洪德定則、Cr／Cu 例外、陽離子先拿最外層 n），畫方格與上下箭頭、寫組態與未成對電子數 ---------- */
  R.orbitals = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760;
    const SYM = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba'.split(' ');
    const ZH = { 氫: 1, 氦: 2, 鋰: 3, 鈹: 4, 硼: 5, 碳: 6, 氮: 7, 氧: 8, 氟: 9, 氖: 10, 鈉: 11, 鎂: 12, 鋁: 13, 矽: 14, 磷: 15, 硫: 16, 氯: 17, 氬: 18, 鉀: 19, 鈣: 20, 鈧: 21, 鈦: 22, 釩: 23, 鉻: 24, 錳: 25, 鐵: 26, 鈷: 27, 鎳: 28, 銅: 29, 鋅: 30, 鎵: 31, 鍺: 32, 砷: 33, 硒: 34, 溴: 35, 氪: 36, 銀: 47, 碘: 53 };
    let e0 = String(p.element || p.el || p.atom || p.symbol || ''), Z = num(p.Z || p.z) || 0, ion = p.charge != null ? num(p.charge) : 0; const m = e0.match(/^([A-Z][a-z]?)(\d*)([+-])?$/); if (m) { Z = SYM.indexOf(m[1]) + 1 || Z; if (m[3] && p.charge == null) ion = (m[3] === '+' ? 1 : -1) * (m[2] ? +m[2] : 1); } else if (ZH[e0[0]]) Z = ZH[e0[0]];
    if (!Z && p.config == null) Z = 8; const ORD = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s'], CAP = { s: 2, p: 6, d: 10, f: 14 };
    let fill = new Map();
    if (p.config) { String(p.config).replace(/\[(\w+)\]/, (_, g) => { const zz = SYM.indexOf(g) + 1; let r = zz; ORD.forEach(o => { const c = Math.min(CAP[o[1]], r); if (c > 0) fill.set(o, c); r -= c; }); return ''; }).replace(/(\d[spdf])\s*\^?\s*([⁰¹²³⁴⁵⁶⁷⁸⁹\d]+)/g, (_, o, n) => { fill.set(o, +[...n].map(ch => '⁰¹²³⁴⁵⁶⁷⁸⁹'.includes(ch) ? '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(ch) : ch).join('')); }); }
    else { let r = Z - ion > 0 && ion < 0 ? Z - ion : Z; ORD.forEach(o => { const c = Math.min(CAP[o[1]], r); if (c > 0) fill.set(o, c); r -= c; });
      /* 半滿／全滿例外：Cr、Cu、Mo、Ag */ const ex = { 24: ['4s', '3d'], 29: ['4s', '3d'], 42: ['5s', '4d'], 47: ['5s', '4d'] }[Z]; if (ex && ion >= 0) { fill.set(ex[0], 1); fill.set(ex[1], Z === 24 || Z === 42 ? 5 : 10); }
      /* 陽離子：先拿 n 最大的（4s 比 3d 先走），同 n 先拿 p */ for (let k = 0; k < ion; k++) { const os = [...fill.keys()].filter(o => fill.get(o) > 0).sort((a, b) => (+b[0] - +a[0]) || ('spdf'.indexOf(b[1]) - 'spdf'.indexOf(a[1]))); if (!os.length) break; fill.set(os[0], fill.get(os[0]) - 1); if (!fill.get(os[0])) fill.delete(os[0]); } }
    const shells = ORD.filter(o => fill.has(o)), nMax = Math.max(...shells.map(o => +o[0])), bs = ph ? 34 : 38, sup = n => String(n).split('').map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('');
    /* 每個次殼層一組方格；超過寬度就換行 */ const Wmax = Math.max(400, Math.min(aw - 40, 980)); let x = 20, y = 90, rowH = bs + 64, unp = 0; const vc = ACC, oc = '#2f6fd6';
    const arrowP = (cx, cy, up, c, k) => el('path', { d: up ? `M${cx},${cy + 12} V${cy - 12} M${cx - 6},${cy - 5} L${cx},${cy - 12} L${cx + 6},${cy - 5}` : `M${cx},${cy - 12} V${cy + 12} M${cx - 6},${cy + 5} L${cx},${cy + 12} L${cx + 6},${cy + 5}`, stroke: c, 'stroke-width': 2.6, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': k }, sv);
    /* 內層（惰性氣體）收成一個 [Ar] 方塊：手機或 core:true 時，讓外層方格夠大 */ const NG0 = [[2, 'He'], [10, 'Ne'], [18, 'Ar'], [36, 'Kr'], [54, 'Xe']].filter(([z]) => z < Z - Math.max(0, ion) - 1).pop(), coll = NG0 && !p.config && (p.core === true || (p.core !== false && ph && shells.length > 5)); let skip = new Set();
    if (coll) { let r = NG0[0]; ORD.forEach(o => { if (r > 0 && fill.has(o)) { skip.add(o); r -= CAP[o[1]]; } }); const t = '[' + NG0[1] + ']', w = W(t, 20) + 28; el('rect', { x, y, width: w, height: bs, rx: 10, fill: '#f1f1f4', stroke: '#9a9aa6', 'stroke-width': 1.6, 'data-k': 'or:core' }, sv); txt(sv, t, x + w / 2, y + bs / 2, { size: 20, weight: 700, base: 'central', fill: SUB, k: 'or:coret' }); txt(sv, NG0[0] + ' 個', x + w / 2, y + bs + 26, { size: 16, fill: SUB, k: 'or:corel' }); x += w + (ph ? 22 : 30); }
    shells.forEach((o, si) => { if (skip.has(o)) return; const nb = CAP[o[1]] / 2, n = fill.get(o), w = nb * bs; if (x + w > Wmax && x > 20) { x = 20; y += rowH; } const val = +o[0] === nMax || (o[1] === 'd' && +o[0] === nMax - 1 && n < 10), c = val ? vc : oc;
      for (let b = 0; b < nb; b++) { el('rect', { x: x + b * bs, y, width: bs, height: bs, fill: val ? soft(vc, .1) : '#fafafc', stroke: INK, 'stroke-width': 1.8, 'data-k': `or:${o}:${b}` }, sv);
        /* 洪德：先每格一個向上，再回頭補向下 */ const ups = b < n, downs = b < n - nb; if (ups) arrowP(x + b * bs + bs / 2 - (downs ? 7 : 0), y + bs / 2, true, c, `or:${o}:${b}u`); if (downs) arrowP(x + b * bs + bs / 2 + 7, y + bs / 2, false, c, `or:${o}:${b}d`); if (ups && !downs) unp++; }
      txt(sv, o + sup(n), x + w / 2, y + bs + 26, { size: 18, weight: 700, fill: c, k: 'or:l' + o }); x += w + (ph ? 22 : 30); });
    /* 組態字串＋惰性氣體簡寫 */ const cfg = shells.map(o => o + sup(fill.get(o))).join(' '), NG = [[2, 'He'], [10, 'Ne'], [18, 'Ar'], [36, 'Kr'], [54, 'Xe']].filter(([z]) => z < Z - Math.max(0, ion) - 1).pop();
    let short = ''; if (NG && !p.config) { let r = NG[0]; const keep = ORD.filter(o => { if (!fill.has(o)) return false; if (r > 0) { r -= CAP[o[1]]; return false; } return true; }); short = '[' + NG[1] + '] ' + keep.map(o => o + sup(fill.get(o))).join(' '); }
    const name = (Z ? SYM[Z - 1] || '' : '') + (ion ? (Math.abs(ion) > 1 ? sup(Math.abs(ion)) : '') + (ion > 0 ? '⁺' : '⁻') : '');
    txt(sv, (name ? name + '\u2003' : '') + cfg, 20, 30, { anchor: 'start', size: ph ? 19 : 22, weight: 700, fill: INK, k: 'or:cfg' }); if (short) txt(sv, '＝ ' + short, 20, 60, { anchor: 'start', size: 18, fill: SUB, k: 'or:short' });
    const yb = y + rowH + 8; if (p.unpaired !== false) txt(sv, '未成對電子 ' + unp + ' 個' + (unp ? '（順磁性）' : '（反磁性）'), 20, yb, { anchor: 'start', size: 18, weight: 700, fill: vc, k: 'or:unp' });
    if (p.note) txt(sv, p.note, 20, yb + 32, { anchor: 'start', size: 18, fill: SUB, k: 'or:n' });
    sv.dataset.minf = '17'; return sv; };

  /* ---------- projectile：拋體運動。以前用 plot 畫拋物線，射程、最高點、時間要模型自己算（常錯），速度分量箭頭沒畫，也不會動；
     → 給 v0、角度（可加初始高度 h、g），引擎算軌跡、射程 R、最高 H、飛行時間，畫等時間間隔的點、幾個位置的 vx（不變）vy（變）箭頭，球沿軌跡飛（會動） ---------- */
  R.projectile = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, g = num(p.g) || 9.8, v0 = num(p.v0 != null ? p.v0 : p.v) || 20, th = (p.angle != null ? num(p.angle) : 45) * Math.PI / 180, h0 = num(p.h != null ? p.h : p.h0);
    const vx = v0 * Math.cos(th), vy = v0 * Math.sin(th), T = (vy + Math.sqrt(vy * vy + 2 * g * h0)) / g, Rg = vx * T, tH = Math.max(0, vy / g), H = h0 + vy * tH - g * tH * tH / 2;
    const Wd = Math.max(360, Math.min(820, aw - 100)), sc = Math.min(Wd / (Rg || 1), (ph ? 320 : 270) / (H || 1)), X = x => 50 + x * sc, Y = y => 40 + (H - y) * sc, base = Y(0), fmt = v => String(+v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2));
    el('path', { d: `M30,${base} H${X(Rg) + 40}`, stroke: INK, 'stroke-width': 2, fill: 'none', 'marker-end': marker(sv, INK), 'data-k': 'pj:x' }, sv); if (h0 > 0) el('rect', { x: X(0) - 26, y: Y(h0), width: 26, height: base - Y(h0), fill: '#e7e7ec', stroke: '#9a9aa6', 'stroke-width': 1.4, 'data-k': 'pj:cliff' }, sv);
    const pts = []; for (let i = 0; i <= 80; i++) { const t = T * i / 80; pts.push([X(vx * t), Y(h0 + vy * t - g * t * t / 2)]); } const d = 'M' + pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L');
    el('path', { d, fill: 'none', stroke: '#2f6fd6', 'stroke-width': 3, 'stroke-dasharray': p.dots === false ? null : null, 'data-k': 'pj:path' }, sv);
    /* 等時間間隔的點（頻閃照片）：水平間距一樣、垂直間距變 */ const nd = Math.round(num(p.dots) || 8); if (p.dots !== false) for (let i = 0; i <= nd; i++) { const t = T * i / nd; el('circle', { cx: X(vx * t), cy: Y(h0 + vy * t - g * t * t / 2), r: 4.5, fill: '#9a9aa6', 'data-k': 'pj:d' + i }, sv); }
    /* 速度分量：起點、最高點、落地前 */ const vs = (ph ? 80 : 95) / v0, arrow = (x, y, dx, dy, c, k, lb, side) => { if (Math.hypot(dx, dy) < 4) return; el('path', { d: `M${x},${y} L${x + dx},${y + dy}`, stroke: c, 'stroke-width': 2.6, 'marker-end': marker(sv, c), 'data-k': k }, sv); if (lb) txt(sv, lb, x + dx + (side || 0), y + dy + (dy < 0 ? -8 : dy > 0 ? 20 : -8), { anchor: side < 0 ? 'end' : side > 0 ? 'start' : 'middle', size: 16, weight: 700, fill: c, k: k + 't' }); };
    if (p.vectors !== false) { const at = [0, tH, T * .82].filter((t, i, a) => i === 0 || t - a[i - 1] > T * .15); at.forEach((t, i) => { const x = X(vx * t), y = Y(h0 + vy * t - g * t * t / 2), vyt = vy - g * t; arrow(x, y, vx * vs, 0, '#2e9d55', 'pj:vx' + i, i === 0 ? 'vₓ' : '', 6); arrow(x, y, 0, -vyt * vs, '#d1453b', 'pj:vy' + i, i === 0 ? 'vᵧ' : Math.abs(vyt) < 1e-6 ? '' : 'vᵧ', 6); if (Math.abs(vyt) > 1e-3 && i === 0) arrow(x, y, vx * vs, -vyt * vs, ACC, 'pj:v' + i, 'v₀', 0); }); }
    /* 角度弧 */ if (th > .02) { const r = 34, x0 = X(0), y0 = Y(h0); el('path', { d: `M${x0 + r},${y0} A${r},${r} 0 0 0 ${(x0 + r * Math.cos(th)).toFixed(1)},${(y0 - r * Math.sin(th)).toFixed(1)}`, fill: 'none', stroke: ACC, 'stroke-width': 2, 'data-k': 'pj:arc' }, sv); txt(sv, (p.angle != null ? num(p.angle) : 45) + '°', x0 + (r + 14) * Math.cos(th / 2), y0 - (r + 14) * Math.sin(th / 2) + 8, { anchor: 'start', size: 16, fill: ACC, k: 'pj:arct' }); }
    /* H、R 標示 */ const xH = X(vx * tH); if (tH > 0) { el('path', { d: `M${xH},${Y(H)} V${base}`, stroke: '#9a9aa6', 'stroke-width': 1.4, 'stroke-dasharray': '5 5', 'data-k': 'pj:hl' }, sv); txt(sv, 'H = ' + fmt(H) + ' m', xH + 10, (Y(H) + base) / 2 + 30, { anchor: 'start', size: 17, weight: 700, fill: INK, k: 'pj:H' }); }
    el('path', { d: `M${X(0)},${base + 30} H${X(Rg)}`, stroke: INK, 'stroke-width': 1.6, 'marker-start': marker(sv, INK), 'marker-end': marker(sv, INK), 'data-k': 'pj:R' }, sv); txt(sv, 'R = ' + fmt(Rg) + ' m', (X(0) + X(Rg)) / 2, base + 56, { size: 18, weight: 700, fill: INK, k: 'pj:Rt' });
    txt(sv, `v₀ = ${fmt(v0)} m/s　θ = ${p.angle != null ? num(p.angle) : 45}°　t = ${fmt(T)} s`, 10, base + 92, { anchor: 'start', size: 17, fill: SUB, k: 'pj:info' });
    /* 會動的球：沿軌跡飛，落地停一下再重來 */ if (p.animate !== false) { const b = el('circle', { r: 9, fill: ACC, 'data-k': 'pj:ball' }, sv); const am = el('animateMotion', { dur: Math.max(1.6, Math.min(4, T * .8)).toFixed(2) + 's', repeatCount: 'indefinite', path: d, keyPoints: '0;1;1', keyTimes: '0;0.8;1', calcMode: 'linear' }, b); }
    if (p.note) txt(sv, p.note, 10, base + 124, { anchor: 'start', size: 18, fill: SUB, k: 'pj:n' });
    sv.dataset.minf = '16'; return sv; };

  /* ---------- lintrans：線性變換（線性代數）。以前只能畫靜態矩陣，看不到「整個平面被拉歪」；
     → 給 2×2 矩陣，格線從原本的方格平滑變成變換後的樣子（會動），î、ĵ 跟著跑到矩陣的兩個行向量，單位正方形變成平行四邊形、面積＝行列式，可加一個向量 v 與特徵向量 ---------- */
  R.lintrans = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, M0 = arr(p.matrix || p.m || p.rows || [[2, 1], [0, 1]]), a = num((M0[0] || [])[0]), b = num((M0[0] || [])[1]), c = num((M0[1] || [])[0]), d = num((M0[1] || [])[1]);
    const N = Math.max(3, Math.min(6, Math.ceil(Math.max(Math.abs(a) + Math.abs(b), Math.abs(c) + Math.abs(d), 2)) + 1)), S = ph ? 440 : 420, u = S / (2 * N), O = S / 2 + 10, P = (x, y) => [O + x * u, O - y * u], T = (x, y) => [a * x + b * y, c * x + d * y];
    const id = 'lc' + Math.random().toString(36).slice(2, 7), defs = sv.querySelector('defs') || el('defs', {}, sv), cp = el('clipPath', { id }, defs); el('rect', { x: 10, y: 10, width: S, height: S, rx: 10 }, cp);
    const g = el('g', { 'clip-path': `url(#${id})` }, sv); el('rect', { x: 10, y: 10, width: S, height: S, fill: '#fbfbfd', 'data-k': 'lt:bg' }, g);
    const dur = (p.dur || 2.2) + 's', begin = (p.delay != null ? p.delay : .8) + 's', anim = (e, attr, from, to) => { e.setAttribute(attr, p.animate === false ? to : from); if (p.animate !== false) el('animate', { attributeName: attr, values: from + ';' + to, dur, begin, fill: 'freeze', calcMode: 'spline', keySplines: '.45 0 .25 1', keyTimes: '0;1' }, e); };
    const seg = (x1, y1, x2, y2, tf) => { const A = tf ? T(x1, y1) : [x1, y1], B = tf ? T(x2, y2) : [x2, y2], pa = P(...A), pb = P(...B); return `M${pa[0].toFixed(1)},${pa[1].toFixed(1)} L${pb[0].toFixed(1)},${pb[1].toFixed(1)}`; };
    const L = N * 3;   /* 線要夠長，變換後才不會在畫面內斷掉 */
    for (let i = -L; i <= L; i++) { el('path', { d: seg(i, -L, i, L), stroke: '#e3e3ea', 'stroke-width': 1, 'data-k': 'lt:o' + i }, g); el('path', { d: seg(-L, i, L, i), stroke: '#e3e3ea', 'stroke-width': 1, 'data-k': 'lt:oh' + i }, g); }
    for (let i = -L; i <= L; i++) { [[i, -L, i, L, 'v'], [-L, i, L, i, 'h']].forEach(([x1, y1, x2, y2, k]) => { const e = el('path', { stroke: i === 0 ? '#2f6fd6' : soft('#2f6fd6', .55), 'stroke-width': i === 0 ? 2.4 : 1.4, fill: 'none', 'data-k': `lt:${k}${i}` }, g); anim(e, 'd', seg(x1, y1, x2, y2), seg(x1, y1, x2, y2, true)); }); }
    /* 單位正方形 → 平行四邊形 */ const poly = tf => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => P(...(tf ? T(x, y) : [x, y])).map(v => v.toFixed(1)).join(',')).join(' '), det = a * d - b * c;
    if (p.det !== false) { const q = el('polygon', { fill: soft(det < 0 ? '#d1453b' : '#f0b429', .45), stroke: det < 0 ? '#d1453b' : '#d4a017', 'stroke-width': 1.6, 'data-k': 'lt:sq' }, g); anim(q, 'points', poly(), poly(true)); }
    /* î、ĵ、v */ const vec = (x, y, col0, k, lab) => { const e = el('path', { stroke: col0, 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round', 'marker-end': marker(sv, col0), 'data-k': k }, g); anim(e, 'd', seg(0, 0, x, y), seg(0, 0, x, y, true)); const [tx, ty] = T(x, y), q = P(tx, ty), q0 = P(x, y), n = Math.hypot(tx, ty) || 1, off = [tx / n * 18, -ty / n * 18]; const t = txt(g, lab, q[0] + off[0], q[1] + off[1] + 7, { size: 20, weight: 700, fill: col0, k: k + 't' }); if (p.animate !== false) { el('animate', { attributeName: 'x', values: `${q0[0] + x * 18};${q[0] + off[0]}`, dur, begin, fill: 'freeze' }, t); el('animate', { attributeName: 'y', values: `${q0[1] - y * 18 + 7};${q[1] + off[1] + 7}`, dur, begin, fill: 'freeze' }, t); } };
    vec(1, 0, '#2e9d55', 'lt:i', 'î'); vec(0, 1, '#d1453b', 'lt:j', 'ĵ'); if (p.v) { const v = arr(p.v).map(num); vec(v[0], v[1], ACC, 'lt:v', 'v'); }
    /* 特徵向量：實數特徵值時畫兩條虛線方向 */ if (p.eigen) { const tr = a + d, disc = tr * tr - 4 * det; if (disc >= 0) [(tr + Math.sqrt(disc)) / 2, (tr - Math.sqrt(disc)) / 2].forEach((lam, i) => { let ex = b, ey = lam - a; if (Math.abs(ex) < 1e-9 && Math.abs(ey) < 1e-9) { ex = lam - d; ey = c; } if (Math.abs(ex) < 1e-9 && Math.abs(ey) < 1e-9) { ex = i ? 0 : 1; ey = i ? 1 : 0; } const n = Math.hypot(ex, ey); el('path', { d: seg(-L * ex / n, -L * ey / n, L * ex / n, L * ey / n), stroke: '#9b59b6', 'stroke-width': 2.2, 'stroke-dasharray': '8 6', 'data-k': 'lt:e' + i }, g); const ux0 = ex / n, uy0 = ey / n, tips = [T(1, 0), T(0, 1)].concat(p.v ? [T(...arr(p.v).map(num))] : []), far = k => Math.min(...tips.map(([tx, ty]) => Math.hypot(k * ux0 * (N - 1.6) - tx, k * uy0 * (N - 1.6) - ty))), sg = far(1) >= far(-1) ? 1 : -1, ux = sg * ux0, uy = sg * uy0, q = P(ux * (N - 1.6), uy * (N - 1.6)), right = ux > .05, tw = W('λ = ' + (+lam.toFixed(3)), 17); const t = txt(g, 'λ = ' + (+lam.toFixed(3)), q[0] + (right ? -12 : 12), q[1] - (Math.abs(uy) < .3 ? 12 : 0), { anchor: right ? 'end' : 'start', size: 17, weight: 700, fill: '#9b59b6', k: 'lt:et' + i }); t.setAttribute('stroke', '#fbfbfd'); t.setAttribute('stroke-width', 6); t.setAttribute('paint-order', 'stroke'); t.setAttribute('data-tick', 1); }); }
    el('rect', { x: 10, y: 10, width: S, height: S, rx: 10, fill: 'none', stroke: '#d6d6dc', 'stroke-width': 1.4 }, sv);
    /* 右邊（手機在下面）：矩陣，兩行用 î、ĵ 的顏色 */ const mx = ph ? 30 : S + 50, my = ph ? S + 50 : 60, cw = Math.max(W(String(a), 24), W(String(c), 24), 30) + 20, cw2 = Math.max(W(String(b), 24), W(String(d), 24), 30) + 20, f = v => String(+num(v).toFixed(3));
    txt(sv, p.name || 'A', mx, my + 46, { anchor: 'start', size: 26, weight: 700, k: 'lt:mn' }); const bx = mx + 34 + W(p.name || 'A', 26); txt(sv, '=', bx - 8, my + 46, { size: 24 });
    el('path', { d: `M${bx + 14},${my} h-8 v84 h8 M${bx + 20 + cw + cw2 + 10},${my} h8 v84 h-8`, stroke: INK, 'stroke-width': 2.2, fill: 'none', 'data-k': 'lt:br' }, sv);
    [[a, c, '#2e9d55', 0], [b, d, '#d1453b', 1]].forEach(([u1, u2, cc, j]) => { const x = bx + 20 + (j ? cw + cw2 / 2 : cw / 2); txt(sv, f(u1), x, my + 32, { size: 24, weight: 700, fill: cc, k: 'lt:m0' + j }); txt(sv, f(u2), x, my + 70, { size: 24, weight: 700, fill: cc, k: 'lt:m1' + j }); });
    const ly = my + 124; txt(sv, 'î → (' + f(a) + ', ' + f(c) + ')', mx, ly, { anchor: 'start', size: 19, weight: 700, fill: '#2e9d55', k: 'lt:il' }); txt(sv, 'ĵ → (' + f(b) + ', ' + f(d) + ')', mx, ly + 32, { anchor: 'start', size: 19, weight: 700, fill: '#d1453b', k: 'lt:jl' });
    if (p.det !== false) txt(sv, 'det = ' + f(det) + (det < 0 ? '（翻面）' : Math.abs(det) < 1e-9 ? '（壓扁成線）' : '（面積 ×' + f(Math.abs(det)) + '）'), mx, ly + 72, { anchor: 'start', size: 19, weight: 700, fill: det < 0 ? '#d1453b' : '#b8860b', k: 'lt:dt' });
    if (p.note) txt(sv, p.note, mx, ly + 108, { anchor: 'start', size: 18, fill: SUB, k: 'lt:n' });
    /* 格線故意畫得很長（變換後才蓋得滿），用剪裁藏起來；量大小時不能算進去 → 直接給外框 */ const rw = Math.max(bx + 30 + cw + cw2, mx + W('det = ' + f(det) + '（面積 ×' + f(Math.abs(det)) + '）', 19), p.note ? mx + W(p.note, 18) : 0, S + 10) + 10, rh = Math.max(S + 10, ly + (p.note ? 116 : 84));
    sv.setAttribute('data-fixed', `0 0 ${Math.ceil(rw)} ${Math.ceil(rh)}`); sv.dataset.minf = '18'; return sv; };

  /* ---------- shm：簡諧運動（彈簧、單擺）＋同步的 x–t 圖。以前只能畫靜態彈簧或一條 sin 曲線，看不到「物體在動、圖跟著畫」；
     → 物體真的來回動（SMIL），旁邊的 x–t 圖有一個點同步沿曲線走，標出振幅 A、週期 T（由 k、m 或 L、g 算） ---------- */
  R.shm = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, ty = String(p.type || p.as || '').toLowerCase(), pend = /pend|擺/.test(ty), g = num(p.g) || 9.8;
    const m = num(p.m) || 1, k = num(p.k) || 4, L = num(p.L != null ? p.L : p.l) || 1, A = num(p.A != null ? p.A : p.amp) || 1, T = pend ? 2 * Math.PI * Math.sqrt(L / g) : 2 * Math.PI * Math.sqrt(m / k), fmt = v => String(+v.toFixed(2)), dur = Math.max(1.6, Math.min(4, p.dur || T)), F = 48, vals = (f) => { const o = []; for (let i = 0; i <= F; i++) o.push(f(2 * Math.PI * i / F)); return o.join(';'); };
    const ox = 20, oy = 30; let gx, gy;
    if (!pend) { /* 彈簧：牆＋鋸齒彈簧＋木塊；平衡位置虛線、±A 標示 */ const wx = ox + 10, eq = wx + 210, ap = 80, by = oy + 90, bw = 70, bh = 56;
      el('path', { d: `M${wx},${by - 60} V${by + bh / 2 + 6}`, stroke: INK, 'stroke-width': 4, 'data-k': 'sh:wall' }, sv); for (let i = 0; i < 6; i++) el('path', { d: `M${wx},${by - 52 + i * 18} l-12,12`, stroke: '#9a9aa6', 'stroke-width': 2 }, sv);
      el('path', { d: `M${wx - 10},${by + bh / 2 + 6} H${eq + ap + bw + 40}`, stroke: INK, 'stroke-width': 2, 'data-k': 'sh:floor' }, sv);
      const spring = xe => { const n = 12, len = xe - wx - 14, pts = [`M${wx},${by}`, `L${wx + 7},${by}`]; for (let i = 0; i < n; i++) pts.push(`L${(wx + 7 + len * (i + .5) / n).toFixed(1)},${by + (i % 2 ? 12 : -12)}`); pts.push(`L${xe - 7},${by}`, `L${xe},${by}`); return pts.join(' '); };
      const sp = el('path', { d: spring(eq + ap), fill: 'none', stroke: '#2f6fd6', 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'data-k': 'sh:spring' }, sv); el('animate', { attributeName: 'd', values: vals(t => spring(eq + ap * Math.cos(t))), dur: dur + 's', repeatCount: 'indefinite' }, sp);
      const blk = el('rect', { x: eq + ap, y: by - bh / 2, width: bw, height: bh, rx: 6, fill: ACC, 'data-k': 'sh:blk' }, sv); el('animate', { attributeName: 'x', values: vals(t => (eq + ap * Math.cos(t)).toFixed(1)), dur: dur + 's', repeatCount: 'indefinite' }, blk); const mt = txt(sv, 'm', eq + ap + bw / 2, by + 7, { size: 20, weight: 700, fill: '#fff', k: 'sh:m' }); el('animate', { attributeName: 'x', values: vals(t => (eq + bw / 2 + ap * Math.cos(t)).toFixed(1)), dur: dur + 's', repeatCount: 'indefinite' }, mt);
      el('path', { d: `M${eq},${by - 64} V${by + bh / 2 + 6}`, stroke: '#9a9aa6', 'stroke-width': 1.4, 'stroke-dasharray': '5 5', 'data-k': 'sh:eq' }, sv); txt(sv, 'x = 0', eq, by - 72, { size: 15, fill: SUB, k: 'sh:eqt' });
      [-1, 1].forEach(s => el('path', { d: `M${eq + s * ap},${by + bh / 2 + 14} v10`, stroke: SUB, 'stroke-width': 1.6 }, sv)); el('path', { d: `M${eq},${by + bh / 2 + 30} H${eq + ap}`, stroke: '#d1453b', 'stroke-width': 2, 'marker-end': marker(sv, '#d1453b'), 'data-k': 'sh:A' }, sv); txt(sv, 'A', eq + ap / 2, by + bh / 2 + 52, { size: 17, weight: 700, fill: '#d1453b', k: 'sh:At' });
      gx = ph ? ox : eq + ap + bw + 80; gy = ph ? by + bh / 2 + 110 : oy + 10; }
    else { /* 單擺 */ const px = ox + 170, py = oy + 10, Lp = 200, a0 = Math.min(.5, Math.max(.15, A > 3 ? A * Math.PI / 180 : .35));
      el('path', { d: `M${px - 70},${py} H${px + 70}`, stroke: INK, 'stroke-width': 4, 'data-k': 'sh:ceil' }, sv); el('path', { d: `M${px},${py} V${py + Lp + 30}`, stroke: '#9a9aa6', 'stroke-width': 1.4, 'stroke-dasharray': '5 5', 'data-k': 'sh:eq' }, sv);
      const gp = el('g', { 'data-k': 'sh:pend', transform: `rotate(${(a0 * 180 / Math.PI).toFixed(2)} ${px} ${py})` }, sv);  /* 靜止時的位置＝動畫第 0 秒的位置，動畫開始前後不會跳 */ el('path', { d: `M${px},${py} V${py + Lp}`, stroke: INK, 'stroke-width': 2.2 }, gp); el('circle', { cx: px, cy: py + Lp, r: 18, fill: ACC }, gp);
      el('animateTransform', { attributeName: 'transform', type: 'rotate', values: vals(t => (a0 * 180 / Math.PI * Math.cos(t)).toFixed(2) + ` ${px} ${py}`), dur: dur + 's', repeatCount: 'indefinite' }, gp);
      const r = 60; el('path', { d: `M${px},${py + r} A${r},${r} 0 0 0 ${(px + r * Math.sin(a0)).toFixed(1)},${(py + r * Math.cos(a0)).toFixed(1)}`, fill: 'none', stroke: '#d1453b', 'stroke-width': 2, 'data-k': 'sh:th' }, sv); txt(sv, 'θ₀', px + 22, py + r + 22, { size: 16, weight: 700, fill: '#d1453b', k: 'sh:tht' }); txt(sv, 'L', px - 14, py + Lp / 2, { anchor: 'end', size: 18, weight: 700, fill: INK, k: 'sh:L' });
      gx = ph ? ox : px + 200; gy = ph ? py + Lp + 70 : oy + 10; }
    /* x–t 圖：兩個週期，點沿曲線同步走 */ const gw = ph ? Math.min(aw - 80, 480) : Math.max(320, Math.min(460, aw - gx - 40)), gh = 150, cy = gy + gh / 2 + 10, X = t => gx + 30 + t / (2 * T) * (gw - 40), Yv = v => cy - v / A * (gh / 2 - 12);
    el('path', { d: `M${gx + 30},${gy} V${gy + gh + 20}`, stroke: INK, 'stroke-width': 1.6, 'marker-start': marker(sv, INK), 'data-k': 'sh:gy' }, sv); el('path', { d: `M${gx + 30},${cy} H${gx + gw + 10}`, stroke: INK, 'stroke-width': 1.6, 'marker-end': marker(sv, INK), 'data-k': 'sh:gx' }, sv);
    txt(sv, pend ? 'θ' : 'x', gx + 18, gy + 8, { anchor: 'end', size: 17, fill: SUB }); txt(sv, 't', gx + gw + 12, cy + 22, { size: 17, fill: SUB });
    const pts = []; for (let i = 0; i <= 120; i++) { const t = 2 * T * i / 120; pts.push(X(t).toFixed(1) + ',' + Yv(A * Math.cos(2 * Math.PI * t / T)).toFixed(1)); } const cd = 'M' + pts.join(' L'); el('path', { d: cd, fill: 'none', stroke: '#2f6fd6', 'stroke-width': 2.8, 'data-k': 'sh:curve' }, sv);
    [A, -A].forEach((v, i) => { el('path', { d: `M${gx + 24},${Yv(v)} H${X(2 * T)}`, stroke: '#d6d6dc', 'stroke-width': 1, 'stroke-dasharray': '4 4' }, sv); txt(sv, (i ? '−' : '') + 'A', gx + 22, Yv(v) + 6, { anchor: 'end', size: 15, fill: SUB, k: 'sh:a' + i }); });
    el('path', { d: `M${X(0)},${gy + gh + 14} H${X(T)}`, stroke: '#2e9d55', 'stroke-width': 2, 'marker-start': marker(sv, '#2e9d55'), 'marker-end': marker(sv, '#2e9d55'), 'data-k': 'sh:T' }, sv); txt(sv, 'T = ' + fmt(T) + ' s', (X(0) + X(T)) / 2, gy + gh + 36, { size: 17, weight: 700, fill: '#2e9d55', k: 'sh:Tt' });
    const dot = el('circle', { r: 7, fill: ACC, 'data-k': 'sh:dot' }, sv); el('animateMotion', { path: cd, dur: (2 * dur) + 's', repeatCount: 'indefinite', calcMode: 'linear' }, dot);
    const fm = pend ? `T = 2π√(L/g) = ${fmt(T)} s` : `T = 2π√(m/k) = ${fmt(T)} s`; txt(sv, p.formula || fm, gx + 30, gy + gh + 70, { anchor: 'start', size: 18, weight: 700, fill: INK, k: 'sh:fm' });
    if (p.note) txt(sv, p.note, gx + 30, gy + gh + 100, { anchor: 'start', size: 17, fill: SUB, k: 'sh:n' });
    /* energy：動能、位能、總能三條橫條跟著物體同步長短（動能 ∝ sin²、位能 ∝ cos²，總和不變） */
    if (p.energy || /energy|能量/.test(String(p.as || '') + String(p.show || ''))) { const ex = gx + 30, ey = gy + gh + (p.note ? 130 : 104), bw = Math.min(260, gw - 120), rows = [['動能 K', '#2e9d55', t => Math.sin(t) ** 2], ['位能 U', '#2f6fd6', t => Math.cos(t) ** 2], ['總能 E', ACC, () => 1]];
      rows.forEach(([nm, c, f], i) => { const y = ey + i * 30; txt(sv, nm, ex, y + 14, { anchor: 'start', size: 16, weight: 700, fill: c, k: 'sh:en' + i }); el('rect', { x: ex + 70, y, width: bw, height: 18, rx: 4, fill: '#f0f0f4' }, sv); const r = el('rect', { x: ex + 70, y, width: (f(0) * bw).toFixed(1), height: 18, rx: 4, fill: c, 'data-k': 'sh:eb' + i }, sv); if (i < 2) el('animate', { attributeName: 'width', values: vals(t => (f(t) * bw).toFixed(1)), dur: dur + 's', repeatCount: 'indefinite' }, r); });
      txt(sv, pend ? '最低點動能最大、兩端位能最大' : '平衡點動能最大、兩端（最大形變）位能最大', ex, ey + 104, { anchor: 'start', size: 15, fill: SUB, k: 'sh:ent' }); }
    sv.dataset.minf = '16'; return sv; };

  /* ---------- ds：資料結構（BST、堆積、鏈結串列、堆疊、佇列）。以前用 graph／cells 拼，BST 左右放錯、堆積的陣列索引對不上；
     → 給插入順序或陣列，引擎建樹（中序決定左右位置）、搜尋路徑上色、堆積同時畫樹與陣列（索引對齊）、串列畫 next 箭頭與 null ---------- */
  R.ds = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, ty = String(p.type || p.as || '').toLowerCase(), vals = arr(p.insert || p.values || p.items || p.data || p.array), hc = ACC, nc = '#2f6fd6';
    const node = (x, y, v, k, on, r) => { r = r || Math.max(22, W(String(v), 19) / 2 + 10); el('circle', { cx: x, cy: y, r, fill: on ? soft(hc, .25) : '#f6f6f8', stroke: on ? hc : nc, 'stroke-width': on ? 3 : 2, 'data-k': k }, sv); txt(sv, String(v), x, y, { size: 19, weight: 700, base: 'central', fill: on ? hc : INK, k: k + 't' }); return r; };
    const edge = (x1, y1, x2, y2, r1, r2, on, k, lab) => { const d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d; el('path', { d: `M${x1 + ux * r1},${y1 + uy * r1} L${x2 - ux * r2},${y2 - uy * r2}`, stroke: on ? hc : '#9a9aa6', 'stroke-width': on ? 3.4 : 2, 'data-k': k }, sv); };
    /* ---- 二元搜尋樹 ---- */ if (/bst|search_tree|binary/.test(ty) || (!ty && p.insert)) { let root = null; const ins = v => { const n = { v, l: null, r: null }; if (!root) { root = n; return; } let c = root; for (;;) { if (num(v) < num(c.v)) { if (!c.l) { c.l = n; return; } c = c.l; } else { if (!c.r) { c.r = n; return; } c = c.r; } } }; vals.forEach(ins); if (!root) return sv;
      const order = []; let maxD = 0; const io = (n, d) => { if (!n) return; io(n.l, d + 1); n.i = order.length; n.d = d; maxD = Math.max(maxD, d); order.push(n); io(n.r, d + 1); }; io(root, 0);
      const target = p.search != null ? num(p.search) : p.find != null ? num(p.find) : null, path = new Set(); if (target != null) { let c = root; while (c) { path.add(c); if (num(c.v) === target) break; c = target < num(c.v) ? c.l : c.r; } }
      const Wd = Math.min(aw - 40, Math.max(300, order.length * (ph ? 52 : 64))), X = i => 30 + (i + .5) * Wd / order.length, Y = d => 50 + d * (ph ? 84 : 78);
      const draw = n => { [n.l, n.r].forEach((c, j) => { if (!c) return; edge(X(n.i), Y(n.d), X(c.i), Y(c.d), 24, 24, path.has(n) && path.has(c), `ds:e${c.v}`); txt(sv, j ? '>' : '<', (X(n.i) + X(c.i)) / 2 + (j ? 10 : -10), (Y(n.d) + Y(c.d)) / 2 - 4, { size: 14, fill: '#b5b5be' }); draw(c); }); node(X(n.i), Y(n.d), n.v, `ds:n${n.v}`, path.has(n), 24); }; draw(root);
      if (target != null) { const found = [...path].some(n => num(n.v) === target); txt(sv, `找 ${target}：` + [...path].map(n => n.v).join(' → ') + (found ? '　找到' : '　找不到'), 30, Y(maxD) + 64, { anchor: 'start', size: 18, weight: 700, fill: hc, k: 'ds:sp' }); }
      else if (p.showInorder !== false) txt(sv, '中序：' + order.map(n => n.v).join(', '), 30, Y(maxD) + 64, { anchor: 'start', size: 17, fill: SUB, k: 'ds:io' });
      if (p.note) txt(sv, p.note, 30, Y(maxD) + 96, { anchor: 'start', size: 17, fill: SUB, k: 'ds:n' }); sv.dataset.minf = '17'; return sv; }
    /* ---- 堆積：樹＋陣列（索引對齊） ---- */ if (/heap/.test(ty)) { let a = vals.map(num); if (p.build) { const mx = !/min/.test(ty + (p.order || '')), cmp = (x, y) => mx ? x > y : x < y; a = []; vals.map(num).forEach(v => { a.push(v); let i = a.length - 1; while (i > 0 && cmp(a[i], a[(i - 1) >> 1])) { [a[i], a[(i - 1) >> 1]] = [a[(i - 1) >> 1], a[i]]; i = (i - 1) >> 1; } }); }
      const n = a.length; if (!n) return sv; const lv = Math.floor(Math.log2(n)) + 1, Wd = Math.min(aw - 40, Math.max(320, Math.pow(2, lv - 1) * (ph ? 50 : 66))), hl = new Set(arr(p.hl).map(Number)), pos = i => { const d = Math.floor(Math.log2(i + 1)), k = i + 1 - Math.pow(2, d), w = Wd / Math.pow(2, d); return [30 + w * (k + .5), 50 + d * 74]; };
      for (let i = 1; i < n; i++) { const [x, y] = pos(i), [px, py] = pos((i - 1) >> 1); edge(px, py, x, y, 22, 22, hl.has(i) && hl.has((i - 1) >> 1), 'ds:he' + i); } a.forEach((v, i) => { const [x, y] = pos(i); node(x, y, v, 'ds:hn' + i, hl.has(i), 22); txt(sv, String(i), x + 24, y - 18, { anchor: 'start', size: 13, fill: '#9a9aa6', k: 'ds:hi' + i }); });
      const ay = 50 + lv * 74 + 10, cw = Math.min(56, (aw - 60) / n); a.forEach((v, i) => { el('rect', { x: 30 + i * cw, y: ay, width: cw, height: 44, fill: hl.has(i) ? soft(hc, .25) : '#fff', stroke: INK, 'stroke-width': 1.6, 'data-k': 'ds:ac' + i }, sv); txt(sv, String(v), 30 + i * cw + cw / 2, ay + 22, { size: 18, weight: 700, base: 'central', fill: hl.has(i) ? hc : INK, k: 'ds:av' + i }); txt(sv, String(i), 30 + i * cw + cw / 2, ay + 62, { size: 14, fill: SUB, k: 'ds:ai' + i }); });
      txt(sv, '左子 2i+1、右子 2i+2、父 ⌊(i−1)/2⌋', 30, ay + 92, { anchor: 'start', size: 16, fill: SUB, k: 'ds:hf' }); if (p.note) txt(sv, p.note, 30, ay + 120, { anchor: 'start', size: 17, fill: SUB, k: 'ds:n' }); sv.dataset.minf = '16'; return sv; }
    /* ---- 鏈結串列 ---- */ if (/list|link/.test(ty)) { const bw = 64, bh = 46, pw = 30, gap = ph ? 34 : 46, per = Math.max(2, Math.floor((aw - 60) / (bw + pw + gap))), hl = new Set(arr(p.hl).map(String));
      vals.forEach((v, i) => { const r = Math.floor(i / per), c = i % per, x = 30 + c * (bw + pw + gap), y = 70 + r * 110, on = hl.has(String(v)) || hl.has(String(i)); el('rect', { x, y, width: bw + pw, height: bh, rx: 8, fill: on ? soft(hc, .2) : '#f6f6f8', stroke: on ? hc : nc, 'stroke-width': 2, 'data-k': 'ds:l' + i }, sv); el('path', { d: `M${x + bw},${y} V${y + bh}`, stroke: on ? hc : nc, 'stroke-width': 1.6 }, sv); txt(sv, String(v), x + bw / 2, y + bh / 2, { size: 19, weight: 700, base: 'central', fill: on ? hc : INK, k: 'ds:lt' + i }); el('circle', { cx: x + bw + pw / 2, cy: y + bh / 2, r: 4, fill: INK }, sv);
        const last = i === vals.length - 1, nx = (c === per - 1 && !last) ? null : x + bw + pw + gap; if (!last && nx) el('path', { d: `M${x + bw + pw / 2},${y + bh / 2} H${nx - 3}`, stroke: INK, 'stroke-width': 2, 'marker-end': marker(sv, INK), 'data-k': 'ds:la' + i }, sv);
        else if (!last) { const y2 = y + 110, x2 = 30; el('path', { d: `M${x + bw + pw / 2},${y + bh / 2} v${bh / 2 + 18} H${x2 + (bw + pw) / 2} V${y2 - 3}`, fill: 'none', stroke: INK, 'stroke-width': 2, 'marker-end': marker(sv, INK), 'data-k': 'ds:la' + i }, sv); }
        else { el('path', { d: `M${x + bw + pw / 2},${y + bh / 2} H${x + bw + pw + 26}`, stroke: INK, 'stroke-width': 2, 'marker-end': marker(sv, INK), 'data-k': 'ds:la' + i }, sv); txt(sv, 'null', x + bw + pw + 32, y + bh / 2, { anchor: 'start', size: 17, base: 'central', fill: SUB, k: 'ds:null' }); }
        if (i === 0) { txt(sv, 'head', x + bw / 2, y - 34, { size: 16, weight: 700, fill: hc, k: 'ds:head' }); el('path', { d: `M${x + bw / 2},${y - 28} V${y - 4}`, stroke: hc, 'stroke-width': 2, 'marker-end': marker(sv, hc) }, sv); } });
      if (p.note) txt(sv, p.note, 30, 70 + Math.ceil(vals.length / per) * 110, { anchor: 'start', size: 17, fill: SUB, k: 'ds:n' }); sv.dataset.minf = '17'; return sv; }
    /* ---- 堆疊（直）／佇列（橫） ---- */ const st = /stack/.test(ty) || !/queue/.test(ty), bw = st ? 140 : 66, bh = st ? 48 : 56;
    if (st) { const x = 80, yb = 60 + vals.length * bh + 20; el('path', { d: `M${x - 8},${60} V${yb + 8} H${x + bw + 8} V60`, fill: 'none', stroke: '#93a5c4', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': 'ds:cup' }, sv); vals.forEach((v, i) => { const y = yb - (i + 1) * bh, top = i === vals.length - 1; el('rect', { x, y: y + 3, width: bw, height: bh - 6, rx: 8, fill: top ? soft(hc, .25) : '#f6f6f8', stroke: top ? hc : nc, 'stroke-width': 2, 'data-k': 'ds:s' + i }, sv); txt(sv, String(v), x + bw / 2, y + bh / 2, { size: 19, weight: 700, base: 'central', fill: top ? hc : INK, k: 'ds:st' + i }); if (top) { txt(sv, 'top', x + bw + 30, y + bh / 2, { anchor: 'start', size: 17, weight: 700, base: 'central', fill: hc, k: 'ds:top' }); el('path', { d: `M${x + bw + 26},${y + bh / 2} H${x + bw + 8}`, stroke: hc, 'stroke-width': 2, 'marker-end': marker(sv, hc) }, sv); } });
      if (p.push != null) { txt(sv, 'push ' + p.push, x + bw / 2, 30, { size: 17, weight: 700, fill: '#2e9d55', k: 'ds:push' }); el('path', { d: `M${x + bw / 2 - 30},38 v24`, stroke: '#2e9d55', 'stroke-width': 2.4, 'marker-end': marker(sv, '#2e9d55') }, sv); } if (p.pop) { el('path', { d: `M${x + bw / 2 + 30},62 v-24`, stroke: '#d1453b', 'stroke-width': 2.4, 'marker-end': marker(sv, '#d1453b') }, sv); txt(sv, 'pop', x + bw / 2 + 40, 44, { anchor: 'start', size: 17, weight: 700, fill: '#d1453b', k: 'ds:pop' }); }
      txt(sv, '後進先出 LIFO', x - 8, yb + 40, { anchor: 'start', size: 16, fill: SUB, k: 'ds:lifo' }); if (p.note) txt(sv, p.note, x - 8, yb + 68, { anchor: 'start', size: 17, fill: SUB, k: 'ds:n' }); sv.dataset.minf = '17'; return sv; }
    const x0 = 80, y = 70; el('path', { d: `M${x0 - 6},${y - 6} H${x0 + vals.length * bw + 6} M${x0 - 6},${y + bh + 6} H${x0 + vals.length * bw + 6}`, stroke: '#93a5c4', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': 'ds:pipe' }, sv);
    vals.forEach((v, i) => { const f = i === 0, r = i === vals.length - 1; el('rect', { x: x0 + i * bw + 3, y, width: bw - 6, height: bh, rx: 8, fill: f || r ? soft(f ? hc : '#2e9d55', .22) : '#f6f6f8', stroke: f ? hc : r ? '#2e9d55' : nc, 'stroke-width': 2, 'data-k': 'ds:q' + i }, sv); txt(sv, String(v), x0 + i * bw + bw / 2, y + bh / 2, { size: 19, weight: 700, base: 'central', fill: INK, k: 'ds:qt' + i }); });
    txt(sv, 'front', x0 + bw / 2, y + bh + 34, { size: 16, weight: 700, fill: hc, k: 'ds:front' }); txt(sv, 'rear', x0 + (vals.length - .5) * bw, y + bh + 34, { size: 16, weight: 700, fill: '#2e9d55', k: 'ds:rear' });
    el('path', { d: `M${x0 - 14},${y + bh / 2} h-46`, stroke: hc, 'stroke-width': 2.4, 'marker-end': marker(sv, hc), 'data-k': 'ds:deq' }, sv); txt(sv, '出', x0 - 40, y - 14, { size: 16, fill: hc }); el('path', { d: `M${x0 + vals.length * bw + 60},${y + bh / 2} h-46`, stroke: '#2e9d55', 'stroke-width': 2.4, 'marker-end': marker(sv, '#2e9d55'), 'data-k': 'ds:enq' }, sv); txt(sv, '進', x0 + vals.length * bw + 36, y - 14, { size: 16, fill: '#2e9d55' });
    txt(sv, '先進先出 FIFO', x0 - 6, y + bh + 66, { anchor: 'start', size: 16, fill: SUB, k: 'ds:fifo' }); if (p.note) txt(sv, p.note, x0 - 6, y + bh + 94, { anchor: 'start', size: 17, fill: SUB, k: 'ds:n' }); sv.dataset.minf = '17'; return sv; };

  /* ---------- field：電場線（點電荷、偶極、平行板）。以前用 svg 手畫幾條弧線，方向、疏密、正負起終點常錯；
     → 給電荷位置與電量，引擎從正電荷均勻發出（條數 ∝ 電量）沿 E 積分到負電荷，線上加方向箭頭；equi:true 畫等位線（數值算出來的） ---------- */
  R.field = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let Q = arr(p.charges || p.items).map((c, i) => ({ q: num(c.q != null ? c.q : c.v != null ? c.v : (String(c.sign || c.label || '+').includes('-') || String(c.sign || c.label || '').includes('−') ? -1 : 1)), x: num(c.x), y: num(c.y), label: c.label }));
    const ty = String(p.type || p.as || '').toLowerCase(); if (!Q.length) Q = /dipole|偶極/.test(ty) ? [{ q: 1, x: -1.5, y: 0 }, { q: -1, x: 1.5, y: 0 }] : /same|like|同/.test(ty) ? [{ q: 1, x: -1.5, y: 0 }, { q: 1, x: 1.5, y: 0 }] : [{ q: 1, x: 0, y: 0 }];
    const xs = Q.map(c => c.x), ys = Q.map(c => c.y), pad = 2.4, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad * (ph ? 1.4 : .9), y1 = Math.max(...ys) + pad * (ph ? 1.4 : .9), W0 = ph ? Math.min(aw - 60, 520) : Math.min(aw - 80, 760), sc = Math.min(W0 / (x1 - x0), (ph ? 640 : 470) / (y1 - y0)), Wd = (x1 - x0) * sc, Hh = (y1 - y0) * sc, X = x => 20 + (x - x0) * sc, Y = y => 20 + (y1 - y) * sc;
    const E = (x, y) => { let ex = 0, ey = 0; Q.forEach(c => { const dx = x - c.x, dy = y - c.y, r2 = dx * dx + dy * dy + 1e-6, r3 = r2 * Math.sqrt(r2); ex += c.q * dx / r3; ey += c.q * dy / r3; }); return [ex, ey]; }, V = (x, y) => Q.reduce((s, c) => s + c.q / Math.max(.05, Math.hypot(x - c.x, y - c.y)), 0);
    const id = 'fc' + Math.random().toString(36).slice(2, 7), cp = el('clipPath', { id }, el('defs', {}, sv)); el('rect', { x: 20, y: 20, width: Wd, height: Hh, rx: 10 }, cp); const g = el('g', { 'clip-path': `url(#${id})` }, sv);
    el('rect', { x: 20, y: 20, width: Wd, height: Hh, rx: 10, fill: '#fbfbfd', stroke: '#e3e3ea', 'stroke-width': 1.2 }, g);
    /* 等位線：格點算電位，marching squares */ if (p.equi || p.equipotential) { const n = 90, m = Math.round(n * Hh / Wd), gx = i => x0 + (x1 - x0) * i / n, gy = j => y1 - (y1 - y0) * j / m, G = []; for (let j = 0; j <= m; j++) { G.push([]); for (let i = 0; i <= n; i++) G[j].push(V(gx(i), gy(j))); }
      const qm = Math.max(...Q.map(c => Math.abs(c.q))), lv = [-1.6, -1, -.6, -.35, -.18, .18, .35, .6, 1, 1.6].map(v => v * qm); lv.forEach((L, li) => { let d = ''; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], e = G[j + 1][i], pts = [], it = (u, v, ax, ay, bx, by) => { const t = (L - u) / (v - u); return [ax + (bx - ax) * t, ay + (by - ay) * t]; };
        if ((a < L) !== (b < L)) pts.push(it(a, b, i, j, i + 1, j)); if ((b < L) !== (c < L)) pts.push(it(b, c, i + 1, j, i + 1, j + 1)); if ((c < L) !== (e < L)) pts.push(it(c, e, i + 1, j + 1, i, j + 1)); if ((e < L) !== (a < L)) pts.push(it(e, a, i, j + 1, i, j)); for (let k = 0; k + 1 < pts.length; k += 2) { const P = q => [20 + q[0] / n * Wd, 20 + q[1] / m * Hh]; const A = P(pts[k]), B = P(pts[k + 1]); d += `M${A[0].toFixed(1)},${A[1].toFixed(1)}L${B[0].toFixed(1)},${B[1].toFixed(1)}`; } }
        if (d) el('path', { d, stroke: L > 0 ? soft('#d1453b', .5) : soft('#2f6fd6', .5), 'stroke-width': 1.4, 'stroke-dasharray': '5 4', fill: 'none', 'data-k': 'fl:eq' + li }, g); }); }
    /* 電場線 */ const pos = Q.filter(c => c.q > 0), src = pos.length ? pos : Q.filter(c => c.q < 0), dir = pos.length ? 1 : -1, per = Math.round(num(p.lines) || (Q.length === 1 ? 12 : 14)), qmax = Math.max(...src.map(c => Math.abs(c.q)));
    let li = 0; src.forEach((c, ci) => { const nL = Math.max(4, Math.round(per * Math.abs(c.q) / qmax)), off = Q.length > 1 ? Math.PI / nL : 0; for (let k = 0; k < nL; k++) { const th = off + 2 * Math.PI * k / nL; let x = c.x + .18 * Math.cos(th), y = c.y + .18 * Math.sin(th); const pts = [[X(x), Y(y)]], h = .03; let end = false;
        for (let s = 0; s < 900; s++) { const [ex, ey] = E(x, y), L = Math.hypot(ex, ey) || 1; x += dir * h * ex / L; y += dir * h * ey / L; pts.push([X(x), Y(y)]); if (x < x0 - .5 || x > x1 + .5 || y < y0 - .5 || y > y1 + .5) break; if (Q.some(o => o !== c && Math.sign(o.q) !== Math.sign(c.q) && Math.hypot(x - o.x, y - o.y) < .17)) { end = true; break; } }
        const d = 'M' + pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1).map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'); el('path', { d, fill: 'none', stroke: '#e0a030', 'stroke-width': 1.8, 'data-k': 'fl:l' + li }, g);
        /* 箭頭：線長的 35% 處，沿 E 方向 */ const mi = Math.min(pts.length - 2, Math.max(1, Math.round(pts.length * (end ? .5 : .3)))), A = pts[mi], B = pts[mi + 1], ang = Math.atan2((B[1] - A[1]) * dir, (B[0] - A[0]) * dir) * 180 / Math.PI; if (A[0] > 22 && A[0] < 18 + Wd && A[1] > 22 && A[1] < 18 + Hh) el('path', { d: 'M-6,-5 L5,0 L-6,5 z', fill: '#c47f14', transform: `translate(${A[0].toFixed(1)},${A[1].toFixed(1)}) rotate(${ang.toFixed(1)})`, 'data-k': 'fl:a' + li }, g); li++; } });
    Q.forEach((c, i) => { const r = 15 + 3 * Math.min(3, Math.abs(c.q)); el('circle', { cx: X(c.x), cy: Y(c.y), r, fill: c.q > 0 ? '#d1453b' : '#2f6fd6', stroke: '#fff', 'stroke-width': 2.4, 'data-k': 'fl:q' + i }, sv); txt(sv, c.q > 0 ? '+' : '−', X(c.x), Y(c.y) + 1, { size: 24, weight: 700, base: 'central', fill: '#fff', k: 'fl:qs' + i }); if (c.label || Math.abs(c.q) !== 1) txt(sv, c.label || ((c.q > 0 ? '+' : '−') + Math.abs(c.q) + 'q'), X(c.x), Y(c.y) + r + 22, { size: 17, weight: 700, fill: INK, k: 'fl:ql' + i }); });
    const ly = 20 + Hh + 30; txt(sv, '電場線：從＋出發、到−結束，越密越強' + (p.equi ? '；虛線＝等位線（與電場線垂直）' : ''), 20, ly, { anchor: 'start', size: 16, fill: SUB, k: 'fl:cap' }); if (p.note) txt(sv, p.note, 20, ly + 28, { anchor: 'start', size: 17, fill: SUB, k: 'fl:n' });
    sv.setAttribute('data-fixed', `0 0 ${Math.ceil(Wd + 40)} ${Math.ceil(ly + (p.note ? 40 : 12))}`); sv.dataset.minf = '16'; return sv; };

  /* ---------- bfield：載流導線的磁場（⊙ 流出紙面、⊗ 流入）。磁力線是向量位 A_z 的等高線 → 用 marching squares 畫閉合圈，
     每圈依 B 方向（右手定則）加箭頭；兩條同向、反向電流的合成場也對 ---------- */
  R.bfield = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let Wi = arr(p.wires || p.currents || p.items).map(w => ({ I: num(w.I != null ? w.I : w.i != null ? w.i : (/in|入|⊗|x/i.test(String(w.dir || w.sign || '')) ? -1 : 1)), x: num(w.x), y: num(w.y), label: w.label }));
    const ty = String(p.type || '').toLowerCase(); if (!Wi.length) Wi = /anti|opp|反/.test(ty) ? [{ I: 1, x: -1.4, y: 0 }, { I: -1, x: 1.4, y: 0 }] : /two|same|parallel|同/.test(ty) ? [{ I: 1, x: -1.4, y: 0 }, { I: 1, x: 1.4, y: 0 }] : [{ I: 1, x: 0, y: 0 }];
    const xs = Wi.map(c => c.x), ys = Wi.map(c => c.y), pad = 2.6, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad, W0 = ph ? Math.min(aw - 60, 520) : Math.min(aw - 80, 760), sc = Math.min(W0 / (x1 - x0), (ph ? 600 : 470) / (y1 - y0)), Wd = (x1 - x0) * sc, Hh = (y1 - y0) * sc, X = x => 20 + (x - x0) * sc, Y = y => 20 + (y1 - y) * sc;
    const A = (x, y) => Wi.reduce((s, w) => s - w.I * Math.log(Math.max(.03, Math.hypot(x - w.x, y - w.y))), 0), B = (x, y) => { let bx = 0, by = 0; Wi.forEach(w => { const dx = x - w.x, dy = y - w.y, r2 = dx * dx + dy * dy + 1e-6; bx += -w.I * dy / r2; by += w.I * dx / r2; }); return [bx, by]; };
    const id = 'bc' + Math.random().toString(36).slice(2, 7), cp = el('clipPath', { id }, el('defs', {}, sv)); el('rect', { x: 20, y: 20, width: Wd, height: Hh, rx: 10 }, cp); const g = el('g', { 'clip-path': `url(#${id})` }, sv); el('rect', { x: 20, y: 20, width: Wd, height: Hh, rx: 10, fill: '#fbfbfd', stroke: '#e3e3ea', 'stroke-width': 1.2 }, g);
    const n = 110, m = Math.round(n * Hh / Wd), gx = i => x0 + (x1 - x0) * i / n, gy = j => y1 - (y1 - y0) * j / m, G = []; let lo = 1e9, hi = -1e9; for (let j = 0; j <= m; j++) { G.push([]); for (let i = 0; i <= n; i++) { const v = A(gx(i), gy(j)); G[j].push(v); } }
    /* 等高線的值：在每條導線旁邊沿半徑取樣，間距照 ln r 等分（越近越密＝越強） */ const Im = Math.max(...Wi.map(w => Math.abs(w.I))), levels = new Set(); Wi.forEach(w => [.35, .6, .95, 1.45, 2.1].forEach(r => { const xx = w.x + r * (Wi.length > 1 ? (w.x <= (Math.min(...xs) + Math.max(...xs)) / 2 ? -1 : 1) : 1), v = A(xx, w.y); levels.add(+v.toFixed(3)); })); if (Wi.length > 1) [0.15, .45, .8].forEach(f => { const v = A((Math.min(...xs) + Math.max(...xs)) / 2, Math.max(...ys) + f * pad); levels.add(+v.toFixed(3)); });
    const lv0 = [...levels].sort((a, b) => a - b), spread = (lv0[lv0.length - 1] - lv0[0]) || 1, lvU = lv0.filter((v, i) => i === 0 || v - lv0[i - 1] > spread * .03);
    let li = 0; lvU.forEach(L => { let d = ''; const segs = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], e = G[j + 1][i], pts = [], it = (u, v, ax, ay, bx, by) => { const t = (L - u) / (v - u); return [ax + (bx - ax) * t, ay + (by - ay) * t]; };
        if ((a < L) !== (b < L)) pts.push(it(a, b, i, j, i + 1, j)); if ((b < L) !== (c < L)) pts.push(it(b, c, i + 1, j, i + 1, j + 1)); if ((c < L) !== (e < L)) pts.push(it(c, e, i + 1, j + 1, i, j + 1)); if ((e < L) !== (a < L)) pts.push(it(e, a, i, j + 1, i, j)); for (let k = 0; k + 1 < pts.length; k += 2) { const P = q => [20 + q[0] / n * Wd, 20 + q[1] / m * Hh]; const S0 = P(pts[k]), S1 = P(pts[k + 1]); segs.push([S0, S1]); d += `M${S0[0].toFixed(1)},${S0[1].toFixed(1)}L${S1[0].toFixed(1)},${S1[1].toFixed(1)}`; } }
      if (!d) return; el('path', { d, stroke: '#2f6fd6', 'stroke-width': 1.8, fill: 'none', 'stroke-linecap': 'round', 'data-k': 'bf:l' + li }, g);
      /* 每圈放 2 個箭頭：挑最上、最下的線段，方向取該點的 B */ [segs.reduce((q, s) => s[0][1] < q[0][1] ? s : q), segs.reduce((q, s) => s[0][1] > q[0][1] ? s : q)].forEach((s, k) => { const mx = (s[0][0] + s[1][0]) / 2, my = (s[0][1] + s[1][1]) / 2; if (mx < 26 || mx > 14 + Wd || my < 26 || my > 14 + Hh) return; const wx = x0 + (mx - 20) / sc, wy = y1 - (my - 20) / sc, [bx, by] = B(wx, wy), ang = Math.atan2(-by, bx) * 180 / Math.PI; el('path', { d: 'M-6,-5 L5,0 L-6,5 z', fill: '#1f57b8', transform: `translate(${mx.toFixed(1)},${my.toFixed(1)}) rotate(${ang.toFixed(1)})`, 'data-k': `bf:a${li}_${k}` }, g); }); li++; });
    Wi.forEach((w, i) => { const cx = X(w.x), cy = Y(w.y), r = 16; el('circle', { cx, cy, r, fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'data-k': 'bf:w' + i }, sv); if (w.I > 0) el('circle', { cx, cy, r: 4.5, fill: INK, 'data-k': 'bf:wd' + i }, sv); else el('path', { d: `M${cx - 8},${cy - 8} L${cx + 8},${cy + 8} M${cx + 8},${cy - 8} L${cx - 8},${cy + 8}`, stroke: INK, 'stroke-width': 2.6, 'data-k': 'bf:wx' + i }, sv); if (w.label || Wi.length > 1) { const t = txt(sv, w.label || ('I' + (Wi.length > 1 ? '₁₂₃₄'[i] : '') + (w.I > 0 ? ' 流出' : ' 流入')), cx, cy + 40, { size: 16, weight: 700, fill: INK, k: 'bf:wl' + i }); t.setAttribute('stroke', '#fbfbfd'); t.setAttribute('stroke-width', 6); t.setAttribute('paint-order', 'stroke'); t.setAttribute('data-tick', 1); } });
    const ly = 20 + Hh + 30; txt(sv, '⊙ 流出紙面　⊗ 流入紙面', 20, ly, { anchor: 'start', size: 16, fill: SUB, k: 'bf:cap' }); txt(sv, '磁力線是封閉的圈，方向用右手定則', 20, ly + 24, { anchor: 'start', size: 16, fill: SUB, k: 'bf:cap2' }); if (p.note) txt(sv, p.note, 20, ly + 28, { anchor: 'start', size: 17, fill: SUB, k: 'bf:n' });
    if (p.note) sv.querySelector('[data-k="bf:n"]').setAttribute('y', ly + 52); sv.setAttribute('data-fixed', `0 0 ${Math.ceil(Wd + 40)} ${Math.ceil(ly + (p.note ? 64 : 36))}`); sv.dataset.minf = '16'; return sv; };

  /* ---------- molecule：分子形狀（路易斯結構＋VSEPR 立體圖）。以前只能用 atom／svg 自己畫，價電子數錯、孤對電子亂放、鍵角憑感覺；
     → 給化學式（H2O、NH4+、SO4 2-）或 center＋around，程式數價電子、排路易斯結構（形式電荷、離子括號），
       依立體數放成直線／三角／四面體／雙三角錐／八面體（楔形＝朝外、虛楔形＝朝內），標形狀、鍵角、混成、極性 ---------- */
  const MV = { H: 1, He: 2, Li: 1, Be: 2, B: 3, C: 4, N: 5, O: 6, F: 7, Ne: 8, Na: 1, Mg: 2, Al: 3, Si: 4, P: 5, S: 6, Cl: 7, Ar: 8, Ge: 4, As: 5, Se: 6, Br: 7, Kr: 8, Sb: 5, Te: 6, I: 7, Xe: 8 };
  const MEN = { H: 2.2, Be: 1.57, B: 2.04, C: 2.55, N: 3.04, O: 3.44, F: 3.98, Al: 1.61, Si: 1.9, P: 2.19, S: 2.58, Cl: 3.16, Ge: 2.01, As: 2.18, Se: 2.55, Br: 2.96, Kr: 3, Sb: 2.05, Te: 2.1, I: 2.66, Xe: 2.6 };
  const MPER = e => ({ H: 1, He: 1 }[e] || ('Li Be B C N O F Ne'.split(' ').includes(e) ? 2 : 3));
  const MCOL = { H: '#ffffff', C: '#4a4a52', N: '#2f6fd6', O: '#d1453b', F: '#2e9d55', Cl: '#2e9d55', Br: '#a0522d', I: '#8b4fc9', S: '#d9a400', P: '#e0662b', B: '#e08a8a', Be: '#7fae3a', Xe: '#1aa3a3', Kr: '#1aa3a3', Si: '#c9a26b', Se: '#d9a400', As: '#8b4fc9', Al: '#9a9aa6' };
  const MANG = { H2O: 104.5, NH3: 107, H2S: 92, PH3: 93.5, SO2: 119, O3: 117, NO2: 134, OF2: 103, SCl2: 103, NF3: 102, H3O: 107, ClF3: 87.5, SF4: 102, BrF5: 85, XeOF4: 91, PCl3: 100, NCl3: 107, CH2O: 116, COCl2: 111, SOCl2: 107 };
  const MSHAPE = { '2.0': ['直線形', 'linear', 180], '3.0': ['平面三角形', 'trigonal planar', 120], '3.1': ['角形（彎曲）', 'bent', 120], '4.0': ['正四面體', 'tetrahedral', 109.5], '4.1': ['三角錐', 'trigonal pyramidal', 109.5], '4.2': ['角形（彎曲）', 'bent', 109.5],
    '5.0': ['雙三角錐', 'trigonal bipyramidal', 90], '5.1': ['翹翹板形', 'seesaw', 90], '5.2': ['T 形', 'T-shaped', 90], '5.3': ['直線形', 'linear', 180], '6.0': ['正八面體', 'octahedral', 90], '6.1': ['四角錐', 'square pyramidal', 90], '6.2': ['平面四方形', 'square planar', 90] };
  const MHYB = { 2: 'sp', 3: 'sp²', 4: 'sp³', 5: 'sp³d', 6: 'sp³d²' };
  /* 理想方向（x 右、y 上、z 朝向觀看者）；每種（立體數.孤對數）給一組好看的擺法：先列鍵、後列孤對 */
  const MDIR = (() => { const s = Math.sqrt(8 / 9), c = -1 / 3, T = a => [s * Math.cos(a), c, s * Math.sin(a)], d = Math.PI / 180;
    const tet = [[0, 1, 0], T(180 * d), T(60 * d), T(-60 * d)], tbpA = [[0, 1, 0], [0, -1, 0]], tbpE = [[-1, 0, 0], [.5, 0, .866], [.5, 0, -.866]];
    const w = 52.25 * d, bentB = [[-Math.sin(w), -Math.cos(w), 0], [Math.sin(w), -Math.cos(w), 0]], bentL = [[-.5, .58, .64], [.5, .58, -.64]];
    return { '2.0': [[-1, 0, 0], [1, 0, 0]], '3.0': [[0, 1, 0], [-.866, -.5, 0], [.866, -.5, 0]], '3.1': [[-.866, -.5, 0], [.866, -.5, 0], [0, 1, 0]], '4.0': tet, '4.1': [tet[1], tet[2], tet[3], tet[0]], '4.2': bentB.concat(bentL),
      '5.0': tbpA.concat(tbpE), '5.1': tbpA.concat([tbpE[1], tbpE[2], tbpE[0]]), '5.2': tbpA.concat([tbpE[0], tbpE[1], tbpE[2]]), '5.3': tbpA.concat(tbpE),
      '6.0': [[0, 1, 0], [0, -1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, -1]], '6.1': [[0, 1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]], '6.2': [[-1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]] }; })();
  const molParse = (f, q0) => { let s = String(f || '').replace(/\s+/g, ' ').trim(), q = q0 != null ? num(q0) : 0;
    const sub = { '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, '₇': 7, '₈': 8, '₉': 9 }; s = s.replace(/[₀-₉]/g, ch => sub[ch]).replace(/[⁺]/g, '+').replace(/[⁻−]/g, '-').replace(/[²]/g, '2').replace(/[³]/g, '3');
    /* 電荷：SO4 2-、SO4^2-、[SO4]2-、SO42-（最後一位是電荷）、NO3-（3 是下標） */ let cm = s.match(/(?:\^|\s|\]|\))\(?(\d*)([+-])\)?$/), cq = 0, cut = -1;
    if (cm) { cq = (cm[2] === '-' ? -1 : 1) * (+cm[1] || 1); cut = cm.index; } else if ((cm = s.match(/\d(\d)([+-])$/))) { cq = (cm[2] === '-' ? -1 : 1) * +cm[1]; cut = cm.index + 1; } else if ((cm = s.match(/([+-])$/))) { cq = cm[1] === '-' ? -1 : 1; cut = cm.index; }
    if (cut >= 0) { if (q0 == null) q = cq; s = s.slice(0, cut); } s = s.replace(/[\[\]\s^]/g, '');
    const cnt = {}, ord = []; s.replace(/([A-Z][a-z]?)(\d*)/g, (m, e, n) => { if (!MV[e]) return m; if (!(e in cnt)) { cnt[e] = 0; ord.push(e); } cnt[e] += +n || 1; return m; }); return { cnt, ord, q, s }; };
  const molSolve = p => { let center, lig = [], q = num(p.charge);
    const f = p.formula || p.name || p.text || p.src || p.mol || '';
    if (p.center) { center = String(p.center); lig = arr(p.around || p.ligands || p.atoms).map(String); if (!lig.length && f) { const P = molParse(f, p.charge); P.ord.forEach(e => { for (let i = 0; i < P.cnt[e] - (e === center ? 1 : 0); i++) lig.push(e); }); q = P.q; } }
    else { const P = molParse(f, p.charge); q = P.q; const cand = P.ord.filter(e => e !== 'H' && P.cnt[e] === 1); const pool = cand.length ? cand : P.ord.filter(e => e !== 'H');
      if (!pool.length) { if (P.ord.length === 1 && P.cnt[P.ord[0]] === 2) { center = P.ord[0]; lig = [P.ord[0]]; } else return null; }
      else { center = pool.slice().sort((a, b) => (MEN[a] || 2.5) - (MEN[b] || 2.5))[0]; if (P.cnt[center] === 2 && P.ord.length === 1) lig = [center]; else P.ord.forEach(e => { for (let i = 0; i < P.cnt[e] - (e === center ? 1 : 0); i++) lig.push(e); }); } }
    if (!center || !MV[center] || lig.some(e => !MV[e])) return null;
    /* 課本步驟：總價電子 → 先全部單鍵 → 外圍補滿八隅（H 兩個）→ 剩下給中心 → 中心不足八隅就把外圍孤對拉成多鍵（B、Be、Al 例外）→ 第三週期以後中心有正形式電荷就擴展八隅 */
    const tot = MV[center] + lig.reduce((a, e) => a + MV[e], 0) - q, T = lig.map(e => ({ e, o: 1, lp: e === 'H' ? 0 : 3 }));
    let rem = tot - 2 * T.length - T.reduce((a, t) => a + 2 * t.lp, 0); if (rem < 0) { T.forEach(t => { while (rem < 0 && t.lp > 0) { t.lp--; rem += 2; } }); }
    let cl = Math.floor(Math.max(0, rem) / 2), odd = Math.max(0, rem) % 2; const bsum = () => T.reduce((a, t) => a + t.o, 0), around = () => 2 * bsum() + 2 * cl + odd;
    const canDbl = t => t.e !== 'H' && t.lp > 0 && !/^(F|Cl|Br|I)$/.test(t.e);
    if (!/^(B|Be|Al)$/.test(center)) { let g = 0; while (around() < 8 && g++ < 8) { const c = T.filter(canDbl).sort((a, b) => b.lp - a.lp || (MEN[a.e] || 3) - (MEN[b.e] || 3))[0] || T.filter(t => t.e !== 'H' && t.lp > 0)[0]; if (!c) break; c.lp--; c.o++; } }
    const fc = () => MV[center] - 2 * cl - odd - bsum(); const tfc = t => MV[t.e] - 2 * t.lp - t.o;
    if (MPER(center) >= 3 && p.expand !== false) { let g = 0; while (fc() > 0 && g++ < 6) { const c = T.filter(t => canDbl(t) && tfc(t) < 0).sort((a, b) => tfc(a) - tfc(b))[0]; if (!c) break; c.lp--; c.o++; } }
    const sn = T.length + cl + odd, key = sn + '.' + (cl + odd), sh = MSHAPE[key] || (T.length === 1 ? ['直線形', 'linear', 180] : null);
    const nm = (p.formula && molParse(p.formula).s) || center + (() => { const c = {}; lig.forEach(e => c[e] = (c[e] || 0) + 1); return Object.entries(c).map(([e, n]) => e + (n > 1 ? n : '')).join(''); })();
    const ang = p.angle != null ? num(p.angle) : MANG[nm] != null ? MANG[nm] : sh ? sh[2] : null;
    const sym = sh && /^(linear|trigonal planar|tetrahedral|trigonal bipyramidal|octahedral|square planar)$/.test(sh[1]) && new Set(lig).size === 1;   /* 同種外圍原子、對稱形狀 → 共振後鍵都一樣，偶極抵消 */
    return { center, T, q, tot, cl, odd, sn, key, sh, ang, hyb: T.length > 1 ? MHYB[sn] : null, polar: T.length === 1 ? lig[0] !== center : !sym, cfc: fc(), tfc, nm }; };
  const molFmt = s => String(s).replace(/(\d+)/g, m => [...m].map(d => '₀₁₂₃₄₅₆₇₈₉'[d]).join(''));
  const molQ = q => q ? (Math.abs(q) > 1 ? '⁰¹²³⁴⁵⁶⁷⁸⁹'[Math.abs(q)] : '') + (q > 0 ? '⁺' : '⁻') : '';
  /* 路易斯結構（平面）：中心在 (cx,cy)，外圍依數量排十字／平均角度；孤對放在最大的空隙 */
  const molLewis = (sv, M, cx, cy, R, k) => { const g = el('g', { 'data-k': k + ':lw' }, sv), n = M.T.length, D = Math.PI / 180;
    const A = n === 1 ? [0] : n === 2 ? [180, 0] : n === 3 ? [180, 0, 90] : n === 4 ? [180, 0, -90, 90] : Array.from({ length: n }, (_, i) => -90 + i * 360 / n);
    const dot = (x, y) => el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 3.4, fill: INK }, g), pair = (x, y, a, d, one) => { const ux = Math.cos(a), uy = Math.sin(a), px = -uy * 6, py = ux * 6, X = x + ux * d, Y = y + uy * d; if (one) dot(X, Y); else { dot(X + px, Y + py); dot(X - px, Y - py); } };
    const fcT = (x, y, v) => { if (v) txt(g, (Math.abs(v) > 1 ? Math.abs(v) : '') + (v > 0 ? '+' : '−'), x + 19, y - 17, { size: 16, weight: 700, fill: v > 0 ? '#d1453b' : '#2f6fd6', anchor: 'start' }); };
    M.T.forEach((t, i) => { const a = A[i] * D, ux = Math.cos(a), uy = Math.sin(a), x = cx + ux * R, y = cy + uy * R, px = -uy, py = ux, offs = t.o === 1 ? [0] : t.o === 2 ? [-5, 5] : [-8, 0, 8];
      offs.forEach(o => el('line', { x1: (cx + ux * 22 + px * o).toFixed(1), y1: (cy + uy * 22 + py * o).toFixed(1), x2: (x - ux * 19 + px * o).toFixed(1), y2: (y - uy * 19 + py * o).toFixed(1), stroke: INK, 'stroke-width': 2.6, 'stroke-linecap': 'round' }, g));
      txt(g, t.e, x, y, { size: 30, weight: 700, base: 'central', fill: INK });
      const L = t.lp, base = Math.atan2(uy, ux), sp = L === 3 ? [0, -90, 90] : L === 2 ? (t.o === 2 ? [-60, 60] : [-90, 90]) : L === 1 ? [0] : []; sp.forEach(s => pair(x, y, base + s * D, 26)); fcT(x, y, M.tfc(t)); });
    txt(g, M.center, cx, cy, { size: 32, weight: 700, base: 'central', fill: INK });
    /* 中心孤對：放在鍵角之間最大的空隙 */ const used = A.slice(0, n).map(a => ((a % 360) + 360) % 360).sort((a, b) => a - b), gaps = []; if (!used.length) gaps.push([0, 360]); used.forEach((a, i) => { const b = i + 1 < used.length ? used[i + 1] : used[0] + 360; gaps.push([a, b]); });
    const need = M.cl + M.odd, mids = []; for (let i = 0; i < need; i++) { gaps.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])); const G = gaps.shift(), m = (G[0] + G[1]) / 2; mids.push(m); gaps.push([G[0], m], [m, G[1]]); }
    mids.forEach((m, i) => pair(cx, cy, m * D, 30, M.odd && i === mids.length - 1)); fcT(cx, cy, M.cfc);
    if (M.q) { const bx = R + 46, by = R * (n > 2 ? 1 : .55) + 30; el('path', { d: `M${cx - bx + 10},${cy - by} h-10 v${2 * by} h10 M${cx + bx - 10},${cy - by} h10 v${2 * by} h-10`, fill: 'none', stroke: INK, 'stroke-width': 2.4 }, g); txt(g, (Math.abs(M.q) > 1 ? Math.abs(M.q) : '') + (M.q > 0 ? '+' : '−'), cx + bx + 6, cy - by + 4, { size: 20, weight: 700, anchor: 'start', fill: INK }); }
    return g; };
  /* 立體圖：投影（稍微從上往下看），朝外的鍵畫實心楔形、朝內畫虛楔形；孤對畫成淡色的瓣 */
  const mol3d = (sv, M, cx, cy, R, k) => { const g = el('g', { 'data-k': k + ':3d' }, sv), dirs = MDIR[M.key] || (M.T.length === 1 ? [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]] : null); if (!dirs) return g;
    /* 視角依立體數挑：平面的不轉；四面體往左轉 20°、略俯視；雙三角錐俯視 30°；八面體轉 30°、俯視 35°（外圍原子才不會疊在中心或彼此身上） */
    const VW = { 4: [-20, 12], 5: [0, 30], 6: [30, 35] }[M.sn] || [0, 0], be = VW[0] * Math.PI / 180, al = VW[1] * Math.PI / 180;
    const P = v0 => { const v = [v0[0] * Math.cos(be) + v0[2] * Math.sin(be), v0[1], -v0[0] * Math.sin(be) + v0[2] * Math.cos(be)], y = v[1] * Math.cos(al) - v[2] * Math.sin(al), z = v[1] * Math.sin(al) + v[2] * Math.cos(al); return [cx + v[0] * R, cy - y * R, z, v[2]]; };
    const it = []; M.T.forEach((t, i) => it.push({ b: 1, t, d: dirs[i] })); for (let i = 0; i < M.cl + M.odd; i++) it.push({ b: 0, d: dirs[M.T.length + i], one: M.odd && i === M.cl + M.odd - 1 });
    it.forEach(o => { o.P = P(o.d); }); it.sort((a, b) => a.P[2] - b.P[2]);
    const cR = 24, atomR = e => e === 'H' ? 15 : 21;
    const drawAtom = (x, y, e, r) => { const c = MCOL[e] || '#8a8a8a', h = e === 'H'; el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r, fill: c, stroke: h ? '#9a9aa6' : 'none', 'stroke-width': 1.6 }, g); el('circle', { cx: (x - r * .35).toFixed(1), cy: (y - r * .38).toFixed(1), r: r * .3, fill: '#fff', opacity: h ? 0 : .28 }, g); txt(g, e, x, y + 1, { size: r > 18 ? 17 : 14, weight: 700, base: 'central', fill: h ? INK : '#fff' }); };
    const bond = o => { const [x, y, , z] = o.P, dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, px = -uy, py = ux;
      if (z > .42) { el('path', { d: `M${cx + px * 1.5},${cy + py * 1.5} L${x + px * 8},${y + py * 8} L${x - px * 8},${y - py * 8} L${cx - px * 1.5},${cy - py * 1.5}Z`, fill: INK }, g); }
      else if (z < -.42) { for (let s = .14; s < .98; s += .1) { const w = 1.5 + 7 * s; el('line', { x1: (cx + dx * s + px * w).toFixed(1), y1: (cy + dy * s + py * w).toFixed(1), x2: (cx + dx * s - px * w).toFixed(1), y2: (cy + dy * s - py * w).toFixed(1), stroke: INK, 'stroke-width': 2 }, g); } }
      else { const offs = o.t.o === 1 ? [0] : o.t.o === 2 ? [-4, 4] : [-6.5, 0, 6.5]; offs.forEach(f => el('line', { x1: (cx + px * f).toFixed(1), y1: (cy + py * f).toFixed(1), x2: (x + px * f).toFixed(1), y2: (y + py * f).toFixed(1), stroke: INK, 'stroke-width': o.t.o === 1 ? 3.4 : 2.6 }, g)); } };
    const lobe = o => { const [x, y, z] = o.P, dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI, len = Math.max(.42, L / R) * R * .36, mx = cx + dx * .58, my = cy + dy * .58;
      const lg = el('g', { transform: `rotate(${a.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)})`, opacity: z < -.3 ? .55 : 1 }, g); el('ellipse', { cx: mx.toFixed(1), cy: my.toFixed(1), rx: len.toFixed(1), ry: (R * .2).toFixed(1), fill: soft('#8b4fc9', .16), stroke: '#8b4fc9', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, lg);
      (o.one ? [0] : [-5.5, 5.5]).forEach(f => el('circle', { cx: (mx + f).toFixed(1), cy: my.toFixed(1), r: 3.2, fill: '#8b4fc9' }, lg)); };
    const back = it.filter(o => o.P[2] < -.05), front = it.filter(o => o.P[2] >= -.05);
    back.forEach(o => { if (o.b) { bond(o); drawAtom(o.P[0], o.P[1], o.t.e, atomR(o.t.e)); } else lobe(o); });
    /* 前面的鍵先畫、再畫中心原子，中心的元素符號才不會被楔形蓋住 */ front.forEach(o => { if (o.b) bond(o); }); drawAtom(cx, cy, M.center, cR);
    front.forEach(o => { if (o.b) drawAtom(o.P[0], o.P[1], o.t.e, atomR(o.t.e)); else lobe(o); });
    /* 鍵角：挑兩根幾乎在紙面上的鍵畫弧 */ if (M.ang && M.T.length > 1) { const B = it.filter(o => o.b), cand = []; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a1 = B[i], a2 = B[j], zz = Math.abs(a1.P[2]) + Math.abs(a2.P[2]); const t1 = Math.atan2(a1.P[1] - cy, a1.P[0] - cx), t2 = Math.atan2(a2.P[1] - cy, a2.P[0] - cx); let d = Math.abs(t1 - t2); if (d > Math.PI) d = 2 * Math.PI - d; if (d > .5) cand.push({ a1, a2, t1, t2, d, s: zz * 3 + Math.abs(d - M.ang * Math.PI / 180) }); }
      cand.sort((a, b) => a.s - b.s); const C = cand[0]; if (C) { let { t1, t2 } = C; if (t2 - t1 > Math.PI) t1 += 2 * Math.PI; else if (t1 - t2 > Math.PI) t2 += 2 * Math.PI; const r = R * .48, sw = t2 > t1 ? 1 : 0;
        el('path', { d: `M${(cx + r * Math.cos(t1)).toFixed(1)},${(cy + r * Math.sin(t1)).toFixed(1)} A${r},${r} 0 0 ${sw} ${(cx + r * Math.cos(t2)).toFixed(1)},${(cy + r * Math.sin(t2)).toFixed(1)}`, fill: 'none', stroke: ACC, 'stroke-width': 2.2, 'data-k': k + ':arc' }, g);
        const tm = (t1 + t2) / 2, lr = r + 24; const lt = txt(g, (+M.ang.toFixed(1)) + '°', cx + lr * Math.cos(tm), cy + lr * Math.sin(tm), { size: 17, weight: 700, base: 'central', fill: ACC, k: k + ':ang' }); lt.setAttribute('stroke', '#fff'); lt.setAttribute('stroke-width', '5'); lt.setAttribute('paint-order', 'stroke'); } }
    return g; };
  R.molecule = async p => {
    { const sm = p.smiles || (!p.formula && !p.center && !p.items && !p.molecules && (p.src || p.text)); if (sm && R.chem) { const S = String(sm).trim(), toks = S.match(/[A-Z][a-z]?/g) || [], isF = /^([A-Z][a-z]?\d*)+(\s*\^?\(?\d*[+\-−]\)?)?$/.test(S) && new Set(toks).size === toks.length; if (p.smiles || !isF) return R.chem({ ...p, src: S }); p = { ...p, formula: S }; } }
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, list = arr(p.items || p.molecules || p.list).map(x => typeof x === 'string' ? { formula: x } : x);
    if (list.length > 1) { /* 比較模式：一排立體圖，下面寫形狀、鍵角、極性 */ const n = list.length, per = ph ? Math.min(2, n) : Math.min(4, n), cw = Math.min(300, (aw - 40) / per), R = Math.min(95, cw * .32);
      list.forEach((q, i) => { const M = molSolve(q); const col = i % per, row = Math.floor(i / per), cx = cw * col + cw / 2, cy = row * (R * 2 + 170) + R + 30; if (!M) { txt(sv, q.formula || '?', cx, cy, { size: 24, weight: 700 }); return; }
        mol3d(sv, M, cx, cy, R, 'mc' + i); const y0 = cy + R + 44; txt(sv, molFmt(M.nm) + (M.q ? molQ(M.q) : ''), cx, y0, { size: 24, weight: 700, k: 'mc' + i + ':f' }); txt(sv, M.sh ? M.sh[0] : '', cx, y0 + 30, { size: 18, fill: '#2f6fd6', weight: 700, k: 'mc' + i + ':s' });
        txt(sv, [M.ang && M.T.length > 1 ? (+M.ang.toFixed(1)) + '°' : '', M.polar ? '極性' : '非極性'].filter(Boolean).join(' · '), cx, y0 + 56, { size: 16, fill: SUB, k: 'mc' + i + ':i' }); });
      sv.dataset.minf = '16'; return sv; }
    const M = molSolve(list[0] || p); if (!M) { txt(sv, String(p.formula || p.name || '分子'), 200, 60, { size: 30, weight: 700 }); txt(sv, '請給 center 與 around（多中心分子改用 svg）', 200, 100, { size: 17, fill: SUB }); return sv; }
    const R3 = ph ? 78 : 92, Rl = ph ? 62 : 74, showL = p.lewis !== false, show3 = p.shape !== false && p.vsepr !== false;
    const lx = 40 + Rl + 30, ly = 30 + Rl + 40, sx = showL ? (ph ? lx + Rl + 60 + R3 + 40 : lx + Rl + 110 + R3 + 40) : 40 + R3 + 30, sy = ly;
    if (showL) { txt(sv, '路易斯結構', lx, 18, { size: 17, fill: SUB, weight: 700, k: 'ml:t1' }); molLewis(sv, M, lx, ly, Rl, 'ml'); }
    if (show3) { txt(sv, '立體形狀', sx, 18, { size: 17, fill: SUB, weight: 700, k: 'ml:t2' }); mol3d(sv, M, sx, sy, R3, 'ml'); }
    const info = [['化學式', molFmt(M.nm) + (M.q ? molQ(M.q) : '')], ['價電子', M.tot + ' 個'], ['VSEPR', 'AX' + (M.T.length > 1 ? molFmt(M.T.length) : '') + (M.cl + M.odd ? 'E' + (M.cl + M.odd > 1 ? molFmt(M.cl + M.odd) : '') : '') + '（立體數 ' + M.sn + '）'], ['形狀', M.sh ? M.sh[0] : '—'], ['鍵角', M.ang && M.T.length > 1 ? (M.ang === 109.5 || MANG[M.nm] == null ? '' : '約 ') + (+M.ang.toFixed(1)) + '°' : '—'], ['混成', M.hyb || '—'], ['極性', M.q ? '—（離子）' : M.polar ? '極性分子' : '非極性分子']];
    if (p.note) info.push(['', p.note]);
    const ix = ph ? 30 : sx + R3 + 90, iy = ph ? sy + R3 + 70 : 34, lh = ph ? 32 : 38, cols = ph ? 2 : 1;
    info.forEach((r, i) => { const c = i % cols, rr = Math.floor(i / cols), x = ix + c * Math.min(300, (aw - 60) / 2), y = iy + rr * lh; if (r[0]) txt(sv, r[0], x, y, { anchor: 'start', size: 16, fill: SUB, k: 'mi:' + i + 'a' }); txt(sv, r[1], x + (r[0] ? 78 : 0), y, { anchor: 'start', size: r[0] === '形狀' ? 21 : 19, weight: r[0] === '形狀' || r[0] === '鍵角' ? 700 : 500, fill: r[0] === '形狀' ? '#2f6fd6' : r[0] === '鍵角' ? ACC : INK, k: 'mi:' + i }); });
    sv.dataset.minf = '16'; return sv; };

  /* ---------- sort：排序演算法動畫（泡沫、選擇、插入、合併、快速）。以前只能用 cells 畫幾列陣列，看不出「誰跟誰比、怎麼換」；
     → 長條真的移動（SMIL）：正在比較的橘色、已排好的綠色、快速排序的 pivot 紫色，下面字幕逐步換（比較 5 與 2 → 交換），最後顯示比較／交換次數與複雜度 ---------- */
  R.sort = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, A0 = arr(p.values || p.data || p.items || p.array || p.list).map(num).slice(0, 12), al = String(p.algo || p.algorithm || p.type || p.as || 'bubble').toLowerCase();
    if (!A0.length) return sv; const n = A0.length, ids = A0.map((_, i) => i), val = i => A0[i];
    const kind = /select|選擇/.test(al) ? 'sel' : /insert|插入/.test(al) ? 'ins' : /merge|合併/.test(al) ? 'mrg' : /quick|快速/.test(al) ? 'qk' : 'bub';
    const NAME = { bub: ['泡沫排序', 'O(n²)'], sel: ['選擇排序', 'O(n²)'], ins: ['插入排序', 'O(n²)'], mrg: ['合併排序', 'O(n log n)'], qk: ['快速排序', '平均 O(n log n)'] }[kind];
    const S = [], a = ids.slice(), done = new Set(); let nc = 0, ns = 0; const snap = (hl, cap, extra) => S.push({ a: a.slice(), hl: hl || [], done: new Set(done), cap, ...(extra || {}) });
    const sw = (i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; ns++; };
    snap([], '開始：' + A0.join(', '));
    if (kind === 'bub') { for (let e = n - 1; e > 0; e--) { let any = 0; for (let i = 0; i < e; i++) { nc++; const x = val(a[i]), y = val(a[i + 1]); if (x > y) { sw(i, i + 1); any = 1; snap([a[i], a[i + 1]], `比較 ${x} 與 ${y} → 交換`); } else snap([a[i], a[i + 1]], `比較 ${x} 與 ${y} → 不動`); } done.add(a[e]); if (!any) { a.forEach(x => done.add(x)); break; } } }
    else if (kind === 'sel') { for (let i = 0; i < n - 1; i++) { let m = i; for (let j = i + 1; j < n; j++) { nc++; if (val(a[j]) < val(a[m])) m = j; } const mv = val(a[m]); if (m !== i) { const x = val(a[i]); sw(i, m); snap([a[i], a[m]], `剩下最小的是 ${mv} → 和 ${x} 交換`); } else snap([a[i]], `剩下最小的是 ${mv} → 已在定位`); done.add(a[i]); } }
    else if (kind === 'ins') { for (let i = 1; i < n; i++) { let j = i; const key = val(a[i]); snap([a[i]], `拿出 ${key}，往左插`); while (j > 0) { nc++; if (val(a[j - 1]) > val(a[j])) { const y = val(a[j - 1]); sw(j - 1, j); snap([a[j - 1], a[j]], `${y} > ${key} → ${key} 往左`); j--; } else break; } } }
    else if (kind === 'mrg') { const rec = (l, r) => { if (r - l < 1) return; const m = (l + r) >> 1; rec(l, m); rec(m + 1, r); const L = a.slice(l, m + 1), Rr = a.slice(m + 1, r + 1), out = []; let i = 0, j = 0; while (i < L.length && j < Rr.length) { nc++; out.push(val(L[i]) <= val(Rr[j]) ? L[i++] : Rr[j++]); } while (i < L.length) out.push(L[i++]); while (j < Rr.length) out.push(Rr[j++]); out.forEach((x, k) => a[l + k] = x); snap(out, `合併 [${L.map(val).join(' ')}] 與 [${Rr.map(val).join(' ')}]`, { seg: [l, r] }); }; rec(0, n - 1); }
    else { const rec = (l, r) => { if (l > r) return; if (l === r) { done.add(a[l]); return; } const pv = a[r]; let i = l; for (let j = l; j < r; j++) { nc++; if (val(a[j]) < val(pv)) { if (i !== j) { sw(i, j); snap([a[i], a[j]], `${val(a[i])} < pivot ${val(pv)} → 換到左邊`, { pv }); } i++; } } if (i !== r) sw(i, r); done.add(pv); snap([pv], `pivot ${val(pv)} 放到定位`, { pv, seg: [l, r] }); rec(l, i - 1); rec(i + 1, r); }; rec(0, n - 1); }
    ids.forEach(x => done.add(x)); snap([], `完成：比較 ${nc} 次、交換 ${kind === 'mrg' ? '—' : ns + ' 次'}`);
    const steps = S.length > 60 ? S.filter((s, i) => i === 0 || i === S.length - 1 || i % Math.ceil(S.length / 60) === 0) : S;
    /* 版面 */ const Wd = Math.min(ph ? aw - 60 : 860, n * 96), bw = Wd / n, gap = Math.min(16, bw * .2), Hm = ph ? 200 : 250, vmax = Math.max(...A0.map(Math.abs), 1), base = 74 + Hm, X = k => k * bw + gap / 2;
    const dt = +(p.speed || .55), T = steps.length * dt + 1.6, kt = [], fT = t => (t / T).toFixed(4);
    txt(sv, NAME[0], 0, 18, { anchor: 'start', size: 21, weight: 700, k: 'so:name' }); txt(sv, NAME[1], Wd, 18, { anchor: 'end', size: 18, weight: 700, fill: '#8b4fc9', k: 'so:big' });
    el('path', { d: `M${-6},${base} H${Wd + 6}`, stroke: INK, 'stroke-width': 2, 'data-k': 'so:base' }, sv);
    /* 合併／快速排序的「目前這一段」底線 */ if (steps.some(s => s.seg)) { const sg = el('rect', { x: 0, y: base + 6, width: 0, height: 5, rx: 2.5, fill: '#8b4fc9', opacity: .7, 'data-k': 'so:seg' }, sv); const vx = [], vw = []; steps.forEach(s => { const g2 = s.seg || [0, -1]; vx.push(X(g2[0]).toFixed(1)); vw.push(Math.max(0, (g2[1] - g2[0] + 1) * bw - gap).toFixed(1)); }); vx.push(vx[vx.length - 1]); vw.push(vw[vw.length - 1]);
      const ktS = steps.map((s, k) => fT(k * dt)).concat(['1']); el('animate', { attributeName: 'x', values: vx.join(';'), keyTimes: ktS.join(';'), dur: T + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, sg); el('animate', { attributeName: 'width', values: vw.join(';'), keyTimes: ktS.join(';'), dur: T + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, sg); }
    ids.forEach(id => { const h = Math.max(6, Math.abs(val(id)) / vmax * Hm), g = el('g', { 'data-k': 'so:b' + id }, sv), r = el('rect', { x: X(0), y: base - h, width: bw - gap, height: h, rx: Math.min(6, bw * .12), fill: '#2f6fd6' }, g); txt(g, val(id), X(0) + (bw - gap) / 2, base - h - 10, { size: Math.min(20, bw * .38), weight: 700, fill: INK });
      /* 位置：每一步前半段移動、後半段停住 */ const pv = [], kv = []; let prev = steps[0].a.indexOf(id); steps.forEach((s, k) => { const now = s.a.indexOf(id); pv.push((X(prev) - X(0)).toFixed(1) + ',0', (X(now) - X(0)).toFixed(1) + ',0'); kv.push(fT(k * dt), fT(k * dt + dt * .55)); prev = now; }); pv.push(pv[pv.length - 1]); kv.push('1');
      el('animateTransform', { attributeName: 'transform', type: 'translate', values: pv.join(';'), keyTimes: kv.join(';'), dur: T + 's', repeatCount: 'indefinite', calcMode: 'spline', keySplines: kv.slice(1).map(() => '.4 0 .2 1').join(';') }, g);
      g.setAttribute('transform', `translate(${(X(steps[0].a.indexOf(id)) - X(0)).toFixed(1)},0)`);
      const cv = steps.map(s => s.pv === id ? '#8b4fc9' : s.hl.includes(id) ? ACC : s.done.has(id) ? '#2e9d55' : '#2f6fd6'); cv.push(cv[cv.length - 1]); el('animate', { attributeName: 'fill', values: cv.join(';'), keyTimes: steps.map((s, k) => fT(k * dt)).concat(['1']).join(';'), dur: T + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, r); });
    /* 字幕：每一步一行，輪流出現 */ const cy = base + 44; steps.forEach((s, k) => { const t = txt(sv, s.cap, Wd / 2, cy, { size: ph ? 18 : 20, weight: 600, fill: k === steps.length - 1 ? '#2e9d55' : INK }); if (k) t.setAttribute('display', 'none'); t.setAttribute('data-tick', '1'); const v = steps.map((_, i) => i === k ? 'inline' : 'none'); v.push(k === steps.length - 1 ? 'inline' : 'none'); el('animate', { attributeName: 'display', values: v.join(';'), keyTimes: steps.map((_, i) => fT(i * dt)).concat(['1']).join(';'), dur: T + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, t); });
    /* 圖例 */ const lg = [['#2f6fd6', '未排'], [ACC, '比較中'], ['#2e9d55', '已排好']].concat(kind === 'qk' ? [['#8b4fc9', 'pivot']] : []); let lx = 0; lg.forEach(([c, s2], i) => { el('rect', { x: lx, y: cy + 26, width: 14, height: 14, rx: 3, fill: c }, sv); txt(sv, s2, lx + 20, cy + 38, { anchor: 'start', size: 15, fill: SUB, k: 'so:lg' + i }); lx += 34 + s2.length * 16; });
    sv.setAttribute('data-fixed', `-10 0 ${Wd + 20} ${cy + 50}`); sv.dataset.minf = '16'; return sv; };

  /* ---------- fourier：傅立葉級數（方波、鋸齒波、三角波由正弦疊出來）。以前只能用 plot 畫幾條 sin 相加的靜態曲線，看不出「每一項是一個轉圈的向量」；
     → 左邊一串轉動的圓（第 k 項轉 k 倍快、半徑＝係數），尖端的高度用虛線拉到右邊，右邊的曲線一邊捲動一邊畫出部分和；灰色虛線是目標波形，
       看得到項數越多越接近、方波邊角的吉布斯（Gibbs）突起；下面列出係數長條與級數式子 ---------- */
  R.fourier = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, ty = String(p.wave || p.type || p.shape || p.as || 'square').toLowerCase(), N = Math.max(1, Math.min(25, Math.round(num(p.n || p.terms || p.N) || 4)));
    const kind = /saw|鋸/.test(ty) ? 'saw' : /tri|三角/.test(ty) ? 'tri' : 'sq', PI = Math.PI;
    let T = []; if (Array.isArray(p.terms)) T = p.terms.map(q => ({ k: num(q.k || q.n) || 1, a: num(q.a != null ? q.a : q.amp) || 0, ph: num(q.phase || q.ph) || 0 }));
    else for (let i = 0, k = 1; i < N; i++) { if (kind === 'sq') { T.push({ k, a: 4 / PI / k, ph: 0 }); k += 2; } else if (kind === 'tri') { T.push({ k, a: 8 / PI / PI / k / k * ((k - 1) / 2 % 2 ? -1 : 1), ph: 0 }); k += 2; } else { T.push({ k, a: 2 / PI / k * (k % 2 ? 1 : -1), ph: 0 }); k += 1; } }
    const S = t => T.reduce((s, q) => s + q.a * Math.sin(q.k * t + q.ph), 0), tgt = t => { const u = ((t % (2 * PI)) + 2 * PI) % (2 * PI); return kind === 'sq' ? (u < PI ? 1 : -1) : kind === 'tri' ? (u < PI / 2 ? u / (PI / 2) : u < 3 * PI / 2 ? 2 - u / (PI / 2) : u / (PI / 2) - 4) : (u < PI ? u / PI : u / PI - 2); };
    const Rt = ph ? 70 : 92, sc = Rt / 1.25, cx = Rt + 30, cy = Rt + 50, gx = cx + Rt + (ph ? 40 : 70), gw = Math.max(220, Math.min(ph ? aw - gx - 60 : 520, aw - gx - 50)), per = Math.min(gw * .62, 300), dur = +(p.dur || 4);
    txt(sv, { sq: '方波', tri: '三角波', saw: '鋸齒波' }[kind] + ` ≈ 前 ${T.length} 項`, 0, 18, { anchor: 'start', size: 20, weight: 700, k: 'fo:t' });
    /* 轉動的圓：巢狀 g，每層相對上一層多轉 (k_j − k_{j−1}) 圈 */ let par = el('g', { 'data-k': 'fo:epi', transform: `translate(${cx},${cy})` }, sv), prevK = 0, prevPh = 0;
    T.forEach((q, j) => { const r = Math.abs(q.a) * sc, a0 = (q.a < 0 ? 180 : 0) - (q.ph - prevPh) * 180 / PI; const g = el('g', {}, par), dk = q.k - prevK;
      /* sin 從 0 開始：轉角從 −90°（向上為正）起算；SVG 的 y 朝下，所以轉動方向取負 */ const st = (j ? 0 : -0) + a0, sgn = -1; el('animateTransform', { attributeName: 'transform', type: 'rotate', from: `${st}`, to: `${st + sgn * 360 * dk}`, dur: dur + 's', repeatCount: 'indefinite' }, g);
      el('circle', { cx: 0, cy: 0, r: r.toFixed(1), fill: 'none', stroke: PAL[j % PAL.length], 'stroke-width': j ? 1.2 : 1.6, opacity: .55 }, g); el('line', { x1: 0, y1: 0, x2: r.toFixed(1), y2: 0, stroke: PAL[j % PAL.length], 'stroke-width': 2.4 }, g);
      const nx = el('g', { transform: `translate(${r.toFixed(1)},0)` }, g); par = nx; prevK = q.k; prevPh = q.ph; if (q.a < 0) { /* 負係數：之後各層要把 180° 轉回來，角度才是絕對的 */ const fix = el('g', { transform: 'rotate(180)' }, nx); par = fix; } });
    el('circle', { cx: 0, cy: 0, r: 5, fill: ACC }, par);
    /* 尖端位置取樣（虛線連到曲線起點） */ const M = 240, xs = [], ys = [], kt = []; for (let i = 0; i <= M; i++) { const t = 2 * PI * i / M; let x = 0, y = 0; T.forEach(q => { x += q.a * Math.cos(q.k * t + q.ph - PI / 2 + PI / 2) * 0; }); const ang = T.map(q => q.k * t + q.ph);
      x = T.reduce((s, q, j) => s + q.a * Math.cos(ang[j]), 0); y = S(t); xs.push((cx + x * sc).toFixed(1)); ys.push((cy - y * sc).toFixed(1)); kt.push((i / M).toFixed(4)); }
    const ln = el('line', { x1: cx, y1: cy, x2: gx, y2: cy, stroke: '#9a9aa6', 'stroke-width': 1.3, 'stroke-dasharray': '4 4', 'data-k': 'fo:link' }, sv); [['x1', xs], ['y1', ys], ['y2', ys]].forEach(([at, v]) => el('animate', { attributeName: at, values: v.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, ln));
    /* 右邊：捲動的曲線（剪裁在圖框內） */ const cid = 'fc' + Math.random().toString(36).slice(2, 7), defs = sv.querySelector('defs') || el('defs', {}, sv), cp = el('clipPath', { id: cid }, defs); el('rect', { x: gx, y: cy - Rt - 20, width: gw, height: 2 * Rt + 40 }, cp);
    el('path', { d: `M${gx},${cy - Rt - 12} V${cy + Rt + 12}`, stroke: INK, 'stroke-width': 1.5, 'data-k': 'fo:ay' }, sv); el('path', { d: `M${gx},${cy} H${gx + gw + 8}`, stroke: INK, 'stroke-width': 1.5, 'marker-end': marker(sv, INK), 'data-k': 'fo:ax' }, sv); txt(sv, 't', gx + gw + 12, cy + 22, { size: 16, fill: SUB });
    [1, -1].forEach(v => { el('path', { d: `M${gx - 5},${cy - v * sc} H${gx + gw}`, stroke: '#e2e2e8', 'stroke-width': 1, 'stroke-dasharray': '3 4' }, sv); txt(sv, v > 0 ? '1' : '−1', gx - 9, cy - v * sc + 5, { anchor: 'end', size: 14, fill: SUB }); });
    const cg = el('g', { 'clip-path': `url(#${cid})` }, sv), mv = el('g', {}, cg), curve = f => { const pts = []; for (let x = -per; x <= gw + per; x += 2) { const t = -2 * PI * x / per; pts.push((gx + x).toFixed(1) + ',' + (cy - f(t) * sc).toFixed(1)); } return 'M' + pts.join(' L'); };
    el('path', { d: curve(tgt), fill: 'none', stroke: '#9a9aa6', 'stroke-width': 1.6, 'stroke-dasharray': '6 5', 'data-k': 'fo:tgt' }, mv); el('path', { d: curve(S), fill: 'none', stroke: ACC, 'stroke-width': 3, 'stroke-linejoin': 'round', 'data-k': 'fo:sum' }, mv);
    el('animateTransform', { attributeName: 'transform', type: 'translate', from: '0,0', to: `${per.toFixed(1)},0`, dur: dur + 's', repeatCount: 'indefinite' }, mv);
    const dot = el('circle', { cx: gx, cy, r: 5.5, fill: ACC }, sv); el('animate', { attributeName: 'cy', values: ys.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, dot);
    /* 係數長條＋級數式 */ const bh = ph ? 56 : 66, by = cy + Rt * 1.3 + bh + 34, bwid = Math.min(34, (ph ? aw - 80 : 520) / Math.max(T.length, 6)), amax = Math.max(...T.map(q => Math.abs(q.a)));
    txt(sv, '各項係數', 0, by - bh - 6, { anchor: 'start', size: 15, fill: SUB, weight: 700, k: 'fo:bt' }); el('path', { d: `M0,${by} H${T.length * bwid + 10}`, stroke: INK, 'stroke-width': 1.4 }, sv);
    T.forEach((q, j) => { const h = Math.abs(q.a) / amax * bh, x = 6 + j * bwid; el('rect', { x: x.toFixed(1), y: (by - h).toFixed(1), width: (bwid * .62).toFixed(1), height: h.toFixed(1), rx: 2, fill: PAL[j % PAL.length], 'data-k': 'fo:b' + j, 'data-grow': 'y' }, sv); if (T.length <= 12 || j % 2 === 0) txt(sv, q.k, x + bwid * .31, by + 17, { size: 13, fill: SUB }); });
    const fx = Math.min(T.length * bwid + 50, ph ? 0 : 9e9), fy = ph ? by + 50 : by - bh / 2;
    const FM = { sq: 'f(t) = 4/π · [ sin t + sin 3t / 3 + sin 5t / 5 + … ]', tri: 'f(t) = 8/π² · [ sin t − sin 3t / 9 + sin 5t / 25 − … ]', saw: 'f(t) = 2/π · [ sin t − sin 2t / 2 + sin 3t / 3 − … ]' }[kind];
    txt(sv, p.formula || FM, fx, fy, { anchor: 'start', size: ph ? 16 : 18, weight: 700, fill: INK, k: 'fo:fm' }); txt(sv, p.note || (kind === 'sq' && T.length >= 4 ? '項數越多越像方波，但跳躍處永遠多出約 9% 的突起（吉布斯現象）' : '第 k 項轉 k 倍快、半徑＝係數'), fx, fy + 28, { anchor: 'start', size: 15, fill: SUB, k: 'fo:nt' });
    sv.setAttribute('data-fixed', `-4 0 ${Math.max(gx + gw + 30, ph ? 0 : fx + 520)} ${ph ? fy + 40 : by + 26}`); sv.dataset.minf = '18'; return sv; };

  /* ---------- tangent：切線與導數（微積分）。以前 plot 只能畫一條靜止的切線，看不出「斜率隨位置變」、也看不出 f′ 圖是怎麼來的；
     → slide：切線沿曲線滑過去（斜率正綠、負紅），下面同步描出 f′(x) 的圖、上下用虛線對齊，旁邊斜率數字跟著變；
       secant：固定 x₀，割線的第二點 Q 往 P 靠（h → 0），割線斜率逼近切線斜率 ---------- */
  const tgCompile = (src, vs) => { let s = String(src || 'x^2').replace(/^\s*[a-zA-Z]\s*\(\s*x\s*\)\s*=/, '').replace(/^\s*y\s*=/, '').replace(/[−–]/g, '-').replace(/·|×/g, '*').replace(/π/g, 'PI').replace(/\^/g, '**').replace(/\bln\b/g, 'log').replace(/√\s*\(/g, 'sqrt(').replace(/\be\*\*/g, 'E**');
    s = s.replace(/(?<![a-zA-Z_\d.])(\d+(?:\.\d+)?)\s*(?=[a-zA-Z(])/g, '$1*').replace(/\)\s*(?=[\w(])/g, ')*').replace(/\b([xy])\s*(?=[a-zA-Z(]|\d)/g, '$1*');
    if (/[^0-9a-zA-Z_+\-*/(). ,]/.test(s) || !(window.SB && SB.exprOk ? SB.exprOk(s, new Set(vs || ['x'])) : false)) throw new Error('式子看不懂：' + src);   /* 12/20 稽核：只准算式，不准變成程式 */
    const names = ['sin', 'cos', 'tan', 'exp', 'log', 'sqrt', 'abs', 'atan', 'sinh', 'cosh', 'tanh', 'cbrt', 'log10', 'log2'];
    return new Function(...(vs || ['x']), 'const {' + names.join(',') + '}=Math,PI=Math.PI,E=Math.E;return (' + s + ');'); };
  R.tangent = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let f; try { f = tgCompile(p.f || p.fn || p.expr || p.src || 'x^2'); f(1); } catch (e) { txt(sv, String(e.message || e), 10, 30, { anchor: 'start', size: 18, fill: '#d1453b' }); return sv; }
    const lab = String(p.f || p.fn || p.expr || p.src || 'x^2').replace(/\*\*/g, '^').replace(/^\s*[a-zA-Z]\s*\(\s*x\s*\)\s*=\s*|^\s*y\s*=\s*/, '').replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/\*/g, '').replace(/\s*([+\-])\s*/g, ' $1 ').replace(/-/g, '−').trim(), x0 = num(p.from != null ? p.from : p.xmin != null ? p.xmin : -3), x1 = num(p.to != null ? p.to : p.xmax != null ? p.xmax : 3);
    const D = x => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4, sec = p.secant != null || p.h != null || /secant|割線|limit/.test(String(p.mode || p.as || '')), xp = num(p.x0 != null ? p.x0 : p.at != null ? p.at : p.x != null ? p.x : (x0 + x1) / 2 + (x1 - x0) * .12);
    const W = Math.min(ph ? aw - 40 : 640, 680), H1 = ph ? 190 : 220, H2 = sec ? 0 : ph ? 140 : 160, gap = 40, N = 200, xs = Array.from({ length: N + 1 }, (_, i) => x0 + (x1 - x0) * i / N);
    const fy = xs.map(f).filter(isFinite), dy = xs.map(D).filter(isFinite), rng = (a, pad) => { let lo = Math.min(...a), hi = Math.max(...a); if (hi - lo < 1e-6) { lo -= 1; hi += 1; } const m = (hi - lo) * pad; return [lo - m, hi + m]; };
    const [y0, y1] = p.ymin != null && p.ymax != null ? [num(p.ymin), num(p.ymax)] : rng(fy, .12), [d0, d1] = rng(dy.concat([0]), .15), X = x => (x - x0) / (x1 - x0) * W, Y = y => 40 + (y1 - y) / (y1 - y0) * H1, b2 = 40 + H1 + gap, Yd = y => b2 + (d1 - y) / (d1 - d0) * H2;
    const cl = (y, a, b) => Math.max(a - 30, Math.min(b + 30, y)), path = (fn, Yf, a, b) => { let d = '', pen = 0; xs.forEach(x => { const v = fn(x); if (!isFinite(v)) { pen = 0; return; } d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ',' + cl(Yf(v), a, b).toFixed(1); pen = 1; }); return d; };
    const axes = (top, h, Yf, lo, hi, nm, k) => { if (lo < 0 && hi > 0) el('path', { d: `M0,${Yf(0)} H${W + 6}`, stroke: INK, 'stroke-width': 1.4, 'marker-end': marker(sv, INK), 'data-k': k + 'x' }, sv); else el('path', { d: `M0,${top + h} H${W}`, stroke: '#c5c5cd', 'stroke-width': 1.2 }, sv); if (x0 < 0 && x1 > 0) el('path', { d: `M${X(0)},${top + h} V${top - 6}`, stroke: INK, 'stroke-width': 1.4, 'marker-end': marker(sv, INK), 'data-k': k + 'y' }, sv); txt(sv, nm, 4, top + 4, { anchor: 'start', size: 18, weight: 700, fill: k === 'tf' ? '#2f6fd6' : '#8b4fc9', k: k + 'n' }); };
    const cid = 'tc' + Math.random().toString(36).slice(2, 7), defs = sv.querySelector('defs') || el('defs', {}, sv), cp = el('clipPath', { id: cid }, defs); el('rect', { x: -10, y: 10, width: W + 20, height: H1 + 60 }, cp);
    axes(40, H1, Y, y0, y1, 'f(x) = ' + lab, 'tf'); const top = el('g', { 'clip-path': `url(#${cid})` }, sv); el('path', { d: path(f, Y, 40, 40 + H1), fill: 'none', stroke: '#2f6fd6', 'stroke-width': 3, 'data-k': 'tg:f' }, top);
    const M = 120, kt = Array.from({ length: M + 1 }, (_, i) => (i / M).toFixed(4)), dur = +(p.dur || (sec ? 5 : 6)), A = (node, at, vals, mode) => el('animate', { attributeName: at, values: vals.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: mode || 'linear' }, node);
    const L = (x1 - x0) * .22, seg = (x, m, yv) => [X(x - L), Y(yv - m * L), X(x + L), Y(yv + m * L)].map(v => v.toFixed(1));
    const rd = (m) => (Math.abs(m) < 5e-3 ? 0 : m).toFixed(Math.abs(m) >= 10 ? 1 : 2);
    if (!sec) { /* 滑動的切線＋下面的 f′ 圖 */ const sx = kt.map(t => x0 + (x1 - x0) * (.04 + .92 * t)), sl = el('line', { stroke: '#2e9d55', 'stroke-width': 2.6, 'data-k': 'tg:tan' }, top), sg = sx.map(x => seg(x, D(x), f(x)));
      ['x1', 'y1', 'x2', 'y2'].forEach((a2, i) => A(sl, a2, sg.map(s => s[i]))); A(sl, 'stroke', sx.map(x => D(x) > 1e-3 ? '#2e9d55' : D(x) < -1e-3 ? '#d1453b' : ACC), 'discrete');
      const pt = el('circle', { r: 6.5, fill: ACC, 'data-k': 'tg:p' }, sv); A(pt, 'cx', sx.map(x => X(x).toFixed(1))); A(pt, 'cy', sx.map(x => Y(f(x)).toFixed(1)));
      axes(b2, H2, Yd, d0, d1, 'f′(x)＝切線斜率', 'td'); const cid2 = cid + 'd', cp2 = el('clipPath', { id: cid2 }, defs), cr = el('rect', { x: -10, y: b2 - 20, width: 0, height: H2 + 40 }, cp2); A(cr, 'width', sx.map(x => (X(x) + 10).toFixed(1)));
      el('path', { d: path(D, Yd, b2, b2 + H2), fill: 'none', stroke: '#8b4fc9', 'stroke-width': 1.4, 'stroke-dasharray': '4 5', opacity: .45 }, sv); el('path', { d: path(D, Yd, b2, b2 + H2), fill: 'none', stroke: '#8b4fc9', 'stroke-width': 3, 'clip-path': `url(#${cid2})`, 'data-k': 'tg:d' }, sv);
      const dp = el('circle', { r: 6, fill: '#8b4fc9', 'data-k': 'tg:dp' }, sv); A(dp, 'cx', sx.map(x => X(x).toFixed(1))); A(dp, 'cy', sx.map(x => Yd(D(x)).toFixed(1)));
      const vl = el('line', { stroke: '#a8a8b2', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, sv); A(vl, 'x1', sx.map(x => X(x).toFixed(1))); A(vl, 'x2', sx.map(x => X(x).toFixed(1))); A(vl, 'y1', sx.map(x => Y(f(x)).toFixed(1))); A(vl, 'y2', sx.map(x => Yd(D(x)).toFixed(1)));
      /* 斜率讀數：30 個字輪流顯示 */ const RN = 30, ry = b2 + H2 + 34; for (let i = 0; i < RN; i++) { const x = x0 + (x1 - x0) * (.04 + .92 * i / (RN - 1)), m = D(x), t = txt(sv, `x = ${rd(x)}　斜率 = ${rd(m)}`, W / 2, ry, { size: 19, weight: 700, fill: m > 1e-3 ? '#2e9d55' : m < -1e-3 ? '#d1453b' : ACC }); t.setAttribute('data-tick', '1'); if (i) t.setAttribute('display', 'none'); const v = [], k2 = []; for (let j = 0; j < RN; j++) { v.push(j === i ? 'inline' : 'none'); k2.push((j / RN).toFixed(4)); } v.push(i === RN - 1 ? 'inline' : 'none'); k2.push('1'); el('animate', { attributeName: 'display', values: v.join(';'), keyTimes: k2.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, t); }
      /* 斜率 0 的地方（極值）在兩張圖上都標出來 */ for (let i = 1; i < xs.length; i++) { const a = D(xs[i - 1]), b = D(xs[i]); if (isFinite(a) && isFinite(b) && a * b < 0) { let lo = xs[i - 1], hi = xs[i]; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (D(lo) * D(m) <= 0) hi = m; else lo = m; } const xz = (lo + hi) / 2; el('line', { x1: X(xz - L * .5), y1: Y(f(xz)), x2: X(xz + L * .5), y2: Y(f(xz)), stroke: ACC, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, sv); el('circle', { cx: X(xz), cy: Yd(0), r: 5, fill: '#fff', stroke: ACC, 'stroke-width': 2.4, 'data-k': 'tg:z' + i }, sv); txt(sv, a > 0 ? '極大' : '極小', X(xz), Y(f(xz)) + (a > 0 ? -16 : 28), { size: 15, weight: 700, fill: ACC, k: 'tg:zt' + i }); } }
      txt(sv, p.note || '上面切線往上斜 → 下面 f′ 在 0 以上；切線水平 → f′ = 0', W / 2, ry + 30, { size: 15, fill: SUB, k: 'tg:nt' }); sv.setAttribute('data-fixed', `-10 0 ${W + 30} ${ry + 44}`); }
    else { /* 割線逼近切線：h 從 h₀ 縮到很小 */ const yP = f(xp), m0 = D(xp), h0 = num(p.h) || (x1 - x0) * .38, hs = kt.map(t => h0 * Math.pow(.012, Math.min(1, +t / .85)));
      const tl = el('line', { x1: X(xp - L * 1.4), y1: Y(yP - m0 * L * 1.4), x2: X(xp + L * 1.4), y2: Y(yP + m0 * L * 1.4), stroke: '#2e9d55', 'stroke-width': 2, 'stroke-dasharray': '7 5', 'data-k': 'tg:tan' }, top);
      const sl = el('line', { stroke: ACC, 'stroke-width': 2.8, 'data-k': 'tg:sec' }, top), ext = (x1 - x0) * .7, sg = hs.map(h => { const m = (f(xp + h) - yP) / h; return [X(xp - ext * .35), Y(yP - m * ext * .35), X(xp + ext * .65), Y(yP + m * ext * .65)].map(v => v.toFixed(1)); }); ['x1', 'y1', 'x2', 'y2'].forEach((a2, i) => A(sl, a2, sg.map(s => s[i])));
      const q = el('circle', { r: 6.5, fill: ACC, 'data-k': 'tg:q' }, sv); A(q, 'cx', hs.map(h => X(xp + h).toFixed(1))); A(q, 'cy', hs.map(h => Y(f(xp + h)).toFixed(1)));
      const hb = el('path', { stroke: SUB, 'stroke-width': 1.6, fill: 'none' }, sv); A(hb, 'd', hs.map(h => `M${X(xp).toFixed(1)},${(40 + H1 + 12)} H${X(xp + h).toFixed(1)}`)); txt(sv, 'h', X(xp) + 10, 40 + H1 + 32, { size: 16, weight: 700, fill: SUB, k: 'tg:h' });
      el('circle', { cx: X(xp), cy: Y(yP), r: 6.5, fill: '#2f6fd6', 'data-k': 'tg:p' }, sv); txt(sv, 'P', X(xp) - 14, Y(yP) - 12, { size: 18, weight: 700, fill: '#2f6fd6', k: 'tg:pt' });
      const RN = 24, ry = 40 + H1 + 70; for (let i = 0; i < RN; i++) { const h = h0 * Math.pow(.012, Math.min(1, i / (RN - 1) / .85)), m = (f(xp + h) - yP) / h, t = txt(sv, `h = ${h < .01 ? h.toFixed(3) : rd(h)}　割線斜率 = ${rd(m)}`, W / 2, ry, { size: 19, weight: 700, fill: ACC }); t.setAttribute('data-tick', '1'); if (i) t.setAttribute('display', 'none'); const v = [], k2 = []; for (let j = 0; j < RN; j++) { v.push(j === i ? 'inline' : 'none'); k2.push((j / RN).toFixed(4)); } v.push(i === RN - 1 ? 'inline' : 'none'); k2.push('1'); el('animate', { attributeName: 'display', values: v.join(';'), keyTimes: k2.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, t); }
      txt(sv, `h → 0：割線斜率 → 切線斜率 f′(${rd(xp)}) = ${rd(m0)}`, W / 2, ry + 32, { size: 18, weight: 700, fill: '#2e9d55', k: 'tg:lim' }); sv.setAttribute('data-fixed', `-10 0 ${W + 30} ${ry + 46}`); }
    sv.dataset.minf = '17'; return sv; };

  /* ---------- titration：酸鹼滴定曲線。以前用 plot 手寫 pH 式子，當量點、半當量點（pH＝pKa）位置常常錯、曲線形狀也不對；
     → 用電荷平衡逐點解 [H⁺]（強酸、弱酸、強鹼、弱鹼都同一套），自動標當量點、半當量點、緩衝區、指示劑變色範圍；
       右邊燒杯隨滴定體積變色（指示劑），曲線上的點同步往前走 ---------- */
  R.titration = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, Kw = 1e-14, an = String(p.analyte || p.acid || p.base || p.type || p.as || '').toLowerCase();
    const isBase = /base|鹼|nh3|naoh|koh|amine|胺/.test(an) && !/acid|酸/.test(an) || p.base != null && p.acid == null, Ca = num(p.Ca || p.C || p.conc) || .1, Va = num(p.Va || p.V || p.volume) || 25, Cb = num(p.Cb || p.Ct || p.titrantConc) || Ca;
    let K = p.pKa != null ? Math.pow(10, -num(p.pKa)) : p.Ka != null ? num(p.Ka) : p.pKb != null ? Math.pow(10, -num(p.pKb)) : p.Kb != null ? num(p.Kb) : null;
    if (K == null) K = /ch3cooh|acetic|醋|乙酸|弱/.test(an) ? 1.8e-5 : /nh3|ammonia|氨/.test(an) ? 1.8e-5 : /hf|氫氟/.test(an) ? 6.8e-4 : null;
    const weak = K != null, Veq = Ca * Va / Cb, Vmax = num(p.Vmax) || Veq * 2;
    /* 電荷平衡：f(h) 單調，對 log h 二分 */ const pH = V => { const C = Ca * Va / (Va + V), T = Cb * V / (Va + V); let lo = -14.5, hi = .5;
      const g = lh => { const h = Math.pow(10, lh), oh = Kw / h; if (!isBase) { const A = weak ? C * K / (K + h) : C; return h + T - oh - A; } const Ka2 = weak ? Kw / K : 0, BH = weak ? C * h / (h + Ka2) : C; return h + BH - oh - T; };
      for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (g(m) > 0) hi = m; else lo = m; } return -(lo + hi) / 2; };
    const W = ph ? Math.min(aw - 60, 520) : Math.min(560, aw - 260), H = ph ? 240 : 300, X = v => v / Vmax * W, Y = y => 20 + (14 - y) / 14 * H, N = 240, vs = Array.from({ length: N + 1 }, (_, i) => Vmax * i / N), ps = vs.map(pH);
    const nm = p.name || (isBase ? (weak ? '弱鹼' : '強鹼') + '被強酸滴定' : (weak ? '弱酸' : '強酸') + '被強鹼滴定'); txt(sv, nm, 0, 2, { anchor: 'start', size: 19, weight: 700, k: 'ti:t' });
    /* 指示劑變色範圍 */ const ind = String(p.indicator || (weak ? (isBase ? 'methyl orange' : 'phenolphthalein') : 'phenolphthalein')).toLowerCase(), IR = /methyl|甲基/.test(ind) ? [3.1, 4.4, '甲基橙', '#d1453b', '#d9a400'] : /bromo|溴/.test(ind) ? [6, 7.6, '溴瑞香草酚藍', '#d9a400', '#2f6fd6'] : [8.2, 10, '酚酞', null, '#d6409f'];
    if (p.indicator !== false) { el('rect', { x: 0, y: Y(IR[1]), width: W, height: Y(IR[0]) - Y(IR[1]), fill: soft(IR[4], .13), 'data-k': 'ti:ind' }, sv); txt(sv, IR[2] + ' 變色 ' + IR[0] + '–' + IR[1], W - 6, Y(IR[1]) - 6, { anchor: 'end', size: 14, fill: IR[4], weight: 700, k: 'ti:indt' }); }
    /* 緩衝區（弱酸／弱鹼） */ if (weak) { el('rect', { x: X(Veq * .1), y: 20, width: X(Veq * .8), height: H, fill: soft('#2e9d55', .08), 'data-k': 'ti:buf' }, sv); txt(sv, '緩衝區', X(Veq * .5), 40, { size: 14, fill: '#2e9d55', weight: 700, k: 'ti:buft' }); }
    /* 軸 */ el('path', { d: `M0,${20 + H} V10`, stroke: INK, 'stroke-width': 1.6, 'marker-end': marker(sv, INK), 'data-k': 'ti:ay' }, sv); el('path', { d: `M0,${20 + H} H${W + 10}`, stroke: INK, 'stroke-width': 1.6, 'marker-end': marker(sv, INK), 'data-k': 'ti:ax' }, sv);
    [0, 2, 4, 6, 7, 8, 10, 12, 14].forEach(v => { el('line', { x1: -5, y1: Y(v), x2: 0, y2: Y(v), stroke: INK, 'stroke-width': 1.2 }, sv); txt(sv, v, -9, Y(v) + 5, { anchor: 'end', size: 13, fill: v === 7 ? INK : SUB, weight: v === 7 ? 700 : null }); }); el('line', { x1: 0, y1: Y(7), x2: W, y2: Y(7), stroke: '#dcdce2', 'stroke-width': 1, 'stroke-dasharray': '3 5' }, sv);
    txt(sv, 'pH', 8, 16, { anchor: 'start', size: 15, weight: 700, fill: SUB }); txt(sv, `加入的${isBase ? '強酸' : '強鹼'}體積（mL）`, W, 20 + H + 40, { anchor: 'end', size: 14, fill: SUB, k: 'ti:xl' });
    const vt = Vmax <= 30 ? 5 : Vmax <= 60 ? 10 : Vmax <= 150 ? 25 : 50; for (let v = 0; v <= Vmax + 1e-9; v += vt) { el('line', { x1: X(v), y1: 20 + H, x2: X(v), y2: 25 + H, stroke: INK, 'stroke-width': 1.2 }, sv); txt(sv, +v.toFixed(1), X(v), 20 + H + 20, { size: 13, fill: SUB }); }
    const d = 'M' + vs.map((v, i) => X(v).toFixed(1) + ',' + Y(ps[i]).toFixed(1)).join(' L'); el('path', { d, fill: 'none', stroke: '#2f6fd6', 'stroke-width': 3.2, 'stroke-linejoin': 'round', 'data-k': 'ti:curve' }, sv);
    /* 當量點、半當量點 */ const pe = pH(Veq); el('path', { d: `M${X(Veq)},${20 + H} V${Y(pe)}`, stroke: ACC, 'stroke-width': 1.6, 'stroke-dasharray': '5 4' }, sv); el('circle', { cx: X(Veq), cy: Y(pe), r: 6.5, fill: ACC, 'data-k': 'ti:eq' }, sv);
    txt(sv, `當量點 ${+Veq.toFixed(2)} mL，pH ${pe.toFixed(2)}`, X(Veq) + (isBase ? -12 : 12), Y(pe) + (isBase ? -12 : 5), { anchor: isBase ? 'end' : 'start', size: 15, weight: 700, fill: ACC, k: 'ti:eqt' });
    if (weak) { const ph2 = pH(Veq / 2); el('circle', { cx: X(Veq / 2), cy: Y(ph2), r: 6, fill: '#fff', stroke: '#2e9d55', 'stroke-width': 2.6, 'data-k': 'ti:half' }, sv); el('path', { d: `M0,${Y(ph2)} H${X(Veq / 2)} V${20 + H}`, fill: 'none', stroke: '#2e9d55', 'stroke-width': 1.3, 'stroke-dasharray': '4 4' }, sv);
      txt(sv, `半當量點：pH = ${isBase ? 'pKa(BH⁺)' : 'pKa'} = ${ph2.toFixed(2)}`, X(Veq / 2) + 10, Y(ph2) + (isBase ? -12 : 22), { anchor: 'start', size: 15, weight: 700, fill: '#2e9d55', k: 'ti:halft' }); }
    /* 同步的點＋燒杯 */ const M = 120, kt = [], cx = [], cy = [], fc = [], lv = [], dur = +(p.dur || 7); for (let i = 0; i <= M; i++) { const v = Vmax * Math.min(1, i / M / .9), q = pH(v); kt.push((i / M).toFixed(4)); cx.push(X(v).toFixed(1)); cy.push(Y(q).toFixed(1)); const t = Math.max(0, Math.min(1, (q - IR[0]) / (IR[1] - IR[0]))); fc.push(IR[3] == null ? (t < .05 ? '#eef3fb' : mixC('#f6d3e8', '#d6409f', t)) : mixC(IR[3], IR[4], t)); lv.push(v / Vmax); }
    const A = (n, at, vals, mode) => el('animate', { attributeName: at, values: vals.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: mode || 'linear' }, n);
    const dot = el('circle', { r: 7, fill: '#8b4fc9', stroke: '#fff', 'stroke-width': 2, 'data-k': 'ti:dot' }, sv); A(dot, 'cx', cx); A(dot, 'cy', cy);
    if (!ph && p.beaker !== false) { const bx = W + 90, by = 60, bw = 96, bh = 120, lh0 = bh * .45; el('rect', { x: bx + bw / 2 - 7, y: by - 56, width: 14, height: 60, rx: 3, fill: '#f4f4f7', stroke: '#9a9aa6', 'stroke-width': 1.6, 'data-k': 'ti:bur' }, sv); txt(sv, isBase ? 'HCl' : 'NaOH', bx + bw / 2 + 14, by - 36, { anchor: 'start', size: 13, fill: SUB });
      const drop = el('circle', { cx: bx + bw / 2, cy: by + 8, r: 3.5, fill: '#9ab6e6' }, sv); el('animate', { attributeName: 'cy', values: `${by + 8};${by + bh - lh0}`, dur: '.6s', repeatCount: 'indefinite' }, drop);
      const liq = el('rect', { x: bx + 3, width: bw - 6, fill: fc[0], 'data-k': 'ti:liq' }, sv); A(liq, 'fill', fc); A(liq, 'y', lv.map(t => (by + bh - lh0 - t * bh * .3).toFixed(1))); A(liq, 'height', lv.map(t => (lh0 + t * bh * .3 - 3).toFixed(1)));
      el('path', { d: `M${bx},${by} V${by + bh - 8} q0,8 8,8 H${bx + bw - 8} q8,0 8,-8 V${by}`, fill: 'none', stroke: '#93a5c4', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': 'ti:bk' }, sv); txt(sv, `${isBase ? '鹼' : '酸'} ${Va} mL、${Ca} M`, bx + bw / 2, by + bh + 26, { size: 14, fill: SUB, k: 'ti:bkt' });
      txt(sv, weak ? (isBase ? 'Kb' : 'Ka') + ' = ' + K.toExponential(1).replace(/e([+-])(\d+)/, (m, sg, n) => '×10' + (sg === '-' ? '⁻' : '') + [...n].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')) : '完全解離', bx + bw / 2, by + bh + 50, { size: 14, fill: SUB, k: 'ti:k' }); }
    if (p.note) txt(sv, p.note, 0, 20 + H + 62, { anchor: 'start', size: 15, fill: SUB, k: 'ti:n' });
    sv.setAttribute('data-fixed', `-40 -18 ${(ph || p.beaker === false ? W + 30 : W + 230) + 40} ${H + (p.note ? 110 : 86)}`); sv.dataset.minf = '17'; return sv; };
  const mixC = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = h(a), B = h(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  /* ---------- motion：直線運動（等速、等加速度、分段）。以前 x–t、v–t、a–t 三張圖要用 plot 分開畫，對不齊、跟車子的動作也沒連起來；
     → 上面車子真的在軌道上跑（SMIL），下面三張圖共用時間軸、一條游標線同步掃過，v–t 圖下的面積塗色＝位移，斜率＝加速度 ---------- */
  R.motion = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let segs = arr(p.segments || p.phases || p.stages || p.items).map(s => ({ t: num(s.t != null ? s.t : s.dt != null ? s.dt : s.duration) || 1, a: num(s.a != null ? s.a : s.acc) || 0, label: s.label || s.name || '' }));
    if (!segs.length) segs = [{ t: num(p.t || p.time) || 4, a: num(p.a || p.acc), label: '' }];
    const v0 = num(p.v0 != null ? p.v0 : p.v), x0 = num(p.x0), Ttot = segs.reduce((s, q) => s + q.t, 0), st = t => { let x = x0, v = v0, tt = 0; for (const q of segs) { const d = Math.min(q.t, Math.max(0, t - tt)); x += v * d + q.a * d * d / 2; v += q.a * d; tt += q.t; if (t <= tt) return [x, v, q.a]; } return [x, v, segs[segs.length - 1].a]; };
    const N = 200, ts = Array.from({ length: N + 1 }, (_, i) => Ttot * i / N), S = ts.map(st), xs = S.map(s => s[0]), vs = S.map(s => s[1]), as = S.map(s => s[2]);
    const W = Math.min(ph ? aw - 150 : 620, 660), Hg = ph ? 92 : 104, gap = 28, top0 = 128, TX = t => t / Ttot * W, rg = (a, z) => { let lo = Math.min(...a, z ? 0 : Infinity), hi = Math.max(...a, z ? 0 : -Infinity); if (hi - lo < 1e-9) { lo -= 1; hi += 1; } const m = (hi - lo) * .12; return [lo - m, hi + m]; };
    /* 軌道與車 */ const [xmn, xmx] = rg(xs, true), TRK = x => (x - xmn) / (xmx - xmn) * W, ty = 52; el('path', { d: `M${-10},${ty + 16} H${W + 10}`, stroke: INK, 'stroke-width': 2, 'data-k': 'mo:trk' }, sv);
    const nice = r => { const e = Math.pow(10, Math.floor(Math.log10(r))), f = r / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }, stp = nice((xmx - xmn) / 7); for (let k = Math.ceil(xmn / stp) * stp; k <= xmx + 1e-9; k += stp) { el('line', { x1: TRK(k), y1: ty + 16, x2: TRK(k), y2: ty + 22, stroke: SUB, 'stroke-width': 1.2 }, sv); txt(sv, +k.toFixed(6), TRK(k), ty + 36, { size: 12, fill: SUB }); } txt(sv, 'x（m）', W + 14, ty + 36, { anchor: 'start', size: 12, fill: SUB });
    const M = 120, kt = Array.from({ length: M + 1 }, (_, i) => (i / M).toFixed(4)), tm = kt.map(k => Math.min(1, +k / .9) * Ttot), dur = +(p.dur || Math.max(4, Math.min(8, Ttot * 1.2))), A = (n, at, vals, mode) => el(at === 'transform' ? 'animateTransform' : 'animate', Object.assign({ attributeName: at, values: vals.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: mode || 'linear' }, at === 'transform' ? { type: 'translate' } : {}), n);
    const car = el('g', { 'data-k': 'mo:car' }, sv); el('rect', { x: -22, y: ty - 10, width: 44, height: 20, rx: 6, fill: ACC }, car); el('rect', { x: -12, y: ty - 20, width: 22, height: 12, rx: 4, fill: ACC }, car); [-12, 12].forEach(dx => el('circle', { cx: dx, cy: ty + 11, r: 5, fill: INK }, car));
    A(car, 'transform', tm.map(t => TRK(st(t)[0]).toFixed(1) + ',0')); car.setAttribute('transform', `translate(${TRK(xs[0]).toFixed(1)},0)`);
    /* 速度箭頭：長度＝v */ const vmaxA = Math.max(...vs.map(Math.abs), 1e-9), va = el('line', { y1: ty - 30, y2: ty - 30, stroke: '#2e9d55', 'stroke-width': 3, 'marker-end': marker(sv, '#2e9d55'), 'data-k': 'mo:va' }, sv); A(va, 'x1', tm.map(t => TRK(st(t)[0]).toFixed(1))); A(va, 'x2', tm.map(t => { const s = st(t); return (TRK(s[0]) + s[1] / vmaxA * 46 + (Math.abs(s[1]) < 1e-6 ? .1 : 0)).toFixed(1); }));
    /* 三張圖 */ const G = [['x', 'x（m）', xs, '#2f6fd6'], ['v', 'v（m/s）', vs, '#2e9d55'], ['a', 'a（m/s²）', as, '#8b4fc9']];
    G.forEach(([k, nm, ys, c], gi) => { const top = top0 + gi * (Hg + gap), [lo, hi] = rg(ys, true), Y = y => top + (hi - y) / (hi - lo) * Hg;
      el('path', { d: `M0,${top + Hg + 4} V${top - 4}`, stroke: INK, 'stroke-width': 1.4, 'data-k': 'mo:' + k + 'y' }, sv); el('path', { d: `M0,${Y(0)} H${W + 6}`, stroke: INK, 'stroke-width': 1.4, 'marker-end': marker(sv, INK), 'data-k': 'mo:' + k + 'x' }, sv);
      txt(sv, nm, 8, top - 6, { anchor: 'start', size: 14, weight: 700, fill: c, k: 'mo:' + k + 'n' }).setAttribute('data-tick', '1'); [Math.max(...ys), Math.min(...ys)].forEach((v, i) => { if (Math.abs(v) > 1e-9 && (!i || Math.abs(v - Math.max(...ys)) > 1e-9)) { txt(sv, +v.toFixed(2), -8, Y(v) + 4, { anchor: 'end', size: 11, fill: SUB }); el('line', { x1: -3, y1: Y(v), x2: W, y2: Y(v), stroke: '#e4e4ea', 'stroke-width': 1, 'stroke-dasharray': '2 4' }, sv); } });
      if (k === 'v') { /* 面積＝位移 */ let d = `M0,${Y(0)}`; ts.forEach((t, i) => d += ` L${TX(t).toFixed(1)},${Y(ys[i]).toFixed(1)}`); d += ` L${W},${Y(0)}Z`; el('path', { d, fill: soft(c, .18), stroke: 'none', 'data-k': 'mo:area' }, sv); const dx = xs[xs.length - 1] - xs[0]; txt(sv, `面積＝位移 ${+dx.toFixed(2)} m`, W - 4, top + Hg - 6, { anchor: 'end', size: 13, fill: c, weight: 700, k: 'mo:areat' }); }
      let d = ''; ts.forEach((t, i) => { const jump = k === 'a' && i && ys[i] !== ys[i - 1]; d += (i ? (jump ? ` L${TX(t).toFixed(1)},${Y(ys[i - 1]).toFixed(1)} L` : ' L') : 'M') + TX(t).toFixed(1) + ',' + Y(ys[i]).toFixed(1); }); el('path', { d, fill: 'none', stroke: c, 'stroke-width': 3, 'stroke-linejoin': 'round', 'data-k': 'mo:' + k }, sv);
      const dt = el('circle', { r: 5.5, fill: c, stroke: '#fff', 'stroke-width': 1.6 }, sv); A(dt, 'cx', tm.map(t => TX(t).toFixed(1))); A(dt, 'cy', tm.map(t => Y(st(t)[gi]).toFixed(1))); });
    const yE = top0 + 3 * (Hg + gap) - gap; txt(sv, 't（s）', W + 8, yE + 6, { anchor: 'start', size: 13, fill: SUB });
    let tt = 0; segs.forEach((q, i) => { tt += q.t; if (i < segs.length - 1) el('line', { x1: TX(tt), y1: top0 - 6, x2: TX(tt), y2: yE, stroke: '#cfcfd6', 'stroke-width': 1, 'stroke-dasharray': '3 4' }, sv); if (q.label) txt(sv, q.label, TX(tt - q.t / 2), top0 - 12, { size: 13, fill: SUB, weight: 700, k: 'mo:sl' + i }); });
    for (let t = 0; t <= Ttot + 1e-9; t += Ttot <= 6 ? 1 : Ttot <= 15 ? 2 : 5) txt(sv, +t.toFixed(1), TX(t), yE + 18, { size: 12, fill: SUB });
    const cur = el('line', { y1: top0 - 4, y2: yE, stroke: ACC, 'stroke-width': 1.4, opacity: .7 }, sv); A(cur, 'x1', tm.map(t => TX(t).toFixed(1))); A(cur, 'x2', tm.map(t => TX(t).toFixed(1)));
    txt(sv, p.note || (segs.length === 1 ? `v₀ = ${v0} m/s，a = ${segs[0].a} m/s²` : `v₀ = ${v0} m/s，共 ${segs.length} 段`) + '　（x–t 的斜率＝v，v–t 的斜率＝a）', 0, yE + 44, { anchor: 'start', size: 14, fill: SUB, k: 'mo:nt' });
    sv.setAttribute('data-fixed', `-70 0 ${W + 120} ${yE + 56}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- scatter：散佈圖＋迴歸線（統計、實驗數據、經濟）。以前沒有散佈圖，模型只能拿 plot 硬畫點、迴歸線斜率自己算（常算錯）；
     → 給點，引擎用最小平方法算 ŷ = a + bx、相關係數 r、R²，畫殘差線、標預測點；點一顆顆彈出、迴歸線從左畫到右 ---------- */
  R.scatter = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let P = arr(p.points || p.data || p.items || p.values).map(q => Array.isArray(q) ? { x: num(q[0]), y: num(q[1]), g: q[2] } : { x: num(q.x), y: num(q.y), g: q.g || q.group || q.label }).filter(q => isFinite(q.x) && isFinite(q.y));
    if (!P.length && Array.isArray(p.x) && Array.isArray(p.y)) P = p.x.map((x, i) => ({ x: num(x), y: num(p.y[i]) }));
    if (P.length < 2) return sv; const n = P.length, mx = P.reduce((s, q) => s + q.x, 0) / n, my = P.reduce((s, q) => s + q.y, 0) / n, sxx = P.reduce((s, q) => s + (q.x - mx) ** 2, 0), syy = P.reduce((s, q) => s + (q.y - my) ** 2, 0), sxy = P.reduce((s, q) => s + (q.x - mx) * (q.y - my), 0);
    const b = sxx ? sxy / sxx : 0, a = my - b * mx, r = sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0, f2 = v => +(+v).toPrecision(3);
    const W = ph ? Math.min(aw - 120, 460) : Math.min(560, aw - 320), H = ph ? 260 : 300, xsA = P.map(q => q.x).concat(p.predict != null ? [num(p.predict)] : []), ysA = P.map(q => q.y), rg = A2 => { let lo = Math.min(...A2), hi = Math.max(...A2); if (hi - lo < 1e-9) { lo -= 1; hi += 1; } const m = (hi - lo) * .1; return [lo - m, hi + m]; };
    let [x0, x1] = rg(xsA); if (x0 > 0 && x0 < (x1 - x0) * .5) x0 = 0; let [y0, y1] = rg(ysA.concat([a + b * x0, a + b * x1])); if (y0 > 0 && y0 < (y1 - y0) * .5) y0 = 0;
    const X = x => (x - x0) / (x1 - x0) * W, Y = y => (y1 - y) / (y1 - y0) * H, nice = r2 => { const e = Math.pow(10, Math.floor(Math.log10(r2))), f = r2 / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; };
    el('path', { d: `M0,${H} V-8`, stroke: INK, 'stroke-width': 1.5, 'marker-end': marker(sv, INK), 'data-k': 'sc:ay' }, sv); el('path', { d: `M0,${H} H${W + 8}`, stroke: INK, 'stroke-width': 1.5, 'marker-end': marker(sv, INK), 'data-k': 'sc:ax' }, sv);
    const sx = nice((x1 - x0) / 6), sy = nice((y1 - y0) / 5); for (let v = Math.ceil(x0 / sx) * sx; v <= x1; v += sx) { el('line', { x1: X(v), y1: H, x2: X(v), y2: 0, stroke: '#ececf0', 'stroke-width': 1 }, sv); txt(sv, +v.toFixed(6), X(v), H + 19, { size: 13, fill: SUB }); }
    for (let v = Math.ceil(y0 / sy) * sy; v <= y1; v += sy) { el('line', { x1: 0, y1: Y(v), x2: W, y2: Y(v), stroke: '#ececf0', 'stroke-width': 1 }, sv); txt(sv, +v.toFixed(6), -8, Y(v) + 4, { anchor: 'end', size: 13, fill: SUB }); }
    txt(sv, p.xlabel || p.xLabel || 'x', W, H + 42, { anchor: 'end', size: 15, weight: 700, fill: SUB, k: 'sc:xl' }); txt(sv, p.ylabel || p.yLabel || 'y', 8, -12, { anchor: 'start', size: 15, weight: 700, fill: SUB, k: 'sc:yl' });
    const showRes = p.residuals !== false && n <= 30, gs = [...new Set(P.map(q => q.g).filter(Boolean))];
    if (showRes) P.forEach((q, i) => { const ln = el('line', { x1: X(q.x), y1: Y(q.y), x2: X(q.x), y2: Y(a + b * q.x), stroke: '#d1453b', 'stroke-width': 1.4, 'stroke-dasharray': '3 3', opacity: .75, 'data-k': 'sc:r' + i }, sv); const t0 = 0.25 + n * .06 + 0.9; el('animate', { attributeName: 'opacity', values: '0;0;.75', keyTimes: `0;${(t0 / (t0 + .5)).toFixed(3)};1`, dur: (t0 + .5) + 's', fill: 'freeze' }, ln); });
    const ll = el('line', { x1: X(x0), y1: Y(a + b * x0), x2: X(x1), y2: Y(a + b * x1), stroke: ACC, 'stroke-width': 3, 'data-k': 'sc:line' }, sv), L = Math.hypot(X(x1) - X(x0), Y(a + b * x1) - Y(a + b * x0)); ll.setAttribute('stroke-dasharray', L.toFixed(1)); const t1 = 0.25 + n * .06; el('animate', { attributeName: 'stroke-dashoffset', values: `${L.toFixed(1)};${L.toFixed(1)};0`, keyTimes: `0;${(t1 / (t1 + .8)).toFixed(3)};1`, dur: (t1 + .8) + 's', fill: 'freeze' }, ll);
    P.forEach((q, i) => { const c = gs.length ? PAL[gs.indexOf(q.g) % PAL.length] : '#2f6fd6', d = el('circle', { cx: X(q.x).toFixed(1), cy: Y(q.y).toFixed(1), r: 6, fill: c, stroke: '#fff', 'stroke-width': 1.6, 'data-k': 'sc:p' + i }, sv), tb = 0.25 + i * .06, td = tb + .35; el('animate', { attributeName: 'r', values: '0;0;8;6', keyTimes: `0;${(tb / td).toFixed(3)};${((tb + .21) / td).toFixed(3)};1`, dur: td + 's', fill: 'freeze' }, d); });
    el('circle', { cx: X(mx), cy: Y(my), r: 6, fill: '#fff', stroke: '#8b4fc9', 'stroke-width': 2.4, 'data-k': 'sc:mean' }, sv); txt(sv, '(x̄, ȳ)', X(mx) + 10, Y(my) + 20, { anchor: 'start', size: 13, fill: '#8b4fc9', weight: 700, k: 'sc:mt' });
    if (p.predict != null) { const xp = num(p.predict), yp = a + b * xp; el('path', { d: `M${X(xp)},${H} V${Y(yp)} H0`, fill: 'none', stroke: '#2e9d55', 'stroke-width': 1.6, 'stroke-dasharray': '5 4', 'data-k': 'sc:pr' }, sv); el('rect', { x: X(xp) - 7, y: Y(yp) - 7, width: 14, height: 14, fill: '#2e9d55', transform: `rotate(45 ${X(xp)} ${Y(yp)})`, 'data-k': 'sc:pd' }, sv); txt(sv, `x = ${f2(xp)} → ŷ = ${f2(yp)}`, X(xp) + (X(xp) > W * .6 ? -14 : 12), Y(yp) + (X(xp) > W * .6 ? 26 : -12), { anchor: X(xp) > W * .6 ? 'end' : 'start', size: 15, weight: 700, fill: '#2e9d55', k: 'sc:prt' }); { const t = sv.lastChild; t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', '5'); t.setAttribute('paint-order', 'stroke'); } }
    /* 右邊（手機在下）：式子與相關 */ const ix = ph ? 0 : W + 50, iy = ph ? H + 74 : 20, strength = Math.abs(r) > .8 ? '強' : Math.abs(r) > .5 ? '中度' : '弱', dir = r > 0 ? '正' : '負';
    const rows = [[`ŷ = ${f2(a)} ${b < 0 ? '−' : '+'} ${f2(Math.abs(b))}x`, 21, INK, 700], [`斜率 b = ${f2(b)}：x 每加 1，y 平均${b < 0 ? '少' : '多'} ${f2(Math.abs(b))}`, 15, SUB, 500], [`r = ${r.toFixed(3)}（${Math.abs(r) > .3 ? strength + dir + '相關' : '幾乎無相關'}）`, 18, ACC, 700], [`R² = ${(r * r).toFixed(3)}：${Math.round(r * r * 100)}% 的變化由 x 解釋`, 15, SUB, 500], [`n = ${n}`, 14, SUB, 500]];
    if (showRes) rows.push(['紅色虛線＝殘差（實際 − 預測）', 14, '#d1453b', 500]); if (p.note) rows.push([p.note, 14, SUB, 500]);
    rows.forEach((rw, i) => txt(sv, rw[0], ix, iy + i * (ph ? 26 : 32), { anchor: 'start', size: rw[1], fill: rw[2], weight: rw[3], k: 'sc:i' + i }));
    if (gs.length) gs.forEach((g, i) => { const yy = iy + rows.length * (ph ? 26 : 32) + 10 + i * 24; el('circle', { cx: ix + 6, cy: yy - 5, r: 6, fill: PAL[i % PAL.length] }, sv); txt(sv, g, ix + 18, yy, { anchor: 'start', size: 14, fill: INK, k: 'sc:g' + i }); });
    sv.dataset.minf = '16'; return sv; };

  /* ---------- integral：定積分＝面積的累積（微積分基本定理）。以前 plot 只能塗一塊靜止的面積，看不出 A(x) 怎麼長出來、為什麼 A′(x) = f(x)；
     → 上面從 a 往右掃，曲線下的面積一路塗開（x 軸上方藍、下方紅＝負面積），下面同步描出 A(x) = ∫ₐˣ f(t) dt，最後標出 ∫ₐᵇ 的值 ---------- */
  R.integral = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let f; const src = p.f || p.fn || p.expr || p.src || 'x^2'; try { f = tgCompile(src); f(1); } catch (e) { txt(sv, String(e.message || e), 10, 30, { anchor: 'start', size: 18, fill: '#d1453b' }); return sv; }
    const a = num(p.a != null ? p.a : p.from != null ? p.from : 0), b = num(p.b != null ? p.b : p.to != null ? p.to : 2), x0 = num(p.xmin != null ? p.xmin : a - (b - a) * .15), x1 = num(p.xmax != null ? p.xmax : b + (b - a) * .15);
    const lab = String(src).replace(/^\s*[a-zA-Z]\s*\(\s*x\s*\)\s*=\s*|^\s*y\s*=\s*/, '').replace(/\*\*/g, '^').replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/\*/g, '').replace(/\s*([+\-])\s*/g, ' $1 ').replace(/-/g, '−').trim();
    const N = 240, xs = Array.from({ length: N + 1 }, (_, i) => x0 + (x1 - x0) * i / N), Fv = []; { let acc = 0, prev = null; const h = (b - a) / 600; const I = x => { let s = 0; const n = Math.max(1, Math.round(Math.abs(x - a) / h)), dx = (x - a) / n; for (let k = 0; k < n; k++) { const t = a + (k + .5) * dx; s += f(t) * dx; } return s; }; xs.forEach(x => Fv.push(I(x))); }
    const I = x => { const i = Math.round((x - x0) / (x1 - x0) * N); return Fv[Math.max(0, Math.min(N, i))]; }, Ib = (() => { let s = 0; const n = 2000, dx = (b - a) / n; for (let k = 0; k < n; k++) s += f(a + (k + .5) * dx) * dx; return s; })();
    const W = Math.min(ph ? aw - 60 : 620, 660), H1 = ph ? 180 : 210, H2 = ph ? 140 : 160, gp = 46, rg = A2 => { let lo = Math.min(...A2, 0), hi = Math.max(...A2, 0); if (hi - lo < 1e-9) { lo -= 1; hi += 1; } const m = (hi - lo) * .12; return [lo - m, hi + m]; };
    const [y0, y1] = rg(xs.map(f).filter(isFinite)), [F0, F1] = rg(Fv.filter(isFinite)), X = x => (x - x0) / (x1 - x0) * W, Y = y => 30 + (y1 - y) / (y1 - y0) * H1, t2 = 30 + H1 + gp, YF = y => t2 + (F1 - y) / (F1 - F0) * H2;
    const ax = (Yf, top, h, nm, c, k) => { el('path', { d: `M0,${Yf(0)} H${W + 6}`, stroke: INK, 'stroke-width': 1.4, 'marker-end': marker(sv, INK), 'data-k': k + 'x' }, sv); if (x0 < 0 && x1 > 0) el('path', { d: `M${X(0)},${top + h} V${top - 4}`, stroke: INK, 'stroke-width': 1.4, 'data-k': k + 'y' }, sv); txt(sv, nm, 4, top - 8, { anchor: 'start', size: 16, weight: 700, fill: c, k: k + 'n' }).setAttribute('data-tick', '1'); };
    ax(Y, 30, H1, 'f(x) = ' + lab, '#2f6fd6', 'ig:f'); ax(YF, t2, H2, `A(x) = ∫ f(t) dt（從 ${a} 起）`, '#8b4fc9', 'ig:A');
    /* 面積：上方藍、下方紅，用剪裁矩形從 a 往右長 */ const M = 120, kt = Array.from({ length: M + 1 }, (_, i) => (i / M).toFixed(4)), dur = +(p.dur || 6), xt = kt.map(k => a + (b - a) * Math.min(1, +k / .85)), A = (n, at, v) => el('animate', { attributeName: at, values: v.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, n);
    const defs = sv.querySelector('defs') || el('defs', {}, sv), cid = 'ic' + Math.random().toString(36).slice(2, 7), cp = el('clipPath', { id: cid }, defs), cr = el('rect', { x: Math.min(X(a), X(b)), y: 0, width: Math.abs(X(b) - X(a)), height: t2 + H2 + 20 }, cp); A(cr, 'width', xt.map(x => Math.abs(X(x) - X(a)).toFixed(1))); if (b < a) A(cr, 'x', xt.map(x => X(x).toFixed(1)));
    const g = el('g', { 'clip-path': `url(#${cid})` }, sv), seg = (pos) => { let d = `M${X(a)},${Y(0)}`; for (let i = 0; i <= 200; i++) { const x = a + (b - a) * i / 200, v = f(x); d += ` L${X(x).toFixed(1)},${Y(pos ? Math.max(0, v) : Math.min(0, v)).toFixed(1)}`; } return d + ` L${X(b)},${Y(0)}Z`; };
    el('path', { d: seg(1), fill: soft('#2f6fd6', .3), 'data-k': 'ig:pos' }, g); el('path', { d: seg(0), fill: soft('#d1453b', .3), 'data-k': 'ig:neg' }, g);
    let dF = ''; xs.forEach((x, i) => { if (isFinite(f(x))) dF += (dF ? ' L' : 'M') + X(x).toFixed(1) + ',' + Y(f(x)).toFixed(1); }); el('path', { d: dF, fill: 'none', stroke: '#2f6fd6', 'stroke-width': 3, 'data-k': 'ig:fc' }, sv);
    [a, b].forEach((v, i) => { el('line', { x1: X(v), y1: 30, x2: X(v), y2: t2 + H2, stroke: '#b5b5be', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }, sv); txt(sv, (i ? 'b = ' : 'a = ') + v, X(v), Y(0) + 20, { size: 14, weight: 700, fill: SUB, k: 'ig:ab' + i }); });
    /* A(x)：先畫淡的全貌，再用另一個剪裁同步描出 */ let dA = ''; xs.forEach((x, i) => { dA += (i ? ' L' : 'M') + X(x).toFixed(1) + ',' + YF(Fv[i]).toFixed(1); }); el('path', { d: dA, fill: 'none', stroke: '#8b4fc9', 'stroke-width': 1.3, 'stroke-dasharray': '4 5', opacity: .45 }, sv);
    const cid2 = cid + 'b', cp2 = el('clipPath', { id: cid2 }, defs), cr2 = el('rect', { x: Math.min(X(a), X(b)), y: t2 - 20, width: 0, height: H2 + 40 }, cp2); A(cr2, 'width', xt.map(x => Math.abs(X(x) - X(a)).toFixed(1))); if (b < a) A(cr2, 'x', xt.map(x => X(x).toFixed(1)));
    el('path', { d: dA, fill: 'none', stroke: '#8b4fc9', 'stroke-width': 3, 'clip-path': `url(#${cid2})`, 'data-k': 'ig:Ac' }, sv);
    const d1 = el('circle', { r: 6, fill: '#2f6fd6', stroke: '#fff', 'stroke-width': 1.6 }, sv); A(d1, 'cx', xt.map(x => X(x).toFixed(1))); A(d1, 'cy', xt.map(x => Y(f(x)).toFixed(1)));
    const d2 = el('circle', { r: 6, fill: '#8b4fc9', stroke: '#fff', 'stroke-width': 1.6 }, sv); A(d2, 'cx', xt.map(x => X(x).toFixed(1))); A(d2, 'cy', xt.map(x => YF(I(x)).toFixed(1)));
    const vl = el('line', { stroke: ACC, 'stroke-width': 1.4, opacity: .7 }, sv); A(vl, 'x1', xt.map(x => X(x).toFixed(1))); A(vl, 'x2', xt.map(x => X(x).toFixed(1))); A(vl, 'y1', xt.map(x => Y(f(x)).toFixed(1))); A(vl, 'y2', xt.map(x => YF(I(x)).toFixed(1)));
    el('circle', { cx: X(b), cy: YF(Ib), r: 6, fill: '#fff', stroke: ACC, 'stroke-width': 2.4, 'data-k': 'ig:end' }, sv);
    const fmt = v => +(+v).toFixed(Math.abs(v) >= 100 ? 1 : 3); const ry = t2 + H2 + 34; txt(sv, `∫ ${a}→${b} f(x) dx = ${fmt(Ib)}`, W / 2, ry, { size: 20, weight: 700, fill: ACC, k: 'ig:val' });
    txt(sv, p.note || 'A(x) 的斜率就是 f(x)：f 越高，A 長得越快；f 在 x 軸下方，A 往下掉', W / 2, ry + 28, { size: 15, fill: SUB, k: 'ig:nt' });
    sv.setAttribute('data-fixed', `-10 0 ${W + 30} ${ry + 42}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- sankey：流量圖（能量轉換、預算流向、物質流、人口流動）。以前只能用 graph 畫箭頭，看不出「多少」流到哪裡、損失多少；
     → 給 links（from→to＋數量），引擎自動分欄、節點高度＝流量、帶子寬度＝數量（貝茲曲線帶），帶子依序從左流到右，標數量與百分比 ---------- */
  R.sankey = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, Ls = arr(p.links || p.flows || p.edges || p.items).map(l => Array.isArray(l) ? { s: String(l[0]), t: String(l[1]), v: num(l[2]) } : { s: String(l.from || l.source || l.s), t: String(l.to || l.target || l.t), v: num(l.value != null ? l.value : l.v != null ? l.v : l.amount) }).filter(l => l.v > 0 && l.s !== l.t);
    if (!Ls.length) return sv; const names = []; Ls.forEach(l => [l.s, l.t].forEach(n => { if (!names.includes(n)) names.push(n); }));
    const col = {}; names.forEach(n => col[n] = 0); for (let it = 0; it < names.length; it++) Ls.forEach(l => { if (col[l.t] < col[l.s] + 1) col[l.t] = col[l.s] + 1; });
    const nc = Math.max(...Object.values(col)) + 1;
    const inV = n => Ls.filter(l => l.t === n).reduce((s, l) => s + l.v, 0), outV = n => Ls.filter(l => l.s === n).reduce((s, l) => s + l.v, 0), val = n => Math.max(inV(n), outV(n)), unit = p.unit || '';
    const W = ph ? aw - 60 : Math.min(aw - 80, 900), H = ph ? 360 : 380, nw = 18, gapN = 22, cols = Array.from({ length: nc }, (_, c) => names.filter(n => col[n] === c)), maxSum = Math.max(...cols.map(c => c.reduce((s, n) => s + val(n), 0))), maxCnt = Math.max(...cols.map(c => c.length)), k = (H - gapN * (maxCnt - 1)) / maxSum, X = c => nc === 1 ? 0 : c / (nc - 1) * (W - nw - (ph ? 70 : 100));
    const tot0 = cols[0].reduce((s, n) => s + val(n), 0), N = {}; cols.forEach((c, ci) => { const tot = c.reduce((s, n) => s + val(n), 0) * k + gapN * (c.length - 1); let y = (H - tot) / 2; c.forEach(n => { N[n] = { x: X(ci), y, h: Math.max(2, val(n) * k), so: 0, ti: 0, c: col[n] }; y += N[n].h + gapN; }); });
    const colr = {}; names.forEach((n, i) => colr[n] = /損失|loss|waste|熱|heat|廢/.test(n) ? '#9a9aa6' : PAL[i % PAL.length]);
    /* 帶子：依來源由上而下、目標由上而下排，避免交叉 */ const Lsorted = Ls.slice().sort((a, b) => N[a.s].c - N[b.s].c || N[a.s].y - N[b.s].y || N[a.t].y - N[b.t].y), dly = .35;
    Lsorted.forEach((l, i) => { const A = N[l.s], B = N[l.t], w = l.v * k, y0 = A.y + A.so + w / 2, y1 = B.y + B.ti + w / 2; A.so += w; B.ti += w; const xa = A.x + nw, xb = B.x, mx = (xa + xb) / 2;
      const d = `M${xa.toFixed(1)},${(y0 - w / 2).toFixed(1)} C${mx.toFixed(1)},${(y0 - w / 2).toFixed(1)} ${mx.toFixed(1)},${(y1 - w / 2).toFixed(1)} ${xb.toFixed(1)},${(y1 - w / 2).toFixed(1)} L${xb.toFixed(1)},${(y1 + w / 2).toFixed(1)} C${mx.toFixed(1)},${(y1 + w / 2).toFixed(1)} ${mx.toFixed(1)},${(y0 + w / 2).toFixed(1)} ${xa.toFixed(1)},${(y0 + w / 2).toFixed(1)}Z`;
      const band = el('path', { d, fill: colr[l.s], opacity: .38, 'data-k': 'sk:l' + l.s + '>' + l.t }, sv);
      /* 由左往右流進來：剪裁矩形寬度從 0 長到滿 */ const cid = 'sk' + i + Math.random().toString(36).slice(2, 6), defs = sv.querySelector('defs') || el('defs', {}, sv), cp = el('clipPath', { id: cid }, defs), cr = el('rect', { x: xa - 1, y: -20, width: xb - xa + 2, height: H + 40 }, cp), t0 = .2 + N[l.s].c * dly + i * .04, td = t0 + .7;
      el('animate', { attributeName: 'width', values: `0;0;${(xb - xa + 2).toFixed(1)}`, keyTimes: `0;${(t0 / td).toFixed(3)};1`, dur: td + 's', fill: 'freeze' }, cr); band.setAttribute('clip-path', `url(#${cid})`);
      if (w >= 15) { const lx = mx, ly = (y0 + y1) / 2, pct = tot0 ? Math.round(l.v / tot0 * 100) : 0; const t = txt(sv, `${+l.v.toFixed(2)}${unit}${p.percent !== false && nc > 1 ? '（' + pct + '%）' : ''}`, lx, ly + 5, { size: 14, weight: 700, fill: INK, k: 'sk:v' + i }); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', '4'); t.setAttribute('paint-order', 'stroke'); } });
    names.forEach(n => { const q = N[n]; el('rect', { x: q.x, y: q.y, width: nw, height: q.h, rx: 3, fill: colr[n], 'data-k': 'sk:n' + n, 'data-grow': 'y' }, sv); const first = q.c === 0, tx = q.x + nw + 8, an = 'start';
      const t = txt(sv, n, first ? q.x - 8 : tx, q.y + q.h / 2 - (q.h > 34 ? 4 : -5), { anchor: first ? 'end' : an, size: 16, weight: 700, fill: INK, k: 'sk:t' + n }); t.setAttribute('stroke', '#fff'); t.setAttribute('stroke-width', '4'); t.setAttribute('paint-order', 'stroke');
      if (q.h > 34) { const t2 = txt(sv, `${+val(n).toFixed(2)}${unit}`, first ? q.x - 8 : tx, q.y + q.h / 2 + 16, { anchor: first ? 'end' : an, size: 13, fill: SUB, k: 'sk:tv' + n }); t2.setAttribute('stroke', '#fff'); t2.setAttribute('stroke-width', '4'); t2.setAttribute('paint-order', 'stroke'); } });
    if (p.note) txt(sv, p.note, W / 2, H + 34, { size: 15, fill: SUB, k: 'sk:nt' });
    sv.dataset.minf = '16'; return sv; };

  /* ---------- conic：圓錐曲線（橢圓、拋物線、雙曲線）。以前用 plot 畫曲線，焦點、準線、漸近線要自己算、常畫錯，也看不出「定義」；
     → 給 a、b（或 p），引擎算 c、焦點、離心率、準線／漸近線；一個點沿曲線跑，兩條到焦點（或焦點與準線）的線段跟著動，
       旁邊寫定義：橢圓 PF₁ + PF₂ = 2a、雙曲線 |PF₁ − PF₂| = 2a、拋物線 PF = 到準線距離 ---------- */
  R.conic = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, ty = String(p.type || p.shape || p.as || 'ellipse').toLowerCase(), kind = /para|拋/.test(ty) ? 'par' : /hyp|雙/.test(ty) ? 'hyp' : /circ|圓$/.test(ty) && !/ell|橢/.test(ty) ? 'cir' : 'ell';
    let a = num(p.a) || (kind === 'par' ? 0 : 5), b = num(p.b) || (kind === 'hyp' ? 3 : kind === 'cir' ? a : 3), P = num(p.p) || num(p.focal) || 1; if (kind === 'cir') b = a; if (kind === 'ell' && b > a) { const t = a; a = b; b = t; }
    const c = kind === 'ell' ? Math.sqrt(Math.max(0, a * a - b * b)) : kind === 'hyp' ? Math.sqrt(a * a + b * b) : kind === 'cir' ? 0 : P, e = kind === 'par' ? 1 : c / a, f2 = v => +(+v).toFixed(2);
    const ext = kind === 'par' ? Math.max(4 * P, 6) : kind === 'hyp' ? Math.max(a + c, 2 * a) * 1.35 : a * 1.25, eyY = kind === 'par' ? ext : kind === 'hyp' ? ext * .75 : b * 1.25;
    const Wd = ph ? Math.min(aw - 40, 480) : 520, sc = kind === 'par' ? Math.min(Wd / (ext * 1.3), 340 / (2 * eyY)) : Math.min(Wd / (2 * ext), 330 / (2 * eyY)), ox = kind === 'par' ? Wd * .28 : Wd / 2, oy = eyY * sc + 20, X = x => ox + x * sc, Y = y => oy - y * sc;
    /* 座標軸 */ const xl = kind === 'par' ? -ext * .3 : -ext, xr = kind === 'par' ? ext : ext; el('path', { d: `M${X(xl)},${oy} H${X(xr) + 8}`, stroke: '#b5b5be', 'stroke-width': 1.3, 'marker-end': marker(sv, '#b5b5be'), 'data-k': 'cn:ax' }, sv); el('path', { d: `M${ox},${Y(-eyY)} V${Y(eyY) - 8}`, stroke: '#b5b5be', 'stroke-width': 1.3, 'marker-end': marker(sv, '#b5b5be'), 'data-k': 'cn:ay' }, sv);
    const pts = [], M = 240; let pf;
    if (kind === 'ell' || kind === 'cir') { for (let i = 0; i <= M; i++) { const t = 2 * Math.PI * i / M; pts.push([a * Math.cos(t), b * Math.sin(t)]); } pf = t => [a * Math.cos(t), b * Math.sin(t)]; }
    else if (kind === 'par') { const ym = Math.sqrt(4 * P * ext); for (let i = 0; i <= M; i++) { const y = -ym + 2 * ym * i / M; pts.push([y * y / (4 * P), y]); } pf = t => { const y = ym * .85 * Math.sin(t); return [y * y / (4 * P), y]; }; }
    else { const um = Math.acosh(Math.min(ext / a, 60)); [1, -1].forEach(sg => { const br = []; for (let i = 0; i <= M / 2; i++) { const u = -um + 2 * um * i / (M / 2); br.push([sg * a * Math.cosh(u), b * Math.sinh(u)]); } pts.push(br); }); pf = t => { const u = um * .8 * Math.sin(t); return [a * Math.cosh(u), b * Math.sinh(u)]; }; }
    const pathOf = L => 'M' + L.map(q => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' L'); if (kind === 'hyp') pts.forEach((br, i) => el('path', { d: pathOf(br), fill: 'none', stroke: '#2f6fd6', 'stroke-width': 3.2, 'data-k': 'cn:c' + i }, sv)); else el('path', { d: pathOf(pts), fill: 'none', stroke: '#2f6fd6', 'stroke-width': 3.2, 'data-k': 'cn:c' }, sv);
    /* 漸近線、準線、焦點 */ if (kind === 'hyp') [1, -1].forEach(s => el('line', { x1: X(-ext), y1: Y(-s * b / a * ext), x2: X(ext), y2: Y(s * b / a * ext), stroke: '#8b4fc9', 'stroke-width': 1.4, 'stroke-dasharray': '6 5', 'data-k': 'cn:as' + s }, sv));
    if (kind === 'hyp') { el('rect', { x: X(-a), y: Y(b), width: 2 * a * sc, height: 2 * b * sc, fill: 'none', stroke: '#c9c9d2', 'stroke-width': 1, 'stroke-dasharray': '3 4' }, sv); txt(sv, `y = ±${f2(b / a)}x`, X(ext * .62), Y(b / a * ext * .62) - 12, { anchor: 'start', size: 14, fill: '#8b4fc9', weight: 700, k: 'cn:ast' }); }
    if (kind === 'par') { el('line', { x1: X(-P), y1: Y(-eyY), x2: X(-P), y2: Y(eyY), stroke: '#8b4fc9', 'stroke-width': 2, 'stroke-dasharray': '7 5', 'data-k': 'cn:dir' }, sv); txt(sv, `準線 x = −${f2(P)}`, X(-P) - 8, Y(eyY) + 14, { anchor: 'end', size: 14, weight: 700, fill: '#8b4fc9', k: 'cn:dirt' }); }
    const F = kind === 'par' ? [[P, 0]] : kind === 'cir' ? [[0, 0]] : [[-c, 0], [c, 0]]; F.forEach((q, i) => { el('circle', { cx: X(q[0]), cy: Y(q[1]), r: 6, fill: ACC, 'data-k': 'cn:f' + i }, sv); txt(sv, kind === 'cir' ? 'O' : F.length > 1 ? 'F' + '₁₂'[i] : 'F', X(q[0]), Y(q[1]) + 24, { size: 16, weight: 700, fill: ACC, k: 'cn:ft' + i }); });
    if (kind === 'ell') [[a, 0, 'a'], [0, b, 'b']].forEach(([x, y, s2], i) => { el('line', { x1: ox, y1: oy, x2: X(x), y2: Y(y), stroke: SUB, 'stroke-width': 1.4, 'stroke-dasharray': '3 3' }, sv); txt(sv, s2, X(x / 2) + (i ? -10 : 0), Y(y / 2) - (i ? 0 : 8), { size: 15, fill: SUB, weight: 700, anchor: i ? 'end' : 'middle', k: 'cn:ab' + i }); });
    /* 動點與定義線段 */ const K = 120, kt = Array.from({ length: K + 1 }, (_, i) => (i / K).toFixed(4)), dur = +(p.dur || 7), tP = kt.map(k => 2 * Math.PI * +k + Math.PI / 3)   /* 從離開軸的位置出發，兩條線段一開始就看得出長短 */, PP = tP.map(pf), A = (n, at, v) => el('animate', { attributeName: at, values: v.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, n);
    const lines = kind === 'par' ? [[F[0], '#2e9d55'], ['dir', '#8b4fc9']] : kind === 'cir' ? [[F[0], '#2e9d55']] : [[F[0], '#2e9d55'], [F[1], '#d1453b']];
    lines.forEach(([q, c2], i) => { const ln = el('line', { stroke: c2, 'stroke-width': 2.6 }, sv); A(ln, 'x1', PP.map(s => X(s[0]).toFixed(1))); A(ln, 'y1', PP.map(s => Y(s[1]).toFixed(1))); A(ln, 'x2', PP.map(s => (q === 'dir' ? X(-P) : X(q[0])).toFixed(1))); A(ln, 'y2', PP.map(s => (q === 'dir' ? Y(s[1]) : Y(q[1])).toFixed(1))); });
    const dot = el('circle', { r: 7, fill: INK, stroke: '#fff', 'stroke-width': 2, 'data-k': 'cn:P' }, sv); A(dot, 'cx', PP.map(s => X(s[0]).toFixed(1))); A(dot, 'cy', PP.map(s => Y(s[1]).toFixed(1)));
    /* 右邊（手機在下）說明 */ const ix = ph ? 0 : Wd + 40, iy = ph ? oy + eyY * sc + 46 : 30, NM = { ell: '橢圓', hyp: '雙曲線', par: '拋物線', cir: '圓' }[kind];
    const EQ = { ell: `x²/${f2(a * a)} + y²/${f2(b * b)} = 1`, cir: `x² + y² = ${f2(a * a)}`, hyp: `x²/${f2(a * a)} − y²/${f2(b * b)} = 1`, par: `y² = ${f2(4 * P)}x` }[kind], DEF = { ell: `PF₁ + PF₂ = 2a = ${f2(2 * a)}（永遠不變）`, cir: `P 到圓心 O 的距離 = r = ${f2(a)}`, hyp: `|PF₁ − PF₂| = 2a = ${f2(2 * a)}（永遠不變）`, par: 'P 到焦點 F 的距離 = P 到準線的距離' }[kind];
    const rows = [[NM, 22, INK, 700], [EQ, 19, '#2f6fd6', 700], [DEF, 16, ACC, 700]].concat(kind === 'par' ? [[`焦點 F(${f2(P)}, 0)，p = ${f2(P)}`, 15, SUB, 500], ['離心率 e = 1', 15, SUB, 500]] : kind === 'cir' ? [['離心率 e = 0', 15, SUB, 500]] : [[`a = ${f2(a)}，b = ${f2(b)}，c = ${f2(c)}`, 15, SUB, 500], [kind === 'ell' ? 'c² = a² − b²' : 'c² = a² + b²', 15, SUB, 500], [`離心率 e = c/a = ${f2(e)}${kind === 'ell' ? '（越接近 0 越圓）' : ''}`, 15, SUB, 500]]);
    if (p.note) rows.push([p.note, 15, SUB, 500]); rows.forEach((r, i) => txt(sv, r[0], ix, iy + i * (ph ? 27 : 32), { anchor: 'start', size: r[1], fill: r[2], weight: r[3], k: 'cn:i' + i }));
    sv.setAttribute('data-fixed', `-10 0 ${ph ? Wd + 20 : Wd + 400} ${ph ? iy + rows.length * 27 + 10 : Math.max(2 * oy, iy + rows.length * 32)}`); sv.dataset.minf = '16'; return sv; };

  /* ---------- decay：半衰期／指數衰減（放射性、藥物代謝、RC 放電、折舊）。以前只能畫一條 e^(−t) 曲線，看不出「每個原子隨機衰變、整體卻很規律」；
     → 左邊 100 顆粒子各自在隨機時間衰變（變灰），右邊 N(t) 曲線同步畫出來，每過一個半衰期標 N₀/2、N₀/4、N₀/8 ---------- */
  R.decay = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, grow = false   /* 倍增的粒子圖意義不對（分裂會變多顆），先只做衰減 */, Th = num(p.halfLife || p.half_life || p.T || p.t_half || p.doubling) || 1, N0 = Math.round(num(p.N0 || p.n0 || p.amount) || 100), unit = p.unit || '', tu = p.timeUnit || p.tunit || '';
    const nH = Math.max(2, Math.min(6, Math.round(num(p.periods) || 4))), Tm = Th * nH, lam = Math.LN2 / Th, M = 100, dur = +(p.dur || 7), kt = [];
    /* 粒子：固定種子，衰變時間 = −ln(u)/λ（指數分布） */ let sd = 12345; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, tD = Array.from({ length: M }, () => -Math.log(1 - rnd()) / lam).sort((a, b) => a - b);
    const order = Array.from({ length: M }, (_, i) => i); for (let i = M - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const cs = ph ? 20 : 24, gx = 10, gy = 40, c1 = grow ? '#2e9d55' : '#e0662b', c0 = '#cfcfd6', tf = t => Math.min(1, t / Tm * .88);   /* 動畫時間比例（最後 12% 停住） */
    txt(sv, grow ? '細胞（每個隨機分裂）' : '原子核（每個隨機衰變）', gx, 20, { anchor: 'start', size: 15, weight: 700, fill: SUB, k: 'dc:gt' });
    for (let i = 0; i < M; i++) { const r = Math.floor(i / 10), c = i % 10, td = tD[order[i]], f = tf(td); const d = el('circle', { cx: gx + c * cs + cs / 2, cy: gy + r * cs + cs / 2, r: cs * .34, fill: grow ? c0 : c1 }, sv);
      if (td < Tm) el('animate', { attributeName: 'fill', values: grow ? `${c0};${c0};${c1};${c1}` : `${c1};${c1};${c0};${c0}`, keyTimes: `0;${f.toFixed(4)};${Math.min(.999, f + .015).toFixed(4)};1`, dur: dur + 's', repeatCount: 'indefinite' }, d); }
    /* 曲線 */ const ox = ph ? gx + 60 : gx + 10 * cs + 60, oy = ph ? gy + 10 * cs + 50 : gy, W = ph ? Math.min(aw - 80, 420) : Math.min(460, aw - ox - 60), H = ph ? 200 : 10 * cs, X = t => ox + t / Tm * W, Y = n => oy + (1 - n / N0 * (grow ? 1 / Math.pow(2, nH) : 1)) * H, Nf = t => grow ? N0 * Math.pow(2, t / Th) : N0 * Math.pow(2, -t / Th);
    const Yv = n => grow ? oy + (1 - n / (N0 * Math.pow(2, nH))) * H : oy + (1 - n / N0) * H;
    el('path', { d: `M${ox},${oy - 8} V${oy + H} H${ox + W + 8}`, fill: 'none', stroke: INK, 'stroke-width': 1.5, 'marker-end': marker(sv, INK), 'data-k': 'dc:ax' }, sv); txt(sv, 't' + (tu ? `（${tu.trim()}）` : ''), ox + W + 10, oy + H - 10, { anchor: 'end', size: 14, fill: SUB });
    let d = ''; for (let i = 0; i <= 160; i++) { const t = Tm * i / 160; d += (i ? ' L' : 'M') + X(t).toFixed(1) + ',' + Yv(Nf(t)).toFixed(1); } el('path', { d, fill: 'none', stroke: c1, 'stroke-width': 3, 'data-k': 'dc:c' }, sv);
    for (let k = 1; k <= nH; k++) { const t = k * Th, n = Nf(t); el('path', { d: `M${X(t)},${oy + H} V${Yv(n)} H${ox}`, fill: 'none', stroke: '#c5c5cd', 'stroke-width': 1.1, 'stroke-dasharray': '3 4' }, sv); el('circle', { cx: X(t), cy: Yv(n), r: 4.5, fill: c1 }, sv); txt(sv, `${k}T`, X(t), oy + H + 20, { size: 13, fill: SUB, weight: 700 });
      if (!grow && k <= 3 || grow && k >= nH - 1) txt(sv, grow ? `×${Math.pow(2, k)}` : `N₀/${Math.pow(2, k)}`, X(t) + 8, Yv(n) - 8, { anchor: 'start', size: 13, weight: 700, fill: c1, k: 'dc:h' + k }); }
    txt(sv, (grow ? '' : 'N₀ = ') + N0 + unit, ox - 6, Yv(grow ? N0 : N0) + 4, { anchor: 'end', size: 13, fill: SUB });
    /* 游標＋目前數量（實際剩下的粒子數，逐步顯示） */ const K = 120; for (let i = 0; i <= K; i++) kt.push((i / K).toFixed(4)); const tt = kt.map(k => Math.min(Tm, +k / .88 * Tm));
    const cur = el('circle', { r: 6.5, fill: '#fff', stroke: c1, 'stroke-width': 2.6, 'data-k': 'dc:cur' }, sv); ['cx', 'cy'].forEach((at, j) => el('animate', { attributeName: at, values: tt.map(t => (j ? Yv(Nf(t)) : X(t)).toFixed(1)).join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, cur));
    const RN = 25, ry = ph ? oy + H + 50 : gy + 10 * cs + 34; for (let i = 0; i < RN; i++) { const t = Tm * i / (RN - 1), live = grow ? tD.filter(x => x <= t).length : tD.filter(x => x > t).length, tx = txt(sv, `t = ${+t.toFixed(2)}${tu}：${grow ? '已分裂' : '還剩'} ${live} 顆（理論 ${+Nf(t).toFixed(1)}）`, ph ? gx : gx, ry, { anchor: 'start', size: 16, weight: 700, fill: c1 }); tx.setAttribute('data-tick', '1'); if (i) tx.setAttribute('display', 'none');
      const v = [], k2 = []; for (let j = 0; j < RN; j++) { v.push(j === i ? 'inline' : 'none'); k2.push((j / RN * .88).toFixed(4)); } v.push(i === RN - 1 ? 'inline' : 'none'); k2.push('1'); el('animate', { attributeName: 'display', values: v.join(';'), keyTimes: k2.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, tx); }
    txt(sv, p.formula || (grow ? `N(t) = N₀ · 2^(t/T)，T = ${Th}${tu}` : `N(t) = N₀ · (1/2)^(t/T)，半衰期 T = ${Th}${tu}`), gx, ry + 28, { anchor: 'start', size: 16, fill: INK, weight: 700, k: 'dc:f' });
    txt(sv, p.note || (grow ? '每個細胞何時分裂是隨機的，但整體每 T 就加倍' : '哪一顆何時衰變完全隨機，但整體每過 T 就剩一半'), gx, ry + 54, { anchor: 'start', size: 14, fill: SUB, k: 'dc:n' });
    sv.setAttribute('data-fixed', `0 0 ${Math.max(ox + W + 40, ph ? 0 : 0)} ${ry + 66}`); sv.dataset.minf = '16'; return sv; };

  /* ---------- interference：雙波源干涉／雙狹縫（物理、光學、聲學）。以前只能畫兩組同心圓的靜態圖，看不出波在往外傳、哪裡加強哪裡抵消；
     → 兩個波源的波峰圓一圈圈往外擴（SMIL），引擎算出節線（抵消，灰虛線雙曲線）與腹線（加強，橘線），
       右邊屏幕上畫出亮暗條紋與強度曲線 I ∝ cos²(πd·sinθ/λ)，標 m = 0、±1、±2 與條紋間距 Δy = λL/d ---------- */
  R.interference = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, lam = num(p.lambda || p.wavelength || p.λ) || 1, d = num(p.d || p.separation || p.slit) || 3 * lam, L = num(p.L || p.screen) || 12 * lam;
    const Wd = ph ? Math.min(aw - 210, 360) : 460, sc = Wd / (L * 1.02), H = Math.min(ph ? 330 : 380, Math.max(260, d * sc * 3.2)), cy = H / 2, sx = 40, S = [[sx, cy - d * sc / 2], [sx, cy + d * sc / 2]], scrX = sx + L * sc;
    const defs = sv.querySelector('defs') || el('defs', {}, sv), cid = 'if' + Math.random().toString(36).slice(2, 7), cp = el('clipPath', { id: cid }, defs); el('rect', { x: sx, y: 0, width: scrX - sx, height: H }, cp); const g = el('g', { 'clip-path': `url(#${cid})` }, sv);
    el('rect', { x: sx, y: 0, width: scrX - sx, height: H, fill: soft('#2f6fd6', .05), 'data-k': 'if:bg' }, g);
    /* 波峰圓：每個波源 n 圈，半徑從 0 長到 λ 後接下一圈 → 看起來一直往外傳 */ const maxR = Math.hypot(scrX - sx, H), nR = Math.ceil(maxR / (lam * sc)) + 1, T = +(p.dur || 1.4);
    S.forEach((s, si) => { for (let k = 0; k < nR; k++) { const r0 = k * lam * sc, c = el('circle', { cx: s[0], cy: s[1], r: r0.toFixed(1), fill: 'none', stroke: si ? '#2e9d55' : '#2f6fd6', 'stroke-width': 1.6, opacity: .55 }, g); el('animate', { attributeName: 'r', from: r0.toFixed(1), to: (r0 + lam * sc).toFixed(1), dur: T + 's', repeatCount: 'indefinite' }, c); } });
    /* 腹線（加強）與節線（抵消）：|r1 − r2| = mλ 或 (m+½)λ，用追蹤 y 的方式畫 */ const curve = dd => { const pts = []; for (let x = sx + 2; x <= scrX; x += 4) { let lo = -cy, hi = cy * 3; const f = y => Math.hypot(x - S[0][0], y - S[0][1]) - Math.hypot(x - S[1][0], y - S[1][1]) - dd * sc; if (f(lo) * f(hi) > 0) continue; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } pts.push([x, (lo + hi) / 2]); } return pts; };
    const mMax = Math.floor(d / lam); for (let m = -mMax; m <= mMax; m++) { const pt = curve(m * lam); if (pt.length > 3) el('path', { d: 'M' + pt.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'), fill: 'none', stroke: ACC, 'stroke-width': m ? 2 : 2.8, opacity: .9, 'data-k': 'if:a' + m }, g); }
    for (let m = -mMax - 1; m <= mMax; m++) { const dd = (m + .5) * lam; if (Math.abs(dd) >= d) continue; const pt = curve(dd); if (pt.length > 3) el('path', { d: 'M' + pt.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'), fill: 'none', stroke: '#6b6b75', 'stroke-width': 1.6, 'stroke-dasharray': '5 5', 'data-k': 'if:n' + m }, g); }
    S.forEach((s, i) => { el('circle', { cx: s[0], cy: s[1], r: 6, fill: i ? '#2e9d55' : '#2f6fd6', 'data-k': 'if:s' + i }, sv); txt(sv, 'S' + '₁₂'[i], s[0] - 12, s[1] + 5, { anchor: 'end', size: 15, weight: 700, fill: i ? '#2e9d55' : '#2f6fd6', k: 'if:st' + i }); });
    el('path', { d: `M${sx - 26},${S[0][1]} V${S[1][1]}`, stroke: SUB, 'stroke-width': 1.4, 'marker-start': marker(sv, SUB), 'marker-end': marker(sv, SUB) }, sv); txt(sv, 'd', sx - 32, cy + 5, { anchor: 'end', size: 15, weight: 700, fill: SUB, k: 'if:d' });
    /* 屏幕：亮暗條紋＋強度曲線 */ const I = y => { const r1 = Math.hypot(scrX - S[0][0], y - S[0][1]), r2 = Math.hypot(scrX - S[1][0], y - S[1][1]); return Math.cos(Math.PI * (r1 - r2) / (lam * sc)) ** 2; };
    { /* 12/21 效能：以前每 3px 一個 rect（一百多個元素，換格時重疊檢查與動畫都慢）→ 一條漸層 */ const gid = 'ifg' + Math.random().toString(36).slice(2, 7), lg = el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs); for (let y = 0; y <= H; y += 3) el('stop', { offset: (y / H).toFixed(4), 'stop-color': '#f0a020', 'stop-opacity': I(y).toFixed(3) }, lg); el('rect', { x: scrX, y: 0, width: 16, height: H, fill: `url(#${gid})`, 'data-k': 'if:fr' }   /* 亮＝橘、暗＝底色（深色模式反相後意義不變） */, sv); }
    el('rect', { x: scrX, y: 0, width: 16, height: H, fill: 'none', stroke: INK, 'stroke-width': 1.4, 'data-k': 'if:scr' }, sv); let dI = ''; for (let y = 0; y <= H; y += 2) dI += (y ? ' L' : 'M') + (scrX + 24 + I(y) * 70).toFixed(1) + ',' + y; el('path', { d: dI, fill: 'none', stroke: ACC, 'stroke-width': 2.4, 'data-k': 'if:I' }, sv);
    txt(sv, '屏幕', scrX + 8, H + 20, { size: 14, fill: SUB, weight: 700 }); txt(sv, '強度 I', scrX + 26, -8, { anchor: 'start', size: 14, weight: 700, fill: ACC });
    /* 亮紋序數：sinθ = mλ/d */ for (let m = -mMax; m <= mMax; m++) { const sn = m * lam / d; if (Math.abs(sn) >= 1) continue; const y = cy - L * sc * Math.tan(Math.asin(sn)); /* +m 在上方（課本慣例） */ if (y < 8 || y > H - 8) continue; txt(sv, m === 0 ? 'm = 0' : (m > 0 ? '+' : '−') + Math.abs(m), scrX + 100, y + 5, { anchor: 'start', size: 13, weight: 700, fill: ACC, k: 'if:m' + m }); }
    const dy = lam * L / d, ix = ph ? 0 : scrX + 160, iy = ph ? H + 50 : 30, f2 = v => +(+v).toFixed(2), rows = [['雙波源干涉', 20, INK, 700], ['橘線：路徑差 = mλ（加強）', 15, ACC, 700], ['灰虛線：路徑差 = (m+½)λ（抵消）', 15, '#6b6b75', 700], [`亮紋：d·sinθ = mλ`, 16, INK, 700], [`條紋間距 Δy ≈ λL/d = ${f2(dy)}`, 15, SUB, 500], [`λ = ${f2(lam)}，d = ${f2(d)}，L = ${f2(L)}`, 14, SUB, 500]];
    if (p.note) rows.push([p.note, 14, SUB, 500]); rows.forEach((r, i) => txt(sv, r[0], ix, iy + i * (ph ? 26 : 30), { anchor: 'start', size: r[1], fill: r[2], weight: r[3], k: 'if:i' + i }));
    sv.setAttribute('data-fixed', `-10 -26 ${ph ? scrX + 150 : ix + 290} ${ph ? iy + rows.length * 26 + 10 : Math.max(H + 30, iy + rows.length * 30)}`); sv.dataset.minf = '18'; return sv; };

  /* ---------- doppler：都卜勒效應（聲音、光、震波）。以前只能畫幾個偏心圓的靜態圖，看不出波源在動、前面擠後面鬆；
     → 波源真的往右移動，每隔一個週期在「當時的位置」發出一圈往外擴的波（SMIL），前方波長變短、後方變長；
       v ≥ 波速時圓會疊成馬赫錐；旁邊算前後觀察者聽到的頻率 f′ = f·v/(v ∓ vs) ---------- */
  R.doppler = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, v = num(p.v || p.waveSpeed || p.c) || 340, vs = num(p.vs != null ? p.vs : p.sourceSpeed != null ? p.sourceSpeed : p.speed) || v * .5, f0 = num(p.f || p.f0 || p.freq) || 500, M = vs / v;
    const W = ph ? Math.min(aw - 40, 500) : 600, H = ph ? 300 : 340, cy = H / 2, T = 3.6, nW = 9, dtE = T / nW, R0 = W * .5, sx0 = W * .18, sx1 = sx0 + Math.min(.62, M * .5) * W;   /* 一輪 T 秒：波源從 sx0 走到 sx1、波以 R0/T·… 的速度擴張 */
    const pxV = (W * .62) / T, vsPx = M * pxV * .82, vwPx = pxV * .82 / Math.max(.6, 1), sxAt = t => sx0 + vsPx * t;   /* 波速 vwPx px/s、波源 vsPx px/s（比例＝M） */
    const defs = sv.querySelector('defs') || el('defs', {}, sv), cid = 'dp' + Math.random().toString(36).slice(2, 7), cp = el('clipPath', { id: cid }, defs); el('rect', { x: 0, y: 0, width: W, height: H, rx: 10 }, cp); const g = el('g', { 'clip-path': `url(#${cid})` }, sv);
    el('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: soft('#2f6fd6', .05), 'data-k': 'dp:bg' }, g);
    /* 第 k 圈在 t_k = k·dtE 時從 sxAt(t_k) 發出，之後半徑 = vwPx·(t − t_k)；整段 T 秒循環 */ for (let k = 0; k < nW; k++) { const tk = k * dtE, c = el('circle', { cx: sxAt(tk).toFixed(1), cy, r: 0, fill: 'none', stroke: '#2f6fd6', 'stroke-width': 2, opacity: 0 }, g); const rEnd = vwPx * (T - tk), ktk = (tk / T).toFixed(4);
      el('animate', { attributeName: 'r', values: `0;0;${rEnd.toFixed(1)}`, keyTimes: `0;${ktk};1`, dur: T + 's', repeatCount: 'indefinite' }, c); el('animate', { attributeName: 'opacity', values: `0;0;.85;.25`, keyTimes: `0;${ktk};${Math.min(.999, +ktk + .02).toFixed(4)};1`, dur: T + 's', repeatCount: 'indefinite' }, c); }
    /* 波源 */ const src = el('g', { 'data-k': 'dp:src' }, sv); el('circle', { cx: 0, cy, r: 10, fill: ACC }, src); el('path', { d: `M14,${cy} h26`, stroke: ACC, 'stroke-width': 3, 'marker-end': marker(sv, ACC) }, src); el('animateTransform', { attributeName: 'transform', type: 'translate', values: `${sx0},0;${sxAt(T).toFixed(1)},0`, dur: T + 's', repeatCount: 'indefinite' }, src); src.setAttribute('transform', `translate(${sx0},0)`);
    /* 觀察者 */ const obs = (x, lb, c) => { el('circle', { cx: x, cy, r: 9, fill: '#fff', stroke: c, 'stroke-width': 3, 'data-k': 'dp:o' + lb }, sv); txt(sv, lb, x, cy + 30, { size: 14, weight: 700, fill: c, k: 'dp:ot' + lb }); }; obs(W - 22, '前方', '#d1453b'); obs(22, '後方', '#2f6fd6');
    if (M >= 1) { /* 馬赫錐跟著波源走：錐尖就是波源，長度＝已發出最久那圈的範圍 */ const th = Math.asin(1 / M), cg = el('g', {}, g); el('animateTransform', { attributeName: 'transform', type: 'translate', values: `${sx0},0;${sxAt(T).toFixed(1)},0`, dur: T + 's', repeatCount: 'indefinite' }, cg); cg.setAttribute('transform', `translate(${sx0},0)`); [1, -1].forEach(s => { const ln = el('line', { x1: 0, y1: cy, x2: 0, y2: cy, stroke: '#d1453b', 'stroke-width': 2.4, 'stroke-dasharray': '7 5', 'data-k': 'dp:mach' + s }, cg); const Lm = t => vsPx * t / Math.cos(th) * Math.cos(th); el('animate', { attributeName: 'x2', values: `0;${(-vsPx * T).toFixed(1)}`, dur: T + 's', repeatCount: 'indefinite' }, ln); el('animate', { attributeName: 'y2', values: `${cy};${(cy - s * vsPx * T * Math.tan(th)).toFixed(1)}`, dur: T + 's', repeatCount: 'indefinite' }, ln); }); }
    const f2 = x => +(+x).toFixed(1), fF = M < 1 ? f0 * v / (v - vs) : null, fB = f0 * v / (v + vs), ix = ph ? 0 : W + 36, iy = ph ? H + 40 : 24;
    const rows = [[M >= 1 ? '震波（音爆）' : '都卜勒效應', 20, INK, 700], [`波速 v = ${v}，波源 vs = ${vs}（${f2(M * 100) / 100} 倍）`, 14, SUB, 500], [`原頻率 f = ${f0} Hz`, 15, INK, 500]]
      .concat(M < 1 ? [[`前方：f′ = f·v/(v − vs) = ${f2(fF)} Hz（變高）`, 15, '#d1453b', 700], [`後方：f′ = f·v/(v + vs) = ${f2(fB)} Hz（變低）`, 15, '#2f6fd6', 700], ['前方波峰擠在一起 → 波長短、音調高', 14, SUB, 500]] : [[`馬赫數 M = vs/v = ${f2(M * 100) / 100}`, 15, '#d1453b', 700], [`錐角 sinθ = 1/M → θ = ${f2(Math.asin(1 / M) * 180 / Math.PI)}°`, 15, '#d1453b', 700], ['波源跑得比波快，波峰疊成錐面', 14, SUB, 500]]);
    if (p.note) rows.push([p.note, 14, SUB, 500]); rows.forEach((r, i) => txt(sv, r[0], ix, iy + i * (ph ? 26 : 30), { anchor: 'start', size: r[1], fill: r[2], weight: r[3], k: 'dp:i' + i }));
    sv.setAttribute('data-fixed', `-6 -6 ${ph ? W + 12 : ix + 350} ${ph ? iy + rows.length * 26 + 10 : Math.max(H + 12, iy + rows.length * 30)}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- gears：齒輪組（機械、物理的力矩與轉速）。以前用 svg 手畫齒輪，齒數不對、轉向不對、齒卡在一起不咬合；
     → 給每顆的齒數，引擎算節圓半徑（∝ 齒數）、排成一列互相咬合（相位對齊：A 的齒對 B 的齒縫），
       真的轉（SMIL），轉速比＝齒數反比、相鄰反向；標轉速、轉向與總齒輪比、力矩放大倍數 ---------- */
  R.gears = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, Ns = arr(p.teeth || p.gears || p.items || p.N).map(q => Math.max(6, Math.round(num(typeof q === 'object' ? q.teeth || q.N || q.n : q)))).slice(0, 5); if (Ns.length < 2) Ns.push(...[12, 24].slice(0, 2 - Ns.length));
    const rpm0 = num(p.rpm || p.speed) || 60, m = (ph ? Math.min(aw - 60, 520) : Math.min(aw - 380, 640)) / (Ns.reduce((s, n) => s + n, 0) * 1 + Ns[0] * .2 + Ns[Ns.length - 1] * .2 + 8), mod = Math.min(6, m), R = n => n * mod / 2, ad = mod, H = Math.max(...Ns) * mod + 4 * mod + 60, cy = H / 2;
    let x = R(Ns[0]) + ad + 4; const C = Ns.map((n, i) => { if (i) x += R(Ns[i - 1]) + R(n); return x; }), ph0 = []; Ns.forEach((n, i) => { ph0.push(i ? Math.PI + Math.PI / n - ph0[i - 1] * Ns[i - 1] / n : 0); });
    const per = 60 / rpm0 * 1.2;   /* 第一顆轉一圈的秒數（放慢 1.2 倍） */ const gearPath = n => { const r = R(n), ro = r + ad * .9, ri = r - ad * 1.1, tw = 2 * Math.PI / n; let d = ''; for (let k = 0; k < n; k++) { const a = k * tw, pts = [[ri, a - tw * .5], [ri, a - tw * .3], [ro, a - tw * .16], [ro, a + tw * .16], [ri, a + tw * .3]]; pts.forEach(([rr, aa], j) => d += (k || j ? 'L' : 'M') + (rr * Math.cos(aa)).toFixed(2) + ',' + (rr * Math.sin(aa)).toFixed(2)); } return d + 'Z'; };
    Ns.forEach((n, i) => { const c = PAL[i % PAL.length], dir = i % 2 ? -1 : 1, ratio = Ns[0] / n, T = per / ratio, g = el('g', { transform: `translate(${C[i].toFixed(1)},${cy})` }, sv), rg = el('g', { 'data-k': 'gr:g' + i }, g), a0 = ph0[i] * 180 / Math.PI;
      el('path', { d: gearPath(n), fill: soft(c, .35), stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round' }, rg); el('circle', { r: R(n) * .55, fill: 'none', stroke: c, 'stroke-width': 1.4, opacity: .6 }, rg); [0, 1, 2].forEach(k => el('line', { x1: 0, y1: 0, x2: (R(n) * .55 * Math.cos(k * 2.094)).toFixed(1), y2: (R(n) * .55 * Math.sin(k * 2.094)).toFixed(1), stroke: c, 'stroke-width': 3 }, rg)); el('circle', { r: Math.max(5, R(n) * .12), fill: '#fff', stroke: c, 'stroke-width': 2.4 }, rg);
      el('circle', { cx: (R(n) * .8).toFixed(1), cy: 0, r: 4.5, fill: INK }, rg);   /* 記號點：看得出轉了幾圈 */
      el('animateTransform', { attributeName: 'transform', type: 'rotate', from: `${a0.toFixed(2)}`, to: `${(a0 + dir * 360).toFixed(2)}`, dur: T.toFixed(3) + 's', repeatCount: 'indefinite' }, rg); rg.setAttribute('transform', `rotate(${a0.toFixed(2)})`);
      const rp = rpm0 * ratio, ly = cy + R(Math.max(...Ns)) + ad + 26;   /* 標籤排同一條基線 */ txt(sv, `${n} 齒`, C[i], ly, { size: 16, weight: 700, fill: c, k: 'gr:n' + i }); txt(sv, `${+rp.toFixed(1)} rpm ${dir > 0 ? '↻' : '↺'}`, C[i], ly + 22, { size: 14, fill: SUB, k: 'gr:r' + i }); });
    const last = Ns[Ns.length - 1], GR = last / Ns[0], same = Ns.length % 2 === 1, ix = ph ? 0 : C[C.length - 1] + R(last) + ad + 50, iy = ph ? H + 60 : 30, f2 = v => +(+v).toFixed(2);
    const rows = [['齒輪組', 20, INK, 700], [`齒輪比 = ${last} : ${Ns[0]} = ${f2(GR)}`, 17, ACC, 700], [`輸出轉速 = ${rpm0} ÷ ${f2(GR)} = ${f2(rpm0 / GR)} rpm`, 15, INK, 500], [`輸出力矩 ≈ 輸入 × ${f2(GR)}（${GR > 1 ? '減速增扭' : GR < 1 ? '增速減扭' : '等速'}）`, 15, INK, 500], [`轉向：${same ? '與第一顆相同' : '與第一顆相反'}（相鄰齒輪反向）`, 15, SUB, 500], ['中間的惰輪只改轉向，不改總比', 14, SUB, 500]];
    if (Ns.length < 3) rows.pop(); if (p.note) rows.push([p.note, 14, SUB, 500]); rows.forEach((r, i) => txt(sv, r[0], ix, iy + i * (ph ? 26 : 30), { anchor: 'start', size: r[1], fill: r[2], weight: r[3], k: 'gr:i' + i }));
    sv.dataset.minf = '16'; return sv; };

  /* ---------- kepler：克卜勒定律（行星、衛星、彗星軌道）。以前用 ellipse 畫軌道、行星等速繞圈（錯：近日點應該最快）；
     → 太陽在焦點，行星照克卜勒方程 M = E − e·sinE 走（近日點快、遠日點慢），
       每隔相同時間塗一塊扇形，面積都一樣（第二定律）；標近日點、遠日點、離心率與 T² ∝ a³ ---------- */
  R.kepler = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, e = Math.max(0, Math.min(.9, num(p.e != null ? p.e : p.eccentricity) || .6)), W = ph ? Math.min(aw - 40, 460) : 520, a = W / 2 - 20, b = a * Math.sqrt(1 - e * e), c = a * e, cx = W / 2, cy = b + 30, sx = cx + c;
    const Ksolve = M => { let E = M; for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }, pos = M => { const E = Ksolve(M); return [cx + a * Math.cos(E), cy - b * Math.sin(E)]; };
    el('ellipse', { cx, cy, rx: a, ry: b, fill: 'none', stroke: '#9ab6e6', 'stroke-width': 2, 'data-k': 'kp:orb' }, sv); el('line', { x1: cx - a, y1: cy, x2: cx + a, y2: cy, stroke: '#dcdce2', 'stroke-width': 1, 'stroke-dasharray': '4 5' }, sv);
    /* 等時間扇形：6 塊，每塊 Δt = T/12，交錯塗色 */ const nS = 12; for (let k = 0; k < nS; k += 2) { const m0 = 2 * Math.PI * k / nS, m1 = 2 * Math.PI * (k + 1) / nS; let d = `M${sx},${cy}`; for (let i = 0; i <= 24; i++) { const q = pos(m0 + (m1 - m0) * i / 24); d += ` L${q[0].toFixed(1)},${q[1].toFixed(1)}`; } el('path', { d: d + 'Z', fill: soft(PAL[(k / 2) % PAL.length], .35), stroke: PAL[(k / 2) % PAL.length], 'stroke-width': 1, 'data-k': 'kp:s' + k }, sv); }
    el('circle', { cx: sx, cy, r: 16, fill: '#f0a020', 'data-k': 'kp:sun' }, sv); txt(sv, '太陽', sx, cy + 36, { size: 14, weight: 700, fill: '#c07a10', k: 'kp:sunt' }); el('circle', { cx: cx - c, cy, r: 3.5, fill: '#b5b5be' }, sv); txt(sv, '空焦點', cx - c, cy + 20, { size: 12, fill: SUB });
    const per = +(p.dur || 6), K = 160, kt = [], xs = [], ys = []; for (let i = 0; i <= K; i++) { const q = pos(2 * Math.PI * i / K); kt.push((i / K).toFixed(4)); xs.push(q[0].toFixed(1)); ys.push(q[1].toFixed(1)); }
    const ln = el('line', { x1: sx, y1: cy, stroke: '#8b4fc9', 'stroke-width': 1.6, opacity: .7 }, sv); el('animate', { attributeName: 'x2', values: xs.join(';'), keyTimes: kt.join(';'), dur: per + 's', repeatCount: 'indefinite' }, ln); el('animate', { attributeName: 'y2', values: ys.join(';'), keyTimes: kt.join(';'), dur: per + 's', repeatCount: 'indefinite' }, ln);
    const pl = el('circle', { r: 10, fill: '#2f6fd6', stroke: '#fff', 'stroke-width': 2, 'data-k': 'kp:pl' }, sv); el('animate', { attributeName: 'cx', values: xs.join(';'), keyTimes: kt.join(';'), dur: per + 's', repeatCount: 'indefinite' }, pl); el('animate', { attributeName: 'cy', values: ys.join(';'), keyTimes: kt.join(';'), dur: per + 's', repeatCount: 'indefinite' }, pl);
    txt(sv, '近日點（最快）', cx + a + 6, cy - 12, { anchor: 'end', size: 13, weight: 700, fill: '#d1453b', k: 'kp:pe' }); txt(sv, '遠日點（最慢）', cx - a - 6, cy - 12, { anchor: 'start', size: 13, weight: 700, fill: '#2f6fd6', k: 'kp:ap' });
    const rp = 1 - e, ra = 1 + e, f2 = v => +(+v).toFixed(2), ix = ph ? 0 : W + 40, iy = ph ? 2 * b + 80 : 30;
    const rows = [['克卜勒三定律', 20, INK, 700], ['一、軌道是橢圓，太陽在一個焦點', 15, INK, 500], ['二、相同時間掃過相同面積（每塊色塊都一樣大）', 15, ACC, 700], ['三、T² ∝ a³', 15, INK, 500], [`離心率 e = ${f2(e)}`, 15, SUB, 500], [`近日距 : 遠日距 = ${f2(rp)} : ${f2(ra)}`, 14, SUB, 500], [`速度比（角動量守恆）v近 : v遠 = ${f2(ra / rp)} : 1`, 14, SUB, 500]];
    if (p.note) rows.push([p.note, 14, SUB, 500]); rows.forEach((r, i) => txt(sv, r[0], ix, iy + i * (ph ? 26 : 30), { anchor: 'start', size: r[1], fill: r[2], weight: r[3], k: 'kp:i' + i }));
    sv.dataset.minf = '16'; return sv; };

  /* ---------- taylor：泰勒展開。以前只能用 plot 疊幾條多項式，係數要模型自己算（常算錯），也看不出「一階一階貼上去」；
     → 引擎自己求係數（在中心附近用 Chebyshev 點擬合高次多項式再讀出各階係數），多項式 P₀、P₁、P₂… 依序長出來、
       越高階貼得越遠；下方輪流顯示 Pₙ(x) 式子（係數接近 1/k! 等分數就寫分數） ---------- */
  R.taylor = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, src = p.f || p.fn || p.expr || p.src || 'sin(x)'; let f; try { f = tgCompile(src); f(.3); } catch (e) { txt(sv, String(e.message || e), 10, 30, { anchor: 'start', size: 18, fill: '#d1453b' }); return sv; }
    const a = num(p.a != null ? p.a : p.center != null ? p.center : p.at != null ? p.at : 0), n = Math.max(1, Math.min(9, Math.round(num(p.n != null ? p.n : p.order != null ? p.order : p.terms != null ? p.terms : 7)))), x0 = num(p.from != null ? p.from : p.xmin != null ? p.xmin : a - 6), x1 = num(p.to != null ? p.to : p.xmax != null ? p.xmax : a + 6);
    /* 係數：t=(x−a)/r 上的 Chebyshev 點擬合 16 次 → c_k/r^k */ const r = +(p.r || .5), Dg = 16, ts = Array.from({ length: Dg + 1 }, (_, i) => Math.cos(Math.PI * (i + .5) / (Dg + 1))), Mx = ts.map(t => Array.from({ length: Dg + 1 }, (_, k) => Math.pow(t, k))), bv = ts.map(t => f(a + r * t));
    let cf; if (bv.every(isFinite)) { const A2 = Mx.map((row, i) => row.concat([bv[i]])); for (let c = 0; c <= Dg; c++) { let pv = c; for (let i = c + 1; i <= Dg; i++) if (Math.abs(A2[i][c]) > Math.abs(A2[pv][c])) pv = i; [A2[c], A2[pv]] = [A2[pv], A2[c]]; for (let i = 0; i <= Dg; i++) if (i !== c) { const m = A2[i][c] / A2[c][c]; for (let k = c; k <= Dg + 1; k++) A2[i][k] -= m * A2[c][k]; } } cf = A2.map((row, i) => row[Dg + 1] / row[i]).slice(0, n + 1).map((c, k) => { const v = c / Math.pow(r, k); return Math.abs(v) < 1e-7 ? 0 : v; }); }
    else { txt(sv, '中心點 ' + a + ' 附近函數沒有定義', 10, 30, { anchor: 'start', size: 18, fill: '#d1453b' }); return sv; }
    const P = (k, x) => { let s = 0, u = 1; for (let j = 0; j <= k; j++) { s += cf[j] * u; u *= x - a; } return s; };
    const frac = v => { if (Math.abs(v - Math.round(v)) < 1e-5) return String(Math.round(v)); for (const d of [2, 3, 4, 6, 8, 12, 24, 120, 720, 5040, 40320, 362880]) { const m = v * d; if (Math.abs(m - Math.round(m)) < 2e-4 * Math.max(1, Math.abs(m)) && Math.abs(Math.round(m)) < 10) return (Math.round(m) < 0 ? '−' : '') + (Math.abs(Math.round(m)) === 1 ? '' : Math.abs(Math.round(m))) + (Math.abs(Math.round(m)) === 1 ? '1' : '') + '/' + d; } return (+v.toPrecision(3)).toString().replace('-', '−'); };
    const sup = k => String(k).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join(''), xv = a === 0 ? 'x' : `(x ${a > 0 ? '−' : '+'} ${Math.abs(a)})`;
    const term = (c, k) => { const s = frac(Math.abs(c)), co = s === '1' && k ? '' : s.includes('/') && k ? `(${s})` : s; return co + (k ? xv + (k > 1 ? sup(k) : '') : ''); };
    const poly = k => { let o = ''; for (let j = 0; j <= k; j++) { const c = cf[j]; if (!c) continue; const t = term(c, j); o += o ? (c < 0 ? ' − ' : ' + ') + t : (c < 0 ? '−' : '') + t; } return o || '0'; };
    const W = Math.min(ph ? aw - 40 : 640, 680), H = ph ? 250 : 300, N = 240, xs = Array.from({ length: N + 1 }, (_, i) => x0 + (x1 - x0) * i / N), sp = (x1 - x0) * .3, fy = xs.filter(x => Math.abs(x - a) <= sp).map(f).filter(isFinite);
    let y0 = Math.min(...fy), y1 = Math.max(...fy); if (y1 - y0 < 1e-6) { y0 -= 1; y1 += 1; } const pd = (y1 - y0) * .35; y0 -= pd; y1 += pd; if (p.ymin != null && p.ymax != null) { y0 = num(p.ymin); y1 = num(p.ymax); }
    const X = x => (x - x0) / (x1 - x0) * W, Y = y => 40 + (y1 - y) / (y1 - y0) * H, cl = y => Math.max(10, Math.min(H + 70, y));
    const pth = fn => { let d = '', pen = 0; xs.forEach(x => { const v = fn(x); if (!isFinite(v)) { pen = 0; return; } d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ',' + cl(Y(v)).toFixed(1); pen = 1; }); return d; };
    const cid = 'ty' + Math.random().toString(36).slice(2, 7), defs = sv.querySelector('defs') || el('defs', {}, sv), cp = el('clipPath', { id: cid }, defs); el('rect', { x: 0, y: 30, width: W, height: H + 20 }, cp);
    /* 格線＋軸 */ for (let i = 1; i < 6; i++) el('line', { x1: 0, x2: W, y1: 40 + H * i / 6, y2: 40 + H * i / 6, stroke: '#e6e6ec', 'stroke-width': 1 }, sv);
    if (y0 < 0 && y1 > 0) el('path', { d: `M0,${Y(0)} H${W + 6}`, stroke: INK, 'stroke-width': 1.4, 'marker-end': marker(sv, INK), 'data-k': 'ty:x' }, sv); if (x0 < 0 && x1 > 0) el('path', { d: `M${X(0)},${40 + H} V${34}`, stroke: INK, 'stroke-width': 1.4, 'marker-end': marker(sv, INK), 'data-k': 'ty:y' }, sv);
    const g = el('g', { 'clip-path': `url(#${cid})` }, sv); el('path', { d: pth(f), fill: 'none', stroke: INK, 'stroke-width': 4, opacity: .85, 'data-k': 'ty:f' }, g);
    const dur = +(p.dur || 1.6 * (n + 1) + 1.5), cols = ['#d1453b', '#e0662b', '#d9a400', '#2e9d55', '#1aa3a3', '#2f6fd6', '#8b4fc9', '#c2408f', '#6b6bd6', '#8a8a8a'];
    for (let k = 0; k <= n; k++) { const t0 = k / (n + 1.6), t1 = Math.min(.999, t0 + .06), t2 = Math.min(.9995, (k + 1) / (n + 1.6)), ln = el('path', { d: pth(x => P(k, x)), fill: 'none', stroke: cols[k % cols.length], 'stroke-width': 2.8, opacity: 0, 'stroke-linecap': 'round', 'data-k': 'ty:p' + k }, g);
      el('animate', { attributeName: 'opacity', values: k === n ? '0;0;1;1' : '0;0;1;1;.22;.22', keyTimes: k === n ? `0;${t0.toFixed(4)};${t1.toFixed(4)};1` : `0;${t0.toFixed(4)};${t1.toFixed(4)};${t2.toFixed(4)};${Math.min(.9998, t2 + .05).toFixed(4)};1`, dur: dur + 's', repeatCount: 'indefinite' }, ln); }
    el('circle', { cx: X(a), cy: Y(f(a)), r: 6.5, fill: ACC, stroke: '#fff', 'stroke-width': 2, 'data-k': 'ty:a' }, sv); txt(sv, `中心 x = ${a}`, X(a) + (X(a) > W * .7 ? -10 : 10), Y(f(a)) + (f(a) > (y0 + y1) / 2 ? 30 : -16), { anchor: X(a) > W * .7 ? 'end' : 'start', size: 15, weight: 700, fill: ACC, k: 'ty:at' });
    const lab = String(src).replace(/\*\*/g, '^').replace(/^\s*[a-zA-Z]\s*\(\s*x\s*\)\s*=\s*|^\s*y\s*=\s*/, '').replace(/\*/g, '').trim(); txt(sv, 'f(x) = ' + lab, 6, 24, { anchor: 'start', size: 18, weight: 700, fill: INK, k: 'ty:fl' });
    /* 下方輪流：P_n 式子（顏色跟曲線一樣） */ const ry = 40 + H + 40, mx = ph ? 30 : 52; for (let k = 0; k <= n; k++) { let s = `P${'₀₁₂₃₄₅₆₇₈₉'[k]}(x) = ` + poly(k); if (s.length > mx) s = s.slice(0, mx - 1) + '…'; const t = txt(sv, s, W / 2, ry, { size: ph ? 16 : 19, weight: 700, fill: cols[k % cols.length] }); t.setAttribute('data-tick', '1'); if (k) t.setAttribute('display', 'none'); const v = [], kk = []; for (let j = 0; j <= n; j++) { v.push(j === k ? 'inline' : 'none'); kk.push((j / (n + 1.6)).toFixed(4)); } v.push(k === n ? 'inline' : 'none'); kk.push('1'); el('animate', { attributeName: 'display', values: v.join(';'), keyTimes: kk.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, t); }
    txt(sv, p.note || '每多加一階，多項式就在中心附近貼得更遠', W / 2, ry + 30, { size: 15, fill: SUB, k: 'ty:nt' }); sv.setAttribute('data-fixed', `-10 0 ${W + 30} ${ry + 44}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- gas：氣體動力論。以前只能畫靜態的點在框裡，看不出「溫度＝分子跑多快」；
     → 引擎依溫度給每顆分子速度（馬克士威分布、固定亂數種子），在箱子裡真的彈牆移動、顏色依速率（慢藍快紅）；
       可並排兩箱比較溫度，下面畫各自的速率分布曲線與平均速率 ---------- */
  R.gas = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let Ts = p.temps || p.T || p.temp || p.temperature || p.items || [300]; if (!Array.isArray(Ts)) Ts = [Ts]; Ts = Ts.slice(0, ph ? 2 : 3).map(t => typeof t === 'object' ? t : { T: num(t) });
    const nm = Ts.map((t, i) => t.label || t.name || (Ts.length > 1 ? ['低溫', '高溫', '更高溫'][i] : '') ), T = Ts.map(t => num(t.T != null ? t.T : t.temp != null ? t.temp : t.value != null ? t.value : 300) || 300), mass = num(p.M || p.molar || 28) || 28, N = Math.min(60, Math.round(num(p.n || p.N || 36)) || 36);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, gs = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
    const k = Ts.length, gap = 30, Bw = Math.min(ph ? Math.min(420, (aw - 40 - gap * (k - 1)) / k) : 300, (Math.min(aw - 40, 900) - gap * (k - 1)) / k), Bh = ph ? Bw * (k > 1 ? 1.05 : .8) : Math.min(240, Bw * .8), top = 40, Hd = ph ? 110 : 120, dur = +(p.dur || 8), S = 120;
    const vmp = t => Math.sqrt(2 * 8.314 * t / (mass / 1000)), vmax = Math.max(...T.map(vmp)) * 2.6, col = v => { const u = Math.max(0, Math.min(1, v / vmax * 1.6)); return mixC('#2f6fd6', '#d1453b', u); };
    const kt = Array.from({ length: S + 1 }, (_, i) => (i / S).toFixed(4)).join(';');
    T.forEach((t, b) => { const ox = b * (Bw + gap), r = Math.max(3.5, Math.min(6, Bw / 50)); el('rect', { x: ox, y: top, width: Bw, height: Bh, rx: 6, fill: soft('#2f6fd6', .04), stroke: INK, 'stroke-width': 2.4, 'data-k': 'gs:b' + b }, sv);
      txt(sv, (nm[b] ? nm[b] + '　' : '') + `T = ${t} K`, ox + Bw / 2, top - 14, { size: 17, weight: 700, fill: b ? '#d1453b' : '#2f6fd6', k: 'gs:t' + b });
      const sp = []; for (let i = 0; i < N; i++) { const s = Math.sqrt(t * 8.314 / (mass / 1000)), vx = gs() * s, vy = gs() * s; sp.push(Math.hypot(vx, vy)); let x = r + rnd() * (Bw - 2 * r), y = r + rnd() * (Bh - 2 * r), ux, uy; const sc = Math.sqrt(t) / Math.sqrt(Math.max(...T)); ux = vx / vmp(t) * Bw * .55 * sc; uy = vy / vmp(t) * Bw * .55 * sc;
        const xs = [], ys = []; for (let j = 0; j <= S; j++) { xs.push((ox + x).toFixed(1)); ys.push((top + y).toFixed(1)); const dt = dur / S; x += ux * dt; y += uy * dt; for (let q = 0; q < 4; q++) { if (x < r) { x = 2 * r - x; ux = -ux; } if (x > Bw - r) { x = 2 * (Bw - r) - x; ux = -ux; } if (y < r) { y = 2 * r - y; uy = -uy; } if (y > Bh - r) { y = 2 * (Bh - r) - y; uy = -uy; } } }
        const c = el('circle', { cx: xs[0], cy: ys[0], r, fill: col(Math.hypot(vx, vy)), opacity: .92 }, sv); el('animate', { attributeName: 'cx', values: xs.join(';'), keyTimes: kt, dur: dur + 's', repeatCount: 'indefinite' }, c); el('animate', { attributeName: 'cy', values: ys.join(';'), keyTimes: kt, dur: dur + 's', repeatCount: 'indefinite' }, c); }
      /* 速率分布（馬克士威：f(v) ∝ v²·e^(−v²/vp²)，vp＝√(2RT/M) 最常見速率） */ const by = top + Bh + 44, vp = vmp(t), f = v => 4 / Math.sqrt(Math.PI) * v * v / (vp * vp * vp) * Math.exp(-v * v / (vp * vp)), X = v => ox + v / vmax * Bw, Y = y => by + Hd - y / (Math.max(...T.map(tt => 4 / Math.sqrt(Math.PI) / vmp(tt) / Math.E))) * Hd * .92;
      el('path', { d: `M${ox},${by + Hd} H${ox + Bw + 4}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK), 'data-k': 'gs:ax' + b }, sv); let d = `M${ox},${by + Hd}`; for (let i = 0; i <= 80; i++) { const v = vmax * i / 80; d += ` L${X(v).toFixed(1)},${Y(f(v)).toFixed(1)}`; }
      el('path', { d: d + ` L${ox + Bw},${by + Hd} Z`, fill: soft(b ? '#d1453b' : '#2f6fd6', .16), stroke: 'none' }, sv); el('path', { d, fill: 'none', stroke: b ? '#d1453b' : '#2f6fd6', 'stroke-width': 2.6, 'data-k': 'gs:c' + b }, sv);
      const av = sp.reduce((s, v) => s + v, 0) / N; el('line', { x1: X(vp), x2: X(vp), y1: Y(f(vp)), y2: by + Hd, stroke: ACC, 'stroke-width': 1.6, 'stroke-dasharray': '4 4' }, sv); txt(sv, `最常見 ≈ ${Math.round(vp)} m/s`, X(vp) + 6, Y(f(vp)) - 8, { anchor: X(vp) > ox + Bw * .6 ? 'end' : 'start', size: 13, weight: 700, fill: ACC, k: 'gs:vp' + b });
      txt(sv, '速率 v', ox + Bw, by + Hd + 22, { anchor: 'end', size: 13, fill: SUB, k: 'gs:vx' + b }); });
    const ny = top + Bh + 44 + Hd + 50; txt(sv, p.note || (k > 1 ? '溫度越高 → 分子平均跑越快（顏色越紅）、撞牆越用力 → 壓力越大' : '溫度＝分子平均動能；每顆速度不同，分布如下'), (k * Bw + (k - 1) * gap) / 2, ny, { size: 15, fill: SUB, k: 'gs:nt' });
    sv.setAttribute('data-fixed', `-10 0 ${k * Bw + (k - 1) * gap + 20} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- slopefield：斜率場／微分方程。以前只能用 plot 畫解的公式（很多方程模型解不出來）；
     → 引擎直接用 dy/dx = f(x,y) 畫每格的小斜率線（顏色依斜率），再用 RK4 從幾個起點積分出解曲線，
       曲線沿著斜率場一筆一筆長出來，點跟著走 ---------- */
  R.slopefield = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, src = String(p.f || p.fn || p.expr || p.ode || p.eq || p.src || 'x - y').replace(/^\s*(dy\s*\/\s*dx|y'|y′)\s*=\s*/i, ''); let f; try { f = tgCompile(src, ['x', 'y']); f(.3, .2); } catch (e) { txt(sv, String(e.message || e), 10, 30, { anchor: 'start', size: 18, fill: '#d1453b' }); return sv; }
    const x0 = num(p.xmin != null ? p.xmin : p.from != null ? p.from : -3), x1 = num(p.xmax != null ? p.xmax : p.to != null ? p.to : 3), y0 = num(p.ymin != null ? p.ymin : -3), y1 = num(p.ymax != null ? p.ymax : 3);
    const W = Math.min(ph ? aw - 40 : 640, 660), H = W * Math.max(.55, Math.min(ph ? 1 : .72, (y1 - y0) / (x1 - x0))), X = x => (x - x0) / (x1 - x0) * W, Y = y => 40 + (y1 - y) / (y1 - y0) * H, n = ph ? 15 : 19, dx = (x1 - x0) / n, dy = (y1 - y0) / Math.round(n * H / W), sx = W / (x1 - x0), sy = H / (y1 - y0);
    el('rect', { x: 0, y: 40, width: W, height: H, fill: 'none', stroke: '#d6d6de', 'stroke-width': 1 }, sv);
    if (y0 < 0 && y1 > 0) el('path', { d: `M0,${Y(0)} H${W + 8}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK), 'data-k': 'sf:x' }, sv); if (x0 < 0 && x1 > 0) el('path', { d: `M${X(0)},${40 + H} V${32}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK), 'data-k': 'sf:y' }, sv);
    const fld = el('g', { opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, dur: '.8s', fill: 'freeze' }, fld); const Ls = Math.min(dx * sx, dy * sy) * .36;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= Math.round(n * H / W); j++) { const x = x0 + i * dx, y = y0 + j * dy, m = f(x, y); if (!isFinite(m)) continue; const ang = Math.atan2(-m * sy, sx), cx = X(x), cy = Y(y), u = Math.cos(ang) * Ls, v = Math.sin(ang) * Ls, a = Math.min(1, Math.abs(m) / 3);
      el('line', { x1: (cx - u).toFixed(1), y1: (cy - v).toFixed(1), x2: (cx + u).toFixed(1), y2: (cy + v).toFixed(1), stroke: m > 0 ? mixC('#8a8a96', '#2e9d55', a) : m < 0 ? mixC('#8a8a96', '#d1453b', a) : ACC, 'stroke-width': 1.8, 'stroke-linecap': 'round' }, fld); }
    /* 解曲線：RK4，往右積分到出界 */ let st = p.points || p.initial || p.init || p.y0s || p.starts; if (st != null && !Array.isArray(st)) st = [st]; if (!st) st = [-2, -.5, 1, 2.5].map(y => [x0, y0 + (y1 - y0) * (y + 3) / 6]);
    st = st.slice(0, 6).map(q => Array.isArray(q) ? [num(q[0]), num(q[1])] : typeof q === 'object' ? [num(q.x != null ? q.x : x0), num(q.y)] : [x0, num(q)]);
    const cid = 'sf' + Math.random().toString(36).slice(2, 7), defs = sv.querySelector('defs') || el('defs', {}, sv), cp = el('clipPath', { id: cid }, defs); el('rect', { x: 0, y: 40, width: W, height: H }, cp); const g = el('g', { 'clip-path': `url(#${cid})` }, sv), dur = +(p.dur || 4);
    st.forEach(([xa, ya], k) => { let x = xa, y = ya, d = `M${X(x).toFixed(1)},${Y(y).toFixed(1)}`, pts = [[x, y]]; const h = (x1 - x0) / 300; for (let s = 0; s < 300 && x < x1; s++) { const k1 = f(x, y), k2 = f(x + h / 2, y + h * k1 / 2), k3 = f(x + h / 2, y + h * k2 / 2), k4 = f(x + h, y + h * k3); y += h * (k1 + 2 * k2 + 2 * k3 + k4) / 6; x += h; if (!isFinite(y) || y > y1 + (y1 - y0) || y < y0 - (y1 - y0)) break; d += ` L${X(x).toFixed(1)},${Y(y).toFixed(1)}`; pts.push([x, y]); }
      const c = PAL[k % PAL.length], pl = el('path', { d, fill: 'none', stroke: c, 'stroke-width': 3.2, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'data-k': 'sf:c' + k }, g); const b = (.5 + k * .35).toFixed(2) + 's';
      el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, begin: b, dur: dur + 's', fill: 'freeze' }, pl); el('circle', { cx: X(xa), cy: Y(ya), r: 5.5, fill: c, stroke: '#fff', 'stroke-width': 1.6 }, sv);
      const dot = el('circle', { r: 6, fill: c, opacity: 0 }, g); el('set', { attributeName: 'opacity', to: 1, begin: b }, dot); el('animateMotion', { path: d, begin: b, dur: dur + 's', fill: 'freeze' }, dot); dot.setAttribute('cx', 0); dot.setAttribute('cy', 0); });
    txt(sv, 'dy/dx = ' + src.replace(/\*\*/g, '^').replace(/\*/g, '').replace(/-/g, '−'), 4, 24, { anchor: 'start', size: 18, weight: 700, fill: INK, k: 'sf:t' });
    const ny = 40 + H + 48; txt(sv, p.note || '每條小線＝那一點的斜率；解曲線處處順著小線走（綠＝上升、紅＝下降）', W / 2, ny, { size: ph ? 13 : 15, fill: SUB, k: 'sf:nt' }); sv.setAttribute('data-fixed', `-10 0 ${W + 20} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- graphalgo：圖論演算法（BFS／DFS／Dijkstra／Prim）。以前只能畫一張靜態的圖再用文字描述走訪順序；
     → 引擎自己跑演算法，節點依走訪順序依序點亮、樹邊變粗，下方輪流顯示每一步的佇列／堆疊／距離表 ---------- */
  R.graphalgo = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let E0 = p.edges || p.links || p.graph || ['A-B', 'A-C', 'B-D', 'C-D', 'C-E', 'D-F', 'E-F'];
    const E = (Array.isArray(E0) ? E0 : Object.entries(E0).flatMap(([a, bs]) => (Array.isArray(bs) ? bs : Object.keys(bs)).map(b => [a, b, Array.isArray(bs) ? 1 : bs[b]]))).map(e => { if (typeof e === 'string') { const m = e.match(/^\s*([^\s\-–>:]+)\s*(?:-+>?|–|→|:)\s*([^\s:(]+)\s*(?:[:(]\s*([\d.]+)\)?)?/); return m ? [m[1], m[2], m[3] != null ? +m[3] : 1] : null; } if (Array.isArray(e)) return [String(e[0]), String(e[1]), e[2] != null ? num(e[2]) : 1]; return [String(e.from || e.a || e.u || e.source), String(e.to || e.b || e.v || e.target), num(e.w != null ? e.w : e.weight != null ? e.weight : 1)]; }).filter(Boolean);
    const alg = String(p.algo || p.algorithm || p.mode || p.as || 'bfs').toLowerCase(), A = /dijk|short|最短/.test(alg) ? 'dijkstra' : /prim|mst|最小生成/.test(alg) ? 'prim' : /dfs|depth|深/.test(alg) ? 'dfs' : 'bfs', dir = !!p.directed, wt = A === 'dijkstra' || A === 'prim' || E.some(e => e[2] !== 1);
    const V = [...new Set(E.flatMap(e => [e[0], e[1]]).concat(p.nodes || []))].slice(0, 14), adj = {}; V.forEach(v => adj[v] = []); E.forEach(([a, b, w]) => { if (!adj[a] || !adj[b]) return; adj[a].push([b, w]); if (!dir) adj[b].push([a, w]); }); V.forEach(v => adj[v].sort((x, y) => String(x[0]).localeCompare(String(y[0]))));
    const s0 = String(p.start || p.source || p.from || V[0]), steps = [], vis = [], tree = []; /* steps: {v, edge, info} */
    if (A === 'bfs') { const seen = new Set([s0]), q = [s0]; steps.push({ v: null, info: '佇列：[' + q.join(', ') + ']' }); while (q.length) { const u = q.shift(); const add = []; adj[u].forEach(([w]) => { if (!seen.has(w)) { seen.add(w); q.push(w); add.push(w); tree.push([u, w]); } }); steps.push({ v: u, add, info: `取出 ${u}${add.length ? '，加入 ' + add.join('、') : ''}　佇列：[${q.join(', ')}]` }); } }
    else if (A === 'dfs') { const seen = new Set(), st = [[s0, null]]; while (st.length) { const [u, par] = st.pop(); if (seen.has(u)) continue; seen.add(u); if (par) tree.push([par, u]); const nx = adj[u].map(x => x[0]).filter(w => !seen.has(w)); for (let i = nx.length - 1; i >= 0; i--) st.push([nx[i], u]); steps.push({ v: u, par, info: `走到 ${u}　堆疊：[${st.filter(x => !seen.has(x[0])).map(x => x[0]).join(', ')}]` }); } }
    else { const d = {}, pr = {}, done = new Set(); V.forEach(v => d[v] = Infinity); d[s0] = 0; while (done.size < V.length) { let u = null; V.forEach(v => { if (!done.has(v) && d[v] < Infinity && (u === null || d[v] < d[u])) u = v; }); if (u === null) break; done.add(u); if (pr[u] != null) tree.push([pr[u], u]); adj[u].forEach(([w, c]) => { const nd = A === 'prim' ? c : d[u] + c; if (!done.has(w) && nd < d[w]) { d[w] = nd; pr[w] = u; } }); steps.push({ v: u, par: pr[u], info: (A === 'prim' ? `加入 ${u}` : `確定 ${u}（距離 ${d[u]}）`) + '　' + V.map(v => `${v}:${d[v] === Infinity ? '∞' : d[v]}`).join(' ') }); } }
    /* 版面：從起點分層（BFS 深度）由上往下排，同層依上一層鄰居的平均位置排序，少交叉（或用 p.pos） */ const dep = {}; { const q = [s0]; dep[s0] = 0; while (q.length) { const u = q.shift(); adj[u].forEach(([w]) => { if (dep[w] == null) { dep[w] = dep[u] + 1; q.push(w); } }); } } const md = Math.max(0, ...Object.values(dep)); V.forEach(v => { if (dep[v] == null) dep[v] = md + 1; });
    const LY = []; V.forEach(v => (LY[dep[v]] = LY[dep[v]] || []).push(v)); const Wd = ph ? Math.min(aw - 60, 420) : Math.min(520, 120 * Math.max(...LY.map(l => l.length)) + 40), rh = ph ? 84 : 92, pos = {}, cx = Wd / 2 + 20;
    LY.forEach((ly, d) => { if (d) ly.sort((a, b) => { const m = v => { const ps = adj[v].map(x => x[0]).filter(w => dep[w] < d && pos[w]); return ps.length ? ps.reduce((s, w) => s + pos[w][0], 0) / ps.length : cx; }; return m(a) - m(b); }); ly.forEach((v, i) => { pos[v] = [20 + Wd * (i + .5) / ly.length, 70 + d * rh]; }); });
    if (p.pos) V.forEach(v => { const q = p.pos[v]; if (q) pos[v] = [20 + num(q[0]) * Wd, 70 + num(q[1]) * rh * (LY.length - 1)]; }); const cy = 70 + (LY.length - 1) * rh / 2, R0 = (LY.length - 1) * rh / 2;
    const n = steps.length, dur = +(p.dur || Math.max(6, n * 1.3 + 1.5)), T = i => Math.min(.97, (i + .6) / (n + 1)).toFixed(4), isT = (a, b) => tree.some(t => (t[0] === a && t[1] === b) || (!dir && t[0] === b && t[1] === a)), rN = ph ? 17 : 20;
    const when = {}; steps.forEach((s, i) => { if (s.v != null && when[s.v] == null) when[s.v] = i; });
    E.forEach(([a, b, w], i) => { if (!pos[a] || !pos[b]) return; const [x1, y1] = pos[a], [x2, y2] = pos[b], L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, sx = x1 + ux * rN, sy = y1 + uy * rN, ex = x2 - ux * (rN + (dir ? 4 : 0)), ey = y2 - uy * (rN + (dir ? 4 : 0));
      const ln = el('line', { x1: sx, y1: sy, x2: ex, y2: ey, stroke: '#b9b9c4', 'stroke-width': 2, 'marker-end': dir ? marker(sv, '#b9b9c4') : null, 'data-k': 'ga:e' + i }, sv); if (!dir) ln.removeAttribute('marker-end');
      if (isT(a, b)) { const child = tree.find(t => (t[0] === a && t[1] === b) || (t[0] === b && t[1] === a))[1], t0 = T(when[child] != null ? when[child] : n - 1); el('animate', { attributeName: 'stroke', values: '#b9b9c4;#b9b9c4;' + ACC + ';' + ACC, keyTimes: `0;${t0};${Math.min(.99, +t0 + .02).toFixed(4)};1`, dur: dur + 's', repeatCount: 'indefinite' }, ln); el('animate', { attributeName: 'stroke-width', values: '2;2;5;5', keyTimes: `0;${t0};${Math.min(.99, +t0 + .02).toFixed(4)};1`, dur: dur + 's', repeatCount: 'indefinite' }, ln); }
      if (wt) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; el('circle', { cx: mx, cy: my, r: 11, fill: '#fff', stroke: '#d0d0d8', 'stroke-width': 1 }, sv); txt(sv, String(w), mx, my + 5, { size: 14, weight: 700, fill: SUB, k: 'ga:w' + i }); } });
    V.forEach((v, i) => { const [x, y] = pos[v], c = el('circle', { cx: x, cy: y, r: rN, fill: '#fff', stroke: INK, 'stroke-width': 2.2, 'data-k': 'ga:n' + i }, sv); if (when[v] != null) { const t0 = T(when[v]); el('animate', { attributeName: 'fill', values: `#fff;#fff;${ACC};${soft(ACC, .35)};${soft(ACC, .35)}`, keyTimes: `0;${t0};${Math.min(.99, +t0 + .02).toFixed(4)};${Math.min(.995, +t0 + 1 / (n + 1)).toFixed(4)};1`, dur: dur + 's', repeatCount: 'indefinite' }, c); }
      txt(sv, v, x, y + 6, { size: 17, weight: 700, fill: INK, k: 'ga:l' + i }); const ord = when[v]; if (ord != null) { const t = txt(sv, String(Object.keys(when).sort((a, b) => when[a] - when[b]).indexOf(v) + 1), x + rN * .9, y - rN * .9, { size: 13, weight: 700, fill: ACC }); t.setAttribute('data-tick', '1'); el('animate', { attributeName: 'display', values: 'none;inline', keyTimes: `0;${T(ord)}`, dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, t); t.setAttribute('display', 'none'); } });
    const ttl = { bfs: '廣度優先搜尋 BFS（一層一層）', dfs: '深度優先搜尋 DFS（一路走到底再回頭）', dijkstra: 'Dijkstra 最短路徑', prim: 'Prim 最小生成樹' }[A]; txt(sv, ttl + '　起點 ' + s0, cx, 22, { size: 17, weight: 700, fill: INK, k: 'ga:t' });
    const iy = cy + R0 + 56, mx = ph ? 34 : 58; steps.forEach((s, i) => { const full = (i + 1) + '. ' + s.info, cut = full.indexOf('　'), parts = full.length > mx && cut > 0 ? [full.slice(0, cut), full.slice(cut + 1)] : [full]; parts.forEach((str0, li) => { let str = str0; if (str.length > mx) str = str.slice(0, mx - 1) + '…'; const t = txt(sv, str, cx, iy + li * 22 - (parts.length - 1) * 11, { size: ph ? 14 : 16, weight: li ? 400 : 700, fill: li ? SUB : INK }); t.setAttribute('data-tick', '1'); const v = [], k2 = []; v.push('none'); k2.push('0'); for (let j = 0; j < n; j++) { v.push(j === i ? 'inline' : 'none'); k2.push(T(j)); } if (i === n - 1) v[v.length - 1] = 'inline'; el('animate', { attributeName: 'display', values: v.join(';'), keyTimes: k2.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, t); t.setAttribute('display', 'none'); }); });
    txt(sv, '走訪順序：' + Object.keys(when).sort((a, b) => when[a] - when[b]).join(' → '), cx, iy + 36, { size: ph ? 14 : 15, fill: SUB, k: 'ga:ord' }); const FW = ph ? Wd + 40 : Math.max(Wd + 40, 620); sv.setAttribute('data-fixed', `${cx - FW / 2} 0 ${FW} ${iy + 50}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- lln：大數法則／機率模擬。以前只能寫「次數越多越接近 1/2」；
     → 引擎用固定種子真的丟硬幣／骰子（或任意機率 p），上方累積比例的折線一路畫出、慢慢收斂到理論值，
       右邊次數長條同步長高 ---------- */
  R.lln = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, mode = /dice|骰/.test(String(p.mode || p.what || p.as || p.type || '')) || p.sides ? 'dice' : 'coin', sides = mode === 'dice' ? Math.max(2, Math.min(12, Math.round(num(p.sides || 6)))) : 2, pr = num(p.p != null ? p.p : p.prob != null ? p.prob : mode === 'dice' ? 1 / sides : .5), N = Math.max(50, Math.min(2000, Math.round(num(p.n || p.trials || 500))));
    let sd = Math.round(num(p.seed || 11)) || 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, out = [], cnt = Array(sides).fill(0); let hit = 0; const run = [];
    for (let i = 0; i < N; i++) { const r = rnd(), o = mode === 'dice' ? Math.floor(r * sides) : r < pr ? 0 : 1; out.push(o); cnt[o]++; if (o === 0) hit++; run.push(hit / (i + 1)); }
    const W = Math.min(ph ? aw - 40 : 460, 520), H = ph ? 200 : 240, top = 40, X = i => Math.log10(i + 1) / Math.log10(N) * W, ylo = 0, yhi = mode === 'dice' ? Math.min(1, Math.ceil(pr * 32) / 10) : 1, Y = v => top + (yhi - v) / (yhi - ylo) * H, dur = +(p.dur || 6);
    for (let k = 0; k <= 4; k++) { const v = ylo + (yhi - ylo) * k / 4, y = Y(v); el('line', { x1: 0, x2: W, y1: y, y2: y, stroke: '#e6e6ec', 'stroke-width': 1 }, sv); txt(sv, (+v.toFixed(2)).toString(), -8, y + 5, { anchor: 'end', size: 12, fill: SUB, k: 'll:y' + k }); }
    [1, 10, 100, 1000].filter(t => t <= N).forEach(t => { txt(sv, String(t), X(t - 1), top + H + 20, { size: 12, fill: SUB, k: 'll:x' + t }); el('line', { x1: X(t - 1), x2: X(t - 1), y1: top + H, y2: top + H + 5, stroke: SUB }, sv); }); txt(sv, '次數（對數刻度）', W, top + H + 40, { anchor: 'end', size: 13, fill: SUB, k: 'll:xl' });
    el('path', { d: `M0,${top + H} H${W + 6}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK) }, sv); el('line', { x1: 0, x2: W, y1: Y(pr), y2: Y(pr), stroke: ACC, 'stroke-width': 2, 'stroke-dasharray': '7 5', 'data-k': 'll:th' }, sv);
    const thl = mode === 'dice' ? `理論值 1/${sides} ≈ ${pr.toFixed(3)}` : `理論值 ${pr}`; txt(sv, thl, 8, Y(pr) + 22, { anchor: 'start', size: 14, weight: 700, fill: ACC, k: 'll:tl' });
    let d = ''; run.forEach((v, i) => { d += (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(Math.min(yhi, v)).toFixed(1); }); const pl = el('path', { d, fill: 'none', stroke: '#2f6fd6', 'stroke-width': 2.6, 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'data-k': 'll:run' }, sv); el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, dur: dur + 's', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.3 0 .7 1' }, pl);
    const ql = mode === 'dice' ? '擲出 1 的比例' : '正面比例'; txt(sv, ql, 0, top - 14, { anchor: 'start', size: 16, weight: 700, fill: '#2f6fd6', k: 'll:q' });
    /* 右（手機在下）：各結果次數長條 */ const bx = ph ? 0 : W + 70, by = ph ? top + H + 90 : top, bw = ph ? W : Math.min(260, aw - W - 120), bh = ph ? 130 : H, lab = mode === 'dice' ? Array.from({ length: sides }, (_, i) => String(i + 1)) : ['正', '反'], mxC = Math.max(...cnt), cw = bw / sides;
    el('path', { d: `M${bx},${by + bh} H${bx + bw}`, stroke: INK, 'stroke-width': 1.3 }, sv); cnt.forEach((c, i) => { const h = c / mxC * bh * .85, x = bx + cw * i + cw * .18, w = cw * .64, r = el('rect', { x, y: by + bh, width: w, height: 0, rx: 3, fill: i === 0 ? '#2f6fd6' : soft('#2f6fd6', .45), 'data-k': 'll:b' + i }, sv);
      el('animate', { attributeName: 'height', from: 0, to: h, dur: dur + 's', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.3 0 .7 1' }, r); el('animate', { attributeName: 'y', from: by + bh, to: by + bh - h, dur: dur + 's', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.3 0 .7 1' }, r);
      txt(sv, lab[i], x + w / 2, by + bh + 20, { size: 14, weight: 700, fill: INK, k: 'll:bl' + i }); const ct = txt(sv, String(c), x + w / 2, by + bh - h - 8, { size: 12, fill: SUB }); ct.setAttribute('data-tick', '1'); ct.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: dur * .9 + 's', dur: '.4s', fill: 'freeze' }, ct); });
    txt(sv, `共 ${N} 次`, bx + bw / 2, by - 14, { size: 15, weight: 700, fill: INK, k: 'll:n' });
    const ny = ph ? by + bh + 50 : top + H + 66, fin = run[N - 1]; txt(sv, p.note || `前幾次忽高忽低；${N} 次後 ≈ ${fin.toFixed(3)}，越來越貼近理論值`, ph ? W / 2 : (bx + bw) / 2, ny, { size: ph ? 13 : 15, fill: SUB, k: 'll:nt' });
    sv.setAttribute('data-fixed', `-40 0 ${(ph ? W : bx + bw) + 50} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- heating：加熱曲線／相變。以前用 plot 畫折線，平台長度（潛熱）比例常常錯、也看不出分子狀態；
     → 引擎依比熱與潛熱算出每段長度（預設水：冰 2.09、水 4.18、蒸氣 2.01 J/g·K，熔化 334、汽化 2260 J/g），
       溫度點沿曲線走，旁邊小格裡的分子同步從排整齊（固）→ 擠在一起滑動（液）→ 散開亂飛（氣） ---------- */
  R.heating = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, m = num(p.mass || p.m || 100) || 100, Ti = num(p.from != null ? p.from : p.T0 != null ? p.T0 : -20), Tf = num(p.to != null ? p.to : p.T1 != null ? p.T1 : 120), Tm = num(p.mp != null ? p.mp : p.melt != null ? p.melt : 0), Tb = num(p.bp != null ? p.bp : p.boil != null ? p.boil : 100);
    const cs = num(p.cs || 2.09), cl = num(p.cl || 4.18), cg = num(p.cg || 2.01), Lf = num(p.Lf || p.fusion || 334), Lv = num(p.Lv || p.vaporization || 2260), sub = p.name || p.substance || '水';
    const seg = []; let q = 0; const add = (st, T1, T2, kJ, lab) => { if (kJ <= 0) return; seg.push({ st, T1, T2, q0: q, q1: q + kJ, lab }); q += kJ; };
    if (Ti < Tm) add('s', Ti, Math.min(Tf, Tm), m * cs * (Math.min(Tf, Tm) - Ti) / 1000, `固體升溫 Q = mcΔT`); if (Ti <= Tm && Tf >= Tm) add('sl', Tm, Tm, m * Lf / 1000, `熔化 Q = mL（溫度不變）`);
    if (Tf > Tm && Ti < Tb) add('l', Math.max(Ti, Tm), Math.min(Tf, Tb), m * cl * (Math.min(Tf, Tb) - Math.max(Ti, Tm)) / 1000, `液體升溫 Q = mcΔT`); if (Ti <= Tb && Tf >= Tb) add('lg', Tb, Tb, m * Lv / 1000, `汽化 Q = mL（溫度不變）`); if (Tf > Tb) add('g', Math.max(Ti, Tb), Tf, m * cg * (Tf - Math.max(Ti, Tb)) / 1000, `氣體升溫 Q = mcΔT`);
    const W = Math.min(ph ? aw - 60 : 520, 560), H = ph ? 210 : 250, top = 40, X = v => v / q * W, tl = Math.min(Ti, Tm) - 10, th = Math.max(Tf, Tb) + 10, Y = T => top + (th - T) / (th - tl) * H, dur = +(p.dur || 8);
    const stc = { s: '#2f6fd6', sl: '#1aa3a3', l: '#2e9d55', lg: '#d9a400', g: '#d1453b' };
    [Tm, Tb].forEach((T, i) => { el('line', { x1: 0, x2: W, y1: Y(T), y2: Y(T), stroke: '#e0e0e6', 'stroke-width': 1, 'stroke-dasharray': '4 4' }, sv); txt(sv, `${T}°C`, -8, Y(T) + 5, { anchor: 'end', size: 13, weight: 700, fill: SUB, k: 'ht:tk' + i }); });
    el('path', { d: `M0,${top + H} H${W + 8}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK) }, sv); el('path', { d: `M0,${top + H} V${top - 8}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK) }, sv); txt(sv, '溫度', 8, top - 10, { anchor: 'start', size: 14, weight: 700, fill: INK, k: 'ht:yl' }); txt(sv, '加入的熱 Q（kJ）', W, top + H + 24, { anchor: 'end', size: 13, fill: SUB, k: 'ht:xl' });
    let dAll = ''; seg.forEach((s, i) => { const d = `M${X(s.q0).toFixed(1)},${Y(s.T1).toFixed(1)} L${X(s.q1).toFixed(1)},${Y(s.T2).toFixed(1)}`; dAll += (i ? ' L' : 'M') + `${X(s.q0).toFixed(1)},${Y(s.T1).toFixed(1)} L${X(s.q1).toFixed(1)},${Y(s.T2).toFixed(1)}`; el('path', { d, stroke: stc[s.st], 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none', 'data-k': 'ht:s' + i }, sv);
      const mx = X((s.q0 + s.q1) / 2), my = Y((s.T1 + s.T2) / 2), flat = s.T1 === s.T2, wide = X(s.q1) - X(s.q0) > 120; if (flat || wide) txt(sv, s.lab.split(' ')[0], mx, my - 12, { size: 14, weight: 700, fill: stc[s.st], k: 'ht:l' + i }); if (flat || X(s.q1) - X(s.q0) > 40) txt(sv, (s.q1 - s.q0).toFixed(1) + ' kJ', mx + (flat ? 0 : 26), flat ? my + 22 : my + 8, { size: 12, fill: SUB, k: 'ht:q' + i }); });
    /* 走的點：時間依熱量線性（加熱功率固定） */ const dot = el('circle', { r: 7.5, fill: ACC, stroke: '#fff', 'stroke-width': 2, 'data-k': 'ht:dot' }, sv); dot.setAttribute('cx', 0); dot.setAttribute('cy', 0); el('animateMotion', { path: dAll, dur: dur + 's', repeatCount: 'indefinite', calcMode: 'linear' }, dot);
    /* 分子小格 */ const bx = ph ? W / 2 - 80 : W + 50, by = ph ? top + H + 50 : top + 30, B = 160, Nm = 16, kt = [], S = 60; for (let i = 0; i <= S; i++) kt.push((i / S).toFixed(4)); el('rect', { x: bx, y: by, width: B, height: B, rx: 8, fill: soft('#2f6fd6', .04), stroke: INK, 'stroke-width': 2, 'data-k': 'ht:box' }, sv);
    let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const stAt = t => { const qq = t * q; return seg.find(s => qq <= s.q1 + 1e-9) || seg[seg.length - 1]; };
    for (let k = 0; k < Nm; k++) { const gx = k % 4, gy = Math.floor(k / 4), hx = bx + 26 + gx * 36, hy = by + B - 26 - gy * 36, ph0 = rnd() * 6.28, ph1 = rnd() * 6.28, gxr = bx + 14 + rnd() * (B - 28), gyr = by + 14 + rnd() * (B - 28), vx = (rnd() - .5) * 2, vy = (rnd() - .5) * 2, xs = [], ys = [], cs2 = [];
      for (let i = 0; i <= S; i++) { const t = i / S, s = stAt(t), u = s.q1 > s.q0 ? (t * q - s.q0) / (s.q1 - s.q0) : 0; let lq = s.st === 's' ? 0 : s.st === 'sl' ? u : s.st === 'l' ? 1 : s.st === 'lg' ? 1 + u : 2; const jit = 2 + 3 * Math.min(1, lq), w = i * .9;
        const lx = bx + 20 + ((gx * 36 + gy * 9 + i * 2.2 * Math.min(1, lq)) % (B - 40)), ly = by + B - 20 - gy * 24 * (lq >= 1 ? 1 : 1.5 - .5 * lq), gxp = bx + 14 + Math.abs(((gxr - bx - 14) + vx * i * 9) % (2 * (B - 28)) - (B - 28) * (((gxr - bx - 14) + vx * i * 9) % (2 * (B - 28)) > (B - 28) ? 1 : 0) * 2 + 0), gyp = by + 14 + Math.abs(((gyr - by - 14) + vy * i * 9) % (2 * (B - 28)));
        const a = Math.min(1, lq), b2 = Math.max(0, lq - 1), sx0 = hx + Math.sin(w + ph0) * jit * (1 - a), sy0 = hy + Math.cos(w + ph1) * jit * (1 - a), lx2 = (1 - a) * sx0 + a * lx, ly2 = (1 - a) * sy0 + a * ly, refl = (v, lo, L) => { const r = ((v - lo) % (2 * L) + 2 * L) % (2 * L); return lo + (r > L ? 2 * L - r : r); };
        const gx2 = refl(gxr + vx * i * 9, bx + 12, B - 24), gy2 = refl(gyr + vy * i * 9, by + 12, B - 24); xs.push(((1 - b2) * lx2 + b2 * gx2).toFixed(1)); ys.push(((1 - b2) * ly2 + b2 * gy2).toFixed(1)); cs2.push(stc[s.st]); }
      const c = el('circle', { cx: xs[0], cy: ys[0], r: 8, fill: cs2[0], opacity: .9 }, sv); el('animate', { attributeName: 'cx', values: xs.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, c); el('animate', { attributeName: 'cy', values: ys.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, c); el('animate', { attributeName: 'fill', values: cs2.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, c); }
    /* 狀態字輪流 */ const nm = { s: '固態：排整齊、只在原地振動', sl: '熔化中：熱拿去拆開排列', l: '液態：擠在一起但能滑動', lg: '沸騰中：熱拿去讓分子脫離', g: '氣態：散開到處亂飛' }; seg.forEach((s, i) => { const t = txt(sv, nm[s.st], bx + B / 2, by + B + 26, { size: 14, weight: 700, fill: stc[s.st] }); t.setAttribute('data-tick', '1'); if (i) t.setAttribute('display', 'none'); const v = [], k2 = []; seg.forEach((s2, j) => { v.push(j === i ? 'inline' : 'none'); k2.push((s2.q0 / q).toFixed(4)); }); v.push(i === seg.length - 1 ? 'inline' : 'none'); k2.push('1'); el('animate', { attributeName: 'display', values: v.join(';'), keyTimes: k2.join(';'), dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, t); });
    txt(sv, `${sub} ${m} g：${Ti}°C → ${Tf}°C，共 ${q.toFixed(1)} kJ`, ph ? W / 2 : (bx + B) / 2, 18, { size: 16, weight: 700, fill: INK, k: 'ht:t' });
    const ny = ph ? by + B + 56 : top + H + 52; txt(sv, p.note || '平台＝相變：熱全拿去改變狀態，溫度不升；汽化平台最長', ph ? W / 2 : (bx + B) / 2, ny, { size: ph ? 13 : 15, fill: SUB, k: 'ht:nt' });
    sv.setAttribute('data-fixed', `-50 0 ${(ph ? W : bx + B) + 60} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- baseconv：進位轉換。以前只能寫一行「13 = 1101₂」，看不出怎麼來的；
     → 引擎自己做「連續除以 2（或 8、16）取餘數」，一行一行除下來，餘數由下往上收集成答案（箭頭往上掃）；
       下方再用位值（2³ 2² 2¹ 2⁰）乘回去驗算。也支援反向（二進位轉十進位：只畫位值那段） ---------- */
  R.baseconv = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, dig = '0123456789ABCDEF', from = p.from_base || p.frombase; let b = Math.max(2, Math.min(16, Math.round(num(p.base || p.to || p.radix || 2)) || 2));
    let v = p.value != null ? p.value : p.n != null ? p.n : p.number != null ? p.number : p.x != null ? p.x : 13; let rev = false; if (from && +from !== 10) { b = +from; v = parseInt(String(v), b); rev = true; } else if (typeof v === 'string' && /^0b/i.test(v)) { b = 2; v = parseInt(v.slice(2), 2); rev = true; } else if (typeof v === 'string' && /^0x/i.test(v)) { b = 16; v = parseInt(v.slice(2), 16); rev = true; } v = Math.max(0, Math.min(1e7, Math.floor(num(v))));
    const rows = []; let x = v; do { rows.push([x, Math.floor(x / b), x % b]); x = Math.floor(x / b); } while (x > 0 && rows.length < 24); const ans = rows.map(r => dig[r[2]]).reverse().join(''), sub = s => String(s).split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join(''), sup = s => String(s).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('');
    const rh = ph ? 30 : 34, x0 = ph ? 40 : 60, top = 60, dur = +(p.dur || Math.max(5, rows.length * .7 + 3)), n = rows.length, T = i => (i / (n + 2)).toFixed(4); let yEnd = top;
    txt(sv, rev ? `${ans}${sub(b)} = ？${sub(10)}` : `${v}${sub(10)} = ？${sub(b)}`, x0 + 120, 26, { size: 20, weight: 700, fill: INK, k: 'bc:t' });
    if (!rev) { rows.forEach((r, i) => { const y = top + i * rh, g = el('g', { opacity: 0 }, sv); el('animate', { attributeName: 'opacity', values: '0;0;1;1', keyTimes: `0;${T(i)};${(+T(i) + .03).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, g);
        txt(g, String(b), x0, y + 6, { size: 18, weight: 700, fill: SUB, anchor: 'end' }).setAttribute('data-tick', '1'); el('path', { d: `M${x0 + 6},${y - 16} q6,12 0,26 M${x0 + 6},${y - 16} H${x0 + 110}`, stroke: INK, 'stroke-width': 1.6, fill: 'none' }, g); txt(g, String(r[0]), x0 + 60, y + 6, { size: 18, weight: 700, fill: INK }).setAttribute('data-tick', '1');
        txt(g, '餘', x0 + 160, y + 6, { size: 16, weight: 700, fill: ACC }).setAttribute('data-tick', '1'); txt(g, dig[r[2]], x0 + 192, y + 7, { size: 19, weight: 700, fill: ACC }).setAttribute('data-tick', '1'); el('circle', { cx: x0 + 192, cy: y, r: 15, fill: 'none', stroke: soft(ACC, .6), 'stroke-width': 1.6 }, g); });
      yEnd = top + n * rh; const g0 = el('g', { opacity: 0 }, sv); el('animate', { attributeName: 'opacity', values: '0;0;1;1', keyTimes: `0;${T(n)};${(+T(n) + .03).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, g0); txt(g0, '0', x0 + 60, yEnd + 6, { size: 18, weight: 700, fill: SUB }).setAttribute('data-tick', '1');
      const ar = el('path', { d: `M${x0 + 222},${yEnd - rh / 2} V${top - 14}`, stroke: ACC, 'stroke-width': 3, fill: 'none', 'marker-end': marker(sv, ACC), opacity: 0, 'data-k': 'bc:ar' }, sv); el('animate', { attributeName: 'opacity', values: '0;0;1;1', keyTimes: `0;${T(n)};${(+T(n) + .03).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, ar);
      txt(sv, '由下往上讀', x0 + 236, (top + yEnd) / 2, { anchor: 'start', size: 15, weight: 700, fill: ACC, k: 'bc:up' }); }
    /* 答案＋位值驗算 */ const ay = yEnd + 40, cw = ph ? Math.min(40, (aw - 60) / ans.length) : 46, ax = x0, ag = el('g', { opacity: rev ? 1 : 0 }, sv); if (!rev) el('animate', { attributeName: 'opacity', values: '0;0;1;1', keyTimes: `0;${T(n + 1)};${(+T(n + 1) + .03).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, ag);
    ans.split('').forEach((c, i) => { const pw = ans.length - 1 - i, cx = ax + cw * (i + .5); el('rect', { x: cx - cw / 2 + 2, y: ay, width: cw - 4, height: 40, rx: 6, fill: c === '0' ? soft('#8a8a96', .12) : soft(ACC, .18), stroke: c === '0' ? '#c8c8d0' : ACC, 'stroke-width': 1.6 }, ag); txt(ag, c, cx, ay + 28, { size: 22, weight: 700, fill: INK }).setAttribute('data-tick', '1'); txt(ag, b + sup(pw), cx, ay + 62, { size: 14, fill: SUB }).setAttribute('data-tick', '1'); txt(ag, String(Math.pow(b, pw)), cx, ay + 82, { size: 12, fill: SUB }).setAttribute('data-tick', '1'); });
    txt(ag, rev ? `＝ ${v}${sub(10)}` : `＝ ${ans}${sub(b)}`, ax + cw * ans.length + 14, ay + 28, { anchor: 'start', size: 22, weight: 700, fill: ACC });
    const chk = ans.split('').map((c, i) => [dig.indexOf(c), ans.length - 1 - i]).filter(q => q[0]).map(q => (q[0] > 1 ? q[0] + '×' : '') + Math.pow(b, q[1])).join(' + '); let cs = `驗算：${chk} = ${v}`; const mx = ph ? 38 : 60; if (cs.length > mx) cs = cs.slice(0, mx - 1) + '…'; txt(ag, cs, ax, ay + 112, { anchor: 'start', size: ph ? 14 : 16, fill: INK });
    const FW = Math.max(ax + cw * ans.length + 140, ph ? aw - 60 : 520); sv.setAttribute('data-fixed', `0 0 ${FW} ${ay + 126}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- recursion：遞迴呼叫樹。以前只能用文字或靜態樹，看不出「先一路呼叫下去、再一層層回傳」；
     → 引擎自己展開 fib(n)／fact(n)／sum(n)／pow，節點照真正的呼叫順序（深度優先）一個個長出來，
       回傳時節點旁冒出回傳值、邊變色，重複計算的子問題用虛線框標出（說明為什麼要記憶化） ---------- */
  R.recursion = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, fn = String(p.fn || p.f || p.func || p.function || p.as || 'fib').toLowerCase().replace(/[^a-z]/g, ''), F = /fact|階乘/.test(fn) ? 'fact' : /sum|加總/.test(fn) ? 'sum' : /pow|power|次方/.test(fn) ? 'pow' : 'fib';
    let n = Math.round(num(p.n != null ? p.n : p.arg != null ? p.arg : p.value != null ? p.value : F === 'fib' ? 5 : 4)); n = Math.max(0, Math.min(F === 'fib' ? 6 : 7, n)); const base = num(p.base || 2);
    let id = 0; const nodes = [], ev = []; const call = (k, dep, par) => { const me = { id: id++, k, dep, par, kids: [] }; nodes.push(me); ev.push(['c', me.id]); if (par) par.kids.push(me);
      let v; if (F === 'fib') v = k < 2 ? k : call(k - 1, dep + 1, me) + call(k - 2, dep + 1, me); else if (F === 'fact') v = k <= 1 ? 1 : k * call(k - 1, dep + 1, me); else if (F === 'sum') v = k <= 0 ? 0 : k + call(k - 1, dep + 1, me); else v = k <= 0 ? 1 : base * call(k - 1, dep + 1, me); me.v = v; ev.push(['r', me.id]); return v; };
    const ans = call(n, 0, null), nm = { fib: 'fib', fact: 'fact', sum: 'sum', pow: 'pow' }[F], lb = q => F === 'pow' ? `${nm}(${base},${q.k})` : `${nm}(${q.k})`;
    /* 排版：葉子依序排，父節點在孩子中間 */ let leaf = 0; const lay = q => { if (!q.kids.length) q.x = leaf++; else { q.kids.forEach(lay); q.x = (q.kids[0].x + q.kids[q.kids.length - 1].x) / 2; } }; lay(nodes[0]); const md = Math.max(...nodes.map(q => q.dep));
    const W = Math.min(ph ? aw - 30 : 760, Math.max(260, leaf * (ph ? 54 : 78))), nw = Math.min(ph ? 50 : 68, W / Math.max(1, leaf) - 16), nh = 28, rh = ph ? 62 : 66, X = q => leaf > 1 ? 10 + nw / 2 + q.x / (leaf - 1) * (W - nw - 20) : W / 2, Y = q => 60 + q.dep * rh, E = ev.length, dur = +(p.dur || Math.max(6, E * .32 + 2)), T = i => (i / (E + 3)).toFixed(4), tc = {}, tr = {};
    ev.forEach(([t, i], j) => { if (t === 'c') tc[i] = j; else tr[i] = j; }); const fs = ph ? 12 : 14, seen = {};
    nodes.forEach(q => { if (!q.par) return; const ln = el('line', { x1: X(q.par), y1: Y(q.par) + nh / 2, x2: X(q), y2: Y(q) - nh / 2, stroke: '#b9b9c4', 'stroke-width': 1.8, opacity: 0 }, sv); el('animate', { attributeName: 'opacity', values: '0;0;1;1', keyTimes: `0;${T(tc[q.id])};${(+T(tc[q.id]) + .01).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, ln); el('animate', { attributeName: 'stroke', values: `#b9b9c4;#b9b9c4;${ACC};${ACC}`, keyTimes: `0;${T(tr[q.id])};${(+T(tr[q.id]) + .01).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, ln); });
    nodes.forEach(q => { const key = q.k, dup = seen[key] != null && F === 'fib' && q.kids.length > 0; if (seen[key] == null) seen[key] = q.id; const g = el('g', { opacity: 0 }, sv); el('animate', { attributeName: 'opacity', values: '0;0;1;1', keyTimes: `0;${T(tc[q.id])};${(+T(tc[q.id]) + .01).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, g);
      const r = el('rect', { x: X(q) - nw / 2, y: Y(q) - nh / 2, width: nw, height: nh, rx: 8, fill: '#fff', stroke: dup ? '#d1453b' : INK, 'stroke-width': dup ? 2 : 1.8, 'stroke-dasharray': dup ? '5 3' : null }, g); if (!dup) r.removeAttribute('stroke-dasharray'); el('animate', { attributeName: 'fill', values: `#fff;#fff;${soft(ACC, .22)};${soft(ACC, .22)}`, keyTimes: `0;${T(tr[q.id])};${(+T(tr[q.id]) + .01).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, r);
      txt(g, lb(q), X(q), Y(q) + 5, { size: fs, weight: 700, fill: INK }).setAttribute('data-tick', '1'); const vt = el('g', { opacity: 0 }, sv), bwv = Math.max(20, String(q.v).length * 8 + 10); el('rect', { x: X(q) + nw / 2 - bwv / 2 - 2, y: Y(q) - nh / 2 - 11, width: bwv, height: 20, rx: 10, fill: ACC }, vt); txt(vt, String(q.v), X(q) + nw / 2 - 2, Y(q) - nh / 2 + 4, { size: 12, weight: 700, fill: '#fff' }).setAttribute('data-tick', '1'); el('animate', { attributeName: 'opacity', values: '0;0;1;1', keyTimes: `0;${T(tr[q.id])};${(+T(tr[q.id]) + .01).toFixed(4)};1`, dur: dur + 's', fill: 'freeze' }, vt); });
    const rule = { fib: 'fib(n) = fib(n−1) + fib(n−2)，fib(0)=0、fib(1)=1', fact: 'fact(n) = n × fact(n−1)，fact(1)=1', sum: 'sum(n) = n + sum(n−1)，sum(0)=0', pow: `pow(${base},n) = ${base} × pow(${base},n−1)，pow(${base},0)=1` }[F]; txt(sv, rule, W / 2, 22, { size: ph ? 14 : 16, weight: 700, fill: INK, k: 'rc:r' });
    const ny = 60 + md * rh + 52, dupN = F === 'fib' ? nodes.length - (n + 1) : 0; txt(sv, p.note || (F === 'fib' ? `共呼叫 ${nodes.length} 次；紅虛線＝重複算過的子問題 → 記下來（記憶化）只要 ${n + 1} 次` : `一路呼叫到底（${nodes.length} 層），再一層層把答案帶回來：${ans}`), W / 2, ny, { size: ph ? 13 : 15, fill: SUB, k: 'rc:nt' });
    const FW = Math.max(W + 24, Math.min(ph ? aw - 30 : 900, 15 * [...String(p.note || (F === 'fib' ? '共呼叫 15 次；紅虛線＝重複算過的子問題 → 記下來（記憶化）只要 6 次' : '一路呼叫到底（10 層），再一層層把答案帶回來：1000'))].length)); sv.setAttribute('data-fixed', `${W / 2 - FW / 2} 0 ${FW} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- complex：複數平面。以前用 forces 或 plot 湊箭頭，乘法「角度相加、長度相乘」看不出來；
     → 引擎畫實軸／虛軸、z₁ z₂ 向量；add：平行四邊形把 z₂ 平移接到 z₁ 頭上；mul：z₁ 旋轉 arg z₂、伸縮 |z₂| 倍，
       角度弧同步長出；也標出 a+bi 與極式 r∠θ ---------- */
  R.complex = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, pc = v => { if (Array.isArray(v)) return [num(v[0]), num(v[1])]; if (v && typeof v === 'object') return v.r != null ? [num(v.r) * Math.cos(num(v.theta || v.deg || 0) * Math.PI / 180), num(v.r) * Math.sin(num(v.theta || v.deg || 0) * Math.PI / 180)] : [num(v.re || v.a || 0), num(v.im || v.b || 0)];
      const s = String(v == null ? '' : v).replace(/\s/g, '').replace(/[−–]/g, '-').replace(/j/g, 'i'); if (!s) return null; let m = s.match(/^([+-]?[\d.]+)?([+-][\d.]*)i$/); if (m) return [num(m[1] || 0), m[2] === '+' ? 1 : m[2] === '-' ? -1 : num(m[2])]; m = s.match(/^([+-]?[\d.]*)i$/); if (m) return [0, m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : num(m[1])]; return [num(s), 0]; };
    const z1 = pc(p.z1 || p.a || (p.items || [])[0] || '3+1i') || [3, 1], z2 = pc(p.z2 || p.b || (p.items || [])[1] || '1+2i') || [1, 2], op = /mul|乘|times|product|×/.test(String(p.op || p.mode || p.as || '')) ? 'mul' : /add|加|sum|\+/.test(String(p.op || p.mode || p.as || '')) ? 'add' : 'mul';
    const z3 = op === 'mul' ? [z1[0] * z2[0] - z1[1] * z2[1], z1[0] * z2[1] + z1[1] * z2[0]] : [z1[0] + z2[0], z1[1] + z2[1]], all = [z1, z2, z3, [0, 0], op === 'add' ? [z1[0] + z2[0], z1[1] + z2[1]] : [0, 0]], xl = Math.min(...all.map(z => z[0])) - .9, xh = Math.max(...all.map(z => z[0])) + .9, yl = Math.min(...all.map(z => z[1])) - .9, yh = Math.max(...all.map(z => z[1])) + .9, Wd = Math.min(ph ? aw - 60 : 460, 480), Hm = ph ? 420 : 340, S = Math.min(Wd / (xh - xl), Hm / (yh - yl)), ox = 10 + (0 - xl) * S, oy = 40 + yh * S, X = x => ox + x * S, Y = y => oy - y * S, dur = +(p.dur || 4), R0 = Math.max(xh, -xl, yh, -yl), Wp = (xh - xl) * S, Hp = (yh - yl) * S;
    const step = R0 > 8 ? 2 : 1; for (let k = Math.ceil(xl); k <= xh; k += step) if (k) el('line', { x1: X(k), x2: X(k), y1: Y(yl), y2: Y(yh), stroke: '#ececf1', 'stroke-width': 1 }, sv); for (let k = Math.ceil(yl); k <= yh; k += step) if (k) el('line', { x1: X(xl), x2: X(xh), y1: Y(k), y2: Y(k), stroke: '#ececf1', 'stroke-width': 1 }, sv);
    el('path', { d: `M${X(xl)},${oy} H${X(xh) + 8}`, stroke: INK, 'stroke-width': 1.5, 'marker-end': marker(sv, INK), 'data-k': 'cx:re' }, sv); el('path', { d: `M${ox},${Y(yl)} V${Y(yh) - 8}`, stroke: INK, 'stroke-width': 1.5, 'marker-end': marker(sv, INK), 'data-k': 'cx:im' }, sv); txt(sv, '實部 Re', X(xh), oy + 22, { anchor: 'end', size: 13, fill: SUB, k: 'cx:rl' }); txt(sv, '虛部 Im', ox - 8, Y(yh) + 4, { anchor: 'end', size: 13, fill: SUB, k: 'cx:il' });
    const fmt = z => { const r = v => (+v.toFixed(2)).toString().replace('-', '−'); return z[1] ? `${z[0] ? r(z[0]) : ''}${z[0] ? (z[1] < 0 ? ' − ' : ' + ') : z[1] < 0 ? '−' : ''}${Math.abs(z[1]) === 1 ? '' : r(Math.abs(z[1]))}i` : r(z[0]); }, pol = z => `${(+Math.hypot(...z).toFixed(2))}∠${Math.round(Math.atan2(z[1], z[0]) * 180 / Math.PI)}°`;
    const vec = (z, c, k, from, begin, lab) => { const f = from || [0, 0], a = el('path', { d: `M${X(f[0]).toFixed(1)},${Y(f[1]).toFixed(1)} L${X(f[0] + z[0]).toFixed(1)},${Y(f[1] + z[1]).toFixed(1)}`, stroke: c, 'stroke-width': 3.4, 'marker-end': marker(sv, c), fill: 'none', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': begin != null ? 1 : 0, 'data-k': k }, sv); if (begin != null) el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, begin: begin + 's', dur: '.8s', fill: 'freeze' }, a); return a; };
    const lab = (z, c, s, k) => { const ang = Math.atan2(z[1], z[0]), tx = X(z[0]) + Math.cos(ang) * 16, ty = Y(z[1]) - Math.sin(ang) * 16 + 5; txt(sv, s, tx, ty, { anchor: Math.cos(ang) > .3 ? 'start' : Math.cos(ang) < -.3 ? 'end' : 'middle', size: 15, weight: 700, fill: c, k }); };
    vec(z1, '#2f6fd6', 'cx:z1', null, 0); lab(z1, '#2f6fd6', 'z₁', 'cx:l1'); vec(z2, '#2e9d55', 'cx:z2', null, .5); lab(z2, '#2e9d55', 'z₂', 'cx:l2');
    const arc = (r, a0, a1, c, k, begin) => { const pts = []; for (let i = 0; i <= 30; i++) { const a = a0 + (a1 - a0) * i / 30; pts.push(`${(ox + r * Math.cos(a)).toFixed(1)},${(oy - r * Math.sin(a)).toFixed(1)}`); } const pa = el('path', { d: 'M' + pts.join(' L'), stroke: c, 'stroke-width': 2.4, fill: 'none', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'data-k': k }, sv); el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, begin: begin + 's', dur: '.9s', fill: 'freeze' }, pa); };
    const a1 = Math.atan2(z1[1], z1[0]), a2 = Math.atan2(z2[1], z2[0]);
    if (op === 'add') { const sh = vec(z2, '#2e9d55', 'cx:z2s', z1, 1.3); sh.setAttribute('stroke-dasharray', '1'); sh.setAttribute('opacity', .55); const pg = el('path', { d: `M${X(z2[0])},${Y(z2[1])} L${X(z3[0])},${Y(z3[1])}`, stroke: '#2f6fd6', 'stroke-width': 1.6, 'stroke-dasharray': '5 4', fill: 'none', opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: .6, begin: '1.9s', dur: '.5s', fill: 'freeze' }, pg); }
    else { arc(30, 0, a2, '#2e9d55', 'cx:a2', 1.2); arc(46, 0, a1, '#2f6fd6', 'cx:a1', .9); arc(62, a1, a1 + a2, ACC, 'cx:a3', 2.1);
      /* z₁ 旋轉＋伸縮成 z₃ */ const gh = el('path', { d: `M${ox},${oy} L${X(z1[0])},${Y(z1[1])}`, stroke: ACC, 'stroke-width': 2, 'stroke-dasharray': '6 4', fill: 'none', opacity: 0 }, sv); const vs = [], K = 24; for (let i = 0; i <= K; i++) { const t = i / K, r = Math.hypot(...z1) * Math.pow(Math.hypot(...z2), t), a = a1 + a2 * t; vs.push(`M${ox},${oy} L${(ox + r * S * Math.cos(a)).toFixed(1)},${(oy - r * S * Math.sin(a)).toFixed(1)}`); }
      el('animate', { attributeName: 'd', values: vs.join(';'), begin: '2s', dur: '1.6s', fill: 'freeze' }, gh); el('animate', { attributeName: 'opacity', from: 0, to: .8, begin: '2s', dur: '.2s', fill: 'freeze' }, gh); }
    vec(z3, ACC, 'cx:z3', null, op === 'add' ? 2.2 : 3.4); lab(z3, ACC, op === 'add' ? 'z₁ + z₂' : 'z₁ · z₂', 'cx:l3');
    const iy = 40 + Hp + 34, mid = 10 + Wp / 2, rows = [['z₁', z1, '#2f6fd6'], ['z₂', z2, '#2e9d55'], [op === 'add' ? 'z₁ + z₂' : 'z₁ · z₂', z3, ACC]]; rows.forEach(([n, z, c], i) => txt(sv, `${n} = ${fmt(z)}　= ${pol(z)}`, mid, iy + i * 24, { size: ph ? 14 : 16, weight: 700, fill: c, k: 'cx:r' + i }));
    txt(sv, p.note || (op === 'add' ? '加法＝向量頭接尾（實部加實部、虛部加虛部）' : `乘法＝長度相乘（${(+Math.hypot(...z1).toFixed(2))}×${(+Math.hypot(...z2).toFixed(2))}）、角度相加（${Math.round(a1 * 180 / Math.PI)}°+${Math.round(a2 * 180 / Math.PI)}°）`), mid, iy + 78, { size: ph ? 13 : 15, fill: SUB, k: 'cx:nt' });
    const FW = Math.max(Wp + 20, ph ? aw - 60 : 440); sv.setAttribute('data-fixed', `${mid - FW / 2} 0 ${FW} ${iy + 92}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- collision：一維碰撞（動量守恆）。以前只能畫兩個方塊加箭頭，碰後速度常算錯、也不會動；
     → 引擎依質量、初速與恢復係數 e（彈性 1、完全非彈性 0）算碰後速度，兩台車真的開過來、撞、彈開或黏在一起，
       速度箭頭跟著變；下面動量長條（前後總和相等）與動能比較 ---------- */
  R.collision = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, m1 = num(p.m1 || 2) || 2, m2 = num(p.m2 || 1) || 1, u1 = num(p.v1 != null ? p.v1 : p.u1 != null ? p.u1 : 3), u2 = num(p.v2 != null ? p.v2 : p.u2 != null ? p.u2 : 0);
    const ty = String(p.type || p.mode || p.as || ''), e = p.e != null ? Math.max(0, Math.min(1, num(p.e))) : /inelastic|perfectly|stick|黏|完全非/.test(ty) ? 0 : 1, P = m1 * u1 + m2 * u2, v1 = (P - m2 * e * (u1 - u2)) / (m1 + m2), v2 = (P + m1 * e * (u1 - u2)) / (m1 + m2);
    const W = Math.min(ph ? aw - 40 : 640, 680), top = 60, trackY = top + 70, dur = +(p.dur || 5), K = 120, kt = Array.from({ length: K + 1 }, (_, i) => (i / K).toFixed(4)).join(';'), bw = m => 46 + 16 * Math.sqrt(m / Math.max(m1, m2)) * 2, w1 = bw(m1), w2 = bw(m2), h1 = 34 + 10 * Math.sqrt(m1 / Math.max(m1, m2)), h2 = 34 + 10 * Math.sqrt(m2 / Math.max(m1, m2));
    /* 運動：碰撞在 t=0.45，模擬座標（公尺）→ 畫面 */ const rel = u1 - u2; if (rel <= 0) { txt(sv, '兩車不會相撞（後車沒有比前車快）', W / 2, 40, { size: 17, fill: '#d1453b' }); return sv; } const tc = .45 * dur, gap0 = rel * tc, xs1 = [], xs2 = [], va = [], vb = [];
    const span = Math.max(Math.abs(u1), Math.abs(u2), Math.abs(v1), Math.abs(v2)) * dur * .8 + gap0, sc = (W - w1 - w2 - 20) / Math.max(1e-6, span), c0 = W * .5 - w1;
    for (let i = 0; i <= K; i++) { const t = i / K * dur, a = t < tc ? u1 * (t - tc) : v1 * (t - tc), b = t < tc ? u2 * (t - tc) : v2 * (t - tc); xs1.push((c0 + a * sc).toFixed(1)); xs2.push((c0 + w1 + b * sc).toFixed(1)); va.push(t < tc ? u1 : v1); vb.push(t < tc ? u2 : v2); }
    const lo = Math.min(...xs1.map(Number)), hi = Math.max(...xs2.map(Number)) + w2, sh = (W - (hi - lo)) / 2 - lo; for (let i = 0; i <= K; i++) { xs1[i] = (+xs1[i] + sh).toFixed(1); xs2[i] = (+xs2[i] + sh).toFixed(1); }
    el('line', { x1: 0, x2: W, y1: trackY, y2: trackY, stroke: INK, 'stroke-width': 2.4 }, sv); for (let x = 0; x <= W; x += 28) el('line', { x1: x, x2: x - 10, y1: trackY, y2: trackY + 10, stroke: '#c4c4cc', 'stroke-width': 1.2 }, sv);
    const car = (xs, w, h, c, lab, vs, k) => { const g = el('g', { transform: `translate(${xs[0]},0)` }, sv), body = el('rect', { x: 0, y: trackY - h - 10, width: w, height: h, rx: 7, fill: c, 'data-k': k }, g); [w * .25, w * .75].forEach(wx => el('circle', { cx: wx, cy: trackY - 6, r: 6, fill: INK }, g)); txt(g, lab, w / 2, trackY - 10 - h / 2 + 6, { size: 15, weight: 700, fill: '#fff' }).setAttribute('data-tick', '1');
      el('animateTransform', { attributeName: 'transform', type: 'translate', values: xs.map(x => x + ',0').join(';'), keyTimes: kt, dur: dur + 's', repeatCount: 'indefinite' }, g);
      /* 速度箭頭（在車上方）：碰前／碰後兩支，用 display 切換 */ const vmax = Math.max(Math.abs(u1), Math.abs(u2), Math.abs(v1), Math.abs(v2), 1e-6); [vs[0], vs[K]].forEach((v, j) => { if (Math.abs(v) < 1e-6) return; const L = 14 + 60 * Math.abs(v) / vmax, a = el('g', {}, g), sx = w / 2 - Math.sign(v) * L / 2; el('path', { d: `M${sx},${trackY - h - 24} h${Math.sign(v) * L}`, stroke: c, 'stroke-width': 3, 'marker-end': marker(sv, c) }, a); const tl = txt(a, (+Math.abs(v).toFixed(2)) + ' m/s', w / 2, trackY - h - 38, { size: 12, weight: 700, fill: c }); tl.setAttribute('data-tick', '1');
        el('animate', { attributeName: 'display', values: j ? 'none;inline' : 'inline;none', keyTimes: `0;${(tc / dur).toFixed(4)}`, dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, a); if (j) a.setAttribute('display', 'none'); }); };
    car(xs1, w1, h1, '#2f6fd6', `${m1} kg`, va, 'cl:a'); car(xs2, w2, h2, '#e0662b', `${m2} kg`, vb, 'cl:b');
    /* 碰撞閃光 */ const fl = el('circle', { cx: 0, cy: trackY - 30, r: 4, fill: 'none', stroke: ACC, 'stroke-width': 3, opacity: 0 }, sv); const cxp = +xs1[Math.round(K * .45)] + w1; fl.setAttribute('cx', cxp); el('animate', { attributeName: 'r', values: '4;4;30;30', keyTimes: `0;${(.45).toFixed(3)};.55;1`, dur: dur + 's', repeatCount: 'indefinite' }, fl); el('animate', { attributeName: 'opacity', values: '0;0;.9;0;0', keyTimes: '0;.449;.46;.56;1', dur: dur + 's', repeatCount: 'indefinite' }, fl);
    const tyN = e === 1 ? '彈性碰撞（e = 1）' : e === 0 ? '完全非彈性碰撞（e = 0，黏在一起）' : `非彈性碰撞（e = ${e}）`; txt(sv, tyN, W / 2, 24, { size: 17, weight: 700, fill: INK, k: 'cl:t' });
    /* 動量、動能表 */ const ry = trackY + 46, r2 = v => (+v.toFixed(2)).toString().replace('-', '−'), K0 = .5 * m1 * u1 * u1 + .5 * m2 * u2 * u2, K1 = .5 * m1 * v1 * v1 + .5 * m2 * v2 * v2, cw = Math.min(W / 2 - 10, 280);
    [['碰前', u1, u2, K0, 0], ['碰後', v1, v2, K1, 1]].forEach(([nm, a, b, Ke, j]) => { const x = j ? W / 2 + 10 : W / 2 - 10 - cw; el('rect', { x, y: ry, width: cw, height: 96, rx: 10, fill: soft(j ? ACC : '#2f6fd6', .07), stroke: '#dcdce4', 'stroke-width': 1 }, sv);
      txt(sv, nm, x + 14, ry + 24, { anchor: 'start', size: 15, weight: 700, fill: INK, k: 'cl:h' + j }); txt(sv, `v₁ = ${r2(a)}　v₂ = ${r2(b)} m/s`, x + 14, ry + 48, { anchor: 'start', size: 14, fill: INK, k: 'cl:v' + j }); txt(sv, `p = ${r2(m1 * a)} + ${m2 * b < 0 ? '(' + r2(m2 * b) + ')' : r2(m2 * b)} = ${r2(m1 * a + m2 * b)}`, x + 14, ry + 68, { anchor: 'start', size: 14, weight: 700, fill: '#2e9d55', k: 'cl:p' + j }); txt(sv, `動能 = ${r2(Ke)} J`, x + 14, ry + 88, { anchor: 'start', size: 14, fill: j && K1 < K0 - 1e-6 ? '#d1453b' : SUB, k: 'cl:k' + j }); });
    const ny = ry + 124; txt(sv, p.note || `動量守恆：前後總動量都是 ${r2(P)} kg·m/s` + (K1 < K0 - 1e-6 ? `；動能少了 ${r2(K0 - K1)} J（變成熱、聲音、形變）` : '；彈性碰撞動能也守恆'), W / 2, ny, { size: ph ? 13 : 15, fill: SUB, k: 'cl:nt' });
    sv.setAttribute('data-fixed', `-10 0 ${W + 20} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- circular：等速圓周運動。以前用 forces 畫靜態箭頭，看不出「速度一直轉向、加速度永遠指向圓心」；
     → 物體真的繞圈，速度箭頭（切線）與向心加速度箭頭（指向圓心）跟著轉，掃過的角度 θ＝ωt 同步長出；
       旁邊列 v＝rω、a＝v²/r、F＝mv²/r 與週期 T（引擎算） ---------- */
  R.circular = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, r = num(p.r || p.radius || 2) || 2, m = num(p.m || p.mass || 1) || 1; let v = p.v != null ? num(p.v) : null, Tp = p.T != null ? num(p.T) : p.period != null ? num(p.period) : null, w = p.omega != null ? num(p.omega) : null;
    if (w == null) w = v != null ? v / r : Tp ? 2 * Math.PI / Tp : Math.PI / 2; if (!isFinite(w) || Math.abs(w) < 1e-9) w = Math.PI / 2;   /* v＝0 或 T＝0：週期會變無限大，改用預設轉速 */ v = w * r; Tp = 2 * Math.PI / w; const a = v * v / r, F = m * a, R0 = ph ? Math.min(140, (aw - 80) / 2) : 150, cx = R0 + 40, cy = 50 + R0, dur = +(p.dur || Math.max(3, Math.min(8, Tp))), K = 72;
    el('circle', { cx, cy, r: R0, fill: 'none', stroke: '#c8c8d2', 'stroke-width': 2, 'stroke-dasharray': '6 5' }, sv); el('circle', { cx, cy, r: 4.5, fill: INK }, sv); txt(sv, '圓心', cx, cy + 22, { size: 13, fill: SUB, k: 'cc:o' });
    const kt = Array.from({ length: K + 1 }, (_, i) => (i / K).toFixed(4)).join(';'), ang = i => -2 * Math.PI * i / K, px = i => cx + R0 * Math.cos(ang(i)), py = i => cy + R0 * Math.sin(ang(i));
    const sweep = el('path', { fill: soft(ACC, .16), stroke: 'none' }, sv); const sw = []; for (let i = 0; i <= K; i++) { const large = i > K / 2 ? 1 : 0; sw.push(i ? `M${cx},${cy} L${cx + R0 * .42},${cy} A${R0 * .42},${R0 * .42} 0 ${large} 0 ${(cx + R0 * .42 * Math.cos(ang(i))).toFixed(1)},${(cy + R0 * .42 * Math.sin(ang(i))).toFixed(1)} Z` : `M${cx},${cy} Z`); } el('animate', { attributeName: 'd', values: sw.join(';'), keyTimes: kt, dur: dur + 's', repeatCount: 'indefinite' }, sweep);
    const rad = el('line', { x1: cx, y1: cy, stroke: SUB, 'stroke-width': 1.6 }, sv); el('animate', { attributeName: 'x2', values: Array.from({ length: K + 1 }, (_, i) => px(i).toFixed(1)).join(';'), keyTimes: kt, dur: dur + 's', repeatCount: 'indefinite' }, rad); el('animate', { attributeName: 'y2', values: Array.from({ length: K + 1 }, (_, i) => py(i).toFixed(1)).join(';'), keyTimes: kt, dur: dur + 's', repeatCount: 'indefinite' }, rad);
    /* 物體＋兩支箭頭：放在一個 g 裡，用 rotate 讓它整組繞圓心轉（箭頭方向自然跟著轉） */ const g = el('g', {}, sv); el('animateTransform', { attributeName: 'transform', type: 'rotate', values: `0 ${cx} ${cy};-360 ${cx} ${cy}`, dur: dur + 's', repeatCount: 'indefinite' }, g);
    const Lv = 70, La = 54; el('path', { d: `M${cx + R0},${cy} V${cy - Lv}`, stroke: '#2f6fd6', 'stroke-width': 3.6, 'marker-end': marker(sv, '#2f6fd6'), 'data-k': 'cc:v' }, g); el('path', { d: `M${cx + R0 - 12},${cy} H${cx + R0 - 12 - La}`, stroke: '#d1453b', 'stroke-width': 3.6, 'marker-end': marker(sv, '#d1453b'), 'data-k': 'cc:a' }, g); el('circle', { cx: cx + R0, cy, r: 13, fill: ACC, stroke: '#fff', 'stroke-width': 2.4, 'data-k': 'cc:b' }, g);
    const lx = ph ? 10 : cx + R0 + 70, ly = ph ? cy + R0 + 44 : 70, r2 = q => (+q.toFixed(2)).toString(); const rows = [['速度 v（切線方向）', `v = rω = ${r2(r)}×${r2(w)} = ${r2(v)} m/s`, '#2f6fd6'], ['向心加速度 a（指向圓心）', `a = v²/r = ${r2(a)} m/s²`, '#d1453b'], ['向心力', `F = mv²/r = ${r2(F)} N`, INK], ['週期', `T = 2π/ω = ${r2(Tp)} s`, SUB]];
    rows.forEach(([h, f, c], i) => { txt(sv, h, lx, ly + i * (ph ? 44 : 52), { anchor: 'start', size: ph ? 13 : 14, weight: 700, fill: c, k: 'cc:h' + i }); txt(sv, f, lx, ly + i * (ph ? 44 : 52) + 22, { anchor: 'start', size: ph ? 15 : 16, fill: INK, k: 'cc:f' + i }); });
    const ny = ph ? ly + 4 * 44 + 10 : cy + R0 + 40; txt(sv, p.note || '速率不變，但方向一直在變 → 一直有加速度，而且永遠指向圓心', ph ? (aw - 40) / 2 : (lx + 260) / 2, ny, { size: ph ? 13 : 15, fill: SUB, k: 'cc:nt' });
    sv.setAttribute('data-fixed', `0 0 ${ph ? aw - 40 : lx + 300} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- incline：斜面。forces 只能畫靜態受力圖，看不出重力怎麼拆、會不會滑、滑多快；
     → 引擎依角度 θ、摩擦係數 μ 判斷靜止或下滑，算 a＝g(sinθ − μcosθ)；重力箭頭先出現、再拆成沿斜面 mg sinθ
       與垂直斜面 mg cosθ 兩支（虛線平行四邊形），正向力、摩擦力接著長出來；會滑的話方塊真的加速滑下 ---------- */
  R.incline = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, th = Math.max(5, Math.min(70, num(p.angle != null ? p.angle : p.theta != null ? p.theta : 30))), mu = Math.max(0, num(p.mu != null ? p.mu : p.friction != null ? p.friction : 0)), m = num(p.m || p.mass || 2) || 2, g = num(p.g || 9.8);
    const t = th * Math.PI / 180, s = Math.sin(t), c = Math.cos(t), slide = Math.tan(t) > mu + 1e-9, a = slide ? g * (s - mu * c) : 0, fr = slide ? mu * m * g * c : m * g * s, Wd = Math.min(ph ? aw - 40 : 600, 640), base = Wd * .86, H = base * Math.tan(t), Hc = Math.min(H, ph ? 260 : 300), sc = Hc / H, B = base * sc, x0 = (Wd - B) / 2, y0 = 60 + Hc;
    el('path', { d: `M${x0},${y0} H${x0 + B} V${y0 - Hc} Z`, fill: soft('#8a8a96', .14), stroke: INK, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'data-k': 'ic:ramp' }, sv); el('path', { d: `M${x0 + 48},${y0} A48,48 0 0 0 ${x0 + 48 * c},${y0 - 48 * s}`, fill: 'none', stroke: ACC, 'stroke-width': 2 }, sv); txt(sv, `θ = ${th}°`, x0 + 60, y0 - 12, { anchor: 'start', size: 15, weight: 700, fill: ACC, k: 'ic:th' });
    /* 方塊放在斜面上 70% 高處；斜面方向單位向量 */ const L = Math.hypot(B, Hc), ux = -c, uy = s, bw = 66, bh = 46, d0 = L * .6, px = x0 + d0 * c, py = y0 - d0 * s, nx = -s, ny = -c, ctr = [px + nx * bh / 2, py + ny * bh / 2], dur = +(p.dur || 6), slideT = .55;
    const blk = el('g', {}, sv); el('rect', { x: -bw / 2, y: -bh / 2, width: bw, height: bh, rx: 6, fill: '#2f6fd6', 'data-k': 'ic:blk', opacity: .88, transform: `translate(${ctr[0].toFixed(1)},${ctr[1].toFixed(1)}) rotate(${-th})` }, blk);
    const fs = 26 + 70 / (m * g) * 1, Lg = Math.min(ph ? 120 : 150, Hc * .62), sc2 = Lg / (m * g), arr = (x, y, dx, dy, col, k, begin, dash) => { const pth = el('path', { d: `M${x.toFixed(1)},${y.toFixed(1)} l${dx.toFixed(1)},${dy.toFixed(1)}`, stroke: col, 'stroke-width': dash ? 2 : 3.4, 'stroke-dasharray': dash ? '6 4' : null, 'marker-end': dash ? null : marker(sv, col), fill: 'none', opacity: 0, 'data-k': k }, blk); if (!dash) pth.removeAttribute('stroke-dasharray'); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: begin + 's', dur: '.4s', fill: 'freeze' }, pth); return pth; };
    const lab = (x, y, s2, col, k, begin, anc) => { const q = txt(blk, s2, x, y, { anchor: anc || 'start', size: 14, weight: 700, fill: col }); q.setAttribute('data-tick', '1'); q.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: begin + 's', dur: '.4s', fill: 'freeze' }, q); };
    const [cx, cy] = ctr, mg = m * g * sc2, par = m * g * s * sc2, per = m * g * c * sc2;
    arr(cx, cy, 0, mg, '#d1453b', 'ic:mg', .3); lab(cx - 8, cy + mg + 16, `mg = ${(+(m * g).toFixed(1))} N`, '#d1453b', 'ic:mgl', .3, 'end');
    arr(cx, cy, ux * par, uy * par, '#e0662b', 'ic:par', 1.1); arr(cx, cy, -nx * per, -ny * per, '#8b4fc9', 'ic:per', 1.1); arr(cx + ux * par, cy + uy * par, -nx * per, -ny * per, '#999', 'ic:d1', 1.3, 1); arr(cx - nx * per, cy - ny * per, ux * par, uy * par, '#999', 'ic:d2', 1.3, 1);
    lab(cx + ux * (par + 12), cy + uy * (par + 12) + 5, `mg sinθ = ${(+(m * g * s).toFixed(1))}`, '#e0662b', 'ic:parl', 1.1, 'end'); lab(cx - nx * per + 10, cy - ny * per + 18, `mg cosθ = ${(+(m * g * c).toFixed(1))}`, '#8b4fc9', 'ic:perl', 1.1);
    arr(cx, cy, nx * per, ny * per, '#2e9d55', 'ic:N', 2); lab(cx + nx * per + 10, cy + ny * per + 2, `N = ${(+(m * g * c).toFixed(1))}`, '#2e9d55', 'ic:Nl', 2);
    if (fr > 1e-6) { const fl = fr * sc2, bx0 = cx - nx * bh / 2 - ux * bw / 2, by0 = cy - ny * bh / 2 - uy * bw / 2; arr(bx0, by0, -ux * fl, -uy * fl, '#1aa3a3', 'ic:f', 2.6); lab(bx0 - ux * (fl + 6) + nx * 24, by0 - uy * (fl + 6) + ny * 24, `f = ${(+fr.toFixed(1))}${slide ? '（動摩擦）' : '（靜摩擦）'}`, '#1aa3a3', 'ic:fl', 2.6, 'start'); }
    if (slide) { /* 下滑：s = ½at²（畫面上限到底） */ const K = 40, dist = d0 - bw * .6, ks = [], vs = []; for (let i = 0; i <= K; i++) { const u = i / K, dd = dist * u * u; ks.push(u.toFixed(3)); vs.push(`${(ux * dd).toFixed(1)},${(uy * dd).toFixed(1)}`); } blk.setAttribute('transform', 'translate(0,0)'); el('animateTransform', { attributeName: 'transform', type: 'translate', values: vs.join(';'), keyTimes: ks.join(';'), begin: '3.4s', dur: Math.sqrt(2 * dist / sc / Math.max(a, .3)) .toFixed(2) + 's', fill: 'freeze' }, blk); }
    const iy = y0 + 46; txt(sv, slide ? `tanθ = ${(+Math.tan(t).toFixed(2))} > μ = ${mu} → 會滑下　m = ${m} kg　a = g(sinθ − μcosθ) = ${(+a.toFixed(2))} m/s²` : `tanθ = ${(+Math.tan(t).toFixed(2))} ≤ μ = ${mu} → 靜止（m = ${m} kg，靜摩擦剛好抵銷 mg sinθ）`, Wd / 2, iy, { size: ph ? 13 : 16, weight: 700, fill: slide ? '#d1453b' : '#2e9d55', k: 'ic:res' });
    txt(sv, p.note || '重力拆成「沿斜面」和「垂直斜面」：垂直的被正向力抵銷，沿斜面的決定會不會滑', Wd / 2, iy + 28, { size: ph ? 12 : 14, fill: SUB, k: 'ic:nt' }); sv.setAttribute('data-fixed', `-10 0 ${Wd + 20} ${iy + 40}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- equilibrium：化學平衡與勒沙特列。以前用 plot 手畫濃度曲線，形狀與「往哪邊移」常錯；
     → 引擎照反應式（係數）用質量作用定律真的積分濃度隨時間變化，到平衡後在中途「加入／移走」某物質，
       曲線跳一下再重新達到平衡；自動判斷往右或往左移，並標 Q 與 K ---------- */
  R.equilibrium = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, eq = String(p.eq || p.reaction || p.equation || p.formula || 'N2 + 3H2 ⇌ 2NH3'), sides = eq.split(/⇌|<=>|<->|⇄|=|→|->/);
    const prs = s => (s || '').split('+').map(t => t.trim()).filter(Boolean).map(t => { const m = t.match(/^(\d*)\s*(.+)$/); return { n: +(m[1] || 1), f: m[2].trim() }; }), Rs = prs(sides[0]), Ps = prs(sides[1]); if (!Rs.length || !Ps.length) { txt(sv, '反應式看不懂：' + eq, 10, 30, { anchor: 'start', size: 16, fill: '#d1453b' }); return sv; }
    const sp = Rs.map(x => ({ ...x, r: 1 })).concat(Ps.map(x => ({ ...x, r: 0 }))), K = num(p.K != null ? p.K : p.k != null ? p.k : 4) || 4, kf = 1, kr = kf / K, c0 = sp.map((s, i) => { const v = p.init && (p.init[s.f] != null ? p.init[s.f] : Array.isArray(p.init) ? p.init[i] : null); return v != null ? num(v) : s.r ? 1 : 0; });
    let dist = p.add || p.disturb || p.change || p.stress; if (dist === undefined && !p.remove) dist = { [Rs[0].f]: .6 }; const dq = {}; if (dist && typeof dist === 'object') Object.entries(dist).forEach(([k, v]) => { const i = sp.findIndex(s => s.f === k); if (i >= 0) dq[i] = num(v); }); if (p.remove && typeof p.remove === 'object') Object.entries(p.remove).forEach(([k, v]) => { const i = sp.findIndex(s => s.f === k); if (i >= 0) dq[i] = -Math.abs(num(v)); });
    const sub = s => s.replace(/(\d+)/g, d => d.split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('')), nm = s => sub(s.f), Tt = 20, N = 800, dt = Tt / N, td = Tt * .5, cs = [c0.slice()], rate = c => kf * Rs.reduce((q, s, i) => q * Math.pow(Math.max(0, c[i]), s.n), 1) - kr * Ps.reduce((q, s, i) => q * Math.pow(Math.max(0, c[Rs.length + i]), s.n), 1);
    let c = c0.slice(), Qb = 0, Qa = 0; for (let k = 1; k <= N; k++) { const t = k * dt; if (Math.abs(t - td) < dt / 2) { const Qf = c2 => Ps.reduce((q, s, i) => q * Math.pow(c2[Rs.length + i], s.n), 1) / Rs.reduce((q, s, i) => q * Math.pow(c2[i], s.n), 1); Qb = Qf(c); Object.entries(dq).forEach(([i, v]) => c[i] = Math.max(0, c[i] + v)); Qa = Qf(c); } for (let sub2 = 0; sub2 < 4; sub2++) { const r = rate(c), h = dt / 4; sp.forEach((s, i) => { c[i] = Math.max(0, c[i] + (s.r ? -1 : 1) * s.n * r * h); }); } cs.push(c.slice()); }
    const W = Math.min(ph ? aw - 200 : 560, 600), H = ph ? 220 : 260, top = 50, cmax = (() => { const m0 = Math.max(...cs.flat()) * 1.05 || 1, st0 = m0 / 4, mg = Math.pow(10, Math.floor(Math.log10(st0))), st = [1, 2, 2.5, 5, 10].map(q => q * mg).find(q => q >= st0); return st * 4; })(), X = t => t / Tt * W, Y = v => top + (1 - v / cmax) * H, dur = +(p.dur || 5), cols = ['#2f6fd6', '#2e9d55', '#e0662b', '#8b4fc9', '#1aa3a3'];
    for (let k = 0; k <= 4; k++) { const y = top + H * k / 4; el('line', { x1: 0, x2: W, y1: y, y2: y, stroke: '#ececf1', 'stroke-width': 1 }, sv); txt(sv, (+(cmax * (1 - k / 4)).toFixed(2)).toString(), -8, y + 5, { anchor: 'end', size: 12, fill: SUB, k: 'eq:y' + k }); }
    el('path', { d: `M0,${top + H} H${W + 8}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK) }, sv); el('path', { d: `M0,${top + H} V${top - 8}`, stroke: INK, 'stroke-width': 1.3, 'marker-end': marker(sv, INK) }, sv); txt(sv, '濃度 (M)', 6, top - 14, { anchor: 'start', size: 13, weight: 700, fill: INK, k: 'eq:yl' }); txt(sv, '時間', W, top + H + 22, { anchor: 'end', size: 13, fill: SUB, k: 'eq:xl' });
    const any = Object.keys(dq).length; if (any) { el('line', { x1: X(td), x2: X(td), y1: top, y2: top + H, stroke: ACC, 'stroke-width': 1.6, 'stroke-dasharray': '5 4' }, sv); const di = +Object.keys(dq)[0], dv = dq[di]; txt(sv, (dv > 0 ? '加入 ' : '移走 ') + nm(sp[di]), X(td) + 6, top + 14, { anchor: 'start', size: 14, weight: 700, fill: ACC, k: 'eq:dl' }); }
    const ends = []; sp.forEach((s, i) => { let d = ''; cs.forEach((cc, k) => { d += (k ? 'L' : 'M') + X(k * dt).toFixed(1) + ',' + Y(cc[i]).toFixed(1); }); const pl = el('path', { d, fill: 'none', stroke: cols[i % cols.length], 'stroke-width': 3, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'data-k': 'eq:c' + i }, sv); el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, dur: dur + 's', fill: 'freeze' }, pl); ends.push([Y(cs[N][i]), i]); });
    ends.sort((a, b) => a[0] - b[0]); let ly = -1e9; ends.forEach(([y, i]) => { const yy = Math.max(y + 5, ly + 18); ly = yy; const t = txt(sv, '[' + nm(sp[i]) + ']', W + 12, yy, { anchor: 'start', size: 14, weight: 700, fill: cols[i % cols.length] }); t.setAttribute('data-tick', '1'); t.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: dur * .9 + 's', dur: '.4s', fill: 'freeze' }, t); });
    const eqs = Rs.map(s => (s.n > 1 ? s.n : '') + sub(s.f)).join(' + ') + ' ⇌ ' + Ps.map(s => (s.n > 1 ? s.n : '') + sub(s.f)).join(' + '); txt(sv, eqs + `　K = ${K}`, W / 2, 22, { size: 18, weight: 700, fill: INK, k: 'eq:t' });
    const iy = top + H + 52, dir = Qa < K - 1e-9 ? '右（生成更多產物）' : Qa > K + 1e-9 ? '左（生成更多反應物）' : '不移動'; if (any) { txt(sv, `擾動後 Q = ${(+Qa.toPrecision(3))} ${Qa < K ? '<' : Qa > K ? '>' : '='} K = ${K} → 平衡往${dir}`, W / 2, iy, { size: ph ? 13 : 16, weight: 700, fill: ACC, k: 'eq:q' }); }
    txt(sv, p.note || (ph ? '被打擾後，往「抵銷這個改變」的方向移動' : '平衡時正逆反應速率相等，濃度不再變；被打擾後會往「抵銷這個改變」的方向移動（勒沙特列）'), W / 2, iy + 26, { size: ph ? 12 : 14, fill: SUB, k: 'eq:nt' }); sv.setAttribute('data-fixed', `-50 0 ${W + 120} ${iy + 40}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- interest：單利 vs 複利（指數成長）。以前用 bars 手填每年金額，常算錯也看不出「利滾利」；
     → 引擎逐年算單利與複利（可設每年複利次數），長條逐年長高，複利長條上半段用另一色標出「利息生的利息」；
       旁邊列公式 A = P(1+r/n)^(nt) 與最後差多少、翻倍需要幾年（72 法則對照） ---------- */
  R.interest = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, P = num(p.P != null ? p.P : p.principal != null ? p.principal : 10000) || 10000; let r = num(p.r != null ? p.r : p.rate != null ? p.rate : 0.08); if (r > 1) r /= 100; const Y = Math.max(2, Math.min(40, Math.round(num(p.years || p.t || p.n_years || 20)))), n = Math.max(1, Math.round(num(p.n || p.times || 1)));
    const simp = k => P * (1 + r * k), comp = k => P * Math.pow(1 + r / n, n * k), W = Math.min(ph ? aw - 70 : 620, 660), H = ph ? 220 : 260, top = 50, mx = (() => { const st0 = comp(Y) * 1.03 / 4, mg = Math.pow(10, Math.floor(Math.log10(st0))); return [1, 2, 2.5, 5, 10].map(q => q * mg).find(q => q >= st0) * 4; })(), bw = W / (Y + 1), Yp = v => top + H - v / mx * H, dur = +(p.dur || 5), cur = String(p.unit || p.currency || '元'), fm = v => v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? Math.round(v).toLocaleString('en') : (+v.toFixed(0)).toString();
    for (let k = 0; k <= 4; k++) { const v = mx * k / 4, y = Yp(v); el('line', { x1: 0, x2: W, y1: y, y2: y, stroke: '#ececf1', 'stroke-width': 1 }, sv); txt(sv, fm(v), -8, y + 5, { anchor: 'end', size: 12, fill: SUB, k: 'in:y' + k }); }
    el('path', { d: `M0,${top + H} H${W + 6}`, stroke: INK, 'stroke-width': 1.3 }, sv);
    for (let k = 0; k <= Y; k++) { const x = k * bw + bw * .12, w = bw * .76, b0 = Yp(P), bs = Yp(simp(k)), bc = Yp(comp(k)), bg = (k / (Y + 1) * dur * .8).toFixed(2) + 's', grow = (node, y0, y1) => { node.setAttribute('y', top + H); node.setAttribute('height', 0); el('animate', { attributeName: 'y', from: top + H, to: y1, begin: bg, dur: '.5s', fill: 'freeze' }, node); el('animate', { attributeName: 'height', from: 0, to: y0 - y1, begin: bg, dur: '.5s', fill: 'freeze' }, node); };
      grow(el('rect', { x, width: w, rx: 2, fill: soft('#8a8a96', .5) }, sv), top + H, b0); grow(el('rect', { x, width: w, fill: '#2f6fd6' }, sv), b0, bs); if (bc < bs - .5) grow(el('rect', { x, width: w, fill: ACC }, sv), bs, bc);
      if (k % Math.ceil((Y + 1) / (ph ? 6 : 10)) === 0 || k === Y) txt(sv, String(k), x + w / 2, top + H + 18, { size: 12, fill: SUB, k: 'in:x' + k }); }
    /* 單利線（直線）與複利曲線（往上彎） */ let dS = '', dC = ''; for (let k = 0; k <= Y; k++) { const x = k * bw + bw / 2; dS += (k ? 'L' : 'M') + x.toFixed(1) + ',' + Yp(simp(k)).toFixed(1); dC += (k ? 'L' : 'M') + x.toFixed(1) + ',' + Yp(comp(k)).toFixed(1); }
    [[dS, '#2f6fd6', 'in:ls'], [dC, ACC, 'in:lc']].forEach(([d, c, k]) => { const pl = el('path', { d, fill: 'none', stroke: c, 'stroke-width': 2.4, 'stroke-dasharray': '1', pathLength: 1, 'stroke-dashoffset': 1, 'data-k': k }, sv); el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, dur: dur * .85 + 's', fill: 'freeze' }, pl); });
    txt(sv, '年', W + 12, top + H + 18, { anchor: 'start', size: 12, fill: SUB, k: 'in:xl' }); txt(sv, `本金 ${fm(P)} ${cur}，年利率 ${+(r * 100).toFixed(2)}%${n > 1 ? `，每年複利 ${n} 次` : ''}，${Y} 年`, W / 2, 22, { size: ph ? 14 : 17, weight: 700, fill: INK, k: 'in:t' });
    const lg = [['本金', soft('#8a8a96', .5)], ['單利的利息', '#2f6fd6'], ['利息再生的利息（複利多出來的）', ACC]]; let lx = 0; const ly = top + H + 56; lg.forEach(([s2, c], i) => { el('rect', { x: lx, y: ly - 11, width: 14, height: 14, rx: 3, fill: c }, sv); txt(sv, s2, lx + 20, ly + 1, { anchor: 'start', size: 13, fill: INK, k: 'in:lg' + i }); lx += 20 + s2.length * 13 + 22; });
    const dbl = Math.log(2) / (n * Math.log(1 + r / n)), iy = ly + 32; txt(sv, `單利 ${fm(simp(Y))}　複利 ${fm(comp(Y))}（A = P(1 + r/n)^(nt)）　多 ${fm(comp(Y) - simp(Y))}`, W / 2, iy, { size: ph ? 13 : 15, weight: 700, fill: ACC, k: 'in:res' });
    if (p.note || r > 0) txt(sv, p.note || `複利翻倍約 ${dbl.toFixed(1)} 年（72 法則：72 ÷ ${+(r * 100).toFixed(2)} ≈ ${(72 / (r * 100)).toFixed(1)} 年）`, W / 2, iy + 24, { size: ph ? 12 : 14, fill: SUB, k: 'in:nt' });
    sv.setAttribute('data-fixed', `-60 0 ${W + 70} ${iy + 38}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- triangle：直角三角形與三角比／畢氏定理。以前用 svg 手畫，邊長比例和角度常對不上、標籤壓線；
     → 引擎由任兩個已知量（兩邊、或一角一邊）解出整個三角形，照真實比例畫；角 θ 的對邊／鄰邊／斜邊自動標，
       sin、cos、tan 輪流亮起（對應的兩條邊同時發亮）；squares:true 在三邊外畫正方形，面積 a²＋b²＝c² ---------- */
  R.triangle = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let a = p.opp != null ? num(p.opp) : p.a != null ? num(p.a) : null, b = p.adj != null ? num(p.adj) : p.b != null ? num(p.b) : null, c = p.hyp != null ? num(p.hyp) : p.c != null ? num(p.c) : null, th = p.angle != null ? num(p.angle) : p.theta != null ? num(p.theta) : null;
    if (th != null) { const t = th * Math.PI / 180; if (c != null) { a = c * Math.sin(t); b = c * Math.cos(t); } else if (b != null) { a = b * Math.tan(t); c = b / Math.cos(t); } else if (a != null) { c = a / Math.sin(t); b = a / Math.tan(t); } else { b = 4; a = b * Math.tan(t); c = b / Math.cos(t); } }
    else { if (a != null && b != null) c = Math.hypot(a, b); else if (a != null && c != null) b = Math.sqrt(Math.max(0, c * c - a * a)); else if (b != null && c != null) a = Math.sqrt(Math.max(0, c * c - b * b)); else { a = 3; b = 4; c = 5; } th = Math.atan2(a, b) * 180 / Math.PI; }
    const sq = !!(p.squares || p.pythagoras || /pyth|畢氏|勾股/.test(String(p.as || p.mode || ''))), r2 = v => (+v.toFixed(2)).toString(), Wd = ph ? aw - 60 : sq ? 420 : 480, Hm = ph ? 260 : 300, S = sq ? Math.min(Wd / (2 * a + b), (Hm + 60) / (a + 2 * b)) : Math.min(Wd / b, Hm / a) * .82;
    const ox = sq ? a * S + 14 : 40, oy = sq ? 24 + (a + b) * S : 40 + a * S, A = [ox, oy], B = [ox + b * S, oy], C = [ox + b * S, oy - a * S]; /* 直角在 B，θ 在 A */
    if (sq) { const sqr = (P, Q, col, k, lab) => { const dx = Q[0] - P[0], dy = Q[1] - P[1], nx = dy, ny = -dx, pts = [P, Q, [Q[0] + nx, Q[1] + ny], [P[0] + nx, P[1] + ny]]; const g = el('path', { d: 'M' + pts.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L') + ' Z', fill: soft(col, .18), stroke: col, 'stroke-width': 2, opacity: 0, 'data-k': k }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: lab[1] + 's', dur: '.6s', fill: 'freeze' }, g); const cx = (pts[0][0] + pts[2][0]) / 2, cy = (pts[0][1] + pts[2][1]) / 2, t = txt(sv, lab[0], cx, cy + 6, { size: 16, weight: 700, fill: col }); t.setAttribute('data-tick', '1'); t.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: lab[1] + 's', dur: '.6s', fill: 'freeze' }, t); };
      sqr(B, A, '#2f6fd6', 'tr:sb', [`b² = ${r2(b * b)}`, .4]); sqr(C, B, '#2e9d55', 'tr:sa', [`a² = ${r2(a * a)}`, 1]); sqr(A, C, ACC, 'tr:sc', [`c² = ${r2(c * c)}`, 1.6]); }
    el('path', { d: `M${A} L${B} L${C} Z`, fill: sq ? '#fff' : soft('#2f6fd6', .06), stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'data-k': 'tr:tri' }, sv); el('path', { d: `M${B[0] - 16},${B[1]} V${B[1] - 16} H${B[0]}`, fill: 'none', stroke: INK, 'stroke-width': 1.6 }, sv);
    const t = th * Math.PI / 180; if (!sq) { el('path', { d: `M${A[0] + 40},${A[1]} A40,40 0 0 0 ${(A[0] + 40 * Math.cos(t)).toFixed(1)},${(A[1] - 40 * Math.sin(t)).toFixed(1)}`, fill: 'none', stroke: ACC, 'stroke-width': 2.4 }, sv); txt(sv, `θ = ${r2(th)}°`, A[0] + 48, A[1] - 12, { anchor: 'start', size: 15, weight: 700, fill: ACC, k: 'tr:th' }); }
    const dur = +(p.dur || 7.5), seg = (P, Q, col, k, on) => { const l = el('line', { x1: P[0], y1: P[1], x2: Q[0], y2: Q[1], stroke: col, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0, 'data-k': k }, sv); if (!sq) el('animate', { attributeName: 'opacity', values: on.join(';'), keyTimes: '0;.333;.667;1', dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, l); return l; };
    if (!sq) { /* 三段：sin（對/斜）、cos（鄰/斜）、tan（對/鄰） */ seg(B, C, '#2e9d55', 'tr:ea', [1, 0, 1, 1].map(String)); seg(A, B, '#2f6fd6', 'tr:eb', [0, 1, 1, 1].map(String)); seg(A, C, '#d1453b', 'tr:ec', [1, 1, 0, 0].map(String)); }
    const lb = (P, Q, s2, col, side, k) => { const mx = (P[0] + Q[0]) / 2, my = (P[1] + Q[1]) / 2, dx = Q[0] - P[0], dy = Q[1] - P[1], L = Math.hypot(dx, dy), nx = dy / L * side, ny = -dx / L * side; txt(sv, s2, mx + nx * 22, my + ny * 22 + 5, { anchor: Math.abs(nx) > .5 ? (nx > 0 ? 'start' : 'end') : 'middle', size: 15, weight: 700, fill: col, k }); };
    if (!sq) { lb(B, C, '對邊 a = ' + r2(a), '#2e9d55', -1, 'tr:la'); lb(A, B, '鄰邊 b = ' + r2(b), '#2f6fd6', -1, 'tr:lb'); lb(A, C, '斜邊 c = ' + r2(c), '#d1453b', 1, 'tr:lc'); } else { txt(sv, `a = ${r2(a)}`, B[0] - 8, (B[1] + C[1]) / 2 + 5, { anchor: 'end', size: 14, weight: 700, fill: '#2e9d55', k: 'tr:la' }); txt(sv, `b = ${r2(b)}`, (A[0] + B[0]) / 2 + 10, B[1] - 10, { size: 14, weight: 700, fill: '#2f6fd6', k: 'tr:lb' }); }
    const iy = sq ? oy + b * S + 36 : oy + 66, cxm = sq ? ((2 * a + b) * S + 28) / 2 : (ox + b * S) / 2;
    if (sq) { const t2 = txt(sv, `a² + b² = ${r2(a * a)} + ${r2(b * b)} = ${r2(a * a + b * b)} = c²`, cxm, iy, { size: ph ? 15 : 18, weight: 700, fill: ACC, k: 'tr:eq' }); t2.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: '2.4s', dur: '.6s', fill: 'freeze' }, t2); }
    else { [[`sin θ = 對邊／斜邊 = ${r2(a)}／${r2(c)} = ${r2(a / c)}`, '#2e9d55'], [`cos θ = 鄰邊／斜邊 = ${r2(b)}／${r2(c)} = ${r2(b / c)}`, '#2f6fd6'], [`tan θ = 對邊／鄰邊 = ${r2(a)}／${r2(b)} = ${r2(a / b)}`, ACC]].forEach(([s2, col], i) => { const q = txt(sv, s2, cxm, iy, { size: ph ? 14 : 17, weight: 700, fill: col }); q.setAttribute('data-tick', '1'); if (i) q.setAttribute('display', 'none'); el('animate', { attributeName: 'display', values: [0, 1, 2, 2].map(j => j === i ? 'inline' : 'none').join(';'), keyTimes: '0;.333;.667;1', dur: dur + 's', repeatCount: 'indefinite', calcMode: 'discrete' }, q); });
      txt(sv, p.note || '對邊、鄰邊是「相對於角 θ」來說的；斜邊永遠是直角對面最長那條', cxm, iy + 28, { size: ph ? 12 : 14, fill: SUB, k: 'tr:nt' }); }
    const FW = Math.max(sq ? (2 * a + b) * S + 40 : ox + b * S + 120, ph ? aw - 40 : 520); sv.setAttribute('data-fixed', `${cxm - FW / 2} 0 ${FW} ${iy + (sq ? 16 : 40)}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- bsearch：二分搜尋（也可對照線性搜尋）。以前只能用 array 靜態畫格子；
     → 引擎自己跑：lo／mid／hi 指標一步步移動，被排除的那一半變灰，比較結果（<、>、=）輪流顯示，
       找到就亮起；下方寫出最多需要 ⌈log₂(n+1)⌉ 步 vs 線性 n 步 ---------- */
  R.bsearch = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let arr = (p.array || p.arr || p.data || p.items || [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]).map(v => typeof v === 'object' ? num(v.value != null ? v.value : v.v) : num(v)).slice(0, ph ? 12 : 16); arr = arr.slice().sort((a, b) => a - b);
    const tg = num(p.target != null ? p.target : p.find != null ? p.find : p.x != null ? p.x : arr[Math.floor(arr.length * .7)]), steps = []; let lo = 0, hi = arr.length - 1, found = -1; while (lo <= hi && steps.length < 12) { const mid = (lo + hi) >> 1, v = arr[mid]; const cmp = v === tg ? '=' : v < tg ? '<' : '>'; steps.push({ lo, hi, mid, cmp }); if (cmp === '=') { found = mid; break; } if (cmp === '<') lo = mid + 1; else hi = mid - 1; }
    const n = arr.length, cw = Math.min(ph ? (aw - 40) / n : 52, 56), W = cw * n, top = 74, ch = 46, S = steps.length, dur = +(p.dur || S * 1.6 + 1.5), T = i => (i / (S + 1)).toFixed(4), kt = []; for (let i = 0; i <= S; i++) kt.push(T(i)); kt.push('1');
    const vals = (f) => { const v = []; for (let i = 0; i <= S; i++) v.push(f(Math.min(i, S - 1), i)); v.push(v[v.length - 1]); return v.join(';'); };
    txt(sv, `在排好序的陣列裡找 ${tg}`, W / 2, 24, { size: 17, weight: 700, fill: INK, k: 'bs:t' });
    arr.forEach((v, i) => { const x = i * cw, r = el('rect', { x: x + 2, y: top, width: cw - 4, height: ch, rx: 7, fill: '#fff', stroke: INK, 'stroke-width': 1.8, 'data-k': 'bs:c' + i }, sv);
      el('animate', { attributeName: 'fill', values: vals((k, raw) => raw === 0 ? '#fff' : (() => { const st = steps[k]; const out = i < st.lo || i > st.hi; return i === found && raw >= S ? soft('#2e9d55', .45) : out ? soft('#8a8a96', .35) : '#fff'; })()), keyTimes: kt.join(';'), dur: dur + 's', fill: 'freeze', calcMode: 'discrete' }, r);
      txt(sv, String(v), x + cw / 2, top + ch / 2 + 6, { size: cw < 40 ? 14 : 17, weight: 700, fill: INK, k: 'bs:v' + i }); txt(sv, String(i), x + cw / 2, top + ch + 18, { size: 11, fill: SUB, k: 'bs:i' + i }); });
    /* 三支指標 */ const ptr = (key, col, lab, dy, off) => { const g = el('g', {}, sv), xs = vals(k => (steps[k][key] * cw + cw / 2 + off).toFixed(1) + ',0'); el('path', { d: `M0,${top - 6 + dy} l-6,-10 h12 z`, fill: col }, g); txt(g, lab, 0, top - 20 + dy, { size: 13, weight: 700, fill: col }).setAttribute('data-tick', '1'); g.setAttribute('transform', `translate(${steps[0][key] * cw + cw / 2 + off},0)`); el('animateTransform', { attributeName: 'transform', type: 'translate', values: xs, keyTimes: kt.join(';'), dur: dur + 's', fill: 'freeze', calcMode: 'discrete' }, g); return g; };
    ptr('lo', '#2f6fd6', 'lo', 0, -Math.min(10, cw * .22)); ptr('hi', '#8b4fc9', 'hi', 0, Math.min(10, cw * .22)); const mg = el('g', {}, sv), mxs = vals(k => (steps[k].mid * cw + cw / 2).toFixed(1) + ',0'); el('path', { d: `M0,${top + ch + 26} l-7,12 h14 z`, fill: ACC }, mg); txt(mg, 'mid', 0, top + ch + 54, { size: 13, weight: 700, fill: ACC }).setAttribute('data-tick', '1'); mg.setAttribute('transform', `translate(${steps[0].mid * cw + cw / 2},0)`); el('animateTransform', { attributeName: 'transform', type: 'translate', values: mxs, keyTimes: kt.join(';'), dur: dur + 's', fill: 'freeze', calcMode: 'discrete' }, mg);
    const iy = top + ch + 84; steps.forEach((st, i) => { const v = arr[st.mid], s2 = `第 ${i + 1} 步：mid = ${st.mid}，${v} ${st.cmp} ${tg}` + (st.cmp === '=' ? ' → 找到了！' : st.cmp === '<' ? ' → 答案在右半，丟掉左半' : ' → 答案在左半，丟掉右半'), q = txt(sv, s2, W / 2, iy, { size: ph ? 14 : 16, weight: 700, fill: st.cmp === '=' ? '#2e9d55' : INK }); q.setAttribute('data-tick', '1'); if (i) q.setAttribute('display', 'none'); const v2 = []; for (let j = 0; j <= S; j++) v2.push(Math.min(j, S - 1) === i ? 'inline' : 'none'); v2.push(i === S - 1 ? 'inline' : 'none'); el('animate', { attributeName: 'display', values: v2.join(';'), keyTimes: kt.join(';'), dur: dur + 's', fill: 'freeze', calcMode: 'discrete' }, q); });
    if (found < 0) { const q = txt(sv, `找不到 ${tg}（lo > hi 就停）`, W / 2, iy + 26, { size: 15, weight: 700, fill: '#d1453b' }); q.setAttribute('data-tick', '1'); q.setAttribute('display', 'none'); el('set', { attributeName: 'display', to: 'inline', begin: (dur * S / (S + 1)).toFixed(2) + 's' }, q); }
    txt(sv, p.note || `每一步砍掉一半：${n} 個最多 ${Math.ceil(Math.log2(n + 1))} 步（線性搜尋最多 ${n} 步）`, W / 2, iy + (found < 0 ? 52 : 28), { size: ph ? 13 : 15, fill: SUB, k: 'bs:nt' });
    const FW = Math.max(W + 20, ph ? aw - 40 : 560); sv.setAttribute('data-fixed', `${W / 2 - FW / 2} 0 ${FW} ${iy + (found < 0 ? 66 : 42)}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- lever：槓桿／力矩。balance 只比總重量，看不出「距離也算」；
     → 引擎把每個物體放在離支點的真實距離上，算各自力矩 τ＝F·d（逆時針正），淨力矩決定翹向哪邊，
       橫桿從水平慢慢轉過去（平衡就保持水平並亮綠）；下方列每個力矩與總和 ---------- */
  R.lever = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, g = num(p.g || 9.8), its = (p.items || p.masses || p.loads || p.weights || [{ m: 4, d: -2 }, { m: 2, d: 3 }]).map((q, i) => Array.isArray(q) ? { m: num(q[0]), d: num(q[1]) } : { m: num(q.m != null ? q.m : q.mass != null ? q.mass : q.w != null ? q.w / g : 1), d: num(q.d != null ? q.d : q.x != null ? q.x : q.pos != null ? q.pos : 0), name: q.name || q.label }).slice(0, 6);
    const tq = its.map(q => -q.m * g * q.d), net = tq.reduce((a, b) => a + b, 0), L = Math.max(...its.map(q => Math.abs(q.d)), 1) * 1.15, W = Math.min(ph ? aw - 40 : 620, 660), S = W / 2 / L, cx = W / 2, cy = 116, dur = +(p.dur || 2.5), bal = Math.abs(net) < 1e-6, ang = bal ? 0 : Math.max(-14, Math.min(14, -net / (Math.max(...tq.map(Math.abs)) || 1) * 10)), cols = ['#2f6fd6', '#e0662b', '#2e9d55', '#8b4fc9', '#1aa3a3', '#d1453b'];
    el('path', { d: `M${cx},${cy + 4} l-22,44 h44 z`, fill: soft('#8a8a96', .35), stroke: INK, 'stroke-width': 2, 'data-k': 'lv:pv' }, sv); el('line', { x1: cx - W / 2, x2: cx + W / 2, y1: cy + 48, y2: cy + 48, stroke: INK, 'stroke-width': 2 }, sv);
    const bm = el('g', {}, sv); el('animateTransform', { attributeName: 'transform', type: 'rotate', values: `0 ${cx} ${cy};0 ${cx} ${cy};${ang} ${cx} ${cy}`, keyTimes: '0;.4;1', dur: dur + 's', fill: 'freeze', calcMode: 'spline', keySplines: '0 0 1 1;.4 0 .2 1' }, bm);
    el('rect', { x: cx - L * S, y: cy - 6, width: 2 * L * S, height: 10, rx: 4, fill: bal ? '#2e9d55' : INK, 'data-k': 'lv:beam' }, bm); for (let d = -Math.floor(L); d <= Math.floor(L); d++) { el('line', { x1: cx + d * S, x2: cx + d * S, y1: cy + 4, y2: cy + 12, stroke: SUB, 'stroke-width': 1.2 }, bm); if (d) { const t = txt(bm, String(Math.abs(d)), cx + d * S, cy + 26, { size: 11, fill: SUB }); t.setAttribute('data-tick', '1'); } }
    const mx = Math.max(...its.map(q => q.m)); its.forEach((q, i) => { const x = cx + q.d * S, s = 26 + 26 * Math.sqrt(q.m / mx), c = cols[i % cols.length]; el('line', { x1: x, x2: x, y1: cy - 6, y2: cy - 14, stroke: c, 'stroke-width': 2 }, bm); el('rect', { x: x - s / 2, y: cy - 14 - s, width: s, height: s, rx: 5, fill: c, 'data-k': 'lv:m' + i }, bm); const t = txt(bm, (+q.m.toFixed(2)) + ' kg', x, cy - 14 - s / 2 + 5, { size: 12, weight: 700, fill: '#fff' }); t.setAttribute('data-tick', '1');
      el('path', { d: `M${x},${cy - 14 - s - 4} v-0`, stroke: 'none' }, bm); });
    const iy = cy + 86, r2 = v => (+v.toFixed(1)).toString().replace('-', '−'); its.forEach((q, i) => { txt(sv, `${q.name ? q.name + '：' : ''}${(+q.m.toFixed(2))} kg × ${g} × ${Math.abs(q.d)} m（${q.d < 0 ? '左' : q.d > 0 ? '右' : '支點上'}）→ ${q.d < 0 ? '逆時針' : q.d > 0 ? '順時針' : '0'} ${r2(Math.abs(tq[i]))} N·m`, cx, iy + i * 24, { size: ph ? 13 : 15, weight: 700, fill: cols[i % cols.length], k: 'lv:r' + i }); });
    const ccw = tq.filter(v => v > 0).reduce((a, b) => a + b, 0), cw2 = -tq.filter(v => v < 0).reduce((a, b) => a + b, 0), ry = iy + its.length * 24 + 12; txt(sv, bal ? `逆時針 ${r2(ccw)} = 順時針 ${r2(cw2)} N·m → 平衡（保持水平）` : `逆時針 ${r2(ccw)} vs 順時針 ${r2(cw2)} N·m → ${net > 0 ? '左邊往下沉（逆時針轉）' : '右邊往下沉（順時針轉）'}`, cx, ry, { size: ph ? 14 : 17, weight: 700, fill: bal ? '#2e9d55' : '#d1453b', k: 'lv:res' });
    txt(sv, p.note || '力矩＝力 × 到支點的距離：輕的東西放遠一點，也能和重的平衡', cx, ry + 26, { size: ph ? 12 : 14, fill: SUB, k: 'lv:nt' }); sv.setAttribute('data-fixed', `-10 0 ${W + 20} ${ry + 40}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- colorwheel：色環與配色。以前只能列色票文字；
     → 引擎畫 12 色相環（由 HSL 算），依 scheme 標出互補／類似／三等分／分裂互補／四方配色，
       連線多邊形轉到指定的基準色，下方給實際色塊（深色模式顏色不反相） ---------- */
  R.colorwheel = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, sc = String(p.scheme || p.harmony || p.mode || p.as || 'complementary').toLowerCase(), base = ((num(p.hue != null ? p.hue : p.base != null ? p.base : 0) % 360) + 360) % 360;
    const S2 = /tri|三/.test(sc) ? 'triadic' : /split|分裂/.test(sc) ? 'split' : /analog|類似|相鄰/.test(sc) ? 'analogous' : /tetra|square|四/.test(sc) ? 'tetradic' : 'complementary', offs = { complementary: [0, 180], triadic: [0, 120, 240], split: [0, 150, 210], analogous: [-30, 0, 30], tetradic: [0, 90, 180, 270] }[S2], nmz = { complementary: '互補色', triadic: '三等分配色', split: '分裂互補', analogous: '類似色', tetradic: '四方配色' }[S2];
    const R1 = ph ? 120 : 140, R0 = R1 * .55, cx = R1 + 30, cy = R1 + 50, dk = document.documentElement.classList.contains('dk'), hsl = (h, s, l) => `hsl(${Math.round(h)},${s}%,${l}%)`, IK = dk ? '#e6e6ea' : INK, SB2 = dk ? '#a0a0aa' : SUB, BG = dk ? '#1c1c1f' : '#fff', pt = (h, r) => [cx + r * Math.cos((h - 90) * Math.PI / 180), cy + r * Math.sin((h - 90) * Math.PI / 180)], dur = +(p.dur || 1.6);
    /* 深色模式整個舞台會反相＋轉色相，色環會失真 → 這張圖加 realc 再反相回來（顏色＝真實色），字和線自己改用淺色 */
    if (dk) sv.classList.add('realc');
    for (let i = 0; i < 12; i++) { const h0 = i * 30 - 15, h1 = i * 30 + 15, [a, b] = [pt(h0, R1), pt(h1, R1)], [c2, d2] = [pt(h1, R0), pt(h0, R0)]; el('path', { d: `M${a} A${R1},${R1} 0 0 1 ${b} L${c2} A${R0},${R0} 0 0 0 ${d2} Z`, fill: hsl(i * 30, 78, 55), stroke: BG, 'stroke-width': 2, 'data-k': 'cw:s' + i }, sv); }
    const hs = offs.map(o => (base + o + 360) % 360), poly = el('path', { d: 'M' + hs.map(h => pt(h, R0 - 6).map(v => v.toFixed(1)).join(',')).join(' L') + (hs.length > 2 ? ' Z' : ''), fill: hs.length > 2 ? (dk ? 'rgba(255,255,255,.08)' : soft('#000', .06)) : 'none', stroke: IK, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'data-k': 'cw:poly' }, sv);
    el('animateTransform', { attributeName: 'transform', type: 'rotate', from: `${-60} ${cx} ${cy}`, to: `0 ${cx} ${cy}`, dur: dur + 's', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.3 0 .2 1' }, poly);
    hs.forEach((h, i) => { const [x, y] = pt(h, (R0 + R1) / 2), m = el('circle', { cx: x, cy: y, r: 12, fill: 'none', stroke: IK, 'stroke-width': 3, opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (dur * .7 + i * .15).toFixed(2) + 's', dur: '.3s', fill: 'freeze' }, m); });
    txt(sv, nmz, cx, cy - R1 - 20, { size: 18, weight: 700, fill: IK, k: 'cw:n' });
    /* 色塊 */ const bx = ph ? 20 : cx + R1 + 50, by = ph ? cy + R1 + 30 : cy - 60, bw = ph ? (aw - 80) / hs.length : 70; hs.forEach((h, i) => { const x = bx + i * (bw + 8), r = el('rect', { x, y: by, width: bw, height: 70, rx: 10, fill: hsl(h, 78, 55), opacity: 0, 'data-k': 'cw:b' + i }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (dur * .7 + i * .15).toFixed(2) + 's', dur: '.3s', fill: 'freeze' }, r); txt(sv, `${Math.round(h)}°`, x + bw / 2, by + 92, { size: 13, fill: SB2, k: 'cw:h' + i }); });
    const tip = { complementary: '對比最強、最醒目；大面積用一色、另一色點綴', triadic: '活潑又平衡；選一色當主角，其他兩色少量', split: '有對比但比互補柔和，新手最不容易失敗', analogous: '和諧、柔和，像自然界的漸層', tetradic: '色彩最豐富，要分主次才不會亂' }[S2], ty = ph ? by + 120 : by + 130;
    txt(sv, p.note || tip, ph ? (aw - 40) / 2 : bx, ty, { anchor: ph ? 'middle' : 'start', size: ph ? 13 : 15, fill: SB2, k: 'cw:nt' });
    const FW = ph ? aw - 40 : bx + Math.max(hs.length * (bw + 8), 330) + 10; sv.setAttribute('data-fixed', `0 0 ${FW} ${Math.max(cy + R1 + 16, ty + 14)}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- perspective：透視畫法（一點／兩點透視）。以前只能用文字講「線都消失在一點」；
     → 引擎畫地平線與消失點，方塊的建構線一條條從消失點拉出來（虛線），再描出方塊實線、正面上色，
       像畫畫課一步一步示範；n 個方塊可放在地平線上下看出俯視／仰視差別 ---------- */
  R.perspective = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, two = /2|two|兩/.test(String(p.points || p.mode || p.type || p.as || '1')), W = Math.min(ph ? aw - 40 : 680, 720), H = ph ? 340 : 360, hy = H * .42, dur = +(p.dur || 6);
    const VP = two ? [[W * .04, hy], [W * .96, hy]] : [[W / 2, hy]], step = (k, n) => (.3 + k * (dur * .8) / n).toFixed(2) + 's';
    el('rect', { x: 0, y: 0, width: W, height: H, fill: soft('#2f6fd6', .03) }, sv); el('line', { x1: 0, x2: W, y1: hy, y2: hy, stroke: ACC, 'stroke-width': 2, 'data-k': 'pv:hz' }, sv); 
    VP.forEach((v, i) => { el('circle', { cx: v[0], cy: v[1], r: 6, fill: ACC, 'data-k': 'pv:v' + i }, sv); txt(sv, '消失點' + (two ? (i ? ' 2' : ' 1') : ''), v[0] + (two ? (i ? -8 : 8) : 0), v[1] - 14, { anchor: two ? (i ? 'end' : 'start') : 'middle', size: 14, halo: true, fill: ACC, k: 'pv:vl' + i }); });
    const ln = (a, b, k, begin, dash, col, w) => { const l = el('line', { x1: a[0].toFixed(1), y1: a[1].toFixed(1), x2: b[0].toFixed(1), y2: b[1].toFixed(1), stroke: col || '#8a8a96', 'stroke-width': w || 1.2, 'stroke-dasharray': dash ? '5 5' : null, pathLength: 1, opacity: 0, 'data-k': k }, sv); if (!dash) l.removeAttribute('stroke-dasharray'); el('animate', { attributeName: 'opacity', from: 0, to: dash ? .75 : 1, begin, dur: '.35s', fill: 'freeze' }, l); return l; };
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], boxes = (p.boxes || (two ? [{ x: .5, y: .78, h: .3 }, { x: .5, y: .18, h: .12 }] : [{ x: .3, y: .75, w: .2, h: .2 }, { x: .68, y: .2, w: .16, h: .12 }])).slice(0, 3);
    let k = 0; const N = boxes.length * 7; boxes.forEach((bx, bi) => { const col = PAL[bi % PAL.length];
      if (!two) { /* 一點透視：正面是長方形，後面四個角沿著往消失點的線縮 */ const x0 = bx.x * W, y0 = bx.y * H, w = (bx.w || .2) * W, h = (bx.h || .2) * H, d = bx.d != null ? bx.d : .35, F = [[x0, y0 - h], [x0 + w, y0 - h], [x0 + w, y0], [x0, y0]], Bk = F.map(q => lerp(q, VP[0], d));
        const fr = el('path', { d: 'M' + F.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L') + ' Z', fill: soft(col, .22), stroke: col, 'stroke-width': 2.6, opacity: 0, 'data-k': 'pv:f' + bi }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: step(k++, N), dur: '.4s', fill: 'freeze' }, fr);
        F.forEach((q, i) => ln(q, VP[0], 'pv:c' + bi + i, step(k, N), true)); k++; const BkPath = el('path', { d: 'M' + Bk.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L') + ' Z', fill: 'none', stroke: col, 'stroke-width': 1.6, 'stroke-dasharray': '4 4', opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: .8, begin: step(k++, N), dur: '.4s', fill: 'freeze' }, BkPath);
        const inF = q => q[0] > F[0][0] + .5 && q[0] < F[1][0] - .5 && q[1] > F[0][1] + .5 && q[1] < F[2][1] - .5, vis = F.map((q, i) => !inF(lerp(q, VP[0], .02))); [0, 1, 2, 3].forEach(i => ln(F[i], Bk[i], 'pv:e' + bi + i, step(k, N), !vis[i], col, vis[i] ? 2.6 : 1.4)); k++;
        [0, 1, 2, 3].forEach(i => { const j2 = (i + 1) % 4; if (vis[i] && vis[j2]) ln(Bk[i], Bk[j2], 'pv:be' + bi + i, step(k - 1, N), false, col, 2.6); });
        /* 側面（左或右看得到的那面）淡淡上色 */ const sd = F[1][0] < VP[0][0] - 1 ? [F[1], F[2], Bk[2], Bk[1]] : F[0][0] > VP[0][0] + 1 ? [F[0], F[3], Bk[3], Bk[0]] : null; if (sd) { const sp2 = el('path', { d: 'M' + sd.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L') + ' Z', fill: soft(col, .3), stroke: 'none', opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: step(k, N), dur: '.4s', fill: 'freeze' }, sp2); }
        /* 看得到的那一面（上面或下面）上色 */ const top = y0 - h > hy ? [F[0], F[1], Bk[1], Bk[0]] : y0 < hy ? [F[3], F[2], Bk[2], Bk[3]] : null; if (top) { const tp = el('path', { d: 'M' + top.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L') + ' Z', fill: soft(col, .42), stroke: 'none', opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: step(k++, N), dur: '.4s', fill: 'freeze' }, tp); } k += 2; }
      else { /* 兩點透視：最前面一條垂直邊，往兩個消失點各拉兩條 */ const x0 = bx.x * W, yb = bx.y * H, h = (bx.h || .25) * H, d1 = bx.d1 || .32, d2 = bx.d2 || .28, Tf = [x0, yb - h], Bf = [x0, yb]; ln(Tf, Bf, 'pv:edge' + bi, step(k++, N), false, col, 3);
        [Tf, Bf].forEach((q, i) => { ln(q, VP[0], 'pv:l' + bi + i, step(k, N), true); ln(q, VP[1], 'pv:r' + bi + i, step(k, N), true); }); k++;
        const TL = lerp(Tf, VP[0], d1), BL = lerp(Bf, VP[0], d1), TR = lerp(Tf, VP[1], d2), BR = lerp(Bf, VP[1], d2); ln(TL, BL, 'pv:el' + bi, step(k, N), false, col, 2.6); ln(TR, BR, 'pv:er' + bi, step(k, N), false, col, 2.6); k++;
        [[Tf, TL], [Bf, BL], [Tf, TR], [Bf, BR]].forEach(([a, b], i) => ln(a, b, 'pv:s' + bi + i, step(k, N), false, col, 2.6)); k++;
        const fl = el('path', { d: `M${Tf} L${TL} L${BL} L${Bf} Z`, fill: soft(col, .2), stroke: 'none', opacity: 0 }, sv), frr = el('path', { d: `M${Tf} L${TR} L${BR} L${Bf} Z`, fill: soft(col, .32), stroke: 'none', opacity: 0 }, sv); [fl, frr].forEach(q => el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: step(k, N), dur: '.4s', fill: 'freeze' }, q)); k++;
        /* 頂面或底面：兩條交叉線找到後角 */ const yy = yb - h > hy ? 'top' : yb < hy ? 'bot' : null; if (yy) { const A1 = yy === 'top' ? TL : BL, A2 = yy === 'top' ? TR : BR; const X = (P1, Q1, P2, Q2) => { const d = (P1[0] - Q1[0]) * (P2[1] - Q2[1]) - (P1[1] - Q1[1]) * (P2[0] - Q2[0]); const t = ((P1[0] - P2[0]) * (P2[1] - Q2[1]) - (P1[1] - P2[1]) * (P2[0] - Q2[0])) / d; return [P1[0] + t * (Q1[0] - P1[0]), P1[1] + t * (Q1[1] - P1[1])]; }, Bk = X(A1, VP[1], A2, VP[0]); ln(A1, VP[1], 'pv:x1' + bi, step(k, N), true); ln(A2, VP[0], 'pv:x2' + bi, step(k, N), true); k++; const tp = el('path', { d: `M${yy === 'top' ? Tf : Bf} L${A1} L${Bk} L${A2} Z`, fill: soft(col, .45), stroke: col, 'stroke-width': 2.2, opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: step(k++, N), dur: '.4s', fill: 'freeze' }, tp); } } });
    el('rect', { x: two ? W * .12 : 6, y: hy - 26, width: 150, height: 22, rx: 6, fill: '#fff', opacity: .9 }, sv); txt(sv, '地平線（眼睛高度）', (two ? W * .12 : 6) + 75, hy - 9, { size: 14, weight: 700, fill: ACC, k: 'pv:hl' });
    txt(sv, two ? '兩點透視：直的邊保持垂直，左右兩組邊各消失到一個點' : '一點透視：正面不變形，所有往深處的線都消失到同一點', W / 2, H + 26, { size: ph ? 13 : 16, weight: 700, fill: INK, k: 'pv:t' });
    txt(sv, p.note || '在地平線上方的方塊看得到底面（仰視），下方的看得到頂面（俯視）', W / 2, H + 50, { size: ph ? 12 : 14, fill: SUB, k: 'pv:nt' }); sv.setAttribute('data-fixed', `-6 -6 ${W + 12} ${H + 64}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- atwood：滑輪（亞特伍機）。以前只能畫靜態滑輪加文字；
     → 引擎算 a＝(m₂−m₁)g/(m₁+m₂)、張力 T＝2m₁m₂g/(m₁+m₂)，重的那邊真的加速往下、輕的往上，繩子跟著走、滑輪轉；
       兩邊各畫 T（向上）與 mg（向下）箭頭（長度依大小），下方列算式 ---------- */
  R.atwood = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, g = num(p.g || 9.8), m1 = num(p.m1 || 2) || 2, m2 = num(p.m2 || 3) || 3, a = (m2 - m1) * g / (m1 + m2), T = 2 * m1 * m2 * g / (m1 + m2), W = Math.min(ph ? aw - 40 : 560, 600), cx = ph ? W * .3 : W * .28, Rp = 46, top = 70, dur = +(p.dur || 3.5);
    const x1 = cx - Rp, x2 = cx + Rp, y10 = top + 150, y20 = top + 150, travel = 56 * Math.sign(a), K = 40, kt = [], v1 = [], v2 = []; for (let i = 0; i <= K; i++) { const u = i / K, d = travel * u * u; kt.push(u.toFixed(3)); v1.push(`0,${(-d).toFixed(1)}`); v2.push(`0,${d.toFixed(1)}`); }
    el('line', { x1: cx - 70, x2: cx + 70, y1: top - 40, y2: top - 40, stroke: INK, 'stroke-width': 3 }, sv); for (let x = cx - 66; x <= cx + 66; x += 12) el('line', { x1: x, x2: x + 8, y1: top - 40, y2: top - 50, stroke: '#9a9aa4', 'stroke-width': 1.2 }, sv); el('line', { x1: cx, x2: cx, y1: top - 40, y2: top, stroke: INK, 'stroke-width': 2.4 }, sv);
    const wheel = el('g', {}, sv); el('circle', { cx, cy: top, r: Rp, fill: soft('#8a8a96', .18), stroke: INK, 'stroke-width': 3, 'data-k': 'at:pul' }, wheel); for (let k = 0; k < 3; k++) { const an = k * Math.PI / 3; el('line', { x1: cx - Math.cos(an) * Rp * .85, y1: top - Math.sin(an) * Rp * .85, x2: cx + Math.cos(an) * Rp * .85, y2: top + Math.sin(an) * Rp * .85, stroke: '#8a8a96', 'stroke-width': 1.6 }, wheel); } el('circle', { cx, cy: top, r: 5, fill: INK }, sv);
    if (Math.abs(a) > 1e-9) el('animateTransform', { attributeName: 'transform', type: 'rotate', values: kt.map(u => `${(travel * u * u / Rp * 180 / Math.PI).toFixed(1)} ${cx} ${top}`).join(';'), keyTimes: kt.join(';'), begin: '1s', dur: dur + 's', fill: 'freeze' }, wheel);
    const side = (x, y0, m, col, vs, k, nm) => { const s = 34 + 18 * Math.sqrt(m / Math.max(m1, m2)), rope = el('line', { x1: x, x2: x, y1: top, y2: y0 - s / 2, stroke: INK, 'stroke-width': 2 }, sv), g2 = el('g', {}, sv); if (Math.abs(a) > 1e-9) { el('animate', { attributeName: 'y2', values: vs.map(v => (y0 - s / 2 + +v.split(',')[1]).toFixed(1)).join(';'), keyTimes: kt.join(';'), begin: '1s', dur: dur + 's', fill: 'freeze' }, rope); el('animateTransform', { attributeName: 'transform', type: 'translate', values: vs.join(';'), keyTimes: kt.join(';'), begin: '1s', dur: dur + 's', fill: 'freeze' }, g2); }
      el('rect', { x: x - s / 2, y: y0 - s / 2, width: s, height: s, rx: 6, fill: col, 'data-k': k }, g2); txt(g2, (+m.toFixed(2)) + ' kg', x, y0 + 5, { size: 13, weight: 700, fill: '#fff' }).setAttribute('data-tick', '1');
      const sc = 56 / (Math.max(m1, m2) * g), lT = T * sc, lG = m * g * sc, out = x < cx ? -1 : 1, ax = x + out * (s / 2 + 18); el('path', { d: `M${ax},${y0} v${-lT}`, stroke: '#2e9d55', 'stroke-width': 3, 'marker-end': marker(sv, '#2e9d55') }, g2); el('path', { d: `M${ax + out * 22},${y0} v${lG}`, stroke: '#d1453b', 'stroke-width': 3, 'marker-end': marker(sv, '#d1453b') }, g2);
      const t1 = txt(g2, `T = ${(+T.toFixed(1))}`, ax + out * 6, y0 - lT - 6, { anchor: out < 0 ? 'end' : 'start', size: 12, weight: 700, fill: '#2e9d55' }); t1.setAttribute('data-tick', '1'); const t2 = txt(g2, `${nm}g = ${(+(m * g).toFixed(1))}`, ax + out * 28, y0 + lG + 4, { anchor: out < 0 ? 'end' : 'start', size: 12, weight: 700, fill: '#d1453b' }); t2.setAttribute('data-tick', '1'); };
    side(x1, y10, m1, '#2f6fd6', v1, 'at:m1', 'm₁'); side(x2, y20, m2, '#e0662b', v2, 'at:m2', 'm₂');
    const lx = ph ? 10 : cx + Rp + 150, ly = ph ? top + 330 : top - 10, r2 = v => (+v.toFixed(2)).toString(), rows = [[`a = (m₂ − m₁)g / (m₁ + m₂)`, INK], [`= (${r2(m2)} − ${r2(m1)})×${g} / ${r2(m1 + m2)} = ${r2(Math.abs(a))} m/s²`, ACC], [`T = 2m₁m₂g / (m₁ + m₂) = ${r2(T)} N`, '#2e9d55'], [Math.abs(a) < 1e-9 ? '兩邊一樣重 → 不動（或等速）' : `${a > 0 ? 'm₂' : 'm₁'} 比較重 → 往下加速，另一個往上`, SUB]];
    rows.forEach(([s2, c], i) => txt(sv, s2, lx, ly + i * 30, { anchor: 'start', size: ph ? 14 : 16, weight: i < 3 ? 700 : 400, fill: c, k: 'at:r' + i }));
    const ny = ph ? Math.max(ly + 4 * 30 + 10, top + 330) : top + 330; txt(sv, p.note || '張力介於兩個重量之間：比輕的重、比重的輕，所以兩邊都有淨力', ph ? (aw - 40) / 2 : W / 2 + 60, ny, { size: ph ? 12 : 14, fill: SUB, k: 'at:nt' });
    sv.setAttribute('data-fixed', `-10 ${top - 60} ${ph ? aw - 30 : Math.max(W, lx + 380) + 10} ${ny - top + 74}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- dna：中心法則（DNA → mRNA → 蛋白質）。以前模型要自己背密碼子表，常配錯；
     → 引擎內建標準遺傳密碼：給 DNA（編碼股或模板股）就自動配對出 mRNA（A–U、T–A、G–C、C–G），
       每三個鹼基框成一個密碼子、翻譯成胺基酸（遇到終止密碼子停下），三排依序長出，鹼基依種類上色 ---------- */
  R.dna = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760; let seq = String(p.seq || p.dna || p.sequence || p.strand || 'TACAAGTTTCGGATT').toUpperCase().replace(/[^ACGTU]/g, '').slice(0, ph ? 15 : 30); const tmpl = /templ|模板|antisense/.test(String(p.strand_type || p.mode || p.type || '')) || (p.template != null);
    if (p.template) seq = String(p.template).toUpperCase().replace(/[^ACGT]/g, '').slice(0, ph ? 15 : 30); const cmpD = { A: 'T', T: 'A', G: 'C', C: 'G' }, cmpR = { A: 'U', T: 'A', G: 'C', C: 'G' };
    const mrna = tmpl ? seq.split('').map(b => cmpR[b] || 'N').join('') : seq.replace(/T/g, 'U'), dnaTop = tmpl ? seq.split('').map(b => cmpD[b]).join('') : seq.replace(/U/g, 'T'), dnaBot = tmpl ? seq : dnaTop.split('').map(b => cmpD[b]).join('');
    const AA = { UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu', CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu', AUU: 'Ile', AUC: 'Ile', AUA: 'Ile', AUG: 'Met', GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val', UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser', CCU: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro', ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr', GCU: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala', UAU: 'Tyr', UAC: 'Tyr', UAA: '終止', UAG: '終止', CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln', AAU: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys', GAU: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu', UGU: 'Cys', UGC: 'Cys', UGA: '終止', UGG: 'Trp', CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg', AGU: 'Ser', AGC: 'Ser', AGA: 'Arg', AGG: 'Arg', GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly' };
    const n = mrna.length, x0 = 70, cw = Math.min(30, ((ph ? aw - 60 : 780) - x0 - 10) / n), col = { A: '#e0662b', T: '#2f6fd6', U: '#8b4fc9', G: '#2e9d55', C: '#d9a400' }, rows = [[dnaTop, 'DNA 編碼股', 40], [dnaBot, 'DNA 模板股', 80], [mrna, 'mRNA', 150]], dur = +(p.dur || 6);
    rows.forEach(([s2, lab, y], ri) => { txt(sv, lab, x0 - 10, y + 5, { anchor: 'end', size: 13, weight: 700, fill: ri === 1 ? INK : SUB, k: 'dn:l' + ri }); s2.split('').forEach((b, i) => { const x = x0 + i * cw, g = el('g', { opacity: ri < 2 ? 1 : 0 }, sv); if (ri === 2) el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (.4 + i * dur * .35 / n).toFixed(2) + 's', dur: '.25s', fill: 'freeze' }, g); el('rect', { x: x + 1, y: y - 12, width: cw - 2, height: 24, rx: 5, fill: soft(col[b] || '#888', ri === 1 ? .3 : .22), stroke: col[b] || '#888', 'stroke-width': ri === 1 ? 1.8 : 1.2 }, g); txt(g, b, x + cw / 2, y + 6, { size: cw < 24 ? 13 : 15, weight: 700, fill: INK }).setAttribute('data-tick', '1'); }); });
    for (let i = 0; i < n; i++) el('line', { x1: x0 + i * cw + cw / 2, x2: x0 + i * cw + cw / 2, y1: 52, y2: 68, stroke: '#b9b9c4', 'stroke-width': 1.4, 'stroke-dasharray': '2 2' }, sv);
    const ar = el('path', { d: `M${x0 - 34},${96} C${x0 - 50},${120} ${x0 - 50},${130} ${x0 - 34},${146}`, fill: 'none', stroke: '#8b4fc9', 'stroke-width': 2, 'marker-end': marker(sv, '#8b4fc9') }, sv); txt(sv, '轉錄', x0 - 54, 124, { anchor: 'end', size: 13, weight: 700, fill: '#8b4fc9', k: 'dn:tx' });
    /* 翻譯：每 3 個一組，從第一個 AUG 開始（沒有就從頭） */ let st = mrna.indexOf('AUG'); if (st < 0) st = 0; const ys = 216, aas = []; for (let i = st; i + 3 <= n; i += 3) { const cd = mrna.slice(i, i + 3), aa = AA[cd] || '?'; aas.push([i, cd, aa]); if (aa === '終止') break; }
    aas.forEach(([i, cd, aa], k) => { const x = x0 + i * cw, b = (dur * .45 + k * dur * .4 / Math.max(1, aas.length)).toFixed(2) + 's', br = el('path', { d: `M${x + 2},${168} v6 h${3 * cw - 4} v-6`, fill: 'none', stroke: aa === '終止' ? '#d1453b' : INK, 'stroke-width': 1.6, opacity: 0 }, sv), g = el('g', { opacity: 0 }, sv); [br, g].forEach(q => el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: b, dur: '.3s', fill: 'freeze' }, q));
      el('rect', { x: x + 3 * cw / 2 - Math.min(26, 1.45 * cw), y: ys - 16, width: Math.min(52, 2.9 * cw), height: 30, rx: 15, fill: aa === '終止' ? soft('#d1453b', .2) : aa === 'Met' ? soft('#2e9d55', .25) : soft(ACC, .2), stroke: aa === '終止' ? '#d1453b' : aa === 'Met' ? '#2e9d55' : ACC, 'stroke-width': 1.6 }, g); txt(g, aa, x + 3 * cw / 2, ys + 5, { size: aa === '終止' ? 12 : 13, weight: 700, fill: INK }).setAttribute('data-tick', '1'); if (k) el('line', { x1: x - Math.min(26, 1.45 * cw) + 3 * cw / 2 - 3 * cw + Math.min(52, 2.9 * cw), x2: x + 3 * cw / 2 - Math.min(26, 1.45 * cw), y1: ys, y2: ys, stroke: INK, 'stroke-width': 2 }, g); });
    txt(sv, '翻譯', x0 - 10, ys + 5, { anchor: 'end', size: 13, weight: 700, fill: ACC, k: 'dn:tl' });
    const ny = ys + 44; const FW = Math.max(x0 + n * cw + 20, ph ? aw - 60 : 600); txt(sv, p.note || (ph ? 'mRNA 和模板股互補；每 3 個鹼基＝1 個胺基酸' : st > 0 ? `從起始密碼子 AUG（第 ${st + 1} 個鹼基）開始，每 3 個鹼基＝1 個胺基酸，遇到終止就停` : 'mRNA 和模板股互補（A→U、T→A、G→C、C→G）；每 3 個鹼基＝1 個胺基酸'), FW / 2, ny, { size: ph ? 12 : 14, fill: SUB, k: 'dn:nt' });
    sv.setAttribute('data-fixed', `-10 10 ${FW + 10} ${ny + 4}`); sv.dataset.minf = '16'; return sv; };

  /* ---------- energy：力學能守恆（軌道上的球）。以前只能畫高度與兩根靜態長條；
     → 引擎依軌道高度 h(x) 用 v＝√(2g(h₀−h)) 算出球每一刻的速度，球照真實快慢滑過軌道（低處快、高處慢），
       旁邊動能 K、位能 U、總能 E 三根長條同步此消彼長（總和不變；給 friction 會慢慢少掉變熱） ---------- */
  R.energycons = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, g = 9.8, m = num(p.m || p.mass || 1) || 1, fr = Math.max(0, Math.min(.5, num(p.friction || 0)));
    let hs = p.heights || p.track || [10, 2, 6, 1, 4]; hs = hs.map(num).slice(0, 8); const n = hs.length, W = Math.min(ph ? aw - 40 : 540, 580), H = ph ? 200 : 230, top = 40, hm = Math.max(...hs) * 1.1, X = u => u * W, Y = h => top + H - h / hm * H;
    /* 平滑軌道：cos 內插 */ const hAt = u => { const t = u * (n - 1), i = Math.min(n - 2, Math.floor(t)), f = t - i, w = (1 - Math.cos(Math.PI * f)) / 2; return hs[i] * (1 - w) + hs[i + 1] * w; }, M = 400, us = Array.from({ length: M + 1 }, (_, i) => i / M);
    let d = ''; us.forEach((u, i) => { d += (i ? 'L' : 'M') + X(u).toFixed(1) + ',' + Y(hAt(u)).toFixed(1); }); el('path', { d: d + ` L${W},${top + H} L0,${top + H} Z`, fill: soft('#8a8a96', .12), stroke: 'none' }, sv); el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 3, 'data-k': 'en:tr' }, sv);
    /* 沿軌道積分時間：ds/v，到不了的地方（能量不夠）就停在那裡往回 */ const h0 = hs[0], sx = W / 10 / (W / 10), len = (a, b) => Math.hypot((b - a) * W / 30, (hAt(b) - hAt(a))), pts = [], vs = []; let t = 0, E = m * g * h0, stop = M; for (let i = 0; i <= M; i++) { const u = us[i], h = hAt(u), K = E - m * g * h; if (K < -1e-6) { stop = i - 1; break; } pts.push([u, h, t, Math.max(0, K)]); if (i < M) { const v = Math.sqrt(Math.max(.4, 2 * K / m)), ds = len(u, us[i + 1]); t += ds / v; E -= fr * m * g * ds * .15; } }
    const Tt = pts[pts.length - 1][2] || 1, dur = +(p.dur || 5), Kk = 80, kt = [], cx = [], cy = [], Ks = [], Us = [], Es = []; let j = 0; for (let k = 0; k <= Kk; k++) { const tt = Tt * k / Kk; while (j < pts.length - 1 && pts[j + 1][2] < tt) j++; const q = pts[j]; kt.push((k / Kk).toFixed(4)); cx.push(X(q[0]).toFixed(1)); cy.push((Y(q[1]) - 11).toFixed(1)); Ks.push(q[3]); Us.push(m * g * q[1]); Es.push(q[3] + m * g * q[1]); }
    const ball = el('circle', { cx: cx[0], cy: cy[0], r: 10, fill: ACC, stroke: '#fff', 'stroke-width': 2, 'data-k': 'en:b' }, sv); el('animate', { attributeName: 'cx', values: cx.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, ball); el('animate', { attributeName: 'cy', values: cy.join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, ball);
    if (stop < M) { const u = us[Math.max(0, stop)]; txt(sv, '能量不夠，到這裡就爬不上去', X(u), Y(hAt(u)) - 26, { size: 13, weight: 700, fill: '#d1453b', k: 'en:st' }); }
    el('line', { x1: 0, x2: W, y1: Y(h0), y2: Y(h0), stroke: ACC, 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, sv); txt(sv, `起點高度 ${h0} m`, W - 4, Y(h0) - 8, { anchor: 'end', size: 13, weight: 700, fill: ACC, k: 'en:h0' });
    /* 能量長條 */ const bx = ph ? 30 : W + 50, by = ph ? top + H + 60 : top + 10, bh = ph ? 140 : H, bw = 42, Emax = m * g * h0, bars = [['K 動能', Ks, '#2f6fd6'], ['U 位能', Us, '#2e9d55'], ['E 總能', Es, ACC]];
    bars.forEach(([nm, arr2, c], i) => { const x = bx + i * (bw + 22), r = el('rect', { x, width: bw, rx: 4, fill: c, 'data-k': 'en:bar' + i }, sv), hv = arr2.map(v => Math.max(0, v / Emax * bh)); r.setAttribute('y', by + bh - hv[0]); r.setAttribute('height', hv[0]); el('animate', { attributeName: 'height', values: hv.map(v => v.toFixed(1)).join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, r); el('animate', { attributeName: 'y', values: hv.map(v => (by + bh - v).toFixed(1)).join(';'), keyTimes: kt.join(';'), dur: dur + 's', repeatCount: 'indefinite' }, r);
      txt(sv, nm, x + bw / 2, by + bh + 20, { size: 13, weight: 700, fill: c, k: 'en:bl' + i }); }); el('line', { x1: bx - 6, x2: bx + 3 * (bw + 22) - 16, y1: by + bh, y2: by + bh, stroke: INK, 'stroke-width': 1.4 }, sv);
    const ny = ph ? by + bh + 50 : Math.max(top + H, by + bh) + 54; txt(sv, p.note || (fr > 0 ? '有摩擦：總能慢慢變少（變成熱），所以爬不回原來的高度' : '低處位能變動能（跑最快），高處動能變回位能（變慢）；總能 E＝K＋U 不變'), ph ? (aw - 40) / 2 : (bx + 3 * (bw + 22) - 16) / 2, ny, { size: ph ? 13 : 15, fill: SUB, k: 'en:nt' });
    sv.setAttribute('data-fixed', `-10 0 ${ph ? aw - 30 : bx + 3 * (bw + 22) + 10} ${ny + 14}`); sv.dataset.minf = '17'; return sv; };


  /* ---------- snell：折射與全反射（司乃耳定律）。以前只能寫公式 n₁sinθ₁＝n₂sinθ₂；
     → 引擎畫兩種介質與法線，光線一路畫過去、在界面彎折（角度由公式算），標出入射角／折射角弧；
       n₁＞n₂ 且超過臨界角時折射光消失、改成全反射；angles 給多個角度時畫成一束扇形，一條條出現 ---------- */
  R.snell = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, nm = n => Math.abs(n - 1) < .02 ? '空氣' : Math.abs(n - 1.33) < .03 ? '水' : Math.abs(n - 1.5) < .06 ? '玻璃' : Math.abs(n - 2.42) < .05 ? '鑽石' : '介質';
    const n1 = num(p.n1 != null ? p.n1 : 1), n2 = num(p.n2 != null ? p.n2 : 1.5), m1 = p.m1 || p.medium1 || nm(n1), m2 = p.m2 || p.medium2 || nm(n2), dur = +(p.dur || 1.4);
    const angs = (Array.isArray(p.angles) ? p.angles : [p.angle != null ? p.angle : p.theta != null ? p.theta : p.theta1 != null ? p.theta1 : 40]).map(num).map(a => Math.max(0, Math.min(85, a))).slice(0, 6), fan = angs.length > 1;
    const W = Math.min(ph ? aw - 40 : 600, 640), H = ph ? 330 : 360, cx = W / 2, cy = H / 2, Lr = Math.min(cy - 16, W / 2 - 20), rd = a => a * Math.PI / 180, dg = a => a * 180 / Math.PI;
    el('rect', { x: 0, y: 0, width: W, height: cy, fill: soft('#8a8a96', .05), 'data-k': 'sn:m1' }, sv); el('rect', { x: 0, y: cy, width: W, height: H - cy, fill: soft('#2f6fd6', .06 + Math.min(.14, (n2 - 1) * .1)), 'data-k': 'sn:m2' }, sv);
    el('line', { x1: 0, x2: W, y1: cy, y2: cy, stroke: INK, 'stroke-width': 1.8 }, sv); el('line', { x1: cx, x2: cx, y1: 8, y2: H - 8, stroke: SUB, 'stroke-width': 1.2, 'stroke-dasharray': '5 5' }, sv);
    txt(sv, '法線', cx + 8, 24, { anchor: 'start', size: 15, fill: SUB, k: 'sn:nl' });
    txt(sv, `${m1}  n₁ = ${n1.toFixed(2)}`, W - 14, cy - 14, { anchor: 'end', size: 18, weight: 700, fill: INK, k: 'sn:l1' }); txt(sv, `${m2}  n₂ = ${n2.toFixed(2)}`, W - 14, cy + 30, { anchor: 'end', size: 18, weight: 700, fill: '#2f6fd6', k: 'sn:l2' });
    const cols = fan ? ['#e0662b', '#d1453b', '#8b4fc9', '#2e9d55', '#1aa3a3', '#2f6fd6'] : ['#e0662b'], crit = n1 > n2 ? dg(Math.asin(n2 / n1)) : null;
    const ray = (x1, y1, x2, y2, c, w, begin, d, op, k) => { const l = el('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, opacity: op, 'data-k': k }, sv); el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, begin: begin.toFixed(2) + 's', dur: d.toFixed(2) + 's', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.4 0 .6 1' }, l);
      /* 光往哪走：線中段加箭頭 */ const g = Math.atan2(y2 - y1, x2 - x1), mx = x1 + (x2 - x1) * .58, my = y1 + (y2 - y1) * .58, s = 5 + w * 2, hd = el('path', { d: `M${s},0 L${-s * .7},${-s * .72} L${-s * .3},0 L${-s * .7},${s * .72} Z`, transform: `translate(${mx.toFixed(1)},${my.toFixed(1)}) rotate(${(g * 180 / Math.PI).toFixed(1)})`, fill: c, opacity: 0 }, sv); el('animate', { attributeName: 'opacity', from: 0, to: op, begin: (begin + d * .6).toFixed(2) + 's', dur: '.2s', fill: 'freeze' }, hd); return l; };
    const arc = (r, a0, a1, down, c, begin, k) => { const P = a => down ? [cx + r * Math.sin(rd(a)), cy + r * Math.cos(rd(a))] : [cx - r * Math.sin(rd(a)), cy - r * Math.cos(rd(a))], [x0, y0] = P(a0), [x1, y1] = P(a1), pa = el('path', { d: `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 0 ${x1.toFixed(1)},${y1.toFixed(1)}`, fill: 'none', stroke: c, 'stroke-width': 1.6, opacity: 0, 'data-k': k }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: begin.toFixed(2) + 's', dur: '.3s', fill: 'freeze' }, pa); };
    const lbl = (s, x, y, c, begin, k, anchor) => { const t = txt(sv, s, x, y, { anchor: anchor || 'middle', size: 18, weight: 700, fill: c, k }); t.setAttribute('opacity', 0); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: begin.toFixed(2) + 's', dur: '.3s', fill: 'freeze' }, t); };
    let res = [];
    angs.forEach((a, i) => { const c = cols[i % cols.length], b0 = .3 + i * (fan ? dur * .9 : 0), s2 = n1 * Math.sin(rd(a)) / n2, tir = s2 > 1, a2 = tir ? null : dg(Math.asin(s2));
      ray(cx - Lr * Math.sin(rd(a)), cy - Lr * Math.cos(rd(a)), cx, cy, c, 3, b0, dur * .5, 1, 'sn:i' + i);
      ray(cx, cy, cx + Lr * Math.sin(rd(a)), cy - Lr * Math.cos(rd(a)), c, tir ? 3 : 1.4, b0 + dur * .5, dur * .5, tir ? 1 : .35, 'sn:rf' + i);
      if (!tir) ray(cx, cy, cx + Lr * Math.sin(rd(a2)), cy + Lr * Math.cos(rd(a2)), c, 3, b0 + dur * .5, dur * .5, 1, 'sn:t' + i);
      if (!fan) { const r1 = 52, r2 = 64; if (a > 1) { arc(r1, 0, a, false, c, b0 + dur * .5, 'sn:a1'); const m = rd(Math.min(84, a + 14)); lbl(`θ₁ = ${(+a.toFixed(1))}°`, cx - (r1 + 6) * Math.sin(m) - 4, cy - (r1 + 6) * Math.cos(m) + 4, c, b0 + dur * .5, 'sn:t1', 'end'); }
        if (!tir && a2 > 1) { arc(r2, 0, a2, true, '#2f6fd6', b0 + dur, 'sn:a2'); const m = rd(Math.min(84, a2 + 14)); lbl(`θ₂ = ${(+a2.toFixed(1))}°`, cx + (r2 + 6) * Math.sin(m) + 4, cy + (r2 + 6) * Math.cos(m) + 8, '#2f6fd6', b0 + dur, 'sn:t2', 'start'); }
        if (tir) lbl('全反射', cx + Lr * .55 * Math.sin(rd(a)) + 10, cy - Lr * .55 * Math.cos(rd(a)), '#d1453b', b0 + dur, 'sn:tir', 'start'); }
      res.push({ a, a2, tir }); });
    const ty = H + 32, f = v => (+v.toFixed(1)) + '°', r0 = res[0];
    let main = fan ? '入射 → 折射：' + res.map(q => `${f(q.a)}→${q.tir ? '全反射' : f(q.a2)}`).join('　') : r0.tir ? `${n1.toFixed(2)} × sin ${f(r0.a)} = ${(n1 * Math.sin(rd(r0.a))).toFixed(2)} > ${n2.toFixed(2)}：找不到折射角 → 全反射` : `${n1.toFixed(2)} × sin ${f(r0.a)} = ${n2.toFixed(2)} × sin θ₂ → θ₂ = ${f(r0.a2)}`;
    txt(sv, main, cx, ty, { size: ph ? (fan ? 13 : 15) : 19, weight: 700, fill: INK, k: 'sn:eq' });
    txt(sv, p.note || (crit != null ? `從密到疏會偏離法線；臨界角 = sin⁻¹(${n2.toFixed(2)}/${n1.toFixed(2)}) = ${f(crit)}，超過就全反射（光纖原理）` : n2 > n1 ? '進入較密的介質（n 大）→ 光變慢 → 往法線偏' : '兩邊 n 一樣 → 光直直穿過不偏折'), cx, ty + 28, { size: ph ? 13 : 16, fill: SUB, k: 'sn:nt' });
    sv.setAttribute('data-fixed', `0 0 ${W} ${ty + 42}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- hanoi：河內塔（遞迴的經典例子）。以前只能列步驟文字；
     → 引擎自己解出最少步數的移法，盤子一個個「抬起→平移→放下」照順序演完，
       上方字幕同步顯示第幾步、哪個盤子從哪根到哪根（播一次停在完成畫面） ---------- */
  R.hanoi = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, n = Math.max(1, Math.min(5, Math.round(num(p.n || p.disks || p.count || 3)))), T = +(p.step || (n > 3 ? .55 : .8)), PG = ['A', 'B', 'C'];
    const W = Math.min(ph ? aw - 40 : 640, 680), pw = W / 3, dh = 22, base = 70 + (n + 2) * dh + 20, py = 70, mvs = [], sol = (k, a, b, c) => { if (!k) return; sol(k - 1, a, c, b); mvs.push([k, a, c]); sol(k - 1, b, a, c); };
    sol(n, 0, 1, 2); const M = mvs.length, tot = (M + 1.2) * T, cols = ['#2f6fd6', '#e0662b', '#2e9d55', '#8b4fc9', '#d1453b'];
    el('rect', { x: 8, y: base, width: W - 16, height: 10, rx: 4, fill: soft('#8a8a96', .45), 'data-k': 'hn:b' }, sv);
    PG.forEach((s, i) => { const x = pw * (i + .5); el('rect', { x: x - 4, y: py, width: 8, height: base - py, rx: 4, fill: soft('#8a8a96', .6), 'data-k': 'hn:p' + i }, sv); txt(sv, s, x, base + 32, { size: 16, weight: 700, fill: SUB, k: 'hn:pl' + i }); });
    const st = [[], [], []]; for (let k = n; k >= 1; k--) st[0].push(k); const pos = {}; for (let k = 1; k <= n; k++) pos[k] = [{ t: 0, peg: 0, h: n - k }];
    mvs.forEach(([k, a, c], j) => { st[a].pop(); pos[k].push({ t: j, peg: c, h: st[c].length }); st[c].push(k); });
    const X = g => pw * (g + .5), Y = h => base - (h + 1) * dh, lift = py - 26, wmax = Math.min(pw - 14, 170), wmin = 46;
    for (let k = 1; k <= n; k++) { const w = n === 1 ? wmax : wmin + (wmax - wmin) * (k - 1) / (n - 1), p0 = pos[k][0], x0 = X(p0.peg), y0 = Y(p0.h), g = el('g', { transform: `translate(0,0)` }, sv);
      el('rect', { x: x0 - w / 2, y: y0 + 1, width: w, height: dh - 3, rx: 9, fill: cols[(k - 1) % cols.length], 'data-k': 'hn:d' + k }, g); const t = txt(g, String(k), x0, y0 + dh / 2 + 4, { size: 13, weight: 700, fill: '#fff' }); t.setAttribute('data-tick', '1');
      const kt = [0], vs = ['0,0']; let cur = [0, 0]; pos[k].slice(1).forEach(q => { const s0 = (q.t + .3) * T / tot, dx = X(q.peg) - x0, dy = Y(q.h) - y0, up = lift - y0;
        kt.push(s0, s0 + .25 * T / tot, s0 + .6 * T / tot, s0 + .85 * T / tot); vs.push(cur.join(','), `${cur[0]},${up}`, `${dx},${up}`, `${dx},${dy}`); cur = [dx, dy]; });
      kt.push(1); vs.push(cur.join(',')); el('animateTransform', { attributeName: 'transform', type: 'translate', values: vs.join(';'), keyTimes: kt.map(v => Math.min(1, v).toFixed(4)).join(';'), dur: tot.toFixed(2) + 's', fill: 'freeze' }, g); }
    const cap = (s, b, e, k, c) => { const t = txt(sv, s, W / 2, 30, { size: ph ? 15 : 17, weight: 700, fill: c || INK, k }); t.setAttribute('display', 'none'); el('set', { attributeName: 'display', to: 'inline', begin: b.toFixed(2) + 's' }, t); if (e != null) el('set', { attributeName: 'display', to: 'none', begin: e.toFixed(2) + 's' }, t); };
    cap(`${n} 個盤子：全部從 A 搬到 C，大的不能壓在小的上面`, 0, .3 * T, 'hn:c0'); mvs.forEach(([k, a, c], j) => cap(`第 ${j + 1} / ${M} 步：盤 ${k}　${PG[a]} → ${PG[c]}`, (j + .3) * T, j < M - 1 ? (j + 1.3) * T : null, 'hn:c' + (j + 1), cols[(k - 1) % cols.length]));
    txt(sv, p.note || `最少 2ⁿ − 1 = ${M} 步：先把上面 ${n - 1} 個搬到 B、最大的搬到 C、再把 ${n - 1} 個搬到 C（同一招遞迴）`, W / 2, base + 64, { size: ph ? 12 : 14, fill: SUB, k: 'hn:nt' });
    sv.setAttribute('data-fixed', `0 0 ${W} ${base + 78}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- spectrum：電磁波譜。以前只能列「無線電、微波、紅外…」文字；
     → 引擎用對數刻度畫整條波譜（左長波、右短波），上方一條波長越來越短的波，
       可見光那一小段拉出放大成彩虹；給 wavelength（nm）或 frequency（Hz／"2.4 GHz"）就標出位置與所屬波段 ---------- */
  R.spectrum = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, dk = document.documentElement.classList.contains('dk'), IK = dk ? '#e6e6ea' : INK, SB2 = dk ? '#a0a0aa' : SUB, dur = +(p.dur || 1.6);
    if (dk) sv.classList.add('realc');
    const W = Math.min(ph ? aw - 40 : 700, 740), L0 = 3, L1 = -13, X = lg => (L0 - lg) / (L0 - L1) * W, by = 96, bh = 34, lg = Math.log10;
    const B = [['無線電波', 3, 0, '#9db8e8'], ['微波', 0, -3, '#a8d5c2'], ['紅外線', -3, lg(7.5e-7), '#f0b8a0'], ['可見光', lg(7.5e-7), lg(3.8e-7), null], ['紫外線', lg(3.8e-7), -8, '#c9b3ec'], ['X 射線', -8, -11, '#b9c4d4'], ['γ 射線', -11, -13, '#e8a8c4']];
    const hue = nm => Math.max(0, Math.min(270, (700 - nm) / (700 - 400) * 270)), vc = nm => `hsl(${hue(nm).toFixed(0)},85%,${nm > 690 || nm < 410 ? 45 : 52}%)`, gid = 'spg' + Math.random().toString(36).slice(2, 7), df = el('defs', {}, sv), gr = el('linearGradient', { id: gid, x1: 0, x2: 1, y1: 0, y2: 0 }, df);
    for (let i = 0; i <= 12; i++) { const nm = 750 - i * 370 / 12; el('stop', { offset: (i / 12).toFixed(3), 'stop-color': vc(nm) }, gr); }
    /* 上方波：左邊波長長、右邊短（頻率指數增加） */ const wy = 44, A = 13, k0 = 2 * Math.PI / 130, k1 = 2 * Math.PI / 5, cK = Math.log(k1 / k0) / W; let d = '', ph0 = 0; for (let i = 0; i <= 600; i++) { const x = i / 600 * W; ph0 = k0 * (Math.exp(cK * x) - 1) / cK; d += (i ? 'L' : 'M') + x.toFixed(1) + ',' + (wy - A * Math.sin(ph0)).toFixed(1); }
    const wv = el('path', { d, fill: 'none', stroke: IK, 'stroke-width': 1.6, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'data-k': 'sp:w' }, sv); el('animate', { attributeName: 'stroke-dashoffset', from: 1, to: 0, dur: dur + 's', fill: 'freeze' }, wv);
    B.forEach(([nmz, a, b, c], i) => { const x0 = X(a), x1 = X(b), r = el('rect', { x: x0.toFixed(1), y: by, width: Math.max(1, x1 - x0).toFixed(1), height: bh, fill: c || `url(#${gid})`, opacity: 0, 'data-k': 'sp:b' + i }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (i * .12).toFixed(2) + 's', dur: '.35s', fill: 'freeze' }, r);
      if (c) txt(sv, nmz, (x0 + x1) / 2, by + bh / 2 + 5, { size: ph ? 12 : 14, weight: 700, fill: '#2a2a33', k: 'sp:l' + i }); });
    el('rect', { x: 0, y: by, width: W, height: bh, fill: 'none', stroke: IK, 'stroke-width': 1.2, rx: 2 }, sv);
    [[3, '1 km'], [0, '1 m'], [-3, '1 mm'], [-6, '1 μm'], [-9, '1 nm'], [-12, '1 pm']].forEach(([l, s], i) => { const x = X(l); el('line', { x1: x, x2: x, y1: by + bh, y2: by + bh + 6, stroke: IK, 'stroke-width': 1.2 }, sv); const t = txt(sv, s, Math.max(14, Math.min(W - 14, x)), by + bh + 20, { size: 12, fill: SB2 }); t.setAttribute('data-tick', '1'); });
    txt(sv, '波長', 0, by - 8, { anchor: 'start', size: 12, fill: SB2, k: 'sp:ax' }); txt(sv, '波長變短 → 頻率變高 → 能量變大', W, by - 8, { anchor: 'end', size: 12, weight: 700, fill: SB2, k: 'sp:ar' });
    /* 可見光放大 */ const vx0 = X(lg(7.5e-7)), vx1 = X(lg(3.8e-7)), zy = by + bh + 58, zw = Math.min(W * .8, 460), zx = (W - zw) / 2, zh = 30;
    el('path', { d: `M${vx0.toFixed(1)},${by + bh} L${zx},${zy} M${vx1.toFixed(1)},${by + bh} L${zx + zw},${zy}`, stroke: SB2, 'stroke-width': 1, 'stroke-dasharray': '4 4', fill: 'none' }, sv);
    const zr = el('rect', { x: zx, y: zy, width: zw, height: zh, rx: 4, fill: `url(#${gid})`, opacity: 0, 'data-k': 'sp:z' }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (dur * .6).toFixed(2) + 's', dur: '.5s', fill: 'freeze' }, zr);
    const ZX = nm => zx + (750 - nm) / 370 * zw; [[700, '紅'], [620, '橙'], [580, '黃'], [530, '綠'], [470, '藍'], [420, '紫']].forEach(([nm, s], i) => { const t = txt(sv, s, ZX(nm), zy + zh + 18, { size: 13, weight: 700, fill: IK }); t.setAttribute('data-tick', '1'); });
    txt(sv, '750 nm', zx - 6, zy + zh / 2 + 4, { anchor: 'end', size: 12, fill: SB2, k: 'sp:z0' }); txt(sv, '380 nm', zx + zw + 6, zy + zh / 2 + 4, { anchor: 'start', size: 12, fill: SB2, k: 'sp:z1' });
    /* 標記：wavelength（nm）或 frequency */ let lam = null; const fq = p.frequency != null ? p.frequency : p.freq != null ? p.freq : p.f;
    if (fq != null) { const m = String(fq).match(/([\d.eE+-]+)\s*([kKMGTP]?)/), mul = { '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12, P: 1e15 }; if (m) lam = 3e8 / (parseFloat(m[1]) * (mul[m[2]] || 1)); }
    else if (p.wavelength != null || p.lambda != null || p.nm != null) { const v = String(p.wavelength != null ? p.wavelength : p.lambda != null ? p.lambda : p.nm), m = v.match(/([\d.eE+-]+)\s*(km|mm|μm|um|nm|pm|cm|m)?/), mul = { km: 1e3, m: 1, cm: 1e-2, mm: 1e-3, μm: 1e-6, um: 1e-6, nm: 1e-9, pm: 1e-12 }; if (m) lam = parseFloat(m[1]) * (m[2] ? mul[m[2]] : 1e-9); }
    let ty = zy + zh + 50;
    if (lam && lam > 0) { const l = Math.max(L1, Math.min(L0, lg(lam))), x = X(l), band = B.find(b => l <= b[1] && l >= b[2]) || B[0], s = lam >= 1 ? (+lam.toPrecision(3)) + ' m' : lam >= 1e-3 ? (+(lam * 1e3).toPrecision(3)) + ' mm' : lam >= 1e-6 ? (+(lam * 1e6).toPrecision(3)) + ' μm' : lam >= 1e-9 ? (+(lam * 1e9).toPrecision(3)) + ' nm' : (+(lam * 1e12).toPrecision(3)) + ' pm';
      const mk = el('path', { d: `M${x.toFixed(1)},${by - 2} l-7,-12 h14 z`, fill: '#d1453b', opacity: 0, 'data-k': 'sp:mk' }, sv); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: dur + 's', dur: '.3s', fill: 'freeze' }, mk); el('line', { x1: x, x2: x, y1: by, y2: by + bh, stroke: '#d1453b', 'stroke-width': 2.4 }, sv);
      if (band[0] === '可見光') { const zx2 = ZX(Math.max(380, Math.min(750, lam * 1e9))); el('path', { d: `M${zx2.toFixed(1)},${zy - 2} l-7,-12 h14 z`, fill: '#d1453b' }, sv); }
      txt(sv, `${p.label ? p.label + '：' : ''}波長 ${s}${fq != null ? `（${fq}${/[a-z]/i.test(String(fq)) ? '' : ' Hz'}）` : ''} → 屬於${band[0]}`, W / 2, ty, { size: ph ? 14 : 16, weight: 700, fill: '#d1453b', k: 'sp:res' }); ty += 26; }
    txt(sv, p.note || '全部都是光（電磁波），只差在波長：c = λf，波長越短、每個光子能量 E = hf 越大', W / 2, ty, { size: ph ? 12 : 14, fill: SB2, k: 'sp:nt' });
    sv.setAttribute('data-fixed', `-30 0 ${W + 60} ${ty + 14}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- periodic：元素週期表。以前只能列元素文字；
     → 引擎內建 118 個元素的位置與分類，自動排出標準週期表（含鑭系錒系），依分類上色、一欄一欄掃入；
       highlight／group／period／category 會把指定的亮起來、其他變淡；element 給單一元素時下方放大成元素卡；trend 畫趨勢箭頭 ---------- */
  R.periodic = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, SY = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
    const ZH = Array.from('氫氦鋰鈹硼碳氮氧氟氖鈉鎂鋁矽磷硫氯氬鉀鈣鈧鈦釩鉻錳鐵鈷鎳銅鋅鎵鍺砷硒溴氪銣鍶釔鋯鈮鉬鎝釕銠鈀銀鎘銦錫銻碲碘氙銫鋇鑭鈰鐠釹鉕釤銪釓鋱鏑鈥鉺銩鐿鎦鉿鉭鎢錸鋨銥鉑金汞鉈鉛鉍釙砈氡鍅鐳錒釷鏷鈾錼鈽鋂鋦鉳鉲鑀鐨鍆鍩鐒');
    const IN = (z, a) => a.includes(z), RG = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), CAT = [['alkali', '鹼金屬', '#f4b6a6', [3, 11, 19, 37, 55, 87]], ['alkaline', '鹼土金屬', '#f6d29a', [4, 12, 20, 38, 56, 88]], ['transition', '過渡金屬', '#f2e3a4', [...RG(21, 30), ...RG(39, 48), ...RG(72, 80), ...RG(104, 112)]], ['post', '其他金屬', '#cfe0b4', [13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116]], ['metalloid', '類金屬', '#b5dcc8', [5, 14, 32, 33, 51, 52]], ['nonmetal', '非金屬', '#aed4ea', [1, 6, 7, 8, 15, 16, 34]], ['halogen', '鹵素', '#b9c6f0', [9, 17, 35, 53, 85, 117]], ['noble', '鈍氣', '#d3bdee', [2, 10, 18, 36, 54, 86, 118]], ['lanth', '鑭系', '#f0c0d8', RG(57, 71)], ['act', '錒系', '#e8b4c4', RG(89, 103)]];
    const cat = z => CAT.find(c => IN(z, c[3])) || CAT[2], pos = z => { if (z === 1) return [0, 0]; if (z === 2) return [0, 17]; const st = [3, 11, 19, 37, 55, 87], P = st.filter(s => z >= s).length, s0 = st[P - 1], i = z - s0; if (P <= 2) return [P, i < 2 ? i : i + 10]; if (P <= 4) return [P, i];
      if (z >= 57 && z <= 71) return [7, 2 + z - 57]; if (z >= 89 && z <= 103) return [8, 2 + z - 89]; return [P, i < 2 ? i : z < 87 ? z - 72 + 3 : z - 104 + 3]; };
    const W = Math.min(ph ? aw - 40 : 720, 760), c = Math.min(W / 18.2, 40), gp = 3, H7 = 7 * c, top = 34, Yr = r => top + (r < 7 ? r * c : H7 + 12 + (r - 7) * c), Xc = k => k * (W / 18);
    /* 要亮起來的元素 */ const sym = s => { const i = SY.findIndex(q => q.toLowerCase() === String(s).trim().toLowerCase()); return i >= 0 ? i + 1 : ZH.indexOf(String(s).trim()) + 1 || +s || 0; };
    let hl = []; const hp = p.highlight || p.elements || (p.element ? [p.element] : null); if (hp) hl = (Array.isArray(hp) ? hp : String(hp).split(/[,，、\s]+/)).map(sym).filter(z => z > 0);
    if (p.group != null) { const g = +p.group; for (let z = 1; z <= 118; z++) { const [r, k] = pos(z); if (r < 7 && k === g - 1) hl.push(z); } }
    if (p.period != null) { const pr = +p.period; for (let z = 1; z <= 118; z++) { const [r] = pos(z); if (r === pr - 1 || (pr === 6 && r === 7) || (pr === 7 && r === 8)) hl.push(z); } }
    if (p.category) { const q = String(p.category).toLowerCase(), cc = CAT.find(x => q.includes(x[0]) || x[1].includes(q) || q.includes(x[1]) || (/noble|惰性|稀有/.test(q) && x[0] === 'noble') || (/鹼金|alkali metal/.test(q) && x[0] === 'alkali')); if (cc) hl.push(...cc[3]); }
    const any = hl.length > 0;
    for (let z = 1; z <= 118; z++) { const [r, k] = pos(z), x = Xc(k), y = Yr(r), on = IN(z, hl), cg = el('g', { opacity: 0 }, sv), cl = cat(z)[2];
      el('rect', { x: (x + gp / 2).toFixed(1), y: (y + gp / 2).toFixed(1), width: (W / 18 - gp).toFixed(1), height: (c - gp).toFixed(1), rx: 3, fill: cl, stroke: on ? '#d1453b' : 'none', 'stroke-width': on ? 2.4 : 0, 'data-k': 'pt:' + z }, cg);
      const t = txt(cg, SY[z - 1], x + W / 36, y + c / 2 + 5, { size: ph ? 12 : 14, weight: 700, fill: '#2a2a33' }); t.setAttribute('data-tick', '1');
      el('animate', { attributeName: 'opacity', from: 0, to: any && !on ? .28 : 1, begin: (.05 + k * .035 + r * .01).toFixed(2) + 's', dur: '.3s', fill: 'freeze' }, cg); }
    [[5, 2, '*'], [6, 2, '**'], [7, 1, '*'], [8, 1, '**']].forEach(([r, k, s]) => { const t = txt(sv, s, Xc(k) + W / 36, Yr(r) + c / 2 + 5, { size: 12, fill: SUB }); t.setAttribute('data-tick', '1'); });
    for (let g = 1; g <= 18; g++) { const t = txt(sv, String(g), Xc(g - 1) + W / 36, top - 8, { size: 11, fill: SUB }); t.setAttribute('data-tick', '1'); }
    /* 表格上方中間的空白（1～3 週期、3～12 族）放元素卡或趨勢 */ const ex0 = Xc(2) + 8, ex1 = Xc(12) - 8, ey0 = top + 4, eh = 3 * c - 10, one = hl.length === 1 ? hl[0] : 0; let by = Yr(8) + c + 18; const tr = String(p.trend || '');
    if (tr) { const en = /neg|陰電|電負|ioniz|游離|nonmetal|非金屬/i.test(tr), lab = /ioniz|游離/i.test(tr) ? '游離能' : en ? '電負度' : /metal|金屬性/.test(tr) ? '金屬性' : '原子半徑', up = en, inE = !one, ay = inE ? ey0 + eh * .35 : by + 6;
      const ax0 = inE ? ex0 + 6 : 20, ax1 = inE ? ex1 - 6 : W - 20; el('line', { x1: up ? ax0 : ax1, x2: up ? ax1 : ax0, y1: ay, y2: ay, stroke: '#d1453b', 'stroke-width': 3, 'marker-end': marker(sv, '#d1453b'), 'data-k': 'pt:tr' }, sv); const tw = inE ? (ex0 + ex1) / 2 : W / 2; txt(sv, `${lab}：${up ? '越右越大、越上越大' : '越左越大、越下越大'}`, tw, ay + 26, { size: ph ? 13 : 15, weight: 700, fill: '#d1453b', k: 'pt:trl' }); if (!inE) by = ay + 44; }
    /* 圖例 */ const cols = 5, lw = W / cols; CAT.forEach(([, nmz, cl], i) => { const x = (i % cols) * lw, y = by + Math.floor(i / cols) * 24; el('rect', { x: x + 4, y: y - 11, width: 14, height: 14, rx: 3, fill: cl }, sv); txt(sv, nmz, x + 24, y + 2, { anchor: 'start', size: 15, fill: SUB, k: 'pt:lg' + i }); });
    by += Math.ceil(CAT.length / cols) * 24 + 8;
    if (one) { const [r, k] = pos(one), cc = cat(one), cw = Math.min(ex1 - ex0, 300), cx0 = (ex0 + ex1 - cw) / 2, ch = Math.min(eh, 80), card = el('g', { opacity: 0 }, sv), by0 = by; by = ey0 + (eh - ch) / 2; el('rect', { x: cx0, y: by, width: cw, height: ch, rx: 10, fill: cc[2], stroke: '#d1453b', 'stroke-width': 2, 'data-k': 'pt:card' }, card);
      txt(card, SY[one - 1], cx0 + 44, by + ch / 2 + 11, { size: ph ? 28 : 32, weight: 700, fill: '#2a2a33' }); txt(card, `${ZH[one - 1] || ''}　原子序 ${one}`, cx0 + 86, by + ch / 2 - 6, { anchor: 'start', size: ph ? 14 : 16, weight: 700, fill: '#2a2a33' }); txt(card, `${cc[1]}・第 ${r < 7 ? r + 1 : r === 7 ? 6 : 7} 週期${r < 7 ? `・第 ${k + 1} 族` : ''}`, cx0 + 86, by + ch / 2 + 16, { anchor: 'start', size: 12, fill: '#44444e' });
      el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: '1.1s', dur: '.4s', fill: 'freeze' }, card); by = by0; }
    if (p.note) { txt(sv, p.note, W / 2, by + 8, { size: ph ? 12 : 14, fill: SUB, k: 'pt:nt' }); by += 22; }
    sv.setAttribute('data-fixed', `0 0 ${W} ${by}`); sv.dataset.minf = '16'; return sv; };

  /* ---------- phscale：酸鹼 pH 尺度。以前只能寫「pH < 7 酸性」；
     → 引擎畫 0～14 彩色尺度、生活中的東西自動排在上下兩側不互擠（引線指到位置），
       給 ph 或 h（[H⁺]，mol/L）／oh 就算出 pH 並標出來、說明是酸還是鹼、比純水酸幾倍 ---------- */
  R.phscale = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, dk = document.documentElement.classList.contains('dk'), INK = dk ? '#e6e6ea' : '#1d1d22', SUB = dk ? '#a0a0aa' : '#6b6b76', W = Math.min(ph ? aw - 40 : 700, 740), dur = +(p.dur || 1.2), gid = 'phg' + Math.random().toString(36).slice(2, 7);
    const cs = ['#d1342f', '#e0502b', '#ec7a2a', '#f2a52a', '#f0c92b', '#d8d82e', '#a6cf3a', '#4fb84a', '#2fa67a', '#2a9aa3', '#2f7fc4', '#3a63c8', '#5249c0', '#6a3db5', '#7a2fa6'], df = el('defs', {}, sv), gr = el('linearGradient', { id: gid, x1: 0, x2: 1, y1: 0, y2: 0 }, df); cs.forEach((c, i) => el('stop', { offset: (i / 14).toFixed(3), 'stop-color': c }, gr));
    if (dk) sv.classList.add('realc'); const X = v => 26 + (W - 52) * v / 14, by = 120, bh = 30;
    const bar = el('rect', { x: 10, y: by, width: W - 20, height: bh, rx: 6, fill: `url(#${gid})`, 'data-k': 'ph:bar' }, sv); el('animate', { attributeName: 'width', from: 0, to: W - 20, dur: dur + 's', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.3 0 .2 1' }, bar);
    for (let v = 0; v <= 14; v++) { const t = txt(sv, String(v), X(v), by + bh / 2 + 5, { size: ph ? 12 : 14, weight: 700, fill: '#fff' }); t.setAttribute('data-tick', '1'); t.setAttribute('stroke', 'rgba(0,0,0,.35)'); t.setAttribute('stroke-width', '2.2'); t.setAttribute('paint-order', 'stroke'); }
    const itsIn = p.items || p.substances || [['胃酸', 1.5], ['檸檬汁', 2.2], ['可樂', 2.5], ['咖啡', 5], ['牛奶', 6.6], ['純水', 7], ['血液', 7.4], ['海水', 8.1], ['小蘇打水', 8.3], ['肥皂水', 10], ['氨水', 11.5], ['漂白水', 12.5]];
    const its = itsIn.map(q => Array.isArray(q) ? { n: q[0], v: num(q[1]) } : { n: q.name || q.label || q.n, v: num(q.ph != null ? q.ph : q.v != null ? q.v : q.value) }).filter(q => q.n != null).sort((a, b) => a.v - b.v).slice(0, 16);
    const fs = ph ? 12 : 13, tw = s => String(s).length * fs + 8, lv = [[], []], mx = [0, 0]; /* 上下兩側各最多 3 層，貪婪放不擠的層 */
    its.forEach((q, i) => { const x = X(q.v), w = tw(q.n); let side = i % 2, L = -1; for (let tries = 0; tries < 2 && L < 0; tries++) { for (let l = 0; l < 3; l++) { const last = lv[side][l]; if (last == null || last < x - w / 2) { L = l; break; } } if (L < 0) side = 1 - side; } if (L < 0) L = 2; lv[side][L] = x + w / 2; mx[side] = Math.max(mx[side], L + 1);
      const y = side ? by + bh + 24 + L * 22 : by - 14 - L * 22, b0 = (dur * .6 + i * .08).toFixed(2) + 's', g = el('g', { opacity: 0 }, sv);
      el('line', { x1: x, x2: x, y1: side ? by + bh : by, y2: side ? y - 12 : y + 4, stroke: SUB, 'stroke-width': 1, 'stroke-dasharray': '2 3' }, g); el('circle', { cx: x, cy: side ? by + bh : by, r: 2.6, fill: INK }, g); txt(g, q.n, x, y, { size: fs, fill: INK, k: 'ph:i' + i });
      el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: b0, dur: '.3s', fill: 'freeze' }, g); });
    const ly = by + bh + 24 + mx[1] * 22 + 10; txt(sv, '← 酸性（H⁺ 多）', 10, ly, { anchor: 'start', size: ph ? 13 : 15, weight: 700, fill: '#d1342f', k: 'ph:ac' }); txt(sv, '中性', X(7), ly, { size: ph ? 13 : 15, weight: 700, fill: '#4fb84a', k: 'ph:ne' }); txt(sv, '鹼性（OH⁻ 多）→', W - 10, ly, { anchor: 'end', size: ph ? 13 : 15, weight: 700, fill: '#5249c0', k: 'ph:ba' });
    /* 給值就算 pH */ let pv = null, how = ''; const fm = v => { const e = Math.floor(Math.log10(v)), m = v / 10 ** e; return (Math.abs(m - 1) < 1e-9 ? '' : (+m.toFixed(2)) + ' × ') + '10' + String(e).replace('-', '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]); };
    if (p.ph != null || p.value != null) pv = num(p.ph != null ? p.ph : p.value); else if (p.h != null || p.H != null || p.hplus != null) { const h = num(p.h != null ? p.h : p.H != null ? p.H : p.hplus); pv = -Math.log10(h); how = `pH = −log[H⁺] = −log(${fm(h)}) = ${(+pv.toFixed(2))}`; } else if (p.oh != null) { const o = num(p.oh); pv = 14 + Math.log10(o); how = `pOH = −log(${fm(o)}) = ${(+(14 - pv).toFixed(2))} → pH = 14 − pOH = ${(+pv.toFixed(2))}`; }
    let ty = ly + 34;
    if (pv != null && isFinite(pv)) { pv = Math.max(0, Math.min(14, pv)); const x = X(pv), mk = el('g', { opacity: 0 }, sv); el('path', { d: `M${x.toFixed(1)},${by - 2} l-9,-14 h18 z`, fill: INK }, mk); el('rect', { x: x - 2, y: by - 2, width: 4, height: bh + 4, fill: INK, 'data-k': 'ph:mk' }, mk); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (dur + .4).toFixed(2) + 's', dur: '.3s', fill: 'freeze' }, mk);
      if (how) { txt(sv, how, W / 2, ty, { size: ph ? 14 : 16, weight: 700, fill: INK, k: 'ph:how' }); ty += 26; }
      const d7 = 7 - pv, kind = Math.abs(d7) < .05 ? '中性' : d7 > 0 ? '酸性' : '鹼性', fold = 10 ** Math.abs(d7), fs2 = fold >= 1e4 ? fm(fold) : (+fold.toPrecision(3)).toLocaleString();
      txt(sv, `${p.label ? p.label + '：' : ''}pH ${(+pv.toFixed(2))} → ${kind}${kind === '中性' ? '' : `，${kind === '酸性' ? 'H⁺' : 'OH⁻'} 濃度是純水的 ${fs2} 倍`}`, W / 2, ty, { size: ph ? 14 : 16, weight: 700, fill: d7 > .05 ? '#d1342f' : d7 < -.05 ? '#5249c0' : '#4fb84a', k: 'ph:res' }); ty += 26; }
    txt(sv, p.note || 'pH 每差 1，H⁺ 濃度差 10 倍（對數尺度）：pH 3 比 pH 5 酸 100 倍', W / 2, ty, { size: ph ? 12 : 14, fill: SUB, k: 'ph:nt' });
    const y0 = by - 30 - mx[0] * 22; sv.setAttribute('data-fixed', `0 ${y0} ${W} ${ty + 14 - y0}`); sv.dataset.minf = '17'; return sv; };

  /* ---------- atom：波耳原子模型（電子殼層）。以前只能寫「2, 8, 1」；
     → 引擎依原子序（1～36）用填入順序算出每層電子數（含 Cr、Cu 例外），畫原子核（質子／中子數）與一圈圈殼層，
       電子一顆顆依序填進去、各層慢慢轉；最外層（價電子）另外標色，給 charge 畫離子 ---------- */
  R.atom = async p => {
    const sv = el('svg', {}), aw = AW(), ph = aw < 760, SY = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' '), ZH = Array.from('氫氦鋰鈹硼碳氮氧氟氖鈉鎂鋁矽磷硫氯氬鉀鈣鈧鈦釩鉻錳鐵鈷鎳銅鋅鎵鍺砷硒溴氪'), MA = [1, 4, 7, 9, 11, 12, 14, 16, 19, 20, 23, 24, 27, 28, 31, 32, 35, 40, 39, 40, 45, 48, 51, 52, 55, 56, 59, 59, 64, 65, 70, 73, 75, 79, 80, 84];
    const raw = p.element != null ? p.element : p.symbol != null ? p.symbol : p.z != null ? p.z : p.Z != null ? p.Z : p.n != null ? p.n : 'Na', sI = SY.findIndex(s => s.toLowerCase() === String(raw).trim().toLowerCase()), Z = sI >= 0 ? sI + 1 : ZH.indexOf(String(raw).trim()) >= 0 ? ZH.indexOf(String(raw).trim()) + 1 : Math.max(1, Math.min(36, Math.round(num(raw)) || 11));
    const q = Math.round(num(p.charge || 0)), ne = Math.max(0, Z - q), N = p.neutrons != null ? num(p.neutrons) : MA[Z - 1] - Z;
    const ord = [[1, 2], [2, 2], [2, 6], [3, 2], [3, 6], [4, 2], [3, 10], [4, 6]], sh = [0, 0, 0, 0]; let left = ne; ord.forEach(([n, c]) => { const k = Math.min(c, left); sh[n - 1] += k; left -= k; }); if (ne === 24 || ne === 29) { sh[2]++; sh[3]--; }
    const shells = sh.filter((v, i) => v > 0 || sh.slice(i).some(x => x > 0)).filter(v => v > 0), ns = shells.length, val = shells[ns - 1] || 0, dur = +(p.dur || 2.4);
    const R1 = ph ? 140 : 150, r0 = 34, dr = ns > 1 ? (R1 - r0 - 10) / ns : 40, cx = R1 + 10, cy = R1 + 16, cols = ['#2f6fd6', '#2e9d55', '#8b4fc9', '#1aa3a3'];
    const nu = el('circle', { cx, cy, r: r0 - 6, fill: soft('#d1453b', .18), stroke: '#d1453b', 'stroke-width': 2, 'data-k': 'at:nu' }, sv); txt(sv, `${Z} p⁺`, cx, cy - 2, { size: 13, weight: 700, fill: '#d1453b', k: 'at:p' }); txt(sv, `${N} n`, cx, cy + 14, { size: 12, fill: SUB, k: 'at:n' });
    let idx = 0; shells.forEach((m, s) => { const r = r0 + 6 + (s + 1) * dr, vv = s === ns - 1, c = vv ? ACC : cols[s % cols.length];
      el('circle', { cx, cy, r: r.toFixed(1), fill: 'none', stroke: vv ? soft(ACC, .55) : soft('#8a8a96', .45), 'stroke-width': vv ? 1.8 : 1.2, 'stroke-dasharray': vv ? '6 4' : null, 'data-k': 'at:s' + s }, sv);
      const g = el('g', { transform: `rotate(0 ${cx} ${cy})` }, sv); el('animateTransform', { attributeName: 'transform', type: 'rotate', from: `0 ${cx} ${cy}`, to: `${s % 2 ? -360 : 360} ${cx} ${cy}`, dur: (14 + s * 6) + 's', repeatCount: 'indefinite' }, g);
      for (let e = 0; e < m; e++) { const a = -Math.PI / 2 + e * 2 * Math.PI / m, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), d = el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 6.5, fill: c, stroke: '#fff', 'stroke-width': 1.5, opacity: 0 }, g); el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (.3 + idx * Math.min(.12, dur / Math.max(ne, 1))).toFixed(2) + 's', dur: '.25s', fill: 'freeze' }, d); idx++; }
    });
    const nm = `${ZH[Z - 1]} ${SY[Z - 1]}${q ? (Math.abs(q) > 1 ? Math.abs(q) : '') + (q > 0 ? '⁺' : '⁻') : ''}`, tx = ph ? 20 : cx + R1 + 40, ty = ph ? cy + R1 + 40 : cy - 70, A = ph ? 'start' : 'start';
    txt(sv, nm, tx, ty, { anchor: A, size: 24, weight: 700, fill: INK, k: 'at:nm' }); txt(sv, `原子序 ${Z}${q ? `，帶 ${q > 0 ? '+' : '−'}${Math.abs(q)} 電荷 → 電子 ${ne} 個` : `：質子 ${Z}、電子 ${ne}`}`, tx, ty + 30, { anchor: A, size: ph ? 14 : 15, fill: INK, k: 'at:z' });
    txt(sv, `電子排法（內→外）：${shells.join('、')}`, tx, ty + 56, { anchor: A, size: ph ? 14 : 15, weight: 700, fill: cols[0], k: 'at:cfg' });
    const full = val === (ns === 1 ? 2 : 8) || (ns >= 3 && ns < 4 && val === 18), tip = p.note || (full ? '最外層已經填滿 → 很穩定，不太反應' : val <= 3 ? `價電子 ${val} 個 → 容易失去，變成 +${val} 價陽離子` : val >= 5 ? `價電子 ${val} 個 → 容易再搶 ${8 - val} 個，變成 −${8 - val} 價陰離子` : `價電子 ${val} 個 → 傾向和別人共用電子（共價鍵）`);
    txt(sv, `最外層（價電子）${val} 個`, tx, ty + 82, { anchor: A, size: ph ? 14 : 15, weight: 700, fill: ACC, k: 'at:val' }); txt(sv, tip, tx, ty + 106, { anchor: A, size: ph ? 13 : 14, fill: SUB, k: 'at:nt' });
    const FW = ph ? aw - 40 : tx + 330; sv.setAttribute('data-fixed', `0 0 ${FW} ${ph ? ty + 120 : cy + R1 + 20}`); sv.dataset.minf = '17'; return sv; };
  /* ---------- music：五線譜（abcjs）。原本固定 520 寬、比例 1 → 手機上音符很小、兩小節也拉滿整條。
     改成依舞台寬放大（scale），小節多就自動換行（每行最多 4 小節），音符大小跟其他元件的字一樣看得清楚 ---------- */
  if (R.music && window.ABCJS) R.music = async p => {
    const src = String(p.src || ''), body = src.split('\n').filter(l => !/^[A-Za-z]:/.test(l)).join(' '), nm = Math.max(1, (body.match(/\|/g) || []).length), aw = AW(), ph = aw < 760, per = ph ? 2 : 4, sc = ph ? 1.5 : nm > 4 ? 1.4 : 1.8, perLine = Math.min(per, nm), sw = Math.max(260, Math.min(aw / sc - 40, perLine * 160 + 80));
    const h = document.createElement('div'); h.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden'; document.body.appendChild(h);
    const o = { add_classes: true, staffwidth: p.width || sw, scale: sc, paddingtop: 4, paddingbottom: 4, paddingleft: 4, paddingright: 4 }; if (nm > per) o.wrap = { minSpacing: 1.4, maxSpacing: 2.8, preferredMeasuresPerLine: per };
    ABCJS.renderAbc(h, src, o); const sv = h.querySelector('svg'); h.remove(); if (!sv) return document.createElement('div');
    sv.querySelectorAll('.abcjs-note, .abcjs-chord, .abcjs-annotation').forEach((n, i) => n.setAttribute('data-k', 'note' + i)); sv.dataset.minf = '18';
    return sv; };

  /* ---------- geo：標籤擺位。根因：點名一律放在點的右上（+14,−16），三角形左下角的 A 就落在三角形裡、壓到角弧，
     角的標籤再被擠到外面；線段標籤正好壓在線上。→ 點名放在「進出這個點的線之間最大的空隙」正中間；線段標籤往圖形外側（離所有點的重心遠的那邊）推開 ---------- */
  const geo0 = R.geo;
  /* 標籤字色：亮的橘、黃、綠字放在淡色填色（三角形內部）上對比不到 3，排字時會被判成看不清楚而搬到圖外（角 α 跑到外面）→ 字色加深到對比夠，線條顏色不變 */
  const deep = c => { const m = String(c || '').match(/^#([0-9a-f]{6})$/i); if (!m) return c; let n = parseInt(m[1], 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; const L = (.2126 * r + .7152 * g + .0722 * b) / 255; if (L < .42) return c; const k = .42 / L; return '#' + [r, g, b].map(v => Math.round(v * k).toString(16).padStart(2, '0')).join(''); };
  if (geo0) R.geo = async p => { const sv = await geo0(p); try { sv.querySelectorAll('text[data-label]').forEach(t => { const f = t.getAttribute('fill'); const d = deep(f); if (d !== f) t.setAttribute('fill', d); }); } catch (e) { } try {
      const segs = [...sv.querySelectorAll('path[data-k^="seg:"],path[data-k^="vec:"],polygon[data-k^="poly:"]')].flatMap(e => { const ps = e.tagName === 'polygon' ? e.getAttribute('points').trim().split(/\s+/).map(q => q.split(',').map(Number)) : (e.getAttribute('d').match(/-?[\d.]+,-?[\d.]+/g) || []).map(q => q.split(',').map(Number)); const out = []; for (let i = 0; i + 1 < ps.length; i++) out.push([ps[i], ps[i + 1]]); if (e.tagName === 'polygon' && ps.length > 2) out.push([ps[ps.length - 1], ps[0]]); return out; });
      const pts = [...sv.querySelectorAll('circle[data-k^="pt:"]')].map(c => [c.dataset.k.slice(3), +c.getAttribute('cx'), +c.getAttribute('cy')]); if (!pts.length) return sv;
      const gx = pts.reduce((q, a) => q + a[1], 0) / pts.length, gy = pts.reduce((q, a) => q + a[2], 0) / pts.length, near = (a, b) => Math.abs(a[0] - b[0]) < .8 && Math.abs(a[1] - b[1]) < .8;
      pts.forEach(([nm, x, y]) => { const t = sv.querySelector(`text[data-k="pl:${nm}"]`); if (!t) return; const dirs = [];
        segs.forEach(([a, b]) => { if (near(a, [x, y])) dirs.push(Math.atan2(b[1] - y, b[0] - x)); else if (near(b, [x, y])) dirs.push(Math.atan2(a[1] - y, a[0] - x)); else { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, u = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; if (u > .02 && u < .98 && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / Math.sqrt(L2) < .8) { dirs.push(Math.atan2(dy, dx), Math.atan2(-dy, -dx)); } } });
        let th; if (!dirs.length) th = Math.atan2(y - gy, x - gx) || -Math.PI / 4; else { dirs.sort((a, b) => a - b); let best = -1; for (let i = 0; i < dirs.length; i++) { const a = dirs[i], b = i + 1 < dirs.length ? dirs[i + 1] : dirs[0] + 2 * Math.PI, g = b - a; if (g > best + 1e-6) { best = g; th = a + g / 2; } } if (dirs.length === 1) th = dirs[0] + Math.PI; }
        const rr = 22 + 6 * Math.abs(Math.sin(th)), nx = x + rr * Math.cos(th), ny = y + rr * Math.sin(th); t.setAttribute('x', nx.toFixed(1)); t.setAttribute('y', (ny + 7).toFixed(1)); t.setAttribute('data-ax', nx.toFixed(1)); t.setAttribute('data-ay', ny.toFixed(1)); });
      [...sv.querySelectorAll('path[data-k^="seg:"]')].forEach(e => { const m = (e.getAttribute('d').match(/-?[\d.]+,-?[\d.]+/g) || []).map(q => q.split(',').map(Number)); if (m.length < 2) return; const [a, b] = m, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const t = [...sv.querySelectorAll('text[data-label]:not([data-k])')].find(q => Math.abs(+q.getAttribute('data-ax') - mx) < .6 && Math.abs(+q.getAttribute('data-ay') - my) < .6); if (!t) return;
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let nx = -dy / L, ny = dx / L; if ((mx - gx) * nx + (my - gy) * ny < 0) { nx = -nx; ny = -ny; } const off = 14 + 9 * Math.abs(nx);
        const X = mx + nx * off, Y = my + ny * off; t.setAttribute('x', X.toFixed(1)); t.setAttribute('y', (Y + 7).toFixed(1)); t.setAttribute('data-ax', X.toFixed(1)); t.setAttribute('data-ay', Y.toFixed(1)); });
    } catch (e) { } return sv; };

  /* ---------- 圖示找不到（lightbulb、earth、beaker…）就畫成方框：根因是圖示庫名字是 bulb、world、flask。
     查不到時再試：同義詞 → 把連在一起的英文字拆開（lightbulb→light bulb）→ 只用最後一個字 → 去掉複數 s ---------- */
  if (window.ICONS && !ICONS.__mx) { const f0 = ICONS.find.bind(ICONS), SY2 = { lightbulb: 'bulb', 'light bulb': 'bulb', lamp: 'bulb', idea: 'bulb', earth: 'world', planetearth: 'world', beaker: 'flask', 'test tube': 'test-pipe', testtube: 'test-pipe', gear: 'settings', cog: 'settings', smartphone: 'device-mobile', cellphone: 'device-mobile', mobile: 'device-mobile', laptop: 'device-laptop', tv: 'device-tv', television: 'device-tv', student: 'school', students: 'school', money: 'cash', coins: 'coin', factory: 'building-factory', people: 'users', crowd: 'users', man: 'user', woman: 'user', boy: 'user', girl: 'user', flower: 'flower', seed: 'seeding', cell: 'circle-dot', bacterium: 'bacteria', germ: 'virus', magnifier: 'search', magnifyingglass: 'search', thermostat: 'thermometer', ruler: 'ruler', scale: 'scale', balance: 'scale', clock: 'clock', timer: 'clock', boat: 'ship', airplane: 'plane', aeroplane: 'plane', bike: 'bike', bicycle: 'bike' };
    ICONS.__mx = 1; ICONS.find = async q => { const raw = String(q || '').toLowerCase().trim(); let r = await f0(raw); if (r) return r; const tries = []; if (SY2[raw]) tries.push(SY2[raw]); const flat = raw.replace(/[^a-z]/g, ''); if (SY2[flat]) tries.push(SY2[flat]);
      for (let k = 3; k <= flat.length - 3; k++) tries.push(flat.slice(0, k) + ' ' + flat.slice(k)); const ws = raw.split(/[^a-z0-9]+/).filter(Boolean); if (ws.length > 1) tries.push(ws[ws.length - 1]); if (/s$/.test(raw)) tries.push(raw.slice(0, -1));
      for (const t of tries) { r = await f0(t); if (r) return r; } return null; }; }

  /* ---------- atom：殼層圖很大、字很小（17px 殼層數字是配角）→ 主字級當 26，兩顆原子並排（Na⁺ 和 Cl⁻）手機上可以一起縮小，不會被自動收起一顆 ---------- */
  const atom0 = R.atom; if (atom0) R.atom = async p => { const sv = await atom0(p); try { sv.dataset.minf = '26'; } catch (e) { } return sv; };

  /* ---------- logic：邏輯閘電路（數位邏輯）：給布林式 expr 或 gates 清單，引擎排成由左到右的閘電路（課本 ANSI 外形），
     values 給輸入 0/1 → 自動算每條線的值：1 的線橘色加粗、0 的線灰色，輸出旁邊標結果；下一格只改 values，線的顏色會換過去 ---------- */
  const lgParse = src => { const T = String(src).replace(/[·∙⋅*&]/g, ' AND ').replace(/[+|∨]/g, ' OR ').replace(/[⊕^]/g, ' XOR ').replace(/[¬!~]/g, ' NOT ').replace(/([()'’])/g, ' $1 ').split(/\s+/).filter(Boolean).flatMap(t => /^(AND|OR|NOT|XOR|NAND|NOR|XNOR)$/i.test(t) || /^[()'’]$/.test(t) || /^[01]$/.test(t) ? [t] : /^[A-Za-z]+$/.test(t) && t === t.toUpperCase() && t.length > 1 && t.length <= 4 ? t.split('') : [t]);
    let i = 0; const pk = () => T[i], nx = () => T[i++], up = t => String(t || '').toUpperCase();
    const atom = () => { let t = nx(), n; if (t === '(') { n = orE(); if (pk() === ')') nx(); } else if (up(t) === 'NOT') n = { op: 'NOT', a: [atom()] }; else n = { v: t }; while (pk() === "'" || pk() === '’') { nx(); n = { op: 'NOT', a: [n] }; } return n; };
    const andE = () => { let a = atom(); for (;;) { const t = up(pk()); if (t === 'AND' || t === 'NAND') { nx(); a = { op: t, a: [a, atom()] }; } else if (pk() != null && pk() !== ')' && !/^(OR|XOR|NOR|XNOR)$/.test(t)) a = { op: 'AND', a: [a, atom()] }; else return a; } };
    const xorE = () => { let a = andE(); while (/^(XOR|XNOR)$/.test(up(pk()))) { const o = up(nx()); a = { op: o, a: [a, andE()] }; } return a; };
    const orE = () => { let a = xorE(); while (/^(OR|NOR)$/.test(up(pk()))) { const o = up(nx()); a = { op: o, a: [a, xorE()] }; } return a; };
    const tree = orE(), gates = [], key = {}; let k = 0;   /* 同一種運算連在一起（A AND B AND C）合成一顆多輸入閘 */
    const flat = n => { if (!n.op || n.op === 'NOT') return n; const a = n.a.flatMap(c => c.op === n.op && (n.op === 'AND' || n.op === 'OR') ? flat(c).a : [flat(c)]); return { op: n.op, a }; };
    const emit = n => { if (!n.op) return n.v; const ins = n.a.map(emit), sig = n.op + '(' + ins.join(',') + ')'; if (key[sig]) return key[sig]; const id = 'g' + (++k); key[sig] = id; gates.push({ id, type: n.op, in: ins }); return id; };
    const out = emit(flat(tree)); return { gates, out }; };
  R.logic = async p => {
    const sv = el('svg', {}); let G = arr(p.gates).map(g => ({ ...g, type: String(g.type || g.op || 'AND').toUpperCase(), in: arr(g.in || g.inputs).map(String) })), out = p.out != null ? String(p.out) : null;
    { const ex = String(p.expr || p.src || ''), m = ex.match(/^\s*([A-Za-z]\w*)\s*[:=]+\s*(?=\S)/); if (m) p = { ...p, expr: ex.slice(m[0].length), name: p.name || m[1] }; }   /* 「Y = A & B」：等號左邊是輸出名稱，以前 Y 和 = 都被畫成輸入 */
    if (!G.length && (p.expr || p.src)) { const r = lgParse(p.expr || p.src); G = r.gates; out = r.out; }
    if (!G.length) return sv; if (out == null) out = G[G.length - 1].id;
    const byId = Object.fromEntries(G.map(g => [g.id, g])), inputs = []; G.forEach(g => g.in.forEach(s => { if (!byId[s] && !inputs.includes(s)) inputs.push(s); }));
    const lv = {}; const L = id => lv[id] != null ? lv[id] : (lv[id] = byId[id] ? 1 + Math.max(0, ...byId[id].in.map(L)) : 0); G.forEach(g => L(g.id));
    const vals = p.values || {}, has = Object.keys(vals).length > 0, V = {}; inputs.forEach(s => { V[s] = /^[01]$/.test(s) ? +s : vals[s] != null ? (+vals[s] ? 1 : 0) : null; });
    const ev = id => { if (V[id] !== undefined && !byId[id]) return V[id]; if (V[id] !== undefined) return V[id]; const g = byId[id], a = g.in.map(ev); if (a.some(x => x == null)) return (V[id] = null); const t = g.type, s = a.reduce((q, x) => q + x, 0);
      const r = t === 'AND' ? +(s === a.length) : t === 'OR' ? +(s > 0) : t === 'NOT' ? 1 - a[0] : t === 'NAND' ? 1 - +(s === a.length) : t === 'NOR' ? +(s === 0) : t === 'XOR' ? s % 2 : t === 'XNOR' ? 1 - s % 2 : a[0]; return (V[id] = r); };
    G.forEach(g => ev(g.id));
    const DX = AW() < 760 ? 156 : 190, GH = 60, Y = {}, nameW = Math.max(...inputs.map(s => W(s, 24)), 20);
    inputs.forEach((s, i) => { Y[s] = i * 74; });
    const maxL = Math.max(...G.map(g => lv[g.id]));
    for (let l = 1; l <= maxL; l++) { const row = G.filter(g => lv[g.id] === l).map(g => ({ g, y: g.in.reduce((q, s) => q + (Y[s] != null ? Y[s] : 0), 0) / g.in.length })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < row.length; i++) row[i].y = Math.max(row[i].y, row[i - 1].y + Math.max(GH + 30, 40 + row[i - 1].g.in.length * 14)); row.forEach(r => { Y[r.g.id] = r.y; }); }
    const X = id => byId[id] ? lv[id] * DX : 0, on = c => c === 1 ? ACC : c === 0 ? '#9a9aa3' : INK, sw = c => c === 1 ? 4 : 2.6;
    const outX = g => { const t = g.type, b = /^(NAND|NOR|XNOR|NOT)$/.test(t) ? 12 : 0; return X(g.id) + (t === 'NOT' || t === 'BUF' ? 22 : t === 'AND' || t === 'NAND' ? 30 : 34) + b; };
    const srcPt = s => byId[s] ? [outX(byId[s]), Y[s]] : [0, Y[s]];
    const wl = el('g', { 'data-k': 'lwires' }, sv), gl = el('g', {}, sv);
    /* 線路：每一欄閘前面的空隙分成好幾條「垂直通道」，每條線用自己的通道（不會兩條線疊在同一條直線上）；水平段會穿過中間閘的就從下方繞過去 */
    const boxes = G.map(g => [X(g.id) - 48, X(g.id) + 48, Y[g.id] - 34, Y[g.id] + 34, g.id]), bot = Math.max(...Object.values(Y)) + 50;
    const pins = []; G.forEach(g => { const n = g.in.length, x = X(g.id), y = Y[g.id], sp = Math.min(18, 40 / Math.max(1, n - 1)), t = g.type, back = /OR$/.test(t) && t !== 'XOR' ? true : t === 'XOR' || t === 'XNOR';
      g.in.forEach((s, j) => { const py = n === 1 ? y : y + (j - (n - 1) / 2) * sp * 1.15, px = t === 'NOT' || t === 'BUF' ? x - 30 : back ? x - 30 + 6 * (1 - Math.pow((py - y) / 30, 2)) : x - 36; pins.push({ s, g, j, px, py, sp: srcPt(s) }); }); });
    let det = 0, nds = 0; const dsrc = {}; const hit = (y, x0, x1, own) => boxes.some(b => b[4] !== own && y > b[2] && y < b[3] && x1 > b[0] && x0 < b[1]);
    for (let l = 1; l <= maxL; l++) { const W0 = pins.filter(q => lv[q.g.id] === l).sort((a, b) => Math.abs(a.sp[1] - a.py) - Math.abs(b.sp[1] - b.py)), right = l * DX - 52, left = (l - 1) * DX + (l > 1 ? 50 : 16), step = Math.max(7, Math.min(12, (right - left) / Math.max(1, W0.length)));
      W0.forEach((q, k) => { q.mx = right - k * step; }); }
    const fan = {}; pins.forEach(q => { (fan[q.s] = fan[q.s] || []).push(q); });
    pins.forEach(q => { const [sx, sy] = q.sp, c = V[q.s]; let d;
      if (Math.abs(sy - q.py) < .5 && !hit(sy, sx + 2, q.px, byId[q.s] ? q.s : null)) d = `M${sx},${sy} H${q.px}`;
      else if (!hit(sy, sx + 2, q.mx, byId[q.s] ? q.s : null)) d = `M${sx},${sy} H${q.mx} V${q.py} H${q.px}`;
      else { const own = byId[q.s] ? q.s : null; if (dsrc[q.s] == null) dsrc[q.s] = nds++; const x1 = sx + 16 + dsrc[q.s] * 10;
        /* 找一條最接近目標腳位、不穿過中間任何閘的水平高度（課本的「輸入匯流排」走法），都不行才從最下面繞 */
        const cand = [q.py].concat(boxes.flatMap(b => [b[2] - 10 - (det % 3) * 6, b[3] + 10 + (det % 3) * 6])).sort((u, v) => Math.abs(u - q.py) - Math.abs(v - q.py)); let yf = cand.find(y => !hit(y, x1, q.mx, own) && !hit(y, x1, x1 + 1, own));
        if (yf == null) { yf = bot + det * 12; det++; }
        d = Math.abs(yf - q.py) < .5 ? `M${sx},${sy} H${x1} V${q.py} H${q.px}` : `M${sx},${sy} H${x1} V${yf} H${q.mx} V${q.py} H${q.px}`; q.dx = x1; }
      el('path', { d, fill: 'none', stroke: on(c), 'stroke-width': sw(c), 'stroke-linejoin': 'round', 'data-k': `lw:${q.s}>${q.g.id}:${q.j}` }, wl); });
    Object.entries(fan).forEach(([s, L0]) => { if (L0.length < 2) return; const xs = L0.map(q => q.dx != null ? q.dx : q.mx).sort((a, b) => a - b), c = V[s], y = srcPt(s)[1]; xs.slice(0, -1).forEach(x => el('circle', { cx: x, cy: y, r: 4.5, fill: on(c) }, wl)); });
    G.forEach(g => { const x = X(g.id), y = Y[g.id], t = g.type, back = t === 'OR' || t === 'NOR' || t === 'XOR' || t === 'XNOR';
      const gg = el('g', { 'data-k': 'lg:' + g.id, transform: `translate(${x},${y})` }, gl), st = { fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' };
      if (t === 'AND' || t === 'NAND') el('path', { d: 'M-36,-30 H0 A30,30 0 0 1 0,30 H-36 Z', ...st }, gg);
      else if (back) { if (t === 'XOR' || t === 'XNOR') el('path', { d: 'M-42,-30 Q-26,0 -42,30', fill: 'none', stroke: INK, 'stroke-width': 2.6 }, gg); el('path', { d: 'M-34,-30 Q-18,0 -34,30 Q10,30 34,0 Q10,-30 -34,-30 Z', ...st }, gg); }
      else el('path', { d: 'M-30,-26 L22,0 L-30,26 Z', ...st }, gg);
      if (/^(NAND|NOR|XNOR|NOT)$/.test(t)) el('circle', { cx: (t === 'NOT' ? 22 : t === 'NAND' ? 30 : 34) + 6, cy: 0, r: 6, ...st }, gg);
      if (p.names === true || (p.names == null && G.length <= 4)) txt(gg, t, -4, 50, { size: 15, weight: 700, fill: SUB }); });   /* 閘多時不寫名字（外形就看得出來，名字會被走線壓到） */
    inputs.forEach(s => { const g = el('g', { 'data-k': 'li:' + s }, sv); txt(g, s, -14, Y[s] + 8, { anchor: 'end', size: 24, weight: 800 }); el('circle', { cx: 0, cy: Y[s], r: 4, fill: on(V[s]) }, g); if (has && V[s] != null) txt(g, String(V[s]), -nameW - 30, Y[s] + 7, { anchor: 'end', size: 20, weight: 800, fill: on(V[s]), k: 'lvi:' + s + V[s] }); });
    /* 輸出：out 可以是一個、陣列或 {"S":"x2","Cout":"o1"}；沒給就是沒有被別的閘用到的每一顆 */
    const used = new Set(G.flatMap(g => g.in)), OUT = p.out && typeof p.out === 'object' && !Array.isArray(p.out) ? Object.entries(p.out).map(([k, v]) => [String(v), k]) : Array.isArray(p.out) ? p.out.map((v, i) => [String(v), p.out.length > 1 ? 'Y' + (i + 1) : (p.outLabel || 'Y')]) : (() => { const sk = G.filter(g => !used.has(g.id)).map(g => g.id); if (out && !sk.includes(out)) sk.unshift(out); return sk.map((v, i) => [v, sk.length > 1 ? (v === out && p.outLabel ? p.outLabel : 'Y' + (i + 1)) : (p.outLabel || 'Y')]); })();
    const xEnd = Math.max(...OUT.map(([v]) => srcPt(v)[0])) + 50;
    OUT.forEach(([v, nm]) => { if (!byId[v]) return; const [sx, sy] = srcPt(v), c = V[v]; el('path', { d: `M${sx},${sy} H${xEnd}`, stroke: on(c), 'stroke-width': sw(c), 'data-k': 'lwo:' + v }, wl); txt(sv, nm, xEnd + 10, sy + 8, { anchor: 'start', size: 24, weight: 800, k: 'lo:' + nm }); if (has && c != null) txt(sv, '= ' + c, xEnd + 16 + W(nm, 24), sy + 8, { anchor: 'start', size: 24, weight: 800, fill: on(c), k: 'lov:' + nm + c }); });
    { const wd = xEnd + 120 + nameW + 40, aw = AW(); if (wd > aw) sv.dataset.minf = String(Math.min(34, Math.ceil(22 * wd / aw) + 1)); }   /* 手機上閘電路比舞台寬：整張一起縮，不要把輸出裁掉 */
    if (p.expr && p.showExpr !== false) txt(sv, (p.outLabel || 'Y') + ' = ' + p.expr, 0, bot + det * 12 + 40, { anchor: 'start', size: 20, fill: SUB, k: 'lex' });
    return sv; };

  /* ---------- kmap：卡諾圖（2～4 變數）：格雷碼排列、1/0/X 自動填，groups 畫成圈（跨邊界的圈會從兩邊各畫一半），下面列出化簡結果 ---------- */
  R.kmap = async p => {
    const vs = arr(p.vars).map(String).slice(0, 4), n = Math.max(2, vs.length || 4), V0 = vs.length ? vs : 'ABCD'.slice(0, n).split(''), rb = Math.floor(n / 2), cb = n - rb, G2 = k => k === 1 ? ['0', '1'] : ['00', '01', '11', '10'];
    const RL = G2(rb), CL = G2(cb), ones = new Set(arr(p.ones || p.m || p.minterms).map(Number)), dc = new Set(arr(p.dc || p.x || p.dontcare).map(Number)), zeros = p.zeros !== false;
    const S = 66, sv = el('svg', {}), idx = (r, c) => parseInt(RL[r] + CL[c], 2), ox = 0, oy = 0;
    const LA = el('g', {}, sv), LB = el('g', {}, sv), LC = el('g', {}, sv);   /* 格子 → 圈 → 字：圈畫在字下面，不會蓋住 1 */
    el('path', { d: `M${-58},${-58} L0,0`, stroke: INK, 'stroke-width': 2 }, sv); txt(sv, V0.slice(0, rb).join(''), -44, -10, { size: 20, weight: 800, anchor: 'end' }); txt(sv, V0.slice(rb).join(''), -30, -50, { size: 20, weight: 800, anchor: 'start' });
    CL.forEach((g, c) => txt(sv, g, ox + c * S + S / 2, -26, { size: 19, fill: SUB, weight: 700 })); RL.forEach((g, r) => txt(sv, g, -26, oy + r * S + S / 2 + 7, { size: 19, fill: SUB, weight: 700, anchor: 'end' }));   /* 標頭離格子遠一點：跨邊界的圈會伸出格子外 */
    RL.forEach((_, r) => CL.forEach((_, c) => { const m = idx(r, c), v = ones.has(m) ? '1' : dc.has(m) ? 'X' : zeros ? '0' : '', g = el('g', { 'data-k': 'km:' + m }, sv);
      el('rect', { x: c * S, y: r * S, width: S, height: S, fill: '#fff', stroke: '#b9b9c2', 'stroke-width': 1.4, 'data-k': 'kc:' + m }, LA); g.remove(); LC.appendChild(g);
      if (v) txt(g, v, c * S + S / 2, r * S + S / 2 + 9, { size: 26, weight: v === '1' ? 800 : 500, fill: v === '1' ? INK : v === 'X' ? '#8b4fc9' : '#b0b0b8' }); if (p.index === true || (p.index == null && !arr(p.groups).length)) txt(g, String(m), c * S + S - 7, r * S + 15, { size: 12, fill: '#b0b0b8', anchor: 'end' }); }));
    el('rect', { x: 0, y: 0, width: CL.length * S, height: RL.length * S, fill: 'none', stroke: INK, 'stroke-width': 2.2 }, LA);
    const spans = (set, N) => { const L = [...set].sort((a, b) => a - b); if (!L.length) return []; if (L.length === N) return [[0, N - 1, 0]]; const runs = []; let a = L[0], b = L[0]; for (let i = 1; i < L.length; i++) { if (L[i] === b + 1) b = L[i]; else { runs.push([a, b]); a = b = L[i]; } } runs.push([a, b]);
      if (runs.length === 2 && runs[0][0] === 0 && runs[1][1] === N - 1) return [[runs[1][0], N - 1, 1], [0, runs[0][1], -1]]; return runs.map(r => [r[0], r[1], 0]); };
    const terms = []; arr(p.groups).forEach((gp0, gi) => { const gp = Array.isArray(gp0) ? { cells: gp0 } : gp0, cells = arr(gp.cells || gp.m).map(Number), c0 = col(gp.color, gi), rs = new Set(), cs = new Set(), g = el('g', { 'data-k': 'kg:' + (gp.label || gi) }, LB);
      RL.forEach((_, r) => CL.forEach((_, c) => { if (cells.includes(idx(r, c))) { rs.add(r); cs.add(c); } })); const ins = 5 + (gi % 4) * 4;
      spans(rs, RL.length).forEach(([r0, r1, rw]) => spans(cs, CL.length).forEach(([c0_, c1, cw]) => { let x = c0_ * S + ins, y = r0 * S + ins, w = (c1 - c0_ + 1) * S - 2 * ins, h = (r1 - r0 + 1) * S - 2 * ins; if (cw === 1) w += ins + 10; if (cw === -1) { x -= ins + 10; w += ins + 10; } if (rw === 1) h += ins + 10; if (rw === -1) { y -= ins + 10; h += ins + 10; }
        el('rect', { x, y, width: w, height: h, rx: 20, fill: c0, 'fill-opacity': .1, stroke: c0, 'stroke-width': 3 }, g); }));
      if (gp.label) terms.push([gp.label, c0]); });
    if (terms.length || p.result) { let x = 0; const y = RL.length * S + 46, g = el('g', { 'data-k': 'kres' }, sv); const t0 = txt(g, (p.out || 'F') + ' = ', x, y, { anchor: 'start', size: 26, weight: 800 }); void t0; x += W((p.out || 'F') + ' = ', 26) + 4;
      if (terms.length) terms.forEach(([s, c], i) => { if (i) { txt(g, '+', x + 8, y, { anchor: 'start', size: 26, fill: SUB }); x += 34; } txt(g, s, x, y, { anchor: 'start', size: 26, weight: 800, fill: c }); x += W(s, 26) + 6; }); else txt(g, p.result, x, y, { anchor: 'start', size: 26, weight: 800 }); }
    return sv; };

  /* ---------- phasor：相量圖（交流電路、RLC、阻抗）：向量長度依大小比例、角度照給的度數；tail 指定接在誰的頭上（KVL 頭接尾相加）；
     angles 畫兩向量夾角；wave:true 在右邊畫對應的正弦波（同顏色、相位差看得出來） ---------- */
  R.phasor = async p => {
    const sv = el('svg', {}), L = items(p.items || p.vectors || p.phasors), mx = Math.max(...L.map(v => Math.abs(num(v.mag != null ? v.mag : v.v != null ? v.v : 1))), 1e-9), Rr = Math.min(210, Math.max(150, (AW() - (p.wave ? 520 : 80)) / 2)), k = Rr / mx;
    const end = {}, E0 = {}, tip = (v, i) => { const m = num(v.mag != null ? v.mag : v.v != null ? v.v : 1), a = num(v.ang != null ? v.ang : v.angle || 0) * Math.PI / 180, t = v.tail && end[v.tail] ? end[v.tail] : [0, 0]; return [t, [t[0] + m * k * Math.cos(a), t[1] - m * k * Math.sin(a)]]; };
    /* 軸只畫到向量用得到的地方（全部在第一象限時，左邊、下面的負軸縮短，不留一大片空白） */
    const T = L.map((v, i) => { const r = tip(v, i); const id = v.id || v.label || i; E0[id] = r[1]; if (v.label) E0[v.label] = r[1]; return r; }), xs = T.flatMap(q => [q[0][0], q[1][0]]), ys = T.flatMap(q => [q[0][1], q[1][1]]), nx = p.circle ? Rr : Math.max(50, -Math.min(0, ...xs) + 40), ny = p.circle ? Rr : Math.max(50, Math.max(0, ...ys) + 40);
    const ax = el('g', { 'data-k': 'pax' }, sv), am = marker(sv, SUB); el('line', { x1: -nx, y1: 0, x2: Rr + 40, y2: 0, stroke: '#b9b9c2', 'stroke-width': 1.6, 'marker-end': am }, ax); el('line', { x1: 0, y1: ny, x2: 0, y2: -Rr - 40, stroke: '#b9b9c2', 'stroke-width': 1.6, 'marker-end': am }, ax);
    txt(ax, p.xlabel || 'Re', Rr + 44, 24, { size: 18, fill: SUB }); txt(ax, p.ylabel || 'Im', 22, -Rr - 40, { size: 18, fill: SUB, anchor: 'start' });
    if (p.circle) el('circle', { cx: 0, cy: 0, r: Rr, fill: 'none', stroke: '#d5d5dc', 'stroke-width': 1.4, 'stroke-dasharray': '5 6' }, ax);
    const taken = new Set(L.filter(v => v.color).map(v => col(v.color, 0))); let pi = 0; const cOf = v => { if (v.color) return col(v.color, 0); while (taken.has(PAL[pi % PAL.length]) && pi < 16) pi++; const c = PAL[pi++ % PAL.length]; return c; }, CC = L.map(cOf);   /* 沒指定顏色的向量不要和指定的撞色 */
    const used = []; L.forEach((v, i) => { const [t, h] = tip(v, i), c = CC[i], id = v.id || v.label || i; end[id] = h; if (v.label) end[v.label] = h; const g = el('g', { 'data-k': 'ph:' + id }, sv);
      el('line', { x1: t[0], y1: t[1], x2: h[0], y2: h[1], stroke: c, 'stroke-width': v.dash ? 3 : 4.5, 'stroke-dasharray': v.dash ? '8 6' : null, 'stroke-linecap': 'round', 'marker-end': marker(sv, c) }, g);
      if (v.label) { const dx = h[0] - t[0], dy = h[1] - t[1], d = Math.hypot(dx, dy) || 1, cxm = T.reduce((a, q) => a + q[0][0] + q[1][0], 0) / (2 * T.length), cym = T.reduce((a, q) => a + q[0][1] + q[1][1], 0) / (2 * T.length);
        /* 標在向量中段、靠圖形外側（箭頭尖端常是好幾根向量的交會點，標在那裡會疊在一起）；只有從原點出發的星形圖才標在尖端 */ const chain = L.some(q => q.tail), mx = chain ? (t[0] + h[0]) / 2 : h[0] + dx / d * 24, my = chain ? (t[1] + h[1]) / 2 : h[1] + dy / d * 24, sd = chain ? ((mx - cxm) * dy - (my - cym) * dx >= 0 ? 1 : -1) : 0, tw = ((String(v.label).replace(/[_{}]/g, '').length) * 14) / 2;
        let lx = mx + sd * dy / d * (16 + tw), ly = my - sd * dx / d * 24 + 8; let nt = 0; while (used.some(([x, y]) => Math.abs(x - lx) < 50 && Math.abs(y - ly) < 26) && nt++ < 8) { lx += (sd || 1) * dy / d * 26; ly -= (sd || 1) * dx / d * 26; } used.push([lx, ly]); subTxt(g, v.label, lx, ly, { size: 24, weight: 800, fill: c }); } });
    arr(p.angles).forEach((a0, i) => { const a = Array.isArray(a0) ? { from: a0[0], to: a0[1], label: a0[2] } : a0, A = L.find(v => (v.id || v.label) === a.from), B = L.find(v => (v.id || v.label) === a.to); if (!A || !B) return;
      const t1 = num(A.ang || 0) * Math.PI / 180, t2 = num(B.ang || 0) * Math.PI / 180, r = 46 + i * 16, n = 24, P = []; for (let s = 0; s <= n; s++) { const t = t1 + (t2 - t1) * s / n; P.push([r * Math.cos(t), -r * Math.sin(t)]); }
      const g = el('g', { 'data-k': 'pa:' + i }, sv); el('path', { d: 'M' + P.map(q => q.map(z => z.toFixed(1)).join(',')).join(' L'), fill: 'none', stroke: ACC, 'stroke-width': 2.2 }, g); if (a.label) { const tm = (t1 + t2) / 2; txt(g, a.label, (r + 20) * Math.cos(tm), -(r + 20) * Math.sin(tm) + 7, { size: 21, weight: 700, fill: '#c2521d' }); } });
    if (p.wave) { const nar = AW() < 760, H = Rr * (nar ? .55 : .9), x0 = nar ? -Rr : Rr + 110, Wd = nar ? 2 * Rr + 20 : Math.max(300, Math.min(520, AW() - 2 * Rr - 200)), g = el('g', { 'data-k': 'pw', transform: nar ? `translate(0,${Rr + 70 + H})` : null }, sv);   /* 手機：波形放在相量圖下面 */ el('line', { x1: x0, y1: 0, x2: x0 + Wd + 20, y2: 0, stroke: '#b9b9c2', 'stroke-width': 1.6, 'marker-end': am }, g); el('line', { x1: x0, y1: H + 10, x2: x0, y2: -H - 10, stroke: '#b9b9c2', 'stroke-width': 1.6 }, g); txt(g, 't', x0 + Wd + 30, 22, { size: 18, fill: SUB });
      L.filter(v => !v.tail).forEach((v, i) => { const m = num(v.mag != null ? v.mag : v.v != null ? v.v : 1) / mx * H, a = num(v.ang || 0) * Math.PI / 180, c = CC[L.indexOf(v)], P = []; for (let s = 0; s <= 120; s++) { const th = s / 120 * 4 * Math.PI; P.push([x0 + s / 120 * Wd, -m * Math.sin(th + a)]); }
        el('path', { d: 'M' + P.map(q => q.map(z => z.toFixed(1)).join(',')).join(' L'), fill: 'none', stroke: c, 'stroke-width': 3, 'data-k': 'pwv:' + (v.id || v.label || i) }, g); }); }
    if (p.note) richTxt(sv, p.note, 0, (p.wave && AW() < 760 ? 2 * Rr + 150 : ny + 40), { size: 22, fill: SUB, k: 'pn' });
    return sv; };

  /* ---------- scene（sb.js）的箭頭：小點沿箭頭方向跑，看得出「誰傳給誰」 ---------- */
  const scene0 = R.scene;
  /* 一排放不下（手機直式、東西多）：先照原樣排，量實際寬度；太寬就折成幾排（給 at 格子位置）重排，不要整排被縮很小或裁掉 */
  const bw = sv => { try { const h = document.createElement('div'); h.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden'; document.body.appendChild(h); h.appendChild(sv); const b = sv.getBBox ? null : null; let w = 0; const gs = sv.querySelectorAll('g[data-k^="it:"],g[data-k^="gp:"]'); let x0 = 1e9, x1 = -1e9; (gs.length ? [...gs] : [sv]).forEach(g => { const r = g.getBBox(); x0 = Math.min(x0, r.x); x1 = Math.max(x1, r.x + r.width); }); w = x1 - x0; h.remove(); return w; } catch (e) { return 0; } };
  /* 上下兩列之間有箭頭（直的或斜的）：列距加高，箭頭才看得出方向、標籤不會和上一列的說明字疊在一起 */
  const vg = p => { const its = (p.items || []).filter(Boolean), lay = p.layout || 'row', n = its.length, cols = Math.ceil(Math.sqrt(n)), row = (it, i) => Array.isArray(it.at) ? +it.at[1] || 0 : lay === 'column' ? i : lay === 'grid' ? Math.floor(i / cols) : 0, R0 = {}; its.forEach((it, i) => R0[it.id] = row(it, i));
    const cross = (p.arrows || []).filter(a => a && R0[a.from] != null && R0[a.to] != null && R0[a.from] !== R0[a.to]); if (!cross.length || p.vgap != null) return p; const extra = (cross.some(a => a.label) ? 46 : 20) + (its.some(it => it.note) ? 26 : 0); return { ...p, vgap: extra }; };
  /* 箭頭端點先換成 id（老師可能寫第幾個或標籤文字），後面判斷換行、蛇形才對得起來 */
  const sceneIds = p => { if (!p || !Array.isArray(p.items) || !p.arrows) return p; const its = p.items.map((it, i) => it && typeof it === 'object' && (it.id == null || it.id === '') ? { ...it, id: 'i' + i } : it), ob = its.filter(it => it && typeof it === 'object'), f = v => { const h = ob.find(it => it.id === v) || (arr(p.groups).some(g => g && g.id === v) ? { id: v } : null) || ob.find(it => String(it.id) === String(v) || (it.label != null && String(it.label) === String(v))) || (v != null && v !== '' && Number.isInteger(+v) ? ob[+v] : null); return h ? h.id : v; }; return { ...p, items: its, arrows: arr(p.arrows).map(a => Array.isArray(a) ? { from: f(a[0]), to: f(a[1]), label: a[2] } : a && typeof a === 'object' ? { ...a, from: f(a.from), to: f(a.to) } : a) }; };
  const sceneWrap = async p0 => { const p = vg(sceneIds(p0)); const sv = await scene0(p); try { const its = (p.items || []).filter(Boolean), lay = p.layout || 'row'; if (its.length < 3 || its.some(it => Array.isArray(it.at)) || !(lay === 'row' || !['cycle', 'column', 'grid'].includes(lay))) return sv;
      const w = bw(sv), lim = AW(); if (!(w > lim)) return sv; const AR = arr(p.arrows); if (its.length === 3 && !AR.some(a => a && a.label)) { const s3 = await scene0({ ...p, ic: 104, gap: AR.length ? 56 : 28 }); if (bw(s3) <= lim) return s3; }   /* 手機三個東西：縮小間距就排得下一列，不要 2＋1 */
      const c0 = Math.max(1, Math.min(its.length - 1, Math.floor(its.length * lim / w))), rows = Math.ceil(its.length / c0), cols = Math.ceil(its.length / rows); if (rows < 2) return sv;
      if (!AR.length && !arr(p.groups).length) return await scene0({ ...p, layout: 'two', per: cols });   /* 沒有箭頭：最後一列置中 */
      const ar = new Set((p.arrows || []).map(a => a && a.from + '>' + a.to)), snake = [...Array(rows - 1)].every((_, r) => { const a = its[(r + 1) * cols - 1], b = its[(r + 1) * cols]; return a && b && ar.has(a.id + '>' + b.id); });   /* 一條鏈（每排最後一個指到下一排第一個）：蛇形排，箭頭才是直的 */
      return await scene0(vg({ ...p, vgap: undefined, items: its.map((it, i) => { const r = Math.floor(i / cols), c = i % cols; return { ...it, at: [snake && r % 2 ? cols - 1 - c : c, r] }; }) })); } catch (e) { return sv; } };
  if (scene0) R.scene = async p => { const sv = await sceneWrap(p); try { if (p.flow === false) return sv;
      [...sv.querySelectorAll('g[data-k^="ar:"]')].slice(0, 8).forEach((g, i) => { const pth = g.querySelector('path[marker-end]'); if (!pth) return; const d = pth.getAttribute('d'); if (!d) return;
        const lg = live(sv, 'sa' + i); mover(lg, d, 1.7, pth.getAttribute('stroke') || '#6b6b75', i * .35, 5); }); } catch (e) { } return sv; };

  /* ---------- plot（sb.js）加 "trace":"曲線id"（或 true＝第一條）：一個點沿著曲線來回走（切線斜率、速度、極值時用） ---------- */
  const plot0 = R.plot;
  const grid = (sv, p) => { try { if (p.grid === false) return; const cr = sv.querySelector('clipPath rect'); if (!cr) return; const x0 = +cr.getAttribute('x'), y0 = +cr.getAttribute('y'), x1 = x0 + +cr.getAttribute('width'), y1 = y0 + +cr.getAttribute('height');
      const g = el('g', { 'data-k': 'grid', stroke: '#ebebf0', 'stroke-width': 1.2 }); [...sv.querySelectorAll('path')].forEach(q => { const d = q.getAttribute('d') || '', m = d.match(/^M([-\d.]+),([-\d.]+) (v6|h-6)$/); if (!m) return; const a = +m[1], b = +m[2];
        if (m[3] === 'v6' && a > x0 + 1 && a < x1 - 1) el('line', { x1: a, y1: y0, x2: a, y2: y1 }, g); else if (m[3] === 'h-6' && b > y0 + 1 && b < y1 - 1) el('line', { x1: x0, y1: b, x2: x1, y2: b }, g); });
      if (g.childNodes.length) { const df = sv.querySelector('defs'); sv.insertBefore(g, df ? df.nextSibling : sv.firstChild); } } catch (e) { } };
  /* 屬性別名：曲線寫成 fns／functions／f（字或陣列）也接受，不要畫出空座標 */
  /* 座標範圍的別名：寫成 xr、xlim、domain 時以前整個被忽略，圖退回 −5～5，曲線看起來是錯的 */
  const plotFix = p => { const rg = v => Array.isArray(v) && v.length === 2 ? v : v && typeof v === 'object' && v.min != null && v.max != null ? [v.min, v.max] : null; if (p && p.x == null) { const v = rg(p.xr || p.xrange || p.xlim || p.xRange || p.domain || p.xdomain); if (v) p = { ...p, x: v }; } if (p && p.y == null) { const v = rg(p.yr || p.yrange || p.ylim || p.yRange || p.range || p.ydomain); if (v) p = { ...p, y: v }; }
    if (Array.isArray(p.points)) p = { ...p, points: p.points.map(q => Array.isArray(q) ? { at: [q[0], q[1]], label: q[2] } : q && typeof q === 'object' && q.at == null && !q.on && q.x != null && q.y != null && isFinite(num(q.x)) && isFinite(num(q.y)) ? { ...q, at: [num(q.x), num(q.y)] } : q) };   /* 點寫成 {x, y} 或 [x, y, 名字]：以前沒有 at 就整個點不見 */
    if (p.curves) return p; const L = arr(p.fns || p.functions || p.funcs || p.f);   /* lines 是切線／垂直線，不是曲線 */ if (!L.length) return p; return { ...p, curves: L.map((c, i) => typeof c === 'string' ? { id: 'f' + i, f: c } : { id: c.id || 'f' + i, ...c, f: c.f || c.fn || c.expr || c.y }) }; };
  if (plot0) R.plot = async p => { p = plotFix(p); const sv = await plot0(p); grid(sv, p); try { const cr = sv.querySelector('clipPath rect'); if (cr) { const x0 = +cr.getAttribute('x'), y0 = +cr.getAttribute('y'), x1 = x0 + +cr.getAttribute('width'), y1 = y0 + +cr.getAttribute('height');
        sv.querySelectorAll('g[data-k^="line:"] path').forEach(e => { const m = (e.getAttribute('d') || '').match(/^M\s*(-?[\d.]+)[ ,](-?[\d.]+)\s*L\s*(-?[\d.]+)[ ,](-?[\d.]+)\s*$/); if (!m) return; let [ax, ay, bx, by] = m.slice(1).map(Number), t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
          for (const [pp, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) { if (Math.abs(pp) < 1e-9) { if (q < 0) return; continue; } const r = q / pp; if (pp < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
          if (t0 >= t1 || (t0 === 0 && t1 === 1)) return; e.setAttribute('d', `M${(ax + t0 * dx).toFixed(1)},${(ay + t0 * dy).toFixed(1)} L${(ax + t1 * dx).toFixed(1)},${(ay + t1 * dy).toFixed(1)}`); }); } } catch (e) { }   /* 割線、切線延伸出座標框外（畫到 x 軸下面）→ 跟曲線一樣裁在框內 */ try { if (!p.trace) return sv;
      const g = sv.querySelector(p.trace === true ? 'g[data-k^="curve:"]' : `g[data-k="curve:${String(p.trace).replace(/"/g, '')}"]`) || sv.querySelector('g[data-k^="curve:"]'); const pth = g && g.querySelector('path[data-pts]'); if (!pth) return sv;
      const cr = sv.querySelector('clipPath rect'); const bx = cr ? [+cr.getAttribute('x'), +cr.getAttribute('y'), +cr.getAttribute('width'), +cr.getAttribute('height')] : null;
      const pts = JSON.parse(pth.dataset.pts).filter(q => !bx || (q[0] >= bx[0] && q[0] <= bx[0] + bx[2] && q[1] >= bx[1] && q[1] <= bx[1] + bx[3])); if (pts.length < 4) return sv;
      const d = 'M' + pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'), c = pth.getAttribute('stroke') || ACC, lg = live(sv, 'tr');
      const dot = el('g', {}, lg); el('circle', { r: 13, fill: c, opacity: .18 }, dot); el('circle', { r: 7.5, fill: c, stroke: '#fff', 'stroke-width': 2.5 }, dot);
      el('animateMotion', { path: d, dur: '5s', repeatCount: 'indefinite', keyPoints: '0;1;0', keyTimes: '0;.5;1', calcMode: 'spline', keySplines: '.45 0 .55 1;.45 0 .55 1' }, dot); } catch (e) { } return sv; };

  /* ---------- tree：模型常寫成 root 是字、children 放在外層，或節點用 t／text／name 當名字 → 整理成引擎要的巢狀格式（不然只畫出一個根） ---------- */
  const tree0 = R.tree;
  if (tree0) R.tree = async p => { const fix = n => { if (n == null || typeof n !== 'object') return n; const o = { ...n }; if (o.label == null) { const l = o.t != null ? o.t : o.text != null ? o.text : o.name; if (l != null) o.label = String(l); } if (Array.isArray(o.children)) o.children = o.children.map(fix); return o; };
    let root = p.root; if (root == null || typeof root !== 'object') root = { label: String(root == null ? (p.title || p.label || '') : root), children: p.children || p.items || [] }; const r2 = fix(root), sv = await tree0({ ...p, root: r2 });
    /* 葉子很多、手機放不下：整棵縮小一點（不要被裁掉右半邊） */
    try { let lv = 0; (function w(n) { const k = (n && n.children) || []; if (!k.length) lv++; k.forEach(w); })(r2); const est = lv * 112, aw = AW(); if (p.dir !== 'LR' && est > aw) sv.setAttribute('data-minf', String(Math.min(30, Math.ceil(20 * est / aw)))); } catch (e) { }
    return sv; };
  /* ---------- table：窄舞台上欄位多、字長 → 格子內換行（每欄限寬），不要整張被裁掉 ---------- */
  const table0 = R.table;
  /* 表頭寫在第一列、沒寫 head：以前表頭和資料長得一樣，看不出哪一列是標題 */
  const headFix = p => { if (p && !Array.isArray(p.rows)) { const D = [p.data, p.cells, p.body, p.items, p.values].find(v => Array.isArray(v) && v.length); if (D && Array.isArray(D[0])) p = { ...p, rows: D }; else if (D && D[0] && typeof D[0] === 'object') { const K = Object.keys(D[0]); p = { ...p, head: p.head || p.header || K, rows: D.map(o => K.map(k => o[k] ?? '')) }; } else if (p.rows && typeof p.rows === 'object') p = { ...p, rows: Object.entries(p.rows).map(([k, v]) => [k, ...arr(v)]) }; }
    if (!p || p.head) return p; const h = p.header || p.headers || (Array.isArray(p.columns) && typeof p.columns[0] === 'string' ? p.columns : null); if (h) return { ...p, head: h }; const L = p.rows; if (!Array.isArray(L) || L.length < 2 || !Array.isArray(L[0]) || p.hl) return p;
    const nu = v => /^\s*[-−+]?[\d.,]+\s*%?\s*$/.test(String(v)), h0 = L[0]; if (h0.some(v => String(v).trim() && nu(v))) return p; return String(h0[0] ?? '').trim() === '' || h0.length >= 3 || L.slice(1).every(q => Array.isArray(q) && q.slice(1).some(nu)) ? { ...p, head: h0, rows: L.slice(1) } : p; };
  if (table0) R.table = async p => { p = headFix(p); const d = await table0(p); try { const nc = Math.max(1, ...[p.head || []].concat(p.rows || []).map(r => (r || []).length)), aw = AW(); if (aw < 900 && nc >= 3) d.querySelectorAll('td,th').forEach(c => { c.style.whiteSpace = 'normal'; c.style.minWidth = '64px'; c.style.maxWidth = Math.max(84, Math.floor((aw - 40) / nc) - 18) + 'px'; c.style.padding = '9px 10px'; c.style.wordBreak = 'break-word'; }); if (aw < 900 && nc >= 3) { const t = d.querySelector('table'); if (t) t.style.width = Math.min(aw - 60, nc * 170) + 'px'; } } catch (e) { } return d; };

  /* ---------- 鋼琴（實物）：深色模式也維持白鍵白、黑鍵黑（反相回來） ---------- */
  const keys0 = R.keys;
  if (keys0) R.keys = async p => { const sv = await keys0(p); try { sv.classList.add('realc'); sv.setAttribute('data-minf', '30'); } catch (e) { } return sv; };
  /* 陣列格子很多（手機直式放不下）：格子裡的數字才是主角（24px），上面的索引小字可以跟著縮一點，不要整排被裁掉 */
  const cells0 = R.cells;
  if (cells0) R.cells = async p => { const I = arr(p.items); if (!p.cells && I.length && I.every(x => x && x.r != null && x.c != null) && R.matrix) {   /* 給了列、行座標＝二維格子 → 用矩陣畫，不要排成一排 */
      const nr = Math.max(num(p.rows) || 0, ...I.map(x => num(x.r) + 1)), nc = Math.max(num(p.cols) || 0, ...I.map(x => num(x.c) + 1)), M = [...Array(Math.min(12, nr))].map(() => Array(Math.min(12, nc)).fill(p.fill != null ? String(p.fill) : '0'));
      I.forEach(x => { if (M[num(x.r)] && num(x.c) < M[0].length) M[num(x.r)][num(x.c)] = String(x.t != null ? x.t : x.v != null ? x.v : x.label != null ? x.label : ''); }); return R.matrix({ rows: M, name: p.name, note: p.title || p.note, bracket: p.bracket != null ? p.bracket : '' }); }
    if (!p.cells) { const L = arr(p.items || p.values || p.array || p.data); if (L.length) p = { ...p, cells: L.map(x => x && typeof x === 'object' ? String(x.t != null ? x.t : x.v != null ? x.v : x.label != null ? x.label : '') : String(x)) }; } if (!arr(p.cells).length) throw new Error('cells 沒有內容'); const sv = await cells0(p); try { if ((p.cells || []).length > 7) sv.setAttribute('data-minf', '26'); } catch (e) { } return sv; };

  /* ---------- text（sb.js）：兩行以上自動變條列（左邊小圓點對齊），一行的當重點句（字粗一點） ---------- */
  const text0 = R.text;
  if (text0) R.text = async p => { if (p.src == null) p = { ...p, src: arr(p.items || p.points || p.lines || p.text || p.list).map(x => typeof x === 'string' ? x : (x && (x.label || x.t || x.text)) || '') }; const d = await text0(p); try { const n = d.children.length; d.classList.add(n > 1 ? 'mxl' : 'mx1'); } catch (e) { } return d; };

  /* ---------- svg（模型自己畫的）：刺眼的純色（red、#00f…）換成同一套調色盤，線條端點圓角，跟其他元件同一個風格 ---------- */
  const svg0 = R.svg, PALMAP = { red: '#d1453b', '#ff0000': '#d1453b', '#f00': '#d1453b', blue: '#2f6fd6', '#0000ff': '#2f6fd6', '#00f': '#2f6fd6', green: '#2e9d55', '#00ff00': '#2e9d55', '#0f0': '#2e9d55', '#008000': '#2e9d55', lime: '#2e9d55', orange: '#e0662b', '#ffa500': '#e0662b', yellow: '#e5b000', '#ffff00': '#e5b000', '#ff0': '#e5b000', gold: '#e5b000', purple: '#8a4fd0', '#800080': '#8a4fd0', magenta: '#c04aa8', '#ff00ff': '#c04aa8', cyan: '#1a9fb0', '#00ffff': '#1a9fb0', gray: '#8a8a93', grey: '#8a8a93', black: '#111', '#000': '#111', '#000000': '#111', brown: '#8a5a33', pink: '#e07aa0', navy: '#23468f', darkblue: '#23468f', darkgreen: '#1f6e3b', lightblue: '#bcd3f5', lightgreen: '#cdebd6', lightgray: '#e4e4ea', lightgrey: '#e4e4ea' };
  if (svg0) R.svg = async p => { const sv = await svg0(p); try { sv.setAttribute('stroke-linecap', 'round'); sv.setAttribute('stroke-linejoin', 'round');
      sv.querySelectorAll('[fill],[stroke]').forEach(e => ['fill', 'stroke'].forEach(a => { const v = (e.getAttribute(a) || '').trim().toLowerCase(); if (PALMAP[v]) e.setAttribute(a, PALMAP[v]); })); } catch (e) { } return sv; };

  /* ---------- 欄位別名（根因：模型串流時常把 items 寫成 data／events／slices、label 寫成 name／title、v 寫成 value…，
     每個元件只認一種寫法就會畫出空框）→ 進元件前統一整理成元件要的格式，所有通用元件共用這一層 ---------- */
  const LISTK = { bars: 'items', pie: 'items', steps: 'items', timeline: 'items', cycle: 'items', quad: 'items', stat: 'items', pyramid: 'items', fraction: 'items', check: 'items', chat: 'msgs', derive: 'steps', sentence: 'words', venn: 'sets', compare: 'cols', formula: 'parts', dots: 'groups', io: 'in' };
  const ALTK = ['items', 'data', 'list', 'steps', 'events', 'slices', 'values', 'points', 'entries', 'messages', 'msgs', 'dialogue', 'lines', 'words', 'tokens', 'parts', 'levels', 'layers', 'stages', 'phases', 'options', 'groups', 'sets', 'cols', 'columns', 'conditions', 'facts'];
  const pick = (o, ks) => { for (const k of ks) if (o[k] != null && o[k] !== '') return o[k]; };
  const OKY = /^(ok|yes|y|true|pass|done|成立|對|是|✓|v)$/i, OKN = /^(no|n|false|fail|x|✗|不成立|錯|否)$/i;
  const normIt = (kind, x) => { if (!x || typeof x !== 'object' || Array.isArray(x)) return x; const o = { ...x };
    if (kind === 'timeline' && o.label == null) { const l = pick(o, ['event', 'what', 'title', 'name', 'text', 'desc', 'content']); if (l != null) o.label = String(l); }
    if (o.label == null) { const l = pick(o, ['title', 'name', 'text', 'term', 'item', 'key']); if (l != null) o.label = String(l); }
    if (o.v == null) { const v = pick(o, ['value', 'val', 'count', 'amount', 'percent', 'y', 'n']); if (v != null && kind !== 'fraction') o.v = v; }
    if (o.note == null) { const n = pick(o, ['desc', 'description', 'detail', 'sub', 'subtitle', 'info']); if (n != null) o.note = String(n); }
    if (kind === 'timeline' && o.t == null) { const t = pick(o, ['year', 'date', 'time', 'when', 'period']); if (t != null) o.t = String(t); }
    if (kind === 'check' && o.ok == null) { let k = pick(o, ['done', 'checked', 'pass', 'status', 'state', 'result', 'value']); if (typeof k === 'string') k = OKY.test(k.trim()) ? true : OKN.test(k.trim()) ? false : null; if (k != null) o.ok = !!k; }
    if (kind === 'chat') { if (o.who == null) { const w = pick(o, ['speaker', 'role', 'name', 'from', 'by']); if (w != null) o.who = String(w); } if (o.t == null) { const t = pick(o, ['text', 'msg', 'message', 'content', 'say', 'line', 'label']); if (t != null) o.t = String(t); } if (o.tr == null && o.translation != null) o.tr = o.translation; }
    if (kind === 'sentence' && o.t == null) { const t = pick(o, ['word', 'text', 'label', 'w']); if (t != null) o.t = String(t); if (o.tag == null && o.pos != null) o.tag = o.pos; if (o.tag == null && o.role != null) o.tag = o.role; }
    return o; };
  const side = c => { if (c == null) return null; if (Array.isArray(c)) return { items: c }; if (typeof c !== 'object') return { title: String(c), items: [] }; const o = { ...c }; if (o.title == null) { const t = pick(o, ['label', 'name', 'term', 'heading']); if (t != null) o.title = String(t); } if (!o.items) { const L = pick(o, ['points', 'list', 'features', 'traits', 'facts', 'values', 'data']); if (L) o.items = arr(L); } return o; };
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const normP = (kind, p0) => { if (!p0 || typeof p0 !== 'object') return p0; const p = { ...p0 }, LK = LISTK[kind];
    /* 資料寫成 {冰:0.92, 水:1} 或 labels＋values 兩排：以前讀不到，長條圖剩一條小線、對照表出現 [object Object] */
    if (LK === 'items' && !Array.isArray(p.items)) { const o = [p.items, p.data, p.values].find(isObj); if (o) p.items = Object.entries(o).map(([k, v]) => isObj(v) ? { label: k, ...v } : kind === 'bars' || kind === 'pie' || kind === 'stat' || kind === 'pyramid' ? { label: k, v } : { label: k, note: String(v) });
      else { const lb = p.labels || p.categories || p.names, vs = [p.values, p.data, p.v, p.y].find(Array.isArray); if (Array.isArray(lb) && vs && vs.length === lb.length && !vs.some(x => x && typeof x === 'object')) p.items = lb.map((l, i) => ({ label: String(l), v: vs[i], t: kind === 'timeline' ? String(l) : undefined, ...(kind === 'timeline' ? { label: String(vs[i]) } : {}) })); } }
    if (kind === 'compare' && isObj(p.rows)) p.rows = Object.entries(p.rows).map(([k, v]) => [k, ...arr(v)]);
    if (kind === 'formula' && !Array.isArray(p.parts)) { const w = [p.where, p.symbols, p.vars, p.legend, p.terms].find(v => v && typeof v === 'object'); if (w) p.parts = Array.isArray(w) ? w : Object.entries(w).map(([t, label]) => ({ t, label: String(label) })); }
    if (kind === 'check' && Array.isArray(p.items)) p.items = p.items.map(x => { const o = typeof x === 'string' ? { label: x } : x, m = o && o.ok == null && String(o.label || o.text || o.title || '').match(/^\s*([✓✔☑✅○✗✘✕✖❌×])\s*(.+)$/); return m ? { ...o, label: m[2], ok: /[✓✔☑✅○]/.test(m[1]) } : x; });
    if (kind === 'compare' && !Array.isArray(p.cols)) { const L = [pick(p, ['left', 'a', 'A', 'first', 'x']), pick(p, ['right', 'b', 'B', 'second', 'y']), pick(p, ['third', 'c', 'C'])].filter(v => v != null); if (L.length >= 2) p.cols = L.map(side); else if (Array.isArray(p.columns)) p.cols = p.columns.map(side); }
    else if (kind === 'compare') p.cols = p.cols.map(side);
    /* 對照表寫成表格的樣子（rows：[項目, 左, 右]）：以前整列被接成一串字、兩欄都是空的 */
    if (kind === 'compare' && Array.isArray(p.cols) && Array.isArray(p.rows) && p.rows.length && p.rows.every(q => Array.isArray(q) || (q && typeof q === 'object'))) { const Q = p.rows.map(q => Array.isArray(q) ? q : [q.label ?? q.name ?? q.title ?? '', ...(Array.isArray(q.values || q.cells || q.items) ? q.values || q.cells || q.items : [q.left ?? q.a, q.right ?? q.b])]), n = p.cols.length, lead = Q.every(q => q.length > n); p.cols = p.cols.map((c, i) => ({ ...c, items: c && c.items && c.items.length ? c.items : Q.map(q => String(q[i + (lead ? 1 : 0)] ?? '')) })); if (lead) p.rows = Q.map(q => String(q[0] ?? '')); else delete p.rows; }
    if (kind === 'venn') { if (!Array.isArray(p.sets)) { const L = [pick(p, ['a', 'A', 'left', 'first']), pick(p, ['b', 'B', 'right', 'second']), pick(p, ['c', 'C', 'third'])].filter(v => v != null); if (L.length >= 2) p.sets = L; }
      if (Array.isArray(p.sets)) p.sets = p.sets.map(sv => { const o = side(sv) || {}; return { ...o, label: o.label != null ? o.label : o.title }; });
      if (p.both == null) { const b = pick(p, ['inter', 'intersection', 'common', 'overlap', 'shared', 'middle', 'ab']); if (b != null) p.both = arr(b); } }
    if (kind === 'card') { if (p.def == null) { const d = pick(p, ['definition', 'desc', 'description', 'meaning', 'explain', 'text', 'body']); if (d != null) p.def = String(d); } if (p.eg == null) { const e = pick(p, ['example', 'examples', 'ex', 'note', 'foot']); if (e != null) p.eg = Array.isArray(e) ? e.join('；') : String(e); } if (p.points == null) { const q = pick(p, ['items', 'facts', 'notes', 'list']); if (q != null) p.points = arr(q).map(x => typeof x === 'object' && x ? String(x.label || x.t || x.text || '') : String(x)); } if (p.term == null && p.title == null) { const t = pick(p, ['word', 'name', 'label', 'concept']); if (t != null) p.term = String(t); } }
    if (kind === 'gauge' && p.v == null && p.value != null) p.v = p.value;
    if (kind === 'sentence' && !Array.isArray(p.words)) { const t = pick(p, ['words', 'text', 'sentence', 'src']); if (typeof t === 'string') p.words = t.split(/\s+/).filter(Boolean).map(w => ({ t: w })); }
    if (kind === 'io') { if (p.in == null) { const v = pick(p, ['inputs', 'input', 'reactants', 'from']); if (v != null) p.in = arr(v); } if (p.out == null) { const v = pick(p, ['outputs', 'output', 'products', 'to']); if (v != null) p.out = arr(v); } if (p.box == null) { const v = pick(p, ['process', 'label', 'name', 'title', 'f']); if (v != null) p.box = String(v); } }
    if (LK && LK !== 'in' && !Array.isArray(p[LK]) && !(kind === 'stat' && p.v != null) && !(kind === 'fraction' && p.d != null) && !(kind === 'dots' && p.groups == null && (p.hl != null || p.k != null))) { for (const k of ALTK) if (k !== LK && Array.isArray(p[k])) { p[LK] = p[k]; break; } }
    if (LK && Array.isArray(p[LK]) && LK !== 'in') p[LK] = p[LK].map(x => normIt(kind, x));
    /* 標籤自己就是顏色（紅光、綠光、藍光）：長條用那個顏色，不要「藍光」配綠色 */
    if ((kind === 'bars' || kind === 'pie') && Array.isArray(p.items) && p.items.length > 1 && p.items.every(x => x && typeof x === 'object' && !x.color && /[紅橙橘黃綠藍靛紫]/.test(x.label || ''))) p.items = p.items.map(x => ({ ...x, color: String(x.label).match(/[紅橙橘黃綠藍靛紫]/)[0].replace('靛', '藍') }));
    if (kind === 'derive' && Array.isArray(p.steps)) p.steps = p.steps.map(st => typeof st === 'string' && /^\s*=/.test(st) ? { r: st.replace(/^\s*=\s*/, '') } : st && typeof st === 'object' && st.r == null && st.l == null && (st.t != null || st.label != null || st.text != null) ? { ...st, r: String(st.t != null ? st.t : st.label != null ? st.label : st.text).replace(/^\s*=\s*/, '') } : st);
    return p; };
  Object.keys(LISTK).concat(['card', 'gauge']).forEach(k => { const f = R[k]; if (f) R[k] = p => f(normP(k, p)); });

  /* ---------- 別名：模型偶爾會寫不存在的種類名（barchart、equation、list…），對到最接近的元件，不要變成「畫不出來」 ---------- */
  const AL = { flow: 'steps', workflow: 'steps', chain: 'steps', progress: 'bars', progress_bars: 'bars', column: 'bars', column_chart: 'bars', bar_chart: 'bars', pie_chart: 'pie', check_list: 'check', key_points: 'text',  causal: 'steps', causal_chain: 'steps', stats: 'stat', kpi: 'stat', metric: 'stat', metrics: 'stat', numbers: 'stat', bignum: 'stat', big_number: 'stat', quote_card: 'card', barchart: 'bars', bar: 'bars', chart: 'bars', histogram: 'bars', piechart: 'pie', donut: 'pie', equation: 'tex', latex: 'tex', math: 'tex', eq: 'tex', list: 'text', bullets: 'text', points: 'text', note: 'text', vs: 'compare', versus: 'compare', comparison: 'compare',
    process: 'steps', procedure: 'steps', hierarchy: 'pyramid', levels: 'pyramid', checklist: 'check', conditions: 'check', calc: 'derive', derivation: 'derive', steps_math: 'derive', dialogue: 'chat', conversation: 'chat', grammar: 'sentence', ratio: 'fraction', number_line: 'numline', numberline: 'numline',
    function: 'plot', graph2d: 'plot', linechart: 'plot', flowchart: 'graph', mindmap: 'graph', definition: 'card', concept: 'card', keyword: 'card', loop: 'cycle', events: 'timeline', history: 'timeline', smiles: 'chem', bohr: 'atom', bohr_model: 'atom', atomic_structure: 'atom', electron_shells: 'atom', shells: 'atom', ion: 'atom', ph_scale: 'phscale', ph: 'phscale', acidity: 'phscale', acid_base: 'phscale', ph_value: 'phscale', periodic_table: 'periodic', periodictable: 'periodic', elements: 'periodic', element: 'periodic', em_spectrum: 'spectrum', electromagnetic_spectrum: 'spectrum', electromagnetic: 'spectrum', visible_light: 'spectrum', tower_of_hanoi: 'hanoi', towers_of_hanoi: 'hanoi', hanoi_tower: 'hanoi', refraction: 'snell', snells_law: 'snell', snell_law: 'snell', total_internal_reflection: 'snell', critical_angle: 'snell', energy_conservation: 'energycons', mechanical_energy: 'energycons', roller_coaster: 'energycons', rollercoaster: 'energycons', skate_park: 'energycons', central_dogma: 'dna', transcription: 'dna', translation_bio: 'dna', protein_synthesis: 'dna', codon: 'dna', codons: 'dna', mrna: 'dna', genetic_code: 'dna', atwood_machine: 'atwood', pulley: 'atwood', pulleys: 'atwood', tension: 'atwood', one_point_perspective: 'perspective', two_point_perspective: 'perspective', vanishing_point: 'perspective', perspective_drawing: 'perspective', color_wheel: 'colorwheel', color_harmony: 'colorwheel', color_scheme: 'colorwheel', complementary_colors: 'colorwheel', color_theory: 'colorwheel', torque: 'lever', seesaw: 'lever', moment: 'lever', moments: 'lever', lever_arm: 'lever', binary_search: 'bsearch', binarysearch: 'bsearch', bisection_search: 'bsearch', search_array: 'bsearch', right_triangle: 'triangle', sohcahtoa: 'triangle', trig_ratios: 'triangle', pythagoras: 'triangle', pythagorean: 'triangle', pythagorean_theorem: 'triangle', compound_interest: 'interest', simple_interest: 'interest', compounding: 'interest', exponential_growth: 'interest', investment: 'interest', savings: 'interest', chemical_equilibrium: 'equilibrium', le_chatelier: 'equilibrium', lechatelier: 'equilibrium', equilibrium_shift: 'equilibrium', reversible_reaction: 'equilibrium', inclined_plane: 'incline', ramp: 'incline', slope_block: 'incline', block_on_incline: 'incline', circular_motion: 'circular', centripetal: 'circular', uniform_circular_motion: 'circular', centripetal_force: 'circular', collision1d: 'collision', momentum: 'collision', elastic_collision: 'collision', inelastic_collision: 'collision', conservation_of_momentum: 'collision', carts: 'collision', complex_plane: 'complex', complex_number: 'complex', complex_numbers: 'complex', argand: 'complex', complex_multiply: 'complex', complex_add: 'complex', recursion_tree: 'recursion', call_tree: 'recursion', recursive: 'recursion', fibonacci: 'recursion', factorial: 'recursion', call_stack: 'recursion', base_conversion: 'baseconv', radix: 'baseconv', binary_conversion: 'baseconv', dec2bin: 'baseconv', number_base: 'baseconv', to_binary: 'baseconv', hex_conversion: 'baseconv', heating_curve: 'heating', phase_change: 'heating', phase_changes: 'heating', latent_heat: 'heating', cooling_curve: 'heating', law_of_large_numbers: 'lln', coin_flip: 'lln', coinflip: 'lln', dice_roll: 'lln', simulation: 'lln', monte_carlo: 'lln', probability_sim: 'lln', bfs: 'graphalgo', dfs: 'graphalgo', dijkstra: 'graphalgo', shortest_path: 'graphalgo', graph_search: 'graphalgo', graph_traversal: 'graphalgo', mst: 'graphalgo', prim: 'graphalgo', slope_field: 'slopefield', direction_field: 'slopefield', ode: 'slopefield', diffeq: 'slopefield', differential_equation: 'slopefield', vectorfield_ode: 'slopefield', kinetic: 'gas', kinetic_theory: 'gas', gas_particles: 'gas', ideal_gas: 'gas', molecules_box: 'gas', maxwell: 'gas', maxwell_boltzmann: 'gas', taylor_series: 'taylor', maclaurin: 'taylor', maclaurin_series: 'taylor', series_approx: 'taylor', power_series: 'taylor', kepler_laws: 'kepler', keplers_laws: 'kepler', planet_orbit: 'kepler', elliptical_orbit: 'kepler', equal_areas: 'kepler', gear_train: 'gears', gear_ratio: 'gears', gearbox: 'gears', doppler_effect: 'doppler', sonic_boom: 'doppler', shock_wave: 'doppler', mach_cone: 'doppler', double_slit: 'interference', young: 'interference', two_source: 'interference', wave_interference: 'interference', half_life: 'decay', halflife: 'decay', radioactive_decay: 'decay', radioactivity: 'decay', exponential_decay: 'decay', conic_section: 'conic', conics: 'conic', ellipse: 'conic', parabola: 'conic', hyperbola: 'conic', sankey_diagram: 'sankey', energy_flow: 'sankey', flow_diagram: 'sankey', alluvial: 'sankey', budget_flow: 'sankey', definite_integral: 'integral', area_under_curve: 'integral', accumulation: 'integral', ftc: 'integral', antiderivative: 'integral', scatterplot: 'scatter', scatter_plot: 'scatter', regression: 'scatter', linear_regression: 'scatter', correlation: 'scatter', least_squares: 'scatter', kinematics: 'motion', motion_graphs: 'motion', vt_graph: 'motion', xt_graph: 'motion', uniform_acceleration: 'motion', titration_curve: 'titration', acid_base_titration: 'titration', ph_curve: 'titration', tangent_line: 'tangent', derivative: 'tangent', slope: 'tangent', secant: 'tangent', secant_line: 'tangent', derivative_graph: 'tangent', fourier_series: 'fourier', epicycle: 'fourier', epicycles: 'fourier', gibbs: 'fourier', harmonics: 'fourier', sorting: 'sort', sort_algorithm: 'sort', bubble_sort: 'sort', bubblesort: 'sort', selection_sort: 'sort', insertion_sort: 'sort', merge_sort: 'sort', mergesort: 'sort', quick_sort: 'sort', quicksort: 'sort', lewis: 'molecule', lewis_structure: 'molecule', vsepr: 'molecule', molecular_shape: 'molecule', molecular_geometry: 'molecule', geometry_vsepr: 'molecule', electron_dot: 'molecule', piano: 'keys', array: 'cells', layer: 'layers', determinant: 'matrix', program: 'code', snippet: 'code', source: 'code', pseudocode: 'code', fbd: 'forces', freebody: 'forces', force: 'forces', vectors: 'forces', tapes: 'tape', bar_model: 'tape', segment: 'tape', gates: 'logic', logicgate: 'logic', logic_gate: 'logic', boolean: 'logic', digital: 'logic', karnaugh: 'kmap', 'k-map': 'kmap', kmaps: 'kmap', phasors: 'phasor', vector_diagram: 'phasor', polar: 'phasor', timing_diagram: 'timing', timingdiagram: 'timing', wavedrom: 'timing', waves: 'wave', digital_wave: 'timing', clock: 'timing', state: 'fsm', states: 'fsm', state_diagram: 'fsm', statediagram: 'fsm', state_machine: 'fsm', automaton: 'fsm', dfa: 'fsm', nfa: 'fsm', moore: 'fsm', mealy: 'fsm', lens: 'optics', mirror: 'optics', ray_diagram: 'optics', raydiagram: 'optics', optic: 'optics', light_rays: 'optics', graph_theory: 'network', graphtheory: 'network', weighted_graph: 'network', shortest_path: 'network', dijkstra: 'network', topology: 'network', nodes: 'network', mst: 'network', waves_physics: 'wave', standing_wave: 'wave', travelling_wave: 'wave', traveling_wave: 'wave', sound_wave: 'wave', transverse: 'wave', longitudinal: 'wave', energy_levels: 'levels', energy_level: 'levels', energylevels: 'levels', spectrum: 'levels', band: 'levels', band_diagram: 'levels', energy_band: 'levels', semiconductor: 'levels', energy_profile: 'profile', reaction_profile: 'profile', energy_diagram: 'profile', activation_energy: 'profile', reaction_coordinate: 'profile', distribution: 'dist', normal: 'dist', normal_distribution: 'dist', gaussian: 'dist', bell_curve: 'dist', bellcurve: 'dist', binomial: 'dist', poisson: 'dist', histogram: 'dist', hist: 'dist', boxplot: 'dist', box_plot: 'dist', box: 'dist', probability_distribution: 'dist', pmf: 'dist', pdf: 'dist', zscore: 'dist', z_score: 'dist', probability_tree: 'ptree', prob_tree: 'ptree', probtree: 'ptree', tree_diagram: 'ptree', treediagram: 'ptree', decision_tree: 'ptree', unit_circle: 'unitcircle', trig: 'unitcircle', trigonometry: 'unitcircle', trig_circle: 'unitcircle', radian: 'unitcircle', radians: 'unitcircle', punnett_square: 'punnett', punnettsquare: 'punnett', genetics: 'punnett', cross: 'punnett', genetic_cross: 'punnett', mendel: 'punnett', heredity: 'punnett', supply_demand: 'market', supplydemand: 'market', supply: 'market', demand: 'market', economics: 'market', equilibrium: 'market', price_ceiling: 'market', price_floor: 'market', surplus: 'market', orbital: 'orbitals', orbital_diagram: 'orbitals', electron_configuration: 'orbitals', electron_config: 'orbitals', electronconfig: 'orbitals', configuration: 'orbitals', aufbau: 'orbitals', hund: 'orbitals', projectile_motion: 'projectile', projectiles: 'projectile', parabolic_motion: 'projectile', throw: 'projectile', launch: 'projectile', trajectory: 'projectile', linear_transformation: 'lintrans', linear_transform: 'lintrans', linear_map: 'lintrans', eigen: 'lintrans', eigenvector: 'lintrans', spring: 'shm', mass_spring: 'shm', oscillation: 'shm', oscillator: 'shm', harmonic: 'shm', simple_harmonic: 'shm', pendulum: 'shm', bst: 'ds', binary_search_tree: 'ds', binary_tree: 'ds', heap: 'ds', max_heap: 'ds', min_heap: 'ds', linked_list: 'ds', linkedlist: 'ds', stack: 'ds', queue: 'ds', data_structure: 'ds', datastructure: 'ds', field_lines: 'field', fieldlines: 'field', electric_field: 'field', efield: 'field', dipole: 'field', charges: 'field', point_charge: 'field', equipotential: 'field', magnetic_field: 'bfield', bfield_lines: 'bfield', magnetic: 'bfield', current_wire: 'bfield', wire_field: 'bfield', ampere: 'bfield' };
  /* 流程圖寫成 nodes＋edges、時序圖寫成 actors＋msgs（沒有 src）：以前是一張空白卡片 → 換成引擎看得懂的寫法 */
  const nid = i => 'n' + i, qt = v => '"' + String(v ?? '').replace(/"/g, "'").replace(/\n/g, ' ') + '"', nm = x => x && typeof x === 'object' ? String(x.label ?? x.name ?? x.title ?? x.text ?? x.id ?? '') : String(x ?? ''), ends = e => Array.isArray(e) ? [e[0], e[1], e[2]] : e && typeof e === 'object' ? [e.from ?? e.source ?? e.a, e.to ?? e.target ?? e.b, e.label ?? e.text ?? e.msg ?? e.t] : String(e).split(/\s*(?:-+>|→|⇒)\s*/);
  const graphFix = p => { if (!p || p.src != null || p.code != null || p.mermaid != null) return p; let N = arr(p.nodes || p.items); const E = arr(p.edges || p.links || p.arrows).map(ends).filter(e => e[0] != null && e[1] != null); if (!N.length) N = [...new Set(E.flatMap(e => [String(e[0]), String(e[1])]))]; if (!N.length) return p;
    const ix = v => { const k = N.findIndex(n => n && typeof n === 'object' && String(n.id ?? '') === String(v)); if (k >= 0) return k; const j = N.findIndex(n => nm(n) === String(v)); return j >= 0 ? j : Number.isInteger(+v) && N[+v] !== undefined ? +v : -1; };
    return { ...p, src: `flowchart ${/^(td|tb|down|vertical|直)/i.test(p.dir || '') ? 'TD' : 'LR'}\n` + N.map((n, i) => nid(i) + '[' + qt(nm(n)) + ']').concat(E.map(e => [ix(e[0]), ix(e[1]), e[2]]).filter(e => e[0] >= 0 && e[1] >= 0).map(e => nid(e[0]) + (e[2] ? ` -->|${qt(e[2])}| ` : ' --> ') + nid(e[1]))).join('\n') }; };
  if (R.graph) { const g0 = R.graph; R.graph = p => g0(graphFix(p)); }
  /* flow 是引擎內部畫流程圖用的；老師直接寫 {kind:flow, items:[…]} 時以前變成沒有順序的條列 */
  if (R.flow) { const f0 = R.flow; R.flow = (p, g) => g ? f0(p, g) : arr(p.edges || p.links || p.arrows).length || p.src != null ? R.graph({ ...p, kind: 'graph' }) : R.steps({ ...p, kind: 'steps', items: arr(p.items || p.steps || p.nodes || p.stages) }); }
  if (R.graph && !R.sequence) R.sequence = R.sequence_diagram = p => { if (p.src != null) return R.graph(p); const M = arr(p.msgs || p.messages || p.steps || p.items).map(ends), A = arr(p.actors || p.participants || p.roles || p.nodes).map(nm); M.forEach(m => [m[0], m[1]].forEach(v => { if (v != null && !A.includes(String(v)) && !(Number.isInteger(+v) && A[+v])) A.push(String(v)); }));
    const ix = v => { const k = A.indexOf(String(v)); return k >= 0 ? k : +v; }, T = v => String(v ?? '').replace(/[;#\n]/g, ' ') || ' '; return R.graph({ ...p, kind: 'graph', src: 'sequenceDiagram\n' + A.map((a, i) => `participant ${nid(i)} as ${T(a)}`).concat(M.map(m => `${nid(ix(m[0]))}->>${nid(ix(m[1]))}: ${T(m[2])}`)).join('\n') }); };
  /* 長條圖資料寫成 histogram：有標籤和數值就畫長條，不是常態分布 */
  if (R.dist && R.bars) R.histogram = R.hist = p => { const L = arr(p.items || p.bars || p.bins); return L.length && L.every(x => x && typeof x === 'object' && pick(x, ['label', 'name', 'bin', 'x']) != null && pick(x, ['v', 'value', 'count', 'n', 'y']) != null) ? R.bars({ ...p, kind: 'bars', style: p.style || 'col', items: L.map(x => ({ color: p.color || 'blue', ...x, label: String(pick(x, ['label', 'name', 'bin', 'x'])), v: pick(x, ['v', 'value', 'count', 'n', 'y']) })) }) : R.dist({ ...p, kind: 'dist', as: 'histogram' }); };
  /* 測驗、例句、標註：老師常這樣寫，以前整張空白 */
  if (!R.quiz) R.quiz = R.mcq = R.multiple_choice = p => R.ask({ ...p, kind: 'ask', q: p.q || p.question || p.stem || p.prompt || p.title || p.text, choices: p.choices || p.options || p.items || p.answers });
  if (!R.example) R.example = R.sentence_example = p => { const s = p.sentence || p.en || p.text || p.title || p.src || p.q, t = p.translation || p.tr || p.zh || p.meaning || p.def || p.body; return R.card({ ...p, kind: 'card', style: p.style || 'hero', term: Array.isArray(s) ? s.join(' ') : String(s || ''), def: t ? String(t) : '', eg: p.note || p.why || p.explain }); };
  if (!R.annotate) R.annotate = R.annotation = p => { const M = arr(p.marks || p.notes || p.annotations || p.items).map(m => m && typeof m === 'object' ? [pick(m, ['t', 'text', 'word', 'target', 'label']), pick(m, ['note', 'def', 'meaning', 'desc', 'n'])].filter(Boolean).join('：') : String(m)).filter(Boolean); return R.card({ kind: 'card', id: p.id, color: p.color, style: 'hero', term: String(p.text || p.sentence || p.title || p.src || ''), def: String(p.translation || p.tr || p.def || ''), points: M }); };
  /* ---------- line：折線圖（類別或時間對數值）。labels＋values，或 series:[{name,values}]，或 items:[{label,value}] ---------- */
  const lineOf = p => { let lab = arr(p.labels || p.categories || (Array.isArray(p.x) && p.x.length > 2 ? p.x : null)), S = arr(p.series || p.lines || p.datasets).filter(s => s && typeof s === 'object').map(s => Array.isArray(s) ? { v: s } : { name: s.name || s.label || s.title, v: arr(s.values || s.data || s.v || s.y || s.points), color: s.color });
    if (!S.length) { const D = arr(p.values || (Array.isArray(p.y) && p.y.length > 2 ? p.y : null) || p.items || p.data || p.points); if (D.length) S = [{ name: p.name || '', v: D }]; }
    S.forEach(s => { if (s.v.some(q => q && typeof q === 'object')) { if (!lab.length) lab = s.v.map(q => Array.isArray(q) ? q[0] : pick(q, ['label', 'name', 't', 'x', 'date', 'year', 'month'])); s.v = s.v.map(q => Array.isArray(q) ? q[1] : q && typeof q === 'object' ? pick(q, ['v', 'value', 'y', 'val', 'count']) : q); } s.v = s.v.map(v => v == null || v === '' ? NaN : num(v)); });
    S = S.filter(s => s.v.filter(isFinite).length > 1).slice(0, 5); if (!S.length) return null; const n = Math.max(...S.map(s => s.v.length)); return { S, n, lab: [...Array(n)].map((_, i) => String(lab[i] ?? i + 1)) }; };
  const drawLine = p => { const D = lineOf(p); if (!D) return null; const { S, n, lab } = D, sv = el('svg', {}), wd = Math.max(420, Math.min(760, AW() - 40)), H = 300, all = S.flatMap(s => s.v.filter(isFinite)); let lo = Math.min(...all), hi = Math.max(...all); if (lo > 0 && lo < hi * .55) lo = 0; if (hi === lo) { hi += 1; lo -= 1; }
    const raw = (hi - lo) / 4, m10 = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * m10).find(k => k >= raw) || raw; lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st; const multi = S.length > 1, nm0 = multi ? Math.max(...S.map(s => W(s.name || '', 20))) + 18 : 26, X = i => 58 + (n < 2 ? 0 : i / (n - 1)) * (wd - 58 - nm0), Y = v => 20 + (1 - (v - lo) / (hi - lo)) * (H - 20), f = v => String(+(+v).toFixed(6)).replace(/\B(?=(\d{3})+(?!\d))/g, m => m);
    for (let t = lo; t <= hi + st * .01; t += st) { const y = Y(t); el('line', { x1: 50, y1: y, x2: X(n - 1) + 8, y2: y, stroke: Math.abs(t - lo) < st * .01 ? '#b9bdc8' : '#ececf1', 'stroke-width': Math.abs(t - lo) < st * .01 ? 2 : 1.3 }, sv); txt(sv, f(t), 42, y, { anchor: 'end', size: 17, fill: SUB, base: 'central' }); }
    { const u = [p.ylabel, p.unit && (p.ylabel ? '（' + p.unit + '）' : p.unit)].filter(Boolean).join(''); if (u) txt(sv, u, 50, -10, { anchor: W(u, 17) > 46 ? 'start' : 'end', size: 17, fill: SUB }); if (p.xlabel) txt(sv, p.xlabel, X(n - 1) + 8, H + 58, { anchor: 'end', size: 17, fill: SUB }); } const gapX = n > 1 ? X(1) - X(0) : 99, sk = Math.max(1, Math.ceil((Math.max(...lab.map(l => W(l, 18))) + 12) / gapX)); lab.forEach((l, i) => { if (i % sk === 0) txt(sv, l, X(i), H + 30, { size: 18, fill: INK, k: 'lx:' + l }); });
    const ends = S.map((s, i) => { const k = s.v.map((v, j) => isFinite(v) ? j : -1).filter(j => j >= 0).pop(); return { i, y: Y(s.v[k]), k }; }).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 26) ends[i].y = ends[i - 1].y + 26;
    S.forEach((s, i) => { const c = col(s.color || (multi ? null : p.color), i), k = 'ln:' + (s.name || i), P = s.v.map((v, j) => isFinite(v) ? [X(j), Y(v)] : null).filter(Boolean), d = P.map((q, j) => (j ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), len = P.reduce((q, z, j) => j ? q + Math.hypot(z[0] - P[j - 1][0], z[1] - P[j - 1][1]) : 0, 0), g = el('g', { 'data-k': k }, sv);
      if (!multi) el('path', { d: `${d} L${P[P.length - 1][0].toFixed(1)},${Y(lo)} L${P[0][0].toFixed(1)},${Y(lo)} Z`, fill: soft(c, .1), stroke: 'none' }, g);
      const ln = el('path', { d, fill: 'none', stroke: c, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': len.toFixed(0) + ' ' + (len + 9).toFixed(0) }, g); el('animate', { attributeName: 'stroke-dashoffset', from: len.toFixed(0), to: 0, begin: '0s', dur: '.9s', fill: 'freeze', calcMode: 'spline', keyTimes: '0;1', keySplines: '.3 0 .2 1' }, ln);
      const mx = Math.max(...s.v.filter(isFinite)), mn = Math.min(...s.v.filter(isFinite)); s.v.forEach((v, j) => { if (!isFinite(v)) return; if (n <= 14) el('circle', { cx: X(j), cy: Y(v), r: 6, fill: '#fff', stroke: c, 'stroke-width': 3.2 }, g); if (!multi && (n <= 8 || v === mx || v === mn)) { const up = !(j > 0 && j < n - 1 && s.v[j - 1] > v && s.v[j + 1] > v && Y(v) < H - 40); txt(g, f(v), X(j), up ? Y(v) - 16 : Y(v) + 30, { size: 19, weight: 750, fill: c }); } });
      if (multi) { const e = ends.find(q => q.i === i); txt(g, s.name || '', X(e.k) + 14, e.y, { anchor: 'start', size: 20, weight: 750, fill: c, base: 'central' }); } });
    return sv; };
  R.line = R.linechart = R.line_chart = R.trend = R.linegraph = async p => (!arr(p.curves).length && !p.fns && !p.f && drawLine(p)) || R.plot({ ...p, kind: 'plot' });
  { const pl0 = R.plot; if (pl0) R.plot = async p => { if (p && !arr(p.curves).length && !p.fns && !p.functions && !p.f && !p.expr && (p.series || p.values || p.data || (Array.isArray(p.points) && p.points.length > 2) || (p.labels && p.y))) { const q = drawLine(p); if (q) return q; } return pl0(p); }; }
  /* 分組長條：同一組裡幾個系列並排（1990 對 2020、男對女） */
  R.gbars = R.grouped_bars = R.groupedbars = R.grouped = R.bar_group = async p => { const D = lineOf({ ...p, labels: p.labels || p.groups || p.categories, values: p.values }); if (!D) return R.bars({ ...p, kind: 'bars' }); const { S, n, lab } = D, m = S.length, sv = el('svg', {}), H = 270, lim = AW() - 30, bw = Math.max(20, Math.min(62, (lim / n - 34) / m)), gw = Math.max(bw * m + (m - 1) * 5, Math.max(...lab.map(l => W(l, 21)))) , step = gw + 44, mx = Math.max(...S.flatMap(s => s.v.filter(isFinite)), 1e-9), unit = p.unit ? String(p.unit) : '';
    let lx = 0; S.forEach((s, j) => { const c = col(s.color, j), g = el('g', { 'data-k': 'gbl:' + (s.name || j) }, sv); el('rect', { x: lx, y: -62, width: 20, height: 20, rx: 6, fill: c }, g); txt(g, s.name || '', lx + 28, -51, { anchor: 'start', size: 20, weight: 700, base: 'central' }); lx += 28 + W(s.name || '', 20) + 30; });
    lab.forEach((l, i) => { const x0 = i * step + (gw - (bw * m + (m - 1) * 5)) / 2; S.forEach((s, j) => { const v = s.v[i]; if (!isFinite(v)) return; const c = col(s.color, j), h = Math.max(3, Math.max(0, v) / mx * H), x = x0 + j * (bw + 5), k = (s.name || j) + ':' + l; el('rect', { x, y: H - h, width: bw, height: h, rx: Math.min(9, bw / 4), fill: c, 'data-k': 'gb:' + k, 'data-grow': 'y' }, sv); const t = fmt(v) + (W(fmt(v) + unit, 18) <= bw + 6 ? unit : ''); txt(sv, t, x + bw / 2, H - h - 10, { size: 18, weight: 700, fill: c, k: 'gbv:' + k }); }); txt(sv, l, i * step + gw / 2, H + 32, { size: 21, weight: 600, k: 'gbx:' + l }); });
    el('line', { x1: -10, y1: H, x2: n * step - 34, y2: H, stroke: '#9a9aa3', 'stroke-width': 2 }, sv); return sv; };
  { const b0 = R.bars; R.bars = async p => { if (p && !Array.isArray(p.items) && arr(p.series).filter(s => s && typeof s === 'object').length > 1) return R.gbars(p); return b0(p); }; }
  /* 單字表：單字和意思一列一組，不要拆成八個點 */
  R.vocab = R.vocabulary = R.glossary = p => { const L = arr(p.words || p.items || p.terms || p.list).map(w => w && typeof w === 'object' ? [pick(w, ['word', 'term', 't', 'en', 'label', 'name']), pick(w, ['meaning', 'def', 'zh', 'tr', 'note', 'desc', 'translation']), pick(w, ['example', 'eg', 'sentence'])] : String(w).split(/\s*[:：—–]\s*/)).filter(r => r[0]); const e3 = L.some(r => r[2]); return R.table({ kind: 'table', id: p.id, head: ['單字', '意思', ...(e3 ? ['例句'] : [])], rows: L.map(r => [r[0] || '', r[1] || '', ...(e3 ? [r[2] || ''] : [])]) }); };
  /* 答案、結論：數值放大，文字用重點句 */
  R.answer = R.result = R.conclusion = R.solution = p => { const v = p.value ?? p.v ?? p.answer ?? p.ans, t = p.text ?? p.title ?? p.src ?? p.def; return v != null && String(v).length <= 14 ? R.stat({ kind: 'stat', id: p.id, color: p.color, items: [{ label: String(p.label || p.name || t || ''), v, unit: p.unit }] }) : p.tex || p.latex ? R.tex({ ...p, kind: 'tex', src: p.tex || p.latex }) : R.text({ kind: 'text', id: p.id, style: 'callout', src: [].concat(t ?? v ?? p.items ?? p.label ?? '').map(String) }); };
  /* 幾個原因 → 一個結果 */
  if (R.graph && !R.cause) R.cause = R.causes = R.cause_effect = p => { const C = arr(p.items || p.causes || p.from || p.reasons).map(nm).filter(Boolean), r = arr(p.result || p.effect || p.effects || p.to || p.results).map(nm).filter(Boolean); if (!r.length) return R.steps({ ...p, kind: 'steps', items: C }); return R.graph(graphFix({ ...p, kind: 'graph', src: null, items: null, from: null, to: null, nodes: [...C, ...r], edges: C.flatMap((_, i) => r.map((__, j) => [i, C.length + j])) })); };
  const toSrc = p => p.src != null ? p.src : p.tex != null ? p.tex : p.latex != null ? p.latex : p.math != null ? p.math : p.eq != null ? p.eq : arr(p.items || p.points || p.lines || p.text || p.list).map(x => typeof x === 'string' ? x : (x && (x.label || x.t || x.text)) || '');
  Object.entries(AL).forEach(([k, t]) => { if (R[k] || !R[t]) return; R[k] = p => { const q = { ...p, kind: t, as: k };   /* as：模型原本寫的種類名（standing_wave、mirror 也帶著意思） */
      if (t === 'text' || t === 'tex') q.src = toSrc(p); if (t === 'graph' && !p.src) return arr(p.nodes).length || arr(p.edges || p.links || p.arrows).length ? R.graph(q) : p.root || p.children ? R.tree({ ...p, kind: 'tree' }) : R.text({ ...p, src: toSrc(p) }); if (t === 'plot' && !p.curves && p.f) q.curves = [{ id: 'f', f: p.f, label: p.label }];
      if (t === 'card' && !p.title) q.title = p.term || p.word || p.name || p.label; return R[t](q); }; });

  /* ---------- 深色模式：外層頁面告訴我們 App 的底色 ---------- */
  const css = document.createElement('style');
  css.textContent = 'html.dk,html.dk body{background:var(--dkbg,#1c1c1f)!important}' +
    '.cdx{display:inline-block;padding:8px 6px 10px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.cdx .cdh{font:700 15px system-ui,sans-serif;color:#8a8a93;letter-spacing:.5px;text-transform:uppercase;margin:0 0 6px 10px}.cdx table{border-collapse:collapse}.cdx td{padding:3px 10px;font-size:22px;line-height:1.45;white-space:pre;vertical-align:top}.cdx td.no{color:#b0b0b8;text-align:right;font-size:17px;padding-top:6px;user-select:none}.cdx td.ln{color:#1d1d22}.cdx tr.hot td.ln{background:#fdeee4;border-radius:0 8px 8px 0;box-shadow:inset 4px 0 #e0662b}.cdx tr.hot td.no{color:#e0662b;font-weight:700}.cdx td.nt{font:600 17px system-ui,sans-serif;color:#c0501d;white-space:nowrap;padding-left:18px;padding-top:6px}.cdx tr.nt td{font:600 17px system-ui,sans-serif;color:#c0501d;white-space:normal}.cdx tr.nt td{padding:0 10px 6px}' +
    '.cdx .ck{color:#8b4fc9;font-weight:700}.cdx .cs{color:#2e9d55}.cdx .cn{color:#d9730d}.cdx .cc{color:#9a9aa3;font-style:italic}.cdx .cf{color:#2f6fd6}.cdx .cdo{margin:10px 6px 0;padding:8px 14px 10px;background:#f4f4f7;border-radius:10px}.cdx .cdo span{font:700 14px system-ui,sans-serif;color:#8a8a93}.cdx .cdo pre{margin:4px 0 0;font:20px ui-monospace,Menlo,Consolas,monospace;color:#1d1d22;white-space:pre-wrap}' +
    /* 標題：大一點、橘色底線畫出來；面板小標題字放大 */
    '#title{font-size:25px!important;font-weight:750!important;letter-spacing:.3px!important}' +
    '#title:after{width:44px!important;height:3px!important;border-radius:2px;background:#e0662b!important;animation:ttlbar .7s cubic-bezier(.2,.8,.2,1) both .15s}' +
    '@keyframes ttlbar{from{width:0}to{width:44px}}' +
    '.mxl>div{position:relative;padding-left:24px}.mxl>div:before{content:"";position:absolute;left:5px;top:.8em;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:#e0662b}' +
    '.mx1{font-weight:600}' +
    '.drv{display:inline-block;padding:10px 14px}.drv table{border-collapse:collapse}.drv td{padding:7px 6px;font-size:30px;vertical-align:middle;white-space:nowrap}.drv td.l{text-align:right}.drv td.op{text-align:center;padding:7px 10px}.drv td.r{text-align:left}.drv td.n{font-size:19px;color:#6b6b75;padding-left:26px;font-weight:500}' +
    '.drv tr.hot td{background:#fdeee4}.drv tr.hot td.l{border-radius:10px 0 0 10px}.drv tr.hot td.n{border-radius:0 10px 10px 0;color:#c0501d;font-weight:700}' +
    '.mtx{display:inline-block;padding:6px 14px;font-size:30px;text-align:center}.mtx .katex-display{margin:.2em 0}.mtn{font-size:19px;color:#6b6b75;margin-top:4px}' +
    '.panel .cap{font-size:17px!important;color:#55555f!important;font-weight:600}' +
    /* 表格：課本／簡報風格（外框圓角、表頭淡底、只留細橫線、隔列淡底），取代黑色粗格線 */
    'table.sbt{border-collapse:separate!important;border-spacing:0;font-size:21px;border:1.5px solid #d2d2da;border-radius:12px;overflow:hidden;background:#fff}' +
    'table.sbt td,table.sbt th{border:none!important;padding:11px 20px;line-height:1.35}' +
    'table.sbt th{background:#f0f0f4!important;font-weight:750;color:#1d1d22;border-bottom:1.5px solid #d2d2da!important}' +
    'table.sbt td{border-top:1px solid #ececf1!important;color:#26262c}' +
    'table.sbt tr:nth-child(2) td{border-top:none!important}' +
    'table.sbt td+td,table.sbt th+th{border-left:1px solid #ececf1!important}' +
    'table.sbt tr:nth-child(odd) td:not([data-hl]){background:#fafafc}' +
    'table.sbt td[data-hl]{box-shadow:inset 0 0 0 2px #e0662b}';
  document.head.appendChild(css);
  function theme(m) { const d = document.documentElement; d.classList.toggle('dk', !!m.dark);
    if (m.dark) { const L = Math.min(.3, Math.max(.04, +m.lum || .11)); const c = 1 - 2 * L; d.style.setProperty('--dkc', c.toFixed(3)); d.style.setProperty('--dki', (1 / c).toFixed(3)); if (m.bg) d.style.setProperty('--dkbg', m.bg); } }
  /* 給 gen2.js（12/20 晚各科元件）共用的小工具 */
  window.__GEN = { el, txt, INK, SUB, ACC, PAL, col, soft, W, wrap, AW, num, fmt, arr, items, marker, live, pulse, mover, mixC, tgCompile, normP, preKinds: PRE_KINDS };
  addEventListener('message', ev => { const m = ev.data || {}; if (m.cmd === 'theme') theme(m); });
  try { const q = new URLSearchParams(location.search); if (q.get('dk') === '1') theme({ dark: 1, lum: +q.get('lum') || .11, bg: q.get('bg') || '' }); } catch (e) { }
})();
