/* Kinema — 高中數學元件包：數線、單位圓、三角形（給三個條件，其餘由程式解）、圓錐曲線、分數、機率樹、數列、排列組合 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('math', { name: '高中數學', keys: ['數學', '學測', '指考', '分科', '數線', '不等式', '區間', '絕對值', '三角函數', '單位圓', '弧度', '正弦', '餘弦', '正切', '三角形', '正弦定理', '餘弦定理', '海龍', '面積', '外接圓', '內切圓', '重心', '圓錐曲線', '拋物線', '橢圓', '雙曲線', '焦點', '準線', '漸近線', '分數', '通分', '約分', '機率', '條件機率', '樹狀圖', '排列', '組合', '數列', '等差', '等比', '級數', '指數', '對數', 'math', 'trigonometry', 'unit circle', 'triangle', 'law of sines', 'law of cosines', 'parabola', 'ellipse', 'hyperbola', 'conic', 'fraction', 'probability', 'sequence', 'permutation', 'combination', 'inequality', 'number line'],
    tip: '數線／不等式用 numberline，三角函數用 unitcircle，解三角形用 triangle（只給已知的三個邊角，其餘程式算），圓錐曲線用 conic，分數用 fraction，機率用 probtree，數列用 sequence，排列組合用 combo。函數圖形用 axes＋plot。' });

  /* ---------- numberline ---------- */
  function parseIv(t) { /* '(-2,3]'、'x>=1'、'x<4'、'[0,∞)' → {a,b,ca,cb} */
    t = String(t).replace(/\s/g, '').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/∞|inf/gi, 'I');
    let m = t.match(/^([([])(-?I|-?[\d.\/]+),(-?I|-?[\d.\/]+)([)\]])$/); if (m) { const v = x => x === 'I' ? Infinity : x === '-I' ? -Infinity : pk.val(x, 0); return { a: v(m[2]), b: v(m[3]), ca: m[1] === '[', cb: m[4] === ']' }; }
    m = t.match(/^(-?[\d.\/]+)(<=|<)x(<=|<)(-?[\d.\/]+)$/); if (m) return { a: pk.val(m[1], 0), b: pk.val(m[4], 0), ca: m[2] === '<=', cb: m[3] === '<=' };
    m = t.match(/^x(>=|>|<=|<)(-?[\d.\/]+)$/); if (m) { const v = pk.val(m[2], 0); return m[1][0] === '>' ? { a: v, b: Infinity, ca: m[1] === '>=' } : { a: -Infinity, b: v, cb: m[1] === '<=' }; }
    return null;
  }
  D_('numberline', {
    subject: 'math', doc: '數線：標點、畫區間或不等式的解（實心＝包含、空心＝不包含），範圍自動',
    props: { points: "要標的點 [-2, 0.5, '√2', {x:3, label:'A'}]", intervals: "區間或不等式 ['(-2,3]', 'x>=1', '-1<x<=4']，多個會分層畫", range: '[最小, 最大]（選用，預設自動）' },
    keys: "'iv0'、'iv1'（第幾個區間）、點的 label",
    build(n, D, s) {
      const S = D.S, P = arr(s.points).map(p => typeof p === 'object' && p ? { x: pk.val(p.x, 0), label: p.label != null ? String(p.label) : fmt(pk.val(p.x, 0), 2) } : { x: pk.val(p, 0), label: String(p) });
      const I = arr(s.intervals).map(parseIv).filter(Boolean), fin = [0].concat(P.map(p => p.x), ...I.map(i => [i.a, i.b].filter(isFinite)));
      let [a, b] = s.range ? s.range.map(v => pk.val(v, 0)) : [Math.min(...fin), Math.max(...fin)]; if (!s.range) { const sp = Math.max(2, b - a); a = Math.floor(a - sp * 0.2); b = Math.ceil(b + sp * 0.2); }
      const W = S * 18, X = v => (v - a) / (b - a) * W;
      D.arrow(-S * 0.5, 0, W + S * 0.8, 0, { c: 'ink', lw: 2, head: 9 });
      const tk = pk.ticks(a, b, 10); tk.forEach(v => { D.line(X(v), -S * 0.2, X(v), S * 0.2, { c: 'ink', lw: 1.2 }); D.text(fmt(v, 2), X(v), S * 0.45, { size: 0.68, ay: 0, c: 'grey' }); });
      D.stage();
      I.forEach((iv, k) => { const y = -S * (0.9 + k * 0.9), c = pk.col(k), xa = isFinite(iv.a) ? X(iv.a) : -S * 0.3, xb = isFinite(iv.b) ? X(iv.b) : W + S * 0.6; D.key('iv' + k);
        D.line(xa, y, xb, y, { c, lw: 4 }); if (!isFinite(iv.b)) D.arrow(xb - S * 0.4, y, xb + S * 0.2, y, { c, lw: 4, head: 10 }); if (!isFinite(iv.a)) D.arrow(xa + S * 0.4, y, xa - S * 0.2, y, { c, lw: 4, head: 10 });
        [[iv.a, iv.ca], [iv.b, iv.cb]].forEach(([v, cl]) => { if (!isFinite(v)) return; D.line(X(v), y, X(v), 0, { c, lw: 1, dash: [3, 3] }); D.circle(X(v), y, S * 0.24, { c, lw: 2.2, f: cl ? c : 'bg', fa: 1 }); });
        D.key(null); });
      D.stage(); P.forEach(p => { D.key(p.label); D.dot(X(p.x), 0, S * 0.18, 'red'); D.label(p.label, X(p.x), 0, { size: 0.8, c: 'red', dirs: [[0, -1], [1, -1], [-1, -1]], r: S * 0.35 + I.length * S * 0.9 }); D.key(null); });
    }
  });

  /* ---------- unitcircle ---------- */
  const SPECIAL = { 0: ['0', '1', '0'], 30: ['π/6', '√3/2', '1/2'], 45: ['π/4', '√2/2', '√2/2'], 60: ['π/3', '1/2', '√3/2'], 90: ['π/2', '0', '1'], 120: ['2π/3', '-1/2', '√3/2'], 135: ['3π/4', '-√2/2', '√2/2'], 150: ['5π/6', '-√3/2', '1/2'], 180: ['π', '-1', '0'], 210: ['7π/6', '-√3/2', '-1/2'], 225: ['5π/4', '-√2/2', '-√2/2'], 240: ['4π/3', '-1/2', '-√3/2'], 270: ['3π/2', '0', '-1'], 300: ['5π/3', '1/2', '-√3/2'], 315: ['7π/4', '√2/2', '-√2/2'], 330: ['11π/6', '√3/2', '-1/2'] };
  D_('unitcircle', {
    subject: 'math', doc: '單位圓：角度 θ 的終邊、cos θ（x 座標）與 sin θ（y 座標）投影、特別角的值由程式算；可標出所有特別角。會動：{run:id} 角度繞一圈，sin、cos 跟著變',
    props: { angle: '角度（度），例 60', tan: 'true＝也畫 tan θ', special: 'true＝標出所有特別角', radian: 'true＝角度用弧度表示' },
    keys: "'sin'、'cos'、'tan'、'angle'",
    build(n, D, s) {
      const S = D.S, R = S * 6, th = num(s.angle, 60), t = th * Math.PI / 180, cx = Math.cos(t), sy = Math.sin(t), sp = SPECIAL[((Math.round(th) % 360) + 360) % 360];
      const ex = s.special ? S * 0.35 : S; D.line(-R - ex, 0, R + ex, 0, { c: 'grey', lw: 1.2 }); D.line(0, R + ex, 0, -R - ex, { c: 'grey', lw: 1.2 }); D.circle(0, 0, R, { c: 'ink', lw: 2 });
      if (!s.special) { D.text('1', R + S * 0.2, S * 0.5, { size: 0.7, ax: 0, c: 'grey' }); D.text('-1', -R - S * 0.2, S * 0.5, { size: 0.7, ax: 1, c: 'grey' }); D.text('1', S * 0.3, -R - S * 0.2, { size: 0.7, ax: 0, ay: 1, c: 'grey' }); }
      n.uc = { R };
      if (s.special) Object.keys(SPECIAL).forEach(k => { const a = k * Math.PI / 180; D.dot(R * Math.cos(a), -R * Math.sin(a), S * 0.1, 'grey'); });
      D.stage();
      const px = R * cx, py = -R * sy; n.uc.static = true;
      D.key('angle'); D.line(0, 0, px, py, { c: 'ink', lw: 2.4 }); D.arc(0, 0, S * 1.0, 0, -t, { c: 'gold', lw: 2 }); D.key(null);
      D.stage();
      D.key('cos'); D.line(0, 0, px, 0, { c: 'blue', lw: 4 }); D.key(null); D.key('sin'); D.line(px, 0, px, py, { c: 'red', lw: 4 }); D.key(null);
      D.dot(px, py, S * 0.2, 'ink');
      if (s.tan && Math.abs(cx) > 0.05) { D.key('tan'); const ty = -R * Math.tan(t); if (Math.abs(ty) < R * 2.2) { D.line(R, 0, R, ty, { c: 'green', lw: 3 }); D.line(0, 0, R, ty, { c: 'green', lw: 1, dash: [4, 4] }); D.label('tan θ = ' + fmt(Math.tan(t), 3), R, ty / 2, { size: 0.78, c: 'green', dirs: [[1, 0]] }); } D.key(null); }
      D.stage();
      if (s.special) Object.keys(SPECIAL).forEach(k => { const a = k * Math.PI / 180, q = SPECIAL[k], str = s.radian ? q[0] : k + '°', [w, h] = D.measure(str, { size: 0.62 }); D.text(str, (R + S * 0.35 + w / 2 + 2) * Math.cos(a), -(R + S * 0.3 + h / 2 + 2) * Math.sin(a), { size: 0.62, c: 'grey', bg: true }); });
      { const str = 'θ=' + (s.radian && sp ? sp[0] : th + '°'), cands = []; [1.9, 2.5, 3.2].forEach(r => [-t / 2, -t / 2 + 0.25, -t / 2 - 0.25].forEach(a => cands.push([S * r * Math.cos(a), S * r * Math.sin(a)]))); D.key('angle'); D.label(str, 0, 0, { size: 0.8, c: 'gold', cands }); D.key(null); }
      const cv = sp ? sp[1] : fmt(cx, 3), sv = sp ? sp[2] : fmt(sy, 3);
      D.label('(' + cv + ', ' + sv + ')', px, py, { size: 0.82, c: 'ink', dirs: [[Math.sign(cx) || 1, -Math.sign(sy) || -1], [Math.sign(cx) || 1, 0]] });
      D.label('cos θ = ' + cv, px / 2, 0, { size: 0.8, c: 'blue', dirs: [[0, sy >= 0 ? 1 : -1]] }); D.label('sin θ = ' + sv, px, py / 2, { size: 0.8, c: 'red', dirs: [[cx >= 0 ? 1 : -1, 0], [cx >= 0 ? -1 : 1, 0]] });
    },
    live(n, pen, t) { if (!t) return; const R = n.uc.R, a = t * 0.9, x = R * Math.cos(a), y = -R * Math.sin(a), ctx = pen.ctx; ctx.lineWidth = 3; ctx.strokeStyle = pen.col('blue'); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, 0); ctx.stroke(); ctx.strokeStyle = pen.col('red'); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y); ctx.stroke(); ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = pen.col('yellow'); ctx.beginPath(); ctx.arc(x, y, R * 0.04, 0, 6.283); ctx.fill(); }
  });

  /* ---------- triangle ---------- */
  function solveTri(g) { /* g: {a,b,c,A,B,C}（角度用度）→ 補齊；回傳 null 表示條件不夠或不可能 */
    const d = Math.PI / 180, o = Object.assign({}, g), has = k => o[k] != null && isFinite(o[k]);
    for (let it = 0; it < 6; it++) {
      const angs = ['A', 'B', 'C'].filter(has); if (angs.length === 2) { const m = ['A', 'B', 'C'].find(k => !has(k)); o[m] = 180 - o[angs[0]] - o[angs[1]]; }
      const sides = ['a', 'b', 'c'].filter(has);
      if (sides.length === 3 && ['A', 'B', 'C'].some(k => !has(k))) { const { a, b, c } = o; o.A = Math.acos((b * b + c * c - a * a) / (2 * b * c)) / d; o.B = Math.acos((a * a + c * c - b * b) / (2 * a * c)) / d; o.C = 180 - o.A - o.B; }
      ['a', 'b', 'c'].forEach(x => { const X = x.toUpperCase(), others = ['a', 'b', 'c'].filter(y => y !== x); if (!has(x) && has(X) && others.every(has)) { const [p, q] = others; o[x] = Math.sqrt(o[p] * o[p] + o[q] * o[q] - 2 * o[p] * o[q] * Math.cos(o[X] * d)); } });
      const pair = ['a', 'b', 'c'].find(x => has(x) && has(x.toUpperCase())); if (pair) { const k = o[pair] / Math.sin(o[pair.toUpperCase()] * d); ['a', 'b', 'c'].forEach(x => { const X = x.toUpperCase(); if (!has(x) && has(X)) o[x] = k * Math.sin(o[X] * d); if (has(x) && !has(X)) { const v = Math.asin(Math.min(1, o[x] / k)) / d; o[X] = v; } }); }
    }
    if (!['a', 'b', 'c', 'A', 'B', 'C'].every(has) || o.A <= 0 || o.B <= 0 || o.C <= 0) return null; return o;
  }
  K.pk.solveTri = solveTri;
  D_('triangle', {
    subject: 'math', doc: '三角形：只給已知的三個條件（邊 a,b,c、角 A,B,C 度），其餘邊角、面積、外接圓半徑由程式用正弦／餘弦定理算出並標好。可加高、中線、外接圓、內切圓、重心',
    props: { a: '邊 a（對角 A）', b: '邊 b', c: '邊 c', A: '角 A（度）', B: '角 B', C: '角 C', show: "要畫的 ['height','median','circumcircle','incircle','centroid']", given: "標成已知的 ['a','B','c']（其他標成算出來的；預設照給的）", info: 'false＝不列算出來的數值' },
    keys: "'a'、'b'、'c'、'A'、'B'、'C'、'height'、'circumcircle'、'incircle'",
    build(n, D, s) {
      const S = D.S, g = {}; ['a', 'b', 'c', 'A', 'B', 'C'].forEach(k => { if (s[k] != null) { const v = pk.val(s[k], null); if (v != null && v > 0) g[k] = v; } });   /* 0 或負數＝未知（模型常把要算的角寫成 0） */
      if (Object.keys(g).length < 3) { g.a = g.a || 5; g.b = g.b || 6; g.c = g.c || 7; }
      const o = solveTri(g); if (!o) { D.text('這三個條件組不成三角形', 0, 0, { size: 1, c: 'red' }); return; }
      const k = S * 12 / Math.max(o.a, o.b, o.c), d = Math.PI / 180;
      const Bp = [0, 0], Cp = [o.a * k, 0], Ap = [o.c * k * Math.cos(o.B * d), -o.c * k * Math.sin(o.B * d)];
      const given = arr(s.given).length ? arr(s.given) : Object.keys(g), show = arr(s.show);
      D.poly([Ap, Bp, Cp], true, { c: 'ink', lw: 2.4, f: 'blue', fa: 0.06 });
      const cen = [(Ap[0] + Bp[0] + Cp[0]) / 3, (Ap[1] + Bp[1] + Cp[1]) / 3];
      [['A', Ap], ['B', Bp], ['C', Cp]].forEach(([nm, p]) => { const dx = p[0] - cen[0], dy = p[1] - cen[1], L = Math.hypot(dx, dy); D.text(nm, p[0] + dx / L * S * 0.9, p[1] + dy / L * S * 0.9, { size: 0.95, weight: 700 }); });
      D.stage();
      const angL = [], V = { A: [Ap, Bp, Cp], B: [Bp, Cp, Ap], C: [Cp, Ap, Bp] };
      ['A', 'B', 'C'].forEach(nm => { const [p, q, r] = V[nm], a1 = Math.atan2(q[1] - p[1], q[0] - p[0]), a2 = Math.atan2(r[1] - p[1], r[0] - p[0]); let s0 = a1, s1 = a2; let dd = s1 - s0; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; const gv = given.includes(nm); D.key(nm); D.arc(p[0], p[1], S * 1.1, s0, s0 + dd, { c: gv ? 'gold' : 'teal', lw: 2 }); const mid = s0 + dd / 2; angL.push([nm, fmt(o[nm], 1) + '°', p[0] + Math.cos(mid) * S * 1.15, p[1] + Math.sin(mid) * S * 1.15, mid, gv]); D.key(null); });
      D.stage();
      const area = 0.5 * o.a * o.c * Math.sin(o.B * d), Rc = o.a / (2 * Math.sin(o.A * d)), r = 2 * area / (o.a + o.b + o.c);
      if (show.includes('height')) { D.key('height'); D.line(Ap[0], Ap[1], Ap[0], 0, { c: 'purple', lw: 1.6, dash: [5, 4] }); if (Ap[0] < 0 || Ap[0] > Cp[0]) D.line(Math.min(0, Ap[0]), 0, Math.max(Cp[0], Ap[0]), 0, { c: 'grey', lw: 1, dash: [3, 3] }); D.rect(Ap[0] - (Ap[0] > Cp[0] / 2 ? S * 0.45 : 0), -S * 0.45, S * 0.45, S * 0.45, 0, { c: 'purple', lw: 1 }); D.label('h = ' + fmt(-Ap[1] / k, 2), Ap[0], Ap[1] / 2, { size: 0.75, c: 'purple', dirs: [[1, 0], [-1, 0]] }); D.key(null); }
      if (show.includes('median')) { D.key('median'); D.line(Ap[0], Ap[1], Cp[0] / 2, 0, { c: 'green', lw: 1.5, dash: [6, 4] }); D.line(Bp[0], Bp[1], (Ap[0] + Cp[0]) / 2, (Ap[1] + Cp[1]) / 2, { c: 'green', lw: 1.5, dash: [6, 4] }); D.line(Cp[0], Cp[1], Ap[0] / 2, Ap[1] / 2, { c: 'green', lw: 1.5, dash: [6, 4] }); D.key(null); }
      if (show.includes('centroid') || show.includes('median')) { D.dot(cen[0], cen[1], S * 0.16, 'green'); D.label('G', cen[0], cen[1], { size: 0.75, c: 'green' }); }
      if (show.includes('circumcircle')) { D.key('circumcircle'); const ax = Ap[0], ay = Ap[1], ux = Cp[0] / 2, uy = (ax * ax + ay * ay - 2 * ux * ax) / (2 * ay); D.circle(ux, uy, Rc * k, { c: 'red', lw: 1.5, dash: [6, 4] }); D.dot(ux, uy, S * 0.14, 'red'); D.key(null); }
      if (show.includes('incircle')) { D.key('incircle'); const P = o.a + o.b + o.c, ix = (o.a * Ap[0] + o.b * Bp[0] + o.c * Cp[0]) / P, iy = (o.a * Ap[1] + o.b * Bp[1] + o.c * Cp[1]) / P; D.circle(ix, iy, r * k, { c: 'blue', lw: 1.5 }); D.dot(ix, iy, S * 0.14, 'blue'); D.key(null); }
      D.stage();
      [['a', Bp, Cp], ['b', Cp, Ap], ['c', Ap, Bp]].forEach(([nm, p, q]) => { const gv = given.includes(nm), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = mx - cen[0], dy = my - cen[1], L = Math.hypot(dx, dy) || 1, str = nm + ' = ' + fmt(o[nm], 2), [w, h] = D.measure(str, { size: 0.8 }); D.key(nm); const off = S * 0.5 + Math.abs(dx / L) * w / 2 + Math.abs(dy / L) * h / 2; D.label(str, mx, my, { size: 0.8, c: gv ? 'gold' : 'teal', weight: gv ? 700 : 400, cands: [0, 0.15, -0.15, 0.3, -0.3].map(t => [mx + (q[0] - p[0]) * t + dx / L * off, my + (q[1] - p[1]) * t + dy / L * off]).concat([[mx + dx / L * (off + S), my + dy / L * (off + S)]]) }); D.key(null); });
      D.stage(); angL.forEach(([nm, str, x, y, mid, gv]) => { const P = V[nm][0], cands = []; [1.9, 2.4, 3.0, 3.6, 4.3].forEach(r => [0, 0.18, -0.18].forEach(da => cands.push([P[0] + Math.cos(mid + da) * S * r, P[1] + Math.sin(mid + da) * S * r]))); D.key(nm); D.label(str, x, y, { size: 0.72, c: gv ? 'gold' : 'teal', weight: gv ? 700 : 400, cands }); D.key(null); });
      if (s.info !== false) { D.stage(); const lines = ['面積 = ½·a·c·sin B = ' + fmt(area, 2), '外接圓半徑 R = a / (2 sin A) = ' + fmt(Rc, 2)]; if (show.includes('incircle')) lines.push('內切圓半徑 r = ' + fmt(r, 2)); lines.forEach((t, i) => D.foot(t, { x: Cp[0] / 2, size: 0.75, c: 'grey', gap: i ? 0.2 : 0.7 })); }
    }
  });

  /* ---------- conic ---------- */
  D_('conic', {
    subject: 'math', doc: '圓錐曲線：拋物線、橢圓、雙曲線、圓，焦點、準線、漸近線、頂點與方程式由程式算出並標好。會動：{run:id} 一點沿曲線走，顯示到焦點（與準線）距離的關係',
    props: { kind: "'parabola'｜'ellipse'｜'hyperbola'｜'circle'", eq: "直接給方程式最準：'y^2=8x'、'x^2=-12y'、'x^2/25+y^2/9=1'、'x^2/16-y^2/9=1'", a: '橢圓／雙曲線的 a（拋物線用 p：y²=4px）', b: 'b', p: '拋物線焦距 p（y²=8x 的 p 是 2）', r: '圓的半徑', vertical: 'true＝開口向上（拋物線）或焦點在 y 軸' },
    keys: "'curve'、'focus'、'directrix'、'asymptote'",
    build(n, D, s) {
      let S = D.S, kind = String(s.kind || (/y\^2\s*=|x\^2\s*=|[²]\s*=/.test(String(s.eq || '')) ? 'parabola' : /-/.test(String(s.eq || '')) ? 'hyperbola' : 'ellipse')), vt = !!s.vertical; let a = num(s.a, kind === 'hyperbola' ? 2 : 4), b = num(s.b, kind === 'hyperbola' ? 1.5 : 2.5); let p = num(s.p, 1.5); const r = num(s.r, 3);
      /* eq：直接給方程式（'y^2=8x'、'x^2=-12y'、'x^2/25+y^2/9=1'、'x^2/16-y^2/9=1'），係數由程式換算，模型不用自己算 p、a、b */
      const EQ = String(s.eq || s.equation || '').replace(/\s|²/g, m => m === '²' ? '^2' : '').toLowerCase();
      if (EQ) { let m;
        if ((m = EQ.match(/^y\^2=([+-]?[\d.]*)x$/))) { const c = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : +m[1]; p = c / 4; }
        else if ((m = EQ.match(/^x\^2=([+-]?[\d.]*)y$/))) { const c = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : +m[1]; p = c / 4; vt = true; }
        else if ((m = EQ.match(/^x\^2\/([\d.]+)([+-])y\^2\/([\d.]+)=1$/))) { a = Math.sqrt(+m[1]); b = Math.sqrt(+m[3]); if (m[2] === '+' && b > a) { const t = a; a = b; b = t; vt = true; } }
      }
      const flip = kind === 'parabola' && p < 0; if (flip) p = -p;   /* 開口向左／向下 */
      if (kind === 'ellipse' && b > a && !vt) { const t = a; a = b; b = t; }
      const ext = kind === 'parabola' ? p * 4 : kind === 'circle' ? r * 1.4 : kind === 'hyperbola' ? Math.max(a, b) * 2.6 : Math.max(a, b) * 1.35;
      const k = S * 7 / ext, T = (x, y) => { if (flip) x = -x; return vt ? [y * k, -x * k] : [x * k, -y * k]; }, E = S * 7.6;
      D.line(-E, 0, E, 0, { c: 'grey', lw: 1 }); D.line(0, E * (kind === 'parabola' ? 0.95 : 0.8), 0, -E * (kind === 'parabola' ? 0.95 : 0.8), { c: 'grey', lw: 1 });
      D.text(vt ? 'x' : 'x', E + S * 0.2, 0, { size: 0.7, ax: 0, c: 'grey' }); D.text('y', 0, -E * (kind === 'parabola' ? 0.95 : 0.8) - S * 0.2, { size: 0.7, ay: 1, c: 'grey' });
      D.stage(); const pts = [], F = []; let eq = '', dir = null, asy = null;
      D.key('curve');
      if (kind === 'parabola') { for (let i = -40; i <= 40; i++) { const y = i / 40 * Math.sqrt(4 * p * ext); pts.push(T(y * y / (4 * p), y)); } D.curve(pts, { c: 'blue', lw: 3 }); F.push([p, 0]); dir = p; eq = vt ? 'x² = ' + fmt((flip ? -4 : 4) * p) + 'y' : 'y² = ' + fmt((flip ? -4 : 4) * p) + 'x'; n.cn = { kind, p, T }; }
      else if (kind === 'circle') { D.circle(0, 0, r * k, { c: 'blue', lw: 3 }); eq = 'x² + y² = ' + fmt(r * r); F.push([0, 0]); }
      else if (kind === 'ellipse') { for (let i = 0; i <= 72; i++) { const t = i / 72 * 6.2832; pts.push(T(a * Math.cos(t), b * Math.sin(t))); } D.curve(pts, { c: 'blue', lw: 3 }); const c = Math.sqrt(Math.max(0, a * a - b * b)); F.push([c, 0], [-c, 0]); eq = vt ? 'x²/' + fmt(b * b) + ' + y²/' + fmt(a * a) + ' = 1' : 'x²/' + fmt(a * a) + ' + y²/' + fmt(b * b) + ' = 1'; n.cn = { kind, a, b, T, c }; }
      else { [1, -1].forEach(sg => { const P = []; for (let i = -30; i <= 30; i++) { const t = i / 30 * Math.acosh(ext / a); P.push(T(sg * a * Math.cosh(t), b * Math.sinh(t))); } D.curve(P, { c: 'blue', lw: 3 }); }); const c = Math.sqrt(a * a + b * b); F.push([c, 0], [-c, 0]); asy = b / a; eq = vt ? 'y²/' + fmt(a * a) + ' − x²/' + fmt(b * b) + ' = 1' : 'x²/' + fmt(a * a) + ' − y²/' + fmt(b * b) + ' = 1'; n.cn = { kind, a, b, T, c }; }
      D.key(null); D.stage();
      if (asy) { D.key('asymptote'); [1, -1].forEach(sg => { const p1 = T(-ext, -sg * asy * ext), p2 = T(ext, sg * asy * ext); D.line(p1[0], p1[1], p2[0], p2[1], { c: 'grey', lw: 1.2, dash: [6, 5] }); }); D.key(null); }
      if (dir != null) { D.key('directrix'); const p1 = T(-dir, -ext * 0.9), p2 = T(-dir, ext * 0.9); D.line(p1[0], p1[1], p2[0], p2[1], { c: 'red', lw: 1.6, dash: [6, 5] }); D.label('準線 ' + (vt ? 'y' : 'x') + ' = ' + fmt(flip ? dir : -dir), p2[0], p2[1], { size: 0.72, c: 'red' }); D.key(null); }
      D.key('focus'); F.forEach(f => { const q = T(f[0], f[1]); D.dot(q[0], q[1], S * 0.18, 'red'); }); D.key(null);
      D.stage(); if (kind !== 'circle') F.forEach((f, i) => { const q = T(f[0], f[1]); D.label((kind === 'parabola' ? 'F' : 'F' + (i + 1)) + '(' + fmt(vt ? f[1] : (flip ? -f[0] : f[0])) + ', ' + fmt(vt ? (flip ? -f[0] : f[0]) : f[1]) + ')', q[0], q[1], { size: 0.72, c: 'red' }); });
      if (kind === 'ellipse' || kind === 'hyperbola') { const q = T(a, 0); D.dot(q[0], q[1], S * 0.12, 'ink'); D.label('頂點 (' + (vt ? '0, ' + fmt(a) : fmt(a) + ', 0') + ')', q[0], q[1], { size: 0.68, c: 'grey' }); }
      D.foot(eq, { size: 1, weight: 700, c: 'blue', gap: 0.6 });
      if (kind === 'ellipse') D.foot('到兩焦點距離和 = 2a = ' + fmt(2 * a), { size: 0.75, c: 'grey', gap: 0.3 });
      if (kind === 'hyperbola') D.foot('到兩焦點距離差 = 2a = ' + fmt(2 * a) + '，漸近線 y = ±' + fmt(vt ? a / b : b / a, 3) + 'x', { size: 0.75, c: 'grey', gap: 0.3 });
      if (kind === 'parabola') D.foot('到焦點距離 = 到準線距離', { size: 0.75, c: 'grey', gap: 0.3 });
    },
    live(n, pen, t) {
      const c = n.cn; if (!c || !t) return; const ctx = pen.ctx; let P, foc = [];
      if (c.kind === 'parabola') { const y = Math.sin(t * 0.8) * Math.sqrt(4 * c.p * c.p * 9); P = c.T(y * y / (4 * c.p), y); foc = [c.T(c.p, 0), c.T(-c.p, y)]; }
      else if (c.kind === 'ellipse') { const a = t * 0.8; P = c.T(c.a * Math.cos(a), c.b * Math.sin(a)); foc = [c.T(c.c, 0), c.T(-c.c, 0)]; }
      else if (c.kind === 'hyperbola') { const u = Math.sin(t * 0.8) * 1.4; P = c.T(c.a * Math.cosh(u), c.b * Math.sinh(u)); foc = [c.T(c.c, 0), c.T(-c.c, 0)]; }
      if (!P) return; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ['gold', 'green'].forEach((col, i) => { if (!foc[i]) return; ctx.strokeStyle = pen.col(col); ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.lineTo(foc[i][0], foc[i][1]); ctx.stroke(); }); ctx.setLineDash([]); ctx.fillStyle = pen.col('yellow'); ctx.beginPath(); ctx.arc(P[0], P[1], 6, 0, 6.283); ctx.fill();
    }
  });

  /* ---------- fraction ---------- */
  D_('fraction', {
    subject: 'math', doc: '分數圖：圓餅或長條，一次可放幾個分數比較大小或相加（通分後的格子由程式切好）',
    props: { values: "分數 ['3/4', '2/3']", kind: "'pie' 圓餅（預設）｜'bar' 長條", op: "'add' 相加｜'compare' 比大小（選用，會寫出通分過程）" },
    keys: '第幾個分數：f0、f1',
    build(n, D, s) {
      const S = D.S, V = arr(s.values || ['3/4']).slice(0, 4).map(v => { const m = String(v).match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/); return m ? [+m[1], Math.max(1, +m[2])] : [1, 2]; });
      const gcd = (a, b) => b ? gcd(b, a % b) : a, lcm = V.reduce((l, [, d]) => l * d / gcd(l, d), 1), op = s.op, bar = s.kind === 'bar';
      const cell = bar ? S * 14 : S * 2.6, gap = bar ? S * 2.6 : S * 6.8;
      V.forEach(([nu, de], i) => { D.key('f' + i); const c = pk.col(i), whole = Math.max(1, Math.ceil(nu / de));
        for (let w = 0; w < whole; w++) {
          if (bar) { const y = i * gap + w * S * 1.4, sub = op ? lcm : de, mul = sub / de; for (let k = 0; k < sub; k++) { const on = w * de + Math.floor(k / mul) < nu; D.rect(k * cell / sub, y, cell / sub, S * 1.2, 0, { c, lw: 1.2, f: on ? c : null, fa: 0.45 }); } }
          else { const cx = i * gap + w * cell * 2.3, sub = op ? lcm : de, mul = sub / de; for (let k = 0; k < sub; k++) { const a0 = -Math.PI / 2 + k / sub * 6.2832, a1 = a0 + 6.2832 / sub, on = w * de + Math.floor(k / mul) < nu, pts = [[cx, 0]]; for (let j = 0; j <= 8; j++) { const a = a0 + (a1 - a0) * j / 8; pts.push([cx + cell * Math.cos(a), cell * Math.sin(a)]); } D.poly(pts, true, { c, lw: 1.2, f: on ? c : null, fa: 0.45 }); } }
        }
        const lab = nu + '/' + de + (op ? ' = ' + (nu * lcm / de) + '/' + lcm : '');
        if (bar) D.text(lab, -S * 0.6, i * gap + S * 0.6, { size: 0.95, ax: 1, weight: 700, c }); else D.text(lab, i * gap + (whole - 1) * cell * 1.15, cell + S * 0.8, { size: 0.95, ay: 0, weight: 700, c });
        D.key(null); });
      if (op) { D.stage(); const tot = V.reduce((a, [nu, de]) => a + nu * lcm / de, 0), g = gcd(tot, lcm), bb = D.bounds(); let t;
        if (op === 'add') t = V.map(([nu, de]) => (nu * lcm / de) + '/' + lcm).join(' + ') + ' = ' + tot + '/' + lcm + (g > 1 ? ' = ' + tot / g + '/' + lcm / g : '');
        else { const vs = V.map(([nu, de]) => nu / de); const ord = vs.map((v, i) => i).sort((x, y) => vs[y] - vs[x]); t = '通分到 ' + lcm + '：' + ord.map(i => V[i][0] + '/' + V[i][1]).join(' > '); }
        D.text(t, (bb[0] + bb[2]) / 2, bb[3] + S * 0.9, { size: 0.95, ay: 0, c: 'ink' }); }
    }
  });

  /* ---------- probtree ---------- */
  D_('probtree', {
    subject: 'math', doc: '機率樹狀圖：每一層給事件與機率（可依前一層不同），每條路徑的乘積機率由程式算好列在最右邊',
    props: { levels: "每層的分支：[{'晴':0.6,'雨':0.4}, {'準時':0.9,'遲到':0.1}]；條件不同時第二層寫成 {'晴':{'準時':0.9,'遲到':0.1},'雨':{'準時':0.6,'遲到':0.4}}", target: "要加總的路徑結尾名稱，例 '遲到'（會算總機率）" },
    keys: '路徑名稱，例 "晴→遲到"',
    build(n, D, s) {
      const S = D.S, L = arr(s.levels).slice(0, 3); if (!L.length) L.push({ 正面: 0.5, 反面: 0.5 });
      const paths = []; const walk = (lv, pre, pr) => { if (lv >= L.length) { paths.push({ pre, pr }); return; } let br = L[lv]; if (pre.length && br[pre[pre.length - 1]] && typeof br[pre[pre.length - 1]] === 'object') br = br[pre[pre.length - 1]]; Object.keys(br).forEach(k => { if (typeof br[k] === 'object') return; walk(lv + 1, pre.concat(k), pr * pk.val(br[k], 0)); }); };
      walk(0, [], 1);
      const dx = S * 6.2, dy = S * 1.6, NL = paths.length; const Y = {}; paths.forEach((p, i) => { Y[p.pre.join('→')] = (i - (NL - 1) / 2) * dy; });
      const yOf = pre => { if (!pre.length) return 0; const keys = paths.filter(p => p.pre.slice(0, pre.length).join('→') === pre.join('→')).map(p => Y[p.pre.join('→')]); return keys.reduce((a, b) => a + b, 0) / keys.length; };
      const seen = {}, PL = []; D.dot(0, 0, S * 0.18, 'ink');
      paths.forEach(p => { for (let l = 0; l < p.pre.length; l++) { const pre = p.pre.slice(0, l + 1), key = pre.join('→'); if (seen[key]) continue; seen[key] = 1; const x0 = l * dx, y0 = yOf(pre.slice(0, l)), x1 = (l + 1) * dx - S * 1.6, y1 = yOf(pre); D.step(0); D.stage(); D.key(key);
        let br = L[l]; if (l && br[pre[l - 1]] && typeof br[pre[l - 1]] === 'object') br = br[pre[l - 1]]; const pv = br[pre[l]];
        D.line(x0, y0, x1, y1, { c: 'grey', lw: 1.6 }); D.text(pre[l], x1 + S * 0.2, y1, { size: 0.85, ax: 0, weight: 700, c: pk.col(l) }); PL.push([String(pv), x0, y0, x1, y1, key]); D.key(null);
        if (l < p.pre.length - 1) { } } });
      D.stage(); PL.forEach(([str, x0, y0, x1, y1, key]) => { D.key(key); const c = K.sideCands(D, str, x0, y0, x1, y1, { size: 0.72 }); D.label(str, (x0 + x1) / 2, (y0 + y1) / 2, { size: 0.72, c: 'grey', cands: y1 < y0 ? c.filter((_, i) => i % 2 === 0).concat(c) : c.filter((_, i) => i % 2 === 1).concat(c) }); D.key(null); });
      const xr = D.bounds()[2] + S * 0.7; let tot = 0; const tg = s.target != null ? String(s.target) : null;
      paths.forEach(p => { const y = Y[p.pre.join('→')], on = tg && p.pre.includes(tg); if (on) tot += p.pr; D.key(p.pre.join('→')); D.text('P = ' + fmt(p.pr, 4), xr, y, { size: 0.78, ax: 0, c: on ? 'red' : 'ink', weight: on ? 700 : 400 }); D.key(null); });
      if (tg) { const bb = D.bounds(); D.text('P(' + tg + ') = ' + paths.filter(p => p.pre.includes(tg)).map(p => fmt(p.pr, 4)).join(' + ') + ' = ' + fmt(tot, 4), (bb[0] + bb[2]) / 2, bb[3] + S * 0.8, { size: 0.9, ay: 0, c: 'red', weight: 700 }); }
    }
  });

  /* ---------- sequence ---------- */
  D_('sequence', {
    subject: 'math', doc: '數列長條圖：等差或等比（或直接給數字），每一項的值、公差／公比、前 n 項和由程式算好',
    props: { kind: "'arith' 等差｜'geo' 等比｜'list' 直接給", a1: '首項', d: '公差', r: '公比', n: '項數（≤12）', list: '直接給的數列 [1,1,2,3,5,8]', sum: 'true＝寫出前 n 項和' },
    keys: "'a1'…'an'、'sum'",
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'arith'), N = Math.min(12, Math.max(2, num(s.n, 6))), a1 = num(s.a1, kind === 'geo' ? 1 : 2), d = num(s.d, 3), r = num(s.r, 2);
      const v = kind === 'list' ? arr(s.list).slice(0, 12).map(x => num(x, 0)) : Array.from({ length: N }, (_, i) => kind === 'geo' ? a1 * Math.pow(r, i) : a1 + d * i);
      const mx = Math.max(...v.map(Math.abs), 1e-9), H = S * 9, w = Math.min(S * 1.8, S * 18 / v.length), gap = w * 0.35;
      D.line(-gap, 0, v.length * (w + gap), 0, { c: 'ink', lw: 1.6 });
      v.forEach((x, i) => { const h = x / mx * H, X = i * (w + gap); D.step(0); D.key('a' + (i + 1)); D.rect(X, Math.min(0, -h), w, Math.abs(h), 3, { c: pk.col(0), f: pk.col(0), fa: 0.35, lw: 1.4 }); D.text(fmt(x, 3), X + w / 2, (h >= 0 ? -h : -h) - (h >= 0 ? S * 0.25 : -S * 0.25), { size: Math.min(0.72, w / S * 0.42), ay: h >= 0 ? 1 : 0, c: 'ink' }); D.text('a' + (i + 1), X + w / 2, (h >= 0 ? S * 0.3 : -S * 0.3), { size: 0.62, ay: h >= 0 ? 0 : 1, c: 'grey' }); D.key(null); });
      if (kind !== 'list' && v.length > 1) { D.stage(); const i = 1, X0 = (w + gap) * 0 + w / 2, X1 = (w + gap) * 1 + w / 2, y0 = -v[0] / mx * H, y1 = -v[1] / mx * H; const lab = kind === 'geo' ? '×' + fmt(r, 3) : (d >= 0 ? '+' : '') + fmt(d, 3); D.curve([[X0, Math.min(y0, y1) - S * 1.6], [(X0 + X1) / 2, Math.min(y0, y1) - S * 2.4], [X1, Math.min(y0, y1) - S * 1.6]], { c: 'red', lw: 1.6 }); D.text(lab, (X0 + X1) / 2, Math.min(y0, y1) - S * 2.6, { size: 0.8, ay: 1, c: 'red', weight: 700 }); void i; }
      if (s.sum !== false) { D.stage(); D.key('sum'); const Sn = v.reduce((a, b) => a + b, 0), bb = D.bounds(); const f = kind === 'arith' ? 'Sₙ = n(a₁ + aₙ)/2 = ' + v.length + '×(' + fmt(v[0], 3) + ' + ' + fmt(v[v.length - 1], 3) + ')/2 = ' + fmt(Sn, 4) : kind === 'geo' ? 'Sₙ = a₁(rⁿ − 1)/(r − 1) = ' + fmt(Sn, 4) : '總和 = ' + fmt(Sn, 4); D.text(f, (bb[0] + bb[2]) / 2, bb[3] + S * 0.7, { size: 0.85, ay: 0, c: 'teal' }); D.text(kind === 'arith' ? 'aₙ = a₁ + (n − 1)d' : kind === 'geo' ? 'aₙ = a₁·rⁿ⁻¹' : '', (bb[0] + bb[2]) / 2, bb[3] + S * 1.9, { size: 0.75, ay: 0, c: 'grey' }); D.key(null); }
    }
  });

  /* ---------- combo ---------- */
  D_('combo', {
    subject: 'math', doc: '排列組合：n 個東西選 r 個，畫出格子／球，算出 P(n,r)、C(n,r) 與公式；small 時列出全部情況',
    props: { n: '總數（≤10）', r: '選幾個', order: 'true＝排列（有順序），false＝組合', items: "東西的名字 ['甲','乙','丙','丁']（選用）", list: 'true＝列出所有情況（≤20 種時）' },
    keys: "'slots'、'formula'、'list'",
    build(n, D, s) {
      const S = D.S, N = Math.min(10, Math.max(1, num(s.n, 4))), R = Math.min(N, Math.max(0, num(s.r, 2))), ord = !!s.order, it = arr(s.items).length ? arr(s.items).map(String).slice(0, N) : 'ABCDEFGHIJ'.slice(0, N).split('');
      const f = x => { let p = 1; for (let i = 2; i <= x; i++) p *= i; return p; }, P = f(N) / f(N - R), C = P / f(R);
      it.forEach((t, i) => { D.circle(i * S * 1.8, 0, S * 0.7, { c: pk.col(i), f: pk.col(i), fa: 0.25, lw: 1.6 }); D.text(t, i * S * 1.8, 0, { size: 0.8, weight: 700, solo: true }); });
      D.stage(); D.key('slots'); const sx = (N - 1) * S * 0.9 - (R - 1) * S * 1.3; for (let k = 0; k < R; k++) { D.rect(sx + k * S * 2.6 - S * 0.9, S * 2, S * 1.8, S * 1.8, 4, { c: 'ink', lw: 1.6 }); D.text(String(N - k), sx + k * S * 2.6, S * 2.9, { size: 0.9, weight: 700, c: 'blue' }); if (k < R - 1) D.text('×', sx + k * S * 2.6 + S * 1.3, S * 2.9, { size: 0.9, c: 'grey' }); } D.key(null);
      D.stage(); D.key('formula'); const cx = (N - 1) * S * 0.9;
      D.foot(ord ? 'P(' + N + ',' + R + ') = ' + N + '!/(' + (N - R) + ')! = ' + P : 'C(' + N + ',' + R + ') = ' + N + '!/(' + R + '!·' + (N - R) + '!) = ' + C, { x: cx, size: 1, weight: 700, c: 'teal', gap: 0.8 });
      if (!ord) D.foot('先排列 ' + P + ' 種，每組被重複算了 ' + R + '! = ' + f(R) + ' 次', { x: cx, size: 0.75, c: 'grey', gap: 0.3 }); D.key(null);
      const tot = ord ? P : C; if (s.list && tot <= 20 && R > 0) { D.stage(); D.key('list'); const out = []; const rec = (pre, rest) => { if (pre.length === R) { out.push(pre); return; } rest.forEach((x, i) => rec(pre.concat(x), ord ? rest.filter((_, j) => j !== i) : rest.slice(i + 1))); }; rec([], it); const cols = Math.min(6, out.length), y0 = D.bounds()[3] + S * 0.7; out.forEach((o, i) => D.text(o.join(''), cx + (i % cols - (cols - 1) / 2) * S * 2.6, y0 + Math.floor(i / cols) * S * 1.1, { size: 0.8, ay: 0, c: 'ink' })); D.key(null); }
    }
  });
})(Kinema);
