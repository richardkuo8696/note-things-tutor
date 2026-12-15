/* Kinema — scene：演員節點、畫筆、時間軸編譯、排版（分區／鏡頭自動取景／標籤避讓）、重疊檢查
   流程：new Scene(spec) → 建節點 → 編譯時間軸（世界座標，跟畫面大小無關）
        → layout(W,H) 排版（跟畫面大小有關，可重複呼叫）→ evaluate(t) 算出某一刻的狀態 → 由 player 畫出來 */
(function (K) {
  'use strict';
  const U = K.util, RAD = Math.PI / 180, ZERO = [0, 0, 0, 0];

  /* ================= 節點 ================= */
  class Node {
    constructor(spec, def, scene) {
      this.id = spec.id; this.type = def.type; this.def = def; this.spec = spec; this.scene = scene;
      const flowType = def.space === 'flow';
      this.space = flowType && !spec.at ? 'flow' : 'world';
      this.unit = flowType ? 'px' : (def.unit || 'world');
      this.zone = this.space === 'flow' ? (spec.in || null) : 'stage';
      this.z = spec.z != null ? spec.z : (def.z || 0);
      const at = spec.at || [0, 0];
      this.base = { x: +at[0] || 0, y: +at[1] || 0, rot: +spec.rot || 0, s: isFinite(+spec.scale) && spec.scale !== null && spec.scale !== "" ? +spec.scale : 1, op: spec.opacity == null ? 1 : +spec.opacity, p: 0, dx: 0, dy: 0, glow: 0, bk: 0, gpart: null, color: spec.color || def.color || null };
      if (def.state) Object.assign(this.base, def.state(this));
      this.st = Object.assign({}, this.base); this.logic = Object.assign({}, this.base);
      this.tracks = {}; this.spans = []; this.fx = 0; this.fy = 0; this.fk = 1; this.maxW = Infinity; this.pad = null;
      this.label = spec.label != null && !def.ownLabel ? { text: String(spec.label), slot: spec.labelAt || null, fixed: !!spec.labelAt, box: null } : null;
      this.deps = def.deps ? def.deps(this) : [];
      this.auto = true;   /* 沒被 show 點名的演員，開場自動進場 */
    }
    init(R) { this.R = R; this.pad = null; if (this.def.init) this.def.init(this, R); if (this.label) this.label.box = R.text(this.label.text, { size: R.S * 0.86 }); }
    box() { return this.def.box ? this.def.box(this, this.R) : ZERO; }
    pivot() {
      if (this.unit !== 'px') return ZERO;
      const b = this.box(), a = this.spec.anchor || 'center';
      return [a === 'left' ? b[0] : a === 'right' ? b[2] : (b[0] + b[2]) / 2, a === 'top' ? b[1] : a === 'bottom' ? b[3] : (b[1] + b[3]) / 2];
    }
    revealDur() { const d = this.def.reveal ? this.def.reveal(this) : 0.8; return U.clamp(d, 0.3, 3); }
    visible() { return this.st.p > 0 && this.st.op > 0.01; }
    /* 世界座標下的範圍（world 單位的部分會跟鏡頭縮放，l/t/r/b 是固定的 px） */
    item() {
      const st = this.st, b = this.box(), pad = this.pad || ZERO, x = st.x + st.dx, y = st.y * this.scene.ys + st.dy;
      if (this.unit === 'world') { const q = K.xformBox(b, st.s, -st.rot * RAD); return { x0: x + q[0], y0: y - q[3], x1: x + q[2], y1: y - q[1], l: -pad[0], t: -pad[1], r: pad[2], b: pad[3] }; }
      const pv = this.pivot(), q = K.xformBox([b[0] - pv[0], b[1] - pv[1], b[2] - pv[0], b[3] - pv[1]], st.s, -st.rot * RAD);
      return { x0: x, y0: y, x1: x, y1: y, l: q[0], t: q[1], r: q[2], b: q[3] };
    }
    /* 具名錨點（世界座標）：c l r t b，或演員自己定義的（例如 gate 的 out） */
    anchor(name) {
      const st = this.st, b = this.box(), A = this.def.anchors ? this.def.anchors(this) : null;
      let p = A && A[name];
      if (!p) { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; p = { c: [cx, cy], l: [b[0], cy], r: [b[2], cy], t: [cx, b[1]], b: [cx, b[3]], o: [0, 0] }[name || 'c'] || [cx, cy]; }
      const a = -st.rot * RAD, c = Math.cos(a), s = Math.sin(a), k = this.unit === 'world' ? st.s : 0;
      return [st.x + st.dx + (p[0] * c - p[1] * s) * k, st.y * this.scene.ys + st.dy - (p[0] * s + p[1] * c) * k];
    }
    activeAt(t) { for (const s of this.spans) if (t >= s[0] - 0.02 && t <= s[1] + 0.02) return true; return false; }
  }
  K.Node = Node;

  /* ================= 畫筆：所有演員都用它畫，才會有一致的筆觸與書寫效果 ================= */
  class Pen {
    constructor(R) { this.R = R; }
    begin(ctx, n, u, dpr) { this.fills = []; this.ctx = ctx; this.n = n; this.p = n.st.p; this.u = u; this.dpr = dpr || 1; this.T = this.R.T; this.Q = this.R.Q; return this; }
    col(c) { return K.color(this.T, c); }
    px(v) { return v / this.u; }
    /* 畫一個形狀。style：{stroke, fill, lw, fa(填色不透明度), dash, glow:false}；a,b：在整體進度中的哪一段出現 */
    part(sh, style, a, b) {
      let p = this.p; if (a != null) p = U.win(p, a, b); if (p <= 0 || !sh) return;
      const ctx = this.ctx, u = this.u, a0 = ctx.globalAlpha, T = this.T;
      const stroke = style.stroke ? this.col(style.stroke) : null, fill = style.fill ? this.col(style.fill) : null;
      const lw = (style.lw || T.lw) / u, fa = style.fa == null ? 1 : style.fa;
      if (fill && fa > 0.3 && sh.box && this.fills) this.fills.push({ b: sh.box, c: K.mix(T.bg, fill, Math.min(1, fa)) });      /* 記下這塊底色，等一下寫在上面的字要跟它比對比 */
      const gq = this.Q.glow, soft = gq === 'soft' && stroke && T.glow && style.glow !== false && !style.dash;
      const glow = stroke && T.glow && gq === true && style.glow !== false && !style.dash;
      ctx.lineCap = style.cap || 'round'; ctx.lineJoin = 'round';
      if (p >= 1 || this.Q.write === 'fade' || style.dash) {
        const al = p >= 1 ? 1 : p;
        if (fill) { ctx.globalAlpha = a0 * fa * al; ctx.fillStyle = fill; ctx.fill(sh.p2d); }
        if (stroke) {
          ctx.globalAlpha = a0 * al; ctx.strokeStyle = stroke; ctx.lineWidth = lw;
          if (style.dash) ctx.setLineDash(style.dash.map(v => v / u));
          if (glow) { ctx.shadowColor = stroke; ctx.shadowBlur = 7 * T.glow * this.dpr; }
          if (soft) { ctx.globalAlpha = a0 * al * 0.2 * T.glow; ctx.lineWidth = lw * 2.8; ctx.stroke(sh.p2d); ctx.globalAlpha = a0 * al; ctx.lineWidth = lw; }   /* 便宜的柔光：底下墊一條寬的半透明線，不用模糊 */
          ctx.stroke(sh.p2d);
          if (glow) ctx.shadowBlur = 0;
          if (style.dash) ctx.setLineDash([]);
        }
        ctx.globalAlpha = a0; return;
      }
      /* 書寫中：先描邊（0→70%），再填色（40%→100%）；只有填色的形狀會先出現一條細邊再淡掉 */
      const sp = U.win(p, 0, 0.7), fp = U.win(p, 0.4, 1);
      if (fill && fp > 0) { ctx.globalAlpha = a0 * fa * fp; ctx.fillStyle = fill; ctx.fill(sh.p2d); }
      ctx.strokeStyle = stroke || fill; ctx.lineWidth = stroke ? lw : Math.min(lw, 1.4 / u);
      ctx.globalAlpha = a0 * (stroke ? 1 : 1 - fp);
      if (ctx.globalAlpha > 0.01) { ctx.setLineDash([sh.len * sp, sh.len + 1]); ctx.stroke(sh.p2d); ctx.setLineDash([]); }
      ctx.globalAlpha = a0;
    }
    line(x1, y1, x2, y2, style, a, b) { this.part(K.geom.line(x1, y1, x2, y2), style, a, b); }
    /* 箭頭（線＋實心箭頭），head 是 px */
    arrow(x1, y1, x2, y2, style, a, b) {
      const h = (style.head || 11) / this.u, ang = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
      if (L < 1e-9) return;
      const bx = x2 - Math.cos(ang) * Math.min(h * 0.8, L), by = y2 - Math.sin(ang) * Math.min(h * 0.8, L);
      const aa = a == null ? 0 : a, bb = b == null ? 1 : b, mid = aa + (bb - aa) * 0.75;
      this.part(K.geom.line(x1, y1, bx, by), style, aa, mid);
      const hh = Math.min(h, L), w = hh * 0.42;
      const head = K.geom.poly([[x2, y2], [x2 - Math.cos(ang) * hh + Math.sin(ang) * w, y2 - Math.sin(ang) * hh - Math.cos(ang) * w], [x2 - Math.cos(ang) * hh - Math.sin(ang) * w, y2 - Math.sin(ang) * hh + Math.cos(ang) * w]], true);
      this.part(head, { fill: style.stroke, glow: false }, mid, bb);
    }
    /* 文字。box 由 R.text() 排好；ax/ay：0 左／上、0.5 置中、1 右／下 */
    text(box, x, y, o, a, b) {
      let p = this.p; if (a != null) p = U.win(p, a, b); if (p <= 0 || !box) return;
      o = o || {}; const ctx = this.ctx, u = this.u, ax = o.ax == null ? 0.5 : o.ax, ay = o.ay == null ? 0.5 : o.ay;
      ctx.save(); ctx.translate(x, y); if (u !== 1) ctx.scale(1 / u, 1 / u);
      let tc = o.raw || this.col(o.color);
      /* 字寫在有底色的形狀上：對比不到 3 就自動換成墨色或背景色中比較清楚的那個（深色圓圈上的字不會再看不見） */
      if (this.fills && this.fills.length) { for (let i = this.fills.length - 1; i >= 0; i--) { const f = this.fills[i], b = f.b; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) { const cr = K.contrast(tc, f.c); if (cr != null && cr < 3) { const a1 = K.contrast(this.T.ink, f.c) || 0, a2 = K.contrast(this.T.bg, f.c) || 0; tc = a1 >= a2 ? this.T.ink : this.T.bg; this.fixes = (this.fixes | 0) + 1; } break; } } }
      K.text.draw(ctx, box, -box.w * ax, -box.h * ay, p, { color: tc, col: c => this.col(c), mode: this.Q.write });
      ctx.restore();
    }
  }
  K.Pen = Pen;

  /* ================= 時間軸 ================= */
  function valAt(list, t, base) {
    for (let i = list.length - 1; i >= 0; i--) {
      const tr = list[i]; if (tr.t0 > t) continue;
      if (tr.set !== undefined) return tr.set;
      const d = tr.t1 - tr.t0, u = d <= 0 ? 1 : U.clamp((t - tr.t0) / d, 0, 1);
      return tr.fn ? tr.fn(u, Math.min(t, tr.t1) - tr.t0) : tr.a + (tr.b - tr.a) * tr.e(u);
    }
    return base;
  }

  /* 編譯器：動詞用它把「要做什麼」變成時間軸上的軌道 */
  class Compiler {
    constructor(scene) { this.scene = scene; this.t0 = 0; this.end = 0; }
    warn(m) { this.scene.warn(m); }
    node(id) { const n = this.scene.byId[id] || K.partOwner(this.scene, id); if (!n) this.warn('找不到演員「' + id + '」'); return n; }
    nodes(v) { if (v === 'all') return this.scene.nodes.filter(n => !n.sys); return U.arr(v).map(id => this.node(id)).filter(Boolean); }
    cur(n, prop) { return n.logic[prop]; }
    _push(n, prop, tr) { (n.tracks[prop] || (n.tracks[prop] = [])).push(tr); if (tr.t1 > this.end) this.end = tr.t1; if (tr.t1 > tr.t0) n.spans.push([tr.t0, tr.t1]); else n.spans.push([tr.t0, tr.t0 + 0.05]); }
    /* 數值補間 */
    tween(n, prop, to, dur, o) {
      o = o || {}; const t0 = this.t0 + (o.delay || 0), list = n.tracks[prop];
      const a = o.from != null ? o.from : list && list.length ? valAt(list, t0, n.base[prop]) : n.logic[prop];
      this._push(n, prop, { t0, t1: t0 + Math.max(0, dur), a: a == null ? 0 : a, b: to, e: K.easeOf(o.ease) });
      n.logic[prop] = to; return t0 + dur;
    }
    /* 函數軌道：f(u, 秒) → 值（物理運動、抖動用） */
    fn(n, prop, dur, f, o) {
      o = o || {}; const t0 = this.t0 + (o.delay || 0);
      this._push(n, prop, { t0, t1: t0 + dur, fn: f });
      n.logic[prop] = o.end !== undefined ? o.end : f(1, dur); return t0 + dur;
    }
    /* 瞬間切換（非數值，或不需要過場） */
    set(n, prop, val, delay) { const t0 = this.t0 + (delay || 0); this._push(n, prop, { t0, t1: t0, set: val }); n.logic[prop] = val; }
    show(n, how, dur, delay) {
      delay = delay || 0; if (n.logic.p >= 1 && n.logic.op > 0) return this.t0 + delay;
      how = how || n.def.how || 'write';
      if (n.logic.op !== 1 && how !== 'fade') this.set(n, 'op', n.base.op || 1, delay);
      if (how === 'fade') { this.set(n, 'p', 1, delay); return this.tween(n, 'op', n.base.op || 1, dur || 0.5, { delay, from: 0, ease: 'out' }); }
      if (how === 'slide' || how === 'drop') {      /* slide：從下方滑進來；drop：從上面掉下來彈一下 */
        this.set(n, 'p', 1, delay); const off = n.space === 'flow' ? (how === 'drop' ? -46 : 34) : (how === 'drop' ? -1.1 : 0.8) * (n.space === 'flow' ? 1 : -1), d0 = n.logic.dy;
        this.tween(n, 'op', n.base.op || 1, Math.min(0.35, dur || 0.5), { delay, from: 0, ease: 'out' });
        return this.tween(n, 'dy', d0, dur || (how === 'drop' ? 0.75 : 0.55), { delay, from: d0 + off, ease: how === 'drop' ? 'bounce' : 'out' });
      }
      if (how === 'pop') { this.set(n, 'p', 1, delay); const s = n.logic.s; return this.tween(n, 's', s, dur || 0.5, { delay, from: 0, ease: 'back' }); }
      return this.tween(n, 'p', 1, dur || n.revealDur(), { delay, from: 0, ease: 'inOut' });
    }
    hide(n, dur, delay) {
      delay = delay || 0; if (n.logic.p <= 0) return this.t0 + delay;
      const op = n.logic.op, e = this.tween(n, 'op', 0, dur || 0.4, { delay, ease: 'in' });
      this.set(n, 'p', 0, delay + (dur || 0.4)); this.set(n, 'op', op, delay + (dur || 0.4) + 0.001); return e;
    }
    /* 臨時加一個輔助演員（例如拋體的軌跡線、碰撞的火花） */
    add(spec) { const n = this.scene.addNode(spec); if (n) { n.auto = false; n.aux = true; } return n; }
    /* 執行一個動作物件 */
    run(a) {
      for (const k in a) { const v = K.verbs[k]; if (v) { v.compile(a, this); return true; } }
      this.warn('看不懂的動作：' + JSON.stringify(a).slice(0, 80)); return false;
    }
  }
  K.Compiler = Compiler;

  /* ================= 場景 ================= */
  class Scene {
    constructor(spec, env) {
      this.spec = spec = spec || {}; this.warnings = []; this.nodes = []; this.byId = {}; this.steps = []; this.duration = 0;
      this.T = env.T; this.Q = env.Q; this.inset = env.inset || {};
      this.cam = { s: 1, z: 1, ox: 0, oy: 0 }; this.zones = {};
      /* ys：有座標軸而且 y 範圍跟 x 範圍差很多時，y 方向另外縮放（位置用資料座標，形狀不變形） */
      this.ys = 1; const w0 = spec.world || {}, ax = (spec.actors || []).find(a => a && a.type === 'axes');
      /* 12/15（Richard 截圖：半徑 2 的圓在 y 軸到 3）：只有「純函數圖」才可以壓 y 方向；
         場上有圓、多邊形、箭頭、角度等幾何圖形時一律等比例，否則圓、角度、長度都會跟刻度對不上。
         另外 x、y 範圍差不多（0.4～1.2 倍，含正方形）時不壓。 */
      const FN = /^(axes|plot|point|tangent|secant|area|riemann|text|formula|list|table|readout|dot|brace)$/;
      if (w0.yscale) this.ys = +w0.yscale; else if (ax && ax.x && ax.y && (spec.actors || []).every(a => !a || FN.test(a.type))) { const rx = ax.x[1] - ax.x[0], ry = ax.y[1] - ax.y[0], asp = ry / rx; if (rx > 0 && ry > 0 && (asp < 0.4 || asp > 1.2)) this.ys = 0.62 * rx / ry; }
      /* 系統節點：鏡頭、標題、字幕 */
      this.camNode = { id: '@cam', sys: true, base: { m: 0, ra: null, rb: null }, st: {}, logic: { m: 0, ra: null, rb: null }, tracks: {}, spans: [], activeAt: Node.prototype.activeAt };
      try { if (K.stripEmoji && K.stripEmoji(spec)) this.warnings.push('場景裡有表情符號（emoji），已經拿掉：畫面一律用引擎的圖形，不用 emoji'); } catch (e) { }
      try { if (K.hoistSets) K.hoistSets(spec); } catch (e) { }
      (spec.actors || []).forEach(a => this.addNode(a));
      if (spec.title) { const n = this.addNode({ id: '@title', type: 'text', text: String(spec.title), size: 1.3, weight: 700, in: 'title' }); n.sys = true; }
      this.caps = [];
      (spec.steps || []).forEach((s, i) => { if (s && s.caption) { const n = this.addNode({ id: '@cap' + i, type: 'text', text: String(s.caption), in: 'caption', align: 'center', color: 'grey' }); n.sys = true; n.auto = false; this.caps.push({ i, n }); } });
      const hasWorld = this.nodes.some(n => n.space === 'world' && !n.sys);
      this.hasWorld = hasWorld;
      this.nodes.forEach(n => { if (n.space === 'flow' && !n.zone) n.zone = hasWorld ? 'side' : 'stage'; if (n.space === 'flow' && n.zone === 'stage' && hasWorld) { n.zone = 'side'; } });
      this.buildR(900, 560); this.nodes.forEach(n => n.init(this.R));
      this.compile();
    }
    warn(m) { if (!this.warnings.includes(m)) this.warnings.push(m); }
    addNode(a) {
      if (!a || typeof a !== 'object') return null;
      const spec = Object.assign({}, a); if (!spec.type) spec.type = 'text';
      const def = K.actors[spec.type];
      if (!def) { this.warn('沒有「' + spec.type + '」這種演員（已略過）。可用：' + Object.keys(K.actors).join('、')); return null; }
      if (!spec.id) spec.id = U.uid(spec.type);
      if (this.byId[spec.id]) { this.warn('演員 id 重複：' + spec.id); spec.id = U.uid(spec.id + '_'); }
      const n = new Node(spec, def, this); this.nodes.push(n); this.byId[spec.id] = n;
      if (this.R) { if (n.space === 'flow' && !n.zone) n.zone = this.hasWorld ? 'side' : 'stage'; n.init(this.R); }
      return n;
    }
    buildR(W, H) {
      const S = U.clamp(Math.sqrt(W * H) / 34, 13, 26), T = this.T, Q = this.Q;
      this.R = { W, H, S, T, Q, col: c => K.color(T, c), text: (str, o) => { o = o || {}; return K.text.layout(str, Object.assign({ font: T.font }, o, { size: o.size || S })); } };
      this.pen = new Pen(this.R);
    }
    /* 世界座標點：[x,y]、'id'、'id.錨點' */
    point(ref) {
      if (Array.isArray(ref)) return [+ref[0] || 0, (+ref[1] || 0) * this.ys];
      const m = String(ref).split('.'), n = this.byId[m[0]]; if (!n) return [0, 0];
      return n.anchor(m[1] || 'c');
    }

    /* ---------- 編譯時間軸 ---------- */
    compile() {
      const C = new Compiler(this), steps = this.spec.steps || [];
      /* 被 show 點名的演員開場先藏起來 */
      steps.forEach(s => U.arr(s && s.do).forEach(a => { if (a && a.show != null) U.arr(a.show).forEach(id => { const n = this.byId[id]; if (n) n.auto = false; }); }));
      this.nodes.forEach(n => { if (n.spec.show === false || n.spec.hidden) n.auto = false; });
      /* 開場：標題先寫，其餘自動進場的演員依序出現（不會同時冒出來） */
      let t = 0.15; C.t0 = t;
      const title = this.byId['@title']; if (title) { title.auto = false; t = C.show(title, 'write', 0.8) + 0.1; }
      const autos = this.nodes.filter(n => n.auto && !n.sys); let lag = autos.length > 8 ? 0.08 : 0.16, end = t;
      autos.forEach((n, i) => { C.t0 = t + i * lag; end = Math.max(end, C.show(n, n.spec.how)); });
      t = autos.length ? end + 0.35 : t;
      this.intro = t;
      let prevCap = null;
      steps.forEach((s, si) => {
        s = s || {}; const st = { i: si, t0: t, cue: s.wait === 'cue' || s.cue === true };
        C.end = t;
        const cap = this.caps.find(c => c.i === si);
        if (cap) { C.t0 = t; let d = 0; if (prevCap) { C.hide(prevCap.n, 0.2); d = 0.2; } C.show(cap.n, 'fade', 0.35, d); prevCap = cap; }
        let at = t + (cap ? 0.15 : 0); const stag = s.lag == null ? 0.14 : +s.lag;
        U.arr(s.do).forEach((a, i) => {
          if (!a || typeof a !== 'object') return;
          C.t0 = at + (+a.delay || 0); const e0 = C.end; C.end = C.t0; C.run(a);
          const e = C.end; C.end = Math.max(e0, e);
          at = s.seq ? e + (s.gap == null ? 0.1 : +s.gap) : at + stag;
        });
        st.t1 = Math.max(C.end, t + 0.3);
        const read = cap ? Math.min(3, 0.6 + String(s.caption).length * 0.07) : 0.5;
        st.t2 = st.t1 + (s.hold != null ? +s.hold : read);
        t = st.t2; this.steps.push(st);
      });
      this.duration = t + 0.2;
      this.nodes.concat([this.camNode]).forEach(n => { for (const k in n.tracks) n.tracks[k].sort((a, b) => a.t0 - b.t0); n.spans.sort((a, b) => a[0] - b[0]); });
      this.times = null;
    }
    evaluate(t) {
      for (const n of this.nodes) { const st = n.st, b = n.base; for (const k in b) st[k] = b[k]; for (const k in n.tracks) st[k] = valAt(n.tracks[k], t, b[k]); }
      for (const n of this.nodes) if (n.def.derive) n.def.derive(n);
      const c = this.camNode; for (const k in c.base) c.st[k] = c.base[k]; for (const k in c.tracks) c.st[k] = valAt(c.tracks[k], t, c.base[k]);
      this.t = t;
    }
    sampleTimes(max) {
      const out = new Set([0, this.duration]); this.steps.forEach(s => { out.add(s.t0); out.add(s.t1); out.add(s.t2); });
      const step = Math.max(0.2, this.duration / (max || 160)); for (let t = 0; t < this.duration; t += step) out.add(+t.toFixed(3));
      return Array.from(out).sort((a, b) => a - b);
    }

    /* ---------- 排版 ---------- */
    layout(W, H) {
      this.buildR(W, H); const R = this.R, S = R.S, ins = this.inset;
      const m = U.clamp(Math.min(W, H) * 0.04, 10, 28);
      let x0 = m + (ins.left || 0), y0 = m + (ins.top || 0), x1 = W - m - (ins.right || 0), y1 = H - m - (ins.bottom || 0);
      const Z = this.zones = {}, gap = m * 0.7;
      const byZone = z => this.nodes.filter(n => n.space === 'flow' && n.zone === z);
      this.nodes.forEach(n => { n.maxW = Infinity; n.fk = 1; });
      /* 標題區 */
      const title = this.byId['@title'];
      if (title) { title.maxW = x1 - x0; title.init(R); const b = title.box(); Z.title = [x0, y0, x1, y0 + b[3]]; title.fx = x0 + (b[2] - b[0]) / 2; title.fy = y0 + b[3] / 2; y0 += b[3] + gap * 0.6; }
      /* 字幕區：固定留兩行的高度，每一句各自縮到放得下 */
      if (this.caps.length) {
        const ch = S * 1.36 * 2; Z.caption = [x0, y1 - ch, x1, y1];
        this.caps.forEach(c => { const n = c.n; n.maxW = x1 - x0; n.fitH = ch; n.init(R); n.fx = (x0 + x1) / 2; n.fy = y1 - ch / 2; });
        y1 -= ch + gap * 0.6;
      }
      /* 側欄：橫向畫面放右邊，直向放下面 */
      const side = byZone('side');
      if (side.length) {
        const land = (x1 - x0) / (y1 - y0) > 1.15 || !this.hasWorld && (x1 - x0) > 520;
        if (land) { let w = U.clamp((x1 - x0) * 0.36, 180, 420); side.forEach(n => { n.maxW = w; n.init(R); }); w = U.clamp(Math.max.apply(0, side.map(n => n.box()[2] - n.box()[0])) + 2, Math.min(w, 150), w); Z.side = [x1 - w, y0, x1, y1]; x1 -= w + gap * 1.6; }
        else { const h = (y1 - y0) * 0.4; Z.side = [x0, y1 - h, x1, y1]; y1 -= h + gap; }
        this.flow(side, Z.side, 'left');
      }
      Z.stage = [x0, y0, x1, y1];
      const stageFlow = byZone('stage');
      if (stageFlow.length) this.arrange(stageFlow, Z.stage);
      this.nodes.forEach(n => { if (n.space === 'world') { n.maxW = Infinity; n.init(R); } });
      /* 鏡頭取景 → 標籤避讓 → 再取景一次 */
      this.times = this.sampleTimes(84);
      if (this.hasWorld) { this.nodes.forEach(n => { if (n.label && !n.label.fixed) n.label.slot = n.def.labelAt || 'N'; }); this.fit(); this.solveLabels(); this.fit(); }
      else { this.cam = { s: 1, z: 1, ox: (x0 + x1) / 2, oy: (y0 + y1) / 2 }; }
      this._report = null;                       /* 版面檢查改成「有人要看才算」，不佔開場第一格的時間 */
      if (this.t != null) this.evaluate(this.t);
      return this;
    }
    get report() { if (!this._report) { const t = this.t; this._report = this.audit(); if (t != null) this.evaluate(t); } return this._report; }
    set report(v) { this._report = v; }
    /* 直向堆疊（側欄）：放不下就整區等比例縮小（縮小後可用寬度變大，重新換行） */
    flow(nodes, zone, align) {
      const R = this.R, W = zone[2] - zone[0], H = zone[3] - zone[1], g = R.S * 0.7;
      /* 太寬的那一個自己縮；整欄太高才全部一起縮（縮小後可用寬度變大，重新換行） */
      let ks = [], gk = 1;
      for (let it = 0; it < 4; it++) {
        nodes.forEach(n => { n.maxW = W / gk; n.init(R); });
        ks = nodes.map(n => { const b = n.box(); return Math.min(1, (W / gk) / Math.max(1, b[2] - b[0])); });
        const h = nodes.reduce((s, n, i) => s + (n.box()[3] - n.box()[1]) * ks[i], 0) + g * (nodes.length - 1);
        if (h * gk <= H + 0.5) break;
        gk = Math.max(0.45, gk * Math.max(0.7, H / (h * gk)) * 0.98);
        if (gk <= 0.45) { this.warn('側欄內容太多，字已縮到最小，請減少條目或拆成兩個場景'); break; }
      }
      if (ks.some(k => k * gk < 0.5)) this.warn('側欄有一行太長（已縮小），請改短或換行');
      let y = zone[1];
      nodes.forEach((n, i) => { const b = n.box(), k = ks[i] * gk, w = (b[2] - b[0]) * k, h = (b[3] - b[1]) * k; n.fk = k; n.fx = align === 'left' ? zone[0] + w / 2 : (zone[0] + zone[2]) / 2; n.fy = y + h / 2; y += h + g * gk; });
    }
    /* 沒有世界座標的場景：圖表類演員自動排成一列／一欄，置中，放不下就等比例縮小 */
    arrange(nodes, zone) {
      const R = this.R, W = zone[2] - zone[0], H = zone[3] - zone[1], g = R.S * 1.5, mode = this.spec.arrange || 'auto';
      nodes.forEach(n => { n.maxW = W; n.init(R); });
      const sz = () => nodes.map(n => { const b = n.box(); return [b[2] - b[0], b[3] - b[1]]; });
      let d = sz();
      const rowW = d.reduce((s, v) => s + v[0], 0) + g * (d.length - 1), rowH = Math.max.apply(0, d.map(v => v[1]));
      const colW = Math.max.apply(0, d.map(v => v[0])), colH = d.reduce((s, v) => s + v[1], 0) + g * (d.length - 1);
      const kr = Math.min(1, W / rowW, H / rowH), kc = Math.min(1, W / colW, H / colH);
      const row = mode === 'row' || (mode !== 'column' && nodes.length > 1 && kr >= kc - 0.02 && kr > 0.8);
      let k = row ? kr : kc;
      if (!row && k < 1) { /* 一欄放不下：縮小後重新換行一次 */ nodes.forEach(n => { n.maxW = W / k; n.init(R); }); d = sz(); const w2 = Math.max.apply(0, d.map(v => v[0])), h2 = d.reduce((s, v) => s + v[1], 0) + g * (d.length - 1); k = Math.min(1, W / w2, H / h2); }
      /* 內容很少的圖（樹、堆積、優先佇列…）放大到佔舞台約七成，不要小小一個擠在中間 */
      if (k >= 1) { const w1 = row ? rowW : colW, h1 = row ? rowH : colH, TEXTY = { text: 1, formula: 1, list: 1, readout: 1 }, cap = nodes.some(n => n.def.grow) ? 2.6 : nodes.some(n => !TEXTY[n.type]) ? 2 : 1.35; k = U.clamp(Math.min(W * 0.66 / w1, H * 0.74 / h1), 1, cap); }
      if (k < 0.5) this.warn('舞台內容太多（縮到 ' + Math.round(k * 100) + '%），請拆成兩個場景');
      const tw = row ? d.reduce((s, v) => s + v[0], 0) + g * (d.length - 1) : Math.max.apply(0, d.map(v => v[0])), th = row ? Math.max.apply(0, d.map(v => v[1])) : d.reduce((s, v) => s + v[1], 0) + g * (d.length - 1);
      let x = (zone[0] + zone[2]) / 2 - tw * k / 2, y = (zone[1] + zone[3]) / 2 - th * k / 2;
      nodes.forEach((n, i) => {
        n.fk = k;
        if (row) { n.fx = x + d[i][0] * k / 2; n.fy = (zone[1] + zone[3]) / 2; x += (d[i][0] + g) * k; }
        else { n.fx = (zone[0] + zone[2]) / 2; n.fy = y + d[i][1] * k / 2; y += (d[i][1] + g) * k; }
      });
    }
    labelItem(n, h, slot, resolved) {
      if (n.def.labelHost && !resolved) h = n.def.labelHost(n, h) || h;
      const L = n.label, w = L.box.w, hh = L.box.h, g = 6, cxw = (h.x0 + h.x1) / 2, cyw = (h.y0 + h.y1) / 2, cl = (h.l + h.r) / 2, ct = (h.t + h.b) / 2;
      switch (slot) {
        case 'S': return { x0: cxw, x1: cxw, y0: h.y0, y1: h.y0, l: cl - w / 2, r: cl + w / 2, t: h.b + g, b: h.b + g + hh };
        case 'E': return { x0: h.x1, x1: h.x1, y0: cyw, y1: cyw, l: h.r + g, r: h.r + g + w, t: ct - hh / 2, b: ct + hh / 2 };
        case 'W': return { x0: h.x0, x1: h.x0, y0: cyw, y1: cyw, l: h.l - g - w, r: h.l - g, t: ct - hh / 2, b: ct + hh / 2 };
        case 'NE': return { x0: h.x1, x1: h.x1, y0: h.y1, y1: h.y1, l: h.r + 2, r: h.r + 2 + w, t: h.t - hh - 2, b: h.t - 2 };
        case 'NW': return { x0: h.x0, x1: h.x0, y0: h.y1, y1: h.y1, l: h.l - 2 - w, r: h.l - 2, t: h.t - hh - 2, b: h.t - 2 };
        case 'SE': return { x0: h.x1, x1: h.x1, y0: h.y0, y1: h.y0, l: h.r + 2, r: h.r + 2 + w, t: h.b + 2, b: h.b + 2 + hh };
        case 'SW': return { x0: h.x0, x1: h.x0, y0: h.y0, y1: h.y0, l: h.l - 2 - w, r: h.l - 2, t: h.b + 2, b: h.b + 2 + hh };
        case 'C': return { x0: cxw, x1: cxw, y0: cyw, y1: cyw, l: cl - w / 2, r: cl + w / 2, t: ct - hh / 2, b: ct + hh / 2 };
        default: return { x0: cxw, x1: cxw, y0: h.y1, y1: h.y1, l: cl - w / 2, r: cl + w / 2, t: h.t - g - hh, b: h.t - g };
      }
    }
    itemRect(it, c) { c = c || this.cam; return [c.ox + c.z * (it.x0 * c.s + it.l), c.oy + c.z * (-it.y1 * c.s + it.t), c.ox + c.z * (it.x1 * c.s + it.r), c.oy + c.z * (-it.y0 * c.s + it.b)]; }
    /* 某節點目前的畫面外框 */
    rectOf(n, c) {
      if (n.space === 'flow') { const b = n.box(), st = n.st, k = n.fk * st.s, w = (b[2] - b[0]) * k / 2, h = (b[3] - b[1]) * k / 2, x = n.fx + st.dx * n.fk, y = n.fy + st.dy * n.fk; return [x - w, y - h, x + w, y + h]; }
      return this.itemRect(n.item(), c);
    }
    labelRect(n, c) { return this.itemRect(this.labelItem(n, n.item(), n.label.slot), c); }
    /* 鏡頭取景：把整段時間軸上所有東西出現過的範圍都算進來，找出放得下的最大比例尺 */
    fit() {
      const Z = this.zones.stage, items = [], W = Z[2] - Z[0], H = Z[3] - Z[1], world = this.spec.world || {};
      const stage = this.nodes.filter(n => n.space === 'world');
      for (const t of this.times) { this.evaluate(t); for (const n of stage) { if (!n.visible() || n.def.noFit) continue; const it = n.item(); items.push(it); if (n.label) items.push(this.labelItem(n, it, n.label.slot)); } }
      if (world.view) items.push({ x0: world.view[0], x1: world.view[1], y0: world.view[2], y1: world.view[3], l: 0, t: 0, r: 0, b: 0 });
      if (!items.length) { this.cam = { s: 60, z: 1, ox: (Z[0] + Z[2]) / 2, oy: (Z[1] + Z[3]) / 2 }; return; }
      const ext = s => { let L = 1e9, Rr = -1e9, T = 1e9, B = -1e9; for (const it of items) { const l = it.x0 * s + it.l, r = it.x1 * s + it.r, t = -it.y1 * s + it.t, b = -it.y0 * s + it.b; if (l < L) L = l; if (r > Rr) Rr = r; if (t < T) T = t; if (b > B) B = b; } return [L, T, Rr, B]; };
      const cap = W / (world.minSpan || 3);
      let z = 1, s = 0, e = null;
      for (; z >= 0.35; z -= 0.08) {
        const w = W / z, h = H / z, e0 = ext(1e-6);
        if (e0[2] - e0[0] > w || e0[3] - e0[1] > h) continue;
        let lo = 1e-6, hi = cap; const eh = ext(hi);
        if (eh[2] - eh[0] <= w && eh[3] - eh[1] <= h) lo = hi;
        else for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, em = ext(mid); if (em[2] - em[0] <= w && em[3] - em[1] <= h) lo = mid; else hi = mid; }
        s = lo; e = ext(s); break;
      }
      if (!e) { z = 0.35; s = 1e-6; e = ext(s); this.warn('舞台上的東西太多，放不下'); }
      if (z < 0.6) this.warn('舞台內容太擠（縮到 ' + Math.round(z * 100) + '%），請減少演員或拆成兩個場景');
      this.cam = { s, z, ox: (Z[0] + Z[2]) / 2 - z * (e[0] + e[2]) / 2, oy: (Z[1] + Z[3]) / 2 - z * (e[1] + e[3]) / 2 };
    }
    /* 標籤避讓：每個標籤在八個方位裡挑「跟別人重疊最少、不出界」的位置 */
    solveLabels() {
      const labeled = this.nodes.filter(n => n.label && n.space === 'world'); if (!labeled.length) return;
      const Z = this.zones.stage, stage = this.nodes.filter(n => n.space === 'world'), times = this.times.filter((_, i) => i % Math.ceil(this.times.length / 40) === 0);
      const SLOTS = ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW'];
      const frames = times.map(t => { this.evaluate(t); return stage.filter(n => n.visible() && !n.def.noFit).map(n => ({ n, it: n.def.labelHost ? n.def.labelHost(n, n.item()) || n.item() : n.item(), r: this.rectOf(n), soft: !!n.def.soft, obs: n.def.obstacles ? n.def.obstacles(n).map(o => this.itemRect(o)) : null })); });
      const chosen = new Map();
      for (const n of labeled) {
        if (n.label.fixed) { chosen.set(n, n.label.slot); continue; }
        const pref = n.def.labelSlots || SLOTS; let best = pref[0], bc = Infinity;
        pref.forEach((slot, si) => {
          let cost = si * 2;
          for (const fr of frames) {
            const me = fr.find(f => f.n === n); if (!me) continue;
            const r = this.itemRect(this.labelItem(n, me.it, slot, true));
            cost += 12 * (Math.max(0, Z[0] - r[0]) + Math.max(0, r[2] - Z[2]) + Math.max(0, Z[1] - r[1]) + Math.max(0, r[3] - Z[3])) * (r[3] - r[1]);
            for (const f of fr) {
              if (f.obs) { if (f.n !== n || n.def.selfObs) for (const o of f.obs) cost += 3 * U.rectArea(r, o); } else if (f.n !== n) cost += U.rectArea(r, f.r) * (f.soft ? 0.15 : 1);
              const s2 = chosen.get(f.n); if (f.n !== n && s2) cost += 4 * U.rectArea(r, this.itemRect(this.labelItem(f.n, f.it, s2, true)));
            }
          }
          if (cost < bc - 1e-6) { bc = cost; best = slot; }
        });
        n.label.slot = best; chosen.set(n, best);
      }
    }
    /* 檢查：有沒有東西出界、有沒有字疊在一起。回傳 {errors, soft}（給測試與操作者自我修正用） */
    audit() {
      const errors = new Set(), soft = new Set(), Z = this.zones, tol = 2;
      const zoneOf = n => (n.space === 'world' ? Z.stage : Z[n.zone]) || [0, 0, this.R.W, this.R.H];
      const out = (r, z) => r[0] < z[0] - tol || r[1] < z[1] - tol || r[2] > z[2] + tol || r[3] > z[3] + tol;
      const times = this.times || this.sampleTimes(160);
      for (const t of times) {
        this.evaluate(t); const cam = this.camAt(), zoomed = this.camNode.st.m > 0.001, texts = [], bodies = [];
        for (const n of this.nodes) {
          if (!n.visible()) continue; const s0 = n.st.s; if (s0 > n.base.s) n.st.s = n.base.s; const r = this.rectOf(n, cam), z = zoneOf(n); n.st.s = s0;
          if (!zoomed && !n.def.noFit && out(r, z)) errors.add('「' + n.id + '」超出' + (n.space === 'world' ? '舞台' : n.zone) + '範圍');
          const isText = n.unit === 'px';
          /* 演員內部自我檢查（樹的說明、卡片上的字…）：字要在它的框裡、字不壓到別的字或別的圖形 */
          if (n.def.parts && n.st.p >= 1) {
            const ps = n.def.parts(n), hit = (a, b) => a[0] < b[2] - 1 && a[2] > b[0] + 1 && a[1] < b[3] - 1 && a[3] > b[1] + 1;
            ps.forEach((a, i) => {
              if (a.in != null) { const b = ps[a.in].r; if (a.r[0] < b[0] - 1 || a.r[2] > b[2] + 1 || a.r[1] < b[1] - 1 || a.r[3] > b[3] + 1) errors.add('「' + n.id + '」裡的「' + a.id + '」超出它的框'); }
              if (a.kind !== 'text' || a.solo) return;
              ps.forEach((b, j) => { if (j === i || b.solo || a.in === j || (b.kind === 'text' && j < i)) return; if (hit(a.r, b.r)) errors.add('「' + n.id + '」裡的「' + a.id + '」和「' + b.id + '」重疊'); });
            });
          }
          (isText ? texts : bodies).push({ n, r, id: n.id });
          if (n.label && n.space === 'world') { const lr = this.labelRect(n, cam); if (!zoomed && out(lr, z)) errors.add('「' + n.id + '」的標籤超出舞台'); texts.push({ n, r: lr, id: n.id + ' 的標籤', own: n }); }
        }
        for (let i = 0; i < texts.length; i++) {
          for (let j = i + 1; j < texts.length; j++) { const a = texts[i], b = texts[j]; if (a.n === b.n) continue; if (a.n.sys && b.n.sys && a.n.zone === b.n.zone) continue; if (U.rectArea(a.r, b.r) > 6) errors.add('「' + a.id + '」和「' + b.id + '」的文字重疊'); }
          for (const b of bodies) { const a = texts[i]; if (a.own === b.n || a.n === b.n || b.n.def.soft || a.n.def.over) continue; if (U.rectArea(a.r, b.r) > 12) soft.add('「' + a.id + '」蓋到「' + b.id + '」'); }
        }
      }
      return { errors: Array.from(errors), soft: Array.from(soft) };
    }
    /* 目前的鏡頭（含 focus 動作造成的推近） */
    camAt() {
      const c = this.cam, m = this.camNode.st.m; if (!m || m <= 0) return c;
      const Z = this.zones.stage, W = Z[2] - Z[0], H = Z[3] - Z[1];
      const fitRect = [(Z[0] - c.ox) / (c.z * c.s), -(Z[3] - c.oy) / (c.z * c.s), (Z[2] - c.ox) / (c.z * c.s), -(Z[1] - c.oy) / (c.z * c.s)];
      const ra = this.camNode.st.ra || fitRect, rb = this.camNode.st.rb || fitRect, r = [0, 1, 2, 3].map(i => U.lerp(ra[i], rb[i], m));
      const s = Math.min(W / Math.max(1e-6, r[2] - r[0]), H / Math.max(1e-6, r[3] - r[1])) / c.z;
      return { s, z: c.z, ox: (Z[0] + Z[2]) / 2 - c.z * s * (r[0] + r[2]) / 2, oy: (Z[1] + Z[3]) / 2 + c.z * s * (r[1] + r[3]) / 2 };
    }
  }
  K.Scene = Scene;
  /* 線段沿途的小障礙物（世界座標、y 向上），讓標籤避開「線」而不是避開整個外框 */
  K.segItems = function (x1, y1, x2, y2, n, pad) {
    const out = []; pad = pad == null ? 5 : pad; n = n || 8;
    for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; out.push({ x0: x, x1: x, y0: y, y1: y, l: -pad, t: -pad, r: pad, b: pad }); }
    return out;
  };

  /* ================= 通用動詞 ================= */
  const V = K.defVerb;
  V('show', { doc: '讓演員出現', args: { show: 'id 或 id 陣列', how: "'write'（預設，描邊再填色）｜'fade'｜'pop'（彈出）｜'slide'（從下方滑入）｜'drop'（掉下來彈一下）", dur: '秒', lag: '多個演員之間的間隔秒數' },
    compile(a, C) { C.nodes(a.show).forEach((n, i) => C.show(n, a.how, a.dur, i * (a.lag == null ? 0.14 : a.lag))); } });
  V('hide', { doc: '讓演員消失', args: { hide: 'id 或 id 陣列', how: "'fade'（預設）｜'shrink'（縮小消失）", dur: '秒' }, compile(a, C) { C.nodes(a.hide).forEach(n => { if (a.how === 'shrink') { const s0 = n.logic.s; C.tween(n, 's', s0 * 0.4, a.dur || 0.4, { ease: 'in' }); C.hide(n, a.dur || 0.4); C.set(n, 's', s0, (a.dur || 0.4) + 0.05); } else C.hide(n, a.dur); }); } });
  /* 聚光：把注意力放在某幾個演員上，其他的變暗（比放大更不打擾版面） */
  V('spotlight', { doc: "聚光：指定的演員保持明亮，其他全部變暗。講到哪裡就亮哪裡。{spotlight:'off'} 全部恢復", args: { spotlight: "id、id 陣列，或 'off'", dim: '其他演員的亮度（預設 0.22）', dur: '秒' },
    compile(a, C) {
      const off = a.spotlight === 'off' || a.spotlight === false, keep = off ? [] : C.nodes(a.spotlight), dur = a.dur == null ? 0.5 : +a.dur, dim = a.dim == null ? 0.22 : +a.dim;
      C.scene.nodes.forEach(n => { if (n.sys || n.def.internal || String(n.id)[0] === '@' || n.logic.op <= 0.01 || n.logic.p < 1) return; const base = n.base.op || 1, lit = off || keep.includes(n) || keep.some(k => k.deps && n.deps.includes(k.id)) || keep.some(k => k.deps.includes(n.id)); const to = lit ? base : base * dim; if (Math.abs(n.logic.op - to) > 0.01) C.tween(n, 'op', to, dur, { ease: 'out' }); });
    } });
  /* 慶祝／強調的粒子：從演員中心噴出來（位置只跟進度有關，可以拖時間軸） */
  V('burst', { doc: '從演員身上噴出一圈彩色粒子（答對了、重點出現時用，不要濫用）', args: { burst: 'id 或 id 陣列', dur: '秒（預設 1.1）' },
    compile(a, C) { C.nodes(a.burst).forEach(n => { C.tween(n, 'bk', 1, a.dur == null ? 1.1 : +a.dur, { from: 0.001, ease: 'linear' }); C.set(n, 'bk', 0, (a.dur == null ? 1.1 : +a.dur) + 0.02); }); } });
  V('move', { doc: '移動（世界座標）', args: { move: 'id', to: '[x,y] 絕對位置', by: '[dx,dy] 相對位移', dur: '秒（預設 1）', ease: "'smooth'｜'linear'｜'out'｜'in'｜'back'｜'bounce'", arc: '弧形路徑的高度' },
    compile(a, C) {
      const n = C.node(a.move); if (!n) return; const dur = a.dur == null ? 1 : +a.dur, o = { ease: a.ease };
      if (n.space === 'flow') { const by = a.by || [0, 0]; if (a.to) C.warn('「' + n.id + '」是自動排版的演員，只能用 by 位移'); C.tween(n, 'dx', n.logic.dx + by[0], dur, o); C.tween(n, 'dy', n.logic.dy - by[1], dur, o); return; }
      const to = a.to ? [+a.to[0], +a.to[1]] : [n.logic.x + (a.by ? +a.by[0] : 0), n.logic.y + (a.by ? +a.by[1] : 0)];
      C.tween(n, 'x', to[0], dur, o); C.tween(n, 'y', to[1], dur, o);
      if (a.arc) C.fn(n, 'dy', dur, u => Math.sin(Math.PI * u) * a.arc, { end: 0 });
    } });
  V('rotate', { doc: '旋轉（度，逆時針為正）', args: { rotate: 'id', to: '角度', by: '相對角度', dur: '秒' },
    compile(a, C) { const n = C.node(a.rotate); if (n) C.tween(n, 'rot', a.to != null ? +a.to : n.logic.rot + (+a.by || 0), a.dur == null ? 1 : +a.dur, { ease: a.ease }); } });
  V('scale', { doc: '縮放', args: { scale: 'id', to: '倍率', dur: '秒' }, compile(a, C) { const n = C.node(a.scale); if (n) C.tween(n, 's', +a.to || 1, a.dur == null ? 0.8 : +a.dur, { ease: a.ease }); } });
  V('set', { doc: '改演員的屬性（數值會平滑過渡，例如切線的 x、黎曼和的 n）', args: { set: 'id', '<屬性>': '新值', dur: '秒', ease: '緩動' },
    compile(a, C) {
      const n = C.node(a.set); if (!n) return; const dur = a.dur == null ? 1 : +a.dur;
      for (const k in a) {
        if (k === 'set' || k === 'dur' || k === 'ease' || k === 'delay') continue;
        if (!(k in n.base)) { C.warn('「' + n.id + '」（' + n.type + '）沒有屬性 ' + k + '；可用：' + Object.keys(n.base).filter(x => !/^(dx|dy|glow|p)$/.test(x)).join(', ')); continue; }
        if (typeof a[k] === 'number' && typeof n.base[k] === 'number' && !(n.def.discrete && n.def.discrete.includes(k))) C.tween(n, k, a[k], dur, { ease: a.ease });
        else C.set(n, k, a[k]);
      }
    } });
  function indicate(C, n, glow, amp, dur) {
    dur = dur || 0.9; const s = n.logic.s;
    C.fn(n, 's', dur, u => s * (1 + amp * Math.sin(Math.PI * u)), { end: s });
    if (glow) C.fn(n, 'glow', dur, u => Math.sin(Math.PI * u), { end: 0 });
  }
  K.indicate = indicate;
  /* 'id' 或 'id.部位'（部位＝樹／堆積的節點值、優先佇列的項目名稱）。框一定是照引擎算出來的真實外框畫的 */
  /* 模型常把示意圖的「部位」當成演員（'plateA'、'pl.plateA'、'cell.葉綠體'）：找得到擁有這個部位的示意圖就用它，不要整張失敗 */
  K.partOwner = function (scene, ref) {
    ref = String(ref == null ? '' : ref); if (!ref) return null; const i = ref.indexOf('.');
    if (i > 0 && scene.byId[ref.slice(0, i)]) return scene.byId[ref.slice(0, i)];
    const key = i > 0 ? ref.slice(i + 1) : ref;
    return scene.nodes.find(n => n.D && n.D.L && n.D.L.some(p => p.k === key)) || null;
  };
  function partRef(C, ref) {
    ref = String(ref); let n = C.scene.byId[ref], part = null;
    if (!n) { const i = ref.indexOf('.'); if (i > 0) { n = C.scene.byId[ref.slice(0, i)]; part = ref.slice(i + 1); } }
    if (!n) { n = K.partOwner(C.scene, ref); if (n) part = ref.indexOf('.') > 0 && C.scene.byId[ref.slice(0, ref.indexOf('.'))] ? ref.slice(ref.indexOf('.') + 1) : ref; }
    if (!n) { C.warn('找不到演員「' + ref + '」'); return null; }
    if (part != null && !n.def.partBox) { C.warn('「' + n.id + '」（' + n.type + '）不能指定部位，改框整個'); part = null; }
    return { n, part };
  }
  V('highlight', { doc: "強調：外框亮一下（整個演員會輕微放大）。可指定部位：'樹id.節點值'", args: { highlight: "id、'id.部位' 或陣列", dur: '秒' },
    compile(a, C) { U.arr(a.highlight).forEach(r => { const q = partRef(C, r); if (!q) return; C.set(q.n, 'gpart', q.part); if (q.part == null) indicate(C, q.n, true, 0.08, a.dur); else C.fn(q.n, 'glow', a.dur || 1.1, u => Math.sin(Math.PI * u), { end: 0 }); }); } });
  V('frame', { doc: "畫一個留著不消失的外框，框住演員或它的某個部位（框的位置由引擎照真實外框算，含留白）。off:true 拿掉", args: { frame: "id 或 'id.部位'（例如 'tree.B'、'heap.3'、'pq.A'）", off: 'true 拿掉外框' },
    compile(a, C) { const q = partRef(C, a.frame); if (!q) return; if (!a.off) C.set(q.n, 'gpart', q.part); C.tween(q.n, 'glow', a.off ? 0 : 1, 0.4, { ease: 'out' }); } });
  V('pulse', { doc: '脈動一下（不亮框）', args: { pulse: 'id 或 id 陣列' }, compile(a, C) { C.nodes(a.pulse).forEach(n => indicate(C, n, false, 0.14, a.dur || 0.6)); } });
  V('shake', { doc: '左右抖動', args: { shake: 'id', amp: '幅度（世界單位，預設 0.08）' },
    compile(a, C) { C.nodes(a.shake).forEach(n => { const amp = a.amp == null ? (n.space === 'flow' ? 6 : 0.08) : +a.amp; C.fn(n, 'dx', a.dur || 0.5, u => Math.sin(u * Math.PI * 7) * amp * (1 - u), { end: 0 }); }); } });
  V('recolor', { doc: '換顏色（只能用主題色名）', args: { recolor: 'id', color: '色名' }, compile(a, C) { const n = C.node(a.recolor); if (n) C.set(n, 'color', a.color); } });
  V('wait', { doc: '停一下', args: { wait: '秒' }, compile(a, C) { C.end = Math.max(C.end, C.t0 + (+a.wait || 0)); } });
  V('focus', { doc: '鏡頭推近到某些演員（"all" 回到全景）', args: { focus: "id、id 陣列或 'all'", pad: '留白比例（預設 0.25）', dur: '秒' },
    compile(a, C) {
      const cam = C.scene.camNode, dur = a.dur == null ? 1.1 : +a.dur; let rect = null;
      if (a.focus !== 'all') {
        const ns = C.nodes(a.focus).filter(n => n.space === 'world'); if (!ns.length) return;
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        ns.forEach(n => { const keep = n.st; n.st = n.logic; const it = n.item(); n.st = keep; x0 = Math.min(x0, it.x0); y0 = Math.min(y0, it.y0); x1 = Math.max(x1, it.x1); y1 = Math.max(y1, it.y1); });
        const pad = a.pad == null ? 0.25 : +a.pad, w = Math.max(x1 - x0, 0.5), h = Math.max(y1 - y0, 0.5);
        rect = [x0 - w * pad, y0 - h * pad - 0.3, x1 + w * pad, y1 + h * pad + 0.3];
      }
      C.set(cam, 'ra', cam.logic.m >= 1 ? cam.logic.rb : null); C.set(cam, 'rb', rect);
      C.tween(cam, 'm', 1, dur, { from: 0, ease: 'smooth' });
      if (!rect) C.set(cam, 'm', 0, dur + 0.001), C.set(cam, 'rb', null, dur + 0.001);
    } });
})(Kinema);
