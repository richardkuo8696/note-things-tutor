/* Kinema — 流體力學與航空元件包：管流（白努利／連續方程式）、浮力、托里切利、靜水壓、流速剖面（雷諾數）、翼型流線（儒科夫斯基）、飛機四力 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('fluids', { name: '流體力學', keys: ['流體', '流體力學', '白努利', '伯努利', '連續方程式', '文氏管', '管流', '流量', '流速', '壓力', '靜水壓', '水壓', '浮力', '阿基米德', '密度', '托里切利', '黏滯', '雷諾數', '層流', '紊流', '亂流', '邊界層', 'fluid', 'bernoulli', 'venturi', 'buoyancy', 'archimedes', 'reynolds', 'laminar', 'turbulent', 'viscosity', 'hydrostatic', 'torricelli'],
    tip: '管子粗細變化與白努利用 pipeflow（給各段直徑，流速、壓力由程式算），浮沉用 buoyancy（給密度），小孔流出用 tank，水深壓力用 pressure，層流紊流用 flowprofile。' });
  K.defPack('aero', { name: '航空與空氣動力', keys: ['飛機', '航空', '空氣動力', '升力', '阻力', '推力', '翼型', '機翼', '攻角', '失速', '環量', '庫塔', '儒科夫斯基', '俯仰', '滾轉', '偏航', 'airfoil', 'wing', 'lift', 'drag', 'thrust', 'angle of attack', 'stall', 'aircraft', 'airplane', 'aerodynamics', 'pitch', 'roll', 'yaw'],
    tip: '機翼與升力用 airfoil（給攻角，流線、上下流速由程式算，會動），飛機受力與三軸用 aircraft。' });

  /* ---------- pipeflow ---------- */
  D_('pipeflow', {
    subject: 'fluids', doc: '管流：每段管徑不同，連續方程式算流速（A₁v₁ = A₂v₂）、白努利算壓力，壓力計水柱高度與箭頭長度都由程式算。會動：{run:id} 流體粒子在細的地方跑得快',
    props: { d: '各段直徑 [2, 1, 2]（相對值，2–5 段）', v1: '第一段流速 m/s（預設 1）', rho: '密度 kg/m³（預設 1000）', gauges: 'false＝不畫壓力計水柱', labels: 'true（預設）寫出 v、P 數值' },
    keys: "'pipe'、'v1'、'v2'…、'p1'…",
    build(n, D, s) {
      const S = D.S, d = arr(s.d || [2, 1, 2]).map(x => Math.max(0.2, num(x, 1))).slice(0, 5), v1 = num(s.v1, 1), rho = num(s.rho, 1000), m = d.length;
      const v = d.map(x => v1 * (d[0] / x) ** 2), P = v.map(x => 0.5 * rho * (v[0] * v[0] - x * x)), segW = S * 5, tr = S * 1.6, k = S * 1.4, W = m * segW + (m - 1) * tr;
      const xs = []; let x = 0; const top = [], bot = []; d.forEach((di, i) => { const x0 = x, x1 = x + segW; xs.push([x0, x1]); top.push([x0, -di * k / 2], [x1, -di * k / 2]); bot.push([x0, di * k / 2], [x1, di * k / 2]); x = x1 + tr; });
      D.key('pipe'); D.poly(top, false, { c: 'ink', lw: 2.6 }); D.poly(bot, false, { c: 'ink', lw: 2.6 }); D.poly(top.concat(bot.slice().reverse()), true, { c: null, f: 'blue', fa: 0.12 }); D.key(null);
      n.pf = { xs, d, v, k, W, tr, segW };
      D.stage(); const Pmin = Math.min(...P), Pmax = Math.max(...P), span = (Pmax - Pmin) || 1, hmax = S * 5;
      d.forEach((di, i) => { const cx = (xs[i][0] + xs[i][1]) / 2, L = Math.min(segW * 0.8, S * 1.2 + v[i] / Math.max(...v) * S * 2.8); D.key('v' + (i + 1)); D.arrow(cx - L / 2, 0, cx + L / 2, 0, { c: 'red', lw: 2.4, head: 9 }); D.key(null);
        if (s.gauges !== false) { const h = S * 1.2 + (P[i] - Pmin) / span * hmax, y0 = -di * k / 2, gx = cx - S * 1.3; D.key('p' + (i + 1)); D.rect(gx - S * 0.3, y0 - h - S * 0.6, S * 0.6, h + S * 0.6, 0, { c: 'grey', lw: 1.4 }); D.rect(gx - S * 0.3, y0 - h, S * 0.6, h, 0, { c: null, f: 'blue', fa: 0.45 }); D.key(null); } });
      if (s.labels !== false) { D.stage(); d.forEach((di, i) => { const cx = (xs[i][0] + xs[i][1]) / 2; D.text('v' + (i + 1) + ' = ' + fmt(v[i], 2) + ' m/s', cx, di * k / 2 + S * 0.5, { size: 0.72, ay: 0, c: 'red' }); D.text('ΔP = ' + (i ? fmt(P[i] / 1000, 2) + ' kPa' : '0（基準）'), cx, di * k / 2 + S * 1.5, { size: 0.68, ay: 0, c: 'blue' }); }); }
      D.stage(); D.foot('A₁v₁ = A₂v₂　　P + ½ρv² = 定值（細處流速快、壓力小）', { size: 0.8, c: 'ink', gap: 0.8 });
    },
    live(n, pen, t) { const F = n.pf; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; ctx.fillStyle = pen.col('blue'); for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) { let u = ((t * 0.12 + q / 6 + r * 0.037) % 1) * F.d.length, i = Math.min(F.d.length - 1, Math.floor(u)), f = u - i; /* 每段時間依流速縮放 */ const x = F.xs[i][0] + f * F.segW, y = (r - 2) / 2.4 * F.d[i] * F.k / 2; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(x, y, S * 0.13, 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1; }
  });

  /* ---------- buoyancy ---------- */
  D_('buoyancy', {
    subject: 'fluids', doc: '浮力：物體與液體密度決定浮、懸、沉，浸入比例、重力與浮力箭頭由程式算（阿基米德原理）',
    props: { objects: "[{name:'木塊', rho:600}, {name:'冰', rho:917}, {name:'鐵', rho:7870}]（最多 4 個）", fluid: "液體密度（預設 1000 水）", fluidName: "'水'" },
    keys: '物體名稱',
    build(n, D, s) {
      const S = D.S, rf = num(s.fluid, 1000), O = arr(s.objects || [{ name: '木塊', rho: 600 }, { name: '鐵塊', rho: 7870 }]).slice(0, 4), W = O.length * S * 6 + S * 2, H = S * 10, wl = -H * 0.65;
      D.rect(0, -H, W, H, 0, { c: 'ink', lw: 2.4 }); D.rect(0, wl, W, -wl, 0, { c: null, f: 'blue', fa: 0.18 }); D.line(0, wl, W, wl, { c: 'blue', lw: 1.6 });
      D.text((s.fluidName || '液體') + ' ρ = ' + rf, 0, -H - S * 0.3, { size: 0.72, ax: 0, ay: 1, c: 'blue' });
      O.forEach((o, i) => { const r = num(o.rho, 500), a = S * 2.4, cx = S * 1 + i * S * 6 + S * 3, f = Math.min(1, r / rf); let y0; const st = r < rf * 0.999 ? '浮' : r > rf * 1.001 ? '沉' : '懸浮';
        if (st === '浮') y0 = wl - a * (1 - f); else y0 = wl * 0.45 - a / 2;
        D.stage(); D.key(o.name || '物體'); D.rect(cx - a / 2, y0, a, a, 3, { c: pk.col(i + 2), f: pk.col(i + 2), fa: 0.5, lw: 2 }); D.key(null);
        D.stage(); const Lb0 = S * 1.5, Lw = Lb0 * Math.min(r / rf, 1.8), Lb = st === '浮' ? Lw : Lb0;
        D.arrow(cx + S * 0.4, y0 + a / 2, cx + S * 0.4, y0 + a / 2 + Lw, { c: 'red', lw: 2.4, head: 9 }); D.arrow(cx - S * 0.4, y0 + a / 2, cx - S * 0.4, y0 + a / 2 - Lb, { c: 'green', lw: 2.4, head: 9 });
        D.text((o.name || '物體') + '（ρ = ' + r + '）', cx, S * 0.45, { size: 0.72, ay: 0, c: 'ink', weight: 700 }); D.text(st === '浮' ? '浮，浸入 ' + fmt(f * 100, 1) + '%' : st === '沉' ? '重力 > 浮力，下沉' : '懸浮', cx, S * 1.45, { size: 0.68, ay: 0, c: st === '沉' ? 'red' : 'green' }); });
      D.stage(); D.foot('綠＝浮力 B = ρ液·g·V排　紅＝重力 W = ρ物·g·V', { size: 0.75, c: 'grey', gap: 0.5 });
    }
  });

  /* ---------- tank ---------- */
  D_('tank', {
    subject: 'fluids', doc: '托里切利定律：水箱側邊小孔流出，流速 v = √(2gh) 與水柱落地距離由程式算；可放多個孔比較射程',
    props: { H: '水深 m（預設 4）', holes: '小孔離地高度 [1, 2, 3]（m）', g: '重力加速度（預設 9.8）' },
    keys: "'water'、'h1'…",
    build(n, D, s) {
      const S = D.S, Hh = num(s.H, 4), g = num(s.g, 9.8), holes = arr(s.holes || [1, 2, 3]).map(x => num(x, 1)).filter(x => x > 0 && x < Hh).slice(0, 4), k = S * 2, tw = S * 4.5;
      const ranges = holes.map(y => 2 * Math.sqrt((Hh - y) * y)), Rx = Math.max(1, ...ranges);
      D.line(-S, 0, tw + Rx * k + S * 2, 0, { c: 'ink', lw: 2 }); D.poly([[0, -Hh * k - S], [0, 0], [tw, 0], [tw, -Hh * k - S]], false, { c: 'ink', lw: 2.6 }); D.key('water'); D.rect(0, -Hh * k, tw, Hh * k, 0, { c: null, f: 'blue', fa: 0.2 }); D.line(0, -Hh * k, tw, -Hh * k, { c: 'blue', lw: 1.6 }); D.key(null);
      D.stage(); holes.forEach((y, i) => { const c = pk.col(i + 2), v = Math.sqrt(2 * g * (Hh - y)), pts = []; for (let j = 0; j <= 30; j++) { const tt = j / 30 * Math.sqrt(2 * y / g); pts.push([tw + v * tt * k, -(y - 0.5 * g * tt * tt) * k]); } D.key('h' + (i + 1)); D.curve(pts, { c, lw: 2.4 }); D.dot(tw + ranges[i] * k, 0, S * 0.15, c); D.key(null);
        D.text('h = ' + fmt(Hh - y, 2) + ' m　v = ' + fmt(v, 2) + ' m/s　射程 ' + fmt(ranges[i], 2) + ' m', -S * 0.4, -y * k, { size: 0.68, ax: 1, c }); });
      D.stage(); D.foot('v = √(2gh)（h 是孔到水面的深度）；射程 x = 2√(h·y)，孔在一半高度時最遠', { size: 0.75, c: 'grey', gap: 0.7 });
    }
  });

  /* ---------- pressure ---------- */
  D_('pressure', {
    subject: 'fluids', doc: '靜水壓：P = P₀ + ρgh，壁面壓力箭頭隨深度變長、幾個深度的壓力值由程式算；也可畫連通管（不同形狀容器同深度同壓力）',
    props: { depth: '水深 m（預設 10）', rho: '密度（預設 1000）', points: '要標的深度 [2, 5, 10]', vessels: 'true＝畫不同形狀容器同水深（壓力相同）', atm: 'true＝加上大氣壓 101.3 kPa' },
    keys: "'arrows'、'water'",
    build(n, D, s) {
      const S = D.S, Hd = num(s.depth, 10), rho = num(s.rho, 1000), k = S * 9 / Hd, g = 9.8, P0 = s.atm ? 101.3 : 0;
      if (s.vessels) { const shapes = [[[0, 0], [S * 3, 0], [S * 3, -Hd * k], [0, -Hd * k]], [[S * 5, 0], [S * 7, 0], [S * 9, -Hd * k], [S * 3.8, -Hd * k]], [[S * 11, 0], [S * 14, 0], [S * 13, -Hd * k], [S * 12, -Hd * k]]];
        D.rect(0, 0, S * 14, S * 0.8, 0, { c: 'ink', lw: 2, f: 'blue', fa: 0.2 }); shapes.forEach((p, i) => { D.poly(p, true, { c: 'ink', lw: 2, f: 'blue', fa: 0.2 }); }); D.line(-S * 0.5, -Hd * k, S * 14.5, -Hd * k, { c: 'blue', lw: 1, dash: [5, 4] });
        D.stage(); D.foot('底部同深度壓力都一樣：P = ρgh = ' + fmt(rho * g * Hd / 1000, 1) + ' kPa（跟容器形狀、水量無關）', { size: 0.8, gap: 0.6 }); return; }
      D.key('water'); D.rect(0, -Hd * k, S * 6, Hd * k, 0, { c: null, f: 'blue', fa: 0.2 }); D.key(null); D.poly([[0, -Hd * k - S * 0.8], [0, 0], [S * 6, 0]], false, { c: 'ink', lw: 2.6 }); D.line(0, -Hd * k, S * 6, -Hd * k, { c: 'blue', lw: 1.6 });
      D.stage(); D.key('arrows'); for (let i = 1; i <= 8; i++) { const h = Hd * i / 8, L = S * 0.6 + h / Hd * S * 4; D.arrow(L + S * 0.2, -Hd * k + h * k, S * 0.2, -Hd * k + h * k, { c: 'red', lw: 1.8, head: 7 }); } D.key(null);
      D.stage(); arr(s.points || [Hd / 4, Hd / 2, Hd]).forEach(h => { h = Math.min(Hd, num(h, 0)); const y = -Hd * k + h * k; D.dot(S * 6, y, S * 0.12, 'ink'); D.text('h = ' + fmt(h, 2) + ' m：P = ' + fmt(P0 + rho * g * h / 1000, 1) + ' kPa', S * 6.4, y, { size: 0.72, ax: 0 }); });
      D.foot('P = ' + (P0 ? 'P₀ + ' : '') + 'ρgh　壓力只看深度', { size: 0.8, gap: 0.6, c: 'grey' });
    }
  });

  /* ---------- flowprofile ---------- */
  D_('flowprofile', {
    subject: 'fluids', doc: '管內流速剖面：由密度、流速、管徑、黏滯係數算雷諾數 Re，自動判斷層流（拋物線剖面）或紊流（扁平剖面）。會動：{run:id}',
    props: { rho: '密度（預設 1000）', v: '平均流速 m/s（預設 0.05）', D: '管徑 m（預設 0.02）', mu: '黏滯係數 Pa·s（預設 0.001）', compare: 'true＝層流與紊流並排' },
    keys: "'laminar'、'turbulent'",
    build(n, D, s) {
      const S = D.S, rho = num(s.rho, 1000), v = num(s.v, 0.05), Dm = num(s.D, 0.02), mu = num(s.mu, 0.001), Re = rho * v * Dm / mu, lam = Re < 2300;
      const kinds = s.compare ? ['laminar', 'turbulent'] : [lam ? 'laminar' : 'turbulent'], R = S * 3, L = S * 10; n.fp = { kinds, R, L };
      kinds.forEach((kd, j) => { const y0 = j * (R * 2 + S * 3.6); D.key(kd); D.line(0, y0 - R, L, y0 - R, { c: 'ink', lw: 2.6 }); D.line(0, y0 + R, L, y0 + R, { c: 'ink', lw: 2.6 }); D.rect(0, y0 - R, L, 2 * R, 0, { c: null, f: 'blue', fa: 0.08 });
        const prof = y => kd === 'laminar' ? 1 - y * y : Math.pow(Math.max(0, 1 - Math.abs(y)), 1 / 7), x0 = S * 2, pts = []; for (let i = 0; i <= 30; i++) { const yy = -1 + i / 15; pts.push([x0 + prof(yy) * S * 5, y0 + yy * R]); } D.line(x0, y0 - R, x0, y0 + R, { c: 'grey', lw: 1 }); D.curve(pts, { c: 'red', lw: 2.4 });
        for (let i = -4; i <= 4; i++) { const yy = i / 4.4, l = prof(yy) * S * 5; if (l > S * 0.3) D.arrow(x0, y0 + yy * R, x0 + l, y0 + yy * R, { c: 'red', lw: 1.2, head: 6 }); }
        D.text(kd === 'laminar' ? '層流：拋物線剖面，中心最快 = 2 × 平均' : '紊流：剖面扁平、靠壁變化劇烈', L / 2, y0 + R + S * 0.5, { size: 0.75, ay: 0, c: kd === 'laminar' ? 'blue' : 'purple' }); D.key(null); });
      D.stage(); D.foot('Re = ρvD/μ = ' + fmt(Re, 0) + (Re < 2300 ? '（< 2300，層流）' : Re < 4000 ? '（2300–4000，過渡區）' : '（> 4000，紊流）'), { size: 0.85, weight: 700, c: lam ? 'blue' : 'purple', gap: 0.7 });
    },
    live(n, pen, t) { const F = n.fp; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; F.kinds.forEach((kd, j) => { const y0 = j * (F.R * 2 + S * 3.6); for (let i = -5; i <= 5; i++) { const yy = i / 5.6, sp = kd === 'laminar' ? 1 - yy * yy : Math.pow(1 - Math.abs(yy), 1 / 7), x = (((t * sp * S * 4 + (((i * 37) % 11) + 11) * S) % F.L) + F.L) % F.L, jit = kd === 'laminar' ? 0 : Math.sin(t * 7 + i * 3) * F.R * 0.06; ctx.fillStyle = pen.col('blue'); ctx.beginPath(); ctx.arc(x, y0 + yy * F.R + jit, S * 0.13, 0, 6.283); ctx.fill(); } }); }
  });

  /* ---------- airfoil（儒科夫斯基翼型＋庫塔條件） ---------- */
  const C = { add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]], mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, exp: t => [Math.cos(t), Math.sin(t)], abs: a => Math.hypot(a[0], a[1]) };
  K.pk.cx = C;
  D_('airfoil', {
    subject: 'aero', doc: '機翼（翼型）流線：給攻角與彎度，程式用儒科夫斯基變換＋庫塔條件算出真實的流線、上下表面流速與升力方向；超過失速角會標示失速。會動：{run:id} 空氣粒子流過，上方明顯比較快',
    props: { aoa: '攻角（度，預設 6）', camber: '彎度 0–0.2（預設 0.08）', thick: '厚度 0.04–0.2（預設 0.1）', lift: 'false＝不畫升力箭頭', lines: '流線數（預設 13）' },
    keys: "'wing'、'lift'、'upper'、'lower'",
    build(n, D, s) {
      const S = D.S, aoa = num(s.aoa, 6), al = aoa * Math.PI / 180, cam = pk.clamp(num(s.camber, 0.08), 0, 0.25), th = pk.clamp(num(s.thick, 0.1), 0.02, 0.25), z0 = [-th, cam], R = C.abs(C.sub([1, 0], z0)), U = 1;
      const one = C.sub([1, 0], z0), base = C.sub(C.exp(-al), C.div(C.mul([R * R, 0], C.exp(al)), C.mul(one, one))), Gam = -2 * Math.PI * C.div(C.mul(base, one), [0, 1])[0];
      const wz = z => { const d = C.sub(z, z0); return C.add(C.sub(C.exp(-al), C.div(C.mul([R * R, 0], C.exp(al)), C.mul(d, d))), C.div([0, Gam / (2 * Math.PI)], d)); };
      const ro = C.exp(-al), J = z => C.mul(C.add(z, C.div([1, 0], z)), ro), k = S * 4.2, T = z => { const w = J(z); return [w[0] * k, -w[1] * k]; };
      const wing = []; for (let i = 0; i <= 120; i++) wing.push(T(C.add(z0, [R * Math.cos(i / 120 * 6.2832), R * Math.sin(i / 120 * 6.2832)])));
      const NL = Math.max(5, Math.min(21, num(s.lines, 13))), lines = [], vel = (z) => { const w = wz(z); return [w[0], -w[1]]; };
      for (let j = 0; j < NL; j++) { let z = C.mul([-3.2, -1.5 + 3 * j / (NL - 1)], C.exp(al)); const pts = [], sps = [];
        for (let st = 0; st < 1200; st++) { const v = vel(z), sp = Math.hypot(v[0], v[1]); if (sp < 1e-3) break; const h = 0.02, z2 = [z[0] + v[0] / sp * h, z[1] + v[1] / sp * h], v2 = vel(z2), sp2 = Math.hypot(v2[0], v2[1]) || 1e-3, zn = [z[0] + (v[0] / sp + v2[0] / sp2) / 2 * h, z[1] + (v[1] / sp + v2[1] / sp2) / 2 * h]; if (C.abs(C.sub(zn, z0)) < R * 1.002) break; z = zn;
          const Z = J(z); if (st % 3 === 0) { pts.push([Z[0] * k, -Z[1] * k]); sps.push(Math.min(3, C.abs(C.div(wz(z), C.sub([1, 0], C.div([1, 0], C.mul(z, z))))))); } if (Z[0] > 3.0) break; }
        if (pts.length > 4) { const tm = [0]; for (let q = 1; q < pts.length; q++) tm.push(tm[q - 1] + Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]) / Math.max(0.15, (sps[q] + sps[q - 1]) / 2)); lines.push({ pts, sp: sps, tm }); } }
      n.af = { lines };
      lines.forEach(L => D.curve(L.pts, { c: 'teal', lw: 1.3, op: 0.75 }));
      D.stage(); D.key('wing'); D.poly(wing, true, { c: 'ink', lw: 2.4, f: 'grey', fa: 0.35 }); D.key(null);
      const stall = Math.abs(aoa) > 15; D.stage();
      const CL = 2 * Math.PI * Math.sin(al + Math.atan2(cam, 1 + th)) ; 
      if (s.lift !== false) { D.key('lift'); const L = pk.clamp(CL, -1.5, 2.2) * S * 2.4; D.arrow(0, 0, 0, -L, { c: stall ? 'grey' : 'green', lw: 3.4, head: 12 }); D.label('升力', 0, -L, { size: 0.82, c: stall ? 'red' : 'green', dirs: [[0, -1], [1, -1]], bg: true }); if (stall) D.foot('攻角超過約 15°：氣流從上表面分離（失速），實際升力會驟降，這裡的理想流不成立', { size: 0.72, c: 'red', gap: 0.3 }); D.key(null); }
      const up = n.af.lines.filter(L => L.pts.some(p => Math.abs(p[0]) < S * 2 && p[1] < 0)).map(L => Math.max(...L.sp)), lo = n.af.lines.filter(L => L.pts.some(p => Math.abs(p[0]) < S * 2 && p[1] > 0)).map(L => Math.max(...L.sp));
      
      D.foot('空氣從左邊水平吹來，機翼抬頭 ' + aoa + '°（攻角）', { size: 0.75, c: 'grey', gap: 0.5 }); D.foot('上表面流速約 ' + fmt(Math.max(...up, 1), 2) + ' 倍、下表面約 ' + fmt(Math.min(...lo, 1), 2) + ' 倍來流 → 上方壓力低，產生升力　C_L ≈ 2π sin(α+…) = ' + fmt(CL, 2), { size: 0.72, c: 'ink', gap: 0.25 });
    },
    live(n, pen, t) { const F = n.af; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; ctx.fillStyle = pen.col('blue');
      F.lines.forEach((L, j) => { const T = L.tm[L.tm.length - 1]; for (let q = 0; q < 3; q++) { const tt = ((t * S * 2.2 + q * T / 3 + j * 7) % T); let i = 1; while (i < L.tm.length - 1 && L.tm[i] < tt) i++; const f = (tt - L.tm[i - 1]) / ((L.tm[i] - L.tm[i - 1]) || 1), p = L.pts[i - 1], p2 = L.pts[i]; ctx.beginPath(); ctx.arc(p[0] + (p2[0] - p[0]) * f, p[1] + (p2[1] - p[1]) * f, S * 0.14, 0, 6.283); ctx.fill(); } }); }
  });

  /* ---------- aircraft ---------- */
  D_('aircraft', {
    subject: 'aero', doc: '飛機受力（升力、重力、推力、阻力）與三軸（俯仰、滾轉、偏航）；給數值時合力與運動狀態（等速、加速、爬升）由程式判斷',
    props: { forces: "{lift:10, weight:10, thrust:4, drag:4}（相對大小，選用）", axes: 'true＝畫三個旋轉軸', view: "'side' 側視（預設）｜'top' 俯視" },
    keys: "'lift'、'weight'、'thrust'、'drag'、'pitch'、'roll'、'yaw'",
    build(n, D, s) {
      const S = D.S, F = Object.assign({ lift: 10, weight: 10, thrust: 4, drag: 4 }, s.forces || {}), k = S * 0.42;
      const body = 'M0 0 C 2 -1.2 6 -1.3 16 -1.1 L 19 -4.2 L 20.2 -4.2 L 19.6 -1 C 20.5 -0.8 20.8 0.6 19.6 0.9 L 3 1.2 C 1 1.1 -0.6 0.6 0 0 Z';
      D.path(body, -S * 4.2, -S * 0.2, S * 0.42, { c: 'ink', lw: 2, f: 'grey', fa: 0.25 }); D.path('M6 0.4 L 10 0.4 L 14.5 3.6 L 12.6 3.6 Z', -S * 4.2, -S * 0.2, S * 0.42, { c: 'ink', lw: 1.6, f: 'blue', fa: 0.25 });
      const cx = 0, cy = 0, sc = v => S * 1.2 + num(v, 0) * S * 0.38; void k;
      D.stage(); [['lift', 0, -1, 'green', '升力 L', 0], ['weight', 0, 1, 'red', '重力 W', 0], ['thrust', -1, 0, 'blue', '推力 T', S * 4.5], ['drag', 1, 0, 'gold', '阻力 D', S * 4.6]].forEach(([key, dx, dy, c, lab, o0]) => { const L = sc(F[key]), bx = cx + dx * o0; D.key(key); D.arrow(bx, cy, bx + dx * L, cy + dy * L, { c, lw: 3.2, head: 11 }); D.label(lab + (s.forces ? ' = ' + F[key] : ''), bx + dx * L, cy + dy * L, { size: 0.82, c, dirs: [[dx, dy], [dx || 1, dy || -1]] }); D.key(null); });
      D.dot(cx, cy, S * 0.18, 'ink');
      if (s.axes) { D.stage(); [['pitch', '俯仰（繞翼展軸）', [0, 0], 'purple'], ['roll', '滾轉（繞機身軸）', [1, 0], 'teal'], ['yaw', '偏航（繞垂直軸）', [0, 1], 'gold']].forEach(([key, lab, d, c], i) => { D.key(key); const y = D.bounds()[3] + S * 0.9; D.arc(-S * 4 + S * 0.5, y, S * 0.4, -2.5, 2.2, { c, lw: 2 }); D.text(lab, -S * 3, y, { size: 0.75, ax: 0, c }); D.key(null); void d; }); }
      const ny = num(F.lift, 0) - num(F.weight, 0), nx = num(F.thrust, 0) - num(F.drag, 0);
      if (s.forces) { D.stage(); D.foot((Math.abs(ny) < 1e-9 ? '升力 = 重力（高度不變）' : ny > 0 ? '升力 > 重力 → 向上加速（爬升）' : '升力 < 重力 → 下降') + '；' + (Math.abs(nx) < 1e-9 ? '推力 = 阻力 → 等速' : nx > 0 ? '推力 > 阻力 → 加速' : '推力 < 阻力 → 減速'), { size: 0.8, gap: 0.8 }); }
    }
  });
})(Kinema);
