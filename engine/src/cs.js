/* Kinema — cs：計算機概論／程式設計模組
   array（陣列：交換、比較、標記、指標）、stack／queue（推入、取出）、tree（樹：走訪）、
   bits（二進位位元：位權、翻轉）、flow（流程／管線／分層圖）
   全部是自動排版的圖表；放不下會自己縮，位移動畫預留了空間，不會撞到別人。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;

  /* ---------- array ---------- */
  A('array', {
    subject: 'cs', space: 'flow',
    doc: '陣列。動作：swap（兩格弧線交換）、compare（比較兩格）、mark（標顏色，例如已排序）、write（改值）、pointer（下方的 i／j 指標）',
    props: { values: '[5, 2, 9, 1]', index: 'false 不顯示索引', name: '左邊的名稱（例如 arr）' },
    state(n) { const st = {}; (n.spec.values || []).forEach((v, i) => { st['x' + i] = i; st['y' + i] = 0; st['c' + i] = null; st['v' + i] = 0; st['f' + i] = 0; }); return st; },
    init(n, R) {
      const s = n.spec, S = R.S, vals = s.values || [], N = vals.length;
      n.ord = n.ord || vals.map((_, i) => i);                       /* 編譯時記錄：位置 → 元素 */
      n.vers = n.vers || vals.map(v => [v]);                         /* 每個元素出現過的值 */
      const build = sc => { const tbs = n.vers.map(vs => vs.map(v => R.text(String(v), { size: S * sc }))), cs = Math.max(S * 2.1 * sc, ...[].concat(...tbs).map(t => t.w + S * 0.8 * sc)); return { tbs, cs, sc }; };
      let b = build(1); const nameTb = s.name ? R.text(String(s.name), { size: S * 0.9 }) : null, nameW = nameTb ? nameTb.w + S * 0.7 : 0, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      if (nameW + b.cs * N > maxW) b = build(Math.max(0.5, (maxW - nameW) / (b.cs * N) * 0.98));
      const cs = b.cs, lift = n.hasSwap ? cs * 0.62 : 0, ptr = (n.ptrs || []).length ? S * 2.1 * b.sc : 0, idxH = s.index === false ? 0 : S * 1.0 * b.sc;
      n.a = { S: S * b.sc, cs, N, tbs: b.tbs, lift, idxH, ptr, nameTb, nameW, idx: vals.map((_, i) => R.text(String(i), { size: S * 0.62 * b.sc })), ptb: (n.ptrs || []).map(k => R.text('$' + k + '$', { size: S * 0.85 * b.sc })) };
      n.bx = [0, 0, nameW + cs * N, lift + cs + Math.max(lift, idxH + ptr)];
    },
    box: n => n.bx,
    reveal: n => 0.7 + 0.1 * n.a.N,
    draw(n, pen) {
      const a = n.a, st = n.st, cs = a.cs, S = a.S, y0 = a.lift, x0 = a.nameW, N = a.N;
      if (a.nameTb) pen.text(a.nameTb, 0, y0 + cs / 2, { ax: 0, ay: 0.5, color: 'grey' }, 0, 0.4);
      for (let i = 0; i < N; i++) { /* 底格（位置）與索引 */
        const w0 = N > 1 ? i / N * 0.6 : 0;
        pen.part(G.rect(x0 + i * cs, y0, cs, cs, 3), { stroke: 'grey', lw: 1.4, glow: false }, w0, w0 + 0.4);
        if (a.idxH) pen.text(a.idx[i], x0 + i * cs + cs / 2, y0 + cs + S * 0.2, { ax: 0.5, ay: 0, color: 'grey' }, w0 + 0.2, w0 + 0.5);
      }
      const order = Array.from({ length: N }, (_, e) => e).sort((p, q) => Math.abs(st['y' + p]) - Math.abs(st['y' + q]));
      for (const e of order) { /* 元素（會移動的值），正在移動的最後畫 */
        const x = x0 + st['x' + e] * cs, y = y0 - st['y' + e] * cs * 0.6, c = st['c' + e], w0 = N > 1 ? e / N * 0.6 : 0, f = st['f' + e] || 0, pad = cs * 0.09;
        if (c || f > 0.01) pen.part(G.rect(x + pad, y + pad, cs - 2 * pad, cs - 2 * pad, 4), { stroke: c || 'accent', fill: c || 'accent', fa: 0.2 + 0.3 * f, lw: 2 }, w0 + 0.3, w0 + 0.5);
        const tb = a.tbs[e][st['v' + e]] || a.tbs[e][0]; pen.text(tb, x + cs / 2, y + cs / 2, { color: 'ink' }, w0 + 0.2, w0 + 0.6);
      }
      (n.ptrs || []).forEach((k, i) => { /* 指標：小箭頭＋名稱，會滑到新位置 */
        const at = st['p_' + k], al = st['pa_' + k] || 0; if (at == null || al <= 0.01) return;
        const x = x0 + (at + 0.5) * cs, y = y0 + cs + a.idxH + S * 0.15, ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * al;
        const col = K.palette[(i + 1) % K.palette.length], keep = pen.p; pen.p = 1;
        pen.arrow(x, y + S * 0.95, x, y, { stroke: col, lw: 2, head: 8 }); pen.text(a.ptb[i], x, y + S * 1.0, { ax: 0.5, ay: 0, color: col }); pen.p = keep; ctx.globalAlpha = a0;
      });
    }
  });
  const arr = (C, id) => { const n = C.node(id); return n && n.type === 'array' ? n : null; };
  const inRange = (C, n, ...is) => is.every(i => { const ok = Number.isInteger(i) && i >= 0 && i < n.ord.length; if (!ok) C.warn('array「' + n.id + '」沒有第 ' + i + ' 格（0～' + (n.ord.length - 1) + '）'); return ok; });
  V('swap', { subject: 'cs', doc: '交換陣列的兩格（一個從上面繞、一個從下面繞）', args: { swap: 'array id', i: '位置', j: '位置', dur: '秒' },
    compile(a, C) {
      const n = arr(C, a.swap); if (!n || !inRange(C, n, a.i, a.j) || a.i === a.j) return; const dur = a.dur == null ? 0.8 : +a.dur, ea = n.ord[a.i], eb = n.ord[a.j];
      if (!n.hasSwap) { n.hasSwap = true; n.init(n.R); }
      C.tween(n, 'x' + ea, a.j, dur); C.tween(n, 'x' + eb, a.i, dur);
      C.fn(n, 'y' + ea, dur, u => Math.sin(Math.PI * u), { end: 0 }); C.fn(n, 'y' + eb, dur, u => -Math.sin(Math.PI * u), { end: 0 });
      n.ord[a.i] = eb; n.ord[a.j] = ea;
    } });
  V('compare', { subject: 'cs', doc: '比較兩格（暫時亮起來）', args: { compare: 'array id', i: '位置', j: '位置' },
    compile(a, C) { const n = arr(C, a.compare); if (!n || !inRange(C, n, a.i, a.j)) return; [a.i, a.j].forEach(i => C.fn(n, 'f' + n.ord[i], a.dur || 0.7, u => Math.sin(Math.PI * u), { end: 0 })); } });
  V('mark', { subject: 'cs', doc: '把某幾格標上顏色（例如排好的標 green；color:null 取消）', args: { mark: 'array id', i: '位置或位置陣列', color: '色名' },
    compile(a, C) { const n = arr(C, a.mark); if (!n) return; U.arr(a.i).forEach(i => { if (inRange(C, n, i)) { C.set(n, 'c' + n.ord[i], a.color === undefined ? 'green' : a.color); C.fn(n, 'f' + n.ord[i], 0.5, u => Math.sin(Math.PI * u), { end: 0 }); } }); } });
  V('write', { subject: 'cs', doc: '改陣列某一格的值', args: { write: 'array id', i: '位置', value: '新值' },
    compile(a, C) { const n = arr(C, a.write); if (!n || !inRange(C, n, a.i)) return; const e = n.ord[a.i]; n.vers[e].push(a.value); n.init(n.R); C.set(n, 'v' + e, n.vers[e].length - 1, 0.15); C.fn(n, 'f' + e, 0.6, u => Math.sin(Math.PI * u), { end: 0 }); } });
  V('pointer', { subject: 'cs', doc: '陣列下方的指標（i、j、low、high…），第一次出現會淡入，之後滑到新位置；at:null 收起來', args: { pointer: 'array id', name: '指標名稱', at: '指到第幾格' },
    compile(a, C) {
      const n = arr(C, a.pointer); if (!n) return; const k = String(a.name || 'i'); n.ptrs = n.ptrs || [];
      if (!n.ptrs.includes(k)) { n.ptrs.push(k); n.init(n.R); n.logic['pa_' + k] = 0; }
      if (a.at == null) { C.tween(n, 'pa_' + k, 0, 0.3); return; }
      if (!inRange(C, n, a.at)) return;
      if (!n.logic['pa_' + k]) { C.set(n, 'p_' + k, a.at); C.tween(n, 'pa_' + k, 1, 0.35, { from: 0 }); } else C.tween(n, 'p_' + k, a.at, a.dur == null ? 0.5 : +a.dur);
    } });

  /* ---------- stack / queue ---------- */
  function cellsDef(vertical) {
    return {
      subject: 'cs', space: 'flow',
      state: () => ({}),
      init(n, R) {
        const s = n.spec, S = R.S;
        if (!n.el) { n.el = (s.items || []).map(v => ({ v, born: true })); n.live = n.el.map((_, i) => i); n.maxLen = n.el.length; }
        n.el.forEach(e => { e.tb = R.text(String(e.v), { size: S }); });
        const cw = Math.max(S * (vertical ? 3.6 : 2.3), ...n.el.map(e => e.tb.w + S * 1.1)), ch = S * 1.9, cap = Math.max(n.maxLen, +s.cap || 0, 1) + 1;
        n.q = { S, cw, ch, cap, tb: s.name ? R.text(String(s.name), { size: S * 0.85 }) : null, tag: R.text(vertical ? 'top' : 'front', { size: S * 0.7 }), tag2: vertical ? null : R.text('rear', { size: S * 0.7 }) };
        const nameH = n.q.tb ? n.q.tb.h + S * 0.3 : 0;
        n.bx = vertical ? [0, 0, cw + S * 0.6 + S * 2.6, cap * ch + S * 0.3 + nameH] : [0, 0, cap * cw + S * 0.6, ch + S * 1.5 + nameH];
        n.el.forEach((e, i) => { if (e.born) { n.base['s' + i] = i; n.base['a' + i] = 1; if (n.logic['s' + i] == null) { n.logic['s' + i] = i; n.logic['a' + i] = 1; } } });
      },
      box: n => n.bx,
      draw(n, pen) {
        const q = n.q, S = q.S, st = n.st, H = q.cap * q.ch, c = st.color || 'blue';
        if (vertical) {
          pen.part(G.poly([[0, 0], [0, H], [q.cw + S * 0.6, H], [q.cw + S * 0.6, 0]]), { stroke: 'ink' }, 0, 0.5);
          let top = -1;
          n.el.forEach((e, i) => { const a = st['a' + i], sl = st['s' + i]; if (a == null || a <= 0.01) return; const y = H - S * 0.3 - (sl + 1) * q.ch + q.ch * 0.08, ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * U.clamp(a, 0, 1); pen.part(G.rect(S * 0.3, y, q.cw, q.ch * 0.84, 4), { stroke: c, fill: c, fa: 0.16 }, 0.3, 0.9); pen.text(e.tb, S * 0.3 + q.cw / 2, y + q.ch * 0.42, { color: 'ink' }, 0.5, 1); ctx.globalAlpha = a0; if (a > 0.5 && Math.abs(sl - Math.round(sl)) < 0.05) top = Math.max(top, Math.round(sl)); });
          if (top >= 0 && st.p >= 1) { const y = H - S * 0.3 - (top + 0.5) * q.ch, x = q.cw + S * 0.9; pen.arrow(x + S * 1.1, y, x, y, { stroke: 'accent', lw: 2, head: 8 }); pen.text(q.tag, x + S * 1.25, y, { ax: 0, ay: 0.5, color: 'accent' }); }
          if (q.tb) pen.text(q.tb, (q.cw + S * 0.6) / 2, H + S * 0.3, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
        } else {
          const W = q.cap * q.cw + S * 0.6, y0 = S * 1.2;
          pen.line(0, y0, W, y0, { stroke: 'ink' }, 0, 0.4); pen.line(0, y0 + q.ch, W, y0 + q.ch, { stroke: 'ink' }, 0.1, 0.5);
          n.el.forEach((e, i) => { const a = st['a' + i], sl = st['s' + i]; if (a == null || a <= 0.01) return; const x = S * 0.3 + sl * q.cw + q.cw * 0.06, ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * U.clamp(a, 0, 1); pen.part(G.rect(x, y0 + q.ch * 0.1, q.cw * 0.88, q.ch * 0.8, 4), { stroke: c, fill: c, fa: 0.16 }, 0.3, 0.9); pen.text(e.tb, x + q.cw * 0.44, y0 + q.ch / 2, { color: 'ink' }, 0.5, 1); ctx.globalAlpha = a0; });
          pen.text(q.tag, S * 0.3, y0 - S * 0.15, { ax: 0, ay: 1, color: 'accent' }, 0.5, 1); pen.text(q.tag2, W - S * 0.3, y0 - S * 0.15, { ax: 1, ay: 1, color: 'accent' }, 0.5, 1);
          if (q.tb) pen.text(q.tb, W / 2, y0 + q.ch + S * 0.3, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
        }
      }
    };
  }
  A('stack', Object.assign(cellsDef(true), { doc: '堆疊（後進先出）。動作：push（從上面掉進來）、pop（最上面那個飛走）', props: { items: '由底到頂的起始內容', name: '下方名稱', cap: '預留幾格高度' } }));
  A('queue', Object.assign(cellsDef(false), { doc: '佇列（先進先出）。動作：enqueue（從右邊排進來）、dequeue（最前面離開，其餘往前移）', props: { items: '由前到後的起始內容', name: '下方名稱', cap: '預留幾格' } }));
  function pushEl(C, id, value, type) {
    const n = C.node(id); if (!n || n.type !== type) return; const i = n.el.length, slot = n.live.length;
    n.el.push({ v: value }); n.live.push(i); n.maxLen = Math.max(n.maxLen, n.live.length); n.init(n.R);
    C.set(n, 's' + i, slot + 1.1); C.tween(n, 'a' + i, 1, 0.3, { from: 0 }); C.tween(n, 's' + i, slot, 0.55, { from: slot + 1.1, ease: type === 'stack' ? 'bounce' : 'out' });
  }
  V('push', { subject: 'cs', doc: '推入堆疊', args: { push: 'stack id', value: '值' }, compile(a, C) { pushEl(C, a.push, a.value, 'stack'); } });
  V('enqueue', { subject: 'cs', doc: '排進佇列尾端', args: { enqueue: 'queue id', value: '值' }, compile(a, C) { pushEl(C, a.enqueue, a.value, 'queue'); } });
  V('pop', { subject: 'cs', doc: '從堆疊頂端取出', args: { pop: 'stack id' },
    compile(a, C) { const n = C.node(a.pop); if (!n || n.type !== 'stack') return; if (!n.live.length) { C.warn('pop：堆疊「' + n.id + '」已經空了'); return; } const i = n.live.pop(), sl = n.live.length; C.tween(n, 's' + i, sl + 1.1, 0.45, { ease: 'in' }); C.tween(n, 'a' + i, 0, 0.4, { delay: 0.1 }); } });
  V('dequeue', { subject: 'cs', doc: '佇列最前面的離開，其餘往前遞補', args: { dequeue: 'queue id' },
    compile(a, C) { const n = C.node(a.dequeue); if (!n || n.type !== 'queue') return; if (!n.live.length) { C.warn('dequeue：佇列「' + n.id + '」已經空了'); return; } const i = n.live.shift(); C.tween(n, 'a' + i, 0, 0.35); C.fn(n, 's' + i, 0.4, u => -0.6 * u, { end: -0.6 }); n.live.forEach((e, k) => C.tween(n, 's' + e, k, 0.45, { delay: 0.25 })); } });

  /* ---------- tree ---------- */
  A('tree', {
    subject: 'cs', space: 'flow',
    doc: '樹（二元樹或一般樹）。自動排版（父節點在子節點正上方）。動作：visit（依序走訪並亮起來）',
    props: { root: "巢狀結構：{v:8, children:[{v:3}, {v:10, children:[{v:14}]}]}；二元樹可用 l／r", name: '下方名稱' },
    state(n) { const st = {}; let i = 0; const walk = t => { if (!t) return; st['c' + i] = null; st['f' + i] = 0; i++; kids(t).forEach(walk); }; walk(n.spec.root); return st; },
    init(n, R) {
      const S = R.S, list = []; let leaf = 0;
      const walk = (t, d) => { const nd = { v: t.v, id: t.id != null ? t.id : t.v, d, kids: [], i: list.length }; list.push(nd); const ks = kids(t); if (!ks.length) nd.x = leaf++; else { ks.forEach(k => nd.kids.push(walk(k, d + 1))); nd.x = (nd.kids[0].x + nd.kids[nd.kids.length - 1].x) / 2; if (t.l && !t.r) nd.x += 0.5; if (t.r && !t.l) nd.x -= 0.5; } return nd; };
      if (n.spec.root) walk(n.spec.root, 0);
      const depth = Math.max(0, ...list.map(d => d.d)), maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, r = S * 0.95, span = Math.max(1, leaf - 1), hx = Math.min(S * 3.1, Math.max(r * 2.15, (maxW - 2 * r) / span)), k = Math.min(1, (maxW - 2 * r) / (span * r * 2.15)), vy = S * 3;
      n.t = { S, r: r * Math.max(0.55, k), list, hx: hx, vy, tbs: list.map(d => R.text(String(d.v), { size: S * 0.9 * Math.max(0.6, k) })) };
      const minX = Math.min(0, ...list.map(d => d.x));
      list.forEach(d => { d.px = (d.x - minX) * hx + n.t.r; d.py = d.d * vy + n.t.r; });
      n.bx = [0, 0, Math.max(...list.map(d => d.px), 0) + n.t.r, depth * vy + 2 * n.t.r];
    },
    box: n => n.bx,
    reveal: n => 0.8 + 0.12 * n.t.list.length,
    draw(n, pen) {
      const t = n.t, N = t.list.length, st = n.st;
      t.list.forEach((d, i) => d.kids.forEach(k => { const a = Math.atan2(k.py - d.py, k.px - d.px), w0 = N > 1 ? k.i / N * 0.6 : 0; pen.line(d.px + Math.cos(a) * t.r, d.py + Math.sin(a) * t.r, k.px - Math.cos(a) * t.r, k.py - Math.sin(a) * t.r, { stroke: 'grey', lw: 1.6 }, w0, w0 + 0.3); }));
      t.list.forEach((d, i) => { const w0 = N > 1 ? i / N * 0.6 : 0, c = st['c' + i], f = st['f' + i] || 0, col = c || st.color || 'blue'; pen.part(G.circle(d.px, d.py, t.r * (1 + 0.12 * f)), { stroke: col, fill: col, fa: c ? 0.3 + 0.3 * f : 0.1 + 0.4 * f }, w0 + 0.1, w0 + 0.4); pen.text(t.tbs[i], d.px, d.py, { color: 'ink' }, w0 + 0.2, w0 + 0.45); });
    }
  });
  function kids(t) { return t.children ? t.children : [t.l, t.r].filter(Boolean); }
  V('visit', { subject: 'cs', doc: '依序走訪樹的節點（一個一個亮起來並留下顏色）', args: { visit: 'tree id', nodes: '節點的值（或 id）陣列，依走訪順序', color: '留下的顏色（預設 accent）', gap: '每個節點間隔秒數' },
    compile(a, C) {
      const n = C.node(a.visit); if (!n || n.type !== 'tree') return; const gap = a.gap == null ? 0.55 : +a.gap;
      U.arr(a.nodes).forEach((v, k) => { const d = n.t.list.find(x => x.id === v || x.v === v); if (!d) { C.warn('visit：樹「' + n.id + '」沒有節點 ' + v); return; } C.set(n, 'c' + d.i, a.color || 'accent', k * gap); C.fn(n, 'f' + d.i, 0.5, u => Math.sin(Math.PI * u), { delay: k * gap, end: 0 }); });
    } });

  /* ---------- bits ---------- */
  A('bits', {
    subject: 'cs', space: 'flow',
    doc: "一排位元（暫存器／二進位數）。weights:true 在上方顯示位權。動作：setbits（改值，變動的位元會翻過去）",
    props: { value: "'1011' 或數字", width: '位元數（value 是數字時用）', weights: 'true 顯示 2ⁿ 位權', signed: 'true 最高位權顯示成負的（二補數）', name: '左邊名稱' },
    state(n) { const st = { ver: 0, mix: 1 }; return st; }, discrete: ['ver'],
    init(n, R) {
      const s = n.spec, S = R.S, str = v => (typeof v === 'number' ? (v >>> 0).toString(2).padStart(+s.width || 8, '0').slice(-(+s.width || 8)) : String(v));
      n.vals = (n.raw || (n.raw = [s.value == null ? '0000' : s.value])).map(str); const W = Math.max(...n.vals.map(v => v.length)); n.vals = n.vals.map(v => v.padStart(W, '0'));
      const nameTb = s.name ? R.text(String(s.name), { size: S * 0.9 }) : null, nameW = nameTb ? nameTb.w + S * 0.7 : 0, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, cs = Math.min(S * 1.9, (maxW - nameW) / W), k = cs / (S * 1.9);
      n.b = { S: S * k, cs, W, nameTb, nameW, d: [R.text('0', { size: S * 1.05 * k }), R.text('1', { size: S * 1.05 * k, weight: 700 })], wt: s.weights ? Array.from({ length: W }, (_, i) => R.text((s.signed && i === 0 ? '−' : '') + '$2^{' + (W - 1 - i) + '}$', { size: S * 0.66 * k })) : null };
      n.bx = [0, 0, nameW + cs * W, cs + (s.weights ? S * 1.3 * k : 0)];
    },
    box: n => n.bx,
    derive(n) { const v = n.vals && n.vals[n.st.ver]; if (v) { let x = parseInt(v, 2); if (n.spec.signed && v[0] === '1') x -= 1 << v.length; n.st.dec = x; } },
    draw(n, pen) {
      const b = n.b, st = n.st, cs = b.cs, y0 = n.spec.weights ? b.S * 1.3 : 0, cur = n.vals[st.ver] || n.vals[0], prev = n.vals[Math.max(0, st.ver - 1)] || cur, mix = st.mix, ctx = pen.ctx;
      if (b.nameTb) pen.text(b.nameTb, 0, y0 + cs / 2, { ax: 0, ay: 0.5, color: 'grey' }, 0, 0.4);
      for (let i = 0; i < b.W; i++) {
        const x = b.nameW + i * cs, w0 = i / b.W * 0.6, flip = cur[i] !== prev[i] && mix < 1, bit = flip && mix < 0.5 ? prev[i] : cur[i], on = bit === '1';
        pen.part(G.rect(x + cs * 0.06, y0 + cs * 0.06, cs * 0.88, cs * 0.88, 4), { stroke: on ? 'accent' : 'grey', fill: on ? 'accent' : null, fa: 0.2, lw: on ? 2 : 1.3, glow: on }, w0, w0 + 0.4);
        if (b.wt) pen.text(b.wt[i], x + cs / 2, y0 - b.S * 0.2, { ax: 0.5, ay: 1, color: 'grey' }, w0 + 0.1, w0 + 0.4);
        ctx.save(); ctx.translate(x + cs / 2, y0 + cs / 2); if (flip) ctx.scale(1, Math.max(0.02, Math.abs(Math.cos(Math.PI * mix)))); pen.text(b.d[on ? 1 : 0], 0, 0, { color: on ? 'ink' : 'grey' }, w0 + 0.2, w0 + 0.5); ctx.restore();
      }
    }
  });
  V('setbits', { subject: 'cs', doc: '改 bits 的值；有變的位元會翻面', args: { setbits: 'bits id', value: "'0110' 或數字" },
    compile(a, C) { const n = C.node(a.setbits); if (!n || n.type !== 'bits') return; n.raw.push(a.value); n.init(n.R); C.set(n, 'mix', 0); C.set(n, 'ver', n.raw.length - 1, 0.001); C.tween(n, 'mix', 1, a.dur == null ? 0.6 : +a.dur, { from: 0, delay: 0.002 }); } });

  /* ---------- flow ---------- */
  A('flow', {
    subject: 'cs', space: 'flow',
    doc: '流程／管線／分層圖：一串方框用箭頭接起來。{set:id, at:2} 標出目前在哪一步',
    props: { steps: "['取指令','解碼','執行','寫回']", dir: "'right'（預設，放不下自動改直的）｜'down'", at: '目前步驟（-1 沒有）', arrows: 'false 不畫箭頭（分層圖）' },
    state: n => ({ at: n.spec.at == null ? -1 : +n.spec.at }),
    init(n, R) {
      const s = n.spec, S = R.S, steps = s.steps || [], maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, gap = s.arrows === false ? S * 0.25 : S * 1.5;
      let tbs = steps.map(t => R.text(String(t), { size: S * 0.92, align: 'center' })), bw = tbs.map(t => t.w + S * 1.4), bh = Math.max(S * 2, ...tbs.map(t => t.h + S * 0.8));
      let down = s.dir === 'down' || bw.reduce((a, b) => a + b, 0) + gap * (steps.length - 1) > maxW;
      if (down) { const w = Math.min(maxW, Math.max(...bw, S * 4)); tbs = steps.map(t => R.text(String(t), { size: S * 0.92, maxW: w - S * 1.2, align: 'center' })); bw = steps.map(() => w); }
      const pos = []; let x = 0, y = 0;
      steps.forEach((_, i) => { const h = down ? Math.max(S * 1.9, tbs[i].h + S * 0.7) : bh; pos.push([x, y, bw[i], h]); if (down) y += h + (s.arrows === false ? S * 0.25 : S * 1.2); else x += bw[i] + gap; });
      n.f = { S, tbs, pos, down }; const last = pos[pos.length - 1] || [0, 0, 0, 0];
      n.bx = [0, 0, down ? bw[0] || 0 : last[0] + last[2], down ? last[1] + last[3] : bh];
    },
    box: n => n.bx,
    reveal: n => 0.6 + 0.3 * n.f.pos.length,
    draw(n, pen) {
      const f = n.f, N = f.pos.length, at = n.st.at;
      f.pos.forEach((b, i) => {
        const w0 = N > 1 ? i / N * 0.75 : 0, k = U.clamp(1 - Math.abs(at - i), 0, 1), col = n.st.color || K.palette[i % K.palette.length];
        pen.part(G.rect(b[0], b[1], b[2], b[3], pen.T.radius * 0.7), { stroke: k > 0.5 ? 'accent' : col, fill: k > 0.5 ? 'accent' : col, fa: 0.12 + 0.22 * k, lw: 2 + k }, w0, w0 + 0.3);
        pen.text(f.tbs[i], b[0] + b[2] / 2, b[1] + b[3] / 2, { color: 'ink' }, w0 + 0.1, w0 + 0.35);
        if (i < N - 1 && n.spec.arrows !== false) { const c = f.pos[i + 1]; if (f.down) pen.arrow(b[0] + b[2] / 2, b[1] + b[3] + 3, c[0] + c[2] / 2, c[1] - 3, { stroke: 'grey', lw: 1.8, head: 9 }, w0 + 0.25, w0 + 0.4); else pen.arrow(b[0] + b[2] + 4, b[1] + b[3] / 2, c[0] - 4, c[1] + c[3] / 2, { stroke: 'grey', lw: 1.8, head: 9 }, w0 + 0.25, w0 + 0.4); }
      });
    }
  });
})(Kinema);
