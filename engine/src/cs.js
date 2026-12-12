/* Kinema — cs：計算機概論／程式設計模組
   array（陣列：交換、比較、標記、指標）、stack／queue（推入、取出）、tree（樹：走訪）、
   bits（二進位位元：位權、翻轉）、flow（流程／管線／分層圖）
   全部是自動排版的圖表；放不下會自己縮，位移動畫預留了空間，不會撞到別人。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;

  /* ---------- array ---------- */
  A('array', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '陣列。動作：swap（兩格弧線交換）、compare（比較兩格）、mark（標顏色，例如已排序）、write（改值）、pointer（下方的 i／j 指標）',
    props: { values: '[5, 2, 9, 1]', items: '同 values（兩個名字都可以）', index: 'false 不顯示索引', name: '左邊的名稱（例如 arr）' },
    state(n) { if (!n.spec.values && Array.isArray(n.spec.items)) n.spec.values = n.spec.items; const st = {}; (n.spec.values || []).forEach((v, i) => { st['x' + i] = i; st['y' + i] = 0; st['c' + i] = null; st['v' + i] = 0; st['f' + i] = 0; }); return st; },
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

  /* ---------- pqueue：優先佇列（卡片依優先度排隊，字多長卡片就多寬，永遠不會字壓到圖） ---------- */
  const PQCOL = ['red', 'gold', 'green', 'teal', 'blue', 'purple'];
  const pqItem = v => (v && typeof v === 'object' ? { v: v.v != null ? v.v : v.name, note: v.note, pri: v.pri } : { v });
  function pqSort(n) { const sg = n.spec.order === 'max' ? -1 : 1; n.live.sort((a, b) => sg * (n.el[a].pri - n.el[b].pri) || a - b); }
  A('pqueue', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '優先佇列：每個項目是一張卡片（名稱＋說明＋優先度），自動依優先度排好，最優先的在最前面（左）。顏色依優先度自動給（最急紅色）。動作：insert（新項目從上方進來，插到該排的位置）、extract（最前面的離開）',
    props: { items: "由 {v:'A', note:'重症', pri:1} 組成的陣列（pri 越小越優先；也可只寫 'A'，優先度就是順序）", order: "'min'（預設，數字小的先）｜'max'（數字大的先）", name: '下方名稱', cap: '預留幾格', prilabel: "優先度前面的字（預設 '優先 '；給 '' 就只顯示數字）" },
    state: () => ({}),
    init(n, R) {
      const s = n.spec, S = R.S;
      if (!n.el) { n.el = (s.items || []).map((v, i) => { const e = pqItem(v); if (e.pri == null) e.pri = i + 1; e.born = true; return e; }); n.live = n.el.map((_, i) => i); pqSort(n); n.maxLen = n.el.length; }
      const pl = s.prilabel == null ? '優先 ' : String(s.prilabel);
      n.el.forEach(e => { e.tb = R.text(String(e.v), { size: S, weight: 700 }); e.nb = e.note != null ? R.text(String(e.note), { size: S * 0.78 }) : null; e.pb = R.text(pl + e.pri, { size: S * 0.66 }); });
      const pris = Array.from(new Set(n.el.map(e => e.pri))).sort((a, b) => (s.order === 'max' ? b - a : a - b));
      n.el.forEach(e => { e.col = PQCOL[Math.min(PQCOL.length - 1, pris.indexOf(e.pri))]; });
      const hasNote = n.el.some(e => e.nb), cap = Math.max(n.maxLen, +s.cap || 0, 1) + 1, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      let cw = Math.max(S * 2.6, ...n.el.map(e => Math.max(e.tb.w, e.nb ? e.nb.w : 0, e.pb.w) + S * 1.2)), k = Math.min(1, (maxW - S * 0.6) / (cap * cw));
      if (k < 1 && k > 0.5 && !n._shr) { n._shr = true; }          /* 放不下時整組等比例縮小（文字與卡片一起，比例不變） */
      const tH = Math.max(...n.el.map(e => e.tb.h), S), nH = Math.max(0, ...n.el.map(e => (e.nb ? e.nb.h : 0))), ch = hasNote ? tH + nH + S * 0.5 : S * 1.9, gap = S * 0.3;
      n.q = { S, cw, ch, cap, k, gap, tH, lift: ch + S * 1.7, tb: s.name ? R.text(String(s.name), { size: S * 0.85 }) : null, tag: R.text('最優先', { size: S * 0.7 }), hasNote };
      const nameH = n.q.tb ? n.q.tb.h + S * 0.4 : 0;
      n.bx = [0, 0, (cap * cw + S * 0.6) * k, (n.q.lift + S * 1.3 + ch + S * 1.5 + nameH) * k];
      n.el.forEach((e, i) => { if (e.born) { const sl = n.el.filter(x => x.born).map((x, j) => j); const order = n.el.map((x, j) => j).filter(j => n.el[j].born).sort((a, b) => (s.order === 'max' ? -1 : 1) * (n.el[a].pri - n.el[b].pri) || a - b); const at = order.indexOf(i); n.base['s' + i] = at; n.base['a' + i] = 1; n.base['y' + i] = 0; if (n.logic['s' + i] == null) { n.logic['s' + i] = at; n.logic['a' + i] = 1; n.logic['y' + i] = 0; } } });
    },
    box: n => n.bx,
    patchPart(spec, key, props) { const it = spec.items || [], i = it.findIndex(x => String(x && typeof x === 'object' ? (x.v != null ? x.v : x.name) : x) === String(key)); if (i < 0) return '優先佇列「' + spec.id + '」沒有「' + key + '」'; if (typeof it[i] !== 'object') it[i] = { v: it[i] }; Object.keys(props).forEach(k => { if (props[k] === null) delete it[i][k]; else it[i][k] = props[k]; }); return true; },
    readState(n) { return { 由前到後: n.el.map((e, i) => ({ e, i })).filter(o => (n.st['a' + o.i] || 0) > 0.5).sort((a, b) => n.st['s' + a.i] - n.st['s' + b.i]).map(o => String(o.e.v) + (o.e.note ? '（' + o.e.note + '）' : '') + ' 優先' + o.e.pri) }; },
    partBox(n, key) { const q = n.q, S = q.S, i = n.el.findIndex((e, j) => String(e.v) === String(key) && (n.st['a' + j] || 0) > 0.5); if (i < 0) return null; const x = S * 0.3 + n.st['s' + i] * q.cw + q.gap / 2, y = q.lift + S * 1.3 - (n.st['y' + i] || 0) * q.lift; return [x * q.k, y * q.k, (x + q.cw - q.gap) * q.k, (y + q.ch) * q.k]; },
    parts(n) {
      const q = n.q, S = q.S, st = n.st, ps = [], y0 = q.lift + S * 1.3;
      n.el.forEach((e, i) => { if ((st['a' + i] || 0) < 0.99) return; const x = S * 0.3 + st['s' + i] * q.cw + q.gap / 2, y = y0 - (st['y' + i] || 0) * q.lift, w = q.cw - q.gap, c = ps.length; ps.push({ id: '卡片 ' + e.v, kind: 'shape', solo: true, r: [x, y, x + w, y + q.ch] }); ps.push({ id: e.v, kind: 'text', solo: true, in: c, r: [x + w / 2 - e.tb.w / 2, y + S * 0.22, x + w / 2 + e.tb.w / 2, y + S * 0.22 + (e.nb ? q.tH : q.ch - S * 0.44)] }); if (e.nb) ps.push({ id: e.v + ' 的說明', kind: 'text', solo: true, in: c, r: [x + w / 2 - e.nb.w / 2, y + S * 0.22 + q.tH, x + w / 2 + e.nb.w / 2, y + S * 0.22 + q.tH + e.nb.h - S * 0.2] }); });
      return ps;
    },
    reveal: n => 0.9 + 0.15 * n.el.length,
    draw(n, pen) {
      const q = n.q, S = q.S, st = n.st, ctx = pen.ctx, W = q.cap * q.cw + S * 0.6, y0 = q.lift + S * 1.3;
      ctx.save(); ctx.scale(q.k, q.k);
      pen.line(0, y0 - S * 0.25, W, y0 - S * 0.25, { stroke: 'grey', lw: 1.4 }, 0, 0.4); pen.line(0, y0 + q.ch + S * 0.25, W, y0 + q.ch + S * 0.25, { stroke: 'grey', lw: 1.4 }, 0.1, 0.5);
      pen.arrow(S * 0.3 + q.cw * 0.5, y0 - S * 1.25, S * 0.3 + q.cw * 0.5, y0 - S * 0.4, { stroke: 'accent', lw: 2, head: 8 }, 0.5, 0.9); pen.text(q.tag, S * 0.3 + q.cw * 0.5 + S * 0.4, y0 - S * 0.85, { ax: 0, ay: 0.5, color: 'accent' }, 0.5, 1);
      n.el.forEach((e, i) => {
        const a = st['a' + i], sl = st['s' + i]; if (a == null || a <= 0.01) return;
        const x = S * 0.3 + sl * q.cw + q.gap / 2, y = y0 - (st['y' + i] || 0) * q.lift, w = q.cw - q.gap, a0 = ctx.globalAlpha, w0 = 0.2 + 0.5 * i / Math.max(1, n.el.length);
        ctx.globalAlpha = a0 * U.clamp(a, 0, 1);
        pen.part(G.rect(x, y, w, q.ch, S * 0.35), { stroke: e.col, fill: e.col, fa: 0.18 }, w0, w0 + 0.3);
        if (e.nb) { pen.text(e.tb, x + w / 2, y + S * 0.22, { ay: 0, color: 'ink' }, w0 + 0.1, w0 + 0.35); pen.text(e.nb, x + w / 2, y + S * 0.22 + q.tH, { ay: 0, color: 'ink' }, w0 + 0.15, w0 + 0.4); }
        else pen.text(e.tb, x + w / 2, y + q.ch / 2, { color: 'ink' }, w0 + 0.1, w0 + 0.35);
        if ((st['y' + i] || 0) < 0.05) pen.text(e.pb, x + w / 2, y + q.ch + S * 0.38, { ay: 0, color: e.col }, w0 + 0.2, w0 + 0.45);
        ctx.globalAlpha = a0;
      });
      if (q.tb) pen.text(q.tb, W / 2, y0 + q.ch + S * 1.75, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
      ctx.restore();
    }
  });
  V('insert', { subject: 'cs', doc: '放進優先佇列或堆積。堆積：放到最後一格後自動比較、上浮。優先佇列：先出現在隊伍上方，滑到該排的位置，後面的讓開，再落進去', args: { insert: 'pqueue 或 heap 的 id', value: '名稱／數值', note: 'pqueue：說明（選用）', pri: 'pqueue：優先度' },
    compile(a, C) {
      const n = C.node(a.insert); if (n && n.type === 'heap') { heapInsert(C, n, a.value); return; } if (!n || n.type !== 'pqueue') { if (n) C.warn('insert 只能用在 pqueue 或 heap'); return; }
      const i = n.el.length; n.el.push({ v: a.value, note: a.note, pri: a.pri == null ? i + 1 : +a.pri }); n.live.push(i); pqSort(n); n.maxLen = Math.max(n.maxLen, n.live.length); n.init(n.R);
      const at = n.live.indexOf(i), tail = n.live.length - 1;
      C.set(n, 's' + i, tail + 0.6); C.set(n, 'y' + i, 1); C.tween(n, 'a' + i, 1, 0.3, { from: 0 });
      C.tween(n, 's' + i, at, 0.35 + 0.22 * (tail - at + 1), { from: tail + 0.6, delay: 0.3, ease: 'inout' });
      const t1 = 0.3 + 0.35 + 0.22 * (tail - at + 1);
      n.live.forEach((e, k) => { if (e !== i && k > at) C.tween(n, 's' + e, k, 0.4, { delay: t1 - 0.25 }); });
      C.tween(n, 'y' + i, 0, 0.45, { from: 1, delay: t1 + 0.1, ease: 'bounce' });
    } });
  V('extract', { subject: 'cs', doc: '取出最優先的。堆積：根離開、最後一個補上、自動下沉。優先佇列：最前面離開，其餘遞補', args: { extract: 'pqueue 或 heap 的 id' },
    compile(a, C) {
      const n = C.node(a.extract); if (n && n.type === 'heap') { heapExtract(C, n); return; } if (!n || n.type !== 'pqueue') { if (n) C.warn('extract 只能用在 pqueue 或 heap'); return; } if (!n.live.length) { C.warn('extract：優先佇列「' + n.id + '」已經空了'); return; }
      const i = n.live.shift(); C.tween(n, 'y' + i, 1, 0.45, { ease: 'out' }); C.tween(n, 'a' + i, 0, 0.35, { delay: 0.3 });
      n.live.forEach((e, k) => C.tween(n, 's' + e, k, 0.45, { delay: 0.35 }));
    } });

  /* ---------- tree ---------- */
  A('tree', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '樹（二元樹或一般樹）。自動排版：值永遠在圓圈正中間、線停在圓圈邊緣、同一層的說明文字同高。節點可加 note（角色說明，放在圓圈正下方），links 畫兄弟之間的虛線。動作：visit（依序走訪）、frame／highlight 可指定單一節點（"樹id.節點"）',
    props: { root: "巢狀結構：{v:8, children:[{v:3, note:'子節點'}, {v:10, children:[{v:14}]}]}；二元樹可用 l／r；節點可加 color（色名）、fill:'solid'（實心，字會自動換成看得清楚的顏色）", items: '或給陣列（依層序，自動排成完全二元樹）', links: "兄弟／任意兩節點之間的虛線：[['B','C','兄弟節點']]", name: '下方名稱' },
    state(n) { const st = {}; let i = 0; const walk = t => { if (!t) return; st['c' + i] = null; st['f' + i] = 0; i++; kids(t).forEach(walk); }; walk(treeRoot(n)); return st; },
    init(n, R) {
      const S = R.S, list = []; let leaf = 0; const root = treeRoot(n);
      const walk = (t, d) => { const nd = { v: t.v, note: t.note, color: t.color, solid: t.fill === 'solid' || t.solid, id: t.id != null ? t.id : t.v, d, kids: [], i: list.length }; list.push(nd); const ks = kids(t); if (!ks.length) nd.x = leaf++; else { ks.forEach(k => nd.kids.push(walk(k, d + 1))); nd.x = (nd.kids[0].x + nd.kids[nd.kids.length - 1].x) / 2; if (t.l && !t.r) nd.x += 0.5; if (t.r && !t.l) nd.x -= 0.5; } return nd; };
      if (root) walk(root, 0);
      const depth = Math.max(0, ...list.map(d => d.d)), maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, span = Math.max(1, leaf - 1);
      const tbs0 = list.map(d => R.text(String(d.v), { size: S * 0.9 })), r0 = Math.max(S * 0.95, ...tbs0.map(t => t.w / 2 + S * 0.32));
      const nbs = list.map(d => (d.note != null ? R.text(String(d.note), { size: S * 0.72 }) : null)), noteW = Math.max(0, ...nbs.map(t => (t ? t.w : 0))), noteH = Math.max(0, ...nbs.map(t => (t ? t.h : 0)));
      const lk = U.arr(n.spec.links || []).map(l => ({ a: list.find(x => x.id === l[0] || x.v === l[0]), b: list.find(x => x.id === l[1] || x.v === l[1]), tb: l[2] != null ? R.text(String(l[2]), { size: S * 0.72 }) : null })).filter(l => l.a && l.b);
      const need = Math.max(r0 * 2.15, noteW + S * 0.7, ...lk.map(l => (l.tb ? (l.tb.w + Math.max(2 * r0, noteW) + S * 1.0) / Math.max(0.5, Math.abs(l.a.x - l.b.x)) : 0)));
      const side = Math.max(r0, noteW / 2), hx = Math.min(Math.max(S * 3.1, need), Math.max(need, (maxW - 2 * side) / span)), vy = Math.max(S * 3, 2 * r0 + S * 1.1) + (noteH ? noteH + S * 0.9 : 0);
      n.t = { S, r: r0, list, hx, vy, tbs: tbs0, nbs, lk, noteH };
      const minX = Math.min(0, ...list.map(d => d.x));
      list.forEach(d => { d.px = (d.x - minX) * hx + side; d.py = d.d * vy + r0; });
      n.bx = [0, 0, Math.max(...list.map(d => d.px), 0) + side, depth * vy + 2 * r0 + (noteH ? noteH + S * 0.3 : 0)];
    },
    box: n => n.bx,
    patchPart(spec, key, props) {
      const root = spec.root; let hit = null;
      const walk = t => { if (!t || hit) return; if (String(t.id != null ? t.id : t.v) === String(key) || String(t.v) === String(key)) { hit = t; return; } kids(t).forEach(walk); };
      if (root) walk(root); else if (Array.isArray(spec.items)) { const i = spec.items.findIndex(x => String(x && typeof x === 'object' ? x.v : x) === String(key)); if (i >= 0) { if (typeof spec.items[i] !== 'object') spec.items[i] = { v: spec.items[i] }; hit = spec.items[i]; } }
      if (!hit) return '樹「' + spec.id + '」沒有節點「' + key + '」';
      Object.keys(props).forEach(k => { if (props[k] === null) delete hit[k]; else hit[k] = props[k]; }); return true;
    },
    readState(n) { return { 節點: n.t.list.map(d => String(d.v) + (d.note ? '（' + d.note + '）' : '')) }; },
    partBox(n, key) { const t = n.t, d = t.list.find(x => String(x.id) === String(key) || String(x.v) === String(key)); if (!d) return null; const nb = t.nbs[d.i], w = Math.max(t.r, nb ? nb.w / 2 : 0); return [d.px - w, d.py - t.r, d.px + w, d.py + t.r + (nb ? nb.h + t.S * 0.3 : 0)]; },
    parts(n) {
      const t = n.t, S = t.S, ps = [];
      t.list.forEach((d, i) => { ps.push({ id: '節點 ' + d.v, kind: 'shape', r: [d.px - t.r, d.py - t.r, d.px + t.r, d.py + t.r] }); const tb = t.tbs[i]; ps.push({ id: '值 ' + d.v, kind: 'text', in: ps.length - 1, r: [d.px - tb.w / 2, d.py - Math.min(tb.h / 2, t.r), d.px + tb.w / 2, d.py + Math.min(tb.h / 2, t.r)] }); });
      t.list.forEach((d, i) => { const nb = t.nbs[i]; if (nb) ps.push({ id: d.v + ' 的說明', kind: 'text', r: [d.px - nb.w / 2, d.py + t.r + S * 0.3, d.px + nb.w / 2, d.py + t.r + S * 0.3 + nb.h] }); });
      t.lk.forEach(l => { if (l.tb) { const x = (l.a.px + l.b.px) / 2, y = (l.a.py + l.b.py) / 2 + S * 0.25; ps.push({ id: '連線說明', kind: 'text', r: [x - l.tb.w / 2, y, x + l.tb.w / 2, y + l.tb.h] }); } });
      return ps;
    },
    reveal: n => 0.8 + 0.12 * n.t.list.length,
    draw(n, pen) {
      const t = n.t, N = t.list.length, st = n.st, S = t.S;
      t.list.forEach((d, i) => d.kids.forEach(k => { const w0 = N > 1 ? k.i / N * 0.6 : 0, g = t.r + S * 0.12, nb = t.nbs[i]; let x1 = d.px, y1 = d.py; if (nb) y1 = d.py + t.r + S * 0.3 + nb.h + S * 0.15; const a = Math.atan2(k.py - y1, k.px - x1); if (!nb) { x1 += Math.cos(a) * g; y1 += Math.sin(a) * g; } pen.line(x1, y1, k.px - Math.cos(a) * g, k.py - Math.sin(a) * g, { stroke: 'grey', lw: 1.6 }, w0, w0 + 0.3); }));
      t.lk.forEach(l => { const A = l.a.px < l.b.px ? l.a : l.b, B = A === l.a ? l.b : l.a, a = Math.atan2(B.py - A.py, B.px - A.px), g = t.r + S * 0.25; pen.line(A.px + Math.cos(a) * g, A.py + Math.sin(a) * g, B.px - Math.cos(a) * g, B.py - Math.sin(a) * g, { stroke: 'accent', lw: 1.6, dash: [5, 5] }, 0.7, 1); if (l.tb) pen.text(l.tb, (A.px + B.px) / 2, (A.py + B.py) / 2 + S * 0.25, { ay: 0, color: 'accent' }, 0.75, 1); });
      t.list.forEach((d, i) => { const w0 = N > 1 ? i / N * 0.6 : 0, c = st['c' + i], f = st['f' + i] || 0, col = c || d.color || st.color || 'blue'; pen.part(G.circle(d.px, d.py, t.r * (1 + 0.12 * f)), { stroke: col, fill: col, fa: d.solid ? 1 : c ? 0.3 + 0.3 * f : 0.1 + 0.4 * f }, w0 + 0.1, w0 + 0.4); pen.text(t.tbs[i], d.px, d.py, { color: 'ink' }, w0 + 0.2, w0 + 0.45); if (t.nbs[i]) pen.text(t.nbs[i], d.px, d.py + t.r + S * 0.3, { ay: 0, color: 'ink' }, w0 + 0.3, w0 + 0.55); });
    }
  });
  function treeRoot(n) {
    if (n.spec.root || !Array.isArray(n.spec.items)) return n.spec.root;
    if (!n._root) { const it = n.spec.items, mk = i => (i < it.length ? Object.assign({}, typeof it[i] === 'object' ? it[i] : { v: it[i] }, { l: mk(2 * i + 1), r: mk(2 * i + 2) }) : null); n._root = mk(0); }
    return n._root;
  }

  /* ---------- heap：堆積（完全二元樹）。insert／extract 由引擎自動做上浮、下沉 ---------- */
  const hSlot = j => { const d = Math.floor(Math.log2(j + 1)), q = j + 1 - (1 << d); return [(q + 0.5) / (1 << d), d]; };
  A('heap', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '堆積（min-heap／max-heap）。給層序陣列，自動排成完全二元樹；值在圓圈正中間、線停在圓圈邊緣。動作：insert（放到最後一格，自動一路比較、上浮）、extract（取走根，最後一個補上來，自動下沉）。不用自己寫交換步驟',
    props: { items: '層序陣列，例如 [1,3,5,7,9]（要已經符合堆積性質）', order: "'min'（預設，最小的在上）｜'max'", name: '下方名稱', cap: '預留幾個節點' },
    state: n => ({ n: (n.spec.items || []).length }),
    init(n, R) {
      const s = n.spec, S = R.S;
      if (!n.el) { n.el = (s.items || []).map(v => ({ v, born: true })); n.arr = n.el.map((_, i) => i); n.maxLen = n.el.length; n.logic.n = n.el.length; const sg = s.order === 'max' ? -1 : 1; n.arr.forEach((e, j) => { if (j && sg * (n.el[n.arr[(j - 1) >> 1]].v - n.el[e].v) > 0) n.scene.warn('heap「' + n.id + '」的 items 不符合' + (s.order === 'max' ? '最大' : '最小') + '堆積：' + n.el[e].v + ' 在 ' + n.el[n.arr[(j - 1) >> 1]].v + ' 下面'); }); }
      n.el.forEach(e => { e.tb = R.text(String(e.v), { size: S * 0.95 }); });
      const cnt = Math.max(n.maxLen, +s.cap || 0, 1), D = Math.floor(Math.log2(cnt)), r = Math.max(S * 0.95, ...n.el.map(e => e.tb.w / 2 + S * 0.32)), W = (1 << D) * r * 2.5, vy = S * 2.9, top = r + S * 1.2;
      n.h = { S, r, W, vy, D, top, cnt, tb: s.name ? R.text(String(s.name), { size: S * 0.85 }) : null };
      n.bx = [0, 0, W, top + D * vy + r + (n.h.tb ? n.h.tb.h + S * 0.5 : 0)];
      n.el.forEach((e, i) => { if (e.born) { const p = hSlot(i); n.base['x' + i] = p[0]; n.base['d' + i] = p[1]; n.base['a' + i] = 1; n.base['f' + i] = 0; n.base['c' + i] = null; ['x', 'd', 'a', 'f', 'c'].forEach(k => { if (n.logic[k + i] === undefined) n.logic[k + i] = n.base[k + i]; }); } });
    },
    box: n => n.bx,
    patchPart(spec, key, props) { const it = spec.items || [], i = it.findIndex(x => String(x) === String(key)); if (i < 0) return '堆積「' + spec.id + '」沒有「' + key + '」'; if (props.v != null) it[i] = props.v; return true; },
    readState(n) { return { 層序: n.arr.filter(i => (n.st['a' + i] || 0) > 0.5).map(i => n.el[i].v) }; },
    partBox(n, key) { const h = n.h, i = n.el.findIndex((e, j) => String(e.v) === String(key) && (n.st['a' + j] || 0) > 0.5); if (i < 0) return null; const x = n.st['x' + i] * h.W, y = h.top + n.st['d' + i] * h.vy; return [x - h.r, y - h.r, x + h.r, y + h.r]; },
    parts(n) { const h = n.h, ps = []; n.el.forEach((e, i) => { if ((n.st['a' + i] || 0) < 0.99) return; const x = n.st['x' + i] * h.W, y = h.top + n.st['d' + i] * h.vy; ps.push({ id: '節點 ' + e.v, kind: 'shape', solo: true, r: [x - h.r, y - h.r, x + h.r, y + h.r] }); ps.push({ id: '值 ' + e.v, kind: 'text', solo: true, in: ps.length - 1, r: [x - e.tb.w / 2, y - Math.min(e.tb.h / 2, h.r), x + e.tb.w / 2, y + Math.min(e.tb.h / 2, h.r)] }); }); return ps; },
    reveal: n => 0.8 + 0.12 * n.el.length,
    draw(n, pen) {
      const h = n.h, st = n.st, S = h.S, ctx = pen.ctx, P = j => { const p = hSlot(j); return [p[0] * h.W, h.top + p[1] * h.vy]; }, N = Math.max(1, n.el.length);
      for (let j = 1; j < h.cnt; j++) { const al = U.clamp(st.n - j, 0, 1); if (al <= 0.01) continue; const A = P((j - 1) >> 1), B = P(j), a = Math.atan2(B[1] - A[1], B[0] - A[0]), g = h.r + S * 0.12, a0 = ctx.globalAlpha, w0 = 0.5 * j / N; ctx.globalAlpha = a0 * al; pen.line(A[0] + Math.cos(a) * g, A[1] + Math.sin(a) * g, B[0] - Math.cos(a) * g, B[1] - Math.sin(a) * g, { stroke: 'grey', lw: 1.6 }, w0, w0 + 0.3); ctx.globalAlpha = a0; }
      n.el.forEach((e, i) => {
        const al = st['a' + i]; if (al == null || al <= 0.01) return; const x = st['x' + i] * h.W, y = h.top + st['d' + i] * h.vy, f = st['f' + i] || 0, c = st['c' + i], col = c || st.color || 'blue', a0 = ctx.globalAlpha, w0 = 0.5 * i / N;
        ctx.globalAlpha = a0 * U.clamp(al, 0, 1);
        if (st.p >= 1) { ctx.fillStyle = pen.T.bg; ctx.beginPath(); ctx.arc(x, y, h.r, 0, 6.2832); ctx.fill(); }      /* 先蓋掉底下的線，節點移動時不會透出來 */
        pen.part(G.circle(x, y, h.r * (1 + 0.12 * f)), { stroke: col, fill: col, fa: (c ? 0.3 : 0.12) + 0.4 * f }, w0 + 0.1, w0 + 0.4); pen.text(e.tb, x, y, { color: 'ink' }, w0 + 0.2, w0 + 0.45);
        ctx.globalAlpha = a0;
      });
      if (h.tb) pen.text(h.tb, h.W / 2, h.top + h.D * h.vy + h.r + S * 0.5, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
    }
  });
  function heapSift(C, n, j, t, up) {
    const sg = n.spec.order === 'max' ? -1 : 1, val = k => n.el[n.arr[k]].v, flash = (e, at, col) => { C.set(n, 'c' + e, col, at); C.fn(n, 'f' + e, 0.4, u => Math.sin(Math.PI * u), { delay: at, end: 0 }); };
    const swap = (p, c) => { const ep = n.arr[p], ec = n.arr[c], pp = hSlot(p), pc = hSlot(c); [['x', 0], ['d', 1]].forEach(([k, i]) => { C.tween(n, k + ep, pc[i], 0.5, { delay: t, ease: 'inout' }); C.tween(n, k + ec, pp[i], 0.5, { delay: t, ease: 'inout' }); }); n.arr[p] = ec; n.arr[c] = ep; t += 0.6; };
    for (;;) {
      let c;
      if (up) { if (j === 0) break; c = j; j = (j - 1) >> 1; flash(n.arr[j], t, 'accent'); flash(n.arr[c], t, 'accent'); t += 0.5; if (sg * (val(j) - val(c)) <= 0) { C.set(n, 'c' + n.arr[j], null, t); break; } C.set(n, 'c' + n.arr[j], null, t); swap(j, c); }
      else { const l = 2 * j + 1, r = l + 1, L = n.arr.length; if (l >= L) break; c = r < L && sg * (val(r) - val(l)) < 0 ? r : l; flash(n.arr[j], t, 'accent'); flash(n.arr[c], t, 'accent'); t += 0.5; if (sg * (val(j) - val(c)) <= 0) { C.set(n, 'c' + n.arr[c], null, t); break; } C.set(n, 'c' + n.arr[c], null, t); swap(j, c); j = c; }
    }
    return t;
  }
  function heapInsert(C, n, value) {
    const i = n.el.length, j = n.arr.length, p = hSlot(j); n.el.push({ v: value }); n.arr.push(i); n.maxLen = Math.max(n.maxLen, n.arr.length); n.init(n.R);
    C.set(n, 'x' + i, p[0]); C.set(n, 'd' + i, p[1]); C.set(n, 'c' + i, 'accent'); C.tween(n, 'a' + i, 1, 0.35, { from: 0 }); C.tween(n, 'n', j + 1, 0.35); n.logic['f' + i] = 0;
    const t = heapSift(C, n, j, 0.55, true); C.set(n, 'c' + i, null, t + 0.3); C.end = Math.max(C.end, C.t0 + t + 0.3);
  }
  function heapExtract(C, n) {
    if (!n.arr.length) { C.warn('extract：堆積「' + n.id + '」已經空了'); return; }
    const e0 = n.arr[0], last = n.arr.pop(), L = n.arr.length;
    C.set(n, 'c' + e0, 'red'); C.tween(n, 'd' + e0, -0.42, 0.45, { ease: 'out' }); C.tween(n, 'a' + e0, 0, 0.35, { delay: 0.45 });
    let t = 0.85;
    if (L) { n.arr[0] = last; C.tween(n, 'x' + last, 0.5, 0.6, { delay: t, ease: 'inout' }); C.tween(n, 'd' + last, 0, 0.6, { delay: t, ease: 'inout' }); C.tween(n, 'n', L, 0.3, { delay: t }); t = heapSift(C, n, 0, t + 0.75, false); C.set(n, 'c' + last, null, t); }
    else C.tween(n, 'n', 0, 0.3);
    C.end = Math.max(C.end, C.t0 + t + 0.2);
  }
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
