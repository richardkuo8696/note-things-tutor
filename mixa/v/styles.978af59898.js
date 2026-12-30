/* MIX A 常用元件的多種款式（Richard 12/21：「一直用某幾個、樣子都一樣；常用的要有各種款式、不同排列、更多組合，選得更合適」）
   根因：steps／card／compare／bars／text 這五種是模型最常用的圖，但每種只有一個樣子，一堂課看下來每張都長一樣。
   做法：同一個種類多幾種排法，模型可以用 "style" 指定；沒指定時引擎看內容挑最合適的那一種
   （有年份→時間軸、會回到起點→循環、有層級→階梯、優點／缺點→正反對照、小整數→圖示格…），
   內容沒有特別特徵時，用第一個標籤算出固定的款式，讓不同的圖長得不一樣、同一張圖下一格不會變樣（轉場才接得起來）。
   所有款式都照原本的 data-k 規則（同一個東西同一個 key），下一格改 hl、加項目時會平滑變過去。 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return;
  const R = SB.R, { el, txt, INK, SUB, ACC, col, soft, W, wrap, AW, num, fmt, arr, items, marker, live, pulse } = G;
  const DONE = '#e9e9ee', DONE_T = '#8a8a93';
  /* 文字固定雜湊：同一張圖（第一個標籤相同）永遠挑到同一款 */
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const pickBy = (key, list) => list[hash(key) % list.length];
  const STY = p => String(p.style || p.variant || p.layout || '').toLowerCase().trim();
  window.__mixStyle = window.__mixStyle !== false;   /* 主控台 window.__mixStyle=false：全部回到原本單一款式（比對用） */
  const auto = () => window.__mixStyle !== false && !/[?&]sty=0/.test(location.search);
  /* 同一塊面板（同 id、同第一個標籤）一旦選了款式就記住：下一格多加一步、改 hl 時不會突然換樣子，轉場才接得起來 */
  const MEMO = new Map(); const keep = (kind, p, key, fn) => { if (STY(p)) return fn(); const k = kind + '|' + (p.id || '') + '|' + key; if (MEMO.has(k)) return MEMO.get(k); const v = fn(); MEMO.set(k, v); if (MEMO.size > 800) MEMO.clear(); return v; };

  /* ================= steps：流程步驟 ================= */
  /* 年份：有「年／世紀／BC」才算短數字，否則要三四位數而且後面不是單位（1τ、50%、100 V 不是年份；12/22 抓 bug B36） */
  const YEAR_RE = /^\s*((?:西元前|公元前|前)?\s*\d{1,4}\s*(?:年代|年|世紀)|(?:西元前|公元前|前)\s*\d{1,4}|\d{1,4}\s*(?:BCE|BC|AD|CE)(?![a-z])|\d{3,4}(?=\s*(?:$|[：:、,，\-–—~～()（）]|[\u4e00-\u9fff](?<![元人倍次個公克度分秒歐伏安瓦牛焦帕米])))|[一二三四五六七八九十百千]+\s*世紀)/i;
  const stState = (i, cur, p) => i < cur ? (p && p.done === false ? 'todo' : 'done') : i === cur ? 'now' : 'todo';
  const pickSteps = (p, L) => {
    const s = STY(p); if (/chev|arrow|箭/.test(s)) return 'chevron'; if (/card|tile|grid|卡/.test(s)) return 'cards'; if (/stair|level|階/.test(s)) return 'stair'; if (/cycle|loop|ring|循環/.test(s)) return 'cycle'; if (/time|年/.test(s)) return 'timeline'; if (/snake|zig|蛇|跑道/.test(s)) return 'snake'; if (/row|line/.test(s)) return 'line'; if (/col/.test(s) || String(p.dir || '') === 'col') return 'col';
    if (String(p.dir || '') === 'row' && auto()) { const nt = L.some(it => it.note), w = Math.max(...L.map(it => W(it.label, 24))); return L.length * Math.max(170, Math.min(250, w + 34)) <= AW() + 10 && L.length <= 5 ? null : L.length > 3 && nt ? 'cards' : L.length > 3 && w <= 420 ? 'snake' : null; }   /* 寫了橫排但一排放不下：排成兩排，以前默默變成直的一長串 */
    if (!auto() || String(p.dir || '') === 'row') return null;
    const n = L.length, labs = L.map(it => String(it.label || '')), all = labs.join(' ') + ' ' + (p.title || '') + ' ' + L.map(it => it.note || '').join(' ');
    if (n >= 3 && n <= 8 && (p.cycle || p.loop || (/循環|週期|周期|cycle|回到(第一|起點|開頭|步驟 ?1)|重複/.test(all) || /回到|再回|又變回|重新開始/.test(labs[n - 1])))) return 'cycle';
    if (n >= 3 && (L.filter(it => it.year != null || it.date != null || it.when != null || it.time != null).length >= n / 2 || labs.filter(l => YEAR_RE.test(l)).length >= Math.max(2, n * .6))) return 'timeline';
    if (n >= 3 && n <= 6 && (all.match(/第.層|層次|層級|等級|年級|階段|進階|入門|初級|中級|高級|初階|高階|level|金字塔/gi) || []).length >= 2) return 'stair';
    const maxW = Math.max(...labs.map(l => W(l, 22)));
    const opts = ['line'];
    if (n >= 2 && n <= 5 && maxW <= 190 && !L.some(it => it.note) && n * Math.max(150, maxW + 64) <= AW()) opts.push('chevron');
    if (n >= 3 && n <= 6 && L.some(it => it.note)) opts.push('cards');
    if (n >= 6 && n <= 12 && maxW <= 200 && !L.some(it => it.note)) { opts.length = 0; opts.push('snake', 'line', 'snake'); }   /* 六步以上、字短：直的一長串要捲，改蛇形兩三排 */
    return pickBy(labs[0], opts);
  };
  /* ---- 12/22 整夜打磨：常用元件的共同外觀 ----
     以前每張都是「框裡再包一個有邊線的框、旁邊再一條色條」，像舊式簡報；箭頭是大三角形、表頭是整塊重色。
     現在：外框只留面板那一層、色塊不加邊線、箭頭改細線開口、只有「現在講到的」用橘色，其他都安靜 */
  const BLUE = '#2f6fd6', LINE = '#b9bbc6', DONEF = '#f7f7f9', HAIR = '#dddfe6';
  /* 12/26：去掉玩具感 → 不用實心色塊和粗邊：卡片是一條細邊（1.3）、數字是墨色、連接線 1.6；只有「現在講到的」帶主色 */
  const plate = (g, x, y, w, h, r, st, c, k) => el('rect', { x, y, width: w, height: h, rx: r, fill: st === 'now' ? soft(ACC, .08) : st === 'done' || !c ? '#fcfcfd' : soft(c, .045), stroke: st === 'now' ? ACC : st === 'done' || !c ? HAIR : soft(c, .42), 'stroke-width': st === 'now' ? 1.8 : 1.3, 'data-k': k || null }, g);
  /* 細線＋開口箭頭，畫成同一筆（描線動畫會一路畫到箭頭） */
  const arr2 = (par, x1, y1, x2, y2, c, k, w) => { const a = Math.atan2(y2 - y1, x2 - x1), h = 7.5, p = t => `${(x2 - h * Math.cos(a + t)).toFixed(1)},${(y2 - h * Math.sin(a + t)).toFixed(1)}`;
    return el('path', { d: `M${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} M${p(.62)} L${x2.toFixed(1)},${y2.toFixed(1)} L${p(-.62)}`, fill: 'none', stroke: c || LINE, 'stroke-width': w || 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': k || null }, par); };
  const markO = (sv, c) => { const id = 'mo' + Math.random().toString(36).slice(2, 8), d = sv.querySelector('defs') || el('defs', {}, sv), m = el('marker', { id, viewBox: '0 0 12 12', refX: 10, refY: 6, markerWidth: 5.4, markerHeight: 5.4, orient: 'auto-start-reverse', markerUnits: 'strokeWidth' }, d); el('path', { d: 'M3,1.6 L10,6 L3,10.4', fill: 'none', stroke: c, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, m); return `url(#${id})`; };
  /* 編號圓：做過＝淡橘打勾、現在＝實心橘、還沒＝淡色 */
  const badge = (g, x, y, r, st, i, c) => { el('circle', { cx: x, cy: y, r: r - 1, fill: st === 'now' ? soft(ACC, .1) : '#ffffff', stroke: st === 'now' ? ACC : st === 'done' ? soft(ACC, .55) : LINE, 'stroke-width': st === 'now' ? 2.2 : 1.6 }, g);
    if (st === 'done') el('path', { d: `M${x - r * .32},${y + r * .02} L${x - r * .08},${y + r * .26} L${x + r * .35},${y - r * .24}`, fill: 'none', stroke: ACC, 'stroke-width': Math.max(2, r * .075), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    else if (i == null) el('circle', { cx: x, cy: y, r: r * .2, fill: st === 'now' ? ACC : c || BLUE }, g);   /* 內容自己就是「1τ、2τ」這種數字：圓圈裡不再放序號，免得兩組數字混在一起 */
    else txt(g, i + 1, x, y + 1, { size: r * .78, weight: 600, base: 'central', fill: st === 'now' ? ACC : INK }); };
  const stepsLine = (p, L, cur, colDir) => {
    const sv = el('svg', {}), n = L.length, some = cur >= 0, R0 = 34, C0 = it => col(it.color, 0), NN = L.length > 1 && L.every(it => /^\s*[-+−]?\d+(\.\d+)?\s*[A-Za-zτμΩωπ%°℃倍]/.test(it.label || '')) ? () => null : i => i;
    if (!colDir) { const cw = Math.max(170, Math.min(250, Math.max(...L.map(it => Math.max(Math.min(W(it.label, 24), 220), it.note ? Math.min(W(it.note, 18), 200) : 0))) + 34));
      if (cw * n > AW() + 10) return stepsLine(p, L, cur, true);
      const ll = L.map(it => wrap(it.label, 24, cw - 22)), mh = Math.max(...ll.map(l => l.length));
      L.forEach((it, i) => { const cx = i * cw + cw / 2, st = stState(i, cur, p), id = it.id || i, g = el('g', { 'data-k': 'st:' + id }, sv); badge(g, cx, R0, R0, st, NN(i), C0(it));
        ll[i].forEach((s, j) => txt(g, s, cx, R0 * 2 + 38 + j * 30, { size: 24, weight: st === 'now' ? 750 : 600, fill: st === 'done' ? DONE_T : INK }));
        if (it.note) wrap(it.note, 18, cw - 24).forEach((s, j) => txt(g, s, cx, R0 * 2 + 38 + mh * 30 + j * 25, { size: 18, fill: SUB }));
        if (st === 'now') pulse(live(sv, 'st' + id), cx, R0, R0);
        if (i < n - 1) arr2(sv, cx + R0 + 14, R0, cx + cw - R0 - 14, R0, some && i < cur ? ACC : LINE, 'sa:' + i); }); }
    else { let y = 0; const mw = Math.max(260, Math.min(620, AW() - 110)); const ys = L.map(it => { const l = wrap(it.label, 25, mw), nt = it.note ? wrap(it.note, 19, mw) : [], h = Math.max(R0 * 2, l.length * 32 + nt.length * 26); const r = { y, l, nt, h }; y += h + 34; return r; });
      L.forEach((it, i) => { const o = ys[i], cy = o.y + R0, st = stState(i, cur, p), id = it.id || i, g = el('g', { 'data-k': 'st:' + id }, sv); badge(g, R0, cy, R0, st, NN(i), C0(it));
        const th = o.l.length * 32 + o.nt.length * 26; let ty = o.y + Math.max(0, (R0 * 2 - th) / 2) + 25;
        o.l.forEach(s => { txt(g, s, R0 * 2 + 24, ty, { anchor: 'start', size: 25, weight: st === 'now' ? 750 : 600, fill: st === 'done' ? DONE_T : INK }); ty += 32; });
        o.nt.forEach(s => { txt(g, s, R0 * 2 + 24, ty - 3, { anchor: 'start', size: 19, fill: SUB }); ty += 26; });
        if (st === 'now') pulse(live(sv, 'st' + id), R0, cy, R0);
        if (i < n - 1) { const y1 = cy + R0 + 7, y2 = ys[i + 1].y - 7; el('path', { d: `M${R0},${y1} L${R0},${Math.max(y1 + 4, y2)}`, stroke: some && i < cur ? ACC : LINE, 'stroke-width': 1.7, 'stroke-linecap': 'round', fill: 'none', 'data-k': 'sa:' + i }, sv); } }); }
    if (p.title) txt(sv, p.title, 0, -26, { anchor: 'start', size: 21, weight: 600, fill: SUB, k: 'stt' });
    return sv; };
  const stepsChevron = (p, L, cur) => {
    if (L.length * 140 > AW()) return null;   /* 舞台太窄（手機）排不下一排箭頭：改用直的 */
    const sv = el('svg', {}), H = 92, tip = 24, n = L.length, q = 5;   /* q：同色粗邊＋圓角接合＝把箭頭的尖角磨圓 */
    let cw = Math.max(140, Math.min(270, Math.max(...L.map(it => W(it.label, 24))) + 74)); if (cw * n > AW()) cw = Math.max(130, AW() / n);
    L.forEach((it, i) => { const st = stState(i, cur, p), id = it.id || i, x = i * (cw - 8), g = el('g', { 'data-k': 'st:' + id }, sv), first = i === 0, c = col(it.color, 0);
      const d = `M${x + q},${q} H${x + cw - tip - q} L${x + cw - q - 2},${H / 2} L${x + cw - tip - q},${H - q} H${x + q} ${first ? '' : `L${x + tip + q},${H / 2} `}Z`;
      el('path', { d, fill: st === 'now' ? soft(ACC, .1) : '#fafafc', stroke: st === 'now' ? ACC : st === 'done' ? soft(ACC, .5) : LINE, 'stroke-width': st === 'now' ? 1.9 : 1.4, 'stroke-linejoin': 'round' }, g);
      const tx = x + (first ? 0 : tip / 2) + (cw - tip) / 2 + 2, ls = wrap(it.label, 23, cw - tip * 2 - 6).slice(0, 2), tc = st === 'now' || st === 'done' ? ACC : SUB;
      txt(g, st === 'done' ? '✓' : i + 1, tx, ls.length > 1 ? 24 : 30, { size: 17, weight: 600, fill: tc });
      ls.forEach((s, j) => txt(g, s, tx, H / 2 + (ls.length > 1 ? 20 : 20) + (j - (ls.length - 1) / 2) * 26, { size: 23, weight: st === 'now' ? 750 : 600, fill: st === 'done' ? DONE_T : INK }));
      if (st === 'now') { const lv = live(sv, 'st' + id), r0 = el('path', { d, fill: 'none', stroke: ACC, 'stroke-width': 3, 'stroke-linejoin': 'round', opacity: 0 }, lv); el('animate', { attributeName: 'opacity', values: '.5;0', dur: '1.8s', repeatCount: 'indefinite' }, r0); el('animate', { attributeName: 'stroke-width', values: '3;12', dur: '1.8s', repeatCount: 'indefinite' }, r0); } });
    if (p.title) txt(sv, p.title, 0, -24, { anchor: 'start', size: 21, weight: 600, fill: SUB, k: 'stt' });
    return sv;
  };
  const stepsCards = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length, cols = n <= 3 ? n : n === 4 ? 2 : 3, gap = 16;
    const cw = Math.max(170, Math.min(cols === 2 ? 360 : 310, (AW() - gap * (cols - 1)) / cols, Math.max(...L.map(it => Math.max(W(it.label, 24), Math.min(W(it.note || '', 19), 230)))) + 56)), lw = cw - 48;   /* 寬度跟著字走：字短卡片就窄，整張放大後字才夠大 */
    const blocks = L.map(it => ({ l: wrap(it.label, 24, lw), nt: it.note ? wrap(it.note, 19, lw) : [] }));
    const rows = Math.ceil(n / cols), rh = [...Array(rows)].map((_, r) => Math.max(...blocks.slice(r * cols, r * cols + cols).map(b => 84 + b.l.length * 31 + (b.nt.length ? 6 + b.nt.length * 26 : 0) + 14)));
    let y = 0; const ys = rh.map(h => { const a = y; y += h + gap; return a; });
    L.forEach((it, i) => { const st = stState(i, cur, p), id = it.id || i, r = Math.floor(i / cols), x = (i % cols) * (cw + gap), y0 = ys[r], h = rh[r], c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
      plate(g, x, y0, cw, h, 14, st, null);
      badge(g, x + 46, y0 + 44, 20, st, i);
      blocks[i].l.forEach((s, j) => txt(g, s, x + 24, y0 + 102 + j * 31, { anchor: 'start', size: 24, weight: 700, fill: st === 'done' ? DONE_T : INK }));
      blocks[i].nt.forEach((s, j) => txt(g, s, x + 24, y0 + 102 + blocks[i].l.length * 31 + j * 26, { anchor: 'start', size: 19, fill: SUB }));
      if (st === 'now') pulse(live(sv, 'st' + id), x + 46, y0 + 44, 22); });
    if (p.title) txt(sv, p.title, 0, -22, { anchor: 'start', size: 21, weight: 600, fill: SUB, k: 'stt' });
    return sv;
  };
  const stepsStair = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length, cw = Math.max(120, Math.min(220, (AW() - 20) / n, Math.max(...L.map(it => Math.max(W(it.label, 23), it.note ? 150 : 0))) + 40)), stepH = 50, h0 = 74, base = h0 + n * stepH;
    L.forEach((it, i) => { const st = stState(i, cur, p), id = it.id || i, x = i * cw, h = h0 + i * stepH, y = base - h, c = col(it.color, 0), g = el('g', { 'data-k': 'st:' + id }, sv);
      el('rect', { x, y, width: cw - 10, height: h, rx: 8, fill: st === 'now' ? soft(ACC, .12) : st === 'done' || cur >= 0 ? '#f7f7f9' : soft(c, .05 + .09 * i / n), stroke: st === 'now' ? ACC : cur >= 0 ? HAIR : soft(c, .45), 'stroke-width': st === 'now' ? 1.8 : 1.3, 'data-grow': 'y' }, g);
      txt(g, st === 'done' ? '✓' : i + 1, x + (cw - 10) / 2, y + 42, { size: 26, weight: 600, fill: st === 'now' || st === 'done' ? ACC : cur >= 0 ? DONE_T : INK });
      const ls = wrap(it.label, 23, cw - 12); ls.forEach((s, j) => txt(g, s, x + (cw - 10) / 2, y - 16 - (ls.length - 1 - j) * 29, { size: 23, weight: st === 'now' ? 750 : 600, fill: st === 'done' ? DONE_T : INK }));
      if (it.note) wrap(it.note, 17, cw - 26).slice(0, 3).forEach((s, j) => txt(g, s, x + (cw - 10) / 2, y + 70 + j * 23, { size: 17, fill: SUB })); });
    if (p.title) txt(sv, p.title, 0, base - h0 - (n - 1) * stepH - 78, { anchor: 'start', size: 21, weight: 600, fill: SUB, k: 'stt' });
    return sv;
  };
  const stepsCycle = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length, FS = 23, maxW = Math.max(110, ...L.map(it => Math.min(W(it.label, FS), 190) + 74));
    const Rr = Math.max(150, Math.min(250, (maxW + 30) * n / (2 * Math.PI) + 40)), rx = Math.max(100, Math.min(Rr * 1.3, (AW() - maxW) / 2 - 50)), ry = AW() < 700 ? Math.max(Rr, 170) : Math.max(Rr * .8, rx * .66);   /* 手機窄：橢圓不比舞台寬 */
    const pos = L.map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [rx * Math.cos(a), ry * Math.sin(a), a]; }), bw = maxW, bh = 64;
    const arc = i => { const [x0, y0] = pos[i], [x1, y1] = pos[(i + 1) % n];   /* 一站、一段箭頭依序出現 */
      const am2 = (pos[i][2] + (i === n - 1 ? pos[0][2] + 2 * Math.PI : pos[i + 1][2])) / 2, mx = rx * 1.12 * Math.cos(am2), my = ry * 1.12 * Math.sin(am2);
      const sh = (x, y, tx, ty) => { const dx = tx - x, dy = ty - y, L0 = Math.hypot(dx, dy) || 1, t = Math.min(bw / 2 / Math.abs(dx / L0 || 1e-9), bh / 2 / Math.abs(dy / L0 || 1e-9)) + 12; return [x + dx / L0 * t, y + dy / L0 * t]; };
      const [ax, ay] = sh(x0, y0, mx, my), [bx, by] = sh(x1, y1, mx, my), c = cur >= 0 && i < cur ? ACC : LINE;
      el('path', { d: `M${ax},${ay} Q${2 * mx - (ax + bx) / 2},${2 * my - (ay + by) / 2} ${bx},${by}`, fill: 'none', stroke: c, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'marker-end': markO(sv, c), 'data-k': 'sa:' + i }, sv); };
    L.forEach((it, i) => { const st = stState(i, cur, p), id = it.id || i, [x, y] = pos[i], c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
      const ls = wrap(it.label, FS, bw - 70).slice(0, 2), h = bh + (ls.length - 1) * 27, x0 = x - bw / 2;
      plate(g, x0, y - h / 2, bw, h, 32, st, cur >= 0 ? null : c);
      txt(g, st === 'done' ? '✓' : i + 1, x0 + 33, y + 1, { size: 21, weight: 600, base: 'central', fill: st === 'now' || st === 'done' ? ACC : cur >= 0 ? DONE_T : c });
      ls.forEach((s, j) => txt(g, s, x0 + 54 + (bw - 74) / 2, y + 8 + (j - (ls.length - 1) / 2) * 27, { size: FS, weight: st === 'now' ? 750 : 600, fill: st === 'done' ? DONE_T : INK }));
      if (it.note) { const out = Math.sign(Math.round(Math.cos(pos[i][2]) * 1e6)) || 0, nx = out ? x + out * (bw / 2 + 14) : x, ny = out ? y : y + (Math.sin(pos[i][2]) > 0 ? h / 2 + 28 : -h / 2 - 16); wrap(it.note, 18, 170).slice(0, 2).forEach((s, j) => txt(g, s, nx, ny + j * 23, { size: 18, fill: SUB, anchor: out > 0 ? 'start' : out < 0 ? 'end' : 'middle' })); }
      if (st === 'now') { const r0 = el('rect', { x: x0, y: y - h / 2, width: bw, height: h, rx: 32, fill: 'none', stroke: ACC, 'stroke-width': 3, opacity: 0 }, live(sv, 'st' + id)); el('animate', { attributeName: 'opacity', values: '.5;0', dur: '1.8s', repeatCount: 'indefinite' }, r0); el('animate', { attributeName: 'stroke-width', values: '2;16', dur: '1.8s', repeatCount: 'indefinite' }, r0); } arc(i); });
    const ctr = p.center || p.title; if (ctr) wrap(ctr, 28, rx * 1.1).slice(0, 2).forEach((s, j, a) => txt(sv, s, 0, 10 + (j - (a.length - 1) / 2) * 35, { size: 28, weight: 700, fill: INK, k: 'stc' + j }));
    return sv;
  };
  const stepsTimeline = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length, some = cur >= 0, yc = (st, c) => some ? (st === 'now' ? ACC : st === 'done' ? '#b98a72' : DONE_T) : c;
    const yr = L.map(it => { if (it.year != null || it.date != null || it.when != null || it.time != null) return { y: String(it.year ?? it.date ?? it.when ?? it.time), l: it.label }; const m = String(it.label || '').match(YEAR_RE); return m ? { y: m[1].trim(), l: String(it.label).slice(m[0].length).replace(/^[\s，,：:、-]+/, '') || '' } : { y: '', l: it.label }; });
    let cw = Math.max(160, Math.min(270, Math.max(...yr.map(o => Math.min(W(o.l, 22), 230))) + 30)); const tooWide = cw * n > AW() + 40;
    if (tooWide) {   /* 太多項：直的時間軸（左邊年份、右邊事件） */
      const yw = Math.max(...yr.map(o => W(o.y, 26))) + 24, gy = 88;
      el('line', { x1: yw + 16, y1: -10, x2: yw + 16, y2: (n - 1) * gy + 10, stroke: LINE, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'data-k': 'tl:ax' }, sv);
      L.forEach((it, i) => { const st = stState(i, cur, p), id = it.id || i, y = i * gy, c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
        txt(g, yr[i].y, yw - 4, y + 9, { anchor: 'end', size: 25, weight: 700, fill: yc(st, c) });
        el('circle', { cx: yw + 16, cy: y, r: st === 'now' ? 9 : 6.5, fill: some && st === 'todo' ? '#ffffff' : some ? ACC : c, stroke: some && st === 'todo' ? LINE : '#ffffff', 'stroke-width': some && st === 'todo' ? 1.6 : 3 }, g);
        txt(g, yr[i].l, yw + 46, it.note ? y - 1 : y + 8, { anchor: 'start', size: 24, weight: st === 'now' ? 800 : 700, fill: st === 'done' ? DONE_T : INK });
        if (it.note) txt(g, it.note, yw + 46, y + 27, { anchor: 'start', size: 19, fill: SUB });
        if (st === 'now') pulse(live(sv, 'st' + id), yw + 16, y, 15); });
      return sv; }
    el('line', { x1: -10, y1: 0, x2: n * cw + 10, y2: 0, stroke: LINE, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'data-k': 'tl:ax' }, sv);
    if (some) el('line', { x1: -10, y1: 0, x2: (Math.min(cur, n - 1) + .5) * cw, y2: 0, stroke: ACC, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'data-k': 'tl:pg' }, sv);
    L.forEach((it, i) => { const st = stState(i, cur, p), id = it.id || i, x = i * cw + cw / 2, up = i % 2 === 0, c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
      el('circle', { cx: x, cy: 0, r: st === 'now' ? 9 : 6.5, fill: some && st === 'todo' ? '#ffffff' : some ? ACC : c, stroke: some && st === 'todo' ? LINE : '#ffffff', 'stroke-width': some && st === 'todo' ? 1.6 : 3 }, g);
      el('line', { x1: x, y1: up ? -20 : 20, x2: x, y2: up ? -38 : 38, stroke: LINE, 'stroke-width': 1.4, 'stroke-linecap': 'round' }, g);
      const ls = wrap(yr[i].l, 22, cw - 14).slice(0, 3), nt = it.note ? wrap(it.note, 18, cw - 14).slice(0, 2) : [];
      const yY = up ? -52 - ls.length * 28 - nt.length * 24 - 4 : 70;
      txt(g, yr[i].y, x, yY, { size: 27, weight: 700, fill: yc(st, c) });
      ls.forEach((s, j) => txt(g, s, x, yY + 31 + j * 28, { size: 22, weight: st === 'now' ? 800 : 600, fill: st === 'done' ? DONE_T : INK }));
      nt.forEach((s, j) => txt(g, s, x, yY + 29 + ls.length * 28 + j * 24, { size: 18, fill: SUB }));
      if (st === 'now') pulse(live(sv, 'st' + id), x, 0, 15); });
    return sv;
  };
  /* 蛇形：步驟多（6～12 步）時一排放不下、直的又太長 → 兩三排來回走，排尾用 U 形箭頭轉到下一排（像跑道），一眼看出先後 */
  const stepsSnake = (p, L, cur) => {
    const n = L.length; if (n < 3 || n > 12) return null;
    const gap = 46, cols = AW() >= 900 ? (n <= 6 ? 3 : 4) : 2, rows = Math.ceil(n / cols), cw = Math.max(130, Math.min(260, (AW() * .85 - gap * (cols - 1)) / cols, Math.max(...L.map(it => W(it.label, 23))) + 96));   /* 旁邊可能有縮到角落的圖（右側約佔兩成多）：只用約七成寬 */
    const ls = L.map(it => wrap(it.label, 23, cw - 80).slice(0, 2)), bh = Math.max(...ls.map(l => l.length)) > 1 ? 88 : 68, rg = 42;
    const sv = el('svg', {}), pos = L.map((_, i) => { const r = Math.floor(i / cols), k = i % cols, c = r % 2 ? cols - 1 - k : k; return [c * (cw + gap), r * (bh + rg), r]; });
    const arrow = i => { const [x0, y0, r0] = pos[i], [x1, y1, r1] = pos[i + 1], st = stState(i + 1, cur, p), c = st === 'todo' ? LINE : ACC; let d;
      if (r0 === r1) { const rt = x1 > x0; d = rt ? `M${x0 + cw + 6},${y0 + bh / 2} H${x1 - 8}` : `M${x0 - 6},${y0 + bh / 2} H${x1 + cw + 8}`; }
      else { const right = r0 % 2 === 0, ex = right ? x0 + cw : x0, bx = right ? ex + gap * .55 : ex - gap * .55; d = `M${ex + (right ? 6 : -6)},${y0 + bh / 2} C${bx},${y0 + bh / 2} ${bx},${y1 + bh / 2} ${right ? x1 + cw + 8 : x1 - 8},${y1 + bh / 2}`; }
      el('path', { d, fill: 'none', stroke: c, 'stroke-width': 1.7, 'stroke-linecap': 'round', 'marker-end': markO(sv, c), 'data-k': 'stA' + i }, sv); };   /* 箭頭跟在前一步後面才畫：一步、箭頭、下一步（以前箭頭全部先出來，空等方塊） */
    L.forEach((it, i) => { const st = stState(i, cur, p), id = it.id || i, [x, y] = pos[i], c = col(it.color, Math.floor(i / cols)), g = el('g', { 'data-k': 'st:' + id }, sv);
      plate(g, x, y, cw, bh, 14, st, null);
      txt(g, st === 'done' ? '✓' : i + 1, x + 34, y + bh / 2 + 1, { size: 21, weight: 600, base: 'central', fill: st === 'now' || st === 'done' ? ACC : SUB });
      ls[i].forEach((t, j) => txt(g, t, x + 63, y + bh / 2 + 8 + (j - (ls[i].length - 1) / 2) * 27, { anchor: 'start', size: 23, weight: st === 'now' ? 750 : 600, fill: st === 'done' ? DONE_T : INK }));
      if (st === 'now') { const lv = live(sv, 'st' + id), r0 = el('rect', { x, y, width: cw, height: bh, rx: 14, fill: 'none', stroke: ACC, 'stroke-width': 2, opacity: 0 }, lv); el('animate', { attributeName: 'opacity', values: '.6;0', dur: '1.8s', repeatCount: 'indefinite' }, r0); el('animate', { attributeName: 'stroke-width', values: '2;12', dur: '1.8s', repeatCount: 'indefinite' }, r0); } if (i + 1 < n) arrow(i); });
    if (p.title) txt(sv, p.title, 0, -22, { anchor: 'start', size: 20, fill: SUB, k: 'stt' });
    return sv;
  };
  { const f0 = R.steps; R.steps = async p => { p = G.normP('steps', p || {}) || {}; const L = items(p.items || p.steps); if (!L.length) return f0(p); { const c9 = p.hl ?? p.now ?? p.cur ?? p.current; if (c9 != null && p.hl == null && isFinite(num(c9))) p = { ...p, hl: num(c9) }; } const cur = p.hl == null ? -1 : num(p.hl), s = keep('steps', p, String(L[0].label), () => pickSteps(p, L));
      if (p._side && !/cycle|timeline|stair/.test(s)) return stepsLine(p, L, cur, true);   /* 旁邊有圖：直排（sb.js 載入時決定） */
      try { if (s === 'chevron') { const r = stepsChevron(p, L, cur); if (r) return r; return stepsLine(p, L, cur, true); } if (s === 'cards') return stepsCards(p, L, cur); if (s === 'stair') return stepsStair(p, L, cur); if (s === 'cycle') return stepsCycle(p, L, cur); if (s === 'timeline') return stepsTimeline(p, L, cur); if (s === 'snake') { const r = stepsSnake(p, L, cur); if (r) return r; } } catch (e) { console.warn('steps style', s, e); }
      return auto() ? stepsLine(p, L, cur, s === 'col' || String(p.dir || '') === 'col' || L.length > 5) : f0(s === 'col' ? { ...p, dir: 'col' } : p); }; }

  /* ================= card：名詞卡 ================= */
  const pickCard = p => { const s = STY(p); if (/hero|big|大/.test(s)) return 'hero'; if (/split|side|左右/.test(s)) return 'split'; if (/tile|grid|格/.test(s)) return 'tiles'; if (/quote|名句|引/.test(s)) return 'quote'; if (/classic|plain|list/.test(s)) return null;
    if (!auto()) return null; const pts = arr(p.points), term = String(p.term || p.title || '');
    if (isQuote(term)) return 'quote';
    if (pts.length >= 3 && pts.length <= 6 && pts.every(x => W(x, 20) <= 260)) return pickBy(term, ['tiles', 'split', null]);
    if (!pts.length && String(p.def || '').length <= 40 && !p.eg) return pickBy(term, ['hero', null]);
    if (pts.length >= 1) return pickBy(term, ['split', null]);
    return pickBy(term, ['hero', null, 'split']); };
  const cardHero = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1), FS = W(term, 64) > Math.min(AW(), 720) - 40 ? 46 : 64, Wd = Math.max(300, Math.min(700, AW() - 10, Math.max(W(term, FS) + 12, W(p.en, 24) + 12, Math.min(W(p.def, 28), 600) + 12, ...arr(p.points).map(x => W(x, 23) + 8), Math.min(W(p.eg || '', 21) + 44, 560))));
    const g = el('g', {}, sv), m = 0; let y = 0;
    el('rect', { x: 0, y: 0, width: Wd, height: 1, fill: 'none', 'data-k': 'cdw' }, g);   /* 只撐寬度，不畫框：面板本身就是卡片 */
    el('rect', { x: 2, y: 16, width: 44, height: 3, rx: 1.5, fill: c, 'data-k': 'cdbar' }, g);
    y = 34 + FS; txt(g, term, m, y, { anchor: 'start', size: FS, weight: 750, k: 'cdt', fill: INK });
    if (p.en) { y += 38; txt(g, p.en, 2, y, { anchor: 'start', size: 24, fill: c, weight: 600, k: 'cde' }); }
    y += 22; wrap(p.def || '', 28, Wd).forEach((s, j) => { y += 41; txt(g, s, 2, y, { anchor: 'start', size: 28, fill: '#3a3a42', k: 'cdd' + j }); });
    if (arr(p.points).length) y += 8; arr(p.points).forEach((s, j) => { y += 37; txt(g, s, 2, y, { anchor: 'start', size: 23, fill: SUB, k: 'cdp' + j }); });
    if (p.eg) { y += 26; const ls = wrap(p.eg, 21, Wd - 40); el('rect', { x: 0, y, width: Wd, height: ls.length * 31 + 26, rx: 10, fill: '#fafafc', stroke: HAIR, 'stroke-width': 1.3, 'data-k': 'cdeg' }, g); ls.forEach((s, j) => txt(g, s, 20, y + 35 + j * 31, { anchor: 'start', size: 21, fill: '#45454d', k: 'cdg' + j })); y += ls.length * 31 + 26; }
    el('rect', { x: 0, y: y + 14, width: Wd, height: 1, fill: 'none' }, g);
    return sv; };
  const cardSplit = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1);
    const tl = wrap(term, 40, 210), lw = Math.max(190, Math.min(270, Math.max(...tl.map(s => W(s, 40))) + 52));
    const rw = Math.max(300, Math.min(560, AW() - lw - 10, Math.max(Math.min(W(p.def, 26), 500), ...arr(p.points).map(x => Math.min(W(x, 23) + 32, 500))) + 56));
    const g = el('g', {}, sv); let y = 8; const rr = [];
    wrap(p.def || '', 26, rw - 48).forEach((s, j) => { y += 37; rr.push(['d', s, y, j]); });
    if (arr(p.points).length) y += 12;
    arr(p.points).forEach((s, j) => { const ls = wrap(s, 23, rw - 76); ls.forEach((q, k) => { y += 36; rr.push(['p', q, y, j, k]); }); });
    if (p.eg) { y += 22; const ls = wrap(p.eg, 21, rw - 72); rr.push(['eg', ls, y]); y += ls.length * 31 + 24; }
    const H = Math.max(y + 20, 90 + tl.length * 50 + (p.en ? 30 : 0)), dy = Math.max(0, (H - 20 - y) / 2);
    el('rect', { x: lw, y: 6, width: 2.4, height: H - 12, rx: 1.2, fill: c, 'data-k': 'cdbar' }, g);
    const ty0 = H / 2 - (tl.length - 1) * 25 - (p.en ? 14 : 0);
    tl.forEach((s, j) => txt(g, s, lw / 2, ty0 + j * 50 + 14, { size: 40, weight: 750, fill: INK, k: 'cdt' + (j || '') }));
    if (p.en) { const es = Math.min(20, 20 * (lw - 24) / Math.max(1, W(p.en, 20))); txt(g, p.en, lw / 2, ty0 + tl.length * 50 + 4, { size: es, fill: c, weight: 600, k: 'cde' }); }
    rr.forEach(r => { const x = lw + 32, yy = r[2] + dy;
      if (r[0] === 'd') txt(g, r[1], x, yy, { anchor: 'start', size: 26, weight: 600, k: 'cdd' + r[3] });
      else if (r[0] === 'p') { if (!r[4]) el('circle', { cx: x + 6, cy: yy - 8, r: 3.6, fill: c }, g); txt(g, r[1], x + 26, yy, { anchor: 'start', size: 23, fill: '#3a3a42', k: 'cdp' + r[3] + (r[4] ? '_' + r[4] : '') }); }
      else { el('rect', { x: x - 2, y: yy, width: rw - 36, height: r[1].length * 31 + 22, rx: 10, fill: '#fafafc', stroke: HAIR, 'stroke-width': 1.3, 'data-k': 'cdeg' }, g); r[1].forEach((s, j) => txt(g, s, x + 16, yy + 33 + j * 31, { anchor: 'start', size: 21, fill: '#45454d', k: 'cdg' + j })); } });
    return sv; };
  /* 名句卡：名詞是一整句話（詩句、名言、定理的一句話敘述）時，用大引號＋置中的句子，下面才是解釋與出處 */
  const QPUNCT = /[，。；！？、「」『』,;!?]/;
  const isQuote = term => { const n = [...term].length; return n >= 8 && n <= 48 && QPUNCT.test(term); };
  /* 依標點斷行：整個子句放得下就不拆（以前「奔流到海／不復回。」「憑空消／失。」只剩一兩個字掉到下一行） */
  const qwrap = (t, z, mw) => { const cl = String(t).match(/[^，。；！？,;!?]+[，。；！？,;!?]*/g) || [String(t)], out = []; let cur = '';
    cl.forEach(c => { if (!cur) cur = c; else if (W(cur + c, z) <= mw) cur += c; else { out.push(cur); cur = c; } if (W(cur, z) > mw && (cur.match(/[A-Za-z]+/g) || []).length > 2) { const L = wrap(cur.trim(), z, mw); cur = L.pop(); out.push(...L); }   /* 英文在空格斷行，不把一個字切成兩半 */ else if (W(cur, z) > mw) { const ch = [...cur], k = Math.ceil(W(cur, z) / mw), per = Math.ceil(ch.length / k); for (let a = 0; a < ch.length; a += per) { let b = Math.min(ch.length, a + per); while (b < ch.length && /[，。；！？、,;!?」』）)]/.test(ch[b])) b++; out.push(ch.slice(a, b).join('')); a = b - per; } cur = out.pop(); } });   /* 一個子句太長：平均切成幾段（不要最後剩一個字），標點不放行首 */
    if (cur) out.push(cur); return out; };
  const cardQuote = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || '').replace(/^[「『“"]|[」』”"]$/g, ''), c = col(p.color, 1), qc = soft(c, .42), src = p.from || p.source || p.author || p.en || '';
    const Wd = Math.max(420, Math.min(760, AW() - 20, Math.max(Math.min(W(term, 42), 680), Math.min(W(p.def, 25), 620)) + 120));
    const g = el('g', {}, sv), m = Wd / 2; let y = 0;
    el('rect', { x: 0, y: 0, width: Wd, height: 1, fill: 'none', 'data-k': 'cdw' }, g);
    /* 引號畫成圖形（不是字）：重疊檢查不會把它當成字去推開句子 */
    const qm = (x, y, f) => `M${x},${y + 30 * f} v${-14 * f} q0,${-22 * f} ${22 * f},${-26 * f} l${3 * f},${7 * f} q${-11 * f},${4 * f} ${-12 * f},${15 * f} h${12 * f} v${18 * f} z`;
    el('path', { d: qm(m - 30, 18, 1) + qm(m + 4, 18, 1), fill: qc, 'data-k': 'cdq0' }, g);
    const ls = qwrap(term, 42, Wd - 90); y = 62;
    ls.forEach((t, j) => { y += 58; txt(g, t, m, y, { size: 42, weight: 700, fill: INK, k: 'cdt' + (j || '') }); });
    if (src) { y += 46; txt(g, src, m, y, { size: 22, fill: c, weight: 700, k: 'cde' }); }
    const dl = wrap(p.def || '', 25, Wd - 80); if (dl.length) { y += 24; dl.forEach((t, j) => { y += 37; txt(g, t, m, y, { size: 25, fill: '#45454d', k: 'cdd' + j }); }); }
    arr(p.points).forEach((t, j) => { y += 35; txt(g, t, m, y, { size: 22, fill: SUB, k: 'cdp' + j }); });
    if (p.eg) { y += 24; const e2 = wrap(p.eg, 21, Wd - 110); el('rect', { x: 30, y, width: Wd - 60, height: e2.length * 31 + 24, rx: 10, fill: '#fafafc', stroke: HAIR, 'stroke-width': 1.3, 'data-k': 'cdeg' }, g); e2.forEach((t, j) => txt(g, t, m, y + 34 + j * 31, { size: 21, fill: '#45454d', k: 'cdg' + j })); y += e2.length * 31 + 24; }
    el('rect', { x: 0, y: y + 14, width: Wd, height: 1, fill: 'none' }, g);
    return sv; };
  const cardTiles = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1), P = arr(p.points), n = P.length, cols = n <= 3 ? n : n === 4 ? 2 : 3, gap = 16;
    const tw = Math.max(170, Math.min(290, (Math.min(AW(), 900) - gap * (cols - 1)) / cols)), Wd = cols * tw + gap * (cols - 1);
    let y = 46; txt(sv, term, 0, y, { anchor: 'start', size: 46, weight: 750, k: 'cdt' });
    if (p.en) txt(sv, p.en, W(term, 46) + 18, y, { anchor: 'start', size: 23, fill: c, weight: 600, k: 'cde' });
    y += 4; wrap(p.def || '', 25, Wd).forEach((s, j) => { y += 37; txt(sv, s, 0, y, { anchor: 'start', size: 25, fill: '#45454d', k: 'cdd' + j }); }); y += 24;
    const ls = P.map(s => wrap(s, 23, tw - 44)), rows = Math.ceil(n / cols);
    for (let r = 0; r < rows; r++) { const hh = Math.max(...ls.slice(r * cols, r * cols + cols).map(l => l.length)) * 31 + 74;
      for (let k = r * cols; k < Math.min(n, r * cols + cols); k++) { const x = (k % cols) * (tw + gap), cc = col(null, k), g = el('g', { 'data-k': 'cdp' + k }, sv);
        plate(g, x, y, tw, hh, 14, '', null);
        txt(g, k + 1, x + 22, y + 42, { anchor: 'start', size: 25, weight: 600, fill: cc });
        ls[k].forEach((s, j) => txt(g, s, x + 22, y + 80 + j * 31, { anchor: 'start', size: 23, weight: 600 })); }
      y += hh + gap; }
    if (p.eg) { const e2 = wrap(p.eg, 21, Wd - 36); el('rect', { x: 0, y, width: Wd, height: e2.length * 31 + 24, rx: 10, fill: '#fafafc', stroke: HAIR, 'stroke-width': 1.3, 'data-k': 'cdeg' }, sv); e2.forEach((s, j) => txt(sv, s, 18, y + 33 + j * 31, { anchor: 'start', size: 21, fill: '#45454d', k: 'cdg' + j })); }
    return sv; };
  /* 一般名詞卡：名詞、解釋、要點、例子由上到下，靠字級分層次，不靠框線 */
  const cardPlain = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1), wide = Math.min(660, AW() - 10), enIn = p.en && W(term, 48) + W(p.en, 23) + 20 <= wide;
    const Wd = Math.max(360, Math.min(wide, Math.max(W(term, 48) + (enIn ? W(p.en, 23) + 20 : 0), Math.min(W(p.def, 26), 600), ...arr(p.points).map(x => W(x, 23) + 30), Math.min(W(p.eg || '', 21) + 44, 560)) + 10)), g = el('g', {}, sv); let y = 46;
    txt(g, term, 0, y, { anchor: 'start', size: 48, weight: 750, k: 'cdt' });
    if (p.en) { if (enIn) txt(g, p.en, W(term, 48) + 18, y, { anchor: 'start', size: 23, weight: 600, fill: c, k: 'cde' }); else { y += 34; txt(g, p.en, 0, y, { anchor: 'start', size: 23, weight: 600, fill: c, k: 'cde' }); } }
    y += 14; wrap(p.def || '', 26, Wd).forEach((s, j) => { y += 38; txt(g, s, 0, y, { anchor: 'start', size: 26, fill: '#3a3a42', k: 'cdd' + j }); });
    if (arr(p.points).length) y += 12; arr(p.points).forEach((s, j) => { const l = wrap(s, 23, Wd - 28); l.forEach((q, k) => { y += 37; if (!k) el('circle', { cx: 6, cy: y - 8, r: 3.6, fill: c }, g); txt(g, q, 26, y, { anchor: 'start', size: 23, k: 'cdp' + j + (k ? '_' + k : '') }); }); });
    if (p.eg) { y += 24; const ls = wrap(p.eg, 21, Wd - 40); el('rect', { x: 0, y, width: Wd, height: ls.length * 31 + 26, rx: 10, fill: '#fafafc', stroke: HAIR, 'stroke-width': 1.3, 'data-k': 'cdeg' }, g); ls.forEach((s, j) => txt(g, s, 20, y + 35 + j * 31, { anchor: 'start', size: 21, fill: '#45454d', k: 'cdg' + j })); }
    return sv; };
  { const f0 = R.card; R.card = async p => { p = G.normP('card', p || {}) || {}; if (p.en && String(p.en).trim().toLowerCase() === String(p.term || p.title || '').trim().toLowerCase()) p = { ...p, en: null }; const s = keep('card', p, String(p.term || p.title || ''), () => pickCard(p));
      try { if (s === 'quote') return cardQuote(p); if (s === 'hero') return cardHero(p); if (s === 'split') return cardSplit(p); if (s === 'tiles') return cardTiles(p); if (auto()) return cardPlain(p); } catch (e) { console.warn('card style', s, e); }
      return f0(p); }; }

  /* ================= compare：對照 ================= */
  const PRO_RE = /優點|優勢|好處|長處|pros?\b|advantage|正面|贊成|✓|對的|正確|^要做|該做|可以做/i, CON_RE = /缺點|劣勢|壞處|短處|cons?\b|disadvantage|負面|反對|✗|錯的|錯誤|限制|不要|不可|不能|不該|禁止/i;
  const pickCompare = (p, C) => { const s = STY(p); if (p.vs === false) return null; if (/pro|con|優缺/.test(s)) return 'proscons'; if (/vs|versus|split|對決/.test(s)) return 'versus'; if (/col|classic|table/.test(s)) return null;
    if (!auto() || C.length !== 2) return null;
    if (PRO_RE.test(C[0].title || '') && CON_RE.test(C[1].title || '') || CON_RE.test(C[0].title || '') && PRO_RE.test(C[1].title || '')) return 'proscons';
    if (arr(p.rows).length) return null;
    const n = Math.max(...C.map(c => arr(c.items || c.points).length));
    if (n >= 1 && n <= 5) return pickBy((C[0].title || '') + (C[1].title || ''), ['versus', null]);
    return null; };
  /* 對照：每一欄一張淡色卡、標題就是大字，同一列上下對齊、中間一條細線；講到的那一列亮起來 */
  const compareCards = (p, C, mode) => {
    const sv = el('svg', {}), IC9 = C.some(c => c._ic) ? 118 : 0, rows = arr(p.rows).map(String), hl = arr(p.hl).map(String), n0 = C.length, IT = c => arr(c.items || c.points), gap = mode === 'versus' ? 40 : 18, ic = mode === 'pros' ? 44 : 26;
    const rl = rows.length ? Math.min(AW() - gap * n0 > 700 ? 190 : 150, Math.max(...rows.map(r => W(r, 21))) + 26) : 0;
    let cw = Math.max(170, Math.min(400, (AW() - rl - gap * (n0 - 1)) / Math.max(1, n0), Math.max(...C.map(c => Math.max(W(c.title, 30), ...IT(c).map(s => Math.min(W(s, 23), 340) + ic + 14)))) + 58));
    const TW = p._bx && !IC9 ? Math.min(220, Math.max(...C.map(c => W(c.title, 30))) + 34) : 0;   /* 框又寬又矮：標題放左邊、項目放右邊，字才大 */ if (TW) cw += TW;
    const L = C.map(c => IT(c).map(s => wrap(s, 23, cw - TW - 48 - ic))), n = Math.max(1, ...L.map(x => x.length), rows.length), HH = TW ? 10 : 82 + IC9;
    const rh = [...Array(n)].map((_, r) => Math.max(1, ...L.map(x => (x[r] || ['']).length)) * 31 + 27); let y = HH; const ys = rh.map(h => { const a = y; y += h; return a; });
    const clear = C.some(c => PRO_RE.test(c.title || '') || CON_RE.test(c.title || '')), isP = c => clear ? PRO_RE.test(c.title || '') && !CON_RE.test(c.title || '') : C.indexOf(c) === 0;   /* 標題看不出好壞（要做／不要做）：第一欄是好的 */
    C.forEach((c, i) => { const x = rl + i * (cw + gap), cc = mode === 'pros' ? (isP(c) ? '#2e9d55' : '#d1453b') : col(c.color, i), id = c.id || c.title || i;
      el('rect', { x, y: 0, width: cw, height: y + 12, rx: 14, fill: soft(cc, .035), stroke: soft(cc, .4), 'stroke-width': 1.3, 'data-k': 'cmb:' + id }, sv);
      const ts = Math.min(30, 30 * ((TW || cw) - (TW ? 24 : 40)) / Math.max(1, W(c.title, 30)));
      if (c._ic) { const ic = c._ic, v = ic.v || 24, z = 104, k9 = z / v, gi = el('g', { transform: `translate(${x + cw / 2 - z / 2},14) scale(${k9})`, 'data-k': 'cmic:' + id, color: cc, fill: ic.k === 'f' ? cc : 'none', stroke: ic.k === 'f' ? 'none' : cc, 'stroke-width': ic.k === 'f' ? 0 : 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, sv); if (ic.b) gi.innerHTML = ic.b; else (ic.n || []).forEach(([t, a]) => el(t, a, gi)); }
      txt(sv, c.title || '', IC9 ? x + cw / 2 : x + (TW ? 20 : 28), TW ? (y + 12) / 2 + 10 : 52 + IC9, { size: ts, weight: 700, fill: /^#(8a8a8a|aeb4c2)$/i.test(cc) ? '#5d6270' : cc, anchor: IC9 ? 'middle' : 'start', k: 'cmt:' + id });
      L[i].forEach((ls, r) => { const hot = hl.includes(i + ':' + r) || hl.includes(String(r)), g = el('g', { 'data-k': 'cmi:' + id + ':' + r }, sv), yy = ys[r];
        if (r || !TW) el('line', { x1: x + TW + 28, x2: x + cw - 28, y1: yy, y2: yy, stroke: r ? '#e9eaef' : soft(cc, .4), 'stroke-width': 1.2 }, g);
        if (hot) el('rect', { x: x + TW + 12, y: yy + 5, width: cw - TW - 24, height: rh[r] - 10, rx: 9, fill: soft(ACC, .13) }, g);
        const cy = yy + rh[r] / 2, x0 = x + TW + 28;
        if (mode === 'pros') { el('circle', { cx: x0 + 14, cy, r: 13, fill: 'none', stroke: cc, 'stroke-width': 1.6 }, g); el('path', { d: isP(c) ? `M${x0 + 8},${cy + .5} l4.5,4.5 l8,-9` : `M${x0 + 9},${cy - 5} l10,10 m0,-10 l-10,10`, fill: 'none', stroke: cc, 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); }
        else if (/^\d+\. /.test(ls[0] || '')) { txt(g, ls[0].match(/^\d+/)[0], x0 + 5, cy + 1, { size: 21, weight: 850, fill: cc, base: 'central' }); ls = [ls[0].replace(/^\d+\. /, ''), ...ls.slice(1)]; }   /* 只有真的有順序的才寫號碼；對照的項目沒有先後，編號會讓人以為有 */
        else el('circle', { cx: x0 + 5, cy, r: 3.6, fill: cc }, g);
        ls.forEach((s, j) => txt(g, s, x0 + ic - (mode ? 0 : 4), cy + 8 + (j - (ls.length - 1) / 2) * 31, { anchor: 'start', size: 23, weight: hot ? 800 : 500 })); }); });
    rows.forEach((r, i) => { const l = wrap(r, 21, rl - 18); l.forEach((s, j) => txt(sv, s, rl - 20, ys[i] + rh[i] / 2 + 7 + (j - (l.length - 1) / 2) * 27, { anchor: 'end', size: 21, fill: SUB, weight: 700, k: 'cmr:' + r + (j || '') })); });
    if (mode === 'versus') { const x = rl + cw + gap / 2, vy = TW ? (y + 12) / 2 : 41; el('circle', { cx: x, cy: vy, r: 21, fill: '#ffffff', stroke: HAIR, 'stroke-width': 1.3, 'data-k': 'cmvs' }, sv); txt(sv, 'vs', x, vy, { size: 18, weight: 600, fill: SUB, base: 'central', k: 'cmvst' }); }
    return sv; };
  /* 手機的半寬小卡（12/26）：兩三欄並排會整張縮到字只剩 8px → 改成一段一段由上往下，字級不變 */
  const compareStack = (p, C) => {
    const sv = el('svg', {}), rows = arr(p.rows).map(String), hl = arr(p.hl).map(String), w = 232; let y = 0;
    C.forEach((c, i) => { const cc = col(c.color, i), id = c.id || c.title || i, L = arr(c.items || c.points).map((s, r) => wrap((rows[r] ? rows[r] + '：' : '') + s, 22, w - 40)), TL9 = wrap(c.title || '', 22, w - 32), th = 46 + Math.max(0, TL9.length - 1) * 28, h = th + L.reduce((a, ls) => a + ls.length * 29 + 5, 0) + 8;
      el('rect', { x: 0, y, width: w, height: h, rx: 14, fill: soft(cc, .05), stroke: soft(cc, .45), 'stroke-width': 1.3, 'data-k': 'cmb:' + id }, sv);
      TL9.forEach((s, j) => txt(sv, s, 16, y + 32 + j * 28, { anchor: 'start', size: TL9.length > 1 || W(c.title || '', 24) > w - 32 ? 21 : 24, weight: 700, fill: cc, k: 'cmt:' + id + (j || '') })); let y1 = y + th;
      L.forEach((ls, r) => { const hot = hl.includes(i + ':' + r) || hl.includes(String(r)), g = el('g', { 'data-k': 'cmi:' + id + ':' + r }, sv); el('circle', { cx: 20, cy: y1 + 14, r: 3.6, fill: cc }, g); ls.forEach((s, j) => txt(g, s, 32, y1 + 22 + j * 29, { anchor: 'start', size: 22, weight: hot ? 800 : 500 })); y1 += ls.length * 29 + 5; });
      y += h + 12; });
    return sv; };
  const compareVersus = (p, C, pros) => compareCards(p, C, pros ? 'pros' : 'versus');
  { const f0 = R.compare; R.compare = async p => { p = G.normP('compare', p || {}) || {}; const C = items(p.cols || p.items || [p.left, p.right, p.third].filter(Boolean)); C.forEach(c => { if (c && typeof c === 'object') ['items', 'points', 'pros', 'cons', 'lines', 'rows'].forEach(k => { if (Array.isArray(c[k]) && c[k].some(z => typeof z === 'string' && !z.trim())) c[k] = c[k].filter(z => typeof z !== 'string' || z.trim()); }); }); if (window.ICONS) await Promise.all(C.map(async (c, i) => { if (c && c.icon) try { const ic = await ICONS.find(String(c.icon)); if (ic) C[i] = { ...c, _ic: ic }; } catch (e) { } })); if (p._nar && C.length > 1 && C.length <= 5) return compareStack(p, C); const s = keep('compare', p, String((C[0] || {}).title || ''), () => pickCompare(p, C));
      try { if (C.length === 2 && s === 'versus') return compareVersus(p, C, false); if (C.length === 2 && s === 'proscons') return compareVersus(p, C, true); if (auto() && C.length && C.length <= 5) return compareCards(p, C, ''); } catch (e) { console.warn('compare style', s, e); }
      return f0(p); }; }

  /* ================= bars：數量比較 ================= */
  const pickBars = (p, L, vals) => { const s = STY(p); if (/lolli|dot|棒棒/.test(s)) return 'lollipop'; if (/icon|picto|圖示/.test(s)) return 'icons'; if (/rank|sort|排名/.test(s)) return 'rank'; if (/bar|col|classic/.test(s)) return null;
    if (!auto() || p.dir) return null; const n = L.length;
    if (n >= 2 && n <= 6 && vals.every(v => v >= 0 && Number.isInteger(v)) && Math.max(...vals) <= 12 && Math.max(...vals) >= 1) return 'icons';
    if (n >= 6 && vals.every(v => v >= 0)) return pickBy(L[0].label, ['rank', 'lollipop']);
    if (n >= 3 && vals.every(v => v >= 0)) return pickBy(L[0].label, [null, null, 'lollipop']);
    return null; };
  const barsIcons = (p, L, vals) => {
    const sv = el('svg', {}), unit = p.unit ? String(p.unit) : '', hl = new Set(arr(p.hl).map(Number)), lw0 = Math.max(60, ...L.map(it => W(it.label, 22))) + 20, mx = Math.max(...vals), d = 34, gy = 58, half = p._ar >= 3 ? Math.ceil(L.length / 2) : L.length, cwd = lw0 + mx * (d + 8) + 72 + Math.max(0, ...L.map(it => it.note ? W(it.note, 18) + 10 : 0));   /* 又寬又矮的框：排成左右兩欄 */
    L.forEach((it, i) => { const y = i % half * gy, lw = lw0 + Math.floor(i / half) * cwd, c = col(it.color, i), id = it.id || it.label, hot = hl.has(i), dim = hl.size && !hot;
      txt(sv, it.label, lw - 18, y + 1, { anchor: 'end', base: 'central', size: 22, weight: hot ? 800 : 600, k: 'bl:' + id });
      for (let k = 0; k < vals[i]; k++) el('rect', { x: lw + k * (d + 8), y: y - d / 2, width: d, height: d, rx: 5, fill: dim ? soft(c, .4) : c, 'data-k': 'bi:' + id + ':' + k }, sv);
      for (let k = vals[i]; k < mx; k++) el('rect', { x: lw + k * (d + 8) + 2, y: y - d / 2 + 2, width: d - 4, height: d - 4, rx: 4, fill: 'none', stroke: HAIR, 'stroke-width': 1.3 }, sv);
      txt(sv, fmt(vals[i]) + unit, lw + mx * (d + 8) + 10, y + 1, { anchor: 'start', base: 'central', size: 21, weight: 700, fill: hot ? ACC : SUB, k: 'bv:' + id }); if (it.note) txt(sv, it.note, lw + mx * (d + 8) + 22 + W(fmt(vals[i]) + unit, 21), y + 1, { anchor: 'start', base: 'central', size: 18, fill: SUB, k: 'bn:' + id }); });
    G.barTitle(sv, p.title, 0, half < L.length ? 2 * cwd - 40 : cwd - 40, -40);
    return sv; };
  const barsLolli = (p, L, vals, rank) => {
    const sv = el('svg', {}), sv0 = sv, unit = p.unit ? String(p.unit) : '', hl = new Set(arr(p.hl).map(Number)), mx = Math.max(...vals, 1e-9);
    let idx = L.map((_, i) => i); if (rank) idx.sort((a, b) => vals[b] - vals[a]);
    const rkw = rank ? 46 : 0, lw = Math.max(60, ...L.map(it => W(it.label, 21))) + 18 + rkw, two = p._ar >= 3, BW = two ? 230 : Math.max(240, Math.min(460, AW() - lw - 120)), gy = rank ? 50 : 54, half = two ? Math.ceil(L.length / 2) : L.length, cwd = lw + BW + 130;
    idx.forEach((i, r) => { const it = L[i], y = r % half * gy, G0 = sv0, sv = Math.floor(r / half) ? el('g', { transform: `translate(${cwd},0)` }, G0) : G0, v = vals[i], w = Math.max(4, v / mx * BW), c = rank ? (r === 0 ? '#d9a400' : r === 1 ? '#8a8a8a' : r === 2 ? '#b4743a' : col(it.color, 0)) : col(it.color, i), id = it.id || it.label, hot = hl.has(i), dim = hl.size && !hot;
      if (rank) { el('circle', { cx: 16, cy: y, r: 15, fill: r < 3 ? c : '#ececf0', 'data-k': 'brk:' + id }, sv); txt(sv, r + 1, 16, y + 1, { size: 16, weight: 800, base: 'central', fill: r < 3 ? '#fff' : SUB }); }
      txt(sv, it.label, lw - 16, y + 1, { anchor: 'end', base: 'central', size: 21, weight: hot ? 800 : 600, k: 'bl:' + id });
      el('rect', { x: lw, y: y - (rank ? 7 : 2), width: w, height: rank ? 14 : 4, rx: rank ? 4 : 2, fill: dim ? soft(c, .4) : rank ? c : soft(c, .65), 'data-k': 'b:' + id, 'data-grow': 'x' }, sv);
      if (!rank) el('circle', { cx: lw + w, cy: y, r: 9, fill: dim ? soft(c, .45) : c, stroke: '#ffffff', 'stroke-width': 2.5, 'data-k': 'bd:' + id }, sv);
      txt(sv, fmt(v) + unit, lw + w + (rank ? 12 : 22), y + 1, { anchor: 'start', base: 'central', size: 20, weight: 700, fill: hot ? ACC : SUB, k: 'bv:' + id }); });
    for (let k = 0; k < (half < L.length ? 2 : 1); k++) el('line', { x1: lw + k * cwd, y1: -22, x2: lw + k * cwd, y2: ((k ? L.length - half : half) - 1) * gy + 22, stroke: '#c9c9d0', 'stroke-width': 2 }, sv);
    G.barTitle(sv, p.title, 0, half < L.length ? 2 * cwd - 40 : cwd - 40, -44);
    return sv; };
  { const f0 = R.bars; R.bars = async p => { p = G.normP('bars', p || {}) || {}; if (p.diff || p.ratio || p.mode || (p.ref ?? p.baseline ?? p.target ?? p.goal) != null || arr(p.items).some(it => it && it.unit)) { const L9 = items(p.items), was = L9[0] && MEMO.get('bars|' + (p.id || '') + '|' + String(L9[0].label)); return f0(was && !p.dir && !p.diff && !p.ratio && !p.mode ? { ...p, dir: 'h' } : p); }   /* 前一格是橫的（棒棒糖、排名、方格），多一條對照線還是橫的，不要整張轉九十度 */   /* 標差額、逐項加減：走基本款 */
      /* 只指定其中一兩根的顏色＝那幾根是重點：其他的一律灰，不要再配別的顏色搶（12/27） */ { const I = items(p.items), n = I.filter(it => it.color != null).length; if (n && n < I.length) p = { ...p, items: I.map(it => it.color != null ? it : { ...it, color: '#aeb4c2' }) }; }
      /* 同一種量的長條用同一個顏色：每根各一色像積木，而且顏色沒有意思；老師自己指定顏色、或只有兩根要對照時照舊 */
      { const I = items(p.items); if (auto() && I.length > 2 && I.every(it => it.color == null)) p = { ...p, items: I.map(it => ({ ...it, color: '藍' })) }; } const L = items(p.items); if (!L.length) return f0(p); const vals = L.map(it => num(it.v != null ? it.v : it.value));
      let q = p; if (/^(desc|asc|大到小|小到大)/.test(String(p.sort || ''))) { const o = L.map((it, i) => [it, vals[i]]).sort((a, b) => /asc|小到大/.test(p.sort) ? a[1] - b[1] : b[1] - a[1]); q = { ...p, items: o.map(x => x[0]), hl: arr(p.hl).map(h => o.findIndex(x => x[0] === L[+h])).filter(i => i >= 0) }; return R.bars({ ...q, sort: null }); }   /* sort：由大到小／由小到大排好再畫（排名一目了然） */
      const s = keep('bars', p, String(L[0].label), () => pickBars(p, L, vals));
      if ((s === 'lollipop' || s === 'rank') && vals.some(v => v < 0)) { const o = L.map((it, i) => [it, vals[i], i]); if (s === 'rank') o.sort((x, y) => y[1] - x[1]); return f0({ ...p, style: null, dir: 'h', items: o.map(x => x[0]), hl: arr(p.hl).map(h => o.findIndex(x => x[2] === +h)).filter(i => i >= 0) }); }   /* 這兩款沒有負的方向：以前 −3 和 −1.5 都縮成 0 附近的一點 */
      try { if (s === 'icons' && vals.every(v => v >= 0 && Number.isInteger(v) && v <= 20)) return barsIcons(p, L, vals); if (s === 'lollipop') return barsLolli(p, L, vals, false); if (s === 'rank') return barsLolli(p, L, vals, true); } catch (e) { console.warn('bars style', s, e); }
      return f0(p); }; }

  /* ================= text：重點文字卡（模型最常拿來當備案的一種） ================= */
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, `<b style="color:${ACC}">$1</b>`);
  const CH_RE = /^\s*([^：:]{1,10})\s*[：:]\s*([-+]?\d[\d,]*(?:\.\d+)?)\s*([%a-zA-Z\u4e00-\u9fff°μΩ/²³]{0,6})\s*$/;
  const KV_RE = /^\s*(?!\d+\s*[：:]\s*\d)([^：:，,。]{1,12})\s*[：:]\s*(.+)$/,   /* 12:30、7:3 是時間和比例，不是「名稱：內容」 */
    /* 編號要真的是編號才拿掉：「1.5 公尺」「第一定律」「第一次世界大戰」是內容，不可以切 */
    NUM_RE = /^\s*(?:(\d{1,2})(?:[、)）]|\.(?!\d))|([①②③④⑤⑥⑦⑧⑨⑩])|第([一二三四五六七八九十]{1,2})(?:步(?!驟)[，,：:、]?|[點個]?[，,：:、]))\s*(.+)$/;
  const QA_RE = /^\s*(問|答|Q|A|題目|解答|提問|回答)\s*[：:.]\s*(.+)$/i, CK_RE = /^\s*(?:(✓|✔|✅|✗|✘|×|❌)\s*[：:，,、]?|([OX](?=\s*[：:，,、])|○|對|正確|可以|要|Do|錯|錯誤|不可以|不要|Don't)\s*[：:，,、 ])\s*(.+)$/i;
  const ckGood = m => /^(✓|✔|✅|○|O|對|正確|可以|要|do)$/i.test(m[1] || m[2]);
  const pickText = (p, L) => { const s = STY(p); if (/callout|big|強調/.test(s)) return 'callout'; if (/def|kv|名詞/.test(s)) return 'kv'; if (/num|list|編號/.test(s)) return 'num'; if (/qa|dialog|問答/.test(s)) return 'qa'; if (/check|do|對錯/.test(s)) return 'check'; if (/plain|classic/.test(s)) return null;
    if (!auto() || !L.length || L.length > 8) return null;
    if (L.length <= 3 && L.some(l => l.split(/\s*(?:→|->|⟶|⇒)\s*/).length >= 3 || L.length > 1) && L.every(l => { const q = l.split(/\s*(?:→|->|⟶|⇒)\s*/); return q.length >= 2 && q.length <= 7 && q.every(x => x && [...x].length <= 12); })) return 'flow';   /* 「蒸發 → 凝結 → 降水」：畫成一串箭頭 */
    { const m = L.map(l => l.replace(/\*\*/g, '').match(CH_RE)); if (L.length >= 3 && L.length <= 8 && m.every(Boolean) && new Set(m.map(x => (x[3] || '').trim())).size === 1) return 'chart'; }   /* 「台北：120 萬」一行一個數字、單位相同：畫成長條（加起來約 100% 就畫比例） */
    if (L.length >= 3 && L.filter(l => YEAR_RE.test(l) && /^\s*(?:西元前|公元前|前)?\s*\d{3,4}\s*年/.test(l)).length >= L.length - 0) return 'years';   /* 每行開頭都是年份：畫成時間軸 */
    if (L.length >= 2 && L.every(l => QA_RE.test(l)) && L.some(l => /^\s*(答|A|解答|回答)/i.test(l))) return 'qa';   /* 問／答一來一往：畫成對話泡泡 */
    if (L.length >= 2 && L.every(l => CK_RE.test(l))) return 'check';   /* ✓ 該做／✗ 不該做（正確／錯誤觀念）：綠勾紅叉兩色 */
    if (L.length >= 2 && L.every(l => NUM_RE.test(l))) return 'num';
    if (L.length >= 2 && L.filter(l => KV_RE.test(l) && !/^\s*https?$/i.test(l.match(KV_RE)[1])).length >= Math.max(2, L.length - 1)) return 'kv';
    if (L.length === 1 && [...L[0].replace(/\*\*/g, '')].length <= 24) return 'callout';
    if (L.length >= 2) return 'dots';
    return null; };
  { const f0 = R.text; R.text = async p => { p = p || {}; const L = (Array.isArray(p.src) ? p.src : [p.src]).filter(x => x != null && String(x).trim()).map(String); let s = keep('text', p, L[0] || '', () => pickText(p, L)); if (s === 'flow' && !L.every(l => l.split(/\s*(?:→|->|⟶|⇒)\s*/).length >= 2)) s = 'dots'; if (s === 'callout' && L.length > 1) s = L.length >= 2 ? 'dots' : null; if (s === 'kv' && !L.some(l => KV_RE.test(l))) s = 'dots'; if (s === 'num' && !L.some(l => NUM_RE.test(l))) s = 'dots'; if (s === 'qa' && !L.some(l => QA_RE.test(l))) s = 'dots'; if (s === 'check' && !L.some(l => CK_RE.test(l))) s = 'dots'; if (!s || !L.length || L.length > 10) return f0(p);
      const d = document.createElement('div'); d.style.cssText = 'display:inline-block;padding:10px 14px;font-size:24px;line-height:1.55;color:#111';
      const row = (s0, html, css) => { const r = document.createElement('div'); r.dataset.k = 'T:' + s0; r.style.cssText = 'white-space:nowrap;' + (css || ''); r.innerHTML = html; d.appendChild(r); return r; };
      if (s === 'chart') { const m = L.map(l => l.replace(/\*\*/g, '').match(CH_RE)); if (m.every(Boolean)) { const its = m.map(x => ({ label: x[1].trim(), v: +x[2].replace(/,/g, '') })), u = (m[0][3] || '').trim(), sum = its.reduce((a, b) => a + b.v, 0);
          if (u === '%' && sum > 90 && sum < 110) return R.pie({ ...p, kind: 'pie', items: its }); return R.bars({ ...p, kind: 'bars', items: its, unit: u }); } s = 'dots'; }
      if (s === 'years') return R.steps({ ...p, kind: 'steps', items: L.map(l => l.replace(/\*\*/g, '')), style: 'timeline' });
      if (s === 'callout') { d.style.cssText = `display:inline-block;padding:14px 18px 16px;color:#1d1d22`; row(L[0], `<span style="display:block;width:52px;height:7px;border-radius:4px;background:${ACC};margin-bottom:16px"></span>` + md(L[0]), 'font-size:36px;font-weight:800;line-height:1.35'); return d; }
      if (s === 'kv') { const t = document.createElement('div'); t.style.cssText = 'display:grid;grid-template-columns:auto auto;column-gap:16px;row-gap:12px;align-items:center'; d.appendChild(t);
        L.forEach((l, i) => { const m = l.match(KV_RE), c = col(null, i); if (!m) { const v = document.createElement('div'); v.dataset.k = 'T:' + l; v.style.cssText = 'white-space:nowrap;font-size:23px;font-weight:600;grid-column:1 / -1'; v.innerHTML = md(l); t.appendChild(v); return; }   /* 這一行沒有「名稱：」：整行寫，不要放一顆只有點的標籤（12/25） */ const k = document.createElement('div'); k.dataset.k = 'TK:' + l; k.style.cssText = `white-space:nowrap;justify-self:end;font-weight:800;font-size:22px;color:#fff;background:${c};padding:3px 14px;border-radius:999px`; k.textContent = m[1];
          const v = document.createElement('div'); v.dataset.k = 'T:' + l; v.style.cssText = 'white-space:nowrap;font-size:23px'; v.innerHTML = md(m[2]); t.appendChild(k); t.appendChild(v); }); return d; }
      if (s === 'flow') { L.forEach((l, li) => { const q = l.split(/\s*(?:→|->|⟶|⇒)\s*/).filter(Boolean), r = row(l, '', 'display:flex;align-items:center;gap:8px;margin:8px 0');
          q.forEach((x, i) => { const c = col(null, i + li); r.insertAdjacentHTML('beforeend', `<span data-k="TF:${esc(l)}:${i}" style="display:inline-block;padding:8px 18px;border-radius:999px;background:${soft(c, .15)};font-weight:700;font-size:25px">${md(x)}</span>` + (i < q.length - 1 ? `<span style="color:#9a9aa3;font-size:24px;font-weight:800">→</span>` : '')); }); }); return d; }
      if (s === 'qa') { d.style.cssText = 'display:inline-flex;flex-direction:column;gap:12px;padding:6px 4px'; L.forEach((l, i) => { const m = l.match(QA_RE), isA = m ? /^(答|A|解答|回答)$/i.test(m[1]) : i % 2 === 1, c = isA ? '#2e9d55' : '#2f6fd6', body = m ? m[2] : l;
          const r = row(l, `<span style="display:inline-block;min-width:34px;height:34px;line-height:34px;border-radius:50%;background:${c};color:#fff;font-weight:800;font-size:18px;text-align:center;flex:none">${isA ? '答' : '問'}</span><span style="display:inline-block;padding:9px 18px;border-radius:${isA ? '4px 18px 18px 18px' : '18px 18px 18px 4px'};background:${soft(c, .12)};font-size:25px;font-weight:600">${md(body)}</span>`, `display:flex;align-items:flex-start;gap:10px;${isA ? 'margin-left:40px' : ''}`); }); return d; }
      if (s === 'check') { L.forEach(l => { const m = l.match(CK_RE), ok = m ? ckGood(m) : true, c = ok ? '#2e9d55' : '#d1453b', body = m ? m[3] : l;
          row(l, `<span style="display:inline-block;width:32px;height:32px;line-height:32px;border-radius:9px;background:${c};color:#fff;font-weight:900;font-size:20px;text-align:center;margin-right:14px;vertical-align:2px">${ok ? '✓' : '✗'}</span><span style="${ok ? '' : 'color:#5a5a62'}">${md(body)}</span>`, `margin:7px 0;padding:4px 14px 4px 6px;border-radius:10px;background:${soft(c, .06)}`); }); return d; }
      if (s === 'num') { L.forEach((l, i) => { const m = l.match(NUM_RE), c = col(null, i), body = m ? m[4] : l;
          row(l, `<span style="display:inline-block;min-width:34px;height:34px;line-height:34px;border-radius:50%;background:${c};color:#fff;font-weight:800;font-size:19px;text-align:center;margin-right:12px;vertical-align:2px">${i + 1}</span>${md(body)}`, 'margin:6px 0'); }); return d; }
      L.forEach((l, i) => row(l, `<span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${col(null, i)};margin-right:16px;vertical-align:4px"></span>${md(l)}`, 'margin:9px 0;font-size:26px;font-weight:600'));
      return d; }; }

  /* ================= table：表格 =================
     12/29 Richard：「表格每次都一樣，通常有橫線卻沒有直線，請多做幾種讓它選」。
     根因：12/21 換成 s2 款時用 border-left:0!important 把直線全關掉，而且所有表格只有這一種樣子。
     做法：十種款式，每一種都有直線；看內容挑合適的幾種，再從裡面挑最久沒用的（同一張表換格不變樣）。
       grid 全格線｜book 課本線｜band 深色表頭＋隔列底色｜cols 每欄一個顏色｜side 左欄當標題｜note 虛線筆記
       tee 兩欄 T 字｜cross 雙向表（左上角斜線）｜truth 輸入／輸出分開｜tiles 一格一格
     顏色全走 --t 開頭的變數，五種外觀在 look.js 只換變數；線的粗細和留白不可以跟外觀變（test/looks.js 會查）。 */
  { const css = document.createElement('style'), T = 'table.sbt.s2.s2', q = (k, a) => a.split(',').map(x => `${T}${k} ${x}`).join(','); css.textContent =
      `table.sbt{--tl:#ccd1dc;--tk:var(--tc,#5b6270);--th:var(--tz2,#f1f3f7);--thc:inherit;--tt:var(--tz2,#f4f5f9);--tz:#f6f7fa;--tb:var(--tc,#3b4252);--tbc:#fff;--thb:#fdeee5;--tht:#b8451a}` +
      `html.dk table.sbt{--tl:#50525d;--th:rgba(255,255,255,.085);--tt:rgba(255,255,255,.06);--tz:rgba(255,255,255,.035);--tb:#dfe1e8;--tbc:#1d1e23;--thb:rgba(232,122,66,.24);--tht:#ffba94}` +
      `${T}{border:1.5px solid var(--tl)!important;border-radius:12px;overflow:hidden;font-size:23px;background:none}` +
      `${T} th{background:var(--th)!important;color:var(--thc);font-size:21px;font-weight:650;border-bottom:1.8px solid var(--tk)!important;padding:11px 24px}` +
      `${T} td{background:none!important;color:inherit;border-top:1.3px solid var(--tl)!important;padding:13px 24px;font-variant-numeric:tabular-nums}` +
      `${T} tr:first-child td,${T} tr.hr+tr td{border-top:0!important}` +
      `${T} th+th,${T} td+td{border-left:1.3px solid var(--tl)!important}` +   /* 直線：每一款都有 */
      `${T}.fc td:first-child,${T}.fc th:first-child{font-weight:650;text-align:left}${T} td.num{text-align:right}${T}.rh td:first-child{background:var(--tt)!important;font-weight:700}` +
      /* 課本線：上下粗、中間細，左右不封 */
      `${T}.tbook{border-width:2.4px 0!important;border-color:var(--tk)!important;border-radius:0}${T}.tbook th{background:none!important}` +
      /* 深色表頭＋隔列底色 */
      `${T}.tband{border-color:var(--tk)!important}${T}.tband th{background:var(--tb)!important;color:var(--tbc)}${T}.tband tr.od td{background:var(--tz)!important}` +
      /* 每欄一個顏色 */
      `${q('.tcols', 'th[style*="--cc"],td[style*="--cc"]')}{background:var(--ct)!important}html.dk ${T}.tcols td[style*="--cc"],html.dk ${T}.tcols th[style*="--cc"]{background:var(--cd)!important}${T}.tcols th[style*="--cc"]{box-shadow:inset 0 5px 0 var(--cc);border-bottom-color:var(--cc)!important;padding-top:16px}${T}.tcols th:not([style*="--cc"]){background:none!important}${T}.tcols td{border-top-color:var(--tl)!important}` +
      /* 左欄當標題：第一欄後面一條粗直線 */
      `${T}.tside th{background:none!important}${T}.tside td:first-child,${T}.tside th:first-child{background:var(--tt)!important;font-weight:700}${T}.tside td:nth-child(2),${T}.tside th:nth-child(2){border-left:3px solid var(--tk)!important}${T}.tside th{border-bottom-width:1.3px!important;border-bottom-color:var(--tl)!important}` +
      /* 虛線筆記 */
      `${T}.tnote{border-style:solid!important;border-width:0 0 0 5px!important;border-color:var(--tk)!important;border-radius:0}${T}.tnote th{background:none!important}${T}.tnote td{border-top-style:dashed!important}${T}.tnote th+th,${T}.tnote td+td{border-left-style:dashed!important}` +
      /* 兩欄 T 字 */
      `${T}.ttee{border:0!important;border-radius:0}${T}.ttee th{background:none!important;border-bottom-width:3px!important;font-size:24px}${T}.ttee th+th,${T}.ttee td+td{border-left:3px solid var(--tk)!important}${T}.ttee th,${T}.ttee td{padding-left:32px;padding-right:32px}` +
      /* 雙向表：第一列、第一欄都是標題 */
      `${T}.tcross td:first-child{background:var(--tt)!important;font-weight:700}${T}.tcross td:nth-child(2),${T}.tcross th:nth-child(2){border-left:2.2px solid var(--tk)!important}${T}.tcross th{border-bottom-width:2.2px!important}${T}.tcross td.num{text-align:center}` +
      `${T}.tcross th.dg{position:relative;padding:0;min-width:140px;height:66px;background:linear-gradient(to top right,transparent calc(50% - .8px),var(--tk) calc(50% - .7px),var(--tk) calc(50% + .7px),transparent calc(50% + .8px)),var(--th)!important}${T} th.dg span{position:absolute;line-height:1.2;font-size:19px}${T} th.dg .dr{right:12px;top:8px}${T} th.dg .dl{left:12px;bottom:8px}` +
      /* 真值表：輸入和輸出中間雙直線 */
      `${T}.ttruth td.o1,${T}.ttruth th.o1{border-left:6px double var(--tk)!important}${T}.ttruth td.ou{background:var(--tz)!important}${T}.ttruth td{padding-top:9px;padding-bottom:9px}${T}.ttruth td.ou.one{font-weight:850}` +
      /* 一格一格 */
      `${T}.ttiles{border:0!important;border-spacing:7px;overflow:visible;border-radius:0}${T}.ttiles th,${T}.ttiles td,${T}.ttiles td+td,${T}.ttiles th+th,${T}.ttiles tr.hr+tr td,${T}.ttiles tr:first-child td{border:1.4px solid var(--tl)!important;border-radius:10px}${T}.ttiles th,${T}.ttiles th+th{border-color:var(--tk)!important}` +
      /* 合計列：上面粗線、加粗 */
      `${T} tr.tot td{border-top:2.6px solid var(--tk)!important;font-weight:750}${T}.ttiles tr.tot td{border:1.8px solid var(--tk)!important}` +
      `${T} td.hlc.hlc{background:var(--thb)!important;box-shadow:none!important;color:var(--tht)!important;font-weight:700!important}` +
      `${T} .ok,${T} .no,${T} .mid{display:inline-block;min-width:32px;height:32px;line-height:32px;border-radius:16px;font-weight:700;font-size:19px;text-align:center;box-shadow:inset 0 0 0 1.5px currentColor}${T} .ok{color:#2e9d55}${T} .no{color:#d1453b}${T} .mid{color:#b98a00}`;
    document.head.appendChild(css); }
  /* 挑款式：先看內容（0／1 → truth、「甲\乙」→ cross、兩欄 → tee…），合適的不只一種就挑最久沒用的 */
  const TBK = ['grid', 'book', 'band', 'cols', 'side', 'note', 'tee', 'cross', 'truth', 'tiles'], TBN = [[/truth|真值/, 'truth'], [/cross|two.?way|contingency|雙向|交叉/, 'cross'], [/^t$|tee|t.?chart|t ?字/, 'tee'], [/tile|box|方塊|一格/, 'tiles'], [/col(?!lap)|欄色|每欄/, 'cols'], [/side|row.?head|左欄/, 'side'], [/book|three.?line|academic|課本|三線/, 'book'], [/band|strip|zebra|斑馬|隔列/, 'band'], [/note|dash|虛線|筆記/, 'note'], [/grid|full|plain|classic|格線/, 'grid']];
  const BIN = /^[01xX×–\-dD]$/, NUMC = /^[-+−]?[\d,.]+(\s*[%a-zA-Zμ°Ω]+)?$/, TOT = /^(合計|總計|總和|小計|共計|總共|加權平均|平均|total|sum|average|mean)$/i;
  const diag = h => { const m = /^\s*([^\\\/＼／|$]{1,8})\s*([\\\/＼／])\s*([^\\\/＼／|$]{1,8})\s*$/.exec(String(h ?? '')); return m && (/[\\＼]/.test(m[2]) || /[\u4e00-\u9fff]/.test(m[1]) && /[\u4e00-\u9fff]/.test(m[3])) ? [m[1].trim(), m[3].trim()] : null; };
  const tbInfo = p => { const H = arr(p.head).map(String), M = arr(p.rows).filter(Array.isArray).map(r => r.map(c => String(c ?? '').trim())), nc = Math.max(0, H.length, ...M.map(r => r.length)), nr = M.length, all = M.flat().filter(Boolean);
    const bin = nc >= 2 && nr >= 2 && H.length > 0 && all.length > 0 && all.every(c => BIN.test(c)) && all.some(c => c === '0') && all.some(c => c === '1'), body = M.flatMap(r => r.slice(1)).filter(Boolean);
    let ni = 0; if (bin) { for (ni = 1; ni < nc; ni++) if (new Set(M.map(r => r.slice(0, ni).join())).size === nr) break; if (ni >= nc) ni = nc - 1; }   /* 前幾欄就分得出每一列 → 那幾欄是輸入 */
    return { H, nc, nr, bin, ni, dg: nc >= 3 && diag(H[0]), named: nr > 0 && M.every(r => r[0] && isNaN(+r[0])), numy: body.length > 0 && body.filter(c => NUMC.test(c)).length > body.length * .6, tot: nr > 2 && TOT.test(M[nr - 1][0] || '') }; };
  const fits = (k, I) => k === 'tee' ? I.nc === 2 && I.H.length === 2 : k === 'cross' ? I.nc >= 3 && I.H.length > 0 : k === 'truth' ? I.bin : k === 'cols' ? I.nc >= 2 && I.nc <= 7 && I.H.length > 0 : k === 'tiles' ? I.nc * (I.nr + 1) <= 24 : k === 'side' ? I.nc >= 2 : true;
  const TUSE = []; const tbUsed = k => { const i = TUSE.indexOf(k); if (i >= 0) TUSE.splice(i, 1); TUSE.push(k); return k; };
  const pickTable = (p, I) => { const s = STY(p); if (s) for (const [re, k] of TBN) if (re.test(s)) return fits(k, I) ? k : 'grid'; if (!auto()) return 'grid';
    if (I.bin) return 'truth'; if (I.dg) return 'cross';
    const L = (p.rowhead || p.rowHead ? ['side', 'cols', 'tiles'] : I.nc === 2 ? (I.numy ? ['book', 'grid', 'tee', 'band'] : ['tee', 'side', 'note', 'band', 'tiles']) : I.numy ? (I.named ? ['band', 'book', 'side', 'grid'] : ['grid', 'book', 'band', 'note']) : I.named ? ['cols', 'side', 'band', 'tiles', 'grid', 'note'] : ['grid', 'band', 'note', 'cols', 'book', 'tiles']).filter(k => fits(k, I) && !(I.tot && k === 'tiles'));
    return tbUsed(L.reduce((a, k) => TUSE.indexOf(k) < TUSE.indexOf(a) ? k : a)); };
  /* hl 的寫法統一成 [[列, 欄]]：模型會寫 "1:1"、"1,2"、{r,c}、整列 2（以前 "1:1" 會讓整張表畫不出來） */
  const hlNorm = p => { if (p.hl == null) return p; const rows = arr(p.rows), out = []; (Array.isArray(p.hl) && p.hl.length === 2 && p.hl.every(x => typeof x === 'number') ? [p.hl] : arr(p.hl)).forEach(h => {
      if (Array.isArray(h) && h.length >= 2) out.push([num(h[0]), num(h[1])]); else if (h && typeof h === 'object') out.push([num(h.r ?? h.row), num(h.c ?? h.col)]);
      else if (typeof h === 'string' && /^\s*\d+\s*[:,，]\s*\d+\s*$/.test(h)) { const q = h.split(/[:,，]/).map(Number); out.push(q); }
      else if (isFinite(num(h)) && String(h).trim() !== '') { const r = num(h); (arr(rows[r]).length ? arr(rows[r]) : [0]).forEach((_, j) => out.push([r, j])); } });
    return { ...p, hl: out.filter(a => a.every(Number.isFinite)) }; };
  { const f0 = R.table; R.table = async p => { p = hlNorm(p || {}); const d = await f0(p);
      try { const t = d.querySelector('table'); if (!t) return d; const I = tbInfo(p), r0 = arr(p.rows)[0], c = col(p.color, hash(String((p.head || [])[0] || (p.rows || []).length)) % 5);
        let k = keep('table', p, (I.H[0] || I.H[1] ? [I.H[0], I.H[1]] : [Array.isArray(r0) ? r0[0] : '']).join('|'), () => pickTable(p, I)); if (!fits(k, I)) k = 'grid';   /* 下一格多了一欄、T 字放不下：退回全格線 */
        t.classList.add('s2', 't' + k); t.dataset.sty = k; t.style.setProperty('--tc', c); t.style.setProperty('--tz2', soft(c, .1)); if (p.rowhead || p.rowHead) t.classList.add('rh');
        const RW = [...t.rows], hd = RW[0] && RW[0].querySelector('th') ? RW[0] : null; if (hd) hd.classList.add('hr'); RW.filter(r => r !== hd).forEach((r, i) => i % 2 && r.classList.add('od')); if (I.tot) RW[RW.length - 1].classList.add('tot');
        t.querySelectorAll('td[data-hl]').forEach(x => x.classList.add('hlc'));
        if (k === 'cols') RW.forEach(r => [...r.children].forEach((x, j) => { if (j === 0 && I.named) return; const cc = col(null, j - (I.named ? 1 : 0)); x.style.setProperty('--cc', cc); const th = x.tagName === 'TH', a = (l, d) => (/^#[0-9a-f]{6}$/i.test(cc) ? cc + l : `rgba(120,130,150,${d})`); x.style.setProperty('--ct', a(th ? '2b' : '10', .12)); x.style.setProperty('--cd', a(th ? '73' : '26', .2)); }));
        if (k === 'truth') RW.forEach(r => [...r.children].forEach((x, j) => { if (j === I.ni) x.classList.add('o1'); if (j >= I.ni) { x.classList.add('ou'); if (x.textContent.trim() === '1') x.classList.add('one'); } }));
        if (k === 'cross' && hd && diag(I.H[0])) { const [a, b] = diag(I.H[0]), x = hd.children[0]; x.classList.add('dg'); x.textContent = ''; [['dl', a], ['dr', b]].forEach(([q, v]) => { const e = document.createElement('span'); e.className = q; e.textContent = v; x.append(e); }); x.style.minWidth = Math.max(140, W(a, 19) + W(b, 19) + 44) + 'px'; }
        if (!auto() || /plain|classic/.test(STY(p))) return d;
        const rows = (p.rows || []).filter(Array.isArray); if (rows.length && rows.every(r => typeof r[0] === 'string' && isNaN(+r[0]))) t.classList.add('fc');   /* 第一欄是名稱：靠左加粗 */
        t.querySelectorAll('td').forEach(td => { const s0 = td.textContent.trim(); if (/^[-+−]?[\d,.]+(\s*[%a-zA-Zμ°Ω]+)?$/.test(s0) && s0.length < 14) td.classList.add('num');
          const mk = /^(✓|✔|○|是|有|對|yes|true|可)$/i.test(s0) ? 'ok' : /^(✗|✘|×|否|無|錯|no|false|不可)$/i.test(s0) ? 'no' : /^(△|部分|有時|半)$/.test(s0) ? 'mid' : null;
          if (mk && !td.dataset.hl) td.innerHTML = `<span class="${mk}">${mk === 'ok' ? '✓' : mk === 'no' ? '✗' : '△'}</span>`; });
        /* 數字欄（三列以上、都是非負數）：格子裡加淡色長條，大小一眼比得出來，不用逐格讀數字 */
        const TR = [...t.querySelectorAll('tr')].filter(r => r.querySelector('td')), nc = Math.max(0, ...TR.map(r => r.children.length));
        for (let j = 0; j < nc; j++) if (/\bid$|^id|編號|學號|序|代號|號碼|座號|年|日期|第|中間點/i.test((t.querySelectorAll('th')[j] || {}).textContent || '')) TR.forEach(r => r.children[j] && r.children[j].classList.remove('num'));
        if (TR.length < 3) for (let j = 0; j < nc; j++) { const cs = TR.map(r => r.children[j]).filter(Boolean); if (!cs.every(td => td.classList.contains('num'))) cs.forEach(td => td.classList.remove('num')); }   /* 只有兩列也一樣 */
        const bars = []; for (let j = 0; j < nc && TR.length >= 3; j++) { const cs = TR.map(r => r.children[j]).filter(Boolean); if (cs.length !== TR.length || !cs.every(td => td.classList.contains('num'))) { cs.forEach(td => td.classList.remove('num')); continue; }   /* 同一欄有數字也有文字：全部對齊方式一致 */
          const v = cs.map(td => parseFloat(td.textContent.replace(/[,，\s]/g, '').replace(/^[+]/, '').replace('−', '-'))), mx = Math.max(...v); if (!v.every(x => isFinite(x) && x >= 0) || TR.some(r => /^(合計|總計|總和|小計|共計|加權平均|平均|total|sum|average|mean)$/i.test((r.children[0] || {}).textContent.trim()))   /* 有合計、平均列：一起比長短沒有意義 */ || !(mx > 0) || new Set(v).size < 2 || mx > 25 * Math.min(...v.filter(x => x > 0))) continue;   /* 差太多倍：小的只剩一個點，看起來像畫壞 */
          /* 編號、年份、1 2 3… 這種「不是量」的數字不畫長條，也不靠右 */ const hd = ((t.querySelectorAll('th')[j] || {}).textContent || ''); if (/\bid$|^id|編號|學號|序|代號|號碼|座號|年|日期|次數?序|第|角度|進位|^[xntk]$|時間|°/i.test(hd) || j === 0 && nc > 1 || cs.some(td => /^0\d/.test(td.textContent.trim())) || v.every((x, i) => x === v[0] + i) || v.every(x => x === 0 || x === 1)) {   /* 真值表的 0／1 也不是量：置中 */ cs.forEach(td => td.classList.remove('num')); continue; }
          bars.push(() => cs.forEach((td, i) => { const w = v[i] ? Math.max(3, v[i] / mx * 100).toFixed(1) : 0; td.style.setProperty('background-image', `linear-gradient(90deg, ${soft(c, .75)} ${w}%, ${soft(c, .13)} ${w}%)`, 'important'); td.style.setProperty('background-size', 'calc(100% - 40px) 3px', 'important'); td.style.setProperty('background-position', '20px calc(100% - 5px)', 'important'); td.style.setProperty('background-repeat', 'no-repeat', 'important'); })); }
        /* 數字下面的小長條：老師寫 bars:true 才畫。以前自動畫，學生不知道那條線是什麼意思，和重點的顏色混在一起（12/27 三位考生都看不懂） */ if (p.bars) bars.forEach(f => f()); } catch (e) { console.warn('table style', e); }
      return d; }; }

  /* ================= pie：比例（甜甜圈以外再兩種：百格圖、百分比長條） ================= */
  const pct = f => { const v = f * 100; return (v < 100 && v > 99 ? +Math.min(99.99, v).toFixed(v > 99.9 ? 2 : 1) : v >= 10 ? Math.round(v) : v >= 1 ? +v.toFixed(1) : v > 0 ? +v.toPrecision(2) : 0) + '%'; };
  const pickPie = (p, L) => { const s = STY(p); if (/waffle|grid|百格/.test(s)) return 'waffle'; if (/bar|stack|條/.test(s)) return 'bar100'; if (/pie|donut|圓/.test(s)) return null;
    if (!auto() || L.length < 2 || L.length > 5 || p.center) return null; return pickBy(L.map(it => it.label).join('|'), [null, 'waffle', 'bar100']); };
  const pieWaffle = (p, L, vals, tot) => {
    const sv = el('svg', {}), hl = new Set(arr(p.hl).map(Number)), d = 23, g = 8;
    const cnt = vals.map(v => v / tot * 100), fl = cnt.map(Math.floor); let rest = 100 - fl.reduce((a, b) => a + b, 0); cnt.map((c, i) => [c - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { fl[i]++; rest--; } });
    /* 進場順序：每一類先出圖例、再一口氣鋪滿它的格子（以前 100 格一格一格出，要兩秒多，圖例最後才出來） */
    const lx = 10 * (d + g) + 30; let k = 0; fl.forEach((n, i) => { const it = L[i], c = col(it.color, i), dim = hl.size && !hl.has(i), id = it.id || it.label, y = 30 + i * 56;
      el('rect', { x: lx + 4, y: y - 14, width: 16, height: 16, rx: 4, fill: c, 'data-k': 'wl:' + id }, sv);
      txt(sv, it.label, lx + 34, y + 1, { anchor: 'start', size: 21, weight: hl.has(i) ? 800 : 600, k: 'pl:' + id });
      txt(sv, pct(vals[i] / tot), lx + 34, y + 27, { anchor: 'start', size: 19, weight: 700, fill: hl.has(i) ? ACC : SUB, k: 'pv:' + id });
      const gg = el('g', { 'data-k': 'wf:' + id }, sv); for (let j = 0; j < n; j++, k++) { const r = Math.floor(k / 10), q = k % 10; el('rect', { x: q * (d + g), y: (9 - r) * (d + g), width: d, height: d, rx: 4, fill: dim ? soft(c, .4) : c }, gg); } });
    txt(sv, '一格 = 1%', 0, 10 * (d + g) + 22, { anchor: 'start', size: 16, fill: SUB, k: 'wfu' });
    return sv; };
  const pieBar = (p, L, vals, tot) => {
    const sv = el('svg', {}), hl = new Set(arr(p.hl).map(Number)), BW = Math.max(420, Math.min(760, AW() - 20)), H = 64; let x = 0;
    L.forEach((it, i) => { const f = vals[i] / tot, w = f * BW, c = col(it.color, i), id = it.id || it.label, dim = hl.size && !hl.has(i), up = i % 2 === 0;
      el('rect', { x: x + (i ? 1.5 : 0), y: 0, width: Math.max(1, w - (i ? 1.5 : 0)), height: H, rx: 4, fill: dim ? soft(c, .45) : c, 'data-k': 'pb:' + id, 'data-grow': 'x' }, sv);
      const cx = x + w / 2, inside = w > W(pct(f), 22) + 18;
      if (inside) txt(sv, pct(f), cx, H / 2 + 1, { size: 22, weight: 800, fill: '#fff', base: 'central', k: 'pv:' + id });
      const ly = up ? -18 : H + 34; el('line', { x1: cx, y1: up ? -4 : H + 4, x2: cx, y2: up ? -10 : H + 12, stroke: c, 'stroke-width': 2 }, sv);
      txt(sv, it.label + (inside ? '' : ' ' + pct(f)), Math.max(0, Math.min(BW, cx)), ly, { size: 20, weight: hl.has(i) ? 800 : 600, fill: hl.has(i) ? ACC : INK, k: 'pl:' + id, anchor: cx < 40 ? 'start' : cx > BW - 40 ? 'end' : 'middle' });
      x += w; });
    if (p.title) txt(sv, p.title, 0, -56, { anchor: 'start', size: 20, fill: SUB, k: 'pt' });
    return sv; };
  { const f0 = R.pie; R.pie = async p => { p = G.normP('pie', p || {}) || {}; const L = items(p.items); if (!L.length) return f0(p); const vals = L.map(it => Math.max(0, num(it.v != null ? it.v : it.value))), tot = vals.reduce((a, b) => a + b, 0); if (!(tot > 0)) return f0(p);
      const s = keep('pie', p, String(L[0].label), () => pickPie(p, L)); try { if (s === 'waffle') return pieWaffle(p, L, vals, tot); if (s === 'bar100') return pieBar(p, L, vals, tot); } catch (e) { console.warn('pie style', s, e); }
      return f0(p); }; }

  /* ================= timeline：時間軸（第七批） =================
     根因：原本只有一種「一上一下」橫線；事件一多就變成一條細長直線，每張歷史圖都一樣。
     zig：平板直式時事件卡左右交錯排在中線兩側（像年表牆），一張卡一個事件，字不擠；
     ribbon：事件 ≤6 個且多數有年份時，畫成一條分段色帶（每段一個時期），年份寫在色帶裡、事件卡掛在下面。 */
  const tlId = (it, i) => it.id || it.label || i;
  const pickTimeline = (p, L) => {
    const s = STY(p); if (/zig|alt|交錯|牆/.test(s)) return 'zig'; if (/ribbon|band|era|色帶|時期/.test(s)) return 'ribbon'; if (/plain|classic/.test(s)) return null;
    if (!auto()) return null; const n = L.length; if (n < 3) return null;
    const gap = Math.max(130, Math.min(220, (AW() - 40) / Math.max(1, Math.ceil(n / 2) + .5))), vert = n * gap / 2 > AW() * 1.05 || String(p.dir || '') === 'col';
    if (vert) return AW() >= 700 && n <= 14 ? 'zig' : null;
    if (n <= 6 && L.filter(it => it.t != null && String(it.t).trim()).length >= n * .6 && (AW() - 20) / n >= 120) return pickBy(String(L[0].label), [null, 'ribbon']);
    return null; };
  const tlZig = (p, L, cur) => {
    const n = L.length, cw = Math.max(170, Math.min(320, (AW() * .78 - 70) / 2, Math.max(...L.map(it => Math.max(W(it.label, 21), Math.min(W(it.note || '', 17), 260)))) + 54)), sv = el('svg', {}); let y = 0; const rows = [];
    /* 卡片寬鬆排太高（事件多）：改精簡卡＝年份和事件同一行、補充一行，左右交錯每格只往下 40（同側兩張相隔 80，不會疊） */
    const full = L.map(it => { const ls = wrap(String(it.label || ''), 21, cw - 30).slice(0, 3), nt = it.note ? wrap(String(it.note), 17, cw - 30).slice(0, 2) : []; return { ls, nt, h: 22 + (it.t != null ? 30 : 0) + ls.length * 27 + nt.length * 23 + 8 }; });
    const tall = full.reduce((a, r, i) => a + (i < n - 1 ? Math.max(r.h * .62, 70) : r.h), 0) > 620;
    L.forEach((it, i) => { if (!tall) { rows.push({ y, ...full[i] }); y += Math.max(full[i].h * .62, 70); return; }
      const head = (it.t != null ? it.t + '  ' : '') + String(it.label || ''), nt = it.note ? wrap(String(it.note), 17, cw - 30).slice(0, 1) : [];
      rows.push({ y, ls: [head], nt, h: nt.length ? 70 : 48, cmp: 1 }); y += 41; });
    const end = rows[n - 1].y + rows[n - 1].h;
    el('line', { x1: 0, y1: -14, x2: 0, y2: end + 10, stroke: LINE, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'data-k': 'tl:ax' }, sv);
    L.forEach((it, i) => { const { y: y0, h, ls, nt, cmp } = rows[i], left = i % 2 === 0, c = i === cur ? ACC : col(it.color, i), id = tlId(it, i), g = el('g', { 'data-k': 'tl:' + id }, sv), cy = y0 + (cmp ? 24 : 26), bx = left ? -36 - cw : 36;
      el('line', { x1: left ? -12 : 12, y1: cy, x2: left ? -36 : 36, y2: cy, stroke: soft(c, .6), 'stroke-width': 2 }, g);
      el('circle', { cx: 0, cy, r: i === cur ? 11 : 8, fill: c, stroke: '#fff', 'stroke-width': 3 }, g);
      el('rect', { x: bx, y: y0, width: cw, height: h, rx: 14, fill: i === cur ? soft(ACC, .1) : '#fff', stroke: i === cur ? ACC : soft(c, .45), 'stroke-width': i === cur ? 2.4 : 1.5 }, g);
      const tx = bx + (left ? cw - 22 : 22), an = left ? 'end' : 'start';
      if (cmp) { const t0 = it.t != null ? String(it.t) : '', lb = String(it.label || ''), fs = W(ls[0], 20) > cw - 34 ? 17 : 20;
        if (t0) { txt(g, left ? lb : t0, left ? tx - W(t0 + '  ', fs) : tx, y0 + 31, { anchor: an, size: fs, weight: left ? (i === cur ? 800 : 600) : 800, fill: left ? INK : c }); txt(g, left ? t0 : lb, left ? tx : tx + W(t0 + '  ', fs), y0 + 31, { anchor: an, size: fs, weight: left ? 800 : (i === cur ? 800 : 600), fill: left ? c : INK }); }
        else txt(g, lb, tx, y0 + 31, { anchor: an, size: fs, weight: i === cur ? 800 : 600, fill: INK });
        nt.forEach(s2 => txt(g, s2, tx, y0 + 55, { anchor: an, size: 17, fill: SUB })); }
      else { let ty = y0 + 30;
        if (it.t != null) { txt(g, it.t, tx, ty, { anchor: an, size: 21, weight: 800, fill: c }); ty += 30; }
        ls.forEach((s2, j) => txt(g, s2, tx, ty + j * 27, { anchor: an, size: 21, weight: i === cur ? 700 : 600, fill: INK })); ty += ls.length * 27;
        nt.forEach((s2, j) => txt(g, s2, tx, ty + j * 23, { anchor: an, size: 17, fill: SUB })); }
      if (i === cur) pulse(live(sv, 'tl' + id), 0, cy, 11); });
    if (p.title) txt(sv, p.title, 0, -34, { size: 21, weight: 700, fill: SUB, k: 'tlt' });
    return sv; };
  const tlRibbon = (p, L, cur) => {
    const n = L.length, sw = Math.max(120, Math.min(220, (AW() - 20) / n)), H = 46, sv = el('svg', {}), am = marker(sv, '#b5b5bd');
    el('line', { x1: n * sw + 4, y1: H / 2, x2: n * sw + 30, y2: H / 2, stroke: '#b5b5bd', 'stroke-width': 3, 'marker-end': am, 'data-k': 'tl:ax' }, sv);
    L.forEach((it, i) => { const c = col(it.color, i), id = tlId(it, i), x = i * sw, g = el('g', { 'data-k': 'tl:' + id }, sv), now = i === cur, dim = cur >= 0 && !now;
      el('path', { d: `M${x + (i ? 0 : 10)},0 H${x + sw - 2} l12,${H / 2} l-12,${H / 2} H${x + (i ? 0 : 10)} ${i ? `l12,${-H / 2} z` : `a10,10 0 0 1 -10,-10 V10 a10,10 0 0 1 10,-10 z`}`, fill: now ? soft(ACC, .12) : soft(c, dim ? .02 : .06), stroke: now ? ACC : soft(c, dim ? .35 : .55), 'stroke-width': now ? 1.9 : 1.3, 'stroke-linejoin': 'round' }, g);
      const tt = it.t != null ? String(it.t) : String(i + 1); txt(g, tt, x + sw / 2 + 6, H / 2 + 1, { size: W(tt, 21) > sw - 30 ? 17 : 21, weight: 700, fill: now ? ACC : c, base: 'central' });
      const ls = wrap(String(it.label || ''), 20, sw - 18).slice(0, 3), nt = it.note ? wrap(String(it.note), 17, sw - 18).slice(0, 2) : [];
      el('line', { x1: x + sw / 2 + 6, y1: H + 4, x2: x + sw / 2 + 6, y2: H + 20, stroke: soft(c, .7), 'stroke-width': 2 }, g);
      ls.forEach((s2, j) => txt(g, s2, x + sw / 2 + 6, H + 46 + j * 26, { size: 20, weight: now ? 800 : 600, fill: now ? ACC : INK }));
      nt.forEach((s2, j) => txt(g, s2, x + sw / 2 + 6, H + 46 + ls.length * 26 + j * 22, { size: 17, fill: SUB }));
 });
    if (p.title) txt(sv, p.title, 0, -22, { anchor: 'start', size: 20, fill: SUB, k: 'tlt' });
    return sv; };
  /* side：旁邊有大圖時用。一個事件一列，年份靠右對齊在線左邊、事件在右邊，窄欄裡字也夠大 */
  const tlSide = (p, L, cur) => {
    const sv = el('svg', {}), tw = Math.max(0, ...L.map(it => it.t != null ? W(String(it.t), 21) : 0)), lab = L.map(it => wrap(String(it.label || ''), 22, 210).slice(0, 3)); let y = 0; const ys = [];
    lab.forEach((ls, i) => { ys.push(y); y += ls.length * 27 + (L[i].note ? 24 : 0) + 22; });
    el('line', { x1: 0, y1: -14, x2: 0, y2: y - 14, stroke: LINE, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'data-k': 'tl:ax' }, sv);
    L.forEach((it, i) => { const c = i === cur ? ACC : col(it.color, 0), id = tlId(it, i), g = el('g', { 'data-k': 'tl:' + id }, sv), y0 = ys[i];
      el('circle', { cx: 0, cy: y0 + 6, r: i === cur ? 10 : 7, fill: c, stroke: '#fff', 'stroke-width': 3 }, g);
      if (it.t != null) txt(g, it.t, -20, y0 + 13, { anchor: 'end', size: 21, weight: 800, fill: c });
      lab[i].forEach((s2, j) => txt(g, s2, 20, y0 + 13 + j * 27, { anchor: 'start', size: 22, weight: i === cur ? 800 : 600, fill: INK }));
      if (it.note) txt(g, wrap(String(it.note), 17, 210)[0], 20, y0 + 11 + lab[i].length * 27, { anchor: 'start', size: 17, fill: SUB });
      if (i === cur) pulse(live(sv, 'tl' + id), 0, y0 + 6, 10); });
    if (p.title) wrap(String(p.title), 21, 240).slice(0, 2).reverse().forEach((s2, j) => txt(sv, s2, -tw - 20, -38 - j * 26, { anchor: 'start', size: 21, weight: 700, k: 'tlt' + (j || '') }));
    return sv; };
  { const f0 = R.timeline; if (f0) R.timeline = async p => { p = p || {};
      /* 年份寫在 year、date、time、when 或寫在事件前面都算：以前直排（縮到旁邊）的那一種只認 t，縮過去年份就不見了（12/26） */
      const L = items(p.items || p.events).map(it => { if (it.t != null && it.label !== String(it.t)) return it; const y = [it.year, it.date, it.time, it.when, it.period, it.t].find(v => v != null && typeof v !== 'object'), nm = [it.event, it.text, it.title, it.name, it.what, it.label].find(v => v != null && String(v) !== String(y)); if (y != null && nm != null) return { ...it, t: y, label: String(nm) }; const m = String(it.label || '').match(/^\s*((?:西元)?前?\s*\d{1,4}(?:\s*[-–~～]\s*\d{1,4})?\s*(?:年代|世紀|年)?)\s*[:：,，]?\s+(\D.*)$/); return y == null && m ? { ...it, t: m[1], label: m[2] } : it; });
      if (!L.length) return f0(p); const cur = p.hl == null ? -1 : num(p.hl); if (p._side || L.length >= 7 && AW() < 1250 && L.some(it => W(String(it.label || ''), 20) > (AW() - 60) / L.length * 1.6)) return tlSide(p, L, cur);
      const s = keep('timeline', p, String(L[0].t ?? L[0].label ?? ''), () => pickTimeline(p, L)); try { if (s === 'zig' && AW() >= 600) return tlZig(p, L, cur); if (s === 'ribbon' && (AW() - 20) / L.length >= 120) return tlRibbon(p, L, cur); } catch (e) { console.warn('timeline style', s, e); }
      return f0(p); }; }

  /* ================= tree：心智圖（第七批） =================
     根因：概念分類（「三種岩石，各有…」）也被畫成由上往下的樹，葉子一多就橫向擠爆、手機要縮小。
     mind：根在中間、分支放射排一圈、子項接在分支外側。只用在「概念分類」：兩層以內、根下 3～8 支、沒有邊上文字、沒有空節點、
     不是短字（二元樹、決策樹、資料結構維持原本的樹）。 */
  const pickTree = (p, root) => {
    const s = STY(p); if (/mind|radial|放射|心智/.test(s)) return 'mind'; if (!auto() || /plain|classic|tree|樹/.test(s) || p.dir === 'LR') return null;
    const K = (root && root.children) || []; if (K.length < 3 || K.length > 8) return null;
    let bad = false, leaves = 0; K.forEach(k => { if (k == null || typeof k !== 'object') { if (k == null) bad = true; leaves++; return; } if (k.edge != null && k.edge !== '') bad = true; (k.children || []).forEach(g => { if (g == null || (typeof g === 'object' && ((g.children || []).length || (g.edge != null && g.edge !== '')))) bad = true; leaves++; }); if (!(k.children || []).length) leaves++; });
    if (bad) return null; const lab = n => String(n == null ? '' : typeof n === 'object' ? (n.label != null ? n.label : n.t != null ? n.t : n.text != null ? n.text : n.name || '') : n);
    if (K.filter(k => [...lab(k)].length <= 3 && /^[\w\d.+\-]+$/.test(lab(k))).length >= K.length * .6) return null;   /* 數字／代號節點＝資料結構樹 */
    return leaves >= 5 || K.length >= 4 ? 'mind' : null; };
  const treeMind = (p, root) => {
    const lab = n => String(n == null ? '' : typeof n === 'object' ? (n.label != null ? n.label : n.t != null ? n.t : n.text != null ? n.text : n.name || '') : n);
    const K = (root.children || []).map((k, i) => ({ n: k, l: lab(k), key: (k && k.id) || 'r.' + i, kids: ((k && k.children) || []).map((g, j) => ({ l: lab(g), key: (g && g.id) || 'r.' + i + '.' + j, hl: g && g.hl })), hl: k && k.hl }));
    const m = K.length, sv = el('svg', {}), maxK = Math.max(1, ...K.map(k => k.kids.length)), small = AW() < 700;
    const R1 = small ? 150 : 190 + Math.max(0, m - 5) * 12, R2 = R1 + (small ? 120 : 150), rootL = wrap(lab(root), 24, 150).slice(0, 2), rr = Math.max(62, Math.min(84, Math.max(...rootL.map(s2 => W(s2, 24))) / 2 + 22));
    const HL = { hot: '#e0662b', ok: '#2e9d55', key: '#2f6fd6' };
    K.forEach((k, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / m, c = HL[k.hl] || col(k.n && k.n.color, i), cx = Math.cos(a) * R1, cy = Math.sin(a) * R1 * .78, kl = wrap(k.l, 21, 150).slice(0, 2), bw = Math.max(96, Math.min(170, Math.max(...kl.map(s2 => W(s2, 21))) + 30)), bh = 26 + kl.length * 25;
      const e = el('g', { 'data-k': 'te:' + (root.id || 'r') + '>' + k.key }, sv); el('path', { d: `M${Math.cos(a) * rr * .9},${Math.sin(a) * rr * .9 * .78} Q${Math.cos(a) * R1 * .55 + Math.cos(a + 1.2) * 14},${Math.sin(a) * R1 * .55 * .78 + Math.sin(a + 1.2) * 14} ${cx},${cy}`, fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linecap': 'round', opacity: .6 }, e);
      const spread = Math.min(2 * Math.PI / m * .8, .34 * Math.max(1, k.kids.length - 1) + .001), kk = k.kids.length;
      k.kids.forEach((g, j) => { const b = a + (kk > 1 ? (j / (kk - 1) - .5) * spread : 0), gx = Math.cos(b) * R2, gy = Math.sin(b) * R2 * .78 + (kk > 3 ? (j % 2 ? 14 : -14) : 0), gl = wrap(g.l, 19, 150).slice(0, 2), right = Math.cos(b) > .25, lefty = Math.cos(b) < -.25, an = right ? 'start' : lefty ? 'end' : 'middle';
        const ge = el('g', { 'data-k': 'te:' + k.key + '>' + g.key }, sv); el('path', { d: `M${cx + Math.cos(b) * bw * .45},${cy + Math.sin(b) * bh * .5} L${gx - (right ? 8 : lefty ? -8 : 0)},${gy - (an === 'middle' ? (Math.sin(b) > 0 ? 18 : -10) : 0)}`, stroke: soft(c, .7), 'stroke-width': 2, fill: 'none' }, ge);
        const gn = el('g', { 'data-k': 'tn:' + g.key }, sv); el('circle', { cx: gx - (right ? 8 : lefty ? -8 : 0), cy: gy - (an === 'middle' ? (Math.sin(b) > 0 ? 18 : -10) : 0), r: 4.5, fill: c }, gn);
        gl.forEach((s2, q) => txt(gn, s2, gx + (right ? 2 : lefty ? -2 : 0), gy + 7 + (an === 'middle' && Math.sin(b) > 0 ? 6 : an === 'middle' ? -20 : 0) + (q - (gl.length - 1) / 2) * 24, { anchor: an, size: 19, weight: HL[g.hl] ? 800 : 500, fill: HL[g.hl] || INK })); });
      const kn = el('g', { 'data-k': 'tn:' + k.key }, sv); el('rect', { x: cx - bw / 2, y: cy - bh / 2, width: bw, height: bh, rx: bh / 2, fill: soft(c, .05), stroke: HL[k.hl] ? c : soft(c, .6), 'stroke-width': HL[k.hl] ? 2.2 : 1.4 }, kn);
      kl.forEach((s2, q) => txt(kn, s2, cx, cy + 8 + (q - (kl.length - 1) / 2) * 25, { size: 21, weight: 700, fill: INK })); });
    const rn = el('g', { 'data-k': 'tn:' + (root.id || 'r') }, sv); el('circle', { cx: 0, cy: 0, r: rr, fill: soft(ACC, .1), stroke: ACC, 'stroke-width': 1.9 }, rn);
    rootL.forEach((s2, q) => txt(rn, s2, 0, 9 + (q - (rootL.length - 1) / 2) * 28, { size: 24, weight: 700, fill: INK }));
    return sv; };
  { const f0 = R.tree; if (f0) R.tree = async p => { p = p || {}; let root = p.root; if (root == null || typeof root !== 'object') root = { label: String(root == null ? (p.title || p.label || '') : root), children: p.children || p.items || [] };
      const s = keep('tree', p, String(root.label || root.t || root.text || root.name || ''), () => pickTree(p, root)); const nk = (root.children || []).filter(k => k != null).length; if (s === 'mind' && nk >= 2 && nk <= 10) { root = { ...root, children: root.children.filter(k => k != null).map(k => k && typeof k === 'object' && Array.isArray(k.children) ? { ...k, children: k.children.filter(g => g != null) } : k) }; try { return treeMind(p, root); } catch (e) { console.warn('tree mind', e); } }
      return f0(p); }; }

  /* ================= venn：文氏圖（第八批） =================
     根因：只有一種「圓疊圓、字寫在圓裡」；項目一多或字一長，字就擠出圓外、和中間的共同項疊在一起，只好整張縮小。
     cols：兩個集合、項目多或字長 → 上面兩個小圓交疊當標頭，下面三欄「只有 A｜兩者都有｜只有 B」逐項列出（字不會擠出圓）。
     nest：包含關係（自然數⊂整數⊂有理數…）→ 由外到內的同心橢圓，每一圈寫名字與例子；sets 由外到內，最多 6 層。 */
  const sa = v => arr(v).filter(t => t != null && String(t).trim()).map(String);
  const pickVenn = (p, S, both) => {
    const s = STY(p); if (/nest|euler|包含|子集/.test(s)) return 'nest'; if (/col|list|table|欄/.test(s)) return 'cols'; if (/plain|classic|circle/.test(s)) return null;
    if (!auto()) return null;
    if (p.nested || p.subset || /包含|⊂|⊃|⊆|⊇|子集|真子集|subset/i.test(String(p.title || '') + ' ' + String(p.relation || ''))) return S.length >= 2 && S.length <= 6 ? 'nest' : null;
    if (S.length !== 2) return null; const own = S.map(x => sa(x.items)), all = own.flat().concat(both);
    return Math.max(...own.map(o => o.length), both.length) >= 5 || all.some(t => W(t, 23) > 170) ? 'cols' : null; };
  const vennCols = (p, S, both, hl) => {
    const sv = el('svg', {}), cw = Math.max(180, Math.min(260, (AW() * .8 - 40) / 3)), gap = 20, X = [0, cw + gap, 2 * (cw + gap)], C = S.map((x, i) => col(x.color, i)), r = 48, mid = X[1] + cw / 2;
    S.forEach((x, i) => { const hot = hl.includes(String(i)) || hl.includes(x.label), cx = mid + (i ? 1 : -1) * r * .62, id = x.id || x.label || i;
      el('circle', { cx, cy: 0, r, fill: C[i], 'fill-opacity': hot ? .3 : .16, stroke: C[i], 'stroke-width': hot ? 4 : 2.5, 'data-k': 'vs:' + id }, sv);
      txt(sv, x.label || '', i ? X[2] + cw / 2 : X[0] + cw / 2, 8, { size: 25, weight: 800, fill: C[i], k: 'vl:' + id });
      el('path', { d: i ? `M${X[2] + cw / 2 - W(x.label || '', 25) / 2 - 10},0 H${cx + r + 6}` : `M${X[0] + cw / 2 + W(x.label || '', 25) / 2 + 10},0 H${cx - r - 6}`, stroke: soft(C[i], .5), 'stroke-width': 2, 'stroke-dasharray': '4 4' }, sv); });
    const heads = ['只有' + (S[0].label || 'A'), '兩者都有', '只有' + (S[1].label || 'B')], cols = [sa(S[0].items), both, sa(S[1].items)], cc = [C[0], INK, C[1]];
    let maxH = 0; const rows = cols.map(L => L.map(t => wrap(t, 21, cw - 28).slice(0, 3)));
    rows.forEach((R2, k) => { let y = 92; R2.forEach(ls => { y += ls.length * 26 + 22; }); maxH = Math.max(maxH, y); });
    rows.forEach((R2, k) => { const x = X[k], c = cc[k];
      el('rect', { x, y: 66, width: cw, height: maxH - 50, rx: 16, fill: k === 1 ? '#f3f3f6' : soft(c, .07), stroke: k === 1 ? '#dcdce2' : soft(c, .35), 'stroke-width': 1.4, 'data-k': 'vcol' + k }, sv);
      txt(sv, heads[k], x + cw / 2, 96, { size: 18, weight: 700, fill: k === 1 ? SUB : c, k: 'vch' + k });
      let y = 112; R2.forEach((ls, j) => { const t = cols[k][j], h = ls.length * 26 + 12, hot = hl.includes(t);
        el('rect', { x: x + 12, y, width: cw - 24, height: h, rx: h / 2 > 20 ? 14 : h / 2, fill: hot ? ACC : '#fff', stroke: k === 1 ? '#cfcfd6' : soft(c, .45), 'stroke-width': 1.2, 'data-k': (k === 1 ? 'vbb:' : 'vib:' + (k ? 1 : 0) + ':') + t }, sv);
        ls.forEach((q, m) => txt(sv, q, x + cw / 2, y + 25 + m * 26, { size: 21, weight: k === 1 ? 700 : 500, fill: hot ? '#fff' : INK, k: (k === 1 ? 'vb:' + t : 'vi:' + (k ? 1 : 0) + ':' + t) + (m ? '~' + m : '') }));
        y += h + 10; }); });
    if (p.title) txt(sv, p.title, 0, -62, { anchor: 'start', size: 20, fill: SUB, k: 'vt' });
    return sv; };
  const vennNest = (p, S, hl) => {
    /* 同心橢圓：底部稍微錯開（不全擠在同一條線上）；每一圈的名字和例子寫在「這圈有、裡面那圈沒有」的上方帶狀區，兩行 */
    const n = Math.min(6, S.length), sv = el('svg', {}), RX = Math.max(236, Math.min(420, AW() * .42)), step = Math.min(66, (RX - 100) / n), G2 = [];
    for (let i = 0; i < n; i++) { const rx = RX - i * step * 1.3, h = rx * .6, bot = -i * step * .22; G2.push({ rx, h, cy: bot - h, top: bot - 2 * h }); }
    for (let i = 0; i < n; i++) { const x = S[i], c = col(x.color, i), { rx, h, cy, top } = G2[i], id = x.id || x.label || i, hot = hl.includes(String(i)) || hl.includes(x.label), last = i === n - 1;
      el('ellipse', { cx: 0, cy, rx, ry: h, fill: c, 'fill-opacity': hot ? .26 : .08 + i * .02, stroke: c, 'stroke-width': hot ? 4 : 2.2, 'data-k': 'vs:' + id }, sv);
      const ex = sa(x.items).slice(0, 4), band = last ? 0 : G2[i + 1].top - top;
      if (last) { txt(sv, x.label || '', 0, ex.length ? cy - 4 : cy + 9, { size: 27, weight: 800, fill: c, k: 'vl:' + id }); if (ex.length) txt(sv, ex.join('、'), 0, cy + 26, { size: 18, fill: SUB, k: 'vi:' + i }); continue; }
      const two = ex.length && band >= 52, ly = top + (two ? band * .42 : band * .5 + 8);
      txt(sv, String(x.label || '') + (ex.length && !two ? '  ' + ex.slice(0, 2).join('、') : ''), 0, ly, { size: 23, weight: 800, fill: c, k: 'vl:' + id });
      if (two) txt(sv, '例：' + ex.join('、'), 0, ly + Math.min(24, band * .42), { size: 17, fill: SUB, k: 'vi:' + i }); }
    if (p.title) txt(sv, p.title, -RX, G2[0].top - 18, { anchor: 'start', size: 20, fill: SUB, k: 'vt' });
    return sv; };
  { const f0 = R.venn; if (f0) R.venn = async p => { p = p || {}; const S = items(p.sets); if (S.length < 2) return f0(p); if (p.both == null && p.common == null) { const m = p.center ?? p.overlap ?? p.intersection ?? p.shared ?? p.middle ?? p.inter; if (m != null && typeof m !== 'object' || Array.isArray(m)) p = { ...p, both: m }; }   /* 中間共同的部分：名字換個寫法也要讀到 */ const both = sa(p.both || p.common), hl = arr(p.hl).map(String);
      const s = keep('venn', p, String(S[0].label || ''), () => pickVenn(p, S, both)); try { if (s === 'cols' && S.length === 2) return vennCols(p, S, both, hl); if (s === 'nest') return vennNest(p, S, hl); } catch (e) { console.warn('venn style', s, e); }
      return f0(p); }; }
})();
