/* Kinema — effects：會「自己動」的東西（波、向量場的流動粒子）。都是決定性的：同一個時間點畫出來一定一樣，可以拖時間軸。
   用 run 動作讓時間往前走：{"run":"w","dur":5} */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;

  A('wave', {
    subject: 'physics', soft: true,
    doc: "波。travel 行進波 y=A sin(kx−ωt)、standing 駐波（顯示節點）。用 run 動作讓它動起來；medium:true 會畫出介質上的點（只上下動，不跟著波跑）",
    props: { at: '[x, y] 左端中心', length: '長度（預設 8）', amp: '振幅（預設 1）', wavelength: '波長（預設 2）', speed: '波速（單位/秒，預設 1；負的往左）', kind: "'travel'（預設）｜'standing'", medium: 'true 畫介質質點', label: '標籤' },
    state: () => ({ time: 0 }),
    init(n) { const s = n.spec; n.L = +s.length || 8; n.A = s.amp == null ? 1 : +s.amp; n.lam = +s.wavelength || 2; n.v = s.speed == null ? 1 : +s.speed; n.pad = [0, 6, 0, 6]; },
    box: n => [0, -n.A * 1.12, n.L, n.A * 1.12],
    y(n, x, t) { const k = 2 * Math.PI / n.lam, w = k * n.v; return n.spec.kind === 'standing' ? n.A * Math.sin(k * x) * Math.cos(w * t) : n.A * Math.sin(k * x - w * t); },
    draw(n, pen) {
      const c = n.st.color || 'blue', t = n.st.time, N = pen.Q.name === 'low' ? 70 : 140, pts = [];
      pen.line(0, 0, n.L, 0, { stroke: 'grey', lw: 1, dash: [4, 5], glow: false }, 0, 0.3);
      if (n.spec.kind === 'standing') { const e1 = [], e2 = []; for (let i = 0; i <= N; i++) { const x = n.L * i / N, y = n.A * Math.sin(2 * Math.PI / n.lam * x); e1.push([x, -y]); e2.push([x, y]); } pen.part(G.poly(e1), { stroke: c, lw: 1, dash: [3, 5], glow: false }, 0.3, 0.7); pen.part(G.poly(e2), { stroke: c, lw: 1, dash: [3, 5], glow: false }, 0.3, 0.7); for (let x = 0; x <= n.L + 1e-6; x += n.lam / 2) pen.part(G.circle(x, 0, pen.px(4)), { fill: 'accent' }, 0.6, 1); }
      for (let i = 0; i <= N; i++) { const x = n.L * i / N; pts.push([x, -n.def.y(n, x, t)]); }
      pen.part(G.poly(pts), { stroke: c, lw: 2.6 }, 0.1, 0.9);
      if (n.spec.medium) { const M = Math.round(n.L / n.lam * 8); for (let i = 0; i <= M; i++) { const x = n.L * i / M, y = -n.def.y(n, x, t); pen.part(G.circle(x, y, pen.px(3.2)), { fill: i === Math.round(M / 2) ? 'accent' : c, fa: i === Math.round(M / 2) ? 1 : 0.7 }, 0.5, 1); } }
    }
  });

  A('flowfield', {
    subject: 'physics', soft: true,
    doc: "平面向量場：格點上的箭頭＋順著場流動的粒子（看得出旋轉、發散、匯聚）。用 run 動作讓粒子流動。微積分的斜率場、物理的電場／流場都可以用",
    props: { fn: "['P(x,y)', 'Q(x,y)']，例如 ['-y','x']（旋轉）、['x','y']（發散）", at: '[x, y] 中心', x: '[-3,3]', y: '[-3,3]', n: '每邊幾個箭頭（預設 9）', particles: '粒子數（預設 60，0 不畫）', label: '標籤' },
    state: () => ({ time: 0 }),
    init(n) {
      const s = n.spec, fs = U.arr(s.fn || ['-y', 'x']).map(f => { try { return K.parseFn(String(f)); } catch (e) { n.scene.warn(e.message); return () => 0; } });
      n.xr = s.x || [-3, 3]; n.yr = s.y || [-3, 3]; n.F = (x, y) => { const p = { x, y }; const a = fs[0](p), b = fs[1] ? fs[1](p) : 0; return [isFinite(a) ? a : 0, isFinite(b) ? b : 0]; };
      const N = U.clamp(+s.n || 9, 3, 15); n.arrows = []; let mx = 1e-9;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = n.xr[0] + (n.xr[1] - n.xr[0]) * (i + 0.5) / N, y = n.yr[0] + (n.yr[1] - n.yr[0]) * (j + 0.5) / N, v = n.F(x, y), m = Math.hypot(v[0], v[1]); mx = Math.max(mx, m); n.arrows.push([x, y, v[0], v[1], m]); }
      n.mx = mx; n.cell = (n.xr[1] - n.xr[0]) / N; n.pc = null; n.NP = s.particles == null ? 60 : U.clamp(+s.particles, 0, 160);
    },
    box: n => [n.xr[0], -n.yr[1], n.xr[1], -n.yr[0]],
    /* 粒子位置只跟時間有關（固定亂數種子、固定步長），往回拖時間就從頭重算 */
    parts3(n, t) {
      const DT = 0.04, steps = Math.round(t / DT); let pc = n.pc;
      if (!pc || pc.k > steps) { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; pc = n.pc = { k: 0, rnd, p: [] }; for (let i = 0; i < n.NP; i++) pc.p.push({ x: n.xr[0] + (n.xr[1] - n.xr[0]) * rnd(), y: n.yr[0] + (n.yr[1] - n.yr[0]) * rnd(), h: [], age: Math.floor(rnd() * 90) }); }
      const sp = n.cell * 1.6 / n.mx;
      for (; pc.k < steps; pc.k++) for (const q of pc.p) {
        const v1 = n.F(q.x, q.y), mxp = q.x + v1[0] * sp * DT / 2, myp = q.y + v1[1] * sp * DT / 2, v2 = n.F(mxp, myp);
        q.h.push(q.x, q.y); if (q.h.length > 16) q.h.splice(0, 2);
        q.x += v2[0] * sp * DT; q.y += v2[1] * sp * DT; q.age++;
        if (q.x < n.xr[0] || q.x > n.xr[1] || q.y < n.yr[0] || q.y > n.yr[1] || q.age > 150 || Math.hypot(v2[0], v2[1]) < n.mx * 0.004) { q.x = n.xr[0] + (n.xr[1] - n.xr[0]) * pc.rnd(); q.y = n.yr[0] + (n.yr[1] - n.yr[0]) * pc.rnd(); q.h = []; q.age = 0; }
      }
      return pc.p;
    },
    draw(n, pen) {
      const c = n.st.color || 'blue', ctx = pen.ctx, a0 = ctx.globalAlpha, L = n.cell * 0.78;
      pen.part(G.rect(n.xr[0], -n.yr[1], n.xr[1] - n.xr[0], n.yr[1] - n.yr[0], 0), { stroke: 'grey', lw: 1, glow: false }, 0, 0.3);
      n.arrows.forEach((a, i) => { if (a[4] < n.mx * 0.01) return; const k = (0.35 + 0.65 * Math.sqrt(a[4] / n.mx)) * L / a[4], x1 = a[0] - a[2] * k / 2, y1 = a[1] - a[3] * k / 2, x2 = a[0] + a[2] * k / 2, y2 = a[1] + a[3] * k / 2, w0 = 0.6 * i / n.arrows.length; ctx.globalAlpha = a0 * (0.35 + 0.5 * a[4] / n.mx); pen.arrow(x1, -y1, x2, -y2, { stroke: c, lw: 1.4, head: 5, glow: false }, w0 + 0.1, w0 + 0.4); });
      ctx.globalAlpha = a0;
      if (n.NP && n.st.p >= 1 && pen.Q.name !== 'static') { const ps = n.def.parts3(n, n.st.time), col = pen.col('accent'), u = pen.u; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; for (const q of ps) { const h = q.h, m = h.length; if (m >= 4 && pen.Q.name !== 'low') { for (let i = 0; i < m - 2; i += 2) { ctx.globalAlpha = a0 * 0.5 * (i + 2) / m; ctx.lineWidth = 1.6 / u; ctx.beginPath(); ctx.moveTo(h[i], -h[i + 1]); ctx.lineTo(i + 2 < m ? h[i + 2] : q.x, -(i + 3 < m ? h[i + 3] : q.y)); ctx.stroke(); } } ctx.globalAlpha = a0 * 0.95; ctx.beginPath(); ctx.arc(q.x, -q.y, 2.3 / u, 0, 6.2832); ctx.fill(); } ctx.globalAlpha = a0; }
    }
  });

  V('run', { subject: 'common', doc: '讓會自己動的演員（wave、flowfield、電流、流體、軌道…說明裡寫「會動」的）的時間往前走', args: { run: 'id 或 id 陣列', dur: '跑幾秒（預設 4）', speed: '時間流速（預設 1；0.5 慢動作）' },
    compile(a, C) { C.nodes(a.run).forEach(n => { if (!('time' in n.base)) { C.warn('run：「' + n.id + '」不是會自己動的演員'); return; } const dur = a.dur == null ? 4 : +a.dur; C.tween(n, 'time', (n.logic.time || 0) + dur * (a.speed == null ? 1 : +a.speed), dur, { ease: 'linear' }); }); } });
})(Kinema);
