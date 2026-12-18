/* 分鏡引擎（Storyboard Engine）實驗原型
   模型只寫「每一格要出現哪些面板、面板裡是什麼（用它最熟的語言：LaTeX、Mermaid、ABC 樂譜、SMILES、SPICE 網表、函數式子…）」
   引擎負責：各語言的成熟繪圖器 → 自動貼合邊界 → 螢幕空間排版（保證不疊、字夠大）→ 兩格之間自動補動畫（同一個東西平滑移動、新東西一筆一筆畫出）→ 上屏前檢查。 */
(function () {
  const W = 1280, H = 800, AREA = { x: 28, y: 74, w: 1224, h: 600 }, GAP = 30, PAD = 14;
  const MIN_FONT = 18, SOFT_MIN = 16, MAX_SCALE = 2.4, ACC = '#e0662b', INK = '#111';
  const stage = document.getElementById('stage'), hl = document.getElementById('hl'), sub = document.getElementById('sub');
  const meas = document.createElement('div'); meas.style.cssText = 'position:absolute;left:-9000px;top:0;visibility:hidden'; document.body.appendChild(meas);
  const SB = window.SB = { time: 0, tweens: [], panels: new Map(), frames: [], fi: -1, issues: [], log: [], done: false };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function tween(dur, fn, delay = 0) { SB.tweens.push({ t0: SB.time + delay, dur, fn }); fn(0); }
  SB.advance = function (dt) {
    const steps = Math.max(1, Math.round(dt / (1 / 30)));
    for (let k = 0; k < steps; k++) { SB.time += dt / steps; tick(); }
  };
  function tick() {
    const cur = SB.tweens; SB.tweens = []; const keep = cur.filter(tw => { const p = Math.min(1, Math.max(0, (SB.time - tw.t0) / tw.dur)); tw.fn(ease(p)); return p < 1; }); SB.tweens = keep.concat(SB.tweens);
    const f = SB.frames[SB.fi];
    if (!SB.done && (SB.fi < 0 || SB.time >= f._end)) { if (SB.fi + 1 < SB.frames.length) enterFrame(SB.fi + 1); else SB.done = true; }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  /* ---------- 繪圖器：每種圖一個，輸入是模型熟悉的語言 ---------- */
  let uid = 0;
  const R = {};
  R.tex = async (p) => {   // 式子：LaTeX（含 \ce 化學式），每行一個 key
    const d = document.createElement('div'); d.style.cssText = 'display:inline-block;padding:6px 10px';
    const lines = Array.isArray(p.src) ? p.src : String(p.src).split('\n');
    for (const ln of lines) { const s = typeof ln === 'string' ? ln : ln.t; const row = document.createElement('div'); row.className = 'texl' + (ln.small ? ' small' : '');
      row.dataset.k = 'L:' + s; row.innerHTML = katex.renderToString(s, { throwOnError: false, trust: true, strict: false, displayMode: false }); d.appendChild(row);
      if (row.querySelector('.katex-error')) SB.issues.push({ kind: 'parse', panel: p.id, msg: s }); }
    return d;
  };
  R.text = async (p) => {  // 重點條列（純文字）
    const d = document.createElement('div'); d.style.cssText = 'display:inline-block;padding:8px 12px;font-size:24px;line-height:1.6;color:#111';
    for (const s of (Array.isArray(p.src) ? p.src : [p.src])) { const r = document.createElement('div'); r.dataset.k = 'T:' + s; r.style.whiteSpace = 'nowrap';
      r.innerHTML = esc(s).replace(/\*\*(.+?)\*\*/g, `<b style="color:${ACC}">$1</b>`); d.appendChild(r); }
    return d;
  };
  R.table = async (p) => {
    const t = document.createElement('table'); t.className = 'sbt';
    const hlset = new Set((p.hl || []).map(a => a.join(',')));
    (p.hl || []).forEach(a => { if (!Array.isArray(a) || !(p.rows || [])[a[0]] || a[1] >= (p.rows[a[0]] || []).length) SB.issues.push({ kind: 'table-hl-out-of-range', msg: JSON.stringify(a) + '（hl 從 0 起算，不含表頭）' }); });
    if (p.head) { const tr = t.insertRow(); p.head.forEach((h, j) => { const th = document.createElement('th'); th.textContent = h; th.dataset.k = 'H' + j; tr.appendChild(th); }); }
    (p.rows || []).forEach((row, i) => { const tr = t.insertRow(); row.forEach((c, j) => { const td = tr.insertCell(); td.innerHTML = esc(c).replace(/\*\*(.+?)\*\*/g, `<b style="color:${ACC}">$1</b>`); td.dataset.k = `C${i},${j}`;
      if (hlset.has(i + ',' + j)) { td.style.background = '#fde9dc'; td.style.outline = `2.5px solid ${ACC}`; } }); });
    const d = document.createElement('div'); d.style.cssText = 'display:inline-block;padding:4px'; d.appendChild(t); return d;
  };
  R.cells = async (p) => {   // 陣列、序列、資料格（演算法步驟、鴿籠、摩斯碼…）
    const sv = el('svg', {}); const n = p.cells.length, ch = 56; const tw = Math.max(...p.cells.map(v => [...String(v)].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 24 : 14), 0))); const cw = Math.max(64, tw + 26); const marks = p.marks || {}, hlc = p.hl || {};
    p.cells.forEach((v, i) => { const g = el('g', { 'data-k': 'cell' + (p.keys ? p.keys[i] : i) }, sv);
      const fill = hlc[i] ? ({ hot: '#fde0cf', ok: '#d9f2df', dim: '#eee', key: '#dbe9ff' }[hlc[i]] || hlc[i]) : '#fff';
      el('rect', { x: i * cw, y: 0, width: cw - 6, height: ch, rx: 8, fill, stroke: hlc[i] === 'dim' ? '#bbb' : INK, 'stroke-width': 2 }, g);
      const t = el('text', { x: i * cw + (cw - 6) / 2, y: ch / 2 + 8, 'text-anchor': 'middle', 'font-size': 24, fill: hlc[i] === 'dim' ? '#999' : INK }, g); t.textContent = v;
      if (p.index) { const ti = el('text', { x: i * cw + (cw - 6) / 2, y: -10, 'text-anchor': 'middle', 'font-size': 18, fill: '#888', 'data-label': 1, 'data-ax': i * cw + (cw - 6) / 2, 'data-ay': -4 }, sv); ti.textContent = (p.index === true ? i : p.index[i]); }
    });
    Object.entries(marks).forEach(([i, lab]) => { i = +i; const g = el('g', { 'data-k': 'mark:' + lab }, sv); const x = i * cw + (cw - 6) / 2;
      el('path', { d: `M${x},${ch + 30} L${x},${ch + 8} M${x - 6},${ch + 16} L${x},${ch + 8} L${x + 6},${ch + 16}`, stroke: ACC, 'stroke-width': 2.5, fill: 'none' }, g);
      const t = el('text', { x, y: ch + 52, 'text-anchor': 'middle', 'font-size': 18, fill: ACC, 'data-label': 1, 'data-ax': x, 'data-ay': ch + 32 }, g); t.textContent = lab; });
    if (p.groups) p.groups.forEach(gp => { const [a, b] = gp.span; const g = el('g', { 'data-k': 'grp:' + gp.label }, sv);
      el('path', { d: `M${a * cw},${-22} v-8 H${(b + 1) * cw - 6} v8`, stroke: '#555', fill: 'none', 'stroke-width': 1.6 }, g);
      const t = el('text', { x: (a * cw + (b + 1) * cw - 6) / 2, y: -38, 'text-anchor': 'middle', 'font-size': 18, fill: '#333', 'data-label': 1, 'data-ax': (a * cw + (b + 1) * cw - 6) / 2, 'data-ay': -30 }, g); t.textContent = gp.label; });
    sv.setAttribute('data-placelabels', '1'); return sv;
  };
  // 函數與資料圖：模型只給式子與語意點，座標、交點、曲線上的 y 都由引擎算
  function compile(expr) {
    const s = String(expr).replace(/\^/g, '**').replace(/\bln\b/g, 'log');
    if (/[^0-9a-zA-Z_+\-*/(). ,<>=?:!&|]/.test(s)) throw new Error('bad expr ' + expr);
    const names = ['sin', 'cos', 'tan', 'exp', 'log', 'sqrt', 'abs', 'min', 'max', 'pow', 'floor', 'ceil', 'atan', 'asin', 'acos', 'sign', 'log10', 'log2', 'cbrt', 'round', 'atan2', 'sinh', 'cosh', 'tanh', 'hypot'];   // 跟 {=算式} 用同一套函式
    // eslint-disable-next-line no-new-func
    return new Function('x', 'const {' + names.join(',') + '}=Math,PI=Math.PI,E=Math.E,pi=Math.PI;const npdf=(x,m,s)=>Math.exp(-((x-m)**2)/(2*s*s))/(s*Math.sqrt(2*Math.PI));const e=Math.E;return (' + s + ');');
  }
  R.plot = async (p) => {
    let pw = 620, ph = 400; const m = { l: 70, r: 30, t: 24, b: 56 };
    const sv = el('svg', {}); const curves = {};
    const [x0, x1] = p.x || [-5, 5];
    (p.curves || []).forEach((c, i) => { const f = compile(c.f); const fy = x => { const y = f(x); return isFinite(y) ? y : NaN; }; const pts = []; let px = null, py = NaN;
      for (let k = 0; k <= 320; k++) { const x = x0 + (x1 - x0) * k / 320; const y = fy(x);
        if (px !== null && (isNaN(y) !== isNaN(py))) { let a = px, b = x; for (let it = 0; it < 40; it++) { const mid = (a + b) / 2; if (isNaN(fy(mid)) === isNaN(py)) a = mid; else b = mid; } const xe = isNaN(py) ? b : a; pts.push([xe, fy(xe)]); }   // 定義域的邊（例如 sqrt 畫圓的左右兩端）找到最邊的點，圓才不會斷開
        pts.push([x, y]); px = x; py = y; }
      curves[c.id || ('c' + i)] = { c, f, pts }; });
    let [y0, y1] = p.y || (() => { const ys = Object.values(curves).flatMap(o => o.pts.map(q => q[1])).filter(isFinite); (p.points || []).forEach(q => q.at && ys.push(q.at[1])); return ys.length ? [Math.min(0, ...ys), Math.max(...ys) * 1.12 || 1] : [0, 1]; })();
    if (p.equal) { const r = (y1 - y0) / (x1 - x0); let iw = pw - m.l - m.r, ih = iw * r; if (ih > 520) { ih = 520; iw = ih / r; } if (ih < 200) { ih = 200; iw = ih / r; } pw = iw + m.l + m.r; ph = ih + m.t + m.b; }   // 一單位在兩軸一樣長（圓就是圓）
    const X = d3.scaleLinear([x0, x1], [m.l, pw - m.r]), Y = d3.scaleLinear([y0, y1], [ph - m.b, m.t]);
    const clipId = 'pc' + (++uid); { const dd = el('defs', {}, sv); const cp = el('clipPath', { id: clipId }, dd); el('rect', { x: m.l - 2, y: m.t - 6, width: pw - m.r - m.l + 8, height: ph - m.b - m.t + 8 }, cp); }
    const ax = el('g', { 'data-k': 'axes' }, sv);
    el('path', { d: `M${m.l},${Y(Math.max(y0, Math.min(y1, 0)))} H${pw - m.r + 10}`, stroke: INK, 'stroke-width': 1.8, fill: 'none' }, ax);
    el('path', { d: `M${X(Math.max(x0, Math.min(x1, 0)))},${ph - m.b + 4} V${m.t - 10}`, stroke: INK, 'stroke-width': 1.8, fill: 'none' }, ax);
    if (p.ticks !== false) {   // 刻度字固定在圖框左緣、下緣（不跟著 0 軸跑進曲線裡，也不給擺字器搬動）
      const yb = ph - m.b, xl = m.l; const yAx = Y(Math.max(y0, Math.min(y1, 0))), xAx = X(Math.max(x0, Math.min(x1, 0)));
      if (Math.abs(yAx - yb) > 2) el('path', { d: `M${m.l},${yb} H${pw - m.r}`, stroke: '#bbb', 'stroke-width': 1.2, fill: 'none' }, ax);
      if (Math.abs(xAx - xl) > 2) el('path', { d: `M${xl},${yb} V${m.t}`, stroke: '#bbb', 'stroke-width': 1.2, fill: 'none' }, ax);
      (p.xticks ? Object.keys(p.xticks).map(Number).filter(v => v >= x0 && v <= x1) : X.ticks(6)).forEach(t => { el('path', { d: `M${X(t)},${yb} v6`, stroke: '#999', 'stroke-width': 1.2 }, ax); const tt = el('text', { x: X(t), y: yb + 24, 'text-anchor': 'middle', 'font-size': 18, fill: '#666', 'data-tick': 1 }, ax); tt.textContent = p.xticks ? (p.xticks[t] ?? p.xticks[String(t)] ?? '') : +t.toFixed(3); });
      (p.yticks ? Object.keys(p.yticks).map(Number).filter(v => v >= y0 && v <= y1) : Y.ticks(5)).forEach(t => { el('path', { d: `M${xl},${Y(t)} h-6`, stroke: '#999', 'stroke-width': 1.2 }, ax); const tt = el('text', { x: xl - 9, y: Y(t) + 6, 'text-anchor': 'end', 'font-size': 18, fill: '#666', 'data-tick': 1 }, ax); tt.textContent = p.yticks ? (p.yticks[t] ?? '') : +t.toFixed(3); }); }
    if (p.xlabel) { const t = el('text', { x: pw - m.r, y: ph + 14, 'text-anchor': 'end', 'font-size': 18, fill: INK }, ax); t.textContent = p.xlabel; }
    if (p.ylabel) { const t = el('text', { x: m.l + 8, y: m.t - 2, 'font-size': 18, fill: INK }, ax); t.textContent = p.ylabel; }
    const pal = ['#1f5fbf', ACC, '#2e9b57', '#8a3fbf', '#c2185b'];
    (p.shade || []).forEach((s, i) => { const o = curves[s.under]; if (!o) return; const a = s.from ?? x0, b = s.to ?? x1; const pts = []; for (let k = 0; k <= 80; k++) { const x = a + (b - a) * k / 80; pts.push([X(x), Y(o.f(x))]); }
      const g = el('g', { 'data-k': 'shade:' + (s.label || i) }, sv);
      el('path', { d: `M${X(a)},${Y(Math.max(y0, 0))} L${pts.map(q => q.join(',')).join(' L')} L${X(b)},${Y(Math.max(y0, 0))} Z`, fill: s.color || ACC, 'fill-opacity': .22, stroke: 'none' }, g);
      if (s.label) { const t = el('text', { x: X((a + b) / 2), y: Y(o.f((a + b) / 2) / 2.2), 'text-anchor': 'middle', 'font-size': 18, fill: '#a0441a', 'data-label': 1 }, g); t.textContent = s.label; } });
    Object.entries(curves).forEach(([id, o], i) => { const col = o.c.color || pal[i % pal.length]; const g = el('g', { 'data-k': 'curve:' + id }, sv);
      const segs = []; let cur = []; o.pts.forEach(([x, y]) => { if (!isFinite(y) || y < y0 - (y1 - y0) * .5 || y > y1 + (y1 - y0) * .5) { if (cur.length) segs.push(cur); cur = []; } else cur.push([X(x), Y(y)]); }); if (cur.length) segs.push(cur);
      const path = el('path', { 'clip-path': `url(#${clipId})`, d: segs.map(s => 'M' + s.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L')).join(' '), stroke: col, 'stroke-width': 3.2, fill: 'none', 'stroke-dasharray': o.c.dash ? '9 7' : '' }, g);
      path.dataset.pts = JSON.stringify(segs.flat());
      if (o.c.label) { const vis = segs.flat().filter(q => q[1] > m.t + 10 && q[1] < ph - m.b - 10); const q = vis[Math.round(vis.length * (o.c.labelAt ?? .92)) - 1] || vis[vis.length - 1] || [pw - m.r, m.t];
        const t = el('text', { x: q[0] + 6, y: q[1] - 10, 'font-size': 19, fill: col, 'font-weight': 600, 'data-label': 1, 'data-ax': q[0], 'data-ay': q[1] }, g); t.textContent = o.c.label; } });
    // 先算所有點的資料座標（曲線上的點、交點），之後線可以引用點名
    const PT = {}; (p.points || []).forEach(q => { let x, y; if (q.on && q.on2) { const f = curves[q.on].f, g2 = curves[q.on2].f; let a = x0, b = x1, fa = f(a) - g2(a); for (let k = 0; k < 60; k++) { const c = (a + b) / 2, fc = f(c) - g2(c); if (fa * fc <= 0) b = c; else { a = c; fa = fc; } } x = (a + b) / 2; y = f(x); }
      else if (q.on) { x = q.x; y = curves[q.on] ? curves[q.on].f(x) : 0; } else [x, y] = q.at; q._x = x; q._y = y; if (q.label) { PT[q.label] = [x, y]; PT[String(q.label).trim()] = PT[String(q.label).trim()] || [x, y]; } });
    const deriv = (f, x) => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
    (p.lines || []).forEach(l => {
      if (l.through) { const [A, B] = l.through.map(n => PT[n] || PT[String(n).trim()]); if (!(A && B)) SB.issues.push({ kind: 'plot-point-missing', msg: l.through.filter(n => !PT[n]).join('、') + ' 不是已命名的點' }); if (A && B) { const m2 = (B[1] - A[1]) / (B[0] - A[0]); const vert = Math.abs(B[0] - A[0]) < 1e-9 * (Math.abs(x1 - x0) + 1); const ext = l.extend === false ? [A, B] : vert ? [[A[0], y0], [A[0], y1]] : [[x0, A[1] + m2 * (x0 - A[0])], [x1, A[1] + m2 * (x1 - A[0])]]; l.from = ext[0]; l.to = ext[1]; l._slope = m2; } }
      if (l.tangent && curves[l.tangent]) { const f = curves[l.tangent].f; let xt = l.x;
        if (l.slopeOf) { const [A, B] = l.slopeOf.map(n => PT[n]); const m2 = (B[1] - A[1]) / (B[0] - A[0]); const lo = Math.min(A[0], B[0]), hi = Math.max(A[0], B[0]); let best = null;
          for (let k = 1; k < 400; k++) { const x = lo + (hi - lo) * k / 400; const d = deriv(f, x) - m2; if (best === null || Math.abs(d) < Math.abs(best[1])) best = [x, d]; } xt = best[0]; }
        const m2 = deriv(f, xt), y = f(xt); const half = (x1 - x0) * (l.len || .35); l.from = [xt - half, y - m2 * half]; l.to = [xt + half, y + m2 * half]; delete l.x; l.dash = l.dash ?? false;
        if (l.mark) { (p.points = p.points || []).push({ at: [xt, y], label: l.mark, drop: l.drop, _x: xt, _y: y }); } } });
    (p.lines || []).forEach((l, i) => { const g = el('g', { 'data-k': 'line:' + (l.label || i) }, sv);
      const a = l.from || [l.x ?? x0, l.y ?? y0], b = l.to || [l.x ?? x1, l.y ?? y1];
      const A = l.x != null && !l.from ? [l.x, y0] : l.y != null && !l.from ? [x0, l.y] : a, B = l.x != null && !l.to ? [l.x, y1] : l.y != null && !l.to ? [x1, l.y] : b;
      if (![A[0], A[1], B[0], B[1]].every(isFinite)) { g.remove(); return; }
      el('path', { d: `M${X(A[0])},${Y(A[1])} L${X(B[0])},${Y(B[1])}`, stroke: l.color || '#555', 'stroke-width': 2.2, fill: 'none', 'stroke-dasharray': l.dash === false ? '' : '7 6', 'marker-end': l.arrow ? 'url(#arr)' : '' }, g);
      if (l.label) { const t = el('text', { x: X(B[0]) + 6, y: Y(B[1]) + (l.x != null ? 18 : -8), 'font-size': 18, fill: l.color || '#444', 'data-label': 1, 'data-ax': X(B[0]), 'data-ay': Y(B[1]) }, g); t.textContent = l.label; } });
    (p.points || []).forEach((q, i) => { const x = q._x, y = q._y;
      const g = el('g', { 'data-k': 'pt:' + (q.label || i) }, sv);
      if (q.drop) el('path', { d: `M${X(x)},${Y(y)} V${Y(Math.max(y0, 0))} M${X(x)},${Y(y)} H${X(Math.max(x0, 0))}`, stroke: '#999', 'stroke-dasharray': '5 5', 'stroke-width': 1.5, fill: 'none' }, g);
      el('circle', { cx: X(x), cy: Y(y), r: 6.5, fill: q.color || ACC, stroke: '#fff', 'stroke-width': 2 }, g);
      if (q.label) { const t = el('text', { x: X(x) + 10, y: Y(y) - 10, 'font-size': 18, fill: INK, 'data-label': 1, 'data-ax': X(x), 'data-ay': Y(y) }, g); t.textContent = q.label; } });
    const defs = el('defs', {}, sv); const mk = el('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#555' }, mk);
    sv.setAttribute('data-placelabels', '1');
    return sv;
  };
  // 流程圖改由引擎自己排：讀 Mermaid flowchart 語法 → ELK 分層排版＋自動折行（長鏈會蛇行排滿畫面），不再擠成一條細線
  function parseFlow(src) {
    const lines = String(src).split('\n'); const m0 = lines[0].trim().match(/^(flowchart|graph)\s*(LR|RL|TD|TB|BT)?/); if (!m0) return null;
    const nodes = new Map(), edges = []; const shapeRe = /^([A-Za-z0-9_\u4e00-\u9fff]+)\s*(\["[^"]*"\]|\("[^"]*"\)|\{"[^"]*"\}|\(\(.*?\)\)|\[\[.*?\]\]|\[\(.*?\)\]|\[\/.*?\/\]|\[.*?\]|\(\[.*?\]\)|\(.*?\)|\{\{.*?\}\}|\{.*?\}|>.*?\])?/;
    const node = (tok) => { tok = tok.trim().replace(/:::\w+$/, ''); const m = tok.match(shapeRe); if (!m) return null; const id = m[1]; let label = m[2] ? m[2].replace(/^[\[\(\{>\/]+|[\]\)\}\/]+$/g, '') : null; if (label) label = label.replace(/^"|"$/g, '').replace(/<br\s*\/?>/g, '\n');
      const shape = m[2] ? (m[2].startsWith('{') ? 'diamond' : m[2].startsWith('((') ? 'circle' : m[2].startsWith('(') ? 'round' : 'rect') : null;
      const o = nodes.get(id) || { id, label: id, shape: 'rect' }; if (label) o.label = label; if (shape) o.shape = shape; nodes.set(id, o); return id; };
    for (let ln of lines.slice(1)) { ln = ln.trim().replace(/;$/, ''); if (!ln || /^(subgraph|end$|classDef|class |style |linkStyle|%%|direction)/.test(ln)) continue;
      const parts = ln.split(/\s*(--\s*[^->|]+?\s*-->|~{3,}|<?(?:-\.+-|-{2,}|={2,})(?:>|[xo](?=[\s|]))?\s*(?:\|[^|]*\|)?)\s*/);
      if (parts.length === 1) { node(parts[0]); continue; }
      let prev = node(parts[0]); for (let i = 1; i < parts.length; i += 2) { const op = parts[i]; const lab = (op.match(/\|([^|]*)\|/) || op.match(/^--\s*(.+?)\s*-->$/) || [])[1]; const cur = node(parts[i + 1]); if (prev && cur && /^~+$/.test(op.trim())) { prev = cur; continue; } if (prev && cur) edges.push({ from: prev, to: cur, label: lab ? lab.trim().replace(/^"|"$/g, '') : '', dash: /-\./.test(op), head: /^[^|]*>/.test(op) ? 'arr' : /x\s*(\||$)/.test(op) ? 'x' : /o\s*(\||$)/.test(op) ? 'o' : '' }); prev = cur; } }
    return nodes.size ? { dir: m0[2] || 'TD', nodes: [...nodes.values()], edges } : null;
  }
  const ctxM = document.createElement('canvas').getContext('2d');
  const textW = (t, fs) => { ctxM.font = `${fs}px "Noto Sans CJK TC", sans-serif`; return ctxM.measureText(t).width; };
  function wrapLabel(t, fs, maxW) { const out = []; for (const para of String(t).split('\n')) { let cur = ''; for (const ch of [...para]) { if (textW(cur + ch, fs) > maxW && cur) { out.push(cur); cur = ch; } else cur += ch; } out.push(cur); } return out; }
  function crossings(res) { const segs = []; (res.edges || []).forEach((e, i) => (e.sections || []).forEach(sc => { const pts = [sc.startPoint, ...(sc.bendPoints || []), sc.endPoint]; for (let k = 1; k < pts.length; k++) segs.push([pts[k - 1], pts[k], i]); }));
    let n = 0; for (let a = 0; a < segs.length; a++) for (let b = a + 1; b < segs.length; b++) { const [p1, p2, i] = segs[a], [p3, p4, j] = segs[b]; if (i === j) continue;
      const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x); if (Math.abs(d) < 1e-9) continue; const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d, u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d; if (t > .02 && t < .98 && u > .02 && u < .98) n++; } return n; }
  R.flow = async (p, g) => {
    const FS = 20, elk = new ELK(); const kids = g.nodes.map(n => { const ls = wrapLabel(n.label, FS, 230); const w = Math.max(...ls.map(l => textW(l, FS))) + 34; const h = ls.length * 26 + 22;
      n._ls = ls; const sz = n.shape === 'diamond' ? [w * 1.5, h * 1.6] : n.shape === 'circle' ? [Math.max(w, h) + 6, Math.max(w, h) + 6] : [w, h]; return { id: n.id, width: sz[0], height: sz[1] }; });
    const es = g.edges.map((e, i) => ({ id: 'e' + i, sources: [e.from], targets: [e.to], labels: e.label ? [{ text: e.label, width: textW(e.label, 18) + 10, height: 24 }] : [] }));
    const dir = { LR: 'RIGHT', RL: 'LEFT', TD: 'DOWN', TB: 'DOWN', BT: 'UP' }[g.dir];
    let best = null;
    for (const d of [dir, dir === 'RIGHT' || dir === 'LEFT' ? 'DOWN' : 'RIGHT']) for (const wrap of ['OFF', 'MULTI_EDGE']) for (const mo of ['NODES_AND_EDGES', 'NONE']) for (const rt of (g.edges.length > g.nodes.length * 1.25 ? ['ORTHOGONAL', 'POLYLINE'] : ['ORTHOGONAL'])) {
      const res = await elk.layout({ id: 'root', layoutOptions: { 'elk.algorithm': 'layered', 'elk.direction': d, 'elk.edgeRouting': rt, 'elk.spacing.nodeNode': g.edges.length > g.nodes.length * 1.25 ? '44' : '28', 'elk.layered.spacing.nodeNodeBetweenLayers': '46', 'elk.spacing.edgeLabel': '4', 'elk.layered.wrapping.strategy': wrap, 'elk.layered.considerModelOrder.strategy': mo, 'elk.layered.crossingMinimization.forceNodeModelOrder': mo !== 'NONE', 'elk.aspectRatio': String(1180 / 560), 'elk.edgeLabels.inline': 'true', 'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF' }, children: kids.map(k => ({ ...k })), edges: es.map(e => ({ ...e, labels: e.labels.map(l => ({ ...l })) })) });
      const fit = Math.min(1180 / res.width, 560 / res.height); const xs = crossings(res);   // 先求整張放得下（不用推近裁切），再求線交叉少，最後才照作者方向
      const sc = (fit >= 1 ? 10 : 0) + Math.min(fit, 1.6) * (d === dir ? 1.12 : 1) * (wrap === 'OFF' ? 1.05 : 1) * (mo !== 'NONE' ? 1.04 : 1) - xs * .25; if (!best || sc > best.sc) best = { sc, res }; }
    // 單一循環（每個節點一進一出、全部連成一圈）：排成環狀，比折行更像「循環」
    const indeg = {}, outdeg = {}; g.edges.forEach(e => { outdeg[e.from] = (outdeg[e.from] || 0) + 1; indeg[e.to] = (indeg[e.to] || 0) + 1; });
    const isRing = g.nodes.length >= 4 && g.edges.length === g.nodes.length && g.nodes.every(n => indeg[n.id] === 1 && outdeg[n.id] === 1) && (() => { let c = g.nodes[0].id, k = 0; do { c = g.edges.find(e => e.from === c).to; k++; } while (c !== g.nodes[0].id && k <= g.nodes.length); return k === g.nodes.length; })();
    if (isRing) { const order = []; let c = g.nodes[0].id; do { order.push(c); c = g.edges.find(e => e.from === c).to; } while (c !== g.nodes[0].id);
      const n = order.length, sz = Object.fromEntries(kids.map(k => [k.id, k])); const rx = Math.max(200, n * 44), ry = Math.max(140, n * 26);
      const res2 = { children: order.map((id, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; const k = sz[id]; return { id, width: k.width, height: k.height, x: rx * Math.cos(a) - k.width / 2, y: ry * Math.sin(a) - k.height / 2, a }; }), edges: [] };
      const C = Object.fromEntries(res2.children.map(c => [c.id, c]));
      g.edges.forEach((e, i) => { const A = C[e.from], B = C[e.to]; const clip = (c, tx, ty) => { const cx = c.x + c.width / 2, cy = c.y + c.height / 2, dx = tx - cx, dy = ty - cy; const t = Math.min(Math.abs(c.width / 2 / (dx || 1e-9)), Math.abs(c.height / 2 / (dy || 1e-9))); return { x: cx + dx * t * 1.08, y: cy + dy * t * 1.08 }; };
        const am = (A.a + B.a) / 2 + (B.a < A.a ? Math.PI : 0); const mid = { x: rx * 1.04 * Math.cos(am), y: ry * 1.04 * Math.sin(am) };
        res2.edges.push({ curve: [clip(A, mid.x, mid.y), mid, clip(B, mid.x, mid.y)], labels: (es[i].labels || []).map(l => ({ ...l, x: mid.x - l.width / 2, y: mid.y - 11 })) }); });
      best.res = res2; }
    const res = best.res; const sv = el('svg', {}); const defs = el('defs', {}, sv); const mk = el('marker', { id: 'fa' + (++uid), viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#444' }, mk); const mkx = el('marker', { id: 'fx' + uid, viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 9, markerHeight: 9, orient: 'auto' }, defs); el('path', { d: 'M1,1 L9,9 M9,1 L1,9', stroke: '#444', 'stroke-width': 2 }, mkx); const mko = el('marker', { id: 'fo' + uid, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto' }, defs); el('circle', { cx: 5, cy: 5, r: 3.5, fill: '#fff', stroke: '#444', 'stroke-width': 1.6 }, mko); const mEnd = ge => ge.head === 'x' ? `url(#${mkx.id})` : ge.head === 'o' ? `url(#${mko.id})` : ge.head === '' ? '' : `url(#${mk.id})`;
    res.edges.forEach((e, i) => { const ge = g.edges[i]; const gg = el('g', { 'data-k': 'e:' + ge.from + '>' + ge.to }, sv);
      if (e.curve) { const [a, m2, b] = e.curve; el('path', { d: `M${a.x},${a.y} Q${2 * m2.x - (a.x + b.x) / 2},${2 * m2.y - (a.y + b.y) / 2} ${b.x},${b.y}`, stroke: '#444', 'stroke-width': 2.2, fill: 'none', 'marker-end': mEnd(ge) }, gg); }
      (e.sections || []).forEach(sc => { const pts = [sc.startPoint, ...(sc.bendPoints || []), sc.endPoint]; el('path', { d: 'M' + pts.map(q => q.x + ',' + q.y).join(' L'), stroke: '#444', 'stroke-width': 2, fill: 'none', 'marker-end': mEnd(ge), 'stroke-dasharray': ge.dash ? '6 5' : '' }, gg); });
      (e.labels || []).forEach(l => { const r = el('rect', { x: l.x - 2, y: l.y, width: l.width + 4, height: l.height, fill: '#fff' }, gg); const t = el('text', { x: l.x + l.width / 2, y: l.y + 16, 'text-anchor': 'middle', 'font-size': 18, fill: '#555' }, gg); t.textContent = l.text; }); });
    res.children.forEach(c => { const n = g.nodes.find(q => q.id === c.id); const gg = el('g', { 'data-k': 'n:' + n.id }, sv); const cx = c.x + c.width / 2, cy = c.y + c.height / 2;
      if (n.shape === 'diamond') el('path', { d: `M${cx},${c.y} L${c.x + c.width},${cy} L${cx},${c.y + c.height} L${c.x},${cy} Z`, fill: '#fff7f0', stroke: INK, 'stroke-width': 2 }, gg);
      else if (n.shape === 'circle') el('circle', { cx, cy, r: c.width / 2, fill: '#f4f7ff', stroke: INK, 'stroke-width': 2 }, gg);
      else el('rect', { x: c.x, y: c.y, width: c.width, height: c.height, rx: n.shape === 'round' ? c.height / 2 : 10, fill: '#f6f6f4', stroke: INK, 'stroke-width': 2 }, gg);
      n._ls.forEach((l, k) => { const t = el('text', { x: cx, y: cy + (k - (n._ls.length - 1) / 2) * 26 + 7, 'text-anchor': 'middle', 'font-size': FS, fill: INK }, gg); t.textContent = l; }); });
    return sv;
  };
  R.graph = async (p) => {   // 流程、狀態、樹、時間軸、心智圖：Mermaid
    { const g = parseFlow(p.src); if (g) { try { return await R.flow(p, g); } catch (e) { console.warn('flow fallback', e); } } }
    // 方向交給引擎：流程圖同時試橫排與直排，選在畫面上字最大的那個（長鏈不會被擠成一條細線）
    const m0 = String(p.src).match(/^\s*(flowchart|graph)\s+(LR|RL|TD|TB|BT)/);
    const tries = m0 ? [p.src, p.src.replace(m0[0], m0[1] + ' ' + (/LR|RL/.test(m0[2]) ? 'TD' : 'LR'))] : [p.src];
    let svg = null, best = -1;
    for (const src of tries) { const id = 'mm' + (++uid); let out; try { out = (await mermaid.render(id, src)).svg; } catch (e) { if (!svg && src === tries[tries.length - 1]) throw e; continue; }
      const vb = out.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/); const sc = vb ? Math.min(1180 / +vb[3], 560 / +vb[4]) : 1; if (sc > best * 1.15) { best = sc; svg = out; } }
    const d = document.createElement('div'); d.innerHTML = svg; const s = d.querySelector('svg'); s.style.maxWidth = 'none'; s.removeAttribute('width');
    s.querySelectorAll('[data-id]').forEach(n => n.setAttribute('data-k', (n.classList.contains('edge') || /^L_/.test(n.dataset.id) ? 'e:' : 'n:') + n.dataset.id));
    s.querySelectorAll('g.node:not([data-id]), g.section, g.mindmap-node').forEach(n => n.setAttribute('data-k', 'n:' + n.textContent.trim()));
    return s;
  };
  R.music = async (p) => {   // 樂譜：ABC notation
    const d = document.createElement('div'); meas.appendChild(d);
    ABCJS.renderAbc(d, p.src, { add_classes: true, staffwidth: p.width || 520, scale: 1, paddingtop: 4, paddingbottom: 4, paddingleft: 4, paddingright: 4 });
    const s = d.querySelector('svg'); d.remove();
    s.querySelectorAll('.abcjs-note, .abcjs-chord, .abcjs-annotation').forEach((n, i) => n.setAttribute('data-k', 'note' + i)); s.setAttribute('data-boost', 1.4);
    return s;
  };
  R.chem = async (p) => {   // 分子結構：SMILES
    const s = el('svg', { width: 420, height: 300 }); meas.appendChild(s);
    await new Promise((res) => { const sd = new SmilesDrawer.SvgDrawer({ width: 420, height: 300, bondThickness: 1.6, fontSizeLarge: 14, fontSizeSmall: 10, padding: 10 });
      SmilesDrawer.parse(p.src, tree => { try { sd.draw(tree, s, 'light'); } catch (e) { SB.issues.push({ kind: 'parse', panel: p.id, msg: String(e) }); } res(); }, err => { SB.issues.push({ kind: 'parse', panel: p.id, msg: String(err) }); res(); }); });
    s.remove(); s.setAttribute('data-boost', 4); return s;
  };
  // 電路：模型寫它最熟的 SPICE 網表，引擎用 ELK 自動排成直角接線的電路圖
  const SKIN_EXTRA = `
<g s:type="meter" s:width="34" s:height="52"><s:alias val="meter"/><text x="38" y="22" s:attribute="ref" class="$cell_id">M</text>
<circle cx="17" cy="26" r="16" class="symbol $cell_id"/><text x="17" y="33" class="nodelabel $cell_id" s:attribute="value" style="font-size:18px">G</text>
<path d="M17,0 V10 M17,42 V52" class="connect $cell_id"/><g s:x="17" s:y="0" s:pid="A" s:position="top"/><g s:x="17" s:y="52" s:pid="B" s:position="bottom"/></g>
<g s:type="battery" s:width="32" s:height="52"><s:alias val="battery"/><text x="36" y="20" s:attribute="ref" class="$cell_id">B</text><text x="36" y="36" s:attribute="value" class="$cell_id">V</text>
<path d="M2,22 H30 M9,30 H23" class="symbol $cell_id"/><path d="M16,0 V22 M16,30 V52" class="connect $cell_id"/><g s:x="16" s:y="0" s:pid="+" s:position="top"/><g s:x="16" s:y="52" s:pid="-" s:position="bottom"/></g>
<g s:type="lamp" s:width="32" s:height="52"><s:alias val="lamp"/><text x="36" y="22" s:attribute="ref" class="$cell_id">L</text>
<circle cx="16" cy="26" r="15" class="symbol $cell_id"/><path d="M5,15 L27,37 M27,15 L5,37" class="symbol $cell_id"/><path d="M16,0 V11 M16,41 V52" class="connect $cell_id"/><g s:x="16" s:y="0" s:pid="A" s:position="top"/><g s:x="16" s:y="52" s:pid="B" s:position="bottom"/></g>
<g s:type="switch" s:width="20" s:height="52"><s:alias val="switch"/><text x="26" y="28" s:attribute="ref" class="$cell_id">S</text>
<path d="M10,0 V14 M10,38 V52" class="connect $cell_id"/><path d="M10,38 L20,16" class="symbol $cell_id"/><circle cx="10" cy="14" r="2.5" class="symbol $cell_id"/><circle cx="10" cy="38" r="2.5" class="symbol $cell_id"/><g s:x="10" s:y="0" s:pid="A" s:position="top"/><g s:x="10" s:y="52" s:pid="B" s:position="bottom"/></g>`;
  let skinCache = null;
  async function skin() { if (skinCache) return skinCache; let t = window.__ANALOG;
    t = t.replace('font-size: 10px', 'font-size: 13px').replace('</svg>', SKIN_EXTRA + '</svg>'); return (skinCache = t); }
  R.circuit = async (p) => {
    const cells = {}; const nets = {}; let nid = 2; const net = n => { n = String(n).toLowerCase(); if (n === '0' || n === 'gnd') n = '0'; return nets[n] ??= nid++; };
    const lines = String(p.src).split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('*') && !s.startsWith('.'));
    for (const ln of lines) { const [ref, a, b, ...rest] = ln.split(/\s+/); const val = rest.join(' '); const c0 = ref[0].toUpperCase();
      const type = { R: 'r_v', C: 'c_v', L: 'l_v', V: 'v', I: 'i', D: 'd_v', G: 'meter', A: 'meter', M: 'meter', B: 'battery', X: 'lamp', S: 'switch', Q: 'q_npn' }[c0] || 'r_v';
      const pins = { v: ['+', '-'], i: ['+', '-'], battery: ['+', '-'], d_v: ['+', '-'] }[type] || ['A', 'B'];
      const conn = {}; conn[pins[0]] = [net(a)]; conn[pins[1]] = [net(b)];
      const valOut = type === 'meter' ? ({ G: 'G', A: 'A', M: 'V' }[c0] || 'G') : (val === ref ? '' : val);
      cells[ref] = { type, port_directions: { [pins[0]]: 'input', [pins[1]]: 'output' }, connections: conn, attributes: { ref, value: valOut } }; }
    if (nets['0'] !== undefined) cells['GND'] = { type: 'gnd', port_directions: { A: 'input' }, connections: { A: [nets['0']] }, attributes: {} };
    const nl = { modules: { top: { ports: {}, cells } } };
    let svgTxt; try { svgTxt = await netlistsvg.render(await skin(), nl); } catch (e) { SB.issues.push({ kind: 'parse', panel: p.id, msg: String(e) }); svgTxt = '<svg></svg>'; }
    const d = document.createElement('div'); d.innerHTML = svgTxt; const s = d.querySelector('svg'); s.removeAttribute('width'); s.removeAttribute('height');
    // 電路圖內建的 <style> 會套到整頁（讓別的面板的字變成粗體等寬小字）→ 只限定在這張圖裡
    const sc = 'ckt' + (++uid); s.classList.add(sc); s.querySelectorAll('style').forEach(st => { st.textContent = st.textContent.replace(/([^{}]+)\{/g, (m0, sel) => sel.split(',').map(x => { x = x.trim(); if (!x || x.startsWith('@')) return x; return /^svg\b/.test(x) ? x.replace(/^svg/, 'svg.' + sc) : `.${sc} ${x}`; }).join(', ') + ' {'); });
    s.querySelectorAll('g[s\\:type], g').forEach(g => { const m = [...g.classList].find(c => c.startsWith('cell_')); if (m) g.setAttribute('data-k', m); });
    // 從畫出來的圖反推：每個元件的接腳都要有線連到
    return s;
  };
  let world = null;
  R.map = async (p) => {   // 地圖：地名與經緯度，投影、縮放、標籤避讓由引擎做
    if (!world) world = topojson.feature(await new Promise((ok, no) => { if (window.__WORLD) return ok(window.__WORLD); const sc = document.createElement('script'); sc.src = 'lib/world.js'; sc.onload = () => ok(window.__WORLD); sc.onerror = no; document.head.appendChild(sc); }), 'countries');
    const pw = 640, ph = 420; const sv = el('svg', {});
    const pts = (p.places || []).map(q => ({ ...q })); const hlc = new Set((p.highlight || []).map(h => (h.name || h).toLowerCase()));
    const feats = world.features.filter(f => hlc.has((f.properties.name || '').toLowerCase()));
    const mainland = f => { if (f.geometry.type !== 'MultiPolygon') return f; let best = null, ba = -1; f.geometry.coordinates.forEach(c => { const g = { type: 'Feature', geometry: { type: 'Polygon', coordinates: c } }; const a = d3.geoArea(g); if (a > ba) { ba = a; best = g; } }); return best; };
    const area = f => d3.geoArea(mainland(f)); const med = feats.length ? feats.map(area).sort((a, b) => a - b)[Math.floor(feats.length / 2)] : 0;
    const fitFeats = feats.filter(f => feats.length < 3 || area(f) <= med * 4).map(mainland);   // 特別大的國家（俄羅斯）不決定縮放
    const bbox = { type: 'FeatureCollection', features: [...fitFeats, ...pts.map(q => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [q.lon, q.lat] } }))] };
    const proj = d3.geoMercator().fitExtent([[30, 30], [pw - 30, ph - 30]], bbox.features.length > 1 ? bbox : { type: 'Sphere' });
    if (p.zoomOut) proj.scale(proj.scale() / p.zoomOut);
    const path = d3.geoPath(proj);
    el('rect', { x: 0, y: 0, width: pw, height: ph, fill: '#eef5fb', rx: 8 }, sv);
    const cdefs = el('defs', {}, sv); const cp = el('clipPath', { id: 'mclip' + (++uid) }, cdefs); el('rect', { x: 0, y: 0, width: pw, height: ph, rx: 8 }, cp);
    const gl = el('g', { 'data-k': 'land', 'clip-path': `url(#${cp.id})` }, sv);
    world.features.forEach(f => { const d = path(f); if (!d) return; const on = hlc.has((f.properties.name || '').toLowerCase()); const hh = (p.highlight || []).find(h => (h.name || h).toLowerCase() === (f.properties.name || '').toLowerCase());
      el('path', { d, fill: on ? (hh && hh.color || '#f3c9ad') : '#f4f1ea', stroke: '#b9b2a6', 'stroke-width': .7 }, gl); });
    feats.forEach(f => { const hh = (p.highlight || []).find(h => (h.name || h).toLowerCase() === f.properties.name.toLowerCase()); if (hh && hh.label === false) return; const c = path.centroid(f); const g = el('g', { 'data-k': 'cn:' + f.properties.name }, sv);
      if (!(c[0] > 10 && c[0] < pw - 10 && c[1] > 10 && c[1] < ph - 10)) return; const t = el('text', { x: c[0], y: c[1], 'text-anchor': 'middle', 'font-size': 18, fill: '#6a3a1a', 'data-label': 1, 'data-ax': c[0], 'data-ay': c[1] }, g); t.textContent = (hh && hh.label) || f.properties.name; });
    const P = {}; pts.forEach(q => { const [x, y] = proj([q.lon, q.lat]); P[q.name] = [x, y]; });
    (p.routes || []).forEach((r, i) => { const a = P[r.from], b = P[r.to]; if (!a || !b) return; const g = el('g', { 'data-k': 'rt:' + r.from + '>' + r.to }, sv);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], k = .18;
      el('path', { d: `M${a[0]},${a[1]} Q${mx - dy * k},${my + dx * k} ${b[0]},${b[1]}`, stroke: r.color || ACC, 'stroke-width': 3, fill: 'none', 'marker-end': 'url(#marr)' }, g);
      if (r.label) { const t = el('text', { x: mx - dy * k / 2, y: my + dx * k / 2 - 6, 'text-anchor': 'middle', 'font-size': 18, fill: r.color || '#a0441a', 'data-label': 1, 'data-ax': mx - dy * k / 2, 'data-ay': my + dx * k / 2 }, g); t.textContent = r.label; } });
    pts.forEach(q => { const [x, y] = P[q.name]; const g = el('g', { 'data-k': 'pl:' + q.name }, sv);
      el('circle', { cx: x, cy: y, r: 5.5, fill: q.color || INK, stroke: '#fff', 'stroke-width': 1.8 }, g);
      const t = el('text', { x: x + 8, y: y - 8, 'font-size': 18, fill: INK, 'font-weight': 600, 'data-label': 1, 'data-ax': x, 'data-ay': y }, g); t.textContent = q.label || q.name; });
    const defs = el('defs', {}, sv); const mk = el('marker', { id: 'marr', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: ACC }, mk);
    sv.setAttribute('data-placelabels', '1'); sv.setAttribute('data-fixed', `0 0 ${pw} ${ph}`);
    return sv;
  };
  R.svg = async (p) => {   // 逃生口：模型自己畫的示意圖（引擎仍負責貼合邊界、字不疊、排版）
    const d = document.createElement('div'); d.innerHTML = `<svg xmlns="${NS}">${String(p.src).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '')}</svg>`;
    const s = d.querySelector('svg'); s.querySelectorAll('svg svg').forEach(x => { while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x); x.remove(); });
    s.querySelectorAll('[id]').forEach(e => e.setAttribute('data-k', 'id:' + e.id)); s.querySelectorAll('text').forEach(t => { t.setAttribute('data-label', 1); t.setAttribute('data-model', 1); if (!t.getAttribute('font-size') && !t.style.fontSize) t.setAttribute('font-size', 18); const fz = parseFloat(t.getAttribute('font-size') || t.style.fontSize); if (fz && fz < 16) { t.setAttribute('font-size', 16); t.style.fontSize = ''; } });   /* 模型的小字統一拉到 16：不然整張圖要推近、裁掉邊 */ s.querySelectorAll('[font-size]').forEach(e => { const fz = parseFloat(e.getAttribute('font-size')); if (fz && fz < 16) e.setAttribute('font-size', 16); });
    // 模型用了 marker-end="url(#a)" 卻沒定義 marker：引擎補一個同名箭頭頭（顏色跟線一樣）
    let defs = s.querySelector('defs'); s.querySelectorAll('[marker-end],[marker-start],[marker-mid]').forEach(e => ['marker-end', 'marker-start', 'marker-mid'].forEach(a => { const v = e.getAttribute(a); const m = v && v.match(/url\(#([^)]+)\)/); if (!m || s.querySelector('#' + CSS.escape(m[1]))) return;
      const col = e.getAttribute('stroke') || '#333'; if (!defs) { defs = el('defs', {}, s); s.insertBefore(defs, s.firstChild); } const mk = el('marker', { id: m[1], viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse', markerUnits: 'strokeWidth' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, mk); }));
    s.setAttribute('data-placelabels', '1'); return s;
  };

  /* ---------- 渲染一個面板：繪圖 → 貼合邊界 → 標籤避讓 → 量字級 ---------- */
  async function renderPanel(p) {
    let node; try { node = await (R[p.kind] || R.text)(p); } catch (e) { SB.issues.push({ kind: 'render', panel: p.id, msg: String(e.message || e) }); node = document.createElement('div'); node.className = 'err'; node.textContent = '（畫不出來）'; }
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;display:inline-block'; box.appendChild(node); meas.appendChild(box);
    void box.offsetWidth; await document.fonts.ready;   // 大括號等字型是用到才載：等字型到齊再量，否則量出來比實際小
    if (node.tagName.toLowerCase() === 'svg') { node.style.overflow = 'visible'; node.style.width = ''; node.style.height = ''; node.style.transform = '';
      const vb0 = node.viewBox && node.viewBox.baseVal; if (vb0 && vb0.width) { node.setAttribute('width', vb0.width); node.setAttribute('height', vb0.height); }
      if (p.kind === 'svg') fitTextInBoxes(node);
      if (node.getAttribute('data-placelabels')) await placeLabels(node);
      const fixed = node.getAttribute('data-fixed'); let bb;
      if (fixed) { const [a, b, c, d] = fixed.split(' ').map(Number); bb = { x: a, y: b, width: c, height: d }; } else bb = fullBBox(node);
      const pad = 10; node.setAttribute('viewBox', `${bb.x - pad} ${bb.y - pad} ${bb.width + 2 * pad} ${bb.height + 2 * pad}`);
      node.setAttribute('width', bb.width + 2 * pad); node.setAttribute('height', bb.height + 2 * pad); }
    const r = box.getBoundingClientRect(); let minF = 99;
    box.querySelectorAll('text, .texl, td, th, div[data-k], span.nodeLabel').forEach(t => { const fs = parseFloat(getComputedStyle(t).fontSize) || 16; if (t.textContent.trim()) minF = Math.min(minF, fs * svgScale(t)); });
    box.remove(); const boost = +(node.getAttribute && node.getAttribute('data-boost')) || 1;
    if (boost !== 1) { node.setAttribute('width', r.width * boost); node.setAttribute('height', r.height * boost); }
    return { node, w: Math.max(40, r.width * boost), h: Math.max(30, r.height * boost), minF: (minF === 99 ? 18 : minF) * boost };
  }
  // 方框裡的字放不下：把框撐寬（不縮字），框裡的字也不當作可以搬走的標籤
  function fitTextInBoxes(s) {
    const rects = [...s.querySelectorAll('rect,ellipse,circle')].map(r => { try { return { r, b: r.getBBox() }; } catch (_) { return null; } }).filter(Boolean).filter(o => o.b.width > 20 && o.b.height > 14);
    s.querySelectorAll('text').forEach(t => { let b; try { b = t.getBBox(); } catch (_) { return; } const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      const host = rects.filter(o => cx > o.b.x && cx < o.b.x + o.b.width && cy > o.b.y && cy < o.b.y + o.b.height && o.b.width * o.b.height < 8 * b.width * b.height && o.b.height < b.height * 4.5).sort((a, b2) => a.b.width * a.b.height - b2.b.width * b2.b.height)[0];
      if (!host) return; t.removeAttribute('data-label');
      const need = b.width + 12 - host.b.width; if (need > 0) { const r = host.r;
        if (r.tagName === 'rect') { r.setAttribute('x', host.b.x - need / 2); r.setAttribute('width', host.b.width + need); }
        else if (r.tagName === 'ellipse') r.setAttribute('rx', (host.b.width + need) / 2); else { const ee = document.createElementNS(NS, 'ellipse'); }
        host.b = r.getBBox(); } });
  }
  function svgScale(t) { const s = t.ownerSVGElement; if (!s) return 1; const m = t.getScreenCTM(), m0 = s.getScreenCTM(); return m && m0 ? Math.hypot(m.a, m.b) / (Math.hypot(m0.a, m0.b) || 1) : 1; }
  function fullBBox(s) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const r0 = s.getBoundingClientRect(), m = s.getScreenCTM(); const k = m ? m.a : 1;
    s.querySelectorAll('path,line,polyline,polygon,rect,circle,ellipse,text,use,image,foreignObject').forEach(e => { if (e.closest('defs,marker')) return; const r = e.getBoundingClientRect(); if (!r.width && !r.height) return;
      x0 = Math.min(x0, (r.left - r0.left) / k); y0 = Math.min(y0, (r.top - r0.top) / k); x1 = Math.max(x1, (r.right - r0.left) / k); y1 = Math.max(y1, (r.bottom - r0.top) / k); });
    if (x0 > x1) return { x: 0, y: 0, width: 100, height: 60 }; const vb = s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width ? s.viewBox.baseVal : { x: 0, y: 0 };
    return { x: x0 + vb.x, y: y0 + vb.y, width: x1 - x0, height: y1 - y0 }; }
  // 標籤擺放（障礙圖版）：把「除了標籤以外」畫出來的所有東西（線、箭頭頭、色塊邊、別的字、框）點成一張邊緣圖，
  // 所有標籤一起在這張圖上找位置：不壓任何墨水、彼此留空隙、不出固定框；兩輪（先各自放，再逐一重放看有沒有更好），
  // 找不到乾淨位置的才加白色描邊保底，並記進 issues。
  async function placeLabels(s) {
    const hid = t => { for (let q = t; q && q !== s; q = q.parentNode) { const o = q.getAttribute && q.getAttribute('opacity'); if ((o != null && parseFloat(o) < .05) || (q.getAttribute && q.getAttribute('display') === 'none') || (q.getAttribute && q.getAttribute('visibility') === 'hidden')) return true; } return false; };   // 透明（還沒出現）的字不算障礙，也不搬
    const labs = [...s.querySelectorAll('text[data-label]')].filter(t => t.textContent.trim() && !hid(t)); if (!labs.length) return;
    // 重複標籤：同一錨點、一個字串包含另一個 → 留長的
    const anc = t => [+(t.getAttribute('data-ax') ?? t.getAttribute('x')), +(t.getAttribute('data-ay') ?? t.getAttribute('y'))];
    for (let i = 0; i < labs.length; i++) for (let j = 0; j < labs.length; j++) { if (i === j || !labs[i].isConnected || !labs[j].isConnected) continue; const A = anc(labs[i]), B = anc(labs[j]); const ti = labs[i].textContent.trim(), tj = labs[j].textContent.trim();
      if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 16 && ti.length < tj.length && tj.includes(ti)) labs[i].remove(); }
    const L = labs.filter(t => t.isConnected);
    const fixed = s.getAttribute('data-fixed'); const fb = fixed ? fixed.split(' ').map(Number) : null;
    const cb = fullBBox(s); const M = 90; const rx = Math.floor((fb ? fb[0] : cb.x) - (fb ? 0 : M)), ry = Math.floor((fb ? fb[1] : cb.y) - (fb ? 0 : M));
    const rw = Math.ceil((fb ? fb[2] : cb.width) + (fb ? 0 : 2 * M)), rh = Math.ceil((fb ? fb[3] : cb.height) + (fb ? 0 : 2 * M));
    // 1) 畫障礙圖（不含標籤）
    const cl = s.cloneNode(true); cl.querySelectorAll('text[data-label]').forEach(t => t.remove());
    cl.setAttribute('xmlns', NS); cl.setAttribute('viewBox', `${rx} ${ry} ${rw} ${rh}`); cl.setAttribute('width', rw); cl.setAttribute('height', rh); cl.removeAttribute('style');
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(cl));
    try { await img.decode(); } catch (e) { SB.issues.push({ kind: 'label-raster', msg: String(e) }); return; }
    const cv = document.createElement('canvas'); cv.width = rw; cv.height = rh; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, rw, rh); g.drawImage(img, 0, 0);
    if (window.__dbgRaster) window.__dbgRaster.push(cv.toDataURL()); const D = g.getImageData(0, 0, rw, rh).data; const E = new Uint32Array((rw + 1) * (rh + 1));   // 邊緣的積分圖
    const px = (x, y) => (y * rw + x) * 4; const diff = (i, j) => Math.max(Math.abs(D[i] - D[j]), Math.abs(D[i + 1] - D[j + 1]), Math.abs(D[i + 2] - D[j + 2]));
    for (let y = 0; y < rh; y++) { let row = 0; for (let x = 0; x < rw; x++) { const i = px(x, y); let e = 0;
        if (x + 2 < rw && diff(i, px(x + 2, y)) > 55) e = 1; else if (y + 2 < rh && diff(i, px(x, y + 2)) > 55) e = 1; 
        row += e; E[(y + 1) * (rw + 1) + x + 1] = E[y * (rw + 1) + x + 1] + row; } }
    // 底色積分圖（算字和底色的對比，白字不能搬到白底上）
    const IR = new Float64Array((rw + 1) * (rh + 1)), IG = new Float64Array((rw + 1) * (rh + 1)), IB = new Float64Array((rw + 1) * (rh + 1));
    for (let y = 0; y < rh; y++) { let a = 0, b2 = 0, c2 = 0; for (let x = 0; x < rw; x++) { const i = px(x, y); a += D[i]; b2 += D[i + 1]; c2 += D[i + 2]; const k = (y + 1) * (rw + 1) + x + 1, k0 = y * (rw + 1) + x + 1; IR[k] = IR[k0] + a; IG[k] = IG[k0] + b2; IB[k] = IB[k0] + c2; } }
    const avg = (b) => { let x0 = Math.max(0, Math.min(rw, Math.round(b.x - rx))), x1 = Math.max(0, Math.min(rw, Math.round(b.x + b.width - rx))), y0 = Math.max(0, Math.min(rh, Math.round(b.y - ry))), y1 = Math.max(0, Math.min(rh, Math.round(b.y + b.height - ry)));
      if (x1 <= x0 || y1 <= y0) return [255, 255, 255]; const n = (x1 - x0) * (y1 - y0); const f = I => (I[y1 * (rw + 1) + x1] - I[y0 * (rw + 1) + x1] - I[y1 * (rw + 1) + x0] + I[y0 * (rw + 1) + x0]) / n; return [f(IR), f(IG), f(IB)]; };
    const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
    const contrast = (a, b) => { const A = lum(a), B = lum(b); return (Math.max(A, B) + .05) / (Math.min(A, B) + .05); };
    const colOf = t => { const m = (getComputedStyle(t).fill || '').match(/\d+(\.\d+)?/g); return m && m.length >= 3 ? m.slice(0, 3).map(Number) : [17, 17, 17]; };
    // 純色深底（例如綠色球場）不算墨水：只有「邊緣」或「深色細線」算。深色大色塊另外判斷
    const sum = (x0, y0, x1, y1) => { x0 = Math.max(0, Math.min(rw, Math.round(x0 - rx))); x1 = Math.max(0, Math.min(rw, Math.round(x1 - rx))); y0 = Math.max(0, Math.min(rh, Math.round(y0 - ry))); y1 = Math.max(0, Math.min(rh, Math.round(y1 - ry)));
      if (x1 <= x0 || y1 <= y0) return 0; return E[y1 * (rw + 1) + x1] - E[y0 * (rw + 1) + x1] - E[y1 * (rw + 1) + x0] + E[y0 * (rw + 1) + x0]; };
    const solidDark = (b) => { // 盒子整塊都是深色（字放在深色色塊上）→ 視為底色，不算墨水
      const x0 = Math.round(b.x + b.width / 2 - rx), y0 = Math.round(b.y + b.height / 2 - ry); if (x0 < 0 || y0 < 0 || x0 >= rw || y0 >= rh) return false; const i = px(x0, y0); return D[i] + D[i + 1] + D[i + 2] < 330; };
    const smalls = [...s.querySelectorAll('circle,ellipse,rect,polygon')].filter(e => !e.closest('defs,marker')).map(e => { try { return e.getBBox(); } catch (_) { return null; } }).filter(b => b && b.width * b.height < 2500 && b.width > 3);
    L.forEach(t => { if (t.hasAttribute('data-ax')) return; const b = t.getBBox(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2; let best = null, bd = 1e9;
      smalls.forEach(q => { const qx = q.x + q.width / 2, qy = q.y + q.height / 2; const d = Math.hypot(Math.max(0, Math.abs(qx - cx) - b.width / 2), Math.max(0, Math.abs(qy - cy) - b.height / 2)); if (d < bd) { bd = d; best = [qx, qy]; } });
      if (best && bd < 30) { t.setAttribute('data-ax', best[0]); t.setAttribute('data-ay', best[1]); } });
    const rootInv = s.getScreenCTM() ? s.getScreenCTM().inverse() : null;
    const items = L.map(t => { const b0 = t.getBBox(); const pm = rootInv && t.parentNode.getScreenCTM ? rootInv.multiply(t.parentNode.getScreenCTM()) : { a: 1, d: 1, e: 0, f: 0 }; const b = { x: b0.x * pm.a + pm.e, y: b0.y * pm.d + pm.f, width: b0.width * pm.a, height: b0.height * pm.d }; const [ax0, ay0] = anc(t); const ax = ax0 * pm.a + pm.e, ay = ay0 * pm.d + pm.f;   /* 在群組 transform 裡的字：換到整張圖的座標再判斷撞不撞 */ const hasA = t.hasAttribute('data-ax'); return { t, b, ax, ay, pm, hasA, model: t.hasAttribute('data-model'), ox: +t.getAttribute('x') || 0, oy: +t.getAttribute('y') || 0, dx: 0, dy: 0, col: colOf(t) }; });
    const content = cb; const GAPL = 4;
    const cost = (it, dx, dy, others) => { const b = { x: it.b.x + dx, y: it.b.y + dy, width: it.b.width, height: it.b.height };
      let c = 0, ov = 0, bad = false; const ink = sum(b.x - 2, b.y + b.height * .1 - 2, b.x + b.width + 2, b.y + b.height * .95 + 2); const dark = false; c += ink * 6; const cr = contrast(it.col, avg(b)); if (cr < 3) { c += (3 - cr) * 400; if (!it.model) bad = true; }
      if (it.hasA) { const cx = b.x + b.width / 2, cy = b.y + b.height / 2; const dOwn = Math.hypot(Math.max(0, Math.abs(it.ax - cx) - b.width / 2), Math.max(0, Math.abs(it.ay - cy) - b.height / 2));
        // 不能比較靠近「別的」物件（否則會被看成在標別的東西）
        for (const q of smalls) { const qx = q.x + q.width / 2, qy = q.y + q.height / 2; if (Math.hypot(qx - it.ax, qy - it.ay) < 4) continue; const d = Math.hypot(Math.max(0, Math.abs(qx - cx) - b.width / 2 - q.width / 2), Math.max(0, Math.abs(qy - cy) - b.height / 2 - q.height / 2)); if (d + 6 < dOwn) { c += 250; break; } }
        // 引線穿過墨水也扣分
        if (dOwn > 14) { const ex = Math.max(b.x, Math.min(it.ax, b.x + b.width)), ey = Math.max(b.y, Math.min(it.ay, b.y + b.height)); const n = Math.ceil(dOwn / 4); let hits = 0;
          for (let k = 2; k < n - 1; k++) { const x = it.ax + (ex - it.ax) * k / n, y = it.ay + (ey - it.ay) * k / n; hits += sum(x - 1, y - 1, x + 1, y + 1) > 0 ? 1 : 0; } c += hits * 25 + dOwn * .8; } }
      if (fb && (b.x < fb[0] + 2 || b.y < fb[1] + 2 || b.x + b.width > fb[0] + fb[2] - 2 || b.y + b.height > fb[1] + fb[3] - 2)) { c += 5000; bad = true; }
      for (const o of others) { if (o === it) continue; const ob = { x: o.b.x + o.dx - GAPL, y: o.b.y + o.dy - GAPL, width: o.b.width + 2 * GAPL, height: o.b.height + 2 * GAPL };
        const ix = Math.max(0, Math.min(b.x + b.width, ob.x + ob.width) - Math.max(b.x, ob.x)), iy = Math.max(0, Math.min(b.y + b.height, ob.y + ob.height) - Math.max(b.y, ob.y)); c += ix * iy * 8; ov += ix * iy; }
      const grow = Math.max(0, content.x - b.x) + Math.max(0, b.x + b.width - content.x - content.width) + Math.max(0, content.y - b.y) + Math.max(0, b.y + b.height - content.y - content.height); c += grow * 1.5;
      c += Math.hypot(dx, dy) * .6; return { c, ink: dark ? 0 : ink, ov, bad }; };
    const cands = it => { const out = [[0, 0]]; const w = it.b.width, h = it.b.height;
      if (it.hasA) { // 以錨點為準的 8 個方位 × 距離
        const cx0 = it.b.x + w / 2, cy0 = it.b.y + h / 2; for (const d of [4, 10, 18, 28, 40, 56, 76]) for (const [ux, uy] of [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]]) {
          const tx = it.ax + ux * (w / 2 + d) , ty = it.ay + uy * (h / 2 + d * .7); out.push([tx - cx0, ty - cy0]); } }
      for (const r of [6, 12, 20, 30, 42, 56, 72, 90]) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; out.push([Math.cos(a) * r, Math.sin(a) * r * .8]); }
      if (it.model) return out.filter(([dx, dy]) => Math.hypot(dx, dy) <= 30);   // 模型自己放的字：只允許小幅挪動
      for (let y = ry; y < ry + rh - h; y += 8) for (let x = rx; x < rx + rw - w; x += 8) out.push([x - it.b.x, y - it.b.y]);   // 整張圖粗掃：近處都被佔滿時也找得到空位
      return out; };
    // 原位就乾淨的字不動（只在真的撞到時才搬）；模型自己放的字容忍碰到線（角度標在扇形裡、原子字母在鍵的端點），兩個字以內的永遠不搬
    const core = it => { const b = it.b; const x0 = b.x + b.width * .12, x1 = b.x + b.width * .88, y0 = b.y + b.height * .3, y1 = b.y + b.height * .85; return [sum(x0, y0, x1, y1), (x1 - x0) * (y1 - y0)]; };
    const okAt0 = (it, r) => { const A = it.b.width * it.b.height; if (r.ov > 0 || r.bad) return false; if (it.model) { const [ci, ca] = core(it); return ci <= Math.max(3, ca * .02); } return r.ink <= Math.max(4, A * .03); };
    for (let pass = 0; pass < 3; pass++) for (const it of items) { let best = null; const placed = pass === 0 ? items.slice(0, items.indexOf(it)) : items;
      const r0 = cost(it, 0, 0, placed); if (okAt0(it, r0) || (it.model && it.t.textContent.trim().length <= 2 && r0.ov === 0 && core(it)[0] <= Math.max(3, core(it)[1] * .05))) { it.dx = 0; it.dy = 0; it.ink = r0.ink > (it.model ? 1e9 : 6) ? r0.ink : 0; continue; }
      for (const [dx, dy] of cands(it)) { const r = cost(it, dx, dy, placed); if (!best || r.c < best.c) best = { ...r, dx, dy }; }
      it.dx = best.dx; it.dy = best.dy; it.ink = best.ink; }
    for (const it of items) { const t = it.t; if (it.dx || it.dy) { t.setAttribute('x', it.ox + it.dx / (it.pm.a || 1)); t.setAttribute('y', it.oy + it.dy / (it.pm.d || 1)); }
      const nb = { x: it.b.x + it.dx, y: it.b.y + it.dy, width: it.b.width, height: it.b.height };
      const far = Math.hypot(it.ax - (nb.x + nb.width / 2), it.ay - (nb.y + nb.height / 2)) - Math.hypot(nb.width, nb.height) / 2;
      if (it.hasA && far > 14 && Math.hypot(it.dx, it.dy) > 12) { const cx = Math.max(nb.x, Math.min(it.ax, nb.x + nb.width)), cy = Math.max(nb.y, Math.min(it.ay, nb.y + nb.height));
        const ln = el('line', { x1: it.ax, y1: it.ay, x2: cx, y2: cy, stroke: '#aaa', 'stroke-width': 1.2 }); if (it.pm.a === 1 && it.pm.d === 1 && !it.pm.e && !it.pm.f) t.parentNode.insertBefore(ln, t); else s.appendChild(ln); }
      if (it.ink > 6) { const bx = Math.round(nb.x + nb.width / 2 - rx), by = Math.round(nb.y - 3 - ry); const q = px(Math.max(0, Math.min(rw - 1, bx)), Math.max(0, Math.min(rh - 1, by))); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', `rgb(${D[q]},${D[q + 1]},${D[q + 2]})`); t.setAttribute('stroke-width', 5); t.setAttribute('stroke-linejoin', 'round'); SB.issues.push({ kind: 'label-ink', msg: t.textContent.trim().slice(0, 16) }); } }
  }

  /* ---------- 螢幕空間排版：保證不疊、不出框、字夠大 ---------- */
  function arrangements(n) {
    const A = AREA, g = GAP; const out = [];
    const row = (ws) => { let x = A.x; const tot = ws.reduce((a, b) => a + b, 0); return ws.map(w => { const cw = (A.w - g * (ws.length - 1)) * w / tot; const r = { x, y: A.y, w: cw, h: A.h }; x += cw + g; return r; }); };
    const col = (hs) => { let y = A.y; const tot = hs.reduce((a, b) => a + b, 0); return hs.map(h => { const ch = (A.h - g * (hs.length - 1)) * h / tot; const r = { x: A.x, y, w: A.w, h: ch }; y += ch + g; return r; }); };
    if (n === 1) out.push({ name: '1', cells: [{ ...A }] });
    if (n === 2) { for (const r of [.3, .4, .5, .6, .7]) out.push({ name: 'r' + r, cells: row([r, 1 - r]) }); for (const r of [.35, .5, .65]) out.push({ name: 'c' + r, cells: col([r, 1 - r]) }); }
    if (n === 3) { out.push({ name: 'r3', cells: row([1, 1, 1]) }); out.push({ name: 'c3', cells: col([1, 1, 1]) });
      for (const r of [.45, .55, .65]) { const L = { x: A.x, y: A.y, w: (A.w - g) * r, h: A.h }, Rx = A.x + L.w + g, Rw = A.w - L.w - g, hh = (A.h - g) / 2;
        out.push({ name: 'L' + r, cells: [L, { x: Rx, y: A.y, w: Rw, h: hh }, { x: Rx, y: A.y + hh + g, w: Rw, h: hh }] });
        out.push({ name: 'R' + r, cells: [{ x: A.x, y: A.y, w: Rw, h: hh }, { x: A.x, y: A.y + hh + g, w: Rw, h: hh }, { x: A.x + Rw + g, y: A.y, w: (A.w - g) * r, h: A.h }] }); }
      for (const r of [.5, .6]) { const th = (A.h - g) * r, bw = (A.w - g) / 2; out.push({ name: 'T' + r, cells: [{ x: A.x, y: A.y, w: A.w, h: th }, { x: A.x, y: A.y + th + g, w: bw, h: A.h - th - g }, { x: A.x + bw + g, y: A.y + th + g, w: bw, h: A.h - th - g }] }); } }
    if (n === 4) { const cw = (A.w - g) / 2, ch = (A.h - g) / 2; out.push({ name: 'g4', cells: [0, 1, 2, 3].map(i => ({ x: A.x + (i % 2) * (cw + g), y: A.y + Math.floor(i / 2) * (ch + g), w: cw, h: ch })) }); }
    return out;
  }
  function layout(items, prev) {   // items: [{id,w,h,minF,focus}]
    let best = null;
    for (const perm of permutations(items)) for (const a of arrangements(items.length)) {
      let score = 0, ok = true; const res = [];
      perm.forEach((it, i) => { const c = a.cells[i]; const s = Math.min((c.w - 2 * PAD) / it.w, (c.h - 2 * PAD) / it.h, Math.max(1, Math.min(3, 36 / it.minF))); const need = MIN_FONT / it.minF;
        if (s < need * .98) ok = false; score += Math.log(Math.min(s / need, 2.6)) * (it.focus ? 1.6 : 1); res.push({ id: it.id, cell: c, s }); });
      if (prev && res.every(r => prev[r.id] && Math.abs(prev[r.id].cell.x - r.cell.x) < 2 && Math.abs(prev[r.id].cell.w - r.cell.w) < 2)) score += .35;   // 穩定：沒必要就不搬家
      if (!ok) score -= 100;
      if (!best || score > best.score) best = { score, ok, res, name: a.name };
    }
    return best;
  }
  function permutations(a) { if (a.length <= 1) return [a]; if (a.length > 3) return [a]; const out = []; a.forEach((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).forEach(p => out.push([x, ...p]))); return out; }

  /* ---------- 載入分鏡：先全部畫好、排好、檢查（上屏前），再播放 ---------- */
  // 數值交給引擎算：任何字串裡的 {=式子} 或 {=式子|小數位} 由引擎計算後代入（旁白也一樣，保證畫面與旁白一致）
  function calc(v) { if (typeof v === 'string') return v.replace(/\{=([^{}|]+)(?:\|(\d+))?\}/g, (m0, ex, dg) => { try {
        const val = new Function('const {sin,cos,tan,asin,acos,atan,atan2,exp,log,log10,log2,sqrt,cbrt,abs,pow,min,max,round,floor,ceil,PI,E}=Math,pi=Math.PI,ln=Math.log;return (' + ex.replace(/\^/g, '**') + ');')();
        if (!isFinite(val)) throw 0; return dg != null ? val.toFixed(+dg) : (+val.toPrecision(6)).toString(); } catch (e) { SB.issues.push({ kind: 'calc', msg: ex }); return '?'; } });
    if (Array.isArray(v)) return v.map(calc); if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = calc(v[k]); return o; } return v; }
  // 在面板座標裡找「這一格要看的那一塊」：焦點文字 → 這格新出現的東西 → 沒有就回傳 null
  function regionOf(node, focusTexts, prevNode, allNew) {
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;display:inline-block'; const n = node.cloneNode(true); box.appendChild(n); meas.appendChild(box);
    const r0 = n.getBoundingClientRect(); let els = [];
    const norm = t => String(t).replace(/\*\*|[\s（）()]/g, '');
    if (focusTexts.length) { const all = [...n.querySelectorAll('text, .texl, td, th, div[data-k], g[data-k]')]; focusTexts.forEach(ft => { const tx = norm(ft); const c = all.filter(e => norm(e.textContent).includes(tx)).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (c) els.push(c); }); }
    if (!els.length && prevNode && !allNew) { const old = new Set([...prevNode.querySelectorAll('[data-k]')].map(e => e.getAttribute('data-k'))); els = [...n.querySelectorAll('[data-k]')].filter(e => !old.has(e.getAttribute('data-k')) && !e.parentElement.closest('[data-k]')); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; els.forEach(e => { const r = e.getBoundingClientRect(); if (!r.width) return; x0 = Math.min(x0, r.left - r0.left); y0 = Math.min(y0, r.top - r0.top); x1 = Math.max(x1, r.right - r0.left); y1 = Math.max(y1, r.bottom - r0.top); });
    box.remove(); return x1 > x0 ? { x: x0 - 20, y: y0 - 20, w: x1 - x0 + 40, h: y1 - y0 + 40 } : null;
  }
  // 顏色可以用中文名：模型在旁白說「藍線」，就在圖上給 color:"藍"，引擎換成調色盤上的藍
  const CN = { '紅': '#d1453b', '橘': '#e0662b', '橙': '#e0662b', '黃': '#d9a400', '綠': '#2e9d55', '青': '#1aa3a3', '藍': '#2f6fd6', '紫': '#8b4fc9', '灰': '#8a8a8a', '黑': '#111111' };
  function cnColor(v) { if (Array.isArray(v)) return v.map(cnColor); if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = (k === 'color' && typeof v[k] === 'string' && CN[v[k].replace(/色$/, '')]) ? CN[v[k].replace(/色$/, '')] : cnColor(v[k]); return o; } return v; }
  SB.load = async function (spec) { spec = cnColor(calc(spec));
    if (!SB._fonts) { const d = document.createElement('div'); d.innerHTML = katex.renderToString('\\int_a^b f(x)\\,dx=\\dfrac{1}{2}\\mathbf{v}\\text{中}\\mathcal{L}'); meas.appendChild(d); await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); await document.fonts.ready; d.remove(); SB._fonts = 1; }
    document.getElementById('title').textContent = spec.title || '';
    const cur = new Map(); let lastLay = null; const touched = new Map(); SB.frames = [];
    for (let fi = 0; fi < spec.frames.length; fi++) {
      const f = spec.frames[fi]; const F = { say: f.say || '', focus: f.focus || [], states: {}, rendered: {} };
      (f.hide || []).forEach(id => cur.delete(id));
      for (const [id, p] of Object.entries(f.show || {})) { const P = { ...p, id }; if (!('cap' in p) && cur.get(id) && cur.get(id).cap) P.cap = cur.get(id).cap; cur.set(id, P); touched.set(id, fi); F.rendered[id] = await renderPanel(P); }
      // 引擎自動收畫面：同時最多 3 塊；放不下就收掉最久沒動的（不是焦點的）
      const focusIds = new Set(F.focus.map(s => String(s).split(':')[0]));
      let vis = [...cur.keys()];
      const sizeOf = id => { for (let k = fi; k >= 0; k--) if (SB.frames[k] && SB.frames[k].rendered[id]) return SB.frames[k].rendered[id]; return F.rendered[id]; };
      let lay;
      while (true) {
        if (vis.length > 3) { vis.sort((a, b) => ((touched.get(b) === fi) - (touched.get(a) === fi)) || (focusIds.has(b) - focusIds.has(a)) || touched.get(b) - touched.get(a)); const drop = vis.pop(); cur.delete(drop); SB.issues.push({ kind: 'auto-hide', frame: fi, msg: drop + ' 放不下被自動收起' }); SB.log.push(`f${fi} 自動收起 ${drop}`); continue; }
        const items = vis.map(id => { const r = F.rendered[id] || sizeOf(id); return { id, w: r.w, h: r.h, minF: r.minF, focus: focusIds.has(id) }; });
        lay = layout(items, lastLay);
        if (lay.ok || vis.length <= 1) break;
        vis.sort((a, b) => ((touched.get(b) === fi) - (touched.get(a) === fi)) || (focusIds.has(b) - focusIds.has(a)) || touched.get(b) - touched.get(a)); const drop = vis.pop(); cur.delete(drop); SB.issues.push({ kind: 'auto-hide', frame: fi, msg: drop + ' 放不下被自動收起' }); SB.log.push(`f${fi} 放不下、自動收起 ${drop}`);
      }
      if (!lay.ok && lay.res.length === 1 && lay.res[0].s * (F.rendered[lay.res[0].id] || sizeOf(lay.res[0].id)).minF >= SOFT_MIN) { lay.ok = true; SB.log.push(`f${fi} ${lay.res[0].id} 整塊稍縮（字 ${(lay.res[0].s * (F.rendered[lay.res[0].id] || sizeOf(lay.res[0].id)).minF).toFixed(1)}px），不裁切`); }   // 只差一點：寧可字小一點點，也不要裁掉整張圖的頭尾
      if (!lay.ok) { // 字級是硬底線：單一面板放到最大也達不到 → 不再縮小，改用鏡頭推近「正在講的那一塊」
        const r0 = lay.res[0]; r0.s = MIN_FONT / (F.rendered[r0.id] || sizeOf(r0.id)).minF; r0.zoom = true;
        const rr = F.rendered[r0.id] || sizeOf(r0.id); const prevR = fi > 0 ? (() => { for (let k = fi - 1; k >= 0; k--) if (SB.frames[k].rendered[r0.id]) return SB.frames[k].rendered[r0.id]; return null; })() : null;
        const reg = regionOf(rr.node, F.focus.filter(x => String(x).split(':')[0] === r0.id).map(x => String(x).slice(String(x).indexOf(':') + 1)), F.rendered[r0.id] && prevR ? prevR.node : null, !!F.rendered[r0.id] && !prevR);
        const vw = (r0.cell.w - 2 * PAD) / r0.s, vh = (r0.cell.h - 2 * PAD) / r0.s; const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const prevV = lastLay && lastLay[r0.id] && lastLay[r0.id].zoom ? lastLay[r0.id] : null;
        let ox, oy; if (reg) { ox = reg.w <= vw ? reg.x + reg.w / 2 - vw / 2 : reg.x; oy = reg.h <= vh ? reg.y + reg.h / 2 - vh / 2 : reg.y; } else if (prevV) { ox = prevV.ox; oy = prevV.oy; } else { ox = 0; oy = 0; }
        r0.ox = cl(ox, 0, Math.max(0, rr.w - vw)); r0.oy = cl(oy, 0, Math.max(0, rr.h - vh)); r0.vw = vw; r0.vh = vh;
        SB.log.push(`f${fi} ${r0.id} 推近 ×${r0.s.toFixed(2)} 看 (${r0.ox | 0},${r0.oy | 0})`); }
      F.lay = {}; lay.res.forEach(r => F.lay[r.id] = r); lastLay = F.lay; F.vis = vis.slice(); F.cur = new Map(cur);
      SB.frames.push(F);
    }
    let t = 0; SB.frames.forEach(F => { F._start = t; F.dur = Math.max(3.2, F.say.replace(/\s/g, '').length / 4.6 + 1.2); t += F.dur; F._end = t; });
    SB.total = t; SB.fi = -1; SB.time = 0; SB.done = false;
  };
  function frameOf(id, fi) { for (let k = fi; k >= 0; k--) if (SB.frames[k].rendered[id]) return k; return -1; }

  /* ---------- 進入一格：排版補間 + 內容差異動畫 + 焦點 ---------- */
  function enterFrame(fi) {
    SB.fi = fi; const F = SB.frames[fi]; sub.textContent = F.say; hl.innerHTML = '';
    // 收掉不在這一格的面板
    for (const [id, P] of SB.panels) if (!F.vis.includes(id)) { SB.panels.delete(id); const e = P.el; tween(.35, p => e.style.opacity = 1 - p); setTimeout(() => e.remove(), 0); P.dead = true; e.dataset.dead = 1; }
    F.vis.forEach((id, order) => {
      const L = F.lay[id]; const r = F.rendered[id] || SB.frames[frameOf(id, fi)].rendered[id]; const s = L.s;
      const bw = (L.zoom ? Math.min(r.w * s, L.cell.w - 2 * PAD) : r.w * s) + 2 * PAD, bh = (L.zoom ? Math.min(r.h * s, L.cell.h - 2 * PAD) : r.h * s) + 2 * PAD; const ox = L.zoom ? L.ox : 0, oy = L.zoom ? L.oy : 0; const bx = L.cell.x + (L.cell.w - bw) / 2, by = L.cell.y + (L.cell.h - bh) / 2;
      let P = SB.panels.get(id);
      if (!P) { const e = document.createElement('div'); e.className = 'panel'; const inner = document.createElement('div'); inner.className = 'inner'; e.appendChild(inner);
        const cap = F.cur.get(id) && F.cur.get(id).cap; if (cap) { const c = document.createElement('div'); c.className = 'cap'; c.textContent = cap; e.appendChild(c); }
        stage.insertBefore(e, hl); P = { el: e, inner, box: { x: bx, y: by, w: bw, h: bh }, s, ox, oy, node: null }; SB.panels.set(id, P);
        Object.assign(e.style, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' }); tween(.4, p => e.style.opacity = p, order * .25); }
      else { const b0 = { ...P.box }, s0 = P.s; tween(.7, p => { const L2 = k => b0[k] + (({ x: bx, y: by, w: bw, h: bh })[k] - b0[k]) * p;
          Object.assign(P.el.style, { left: L2('x') + 'px', top: L2('y') + 'px', width: L2('w') + 'px', height: L2('h') + 'px' }); const ox0 = P.ox || 0, oy0 = P.oy || 0; P.inner.style.transform = tf(s0 + (s - s0) * p, ox0 + (ox - ox0) * p, oy0 + (oy - oy0) * p); });
        P.box = { x: bx, y: by, w: bw, h: bh }; P.s = s; P.ox = ox; P.oy = oy;
        const cap2 = F.cur.get(id) && F.cur.get(id).cap; let ce = P.el.querySelector('.cap');   // 同一塊面板換了標題：標題跟著換
        if ((cap2 || '') !== (ce ? ce.textContent : '')) { if (!cap2) { if (ce) ce.remove(); } else { if (!ce) { ce = document.createElement('div'); ce.className = 'cap'; P.el.appendChild(ce); } const c3 = ce; c3.style.opacity = 0; c3.textContent = cap2; tween(.4, p => c3.style.opacity = p, .2); } } }
      P.el.classList.toggle('zoom', !!L.zoom);
      if (F.rendered[id]) swapContent(P, F.rendered[id].node.cloneNode(true), s, order);
      else P.inner.style.transform = tf(s, ox, oy);
    });
    // 焦點：其他面板變淡、被點名的元素加框
    const fids = new Set(F.focus.map(x => String(x).split(':')[0]));
    for (const [id, P] of SB.panels) { const target = 1; const o0 = +(P.el.dataset.op || 1); P.el.dataset.op = target; tween(.5, p => P.el.style.filter = `opacity(${o0 + (target - o0) * p})`, .2); }
    SB.tweens.push({ t0: SB.time + 1.0, dur: .01, fn: p => { if (p >= 1) drawFocus(F); } });
  }
  const tf = (s, ox, oy) => `translate(${PAD - ox * s}px,${PAD - oy * s}px) scale(${s})`;
  function keyed(root) { const m = new Map(); root.querySelectorAll('[data-k]').forEach(e => { let k = e.dataset.k || e.getAttribute('data-k'); if (!m.has(k)) m.set(k, e); });
    root.querySelectorAll('text').forEach(t => { if (t.closest('[data-k]')) return; const k = 'tx:' + t.textContent.trim(); if (t.textContent.trim() && !m.has(k)) m.set(k, t); }); return m; }
  function swapContent(P, node, s, order) {
    const old = P.node; const oldMap = old ? keyed(old) : new Map(); const oldPos = new Map();
    for (const [k, e] of oldMap) { const r = e.getBoundingClientRect(); oldPos.set(k, r); }
    const oldSig = new Map([...oldMap].map(([k, e]) => [k, e.outerHTML]));
    const inner = P.inner; const ghost = old; if (ghost) { ghost.style.position = 'absolute'; ghost.style.left = 0; ghost.style.top = 0; }
    inner.appendChild(node); P.node = node; inner.style.transform = tf(s, P.ox || 0, P.oy || 0);
    if (ghost) { const g = ghost; tween(.3, p => g.style.opacity = 1 - p); SB.tweens.push({ t0: SB.time + .32, dur: .01, fn: p => { if (p >= 1) g.remove(); } }); }
    const newMap = keyed(node); let k2 = 0;
    const allDraw = [];
    for (const [k, e] of newMap) {
      if (oldPos.has(k)) { const r0 = oldPos.get(k), r1 = e.getBoundingClientRect(); const dx = r0.left - r1.left, dy = r0.top - r1.top;
        if (Math.abs(dx) + Math.abs(dy) > 1) {
          if (e instanceof SVGElement) {   // SVG 元素：把位移疊在原本的 transform 屬性前面（不能用 CSS transform，會蓋掉原本的位置）
            const pm = e.parentNode.getScreenCTM(); const kk = pm ? Math.hypot(pm.a, pm.b) : s; const base = e.getAttribute('transform') || '';
            tween(.8, p => e.setAttribute('transform', `translate(${dx / kk * (1 - p)},${dy / kk * (1 - p)}) ${base}`));
          } else { const kk = s; tween(.8, p => e.style.transform = `translate(${dx / kk * (1 - p)}px,${dy / kk * (1 - p)}px)`); } }
        const pth = e.tagName === 'path' ? e : e.querySelector && e.querySelector('path[data-pts]'); const op = old && oldMap.get(k); const opth = op && (op.tagName === 'path' ? op : op.querySelector && op.querySelector('path[data-pts]'));
        if (pth && opth && pth.dataset.pts && opth.dataset.pts && pth.dataset.pts !== opth.dataset.pts) morphPath(pth, JSON.parse(opth.dataset.pts), JSON.parse(pth.dataset.pts));
        else if (oldSig.get(k) !== e.outerHTML && !(Math.abs(dx) + Math.abs(dy) > 1)) { const ot = opT(e); e.style.opacity = 0; tween(.6, p => e.style.opacity = p * ot, .15); }
      } else allDraw.push(e);
    }
    // 沒對到的：依文件順序一筆一筆畫出來
    const loose = [...node.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect,text,.texl,td,th,div[data-k]')].filter(e => !e.closest('defs,marker') && ![...newMap.values()].some(m => oldPos.has(m.dataset ? m.dataset.k : '') && m.contains(e)));
    const nItems = loose.length; const span = Math.min(2.2, .5 + nItems * .03);
    loose.forEach((e, i) => { const d = order * .3 + span * i / Math.max(1, nItems); drawOn(e, d); });
  }
  const opT = e => { const a = e.getAttribute && e.getAttribute('opacity'); const v = a == null ? 1 : parseFloat(a); return isNaN(v) ? 1 : v; };
  const fopT = e => { const a = e.getAttribute && e.getAttribute('fill-opacity'); const v = a == null ? 1 : parseFloat(a); return isNaN(v) ? 1 : v; };
  function drawOn(e, delay) {
    const tag = e.tagName.toLowerCase();
    if (['path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect'].includes(tag) && e.getTotalLength) { let L = 0; try { L = e.getTotalLength(); } catch (_) { }
      const fill = e.getAttribute('fill'); const hasFill = fill && fill !== 'none';
      if (L > 0 && L < 6000) { e.style.strokeDasharray = L; e.style.strokeDashoffset = L; if (hasFill) e.style.fillOpacity = 0;
        tween(.6, p => { e.style.strokeDashoffset = L * (1 - p); if (p >= 1) { e.style.strokeDasharray = ''; } }, delay);
        if (hasFill) { const ft = fopT(e); tween(.4, p => e.style.fillOpacity = p * ft, delay + .4); } return; } }
    const ot = opT(e); e.style.opacity = 0; tween(.45, p => e.style.opacity = p * ot, delay);
  }
  function morphPath(pth, a, b) { const n = Math.min(a.length, b.length); if (n < 2) return; tween(.9, p => { const pts = []; for (let i = 0; i < n; i++) pts.push([a[i][0] + (b[i][0] - a[i][0]) * p, a[i][1] + (b[i][1] - a[i][1]) * p]); pth.setAttribute('d', 'M' + pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L')); if (p >= 1) pth.setAttribute('d', 'M' + b.map(q => q.join(',')).join(' L')); }); }
  function drawFocus(F) {
    hl.innerHTML = ''; const sr = stage.getBoundingClientRect();
    F.focus.forEach(fx => { const i0 = String(fx).indexOf(':'); const id = i0 < 0 ? fx : fx.slice(0, i0); const P = SB.panels.get(id); if (!P && i0 >= 0) SB.issues.push({ kind: 'focus-panel-not-on-screen', frame: SB.fi, msg: fx + '（面板 ' + id + ' 這格不在畫面上）' }); if (!P || i0 < 0) return;
      const norm = t => String(t).replace(/\*\*|[\s（）()]/g, ''); const txt = norm(fx.slice(i0 + 1));
      const all = [...P.node.querySelectorAll('text, .texl, td, th, div[data-k], g.node, .katex .mord, tspan')];
      let cands = all.filter(e => norm(e.textContent).includes(txt));
      if (!cands.length) for (let L = txt.length - 1; L >= 2 && !cands.length; L--) cands = all.filter(e => norm(e.textContent).includes(txt.slice(0, L)));
      cands.sort((a, b) => a.textContent.length - b.textContent.length); const e = cands[0]; if (!e) { SB.issues.push({ kind: 'focus-miss', frame: SB.fi, msg: fx }); return; }
      // 框整個單位：多行節點（同一組裡好幾行字）就框全部行
      let rs = [e.getBoundingClientRect()]; const grp = e.closest && e.closest('g[data-k]'); let boxy = false;
      const cell = e.closest && e.closest('td,th'); if (cell) { rs = [cell.getBoundingClientRect()]; boxy = true; }
      else if (grp && grp !== P.node) { const pr = P.node.getBoundingClientRect(), gr = grp.getBoundingClientRect(); const shape = [...grp.querySelectorAll('rect,circle,ellipse,path,polygon')].find(q => { const r = q.getBoundingClientRect(), t = e.getBoundingClientRect(); return r.left <= t.left + 1 && r.right >= t.right - 1 && r.top <= t.top + 1 && r.bottom >= t.bottom - 1; });
        if (shape && gr.width * gr.height < .4 * pr.width * pr.height) { rs = [shape.getBoundingClientRect()]; boxy = true; }   // 字在框裡：框整個框
        else if (grp.querySelectorAll('text').length > 1 && grp.querySelectorAll('text').length <= 6) rs = [...grp.querySelectorAll('text')].map(t => t.getBoundingClientRect()); }
      const U = { l: Math.min(...rs.map(q => q.left)), t: Math.min(...rs.map(q => q.top)), r: Math.max(...rs.map(q => q.right)), b: Math.max(...rs.map(q => q.bottom)) };
      const mine = new Set(grp && rs.length > 1 ? grp.querySelectorAll('text') : [e]);
      const others = [...stage.querySelectorAll('.panel:not([data-dead]) text, .panel:not([data-dead]) .texl, .panel:not([data-dead]) td, .panel:not([data-dead]) th, .panel:not([data-dead]) div[data-k]')].filter(o => !mine.has(o) && !o.contains(e) && !e.contains(o) && o.textContent.trim()).map(o => o.getBoundingClientRect()).filter(q => q.width > 1);
      const hits = (x, y, w, h) => others.some(q => { const ix = Math.min(x + w, q.right - sr.left) - Math.max(x, q.left - sr.left), iy = Math.min(y + h, q.bottom - sr.top) - Math.max(y, q.top - sr.top); return ix > 1 && iy > 1 && !(q.left - sr.left >= x && q.right - sr.left <= x + w && q.top - sr.top >= y && q.bottom - sr.top <= y + h); });
      let done = false; const freeTxt = !boxy && e.tagName && e.tagName.toLowerCase() === 'text' && !(grp && grp !== P.node && grp.querySelector('rect,ellipse,polygon'));   // 圖上散落的字：框線會壓到旁邊的線，改用螢光筆
      if (!freeTxt) for (const [px, py] of (boxy ? [[3, 3], [-1, -1]] : [[6, 5], [3, 2]])) { const x = U.l - sr.left - px, y = U.t - sr.top - py, w = U.r - U.l + 2 * px, h = U.b - U.t + 2 * py;
        if (!hits(x, y, w, h)) { const rc = el('rect', { x, y, width: w, height: h, rx: 8, fill: 'none', stroke: ACC, 'stroke-width': 3 }, hl); drawOn(rc, 0); done = true; break; } }
      if (!done) { const mk = el('rect', { x: U.l - sr.left - 2, y: U.t - sr.top, width: U.r - U.l + 4, height: U.b - U.t, rx: 4, fill: ACC, 'fill-opacity': .2 }, hl); e.style && null; mk.style.opacity = 0; tween(.4, p => mk.style.opacity = p); } });   // 擠到框不下：改成螢光筆底色，不壓任何東西
  }

  /* ---------- 上屏前檢查：直接從畫出來的畫面量 ---------- */
  SB.check = function () {
    const sr = stage.getBoundingClientRect(); const out = { overlap: [], small: [], outside: [] };
    const texts = [...stage.querySelectorAll('.panel:not([data-dead]) text, .panel:not([data-dead]) .texl, .panel:not([data-dead]) td, .panel:not([data-dead]) th, #sub')].filter(t => t.textContent.trim() && !t.closest('[style*="opacity: 0"]'));
    const boxes = texts.map(t => ({ t, r: t.getBoundingClientRect() })).filter(b => b.r.width > 1);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i].r, b = boxes[j].r; if (boxes[i].t.contains(boxes[j].t) || boxes[j].t.contains(boxes[i].t)) continue;
      const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)), iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      if (ix * iy > .2 * Math.min(a.width * a.height, b.width * b.height)) out.overlap.push([boxes[i].t.textContent.trim().slice(0, 12), boxes[j].t.textContent.trim().slice(0, 12)]); }
    boxes.forEach(({ t, r }) => { const fs = parseFloat(getComputedStyle(t).fontSize) * (r.height / Math.max(1, t.offsetHeight || r.height)); const px = t.getBBox ? r.height * .8 : fs;
      if (px < 11 && t.id !== 'sub') out.small.push(t.textContent.trim().slice(0, 12));
      if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) out.outside.push(t.textContent.trim().slice(0, 12)); });
    return out;
  };
  /* ---------- 這一格畫面上「真的有什麼」：給內容檢查用（文字清單＋顏色），以及旁白顏色詞自動對色 ---------- */
  const HUE = [['紅', 0], ['橘', 28], ['黃', 55], ['綠', 125], ['青', 185], ['藍', 220], ['紫', 280], ['紅', 360]];
  function colorName(c) { const m = String(c || '').match(/\d+(\.\d+)?/g); if (!m || m.length < 3) return null; let [r, g, b] = m.slice(0, 3).map(Number); if (m.length > 3 && +m[3] === 0) return null;
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; const sat = d / (1 - Math.abs(2 * l - 1) || 1);
    if (l > .93) return null; if (sat < .18 || d < .08) return l < .25 ? '黑' : '灰';
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; if (l > .8 && sat < .5) return null;   // 很淡的底色不算
    let best = null, bd = 1e9; HUE.forEach(([n, hh]) => { const dd = Math.abs(h - hh); if (dd < bd) { bd = dd; best = n; } }); if (best === '橘' && l < .35) best = '紅'; return best; }
  SB.describe = function () {
    const out = { frame: SB.fi, say: SB.frames[SB.fi] ? SB.frames[SB.fi].say : '', panels: [], colors: {} };
    for (const [id, P] of SB.panels) { if (P.dead) continue; const texts = [], marks = {};
      const vis0 = e => { for (let q = e; q && q !== P.el; q = q.parentElement) { const cs = getComputedStyle(q); if (parseFloat(cs.opacity) < .05 || cs.display === 'none' || cs.visibility === 'hidden') return false; const fo = q.getAttribute && q.getAttribute('fill-opacity'); if (q === e && fo != null && parseFloat(fo) < .05 && q.tagName === 'text') return false; } return true; };
      P.node.querySelectorAll('text, .texl, td, th, div[data-k]').forEach(t => { if (t.parentElement && t.parentElement.closest('.texl')) return; if (!vis0(t)) return; const tx = t.classList && t.classList.contains('texl') ? '式子 ' + (t.dataset.k || '').slice(2) : t.textContent.trim(); if (!tx) return; const cn = colorName(getComputedStyle(t)[t instanceof SVGElement ? 'fill' : 'color']); texts.push(cn && cn !== '黑' && cn !== '灰' ? `${tx}（${cn}字）` : tx); });
      P.node.querySelectorAll('path,line,polyline,polygon,rect,circle,ellipse').forEach(e => { if (e.closest('defs,marker,clipPath') || !vis0(e)) return; const cs = getComputedStyle(e); const st = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 1.5 ? colorName(cs.stroke) : null; const fl = cs.fill !== 'none' ? colorName(cs.fill) : null;
        if (st) { marks[st + '線'] = (marks[st + '線'] || 0) + 1; out.colors[st] = 1; } if (fl) { marks[fl + '色塊'] = (marks[fl + '色塊'] || 0) + 1; out.colors[fl] = 1; } });
      P.node.querySelectorAll('td, th, b, .texl *').forEach(e => { const c1 = colorName(getComputedStyle(e).color); if (c1) out.colors[c1] = 1; const c2 = colorName(getComputedStyle(e).backgroundColor); if (c2) out.colors[c2] = 1; });
      texts.forEach(t => { const m = t.match(/（(.)字）$/); if (m) out.colors[m[1]] = 1; });
      const cap = P.el.querySelector('.cap'); out.panels.push({ id, cap: cap ? cap.textContent : '', kind: (SB.frames[SB.fi].cur.get(id) || {}).kind, texts: [...new Set(texts)].slice(0, 60), marks }); }
    // 旁白說了某個顏色（藍線、紅色箭頭…），畫面上卻沒有這個顏色
    const say = out.say; out.colorIssues = []; const words = { '紅': /紅(色|線|的|點|框|箭)/, '橘': /[橘橙](色|線|的|點)/, '黃': /黃(色|線|的|點)/, '綠': /綠(色|線|的|點)/, '藍': /藍(色|線|的|點)/, '紫': /紫(色|線|的|點)/, '灰': /灰(色|線|的|點)/ };
    // 「藍線是複利」這種說法：找那個名字的標籤，顏色要對
    const allT = out.panels.flatMap(p => p.texts);
    for (const m of say.matchAll(/([紅橘橙黃綠青藍紫])色?的?(線|曲線|點|箭頭)(是|代表|表示|就是)「?([^，。；、「」]{2,10})/g)) { const want = m[1] === '橙' ? '橘' : m[1]; const key = m[4].slice(0, 2);
      const hits = allT.filter(t => t.includes(key) && /（(.)字）$/.test(t)); if (hits.length && !hits.some(t => t.endsWith(`（${want}字）`))) out.colorIssues.push(`旁白說${m[1]}${m[2]}是「${m[4]}」，但畫面上「${hits[0]}」不是${want}色`); }
    for (const [n, re] of Object.entries(words)) if (re.test(say) && !out.colors[n] && !(n === '橘' && out.colors['紅']) && !(n === '紅' && out.colors['橘'])) out.colorIssues.push(`旁白提到「${n}」色，但畫面上沒有${n}色的東西`);
    return out;
  };
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', sequence: { actorMargin: 90, messageMargin: 32, wrap: true, width: 190, messageFontSize: 20, actorFontSize: 20, noteFontSize: 19, mirrorActors: false, boxMargin: 8 }, themeCSS: '.messageText,.labelText,.loopText,.edgeLabel{paint-order:stroke;stroke:#fff;stroke-width:6px;stroke-linejoin:round}', flowchart: { htmlLabels: false, curve: 'basis' }, themeVariables: { fontSize: '19px', fontFamily: 'Noto Sans CJK TC, sans-serif' }, securityLevel: 'strict' });
  SB._render = renderPanel; window.__sbReady = true;
})();
