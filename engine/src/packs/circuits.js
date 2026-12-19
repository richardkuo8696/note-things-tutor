/* Kinema — 電路學、電子學元件包
   schematic：串並聯電路圖（只寫元件與串並聯結構，引擎自動排版接線；有數值會自己算出每個電阻的電流電壓）
   opamp：運算放大器常見組態　pnjunction：PN 接面與偏壓　rectifier：整流波形　bands：能帶圖 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr;
  K.defPack('circuits', { name: '電路學', keys: ['電路', '電阻', '電容', '電感', '串聯', '並聯', '歐姆', '克希荷夫', 'kvl', 'kcl', '電流', '電壓', '電源', '戴維寧', '諾頓', '節點', '迴路', 'rc', 'rl', 'rlc', '交流', '阻抗', '相量', '電功率', 'circuit', 'resistor', 'capacitor', 'inductor', 'ohm', 'series', 'parallel', 'voltage', 'current', '電燈', '開關', '基本電學', '電路學', '安培計', '伏特計', '惠斯登'],
    tip: '電路一律用 schematic：只寫元件串並聯結構，不要用 line／box 自己拼電路。數值給了（12V、4Ω）就加 solve:true，引擎自己算電流電壓，不要自己算了寫死。電流流動用 {run:id}。' });
  K.defPack('electronics', { name: '電子學', keys: ['電子學', '二極體', '電晶體', 'bjt', 'mosfet', 'fet', '運算放大器', '運放', 'op amp', 'opamp', '放大器', '整流', '半導體', 'pn接面', 'pn 接面', '空乏區', '能帶', '能隙', '摻雜', '電洞', '濾波', '穩壓', '齊納', 'led', 'diode', 'transistor', 'amplifier', 'rectifier', 'semiconductor', 'band gap', '增益', '偏壓', '比較器'],
    tip: '運算放大器用 opamp（指定 mode），PN 接面用 pnjunction（bias），整流用 rectifier，能帶用 bands；二極體／BJT／MOSFET 特性曲線、負載線與工作點用 ivcurve，RC／RL 充放電用 transient，濾波器頻率響應用 bode（數值都由程式算）；一般電路仍用 schematic（含二極體 D、LED、電晶體 Q、PNP、NMOS、PMOS）。' });

  /* ---------- 數值 ---------- */
  const SI = { p: 1e-12, n: 1e-9, u: 1e-6, μ: 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
  function val(v) { const m = /(-?\d*\.?\d+)\s*([pnuμmkKMG]?)/.exec(String(v == null ? '' : v)); if (!m) return NaN; return parseFloat(m[1]) * (SI[m[2]] || 1); }
  K.pk.siVal = val;

  /* ---------- 元件符號：沿著 0..L 畫（y=0 是導線，負的是上方），T 把區域座標轉成整張圖的座標 ---------- */
  const KINDS = { R: '電阻', C: '電容', L: '電感', V: '直流電源（電池）', AC: '交流電源', I: '電流源', D: '二極體', LED: '發光二極體', ZD: '齊納二極體', SW: '開關', LAMP: '燈泡', AM: '安培計', VM: '伏特計', Z: '一般元件（方框）', Q: 'NPN 電晶體（中間引腳是基極）', PNP: 'PNP 電晶體', NMOS: 'N 通道 MOSFET（閘極從上方進來）', PMOS: 'P 通道 MOSFET', F: '保險絲', M: '馬達' };
  function symbol(D, kind, L, T, S, c, o) {
    o = o || {}; const ln = (a, b, d, e, st) => { const p = T(a, b), q = T(d, e); D.line(p[0], p[1], q[0], q[1], Object.assign({ c, lw: 2.2 }, st)); }, pl = (pts, st, cl) => D.poly(pts.map(q => T(q[0], q[1])), cl, Object.assign({ c, lw: 2.2 }, st));
    const m = L / 2, b = S * 1.1; /* 元件本體半長 */
    const lead = (h) => { ln(0, 0, m - h, 0); ln(m + h, 0, L, 0); };
    const circ = (r, txt) => { lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); if (txt) D.text(txt, p[0], p[1], { size: 0.9, weight: 700, c, solo: true }); };
    switch (kind) {
      case 'R': { lead(b); const pts = [[m - b, 0]]; for (let i = 0; i < 6; i++) pts.push([m - b + (i + 0.5) * (2 * b / 6), (i % 2 ? 1 : -1) * S * 0.38]); pts.push([m + b, 0]); pl(pts); break; }
      case 'C': { const g = S * 0.22; lead(g); ln(m - g, -S * 0.6, m - g, S * 0.6, { lw: 2.6 }); ln(m + g, -S * 0.6, m + g, S * 0.6, { lw: 2.6 }); break; }
      case 'L': { lead(b); const pts = []; for (let i = 0; i <= 48; i++) { const t = i / 48, ph = t * 4 * Math.PI; void ph; pts.push(T(m - b + t * 2 * b, -Math.abs(Math.sin(t * 4 * Math.PI)) * S * 0.45)); } D.curve(pts, { c, lw: 2.2 }); break; }
      case 'V': { const g = S * 0.2; lead(g); ln(m - g, -S * 0.75, m - g, S * 0.75, { lw: 2.2 }); ln(m + g, -S * 0.4, m + g, S * 0.4, { lw: 4 }); const p = T(m - g - S * 0.45, -S * 0.75); if (!o.noPlus) D.text('+', p[0], p[1], { size: 0.8, c, solo: true }); break; }
      case 'AC': { const r = S * 0.75; lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([p[0] - r * 0.55 + t * r * 1.1, p[1] - Math.sin(t * 2 * Math.PI) * r * 0.35]); } D.curve(pts, { c, lw: 1.8 }); break; }
      case 'I': { const r = S * 0.75; lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); const a = T(m - r * 0.55, 0), z = T(m + r * 0.55, 0); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 2, head: 8 }); break; }
      case 'D': case 'LED': case 'ZD': { const h = S * 0.55; lead(h); pl([[m - h, -h], [m - h, h], [m + h * 0.8, 0]], { f: c, fa: 0.25 }, true); ln(m + h * 0.8, -h, m + h * 0.8, h, { lw: 2.6 }); if (kind === 'ZD') { ln(m + h * 0.8, -h, m + h * 1.15, -h * 1.1, { lw: 2 }); ln(m + h * 0.8, h, m + h * 0.45, h * 1.1, { lw: 2 }); }
        if (kind === 'LED') { [0, 0.45].forEach(dx => { const a = T(m + dx * S, -h * 1.1), z = T(m + dx * S + S * 0.5, -h * 1.9); D.arrow(a[0], a[1], z[0], z[1], { c: 'yellow', lw: 1.6, head: 6 }); }); } break; }
      case 'SW': { const g = S * 0.8; ln(0, 0, m - g, 0); ln(m + g, 0, L, 0); const p = T(m - g, 0), q = T(m + g, 0); D.dot(p[0], p[1], S * 0.16, c); D.dot(q[0], q[1], S * 0.16, c); break; }   /* 開關的刀片在 live 裡畫（會動） */
      case 'LAMP': { const r = S * 0.7; lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); const k = r * 0.68; D.line(p[0] - k, p[1] - k, p[0] + k, p[1] + k, { c, lw: 1.8 }); D.line(p[0] - k, p[1] + k, p[0] + k, p[1] - k, { c, lw: 1.8 }); break; }
      case 'AM': circ(S * 0.75, 'A'); break;
      case 'VM': circ(S * 0.75, 'V'); break;
      case 'M': circ(S * 0.75, 'M'); break;
      case 'F': { const w = S * 0.9; lead(w); pl([[m - w, -S * 0.3], [m + w, -S * 0.3], [m + w, S * 0.3], [m - w, S * 0.3]], {}, true); ln(m - w, 0, m + w, 0, { lw: 1.4 }); break; }
      case 'Q': { /* 基極從上方（垂直方向）進來；集極、射極在左右 */
        const r = S * 0.95; lead(r * 0.6); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2 }); ln(m - r * 0.6, 0, m - r * 0.25, -r * 0.4); ln(m + r * 0.6, 0, m + r * 0.25, -r * 0.4); ln(m - r * 0.35, -r * 0.4, m + r * 0.35, -r * 0.4, { lw: 3 }); ln(m, -r * 0.4, m, -r * 1.6);
        const a = T(m + r * 0.25, -r * 0.4), z = T(m + r * 0.62, 0); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 2, head: 7 }); break; }
      case 'PNP': { const r = S * 0.95; lead(r * 0.6); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2 }); ln(m - r * 0.6, 0, m - r * 0.25, -r * 0.4); ln(m + r * 0.6, 0, m + r * 0.25, -r * 0.4); ln(m - r * 0.35, -r * 0.4, m + r * 0.35, -r * 0.4, { lw: 3 }); ln(m, -r * 0.4, m, -r * 1.6);
        const a = T(m + r * 0.6, 0), z = T(m + r * 0.28, -r * 0.36); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 2, head: 7 }); break; }   /* PNP：射極箭頭指向內 */
      case 'NMOS': case 'PMOS': { const r = S * 0.95, ch = -r * 0.55, gt = -r * 0.85; lead(r * 0.7); ln(m - r * 0.7, 0, m - r * 0.7, ch); ln(m + r * 0.7, 0, m + r * 0.7, ch);
        [[-0.85, -0.35], [-0.15, 0.15], [0.35, 0.85]].forEach(([a0, a1]) => ln(m + r * a0, ch, m + r * a1, ch, { lw: 3 }));   /* 增強型：通道三段 */
        ln(m - r * 0.8, gt, m + r * 0.8, gt, { lw: 2.4 }); ln(m, gt, m, -r * 1.7);
        const up = kind === 'NMOS', a = T(m, up ? -r * 0.05 : ch - r * 0.02), z = T(m, up ? ch + r * 0.04 : -r * 0.1); ln(m, 0, m, ch); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 1.8, head: 6 }); break; }
      default: { const w = S * 1.1; lead(w); pl([[m - w, -S * 0.5], [m + w, -S * 0.5], [m + w, S * 0.5], [m - w, S * 0.5]], { f: c, fa: 0.12 }, true); }
    }
  }
  const symLen = (kind, S) => S * ({ R: 3.6, L: 3.6, Q: 3.6, PNP: 3.6, NMOS: 3.6, PMOS: 3.6, SW: 3.4, F: 3.4 }[kind] || 3.2);

  /* 元件描述：'R1=4Ω'、'V=12V'、{k:'R', id:'R1', v:'4Ω'}、'SW'… */
  function parseEl(e) {
    if (e && typeof e === 'object' && !Array.isArray(e) && !e.par) { const k = String(e.k || e.kind || e.type || 'Z').toUpperCase(); return { kind: KINDS[k] ? k : 'Z', id: pk.str(e.id, e.name || ''), v: pk.str(e.v != null ? e.v : e.value), open: e.open, label: e.label }; }
    const s = String(e).trim(), m = /^([A-Za-z]+)(\w*)\s*(?:[=:]\s*(.*))?$/.exec(s);
    if (!m) return { kind: 'Z', id: s, v: '' };
    let k = m[1].toUpperCase(), id = m[1] + m[2]; if (!KINDS[k]) { const k2 = Object.keys(KINDS).sort((a, b) => b.length - a.length).find(x => k.startsWith(x)); if (k2) k = k2; else { k = 'Z'; } }
    if (k === 'V' && /^V(OLT)?M/i.test(m[1])) k = 'VM';
    return { kind: k, id, v: pk.str(m[3]) };
  }
  K.pk.parseEl = parseEl;

  /* ---------- 串並聯排版 ---------- */
  function blk(e, D, S, o) {
    o = o || {};
    if (Array.isArray(e)) { const ch = e.map(x => blk(x, D, S, o)); return { t: 'ser', ch, w: ch.reduce((a, c) => a + c.w, 0), ha: Math.max(S, ...ch.map(c => c.ha)), hb: Math.max(S * 0.6, ...ch.map(c => c.hb)) }; }
    if (e && e.par) { const ch = arr(e.par).map(x => blk(x, D, S, o)), g = S * 1.0, pad = S * 0.9; let y = 0; ch.forEach((c, i) => { if (i) y += ch[i - 1].hb + g + c.ha; c.dy = y; }); return { t: 'par', ch, pad, w: Math.max(...ch.map(c => c.w)) + pad * 2, ha: ch[0].ha, hb: y + ch[ch.length - 1].hb }; }
    const el = parseEl(e), L = symLen(el.kind, S), lab = [/^(AM|VM|M)$/.test(el.id) ? '' : el.id === 'LAMP' ? '燈泡' : el.id, el.v].filter(Boolean).join(' '), lw = lab ? D.measure(lab, { size: 0.85 })[0] : 0;
    const sv = o.solve ? D.measure('888 mA，88.8 V', { size: 0.72 })[0] : 0;
    const tr = /^(Q|PNP|NMOS|PMOS)$/.test(el.kind);  /* 電晶體的基極／閘極引線往上伸，標籤要再高一點 */
    return { t: 'el', el, L, lab, tr, w: Math.max(L, lw + S * 0.6, sv + S * 0.4) + S * 0.6, ha: S * (tr ? 2.8 : 2.1), hb: o.solve ? S * 2.1 : S * 1.0 };
  }
  /* 解電路：只處理電阻性元件（R、燈泡、Z、電表理想化）與單一直流電源 */
  function req(b) { if (b.t === 'el') { const k = b.el.kind; if (k === 'R' || k === 'LAMP' || k === 'Z') { const r = val(b.el.v); return isFinite(r) ? r : NaN; } if (k === 'AM' || k === 'F' || k === 'SW' && !b.el.open) return 0; if (k === 'SW' && b.el.open) return Infinity; if (k === 'VM') return Infinity; if (k === 'V' || k === 'AC') return 0; return NaN; }
    if (b.t === 'ser') return b.ch.reduce((a, c) => a + req(c), 0); const g = b.ch.reduce((a, c) => a + 1 / req(c), 0); return g ? 1 / g : Infinity; }
  function dist(b, I) { b.I = I; if (b.t === 'el') { b.V = isFinite(b.r = req(b)) ? I * b.r : NaN; return; } if (b.t === 'ser') b.ch.forEach(c => dist(c, I)); else { const V = I * req(b); b.ch.forEach(c => { const r = req(c); dist(c, r === Infinity ? 0 : r ? V / r : I); }); } }

  D_('schematic', {
    subject: 'circuits',
    doc: "電路圖：只寫元件與串並聯結構，引擎自動排版、接線、轉角。元件寫法 'R1=4Ω'、'V=12V'、'C1=10μF'、'L1'、'SW'、'LAMP'、'AM'（安培計）、'VM'（伏特計）、'D'、'LED'、'Q'（NPN 電晶體）、'PNP'、'NMOS'、'PMOS'、'AC'、'I'（電流源）、'F'（保險絲）、'M'（馬達）。會動：{run:id} 電流流動",
    props: { loop: "整圈依序的元件，第一個通常是電源，例：['V=12V','R1=4Ω',{par:['R2=6Ω','R3=3Ω']},'SW']（par 裡每一項是一條支路，可再用陣列串聯）", solve: 'true＝引擎依歐姆定律算出每個電阻的電流與電壓並標出來（要有電源與電阻數值）', current: "電流方向箭頭：'cw' 順時針（預設）｜'none'", open: '開關斷開：true（開關 SW 畫成打開，solve 時視為斷路）' },
    keys: "元件 id（例如 'R1'）",
    state: n => ({ sw: n.spec.open ? 1 : 0 }),
    build(n, D, s, R) {
      const S = D.S, items = arr(s.loop || s.elements || s.items); if (!items.length) items.push('V=6V', 'R=3Ω');
      if (s.open) items.forEach((e, i) => { if (/^SW/i.test(typeof e === 'string' ? e : (e && e.k) || '')) items[i] = typeof e === 'string' ? { k: 'SW', id: e.replace(/[=:].*$/, ''), open: true } : Object.assign({}, e, { open: true }); });
      let src = null, rest = items; const first = parseEl(items[0]); if (!Array.isArray(items[0]) && !(items[0] && items[0].par) && /^(V|AC|I)$/.test(first.kind)) { src = first; rest = items.slice(1); }
      const top = blk(rest, D, S, { solve: !!s.solve });
      const srcL = src ? symLen(src.kind, S) : 0, left = 0, minW = S * 8, W = Math.max(minW, top.w + S * 1.6), Hh = Math.max(S * 5.5, top.hb + S * 2.4, srcL + S * 2), x0 = left, x1 = left + W, y0 = 0, y1 = Hh;
      n.wires = []; n.sws = []; n.lab = []; const wire = (a, b, c, d) => { if (Math.hypot(c - a, d - b) < 0.5) return; D.line(a, b, c, d, { c: 'ink', lw: 2.2 }); n.wires.push([a, b, c, d]); };
      const taken = [];
      const place = (b, x, y) => {
        if (b.t === 'el') { const c = 'ink', pad = (b.w - b.L) / 2; wire(x, y, x + pad, y); D.key(b.el.id || b.el.kind); symbol(D, b.el.kind, b.L, (a, q) => [x + pad + a, y + q], S, b.el.kind === 'LED' ? 'red' : c); wire(x + pad + b.L, y, x + b.w, y); if (b.lab) { D.text(b.lab, x + b.w / 2, y - S * (b.tr ? 1.95 : 1.25), { size: 0.85, c: 'blue', ay: 1 }); } if (b.el.kind === 'SW') n.sws.push({ x: x + pad + b.L / 2 - S * 0.8, y, len: S * 1.6, open: !!b.el.open }); b.cx = x + b.w / 2; b.cy = y; D.key(null); return; }
        if (b.t === 'ser') { let xx = x; b.ch.forEach(c => { place(c, xx, y); xx += c.w; }); return; }
        const xa = x + b.pad, xb = x + b.w - b.pad, last = b.ch[b.ch.length - 1].dy;
        wire(x, y, xa, y); wire(xb, y, x + b.w, y); wire(xa, y, xa, y + last); wire(xb, y, xb, y + last);
        D.dot(xa, y, S * 0.14, 'ink'); D.dot(xb, y, S * 0.14, 'ink');
        b.ch.forEach(c => { const cw = c.w, off = (xb - xa - cw) / 2; wire(xa, y + c.dy, xa + off, y + c.dy); place(c, xa + off, y + c.dy); wire(xa + off + cw, y + c.dy, xb, y + c.dy); });
      };
      /* 上邊：元件；左邊：電源（直放）；右邊、下邊：導線 */
      const tx = x0 + (W - top.w) / 2;
      wire(x0, y0, tx, y0); place(top, tx, y0); wire(tx + top.w, y0, x1, y0);
      wire(x1, y0, x1, y1); wire(x1, y1, x0, y1);
      if (src) { const sy = (y0 + y1) / 2 - srcL / 2; wire(x0, y1, x0, sy + srcL); D.key(src.id || src.kind); symbol(D, src.kind, srcL, src.kind === 'V' ? (a, q) => [x0 + q, sy + a] : (a, q) => [x0 - q, sy + srcL - a], S, 'red');  /* 電池：長板（＋）在上，順時針電流從＋端流出 */ D.key(null); wire(x0, sy, x0, y0); const lab = [src.id, src.v].filter(Boolean).join(' '); if (lab) D.text(lab, x0 - S * 1.3, (y0 + y1) / 2, { size: 0.85, c: 'red', ax: 1 }); }
      else wire(x0, y1, x0, y0);
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(() => { });
      n.loop = [x0, y0, x1, y1];
      /* 自動解 */
      if (s.solve && src && src.kind === 'V') {
        const Vs = val(src.v), Rt = req(top);
        if (isFinite(Vs) && isFinite(Rt) && Rt > 0) {
          const I = Vs / Rt; dist(top, I); D.stage();
          const walk = b => { if (b.t === 'el') { if (/^(R|LAMP|Z)$/.test(b.el.kind) && isFinite(b.V)) { const t = pk.eng(b.I, 'A') + '，' + pk.eng(b.V, 'V'); D.key((b.el.id || b.el.kind) + '值'); D.text(t, b.cx, b.cy + S * 1.05, { size: 0.72, c: 'teal', ay: 0 }); D.key(null); } return; } b.ch.forEach(walk); };
          walk(top);
          D.key('總和'); D.text('$R_{eq}$ = ' + pk.eng(Rt, 'Ω') + '　$I$ = ' + pk.eng(I, 'A'), (x0 + x1) / 2, y1 + S * 2.0, { size: 0.9, c: 'teal', ay: 0 }); D.key(null);
        } else if (isFinite(Vs) && Rt === Infinity) { D.stage(); D.text('斷路：I = 0', (x0 + x1) / 2, y1 + S * 2.0, { size: 0.9, c: 'red', ay: 0 }); }
      }
      /* 電流方向箭頭（下邊導線中間） */
      if (s.current !== 'none' && src) { const mx = (x0 + x1) / 2, ay = y1; D.key('I'); D.arrow(mx + S * 0.6, ay, mx - S * 0.6, ay, { c: 'gold', lw: 2.6, head: 11 }); D.text('$I$', mx, ay + S * 0.75, { size: 0.9, c: 'gold' }); D.key(null); }
      n.flowOk = !!src && !(s.open);
    },
    live(n, pen, t) {
      const ctx = pen.ctx, S = n.R.S;
      /* 開關刀片 */
      n.sws.forEach(w => { const open = n.st.sw > 0.5 || w.open ? 1 : 0, ang = -open * 0.55; ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + Math.cos(ang) * w.len, w.y + Math.sin(ang) * w.len); ctx.stroke(); });
      if (!n.flowOk || n.st.sw > 0.5 || !t) return;
      /* 電流：沿著導線跑的小點（順時針：上邊往右、右邊往下、下邊往左、左邊往上） */
      ctx.fillStyle = pen.col('gold'); const sp = S * 2.2, gap = S * 1.4;
      n.wires.forEach(w => { const [a, b, c, d] = w, L = Math.hypot(c - a, d - b); if (L < gap * 0.5) return; let sx = a, sy = b, ex = c, ey = d; const [x0, y0, x1, y1] = n.loop;
        const onLeft = Math.abs(a - x0) < 0.5 && Math.abs(c - x0) < 0.5, onBottom = Math.abs(b - y1) < 0.5 && Math.abs(d - y1) < 0.5, onRight = Math.abs(a - x1) < 0.5 && Math.abs(c - x1) < 0.5;
        const want = onLeft ? [0, -1] : onBottom ? [-1, 0] : onRight ? [0, 1] : (Math.abs(d - b) > 0.5 ? [0, (b < d ? 1 : -1) * (a < (x0 + x1) / 2 ? 1 : -1)] : [1, 0]);
        if ((c - a) * want[0] + (d - b) * want[1] < 0) { sx = c; sy = d; ex = a; ey = b; }
        const ph = ((t * sp) % gap + gap) % gap; for (let s = ph; s < L; s += gap) { const k = s / L; ctx.beginPath(); ctx.arc(sx + (ex - sx) * k, sy + (ey - sy) * k, S * 0.13, 0, 6.283); ctx.fill(); } });
    }
  });

  /* ---------- opamp ---------- */
  const OPF = { inverting: 'V_{out}=-\\frac{R_f}{R_{in}}V_{in}', noninverting: 'V_{out}=\\left(1+\\frac{R_f}{R_{in}}\\right)V_{in}', follower: 'V_{out}=V_{in}', integrator: 'V_{out}=-\\frac{1}{RC}\\int V_{in}\\,dt', differentiator: 'V_{out}=-RC\\frac{dV_{in}}{dt}', summing: 'V_{out}=-R_f\\left(\\frac{V_1}{R_1}+\\frac{V_2}{R_2}\\right)', comparator: 'V_{out}=+V_{sat}\\ \\text{若}\\ V_+>V_-' };
  D_('opamp', {
    subject: 'electronics', doc: '運算放大器電路（自動畫好輸入電阻、回授、接地與公式；有數值時算出增益）',
    props: { mode: "'inverting' 反相｜'noninverting' 非反相｜'follower' 電壓隨耦｜'integrator' 積分器｜'differentiator' 微分器｜'summing' 加法器｜'comparator' 比較器", rin: "輸入電阻，例 '10k'", rf: "回授電阻，例 '100k'", vin: '輸入電壓（選用，數字）', formula: 'false＝不顯示公式',
      ladder: "反相放大器前加 RC 梯形網路，並從輸出接回網路起點（RC 相移振盪器、RC 濾波串）：{stages:3, series:'C', c:'10nF', r:'10k'}（series 'C'＝串聯電容、並聯電阻接地；'R' 反過來）。只用在 mode 'inverting'" },
    keys: "'in' 輸入、'fb' 回授、'out' 輸出、'amp' 放大器、'ladder' RC 梯形網路（也可 'ladder1'～'ladder4' 單節）",
    build(n, D, s) {
      const S = D.S, mode = String(s.mode || 'inverting').toLowerCase(), c = 'ink', inv = !/^(noninverting|follower|comparator)$/.test(mode) || mode === 'comparator';
      const lad = s.ladder && mode === 'inverting' ? (L0 => { const sk = String(L0.series || 'C').toUpperCase() === 'R' ? 'R' : 'C'; return Object.assign({}, L0, { n: Math.max(1, Math.min(4, Math.round(+L0.stages || 3))), sk, hk: sk === 'C' ? 'R' : 'C', seg: S * 4.6 }); })(typeof s.ladder === 'object' ? s.ladder : {}) : null;
      const ax = S * 9, ay = 0, aw = S * 4.2, ah = S * 4.6; /* 三角形：左邊 x=ax，尖端 x=ax+aw */
      const minus = [ax, ay - ah * 0.25], plus = [ax, ay + ah * 0.25], out = [ax + aw, ay];
      D.key('amp'); D.poly([[ax, ay - ah / 2], [ax, ay + ah / 2], [ax + aw, ay]], true, { c: 'blue', f: 'blue', fa: 0.08, lw: 2.4 }); D.text('−', ax + S * 0.6, minus[1], { weight: 700 }); D.text('+', ax + S * 0.6, plus[1], { weight: 700 }); D.key(null);
      const W = (a, b, cc, d) => D.line(a, b, cc, d, { c, lw: 2.2 }), gnd = (x, y) => { W(x, y, x, y + S * 0.6); D.line(x - S * 0.6, y + S * 0.6, x + S * 0.6, y + S * 0.6, { c, lw: 2.2 }); D.line(x - S * 0.38, y + S * 0.85, x + S * 0.38, y + S * 0.85, { c, lw: 2 }); D.line(x - S * 0.16, y + S * 1.1, x + S * 0.16, y + S * 1.1, { c, lw: 1.8 }); };
      const R_ = (x1, y, x2, lab, key, kind) => { D.key(key); symbol(D, kind || 'R', x2 - x1, (a, q) => [x1 + a, y + q], S, c); if (lab) D.text(lab, (x1 + x2) / 2, y - S * 0.95, { size: 0.82, c: 'blue', ay: 1 }); D.key(null); };
      const ox = out[0] + S * 2.5; W(out[0], out[1], ox, out[1]); D.dot(ox, out[1], S * 0.15, 'ink'); D.key('out'); D.text('$V_{out}$', ox + S * 0.4, out[1], { ax: 0, c: 'gold' }); D.key(null);
      const inX = S * 0.5, rinTxt = s.rin ? '$R_{in}$ ' + s.rin : '$R_{in}$', rfTxt = s.rf ? '$R_f$ ' + s.rf : '$R_f$';
      const fbY = ay - ah / 2 - S * 2.2, nodeX = ax - S * 1.6;
      if (mode === 'follower') { W(ax - S * 1, minus[1], ax, minus[1]); W(ax - S * 1, minus[1], ax - S * 1, fbY); W(ax - S * 1, fbY, ox - S * 0.8, fbY); W(ox - S * 0.8, fbY, ox - S * 0.8, out[1]); D.dot(ox - S * 0.8, out[1], S * 0.14, 'ink'); W(inX, plus[1], ax, plus[1]); D.key('in'); D.text('$V_{in}$', inX - S * 0.3, plus[1], { ax: 1, c: 'gold' }); D.key(null); }
      else if (mode === 'comparator') { W(inX, plus[1], ax, plus[1]); W(inX, minus[1], ax, minus[1]); D.key('in'); D.text('$V_{in}$', inX - S * 0.3, plus[1], { ax: 1, c: 'gold' }); D.text('$V_{ref}$', inX - S * 0.3, minus[1], { ax: 1, c: 'teal' }); D.key(null); }
      else {
        const sig = mode === 'noninverting' ? plus : minus, other = mode === 'noninverting' ? minus : plus;
        /* 回授：從輸出拉到反相端上方 */
        W(nodeX, minus[1], ax, minus[1]); W(nodeX, minus[1], nodeX, fbY); D.dot(nodeX, minus[1], S * 0.14, 'ink');
        const fk = mode === 'integrator' ? 'C' : 'R', fx1 = nodeX + S * 1.2, fx2 = ox - S * 2.0;
        W(nodeX, fbY, fx1, fbY); R_(fx1, fbY, fx2, fk === 'C' ? '$C$' : rfTxt, 'fb', fk); W(fx2, fbY, ox - S * 0.8, fbY); W(ox - S * 0.8, fbY, ox - S * 0.8, out[1]); D.dot(ox - S * 0.8, out[1], S * 0.14, 'ink');
        if (mode === 'noninverting') { /* R_in 從反相端接地，訊號進 + 端 */ W(nodeX, minus[1], nodeX - S * 1.2, minus[1]); const gx = nodeX - S * 1.2; R_(gx - S * 3.6, minus[1], gx, rinTxt, 'rin'); gnd(gx - S * 3.6 - S * 0.0, minus[1]); W(inX, plus[1], ax, plus[1]); D.key('in'); D.text('$V_{in}$', inX - S * 0.3, plus[1], { ax: 1, c: 'gold' }); D.key(null); }
        else {
          const ik = mode === 'differentiator' ? 'C' : 'R';
          if (mode === 'summing') { [0, 1].forEach(i => { const yy = minus[1] - S * 1.6 + i * S * 3.2; R_(inX + S * 1.2, yy, nodeX - S * 0.8, '$R_' + (i + 1) + '$', 'in' + (i + 1)); W(inX, yy, inX + S * 1.2, yy); W(nodeX - S * 0.8, yy, nodeX, yy); D.text('$V_' + (i + 1) + '$', inX - S * 0.3, yy, { ax: 1, c: 'gold' }); }); W(nodeX, minus[1] - S * 1.6, nodeX, minus[1] + S * 1.6); }
          else { R_(inX + S * 1.2, minus[1], nodeX - S * 0.6, ik === 'C' ? '$C$' : rinTxt, 'rin', ik); W(inX, minus[1], inX + S * 1.2, minus[1]); W(nodeX - S * 0.6, minus[1], nodeX, minus[1]);
            if (lad) { /* RC 梯形網路：串聯元件一路往右接到 R_in，每節後面一個並聯元件接地；輸出從下方繞回網路起點 */
              const y = minus[1], x0 = inX - lad.n * lad.seg, yG = y + S * 3.8, yB = y + S * 6.4, lk = k => (lad[k.toLowerCase()] ? ' ' + lad[k.toLowerCase()] : '');
              for (let i = 0; i < lad.n; i++) { const xa = x0 + i * lad.seg, xb = xa + S * 3.4, nx = xa + lad.seg - (lad.seg - S * 3.4) / 2;
                D.key('ladder' + (i + 1)); symbol(D, lad.sk, xb - xa, (a, q) => [xa + a, y + q], S, c); D.text('$' + lad.sk + '_' + (i + 1) + '$' + lk(lad.sk), (xa + xb) / 2, y - S * 0.95, { size: 0.82, c: 'blue', ay: 1 });
                W(xb, y, xa + lad.seg, y); symbol(D, lad.hk, yG - y, (a, q) => [nx - q, y + a], S, c); D.text('$' + lad.hk + '_' + (i + 1) + '$' + lk(lad.hk), nx + S * 0.9, (y + yG) / 2, { size: 0.82, c: 'blue', ax: 0 }); D.key(null);
                D.dot(nx, y, S * 0.14, 'ink'); gnd(nx, yG); }
              D.key('fb'); W(ox, out[1], ox, yB); W(ox, yB, x0 - S * 0.8, yB); W(x0 - S * 0.8, yB, x0 - S * 0.8, y); W(x0 - S * 0.8, y, x0, y); D.key(null); D.dot(ox, out[1], S * 0.15, 'ink'); }
            else { D.key('in'); D.text('$V_{in}$', inX - S * 0.3, minus[1], { ax: 1, c: 'gold' }); D.key(null); } }
          W(ax - S * 0.8, plus[1], ax, plus[1]); gnd(ax - S * 0.8, plus[1]);
        }
        void other;
      }
      if (s.formula !== false && OPF[mode]) {
        D.stage(); let t = '$' + OPF[mode] + '$';
        if (lad) t = lad.n === 3 ? (lad.sk === 'C' ? '$f=\\frac{1}{2\\pi RC\\sqrt{6}}$' : '$f=\\frac{\\sqrt{6}}{2\\pi RC}$') + '\n起振：$R_f/R_{in}\\ge 29$' : '迴路相移 360°、增益 ≥ 1 才會起振'; const ri = val(s.rin), rf = val(s.rf);
        if (isFinite(ri) && isFinite(rf) && ri > 0 && (mode === 'inverting' || mode === 'noninverting')) { const g = mode === 'inverting' ? -rf / ri : 1 + rf / ri; t += '\n增益 = ' + pk.fmt(g, 2); const vi = val(s.vin); if (isFinite(vi)) t += '，$V_{out}$ = ' + pk.fmt(g * vi, 2) + ' V'; }
        D.key('formula'); { const fl = 'τ = ' + (rl ? 'L/R' : 'RC') + ' = ' + pk.eng(tau, 's'), yA = Math.abs(peak) / ysc[0]; D.label(fl, fr.W * 0.62, fr.H / 2, { size: 0.85, c: 'teal', cands: [[fr.W * 0.62, fr.Y(neg ? -yA * 0.25 : yA * 0.3), 0.5, 0.5], [fr.W * 0.62, fr.Y(neg ? -yA * 0.75 : yA * 0.75), 0.5, 0.5], [fr.W * 0.62, fr.Y(neg ? -yA * 0.5 : yA * 0.5), 0.5, 0.5], [fr.W * 0.85, fr.Y(neg ? -yA * 0.5 : yA * 0.5), 0.5, 0.5]] }); } D.key(null);
      }
      void inv;
    }
  });

  /* ---------- pnjunction ---------- */
  D_('pnjunction', {
    subject: 'electronics', doc: 'PN 接面：P 區電洞、N 區電子、中間空乏區（偏壓改變寬度）。會動：{run:id} 載子移動（順偏時電流流過）',
    props: { bias: "'none' 無偏壓｜'forward' 順偏｜'reverse' 逆偏", battery: 'true 畫出外接電池' },
    keys: "'p'、'n'、'depletion'",
    build(n, D, s) {
      const S = D.S, bias = String(s.bias || 'none'), W = S * 18, H = S * 6, dw = bias === 'forward' ? S * 1.2 : bias === 'reverse' ? S * 5 : S * 2.8, mx = W / 2;
      n.pj = { W, H, dw, mx, bias };
      D.key('p'); D.rect(0, 0, mx, H, S * 0.3, { c: 'red', f: 'red', fa: 0.08 }); D.text('P 型', S * 0.4, -S * 0.5, { ax: 0, ay: 1, weight: 700, c: 'red' }); D.key(null);
      D.key('n'); D.rect(mx, 0, mx, H, S * 0.3, { c: 'blue', f: 'blue', fa: 0.08 }); D.text('N 型', W - S * 0.4, -S * 0.5, { ax: 1, ay: 1, weight: 700, c: 'blue' }); D.key(null);
      D.stage(); D.key('depletion'); D.rect(mx - dw / 2, 0, dw, H, 0, { c: 'grey', f: 'grey', fa: 0.25, dash: [5, 4], lw: 1.4 });
      const rows = 4; for (let r = 0; r < rows; r++) { const y = H * (r + 0.5) / rows; for (let k = 0; k < Math.max(1, Math.floor(dw / 2 / (S * 0.9))); k++) { D.text('−', mx - dw / 2 + S * 0.45 + k * S * 0.9, y, { size: 0.9, c: 'red', weight: 700, solo: true }); D.text('+', mx + dw / 2 - S * 0.45 - k * S * 0.9, y, { size: 0.9, c: 'blue', weight: 700, solo: true }); } }
      D.text('空乏區', mx, H + S * 0.5, { size: 0.85, ay: 0, c: 'grey' }); D.key(null);
      if (s.battery !== false && bias !== 'none') { D.stage(); const by = H + S * 2.6, fw = bias === 'forward'; D.line(0, H / 2, -S * 1.2, H / 2, { c: 'ink' }); D.line(-S * 1.2, H / 2, -S * 1.2, by, { c: 'ink' }); D.line(W, H / 2, W + S * 1.2, H / 2, { c: 'ink' }); D.line(W + S * 1.2, H / 2, W + S * 1.2, by, { c: 'ink' });
        const bx = mx - S * 1.6; D.line(-S * 1.2, by, bx, by, { c: 'ink' }); D.line(bx + S * 3.2, by, W + S * 1.2, by, { c: 'ink' }); symbol(D, 'V', S * 3.2, (a, q) => fw ? [bx + a, by + q] : [bx + S * 3.2 - a, by + q], S, 'gold', { noPlus: true });
        D.text(fw ? '順向偏壓：P 接 +' : '逆向偏壓：P 接 −', mx, by + S * 1.2, { size: 0.85, ay: 0, c: 'gold' }); D.text('+', fw ? bx - S * 0.5 : bx + S * 3.7, by - S * 0.6, { size: 0.85, c: 'gold', solo: true }); }
      /* 載子固定的「家」位置（用簡單的亂數表，不用 Math.random，重畫一樣） */
      const hs = [], es = []; let q = 7; const rnd = () => (q = (q * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 26; i++) { hs.push([rnd() * (mx - dw / 2 - S * 0.6) + S * 0.3, rnd() * (H - S * 0.6) + S * 0.3]); es.push([mx + dw / 2 + S * 0.3 + rnd() * (mx - dw / 2 - S * 0.6), rnd() * (H - S * 0.6) + S * 0.3]); }
      n.pj.hs = hs; n.pj.es = es;
    },
    live(n, pen, t) {
      const ctx = pen.ctx, S = n.R.S, P = n.pj, flow = P.bias === 'forward' ? 1 : 0, sp = S * 1.6;
      ctx.lineWidth = 1.6;
      P.hs.forEach((h, i) => { let x = h[0]; if (flow) x = ((h[0] + t * sp + i * 3) % P.W); else x = h[0] + Math.sin(t * 2 + i) * S * 0.12; if (!flow && x > P.mx - P.dw / 2 - S * 0.2) return; ctx.strokeStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, h[1], S * 0.2, 0, 6.283); ctx.stroke(); });
      P.es.forEach((e, i) => { let x = e[0]; if (flow) x = (((e[0] - t * sp - i * 3) % P.W) + P.W) % P.W; else x = e[0] + Math.cos(t * 2 + i) * S * 0.12; if (!flow && x < P.mx + P.dw / 2 + S * 0.2) return; ctx.fillStyle = pen.col('blue'); ctx.beginPath(); ctx.arc(x, e[1], S * 0.18, 0, 6.283); ctx.fill(); });
    }
  });

  /* ---------- rectifier ---------- */
  D_('rectifier', {
    subject: 'electronics', doc: '整流波形：上面輸入正弦波、下面輸出（半波／全波，可加電容濾波看漣波）。會動：{run:id} 掃描線',
    props: { mode: "'half' 半波｜'full' 全波（橋式）", filter: 'true＝加電容濾波（畫出漣波）', cycles: '畫幾個週期（預設 3）' },
    keys: "'in'、'out'",
    build(n, D, s) {
      const S = D.S, W = S * 20, H = S * 3.2, cyc = pk.num(s.cycles, 3), full = /full|bridge/.test(String(s.mode || 'half'));
      const F = t => Math.sin(t * cyc * 2 * Math.PI), out = t => { const v = F(t); return full ? Math.abs(v) : Math.max(0, v); };
      const plot = (y0, f, col, lab, key) => { D.key(key); D.line(0, y0, W, y0, { c: 'grey', lw: 1.2 }); D.line(0, y0 - H, 0, y0 + H, { c: 'grey', lw: 1.2 }); const pts = []; for (let i = 0; i <= 240; i++) { const t = i / 240; pts.push([t * W, y0 - f(t) * H * 0.85]); } D.poly(pts, false, { c: col, lw: 2.6 }); D.text(lab, -S * 0.4, y0 - H * 0.85, { ax: 1, c: col, size: 0.9 }); D.key(null); };
      plot(0, F, 'blue', '$V_{in}$', 'in'); D.stage();
      const y1 = H * 2 + S * 2.5;
      let g = out;
      if (s.filter) { const tau = full ? 7 : 7, per = 1 / cyc / (full ? 2 : 1); const vals = []; let v = 0; for (let i = 0; i <= 2400; i++) { const t = i / 2400, o = out(t); v = Math.max(o, v * Math.exp(-(1 / 2400) / (per * tau))); vals.push(v); } g = t => vals[Math.round(t * 2400)]; plot(y1, out, 'grey', '', 'raw'); }
      plot(y1, g, 'gold', '$V_{out}$', 'out');
      D.text(full ? '全波整流：負半週翻上來' : '半波整流：負半週被擋掉', W / 2, y1 + S * 1.0, { size: 0.85, ay: 0, c: 'teal' });
      n.rc = { W, H, y1 };
    },
    live(n, pen, t) { const ctx = pen.ctx, r = n.rc; if (!t) return; const x = ((t * 0.25) % 1) * r.W; ctx.strokeStyle = pen.col('accent'); ctx.globalAlpha *= 0.6; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x, -r.H); ctx.lineTo(x, r.y1 + r.H); ctx.stroke(); ctx.setLineDash([]); }
  });

  /* ---------- bands ---------- */
  D_('bands', {
    subject: 'electronics', doc: '能帶圖：導體／半導體／絕緣體並排比較能隙；會動：{run:id} 電子被激發跳到導帶',
    props: { show: "要畫哪幾個：['conductor','semiconductor','insulator']（預設三個）", gap: "半導體能隙文字，例 '1.1 eV'" },
    keys: "'conductor'、'semiconductor'、'insulator'",
    build(n, D, s) {
      const S = D.S, list = arr(s.show && Array.isArray(s.show) ? s.show : ['conductor', 'semiconductor', 'insulator']), NAME = { conductor: '導體', semiconductor: '半導體', insulator: '絕緣體' }, GAP = { conductor: -0.4, semiconductor: 1.6, insulator: 4.2 };
      const w = S * 5, bh = S * 2.4, top0 = 0; n.bd = [];
      list.forEach((k, i) => {
        const x = i * (w + S * 2.4), g = GAP[k] == null ? 1.6 : GAP[k], cbTop = top0, cbBot = cbTop + bh, vbTop = cbBot + g * S, vbBot = vbTop + bh;
        D.key(k); D.rect(x, cbTop, w, bh, S * 0.2, { c: 'blue', f: 'blue', fa: 0.12 }); D.rect(x, vbTop, w, bh, S * 0.2, { c: 'red', f: 'red', fa: 0.28 });
        D.text('導帶', x + w / 2, cbTop + bh / 2, { size: 0.8, c: 'blue' }); D.text('價帶', x + w / 2, vbTop + bh / 2, { size: 0.8, c: 'red' });
        if (g > 0.5) { D.arrow(x + w + S * 0.5, cbBot + 2, x + w + S * 0.5, vbTop - 2, { c: 'grey', lw: 1.4, head: 7 }); D.arrow(x + w + S * 0.5, vbTop - 2, x + w + S * 0.5, cbBot + 2, { c: 'grey', lw: 1.4, head: 7 }); D.text(k === 'semiconductor' && s.gap ? String(s.gap) : '$E_g$', x + w / 2, (cbBot + vbTop) / 2, { size: 0.8, c: 'grey' }); }
        else D.text('重疊', x + w + S * 0.3, (cbBot + vbTop) / 2, { size: 0.75, ax: 0, c: 'grey' });
        D.text(NAME[k] || k, x + w / 2, Math.max(vbBot, cbBot) + S * 0.8, { weight: 700, ay: 0 }); D.key(null); D.stage();
        n.bd.push({ x, w, cbTop, cbBot, vbTop, g });
      });
    },
    live(n, pen, t) { const ctx = pen.ctx, S = n.R.S; n.bd.forEach((b, i) => { const rate = b.g < 0.5 ? 1 : b.g < 3 ? 0.55 : 0; for (let k = 0; k < 5; k++) { const ph = (t * 0.6 + k * 0.2 + i * 0.13) % 1, x = b.x + b.w * (k + 0.5) / 5; let y = b.vbTop + S * 0.3; if (k / 5 < rate) { const u = Math.min(1, ph * 2); y = b.vbTop + S * 0.3 + (b.cbBot - S * 0.3 - (b.vbTop + S * 0.3)) * (u < 1 ? u * u * (3 - 2 * u) : 1); } ctx.fillStyle = pen.col('gold'); ctx.beginPath(); ctx.arc(x, y, S * 0.17, 0, 6.283); ctx.fill(); } }); }
  });

  /* ---------- 共用：數值座標圖（軸、刻度、曲線），座標由程式算 ---------- */
  function nice(x) { const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; }
  function frame(D, o) { /* o: {xmax, ymax, xlab, ylab, W, H, xlog:[a,b], ymin} → 回傳 X(), Y() */
    const S = D.S, W = o.W || S * 15, H = o.H || S * 8.5, ymin = o.ymin || 0;
    const X = o.xlog ? v => (Math.log10(v) - Math.log10(o.xlog[0])) / (Math.log10(o.xlog[1]) - Math.log10(o.xlog[0])) * W : v => v / o.xmax * W;
    const Y = v => H - (v - ymin) / (o.ymax - ymin) * H;
    D.key('axes');
    D.arrow(0, H, W + S * 0.8, H, { c: 'grey', lw: 1.4, head: 8 }); D.arrow(0, Math.max(H, Y(0)) , 0, -S * 0.8, { c: 'grey', lw: 1.4, head: 8 });
    if (ymin < 0) D.line(0, Y(0), W, Y(0), { c: 'grey', lw: 1, dash: [3, 4] });
    if (o.xlog) { for (let d = Math.ceil(Math.log10(o.xlog[0])); d <= Math.floor(Math.log10(o.xlog[1])); d++) { const v = Math.pow(10, d), x = X(v); D.line(x, H, x, H + S * 0.25, { c: 'grey', lw: 1 }); D.text(pk.eng(v, o.xu || ''), x, H + S * 0.45, { size: 0.62, c: 'grey', ay: 0 }); } }
    else { const st = nice(o.xmax / 5); for (let v = st; v <= o.xmax * 1.0001; v += st) { const x = X(v); D.line(x, H, x, H + S * 0.25, { c: 'grey', lw: 1 }); D.text(pk.fmt(v, 3), x, H + S * 0.45, { size: 0.62, c: 'grey', ay: 0 }); } }
    { const st = nice((o.ymax - ymin) / 5); for (let v = Math.ceil(ymin / st) * st; v <= o.ymax * 1.0001; v += st) { if (Math.abs(v) < st * 1e-6) continue; const y = Y(v); D.line(-S * 0.25, y, 0, y, { c: 'grey', lw: 1 }); D.text(pk.fmt(v, 3), -S * 0.4, y, { size: 0.62, c: 'grey', ax: 1 }); } }
    D.text(o.xlab || '', W + S * 1.0, H, { size: 0.8, ax: 0, c: 'ink' }); D.text(o.ylab || '', 0, -S * 1.3, { size: 0.8, ay: 1, c: 'ink' });
    D.key(null); D.stage(); return { X, Y, W, H };
  }
  const path = (D, fr, f, x0, x1, st, n) => { const pts = []; n = n || 160; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = f(x); if (isFinite(y)) pts.push([fr.X(x), fr.Y(y)]); } if (pts.length > 1) D.poly(pts, false, st); return pts; };

  /* ---------- ivcurve：二極體／齊納／BJT／MOSFET 特性曲線＋負載線＋工作點（全部由程式算） ---------- */
  D_('ivcurve', {
    subject: 'electronics',
    doc: "元件特性曲線（I-V），曲線、負載線、工作點 Q 都由程式算：二極體 mode:'diode'（vt 導通電壓）、齊納 'zener'（vz 崩潰電壓）、BJT 輸出特性 'bjt'（beta、ib 一組基極電流 μA、vcc＋rc 畫負載線、q 指定哪個 ib 是工作點）、MOSFET 輸出特性 'nmos'（vt 臨界電壓、k 單位 mA/V²、vgs 一組閘極電壓、vdd＋rd 畫負載線、q 指定哪個 vgs）。會動：{run:id} 工作點沿負載線移動",
    props: { mode: "'diode'｜'zener'｜'bjt'｜'nmos'", vt: '二極體導通電壓（預設 0.7）或 MOSFET 臨界電壓 Vt（預設 1）', vz: '齊納崩潰電壓（預設 5.1）', beta: 'BJT 的 β（預設 100）', ib: 'BJT 基極電流（μA）陣列，例 [10,20,30,40]', k: "MOSFET 的 k（mA/V²，I_D = k(V_GS−V_t)²，預設 0.5）", vgs: 'MOSFET 閘極電壓陣列，例 [2,3,4]', vcc: 'BJT 電源電壓（畫負載線）', rc: "BJT 集極電阻，例 '2kΩ'", vdd: 'MOSFET 電源電壓', rd: "MOSFET 汲極電阻，例 '1kΩ'", q: '工作點用哪一條（ib 或 vgs 的值）' },
    keys: "'axes'、'curves'、'c0'～'c5'（各條曲線）、'region'（飽和／三極區分界）、'load'、'q'",
    build(n, D, s) {
      const S = D.S, mode = String(s.mode || 'diode').toLowerCase(); n.q = null;
      if (mode === 'diode' || mode === 'zener') {
        const vt = pk.num(s.vt, 0.7), vz = pk.num(s.vz, 5.1), zen = mode === 'zener', Imax = 20;
        const xmin = zen ? -(vz + 1.5) : -1.5, xmax = Math.max(1.2, vt + 0.5);
        /* 用 Shockley 模型，讓 I 在 vt 附近約 1 mA 起飛 */
        const nVT = 0.026 * 1.8, Is = 1 / Math.exp(vt / nVT), I = v => v >= 0 ? Is * (Math.exp(v / nVT) - 1) : zen && v < -vz ? -(Math.exp((-v - vz) / 0.04) - 1) - Is : -Is * 0;
        const W = S * 15, H = S * 8.5, ox = -xmin / (xmax - xmin) * W, oy = H * 0.55;
        const X = v => ox + v / (xmax - xmin) * W, Y = i => oy - i / Imax * oy;
        D.key('axes'); D.arrow(0, oy, W + S * 0.6, oy, { c: 'grey', lw: 1.4, head: 8 }); D.arrow(ox, H, ox, -S * 0.6, { c: 'grey', lw: 1.4, head: 8 });
        D.text('$V_D$ (V)', W + S * 0.9, oy, { size: 0.8, ax: 0 }); D.text('$I_D$ (mA)', ox, -S * 1.1, { size: 0.8, ay: 1 });
        [vt].concat(zen ? [-vz] : []).forEach(v => { D.line(X(v), oy - S * 0.2, X(v), oy + S * 0.2, { c: 'grey', lw: 1 }); });
        D.key(null); D.stage(); D.key('curves');
        const pts = []; for (let k = 0; k <= 400; k++) { const v = xmin + (xmax - xmin) * k / 400, i = I(v); if (i > Imax * 1.05 || i < -Imax * 0.75) continue; pts.push([X(v), Y(i)]); } D.poly(pts, false, { c: 'blue', lw: 2.8 }); D.key(null); D.stage();
        D.key('region'); D.line(X(vt), Y(0), X(vt), Y(Imax), { c: 'gold', lw: 1.4, dash: [5, 4] }); const vAt = i => nVT * Math.log(i / Is + 1);   /* 曲線上電流 i 的位置，標籤放曲線右邊，不壓到陡升段 */
        D.label('導通 ' + pk.fmt(vt, 2) + ' V', X(vt), Y(Imax * 0.6), { size: 0.75, c: 'gold', cands: [[X(vAt(Imax * 0.6)) + S * 0.35, Y(Imax * 0.6), 0, 0.5], [X(vAt(Imax * 0.9)) + S * 0.35, Y(Imax * 0.9), 0, 0.5], [X(vt) - S * 0.3, Y(Imax * 0.85), 1, 0.5], [X(vt) - S * 0.3, Y(Imax * 0.5), 1, 0.5]] });
        D.text('順偏', X(xmax * 0.55), oy + S * 0.9, { size: 0.72, c: 'grey', ay: 0 }); D.text(zen ? '逆偏（幾乎沒電流）' : '逆偏：只有極小的漏電流', X(xmin * (zen ? 0.4 : 0.55)), oy - S * 0.8, { size: 0.72, c: 'grey' });
        if (zen) { D.line(X(-vz), oy, X(-vz), Y(-Imax * 0.7), { c: 'red', lw: 1.4, dash: [5, 4] }); D.text('崩潰 −' + pk.fmt(vz, 2) + ' V：電壓幾乎固定', X(-vz) + S * 0.3, Y(-Imax * 0.55), { size: 0.75, c: 'red', ax: 0 }); }
        D.key(null); n.iv = { X, Y, kind: 'diode' }; return;
      }
      const bjt = mode !== 'nmos';
      const list = arr(bjt ? (s.ib || [10, 20, 30, 40]) : (s.vgs || [2, 3, 4])).map(Number).filter(isFinite);
      const beta = pk.num(s.beta, 100), vt = pk.num(s.vt, 1), k = pk.num(s.k, 0.5);
      const sup = pk.num(bjt ? s.vcc : s.vdd, NaN), rl = K.pk.siVal(bjt ? s.rc : s.rd);
      const iOut = (p, v) => { if (bjt) { const ic = beta * p / 1000, sat = 0.2; return v <= 0 ? 0 : v < sat ? ic * v / sat : ic * (1 + (v - sat) / 100); }
        const ov = p - vt; if (ov <= 0) return 0; return v < ov ? k * (2 * ov * v - v * v) : k * ov * ov * (1 + (v - ov) * 0.02); };
      const xmax = isFinite(sup) ? sup * 1.15 : bjt ? 10 : 8, ymax0 = Math.max(...list.map(p => iOut(p, xmax))), ymax = isFinite(sup) && isFinite(rl) && rl > 0 ? Math.max(ymax0, sup / rl * 1000) * 1.12 : ymax0 * 1.15;
      const fr = frame(D, { xmax, ymax, xlab: bjt ? '$V_{CE}$ (V)' : '$V_{DS}$ (V)', ylab: bjt ? '$I_C$ (mA)' : '$I_D$ (mA)' });
      /* 負載線、工作點先算好：之後才畫，但標籤要先讓開 */
      const hasLoad = isFinite(sup) && isFinite(rl) && rl > 0, iMax = hasLoad ? sup / rl * 1000 : 0, qp = s.q != null ? Number(s.q) : list[Math.floor(list.length / 2)];
      let vq = NaN, iq = NaN; if (hasLoad) { let a = 0, b = sup; const g = v => iOut(qp, v) - (sup - v) / rl * 1000; for (let it = 0; it < 60; it++) { const m = (a + b) / 2; if (g(a) * g(m) <= 0) b = m; else a = m; } vq = (a + b) / 2; iq = (sup - vq) / rl * 1000; }
      const loadSeg = hasLoad ? [{ seg: [fr.X(0), fr.Y(iMax), fr.X(sup), fr.Y(0)] }, { seg: [fr.X(vq), fr.Y(iq), fr.X(vq), fr.Y(0)] }, { seg: [fr.X(vq), fr.Y(iq), fr.X(0), fr.Y(iq)] }] : [];
      D.key('curves');
      list.forEach((p, i) => { D.key('c' + i); const pts = path(D, fr, v => iOut(p, v), 0, xmax, { c: 'blue', lw: 2.4 }); const e = pts[pts.length - 1], tx = e[0] + S * 0.2;
        D.label((bjt ? '$I_B$=' + pk.fmt(p, 2) + 'μA' : '$V_{GS}$=' + pk.fmt(p, 2) + 'V'), e[0], e[1], { size: 0.66, c: 'blue', avoid: loadSeg, cands: [[tx, e[1], 0, 0.5], [tx, e[1] - S * 0.45, 0, 0.5], [tx, e[1] - S * 0.9, 0, 0.5], [e[0] - S * 0.2, e[1] - S * 0.3, 1, 1]] }); D.key(null); });
      D.stage(); D.key('region');
      const ic0 = Math.min(...list.map(p => iOut(p, xmax * 0.3)));   /* 最低那條曲線和橫軸之間的空隙 */
      if (bjt) { D.line(fr.X(0.2), fr.Y(0), fr.X(0.2), fr.Y(ymax * 0.95), { c: 'gold', lw: 1.3, dash: [5, 4] });
        D.label('飽和區', fr.X(0.2), fr.Y(ic0 / 2), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(0.2) + S * 0.25, fr.Y(ic0 / 2), 0, 0.5], [fr.X(0.2) + S * 0.25, fr.Y(ymax * 0.97), 0, 0], [fr.X(0.2) + S * 0.25, fr.Y(ymax * 0.6), 0, 0.5]] });
        D.label('主動區', fr.X(xmax * 0.6), fr.Y(ymax * 0.97), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(xmax * 0.6), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.75), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.6), fr.Y((ic0 + Math.max(...list.map(p => iOut(p, xmax * 0.6)))) / 2), 0.5, 0.5]] }); }
      else { const pts = []; for (let i = 0; i <= 60; i++) { const ov = (Math.max(...list) - vt) * 1.08 * i / 60; const y = k * ov * ov; if (y > ymax * 0.96) break; pts.push([fr.X(ov), fr.Y(y)]); } if (pts.length > 1) D.poly(pts, false, { c: 'gold', lw: 1.3, dash: [5, 4] });
        D.label('三極區', fr.X(0.15), fr.Y(ymax * 0.95), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(0.15), fr.Y(ymax * 0.97), 0, 0], [fr.X(0), fr.Y(ymax * 1.0) - S * 0.15, 0, 1], [fr.X(0.15), fr.Y(ymax * 0.75), 0, 0.5]] });
        D.label('飽和區（定電流）', fr.X(xmax * 0.62), fr.Y(ymax * 0.97), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(xmax * 0.62), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.75), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.7), fr.Y(ymax * 1.0) - S * 0.15, 0.5, 1]] }); }
      D.key(null);
      if (hasLoad) {
        D.stage(); D.key('load'); D.line(fr.X(0), fr.Y(iMax), fr.X(sup), fr.Y(0), { c: 'red', lw: 2.2 });
        D.label('負載線', fr.X(sup * 0.25), fr.Y(iMax * 0.75), { size: 0.72, c: 'red', avoid: loadSeg.slice(1), cands: K.sideCands(D, '負載線', fr.X(0), fr.Y(iMax), fr.X(sup), fr.Y(0), { size: 0.72 }).filter(c => Math.hypot(c[0] - fr.X(vq), c[1] - fr.Y(iq)) > S * 3) });   /* 離工作點遠一點，留位置給 Q 的標籤 */ D.key(null);
        n.q = { vq, iq, sup, iMax, fr };
        D.stage(); D.key('q'); D.line(fr.X(vq), fr.Y(iq), fr.X(vq), fr.Y(0), { c: 'red', lw: 1, dash: [3, 4] }); D.line(fr.X(vq), fr.Y(iq), fr.X(0), fr.Y(iq), { c: 'red', lw: 1, dash: [3, 4] }); D.dot(fr.X(vq), fr.Y(iq), S * 0.22, 'red');
        D.label('Q（' + pk.fmt(vq, 2) + ' V, ' + pk.fmt(iq, 3) + ' mA）', fr.X(vq), fr.Y(iq), { size: 0.72, c: 'red', r: S * 0.35 }); D.key(null);
      }
    },
    live(n, pen, t) { const q = n.q; if (!q || !t) return; const ctx = pen.ctx, S = n.R.S, u = 0.5 + 0.42 * Math.sin(t * 1.2), v = q.sup * u, i = q.iMax * (1 - u);
      ctx.fillStyle = pen.col('accent'); ctx.globalAlpha *= 0.75; ctx.beginPath(); ctx.arc(q.fr.X(v), q.fr.Y(i), S * 0.18, 0, 6.283); ctx.fill(); }
  });

  /* ---------- transient：RC／RL 充放電（τ、63.2%、5τ 都由程式算） ---------- */
  D_('transient', {
    subject: 'electronics',
    doc: "RC／RL 暫態：充電或放電曲線，時間常數 τ、1τ 時的 63.2%（或 36.8%）、5τ 幾乎完成，都由程式算並標出。會動：{run:id} 點沿曲線走",
    props: { mode: "'rc'｜'rl'", action: "'charge' 充電（預設）｜'discharge' 放電", r: "電阻，例 '1kΩ'", c: "電容，例 '10μF'（rc）", l: "電感，例 '10mH'（rl）", v: "電源電壓，例 '5V'", show: "rc 時畫 'vc' 電容電壓（預設）或 'i' 電流" },
    keys: "'axes'、'curve'、'tau'、'five'、'formula'",
    build(n, D, s) {
      const S = D.S, rl = /rl/i.test(String(s.mode || 'rc')), dis = /dis|放/.test(String(s.action || '')), R = K.pk.siVal(s.r || '1k'), C = K.pk.siVal(s.c || '10u'), L = K.pk.siVal(s.l || '10m'), V = pk.num(K.pk.siVal(s.v || '5'), 5);
      const tau = rl ? L / R : R * C, showI = rl || /^i/.test(String(s.show || '')), tmax = tau * 6;
      const peak = showI ? V / R : V, unit = showI ? 'A' : 'V';
      const f = t => { const e = Math.exp(-t / tau); if (showI) return rl ? (dis ? peak * e : peak * (1 - e)) : peak * e * (dis ? -1 : 1); return dis ? V * e : V * (1 - e); };
      const neg = showI && !rl && dis;
      /* 時間用 τ 的工程單位 */
      const tu = tau >= 1 ? [1, 's'] : tau >= 1e-3 ? [1e-3, 'ms'] : tau >= 1e-6 ? [1e-6, 'μs'] : [1e-9, 'ns'];
      const ysc = Math.abs(peak) >= 1 ? [1, unit] : Math.abs(peak) >= 1e-3 ? [1e-3, 'm' + unit] : [1e-6, 'μ' + unit];
      const fr = frame(D, { xmax: tmax / tu[0], ymax: neg ? 0 : Math.abs(peak) / ysc[0] * 1.15, ymin: neg ? -Math.abs(peak) / ysc[0] * 1.15 : 0, xlab: '$t$ (' + tu[1] + ')', ylab: (showI ? '$i$' : '$v_C$') + ' (' + ysc[1] + ')' });
      const g = x => f(x * tu[0]) / ysc[0];
      D.key('curve'); path(D, fr, g, 0, tmax / tu[0], { c: 'blue', lw: 2.8 }); D.key(null); D.stage();
      const t1 = tau / tu[0], y1 = g(t1), y5 = g(5 * t1);
      D.key('tau'); D.line(fr.X(t1), fr.Y(0), fr.X(t1), fr.Y(y1), { c: 'gold', lw: 1.3, dash: [5, 4] }); D.line(fr.X(0), fr.Y(y1), fr.X(t1), fr.Y(y1), { c: 'gold', lw: 1.3, dash: [5, 4] }); D.dot(fr.X(t1), fr.Y(y1), S * 0.18, 'gold');
      const pct = (dis !== (showI && !rl && !dis) ? (dis ? 36.8 : 63.2) : 63.2);
      const t1lab = '1τ：' + pk.fmt(Math.abs(y1), 3) + ' ' + ysc[1] + '（' + (dis || (showI && !rl) ? '剩 36.8%' : pct + '%') + '）', rising = neg || !(dis || (showI && !rl));   /* 上升曲線：字放點的右下；下降曲線：放右上（曲線不在那邊） */
      { const bl = [fr.X(t1) + S * 0.35, fr.Y(y1) + S * 0.35, 0, 0], ab = [fr.X(t1) + S * 0.35, fr.Y(y1) - S * 0.35, 0, 1], lf = [fr.X(t1) - S * 0.35, fr.Y(y1) - S * 0.35, 1, 1]; D.label(t1lab, fr.X(t1), fr.Y(y1), { size: 0.72, c: 'gold', cands: rising ? [bl, lf, ab] : [ab, bl, lf] }); } D.key(null); D.stage();
      D.key('five'); D.dot(fr.X(5 * t1), fr.Y(y5), S * 0.15, 'teal'); D.label('5τ ≈ 完成', fr.X(5 * t1), fr.Y(y5), { size: 0.7, c: 'teal', cands: [[fr.X(5 * t1), fr.Y(y5) + (neg ? S * 0.45 : -S * 0.45), 0.5, neg ? 0 : 1], [fr.X(5 * t1), fr.Y(y5) + (neg ? -S * 0.45 : S * 0.45), 0.5, neg ? 1 : 0], [fr.X(5 * t1) - S * 0.3, fr.Y(y5) + (neg ? S * 0.45 : -S * 0.45), 1, neg ? 0 : 1]] }); D.key(null); D.stage();
      D.key('formula'); D.text('τ = ' + (rl ? 'L/R' : 'RC') + ' = ' + pk.eng(tau, 's'), fr.W * 0.62, neg ? fr.Y(-Math.abs(peak) / ysc[0] * 0.25) : fr.Y(Math.abs(peak) / ysc[0] * (dis || (showI && !rl) ? 0.75 : 0.3)), { size: 0.85, c: 'teal', bg: true }); D.key(null);
      n.tr = { fr, g, tmax: tmax / tu[0] };
    },
    live(n, pen, t) { const r = n.tr; if (!r || !t) return; const ctx = pen.ctx, S = n.R.S, x = ((t * 0.18) % 1) * r.tmax; ctx.fillStyle = pen.col('accent'); ctx.beginPath(); ctx.arc(r.fr.X(x), r.fr.Y(r.g(x)), S * 0.2, 0, 6.283); ctx.fill(); }
  });

  /* ---------- bode：一階 RC 低通／高通的波德圖（f_c、−3 dB、−20 dB/dec 由程式算） ---------- */
  D_('bode', {
    subject: 'electronics',
    doc: "波德圖：一階 RC 低通或高通濾波器的增益（dB）與相位，截止頻率 f_c = 1/(2πRC)、−3 dB 點、每十倍頻 −20 dB 的斜率都由程式算並標出",
    props: { filter: "'lowpass'（預設）｜'highpass'", r: "電阻，例 '1kΩ'", c: "電容，例 '100nF'", phase: 'true＝下面再畫相位圖' },
    keys: "'axes'、'mag'、'asym'、'fc'、'phase'",
    build(n, D, s) {
      const S = D.S, hp = /high|高/.test(String(s.filter || '')), R = K.pk.siVal(s.r || '1k'), C = K.pk.siVal(s.c || '100n'), fc = 1 / (2 * Math.PI * R * C);
      const f0 = fc / 100, f1 = fc * 100, H = (f) => { const x = f / fc; return hp ? 20 * Math.log10(x / Math.sqrt(1 + x * x)) : -20 * Math.log10(Math.sqrt(1 + x * x)); };
      const ph = f => { const x = f / fc; return hp ? 90 - Math.atan(x) * 180 / Math.PI : -Math.atan(x) * 180 / Math.PI; };
      const Hh = s.phase ? S * 6 : S * 8.5;
      const fr = frame(D, { xlog: [f0, f1], xu: 'Hz', ymax: 5, ymin: -45, H: Hh, xlab: '$f$', ylab: '增益 (dB)' });
      D.key('mag'); path(D, fr, H, f0, f1, { c: 'blue', lw: 2.8 }, 200); D.key(null); D.stage();
      const fcSeg = [{ seg: [fr.X(fc), fr.Y(5), fr.X(fc), fr.Y(-45)] }];
      D.key('asym'); if (hp) { D.line(fr.X(f0), fr.Y(-40), fr.X(fc), fr.Y(0), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.line(fr.X(fc), fr.Y(0), fr.X(f1), fr.Y(0), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.label('+20 dB/十倍頻', fr.X(fc / 10), fr.Y(-20), { size: 0.68, c: 'grey', avoid: fcSeg, cands: K.sideCands(D, '+20 dB/十倍頻', fr.X(f0), fr.Y(-40), fr.X(fc), fr.Y(0), { size: 0.68 }) }); }
      else { D.line(fr.X(f0), fr.Y(0), fr.X(fc), fr.Y(0), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.line(fr.X(fc), fr.Y(0), fr.X(f1), fr.Y(-40), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.label('−20 dB/十倍頻', fr.X(fc * 10), fr.Y(-20), { size: 0.68, c: 'grey', avoid: fcSeg, cands: K.sideCands(D, '−20 dB/十倍頻', fr.X(fc), fr.Y(0), fr.X(f1), fr.Y(-40), { size: 0.68 }) }); }
      D.key(null); D.stage();
      D.key('fc'); D.line(fr.X(fc), fr.Y(5), fr.X(fc), fr.Y(-45), { c: 'gold', lw: 1.3, dash: [5, 4] }); D.dot(fr.X(fc), fr.Y(H(fc)), S * 0.2, 'gold');
      { const xq = fr.X(fc), yq = fr.Y(H(fc)); D.label('$f_c$ = ' + pk.eng(fc, 'Hz') + '，−3 dB', xq, yq, { size: 0.74, c: 'gold', cands: hp ? [[xq + S * 0.35, yq + S * 0.5, 0, 0], [xq + S * 0.35, yq + S * 1.6, 0, 0], [xq - S * 0.35, yq - S * 0.5, 1, 1]] : [[xq - S * 0.35, yq + S * 0.5, 1, 0], [xq - S * 0.35, yq + S * 1.6, 1, 0], [xq + S * 0.35, yq - S * 0.5, 0, 1]] }); }
      D.label('$f_c=\\frac{1}{2\\pi RC}$', fr.X(hp ? f1 / 4 : f0 * 3), fr.Y(-30), { size: 0.8, c: 'teal', cands: [[fr.X(hp ? f1 / 4 : f0 * 3), fr.Y(-30)], [fr.X(hp ? f1 / 4 : f0 * 3), fr.Y(-20)], [fr.X(hp ? f1 / 8 : f0 * 6), fr.Y(-38)]] }); D.key(null);
      if (s.phase) { D.stage(); const y0 = Hh + S * 3; D.key('phase');
        const Yp = v => y0 + (hp ? (90 - v) : -v) / 90 * S * 4.5, X = fr.X; D.line(0, y0, fr.W, y0, { c: 'grey', lw: 1 }); D.line(0, y0, 0, y0 + S * 4.8, { c: 'grey', lw: 1 });
        const pts = []; for (let i = 0; i <= 200; i++) { const f = f0 * Math.pow(f1 / f0, i / 200); pts.push([X(f), Yp(ph(f))]); } D.poly(pts, false, { c: 'purple', lw: 2.6 });
        D.text(hp ? '+90°' : '0°', -S * 0.4, y0, { size: 0.62, c: 'grey', ax: 1 }); D.text(hp ? '0°' : '−90°', -S * 0.4, y0 + S * 4.5, { size: 0.62, c: 'grey', ax: 1 }); D.text('相位', -S * 0.4, y0 + S * 2.25, { size: 0.7, ax: 1, c: 'purple' });
        D.dot(X(fc), Yp(ph(fc)), S * 0.16, 'gold'); D.text((hp ? '+45°' : '−45°'), X(fc) + S * 0.3, Yp(ph(fc)), { size: 0.66, c: 'gold', ax: 0, bg: true }); D.key(null); }
    }
  });
})(Kinema);
