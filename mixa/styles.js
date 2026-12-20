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
  const YEAR_RE = /^\s*((?:西元前|公元前|前)?\s*\d{1,4}\s*(?:年代|年|世紀)?|\d{1,4}\s*(?:BC|AD|BCE|CE)|[一二三四五六七八九十百千]+\s*世紀)/i;
  const stState = (i, cur) => i < cur ? 'done' : i === cur ? 'now' : 'todo';
  const pickSteps = (p, L) => {
    const s = STY(p); if (/chev|arrow|箭/.test(s)) return 'chevron'; if (/card|tile|grid|卡/.test(s)) return 'cards'; if (/stair|level|階/.test(s)) return 'stair'; if (/cycle|loop|ring|循環/.test(s)) return 'cycle'; if (/time|年/.test(s)) return 'timeline'; if (/snake|zig|蛇|跑道/.test(s)) return 'snake'; if (/row|line/.test(s)) return 'line'; if (/col/.test(s) || String(p.dir || '') === 'col') return 'col';
    if (!auto() || String(p.dir || '') === 'row') return null;
    const n = L.length, labs = L.map(it => String(it.label || '')), all = labs.join(' ') + ' ' + (p.title || '') + ' ' + L.map(it => it.note || '').join(' ');
    if (n >= 3 && n <= 8 && (p.cycle || p.loop || (/循環|週期|周期|cycle|回到(第一|起點|開頭|步驟 ?1)|重複/.test(all) || /回到|再回|又變回|重新開始/.test(labs[n - 1])))) return 'cycle';
    if (n >= 3 && (L.filter(it => it.year != null || it.date != null || it.when != null || it.time != null).length >= n / 2 || labs.filter(l => YEAR_RE.test(l)).length >= Math.max(2, n * .6))) return 'timeline';
    if (n >= 3 && n <= 6 && /層|等級|級|階|進階|入門|初級|中級|高級|level|stage|金字塔/i.test(all)) return 'stair';
    const maxW = Math.max(...labs.map(l => W(l, 22)));
    const opts = ['line'];
    if (n >= 2 && n <= 5 && maxW <= 190 && !L.some(it => it.note) && n * Math.max(150, maxW + 64) <= AW()) opts.push('chevron');
    if (n >= 3 && n <= 6 && L.some(it => it.note)) opts.push('cards');
    if (n >= 6 && n <= 12 && maxW <= 200 && !L.some(it => it.note)) { opts.length = 0; opts.push('snake', 'line', 'snake'); }   /* 六步以上、字短：直的一長串要捲，改蛇形兩三排 */
    return pickBy(labs[0], opts);
  };
  const stepsChevron = (p, L, cur) => {
    if (L.length * 140 > AW()) return null;   /* 舞台太窄（手機）排不下一排箭頭：改用原本直的 */
    const sv = el('svg', {}), H = 76, tip = 22, n = L.length;
    let cw = Math.max(150, Math.min(250, Math.max(...L.map(it => W(it.label, 22))) + 64)); if (cw * n > AW()) cw = Math.max(120, AW() / n);
    L.forEach((it, i) => { const st = stState(i, cur), id = it.id || i, x = i * (cw - 6), g = el('g', { 'data-k': 'st:' + id }, sv);
      const first = i === 0, d = `M${x},0 H${x + cw - tip} L${x + cw},${H / 2} L${x + cw - tip},${H} H${x} ${first ? '' : `L${x + tip},${H / 2} `}Z`;
      const c = col(it.color, 0);
      el('path', { d, fill: st === 'now' ? ACC : st === 'done' ? DONE : soft(c, .16), stroke: st === 'now' ? ACC : st === 'done' ? '#d4d4da' : soft(c, .45), 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, g);
      const tx = x + (first ? 0 : tip / 2) + (cw - tip) / 2 + 2;
      const ls = wrap(it.label, 21, cw - tip * 2 - 6).slice(0, 2);
      txt(g, st === 'done' ? '✓' : String(i + 1), tx, 19, { size: 17, weight: 700, fill: st === 'now' ? '#fff' : st === 'done' ? DONE_T : col(it.color, 0) });
      ls.forEach((s, j) => txt(g, s, tx, H / 2 + 12 + (j - (ls.length - 1) / 2) * 24, { size: 21, weight: st === 'now' ? 700 : 600, fill: st === 'now' ? '#fff' : st === 'done' ? DONE_T : INK }));
      if (st === 'now') { const lv = live(sv, 'st' + id); const r0 = el('path', { d, fill: 'none', stroke: ACC, 'stroke-width': 3, opacity: 0 }, lv); el('animate', { attributeName: 'opacity', values: '.6;0', dur: '1.8s', repeatCount: 'indefinite' }, r0); el('animate', { attributeName: 'stroke-width', values: '2;12', dur: '1.8s', repeatCount: 'indefinite' }, r0); } });
    if (p.title) txt(sv, p.title, 0, -22, { anchor: 'start', size: 20, fill: SUB, k: 'stt' });
    return sv;
  };
  const stepsCards = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length, cols = n <= 3 ? n : n === 4 ? 2 : 3, gap = 22;
    const cw = Math.max(200, Math.min(290, (AW() - gap * (cols - 1)) / cols)), lw = cw - 40;
    const blocks = L.map(it => ({ l: wrap(it.label, 22, lw - 44), nt: it.note ? wrap(it.note, 18, lw) : [] }));
    const rows = Math.ceil(n / cols), rh = [...Array(rows)].map((_, r) => Math.max(...blocks.slice(r * cols, r * cols + cols).map(b => 58 + b.l.length * 28 + (b.nt.length ? 10 + b.nt.length * 24 : 0) + 14)));
    let y = 0; const ys = rh.map(h => { const a = y; y += h + gap; return a; });
    L.forEach((it, i) => { const st = stState(i, cur), id = it.id || i, r = Math.floor(i / cols), x = (i % cols) * (cw + gap), y0 = ys[r], h = rh[r], c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
      el('rect', { x, y: y0, width: cw, height: h, rx: 16, fill: st === 'done' ? '#f4f4f6' : st === 'now' ? soft(ACC, .12) : '#fff', stroke: st === 'now' ? ACC : st === 'done' ? '#dcdce2' : soft(c, .55), 'stroke-width': st === 'now' ? 3 : 1.6 }, g);
      el('rect', { x, y: y0, width: 8, height: h, rx: 4, fill: st === 'now' ? ACC : st === 'done' ? '#cfcfd6' : c }, g);
      el('circle', { cx: x + 40, cy: y0 + 36, r: 19, fill: st === 'now' ? ACC : st === 'done' ? DONE : c }, g);
      txt(g, st === 'done' ? '✓' : i + 1, x + 40, y0 + 37, { size: 20, weight: 800, base: 'central', fill: st === 'done' ? DONE_T : '#fff' });
      blocks[i].l.forEach((s, j) => txt(g, s, x + 70, y0 + 44 + j * 28, { anchor: 'start', size: 22, weight: 700, fill: st === 'done' ? DONE_T : INK }));
      blocks[i].nt.forEach((s, j) => txt(g, s, x + 24, y0 + 58 + blocks[i].l.length * 28 + 6 + j * 24, { anchor: 'start', size: 18, fill: SUB }));
      if (st === 'now') pulse(live(sv, 'st' + id), x + 40, y0 + 36, 19); });
    if (p.title) txt(sv, p.title, 0, -20, { anchor: 'start', size: 20, fill: SUB, k: 'stt' });
    return sv;
  };
  const stepsStair = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length, cw = Math.max(130, Math.min(200, (AW() - 20) / n)), base = 70 + n * 52, stepH = 52;
    L.forEach((it, i) => { const st = stState(i, cur), id = it.id || i, x = i * cw, h = 70 + i * stepH, y = base - h, c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
      el('rect', { x, y, width: cw - 8, height: h, rx: 10, fill: st === 'done' ? DONE : st === 'now' ? ACC : soft(c, .22 + i * .06), stroke: st === 'now' ? ACC : soft(c, .6), 'stroke-width': 1.5, 'data-grow': 'y' }, g);
      txt(g, st === 'done' ? '✓' : i + 1, x + (cw - 8) / 2, y + 34, { size: 26, weight: 800, fill: st === 'now' ? '#fff' : st === 'done' ? DONE_T : c });
      const ls = wrap(it.label, 20, cw - 14); ls.forEach((s, j) => txt(g, s, x + (cw - 8) / 2, y - 14 - (ls.length - 1 - j) * 25, { size: 20, weight: st === 'now' ? 800 : 600, fill: st === 'done' ? DONE_T : INK }));
      if (it.note) wrap(it.note, 17, cw - 22).slice(0, 3).forEach((s, j) => txt(g, s, x + (cw - 8) / 2, y + 64 + j * 22, { size: 17, fill: st === 'now' ? '#fff' : SUB })); });
    const am = marker(sv, '#a5a5ad'); el('path', { d: `M10,${base + 22} L${n * cw - 18},${base + 22}`, stroke: '#a5a5ad', 'stroke-width': 2.5, 'marker-end': am, 'data-k': 'st:ax' }, sv);
    if (p.title) txt(sv, p.title, 0, base - 70 - (n - 1) * stepH - 70, { anchor: 'start', size: 20, fill: SUB, k: 'stt' });
    return sv;
  };
  const stepsCycle = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length, maxW = Math.max(...L.map(it => Math.min(W(it.label, 21), 170))) + 34;
    const Rr = Math.max(150, Math.min(240, (maxW + 30) * n / (2 * Math.PI) + 40)), rx = Math.max(100, Math.min(Rr * 1.25, (AW() - maxW) / 2 - 50)), ry = AW() < 700 ? Math.max(Rr, 170) : Math.max(Rr * .92, rx * .8), am = marker(sv, '#8f8f99');   /* 手機窄：橢圓不比舞台寬（以前左右兩格被切掉） */
    const pos = L.map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [rx * Math.cos(a), ry * Math.sin(a), a]; });
    const bw = maxW, bh = 58;
    const arc = i => { const [x0, y0] = pos[i], [x1, y1] = pos[(i + 1) % n];   /* 一站、一段箭頭依序出現（以前四段弧線先全部畫好、空等站名） */
      const am2 = (pos[i][2] + (i === n - 1 ? pos[0][2] + 2 * Math.PI : pos[i + 1][2])) / 2, mx = rx * 1.1 * Math.cos(am2), my = ry * 1.1 * Math.sin(am2);
      const sh = (x, y, tx, ty) => { const dx = tx - x, dy = ty - y, L0 = Math.hypot(dx, dy) || 1, t = Math.min(bw / 2 / Math.abs(dx / L0 || 1e-9), bh / 2 / Math.abs(dy / L0 || 1e-9)) + 8; return [x + dx / L0 * t, y + dy / L0 * t]; };
      const [ax, ay] = sh(x0, y0, mx, my), [bx, by] = sh(x1, y1, mx, my);
      el('path', { d: `M${ax},${ay} Q${2 * mx - (ax + bx) / 2},${2 * my - (ay + by) / 2} ${bx},${by}`, fill: 'none', stroke: '#8f8f99', 'stroke-width': 2.5, 'marker-end': am, 'data-k': 'sa:' + i }, sv); };
    L.forEach((it, i) => { const st = stState(i, cur), id = it.id || i, [x, y] = pos[i], c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
      const ls = wrap(it.label, 21, bw - 20).slice(0, 2), h = bh + (ls.length - 1) * 24;
      el('rect', { x: x - bw / 2, y: y - h / 2, width: bw, height: h, rx: h / 2, fill: st === 'now' ? ACC : st === 'done' ? DONE : soft(c, .14), stroke: st === 'now' ? ACC : soft(c, .6), 'stroke-width': 2 }, g);
      ls.forEach((s, j) => txt(g, s, x, y + 8 + (j - (ls.length - 1) / 2) * 24, { size: 21, weight: st === 'now' ? 800 : 600, fill: st === 'now' ? '#fff' : st === 'done' ? DONE_T : INK }));
      el('circle', { cx: x - bw / 2 + 4, cy: y - h / 2 + 4, r: 14, fill: st === 'now' ? '#fff' : c, stroke: st === 'now' ? ACC : 'none', 'stroke-width': 2 }, g);
      txt(g, i + 1, x - bw / 2 + 4, y - h / 2 + 5, { size: 15, weight: 800, base: 'central', fill: st === 'now' ? ACC : '#fff' });
      if (it.note) { const out = Math.sign(Math.cos(pos[i][2])) || 0, nx = out ? x + out * (bw / 2 + 12) : x, ny = out ? y : y + (Math.sin(pos[i][2]) > 0 ? h / 2 + 26 : -h / 2 - 14); wrap(it.note, 17, 160).slice(0, 2).forEach((s, j) => txt(g, s, nx, ny + j * 21, { size: 17, fill: SUB, anchor: out > 0 ? 'start' : out < 0 ? 'end' : 'middle' })); }
      if (st === 'now') pulse(live(sv, 'st' + id), x, y, h / 2); arc(i); });
    const ctr = p.center || p.title; if (ctr) wrap(ctr, 22, rx * 1.1).slice(0, 2).forEach((s, j, a) => txt(sv, s, 0, 8 + (j - (a.length - 1) / 2) * 28, { size: 22, weight: 700, fill: SUB, k: 'stc' + j }));
    return sv;
  };
  const stepsTimeline = (p, L, cur) => {
    const sv = el('svg', {}), n = L.length;
    const yr = L.map(it => { if (it.year != null || it.date != null || it.when != null || it.time != null) return { y: String(it.year ?? it.date ?? it.when ?? it.time), l: it.label }; const m = String(it.label || '').match(YEAR_RE); return m ? { y: m[1].trim(), l: String(it.label).slice(m[0].length).replace(/^[\s，,：:、-]+/, '') || '' } : { y: '', l: it.label }; });
    let cw = Math.max(150, Math.min(230, Math.max(...yr.map(o => Math.min(W(o.l, 20), 200))) + 28)); const tooWide = cw * n > AW() + 40;
    if (tooWide) {   /* 太多項：直的時間軸（左邊年份、右邊事件） */
      const yw = Math.max(...yr.map(o => W(o.y, 22))) + 20, gy = 78;
      el('line', { x1: yw + 16, y1: -10, x2: yw + 16, y2: (n - 1) * gy + 10, stroke: '#c7c7cf', 'stroke-width': 4, 'stroke-linecap': 'round', 'data-k': 'tl:ax' }, sv);
      L.forEach((it, i) => { const st = stState(i, cur), id = it.id || i, y = i * gy, c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
        txt(g, yr[i].y, yw, y + 7, { anchor: 'end', size: 22, weight: 800, fill: st === 'now' ? ACC : c });
        el('circle', { cx: yw + 16, cy: y, r: st === 'now' ? 11 : 8, fill: st === 'done' ? '#c7c7cf' : st === 'now' ? ACC : c, stroke: '#fff', 'stroke-width': 3 }, g);
        txt(g, yr[i].l, yw + 40, it.note ? y : y + 7, { anchor: 'start', size: 21, weight: st === 'now' ? 700 : null, fill: st === 'done' ? DONE_T : INK });
        if (it.note) txt(g, it.note, yw + 40, y + 26, { anchor: 'start', size: 17, fill: SUB });
        if (st === 'now') pulse(live(sv, 'st' + id), yw + 16, y, 11); });
      return sv; }
    const am = marker(sv, '#a5a5ad');
    el('line', { x1: -16, y1: 0, x2: n * cw + 4, y2: 0, stroke: '#c7c7cf', 'stroke-width': 4, 'stroke-linecap': 'round', 'marker-end': am, 'data-k': 'tl:ax' }, sv);
    L.forEach((it, i) => { const st = stState(i, cur), id = it.id || i, x = i * cw + cw / 2, up = i % 2 === 0, c = col(it.color, i), g = el('g', { 'data-k': 'st:' + id }, sv);
      el('circle', { cx: x, cy: 0, r: st === 'now' ? 11 : 8, fill: st === 'done' ? '#c7c7cf' : st === 'now' ? ACC : c, stroke: '#fff', 'stroke-width': 3 }, g);
      el('line', { x1: x, y1: up ? -12 : 12, x2: x, y2: up ? -40 : 40, stroke: soft(c, .6), 'stroke-width': 2 }, g);
      const ls = wrap(yr[i].l, 20, cw - 14).slice(0, 3), nt = it.note ? wrap(it.note, 17, cw - 14).slice(0, 2) : [];
      const yY = up ? -52 - (ls.length + nt.length) * 24 - 6 : 66;
      txt(g, yr[i].y, x, yY, { size: 22, weight: 800, fill: st === 'now' ? ACC : c });
      ls.forEach((s, j) => txt(g, s, x, yY + 28 + j * 24, { size: 20, weight: st === 'now' ? 700 : null, fill: st === 'done' ? DONE_T : INK }));
      nt.forEach((s, j) => txt(g, s, x, yY + 28 + ls.length * 24 + j * 22, { size: 17, fill: SUB }));
      if (st === 'now') pulse(live(sv, 'st' + id), x, 0, 11); });
    return sv;
  };
  /* 蛇形：步驟多（6～12 步）時一排放不下、直的又太長 → 兩三排來回走，排尾用 U 形箭頭轉到下一排（像跑道），一眼看出先後 */
  const stepsSnake = (p, L, cur) => {
    const n = L.length; if (n < 3 || n > 12) return null;
    const gap = 46, cols = AW() >= 900 ? (n <= 6 ? 3 : 4) : 2, rows = Math.ceil(n / cols), cw = Math.max(140, Math.min(200, (AW() * .72 - gap * (cols - 1)) / cols));   /* 旁邊可能有縮到角落的圖（右側約佔兩成多）：只用約七成寬 */
    const ls = L.map(it => wrap(it.label, 21, cw - 58).slice(0, 2)), bh = Math.max(...ls.map(l => l.length)) > 1 ? 84 : 64, rg = 50;
    const sv = el('svg', {}), pos = L.map((_, i) => { const r = Math.floor(i / cols), k = i % cols, c = r % 2 ? cols - 1 - k : k; return [c * (cw + gap), r * (bh + rg), r]; });
    const arrow = i => { const [x0, y0, r0] = pos[i], [x1, y1, r1] = pos[i + 1], st = stState(i + 1, cur), c = st === 'todo' ? '#c3c3cb' : st === 'now' ? ACC : '#a9a9b3'; let d;
      if (r0 === r1) { const rt = x1 > x0; d = rt ? `M${x0 + cw + 6},${y0 + bh / 2} H${x1 - 8}` : `M${x0 - 6},${y0 + bh / 2} H${x1 + cw + 8}`; }
      else { const right = r0 % 2 === 0, ex = right ? x0 + cw : x0, bx = right ? ex + gap * .55 : ex - gap * .55; d = `M${ex + (right ? 6 : -6)},${y0 + bh / 2} C${bx},${y0 + bh / 2} ${bx},${y1 + bh / 2} ${right ? x1 + cw + 8 : x1 - 8},${y1 + bh / 2}`; }
      el('path', { d, fill: 'none', stroke: c, 'stroke-width': 2.6, 'marker-end': marker(sv, c), 'data-k': 'stA' + i }, sv); };   /* 箭頭跟在前一步後面才畫：一步、箭頭、下一步（以前箭頭全部先出來，空等方塊） */
    L.forEach((it, i) => { const st = stState(i, cur), id = it.id || i, [x, y] = pos[i], c = col(it.color, Math.floor(i / cols)), g = el('g', { 'data-k': 'st:' + id }, sv);
      el('rect', { x, y, width: cw, height: bh, rx: bh / 2, fill: st === 'now' ? ACC : st === 'done' ? DONE : soft(c, .12), stroke: st === 'now' ? ACC : st === 'done' ? '#d4d4da' : soft(c, .55), 'stroke-width': 1.6 }, g);
      el('circle', { cx: x + 30, cy: y + bh / 2, r: 17, fill: st === 'now' ? '#fff' : st === 'done' ? '#cfcfd6' : c }, g);
      txt(g, st === 'done' ? '✓' : i + 1, x + 30, y + bh / 2 + 1, { size: 18, weight: 800, base: 'central', fill: st === 'now' ? ACC : '#fff' });
      ls[i].forEach((t, j) => txt(g, t, x + 56, y + bh / 2 + 8 + (j - (ls[i].length - 1) / 2) * 25, { anchor: 'start', size: 21, weight: st === 'now' ? 800 : 600, fill: st === 'now' ? '#fff' : st === 'done' ? DONE_T : INK }));
      if (st === 'now') { const lv = live(sv, 'st' + id), r0 = el('rect', { x, y, width: cw, height: bh, rx: bh / 2, fill: 'none', stroke: ACC, 'stroke-width': 3, opacity: 0 }, lv); el('animate', { attributeName: 'opacity', values: '.6;0', dur: '1.8s', repeatCount: 'indefinite' }, r0); el('animate', { attributeName: 'stroke-width', values: '2;12', dur: '1.8s', repeatCount: 'indefinite' }, r0); } if (i + 1 < n) arrow(i); });
    if (p.title) txt(sv, p.title, 0, -22, { anchor: 'start', size: 20, fill: SUB, k: 'stt' });
    return sv;
  };
  { const f0 = R.steps; R.steps = async p => { p = G.normP('steps', p || {}) || {}; const L = items(p.items || p.steps); if (!L.length) return f0(p); const cur = p.hl == null ? -1 : num(p.hl), s = keep('steps', p, String(L[0].label), () => pickSteps(p, L));
      try { if (s === 'chevron') { const r = stepsChevron(p, L, cur); if (r) return r; return f0({ ...p, dir: 'col' }); } if (s === 'cards') return stepsCards(p, L, cur); if (s === 'stair') return stepsStair(p, L, cur); if (s === 'cycle') return stepsCycle(p, L, cur); if (s === 'timeline') return stepsTimeline(p, L, cur); if (s === 'snake') { const r = stepsSnake(p, L, cur); if (r) return r; } } catch (e) { console.warn('steps style', s, e); }
      return f0(s === 'col' ? { ...p, dir: 'col' } : p); }; }

  /* ================= card：名詞卡 ================= */
  const pickCard = p => { const s = STY(p); if (/hero|big|大/.test(s)) return 'hero'; if (/split|side|左右/.test(s)) return 'split'; if (/tile|grid|格/.test(s)) return 'tiles'; if (/quote|名句|引/.test(s)) return 'quote'; if (/classic|plain|list/.test(s)) return null;
    if (!auto()) return null; const pts = arr(p.points), term = String(p.term || p.title || '');
    if (isQuote(term)) return 'quote';
    if (pts.length >= 3 && pts.length <= 6 && pts.every(x => W(x, 20) <= 260)) return pickBy(term, ['tiles', 'split', null]);
    if (!pts.length && String(p.def || '').length <= 40 && !p.eg) return pickBy(term, ['hero', null]);
    if (pts.length >= 1) return pickBy(term, ['split', null]);
    return pickBy(term, ['hero', null, 'split']); };
  const cardHero = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1), Wd = Math.max(380, Math.min(620, AW(), Math.max(W(term, 52) + 80, Math.min(W(p.def, 26), 520) + 80)));
    const g = el('g', {}, sv); let y = 0;
    el('rect', { x: 0, y: 0, width: Wd, height: 10, rx: 16, fill: '#fff', stroke: soft(c, .5), 'stroke-width': 1.6, 'data-k': 'cdbox' }, g);
    el('rect', { x: 0, y: 0, width: Wd, height: 12, rx: 6, fill: c, 'data-k': 'cdbar' }, g);
    y = 84; txt(g, term, Wd / 2, y, { size: 52, weight: 800, k: 'cdt', fill: INK });
    if (p.en) { y += 36; txt(g, p.en, Wd / 2, y, { size: 22, fill: c, weight: 600, k: 'cde' }); }
    y += 26; el('line', { x1: Wd / 2 - 40, y1: y, x2: Wd / 2 + 40, y2: y, stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    wrap(p.def || '', 25, Wd - 70).forEach((s, j) => { y += 38; txt(g, s, Wd / 2, y, { size: 25, k: 'cdd' + j }); });
    arr(p.points).forEach((s, j) => { y += 34; txt(g, '· ' + s, Wd / 2, y, { size: 21, fill: '#45454d', k: 'cdp' + j }); });
    if (p.eg) { y += 20; const ls = wrap(p.eg, 20, Wd - 90); el('rect', { x: 30, y, width: Wd - 60, height: ls.length * 30 + 22, rx: 12, fill: soft(c, .12), 'data-k': 'cdeg' }, g); ls.forEach((s, j) => txt(g, s, Wd / 2, y + 32 + j * 30, { size: 20, fill: '#45454d', k: 'cdg' + j })); y += ls.length * 30 + 22; }
    g.querySelector('rect').setAttribute('height', y + 30);
    return sv; };
  const cardSplit = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1);
    const tl = wrap(term, 36, 190), lw = Math.max(170, Math.min(240, Math.max(...tl.map(s => W(s, 36))) + 44));
    const rw = Math.max(300, Math.min(480, AW() - lw - 10, Math.max(Math.min(W(p.def, 23), 440), ...arr(p.points).map(x => Math.min(W(x, 21) + 30, 440))) + 50));
    const g = el('g', {}, sv); let y = 18;
    const rightRows = [];
    wrap(p.def || '', 23, rw - 50).forEach((s, j) => { y += 34; rightRows.push(['d', s, y, j]); });
    if (arr(p.points).length) y += 10;
    arr(p.points).forEach((s, j) => { const ls = wrap(s, 21, rw - 70); ls.forEach((q, k) => { y += 32; rightRows.push(['p', q, y, j, k]); }); });
    if (p.eg) { y += 16; const ls = wrap(p.eg, 19, rw - 60); rightRows.push(['eg', ls, y]); y += ls.length * 28 + 20; }
    const H = Math.max(y + 22, 70 + tl.length * 44 + (p.en ? 30 : 0));
    el('rect', { x: 0, y: 0, width: lw + rw, height: H, rx: 18, fill: '#fff', stroke: soft(c, .45), 'stroke-width': 1.6, 'data-k': 'cdbox' }, g);
    el('path', { d: `M18,0 H${lw} V${H} H18 A18,18 0 0 1 0,${H - 18} V18 A18,18 0 0 1 18,0 Z`, fill: c, 'data-k': 'cdbar' }, g);
    const ty0 = H / 2 - (tl.length - 1) * 22 - (p.en ? 12 : 0);
    tl.forEach((s, j) => txt(g, s, lw / 2, ty0 + j * 44 + 12, { size: 36, weight: 800, fill: '#fff', k: 'cdt' + (j || '') }));
    if (p.en) txt(g, p.en, lw / 2, ty0 + tl.length * 44 + 6, { size: 19, fill: 'rgba(255,255,255,.88)', k: 'cde' });
    rightRows.forEach(r => { const x = lw + 26;
      if (r[0] === 'd') txt(g, r[1], x, r[2], { anchor: 'start', size: 23, weight: 600, k: 'cdd' + r[3] });
      else if (r[0] === 'p') { if (!r[4]) el('circle', { cx: x + 6, cy: r[2] - 7, r: 5, fill: c }, g); txt(g, r[1], x + 22, r[2], { anchor: 'start', size: 21, k: 'cdp' + r[3] + (r[4] ? '_' + r[4] : '') }); }
      else { el('rect', { x: x - 6, y: r[2], width: rw - 40, height: r[1].length * 28 + 16, rx: 10, fill: soft(c, .12), 'data-k': 'cdeg' }, g); r[1].forEach((s, j) => txt(g, s, x + 8, r[2] + 27 + j * 28, { anchor: 'start', size: 19, fill: '#45454d', k: 'cdg' + j })); } });
    return sv; };
  /* 名句卡：名詞是一整句話（詩句、名言、定理的一句話敘述）時，用大引號＋置中的句子，下面才是解釋與出處 */
  const QPUNCT = /[，。；！？、「」『』,;!?]/;
  const isQuote = term => { const n = [...term].length; return n >= 8 && n <= 48 && QPUNCT.test(term); };
  /* 依標點斷行：整個子句放得下就不拆（以前「奔流到海／不復回。」「憑空消／失。」只剩一兩個字掉到下一行） */
  const qwrap = (t, z, mw) => { const cl = String(t).match(/[^，。；！？,;!?]+[，。；！？,;!?]*/g) || [String(t)], out = []; let cur = '';
    cl.forEach(c => { if (!cur) cur = c; else if (W(cur + c, z) <= mw) cur += c; else { out.push(cur); cur = c; } if (W(cur, z) > mw) { const ch = [...cur], k = Math.ceil(W(cur, z) / mw), per = Math.ceil(ch.length / k); for (let a = 0; a < ch.length; a += per) { let b = Math.min(ch.length, a + per); while (b < ch.length && /[，。；！？、,;!?」』）)]/.test(ch[b])) b++; out.push(ch.slice(a, b).join('')); a = b - per; } cur = out.pop(); } });   /* 一個子句太長：平均切成幾段（不要最後剩一個字），標點不放行首 */
    if (cur) out.push(cur); return out; };
  const cardQuote = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || '').replace(/^[「『“"]|[」』”"]$/g, ''), c = col(p.color, 1), qc = soft(c, .6), src = p.from || p.source || p.author || p.en || '';
    const Wd = Math.max(400, Math.min(680, AW() - 20, Math.max(Math.min(W(term, 36), 600), Math.min(W(p.def, 23), 560)) + 120));
    const g = el('g', {}, sv); let y = 0;
    el('rect', { x: 0, y: 0, width: Wd, height: 10, rx: 18, fill: soft(c, .07), stroke: soft(c, .4), 'stroke-width': 1.6, 'data-k': 'cdbox' }, g);
    /* 引號畫成線（不是字）：重疊檢查不會把它當成字去推開句子 */
    el('path', { d: 'M60,26 H36 V66', fill: 'none', stroke: qc, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': 'cdq0' }, g);
    const ls = qwrap(term, 36, Wd - 130); y = 36;
    ls.forEach((t, j) => { y += 50; txt(g, t, Wd / 2, y, { size: 36, weight: 800, fill: INK, k: 'cdt' + (j || '') }); });
    y += 44; el('path', { d: `M${Wd - 36},${y - 40} V${y} H${Wd - 60}`, fill: 'none', stroke: qc, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': 'cdq1' }, g);
    if (src) txt(g, '—— ' + src, Wd - 76, y - 4, { size: 20, fill: c, weight: 700, anchor: 'end', k: 'cde' });
    const dl = wrap(p.def || '', 23, Wd - 90); if (dl.length) { y += 22; el('line', { x1: 50, y1: y, x2: Wd - 50, y2: y, stroke: soft(c, .35), 'stroke-width': 1.5, 'stroke-dasharray': '5 5' }, g); dl.forEach((t, j) => { y += 36; txt(g, t, Wd / 2, y, { size: 23, fill: '#3a3a42', k: 'cdd' + j }); }); }
    arr(p.points).forEach((t, j) => { y += 32; txt(g, '· ' + t, Wd / 2, y, { size: 20, fill: '#55555d', k: 'cdp' + j }); });
    if (p.eg) { y += 18; const el2 = wrap(p.eg, 19, Wd - 100); el('rect', { x: 40, y, width: Wd - 80, height: el2.length * 28 + 20, rx: 12, fill: soft(c, .12), 'data-k': 'cdeg' }, g); el2.forEach((t, j) => txt(g, t, Wd / 2, y + 30 + j * 28, { size: 19, fill: '#45454d', k: 'cdg' + j })); y += el2.length * 28 + 20; }
    g.querySelector('rect').setAttribute('height', y + 30);
    return sv; };
  const cardTiles = p => {
    const sv = el('svg', {}), term = String(p.term || p.title || ''), c = col(p.color, 1), P = arr(p.points), n = P.length, cols = n <= 3 ? n : n === 4 ? 2 : 3, gap = 16;
    const tw = Math.max(170, Math.min(250, (Math.min(AW(), 760) - gap * (cols - 1)) / cols)), Wd = cols * tw + gap * (cols - 1);
    let y = 46; txt(sv, term, 0, y, { anchor: 'start', size: 42, weight: 800, k: 'cdt' });
    if (p.en) txt(sv, p.en, W(term, 42) + 16, y, { anchor: 'start', size: 21, fill: c, weight: 600, k: 'cde' });
    el('rect', { x: 0, y: y + 14, width: 56, height: 6, rx: 3, fill: c, 'data-k': 'cdbar' }, sv); y += 30;
    wrap(p.def || '', 23, Wd).forEach((s, j) => { y += 34; txt(sv, s, 0, y, { anchor: 'start', size: 23, k: 'cdd' + j }); }); y += 22;
    const ls = P.map(s => wrap(s, 20, tw - 34)), rows = Math.ceil(n / cols);
    for (let r = 0; r < rows; r++) { const hh = Math.max(...ls.slice(r * cols, r * cols + cols).map(l => l.length)) * 28 + 44;
      for (let k = r * cols; k < Math.min(n, r * cols + cols); k++) { const x = (k % cols) * (tw + gap), cc = col(null, k + 1), g = el('g', { 'data-k': 'cdp' + k }, sv);
        el('rect', { x, y, width: tw, height: hh, rx: 14, fill: soft(cc, .1), stroke: soft(cc, .4), 'stroke-width': 1.4 }, g);
        txt(g, String(k + 1).padStart(2, '0'), x + 16, y + 28, { anchor: 'start', size: 16, weight: 800, fill: cc });
        ls[k].forEach((s, j) => txt(g, s, x + 16, y + 56 + j * 28, { anchor: 'start', size: 20, weight: 600 })); }
      y += hh + gap; }
    if (p.eg) { const el2 = wrap(p.eg, 19, Wd - 30); el('rect', { x: 0, y, width: Wd, height: el2.length * 28 + 20, rx: 10, fill: '#f4f4f7', 'data-k': 'cdeg' }, sv); el2.forEach((s, j) => txt(sv, s, 16, y + 28 + j * 28, { anchor: 'start', size: 19, fill: '#45454d', k: 'cdg' + j })); }
    return sv; };
  { const f0 = R.card; R.card = async p => { p = G.normP('card', p || {}) || {}; const s = keep('card', p, String(p.term || p.title || ''), () => pickCard(p));
      try { if (s === 'quote') return cardQuote(p); if (s === 'hero') return cardHero(p); if (s === 'split') return cardSplit(p); if (s === 'tiles') return cardTiles(p); } catch (e) { console.warn('card style', s, e); }
      return f0(p); }; }

  /* ================= compare：對照 ================= */
  const PRO_RE = /優點|優勢|好處|長處|pros?\b|advantage|正面|贊成|✓|對的|正確/i, CON_RE = /缺點|劣勢|壞處|短處|cons?\b|disadvantage|負面|反對|✗|錯的|錯誤|限制/i;
  const pickCompare = (p, C) => { const s = STY(p); if (/pro|con|優缺/.test(s)) return 'proscons'; if (/vs|versus|split|對決/.test(s)) return 'versus'; if (/col|classic|table/.test(s)) return null;
    if (!auto() || C.length !== 2) return null;
    if (PRO_RE.test(C[0].title || '') && CON_RE.test(C[1].title || '') || CON_RE.test(C[0].title || '') && PRO_RE.test(C[1].title || '')) return 'proscons';
    if (arr(p.rows).length) return null;
    const n = Math.max(...C.map(c => arr(c.items || c.points).length));
    if (n >= 1 && n <= 5) return pickBy((C[0].title || '') + (C[1].title || ''), ['versus', null]);
    return null; };
  const compareVersus = (p, C, pros) => {
    const sv = el('svg', {}), gap = 64, hl = arr(p.hl).map(String);
    const cw = Math.max(220, Math.min(360, (AW() - gap) / 2, Math.max(...C.map(c => Math.max(W(c.title, 30) + 40, ...arr(c.items || c.points).map(s => Math.min(W(s, 21) + 70, 360)))))));
    const L = C.map(c => arr(c.items || c.points).map(s => wrap(s, 21, cw - 66))), n = Math.max(...L.map(x => x.length));
    const rh = [...Array(n)].map((_, r) => Math.max(...L.map(x => (x[r] || ['']).length)) * 28 + 26);
    const HH = 84; let y = HH + 18; const ys = rh.map(h => { const a = y; y += h + 10; return a; });
    C.forEach((c, i) => { const x = i * (cw + gap), cc = pros ? (PRO_RE.test(c.title || '') ? '#2e9d55' : '#d1453b') : col(c.color, i), id = c.id || c.title || i, right = i === 1;
      el('rect', { x, y: 0, width: cw, height: y + 6, rx: 20, fill: soft(cc, .08), stroke: soft(cc, .3), 'stroke-width': 1.5, 'data-k': 'cmb:' + id }, sv);
      el('path', { d: right ? `M${x},0 H${x + cw - 20} A20,20 0 0 1 ${x + cw},20 V${HH} H${x - 14} Z` : `M${x + 20},0 H${x + cw + 14} L${x + cw},${HH} H${x} V20 A20,20 0 0 1 ${x + 20},0 Z`, fill: cc, 'data-k': 'cmh:' + id }, sv);
      txt(sv, c.title || '', x + cw / 2, HH / 2 + 2, { size: 30, weight: 800, fill: '#fff', base: 'central', k: 'cmt:' + id });
      L[i].forEach((ls, r) => { const hot = hl.includes(i + ':' + r) || hl.includes(String(r)), g = el('g', { 'data-k': 'cmi:' + id + ':' + r }, sv);
        if (hot) el('rect', { x: x + 10, y: ys[r] - 6, width: cw - 20, height: rh[r] - 6, rx: 10, fill: soft(ACC, .16) }, g);
        const ix = x + 30, iy = ys[r] + 14;
        if (pros) { el('circle', { cx: ix, cy: iy, r: 12, fill: cc }, g); txt(g, PRO_RE.test(c.title || '') ? '✓' : '✗', ix, iy + 1, { size: 16, weight: 800, fill: '#fff', base: 'central' }); }
        else { el('rect', { x: ix - 10, y: iy - 10, width: 20, height: 20, rx: 6, fill: soft(cc, .3) }, g); txt(g, r + 1, ix, iy + 1, { size: 14, weight: 800, fill: cc, base: 'central' }); }
        ls.forEach((s, j) => txt(g, s, x + 52, ys[r] + 21 + j * 28, { anchor: 'start', size: 21, weight: hot ? 700 : null })); }); });
    if (!pros) { const x = cw + gap / 2, cy = HH / 2 + 2; el('circle', { cx: x, cy, r: 28, fill: INK, 'data-k': 'cmvs' }, sv); txt(sv, 'VS', x, cy + 1, { size: 20, weight: 900, fill: '#fff', base: 'central', k: 'cmvst' }); }
    return sv; };
  { const f0 = R.compare; R.compare = async p => { p = G.normP('compare', p || {}) || {}; const C = items(p.cols || p.items || [p.left, p.right, p.third].filter(Boolean)); const s = keep('compare', p, String((C[0] || {}).title || ''), () => pickCompare(p, C));
      try { if (C.length === 2 && s === 'versus') return compareVersus(p, C, false); if (C.length === 2 && s === 'proscons') return compareVersus(p, C, true); } catch (e) { console.warn('compare style', s, e); }
      return f0(p); }; }

  /* ================= bars：數量比較 ================= */
  const pickBars = (p, L, vals) => { const s = STY(p); if (/lolli|dot|棒棒/.test(s)) return 'lollipop'; if (/icon|picto|圖示/.test(s)) return 'icons'; if (/rank|sort|排名/.test(s)) return 'rank'; if (/bar|col|classic/.test(s)) return null;
    if (!auto() || p.dir) return null; const n = L.length;
    if (n >= 2 && n <= 6 && vals.every(v => v >= 0 && Number.isInteger(v)) && Math.max(...vals) <= 12 && Math.max(...vals) >= 1) return 'icons';
    if (n >= 6 && vals.every(v => v >= 0)) return pickBy(L[0].label, ['rank', 'lollipop']);
    if (n >= 3 && vals.every(v => v >= 0)) return pickBy(L[0].label, [null, null, 'lollipop']);
    return null; };
  const barsIcons = (p, L, vals) => {
    const sv = el('svg', {}), unit = p.unit ? String(p.unit) : '', hl = new Set(arr(p.hl).map(Number)), lw = Math.max(60, ...L.map(it => W(it.label, 22))) + 20, mx = Math.max(...vals), d = 34, gy = 58;
    L.forEach((it, i) => { const y = i * gy, c = col(it.color, i), id = it.id || it.label, hot = hl.has(i), dim = hl.size && !hot;
      txt(sv, it.label, lw - 18, y + 1, { anchor: 'end', base: 'central', size: 22, weight: hot ? 800 : 600, k: 'bl:' + id });
      for (let k = 0; k < vals[i]; k++) el('rect', { x: lw + k * (d + 8), y: y - d / 2, width: d, height: d, rx: 9, fill: dim ? soft(c, .4) : c, 'data-k': 'bi:' + id + ':' + k }, sv);
      for (let k = vals[i]; k < mx; k++) el('rect', { x: lw + k * (d + 8) + 2, y: y - d / 2 + 2, width: d - 4, height: d - 4, rx: 8, fill: 'none', stroke: '#dcdce2', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }, sv);
      txt(sv, fmt(vals[i]) + unit, lw + mx * (d + 8) + 10, y + 1, { anchor: 'start', base: 'central', size: 21, weight: 700, fill: hot ? ACC : SUB, k: 'bv:' + id }); });
    if (p.title) txt(sv, p.title, 0, -36, { anchor: 'start', size: 20, fill: SUB, k: 'bt' });
    return sv; };
  const barsLolli = (p, L, vals, rank) => {
    const sv = el('svg', {}), unit = p.unit ? String(p.unit) : '', hl = new Set(arr(p.hl).map(Number)), mx = Math.max(...vals, 1e-9);
    let idx = L.map((_, i) => i); if (rank) idx.sort((a, b) => vals[b] - vals[a]);
    const rkw = rank ? 46 : 0, lw = Math.max(60, ...L.map(it => W(it.label, 21))) + 18 + rkw, BW = Math.max(240, Math.min(460, AW() - lw - 120)), gy = rank ? 50 : 54;
    idx.forEach((i, r) => { const it = L[i], y = r * gy, v = vals[i], w = Math.max(4, v / mx * BW), c = rank ? (r === 0 ? '#d9a400' : r === 1 ? '#8a8a8a' : r === 2 ? '#b4743a' : col(it.color, 0)) : col(it.color, i), id = it.id || it.label, hot = hl.has(i), dim = hl.size && !hot;
      if (rank) { el('circle', { cx: 16, cy: y, r: 15, fill: r < 3 ? c : '#ececf0', 'data-k': 'brk:' + id }, sv); txt(sv, r + 1, 16, y + 1, { size: 16, weight: 800, base: 'central', fill: r < 3 ? '#fff' : SUB }); }
      txt(sv, it.label, lw - 16, y + 1, { anchor: 'end', base: 'central', size: 21, weight: hot ? 800 : 600, k: 'bl:' + id });
      el('rect', { x: lw, y: y - (rank ? 9 : 3), width: w, height: rank ? 18 : 6, rx: rank ? 9 : 3, fill: dim ? soft(c, .4) : rank ? c : soft(c, .65), 'data-k': 'b:' + id, 'data-grow': 'x' }, sv);
      if (!rank) el('circle', { cx: lw + w, cy: y, r: 13, fill: dim ? soft(c, .45) : c, stroke: '#fff', 'stroke-width': 3, 'data-k': 'bd:' + id }, sv);
      txt(sv, fmt(v) + unit, lw + w + (rank ? 12 : 22), y + 1, { anchor: 'start', base: 'central', size: 20, weight: 700, fill: hot ? ACC : SUB, k: 'bv:' + id }); });
    el('line', { x1: lw, y1: -22, x2: lw, y2: (L.length - 1) * gy + 22, stroke: '#c9c9d0', 'stroke-width': 2 }, sv);
    if (p.title) txt(sv, p.title, 0, -40, { anchor: 'start', size: 20, fill: SUB, k: 'bt' });
    return sv; };
  { const f0 = R.bars; R.bars = async p => { p = G.normP('bars', p || {}) || {}; const L = items(p.items); if (!L.length) return f0(p); const vals = L.map(it => num(it.v != null ? it.v : it.value));
      let q = p; if (/^(desc|asc|大到小|小到大)/.test(String(p.sort || ''))) { const o = L.map((it, i) => [it, vals[i]]).sort((a, b) => /asc|小到大/.test(p.sort) ? a[1] - b[1] : b[1] - a[1]); q = { ...p, items: o.map(x => x[0]), hl: arr(p.hl).map(h => o.findIndex(x => x[0] === L[+h])).filter(i => i >= 0) }; return R.bars({ ...q, sort: null }); }   /* sort：由大到小／由小到大排好再畫（排名一目了然） */
      const s = keep('bars', p, String(L[0].label), () => pickBars(p, L, vals));
      try { if (s === 'icons' && vals.every(v => v >= 0 && Number.isInteger(v) && v <= 20)) return barsIcons(p, L, vals); if (s === 'lollipop') return barsLolli(p, L, vals, false); if (s === 'rank') return barsLolli(p, L, vals, true); } catch (e) { console.warn('bars style', s, e); }
      return f0(p); }; }

  /* ================= text：重點文字卡（模型最常拿來當備案的一種） ================= */
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, `<b style="color:${ACC}">$1</b>`);
  const CH_RE = /^\s*([^：:]{1,10})\s*[：:]\s*([-+]?\d[\d,]*(?:\.\d+)?)\s*([%a-zA-Z\u4e00-\u9fff°μΩ/²³]{0,6})\s*$/;
  const KV_RE = /^\s*([^：:，,。]{1,12})\s*[：:]\s*(.+)$/, NUM_RE = /^\s*(?:(\d{1,2})[.、)）]|([①②③④⑤⑥⑦⑧⑨⑩])|第([一二三四五六七八九十]{1,2})[步點個]?[，,：:、]?)\s*(.+)$/;
  const QA_RE = /^\s*(問|答|Q|A|題目|解答|提問|回答)\s*[：:.]\s*(.+)$/i, CK_RE = /^\s*(?:(✓|✔|✅|✗|✘|×|❌)\s*[：:，,、]?|(○|O|對|正確|可以|要|Do|X|錯|錯誤|不可以|不要|Don't)\s*[：:，,、 ])\s*(.+)$/i;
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
      if (s === 'callout') { d.style.cssText = `display:inline-block;padding:16px 26px 16px 22px;border-left:8px solid ${ACC};background:${soft(ACC, .08)};border-radius:6px 14px 14px 6px;color:#111`; row(L[0], md(L[0]), 'font-size:34px;font-weight:800;line-height:1.35'); return d; }
      if (s === 'kv') { const t = document.createElement('div'); t.style.cssText = 'display:grid;grid-template-columns:auto auto;column-gap:16px;row-gap:12px;align-items:center'; d.appendChild(t);
        L.forEach((l, i) => { const m = l.match(KV_RE), c = col(null, i); const k = document.createElement('div'); k.dataset.k = 'TK:' + l; k.style.cssText = `white-space:nowrap;justify-self:end;font-weight:800;font-size:22px;color:#fff;background:${c};padding:3px 14px;border-radius:999px`; k.textContent = m ? m[1] : '•';
          const v = document.createElement('div'); v.dataset.k = 'T:' + l; v.style.cssText = 'white-space:nowrap;font-size:23px'; v.innerHTML = md(m ? m[2] : l); t.appendChild(k); t.appendChild(v); }); return d; }
      if (s === 'flow') { L.forEach((l, li) => { const q = l.split(/\s*(?:→|->|⟶|⇒)\s*/).filter(Boolean), r = row(l, '', 'display:flex;align-items:center;gap:8px;margin:8px 0');
          q.forEach((x, i) => { const c = col(null, i + li); r.insertAdjacentHTML('beforeend', `<span data-k="TF:${esc(l)}:${i}" style="display:inline-block;padding:8px 18px;border-radius:999px;background:${soft(c, .16)};border:1.5px solid ${soft(c, .55)};font-weight:700;font-size:23px">${md(x)}</span>` + (i < q.length - 1 ? `<span style="color:#9a9aa3;font-size:24px;font-weight:800">→</span>` : '')); }); }); return d; }
      if (s === 'qa') { d.style.cssText = 'display:inline-flex;flex-direction:column;gap:12px;padding:6px 4px'; L.forEach((l, i) => { const m = l.match(QA_RE), isA = m ? /^(答|A|解答|回答)$/i.test(m[1]) : i % 2 === 1, c = isA ? '#2e9d55' : '#2f6fd6', body = m ? m[2] : l;
          const r = row(l, `<span style="display:inline-block;min-width:34px;height:34px;line-height:34px;border-radius:50%;background:${c};color:#fff;font-weight:800;font-size:18px;text-align:center;flex:none">${isA ? '答' : '問'}</span><span style="display:inline-block;padding:9px 18px;border-radius:${isA ? '4px 18px 18px 18px' : '18px 18px 18px 4px'};background:${soft(c, .1)};border:1.5px solid ${soft(c, .4)};font-size:23px">${md(body)}</span>`, `display:flex;align-items:flex-start;gap:10px;${isA ? 'margin-left:40px' : ''}`); }); return d; }
      if (s === 'check') { L.forEach(l => { const m = l.match(CK_RE), ok = m ? ckGood(m) : true, c = ok ? '#2e9d55' : '#d1453b', body = m ? m[3] : l;
          row(l, `<span style="display:inline-block;width:32px;height:32px;line-height:32px;border-radius:9px;background:${c};color:#fff;font-weight:900;font-size:20px;text-align:center;margin-right:14px;vertical-align:2px">${ok ? '✓' : '✗'}</span><span style="${ok ? '' : 'color:#5a5a62'}">${md(body)}</span>`, `margin:7px 0;padding:4px 14px 4px 6px;border-radius:10px;background:${soft(c, .06)}`); }); return d; }
      if (s === 'num') { L.forEach((l, i) => { const m = l.match(NUM_RE), c = col(null, i), body = m ? m[4] : l;
          row(l, `<span style="display:inline-block;min-width:34px;height:34px;line-height:34px;border-radius:50%;background:${c};color:#fff;font-weight:800;font-size:19px;text-align:center;margin-right:12px;vertical-align:2px">${i + 1}</span>${md(body)}`, 'margin:6px 0'); }); return d; }
      L.forEach((l, i) => row(l, `<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${col(null, i)};margin-right:14px;vertical-align:4px;transform:rotate(45deg)"></span>${md(l)}`, 'margin:4px 0'));
      return d; }; }

  /* ================= table：表格（以前是黑色粗框、灰表頭，跟其他圖的風格不搭） ================= */
  { const css = document.createElement('style'); css.textContent = 'table.sbt.s2{border-color:var(--tc)}table.sbt.s2 th{background:var(--tc)!important;color:#fff;border-bottom:0!important}table.sbt.s2 th+th{border-left:1px solid rgba(255,255,255,.28)!important}' +
      'table.sbt.s2 tr:nth-child(odd) td:not([data-hl]){background:var(--tz)}table.sbt.s2 td{font-variant-numeric:tabular-nums}table.sbt.s2.fc td:first-child{font-weight:700;text-align:left}table.sbt.s2 td.num{text-align:right}' +
      'table.sbt.s2 .ok,table.sbt.s2 .no,table.sbt.s2 .mid{display:inline-block;min-width:30px;height:30px;line-height:30px;border-radius:15px;font-weight:800;color:#fff;font-size:18px;text-align:center}table.sbt.s2 .ok{background:#2e9d55}table.sbt.s2 .no{background:#d1453b}table.sbt.s2 .mid{background:#d9a400}';
    document.head.appendChild(css); }
  /* hl 的寫法統一成 [[列, 欄]]：模型會寫 "1:1"、"1,2"、{r,c}、整列 2（以前 "1:1" 會讓整張表畫不出來） */
  const hlNorm = p => { if (p.hl == null) return p; const rows = arr(p.rows), out = []; (Array.isArray(p.hl) && p.hl.length === 2 && p.hl.every(x => typeof x === 'number') ? [p.hl] : arr(p.hl)).forEach(h => {
      if (Array.isArray(h) && h.length >= 2) out.push([num(h[0]), num(h[1])]); else if (h && typeof h === 'object') out.push([num(h.r ?? h.row), num(h.c ?? h.col)]);
      else if (typeof h === 'string' && /^\s*\d+\s*[:,，]\s*\d+\s*$/.test(h)) { const q = h.split(/[:,，]/).map(Number); out.push(q); }
      else if (isFinite(num(h)) && String(h).trim() !== '') { const r = num(h); (arr(rows[r]).length ? arr(rows[r]) : [0]).forEach((_, j) => out.push([r, j])); } });
    return { ...p, hl: out.filter(a => a.every(Number.isFinite)) }; };
  { const f0 = R.table; R.table = async p => { p = hlNorm(p || {}); const d = await f0(p); if (!auto() || /plain|classic/.test(STY(p))) return d;
      try { const t = d.querySelector('table'); if (!t) return d; const c = col(p.color, hash(String((p.head || [])[0] || '') + (p.rows || []).length) % 5); t.classList.add('s2'); t.style.setProperty('--tc', c); t.style.setProperty('--tz', soft(c, .06));
        const rows = (p.rows || []).filter(Array.isArray); if (rows.length && rows.every(r => typeof r[0] === 'string' && isNaN(+r[0]))) t.classList.add('fc');   /* 第一欄是名稱：靠左加粗 */
        t.querySelectorAll('td').forEach(td => { const s0 = td.textContent.trim(); if (/^[-+−]?[\d,.]+(\s*[%a-zA-Zμ°Ω]+)?$/.test(s0) && s0.length < 14) td.classList.add('num');
          const mk = /^(✓|✔|○|是|有|對|yes|true|可)$/i.test(s0) ? 'ok' : /^(✗|✘|×|否|無|錯|no|false|不可)$/i.test(s0) ? 'no' : /^(△|部分|有時|半)$/.test(s0) ? 'mid' : null;
          if (mk && !td.dataset.hl) td.innerHTML = `<span class="${mk}">${mk === 'ok' ? '✓' : mk === 'no' ? '✗' : '△'}</span>`; });
        /* 數字欄（三列以上、都是非負數）：格子裡加淡色長條，大小一眼比得出來，不用逐格讀數字 */
        const TR = [...t.querySelectorAll('tr')].filter(r => r.querySelector('td')), nc = Math.max(0, ...TR.map(r => r.children.length));
        for (let j = 0; j < nc && TR.length >= 3; j++) { const cs = TR.map(r => r.children[j]).filter(Boolean); if (cs.length !== TR.length || !cs.every(td => td.classList.contains('num'))) continue;
          const v = cs.map(td => parseFloat(td.textContent.replace(/[,，\s]/g, '').replace(/^[+]/, '').replace('−', '-'))), mx = Math.max(...v); if (!v.every(x => isFinite(x) && x >= 0) || !(mx > 0) || new Set(v).size < 2) continue;
          cs.forEach((td, i) => { const w = Math.max(2, v[i] / mx * 100).toFixed(1); td.style.setProperty('background-image', `linear-gradient(90deg, ${soft(c, .26)} ${w}%, transparent ${w}%)`, 'important'); td.style.setProperty('background-size', 'calc(100% - 12px) 62%', 'important'); td.style.setProperty('background-position', '6px 50%', 'important'); td.style.setProperty('background-repeat', 'no-repeat', 'important'); }); } } catch (e) { console.warn('table style', e); }
      return d; }; }

  /* ================= pie：比例（甜甜圈以外再兩種：百格圖、百分比長條） ================= */
  const pct = f => { const v = f * 100; return (v >= 10 ? Math.round(v) : v >= 1 ? +v.toFixed(1) : v > 0 ? +v.toPrecision(2) : 0) + '%'; };
  const pickPie = (p, L) => { const s = STY(p); if (/waffle|grid|百格/.test(s)) return 'waffle'; if (/bar|stack|條/.test(s)) return 'bar100'; if (/pie|donut|圓/.test(s)) return null;
    if (!auto() || L.length < 2 || L.length > 5 || p.center) return null; return pickBy(L.map(it => it.label).join('|'), [null, 'waffle', 'bar100']); };
  const pieWaffle = (p, L, vals, tot) => {
    const sv = el('svg', {}), hl = new Set(arr(p.hl).map(Number)), d = 26, g = 5;
    const cnt = vals.map(v => v / tot * 100), fl = cnt.map(Math.floor); let rest = 100 - fl.reduce((a, b) => a + b, 0); cnt.map((c, i) => [c - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { fl[i]++; rest--; } });
    /* 進場順序：每一類先出圖例、再一口氣鋪滿它的格子（以前 100 格一格一格出，要兩秒多，圖例最後才出來） */
    const lx = 10 * (d + g) + 30; let k = 0; fl.forEach((n, i) => { const it = L[i], c = col(it.color, i), dim = hl.size && !hl.has(i), id = it.id || it.label, y = 30 + i * 56;
      el('rect', { x: lx, y: y - 16, width: 22, height: 22, rx: 6, fill: c, 'data-k': 'wl:' + id }, sv);
      txt(sv, it.label, lx + 34, y + 1, { anchor: 'start', size: 21, weight: hl.has(i) ? 800 : 600, k: 'pl:' + id });
      txt(sv, pct(vals[i] / tot), lx + 34, y + 27, { anchor: 'start', size: 19, weight: 700, fill: hl.has(i) ? ACC : SUB, k: 'pv:' + id });
      const gg = el('g', { 'data-k': 'wf:' + id }, sv); for (let j = 0; j < n; j++, k++) { const r = Math.floor(k / 10), q = k % 10; el('rect', { x: q * (d + g), y: (9 - r) * (d + g), width: d, height: d, rx: 6, fill: dim ? soft(c, .4) : c }, gg); } });
    txt(sv, '一格 = 1%', 0, 10 * (d + g) + 22, { anchor: 'start', size: 16, fill: SUB, k: 'wfu' });
    return sv; };
  const pieBar = (p, L, vals, tot) => {
    const sv = el('svg', {}), hl = new Set(arr(p.hl).map(Number)), BW = Math.max(420, Math.min(760, AW() - 20)), H = 64; let x = 0;
    L.forEach((it, i) => { const f = vals[i] / tot, w = f * BW, c = col(it.color, i), id = it.id || it.label, dim = hl.size && !hl.has(i), up = i % 2 === 0;
      el('rect', { x: x + (i ? 1.5 : 0), y: 0, width: Math.max(1, w - (i ? 1.5 : 0)), height: H, rx: 10, fill: dim ? soft(c, .45) : c, 'data-k': 'pb:' + id, 'data-grow': 'x' }, sv);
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
    const n = L.length, cw = Math.max(220, Math.min(320, (AW() * .78 - 70) / 2)), sv = el('svg', {}); let y = 0; const rows = [];
    /* 卡片寬鬆排太高（事件多）：改精簡卡＝年份和事件同一行、補充一行，左右交錯每格只往下 40（同側兩張相隔 80，不會疊） */
    const full = L.map(it => { const ls = wrap(String(it.label || ''), 21, cw - 30).slice(0, 3), nt = it.note ? wrap(String(it.note), 17, cw - 30).slice(0, 2) : []; return { ls, nt, h: 22 + (it.t != null ? 30 : 0) + ls.length * 27 + nt.length * 23 + 8 }; });
    const tall = full.reduce((a, r, i) => a + (i < n - 1 ? Math.max(r.h * .62, 70) : r.h), 0) > 620;
    L.forEach((it, i) => { if (!tall) { rows.push({ y, ...full[i] }); y += Math.max(full[i].h * .62, 70); return; }
      const head = (it.t != null ? it.t + '  ' : '') + String(it.label || ''), nt = it.note ? wrap(String(it.note), 17, cw - 30).slice(0, 1) : [];
      rows.push({ y, ls: [head], nt, h: nt.length ? 70 : 48, cmp: 1 }); y += 41; });
    const end = rows[n - 1].y + rows[n - 1].h;
    el('line', { x1: 0, y1: -14, x2: 0, y2: end + 10, stroke: '#c7c7cf', 'stroke-width': 4, 'stroke-linecap': 'round', 'data-k': 'tl:ax' }, sv);
    L.forEach((it, i) => { const { y: y0, h, ls, nt, cmp } = rows[i], left = i % 2 === 0, c = i === cur ? ACC : col(it.color, i), id = tlId(it, i), g = el('g', { 'data-k': 'tl:' + id }, sv), cy = y0 + (cmp ? 24 : 26), bx = left ? -36 - cw : 36;
      el('line', { x1: left ? -12 : 12, y1: cy, x2: left ? -36 : 36, y2: cy, stroke: soft(c, .6), 'stroke-width': 2 }, g);
      el('circle', { cx: 0, cy, r: i === cur ? 11 : 8, fill: c, stroke: '#fff', 'stroke-width': 3 }, g);
      el('rect', { x: bx, y: y0, width: cw, height: h, rx: 14, fill: i === cur ? soft(ACC, .1) : '#fff', stroke: i === cur ? ACC : soft(c, .45), 'stroke-width': i === cur ? 2.4 : 1.5 }, g);
      el('rect', { x: left ? bx + cw - 6 : bx, y: y0 + 10, width: 6, height: h - 20, rx: 3, fill: c }, g);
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
      el('path', { d: `M${x + (i ? 0 : 10)},0 H${x + sw - 2} l12,${H / 2} l-12,${H / 2} H${x + (i ? 0 : 10)} ${i ? `l12,${-H / 2} z` : `a10,10 0 0 1 -10,-10 V10 a10,10 0 0 1 10,-10 z`}`, fill: dim ? soft(c, .45) : c }, g);
      const tt = it.t != null ? String(it.t) : String(i + 1); txt(g, tt, x + sw / 2 + 6, H / 2 + 1, { size: W(tt, 21) > sw - 30 ? 17 : 21, weight: 800, fill: '#fff', base: 'central' });
      const ls = wrap(String(it.label || ''), 20, sw - 18).slice(0, 3), nt = it.note ? wrap(String(it.note), 17, sw - 18).slice(0, 2) : [];
      el('line', { x1: x + sw / 2 + 6, y1: H + 4, x2: x + sw / 2 + 6, y2: H + 20, stroke: soft(c, .7), 'stroke-width': 2 }, g);
      ls.forEach((s2, j) => txt(g, s2, x + sw / 2 + 6, H + 46 + j * 26, { size: 20, weight: now ? 800 : 600, fill: now ? ACC : INK }));
      nt.forEach((s2, j) => txt(g, s2, x + sw / 2 + 6, H + 46 + ls.length * 26 + j * 22, { size: 17, fill: SUB }));
      if (now) el('path', { d: `M${x + 14},${H + 10} H${x + sw - 2}`, stroke: ACC, 'stroke-width': 4, 'stroke-linecap': 'round' }, g); });
    if (p.title) txt(sv, p.title, 0, -22, { anchor: 'start', size: 20, fill: SUB, k: 'tlt' });
    return sv; };
  { const f0 = R.timeline; if (f0) R.timeline = async p => { p = p || {}; const L = items(p.items || p.events); if (!L.length) return f0(p); const cur = p.hl == null ? -1 : num(p.hl);
      const s = keep('timeline', p, String(L[0].label || ''), () => pickTimeline(p, L)); try { if (s === 'zig' && AW() >= 600) return tlZig(p, L, cur); if (s === 'ribbon' && (AW() - 20) / L.length >= 120) return tlRibbon(p, L, cur); } catch (e) { console.warn('timeline style', s, e); }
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
      const e = el('g', { 'data-k': 'te:' + (root.id || 'r') + '>' + k.key }, sv); el('path', { d: `M${Math.cos(a) * rr * .9},${Math.sin(a) * rr * .9 * .78} Q${Math.cos(a) * R1 * .55 + Math.cos(a + 1.2) * 14},${Math.sin(a) * R1 * .55 * .78 + Math.sin(a + 1.2) * 14} ${cx},${cy}`, fill: 'none', stroke: c, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: .75 }, e);
      const spread = Math.min(2 * Math.PI / m * .8, .34 * Math.max(1, k.kids.length - 1) + .001), kk = k.kids.length;
      k.kids.forEach((g, j) => { const b = a + (kk > 1 ? (j / (kk - 1) - .5) * spread : 0), gx = Math.cos(b) * R2, gy = Math.sin(b) * R2 * .78 + (kk > 3 ? (j % 2 ? 14 : -14) : 0), gl = wrap(g.l, 19, 150).slice(0, 2), right = Math.cos(b) > .25, lefty = Math.cos(b) < -.25, an = right ? 'start' : lefty ? 'end' : 'middle';
        const ge = el('g', { 'data-k': 'te:' + k.key + '>' + g.key }, sv); el('path', { d: `M${cx + Math.cos(b) * bw * .45},${cy + Math.sin(b) * bh * .5} L${gx - (right ? 8 : lefty ? -8 : 0)},${gy - (an === 'middle' ? (Math.sin(b) > 0 ? 18 : -10) : 0)}`, stroke: soft(c, .7), 'stroke-width': 2, fill: 'none' }, ge);
        const gn = el('g', { 'data-k': 'tn:' + g.key }, sv); el('circle', { cx: gx - (right ? 8 : lefty ? -8 : 0), cy: gy - (an === 'middle' ? (Math.sin(b) > 0 ? 18 : -10) : 0), r: 4.5, fill: c }, gn);
        gl.forEach((s2, q) => txt(gn, s2, gx + (right ? 2 : lefty ? -2 : 0), gy + 7 + (an === 'middle' && Math.sin(b) > 0 ? 6 : an === 'middle' ? -20 : 0) + (q - (gl.length - 1) / 2) * 24, { anchor: an, size: 19, weight: HL[g.hl] ? 800 : 500, fill: HL[g.hl] || INK })); });
      const kn = el('g', { 'data-k': 'tn:' + k.key }, sv); el('rect', { x: cx - bw / 2, y: cy - bh / 2, width: bw, height: bh, rx: bh / 2, fill: soft(c, .14), stroke: c, 'stroke-width': HL[k.hl] ? 3 : 2 }, kn);
      kl.forEach((s2, q) => txt(kn, s2, cx, cy + 8 + (q - (kl.length - 1) / 2) * 25, { size: 21, weight: 700, fill: INK })); });
    const rn = el('g', { 'data-k': 'tn:' + (root.id || 'r') }, sv); el('circle', { cx: 0, cy: 0, r: rr, fill: ACC }, rn);
    rootL.forEach((s2, q) => txt(rn, s2, 0, 9 + (q - (rootL.length - 1) / 2) * 28, { size: 24, weight: 800, fill: '#fff' }));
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
  { const f0 = R.venn; if (f0) R.venn = async p => { p = p || {}; const S = items(p.sets); if (S.length < 2) return f0(p); const both = sa(p.both || p.common), hl = arr(p.hl).map(String);
      const s = keep('venn', p, String(S[0].label || ''), () => pickVenn(p, S, both)); try { if (s === 'cols' && S.length === 2) return vennCols(p, S, both, hl); if (s === 'nest') return vennNest(p, S, hl); } catch (e) { console.warn('venn style', s, e); }
      return f0(p); }; }
})();
