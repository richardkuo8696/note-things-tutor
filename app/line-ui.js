/* Note Things「一條線」介面（12/22 Richard：用 Opus 5.6 找他想不到的設計、功能；同一天要求搬進正式版，14:19 說白金黑金新風格不錯）
   整個 App 只有一個主角：一條線。
   1. 首頁：一筆畫。最近學過的東西各是線上的一個圖形（波、樹、電路…），由舊到新一路接進麥克風；點圖形就接著上。
   2. 開始說話：首頁那條線攤平成底部的聲音線。黑色起伏＝你在說，彩色波＝老師在說，亮光往兩端送出去、繞上螢幕外框＝老師在想（glow.js）。
   3. 上課幾秒沒碰螢幕：四周按鈕全部退場，只剩老師的圖和這條線；碰一下就回來。
   4. 回看：老師每換一張圖，線左邊的小卡就多一張縮圖；點開看剛才的圖（不用 AI，老師照樣繼續講）。
   5. 點圖放大：鏡頭推到那張圖，下面兩個動作：「看不懂」「換個畫法」直接告訴老師。
   6. 上方大綱變成路線，點哪一站就請老師跳過去。
   只加一層，不改上課核心：讀 body 狀態、#sbOutline、分鏡引擎 iframe；送話一律走 __qsend。
   由 app/build.py 寫進 app-learn.html、app-phone.html 的最後面；測試用 localStorage nt_dev_line=0＝原本介面，畫面上沒有開關。說明見 app/line-ui.md。 */
(() => {
  'use strict';
  if (window.__ntLine) return;
  /* 只給測試用，畫面上沒有開關（12/28 Richard：不要再有切換新舊介面的選項） */
  const LOFF = (() => { try { return localStorage.getItem('nt_dev_line') === '0' || localStorage.getItem('nt_dev_ui2') === '0'; } catch (e) { return false; } })();
  if (LOFF) return;
  const $ = id => document.getElementById(id), B = document.body, H = document.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const phone = () => B.classList.contains('v15m');
  const shell = (() => { try { return parent !== window && parent.document.getElementById('nav') ? parent : null; } catch (e) { return null; } })();
  const el = (tag, id, html) => { const e = document.createElement(tag); if (id) e.id = id; if (html) e.innerHTML = html; return e; };
  const say = t => { try { window.__qsend(t); } catch (e) { console.warn('[line] send', e); } };

  /* ---------- 圖形：每個都是從左到右、起點終點都在基準線上的一筆畫。回傳點 [x 0..1, y 往上為負（以圖形高度為 1）] ---------- */
  const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const TAU = Math.PI * 2;
  /* 折線：轉角磨圓 */
  const poly = (pts, r = .05) => { const o = []; pts.forEach((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) { o.push(p); return; }
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2);
    const s = [p[0] + (a[0] - p[0]) * ra / la, p[1] + (a[1] - p[1]) * ra / la], e = [p[0] + (b[0] - p[0]) * rb / lb, p[1] + (b[1] - p[1]) * rb / lb];
    for (let k = 0; k <= 6; k++) { const t = k / 6; o.push([(1 - t) * (1 - t) * s[0] + 2 * t * (1 - t) * p[0] + t * t * e[0], (1 - t) * (1 - t) * s[1] + 2 * t * (1 - t) * p[1] + t * t * e[1]]); } }); return o; };
  /* 平滑曲線穿過各點 */
  const spline = (P, m = 14) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
    for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } o.push(P[P.length - 1]); return o; };
  const ring = (cx, cy, rx, ry, a0, turn = 1) => seq(44, t => { const a = a0 + TAU * turn * t; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  const A = { wave: 1.75, bounce: 1.75, integral: 1.35, tree: 1.5, circuit: 1.45, logic: 1.7, cube: .98, flask: 1, book: 1.45, peaks: 1.45, pulse: 1.6, talk: 1.3, spiral: 1, loops: 1.7 };
  /* 走訪：一筆畫經過每個節點（節點之間走圓周到圓周的直線，走回頭路就疊在同一條線上） */
  const tour = (ns, order, r, asp, s0) => { const o = []; let ang = s0; order.forEach((k, j) => { const n = ns[k], nx = ns[order[j + 1]]; const out = nx ? Math.atan2(nx[1] - n[1], (nx[0] - n[0]) * asp) : Math.PI / 2; const first = order.indexOf(k) === j;
      let d = out - ang; while (d < 0) d += TAU; while (d >= TAU) d -= TAU; if (first) d += TAU; seq(first ? 40 : 14, t => { const a = ang + d * t; o.push([n[0] + r / asp * Math.cos(a), n[1] + r * Math.sin(a)]); }); ang = out + Math.PI; }); return o; };
  /* asp＝寬÷高；y 最高 -1，盡量不低於基準線（下面是字） */
  const G = {
    wave: () => seq(110, t => [t, -.4 * (1 - Math.cos(t * TAU * 3))]),
    bounce: () => { const o = []; let x = 0; [[.44, .98], [.3, .56], [.18, .26], [.08, .1]].forEach(([w, h]) => { seq(26, t => { o.push([x + w * t, -4 * h * t * (1 - t)]); }); x += w; }); return o; },
    integral: () => { const o = [[0, 0]], n = 8, w = .92 / n; for (let i = 0; i < n; i++) { const x = .04 + i * w, h = -(.14 + .84 * Math.sin(Math.PI * (i + .9) / (n + 1.2)) ** 1.7); o.push([x, 0], [x, h], [x + w, h], [x + w, 0]); } o.push([1, 0]); return poly(o, .008); },
    tree: () => { const n = [[.09, -.1], [.25, -.5], [.41, -.1], [.5, -.88], [.59, -.1], [.75, -.5], [.91, -.1]]; return [[0, 0]].concat(tour(n, [0, 1, 2, 1, 3, 5, 4, 5, 6], .1, A.tree, Math.PI / 2), [[1, 0]]); },
    circuit: () => { const o = [[0, 0], [.08, 0], [.08, -.72], [.24, -.72]]; for (let i = 0; i < 6; i++) o.push([.27 + i * .052, i % 2 ? -.58 : -.86]); o.push([.56, -.72], [.92, -.72], [.92, -.62]); const p = poly(o, .02);
      seq(110, t => { const a = t * TAU * 3; p.push([.92 - .055 * (1 - Math.cos(a)), -.62 + t * .5 - .03 * Math.sin(a) * 1.6]); }); p.push([.92, -.1], [.92, 0], [.08, 0], [1, 0]); return p; },
    logic: () => poly([[0, 0], [.08, 0], [.08, -.72], [.26, -.72], [.26, 0], [.42, 0], [.42, -.72], [.7, -.72], [.7, 0], [.8, 0], [.8, -.72], [.92, -.72], [.92, 0], [1, 0]], .025),
    cube: () => poly([[0, 0], [.5, 0], [.1, -.22], [.1, -.72], [.5, -.96], [.9, -.72], [.5, -.48], [.1, -.72], [.5, -.48], [.5, 0], [.9, -.22], [.9, -.72], [.9, -.22], [.5, 0], [1, 0]], .012),
    flask: () => poly([[0, 0], [.14, 0], [.4, -.56], [.4, -.95], [.34, -.95], [.66, -.95], [.6, -.95], [.6, -.56], [.74, -.26], [.26, -.26], [.74, -.26], [.86, 0], [.14, 0], [1, 0]], .02),
    book: () => { const L = [[.06, -.12], [.28, -.2], [.5, 0]], T = [[.5, -.7], [.28, -.92], [.06, -.82]], f = q => q.map(p => [1 - p[0], p[1]]); return [[0, 0], [.5, 0]].concat([...spline(L)].reverse(), [[.06, -.82]], [...spline(T)].reverse(), [[.5, 0]], [...spline(f(L))].reverse(), [[.94, -.82]], [...spline(f(T))].reverse(), [[.5, 0], [1, 0]]); },
    peaks: () => poly([[0, 0], [.04, 0], [.32, -.7], [.45, -.42], [.62, -.98], [.96, 0], [1, 0]], .05),
    pulse: () => poly([[0, 0], [.2, 0], [.28, -.2], [.36, 0], [.42, 0], [.52, -.98], [.61, 0], [.7, 0], [.78, -.26], [.86, 0], [1, 0]], .025),
    talk: () => poly([[0, 0], [.28, 0], [.34, -.24], [.08, -.24], [.08, -.92], [.92, -.92], [.92, -.24], [.5, -.24], [.28, 0], [1, 0]], .07),
    spiral: () => { const o = [[0, 0]]; seq(130, t => { const a = Math.PI / 2 - t * TAU * 2.25, r = .48 * (1 - t * .86); o.push([.5 + r * Math.cos(a), -.48 + r * Math.sin(a)]); }); return o.concat(o.slice(1).reverse(), [[1, 0]]); },
    loops: () => seq(150, t => { const a = t * TAU * 3; return [t + .5 * t * (1 - t) * .0 - .1 * Math.sin(a), -.36 * (1 - Math.cos(a))]; })
  };
  /* 12/22 Richard：「想要有特色一點」→ 每個主題有自己認得出來的圖，加一個彩色重點（DOT：畫在線上的一顆實心點，[x, y, 半徑]，半徑以圖高為 1） */
  Object.assign(A, { orbit: 1.7, cone: 1, limit: 1.9, tangent: 1.45, atom: 1.05, field: 1.5, step: 1.7, pendulum: 1.05, incline: 1.5, grid: 1, net: 1.1, array: 2.1, code: 1.65, dna: 2, globe: 1, bell: 1.8, rise: 1.4, note: .95, pencil: 1.7, chip: 1.12, prism: 1.75, flame: .8, trans: 1, opamp: 1.5, temple: 1.4, leaf: 1.2, star: 1.05, gear: 1.05, moon: 1.5 });
  const DOT = { orbit: [.873, -.747, .075], cone: [.5, -.5, .06], limit: [.5, -.5, .06], tangent: [.32, -.6, .06], atom: [.5, -.5, .085], field: [.5, -.5, .065], step: [.345, -.94, .055], pendulum: [.8, -.29, .1], wave: [.5, -.8, .06], bounce: [.22, -.98, .07], integral: null, tree: [.5, -.88, .06], bell: [.5, -.97, .06], rise: [.93, -.93, .06], net: [.5, -.98, .065], prism: [.03, -.3, .05], globe: [.66, -.66, .055], star: [.5, -.445, .07], peaks: [.8, -.88, .07], pulse: [.52, -.98, .055], dna: [.5, -.5, .06], moon: [.72, -.72, .06], trans: [.36, -.5, .06], opamp: [.93, -.5, .055], chip: [.5, -.5, .085], array: [.875, -.25, .075], grid: [.5, -.48, .085], note: [.75, -.14, .09], gear: [.5, -.5, .09], flame: [.5, -.2, .08], incline: [.433, -.49, .07], leaf: [.5, -.5, .055], talk: [.5, -.58, .06], logic: [.56, -.72, .055], circuit: [.08, -.36, .06] };
  const el2 = (cx, cy, rx, ry, rot, asp, a0, a1, n = 60) => seq(n, t => { const a = mix(a0, a1, t), x = rx * Math.cos(a), y = ry * Math.sin(a), c = Math.cos(rot), s = Math.sin(rot); return [cx + (x * c - y * s) / asp, cy + x * s + y * c]; });
  const line = (...p) => p, rev = q => q.slice().reverse(), Q = Math.PI / 2;
  Object.assign(G, {
    /* 橢圓軌道，太陽在焦點，行星（彩色）和太陽之間連一條線 */
    orbit: () => { const q = A.orbit, f = a => el2(.5, -.5, .8, .5, 0, q, Q, a, 80), pa = -.516, s = [.3, -.5], P = el2(.5, -.5, .8, .5, 0, q, pa, pa, 1)[0], d = Math.atan2(P[1] - s[1], (P[0] - s[0]) * q), e = [s[0] + .15 * Math.cos(d) / q, s[1] + .15 * Math.sin(d)];
      return [[0, 0], [.5, 0]].concat(f(pa), [e], el2(s[0], s[1], .15, .15, 0, q, d, d - TAU, 40), [P], el2(.5, -.5, .8, .5, 0, q, pa, Q - TAU, 60), [[1, 0]]); },
    /* 光錐：過去和未來在「現在」相接 */
    cone: () => [[0, 0], [.5, 0]].concat(el2(.5, -.13, .42, .13, 0, 1, Q, Q + TAU + Q), [[.92, -.87]], el2(.5, -.87, .42, .13, 0, 1, 0, TAU + Math.PI), [[.92, -.13]], el2(.5, -.13, .42, .13, 0, 1, 0, Q, 16), [[1, 0]]),
    /* 兩邊都往同一點收斂 */
    limit: () => [[0, 0]].concat(seq(180, t => { const x = t * 2 - 1, u = Math.abs(x), k = Math.min(1, (1 - u) * 9); return [t, -.5 * k - .5 * u ** 1.15 * k * Math.cos(u ** .62 * TAU * 2.9 + 1.5) * (u < .02 ? 0 : 1)]; }), [[1, 0]]),
    /* 曲線上一點的切線 */
    tangent: () => { const f = x => -.9 * Math.sin(Math.PI * x) ** 1.35, c = seq(60, t => { const x = mix(0, 1, t); return [x, Math.min(0, f(x))]; }), k = c.findIndex(p => p[0] >= .32), y = f(.32), m = (f(.321) - f(.319)) / .002; DOT.tangent[1] = y; const L = x => [x, y + m * (x - .32)]; return [[0, 0]].concat(c.slice(0, k), [[.32, y], L(.12), L(.46), [.32, y]], c.slice(k), [[1, 0]]); },
    atom: () => { const q = A.atom, E = (r, a, b, n) => el2(.5, -.5, .5, .19, r, q, a, b, n), at = (r, w) => { let g = 0, m = 9; for (let i = 0; i < 720; i++) { const a = i / 720 * TAU, p = E(r, a, a, 1)[0], d = Math.hypot((p[0] - w[0]) * q, p[1] - w[1]); if (d < m) { m = d; g = a; } } return g; };
      const v = (a, b) => E(Q, a, b), p1 = v(.55, .55)[0], a1 = at(Q + TAU / 6, p1), p2 = v(-.55 + TAU, -.55 + TAU)[0], a2 = at(Q - TAU / 6, p2); return [[0, 0], [.5, 0]].concat(v(0, .55), E(Q + TAU / 6, a1, a1 + TAU, 70), v(.55, TAU - .55), E(Q - TAU / 6, a2, a2 + TAU, 70), v(TAU - .55, TAU), [[1, 0]]); },
    /* 磁場線：左右各三圈 */
    field: () => { const q = A.field, o = [[0, 0], [.5, 0], [.5, -.5]]; [.25, .46, .74].forEach(r => [1, -1].forEach(d => seq(50, t => { const a = Math.PI * t, k = r * Math.sin(a) ** 2; o.push([.5 + d * k * Math.sin(a) / q, -.5 + k * Math.cos(a) * 1.24]); }))); return o.concat([[.5, 0], [1, 0]]); },
    /* 階躍響應：衝過頭再穩定 */
    step: () => { const f = t => -.62 * (1 - Math.exp(-3.4 * t) * Math.cos(t * 15)); let m = 0; const c = seq(120, t => { const y = f(t); if (y < m) { m = y; DOT.step[0] = .14 + .76 * t; DOT.step[1] = y; } return [.14 + .76 * t, y]; }); return [[0, 0], [.14, 0]].concat(c, [[.96, -.62], [.96, 0], [1, 0]]); },
    pendulum: () => { const q = A.pendulum, o = [.42, -.97], b = [.8, -.29], d = Math.atan2(b[1] - o[1], (b[0] - o[0]) * q), r = Math.hypot((b[0] - o[0]) * q, b[1] - o[1]), sw = (a, z) => seq(24, t => { const g = mix(a, z, t); return [o[0] + r * Math.cos(g) / q, o[1] + r * Math.sin(g)]; });
      return [[0, 0], [.06, 0], [.06, -.97], o, [.74, -.97], o].concat(sw(d, d), sw(d, Math.PI - d), sw(Math.PI - d, d), el2(b[0], b[1], .1, .1, 0, q, 0, TAU), [[.8 + .1 / q, 0], [1, 0]]); },
    incline: () => { const q = A.incline, g = Math.atan(.62), P = (d, h) => [.06 + (d * Math.cos(g) - h * Math.sin(g)) / q, -(d * Math.sin(g) + h * Math.cos(g))], L = .86 * q / Math.cos(g), T = P(L, 0); return [[0, 0], [.06, 0], P(.52, 0), P(.52, .32), P(.9, .32), P(.9, 0), P(.52, 0), P(.9, 0), T, [T[0], 0], [.06, 0], [1, 0]]; },
    grid: () => [[0, 0], [.02, 0], [.02, -.96], [.34, -.96], [.34, 0], [.66, 0], [.66, -.96], [.98, -.96], [.98, 0], [.98, -.32], [.02, -.32], [.02, -.64], [.98, -.64], [.98, -.96], [.02, -.96], [.02, 0], [1, 0]],
    net: () => { const q = A.net, n = [[.5, -.98], [.95, -.62], [.78, -.04], [.22, -.04], [.05, -.62]], o = [0, 1, 2, 3, 4, 0, 2, 4, 1, 3]; return [[0, 0], [.22, -.04]].concat([3, 0, 2, 4, 1, 3, 4, 0, 1, 2].map(i => n[i]), [[1, 0]]); },
    array: () => { const o = [[0, 0]]; for (let i = 0; i < 4; i++) { const x = i / 4; o.push([x, 0], [x, -.5], [x + .25, -.5], [x + .25, 0], [x, 0], [x + .25, 0]); if (i === 0) o.splice(o.length - 4, 0); } const P = poly([[1, 0], [1, -.5], [.875, -.5]], .001); const h = seq(24, t => [.875 - .5 * t, -.5 - .46 * Math.sin(Math.PI * t)]); return o.concat(P, h, [[.375 + .035, -.62], [.375, -.5], [.375 - .03, -.63], [.375, -.5]], rev(h), rev(P)); },
    code: () => poly([[0, 0], [.16, 0], [.3, -.16], [.03, -.5], [.3, -.84], [.03, -.5], [.3, -.16], [.42, 0], [.6, -.98], [.42, 0], [.7, -.16], [.97, -.5], [.7, -.84], [.97, -.5], [.7, -.16], [.84, 0], [1, 0]], .01),
    dna: () => { const f = (t, d) => [t, -.5 + d * .44 * Math.cos(t * TAU * 1.5)], o = [[0, 0]]; seq(90, t => o.push(f(t, 1))); const b = []; for (let i = 90; i >= 0; i--) { const t = i / 90; b.push(f(t, -1)); if ([8, 15, 22, 38, 45, 52, 68, 75, 82].includes(i)) b.push(f(t, 1), f(t, -1)); } return o.concat(b, seq(90, t => f(t, -1)), [[1, 0]]); },
    globe: () => { const v = (rx, a, b) => el2(.5, -.5, rx, .5, 0, 1, a, b); return [[0, 0], [.5, 0]].concat(v(.5, Q, Q + TAU), v(.22, Q, Q + TAU), [[.5, 0], [.5, -1], [.5, -.5], [1, -.5], [0, -.5], [.5, -.5], [.5, 0], [1, 0]]); },
    bell: () => { const f = t => -.97 * (Math.exp(-(((t - .5) / .17) ** 2) / 2) - .013) / .987, o = []; seq(100, t => { o.push([t, Math.min(0, f(t))]); if (Math.abs(t - .33) < .004 || Math.abs(t - .67) < .004) o.push([t, 0], [t, f(t)]); }); return o; },
    rise: () => [[0, 0]].concat(poly([[.05, 0], [.05, -.28], [.2, -.28], [.2, 0], [.29, 0], [.29, -.46], [.44, -.46], [.44, 0], [.53, 0], [.53, -.38], [.68, -.38], [.68, 0], [.77, 0], [.77, -.7], [.93, -.7], [.93, -.93], [.93, 0], [1, 0]], .008)),
    note: () => { const q = A.note, h = x => el2(x, -.14, .17, .12, -.35, q, 0, TAU, 40); const a = h(.27), b = h(.75); return [[0, 0], [.27, -.02]].concat(rev(h(.27)).slice(18), rev(h(.27)), [[a[0][0], -.82], [b[0][0], -.98], [b[0][0], -.78], [a[0][0], -.62], [a[0][0], -.82], [b[0][0], -.98], b[0]], h(.75), h(.75).slice(0, 12), [[.8, 0], [1, 0]]); },
    pencil: () => { const u = [Math.cos(.62), Math.sin(.62)], q = A.pencil, P = (d, h) => [.1 + (d * u[0] - h * u[1]) / q, -(d * u[1] + h * u[0])]; return [[0, 0], [.1, 0]].concat(poly([P(0, 0), P(.24, .11), P(1.3, .11), P(1.42, .11), P(1.42, -.11), P(1.3, -.11), P(1.3, .11), P(1.3, -.11), P(.24, -.11), P(.24, .11), P(.24, -.11), P(0, 0)], .004), seq(50, t => [.1 + .9 * t, -.05 * Math.sin(t * TAU * 3) * (1 - t) * Math.min(1, t * 6)])); },
    chip: () => { const o = [[0, 0], [.2, 0], [.2, -.16]], q = A.chip, a = .16, b = .84, pin = (x, y, dx, dy) => o.push([x, y], [x + dx, y + dy], [x, y]); o.length = 0; o.push([0, 0], [.32, 0], [.32, -a]); [.5, .68].forEach(x => pin(x, -a, 0, .13)); o.push([b, -a]); [.32, .5, .68].forEach(y => pin(b, -y, .13, 0)); o.push([b, -b]); [.68, .5, .32].forEach(x => pin(x, -b, 0, -.13)); o.push([a, -b]); [.68, .5, .32].forEach(y => pin(a, -y, -.13, 0)); o.push([a, -a], [.32, -a], [.32, 0], [1, 0]); return o; },
    /* 三稜鏡：一道光進去，散成好幾道 */
    prism: () => { const e = [.67, -.4], i = [.35, -.46]; return [[0, 0], [.2, 0], i, [.03, -.3], i, e, [.99, -.46], e, [.99, -.32], e, [.99, -.18], e, i, [.5, -.92], [.8, 0], [.2, 0], [1, 0]]; },
    flame: () => [[0, 0], [.5, 0]].concat(spline([[.5, 0], [.2, -.1], [.1, -.36], [.27, -.6], [.36, -.5], [.44, -.78], [.58, -1], [.62, -.74], [.82, -.54], [.88, -.3], [.76, -.08], [.5, 0], [.35, -.12], [.4, -.3], [.53, -.46], [.64, -.26], [.62, -.09], [.5, 0]]), [[1, 0]]),
    trans: () => { const c = (a, b) => el2(.5, -.5, .4, .4, 0, 1, a, b); return [[0, 0], [.64, 0], [.64, -.125]].concat(c(1.21, 1.21 - TAU), [[.64, -.3], [.36, -.42], [.36, -.26], [.36, -.5], [0, -.5], [.36, -.5], [.36, -.74], [.36, -.58], [.64, -.7], [.64, -1], [.64, -.7], [.36, -.58], [.36, -.42], [.64, -.3], [.53, -.29], [.64, -.3], [.57, -.38], [.64, -.3], [.64, 0], [1, 0]]); },
    opamp: () => poly([[0, 0], [.2, 0], [.2, -.3], [.05, -.3], [.2, -.3], [.2, -.7], [.05, -.7], [.2, -.7], [.2, -.96], [.8, -.5], [.93, -.5], [.93, 0], [.93, -.5], [.8, -.5], [.2, -.04], [.2, 0], [1, 0]], .001),
    temple: () => { const roof = (y, w, h) => [[.5 - w * .55, y], [.5 - w, y + .02], [.5 - w * 1.05, y - .05]].concat(spline([[.5 - w * 1.05, y - .05], [.5 - w * .6, y - h * .5], [.5 - w * .42, y - h]]), spline([[.5 + w * .42, y - h], [.5 + w * .6, y - h * .5], [.5 + w * 1.05, y - .05]]), [[.5 + w, y + .02], [.5 + w * .55, y]]);
      return [[0, 0], [.2, 0], [.2, -.32]].concat(roof(-.32, .44, .2), [[.2, -.32], [.32, -.32], [.32, -.52], [.32, -.68]], (() => { const r = roof(-.68, .3, .24), k = r.findIndex(p => p[0] > .5); return [...r.slice(0, k), [.5, -.92], [.5, -1], [.5, -.92], ...r.slice(k)]; })(), [[.68, -.68], [.68, -.32], [.8, -.32], [.8, 0], [.6, 0], [.6, -.2], [.4, -.2], [.4, 0], [1, 0]]); },
    leaf: () => { const t = [.92, -.96], b = [.2, -.12], up = spline([b, [.12, -.5], [.42, -.86], t]), dn = spline([t, [.88, -.5], [.62, -.12], b]); const o = [[0, 0], [.1, 0], b].concat(up, dn); [.25, .45, .65].forEach(k => { const m = [mix(b[0], t[0], k), mix(b[1], t[1], k)], u = up[Math.floor(up.length * (k + .1))], d = dn[Math.floor(dn.length * (1 - k - .1))]; o.push(m, u, m, d, m); }); return o.concat([t, b, [.1, 0], [1, 0]]); },
    star: () => { const q = A.star, v = Array.from({ length: 11 }, (_, i) => { const r = i % 2 ? .22 : .55, a = Q + TAU * (i + 1) / 10; return [.5 + r * Math.cos(a) / q, -.445 + r * Math.sin(a)]; }); return [[0, 0]].concat(v, [[1, 0]]); },
    gear: () => { const q = A.gear, o = [[0, 0], [.5, 0]], n = 9; for (let i = 0; i < n; i++) [[-.5, .5], [.17, .5], [.27, .38], [.73, .38]].forEach(([k, r], j) => { const a = Q + TAU * (i + (j ? k : -.17)) / n; o.push([.5 + r * Math.cos(a) / q, -.5 + r * Math.sin(a)]); }); const e = [.5, 0]; return o.concat([[.5 + .5 * Math.cos(Q - TAU * .17 / n) / q, -.5 + .5 * Math.sin(Q - TAU * .17 / n)], e, [.5, -.31]], el2(.5, -.5, .19, .19, 0, q, Q, Q + TAU, 40), [e, [1, 0]]); },
    /* 月亮和江上的波 */
    moon: () => { const q = A.moon, w = (a, b) => seq(30, t => [mix(a, b, t), -.05 * (1 - Math.cos(t * TAU * 2))]), O = (a, b) => el2(.5, -.5, .48, .48, 0, q, a, b); return [[0, 0]].concat(w(0, .34), [[.5, 0]], O(Q, Math.PI / 3), el2(.5 + .3 / q, -.5, .42, .42, 0, q, 1.713, 4.57), O(-Math.PI / 3, Q - TAU), [[.66, 0]], w(.66, 1)); }
  });
  /* 首頁推薦題用的：燈泡、一杯汽水、心臟 */
  Object.assign(A, { bulb: .84, soda: .84, heart: 1.12 }); Object.assign(DOT, { bulb: [.5, -.6, .075], soda: [.4, -.86, .05], heart: [.5, -.62, .055] });
  Object.assign(G, {
    bulb: () => { const q = A.bulb, X = (u, y) => [.5 + u / q, y], a = .37 * TAU, g = el2(.5, -.62, .37, .37, 0, q, a, Q - (a - Q) + TAU, 70);
      return [[0, 0]].concat(poly([X(-.09, 0), X(-.15, -.06), X(.15, -.06), X(.15, -.13), X(-.15, -.13), X(-.15, -.2)], .012), g, poly([X(.15, -.2), X(-.15, -.2), X(-.06, -.2), X(-.13, -.56), X(-.065, -.64), X(0, -.54), X(.065, -.64), X(.13, -.56), X(.06, -.2), X(.15, -.2), X(.15, -.06), X(.09, 0)], .012), [[1, 0]]); },
    /* 杯子、水面、吸管，和一串往上冒的泡泡 */
    soda: () => { const q = A.soda, X = (u, y) => [.5 + u / q, y], w = y => .23 - y * .12, up = spline([X(-.02, 0), X(-.1, -.14), X(-.04, -.28), X(-.11, -.42), X(-.08, -.6)]), b = (u, y, k) => el2(.5 + u / q, y, k, k, 0, q, Q, Q + TAU, 24), o = [[0, 0], X(-.02, 0)];
      up.forEach((p, i) => { o.push(p); if (i === 14) o.push(...b(-.1, -.14 - .045, .045)); if (i === 28) o.push(...b(-.04, -.28 - .035, .035)); if (i === 42) o.push(...b(-.11, -.42 - .055, .055)); });
      return o.concat(rev(up), [X(-w(0), 0), X(-w(-.76), -.76), X(-w(-.6), -.6)], seq(40, t => X(mix(-w(-.6), w(-.6), t), -.6 - .022 * Math.sin(t * TAU * 2))), [X(w(-.76), -.76), X(w(0), 0), X(-.02, 0), X(.06, 0), X(.2, -.98), X(.37, -1), X(.2, -.98), X(.06, 0), [1, 0]]); },
    /* 心的輪廓，中間一下心跳 */
    heart: () => { const q = A.heart, h = seq(120, t => { const a = Math.PI - t * TAU, s = Math.sin(a), y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [.5 + s ** 3 * .53 / q * -1, -(y + 17) / 29.2]; }), k = h.findIndex(p => p[1] <= -.45), L = h[k], R = 1 - L[0], m = poly([L, [.33, L[1]], [.38, -.55], [.43, L[1]], [.5, -.63], [.57, -.24], [.63, L[1]], [R, L[1]]], .012);
      return [[0, 0]].concat(h.slice(0, k + 1), m, rev(m), h.slice(k), [[1, 0]]); }
  });
  /* 先看主題名稱、再看科目；越具體的排越前面 */
  const KW = [['bulb', /燈泡|電池/], ['soda', /汽水|氣泡|碳酸飲料/], ['heart', /心臟/], ['cone', /相對論|時空|光錐|勞侖茲|黑洞|時間膨脹/], ['orbit', /行星|太陽|軌道|公轉|克卜勒|衛星|萬有引力|天體|月球|天文|進動/], ['star', /恆星|星座|銀河|宇宙|星/], ['limit', /羅必達|極限|收斂|發散|級數|泰勒|數列|連續/], ['tangent', /導數|微分(?!方程)|切線|斜率|變化率|連鎖律|極值/], ['integral', /積分|面積|黎曼|微積分/],
    ['tree', /樹|走訪|BST|heap|堆積|遞迴|族譜/i], ['net', /圖論|網路|最短路|DFS|BFS|社群|人工智慧|神經網路|機器學習/i], ['array', /陣列|串列|堆疊|佇列|排序|搜尋|資料結構|指標|記憶體/], ['chip', /計算機|計概|處理器|處理機|CPU|晶片|組合語言|作業系統|暫存器/i], ['logic', /邏輯|布林|正反器|閘|VHDL|位元|二進位|時序|計數器|卡諾/i], ['code', /程式|python|java|C\+\+|迴圈|函式|演算法|code|軟體|網頁/i],
    ['trans', /電晶體|BJT|MOS|FET|二極體|半導體/i], ['opamp', /放大器|運算放大|OPA/i], ['field', /磁|電場|電磁|馬克士威|馬達|線圈|感應/], ['circuit', /電路|電阻|電容|電感|歐姆|克希荷夫|電子|電流|電壓|戴維寧|RC|RL/i], ['step', /自控|控制|PID|回授|響應|穩定|轉移函數/i], ['prism', /光學|折射|反射|透鏡|三稜鏡|色散|光/], ['pendulum', /單擺|擺|簡諧|週期/], ['atom', /原子|量子|核|電子組態|粒子/],
    ['bell', /機率|統計|常態|分布|期望值|標準差|抽樣/], ['grid', /矩陣|行列式|高斯消去|特徵值|線性代數|線代/], ['cube', /向量|空間|立體|幾何|體積|方塊/], ['wave', /波|聲|振|三角|頻率|訊號|傅立葉|拉普拉斯/], ['incline', /斜面|摩擦|牛頓|靜力|力學|力矩|受力/], ['gear', /機械|齒輪|引擎|轉動|扭力|工程/], ['flame', /熱|溫度|燃燒|熵|火/], ['bounce', /物理|拋|球|重力|動量|能量|運動|速度|碰撞/],
    ['leaf', /植物|光合|生態|葉|環境/], ['dna', /基因|DNA|遺傳|生物|演化|蛋白/i], ['pulse', /心|血|細胞|醫|神經|人體|健康/], ['flask', /化|酸|鹼|分子|反應|溶液|莫耳/], ['peaks', /山|板塊|地形|地質|火山/], ['globe', /地理|地圖|世界|氣候|洋|國家|河/], ['temple', /歷史|朝|古蹟|戰爭|左傳|重耳|燭之武|史記|三國|文化/], ['moon', /詩|詞|竹枝|散文|李白|杜甫|蘇軾|賦/], ['book', /國文|文學|古文|閱讀|小說|作文/],
    ['talk', /英文|英語|日文|單字|文法|會話|語言|發音|韓文|西班牙/], ['rise', /經濟|會計|股|投資|金融|商|行銷|管理/], ['note', /音樂|樂理|和弦|吉他|鋼琴/], ['pencil', /素描|美術|畫|設計|繪/]];
  const ANY = ['loops', 'spiral', 'star', 'cube', 'bounce'], hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const hits = s => KW.filter(k => k[1].test(s)).map(k => k[0]);
  /* 同一頁不重複：撞圖就用下一個符合的，都沒有才從通用圖形挑 */
  const kindFor = (name, sub, used) => { const c = hits(name).concat(hits(sub || '')), h = hash(name); const any = ANY.map((_, i) => ANY[(i + h) % ANY.length]); return c.concat(any).find(k => !used.has(k)) || c[0] || any[0]; };

  /* ---------- 樣式 ---------- */
  const css = el('style', 'ntLineCss');
  css.textContent = `
  body{--ln:#e5533d}body[data-theme=ntd]{--ln:#dca63c}html[data-u2look]{--ln:var(--u2acc,#e5533d)}html[data-u2look] body{--ln:var(--u2acc,#e5533d)}
  html.ln body #u2Aur,html.ln body #idleSvg,html.ln body #v15hello,html.ln body #chips,html.ln body #agModes,html.ln body #uxHand{display:none!important}
  #lnCv{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:4;pointer-events:none}
  #lnHome{position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .3s ease,visibility 0s linear .3s;color:var(--ink,#111)}
  #lnHome.on{opacity:1;visibility:visible;transition:opacity .6s ease .15s}
  #lnSp{position:absolute;left:-5.5px;top:-5.5px;width:11px;height:11px;border-radius:50%;background:var(--ln);transform:scale(0);will-change:transform}
  #lnHome h1{position:absolute;margin:0;font-weight:600;letter-spacing:-.01em;line-height:1.15;text-wrap:balance}
  .lnG{all:unset;box-sizing:border-box;position:absolute;pointer-events:none;cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent;border-radius:20px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;opacity:0;translate:0 6px;transition:opacity .5s ease,translate .5s cubic-bezier(.2,.8,.2,1)}
  #lnHome.on .lnG{pointer-events:auto}
  html body #lnHome#lnHome .lnG,html body.ux #lnHome#lnHome .lnG.uxHov,html body #lnRt#lnRt button,html body.ux #lnRt#lnRt button.uxHov{background:none!important;box-shadow:none!important;scale:none}
  #lnHome.ask{opacity:1;visibility:visible}#lnHome.ask .lnG{opacity:0!important;pointer-events:none!important}
  html.ln body.v15m #triThink{translate:0 -22px}
  html.ln body.v15m:not(.v15land) #triThink#triThink{left:50%!important}   /* 手機直拿：跟問題和圖一樣置中，不跟著偏右的麥克風 */
  html.ln #triThink#triThink{white-space:nowrap}html.ln body.v15m.v15land #triThink#triThink{left:50%!important;right:auto;top:calc(env(safe-area-inset-top,0px) + 12px)!important;bottom:auto!important;translate:none}   /* 手機橫拿：放最上面正中，兩側是膠囊和按鍵，中間一直是空的，不蓋到圖卡 */
  .lnG.in{opacity:1;translate:0 0}
  .lnG b,.lnG span{flex:none}.lnG.one b{-webkit-line-clamp:1;word-break:break-all}   /* 課名太長：窄畫面一行加「…」，寬畫面最多兩行，不再被壓成半行 */
  .lnG b{font-size:17px;font-weight:500;line-height:1.35;max-width:94%;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;transition:color .2s}
  .lnG span{font-size:13px;line-height:1.5;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
  .lnG:has(u) span{display:flex;align-items:center;gap:8px;overflow:visible;opacity:1;margin-top:3px}.lnG span i{font-style:normal;overflow:hidden;text-overflow:ellipsis;min-width:0}.lnG:has(u) span i{opacity:.72}
  .lnG u{position:relative;flex:none;text-decoration:none;font-size:13px;font-weight:600;line-height:26px;padding:0 11px;border-radius:13px;background:color-mix(in srgb,var(--ln) 14%,transparent);color:var(--ink,#111)}.lnG u::after{content:"";position:absolute;inset:-9px -10px}
  .lnG:focus-visible,.lnG u:focus-visible{outline:2px solid var(--ln);outline-offset:2px}
  html.lnS body :is(#rail,#inkBar,#cvBar,#ntq,#v15mute,#v15depth,#mxVidBtn,#dock,#mxKb,#mxMicP,#v15bar,#v15kb,#gst,#uxHand,#nttBtn){opacity:0!important;pointer-events:none!important;transition:opacity .5s ease!important}
  html.lnS body :is(#v15kb,#v15bar,#rail,#cvBar,#inkBar) :is(button,textarea,input,select,label,#agPlus,.v15subj),html.lnZ body #v15kb :is(button,textarea,input,select,label,#agPlus,.v15subj){pointer-events:none!important}   /* 裡面的鍵自己開了 auto：看不見的「＋」會蓋在「看不懂」上面，按了變成開選單。不可寫成 *：html 的 class 一變，整頁每個元件都會重算 */
  html.lnS body #dock>:is(#vbtn,#hint,.mxVoice),html.lnS body #v15kb .v15subj{pointer-events:none!important}
  html.ln #sbOutline{visibility:hidden}html.lnRaw #sbOutline{visibility:visible}
  #lnRt{position:fixed;z-index:6;height:30px;display:none;align-items:center;gap:8px;box-sizing:border-box;padding:0 14px;color:var(--ink,#111);font-size:13px;white-space:nowrap}
  #lnRt.on{display:flex;animation:lnRtI .45s .24s ease-out backwards}@keyframes lnRtI{from{opacity:0;translate:-10px 0}}   /* 等圖卡的標題先往下讓開才淡進來，不然兩行字疊在一起一瞬間 */
  #lnRt button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:7px;height:44px;margin:-7px 0;cursor:pointer;opacity:.7;transition:opacity .25s;min-width:0;flex:0 1 auto;-webkit-tap-highlight-color:transparent}
  #lnRt button:hover,#lnRt button.now{opacity:1}#lnRt button.now{font-weight:600;flex-shrink:0}
  @media(min-width:560px){#lnRt button{height:42px;margin-block:-2px -10px;padding-bottom:8px}}   /* 平板：按得到的範圍往下長，不伸到左上切換列底下 */
  #lnRt button i{flex:none;width:9px;height:9px;border-radius:50%;box-sizing:border-box;border:1.5px solid currentColor;transition:all .4s}
  #lnRt button.did i{background:currentColor}#lnRt button.now i{width:9px;height:9px;border-color:var(--ln);background:var(--ln)}
  #lnRt button s{text-decoration:none;overflow:hidden;text-overflow:ellipsis}
  #lnRt u{pointer-events:none;flex:1 1 12px;min-width:8px;height:1px;background:currentColor;opacity:.2}#lnRt u.did{opacity:.7}
  #lnRt.same button.now s{display:none}#lnRt.same button.now{padding:0 6px;margin-inline:-6px}body.v15m #lnRt button:not(.now) s{display:none}#lnRt.few button:not(.now) s{display:none}#lnRt.few button:not(.now){flex:none;padding:0 6px;margin-inline:-6px}
  body.v15m #lnRt button:not(.now),#lnRt.few button:not(.now){position:relative}body.v15m #lnRt button:not(.now)::after,#lnRt.few button:not(.now)::after{content:"";position:absolute;inset:0 -18px}   /* 只剩圓點時，手指按得到的範圍左右各多 18，寬 45 */
    /* 每站只剩一兩個字時不如不寫：只留點，寫出現在這一站 */
  #lnRt button:focus-visible{outline:none}#lnRt button:focus-visible i{outline:2px solid var(--ln);outline-offset:3px}   /* 只剩圓點時按鍵又窄又高，外框要圈在圓點上 */
  #lnAct button:focus-visible,#lnBack:focus-visible{outline:2px solid var(--ln);outline-offset:2px;border-radius:10px}
  /* 上課時「家教模式」縮成只有圖示，把左邊的線讓給節點 */
  html.ln body #nttBtn#nttBtn{height:44px;border-radius:22px}html.ln body:not(.v15m):not(.u2home) #nttBtn{width:44px!important;padding:0 13px!important}
  /* 窄畫面（並排、手機）上課時，上面那排是路線：家教模式收進「更多」，不要蓋在路線上 */
  /* 並排：左上是外框的切換列、中間是標題，家教模式放左下角 */
  html.ln.u2shell body.v15m.u2home #nttBtn#nttBtn{left:16px!important;top:auto!important;bottom:calc(env(safe-area-inset-bottom,0px) + 28px)!important;translate:none}html.ln.u2shell body.v15m.u2home.agnv #nttBtn#nttBtn{opacity:0!important;pointer-events:none!important}
  html.ln.lnNtUp body.quiet.quiet.u2home:not(.agnv) #nttBtn#nttBtn#nttBtn{left:16px!important;top:var(--lnNy)!important;bottom:auto!important;translate:none}
  html.lnPq body.v15m.quiet:not(.agnv) #qPanel#qPanel#qPanel{opacity:1!important}   /* 老師講話時整塊變淡，看起來像不能按 */
  html.lnPq body.v15m.quiet:not(.agnv) #qPanel#qPanel#qPanel:not(.moved){bottom:calc(var(--v15sb,0px) + 14px)!important}
  html.lnPq body.v15m.quiet:not(.agnv) #v15kb#v15kb#v15kb{left:var(--lnPx)!important;top:var(--lnPy)!important;right:auto!important;bottom:auto!important;width:44px!important;height:44px!important;min-height:0!important;padding:0!important;translate:none!important;transform:none!important;background:none!important;border:0!important;box-shadow:none!important}
  html.lnPq body.v15m.quiet:not(.agnv) #v15kb#v15kb#v15kb#v15kb #agPlus#agPlus#agPlus{width:44px!important;height:44px!important;max-width:44px!important;max-height:44px!important;margin:0!important}
  html.ln body #cvBar#cvBar{opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 「對話」收進右上角「⋯」（more.js），主畫面不放 */
  html.ln body:not(.v15m):not(.u2home) #nttBtn#nttBtn{left:12px;top:calc(var(--lnCy,var(--lnLY,0px)) - var(--lnCo,66px));bottom:auto}html.ln body.u2home:not(.v15m) #nttBtn{bottom:calc(env(safe-area-inset-bottom,0px) + 73px)}   /* 左側欄：由下往上是家教鍵、剛才的圖，都在底下那條線的上方（位置在 knots()） */
  html.ln.lnTwo body:not(.v15m):not(.u2home) #nttBtn#nttBtn{left:12px}   /* 上課中右邊多一顆一樣大的「下課」：兩顆的左右緣剛好對齊上面那張縮圖卡（12～108px） */
  html.ln body.v15m:not(.u2home) #nttBtn{opacity:0!important;pointer-events:none!important}
  /* 回看：線的左邊一張小卡（上一張圖的縮圖＋張數），點開是一排縮圖 */
  #lnRc{all:unset;box-sizing:border-box;position:fixed;z-index:21;height:44px;padding:0 14px 0 5px;border-radius:15px;display:none;align-items:center;gap:10px;cursor:pointer;font-size:15px;font-weight:600;white-space:nowrap;background:var(--pane,#fff);color:var(--ink,#111);box-shadow:0 0 0 1px var(--line,rgba(127,127,127,.25)),0 6px 16px -8px rgba(0,0,0,.3);-webkit-tap-highlight-color:transparent;transition:scale .15s,opacity .3s}
  html.ln body:not(.v15m) #lnRc{width:96px;height:84px;padding:5px;flex-direction:column;gap:4px;font-size:12px;border-radius:16px}html.ln body:not(.v15m) #lnRc .lnPic{width:86px;height:52px;border-radius:12px}#lnRc s{display:none}
  #lnRc.on{display:flex}#lnRc:focus-visible,.lnTh:focus-visible{outline:2px solid var(--ln);outline-offset:2px}
  #lnRc em{font-style:normal;font-weight:500;opacity:.6;font-variant-numeric:tabular-nums}
  .lnPic{position:relative;overflow:hidden;display:block;flex:none;border-radius:10px;background:var(--pane,#fff);box-shadow:inset 0 0 0 1px var(--line,rgba(127,127,127,.25))}
  .lnPic iframe{color-scheme:light;position:absolute;left:0;top:0;border:0;transform-origin:0 0;pointer-events:none}
  #lnRc .lnPic{width:54px;height:34px}#lnRc .lnPic::after,.lnTh .lnPic::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px var(--line,rgba(127,127,127,.25))}
  /* 「對話」從右上角「⋯」下面打開 */
  html.ln body.ui2.ui2:not(.v15m) #cvPanel#cvPanel{top:66px!important;bottom:auto!important;right:76px!important;width:min(380px,calc(100vw - 100px));max-height:min(560px,calc(100dvh - 96px))!important;z-index:24;transform:translateY(-10px) scale(.96);transform-origin:100% 0}
  html.ln body.ui2.ui2:not(.v15m) #cvPanel#cvPanel.show{transform:none}
  html.ln #cvPanel #cvAll{display:none!important}html.ln #cvList:not(:has(.cvi.on)) .cvi:last-child .a{display:block}   /* 「全覽」是舊畫布的鍵，現在按了畫面不會動；最新一則直接打開，一眼看到老師剛才說了什麼 */
  #lnTr{position:fixed;z-index:23;box-sizing:border-box;display:flex;gap:10px;padding:12px;border-radius:22px;overflow-x:auto;overscroll-behavior:contain;scrollbar-width:none;background:var(--pane,#fff);border:1px solid var(--line,rgba(127,127,127,.25));box-shadow:0 18px 40px -18px rgba(0,0,0,.4);opacity:0;visibility:hidden;translate:0 10px;scale:.98;transform-origin:0 100%;transition:opacity .2s ease,translate .3s cubic-bezier(.2,.8,.2,1),scale .3s cubic-bezier(.2,.8,.2,1),visibility 0s linear .2s}
  #lnTr.on{opacity:1;visibility:visible;translate:0 0;scale:1;transition:opacity .2s ease,translate .3s cubic-bezier(.2,.8,.2,1),scale .3s cubic-bezier(.2,.8,.2,1)}#lnTr::-webkit-scrollbar{display:none}
  html.gd #lnTr{background:var(--gdG);border-color:var(--gdE);box-shadow:var(--gdGs);-webkit-backdrop-filter:var(--ntBl,blur(20px) saturate(1.5));backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))}
  .lnTh{all:unset;box-sizing:border-box;flex:none;width:148px;cursor:pointer;color:var(--ink,#111);-webkit-tap-highlight-color:transparent;transition:translate .2s cubic-bezier(.2,.8,.2,1)}
  .lnTh .lnPic{width:148px;height:92px;border-radius:13px;transition:box-shadow .2s}.lnTh span{display:block;margin:7px 2px 0;font-size:13px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lnTh.sel .lnPic::after{box-shadow:inset 0 0 0 2.5px var(--ln)}.lnTh.sel span{font-weight:600}@media(hover:hover){.lnTh:hover{translate:0 -3px}}
  body.v15m #lnRc{width:54px;height:40px;padding:4px;border-radius:13px;font-size:12px}body.v15m #lnRc::after{content:"";position:absolute;inset:-3px}body.v15m #lnRc .lnPic{width:46px;height:32px;border-radius:10px}body.v15m #lnRc em{position:absolute;right:-6px;top:-7px;min-width:20px;height:20px;box-sizing:border-box;padding:0 5px;border-radius:10px;line-height:20px;text-align:center;opacity:1;font-weight:600;background:var(--ink,#111);color:var(--pane,#fff)}
  #lnView{position:fixed;z-index:5;overflow:hidden;opacity:0;visibility:hidden;transition:opacity .22s ease,visibility 0s linear .22s}
  #lnView.on{opacity:1;visibility:visible;transition:opacity .22s ease}
  #lnView iframe{color-scheme:light;position:absolute;border:0;transform-origin:0 0;pointer-events:none}#lnView.on iframe{transition:transform .35s cubic-bezier(.2,.8,.2,1)}
  .lnPill{all:unset;box-sizing:border-box;height:44px;padding:0 20px;border-radius:22px;display:inline-flex;align-items:center;font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap;background:var(--ink,#111);color:var(--pane,#fff);-webkit-tap-highlight-color:transparent;transition:scale .15s}
.lnPill.w{background:var(--pane,#fff);color:var(--ink,#111);box-shadow:inset 0 0 0 1.5px var(--ink,#111)}
  #lnBack{position:fixed;z-index:22;left:50%;translate:-50% 8px;opacity:0;pointer-events:none;transition:opacity .2s,translate .3s cubic-bezier(.2,.8,.2,1),scale .15s}#lnBack.on{opacity:1;translate:-50% 0;pointer-events:auto}
  html.ln body #triThink{background:var(--ink,#111)!important;color:var(--pane,#fff)!important;box-shadow:none!important}html.ln body #triThink i{background:currentColor!important}
  #sbOv{transform-origin:0 0}
  /* 分鏡蓋上來時，底下舊畫板的圖一定要藏起來：紙本、深夜藍、黑板的舞台是透明的，點過舊科目標籤後，那一科以前的圖會從新圖後面透出來（他 12/26 平板照片）。學生的筆跡不藏；用 opacity，舊引擎才量得到大小 */
  html.lnOv #board :is(#cvRegs,#cvLive,#cvFx){opacity:0!important}
  /* 外框的光只留 glow.js 一種（想的時候）；說話、聆聽看底部的線，不再疊正式版那圈細框 */
  html.ln body #v15glow{display:none!important}
  html.lnZt #sbOv#sbOv{background:none!important}html.gdK.lnZt #sbOv#sbOv{mix-blend-mode:lighten}   /* 深色時舞台底是黑的，放大後自成一層，要整層一起融進底色 */
  html.lnZf #sbOv#sbOv{transition:none!important}html.lnZt:not(.lnZf) #sbOv{transition:translate .5s cubic-bezier(.3,.8,.2,1),scale .5s cubic-bezier(.3,.8,.2,1),height .35s!important}
  #lnAct{position:fixed;z-index:22;left:50%;translate:-50% 10px;display:flex;gap:10px;opacity:0;pointer-events:none;transition:opacity .25s,translate .35s cubic-bezier(.2,.8,.2,1)}#lnAct.on{opacity:1;translate:-50% 0;pointer-events:auto}
  html.lnS body #label,html.u2shell.ln body #label{opacity:0!important}
  html.lnZ body :is(#triThink,#v15ph,#upPill,#hint,#cap){opacity:0!important}
  body.v15m:not(.v15land) #lnRc{width:48px;height:34px;padding:3px;border-radius:12px}body.v15m:not(.v15land) #lnRc .lnPic{width:42px;height:28px;border-radius:9px}body.v15m:not(.v15land) #lnRc em{top:-4px;right:-5px;min-width:18px;height:18px;line-height:18px;padding:0 4px;font-size:12px}body.v15m:not(.v15land) #lnRc::before{content:"";position:absolute;inset:-6px -6px -2px -10px}   /* 直拿時在題目卡和線中間，不碰到題目卡 */
  html.lnZ :is(#lnRt,#lnRc,#lnTr){opacity:0;pointer-events:none}#lnRt{transition:opacity .3s}
  /* 12/22 Richard：不必要的拿掉。平常只留要用的，其他收進右上「更多」的選單（more.js，html.lnM＝打開；原本的鍵留著、只是看不到，選單按的就是它們） */
  html.ln body :is(#rail,#ntq,#v15mute,#v15depth){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
  html.ln body :is(#rail,#ntq,#v15mute,#v15depth){transition:opacity .25s ease,visibility .25s!important}
  html.ln body.v15rail #rail{opacity:1!important;visibility:visible!important;pointer-events:auto!important}
  /* 按「＋」時首頁那條線和題目先淡下去，選單才不會切到半行字 */
  html.ln body.u2home :is(#lnHome,#lnCv){transition:opacity .28s ease}html.ln body.u2home.agmenu :is(#lnHome,#lnCv){opacity:.16}
  html.ln body.u2home:not(.v15m) :is(#cvBar,#mxMicP){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
  html.lnMx body :is(#lnHome,#lnRt,#lnMo,#lnGoB,#triThink){--ink:#1d1d1f}html.lnMx.lnMxL body :is(#lnHome,#lnRt,#lnMo,#lnGoB,#triThink){--ink:#f5f5f7}html.lnMx body :is(#lnGoB,#triThink){--pane:var(--u2ink)}
  #lnMo{all:unset;box-sizing:border-box;position:fixed;z-index:29;top:var(--lnMoT,calc(var(--v15st,env(safe-area-inset-top,0px)) + 14px));right:16px;width:44px;height:44px;display:grid;place-items:center;border-radius:22px;color:var(--ink,#111);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:opacity .25s,scale .15s}
#lnMo:focus-visible{outline:2px solid var(--ln);outline-offset:-2px}html.lnS #lnMo{opacity:0;pointer-events:none}
  /* 上課中不想開口時：碰一下畫面，右上「⋯」旁邊就有這兩句 */
  #lnSay{position:fixed;z-index:28;top:calc(var(--v15st,env(safe-area-inset-top,0px)) + 12px);right:68px;display:flex;gap:8px;opacity:0;visibility:hidden;pointer-events:none;translate:0 -6px;transition:opacity .25s,right .32s cubic-bezier(.2,.8,.2,1),translate .35s cubic-bezier(.2,.8,.2,1),visibility 0s .3s}
  #lnSay.on{opacity:1;visibility:visible;pointer-events:auto;translate:0 0;transition:opacity .25s,right .32s cubic-bezier(.2,.8,.2,1),translate .35s cubic-bezier(.2,.8,.2,1),visibility 0s}
  html.ln body:not(.v15land) #lnSay:not(.done){display:none}   /* 上課中的話都搬到線上了（voice-ui.js）；手機橫拿的線貼著畫面底，維持在右上 */
  #lnSay:not(.done) :is(:nth-child(3),:nth-child(4)),#lnSay.done :nth-child(-n+2),#lnSay.done .go,html:not(.lnHd) #lnSay .go,html.lnHd #lnSay:not(.done) .go{display:none!important}#lnSay .go{order:-1}
  #lnSay:has([aria-busy]){opacity:0!important;pointer-events:none!important;transition:opacity .09s!important}   /* 進度由「整理重點中」那顆說，兩顆不要疊在一起 */
  #clovF .lnFx,#clovF:not(.lnAll) .lnFm{display:none!important}
  #lnSay .lnPill{height:44px;padding:0 16px;font-size:15px;border-radius:14px}html:is(.lnS,.lnZ) #lnSay{opacity:0;visibility:hidden;pointer-events:none}
  /* 解題列（提示、下一步、答案）：平板原本固定在底部 96px，正好壓在麥克風後面按不到 → 放到右上「⋯」旁邊，解題時一直都在 */
  html.ln body:not(.v15m) #solveBar#solveBar{left:auto!important;bottom:auto!important;width:auto!important;transform:none!important;top:12px;right:68px;height:44px;z-index:28;gap:10px;padding:0}
  html.ln body:not(.v15m) #solveBar .sbStage{flex:none}
  html.ln #solveBar#solveBar button{height:44px;padding:0 14px;border-radius:14px;font-size:15px;font-weight:600}html.ln #solveBar#solveBar button.sbEnd{width:44px;padding:0}
  @media (max-width:900px){html.ln body:not(.v15m) #solveBar .sbStage,html.ln body.quiet:not(.v15m) #solveBar .sbDots{display:none}}@media (max-width:700px){html.ln body:not(.v15m) #solveBar .sbDots{display:none}}
  html.ln body.v15m:not(.v15land) #solveBar#solveBar{margin-bottom:14px}html.ln body.v15m.v15land #solveBar#solveBar{margin-bottom:12px}html.ln body.v15m #solveBar .sbStage{display:none}html.ln body.v15m #solveBar{justify-content:space-between}
  /* 「整理講義中」：原本蓋在路線和標題上 → 放進最上面那排的空位；解題時不用看 */
  html.ln body #upPill#upPill#upPill{top:calc(var(--v15st,env(safe-area-inset-top,0px)) + 17px)!important;right:70px!important;left:auto!important;max-width:min(340px,calc(100vw - 90px))}html.ln body:not(.v15m) #upPill#upPill{max-width:min(340px,calc(100vw - 380px))}
  html.ln.lnTq.lnTq body #triThink#triThink{left:var(--lnTx)!important;top:var(--lnTy)!important;bottom:auto!important;translate:none!important}html.ln.lnTq body #triThink.on#triThink{transition:opacity .3s,visibility .3s,top .45s cubic-bezier(.2,.8,.2,1),left .45s cubic-bezier(.2,.8,.2,1)}
  html.ln body:has(#triThink.on) #gst,html.lnGw #gst#gst{opacity:0!important}   /* 已經寫「思考中」，旁邊不用再冒一顆「畫圖中」 */
  html.ln body.v15m.v15land.agnv:not([data-hs-tx]) #qPanel#qPanel#qPanel{display:none!important}   /* 手機橫拿打字：看不見的舊輸入面板還佔著位置，圖被擠小、線穿過圖 */
  html.ln body.agmenu #lnRc#lnRc{opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 「＋」選單開著：左下的縮圖小卡先收起來，手機上會碰到選單最後一項 */
  html.lnSv body.v15m:not(.v15land) #triThink#triThink{translate:0 -76px}
  html.lnSv body #upPill#upPill{opacity:0!important}
  html.ln body.v15m:not(.v15land) #solveBar#solveBar{transition:opacity .25s,margin-bottom .35s cubic-bezier(.2,.8,.2,1)}html.lnRc body.v15m:not(.v15land) #solveBar#solveBar{margin-bottom:34px}html.lnSv.lnRc body.v15m:not(.v15land) #triThink#triThink{translate:0 -96px}   /* 手機拍題：「剛才的圖」小卡在左下，解題列往上讓，不然蓋到進度點和「提示」 */
  html.ln body.quiet:not(.v15m) #solveBar#solveBar{right:172px}
  html.lnZ #solveBar#solveBar{opacity:0;pointer-events:none}html.lnZ #solveBar#solveBar :is(.sbDots,.sbStage,.sbBtns,button){pointer-events:none}
  #lnHome h1.long{font-size:clamp(24px,3vw,36px)!important;max-width:min(78vw,760px)}
  #lnHome h1.sw{opacity:0;translate:0 6px}#lnHome h1{transition:opacity .22s ease,translate .3s cubic-bezier(.2,.8,.2,1)}
  html.ln body.u2home:not(.v15m) #inkBar{left:var(--lnPx)!important;top:var(--lnPy)!important;right:auto!important;bottom:auto!important;transform:none!important;translate:none;padding:0!important;gap:0!important;border-color:transparent!important;width:44px!important;height:44px!important;min-height:0!important;background:none!important;box-shadow:none!important;overflow:visible!important}
  html.ln body.u2home:not(.v15m) #inkBar button:not([data-t=add]){display:none!important}
  html.ln body.ux.u2home:not(.v15m) #inkBar button[data-t=add][data-t]{width:44px!important;height:44px!important;margin:0!important;border-radius:50%!important;background:var(--pane,#fff)!important;color:var(--ink,#111)!important;box-shadow:0 0 0 1px var(--line,rgba(127,127,127,.25))!important}
  html.ln body.ux #inkBar button[data-t][data-t]{background:transparent!important;color:var(--ink,#111)!important}html.ln body.ux #inkBar button[data-t][data-t] svg{stroke:currentColor!important}html.ln body.ux #inkBar button[data-t][data-t].act{background:var(--ink,#111)!important;color:var(--pane,#fff)!important}
  html.ln body #nttBtn:not(.on){box-shadow:none!important}
  /* 暫停收音後按鈕會退場，畫面上要一直看得到「沒在聽」，不然老師問問題時對著它講半天都沒反應 */
  /* 說了「我先抄一下」「等我一下」「先停」以後：老師在等，線的正中間放一顆「繼續」，不用想要講什麼才接得下去 */
  #lnGoB{position:fixed;z-index:22;left:50%;top:calc(var(--lnGy,0px) - 24px);translate:-50% 0;height:48px;padding:0 24px 0 18px;border-radius:24px;gap:10px;font-size:15px;scale:.8;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .22s,scale .3s cubic-bezier(.3,1.3,.6,1),visibility 0s .25s}
  #lnGoB svg{width:16px;height:16px;flex:none}
  html.ln body.v15land #lnGoB#lnGoB{height:32px;top:min(var(--lnGy,0px) - 16px,100dvh - 37px);font-size:15px;padding:0 18px 0 14px}html.ln body.v15land #lnGoB:after{content:'';position:absolute;inset:-8px -6px}   /* 手機橫拿：線貼著畫面底，按鍵縮矮才不會被切掉；手指按的範圍不變 */
  html.lnS.lnHd:not(.lnZ) body:not(.quiet) #lnGoB{scale:1;opacity:1;visibility:visible;pointer-events:auto;transition:opacity .3s .15s,scale .42s cubic-bezier(.3,1.3,.6,1) .15s,visibility 0s}
  #lnMp{position:fixed;z-index:22;left:50%;bottom:calc(22px + env(safe-area-inset-bottom,0px));translate:-50% 8px;height:44px;padding:0 18px 0 14px;border-radius:22px;display:flex;align-items:center;gap:8px;font-size:15px;white-space:nowrap;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .3s,translate .4s cubic-bezier(.2,.8,.2,1),visibility 0s .4s}
  html.lnS:not(.lnZ):not(.lnHd) body.mxMicPaused:not(.quiet) #lnMp{opacity:1;visibility:visible;pointer-events:auto;translate:-50% 0;transition:opacity .4s .3s,translate .4s cubic-bezier(.2,.8,.2,1) .3s,visibility 0s}
  @media(max-height:500px){#lnMp{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 8px)}}
  @media(prefers-reduced-motion:reduce){#lnTr,.lnTh{transition:none!important}html.lnZt #sbOv{transition:none!important}}`;
  document.head.appendChild(css); H.classList.add('ln');

  /* ---------- 首頁資料：每個標籤最後教到的主題，舊 → 新 ---------- */
  const EX = [['電池怎麼讓燈泡亮', 'bulb'], ['汽水為什麼會冒泡', 'soda'], ['心臟怎麼把血送出去', 'heart'], ['葉子為什麼是綠色的', 'leaf']];   /* 還沒上過課時的推薦題：要誰都看得懂（12/27 Richard），不要拿他學過的科目；手機只放前幾個 */
  const when = t => { const d0 = new Date(); d0.setHours(0, 0, 0, 0); const d = Math.ceil((d0 - t) / 864e5); return d <= 0 ? '今天' : d === 1 ? '昨天' : d < 7 ? d + ' 天前' : new Date(t).getMonth() + 1 + '/' + new Date(t).getDate(); };
  function items(max) { if (!max) return [];
    let past = []; try { const D = window.__mixResume._data() || {}; past = Object.keys(D).filter(n => !n.startsWith('__') && D[n] && Array.isArray(D[n].top) && D[n].t).map(n => ({ sub: n, t: D[n].t, name: D[n].top[D[n].top.length - 1] || n })); } catch (e) {}
    past.sort((a, b) => a.t - b.t); past = past.slice(-max).map(p => ({ label: p.name, note: p.name === p.sub ? when(p.t) : p.sub + '・' + when(p.t), go: () => { told('接著上：' + p.name); resume(p); }, rv: when(p.t) === '今天' ? null : () => { told('複習：' + p.name); review(p); }, day: when(p.t), q: [p.name, p.sub] })); const used = new Set(); [...past].reverse().forEach(p => { used.add(p.kind = kindFor(p.q[0], p.q[1], used)); });   /* 最近的先挑 */
    const need = past.length >= 2 ? 0 : Math.min(max, 3 + (max > 3 && !past.length ? 1 : 0)) - past.length;
    return EX.filter(e => !used.has(e[1])).slice(0, Math.max(0, need)).map(([label, kind]) => ({ label, note: '', kind, go: () => { told(label); say('教我：' + label); } })).concat(past);
  }
  /* 點題目進來的：思考時標題寫點了哪一題 */
  let tap = null; const told = t => { tap = { t, at: Date.now() }; };
  /* 打字送出的也算剛才說的話：以前打完字，等待時的大標題還寫「我在聽，直接說」 */
  { const typed = i => { const t = i && i.value.trim().replace(/[。．.]$/, ''); if (t) told(t); };
    addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target && e.target.matches && e.target.matches('#qIn,#v15kb input,#v15kb textarea')) typed(e.target); }, true); addEventListener('click', e => { const b = e.target.closest && e.target.closest('#qSend,#v15kb button:not(#agPlus)'); if (b) typed(b.id === 'qSend' ? $('qIn') : $('v15kb').querySelector('input,textarea')); /* 手機的輸入列 */ }, true); }
  const review = p => { pick(p); say('接著上次的內容，帶我複習「' + p.sub + '」的「' + p.name + '」：先不要教新的，先問我一題，看我還記得多少，再把忘掉的重點補起來。'); };
  function resume(p) { pick(p);
    say('接著上次上「' + p.sub + '」' + (p.name !== p.sub ? '，上次教到「' + p.name + '」' : '') + '。'); }
  function pick(p) { let c = null; try { c = (window.__qcats() || []).find(c => c.name === p.sub); const cur = window.__qcur && window.__qcur();
      if (c && !(cur && cur.id === c.id)) { const b = [...document.querySelectorAll('#rail button')].find(b => b.title === p.sub || (b.textContent || '').trim() === p.sub); if (b) b.click(); } } catch (e) {} }

  /* ---------- 首頁排版：算出整條線的點 ---------- */
  const home = el('div', 'lnHome', '<h1>今天想搞懂什麼？</h1>'); const cv = el('canvas', 'lnCv'); cv.setAttribute('aria-hidden', 'true'); const cx = cv.getContext('2d');
  B.append(cv, home);
  const N = 2200; let W = 0, HH = 0, dpr = 1, P = null, spans = [], dots = [], its = [], geoK = '';
  const micBox = () => { if (B.classList.contains('quiet') || B.classList.contains('agnv')) { const p = phone() && !H.classList.contains('lnPq') ? $('v15kb') : [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth); if (p && p.offsetWidth && !p.classList.contains('moved') && (!B.classList.contains('v15land') || B.classList.contains('agnv'))) return { left: W / 2 - 32, top: p.offsetTop, width: 64, height: 64, right: W / 2 + 32, bottom: p.offsetTop + 64 }; }
    const v = $('vbtn'); const r = v && v.getBoundingClientRect(); return r && r.width ? r : { left: W / 2 - 32, top: HH - 130, width: 64, height: 64, right: W / 2 + 32, bottom: HH - 66 }; };
  function resample(pts, n) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = L[L.length - 1], o = new Float32Array(n * 2); let j = 0;
    for (let i = 0; i < n; i++) { const d = T * i / (n - 1); while (j < L.length - 2 && L[j + 1] < d) j++; const s = L[j + 1] - L[j] || 1, t = clamp((d - L[j]) / s, 0, 1); o[i * 2] = mix(pts[j][0], pts[j + 1][0], t); o[i * 2 + 1] = mix(pts[j][1], pts[j + 1][1], t); } return { o, L, T }; }
  const arc = (x, y, r, a0, a1) => seq(36, t => { const a = mix(a0, a1, t); return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  function layout() { const O = P && M === 1 && drawn >= 1 ? { P, W, sp: spans, y: its.map(t => t.box && t.box[1]), n: its.map(t => t.label).join() } : null;
    const m = micBox(), land = m.left > W * .62 && HH < 560, narrow = !land && (W < 820 || (HH > W * 1.2 && W < 1000)), rows = narrow ? clamp(Math.floor((m.top - 26 - Math.max(HH < 720 ? 226 : 210, HH * .27)) / 100), 1, 3) : 1; its = items(land ? 3 : m.top < 300 ? 0 : narrow ? rows : 4);   /* 鍵盤彈出、只剩一點點高度：不擠圖，只留標題 */
    const h1 = home.querySelector('h1'), pts = [], marks = [], n = its.length, mx = m.left + m.width / 2; dots = []; const dot1 = (k, i, X, y, gh) => { const D = DOT[k]; if (D) dots.push([X(D[0]), y + D[1] * gh, Math.max(3.5, D[2] * gh), i]); };
    if (narrow) {
      const big = HH > 1000, half = Math.min(W / 2 - 36, big ? 250 : 190), x0 = W / 2 - half, x1 = W / 2 + half, bottom = m.top - 26, top = Math.max(HH < 720 ? 226 : 250, HH * (big ? .29 : HH < 720 ? .27 : .315)), gap = Math.min(big ? 236 : 150, (bottom - 20 - top) / Math.max(1, n)), r = gap / 2, gh = Math.min(big ? 128 : 84, gap * .54);
      h1.style.cssText = `left:${x0 - 2}px;top:${Math.max(HH < 720 ? 92 : 104, top - gh - (big ? 120 : 84))}px;font-size:${W < 360 ? 28 : big ? 46 : 32}px`;
      pts.push([x0, top]);
      its.forEach((it, i) => { const y = top + i * gap, d = i % 2 ? -1 : 1, g = G[it.kind](), gw = Math.min(gh * A[it.kind], half * 1.3), s = W / 2 - d * gw / 2; const a = pts.length; pts.push([s, y]); g.forEach(p => pts.push([s + d * p[0] * gw, y + p[1] * gh])); dot1(it.kind, i, v => s + d * v * gw, y, gh); marks.push([a, pts.length - 1]);
        it.box = [x0 + r * .5, y - gh, half * 2 - r, gh + 52]; const cX = d > 0 ? x1 - r : x0 + r; pts.push([cX, y]); arc(cX, y + r, r, -Math.PI / 2, d > 0 ? Math.PI / 2 : -Math.PI * 1.5).forEach(p => pts.push(p)); });
      const yE = top + n * gap; const d = (n % 2) ? -1 : 1; const q = Math.min(24, Math.max(8, m.top - 6 - yE)); pts.push([mx - d * q, yE]); arc(mx - d * q, yE + q, q, -Math.PI / 2, d > 0 ? 0 : -Math.PI).forEach(p => pts.push(p)); pts.push([mx, m.top + 2]);
    } else {
      const bd = $('board') && $('board').getBoundingClientRect(), x0 = land ? 60 : Math.max(100, bd ? bd.left : 110), xE = land ? m.left - 20 : W - Math.max(190, W * .15), low = !land && HH < 620, yb = land ? HH * .62 : low ? Math.min(HH * .535, m.top - 128) : HH * .535, gh = land ? 90 : low ? clamp(yb - 122, 36, 110) : clamp(HH * .165, 90, 160), slot = (xE - x0) / Math.max(1, n);
      h1.style.cssText = `left:${x0}px;top:${land ? (parent !== window ? 74 : 66) : low ? 76 : Math.max(86, yb - gh - Math.min(190, HH * .21))}px;font-size:${land || low ? 28 : clamp(W * .044, 36, 60)}px`;
      pts.push([x0, yb]);
      its.forEach((it, i) => { const gw = Math.min(slot * .84, gh * A[it.kind]), s = x0 + slot * i + (slot - gw) / 2, g = G[it.kind](), a = pts.length; pts.push([s, yb]); g.forEach(p => pts.push([s + p[0] * gw, yb + p[1] * gh])); dot1(it.kind, i, v => s + v * gw, yb, gh); marks.push([a, pts.length - 1]); it.box = [x0 + slot * i + 8, yb - gh, slot - 16, gh + 76]; });
      if (land) { pts.push([xE - 30, yb]); const y1 = m.top + m.height / 2; seq(20, t => pts.push([mix(xE - 30, m.left + 2, t), mix(yb, y1, ease(t))])); }
      else { const yE = low ? Math.max(yb + 84, m.top - 44) : Math.max(yb + 110, m.top - 62), r = (yE - yb) / 2, q = 40; pts.push([xE, yb]); arc(xE, yb + r, r, -Math.PI / 2, Math.PI / 2).forEach(p => pts.push(p)); pts.push([mx + q, yE]); arc(mx + q, yE + q, q, -Math.PI / 2, -Math.PI).forEach(p => pts.push(p)); pts.push([mx, m.top + 2]); }
    }
    const R = resample(pts, N); P = R.o; spans = marks.map(([a, b]) => [Math.floor(R.L[a] / R.T * (N - 1)), Math.ceil(R.L[b] / R.T * (N - 1))]);
    /* 題目一樣就沿用原本的按鈕，只換位置（重做一次會讓整批淡出淡入，也比較慢） */
    const same = !!(O && O.n === its.map(t => t.label).join()), G0 = [...home.querySelectorAll('.lnG')], keep = same && G0.length === its.length; if (!keep) G0.forEach(e => e.remove());
    its.forEach((it, i) => { const b = keep ? G0[i] : el('button'); if (!keep) { b.className = 'lnG'; b.type = 'button'; const t = el('b'), s = el('span'); t.textContent = it.label; b.append(t, s); } b.style.cssText = `left:${it.box[0]}px;top:${it.box[1]}px;width:${it.box[2]}px;height:${it.box[3]}px`;
      if (!narrow) b.style.justifyContent = 'flex-start', b.style.paddingTop = (it.box[3] - 58) + 'px'; else b.style.justifyContent = 'flex-start', b.style.paddingTop = (it.box[3] - 44) + 'px';
      b.classList.toggle('one', land || (narrow && HH <= 1000) || (!narrow && HH < 620));
      { const s = b.lastElementChild, nt = it.rv && it.box[2] < 190 ? it.day : it.note; if (s.dataset.n !== nt) { s.dataset.n = nt; s.textContent = ''; const x = el('i'); x.textContent = nt; s.append(x); if (it.rv) { const u = el('u'); u.textContent = '複習'; u.setAttribute('role', 'button'); u.tabIndex = 0; u.setAttribute('aria-label', '複習「' + it.label + '」'); s.append(u); } } const u = s.querySelector('u'); if (u) { u.onclick = e => { e.stopPropagation(); it.rv(); }; u.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); it.rv(); } }; } }
      b.onpointerenter = () => { hot = i; kick(); }; b.onpointerleave = () => { hot = -1; kick(); }; b.onfocus = () => { hot = i; kick(); }; b.onblur = () => { hot = -1; kick(); };
      b.onclick = () => { hot = i; it.go(); setTimeout(() => { hot = -1; }, 900); };
      if (same) { b.classList.add('in'); if (!keep) home.append(b); if (!RM && O.W === W && O.y[i] !== it.box[1]) b.animate([{ transform: `translateY(${O.y[i] - it.box[1]}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,.75,.2,1)' }); } else home.append(b); });
    /* 只有同樣寬度（切打字、收鍵盤）才從舊形狀滑過去；兩條線的點先一圖對一圖對齊，不然中間會皺成一團 */
    PO = null; if (same && O.W === W) { const a = [0, ...O.sp.flat(), N - 1], b = [0, ...spans.flat(), N - 1]; PO = new Float32Array(N * 2); let j = 0;
      for (let i = 0; i < N; i++) { while (j < b.length - 2 && i > b[j + 1]) j++; const q = mix(a[j], a[j + 1], clamp((i - b[j]) / (b[j + 1] - b[j] || 1), 0, 1)), k = Math.min(N - 2, Math.floor(q)), t = q - k; PO[i * 2] = mix(O.P[k * 2], O.P[k * 2 + 2], t); PO[i * 2 + 1] = mix(O.P[k * 2 + 1], O.P[k * 2 + 3], t); } tB = performance.now(); }
  }

  /* ---------- 畫線：只有在動的時候才重畫 ---------- */
  let PO = null, tB = 0;   /* 首頁的線換位置（切打字、轉向）時，從舊的形狀滑到新的 */
  let hot = -1, hotV = [], raf = 0, tDraw = -1, drawn = 0, M = 1, Mt = 1, tM = 0, m0 = 1, wide = 0, lv = 0, amp = 0, last = 0, hue = 0;
  let strip = false, cen = 0, tPaint = 0, SH = 45;   /* 上課時畫布縮成底部一條（90px 高），不重畫整個螢幕 */
  const homeOn = () => B.classList.contains('u2home');
  /* 搶先想（還沒確認你講完）不算在想，不然你一停頓線就變來變去 */
  const spec = () => { const L = window.__triLive, T = L && L.turn; return !!(T && T.spec && !T.over && !T.cut); };
  const state = () => { const s = B.dataset.ux || 'idle'; return s === 'think' && spec() ? 'listen' : s; };
  const barLv = () => { let b = 0; document.querySelectorAll('#vbtn .v15wv i').forEach(i => { const m = /scale[XY]\(([\d.]+)\)/.exec(i.style.transform || ''); if (m) b = Math.max(b, (+m[1] - .14) / .86); }); return clamp(b, 0, 1); };
  const LOUD = .04;   /* 小於這個當作安靜 */
  /* 老師真正的音量（12/25）：以前老師說話時線只是照固定的節奏晃，跟聲音無關。靜音、或這台裝置拿不到聲音時才用固定的節奏 */
  const AN = new WeakMap(); let vBuf = null, vLv = 0, vZero = 0;
  const voice = now => { const V = window.__v15, m = V && V._mg; if (!m || V.muted) return -1; let a = AN.get(m); if (!a) { try { a = m.context.createAnalyser(); a.fftSize = 512; m.connect(a); AN.set(m, a); } catch (e) { return -1; } vBuf = vBuf || new Uint8Array(512); }
    a.getByteTimeDomainData(vBuf); let q = 0; for (let i = 0; i < 512; i += 2) { const v = vBuf[i] - 128; q += v * v; } q = Math.sqrt(q / 256) / 128; if (q > .002) vZero = now; if (now - vZero > 1500) return -1; const g = Math.min(1, Math.sqrt(q) * 2.1); vLv = mix(vLv, g, g > vLv ? .55 : .2); return vLv; };
  /* 手指碰到線（voice-ui.js 給的）：線像弦一樣跟著手指，放開彈回去 */
  const PL = { on: 0, x: 0, y: 0, x0: 0, k: 0, sx: 0, sy: 0, vy: 0, sk: 0, vk: 0, live: 0 };   /* x、y、k＝手指要它到的地方；s 開頭＝線現在真的在的地方，v＝速度 */
  /* 彈簧：手指在上面跟得緊，放開鬆一點、多盪一下。位置和速度一直留著，所以彈到一半再碰會從那裡接下去，不會跳 */
  const pluck = dt => { const ty = PL.on ? PL.y : 0, tk = PL.on ? PL.k : 0; if (RM) { PL.sy = PL.vy = PL.vk = 0; PL.sk = tk; PL.sx = PL.x; return PL.live = PL.on || PL.sk ? 1 : 0; }
    const n = Math.max(1, Math.ceil(dt / 8)), h = dt / n / 1000, K = PL.on ? 1100 : 420, D = PL.on ? 56 : 17;
    for (let i = 0; i < n; i++) { PL.vy += (K * (ty - PL.sy) - D * PL.vy) * h; PL.sy += PL.vy * h; PL.vk += (520 * (tk - PL.sk) - 40 * PL.vk) * h; PL.sk += PL.vk * h; }
    PL.sx += (PL.x - PL.sx) * (1 - Math.exp(-dt / 26));
    if (!PL.on && Math.abs(PL.sy) < .15 && Math.abs(PL.vy) < 3 && PL.sk < .01) { PL.sy = PL.vy = PL.sk = PL.vk = 0; return PL.live = 0; } return PL.live = 1; };
  let C = { ink: '#111', ln: '#e5533d' };
  const low = c => { const m = /^#([0-9a-f]{6})$/i.exec(c), n = m ? parseInt(m[1], 16) : 0; return !!m && (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 128; };
  const colors = () => { const s = getComputedStyle(B); C = { ink: s.getPropertyValue('--ink').trim() || '#111', ln: s.getPropertyValue('--ln').trim() || '#e5533d' }; const ink = C.ink, bg = H.dataset.u2look === 'custom' ? H.style.getPropertyValue('--u2bg').trim() : '', mx = !!bg && low(bg) === low(ink), dk = mx && low(bg); H.classList.toggle('lnMx', mx); H.classList.toggle('lnMxL', dk);   /* 自訂顏色：底和紙一深一淺時，直接放在底上的字和線改看底的深淺（--ink 是給紙上用的） */ if (mx) C.ink = dk ? '#f5f5f7' : '#1d1d1f'; try { if (shell) { const g = shell.document.documentElement.style; if (mx) g.setProperty('--gA', s.getPropertyValue('--pane').trim() || '#fff'); else g.removeProperty('--gA'); const R = shell.document.documentElement; R.style.setProperty('--lnA', C.ln); const m = (ink.match(/^#([0-9a-f]{2})/i) || [])[1]; R.classList.toggle('lnDk', m ? parseInt(m, 16) > 128 : false); } } catch (e) {} };
  const rgbOf = (() => { const m = {}; const c = document.createElement('canvas').getContext('2d'); return k => { if (m[k]) return m[k]; c.fillStyle = '#000'; c.fillStyle = k; const h = c.fillStyle; const n = parseInt(h.slice(1, 7), 16); return m[k] = h[0] === '#' ? [n >> 16, n >> 8 & 255, n & 255] : [17, 17, 17]; }; })();
  const blend = t => { const a = rgbOf(C.ink), b = rgbOf(C.ln); return `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(',')})`; };
  const lineY = () => { const m = micBox(); return phone() ? (m.left > W * .62 ? HH - 14 : Math.max(20, m.top - 24)) : m.top + m.height / 2; };
  let LY = 0; const setLY = v => { LY = v; H.style.setProperty('--lnLY', Math.round(v) + 'px'); };   /* 家教鍵靠這個變數對齊聲音線，兩個一定要一起改（以前只改數字，鍵會跑到左上角） */
  let rest = 0;
  /* 每種外觀的線是不同的東西畫的（12/28）：黑板＝粉筆（有顆粒、粗一點）；紙本＝沾水筆（斜的筆尖，直的細、橫的粗）；深夜藍＝亮線外面一圈光。白金、黑金照舊是金屬細線 */
  const lk = () => H.dataset.lk || ''; let gK = '', gP = null, gT = null;
  function grainOf(key, w, h, fill) { if (gK === key) return gP; if (!gT) { gT = document.createElement('canvas'); gT.width = gT.height = 128; const x = gT.getContext('2d'), d = x.createImageData(128, 128); for (let i = 0; i < 128 * 128; i++) { const v = Math.random(); d.data[i * 4 + 3] = v < .2 ? 40 : v < .42 ? 150 : 255; } x.putImageData(d, 0, 0); }
    const c = document.createElement('canvas'); c.width = 128; c.height = Math.max(1, Math.round(h * dpr)); const x = c.getContext('2d'); x.fillStyle = fill(x, dpr); x.fillRect(0, 0, 128, c.height); x.globalCompositeOperation = 'destination-in'; x.fillStyle = x.createPattern(gT, 'repeat'); x.fillRect(0, 0, 128, c.height); gK = key; gP = cx.createPattern(c, 'repeat'); gP.setTransform(new DOMMatrix([1 / dpr, 0, 0, 1 / dpr, 0, 0])); return gP; }
  function frame(now) {
    raf = 0; if (M === 1 && homeOn() && window.__ntFluid?.moving()) { kick(); return; }   /* 首頁：選單、面板在動的時候線先停住（不到半秒），整頁的畫布不要跟著每一格重傳 */
    tPaint = now;   /* 聲音線一秒 30 格就夠順，小聲、停頓時 20 格，中間用計時器等：空等的每一格也會讓整頁重新合成一次；手指碰著或在彈時每格都畫 */
    const dt = Math.min(50, now - last || 16); last = now; const ho = homeOn();
    const want = ho ? 1 : 0; if (want !== Mt) { Mt = want; m0 = M; tM = now; if (!ho) drawn = 1; else if (M < .05) { m0 = M; } }
    let busy = false;
    if (M !== Mt) { const t = clamp((now - tM) / (RM ? 1 : 760), 0, 1); M = mix(m0, Mt, t); busy = true; if (t >= 1) M = Mt; }
    if (tDraw < 0) tDraw = now; if (drawn < 1) { drawn = RM ? 1 : clamp((now - tDraw - 250) / 2300, 0, 1); busy = true; }
    const dr = 1 - Math.pow(1 - drawn, 2.2); home.querySelectorAll('.lnG').forEach((b, i) => { const on = ho && spans[i] && dr * N >= spans[i][1] - 20; if (on !== b.classList.contains('in')) b.classList.toggle('in', !!on); });
    if (H.classList.contains('ntBoot') && !H.classList.contains('ntBootOut')) { kick(); return; }   /* 1/1：開啟畫面還蓋著，線畫了也看不到，又要整頁傳給顯示卡，揭幕反而要等它。時間照算，揭幕時接著畫 */
    const st = state(), talk = !ho && (st === 'speak' || st === 'listen'); if (talk) { lv = mix(lv, st === 'listen' && B.classList.contains('mxMicPaused') ? 0 : barLv(), .35); }   /* 暫停收音時線是平的：沒在聽就不要跟著聲音動 */
   
    const a1 = ho ? 0 : st === 'speak' ? (() => { const v = voice(now); return v < 0 ? .42 + .58 * Math.abs(Math.sin(now / 410) * Math.sin(now / 173 + 1)) : .12 + .88 * v; })() : st === 'listen' ? (lv > LOUD ? Math.min(1, .22 + Math.sqrt(lv) * .75) : asking() && !RM ? .1 : 0) : 0; amp = mix(amp, a1, Math.min(1, dt / 90)); if (amp > .004 || a1) busy = true; else amp = 0;
    const hq = st === 'speak' && !ho ? 1 : 0; hue = mix(hue, hq, Math.min(1, dt / 160)); if (Math.abs(hue - hq) > .01) busy = true; else hue = hq;
    const sp = M === 0, sh = asking() ? 70 : 45; if (sp !== strip || (sp && sh !== SH)) { strip = sp; SH = sh; size(); }
    const oy = strip ? LY - SH : 0; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, strip ? SH * 2 : HH); cx.translate(0, -oy); if (!P) return;
    let Q = P; if (PO) { const t = RM ? 1 : clamp((now - tB) / 460, 0, 1), k = 1 - Math.pow(1 - t, 3); if (t >= 1) PO = null; else { Q = new Float32Array(P.length); for (let i = 0; i < P.length; i++) Q[i] = mix(PO[i], P[i], k); busy = true; } }
    cx.lineCap = cx.lineJoin = 'round'; const e = .5 - .5 * Math.cos(Math.PI * M), alone = H.classList.contains('lnS'), mh = asking() ? (phone() ? 24 : 40) : phone() ? 16 : alone ? 32 : 15, ph = now / 1000;
    /* 波的方向就是誰在說：老師說話，波從中間往外送；你說話，波從兩邊往中間收。
       按鍵都在的時候中間被語音鍵佔住，波峰改到鍵的兩側；只剩線的時候在正中間。兩端固定不動，像一根弦 */
    const half = Math.max(cen, W - cen), hole = alone ? 0 : phone() ? 40 : 150, wide = alone ? Math.min(300, W * .3) : Math.min(210, W * .22), dir = st === 'speak' ? -1 : 1;
    if ((PL.on || PL.live) && (pluck(dt) || PL.on)) busy = true; const pk = PL.live;
    const Yk = (x, k) => { const d = Math.abs(x - cen), u = (d - hole) / wide, g = Math.exp(-u * u) * (1 - Math.min(1, d / half) ** 6); let y = LY;
      if (amp) y += amp * mh * g * (k ? .62 : 1) * (st === 'speak' ? Math.sin(d / 30 + dir * ph * 7 + k * 1.1) * .72 + Math.sin(d / 13 + dir * ph * 5.2 + k * 2.3) * .28 : Math.sin(d / 15 + dir * ph * 13 + k * 1.3) * .62 + Math.sin(d / 7.5 + dir * ph * 19 + k * 2.1) * .38);
      if (pk) { const w = (x - PL.sx) / 74; y += PL.sy * Math.exp(-w * w) * (k ? .55 : 1); } return y; }, Y = x => Yk(x, 0);
    const vis = H.classList.contains('lnZ') || (!ho && M === 0 && !lesson() && !B.classList.contains('live') && !H.classList.contains('lnGo')) ? 0 : 1; if (!vis && !busy) return;
    cx.strokeStyle = blend(hue); if (M > 0 && H.classList.contains('gd')) { const q = phone() ? LY + 24 : LY - 32, g = cx.createLinearGradient(0, q - Math.max(150, HH * .3), 0, q); g.addColorStop(0, blend(hue)); g.addColorStop(1, blend(mix(hue, 1, e))); cx.strokeStyle = g; }
    const K = lk(); if (K === 'chalk') { if (M > 0) { const q = Math.round((phone() ? LY + 24 : LY - 32) / 24) * 24, e3 = Math.round(e * 3) / 3, top = Math.max(150, HH * .3);
      /* 位置和顏色取整：動的時候不要每一格重做一張 */ cx.strokeStyle = grainOf('h' + [HH, dpr, q, C.ink, C.ln, e3].join(), 128, HH, (x, d) => { const g = x.createLinearGradient(0, (q - top) * d, 0, q * d); g.addColorStop(0, blend(0)); g.addColorStop(1, blend(e3)); return g; }); } else if (hue < .02 || hue > .98) cx.strokeStyle = grainOf('s' + [dpr, C.ink, C.ln, hue > .5].join(), 128, 128, () => blend(hue > .5 ? 1 : 0)); }
    cx.lineWidth = K === 'chalk' ? 3.4 : mix(2, 2.25, e); cx.globalAlpha = vis ? mix(H.classList.contains('lnS') || hue > .3 ? 1 : .85, 1, e) : 0;
    cx.beginPath();
    const near = hole + wide * 2.2, run = k => { cx.beginPath(); for (let x = -4; x <= W + 4; x += Math.abs(x - cen) < near && amp || pk && Math.abs(x - PL.sx) < 260 ? k ? 9 : 6 : 24) x < 0 ? cx.moveTo(x, Yk(x, k)) : cx.lineTo(x, Yk(x, k)); };
    if (M === 0) { /* 老師說話時主線後面跟一條細金線；換你說只剩一條，一眼看得出輪到誰，也少畫一半。碰到線時兩條都在 */ if (vis && (amp > .06 && hue > .04 || pk)) { const ga = cx.globalAlpha, w = cx.lineWidth, c = cx.strokeStyle; cx.strokeStyle = C.ln; cx.lineWidth = 1.2; cx.globalAlpha = ga * .5 * (pk ? 1 : hue); run(1); cx.stroke(); cx.globalAlpha = ga; cx.lineWidth = w; cx.strokeStyle = c; } run(0); }
    else { /* 開始上課：整條線順著自己被收進麥克風，聲音線同時從麥克風往兩邊長出來；結束時倒著放 */
      const n = Math.floor(dr * (N - 1)), a = Math.floor((1 - e) * n), o = half * clamp(1 - e * 1.25, 0, 1);
      const go = () => { for (let i = a; i <= n; i++) i > a ? cx.lineTo(Q[i * 2], Q[i * 2 + 1]) : cx.moveTo(Q[i * 2], Q[i * 2 + 1]); };
      if (K === 'midnight') { const w = cx.lineWidth, ga = cx.globalAlpha; go(); for (const [lw, al] of [[13, .06], [7, .11]]) { cx.lineWidth = lw; cx.globalAlpha = ga * al; cx.stroke(); } cx.lineWidth = w; cx.globalAlpha = ga; cx.beginPath(); }
      if (K === 'paper') for (const [x, y] of [[.9, .7], [-.6, -.5]]) { cx.translate(x, y); go(); cx.translate(-x, -y); cx.lineWidth = 1.7; }
      go();
      if (o > 1) for (let x = cen - o, f = 1; ; x = Math.min(cen + o, x + 4)) { f ? cx.moveTo(x, Y(x)) : cx.lineTo(x, Y(x)); f = 0; if (x >= cen + o) break; } }
    cx.stroke();
    if (M > 0 && !PO) dots.forEach(([x, y, r, i]) => { const v = drawn < 1 ? clamp((dr * N - spans[i][1]) / 60, 0, 1) : clamp((spans[i][0] - (1 - e) * N) / 60 + e, 0, 1); if (v <= 0) return; cx.fillStyle = C.ln; cx.beginPath(); cx.arc(x, y, r * v * (1 + .25 * (hotV[i] || 0)), 0, 7); cx.fill(); });
    if (M === 1) spans.forEach(([a, b], i) => { const w = hot === i ? 1 : 0; hotV[i] = mix(hotV[i] || 0, w, Math.min(1, dt / 110)); if (Math.abs(hotV[i] - w) > .01) busy = true; else hotV[i] = w; if (hotV[i] < .01) return;
      cx.strokeStyle = C.ln; cx.lineWidth = 2.25 + 1.25 * hotV[i]; cx.beginPath(); const to = Math.min(b, Math.floor(mix(a, b, hotV[i]))); for (let j = a; j <= to; j++) j === a ? cx.moveTo(P[j * 2], P[j * 2 + 1]) : cx.lineTo(P[j * 2], P[j * 2 + 1]); cx.stroke(); });
    /* 老師在想：亮光從麥克風往線的兩端送，接到螢幕外框的光（glow.js） */
    if (M === 0 && (st === 'think' || st === 'conn') && vis) { const w = Math.min(90, half * .3), u = (now % 1700) / 1700, x = u * (half + w), al = Math.min(1, u * 6), g = cx.createLinearGradient(cen - half, 0, cen + half, 0), c = rgbOf(C.ln).join(',');
      const at = (o, v) => g.addColorStop(clamp(.5 + o / half / 2, 0, 1), `rgba(${c},${v * al})`), up = o => clamp(1 - (o - half) / w, 0, 1);   /* 走出線的盡頭就淡掉，交給外框 */
      at(-x - w, 0); at(-x, up(x)); if (x > w) { at(-x + w, 0); at(x - w, 0); } else at(0, 1 - x / w); at(x, up(x)); at(x + w, 0);
      cx.globalAlpha = 1; cx.strokeStyle = g; cx.lineWidth = 2.75; cx.beginPath(); cx.moveTo(cen - half, LY); cx.lineTo(cen + half, LY); cx.stroke(); busy = true; }
    cx.globalAlpha = 1; if (now < beadT) busy = true; if (window.__ntLq) __ntLq.line(cv, oy, dpr, !amp && !pk && !PO && M === Mt && drawn >= 1 && (hue === 0 || hue === 1) && !(M === 0 && (st === 'think' || st === 'conn') && vis) && !hotV.some(v => v > 0) ? [M, W, HH, LY, SH, strip, cen, dpr, C.ink, C.ln, K, vis, hue, cx.lineWidth, H.classList.contains('lnS'), H.classList.contains('gd')].join() : '');   /* 玻璃要折射完整的線，所以在挖掉之前給 */ beads(now);
    /* 手指拉著的那一點和走過的路 */
    if (M === 0 && PL.sk > .02 && vis) { const q = Math.min(1, PL.sk); cx.strokeStyle = cx.fillStyle = C.ln; cx.lineWidth = 2.75; cx.globalAlpha = Math.min(1, q * 1.6); cx.beginPath(); const a = Math.min(PL.x0, PL.sx), b = Math.max(PL.x0, PL.sx); for (let x = a; ; x = Math.min(b, x + 6)) { x === a ? cx.moveTo(x, Y(x)) : cx.lineTo(x, Y(x)); if (x >= b) break; } cx.stroke(); cx.globalAlpha = 1; cx.beginPath(); cx.arc(PL.sx, Y(PL.sx), 3 + 6 * PL.sk, 0, 7); cx.fill(); }
    if (busy) { if (M === 0 && !homeOn() && now > beadT && !PL.on && !PL.live) rest = setTimeout(() => { rest = 0; kick(); }, (amp < .3 ? 50 : 33) - 10); else kick(); }
  }
  /* 「串在線上」（12/25）：按鍵半透明時看得到線從裡面穿過去，像疊在線上。畫完線就把每顆按鍵那一塊從畫布上挖掉，
     線到按鍵的邊就斷、另一邊再接出來；不是蓋底色，背後的流光照樣看得到。
     按鍵變寬、淡入淡出、移動時斷口每格跟著量；都沒動就沿用上次的位置，不多量版面。
     語音鍵裡的音條一直在變，但鍵本身沒動，不算（算進去等於整堂課每一格都重量、重畫）。 */
  const BEAD = ['lnEnd', 'lnCue', 'vbtn', 'mxKb', 'mxMicP', 'lnGoB', 'lnMp', 'lnTip', 'nttBtn', 'qPanel', 'qMini', 'v15kb', 'v15bar'], beadS = '#' + BEAD.join(',#'); let beadT = 0, beadL = [], beadK = '';
  function beadRead() {
    beadL = []; for (const id of BEAD) { const e = $(id); if (!e || !e.offsetWidth) continue; const q = e.getBoundingClientRect(); if (strip && (q.bottom < LY - SH || q.top > LY + SH)) continue; let o = 1; for (let n = e; n && n !== B; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden') { o = 0; break; } o *= +c.opacity; } if (o < .02) continue; const c = getComputedStyle(e); if (/^v15/.test(id) && c.backgroundImage === 'none' && /, 0\)$|transparent/.test(c.backgroundColor)) continue; beadL.push([q.left, q.top, q.width, q.height, Math.min(parseFloat(c.borderTopLeftRadius) || 0, q.height / 2, q.width / 2), o, id]); }
    const k = beadL.map(b => b.map(v => v.toFixed ? v.toFixed(1) : v).join()).join(';'), ch = k !== beadK; beadK = k; return ch;
  }
  function beads(now) {
    if (now < beadT) beadRead(); const G = window.__ntLq && __ntLq.shape && __ntLq.shape(); if (!beadL.length && !G) return;
    cx.globalCompositeOperation = 'destination-out'; cx.fillStyle = '#000';
    if (G) for (const [c, o] of G.list) { cx.globalAlpha = o; cx.fill(c); }   /* 玻璃的鍵照玻璃自己的輪廓挖，不然線會疊兩層 */
    for (const [x, y, w, h, rd, o, id] of beadL) { if (G && G.ids[id]) continue; cx.globalAlpha = Math.min(1, o * 1.2); cx.beginPath(); cx.roundRect(x + 1, y + 1, w - 2, h - 2, rd); cx.fill(); }   /* 按鍵淡出多少，線就接回多少 */
    cx.globalAlpha = 1;
    cx.globalCompositeOperation = 'source-over';
  }
  const beadGo = ms => { beadT = Math.max(beadT, performance.now() + ms); kick(); };
  ['transitionrun', 'transitionend', 'pointerdown', 'pointerup'].forEach(t => document.addEventListener(t, e => { if (e.target.closest && e.target.closest(beadS) && !(t !== 'pointerdown' && e.target.closest('.v15wv,.uxR,.lnGl'))) beadGo(t === 'transitionrun' ? 700 : 500); }, { capture: true, passive: true }));
  const kick = () => { if (rest) { if (!PL.on && !PL.live) return; clearTimeout(rest); rest = 0; } if (!raf && !document.hidden && !H.classList.contains('u2off')) raf = requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', kick);
  if (window.__ntLq) __ntLq.want = kick;   /* 玻璃換大小後要重拿一次線 */
  /* 安靜時線不重畫（省電）；一聽到你的聲音就要自己醒來，不然整段回答線都不會動 */
  const ears = new MutationObserver(() => { if (!raf && state() === 'listen' && barLv() > LOUD) kick(); }); let heard = null;
  const listenBars = () => { const w = document.querySelector('#vbtn .v15wv'); if (!w || w === heard) return; ears.disconnect(); heard = w; ears.observe(w, { attributes: true, attributeFilter: ['style'], subtree: true }); };
  /* 首頁的光點：偶爾沿著線跑進麥克風。用只動 transform 的動畫（交給顯示卡），不重畫畫布 */
  const spk = el('i', 'lnSp'); home.prepend(spk); let spA = null;
  const sparkGo = () => { if (!homeOn() || M !== 1 || drawn < 1 || !P || RM || document.hidden || H.classList.contains('u2off')) return; const n = 90, K = seq(n, t => { const i = Math.floor(ease(t) * (N - 1)); return { transform: `translate(${P[i * 2]}px,${P[i * 2 + 1]}px) scale(${Math.min(1, t * 14, (1 - t) * 14)})` }; }); spA = spk.animate(K, { duration: 3400 }); };
  setInterval(sparkGo, 14000);
  function fit() { W = innerWidth; HH = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); size(); }
  function size() { const h = strip ? SH * 2 : HH; cv.width = Math.round(W * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px'; cv.style.top = (strip ? LY - SH : 0) + 'px'; }

  /* ---------- 上課狀態 ---------- */
  const eng = () => { const o = $('sbOv'); return o && o.querySelector('iframe'); };
  const lesson = () => !homeOn() && !!(window.__mixShowing && window.__mixShowing());
  const live = () => B.classList.contains('live');
  const asking = () => home.classList.contains('ask') && !lesson();   /* 還沒有圖、正在聽第一句：畫面是空的，線可以大一點 */
  const penOn = () => !!document.querySelector('#board.inking') || !!document.querySelector('#inkBar button.act');
  /* 一秒問幾十次：照編號和現成的名單找，不要每次掃整頁（1/1） */
  const popL = document.getElementsByClassName('pop'), dlgL = document.getElementsByTagName('dialog'), shown = () => { if ($('mxSkEd')) return true; for (const i of ['settings', 'clov', 'themes', 'cvPanel']) { const e = $(i); if (e && e.classList.contains('show')) return true; } for (const e of popL) if (e.classList.contains('show')) return true; for (const e of dlgL) if (e.open) return true; return false; };
  const panelOpen = () => { const c = B.classList; return H.classList.contains('lnM') || c.contains('agmenu') || c.contains('v15rail') || c.contains('quiet') || c.contains('agnv') || shown() || ($('cvPanel') && $('cvPanel').offsetWidth > 0 && getComputedStyle($('cvPanel')).opacity > .5 && getComputedStyle($('cvPanel')).pointerEvents !== 'none') || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || ''); };
  let tUse = performance.now();
  /* 更多：打開選單（more.js），點別的地方就收回 */
  const mo = el('button', 'lnMo', '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>'); mo.type = 'button'; mo.setAttribute('aria-label', '更多'); mo.setAttribute('aria-haspopup', 'dialog'); B.append(mo);
  const more = on => { H.classList.toggle('lnM', on); }; mo.onclick = e => { e.stopPropagation(); more(!H.classList.contains('lnM')); };
  addEventListener('pointerdown', e => { if (!H.classList.contains('lnM')) return; if (e.target.closest && e.target.closest('#lnMenu,#lnMo,#catDel')) return; more(false); }, true);
  /* 外框的切換列只有在學習頁佔滿畫面時才跟著退場；切到筆記或並排時要一直在 */
  const whole = () => { try { const f = window.frameElement, r = f.getBoundingClientRect(), s = shell.getComputedStyle(f); return r.width > shell.innerWidth * .9 && r.left < 40 && r.right > shell.innerWidth - 40 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .5 && s.pointerEvents !== 'none'; } catch (e) { return false; } };
  const navBack = () => { try { if (shell && shell.document.body.classList.contains('lnS') && !whole()) shell.document.body.classList.remove('lnS'); } catch (e) {} };
  const quietSet = on => { if (H.classList.contains('lnS') === on) return; H.classList.toggle('lnS', on); try { shell && shell.document.body.classList.toggle('lnS', on && whole()); } catch (e) {} kick(); };
  const wake = e => { if (e && e.type === 'pointerdown' && e.target && e.target.closest && e.target.closest('#lnGoB,#lnHit')) return;   /* 麥克風先不要回到手指底下，不然同一下會按到「下課」 */
    tUse = performance.now(); if (!zoomed) quietSet(false); };
  ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, wake, { capture: true, passive: true }));
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') wake(); }, { capture: true, passive: true });
  if (shell) try { shell.addEventListener('pointerdown', () => { wake(); more(false); }, true); shell.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') wake(); }, true); } catch (e) {}

  /* ---------- 路線（讀 #sbOutline 的內容，外觀換成一條線上的站） ---------- */
  const rt = el('div', 'lnRt'); B.append(rt); let rtK = '', rtNm = '', rtN = 0, rtW = 0;
  /* 路線上「現在這一節」和圖卡標題常常是同一句（「SR禁止狀態再確認」下面又一行「SR禁止狀態」），擠成兩行小字。
     意思一樣就只留一個：只剩圓點的窄版留標題，寬版留路線（12/27） */
  let dupK = '';
  function dedupe() { try {
    const w = eng().contentWindow, h = w.document.documentElement, t = w.document.getElementById('title'), b = rt.querySelector('button.now'), on = rt.classList.contains('on');
    const k = [on, b && b.title, t && t.textContent, h.classList.contains('lnDup'), rt.className, B.classList.contains('v15m')].join('|'); if (k === dupK) return;
    const same = !!(on && b && t && w.SB && w.SB.sameT && w.SB.sameT(b.title, t.textContent)), dots = B.classList.contains('v15m') || rt.classList.contains('few');
    if (!w.document.getElementById('lnDupC')) { const c = w.document.createElement('style'); c.id = 'lnDupC'; c.textContent = 'html.lnDup #title#title{opacity:0!important}'; w.document.head.append(c); }
    rt.classList.toggle('same', same && dots); h.classList.toggle('lnDup', same && !dots);
    dupK = [on, b && b.title, t && t.textContent, h.classList.contains('lnDup'), rt.className, B.classList.contains('v15m')].join('|');
  } catch (e) {} }
  function route() {
    const o = $('sbOutline'), ov = $('sbOv'); const dots = o ? [...o.querySelectorAll('span[title]')] : []; const on = lesson() && dots.length > 0;
    H.classList.toggle('lnRaw', !!o && !dots.length); rt.classList.toggle('on', on); if (!on) return;
    const now = dots.findIndex(d => d.style.width === '18px'), names = dots.map(d => d.title), r0 = $('board').getBoundingClientRect(), qc = $('sbQchip'), r = { left: r0.left, top: r0.top, width: r0.width - (qc ? qc.offsetWidth - 10 : 0) }, k = names.join('|') + now;
    rt.style.left = r.left + 'px'; rt.style.top = r.top + 'px'; rt.style.width = r.width + 'px'; const few = () => { rtW = Math.round(r.width); rt.classList.remove('few'); rt.classList.toggle('few', [...rt.querySelectorAll('button:not(.now) s')].some(e => e.offsetWidth && e.scrollWidth > e.clientWidth + 1 && e.clientWidth < 72)); }; if (rtW !== Math.round(r.width) && k === rtK) few(); if (k === rtK) return; if (now < 0 && rtK && ++rtN < 3) return; rtN = 0; rtK = k;
    const cur = now < 0 ? names.length : now, nk = names.join('|'), cls = i => i < cur ? 'did' : i === cur ? 'now' : ''; if (nk === rtNm) { rt.querySelectorAll('button').forEach((b, i) => { b.className = cls(i); }); rt.querySelectorAll('u').forEach((u, i) => { u.className = i < cur ? 'did' : ''; }); few(); return; } rtNm = nk; rt.textContent = '';   /* 同一條路線只換狀態，不重做（重做會閃一下，節點也沒有過渡） */
    names.forEach((n, i) => { if (i) { const u = el('u'); if (i <= cur) u.className = 'did'; rt.append(u); } const b = el('button'); b.type = 'button'; b.className = i < cur ? 'did' : i === cur ? 'now' : ''; b.title = n; const s = el('s'); s.textContent = n; b.append(el('i'), s); b.onclick = () => { if (!b.classList.contains('now')) say('我想跳到第 ' + (i + 1) + ' 節「' + n + '」。'); }; rt.append(b); }); few();
  }

  /* ---------- 回看：每張圖留一份靜態快照（複製分鏡畫面，不花 AI） ---------- */
  const mp = el('button', 'lnMp', '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="8.5" y="3" width="7" height="11" rx="3.5"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3M4 3l16 18"/></svg><span>麥克風暫停中，點一下恢復</span>'); mp.type = 'button'; mp.className = 'lnPill'; mp.onclick = e => { e.stopPropagation(); if (window.__micPaused && window.__micPaused()) $('mxMicP')?.click(); wake(); }; B.append(mp);
  const rc = el('button', 'lnRc', '<span class="lnPic" aria-hidden="true"></span><em></em>'), tr = el('div', 'lnTr'), view = el('div', 'lnView'), back = el('button', 'lnBack', '回到現在'); rc.type = back.type = 'button'; back.className = 'lnPill'; tr.setAttribute('role', 'group'); tr.setAttribute('aria-label', '剛才的圖'); B.append(view, rc, tr, back);
  const MAX = 10; let shots = [], curKey = '', lastSig = '', sel = -1, vf = null;
  const keyOf = SB => { try { const f = SB.frames[0]; return String(f && f.say || '') + '|' + JSON.stringify(f && f.show || {}).slice(0, 200); } catch (e) { return ''; } };
  const settle = L => L.forEach(e => { const q = e.style; if (q.opacity !== '') { q.opacity = ''; q.transform = ''; } q.clipPath = ''; if (q.strokeDashoffset !== '') { q.strokeDashoffset = ''; q.strokeDasharray = ''; } });
  /* 快照的顏色在拍的當下就定了；上課中換外觀（深色換紙本）要從原稿重新上色，不然左下縮圖還是黑的（12/26） */
  const lookOf = () => { try { const h = eng().contentDocument.documentElement; return (h.classList.contains('dk') ? 'dk ' : '') + (h.dataset.lk || '') + h.style.cssText; } catch (e) { return ''; } };
  function retint(s) { const k = lookOf(); if (!s || !k && !s.look || s.look === k) return s; try { const w = eng().contentWindow, d = w.document, t = d.createElement('div'); t.innerHTML = s.html; s.src.forEach((n, i) => { const o = t.querySelector('[data-ntn="' + i + '"]'); if (!o) return; const c = n.cloneNode(true); w.SB.skin && w.SB.skin(c); c.querySelectorAll('script,[data-dead],[data-loop]').forEach(e => e.remove()); settle(c.querySelectorAll('svg [style],svg[style]')); if (c.matches('svg[style]')) settle([c]); c.dataset.ntn = i; o.replaceWith(c); }); s.html = t.innerHTML; s.cls = d.documentElement.className; s.look = k; } catch (e) {} return s; }
  function snap(w) { const d = w.document, s = d.getElementById('stage'); if (!s || !s.querySelector('.panel')) return null; const src = []; try { for (const [, P] of w.SB.panels) if (P.node && P.node.__src && s.contains(P.node) && !P.node.querySelector('[data-kin],canvas')) { P.node.dataset.ntn = src.length; src.push(P.node.__src); } } catch (e) {} const c = s.cloneNode(true); s.querySelectorAll('[data-ntn]').forEach(e => e.removeAttribute('data-ntn')); c.querySelectorAll('script,[data-dead],[data-loop]').forEach(e => e.remove());
    /* 圖還在一筆一筆進場時拍的：把「還沒出現」的樣子拿掉，留下畫完的圖；示範用的小點也不留（會全部堆在左上角）。以前縮圖常常只剩幾個點（12/25） */
    settle(c.querySelectorAll('.panel svg [style],.panel svg[style]'));
    const a = s.querySelectorAll('canvas'), b = c.querySelectorAll('canvas'); if (a.length === b.length) a.forEach((v, i) => { try { const m = d.createElement('img'); m.src = v.toDataURL(); m.style.cssText = v.style.cssText; m.width = v.clientWidth; m.height = v.clientHeight; m.className = v.className; b[i].replaceWith(m); } catch (e) {} });
    return { html: c.outerHTML, src, look: lookOf(), cls: d.documentElement.className, w: s.clientWidth, h: s.clientHeight }; }
  function watch() {
    const f = eng(); if (!f || !lesson()) return; let w, SB; try { w = f.contentWindow; SB = w.SB; } catch (e) { return; } if (!SB || !SB.frames || !SB.frames.length || SB.fi < 0) return;
    const k = keyOf(SB); if (!k) return; const nw = k !== curKey; if (nw) { curKey = k; lastSig = ''; if (zoomed) unzoom(); }
    const t0 = SB.time - ((SB.frames[SB.fi] || {})._start || 0), sig = k.length + '/' + SB.fi + '/' + (SB.done ? 1 : 0) + '/' + (SB.time < 1.5 ? (SB.time > .9 ? .6 : 0) : Math.min(4, Math.floor(SB.time / 1.5))); if (sig === lastSig) return; if (SB.time < .6 && !SB.done) return;   /* 才剛開始畫就被打斷的不留：以前會留下一張空白縮圖 */ lastSig = sig;
    const s = snap(w); if (!s) return; s.key = k; s.name = nameOf(k); const i = shots.findIndex(x => x.key === k); if (i >= 0) shots[i] = s; else { shots.push(s); if (shots.length > MAX) { shots.shift(); if (sel > 0) sel--; } knots(); }
  }
  /* 節點只放「已經過去」的圖；現在這張就在畫面上 */
  const past = () => shots.filter(s => s.key !== curKey);
  /* 縮圖下面的字：老師講那張圖的第一句 */
  const nameOf = k => { const t = k.split('|')[0].replace(/^(好|那|你看|來|想像一下|我們)[，、,]?\s*/, ''), a = t.split(/[，。？！,?!；：]/).find(x => x.trim().length > 1) || t; return a.trim().slice(0, 14); };
  /* 縮圖＝同一份靜態快照縮小（字型檔不重複載，省記憶體） */
  let sty = '', styK = ''; const styles = () => { const k = lookOf(); if (k !== styK) { styK = k; sty = ''; } if (!sty) try { eng().contentDocument.querySelectorAll('style').forEach(e => { sty += '<style>' + e.textContent.replace(/@font-face\s*\{[^}]*\}/g, '') + '</style>'; }); } catch (e) {} return sty; };
  function pic(box, s, w, h) { retint(s); const f = el('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); const k = Math.max(w / s.w, h / s.h * .92); f.style.cssText = `width:${s.w}px;height:${s.h}px;transform:translate(${(w - s.w * k) / 2}px,${(h - s.h * k) / 2}px) scale(${k})`;
    /* 縮圖只放主圖：挑最大的一塊放滿小框，其他塊藏起來；線照縮放比例加粗、細字拿掉，不然縮小後什麼都看不到 */
    f.onload = () => { try { const D2 = f.contentDocument, P = [...D2.querySelectorAll('.panel')].map(p => ({ p, r: p.getBoundingClientRect(), g: !!p.querySelector('svg path,svg line,svg circle,svg rect,img,canvas') })).filter(x => x.r.width > 8 && x.r.height > 8 && getComputedStyle(x.p).opacity > .05); if (!P.length) return;
      const area = x => x.r.width * x.r.height * (x.g ? 1 : .4), leaf = P.filter(x => !x.p.querySelector('.panel') && x.p.textContent.trim() + (x.g ? '1' : '')), m = (leaf.length ? leaf : P).sort((a, b) => area(b) - area(a))[0], R = m.r;
      let l = 1e9, t = 1e9, q = -1e9, u = -1e9; m.p.querySelectorAll('*').forEach(e => { if (e.children.length || e.closest('defs') || getComputedStyle(e).opacity < .05) return; const b = e.getBoundingClientRect(); if (b.width + b.height < 2 || !(e.closest('svg') || e.textContent.trim() || /img/i.test(e.tagName))) return; l = Math.min(l, b.left); t = Math.min(t, b.top); q = Math.max(q, b.right); u = Math.max(u, b.bottom); });
      l = Math.max(l, R.left); t = Math.max(t, R.top); q = Math.min(q, R.right); u = Math.min(u, R.bottom); const r = q - l > 60 && u - t > 20 ? { left: l, top: t, width: q - l, height: u - t } : R;
      const z = Math.min((w - (w < 80 ? 8 : 18)) / r.width, (h - (w < 80 ? 8 : 18)) / r.height); f.style.transform = `translate(${w / 2 - (r.left + r.width / 2) * z}px,${h / 2 - (r.top + r.height / 2) * z}px) scale(${z})`;
      const st = D2.getElementById('stage'); if (st) st.style.visibility = 'hidden'; D2.querySelectorAll('.panel').forEach(p => { p.style.visibility = p === m.p ? 'visible' : 'hidden'; });
      m.p.style.cssText += ';background:none!important;border-color:transparent!important;box-shadow:none!important';
      m.p.querySelectorAll('[data-s0]').forEach(e => e.setAttribute('stroke', e.dataset.s0)); m.p.querySelectorAll('[data-f0]').forEach(e => e.setAttribute('fill', e.dataset.f0));   /* 縮這麼小，粉筆顆粒、網點只會變灰：用原本的顏色 */
      m.p.querySelectorAll('svg path,svg line,svg polyline,svg circle,svg rect,svg ellipse,svg polygon').forEach(e => { const c = getComputedStyle(e), n = parseFloat(c.strokeWidth); if (c.stroke === 'none' || !n) return; e.style.vectorEffect = 'non-scaling-stroke'; e.style.strokeWidth = (n >= 3 && c.markerEnd === 'none' ? 1.8 : n >= 2 ? 1 : .4) / z + 'px'; });
      if (w < 80 && m.g) m.p.querySelectorAll('svg text').forEach(e => { e.style.display = 'none'; });
    } catch (e) {} };
    f.srcdoc = '<!doctype html><html class="' + s.cls + '"><head>' + styles() + '<style>*{animation:none!important;transition:none!important}html,body,#stage{background:transparent!important}</style></head><body>' + s.html + '</body></html>'; box.textContent = ''; box.append(f); box.style.background = getComputedStyle(B).getPropertyValue('--pane') || '#fff'; }
  const trOn = () => tr.classList.contains('on');
  function tray(on) { if (on === trOn()) return; tr.classList.toggle('on', on); rc.setAttribute('aria-expanded', on); if (!on) { replace(); setTimeout(() => { if (!trOn()) tr.textContent = ''; }, 260); return; }
    const L = past(); tr.textContent = ''; L.forEach((s, i) => { const b = el('button', '', '<div class="lnPic" aria-hidden="true"></div><span></span>'); b.type = 'button'; b.className = 'lnTh' + (i === sel ? ' sel' : ''); b.lastChild.textContent = i + 1 + '　' + (s.name || '第 ' + (i + 1) + ' 張'); pic(b.firstChild, s, 148, 92); b.onclick = () => { if (HH < 520 && sel !== i) tray(false); /* 手機橫拿很矮：選了就收起盤子，圖才有地方 */ sel === i ? hide() : show(i); mark(); }; tr.append(b); });
    const m = rc.getBoundingClientRect(); tr.style.cssText = !phone() ? `left:${m.right + 12}px;bottom:${HH - m.bottom}px;max-width:${W - m.right - 36}px;transform-origin:0 100%` : m.left > W / 2 ? `left:auto;right:${W - m.left + 10}px;bottom:${HH - m.bottom}px;max-width:${m.left - 20}px;transform-origin:100% 100%` : `left:10px;bottom:${HH - m.top + 10}px;max-width:${W - 20}px`; requestAnimationFrame(() => { tr.scrollLeft = 1e5; }); replace(); }
  const mark = () => [...tr.children].forEach((b, i) => b.classList.toggle('sel', i === sel));
  /* 按一下就看到上一張（以前要先開盤子再點一次）；再按一下回到現在 */
  rc.onclick = () => { if (trOn() || sel >= 0) { tray(false); hide(); } else { tray(true); show(past().length - 1); mark(); if (HH < 520) tray(false); } };
  addEventListener('pointerdown', e => { const p = $('cvPanel'); if (p && p.classList.contains('show') && $('cvBtn') && !(e.target.closest && e.target.closest('#cvPanel,#cvBar,#cvTip,#clov,#catDel,[role=dialog]'))) $('cvBtn').click(); }, true);   /* 對話清單：點外面就收起來（平板上沒有叉） */
  addEventListener('pointerdown', e => { if (trOn() && !(e.target.closest && e.target.closest('#lnTr,#lnRc,#lnBack'))) tray(false); }, true);
  let rcK = '';
  /* 左側欄（12/25）：家教鍵和「剛才的圖」疊在圖卡左邊，都在底下那條線的上方。打字列伸到左邊時整欄往上讓。
     手機沒有左側欄：直拿放麥克風左邊、線的下方；橫拿放麥克風那一欄的最下面。 */
  /* 右上「更多」和外框左上切換列同一條水平線：直接量切換列的中心 */
  let moT = ''; function moTop() { if (parent === window) return; try { const n = parent.document.getElementById('nav').getBoundingClientRect(), ft = window.frameElement.offsetTop;   /* 用排版的位置：換頁淡入時整頁正在微微縮放，照畫面量會差一兩點，「更多」跳一下、整頁樣式還要重算兩次（1/1） */ if (!n.height || ft > n.top + 20) return; const v = Math.round(n.top + n.height / 2 - ft - 22) + 'px'; if (v !== moT) { moT = v; H.style.setProperty('--lnMoT', v); } } catch (e) {} }
  setInterval(() => { if (!document.hidden) moTop(); }, 1000); addEventListener('resize', () => setTimeout(moTop, 30)); setTimeout(moTop, 0);
  function knots() {
    const L = past(), n = L.length, on = lesson() && n > 0, P2 = !phone() && B.classList.contains('quiet') && [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth), q = P2 && P2.getBoundingClientRect(), base = Math.round(q && q.left < 104 && q.top < LY && q.bottom > LY - 160 ? Math.max(240, q.top + 8) : LY), nb = $('nttBtn');
    if (nb && !phone()) { const v = base + 'px'; /* 夠寬：和語音鍵同一條水平線（12/27 Richard）；打字時、並排的一半太窄才往上讓 */ const co = q || W < 700 ? '66px' : '22px'; if (H.style.getPropertyValue('--lnCo') !== co) H.style.setProperty('--lnCo', co); [nb, $('lnEnd')].forEach(e => { if (e && e.style.getPropertyValue('--lnCy') !== v) e.style.setProperty('--lnCy', v); }); }
    rc.classList.toggle('on', on); H.classList.toggle('lnRc', on); if (!on) { rcK = ''; tray(false); return; }
    let x = 12, y = base - (nb ? q || W < 700 ? 160 : 128 : 100);
    if (phone()) { const land = B.classList.contains('v15land'), v = [$('v15kb'), $('v15bar')].map(e => e && e.offsetWidth ? e.getBoundingClientRect() : null).filter(Boolean), typing = B.classList.contains('quiet') || B.classList.contains('agnv');
      if (land) { x = W - 72; y = Math.min(LY - 52, HH - 60); } else { x = 14; y = Math.max(LY + 12, Math.min(HH - 48, v.length ? v[0].top + v[0].height / 2 - 20 : LY + 24)); }
      if (typing || !land && v.some(b => b.left < x + 60 && b.bottom > y && b.top < y + 40)) { x = 10; y = LY - (land ? 56 : 51); } }
    rc.style.left = Math.round(x) + 'px'; rc.style.top = Math.round(y) + 'px';
    const s = L[n - 1], lk = lookOf(), k = n + s.key + B.dataset.theme + lk + (s.look === lk ? s.html.length : ''); if (k === rcK) return; if (sel >= 0 && s.look !== lk) setTimeout(paint, 0); retint(s); rcK = n + s.key + B.dataset.theme + lk + s.html.length; rc.querySelector('em').textContent = phone() ? n : n + ' 張'; rc.setAttribute('aria-label', '回看剛才的 ' + n + ' 張圖'); const p = rc.querySelector('.lnPic'); pic(p, s, p.clientWidth || 54, p.clientHeight || 34); if (trOn()) { tr.classList.remove('on'); tray(true); } }
  function show(i) { const L = past(), s = L[i]; if (!s) return; if (zoomed) unzoom(); if (sel === i) return; sel = i; const o = $('sbOv').getBoundingClientRect(), bg = getComputedStyle($('sbOv')).backgroundColor, bb = getComputedStyle(B).backgroundColor;
    if (!vf) { vf = el('iframe'); vf.setAttribute('sandbox', 'allow-same-origin'); vf.title = '剛才的圖'; vf.srcdoc = '<!doctype html><html><head></head><body></body></html>'; vf.onload = () => { vf.__ok = 1; paint(); }; view.append(vf); 
      new ResizeObserver(() => { if (sel >= 0) replace(); }).observe($('sbOv')); }   /* 按鍵退場、轉向時舞台會變大小，舊圖要跟著，不然邊邊露出現在的圖 */
    view.style.background = /, 0\)|transparent/.test(bg) ? bb : bg; replace();
    paint(); view.classList.add('on'); H.classList.add('lnVw'); back.classList.add('on'); knots(); }
  /* 縮圖盤開著時，舊圖縮到它上面，下緣才不會被蓋住；盤子收起來再放大回去 */
  function place(o, oh, s) { const x = tr.offsetLeft + tr.offsetWidth + 18, cut = !trOn() ? (HH < 520 ? 46 : 0) : Math.max(0, o.bottom - (tr.offsetTop - 12) + (x + back.offsetWidth < W ? 0 : 50 /* 「回到現在」疊在盤子上面時，也留給它 */)), ah = Math.max(120, o.height - oh - cut), k = Math.min(o.width / s.w, ah / s.h);
    view.style.left = o.left + 'px'; view.style.top = o.top + oh + 'px'; view.style.width = o.width + 'px'; view.style.height = o.height - oh + 'px';
    vf.style.cssText = `width:${s.w}px;height:${s.h}px;left:0;top:0;transform:translate(${(o.width - s.w * k) / 2}px,${(ah - s.h * k) / 2}px) scale(${k})`;
    { /* 縮圖盤開著時別壓到它：旁邊放得下就往右讓，放不下就到它上面 */ const e = trOn() ? tr.offsetLeft + tr.offsetWidth + 10 : 0, h = back.offsetWidth / 2, x = Math.max(W / 2, e + h), fit = x + h < W - 8; back.style.left = (fit ? x : W / 2) + 'px'; back.style.top = Math.round(fit ? o.bottom - 52 : Math.min(o.bottom - 52, tr.offsetTop - 54)) + 'px'; } }
  const replace = () => { const s = sel >= 0 && vf && past()[sel]; if (s) place($('sbOv').getBoundingClientRect(), rt.classList.contains('on') ? 30 : 0, s); };
  function paint() { const s = past()[sel]; if (!vf || !vf.__ok || !s) return; retint(s); const d = vf.contentDocument; if (d.__css !== 1 + lookOf()) { d.__css = 1 + lookOf(); d.__clr = 0; d.head.querySelectorAll('style').forEach(e => e.remove()); try { eng().contentDocument.querySelectorAll('style').forEach(e => d.head.appendChild(d.importNode(e, true))); } catch (e) {} } if (!d.__clr) { d.__clr = 1; const c = d.createElement('style'); c.textContent = 'html.gdS,html.gdS body,html.gdS #stage{background:transparent!important}'; d.head.appendChild(c); } d.documentElement.className = s.cls; d.documentElement.dataset.lk = eng().contentDocument.documentElement.dataset.lk || '';   /* 卡片的樣子（mixa/look.js） */ d.documentElement.classList.toggle('gdS', H.classList.contains('gd')); d.body.innerHTML = s.html; }
  function hide() { if (sel < 0) return; sel = -1; view.classList.remove('on'); H.classList.remove('lnVw'); back.classList.remove('on'); mark(); knots(); }
  back.onclick = () => { hide(); tray(false); };

  /* ---------- 點圖放大 ---------- */
  const sy = el('div', 'lnSay', '<button type="button" class="lnPill w">看不懂</button><button type="button" class="lnPill w">慢一點</button><button type="button" class="lnPill w">課堂重點</button><button type="button" class="lnPill">換題目</button><button type="button" class="lnPill go">繼續</button>'); sy.setAttribute('role', 'group'); sy.setAttribute('aria-label', '跟老師說'); B.append(sy);
  const gb = el('button', 'lnGoB', '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.6v10.8c0 .8.9 1.300 1.600.8l7.800-5.400a1 1 0 0 0 0-1.600L5.600 1.800C4.900 1.300 4 1.800 4 2.600z"/></svg><span>繼續</span>'); gb.type = 'button'; gb.className = 'lnPill'; B.append(gb);
  /* 停住沒有只由 voice-ui.js 決定（它同時管麥克風），這裡不另外判斷 */
  const held = () => { try { return window.__ntHold ? window.__ntHold() : null; } catch (e) { return null; } }, goOn = e => { if (e) { e.preventDefault(); e.stopPropagation(); } if (window.__ntResume) window.__ntResume(); };
  gb.onclick = sy.children[4].onclick = goOn;
  sy.children[0].onclick = () => say('我看不懂這裡，換更簡單的方式再講一次。'); sy.children[1].onclick = () => say('請講慢一點。');
  /* 下課後：以前畫面停在最後一張圖，找不到回首頁的路 → 同一個位置換成「課堂重點」「換題目」 */
  /* 課堂重點：這堂有整理好的就直接打開；沒有就現在整理（以前短一點的課按下去只看到「還沒有筆記」，走進死路）。
     超過 8 分鐘的課，結束時本來就會自動整理，先等它，不重複叫 */
  let on0 = 0, off0 = 0, sum = false; const newest = () => { try { return Math.max(0, ...JSON.parse(localStorage.getItem('ntut_notes') || '[]').map(n => +n.t || 0)); } catch (e) { return 0; } };
  const railN = () => { const b = [...document.querySelectorAll('#rail button')].find(b => /筆記/.test(b.title || b.getAttribute('aria-label') || '')); if (b) b.click(); };
  sy.children[2].onclick = async () => { const b = sy.children[2], has = () => on0 && newest() > on0, openN = () => { railN(); if (has()) setTimeout(() => { const o = document.querySelector('#clovB .it button'); if (o) o.click(); }, 60); }; if (sum) return; if (!on0 || has()) return openN();
    const K = window.__claude; if (!K || !K.tool) return railN(); sum = true; b.textContent = '整理中…'; b.setAttribute('aria-busy', 'true'); let r = '';
    try { if (off0 - on0 >= 480000) for (let i = 0; i < 60 && !has() && Date.now() - off0 < 45000; i++) await new Promise(z => setTimeout(z, 500)); if (has()) openN(); else r = String(await K.tool('lesson_summary', { scope: 'today', output: 'note' })); } catch (e) { r = '失敗'; }
    sum = false; b.removeAttribute('aria-busy'); b.textContent = r && !/^已整理/.test(r) ? (/還沒有/.test(r) ? '還沒有內容' : '沒整理成，再按一次') : '課堂重點'; if (b.textContent !== '課堂重點') setTimeout(() => { if (!sum) b.textContent = '課堂重點'; }, 4000); };
  /* 重點視窗底下原本一排七顆：留「在畫面上講解」「到筆記看」（手機沒有筆記，留「存成 PDF」），其他收進「更多」；「關閉」跟右上的叉叉重複，不放 */
  const ft = $('clovF'); if (ft) new MutationObserver(() => { const b = [...ft.children], t = x => x.textContent.trim(), g = b.find(x => t(x) === '在畫面上講解'); if (!g || g.dataset.ln) return; g.dataset.ln = 1; ft.classList.remove('lnAll'); const pdf = b.find(x => t(x) === '到筆記看') || b.find(x => t(x) === '存成 PDF');
    b.forEach(x => { x.classList.remove('pri'); if (x !== g && x !== pdf) x.classList.add(x.tagName === 'SPAN' || t(x) === '關閉' ? 'lnFx' : 'lnFm'); }); g.classList.add('pri'); const o = el('button', '', '更多'); o.type = 'button'; o.className = 'lnFo'; o.onclick = e => { e.stopPropagation(); ft.classList.add('lnAll'); o.remove(); }; ft.prepend(g); if (pdf) g.after(pdf); ft.append(o); }).observe(ft, { childList: true });
  let sent = false; const goHome = () => { const o = $('sbOv'), i = $('idle'); if (!o || !i || live()) return; if (zoomed) unzoom(); hide(); P = null; geoK = ''; { const c = document.querySelector('#inkBar button[data-t=clear]'); if (c) c.click(); } o.style.display = 'none'; if (i.classList.contains('off')) { i.classList.remove('off'); sent = true; } try { window.__u2home(); } catch (e) {} tick(); };
  sy.children[3].onclick = goHome;
  let zoomed = null; const act = el('div', 'lnAct', '<button type="button" class="lnPill">看不懂</button><button type="button" class="lnPill w">換個畫法</button><button type="button" class="lnPill w">縮回</button>'); B.append(act);
  function panelAt(x, y) { const f = eng(); if (!f || !lesson()) return null; const r = f.getBoundingClientRect(), k = r.width / f.offsetWidth; if (!k) return null; let best = null;
    try { f.contentDocument.querySelectorAll('.panel:not([data-dead])').forEach(p => { if (+getComputedStyle(p).opacity < .4) return; const q = p.getBoundingClientRect(), b = { left: r.left + q.left * k, top: r.top + q.top * k, width: q.width * k, height: q.height * k }; if (x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height) best = { p, b }; }); } catch (e) {} return best; }
  /* 放大時只留那一張，其他的淡出（以前旁邊那張會被切一半）；老師剛好在換排版時，圖自己跑掉了就跟著它走，圖被收掉就縮回來 */
  const only = p => { try { const d = eng().contentDocument; if (!d.getElementById('lnFcss')) { const c = d.createElement('style'); c.id = 'lnFcss'; c.textContent = 'html.lnFa .panel,html.lnFa #title,html.lnFa #hl{transition:opacity .3s ease!important}html.lnF .panel:not(.lnFp),html.lnF #title,html.lnF #hl{opacity:0!important}html.lnFa .lnFp{transition:background-color .3s,box-shadow .3s,border-color .3s!important}html.lnF.lnF.lnF.lnF.lnF .lnFp.lnFp.lnFp{box-shadow:none!important;border-color:transparent!important;background-image:none!important;background-color:transparent!important}'; d.head.append(c); }
      const C = d.documentElement.classList; d.querySelectorAll('.lnFp').forEach(e => e.classList.remove('lnFp')); if (p) p.classList.add('lnFp'); if (p) C.add('lnFa'); else setTimeout(() => { if (!zoomed) C.remove('lnFa'); }, 340); C.toggle('lnF', !!p); } catch (e) {} };
  /* 寬卡片中間一張小圖：照卡片大小放大等於沒放大 → 改成對準卡片裡真正有東西的範圍 */
  const core = p => { const P = p.getBoundingClientRect(); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; p.querySelectorAll('svg *,img,canvas,b,span,p,div,td,h1,h2,h3').forEach(e => { if (e.closest('defs') || /^(g|defs|clipPath|title|desc)$/i.test(e.tagName) || (e.namespaceURI.endsWith('xhtml') && !/^(IMG|CANVAS)$/.test(e.tagName) && ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()))) return;
      const q = e.getBoundingClientRect(); if (q.width + q.height < 3 || (q.width > P.width * .97 && q.height > P.height * .9)) return; a = Math.min(a, q.left); b = Math.min(b, q.top); c = Math.max(c, q.right); d = Math.max(d, q.bottom); });
    a = Math.max(P.left, a - 14); b = Math.max(P.top, b - 12); c = Math.min(P.right, c + 14); d = Math.min(P.bottom, d + 12); return c - a > 20 && d - b > 16 ? { left: a, top: b, width: c - a, height: d - b } : P; };
  function aim() { const z = zoomed, o = $('sbOv'); if (!z || !o) return; let q, dead = 1; try { q = z.p.getBoundingClientRect(); dead = !z.p.isConnected || z.p.hasAttribute('data-dead') || q.width < 8; const pk = [q.left, q.top, q.width, q.height]; if (!dead && z.pk && pk.every((v, i) => Math.abs(v - z.pk[i]) < 2) && performance.now() - z.at < 500) return; z.pk = pk; z.at = performance.now(); q = core(z.p); } catch (e) {} if (dead) return unzoom();
    const n = [q.left, q.top, q.width, q.height]; if (z.q && n.every((v, i) => Math.abs(v - z.q[i]) < 2)) return; z.q = n; const pad = phone() ? 14 : 48, top = phone() ? 60 : 40, bot = 96, w = n[2] * z.f, h = n[3] * z.f, k = Math.max(1, Math.min((W - pad * 2) / w, (HH - top - bot) / h, 6));
    o.style.scale = k; o.style.translate = `${W / 2 - (z.x + n[0] * z.f + w / 2) * k - z.l}px ${top + (HH - top - bot) / 2 - (z.y + n[1] * z.f + h / 2) * k - z.t}px`; }
  function zoom(h) { const o = $('sbOv'), r = o.getBoundingClientRect(), e = eng().getBoundingClientRect(), b = h.b, pad = phone() ? 14 : 48, f = e.width / eng().offsetWidth; let c = b; try { const q = core(h.p); c = { width: q.width * f, height: q.height * f }; } catch (x) {} if (Math.min((W - pad * 2) / c.width, (HH - 136) / c.height, 6) < 1.12) return;
    zoomed = { p: h.p, f: e.width / eng().offsetWidth, x: e.left - r.left, y: e.top - r.top, l: r.left, t: r.top }; aim(); H.classList.add('lnZt', 'lnZ'); only(h.p); const z = zoomed, t0 = performance.now(), go = () => { if (zoomed !== z) return; if (performance.now() - t0 > 540) H.classList.add('lnZf'); aim(); requestAnimationFrame(go); }; requestAnimationFrame(go);   /* 放大的動畫做完後，逐格跟著圖走。上面先量位置再換 class，瀏覽器才不用在同一格重算兩次 */
    act.style.bottom = 'calc(26px + env(safe-area-inset-bottom,0px))'; act.classList.add('on'); quietSet(true); }
  function unzoom() { if (!zoomed) return; zoomed = null; only(null); const o = $('sbOv'); if (o) { o.style.scale = ''; o.style.translate = ''; } H.classList.remove('lnZ', 'lnZf'); act.classList.remove('on'); setTimeout(() => { if (!zoomed) H.classList.remove('lnZt'); }, 560); tUse = performance.now(); quietSet(false); }
  const V = { pl: PL, kick: () => kick(), say, lesson, live, asking, phone, held: () => held(), goOn, state, busy: () => panelOpen() || penOn() || sel >= 0 || !!zoomed, geo: () => ({ LY, cen, W, HH }), wake: () => wake(), quiet: () => H.classList.contains('lnS') };
  { const [a, b, c] = act.children; a.onclick = () => { unzoom(); say('我看不懂剛才放大的這張圖，換更簡單的方式再講一次。'); }; b.onclick = () => { unzoom(); say('剛才放大的這張圖，換一個角度重新畫給我看。'); }; c.onclick = unzoom; }
  { let d = null; addEventListener('pointerdown', e => { d = null; const t = e.target; if (!e.isPrimary || e.button || !t || !t.closest || !lesson() || penOn() || panelOpen()) return; if (t.closest('#sbQchip,#sbQorig') || !(t === B || t === H || t.closest('#board,#sbOv,#idle'))) return; d = [e.clientX, e.clientY, performance.now()]; }, true);
    addEventListener('pointerup', e => { if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 9 || performance.now() - d[2] > 450) return; d = null; if (zoomed) { unzoom(); return; } if (sel >= 0) { hide(); return; } const h = panelAt(e.clientX, e.clientY); if (h) zoom(h); }, true); }
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (zoomed) unzoom(); else hide(); } });

  /* ---------- 主迴圈：0.4 秒看一次狀態，有變才動 ---------- */
  let sk = '';
  /* 首頁那句標題跟著狀態走：開始聽 → 「我在聽」；思考中 → 剛才那句話（知道老師有聽對），不留一片空白 */
  const waiting = () => { try { return B.dataset.ux === 'think' || !!window.__mixWaitOn(); } catch (e) { return false; } };
  const lastSay = () => { try { const T = window.__triLive.turn; return T && T.why === '學生說話' ? String(T.utt || '').trim().replace(/[。．.]$/, '') : ''; } catch (e) { return ''; } };
  const headline = () => { if (!live()) return '今天想搞懂什麼？'; { const h = window.__ntHear && window.__ntHear(); if (h) return h.length > 34 ? '…' + h.slice(-33) : h; } const Q = window.__solve; if (Q && (Q.on || Q.state === 'solving')) return Q.title ? '我看到了：' + Q.title : '正在看你的照片'; const t = lastSay() || (tap && Date.now() - tap.at < 20000 ? tap.t : ''); if (t && !lastSay()) return t.length > 34 ? t.slice(0, 33) + '…' : t; return !waiting() || !t ? '我在聽，直接說' : t.length > 34 ? t.slice(0, 33) + '…' : t; };
  /* 白板上有東西（例如剛上傳的講義）時標題讓開，不疊在上面 */
  const boardHas = () => { try { return window.__board.count() > 0; } catch (e) { return false; } };
  function tick() {
    { const v = live(); if (v && !(on0 > off0)) on0 = Date.now(); else if (!v && on0 > off0) off0 = Date.now(); }
    if (H.classList.contains('u2off')) return; listenBars(); navBack();
    const ho = homeOn(); if (home.classList.contains('on') !== ho) { home.classList.toggle('on', ho); if (ho) { shots = []; curKey = ''; hide(); geoK = ''; } kick(); }
    /* 開始聽了、老師還沒開始畫：標題留著，不要變成一片空白 */
    const ask = !ho && (live() || H.classList.contains('lnGo')) && !lesson() && !boardHas() && (waiting() || !($('idle') && $('idle').classList.contains('off'))); if (home.classList.contains('ask') !== ask) home.classList.toggle('ask', ask);
    const pq = phone() && B.classList.contains('quiet') && !B.classList.contains('agnv'); H.classList.toggle('lnPq', pq);   /* 並排的一半畫面：打字列放最底，「＋」跟平板一樣在它右上方 */
    { /* 打字上課時「思考中」原本在畫面最上面，壓到課程路線 → 騎在打字列上緣，不蓋到圖卡的字 */ const p = (!phone() || pq) && B.classList.contains('quiet') && [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth); const ph = !p && !pq && !(phone() && (H.classList.contains('lnSv') || B.classList.contains('v15land'))); H.classList.toggle('lnTq', !!p || ph); if (ph) { /* 在線的正上方，不壓到線；停下來時線上有「繼續」鍵，再往上讓一點 */ const hd = H.classList.contains('lnHd') && H.classList.contains('lnS'); H.style.setProperty('--lnTx', Math.round(phone() ? W / 2 : micBox().left + micBox().width / 2) + 'px'); H.style.setProperty('--lnTy', Math.round(phone() || H.classList.contains('lnS') ? Math.min(HH - 44, lineY() - (hd ? 64 : phone() ? 43 : 50)) : micBox().top - 46) + 'px'); }   /* 按鍵在的時候：麥克風上方 */ if (p) { H.style.setProperty('--lnTx', Math.round(p.classList.contains('moved') ? p.offsetLeft + p.offsetWidth / 2 : W / 2) + 'px'); H.style.setProperty('--lnTy', Math.round(Math.max(64, p.offsetTop - 15)) + 'px'); } }
    if (ho && (!phone() || pq)) { /* 「＋」：跟打字鍵左右對稱；打字時移到輸入列旁邊，放不下就放它右上方 */ const p = B.classList.contains('quiet') && [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth), v = $('vbtn'), o = v && v.offsetParent; let x, y;
      if (p) { const w = p.offsetWidth, l = p.classList.contains('moved') ? p.offsetLeft : (W - w) / 2, side = l + w + 72 < W; x = side ? l + w + 14 : l + w - 48; y = side ? p.offsetTop + p.offsetHeight / 2 - 22 : p.offsetTop - 56; }
      else if (o && v.offsetWidth) { const q = o.getBoundingClientRect(); x = q.left + v.offsetLeft + v.offsetWidth / 2 + 62; y = q.top + v.offsetTop + v.offsetHeight / 2 - 22; }
      { const l = p ? (p.classList.contains('moved') ? p.offsetLeft : (W - p.offsetWidth) / 2) : 999, up = !!p && l < 140; const nb = $('nttBtn'), was = H.classList.contains('lnNtUp'), y0 = up !== was && nb && nb.offsetWidth ? nb.getBoundingClientRect() : null; H.classList.toggle('lnNtUp', up); if (up) H.style.setProperty('--lnNy', Math.round(p.offsetTop - 56) + 'px'); if (y0 && !RM) { const b = nb.getBoundingClientRect(); nb.animate([{ translate: (y0.left - b.left) + 'px ' + (y0.top - b.top) + 'px' }, { translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); } }   /* 家教鍵會蓋到打字列左邊的麥克風：移到打字列上面 */
      if (x != null) { H.style.setProperty('--lnPx', Math.round(x) + 'px'); H.style.setProperty('--lnPy', Math.round(y) + 'px'); } }
    const m = micBox(), ly = lineY(); cen = m.left > W * .62 ? W / 2 : m.left + m.width / 2; if (Math.abs(ly - LY) > .5) { setLY(ly); if (strip) size(); kick(); }
    if (!ho && spA) { spA.cancel(); spA = null; }
    if (W !== innerWidth || HH !== innerHeight) { fit(); geoK = ''; hide(); if (zoomed) unzoom(); setLY(lineY()); kick(); }
    if (ho) { let D = ''; try { D = Object.entries(window.__mixResume._data()).map(([k, v]) => k + (v && v.t)).join(); } catch (e) {} const k = [W, HH, Math.round(m.left), Math.round(m.top), D].join('/'); if (k !== geoK && !(M < 1 && P)) { geoK = k; layout(); kick(); } }
    if (performance.now() > beadT && beadRead()) beadGo(600);
    if (!P) layout();
    const L = lesson(), s = [B.dataset.ux, L, B.dataset.theme, H.dataset.u2look, H.dataset.lk, H.style.getPropertyValue('--u2bg'), H.style.getPropertyValue('--u2acc'), ho].join(); if (s !== sk) { sk = s; colors(); kick(); }
    try { watch(); } catch (e) { console.warn('[line] snap', e); } route(); dedupe(); knots();
    const sv = !!($('solveBar') && $('solveBar').classList.contains('on')); H.classList.toggle('lnSv', sv);
    { const h = held(), o = !!h; if (o !== H.classList.contains('lnHd')) { H.classList.toggle('lnHd', o); } if (o) { const y = Math.round(LY) + 'px'; if (gb.style.getPropertyValue('--lnGy') !== y) gb.style.setProperty('--lnGy', y); } }
    { const q = B.classList.contains('quiet'), e = $('qEnd'), done = !!L && !live() && (!q || !!e && getComputedStyle(e).display === 'none') && !['conn', 'think'].includes(B.dataset.ux); sy.classList.toggle('done', done); }
    sy.classList.toggle('on', !!L && sel < 0 && !B.classList.contains('agmenu') && !sv && !($('upPill') && $('upPill').classList.contains('show')));
    { const h = home.querySelector('h1'), t = headline(); if (h.textContent !== t && !h.classList.contains('sw')) { h.classList.add('sw'); setTimeout(() => { const n = headline(); h.textContent = n; h.classList.toggle('long', n.length > 12); h.classList.remove('sw'); }, 200); } }
    if (!L || !live() || panelOpen() || penOn() || sel >= 0) { if (!zoomed) quietSet(false); if (!L) tUse = performance.now(); } else if (performance.now() - tUse > 4200) quietSet(true);
  }
  fit(); colors(); setTimeout(colors, 900); setLY(lineY()); 
  const now = () => { const off = H.classList.contains('u2off'); if (off) H.classList.remove('u2off'); tick(); if (homeOn()) home.querySelectorAll('.lnG').forEach(b => { if (drawn < 1) return; b.style.transition = 'none'; b.classList.add('in'); b.offsetWidth; b.style.transition = ''; }); cancelAnimationFrame(raf); tPaint = -99; frame(performance.now()); if (off) H.classList.add('u2off'); };   /* 並排、收起並排、轉向：同一格就排好，不等下一次輪詢（剛要顯示的那一半瀏覽器還不會發 resize，由外框直接叫） */
  addEventListener('resize', now);
  /* 第一張圖一上板，等待時的標題馬上收掉（等 0.4 秒一次的檢查會跟圖的標題疊在一起） */
  /* 第一張圖還沒出來時，麥克風旁邊會先閃一下「畫圖中」，不到一秒又換成「思考中」：第一張圖之前只留一個 */
  const seeG = () => { const g = $('gst'); if (!g) return setTimeout(seeG, 500); const f = () => H.classList.toggle('lnGw', !lesson() && /^\s*畫圖中/.test(g.textContent)); new MutationObserver(f).observe(g, { childList: true, subtree: true, characterData: true }); f(); }; seeG();
  const seeOv = () => { const o = $('sbOv'); if (!o) return setTimeout(seeOv, 500); let was = o.style.display !== 'none'; H.classList.toggle('lnOv', was); new MutationObserver(() => { const on = o.style.display !== 'none'; if (on === was) return; was = on; H.classList.toggle('lnOv', on); if (on) { if (sent) { sent = false; $('idle').classList.add('off'); } home.style.transition = 'none'; home.classList.remove('ask'); tick(); requestAnimationFrame(() => requestAnimationFrame(() => { home.style.transition = ''; })); } }).observe(o, { attributes: true, attributeFilter: ['style'] }); }; seeOv();
  setInterval(tick, 400); setTimeout(tick, 60);
  window.__ntLine = { v: V, tick, now, more, items, G, zoom: (x, y) => { const h = panelAt(x, y); if (h) zoom(h); return !!h; }, at: panelAt, unzoom, show, hide, home: goHome, st: () => ({ M, W, HH, LY, shots: shots.length, past: past().length, cur: !!curKey, sel, quiet: H.classList.contains('lnS'), z: !!zoomed }) };
})();
