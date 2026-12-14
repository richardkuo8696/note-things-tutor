/* Kinema — 通用概念圖包（每一科都能用；遇到沒有專屬元件包的學科就靠它）
   mindmap 心智圖、venn 文氏圖、cycle 循環圖、timeline 時間軸、pyramid 金字塔、process 流程步驟、
   hierarchy 階層樹、relation 關係圖、quadrant 四象限、cards 卡片牆 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, col = pk.col;
  K.defPack('concept', { name: '通用概念圖', always: true, tip: '任何科目都能用。沒有專屬元件時，用這些圖把概念、分類、順序、因果、比較畫出來。文字要短（一格 2～10 字）。' });

  /* 有底色的卡片（文字置中），回傳 [x0,y0,x1,y1] */
  function cardSize(D, text, o) { o = o || {}; const [w, h] = D.measure(text, { size: o.size || 1, maxW: o.maxW || D.S * 9, weight: o.weight }); return [Math.max(w + D.S * 1.1, o.minW || 0), Math.max(h + D.S * 0.7, o.minH || 0)]; }
  function card(D, cx, cy, text, o) {
    o = o || {}; const [w, h] = o.w ? [o.w, o.h] : cardSize(D, text, o), x = cx - w / 2, y = cy - h / 2;
    D.rect(x, y, w, h, Math.min(h / 2, D.S * (o.round == null ? 0.5 : o.round)), { c: o.c || 'blue', f: o.f === false ? null : (o.c || 'blue'), fa: o.fa == null ? 0.14 : o.fa, lw: o.lw || 2 });
    D.text(text, cx, cy, { size: o.size || 1, maxW: w - D.S * 0.8, weight: o.weight, c: o.tc || 'ink', align: 'center' });
    return [x, y, x + w, y + h];
  }
  K.pk.card = card; K.pk.cardSize = cardSize;
  const toItem = v => (v && typeof v === 'object' ? { text: pk.str(v.text != null ? v.text : v.name), items: arr(v.items || v.children).map(String), note: v.note } : { text: pk.str(v), items: [] });

  /* ---------- mindmap ---------- */
  D_('mindmap', {
    subject: 'concept', doc: '心智圖：中心主題＋分支（每個分支可再帶幾個小項）。左右兩邊自動排開、不重疊',
    props: { center: '中心主題', branches: "['分支', {text:'分支', items:['小項','小項']}, …]（最多 8 個分支、每支最多 5 小項）" },
    keys: '分支文字',
    build(n, D, s) {
      const S = D.S, br = arr(s.branches).slice(0, 8).map(toItem), nR = Math.ceil(br.length / 2);
      const csz = cardSize(D, pk.str(s.center, '主題'), { size: 1.25, weight: 700 }), gx = S * 3.2;
      const side = (list, dir) => {
        const blocks = list.map((b, i) => { const bs = cardSize(D, b.text, { maxW: S * 7 }), it = b.items.slice(0, 5).map(t => D.measure(t, { size: 0.86, maxW: S * 9 })); const ih = it.reduce((a, v) => a + v[1] + S * 0.25, 0); return { b, bs, it, h: Math.max(bs[1], ih) }; });
        const tot = blocks.reduce((a, v) => a + v.h, 0) + S * 0.9 * Math.max(0, blocks.length - 1); let y = -tot / 2;
        blocks.forEach(bl => { bl.cy = y + bl.h / 2; y += bl.h + S * 0.9; });
        return blocks.map(bl => Object.assign(bl, { dir }));
      };
      const R = side(br.slice(0, nR), 1), L = side(br.slice(nR), -1);
      D.key('center'); card(D, 0, 0, pk.str(s.center, '主題'), { size: 1.25, weight: 700, c: 'gold', fa: 0.2, lw: 2.5 }); D.key(null);
      D.stage();
      R.concat(L).forEach((bl, i) => {
        const c = col(i), d = bl.dir, bx = d * (csz[0] / 2 + gx + bl.bs[0] / 2);
        D.key(bl.b.text);
        D.curve([[d * csz[0] / 2, 0], [d * (csz[0] / 2 + gx * 0.5), bl.cy * 0.55], [d * (csz[0] / 2 + gx), bl.cy]], { c, lw: 2.5 });
        card(D, bx, bl.cy, bl.b.text, { c, maxW: S * 7 });
        let iy = bl.cy - (bl.it.reduce((a, v) => a + v[1] + S * 0.25, 0) - S * 0.25) / 2, ix = bx + d * (bl.bs[0] / 2 + S * 1.4);
        bl.b.items.slice(0, 5).forEach((t, j) => { const h = bl.it[j][1], my = iy + h / 2; D.line(bx + d * bl.bs[0] / 2, bl.cy, ix - d * S * 0.3, my, { c, lw: 1.4, op: 0.7 }); D.text(t, ix, my, { size: 0.86, maxW: S * 9, ax: d > 0 ? 0 : 1 }); iy += h + S * 0.25; });
        D.key(null);
      });
    }
  });

  /* ---------- venn ---------- */
  D_('venn', {
    subject: 'concept', doc: '文氏圖（2 或 3 個集合）。各區的元素寫在 items，引擎把字放進正確的區域',
    props: { sets: "['A','B'] 或 ['A','B','C']（集合名稱）", items: "{A:['只屬於A'], B:[…], AB:['A和B都有'], ABC:[…], AC:[…], BC:[…]}（鍵用 A B C 的組合）", universe: '宇集名稱（選用，畫外框）' },
    keys: "集合字母 'A'、'B'、'AB'…",
    build(n, D, s) {
      const S = D.S, sets = arr(s.sets).slice(0, 3).map(String), m = Math.max(2, sets.length), it = s.items || {};
      const L = 'ABC'.slice(0, m), get = k => arr(it[k] || it[k.split('').reverse().join('')]).map(String).slice(0, 5);
      const regionH = k => get(k).reduce((a, t) => a + D.measure(t, { size: 0.82, maxW: S * 5 })[1] + 2, 0), maxW = Math.max(S * 3, ...Object.keys(it).map(k => Math.max(0, ...get(k).map(t => D.measure(t, { size: 0.82, maxW: S * 5 })[0]))));
      const r = Math.max(S * 4.6, maxW * 1.35, Math.max(...L.split('').map(regionH), 0) * 1.25 + S);
      const C = m === 2 ? [[-r * 0.58, 0], [r * 0.58, 0]] : [[-r * 0.55, -r * 0.32], [r * 0.55, -r * 0.32], [0, r * 0.62]];
      if (s.universe) { D.rect(-r * 1.95, -r * (m === 2 ? 1.35 : 1.7), r * 3.9, r * (m === 2 ? 2.7 : 3.3), S * 0.4, { c: 'grey', lw: 1.5 }); D.text(String(s.universe), -r * 1.95 + S * 0.4, -r * (m === 2 ? 1.35 : 1.7) + S * 0.3, { ax: 0, ay: 0, size: 0.85, c: 'grey' }); }
      L.split('').forEach((k, i) => { D.key(k); D.circle(C[i][0], C[i][1], r, { c: col(i), f: col(i), fa: 0.1, lw: 2.5 }); const ny = m === 3 && i === 2 ? C[i][1] + r + S * 0.8 : C[i][1] - r - S * 0.8; D.text(sets[i] || k, C[i][0] + (m === 3 && i < 2 ? (i ? 1 : -1) * r * 0.5 : 0), ny, { weight: 700, c: col(i) }); D.key(null); });
      D.stage();
      const cen = k => { const ix = k.split('').map(ch => 'ABC'.indexOf(ch)); if (ix.length === 1) { const c = C[ix[0]], o = C.filter((_, j) => j !== ix[0]); const mx = o.reduce((a, q) => a + q[0], 0) / o.length, my = o.reduce((a, q) => a + q[1], 0) / o.length; const dx = c[0] - mx, dy = c[1] - my, d = Math.hypot(dx, dy) || 1; return [c[0] + dx / d * r * 0.42, c[1] + dy / d * r * 0.42]; } if (ix.length === m) return [0, m === 3 ? 0 : 0]; const a = C[ix[0]], b = C[ix[1]], third = C.find((_, j) => !ix.includes(j)); let x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (third) { const dx = x - third[0], dy = y - third[1], d = Math.hypot(dx, dy) || 1; x += dx / d * r * 0.28; y += dy / d * r * 0.28; } return [x, y]; };
      const keys = []; for (let mask = 1; mask < 1 << m; mask++) keys.push(L.split('').filter((_, j) => mask & (1 << j)).join(''));
      keys.forEach(k => { const list = get(k); if (!list.length) return; const [x, y] = cen(k), wmax = k.length === 1 ? S * 5 : S * 3.6; const hs = list.map(t => D.measure(t, { size: 0.82, maxW: wmax })[1]); let yy = y - (hs.reduce((a, b) => a + b + 2, 0) - 2) / 2; D.key(k); list.forEach((t, j) => { D.text(t, x, yy + hs[j] / 2, { size: 0.82, maxW: wmax }); yy += hs[j] + 2; }); D.key(null); });
    }
  });

  /* ---------- cycle ---------- */
  D_('cycle', {
    subject: 'concept', doc: '循環圖：幾個階段繞一圈、箭頭首尾相接（水循環、細胞週期、PDCA…）',
    props: { items: "['階段1','階段2',…]（3～8 個）", center: '中間的字（選用）' },
    keys: '階段文字或序號 0,1,2…',
    build(n, D, s) {
      const S = D.S, items = arr(s.items).slice(0, 8).map(String), N = Math.max(2, items.length), sz = items.map(t => cardSize(D, t, { maxW: S * 6 }));
      const big = Math.max(...sz.map(v => Math.hypot(v[0], v[1]))), r = Math.max(S * 4, big * 0.62 / Math.sin(Math.PI / N) + S * 0.6);
      const P = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [r * Math.cos(a), r * Math.sin(a)]; };
      if (s.center) card(D, 0, 0, String(s.center), { c: 'gold', size: 1.1, weight: 700, maxW: r * 0.9 });
      items.forEach((t, i) => { const [x, y] = P(i); D.key(t); card(D, x, y, t, { c: col(i), maxW: S * 6 }); D.key(null); });
      D.stage();
      /* 箭頭沿著圓弧，從這一格的邊緣走到下一格的邊緣 */
      const edgeAng = (i, sgn) => { const [w, h] = sz[i], rr = Math.hypot(w, h) / 2 * 0.92; return sgn * Math.asin(Math.min(0.95, rr / r)) * 1.08; };
      items.forEach((_, i) => { const j = (i + 1) % N, a0 = -Math.PI / 2 + i * 2 * Math.PI / N + edgeAng(i, 1), a1 = -Math.PI / 2 + (i + 1) * 2 * Math.PI / N + edgeAng(j, -1); if (a1 <= a0) return; const pts = []; for (let k = 0; k <= 12; k++) { const a = a0 + (a1 - a0) * k / 12; pts.push([r * Math.cos(a), r * Math.sin(a)]); } D.key(String(i)); D.curve(pts.slice(0, -1), { c: 'grey', lw: 2 }); const q = pts[pts.length - 2], e = pts[pts.length - 1]; D.arrow(q[0], q[1], e[0], e[1], { c: 'grey', lw: 2 }); D.key(null); });
    }
  });

  /* ---------- timeline ---------- */
  D_('timeline', {
    subject: 'concept', doc: '時間軸：事件上下交錯排開（字不會互撞），可加時期色帶。歷史、文學史、科學史、生涯規劃都能用',
    props: { events: "[{t:'1911', text:'辛亥革命'}, …]（t 可以是年份或任何短字）", eras: "[{from:'1912', to:'1949', text:'民國時期'}]（選用）", scale: "true＝依年份比例排（t 要是數字）" },
    keys: '事件的 t',
    build(n, D, s) {
      const S = D.S, ev = arr(s.events).slice(0, 12).map(e => (typeof e === 'object' ? { t: pk.str(e.t != null ? e.t : e.year), text: pk.str(e.text) } : { t: '', text: String(e) }));
      const W = ev.map(e => Math.max(D.measure(e.text, { size: 0.88, maxW: S * 6.5 })[0], D.measure(e.t, { weight: 700 })[0]));
      const gap = Math.max(S * 3.2, ...W.map(w => w * 0.55 + S * 0.6));
      let xs = ev.map((_, i) => i * gap);
      const nums = ev.map(e => parseFloat(e.t)), canScale = s.scale && nums.every(isFinite) && ev.length > 1;
      if (canScale) { const a = Math.min(...nums), b = Math.max(...nums), L = gap * (ev.length - 1); xs = nums.map(v => (b > a ? (v - a) / (b - a) * L : 0)); for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap * 0.85); }
      const x0 = -S, x1 = xs[xs.length - 1] + S * 1.5;
      const tx = v => { const f = parseFloat(v); if (!isFinite(f) || !canScale) { const i = ev.findIndex(e => e.t === String(v)); return i >= 0 ? xs[i] : null; } const j = nums.findIndex((q, k) => k < nums.length - 1 && f >= q && f <= nums[k + 1]); if (j < 0) return f <= nums[0] ? xs[0] : xs[xs.length - 1]; return xs[j] + (xs[j + 1] - xs[j]) * (f - nums[j]) / ((nums[j + 1] - nums[j]) || 1); };
      D.arrow(x0, 0, x1, 0, { c: 'grey', lw: 2.5 });
      D.stage();
      /* 上下交錯；同一邊相鄰兩個若還是太擠就推到第二層 */
      const lastEnd = { '-1': [-1e9, -1e9], '1': [-1e9, -1e9] }; let maxBelow = S;
      ev.forEach((e, i) => {
        const up = i % 2 === 0 ? -1 : 1, x = xs[i], w = W[i], half = w / 2 + S * 0.4; let lv = 0;
        if (x - half < lastEnd[up][0]) lv = 1; if (lv === 1 && x - half < lastEnd[up][1]) lv = 0; lastEnd[up][lv] = x + half;
        const [, th] = D.measure(e.text, { size: 0.88, maxW: S * 6.5 }), stem = S * (1.6 + lv * 3.2);
        D.key(e.t || String(i));
        D.dot(x, 0, S * 0.22, col(i));
        D.line(x, up * S * 0.3, x, up * stem, { c: col(i), lw: 1.6 });
        if (up < 0) { D.text(e.text, x, -stem - S * 0.15, { size: 0.88, maxW: S * 6.5, ay: 1 }); if (e.t) D.text(e.t, x, -stem - S * 0.35 - th, { weight: 700, c: col(i), ay: 1 }); }
        else { const yh = e.t ? D.measure(e.t, { weight: 700 })[1] : 0; if (e.t) D.text(e.t, x, stem + S * 0.15, { weight: 700, c: col(i), ay: 0 }); D.text(e.text, x, stem + S * 0.3 + yh, { size: 0.88, maxW: S * 6.5, ay: 0 }); }
        D.key(null); maxBelow = Math.max(maxBelow, up > 0 ? stem + S * 0.3 + (e.t ? D.measure(e.t, { weight: 700 })[1] : 0) + th : 0);
      });
      /* 時期色帶：放在最下面一條獨立的軌道，字寫在色帶裡 */
      const ey = maxBelow + S * 0.8;
      arr(s.eras).slice(0, 5).forEach((e, i) => { const a = tx(e.from), b = tx(e.to); if (a == null || b == null) return; const w = Math.max(Math.abs(b - a), S * 2); D.key('era' + i); D.rect(Math.min(a, b), ey, w, S * 1.2, S * 0.3, { c: col(i + 3), f: col(i + 3), fa: 0.18, lw: 1.2 }); D.text(pk.str(e.text), Math.min(a, b) + w / 2, ey + S * 0.6, { size: 0.8, c: col(i + 3), maxW: w - S * 0.3 }); D.key(null); });
    }
  });

  /* ---------- pyramid ---------- */
  D_('pyramid', {
    subject: 'concept', doc: '金字塔（由上到下：塔尖→底層）：馬斯洛需求、食物鏈能量塔、布魯姆認知層次…',
    props: { levels: "['塔尖',…,'底層']（2～7 層）", notes: "每層右邊的說明（選用，與 levels 對應）" },
    keys: '層的文字',
    build(n, D, s) {
      const S = D.S, lv = arr(s.levels).slice(0, 7).map(String), N = Math.max(1, lv.length), notes = arr(s.notes).map(String);
      const h = S * 2.2, top = 0.26, need = lv.map(t => D.measure(t, { maxW: S * 9 })[0] + S * 1.4), wAt = (b, f) => b * (top + (1 - top) * f), base = Math.max(S * 12, ...need.map((w, i) => w / (top + (1 - top) * (i + 0.5) / N)));
      lv.forEach((t, i) => {
        const y = i * h, wt = wAt(base, i / N), wb = wAt(base, (i + 1) / N);
        D.key(t); D.poly([[-wt / 2, y], [wt / 2, y], [wb / 2, y + h - 3], [-wb / 2, y + h - 3]], true, { c: col(i), f: col(i), fa: 0.2, lw: 2 });
        D.text(t, 0, y + h * 0.5, { maxW: Math.max(S * 3, (wt + wb) / 2 - S * 0.6), weight: 600 });
        if (notes[i]) { D.line(wb / 2 + S * 0.3, y + h / 2, base / 2 + S * 1.2, y + h / 2, { c: 'grey', lw: 1, dash: [3, 4] }); D.text(notes[i], base / 2 + S * 1.5, y + h / 2, { size: 0.85, ax: 0, maxW: S * 9, c: 'grey' }); }
        D.key(null); D.stage();
      });
    }
  });

  /* ---------- process ---------- */
  D_('process', {
    subject: 'concept', doc: '流程步驟：一格一格往右（太多會自動換行成 S 形）。做法、實驗步驟、解題 SOP、歷史因果鏈',
    props: { items: "['步驟1','步驟2',…]（最多 10）", numbered: 'true＝每格前面加 1. 2. 3.' },
    keys: '步驟文字或序號',
    build(n, D, s) {
      const S = D.S, items = arr(s.items).slice(0, 10).map((t, i) => (s.numbered ? (i + 1) + '. ' : '') + String(t)), sz = items.map(t => cardSize(D, t, { maxW: S * 6 }));
      const cw = Math.max(S * 4, ...sz.map(v => v[0])), ch = Math.max(...sz.map(v => v[1]), S * 2), gap = S * 2.2, per = items.length > 5 ? Math.ceil(items.length / 2) : items.length;
      items.forEach((t, i) => {
        const row = Math.floor(i / per), k = i % per, rev = row % 2 === 1, col_ = rev ? per - 1 - k : k, x = col_ * (cw + gap), y = row * (ch + gap * 1.2);
        D.key(String(s.items[i])); card(D, x, y, t, { w: cw, h: ch, c: col(i) }); D.key(null);
        if (i < items.length - 1) { const r2 = Math.floor((i + 1) / per); if (r2 === row) { const d = rev ? -1 : 1; D.arrow(x + d * (cw / 2 + S * 0.25), y, x + d * (cw / 2 + gap - S * 0.25), y, { c: 'grey', lw: 2 }); } else D.arrow(x, y + ch / 2 + S * 0.2, x, y + ch / 2 + gap * 1.2 - S * 0.2, { c: 'grey', lw: 2 }); }
        D.stage();
      });
    }
  });

  /* ---------- hierarchy ---------- */
  D_('hierarchy', {
    subject: 'concept', doc: '階層樹（上到下）：分類、組織、文章結構、生物分類、句子成分。用巢狀 children 寫',
    props: { root: "{text:'根', children:[{text:'子', children:[…]}, '葉子', …]}（最多 4 層、約 20 格）" },
    keys: '格子文字',
    build(n, D, s) {
      const S = D.S, mk = v => (v && typeof v === 'object' ? { text: pk.str(v.text != null ? v.text : v.name), ch: arr(v.children || v.items).map(mk) } : { text: String(v), ch: [] });
      const root = mk(s.root || { text: '主題', children: arr(s.children) }), gapX = S * 0.8, gapY = S * 2.4; let count = 0;
      const prep = (t, d) => { count++; t.d = d; t.sz = cardSize(D, t.text, { maxW: S * 6, size: d ? 0.92 : 1.05 }); if (d >= 3 || count > 24) t.ch = []; t.ch.forEach(c => prep(c, d + 1)); t.wid = Math.max(t.sz[0], t.ch.reduce((a, c) => a + c.wid, 0) + gapX * Math.max(0, t.ch.length - 1)); };
      prep(root, 0);
      const H = [0, 0, 0, 0]; const hh = t => { H[t.d] = Math.max(H[t.d], t.sz[1]); t.ch.forEach(hh); }; hh(root);
      const Y = [0]; for (let i = 1; i < 4; i++) Y[i] = Y[i - 1] + H[i - 1] / 2 + gapY + H[i] / 2;
      let ci = 0;
      const place = (t, x0) => { t.y = Y[t.d]; if (!t.ch.length) { t.x = x0 + t.wid / 2; return; } let x = x0 + (t.wid - (t.ch.reduce((a, c) => a + c.wid, 0) + gapX * (t.ch.length - 1))) / 2; t.ch.forEach(c => { place(c, x); x += c.wid + gapX; }); t.x = (t.ch[0].x + t.ch[t.ch.length - 1].x) / 2; };
      place(root, 0);
      const draw = (t, c) => { D.key(t.text); card(D, t.x, t.y, t.text, { maxW: S * 6, size: t.d ? 0.92 : 1.05, weight: t.d ? 400 : 700, c, w: t.sz[0], h: t.sz[1] }); D.key(null); };
      const walk = (t, c) => { draw(t, c); if (t.ch.length) { D.stage(); const my = t.y + t.sz[1] / 2 + gapY * 0.45; t.ch.forEach((k, i) => { const cc = t.d === 0 ? col(ci++) : c; D.key(k.text); D.poly([[t.x, t.y + t.sz[1] / 2], [t.x, my], [k.x, my], [k.x, k.y - k.sz[1] / 2]], false, { c: cc, lw: 1.6 }); D.key(null); }); t.ch.forEach((k, i) => walk(k, t.d === 0 ? col(i) : c)); } };
      walk(root, 'gold');
    }
  });

  /* ---------- relation ---------- */
  D_('relation', {
    subject: 'concept', doc: '關係圖：人物關係、因果網、概念之間的連結。節點自動排成一圈或兩排，連線上的字自動避開',
    props: { nodes: "['甲','乙',…] 或 [{id:'a', text:'林黛玉'}]（最多 9 個）", links: "[{from:'甲', to:'乙', text:'表兄妹', both:true}]（text 選用）", center: '放在正中間的節點（選用）' },
    keys: '節點名稱',
    build(n, D, s) {
      const S = D.S, ns = arr(s.nodes).slice(0, 9).map(v => (typeof v === 'object' ? { id: pk.str(v.id != null ? v.id : v.text), text: pk.str(v.text != null ? v.text : v.id) } : { id: String(v), text: String(v) }));
      const byId = {}; ns.forEach(v => { byId[v.id] = v; v.sz = cardSize(D, v.text, { maxW: S * 5.5 }); });
      const cen = s.center != null && byId[String(s.center)] ? byId[String(s.center)] : null, ring = ns.filter(v => v !== cen), N = Math.max(1, ring.length);
      const big = Math.max(S * 3, ...ns.map(v => Math.hypot(v.sz[0], v.sz[1])));
      const r = Math.max(S * 6, big * 0.75 / Math.sin(Math.PI / Math.max(3, N)), cen ? big * 1.6 + S * 3 : 0);
      ring.forEach((v, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; v.x = r * 1.25 * Math.cos(a); v.y = r * 0.85 * Math.sin(a); });
      if (cen) { cen.x = 0; cen.y = 0; }
      const taken = ns.map(v => [v.x - v.sz[0] / 2, v.y - v.sz[1] / 2, v.x + v.sz[0] / 2, v.y + v.sz[1] / 2]);
      const clip = (v, dx, dy) => { const w = v.sz[0] / 2 + 4, h = v.sz[1] / 2 + 4, t = Math.min(Math.abs(dx) > 1e-6 ? w / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-6 ? h / Math.abs(dy) : 1e9); return [v.x + dx * t, v.y + dy * t]; };
      ns.forEach((v, i) => { D.key(v.id); card(D, v.x, v.y, v.text, { c: v === cen ? 'gold' : col(i), maxW: S * 5.5, w: v.sz[0], h: v.sz[1] }); D.key(null); });
      D.stage();
      const segs = [], labels = [];
      arr(s.links).slice(0, 16).forEach((l, i) => {
        const a = byId[pk.str(l.from)], b = byId[pk.str(l.to)]; if (!a || !b || a === b) return; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
        const p = clip(a, dx / L, dy / L), q = clip(b, -dx / L, -dy / L);
        D.key(a.id + '-' + b.id);
        if (l.both) D.line(p[0], p[1], q[0], q[1], { c: 'grey', lw: 1.8 }); else D.arrow(p[0], p[1], q[0], q[1], { c: 'grey', lw: 1.8 });
        segs.push({ seg: [p[0], p[1], q[0], q[1]] }); if (l.text) labels.push([l.text, p, q]);
        D.key(null);
      });
      /* 線都畫好之後才擺字：避開所有的線、卡片和已經放好的字 */
      D.stage(); const all = taken.concat(segs);
      labels.forEach(([t, p, q]) => { const c = K.placeText(D, t, K.sideCands(D, t, p[0], p[1], q[0], q[1], { size: 0.8 }), all, { size: 0.8 }); D.text(t, c[0], c[1], { size: 0.8, c: 'teal' }); });
    }
  });

  /* ---------- quadrant ---------- */
  D_('quadrant', {
    subject: 'concept', doc: '四象限（2×2）：SWOT、重要/緊急、兩個條件交叉分類。兩軸可標名稱',
    props: { cells: "['左上','右上','左下','右下'] 或 [{title:'S 優勢', items:['…']}…]", x: "橫軸名稱（選用，例如 '緊急 →'）", y: "縱軸名稱（選用）" },
    keys: '格子序號 0~3',
    build(n, D, s) {
      const S = D.S, cells = arr(s.cells).slice(0, 4).map(v => (typeof v === 'object' ? { t: pk.str(v.title || v.text), it: arr(v.items).map(String).slice(0, 4) } : { t: String(v), it: [] }));
      const need = cells.map(c => { const a = D.measure(c.t, { weight: 700, maxW: S * 8 }), b = c.it.map(t => D.measure('• ' + t, { size: 0.85, maxW: S * 8 })); return [Math.max(a[0], ...b.map(v => v[0])), a[1] + b.reduce((x, v) => x + v[1] + 3, 0)]; });
      const w = Math.max(S * 7, ...need.map(v => v[0] + S * 1.4)), h = Math.max(S * 4.4, ...need.map(v => v[1] + S * 1.4));
      cells.forEach((c, i) => {
        const x = (i % 2) * w, y = Math.floor(i / 2) * h; D.key(String(i));
        D.rect(x + 4, y + 4, w - 8, h - 8, S * 0.4, { c: col(i), f: col(i), fa: 0.12 });
        let yy = y + h / 2 - need[i][1] / 2; D.text(c.t, x + w / 2, yy, { weight: 700, c: col(i), ay: 0, maxW: S * 8 }); yy += D.measure(c.t, { weight: 700, maxW: S * 8 })[1] + 3;
        c.it.forEach(t => { D.text('• ' + t, x + S * 0.8, yy, { size: 0.85, ax: 0, ay: 0, maxW: S * 8 }); yy += D.measure('• ' + t, { size: 0.85, maxW: S * 8 })[1] + 3; });
        D.key(null); D.stage();
      });
      if (s.x) { D.arrow(0, 2 * h + S * 0.6, 2 * w, 2 * h + S * 0.6, { c: 'grey', lw: 1.6 }); D.text(String(s.x), w, 2 * h + S * 1.4, { size: 0.85, c: 'grey' }); }
      if (s.y) { D.arrow(-S * 0.6, 2 * h, -S * 0.6, 0, { c: 'grey', lw: 1.6 }); D.text(String(s.y), -S * 0.9, h, { size: 0.85, c: 'grey', ax: 1, maxW: S * 4 }); }
    }
  });

  /* ---------- cards ---------- */
  D_('cards', {
    subject: 'concept', doc: '卡片牆：幾張並排的卡（標題＋一兩行說明），單字、名詞解釋、比較幾個東西都好用。自動排成整齊的格子',
    props: { items: "[{title:'光合作用', text:'把光能變成化學能'}, …]（最多 9 張；也可以只給字串）", cols: '每列幾張（預設自動）' },
    keys: '卡片標題',
    build(n, D, s) {
      const S = D.S, it = arr(s.items).slice(0, 9).map(v => (typeof v === 'object' ? { t: pk.str(v.title || v.term || v.word), x: pk.str(v.text || v.def || v.meaning) } : { t: String(v), x: '' }));
      const N = it.length || 1, C = Math.max(1, Math.min(N, +s.cols || (N <= 3 ? N : N === 4 ? 2 : 3))), mw = S * 7.5;
      const sz = it.map(c => { const a = D.measure(c.t, { size: 1.1, weight: 700, maxW: mw }), b = c.x ? D.measure(c.x, { size: 0.85, maxW: mw }) : [0, 0]; return [Math.max(a[0], b[0]), a[1] + (c.x ? b[1] + S * 0.35 : 0), a[1]]; });
      const w = Math.max(S * 5, ...sz.map(v => v[0])) + S * 1.2, h = Math.max(...sz.map(v => v[1])) + S * 1.2, g = S * 0.8;
      it.forEach((c, i) => {
        const x = (i % C) * (w + g), y = Math.floor(i / C) * (h + g); D.key(c.t);
        D.rect(x, y, w, h, S * 0.45, { c: col(i), f: col(i), fa: 0.1 });
        D.rect(x, y + S * 0.4, S * 0.18, h - S * 0.8, S * 0.09, { c: null, f: col(i), fa: 0.9 });
        D.text(c.t, x + w / 2, y + S * 0.6, { size: 1.1, weight: 700, ay: 0, c: col(i), maxW: mw });
        if (c.x) D.text(c.x, x + w / 2, y + S * 0.6 + sz[i][2] + S * 0.35, { size: 0.85, ay: 0, maxW: mw, align: 'center' });
        D.key(null); D.stage();
      });
    }
  });
})(Kinema);
