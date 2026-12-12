/* Kinema — physics：物理模組
   演員（長相由引擎決定）：ground wall incline train cart car block ball spring pendulum vector
   動作（物理由引擎計算）：drive accelerate launch collide oscillate swing slide spin（skater 角動量守恆）
   單位：世界座標 1 = 1 公尺；y 向上；地面預設在 y=0，車輛／方塊的 at 是「底部中央」。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb, RAD = Math.PI / 180;

  /* ---------- 共用畫法 ---------- */
  function wheel(pen, cx, cy, r, ang, c, a, b) {
    pen.part(G.circle(cx, cy, r), { stroke: c, fill: 'ink', fa: 0.08 }, a, b);
    const sp = new Path2D(); for (let i = 0; i < 3; i++) { const t = ang + i * Math.PI / 3; sp.moveTo(cx - Math.cos(t) * r * 0.72, cy - Math.sin(t) * r * 0.72); sp.lineTo(cx + Math.cos(t) * r * 0.72, cy + Math.sin(t) * r * 0.72); }
    pen.part({ p2d: sp, len: r * 4.4 }, { stroke: c, lw: 1.3, glow: false }, a, b);
    pen.part(G.circle(cx, cy, r * 0.2), { fill: c }, a, b);
  }
  /* 地上的影子與速度線：便宜但很有「真的在動」的感覺（畫質 low 時關掉） */
  function grounded(n, pen, halfW) {
    if (!pen.Q.fx || n.st.p < 1) return;
    const ctx = pen.ctx, a0 = ctx.globalAlpha;
    if (n.spec.shadow !== false && Math.abs(n.st.rot) < 1) { ctx.globalAlpha = a0 * 0.16; ctx.fillStyle = pen.col('grey'); ctx.beginPath(); ctx.ellipse(0, 0.03, halfW * 1.02, 0.07, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = a0; }
    const mv = n.st.mv || 0, v = n.st.vx || 0;
    if (mv > 0.01 && Math.abs(v) > 0.3) {
      const dir = v > 0 ? -1 : 1, len = U.clamp(Math.abs(v) * 0.12, 0.15, 0.9), b = n.box(), h = b[3] - b[1];
      ctx.globalAlpha = a0 * 0.5 * mv; ctx.strokeStyle = pen.col('grey'); ctx.lineWidth = pen.px(1.6); ctx.lineCap = 'round'; ctx.beginPath();
      [0.3, 0.55, 0.8].forEach((f, i) => { const y = b[1] + h * f, x = dir * (halfW + 0.12 + i % 2 * 0.1); ctx.moveTo(x, y); ctx.lineTo(x + dir * len * (1 - i * 0.2), y); });
      ctx.stroke(); ctx.globalAlpha = a0;
    }
  }
  const moving = () => ({ vx: 0, vy: 0, mv: 0 });
  /* 放在斜面上：spec.on = 斜面 id，spec.s = 從斜面底端沿斜面的距離 */
  function onIncline(n, st) {
    const inc = (n.scene.spec.actors || []).find(a => a && a.id === n.spec.on && a.type === 'incline'); if (!inc) return st;
    const p = inclinePos(inc, +n.spec.s || 0); st.x = p[0]; st.y = p[1]; st.rot = p[2]; return st;
  }
  function inclinePos(inc, s) {
    const at = inc.at || [0, 0], ang = (inc.angle == null ? 30 : +inc.angle), w = +inc.w || 4, left = inc.rise === 'left';
    /* rise:'right'（預設）＝右邊高；底端在低的那一側 */
    const x0 = left ? at[0] + w / 2 : at[0] - w / 2, dir = left ? -1 : 1;
    return [x0 + dir * Math.cos(ang * RAD) * s, at[1] + Math.sin(ang * RAD) * s, dir * ang];
  }
  K.inclinePos = inclinePos;
  const massText = (n, R) => { const t = n.spec.text != null ? n.spec.text : n.spec.mass != null ? n.spec.mass + ' kg' : null; n.tb = t != null ? R.text(String(t), { size: R.S * 0.82 }) : null; };

  /* ---------- 場地 ---------- */
  A('ground', {
    subject: 'physics', z: -3, soft: true, how: 'write', live: true,
    doc: '地面（一條線加斜紋）。沒寫範圍時自動涵蓋所有演員會到的地方',
    props: { y: '高度（預設 0）', from: '左端 x', to: '右端 x' },
    state: n => ({ y: +n.spec.y || 0 }),
    init(n) {
      const s = n.spec; let lo = 1e9, hi = -1e9;
      /* 沒寫範圍：涵蓋所有演員在整段時間軸上會到的 x，再多留 0.8 公尺 */
      n.scene.nodes.forEach(m => {
        if (m === n || !m.R || m.space !== 'world' || m.unit !== 'world' || m.def.internal || m.deps.length) return;
        const b = m.box(), xs = [m.base.x]; (m.tracks.x || []).forEach(tr => { if (tr.fn) [0, 0.25, 0.5, 0.75, 1].forEach(u => xs.push(tr.fn(u, u * (tr.t1 - tr.t0)))); else if (tr.set === undefined) xs.push(tr.a, tr.b); });
        xs.forEach(x => { if (isFinite(x)) { lo = Math.min(lo, x + b[0]); hi = Math.max(hi, x + b[2]); } });
      });
      if (lo > hi) { lo = -4; hi = 4; }
      n.x0 = s.from != null ? +s.from : lo - 0.8; n.x1 = s.to != null ? +s.to : hi + 0.8; n.pad = [0, 0, 0, 10];
    },
    box: n => [n.x0, 0, n.x1, 0],
    obstacles(n) { const y = n.st.y * n.scene.ys; return K.segItems(n.x0, y, n.x1, y, 40, 4).map(o => (o.b = 12, o)); },
    draw(n, pen) {
      const c = n.st.color || 'grey'; pen.line(n.x0, 0, n.x1, 0, { stroke: c, lw: 2.2 }, 0, 0.7);
      const h = new Path2D(), d = pen.px(9), step = pen.px(14); let len = 0; for (let x = n.x0 + step * 0.5; x < n.x1; x += step) { h.moveTo(x, 0); h.lineTo(x - d * 0.7, d); len += d; }
      pen.part({ p2d: h, len }, { stroke: c, lw: 1, glow: false }, 0.4, 1);
    }
  });
  A('wall', {
    subject: 'physics', z: -3, soft: true,
    doc: '牆（垂直線加斜紋），彈簧可以接在上面',
    props: { at: '[x, 底部 y]', h: '高度（預設 2）', face: "'right'（斜紋在左，預設）｜'left'" },
    init(n) { n.h = +n.spec.h || 2; n.pad = n.spec.face === 'left' ? [0, 0, 10, 0] : [10, 0, 0, 0]; },
    box: n => [0, -n.h, 0, 0],
    draw(n, pen) {
      const c = n.st.color || 'grey', s = n.spec.face === 'left' ? 1 : -1; pen.line(0, 0, 0, -n.h, { stroke: c, lw: 2.2 }, 0, 0.7);
      const h = new Path2D(), d = pen.px(9), step = pen.px(14); let len = 0; for (let y = -step * 0.5; y > -n.h; y -= step) { h.moveTo(0, y); h.lineTo(s * d, y + d * 0.7); len += d; }
      pen.part({ p2d: h, len }, { stroke: c, lw: 1, glow: false }, 0.4, 1);
    }
  });
  A('incline', {
    subject: 'physics', z: -2, soft: true,
    doc: '斜面。其他演員寫 on:"斜面id", s:距離 就會貼在斜面上；用 slide 動作沿斜面滑',
    props: { at: '[底邊中央 x, 底邊 y]', w: '底邊長（預設 4）', angle: '傾斜角（度，預設 30）', rise: "'right'（右邊高，預設）｜'left'" },
    init(n, R) { const s = n.spec; n.w = +s.w || 4; n.ang = s.angle == null ? 30 : +s.angle; n.h = n.w * Math.tan(n.ang * RAD); n.left = s.rise === 'left'; n.tb = R.text(n.ang + '°', { size: R.S * 0.74 }); },
    box: n => [-n.w / 2, -n.h, n.w / 2, 0],
    obstacles(n) { const x = n.st.x, y = n.st.y * n.scene.ys, lo = n.left ? x + n.w / 2 : x - n.w / 2, hi = n.left ? x - n.w / 2 : x + n.w / 2; return K.segItems(lo, y, hi, y + n.h, 12).concat(K.segItems(hi, y, hi, y + n.h, 6), K.segItems(lo, y, hi, y, 10)); },
    draw(n, pen) {
      const w = n.w, h = n.h, c = n.st.color || 'ink', L = n.left, lo = L ? w / 2 : -w / 2, hi = L ? -w / 2 : w / 2;
      pen.part(G.poly([[lo, 0], [hi, 0], [hi, -h]], true), { stroke: c, fill: c, fa: 0.07 }, 0, 0.8);
      const r = Math.min(w * 0.22, 0.8), a0 = L ? Math.PI : 0, a1 = L ? Math.PI + n.ang * RAD : -n.ang * RAD;
      pen.part(G.arc(lo, 0, r, a0, a1), { stroke: 'grey', lw: 1.3, glow: false }, 0.6, 1);
      const am = (a0 + a1) / 2; pen.text(n.tb, lo + Math.cos(am) * (r + pen.px(16)), Math.sin(am) * (r + pen.px(16)) - pen.px(2), { color: 'grey' }, 0.6, 1);
    }
  });

  /* ---------- 會動的東西 ---------- */
  const TRAIN = {
    body: 'M-1.5 -0.36 L-1.5 -1.26 Q-1.5 -1.42 -1.34 -1.42 L0.72 -1.42 Q1.22 -1.4 1.43 -0.78 L1.5 -0.52 Q1.52 -0.36 1.36 -0.36 Z',
    front: 'M0.56 -1.24 L0.84 -1.24 Q1.1 -1.17 1.23 -0.84 L0.56 -0.84 Z',
    stripe: 'M-1.5 -0.62 L1.47 -0.62',
    base: 'M-1.32 -0.36 L1.3 -0.36 L1.24 -0.24 L-1.26 -0.24 Z',
    car: 'M-1.3 -0.36 L-1.3 -1.26 Q-1.3 -1.42 -1.14 -1.42 L1.14 -1.42 Q1.3 -1.42 1.3 -1.26 L1.3 -0.36 Z'
  };
  A('train', {
    subject: 'physics',
    doc: '火車（車頭朝右；車輪會依移動距離轉動）。at 是車頭的底部中央',
    props: { at: '[x, y]', cars: '後面掛幾節車廂（0~3）', face: "'left' 車頭朝左", label: '標籤', mass: '質量（collide 會用）' },
    state: moving,
    init(n) { n.cars = U.clamp(Math.round(+n.spec.cars || 0), 0, 3); n.face = n.spec.face === 'left' ? -1 : 1; },
    box(n) { const back = 1.5 + n.cars * 2.9; return n.face > 0 ? [-back, -1.42, 1.52, 0] : [-1.52, -1.42, back, 0]; },
    reveal: n => 1.3 + 0.3 * n.cars,
    draw(n, pen) {
      const c = n.st.color || 'blue', ctx = pen.ctx, ang = (n.st.x / 0.2) * n.face;
      grounded(n, pen, 1.5);
      ctx.save(); if (n.face < 0) ctx.scale(-1, 1);
      for (let k = n.cars; k >= 1; k--) { /* 車廂 */
        const ox = -k * 2.9, a = 0.25 + (k / (n.cars + 1)) * 0.3; ctx.save(); ctx.translate(ox, 0);
        pen.part(G.d(TRAIN.car), { stroke: c, fill: c, fa: 0.14 }, a, a + 0.45);
        for (let i = 0; i < 4; i++) pen.part(G.rect(-1.08 + i * 0.56, -1.22, 0.4, 0.36, 0.05), { stroke: c, lw: 1.4, fill: 'ink', fa: 0.1, glow: false }, a + 0.2, a + 0.55);
        pen.line(-1.3, -0.62, 1.3, -0.62, { stroke: c, lw: 1.3, glow: false }, a + 0.2, a + 0.5);
        pen.line(1.3, -0.5, 1.4, -0.5, { stroke: c, lw: 2 }, a + 0.3, a + 0.5);
        wheel(pen, -0.85, -0.2, 0.2, ang, c, a + 0.25, a + 0.6); wheel(pen, 0.85, -0.2, 0.2, ang, c, a + 0.3, a + 0.65);
        ctx.restore();
      }
      pen.part(G.d(TRAIN.body), { stroke: c, fill: c, fa: 0.16 }, 0, 0.55);
      pen.part(G.d(TRAIN.front), { stroke: c, lw: 1.5, fill: 'ink', fa: 0.12, glow: false }, 0.3, 0.7);
      for (let i = 0; i < 3; i++) pen.part(G.rect(-1.26 + i * 0.56, -1.22, 0.4, 0.36, 0.05), { stroke: c, lw: 1.4, fill: 'ink', fa: 0.1, glow: false }, 0.35 + i * 0.05, 0.75);
      pen.part(G.d(TRAIN.stripe), { stroke: 'accent', lw: 2, glow: false }, 0.45, 0.8);
      pen.part(G.d(TRAIN.base), { stroke: c, lw: 1.4, fill: c, fa: 0.3, glow: false }, 0.4, 0.8);
      pen.part(G.circle(1.36, -0.5, 0.06), { fill: 'accent' }, 0.7, 1);
      [-1.0, -0.42, 0.42, 1.0].forEach((x, i) => wheel(pen, x, -0.2, 0.2, ang, c, 0.5 + i * 0.05, 0.9 + i * 0.03));
      ctx.restore();
    }
  });
  A('cart', {
    subject: 'physics',
    doc: '實驗台車（平板＋兩個輪子），碰撞、牛頓定律題常用。at 是底部中央',
    props: { at: '[x, y]', w: '長（預設 1.6）', mass: '質量，會寫在車上', text: '車上文字（取代質量）', label: '標籤', on: '斜面 id', s: '在斜面上的位置' },
    state: n => onIncline(n, moving()),
    init(n, R) { n.w = +n.spec.w || 1.6; massText(n, R); },
    box: n => [-n.w / 2, -0.85, n.w / 2, 0],
    draw(n, pen) {
      const w = n.w, c = n.st.color || 'blue', r = 0.17, ang = n.st.x / r;
      grounded(n, pen, w / 2);
      pen.part(G.rect(-w / 2, -0.85, w, 0.52, 0.07), { stroke: c, fill: c, fa: 0.16 }, 0, 0.6);
      K.textIn(pen, n.tb, 0, -0.59, w, 0.52, { color: 'ink', a: 0.45, b: 1 });
      wheel(pen, -w / 2 + 0.3, -r, r, ang, c, 0.35, 0.85); wheel(pen, w / 2 - 0.3, -r, r, ang, c, 0.45, 0.95);
    }
  });
  const CAR = 'M-1.1 -0.3 L-1.1 -0.62 Q-1.08 -0.74 -0.94 -0.76 L-0.62 -0.8 L-0.3 -1.12 Q-0.22 -1.2 -0.1 -1.2 L0.42 -1.2 Q0.54 -1.2 0.62 -1.1 L0.84 -0.8 L1.0 -0.74 Q1.1 -0.7 1.1 -0.58 L1.1 -0.3 Z';
  A('car', {
    subject: 'physics',
    doc: '小汽車（朝右）。at 是底部中央',
    props: { at: '[x, y]', face: "'left' 朝左", label: '標籤', mass: '質量' },
    state: moving,
    init(n) { n.face = n.spec.face === 'left' ? -1 : 1; },
    box: () => [-1.1, -1.2, 1.1, 0],
    draw(n, pen) {
      const c = n.st.color || 'green', ctx = pen.ctx, ang = (n.st.x / 0.22) * n.face;
      grounded(n, pen, 1.1); ctx.save(); if (n.face < 0) ctx.scale(-1, 1);
      pen.part(G.d(CAR), { stroke: c, fill: c, fa: 0.16 }, 0, 0.6);
      pen.part(G.d('M-0.5 -0.82 L-0.24 -1.08 L0.1 -1.08 L0.1 -0.82 Z M0.2 -1.08 L0.42 -1.08 L0.66 -0.82 L0.2 -0.82 Z'), { stroke: c, lw: 1.3, fill: 'ink', fa: 0.1, glow: false }, 0.35, 0.8);
      wheel(pen, -0.62, -0.22, 0.22, ang, c, 0.45, 0.9); wheel(pen, 0.62, -0.22, 0.22, ang, c, 0.5, 0.95);
      ctx.restore();
    }
  });
  A('block', {
    subject: 'physics',
    doc: '方塊（木塊／物體）。at 是底部中央；mass 會寫在方塊上',
    props: { at: '[x, y]', w: '寬（預設 1）', h: '高（預設 1）', mass: '質量', text: '方塊上的字', label: '標籤', on: '斜面 id', s: '在斜面上的位置（沿斜面距離）' },
    state: n => onIncline(n, moving()),
    init(n, R) { n.w = +n.spec.w || 1; n.h = +n.spec.h || 1; massText(n, R); },
    box: n => [-n.w / 2, -n.h, n.w / 2, 0],
    draw(n, pen) {
      const c = n.st.color || 'gold'; grounded(n, pen, n.w / 2);
      pen.part(G.rect(-n.w / 2, -n.h, n.w, n.h, Math.min(0.08, n.w * 0.08)), { stroke: c, fill: c, fa: 0.18 }, 0, 0.7);
      K.textIn(pen, n.tb, 0, -n.h / 2, n.w, n.h, { color: 'ink', a: 0.45, b: 1 });
    }
  });
  A('ball', {
    subject: 'physics',
    doc: '球。at 是球心（放在地上就把 y 設成半徑）。roll:true 會依移動距離滾動',
    props: { at: '[x, y] 球心', r: '半徑（預設 0.3）', mass: '質量', text: '球上的字', roll: 'true 顯示滾動', label: '標籤' },
    state: moving,
    init(n, R) { n.r = +n.spec.r || 0.3; massText(n, R); },
    box: n => [-n.r, -n.r, n.r, n.r],
    draw(n, pen) {
      const r = n.r, c = n.st.color || 'red';
      pen.part(G.circle(0, 0, r), { stroke: c, fill: c, fa: 0.22 }, 0, 0.8);
      if (n.spec.roll) { const a = n.st.x / r; pen.line(0, 0, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, { stroke: c, lw: 1.6, glow: false }, 0.5, 1); pen.part(G.circle(0, 0, r * 0.12), { fill: c }, 0.5, 1); }
      else K.textIn(pen, n.tb, 0, 0, r * 1.5, r * 1.5, { color: 'ink', a: 0.45, b: 1 });
    }
  });
  A('spring', {
    subject: 'physics', soft: true, live: true,
    doc: '彈簧，接在兩個東西之間，會跟著伸縮',
    props: { from: "[x,y] 或 '演員id' 或 'id.錨點'（l r t b c）", to: '同上', coils: '圈數（預設 8）', label: '標籤（例如 k）' },
    deps: n => [n.spec.from, n.spec.to].filter(r => typeof r === 'string').map(r => r.split('.')[0]),
    geo(n) { const e = K.ends(n); return [e[0], -e[1], e[2], -e[3]]; },
    box(n) { const g = n.def.geo(n), w = 0.16; return [Math.min(g[0], g[2]) - (g[0] === g[2] ? w : 0), Math.min(g[1], g[3]) - (g[1] === g[3] ? w : 0), Math.max(g[0], g[2]) + (g[0] === g[2] ? w : 0), Math.max(g[1], g[3]) + (g[1] === g[3] ? w : 0)]; },
    draw(n, pen) {
      const g = n.def.geo(n), dx = g[2] - g[0], dy = g[3] - g[1], L = Math.hypot(dx, dy) || 1e-6, ux = dx / L, uy = dy / L, N = (+n.spec.coils || 8) * 2, lead = Math.min(0.18, L * 0.12), amp = 0.15, pts = [[g[0], g[1]], [g[0] + ux * lead, g[1] + uy * lead]];
      for (let i = 0; i < N; i++) { const t = lead + (L - 2 * lead) * (i + 0.5) / N, s = i % 2 ? -1 : 1; pts.push([g[0] + ux * t - uy * amp * s, g[1] + uy * t + ux * amp * s]); }
      pts.push([g[2] - ux * lead, g[3] - uy * lead], [g[2], g[3]]);
      pen.part(G.poly(pts), { stroke: n.st.color || 'teal', lw: 2 });
    }
  });
  A('pendulum', {
    subject: 'physics',
    doc: '單擺。at 是懸掛點；用 swing 動作讓它擺動，或 {set:id, angle:20}',
    props: { at: '[x, y] 懸掛點', length: '擺長（預設 2）', angle: '起始角度（度，偏右為正）', r: '擺錘半徑', label: '標籤' },
    state: n => ({ angle: +n.spec.angle || 0 }),
    init(n) { n.L = +n.spec.length || 2; n.r = +n.spec.r || 0.22; n.pad = [0, 12, 0, 0]; },
    bob(n) { const a = n.st.angle * RAD; return [Math.sin(a) * n.L, Math.cos(a) * n.L]; },
    box(n) { const b = n.def.bob(n); return [Math.min(-0.5, b[0] - n.r), 0, Math.max(0.5, b[0] + n.r), b[1] + n.r]; },
    labelHost(n, h) { const b = n.def.bob(n), x = n.st.x + b[0], y = n.st.y * n.scene.ys - b[1]; return { x0: x - n.r, x1: x + n.r, y0: y - n.r, y1: y + n.r, l: 0, t: 0, r: 0, b: 0 }; },
    labelSlots: ['S', 'E', 'W', 'SE', 'SW'],
    anchors: n => ({ bob: n.def.bob(n) }),
    draw(n, pen) {
      const b = n.def.bob(n), c = n.st.color || 'gold';
      pen.line(-0.5, 0, 0.5, 0, { stroke: 'grey', lw: 2.2 }, 0, 0.4);
      const h = new Path2D(), d = pen.px(8); let len = 0; for (let x = -0.4; x <= 0.5; x += pen.px(13)) { h.moveTo(x, 0); h.lineTo(x + d * 0.7, -d); len += d; }
      pen.part({ p2d: h, len }, { stroke: 'grey', lw: 1, glow: false }, 0.2, 0.6);
      if (Math.abs(n.st.angle) > 0.5) pen.line(0, 0, 0, n.L * 0.5, { stroke: 'grey', lw: 1, dash: [4, 5] }, 0.4, 1);
      pen.line(0, 0, b[0], b[1], { stroke: 'ink', lw: 1.6 }, 0.3, 0.8);
      pen.part(G.circle(b[0], b[1], n.r), { stroke: c, fill: c, fa: 0.25 }, 0.6, 1);
    }
  });
  A('skater', {
    subject: 'physics', live: true,
    doc: '溜冰選手（正面看、繞鉛直軸自轉）。用 spin 動作讓他轉；spin 給 arms 就會收手／張手，轉速由角動量守恆自動算。可被 readout 讀：id.omega（圈/秒）、id.I（相對轉動慣量）',
    props: { at: '[x, y] 腳的位置', arms: '手張開程度 0~1（預設 1 全開）', omega: '起始轉速（圈/秒，預設 0）', label: '標籤' },
    state: n => { const a = n.spec.arms == null ? 1 : +n.spec.arms; return { arms: a, phase: 0, omega: +n.spec.omega || 0, I: 1 + 3 * a * a }; },
    init(n) { n.pad = [0, 6, 0, 0]; },
    box: () => [-0.86, -1.82, 0.86, 0.06],
    labelSlots: ['S', 'E', 'W', 'N'],
    draw(n, pen) {
      const c = n.st.color || 'blue', a = U.clamp(n.st.arms, 0, 1), ph = n.st.phase * RAD, R = 0.15 + 0.65 * a, co = Math.cos(ph), si = Math.sin(ph), sy = -1.33;
      const f = 0.5 + 0.5 * Math.abs(co), u = pen.u, limb = 0.085 * u, hem = 0.25 + Math.min(0.13, Math.abs(n.st.omega) * 0.07), P = (pts, cl) => G.poly(pts, cl);
      pen.line(0, -1.98, 0, 0.02, { stroke: 'grey', lw: 1, dash: [4, 5], glow: false }, 0, 0.3);
      pen.part(G.ellipse(0, sy, R, R * 0.2), { stroke: 'grey', lw: 1, dash: [3, 5], glow: false }, 0.6, 1);
      const arm = (k, a0, b0) => {
        const front = k * si > 0, sx = k * 0.19 * co, hx = k * R * co, hy = sy + k * R * 0.2 * si + 0.1 * (1 - a), ex = (sx + hx) / 2 + k * 0.05 * (1 - a) * co, ey = (sy + hy) / 2 + 0.13 * (1 - a);
        pen.part(P([[sx, sy + 0.03], [ex, ey], [hx, hy]]), { stroke: c, lw: limb * (front ? 0.82 : 0.66), glow: false }, a0, b0);
        pen.part(G.circle(hx, hy, front ? 0.06 : 0.048), { fill: 'ink', fa: front ? 0.95 : 0.6 }, a0, b0);
      };
      arm(si > 0 ? -1 : 1, 0.45, 0.9);                                  /* 後面的手先畫 */
      /* 抬起來的腳（收在支撐腳的膝蓋旁）、支撐腳、冰鞋 */
      pen.part(P([[-0.07 * co, -0.78], [-0.3 * co, -0.5], [-0.07 * co, -0.34]]), { stroke: c, lw: limb * 0.9, glow: false }, 0.25, 0.7);
      pen.part(P([[0.04 * co, -0.78], [0.02, -0.12]]), { stroke: c, lw: limb, glow: false }, 0.2, 0.65);
      pen.part(P([[-0.06, -0.2], [0.07, -0.2], [0.07 + 0.09 * f, -0.045], [-0.06, -0.045]], true), { stroke: 'ink', fill: 'ink', fa: 0.85, lw: 1.2, glow: false }, 0.5, 0.85);
      pen.line(-0.1, 0, 0.14 + 0.09 * f, 0, { stroke: 'ink', lw: 2, glow: false }, 0.6, 0.9);
      /* 裙襬（轉越快張越開）、上身、脖子、髮髻、頭 */
      pen.part(P([[-0.115 * f, -1.0], [0.115 * f, -1.0], [hem * (0.75 + 0.25 * f), -0.72], [-hem * (0.75 + 0.25 * f), -0.72]], true), { stroke: c, fill: c, fa: 0.55 }, 0.2, 0.75);
      pen.part(P([[-0.2 * f, sy - 0.03], [0.2 * f, sy - 0.03], [0.115 * f, -0.98], [-0.115 * f, -0.98]], true), { stroke: c, fill: c, fa: 0.3 }, 0.1, 0.65);
      pen.line(0, sy - 0.03, 0, -1.47, { stroke: c, lw: limb * 0.6, glow: false }, 0.1, 0.4);
      pen.part(G.circle(-0.12 * si, -1.71, 0.065), { fill: c, fa: 0.9 }, 0.3, 0.6);
      pen.part(G.circle(0, -1.6, 0.14), { stroke: c, fill: c, fa: 0.3 }, 0, 0.5);
      arm(si > 0 ? 1 : -1, 0.45, 0.9);
    }
  });
  A('vector', {
    subject: 'physics', z: 3, live: true, soft: true, labelSlots: ['E', 'N', 'S', 'W', 'NE', 'SE', 'NW', 'SW'],
    doc: '力／速度的箭頭，黏在某個演員上跟著走。標籤自動放在箭頭尖端外側',
    props: { on: '黏在哪個演員', from: "從演員的哪個錨點出發（'c' 中心，預設｜'t'｜'b'｜'l'｜'r'）", dir: '方向（度：0 向右、90 向上、-90 向下、180 向左）', len: '長度（公尺）', label: "標籤，例如 '$mg$'" },
    deps: n => (n.spec.on ? [n.spec.on] : []),
    state: n => ({ dir: +n.spec.dir || 0, len: n.spec.len == null ? 1 : +n.spec.len }),
    init(n) { n.pad = [5, 5, 5, 5]; },
    geo(n) {
      const o = n.scene.byId[n.spec.on], p = o ? o.anchor(n.spec.from || 'c') : [n.st.x, n.st.y * n.scene.ys], rot = o && n.spec.local ? o.st.rot : 0, a = (n.st.dir + rot) * RAD;
      return [p[0], p[1], p[0] + Math.cos(a) * n.st.len, p[1] + Math.sin(a) * n.st.len];
    },
    box(n) { const g = n.def.geo(n), x = n.st.x, y = n.st.y * n.scene.ys; return [Math.min(g[0], g[2]) - x, -(Math.max(g[1], g[3]) - y), Math.max(g[0], g[2]) - x, -(Math.min(g[1], g[3]) - y)]; },
    labelHost(n) { const g = n.def.geo(n); return { x0: g[2], x1: g[2], y0: g[3], y1: g[3], l: -3, t: -3, r: 3, b: 3 }; },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], g[1], g[2], g[3], 6); },
    reveal: () => 0.6,
    draw(n, pen) { const g = n.def.geo(n), x = n.st.x, y = n.st.y * n.scene.ys; if (n.st.len > 1e-3) pen.arrow(g[0] - x, -(g[1] - y), g[2] - x, -(g[3] - y), { stroke: n.st.color || 'accent', lw: 2.6, head: 12 }); }
  });

  /* 輔助演員：拋體軌跡、碰撞火花 */
  A('trail', {
    subject: 'physics', internal: true, soft: true, z: -1, noFit: false,
    doc: '（內部用）運動軌跡',
    init(n) { n.sh = G.poly(n.spec.pts.map(p => [p[0], -p[1]])); },
    box: n => n.sh.box,
    draw(n, pen) { const ctx = pen.ctx, sh = n.sh, p = n.st.p; ctx.save(); ctx.strokeStyle = pen.col(n.st.color || 'grey'); ctx.lineWidth = pen.px(1.6); ctx.setLineDash([pen.px(6), pen.px(6)]); ctx.beginPath(); const pts = n.spec.pts, N = Math.max(1, Math.round((pts.length - 1) * p)); for (let i = 0; i <= N; i++) i ? ctx.lineTo(pts[i][0], -pts[i][1]) : ctx.moveTo(pts[i][0], -pts[i][1]); ctx.stroke(); ctx.restore(); }
  });
  A('spark', {
    subject: 'physics', internal: true, soft: true, z: 5, how: 'fade',
    doc: '（內部用）碰撞火花',
    state: n => ({ k: 0 }),
    init(n) { n.pad = [26, 26, 26, 26]; },
    box: () => [0, 0, 0, 0],
    obstacles: () => [],
    draw(n, pen) {
      const k = n.st.k, ctx = pen.ctx; if (k <= 0 || k >= 1) return;
      const r0 = pen.px(6 + 10 * k), r1 = pen.px(10 + 22 * k), N = pen.Q.fx ? 8 : 5;
      ctx.save(); ctx.globalAlpha *= 1 - k; ctx.strokeStyle = pen.col('accent'); ctx.lineWidth = pen.px(2.2); ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + 0.3; ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); }
      ctx.stroke(); ctx.restore();
    }
  });

  /* ================= 物理動作 ================= */
  const massOf = n => +n.spec.mass || 1;
  /* 等速／等加速：x(t) 用真正的運動方程式，不是緩動曲線 */
  function motion1D(C, n, v0, a, dur, delay) {
    const x0 = n.logic.x, o = { delay: delay || 0 };
    C.fn(n, 'x', dur, (u, t) => x0 + v0 * t + 0.5 * a * t * t, o);
    C.fn(n, 'vx', dur, (u, t) => v0 + a * t, o);
    C.fn(n, 'mv', dur, u => (u < 1 ? Math.min(1, u * 8, (1 - u) * 8 + 0.3) : 0), Object.assign({ end: 0 }, o));
    return x0 + v0 * dur + 0.5 * a * dur * dur;
  }
  V('drive', { subject: 'physics', doc: '等速直線運動', args: { drive: 'id', v: '速度 m/s（負的往左）', dur: '秒', to: '或是給終點 x（自動算時間）' },
    compile(a, C) { const n = C.node(a.drive); if (!n) return; const v = a.v == null ? 2 : +a.v; let dur = a.dur == null ? 2 : +a.dur; if (a.to != null && v) dur = Math.abs((+a.to - n.logic.x) / v); if (a.to != null && v && Math.sign(+a.to - n.logic.x) !== Math.sign(v)) C.warn('drive：「' + n.id + '」的速度方向到不了 to'); motion1D(C, n, v, 0, dur); } });
  V('accelerate', { subject: 'physics', doc: '等加速度直線運動（x = x₀ + v₀t + ½at²）', args: { accelerate: 'id', a: '加速度 m/s²', v0: '初速（預設延續目前速度）', dur: '秒' },
    compile(a, C) { const n = C.node(a.accelerate); if (!n) return; motion1D(C, n, a.v0 != null ? +a.v0 : (n.logic.vx || 0), +a.a || 0, a.dur == null ? 2 : +a.dur); } });
  V('launch', { subject: 'physics', doc: '拋體運動（真的拋物線，落到 ground 高度為止，並畫出虛線軌跡）', args: { launch: 'id', v: '[vx, vy] 或用 speed＋angle', speed: '初速大小', angle: '仰角（度）', g: '重力加速度（預設 9.8）', ground: '落地高度（預設：球的半徑或 0）', trail: 'false 不畫軌跡' },
    compile(a, C) {
      const n = C.node(a.launch); if (!n) return;
      const v = a.v ? [+a.v[0], +a.v[1]] : [(+a.speed || 5) * Math.cos((+a.angle || 0) * RAD), (+a.speed || 5) * Math.sin((+a.angle || 0) * RAD)], g = a.g == null ? 9.8 : +a.g;
      const x0 = n.logic.x, y0 = n.logic.y, yg = a.ground != null ? +a.ground : (n.type === 'ball' ? n.r : 0), disc = v[1] * v[1] + 2 * g * (y0 - yg);
      const T = a.dur != null ? +a.dur : g > 0 && disc >= 0 ? (v[1] + Math.sqrt(disc)) / g : 2;
      if (T <= 0.01) { C.warn('launch：「' + n.id + '」已經在地面上，請給向上的速度'); return; }
      C.fn(n, 'x', T, (u, t) => x0 + v[0] * t); C.fn(n, 'y', T, (u, t) => y0 + v[1] * t - 0.5 * g * t * t);
      C.fn(n, 'vx', T, () => v[0]); C.fn(n, 'vy', T, (u, t) => v[1] - g * t);
      if (a.trail !== false) { const pts = []; for (let i = 0; i <= 40; i++) { const t = T * i / 40; pts.push([x0 + v[0] * t, y0 + v[1] * t - 0.5 * g * t * t]); } const tr = C.add({ type: 'trail', pts, color: n.spec.color }); if (tr) C.tween(tr, 'p', 1, T, { from: 0, ease: 'linear' }); }
    } });
  V('collide', { subject: 'physics', doc: '一維碰撞：兩個東西以各自的速度接近，引擎算出剛好碰到的時刻與碰後速度（動量守恆），並加上火花與震動', args: { collide: '[左邊的id, 右邊的id]', v: '[v₁, v₂] 碰前速度 m/s', e: '恢復係數：1 完全彈性、0 完全非彈性（黏在一起）、0~1 之間', after: '碰後再演幾秒（預設 1.5）', m: '[m₁, m₂]（預設用演員的 mass）' },
    compile(a, C) {
      const ids = U.arr(a.collide), A1 = C.node(ids[0]), B1 = C.node(ids[1]); if (!A1 || !B1) return;
      let L = A1, R = B1, v = a.v ? [+a.v[0], +a.v[1]] : [2, 0];
      if (L.logic.x > R.logic.x) { L = B1; R = A1; v = [v[1], v[0]]; }
      const m = a.m ? (L === A1 ? [+a.m[0], +a.m[1]] : [+a.m[1], +a.m[0]]) : [massOf(L), massOf(R)], e = a.e == null ? 1 : U.clamp(+a.e, 0, 1);
      const bl = L.box(), br = R.box(), gap = (R.logic.x + br[0] * R.logic.s) - (L.logic.x + bl[2] * L.logic.s), rel = v[0] - v[1];
      if (rel <= 1e-6) { C.warn('collide：「' + L.id + '」追不上「' + R.id + '」（左邊的速度要比右邊大）'); return; }
      const tc = Math.max(0.05, gap / rel), after = a.after == null ? 1.5 : +a.after;
      if (tc > 6) C.warn('collide：要 ' + tc.toFixed(1) + ' 秒才碰到，請把兩者放近一點或加快速度');
      const p = m[0] * v[0] + m[1] * v[1], M = m[0] + m[1], u1 = (p - m[1] * e * rel) / M, u2 = (p + m[0] * e * rel) / M;
      motion1D(C, L, v[0], 0, tc); motion1D(C, R, v[1], 0, tc);
      const xc = L.logic.x + bl[2] * L.logic.s, yc = L.logic.y + Math.min(-bl[1], -br[1]) * 0.5;
      motion1D(C, L, u1, 0, after, tc); motion1D(C, R, u2, 0, after, tc);
      /* 碰撞瞬間：火花＋短暫震動（非彈性比較悶，震得小） */
      const sp = C.add({ type: 'spark', at: [xc, yc] });
      if (sp) { C.set(sp, 'p', 1, tc); C.tween(sp, 'k', 1, 0.45, { delay: tc, from: 0, ease: 'out' }); C.set(sp, 'p', 0, tc + 0.46); }
      const amp = 0.03 + 0.04 * e;
      [L, R].forEach(n => C.fn(n, 'dy', 0.28, u => Math.sin(u * Math.PI * 5) * amp * (1 - u), { delay: tc, end: 0 }));
      C.end = Math.max(C.end, C.t0 + tc + after);
    } });
  V('oscillate', { subject: 'physics', doc: '簡諧運動：先拉到振幅處，再放手振盪（x = x₀ + A cos ωt）', args: { oscillate: 'id', amp: '振幅（公尺）', period: '週期（秒）', cycles: '幾個週期（預設 3）', damping: '阻尼（0 不衰減）', axis: "'x'（預設）｜'y'" },
    compile(a, C) {
      const n = C.node(a.oscillate); if (!n) return; const A0 = a.amp == null ? 0.8 : +a.amp, T = a.period == null ? 1.6 : +a.period, cyc = a.cycles == null ? 3 : +a.cycles, g = +a.damping || 0, k = a.axis === 'y' ? 'y' : 'x', x0 = n.logic[k], w = 2 * Math.PI / T;
      C.tween(n, k, x0 + A0, 0.7, { ease: 'out' });
      C.fn(n, k, T * cyc, (u, t) => x0 + A0 * Math.exp(-g * t) * Math.cos(w * t), { delay: 0.9 });
      if (k === 'x') C.fn(n, 'vx', T * cyc, (u, t) => -A0 * w * Math.exp(-g * t) * Math.sin(w * t), { delay: 0.9, end: 0 });
    } });
  V('swing', { subject: 'physics', doc: '單擺擺動（θ = θ₀ cos ωt）', args: { swing: '單擺 id', amp: '最大擺角（度）', period: '週期（秒，預設依擺長算 2π√(L/g)）', cycles: '幾個週期（預設 3）' },
    compile(a, C) {
      const n = C.node(a.swing); if (!n || !('angle' in n.base)) return; const A0 = a.amp == null ? 25 : +a.amp, T = a.period != null ? +a.period : 2 * Math.PI * Math.sqrt(n.L / 9.8), cyc = a.cycles == null ? 3 : +a.cycles, w = 2 * Math.PI / T;
      C.tween(n, 'angle', A0, 0.7, { ease: 'out' }); C.fn(n, 'angle', T * cyc, (u, t) => A0 * Math.cos(w * t), { delay: 0.9 });
    } });
  V('slide', { subject: 'physics', doc: '沿斜面滑動（預設等加速往下滑）', args: { slide: 'id', on: '斜面 id', to: '終點（沿斜面距離 s）', dur: '秒', ease: "'in' 加速（預設）｜'linear' 等速" },
    compile(a, C) {
      const n = C.node(a.slide), inc = C.node(a.on || n && n.spec.on); if (!n || !inc) return;
      const s0 = n.logic.s_ != null ? n.logic.s_ : (+n.spec.s || 0), s1 = a.to == null ? 0 : +a.to, dur = a.dur == null ? 1.6 : +a.dur, e = K.easeOf(a.ease || (s1 < s0 ? 'in' : 'out'));
      const pos = u => K.inclinePos(inc.spec, s0 + (s1 - s0) * e(u));
      C.fn(n, 'x', dur, u => pos(u)[0]); C.fn(n, 'y', dur, u => pos(u)[1]); C.set(n, 'rot', pos(0)[2]); n.logic.s_ = s1;
    } });
  V('spin', { subject: 'physics', doc: '原地旋轉。對 skater：給 arms 就邊轉邊收手／張手，轉速依角動量守恆 Iω = 常數 自動變快變慢', args: { spin: 'id', turns: '轉幾圈（負的順時針；skater 不用給）', dur: '秒', arms: 'skater 專用：手要變成多開 0~1', omega: 'skater 專用：這一段開始時的轉速（圈/秒；不給就延續上一段，一開始預設 0.5）' },
    compile(a, C) {
      const n = C.node(a.spin); if (!n) return;
      if (!('arms' in n.base)) { C.tween(n, 'rot', n.logic.rot + 360 * (a.turns == null ? 1 : +a.turns), a.dur == null ? 2 : +a.dur, { ease: a.ease || 'linear' }); return; }
      const dur = a.dur == null ? 3 : +a.dur, a0 = n.logic.arms, a1 = a.arms == null ? a0 : U.clamp(+a.arms, 0, 1), I = x => 1 + 3 * x * x;
      const w0 = a.omega != null ? +a.omega : (n.logic.omega || 0.5), L = I(a0) * w0, e = K.easeOf('inout'), N = 240, tab = [0], ph0 = n.logic.phase || 0;
      const arms = u => a0 + (a1 - a0) * e(u), om = u => L / I(arms(u));
      for (let i = 1; i <= N; i++) tab[i] = tab[i - 1] + (om((i - 0.5) / N)) * dur / N * 360;
      const phase = u => { const x = U.clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)); return ph0 + tab[i] + (tab[i + 1] - tab[i]) * (x - i); };
      C.fn(n, 'arms', dur, arms); C.fn(n, 'omega', dur, om); C.fn(n, 'I', dur, u => I(arms(u))); C.fn(n, 'phase', dur, phase);
    } });
})(Kinema);
