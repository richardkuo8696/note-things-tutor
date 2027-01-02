/* MIX A 電路圖：課本排法（Richard 12/20「電路複雜排版要非常規整、高質感」）
   根因：circuit 面板原本把網表交給 netlistsvg＋ELK，那是給數位邏輯「資料流」用的分層排版：
   電源會被排到圖中間、地線拉長繞一圈、標籤壓在線上、等寬粗體小字，看起來不像課本。
   課本上的電路幾乎都是「梯形」：電源在最左邊，上面一條線串過去（串聯元件橫放），
   每個節點往下垂直接到底下的地線（並聯／對地元件直放），所有線都對齊在格子上。
   這裡自己排這種梯形：只要網表是「上排節點連成一條線、其他元件都接地」就用課本排法，
   排不出來（橋式、有電晶體或運放）才交回原本的 netlistsvg。 */

  /* 節點名：n1、net3、node_2 這種自動編號不畫（學生會當成電流電壓符號）；in／out 寫成 Vᵢₙ、Vₒᵤₜ */
  const autoN = n => /^(n|net|node|nd|x|p|k|w)?[_-]?\d+[a-z]?$/i.test(String(n)), niceN = n => { const k = String(n).toLowerCase(); return k === 'in' || k === 'vin' ? 'Vᵢₙ' : k === 'out' || k === 'vout' ? 'Vₒᵤₜ' : k === 'mid' ? '' : /^[a-z]$/.test(k) ? k.toUpperCase() : n; };(function () {
  const R = SB.R, orig = R.circuit, NS = 'http://www.w3.org/2000/svg';
  const INK = '#1d1d22', SUB = '#5d5d68';
  const el = (tag, a, par) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (par) par.appendChild(e); return e; };
  const W = (s, px) => [...String(s)].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .58), 0) * px;
  /* 排不出課本排法、交回 netlistsvg 的電路（例如兩顆電晶體的電流鏡）：把它的符號庫改成課本樣子
     （電阻鋸齒、電壓源畫 ＋／−、電流源畫箭頭、線條粗細一致、非等寬字），只在 MIX A 生效 */
  try { let A = window.__ANALOG; if (A && !window.__ANALOG_TB) { const rep = (a, b) => { if (A.includes(a)) A = A.split(a).join(b); };
    rep('<path d="M10,0 H40 V10 H10 Z" class="symbol $cell_id"/>', '<path d="M10,5 L12.5,0 L17.5,10 L22.5,0 L27.5,10 L32.5,0 L37.5,10 L40,5" class="symbol $cell_id"/>');
    rep('<path d="M0,10 V40 H10 V10 Z" class="symbol $cell_id"/>', '<path d="M5,10 L0,12.5 L10,17.5 L0,22.5 L10,27.5 L0,32.5 L10,37.5 L5,40" class="symbol $cell_id"/>');
    rep('<path d="M16,10 V42" class="detail $cell_id"/>', '<path d="M16,14 V24 M11,19 H21 M11,34 H21" class="symbol $cell_id"/>');
    rep('<path d="M0,26 H32" class="detail $cell_id"/>', '<path d="M16,36 V15 M11,21 L16,15 L21,21" class="symbol $cell_id"/>');
    rep('font-family: "Courier New", monospace;', 'font-family: system-ui,-apple-system,"Segoe UI","Noto Sans TC",sans-serif;');
    rep('svg {\n  stroke: #000;\n  fill: none;\n}', 'svg {\n  stroke: #1d1d22;\n  fill: none;\n  stroke-width: 1.6;\n  stroke-linecap: round;\n}');
    window.__ANALOG = A; window.__ANALOG_TB = 1; } } catch (e) {}
  /* 圖上寫的名字：老師給什麼就寫什麼（Vs、R_th、C_in、E、燈泡）。網表只認得「元件字母開頭」的名字，不合的先給代號、畫的時候換回來 */
  let NAMES = new Map(); const dn = ref => String(NAMES.get(ref) ?? ref).replace(/^([A-Za-z]+)_\{?(\w+)\}?$/, '$1$2');
  const GENERIC = /^(resistor|capacitor|inductor|diode|battery|cell|bulb|lamp|switch|voltage|current|source|voltage ?source|current ?source|ammeter|voltmeter|電阻|電容|電感|二極體|電池|電源|電壓源|電流源|開關)$/i;
  const namer = NM => { const used = new Set(), cnt = {}; return (L, given) => { const g = String(given ?? '').trim(), t = g.replace(/\s+/g, ''), show = t && !GENERIC.test(g) && W(t, 1) <= 6 ? t : ''; let nm = show && /^[A-Za-z]\w*$/.test(t) && KIND[t[0].toUpperCase()] === KIND[L] && (KIND[L] !== 'M' || t[0].toUpperCase() === L) && !used.has(t.toUpperCase()) ? t : ''; if (!nm) { do { cnt[L] = (cnt[L] || 0) + 1; nm = L + cnt[L]; } while (used.has(nm)); if (show) NM.set(nm, show); } used.add(nm.toUpperCase()); return nm; }; };
  const SRC = new Set(['V', 'B', 'I', 'EV', 'EI']);
  /* 窄舞台（手機直放）：電路橫向排得緊一點、串聯元件的標籤改兩行，整張圖不用縮到字太小或被裁掉 */
  let NAR = false, BR = false; const narrow = () => { const st = document.getElementById('stage'); SB._awq = 1; NAR = (SB._awf ? SB._awf + 100 : (st && st.clientWidth) || 1280) < 900; };
  const lwS = e => NAR ? Math.max(W(dn(e.ref), 20), W(nice(e), 18)) : W(dn(e.ref), 20) + (nice(e) ? 10 + W(nice(e), 18) : 0);
  const KIND = { R: 'R', C: 'C', L: 'L', V: 'V', I: 'I', D: 'D', B: 'B', X: 'X', S: 'S', G: 'M', A: 'M', M: 'M' };
  const HALF = { EV: 26, EI: 26, R: 30, C: 7, L: 32, V: 24, I: 24, D: 13, B: 7, X: 17, S: 20, M: 21 };   // 元件本體沿著導線方向的半長

  function parse(src) {
    const out = [];
    for (let ln of String(src || '').split('\n')) { ln = ln.trim(); if (!ln || ln[0] === '*' || ln[0] === '.') continue;
      const ps = ln.split(/\s+/), c0 = ps[0][0].toUpperCase();
      if (c0 === 'U' || c0 === 'Q' || ps.length < 3) return null;   // 三隻腳的元件：交回 netlistsvg
      const k = KIND[c0] || 'R', nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
      /* 相依電源（電路學）：E 電壓控電壓、G 電壓控電流、F 電流控電流、H 電流控電壓。以前沒有這幾種，E／F／H 被畫成電阻、G 被畫成電表。
         → 菱形符號（電壓型有 ＋−、電流型有箭頭），數值寫成「2 v₂」「3 i(V1)」 */
      if ((c0 === 'E' || c0 === 'G') && ps.length >= 6 || (c0 === 'F' || c0 === 'H') && ps.length >= 5) { const sub = t => /^\d+$/.test(t) ? [...t].map(d => '₀₁₂₃₄₅₆₇₈₉'[d]).join('') : '(' + t + ')';
        const ctl = c0 === 'E' || c0 === 'G' ? 'v' + (nn(ps[4]) === '0' ? sub(nn(ps[3])) : sub(nn(ps[3])) + (/^\d+$/.test(nn(ps[3])) && /^\d+$/.test(nn(ps[4])) ? sub(nn(ps[4])) : '')) : 'i(' + ps[3] + ')', gain = ps[c0 === 'E' || c0 === 'G' ? 5 : 4];
        out.push({ ref: ps[0], k: c0 === 'E' || c0 === 'H' ? 'EV' : 'EI', c0, a: nn(ps[1]), b: nn(ps[2]), val: gain + ' ' + ctl, dep: 1 }); continue; }
      out.push({ ref: ps[0], k, c0, a: nn(ps[1]), b: nn(ps[2]), val: ps.slice(3).join(' ') }); }
    return out.length ? out : null;
  }
  /* 數值加單位：1k→1 kΩ、10u→10 μF、12→12 V */
  function nice(e) {
    const v = e.val.trim(); if (!v || v === e.ref) return '';
    if (isAC(e) && !/\d/.test(v)) return '';
    /* SPICE 的正弦源 SIN(偏移 振幅 頻率) 以前原樣印出來（又長又看不懂、手機上壓到元件）→ 寫成「10 V  60 Hz」；齊納二極體寫成 V_Z = 5.1 V */
    { const sm = v.match(/sin\s*\(\s*[-+\d.e]+\s*[a-zμ]*\s+([-+\d.e]+)\s*(meg|[munkμ])?v?\s+([\d.e+]+)\s*(meg|k|m|g)?/i); if (sm) { const pf = { k: 'k', m: 'm', meg: 'M', g: 'G', u: 'μ', 'μ': 'μ', n: 'n' }, ap = sm[2] ? pf[sm[2].toLowerCase()] || '' : '', fp = sm[4] ? (sm[4].toLowerCase() === 'meg' ? 'M' : pf[sm[4].toLowerCase()] || '') : ''; return `${sm[1]} ${ap}V  ${sm[3]} ${fp}Hz`; } }
    if (e.k === 'D') { const z = v.match(/z(?:ener)?\D*([\d.]+)\s*v?/i); if (z && /z/i.test(v)) return 'Vz = ' + z[1] + ' V'; if (/^(1n\d+|d|diode|led)$/i.test(v)) return /led/i.test(v) ? 'LED' : ''; }
    if (e.k === 'S' || e.k === 'M' || e.k === 'X') return '';
    if (e.dep) return v;
    const m = v.match(/^([-+]?[\d.]+)\s*(meg|[pnuµμmkKMG])?\s*(.*)$/i); if (!m) return v;
    const pre = { u: 'μ', 'µ': 'μ', meg: 'M', K: 'k' }[m[2]] ?? (m[2] || ''), rest = m[3];
    const unit = { R: 'Ω', C: 'F', L: 'H', V: 'V', B: 'V', I: 'A', D: '' }[e.k] || '';
    if (rest && !/^(ohms?|Ω|f|h|v|a)$/i.test(rest)) return v;
    return m[1] + ' ' + pre + unit;
  }
  const isAC = e => /sin|ac|~|交流/i.test(e.val);

  /* 試著排成梯形；排不出來回傳 null */
  function plan(E, end, begin) {
    let gnd = null, hasG = false; const nets = new Set(); E.forEach(e => { nets.add(e.a); nets.add(e.b); });
    if (nets.has('0')) { gnd = '0'; hasG = true; } else { const s = E.find(e => SRC.has(e.k)); if (!s) { if (!end && !begin) return null; gnd = '\u0000'; } else gnd = s.b; }
    const sh = new Map(), pairs = new Map(), adj = new Map();
    for (const e of E) { const ga = e.a === gnd, gb = e.b === gnd; if (ga && gb) continue;
      if (ga || gb) { const n = ga ? e.b : e.a; if (!sh.has(n)) sh.set(n, []); sh.get(n).push(e); continue; }
      const key = [e.a, e.b].sort().join('|'); if (!pairs.has(key)) { pairs.set(key, []); for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); } } pairs.get(key).push(e); }
    const top = [...nets].filter(n => n !== gnd); if (!top.length) return null;
    if (top.some(n => (adj.get(n) || []).length > 2)) return null;
    if (pairs.size !== top.length - 1) return null;                    // 有迴圈（橋式）或斷開
    const ends = top.filter(n => (adj.get(n) || []).length <= 1);
    const hasSrc = n => (sh.get(n) || []).some(e => SRC.has(e.k));
    if (end && top.length > 1 && !ends.includes(end)) return null;
    if (begin && top.length > 1 && !ends.includes(begin)) return null;
    let start = begin ? begin : end ? (top.length === 1 ? end : ends.find(n => n !== end)) : ends.find(hasSrc) || ends.find(n => /^(in|vin|vi|vs|s)$/.test(n)) || ends[0];
    if (!ends.find(hasSrc) && top.some(hasSrc)) { /* 電源在中間的節點：仍可排，只是電源不在最左 */ }
    const order = [start]; const seen = new Set(order);
    while (order.length < top.length) { const nx = (adj.get(order[order.length - 1]) || []).find(n => !seen.has(n)); if (!nx) return null; order.push(nx); seen.add(nx); }
    return { gnd, hasG, sh, pairs, order };
  }

  function sym(g, e, len, vert, flip) {
    /* 在本地座標畫：沿 x 軸從 -len/2 到 len/2，元件本體置中；vert＝轉成垂直；flip＝a 端在右（或下） */
    const h = HALF[e.k], st = { fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    const G = el('g', { transform: vert ? `rotate(90)` : null }, g), P = d => el('path', Object.assign({ d }, st), G);
    P(`M${-len / 2},0 H${-h} M${h},0 H${len / 2}`);
    const s = flip ? -1 : 1;   // a 端（正端、陽極）在 -x 側；flip 時在 +x 側
    if (e.k === 'R') P('M-30,0 L-25,-10 L-15,10 L-5,-10 L5,10 L15,-10 L25,10 L30,0');
    else if (e.k === 'C') P('M-7,-20 V20 M7,-20 V20');
    else if (e.k === 'L') P('M-32,0 a8,8 0 0 1 16,0 a8,8 0 0 1 16,0 a8,8 0 0 1 16,0 a8,8 0 0 1 16,0');
    else if (e.k === 'EV' || e.k === 'EI') { el('path', Object.assign({ d: 'M-26,0 L0,-26 L26,0 L0,26 Z' }, st), G);
      if (e.k === 'EI') P(`M${-12 * s},0 H${12 * s} M${6 * s},-6 L${13 * s},0 L${6 * s},6`); else { const t = (x, c) => { const q = el('text', { x: 0, y: 0, 'font-size': 19, 'font-weight': 700, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: `translate(${x},0)` + (vert ? ' rotate(-90)' : '') }, G); q.textContent = c; }; t(-10 * s, '+'); t(10 * s, '−'); } }
    else if (e.k === 'V' || e.k === 'I') { el('circle', Object.assign({ r: 24 }, st), G);
      if (e.k === 'I') { P(`M${-12 * s},0 H${12 * s} M${6 * s},-6 L${13 * s},0 L${6 * s},6`); }
      else if (isAC(e)) P('M-13,0 C-9,-12 -4,-12 0,0 C4,12 9,12 13,0');
      else { const t = (x, c) => { const q = el('text', { x: 0, y: 0, 'font-size': 20, 'font-weight': 700, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: `translate(${x},0)` + (vert ? ' rotate(-90)' : '') }, G); q.textContent = c; };
        t(-11 * s, '+'); t(11 * s, '−'); } }
    else if (e.k === 'B') { el('path', Object.assign({ d: `M${-6 * s},-22 V22` }, st), G); el('path', Object.assign({}, st, { d: `M${6 * s},-11 V11`, 'stroke-width': 5 }), G); }
    else if (e.k === 'D') { el('path', { d: `M${-12 * s},-12 L${12 * s},0 L${-12 * s},12 Z`, fill: INK, stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' }, G); P(/z/i.test(e.val || '') && !/^\s*$/.test(e.val) && /zener|^\s*z|dz|bz/i.test(e.val) ? `M${12 * s - 7},${-18} L${12 * s},-13 V13 L${12 * s + 7},18` : `M${12 * s},-13 V13`); }
    else if (e.k === 'X') { el('circle', Object.assign({ r: 17 }, st), G); P('M-11,-11 L11,11 M11,-11 L-11,11'); }
    else if (e.k === 'S') { const on = /^(closed?|on|1|閉合?|接通|導通|按下)$/i.test(e.val.trim());
      el('circle', { cx: -20, cy: 0, r: 3.5, fill: '#fff', stroke: INK, 'stroke-width': 2.2 }, G); el('circle', { cx: 20, cy: 0, r: 3.5, fill: '#fff', stroke: INK, 'stroke-width': 2.2 }, G);
      P(on ? 'M-17,-1 L17,-3' : 'M-17,-2 L15,-18'); }
    else if (e.k === 'M') { el('circle', Object.assign({ r: 21 }, st), G); const q = el('text', { x: 0, y: 0, 'font-size': 21, 'font-weight': 800, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: vert ? 'rotate(-90)' : null }, G);
      q.textContent = { G: 'G', A: 'A', M: 'V' }[e.c0] || 'G'; }
    return G;
  }
  function label(par, e, x, y, anchor) {
    const t = el('text', { x, y, 'font-size': 20, 'font-weight': 700, fill: INK, 'text-anchor': anchor || 'start' }, par);
    /* 課本寫法：第一個字母是元件、後面全是下標（R1→R₁、RC→R_C、Vin→V_in、VCC→V_CC）；LED、SW 這類整個字是名稱的不拆 */
    const nm = dn(e.ref), m = /^(LED|SW|OUT|IN|GND)/i.test(nm) ? nm.match(/^([A-Za-z]+)(\d*)$/) : nm.match(/^([A-Za-z])([A-Za-z0-9]{1,4})$/) || nm.match(/^([A-Za-z]+)(\w*)$/); t.appendChild(document.createTextNode(m ? m[1] : nm));
    if (m && m[2]) { const s = el('tspan', { 'font-size': 14, dy: 5 }, t); s.textContent = m[2]; }
    return t;
  }
  function lw(e) { return Math.max(W(dn(e.ref), 20), W(nice(e), 18)); }

  /* 共用畫布：導線記在全域座標，最後統一畫線、算 T 字接點 */
  let FLOW = null, VOLTS = false;
  function ctxNew() { const sv = el('svg', {}), wires = [], pts = new Map(), skip = new Set();
    const addPt = (x, y) => { const k = Math.round(x) + ',' + Math.round(y); pts.set(k, (pts.get(k) || 0) + 1); };
    return { sv, wires, pts, skip, addPt, els: [], flow: FLOW, volts: VOLTS, wire(x1, y1, x2, y2) { if (Math.abs(x1 - x2) < .5 && Math.abs(y1 - y2) < .5) return; wires.push([x1, y1, x2, y2]); addPt(x1, y1); addPt(x2, y2); } }; }

  /* 電流流動（p.flow）：把畫出來的圖本身當電路解（每段導線＝極小電阻、元件照數值），
     每段導線、每個元件上的電流方向與大小都是算出來的 → 小點沿電流方向流，越大越快；平衡電橋的檢流計就不會流。 */
  const SI = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, meg: 1e6, G: 1e9 };
  function numv(v, d) { const m = String(v || '').match(/([-+]?[\d.]+)\s*(meg|[pnuµμmkKMG])?/i); if (!m) return d; const k = m[2] ? (SI[m[2]] ?? SI[m[2].toLowerCase()] ?? 1) : 1; const x = parseFloat(m[1]) * k; return isFinite(x) ? x : d; }
  function solve(C, offD, capR) {   /* capR：電容當成幾歐姆（充放電、交流時電容那條路也有電流）；沒給＝直流穩態，斷路 */
    const key = p => Math.round(p[0]) + ',' + Math.round(p[1]); const idx = new Map(); const id = k => { if (!idx.has(k)) idx.set(k, idx.size); return idx.get(k); };
    C.wires.forEach(w => { id(key([w[0], w[1]])); id(key([w[2], w[3]])); }); C.els.forEach(o => { id(key(o.pa)); id(key(o.pb)); });
    const N = idx.size, srcs = []; const G = [], st = [];
    C.els.forEach(o => { const e = o.e, a = id(key(o.pa)), b = id(key(o.pb));
      if (e.k === 'V' || e.k === 'B') srcs.push({ o, a, b, E: numv(e.val, 1) });
      else if (e.k === 'D') { if (!offD.has(e.ref)) srcs.push({ o, a, b, E: .7 }); }
      else if (e.k === 'I') st.push({ o, a, b, I: numv(e.val, 1e-3) });
      else { let r = null; if (e.k === 'R') r = numv(e.val, 1e3); else if (e.k === 'X') r = numv(e.val, 10); else if (e.k === 'L') r = 1e-3; else if (e.k === 'C') r = capR || null; else if (e.k === 'M') r = e.c0 === 'M' ? null : (e.c0 === 'G' ? 10 : 1e-3);
        else if (e.k === 'S') r = /^(closed?|on|1|閉合?|接通|導通|按下)$/i.test(e.val.trim()) ? 1e-3 : null; if (r != null && r > 0) G.push({ o, a, b, g: 1 / r }); } });
    C.wires.forEach(w => G.push({ w, a: id(key([w[0], w[1]])), b: id(key([w[2], w[3]])), g: 1e4 }));
    const M = N + srcs.length, A = Array.from({ length: M }, () => new Float64Array(M + 1));
    for (let i = 0; i < N; i++) A[i][i] += 1e-9;   // 浮動的部分也解得出來
    A[0][0] += 1;                                   // 參考點
    G.forEach(({ a, b, g }) => { A[a][a] += g; A[b][b] += g; A[a][b] -= g; A[b][a] -= g; });
    st.forEach(({ a, b, I }) => { A[a][M] -= I; A[b][M] += I; });
    srcs.forEach((s, k) => { const j = N + k; A[s.a][j] += 1; A[s.b][j] -= 1; A[j][s.a] += 1; A[j][s.b] -= 1; A[j][M] = s.E; });
    for (let c = 0; c < M; c++) { let pv = c; for (let r = c + 1; r < M; r++) if (Math.abs(A[r][c]) > Math.abs(A[pv][c])) pv = r; if (Math.abs(A[pv][c]) < 1e-15) return null; [A[c], A[pv]] = [A[pv], A[c]];
      for (let r = 0; r < M; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let q = c; q <= M; q++) A[r][q] -= f * A[c][q]; } }
    const X = A.map((r, i) => r[M] / r[i]), V = i => X[i];
    const out = []; G.forEach(gg => out.push({ o: gg.o, w: gg.w, i: (V(gg.a) - V(gg.b)) * gg.g })); srcs.forEach((s, k) => out.push({ o: s.o, i: X[N + k] })); st.forEach(s => out.push({ o: s.o, i: s.I })); out.V = p => { const i = idx.get(key(p)); return i == null ? NaN : V(i); };
    return out;
  }
  function flowLayer(C, mode) {
    if (!C.els.length) return; let R = null; const hasC = C.els.some(o => o.e.k === 'C'), run = capR => { const offD = new Set(); let q = null;
      for (let it = 0; it < 4; it++) { q = solve(C, offD, capR); if (!q) return null; const bad = q.filter(r => r.o && r.o.e.k === 'D' && r.i < -1e-9 && !offD.has(r.o.e.ref)); if (!bad.length) break; bad.forEach(r => offD.add(r.o.e.ref)); } return q; };
    /* 電容：寫了充電、放電、交流，或整圈被電容擋住（直流穩態沒有電流，但老師叫電流流動，講的就是充電那一刻）→ 電容那條路也流 */
    const ac = hasC && (/charg|充|放電|交流|\bac\b|transient|暫態/i.test(String(mode)) || C.els.some(o => (o.e.k === 'V' || o.e.k === 'I') && /sin|cos|∿|~|\bac\b|交流|hz/i.test(String(o.e.val))));
    R = run(ac ? 1 : 0); if (!R) return; if (hasC && !ac && Math.max(0, ...R.filter(r => r.o).map(r => Math.abs(r.i))) < 1e-7) { R = run(1); if (!R) return; }
    const imax = Math.max(1e-12, ...R.map(r => Math.abs(r.i))), elec = mode === 'electron', colr = elec ? '#2f6fd6' : '#e0662b';
    /* 整圈都不通（二極體反接、電壓不夠、開關開著）：算出來只剩解方程式用的微小漏電，以前拿它當最大值去比，小點照樣跑滿整圈（1/2） */
    const vm = Math.max(0, ...C.els.filter(o => /^[VB]$/.test(o.e.k)).map(o => Math.abs(numv(o.e.val, 1)))); if (!C.els.some(o => o.e.k === 'I') && imax < 3e-9 * vm * (C.wires.length + C.els.length + 2)) return;
    const g = el('g', { 'data-k': 'cflow', 'data-late': 1, 'pointer-events': 'none' }, C.sv);
    const seg = (p1, p2, m) => {
      const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); if (L < 6) return; const sp = 45 + 150 * Math.sqrt(m), gap = 30;
      const pth = el('path', { d: `M${p1[0]},${p1[1]} L${p2[0]},${p2[1]}`, stroke: colr, 'stroke-width': 6.5, 'stroke-linecap': 'round', 'stroke-dasharray': `0.1 ${gap}`, fill: 'none', opacity: .9 }, g);
      el('animate', { attributeName: 'stroke-dashoffset', from: gap, to: 0, dur: (gap / sp).toFixed(3) + 's', repeatCount: 'indefinite' }, pth); };
    R.forEach(r => { const m = Math.abs(r.i) / imax; if (m < 2e-3) return; const fw = (r.i < 0) !== elec;
      if (r.w) { let p1 = [r.w[0], r.w[1]], p2 = [r.w[2], r.w[3]]; if (fw) [p1, p2] = [p2, p1]; seg(p1, p2, m); return; }
      /* 元件：只在兩端的引線上流（本體符號保持乾淨） */
      let a = r.o.pa, b = r.o.pb; if (fw) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, h = HALF[r.o.e.k] + 6, c = L / 2;
      seg(a, [a[0] + ux * (c - h), a[1] + uy * (c - h)], m); seg([a[0] + ux * (c + h), a[1] + uy * (c + h)], b, m);
      /* 每個元件旁一個不動的箭頭：不用盯著小點也看得出往哪邊流 */
      const t = c + h + Math.max(9, (L - c - h) / 2), x = a[0] + ux * t, y = a[1] + uy * t; if (L - c - h > 16) el('path', { d: `M${x + ux * 10},${y + uy * 10} L${x - ux * 8 - uy * 9},${y - uy * 8 + ux * 9} L${x - ux * 8 + uy * 9},${y - uy * 8 - ux * 9} Z`, fill: colr, stroke: '#fff', 'stroke-width': 1.5, 'data-nohost': 1 }, g); });
  }
  /* 節點電壓（p.volts）：把圖當電路解，寫在有名字的節點旁；參考點是接地，沒有接地就用電源負端 */
  function voltLayer(C) {
    const q = solve(C, new Set(), 0); if (!q) return; const at = n => { const o = C.els.find(o => o.e.a === n || o.e.b === n); return o ? q.V(o.e.a === n ? o.pa : o.pb) : NaN; }, s = C.els.find(o => o.e.k === 'V' || o.e.k === 'B'), v0 = C.els.some(o => o.e.a === '0' || o.e.b === '0') ? at('0') : s ? q.V(s.pb) : NaN;
    [...C.sv.querySelectorAll('[data-k^="cn:"]')].forEach(t => { const v = at(t.getAttribute('data-k').slice(3)) - v0; if (isFinite(v)) t.textContent += ' = ' + (Math.abs(v) < 1e-6 ? 0 : +v.toPrecision(4)) + ' V'; });
  }

  function ctxEnd(C) {
    C.wires.forEach(([x1, y1, x2, y2]) => el('path', { d: `M${x1},${y1} L${x2},${y2}`, stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none', 'data-k': `cw:${Math.round(x1)},${Math.round(y1)},${Math.round(x2)},${Math.round(y2)}` }, C.sv));
    for (const [k, n] of C.pts) if (n >= 3 && !C.skip.has(k)) { const [px, py] = k.split(',').map(Number); el('circle', { cx: px, cy: py, r: 5, fill: INK, 'data-k': 'cd:' + k }, C.sv); }
    if (C.flow) try { flowLayer(C, C.flow); } catch (e) { console.warn('[ckt flow]', e); }
    if (C.volts) try { voltLayer(C); } catch (e) { console.warn('[ckt volts]', e); }
    return C.sv; }
  function gndSym(C, gx, gy) { C.wire(gx, gy, gx, gy + 18); C.skip.add(Math.round(gx) + ',' + Math.round(gy));
    el('path', { d: `M${gx - 18},${gy + 18} H${gx + 18} M${gx - 11},${gy + 25} H${gx + 11} M${gx - 4},${gy + 32} H${gx + 4}`, stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none', 'data-k': 'cg:' + Math.round(gx) + ',' + Math.round(gy) }, C.sv); }
  function hz(C, e, x1, x2, y, aLeft) {   // 橫放的元件（x1 到 x2）＋上方標籤
    const len = x2 - x1, g = el('g', { 'data-k': 'ck:' + e.ref, transform: `translate(${(x1 + x2) / 2},${y})` }, C.sv);
    C.addPt(x1, y); C.addPt(x2, y); sym(g, e, len, false, !aLeft); C.els && C.els.push({ e, pa: aLeft ? [x1, y] : [x2, y], pb: aLeft ? [x2, y] : [x1, y] });
    const v = nice(e), w = W(dn(e.ref), 20) + (v ? 10 + W(v, 18) : 0), y0 = e.k === 'C' || e.k === 'V' || e.k === 'M' ? -32 : -26;
    if (BR) { const x0 = HALF[e.k] + 8; label(g, e, x0, 34, 'start'); if (v) { const t = el('text', { x: x0, y: 56, 'font-size': 18, fill: SUB }, g); t.textContent = v; } return; }
    if (NAR && v) { label(g, e, 0, y0 - 22, 'middle'); const t = el('text', { x: 0, y: y0, 'font-size': 18, fill: SUB, 'text-anchor': 'middle' }, g); t.textContent = v; return; }
    label(g, e, -w / 2, y0, 'start'); if (v) { const t = el('text', { x: -w / 2 + W(dn(e.ref), 20) + 10, y: y0, 'font-size': 18, fill: SUB }, g); t.textContent = v; } }
  function vt(C, e, x, y1, y2, aTop) {    // 直放的元件（y1 到 y2）＋右側標籤
    const g = el('g', { 'data-k': 'ck:' + e.ref, transform: `translate(${x},${(y1 + y2) / 2})` }, C.sv);
    C.addPt(x, y1); C.addPt(x, y2); sym(g, e, y2 - y1, true, !aTop); C.els && C.els.push({ e, pa: aTop ? [x, y1] : [x, y2], pb: aTop ? [x, y2] : [x, y1] });
    const v = nice(e), lx = (HALF[e.k] > 15 || e.k === 'C' || e.k === 'B' ? 30 : 22);
    label(g, e, lx, v ? -4 : 7); if (v) { const t = el('text', { x: lx, y: 21, 'font-size': 18, fill: SUB }, g); t.textContent = v; } }
  function term(C, x, y, n, side, k) { el('circle', { cx: x, cy: y, r: 5, fill: '#fff', stroke: INK, 'stroke-width': 2.2, 'data-k': 'ct:' + n + k }, C.sv);
    if (n && !autoN(n)) { const q = el('text', { x: x + 14 * side, y: y + 7, 'font-size': 20, 'font-style': 'italic', fill: INK, 'text-anchor': side > 0 ? 'start' : 'end', 'data-k': 'cn:' + n + k }, C.sv); q.textContent = niceN(n); } }

  /* 梯形：order 的節點由左到右；上排 y=oy，地線 y=oy+H；回傳各節點 x 範圍。opt.end＝最右邊的節點接到別的東西（運放腳），不畫端點圈 */
  function ladder(C, L, ox, oy, H, opt) {
    opt = opt || {}; const { gnd, hasG, sh, pairs, order } = L;
    const colsOf = (n, i) => { const s = (sh.get(n) || []).slice(); const src = s.filter(e => SRC.has(e.k)), oth = s.filter(e => !SRC.has(e.k)); return i === 0 ? src.concat(oth) : oth.concat(src); };
    let x = ox; const cols = [], netX = [];
    order.forEach((n, i) => {
      const cs = colsOf(n, i), xs = x;
      cs.forEach(e => { cols.push({ x, e, n }); x += Math.max(NAR ? 88 : 130, lw(e) + (NAR ? 46 : 70)); });
      const xe = cs.length ? cols[cols.length - 1].x : xs; netX.push({ n, xs, xe, has: cs.length > 0 });
      if (i < order.length - 1) { const se = pairs.get([n, order[i + 1]].sort().join('|'));
        x = xe + Math.max(NAR ? 104 : 150, ...se.map(e => NAR ? Math.max(lwS(e) + 28, 2 * HALF[e.k] + 60) : lwS(e) + 2 * HALF[e.k] + 70)); if (i === 0 && opt.minFirst) x = Math.max(x, ox + opt.minFirst);
        /* 上一欄直放元件的標籤寫在它右邊：數值長（10 V  60 Hz）時，下一欄要讓開，不然標籤壓到下一個元件 */ if (cs.length) { const pc = cols[cols.length - 1]; x = Math.max(x, pc.x + (HALF[pc.e.k] > 15 || pc.e.k === 'C' || pc.e.k === 'B' ? 30 : 22) + lw(pc.e) + (NAR ? 30 : 40)); } }
    });
    netX.forEach(nx => { const cx = cols.filter(c => c.n === nx.n).map(c => c.x); for (let j = 1; j < cx.length; j++) C.wire(cx[j - 1], oy, cx[j], oy); });
    for (let i = 0; i < order.length - 1; i++) {
      const a = netX[i], b = netX[i + 1], se = pairs.get([a.n, b.n].sort().join('|')), x1 = a.xe, x2 = b.xs;
      se.forEach((e, j) => { const y = oy - j * 92; if (j > 0) { C.wire(x1, oy, x1, y); C.wire(x2, oy, x2, y); } hz(C, e, x1, x2, y, e.a === a.n); });
    }
    cols.forEach(c => vt(C, c.e, c.x, oy, oy + H, c.e.a !== gnd));
    const cx = cols.map(c => c.x), terms = [], first = netX[0], last = netX[netX.length - 1];
    if (!first.has && !opt.begin && !(opt.end && order.length === 1)) terms.push({ x: first.xs, n: first.n, side: -1 });
    if (!last.has && order.length > 1 && !opt.end) terms.push({ x: last.xs, n: last.n, side: 1 });
    const bx = cx.concat(opt.topOnly ? [] : terms.map(t => t.x)).sort((a, b) => a - b);
    for (let j = 1; j < bx.length; j++) C.wire(bx[j - 1], oy + H, bx[j], oy + H);
    terms.forEach(t => { term(C, t.x, oy, t.n, t.side, 'a'); if (opt.topOnly) return; term(C, t.x, oy + H, '', t.side, 'b');
      const pm = (y, c) => { const q = el('text', { x: t.x + 14 * t.side, y, 'font-size': 20, fill: SUB, 'text-anchor': t.side > 0 ? 'start' : 'end', 'dominant-baseline': 'central' }, C.sv); q.textContent = c; };
      pm(oy + 26, '+'); pm(oy + H - 22, '−'); });
    netX.forEach((nx, i) => { if (autoN(nx.n) || terms.some(t => t.n === nx.n) || !nx.has || order.length < 2 || (opt.end && i === order.length - 1)) return;
      const q = el('text', { x: nx.xe + 8, y: oy - 12, 'font-size': 18, 'font-style': 'italic', fill: SUB, 'data-k': 'cn:' + nx.n }, C.sv); q.textContent = niceN(nx.n); });
    if (hasG && bx.length) { const sc = cols.find(c => SRC.has(c.e.k)); gndSym(C, sc ? sc.x : bx[Math.floor((bx.length - 1) / 2)], oy + H); }
    const xLab = Math.max(last.has ? last.xe : last.xs, ...cols.map(c => c.x + 30 + lw(c.e)));
    return { netX, xEnd: last.has ? last.xe : last.xs, xLab, xMin: ox, xMax: Math.max(x, last.xe) };
  }

  /* 運算放大器（一顆）：三角形朝右，回授元件畫在上方，兩個輸入各自往左排成梯形 */
  function opamp(E0, src) {
    const U = []; const E = [];
    for (let ln of String(src || '').split('\n')) { ln = ln.trim(); if (!ln || ln[0] === '*' || ln[0] === '.') continue; const ps = ln.split(/\s+/), c0 = ps[0][0].toUpperCase();
      const nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
      if (c0 === 'U') { if (ps.length < 4) return null; U.push({ ref: ps[0], p: nn(ps[1]), n: nn(ps[2]), o: nn(ps[3]) }); continue; }
      if (c0 === 'Q' || ps.length < 3) return null; E.push({ ref: ps[0], k: KIND[c0] || 'R', c0, a: nn(ps[1]), b: nn(ps[2]), val: ps.slice(3).join(' ') }); }
    if (U.length !== 1) return null; const u = U[0]; if (u.o === '0' || u.n === u.p) return null;
    const touch = (e, n) => e.a === n || e.b === n;
    /* RC 相移振盪器（反相放大器＋從輸出繞回 − 腳的 RC 梯形網路）：輸出那一端接的不是只有到地的負載，原本整個放棄。
       → 運放在上、Rf 從上面跨過；RC 梯形排在下面一列，右端接輸出、左端接回 − 腳，每個節點的電阻直直往下接地 */
    { const FB1 = E.filter(e => touch(e, u.n) && touch(e, u.o)); const net = E.filter(e => !FB1.includes(e));
      if (FB1.length === 1 && u.p === '0' && net.length >= 3 && net.some(e => touch(e, u.o)) && net.every(e => !SRC.has(e.k))) { const L = plan(net.slice(), u.o, u.n);
        if (L && L.order && L.order[0] === u.n && L.order[L.order.length - 1] === u.o) {
          const C = ctxNew(), RY = 34, ob = 110, xPin = -40, yF = -RY - 96, yL = RY + 120, H = 190; C.flow = null;
          const g = el('g', { 'data-k': 'ck:' + u.ref }, C.sv); el('path', { d: `M0,${-RY - 26} L${ob},0 L0,${RY + 26} Z`, fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);
          const tx = (x, y, c) => { const q = el('text', { x, y, 'font-size': 22, 'font-weight': 700, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g); q.textContent = c; }; tx(14, -RY, '−'); tx(14, RY, '+'); label(g, { ref: u.ref }, ob * .42, -RY - 2, 'start').setAttribute('font-size', 18);
          C.wire(0, RY, xPin, RY); C.wire(xPin, RY, xPin, RY + 30); gndSym(C, xPin, RY + 30);
          /* 梯形由左（− 腳那端）到右（輸出那端）排在運放下面一列 */
          const w = measure(L), xn = Math.min(xPin - 70, ob + 90 - w), lad = ladder(C, L, xn, yL, H, { begin: 1, end: 1, topOnly: 1 }), xR = Math.max(lad.xEnd, ob + 70);
          if (xR > lad.xEnd) C.wire(lad.xEnd, yL, xR, yL); C.wire(ob, 0, xR, 0); C.wire(xR, 0, xR, yL);
          C.wire(xn, yL, xn, -RY); C.wire(xn, -RY, 0, -RY); C.wire(xn, -RY, xn, yF); const xo = ob + 50; C.wire(xo, 0, xo, yF); hz(C, FB1[0], xn, xo, yF, FB1[0].a === u.n);
          term(C, xR + 60, 0, u.o, 1, 'o'); C.wire(xR, 0, xR + 60, 0);
          return ctxEnd(C); } } }
    /* 電壓隨耦器（− 腳直接接輸出）：以前把輸出到地的負載當成回授，畫成跨在運放上面 */
    if (u.n === u.o) { const ins = E.filter(e => !touch(e, u.o)), loads = E.filter(e => touch(e, u.o)); if (loads.every(e => touch(e, '0')) && ins.length) { const LP0 = plan(ins.slice(), u.p); if (LP0) {
      const C = ctxNew(), RY = 34, ob = 110, xPin = -40, Hb = 190; C.flow = null; const w = Math.max(measure(LP0) + 30, measure(LP0, 1) + 24), bl = ladder(C, LP0, xPin - w, RY, Hb, { end: 1, topOnly: 1 }); C.wire(bl.xEnd, RY, 0, RY);
      const g = el('g', { 'data-k': 'ck:' + u.ref }, C.sv); el('path', { d: `M0,${-RY - 26} L${ob},0 L0,${RY + 26} Z`, fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);
      const tx = (x, y, c) => { const q = el('text', { x, y, 'font-size': 22, 'font-weight': 700, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g); q.textContent = c; }; tx(14, -RY, '−'); tx(14, RY, '+'); label(g, { ref: u.ref }, ob * .42, RY + 30, 'start').setAttribute('font-size', 18);
      const xo = ob + 60, yT = -RY - 60; C.wire(0, -RY, xPin, -RY); C.wire(xPin, -RY, xPin, yT); C.wire(xPin, yT, xo, yT); C.wire(xo, yT, xo, 0); C.wire(ob, 0, xo, 0);
      let xr = xo; loads.forEach(e => { xr += 110; C.wire(xr - 110, 0, xr, 0); vt(C, e, xr, 0, RY + Hb, e.a === u.o); gndSym(C, xr, RY + Hb); }); term(C, xr + 50, 0, u.o, 1, 'o'); C.wire(xr, 0, xr + 50, 0);
      return ctxEnd(C); } } return null; }
    const FBp = E.filter(e => touch(e, u.p) && touch(e, u.o)); if (FBp.length > 1 || (FBp.length && E.some(e => touch(e, u.n) && touch(e, u.o)))) return null;
    const FB = FBp.length ? FBp : E.filter(e => (touch(e, u.n) && touch(e, u.o)));
    const OUT = E.filter(e => touch(e, u.o) && !FB.includes(e));
    if (OUT.some(e => !touch(e, '0'))) return null;   // 輸出只接負載到地
    const rest = E.filter(e => !FB.includes(e) && !OUT.includes(e));
    /* 分成接在 − 腳那一側、+ 腳那一側（不經過地的連通塊） */
    const side = pin => { if (pin === '0') return []; const seen = new Set([pin]), q = [pin], got = new Set();
      while (q.length) { const n = q.shift(); rest.forEach(e => { if (!touch(e, n) || got.has(e)) return; got.add(e); const m = e.a === n ? e.b : e.a; if (m !== '0' && !seen.has(m)) { if (m === u.n || m === u.p || m === u.o) return; seen.add(m); q.push(m); } }); }
      return [...got]; };
    const SN = side(u.n), SP = side(u.p); if (SN.some(e => SP.includes(e))) return null; if (SN.length + SP.length !== rest.length) return null;
    /* 非反相放大器（訊號從 + 腳進、− 腳只接回授＋一個到地的電阻）：課本畫法是 + 腳在上、− 腳在下，
       − 腳往下接到一個節點，回授電阻從那個節點橫著接到輸出那一欄，到地的電阻從同一個節點直直往下 */
    /* 史密特觸發器（正回授接到 + 腳）：幾何和非反相放大器一樣，只是上下兩腳對調（訊號進 − 腳、+ 腳接分壓與回授） */
    const pos = FBp.length === 1, TP = pos ? u.n : u.p, BP = pos ? u.p : u.n, ST = pos ? SN : SP, SB = pos ? SP : SN;
    if (!pos && FBp.length) return null;
    if (FB.length === 1 && SB.length >= 1 && SB.length <= 2 && SB.every(e => touch(e, BP) && touch(e, '0')) && ST.some(e => SRC.has(e.k)) && TP !== '0' && u.n !== u.o) {
      const LPn = plan(ST.slice(), TP); if (LPn) {
        const C = ctxNew(), RY = 34, ob = 110, Hb = 190, xPin = -40, yN = RY + 84, yG = RY + Hb; C.flow = null;
        const w = Math.max(measure(LPn) + 30, measure(LPn, 1) + 24), topL = ladder(C, LPn, xPin - w, -RY, 2 * RY + Hb, { end: 1, topOnly: 1 }); C.wire(topL.xEnd, -RY, 0, -RY);
        const g = el('g', { 'data-k': 'ck:' + u.ref }, C.sv);
        el('path', { d: `M0,${-RY - 26} L${ob},0 L0,${RY + 26} Z`, fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);
        const tx = (x, y, c) => { const q = el('text', { x, y, 'font-size': 22, 'font-weight': 700, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g); q.textContent = c; };
        tx(14, -RY, pos ? '−' : '+'); tx(14, RY, pos ? '+' : '−'); label(g, { ref: u.ref }, ob * .42, -RY - 2, 'start').setAttribute('font-size', 18);
        C.addPt(0, -RY); C.addPt(0, RY);
        C.wire(0, RY, xPin, RY); C.wire(xPin, RY, xPin, yN);
        SB.forEach((e, j) => { const x = xPin - j * 120; if (j) C.wire(x + 120, yN, x, yN); vt(C, e, x, yN, yG, e.a === BP); gndSym(C, x, yG); });
        const xo = ob + 70 + Math.max(0, lwS(FB[0]) - 60); C.wire(ob, 0, xo, 0); C.wire(xo, 0, xo, yN); hz(C, FB[0], xPin, xo, yN, FB[0].a === BP);
        let xr = xo; OUT.forEach(e => { xr += 110; C.wire(xr - 110, 0, xr, 0); vt(C, e, xr, 0, RY + Hb, e.a === u.o); gndSym(C, xr, RY + Hb); });
        term(C, xr + 50, 0, u.o, 1, 'o'); C.wire(xr, 0, xr + 50, 0);
        return ctxEnd(C);
      } }
    /* 加法器（反相加法）：好幾個輸入電阻都接到 − 腳。以前 plan 只會排一條鏈，排不出來就交給自動排版（運放倒過來、線亂交叉）。
       → 每個輸入一列（上到下），電阻靠近匯流點、電源各自往左錯開（越上面的越左，直線不交叉），回授電阻從上面繞到輸出 */
    if (FB.length === 1 && u.p === '0' && SP.length === 0 && SN.length >= 2) {
      const ser = SN.filter(e => touch(e, u.n) && !touch(e, '0')), oth = SN.filter(e => !ser.includes(e)), ends = ser.map(e => e.a === u.n ? e.b : e.a);
      if (ser.length >= 2 && new Set(ends).size === ser.length && oth.every(e => SRC.has(e.k) && touch(e, '0') && ends.some(n => touch(e, n))) && !ends.includes(u.o)) {
        const k = ser.length, C = ctxNew(), RY = 34, ob = 110, xPin = -40, xJ = NAR ? -86 : -110, gap = NAR ? 96 : 100, yF = -RY - 96, rowY = i => -RY + i * gap, yG = rowY(k - 1) + 130, lenR = NAR ? 100 : 180; C.flow = null;
        const g = el('g', { 'data-k': 'ck:' + u.ref }, C.sv); el('path', { d: `M0,${-RY - 26} L${ob},0 L0,${RY + 26} Z`, fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);
        const tx = (x, y, c) => { const q = el('text', { x, y, 'font-size': 22, 'font-weight': 700, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g); q.textContent = c; }; tx(14, -RY, '−'); tx(14, RY, '+'); label(g, { ref: u.ref }, ob * .42, RY + 30, 'start').setAttribute('font-size', 18);
        C.wire(0, -RY, xJ, -RY); C.wire(0, RY, xPin, RY); C.wire(xPin, RY, xPin, RY + 30); gndSym(C, xPin, RY + 30); if (k > 1) C.wire(xJ, -RY, xJ, rowY(k - 1));
        const srcW = Math.max(...oth.map(e => 30 + lw(e) + (NAR ? 14 : 30)), NAR ? 84 : 110); let gx = [];
        ser.forEach((e, i) => { const y = rowY(i), n = ends[i], xr0 = xJ - 30 - lenR, src = oth.find(q => touch(q, n)), xs = xr0 - (NAR ? 24 : 40) - (k - 1 - i) * srcW;
          hz(C, e, xr0, xJ - 30, y, e.a === n); C.wire(xJ - 30, y, xJ, y); C.wire(xs, y, xr0, y);
          if (src) { vt(C, src, xs, y, yG, src.a === n); gx.push(xs); } else term(C, xs, y, n, -1, 'i' + i); });
        if (gx.length) { gx.sort((a, b) => a - b); for (let j = 1; j < gx.length; j++) C.wire(gx[j - 1], yG, gx[j], yG); gndSym(C, gx[0], yG); }
        const xo = ob + (NAR ? 34 : 70); C.wire(ob, 0, xo, 0); C.wire(xJ, -RY, xJ, yF); C.wire(xo, 0, xo, yF); hz(C, FB[0], xJ, xo, yF, FB[0].a === u.n);
        let xr = xo; OUT.forEach(e => { xr += 110; C.wire(xr - 110, 0, xr, 0); vt(C, e, xr, 0, yG, e.a === u.o); gndSym(C, xr, yG); }); const tl = NAR ? 30 : 50; term(C, xr + tl, 0, u.o, 1, 'o'); C.wire(xr, 0, xr + tl, 0);
        return ctxEnd(C); } }
    const planEnd = (S, pin) => { if (!S.length) return null; const L = plan(S.concat([]), pin); return L || false; };
    const LN = planEnd(SN, u.n), LP = planEnd(SP, u.p); if (LN === false || LP === false) return null;
    const C = ctxNew(), RY = 34, ob = 110; C.flow = null;            // 兩腳在 y=-RY、+RY；三角形寬 ob
    const pinTop = '−', topNet = u.n, botNet = u.p;
    const Hb = 190;                                    // 底下地線離輸入列的距離
    /* + 腳那一側（下排）貼著運放，− 腳那一側（上排）往左讓開，地線都在 y=RY+Hb */
    const xPin = -40; let xL = xPin;
    let bot = null; if (LP) { const w = measure(LP); bot = ladder(C, LP, xPin - 30 - w, RY, Hb, { end: 1, topOnly: 1 }); C.wire(bot.xEnd, RY, 0, RY); xL = Math.min(xL, bot.xMin); }
    else if (u.p === '0') { C.wire(0, RY, xPin, RY); C.wire(xPin, RY, xPin, RY + 30); gndSym(C, xPin, RY + 30); }
    else { term(C, xPin - 20, RY, u.p, -1, 'p'); C.wire(xPin - 20, RY, 0, RY); }
    let top = null; if (LN) { const w = measure(LN); const wl = measure(LN, 1), right = bot ? Math.min(xPin - 30 - w, bot.xMin - 40 - wl) : xPin - 30 - w; top = ladder(C, LN, right, -RY, 2 * RY + Hb, { end: 1, topOnly: 1 }); C.wire(top.xEnd, -RY, xPin, -RY); }
    if (u.n !== u.o) C.wire(xPin, -RY, 0, -RY);
    if (u.n === '0') { C.wire(xPin, -RY, xPin, -RY + 26); gndSym(C, xPin, -RY + 26); }
    /* 三角形 */
    const g = el('g', { 'data-k': 'ck:' + u.ref }, C.sv);
    el('path', { d: `M0,${-RY - 26} L${ob},0 L0,${RY + 26} Z`, fill: '#fff', stroke: INK, 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);
    const tx = (x, y, c) => { const q = el('text', { x, y, 'font-size': 22, 'font-weight': 700, fill: INK, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g); q.textContent = c; };
    tx(14, -RY, pinTop); tx(14, RY, '+'); label(g, { ref: u.ref }, ob * .42, RY + 4, 'start').setAttribute('font-size', 18);
    C.addPt(0, -RY); C.addPt(0, RY);
    /* 輸出與回授 */
    const xo = ob + 60; C.wire(ob, 0, xo, 0);
    const xn = xPin;
    FB.forEach((e, j) => { const y = -RY - 90 - j * 92; C.wire(xn, -RY, xn, y); C.wire(xo, 0, xo, y); hz(C, e, xn, xo, y, e.a === u.n); });
    if (u.n === u.o) { /* 跟隨器：− 腳直接接輸出 */ C.wire(xPin, -RY, 0, -RY); C.wire(xPin, -RY, xPin, -RY - 70); C.wire(xPin, -RY - 70, xo, -RY - 70); C.wire(xo, -RY - 70, xo, 0); }
    let xr = xo; OUT.forEach(e => { xr += 110; C.wire(xr - 110, 0, xr, 0); vt(C, e, xr, 0, RY + Hb, e.a === u.o); gndSym(C, xr, RY + Hb); });
    term(C, xr + 50, 0, u.o, 1, 'o'); C.wire(xr, 0, xr + 50, 0);
    return ctxEnd(C);
  }
  function measure(L, lab) { const C = ctxNew(); const r = ladder(C, L, 0, 0, 100, { end: 1, topOnly: 1 }); return lab ? r.xLab : r.xEnd; }

  /* 惠斯登電橋：電源在左，兩條直的支路，中間橫跨一個元件 */
  function bridge(E) {
    const nets = new Set(); E.forEach(e => { nets.add(e.a); nets.add(e.b); }); if (nets.size !== 4) return null;
    const src = E.filter(e => SRC.has(e.k)); if (src.length !== 1) return null; const s = src[0];
    const g = nets.has('0') ? '0' : s.b, a = s.a === g ? s.b : s.a; if (!(s.a === g || s.b === g)) return null;
    const mids = [...nets].filter(n => n !== a && n !== g); const [b, c] = mids;
    const one = (x, y) => E.filter(e => e !== s && ((e.a === x && e.b === y) || (e.a === y && e.b === x)));
    const ab = one(a, b), ac = one(a, c), bg = one(b, g), cg = one(c, g), bc = one(b, c);
    /* 中間還沒接檢流計（只有兩條分壓支路）也用同一種排法：下一格把它接上去，其他元件都不會搬家（12/28 模型回饋） */
    if ([ab, ac, bg, cg].some(l => l.length !== 1) || bc.length > 1 || E.length !== 5 + bc.length) return null;
    if (!bc.length && [ab, ac, bg, cg].some(l => l[0].k !== 'R')) return null;
    const C = ctxNew(), H = 360, xs = 0, xl = 190, xr = xl + 300, ym = H / 2;
    vt(C, s, xs, 0, H, s.a === a); C.wire(xs, 0, xl, 0); C.wire(xl, 0, xr, 0); C.wire(xs, H, xl, H); C.wire(xl, H, xr, H);
    vt(C, ab[0], xl, 0, ym, ab[0].a === a); vt(C, bg[0], xl, ym, H, bg[0].a === b); vt(C, ac[0], xr, 0, ym, ac[0].a === a); vt(C, cg[0], xr, ym, H, cg[0].a === c);
    if (bc.length) hz(C, bc[0], xl, xr, ym, bc[0].a === b);
    const nm = (n, x, y, anc) => { if (autoN(n)) return; const q = el('text', { x, y, 'font-size': 18, 'font-style': 'italic', fill: SUB, 'text-anchor': anc, 'data-k': 'cn:' + n }, C.sv); q.textContent = niceN(n); };
    nm(b, xl - 12, ym + 6, 'end'); nm(c, xr + 12, ym - 12, 'start');
    if (nets.has('0')) gndSym(C, xs, H);
    return ctxEnd(C);
  }

  /* 一般網狀電路（梯形、電橋都排不出來時，例如電橋外又接一段、兩個迴路共用好幾個節點）：
     地線在最下面，其他節點分到上面幾層；同一層相鄰節點之間的元件橫放，跨層的元件直放。
     窮舉「每個節點放哪一層、每層節點左右順序」，直放元件的左右位置由各層順序推出（拓撲排序），
     排不出來（會交叉）的組合丟掉，剩下的挑最窄、層數最少、電源在最左邊的那個。 */
  const permsOf = a => a.length <= 1 ? [a.slice()] : a.flatMap((x, i) => permsOf(a.slice(0, i).concat(a.slice(i + 1))).map(p => [x].concat(p)));
  function meshTry(E, N, gnd, row, ord, R, Q) {
    const pos = {}; ord.forEach(o => o.forEach((n, i) => pos[n] = i));
    const Hs = [], S = [], HB = NAR ? 180 : 200;
    for (const e of E) { if (row[e.a] === row[e.b]) { if (Math.abs(pos[e.a] - pos[e.b]) !== 1) return null; Hs.push(e); }
      else { const t = row[e.a] < row[e.b] ? e.a : e.b, b = t === e.a ? e.b : e.a; S.push({ e, t, b, rt: row[t], rb: row[b], att: [[row[t], t, 0], [row[b], b, 0]] }); } }
    const hp = new Map(); Hs.forEach(e => { const k = row[e.a] + ':' + Math.min(pos[e.a], pos[e.b]); hp.set(k, (hp.get(k) || []).concat([e])); });
    for (const [k, l] of hp) if (l.length > 1 && !k.startsWith('0:')) return null;
    /* 電晶體：集極在上、射極在下（pnp 相反）的一根直線；基極從左邊接出去：
       基極節點那一層剛好在集極和射極之間 → 電晶體中心對齊那一層、基極直接接上；
       基極節點跟集極（或射極）同一層 → 從基極往左再往上（下）接到那一層 */
    for (const q of Q) { const top = q.pnp ? q.e : q.c, bot = q.pnp ? q.c : q.e, rt = row[top], rb = row[bot], rB = row[q.b], fl = !!q.fl, sg = fl ? 1 : -1; if (!(rt < rb)) return null;
      /* fl＝鏡像（基極在右邊）：差動對右邊那顆、互補推挽…課本都畫成左右對稱 */
      const side = n => fl ? pos[q.b] === pos[n] + 1 : pos[n] === pos[q.b] + 1;
      let mode, yc; if (rB > rt && rB < rb) { mode = 'M'; yc = rB * HB; if (hp.has(rB + ':' + (fl ? pos[q.b] - 1 : pos[q.b]))) return null; }
      else if (rB === rt) { mode = 'T'; yc = rt * HB + HB / 2; if (q.b !== top && (!side(top) || hp.has(rt + ':' + Math.min(pos[top], pos[q.b])))) return null; }
      else if (rB === rb) { mode = 'B'; yc = rb * HB - HB / 2; if (q.b !== bot && (!side(bot) || hp.has(rb + ':' + Math.min(pos[bot], pos[q.b])))) return null; }
      else return null;
      S.push({ e: { ref: q.ref, k: 'Q' }, q, fl, t: top, b: bot, rt, rb, rB, mode, yc, att: [[rt, top, 0], [rb, bot, 0], [rB, q.b, sg * (mode === 'M' ? 54 : 74)]] }); }
    N.forEach(n => { if (!S.some(s => s.att.some(a => a[1] === n))) S.push({ e: null, t: n, b: n, rt: row[n], rb: row[n], att: [[row[n], n, 0]] }); });
    /* 基極和集極（射極）分屬左右相鄰兩個節點的電晶體，會佔掉那兩個節點之間的空隙：同一個空隙只能有一顆，也不能有別的線穿過 */
    const bnd = new Set(); for (const s of S) if (s.q) for (let r = 0; r < R; r++) { const ps = [...new Set(s.att.filter(a => a[0] === r).map(a => pos[a[1]]))]; if (ps.length === 2) { const k = r + ':' + Math.max(...ps); if (bnd.has(k)) return null; bnd.add(k); } }
    const passes = []; S.forEach((s, si) => { for (let r = s.rt + 1; r < Math.min(s.rb, R); r++) if (!(s.q && s.mode === 'M' && r === s.rB)) passes.push({ si, r }); });
    if (passes.length > 5) return null;
    const opts = passes.map(p => { const L = ord[p.r].length, o = []; for (let g = 0; g <= L; g++) if ((g === 0 || g === L || !hp.has(p.r + ':' + (g - 1))) && !bnd.has(p.r + ':' + g)) o.push(g); return o; });
    if (opts.some(o => !o.length)) return null;
    /* 每個直放元件在每一層的排序鍵：接在第 i 個節點＝2i+1；夾在兩個節點中間（穿過或基極／集極分屬左右兩個節點）＝2i+2 */
    const baseKey = (s, r) => { const at = s.att.filter(a => a[0] === r && a[1] !== gnd || (a[0] === r && r === R)); if (!at.length) return null; if (r === R) return null;
      const ps = [...new Set(at.map(a => pos[a[1]]))]; if (ps.length === 2) return Math.min(...ps) * 2 + 2; return ps[0] * 2 + (s.q && s.mode === 'M' && r === s.rB ? (s.fl ? .5 : 1.5) : 1); };
    let best = null; const gi = passes.map(() => 0);
    for (let guard = 0; guard < 300; guard++) {
      const key = S.map((s, si) => { const k = []; for (let r = 0; r < R; r++) { const b = baseKey(s, r); if (b != null) k[r] = b; else { const q = passes.findIndex(p => p.si === si && p.r === r); k[r] = q < 0 ? null : opts[q][gi[q]] * 2; } } return k; });
      const n = S.length, indeg = new Array(n).fill(0), out = S.map(() => []);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { let lt = false; for (let r = 0; r < R; r++) { const a = key[i][r], b = key[j][r]; if (a != null && b != null && a < b) { lt = true; break; } } if (lt) { out[i].push(j); indeg[j]++; } }
      const pri = i => (S[i].e && SRC.has(S[i].e.k) ? -100 : 0) + key[i].reduce((a, v, r) => v == null ? a : a + v / (2 * ord[r].length + 1), 0) / Math.max(1, key[i].filter(v => v != null).length);
      const pi = [], ready = []; for (let i = 0; i < n; i++) if (!indeg[i]) ready.push(i);
      while (ready.length) { ready.sort((a, b) => pri(a) - pri(b)); const i = ready.shift(); pi.push(i); out[i].forEach(j => { if (!--indeg[j]) ready.push(j); }); }
      if (pi.length === n) {
        /* 座標：直放元件之間留標籤的空間（電晶體左邊再留基極引線）；同一層兩個節點之間有橫放元件時，後面整段往右推到放得下 */
        const qw = s => 26 + W(dn(s.e.ref), 20), wOf = s => !s.e ? 50 : s.q ? (s.fl ? Math.max(NAR ? 96 : 120, (s.mode === 'M' ? 54 : 74) + (NAR ? 40 : 56)) : Math.max(NAR ? 96 : 120, qw(s) + (NAR ? 34 : 50))) : Math.max(NAR ? 88 : n > 9 ? 100 : 120, lw(s.e) + (NAR ? 46 : n > 9 ? 50 : 64));
        const pre = s => !s.q ? 0 : s.fl ? qw(s) + 10 : (s.mode === 'M' ? 44 : 64);
        const x = new Array(n).fill(0); let cx = 0; pi.forEach((i, k) => { if (k) cx += wOf(S[pi[k - 1]]) + pre(S[i]); x[i] = cx; });
        const ax = (r, nd) => { const xs = []; S.forEach((s, i) => s.att.forEach(a => { if (a[0] === r && a[1] === nd) xs.push(x[i] + a[2]); })); return xs; };
        const bus = (r, nd) => { const xs = ax(r, nd); return [Math.min(...xs), Math.max(...xs)]; };
        for (let r = 0; r < R; r++) for (let i = 0; i + 1 < ord[r].length; i++) { const [, x1] = bus(r, ord[r][i]), [x2] = bus(r, ord[r][i + 1]), he = hp.get(r + ':' + i);
          const need = he ? Math.max(NAR ? 104 : 150, ...he.map(e => NAR ? Math.max(lwS(e) + 28, 2 * HALF[e.k] + 60) : lwS(e) + 2 * HALF[e.k] + 70)) : 60;
          if (x2 - x1 < need) { const d = need - (x2 - x1); S.forEach((s, j) => { if (Math.min(...s.att.map(a => x[j] + a[2])) >= x2 - .5) x[j] += d; }); } }
        const last = S[pi[n - 1]], width = Math.max(...x) - Math.min(...S.map((s, i) => x[i] + Math.min(0, ...s.att.map(a => a[2])))) + (last.e ? wOf(last) - 40 : 0);
        const span = S.reduce((a, s) => a + Math.max(0, Math.min(s.rb, R) - s.rt - 1), 0);
        const first = S[pi[0]], srcOk = first.e && SRC.has(first.e.k) ? 0 : 1;
        const flipPen = S.filter(s => s.e && SRC.has(s.e.k) && s.e.a !== s.t).length;
        /* 標籤會不會壓到別的標籤或導線（估計框）：壓到一次扣很多分，逼它選別的排法 */
        const boxes = [], lines = [];
        S.forEach((s, i) => { const y1 = s.rt * HB, y2 = Math.min(s.rb, R) * HB; if (s.rt !== s.rb) lines.push([x[i], y1, x[i], y2, i]); if (!s.e) return;
          if (s.q) { const sg = s.fl ? -1 : 1; boxes.push([Math.min(x[i] - 54 * sg, x[i] + 20 * sg), s.yc - 31, Math.max(x[i] - 54 * sg, x[i] + 20 * sg), s.yc + 31, i]); const lx0 = x[i] + 26 * sg, lx1 = x[i] + (30 + W(dn(s.e.ref), 20)) * sg; boxes.push([Math.min(lx0, lx1), s.yc - 12, Math.max(lx0, lx1), s.yc + 14, i]);
            const xb = x[i] - sg * (s.mode === 'M' ? 54 : 74), yb = s.rB * HB; if (s.mode !== 'M') lines.push([xb, Math.min(s.yc, yb), xb, Math.max(s.yc, yb), i]); return; }
          const ym = (y1 + y2) / 2, lx = HALF[s.e.k] > 15 || s.e.k === 'C' || s.e.k === 'B' ? 30 : 22; boxes.push([x[i] + lx, ym - 26, x[i] + lx + lw(s.e), ym + 28, i]); });
        for (let r = 0; r < R; r++) ord[r].forEach((nd, i) => { const [b0, b1] = bus(r, nd); if (b1 > b0) lines.push([b0, r * HB, b1, r * HB, -1]); const he = hp.get(r + ':' + i); if (!he) return; const [, x1] = bus(r, nd), [x2] = bus(r, ord[r][i + 1]), m = (x1 + x2) / 2;
          he.forEach((e, j) => { const y = r * HB - j * 92, y0 = y + (e.k === 'C' || e.k === 'V' || e.k === 'M' ? -32 : -26), w = NAR ? Math.max(W(dn(e.ref), 20), W(nice(e), 18)) : lwS(e); boxes.push([m - w / 2, NAR && nice(e) ? y0 - 42 : y0 - 20, m + w / 2, y0 + 5, -2]); lines.push([x1, y, x2, y, -1]); }); });
        let hit = 0; const ov = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
        for (let i = 0; i < boxes.length; i++) { for (let j = i + 1; j < boxes.length; j++) if (boxes[i][4] !== boxes[j][4] && ov(boxes[i], boxes[j])) hit++;
          for (const L of lines) if (L[4] !== boxes[i][4] && ov(boxes[i], [Math.min(L[0], L[2]) - 3, Math.min(L[1], L[3]) - 3, Math.max(L[0], L[2]) + 3, Math.max(L[1], L[3]) + 3])) hit++; }
        const qlong = S.filter(s => s.q && s.mode !== 'M' && s.rb - s.rt > 1).length, qflip = S.filter(s => s.fl).length;
        const qx = S.map((s, i) => s.q ? [s.q.ref, x[i]] : null).filter(Boolean), qinv = qx.reduce((a, [r1, x1]) => a + qx.filter(([r2, x2]) => r1.localeCompare(r2, 'en', { numeric: true }) < 0 && x2 < x1).length, 0);   /* Q1 在 Q2 左邊（照編號由左到右讀） */
        const qband = Math.max(0, new Set(S.filter(s => s.q).map(s => s.rt + ':' + s.rb)).size - 1);   /* 幾顆電晶體排在同樣的上下層（多級放大、差動對、電流鏡都是這樣），看起來才整齊 */
        const score = width * (NAR ? 1.7 : 1) + (NAR ? 120 : 260) * (R - 2) + 90 * span + 220 * srcOk + 60 * flipPen + 900 * hit + 150 * qlong + 20 * qflip + 260 * qband + 120 * qinv;
        if (!best || score < best.score) best = { score, S, x, pi, ord, row, R, gnd, hp, bus, ax };
      }
      let k = 0; while (k < gi.length && ++gi[k] >= opts[k].length) { gi[k] = 0; k++; } if (k === gi.length) break;
    }
    return best;
  }
  function qsym(C, x, yc, q, fl) {   /* x＝集極／射極那條線的位置，電晶體中心在 x-14（鏡像時在 x+14、基極朝右） */
    const cx = fl ? x + 14 : x - 14, sy = q.pnp ? -1 : 1, g0 = el('g', { 'data-k': 'ck:' + q.ref, transform: `translate(${cx},${yc})` }, C.sv), g = el('g', { transform: fl ? 'scale(-1,1)' : null }, g0), st = { fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    el('circle', Object.assign({ cx: 2, cy: 0, r: 31 }, st), g);
    el('path', Object.assign({ d: `M-40,0 H-12 M-12,-17 V17 M-12,${-7 * sy} L14,${-26 * sy} M-12,${7 * sy} L14,${26 * sy}` }, st), g);
    const ax = 14, ay = 26 * sy, bx0 = -12, by0 = 7 * sy, dx = ax - bx0, dy = ay - by0, L0 = Math.hypot(dx, dy), ux = dx / L0, uy = dy / L0;
    const tip = q.pnp ? [bx0 + ux * 7, by0 + uy * 7] : [bx0 + ux * 22, by0 + uy * 22], dir = q.pnp ? -1 : 1, hx = tip[0] - dir * ux * 11, hy = tip[1] - dir * uy * 11;
    el('path', { d: `M${tip[0]},${tip[1]} L${hx - uy * 5.5},${hy + ux * 5.5} L${hx + uy * 5.5},${hy - ux * 5.5} Z`, fill: INK, stroke: INK, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, g);
    label(g0, { ref: q.ref }, fl ? -40 : 40, 7, fl ? 'end' : 'start');
  }
  function mesh(E, Q) {
    Q = Q || []; const nets = new Set(); E.forEach(e => { nets.add(e.a); nets.add(e.b); }); Q.forEach(q => { nets.add(q.c); nets.add(q.b); nets.add(q.e); });
    if (E.length + Q.length > 14 || nets.size > 8 || E.some(e => e.a === e.b) || Q.length > 3) return null;
    let gnd = nets.has('0') ? '0' : null; if (!gnd) { const s = E.find(e => SRC.has(e.k)); if (!s) return null; gnd = s.b; }
    const N = [...nets].filter(n => n !== gnd); if (N.length < 2) return null;
    let best = null, budget = 60000; const t0 = performance.now(), late = () => performance.now() - t0 > 450;   /* 窮舉有時間上限，排不完就用目前最好的 */
    for (const R of [2, 3, 4]) { if (R > N.length || (R === 4 && !Q.length) || (best && late())) break;
      const total = R ** N.length; if (total > 70000) continue;
      for (let code = 0; code < total && budget > 0 && !(best && late()); code++) {
        const row = { [gnd]: R }; let c = code; N.forEach(n => { row[n] = c % R; c = Math.floor(c / R); });
        let ok = true; for (let r = 0; r < R; r++) if (!N.some(n => row[n] === r)) ok = false; if (!ok) continue;
        if (E.some(e => row[e.a] === row[e.b] && SRC.has(e.k))) continue;
        if (Q.some(q => { const t = q.pnp ? q.e : q.c, b = q.pnp ? q.c : q.e; return !(row[t] < row[b]) || row[q.b] < row[t] || row[q.b] > row[b] || row[q.b] === R; })) continue;
        { const hn = new Map(); let bad = false; E.forEach(e => { if (row[e.a] !== row[e.b]) return; for (const [u, v] of [[e.a, e.b], [e.b, e.a]]) { if (!hn.has(u)) hn.set(u, new Set()); hn.get(u).add(v); if (hn.get(u).size > 2) bad = true; } }); if (bad) continue; }
        const rows = []; for (let r = 0; r < R; r++) rows.push(N.filter(n => row[n] === r));
        if (rows.some(rw => rw.length > 6)) continue;
        /* 每一層「一定要相鄰」的節點對（橫放元件兩端、基極和集極分屬兩個節點的電晶體）先串成鏈，只排鏈的順序與方向，不用排全部節點 */
        const req = rows.map(() => []); E.forEach(e => { if (row[e.a] === row[e.b] && e.a !== e.b) req[row[e.a]].push([e.a, e.b]); });
        Q.forEach(q => { const t = q.pnp ? q.e : q.c, b = q.pnp ? q.c : q.e; if (row[q.b] === row[t] && q.b !== t) req[row[t]].push([q.b, t]); if (row[q.b] === row[b] && q.b !== b) req[row[b]].push([q.b, b]); });
        const perms = []; let dead = false;
        rows.forEach((rw, r) => { const nb = new Map(rw.map(n => [n, new Set()])); req[r].forEach(([u, v]) => { nb.get(u).add(v); nb.get(v).add(u); }); if ([...nb.values()].some(x => x.size > 2)) { dead = true; return; }
          const seen = new Set(), chains = []; rw.forEach(n => { if (seen.has(n) || nb.get(n).size === 2) return; const ch = [n]; seen.add(n); let cur = n; for (;;) { const nx = [...nb.get(cur)].find(m => !seen.has(m)); if (!nx) break; ch.push(nx); seen.add(nx); cur = nx; } chains.push(ch); });
          if (seen.size !== rw.length) { dead = true; return; }   /* 有環 */
          const out = []; permsOf(chains).forEach(pc => { const k = pc.filter(c => c.length > 1).length; for (let m = 0; m < 1 << k; m++) { let j = 0; out.push(pc.flatMap(c => c.length > 1 ? ((m >> j++) & 1 ? c.slice().reverse() : c) : c)); } }); perms.push(out); });
        if (dead) continue;
        const ix = rows.map(() => 0);
        while (budget-- > 0) { for (let mk = 0; mk < 1 << Q.length; mk++) { const L = meshTry(E, N, gnd, row, rows.map((_, r) => perms[r][ix[r]]), R, Q.map((q, j) => Object.assign({}, q, { fl: (mk >> j) & 1 }))); if (L && (!best || L.score < best.score)) best = L; }
          let k = 0; while (k < R && ++ix[k] >= perms[k].length) { ix[k] = 0; k++; } if (k === R) break; } }
      }
    if (!best) return null;
    const { S, x, ord, R, gnd: g, hp, bus, ax } = best, HB = NAR ? 180 : 200, Y = r => r * HB, C = ctxNew(); if (Q.length) C.flow = null;
    S.forEach((s, i) => { if (!s.e) return; if (!s.q) { vt(C, s.e, x[i], Y(s.rt), Y(s.rb), s.e.a === s.t); return; }
      const sg = s.fl ? 1 : -1; qsym(C, x[i], s.yc, s.q, s.fl); C.wire(x[i], Y(s.rt), x[i], s.yc - 26); C.wire(x[i], s.yc + 26, x[i], Y(s.rb));
      const xp = x[i] + 54 * sg; if (s.mode === 'M') C.addPt(xp, s.yc); else { const xb = x[i] + 74 * sg; C.wire(xp, s.yc, xb, s.yc); C.wire(xb, s.yc, xb, Y(s.rB)); } });
    for (let r = 0; r < R; r++) ord[r].forEach((nd, i) => { const xs = ax(r, nd).sort((a, b) => a - b);
      for (let j = 1; j < xs.length; j++) C.wire(xs[j - 1], Y(r), xs[j], Y(r));
      const he = hp.get(r + ':' + i); if (he) { const [, x1] = bus(r, nd), [x2] = bus(r, ord[r][i + 1]); he.forEach((e, j) => { const y = Y(r) - j * 92; if (j) { C.wire(x1, Y(r), x1, y); C.wire(x2, Y(r), x2, y); } hz(C, e, x1, x2, y, e.a === nd); }); }
      if (!autoN(nd)) { const q = el('text', { x: xs[xs.length - 1] + 8, y: Y(r) - 12, 'font-size': 18, 'font-style': 'italic', fill: SUB, 'data-k': 'cn:' + nd }, C.sv); q.textContent = niceN(nd); } });
    const gx = ax(R, g).sort((a, b) => a - b);
    for (let j = 1; j < gx.length; j++) C.wire(gx[j - 1], Y(R), gx[j], Y(R));
    if (g === '0' && gx.length) { const sx = S.findIndex(s => s.e && SRC.has(s.e.k) && s.b === g); gndSym(C, sx >= 0 ? x[sx] : gx[Math.floor((gx.length - 1) / 2)], Y(R)); }
    /* 很大的電路（多級放大）比舞台還寬：寧可整張縮小一點（字變小），也不要被裁掉一半 */
    { const st = document.getElementById('stage'), aw = ((st && st.clientWidth) || 1280) - 110, wd = Math.max(...x) - Math.min(...x) + 170; if (wd > aw) C.sv.dataset.minf = Math.min(30, Math.ceil(18 * wd / aw) + 1); }
    return ctxEnd(C);
  }
  /* 有電晶體（不只一顆、單顆排法也排不出來）時：拆成兩端元件＋電晶體交給 mesh */
  function meshQ(src) {
    const Q = [], E = [], nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
    for (let ln of String(src || '').split('\n')) { ln = ln.trim(); if (!ln || ln[0] === '*' || ln[0] === '.') continue; const ps = ln.split(/\s+/), c0 = ps[0][0].toUpperCase();
      if (c0 === 'Q') { if (ps.length < 4) return null; Q.push({ ref: ps[0], c: nn(ps[1]), b: nn(ps[2]), e: nn(ps[3]), pnp: /pnp/i.test(ps.slice(4).join(' ')) }); continue; }
      if (c0 === 'U' || ps.length < 3) return null; E.push({ ref: ps[0], k: KIND[c0] || 'R', c0, a: nn(ps[1]), b: nn(ps[2]), val: ps.slice(3).join(' ') }); }
    if (!Q.length || Q.some(q => new Set([q.c, q.b, q.e]).size < 2 || q.c === q.e)) return null;
    return mesh(E, Q);
  }

  /* 橋式整流：四顆二極體排成菱形（課本畫法）。交流接上下兩個頂點、從左邊的電源繞過來；
     直流 + 在右頂點（兩個陰極相接）、− 在左頂點（兩個陽極相接），負載放右邊；
     − 那條線往下繞到負載底部時會跨過交流的下引線，用小半圓「跨線」表示沒有相接。 */
  function rectBridge(E) {
    const D = E.filter(e => e.k === 'D'); if (D.length !== 4) return null;
    const S = E.filter(e => SRC.has(e.k)); if (S.length !== 1) return null; const s = S[0];
    const loads = E.filter(e => e.k !== 'D' && e !== s); if (!loads.length || loads.length > 3) return null;
    const nets = new Set(); D.forEach(e => { nets.add(e.a); nets.add(e.b); }); if (nets.size !== 4) return null;
    const cat = n => D.filter(e => e.b === n).length, ano = n => D.filter(e => e.a === n).length;
    const p = [...nets].find(n => cat(n) === 2 && ano(n) === 0), n = [...nets].find(n => ano(n) === 2 && cat(n) === 0); if (!p || !n) return null;
    const ac = [...nets].filter(x => x !== p && x !== n); if (ac.length !== 2 || ac.some(x => cat(x) !== 1 || ano(x) !== 1)) return null;
    if (!((s.a === ac[0] && s.b === ac[1]) || (s.a === ac[1] && s.b === ac[0]))) return null;
    if (loads.some(e => !((e.a === p && e.b === n) || (e.a === n && e.b === p)))) return null;
    const C = ctxNew(), R = NAR ? 84 : 110, top = s.a, bot = s.b, P = { [top]: [0, -R], [bot]: [0, R], [p]: [R, 0], [n]: [-R, 0] };
    D.forEach(e => { const [x1, y1] = P[e.a], [x2, y2] = P[e.b], mx = (x1 + x2) / 2, my = (y1 + y2) / 2, len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      const g = el('g', { 'data-k': 'ck:' + e.ref, transform: `translate(${mx},${my}) rotate(${ang})` }, C.sv); sym(g, e, len, false, false); C.addPt(x1, y1); C.addPt(x2, y2); C.els.push({ e, pa: [x1, y1], pb: [x2, y2] });
      const ox = Math.sign(mx) * 30, oy = Math.sign(my) * 26, lb = label(C.sv, e, mx > 0 ? mx + ox : my > 0 ? Math.min(mx + ox, -R - 12) : mx + ox, my + oy + 7, mx > 0 ? 'start' : 'end');   /* 左下那顆的標籤讓開往下走的 − 線 */ lb.setAttribute('data-k', 'cl:' + e.ref); });
    const xs = -R - (NAR ? 100 : 160), yT = -R - 46, yB = R + 46;
    C.wire(0, -R, 0, yT); C.wire(0, yT, xs, yT); C.wire(xs, yT, xs, -70); vt(C, s, xs, -70, 70, true); C.wire(xs, 70, xs, yB); C.wire(xs, yB, 0, yB); C.wire(0, yB, 0, R);
    let xl = R + (NAR ? 90 : 150); const yL = R + 110, xsL = [];
    loads.forEach((e, j) => { xsL.push(xl); vt(C, e, xl, 0, yL, e.a === p); xl += Math.max(NAR ? 96 : 120, lw(e) + (NAR ? 46 : 70)); });
    C.wire(R, 0, xsL[xsL.length - 1], 0); for (let j = 1; j < xsL.length; j++) C.wire(xsL[j - 1], yL, xsL[j], yL);
    /* − 線：左頂點往下（在交流下引線那裡跨線）再往右接到負載底部 */
    C.wire(-R, 0, -R, yB - 12); el('path', { d: `M${-R},${yB - 12} A12,12 0 0 0 ${-R},${yB + 12}`, stroke: INK, 'stroke-width': 2.4, fill: 'none', 'stroke-linecap': 'round', 'data-k': 'chop' }, C.sv);
    C.wire(-R, yB + 12, -R, yL); C.wire(-R, yL, xsL[0], yL);
    const pm = (x, y, c) => { const q = el('text', { x, y, 'font-size': 22, 'font-weight': 700, fill: SUB, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'data-k': 'cpm' + c }, C.sv); q.textContent = c; };
    pm(xsL[0] - 22, 22, '+'); pm(xsL[0] - 22, yL - 22, '−');
    if (n === '0' || p === '0') gndSym(C, n === '0' ? (xsL[0] - R) / 2 : xsL[0], yL);
    return ctxEnd(C);
  }

  /* 互補推挽（B 類／AB 類輸出級）：npn 在上、pnp 在下，兩個射極接在中間＝輸出，兩個基極接在左邊＝輸入；
     兩個集極分別接到 +V、−V 電源線（電源畫成線端標籤，不畫電池），負載從輸出接地 */
  function pushPull(src) {
    const Q = [], E = [], nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
    for (let ln of String(src || '').split('\n')) { ln = ln.trim(); if (!ln || ln[0] === '*' || ln[0] === '.') continue; const ps = ln.split(/\s+/), c0 = ps[0][0].toUpperCase();
      if (c0 === 'Q') { if (ps.length < 4) return null; Q.push({ ref: ps[0], c: nn(ps[1]), b: nn(ps[2]), e: nn(ps[3]), pnp: /pnp/i.test(ps.slice(4).join(' ')) }); continue; }
      if (c0 === 'U' || ps.length < 3) return null; E.push({ ref: ps[0], k: KIND[c0] || 'R', c0, a: nn(ps[1]), b: nn(ps[2]), val: ps.slice(3).join(' ') }); }
    if (Q.length !== 2) return null; const qn = Q.find(q => !q.pnp), qp = Q.find(q => q.pnp); if (!qn || !qp) return null;
    const out = qn.e, inp = qn.b; if (qp.e !== out || qp.b !== inp || out === inp || [out, inp].includes('0')) return null;
    const rail = n => E.find(e => (e.k === 'V' || e.k === 'B') && !isAC(e) && ((e.a === n && e.b === '0') || (e.b === n && e.a === '0')));
    const rp = rail(qn.c), rn = rail(qp.c); if (!rp || !rn) return null;
    const used = new Set([rp, rn]), loads = E.filter(e => !used.has(e) && ((e.a === out && e.b === '0') || (e.b === out && e.a === '0')));
    const ins = E.filter(e => !used.has(e) && !loads.includes(e)); if (ins.some(e => !(e.a === inp || e.b === inp))) return null;
    const insrc = ins.find(e => SRC.has(e.k) && (e.a === '0' || e.b === '0')); if (ins.length > 1 || (ins.length && !insrc)) return null;
    const C = ctxNew(), yT = -200, yB = 200, x = 0; C.flow = null;   /* x＝兩顆的集極射極那條線 */
    const rv = (e, sign) => { const v = nice(e); return v ? (sign > 0 ? '+' : '−') + v.replace(/^[-+−]/, '') : sign > 0 ? '+V' : '−V'; };
    qsym(C, x, -90, qn, false); qsym(C, x, 90, qp, false);
    C.wire(x, yT, x, -116); C.wire(x, -64, x, 64); C.wire(x, 116, x, yB);
    const rl = (y, t, k) => { C.wire(x - 30, y, x + 30, y); C.skip.add(x + ',' + y); const q = el('text', { x: x + 40, y: y + 7, 'font-size': 20, 'font-weight': 700, fill: INK, 'data-k': 'cr:' + k }, C.sv); q.textContent = t; };
    rl(yT, rv(rp, 1), 'p'); rl(yB, rv(rn, -1), 'n');
    /* 基極：兩個基極往左接到同一條直線，中間是輸入 */
    const xb = x - 54, xi = x - 110; C.wire(xb, -90, xi, -90); C.wire(xb, 90, xi, 90); C.wire(xi, -90, xi, 0); C.wire(xi, 0, xi, 90); C.wire(xi, 0, xi - 100, 0);
    if (insrc) { const xs = xi - 100; vt(C, insrc, xs, 0, 160, insrc.a === inp); gndSym(C, xs, 160); }
    else term(C, xi - 100, 0, inp, -1, 'i');
    /* 輸出：兩個射極中間往右 */
    let xo = x + 140; C.wire(x, 0, xo, 0); loads.forEach((e, j) => { if (j) { C.wire(xo, 0, xo + 110, 0); xo += 110; } vt(C, e, xo, 0, 160, e.a === out); gndSym(C, xo, 160); });
    if (!autoN(out)) { const q = el('text', { x: x + 50, y: -12, 'font-size': 18, 'font-style': 'italic', fill: SUB, 'data-k': 'cn:' + out }, C.sv); q.textContent = niceN(out); }
    return ctxEnd(C);
  }


  /* 電晶體（一顆）放大／開關電路：電源改畫成頂端的 VCC 電源線，三隻腳各自往上（接電源）、往下（接地）、往旁邊（耦合電容、輸入輸出）排 */
  function bjt(src) {
    const Q = [], E = [], nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
    for (let ln of String(src || '').split('\n')) { ln = ln.trim(); if (!ln || ln[0] === '*' || ln[0] === '.') continue; const ps = ln.split(/\s+/), c0 = ps[0][0].toUpperCase();
      if (c0 === 'Q') { if (ps.length < 4) return null; Q.push({ ref: ps[0], c: nn(ps[1]), b: nn(ps[2]), e: nn(ps[3]), pnp: /pnp/i.test(ps.slice(4).join(' ')) }); continue; }
      if (c0 === 'U' || ps.length < 3) return null; E.push({ ref: ps[0], k: KIND[c0] || 'R', c0, a: nn(ps[1]), b: nn(ps[2]), val: ps.slice(3).join(' ') }); }
    if (Q.length !== 1) return null; const q = Q[0]; if (new Set([q.c, q.b, q.e]).size < 3) return null;   /* 基極接地＝共基極放大器（以前直接放棄） */
    const touch = (e, n) => e.a === n || e.b === n, other = (e, n) => e.a === n ? e.b : e.a;
    const rails = new Map(), negR = new Set(); E.forEach(e => { if ((e.k === 'V' || e.k === 'B') && !isAC(e) && touch(e, '0') && other(e, '0') !== q.b) { rails.set(other(e, '0'), e); if ((numv(e.val, 1) < 0) !== (e.a === '0')) negR.add(other(e, '0')); } });
    /* 負電源（VEE −12 V）：以前也當成上面的電源線 → 改成往下接、底端寫 −12 V */
    if (rails.has(q.b)) return null;
    const used = new Set([...rails.values()]), T = [q.c, q.b, q.e], QN = new Set(T.filter(n => n !== '0' && !rails.has(n)));
    const sy = q.pnp ? -1 : 1, pos = { [q.c]: [14, -80 * sy], [q.e]: [14, 80 * sy], [q.b]: [NAR ? -112 : -150, 0] };
    const C = ctxNew(), YR = -250, YG = 250, railX = [], occ = []; C.flow = null;
    /* 一條串到電源或地的元件鏈（中間的節點只接這條鏈） */
    const deg = n => E.filter(e => touch(e, n)).length;
    function chain(n, e0) { const L = [e0]; let m = other(e0, n), prev = n;
      if (L.length && SRC.has(e0.k)) return null;
      while (!(m === '0' || rails.has(m))) { if (QN.has(m) || T.includes(m) || deg(m) !== 2 || /^(v?in|v?out|vo|vi|vs|o|i)\d*$/.test(m)) return null; const nx = E.find(e => !L.includes(e) && touch(e, m)); if (!nx || used.has(nx)) return null; if (SRC.has(nx.k)) return null; L.push(nx); prev = m; m = other(nx, m); }
      return { L, end: m }; }
    const ups = new Map(), downs = new Map(), sides = new Map(); for (const n of QN) { ups.set(n, []); downs.set(n, []); sides.set(n, []); }
    for (const n of QN) E.forEach(e => { if (used.has(e) || !touch(e, n)) return; const m = other(e, n); if (QN.has(m)) return; const ch = chain(n, e); if (!ch) return;
      ch.L.forEach(x => used.add(x)); (ch.end === '0' || negR.has(ch.end) ? downs : ups).get(n).push(ch); });
    for (const n of QN) { const seen = new Set([n]), qq = [n], got = [];
      while (qq.length) { const x = qq.shift(); E.forEach(e => { if (used.has(e) || !touch(e, x)) return; const m = other(e, x); if (T.includes(m) && m !== n && m !== '0') return; if (rails.has(m)) return; used.add(e); got.push(e); if (m !== '0' && !seen.has(m)) { seen.add(m); qq.push(m); } }); }
      sides.set(n, got); }
    if (E.some(e => !used.has(e))) return null;
    /* 電晶體符號 */
    const g = el('g', { 'data-k': 'ck:' + q.ref }, C.sv), st = { fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    el('circle', Object.assign({ cx: 2, cy: 0, r: 31 }, st), g);
    el('path', Object.assign({ d: `M-40,0 H-12 M-12,-17 V17 M-12,${-7 * sy} L14,${-26 * sy} V${-80 * sy} M-12,${7 * sy} L14,${26 * sy} V${80 * sy}` }, st), g);
    const ax = 14, ay = 26 * sy, bx0 = -12, by0 = 7 * sy, dx = ax - bx0, dy = ay - by0, L0 = Math.hypot(dx, dy), ux = dx / L0, uy = dy / L0;
    const tip = q.pnp ? [bx0 + ux * 7, by0 + uy * 7] : [bx0 + ux * 22, by0 + uy * 22], dir = q.pnp ? -1 : 1, hx = tip[0] - dir * ux * 11, hy = tip[1] - dir * uy * 11;
    el('path', { d: `M${tip[0]},${tip[1]} L${hx - uy * 5.5},${hy + ux * 5.5} L${hx + uy * 5.5},${hy - ux * 5.5} Z`, fill: INK, stroke: INK, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, g);
    label(g, { ref: q.ref }, 40, 7, 'start');
    C.addPt(14, -80); C.addPt(14, 80); C.wire(pos[q.b][0], 0, -40, 0); if (q.b === '0') gndSym(C, pos[q.b][0], 0);
    /* 直接接地／接電源的腳 */
    for (const t of [q.c, q.e]) { const [x, y] = pos[t]; if (t === '0') gndSym(C, x, y); else if (rails.has(t)) { C.wire(x, y, x, YR); railX.push({ x, r: t }); } }
    /* 垂直鏈：往上到電源、往下到地；同一腳有好幾條就往右並排 */
    const colW = ch => Math.max(NAR ? 88 : 110, Math.max(...ch.L.map(lw)) + (NAR ? 46 : 60));
    function stack(n, list, yEnd, isUp) { const [x0, y0] = pos[n]; let x = x0; const xs = [];
      list.forEach((ch, j) => { if (j > 0) { const nx = x + colW(list[j - 1]); C.wire(x, y0, nx, y0); x = nx; } xs.push(x);
        const k = ch.L.length, seg = (yEnd - y0) / k; let cur = n;
        ch.L.forEach((e, i) => { const ya = y0 + seg * i, yb = y0 + seg * (i + 1); const [lo, hi] = ya < yb ? [ya, yb] : [yb, ya]; const aIsCur = e.a === cur; const aTop = (ya < yb) === aIsCur; vt(C, e, x, lo, hi, aTop); cur = other(e, cur); });
        occ.push({ x0: x, x1: x + 30 + Math.max(...ch.L.map(lw)), y0: Math.min(y0, yEnd), y1: Math.max(y0, yEnd) });
        if (isUp) railX.push({ x, r: ch.end }); });
      if (!isUp && xs.length) { if (list.some(ch => negR.has(ch.end))) list.forEach((ch, j) => { if (negR.has(ch.end)) { const se = rails.get(ch.end), v = nice(se); C.wire(xs[j] - 22, yEnd, xs[j] + 22, yEnd); C.skip.add(xs[j] + ',' + yEnd); const t = el('text', { x: xs[j] + 30, y: yEnd + 7, 'font-size': 20, 'font-weight': 700, fill: INK, 'data-k': 'cr:' + ch.end }, C.sv); t.textContent = v ? (/^[-−]/.test(v) ? v.replace(/^-/, '−') : '−' + v) : ch.end.toUpperCase(); } else gndSym(C, xs[j], yEnd); });
        else { for (let j = 1; j < xs.length; j++) C.wire(xs[j - 1], yEnd, xs[j], yEnd); gndSym(C, xs[0], yEnd); } }
      return xs.length ? xs[xs.length - 1] : x0; }
    const lastX = new Map(); for (const n of QN) { stack(n, ups.get(n), YR, true); lastX.set(n, stack(n, downs.get(n), YG, false)); }
    /* 電源線 */
    const byR = new Map(); railX.forEach(r => { if (!byR.has(r.r)) byR.set(r.r, []); byR.get(r.r).push(r.x); });
    for (const [r, xs0] of byR) { const xs = xs0.sort((a, b) => a - b), x1 = xs[0] - 30, x2 = xs[xs.length - 1] + 30;
      for (let j = 1; j < xs.length; j++) C.wire(xs[j - 1], YR, xs[j], YR); C.wire(xs[xs.length - 1], YR, x2, YR); void x1;
      const se = rails.get(r), v = nice(se), nm = /^\d+$/.test(r) ? 'VCC' : r.toUpperCase();
      const t = el('text', { x: x2 + 10, y: YR + 7, 'font-size': 20, 'font-weight': 700, fill: INK, 'data-k': 'cr:' + r }, C.sv); t.textContent = '+' + (v || nm); }
    /* 旁支：基極往左、集極／射極往右（讓開別的腳往下排的元件） */
    for (const n of QN) { const S = sides.get(n); if (!S.length) continue; const [x0, y0] = pos[n];
      if (n === q.b) { const L = plan(S, n); if (!L) return null; const w = measure(L), wl = measure(L, 1);
        ladder(C, L, Math.min(x0 - 40 - w, x0 - 24 - wl), y0, YG - y0, { end: 1, topOnly: 1 }).xEnd; const lad = { xEnd: Math.min(x0 - 40 - w, x0 - 24 - wl) + w }; C.wire(lad.xEnd, y0, x0, y0); }
      else { const L = plan(S, null, n); if (!L) return null; const ox = lastX.get(n);
        const right = Math.max(0, ...occ.filter(o => o.y1 > y0 && o.x0 >= ox - 1).map(o => o.x1)) + (NAR ? 22 : 40);
        /* 手機上橫放元件的標籤是兩行、比較高，寫在上方會壓到 R_C／電晶體的標籤：改寫在元件右下方（那裡是空的） */
        BR = NAR; try { ladder(C, L, ox, y0, YG - y0, { begin: 1, topOnly: 1, minFirst: right - ox }); } finally { BR = false; } } }
    return ctxEnd(C);
  }

  /* 兩級串接放大器（第一級集極／射極經耦合電容接到第二級基極）：bjt() 只會排一顆電晶體，整個交給自動排版就擠成一團、手機上被裁掉。
     → 從耦合元件切成兩級，各自用 bjt() 排成教科書樣子，第二級放在右邊；兩條 VCC 電源線接成同一條，耦合電容的出口接到第二級基極 */
  function bjt2(src) {
    const lines = String(src || '').split('\n').map(s => s.trim()).filter(s => s && s[0] !== '*' && s[0] !== '.'), nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
    const Q = lines.filter(l => /^q/i.test(l)).map(l => { const ps = l.split(/\s+/); return { l, c: nn(ps[1]), b: nn(ps[2]), e: nn(ps[3]) }; }); if (Q.length !== 2 || lines.some(l => /^u/i.test(l))) return null;
    const P = l => { const ps = l.split(/\s+/); return { l, c0: ps[0][0].toUpperCase(), a: nn(ps[1]), b: nn(ps[2]) }; }, E = lines.filter(l => !/^q/i.test(l)).map(P);
    const rails = new Set(E.filter(e => e.c0 === 'V' && (e.a === '0' || e.b === '0') && !/sin|ac|pulse/i.test(e.l)).map(e => e.a === '0' ? e.b : e.a));
    for (const [q1, q2] of [[Q[0], Q[1]], [Q[1], Q[0]]]) {
      const K = E.find(e => /[CR]/.test(e.c0) && ((([q1.c, q1.e].includes(e.a) && e.b === q2.b) || ([q1.c, q1.e].includes(e.b) && e.a === q2.b)))); if (!K) continue;
      /* 每個節點歸哪一級：從電晶體三隻腳出發，不經過地、電源、耦合元件 */
      const own = q => { const S = new Set([q.c, q.b, q.e].filter(n => n !== '0' && !rails.has(n))), st = [...S]; while (st.length) { const x = st.pop(); E.forEach(e => { if (e === K) return; if (e.a !== x && e.b !== x) return; const m = e.a === x ? e.b : e.a; if (m === '0' || rails.has(m) || S.has(m)) return; S.add(m); st.push(m); }); } return S; };
      const N1 = own(q1), N2 = own(q2); if ([...N1].some(n => N2.has(n))) continue;
      const railL = E.filter(e => e.c0 === 'V' && rails.has(e.a === '0' ? e.b : e.a)).map(e => e.l), inS = (e, N) => N.has(e.a) || N.has(e.b);
      const s1 = [q1.l].concat(E.filter(e => e !== K && inS(e, N1)).map(e => e.l), [K.l], railL), s2 = [q2.l].concat(E.filter(e => e !== K && inS(e, N2)).map(e => e.l), railL);
      if (E.some(e => e !== K && !inS(e, N1) && !inS(e, N2) && !railL.includes(e.l))) continue;
      const A = bjt(s1.join('\n')), B = bjt(s2.join('\n')); if (!A || !B) return null;
      const box = s => { const h = document.createElementNS(NS, 'svg'); h.style.cssText = 'position:absolute;left:-9999px;top:0'; document.body.appendChild(h); h.appendChild(s); const b = s.getBBox(); h.remove(); return b; };
      const ba = box(A), bb = box(B), sv = el('svg', {});
      /* 第一級：拿掉耦合出口的端點圈與名字、VCC 標籤（接到第二級那條） */
      const tq = A.querySelector(`[data-k^="ct:${q2.b}"]`); if (!tq) return null; const tx = +tq.getAttribute('cx'), ty = +tq.getAttribute('cy'); tq.remove(); A.querySelectorAll(`[data-k^="cn:${q2.b}"]`).forEach(n => n.remove());
      const ra = [...A.querySelectorAll('text[data-k^="cr:"]')]; const rEnd = ra.length ? +ra[0].getAttribute('x') - 10 : null; ra.forEach(n => n.remove());
      const bxB = NAR ? -112 : -150, dx = Math.ceil(ba.x + ba.width - (bb.x) + (NAR ? 50 : 70));
      const ga = el('g', { 'data-k': 's1' }, sv), gb = el('g', { 'data-k': 's2', transform: `translate(${dx},0)` }, sv); [...A.childNodes].forEach(n => ga.appendChild(n)); [...B.childNodes].forEach(n => { if (n.getAttribute && /^c[wdgr]:/.test(n.getAttribute('data-k') || '')) n.setAttribute('data-k', '2' + n.getAttribute('data-k')); gb.appendChild(n); });
      const w = (x1, y1, x2, y2, k) => el('path', { d: `M${x1},${y1} L${x2},${y2}`, stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none', 'data-k': 'cj:' + k }, sv);
      const xb = dx + bxB, xm = Math.max(tx + 20, xb - (NAR ? 30 : 44)); w(tx, ty, xm, ty, 'a'); if (ty !== 0) w(xm, ty, xm, 0, 'b'); w(xm, 0, xb, 0, 'c'); el('circle', { cx: xb, cy: 0, r: 5, fill: INK }, sv);
      if (rEnd != null) { w(rEnd, -250, xb, -250, 'r'); el('circle', { cx: xb, cy: -250, r: 5, fill: INK }, sv); }
      return sv; }
    return null; }

  /* ---------- 多級運放（串接：第一級輸出接到第二級的輸入，例：兩級反相放大、緩衝＋RC 濾波、三級串接）。以前兩顆以上 U 一律交給 netlistsvg，
     腳位上下顛倒、元件疊成一直條，有的直接「畫不出來」。→ 在級與級之間的節點（前一級的輸出）切開，各級用單顆運放的教科書排版畫，再並排、輸出接到下一級輸入 ---------- */
  function opamp2(src, inner) {
    const lines = String(src || '').split('\n').map(s => s.trim()).filter(s => s && s[0] !== '*' && s[0] !== '.'), nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
    const U = lines.filter(l => /^u/i.test(l)).map(l => { const ps = l.split(/\s+/); return { l, p: nn(ps[1]), n: nn(ps[2]), o: nn(ps[3]) }; }); if (U.length !== 2 || lines.some(l => /^q/i.test(l))) return null;
    const E = lines.filter(l => !/^u/i.test(l)).map(l => { const ps = l.split(/\s+/); return { l, a: nn(ps[1]), b: nn(ps[2]) }; });
    /* 找第一級：它的輸出節點連到別顆運放那一群，但別顆的輸出不會回到它 */
    const own = (u, cut) => { const S = new Set([u.p, u.n, u.o].filter(n => n !== '0' && n !== cut)), st = [...S]; while (st.length) { const x = st.pop(); E.forEach(e => { if (e.a !== x && e.b !== x) return; const m = e.a === x ? e.b : e.a; if (m === '0' || m === cut || S.has(m)) return; S.add(m); st.push(m); }); U.forEach(v => { if (v === u) return; [v.p, v.n, v.o].forEach(q => { if (q === x) [v.p, v.n, v.o].forEach(r => { if (r !== '0' && r !== cut && !S.has(r)) { S.add(r); st.push(r); } }); }); }); } return S; };
    for (const u1 of U) { const X = u1.o, rest = U.filter(v => v !== u1);
      /* 後面那群：從其他運放出發、不穿過 X */ const N2 = new Set(); rest.forEach(v => own(v, X).forEach(n => N2.add(n))); if (N2.has(u1.p) || N2.has(u1.n)) continue;
      const N1 = own(u1, '__none__'); const touches2 = e => N2.has(e.a) || N2.has(e.b); if (![...E].some(e => (e.a === X || e.b === X) && touches2(e)) && !rest.some(v => v.p === X || v.n === X)) continue;
      const s1 = [u1.l].concat(E.filter(e => !touches2(e) && (N1.has(e.a) || N1.has(e.b)) ).map(e => e.l)), s2 = rest.map(v => v.l).concat(E.filter(e => touches2(e)).map(e => e.l));
      if (E.some(e => !s1.includes(e.l) && !s2.includes(e.l))) continue;
      /* 第二級直接從 X 進＋腳／−腳（隨耦器接在後面）：加一段「導線」元件讓它有輸入端 */
      const A = opamp(null, s1.join('\n')); let B = rest.length === 1 ? opamp(null, s2.join('\n')) : opamp2(s2.join('\n'), 1); if (!A || !B) return null;
      const box = s => { const h = document.createElementNS(NS, 'svg'); h.style.cssText = 'position:absolute;left:-9999px;top:0'; document.body.appendChild(h); h.appendChild(s); const b = s.getBBox(); h.remove(); return b; };
      const pick = (S, n) => { const c = [...S.querySelectorAll(`circle[data-k^="ct:${n}"]`)]; return c.length ? c : null; };
      const ta = pick(A, X), tb = pick(B, X); if (!ta || !tb) return null; const ca = ta[ta.length - 1], cb = tb[0], ax = +ca.getAttribute('cx'), ay = +ca.getAttribute('cy'), bx0 = +cb.getAttribute('cx'), by0 = +cb.getAttribute('cy');
      ca.remove(); cb.remove(); B.querySelectorAll(`text[data-k^="cn:${X}"]`).forEach(n => n.remove()); A.querySelectorAll(`text[data-k^="cn:${X}"]`).forEach(n => { n.setAttribute('y', +n.getAttribute('y') - 22); n.setAttribute('x', +n.getAttribute('x') - 4); });
      /* 手機（窄）：第二級放在第一級下面，輸出線往下繞到第二級輸入；平板：並排 */ const ba = box(A), bb = box(B), stack = NAR || (!inner && ba.width + bb.width + 64 > 1150), dy = stack ? Math.ceil(ba.y + ba.height - bb.y + 50) : ay - by0, dx = stack ? Math.ceil(Math.max(0, ba.x - bb.x) + 30) : Math.ceil(ba.x + ba.width - bb.x + 64), sv = el('svg', {});
      const ga = el('g', { 'data-k': 'os1' }, sv), gb = el('g', { 'data-k': 'os2', transform: `translate(${dx},${dy})` }, sv); [...A.childNodes].forEach(n => ga.appendChild(n)); [...B.childNodes].forEach(n => { const k = n.getAttribute && n.getAttribute('data-k'); if (k && /^c/.test(k)) n.setAttribute('data-k', '2' + k); gb.appendChild(n); });
      if (!stack) el('path', { d: `M${ax},${ay} L${bx0 + dx},${ay}`, stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none', 'data-k': 'cj:o' + X }, sv);
      else { const ym = ba.y + ba.height + 22, xr = Math.max(ax + 16, ba.x + ba.width + 4), xl = Math.min(bx0 + dx - 24, bb.x + dx - 14), yb = by0 + dy; el('path', { d: `M${ax},${ay} H${xr} V${ym} H${xl} V${yb} H${bx0 + dx}`, stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none', 'data-k': 'cj:o' + X }, sv); }
      return sv; }
    return null; }

  /* ---------- MOSFET：SPICE 的 M 是 MOSFET（M1 汲極 閘極 源極 [基體] nmos/pmos），以前被當成 2 隻腳的「電表」（畫成圓圈 V，CMOS 反相器整個亂掉）。
     → 先把 M 轉成同樣三隻腳的 Q（汲極＝集極、閘極＝基極、源極＝射極，pmos 當 pnp），沿用電晶體的教科書排版；畫完再把符號換成 MOSFET（閘極板、通道、箭頭） ---------- */
  const isMos = ps => ps.length >= 4 && /^m/i.test(ps[0]) && (/n?p?mos|nch|pch|nfet|pfet|enh|dep/i.test(ps.slice(4).join(' ')) || ps.length >= 5 && !/^[\d.]+[a-z]*$/i.test(ps[ps.length - 1]) && ps.length >= 6);
  function mosPre(src) { const mos = new Map(); const out = String(src || '').split('\n').map(l => { const ps = l.trim().split(/\s+/); if (!isMos(ps)) return l; const pm = /pmos|pch|pfet|\bp\b/i.test(ps.slice(4).join(' ')), ref = 'Q' + ps[0]; mos.set(ref, { pm, ref0: ps[0] }); return `${ref} ${ps[1]} ${ps[2]} ${ps[3]}${pm ? ' pnp' : ''}`; }).join('\n'); return { src: out, mos }; }
  function mosPost(sv, mos) { if (!sv || !mos.size) return sv; for (const [ref, m] of mos) sv.querySelectorAll(`[data-k="ck:${ref}"]`).forEach(g => { const c = g.querySelector('circle[r="31"]'); if (!c) return; const par = c.parentNode, sy = m.pm ? -1 : 1, st = { fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      let longL = false; [...par.children].forEach(e => { if (e.tagName === 'path') { const d = e.getAttribute('d') || ''; if (/M-40,0/.test(d)) { longL = /V-?80/.test(d); e.remove(); } else if (e.getAttribute('fill') === INK) e.remove(); } }); c.remove();
      /* 閘極板與通道（增強型：通道斷成三段），汲極、源極從通道兩端水平拉出再轉直；基體箭頭：nmos 指向通道、pmos 指出 */
      el('path', Object.assign({ d: `M-40,0 H-17 M-17,-20 V20 M-8,-24 V-13 M-8,-6 V6 M-8,13 V24 M-8,${-18 * sy} H14 V${(longL ? -80 : -26) * sy} M-8,${18 * sy} H14 V${(longL ? 80 : 26) * sy} M-8,0 H14 V${18 * sy}` }, st), par);
      const ax = m.pm ? 8 : -7, dir = m.pm ? 1 : -1; el('path', { d: `M${ax},0 L${ax - dir * 9},-5 L${ax - dir * 9},5 Z`, fill: INK, stroke: INK, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, par);
      g.querySelectorAll('text').forEach(t => { if (t.textContent.replace(/\s/g, '').toUpperCase() === ref.toUpperCase()) { const mm = m.ref0.match(/^([A-Za-z])(.*)$/); t.textContent = ''; t.appendChild(document.createTextNode(mm[1])); if (mm[2]) { const s2 = el('tspan', { 'font-size': 14, dy: 5 }, t); s2.textContent = mm[2]; } } }); });
    return sv; }
  /* CMOS 反相器：pmos 在上（源極接 VDD）、nmos 在下（源極接地），兩個汲極接在一起是輸出、閘極接在一起是輸入 */
  function cmos(src) {
    const Q = [], E = [], nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; };
    for (let ln of String(src || '').split('\n')) { ln = ln.trim(); if (!ln || ln[0] === '*' || ln[0] === '.') continue; const ps = ln.split(/\s+/), c0 = ps[0][0].toUpperCase();
      if (c0 === 'Q') { Q.push({ ref: ps[0], c: nn(ps[1]), b: nn(ps[2]), e: nn(ps[3]), pnp: /pnp/i.test(ps.slice(4).join(' ')) }); continue; } if (c0 === 'U' || ps.length < 3) return null; E.push({ ref: ps[0], k: KIND[c0] || 'R', c0, a: nn(ps[1]), b: nn(ps[2]), val: ps.slice(3).join(' ') }); }
    if (Q.length !== 2) return null; const qp = Q.find(q => q.pnp), qn = Q.find(q => !q.pnp); if (!qp || !qn || qp.b !== qn.b || qp.c !== qn.c || qn.e !== '0') return null;
    const out = qn.c, inp = qn.b, rp = E.find(e => (e.k === 'V' || e.k === 'B') && !isAC(e) && ((e.a === qp.e && e.b === '0') || (e.b === qp.e && e.a === '0'))); if (!rp || out === inp) return null;
    const used = new Set([rp]), loads = E.filter(e => !used.has(e) && ((e.a === out && e.b === '0') || (e.b === out && e.a === '0'))), ins = E.filter(e => !used.has(e) && !loads.includes(e));
    if (ins.some(e => !((e.a === inp && e.b === '0') || (e.b === inp && e.a === '0'))) || ins.length > 1) return null; const insrc = ins[0];
    const C = ctxNew(), yT = -200, yB = 200, x = 0; C.flow = null;
    qsym(C, x, -90, qp, false); qsym(C, x, 90, qn, false); C.wire(x, yT, x, -116); C.wire(x, -64, x, 64); C.wire(x, 116, x, yB); gndSym(C, x, yB);
    C.wire(x - 30, yT, x + 30, yT); C.skip.add(x + ',' + yT); { const v = nice(rp), q = el('text', { x: x + 40, y: yT + 7, 'font-size': 20, 'font-weight': 700, fill: INK, 'data-k': 'cr:p' }, C.sv); q.textContent = '+' + (v ? v.replace(/^[-+−]/, '') : 'VDD'); }
    const xb = x - 54, xi = x - 110; C.wire(xb, -90, xi, -90); C.wire(xb, 90, xi, 90); C.wire(xi, -90, xi, 0); C.wire(xi, 0, xi, 90); C.wire(xi, 0, xi - 100, 0);
    if (insrc) { const xs = xi - 100; vt(C, insrc, xs, 0, 160, insrc.a === inp); gndSym(C, xs, 160); } else term(C, xi - 100, 0, inp, -1, 'i');
    let xo = x + 140; C.wire(x, 0, xo, 0); if (loads.length) loads.forEach((e, j) => { if (j) { C.wire(xo, 0, xo + 110, 0); xo += 110; } vt(C, e, xo, 0, 160, e.a === out); gndSym(C, xo, 160); }); else term(C, xo, 0, out, 1, 'o');
    if (loads.length && !autoN(out)) { const q = el('text', { x: x + 50, y: -12, 'font-size': 18, 'font-style': 'italic', fill: SUB, 'data-k': 'cn:' + out }, C.sv); q.textContent = niceN(out); }
    return ctxEnd(C); }

  function draw(p, E, L) { const C = ctxNew(); ladder(C, L, 0, 0, 220, {}); return ctxEnd(C); }

  /* 只靠地線相連的兩塊電路（例：相依電源控制端在左、被控制的在右）：以前塞進同一個網目，一塊畫在另一塊的圈圈裡。
     → 拆成幾塊各自排版，左右並排（各自接地），中間留空 */
  function splitParts(src) { const L = String(src || '').split('\n').map(x => x.trim()).filter(x => x && x[0] !== '*' && x[0] !== '.'); if (L.length < 4) return null;
    const nn = n => { n = String(n).toLowerCase(); return n === 'gnd' ? '0' : n; }, nodes = l => { const ps = l.split(/\s+/), c0 = ps[0][0].toUpperCase(); const k = c0 === 'Q' || c0 === 'M' && ps.length >= 5 ? 3 : c0 === 'U' ? 3 : 2; return ps.slice(1, 1 + k).map(nn); };
    const par = new Map(), f = x => { while (par.get(x) !== x) x = par.get(x); return x; }; L.forEach(l => nodes(l).forEach(n => { if (n !== '0' && !par.has(n)) par.set(n, n); }));
    L.forEach(l => { const ns = nodes(l).filter(n => n !== '0'); for (let i = 1; i < ns.length; i++) par.set(f(ns[i]), f(ns[0])); });
    /* 電流控制的相依電源（F、H）提到的電壓源名稱不算連線；控制端節點（E、G 的第 3、4 個）也不算 */
    const groups = new Map(); L.forEach(l => { const ns = nodes(l).filter(n => n !== '0'); const r = ns.length ? f(ns[0]) : '_'; if (!groups.has(r)) groups.set(r, []); groups.get(r).push(l); });
    if (groups.size < 2 || [...groups.values()].some(g => g.length < 2)) return null; return [...groups.values()].map(g => g.join('\n')); }
  /* 網表寫在別的欄位（netlist、lines…）、寫成元件清單、或用分號隔開也要認得；以前會留下一個空白框 */
  const srcOf = (p, NM) => { const name = namer(NM || new Map()); let v = [p.src, p.netlist, p.net, p.spice, p.lines, p.code].find(x => x != null && x !== '' && !(Array.isArray(x) && !x.length));
    if (v == null) v = p.components || p.elements || p.parts || p.items || ''; if (!Array.isArray(v)) return String(v).replace(/\\n/g, '\n').replace(/\s*;\s*/g, '\n');
    const TY = { ammeter: 'A', voltmeter: 'M', resistor: 'R', 電阻: 'R', capacitor: 'C', 電容: 'C', inductor: 'L', 電感: 'L', diode: 'D', 二極體: 'D', voltage: 'V', source: 'V', battery: 'V', 電壓源: 'V', 電池: 'V', current: 'I', 電流源: 'I', switch: 'S', 開關: 'S', bulb: 'X', lamp: 'X', 燈: 'X', 安培計: 'A', 電流計: 'A', 伏特計: 'M', 電壓計: 'M' };
    return v.map(o => { if (typeof o === 'string') return o; if (!o) return ''; const ns = o.nodes || o.pins || (o.from != null ? [o.from, o.to] : o.a != null ? [o.a, o.b] : null); if (!ns) return ''; const t0 = String(o.type || o.kind || '').toLowerCase(), k = Object.keys(TY).find(q => t0.includes(q)), L = k ? TY[k] : (t0[0] || 'R').toUpperCase(); const nm = name(L, o.name || o.ref || o.id || o.label); return [nm, ...ns, String(o.value ?? o.val ?? '').replace(/\s+(?=[a-zA-ZΩμ])/g, '')].join(' ').trim(); }).filter(Boolean).join('\n'); };
  /* 只列了零件（電池、電阻、燈泡…）沒有接線：預設串成一圈；寫了並聯就都跨在電源兩端。以前剩下「12V、4Ω」兩個圓點 */
  const compSrc = (p, NM) => { const C = (Array.isArray(p.components) ? p.components : Array.isArray(p.elements) ? p.elements : Array.isArray(p.parts) ? p.parts : Array.isArray(p.items) ? p.items : []).map(c => typeof c === 'string' ? { type: c } : c).filter(Boolean); if (!C.length || C.every(c => c.nodes || c.pins || c.from != null || c.a != null)) return null;   /* 有寫接點就照接點接，不可以自己猜成一圈 */ const L = c => { const t = String(c.type || c.kind || c.name || c.label || ''); return /ammeter|安培計|電流計/i.test(t) ? 'A' : /voltmeter|伏特計|電壓計/i.test(t) ? 'M' : /batt|volt.*sour|^v$|cell|電池|電源|電壓源/i.test(t) ? 'V' : /curr.*sour|^i$|電流源/i.test(t) ? 'I' : /cap|^c$|電容/i.test(t) ? 'C' : /induc|coil|^l$|電感|線圈/i.test(t) ? 'L' : /diod|led|^d$|二極/i.test(t) ? 'D' : /switch|^s$|開關/i.test(t) ? 'S' : /bulb|lamp|燈/i.test(t) ? 'X' : /resis|^r|電阻/i.test(t) ? 'R' : null; };
    const K = C.map(c => ({ k: L(c), n: c.name || c.ref || c.id || c.label, v: String(c.value ?? c.v ?? c.val ?? c.r ?? '').replace(/\s+/g, '').replace(/[ΩΩ]|ohms?/gi, '') })).filter(c => c.k); if (!K.length) return null; const src = K.find(c => c.k === 'V' || c.k === 'I') || { k: 'V', v: '' }, VM = K.filter(c => c.k === 'M'), O = K.filter(c => c !== src && c.k !== 'M'); if (!O.length) return null; const name = namer(NM), nm = c => name(c.k, c.n); const par = /para|並/.test(String(p.layout || p.type || p.connection || p.mode || '')); const out = [`${nm(src)} ${src.k === 'I' ? '0 1' : '1 0'} ${src.v}`]; O.forEach((c, i) => out.push(par ? `${nm(c)} 1 0 ${c.v}` : `${nm(c)} ${i + 1} ${i === O.length - 1 ? 0 : i + 2} ${c.v}`)); VM.forEach(c => out.push(`${nm(c)} ${par ? 1 : O.length} 0`));   /* 伏特計並聯在最後一個元件兩端，不能串進去 */ return out.join('\n'); };
  const dcOnly = s => { const L = String(s || '').split('\n').map(l => l.trim()).filter(l => /^[A-Za-z]\w*\s+\S+\s+\S+/.test(l)); return L.length > 1 && L.length <= 12 && L.every(l => /^[VRSBA]/i.test(l) || /^G\w*\s+\S+\s+\S+(\s+\S+)?$/i.test(l) /* 檢流計：接上去電流照樣流 */) && L.some(l => /^[VB]/i.test(l)) && L.filter(l => /^[VRB]/i.test(l)).every(l => /\s(dc\s*)?[\d.]+\s*[kKmM]?\s*[VvΩ]?$/i.test(l)); };
  /* 只寫了數值：{V:12, R:4}，或多顆電阻再加 series／parallel。沒說串聯還並聯就不猜 */
  const easySrc = p => { const val = v => { const m = String(v ?? '').trim().match(/^([\d.]+)\s*([kKmM]?)\s*(?:Ω|ohms?|[VΩ])?$/i); return m && +m[1] > 0 ? m[1] + (m[2] || '') : null; }, V = val(p.V ?? p.E ?? p.emf ?? p.voltage), L = (Array.isArray(p.R) ? p.R : Array.isArray(p.resistors) ? p.resistors : p.R != null ? [p.R] : ['R1', 'R2', 'R3', 'R4', 'R5'].map(k => p[k]).filter(v => v != null)).map(val), t = String([p.type, p.mode, p.connection, p.as, p.title].filter(Boolean).join(' ')).toLowerCase(), par = /parallel|並聯/.test(t), ser = /series|串聯/.test(t);
    if (!V || !L.length || L.length > 5 || L.some(v => !v) || (L.length > 1 && par === ser)) return null; return [`V1 1 0 ${V}`, ...L.map((v, i) => { const n = L.length > 1 ? 'R' + (i + 1) : 'R'; return par ? `${n} 1 0 ${v}` : `${n} ${i + 1} ${i === L.length - 1 ? 0 : i + 2} ${v}`; })].join('\n'); };
  R.circuit = async p => { const NM = p.__names || new Map();
    if (!p.__part && p.src == null && p.netlist == null && p.net == null && p.spice == null && p.lines == null && p.code == null) { const q = compSrc(p, NM) || easySrc(p); if (q) p = { ...p, src: q }; }
    if (!p.__part) { const src = srcOf(p, NM); if (src.split('\n').filter(l => /^\s*[A-Za-z]\w*\s+\S+\s+\S+/.test(l)).length < 1) throw new Error('circuit：沒有網表'); p = { ...p, src, __names: NM }; }
    if (!p.__part) { const parts = splitParts(p.src); if (parts) { try { const S = []; for (const q of parts) S.push(await R.circuit({ ...p, src: q, __part: 1 }));
        const box = s => { const h = document.createElementNS(NS, 'svg'); h.style.cssText = 'position:absolute;left:-9999px;top:0'; document.body.appendChild(h); h.appendChild(s); const b = s.getBBox(); h.remove(); return b; };
        const sv = el('svg', {}), BX = S.map(box), HM = Math.max(...BX.map(b => b.height)); let x = 0; S.forEach((s, i) => { const b = BX[i], g = el('g', { 'data-k': 'pt' + i, transform: `translate(${x - b.x},${HM - b.height - b.y})` }, sv); [...s.childNodes].forEach(n => { const k = n.getAttribute && n.getAttribute('data-k'); if (k && i) n.setAttribute('data-k', i + k); g.appendChild(n); }); x += b.width + (NAR ? 60 : 90); });
        return sv; } catch (e) { console.warn('[ckt parts]', e); } } }
    NAMES = NM; narrow(); VOLTS = p.volts === true || p.voltages === true || p.volts === 'true'; FLOW = p.flow ? (p.flow === 'electron' ? 'electron' : 'conv') : p.flow == null && window.__mixMove !== false && dcOnly(p.src) ? 'conv' : null;   /* 沒寫 flow：純直流（電池、電阻、開關、電表）就讓電流自己動 */
    const MP = mosPre(p.src); if (MP.mos.size) p = { ...p, src: MP.src };
    try { const E = parse(p.src); if (E) { const b = bridge(E) || rectBridge(E); if (b) return b; const L = plan(E); if (L) { const s = draw(p, E, L); if (s) return s; } const m = mesh(E); if (m) return m; }
      else { const s = opamp(null, p.src) || opamp2(p.src) || bjt(p.src) || bjt2(p.src) || cmos(p.src) || pushPull(p.src) || meshQ(p.src); if (s) return mosPost(s, MP.mos); } }
    catch (e) { console.warn('[ckt]', e); }
    const sv = await orig(p); try { sv.querySelectorAll('text').forEach(t => { t.style.fontFamily = 'system-ui,-apple-system,"Segoe UI","Noto Sans TC",sans-serif'; t.style.fontWeight = '600'; }); } catch (e) {}
    return sv;
  };
})();
