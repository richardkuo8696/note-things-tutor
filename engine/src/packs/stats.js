/* Kinema — 統計與圖表元件包：長條圖、圓餅圖、折線圖、直方圖、常態分配、散布圖＋迴歸、盒狀圖、骰子分配（統計量全部由程式算） */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('stats', { name: '統計與圖表', neg: ['資料結構'], keys: ['統計', '圖表', '長條圖', '圓餅圖', '折線圖', '直方圖', '次數分配', '平均', '平均數', '中位數', '眾數', '四分位', '標準差', '變異數', '常態分配', '鐘形', 'z 分數', '信賴區間', '散布圖', '迴歸', '相關係數', '盒狀圖', '盒鬚圖', '骰子', '期望值', '百分比', '比例', '資料', '數據', '趨勢', '調查', 'statistics', 'chart', 'bar chart', 'pie chart', 'histogram', 'mean', 'median', 'standard deviation', 'normal distribution', 'regression', 'correlation', 'scatter', 'boxplot', 'data'],
    tip: '資料比較用 barchart、占比用 piechart、隨時間變化用 linechart；統計量（平均、中位數、標準差、迴歸線、機率）都由程式算，只要給原始數字。' });

  const mean = v => v.reduce((a, b) => a + b, 0) / v.length, sd = v => { const m = mean(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length); };
  const quant = (v, q) => { const s = v.slice().sort((a, b) => a - b), p = (s.length - 1) * q, i = Math.floor(p); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i); };
  Object.assign(pk, { mean, sd, quant });
  /* 資料：{名稱: 值} 或 [['名稱', 值]] 或 [值] */
  const pairs = d => Array.isArray(d) ? d.map((x, i) => Array.isArray(x) ? [String(x[0]), num(x[1], 0)] : (x && typeof x === 'object') ? [String(x.label || x.name || i + 1), num(x.value, 0)] : [String(i + 1), num(x, 0)]) : Object.keys(d || {}).map(k => [k, num(d[k], 0)]);

  /* ---------- barchart ---------- */
  D_('barchart', {
    subject: 'stats', doc: '長條圖：一組或多組資料（分組並排），數值標在柱子上，座標刻度自動',
    props: { data: "{蘋果:30, 香蕉:18} 或 [['一月',12],['二月',18]]", series: "多組時：{'2023':{北:3,南:5}, '2024':{北:4,南:6}}（取代 data）", unit: "單位（選用）'人'", horizontal: 'true＝橫的' },
    keys: '類別名稱',
    build(n, D, s) {
      const S = D.S; let ser; if (s.series) ser = Object.keys(s.series).slice(0, 4).map(k => [k, pairs(s.series[k])]); else ser = [['', pairs(s.data || { A: 3, B: 5, C: 2 })]];
      const cats = ser[0][1].map(p => p[0]).slice(0, 12), vals = ser.flatMap(x => x[1].map(p => p[1])), [lo, hi] = pk.range(vals.concat([0]), 0.12, true);
      const hz = !!s.horizontal, gw = S * Math.min(3, 18 / cats.length), bw = gw * 0.72 / ser.length, W = cats.length * gw;
      if (!hz) { const A = pk.axes(D, { x: [0, cats.length], y: [lo, hi], w: W, h: S * 9, nx: 0, yl: s.unit || '' });
        cats.forEach((c, i) => { D.text(c, (i + 0.5) * gw, S * 0.35, { size: Math.min(0.75, gw / S * 0.36), ay: 0, maxW: gw * 1.05 }); });
        D.stage(); ser.forEach(([nm, ps], j) => ps.slice(0, 12).forEach(([c, v], i) => { const x = i * gw + gw * 0.14 + j * bw, y = A.Y(v); D.key(c); D.rect(x, Math.min(y, A.Y(0)), bw * 0.92, Math.abs(A.Y(0) - y), 3, { c: pk.col(j), f: pk.col(j), fa: 0.45, lw: 1.4 }); D.text(fmt(v, 2), x + bw * 0.46, Math.min(y, A.Y(0)) - S * 0.15, { size: Math.min(0.66, bw / S * 0.5), ay: 1, c: 'ink' }); D.key(null); }));
      } else { const H = cats.length * gw; const A = { X: v => (v - lo) / (hi - lo) * S * 14 };
        D.line(0, 0, 0, H, { c: 'ink', lw: 1.6 }); cats.forEach((c, i) => D.text(c, -S * 0.3, (i + 0.5) * gw, { size: Math.min(0.75, gw / S * 0.4), ax: 1 }));
        D.stage(); ser.forEach(([nm, ps], j) => ps.slice(0, 12).forEach(([c, v], i) => { const y = i * gw + gw * 0.14 + j * bw; D.key(c); D.rect(0, y, A.X(v) - A.X(0), bw * 0.92, 3, { c: pk.col(j), f: pk.col(j), fa: 0.45, lw: 1.4 }); D.text(fmt(v, 2) + (s.unit ? ' ' + s.unit : ''), A.X(v) + S * 0.2, y + bw * 0.46, { size: Math.min(0.66, bw / S * 0.55), ax: 0 }); D.key(null); })); }
      if (ser.length > 1) { D.stage(); const bb = D.bounds(); let x = bb[0]; ser.forEach(([nm], j) => { D.rect(x, bb[3] + S * 0.5, S * 0.7, S * 0.7, 2, { c: pk.col(j), f: pk.col(j), fa: 0.45, lw: 1 }); const b = D.text(nm, x + S * 0.9, bb[3] + S * 0.85, { size: 0.75, ax: 0 }); x = b[2] + S * 0.8; }); }
    }
  });

  /* ---------- piechart ---------- */
  D_('piechart', {
    subject: 'stats', doc: '圓餅圖：各部分的百分比由程式算好，標籤用引線排在兩側不重疊；donut:true 變甜甜圈',
    props: { data: "{住宿:40, 飲食:25, 交通:15, 其他:20}", donut: 'true＝中空', center: '中間的字（donut 時）' },
    keys: '類別名稱',
    build(n, D, s) {
      const S = D.S, P = pairs(s.data || { A: 1, B: 2, C: 3 }).slice(0, 10), tot = P.reduce((a, p) => a + Math.max(0, p[1]), 0) || 1, R = S * 5, r0 = s.donut ? R * 0.55 : 0; let a = -Math.PI / 2; const L = [];
      P.forEach(([nm, v], i) => { const da = Math.max(0, v) / tot * 6.2832, c = pk.col(i), pts = []; for (let k = 0; k <= 24; k++) { const t = a + da * k / 24; pts.push([R * Math.cos(t), R * Math.sin(t)]); } for (let k = 24; k >= 0; k--) { const t = a + da * k / 24; pts.push([r0 * Math.cos(t), r0 * Math.sin(t)]); }
        D.key(nm); D.poly(pts, true, { c: 'bg', lw: 2, f: c, fa: 0.6 }); D.key(null); const m = a + da / 2, pct = fmt(v / tot * 100, 1) + '%';
        if (da > 0.45) D.text(pct, (R + r0) / 2 * Math.cos(m) * (r0 ? 1 : 1.25), (R + r0) / 2 * Math.sin(m) * (r0 ? 1 : 1.25), { size: 0.72, weight: 700, solo: true });
        L.push({ text: nm + (da > 0.45 ? '' : ' ' + pct), x: R * Math.cos(m), y: R * Math.sin(m), c, side: Math.cos(m) < 0 ? 'L' : 'R', key: nm }); a += da; });
      if (s.donut && s.center) D.text(String(s.center), 0, 0, { size: 1, weight: 700, maxW: r0 * 1.7 });
      D.stage(); pk.leaderLabels(D, L, -R - S * 0.4, R + S * 0.4, { size: 0.82 });
    }
  });

  /* ---------- linechart ---------- */
  D_('linechart', {
    subject: 'stats', doc: '折線圖：一條或多條隨時間變化的資料，最高點、最低點自動標出，線尾標名稱',
    props: { x: "橫軸標籤 ['2019','2020','2021']", series: "{'台北':[1,3,2], '高雄':[2,2,4]}（或 data:[1,3,2] 只有一條）", unit: '單位', marks: 'true＝標最高最低' },
    keys: '線的名稱',
    build(n, D, s) {
      const S = D.S, ser = s.series ? Object.keys(s.series).slice(0, 5).map(k => [k, arr(s.series[k]).map(v => num(v, 0))]) : [['', arr(s.data || [3, 5, 4, 7, 6]).map(v => num(v, 0))]];
      const N = Math.max(...ser.map(x => x[1].length)), xs = arr(s.x).length ? arr(s.x).map(String) : Array.from({ length: N }, (_, i) => String(i + 1)), vals = ser.flatMap(x => x[1]);
      const [lo, hi] = pk.range(vals, 0.15), every = Math.ceil(N / 10);
      const A = pk.axes(D, { x: [0, Math.max(1, N - 1)], y: [lo, hi], w: S * 16, h: S * 9, xt: xs.map((t, i) => [i, i % every ? '' : t]), yl: s.unit || '', grid: true });
      D.stage(); const ends = [];
      ser.forEach(([nm, v], j) => { const c = pk.col(j); D.key(nm || 'line'); D.poly(v.map((y, i) => [A.X(i), A.Y(y)]), false, { c, lw: 2.6 }); v.forEach((y, i) => D.dot(A.X(i), A.Y(y), S * 0.13, c)); D.key(null); if (nm) ends.push({ text: nm, x: A.X(v.length - 1), y: A.Y(v[v.length - 1]), c, side: 'R' }); });
      D.stage(); if (s.marks !== false && ser.length === 1) { const v = ser[0][1], iM = v.indexOf(Math.max(...v)), im = v.indexOf(Math.min(...v)); D.label('最高 ' + fmt(v[iM], 2), A.X(iM), A.Y(v[iM]), { size: 0.72, c: 'red', dirs: [[0, -1], [1, -1], [-1, -1]] }); D.label('最低 ' + fmt(v[im], 2), A.X(im), A.Y(v[im]), { size: 0.72, c: 'blue', dirs: [[0, 1], [1, 1], [-1, 1]] }); }
      if (ends.length) pk.leaderLabels(D, ends, -1e4, A.w + S * 0.2, { size: 0.8 });
    }
  });

  /* ---------- histogram ---------- */
  D_('histogram', {
    subject: 'stats', doc: '直方圖：給原始資料（程式自動分組）或分好的次數；平均數、中位數、標準差由程式算並畫出位置',
    props: { data: '原始資料 [62,75,81,…]', bins: '組數（選用）或組界 [50,60,70,80,90,100]', counts: '已分好的次數 [2,5,9,4]（搭配 bins 組界）', stats: 'false＝不標平均與中位數', unit: "單位 '分'" },
    keys: "'mean'、'median'",
    build(n, D, s) {
      const S = D.S, data = arr(s.data).map(v => num(v, NaN)).filter(isFinite); let edges, counts;
      if (arr(s.counts).length && Array.isArray(s.bins)) { edges = s.bins.map(v => num(v, 0)); counts = arr(s.counts).map(v => num(v, 0)); }
      else { const v = data.length ? data : [1, 2, 2, 3, 3, 3, 4, 4, 5]; const k = Array.isArray(s.bins) ? null : Math.max(3, Math.min(12, num(s.bins, Math.ceil(Math.log2(v.length) + 1)))); if (Array.isArray(s.bins)) edges = s.bins.map(x => num(x, 0)); else { const t = pk.ticks(Math.min(...v), Math.max(...v), k); const st = t[1] - t[0]; edges = [t[0] > Math.min(...v) ? t[0] - st : t[0]]; while (edges[edges.length - 1] <= Math.max(...v)) edges.push(+(edges[edges.length - 1] + st).toFixed(10)); }
        counts = edges.slice(0, -1).map((e, i) => v.filter(x => x >= e && (i === edges.length - 2 ? x <= edges[i + 1] : x < edges[i + 1])).length); }
      const A = pk.axes(D, { x: [edges[0], edges[edges.length - 1]], y: [0, Math.max(...counts) * 1.15 || 1], w: S * 16, h: S * 8.5, xt: edges.map(e => [e, fmt(e, 2)]), yl: '次數', xl: s.unit || '' });
      D.stage(); counts.forEach((c, i) => { D.rect(A.X(edges[i]), A.Y(c), A.X(edges[i + 1]) - A.X(edges[i]), A.Y(0) - A.Y(c), 0, { c: 'blue', f: 'blue', fa: 0.35, lw: 1.4 }); if (c) D.text(String(c), (A.X(edges[i]) + A.X(edges[i + 1])) / 2, A.Y(c) - S * 0.15, { size: 0.68, ay: 1, bg: true }); });
      if (s.stats !== false && data.length) { D.stage(); const m = mean(data), md = quant(data, 0.5), sg = sd(data);
        D.key('mean'); D.line(A.X(m), 0, A.X(m), -A.h - S * 0.3, { c: 'red', lw: 2, dash: [6, 4] }); D.key(null); D.key('median'); D.line(A.X(md), 0, A.X(md), -A.h - S * 0.3, { c: 'green', lw: 2, dash: [2, 4] }); D.key(null);
        D.foot('平均 ' + fmt(m, 2) + '（紅）　中位數 ' + fmt(md, 2) + '（綠）　標準差 ' + fmt(sg, 2) + '　n = ' + data.length, { size: 0.78, c: 'ink', gap: 0.7 }); }
    }
  });

  /* ---------- normal ---------- */
  D_('normal', {
    subject: 'stats', doc: '常態分配：平均 μ、標準差 σ，塗出某個範圍並由程式算出機率（面積）；可標 68-95-99.7 規則',
    props: { mean: 'μ（預設 0）', sd: 'σ（預設 1）', from: '塗色範圍起點（可省略＝負無限）', to: '終點（可省略＝正無限）', rule: 'true＝標 68-95-99.7', compare: "再畫一條 {mean, sd}（選用）" },
    keys: "'area'、'curve'",
    build(n, D, s) {
      const S = D.S, mu = num(s.mean, 0), sg = Math.max(1e-6, num(s.sd, 1)), f = x => Math.exp(-0.5 * ((x - mu) / sg) ** 2) / (sg * Math.sqrt(2 * Math.PI));
      const cmpPk = s.compare ? 1 / (Math.max(1e-6, num(s.compare.sd, sg)) * Math.sqrt(2 * Math.PI)) : 0; const A = pk.axes(D, { x: [mu - 4 * sg, mu + 4 * sg], y: [0, Math.max(f(mu), cmpPk) * 1.18], w: S * 17, h: S * 8, noY: true, xt: [-3, -2, -1, 0, 1, 2, 3].map(k => [mu + k * sg, k ? (Math.abs(mu) < 1e-9 && sg === 1 ? String(k) : fmt(mu + k * sg, 2)) : (Math.abs(mu) < 1e-9 && sg === 1 ? '0' : 'μ=' + fmt(mu, 2))]) });
      if (s.compare) { const m2 = num(s.compare.mean, mu), s2 = Math.max(1e-6, num(s.compare.sd, sg)); pk.plot(D, A, x => Math.exp(-0.5 * ((x - m2) / s2) ** 2) / (s2 * Math.sqrt(2 * Math.PI)), { c: 'gold', lw: 2, dash: [6, 4] }); }
      D.stage(); const hasR = s.from != null || s.to != null;
      if (hasR) { const a = s.from == null ? mu - 4 * sg : num(s.from, mu), b = s.to == null ? mu + 4 * sg : num(s.to, mu), P = pk.Phi((b - mu) / sg) - pk.Phi((a - mu) / sg); D.key('area'); pk.area(D, A, f, a, b, { f: 'blue', fa: 0.35 }); D.key(null);
        D.stage(); [a, b].forEach(v => { if (v > mu - 3.9 * sg && v < mu + 3.9 * sg) D.line(A.X(v), 0, A.X(v), A.Y(f(v)), { c: 'blue', lw: 1.6 }); });
        { const xm = (Math.max(a, mu - 3 * sg) + Math.min(b, mu + 3 * sg)) / 2, hgt = A.Y(0) - A.Y(f(xm)), str = 'P = ' + fmt(P * 100, 2) + '%'; if (hgt > S * 3) D.text(str, A.X(xm), A.Y(f(xm) * 0.4), { size: 0.85, weight: 700, c: 'ink', bg: true }); else D.label(str, A.X(xm), A.Y(f(xm)), { size: 0.85, weight: 700, c: 'ink', dirs: [[0, -1], [1, -1], [-1, -1]], r: S * 0.8 }); }
        const za = s.from == null ? '−∞' : fmt((a - mu) / sg, 2), zb = s.to == null ? '∞' : fmt((b - mu) / sg, 2); D.foot('z 從 ' + za + ' 到 ' + zb + '，面積 = ' + fmt(P, 4), { size: 0.78, c: 'grey', gap: 0.9 }); }
      D.key('curve'); pk.plot(D, A, f, { c: 'blue', lw: 3 }); D.key(null);
      if (s.rule) { D.stage(); [[1, '68%'], [2, '95%'], [3, '99.7%']].forEach(([k, t], i) => { const y = -A.h - S * (0.4 + i * 1.0); D.line(A.X(mu - k * sg), y, A.X(mu + k * sg), y, { c: pk.col(i + 2), lw: 1.6 }); [mu - k * sg, mu + k * sg].forEach(x => D.line(A.X(x), y - S * 0.2, A.X(x), y + S * 0.2, { c: pk.col(i + 2), lw: 1.6 })); D.text(t, A.X(mu), y - S * 0.1, { size: 0.7, ay: 1, c: pk.col(i + 2), bg: true }); }); }
    }
  });

  /* ---------- scatter ---------- */
  D_('scatter', {
    subject: 'stats', doc: '散布圖：點、最小平方迴歸線、相關係數 r 與方程式由程式算出；residuals:true 畫殘差',
    props: { points: '[[1,2],[2,3.1],[3,4.5],…]', fit: "'linear' 迴歸線（預設）｜false", xl: '橫軸名稱', yl: '縱軸名稱', residuals: 'true＝畫殘差' },
    keys: "'fit'、'points'",
    build(n, D, s) {
      const S = D.S, P = arr(s.points).map(p => [num(p[0], 0), num(p[1], 0)]).slice(0, 80); if (P.length < 2) P.push([1, 1], [2, 2], [3, 2.5], [4, 4]);
      const xs = P.map(p => p[0]), ys = P.map(p => p[1]), mx = mean(xs), my = mean(ys), sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), sxy = P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), syy = ys.reduce((a, y) => a + (y - my) ** 2, 0), b = sxy / (sxx || 1), a0 = my - b * mx, r = sxy / Math.sqrt((sxx * syy) || 1);
      const A = pk.axes(D, { x: pk.range(xs, 0.1), y: pk.range(ys, 0.15), w: S * 15, h: S * 9.5, xl: s.xl || 'x', yl: s.yl || 'y', grid: true });
      D.stage(); D.key('points'); P.forEach(p => D.dot(A.X(p[0]), A.Y(p[1]), S * 0.17, 'blue')); D.key(null);
      if (s.fit !== false) { D.stage(); if (s.residuals) P.forEach(p => D.line(A.X(p[0]), A.Y(p[1]), A.X(p[0]), A.Y(a0 + b * p[0]), { c: 'red', lw: 1.2, dash: [3, 3] })); D.key('fit'); pk.plot(D, A, x => a0 + b * x, { c: 'red', lw: 2.4 }, null, null, 2); D.key(null);
        D.foot('ŷ = ' + fmt(a0, 3) + (b >= 0 ? ' + ' : ' − ') + fmt(Math.abs(b), 3) + 'x　　r = ' + fmt(r, 3) + '（' + (Math.abs(r) > 0.7 ? '強' : Math.abs(r) > 0.3 ? '中度' : '弱') + (r >= 0 ? '正' : '負') + '相關）', { size: 0.85, c: 'red', gap: 0.9 }); }
    }
  });

  /* ---------- boxplot ---------- */
  D_('boxplot', {
    subject: 'stats', doc: '盒狀圖：最小、Q1、中位數、Q3、最大與離群值由程式從原始資料算出；可放多組比較',
    props: { data: '[12,15,18,…] 或 {甲班:[…], 乙班:[…]}', unit: '單位' },
    keys: '組名',
    build(n, D, s) {
      const S = D.S, G = Array.isArray(s.data) ? [['', s.data]] : Object.keys(s.data || { A: [1, 2, 3, 4, 5, 6, 9] }).slice(0, 5).map(k => [k, s.data[k]]);
      const groups = G.map(([k, v]) => [k, arr(v).map(x => num(x, NaN)).filter(isFinite)]), all = groups.flatMap(g => g[1]); if (!all.length) return;
      const A = pk.axes(D, { x: pk.range(all, 0.08), y: [0, groups.length], w: S * 16, h: groups.length * S * 2.6, noY: true, xl: s.unit || '' });
      groups.forEach(([k, v], i) => { const y = A.Y(i + 0.5), q1 = quant(v, 0.25), q2 = quant(v, 0.5), q3 = quant(v, 0.75), iqr = q3 - q1, lo = Math.min(...v.filter(x => x >= q1 - 1.5 * iqr)), hi = Math.max(...v.filter(x => x <= q3 + 1.5 * iqr)), c = pk.col(i), h = S * 0.8;
        D.stage(); D.key(k || 'box'); D.line(A.X(lo), y, A.X(q1), y, { c, lw: 1.6 }); D.line(A.X(q3), y, A.X(hi), y, { c, lw: 1.6 }); [lo, hi].forEach(x => D.line(A.X(x), y - h * 0.5, A.X(x), y + h * 0.5, { c, lw: 1.6 })); D.rect(A.X(q1), y - h, A.X(q3) - A.X(q1), h * 2, 2, { c, f: c, fa: 0.25, lw: 2 }); D.line(A.X(q2), y - h, A.X(q2), y + h, { c, lw: 3 });
        v.filter(x => x < lo || x > hi).forEach(x => D.circle(A.X(x), y, S * 0.16, { c: 'red', lw: 1.6 })); D.key(null);
        if (k) D.text(k, -S * 0.3, y, { size: 0.82, ax: 1, weight: 700, c });
        if (groups.length === 1) { [[lo, '最小'], [q1, 'Q1'], [q2, '中位數'], [q3, 'Q3'], [hi, '最大']].forEach(([x, t], j) => D.text(t + ' ' + fmt(x, 2), A.X(x), y - h - S * (0.3 + (j % 2) * 0.9), { size: 0.66, ay: 1, c: 'grey' })); }
        else D.text('中位數 ' + fmt(q2, 2), A.X(hi) + S * 0.4, y, { size: 0.66, ax: 0, c: 'grey' }); });
    }
  });

  /* ---------- dice ---------- */
  D_('dice', {
    subject: 'stats', doc: '骰子點數和的機率分配：n 顆骰子，每種點數和的機率與期望值由程式算（大數法則、中央極限的直觀）',
    props: { n: '骰子數（1–5，預設 2）', faces: '面數（預設 6）', hl: '要強調的點數和（例 7）' },
    keys: '點數和（例 "7"）',
    build(n, D, s) {
      const S = D.S, N = Math.max(1, Math.min(5, num(s.n, 2))), F = Math.max(2, Math.min(20, num(s.faces, 6))); let dist = [1]; for (let k = 0; k < N; k++) { const nd = Array(dist.length + F - 1).fill(0); dist.forEach((p, i) => { for (let f = 0; f < F; f++) nd[i + f] += p / F; }); dist = nd; }
      const sums = dist.map((p, i) => i + N), mx = Math.max(...dist), A = pk.axes(D, { x: [N - 0.5, N * F + 0.5], y: [0, mx * 1.2], w: S * 17, h: S * 8, xt: sums.filter((_, i) => i % Math.ceil(sums.length / 14) === 0).map(v => [v, String(v)]), yt: pk.ticks(0, mx * 1.2, 4).map(v => [v, fmt(v * 100, 1) + '%']), xl: '點數和' });
      D.stage(); const bw = A.X(1) - A.X(0); dist.forEach((p, i) => { const on = s.hl != null && +s.hl === sums[i]; D.key(String(sums[i])); D.rect(A.X(sums[i]) - bw * 0.42, A.Y(p), bw * 0.84, A.Y(0) - A.Y(p), 2, { c: on ? 'red' : 'teal', f: on ? 'red' : 'teal', fa: 0.4, lw: 1.2 }); D.key(null); });
      D.stage(); const E = N * (F + 1) / 2; D.line(A.X(E), 0, A.X(E), -A.h - S * 0.2, { c: 'red', lw: 1.6, dash: [6, 4] });
      D.foot(N + ' 顆 ' + F + ' 面骰，期望值 E = ' + fmt(E, 2) + (s.hl != null && sums.includes(+s.hl) ? '，P(和 = ' + s.hl + ') = ' + Math.round(dist[+s.hl - N] * Math.pow(F, N)) + '/' + Math.pow(F, N) + ' = ' + fmt(dist[+s.hl - N] * 100, 2) + '%' : ''), { size: 0.82, c: 'ink', gap: 0.9 });
    }
  });
})(Kinema);
