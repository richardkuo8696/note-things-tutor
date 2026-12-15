/* Kinema — common：每一科都會用到的基本演員
   text formula list table readout（自動排版，px 大小）
   box circle dot line arrow polygon brace sprite（世界座標） */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor;

  /* 在世界單位的形狀裡放 px 文字：放不下就縮小，永遠不會凸出形狀 */
  function textIn(pen, tb, x, y, w, h, o) {
    if (!tb) return; const u = pen.u, k = Math.min(1, (w * u * 0.88) / Math.max(1, tb.w), (h * u * 0.84) / Math.max(1, tb.h));
    const ctx = pen.ctx; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); pen.text(tb, 0, 0, o, o && o.a, o && o.b); ctx.restore();
  }
  K.textIn = textIn;
  const refIds = (...refs) => refs.filter(r => typeof r === 'string').map(r => r.split('.')[0]);
  /* 兩端點（世界座標）。端點寫演員 id（沒指定錨點）時，線會停在演員外框邊緣，不會插進去 */
  function ends(n) {
    const sc = n.scene, s = n.spec; let a = sc.point(s.from || [0, 0]), b = sc.point(s.to || [1, 0]);
    const clip = (ref, p, q) => {
      if (typeof ref !== 'string' || ref.includes('.')) return p; const m = sc.byId[ref]; if (!m || m === n) return p;
      const it = m.item(), g = 0.06, x0 = it.x0 - g, x1 = it.x1 + g, y0 = it.y0 - g, y1 = it.y1 + g, dx = q[0] - p[0], dy = q[1] - p[1]; let t = 0;
      if (Math.abs(dx) > 1e-9) { const tx = ((dx > 0 ? x1 : x0) - p[0]) / dx; t = tx; }
      if (Math.abs(dy) > 1e-9) { const ty = ((dy > 0 ? y1 : y0) - p[1]) / dy; t = Math.abs(dx) > 1e-9 ? Math.min(t, ty) : ty; }
      t = U.clamp(t, 0, 0.45); return [p[0] + dx * t, p[1] + dy * t];
    };
    const a2 = clip(s.from, a, b), b2 = clip(s.to, b, a);
    return [a2[0] - n.st.x * 0, a2[1], b2[0], b2[1]];
  }
  K.ends = ends;

  /* ---------- text / formula ---------- */
  const textDef = {
    subject: 'common', space: 'flow', how: 'write',
    doc: '文字。可混排 $數學式$ 與 **強調**。沒給 at 時自動排版（有世界演員時放側欄），給 at 就釘在世界座標',
    props: { text: '內容', size: '字級倍率（預設 1）', weight: '粗細', align: "'left'｜'center'", in: "'side'｜'stage'", at: '[x,y]（選用）', anchor: "釘在 at 的哪一邊：'center'｜'left'｜'right'｜'top'｜'bottom'" },
    state: n => ({ v: 0 }), discrete: ['v'],
    init(n, R) {
      const s = n.spec, base = { size: R.S * (s.size || n.def.size || 1), weight: s.weight || n.def.weight || R.T.weight || 400, align: s.align || 'left', math: !!n.def.math };
      const maxW = isFinite(n.maxW) ? n.maxW : (n.space === 'world' ? R.W * 0.5 : R.W);
      n.vars = (n.variants || [n.def.math ? s.tex != null ? s.tex : s.text : s.text]).map(t => (n.fitH ? K.text.fit(String(t == null ? '' : t), Object.assign({ font: R.T.font }, base), maxW, n.fitH).box : R.text(String(t == null ? '' : t), Object.assign({ maxW }, base))));
      n.w = Math.max.apply(0, n.vars.map(b => b.w)); n.h = Math.max.apply(0, n.vars.map(b => b.h));
    },
    box: n => [0, 0, n.w, n.h],
    reveal: n => 0.4 + 0.05 * (n.vars ? n.vars[0].n : 10),
    draw(n, pen) { const tb = n.vars[n.st.v] || n.vars[0], al = n.spec.align === 'center' ? 0.5 : n.spec.align === 'right' ? 1 : 0; pen.text(tb, n.w * al, 0, { ax: al, ay: 0, color: n.st.color }); }
  };
  A('text', textDef);
  A('formula', Object.assign({}, textDef, { math: true, size: 1.2, doc: '數學式（整段都是 TeX，不用加 $）。支援分數、上下標、根號、矩陣、\\overline、\\vec 等', props: { tex: 'TeX 內容', size: '字級倍率（預設 1.2）', in: "'side'｜'stage'" } }));
  K.defVerb('retext', { subject: 'common', doc: '把 text／formula 的內容換掉（淡出→換→淡入；版面會預留最大的那個大小）', args: { retext: 'id', text: '新內容' },
    compile(a, C) {
      const n = C.node(a.retext); if (!n || !('v' in n.base)) return;
      if (!n.variants) n.variants = [n.def.math && n.spec.tex != null ? n.spec.tex : n.spec.text];
      n.variants.push(a.text != null ? a.text : a.tex); const idx = n.variants.length - 1; n.init(n.R);
      if (n.logic.p <= 0) { C.set(n, 'v', idx); C.show(n); return; }
      C.tween(n, 'op', 0, 0.2, { ease: 'in' }); C.set(n, 'v', idx, 0.2); C.tween(n, 'op', 1, 0.3, { delay: 0.21, ease: 'out' });
    } });

  /* ---------- list ---------- */
  A('list', {
    subject: 'common', space: 'flow',
    doc: '條列重點。用 {set:id, shown:k} 一條一條出現',
    props: { items: '字串陣列', shown: '一開始顯示幾條（預設全部）', numbered: 'true 用 1. 2. 3.' },
    state: n => ({ shown: n.spec.shown == null ? (n.spec.items || []).length : +n.spec.shown }),
    init(n, R) {
      const S = R.S * (n.spec.size || 1), ind = S * 1.25, maxW = (isFinite(n.maxW) ? n.maxW : R.W * 0.6) - ind; let y = 0, w = 0;
      n.rows = (n.spec.items || []).map((t, i) => { const tb = R.text(String(t), { size: S, maxW }), row = { tb, y, i }; y += tb.h + S * 0.35; w = Math.max(w, tb.w); return row; });
      n.w = w + ind; n.h = Math.max(0, y - S * 0.35); n.ind = ind; n.S = S;
    },
    box: n => [0, 0, n.w, n.h],
    reveal: n => 0.5 + 0.35 * n.rows.length,
    draw(n, pen) {
      const N = n.rows.length;
      n.rows.forEach((r, i) => {
        const a = N > 1 ? (i / N) * 0.9 : 0, b = N > 1 ? a + 1 / N : 1, k = U.clamp(n.st.shown - i, 0, 1); if (k <= 0) return;
        const ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * k;
        if (n.spec.numbered) pen.text(n.R.text((i + 1) + '.', { size: n.S }), 0, r.y, { ax: 0, ay: 0, color: 'grey' }, a, b);
        else pen.part(G.circle(n.S * 0.42, r.y + r.tb.lines[0].y - n.S * 0.3, n.S * 0.14), { fill: n.st.color || K.palette[i % K.palette.length] }, a, b);
        pen.text(r.tb, n.ind, r.y, { ax: 0, ay: 0, color: 'ink' }, a, b);
        ctx.globalAlpha = a0;
      });
    }
  });

  /* ---------- table ---------- */
  A('table', {
    subject: 'common', space: 'flow',
    doc: '表格（真值表、比較表）。{set:id, hl:列號} 標出某一列；{set:id, shown:k} 一列一列出現',
    props: { head: '表頭陣列', rows: '二維陣列', hl: '標出的列（-1 沒有）', shown: '顯示幾列（預設全部）', hlCol: '標出的欄（-1 沒有）' },
    state: n => ({ hl: n.spec.hl == null ? -1 : +n.spec.hl, hlCol: n.spec.hlCol == null ? -1 : +n.spec.hlCol, shown: n.spec.shown == null ? (n.spec.rows || []).length : +n.spec.shown }), discrete: ['hl', 'hlCol'],
    init(n, R) {
      const s = n.spec, rows = s.rows || [], head = s.head || null, nc = Math.max(head ? head.length : 0, ...rows.map(r => r.length), 1);
      const build = S => {
        const padX = S * 0.7, padY = S * 0.32, cell = (t, hd) => R.text(String(t == null ? '' : t), { size: S * 0.92, weight: hd ? 700 : undefined });
        const H = head ? head.map(t => cell(t, 1)) : null, B = rows.map(r => r.map(t => cell(t)));
        const cw = new Array(nc).fill(S * 1.6); (H ? [H] : []).concat(B).forEach(r => r.forEach((c, j) => { cw[j] = Math.max(cw[j], c.w + padX * 2); }));
        const rh = Math.max(S * 1.5, ...(H ? [H] : []).concat(B).map(r => Math.max(0, ...r.map(c => c.h)) + padY * 2));
        return { H, B, cw, rh, w: cw.reduce((a, b) => a + b, 0), h: rh * (B.length + (H ? 1 : 0)), S };
      };
      let t = build(R.S); const maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      if (t.w > maxW) t = build(Math.max(R.S * 0.55, R.S * maxW / t.w * 0.98));
      n.tb = t; n.nc = nc;
    },
    box: n => [0, 0, n.tb.w, n.tb.h],
    reveal: n => 0.7 + 0.12 * n.tb.B.length,
    draw(n, pen) {
      const t = n.tb, st = n.st, hd = t.H ? 1 : 0, N = t.B.length + hd, x = [0]; t.cw.forEach(w => x.push(x[x.length - 1] + w));
      const rowsShown = U.clamp(st.shown, 0, t.B.length), hShown = (hd + rowsShown) * t.rh;
      if (st.hl >= 0 && st.hl < t.B.length) pen.part(G.rect(0, (st.hl + hd) * t.rh, t.w, t.rh, 3), { fill: 'accent', fa: 0.2 }, 0.5, 1);
      if (st.hlCol >= 0 && st.hlCol < n.nc) pen.part(G.rect(x[st.hlCol], 0, t.cw[st.hlCol], hShown, 3), { fill: 'blue', fa: 0.16 }, 0.5, 1);
      if (hd) pen.line(0, t.rh, t.w, t.rh, { stroke: 'ink', lw: 2 }, 0, 0.35);
      for (let j = 1; j < n.nc; j++) pen.line(x[j], 0, x[j], hShown, { stroke: 'grey', lw: 1, glow: false }, 0.1, 0.45);
      const rows = (hd ? [t.H] : []).concat(t.B);
      rows.forEach((r, i) => {
        const k = i < hd ? 1 : U.clamp(st.shown - (i - hd), 0, 1); if (k <= 0) return;
        const a = 0.15 + (i / N) * 0.6, b = Math.min(1, a + 0.4), ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * k;
        r.forEach((c, j) => pen.text(c, x[j] + t.cw[j] / 2, i * t.rh + t.rh / 2, { color: i < hd ? (n.st.color || 'blue') : 'ink' }, a, b));
        ctx.globalAlpha = a0;
      });
    }
  });

  /* ---------- readout：即時數值 ---------- */
  A('readout', {
    subject: 'common', space: 'flow', live: true, how: 'fade',
    doc: '即時讀數，跟著某個演員的屬性變（例如速度）。text 裡的 {} 會換成數值',
    props: { text: "例如 'v = {} m/s'", watch: "'演員id.屬性'，例如 'car.vx'", digits: '小數位數（預設 1）' },
    deps: n => refIds(n.spec.watch),
    init(n, R) { const s = n.spec, S = R.S * (s.size || 1); n.S = S; n.w = R.text(String(s.text || '{}').replace('{}', '−888.' + '8'.repeat(s.digits == null ? 1 : s.digits)), { size: S }).w; n.h = S * 1.36; },
    box: n => [0, 0, n.w, n.h],
    draw(n, pen) {
      const s = n.spec, m = String(s.watch || '').split('.'), o = n.scene.byId[m[0]], v = o ? +o.st[m[1]] || 0 : 0;
      pen.text(n.R.text(String(s.text || '{}').replace('{}', U.fmt(v, s.digits == null ? 1 : s.digits).replace('-', '−')), { size: n.S }), 0, 0, { ax: 0, ay: 0, color: n.st.color });
    }
  });

  /* ---------- 世界座標的基本形狀 ---------- */
  const shapeText = (n, R) => { n.tb = n.spec.text != null ? R.text(String(n.spec.text), { size: R.S * 0.9 }) : null; };
  /* 填色一律是「淡淡一層」：fill 給 true／沒給＝預設不透明度；給數字＝不透明度；給色名＝用那個顏色、預設不透明度。
     中性色（ink／grey／白／黑）填滿會變成一大塊白底或黑底，所以上限 0.18 */
  const NEUTRAL = c => { const k = String(c || '').toLowerCase(); return k === 'ink' || k === 'grey' || k === 'gray' || k === 'white' || k === 'black' || k === 'muted' || /^#(fff|ffffff|000|000000)$/.test(k); };
  const fillOf = (n, def) => { const f = n.spec.fill; if (f === false || f === 0) return null; let a = typeof f === 'number' ? U.clamp(f, 0, 1) : def; const c = typeof f === 'string' ? f : (n.st.color || n.spec.color); if (NEUTRAL(c)) a = Math.min(a, 0.18); return a; };
  const fillCol = (n, c) => (typeof n.spec.fill === 'string' ? n.spec.fill : c);
  K.softFill = (color, fa, big) => { let a = fa == null ? 0.3 : U.clamp(+fa, 0, 1); if (NEUTRAL(color) && (fa == null || big)) a = Math.min(a, 0.18); return a; };
  A('box', {
    subject: 'common', ownText: true,
    doc: '方框（世界單位），字會自動縮到框內',
    props: { at: '[x,y] 中心', w: '寬', h: '高', text: '框內文字', tpos: "'top' 字放在框的上緣（框裡面還要放別的框時用；引擎在框裡有別的框時會自動改成 top）", fill: '填色不透明度 0~1（預設 0.15；也可給色名。中性色 ink／grey 最多 0.18，不會變成一大塊白底）', radius: '圓角（世界單位）' },
    state: n => ({ w: +n.spec.w || 2, h: +n.spec.h || 1 }),
    init: shapeText,
    box: n => [-n.st.w / 2, -n.st.h / 2, n.st.w / 2, n.st.h / 2],
    draw(n, pen) { const w = n.st.w, h = n.st.h, fa = fillOf(n, 0.15), c = n.st.color || 'blue'; pen.part(G.rect(-w / 2, -h / 2, w, h, n.spec.radius != null ? n.spec.radius : pen.px(pen.T.radius * 0.6)), { stroke: c, fill: fa ? fillCol(n, c) : null, fa }, 0, 0.7); const tp = n.spec.tpos === 'top', sh = tp ? Math.min(h * 0.3, Math.max(0.45, h * 0.18)) : h; textIn(pen, n.tb, 0, tp ? -(h / 2 - sh / 2) * (pen.yflip || 1) : 0, w, sh, { raw: K.onColor(pen.T, pen.col(c), fa), a: 0.4, b: 1 }); }
  });
  A('circle', {
    subject: 'common',
    doc: '圓（世界單位），字會自動縮到圓內',
    props: { at: '[x,y] 圓心', r: '半徑', text: '圓內文字', fill: '填色不透明度（預設 0.15）' },
    state: n => ({ r: +n.spec.r || 0.5 }),
    init: shapeText,
    box: n => [-n.st.r, -n.st.r, n.st.r, n.st.r],
    draw(n, pen) { const r = n.st.r, fa = fillOf(n, 0.15), c = n.st.color || 'blue'; pen.part(G.circle(0, 0, r), { stroke: c, fill: fa ? fillCol(n, c) : null, fa }, 0, 0.7); textIn(pen, n.tb, 0, 0, r * 1.5, r * 1.5, { raw: K.onColor(pen.T, pen.col(c), fa), a: 0.4, b: 1 }); }
  });
  A('dot', {
    subject: 'common', how: 'pop',
    doc: '點（大小固定為 px，不隨鏡頭縮放）。標籤用 label，會自動避開其他東西',
    props: { at: '[x,y]', r: '半徑 px（預設 5）', label: '標籤' },
    init(n) { const r = +n.spec.r || 5; n.r = r; n.pad = [r, r, r, r]; },
    box: () => [0, 0, 0, 0],
    draw(n, pen) { pen.part(G.circle(0, 0, pen.px(n.r)), { fill: n.st.color || 'accent' }); }
  });
  const lineDef = {
    subject: 'common',
    props: { from: "[x,y] 或 '演員id' 或 '演員id.錨點'", to: '同上', dash: 'true 畫虛線', label: '標籤' },
    deps: n => refIds(n.spec.from, n.spec.to), labelSlots: ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW'], soft: true,
    box(n) { const e = ends(n); return [Math.min(e[0], e[2]), -Math.max(e[1], e[3]), Math.max(e[0], e[2]), -Math.min(e[1], e[3])]; },
    obstacles(n) { const e = ends(n); return K.segItems(e[0], e[1], e[2], e[3], 8); },
    reveal: () => 0.6,
    draw(n, pen) {
      const e = ends(n), st = { stroke: n.st.color || (n.def.arrow ? 'accent' : 'ink'), lw: n.spec.lw, dash: n.spec.dash ? [6, 6] : null };
      if (n.def.arrow) { pen.arrow(e[0], -e[1], e[2], -e[3], st); if (n.spec.both) pen.arrow(e[2], -e[3], e[0], -e[1], st); } else pen.line(e[0], -e[1], e[2], -e[3], st);
    }
  };
  A('line', Object.assign({ doc: '線段。端點可以是座標或演員（會跟著演員動）' }, lineDef));
  A('arrow', Object.assign({ doc: '箭頭。端點寫演員 id 時自動停在外框邊緣', arrow: true }, lineDef, { props: Object.assign({ both: 'true 雙向箭頭' }, lineDef.props) }));
  /* angle：角度記號（12/15 Richard 截圖：θ 浮在空白處、沒有角弧）。頂點＋兩邊上的點 → 程式畫角弧、θ 放在角平分線上、90° 自動畫直角記號 */
  function angleGeo(n) {
    const sc = n.scene, s = n.spec, V = sc.point(s.vertex || s.at || [0, 0]), P = sc.point(s.from || [1, 0]);
    let Q = s.to != null ? sc.point(s.to) : null;
    const a1 = Math.atan2(P[1] - V[1], P[0] - V[0]);
    let d;
    if (s.deg != null && Q == null) d = +s.deg * Math.PI / 180;
    else { if (!Q) Q = [V[0], V[1] + 1]; const a2 = Math.atan2(Q[1] - V[1], Q[0] - V[0]); d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (s.reflex) d = d > 0 ? d - 2 * Math.PI : d + 2 * Math.PI; }
    const L1 = Math.hypot(P[0] - V[0], P[1] - V[1]) || 1, L2 = Q ? Math.hypot(Q[0] - V[0], Q[1] - V[1]) || 1 : L1;
    const r = s.r != null ? +s.r : Math.min(L1, L2) * (Math.abs(d) < 0.6 ? 0.45 : 0.28);
    const a2 = a1 + d, Q2 = Q || [V[0] + L1 * Math.cos(a2), V[1] + L1 * Math.sin(a2)];
    return { V, P, Q: Q2, a1, a2, d, r, mid: a1 + d / 2, right: Math.abs(Math.abs(d) - Math.PI / 2) < 0.01 && !s.arrow };
  }
  K.angleGeo = angleGeo;
  A('angle', {
    subject: 'common', soft: true, ownLabel: true, z: 1,
    doc: '角度記號：給頂點和兩邊上的點，程式畫角弧（90° 畫直角記號），標籤自動放在角平分線上、緊貼角弧。轉過的角、夾角、入射角都用它，不要用箭頭或文字自己拼',
    props: { vertex: "頂點 [x,y] 或演員 id", from: '第一邊上的點（起始邊）', to: '第二邊上的點（終邊）', deg: '沒有 to 時：從起始邊逆時針轉幾度（負的＝順時針）', label: "標籤（預設 'θ'；'' 不標）", rays: 'true 也畫出兩條邊', arrow: 'true 角弧加箭頭（表示轉動方向 from→to）', r: '角弧半徑（世界單位，預設自動）', reflex: 'true 畫大於 180° 的那一邊' },
    deps: n => refIds(n.spec.vertex || n.spec.at, n.spec.from, n.spec.to),
    init(n, R) { const lb = n.spec.label == null ? 'θ' : String(n.spec.label); n.tb = lb ? R.text(lb, { size: R.S * 0.95 }) : null; n.pad = [14, 14, 14, 14]; },
    org(n) { return [n.st.x + n.st.dx, n.st.y * n.scene.ys + n.st.dy]; },
    box(n) { const g = angleGeo(n), o = n.def.org(n), xs = [g.V[0], g.P[0], g.Q[0], g.V[0] + g.r * Math.cos(g.mid) * 1.6], ys = [g.V[1], g.P[1], g.Q[1], g.V[1] + g.r * Math.sin(g.mid) * 1.6];
      if (!n.spec.rays) { xs.length = 1; ys.length = 1; [-1, 0, 1].forEach(k => { const a = g.mid + k * g.d / 2; xs.push(g.V[0] + g.r * 1.6 * Math.cos(a)); ys.push(g.V[1] + g.r * 1.6 * Math.sin(a)); }); }
      return [Math.min(...xs) - o[0], -(Math.max(...ys) - o[1]), Math.max(...xs) - o[0], -(Math.min(...ys) - o[1])]; },
    obstacles(n) { const g = angleGeo(n), out = []; for (let i = 0; i <= 8; i++) { const a = g.a1 + g.d * i / 8; out.push({ x0: g.V[0] + g.r * Math.cos(a), x1: g.V[0] + g.r * Math.cos(a), y0: g.V[1] + g.r * Math.sin(a), y1: g.V[1] + g.r * Math.sin(a), l: -5, t: -5, r: 5, b: 5 }); }
      if (n.spec.rays) out.push(...K.segItems(g.V[0], g.V[1], g.P[0], g.P[1], 8), ...K.segItems(g.V[0], g.V[1], g.Q[0], g.Q[1], 8));
      if (n.tb) { const k = g.r + 0.0001, lx = g.V[0] + k * Math.cos(g.mid), ly = g.V[1] + k * Math.sin(g.mid); out.push({ x0: lx, x1: lx, y0: ly, y1: ly, l: -n.tb.w / 2 - 10, r: n.tb.w / 2 + 10, t: -n.tb.h / 2 - 10, b: n.tb.h / 2 + 10 }); }
      return out; }, selfObs: false,
    reveal: () => 1.0,
    draw(n, pen) {
      const g = angleGeo(n), o = n.def.org(n), X = x => x - o[0], Y = y => -(y - o[1]), c = n.st.color || 'gold', vx = X(g.V[0]), vy = Y(g.V[1]);
      if (n.spec.rays) { pen.line(vx, vy, X(g.P[0]), Y(g.P[1]), { stroke: 'ink' }, 0, 0.35); pen.line(vx, vy, X(g.Q[0]), Y(g.Q[1]), { stroke: 'ink' }, 0.1, 0.45); }
      if (g.right) { const k = g.r * 0.55, u1 = [Math.cos(g.a1), Math.sin(g.a1)], u2 = [Math.cos(g.a2), Math.sin(g.a2)];
        pen.part(G.poly([[vx + u1[0] * k, vy - u1[1] * k], [vx + (u1[0] + u2[0]) * k, vy - (u1[1] + u2[1]) * k], [vx + u2[0] * k, vy - u2[1] * k]]), { stroke: c, lw: 2 }, 0.35, 0.8); }
      else { const sh = G.arc(vx, vy, g.r, -g.a1, -g.a2); pen.part(sh, { stroke: c, lw: 2.2 }, 0.35, 0.85);
        if (n.spec.arrow) { const e = -g.a2, sg = g.d > 0 ? -1 : 1, t = [-Math.sin(e) * sg, Math.cos(e) * sg], ex = vx + g.r * Math.cos(e), ey = vy + g.r * Math.sin(e), h = pen.px(4); pen.arrow(ex - t[0] * h, ey - t[1] * h, ex, ey, { stroke: c, lw: 2.2, head: 10 }, 0.75, 0.9); } }
      if (n.tb) { const off = g.r + pen.px(6 + Math.max(n.tb.w, n.tb.h) / 2); pen.text(n.tb, vx + off * Math.cos(g.mid), vy - off * Math.sin(g.mid), { ax: 0.5, ay: 0.5, color: c }, 0.7, 1); }
    }
  });
  A('polygon', {
    subject: 'common', soft: true,
    doc: '多邊形（世界座標的點）',
    props: { points: '[[x,y],…]', fill: '填色不透明度（預設 0.2）' },
    init(n) { n.sh = G.poly((n.spec.points || []).map(p => [p[0], -p[1] * n.scene.ys]), true); },
    box: n => n.sh.box,
    draw(n, pen) { const fa = fillOf(n, 0.2), c = n.st.color || 'blue'; pen.part(n.sh, { stroke: c, fill: fa ? fillCol(n, c) : null, fa }); }
  });
  A('brace', {
    subject: 'common', soft: true, labelSlots: ['S', 'N', 'E', 'W'],
    doc: '大括號，標出一段長度。label 自動放在括號外側',
    props: { from: '[x,y]', to: '[x,y]', label: '標籤', flip: 'true 換到另一側' },
    deps: n => refIds(n.spec.from, n.spec.to),
    geo(n, u) {
      const sc = n.scene, a = sc.point(n.spec.from || [0, 0]), b = sc.point(n.spec.to || [1, 0]), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6;
      const nx = dy / L * (n.spec.flip ? -1 : 1), ny = -dx / L * (n.spec.flip ? -1 : 1), d = 12 / u, q = Math.min(d, L / 4), pts = [];
      const P = (t, off) => [a[0] + dx * t + nx * off, -(a[1] + dy * t + ny * off)];
      const N = 8; for (let i = 0; i <= N; i++) { const t = i / N; pts.push(P(q / L * (1 - Math.cos(t * Math.PI / 2)), d * Math.sin(t * Math.PI / 2) * 0.5)); }
      pts.push(P(0.5 - q / L, d * 0.5)); for (let i = 1; i <= N; i++) { const t = i / N; pts.push(P(0.5 - q / L * (1 - Math.sin(t * Math.PI / 2)), d * (0.5 + 0.5 * (1 - Math.cos(t * Math.PI / 2))))); }
      for (let i = N - 1; i >= 0; i--) { const t = i / N; pts.push(P(0.5 + q / L * (1 - Math.sin(t * Math.PI / 2)), d * (0.5 + 0.5 * (1 - Math.cos(t * Math.PI / 2))))); }
      pts.push(P(1 - q / L, d * 0.5)); for (let i = N; i >= 0; i--) { const t = i / N; pts.push(P(1 - q / L * (1 - Math.cos(t * Math.PI / 2)), d * Math.sin(t * Math.PI / 2) * 0.5)); }
      return G.poly(pts);
    },
    init(n) { n.pad = [14, 14, 14, 14]; },
    box(n) { const sc = n.scene, a = sc.point(n.spec.from || [0, 0]), b = sc.point(n.spec.to || [1, 0]); return [Math.min(a[0], b[0]), -Math.max(a[1], b[1]), Math.max(a[0], b[0]), -Math.min(a[1], b[1])]; },
    draw(n, pen) { pen.part(n.def.geo(n, pen.u), { stroke: n.st.color || 'grey', lw: 1.8 }); }
  });
  /* sprite：操作者自己用 SVG path 畫新東西（創意自由），筆觸、配色、書寫效果仍由引擎負責 */
  A('sprite', {
    subject: 'common',
    doc: '自訂圖形：用 SVG path 字串畫（y 向下，單位隨意），引擎會縮放成 w 寬、底部中央對齊 at，並套用描邊→填色',
    props: { at: '[x,y] 底部中央', w: '寬（世界單位）', parts: "[{d:'M…', stroke:'色名', fill:'色名', fa:0.3}]（fa 是填色不透明度，沒給＝0.3 淡色；大面積的 ink／grey 最多 0.18。不要用填色當背景，畫布本身就是背景）", label: '標籤' },
    init(n) {
      const parts = (n.spec.parts || []).filter(p => p && p.d).map(p => ({ sh: G.d(String(p.d)), p }));
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; parts.forEach(q => { const b = q.sh.box; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
      if (!parts.length) { x0 = y0 = 0; x1 = y1 = 1; }
      const k = (+n.spec.w || 1.5) / Math.max(1e-6, x1 - x0), M = new DOMMatrix([k, 0, 0, k, -(x0 + x1) / 2 * k, -y1 * k]);
      const area = Math.max(1e-9, (x1 - x0) * (y1 - y0));
      n.parts = parts.map(q => { const p2 = new Path2D(); p2.addPath(q.sh.p2d, M); const b = q.sh.box; return { sh: { p2d: p2, len: q.sh.len * k }, p: q.p, big: (b[2] - b[0]) * (b[3] - b[1]) / area > 0.25 }; });
      n.bx = [-(x1 - x0) * k / 2, -(y1 - y0) * k, (x1 - x0) * k / 2, 0];
    },
    box: n => n.bx,
    reveal: n => 0.7 + 0.15 * n.parts.length,
    draw(n, pen) { const N = n.parts.length; n.parts.forEach((q, i) => { const a = N > 1 ? i / N * 0.6 : 0; pen.part(q.sh, { stroke: q.p.stroke === undefined && !q.p.fill ? (n.st.color || 'ink') : q.p.stroke, fill: q.p.fill, fa: q.p.fill ? K.softFill(q.p.fill, q.p.fa, q.big) : q.p.fa, lw: q.p.lw }, a, Math.min(1, a + 0.6)); }); }
  });
})(Kinema);
