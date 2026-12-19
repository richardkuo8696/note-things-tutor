/* Kinema — 學科元件包的底層
   1. K.defPack(id, {name, keys, tip})：登記一個學科包。keys 是關鍵字（中英都可），K.pickPacks(文字) 用它挑出這堂課要給畫圖模型看的包，
      只有被挑中的包會寫進系統提示（K.describe(['concept','circuits'])），學科再多也不會變貴。
   2. K.defDiagram(type, def)：寫一個「自己排版」的示意圖演員。def.build(n, D, spec, R) 用畫圖器 D 把整張圖一次算好
      （線、形狀、文字的位置全部由程式決定），引擎只負責依序寫出來、縮放、置中。所以模型只要寫高階的描述（元件、數值、名稱），
      排版、接線、避開重疊都是程式在 0 秒內算好的。
      每個示意圖演員都支援：
        step：分段出現（D.step(k) 之後畫的東西在 {set:id, step:k} 時才出現；預設全部顯示）
        hl  ：強調某一部分（D.key('名稱') 包起來的東西，在 {set:id, hl:'名稱'} 時變成強調色）
        time：會動的圖（def.live）用 {run:id, dur:秒} 讓時間往前走
   3. 自我檢查：def.parts 回傳每段文字的外框，引擎的 audit 會檢查字有沒有互相重疊。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom;

  /* ---------------- 學科包登記與挑選 ---------------- */
  K.packs = K.packs || {};
  K.defPack = function (id, o) { K.packs[id] = Object.assign({ id, name: id, keys: [], tip: '' }, o); };
  const norm = s => String(s || '').toLowerCase();
  /* 依關鍵字打分數：每個命中的關鍵字算一分，長的關鍵字（比較專一）多一點分 */
  /* 被更長的關鍵字整個包住的命中不算（例：「資料結構」裡的「結構」、「卡諾循環」裡的「卡諾」、「動詞」裡的「詞」） */
  K.scorePacks = function (text) {
    const t = norm(text), out = [], hits = [];
    Object.keys(K.packs).forEach(id => {
      const p = K.packs[id]; if (p.always) return;
      if ((p.neg || []).some(k => t.includes(norm(k)))) return;
      p.keys.forEach(k => { const kk = norm(k); if (!kk) return;
        if (/^[a-z0-9 ]+$/.test(kk)) { const re = new RegExp('(^|[^a-z])(' + kk.replace(/ /g, '\\s*') + ')(?=[^a-z]|$)', 'g'); let m; while ((m = re.exec(t))) { const a = m.index + m[1].length; hits.push({ id, kk, a, b: a + m[2].length }); if (re.lastIndex === m.index) re.lastIndex++; } }
        else { let i = t.indexOf(kk); while (i >= 0) { hits.push({ id, kk, a: i, b: i + kk.length }); i = t.indexOf(kk, i + 1); } } });
    });
    const keep = hits.filter(h => !hits.some(o => o.b - o.a > h.b - h.a && o.a <= h.a && o.b >= h.b));
    const sc = {}, seen = {};
    keep.forEach(h => { const u = h.id + '|' + h.kk; if (seen[u]) return; seen[u] = 1; sc[h.id] = (sc[h.id] || 0) + 1 + Math.min(2, h.kk.length / 4); });
    Object.keys(sc).forEach(id => out.push({ id, score: +sc[id].toFixed(2) }));
    return out.sort((a, b) => b.score - a.score);
  };
  /* 挑出最相關的幾個包（預設最多 3 個）。prefer：上一張圖用的包，同分時優先（同一堂課不會跳來跳去） */
  K.pickPacks = function (text, o) {
    o = o || {}; const max = o.max || 3, sc = K.scorePacks(text);
    if (o.prefer) [].concat(o.prefer).forEach(id => { const e = sc.find(x => x.id === id); if (e) e.score += 0.5; else if (K.packs[id] && o.sticky !== false) sc.push({ id, score: 0.4 }); });
    sc.sort((a, b) => b.score - a.score);
    const top = sc.length ? sc[0].score : 0;
    return sc.filter(x => x.score >= Math.min(1, top * 0.34)).slice(0, max).map(x => x.id);
  };
  K.packList = () => Object.keys(K.packs).map(id => ({ id, name: K.packs[id].name, actors: Object.keys(K.actors).filter(k => K.actors[k].subject === id), verbs: Object.keys(K.verbs).filter(k => K.verbs[k].subject === id) }));

  /* ---------------- 畫圖器：把一張示意圖拆成一串「圖元」 ---------------- */
  class Dia {
    constructor(R) { this.R = R; this.S = R.S; this.L = []; this.g = 0; this.sk = 0; this.k = null; }
    stage() { this.g++; return this; }               /* 之後的東西晚一點才寫出來（書寫順序） */
    step(k) { this.sk = k; return this; }             /* 之後的東西屬於第 k 段（{set:id, step:k} 時才出現） */
    key(k, fn) { const o = this.k; this.k = k == null ? null : String(k); if (fn) { fn(); this.k = o; } return this; }
    add(kind, sh, st, ex) { const o = Object.assign({ kind, sh, st: st || {}, g: this.g, s: this.sk, k: this.k }, ex); this.L.push(o); return o; }
    line(x1, y1, x2, y2, st) { return this.add('line', G.line(x1, y1, x2, y2), st, { pts: [[x1, y1], [x2, y2]] }); }
    poly(pts, closed, st) { return this.add('poly', G.poly(pts, closed), st, { pts: closed ? pts.concat([pts[0]]) : pts }); }
    rect(x, y, w, h, r, st) { return this.add('rect', G.rect(x, y, w, h, r), st, { pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]] }); }
    circle(cx, cy, r, st) { return this.add('circle', G.circle(cx, cy, r), st, { circ: [cx, cy, r] }); }
    ellipse(cx, cy, rx, ry, st) { const pts = []; for (let k = 0; k <= 36; k++) pts.push([cx + rx * Math.cos(k / 36 * 6.2832), cy + ry * Math.sin(k / 36 * 6.2832)]); return this.add('ellipse', G.ellipse(cx, cy, rx, ry), st, { pts }); }
    arc(cx, cy, r, a0, a1, st) { const pts = []; for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return this.add('arc', G.arc(cx, cy, r, a0, a1), st, { pts }); }
    curve(pts, st, closed) { /* 平滑曲線（穿過每個點） */
      const p = new Path2D(); let len = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const P = closed ? pts.concat(pts.slice(0, 2)) : pts;
      p.moveTo(P[0][0], P[0][1]);
      for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c; p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); len += Math.hypot(c[0] - b[0], c[1] - b[1]); }
      P.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      return this.add('curve', { p2d: p, len: len * 1.05 || 1, box: [x0, y0, x1, y1] }, st, { pts: P });
    }
    arrow(x1, y1, x2, y2, st) { return this.add('arrow', null, st, { a: [x1, y1, x2, y2], pts: [[x1, y1], [x2, y2]], sh: { box: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)] } }); }
    /* SVG path：以 (x,y) 為左上角、縮放 k 倍 */
    path(d, x, y, k, st) { const s0 = G.d(String(d)), M = new DOMMatrix([k, 0, 0, k, x, y]), p = new Path2D(); p.addPath(s0.p2d, M); const b = s0.box; return this.add('path', { p2d: p, len: s0.len * k, box: [x + b[0] * k, y + b[1] * k, x + b[2] * k, y + b[3] * k] }, st); }
    dot(x, y, r, c) { return this.add('circle', G.circle(x, y, r), { f: c || 'accent', fa: 1, c: null }, { circ: [x, y, r], solid: true }); }
    /* 文字：回傳外框 [x0,y0,x1,y1]。o：size（字級倍率）、ax/ay（對齊 0~1）、c（色名）、weight、maxW、bg（底下墊背景色，蓋住線） */
    text(str, x, y, o) {
      o = o || {}; const tb = this.R.text(String(str == null ? '' : str), { size: this.S * (o.size || 1), weight: o.weight, maxW: o.maxW, align: o.align });
      const ax = o.ax == null ? 0.5 : o.ax, ay = o.ay == null ? 0.5 : o.ay, box = [x - tb.w * ax, y - tb.h * ay, x - tb.w * ax + tb.w, y - tb.h * ay + tb.h];
      this.add('text', null, o, { tb, str: String(str), x, y, box, ax, ay, sh: { box } }); return box;
    }
    /* 目前畫面上的障礙物：文字外框、線段（看不見的、純填色的不算） */
    obstacles(skip) {
      const out = [];
      this.L.forEach(p => { if (skip && skip(p)) return; const st = p.st; if (p.kind === 'text') { out.push(p.box); return; } if (st.c === null && !st.f) return; if (st.c === null && st.f && p.kind !== 'circle') return;
        let pts = p.pts; if (p.circ) { pts = []; for (let k = 0; k <= 24; k++) pts.push([p.circ[0] + p.circ[2] * Math.cos(k / 24 * 6.2832), p.circ[1] + p.circ[2] * Math.sin(k / 24 * 6.2832)]); }
        if (!pts) return; for (let i = 1; i < pts.length; i++) out.push({ seg: [pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]] }); });
      return out;
    }
    /* 自動擺標籤：在 (x,y) 附近找一個不壓到任何已畫東西的位置（候選：o.cands，或自動產生一圈圈的方位） */
    label(str, x, y, o) {
      o = o || {}; const S = this.S, [w, h] = this.measure(str, o), r0 = o.r == null ? S * 0.35 : o.r;
      let cands = o.cands;
      if (!cands) { cands = []; const dirs = o.dirs || [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]]; for (let ring = 0; ring < 5; ring++) dirs.forEach(d => { const L = Math.hypot(d[0], d[1]) || 1, dx = d[0] / L, dy = d[1] / L, rr = r0 + ring * S * 0.55; cands.push([x + dx * (rr + w / 2), y + dy * (rr + h / 2)]); }); }
      const obs = this.obstacles(o.skip).concat(o.avoid || []), c = K.placeText(this, str, cands, obs, o);   /* o.avoid：之後才會畫的線段／外框，先讓開 */
      /* 實在找不到乾淨的位置（只壓到線）：字底下墊一塊背景色，線從字後面穿過，仍然看得清楚 */
      this.text(str, c[0], c[1], Object.assign({}, o, { ax: c[2] == null ? 0.5 : c[2], ay: c[3] == null ? 0.5 : c[3], bg: o.bg || (K._placeCost > 0 && K._placeCost < 25) }));
      return c;
    }
    /* 在目前整張圖的正下方置中寫一行字（說明、公式、結果），自動接在最下面不重疊 */
    foot(str, o) { o = o || {}; const bb = this.bounds(); return this.text(str, o.x != null ? o.x : (bb[0] + bb[2]) / 2, bb[3] + this.S * (o.gap == null ? 0.45 : o.gap), Object.assign({ ay: 0 }, o)); }
    measure(str, o) { o = o || {}; const tb = this.R.text(String(str == null ? '' : str), { size: this.S * (o.size || 1), weight: o.weight, maxW: o.maxW }); return [tb.w, tb.h]; }
    bounds() {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      this.L.forEach(p => { const b = p.sh && p.sh.box; if (!b) return; const w = p.kind === 'text' ? 0 : (p.st.lw || 2) / 2 + (p.kind === 'arrow' ? 6 : 0); x0 = Math.min(x0, b[0] - w); y0 = Math.min(y0, b[1] - w); x1 = Math.max(x1, b[2] + w); y1 = Math.max(y1, b[3] + w); });
      if (x0 > x1) { x0 = y0 = 0; x1 = y1 = 10; } return [x0, y0, x1, y1];
    }
  }
  K.Dia = Dia;

  /* 兩個外框是否重疊（留 1px） */
  const hit = (a, b, m) => { m = m == null ? 1 : m; return a[0] < b[2] - m && a[2] > b[0] + m && a[1] < b[3] - m && a[3] > b[1] + m; };
  K.boxHit = hit;
  /* 文字擺位：在候選位置裡挑第一個不撞到已佔用區域的（回傳 [x,y,ax,ay]） */
  /* 線段是否穿過外框 */
  const segHit = (b, s) => { const m = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 3)); for (let i = 0; i <= m; i++) { const x = s[0] + (s[2] - s[0]) * i / m, y = s[1] + (s[3] - s[1]) * i / m; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; } return false; };
  K.segHit = segHit;
  /* taken 裡可以放外框 [x0,y0,x1,y1] 或線段 {seg:[x1,y1,x2,y2]}；全部候選都撞到時挑撞得最少的 */
  K.placeText = function (D, str, cands, taken, o) {
    o = o || {}; const [w, h] = D.measure(str, o); let best = null, bc = 1e9;
    for (const c of cands) { const ax = c[2] == null ? 0.5 : c[2], ay = c[3] == null ? 0.5 : c[3], b = [c[0] - w * ax - 2, c[1] - h * ay - 2, c[0] - w * ax + w + 2, c[1] - h * ay + h + 2]; let cost = 0, tx = 0; for (const t of taken) { if (t.seg) { if (segHit(b, t.seg)) cost++; } else if (hit(b, t, 0)) { cost += 25; tx++; } if (cost >= bc) break; } if (cost < bc) { bc = cost; best = [c, b]; if (!cost) break; } }
    K._placeCost = bc; taken.push(best[1]); return best[0];
  };
  /* 線段（貼著 t 的方向）旁邊的標籤候選點：垂直方向推開剛好不碰線的距離 */
  K.sideCands = function (D, str, x1, y1, x2, y2, o) {
    const [w, h] = D.measure(str, o || {}), L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L, d = Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2 + 5, out = [];
    [0.5, 0.35, 0.65, 0.22, 0.78].forEach(t => { const mx = x1 + (x2 - x1) * t, my = y1 + (y2 - y1) * t; out.push([mx + nx * d, my + ny * d], [mx - nx * d, my - ny * d]); });
    return out;
  };

  /* ---------------- 示意圖演員 ---------------- */
  /* 模型常在步驟裡用 set 改示意圖的「設定」（例如 {set:'sd', shift:{supply:2}}），但設定是畫圖時才用的：
     先把這些 set 收成「版本」放回演員（__vars），步驟裡換成 {set:id, ver:k}，畫圖器每個版本各畫一張，到那一步再切過去 */
  K.hoistSets = function (spec) {
    if (!spec || !Array.isArray(spec.actors) || !Array.isArray(spec.steps)) return spec;
    /* 示意圖自己排版：模型給的 at（世界座標）只會讓兩張圖疊在一起，一律交給版面配置 */
    const by = {}; spec.actors.forEach(a => { const d = a && K.actors[a.type]; if (d && d.isDiagram) { by[a.id] = { a, d }; if (a.at != null && !(d.props && 'at' in d.props)) delete a.at; if ('shown' in a && !(d.props && 'shown' in d.props)) { a.step = a.shown; delete a.shown; } } });
    /* {hl:'id'} 沒寫 set：模型把 hl 當成動作 → 當成 highlight（找得到部位就框部位） */
    const fixHl = acts => (acts || []).forEach(x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x.do)) fixHl(x.do); if (x.hl != null && x.set == null && !Object.keys(x).some(k => k !== 'hl' && k !== 'dur' && K.verbs[k])) { x.highlight = x.hl; delete x.hl; } });
    spec.steps.forEach(st => st && fixHl(st.do));
    if (!Object.keys(by).length) return spec;
    const keep = { set: 1, dur: 1, ease: 1, delay: 1, step: 1, hl: 1, time: 1, ver: 1, speed: 1, color: 1, x: 1, y: 1, ro: 1, s: 1, op: 1, rot: 1 };
    const walk = acts => (acts || []).forEach(x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x.do)) walk(x.do); const e = by[x.set]; if (!e) return;
      if ('shown' in x && !(e.d.props && 'shown' in e.d.props)) { x.step = x.shown; delete x.shown; }   /* list 的 shown 用在示意圖上＝分段 step */
      const live = e.d.state ? Object.keys(e.d.state({ spec: e.a, scene: {} }) || {}) : [];
      const mv = Object.keys(x).filter(k => !keep[k] && !live.includes(k) && e.d.props && k in e.d.props); if (!mv.length) return;
      const v = {}; mv.forEach(k => { v[k] = x[k]; delete x[k]; }); e.a.__vars = (e.a.__vars || []).concat([v]); x.ver = e.a.__vars.length; });
    spec.steps.forEach(st => st && walk(st.do));
    return spec;
  };
  K.defDiagram = function (type, def) {
    const st0 = def.state;
    const props = Object.assign({}, def.props || {});
    if (!def.noStep) props.step = props.step || '分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）';
    if (def.keys) props.hl = props.hl || ('強調某部分：' + def.keys);
    if (def.live) props.speed = props.speed || '動畫速度倍率（預設 1）';
    K.defActor(type, Object.assign({}, def, {
      space: 'flow', props,
      state(n) { const s = n.spec, o = { step: s.step == null ? 99 : +s.step, hl: s.hl == null ? null : String(s.hl), time: 0, ver: 0 }; return Object.assign(o, st0 ? st0(n) : {}); },
      discrete: ['hl', 'ver'].concat(def.discrete || []),
      isDiagram: true,
      init(n, R) {
        /* 每個版本（K.hoistSets 把步驟裡改設定的 set 變成版本）各畫一張，外框取聯集，切換版本時位置不跳 */
        const mk = sp => { const D = new Dia(R); D.n = n; n.D = D; try { def.build(n, D, sp, R); } catch (e) { n.scene.warn(type + '「' + n.id + '」畫不出來：' + (e && e.message || e)); D.L.length = 0; D.text('（' + type + '）', 0, 0); } return D; };
        let sp = n.spec; n.Ds = [mk(sp)]; (n.spec.__vars || []).forEach(v => { sp = Object.assign({}, sp, v); n.Ds.push(mk(sp)); });
        const D = n.D = n.Ds[0], bs = n.Ds.map(d => d.bounds()), b = [Math.min(...bs.map(x => x[0])), Math.min(...bs.map(x => x[1])), Math.max(...bs.map(x => x[2])), Math.max(...bs.map(x => x[3]))], pad = R.S * 0.25; n.ox = b[0] - pad; n.oy = b[1] - pad; n.w = b[2] - b[0] + pad * 2; n.h = b[3] - b[1] + pad * 2;
        n.G = Math.max(0, ...D.L.map(p => p.g));
        if (def.after) def.after(n, D, R);
      },
      box: n => [0, 0, n.w, n.h],
      reveal: n => U.clamp(0.8 + 0.25 * n.G + (def.slow || 0), 0.8, 3),
      /* 引擎 audit 用：每段文字的外框（字不可以互相重疊） */
      parts(n) { return n.D.L.filter(p => p.kind === 'text' && !p.st.solo).map((p, i) => ({ id: String(p.str || ('文字' + i)).slice(0, 16), kind: 'text', r: [p.box[0] - n.ox, p.box[1] - n.oy, p.box[2] - n.ox, p.box[3] - n.oy] })); },
      partBox(n, key) {
        const ps = n.D.L.filter(p => p.k === String(key)); if (!ps.length) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        ps.forEach(p => { const b = p.sh && p.sh.box; if (!b) return; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
        return [x0 - n.ox, y0 - n.oy, x1 - n.ox, y1 - n.oy];
      },
      draw(n, pen) {
        if (n.Ds && n.Ds.length > 1) n.D = n.Ds[Math.max(0, Math.min(n.Ds.length - 1, Math.round(+n.st.ver || 0)))];
        const ctx = pen.ctx, a0 = ctx.globalAlpha, GG = n.G + 1, step = n.st.step, hl = n.st.hl;
        ctx.save(); ctx.translate(-n.ox, -n.oy);
        for (const p of n.D.L) {
          const vis = p.s > 0 ? U.clamp(step - p.s + 1, 0, 1) : 1; if (vis <= 0) continue;
          const a = GG > 1 ? (p.g / GG) * 0.72 : 0, b = Math.min(1, a + (GG > 1 ? 0.42 : 1)), on = hl != null && p.k === hl, s = p.st;
          ctx.globalAlpha = a0 * vis * (s.op == null ? 1 : s.op) * (hl != null && p.k != null && !on && def.dimOthers ? 0.4 : 1);
          if (p.kind === 'text') { if (s.bg) { const pp = U.win(n.st.p, a, b); if (pp > 0) { const q = p.box, al = ctx.globalAlpha; ctx.globalAlpha = al * Math.min(1, pp * 2) * 0.88; ctx.fillStyle = pen.T.bg; const rr = G.rect(q[0] - 3, q[1] - 1, q[2] - q[0] + 6, q[3] - q[1] + 2, 4); ctx.fill(rr.p2d); ctx.globalAlpha = al; } } pen.text(p.tb, p.x, p.y, { ax: p.ax, ay: p.ay, color: on ? 'accent' : (s.c || 'ink') }, a, b); continue; }
          const sc0 = s.c === null ? null : (s.c || (s.f ? null : n.st.color || 'ink')), style = { stroke: sc0 && on ? 'accent' : sc0, fill: s.f ? (on ? 'accent' : s.f) : null, fa: s.fa == null ? 0.22 : s.fa, lw: (s.lw || 2) * (on ? 1.5 : 1), dash: s.dash || null, glow: s.glow === undefined ? undefined : s.glow };
          if (p.kind === 'arrow') { pen.arrow(p.a[0], p.a[1], p.a[2], p.a[3], { stroke: style.stroke || 'ink', lw: style.lw, head: s.head || 10, dash: style.dash }, a, b); continue; }
          pen.part(p.sh, style, a, b);
        }
        ctx.globalAlpha = a0;
        if (def.paint) { ctx.save(); ctx.globalAlpha = a0 * U.clamp(n.st.p * 1.3, 0, 1); def.paint(n, pen, n.D); ctx.restore(); }
        if (def.live && n.st.p >= 1) { ctx.save(); def.live(n, pen, n.st.time * (n.spec.speed == null ? 1 : +n.spec.speed), n.D); ctx.restore(); }
        ctx.restore(); ctx.globalAlpha = a0;
      }
    }));
  };

  /* ---------------- 小工具（給各學科包用） ---------------- */
  K.pk = {
    arr: v => (v == null ? [] : Array.isArray(v) ? v : [v]),
    num: (v, d) => { const x = parseFloat(v); return isFinite(x) ? x : d; },
    str: (v, d) => (v == null || v === '' ? (d == null ? '' : d) : String(v)),
    clamp: U.clamp, lerp: U.lerp,
    /* 小數格式：最多 digits 位、去掉尾巴的 0 */
    fmt(v, digits) { if (!isFinite(v)) return '—'; const s = (+v).toFixed(digits == null ? 2 : digits); return s.indexOf('.') >= 0 ? s.replace(/0+$/, '').replace(/\.$/, '') : s; },
    /* 工程記號：1500 → 1.5k */
    eng(v, unit) { if (!isFinite(v)) return '—'; const a = Math.abs(v), P = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'μ'], [1e-9, 'n'], [1e-12, 'p']]; for (const [m, s] of P) if (a >= m * 0.9999 || m === 1e-12) return K.pk.fmt(v / m, 3 - Math.floor(Math.log10(Math.max(1, Math.abs(v / m))))) + ' ' + s + (unit || ''); return String(v); },
    pal: i => K.palette[i % K.palette.length],
    cols: ['blue', 'yellow', 'green', 'red', 'teal', 'gold', 'purple']
  };
  K.pk.col = i => K.pk.cols[((i % 7) + 7) % 7];
})(Kinema);
