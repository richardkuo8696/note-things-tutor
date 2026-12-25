/* 溶解（12/26）：食鹽放進水裡，晶體一顆一顆被水分子拉開、散到整杯；糖這種不會解離的整顆分子散開；放太多會剩在杯底。
   以前老師寫 dissolve 沒有這種圖，畫面只剩「NaCl、水」兩行字 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return; const R = SB.R, { el, txt } = G, SUB = '#6b6b75';
  const ION = [[/NaCl|食鹽|氯化鈉|^鹽|salt/i, 'NaCl', ['Na⁺', '#2f6fd6', 11], ['Cl⁻', '#2e9d55', 15]], [/KNO3|硝酸鉀/i, 'KNO₃', ['K⁺', '#8b4fc9', 13], ['NO₃⁻', '#e0662b', 16]], [/CuSO4|硫酸銅/i, 'CuSO₄', ['Cu²⁺', '#2f6fd6', 12], ['SO₄²⁻', '#d9a400', 17]], [/NaOH|氫氧化鈉/i, 'NaOH', ['Na⁺', '#2f6fd6', 11], ['OH⁻', '#d1453b', 13]], [/KCl|氯化鉀/i, 'KCl', ['K⁺', '#8b4fc9', 13], ['Cl⁻', '#2e9d55', 15]]];
  const ks = ['dissolve', 'dissolving', 'dissolution', 'ion_dissociation', 'dissociation', 'solvation', 'hydration_shell'];
  const f = async p => {
    const s = [p.solute, p.substance, p.formula, p.solid, p.salt, p.item, p.label].filter(v => typeof v === 'string').join(' ') || 'NaCl', I = ION.find(q => q[0].test(s)), sugar = !I && /糖|sugar|glucose|C6H12O6|C12H22O11/i.test(s), nm = I ? I[1] : String(p.solute || p.substance || p.formula || (sugar ? '糖' : s)), A = I ? I[2] : [nm, '#e0662b', 14], B = I ? I[3] : A;
    const sat = /過飽和|飽和|saturat/i.test(String(p.state || '') + String(p.note || '') + (p.saturated ? 'saturated' : '')), sv = el('svg', {}), w = 420, h = 330, wy = 62;
    /* 杯子和水 */ el('path', { d: `M4,${wy} H${w - 4} V${h - 26} Q${w - 4},${h - 4} ${w - 26},${h - 4} H26 Q4,${h - 4} 4,${h - 26} Z`, fill: '#e8f3fd', 'data-k': 'ds:w' }, sv); el('path', { d: `M4,${wy} H${w - 4}`, stroke: '#8fbdea', 'stroke-width': 2, 'data-k': 'ds:s' }, sv);
    el('path', { d: `M-8,0 Q2,2 2,14 V${h - 26} Q2,${h - 2} 26,${h - 2} H${w - 26} Q${w - 2},${h - 2} ${w - 2},${h - 26} V14 Q${w - 2},2 ${w + 8},0`, fill: 'none', stroke: '#8a94a6', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'data-k': 'ds:c' }, sv);
    /* 晶體在杯底：4×3；散開後的位置用黃金角鋪滿整杯，不會疊在一起 */
    const n = 12, cx = w / 2, by = h - 26, g = 30, ends = Array.from({ length: n }, (_, i) => { const c = i % 4, r = Math.floor(i / 4), jx = [0, 14, -10][r] + (i % 2 ? 6 : -6), jy = (c % 2 ? 14 : -8); return [58 + c * 101 + jx, wy + 46 + r * 76 + jy]; });
    for (let i = 0; i < n; i++) { const r0 = Math.floor(i / 4), c0 = i % 4, X0 = cx + (c0 - 1.5) * g, Y0 = by - (2 - r0) * (g - 1), stay = sat && r0 === 2 || sat && r0 === 1 && c0 === 1, [X, Y] = stay ? [X0, Y0] : ends[i], T = I ? ((r0 + c0) % 2 ? B : A) : A, o = el('g', { 'data-k': 'ds:' + i, transform: `translate(${X},${Y})` }, sv);
      if (!stay) { const gg = el('g', { opacity: 0 }, o); for (let q = 0; q < 4; q++) { const a = Math.PI / 4 + q * Math.PI / 2 + i, d = T[2] + 11, ox = Math.cos(a) * d, oy = Math.sin(a) * d, neg = T === A && I, u = neg ? 1 : -1; /* 正離子：水的氧端朝它；負離子：氫端朝它 */ const hx = ox + Math.cos(a) * 5 * u, hy = oy + Math.sin(a) * 5 * u, px = -Math.sin(a) * 4.5, py = Math.cos(a) * 4.5; el('circle', { cx: hx + px, cy: hy + py, r: 2.6, fill: '#ffffff', stroke: '#9fb4cc', 'stroke-width': 1 }, gg); el('circle', { cx: hx - px, cy: hy - py, r: 2.6, fill: '#ffffff', stroke: '#9fb4cc', 'stroke-width': 1 }, gg); el('circle', { cx: ox, cy: oy, r: 4.4, fill: '#e58a80' }, gg); }
        el('animate', { attributeName: 'opacity', from: 0, to: 1, begin: (1.5 + i * .16).toFixed(2) + 's', dur: '.5s', fill: 'freeze' }, gg);
        el('animateTransform', { attributeName: 'transform', type: 'translate', values: `${X0},${Y0};${X0},${Y0};${(X0 + X) / 2 + (i % 2 ? 12 : -12)},${(Y0 + Y) / 2};${X},${Y}`, keyTimes: '0;.3;.68;1', calcMode: 'spline', keySplines: '0 0 1 1;.4 0 .6 1;.2 .6 .3 1', dur: (1.6 + i * .16).toFixed(2) + 's', fill: 'freeze' }, o);
        el('animateTransform', { attributeName: 'transform', type: 'translate', additive: 'sum', values: `0,0;${i % 2 ? 4 : -4},${i % 3 ? 3 : -3};0,0`, dur: (3.2 + i % 4 * .5) + 's', begin: '4s', repeatCount: 'indefinite' }, o); }
      el('circle', { cx: 0, cy: 0, r: T[2], fill: T[1], 'fill-opacity': .92 }, o); if (I) txt(o, T === A ? '+' : '−', 0, 1, { size: 17, weight: 700, fill: '#ffffff', base: 'central' }); }
    /* 圖例：右邊 */ const lx = w + 44; let y = 78; const L = I ? [[A, A[0]], [B, B[0]]] : [[A, nm + ' 分子']]; L.forEach(([q, t], i) => { const o = el('g', { 'data-k': 'ds:l' + i }, sv); el('circle', { cx: lx, cy: y, r: q[2], fill: q[1] }, o); txt(o, t, lx + 28, y, { anchor: 'start', size: 24, weight: 600, base: 'central' }); y += 44; });
    { const o = el('g', { 'data-k': 'ds:lw' }, sv); el('circle', { cx: lx, cy: y, r: 6, fill: '#e58a80' }, o); [-1, 1].forEach(u => el('circle', { cx: lx + 7, cy: y + u * 6, r: 3.4, fill: '#ffffff', stroke: '#9fb4cc', 'stroke-width': 1 }, o)); txt(o, '水分子', lx + 28, y, { anchor: 'start', size: 24, base: 'central' }); y += 62; }
    const eq = I ? `${nm} → ${A[0]} + ${B[0]}` : `${nm}：整顆散開，不變離子`; txt(sv, eq, lx - 14, y, { anchor: 'start', size: 23, weight: 700, k: 'ds:e' }); txt(sv, sat ? '飽和：剩下的沉在杯底' : I ? '水分子把離子一顆顆拉開' : '水分子圍住每一顆分子', lx - 14, y + 34, { anchor: 'start', size: 20, fill: SUB, k: 'ds:n' });
    return sv; };
  ks.forEach(k => { if (!R[k]) R[k] = f; if (SB.pname) SB.pname(k, ['solute', 'solvent', 'substance', 'formula', 'solid', 'salt', 'state', 'saturated', 'label', 'note']); });
})();

/* 熱對流（12/26）：燒水（預設）或房間裡的冷氣、暖爐。熱的變輕往上、冷的變重往下，小點沿著一圈慢慢轉。
   給了 h、A、ΔT 這些數字才是算題，照原本的式子；以前沒給數字也只有一行 H = hAΔT */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return; const R = SB.R, { el, txt } = G, SUB = '#6b6b75', HOT = '#d9553f', COLD = '#2f6fd6', f0 = R.convection;
  const mix = t => { const a = [47, 111, 214], b = [217, 85, 63]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`; };
  const f = async p => {
    p = p || {}; if (['H', 'h', 'A', 'dT', 'deltaT', 'dt', 'P', 'Q', 'q', 'area'].some(k => p[k] != null) && f0) return f0(p);
    const s = [p.place, p.where, p.source, p.device, p.scene, p.type, p.mode, p.title, p.label, SB._spec && SB._spec.title /* 這堂課在講冷氣，就畫冷氣 */].filter(v => typeof v === 'string').join(' '), ac = /冷氣|空調|air.?con|\bac\b|cool/i.test(s), room = ac || /房|室|暖|room|heater|radiator|indoor/i.test(s);
    const w = 460, h = 320, sv = el('svg', {}), id = 'cv' + Math.random().toString(36).slice(2, 8), x0 = 74, x1 = w - 74, y0 = room ? 62 : 104, y1 = h - 58;
    if (room) { el('rect', { x: 0, y: 0, width: w, height: h, rx: 14, fill: '#f7f9fc', stroke: '#8a94a6', 'stroke-width': 2.2, 'data-k': 'cv:box' }, sv); const g = el('g', { 'data-k': 'cv:src' }, sv);
      if (ac) { el('rect', { x: 16, y: 18, width: 118, height: 34, rx: 8, fill: '#ffffff', stroke: '#8a94a6', 'stroke-width': 2 }, g); el('path', { d: 'M28,43 H122', stroke: COLD, 'stroke-width': 3, 'stroke-linecap': 'round' }, g); }
      else { el('rect', { x: 16, y: h - 66, width: 96, height: 54, rx: 7, fill: '#ffffff', stroke: '#8a94a6', 'stroke-width': 2 }, g); [32, 48, 64, 80, 96].forEach(x => el('path', { d: `M${x},${h - 56} V${h - 22}`, stroke: HOT, 'stroke-width': 4, 'stroke-linecap': 'round' }, g)); } }
    else { el('path', { d: `M3,62 H${w - 3} V${h - 26} Q${w - 3},${h - 3} ${w - 26},${h - 3} H26 Q3,${h - 3} 3,${h - 26} Z`, fill: '#e8f3fd', 'data-k': 'cv:water' }, sv);
      el('path', { d: `M-8,8 Q2,10 2,22 V${h - 26} Q2,${h - 2} 26,${h - 2} H${w - 26} Q${w - 2},${h - 2} ${w - 2},${h - 26} V22 Q${w - 2},10 ${w + 8},8`, fill: 'none', stroke: '#8a94a6', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'data-k': 'cv:cup' }, sv);
      const g = el('g', { 'data-k': 'cv:src' }, sv); [44, 74, 104].forEach((x, i) => { const F = el('path', { d: `M${x},${h + 46} q-17,-4 -13,-20 q3,-9 11,-18 q3,9 9,14 q9,9 5,18 q-3,6 -12,6 Z`, fill: i === 1 ? '#f0a02e' : '#e8743b' }, g); el('animateTransform', { attributeName: 'transform', type: 'translate', values: '0,0;0,-3;0,0', dur: (.7 + i * .13) + 's', repeatCount: 'indefinite' }, F); }); }
    /* 一圈：熱的在左邊往上（冷氣相反：左邊往下） */
    const r = 34, up = !ac, loop = up ? `M${x0},${y1 - r} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x1 - r} Q${x1},${y0} ${x1},${y0 + r} V${y1 - r} Q${x1},${y1} ${x1 - r},${y1} H${x0 + r} Q${x0},${y1} ${x0},${y1 - r} Z` : `M${x0},${y0 + r} V${y1 - r} Q${x0},${y1} ${x0 + r},${y1} H${x1 - r} Q${x1},${y1} ${x1},${y1 - r} V${y0 + r} Q${x1},${y0} ${x1 - r},${y0} H${x0 + r} Q${x0},${y0} ${x0},${y0 + r} Z`;
    const gd = el('linearGradient', { id, x1: 0, x2: 1, y1: 0, y2: 0 }, el('defs', {}, sv)); [[0, up ? HOT : COLD], [1, up ? COLD : HOT]].forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, gd));
    el('path', { d: loop, fill: 'none', stroke: `url(#${id})`, 'stroke-width': 3, 'stroke-opacity': .38, 'stroke-linejoin': 'round', 'data-k': 'cv:loop' }, sv);
    const arrow = (x, y, dir, c, k) => el('path', { d: dir > 0 ? `M${x - 10},${y + 7} L${x},${y - 7} L${x + 10},${y + 7}` : `M${x - 10},${y - 7} L${x},${y + 7} L${x + 10},${y - 7}`, fill: 'none', stroke: c, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': k }, sv);
    const ym = (y0 + y1) / 2; arrow(x0, ym, up ? 1 : -1, up ? HOT : COLD, 'cv:a0'); arrow(x1, ym, up ? -1 : 1, up ? COLD : HOT, 'cv:a1');
    const n = 14, D = 9, dots = el('g', { 'data-k': 'cv:dots', 'data-own': 1 }, sv), a = y1 - y0 - 2 * r, b = x1 - x0 - 2 * r, q = r * 1.62, L = 2 * a + 2 * b + 4 * q;
    const at = d => { d = (d % L + L) % L; const seg = [[a, t => [x0, up ? y1 - r - t : y0 + r + t]], [q, t => { const z = t / q, y = up ? y0 : y1, s9 = up ? 1 : -1; return [x0 + r * z * z, y + s9 * r * (1 - z) ** 2]; }], [b, t => [x0 + r + t, up ? y0 : y1]], [q, t => { const z = t / q, y = up ? y0 : y1, s9 = up ? 1 : -1; return [x1 - r * (1 - z) ** 2, y + s9 * r * z * z]; }], [a, t => [x1, up ? y0 + r + t : y1 - r - t]], [q, t => { const z = t / q, y = up ? y1 : y0, s9 = up ? -1 : 1; return [x1 - r * z * z, y + s9 * r * (1 - z) ** 2]; }], [b, t => [x1 - r - t, up ? y1 : y0]], [q, t => { const z = t / q, y = up ? y1 : y0, s9 = up ? -1 : 1; return [x0 + r * (1 - z) ** 2, y + s9 * r * z * z]; }]]; for (const [len, g] of seg) { if (d <= len) return g(d); d -= len; } return [x0, up ? y1 - r : y0 + r]; };
    const K = 40; for (let i = 0; i < n; i++) { const P = Array.from({ length: K + 1 }, (_, j) => at((i / n + j / K) * L)), heat = P.map(v => { const z = (v[0] - x0) / (x1 - x0); return mix(up ? 1 - z : z); }), c = el('circle', { cx: P[0][0].toFixed(1), cy: P[0][1].toFixed(1), r: 6.5, fill: heat[0] }, dots); [['cx', P.map(v => v[0].toFixed(1))], ['cy', P.map(v => v[1].toFixed(1))], ['fill', heat]].forEach(([m, V]) => el('animate', { attributeName: m, values: V.join(';'), dur: D + 's', repeatCount: 'indefinite' }, c)); }
    const tl = (x, y, t, u, c, an, k) => { const g = el('g', { 'data-k': k }, sv); txt(g, t, x, y, { anchor: an, size: 22, weight: 700, fill: c }); txt(g, u, x, y + 27, { anchor: an, size: 19, fill: SUB }); };
    const hot = ['熱的變輕', '往上升'], cold = ['冷的變重', '往下沉']; tl(x0 + 22, ym - 6, ...(up ? hot : cold), up ? HOT : COLD, 'start', 'cv:t0'); tl(x1 - 22, ym - 6, ...(up ? cold : hot), up ? COLD : HOT, 'end', 'cv:t1');
    if (room) txt(sv, ac ? '冷氣' : '暖爐', ac ? 146 : 122, ac ? 43 : h - 30, { anchor: 'start', size: 20, weight: 600, k: 'cv:n' }); else txt(sv, '加熱', 126, h + 36, { anchor: 'start', size: 20, weight: 600, k: 'cv:n' });
    return sv; };
  ['convection', 'heat_convection', 'convection_cell', 'convection_current', 'thermal_convection'].forEach(k => { R[k] = f; if (SB.pname) SB.pname(k, ['place', 'where', 'source', 'device', 'scene', 'type', 'mode', 'title', 'label', 'note', 'H', 'h', 'A', 'dT', 'deltaT', 'dt', 'P', 'Q', 'q', 'area']); });
})();

/* 線圈的磁場（12/26）：磁力線是用畢奧－沙伐定律一步一步算出來的，不是手畫的弧線；小點沿著磁場方向走。
   以前 magnetic_field 寫 type:"loop" 也畫成一條直導線 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return; const R = SB.R, { el, txt } = G, SUB = '#6b6b75', B = '#2f6fd6', W = '#e0662b', BR = '#2e9d55';
  const N = 60, C = Array.from({ length: N }, (_, i) => { const a = (i + .5) / N * 2 * Math.PI; return [Math.cos(a), Math.sin(a)]; });
  /* 半徑 1 的線圈繞著 x 軸，紙面上 (x, y) 的磁場方向 */
  const fld = (x, y) => { let bx = 0, by = 0; for (const [c, s] of C) { const dy = y - c, dz = -s, r3 = (x * x + dy * dy + dz * dz) ** 1.5; bx += (-s * dz - c * dy) / r3; by += c * x / r3; } return [bx, by]; };
  const line = y0 => { const P = [[0, y0]]; let x = 0, y = y0; for (let i = 0; i < 900; i++) { const [a, b] = fld(x, y), m = Math.hypot(a, b) || 1, h = .035, [c, d] = fld(x + a / m * h / 2, y + b / m * h / 2), n = Math.hypot(c, d) || 1, x1 = x + c / n * h, y1 = y + d / n * h; if (i > 20 && x > 0 && x1 <= 0) { P.push([0, y + (y1 - y) * x / (x - x1)]); return { P, closed: true }; } x = x1; y = y1; P.push([x, y]); if (Math.abs(x) > 3.55 || Math.abs(y) > 2.62) break; } return { P, closed: false }; };
  let LN = null; const sci = v => { if (!isFinite(v)) return ''; const e = Math.floor(Math.log10(Math.abs(v))); return e >= -2 && e < 4 ? String(+v.toPrecision(3)) : `${+(v / 10 ** e).toFixed(2)}×10${String(e).replace(/./g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] || '⁻')}`; };
  const n_ = v => { if (typeof v === 'number') return v; const m = String(v ?? '').match(/^\s*(-?[\d.]+(?:e-?\d+)?)\s*(mA|cm|mm)?/i); return m ? +m[1] * ({ ma: 1e-3, cm: .01, mm: 1e-3 }[(m[2] || '').toLowerCase()] || 1) : NaN; };
  const f = async p => {
    p = p || {}; LN = LN || [.3, .52, .7].map(line); const w = 460, h = 340, cx = w / 2, cy = h / 2, S = 64, sv = el('svg', {}), dot = [];
    el('rect', { x: 0, y: 0, width: w, height: h, fill: '#ffffff', 'fill-opacity': 0, 'data-k': 'lp:box' }, sv);
    /* 線圈後半在磁力線後面，前半在前面，看得出是一圈 */ el('path', { d: `M${cx},${cy - S} A20,${S} 0 0 0 ${cx},${cy + S}`, fill: 'none', stroke: W, 'stroke-width': 5, 'stroke-opacity': .35, 'data-k': 'lp:b' }, sv);
    const g = el('g', { 'data-k': 'lp:f' }, sv), tip = (x, y, a) => el('path', { d: 'M-7,-5 L5,0 L-7,5', fill: 'none', stroke: B, 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${a.toFixed(1)})` }, g);
    const put = (pts, z) => { const d = 'M' + pts.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L') + (z ? ' Z' : ''); el('path', { d, fill: 'none', stroke: B, 'stroke-width': 2, 'stroke-opacity': .75 }, g); dot.push(d); };
    put([[0, cy], [w, cy]]); tip(cx + 120, cy, 0); tip(cx - 120, cy, 0);
    LN.forEach(({ P, closed }) => [1, -1].forEach(u => { const T = P.map(([x, y]) => [cx + x * S, cy - u * y * S]), L = P.map(([x, y]) => [cx - x * S, cy - u * y * S]).reverse(); put(closed ? [...L, ...T.slice(1)] : [...L, ...T.slice(1)], false); const m = Math.min(closed ? Math.floor(P.length * .5) : 40, P.length - 2), a = T[m], b = T[m + 1]; tip(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI); }));
    dot.forEach((d, i) => { const c = el('circle', { r: 4.2, fill: B, cx: 0, cy: 0 }, g); el('animateMotion', { path: d, dur: i ? '7s' : '5s', begin: (-i * .9) + 's', repeatCount: 'indefinite' }, c); });
    const o = el('g', { 'data-k': 'lp:c' }, sv); el('path', { d: `M${cx},${cy - S} A20,${S} 0 0 1 ${cx},${cy + S}`, fill: 'none', stroke: W, 'stroke-width': 5, 'stroke-linecap': 'round' }, o); [-1, 1].forEach(u => { el('circle', { cx, cy: cy + u * S, r: 12, fill: '#ffffff', stroke: W, 'stroke-width': 3 }, o); if (u < 0) el('circle', { cx, cy: cy - S, r: 4, fill: W }, o); else el('path', { d: `M${cx - 5},${cy + S - 5} l10,10 m0,-10 l-10,10`, stroke: W, 'stroke-width': 2.8, 'stroke-linecap': 'round' }, o); });
    const I = n_(p.I ?? p.current), r = n_(p.R ?? p.r ?? p.radius), t = n_(p.N ?? p.turns ?? p.n ?? 1) || 1, lx = w + 26; let y = cy - (I > 0 && r > 0 ? 76 : 34); const row = (s, sub, c, k) => { txt(sv, sub, lx, y, { anchor: 'start', size: 19, fill: SUB, k: 'lp:s' + k }); txt(sv, s, lx, y + 29, { anchor: 'start', size: 24, weight: 700, fill: c, k: 'lp:t' + k }); y += 74; };
    row('中間全部朝同一邊', '右手握住導線，四指就是磁場方向', B, 0); if (I > 0 && r > 0) { row(t > 1 ? 'B ＝ μ₀NI / 2R' : 'B ＝ μ₀I / 2R', '圓心的磁場', W, 1); row(`B ＝ ${sci(4e-7 * Math.PI * t * I / 2 / r)} T`, `I ＝ ${+I} A，R ＝ ${+r} m${t > 1 ? `，N ＝ ${t} 圈` : ''}`, BR, 2); } else row('圈越小、電流越大，中間越強', '圓心 B ＝ μ₀I / 2R', W, 1);
    return sv; };
  ['current_loop', 'loop_field', 'circular_loop', 'magnetic_field_loop', 'coil_field', 'field_of_loop'].forEach(k => { if (!R[k]) R[k] = f; if (SB.pname) SB.pname(k, ['I', 'current', 'R', 'r', 'radius', 'N', 'n', 'turns', 'label', 'title', 'note']); });
})();
