/* Kinema — linalg：線性代數模組
   plane（可被矩陣變形的格線平面，3Blue1Brown 的招牌畫面）、vec（平面上的向量，會跟著變形）、
   matrix（矩陣：列運算時數字交叉淡化、標出某一列／欄）
   動作：transform（對平面套用矩陣）、setmatrix（把矩陣換成新的數字） */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;
  const planeOf = n => n.scene.byId[n.spec.on] || n.scene.nodes.find(m => m.type === 'plane');

  A('plane', {
    subject: 'linalg', z: -2, soft: true, live: true,
    doc: '格線平面。用 transform 動作套用 2×2 矩陣，整個格線（和上面的 vec）會平滑變形。det 存在屬性 det，可用 readout 顯示',
    props: { x: '[最小, 最大]（預設 [-5,5]）', y: '[最小, 最大]（預設 [-3,3]）', basis: 'true 顯示基底向量 î ĵ', square: 'true 顯示單位正方形（看面積＝行列式）', matrix: '起始矩陣 [[a,b],[c,d]]' },
    state(n) { const m = n.spec.matrix || [[1, 0], [0, 1]]; return { a: +m[0][0], b: +m[0][1], c: +m[1][0], d: +m[1][1], det: 1 }; },
    init(n, R) { const s = n.spec; n.rx = (s.x || [-5, 5]).map(Number); n.ry = (s.y || [-3, 3]).map(Number); },
    box: n => [n.rx[0], -n.ry[1], n.rx[1], -n.ry[0]],
    obstacles: () => [],
    derive(n) { const s = n.st; s.det = s.a * s.d - s.b * s.c; },
    reveal: () => 1.3,
    draw(n, pen) {
      const s = n.st, rx = n.rx, ry = n.ry, ctx = pen.ctx, p = s.p, low = pen.Q.name === 'low' || pen.Q.name === 'static';
      const M = (x, y) => [s.a * x + s.b * y, -(s.c * x + s.d * y)];
      /* 原本的格線（淡）：讓人看得出「變了多少」 */
      const bg = new Path2D(); for (let x = Math.ceil(rx[0]); x <= rx[1]; x++) { bg.moveTo(x, -ry[0]); bg.lineTo(x, -ry[1]); } for (let y = Math.ceil(ry[0]); y <= ry[1]; y++) { bg.moveTo(rx[0], -y); bg.lineTo(rx[1], -y); }
      ctx.save(); ctx.globalAlpha *= 0.28 * U.win(p, 0, 0.4); ctx.strokeStyle = pen.col('grey'); ctx.lineWidth = pen.px(1); ctx.stroke(bg); ctx.restore();
      /* 變形後的格線：裁在平面範圍內，所以再怎麼拉伸也不會跑出去 */
      ctx.save(); ctx.beginPath(); ctx.rect(rx[0], -ry[1], rx[1] - rx[0], ry[1] - ry[0]); ctx.clip();
      const ext = Math.max(rx[1] - rx[0], ry[1] - ry[0]) * 1.5, k = Math.ceil(ext), step = low ? 2 : 1, g = new Path2D(), ax = new Path2D();
      for (let i = -k; i <= k; i += step) { if (i === 0) continue; let q = M(i, -ext), r = M(i, ext); g.moveTo(q[0], q[1]); g.lineTo(r[0], r[1]); q = M(-ext, i); r = M(ext, i); g.moveTo(q[0], q[1]); g.lineTo(r[0], r[1]); }
      let q = M(0, -ext), r = M(0, ext); ax.moveTo(q[0], q[1]); ax.lineTo(r[0], r[1]); q = M(-ext, 0); r = M(ext, 0); ax.moveTo(q[0], q[1]); ax.lineTo(r[0], r[1]);
      const f = U.win(p, 0.15, 0.9);
      if (f < 1) { ctx.beginPath(); ctx.arc(0, 0, ext * f, 0, Math.PI * 2); ctx.clip(); }   /* 進場：從原點往外展開 */
      ctx.globalAlpha *= 0.75; ctx.strokeStyle = pen.col(s.color || 'blue'); ctx.lineWidth = pen.px(1.2); ctx.stroke(g);
      ctx.globalAlpha /= 0.75; ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = pen.px(1.8); ctx.stroke(ax);
      if (n.spec.square) { const a = M(1, 0), b = M(1, 1), c = M(0, 1); pen.part(G.poly([[0, 0], a, b, c], true), { stroke: 'accent', fill: 'accent', fa: 0.25, lw: 1.6 }, 0.6, 1); }
      ctx.restore();
      if (n.spec.basis) {
        const i = M(1, 0), j = M(0, 1);
        pen.arrow(0, 0, i[0], i[1], { stroke: 'green', lw: 3, head: 11 }, 0.6, 1); pen.arrow(0, 0, j[0], j[1], { stroke: 'red', lw: 3, head: 11 }, 0.7, 1);
      }
    }
  });
  V('transform', { subject: 'linalg', doc: '對 plane 套用矩陣（從目前的狀態平滑變到新矩陣；compose:true 表示「再乘上去」）', args: { transform: 'plane id', matrix: '[[a,b],[c,d]]', compose: 'true：新矩陣 × 目前矩陣', dur: '秒（預設 2）' },
    compile(a, C) {
      const n = C.node(a.transform); if (!n || n.type !== 'plane') return; let m = a.matrix || [[1, 0], [0, 1]]; const L = n.logic;
      if (a.compose) m = [[m[0][0] * L.a + m[0][1] * L.c, m[0][0] * L.b + m[0][1] * L.d], [m[1][0] * L.a + m[1][1] * L.c, m[1][0] * L.b + m[1][1] * L.d]];
      const dur = a.dur == null ? 2 : +a.dur; C.tween(n, 'a', +m[0][0], dur); C.tween(n, 'b', +m[0][1], dur); C.tween(n, 'c', +m[1][0], dur); C.tween(n, 'd', +m[1][1], dur);
    } });

  A('vec', {
    subject: 'linalg', z: 2, soft: true, live: true, labelSlots: ['NE', 'E', 'N', 'SE', 'NW', 'S', 'W', 'SW'],
    doc: '平面上的向量（從原點或 from 出發）。有 plane 時會跟著矩陣變形。{set:id, vx:2, vy:1} 平滑改變',
    props: { v: '[x, y]', from: '[x, y] 起點（預設原點）', label: "標籤，例如 '$\\vec{v}$'", fixed: 'true 不跟著 plane 變形', coords: 'true 在尖端顯示座標（改用 label 更自由）' },
    deps: n => { const p = planeOf(n); return p ? [p.id] : []; },
    state: n => ({ vx: n.spec.v ? +n.spec.v[0] : 1, vy: n.spec.v ? +n.spec.v[1] : 1 }),
    init(n) { n.pad = [5, 5, 5, 5]; },
    geo(n) {
      const s = n.st, p = n.spec.fixed ? null : planeOf(n), f = n.spec.from || [0, 0], M = p ? (x, y) => [p.st.a * x + p.st.b * y, p.st.c * x + p.st.d * y] : (x, y) => [x, y];
      const a = M(+f[0], +f[1]), b = M(+f[0] + s.vx, +f[1] + s.vy); return [a[0], a[1], b[0], b[1]];
    },
    box(n) { const g = n.def.geo(n); return [Math.min(g[0], g[2]), -Math.max(g[1], g[3]), Math.max(g[0], g[2]), -Math.min(g[1], g[3])]; },
    labelHost(n) { const g = n.def.geo(n); return { x0: g[2], x1: g[2], y0: g[3], y1: g[3], l: -3, t: -3, r: 3, b: 3 }; },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], g[1], g[2], g[3], 6); },
    reveal: () => 0.7,
    draw(n, pen) { const g = n.def.geo(n); if (Math.hypot(g[2] - g[0], g[3] - g[1]) > 1e-3) pen.arrow(g[0], -g[1], g[2], -g[3], { stroke: n.st.color || 'accent', lw: 3, head: 12 }); }
  });

  /* ---------- matrix ---------- */
  A('matrix', {
    subject: 'linalg', space: 'flow',
    doc: '矩陣（數字或 TeX）。setmatrix 把內容換成新的（有變的格子交叉淡化），可同時標出一列。{set:id, hlRow:1} 或 hlCol 標示',
    props: { rows: '[[1,2],[3,4]]', name: "左邊的名稱，例如 'A ='", aug: '增廣矩陣的分隔線在第幾欄之前', hlRow: '標出的列（-1 沒有）', hlCol: '標出的欄' },
    state: n => ({ ver: 0, mix: 1, hlRow: n.spec.hlRow == null ? -1 : +n.spec.hlRow, hlCol: n.spec.hlCol == null ? -1 : +n.spec.hlCol }), discrete: ['ver', 'hlRow', 'hlCol'],
    init(n, R) {
      const s = n.spec, S = R.S; n.vers = n.vers || [s.rows || [[1, 0], [0, 1]]];
      const cell = v => R.text(typeof v === 'number' ? '$' + String(+v.toFixed(3)).replace('-', '-') + '$' : '$' + String(v).replace(/\$/g, '') + '$', { size: S });
      const T = n.vers.map(rows => rows.map(r => r.map(cell))), nr = Math.max(...n.vers.map(v => v.length)), nc = Math.max(...n.vers.map(v => Math.max(...v.map(r => r.length))));
      const cw = new Array(nc).fill(S * 1.2), rh = new Array(nr).fill(S * 1.5);
      T.forEach(v => v.forEach((r, i) => r.forEach((c, j) => { cw[j] = Math.max(cw[j], c.w); rh[i] = Math.max(rh[i], c.h + S * 0.2); })));
      const gapX = S * 1.1, br = S * 0.55, name = s.name ? R.text(String(s.name), { size: S }) : null, nameW = name ? name.w + S * 0.5 : 0;
      const xs = [], ys = []; let x = nameW + br + S * 0.3; cw.forEach((w, j) => { if (s.aug != null && j === +s.aug) x += S * 0.5; xs.push(x + w / 2); x += w + gapX; }); x -= gapX; let y = S * 0.2; rh.forEach(h => { ys.push(y + h / 2); y += h; });
      n.m = { S, T, xs, ys, cw, rh, nr, nc, br, name, nameW, right: x + S * 0.3, H: y + S * 0.2, augX: s.aug != null && xs[+s.aug] != null ? xs[+s.aug] - cw[+s.aug] / 2 - gapX / 2 - S * 0.25 : null };
      n.bx = [0, 0, n.m.right + br, n.m.H];
    },
    box: n => n.bx,
    reveal: n => 0.8 + 0.08 * n.m.nr * n.m.nc,
    draw(n, pen) {
      const m = n.m, st = n.st, S = m.S, cur = m.T[st.ver] || m.T[0], prev = m.T[Math.max(0, st.ver - 1)] || cur, mix = st.mix, ctx = pen.ctx, L = m.nameW, c = st.color || 'ink';
      if (m.name) pen.text(m.name, 0, m.H / 2, { ax: 0, ay: 0.5, color: 'ink' }, 0, 0.4);
      if (st.hlRow >= 0 && st.hlRow < m.nr) pen.part(G.rect(L + m.br, m.ys[st.hlRow] - m.rh[st.hlRow] / 2, m.right - L - m.br, m.rh[st.hlRow], 4), { fill: 'accent', fa: 0.2 }, 0.5, 1);
      if (st.hlCol >= 0 && st.hlCol < m.nc) pen.part(G.rect(m.xs[st.hlCol] - m.cw[st.hlCol] / 2 - S * 0.3, S * 0.1, m.cw[st.hlCol] + S * 0.6, m.H - S * 0.2, 4), { fill: 'blue', fa: 0.2 }, 0.5, 1);
      pen.part(G.poly([[L + m.br, 0], [L, 0], [L, m.H], [L + m.br, m.H]]), { stroke: c, lw: 2 }, 0, 0.5);
      pen.part(G.poly([[m.right, 0], [m.right + m.br, 0], [m.right + m.br, m.H], [m.right, m.H]]), { stroke: c, lw: 2 }, 0.1, 0.6);
      if (m.augX != null) pen.line(m.augX, S * 0.25, m.augX, m.H - S * 0.25, { stroke: 'grey', lw: 1.3, dash: [4, 4] }, 0.3, 0.7);
      const srcOf = v => (n.vers[v] || []);
      for (let i = 0; i < m.nr; i++) for (let j = 0; j < m.nc; j++) {
        const a = cur[i] && cur[i][j], b = prev[i] && prev[i][j], w0 = 0.2 + (i * m.nc + j) / (m.nr * m.nc) * 0.5, changed = mix < 1 && String((srcOf(st.ver)[i] || [])[j]) !== String((srcOf(Math.max(0, st.ver - 1))[i] || [])[j]), a0 = ctx.globalAlpha;
        if (changed && b && mix < 0.5) { ctx.globalAlpha = a0 * (1 - mix * 2); pen.text(b, m.xs[j], m.ys[i], { color: 'ink' }); }
        else if (a) { ctx.globalAlpha = a0 * (changed ? (mix - 0.5) * 2 : 1); pen.text(a, m.xs[j], m.ys[i], { color: changed ? 'accent' : 'ink' }, w0, w0 + 0.3); }
        ctx.globalAlpha = a0;
      }
    }
  });
  V('setmatrix', { subject: 'linalg', doc: '把 matrix 的內容換成新的（列運算的結果）。有變的數字會淡出再淡入並短暫變色', args: { setmatrix: 'matrix id', rows: '新的二維陣列', hlRow: '同時標出哪一列（選用）', dur: '秒' },
    compile(a, C) {
      const n = C.node(a.setmatrix); if (!n || n.type !== 'matrix') return; n.vers.push(a.rows || n.vers[n.vers.length - 1]); n.init(n.R);
      if (a.hlRow != null) C.set(n, 'hlRow', +a.hlRow);
      C.set(n, 'mix', 0); C.set(n, 'ver', n.vers.length - 1, 0.001); C.tween(n, 'mix', 1, a.dur == null ? 0.9 : +a.dur, { from: 0, delay: 0.002, ease: 'linear' });
    } });
})(Kinema);
