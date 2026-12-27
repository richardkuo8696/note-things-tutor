/* MIX A 方塊類元件（Richard 12/21 22:42：「增加魔術方塊元件的模型之類的，以備不時之需，方塊模型等等」）
   rubik：立體魔術方塊（2～5 階），模型只寫公式（"R U R' U'"）或 scramble，引擎算每一面的顏色、轉動的那一層真的在 3D 裡轉
          （每一步重新切成「轉的那一層＋其他層」兩塊凸的方塊，畫的先後只看切面朝哪邊，所以轉動中也不會穿插錯），
          下方公式一個字一個字亮起；可加展開圖 net:true 同步變化。
   blocks：小方塊堆疊模型（數方塊、體積、三視圖），模型只寫每格高度 heights 或長寬高 size，立體位置、遮擋、陰影由引擎算；views:true 畫正／上／側視圖。
   全部是真實顏色：深色模式加 realc 保留顏色，字改用淺色。 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return;
  const R = SB.R, { el, txt, INK, SUB, ACC, AW, num, live } = G;
  const anim = (node, a) => el('animate', { repeatCount: 'indefinite', ...a }, node);
  const dkm = () => document.documentElement.classList.contains('dk');
  /* ---------- 3D 小工具 ---------- */
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrmz = a => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
  const rot = (v, ax, th) => { const c = Math.cos(th), s = Math.sin(th), [x, y, z] = v; return ax === 0 ? [x, y * c - z * s, y * s + z * c] : ax === 1 ? [x * c + z * s, y, -x * s + z * c] : [x * c - y * s, x * s + y * c, z]; };
  const camera = (yaw, pitch) => { const f = nrmz([Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]), r = nrmz([f[2], 0, -f[0]]), u = cross(f, r); return { f, r: mul(r, 1), u: mul(u, -1) }; };
  const shade = (c, k) => { const m = /^#?([0-9a-f]{6})$/i.exec(c); if (!m) return c; const n = parseInt(m[1], 16); const f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join(''); };
  const LIGHT = nrmz([-.35, 1, .55]);
  const lit = (c, n) => shade(c, Math.max(-.15, Math.min(.1, (dot(n, LIGHT) - .55) * .32)));
  const hsh = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* ================= 魔術方塊 ================= */
  const COL = { U: '#f7f7f4', D: '#f6d23a', F: '#2fb35a', B: '#2f6fe0', R: '#e0423a', L: '#f28a2a' };
  const NAMEC = { white: 'U', 白: 'U', yellow: 'D', 黃: 'D', green: 'F', 綠: 'F', blue: 'B', 藍: 'B', red: 'R', 紅: 'R', orange: 'L', 橘: 'L', 橙: 'L' };
  const FACE = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
  const AXI = v => v[0] ? 0 : v[1] ? 1 : 2;
  /* 一個轉動：軸、哪些層（以軸座標判斷）、角度（從外面看順時針＝繞外法線 -90°） */
  const parseMoves = (s, n) => { const out = []; const src = Array.isArray(s) ? s.join(' ') : String(s || '');
    const re = /([2-9]?)([UDFBRLudfbrlMESxyz])(w?)(2?)('|’|i)?(2?)/g; let m; const clean = src.replace(/[()\[\],，、]/g, ' ');
    while ((m = re.exec(clean))) { let [, pre, L, w, t1, pr, t2] = m; const turns = (t1 || t2) ? 2 : 1, prime = !!pr; let face = L.toUpperCase(), lo = 0, hi = 0, whole = false, mid = null;
      const lowerWide = /[udfbrl]/.test(L); if (/[xyz]/.test(L)) { whole = true; face = { x: 'R', y: 'U', z: 'F' }[L]; }
      else if (/[MES]/.test(L)) { mid = L; face = { M: 'L', E: 'D', S: 'F' }[L]; }
      const depth = whole ? n : (w || lowerWide) ? Math.max(2, +pre || 2) : 1;
      const v = FACE[face]; if (!v) continue; out.push({ tok: m[0], ax: AXI(v), sgn: v[AXI(v)], depth, mid, whole, ang: (prime ? 1 : -1) * (Math.PI / 2) * turns, turns }); if (out.length >= 40) break; }
    return out; };
  /* 這一步會轉的方塊：以方塊中心沿軸的「層號」（0＝負側最外層）判斷 */
  const inMove = (mv, c, n) => { const h = (n - 1) / 2, k = Math.round(c[mv.ax] + h); if (mv.whole) return true;
    if (mv.mid) { if (n % 2 === 0) return false; return k === h; }
    return mv.sgn > 0 ? k >= n - mv.depth : k < mv.depth; };
  const layersOf = (mv, n) => { if (mv.whole) return [0, n - 1]; if (mv.mid) return [(n - 1) / 2, (n - 1) / 2]; return mv.sgn > 0 ? [n - mv.depth, n - 1] : [0, mv.depth - 1]; };
  const solved = n => { const S = [], h = (n - 1) / 2; for (const [f, v] of Object.entries(FACE)) { const ax = AXI(v); const o = [0, 1, 2].filter(a => a !== ax);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = [0, 0, 0]; c[ax] = v[ax] * h; c[o[0]] = i - h; c[o[1]] = j - h; S.push({ c, n: v.slice(), f }); } } return S; };
  const rnd = (v) => v.map(x => Math.round(x * 2) / 2 + 0);
  const apply = (S, mv, n) => S.map(s => inMove(mv, s.c, n) ? { ...s, c: rnd(rot(s.c, mv.ax, mv.ang)), n: rnd(rot(s.n, mv.ax, mv.ang)).map(Math.round) } : s);
  /* 一張貼紙在畫面上的形狀：底（黑色小方塊面）＋內縮圓角貼紙 */
  const stickerPts = (s, ax, th, inset) => { const P = s.c, N = s.n, t1 = N[0] ? [0, 1, 0] : [1, 0, 0], t2 = cross(N, t1), cen = add(P, mul(N, .5)), e = .5 - inset, q = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.push(add(cen, add(mul(t1, a * e), mul(t2, b * e)))); return th ? q.map(v => rot(v, ax, th)) : q; };
  const ROUND = (pts, k) => { /* 四角圓角：每邊兩點＋二次曲線 */ let d = ''; for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4], c = pts[(i + 2) % 4];
      const p1 = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k], p2 = [b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k]; d += (i ? 'L' : 'M') + p1[0].toFixed(1) + ',' + p1[1].toFixed(1) + 'Q' + b[0].toFixed(1) + ',' + b[1].toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1); } return d + 'Z'; };
  const POLY = pts => 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + 'Z';

  window.__rubik = { parseMoves, solved, apply };   /* 給測試用：轉動是否正確 */
  R.rubik = async (p) => {
    p = p || {}; const dk = dkm(), IK = dk ? '#e6e6ea' : INK, SB2 = dk ? '#a0a0aa' : SUB; let n = Math.round(num(p.n != null ? p.n : p.size != null ? p.size : p.order != null ? p.order : 3)); if (!(n >= 2 && n <= 5)) n = 3;
    const sv = el('svg', {}); if (dk) sv.classList.add('realc');
    const cam = camera(((p.yaw != null ? num(p.yaw) : 36)) * Math.PI / 180, ((p.pitch != null ? num(p.pitch) : 28)) * Math.PI / 180);
    const S0 = Math.min(64, 190 / n) * (AW() < 700 ? .92 : 1), proj = v => [dot(v, cam.r) * S0, dot(v, cam.u) * S0];
    /* 起始狀態：scramble（公式或 true＝依標題產生固定的亂序）→ 再套 setup */
    let st = solved(n); let scr = p.scramble;
    if (scr === true || scr === 'random' || scr === '隨機') { const h0 = hsh(p.title || p.moves || 'cube'); const F = 'UDFBRL'; let s = '', last = -1; for (let i = 0, h = h0; i < 20; i++) { h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; let f = h % 6; if (f === last) f = (f + 1) % 6; last = f; s += F[f] + ["", "'", '2'][(h >>> 8) % 3] + ' '; } scr = s; }
    for (const mv of parseMoves(scr, n)) st = apply(st, mv, n);
    for (const mv of parseMoves(p.setup, n)) st = apply(st, mv, n);
    /* 自訂顏色（例：只看十字時其他貼紙變灰）：focus:"cross" / "U" / "top"，其他貼紙調淡 */
    const col = s => { let c = COL[s.f]; if (p.colors && p.colors[s.f]) c = COL[NAMEC[p.colors[s.f]]] || p.colors[s.f]; return c; };
    const foc = String(p.focus || p.highlight || '').trim();
    const isFoc = s => { if (!foc) return true; const v = FACE[foc[0] && foc[0].toUpperCase()] || (/top|頂|上/.test(foc) ? FACE.U : /bottom|底|下/.test(foc) ? FACE.D : /front|前/.test(foc) ? FACE.F : null); if (/cross|十字/.test(foc)) { const h = (n - 1) / 2, onU = s.n[1] === 1, onSideTop = s.n[1] === 0 && Math.abs(s.c[1] - h) < .01; const mids = s.c.filter((x, i) => i !== 1).map(Math.abs); return (onU && (Math.abs(s.c[0]) < .01 || Math.abs(s.c[2]) < .01)) || (onSideTop && mids.some(x => x < .01)); }
      if (!v) return true; const ax = AXI(v), h = (n - 1) / 2; return Math.abs(s.c[ax] - v[ax] * h) < .01 || (s.n[ax] === v[ax]); };
    const stCol = (s) => { const c = col(s); return isFoc(s) ? c : (dk ? '#55575c' : '#c9cbd0'); };
    const moves = parseMoves(p.moves || p.alg || p.algorithm || p.formula, n).slice(0, n <= 3 ? 16 : n === 4 ? 10 : 7);   /* 每一步一組 3D 畫面：太長會拖慢，公式本來也該分段講 */
    const BODY = '#17181b', TD = .62, PAUSE = .38, TM = TD + PAUSE, HOLD = 1.3, TOT = moves.length ? HOLD + moves.length * TM + HOLD : 0, K = 9;
    const kt = (t) => Math.max(0, Math.min(1, t / (TOT || 1)));
    /* 畫一個時間點（或一段轉動）：把方塊沿轉軸切成幾塊凸的厚片，先畫遠的厚片；厚片內只畫朝向鏡頭的面（凸的不會互相蓋到） */
    const drawState = (par, S, mv, t0) => {
      const ax = mv ? mv.ax : 1, h = (n - 1) / 2; const [l0, l1] = mv ? layersOf(mv, n) : [0, n - 1];
      const slabs = mv ? [[0, l0 - 1], [l0, l1], [l1 + 1, n - 1]].filter(([a, b]) => b >= a) : [[0, n - 1]];
      const fsg = cam.f[ax] >= 0 ? 1 : -1; if (fsg < 0) slabs.reverse();
      const ease = x => x < .5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x), ths = [...Array(K + 1)].map((_, i) => ease(i / K));
      for (const [a, b] of slabs) { const mov = mv && a === l0 && b === l1, g = el('g', {}, par);
        const keys = mov ? ths.map(e => e * mv.ang) : [0];
        const cutFaces = []; /* 切面（不是外表面的那一側）：整片黑色 */
        if (mv) for (const [side, lay] of [[-1, a], [1, b]]) { const outer = side < 0 ? lay === 0 : lay === n - 1; if (outer) continue; const N = [0, 0, 0]; N[ax] = side; const P = [0, 0, 0]; P[ax] = (lay - h) + side * .5; const o = [0, 1, 2].filter(q => q !== ax), q = [];
          for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = P.slice(); w[o[0]] = u * n / 2; w[o[1]] = v * n / 2; q.push(w); } cutFaces.push({ q, N }); }
        const items = S.filter(s => { const k = Math.round(s.c[ax] + h); return k >= a && k <= b; });
        const vis = (N, th) => dot(mov ? rot(N, ax, th) : N, cam.f) > 1e-3;
        const shape = (q3, th) => q3.map(v => proj(th ? rot(v, ax, th) : v));
        const addAnim = (node, attr, vals, discrete) => { if (!mov || !TOT) return; const a0 = kt(t0), a1 = kt(t0 + TD), kts = ['0'], vs = [vals[0]]; keys.forEach((_, i) => { kts.push((a0 + (a1 - a0) * i / K).toFixed(5)); vs.push(vals[i]); }); kts.push('1'); vs.push(vals[vals.length - 1]);
          /* keyTimes 必須遞增：開頭與第一格相同時去掉重複 */ const KT = [], VV = []; kts.forEach((k, i) => { if (KT.length && +k <= +KT[KT.length - 1]) { if (+k === +KT[KT.length - 1] && i === kts.length - 1) return; return; } KT.push(k); VV.push(vs[i]); }); if (+KT[KT.length - 1] < 1) { KT.push('1'); VV.push(vs[vs.length - 1]); }
          anim(node, { attributeName: attr, values: VV.join(';'), keyTimes: KT.join(';'), dur: TOT + 's', calcMode: discrete ? 'discrete' : 'linear' }); };
        cutFaces.forEach(cf => { const vv = keys.map(th => vis(cf.N, th)); if (!vv.some(Boolean)) return; const ds = keys.map(th => POLY(shape(cf.q, th)));
          const pth = el('path', { d: ds[0], fill: BODY, stroke: BODY, 'stroke-width': 1.2, 'stroke-linejoin': 'round', opacity: vv[0] ? 1 : 0 }, g); addAnim(pth, 'd', ds); addAnim(pth, 'opacity', vv.map(v => v ? 1 : 0), 1); });
        items.forEach(s => { const vv = keys.map(th => vis(s.n, th)); if (!vv.some(Boolean)) return;
          const bq = stickerPts(s, 0, 0, 0), sq = stickerPts(s, 0, 0, .07), c = stCol(s);
          const db = keys.map(th => POLY(shape(bq, th))), dsx = keys.map(th => ROUND(shape(sq, th), .2)), fills = keys.map(th => lit(c, mov ? rot(s.n, ax, th) : s.n));
          const bg = el('path', { d: db[0], fill: BODY, stroke: BODY, 'stroke-width': 1.4, 'stroke-linejoin': 'round', opacity: vv[0] ? 1 : 0 }, g); addAnim(bg, 'd', db); addAnim(bg, 'opacity', vv.map(v => v ? 1 : 0), 1);
          const fr = el('path', { d: dsx[0], fill: fills[0], opacity: vv[0] ? 1 : 0 }, g); addAnim(fr, 'd', dsx); addAnim(fr, 'fill', fills); addAnim(fr, 'opacity', vv.map(v => v ? 1 : 0), 1); }); } };
    /* 靜態層（給版面與重疊檢查看）：起始狀態 */
    const base = el('g', { 'data-k': 'rb:cube' }, sv);
    const shadowY = (() => { let m = -1e9; for (const s of st) for (const v of stickerPts(s, 0, 0, 0)) m = Math.max(m, proj(v)[1]); return m; })();
    el('ellipse', { cx: 0, cy: shadowY + 14, rx: n * S0 * .78, ry: n * S0 * .1, fill: '#000', 'fill-opacity': dk ? .35 : .13 }, base);
    const still = el('g', {}, base); drawState(still, st, null, 0);
    /* 動畫層：每一步一組（只在自己那段時間顯示），整段循環播放 */
    const states = [st]; moves.forEach(mv => states.push(apply(states[states.length - 1], mv, n)));
    if (moves.length) { const lv = live(sv, 'rb'), win = (t0, t1, node) => { const a = kt(t0), b = kt(t1); const KT = ['0'], VV = ['hidden']; if (a > 0) { KT.push(a.toFixed(5)); VV.push('visible'); } else VV[0] = 'visible'; if (b < 1) { KT.push(b.toFixed(5)); VV.push('hidden'); }
        el('animate', { attributeName: 'visibility', values: VV.join(';'), keyTimes: KT.join(';'), dur: TOT + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, node); };
      /* 靜態層只在開頭停住時顯示，之後交給動畫層 */ win(0, HOLD, still);
      moves.forEach((mv, i) => { const t0 = HOLD + i * TM, g = el('g', { visibility: 'hidden' }, lv); drawState(g, states[i], mv, t0); win(t0, t0 + TM, g); });
      const gEnd = el('g', { visibility: 'hidden' }, lv); drawState(gEnd, states[moves.length], null, 0); win(HOLD + moves.length * TM, TOT, gEnd); }
    /* 公式列：一個字一個方塊，轉到哪一步就亮哪一個 */
    let bot = shadowY + 40;
    if (moves.length) { const toks = moves.map(m => m.tok.replace(/[’i]/, "'")), cw = toks.map(t => Math.max(40, t.length * 15 + 18)), gap = 8; let rowsT = [[]], wsum = 0; const lim = Math.min(AW() * .9, 620);
      toks.forEach((t, i) => { if (wsum + cw[i] > lim && rowsT[rowsT.length - 1].length) { rowsT.push([]); wsum = 0; } rowsT[rowsT.length - 1].push(i); wsum += cw[i] + gap; });
      const hls = []; rowsT.forEach((r, ri) => { const W0 = r.reduce((q, i) => q + cw[i] + gap, -gap); let x = -W0 / 2; const y = bot + ri * 50;
        r.forEach(i => { const bx = el('rect', { x, y, width: cw[i], height: 38, rx: 9, fill: dk ? '#2a2b30' : '#f1f2f5', stroke: dk ? '#44464d' : '#dcdfe5', 'stroke-width': 1.2, 'data-k': 'rb:tk' + i }, sv);
          txt(sv, toks[i], x + cw[i] / 2, y + 26, { size: 20, weight: 700, fill: IK, k: 'rb:tt' + i });
          hls.push([x, y, cw[i], i]); x += cw[i] + gap; }); });
      const lt = live(sv, 'rbt'); hls.forEach(([x, y, w, i]) => { const hl = el('rect', { x, y, width: w, height: 38, rx: 9, fill: ACC, 'fill-opacity': .22, stroke: ACC, 'stroke-width': 2.4, opacity: 0 }, lt); const a = kt(HOLD + i * TM), b = kt(HOLD + (i + 1) * TM);
        el('animate', { attributeName: 'opacity', values: '0;1;0', keyTimes: `0;${a.toFixed(5)};${b.toFixed(5)}`, dur: TOT + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, hl); });
      bot += rowsT.length * 50; }
    /* 展開圖：六面攤開（十字形），跟著每一步變 */
    if (p.net) { const narrow = AW() < 700, cs = Math.min(narrow ? 16 : 18, 54 / n), FS = cs * n + 4, ox = narrow ? -FS * 2 : n * S0 * 1.05 + 30, oy = narrow ? bot + 34 : -FS * 1.5, POS = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
      /* 每一面的格子（從外面看）：row 往下、col 往右 */
      const cell = (s) => { const h = (n - 1) / 2, [x, y, z] = s.c; const f = Object.keys(FACE).find(k => FACE[k].every((v, i) => v === s.n[i]));
        const M = { U: [x, z], D: [x, -z], F: [x, -y], B: [-x, -y], R: [-z, -y], L: [z, -y] }[f]; return { f, col: Math.round(M[0] + h), row: Math.round(M[1] + h) }; };
      const netG = (S, par) => { for (const s of S) { const { f, col: cc, row: rr } = cell(s); const [fx, fy] = POS[f]; el('rect', { x: ox + fx * FS + cc * cs, y: oy + fy * FS + rr * cs, width: cs - 1.6, height: cs - 1.6, rx: 2.4, fill: stCol(s), stroke: BODY, 'stroke-width': .8 }, par); } };
      if (narrow) bot = oy + FS * 3 + 16;
      const ng = el('g', { 'data-k': 'rb:net' }, sv); netG(st, ng); txt(sv, p.netLabel || '展開圖', ox + FS * 2, oy - 12, { size: 17, weight: 700, fill: SB2, k: 'rb:nl' });
      if (moves.length) { const lv2 = live(sv, 'rbn'); el('animate', { attributeName: 'visibility', values: `visible;hidden`, keyTimes: `0;${kt(HOLD + TD).toFixed(5)}`, dur: TOT + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, ng);
        states.slice(1).forEach((S, i) => { const g = el('g', { visibility: 'hidden' }, lv2); netG(S, g); const a = kt(HOLD + i * TM + TD), b = i + 1 < moves.length ? kt(HOLD + (i + 1) * TM + TD) : 1;
          const KT = ['0', a.toFixed(5)], VV = ['hidden', 'visible']; if (b < 1) { KT.push(b.toFixed(5)); VV.push('hidden'); } el('animate', { attributeName: 'visibility', values: VV.join(';'), keyTimes: KT.join(';'), dur: TOT + 's', calcMode: 'discrete', repeatCount: 'indefinite' }, g); }); } }
    const topY = (() => { let m = 1e9; for (const s of st) for (const v of stickerPts(s, 0, 0, 0)) m = Math.min(m, proj(v)[1]); return m; })();
    if (p.title) txt(sv, String(p.title), 0, topY - 30, { size: 21, weight: 700, fill: SB2, k: 'rb:ti' });
    if (p.note || p.caption) txt(sv, String(p.note || p.caption), 0, bot + 24, { size: 18, fill: SB2, k: 'rb:no' });
    return sv; };
  ['rubik', 'rubiks', 'rubikscube', 'rubiks_cube', 'rubik_cube', 'magic_cube', 'magiccube', 'twisty', 'speedcube', '魔術方塊', '魔方'].forEach(k => { if (!R[k]) R[k] = q => R.rubik({ ...q, kind: 'rubik', as: k }); });

  /* ================= 小方塊堆疊模型 ================= */
  const PALB = ['#5b8def', '#f0a33a', '#3fb07a', '#e2665a', '#9a72d8', '#2fb2c4'];
  R.blocks = async (p) => {
    p = p || {}; const dk = dkm(), IK = dk ? '#e6e6ea' : INK, SB2 = dk ? '#a0a0aa' : SUB, sv = el('svg', {}); if (dk) sv.classList.add('realc');
    /* 輸入：heights（每格疊幾層，第一列在最後面）、cubes（[x,y,z] 清單）、size（長寬高） */
    const cubes = new Map(), key = (x, y, z) => x + ',' + y + ',' + z, hl = new Set();
    let H = p.heights || p.grid || p.map; if (typeof H === 'string') H = H.split(/[\/;\n]/).map(r => r.trim().split(/[\s,]+/).map(Number));
    if (Array.isArray(H) && H.length && !Array.isArray(H[0])) H = [H];
    if (Array.isArray(H)) H.slice(0, 10).forEach((row, z) => (Array.isArray(row) ? row : []).slice(0, 10).forEach((v, x) => { const k = Math.max(0, Math.min(10, Math.round(num(v)) || 0)); for (let y = 0; y < k; y++) cubes.set(key(x, y, z), {}); }));
    if (Array.isArray(p.cubes)) p.cubes.slice(0, 400).forEach(c => { const a = Array.isArray(c) ? c : c && [c.x, c.y, c.z]; if (!a) return; const [x, y, z] = a.map(v => Math.round(num(v)) || 0); if ([x, y, z].every(v => v >= 0 && v < 12)) cubes.set(key(x, y, z), { c: c && c.color }); });
    if (!cubes.size) { let sz = p.size || p.dims || [p.l || p.length || 3, p.h || p.height || 2, p.w || p.width || 2]; if (typeof sz === 'string') sz = sz.split(/[x×*,\s]+/); const [a, b, c] = (Array.isArray(sz) ? sz : [3, 2, 2]).map(v => Math.max(1, Math.min(8, Math.round(num(v)) || 1)));
      for (let x = 0; x < a; x++) for (let y = 0; y < b; y++) for (let z = 0; z < c; z++) cubes.set(key(x, y, z), {}); p = { ...p, _box: [a, b, c] }; }
    if (Array.isArray(p.highlight)) p.highlight.forEach(c => { const a = Array.isArray(c) ? c : [c.x, c.y, c.z]; hl.add(key(...a.map(v => Math.round(num(v)) || 0))); });
    if (!cubes.size) throw new Error('blocks 沒有方塊');
    const all = [...cubes.keys()].map(k => k.split(',').map(Number)); const mx = [0, 1, 2].map(i => Math.max(...all.map(c => c[i]))) ;
    const big = Math.max(mx[0] + 1, mx[2] + 1, mx[1] + 1), U0 = Math.max(18, Math.min(46, 260 / (big + 1))) * (AW() < 700 ? .9 : 1);
    const cam = camera(38 * Math.PI / 180, 30 * Math.PI / 180), proj = v => [dot(v, cam.r) * U0, dot(v, cam.u) * U0];
    const base = String(p.color || ''), bc = /^#/.test(base) ? base : PALB[hsh(p.title || 'b') % PALB.length];
    const sorted = all.slice().sort((A, B) => dot(A, cam.f) - dot(B, cam.f));
    const g = el('g', { 'data-k': 'bk:m' }, sv);
    /* 地面陰影 */ { const pts = [[0, 0, 0], [mx[0] + 1, 0, 0], [mx[0] + 1, 0, mx[2] + 1], [0, 0, mx[2] + 1]].map(v => proj([v[0] + .18, 0, v[2] + .18])); el('path', { d: POLY(pts), fill: '#000', 'fill-opacity': dk ? .32 : .1 }, g); }
    const FACES = [[[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]], [[0, 1, 0], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]]];
    sorted.forEach(c => { const info = cubes.get(key(...c)) || {}, isH = hl.has(key(...c)), cc = isH ? '#f2b233' : info.c && /^#/.test(info.c) ? info.c : bc; const cg = el('g', {}, g);
      for (const [N, q] of FACES) { if (dot(N, cam.f) <= 0) continue; if (cubes.has(key(c[0] + N[0], c[1] + N[1], c[2] + N[2]))) continue;
        const pts = q.map(v => proj([c[0] + v[0], c[1] + v[1], c[2] + v[2]])); el('path', { d: POLY(pts), fill: lit(cc, N), stroke: shade(cc, -.45), 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, cg);
        if (N[1] === 1) { const a = pts[0], b = pts[2]; el('path', { d: `M${((a[0] * 3 + b[0]) / 4).toFixed(1)},${((a[1] * 3 + b[1]) / 4).toFixed(1)} L${((a[0] + b[0] * 3) / 4).toFixed(1)},${((a[1] + b[1] * 3) / 4).toFixed(1)}`, stroke: '#fff', 'stroke-opacity': .16, 'stroke-width': 1.2 }, cg); } } });
    const ys = all.flatMap(c => FACES.flatMap(([, q]) => q.map(v => proj([c[0] + v[0], c[1] + v[1], c[2] + v[2]])[1]))), xs = all.flatMap(c => FACES.flatMap(([, q]) => q.map(v => proj([c[0] + v[0], c[1] + v[1], c[2] + v[2]])[0])));
    let minY = Math.min(...ys), maxY = Math.max(...ys), minX = Math.min(...xs), maxX = Math.max(...xs);
    /* 長寬高標示（size 寫法）：沿三個邊 */
    if (p._box && p.dims !== false) { const [a, b, c] = p._box, lab = (v0, v1, t, off) => { const A = proj(v0), B = proj(v1), mxp = (A[0] + B[0]) / 2 + off[0], myp = (A[1] + B[1]) / 2 + off[1]; el('path', { d: `M${A[0].toFixed(1)},${(A[1]).toFixed(1)} L${B[0].toFixed(1)},${B[1].toFixed(1)}`, stroke: ACC, 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .9 }, sv); txt(sv, t, mxp, myp, { size: 18, weight: 700, fill: ACC, k: 'bk:d' + t }); };
      const u = p.unit ? String(p.unit) : '';
      lab([0, 0, c], [a, 0, c], a + u, [0, 30]); lab([a, 0, c], [a, 0, 0], c + u, [30, 18]); lab([0, 0, c], [0, b, c], b + u, [-30, 0]); }
    /* 數量、體積 */
    let bot = maxY + 44; const N0 = cubes.size;
    if (p.count !== false) { const s = p.countLabel ? String(p.countLabel).replace(/\{n\}/g, N0) : (p._box ? `${p._box.join(' × ')} = ${N0} unit cubes` : `${N0} unit cubes`); txt(sv, s, (minX + maxX) / 2, bot, { size: 20, weight: 700, fill: IK, k: 'bk:n' }); bot += 30; }
    /* 三視圖：正（從前面看 x×y）、上（x×z）、側（從右邊看 z×y） */
    if (p.views) { const cs = Math.max(14, Math.min(26, 120 / (big + 1))), vx0 = maxX + 50, VS = [['正視圖', (x, y) => all.some(c => c[0] === x && c[1] === y), mx[0] + 1, mx[1] + 1, 1], ['上視圖', (x, z) => all.some(c => c[0] === x && c[2] === z), mx[0] + 1, mx[2] + 1, 0], ['側視圖', (z, y) => all.some(c => c[2] === z && c[1] === y), mx[2] + 1, mx[1] + 1, 1]];
      let vy = minY; const lv = live(sv, 'bkv'); VS.forEach(([nm, has, W, Hh, flip], vi) => { txt(sv, nm, vx0, vy + 4, { anchor: 'start', size: 17, weight: 700, fill: SB2, k: 'bk:vl' + vi }); const gy = vy + 14;
        for (let i = 0; i < W; i++) for (let j = 0; j < Hh; j++) { const jj = flip ? Hh - 1 - j : j, on = has(vi === 2 ? (mx[2] - i) : i, jj); el('rect', { x: vx0 + i * cs, y: gy + j * cs, width: cs, height: cs, fill: on ? lit(bc, [0, 0, 1]) : 'none', stroke: on ? shade(bc, -.45) : (dk ? '#4a4c52' : '#d6d9df'), 'stroke-width': 1.2 }, sv); }
        vy = gy + Hh * cs + 30; }); maxY = Math.max(maxY, vy - 30); bot = Math.max(bot, vy); void lv; }
    if (p.title) txt(sv, String(p.title), (minX + maxX) / 2, minY - 24, { size: 21, weight: 700, fill: SB2, k: 'bk:t' });
    if (p.note) txt(sv, String(p.note), (minX + maxX) / 2, bot, { size: 18, fill: SB2, k: 'bk:no' });
    return sv; };
  ['cubes', 'unit_cubes', 'unitcubes', 'cube_stack', 'voxel', 'voxels', 'block_model', '方塊', '積木', '小方塊', '堆疊'].forEach(k => { if (!R[k]) R[k] = q => R.blocks({ ...q, kind: 'blocks', as: k }); });
})();
