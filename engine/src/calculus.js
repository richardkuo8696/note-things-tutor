/* Kinema — calculus：微積分模組
   axes（座標軸，定義整個場景的座標）、plot（函數圖形）、point（曲線上的點）、tangent（切線）、
   secant（割線，h→0 變切線）、area（曲線下面積）、riemann（黎曼和）
   座標一律用「資料座標」：at:[1,2] 就是圖上的 (1,2)。y 範圍很大或很小時引擎自動調整縱向比例。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;
  const nice = span => { const raw = span / 6, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
  const tickFmt = (v, step) => { const d = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step))); return U.fmt(v, d).replace('-', '−'); };
  const axesOf = n => n.scene.byId[n.spec.axes] || n.scene.nodes.find(m => m.type === 'axes');
  const plotOf = n => n.scene.byId[n.spec.on] || n.scene.nodes.find(m => m.type === 'plot');
  const fOf = n => { const p = plotOf(n); return p && p.f ? p.f : (x => 0); };
  const dfdx = (f, x) => { const h = 1e-4; return (f(x + h) - f(x - h)) / (2 * h); };
  const rangeOf = n => { const ax = axesOf(n); return ax ? { x: ax.rx, y: ax.ry } : { x: [-5, 5], y: [-3, 3] }; };

  A('axes', {
    subject: 'calculus', z: -2, soft: true,
    doc: '座標軸。一個場景放一個，之後所有演員的座標就是圖上的座標',
    props: { x: '[最小, 最大]', y: '[最小, 最大]', xlabel: 'x 軸名稱（預設 x）', ylabel: 'y 軸名稱（預設 y）', grid: 'true 畫淡格線', step: '[x 刻度間距, y 刻度間距]（選用）' },
    init(n, R) {
      const s = n.spec, rx = n.rx = (s.x || [-5, 5]).map(Number), ry = n.ry = (s.y || [-3, 3]).map(Number), ys = n.scene.ys, S = R.S * 0.68;
      const sx = s.step ? +s.step[0] : nice(rx[1] - rx[0]), sy = s.step ? +s.step[1] : nice(ry[1] - ry[0]);
      n.ax0 = U.clamp(0, rx[0], rx[1]); n.ay0 = U.clamp(0, ry[0], ry[1]);
      const mk = (lo, hi, st) => { const out = []; for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-6; v += st) out.push(Math.abs(v) < st * 1e-6 ? 0 : v); return out; };
      n.tx = mk(rx[0], rx[1], sx).filter(v => v !== n.ax0 || n.ax0 === rx[0]).map(v => ({ v, tb: R.text(tickFmt(v, sx), { size: S }) }));
      n.ty = mk(ry[0], ry[1], sy).filter(v => v !== n.ay0 || n.ay0 === ry[0]).map(v => ({ v, tb: R.text(tickFmt(v, sy), { size: S }) }));
      n.lx = R.text(s.xlabel == null ? '$x$' : String(s.xlabel), { size: R.S * 0.82 }); n.ly = R.text(s.ylabel == null ? '$y$' : String(s.ylabel), { size: R.S * 0.82 });
      const wy = Math.max(0, ...n.ty.map(t => t.tb.w));
      n.pad = [n.ax0 === rx[0] ? wy + 10 : 4, n.ly.h + 10, n.lx.w + 16, n.ay0 === ry[0] ? S * 1.36 + 8 : 4];
    },
    box: n => [n.rx[0], -n.ry[1] * n.scene.ys, n.rx[1], -n.ry[0] * n.scene.ys],
    reveal: () => 1.1,
    obstacles(n) {
      const ys = n.scene.ys, rx = n.rx, ry = n.ry, S = n.R.S;
      return K.segItems(rx[0], n.ay0 * ys, rx[1], n.ay0 * ys, 16, 4).map(o => (o.b = S * 1.3, o)).concat(K.segItems(n.ax0, ry[0] * ys, n.ax0, ry[1] * ys, 12, 4).map(o => (o.l = -S * 1.6, o)));
    },
    draw(n, pen) {
      const rx = n.rx, ry = n.ry, ys = n.scene.ys, Y = v => -v * ys, c = n.st.color || 'grey', px = pen.px.bind(pen);
      if (n.spec.grid) { n.tx.forEach(t => pen.line(t.v, Y(ry[0]), t.v, Y(ry[1]), { stroke: 'grey', lw: 0.6, glow: false }, 0.3, 0.9)); n.ty.forEach(t => pen.line(rx[0], Y(t.v), rx[1], Y(t.v), { stroke: 'grey', lw: 0.6, glow: false }, 0.3, 0.9)); pen.ctx.globalAlpha *= 1; }
      pen.arrow(rx[0], Y(n.ay0), rx[1] + px(10), Y(n.ay0), { stroke: c, lw: 1.8, head: 9, glow: false }, 0, 0.6);
      pen.arrow(n.ax0, Y(ry[0]), n.ax0, Y(ry[1]) - px(10), { stroke: c, lw: 1.8, head: 9, glow: false }, 0.1, 0.7);
      n.tx.forEach(t => { pen.line(t.v, Y(n.ay0) - px(3), t.v, Y(n.ay0) + px(3), { stroke: c, lw: 1.2, glow: false }, 0.4, 0.8); pen.text(t.tb, t.v, Y(n.ay0) + px(6), { ax: 0.5, ay: 0, color: 'grey' }, 0.5, 1); });
      n.ty.forEach(t => { pen.line(n.ax0 - px(3), Y(t.v), n.ax0 + px(3), Y(t.v), { stroke: c, lw: 1.2, glow: false }, 0.4, 0.8); pen.text(t.tb, n.ax0 - px(7), Y(t.v), { ax: 1, ay: 0.5, color: 'grey' }, 0.5, 1); });
      pen.text(n.lx, rx[1] + px(14), Y(n.ay0), { ax: 0, ay: 0.5, color: 'grey' }, 0.6, 1);
      pen.text(n.ly, n.ax0, Y(ry[1]) - px(12), { ax: 0.5, ay: 1, color: 'grey' }, 0.6, 1);
    }
  });

  /* 把函數取樣成線段（超出 y 範圍的地方切斷）。init 和 morph（函數變形）共用 */
  function plotBuild(n, R, f) {
      const s = n.spec, r = rangeOf(n), ys = n.scene.ys, d = s.domain || r.x, N = R.Q.name === 'low' || R.Q.name === 'static' ? 110 : 240;
      const lo = r.y[0], hi = r.y[1], segs = []; let cur = [], prev = null;
      for (let i = 0; i <= N; i++) {
        const x = d[0] + (d[1] - d[0]) * i / N, y = f(x), ok = isFinite(y) && y >= lo && y <= hi;
        if (prev && isFinite(y) && isFinite(prev[1]) && ok !== prev[2] && Math.abs(y - prev[1]) < (hi - lo) * 3) { /* 進出邊界：補一個剛好在邊界上的點 */
          const b = (ok ? prev[1] : y) > hi ? hi : lo, t = (b - prev[1]) / (y - prev[1]), xb = prev[0] + (x - prev[0]) * t;
          if (isFinite(xb)) cur.push([xb, -b * ys]);
        }
        if (ok) cur.push([x, -y * ys]); else if (cur.length) { if (cur.length > 1) segs.push(cur); cur = []; }
        prev = [x, y, ok];
      }
      if (cur.length > 1) segs.push(cur);
      n.segs = segs.map(p => G.poly(p)); n.len = n.segs.reduce((a, b) => a + b.len, 0) || 1;
      const all = [].concat(...segs); n.pts = all; n.obsStep = Math.max(1, Math.round(all.length / 30)); n.last = all.length ? all[all.length - 1] : [0, 0];
      n.bx = all.length ? [Math.min(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[0])), Math.max(...all.map(p => p[1]))] : [0, 0, 0, 0];
  }
  A('plot', {
    subject: 'calculus', z: -1, soft: true, labelSlots: ['E', 'NE', 'SE', 'N', 'S', 'NW', 'W', 'SW'],
    doc: '函數圖形（畫在 axes 上，超出 y 範圍的部分自動裁掉）。morph 動作可以讓它平滑變形成另一個函數',
    state: () => ({ ver: 0, mix: 1 }), discrete: ['ver'],
    derive(n) {
      if (!n.fns || n.fns.length < 2) return; const v = Math.round(n.st.ver), m = U.clamp(n.st.mix, 0, 1), key = v + '|' + m.toFixed(3); if (n.builtKey === key) return; n.builtKey = key;
      const A0 = n.fns[Math.max(0, v - 1)], B0 = n.fns[v] || A0; n.f = m >= 1 ? B0 : x => { const a = A0(x), b = B0(x); return a + (b - a) * m; };
      plotBuild(n, n.R, n.f);
    },
    props: { fn: "x 的函數，例如 'x^2'、'sin(x)'、'exp(-x)*cos(3x)'、'1/x'", domain: '[從, 到]（預設整個 x 範圍）', label: '標籤（自動放在曲線尾端不擋線的地方）' },
    init(n, R) {
      const s = n.spec;
      try { n.f = K.parseFn(s.fn || 'x'); } catch (e) { n.scene.warn(e.message); n.f = x => 0; }
      n.fns = n.fns || [n.f]; n.fns[0] = n.f; n.builtKey = null;
      plotBuild(n, R, n.f);
      const plots = n.scene.nodes.filter(m => m.type === 'plot'); n.auto = K.palette[plots.indexOf(n) % K.palette.length];
    },
    box: n => n.bx,
    obstacles(n) { const out = [], ys = 1; n.pts.forEach((p, i) => { if (i % n.obsStep === 0) out.push({ x0: p[0], x1: p[0], y0: -p[1], y1: -p[1], l: -6, t: -6, r: 6, b: 6 }); }); return out; }, selfObs: true,
    labelHost: n => ({ x0: n.last[0], x1: n.last[0], y0: -n.last[1], y1: -n.last[1], l: -2, r: 2, t: -2, b: 2 }),
    reveal: () => 1.4,
    draw(n, pen) { let a = 0; n.segs.forEach(sg => { const b = a + sg.len / n.len; pen.part(sg, { stroke: n.st.color || n.auto, lw: pen.T.lw + 0.4 }, a, b); a = b; }); }
  });

  V('morph', { subject: 'calculus', doc: '讓函數圖形平滑變形成另一個函數（例如 sin(x) 變成 sin(2x)、泰勒多項式一項一項逼近）', args: { morph: 'plot id', fn: '新的函數', dur: '秒' },
    compile(a, C) { const n = C.node(a.morph); if (!n || n.type !== 'plot') return; let f; try { f = K.parseFn(a.fn); } catch (e) { C.warn(e.message); return; } n.fns = n.fns || [n.f]; n.fns.push(f); const dur = a.dur == null ? 1.6 : +a.dur; C.set(n, 'ver', n.fns.length - 1); C.tween(n, 'mix', 1, dur, { from: 0, ease: a.ease || 'inout' }); } });
  A('point', {
    subject: 'calculus', how: 'pop', z: 2,
    doc: '曲線上的點。{set:id, a:新的x} 會沿著曲線滑過去',
    props: { on: '哪一條 plot（預設第一條）', a: 'x 座標', guides: 'true 畫到兩軸的虛線', label: '標籤' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ a: +n.spec.a || 0 }),
    init(n) { n.pad = [6, 6, 6, 6]; },
    derive(n) { n.st.fy = fOf(n)(n.st.a); },
    box(n) { const y = -fOf(n)(n.st.a) * n.scene.ys; return [n.st.a, y, n.st.a, y]; },
    obstacles(n) { if (!n.spec.guides) return []; const ax = axesOf(n), ys = n.scene.ys, a = n.st.a, y = fOf(n)(a) * ys; return ax ? K.segItems(a, y, a, ax.ay0 * ys, 5, 4).concat(K.segItems(a, y, ax.ax0, y, 5, 4)) : []; }, selfObs: true,
    draw(n, pen) {
      const a = n.st.a, y = -fOf(n)(a) * n.scene.ys, ax = axesOf(n);
      if (n.spec.guides && ax) { const st = { stroke: 'grey', lw: 1.2, dash: [5, 5] }; pen.line(a, y, a, -ax.ay0 * n.scene.ys, st); pen.line(a, y, ax.ax0, y, st); }
      pen.part(G.circle(a, y, pen.px(5.5)), { fill: n.st.color || 'accent' });
    }
  });

  function clipLine(x1, y1, x2, y2, b) { /* Liang–Barsky */
    let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1, P = [-dx, dx, -dy, dy], Q = [x1 - b[0], b[2] - x1, y1 - b[1], b[3] - y1];
    for (let i = 0; i < 4; i++) { if (Math.abs(P[i]) < 1e-12) { if (Q[i] < 0) return null; } else { const r = Q[i] / P[i]; if (P[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } } }
    return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
  }
  function lineThrough(n, x, y, m) {
    const ys = n.scene.ys, r = rangeOf(n), L = (n.spec.len != null ? +n.spec.len : (r.x[1] - r.x[0]) * 0.5) / 2, k = Math.hypot(1, m * ys), dx = L / k, dy = m * ys * L / k;
    return clipLine(x - dx, -(y * ys) + dy, x + dx, -(y * ys) - dy, [r.x[0], -r.y[1] * ys, r.x[1], -r.y[0] * ys]);
  }
  A('tangent', {
    subject: 'calculus', z: 1, soft: true,
    doc: '切線，跟著 a 滑動。斜率存在屬性 m，可用 readout 顯示（watch:"id.m"）',
    props: { on: '哪一條 plot', a: '切點的 x', len: '線長（x 方向的單位）', label: '標籤' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ a: +n.spec.a || 0, m: 0 }),
    init(n) { n.pad = [6, 6, 6, 6]; },
    derive(n) { n.st.m = dfdx(fOf(n), n.st.a); },
    geo(n) { const f = fOf(n), a = n.st.a; return lineThrough(n, a, f(a), dfdx(f, a)) || [a, 0, a, 0]; },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], -g[1], g[2], -g[3], 8); },
    box(n) { const g = n.def.geo(n); return [Math.min(g[0], g[2]), Math.min(g[1], g[3]), Math.max(g[0], g[2]), Math.max(g[1], g[3])]; },
    draw(n, pen) { const g = n.def.geo(n), a = n.st.a; pen.line(g[0], g[1], g[2], g[3], { stroke: n.st.color || 'accent' }, 0, 0.8); pen.part(G.circle(a, -fOf(n)(a) * n.scene.ys, pen.px(5)), { fill: n.st.color || 'accent' }, 0.6, 1); }
  });
  A('secant', {
    subject: 'calculus', z: 1, soft: true,
    doc: '割線：通過 x=a 與 x=a+h 兩點。{set:id, h:0.01} 就會看到割線變成切線。斜率在屬性 m',
    props: { on: '哪一條 plot', a: '第一點的 x', h: '兩點的 x 距離', len: '線長' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ a: +n.spec.a || 0, h: n.spec.h == null ? 1 : +n.spec.h, m: 0 }),
    init(n) { n.pad = [6, 6, 6, 6]; },
    slope(n) { const f = fOf(n), a = n.st.a, h = n.st.h; return Math.abs(h) < 1e-4 ? dfdx(f, a) : (f(a + h) - f(a)) / h; },
    derive(n) { n.st.m = n.def.slope(n); },
    geo(n) { /* 線一定延伸超過兩個點；h→0 時長度平滑收斂成切線的長度 */
      const f = fOf(n), a = n.st.a, h = n.st.h, m = n.def.slope(n), ys = n.scene.ys, r = rangeOf(n), ext = (n.spec.len != null ? +n.spec.len : (r.x[1] - r.x[0]) * 0.5) / 2 / Math.hypot(1, m * ys);
      const x1 = Math.min(a, a + h) - ext, x2 = Math.max(a, a + h) + ext, y = x => -(f(a) + m * (x - a)) * ys;
      return clipLine(x1, y(x1), x2, y(x2), [r.x[0], -r.y[1] * ys, r.x[1], -r.y[0] * ys]) || [a, 0, a, 0];
    },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], -g[1], g[2], -g[3], 8); },
    box(n) { const g = n.def.geo(n); return [Math.min(g[0], g[2]), Math.min(g[1], g[3]), Math.max(g[0], g[2]), Math.max(g[1], g[3])]; },
    draw(n, pen) {
      const g = n.def.geo(n), f = fOf(n), a = n.st.a, h = n.st.h, ys = n.scene.ys, c = n.st.color || 'green';
      pen.line(g[0], g[1], g[2], g[3], { stroke: c }, 0, 0.8);
      pen.part(G.circle(a, -f(a) * ys, pen.px(5)), { fill: c }, 0.6, 1); pen.part(G.circle(a + h, -f(a + h) * ys, pen.px(5)), { fill: c }, 0.7, 1);
    }
  });
  const simpson = (f, a, b) => { const N = 64, h = (b - a) / N; let s = f(a) + f(b); for (let i = 1; i < N; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return s * h / 3; };
  A('area', {
    subject: 'calculus', z: -1.5, soft: true, how: 'fade',
    doc: '曲線下面積（著色）。{set:id, to:3} 會讓面積掃過去。面積值在屬性 val',
    props: { on: '哪一條 plot', from: '起點 x', to: '終點 x' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ from: +n.spec.from || 0, to: n.spec.to == null ? 1 : +n.spec.to, val: 0 }),
    derive(n) { n.st.val = simpson(fOf(n), n.st.from, n.st.to); },
    box(n) { const f = fOf(n), ys = n.scene.ys, a = n.st.from, b = n.st.to; let lo = 0, hi = 0; for (let i = 0; i <= 12; i++) { const y = f(a + (b - a) * i / 12); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } const r = rangeOf(n); return [Math.min(a, b), -Math.min(hi, r.y[1]) * ys, Math.max(a, b), -Math.max(lo, r.y[0]) * ys]; },
    draw(n, pen) {
      const f = fOf(n), ys = n.scene.ys, a = n.st.from, b = n.st.to, r = rangeOf(n), N = 60, pts = [[a, 0]];
      if (Math.abs(b - a) < 1e-6) return;
      for (let i = 0; i <= N; i++) { const x = a + (b - a) * i / N; pts.push([x, -U.clamp(f(x), r.y[0], r.y[1]) * ys]); }
      pts.push([b, 0]); pen.part(G.poly(pts, true), { fill: n.st.color || 'blue', fa: 0.28 });
    }
  });
  A('riemann', {
    subject: 'calculus', z: -1.5, soft: true,
    doc: '黎曼和的長方形。{set:id, n:32} 長方形會越切越細。總和在屬性 sum',
    props: { on: '哪一條 plot', from: '起點 x', to: '終點 x', n: '幾個長方形', kind: "'left'｜'right'｜'mid'" },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ n: +n.spec.n || 4, sum: 0 }),
    rects(n) { const f = fOf(n), s = n.spec, a = +s.from || 0, b = s.to == null ? 1 : +s.to, N = Math.max(1, Math.round(n.st.n)), w = (b - a) / N, k = s.kind === 'right' ? 1 : s.kind === 'mid' ? 0.5 : 0, out = []; for (let i = 0; i < N; i++) out.push([a + i * w, w, f(a + (i + k) * w)]); return out; },
    derive(n) { n.st.sum = n.def.rects(n).reduce((s, r) => s + r[1] * r[2], 0); },
    box(n) { const s = n.spec, a = +s.from || 0, b = s.to == null ? 1 : +s.to, ys = n.scene.ys, f = fOf(n); let lo = 0, hi = 0; for (let i = 0; i <= 16; i++) { const y = f(a + (b - a) * i / 16); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [a, -hi * ys, b, -lo * ys]; },
    reveal: () => 1.2,
    draw(n, pen) {
      const rs = n.def.rects(n), ys = n.scene.ys, c = n.st.color || 'teal', N = rs.length, thin = N > 40;
      rs.forEach((r, i) => { const a = N > 1 ? i / N * 0.7 : 0, y = -r[2] * ys; pen.part(G.rect(r[0], Math.min(0, y), r[1], Math.abs(y), 0), { stroke: thin ? null : c, fill: c, fa: 0.25, lw: 1.3, glow: false }, a, Math.min(1, a + 0.3)); });
    }
  });
})(Kinema);
