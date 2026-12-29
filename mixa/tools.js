/* MIX A 實體教具（Richard 12/21：「要有實體感的東西」「所有內容自由創作優化」）
   根因：講時間、量長度、量角度、機率、滑輪時，只能用圖表或文字描述，看不到學生真的會拿在手上的東西。
   做法：畫真的教具（掛鐘、透明尺、量角器、骰子、硬幣、滑輪組），模型只給數值（幾點幾分、從幾公分到幾公分、幾度、骰出幾點、幾個滑輪），
         刻度、讀數、動畫由引擎算；會動的部分（指針轉、射線掃開、骰子滾、硬幣翻、重物升起）用 SMIL，放在 live 層。
   全部真實顏色：深色模式加 realc。 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return;
  const R = SB.R, { el, txt, INK, SUB, ACC, AW, num, live } = G;
  const dkm = () => document.documentElement.classList.contains('dk');
  const C2 = () => { const dk = dkm(); return { dk, IK: dk ? '#e6e6ea' : INK, SB2: dk ? '#a0a0aa' : SUB }; };
  const hsh = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  let UID = 0; const uid = () => 'tl' + (UID++).toString(36) + Math.random().toString(36).slice(2, 5);
  const grad = (defs, id, stops, vert, radial) => { const g = el(radial ? 'radialGradient' : 'linearGradient', radial ? { id, cx: .4, cy: .35, r: .7 } : { id, x1: 0, y1: 0, x2: vert ? 0 : 1, y2: vert ? 1 : 0 }, defs); stops.forEach(([o, c, a]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a == null ? 1 : a }, g)); return `url(#${id})`; };
  const rotA = (node, vals, dur, extra) => el('animateTransform', { attributeName: 'transform', type: 'rotate', values: vals, dur: dur + 's', repeatCount: 'indefinite', ...(extra || {}) }, node);
  const P2 = (x, y) => (+x).toFixed(1) + ',' + (+y).toFixed(1);
  const pt = (cx, cy, r, deg) => [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)];

  /* ================= 時鐘 ================= */
  const parseT = s => { if (s == null) return null; if (typeof s === 'number') return [Math.floor(s) % 24, Math.round((s % 1) * 60)]; const m = String(s).match(/(\d{1,2})\s*[:：點時]\s*(\d{1,2})?/); if (m) { let h = +m[1], mi = +(m[2] || 0); if (/下午|晚上|pm/i.test(s) && h < 12) h += 12; if (/半/.test(s)) mi = 30; return [h % 24, mi % 60]; } const n = num(s); return isFinite(n) ? [Math.floor(n) % 24, 0] : null; };
  R.clock = async (p) => {
    p = p || {}; const { dk, IK, SB2 } = C2(), sv = el('svg', {}), defs = el('defs', {}, sv), u = uid(); if (dk) sv.classList.add('realc');
    { const w = p.time ?? p.from ?? p.t, m = String(w ?? '').match(/^\s*(\d{1,2})\s*[:：]\s*(\d{1,2})/); if (m && (+m[1] > 24 || +m[2] > 59)) return SB.R.text({ kind: 'text', id: p.id, src: [String(w), '時最多到 23，分最多到 59'] }); }   /* 沒有這種時間就不撥鐘 */
    const t0 = parseT(p.time != null ? p.time : p.from != null ? p.from : p.t) || [10, 10], t1 = parseT(p.to);
    const Rr = AW() < 700 ? 118 : 138, g = el('g', { 'data-k': 'ck:face' }, sv);
    el('ellipse', { cx: 6, cy: Rr + 26, rx: Rr * .9, ry: 10, fill: '#000', 'fill-opacity': dk ? .3 : .1 }, g);
    el('circle', { cx: 0, cy: 0, r: Rr + 12, fill: grad(defs, u + 'rim', [[0, '#5a6270'], [.5, '#2f343c'], [1, '#4a515c']], 1) }, g);
    el('circle', { cx: 0, cy: 0, r: Rr, fill: grad(defs, u + 'fc', [[0, '#ffffff'], [1, '#eef0f3']], 0, 1) }, g);
    for (let i = 0; i < 60; i++) { const big = i % 5 === 0, [x1, y1] = pt(0, 0, Rr - 6, i * 6 - 90), [x2, y2] = pt(0, 0, Rr - (big ? 20 : 12), i * 6 - 90); el('path', { d: `M${P2(x1, y1)}L${P2(x2, y2)}`, stroke: big ? '#2b2f36' : '#9aa1ab', 'stroke-width': big ? 3.4 : 1.6, 'stroke-linecap': 'round' }, g); }
    const roman = p.roman === true, RN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) { const [x, y] = pt(0, 0, Rr - 38, i * 30 - 90); const t = el('text', { x: x.toFixed(1), y: (y + 8).toFixed(1), 'font-size': Rr > 125 ? 22 : 19, 'font-weight': 700, fill: '#2b2f36', 'text-anchor': 'middle', 'data-k': 'ck:n' + i }, g); t.textContent = roman ? RN[i] : String(i || 12); }
    /* 指針：時針、分針（可從 time 走到 to）、秒針 */
    const ang = ([h, m]) => [((h % 12) + m / 60) * 30, m * 6];
    const [ha0, ma0] = ang(t0); const hand = (len, w, c, a, k) => { const gg = el('g', { transform: `rotate(${a.toFixed(2)})`, 'data-k': k }, sv); el('path', { d: `M${-w / 2},${len * .16} L${-w * .35},${-len} Q0,${-len - w} ${w * .35},${-len} L${w / 2},${len * .16} Z`, fill: c }, gg); return gg; };
    const H = hand(Rr * .52, 9, '#2b2f36', ha0, 'ck:h'), M = hand(Rr * .78, 6, '#2b2f36', ma0, 'ck:m');
    if (t1) { let d = (t1[0] * 60 + t1[1]) - (t0[0] * 60 + t0[1]); if (d <= 0) d += 12 * 60; d = Math.min(d, 12 * 60); const DUR = 6, hold = .25, kt = `0;${hold};${1 - hold};1`;
      rotA(H, `${ha0};${ha0};${ha0 + d / 2};${ha0 + d / 2}`, DUR, { keyTimes: kt }); rotA(M, `${ma0};${ma0};${ma0 + d * 6};${ma0 + d * 6}`, DUR, { keyTimes: kt });
      const hrs = Math.floor(d / 60), mins = d % 60; const s = `${hrs ? hrs + ' 小時' : ''}${mins ? mins + ' 分' : ''}`; txt(sv, `經過 ${s}`, 0, Rr + 92, { size: 19, weight: 700, fill: ACC, k: 'ck:d' }); }
    if (p.seconds !== false) { const S = el('g', { 'data-k': 'ck:s' }, live(sv, 'cks')); el('path', { d: `M0,${Rr * .18} L0,${-Rr * .86}`, stroke: '#e0423a', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, S); el('circle', { cx: 0, cy: -Rr * .62, r: 0 }, S); rotA(S, '0;360', 60); }
    el('circle', { cx: 0, cy: 0, r: 7, fill: '#e0423a', stroke: '#2b2f36', 'stroke-width': 2 }, sv);
    el('circle', { cx: 0, cy: 0, r: Rr, fill: grad(defs, u + 'gl', [[0, '#fff', .55], [.45, '#fff', 0], [1, '#fff', 0]], 1), 'pointer-events': 'none' }, sv);
    const dig = ([h, m]) => `${h}:${String(m).padStart(2, '0')}`; const show = p.digital !== false;
    if (show) txt(sv, t1 ? `${dig(t0)} → ${dig(t1)}` : dig(t0), 0, Rr + 62, { size: 22, weight: 700, fill: IK, k: 'ck:t' });
    if (p.title) txt(sv, String(p.title), 0, -Rr - 34, { size: 21, weight: 700, fill: SB2, k: 'ck:ti' });
    if (p.note) txt(sv, String(p.note), 0, Rr + (t1 ? 120 : 92), { size: 18, fill: SB2, k: 'ck:no' });
    return sv; };

  /* ================= 尺（量長度） ================= */
  R.ruler = async (p) => {
    p = p || {}; const { dk, IK, SB2 } = C2(), sv = el('svg', {}), defs = el('defs', {}, sv), u = uid(); if (dk) sv.classList.add('realc');
    const unit = String(p.unit || 'cm'), L = Math.max(5, Math.min(30, Math.round(num(p.length || p.max || 15)) || 15));
    let a = num(p.from != null ? p.from : 0), b = num(p.to != null ? p.to : p.value != null ? p.value : p.mark); if (!isFinite(a)) a = 0; if (!isFinite(b)) b = Math.min(L, 7.4); a = Math.max(0, Math.min(L, a)); b = Math.max(a, Math.min(L, b));
    const lim = AW() < 700 ? Math.max(440, AW() * 1.02) : Math.min(860, AW() * 1.1), s = (lim - 40) / L, W = L * s + 40, x0 = -W / 2 + 20, Hr = 74, y0 = 40;
    const g = el('g', { 'data-k': 'rl:body' }, sv);
    el('rect', { x: -W / 2 + 6, y: y0 + 8, width: W, height: Hr, rx: 6, fill: '#000', 'fill-opacity': dk ? .3 : .1 }, g);
    el('rect', { x: -W / 2, y: y0, width: W, height: Hr, rx: 6, fill: grad(defs, u + 'w', [[0, '#f8e7b8'], [1, '#e9cc85']], 1), stroke: '#c9a75a', 'stroke-width': 1.4 }, g);
    for (let i = 0; i <= L * 10; i++) { const x = x0 + i * s / 10, big = i % 10 === 0, mid = i % 5 === 0; el('path', { d: `M${x.toFixed(1)},${y0}V${y0 + (big ? 26 : mid ? 18 : 11)}`, stroke: '#5a4520', 'stroke-width': big ? 1.8 : 1 }, g);
      if (big) { const t = el('text', { x: x.toFixed(1), y: y0 + 46, 'font-size': 16, 'font-weight': 600, fill: '#5a4520', 'text-anchor': 'middle', 'data-k': 'rl:n' + i }, g); t.textContent = String(i / 10); } }
    const ut = el('text', { x: (W / 2 - 14).toFixed(1), y: y0 + Hr - 10, 'font-size': 14, fill: '#8a6a30', 'text-anchor': 'end' }, g); ut.textContent = unit;
    /* 被量的東西：躺在尺上方（預設鉛筆；object 可寫 鉛筆／橡皮擦／葉子／線段） */
    const ob = String(p.object || p.item || '鉛筆'), xa = x0 + a * s, xb = x0 + b * s, oy = y0 - 30, og = el('g', { 'data-k': 'rl:obj' }, sv);
    if (/橡皮|eraser/i.test(ob)) { el('rect', { x: xa, y: oy - 18, width: xb - xa, height: 34, rx: 5, fill: '#f6f7f9', stroke: '#b9bec6' }, og); el('rect', { x: xa, y: oy - 18, width: (xb - xa) * .38, height: 34, rx: 5, fill: '#3f7fd8' }, og); }
    else if (/葉|leaf/i.test(ob)) { const mx = (xa + xb) / 2; el('path', { d: `M${P2(xa, oy)} Q${P2(mx, oy - 34)} ${P2(xb, oy)} Q${P2(mx, oy + 30)} ${P2(xa, oy)} Z`, fill: '#4fb36a' }, og); el('path', { d: `M${P2(xa, oy)} L${P2(xb, oy)}`, stroke: '#2e8d4e', 'stroke-width': 2 }, og); }
    else if (/線|segment|line/i.test(ob)) { el('path', { d: `M${P2(xa, oy)}L${P2(xb, oy)}`, stroke: '#2b2f36', 'stroke-width': 4, 'stroke-linecap': 'round' }, og); [xa, xb].forEach(x => el('circle', { cx: x, cy: oy, r: 5, fill: '#2b2f36' }, og)); }
    else { const tip = Math.min(34, (xb - xa) * .25); el('path', { d: `M${P2(xa, oy - 11)} L${P2(xb - tip, oy - 11)} L${P2(xb, oy)} L${P2(xb - tip, oy + 11)} L${P2(xa, oy + 11)} Z`, fill: '#f2c230', stroke: '#c9971a', 'stroke-width': 1.2 }, og);
      el('path', { d: `M${P2(xb - tip, oy - 11)} L${P2(xb, oy)} L${P2(xb - tip, oy + 11)} Z`, fill: '#f3d8b0' }, og); el('path', { d: `M${P2(xb - tip * .28, oy - 3)} L${P2(xb, oy)} L${P2(xb - tip * .28, oy + 3)} Z`, fill: '#2b2f36' }, og);
      el('rect', { x: xa, y: oy - 11, width: Math.min(16, (xb - xa) * .1), height: 22, fill: '#d8344f' }, og); el('path', { d: `M${P2(xa + 18, oy - 4)} L${P2(xb - tip - 4, oy - 4)}`, stroke: '#fff', 'stroke-opacity': .5, 'stroke-width': 2 }, og); }
    /* 讀數：兩端虛線對到刻度，中間標長度 */
    const rg = el('g', { 'data-k': 'rl:read' }, sv); [xa, xb].forEach(x => el('path', { d: `M${P2(x, oy - 28)}L${P2(x, y0 + 28)}`, stroke: ACC, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, rg));
    el('path', { d: `M${P2(xa, oy - 40)}L${P2(xb, oy - 40)}`, stroke: ACC, 'stroke-width': 2.2, 'marker-start': '', fill: 'none' }, rg);
    const len = +(b - a).toFixed(2); txt(sv, p.answer === false ? '？' : `${a ? `${b} − ${a} = ` : ''}${len} ${unit}`, (xa + xb) / 2, oy - 50, { size: 21, weight: 700, fill: ACC, k: 'rl:v' });
    const lv = live(sv, 'rl'); [xa, xb].forEach((x, i) => { const c = el('circle', { cx: x, cy: y0 + 2, r: 4, fill: 'none', stroke: ACC, 'stroke-width': 2.5, opacity: 0 }, lv); el('animate', { attributeName: 'r', values: '3;16', dur: '1.6s', begin: i * .3 + 's', repeatCount: 'indefinite' }, c); el('animate', { attributeName: 'opacity', values: '.9;0', dur: '1.6s', begin: i * .3 + 's', repeatCount: 'indefinite' }, c); });
    if (p.title) txt(sv, String(p.title), 0, oy - 92, { size: 21, weight: 700, fill: SB2, k: 'rl:t' });
    if (p.note) txt(sv, String(p.note), 0, y0 + Hr + 40, { size: 18, fill: SB2, k: 'rl:no' });
    void IK; return sv; };

  /* ================= 量角器 ================= */
  R.protractor = async (p) => {
    p = p || {}; const { dk, IK, SB2 } = C2(), sv = el('svg', {}), defs = el('defs', {}, sv), u = uid(); if (dk) sv.classList.add('realc');
    let A = num(p.angle != null ? p.angle : p.value != null ? p.value : p.deg); if (!isFinite(A)) A = 60; const A0 = ((A % 360) + 360) % 360 || (A ? 360 : 0), big9 = A0 > 180; A = big9 ? 360 - A0 : A0;   /* 超過半圈：量角器量另一邊，再用 360° 減 */ const st = Math.max(0, Math.min(180 - A, num(p.start) || 0));
    const Rr = AW() < 700 ? 190 : 230, g = el('g', { 'data-k': 'pr:body' }, sv);
    el('path', { d: `M${-Rr - 10},8 A${Rr + 10},${Rr + 10} 0 0 1 ${Rr + 10},8 Z`, fill: grad(defs, u + 'pl', [[0, '#dff1ff', .78], [1, '#b6dcf7', .7]], 1), stroke: '#6aa8d8', 'stroke-width': 2 }, g);
    el('path', { d: `M${-Rr * .42},8 A${Rr * .42},${Rr * .42} 0 0 1 ${Rr * .42},8 Z`, fill: dk ? '#1c1c1f' : '#fff', 'fill-opacity': .55, stroke: '#6aa8d8', 'stroke-width': 1.4 }, g);
    for (let d = 0; d <= 180; d++) { const big = d % 10 === 0, mid = d % 5 === 0, a = 180 + d, [x1, y1] = pt(0, 8, Rr + 8, a), [x2, y2] = pt(0, 8, Rr + 8 - (big ? 18 : mid ? 12 : 7), a); el('path', { d: `M${P2(x1, y1)}L${P2(x2, y2)}`, stroke: '#1f5f9a', 'stroke-width': big ? 1.8 : 1 }, g);
      if (big) { const [ox, oy] = pt(0, 8, Rr - 22, a), [ix, iy] = pt(0, 8, Rr - 44, a); const sm9 = AW() < 700; if (sm9 && d % 20) continue;   /* 手機：每 20 度寫一個大一點的數字，刻度線照樣每度一條 */ const t1 = el('text', { x: ox.toFixed(1), y: (oy + 5).toFixed(1), 'font-size': sm9 ? 20 : 13, 'font-weight': 600, fill: '#1f5f9a', 'text-anchor': 'middle', ...(dk ? { stroke: '#dcebf8', 'stroke-width': 3.4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' } : {}) }, g); t1.textContent = String(d); if (d % (sm9 ? 60 : 30) === 0 && d > 0 && d < 180) { const t2 = el('text', { x: ix.toFixed(1), y: (iy + (sm9 ? 9 : 5)).toFixed(1), 'font-size': sm9 ? 17 : 11, fill: '#3f6b93', 'text-anchor': 'middle', ...(dk ? { stroke: '#dcebf8', 'stroke-width': 3, 'paint-order': 'stroke', 'stroke-linejoin': 'round' } : {}) }, g); t2.textContent = String(180 - d); } } }
    el('path', { d: `M${-Rr - 10},8 L${Rr + 10},8`, stroke: '#1f5f9a', 'stroke-width': 2 }, g); el('circle', { cx: 0, cy: 8, r: 4, fill: '#1f5f9a' }, g);
    /* 角：一邊固定在 start，另一邊從 start 掃到 start+A（live 層循環），靜態層畫最後的樣子 */
    const L = Rr + 60, e1 = pt(0, 8, L, 180 + st), e2 = pt(0, 8, L, 180 + st + A), ag = el('g', { 'data-k': 'pr:ang' }, sv), c = ACC;
    el('path', { d: `M${P2(...e1)}L0,8L${P2(...e2)}`, stroke: c, 'stroke-width': 3.4, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ag);
    const ar = Rr * .3, a1 = pt(0, 8, ar, 180 + st), a2 = pt(0, 8, ar, 180 + st + A); el('path', { d: `M0,8 L${P2(...a1)} A${ar},${ar} 0 0 1 ${P2(...a2)} Z`, fill: c, 'fill-opacity': .22, stroke: c, 'stroke-width': 2 }, ag);
    const lv = live(sv, 'pr'), ray = el('path', { d: `M0,8L${P2(...e1)}`, stroke: c, 'stroke-width': 3.4, 'stroke-linecap': 'round', opacity: .55 }, lv);
    el('animateTransform', { attributeName: 'transform', type: 'rotate', values: `0 0 8;0 0 8;${A} 0 8;${A} 0 8`, keyTimes: '0;.15;.7;1', dur: '3.6s', repeatCount: 'indefinite' }, ray);
    const [lx, ly] = pt(0, 8, Rr * .3 + 34, 180 + st + A / 2); txt(sv, p.answer === false ? '？°' : `${+A.toFixed(1)}°`, lx, ly + 8, { size: 22, weight: 800, fill: c, k: 'pr:v' });
    const kind = big9 ? `另一邊是 360° − ${+A.toFixed(1)}° = ${+A0.toFixed(1)}°` : A < 90 ? '銳角' : A === 90 ? '直角' : A < 180 ? '鈍角' : '平角'; if (p.kind !== false && (A > 0 || big9)) txt(sv, kind, 0, 56, { size: 19, weight: 700, fill: IK, k: 'pr:k' });
    if (p.title) txt(sv, String(p.title), 0, -Rr - 78, { size: 21, weight: 700, fill: SB2, k: 'pr:t' });
    if (p.note) txt(sv, String(p.note), 0, 88, { size: 18, fill: SB2, k: 'pr:no' });
    return sv; };

  /* ================= 骰子 ================= */
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  const die = (par, cx, cy, s, v, defs, u, col) => { const g = el('g', { transform: `translate(${cx},${cy})` }, par), h = s / 2, d = s * .26;
    /* 斜看的立體骰子：上面、正面、右面 */
    el('path', { d: `M${-h},${-h} L${-h + d},${-h - d} L${h + d},${-h - d} L${h},${-h} Z`, fill: col ? col[0] : '#f3f4f6', stroke: '#c9ccd2', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, g);
    el('path', { d: `M${h},${-h} L${h + d},${-h - d} L${h + d},${h - d} L${h},${h} Z`, fill: col ? col[1] : '#dcdfe4', stroke: '#c9ccd2', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, g);
    el('rect', { x: -h, y: -h, width: s, height: s, rx: s * .14, fill: col ? col[2] : `url(#${u}df)`, stroke: '#c9ccd2', 'stroke-width': 1.2 }, g);
    (PIPS[v] || PIPS[1]).forEach(([x, y]) => el('circle', { cx: x * s * .27, cy: y * s * .27, r: s * (v === 1 ? .12 : .085), fill: v === 1 ? '#d8344f' : '#2b2f36' }, g));
    /* 上面也點幾點（7 減正面的對面不重要，只要看起來像骰子） */ const tv = v === 1 || v === 6 ? 2 : 1; 0 && (PIPS[tv]).forEach(([x, y]) => el('ellipse', { cx: (x * .25 * s + d * .5).toFixed(1), cy: (-h - d * .5 + y * .1 * s).toFixed(1), rx: s * .06, ry: s * .03, fill: '#2b2f36' }, g)); return g; };
  R.dice = async (p) => {
    p = p || {}; const { dk, IK, SB2 } = C2(), sv = el('svg', {}), defs = el('defs', {}, sv), u = uid(); if (dk) sv.classList.add('realc'); grad(defs, u + 'df', [[0, '#ffffff'], [1, '#eceef1']], 1);
    let vals = Array.isArray(p.values) ? p.values : p.values != null ? String(p.values).split(/[\s,，、+]+/) : p.value != null ? [p.value] : null; const n0 = Math.max(1, Math.min(12, Math.round(num(p.count || p.n || (vals ? vals.length : 2))) || 2));
    if (!vals || !vals.length) { const h0 = hsh(p.title || p.seed || 'dice'); vals = [...Array(n0)].map((_, i) => 1 + (Math.imul(h0 ^ (i * 2654435761), 2246822519) >>> 0) % 6); }
    vals = vals.slice(0, 12).map(v => Math.max(1, Math.min(6, Math.round(num(v)) || 1)));
    const s = AW() < 700 ? 72 : 86, gap = s * 1.9, per = vals.length > 6 || AW() < 700 && vals.length > 4 ? Math.ceil(vals.length / (AW() < 700 && vals.length > 8 ? 3 : 2)) : vals.length, W = (per - 1) * gap, rw = Math.ceil(vals.length / per) - 1, GX = i => -W / 2 + (i % per) * gap, GY = i => Math.floor(i / per) * s * 1.7; const base = el('g', { 'data-k': 'dc:dice' }, sv);
    vals.forEach((v, i) => { el('ellipse', { cx: GX(i) + 8, cy: GY(i) + s * .62, rx: s * .62, ry: 8, fill: '#000', 'fill-opacity': dk ? .3 : .12 }, base); });
    const still = el('g', {}, base); vals.forEach((v, i) => die(still, GX(i), GY(i), s, v, defs, u));
    /* 滾動：開頭 1.2 秒骰子翻滾（換點數＋傾斜），然後停在結果（只滾一次；一直重滾會看到別的點數） */
    if (p.roll !== false) { const TOT = 6, lv = live(sv, 'dc'), seq = 8; const vis = (node, a, b) => el('animate', { attributeName: 'visibility', values: a > 0 ? 'hidden;visible;hidden' : 'visible;hidden', keyTimes: a > 0 ? `0;${(a / TOT).toFixed(4)};${(b / TOT).toFixed(4)}` : `0;${(b / TOT).toFixed(4)}`, dur: TOT + 's', calcMode: 'discrete', repeatCount: 1 }, node);
      el('animate', { attributeName: 'visibility', values: 'hidden;visible', keyTimes: `0;${(1.4 / TOT).toFixed(4)}`, dur: TOT + 's', calcMode: 'discrete', repeatCount: 1 }, still);
      for (let k = 0; k < seq; k++) { const g = el('g', { visibility: 'hidden' }, lv); vals.forEach((v, i) => { const fv = 1 + ((v + k * 3 + i * 2) % 6), jump = -Math.abs(Math.sin((k + 1) / seq * Math.PI * 2)) * s * .5, dd = die(g, GX(i), GY(i) + jump, s, fv, defs, u); dd.setAttribute('transform', `translate(${GX(i).toFixed(1)},${(GY(i) + jump).toFixed(1)}) rotate(${((k * 47 + i * 31) % 70) - 35})`); }); vis(g, k * 1.4 / seq, (k + 1) * 1.4 / seq); } }
    let y = s + 28 + rw * s * 1.7; if (vals.length > 1 && p.sum !== false) { txt(sv, `${vals.join(' + ')} = ${vals.reduce((a, b) => a + b, 0)}`, 0, y + 8, { size: 22, weight: 700, fill: IK, k: 'dc:sum' }); y += 34; } else if (vals.length === 1) { txt(sv, `擲出 ${vals[0]} 點`, 0, y + 8, { size: 22, weight: 700, fill: IK, k: 'dc:sum' }); y += 34; }
    if (p.prob || p.probability) { const pr = String(p.prob || p.probability); txt(sv, pr === 'true' || p.prob === true ? `每一面機率 1/6` : pr, 0, y + 8, { size: 19, weight: 700, fill: ACC, k: 'dc:p' }); y += 30; }
    if (p.title) txt(sv, String(p.title), 0, -s - 30, { size: 21, weight: 700, fill: SB2, k: 'dc:t' });
    if (p.note) txt(sv, String(p.note), 0, y + 8, { size: 18, fill: SB2, k: 'dc:no' });
    return sv; };

  /* ================= 硬幣 ================= */
  R.coin = async (p) => {
    p = p || {}; const { dk, IK, SB2 } = C2(), sv = el('svg', {}), defs = el('defs', {}, sv), u = uid(); if (dk) sv.classList.add('realc');
    const gold = grad(defs, u + 'g', [[0, '#ffe58a'], [.6, '#e3b23c'], [1, '#b8861a']], 0, 1), r = AW() < 700 ? 70 : 80;
    let res = String(p.result || p.value || p.side || ''); const heads = res ? /正|head|h|1/i.test(res) && !/反|tail/i.test(res) : (hsh(p.title || 'coin') & 1) === 0;
    const n = Math.max(1, Math.min(5, Math.round(num(p.count || p.n || 1)) || 1)), gap = r * 2.5, W = (n - 1) * gap, g = el('g', { 'data-k': 'cn:c' }, sv);
    const face = (cx, h) => { const fg = el('g', { transform: `translate(${cx},0)` }, g); el('ellipse', { cx: cx + 6, cy: r + 22, rx: r * .9, ry: 8, fill: '#000', 'fill-opacity': dk ? .3 : .12 }, sv);
      const cg = el('g', {}, fg); el('circle', { cx: 0, cy: 0, r, fill: gold, stroke: '#a8781a', 'stroke-width': 3 }, cg); el('circle', { cx: 0, cy: 0, r: r * .82, fill: 'none', stroke: '#b8861a', 'stroke-width': 2, 'stroke-dasharray': '3 4' }, cg);
      const t = el('text', { x: 0, y: r * .2, 'font-size': r * .62, 'font-weight': 800, fill: '#8a5a10', 'text-anchor': 'middle' }, cg); t.textContent = h ? '正' : '反'; return cg; };
    const coins = []; for (let i = 0; i < n; i++) { const h = n === 1 ? heads : ((hsh((p.title || 'c') + i) >>> 3) & 1) === 0; coins.push([face(-W / 2 + i * gap, h), h]); }
    /* 翻轉：縮放 Y 模擬翻面，最後停下 */ if (p.flip !== false) coins.forEach(([cg], i) => el('animateTransform', { attributeName: 'transform', type: 'scale', values: '1 1;1 -1;1 1;1 -1;1 1;1 1', keyTimes: '0;.08;.16;.24;.32;1', dur: '5s', begin: i * .15 + 's', repeatCount: 'indefinite' }, cg));
    const nh = coins.filter(c => c[1]).length; txt(sv, n === 1 ? (heads ? '正面' : '反面') : `正面 ${nh} 個、反面 ${n - nh} 個`, 0, r + 60, { size: 21, weight: 700, fill: IK, k: 'cn:r' });
    if (p.prob) txt(sv, String(p.prob === true ? '正、反面機率各 1/2' : p.prob), 0, r + 92, { size: 19, weight: 700, fill: ACC, k: 'cn:p' });
    if (p.title) txt(sv, String(p.title), 0, -r - 28, { size: 21, weight: 700, fill: SB2, k: 'cn:t' });
    return sv; };

  /* ================= 滑輪 ================= */
  R.pulley = async (p) => {
    p = p || {}; const { dk, IK, SB2 } = C2(), sv = el('svg', {}), defs = el('defs', {}, sv), u = uid(); if (dk) sv.classList.add('realc');
    const ty = String(p.type || p.kind2 || p.mode || 'fixed'); let nMov = /動|mov/i.test(ty) ? 1 : 0; const nn = Math.round(num(p.n || p.strands || p.ropes)); if (/組|block|compound|tackle/i.test(ty) || nn > 2 && !(p.type || p.kind2 || p.mode)) nMov = isFinite(nn) && nn >= 2 ? Math.min(3, Math.floor(nn / 2)) : 1;
    const strands = nMov ? 2 * nMov : 1, W9 = p.load || p.W || p.weight || p.m, Wt = W9 == null ? NaN : num(W9), wtxt = isFinite(Wt) ? `${Wt}${p.unit || 'N'}` : (p.loadLabel || 'W');
    const metal = grad(defs, u + 'm', [[0, '#e6e9ee'], [.5, '#a9b0ba'], [1, '#6f7782']], 0, 1), wood = grad(defs, u + 'w', [[0, '#b98a5a'], [1, '#8a5f38']], 1), box = grad(defs, u + 'b', [[0, '#7c8794'], [1, '#4d5661']], 1);
    const rP = 30, top = -170, g = el('g', { 'data-k': 'pl:frame' }, sv);
    const cols = Math.max(1, nMov), beamW = cols * 4 * rP + 160;
    el('rect', { x: -beamW / 2, y: top - 30, width: beamW, height: 18, rx: 3, fill: wood }, g); for (let i = 0; i < beamW / 18; i++) el('path', { d: `M${-beamW / 2 + i * 18},${top - 30} l10,-10`, stroke: '#8a6a4a', 'stroke-width': 1.6 }, g);
    const wheel = (par, x, y) => { el('path', { d: `M${x},${y} L${x},${y - rP - 14}`, stroke: '#5c6168', 'stroke-width': 4 }, par); const wg = el('g', {}, par); el('circle', { cx: x, cy: y, r: rP, fill: metal, stroke: '#4d5661', 'stroke-width': 2 }, wg); el('circle', { cx: x, cy: y, r: rP * .7, fill: 'none', stroke: '#5c6168', 'stroke-width': 1.4 }, wg); [0, 60, 120].forEach(a => { const [x1, y1] = pt(x, y, rP * .66, a), [x2, y2] = pt(x, y, rP * .66, a + 180); el('path', { d: `M${P2(x1, y1)}L${P2(x2, y2)}`, stroke: '#5c6168', 'stroke-width': 2 }, wg); }); el('circle', { cx: x, cy: y, r: 5, fill: '#3a3f45' }, wg); return wg; };
    const yF = top + rP + 4, yM = yF + 150, DUR = 4, KT = '0;.15;.55;.75;1', lv = live(sv, 'pl');
    /* 繩：一般繩子；會動的一段（下端或上端跟著重物／手移動）用 animate d */
    const rope = (d, d2) => { const r0 = el('path', { d, stroke: '#a8783a', 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }, sv); if (d2) el('animate', { attributeName: 'd', values: `${d};${d};${d2};${d2};${d}`, keyTimes: KT, dur: DUR + 's', repeatCount: 'indefinite' }, r0); return r0; };
    const moveY = (node, dy) => el('animateTransform', { attributeName: 'transform', type: 'translate', values: `0 0;0 0;0 ${dy};0 ${dy};0 0`, keyTimes: KT, dur: DUR + 's', repeatCount: 'indefinite' }, node);
    const PULL = 48, lift = PULL / strands; let pullX, pullY0, loadY;
    const over = (xc, y) => `M${xc - rP},${y} A${rP},${rP} 0 0 1 ${xc + rP},${y}`, under = (xc, y) => `M${xc - rP},${y} A${rP},${rP} 0 0 0 ${xc + rP},${y}`;
    if (!nMov) { const x = 0; wheel(g, x, yF); rope(over(x, yF)); loadY = yF + 170; rope(`M${x - rP},${yF} L${x - rP},${loadY}`, `M${x - rP},${yF} L${x - rP},${loadY - lift}`); pullX = x + rP; pullY0 = yF + 120; rope(`M${pullX},${yF} L${pullX},${pullY0}`, `M${pullX},${yF} L${pullX},${pullY0 + PULL}`);
      const bx = el('g', {}, sv); el('rect', { x: x - rP - 34, y: loadY, width: 68, height: 56, rx: 5, fill: box }, bx); const t = el('text', { x: x - rP, y: loadY + 36, 'font-size': 18, 'font-weight': 700, fill: '#fff', 'text-anchor': 'middle' }, bx); t.textContent = wtxt; moveY(bx, -lift); }
    else { /* 動滑輪 i 在 xm，定滑輪 i 在 xm+2r：動滑輪右股往上繞定滑輪左側；定滑輪右股往下接下一個動滑輪左股；最後一個定滑輪右股是拉的那條 */
      const xs = [...Array(cols)].map((_, i) => (i - (cols - 1) / 2) * 4 * rP - rP);
      xs.forEach(xm => { wheel(g, xm + 2 * rP, yF); rope(over(xm + 2 * rP, yF)); });
      const mg = el('g', { 'data-k': 'pl:mov' }, sv); xs.forEach(xm => { el('circle', { cx: xm, cy: yM, r: rP, fill: metal, stroke: '#4d5661', 'stroke-width': 2 }, mg); el('circle', { cx: xm, cy: yM, r: 5, fill: '#3a3f45' }, mg); el('path', { d: `M${xm},${yM} L${xm},${yM + 46}`, stroke: '#5c6168', 'stroke-width': 4 }, mg); el('path', { d: under(xm, yM), stroke: '#a8783a', 'stroke-width': 4, fill: 'none' }, mg); });
      const xc = (xs[0] + xs[cols - 1]) / 2; el('path', { d: `M${xs[0] - 10},${yM + 46} L${xs[cols - 1] + 10},${yM + 46}`, stroke: '#5c6168', 'stroke-width': 5 }, mg); loadY = yM + 46; el('rect', { x: xc - 44, y: loadY, width: 88, height: 60, rx: 5, fill: box }, mg); const t = el('text', { x: xc, y: loadY + 38, 'font-size': 18, 'font-weight': 700, fill: '#fff', 'text-anchor': 'middle' }, mg); t.textContent = wtxt; moveY(mg, -lift);
      xs.forEach((xm, i) => { const yTop = i === 0 ? top - 12 : yF; rope(`M${xm - rP},${yTop} L${xm - rP},${yM}`, `M${xm - rP},${yTop} L${xm - rP},${yM - lift}`); rope(`M${xm + rP},${yF} L${xm + rP},${yM}`, `M${xm + rP},${yF} L${xm + rP},${yM - lift}`); });
      pullX = xs[cols - 1] + 3 * rP; pullY0 = yF + 150; rope(`M${pullX},${yF} L${pullX},${pullY0}`, `M${pullX},${yF} L${pullX},${pullY0 + PULL}`); }
    /* 拉的手（力箭頭）：往下拉，重物上升 */
    const hand = el('g', {}, lv); el('path', { d: `M${pullX},${pullY0} L${pullX},${pullY0 + 62}`, stroke: '#e0533d', 'stroke-width': 5, 'marker-end': '' }, hand); el('path', { d: `M${pullX - 9},${pullY0 + 50} L${pullX},${pullY0 + 66} L${pullX + 9},${pullY0 + 50}`, fill: '#e0533d' }, hand); moveY(hand, PULL);
    const T1 = isFinite(Wt) ? +(Wt / strands).toFixed(2) + (p.unit || 'N') : strands > 1 ? 'W/' + strands : 'W', ask = p.ask === true || p.F === false || p.F === '?';
    if (p.tension && nMov) { const xs = [...Array(cols)].map((_, i) => (i - (cols - 1) / 2) * 4 * rP - rP); xs.flatMap(x => [x - rP, x + rP]).forEach((x, i) => { const y = yM - 26; el('path', { d: `M${x},${y} V${y - 34}`, stroke: '#2f6fd6', 'stroke-width': 5 }, lv); el('path', { d: `M${x - 9},${y - 30} L${x},${y - 47} L${x + 9},${y - 30} Z`, fill: '#2f6fd6' }, lv); txt(sv, ask ? '?' : T1, x + (i % 2 ? 12 : -12), y - 18, { anchor: i % 2 ? 'start' : 'end', size: 17, weight: 700, fill: '#2f6fd6', k: 'pl:T' + i }); }); }
    if (p.dist) { const D = typeof p.dist === 'object' ? p.dist : {}, h9 = D.h ?? '重物升 1 m', s9 = D.s ?? `繩子拉 ${strands} m`, xl = -beamW / 2 - 6, L9 = (x, y1, y2, t, c, an) => { el('path', { d: `M${x},${y1} V${y2} M${x - 7},${y1} h14 M${x - 7},${y2} h14`, stroke: c, 'stroke-width': 3, fill: 'none' }, sv); txt(sv, t, x + (an === 'end' ? -12 : 12), (y1 + y2) / 2 + 6, { anchor: an, size: 17, weight: 700, fill: c, k: 'pl:d' + t }); }; L9(nMov ? xl : -rP - 60, loadY + 50 - 40, loadY + 50, String(h9), '#2e9d55', 'end'); L9(pullX + 30, pullY0 + 78, pullY0 + 78 + Math.min(120, 40 * strands), String(s9), '#e0533d', 'start'); }
    const F = ask ? '?' : isFinite(Wt) ? `${+(Wt / strands).toFixed(2)}${p.unit || 'N'}` : `W/${strands}`; txt(sv, `F = ${strands === 1 && !ask ? wtxt : F}`, pullX + 22, pullY0 + 48, { anchor: 'start', size: 20, weight: 700, fill: '#e0533d', k: 'pl:F' });
    const info = strands === 1 ? '定滑輪：不省力，改變施力方向' : `${strands} 股繩撐住重物：施力 = W ÷ ${strands}，拉 ${strands} 公尺繩子重物才升 1 公尺`; (ask ? '' : p.dist && p.info == null ? '' : p.info != null ? String(p.info || '') : info).split('：').filter(Boolean).forEach((ln, i) => txt(sv, ln, 0, (loadY || 0) + 104 + i * 26, { size: 18, weight: i ? 600 : 700, fill: i ? SB2 : IK, k: 'pl:i' + i }));
    if (p.title) txt(sv, String(p.title), 0, top - 52, { size: 21, weight: 700, fill: SB2, k: 'pl:t' });
    return sv; };

  /* 別名 */
  const AL = { clock: ['analog_clock', 'wallclock', 'time', 'clockface', '時鐘', '時間'], ruler: ['measure', 'measuring', 'length_measure', '尺', '量長度'], protractor: ['angle_measure', '量角器', '量角度'], dice: ['die', '骰子', 'roll'], coin: ['coin_flip', 'coinflip', '硬幣', '擲硬幣'], pulley: ['pulleys', 'block_and_tackle', '滑輪', '滑輪組'] };
  Object.entries(AL).forEach(([k, as]) => as.forEach(a => { if (!R[a]) R[a] = q => R[k]({ ...q, kind: k, as: a }); }));
})();
