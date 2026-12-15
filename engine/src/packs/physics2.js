/* Kinema — 電磁學、光學、熱學、近代物理（相對論、原子、量子）元件包
   場線、光線、循環路徑都是程式依物理公式算出來的，不靠模型手畫，所以一定正確 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num;
  K.defPack('em', { name: '電磁學', keys: ['電磁', '電場', '磁場', '電力線', '磁力線', '庫侖', '高斯', '電位', '等位', '電荷', '磁鐵', '螺線管', '線圈', '電磁感應', '法拉第', '冷次', '安培定律', '必歐沙伐', '勞倫茲', '右手定則', '電磁波', '電容器', '平行板', '外積', '力矩', 'electric field', 'magnetic field', 'coulomb', 'gauss', 'faraday', 'lenz', 'solenoid', 'lorentz', 'flux', 'induction', 'electromagnetic', 'cross product'],
    tip: '電場用 efield（給電荷位置與電量，場線程式自己算），磁場用 bfield，電磁感應用 induction，電磁波用 emwave，平行板電容用 platecap，右手定則／外積／勞倫茲力用 cross3。' });
  K.defPack('optics', { name: '光學', keys: ['光學', '透鏡', '凸透鏡', '凹透鏡', '面鏡', '凹面鏡', '凸面鏡', '焦距', '焦點', '成像', '實像', '虛像', '折射', '反射', '司乃耳', '全反射', '臨界角', '雙狹縫', '干涉', '繞射', '色散', '稜鏡', 'lens', 'mirror', 'refraction', 'snell', 'interference', 'diffraction', 'focal', 'optics', '光路'],
    tip: '透鏡與面鏡成像一律用 lens（給 f 與物距 u，像的位置、大小、虛實由程式算），折射用 refraction，雙狹縫用 doubleslit。' });
  K.defPack('thermo', { name: '熱學', keys: ['熱學', '熱力學', '理想氣體', '等溫', '絕熱', '等壓', '等容', '卡諾循環', '卡諾熱機', '卡諾', '奧圖', '狄塞爾', '熱機', '效率', '熵', 'pv圖', 'p-v', '氣體分子', '動力論', '內能', '比熱', 'thermodynamics', 'carnot', 'otto', 'diesel', 'isothermal', 'adiabatic', 'ideal gas', 'entropy', 'heat engine'],
    tip: 'P-V 圖與熱機循環用 pvcycle（process 指定），氣體分子運動用 gasbox（T 可用 set 改）。' });
  K.defPack('modern', { name: '近代物理（相對論、原子、量子）', keys: ['相對論', '狹義相對論', '廣義相對論', '時間膨脹', '長度收縮', '光錐', '時空圖', '閔可夫斯基', '勞侖茲因子', '同時性', '波耳', '能階', '光譜', '巴耳末', '氫原子', '半衰期', '放射性', '衰變', '量子', '波函數', '無限位能井', '薛丁格', '光電效應', 'relativity', 'time dilation', 'spacetime', 'minkowski', 'lorentz factor', 'bohr', 'spectrum', 'half-life', 'decay', 'quantum', 'wavefunction', 'photon'],
    tip: '相對論用 spacetime（時空圖）、lightclock（光鐘時間膨脹）；原子能階與光譜用 bohr；衰變用 halflife；量子井用 boxwave。數值都由程式算。' });

  /* ---------- 共用：數值積分畫場線 ---------- */
  function streamline(F, p0, o) {
    const h = o.h || 0.04, pts = [p0.slice()], b = o.box; let p = p0.slice();
    for (let i = 0; i < (o.max || 700); i++) {
      const f1 = F(p), m1 = Math.hypot(f1[0], f1[1]) || 1e-9, d1 = [f1[0] / m1 * o.dir, f1[1] / m1 * o.dir], mid = [p[0] + d1[0] * h / 2, p[1] + d1[1] * h / 2], f2 = F(mid), m2 = Math.hypot(f2[0], f2[1]) || 1e-9;
      p = [p[0] + f2[0] / m2 * o.dir * h, p[1] + f2[1] / m2 * o.dir * h];
      if (b && (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3])) { pts.push(p); break; }
      if (o.stop && o.stop(p)) { pts.push(p); break; }
      if (i % 3 === 2) pts.push(p);
    }
    return pts;
  }
  K.pk.streamline = streamline;
  /* 一條線（世界座標→px）畫成曲線，中間加箭頭 */
  function fieldLine(D, pts, T, c, lw) { if (pts.length < 3) return; const P = pts.map(T); D.poly(P, false, { c, lw: lw || 1.6 }); let L = 0; const acc = [0]; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); acc.push(L); } if (L < 40) return; const j = acc.findIndex(v => v >= L * 0.5); if (j > 0) D.arrow(P[j - 1][0], P[j - 1][1], P[j][0], P[j][1], { c, lw: lw || 1.6, head: 8 }); }

  /* ---------- efield ---------- */
  D_('efield', {
    subject: 'em', doc: '電場線：給點電荷的位置與電量，程式算出場線（從正電荷出發、到負電荷結束），線的疏密代表場強',
    props: { charges: "[{q:1, at:[-2,0], label:'q₁'}, {q:-1, at:[2,0]}]（at 用格子單位，約 -4～4）", lines: '每單位電量幾條線（預設 8）' },
    keys: "電荷的 label 或 'q0','q1'…",
    build(n, D, s) {
      const S = D.S, U = S * 2.1, Q = arr(s.charges).slice(0, 6).map((c, i) => ({ q: num(c.q, i ? -1 : 1), x: num((c.at || [])[0], i * 2 - 1), y: num((c.at || [])[1], 0), label: c.label, i }));
      if (!Q.length) Q.push({ q: 1, x: 0, y: 0, i: 0 });
      const xs = Q.map(c => c.x), ys = Q.map(c => c.y), box = [Math.min(...xs) - 2.6, Math.min(...ys) - 2.2, Math.max(...xs) + 2.6, Math.max(...ys) + 2.2];
      const T = p => [p[0] * U, -p[1] * U], F = p => { let ex = 0, ey = 0; Q.forEach(c => { const dx = p[0] - c.x, dy = p[1] - c.y, r2 = dx * dx + dy * dy + 1e-6, r3 = r2 * Math.sqrt(r2); ex += c.q * dx / r3; ey += c.q * dy / r3; }); return [ex, ey]; };
      const near = (p, sign) => Q.some(c => Math.sign(c.q) === sign && Math.hypot(p[0] - c.x, p[1] - c.y) < 0.28);
      const pos = Q.filter(c => c.q > 0), negs = Q.filter(c => c.q < 0), per = num(s.lines, 8), segs = [];
      const from = (pos.length ? pos : negs), dir = pos.length ? 1 : -1;
      D.stage();
      from.forEach(c => { const m = Math.max(4, Math.min(16, Math.round(per * Math.abs(c.q)))); for (let k = 0; k < m; k++) { const a = (k + 0.5) / m * 2 * Math.PI, p0 = [c.x + 0.3 * Math.cos(a), c.y + 0.3 * Math.sin(a)]; const pts = streamline(F, p0, { dir, box, stop: p => near(p, -dir) }); D.key('lines'); fieldLine(D, dir > 0 ? pts : pts.slice().reverse(), T, 'teal', 1.5); D.key(null); for (let i = 1; i < pts.length; i++) segs.push({ seg: T(pts[i - 1]).concat(T(pts[i])) }); } });
      D.stage();
      const taken = segs.slice();
      Q.forEach(c => { const [x, y] = T([c.x, c.y]), col = c.q > 0 ? 'red' : 'blue', r = S * (0.55 + 0.12 * Math.min(3, Math.abs(c.q))); D.key(c.label || 'q' + c.i); D.circle(x, y, r, { c: col, f: col, fa: 0.85 }); D.text(c.q > 0 ? '+' : '−', x, y, { weight: 700, c: 'white', solo: true }); taken.push([x - r, y - r, x + r, y + r]);
        D.key(null); });
      Q.forEach(c => { const [x, y] = T([c.x, c.y]), col = c.q > 0 ? 'red' : 'blue', r = S * (0.55 + 0.12 * Math.min(3, Math.abs(c.q))), lab = c.label || ((c.q > 0 ? '+' : '−') + (Math.abs(c.q) === 1 ? '' : Math.abs(c.q)) + 'q'); D.key(c.label || 'q' + c.i); D.label(lab, x, y, { r: r + S * 0.15, size: 0.85, c: col, weight: 700 }); D.key(null); });
    }
  });

  /* ---------- bfield ---------- */
  D_('bfield', {
    subject: 'em', doc: "磁場線：bar 條形磁鐵、wire 長直導線（電流進出紙面）、solenoid 螺線管、horseshoe 馬蹄形磁鐵。線的方向由程式依物理決定",
    props: { kind: "'bar'｜'wire'｜'solenoid'｜'horseshoe'", current: "wire：'out' 出紙面（⊙）｜'in' 入紙面（⊗）；solenoid：'right'｜'left'（N 極那一邊）" },
    keys: "'magnet'、'lines'",
    build(n, D, s) {
      const S = D.S, U = S * 2.1, kind = String(s.kind || 'bar'), T = p => [p[0] * U, -p[1] * U];
      if (kind === 'wire') {
        const out = String(s.current || 'out') !== 'in';
        D.key('lines'); [0.9, 1.6, 2.4, 3.2].forEach((r, i) => { D.circle(0, 0, r * U, { c: 'teal', lw: 1.6 }); [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2 + i * 0.4, x = r * U * Math.cos(a), y = r * U * Math.sin(a), d = out ? 1 : -1, tx = -Math.sin(a) * d, ty = Math.cos(a) * d; D.arrow(x - tx * 6, y - ty * 6, x + tx * 6, y + ty * 6, { c: 'teal', lw: 1.6, head: 8 }); }); }); D.key(null);
        D.key('wire'); D.circle(0, 0, S * 0.7, { c: 'gold', f: 'gold', fa: 0.25, lw: 2.4 }); if (out) D.dot(0, 0, S * 0.18, 'gold'); else { D.line(-S * 0.4, -S * 0.4, S * 0.4, S * 0.4, { c: 'gold', lw: 2.4 }); D.line(-S * 0.4, S * 0.4, S * 0.4, -S * 0.4, { c: 'gold', lw: 2.4 }); }
        D.text(out ? '電流流出紙面' : '電流流入紙面', 0, 3.6 * U, { size: 0.85, c: 'gold', ay: 0 }); D.key(null); return;
      }
      if (kind === 'solenoid') {
        const L = 3.2, R = 0.9, right = String(s.current || 'right') !== 'left';
        D.key('lines'); for (let k = -2; k <= 2; k++) { const y = k * 0.32; D.arrow(T([-L / 2 - 0.3, y])[0], T([0, y])[1], T([L / 2 + 0.3, y])[0], T([0, y])[1], { c: 'teal', lw: 1.5, head: 8 }); }
        [1.4, 2.0, 2.7].forEach(h => { const pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40; pts.push(T([(L / 2 + 0.3) * Math.cos(a) * (1 + h * 0.25), 0.6 + h * Math.sin(a)])); } D.curve(pts, { c: 'teal', lw: 1.5 }); const q = pts.map(p => [p[0], -p[1]]); D.curve(q, { c: 'teal', lw: 1.5 }); const m = pts[20], m2 = q[20]; D.arrow(m[0] + 6, m[1], m[0] - 6, m[1], { c: 'teal', lw: 1.5, head: 8 }); D.arrow(m2[0] + 6, m2[1], m2[0] - 6, m2[1], { c: 'teal', lw: 1.5, head: 8 }); }); D.key(null);
        D.key('magnet'); for (let i = 0; i < 9; i++) { const x = -L / 2 + i * L / 8; D.ellipse(x * U, 0, S * 0.35, R * U, { c: 'gold', lw: 2 }); } D.text(right ? 'N' : 'S', T([L / 2 + 0.55, 0])[0], 0, { weight: 700, c: 'red', ax: 0, solo: true }); D.text(right ? 'S' : 'N', T([-L / 2 - 0.55, 0])[0], 0, { weight: 700, c: 'blue', ax: 1, solo: true }); D.key(null);
        if (!right) n.D.L.forEach(p => { if (p.kind === 'arrow' && p.k === 'lines') { const a = p.a; p.a = [a[2], a[3], a[0], a[1]]; } });
        return;
      }
      /* 條形／馬蹄：用磁單極近似，N 出發到 S */
      const horse = kind === 'horseshoe', N0 = horse ? [-0.9, 0.9] : [1.15, 0], S0 = horse ? [0.9, 0.9] : [-1.15, 0];
      const F = p => { let bx = 0, by = 0; [[N0, 1], [S0, -1]].forEach(([c, q]) => { const dx = p[0] - c[0], dy = p[1] - c[1], r2 = dx * dx + dy * dy + 1e-6, r3 = r2 * Math.sqrt(r2); bx += q * dx / r3; by += q * dy / r3; }); return [bx, by]; };
      const inMag = p => horse ? false : Math.abs(p[0]) < 1.45 && Math.abs(p[1]) < 0.42, box = [-6, -4.2, 6, 4.2];
      D.key('lines'); const starts = []; if (horse) for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * 2 * Math.PI; starts.push([N0[0] + 0.25 * Math.cos(a), N0[1] + 0.25 * Math.sin(a)]); } else { [-0.3, -0.12, 0.12, 0.3].forEach(y => starts.push([1.5, y])); [0.75, 1.05, 1.35].forEach(x => { starts.push([x, 0.47]); starts.push([x, -0.47]); }); }
      for (const p0 of starts) { const pts = streamline(F, p0, { dir: 1, box, max: 1400, stop: p => Math.hypot(p[0] - S0[0], p[1] - S0[1]) < 0.25 || inMag(p) }); fieldLine(D, pts, T, 'teal', 1.5); } D.key(null);
      D.stage(); D.key('magnet');
      if (horse) { const P = [[-1.2, 1.1], [-1.2, -0.6], [-0.2, -1.4], [0.2, -1.4], [1.2, -0.6], [1.2, 1.1], [0.6, 1.1], [0.6, -0.4], [0, -0.8], [-0.6, -0.4], [-0.6, 1.1]].map(T); D.poly(P, true, { c: 'grey', f: 'grey', fa: 0.25, lw: 2 }); D.rect(T([-1.2, 1.1])[0], T([0, 1.1])[1], 0.6 * U, 0.45 * U, 2, { c: 'red', f: 'red', fa: 0.8 }); D.rect(T([0.6, 1.1])[0], T([0, 1.1])[1], 0.6 * U, 0.45 * U, 2, { c: 'blue', f: 'blue', fa: 0.8 }); D.text('N', T([-0.9, 1.33])[0], T([0, 1.33])[1], { weight: 700, c: 'white', solo: true }); D.text('S', T([0.9, 1.33])[0], T([0, 1.33])[1], { weight: 700, c: 'white', solo: true }); }
      else { D.rect(-1.45 * U, -0.42 * U, 1.45 * U, 0.84 * U, 3, { c: 'blue', f: 'blue', fa: 0.85 }); D.rect(0, -0.42 * U, 1.45 * U, 0.84 * U, 3, { c: 'red', f: 'red', fa: 0.85 }); D.text('S', -0.72 * U, 0, { weight: 700, c: 'white', solo: true }); D.text('N', 0.72 * U, 0, { weight: 700, c: 'white', solo: true }); }
      D.key(null);
    }
  });

  /* ---------- induction ---------- */
  D_('induction', {
    subject: 'em', doc: '電磁感應：磁鐵在線圈中進出，檢流計指針跟著磁通量變化率擺動（法拉第、冷次定律）。會動：{run:id}',
    props: { turns: '線圈匝數（畫的圈數，預設 6）' },
    keys: "'coil'、'meter'、'magnet'",
    build(n, D, s) {
      const S = D.S, nt = Math.max(3, Math.min(10, num(s.turns, 6))), cx = 0, cw = S * 6, ch = S * 4;
      D.key('coil'); for (let i = 0; i < nt; i++) { const x = cx - cw / 2 + i * cw / (nt - 1); D.ellipse(x, 0, S * 0.5, ch / 2, { c: 'gold', lw: 2.2 }); } D.key(null);
      const mx = S * 2, my = ch / 2 + S * 3.4, R = S * 1.8;
      D.line(cx - cw / 2, ch / 2, cx - cw / 2, my, { c: 'ink' }); D.line(cx - cw / 2, my, mx - R, my, { c: 'ink' }); D.line(cx + cw / 2, ch / 2, cx + cw / 2, my, { c: 'ink' }); D.line(cx + cw / 2, my, mx + R, my, { c: 'ink' });
      D.key('meter'); D.circle(mx, my, R, { c: 'ink', lw: 2.2 }); D.arc(mx, my + R * 0.35, R * 0.8, -Math.PI * 0.8, -Math.PI * 0.2, { c: 'grey', lw: 1.4 }); D.text('G', mx, my + R * 0.55, { size: 0.9, weight: 700, solo: true }); D.key(null);
      D.text('檢流計', mx, my + R + S * 0.4, { size: 0.8, c: 'grey', ay: 0 });
      n.ind = { cw, ch, mx, my, R, x0: -cw / 2 - S * 7 };
      D.line(n.ind.x0 - S * 3, -ch / 2 - S * 1.2, n.ind.x0 - S * 3, -ch / 2 - S * 1.2, { c: null });   /* 預留磁鐵移動範圍 */
      D.line(cw / 2 + S, ch / 2, cw / 2 + S, ch / 2, { c: null });
    },
    live(n, pen, t) {
      const ctx = pen.ctx, S = n.R.S, I = n.ind, w = 1.3, xc = I.x0 + S * 1.5 + (Math.sin(t * w - Math.PI / 2) + 1) / 2 * S * 6.5, v = Math.cos(t * w - Math.PI / 2) * 0, vel = Math.cos(t * w - Math.PI / 2);
      void v; const mw = S * 3.6, mh = S * 1.3;
      ctx.fillStyle = pen.col('blue'); ctx.fillRect(xc - mw / 2, -mh / 2, mw / 2, mh); ctx.fillStyle = pen.col('red'); ctx.fillRect(xc, -mh / 2, mw / 2, mh);
      ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.round(S * 0.9) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('S', xc - mw / 4, 0); ctx.fillText('N', xc + mw / 4, 0);
      const ang = -Math.PI / 2 + (t ? vel * 0.6 : 0); ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(I.mx, I.my + I.R * 0.35); ctx.lineTo(I.mx + Math.cos(ang) * I.R * 0.75, I.my + I.R * 0.35 + Math.sin(ang) * I.R * 0.75); ctx.stroke();
    }
  });

  /* ---------- emwave ---------- */
  D_('emwave', {
    subject: 'em', doc: '電磁波：電場 E（上下）與磁場 B（前後，斜畫表示垂直紙面）同相位一起往前傳。會動：{run:id}',
    props: { cycles: '畫幾個波長（預設 2）' },
    keys: "'E'、'B'",
    build(n, D, s) { const S = D.S, L = S * 18, A = S * 3; n.ew = { L, A, cyc: num(s.cycles, 2) }; D.arrow(0, 0, L + S, 0, { c: 'grey', lw: 1.6 }); D.text('傳播方向', L + S * 1.3, 0, { size: 0.8, c: 'grey', ax: 0 }); D.line(0, -A * 1.1, 0, A * 1.1, { c: null }); D.line(0, A * 1.15, A, A * 1.15, { c: null });
      D.key('E'); D.text('$\\vec E$', -S * 0.6, -A, { c: 'blue', ax: 1 }); D.key(null); D.key('B'); D.text('$\\vec B$', -S * 0.6 - A * 0.5, A * 0.45, { c: 'red', ax: 1 }); D.key(null); },
    live(n, pen, t) { const ctx = pen.ctx, W = n.ew, k = W.cyc * 2 * Math.PI / W.L; const wv = (col, f) => { ctx.strokeStyle = pen.col(col); ctx.lineWidth = 2.4; ctx.beginPath(); for (let i = 0; i <= 160; i++) { const x = W.L * i / 160, a = Math.sin(k * x - t * 3) * W.A, p = f(x, a); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); ctx.globalAlpha *= 0.35; ctx.lineWidth = 1; for (let i = 0; i <= 24; i++) { const x = W.L * i / 24, a = Math.sin(k * x - t * 3) * W.A, p = f(x, a); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(p[0], p[1]); ctx.stroke(); } ctx.globalAlpha /= 0.35; };
      wv('blue', (x, a) => [x, -a]); wv('red', (x, a) => [x - a * 0.5, a * 0.45]); }
  });

  /* ---------- platecap ---------- */
  D_('platecap', {
    subject: 'em', doc: '平行板電容器：兩板電荷、板間均勻電場、可插介電質；公式 C=εA/d',
    props: { dielectric: 'true＝板間插介電質', v: "電壓文字，例 '12 V'", formula: 'false＝不顯示公式' },
    keys: "'plus'、'minus'、'field'、'dielectric'",
    build(n, D, s) { const S = D.S, W = S * 12, d = S * 6;
      D.key('plus'); D.rect(0, 0, W, S * 0.5, 2, { c: 'red', f: 'red', fa: 0.8 }); for (let i = 0; i < 8; i++) D.text('+', S * 0.8 + i * (W - S * 1.6) / 7, -S * 0.6, { c: 'red', weight: 700, solo: true }); D.key(null);
      D.key('minus'); D.rect(0, d, W, S * 0.5, 2, { c: 'blue', f: 'blue', fa: 0.8 }); for (let i = 0; i < 8; i++) D.text('−', S * 0.8 + i * (W - S * 1.6) / 7, d + S * 1.1, { c: 'blue', weight: 700, solo: true }); D.key(null);
      if (s.dielectric) { D.key('dielectric'); D.rect(S * 0.6, S * 1.0, W - S * 1.2, d - S * 1.5, S * 0.3, { c: 'purple', f: 'purple', fa: 0.12, dash: [5, 4] }); D.key(null); }
      D.stage(); D.key('field'); for (let i = 0; i < 6; i++) { const x = S * 1.3 + i * (W - S * 2.6) / 5; D.arrow(x, S * 0.8, x, d - S * 0.3, { c: 'teal', lw: 1.8 }); } D.text('$\\vec E$', W + S * 0.6, d / 2, { c: 'teal', ax: 0 }); D.key(null);
      D.line(-S * 1.2, S * 0.25, -S * 1.2, d + S * 0.25, { c: 'grey', lw: 1.2 }); D.text('$d$', -S * 1.6, d / 2, { ax: 1, c: 'grey' }); if (s.v) D.text(String(s.v), W / 2, -S * 1.9, { c: 'gold', size: 0.9 });
      if (s.formula !== false) { D.stage(); D.text('$C=\\frac{\\varepsilon A}{d}$　$E=\\frac{V}{d}$', W / 2, d + S * 2.3, { c: 'teal', ay: 0 }); } }
  });

  /* ---------- cross3：外積／右手定則 ---------- */
  D_('cross3', {
    subject: 'em', also: ['linalg', 'physics'], doc: '外積（右手定則）：給 a、b 兩個 3D 向量，程式算出 a×b 並用斜視 3D 畫出三軸、三個向量與平行四邊形面積。勞倫茲力 F=qv×B、力矩 τ=r×F 都用它',
    props: { a: '[x,y,z]', b: '[x,y,z]', labels: "三個向量的名稱，例 ['\\\\vec v','\\\\vec B','\\\\vec F']", area: 'false＝不畫平行四邊形' },
    keys: "'a'、'b'、'c'",
    build(n, D, s) {
      const S = D.S, a = arr(s.a).map(Number), b = arr(s.b).map(Number); while (a.length < 3) a.push(0); while (b.length < 3) b.push(0); if (!s.a) { a[0] = 2; } if (!s.b) { b[1] = 2; }
      const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], M = Math.max(1e-6, ...a.concat(b, c).map(Math.abs)), U = S * 4.2 / M;
      const P = v => [(v[1] - v[0] * 0.55) * U, -(v[2] - v[0] * 0.4) * U]; /* 斜投影（右手系）：x 軸朝外（畫在左下）、y 軸向右、z 軸向上 */
      const L = M * 1.25, ax = [[[L, 0, 0], 'x'], [[0, L, 0], 'y'], [[0, 0, L], 'z']];
      ax.forEach(([v, t]) => { const p = P(v), q = P(v.map(x => -x * 0.35)); D.line(q[0], q[1], p[0], p[1], { c: 'grey', lw: 1.2, dash: [4, 4] }); D.text(t, p[0] + (p[0] >= 0 ? S * 0.5 : -S * 0.5), p[1] - S * 0.2, { c: 'grey', size: 0.85 }); });
      const lab = arr(s.labels), O = P([0, 0, 0]);
      if (s.area !== false) { const q = [a, a.map((x, i) => x + b[i]), b].map(P); D.key('area'); D.poly([O, q[0], q[1], q[2]], true, { c: null, f: 'gold', fa: 0.18 }); D.key(null); }
      D.stage(); const taken = [];
      [[a, 'blue', lab[0] || '$\\vec a$', 'a'], [b, 'red', lab[1] || '$\\vec b$', 'b'], [c, 'green', lab[2] || '$\\vec a\\times\\vec b$', 'c']].forEach(([v, col, t, k], i) => { if (Math.hypot(...v) < 1e-9) return; const p = P(v); D.key(k); D.arrow(O[0], O[1], p[0], p[1], { c: col, lw: 3, head: 12 }); D.key(null); D.stage(); });
      [[a, 'blue', lab[0] || '$\\vec a$', 'a'], [b, 'red', lab[1] || '$\\vec b$', 'b'], [c, 'green', lab[2] || '$\\vec a\\times\\vec b$', 'c']].forEach(([v, col, t, k]) => { if (Math.hypot(...v) < 1e-9) return; const p = P(v), L2 = Math.hypot(p[0], p[1]) || 1, lt = /\$/.test(t) ? t : '$' + t + '$'; D.key(k); D.label(lt, p[0], p[1], { c: col, dirs: [[p[0] / L2, p[1] / L2], [-p[1] / L2, p[0] / L2], [p[1] / L2, -p[0] / L2], [0, -1], [0, 1]] }); D.key(null); });
      D.text('$\\vec a\\times\\vec b$ = (' + c.map(x => pk.fmt(x, 2)).join(', ') + ')', 0, S * 5.2, { size: 0.85, c: 'green', ay: 0 });
    }
  });

  /* ---------- lens：透鏡與面鏡成像 ---------- */
  D_('lens', {
    subject: 'optics', doc: '透鏡／面鏡成像光路圖：給焦距 f 與物距 u，程式算出像距、放大率、虛實與正倒，畫出兩條主光線（虛像畫虛線延長）',
    props: { kind: "'convex' 凸透鏡｜'concave' 凹透鏡｜'concave-mirror' 凹面鏡｜'convex-mirror' 凸面鏡", f: '焦距（正數，例 2）', u: '物距（例 3）', h: '物高（預設 1）', info: 'false＝不顯示像的性質文字' },
    keys: "'object'、'image'、'ray1'、'ray2'",
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'convex'), mirror = /mirror/.test(kind), conv = kind === 'convex' || kind === 'concave-mirror';
      const f = Math.abs(num(s.f, 2)) * (conv ? 1 : -1), u = Math.max(0.2, num(s.u, 3)), h = num(s.h, 1);
      const inf = Math.abs(u - f) < 1e-3, v = inf ? Infinity : 1 / (1 / f - 1 / u), m = inf ? Infinity : -v / u, hi = m * h;
      const xi = mirror ? -v : v, real = v > 0;
      const span = Math.max(u, Math.abs(f) * 2.2, isFinite(v) ? Math.min(Math.abs(v), u * 4 + 6) : 0) + 1, U = S * 15 / (Math.max(u, Math.abs(f) * 2) + (isFinite(v) && (!mirror || !real) ? Math.min(Math.abs(xi), u * 3) : 0) + 2);
      const X = x => x * U, Y = y => -y * U, Hm = Math.max(Math.abs(h), isFinite(hi) ? Math.min(Math.abs(hi), Math.abs(h) * 4) : 0) * 1.3 + 0.4;
      const xmin = mirror ? -Math.max(u, Math.abs(f) * 2, real && isFinite(v) ? Math.min(v, u * 4) : 0) - 1 : -Math.max(u, Math.abs(f) * 2) - 1, xmax = mirror ? (real || !isFinite(v) ? 1 : Math.min(-xi + 0, 0) + Math.min(Math.abs(xi), u * 4) + 1) : Math.max(Math.abs(f) * 2, isFinite(v) ? Math.min(Math.abs(v), u * 4) : 0) + 1;
      void span;
      D.line(X(xmin), 0, X(Math.max(xmax, 1)), 0, { c: 'grey', lw: 1.2 });
      /* 鏡片／鏡面 */
      D.key('lens');
      if (!mirror) { const H = Hm * U; if (conv) D.ellipse(0, 0, S * 0.35, H, { c: 'blue', f: 'blue', fa: 0.15 }); else { D.poly([[-S * 0.5, -H], [S * 0.5, -H], [S * 0.15, 0], [S * 0.5, H], [-S * 0.5, H], [-S * 0.15, 0]], true, { c: 'blue', f: 'blue', fa: 0.15 }); } }
      else { const H = Hm * U, pts = []; for (let i = -10; i <= 10; i++) { const y = H * i / 10, x = (conv ? 1 : -1) * y * y / (H * 8); pts.push([x, y]); } D.curve(pts, { c: 'blue', lw: 3 }); for (let i = -9; i <= 9; i += 2) { const y = H * i / 10, x = (conv ? 1 : -1) * y * y / (H * 8); D.line(x, y, x + S * 0.4, y + S * 0.3, { c: 'blue', lw: 1 }); } }
      D.key(null);
      /* 焦點 F、2F */
      const fx = [[-Math.abs(f), 'F'], [-2 * Math.abs(f), '2F']].concat(mirror ? [] : [[Math.abs(f), "F'"], [2 * Math.abs(f), "2F'"]]);
      if (mirror && !conv) fx.splice(0, 2, [Math.abs(f), 'F']);
      fx.forEach(([x]) => { D.dot(X(x), 0, S * 0.14, 'grey'); });
      /* 物體 */
      D.stage(); D.key('object'); D.arrow(X(-u), 0, X(-u), Y(h), { c: 'green', lw: 3, head: 12 }); D.key(null);
      /* 光線：打到鏡面後，實像就射向像點，虛像就從像點「好像」射出來 */
      const O = [X(-u), Y(h)], I = isFinite(v) ? [X(xi), Y(hi)] : null, far = X(mirror ? xmin : xmax);
      const ray = (P, key, col) => { D.key(key); D.line(O[0], O[1], P[0], P[1], { c: col, lw: 1.8 });
        let dx, dy; if (!I) { /* 平行出射 */ const dir = mirror ? -1 : 1; if (key === 'ray1') { const Fp = mirror ? [X(-f), 0] : [X(f), 0]; dx = (Fp[0] - P[0]) * (mirror ? 1 : 1); dy = Fp[1] - P[1]; } else { dx = dir; dy = (P[1] - O[1]) / (P[0] - O[0] || 1) * (mirror ? -1 : 1) * dir; } }
        else if (real) { dx = I[0] - P[0]; dy = I[1] - P[1]; } else { dx = P[0] - I[0]; dy = P[1] - I[1]; D.line(I[0], I[1], P[0], P[1], { c: col, lw: 1.4, dash: [5, 5] }); }
        const t = (far - P[0]) / (dx || 1e-9); const end = t > 0 ? [P[0] + dx * t, P[1] + dy * t] : [P[0] + dx * 3, P[1] + dy * 3]; const lim = Hm * U * 1.6; let k = 1; if (Math.abs(end[1]) > lim) k = (lim * Math.sign(end[1]) - P[1]) / ((end[1] - P[1]) || 1e-9); const E = [P[0] + (end[0] - P[0]) * k, P[1] + (end[1] - P[1]) * k]; D.line(P[0], P[1], E[0], E[1], { c: col, lw: 1.8 }); const mx = (P[0] + E[0]) / 2, my = (P[1] + E[1]) / 2, L = Math.hypot(E[0] - P[0], E[1] - P[1]) || 1; D.arrow(mx - (E[0] - P[0]) / L * 5, my - (E[1] - P[1]) / L * 5, mx + (E[0] - P[0]) / L * 5, my + (E[1] - P[1]) / L * 5, { c: col, lw: 1.8, head: 9 }); D.key(null); };
      D.stage(); ray([0, Y(h)], 'ray1', 'gold'); ray([0, 0], 'ray2', 'teal');
      if (I) { D.stage(); D.key('image'); D.arrow(I[0], 0, I[0], I[1], { c: 'purple', lw: 3, head: 12, dash: real ? null : [6, 4] }); D.key(null); }
      D.stage(); fx.forEach(([x, t]) => D.label(t, X(x), 0, { size: 0.78, c: 'grey', dirs: [[0, 1], [0, -1], [1, 1], [-1, 1]] })); D.key('object'); D.label('物', X(-u), Y(h / 2), { size: 0.85, c: 'green', dirs: [[-1, 0], [1, 0], [-1, -1], [-1, 1]] }); D.key(null); if (I) { D.key('image'); D.label('像', I[0], I[1] / 2, { size: 0.85, c: 'purple', dirs: [[1, 0], [-1, 0], [1, 1], [-1, -1]] }); D.key(null); }
      if (s.info !== false) { D.stage(); const lab = !isFinite(v) ? '物在焦點上：不成像（光線平行）' : (real ? '實像' : '虛像') + '・' + (hi * h < 0 ? '倒立' : '正立') + '・' + (Math.abs(m) > 1.001 ? '放大' : Math.abs(m) < 0.999 ? '縮小' : '等大') + '　像距 ' + pk.fmt(Math.abs(v), 2) + '，放大率 ' + pk.fmt(Math.abs(m), 2);
        D.text(lab, X((xmin + Math.max(xmax, 1)) / 2), Hm * U * 1.6 + S * 0.9, { size: 0.9, c: 'purple', ay: 0 }); }
    }
  });

  /* ---------- refraction ---------- */
  D_('refraction', {
    subject: 'optics', doc: '折射（司乃耳定律）：給兩介質折射率與入射角，程式算出折射角；超過臨界角自動變成全反射',
    props: { n1: '上方介質折射率（預設 1.0 空氣）', n2: '下方介質折射率（預設 1.5 玻璃）', angle: '入射角（度，預設 40）', names: "介質名稱 ['空氣','玻璃']" },
    keys: "'incident'、'refracted'、'reflected'",
    build(n, D, s) {
      const S = D.S, n1 = num(s.n1, 1), n2 = num(s.n2, 1.5), th = num(s.angle, 40) * Math.PI / 180, R = S * 7, nm = arr(s.names);
      const sin2 = n1 * Math.sin(th) / n2, tir = sin2 > 1, th2 = tir ? 0 : Math.asin(sin2);
      D.rect(-R * 1.1, -R, R * 2.2, R, 0, { c: null, f: 'blue', fa: 0.04 }); D.rect(-R * 1.1, 0, R * 2.2, R, 0, { c: null, f: 'blue', fa: 0.2 });
      D.line(-R * 1.1, 0, R * 1.1, 0, { c: 'grey', lw: 1.6 }); D.line(0, -R, 0, R, { c: 'grey', lw: 1.2, dash: [5, 5] });
      D.text((nm[0] || '介質 1') + '　$n_1$=' + n1, -R * 1.05, -R + S * 0.3, { ax: 0, ay: 0, size: 0.85 }); D.text((nm[1] || '介質 2') + '　$n_2$=' + n2, -R * 1.05, R - S * 0.3, { ax: 0, ay: 1, size: 0.85 });
      const A = [-R * Math.sin(th), -R * Math.cos(th)];
      D.key('incident'); D.line(A[0], A[1], 0, 0, { c: 'gold', lw: 2.6 }); D.arrow(A[0] * 0.56, A[1] * 0.56, A[0] * 0.44, A[1] * 0.44, { c: 'gold', lw: 2.6, head: 10 }); D.arc(0, 0, S * 2, -Math.PI / 2 - th, -Math.PI / 2, { c: 'gold', lw: 1.4 }); D.key(null); n.th1 = th;
      D.stage();
      const rf = [R * Math.sin(th), -R * Math.cos(th)];
      D.key('reflected'); D.line(0, 0, rf[0], rf[1], { c: 'gold', lw: tir ? 2.6 : 1.2, op: tir ? 1 : 0.5 }); D.key(null);
      if (!tir) { const B = [R * Math.sin(th2), R * Math.cos(th2)]; D.key('refracted'); D.line(0, 0, B[0], B[1], { c: 'teal', lw: 2.6 }); D.arrow(B[0] * 0.45, B[1] * 0.45, B[0] * 0.55, B[1] * 0.55, { c: 'teal', lw: 2.6, head: 10 }); D.arc(0, 0, S * 2, Math.PI / 2 - th2, Math.PI / 2, { c: 'teal', lw: 1.4 }); D.key(null); D.key('refracted'); const m2 = Math.PI / 2 - th2 / 2; D.label('$\\theta_2$=' + pk.fmt(th2 * 180 / Math.PI, 1) + '°', S * 2.4 * Math.cos(m2), S * 2.4 * Math.sin(m2), { size: 0.82, c: 'teal' }); D.key(null); }
      { const m1 = -Math.PI / 2 - th / 2; D.key('incident'); D.label('$\\theta_1$=' + pk.fmt(th * 180 / Math.PI, 1) + '°', S * 2.4 * Math.cos(m1), S * 2.4 * Math.sin(m1), { size: 0.82, c: 'gold' }); D.key(null); }
      D.stage(); const crit = n1 > n2 ? Math.asin(n2 / n1) * 180 / Math.PI : null;
      D.text(tir ? '全反射（入射角大於臨界角 ' + pk.fmt(crit, 1) + '°）' : '$n_1\\sin\\theta_1=n_2\\sin\\theta_2$' + (crit ? '　臨界角 ' + pk.fmt(crit, 1) + '°' : ''), 0, R + S * 0.9, { c: tir ? 'red' : 'teal', ay: 0, size: 0.9 });
    }
  });

  /* ---------- doubleslit ---------- */
  D_('doubleslit', {
    subject: 'optics', doc: '雙狹縫干涉：左邊光源、中間雙狹縫、右邊屏幕上的亮暗條紋與強度圖；會動：{run:id} 波前擴散',
    props: { d: '狹縫間距（相對值，預設 1）', wavelength: '波長（相對值，預設 1）', single: 'true＝改成單狹縫繞射' },
    keys: "'slits'、'screen'、'pattern'",
    build(n, D, s) {
      const S = D.S, H = S * 10, bx = S * 4, sx = S * 16, d = num(s.d, 1), lam = num(s.wavelength, 1), single = !!s.single, gap = S * 0.9 * d;
      D.key('slits'); const sl = single ? [[0, S * 0.5 * d]] : [[-gap, S * 0.25], [gap, S * 0.25]]; let y = -H / 2; sl.concat([[H, 0]]).forEach(([c, w], i) => { const top = i < sl.length ? c - w : H / 2; if (top > y) D.line(bx, y, bx, top, { c: 'ink', lw: 4 }); y = i < sl.length ? c + w : y; }); D.key(null);
      D.key('screen'); D.line(sx, -H / 2, sx, H / 2, { c: 'grey', lw: 3 }); D.key(null);
      const I = yy => { const k = yy / (H / 2) * 9 / lam; const env = single ? 1 : Math.pow(Math.sin(k * 0.35 * d * 0.5) / (k * 0.35 * d * 0.5 || 1), 2) * 0 + 1; void env; if (single) { const b = k * d * 0.7; return Math.pow(b ? Math.sin(b) / b : 1, 2); } const c = Math.cos(k * d * 0.6); const e = k * 0.25; return c * c * Math.pow(e ? Math.sin(e) / e : 1, 2); };
      D.stage(); D.key('pattern'); const pts = []; for (let i = 0; i <= 160; i++) { const yy = -H / 2 + H * i / 160; pts.push([sx + S * 0.4 + I(yy) * S * 4, yy]); } D.poly(pts, false, { c: 'gold', lw: 2 });
      for (let i = 0; i < 80; i++) { const yy = -H / 2 + H * (i + 0.5) / 80, v = I(yy); if (v > 0.08) D.rect(sx - S * 0.5, yy - H / 160, S * 0.5, H / 80, 0, { c: null, f: 'gold', fa: Math.min(0.95, v) }); } D.key(null);
      D.text('屏幕', sx, H / 2 + S * 0.5, { size: 0.8, c: 'grey', ay: 0 }); D.text(single ? '單狹縫' : '雙狹縫', bx, H / 2 + S * 0.5, { size: 0.8, c: 'grey', ay: 0 }); D.text('強度', sx + S * 2.6, -H / 2 - S * 0.5, { size: 0.8, c: 'gold', ay: 1 });
      n.ds = { bx, sx, sl, H };
    },
    live(n, pen, t) { const ctx = pen.ctx, S = n.R.S, Z = n.ds, lw = S * 1.1; ctx.strokeStyle = pen.col('blue'); ctx.lineWidth = 1.2; ctx.save(); ctx.beginPath(); ctx.rect(-S * 2, -Z.H / 2, Z.sx + S * 2, Z.H); ctx.clip();
      for (let r = ((t * S * 2) % lw); r < Z.bx + S * 2; r += lw) { const x = r - S; if (x > Z.bx) break; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(x, -Z.H / 2); ctx.lineTo(x, Z.H / 2); ctx.stroke(); }
      Z.sl.forEach(([c]) => { for (let r = ((t * S * 2) % lw); r < Z.sx - Z.bx; r += lw) { ctx.globalAlpha = 0.45 * (1 - r / (Z.sx - Z.bx)); ctx.beginPath(); ctx.arc(Z.bx, c, r, -Math.PI / 2, Math.PI / 2); ctx.stroke(); } }); ctx.restore(); }
  });

  /* ---------- pvcycle ---------- */
  D_('pvcycle', {
    subject: 'thermo', doc: 'P-V 圖：理想氣體的單一過程或熱機循環（曲線用 PV=nRT、PV^γ 算），標出狀態點、方向、淨功面積。會動：{run:id} 狀態點沿循環跑',
    props: { process: "'carnot'｜'otto'｜'diesel'｜'stirling'｜'isothermal'｜'adiabatic'｜'isobaric'｜'isochoric'", labels: 'true（預設）標出吸放熱與功' },
    keys: "'path'、'area'、狀態點 '1' '2' '3' '4'",
    build(n, D, s) {
      const S = D.S, g = 1.4, p = String(s.process || 'carnot').toLowerCase(), segs = [];
      const iso = (V1, V2, C) => V => C / V, adi = (V1, C) => V => C / Math.pow(V, g);
      const add = (V1, V2, f, kind) => { const pts = []; for (let i = 0; i <= 40; i++) { const V = V1 + (V2 - V1) * i / 40; pts.push([V, f(V)]); } segs.push({ pts, kind }); };
      const addV = (V, P1, P2, kind) => segs.push({ pts: [[V, P1], [V, P2]], kind });
      let st = [];
      if (p === 'carnot') { const g = 1.8, adi = (V1, C) => V => C / Math.pow(V, g), Th = 4, Tc = 2.2, V1 = 1, V2 = 3.2, V3 = V2 * Math.pow(Th / Tc, 1 / (g - 1)), V4 = V1 * Math.pow(Th / Tc, 1 / (g - 1)); add(V1, V2, iso(0, 0, Th), '等溫膨脹（吸熱）'); add(V2, V3, adi(V2, Th * Math.pow(V2, g - 1)), '絕熱膨脹'); add(V3, V4, iso(0, 0, Tc), '等溫壓縮（放熱）'); add(V4, V1, adi(V4, Tc * Math.pow(V4, g - 1)), '絕熱壓縮'); st = [V1, V2, V3, V4]; }
      else if (p === 'otto') { const V1 = 1, V2 = 4, P1 = 4.5; const C1 = P1 * Math.pow(V1, g), P2 = C1 / Math.pow(V2, g), P3 = P2 * 0.45, C2 = P3 * Math.pow(V2, g), P4 = C2 / Math.pow(V1, g); addV(V1, P4, P1, '等容加熱（吸熱）'); add(V1, V2, V => C1 / Math.pow(V, g), '絕熱膨脹（作功）'); addV(V2, P2, P3, '等容放熱'); add(V2, V1, V => C2 / Math.pow(V, g), '絕熱壓縮'); }
      else if (p === 'diesel') { const V1 = 1, V2 = 1.8, V3 = 4, P = 4.5, C1 = P * Math.pow(V2, g), P3 = C1 / Math.pow(V3, g), P4 = P3 * 0.4, C2 = P4 * Math.pow(V3, g); add(V1, V2, () => P, '等壓加熱（吸熱）'); add(V2, V3, V => C1 / Math.pow(V, g), '絕熱膨脹'); addV(V3, P3, P4, '等容放熱'); add(V3, V1, V => C2 / Math.pow(V, g), '絕熱壓縮'); }
      else if (p === 'stirling') { const V1 = 1, V2 = 3, Th = 4, Tc = 2; add(V1, V2, V => Th / V, '等溫膨脹（吸熱）'); addV(V2, Th / V2, Tc / V2, '等容放熱'); add(V2, V1, V => Tc / V, '等溫壓縮（放熱）'); addV(V1, Tc / V1, Th / V1, '等容吸熱'); }
      else if (p === 'isothermal') add(1, 4, V => 4 / V, '等溫：PV = 定值'); else if (p === 'adiabatic') { add(1, 4, V => 4 / Math.pow(V, g), '絕熱：$PV^\\gamma$ = 定值'); add(1, 4, V => 4 / V, ''); segs[1].ghost = true; }
      else if (p === 'isobaric') add(1, 4, () => 2.5, '等壓：W = PΔV'); else if (p === 'isochoric') addV(2.5, 1, 4, '等容：W = 0'); else add(1, 4, V => 4 / V, '');
      const allP = [].concat(...segs.map(q => q.pts)), Vmax = Math.max(...allP.map(q => q[0])) * 1.15, Pmax = Math.max(...allP.map(q => q[1])) * 1.15, W = S * 14, H = S * 9, X = V => V / Vmax * W, Y = P => -P / Pmax * H;
      D.arrow(0, 0, W + S, 0, { c: 'grey', lw: 1.6 }); D.arrow(0, 0, 0, -H - S, { c: 'grey', lw: 1.6 }); D.text('$V$', W + S * 1.5, 0, { ax: 0, c: 'grey' }); D.text('$P$', 0, -H - S * 1.6, { c: 'grey' });
      const cyc = segs.length >= 3 && !segs.some(q => q.ghost);
      if (cyc) { D.key('area'); D.poly([].concat(...segs.map(q => q.pts)).map(q => [X(q[0]), Y(q[1])]), true, { c: null, f: 'gold', fa: 0.18 }); D.key(null); }
      D.stage(); n.pvPath = [];
      const taken = [];
      segs.forEach((q, i) => { const P = q.pts.map(v => [X(v[0]), Y(v[1])]); n.pvPath.push(...P); D.key('path'); D.poly(P, false, { c: q.ghost ? 'grey' : pk.col(i), lw: q.ghost ? 1.4 : 2.6, dash: q.ghost ? [5, 5] : null }); const m = Math.floor(P.length / 2), a = P[Math.max(0, m - 1)], b = P[Math.min(P.length - 1, m + 1)]; if (!q.ghost) D.arrow(a[0], a[1], b[0], b[1], { c: pk.col(i), lw: 2.6, head: 11 }); D.key(null);
        q.P = P; q.mid = m; q.i = i; });
      if (cyc) { D.stage(); segs.forEach((q, i) => { const v = q.pts[0]; D.key(String(i + 1)); D.dot(X(v[0]), Y(v[1]), S * 0.2, 'ink'); D.text(String(i + 1), X(v[0]) - S * 0.5, Y(v[1]) - S * 0.5, { size: 0.8, weight: 700, solo: true }); D.key(null); }); }
      if (s.labels !== false) { D.stage(); const cx = cyc ? n.pvPath.reduce((a, q) => a + q[0], 0) / n.pvPath.length : 0, cy = cyc ? n.pvPath.reduce((a, q) => a + q[1], 0) / n.pvPath.length : 0;
        segs.forEach(q => { if (!q.kind) return; const P = q.P, mm = P[q.mid], a = P[Math.max(0, q.mid - 1)], b = P[Math.min(P.length - 1, q.mid + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let nx = dy / L, ny = -dx / L; if (cyc && (mm[0] - cx) * nx + (mm[1] - cy) * ny < 0) { nx = -nx; ny = -ny; } if (!cyc && ny > 0) { nx = -nx; ny = -ny; } D.label(q.kind, mm[0], mm[1], { size: 0.8, c: pk.col(q.i), r: S * 0.3, dirs: [[nx, ny], [nx + dx / L * 0.7, ny + dy / L * 0.7], [nx - dx / L * 0.7, ny - dy / L * 0.7], [-nx, -ny]] }); });
        if (cyc) D.label('面積 = 淨功 W', cx, cy, { size: 0.85, c: 'gold', r: 0, dirs: [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0]] }); }
      void st;
    },
    live(n, pen, t) { if (!t || !n.pvPath.length) return; const P = n.pvPath, i = Math.floor((t * 30) % P.length), q = P[i], ctx = pen.ctx; ctx.fillStyle = pen.col('accent'); ctx.beginPath(); ctx.arc(q[0], q[1], n.R.S * 0.3, 0, 6.283); ctx.fill(); }
  });

  /* ---------- gasbox ---------- */
  D_('gasbox', {
    subject: 'thermo', doc: '氣體分子運動：盒子裡的分子亂跑，溫度越高跑越快（{set:id, T:2} 改溫度）；piston:true 時活塞高度跟著溫度變（等壓）。會動：{run:id}',
    props: { n: '分子數（預設 24）', T: '溫度（相對值，預設 1）', piston: 'true＝上面是可動活塞' },
    keys: "'box'、'piston'",
    state: n => ({ T: num(n.spec.T, 1) }),
    build(n, D, s) { const S = D.S, W = S * 10, H = S * 8; n.gb = { W, H, N: Math.max(6, Math.min(60, num(s.n, 24))), piston: !!s.piston }; D.key('box'); D.poly([[0, -H * 0.6], [0, H], [W, H], [W, -H * 0.6]], false, { c: 'ink', lw: 3 }); D.key(null); D.text('溫度高 → 分子平均速率大 → 壓力（或體積）變大', W / 2, H + S * 0.8, { size: 0.8, c: 'grey', ay: 0 }); },
    live(n, pen, t) { const G = n.gb, S = n.R.S, ctx = pen.ctx, T = Math.max(0.1, n.st.T), top = G.piston ? G.H - G.H * 0.55 * Math.min(1.6, T) : 0, sp = Math.sqrt(T) * S * 3.5;
      if (G.piston) { ctx.fillStyle = pen.col('grey'); ctx.globalAlpha *= 0.6; ctx.fillRect(2, top - S * 0.7, G.W - 4, S * 0.7); ctx.globalAlpha /= 0.6; }
      const fold = (v, L) => { const m = ((v % (2 * L)) + 2 * L) % (2 * L); return m < L ? m : 2 * L - m; };
      for (let i = 0; i < G.N; i++) { const a = i * 2.399, vx = Math.cos(a) * (0.6 + (i % 5) * 0.2), vy = Math.sin(a) * (0.6 + (i % 7) * 0.13); const x = S * 0.4 + fold(i * 37.3 + vx * sp * t, G.W - S * 0.8), y = top + S * 0.4 + fold(i * 53.1 + vy * sp * t, G.H - top - S * 0.8);
        ctx.fillStyle = pen.col(T > 1.3 ? 'red' : T < 0.7 ? 'blue' : 'gold'); ctx.beginPath(); ctx.arc(x, y, S * 0.22, 0, 6.283); ctx.fill(); } }
  });

  /* ---------- spacetime：閔可夫斯基時空圖 ---------- */
  D_('spacetime', {
    subject: 'modern', doc: '時空圖（ct 對 x）：45° 光錐、各種速度的世界線、另一個慣性座標系的斜軸（x′、ct′）與同時線。速度用光速的倍數',
    props: { lines: "世界線 [{v:0.5, label:'太空船'}]（v 在 -0.99～0.99）", frame: "畫出以速度 v 運動的座標系斜軸，例 0.5（選用）", events: "事件 [{x:1, ct:2, label:'A'}]（選用）" },
    keys: "'cone'、'frame'、世界線 label",
    build(n, D, s) {
      const S = D.S, L = 4, U = S * 2.2, X = x => x * U, Y = t => -t * U;
      D.arrow(X(-L), 0, X(L), 0, { c: 'grey', lw: 1.6 }); D.arrow(0, Y(-0.4), 0, Y(L), { c: 'grey', lw: 1.6 }); D.text('$x$', X(L) + S * 0.5, 0, { ax: 0, c: 'grey' }); D.text('$ct$', 0, Y(L) - S * 0.6, { c: 'grey' });
      D.key('cone'); D.poly([[X(-L * 0.95), Y(L * 0.95)], [0, 0], [X(L * 0.95), Y(L * 0.95)]], true, { c: null, f: 'gold', fa: 0.1 }); D.poly([[X(-L * 0.95), Y(L * 0.95)], [0, 0], [X(L * 0.95), Y(L * 0.95)]], false, { c: 'gold', lw: 1.6, dash: [6, 4] }); D.key(null);
      const taken = [];
      const fv = s.frame != null ? pk.clamp(num(s.frame, 0.5), -0.95, 0.95) : null;
      if (fv != null) { D.stage(); D.key('frame'); D.line(0, 0, X(L * 0.9 * fv), Y(L * 0.9), { c: 'purple', lw: 2.2 }); D.line(0, 0, X(L * 0.9), Y(L * 0.9 * fv), { c: 'purple', lw: 2.2 }); 
        [1, 2].forEach(k => { const t0 = k * 1.0; D.line(X(-1.2 * 0) , Y(t0), X(1.6), Y(t0 + 1.6 * fv), { c: 'purple', lw: 1, dash: [3, 4], op: 0.7 }); }); D.key(null); }
      D.stage();
      arr(s.lines).slice(0, 4).forEach((w, i) => { const v = pk.clamp(num(w.v, 0), -0.99, 0.99), c = pk.col(i + 2), tt = L * 0.9; D.key(w.label || 'v' + i); D.line(0, 0, X(v * tt), Y(tt), { c, lw: 2.6 }); D.key(null); });
      arr(s.events).slice(0, 5).forEach((e, i) => { const x = X(num(e.x, 0)), y = Y(num(e.ct, 1)); D.key(e.label || 'e' + i); D.dot(x, y, S * 0.2, 'red'); D.key(null); });
      D.stage(); D.label('光', X(L * 0.95), Y(L * 0.95), { size: 0.8, c: 'gold' });
      if (fv != null) { D.key('frame'); D.label("$ct'$", X(L * 0.9 * fv), Y(L * 0.9), { c: 'purple' }); D.label("$x'$", X(L * 0.9), Y(L * 0.9 * fv), { c: 'purple' }); D.label('同時線', X(1.6), Y(2 + 1.6 * fv), { size: 0.72, c: 'purple' }); D.key(null); }
      arr(s.lines).slice(0, 4).forEach((w, i) => { const v = pk.clamp(num(w.v, 0), -0.99, 0.99), tt = L * 0.9; D.key(w.label || 'v' + i); D.label((w.label ? w.label + ' ' : '') + 'v=' + pk.fmt(v, 2) + 'c', X(v * tt), Y(tt), { size: 0.8, c: pk.col(i + 2) }); D.key(null); });
      arr(s.events).slice(0, 5).forEach((e, i) => { D.key(e.label || 'e' + i); D.label(pk.str(e.label, 'E' + (i + 1)), X(num(e.x, 0)), Y(num(e.ct, 1)), { size: 0.85, c: 'red', weight: 700, r: S * 0.25 }); D.key(null); });
    }
  });

  /* ---------- lightclock ---------- */
  D_('lightclock', {
    subject: 'modern', doc: '光鐘與時間膨脹：左邊靜止的光鐘（光上下跳）、右邊以速度 v 運動的光鐘（光走斜線、走比較久），程式算 γ。會動：{run:id}',
    props: { v: '速度（光速的倍數，預設 0.6）' },
    keys: "'rest'、'moving'",
    build(n, D, s) { const S = D.S, v = pk.clamp(num(s.v, 0.6), 0, 0.99), g = 1 / Math.sqrt(1 - v * v), H = S * 6, gap = S * 3, W2 = S * 13; n.lc = { v, g, H, x2: S * 4 + gap, W2 };
      D.key('rest'); D.line(0, 0, S * 3, 0, { c: 'ink', lw: 3 }); D.line(0, H, S * 3, H, { c: 'ink', lw: 3 }); D.text('靜止的光鐘', S * 1.5, H + S * 0.7, { size: 0.85, ay: 0 }); D.text('$\\Delta t_0$', S * 1.5, H + S * 2.0, { size: 0.85, ay: 0, c: 'teal' }); D.key(null);
      D.key('moving'); D.line(n.lc.x2, -S * 0.0, n.lc.x2 + W2, 0, { c: 'grey', lw: 1, dash: [3, 5] }); D.line(n.lc.x2, H, n.lc.x2 + W2, H, { c: 'grey', lw: 1, dash: [3, 5] }); D.text('以 v = ' + pk.fmt(v, 2) + 'c 移動的光鐘', n.lc.x2 + W2 / 2, H + S * 0.7, { size: 0.85, ay: 0 }); D.text('$\\Delta t=\\gamma\\Delta t_0$，$\\gamma$ = ' + pk.fmt(g, 3), n.lc.x2 + W2 / 2, H + S * 2.0, { size: 0.85, ay: 0, c: 'red' }); D.key(null); },
    live(n, pen, t) { const C = n.lc, S = n.R.S, ctx = pen.ctx, per = 2.2, ph = (t % (per * C.g)) ; const bounce = u => { const k = u % 2; return k < 1 ? k : 2 - k; };
      const y1 = C.H - bounce(t / per * 2) * C.H; ctx.fillStyle = pen.col('gold'); ctx.beginPath(); ctx.arc(S * 1.5, Math.max(S * 0.3, Math.min(C.H - S * 0.3, y1)), S * 0.25, 0, 6.283); ctx.fill();
      const tm = t / C.g, dx = ((t * C.v * C.W2 / (per * 2 * 1.0)) % C.W2), y2 = C.H - bounce(tm / per * 2) * C.H, x = C.x2 + dx; void ph;
      ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - S * 1.5, 0); ctx.lineTo(x + S * 1.5, 0); ctx.moveTo(x - S * 1.5, C.H); ctx.lineTo(x + S * 1.5, C.H); ctx.stroke();
      ctx.fillStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, Math.max(S * 0.3, Math.min(C.H - S * 0.3, y2)), S * 0.25, 0, 6.283); ctx.fill(); }
  });

  /* ---------- bohr：氫原子能階與光譜 ---------- */
  const nm2rgb = l => { let r = 0, g = 0, b = 0; if (l < 440) { r = -(l - 440) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = -(l - 510) / 20; } else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = -(l - 645) / 65; } else { r = 1; } const h = x => Math.round(255 * Math.max(0, Math.min(1, x))).toString(16).padStart(2, '0'); return '#' + h(r) + h(g) + h(b); };
  K.pk.nm2rgb = nm2rgb;
  D_('bohr', {
    subject: 'modern', doc: '氫原子能階圖：E_n = −13.6/n² eV，標出躍遷箭頭與放出光子的波長（可見光用真實顏色），下面畫光譜線',
    props: { levels: '畫到第幾能階（預設 6）', transitions: '躍遷 [[3,2],[4,2]]（從高到低＝放光；從低到高＝吸收）', spectrum: 'false＝不畫光譜' },
    keys: "'n1'…'n6'、躍遷 '3-2'",
    build(n, D, s) {
      const S = D.S, N = Math.max(2, Math.min(7, num(s.levels, 6))), W = S * 12, H = S * 13, E = k => -13.6 / (k * k), Y = e => (e / 13.6) * H; /* 0 eV 在 y=0，−13.6 在 y=−H… 往下 */
      const yOf = k => -Y(E(k)) * -1;
      for (let k = 1; k <= N; k++) { const y = -Y(E(k)) ; void y; }
      const lv = k => H / Math.pow(k, 1.1); /* 示意比例（不是線性能量）：n=1 在最下面，高能階才不會擠成一團 */
      for (let k = 1; k <= N; k++) { const y = H - (H - lv(k)) ; D.key('n' + k); D.line(0, lv(k), W, lv(k), { c: 'ink', lw: k === 1 ? 2.6 : 1.6 }); if (k === 1 || lv(k - 1) - lv(k) > S * 0.95) D.text('n=' + k, -S * 0.4, lv(k), { size: 0.8, ax: 1 }); else if (k === N) { const j0 = [...Array(N).keys()].map(i => i + 1).find(j => j > 1 && lv(j - 1) - lv(j) <= S * 0.95); D.text('n=' + j0 + '…' + N, -S * 0.4, lv(N) - S * 0.15, { size: 0.72, ax: 1, ay: 1, c: 'grey' }); } if (k === 1 || lv(k - 1) - lv(k) > S * 1.05) D.text(pk.fmt(E(k), 2) + ' eV', W + S * 0.4, lv(k), { size: 0.75, ax: 0, c: 'grey' }); D.key(null); void y; }
      D.line(0, 0, W, 0, { c: 'grey', lw: 1, dash: [4, 4] }); D.text('0 eV（游離）', W + S * 0.4, -S * 0.5, { size: 0.75, ax: 0, c: 'grey' });
      const tr = arr(s.transitions).length ? arr(s.transitions) : [[3, 2], [4, 2], [5, 2], [2, 1]]; const lines = [];
      D.stage(); tr.slice(0, 8).forEach((q, i) => { const a = Math.round(num(q[0], 3)), b = Math.round(num(q[1], 2)); if (a === b || a > N || b > N || a < 1 || b < 1) return; const dE = Math.abs(E(a) - E(b)), lam = 1240 / dE, vis = lam >= 380 && lam <= 750, col = vis ? nm2rgb(lam) : lam < 380 ? 'purple' : 'red', x = W * (0.12 + i * 0.11);
        D.key(a + '-' + b); D.arrow(x, lv(a), x, lv(b), { c: col, lw: 2.6, head: 10 }); lines.push({ lam, col, a, b }); D.key(null); });
      const tk = []; lines.forEach((l, i) => { const x = W * (0.12 + i * 0.11); void x; });
      if (s.spectrum !== false && lines.length) { D.stage(); const sy = H + S * 1.4, sw = W, toX = l => (l - 380) / (750 - 380) * sw; D.rect(0, sy, sw, S * 1.4, 3, { c: 'grey', f: 'grey', fa: 0.1, lw: 1 }); D.text('可見光 380～750 nm（能階間距為示意）', sw / 2, sy + S * 3.0, { size: 0.75, c: 'grey', ay: 0 });
        const taken = []; lines.forEach(l => { if (l.lam < 380 || l.lam > 750) return; const x = toX(l.lam); D.key(l.a + '-' + l.b); D.line(x, sy, x, sy + S * 1.4, { c: l.col, lw: 3.5 }); D.label(Math.round(l.lam) + '', x, sy + S * 1.4, { size: 0.72, c: l.col, r: S * 0.1, dirs: [[0, 1], [-0.6, 1], [0.6, 1]] }); D.key(null); });
        const inv = lines.filter(l => l.lam < 380 || l.lam > 750); if (inv.length) D.text('看不見：' + inv.map(l => l.a + '→' + l.b + ' ' + Math.round(l.lam) + ' nm').join('、'), sw / 2, sy + S * 4.1, { size: 0.72, c: 'grey', ay: 0, maxW: S * 16 }); }
      void tk; void yOf;
    }
  });

  /* ---------- halflife ---------- */
  D_('halflife', {
    subject: 'modern', doc: '放射性衰變：左邊原子方格（衰變的變灰），右邊 N(t)=N₀(1/2)^{t/T} 曲線與目前時間點；{set:id, t:3} 把時間推到第 3 個半衰期',
    props: { t: '目前經過幾個半衰期（預設 0；用 set 改，平滑過渡）', grid: '方格邊長（預設 10，共 100 顆）' },
    keys: "'atoms'、'curve'",
    state: n => ({ t: num(n.spec.t, 0) }),
    build(n, D, s) { const S = D.S, g = Math.max(5, Math.min(14, num(s.grid, 10))), c = S * 0.85, W = S * 11, H = S * 7, ox = g * c + S * 3; n.hl = { g, c, ox, W, H };
      D.key('curve'); D.arrow(ox, H, ox + W + S, H, { c: 'grey', lw: 1.5 }); D.arrow(ox, H, ox, -S, { c: 'grey', lw: 1.5 }); const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80 * 4; pts.push([ox + t / 4 * W, H - H * Math.pow(0.5, t)]); } D.poly(pts, false, { c: 'teal', lw: 2.4 });
      for (let k = 1; k <= 4; k++) { D.line(ox + k / 4 * W, H, ox + k / 4 * W, H + S * 0.3, { c: 'grey', lw: 1 }); D.text(k + 'T', ox + k / 4 * W, H + S * 0.8, { size: 0.75, c: 'grey' }); D.line(ox + k / 4 * W, H - H * Math.pow(0.5, k), ox + k / 4 * W, H, { c: 'teal', lw: 1, dash: [3, 4], op: 0.6 }); }
      D.text('$N$', ox - S * 0.5, -S * 0.6, { ax: 1, c: 'grey' }); D.text('$t$', ox + W + S * 1.4, H, { ax: 0, c: 'grey' }); D.text('$N=N_0(\\frac12)^{t/T}$', ox + W * 0.62, H * 0.25, { c: 'teal', size: 0.9 }); D.key(null);
      D.line(0, 0, g * c, g * c, { c: null }); },
    live(n, pen) { const Z = n.hl, ctx = pen.ctx, t = Math.max(0, n.st.t), N = Z.g * Z.g, alive = Math.round(N * Math.pow(0.5, t)); const ord = []; for (let i = 0; i < N; i++) ord.push([(i * 7919 % 1000) / 1000, i]); ord.sort((a, b) => a[0] - b[0]); const dead = new Set(ord.slice(0, N - alive).map(q => q[1]));
      for (let i = 0; i < N; i++) { const x = (i % Z.g + 0.5) * Z.c, y = (Math.floor(i / Z.g) + 0.5) * Z.c; ctx.fillStyle = pen.col(dead.has(i) ? 'grey' : 'gold'); ctx.globalAlpha = dead.has(i) ? 0.35 : 1; ctx.beginPath(); ctx.arc(x, y, Z.c * 0.32, 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1;
      const x = Z.ox + Math.min(4, t) / 4 * Z.W, y = Z.H - Z.H * Math.pow(0.5, Math.min(4, t)); ctx.fillStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, y, n.R.S * 0.25, 0, 6.283); ctx.fill(); ctx.font = Math.round(n.R.S * 0.8) + 'px sans-serif'; ctx.fillStyle = pen.col('red'); ctx.textAlign = 'left'; ctx.fillText('剩 ' + alive + ' 顆', Z.ox + Z.W * 0.55, Z.H * 0.5); }
  });

  /* ---------- boxwave：一維無限位能井 ---------- */
  D_('boxwave', {
    subject: 'modern', doc: '一維無限位能井：能階 E_n ∝ n²，每一階上畫出波函數 ψ_n（或機率 |ψ|²）。會動：{run:id} 駐波隨時間振盪',
    props: { levels: '畫幾個能階（預設 3）', prob: 'true＝畫 |ψ|²（機率密度）' },
    keys: "'n1'、'n2'…",
    build(n, D, s) { const S = D.S, N = Math.max(1, Math.min(5, num(s.levels, 3))), W = S * 10, H = S * 10, Emax = N * N; n.bw = { N, W, H, Emax, prob: !!s.prob };
      D.line(0, -S, 0, H, { c: 'ink', lw: 3.5 }); D.line(W, -S, W, H, { c: 'ink', lw: 3.5 }); D.line(0, H, W, H, { c: 'ink', lw: 2 }); D.text('$0$', 0, H + S * 0.6, { size: 0.8, c: 'grey' }); D.text('$L$', W, H + S * 0.6, { size: 0.8, c: 'grey' });
      for (let k = 1; k <= N; k++) { const y = H - (k * k) / Emax * H * 0.88; D.key('n' + k); D.line(0, y, W, y, { c: 'grey', lw: 1, dash: [4, 4] }); D.text('$n=' + k + '$　$E_' + k + '=' + (k * k) + 'E_1$', W + S * 0.5, y, { size: 0.8, ax: 0, c: pk.col(k - 1) }); D.key(null); } },
    live(n, pen, t) { const B = n.bw, ctx = pen.ctx, S = n.R.S; for (let k = 1; k <= B.N; k++) { const y0 = B.H - (k * k) / B.Emax * B.H * 0.88, A = Math.min(S * 1.6, B.H * 0.88 / B.N * 0.42), ph = B.prob ? 1 : Math.cos(t * k * k * 0.8); ctx.strokeStyle = pen.col(pk.col(k - 1)); ctx.lineWidth = 2.2; ctx.beginPath(); for (let i = 0; i <= 80; i++) { const x = B.W * i / 80, ps = Math.sin(k * Math.PI * i / 80), v = B.prob ? ps * ps : ps * ph; i ? ctx.lineTo(x, y0 - v * A) : ctx.moveTo(x, y0 - v * A); } ctx.stroke(); } }
  });
  /* ---------- rotation：轉動（角位移、角速度、弧長）。12/15 Richard 截圖：角度用箭頭拼成弦、θ 浮空 → 改由程式畫 ---------- */
  D_('rotation', {
    subject: 'physics', doc: '轉動／圓周運動：圓心 O、半徑從起始位置轉到終點位置，程式畫角弧與 Δθ（標在角平分線上）、點 P、可選弧長 s=rΔθ 與角速度 ω 弧形箭頭。{run:id} 讓半徑實際轉過去。角位移、角速度、角加速度、圓周運動、弧長都用它',
    props: { dtheta: '轉過的角度（弧度，例 4；或寫 "pi/2"）', deg: '改用度數給轉過的角度（例 90）', theta0: '起始位置的角度（度，預設 0＝正右方）', r: '半徑數值（例 2，只用來標字）', unit: "半徑單位（預設 'm'）", omega: '角速度數值（rad/s，選用，會畫 ω 弧形箭頭）', t: '經過時間（秒，選用）', arc: 'true＝把走過的弧長標成 s＝rΔθ', point: "點的名稱（預設 'P'）" },
    keys: "'start'、'end'、'angle'、'arc'、'omega'、'P'",
    build(n, D, s) {
      const S = D.S, R = S * 5, rad = v => { if (typeof v === 'string' && /pi|π/.test(v)) { const m = v.replace(/π/g, 'pi').match(/^\s*(-?[\d.]*)\s*\*?\s*pi\s*(?:\/\s*([\d.]+))?\s*$/); if (m) return (m[1] === '' || m[1] === '-' ? (m[1] === '-' ? -1 : 1) : +m[1]) * Math.PI / (m[2] ? +m[2] : 1); } return num(v, NaN); };
      let dth = s.deg != null ? num(s.deg, 90) * Math.PI / 180 : rad(s.dtheta); if (!isFinite(dth)) dth = Math.PI / 2;
      const a0 = num(s.theta0, 0) * Math.PI / 180, turns = Math.floor(Math.abs(dth) / (2 * Math.PI) + 1e-9), shown = Math.abs(dth) % (2 * Math.PI) < 1e-6 && dth !== 0 ? Math.sign(dth) * 2 * Math.PI * 0.999 : Math.sign(dth) * (Math.abs(dth) % (2 * Math.PI)), a1 = a0 + shown;
      const P = a => [R * Math.cos(a), -R * Math.sin(a)], p0 = P(a0), p1 = P(a1), mid = a0 + shown / 2, unit = s.unit == null ? 'm' : String(s.unit), nm = s.point == null ? 'P' : String(s.point);
      n.rot = { R, a0, shown };
      D.circle(0, 0, R, { c: 'grey', lw: 1.6 });
      D.dot(0, 0, S * 0.14, 'ink');
      D.stage(); D.key('start'); D.line(0, 0, p0[0], p0[1], { c: 'grey', lw: 2, dash: [6, 5] }); D.dot(p0[0], p0[1], S * 0.14, 'grey'); D.key(null);
      D.stage(); D.key('end'); D.line(0, 0, p1[0], p1[1], { c: 'ink', lw: 2.6 }); D.key(null);
      D.key('angle'); const ra = S * 1.5; D.arc(0, 0, ra, -a0, -a1, { c: 'gold', lw: 2.4 });
      { const e = -a1, sg = shown > 0 ? -1 : 1, tx = -Math.sin(e) * sg, ty = Math.cos(e) * sg, ex = ra * Math.cos(e), ey = ra * Math.sin(e); D.arrow(ex - tx * S * 0.5, ey - ty * S * 0.5, ex + tx * S * 0.15, ey + ty * S * 0.15, { c: 'gold', lw: 2.4, head: 11 }); }
      const val = s.dtheta != null || s.deg != null ? (s.deg != null ? pk.fmt(num(s.deg, 90), 3) + '°' : (typeof s.dtheta === 'string' && /pi|π/.test(s.dtheta) ? String(s.dtheta).replace(/pi/g, 'π') : pk.fmt(dth, 3)) + ' rad') + (turns ? '（' + turns + ' 圈多）' : '') : '';
      /* 角弧旁只標短的「Δθ」（緊貼角弧，不會被推到圓外）；數值寫在圖下方 */
      const [lw0, lh0] = D.measure('Δθ', { size: 0.9 }), hd = Math.hypot(lw0, lh0) / 2, cands = []; [ra + hd + S * 0.1, ra + hd + S * 0.5, ra + hd + S * 1.0].forEach(k => [0, 0.2, -0.2, 0.4, -0.4].forEach(da => cands.push([k * Math.cos(mid + da), -k * Math.sin(mid + da)])));
      D.label('Δθ', 0, 0, { size: 0.9, c: 'gold', cands }); D.key(null);
      D.label('O', 0, 0, { size: 0.85, c: 'ink', dirs: [[-Math.cos(mid), Math.sin(mid)], [-Math.cos(mid + 0.6), Math.sin(mid + 0.6)], [-Math.cos(mid - 0.6), Math.sin(mid - 0.6)]], r: S * 0.25 });
      if (s.r != null) { const m = [p1[0] / 2, p1[1] / 2]; D.label('r = ' + pk.fmt(num(s.r, 1), 3) + ' ' + unit, m[0], m[1], { size: 0.75, c: 'ink', dirs: [[-Math.sin(a1), -Math.cos(a1)], [Math.sin(a1), Math.cos(a1)]], r: S * 0.2 }); }
      if (s.arc) { D.stage(); D.key('arc'); D.arc(0, 0, R, -a0, -a1, { c: 'blue', lw: 4.5 }); const am = P(mid); const sv = s.r != null ? ' = ' + pk.fmt(num(s.r, 1) * dth, 3) + ' ' + unit : ''; D.label('s = rΔθ' + sv, am[0], am[1], { size: 0.78, c: 'blue', dirs: [[Math.cos(mid), -Math.sin(mid)]], r: S * 0.35 }); D.key(null); }
      if (s.omega != null) { D.stage(); D.key('omega'); const ro = R + S * 1.1, sg = shown >= 0 ? 1 : -1, b0 = mid + Math.PI - 0.55 * sg, b1 = mid + Math.PI + 0.55 * sg; D.arc(0, 0, ro, -b0, -b1, { c: 'teal', lw: 2.4 }); { const e = -b1, k = sg > 0 ? -1 : 1, tx = -Math.sin(e) * k, ty = Math.cos(e) * k, ex = ro * Math.cos(e), ey = ro * Math.sin(e); D.arrow(ex - tx * S * 0.5, ey - ty * S * 0.5, ex + tx * S * 0.15, ey + ty * S * 0.15, { c: 'teal', lw: 2.4, head: 11 }); }
        const om = mid + Math.PI; D.label('ω = ' + pk.fmt(num(s.omega, 1), 3) + ' rad/s', ro * Math.cos(om), -ro * Math.sin(om), { size: 0.8, c: 'teal', dirs: [[Math.cos(om), -Math.sin(om)]], r: S * 0.3 }); D.key(null); }
      D.key('P'); D.dot(p1[0], p1[1], S * 0.24, 'red'); D.label(nm, p1[0], p1[1], { size: 0.9, c: 'red', dirs: [[Math.cos(a1), -Math.sin(a1)], [Math.cos(a1 + 0.5), -Math.sin(a1 + 0.5)], [Math.cos(a1 - 0.5), -Math.sin(a1 - 0.5)]] }); D.key(null);
      { const ft = [val ? 'Δθ = ' + val : '', s.t != null ? 't = ' + pk.fmt(num(s.t, 1), 3) + ' s' : ''].filter(Boolean).join('　'); if (ft) { D.stage(); D.key('angle'); D.foot(ft, { size: 0.82, c: 'gold' }); D.key(null); } }
    },
    /* {run:id}：半徑實際從起始位置轉到終點，重複播放 */
    live(n, pen, t) { if (!t) return; const q = n.rot, per = 2.6, f = Math.min(1, (t % (per + 0.8)) / per), e = 1 - Math.pow(1 - f, 2), a = q.a0 + q.shown * e, x = q.R * Math.cos(a), y = -q.R * Math.sin(a), ctx = pen.ctx;
      ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 2.4; ctx.globalAlpha *= 0.85; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, y, n.R.S * 0.2, 0, 6.2832); ctx.fill(); }
  });
})(Kinema);
