/* Kinema — logic：數位邏輯模組
   circuit（邏輯電路：只給「誰接誰」，擺放、走線、訊號傳遞都由引擎算）
   gate（單一邏輯閘符號）、kmap（卡諾圖＋圈組）、waveform（時序圖）、truthtable（由布林式自動產生真值表）
   動作：signal（改輸入，訊號沿著線一級一級傳過去） */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;

  /* ---------- 邏輯閘外形（原點＝左側中央，寬 w 高 h），回傳 {body, extra, out:輸出點 x, pinX(y):輸入腳的 x} ---------- */
  function gateShape(kind, w, h, bub) {
    const k = String(kind || 'and').toLowerCase(), inv = /^(nand|nor|xnor|not)$/.test(k), base = k.replace(/^n(?=and|or)/, '').replace('xnor', 'xor');
    let body, extra = null, bodyW = w, pinX = () => 0;
    if (base === 'and') body = G.d(`M0 ${-h / 2} L${w - h / 2} ${-h / 2} A${h / 2} ${h / 2} 0 0 1 ${w - h / 2} ${h / 2} L0 ${h / 2} Z`);
    else if (base === 'or' || base === 'xor') {
      const x0 = base === 'xor' ? w * 0.14 : 0;
      body = G.d(`M${x0} ${-h / 2} Q${w * 0.55} ${-h / 2} ${w} 0 Q${w * 0.55} ${h / 2} ${x0} ${h / 2} Q${x0 + w * 0.24} 0 ${x0} ${-h / 2} Z`);
      if (base === 'xor') extra = G.d(`M0 ${-h / 2} Q${w * 0.24} 0 0 ${h / 2}`);
      pinX = y => { const t = (y + h / 2) / h; return (base === 'xor' ? 0 : 0) + 0.48 * w * t * (1 - t); };
    } else { bodyW = w * 0.8; body = G.d(`M0 ${-h / 2} L${bodyW} 0 L0 ${h / 2} Z`); }   /* not / buf */
    return { body, extra, bubble: inv ? G.circle(bodyW + bub, 0, bub) : null, out: bodyW + (inv ? bub * 2 : 0), pinX };
  }
  const evalGate = (kind, ins) => {
    const k = String(kind || 'and').toLowerCase(), n = ins.length, ones = ins.reduce((a, b) => a + (b ? 1 : 0), 0);
    switch (k) { case 'and': return +(ones === n); case 'nand': return +(ones !== n); case 'or': return +(ones > 0); case 'nor': return +(ones === 0); case 'xor': return ones % 2; case 'xnor': return +(ones % 2 === 0); case 'not': return +!ins[0]; default: return +!!ins[0]; }
  };

  /* ---------- circuit ---------- */
  A('circuit', {
    subject: 'logic', space: 'flow',
    doc: '邏輯電路。只要寫每個閘的種類和輸入來源，引擎自動分層擺放、直角走線（線不會穿過閘）。用 signal 動作改輸入值，訊號會一級一級傳到輸出',
    props: { inputs: "輸入名稱陣列，例如 ['A','B','C']", gates: "[{id:'g1', kind:'and|or|not|nand|nor|xor|xnor', in:['A','B']}]（in 可以是輸入名稱或其他閘的 id）", outputs: "{F:'g2'}（輸出名稱：來源）", values: '起始輸入值 {A:0,B:1}' },
    state(n) { const s = n.spec, st = { wave: 1 }; (s.inputs || []).forEach(k => { const v = s.values && s.values[k] ? 1 : 0; st['in_' + k] = v; st['pin_' + k] = v; }); return st; },
    discrete: [],
    init(n, R) {
      const s = n.spec, S = R.S, ins = s.inputs || [], gates = (s.gates || []).map(g => Object.assign({}, g, { in: U.arr(g.in) })), outs = s.outputs ? (Array.isArray(s.outputs) ? s.outputs.reduce((o, k) => (o[k] = k, o), {}) : s.outputs) : {};
      const byId = {}; gates.forEach(g => { byId[g.id] = g; });
      const lvl = {}; ins.forEach(k => { lvl[k] = 0; });
      const level = (id, seen) => { if (lvl[id] != null) return lvl[id]; const g = byId[id]; if (!g || (seen && seen.has(id))) return 0; seen = seen || new Set(); seen.add(id); return (lvl[id] = 1 + Math.max(0, ...g.in.map(x => level(x, seen)))); };
      gates.forEach(g => level(g.id)); const maxL = Math.max(0, ...gates.map(g => lvl[g.id]));
      const gw = S * 2.5, bub = S * 0.2, colW = S * 5.4, x0 = S * 2.2, rowH = S * 2.9;
      const pos = {}; ins.forEach((k, i) => { pos[k] = { x: x0, y: i * rowH, out: x0, lvl: 0 }; });
      const cols = []; for (let L = 1; L <= maxL; L++) cols.push(gates.filter(g => lvl[g.id] === L));
      cols.forEach((col, ci) => {
        col.forEach(g => { g.h = S * Math.max(1.7, 0.75 * g.in.length + 0.5) * (/^(not|buf)$/i.test(g.kind) ? 0.8 : 1); g.w = /^(not|buf)$/i.test(g.kind) ? gw * 0.72 : gw; g.want = g.in.reduce((a, x) => a + (pos[x] ? pos[x].y : 0), 0) / Math.max(1, g.in.length); });
        col.sort((a, b) => a.want - b.want); let y = -1e9;
        col.forEach(g => { g.y = Math.max(g.want, y + g.h / 2); y = g.y + g.h / 2 + S * 1.1; g.x = x0 + S * 1.6 + ci * colW + S * 1.4; g.sh = gateShape(g.kind, g.w, g.h, bub); pos[g.id] = { x: g.x, y: g.y, out: g.x + g.sh.out, lvl: lvl[g.id], g }; });
      });
      /* 走線：來源 →（來源右邊的通道）→ 水平走道 →（目標左邊的通道）→ 輸入腳。水平走道會避開中間那幾層的閘 */
      const wires = [], chan = {}, track = {};
      const lane = (key) => { chan[key] = (chan[key] || 0) + 1; return (chan[key] - 1) * S * 0.42; };
      const srcLane = {};
      const blocked = (y, L0, L1) => gates.some(g => lvl[g.id] > L0 && lvl[g.id] < L1 && Math.abs(y - g.y) < g.h / 2 + S * 0.35);
      const route = (src, tx, ty, tl) => {
        const p = pos[src]; if (!p) return null; const sl = p.lvl;
        if (srcLane[src] == null) srcLane[src] = lane('c' + sl);
        const cx1 = (sl === 0 ? x0 + S * 0.9 : p.out + S * 0.7) + srcLane[src];
        if (tl - sl <= 1) return [[p.out, p.y], [cx1, p.y], [cx1, ty], [tx, ty]];
        const cx2 = tx - S * 0.7 - lane('t' + tl);
        let cands = [ty, p.y]; const ys = gates.map(g => g.y).concat(ins.map((k, i) => i * rowH)); const lo = Math.min(...ys) - rowH, hi = Math.max(...ys) + rowH; for (let y = lo; y <= hi; y += S * 0.7) cands.push(y);
        cands = cands.filter(y => !blocked(y, sl, tl)).sort((a, b) => (Math.abs(a - p.y) + Math.abs(a - ty)) - (Math.abs(b - p.y) + Math.abs(b - ty)));
        let yh = cands.length ? cands[0] : ty; const key = Math.round(yh / (S * 0.3)); if (yh !== p.y) { track[key] = (track[key] || 0) + 1; yh += (track[key] - 1) * S * 0.4; }
        return [[p.out, p.y], [cx1, p.y], [cx1, yh], [cx2, yh], [cx2, ty], [tx, ty]];
      };
      gates.forEach(g => g.in.forEach((src, i) => { const py = g.y + (g.in.length === 1 ? 0 : (i - (g.in.length - 1) / 2) * Math.min(S * 0.75, (g.h - S * 0.5) / Math.max(1, g.in.length - 1))), pts = route(src, g.x + g.sh.pinX(py - g.y), py, lvl[g.id]); if (pts) wires.push({ src, pts, to: g.id }); else n.scene.warn('circuit「' + n.id + '」：閘 ' + g.id + ' 的輸入「' + src + '」不存在'); }));
      /* 輸出：拉到最右邊同一條直線上；彼此至少隔一行，線同樣會避開閘 */
      const lastX = Math.max(x0 + S * 3, ...gates.map(g => g.x + g.sh.out)), outX = lastX + S * 2.6, outList = [];
      const want = Object.keys(outs).map(name => ({ name, src: outs[name], p: pos[outs[name]] })).filter(o => { if (!o.p) n.scene.warn('circuit「' + n.id + '」：輸出 ' + o.name + ' 的來源「' + o.src + '」不存在'); return !!o.p; }).sort((a, b) => a.p.y - b.p.y);
      let oy = -1e9; want.forEach(o => {
        let y = Math.max(o.p.y, oy + S * 1.7); while (blocked(y, o.p.lvl, maxL + 1)) y += S * 0.5;
        oy = y; const pts = o.p.lvl >= maxL && y === o.p.y ? [[o.p.out, o.p.y], [outX, y]] : route(o.src, outX, y, maxL + 2);
        wires.push({ src: o.src, pts, out: o.name }); outList.push({ name: o.name, src: o.src, y, tb: R.text('$' + o.name + '$', { size: S }) });
      });
      wires.forEach(w => { const pts = w.pts.filter((p, i) => !i || Math.hypot(p[0] - w.pts[i - 1][0], p[1] - w.pts[i - 1][1]) > 0.01); w.sh = G.poly(pts); w.pts = pts; });
      /* 分岔點 */
      const dots = []; const bySrc = {}; wires.forEach(w => { (bySrc[w.src] = bySrc[w.src] || []).push(w); });
      Object.keys(bySrc).forEach(src => { const ws = bySrc[src]; if (ws.length < 2) return; const p = ws[0].pts[1]; if (p) dots.push({ src, x: p[0], y: pos[src].y }); });
      const allY = [].concat(...wires.map(w => w.pts.map(p => p[1])), gates.map(g => g.y - g.h / 2), gates.map(g => g.y + g.h / 2), ins.map((k, i) => i * rowH));
      const top = Math.min(...allY, 0) - S * 0.9, bot = Math.max(...allY, 0) + S * 0.9, vw = S * 1.3;
      n.c = { ins, gates, outs, outList, wires, dots, pos, lvl, maxL, x0, outX, top, S, byId, inTb: ins.map(k => R.text('$' + k + '$', { size: S })), d0: R.text('0', { size: S * 0.78 }), d1: R.text('1', { size: S * 0.78, weight: 700 }) };
      n.bx = [0, 0, outX + S * 0.5 + Math.max(0, ...outList.map(o => o.tb.w)) + vw, bot - top];
    },
    box: n => n.bx,
    reveal: n => 1.4 + 0.3 * n.c.maxL,
    /* 目前（或前一組）輸入下，每條線的值 */
    values(n, prev) { const c = n.c, val = {}; c.ins.forEach(k => { val[k] = n.st[(prev ? 'pin_' : 'in_') + k] ? 1 : 0; }); const ev = id => { if (val[id] != null) return val[id]; const g = c.byId[id]; if (!g) return 0; val[id] = 0; return (val[id] = evalGate(g.kind, g.in.map(ev))); }; c.gates.forEach(g => ev(g.id)); return val; },
    derive(n) { if (!n.c) return; const v = n.def.values(n); Object.keys(n.c.outs).forEach(k => { n.st['out_' + k] = v[n.c.outs[k]] || 0; }); },
    draw(n, pen) {
      const c = n.c, S = c.S, ctx = pen.ctx, now = n.def.values(n), old = n.def.values(n, true), wave = n.st.wave, span = c.maxL + 1.6;
      const col = v => (v ? 'accent' : 'grey');
      /* 第 L 層的來源在 wave 進行到哪裡時切換 */
      const front = L => U.clamp(wave * span - L, 0, 1), cur = id => (front(c.lvl[id] || 0) > 0.5 ? now[id] : old[id]);
      ctx.save(); ctx.translate(0, -c.top);
      const N = c.maxL + 2, wn = (L, a, b) => [U.lerp(0.02, 0.75, L / N) + a * 0.2, Math.min(1, U.lerp(0.02, 0.75, L / N) + b * 0.25)];
      c.wires.forEach(w => {
        const L = c.lvl[w.src] || 0, f = front(L), [a, b] = wn(L, 0.4, 1);
        if (now[w.src] === old[w.src] || f <= 0 || f >= 1) pen.part(w.sh, { stroke: col(f >= 1 || now[w.src] === old[w.src] ? now[w.src] : old[w.src]), lw: 2, glow: !!now[w.src] && f >= 1 }, a, b);
        else { /* 訊號正在這條線上跑：舊顏色打底，新顏色從來源端蓋過去 */
          pen.part(w.sh, { stroke: col(old[w.src]), lw: 2, glow: false }, a, b);
          ctx.save(); ctx.strokeStyle = pen.col(col(now[w.src])); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([w.sh.len * f, w.sh.len + 1]); ctx.stroke(w.sh.p2d); ctx.restore();
        }
      });
      c.dots.forEach(d => pen.part(G.circle(d.x, d.y, S * 0.14), { fill: col(cur(d.src)) }, 0.5, 1));
      c.ins.forEach((k, i) => { const y = c.pos[k].y, v = cur(k); pen.text(c.inTb[i], S * 0.1, y, { ax: 0, ay: 0.5, color: 'ink' }, 0, 0.4); pen.text(v ? c.d1 : c.d0, c.x0 - S * 0.35, y, { ax: 1, ay: 0.5, color: col(v) }, 0.1, 0.5); });
      c.gates.forEach(g => {
        const L = c.lvl[g.id], [a, b] = wn(L, 0, 1), v = cur(g.id), st = { stroke: v ? 'accent' : 'ink', fill: v ? 'accent' : 'ink', fa: v ? 0.16 : 0.05 };
        ctx.save(); ctx.translate(g.x, g.y); pen.part(g.sh.body, st, a, b); if (g.sh.extra) pen.part(g.sh.extra, { stroke: st.stroke }, a, b); if (g.sh.bubble) pen.part(g.sh.bubble, { stroke: st.stroke, fill: 'ink', fa: 0.05 }, a, b); ctx.restore();
      });
      c.outList.forEach(o => { const v = cur(o.src); pen.text(o.tb, c.outX + S * 0.4, o.y, { ax: 0, ay: 0.5, color: 'ink' }, 0.7, 1); pen.text(v ? c.d1 : c.d0, c.outX + S * 0.4 + o.tb.w + S * 0.45, o.y, { ax: 0, ay: 0.5, color: col(v) }, 0.75, 1); });
      ctx.restore();
    }
  });
  V('signal', { subject: 'logic', doc: '改 circuit 的輸入值；引擎算出每個閘的新輸出，訊號沿著線一級一級傳過去', args: { signal: 'circuit 的 id', set: '{A:1, B:0}（沒寫的輸入不變）', dur: '整段傳遞秒數（預設依層數）' },
    compile(a, C) {
      const n = C.node(a.signal); if (!n || n.type !== 'circuit') return; const ins = n.spec.inputs || [], set = a.set || {};
      Object.keys(set).forEach(k => { if (!ins.includes(k)) C.warn('signal：circuit「' + n.id + '」沒有輸入 ' + k); });
      ins.forEach(k => { C.set(n, 'pin_' + k, n.logic['in_' + k]); if (k in set) C.set(n, 'in_' + k, set[k] ? 1 : 0, 0.001); });
      C.tween(n, 'wave', 1, a.dur != null ? +a.dur : 0.7 + 0.55 * ((n.c && n.c.maxL) || 2), { from: 0, ease: 'linear', delay: 0.002 });
    } });

  /* ---------- gate：單獨一個閘的符號 ---------- */
  A('gate', {
    subject: 'logic', space: 'flow',
    doc: '單一邏輯閘符號（介紹符號用）。名稱寫在下方',
    props: { kind: 'and｜or｜not｜nand｜nor｜xor｜xnor｜buf', name: '下方文字（預設是種類的大寫）', inputs: '輸入腳數（預設 2）' },
    init(n, R) { const S = R.S, k = n.spec.kind || 'and', one = /^(not|buf)$/i.test(k); n.ni = one ? 1 : Math.max(2, +n.spec.inputs || 2); n.gh = S * (one ? 1.5 : Math.max(1.9, 0.75 * n.ni + 0.5)); n.gw = S * (one ? 1.9 : 2.7); n.sh = gateShape(k, n.gw, n.gh, S * 0.2); n.tb = R.text(n.spec.name != null ? String(n.spec.name) : k.toUpperCase(), { size: S * 0.82 }); n.S = S; n.W = Math.max(S * 1.2 + n.sh.out + S * 1.2, n.tb.w); },
    box: n => [0, 0, n.W, n.gh + n.S * 0.5 + n.tb.h],
    draw(n, pen) {
      const S = n.S, ctx = pen.ctx, c = n.st.color || 'blue', gx = (n.W - (n.sh.out + S * 2.4)) / 2 + S * 1.2;
      ctx.save(); ctx.translate(gx, n.gh / 2);
      for (let i = 0; i < n.ni; i++) { const y = n.ni === 1 ? 0 : (i - (n.ni - 1) / 2) * Math.min(S * 0.75, (n.gh - S * 0.5) / (n.ni - 1)); pen.line(-S * 1.2, y, n.sh.pinX(y), y, { stroke: 'ink', lw: 2 }, 0, 0.4); }
      pen.line(n.sh.out, 0, n.sh.out + S * 1.2, 0, { stroke: 'ink', lw: 2 }, 0.5, 0.9);
      pen.part(n.sh.body, { stroke: c, fill: c, fa: 0.14 }, 0.15, 0.85); if (n.sh.extra) pen.part(n.sh.extra, { stroke: c }, 0.3, 0.9); if (n.sh.bubble) pen.part(n.sh.bubble, { stroke: c, fill: 'ink', fa: 0.05 }, 0.5, 1);
      ctx.restore(); pen.text(n.tb, n.W / 2, n.gh + S * 0.5, { ax: 0.5, ay: 0, color: 'grey' }, 0.6, 1);
    }
  });

  /* ---------- kmap ---------- */
  const GRAY = [[0], [0, 1], [0, 1, 3, 2]];
  A('kmap', {
    subject: 'logic', space: 'flow',
    doc: '卡諾圖（2～4 變數，格雷碼順序）。groups 是要圈的組；{set:id, g:2} 依序圈出前 2 組（會處理跨邊界的圈）',
    props: { vars: "變數名稱，例如 ['A','B','C','D']（前一半是列）", ones: '值為 1 的最小項編號', dc: "don't care 的編號（顯示 X）", groups: '[{cells:[最小項編號…], color:色名}]', g: '一開始圈幾組（預設 0）' },
    state: n => ({ g: +n.spec.g || 0 }),
    init(n, R) {
      const s = n.spec, S = R.S, vars = s.vars || ['A', 'B', 'C', 'D'], nv = U.clamp(vars.length, 2, 4), nr = nv === 4 ? 2 : 1, ncv = nv - nr, rows = GRAY[nr], cols = GRAY[ncv], cs = S * 2.3;
      const bits = (v, w) => v.toString(2).padStart(w, '0');
      n.k = { S, cs, nr, ncv, rows, cols, x0: S * 2.6, y0: S * 2.4,
        corner: [R.text('$' + vars.slice(0, nr).join('') + '$', { size: S * 0.8 }), R.text('$' + vars.slice(nr, nv).join('') + '$', { size: S * 0.8 })],
        rl: rows.map(v => R.text(bits(v, nr), { size: S * 0.8 })), cl: cols.map(v => R.text(bits(v, ncv), { size: S * 0.8 })),
        cell: (r, c) => (rows[r] << ncv) | cols[c], one: R.text('1', { size: S * 1.05, weight: 700 }), zero: R.text('0', { size: S * 1.05 }), x: R.text('X', { size: S * 1.05 }),
        idx: Array.from({ length: 1 << nv }, (_, i) => R.text(String(i), { size: S * 0.4 })) };
      n.bx = [0, 0, n.k.x0 + cols.length * cs + S * 0.5, n.k.y0 + rows.length * cs + S * 0.5];
    },
    box: n => n.bx,
    reveal: () => 1.5,
    draw(n, pen) {
      const k = n.k, s = n.spec, S = k.S, cs = k.cs, R = k.rows.length, Cn = k.cols.length, ones = new Set(s.ones || []), dc = new Set(s.dc || []), ctx = pen.ctx;
      const X = c => k.x0 + c * cs, Y = r => k.y0 + r * cs;
      pen.part(G.rect(X(0), Y(0), Cn * cs, R * cs, 2), { stroke: 'ink' }, 0, 0.5);
      for (let c = 1; c < Cn; c++) pen.line(X(c), Y(0), X(c), Y(R), { stroke: 'grey', lw: 1, glow: false }, 0.15, 0.5);
      for (let r = 1; r < R; r++) pen.line(X(0), Y(r), X(Cn), Y(r), { stroke: 'grey', lw: 1, glow: false }, 0.15, 0.5);
      pen.line(X(0) - S * 1.5, Y(0) - S * 1.3, X(0), Y(0), { stroke: 'grey', lw: 1, glow: false }, 0.1, 0.4);
      pen.text(k.corner[0], X(0) - S * 1.25, Y(0) - S * 0.3, { ax: 0.5, ay: 0.5, color: 'blue' }, 0.2, 0.6); pen.text(k.corner[1], X(0) - S * 0.35, Y(0) - S * 1.05, { ax: 0.5, ay: 0.5, color: 'green' }, 0.2, 0.6);
      k.rl.forEach((t, r) => pen.text(t, X(0) - S * 0.4, Y(r) + cs / 2, { ax: 1, ay: 0.5, color: 'blue' }, 0.25, 0.65));
      k.cl.forEach((t, c) => pen.text(t, X(c) + cs / 2, Y(0) - S * 0.3, { ax: 0.5, ay: 1, color: 'green' }, 0.25, 0.65));
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) { const m = k.cell(r, c), a = 0.35 + (r * Cn + c) / (R * Cn) * 0.4; pen.text(k.idx[m], X(c) + S * 0.1, Y(r) + S * 0.05, { ax: 0, ay: 0, color: 'grey' }, a, a + 0.2); pen.text(dc.has(m) ? k.x : ones.has(m) ? k.one : k.zero, X(c) + cs / 2, Y(r) + cs / 2 + S * 0.08, { color: dc.has(m) ? 'grey' : ones.has(m) ? 'ink' : 'grey' }, a, a + 0.25); }
      if (n.st.p < 1) return;
      /* 圈組：列與欄各自拆成連續區段；跨邊界的組畫成兩個開口朝外的半圈（用裁切做出開口） */
      const runs = (set, N) => { const has = i => set.has(i); if (set.size === N) return [[0, N - 1, false, false]]; const out = []; for (let i = 0; i < N; i++) if (has(i) && !has(i - 1)) { let j = i; while (has(j + 1)) j++; out.push([i, j, false, false]); } if (out.length === 2 && out[0][0] === 0 && out[1][1] === N - 1) { out[0][2] = true; out[1][3] = true; } return out; };
      (s.groups || []).forEach((g, gi) => {
        const f = U.clamp(n.st.g - gi, 0, 1); if (f <= 0) return;
        const rs = new Set(), cc = new Set(); for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) if ((g.cells || []).includes(k.cell(r, c))) { rs.add(r); cc.add(c); }
        const col = g.color || K.palette[gi % K.palette.length], pad = S * (0.5 + 0.09 * (gi % 3));
        ctx.save(); ctx.beginPath(); ctx.rect(X(0) - 1, Y(0) - 1, Cn * cs + 2, R * cs + 2); ctx.clip();
        runs(rs, R).forEach(rr => runs(cc, Cn).forEach(cr => {
          const x = X(cr[0]) + pad - (cr[2] ? cs : 0), y = Y(rr[0]) + pad - (rr[2] ? cs : 0), w = (cr[1] - cr[0] + 1) * cs - 2 * pad + (cr[2] || cr[3] ? cs : 0), h = (rr[1] - rr[0] + 1) * cs - 2 * pad + (rr[2] || rr[3] ? cs : 0);
          const sh = G.rect(x, y, w, h, Math.min(cs * 0.42, w / 2, h / 2)), keep = pen.p; pen.p = f; pen.part(sh, { stroke: col, fill: col, fa: 0.13, lw: 2.6 }); pen.p = keep;
        }));
        ctx.restore();
      });
    }
  });

  /* ---------- waveform：時序圖 ---------- */
  A('waveform', {
    subject: 'logic', space: 'flow',
    doc: "時序圖。每個訊號用一串 0/1 表示（'x' 表示未知）；書寫時由左往右掃出來。{set:id, cursor:3} 移動時間游標",
    props: { signals: "[{name:'CLK', wave:'01010101'}, {name:'Q', wave:'00110011'}]", cursor: '游標位置（第幾格，-1 不顯示）' },
    state: n => ({ cursor: n.spec.cursor == null ? -1 : +n.spec.cursor }),
    init(n, R) {
      const S = R.S, sig = (n.spec.signals || []).map(s => ({ name: s.name, wave: String(s.wave || ''), tb: R.text('$' + String(s.name).replace(/\$/g, '') + '$', { size: S * 0.9 }) })), len = Math.max(1, ...sig.map(s => s.wave.length));
      const nameW = Math.max(S, ...sig.map(s => s.tb.w)) + S * 0.8, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, slot = U.clamp((maxW - nameW) / len, S * 0.5, S * 1.7), rowH = S * 2.3, amp = S * 1.05;
      sig.forEach((s, i) => { const y0 = i * rowH + S * 0.5, pts = []; let prev = null; for (let t = 0; t < s.wave.length; t++) { const ch = s.wave[t], y = y0 + (ch === '1' ? 0 : ch === '0' ? amp : amp / 2), x = nameW + t * slot; if (prev != null && prev !== y) pts.push([x, prev]); pts.push([x, y], [x + slot, y]); prev = y; } s.sh = pts.length ? G.poly(pts) : null; s.y0 = y0; });
      n.w = { S, sig, len, nameW, slot, rowH, amp }; n.bx = [0, 0, nameW + len * slot, sig.length * rowH];
    },
    box: n => n.bx,
    reveal: n => 1 + 0.12 * n.w.len,
    draw(n, pen) {
      const w = n.w, S = w.S, ctx = pen.ctx, p = n.st.p, H = n.bx[3];
      for (let t = 0; t <= w.len; t++) pen.line(w.nameW + t * w.slot, 0, w.nameW + t * w.slot, H, { stroke: 'grey', lw: 0.7, dash: [3, 5] }, 0, 0.3);
      w.sig.forEach((s, i) => pen.text(s.tb, 0, s.y0 + w.amp / 2, { ax: 0, ay: 0.5, color: K.palette[i % K.palette.length] }, 0, 0.3));
      /* 由左往右掃：用裁切，不用逐段計算 */
      const f = U.win(p, 0.2, 1); ctx.save(); ctx.beginPath(); ctx.rect(w.nameW - 2, -2, (w.len * w.slot + 4) * f, H + 4); ctx.clip();
      const keep = pen.p; pen.p = 1; w.sig.forEach((s, i) => { if (s.sh) pen.part(s.sh, { stroke: K.palette[i % K.palette.length], lw: 2.4 }); }); pen.p = keep; ctx.restore();
      if (n.st.cursor >= 0 && p >= 1) { const x = w.nameW + U.clamp(n.st.cursor, 0, w.len) * w.slot; pen.line(x, -S * 0.1, x, H, { stroke: 'accent', lw: 2 }); }
    }
  });

  /* ---------- truthtable：由布林式自動算 ---------- */
  function boolFn(src, vars) {
    const s = String(src).replace(/\s+/g, '').replace(/·|\*|∧/g, '&').replace(/∨/g, '|').replace(/⊕/g, '^').replace(/¬|~/g, '!'); let i = 0;
    const names = vars.slice().sort((a, b) => b.length - a.length);
    const or = () => { let a = xor(); while (s[i] === '|' || s[i] === '+') { i++; const b = xor(), a0 = a; a = e => a0(e) | b(e); } return a; };
    const xor = () => { let a = and(); while (s[i] === '^') { i++; const b = and(), a0 = a; a = e => a0(e) ^ b(e); } return a; };
    const and = () => { let a = not(); for (;;) { if (s[i] === '&') { i++; const b = not(), a0 = a; a = e => a0(e) & b(e); } else if (i < s.length && (s[i] === '(' || s[i] === '!' || names.some(v => s.startsWith(v, i)))) { const b = not(), a0 = a; a = e => a0(e) & b(e); } else return a; } };
    const not = () => { if (s[i] === '!') { i++; const a = not(); return e => +!a(e); } let a = atom(); while (s[i] === "'") { i++; const a0 = a; a = e => +!a0(e); } return a; };
    const atom = () => { if (s[i] === '(') { i++; const a = or(); if (s[i] === ')') i++; return a; } if (s[i] === '0' || s[i] === '1') { const v = +s[i++]; return () => v; } const v = names.find(x => s.startsWith(x, i)); if (!v) throw new Error('看不懂的布林式：' + src); i += v.length; return e => e[v]; };
    const f = or(); if (i < s.length) throw new Error('看不懂的布林式：' + src); return f;
  }
  K.boolFn = boolFn;
  const table = K.actors.table;
  A('truthtable', Object.assign({}, table, {
    subject: 'logic',
    doc: "真值表：給變數和布林式，引擎自動算出每一列。布林式寫法：A&B 或 AB（AND）、A|B 或 A+B（OR）、!A 或 A'（NOT）、A^B（XOR）。{set:id, hl:列號} 標出某一列",
    props: { vars: "['A','B','C']", outputs: "{F:\"A&B | !C\"}（可以多個輸出欄）", hl: '標出的列', shown: '顯示幾列' },
    state: n => ({ hl: n.spec.hl == null ? -1 : +n.spec.hl, hlCol: -1, shown: n.spec.shown == null ? 1 << (n.spec.vars || []).length : +n.spec.shown }),
    init(n, R) {
      const s = n.spec, vars = s.vars || ['A', 'B'], outs = s.outputs || {}, names = Object.keys(outs), fns = names.map(k => { try { return boolFn(outs[k], vars); } catch (e) { n.scene.warn(e.message); return () => 0; } });
      const rows = []; for (let m = 0; m < (1 << vars.length); m++) { const env = {}; vars.forEach((v, i) => { env[v] = (m >> (vars.length - 1 - i)) & 1; }); rows.push(vars.map(v => env[v]).concat(fns.map(f => (f(env) ? '**1**' : '0')))); }
      const keep = n.spec; n.spec = Object.assign({}, s, { head: vars.map(v => '$' + v + '$').concat(names.map(v => '$' + v + '$')), rows }); table.init(n, R); n.spec = keep;
    }
  }));
})(Kinema);
