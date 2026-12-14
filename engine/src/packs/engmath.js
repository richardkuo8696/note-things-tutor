/* Kinema — 工程數學與工程元件包：相量、傅立葉級數、斜率場、複數平面、摺積；樑的剪力彎矩圖、控制方塊圖、齒輪系、應力應變曲線 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt, C = pk.cx;
  K.defPack('engmath', { name: '工程數學', keys: ['工程數學', '工數', '微分方程', '常微分', 'ode', '斜率場', '方向場', '傅立葉', '傅利葉', '級數', '諧波', '相量', '複數', '複數平面', '尤拉公式', '極座標', '摺積', '卷積', '拉普拉斯', '訊號與系統', '頻譜', '特徵值', 'fourier', 'phasor', 'complex', 'euler', 'slope field', 'differential equation', 'convolution', 'laplace', 'signal'],
    tip: '相量與交流用 phasor，傅立葉級數用 fourier（給波形與項數，程式算係數），一階微分方程用 slopefield（給 dy/dx 式子，解曲線由程式算），複數運算用 complexplane，摺積用 convolution（會動）。' });
  K.defPack('mech', { name: '工程（力學與控制）', keys: ['工程', '材料力學', '靜力學', '結構', '樑', '梁', '剪力', '彎矩', '簡支', '懸臂', '支承', '反力', '均布', '控制', '控制系統', '方塊圖', '回授', '轉移函數', '閉迴路', '開迴路', '齒輪', '齒數', '齒輪比', '轉速', '扭矩', '應力', '應變', '楊氏係數', '降伏', '抗拉強度', '機械', 'beam', 'shear', 'moment', 'cantilever', 'block diagram', 'feedback', 'transfer function', 'gear', 'stress', 'strain', 'yield', 'mechanics of materials', 'statics'],
    tip: '樑受力用 beam（給支承與負載，反力、剪力圖、彎矩圖由程式算），控制系統用 blockdiagram（閉迴路轉移函數由程式寫），齒輪用 gears（轉速比由程式算，會轉），材料試驗用 stressstrain。' });

  /* ---------- phasor ---------- */
  D_('phasor', {
    subject: 'engmath', doc: '相量圖：每個相量是旋轉的箭頭（大小、相位），右邊是它們在時間軸上的正弦波；sum:true 首尾相接畫出合成相量。會動：{run:id} 一起旋轉，波形跟著畫',
    props: { phasors: "[{mag:1, phase:0, label:'V'}, {mag:0.7, phase:-60, label:'I'}]（相位用度）", sum: 'true＝畫合成（頭尾相接）', wave: 'false＝不畫右邊波形' },
    keys: '相量 label、"sum"',
    also: ['circuits'],
    build(n, D, s) {
      const S = D.S, P = arr(s.phasors || [{ mag: 1, phase: 0, label: 'V' }, { mag: 0.7, phase: -60, label: 'I' }]).slice(0, 4).map((p, i) => ({ m: num(p.mag, 1), ph: num(p.phase, 0) * Math.PI / 180, label: String(p.label || 'A' + (i + 1)), c: pk.col(i) }));
      const tot = P.reduce((a, p) => [a[0] + p.m * Math.cos(p.ph), a[1] + p.m * Math.sin(p.ph)], [0, 0]), Mx = Math.max(...P.map(p => p.m), s.sum ? Math.hypot(tot[0], tot[1]) : 0, s.sum ? P.reduce((a, p) => a + p.m, 0) * 0.7 : 0), R = S * 4.5 / Mx;
      D.line(-Mx * R - S * 0.6, 0, Mx * R + S * 0.6, 0, { c: 'grey', lw: 1 }); D.line(0, Mx * R + S * 0.6, 0, -Mx * R - S * 0.6, { c: 'grey', lw: 1 }); D.text('Re', Mx * R + S * 0.7, 0, { size: 0.65, ax: 0, c: 'grey' }); D.text('Im', 0, -Mx * R - S * 0.7, { size: 0.65, ay: 1, c: 'grey' });
      n.ph = { P, R, sum: !!s.sum, wx: Mx * R + S * 2.4, wave: s.wave !== false };
      D.stage(); let at = [0, 0];
      P.forEach(p => { const b = s.sum ? at : [0, 0], e = [b[0] + p.m * Math.cos(p.ph), b[1] + p.m * Math.sin(p.ph)]; D.key(p.label); D.arrow(b[0] * R, -b[1] * R, e[0] * R, -e[1] * R, { c: p.c, lw: 2.8, head: 10 }); D.key(null); if (s.sum) at = e; p.e = e; p.b = b; });
      if (s.sum) { D.key('sum'); D.arrow(0, 0, tot[0] * R, -tot[1] * R, { c: 'ink', lw: 3.2, head: 12 }); D.key(null); }
      if (s.wave !== false) { const wx = n.ph.wx, Wd = S * 11; D.arrow(wx, 0, wx + Wd + S * 0.6, 0, { c: 'grey', lw: 1.2, head: 7 }); D.text('t', wx + Wd + S * 0.8, 0, { size: 0.65, ax: 0, c: 'grey' });
        P.concat(s.sum ? [{ m: Math.hypot(tot[0], tot[1]), ph: Math.atan2(tot[1], tot[0]), c: 'ink', label: 'sum' }] : []).forEach(p => { const pts = []; for (let i = 0; i <= 80; i++) { const th = i / 80 * 4 * Math.PI; pts.push([wx + i / 80 * Wd, -p.m * Math.sin(th + p.ph) * R]); } D.poly(pts, false, { c: p.c, lw: p.label === 'sum' ? 2.6 : 1.8, op: 0.9 }); }); }
      D.stage(); P.forEach(p => { const e = p.e; D.label(p.label + ' = ' + fmt(p.m, 2) + '∠' + fmt(p.ph * 180 / Math.PI, 1) + '°', e[0] * R, -e[1] * R, { size: 0.75, c: p.c }); });
      if (s.sum) D.label('合成 = ' + fmt(Math.hypot(tot[0], tot[1]), 3) + '∠' + fmt(Math.atan2(tot[1], tot[0]) * 180 / Math.PI, 1) + '°', tot[0] * R, -tot[1] * R, { size: 0.78, c: 'ink', weight: 700 });
      if (P.length === 2 && !s.sum) D.foot(P[1].label + ' 比 ' + P[0].label + (P[1].ph < P[0].ph ? ' 落後 ' : ' 超前 ') + fmt(Math.abs(P[1].ph - P[0].ph) * 180 / Math.PI, 1) + '°', { size: 0.8, gap: 0.8 });
    },
    live(n, pen, t) { const F = n.ph; if (!F || !t) return; const ctx = pen.ctx, w = t * 1.6; let at = [0, 0];
      F.P.forEach(p => { const b = F.sum ? at : [0, 0], e = [b[0] + p.m * Math.cos(p.ph + w), b[1] + p.m * Math.sin(p.ph + w)]; ctx.strokeStyle = pen.col(p.c); ctx.lineWidth = 3; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(b[0] * F.R, -b[1] * F.R); ctx.lineTo(e[0] * F.R, -e[1] * F.R); ctx.stroke(); ctx.fillStyle = pen.col(p.c); ctx.beginPath(); ctx.arc(e[0] * F.R, -e[1] * F.R, 5, 0, 6.283); ctx.fill();
        if (F.wave) { ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(e[0] * F.R, -e[1] * F.R); ctx.lineTo(F.wx, -e[1] * F.R); ctx.stroke(); ctx.setLineDash([]); } if (F.sum) at = e; }); ctx.globalAlpha = 1; }
  });

  /* ---------- fourier ---------- */
  const FS = { square: [k => k % 2 ? 4 / (Math.PI * k) : 0, 'sin', x => Math.sign(Math.sin(x)) || 1, '方波 = (4/π)[sin x + sin 3x/3 + sin 5x/5 + …]'], saw: [k => 2 * Math.pow(-1, k + 1) / (Math.PI * k), 'sin', x => { const y = ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return y / Math.PI; }, '鋸齒波 = (2/π)[sin x − sin 2x/2 + sin 3x/3 − …]'], triangle: [k => k % 2 ? 8 / (Math.PI * Math.PI * k * k) * Math.pow(-1, (k - 1) / 2) : 0, 'sin', x => (2 / Math.PI) * Math.asin(Math.sin(x)), '三角波 = (8/π²)[sin x − sin 3x/9 + sin 5x/25 − …]'] };
  D_('fourier', {
    subject: 'engmath', doc: '傅立葉級數：方波、鋸齒波、三角波用前 N 項正弦相加逼近（係數由程式算），可畫出每一項與頻譜；step 逐項加上去',
    props: { wave: "'square'｜'saw'｜'triangle'", terms: '用到第幾個諧波（預設 7）', parts: 'true＝也畫出各項', spectrum: 'true＝下方畫振幅頻譜' },
    keys: "'target'、'sum'、'spectrum'",
    build(n, D, s) {
      const S = D.S, w = FS[s.wave] ? String(s.wave) : 'square', [cf, , tgt, formula] = FS[w], N = Math.max(1, Math.min(25, num(s.terms, 7)));
      const A = pk.axes(D, { x: [-Math.PI, 3 * Math.PI], y: [-1.5, 1.5], w: S * 17, h: S * 6, origin: true, xt: [[-Math.PI, '−π'], [0, '0'], [Math.PI, 'π'], [2 * Math.PI, '2π'], [3 * Math.PI, '3π']], yt: [[1, '1'], [-1, '−1']] });
      D.key('target'); pk.plot(D, A, tgt, { c: 'grey', lw: 1.6, dash: [5, 4] }, null, null, 300); D.key(null);
      const ks = []; for (let k = 1; k <= N; k++) if (Math.abs(cf(k)) > 1e-12) ks.push(k);
      if (s.parts) { D.stage(); ks.slice(0, 5).forEach((k, i) => pk.plot(D, A, x => cf(k) * Math.sin(k * x), { c: pk.col(i + 1), lw: 1, op: 0.6 }, null, null, 200)); }
      D.stage(); ks.forEach((k, i) => { D.step(i + 1 === ks.length ? 0 : 0); }); D.key('sum'); pk.plot(D, A, x => ks.reduce((a, k) => a + cf(k) * Math.sin(k * x), 0), { c: 'blue', lw: 2.6 }, null, null, 400); D.key(null);
      D.stage(); D.foot(formula, { size: 0.78, c: 'ink', gap: 0.8 }); D.foot('目前用到第 ' + N + ' 個諧波（' + ks.length + ' 項）；跳躍處的尖角不會消失（吉布斯現象）', { size: 0.7, c: 'grey', gap: 0.2 });
      if (s.spectrum) { D.stage(); D.key('spectrum'); const y0 = D.bounds()[3] + S * 3.4, bw = S * 17 / (N + 1); D.line(0, y0, S * 17, y0, { c: 'ink', lw: 1.2 }); for (let k = 1; k <= N; k++) { const a = Math.abs(cf(k)), h = a / Math.abs(cf(1)) * S * 2.4; if (h > 0.5) D.line(k * bw, y0, k * bw, y0 - h, { c: 'red', lw: 3 }); D.text(String(k), k * bw, y0 + S * 0.25, { size: 0.55, ay: 0, c: 'grey' }); } D.text('振幅頻譜', -S * 0.4, y0 - S * 1.2, { size: 0.7, ax: 1, c: 'red' }); D.key(null); }
    }
  });

  /* ---------- slopefield ---------- */
  D_('slopefield', {
    subject: 'engmath', doc: "一階微分方程 dy/dx = f(x, y) 的斜率場，給初始值時解曲線由程式用 RK4 算出（例 'x - y'、'y*(1-y)'、'-2*x*y'）",
    props: { f: "dy/dx 的式子，例 'x - y'", x: '[最小, 最大]（預設 [-3,3]）', y: '[最小, 最大]（預設 [-3,3]）', init: '初始點 [[0,1],[0,-1]]（每個點一條解曲線）', grid: '格子密度（預設 17）' },
    keys: "'field'、'sol0'、'sol1'…",
    build(n, D, s) {
      const S = D.S; let f; try { const g = K.parseFn(String(s.f || 'x - y')); f = (x, y) => g({ x, y }); } catch (e) { f = (x, y) => x - y; }
      const xr = arr(s.x).length === 2 ? s.x.map(Number) : [-3, 3], yr = arr(s.y).length === 2 ? s.y.map(Number) : [-3, 3], A = pk.axes(D, { x: xr, y: yr, w: S * 13, h: pk.clamp(S * 13 * (yr[1] - yr[0]) / (xr[1] - xr[0]), S * 7, S * 11), origin: true, xl: 'x', yl: 'y' });
      const G = Math.max(7, Math.min(25, num(s.grid, 17))), L = Math.min(A.w, A.h) / G * 0.36;
      D.stage(); D.key('field'); for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const x = xr[0] + (i + 0.5) / G * (xr[1] - xr[0]), y = yr[0] + (j + 0.5) / G * (yr[1] - yr[0]), m = f(x, y); if (!isFinite(m)) continue; const dx = 1, dy = m * (A.h / (yr[1] - yr[0])) / (A.w / (xr[1] - xr[0])), l = Math.hypot(dx, dy), X = A.X(x), Y = A.Y(y); D.line(X - dx / l * L, Y + dy / l * L, X + dx / l * L, Y - dy / l * L, { c: 'grey', lw: 1.2 }); } D.key(null);
      D.stage(); arr(s.init || [[0, 1]]).slice(0, 5).forEach((p, k) => { const x0 = num(p[0], 0), y0 = num(p[1], 0), h = (xr[1] - xr[0]) / 400; const run = dir => { const pts = []; let x = x0, y = y0; for (let i = 0; i < 400; i++) { pts.push([A.X(x), A.Y(y)]); const k1 = f(x, y), k2 = f(x + dir * h / 2, y + dir * h / 2 * k1), k3 = f(x + dir * h / 2, y + dir * h / 2 * k2), k4 = f(x + dir * h, y + dir * h * k3); y += dir * h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); x += dir * h; if (!isFinite(y) || x < xr[0] || x > xr[1] || y < yr[0] - 0.3 || y > yr[1] + 0.3) break; } return pts; };
        const pts = run(-1).reverse().concat(run(1).slice(1)), c = pk.col(k + 1); D.key('sol' + k); if (pts.length > 1) D.poly(pts, false, { c, lw: 2.6 }); D.dot(A.X(x0), A.Y(y0), S * 0.18, c); D.key(null); D.label('(' + fmt(x0) + ', ' + fmt(y0) + ')', A.X(x0), A.Y(y0), { size: 0.7, c }); });
      D.foot('dy/dx = ' + String(s.f || 'x - y'), { size: 0.95, weight: 700, c: 'ink', gap: 0.8 });
    }
  });

  /* ---------- complexplane ---------- */
  const parseZ = t => { if (Array.isArray(t)) return [num(t[0], 0), num(t[1], 0)]; if (typeof t === 'number') return [t, 0]; let q = String(t).replace(/\s/g, '').replace(/j/g, 'i'); const pol = q.match(/^([\d.]+)∠(-?[\d.]+)°?$/); if (pol) { const r = +pol[1], a = +pol[2] * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; } const m = q.match(/^([+-]?[\d.]+)?([+-][\d.]*)i$/); if (m) return [m[1] ? +m[1] : 0, m[2] === '+' ? 1 : m[2] === '-' ? -1 : +m[2]]; const im = q.match(/^([+-]?[\d.]*)i$/); if (im) return [0, im[1] === '' || im[1] === '+' ? 1 : im[1] === '-' ? -1 : +im[1]]; return [num(q, 0), 0]; };
  D_('complexplane', {
    subject: 'engmath', doc: "複數平面：點或向量 z = a+bi，程式算出模 |z|、幅角、極式；op 'add'／'mul'／'conj'／'powers' 把運算畫出來（乘法＝長度相乘、角度相加）",
    props: { z: "['3+4i', '1-2i'] 或 ['2∠30°']", op: "'add'｜'mul'｜'conj'｜'powers'（z 的 1~6 次方）｜'roots'（zⁿ=1 的 n 個根，配 n）", n: 'roots 用的 n' },
    keys: "'z1'、'z2'、'result'",
    build(n, D, s) {
      const S = D.S, Z = arr(s.z || ['3+4i']).slice(0, 3).map(parseZ), op = s.op, pts = Z.map((z, i) => ({ z, label: 'z' + (Z.length > 1 ? i + 1 : ''), c: pk.col(i) }));
      let res = null; if (op === 'add' && Z.length > 1) res = [Z[0][0] + Z[1][0], Z[0][1] + Z[1][1]]; if (op === 'mul' && Z.length > 1) res = C.mul(Z[0], Z[1]); if (op === 'conj') res = [Z[0][0], -Z[0][1]];
      let extra = []; if (op === 'powers') { let p = Z[0]; for (let k = 2; k <= 6; k++) { p = C.mul(p, Z[0]); extra.push({ z: p, label: 'z' + '²³⁴⁵⁶'[k - 2] }); } } if (op === 'roots') { const N = Math.max(2, Math.min(12, num(s.n, 6))); extra = Array.from({ length: N }, (_, k) => ({ z: C.exp(2 * Math.PI * k / N), label: 'ω' + k })); pts.length = 0; }
      const all = pts.map(p => p.z).concat(res ? [res] : [], extra.map(e => e.z)), M = Math.max(1, ...all.map(z => Math.max(Math.abs(z[0]), Math.abs(z[1])))) * 1.25, A = pk.axes(D, { x: [-M, M], y: [-M, M], w: S * 11, h: S * 11, origin: true, xl: 'Re', yl: 'Im', grid: true, nx: 6, ny: 6 });
      if (op === 'roots' || (op === 'powers' && Math.abs(C.abs(Z[0]) - 1) < 0.05)) D.circle(A.X(0), A.Y(0), A.X(1) - A.X(0), { c: 'grey', lw: 1, dash: [4, 4] });
      D.stage(); const lab = []; pts.forEach((p, i) => { D.key('z' + (i + 1)); D.arrow(A.X(0), A.Y(0), A.X(p.z[0]), A.Y(p.z[1]), { c: p.c, lw: 2.6, head: 10 }); D.key(null); lab.push([p.label + ' = ' + fmt(p.z[0], 2) + (p.z[1] < 0 ? ' − ' : ' + ') + fmt(Math.abs(p.z[1]), 2) + 'i', p.z, p.c]); });
      if (op === 'add' && res) { D.line(A.X(Z[0][0]), A.Y(Z[0][1]), A.X(res[0]), A.Y(res[1]), { c: 'grey', lw: 1, dash: [4, 4] }); D.line(A.X(Z[1][0]), A.Y(Z[1][1]), A.X(res[0]), A.Y(res[1]), { c: 'grey', lw: 1, dash: [4, 4] }); }
      if (op === 'mul' && res) [Z[0], Z[1], res].forEach((z, i) => { const a = Math.atan2(z[1], z[0]), r = S * (1 + i * 0.55); D.arc(A.X(0), A.Y(0), r, 0, -a, { c: i < 2 ? pk.col(i) : 'red', lw: 1.6 }); });
      if (res) { D.stage(); D.key('result'); D.arrow(A.X(0), A.Y(0), A.X(res[0]), A.Y(res[1]), { c: 'red', lw: 3, head: 11 }); D.key(null); lab.push([(op === 'add' ? 'z1 + z2' : op === 'mul' ? 'z1·z2' : 'z̄') + ' = ' + fmt(res[0], 2) + (res[1] < 0 ? ' − ' : ' + ') + fmt(Math.abs(res[1]), 2) + 'i', res, 'red']); }
      if (extra.length) { D.stage(); if (op === 'powers') D.poly([Z[0]].concat(extra.map(e => e.z)).map(z => [A.X(z[0]), A.Y(z[1])]), false, { c: 'purple', lw: 1.2, dash: [4, 3] }); extra.forEach(e => { D.dot(A.X(e.z[0]), A.Y(e.z[1]), S * 0.15, 'purple'); lab.push([e.label, e.z, 'purple']); }); if (op === 'roots') D.poly(extra.map(e => [A.X(e.z[0]), A.Y(e.z[1])]), true, { c: 'purple', lw: 1.4 }); }
      D.stage(); lab.forEach(([t, z, c]) => D.label(t, A.X(z[0]), A.Y(z[1]), { size: 0.72, c, dirs: [[Math.sign(z[0]) || 1, -(Math.sign(z[1]) || 1)], [Math.sign(z[0]) || 1, 0], [0, -(Math.sign(z[1]) || 1)]] }));
      const z0 = Z[0]; const pol = z => fmt(C.abs(z), 3) + '∠' + fmt(Math.atan2(z[1], z[0]) * 180 / Math.PI, 1) + '°';
      if (op === 'roots') D.foot('zⁿ = 1 的 ' + extra.length + ' 個根平分單位圓：ωₖ = e^{i2πk/' + extra.length + '}', { size: 0.8, gap: 0.8 });
      else if (op === 'mul' && res) D.foot('|z1·z2| = ' + fmt(C.abs(Z[0]), 2) + ' × ' + fmt(C.abs(Z[1]), 2) + ' = ' + fmt(C.abs(res), 2) + '，角度相加：' + fmt(Math.atan2(Z[0][1], Z[0][0]) * 180 / Math.PI, 1) + '° + ' + fmt(Math.atan2(Z[1][1], Z[1][0]) * 180 / Math.PI, 1) + '° = ' + fmt(Math.atan2(res[1], res[0]) * 180 / Math.PI, 1) + '°', { size: 0.75, gap: 0.8 });
      else D.foot('極式：z = ' + pol(z0) + ' = ' + fmt(C.abs(z0), 3) + '(cos θ + i sin θ)', { size: 0.78, gap: 0.8 });
    }
  });

  /* ---------- convolution ---------- */
  const SIG = { rect: t => (t >= 0 && t <= 1 ? 1 : 0), tri: t => (t >= 0 && t <= 1 ? 1 - t : 0), exp: t => (t >= 0 ? Math.exp(-2 * t) : 0), step: t => (t >= 0 ? 1 : 0) };
  D_('convolution', {
    subject: 'engmath', doc: '摺積 y(t) = ∫ f(τ) g(t−τ) dτ：g 翻轉後滑過 f，重疊部分的面積就是 y(t)，下方曲線由程式數值積分畫出。會動：{run:id} 滑動',
    props: { f: "'rect'｜'tri'｜'exp'｜'step'", g: "同上", t: '靜態圖顯示的 t（預設 0.6）' },
    keys: "'f'、'g'、'product'、'y'",
    build(n, D, s) {
      const S = D.S, f = SIG[s.f] || SIG.rect, g = SIG[s.g] || SIG.rect, T0 = num(s.t, 0.6), x0 = -1.5, x1 = 3.5;
      const yv = t => { let a = 0; const N = 300; for (let i = 0; i < N; i++) { const u = x0 + (x1 - x0) * (i + 0.5) / N; a += f(u) * g(t - u); } return a * (x1 - x0) / N; };
      const ys = []; for (let i = 0; i <= 200; i++) ys.push(yv(x0 + (x1 - x0) * i / 200)); const ym = Math.max(...ys, 0.2);
      const A = pk.axes(D, { x: [x0, x1], y: [-0.2, 1.3], w: S * 17, h: S * 5, origin: true, xl: 'τ', nx: 5, ny: 0 });
      n.cv = { A, f, g, yv, ym };
      D.key('f'); pk.plot(D, A, f, { c: 'blue', lw: 2.6 }, null, null, 400); D.key(null); 
      D.stage(); D.key('g'); pk.plot(D, A, u => g(T0 - u), { c: 'red', lw: 2, dash: [6, 4] }, null, null, 400); D.key(null); D.key('product'); pk.area(D, A, u => f(u) * g(T0 - u), x0, x1, { f: 'purple', fa: 0.35 }, 0); D.key(null); D.label('f(τ)', A.X(0.5), A.Y(f(0.5)), { size: 0.75, c: 'blue', dirs: [[0, -1], [1, -1], [-1, -1]] }); D.label('g(t−τ)，t = ' + fmt(T0, 2), A.X(T0 - 0.5), A.Y(g(0.5)), { size: 0.75, c: 'red', dirs: [[0, -1], [-1, -1], [1, -1], [-1, 0]] });
      D.stage(); const oy = S * 2.4, B = { X: A.X, Y: v => oy + S * 4 - v / ym * S * 4 }; D.arrow(A.X(x0), B.Y(0), A.X(x1) + S * 0.6, B.Y(0), { c: 'ink', lw: 1.4, head: 7 }); D.text('t', A.X(x1) + S * 0.8, B.Y(0), { size: 0.7, ax: 0 });
      D.key('y'); const pts = []; for (let i = 0; i <= 200; i++) pts.push([A.X(x0 + (x1 - x0) * i / 200), B.Y(ys[i])]); D.poly(pts, false, { c: 'purple', lw: 2.6 }); D.dot(A.X(T0), B.Y(yv(T0)), S * 0.18, 'purple'); D.key(null); D.text('y(t) = (f * g)(t)', A.X(x0) + S * 0.2, B.Y(ym) - S * 0.2, { size: 0.78, c: 'purple', ax: 0, ay: 1 });
      n.cv.B = B; D.foot('紫色面積 = y(t) 在這個 t 的值', { size: 0.72, c: 'grey', gap: 0.5 });
    },
    live(n, pen, t) { const F = n.cv; if (!F || !t) return; const ctx = pen.ctx, A = F.A, tt = -1 + ((t * 0.7) % 4.2); ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 2.4; ctx.beginPath(); for (let i = 0; i <= 200; i++) { const u = -1.5 + 5 * i / 200, X = A.X(u), Y = A.Y(F.g(tt - u)); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); ctx.fillStyle = pen.col('yellow'); ctx.beginPath(); ctx.arc(A.X(tt), F.B.Y(F.yv(tt)), 6, 0, 6.283); ctx.fill(); }
  });

  /* ---------- beam ---------- */
  D_('beam', {
    subject: 'mech', doc: '樑：簡支或懸臂，集中力、均布力、力矩；支承反力、剪力圖 V(x)、彎矩圖 M(x)、最大值位置全部由程式算並畫在樑下方',
    props: { L: '樑長 m（預設 6）', support: "'simple' 簡支（預設，兩端）｜'cantilever' 懸臂（左端固定）｜[a, b] 兩個支承位置", loads: "[{P:10, at:2}（向下 kN）, {w:2, from:0, to:6}（kN/m）, {M:5, at:3}（逆時針 kN·m）]", diagrams: 'false＝只畫樑' },
    keys: "'beam'、'shear'、'moment'、'reactions'",
    build(n, D, s) {
      const S = D.S, L = Math.max(1, num(s.L, 6)), cant = s.support === 'cantilever', sup = Array.isArray(s.support) ? s.support.map(x => num(x, 0)) : [0, L], loads = arr(s.loads || [{ P: 10, at: L / 3 }]).slice(0, 6);
      const W = S * 16, X = x => x / L * W; let RA = 0, RB = 0, MA = 0; const [a, b] = sup;
      const Fy = [], Mo = []; loads.forEach(l => { if (l.P != null) { Fy.push([-num(l.P, 0), num(l.at, 0)]); } if (l.w != null) { const w = num(l.w, 0), f0 = num(l.from, 0), t0 = num(l.to, L); Fy.push([-w * (t0 - f0), (f0 + t0) / 2]); } if (l.M != null) Mo.push([num(l.M, 0), num(l.at, 0)]); });
      const sumF = Fy.reduce((q, f) => q + f[0], 0);
      if (cant) { RA = -sumF; MA = -(Fy.reduce((q, f) => q + f[0] * f[1], 0) + Mo.reduce((q, m) => q + m[0], 0)); }
      else { RB = -(Fy.reduce((q, f) => q + f[0] * (f[1] - a), 0) + Mo.reduce((q, m) => q + m[0], 0)) / (b - a); RA = -sumF - RB; }
      const V = x => { let v = 0; if (x >= (cant ? 0 : a)) v += RA; if (!cant && x >= b) v += RB; loads.forEach(l => { if (l.P != null && x >= num(l.at, 0)) v -= num(l.P, 0); if (l.w != null) { const f0 = num(l.from, 0), t0 = num(l.to, L); v -= num(l.w, 0) * Math.max(0, Math.min(x, t0) - f0); } }); return v; };
      const N = 400, xs = Array.from({ length: N + 1 }, (_, i) => i / N * L), Ms = [0]; let Mc = cant ? -MA : 0; Ms[0] = Mc; for (let i = 1; i <= N; i++) { Mc += (V(xs[i - 1] + 1e-9) + V(xs[i] - 1e-9)) / 2 * (L / N); Mo.forEach(m => { if (xs[i - 1] < m[1] && xs[i] >= m[1]) Mc -= m[0]; }); Ms.push(Mc); }
      if (cant) { Mc = MA; }
      /* 樑 */
      D.key('beam'); D.rect(0, -S * 0.35, W, S * 0.7, 2, { c: 'ink', lw: 2, f: 'grey', fa: 0.3 }); D.key(null);
      if (cant) { D.line(0, -S * 2, 0, S * 2, { c: 'ink', lw: 3 }); for (let i = 0; i < 6; i++) D.line(0, -S * 2 + i * S * 0.8, -S * 0.6, -S * 1.5 + i * S * 0.8, { c: 'ink', lw: 1.2 }); }
      else [a, b].forEach((p, i) => { const x = X(p); D.poly([[x, S * 0.35], [x - S * 0.6, S * 1.35], [x + S * 0.6, S * 1.35]], true, { c: 'ink', lw: 1.8 }); if (i) [-0.4, 0, 0.4].forEach(d => D.circle(x + d * S, S * 1.55, S * 0.18, { c: 'ink', lw: 1.2 })); else D.line(x - S * 0.8, S * 1.4, x + S * 0.8, S * 1.4, { c: 'ink', lw: 1.8 }); });
      D.stage(); const fmax = Math.max(1, ...loads.map(l => Math.abs(num(l.P, 0))), ...loads.map(l => Math.abs(num(l.w, 0)) * 2));
      loads.forEach(l => { if (l.P != null) { const x = X(num(l.at, 0)), h = S * (1.4 + Math.abs(num(l.P, 0)) / fmax * 1.6); D.arrow(x, -S * 0.35 - h, x, -S * 0.4, { c: 'red', lw: 2.6, head: 10 }); D.text(fmt(num(l.P, 0)) + ' kN', x, -S * 0.5 - h, { size: 0.75, ay: 1, c: 'red' }); }
        if (l.w != null) { const x0 = X(num(l.from, 0)), x1 = X(num(l.to, L)), h = S * 1.3; D.rect(x0, -S * 0.35 - h, x1 - x0, h, 0, { c: 'blue', lw: 1, f: 'blue', fa: 0.12 }); const k = Math.max(2, Math.round((x1 - x0) / (S * 1.2))); for (let i = 0; i <= k; i++) D.arrow(x0 + (x1 - x0) * i / k, -S * 0.35 - h, x0 + (x1 - x0) * i / k, -S * 0.4, { c: 'blue', lw: 1.4, head: 6 }); D.text(fmt(num(l.w, 0)) + ' kN/m', (x0 + x1) / 2, -S * 0.5 - h, { size: 0.72, ay: 1, c: 'blue', bg: true }); }
        if (l.M != null) { const x = X(num(l.at, 0)); D.arc(x, 0, S * 1.1, -2.6, 2.6, { c: 'purple', lw: 2 }); D.text(fmt(num(l.M, 0)) + ' kN·m', x, -S * 1.5, { size: 0.72, ay: 1, c: 'purple' }); } });
      D.stage(); D.key('reactions'); const rx = cant ? [[0, RA]] : [[a, RA], [b, RB]]; rx.forEach(([p, R]) => { const x = X(p) + (cant ? S * 0.9 : 0), y1 = S * (cant ? 0.4 : 1.8); D.arrow(x, y1 + S * 2, x, y1 + S * 0.1, { c: 'green', lw: 2.6, head: 10 }); D.text((cant ? 'R = ' : 'R = ') + fmt(R, 2) + ' kN', x + S * 0.3, y1 + S * 1.4, { size: 0.72, ax: 0, c: 'green', weight: 700 }); }); if (cant) D.text('M = ' + fmt(MA, 2) + ' kN·m', -S * 0.9, 0, { size: 0.72, ax: 1, c: 'green', weight: 700 }); D.key(null);
      if (s.diagrams !== false) { const dg = (vals, name, key, c, y0, unit) => { const m = Math.max(1e-9, ...vals.map(Math.abs)), H = S * 2.6, Y = v => y0 - v / m * H; D.stage(); D.key(key); D.line(0, y0, W, y0, { c: 'ink', lw: 1.2 }); D.poly([[0, y0]].concat(vals.map((v, i) => [X(xs[i]), Y(v)]), [[W, y0]]), true, { c, lw: 2, f: c, fa: 0.18 }); D.text(name, -S * 0.4, y0, { size: 0.8, ax: 1, c, weight: 700 }); let im = 0; vals.forEach((v, i) => { if (Math.abs(v) > Math.abs(vals[im])) im = i; }); D.dot(X(xs[im]), Y(vals[im]), S * 0.13, c); D.text('最大 ' + fmt(vals[im], 2) + ' ' + unit + '（x = ' + fmt(xs[im], 2) + ' m）', X(xs[im]) + (X(xs[im]) > W * 0.6 ? -S * 0.3 : S * 0.3), Y(vals[im]) + (vals[im] >= 0 ? -S * 0.25 : S * 0.25), { size: 0.68, ax: X(xs[im]) > W * 0.6 ? 1 : 0, ay: vals[im] >= 0 ? 1 : 0, c, bg: true }); D.key(null); };
        const Vs = xs.map(x => V(x)), base = D.bounds()[3]; dg(Vs, 'V', 'shear', 'blue', base + S * 3.6, 'kN'); dg(Ms, 'M', 'moment', 'purple', D.bounds()[3] + S * 3.6, 'kN·m'); }
    }
  });

  /* ---------- blockdiagram ---------- */
  D_('blockdiagram', {
    subject: 'mech', doc: '控制系統方塊圖：前向路徑的方塊、加總點、回授方塊，自動接線排版，閉迴路轉移函數 T(s) = G/(1+GH) 由程式寫出',
    props: { forward: "前向方塊 ['K', 'G(s)'] 或 ['控制器','受控體']", feedback: "回授方塊 'H(s)'（省略＝單位回授 1，false＝開迴路）", input: "'R(s)'", output: "'C(s)'", disturbance: "干擾 'D(s)'（選用，加在最後一個方塊前）", sign: "'-'（負回授，預設）｜'+'" },
    keys: '方塊名稱、"feedback"',
    build(n, D, s) {
      const S = D.S, F = arr(s.forward || ['G(s)']).slice(0, 4).map(String), H = s.feedback === false ? null : String(s.feedback == null ? '1' : s.feedback), inp = String(s.input || 'R(s)'), out = String(s.output || 'C(s)'), neg = s.sign !== '+', r = S * 0.6;
      let x = 0; D.text(inp, x, 0, { size: 0.85, ax: 1, c: 'ink' }); x += S * 0.3; const sx = x + S * 2.2; D.arrow(x, 0, sx - r, 0, { c: 'ink', lw: 1.8, head: 8 }); D.circle(sx, 0, r, { c: 'ink', lw: 1.8 }); D.text('+', sx - r - S * 0.15, -S * 0.5, { size: 0.65, ax: 1, ay: 1 });
      x = sx + r; const boxes = [];
      F.forEach((t, i) => { const [w, h] = D.measure(t, { size: 0.9 }), bw = Math.max(S * 2.6, w + S * 1.2), bh = S * 1.8, bx = x + S * 1.6; if (s.disturbance && i === F.length - 1 && F.length > 1) { const dx = x + S * 1.2; D.circle(dx, 0, r, { c: 'ink', lw: 1.8 }); D.arrow(dx, -S * 2.4, dx, -r, { c: 'red', lw: 1.6, head: 7 }); D.text(String(s.disturbance), dx, -S * 2.6, { size: 0.8, ay: 1, c: 'red' }); D.arrow(x, 0, dx - r, 0, { c: 'ink', lw: 1.8, head: 8 }); x = dx + r; }
        const bx2 = x + S * 1.6; D.arrow(x, 0, bx2, 0, { c: 'ink', lw: 1.8, head: 8 }); D.key(t); D.rect(bx2, -bh / 2, bw, bh, 4, { c: pk.col(i), lw: 2, f: pk.col(i), fa: 0.15 }); D.text(t, bx2 + bw / 2, 0, { size: 0.9, solo: true }); D.key(null); boxes.push([bx2, bw]); x = bx2 + bw; void bx; void h; });
      const ox = x + S * 2.4; D.arrow(x, 0, ox + S * 1.2, 0, { c: 'ink', lw: 1.8, head: 8 }); D.text(out, ox + S * 1.4, 0, { size: 0.85, ax: 0 });
      if (H) { D.stage(); D.key('feedback'); const [w] = D.measure(H, { size: 0.9 }), bw = Math.max(S * 2.6, w + S * 1.2), fy = S * 3.2, mid = (sx + ox) / 2; D.dot(ox, 0, S * 0.14, 'ink'); D.poly([[ox, 0], [ox, fy], [mid + bw / 2, fy]], false, { c: 'ink', lw: 1.8 }); D.arrow(ox, fy, mid + bw / 2 + 1, fy, { c: 'ink', lw: 1.8, head: 8 }); D.rect(mid - bw / 2, fy - S * 0.9, bw, S * 1.8, 4, { c: 'purple', lw: 2, f: 'purple', fa: 0.15 }); D.text(H, mid, fy, { size: 0.9, solo: true }); D.poly([[mid - bw / 2, fy], [sx, fy]], false, { c: 'ink', lw: 1.8 }); D.arrow(sx, fy, sx, r, { c: 'ink', lw: 1.8, head: 8 }); D.text(neg ? '−' : '+', sx - S * 0.35, r + S * 0.35, { size: 0.8, ax: 1, ay: 0, weight: 700 }); D.key(null); }
      D.stage(); const G = F.length > 1 ? F.map(t => /^[A-Za-z0-9]+(\(s\))?$/.test(t) ? t : '(' + t + ')').join('·') : F[0]; const T = !H ? 'T(s) = ' + G : 'T(s) = ' + out.replace(/\(s\)/, '') + '/' + inp.replace(/\(s\)/, '') + ' = ' + G + ' / (1 ' + (neg ? '+' : '−') + ' ' + G + (H === '1' ? '' : '·' + H) + ')';
      D.foot(T, { size: 0.9, weight: 700, c: 'teal', gap: 0.9 }); if (H) D.foot((neg ? '負' : '正') + '回授' + (H === '1' ? '（單位回授）' : '') + '：誤差 E = ' + inp.replace(/\(s\)/, '') + (neg ? ' − ' : ' + ') + (H === '1' ? out.replace(/\(s\)/, '') : H + '·' + out.replace(/\(s\)/, '')), { size: 0.72, c: 'grey', gap: 0.25 });
    }
  });

  /* ---------- gears ---------- */
  D_('gears', {
    subject: 'mech', doc: '齒輪系：一串互相咬合的齒輪（給齒數），每個的轉速、轉向、齒輪比由程式算（ω₁N₁ = ω₂N₂，相鄰反向）。會動：{run:id} 齒輪轉起來',
    props: { teeth: '各齒輪齒數 [12, 24, 18]（2–4 個）', rpm: '第一個的轉速 rpm（預設 60）', torque: '第一個的輸入扭矩 N·m（選用，算輸出扭矩）' },
    keys: "'g1'、'g2'…",
    build(n, D, s) {
      const S = D.S, T = arr(s.teeth || [12, 24]).map(x => Math.max(6, Math.min(60, Math.round(num(x, 12))))).slice(0, 4), m = S * 0.32, rpm = num(s.rpm, 60), R = T.map(t => t * m / 2);
      const G = []; let x = 0; T.forEach((t, i) => { if (i) x += R[i - 1] + R[i]; const w = rpm * T[0] / t * (i % 2 ? -1 : 1); G.push({ x, y: 0, r: R[i], t, w, ph: i % 2 ? Math.PI / t : 0 }); });
      n.gr = G;
      G.forEach((g, i) => { D.key('g' + (i + 1)); D.circle(g.x, g.y, g.r + m * 0.5, { c: null }); D.circle(g.x, g.y, S * 0.3, { c: 'ink', lw: 1.6 }); D.key(null); });
      D.stage(); G.forEach((g, i) => { D.text('N = ' + g.t, g.x, g.r + m + S * 0.5, { size: 0.75, ay: 0, c: pk.col(i), weight: 700 }); D.text(fmt(Math.abs(g.w), 2) + ' rpm ' + (g.w > 0 ? '順時針' : '逆時針'), g.x, g.r + m + S * 1.5, { size: 0.68, ay: 0, c: 'ink' }); });
      const last = G[G.length - 1]; D.foot('齒輪比 ' + T[0] + ' : ' + last.t + ' → 輸出轉速 = ' + fmt(rpm, 2) + ' × ' + T[0] + '/' + last.t + ' = ' + fmt(Math.abs(last.w), 2) + ' rpm' + (s.torque != null ? '，輸出扭矩 = ' + fmt(num(s.torque, 0) * last.t / T[0], 2) + ' N·m（忽略損失）' : ''), { size: 0.78, gap: 0.8 });
      D.foot('相鄰齒輪轉向相反；中間的惰輪不改變齒輪比', { size: 0.7, c: 'grey', gap: 0.2 });
    },
    live(n, pen, t) { /* 靜態時也要畫齒：t = 0 */ },
    after(n) { n.gearDraw = true; }
  });
  /* 齒輪要在靜態時也畫出來：包一層 draw */
  (function () { const A = K.actors.gears, d0 = A.draw; A.draw = function (n, pen) { d0.call(this, n, pen); const G = n.gr; if (!G) return; const ctx = pen.ctx, a0 = ctx.globalAlpha, t = n.st.time * (n.spec.speed == null ? 1 : +n.spec.speed), m = n.R.S * 0.32, p = Math.min(1, n.st.p * 1.4);
    ctx.save(); ctx.translate(-n.ox, -n.oy); G.forEach((g, i) => { const rot = g.ph + g.w / 60 * 2 * Math.PI * t * 0.25 * (n.st.p >= 1 ? 1 : 0), N = g.t, ro = g.r + m * 0.5, ri = g.r - m * 0.65; ctx.beginPath(); for (let k = 0; k < N; k++) { const a = rot + k / N * 2 * Math.PI, da = Math.PI / N; [[a - da * 0.55, ri], [a - da * 0.3, ro], [a + da * 0.3, ro], [a + da * 0.55, ri], [a + da * 1.45, ri]].forEach(([q, r], j) => { const X = g.x + r * Math.cos(q), Y = g.y + r * Math.sin(q); (k || j) ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); } ctx.closePath(); ctx.globalAlpha = a0 * p * 0.25; ctx.fillStyle = pen.col(K.pk.col(i)); ctx.fill(); ctx.globalAlpha = a0 * p; ctx.lineWidth = 2; ctx.strokeStyle = pen.col(K.pk.col(i)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + ri * 0.8 * Math.cos(rot), g.y + ri * 0.8 * Math.sin(rot)); ctx.stroke(); }); ctx.restore(); ctx.globalAlpha = a0; }; })();

  /* ---------- stressstrain ---------- */
  const MAT = { steel: { E: 200, sy: 250, su: 400, ef: 0.25, n: '低碳鋼' }, aluminum: { E: 70, sy: 270, su: 310, ef: 0.12, n: '鋁合金', noYieldPt: true }, brittle: { E: 100, sy: null, su: 300, ef: 0.004, n: '鑄鐵（脆性）' }, rubber: { E: 0.05, sy: null, su: 20, ef: 5, n: '橡膠' } };
  D_('stressstrain', {
    subject: 'mech', doc: '應力–應變曲線：低碳鋼、鋁、脆性材料；彈性區、降伏點、應變硬化、頸縮、極限強度、斷裂點與楊氏係數 E 由程式標出；可比較多種材料',
    props: { material: "'steel'｜'aluminum'｜'brittle'（或陣列比較）", mark: 'false＝不標各點' },
    keys: "'elastic'、'yield'、'uts'、'fracture'",
    build(n, D, s) {
      const S = D.S, mats = arr(s.material || 'steel').map(m => MAT[m] ? m : 'steel').slice(0, 3), W = S * 15, H = S * 9;
      const curve = m => { const M = MAT[m], pts = []; if (!M.sy) { for (let i = 0; i <= 40; i++) { const e = M.ef * i / 40; pts.push([e, Math.min(M.su, M.E * 1000 * e * (1 - 0.25 * i / 40))]); } return pts; } const ey = M.sy / (M.E * 1000); pts.push([0, 0], [ey, M.sy]); if (!M.noYieldPt) { pts.push([ey * 1.3, M.sy * 0.93], [ey * 8, M.sy * 0.95]); } const e0 = M.noYieldPt ? ey : ey * 8; for (let i = 1; i <= 30; i++) { const e = e0 + (M.ef * 0.6 - e0) * i / 30; pts.push([e, M.sy + (M.su - M.sy) * Math.sin(i / 30 * Math.PI / 2)]); } for (let i = 1; i <= 12; i++) { const e = M.ef * 0.6 + M.ef * 0.4 * i / 12; pts.push([e, M.su - (M.su * 0.18) * Math.pow(i / 12, 1.6)]); } return pts; };
      const C2 = mats.map(curve), emax = Math.max(...mats.map(m => MAT[m].ef)) * 1.05, smax = Math.max(...mats.map(m => MAT[m].su)) * 1.15;
      const A = pk.axes(D, { x: [0, emax], y: [0, smax], w: W, h: H, xl: '應變 ε', yl: '應力 σ (MPa)', nx: 5, ny: 5 });
      D.stage(); C2.forEach((pts, i) => { D.key(mats[i]); D.poly(pts.map(p => [A.X(p[0]), A.Y(p[1])]), false, { c: pk.col(i), lw: 2.8 }); D.key(null); D.dot(A.X(pts[pts.length - 1][0]), A.Y(pts[pts.length - 1][1]), S * 0.16, pk.col(i)); });
      if (s.mark !== false && mats.length === 1) { D.stage(); const M = MAT[mats[0]], pts = C2[0], L = [];
        if (M.sy) { const ey = M.sy / (M.E * 1000); D.key('elastic'); D.line(A.X(0), A.Y(0), A.X(ey), A.Y(M.sy), { c: 'red', lw: 3.4 }); D.key(null); L.push(['降伏強度 σy = ' + M.sy + ' MPa', ey, M.sy, 'yield']); L.push(['彈性區：σ = Eε，E = ' + M.E + ' GPa', ey * 0.5, M.sy * 0.5, 'elastic']); }
        let iu = 0; pts.forEach((p, i) => { if (p[1] > pts[iu][1]) iu = i; }); L.push(['極限強度 σu = ' + M.su + ' MPa', pts[iu][0], pts[iu][1], 'uts']); if (M.sy) L.push(['頸縮', pts[pts.length - 6][0], pts[pts.length - 6][1], 'neck']); L.push(['斷裂', pts[pts.length - 1][0], pts[pts.length - 1][1], 'fracture']);
        L.forEach(([t, e, sg, k]) => { D.key(k); D.dot(A.X(e), A.Y(sg), S * 0.12, 'ink'); D.label(t, A.X(e), A.Y(sg), { size: 0.72, c: 'ink', dirs: [[1, 1], [1, -1], [-1, -1], [0, -1], [1, 0]] }); D.key(null); }); }
      if (mats.length > 1) pk.leaderLabels(D, C2.map((pts, i) => ({ text: MAT[mats[i]].n, x: A.X(pts[pts.length - 1][0]), y: A.Y(pts[pts.length - 1][1]), c: pk.col(i), side: 'R' })), -1e4, A.w + S * 0.3, { size: 0.8 });
      else D.foot(MAT[mats[0]].n + '（示意數值）', { size: 0.75, c: 'grey', gap: 0.7 });
    }
  });
})(Kinema);
