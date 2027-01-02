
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
  .lnG{all:unset;box-sizing:border-box;position:absolute;pointer-events:none;cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent;border-radius:20px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;opacity:0;translate:0 6px;transition:opacity .5s ease,translate .55s cubic-bezier(.28,.4,.1,1)}
  #lnHome.on .lnG{pointer-events:auto}
  html body #lnHome#lnHome .lnG,html body.ux #lnHome#lnHome .lnG.uxHov,html body #lnRt#lnRt button,html body.ux #lnRt#lnRt button.uxHov{background:none!important;box-shadow:none!important;scale:none}
  #lnHome.ask{opacity:1;visibility:visible}#lnHome.ask .lnG{opacity:0!important;pointer-events:none!important}
  html.ln body.v15m #triThink{translate:0 -22px}
  html.ln body.v15m:not(.v15land) #triThink#triThink{left:50%!important}   /* 手機直拿：跟問題和圖一樣置中，不跟著偏右的麥克風 */
  html.ln #triThink#triThink{white-space:nowrap}html.ln body.v15m.v15land #triThink#triThink{left:50%!important;right:auto;top:calc(var(--ntst,env(safe-area-inset-top,0px)) + 12px)!important;bottom:auto!important;translate:none}   /* 手機橫拿：放最上面正中，兩側是膠囊和按鍵，中間一直是空的，不蓋到圖卡 */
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
  #lnRt.on{display:flex;animation:lnRtI .45s .24s ease-out backwards}   /* 等圖卡的標題先往下讓開才淡進來，不然兩行字疊在一起一瞬間 */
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
  html.ln.u2shell body.v15m.u2home #nttBtn#nttBtn{left:16px!important;top:auto!important;bottom:calc(var(--ntsb,env(safe-area-inset-bottom,0px)) + 28px)!important;translate:none}html.ln.u2shell body.v15m.u2home.agnv #nttBtn#nttBtn{opacity:0!important;pointer-events:none!important}
  html.ln.lnNtUp body.quiet.quiet.u2home:not(.agnv) #nttBtn#nttBtn#nttBtn{left:16px!important;top:var(--lnNy)!important;bottom:auto!important;translate:none}
  html.lnPq body.v15m.quiet:not(.agnv) #qPanel#qPanel#qPanel{opacity:1!important}   /* 老師講話時整塊變淡，看起來像不能按 */
  html.lnPq body.v15m.quiet:not(.agnv) #qPanel#qPanel#qPanel:not(.moved){bottom:calc(var(--v15sb,0px) + 14px)!important}
  html.lnPq body.v15m.quiet:not(.agnv) #v15kb#v15kb#v15kb{left:var(--lnPx)!important;top:var(--lnPy)!important;right:auto!important;bottom:auto!important;width:44px!important;height:44px!important;min-height:0!important;padding:0!important;translate:none!important;transform:none!important;background:none!important;border:0!important;box-shadow:none!important}
  html.lnPq body.v15m.quiet:not(.agnv) #v15kb#v15kb#v15kb#v15kb #agPlus#agPlus#agPlus{width:44px!important;height:44px!important;max-width:44px!important;max-height:44px!important;margin:0!important}
  html.ln body #cvBar#cvBar{opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 「對話」收進右上角「⋯」（more.js），主畫面不放 */
  html.ln body:not(.v15m):not(.u2home) #nttBtn#nttBtn{left:12px;top:calc(var(--lnCy,var(--lnLY,0px)) - var(--lnCo,66px));bottom:auto}html.ln body.u2home:not(.v15m) #nttBtn{bottom:calc(var(--ntsb,env(safe-area-inset-bottom,0px)) + 73px)}   /* 左側欄：由下往上是家教鍵、剛才的圖，都在底下那條線的上方（位置在 knots()） */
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
  #lnTr{position:fixed;z-index:23;box-sizing:border-box;display:flex;gap:10px;padding:12px;border-radius:22px;overflow-x:auto;overscroll-behavior:contain;scrollbar-width:none;background:var(--pane,#fff);border:1px solid var(--line,rgba(127,127,127,.25));box-shadow:0 18px 40px -18px rgba(0,0,0,.4);opacity:0;visibility:hidden;translate:0 10px;scale:.98;transform-origin:0 100%;transition:opacity .2s ease,translate .55s cubic-bezier(.28,.4,.1,1),scale .55s cubic-bezier(.28,.4,.1,1),visibility 0s linear .2s}
  #lnTr.on{opacity:1;visibility:visible;translate:0 0;scale:1;transition:opacity .2s ease,translate .55s cubic-bezier(.28,.4,.1,1),scale .55s cubic-bezier(.28,.4,.1,1)}#lnTr::-webkit-scrollbar{display:none}
  html.gd #lnTr{background:var(--gdG);border-color:var(--gdE);box-shadow:var(--gdGs);-webkit-backdrop-filter:var(--ntBl,blur(20px) saturate(1.5));backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))}
  .lnTh{all:unset;box-sizing:border-box;flex:none;width:148px;cursor:pointer;color:var(--ink,#111);-webkit-tap-highlight-color:transparent;transition:translate .28s cubic-bezier(.28,.4,.1,1)}
  .lnTh .lnPic{width:148px;height:92px;border-radius:13px;transition:box-shadow .2s}.lnTh span{display:block;margin:7px 2px 0;font-size:13px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lnTh.sel .lnPic::after{box-shadow:inset 0 0 0 2.5px var(--ln)}.lnTh.sel span{font-weight:600}@media(hover:hover){.lnTh:hover{}}
  body.v15m #lnRc{width:54px;height:40px;padding:4px;border-radius:13px;font-size:12px}body.v15m #lnRc::after{content:"";position:absolute;inset:-3px}body.v15m #lnRc .lnPic{width:46px;height:32px;border-radius:10px}body.v15m #lnRc em{position:absolute;right:-6px;top:-7px;min-width:20px;height:20px;box-sizing:border-box;padding:0 5px;border-radius:10px;line-height:20px;text-align:center;opacity:1;font-weight:600;background:var(--ink,#111);color:var(--pane,#fff)}
  #lnView{position:fixed;z-index:5;overflow:hidden;opacity:0;visibility:hidden;transition:opacity .22s ease,visibility 0s linear .22s}
  #lnView.on{opacity:1;visibility:visible;transition:opacity .22s ease}
  #lnView iframe{color-scheme:light;position:absolute;border:0;transform-origin:0 0;pointer-events:none}#lnView.on iframe{transition:transform .55s cubic-bezier(.28,.4,.1,1)}
  .lnPill{all:unset;box-sizing:border-box;height:44px;padding:0 20px;border-radius:22px;display:inline-flex;align-items:center;font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap;background:var(--ink,#111);color:var(--pane,#fff);-webkit-tap-highlight-color:transparent;transition:scale .15s}
.lnPill.w{background:var(--pane,#fff);color:var(--ink,#111);box-shadow:inset 0 0 0 1.5px var(--ink,#111)}
  #lnBack{position:fixed;z-index:22;left:50%;translate:-50% 8px;opacity:0;pointer-events:none;transition:opacity .2s,translate .55s cubic-bezier(.28,.4,.1,1),scale .15s}#lnBack.on{opacity:1;translate:-50% 0;pointer-events:auto}
  html.ln body #triThink{background:var(--ink,#111)!important;color:var(--pane,#fff)!important;box-shadow:none!important}html.ln body #triThink i{background:currentColor!important}
  #sbOv{transform-origin:0 0}
  /* 分鏡蓋上來時，底下舊畫板的圖一定要藏起來：紙本、深夜藍、黑板的舞台是透明的，點過舊科目標籤後，那一科以前的圖會從新圖後面透出來（他 12/26 平板照片）。學生的筆跡不藏；用 opacity，舊引擎才量得到大小 */
  html.lnOv #board :is(#cvRegs,#cvLive,#cvFx){opacity:0!important}
  /* 外框的光只留 glow.js 一種（想的時候）；說話、聆聽看底部的線，不再疊正式版那圈細框 */
  html.ln body #v15glow{display:none!important}
  html.lnZt #sbOv#sbOv{background:none!important}html.gdK.lnZt #sbOv#sbOv{mix-blend-mode:lighten}   /* 深色時舞台底是黑的，放大後自成一層，要整層一起融進底色 */
  html.lnZf #sbOv#sbOv{transition:none!important}html.lnZt:not(.lnZf) #sbOv{transition:translate .55s cubic-bezier(.28,.4,.1,1),scale .55s cubic-bezier(.28,.4,.1,1),height .35s!important}
  #lnAct{position:fixed;z-index:22;left:50%;translate:-50% 10px;display:flex;gap:10px;opacity:0;pointer-events:none;transition:opacity .25s,translate .55s cubic-bezier(.28,.4,.1,1)}#lnAct.on{opacity:1;translate:-50% 0;pointer-events:auto}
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
  #lnMo{all:unset;box-sizing:border-box;position:fixed;z-index:29;top:var(--lnMoT,calc(var(--v15st,var(--ntst,env(safe-area-inset-top,0px))) + 14px));right:16px;width:44px;height:44px;display:grid;place-items:center;border-radius:22px;color:var(--ink,#111);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:opacity .25s,scale .15s}
#lnMo:focus-visible{outline:2px solid var(--ln);outline-offset:-2px}html.lnS #lnMo{opacity:0;pointer-events:none}
  /* 上課中不想開口時：碰一下畫面，右上「⋯」旁邊就有這兩句 */
  #lnSay{position:fixed;z-index:28;top:calc(var(--v15st,var(--ntst,env(safe-area-inset-top,0px))) + 12px);right:68px;display:flex;gap:8px;opacity:0;visibility:hidden;pointer-events:none;translate:0 -6px;transition:opacity .25s,right .55s cubic-bezier(.28,.4,.1,1),translate .55s cubic-bezier(.28,.4,.1,1),visibility 0s .3s}
  #lnSay.on{opacity:1;visibility:visible;pointer-events:auto;translate:0 0;transition:opacity .25s,right .55s cubic-bezier(.28,.4,.1,1),translate .55s cubic-bezier(.28,.4,.1,1),visibility 0s}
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
  html.ln body #upPill#upPill#upPill{top:calc(var(--v15st,var(--ntst,env(safe-area-inset-top,0px))) + 17px)!important;right:70px!important;left:auto!important;max-width:min(340px,calc(100vw - 90px))}html.ln body:not(.v15m) #upPill#upPill{max-width:min(340px,calc(100vw - 380px))}
  html.ln.lnTq.lnTq body #triThink#triThink{left:var(--lnTx)!important;top:var(--lnTy)!important;bottom:auto!important;translate:none!important}html.ln.lnTq body #triThink.on#triThink{transition:opacity .3s,visibility .3s,top .55s cubic-bezier(.28,.4,.1,1),left .55s cubic-bezier(.28,.4,.1,1)}
  html.ln body[data-hs-tt]:not(#zz) #gst,html.lnGw #gst#gst{opacity:0!important}   /* 已經寫「思考中」，旁邊不用再冒一顆「畫圖中」 */
  html.ln body.v15m.v15land.agnv:not([data-hs-tx]) #qPanel#qPanel#qPanel{display:none!important}   /* 手機橫拿打字：看不見的舊輸入面板還佔著位置，圖被擠小、線穿過圖 */
  html.ln body.agmenu #lnRc#lnRc{opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 「＋」選單開著：左下的縮圖小卡先收起來，手機上會碰到選單最後一項 */
  html.lnSv body.v15m:not(.v15land) #triThink#triThink{translate:0 -76px}
  html.lnSv body #upPill#upPill{opacity:0!important}
  html.ln body.v15m:not(.v15land) #solveBar#solveBar{transition:opacity .25s,margin-bottom .55s cubic-bezier(.28,.4,.1,1)}html.lnRc body.v15m:not(.v15land) #solveBar#solveBar{margin-bottom:34px}html.lnSv.lnRc body.v15m:not(.v15land) #triThink#triThink{translate:0 -96px}   /* 手機拍題：「剛才的圖」小卡在左下，解題列往上讓，不然蓋到進度點和「提示」 */
  html.ln body.quiet:not(.v15m) #solveBar#solveBar{right:172px}
  html.lnZ #solveBar#solveBar{opacity:0;pointer-events:none}html.lnZ #solveBar#solveBar :is(.sbDots,.sbStage,.sbBtns,button){pointer-events:none}
  #lnHome h1.long{font-size:clamp(24px,3vw,36px)!important;max-width:min(78vw,760px)}
  #lnHome h1.sw{opacity:0;translate:0 6px}#lnHome h1{transition:opacity .22s ease,translate .55s cubic-bezier(.28,.4,.1,1)}
  html.ln body.u2home:not(.v15m) #inkBar{left:var(--lnPx)!important;top:var(--lnPy)!important;right:auto!important;bottom:auto!important;transform:none!important;translate:none;padding:0!important;gap:0!important;border-color:transparent!important;width:44px!important;height:44px!important;min-height:0!important;background:none!important;box-shadow:none!important;overflow:visible!important}
  html.ln body.u2home:not(.v15m) #inkBar button:not([data-t=add]){display:none!important}
  html.ln body.ux.u2home:not(.v15m) #inkBar button[data-t=add][data-t]{width:44px!important;height:44px!important;margin:0!important;border-radius:50%!important;background:var(--pane,#fff)!important;color:var(--ink,#111)!important;box-shadow:0 0 0 1px var(--line,rgba(127,127,127,.25))!important}
  html.ln body.ux #inkBar button[data-t][data-t]{background:transparent!important;color:var(--ink,#111)!important}html.ln body.ux #inkBar button[data-t][data-t] svg{stroke:currentColor!important}html.ln body.ux #inkBar button[data-t][data-t].act{background:var(--ink,#111)!important;color:var(--pane,#fff)!important}
  html.ln body #nttBtn:not(.on){box-shadow:none!important}
  /* 暫停收音後按鈕會退場，畫面上要一直看得到「沒在聽」，不然老師問問題時對著它講半天都沒反應 */
  /* 說了「我先抄一下」「等我一下」「先停」以後：老師在等，線的正中間放一顆「繼續」，不用想要講什麼才接得下去 */
  #lnGoB{position:fixed;z-index:22;left:50%;top:calc(var(--lnGy,0px) - 24px);translate:-50% 0;height:48px;padding:0 24px 0 18px;border-radius:24px;gap:10px;font-size:15px;scale:.8;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .22s,scale .55s cubic-bezier(.28,.4,.1,1),visibility 0s .25s}
  #lnGoB svg{width:16px;height:16px;flex:none}
  html.ln body.v15land #lnGoB#lnGoB{height:32px;top:min(var(--lnGy,0px) - 16px,100dvh - 37px);font-size:15px;padding:0 18px 0 14px}html.ln body.v15land #lnGoB:after{content:'';position:absolute;inset:-8px -6px}   /* 手機橫拿：線貼著畫面底，按鍵縮矮才不會被切掉；手指按的範圍不變 */
  html.lnS.lnHd:not(.lnZ) body:not(.quiet) #lnGoB{scale:1;opacity:1;visibility:visible;pointer-events:auto;transition:opacity .3s .15s,scale .55s cubic-bezier(.28,.4,.1,1) .15s,visibility 0s}
  #lnMp{position:fixed;z-index:22;left:50%;bottom:calc(22px + var(--ntsb,env(safe-area-inset-bottom,0px)));translate:-50% 8px;height:44px;padding:0 18px 0 14px;border-radius:22px;display:flex;align-items:center;gap:8px;font-size:15px;white-space:nowrap;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .3s,translate .55s cubic-bezier(.28,.4,.1,1),visibility 0s .4s}
  html.lnS:not(.lnZ):not(.lnHd) body.mxMicPaused:not(.quiet) #lnMp{opacity:1;visibility:visible;pointer-events:auto;translate:-50% 0;transition:opacity .4s .3s,translate .55s cubic-bezier(.28,.4,.1,1) .3s,visibility 0s}
  @media(max-height:500px){#lnMp{bottom:auto;top:calc(var(--ntst,env(safe-area-inset-top,0px)) + 8px)}}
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
      if (same) { b.classList.add('in'); if (!keep) home.append(b); if (!RM && O.W === W && O.y[i] !== it.box[1]) b.animate([{ transform: `translateY(${O.y[i] - it.box[1]}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.28,.4,.1,1)' }); } else home.append(b); });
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
  let LY = 0; const setLY = v => { LY = v; window.__ntVar('--lnLY', Math.round(v) + 'px','#nttBtn,.mxCard,#cvPanel'); };   /* 家教鍵靠這個變數對齊聲音線，兩個一定要一起改（以前只改數字，鍵會跑到左上角） */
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
    act.style.bottom = 'calc(26px + var(--ntsb,env(safe-area-inset-bottom,0px)))'; act.classList.add('on'); quietSet(true); }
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
    { /* 打字上課時「思考中」原本在畫面最上面，壓到課程路線 → 騎在打字列上緣，不蓋到圖卡的字 */ const p = (!phone() || pq) && B.classList.contains('quiet') && [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth); const ph = !p && !pq && !(phone() && (H.classList.contains('lnSv') || B.classList.contains('v15land'))); H.classList.toggle('lnTq', !!p || ph); if (ph) { /* 在線的正上方，不壓到線；停下來時線上有「繼續」鍵，再往上讓一點 */ const hd = H.classList.contains('lnHd') && H.classList.contains('lnS'); window.__ntVar('--lnTx', Math.round(phone() ? W / 2 : micBox().left + micBox().width / 2) + 'px','#triThink'); window.__ntVar('--lnTy', Math.round(phone() || H.classList.contains('lnS') ? Math.min(HH - 44, lineY() - (hd ? 64 : phone() ? 43 : 50)) : micBox().top - 46) + 'px','#triThink'); }   /* 按鍵在的時候：麥克風上方 */ if (p) { window.__ntVar('--lnTx', Math.round(p.classList.contains('moved') ? p.offsetLeft + p.offsetWidth / 2 : W / 2) + 'px','#triThink'); window.__ntVar('--lnTy', Math.round(Math.max(64, p.offsetTop - 15)) + 'px','#triThink'); } }
    if (ho && (!phone() || pq)) { /* 「＋」：跟打字鍵左右對稱；打字時移到輸入列旁邊，放不下就放它右上方 */ const p = B.classList.contains('quiet') && [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth), v = $('vbtn'), o = v && v.offsetParent; let x, y;
      if (p) { const w = p.offsetWidth, l = p.classList.contains('moved') ? p.offsetLeft : (W - w) / 2, side = l + w + 72 < W; x = side ? l + w + 14 : l + w - 48; y = side ? p.offsetTop + p.offsetHeight / 2 - 22 : p.offsetTop - 56; }
      else if (o && v.offsetWidth) { const q = o.getBoundingClientRect(); x = q.left + v.offsetLeft + v.offsetWidth / 2 + 62; y = q.top + v.offsetTop + v.offsetHeight / 2 - 22; }
      { const l = p ? (p.classList.contains('moved') ? p.offsetLeft : (W - p.offsetWidth) / 2) : 999, up = !!p && l < 140; const nb = $('nttBtn'), was = H.classList.contains('lnNtUp'), y0 = up !== was && nb && nb.offsetWidth ? nb.getBoundingClientRect() : null; H.classList.toggle('lnNtUp', up); if (up) window.__ntVar('--lnNy', Math.round(p.offsetTop - 56) + 'px','#nttBtn'); if (y0 && !RM) { const b = nb.getBoundingClientRect(); nb.animate([{ translate: (y0.left - b.left) + 'px ' + (y0.top - b.top) + 'px' }, { translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.28,.4,.1,1)' }); } }   /* 家教鍵會蓋到打字列左邊的麥克風：移到打字列上面 */
      if (x != null) { window.__ntVar('--lnPx', Math.round(x) + 'px','#v15kb,#inkBar'); window.__ntVar('--lnPy', Math.round(y) + 'px','#v15kb,#inkBar'); } }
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

/* 語音模式的操作（12/25 夜 Richard：語音線的排布和交互作用要更好、操作手勢更少更短、更直覺）
   根因：老師講話時沒有「按一下就停」；最大那顆語音鍵按下去是直接下課；想說「看不懂」要先碰畫面叫出按鍵、再伸到右上角。
   現在整條線就是操作的地方，不用先叫出按鍵：
     點一下線（或語音鍵）＝停，再點一下＝繼續
     線往左滑＝再講一次、往右滑＝往下
   只有兩種狀態（Richard 12/27：中間那顆太複雜，停住後打開麥克風可以講話，按鍵卻還顯示停住）：
     上課中＝老師會講、麥克風在聽，按鍵是聲音的波形加暫停；停住＝老師不講、麥克風關著，按鍵是「繼續」。
     根因：老師停沒停和麥克風開沒開是兩個各自獨立的開關。現在只看 P：停住時不管從哪裡打開麥克風，都等於按繼續；「按住說話」拿掉，按多久都算點一下。
     嘴巴說「暫停」也一樣整個停住；說「等一下」「讓我想一下」是老師在等你，麥克風還在聽，不算停住。
   線上不放字鍵（Richard 12/26 要求拿掉「再講一次、看不懂、慢一點、往下」），那些話用說的。看得到的鍵只有語音鍵和「下課」：
   平板的「下課」是圓鍵，在左下日曆鍵的右邊、一樣大，兩顆對稱排在「幾張」縮圖下面；手機在語音鍵右邊。平常只有線，碰一下畫面才出現。
   停：借用核心「你開口時先停住」那一套（holdOn），聲音停在原處、畫面不動、不叫 AI；再點一下從停的地方接著播。
   3 分鐘還沒回來就改成一般的暫停，讓「太久沒動就下課」照常計時。
   iPad：不看 PointerEvent.width。手勢區離左右邊緣 32px、不在畫面最下緣，避開系統手勢。 */
(() => {
  const LN = window.__ntLine; if (!LN || !LN.v) return; const V = LN.v, PL = V.pl, $ = i => document.getElementById(i), B = document.body, H = document.documentElement;
  const el = (t, id, h) => { const e = document.createElement(t); if (id) e.id = id; if (h) e.innerHTML = h; return e; };
  const typing = () => B.classList.contains('quiet') || B.classList.contains('agnv'), land = () => B.classList.contains('v15land'), T = () => window.__triLive || null;
  const css = el('style', 'lnVoiceCss'); css.textContent = `
  html.lnHd body.live #triThink#triThink#triThink,html.ln body.live #triThink.lnOff#triThink{opacity:0!important;transition:none!important}
  #lnGoB{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  #lnHit{position:fixed;z-index:5;left:32px;right:32px;height:48px;display:none;touch-action:none;cursor:pointer;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}#lnHit.on{display:block}
  html.ln body.live #vbtn#vbtn{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  #lnEnd{all:unset;box-sizing:border-box;position:fixed;z-index:20;left:var(--lnEx,64px);top:calc(var(--lnCy,0px) - var(--lnCo,66px));width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:600;white-space:nowrap;background:var(--pane,#fff);color:var(--ink,#111);touch-action:manipulation;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;opacity:0;visibility:hidden;pointer-events:none;transition:top .55s cubic-bezier(.28,.4,.1,1),opacity .5s ease,visibility 0s .5s}
  #lnEnd.on{opacity:1;visibility:visible;pointer-events:auto;transition:top .55s cubic-bezier(.28,.4,.1,1),opacity .3s ease .18s,visibility 0s}
  #lnEnd:focus-visible{outline:2px solid var(--ln);outline-offset:2px}
  /* 手機：下課在語音鍵右邊，和左邊的「＋」對稱 */
  body.v15m #v15kb#v15kb #lnEnd#lnEnd{position:static;order:9;flex:none;width:52px;height:52px;padding:0;border-radius:50%;justify-content:center;font-size:14px;display:none;color:var(--ink,#111)!important;transform:none!important;background:color-mix(in srgb,var(--ink,#111) 7%,var(--pane,#fff))}
  html.lnGo body.v15m.live:not(.agnv):not(.agtype) #v15kb#v15kb #lnEnd#lnEnd{display:flex;opacity:1;visibility:visible;pointer-events:auto}html.lnS body.v15m #v15kb#v15kb #lnEnd#lnEnd{pointer-events:none}
  html.ln.lnGo body.v15m.live:not(.agnv):not(.agtype):not(.v15land) #v15kb#v15kb #vbtn#vbtn#vbtn{width:124px!important}
  html.lnGo body.v15m.v15land.live:not(.agnv):not(.agtype) #v15kb#v15kb{bottom:calc(50% - 108px)!important}body.v15m.v15land #v15kb#v15kb #lnEnd#lnEnd{height:44px}   /* 橫拿多了一顆「下課」，整條往下讓出右上角的「⋯」 */
  /* 語音鍵上看得出按下去會怎樣：老師在講＝暫停的兩槓，停住＝繼續 */
  #vbtn>.lnGl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:9px;font-style:normal;font-size:16px;font-weight:650;color:var(--gdMicOn,var(--gdOn,var(--pane,#fff)));pointer-events:none}
  #vbtn>.lnGl :is(path,rect){fill:currentColor!important;stroke:none!important}
  #vbtn#vbtn#vbtn>.lnGl svg{width:18px;height:18px;opacity:1!important;transform:none!important;stroke:none!important;fill:currentColor;flex:none}
  #vbtn>.lnGl>*{transition:opacity .2s ease,scale .55s cubic-bezier(.28,.4,.1,1)}
  #vbtn>.lnGl .pa{position:absolute;right:20px;display:grid;opacity:0;scale:.6}#vbtn>.lnGl .go{display:flex;align-items:center;gap:9px;opacity:0;scale:.8}
  body.v15m #vbtn>.lnGl .pa{right:14px}body.v15land #vbtn>.lnGl .pa{right:auto;bottom:12px}body.v15land #vbtn>.lnGl .go span{display:none}body.v15m #vbtn#vbtn#vbtn>.lnGl svg{width:16px;height:16px}
  #vbtn[data-g=pause]>.lnGl .pa,#vbtn[data-g=go]>.lnGl .go{opacity:1;scale:1}#vbtn .v15wv{translate:0 0}
  #vbtn[data-g=pause] .v15wv{translate:-13px 0}body.v15m #vbtn[data-g=pause] .v15wv{translate:-11px 0}body.v15land #vbtn#vbtn[data-g=pause] .v15wv{translate:0 -12px}
  html #vbtn#vbtn#vbtn[data-g=go] .v15wv{opacity:0!important}
  /* 聽到的字、手勢的名字：貼在線的上方 */
  #lnWd,#lnCue{position:fixed;z-index:21;pointer-events:none;white-space:nowrap;opacity:0;transition:opacity .2s ease}#lnWd.on,#lnCue.on{opacity:1}
  #lnWd{max-width:min(620px,calc(100vw - 48px));overflow:hidden;direction:rtl;text-overflow:ellipsis;translate:-50% 0;font-size:17px;line-height:26px;font-weight:550;color:var(--ink,#111)}#lnWd bdi{direction:ltr;unicode-bidi:isolate}body.v15m #lnWd{font-size:15px;line-height:22px}
  #lnCue{left:0;top:0;height:30px;padding:0 16px;border-radius:15px;display:flex;align-items:center;font-size:15px;font-weight:650;background:var(--gdP,var(--pane,#fff));color:var(--gdInk,var(--ink,#111));box-shadow:var(--gdPs,0 4px 14px rgba(0,0,0,.14))}body:not(.v15m) #lnCue{height:38px;border-radius:19px;padding:0 20px}#lnCue.go{background:var(--gdM,var(--ink,#111));color:var(--gdOn,var(--pane,#fff));box-shadow:var(--gdMs,none)}
  @media(prefers-reduced-motion:reduce){#lnEnd,#lnCue,#lnWd,#vbtn>.lnGl>*{transition:none!important}}`;
  document.head.append(css);

  /* ---------- 說的話 ---------- */
  const SAY = {
    again: ['再講一次', '剛才那句再說一次'], next: ['往下', '這裡我會了，跳過，直接教下一個重點。']
  };
  const hit = el('div', 'lnHit'), end = el('button', 'lnEnd', '下課'), cue = el('div', 'lnCue'), wd = el('div', 'lnWd', '<bdi></bdi>');
  hit.setAttribute('aria-hidden', 'true'); end.type = 'button'; wd.setAttribute('aria-hidden', 'true'); cue.setAttribute('aria-hidden', 'true');
  B.append(hit, end, wd, cue);
  const send = k => { quietHint(); leave(); V.say(SAY[k][1]); LN.tick(); };
  /* 「已停下，說『繼續』接著上」：語音鍵自己會變成「繼續」，不用再寫一次 */
  const quietHint = () => setTimeout(() => { try { window.__triHint && window.__triHint('', 1); } catch (e) {} }, 0);
  /* 手掌靠在旁邊時，瀏覽器會把大面積的觸控吸到最近的鍵上：落點在鍵外面，又是一大片或靠很久，就不是要下課 */
  let nearPalm = false, nearT = 0; end.addEventListener('pointerdown', e => { const r = end.getBoundingClientRect(); nearT = 0; if (e.pointerType === 'touch' && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) nearT = Math.max(e.width, e.height) > 50 ? 1 : performance.now(); }); end.addEventListener('pointerup', () => { nearPalm = nearT === 1 || nearT > 1 && performance.now() - nearT > 500; });
  end.onclick = e => { e.stopPropagation(); if (nearPalm) { nearPalm = false; return; } const v = $('vbtn'); if (V.live() && v) v.click(); };   /* 程式按的 click：走原本的「結束」 */

  /* ---------- 停／繼續 ---------- */
  const micP = () => !!(window.__micPaused && window.__micPaused()), micSet = p => { if (micP() !== p) { const b = $('mxMicP'); if (b) b.click(); } };
  const canStop = () => V.live() && !typing() && V.lesson() && !!T();
  let P = null, micAuto = false, seen = null;   /* P＝停住（vc 有值：聲音凍在半路；沒有：老師本來就沒在講，走核心的「暫停」）；micAuto＝麥克風是停住時由這裡關的；seen＝已經處理過的那次「暫停」 */
  const micBack = () => { if (micAuto) { micAuto = false; micSet(false); } }, mute = () => { if (!micP()) { micAuto = true; micSet(true); } };
  /* 別的地方讓老師又動了（打字問、按了別的鍵、斷線、下課）：這裡跟著回到上課中 */
  window.__ntHold = () => { if (!P) return null; const t = T(), ok = t && t === P.t && V.live() && (P.vc ? t.held && t.vc === P.vc : t.awayQ || performance.now() - P.at < 1200); if (!ok) { P = null; micBack(); } return P; };
  const leave = () => { const p = window.__ntHold(); P = null; if (p) { if (p.vc) p.t.vc = null; seen = p.t.awayQ; } micBack(); return p; };   /* 接下來那句話會自己把停住的聲音丟掉 */
  const sayStop = () => { V.say('暫停'); quietHint(); };
  function stop() { const t = T(); if (window.__ntHold()) return; if (t.awayQ) { P = { t, vc: null, k: 'pause', at: performance.now() }; mute(); return; }
    const vc = { at: performance.now(), timer: 0, ext: 1, until: 1e15 }; if (t.vc) clearTimeout(t.vc.timer); let ok = false; try { t.vc = vc; ok = !!t.held || t.holdOn(); } catch (e) { console.warn('[voice] hold', e); }
    if (!ok) { t.vc = null; sayStop(); } P = { t, vc: ok ? vc : null, k: 'pause', at: performance.now() }; mute(); }
  function goOn() { const p = leave(); if (!p) return; if (p.vc) p.t.holdOff('按了繼續'); else V.say('好了，繼續'); }
  window.__ntResume = () => { goOn(); H.classList.remove('lnHd'); };
  const rest = () => { const t = T(), q = t && t.awayQ; if (!window.__ntHold()) { if (q && q.k === 'pause' && q !== seen && canStop() && !t.playing()) { P = { t, vc: null, k: 'pause', at: performance.now() }; mute(); quietHint(); } return; }
    if (!micP()) { micAuto = false; goOn(); LN.tick(); return; }   /* 停住時打開麥克風＝繼續 */
    if (P.vc && performance.now() - P.at > 180000) { t.vc = null; P.vc = null; P.at = performance.now(); sayStop(); } };
  function toggle() { if (!canStop()) return false; if (window.__ntHold()) goOn(); else stop(); H.classList.toggle('lnHd', !!V.held()); words(); LN.tick(); paint(); return true; }

  /* ---------- 線的反應 ---------- */
  const ring = x => { if (land()) return; PL.on = PL.k = 0; if (!PL.live) PL.sx = x; PL.x = PL.x0 = x; PL.vy -= 560; PL.live = 1; V.kick(); };
  /* 滑動時：手勢的名字串在線上固定的位置，選離手指遠的那一邊，不會被手指遮住也不會壓到圖和題目 */
  const label = (t, go, x) => { const on = !!t; if (on) { const q = V.geo(), ph = B.classList.contains('v15m'), was = cue.classList.contains('on'); if (cue.textContent !== t) cue.textContent = t;
      const w = cue.offsetWidth, d = ph ? q.W * .28 : Math.min(250, q.W * .32); if (!was) cue._s = g.x > q.cen ? -1 : 1; cue.style.transform = `translate(${Math.round(Math.max(16, Math.min(q.W - w - 16, q.cen + cue._s * d - w / 2)))}px,${Math.round(q.LY - cue.offsetHeight / 2)}px)`; }
    cue.classList.toggle('go', !!go); cue.classList.toggle('on', on); };

  /* ---------- 手勢：線和語音鍵共用 ---------- */
  const FAR = 52, LONG = 1200; let g = null, doneAt = -1e9, upX = 0, upY = 0, upSrc = '';
  /* 誤觸：筆正在寫（學習頁或並排的筆記）和寫完 1.5 秒內，線讓開給筆，靠上來的手掌也不算；一大片的接觸是手掌，不是手指 */
  const PALM = /NoteThingsIOS/.test(navigator.userAgent) ? 50 : 84;   /* iPad 外殼把接觸面乘過 .38（ios/App/pencil.js），界線要跟著小；兩個數字都是估的，寧可漏擋手掌也不要擋到手指 */
  let penAt = -1e9, penTm = 0; const writing = () => performance.now() - penAt < 1500, palm = e => e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > PALM;
  const penSee = e => { if (e.pointerType !== 'pen' || !e.buttons || (e.target.closest && e.target.closest('#lnHit,button,input,textarea'))) return; if (writing() && performance.now() - penAt < 200) return; penAt = performance.now(); hit.style.pointerEvents = 'none'; clearTimeout(penTm); penTm = setTimeout(penOff, 1500);
    if (g) drop(); };   /* 手掌先靠到線、筆才落下：不算 */
  const penOff = () => { if (writing()) { penTm = setTimeout(penOff, 300); return; } hit.style.pointerEvents = ''; };
  const penOn = w => { try { if (w.__ntPenW === window) return; w.__ntPenW = window; ['pointerdown', 'pointermove'].forEach(t => w.addEventListener(t, penSee, { capture: true, passive: true })); } catch (e) {} };
  const penAll = () => { penOn(window); try { if (parent !== window) parent.document.querySelectorAll('iframe').forEach(f => f.contentWindow && penOn(f.contentWindow)); } catch (e) {} };
  function down(e, src) {
    if (!e.isPrimary || e.button) { if (g) drop(); return; } if (palm(e) || writing() && src !== 'mic') return; if (!canStop()) return; if (g) drop();
    g = { id: e.pointerId, src, x: e.clientX, y: e.clientY, ts: e.timeStamp, m: '' }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
    if (!PL.live) PL.sx = e.clientX; Object.assign(PL, { on: 1, live: 1, x: e.clientX, x0: e.clientX, y: 3, k: 0 }); V.kick();
  }
  const act = () => !g ? '' : g.m === 'x' ? (g.dx < 0 ? 'again' : 'next') : '';
  function move(e) {
    if (!g || e.pointerId !== g.id) return; const dx = g.dx = e.clientX - g.x, dy = g.dy = e.clientY - g.y;
    if (!g.m && Math.hypot(dx, dy) > 12) { g.m = Math.abs(dx) > Math.abs(dy) && !land() ? 'x' : 'no';   /* 橫拿的線貼著畫面底，滑動會和系統手勢打架，只收點一下 */ }
    const far = g.m === 'x' ? Math.abs(dx) : 0, go = far >= FAR; g.go = go;
    PL.x = e.clientX; PL.y = 30 * Math.tanh(dy / 46); PL.k = g.m === 'x' ? Math.min(1, far / FAR) * (go ? 1.25 : 1) : 0; V.kick();   /* 越拉越緊 */
    const a = act(); if (a && far > 14) label(SAY[a][0], go, e.clientX); else label('');
  }
  function free() { if (!g) return; PL.on = 0; label(''); g = null; V.kick(); }
  const drop = free;
  function up(e) {
    if (!g || e.pointerId !== g.id) return; const G = g, ms = e.timeStamp - G.ts, v = Math.abs(G.dx || 0) / Math.max(1, ms), a = act(), quick = G.m === 'x' && v > .45 && Math.abs(G.dx) > 30; doneAt = performance.now(); upX = e.clientX; upY = e.clientY; upSrc = G.src; if (!G.m) PL.vy -= 520; free();
    if (!G.m) { if (G.src === 'mic' || ms < LONG) toggle(); return; } if (!(G.go || quick)) return;   /* 在線上靠了很久＝手掌，不算點 */
    if (a === 'next' && V.held()) toggle(); else if (a) send(a);
  }
  const wire = (n, src) => { n.addEventListener('pointerdown', e => down(e, src)); n.addEventListener('pointermove', move); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', drop); n.addEventListener('contextmenu', e => { if (V.live()) e.preventDefault(); }); };
  /* 按線會叫出按鍵：放開時瀏覽器補的那下 click 不可以落在剛冒出來的鍵上 */
  hit.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('click', e => { if (e.isTrusted && performance.now() - doneAt < 400 && upSrc === 'line' && Math.hypot(e.clientX - upX, e.clientY - upY) < 14) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  wire(hit, 'line'); wire($('lnGoB'), 'line');   /* 停久了只剩的小顆「繼續」蓋在線上，手勢要跟線一樣 */ const vb = $('vbtn'); wire(vb, 'mic');
  /* 語音鍵：上課中手指按的不再是「下課」。程式按的 click（下課鍵、斷線重試、切頁）照舊 */
  addEventListener('click', e => { const v = e.isTrusted && e.target.closest && e.target.closest('#vbtn'); if (!v || !canStop()) return; e.preventDefault(); e.stopImmediatePropagation(); if (performance.now() - doneAt > 700) toggle(); /* 鍵盤 Enter */ }, true);
  /* 外接鍵盤的空白鍵＝停／繼續；焦點可能在外框 */
  const space = e => { if (e.code !== 'Space' || e.repeat || !canStop() || V.busy() || /INPUT|SELECT|TEXTAREA|BUTTON|IFRAME/.test((e.view.document.activeElement || {}).tagName || '')) return; e.preventDefault(); e.stopImmediatePropagation(); toggle(); };
  addEventListener('keydown', space, true); try { if (parent !== window) parent.addEventListener('keydown', space, true); } catch (e) {}

  /* ---------- 聽到的字：你說話時貼在線上，老師接話就收 ---------- */
  let last = '', heardAt = 0; const clean = s => String(s || '').trim().replace(/[。．.]$/, '');
  window.__ntHear = () => V.live() && V.asking() && V.state() === 'listen' && performance.now() - heardAt < 4000 ? clean(last) : '';
  const words = () => { const h = window.__triHeard || '', st = V.state(); if (h !== last) { last = h; if (h && st === 'listen') { heardAt = performance.now(); if (V.asking()) LN.tick(); } } const n = performance.now(), on = !!last && V.live() && V.lesson() && !typing() && st === 'listen' && n - heardAt < 2600 && !V.busy();
    if (on) { const t = clean(last), b = wd.firstChild; if (b.textContent !== t) b.textContent = t; const q = V.geo(); wd.style.left = Math.round(land() ? q.W / 2 : q.cen) + 'px'; wd.style.top = Math.round(land() ? 14 : V.quiet() ? q.LY - (B.classList.contains('v15m') ? 40 : 56) : B.classList.contains('v15m') ? q.LY - 40 : q.LY - 76) + 'px'; } wd.classList.toggle('on', on); const th = $('triThink'); if (th) th.classList.toggle('lnOff', on || !!V.held()); };

  /* ---------- 擺位置：跟著線走 ---------- */
  const gl = el('em', '', '<b class="pa"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2.500" width="3.600" height="11" rx="1.500"/><rect x="9.400" y="2.500" width="3.600" height="11" rx="1.500"/></svg></b><b class="go"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.600v10.800c0 .8.9 1.300 1.600.8l7.800-5.400a1 1 0 0 0 0-1.600L5.600 1.800C4.900 1.300 4 1.800 4 2.600z"/></svg><span>繼續</span></b>'); gl.className = 'lnGl'; vb.append(gl);
  let nu = false;   /* 前三堂課：第一次輪到學生回答時，再讓按鍵出來一次，看得到麥克風在聽 */
  let key = '', lb = '', nm0 = vb.getAttribute('aria-label') || '語音';
  function paint() {
    const q = V.geo(), ph = B.classList.contains('v15m'), live = V.live(), les = V.lesson(), ty = typing(), busy = V.busy(), quiet = V.quiet(), t = T(), h = live && !!V.held(), st = V.state();
    const wait = !!(live && les && !h && st === 'listen' && t && t.cont && t.cont.asked && !(t.playing && t.playing())); if (wait && nu) { nu = false; V.wake(); }   /* 老師問完、正在等你 */
    const base = live && les && !ty && !busy, two = live && !ty && !ph;
    const gs = !live || ty ? '' : h ? 'go' : les ? 'pause' : ''; const nm = gs === 'go' ? '繼續' : gs === 'pause' ? '暫停' : live ? '結束' : nm0; if (vb.dataset.g !== gs || nm !== lb) { vb.dataset.g = gs; vb.setAttribute('aria-label', lb = nm); }
    const kb = $('v15kb'); if (ph && kb && end.parentNode !== kb) kb.prepend(end); else if (!ph && end.parentNode !== B) B.append(end);
    const k = [Math.round(q.LY), Math.round(q.cen), q.W, ph, two, quiet, base, live && !ty && !busy && !quiet].join(); if (k === key) return; key = k;
    hit.classList.toggle('on', base); hit.style.top = Math.round(q.LY - (land() ? 30 : 24)) + 'px'; hit.style.height = land() ? '44px' : '';
    H.classList.toggle('lnTwo', two); end.classList.toggle('on', live && !ty && !quiet && (two || !busy));   /* 平板：跟旁邊的日曆鍵同進退 */
  }
  /* 前三堂課：老師第一次開口後，按鍵自己出現一次，幾秒後照原本的規則退場 */
  let shown = false; const first = () => { if (!V.live()) { shown = nu = false; return; } if (shown || !V.lesson() || V.state() !== 'speak' || typing() || V.busy()) return; shown = true; let n = 3; try { n = +(localStorage.getItem('nt_vkeys') || 0); if (n < 3) localStorage.setItem('nt_vkeys', n + 1); } catch (e) {} if (n < 3) nu = true; if (n < 3) setTimeout(() => { if (V.live() && !V.held()) V.wake(); }, 900); };
  let tm = 0; const run = () => { clearInterval(tm); tm = 0; if (!V.live()) { first(); P = null; micBack(); } else penAll(); rest(); if (V.live() && !H.classList.contains('u2off')) tm = setInterval(() => { words(); rest(); first(); paint(); }, 150); words(); paint(); };
  let was = ''; new MutationObserver(() => { const k = ['live', 'quiet', 'agnv', 'v15m', 'v15land', 'agmenu', 'mxMicPaused'].map(c => B.classList.contains(c) ? 1 : 0).join('') + B.dataset.ux; if (k === was) return; was = k; run(); }).observe(B, { attributes: true, attributeFilter: ['class', 'data-ux'] });
  new MutationObserver(() => { if (V.live()) { if (!tm) run(); else paint(); } }).observe(H, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', () => setTimeout(paint, 0)); run();
  window.__ntVoice = { toggle, send, st: () => ({ g: vb.dataset.g, held: !!V.held(), hit: hit.classList.contains('on') }) };
})();

/* 按鍵和聲音線的連貫動畫（12/22 Richard：按麥克風只有它在轉，旁邊的鍵直接瞬移；要有連貫動畫感）
   根因（逐格錄出來的）：
   1. 語音鍵的寬度過渡被 ux.js 後來整組改寫的 transition 蓋掉 → 圓變膠囊只用一格。
   2. 旁邊的鍵靠 0.3 秒、0.5 秒輪詢才重排 → 先被膠囊壓住，再跳過去；首頁的線也要等 0.4 秒輪詢才開始動。
   3. 連線那段只有光圈在轉，要等連上才一次換完版面。
   做法：html.lnGo＝「按下去到結束」這整段。按下的當下就換版面，語音鍵用寬度過渡，旁邊的鍵每一格跟著它；換位置的鍵從舊位置滑到新位置。
   只管外觀，不碰語音連線；連線失敗 0.9 秒內沒進入連線狀態就自己回到首頁。nt_dev_line=0 時整支不跑。 */
(() => {
  const LN = window.__ntLine; if (!LN) return;
  const H = document.documentElement, B = document.body, $ = i => document.getElementById(i), RM = matchMedia('(prefers-reduced-motion:reduce)');
  const EZ = 'cubic-bezier(.28,.4,.1,1)', T = 480, st = document.createElement('style'); st.id = 'lnFlowCss';
  const mic = 'width .48s ' + EZ + ',height .48s ' + EZ + ',background-color .2s ease,box-shadow .25s ease,scale .28s cubic-bezier(.28,.4,.1,1)';
  st.textContent = `
  html.ln body.ux #vbtn#vbtn#vbtn#vbtn{transition:${mic}!important}
  html.ln.lnGo body:not(.v15m) #vbtn#vbtn{width:184px!important}
  html.lnGo #vbtn#vbtn svg{opacity:0!important;transform:scale(.5)!important}html.lnGo #vbtn#vbtn .v15wv{opacity:1!important}
  html.ln:not(.lnGo) #vbtn .v15wv{opacity:0!important;transition:opacity .12s!important}
  html.lnGo body[data-ux=conn] #vbtn .v15wv i{animation:lnConn 1.1s ease-in-out infinite}
  ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `html.lnGo body[data-ux=conn] #vbtn .v15wv i:nth-child(${i}){animation-delay:${(i * .09).toFixed(2)}s}`).join('')}
  
  html.ln body :is(#mxKb,#mxMicP){transition:opacity .28s ease,visibility .28s,translate .42s ${EZ},scale .42s ${EZ},background-color .25s,color .25s!important}
  html.ln.lnGo body #mxMicP#mxMicP{transition-delay:.15s,0s,0s,0s,0s,0s!important}   /* 等語音鍵拉開、位置空出來再淡進來，兩顆不疊在一起 */
  html.ln body.u2home:not(.v15m) #mxMicP{translate:-62px 0;scale:.5}
  html.ln body #cvBar{transition:opacity .35s ease,visibility .35s,translate .42s ${EZ}}
  html.ln body.u2home:not(.v15m) #cvBar{translate:18px 0}
  html.ln body #nttBtn#nttBtn{interpolate-size:allow-keywords;overflow:hidden;transition:top .42s ${EZ},left .48s ${EZ},width .48s ${EZ},padding .48s ${EZ},opacity .3s ease,visibility .3s,scale .15s,background-color .2s,color .2s!important}
  html.ln body #nttBtn svg{flex:none}html.ln body #nttBtn span{transition:opacity .22s ease}html.ln body:not(.v15m):not(.u2home) #nttBtn span{opacity:0}
  html.ln body.v15m #v15kb #agPlus#agPlus{max-width:52px;max-height:52px;transition:width .48s ${EZ},height .48s ${EZ},max-width .48s ${EZ},max-height .48s ${EZ},opacity .22s ease,background .2s,rotate .4s!important}
  html.ln body.v15m #v15kb{transition:width .45s ${EZ},left .45s ${EZ},right .45s ${EZ},padding .45s ${EZ},gap .48s ${EZ}}
  /* 手機上課中「＋」留著：打字、拍照都在裡面，以前一開始上課就收掉，要先結束才能拍題目 */
  html.ln body.v15m:is(.live,.v15m):not(.agnv):not(.agtype) #v15kb#v15kb#v15kb{gap:8px!important}
  html.ln body.v15m:not(.agnv):not(.agtype) #v15kb#v15kb#v15kb #agPlus#agPlus#agPlus{width:52px!important;height:52px!important;max-width:52px!important;max-height:52px!important;opacity:1;pointer-events:auto}
  /* ＋選單收起：原本 .agmenu 一拿掉就 display:none，選單一格就不見（只有這個選單漏了 lnBye）→ 收的時候留著排版，選項也不要先淡掉 */
  html.ln body.ui2 #agMenu.lnBye:not([data-q]){display:flex!important}html.ln body.ui2 #agMenu.lnBye .gr button{opacity:1!important;translate:none!important;transition:none!important}
  html.ln body.v15m.v15land:not(.agnv):not(.agtype) #agMenu#agMenu{top:66px;bottom:auto!important;max-height:calc(100vh - 82px)!important}   /* 橫拿時膠囊是直的，用它的高度當底邊會把選單切掉一半 */
  html.ln.lnS body.v15m #v15kb#v15kb #agPlus#agPlus#agPlus{pointer-events:none}
  html.ln.lnGo body.v15m:not(.agnv):not(.agtype):not(.v15land) #v15kb#v15kb #vbtn#vbtn#vbtn{flex:none!important;width:148px!important;height:52px!important;border-radius:26px!important}
  html.ln.lnGo body.v15m.v15land:not(.agnv):not(.agtype) #v15kb#v15kb #vbtn#vbtn#vbtn{flex:none!important;width:52px!important;height:96px!important;border-radius:26px!important}
  @media(prefers-reduced-motion:reduce){html.ln body :is(#vbtn#vbtn#vbtn#vbtn,#mxKb,#mxMicP,#cvBar,#nttBtn#nttBtn,#v15kb,#agPlus){transition:none!important}}`;
  document.head.append(st);

  const phone = () => B.classList.contains('v15m'), quiet = () => B.classList.contains('quiet'), box = e => { const r = e && e.getBoundingClientRect(); return r && r.width && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
  const run = (e, k, o) => { if (!e || RM.matches || !e.animate) return null; return e.animate(k, Object.assign({ duration: T, easing: EZ }, o)); };

  /* ---------- 旁邊的鍵每一格跟著語音鍵（量排版位置，不含按下縮小） ---------- */
  let ro = null;
  const follow = () => { const v = $('vbtn'), k = $('mxKb'), p = v && v.offsetParent; if (!p || !k || phone() || quiet() || !v.offsetWidth) return; const q = p.getBoundingClientRect(), x = Math.round(q.left + p.clientLeft + v.offsetLeft - 74) + 'px'; if (k.style.left !== x) k.style.left = x; };
  const watch = () => { const v = $('vbtn'); if (!v || !window.ResizeObserver || (ro && ro.v === v)) return; ro && ro.disconnect(); ro = new ResizeObserver(follow); ro.v = v; ro.observe(v); };

  /* ---------- 首頁的「＋」和上課的工具列是同一個東西：開始時飛過去再展開 ---------- */
  const plus = () => box(document.querySelector('#inkBar button[data-t=add]'));
  function fly(old) {
    const bar = $('inkBar'); bar && bar.getAnimations().forEach(a => { if (a.id === 'lnFly') a.cancel(); });   /* 還在飛的先停，不然會把飛到一半的位置算成終點 */
    const p = plus(); if (!old || !bar || !p || phone()) return; const r = bar.getBoundingClientRect(), dx = old.left + old.width / 2 - p.left - p.width / 2, dy = old.top + old.height / 2 - p.top - p.height / 2; if (Math.hypot(dx, dy) < 3) return;
    const big = r.height > p.height * 1.6, a = run(bar, big ? [{ opacity: 0, translate: '14px 0' }, { opacity: 1, translate: '0 0' }] : [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: big ? 320 : 420 }); if (a) a.id = 'lnFly';
  }

  /* ---------- 開始／結束 ---------- */
  let hold = 0, bye = 0, tm = 0;
  const want = () => { const n = performance.now(); if (n < bye) return false; return B.classList.contains('live') || (!quiet() && (B.dataset.ux === 'conn' || n < hold)); };
  /* 回到首頁時，直的工具列原本一格就不見 → 留一份影子往右淡出（外觀照抄，因為換成首頁後它的樣式就變了） */
  const KEEP = ['display', 'placeItems', 'width', 'height', 'margin', 'padding', 'border', 'borderRadius', 'background', 'color', 'opacity', 'fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'boxShadow', 'boxSizing'];
  function ghost(e) {
    const r = e && e.getBoundingClientRect(), c = r && getComputedStyle(e); if (!r || r.height < 90 || +c.opacity < .4 || RM.matches) return null;
    const g = e.cloneNode(true), a = e.querySelectorAll('*'); g.querySelectorAll('*').forEach((n, i) => { const q = getComputedStyle(a[i]); KEEP.forEach(k => { n.style[k] = q[k]; }); });
    g.removeAttribute('id'); g.inert = true; g.style.cssText = `position:fixed;z-index:19;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:${c.gap};padding:${c.padding};border-radius:${c.borderRadius};background:${c.background};box-shadow:${c.boxShadow};pointer-events:none`; return g;
  }
  function sync() {
    watch(); const on = want(); if (H.classList.contains('lnGo') === on) return; const old = plus(), gh = on || phone() ? null : ghost($('inkBar'));
    H.classList.toggle('lnGo', on); try { window.__u2home && window.__u2home(); } catch (e) {} LN.tick(); follow(); if (gh && B.classList.contains('u2home')) { B.append(gh); const a = run(gh, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '18px 0' }], { duration: 260, fill: 'forwards' }); if (a) a.onfinish = () => gh.remove(); else gh.remove(); }
    if (on) fly(old); else if (!phone()) run(document.querySelector('#inkBar button[data-t=add]'), [{ scale: .3, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 340, delay: 150, fill: 'backwards' });   /* 等語音鍵縮回圓形才冒出來，不然會壓在膠囊上 */
  }
  const later = ms => { clearTimeout(tm); tm = setTimeout(sync, ms); };
  addEventListener('click', e => { const v = e.target.closest && e.target.closest('#vbtn'); if (!v || quiet()) return; const n = performance.now(); if (want()) { bye = n + 700; hold = 0; later(720); } else { bye = 0; hold = n + 900; later(920); } sync(); }, true);

  /* ---------- 切打字／切回語音（平板）：原本的淡掉、新的淡進來，位置只移一點點 ---------- */
  const inBar = () => [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth);
  let away = []; const back = () => { away.forEach(a => a && a.cancel()); away = []; };
  const leave = L => { back(); away = L.filter(box).map(e => run(e, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 8px' }], { duration: 200, easing: 'ease-in-out', fill: 'forwards' })); setTimeout(back, 900); };
  const gather = () => { if (!phone()) leave([$('mxKb'), $('mxMicP')]); }, shut = () => setTimeout(() => { const p = inBar(); if (p && !phone()) leave([p]); }, 0);   /* 晚一拍才放，蓋過它原本的退場 */
  addEventListener('click', e => { if (!e.target.closest) return; if (e.target.closest('#mxKb')) gather(); else if (e.target.closest('.mxVoice') && quiet()) shut(); }, true);
  let q0 = quiet();
  const mode = () => { const q = quiet(); if (q === q0) return; q0 = q; const old = plus(); back(); LN.tick(); if (phone()) return; run($('cvBar'), [{ opacity: 0, translate: q ? '0 -8px' : '0 8px' }, { opacity: 0, translate: q ? '0 -8px' : '0 8px', offset: .3 }, {}], { duration: 420 }); fly(old);
    const up = [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }]; if (q) run(inBar(), up, { duration: 280 }); else { follow(); [$('mxKb'), $('mxMicP')].filter(box).forEach(e => run(e, up, { duration: 280 })); } };

  /* 暫停收音：圖示換掉時整顆鍵輕輕彈一下，顏色一起過渡 */
  let p0 = B.classList.contains('mxMicPaused');
  const pause = () => { const p = B.classList.contains('mxMicPaused'); if (p === p0) return; p0 = p; const b = $('mxMicP'); if (box(b)) run(b, [{ scale: 1 }, { scale: 1.14, offset: .35 }, { scale: 1 }], { duration: 320 }); };

  /* 上課、下課換畫面：家教模式那顆從原本的高度走到新的位置（定位方式從 top 換成 bottom，transition 接不起來，所以量兩次補上） */
  let tb = null, uh = B.classList.contains('u2home'); addEventListener('pointerdown', () => { const b = $('nttBtn'); tb = b && +getComputedStyle(b).opacity > .5 ? b.getBoundingClientRect() : null; }, { capture: true, passive: true });
  const move = () => { const u = B.classList.contains('u2home'); if (u === uh) return; uh = u; const b = $('nttBtn'), a = tb; if (!b || !a) return; const r = b.getBoundingClientRect(), y = a.top - r.top, x = a.left - r.left; if (Math.abs(x) + Math.abs(y) > 3) run(b, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }]); };

  new MutationObserver(() => { mode(); pause(); move(); sync(); }).observe(B, { attributes: true, attributeFilter: ['class', 'data-ux'] });
  watch(); sync();
})();

/* 右上「更多」：一張看得懂的選單（12/22 Richard：一使用就知道怎麼用）
   以前按下去是把五、六顆沒有字的小圖示散到左邊和右上角。現在全部收在同一張卡：每一列有圖示和名字，開關看得到現在是開還是關。
   每一列都是按原本那顆鍵（原本的鍵留在頁面裡、只是看不到），功能一個都沒少，也不用另外維護一份邏輯。 */
(() => {
  const LN = window.__ntLine; if (!LN || !LN.more) return;
  const $ = i => document.getElementById(i), H = document.documentElement, B = document.body, RM = matchMedia('(prefers-reduced-motion:reduce)');
  const I = d => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const IC = {
    depth: I('<path d="M12 3.5 21 8l-9 4.5L3 8z"/><path d="m3 12 9 4.5 9-4.5M3 16l9 4.5 9-4.5"/>'),
    snd: I('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="w" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11"/><path class="x" d="m16 9.5 5 5m0-5-5 5"/>'),
    agent: I('<path d="m11 3 1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7z"/><path d="M18.5 15v5M16 17.5h5"/>'),
    note: I('<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4M9 12h6M9 16h4"/>'),
    chat: I('<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M8 9.5h8M8 12.5h5"/>'),
    look: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>'),
    plan: I('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4"/>'),
    use: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="15" cy="15" r="12" opacity=".22"/><circle class="on" cx="15" cy="15" r="12" stroke-linecap="round" transform="rotate(-90 15 15)"/></svg>',
    flow: I('<path d="M3 9c3-4 6-4 9 0s6 4 9 0M3 15.500c3-4 6-4 9 0s6 4 9 0"/>'),
    set: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>')
  };
  const css = document.createElement('style'); css.id = 'lnMenuCss'; css.textContent = `
  #lnMenu{position:fixed;z-index:40;top:calc(var(--v15st,var(--ntst,env(safe-area-inset-top,0px))) + 64px);right:16px;width:332px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 84px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;box-sizing:border-box;padding:10px;border-radius:28px;color:var(--gdInk,var(--ink,#111));font:15px/1.35 "Noto Sans TC","PingFang TC",system-ui,sans-serif;background:var(--pane,#fff);border:1px solid var(--line,rgba(127,127,127,.25));box-shadow:0 24px 60px -20px rgba(40,28,8,.45);opacity:0;visibility:hidden;pointer-events:none;transform-origin:calc(100% - 22px) -20px;transform:scale(.86) translateY(-10px);transition:opacity .16s ease,transform .28s cubic-bezier(.28,.4,.1,1),visibility 0s .2s}
  html.lnM #lnMenu{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .16s ease,transform .55s cubic-bezier(.28,.4,.1,1)}
  html.lnM body:not(.u2home) #inkBar#inkBar{opacity:0!important;pointer-events:none;transition:opacity .16s ease}   /* 選單會蓋到畫筆列：玻璃底下那顆黑點會透出來，選單開著就先收 */
  html.gd #lnMenu{background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border-color:transparent;box-shadow:var(--gdPanS)}
  #lnMenu button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
  #lnMenu button:focus-visible{outline:2px solid var(--ln);outline-offset:-2px}
  #lnMenu svg{flex:none;display:block}
  #lnMenu .tl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}
  #lnMenu .tl button{height:92px;padding:14px;border-radius:20px;display:flex;flex-direction:column;justify-content:space-between;background:var(--gdP,rgba(127,127,127,.1));box-shadow:var(--gdPs,none);transition:background-color .25s,color .25s,scale .28s cubic-bezier(.28,.4,.1,1)}

  #lnMenu .tl b{font-weight:600;font-size:15px;display:flex;justify-content:space-between;align-items:baseline}#lnMenu .tl em{font-style:normal;font-weight:500;font-size:13px;opacity:.74}
  #lnMenu .tl .on{background:var(--gdA,var(--pane,#fff));box-shadow:var(--gdAs,inset 0 0 0 1.5px var(--ink,#111))}#lnMenu .tl .on svg{color:var(--gdLn,currentColor)}
  #lnMenu .off .w,#lnMenu .tl :not(.off)>svg .x{display:none}
  #lnMenu .rw{display:flex;align-items:center;gap:14px;width:100%;min-height:50px;padding:0 14px;border-radius:16px;font-weight:500;transition:background-color .15s}
  #lnMenu .rw svg{opacity:.8}#lnMenu .rw span{flex:1;min-width:0}#lnMenu .rw em{font-style:normal;font-weight:500;font-size:13px;opacity:.74;font-variant-numeric:tabular-nums;white-space:nowrap}
  #lnMenu .rw:active{background:var(--gdF,rgba(127,127,127,.16))}@media(hover:hover){#lnMenu .rw:hover{background:var(--gdF,rgba(127,127,127,.10))}}
  #lnMenu .sg{display:flex;padding:3px;border-radius:15px;background:var(--gdF,rgba(127,127,127,.12));gap:2px}#lnMenu .sg button{min-width:44px;height:36px;padding:0 12px;border-radius:12px;font-size:13px;font-weight:600;text-align:center;opacity:.7;transition:opacity .2s,background-color .2s}#lnMenu .sg .on{opacity:1;background:var(--gdP,var(--pane,#fff));box-shadow:var(--gdPs,0 1px 4px rgba(0,0,0,.2))}
  #lnMenu .sb{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -10px 8px;padding:4px 10px}#lnMenu .sb button{flex:none;height:44px;padding:0 16px;border-radius:22px;font-weight:600;font-size:15px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:44px;background:var(--gdP,rgba(127,127,127,.1));box-shadow:var(--gdPs,none)}#lnMenu .sb{align-items:center}#lnMenu .sb{-webkit-mask:linear-gradient(90deg,transparent,#000 var(--ml,0px),#000 calc(100% - var(--mr,0px)),transparent);mask:linear-gradient(90deg,transparent,#000 var(--ml,0px),#000 calc(100% - var(--mr,0px)),transparent)}#lnMenu .sb i{flex:none;font-style:normal;font-size:13px;color:var(--mut);padding:0 4px 0 6px}#lnMenu .sb .on{box-shadow:var(--gdAs,inset 0 0 0 1.5px var(--ink,#111))}
  #lnMenu .sw7{display:grid;grid-template-columns:repeat(7,1fr);padding:2px 0 10px}#lnMenu .sw7 button{display:grid;justify-items:center;gap:6px;padding:4px 0;font-size:12px;line-height:1.2;white-space:nowrap;opacity:.8}#lnMenu .sw7 i{position:relative;width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(128,110,80,.35)}#lnMenu .sw7 u{position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:50%;box-shadow:0 0 0 2px var(--pane,#fff)}html.gd #lnMenu .sw7 u{box-shadow:0 0 0 2px var(--gdPanF)}#lnMenu .sw7 [aria-checked=true]{opacity:1;font-weight:600}#lnMenu .sw7 [aria-checked=true] i{outline:2px solid var(--ln);outline-offset:2.5px}
  #lnMenu .sw7 button:focus-visible{outline:2px solid var(--ln);outline-offset:-1px;border-radius:12px}#lnMenu .sw7 [aria-checked=true]:focus-visible{outline:none}
  #lnMenu .cus{display:flex;gap:8px;padding:0 10px 10px}#lnMenu .cus label{flex:1;display:flex;align-items:center;gap:8px;font-size:13px}#lnMenu .cus input{appearance:none;-webkit-appearance:none;width:34px;height:34px;padding:0;border:0;border-radius:12px;background:none;overflow:hidden}#lnMenu .cus input::-webkit-color-swatch-wrapper{padding:0}#lnMenu .cus input::-webkit-color-swatch{border:1px solid rgba(128,110,80,.35);border-radius:12px}
  #lnMenu hr{border:0;height:1px;margin:6px 14px;background:currentColor;opacity:.1}
  html.lnM #catDel{left:50%!important;top:50%!important;translate:-50% -50%;z-index:40}
  html.ln #lnMo svg circle{transition:transform .55s cubic-bezier(.28,.4,.1,1);transform-origin:12px 12px}html.ln #lnMo svg{transition:rotate .55s cubic-bezier(.28,.4,.1,1)}
  @media(max-height:560px){#lnMenu{width:520px}#lnMenu .tl button{height:64px}#lnMenu .ls{display:grid;grid-template-columns:1fr 1fr}#lnMenu hr{display:none}#lnMenu .ls>:is(.lk,.sw7,.cus){grid-column:1/-1}#lnMenu .lk{padding-bottom:0}}
  @media(prefers-reduced-motion:reduce){#lnMenu,html.lnM #lnMenu{transition:none}}`;
  document.head.append(css);
  const m = document.createElement('div'); m.id = 'lnMenu'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', '更多'); B.append(m);
  const on = e => !!e && e.getAttribute('aria-pressed') === 'true', rail = t => [...document.querySelectorAll('#rail button')].find(b => (b.title || b.getAttribute('aria-label') || '').startsWith(t));
  const subs = () => { const r = $('rail'); if (!r) return []; const k = [...r.children], i = k.findIndex(x => x.tagName === 'HR'); return (i < 0 ? [] : k.slice(0, i)).filter(x => x.classList.contains('cat0')); };
  const shell = () => { try { return parent !== window && parent.__v5Settings ? parent : null; } catch (e) { return null; } };
  /* 外觀：有外框就用外框的（含紙本、深夜藍等風格），沒有外框（手機）直接切深淺 */
  const dark = () => B.dataset.theme === 'ntd', theme = n => { const b = [...document.querySelectorAll('#themes button')].find(b => b.textContent.trim() === n); if (b && !b.classList.contains('on')) b.click(); };
  const WT = () => { try { return window.__ntWater || (parent !== window && parent.__ntWater) || null; } catch (e) { return null; } };   /* 水流導覽（water.js） */
  let R = [];   /* 每一列：[鍵名, 是否要出現, 按下去做什麼, 按完要不要留著選單] */
  function draw() {
    const PL = window.__ntPLook;   /* 手機：跟平板一樣七種外觀（phone-look.js） */
    const D = $('v15depth'), S = $('v15mute'), U = $('ntq'), L = subs(), n = $('nttBtn'), hid = n && +getComputedStyle(n).opacity < .1, A = rail('交辦'), N = rail('筆記'), C = $('cvBtn'), chat = C && (($('cvBadge') || {}).textContent || '').trim(), G = rail('設定');
    const u = U ? (U.getAttribute('aria-label') || '').match(/今天\s*([\d.]+)/) : null, ring = U && U.querySelector('circle.on');
    const row = (k, i, t, e) => '<button type="button" class="rw" data-k="' + k + '">' + i + '<span>' + t + '</span>' + (e || '') + '</button>', tile = (k, i, t, v, c) => '<button type="button" class="' + c + '" data-k="' + k + '" aria-pressed="' + v + '">' + i + '<b>' + t + '<em>' + (v ? '開' : '關') + '</em></b></button>';
    m.innerHTML = (L.length ? '<div class="sb" aria-label="科目"><i>科目</i></div>' : '') +
      '<div class="tl">' + (D ? tile('depth', IC.depth, '深度模式', on(D), on(D) ? 'on' : '') : '') + (S ? tile('snd', IC.snd, '老師聲音', !on(S), on(S) ? 'off' : 'on') : '') + '</div><div class="ls">' +
      (hid ? row('plan', IC.plan, '家教模式') : '') + (A ? row('agent', IC.agent, '交辦 Claude') : '') + (N ? row('note', IC.note, '課堂重點') : '') + (chat ? row('chat', IC.chat, '這堂課的對話', '<em>' + chat + ' 句</em>') : '') + '<hr>' +
      (shell() ? row('look', IC.look, '外觀') : PL ? '<div class="rw lk">' + IC.look + '<span>外觀</span></div><div class="sw7" role="radiogroup" aria-label="外觀">' + PL.list().map(x => '<button type="button" role="radio" data-k="look:' + x.id + '" aria-checked="' + (x.id === PL.now()) + '"><i style="background:' + (x.d ? 'linear-gradient(135deg,' + x.d + ' 50%,' + x.s + ' 50%)' : 'linear-gradient(135deg,#f8f5ee 50%,#211f1b 50%)') + '"><u style="background:' + (x.a || '#c9a04c') + '"></u></i>' + x.n + '</button>').join('') + '</div>' + (PL.now() === 'custom' ? '<div class="cus">' + [['d', '背景'], ['s', '紙張'], ['a', '重點']].map(([k, t]) => '<label>' + t + '<input type="color" data-c="' + k + '" value="' + PL.custom()[k] + '"></label>').join('') + '</div>' : '') : '<div class="rw">' + IC.look + '<span>外觀</span><div class="sg"><button type="button" data-k="light"' + (dark() ? '' : ' class="on"') + '>淺色</button><button type="button" data-k="dark"' + (dark() ? ' class="on"' : '') + '>深色</button></div></div>') +
      (U ? row('use', IC.use, 'AI 用量', '<em>今天 ' + (u ? (+u[1]).toFixed(1) : '0.0') + ' 點</em>') : '') + (G ? row('set', IC.set, '設定') : '') + (WT() ? row('flow', IC.flow, '看一遍怎麼用') : '') + '</div>';
    const c = m.querySelector('.rw circle.on'); if (c) { const d = ring && (ring.getAttribute('stroke-dasharray') || '').split(/\s+/).map(Number), f = d && d[1] ? d[0] / (d[0] + d[1] < 90 && d[1] > 80 ? d[1] : d[0] + d[1]) : 0; c.setAttribute('stroke-dasharray', (f * 75.4).toFixed(1) + ' 75.4'); if (!(f > .004)) c.style.display = 'none'; }
    const sb = m.querySelector('.sb'); if (sb) L.forEach(b => { const x = document.createElement('button'); x.type = 'button'; x.textContent = b.title; x.classList.toggle('on', b.classList.contains('on')); let t = 0, held = 0;
      /* 長按＝刪除科目，走原本的確認視窗 */
      const del = e => { e && e.preventDefault(); held = 1; const d = b.querySelector('.del'); d && d.click(); }, stop = () => clearTimeout(t); x.onpointerdown = () => { held = 0; t = setTimeout(del, 550); }; x.onpointerup = x.onpointercancel = x.onpointerleave = stop; x.oncontextmenu = del;
      x.onclick = () => { if (held) return; b.click(); LN.more(false); }; sb.append(x); });
    /* 科目很多：打開就看得到現在這一科，兩邊淡出表示還可以滑 */
    if (sb) { const o = sb.querySelector('.on'), ed = () => { sb.style.setProperty('--ml', Math.min(36, sb.scrollLeft) + 'px'); sb.style.setProperty('--mr', Math.max(0, Math.min(36, sb.scrollWidth - sb.clientWidth - sb.scrollLeft)) + 'px'); }; if (o) sb.scrollLeft = o.offsetLeft - (sb.clientWidth - o.offsetWidth) / 2; sb.onscroll = ed; ed(); }
    const go = e => () => e.click();
    R = { depth: [D && go(D), 1], snd: [S && go(S), 1], plan: [n && go(n)], agent: [A && go(A)], note: [N && go(N)], chat: [C && go(C)], look: [() => shell().__v5Settings()], light: [() => theme('淺色'), 1], dark: [() => theme('深色'), 1], use: [U && go(U)], set: [G && go(G)], flow: [() => setTimeout(() => WT().run(), 260)] };
    if (PL) PL.list().forEach(x => { R['look:' + x.id] = [() => PL.set(x.id), 1]; }); m.querySelectorAll('[data-c]').forEach(i => { i.oninput = () => PL.setCustom({ [i.dataset.c]: i.value }); });
  }
  m.addEventListener('click', e => { const b = e.target.closest('[data-k]'), r = b && R[b.dataset.k]; if (!r || !r[0]) return; e.stopPropagation(); if (!r[1]) LN.more(false); r[0](); if (r[1]) { const k = b.dataset.k; setTimeout(() => { draw(); const x = m.querySelector('[data-k="' + k + '"]'); x && x.focus({ preventScroll: true }); }, 60); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.classList.contains('lnM')) { LN.more(false); $('lnMo').focus({ preventScroll: true }); } });
  let was = false; new MutationObserver(() => { const o = H.classList.contains('lnM'); if (o === was) return; was = o; $('lnMo').setAttribute('aria-expanded', o); if (!o) return; m.scrollTop = 0; draw();
  }).observe(H, { attributes: true, attributeFilter: ['class'] });
})();

/* 設定（12/22 Richard：一使用就知道怎麼用）：以前所有項目排成一條很長的捲動清單，要的東西很難找。
   現在左邊（手機在上面）是有圖示的分類，一次只看一類；每個開關下面一行說明直接看得到。
   只加分類，項目還是各功能自己放進 #settings 的原本那幾塊（id、儲存方式都沒變）；晚一點才放進來的也會自動歸類。 */
(() => {
  const s = document.getElementById('settings'); if (!s || !window.__ntLine) return;
  const I = d => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const SEC = [
    ['teach', '教學', '.mxTeachBlk,.mxTiBlk', '<path d="M3 8.5 12 4l9 4.5-9 4.5z"/><path d="M7 11v5c2.8 2 7.2 2 10 0v-5M21 8.5V14"/>'],
    ['mic', '麥克風', '.mxMicBlk', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'],
    ['gest', '筆記操作', '.ntGestBlk', '<path d="M8 13V6.5a1.8 1.8 0 0 1 3.6 0V11M11.600 10.500V5a1.800 1.800 0 0 1 3.600 0v6M15.200 11V7a1.800 1.800 0 0 1 3.600 0v7a6.500 6.500 0 0 1-12 3.500L4 13.200a1.700 1.700 0 0 1 2.800-1.900L8 13"/>'],
    ['me', '學習檔案', '.mxLpBlk', '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5"/>'],
    ['rec', '紀錄與雲端', '.mxRecBlk,.mxCloudBlk', '<path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.2 4 4 0 0 1 17.5 18z"/>'],
    ['acc', '帳號', '.ntSrvInfo', '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>'],
    ['adv', '進階', '#u2Adv', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>']
  ];
  const css = document.createElement('style'); css.id = 'lnSetCss'; if (parent !== window) document.documentElement.classList.add('lnFr'); const S = 'html.ln body.ui2.ui2 #settings.lnSec';
  css.textContent = `
  ${S}{box-sizing:border-box!important;--snW:min(820px,calc(100vw - 32px));width:var(--snW)!important;max-width:none!important;--snH:min(640px,calc(100dvh - 48px));--snP:22px;--snX:26px;height:var(--snH)!important;max-height:none!important;padding:var(--snP) var(--snX) 0!important;overflow-y:auto;scrollbar-width:none}
  ${S}:is(.show,.lnBye){display:grid!important;grid-template-columns:184px minmax(0,1fr);grid-template-rows:repeat(29,auto) 1fr auto;column-gap:28px}
  /* 標題和分類整個不動，只有內容在捲。sticky 的 top 要等於它原本離頂端的距離（不含 padding），寫 0 的話選單會先往上滑、疊到標題上。
     內容捲到頂端時由 .lnSnC 蓋住：兩張和面板一樣大、一樣底的布，只露出最上面 --snC 高、下緣柔掉；第一張是實色，第二張照抄面板的底、細框和特色（inherit），所以每種外觀都接得起來 */
  ${S}>*{grid-column:2;animation:none!important}${S}>h2{grid-column:1;grid-row:1;align-self:start;position:sticky;top:4px;z-index:2;margin:4px 0 14px 12px!important;font-size:22px!important}
  ${S}>.lnSnC{--snC:14px;grid-column:1!important;grid-row:1/span 30;align-self:start;justify-self:start;width:var(--snW)!important;max-width:none!important;flex:none;box-sizing:border-box;position:sticky;top:calc(-1*var(--snP));z-index:1;height:var(--snH);margin:calc(-1*var(--snP)) calc(-1*var(--snX)) calc(var(--snP) - var(--snH))!important;padding:0!important;border:0!important;border-radius:inherit;pointer-events:none;-webkit-mask:linear-gradient(#000 var(--snC),transparent calc(var(--snC) + 12px));mask:linear-gradient(#000 var(--snC),transparent calc(var(--snC) + 12px));background:var(--gdPanF,var(--pane))}
  ${S}>.lnSnC+.lnSnC{background:inherit;box-shadow:inherit;corner-shape:inherit}
  ${S}>[data-off]{display:none!important}
  ${S}>:is(.mxTeachBlk,.mxTiBlk,.mxLpBlk,.mxRecBlk,.mxCloudBlk,.mxMicBlk,.ntSrvInfo,.ntGestBlk,#u2Adv){border:0!important;padding:0!important;margin:0 0 26px!important;font-size:15px!important}
  ${S}>:is(.mxTeachBlk,.mxLpBlk,.mxRecBlk,.mxMicBlk,.ntSrvInfo,.ntGestBlk,#u2Adv){margin-top:8px!important}
  ${S}>div>b{font-size:17px!important;margin-bottom:10px!important}
  ${S} :is(.mxTeachBlk,.mxTiBlk,.mxMicBlk,.mxRecBlk,.mxCloudBlk,.mxLpBlk,#lnOut) label{gap:14px!important;font-size:15px!important;margin:0!important;padding:11px 0!important;align-items:center!important;min-height:52px;box-sizing:border-box;color:inherit!important}
  ${S} label:has(>input[type=checkbox]){flex-direction:row-reverse;justify-content:space-between}
  ${S} label>span{flex:1}${S} label small:not([class]):not([id]){max-height:none!important;opacity:.74!important;color:var(--gdInk,var(--ink))!important;transform:none!important;margin-top:3px!important;font-size:13px!important;line-height:1.5}
  ${S} .mxTeachBlk .mxFast{border-top:1px solid var(--gdFl,rgba(127,127,127,.25))!important}
  ${S} #lnOut button{min-height:44px!important;padding:0 18px!important;border-radius:22px!important;font-size:15px!important}${S} #u2Adv>summary{display:none!important}${S} #u2Adv>label:not(:has(input)){display:block;margin:18px 0 6px!important;font-size:15px;font-weight:600}
  ${S} :is(.mxLpBlk,.mxRecBlk,.mxCloudBlk,.ntSrvInfo) button,${S} .mxMicRow button{min-height:44px!important;padding:0 18px!important;border-radius:22px!important;font-size:15px!important;margin-top:8px!important;display:inline-flex!important;align-items:center;justify-content:center}
  ${S} .mxLpBlk>span{display:block;margin-top:14px;font-size:13px;font-weight:600}
  /* 還沒上過課：學習檔案是空的，不攤開一排空白輸入框 */
  ${S} .mxLpBlk.lpNew>:is(textarea,select,span,[data-k=skills]),${S} .mxLpBlk.lpNew>.row>button:not([data-a=imp],.lpMe),${S} .mxLpBlk:not(.lpNew)>.row>.lpMe,${S} .mxLpBlk:not(.lpNew)>.lpHi{display:none!important}
  ${S} .lpHi{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:22px 12px 14px}${S} .lpHi svg{width:132px;height:84px}${S} .lpHi .g{stroke:var(--gdLn,currentColor)}${S} .lpHi p{margin:0;max-width:22em;font-size:15px;line-height:1.6;text-wrap:balance}${S} .mxLpBlk.lpNew>.row{justify-content:center;gap:10px;margin:0 0 22px}${S} .mxLpBlk>span:has(+[data-k=skills]:empty){display:none}${S} .mxLpBlk.lpNew>.row>button{flex:0 0 auto!important}
  ${S} .ntSrvInfo span{display:block;margin-bottom:6px;line-height:1.6}${S} .ntSrvInfo button{margin:0 10px 0 0!important}
  ${S} .ntSrvInfo .who{display:flex;align-items:center;gap:16px;margin:6px 0 22px}${S} .ntSrvInfo .who i{flex:none;width:56px;height:56px;border-radius:28px;display:grid;place-items:center;font-weight:600;font-size:22px;line-height:1;font-style:normal;text-transform:uppercase;background:var(--gdM,var(--ink));color:var(--gdOn,var(--pane));box-shadow:var(--gdMs,none)}${S} .ntSrvInfo .who span{margin:0;font-size:13px;opacity:.72}${S} .ntSrvInfo .who b{display:block;font-size:17px;font-weight:600;margin:0 0 2px;overflow-wrap:anywhere}${S} .ntSrvInfo>span{display:none}
  ${S} #lnOut label{display:flex!important}
  ${S}>.row:has(#sclose){position:sticky!important;bottom:0!important;grid-row:31;grid-column:1/-1!important;box-shadow:none!important;margin:0 -26px!important;padding:36px 26px 20px!important;justify-content:flex-end;gap:10px;background:linear-gradient(180deg,transparent,var(--gdPanF,rgb(252,251,248)) 34%)!important;z-index:2}
  html.gdK.ln body.ui2.ui2 #settings.lnSec>.row:has(#sclose){background:linear-gradient(180deg,transparent,var(--gdPanF) 34%)!important}html.ln:not(.gd) body.ui2.ui2 #settings.lnSec>.row:has(#sclose){background:var(--pane)!important}
  ${S}>.row>:is(#sclose,#ssave){flex:0 0 auto!important;min-width:112px;min-height:46px;border-radius:23px!important}
  ${S}:not(.dirty):not([data-sec=adv]) #ssave{display:none!important}
  #lnSetNav{grid-column:1!important;grid-row:1/span 30;align-self:start;position:sticky;top:58px;z-index:2;margin-top:58px;display:flex;flex-direction:column;gap:4px}
  html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{all:unset;box-sizing:border-box;display:flex!important;align-items:center;gap:12px;height:46px;padding:0 14px!important;border-radius:16px!important;font-size:15px;font-weight:500;white-space:nowrap;cursor:pointer;background:none!important;box-shadow:none!important;color:inherit!important;opacity:.7;-webkit-tap-highlight-color:transparent;transition:opacity .2s,background-color .2s,scale .15s}
html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button.on{opacity:1;font-weight:600;background:var(--gdF,rgba(127,127,127,.14))!important;box-shadow:none!important}#lnSetNav button.on svg{color:var(--gdLn,currentColor)}
  html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:-2px}
  /* 矮的畫面（手機橫拿、視窗拉矮）：每一類都要看得到；選單在頁尾那條的上面，兩顆鍵在右邊不會碰到 */
  @media(min-width:701px) and (max-height:560px){${S}{--snH:calc(100dvh - 16px);--snP:14px;top:8px!important;bottom:auto!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important}${S.replace('html.ln', 'html.ln.lnFr')}{--snH:calc(100dvh - 72px);top:64px!important}#lnSetNav{margin-top:44px;top:44px;gap:0;z-index:3}html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{height:min(44px,calc((100dvh - 84px)/7))}html.ln.lnFr body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{height:min(44px,calc((100dvh - 144px)/7))}}
  html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR{position:relative;display:flex;align-items:center;gap:6px;min-height:64px;box-sizing:border-box;padding:10px 6px 10px 12px;border-radius:18px}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .t{flex:1;min-width:0}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .t b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .op{position:absolute!important;inset:0;width:auto!important;height:auto!important;max-width:none!important;margin:0!important;padding:0!important;border-radius:18px!important;background:none!important;box-shadow:none!important}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .op:active{background:var(--gdF,rgba(127,127,127,.12))!important}
  html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .ic{position:relative;z-index:1;flex:none;display:grid;place-items:center;min-width:44px!important;width:44px;height:44px;padding:0!important;border-radius:22px!important}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .ic:not(.sure){background:none!important;box-shadow:none!important;opacity:.72}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .ic.sure{width:auto;padding:0 14px!important;color:#fff!important;background:#b4432f!important;font-size:13px}
  @media(max-width:700px){${S.replace('html.ln', 'html.ln.lnFr')}:is(.show,.lnBye){top:70px!important;bottom:auto!important;--snH:min(720px,calc(100dvh - 82px));margin:0!important;translate:none!important}}   /* 有左上切換列時（平板分割畫面），標題要讓開 */
  @media(min-width:701px) and (min-height:561px) and (max-height:780px){${S.replace('html.ln', 'html.ln.lnFr')}{--snH:min(640px,calc(100dvh - 82px));top:calc(50% + 29px)!important;left:50%!important;transform:translate(-50%,-50%)!important}}   /* 直拿並排：畫面寬但矮，一樣要讓開 */
  html.ln body[data-hs-set]:not(#zz) :is(#lnSay#lnSay,#lnMo#lnMo,#lnRc#lnRc){opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 設定、課堂重點開著時，上課的小按鍵不要浮在上面 */
  @media(max-width:700px){${S}{--snH:min(720px,calc(100dvh - 40px));--snP:18px;--snX:18px}${S}>.lnSnC{--snC:100px;width:calc(100% + 36px)!important}${S}{left:8px!important;right:8px!important;width:auto!important}${S}:is(.show,.lnBye){display:flex!important;flex-direction:column;align-items:stretch}${S}>*{flex:none}${S}>h2{margin:0 0 10px!important;font-size:22px!important}${S}>.row:has(#sclose){margin:auto -18px 0!important;padding:36px 18px 20px!important}
    #lnSetNav{position:sticky;top:45px;flex-direction:row;overflow-x:auto;scrollbar-width:none;margin:0 -18px 14px;padding:4px 18px;box-sizing:border-box;width:calc(100% + 36px)!important;max-width:none!important;min-width:0;align-self:flex-start;-webkit-mask:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 34px),transparent);mask:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 34px),transparent)}${S}>h2{top:0}html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{flex:none;height:42px;gap:8px;padding:0 14px!important}}`;
  document.head.append(css);
  const nav = document.createElement('div'); nav.id = 'lnSetNav'; nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', '設定分類'); let cur = 'teach';
  SEC.forEach(([k, n, , d]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'tab'); b.innerHTML = I(d) + '<span>' + n + '</span>'; b.onclick = e => { e.stopPropagation(); go(k, true); }; nav.append(b); });
  /* 外框左上角原本的「⋯」（老師聲音走哪個音量）搬到這裡，左上就只剩切換；按的還是外框那幾顆 */
  const outer = () => { let d = null; try { d = parent !== window && parent.document.getElementById('bAudio') && parent.document; } catch (e) {} const a = s.querySelector('#u2Adv'); if (!d || !a || a.querySelector('#lnOut')) return;
    const w = document.createElement('div'); w.id = 'lnOut'; w.innerHTML = '<label><input type="checkbox"><span>老師聲音走媒體音量<small>像看影片一樣用一般音量；外放時老師被自己的聲音打斷，就關掉改走通話音量</small></span></label>';
    const on = () => { try { return localStorage.getItem('nt_media_audio') !== '0'; } catch (e) { return true; } }, i = w.querySelector('input'); i.checked = on(); i.onchange = () => d.getElementById('bAudio').click(); a.querySelector('summary').after(w); };
  /* 帳號：一眼看到是誰登入；「金鑰放在伺服器」這種話學生用不到，不顯示 */
  const who = () => { const a = s.querySelector('.ntSrvInfo'), t = a && a.querySelector(':scope > span'); if (!t || a.querySelector('.who')) return; const m = (t.textContent.match(/已登入：([^。]*)/) || [])[1]; if (m == null) return; const w = document.createElement('div'), i = document.createElement('i'), d = document.createElement('div'), b = document.createElement('b'), n = document.createElement('span'); w.className = 'who'; i.textContent = (m || 'N')[0]; b.textContent = m || '已登入'; n.textContent = m ? '已登入' : '這台裝置'; d.append(b, n); w.append(i, d); a.prepend(w); };
  /* 學習檔案還是空的（沒寫過、沒有科目、沒有 skill）：放一張圖一句話；想自己寫的按一下，原本的欄位全部出來 */
  const lp = () => { const b = s.querySelector('.mxLpBlk'); if (!b) return; const q = k => b.querySelector('[data-k=' + k + ']'), p = q('profile'), t = q('stext'), j = q('subj'), k = q('skills'); if (!p || !j || !k) return;
    if (!b.querySelector('.lpHi')) { const h = document.createElement('div'); h.className = 'lpHi'; h.innerHTML = '<svg aria-hidden="true" viewBox="0 0 132 84" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="36" cy="28" r="12"/><path d="M14 68c2-15 11-22 22-22s20 7 22 22"/><path class="g" d="M70 60c8 0 8-14 16-14s8-14 16-14 8-14 16-14"/><circle class="g" cx="118" cy="18" r="3.5"/></svg><p>上完第一堂，老師就會記住你會什麼、常錯在哪。</p>'; const me = document.createElement('button'), rw = b.querySelector(':scope>.row'); me.type = 'button'; me.className = 'lpMe'; me.textContent = '我先自己寫'; (rw || h).prepend(me); if (!rw) h.append(me); me.onclick = e => { e.stopPropagation(); b.dataset.lpOpen = 1; lp(); p.focus({ preventScroll: true }); }; p.previousElementSibling.before(h); }
    b.classList.toggle('lpNew', !b.dataset.lpOpen && !p.value.trim() && !(t && t.value.trim()) && none()); };
  const none = () => { try { const d = window.__mixLearner.data(); return !String(d.profile || '').trim() && !Object.keys(d.subjects || {}).length && !(d.skills || []).length; } catch (e) { return false; } };   /* 讀不到就照原本全部顯示 */
  /* 截圖就看得出這台跑哪一版、玻璃有沒有被換成靜態的。版本只有 App 有（webver.json 是打包時放的），網頁版一律是最新的 */
  let ver = ''; if (/NotesApp|NoteThings/.test(navigator.userAgent)) fetch('webver.json').then(r => r.json()).then(j => { const d = new Date(j.t * 1000), p = v => String(v).padStart(2, '0'); if (j.t) ver = d.getMonth() + 1 + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }).catch(() => {});
  const glass = () => { let q = null, off = false; try { q = localStorage.getItem('nt_lqS'); off = localStorage.getItem('nt_glass') === '0'; } catch (e) {} return '玻璃' + (off ? '關閉' : window.__ntPace.cheap || +(q || 0) > Date.now() ? '靜態' : '完整'); };
  /* 量順暢度：玻璃在動的時候每秒幾格，是平常用的時候記下來的（glass.js） */
  const pace = a => { if (!window.__ntPace) return; let w = a.querySelector('#lnPace'); if (!w) { w = document.createElement('div'); w.id = 'lnPace'; w.style.cssText = 'display:flex;align-items:center;gap:14px;min-height:52px;font-size:15px'; w.innerHTML = '<span style="flex:1">順暢度<em style="display:block;font-style:normal;margin-top:3px;font-size:13px;line-height:1.5;opacity:.74;white-space:pre-line"></em></span><button type="button" style="min-height:44px;padding:0 18px;border-radius:22px;font-size:15px">重新量</button>'; a.append(w);
      w.querySelector('button').onclick = e => { e.stopPropagation(); try { ['nt_pace_learn', 'nt_pace_notes2', 'nt_lqS'].forEach(k => localStorage.removeItem(k)); } catch (e) {} pace(a); }; }
    const g = k => { try { const v = localStorage.getItem('nt_pace_' + k); return v && v.split(','); } catch (e) { return null; } }, t = [['learn', '學習'], ['notes2', '筆記']].map(([k, n]) => { const v = g(k); return v ? n + '每秒 ' + v[0] + ' 格' : ''; }).filter(Boolean).join('，'), m = w.querySelector('em'), x = (t || '捲一捲筆記、按幾次麥克風，再回來看') + '\n' + glass() + (ver ? '，版本 ' + ver : '') + (window.__ntHS ? '，Haiku 測試版' : ''); if (m.textContent !== x) m.textContent = x; };
  const of = e => (SEC.find(x => e.matches(x[2])) || [])[0];
  const set = (e, off) => { if (e.hasAttribute('data-off') !== off) e.toggleAttribute('data-off', off); };
  function sort() {
    if (!s.querySelector('#u2Adv')) return;   /* 「進階」還沒收好以前先不分類，不然會有項目找不到家 */
    if (!nav.parentElement) { s.querySelector('h2').after(nav); s.classList.add('lnSec'); s.prepend(...[0, 1].map(() => { const c = document.createElement('div'); c.className = 'lnSnC'; c.setAttribute('aria-hidden', 'true'); return c; })); }
    /* 頁面載入慢的時候，ui2.js 收「進階」會早於別的功能放進來，把它們一起收走：這裡搬回最外層 */
    const a = s.querySelector('#u2Adv'); SEC.forEach(x => x[0] !== 'adv' && a.querySelectorAll(x[2]).forEach(e => a.before(e)));
    [...s.children].forEach(e => { if (e === nav || e.tagName === 'H2' || e.className === 'lnSnC' || e.querySelector('#sclose')) return; const k = of(e) || 'adv'; set(e, k !== cur); });
    outer(); who(); lp(); pace(a); if (!a.open) a.open = true;
    [...nav.children].forEach(b => { const k = b.dataset.k, on = k === cur, has = [...s.children].some(e => e !== nav && of(e) === k); b.style.display = has ? '' : 'none'; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); s.dataset.sec = cur;
  }
  /* 換分類：舊的先淡掉再換新的進來，不是一格就整頁換掉 */
  let tg = 0; function go(k, move) {
    if (move && k === cur) return; const old = move && !matchMedia('(prefers-reduced-motion:reduce)').matches ? [...s.children].filter(e => e !== nav && !e.hasAttribute('data-off') && of(e)) : []; if (!old.length) return turn(k, move);
    const n = ++tg; [...nav.children].forEach(b => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    const L = old.map(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' })); setTimeout(() => { if (n === tg) turn(k, move); L.forEach(a => a.cancel()); }, 115);
  }
  function turn(k, move) { const sv = s.querySelector('#ssave'), h0 = sv && sv.offsetWidth; cur = k; sort(); if (move && sv && !h0 && sv.offsetWidth) sv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); s.scrollTop = 0; if (move && !matchMedia('(prefers-reduced-motion:reduce)').matches) [...s.children].filter(e => e !== nav && !e.hasAttribute('data-off') && of(e)).forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: i * 40, easing: 'cubic-bezier(.28,.4,.1,1)', fill: 'backwards' })); const b = nav.querySelector('.on'); if (b && move) nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }
  s.addEventListener('change', e => { if (e.target.closest('#u2Adv') && e.target.id) s.classList.add('dirty'); });
  let show = false; new MutationObserver(m => { const o = s.classList.contains('show'); if (o !== show) { show = o; if (o) { tg++; cur = 'teach'; s.classList.remove('dirty'); sort(); s.scrollTop = 0; } } else if (m.some(x => x.type === 'childList')) sort(); }).observe(s, { attributes: true, attributeFilter: ['class'], childList: true });
  setTimeout(sort, 1600); setTimeout(sort, 4300);

  /* 課堂重點清單（12/25：手機一列塞三顆字鍵太擠，標題被擠成好幾行）：點整列就打開，下載和刪除改成小圖示；刪除要再按一次確認，圖示小容易誤按 */
  const SVG = d => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const list = document.getElementById('clovB');
  const tidy = () => list.querySelectorAll('.it:not(.lnR)').forEach(it => {
    const [o, d, x] = it.querySelectorAll('button'); if (!x) return; it.classList.add('lnR'); const t = it.querySelector('b').textContent;
    o.className = 'op'; o.textContent = ''; o.setAttribute('aria-label', '開啟：' + t); d.className = x.className = 'ic'; d.innerHTML = SVG('<path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19.5h14"/>'); d.setAttribute('aria-label', '下載：' + t);
    x.innerHTML = SVG('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 11v5M13.5 11v5"/>'); x.setAttribute('aria-label', '刪除：' + t); const del = x.onclick; let tm = 0;
    x.onclick = e => { e.stopPropagation(); if (x.classList.contains('sure')) return clearTimeout(tm), del.call(x, e); const h = x.innerHTML; x.classList.add('sure'); x.textContent = '確定刪除'; tm = setTimeout(() => { x.classList.remove('sure'); x.innerHTML = h; }, 3000); };
  });
  if (list) { new MutationObserver(tidy).observe(list, { childList: true }); tidy(); }
})();

/* 平板打字回答列（12/22）：跟白金／黑金同一套，鍵加大到手指好按；提示文字講現在該做什麼。
   根因：原本提示寫「點左側同樣的書籤」「按『打字』」，但書籤已經收起來、而且人已經在打字了；列上的鍵只有 24～30px。
   只改外觀和提示字，送話、選項、拖動都是原本 #qPanel 的。 */
(() => {
  if (!window.__ntLine) return; const P = 'html.ln body.ui2.ui2.quiet #qPanel#qPanel', $ = i => document.getElementById(i), B = document.body;
  const css = document.createElement('style'); css.id = 'lnTypeCss'; css.textContent = `
  html.ln .mxVoice>i{display:none!important}   /* 麥克風上那顆小鍵盤看不懂，還凸出框外 */
  ${P}{gap:8px;padding:8px 12px 12px;border-radius:28px;width:min(720px,calc(100vw - 32px))}html.gd body.ui2.ui2.quiet #qPanel#qPanel{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;box-shadow:var(--gdPanS)!important;contain:layout}
  ${P} #qHead{height:44px;gap:4px;font-size:15px;letter-spacing:0}${P} #qT{padding-left:6px;color:var(--gdInk,var(--ink));font-weight:500}
  ${P} #qHead button:not(.mxVoice){height:40px;min-width:40px;border-radius:20px;font-size:15px;padding:0 12px}${P} #qHead button.ic{width:40px;padding:0}${P} #qHead #qGrip{width:36px;min-width:36px;margin:0;opacity:.5}
  /* 選了打字，輸入框就一直在；老師問完，幾個可以點的回答放在它上面（原本兩個只能看一個，每回合都要再按一次「打字」） */
  ${P} :is(#qKb,#qBack){display:none!important}${P} #qRow{display:flex!important;animation:none}${P}.typing #qOpts:not(:empty){display:flex!important}${P} #qOpts:empty{display:none!important}
  /* 鍵盤彈出、畫面剩一半：打字列收成一排，把高度讓給圖 */
  @media(max-height:560px){${P}{display:grid!important;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:6px 10px;padding:8px 10px}${P} #qOpts{grid-column:1/-1;grid-row:1}${P} #qHead{grid-row:2;cursor:default}${P} #qHead>:not(.mxVoice){display:none!important}${P} #qRow{grid-row:2;margin:0}html.ln body.quiet.quiet.qmin #qPanel#qPanel{display:none!important}}
  /* 靜音時老師的話：完整的句子放在一張小卡上，留到老師講下一段，不再切掉後半、不再五秒就消失 */
  html.ln body.v15mute #v15mcap#v15mcap{display:block!important;-webkit-line-clamp:none;overflow:hidden;box-sizing:border-box;width:max-content;max-width:min(640px,calc(100vw - 32px));bottom:var(--lnCapB,120px)!important;padding:14px 22px;border-radius:24px;text-align:left;font-size:17px;line-height:1.6;background:var(--gdPan,var(--pane));color:var(--gdInk,var(--ink));box-shadow:var(--gdPanS,0 10px 30px -10px rgba(0,0,0,.3));scale:.97;transition:opacity .25s ease,scale .55s cubic-bezier(.28,.4,.1,1),bottom .55s cubic-bezier(.28,.4,.1,1)}
  html.ln body.v15mute #v15mcap#v15mcap.on{opacity:1!important;scale:1}html.ln body.v15mute[data-hs-mc]:not(#zz) :is(#lnRc,#nttBtn){opacity:0!important;pointer-events:none!important}
  html.ln body.v15mute.v15m:not(.v15land) #v15mcap#v15mcap{padding:12px 18px;font-size:16px;line-height:1.55}
  /* 手機橫拿很矮：字幕收成最底下一條、最多兩行，不蓋到圖和題目 */
  html.ln body.v15mute.v15m.v15land #v15mcap#v15mcap{left:calc(50% - 38px);max-width:calc(100vw - 112px);padding:3px 14px;border-radius:16px;font-size:15px;line-height:1.4;max-height:48px}html.ln body.v15mute.v15m.v15land[data-hs-mc]:not(#zz) #lnRc{opacity:0!important}
  html.ln body.v15mute.lnCapX #v15mcap#v15mcap.on{opacity:0!important}   /* 小手機開著鍵盤：位置只夠放題目，字幕先收起來，鍵盤收掉再出現 */
  html.ln body.v15mute.v15m.v15land:not(.agnv) #v15mcap#v15mcap{bottom:max(4px,var(--ntsb,env(safe-area-inset-bottom,0px)))!important}
  ${P} #qOpts{min-height:46px;gap:8px}${P}:not([data-st=live]) #qOpts{max-height:104px}${P} #qOpts button{height:44px;padding:0 18px;border-radius:22px;font-size:15px}
  ${P} #qRow{gap:8px}${P} #qRow button{min-width:44px;height:48px}${P} #qIn{height:48px;border-radius:24px;padding:0 20px;font-size:16px}${P} #qSend{height:48px;border-radius:24px;padding:0 24px}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qOpts button{background:var(--gdP);border:0;color:var(--gdInk);box-shadow:var(--gdPs)}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qIn{background:var(--gdF);border:1px solid var(--gdFl);color:var(--gdInk)}html.gd body.ui2.ui2.quiet #qPanel#qPanel #qIn:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qSend{background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  ${P} #qHead .mxVoice{width:40px!important;height:40px!important;margin:0!important;padding:0!important;display:grid!important;place-items:center!important;border-radius:50%!important}${P} #qHead .mxVoice>svg{width:20px;height:20px;margin:0}${P} #qHead .mxVoice i{display:none!important}
  html.gd body.ui2.ui2.quiet #qMini#qMini{height:48px;border-radius:24px;padding:0 20px;background:var(--gdP);color:var(--gdInk);border:0;box-shadow:var(--gdPs)}`;
  document.head.append(css);
  /* 提示文字：換成現在真的能做的事 */
  const fix = () => { const t = $('qT'), p = $('qPanel'); if (!t || !p) return; const live = (() => { try { return !!(window.__qlive() || {}).want; } catch (e) { return false; } })(), ty = p.classList.contains('typing'); let s = t.dataset.raw || t.textContent;
    if (t.textContent !== t.dataset.now) s = t.dataset.raw = t.textContent;
    /* 老師在講的時候：標題、說明、輸入框以前三行都寫「打字告訴老師」，各說一件事就好 */
    const talk = [...(($('qOpts') || {}).children || [])].find(e => /^(老師)?講完會出現/.test(e.textContent)); if (talk && talk.textContent !== '講完會出現可以點的選項') talk.textContent = '講完會出現可以點的選項';
    const busy = /正在想|換一批|正在出/.test(s); const n = live ? (busy ? '正在想你可能的回答' : $('qOpts') && $('qOpts').querySelector('button') ? '點一個，或自己打' : talk ? '老師在講' : '打字告訴老師') : ty ? '今天想學什麼？' : s.replace(/點左側同樣的書籤，或打字/, '').replace(/今天想學什麼？按「打字」告訴老師，或點下面/, '今天想學什麼？').replace(live ? /^今天想學.*/ : /$^/, '想問什麼？'); if (t.textContent !== n) t.textContent = n; t.dataset.now = n; };
  /* 輸入框裡的字：還沒開始上課時沒有「回答」可言 */
  const want = () => { try { return !!(window.__qlive() || {}).want; } catch (e) { return false; } };
  const ph = () => { const s = document.querySelector('#qMini span'); if (s && /^點這裡(回答老師|打字)$/.test(s.textContent)) { const t = want() ? '點這裡回答老師' : '點這裡打字'; if (s.textContent !== t) s.textContent = t; }   /* 收起來的回答列：下課後沒有老師在等回答 */
    const i = $('qIn'); if (i) i.placeholder = !want() && B.classList.contains('u2home') ? '想學什麼都可以打在這裡' : '打字告訴老師，Enter 送出'; };
  /* 直接開始打字就會進輸入框，不用先點它 */
  addEventListener('keydown', e => { const i = $('qIn'); if (!i || !B.classList.contains('quiet') || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.key.length !== 1 || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName) || !i.getClientRects().length) return; i.focus(); }, true);
  /* 靜音字幕要佔自己的位置（12/25 Richard：手機的回應文字蓋住題目）。
     根因：字幕是浮在畫面上的一張卡，高度跟著字數變，但畫板不知道它在，圖和題目照樣排到底下；鍵盤彈出、橫拿打字時也一樣。
     現在畫板的高度扣掉字幕（和鍵盤）佔的部分，圖和題目自己往上排。同一段只會變高不會變矮，畫面不會一句一跳。 */
  const cap0 = () => { const V15 = window.__v15, c = $('v15mcap'); if (!V15 || !V15.mcap || !V15.botRes || !c || !window.__ntLine) return setTimeout(cap0, 800);
    let t = 0, last = '', mem = 0, res = 0; const has = k => B.classList.contains(k), mob = () => has('v15m'), land = () => has('v15land');
    const ime = () => parseFloat(B.style.getPropertyValue('--v15ime')) || 0, kb = () => { const k = $('v15kb'); return mob() && has('agnv') && k && k.offsetHeight ? k : null; };
    const at = () => { const q = $('qPanel'), k = kb(), r = land() && k ? k.offsetTop - 6 : !mob() && has('quiet') && q && q.offsetWidth ? q.getBoundingClientRect().top - 12 : (window.__ntLine.st().LY || innerHeight - 90) - (mob() ? 14 : has('quiet') ? 18 : 50); window.__ntVar('--lnCapB', Math.round(innerHeight - r) + 'px','#v15mcap'); };
    /* 放得下幾個字：手機直拿最多五行，鍵盤開著最多兩行；一律從完整的句子開始 */
    const room = () => land() ? 88 : !mob() ? 110 : Math.floor((innerWidth - 68) / 16) * (ime() ? 2 : 5);
    const fill = () => { const n = room(), a = last.match(/[^。！？!?]+[。！？!?]*/g) || [last]; let o = ''; for (let i = a.length - 1; i >= 0 && (!o || (a[i] + o).length <= n); i--) o = a[i] + o; if (c.textContent !== o) c.textContent = o; at(); };
    V15.mcap = s => { s = String(s || '').trim(); if (!s) return; last = s; fill(); c.classList.add('on'); clearTimeout(t); t = setTimeout(() => c.classList.remove('on'), 9e4); };
    /* 畫板原本的下緣 base → 要讓出多少 */
    const need = base => { const on = has('v15mute') && (has('live') || c.classList.contains('on')), up = ime(), k = kb(); let top = up && k ? k.offsetTop - up : 1e9;
      if (on) { const s = getComputedStyle(c), lh = parseFloat(s.lineHeight) || 26, h = Math.max(c.classList.contains('on') ? c.offsetHeight : 0, (land() ? 2 : up ? 2 : 3) * lh + parseFloat(s.paddingTop) * 2); mem = up || land() ? h : Math.max(mem, h); const ct = innerHeight - (parseFloat(s.bottom) || 0) - up - mem, thin = !!up && ct - 10 - V15.ins.t - V15.topRes() - 6 < 230; B.classList.toggle('lnCapX', thin); if (!thin) top = Math.min(top, ct); } else { mem = 0; B.classList.remove('lnCapX'); const y = window.__ntSubs && window.__ntSubs.top(); if (y != null) return Math.max(0, Math.round(base - Math.min(y, top))); }   /* 上課字幕（subs.js）只有一行 */
      return top > 1e8 ? 0 : Math.max(0, Math.round(base - top + 10)); };
    const b0 = V15.botRes; V15.botRes = function () { const v = b0.apply(this, arguments) || 0; try { const i = V15.ins; return v + need(innerHeight - i.b - (innerWidth > innerHeight * 1.1 ? 12 : 110) - 4 - v); } catch (e) { return v; } };
    const s0 = V15.bs; V15.bs = function () { const v = s0.apply(this, arguments); if (v && v.br && v.H <= 200) { const i = V15.ins; v.H = Math.max(130, Math.round(innerHeight - i.t - i.b - (v.land ? 12 : 110) - 10 - v.tr - v.br)); } return v; };   /* 小手機開鍵盤、橫拿打字：原本最矮 200px，放不下就又疊在一起 */
    window.__v15bs = V15.bs; const w0 = window.__v15bs; window.__v15bs = function () { const v = w0 ? w0.apply(this, arguments) : null; return v || !res ? v : { W: Math.max(320, innerWidth - 170), H: Math.max(200, innerHeight - 234 - res) }; };   /* 平板：畫板原本固定留 170px 給下面 */
    setInterval(() => { const r = mob() ? 0 : need(innerHeight - 170); if (r !== res) { res = r; dispatchEvent(new Event('resize')); } }, 300);
    let up0 = 0; new MutationObserver(() => { if (ime() !== up0) { up0 = ime(); if (last) fill(); } if (c.classList.contains('on')) { if (!has('live') && !has('quiet')) c.classList.remove('on'); else at(); } }).observe(B, { attributes: true, attributeFilter: ['class', 'style'] }); addEventListener('resize', () => { if (last) fill(); at(); }); }; cap0();
  const go = () => { const t = $('qT'), p = $('qPanel'); if (!t || !p) return setTimeout(go, 600); const o = new MutationObserver(() => { fix(); ph(); }); o.observe(t, { childList: true }); if ($('qOpts')) o.observe($('qOpts'), { childList: true }); o.observe(p, { attributes: true, attributeFilter: ['class'] }); let bk = ''; new MutationObserver(() => { const k = B.classList.contains('live') + '' + B.classList.contains('qmin'); if (k !== bk) { bk = k; ph(); } }).observe(B, { attributes: true, attributeFilter: ['class'] }); fix(); ph(); }; go();
})();

/* 上課字幕（12/30 Richard：下方加一個高質感的字幕，風格和介面一致，不要太多、不要太長，剛剛好）。說明在 app/subs.md
   一次只有一行、一小句，跟著喇叭真的播到的地方換；放在圖卡和聲音線中間那條空白，不蓋圖。
   只在旁邊「看」語音橋（beta/bridge.js）送了什麼字、播到哪裡，核心的程式和時間都不改。靜音時還是原本那張字幕卡（type-ui.js），兩個不會同時出現。
   設定 › 教學 › 字幕 可以關（nt_sub=0）。 */
(() => {
  if (!window.__ntLine) return;
  const B = document.body, H = document.documentElement, $ = i => document.getElementById(i), has = k => B.classList.contains(k), now = () => performance.now();
  const on = () => { try { return localStorage.getItem('nt_sub') !== '0'; } catch (e) { return true; } };
  const css = document.createElement('style'); css.id = 'ntSubCss'; css.textContent = `
  #ntSub{--sbI:var(--gdInk,var(--ink,#111));position:fixed;z-index:20;left:50%;top:0;height:46px;width:0;pointer-events:none;contain:layout style}
  html.lnMx #ntSub{--sbI:#1d1d1f}html.lnMx.lnMxL #ntSub{--sbI:#f5f5f7}
  /* 一條液態玻璃，字在裡面：電腦和 lens.js 的鍵同一組光（--lqK、--lqE、--lqD），其他裝置用 glass.js 的靜態玻璃。底下沒有東西可以折射，所以不掛濾鏡 */
  #ntSub>span{position:absolute;left:0;top:0;translate:-50% 0;box-sizing:border-box;height:46px;border-radius:23px;white-space:nowrap;padding:0 26px;font-size:clamp(20px,1.5vw,24px);line-height:46px;font-weight:500;letter-spacing:.05em;text-indent:.05em;font-variant-numeric:tabular-nums;color:var(--sbI);text-shadow:none;visibility:hidden;transition:none!important;animation:none!important;
    background:var(--gdP,var(--pane,#fff));box-shadow:var(--lqS,var(--gdPs,0 0 0 1px rgba(0,0,0,.08)))}
  html.lqS #ntSub>span{background:none;box-shadow:var(--lqE),var(--lqD)}
  html.ntSbF #ntSub>span{font-family:NtSubL,NtSubT,NtSubX,"Noto Sans TC","Microsoft JhengHei",sans-serif}
  body.v15m #ntSub,body.v15m #ntSub>span{height:36px}body.v15m #ntSub>span{border-radius:18px;padding:0 16px;font-size:17px;line-height:36px;letter-spacing:.02em;text-indent:.02em}
  #ntSub>span.in{visibility:visible}   /* 換句直接跳切：沒有淡入淡出（12/30 Richard：「直接跳切就好了」） */
  html:is(.lnZ,.lnVw) #ntSub,body.v15mute #ntSub{visibility:hidden}html:is(.lnZ,.lnVw) #ntSub>span,body.v15mute #ntSub>span{visibility:hidden}`;
  document.head.append(css);
  const box = document.createElement('div'); box.id = 'ntSub'; box.setAttribute('aria-hidden', 'true'); B.append(box); const line = document.createElement('span'); box.append(line);
  /* Windows 內建的中文字型沒有中等粗細（只有細和粗），字會太粗又糊；只有 Windows 才下載這三個字型檔（約 1 MB，上課才抓），全部到齊才換，不會一半一半 */
  let fz = 0; const font = () => { if (fz || !/Windows/.test(navigator.userAgent) || !window.FontFace) return; fz = 1; Promise.all([['L', 'l'], ['T', 'tc'], ['X', 'x']].map(([n, f]) => new FontFace('NtSub' + n, 'url(vendor/subs-font/' + f + '.woff2)').load())).then(l => { l.forEach(f => document.fonts.add(f)); H.classList.add('ntSbF'); }).catch(() => { fz = 0; }); };

  /* ---------- 老師講了什麼、哪一段聲音是哪幾個字 ---------- */
  let turns = [], clkOff = 0;
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', n: 'ⁿ', '-': '⁻', '+': '⁺' }, GK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', omega: 'ω', Omega: 'Ω', infty: '∞', times: '×', cdot: '·', div: '÷', pm: '±', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', to: '→', rightarrow: '→', int: '∫', sum: 'Σ', partial: '∂', nabla: '∇', circ: '°', degree: '°' };
  /* 算式寫成一行看得懂的樣子；舞台說明、Markdown 記號不顯示（念稿也不念） */
  const plain = t => String(t).replace(/[（(【\[][^（()）【】\[\]]{0,30}(停下|停頓|暫停|等待|等你|換格|旁白|語氣)[^（()）【】\[\]]{0,30}[）)】\]]/g, '').replace(/\{=[^{}]*\}?/g, '')
    .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (m, a, b) => (/[-+ ]/.test(a) ? '(' + a + ')' : a) + '/' + (/[-+ ]/.test(b) ? '(' + b + ')' : b)).replace(/\\sqrt\s*\{([^{}]*)\}/g, (m, a) => a.length > 1 ? '√(' + a + ')' : '√' + a).replace(/\\(?:text|mathrm|vec|hat|bar|mathbf)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\([a-zA-Z]+)/g, (m, c) => GK[c] || (/^(sin|cos|tan|log|ln|lim|exp|max|min)$/.test(c) ? c : '')).replace(/\^\{?([-+]?[0-9n]+)\}?/g, (m, a) => [...a].map(c => SUP[c] || c).join('')).replace(/[$`#{}\\]/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ');
  const wrapT = T => { const t = T.tts; if (!t || !t.brk || t.__sb) return; t.__sb = 1; const b0 = t.brk; t.brk = function () { const r = b0.apply(this, arguments); if (r) { T.sb.cut.push({ pos: T.spC || 0, ch: T.sb.ch.length }); T.sb.v++; } return r; }; };
  const rec = T => T.sb || (T.sb = { ch: [], cut: [], au: [], brk: [], a: 0, end: 0, cur: null, v: 0, rate: 0 });
  const patch = P => { if (!P || P.__sb || !P.say || !P.playAudio) return; P.__sb = 1; const s0 = P.say, a0 = P.playAudio;
    P.say = function (T) { let r0 = 0, c0 = 0, S = null; try { S = rec(T); wrapT(T); r0 = (T.spoken || '').length; c0 = T.spC || 0; } catch (e) {} const v = s0.apply(this, arguments);
      try { const raw = (T.spoken || '').slice(r0), n = (T.spC || 0) - c0; if (raw && n > 0) { const L = [...plain(raw)]; L.forEach((c, i) => S.ch.push({ c, p: c0 + n * i / L.length })); S.v++; } } catch (e) {} return v; };
    P.playAudio = function (T, a, al) { let w = null; try { if (this.turn === T && !T.cut) w = Math.max(this.nomEnd || 0, now()); } catch (e) {} const v = a0.apply(this, arguments);
      try { if (w != null) { const S = rec(T), ms = (a.length * 3 / 4) / 48; if (al && al.brk) S.brk.push({ a: S.a, ms }); S.au.push([S.a, w, ms]); S.a += ms; if (!turns.includes(T)) { turns.push(T); font(); if (turns.length > 6) turns.shift(); } } } catch (e) {} return v; }; };
  { let v = window.__triLive || null; if (v) patch(Object.getPrototypeOf(v)); Object.defineProperty(window, '__triLive', { configurable: true, get: () => v, set: x => { v = x; if (x) { turns = []; clkOff = 0; try { patch(Object.getPrototypeOf(x)); } catch (e) {} } } }); }

  /* 喇叭現在播到哪（換算回核心排的時間線）：跟換圖用同一個時鐘，停住、調語速都對得上 */
  let hd = 0, fin = null; const wall = L => { let C = null; try { C = window.__playClk && window.__playClk.ok() ? window.__playClk : null; } catch (e) {} const M = L.pmap || [], e1 = M[M.length - 1], t = now(); if (L.held) { if (hd) clkOff += t - hd; hd = t; } else hd = 0;
    if (!C || !e1 || e1.ep !== C.epoch()) return e1 ? null : t - clkOff; clkOff = 0; const p = C.played(); for (let i = M.length - 1; i >= 0; i--) if (M[i].p <= p + .5) { const e = M[i], d = p - e.p; if (e !== e1 || d < e.ms - 30) { fin = null; return e.w + Math.min(e.ms, d); }
      if (!fin || fin.e !== e) fin = { e, t }; return e.w + e.ms + (L.held ? 0 : t - fin.t); } return null;   /* 送進去的聲音都播完了：從播完那刻起照時間走，字幕才知道要收 */ };
  const at = w => { for (let i = turns.length - 1; i >= 0; i--) { const T = turns[i], A = T.sb.au; if (T.cut || T.cueStop || !A.length || A[0][1] > w + 1) continue; for (let k = A.length - 1; k >= 0; k--) if (A[k][1] <= w + 1) return { T, x: A[k][0] + Math.min(A[k][2], w - A[k][1]), over: w - A[k][1] - A[k][2] }; } return null; };

  /* ---------- 切成一行一行 ---------- */
  const seg = (() => { try { return new Intl.Segmenter('zh-Hant', { granularity: 'word' }); } catch (e) { return null; } })();
  const wid = c => /[\u2e80-\uffef]/.test(c) ? 1 : c === ' ' ? .35 : .58, W = a => a.reduce((s, x) => s + wid(x.c), 0);
  const maxW = () => { const p = has('v15m'), g = stage(); return Math.max(9, Math.min(p ? 21 : 24, Math.floor((g - (p ? 48 : 84)) / (p ? 17.4 : 1.05 * Math.max(20, Math.min(24, innerWidth * .015)))))); };
  const stage = () => innerWidth;
  const END = /[。！？!?；;\n]/, MID = /[，、,：:—]/;
  /* 從第 i 個字開始的下一行：一句放得下就整句；放不下就挑最順的地方斷（逗號最好，其次詞和詞之間），而且每行長度接近，不留一兩個字的尾巴 */
  function next(S, i, open) { const lim = (S.cut.find(c => c.ch > i) || { ch: S.ch.length }).ch, mx = maxW(); while (i < lim && /[\s。，、；;,]/.test(S.ch[i].c)) i++; if (i >= lim) return null;
    let j = i; for (; j < lim; j++) if (END.test(S.ch[j].c)) { while (j + 1 < lim && /[。！？!?」』）)"”]/.test(S.ch[j + 1].c)) j++; j++; if (W(S.ch.slice(i, j)) > 4.5) break; j--; }   /* 「好。」這種太短的句子跟下一句放一起 */
    const L = S.ch.slice(i, j), all = W(L); if (all <= mx + 1) return { i, j };
    const txt = L.map(x => x.c).join(''), wb = new Set(); if (seg) { for (const g of seg.segment(txt)) wb.add([...txt.slice(0, g.index)].length); } else L.forEach((x, k) => wb.add(k));
    const n = Math.ceil(all / mx), goal = all / n, N = L.length, cost = Array(N + 1).fill(1e9), from = Array(N + 1).fill(0); cost[0] = 0; const pre = [0]; L.forEach(x => pre.push(pre[pre.length - 1] + wid(x.c)));
    for (let b = 1; b <= N; b++) { const q = L[b - 1].c, nx = L[b] && L[b].c, bc = b === N ? 0 : MID.test(q) || END.test(q) ? -14 : !wb.has(b) || /[\w.^=+\-×÷·/()√²³]/.test(q) && nx && /[\w.^=+\-×÷·/()√²³ ]/.test(nx) || nx && /[，。、！？；：,.!?」』）)]/.test(nx) ? 400 : /[的了在是和跟與會把被]/.test(q) || nx && /[的了嗎呢吧]/.test(nx) ? 80 : 45;
      for (let a = b - 1; a >= 0; a--) { const w = pre[b] - pre[a]; if (w > mx + 1) break; const c = cost[a] + bc + (w - goal) ** 2 * .16 + (w < 4 ? 30 : 0); if (c < cost[b]) { cost[b] = c; from[b] = a; } } }
    let b = N; if (cost[N] >= 1e9) return { i, j: i + Math.max(1, L.findIndex((x, k) => pre[k + 1] > mx)) }; while (from[b] > 0) b = from[b]; return { i, j: i + b }; }
  const show = L => L.map(x => x.c).join('').trim().replace(/[，。、；;,：:—\s]+$/, '').replace(/^[，。、；;,：:\s」』）]+/, '');

  /* 這一行從聲音的第幾毫秒開始：每一格的頭尾時間是確定的，中間照字數分，再對齊到真的停頓 */
  function when(T, S, i) { const pos = S.ch[i].p; let k = -1; while (k + 1 < S.cut.length && S.cut[k + 1].ch <= i) k++; const b = k < 0 ? null : S.brk[k]; if (k >= 0 && !b) return 1e12; const A0 = b ? b.a + b.ms : 0, P0 = k < 0 ? 0 : S.cut[k].pos, nb = S.brk[k + 1], nc = S.cut[k + 1];
    if (S.ch[i].p <= P0 + .01 || !i) return A0;
    /* 跟換圖用同一份對照（語音橋 spAt），兩個才不會各走各的。字幕的字數和念出來的字數不同（算式、數字），先對到最近的標點 */ const LV = window.__triLive; if (LV && LV.spAt && T.qw && T.pun) { const q = MID.test((S.ch[i - 1] || {}).c || '') || END.test((S.ch[i - 1] || {}).c || ''), u = q ? T.pun.reduce((b, x) => Math.abs(x[0] - pos) < Math.abs(b - pos) ? x[0] : b, 1e9) : 1e9; S.snap = null; return LV.spAt(T, Math.abs(u - pos) < 2.6 ? u : pos, !!(T.ttsDone || T.over)).a; }
    let an = S.anc && S.anc.k === k ? S.anc : { a: A0, p: P0 }; const done = nb || (!nc && (T.ttsDone || T.over)), A1 = nb ? nb.a : S.a, P1 = nc ? nc.pos : T.spC || 0; let r = 0;
    if (done && A1 - A0 > 600) { r = (P1 - an.p) / Math.max(200, A1 - 150 - an.a); S.rate = (P1 - P0) / (A1 - A0); } if (!(r > 0)) { try { r = S.rate || +localStorage.getItem('qw_rate') || .0045; } catch (e) { r = .0045; } } r = Math.max(.002, Math.min(.012, r));
    const est = an.a + (pos - an.p) / r, win = Math.min(900, 260 + (est - an.a) * .15); let best = null, bs = 1e9;
    /* 停頓清單是 [開口的時刻, 停多久]（語音橋 qwScan）。標點停得比較久，換氣、中英交界停得短：靠得近、停得久的優先 */
    const Z = ((T.qw && T.qw.sil) || []).filter(z => z[0] > an.a + 250 && Math.abs(z[0] - est) < win), mx = Math.max(1, ...Z.map(z => z[1])); Z.forEach(z => { const c = Math.abs(z[0] - est) - 500 * z[1] / mx; if (c < bs) { bs = c; best = z[0]; } });
    S.snap = best == null || !MID.test((S.ch[i - 1] || {}).c || '') && !END.test((S.ch[i - 1] || {}).c || '') ? null : { k, a: best, p: pos }; return S.snap ? best : est; }

  /* ---------- 畫 ---------- */
  let curTx = '', offAt = 0; const G = { y: 0 };
  const put = t => { if (t === curTx) return; curTx = t; if (t) line.textContent = t; line.className = t ? 'in' : ''; };
  /* 位置：聲音線（或打字列）上方固定的一行。跟著版面算，不跟著按鍵的出沒跳 */
  const place = () => { const st = window.__ntLine.v.geo(), m = has('v15m'), land = has('v15land'), q = !m && has('quiet') && [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth), k = m && has('agnv') && $('v15kb'), kt = k && k.offsetHeight ? k.offsetTop : 0;
    const bot = q ? q.getBoundingClientRect().top - 8 : kt ? Math.min(kt - 8, st.LY - 20) : m ? st.LY - (land ? 8 : 20) : st.LY - 47, y = Math.round(bot - (m ? 36 : 46)), x = Math.round(m && land && !kt ? innerWidth / 2 : m || q ? innerWidth / 2 : st.cen); if (G.y !== y) { G.y = y; box.style.top = y + 'px'; } if (G.x !== x) { G.x = x; box.style.left = x + 'px'; } };
  /* 設定、選單這種大面板蓋到字幕的位置時先收起來，關掉再回來（1/1 14:32 Richard 的截圖：字幕壓在設定的「關閉、儲存」上） */
  const PAN = '#settings,#cvPanel,#clov,#lnMenu,#agMenu,#ntAgentPanel,#catDel,#ntt,.ntq-card,.mxCard,#lnTell'; let ct = 0, cv = false; const covered = () => { const t = now(); if (t - ct < 180) return cv; ct = t; place(); const x = G.x, y = G.y, w = Math.max(160, line.offsetWidth || 0) / 2; cv = [...document.querySelectorAll(PAN)].some(e => { if (!e.offsetWidth) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return c.visibility !== 'hidden' && +c.opacity > .05 && r.left < x + w && r.right > x - w && r.top < y + 46 && r.bottom > y; }); return cv; };
  const ime = () => parseFloat(B.style.getPropertyValue('--v15ime')) > 0;
  /* type-ui.js 用：字幕的上緣在哪（圖卡不要排到它底下）。上課期間一直留著，不會一句一跳 */
  window.__ntSubs = { top: () => on() && has('live') && !has('v15mute') && !ime() ? (place(), G.y) : null, now: () => curTx, turns: () => turns, set: v => { try { localStorage.setItem('nt_sub', v ? '1' : '0'); } catch (e) {} if (!v) put(''); } };
  const tick = () => { const L = window.__triLive; if (!L || !turns.length || !on() || has('v15mute') || !has('live') || ime()) { if (curTx) put(''); return; }
    const w = wall(L), h = w == null ? null : at(w); if (!h || h.over > 1400 && !L.held) { if (curTx && (!offAt && (offAt = now()), !h || now() - offAt > 250)) { put(''); offAt = 0; } return; } offAt = 0;
    const no = e => e && e.classList.contains('on') && !e.classList.contains('lnOff'); if (!L.held && (no($('lnWd')) || no($('triThink')))) return put(''); const hide = covered();   /* 聽到的字、「思考中」也在這個位置，一次只出現一個 */
    const S = h.T.sb; let tx = null; for (let g = 0; g < 40; g++) { const n = next(S, S.end); if (!n || when(h.T, S, n.i) > h.x + 60) break; if (S.snap) S.anc = S.snap; S.end = n.j; tx = show(S.ch.slice(n.i, n.j)) || tx; }
    if (tx == null) tx = S.tx || ''; else S.tx = tx; { place(); put(hide ? '' : tx); } };
  setInterval(() => { try { tick(); } catch (e) { if (!tick.e) { tick.e = 1; console.warn('[字幕]', e); } } }, 60); addEventListener('resize', () => curTx && place()); setInterval(() => curTx && place(), 300);
  /* 設定 › 教學 */
  setInterval(() => ['settings', 'shSet'].forEach(id => { const h = $(id), d = h && h.querySelector('.mxTiBlk'); if (!d || d.querySelector('.ntSubSw')) return; const l = document.createElement('label'); l.className = 'ntSubSw'; l.innerHTML = '<input type="checkbox"><span>字幕<small>老師說的話顯示在下方</small></span>'; const i = l.querySelector('input'); i.checked = on(); i.onchange = () => window.__ntSubs.set(i.checked); d.append(l); }), 700);
})();

/* 出狀況時講清楚（12/22 夜）：一張小卡，寫發生什麼、現在可以怎麼做，下面就是能按的鍵。
   根因：原本的提示寫在 #hint（平板版面整段藏起來）和 #btToast（黑底、五秒就消失、內容是技術字），
   所以麥克風被拒、沒有網路時，按了麥克風只會安靜地回到首頁。
   不改上課核心：只看那兩處的文字變化，換成看得懂的話；鍵都是按原本的麥克風鍵、打字鍵。 */
(() => {
  const LN = window.__ntLine; if (!LN) return; const H = document.documentElement, B = document.body, $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const live = () => { try { return !!(window.__qlive() || {}).want; } catch (e) { return B.classList.contains('live'); } }, quiet = () => B.classList.contains('quiet') || B.classList.contains('agnv');
  /* 網路是不是真的不通，一律問 mixa/server.js 的 __ntNet（真的連一次伺服器），不看 navigator.onLine 也不看錯誤訊息的字 */
  const NET = window.__ntNet || { down: () => navigator.onLine === false, check: async () => navigator.onLine === false }, down = NET.down;
  const app = !!window.NativePocket || /; wv\)/.test(navigator.userAgent);
  const css = document.createElement('style'); css.id = 'lnTellCss'; css.textContent = `
  html.ln #btToast#btToast{display:none!important}
  html.ln body[data-hs-tl]:not(#zz) :is(#gst,#triThink){opacity:0!important}
  html.ln body:is(.agmenu,.v15rail,[data-hs-pn]:not(#zz)) #lnTip{opacity:0!important;pointer-events:none!important}   /* 有視窗或選單開著，提示就先讓開 */
  #lnTell{position:fixed;z-index:60;left:50%;bottom:var(--tlB,150px);width:min(440px,calc(100vw - 32px));box-sizing:border-box;padding:20px;border-radius:28px;display:grid;grid-template-columns:44px 1fr;gap:4px 14px;background:var(--gdPan,var(--pane,#fff));color:var(--gdInk,var(--ink,#111));box-shadow:var(--gdPanS,0 20px 60px -20px rgba(0,0,0,.4));translate:-50% 14px;scale:.97;opacity:0;visibility:hidden;transition:opacity .24s ease,translate .55s cubic-bezier(.28,.4,.1,1),scale .55s cubic-bezier(.28,.4,.1,1),visibility 0s .3s}
  #lnTell.on{translate:-50% 0;scale:1;opacity:1;visibility:visible;transition-delay:0s}
  #lnTell .ic{grid-row:1/3;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--gdF,rgba(0,0,0,.05));color:var(--ln,currentColor)}#lnTell .ic svg{width:22px;height:22px}
  #lnTell b{font-size:17px;font-weight:600;line-height:1.4;align-self:end}#lnTell p{margin:0;font-size:15px;line-height:1.55;opacity:.74}
  #lnTell:not(.has) b:only-of-type{align-self:center}
  #lnTell .bt{grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px;margin-top:14px}#lnTell .bt:empty{display:none}
  #lnTell .bt button{all:unset;box-sizing:border-box;height:46px;padding:0 22px;border-radius:23px;font-size:15px;font-weight:600;cursor:pointer;display:grid;place-items:center;background:var(--gdP,transparent);box-shadow:var(--gdPs,0 0 0 1px var(--line,#ddd));color:inherit;-webkit-tap-highlight-color:transparent;transition:scale .16s}#lnTell .bt button:focus-visible{outline:2px solid var(--ln);outline-offset:2px}
  #lnTell .bt button.go{background:var(--gdM,var(--ink,#111));box-shadow:var(--gdMs,none);color:var(--gdOn,var(--bg,#fff))}
  body.v15m #lnTell .bt button{flex:1;padding:0 10px}
  #lnTip{position:fixed;z-index:21;left:var(--tpX,50%);top:var(--tpY,80%);translate:-50% calc(-100% + 8px);padding:10px 18px;border-radius:20px;font-size:15px;font-weight:600;white-space:nowrap;background:var(--gdP,var(--pane,#fff));color:var(--gdInk,var(--ink));box-shadow:var(--gdPs,0 0 0 1px var(--line));opacity:0;pointer-events:none;transition:opacity .3s,translate .55s cubic-bezier(.28,.4,.1,1)}#lnTip.on{opacity:1;translate:-50% -100%}#lnTip.sd{translate:calc(-100% - 8px) -50%}#lnTip.sd.on{translate:-100% -50%}#lnTip.sd.su{translate:-100% calc(-100% + 8px)}#lnTip.sd.su.on{translate:-100% -100%}
  @media(prefers-reduced-motion:reduce){#lnTell,#lnTip{transition:opacity .2s}}`; document.head.append(css);

  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = { mic: svg('<path d="M9 9.5V6a3 3 0 0 1 6 0v5M6 11.5a6 6 0 0 0 9.5 4.9M18 11.5c0 .8-.1 1.500-.4 2.200M12 17.500V21M4 4l16 16"/>'), net: svg('<path d="M3 9.500a13 13 0 0 1 4.500-2.800M12 6c3.500 0 6.600 1.300 9 3.500M6 13a8.500 8.500 0 0 1 4-2.200M15 11.200c1.100.4 2.100 1 3 1.800M9.200 16.200a4 4 0 0 1 5.600 0M12 19.500h.01M4 4l16 16"/>'), bad: svg('<path d="M12 8v5M12 16.500h.01"/><circle cx="12" cy="12" r="9"/>'), time: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') };

  const box = el('div'); box.id = 'lnTell'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); B.append(box); let kind = '', tm = 0, last = '', lastT = 0;
  function hide() { clearTimeout(tm); if (!kind) return; kind = ''; box.classList.remove('on'); }
  function show(k, ic, title, text, bts, ms) {
    const n = Date.now(); if (k === last && !kind && n - lastT < 6000 && ms) return; last = k; lastT = n; clearTimeout(tm); kind = k;
    const i = el('div', 'ic'); i.innerHTML = IC[ic]; const b = el('div', 'bt'); (bts || []).forEach(([t, f, go]) => { const x = el('button', go ? 'go' : '', t); x.type = 'button'; x.onclick = e => { e.stopPropagation(); hide(); f && f(); }; b.append(x); });
    box.replaceChildren(i, el('b', '', title), el('p', '', text), b);
    const v = quiet() ? ($('qPanel') && $('qPanel').offsetWidth ? $('qPanel') : $('v15kb')) : $('vbtn'), r = v && v.getBoundingClientRect(); box.style.setProperty('--tlB', (r && r.width && r.top > innerHeight * .45 ? innerHeight - r.top + 22 : 28) + 'px');
    requestAnimationFrame(() => kind && box.classList.add('on')); if (ms) tm = setTimeout(hide, ms);
  }
  let ask = ''; let pass = 0; const again = () => { pass = Date.now() + 1200; const v = $('vbtn'); if (v) v.click(); }, type = () => { try { window.__mixText.enter(true); } catch (e) {} }, typeB = go => quiet() ? null : ['改用打字', type, go];
  /* 什麼都還沒教就停下來：回首頁，不留一片空白 */
  const home = () => { const t = LN.st(); if (!live() && !t.past && !t.cur) LN.home(); };
  const S = (...a) => a.filter(Boolean);
  const T = {
    mic: () => show('mic', 'mic', '麥克風沒有打開', app ? '到系統的「設定」，在應用程式裡找到這個 App，把麥克風權限改成允許。' : '點網址左邊的小圖示，把麥克風改成允許。', S(typeB(), ['再試一次', again, 1])),
    busy: () => show('busy', 'mic', '麥克風正在被別的程式用', '關掉正在錄音或通話的程式，再按一次。', S(typeB(), ['再試一次', again, 1])),
    none: () => show('none', 'mic', '找不到麥克風', '這台裝置沒有可以用的麥克風，用打字也能上課。', S(['再試一次', again], typeB(1))),
    net: () => show('net', 'net', '現在沒有網路', B.classList.contains('v15m') && parent === window ? '老師要連上網路才能回答。' : '老師要連上網路才能回答。筆記還是可以照常寫。', [['知道了'], ['再試一次', again, 1]]),
    off: d => show('off', d ? 'net' : 'bad', '連不上老師', d ? '檢查一下網路，再按一次。' : '等幾秒，再按一次。', [['知道了'], ['再試一次', again, 1]]),
    drop: () => show('drop', 'net', '網路斷了', '連上之後老師會接著講。', [], 0),
    slow: () => show('slow', 'net', '連線不太穩', '正在重新連線，等一下就好。', [], 4500),
    cap: () => show('cap', 'time', '今天的語音時間用完了', '還是可以打字問老師，明天就能再用說的。', S(['知道了'], typeB(1))),
    pts: s => { const m = /這個月|本月/.test(s), d = /今天|每日|明天/.test(s); show('pts', 'time', m ? '這個月的額度用完了' : d ? '今天的額度用完了' : '額度用完了', (m ? '下個月會自動補滿。' : d ? '明天會自動補滿。' : '') + (B.classList.contains('v15m') && parent === window ? '課也都還在。' : '筆記照常能寫，課也都還在。'), [window.NTQuota && ['看用量', () => window.NTQuota.open()], ['知道了', home, 1]].filter(Boolean)); },
    again: t => { const q = ask; if (!q) return t ? T.net() : T.full(); show('again', t ? 'net' : 'bad', t || '老師剛才沒接上', '你問的是「' + (q.length > 40 ? q.slice(0, 39) + '…' : q) + '」', [typeB(), ['再送一次', () => { try { window.__qsend(q); } catch (e) {} }, 1]]); },
    login: () => show('login', 'bad', '登入過期了', '重新登入後就能接著上課，學過的內容都還在。', [['知道了'], ['重新登入', () => { try { top.location.reload(); } catch (e) { location.reload(); } }, 1]]),
    full: () => show('full', 'time', '老師現在有點忙', '等幾秒，再說一次剛才那句。', [], 7000),
    voice: () => show('voice', 'bad', '老師的聲音沒有出來', '再說一次剛才那句。', S(typeB()), 7000),
    err: () => show('err', 'bad', '剛才那一步沒有成功', '再說一次，或換個方式問問看。', [], 5000)
  };
  let vN = 0, vT = 0;
  function read(s) {
    s = String(s || ''); if (!s) return;
    if (/這句沒有送出去/.test(s) && live()) return T.again(/網路斷了/.test(s) ? '網路斷了' : ''); if (kind === 'again' && /重新連線/.test(s)) return;   /* 重試到底了：給「再送一次」，別再寫等一下就好 */
    if (/連不上老師/.test(s) && !down()) { T.off(); NET.check().then(d => { if (d && kind === 'off') T.off(1); }); return; } if (kind === 'off' && /重新連線|已結束/.test(s)) return;   /* 一開始就連不上：課已經停了，不會自己接回來 */
    if (/點數(已)?用完|花費已到上限/.test(s)) return T.pts(s);
    if (/麥克風被拒|NotAllowed|Permission/.test(s)) return T.mic(); if (/別的程式占用|NotReadable/.test(s)) return T.busy(); if (/麥克風打不開/.test(s)) return /NotFound/.test(s) ? T.none() : T.busy();
    if (/每日語音上限|額度|用完/.test(s)) return T.cap(); if (/登入|401|金鑰|通行密碼/.test(s)) return T.login();
    if (/429|529|overload|錯誤 ?5\d\d/i.test(s)) return T.full();
    if (down()) return live() ? T.drop() : /重新連線/.test(s) ? T.slow() : T.net();
    /* 聽寫、念稿的服務退回一句（網路是好的）：會自己接回來，偶爾一次不用說；一分鐘內第二次才講 */
    if (/聽寫|念稿/.test(s)) { const n = Date.now(); vN = n - vT < 60000 ? vN + 1 : 1; vT = n; if (vN > 1 && /念稿/.test(s)) T.voice(); return; }
    if (/重新連線/.test(s)) return;
    if (/連不上|連不到|關閉|逾時|網路|timeout|fetch|Network/i.test(s)) { NET.check().then(d => d ? (live() ? T.drop() : T.net()) : T.err()); return; }
    T.err();
  }
  window.__lnTell = read; /* mixa/server.js 斷線重送時用 */
  const see = (id, f) => { const e = $(id); if (!e) return setTimeout(() => see(id, f), 1500); new MutationObserver(() => f(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true }); };
  see('hint', s => { if (/麥克風(被|打不開)|連不上|重新連線/.test(s)) read(s); }); see('btToast', read);
  /* 老師試了兩次都沒接上：那句問題還在，按一下就再送，不用重講 */
  let said = ''; see('cap', s => { if (s === said) return; said = s; if (/^你：/.test(s)) { ask = s.slice(2).trim(); if (kind === 'again') hide(); } else if (/^老師：.{0,6}剛剛連線有點忙/.test(s)) T.again(); });
  /* 額度用完：用量圓圈那支會跳一張只寫「已用完」的小窗，課卻還開著、老師一直請你再說一次。改成這張（什麼時候恢復、現在能做什麼），並停下這堂課 */
  new MutationObserver(() => { const q = $('ntqScrim'), f = q && q.querySelector('.ntq-full'); if (!f) return; const m = (f.querySelector('.ntq-note') || f).textContent; q.remove(); T.pts(m); if (live()) again(); }).observe(B, { childList: true });

  /* 沒網路：按下去之前就講，不要讓他等；「再試一次」一定放行（剛接回來、還沒確認到的那一下） */
  const stop = e => { if (!down() || live() || Date.now() < pass) return; const t = e.target; if (!t.closest) return;
    if (e.type === 'keydown' ? e.key === 'Enter' && !e.isComposing && t.closest('#qIn,#v15kb input,#v15kb textarea') : t.closest('#vbtn,.lnG,#qSend,#qOpts button,.mxVoice')) { e.preventDefault(); e.stopImmediatePropagation(); T.net(); } };
  window.addEventListener('click', stop, true); window.addEventListener('keydown', stop, true);
  const ok = () => { if (kind === 'net' || kind === 'drop' || kind === 'slow') hide(); };
  addEventListener('nt-net', e => { if (e.detail) { if (live()) T.drop(); } else { ok(); if (kind === 'off') hide(); } });
  /* 語音鍵上方的小字：聽寫那條連線斷了，bridge 一律寫「網路斷了，正在接回來」。伺服器自己關掉的，一秒多就接回來、你說的話也先存著，不用說；
     確認真的沒網路才照寫，三秒還沒接回來就只說正在接麥克風 */
  const hintW = f => { let dn = 0, shown = 0; return (t, ms) => { t = String(t || '');
    if (/^網路斷了/.test(t)) { const my = dn = Date.now(); shown = 0; NET.check().then(d => { if (dn === my && d) { shown = 1; f(t, ms); } }); setTimeout(() => { if (dn === my && !shown) { shown = 1; f('正在接回麥克風', ms); } }, 3000); return; }
    const skip = !shown && /^接回來了，請說/.test(t); dn = 0; shown = 0;   /* 沒說過斷，就不用說接回來 */ if (!skip) f(t, ms); }; };
  (function w(n) { const f = window.__triHint; if (f) window.__triHint = hintW(f); else if (n < 40) setTimeout(w, 500, n + 1); })(0);
  document.addEventListener('pointerdown', e => { if (kind && !box.contains(e.target) && kind !== 'drop') hide(); }, true);

  /* 第一次使用：麥克風上面一句話，開始過一次就不再出現 */
  let told = 1; try { told = localStorage.getItem('nt_told') || LN.items(4).some(t => t.note); } catch (e) {}
  const tip = el('div', '', '按一下，直接用說的問'); tip.id = 'lnTip'; B.append(tip);
  const place = () => { if (told && !tip.classList.contains('on')) return; const v = $('vbtn'), r = v && v.getBoundingClientRect(), on = !told && !kind && !quiet() && !live() && B.classList.contains('u2home') && !H.classList.contains('lnGo') && !H.classList.contains('lnM') && r && r.width > 0;
    if (r && r.width) { const sd = r.left > innerWidth * .62 && r.width < 90 && innerWidth > innerHeight; tip.classList.toggle('sd', sd);   /* 手機橫拿：麥克風在右邊，提示放它左邊 */ if (sd) { const k = $('v15kb').getBoundingClientRect(), up = k.top > 122; /* 上面放得下就放上面，放左邊會蓋到圖 */ tip.classList.toggle('su', up); tip.style.setProperty('--tpX', (up ? k.right : k.left - 14) + 'px'); tip.style.setProperty('--tpY', (up ? k.top - 12 : r.top + r.height / 2) + 'px'); } else {
      tip.style.setProperty('--tpX', r.left + r.width / 2 + 'px'); tip.style.setProperty('--tpY', r.top - 16 + 'px'); } } tip.classList.toggle('on', !!on); };
  const done = () => { if (told) return; told = 1; try { localStorage.setItem('nt_told', '1'); } catch (e) {} place(); };
  if (!told) { setTimeout(place, 1900); new MutationObserver(() => { if (live()) done(); else place(); }).observe(B, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(place).observe(H, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(place).observe(box, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', place); }
  window.__ntTell = { place: () => told || place(), read, show: k => T[k] && T[k](), hide, ok };
})();

/*NT_RUB*/
/* 拿筆來回塗、轉圈就擦掉底下的筆跡（12/27 Richard）。說明在 app/scratch.md
   這個動作有專利訴訟（gest.md）。Richard 12/27 22:18 決定上架版也可以帶；律師若有意見：build.py 把 SCRATCH 換成空字串（或刪掉頁面裡 NT_RUB 到 NT_RUB_END 那段註解之間），功能就完全沒有了
   （引擎只留一個空的掛鉤 __ntScratch，設定的開關也是有這支才會出現）。
   nt_rub_<App>＝1 開、0 關；沒改過＝照那個 App 本來有沒有。 */
(() => {
  if (window.__ntRub) return;
  const DEF = { goodnotes: 1, onenote: 1, apple: 2 };   /* 2＝塗完筆要停一下才擦（Apple 的做法）；Note Things、Samsung、Notability 官方說明沒有，預設關 */
  const app = () => { try { return localStorage.getItem('nt_gest') || 'own'; } catch (e) { return 'own'; } };
  const on = k => { let v = null; try { v = localStorage.getItem('nt_rub_' + k); } catch (e) {} return v === null ? !!DEF[k] : v === '1'; };
  const toggle = k => { const v = !on(k); try { v === !!DEF[k] ? localStorage.removeItem('nt_rub_' + k) : localStorage.setItem('nt_rub_' + k, v ? '1' : '0'); } catch (e) {} return v; };
  window.__ntRub = { on, toggle, name: '塗一塗擦掉', row: k => [DEF[k] === 2 ? '筆來回塗，停一下' : '筆快速來回塗、轉圈', '擦掉底下的字'] };
  if (window.LINE_PAGE !== 'notes') return;

  /* ---------- 這一筆花多久、最後停了多久（用筆真正的時間，不受畫面卡住影響） ---------- */
  let T = null;
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') T = { id: e.pointerId, t0: e.timeStamp, x: e.clientX, y: e.clientY, tm: e.timeStamp, len: 0, up: 0 }; }, true);
  const step = e => { if (!T || e.pointerId !== T.id) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const p of L.length ? L : [e]) { const d = Math.hypot(p.clientX - T.x, p.clientY - T.y); if (d > 3) { T.len += d; T.x = p.clientX; T.y = p.clientY; T.tm = p.timeStamp; } } };
  addEventListener('pointermove', step, true); addEventListener('pointerup', e => { if (T && e.pointerId === T.id) T.up = e.timeStamp; }, true);

  /* ---------- 幾何 ---------- */
  const even = (P, n) => { let L = 0; const D = [0]; for (let i = 1; i < P.length; i++) D.push(L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)); if (!L) return { p: [P[0]], L: 0 }; const o = []; let j = 1; for (let i = 0; i <= n; i++) { const d = L * i / n; while (j < P.length - 1 && D[j] < d) j++; const f = (d - D[j - 1]) / (D[j] - D[j - 1] || 1), a = P[j - 1], b = P[j]; o.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); } return { p: o, L }; };
  const hull = P => { const S = [...P].sort((a, b) => a.x - b.x || a.y - b.y), c = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(S), ...half(S.reverse())]; };
  const area = h => Math.abs(h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
  /* 離外框多遠：正的在裡面 */
  const depth = (h, p) => { let m = 1e9; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l) m = Math.min(m, ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / l); } return m; };
  /* 來回幾次：試十二個方向，取來回最多的；每一趟要走過整體寬度的一半以上才算 */
  function sweeps(p) {
    let best = { n: 0, ext: 0, at: [] };
    for (let k = 0; k < 12; k++) {
      const c = Math.cos(k * Math.PI / 12), s = Math.sin(k * Math.PI / 12), v = p.map(q => q.x * c + q.y * s), lo = Math.min(...v), hi = Math.max(...v), H = (hi - lo) * .5; if (!H) continue;
      let d = 0, e = 0, a = 0, b = 0, at = []; for (let i = 1; i < v.length; i++) {
        if (!d) { if (v[i] > v[b]) b = i; if (v[i] < v[a]) a = i; if (v[b] - v[a] > H) { d = b > a ? 1 : -1; e = i; } continue; }
        if ((v[i] - v[e]) * d > 0) e = i; else if ((v[e] - v[i]) * d > H) { at.push(e); d = -d; e = i; } }
      if (at.length > best.n) best = { n: at.length, ext: hi - lo, at };
    }
    return best;
  }
  const cross = (a, b, c, d) => { const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  /* 底下那一筆自己就是塗黑、陰影線：再塗一層是加深，不是要擦 */
  function shade(P) { if (P.length < 12) return false; const { p, L } = even(P, 160), w = sweeps(p); if (w.n < 5) return false; const A = area(hull(p)); if (L / Math.sqrt(A || 1) > 11) return true; let s = 0; for (let i = 1; i < w.at.length; i++) { const a = p[w.at[i - 1]], b = p[w.at[i]]; let l = 0; for (let j = w.at[i - 1]; j < w.at[i]; j++) l += Math.hypot(p[j + 1].x - p[j].x, p[j + 1].y - p[j].y); if (Math.hypot(b.x - a.x, b.y - a.y) > l * .94) s++; } return s >= (w.at.length - 1) * .7; }

  /* 這一筆是不是在擦：回傳要擦掉的筆跡，不是就回傳空的 */
  function find(P, S, t) {
    if (P.length < 12) return []; const { p, L } = even(P, 240), w = sweeps(p); if (w.n < 4 || w.n / t < 5) return [];   /* 至少五趟、一秒五趟以上：慢慢畫的線圈、陰影線不算 */
    let h = hull(p); if (h.length < 3) return []; const A = area(h), xs = p.map(q => q.x), ys = p.map(q => q.y), bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (depth(h, { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length }) < 0) h = h.reverse();
    const mid = { x: (bx[0] + bx[2]) / 2, y: (bx[1] + bx[3]) / 2 }, thin = A / Math.max(bx[2] - bx[0], bx[3] - bx[1], 1), pad = Math.max(1.5, thin * .12), inn = p.filter(q => depth(h, q) > thin * .22).length / p.length;
    if (inn < .12 && w.n < 8) return [];   /* 中間是空的：在圈重點，不是在塗 */
    const hit = [], tiny = []; let X = 0, deep = 0, all = 0;
    for (const s of S) {
      const q = s.points; if (s.kind !== 'pen' || !q || !q.length) continue; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const u of q) { a = Math.min(a, u.x); b = Math.min(b, u.y); c = Math.max(c, u.x); d = Math.max(d, u.y); } if (c < bx[0] - pad || a > bx[2] + pad || d < bx[1] - pad || b > bx[3] + pad) continue;
      const e = even(q, 60), D = e.p.map(u => depth(h, u)), inside = D.filter(v => v > -pad).length / D.length; if (inside < .65) continue;   /* 大部分都在塗的範圍裡才擦；只碰到一角的長線、座標軸不動 */
      let n = 0; for (let i = 1; i < e.p.length; i++) for (let j = 1; j < p.length; j++) if (cross(e.p[i - 1], e.p[i], p[j - 1], p[j])) n++;
      if (!n) { const m = Math.max(3, thin * .22) ** 2; if (inside > .8 && e.p.filter(u => p.some(v => (u.x - v.x) ** 2 + (u.y - v.y) ** 2 < m)).length > e.p.length * .7) tiny.push(s); continue; }   /* 和塗的方向平行，沒有交叉：靠別筆確定是在擦之後，貼著的一起擦 */
      const k = shade(q); hit.push(s); if (k) continue; X += n; all += e.L; deep += e.L * D.filter(v => v > thin * .16).length / D.length;
    }
    if (X < 3 || deep < all * .35) return [];   /* 底下的線都貼著外圍：在幫畫好的框塗黑 */
    return [...hit, ...tiny];
  }

  /* 引擎放開筆時問一聲：true＝這一筆是在擦，不要留下來 */
  window.__ntScratch = (E, d) => { try {
    const k = app(); if (!on(k) || !T || !d || d.tool.tool !== 'pen' || d.from) return false; const hold = DEF[k] === 2; if (d.snapped && !hold) return false; if (hold && (T.up || performance.now()) - T.tm < 260) return false;
    const t = (T.tm - T.t0) / 1000; if (t < .2 || t > 6 || T.len < 90 || T.len / t < 350) return false;
    const g = E.doc.page(d.pageId); if (!g) return false; const R = find(d.points, window.__nqInk.V ? window.__nqInk.V(g) : g.strokes, t); if (!R.length) return false;
    E.doc.commit({ kind: 'strokes', removed: R, added: [] }); return true;
  } catch (e) { return false; } };
  window.__ntRub.find = find;
})();

/*NT_RUB_END*/
/* 操作風格的名稱和小動畫（12/27 Richard：正式版畫面不出現任何別家 App 名稱，但要看得懂是哪一種）
   設定（gest.js）和匯入（move.js）共用，畫面上的字只在這裡改。鍵是內部代號（nt_gest、nt_from），不可以顯示出來。
   n＝名稱，g＝最好認的動作，look＝那種 App 長什麼樣子，art＝自己畫的手勢小動畫。說明在 app/gest.md */
(() => {
  if (window.__ntStyle) return;
  const f = (x, y, c) => '<circle class="osF ' + c + '" cx="' + x + '" cy="' + y + '" r="5.500"/>', INK = 'M13 21c5-9 9-9 11-1s6 8 10-1 8-8 11 0 7 6 13-3';
  const PEN = (c, b) => '<g class="' + c + '"><path class="osW" d="m24 22 3-7.500 11-11 5 5-11 11z"/><path d="m24 22 3-7.500 11-11 5 5-11 11zM27 14.500l5 5"/>' + (b ? '<path class="osB" d="m33.500 13.500 3.500-3.500"/>' : '') + '</g>';
  const art = (k, s) => '<svg class="osA os-' + k + '" aria-hidden="true" viewBox="0 0 72 48" width="72" height="48" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><rect class="osP" x="1.500" y="1.500" width="69" height="45" rx="9"/><path class="osI" pathLength="1" d="' + INK + '"/>' + s + '</svg>';
  const S = {
    own: { n: 'Note Things', g: '筆尖按住不動，擦掉', look: '原本的操作', art: art('own', '<circle class="osR" cx="24" cy="21" r="8"/>' + PEN('osN')) },
    goodnotes: { n: '雙點', g: '兩指點兩下，復原', look: '上方一排工具，有分頁標籤', art: art('two', f(29, 36, 'osT2') + f(44, 34, 'osT2')) },
    samsung: { n: '側鍵', g: '按住筆的側鍵，擦掉', look: '平板內建的筆記（安卓）', art: art('side', PEN('osM', 1)) },
    notability: { n: '單點', g: '兩指點一下，復原', look: '一條長長往下捲的紙', art: art('one', f(29, 36, 'osT1') + f(44, 34, 'osT1')) },
    apple: { n: '三指滑', g: '三指往左滑，復原', look: '平板內建的筆記（iPad）', art: art('swipe', '<g class="osS">' + f(34, 37, '') + f(47, 34, '') + f(60, 37, '') + '</g>') },
    onenote: { n: '塗抹', g: '筆來回塗，擦掉', look: '左邊一排分頁，紙沒有邊界', art: art('rub', '<path class="osZ" pathLength="1" d="m13 27 7-15 4 17 7-18 5 18 6-18 5 17 6-16 4 13"/>') }
  };
  /* 只播三次就停在原本的樣子，不會一直耗電；不用 opacity（筆記頁的省效能程式會改寫它） */
  const css = document.createElement('style'); css.id = 'ntOpCss';
  css.textContent = `.osA{display:block;flex:none;overflow:hidden}.osP{stroke-opacity:.28}.osI{stroke-width:2.4}.osF{fill:currentColor;fill-opacity:.32;stroke:none}.osW{fill:var(--osBg,#fff);stroke:none}.osB{stroke-width:4.500}.osZ{stroke-opacity:.5;stroke-width:3.400}.osR{stroke-opacity:.4}
  .osA :is(.osF,.osR){transform-box:fill-box;transform-origin:center}.osI,.osZ{stroke-dasharray:1 2}
  @media(prefers-reduced-motion:no-preference){.osA *{animation:0s cubic-bezier(.28,.4,.1,1) .5s 3}
  .osA .osI{animation-name:osGone;animation-duration:3s}.osA .osT1{animation-name:osTap1;animation-duration:3s}.osA .osT2{animation-name:osTap2;animation-duration:3s}.osA .osS{animation-name:osSwipe;animation-duration:3s}.osA .osM{animation-name:osRun;animation-duration:3s}.osA .osR{animation-name:osRing;animation-duration:3s}.osA .osZ{animation-name:osRub;animation-duration:3s;animation-timing-function:linear}}
  
  
  
  
  
  
  `;
  (document.head || document.documentElement).append(css);
  window.__ntStyle = k => S[k] || S.own; window.__ntStyle.keys = Object.keys(S);
})();

/* 熟悉的手勢（12/27 Richard：第一次打開先問原本用哪個筆記 App，手勢照舊；之後在設定改）。說明與來源在 app/gest.md
   nt_gest = own｜goodnotes｜samsung｜notability｜apple｜onenote（沒有＝own，和以前完全一樣）
   筆記頁：聽手指、套用；學習頁：設定裡的「筆記操作」。開場畫面放一個空的 <div data-nt-gest>，這裡看 nt_from（選到的 App）自己填。
   「塗一塗擦掉」獨立在 app/scratch.js，可以整個拿掉；「畫圈就選取」不做：這兩個手勢有專利訴訟（gest.md）。 */
(() => {
  if (window.__ntGest) return;
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const AND = /Android/.test(navigator.userAgent);
  /* tb＝工具列多放哪幾顆；pp＝紙張面板最前面放哪幾種（都是引擎自己畫的線）。two／three＝幾指點幾下；swipe＝三指左右滑；four＝四指點一下收起工具列；back＝擦完自動換回筆。只放官方說明查得到的。這裡的鍵只是內部代號，畫面上的名稱和小動畫在 app/opstyle.js */
  const P = {
    own: {},
    goodnotes: { two: 2, three: 2, tb: ['tape', 'shape', 'text', 'laser', 'note', 'zoom', 'ruler'], pp: ['blank', 'dots', 'grid', ['lines', 24], ['lines', 36], 'cornell'] },
    samsung: { spen: 1, tb: ['note', 'conv', 'text', 'zoom', 'shape'], pp: ['blank', ['lines', 28], ['lines', 40], 'grid', 'dots', 'staff'] },
    notability: { two: 1, three: 1, swipe: 1, four: 1, back: 1, tb: ['tape', 'text', 'zoom', 'note', 'ruler', 'laser'], pp: ['blank', ['lines', 30], 'grid', 'dots', ['grid', 40], ['dots', 40]] },
    apple: { swipe: 1, tb: ['ruler', 'text', 'conv'], pp: ['blank', ['lines', 24], ['lines', 34], ['lines', 46], ['grid', 22], ['grid', 40]] },
    onenote: { tb: ['shape', 'text', 'ruler', 'laser'], pp: ['blank', ['lines', 24], ['lines', 34], ['grid', 18], ['grid', 28], ['grid', 44]] }
  };
  const I = d => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const TL = { shape: ['形狀'],   /* 引擎本來就有，平常收在「更多」 */
    text: ['文字方塊', I('<path d="M5 7V5h14v2M12 5v14M9.500 19h5"/>'), () => window.__nqTextBox()],
    ruler: ['直尺', I('<path d="M3.500 15.500 15.500 3.500l5 5-12 12z"/><path d="m7 12 2 2M10 9l2.500 2.500M13 6l2 2"/>'), () => window.__nqToolbox('ruler')],
    laser: ['雷射筆', I('<path d="m4 20 8.500-8.500"/><circle cx="15.500" cy="8.500" r="2"/><path d="M15.500 2.800v1.400M21.200 8.500h-1.400M19.500 4.500l-1 1M19.500 12.500l-1-1"/>'), () => window.__nqLaserSet(!H.classList.contains('nq-laser'))],
    conv: ['手寫轉文字', I('<path d="M4 7V5h10v2M9 5v12M6.500 17h5"/><path d="M15 12.500c1.500-1.200 2.600-1.200 3.400 0 .7 1-.3 2.600-1.900 3.500h3"/>'), () => window.__nqToolbox('text')],
    tape: ['膠帶', I('<path d="M3 9h18v6H3z"/><path d="m7 15 4-6M12 15l4-6"/>'), () => window.__nqStick.tape()],
    note: ['便利貼', I('<path d="M4.500 4.500h15v9.500l-5.500 5.500H4.500z"/><path d="M19.500 14H14v5.500M8 9h8"/>'), () => window.__nqStick.note()],
    zoom: ['放大書寫', I('<rect x="3" y="10.500" width="18" height="10" rx="2.500"/><path d="M6.500 16.500c1.300-3.200 2.700-3.200 3.400-.6s2 2.600 3.200-.4M14.500 3.500H21v3.300h-6.500z"/>'), () => window.__nqZoom()],
    table: ['表格', I('<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M3.500 10h17M3.500 14.500h17M9.500 5v14M15 5v14"/>'), () => window.__nqInsert.table()],
    axes: ['座標軸', I('<path d="M5 20V4M5 4 3 6.500M5 4l2 2.500M4 19h17M21 19l-2.500-2M21 19l-2.500 2"/>'), () => window.__nqInsert.axes()] };
  /* 工具列上本來就有、收在「更多」裡的鍵：釘上去時按下＝代按原本那顆 */
  const VIA = { snap: '框選截圖', stamp: '印章', paper: '紙張', calc: '計算機', review: '複習' }; for (const k in VIA) TL[k] = [VIA[k], '', () => press(VIA[k])];
  /* 平常就在上面的；筆、橡皮擦、插入圖片、更多固定，不給拿掉 */
  const STD = { hl: '螢光筆', lasso: '套索', ai: 'AI 筆', undo: '復原', redo: '重做' }, SK = Object.keys(STD);
  const navEl = () => document.querySelector('main > nav[aria-label="工具列"]'), press = l => { const b = navEl() && navEl().querySelector('button[aria-label="' + l + '"]'); if (!b) return; H.classList.add('nq-moreopen'); b.click(); setTimeout(() => H.classList.remove('nq-moreopen'), 400); };
  const H = document.documentElement, PN = { blank: '空白', dots: '點格', grid: '方格', lines: '橫線', cornell: '康乃爾', staff: '五線譜' };
  const cur = () => { const k = get('nt_gest', 'own'); return P[k] ? k : 'own'; };
  /* 釘在上方的：每種操作各記一份 nt_pin_<App>；沒改過＝現在的樣子加上那個 App 才有的（預設版一顆都不多） */
  const def = k => [...SK, ...(P[k].tb || [])], mine = k => { try { const a = JSON.parse(get('nt_pin_' + k, 'null')); return Array.isArray(a) ? a.filter(x => STD[x] || TL[x]) : null; } catch (e) { return null; } }, pinned = k => mine(k) || def(k);
  const pin = x => { const k = cur(), a = x == null ? null : pinned(k).includes(x) ? pinned(k).filter(y => y !== x) : [...pinned(k), x]; put('nt_pin_' + k, a && [...a].sort().join() !== def(k).sort().join() ? JSON.stringify(a) : null); pins(); redraw(); }, redraw = () => document.querySelectorAll('.ntGe').forEach(e => e.__draw && e.__draw());
  const set = k => { if (!P[k]) return; put('nt_gest', k); apply(); document.querySelectorAll('.ntGe').forEach(e => e.__draw && e.__draw()); };
  const rows = k => { const p = P[k], L = [], t = n => n > 1 ? '點兩下' : '點一下';
    if (p.two) L.push(['兩指' + t(p.two), '復原']); if (p.three) L.push(['三指' + t(p.three), '重做']); if (k === 'own') L.push(['三指點一下', '重做']);
    if (p.swipe) L.push(['三指往左、往右滑', '復原、重做']); if (p.four) L.push(['四指點一下', '收起工具列']);
    if (AND) L.push(['按住筆側鍵', '橡皮擦']); if (k === 'own') L.push(['筆尖按住不動', '橡皮擦']);
    if (p.back) L.push(['擦完', '自動換回筆']); const R = window.__ntRub; if (R && R.on(k)) L.push(R.row(k)); L.push(['畫完停住', '變成標準形狀']); L.push(['兩指', '縮放、移動']); if (p.tb) L.unshift(['工具列多了', p.tb.map(k => TL[k][0]).join('、')]); return L; };

  /* ---------- 套用到筆記引擎 ---------- */
  function apply() {
    const M = window.__hnqSet; if (!M) return; const k = cur(), on = get('nt_gest_on', 'own');
    if (k !== 'own' && on === 'own') { const s = M.get(); put('nt_gest_old', JSON.stringify({ e: s.eraserSwitch, t: s.gestures.threeFingerTap, c: get('nqp:spenClick', ''), h: get('nqp:spenHold', '') })); }
    if (k === 'own') { if (on === 'own') return kit(k); let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {}
      M.set(s => ({ ...s, eraserSwitch: o.e || 'hold', gestures: { ...s.gestures, threeFingerTap: o.t || 'redo' } })); put('nqp:spenClick', o.c || null); put('nqp:spenHold', o.h || null); put('nt_gest_old', null); }
    else { const s = M.get(); if (s.eraserSwitch !== 'button' || s.gestures.threeFingerTap !== 'none') M.set(s => ({ ...s, eraserSwitch: 'button', gestures: { ...s.gestures, threeFingerTap: 'none' } }));   /* 三指改由這裡判斷，引擎那個關掉，不然會做兩次 */
      let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {} put('nqp:spenClick', P[k].spen ? 'off' : o.c || null); put('nqp:spenHold', P[k].spen ? 'eraser' : o.h || null); }
    put('nt_gest_on', k); kit(k);
  }

  /* ---------- 工具列和紙張：只多放他原本那個 App 有的，圖示和線都是我們自己的 ---------- */
  function kit(k) {
    const p = P[k], M = window.__hnqSet, n = {};
    const L = (p.pp || []).map(x => { const [t, sp] = Array.isArray(x) ? x : [x, 28]; n[t] = (n[t] || 0) + 1; return [t, sp]; }), many = t => n[t] > 1, seen = {};
    const add = L.map(([t, sp]) => { seen[t] = (seen[t] || 0) + 1; return { id: 'g-' + t + sp, name: PN[t] + (many(t) ? (n[t] === 2 ? ['窄', '寬'] : ['窄', '中', '寬'])[seen[t] - 1] : ''), paper: { color: '#ffffff', pattern: t, spacing: sp, lineColor: '#8e8e99', lineOpacity: .35 } }; });
    const s = M.get(), old = s.paperPresets, want = [...add, ...old.filter(q => !String(q.id).startsWith('g-'))];   /* 他自己存的紙張一張都不動 */
    if (JSON.stringify(old.map(q => q.id)) !== JSON.stringify(want.map(q => q.id))) M.set(x => ({ ...x, paperPresets: want }));
    for (const e of document.querySelectorAll('#nqGest .r')) if (e.firstChild.textContent === '按住筆尖不動') e.style.display = k === 'own' ? '' : 'none';   /* 選了別家就沒有這個手勢，小卡也不要寫 */
    pins();
  }
  /* 放得下幾顆就放幾顆，其他左右滑。左上切換鍵加原本的工具列約 980，一顆 50，筆盒每多一支筆 34；拿下一顆就多一個位置。
     直拿或小平板本來就會排成兩排（notes-ui 的 lnR2），工具列自己一排，扣掉切換鍵約 312 再算 */
  const room = (off, want) => { const nav = navEl(), v = nav && nav.dataset.side && nav.dataset.side !== 'top'; if (v) return 0; const w = innerWidth - 975 + 50 * off - 34 * Math.max(0, document.querySelectorAll('#nqPB .pbt').length - 5), f = x => Math.max(0, Math.floor(x / 50)), a = f(w); return a >= want || innerWidth >= 1100 ? a : f(w + 279); };
  function pins() {
    const nav = navEl(); if (!nav) return; const all = pinned(cur()), off = SK.filter(x => !all.includes(x)), n = room(off.length, all.filter(x => TL[x]).length), x0 = n ? all.filter(x => TL[x] && (x !== 'shape')) : [], shp = all.includes('shape') && (x0.length ? n > 1 : n > 0), w = x0, k = shp ? ['shape', ...x0] : x0, mo = nav.querySelector('#nqMore'); let s = document.getElementById('ntPin'); H.classList.toggle('ntShp', shp); H.dataset.ntTb = k.join(' '); H.dataset.ntOff = off.join(' '); H.classList.toggle('ntOwn', cur() === 'own');
    /* 拿下來的收進「更多」，排最前面 */
    const mx = window.__nqMoreExtra; if (mx) { const key = off.join(); if (mx.k !== key) { mx.k = key; for (let i = mx.length; i--;) if (mx[i][0].startsWith('__s_')) mx.splice(i, 1); mx.unshift(...off.map(x => { const b = nav.querySelector('button[aria-label="' + STD[x] + '"]'); return ['__s_' + x, STD[x], b ? b.innerHTML : '', () => press(STD[x])]; })); } }
    if (!w.length) { if (s) s.remove(); return; } const fit = Math.max(1, n - (shp ? 1 : 0));
    if (!s) { s = document.createElement('span'); s.id = 'ntPin'; }
    if (s.dataset.k !== w.join()) { s.dataset.k = w.join(); w.forEach(x => { if (VIA[x]) { const b = nav.querySelector('button[aria-label="' + VIA[x] + '"]'); if (b) TL[x][1] = b.innerHTML; } }); s.replaceChildren(...w.map(x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.dataset.p = x; b.setAttribute('aria-label', TL[x][0] + (VIA[x] ? '（上方）' : '')); b.innerHTML = TL[x][1]; b.onclick = e => { e.stopPropagation(); if (x !== 'laser') window.__nqLaserSet && H.classList.contains('nq-laser') && window.__nqLaserSet(false); TL[x][2](); lit(); setTimeout(lit, 400); }; return b; })); }
    s.style.setProperty('--n', Math.min(fit, w.length)); s.classList.toggle('more', w.length > fit); if (s.parentElement !== nav) nav.insertBefore(s, mo); /* 「更多」還沒長出來也先放，順序看 order，不用等下一輪 */ lit();   /* 釘得比放得下的多：這一段可以左右滑 */
  }
  const lit = () => { const s = document.getElementById('ntPin'); if (!s) return; const R = document.getElementById('nqRuler'), on = { ruler: !!(R && R.classList.contains('on')), laser: H.classList.contains('nq-laser'), tape: !!(window.__nqStick && window.__nqStick.armed), zoom: !!(window.__nqStick && window.__nqStick.zoomed) }; for (const b of s.children) if (b.dataset.p in on) { b.classList.toggle('on', on[b.dataset.p]); b.setAttribute('aria-pressed', on[b.dataset.p]); } };

  /* ---------- 手指：剛寫完、手掌、不是同時落下的都不算 ---------- */
  if (window.LINE_PAGE === 'notes') {
    let G = null, last = null, penT = -1e9, penOn = false, rub = false; const act = a => window.__nqAct && window.__nqAct(a);
    const paper = e => { const E = window.__hnqEditor && window.__hnqEditor(); return !!(E && E.host && e.target && e.target.tagName === 'CANVAS' && E.host.contains(e.target)); };
    const TAP = 350, GAP = 450;
    addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') { if (e.pointerType === 'pen') { penOn = true; penT = performance.now(); if (G) G.ok = false; last = null; } rub = paper(e) && !!P[cur()].back; return; }
      if (cur() === 'own' || !paper(e)) return; const now = performance.now();
      if (!G) G = { t: now, on: new Map(), max: 0, ok: !penOn && now - penT > 700, far: false };
      if (now - G.t > 250 || (e.width || 0) > 38 || (e.height || 0) > 38) G.ok = false;
      G.on.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); G.max = Math.max(G.max, G.on.size);
      if (G.ok && G.max >= 3 && P[cur()].swipe) G.hold = true;
    }, true);
    addEventListener('pointermove', e => {
      if (e.pointerType === 'pen') { penT = performance.now(); return; } if (!G) return; const f = G.on.get(e.pointerId); if (!f) return;
      f.x = e.clientX; f.y = e.clientY; if (Math.hypot(f.x - f.x0, f.y - f.y0) > 12) G.far = true;
      if (G.hold && G.ok) e.stopPropagation();   /* 三指滑動時頁面不要跟著跑 */
    }, true);
    const up = e => {
      if (e.pointerType !== 'touch') {
        if (e.pointerType === 'pen') { penOn = false; penT = performance.now(); }
        if (rub) { rub = false; const U = window.__hnqUI, sw = window.__nqSpenState && window.__nqSpenState().swapped; if (U && U.get().tool === 'eraser' && !sw) setTimeout(() => U.get().tool === 'eraser' && U.set(s => ({ ...s, tool: s.lastInkTool || 'pen' })), 0); }
        return; }
      if (!G) return; const f = G.on.get(e.pointerId); if (!f) return; if (e.type === 'pointercancel') G.ok = false;
      G.all = (G.all || []).concat({ x: f.x - f.x0, y: f.y - f.y0 }); G.on.delete(e.pointerId); if (G.on.size) return;
      const g = G, now = performance.now(), p = P[cur()], dt = now - g.t; G = null; if (!g.ok || g.max < 2) { last = null; return; }
      if (!g.far && dt < TAP) {
        const n = g.max, need = n === 2 ? p.two : n === 3 ? p.three : n === 4 ? p.four : 0, a = n === 2 ? 'undo' : n === 3 ? 'redo' : 'toggleToolbar'; if (!need) { last = null; return; }
        if (need === 1 || (last && last.n === n && g.t - last.t < GAP)) { last = null; act(a); } else last = { n, t: now };
        return; }
      last = null;
      if (g.max === 3 && p.swipe && dt < 700 && g.all.length === 3) { const d = Math.sign(g.all[0].x); if (g.all.every(q => q.x * d > 50 && Math.abs(q.x) > 2 * Math.abs(q.y))) act(d < 0 ? 'undo' : 'redo'); }
    };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    /* 拿雷射筆時改按別的工具＝收起雷射筆；引擎重畫工具列會把這幾顆拿掉，補回去 */
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('main > nav[aria-label="工具列"] button[class*="_tool_"],main > nav .pbt'); if (b && H.classList.contains('nq-laser') && !H.classList.contains('nq-laserpen')) window.__nqLaserSet(false); setTimeout(lit, 60); }, true);
    setInterval(() => { if (!document.hidden) pins(); }, 1500); addEventListener('resize', () => pins());
    let n = 0; const boot = setInterval(() => { if (window.__hnqSet) { clearInterval(boot); apply(); } else if (++n > 200) clearInterval(boot); }, 150);
  }
  addEventListener('storage', e => { if (e.key && e.key.startsWith('nt_pin_')) { if (window.LINE_PAGE === 'notes') pins(); redraw(); } if (e.key === 'nt_gest') { apply(); document.querySelectorAll('.ntGe').forEach(x => x.__draw && x.__draw()); } });

  /* ---------- 畫面：選一個，下面列出會有的手勢 ---------- */
  const css = document.createElement('style'); css.id = 'ntGeCss';
  css.textContent = `.ntGe{text-align:left}.ntGe .ntGeC{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}
  html body .ntGe.ntGe .ntGeC button{all:unset;box-sizing:border-box;min-height:44px;padding:0 18px;border-radius:22px;display:inline-flex;align-items:center;font-size:15px;font-weight:500;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));-webkit-tap-highlight-color:transparent;transition:scale .15s}
.ntGeP{margin:4px 0 18px}.ntGeP>b{display:block;font-size:15px;font-weight:600;margin:0 0 8px}html body .ntGe.ntGe .ntGeR{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;margin:-6px 0 0 -4px;border-radius:22px;font-size:15px;cursor:pointer;text-decoration:underline;text-underline-offset:4px}html body .ntGe.ntGe .ntGeR[hidden]{display:none}html body .ntGe.ntGe .ntGeC button:is([aria-checked=true],[aria-pressed=true]):not(#_#_#_#_){font-weight:600;background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important}
  html body .ntGe.ntGe .ntGeC button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}
  .ntGe dl{margin:0;display:grid;grid-template-columns:max-content 1fr;font-size:15px;line-height:1.5}.ntGe dt,.ntGe dd{margin:0;padding:10px 0;border-top:1px solid var(--gdFl,rgba(127,127,127,.22))}.ntGe dt{padding-right:28px;font-weight:600}.ntGe dt:first-of-type,.ntGe dd:first-of-type{border-top:0}
  .ntGe .ntGeS{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,232px),1fr));gap:10px;margin:6px 0 20px}
  html body .ntGe.ntGe .ntGeS button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;min-height:72px;padding:10px 14px 10px 10px;border-radius:20px;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));--osBg:var(--gdPanF,#f1f1f3);-webkit-tap-highlight-color:transparent;transition:scale .15s}
  .ntGeS span{min-width:0;font-size:15px;font-weight:600;line-height:1.35}.ntGeS i{font-style:normal;text-wrap:balance;display:block;margin-top:2px;font-size:13px;font-weight:400;line-height:1.4}
  html body .ntGe.ntGe .ntGeS button[aria-checked=true]:not(#_#_#_#_){background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important;--osBg:var(--gdM,#1d1d1f)}
  html body .ntGe.ntGe .ntGeS button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}`;
  if (window.LINE_PAGE === 'notes') { const B = 'main > nav[aria-label="工具列"]', T = 'html.lnN.ntShp ' + B + ':not([data-side=left]):not([data-side=right]):not(#_#_)';
    css.textContent += `#ntPin{order:12;display:flex;flex:none;align-items:center;width:calc(var(--n)*50px);overflow-x:auto;scrollbar-width:none;scroll-snap-type:x proximity}#ntPin::-webkit-scrollbar{display:none}#ntPin.more{-webkit-mask:linear-gradient(90deg,transparent 0,#000 12px calc(100% - 14px),transparent);mask:linear-gradient(90deg,transparent 0,#000 12px calc(100% - 14px),transparent)}html.lnN #ntPin>button{flex:none;width:44px!important;margin:0 3px!important;scroll-snap-align:center}
    ${SK.map(k => 'html[data-nt-off~=' + k + ']:not(.nq-moreopen) ' + B + ':not(#_#_#_) button[aria-label="' + STD[k] + '"]').join()}{display:none!important}
    ${Object.keys(TL).filter(k => k !== 'text').map(k => 'html[data-nt-tb~=' + k + '] #nqMoreM [data-l="' + (VIA[k] || { shape: '形狀', conv: '__text' }[k] || '__' + k) + '"]').join()}{display:none!important}
    html.ntOwn #nqImgMenu :is([data-a=table],[data-a=axes],[data-a=gest]),html:not(.ntOwn) #nqMoreM :is([data-l=__table],[data-l=__axes],[data-l=__gest]){display:none!important}
    @media(min-width:700px){html #nqMoreM.on,html #nqMoreM{display:grid;grid-template-columns:repeat(2,minmax(168px,1fr))}#nqMoreM button.sep{grid-column:1/-1}}html.lnN #ntPin>button.on{background:var(--gdF,rgba(127,127,127,.16))!important;border-radius:14px!important}
    ${T} button[class*="_tool_"][aria-label="形狀"]{width:44px!important;min-width:44px!important;opacity:1!important;visibility:visible;pointer-events:auto}`; }
  (document.head || document.documentElement).append(css);
  /* from：開場用，只給「原本的」和「Note Things」兩個選；不給就列出全部（設定） */
  function mount(el, from) {
    if (!el) return; el.classList.add('ntGe'); const keys = from && P[from] && from !== 'own' ? [from, 'own'] : Object.keys(P); if (from && P[from] && get('nt_gest_from') !== from) { put('nt_gest_from', from); set(from); }   /* 重畫時不要蓋掉他剛改選的 */
    el.innerHTML = '<div class="ntGeS" role="radiogroup" aria-label="筆記操作"></div><dl></dl>'; const c = el.firstChild, dl = el.children[1]; let pb = null, rb = null;
    if (!from) { pb = document.createElement('div'); pb.className = 'ntGeP'; pb.innerHTML = '<b>上方工具列</b><div class="ntGeC" role="group" aria-label="上方工具列"></div>'; const g = pb.lastChild; for (const x of [...SK, ...Object.keys(TL)]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.x = x; b.textContent = STD[x] || TL[x][0]; b.onclick = e => { e.stopPropagation(); pin(x); }; g.append(b); } const r = document.createElement('button'); r.type = 'button'; r.className = 'ntGeR'; r.textContent = '恢復預設'; r.onclick = e => { e.stopPropagation(); pin(null); }; pb.append(r); dl.before(pb);
      if (window.__ntRub) { rb = document.createElement('div'); rb.className = 'ntGeP'; rb.innerHTML = '<b>筆的手勢</b><div class="ntGeC"><button type="button" data-rub></button></div>'; const b = rb.querySelector('button'); b.textContent = window.__ntRub.name; b.onclick = e => { e.stopPropagation(); window.__ntRub.toggle(cur()); redraw(); }; dl.before(rb); } }
    keys.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'radio'); const s = window.__ntStyle(k); b.setAttribute('aria-label', s.n + '：' + s.g + '。' + s.look); b.innerHTML = s.art + '<span>' + s.n + '<i>' + s.look + '</i></span>'; b.onclick = e => { e.stopPropagation(); set(k); const v = b.firstChild; v.replaceWith(v.cloneNode(true)); /* 選了就再示範一次 */ }; c.append(b); });
    el.__draw = () => { const k = cur(); [...c.children].forEach(b => b.setAttribute('aria-checked', b.dataset.k === k)); if (pb) { const a = pinned(k); pb.querySelectorAll('[data-x]').forEach(b => b.setAttribute('aria-pressed', a.includes(b.dataset.x))); pb.lastChild.hidden = !mine(k); } if (rb) rb.querySelector('button').setAttribute('aria-pressed', window.__ntRub.on(k)); dl.replaceChildren(...rows(k).filter(x => !pb || x[0] !== '工具列多了').flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); };
    el.__draw();
  }
  /* 開場、「從其他 App 搬過來」（app/move.js）留的空位：一出現就填。用動畫事件偵測，不必一直盯著整頁 */
  css.textContent += '[data-nt-gest]:empty{display:block;min-height:1px;animation:ntGeIn .01s!important}[data-nt-gest]{margin-top:22px}';
  addEventListener('animationstart', e => { if (e.animationName === 'ntGeIn' && get('nt_from')) mount(e.target, get('nt_from')); }, true);
  window.__ntGest = { mount, set, cur, pin, pins, lit: () => lit(), pinned: () => pinned(cur()), apps: Object.keys(P) };

  /* ---------- 設定：平板的學習頁（筆記頁在旁邊那一頁）；手機沒有筆記頁，不放 ---------- */
  if (window.LINE_PAGE === 'learn' && parent !== window) {
    let n = 0; const go = () => { const s = document.getElementById('settings'), a = s && s.querySelector('#u2Adv'); if (!a) { if (++n < 60) setTimeout(go, 500); return; }
      if (s.querySelector('.ntGestBlk')) return; const d = document.createElement('div'); d.className = 'ntGestBlk'; d.innerHTML = '<b>筆記操作</b><div></div>'; mount(d.lastChild); a.before(d); };
    setTimeout(go, 1500);
  }
})();

