/* Cine3D 看板：3D 空間裡的白板／紙／玻璃／黑板，上面畫清晰的 2D 內容（式子、圖、表、時間軸、地圖、漫畫格…）。
   看板本身是有厚度、有陰影的實物；內容畫在 canvas 上當貼圖（自帶發光，背景調暗時仍清楚）。
   座標：x 0~100（左到右），y 0~高（上到下，高 = 100 × 板高/板寬）。 */
import * as T from './vendor/three-cine.min.js';
const num = (v, d) => { v = v == null || v === '' ? NaN : +v; return isFinite(v) ? v : d; };   // 0 也是座標（x:0 不可以變成預設值）
import { roundedBox, makeMaterial } from './cine-assets.js';
import { compileExpr } from './cine-expr.js';
import { find2D, find2DList } from './cine-lib.js';

/* 2D 素材圖示：向量線條，一筆一筆畫出來（不貼圖片）。資料用到才載入。 */
const ICONS = new Map();
function icon(B, it) {
  const q = String(it.find || it.name || '');
  if (!ICONS.has(q)) ICONS.set(q, { st: 'wait', p: find2D(q).then(d => { const r = ICONS.get(q); r.d = d; r.st = d ? 'ok' : 'none'; r.parts = d ? iconParts(d) : null; }).catch(() => { ICONS.get(q).st = 'none'; }) });
  const r = ICONS.get(q); if (r.st === 'wait') r.p.then(() => { B.dirty = true; }); return r;
}
/* 漢字筆順：每個字的真實筆畫外形＋中心線（Make Me a Hanzi／hanzi-writer-data，Arphic Public License），
   用到才從 CDN 載入單字檔，載不到就退回字型。書法、國文、日文漢字、筆順都能一筆一筆照真實字形寫出來 */
const HZ = new Map(), HZ_URL = (ch) => 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/' + encodeURIComponent(ch) + '.json';
function hanzi(B, ch) {
  if (!HZ.has(ch)) { const r = { st: 'wait' }; HZ.set(ch, r); r.p = fetch(HZ_URL(ch)).then(x => x.ok ? x.json() : null).then(d => { if (d && Array.isArray(d.strokes)) { r.d = d; r.paths = d.strokes.map(x => new Path2D(x)); r.st = 'ok'; } else r.st = 'none'; }).catch(() => { r.st = 'none'; }); }
  const r = HZ.get(ch); if (r.st === 'wait') r.p.then(() => { B.dirty = true; }); return r;
}
/* 電路符號（看板用）：標準電路圖符號，每個都有接腳，可以用 wire 把接腳接起來。座標在 [-10,10] 的方格裡，筆畫一筆一筆畫出來 */
const R = 'M-10 0 H-6 L-5 -3 L-3 3 L-1 -3 L1 3 L3 -3 L5 3 L6 0 H10', H2 = { a: [-10, 0], b: [10, 0] };
const OR = 'M-6 -7 Q-2 0 -6 7 Q2 7 7 0 Q2 -7 -6 -7 Z M-10 -4 H-4.6 M-10 4 H-4.6', AND = 'M-5 -7 H0 A7 7 0 0 1 0 7 H-5 Z M-10 -4 H-5 M-10 4 H-5', BUB = (x) => `M${x + 2} 0 a1 1 0 1 0 -2 0 a1 1 0 1 0 2 0`;
const G2 = { a: [-10, -4], b: [-10, 4], y: [10, 0] };
const MOS = (p) => (p ? 'M-10 0 H-5.2' + BUB(-5.2).replace('M-3.2', 'M-3.2') + ' M-3 -5 V5' : 'M-10 0 H-3 M-3 -5 V5') + ' M-1 -6 V-2.5 M-1 -1.5 V1.5 M-1 2.5 V6 M-1 -4 H4 V-10 M-1 4 H4 V10 M-1 0 H4' + (p ? ' M1 0 L2.6 -1.2 M1 0 L2.6 1.2' : ' M2.6 0 L1 -1.2 M2.6 0 L1 1.2');
const BJT = (p) => 'M-10 0 H-3 M-3 -6 V6 M-3 -2.5 L4 -7 V-10 M-3 2.5 L4 7 V10' + (p ? ' M-1.2 3.6 L-3 2.5 L-1.6 1.6' : ' M2.4 6.9 L4 7 L3.3 5.5');
export const SYMS = {
  res: { d: R, pins: H2, z: '電阻' }, cap: { d: 'M-10 0 H-1.5 M-1.5 -5 V5 M1.5 -5 V5 M1.5 0 H10', pins: H2, z: '電容' },
  ind: { d: 'M-10 0 H-6 a1.5 1.5 0 0 1 3 0 a1.5 1.5 0 0 1 3 0 a1.5 1.5 0 0 1 3 0 a1.5 1.5 0 0 1 3 0 H10', pins: H2, z: '電感' },
  diode: { d: 'M-10 0 H-3 M-3 -4 L3 0 L-3 4 Z M3 -4 V4 M3 0 H10', pins: { a: [-10, 0], k: [10, 0] }, z: '二極體' },
  led: { d: 'M-10 0 H-3 M-3 -4 L3 0 L-3 4 Z M3 -4 V4 M3 0 H10 M0 -5 L3 -8 M3 -8 h-1.6 M3 -8 v1.6 M2.5 -4 L5.5 -7 M5.5 -7 h-1.6 M5.5 -7 v1.6', pins: { a: [-10, 0], k: [10, 0] }, z: '發光二極體' },
  zener: { d: 'M-10 0 H-3 M-3 -4 L3 0 L-3 4 Z M1.5 -5 L3 -4 V4 L4.5 5 M3 0 H10', pins: { a: [-10, 0], k: [10, 0] }, z: '稽納二極體' },
  bat: { d: 'M0 -10 V-2 M-5 -2 H5 M-2.5 2 H2.5 M0 2 V10 M5 -6 h2 M6 -7 v2', pins: { p: [0, -10], n: [0, 10] }, z: '電池（上正下負）' },
  vsrc: { d: 'M0 -10 V-5 M0 5 V10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M-1.2 -2.5 h2.4 M0 -3.7 v2.4 M-1.2 2.5 h2.4', pins: { p: [0, -10], n: [0, 10] }, z: '直流電壓源' },
  isrc: { d: 'M0 -10 V-5 M0 5 V10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M0 3 V-3 M-1.4 -1.4 L0 -3 L1.4 -1.4', pins: { p: [0, -10], n: [0, 10] }, z: '電流源（箭頭向上）' },
  ac: { d: 'M0 -10 V-5 M0 5 V10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M-3 0 q1.5 -3 3 0 q1.5 3 3 0', pins: { p: [0, -10], n: [0, 10] }, z: '交流電源' },
  gnd: { d: 'M0 -10 V0 M-5 0 H5 M-3 2 H3 M-1 4 H1', pins: { t: [0, -10] }, z: '接地' },
  vdd: { d: 'M0 10 V0 M-4 0 H4', pins: { b: [0, 10] }, txt: [0, -3, 'VDD'], z: '電源端（文字用 text 改，例 VCC、+5V）' },
  nmos: { d: MOS(false), pins: { g: [-10, 0], d: [4, -10], s: [4, 10] }, z: 'N 通道 MOSFET（閘 g 左、汲 d 上、源 s 下）' },
  pmos: { d: MOS(true), pins: { g: [-10, 0], s: [4, -10], d: [4, 10] }, z: 'P 通道 MOSFET（閘 g 左有小圈、源 s 上、汲 d 下）' },
  npn: { d: BJT(false), pins: { b: [-10, 0], c: [4, -10], e: [4, 10] }, z: 'NPN 電晶體（基 b 左、集 c 上、射 e 下）' },
  pnp: { d: BJT(true), pins: { b: [-10, 0], e: [4, -10], c: [4, 10] }, z: 'PNP 電晶體（基 b 左、射 e 上、集 c 下）' },
  and: { d: AND + ' M7 0 H10', pins: G2, z: 'AND 閘' }, nand: { d: AND + BUB(9) + ' M9 0 H10', pins: G2, z: 'NAND 閘' },
  or: { d: OR + ' M7 0 H10', pins: G2, z: 'OR 閘' }, nor: { d: OR + BUB(9) + ' M9 0 H10', pins: G2, z: 'NOR 閘' },
  xor: { d: OR + ' M-8 -7 Q-4 0 -8 7 M7 0 H10', pins: G2, z: 'XOR 閘' }, xnor: { d: OR + ' M-8 -7 Q-4 0 -8 7' + BUB(9) + ' M9 0 H10', pins: G2, z: 'XNOR 閘' },
  not: { d: 'M-10 0 H-5 M-5 -6 L5 0 L-5 6 Z' + BUB(7) + ' M7 0 H10', pins: { a: [-10, 0], y: [10, 0] }, z: 'NOT 閘（反相器）' },
  buf: { d: 'M-10 0 H-5 M-5 -6 L6 0 L-5 6 Z M6 0 H10', pins: { a: [-10, 0], y: [10, 0] }, z: '緩衝器' },
  sw: { d: 'M-10 0 H-4 M-4 0 L4 -4 M4 0 H10 M-3 0 a1 1 0 1 0 -2 0 a1 1 0 1 0 2 0 M5 0 a1 1 0 1 0 -2 0 a1 1 0 1 0 2 0', pins: H2, z: '開關' },
  opamp: { d: 'M-6 -8 L8 0 L-6 8 Z M-10 -4 H-6 M-10 4 H-6 M8 0 H10 M-4.8 -4 h2 M-4.8 4 h2 M-3.8 3 v2', pins: { n: [-10, -4], p: [-10, 4], o: [10, 0] }, z: '運算放大器（上 - 下 +）' },
  lamp: { d: 'M-10 0 H-5 M5 0 H10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5', pins: H2, z: '燈泡' },
  meter: { d: 'M-10 0 H-5 M5 0 H10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', pins: H2, txt: [0, 0, 'V'], z: '電表（text 寫 V、A、Ω）' },
};
const _symP = new Map(); function symPath(k) { if (!_symP.has(k)) { const d = SYMS[k].d; _symP.set(k, { p: new Path2D(d), L: pathLen(d) }); } return _symP.get(k); }
/* 接腳在看板上的位置（含旋轉、鏡射） */
/* 接腳別名：兩端元件的 a/b、p/n、+/-、1/2 通用；輸出 y/o/out、輸入 in；大小寫不分 */
const PIN_AL = { a: ['p', '+', '1', 'in', 'pos', 'anode'], b: ['n', '-', '2', 'out', 'neg'], p: ['a', '+', 'pos', '1'], n: ['b', '-', 'neg', '2'], '+': ['p', 'a'], '-': ['n', 'b', 'k'], '1': ['a', 'p'], '2': ['b', 'n'], k: ['b', 'n', 'cathode', '-'], y: ['o', 'out', 'q'], o: ['y', 'out'], out: ['y', 'o', 'b'], in: ['a', 'i', 'p'], t: ['a', 'top', 'p'], top: ['t', 'a', 'b'], g: ['gate'], d: ['drain'], s: ['source'], c: ['collector'], e: ['emitter'] };
function pinOf(S, pin) { if (!S) return null; const ps = S.pins; let k = String(pin == null ? '' : pin); if (ps[k]) return ps[k]; k = k.toLowerCase(); if (ps[k]) return ps[k]; for (const a of PIN_AL[k] || []) if (ps[a]) return ps[a]; for (const [n, al] of Object.entries(PIN_AL)) if (ps[n] && al.includes(k)) return ps[n]; return null; }
/* 邏輯閘電路圖檢查：每個閘的輸入腳都要有導線接到（接到別的腳或接到外面的輸入點都算），兩個閘的輸出不可直接接在一起。
   跟 3D 電路一樣是「數學交引擎」：模型畫的圖漏接一條線，學生就看不懂訊號從哪來 */
const GATES = new Set(['and', 'nand', 'or', 'nor', 'xor', 'xnor', 'not', 'buf']);
export function logicCheck(B) {
  const out = [], items = B && B.items, fit = B && B.fit; if (!Array.isArray(items) || !Array.isArray(fit)) return out;
  const syms = new Map(); items.forEach((it, i) => { if (it && it.t === 'sym' && it.id != null && fit[i] && fit[i].sym) syms.set(String(it.id), fit[i]); });
  const gates = [...syms].filter(([, f]) => GATES.has(f.sym)); if (!gates.length) return out;
  const ends = [], outs = new Map(), P = (v) => { if (Array.isArray(v) && v.length >= 2 && isFinite(+v[0]) && isFinite(+v[1])) return [+v[0], +v[1] + (B.sdy || 0)]; if (typeof v !== 'string') return null; const [id, pn] = v.split('.'); const f = syms.get(id); return f && pn != null ? symPin(f, pn) : null; };
  let nw = 0; for (const it of items) if (it && it.t === 'wire') { nw++; const pts = [P(it.from), ...(Array.isArray(it.via) ? it.via.map(P) : []), P(it.to)].filter(Boolean); for (const q of pts) ends.push(q);
    for (let j = 1; j < pts.length; j++) ends.push([(pts[j - 1][0] + pts[j][0]) / 2, (pts[j - 1][1] + pts[j][1]) / 2, pts[j - 1], pts[j]]); }
  if (!nw) return out;
  const near = (q, r) => ends.some(e => e.length === 2 ? Math.hypot(e[0] - q[0], e[1] - q[1]) < r : (() => { const [a, b] = [e[2], e[3]], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - q[0], a[1] + dy * t - q[1]) < r; })());
  /* 完全沒接任何線的閘是「單獨展示這個符號」（符號表、圖例），不算漏接；只要有一隻腳接進電路，其他輸入腳就都要接 */
  for (const [id, f] of gates) { const S = SYMS[f.sym], r = Math.max(0.8, 2.2 * f.u); if (!Object.keys(S.pins).some(pn => { const q = symPin(f, pn); return q && near(q, r); })) continue; for (const pn of Object.keys(S.pins)) { const q = symPin(f, pn); if (!q) continue; if (pn === 'y') { outs.set(id, q); continue; } if (!near(q, r)) out.push('邏輯閘「' + id + '」的輸入 ' + pn + ' 沒有接線（用 wire 從訊號來源或輸入點接到 "' + id + '.' + pn + '"）'); } }
  const ol = [...outs]; for (let i = 0; i < ol.length; i++) for (let j = i + 1; j < ol.length; j++) for (const it of items) if (it && it.t === 'wire') { const a = P(it.from), b = P(it.to); if (!a || !b) continue; const hit = (q) => Math.hypot(q[0] - a[0], q[1] - a[1]) < 1 || Math.hypot(q[0] - b[0], q[1] - b[1]) < 1; if (hit(ol[i][1]) && hit(ol[j][1])) out.push('邏輯閘「' + ol[i][0] + '」和「' + ol[j][0] + '」的輸出直接接在一起（兩個輸出互相打架）'); }
  return out;
}
function symPin(f, pin) { const S = SYMS[f.sym]; const q = pinOf(S, pin); if (!q) return null; let [x, y] = q; if (f.flip) x = -x; const a = f.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [f.x + (x * c - y * s) * f.u, f.y + (x * s + y * c) * f.u]; }
/* 2D 圖示說明書：找到哪一個、長什麼樣（白底黑線小縮圖），給模型生成前確認 */
export async function iconSheet(q) {
  const d = await find2D(String(q || '')); const alts = (await find2DList(q, 4)).map(x => '@' + x.id);
  if (!d) return { find: q, found: false, alternatives: alts };
  const parts = iconParts(d), v = d.v || 24, S = 96, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S); g.translate(8, 8); g.scale((S - 16) / v, (S - 16) / v); g.lineWidth = d.k === 's' ? 1.6 : 1.2; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#111';
  for (const q2 of parts) { g.stroke(q2.p); if (d.k === 'f') g.fill(q2.p, 'evenodd'); }
  return { find: q, found: true, id: d.id, alternatives: alts.filter(x => x !== '@' + d.id).slice(0, 3), img: cv.toDataURL('image/png') };
}
let _svgPath = null;
function pathLen(d) { try { if (!_svgPath) _svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path'); _svgPath.setAttribute('d', d); return _svgPath.getTotalLength() || 50; } catch (e) { return 60; } }
function iconParts(d) {
  const out = []; const P = (dd, fill) => out.push({ p: new Path2D(dd), L: pathLen(dd), fill });
  if (d.k === 's') for (const [tag, a] of d.n) {
    if (tag === 'path') P(a.d, false);
    else if (tag === 'circle') P(`M${+a.cx - +a.r} ${a.cy}a${a.r} ${a.r} 0 1 0 ${2 * a.r} 0a${a.r} ${a.r} 0 1 0 ${-2 * a.r} 0`, false);
    else if (tag === 'ellipse') P(`M${+a.cx - +a.rx} ${a.cy}a${a.rx} ${a.ry} 0 1 0 ${2 * a.rx} 0a${a.rx} ${a.ry} 0 1 0 ${-2 * a.rx} 0`, false);
    else if (tag === 'line') P(`M${a.x1} ${a.y1}L${a.x2} ${a.y2}`, false);
    else if (tag === 'rect') { const x = +a.x || 0, y = +a.y || 0, w = +a.width, h = +a.height, r = Math.min(+a.rx || 0, w / 2, h / 2); P(`M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`, false); }
    else if (tag === 'polyline' || tag === 'polygon') P('M' + String(a.points).trim().replace(/\s+/g, ' ') + (tag === 'polygon' ? 'z' : ''), false);
  } else { const re = /\sd="([^"]+)"/g; let m; while ((m = re.exec(d.b))) P(m[1], true); }
  return out;
}

const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",system-ui,sans-serif';
const MATHF = '"Times New Roman","Noto Serif TC",serif';
const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω', Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω', Phi: 'Φ', Gamma: 'Γ', Theta: 'Θ', Lambda: 'Λ',
  zeta: 'ζ', eta: 'η', iota: 'ι', kappa: 'κ', nu: 'ν', xi: 'ξ', omicron: 'ο', upsilon: 'υ', chi: 'χ', psi: 'ψ', Xi: 'Ξ', Pi: 'Π', Upsilon: 'Υ', Psi: 'Ψ',
  varphi: 'φ', vartheta: 'ϑ', varepsilon: 'ε', varrho: 'ϱ', varsigma: 'ς', varpi: 'ϖ', ell: 'ℓ', hbar: 'ℏ', forall: '∀', exists: '∃', neg: '¬', land: '∧', lor: '∨', oplus: '⊕', otimes: '⊗',
  cup: '∪', cap: '∩', subset: '⊂', subseteq: '⊆', supset: '⊃', notin: '∉', emptyset: '∅', propto: '∝', sim: '∼', equiv: '≡', cong: '≅', perp: '⊥', parallel: '∥', angle: '∠', triangle: '△',
  ldots: '…', cdots: '⋯', dots: '…', mp: '∓', div: '÷', ast: '∗', star: '⋆', bullet: '•', leftrightarrow: '↔', Leftrightarrow: '⇔', iff: '⇔', implies: '⇒', uparrow: '↑', downarrow: '↓', mapsto: '↦', gets: '←', ne: '≠', ll: '≪', gg: '≫', prod: '∏', oint: '∮', sqrt: '√',
  cdot: '·', times: '×', pm: '±', to: '→', rightarrow: '→', leftarrow: '←', le: '≤', ge: '≥', leq: '≤', geq: '≥', neq: '≠', approx: '≈', infty: '∞', int: '∫', sum: 'Σ', partial: '∂', nabla: '∇', degree: '°', circ: '°', Rightarrow: '⇒', in: '∈', prime: '′' };

/* 填色方塊上的字：依底色亮度自動選深字或淺字（淺底配白字會看不見） */
function contrastInk(fill, ink) { try { const c = new T.Color(fill), L = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; const k = new T.Color(ink), Lk = 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; if (Math.abs(L - Lk) > 0.35) return ink; return L > 0.45 ? '#16181c' : '#f4f6f8'; } catch (e) { return ink; } }
/* ---------- 迷你排版器：a^{2}、x_{1}、\frac{a}{b}、\sqrt{x}、\theta ---------- */
function parseMath(s) {
  // 只影響大小的排版指令（\left \right \, \displaystyle 等）直接拿掉，不要變成字印出來
  s = String(s).replace(/\\(left|right|big|Big|bigg|Bigg|displaystyle|textstyle)(?![a-zA-Z])/g, '').replace(/\\[,;:! ]/g, ' ');
  /* 直接打的組合符號（Q̄、x̂、ẋ）：數學排版是一個字一個字排，上面的橫線會跑到旁邊，先換成對應的指令 */
  s = s.replace(/([A-Za-z0-9])[\u0304\u0305]/g, '\\overline{$1}').replace(/([A-Za-z0-9])\u0302/g, '\\hat{$1}').replace(/([A-Za-z0-9])\u0307/g, '\\dot{$1}').replace(/([A-Za-z0-9])\u0303/g, '\\tilde{$1}');
  /* 單一個變數字母後面直接接數字（ω0、R1、x2、V0）是下標的寫法：排成下標。前面是字母（CO2、MP3）或後面還接字母、小數點的不動 */
  s = s.replace(/(^|[^A-Za-z\u0370-\u03ff\\_^{])([A-Za-z\u03b1-\u03c9\u0391-\u03a9])(\d{1,2})(?![\dA-Za-z.\u0370-\u03ff])/g, '$1$2_{$3}');
  let i = 0;
  const group = () => { if (s[i] === '{') { i++; const r = seq('}'); i++; return r; } if (s[i] === '\\') return [cmd()]; return [{ t: 'ch', c: s[i++] || '' }]; };
  const cmd = () => { i++; let name = ''; while (i < s.length && /[A-Za-z]/.test(s[i])) name += s[i++]; if (!name) return { t: 'ch', c: s[i++] || '' };
    if (name === 'frac') { const a = group(), b = group(); return { t: 'frac', a, b }; }
    if (name === 'sqrt') return { t: 'sqrt', a: group() };
    if (name === 'vec') return { t: 'vec', a: group() };
    if (name === 'overline' || name === 'bar' || name === 'widebar') return { t: 'over', a: group() };   // 反相（邏輯的 NOT）、平均值
    if (name === 'hat' || name === 'widehat') return { t: 'acc', c: '^', a: group() };
    if (name === 'dot') return { t: 'acc', c: '˙', a: group() };
    if (name === 'ddot') return { t: 'acc', c: '¨', a: group() };
    if (name === 'tilde' || name === 'widetilde') return { t: 'acc', c: '~', a: group() };
    if (name === 'mathrm' || name === 'mathbf' || name === 'operatorname' || name === 'mathit' || name === 'boldsymbol') return { t: 'grp', a: group() };
    if (name === 'text') return { t: 'text', a: group() };
    if (name === 'hl') return { t: 'hl', a: group() };
    return { t: 'sym', c: GREEK[name] || name }; };
  const seq = (end) => { const out = []; while (i < s.length && s[i] !== end) {
      const c = s[i];
      if (c === '\\') out.push(cmd());
      else if (c === '^' || c === '_') { i++; const run = c === '_' && s.slice(i).match(/^[A-Za-z0-9]{2,3}(?![A-Za-z0-9])/); const g = run ? [...run[0]].map(ch => ({ t: 'ch', c: ch })) : group(); if (run) i += run[0].length;   /* V_GS、V_th、C_in：沒加大括號的多字下標當成一組（模型寫式子的習慣） */ const base = out.pop() || { t: 'ch', c: '' }; if (c === '^') { if (base.t === 'sup' || base.t === 'subsup') base.sup = g, base.t = 'subsup'; else out.push({ t: 'sup', base, sup: g }); continue; } if (base.t === 'sup') { out.push({ t: 'subsup', base: base.base, sup: base.sup, sub: g }); continue; } out.push({ t: 'sub', base, sub: g }); continue; }
      else if (c === '{') { i++; out.push({ t: 'grp', a: seq('}') }); i++; }
      else out.push({ t: 'ch', c: s[i++] });
      if (out.length && out[out.length - 1] === undefined) out.pop();
    } return out; };
  return seq(undefined);
}
function measure(g, list, fs, opts) {
  const boxes = list.map(n => box(g, n, fs, opts)); let w = 0, a = fs * 0.72, d = fs * 0.24;
  for (const b of boxes) { w += b.w; a = Math.max(a, b.a); d = Math.max(d, b.d); }
  return { w, a, d, draw: (x, y) => { for (const b of boxes) { b.draw(x, y); x += b.w; } } };
}
function box(g, n, fs, opts) {
  const fontOf = (c) => /[A-Za-z]/.test(c) && !opts.upright ? `italic 400 ${fs}px ${MATHF}` : /[一-鿿]/.test(c) ? `400 ${fs}px ${FONT}` : `400 ${fs}px ${MATHF}`;
  const col = () => opts.color;
  if ((n.t === 'ch' || n.t === 'sym') && /^[⊕⊗⊙⊖]$/.test(n.c)) {   // 圈加、圈乘：很多字型沒有，退回的字型會畫得特別大，直接用線畫
    const r = fs * 0.27, pad = fs * 0.18, c = n.c;
    return { w: 2 * r + 2 * pad, a: fs * 0.62, d: fs * 0.02, draw: (x, y) => { const cx = x + pad + r, cy = y - fs * 0.3; g.save(); g.strokeStyle = col(); g.lineWidth = Math.max(0.6, fs * 0.06); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
      if (c === '⊕') { g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); } else if (c === '⊗') { const k = r * 0.707; g.moveTo(cx - k, cy - k); g.lineTo(cx + k, cy + k); g.moveTo(cx + k, cy - k); g.lineTo(cx - k, cy + k); } else if (c === '⊖') { g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); }
      g.stroke(); if (c === '⊙') { g.fillStyle = col(); g.beginPath(); g.arc(cx, cy, r * 0.22, 0, Math.PI * 2); g.fill(); } g.restore(); } };
  }
  if (n.t === 'ch' || n.t === 'sym') {
    let c = n.c; const op = /^[=+\-<>≤≥≠≈→⇒×·±]$/.test(c) || c === '-'; if (c === '-') c = '−';
    const fn = n.t === 'sym' && /^[a-zA-Z]{2,}$/.test(c); const f = fn ? `400 ${fs}px ${MATHF}` : fontOf(c); g.font = f;
    const ital = !fn && /[A-Za-z]/.test(c) && !opts.upright, pad = op ? fs * 0.18 : fn ? fs * 0.12 : 0;
    const w = g.measureText(c).width + pad * 2 + (ital ? fs * 0.06 : 0);
    return { w, a: fs * 0.72, d: fs * 0.24, draw: (x, y) => { g.font = f; g.fillStyle = col(); g.fillText(c, x + pad, y); } };
  }
  if (n.t === 'text') { const s = n.a.map(x => x.c || '').join(''); g.font = `400 ${fs}px ${FONT}`; const w = g.measureText(s).width; const f = g.font; return { w, a: fs * 0.72, d: fs * 0.24, draw: (x, y) => { g.font = f; g.fillStyle = col(); g.fillText(s, x, y); } }; }
  if (n.t === 'grp') return measure(g, n.a, fs, opts);
  if (n.t === 'hl') return measure(g, n.a, fs, Object.assign({}, opts, { color: opts.accent || '#e8a33d' }));
  if (n.t === 'sup' || n.t === 'sub' || n.t === 'subsup') {
    const b = box(g, n.base, fs, opts), sp = n.sup ? measure(g, n.sup, fs * 0.66, opts) : null, sb = n.sub ? measure(g, n.sub, fs * 0.66, opts) : null;
    const w = b.w + Math.max(sp ? sp.w : 0, sb ? sb.w : 0) + fs * 0.04;
    return { w, a: Math.max(b.a, sp ? fs * 0.42 + sp.a : 0), d: Math.max(b.d, sb ? fs * 0.22 + sb.d : 0), draw: (x, y) => { b.draw(x, y); if (sp) sp.draw(x + b.w + fs * 0.03, y - fs * 0.42); if (sb) sb.draw(x + b.w + fs * 0.03, y + fs * 0.22); } };
  }
  if (n.t === 'frac') {
    const A = measure(g, n.a, fs * 0.82, opts), B = measure(g, n.b, fs * 0.82, opts), w = Math.max(A.w, B.w) + fs * 0.3, axis = fs * 0.3;
    return { w, a: axis + A.a + A.d + fs * 0.1, d: B.a + B.d - axis + fs * 0.1, draw: (x, y) => { A.draw(x + (w - A.w) / 2, y - axis - A.d - fs * 0.08); B.draw(x + (w - B.w) / 2, y - axis + B.a + fs * 0.12); g.fillStyle = col(); g.fillRect(x + fs * 0.08, y - axis - fs * 0.03, w - fs * 0.16, Math.max(1, fs * 0.055)); } };
  }
  if (n.t === 'sqrt') {
    const A = measure(g, n.a, fs, opts), w = A.w + fs * 0.62;
    return { w, a: A.a + fs * 0.14, d: A.d, draw: (x, y) => { g.strokeStyle = col(); g.lineWidth = Math.max(1, fs * 0.055); g.beginPath(); g.moveTo(x, y - fs * 0.2); g.lineTo(x + fs * 0.14, y - fs * 0.26); g.lineTo(x + fs * 0.3, y + A.d * 0.8); g.lineTo(x + fs * 0.5, y - A.a - fs * 0.08); g.lineTo(x + w, y - A.a - fs * 0.08); g.stroke(); A.draw(x + fs * 0.55, y); } };
  }
  if (n.t === 'over') {
    const A = measure(g, n.a, fs, opts);
    return { w: A.w, a: A.a + fs * 0.14, d: A.d, draw: (x, y) => { A.draw(x, y); g.fillStyle = col(); g.fillRect(x + fs * 0.03, y - A.a - fs * 0.07, A.w - fs * 0.04, Math.max(1, fs * 0.05)); } };
  }
  if (n.t === 'acc') {
    const A = measure(g, n.a, fs, opts);
    return { w: A.w, a: A.a + fs * 0.22, d: A.d, draw: (x, y) => { A.draw(x, y); g.font = `400 ${fs * 0.8}px ${MATHF}`; g.fillStyle = col(); g.textAlign = 'center'; g.fillText(n.c, x + A.w / 2 + fs * 0.05, y - A.a + fs * 0.12); g.textAlign = 'left'; } };
  }
  if (n.t === 'vec') {
    const A = measure(g, n.a, fs, opts);
    return { w: A.w, a: A.a + fs * 0.2, d: A.d, draw: (x, y) => { A.draw(x, y); const yy = y - A.a - fs * 0.08; g.strokeStyle = col(); g.lineWidth = Math.max(1, fs * 0.05); g.beginPath(); g.moveTo(x + fs * 0.05, yy); g.lineTo(x + A.w, yy); g.moveTo(x + A.w - fs * 0.15, yy - fs * 0.08); g.lineTo(x + A.w, yy); g.lineTo(x + A.w - fs * 0.15, yy + fs * 0.08); g.stroke(); } };
  }
  return { w: 0, a: 0, d: 0, draw: () => {} };
}
/* 給外部（例如畫面上的單一式子）共用：在 (x,y) 置中畫一條式子，超寬自動縮小 */
export function drawMath(g, src, cx, cy, maxW, fs, color, align = 'center', accent) {
  const nodes = parseMath(String(src)); let m;
  for (let k = 0; k < 12; k++) { m = measure(g, nodes, fs, { color, accent }); if (m.w <= maxW || fs < 1.5) break; fs *= 0.9; }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const x = align === 'left' ? cx : align === 'right' ? cx - m.w : cx - m.w / 2;
  m.draw(x, cy + (m.a - m.d) / 2); g.textBaseline = 'middle'; return m.w;
}

/* SVG path：用瀏覽器自己的 SVG 解析量長度與外框（取樣），結果快取在 item 上 */
const SVGNS = 'http://www.w3.org/2000/svg';
function svgPath(it) {
  const d = String(it.d || ''); if (it._svg && it._svg.d === d) return it._svg.r;
  let r = null; try { const el = document.createElementNS(SVGNS, 'path'); el.setAttribute('d', d); const L = el.getTotalLength(); if (d && isFinite(L) && L > 0) { const b = [Infinity, Infinity, -Infinity, -Infinity];
      for (let j = 0; j <= 80; j++) { const q = el.getPointAtLength(L * j / 80); b[0] = Math.min(b[0], q.x); b[1] = Math.min(b[1], q.y); b[2] = Math.max(b[2], q.x); b[3] = Math.max(b[3], q.y); }
      r = { p: new Path2D(d), L, b }; } } catch (e) { r = null; }
  Object.defineProperty(it, '_svg', { value: { d, r }, enumerable: false, configurable: true, writable: true }); return r;
}
/* ---------- 看板 ---------- */
const STYLES = {
  white: { slab: ['plastic', '#f4f4f2'], paper: '#fbfbf8', ink: '#1c1d20', sub: '#6b6e74' },
  paper: { slab: ['paper', '#f3efe6'], paper: '#f6f1e6', ink: '#24221f', sub: '#7a746a' },
  chalk: { slab: ['darkwood', null], paper: '#253029', ink: '#f2f1ea', sub: '#aab4ac' },
  glass: { slab: ['glass', null], paper: null, ink: '#f6f6f3', sub: '#c9ccd0' },
  dark: { slab: ['matte', '#1c1e22'], paper: '#17191c', ink: '#f3f3f0', sub: '#9da1a8' },
  smoke: { slab: ['plastic', '#1a1c20'], paper: 'rgba(28,30,35,0.0)', ink: '#f4f4f1', sub: '#a7abb3', slabOpacity: 0.88 },
  frost: { slab: ['plastic', '#ffffff'], paper: 'rgba(255,255,255,0.0)', ink: '#15161a', sub: '#62666e', slabOpacity: 0.9 },
};
/* 數位時序圖：模型只給每條訊號每一格的 0/1，或說這條是正反器輸出／邏輯式，引擎依規則算出波形再畫（數學交引擎：Q 何時變、閘輸出，不用模型自己對齊座標）。
   {t:'wave',x,y,wd,ht,edges:'clk',rows:[{id:'clk',name:'CLK',v:'01010101'},{id:'d',name:'D',v:'00111001'},{id:'q',name:'Q',ff:'d',d:'d',clk:'clk'},{id:'y',name:'Y',expr:'a&!b'}]}
   正反器在時脈上升緣（edge:'fall' 下降緣）取樣「緣之前那一格」的輸入；ff:'t' 用 t、ff:'jk' 用 j、k；q0 起始值。展開成一般的字與線，id 照樣可以 tint、step */
function waveCalc(rows) {
  const val = {}, N = Math.max(1, ...rows.map(r => String(r.v || '').length)); const bit = (c) => c === '1' || c === 'H' || c === 'h' ? 1 : 0;
  const get = (id) => val[String(id).toLowerCase()];
  const evalExpr = (ex, t) => { const src = String(ex).replace(/([A-Za-z_][A-Za-z0-9_]*)'/g, '!$1').replace(/[A-Za-z_][A-Za-z0-9_]*/g, (m) => { const v = get(m); return v ? String(v[t] || 0) : '0'; }).replace(/[·*]/g, '&').replace(/\+/g, '|').replace(/[¬~]/g, '!').replace(/[^01&|^!() ]/g, '');
    try { return (+Function('"use strict";return +(' + src + ')')()) & 1; } catch (e) { return 0; } };
  for (let pass = 0; pass < 3; pass++) for (const r of rows) { const id = String(r.id || r.name || '').toLowerCase(); if (!id) continue;
    if (r.v != null) { val[id] = Array.from({ length: N }, (_, t) => bit(String(r.v)[t] != null ? String(r.v)[t] : String(r.v).slice(-1))); continue; }
    if (r.expr) { val[id] = Array.from({ length: N }, (_, t) => evalExpr(r.expr, t)); continue; }
    if (r.ff) { const c = get(r.clk || 'clk'); if (!c) continue; const fall = r.edge === 'fall'; let q = +r.q0 || 0; const out = [];
      for (let t = 0; t < N; t++) { if (t > 0 && (fall ? c[t - 1] === 1 && c[t] === 0 : c[t - 1] === 0 && c[t] === 1)) { const at = (k) => { const v = get(k); return v ? v[t - 1] || 0 : 0; };
          const ty = String(r.ff).toLowerCase(); if (ty === 't') q = at(r.t || 't') ? 1 - q : q; else if (ty === 'jk') { const j = at(r.j || 'j'), k = at(r.k || 'k'); q = j && k ? 1 - q : j ? 1 : k ? 0 : q; } else q = at(r.d || 'd'); }
        out.push(q); } val[id] = out; } }
  return { val, N };
}
function expandWave(items) {
  if (!Array.isArray(items) || !items.some(it => it && it.t === 'wave')) return items;
  const out = []; for (const it of items) { if (!it || it.t !== 'wave') { out.push(it); continue; }
    const st0 = out.length; const rows = Array.isArray(it.rows) ? it.rows : []; const { val, N } = waveCalc(rows); const x = num(it.x, 8), y = num(it.y, 10), wd = num(it.wd, 86), ht = num(it.ht, 12 * rows.length), lw = num(it.lw, 12), rh = ht / Math.max(1, rows.length), sw = (wd - lw) / N, s = it.s != null ? +it.s : Math.min(7, rh * 0.5);
    rows.forEach((r, i) => { const id = String(r.id || r.name || ('r' + i)).toLowerCase(), v = val[id] || [], hi = y + rh * i + rh * 0.18, lo = y + rh * i + rh * 0.78, k = r.k != null ? r.k : it.k;
      out.push(Object.assign({ t: 'text', text: String(r.name || r.id || ''), x: x, y: (hi + lo) / 2, s, align: 'left' }, k != null ? { k } : {}, r.color ? { color: r.color } : {}));
      const pts = []; let px = x + lw; for (let t = 0; t < N; t++) { const yy = v[t] ? hi : lo; if (t === 0) pts.push([px, yy]); else if (v[t] !== v[t - 1]) pts.push([px, v[t - 1] ? hi : lo], [px, yy]); px += sw; } pts.push([px, v[N - 1] ? hi : lo]);
      out.push(Object.assign({ t: 'line', id: String(r.id || r.name || ('r' + i)), pts }, k != null ? { k } : {}, r.color ? { color: r.color } : {})); });
    if (it.edges) { const c = val[String(it.edges).toLowerCase()] || []; let n = 0; for (let t = 1; t < N; t++) if (it.fall ? c[t - 1] === 1 && c[t] === 0 : c[t - 1] === 0 && c[t] === 1) { n++; const ex = x + lw + sw * t; out.push(Object.assign({ t: 'line', id: 'e' + n, dash: true, color: 'accent', pts: [[ex, y], [ex, y + ht]] }, it.ek != null ? { k: it.ek } : it.k != null ? { k: it.k } : {})); } }
    if (it.id != null) for (let j = st0; j < out.length; j++) if (out[j].ref == null) out[j].ref = String(it.id); }   // tint 整張時序圖（寫 wave 的 id）：展開後的每條線、名字一起變色
  return out;
}
export function buildBoard(s, accent) {
  if (s && Array.isArray(s.items) && s.items.some(it => it && it.t === 'wave')) s = Object.assign({}, s, { items: expandWave(s.items) });
  const st = STYLES[s.style] || STYLES.white;
  let [w, h] = Array.isArray(s.size) ? s.size.map(Number) : [0.8, 0.5];
  /* 內容比板子高（模型常把 y 當成 0~100 來排）：板子長高到裝得下，而不是把內容擠扁、推亂 */
  { const ext = contentBottom(Array.isArray(s.items) ? s.items : []); if (ext > 100 * h / w + 1) h = Math.min(w * 1.35, w * (ext + 4) / 100); }
  /* 先試排一次（避開重疊後的位置）：後面步驟的字、表格被推到下面時，板子先長高，不要等到放不下才叫模型重寫 */
  let crop = null, huL = 0;
  try { const items = Array.isArray(s.items) ? s.items : [], tmp = { items, hu: 135 }, g = document.createElement('canvas').getContext('2d'); fitOnce(tmp, g, 1);
    let bot = 0; for (const f of tmp.fit) if (f && f.b) bot = Math.max(bot, f.b[3]); if (bot > 100 * h / w - 2) h = Math.min(w * 1.35, Math.max(h, w * (bot + 4) / 100));
    /* 內容只用到板子的一小塊（大板子上畫一個小電路）：板子裁到內容大小，內容在空間裡一樣大、板子變小，鏡頭框得更近，圖就變大。座標照舊（只在畫的時候換算） */
    const hu = 100 * h / w, tmp2 = { items, hu }; fitOnce(tmp2, g, 1); const bb = [Infinity, Infinity, -Infinity, -Infinity], P = (x, y) => { if (isFinite(x) && isFinite(y)) { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); } };
    items.forEach((it, i) => { if (!it || typeof it !== 'object') return; const f = tmp2.fit[i]; if (f && f.b) { P(f.b[0], f.b[1]); P(f.b[2], f.b[3]); if (f.sym && it.text) { const S = f.b[2] - f.b[0], L = String(it.text).length * 0.3; P(f.b[0] - S * L, f.b[1] - S * 0.25); P(f.b[2] + S * L, f.b[1] - S * 0.25); } }
      if (Array.isArray(it.pts)) for (const q of it.pts) if (Array.isArray(q)) P(+q[0], +q[1]);
      if (it.t === 'circle' || it.t === 'dot') { const r = +it.r || (it.t === 'dot' ? 1 : 5); P(+it.x - r, +it.y - r); P(+it.x + r, +it.y + r); }
      if (Array.isArray(it.box)) { P(+it.box[0], +it.box[1]); P(+it.box[0] + +it.box[2], +it.box[1] + +it.box[3]); }
      if (it.t === 'text' && f && f.lines) { P(f.x, f.y - f.fs); P(f.x, f.y + f.fs * 1.3 * f.lines.length); } });
    if (!s.nocrop && isFinite(bb[0])) { const m = 5, x0 = Math.max(0, bb[0] - m), x1 = Math.min(100, bb[2] + m), y0 = Math.max(0, bb[1] - m), y1 = Math.min(hu, bb[3] + m), cw = x1 - x0, chh = y1 - y0;
      if (cw > 20 && chh > 10 && (cw < 80 || chh < hu * 0.8)) { crop = { x0, y0, s: 100 / cw }; huL = hu; const w2 = w * cw / 100; h = w2 * chh / cw; w = w2; } } } catch (e) { crop = null; }
  const root = new T.Group(); const mats = [];
  const slabMat = makeMaterial(st.slab[0], st.slab[1]); mats.push(slabMat); if (st.slabOpacity) { slabMat.transparent = true; slabMat.opacity = st.slabOpacity; slabMat.userData.op0 = st.slabOpacity; slabMat.roughness = 0.25; }
  const t = s.style === 'glass' ? 0.006 : 0.014;
  const slab = new T.Mesh(roundedBox(w, h, t, Math.min(w, h) * 0.02), slabMat); slab.castShadow = slab.receiveShadow = true; root.add(slab);
  const res = 1; const cw = 1024, ch = Math.round(1024 * h / w);
  const cv = document.createElement('canvas'); cv.width = cw * res; cv.height = ch * res;
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const face = new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, metalness: 0, emissive: new T.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: new T.Color(st.ink).getHSL({}).l > 0.5 ? 0.95 : 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  mats.push(face);
  const plane = new T.Mesh(new T.PlaneGeometry(w * 0.985, h * 0.985), face); plane.position.z = t / 2 + 0.0008; plane.receiveShadow = true; root.add(plane);
  // 原點在底邊中心：把板子往上抬半個高度
  slab.position.y = h / 2; plane.position.y = h / 2;
  const B = { crop, root, mats, w, h, cv, tex, face, st, items: Array.isArray(s.items) ? s.items : [], stepTo: s.step != null ? +s.step : (Array.isArray(s.items) && s.items.some(it => it && +it.k > 0) ? 0 : Infinity), reveal: new Map(), hl: new Set(), accent, dirty: true, units: 100 / w, hu: crop ? huL : 100 * h / w, time: 0 };
  B.redraw = (now) => drawBoard(B, now);
  return B;
}
/* 所有內容最低到看板座標多少（y 往下）：字、式子算到字底，線、點、方框、表格、圖示都算 */
function contentBottom(items) {
  let m = 0; const Y = (v) => { v = +v; if (isFinite(v)) m = Math.max(m, v); };
  for (const it of items) { if (!it || typeof it !== 'object') continue; const sz = it.s != null ? +it.s : 6;
    if (it.t === 'text' || it.t === 'math') Y(num(it.y, 10) + sz * 0.7 * String(it.text || it.tex || '').split('\n').length);
    else if (it.t === 'icon') Y(num(it.y, 20) + (it.s != null ? +it.s : 14) / 2);
    else if (it.t === 'hanzi') Y(num(it.y, 30) + (it.s != null ? +it.s : 30) / 2);
    else if (it.t === 'sym') Y(num(it.y, 30) + (it.s != null ? +it.s : 14) / 2 + 3);
    else if (it.t === 'rect') Y(num(it.y, 0) + +(it.ht || it.height || 10));
    else if (it.t === 'svg') { const P = svgPath(it); if (P) Y(num(it.y, 0) + P.b[3] * (it.sc != null ? +it.sc : 1)); }   // 自畫圖形（盾徽、器官輪廓）也算：超出就長高，不要各自縮放（縮了大的、沒縮小的，圖就拆散了）
    else if (it.t === 'table') Y(num(it.y, 10) + (+it.rh || sz * 1.6) * ((it.rows || []).length));
    else if (it.t === 'dot') Y(num(it.y, 0) + (+it.r || 1));
    if (Array.isArray(it.pts)) for (const p of it.pts) if (Array.isArray(p)) Y(p[1]);
    if (Array.isArray(it.box)) Y(+it.box[1] + +it.box[3]); }
  return m;
}
/* 排版：每個字、式子、圖示先量出外框，超出看板就縮小或換行並推回板內；互相壓到就往下移（框住字的方框不算重疊） */
function fitBoard(B, g) {
  const key = B.items.length + ':' + JSON.stringify(B.items).length + ':' + (B.peers || []).filter(X => (X._lay || 0) < (B._lay || 0)).length; if (B._fitKey === key) return; B._fitKey = key; B._jn = null;
  /* 放不下時整體等比例縮小再排一次（最多縮到四成）：字小一點總比疊在一起或叫模型重寫好 */
  for (let k = 1; k > 0.38; k *= 0.86) { B.warn = null; fitOnce(B, g, k); if (!B.warn) return; }
  /* 還是疊在一起：照模型寫的上下順序一行一行往下排（不管原本的 y），再不行才縮小 */
  /* 有線、點、箭頭、圖形的看板是一張圖：字的位置跟圖綁在一起，不能改成一行一行排，只能縮小 */
  if (B.items.some(it => it && /^(line|dot|arrow|curve|plot|svg|circle|arc|poly|path)$/.test(it.t))) return;
  for (let k = 1; k > 0.3; k *= 0.86) { B.warn = null; fitOnce(B, g, k, true); if (!B.warn) return; }
}
/* 找電路符號的排版：先找自己這塊看板，再找同一張圖的其他圖層（底圖畫閘、上面一層畫導線） */
function symFit(B, sid, g) { for (const X of [B, ...(B.peers || [])]) { if (!X || !X.items) continue; if (X !== B && g && (!X.fit || !X.fit.length)) fitBoard(X, g); const j = X.items.findIndex(x => x && String(x.id) === sid); if (j >= 0 && X.fit && X.fit[j]) return X.fit[j]; } return null; }
function fitOnce(B, g, K, stack = false) {
  const W = 100, H = B.hu, M = 2, boxes = []; B.fit = []; B._svgG = null; let yc = M; if (!B._sdyDone) { B.sdy = 0; B._need = 0; }
  /* 電路符號是一整張圖的骨架，不會被推動：先佔位（含上方名字），前面寫的字碰到它就讓開（上面有空間先往上） */
  for (const it of B.items) if (it && it.t === 'sym' && SYMS[String(it.sym || '').toLowerCase()]) { const S = (it.s != null ? +it.s : 14) * K, x = it.x != null ? +it.x : 50, y = (it.y != null ? +it.y : 30) + (B.sdy || 0), top = SYMS[String(it.sym).toLowerCase()].txt ? Math.max(4, S / 4) : 0; const bx = [x - S / 2, y - S / 2 - top, x + S / 2, y + S / 2]; bx.sym = 1; boxes.push(bx); }
  /* 前面幾步已經畫好的線（時間軸、曲線、箭頭）：後面才出現的字、表格不可以蓋在上面 */
  /* 同一張圖的下層圖層（之前幾段畫的）：上面才寫的字、圖示不可以壓在下層的字、圖示、方框字上（肺靜脈標籤壓到肺的圖示） */
  for (const X of (B.peers || [])) { if (!X || X === B || (X._lay || 0) >= (B._lay || 0)) continue; if (!X.fit || !X.fit.length) fitBoard(X, g);
    (X.fit || []).forEach((q, j) => { if (!q || !q.b || q.sym) return; const it = X.items[j] || {}; if (q.box) { if (it.text) { const tw = (q.ww || 0) / 2 * 0.9, th = (q.fs || 4) * 0.65, cx = q.x + q.ww / 2, cy = q.y + q.hh / 2; boxes.push([cx - tw, cy - th, cx + tw, cy + th]); } return; } boxes.push(q.b.slice()); }); }
  const segs = []; for (const it of B.items) if (it && it.t === 'circle' && isFinite(+it.r) && +it.r > 6) { const cx = +it.x || 0, cy = +it.y || 0, r = +it.r; for (let j = 0; j < 24; j++) { const a0 = j / 24 * Math.PI * 2, a1 = (j + 1) / 24 * Math.PI * 2; segs.push({ k: +it.k || 0, a: [cx + r * Math.cos(a0), cy + r * Math.sin(a0)], b: [cx + r * Math.cos(a1), cy + r * Math.sin(a1)] }); } }   // 大圓（五度圈、時鐘、軌道）也算畫好的線
  for (const it of B.items) if (it && Array.isArray(it.pts)) for (let j = 1; j < it.pts.length; j++) { const a = it.pts[j - 1], b = it.pts[j]; if (Array.isArray(a) && Array.isArray(b)) segs.push({ k: +it.k || 0, a: [+a[0], +a[1]], b: [+b[0], +b[1]] }); }
  const segHit = (bx, k) => segs.find(q => { if (q.k >= k) return false; const [x0, y0, x1, y1] = bx; for (let t = 0; t <= 1.0001; t += 0.05) { const x = q.a[0] + (q.b[0] - q.a[0]) * t, y = q.a[1] + (q.b[1] - q.a[1]) * t; if (x > x0 - 0.3 && x < x1 + 0.3 && y > y0 - 0.3 && y < y1 + 0.3) return true; } return false; });
  const mw = (txt, fs, b) => { g.font = `${b ? 700 : 400} ${fs}px ${FONT}`; return g.measureText(txt).width; };
  B.items.forEach((it, i) => {
    if (!it || typeof it !== 'object') return; const sz = (it.s != null ? +it.s : 6) * K; let f = null;
    if (it.t === 'text') {
      let fs = sz, lines = String(it.text || '').split('\n'); const wid = () => Math.max(...lines.map(l => mw(l, fs, it.b)));
      /* 字寫在方框裡（中心點落在前面畫的方框內）：方框就是它的邊界，字不可以超出方框 */
      const tx0 = num(it.x, 50), ty0 = num(it.y, 10); let LW = W - 2 * M;
      for (let j = 0; j < i; j++) { const q = B.fit[j]; if (q && q.box && !q.sym && q.ww && tx0 > q.b[0] && tx0 < q.b[2] && ty0 > q.b[1] && ty0 < q.b[3]) LW = Math.min(LW, (q.b[2] - q.b[0]) * 0.94); }
      while (wid() > LW && fs > sz * 0.7) fs *= 0.93;
      if (wid() > LW) { const out = []; for (const l of lines) { let cur = ''; for (const ch of l) { if (mw(cur + ch, fs, it.b) > LW && cur) { out.push(cur); cur = ch; } else cur += ch; } out.push(cur); } lines = out; }
      const w = wid(), h = fs * 1.3 * lines.length, al = it.align || 'center'; let x = num(it.x, 50), y = num(it.y, 10);
      let x0 = al === 'left' ? x : al === 'right' ? x - w : x - w / 2; const sh = Math.max(M - x0, 0) - Math.max(x0 + w - (W - M), 0); x += sh; x0 += sh;
      let y0 = y - fs * 0.65; const sv = Math.max(M - y0, 0) - Math.max(y0 + h - (H - M), 0); y += sv; y0 += sv;
      f = { x, y, fs, lines, b: [x0, y0, x0 + w, y0 + h] };
    } else if (it.t === 'math') {
      let fs = sz; const nodes = parseMath(String(it.tex || it.text || '')); let m; const maxw = Math.min(+it.maxw || 96, W - 2 * M);
      for (let k = 0; k < 14; k++) { m = measure(g, nodes, fs, { color: '#000' }); if (m.w <= maxw || fs < 1.5) break; fs *= 0.9; }
      const al = it.align || 'center'; let x = num(it.x, 50), y = num(it.y, 10); let x0 = al === 'left' ? x : al === 'right' ? x - m.w : x - m.w / 2;
      const sh = Math.max(M - x0, 0) - Math.max(x0 + m.w - (W - M), 0); x += sh; x0 += sh; const hh = m.a + m.d; let y0 = y - hh / 2;
      const sv = Math.max(M - y0, 0) - Math.max(y0 + hh - (H - M), 0); y += sv; y0 += sv;
      f = { x, y, fs, b: [x0, y0, x0 + m.w, y0 + hh] };
    } else if (it.t === 'icon') {
      let S = (it.s != null ? +it.s : 14) * K; S = Math.min(S, W - 2 * M, H - 2 * M); let x = Math.max(M + S / 2, Math.min(W - M - S / 2, num(it.x, 50))), y = Math.max(M + S / 2, Math.min(H - M - S / 2, num(it.y, 20)));
      f = { x, y, S, b: [x - S / 2, y - S / 2, x + S / 2, y + S / 2] };
    } else if (it.t === 'sym') {   // 電路符號：s 是符號邊長（看板座標），rot 0/90/180/270，flip 左右鏡射
      const k = String(it.sym || it.k2 || it.name || '').toLowerCase(); const S = (it.s != null ? +it.s : 14) * K, x = it.x != null ? +it.x : 50, y = (it.y != null ? +it.y : 30) + (B.sdy || 0);
      f = SYMS[k] ? { sym: k, x, y, u: S / 20, rot: ((+it.rot || 0) % 360 + 360) % 360, flip: !!it.flip, b: [x - S / 2, y - S / 2, x + S / 2, y + S / 2], box: 1 } : null;
      if (f && (it.text != null || SYMS[k].txt)) f.fs = Math.max(4, S / 20 * 5);   // 符號旁的名字也要看得清楚：鏡頭距離照它算
      if (!f && !B._symErr) { B._symErr = 1; B.err = '看板電路符號「' + k + '」沒有，可用：' + Object.keys(SYMS).join(' '); }
    } else if (it.t === 'hanzi') {   // 一個或幾個字並排，s 是每個字的邊長
      const n = Math.max(1, [...String(it.text || it.ch || '')].length); let S = (it.s != null ? +it.s : 30) * K; S = Math.min(S, (W - 2 * M) / n, H - 2 * M);
      const x = Math.max(M + S * n / 2, Math.min(W - M - S * n / 2, it.x != null ? +it.x : 50)), y = Math.max(M + S / 2, Math.min(H - M - S / 2, it.y != null ? +it.y : 30));
      f = { x, y, S, n, b: [x - S * n / 2, y - S / 2, x + S * n / 2, y + S / 2] };
    } else if (it.t === 'svg') {
      /* 所有自畫圖形是同一張圖（盾＋盾上的獅子、輪廓＋裡面的器官）：放不下時整組用同一個縮放與平移，不各自縮、各自推，否則上下層就錯開了 */
      if (!B._svgG || B._svgG.k !== K || B._svgG.H !== H) { const u = [Infinity, Infinity, -Infinity, -Infinity];
        for (const q of B.items) if (q && q.t === 'svg') { const Q = svgPath(q); if (!Q) continue; const s0 = (q.sc != null ? +q.sc : 1) * K, qx = num(q.x, 0), qy = num(q.y, 0); u[0] = Math.min(u[0], qx + Q.b[0] * s0); u[1] = Math.min(u[1], qy + Q.b[1] * s0); u[2] = Math.max(u[2], qx + Q.b[2] * s0); u[3] = Math.max(u[3], qy + Q.b[3] * s0); }
        const k = Math.min(1, (W - 2 * M) / Math.max(u[2] - u[0], 1e-6), (H - 2 * M) / Math.max(u[3] - u[1], 1e-6)), w0 = u[0] * k, h0 = u[1] * k, w1 = u[2] * k, h1 = u[3] * k;
        B._svgG = { k: K, H, f: k, dx: Math.max(M - w0, 0) - Math.max(w1 - (W - M), 0), dy: Math.max(M - h0, 0) - Math.max(h1 - (H - M), 0) }; }
      const P = svgPath(it); if (P) { const G = B._svgG, sc = (it.sc != null ? +it.sc : 1) * K * G.f, x = num(it.x, 0) * G.f + G.dx, y = num(it.y, 0) * G.f + G.dy;
        f = { x, y, sc, b: [x + P.b[0] * sc, y + P.b[1] * sc, x + P.b[2] * sc, y + P.b[3] * sc], box: 1 }; }   // 自畫圖形用絕對座標、本來就會互相疊（盾上的圖案、輪廓裡的器官）：不推它，也不擋別的字（跟方框一樣當底圖）
    } else if (it.t === 'rect') {
      let ww = Math.min(+(it.wd || it.width || 20), W - 2 * M), hh = Math.min(+(it.ht || it.height || 10), H - 2 * M); let x = Math.max(M, Math.min(W - M - ww, num(it.x, 0))), y = Math.max(M, Math.min(H - M - hh, num(it.y, 0)));
      let fs = sz; if (it.text) while (mw(String(it.text), fs, it.b) > ww * 0.92 && fs > 1.5) fs *= 0.92;
      f = { x, y, ww, hh, fs, box: 1, b: [x, y, x + ww, y + hh] };
    } else if (it.t === 'table') {
      /* 欄寬：模型給 cw 用 cw，給整張表寬 wd 就平分，都沒給就照最長的格子 */
      const rows = it.rows || [], n = Math.max(1, ...rows.map(r => r.length)); let fs = sz;
      let cw = +it.cw || (+it.wd || +it.width ? (+it.wd || +it.width) / n : Math.max(12, ...rows.flat().map(c => mw(String(c), fs, 1) / 0.85))); if (cw * n > W - 2 * M) cw = (W - 2 * M) / n;
      rows.forEach(r => r.forEach(c => { while (mw(String(c), fs) > cw * 0.94 && fs > 1.5) fs *= 0.92; }));
      const rh = +it.rh || fs * 1.6; let x = Math.max(M, Math.min(W - M - cw * n, num(it.x, 10))), y = Math.max(M, Math.min(H - M - rh * rows.length, num(it.y, 10)));
      f = { x, y, cw, rh, fs, b: [x, y, x + cw * n, y + rh * rows.length] };
    }
    if (!f) return; B.fit[i] = f;
    if (stack && !f.box) { const dy = yc - f.b[1]; f.y += dy; f.b = [f.b[0], f.b[1] + dy, f.b[2], f.b[3] + dy]; yc = f.b[3] + 1.2; if (f.b[3] > H - M + 0.01) B.warn = B.warn || '看板內容太多放不下，請把看板加大或內容減少'; }
    if (f.box) { if (f.sym) return; if (it.text) { const tw = mw(String(it.text), f.fs, it.b) / 2, th = f.fs * 0.65, cx = f.x + f.ww / 2, cy = f.y + f.hh / 2; boxes.push([cx - tw, cy - th, cx + tw, cy + th]); } return; }
    // 跟前面的字、式子、圖示（含方框裡的字）壓到就往下移；方框本身是容器，不算
    for (let tries = 0; tries < 12; tries++) {
      const hit = boxes.find(o => { const ix = Math.min(o[2], f.b[2]) - Math.max(o[0], f.b[0]), iy = Math.min(o[3], f.b[3]) - Math.max(o[1], f.b[1]); if (ix <= 0.3 || iy <= 0.3) return false; return true; });
      const sg = !hit && (+it.k || 0) > 0 && (it.t === 'table' || it.t === 'text') ? segHit(f.b, +it.k) : null;
      if (!hit && !sg) break;
      if (hit && hit.sym) { const up = hit[1] - 1.2 - f.b[3], nb = [f.b[0], f.b[1] + up, f.b[2], f.b[3] + up]; if (nb[1] >= M - 0.01 && !boxes.some(o => o !== hit && Math.min(o[2], nb[2]) - Math.max(o[0], nb[0]) > 0.3 && Math.min(o[3], nb[3]) - Math.max(o[1], nb[1]) > 0.3)) { f.y += up; f.b = nb; continue; } if (f.b[1] < hit[1] && !B._sdyDone) B._need = Math.max(B._need || 0, f.b[3] + 1.2 - hit[1]); }
      const dy = hit ? hit[3] + 1.2 - f.b[1] : Math.max(sg.a[1], sg.b[1]) + 2 - f.b[1]; if (f.b[3] + dy > H - M) { B.warn = '看板「' + (it.id || it.t) + '」跟其他內容重疊又放不下，請把看板加大或內容減少'; break; }
      f.y += dy; f.b = [f.b[0], f.b[1] + dy, f.b[2], f.b[3] + dy];
    }
    boxes.push(f.b);
  });
  /* 標題這類字寫在電路上方卻壓到電路、上面又沒空間：整個電路（符號和導線座標）往下移，再排一次 */
  if (B._need > 0 && !B._sdyDone) { B.sdy = (B.sdy || 0) + B._need; B._need = 0; B._sdyDone = true; fitOnce(B, g, K, stack); B._sdyDone = false; }
}
/* 字和線的顏色要跟它底下的顏色有對比：模型在深色看板上鋪了一塊淺色底（牌面、紙），上面的字就改用深色，反過來也一樣 */
const lum = (c) => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || '').trim()); if (!m) return null; let h = m[1]; if (h.length === 3) h = [...h].map(x => x + x).join(''); const v = [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16) / 255).map(x => x <= 0.04 ? x / 12.9 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
function inkOn(B, i, ink) {
  const it = B.items[i], f = B.fit && B.fit[i]; let cx, cy; if (f && f.b) { cx = (f.b[0] + f.b[2]) / 2; cy = (f.b[1] + f.b[3]) / 2; } else if (f && isFinite(f.x)) { cx = f.x; cy = f.y; } else if (it && it.x != null) { cx = +it.x; cy = +it.y; } else return ink;
  let bg = null; for (let j = i - 1; j >= 0; j--) { const q = B.items[j]; if (!q || !q.fill || (+q.k || 0) > B.stepTo) continue; const L = lum(q.fill); if (L == null) continue;
    const qx = +q.x || 0, qy = +q.y || 0; let inside = false; if (q.t === 'rect') { const w = +(q.wd || q.w || 0), h = +(q.ht || q.h || 0); inside = cx >= qx && cx <= qx + w && cy >= qy && cy <= qy + h; } else if (q.t === 'circle') inside = Math.hypot(cx - qx, cy - qy) <= (+q.r || 5);
    if (inside) { bg = L; break; } }
  if (bg == null) return ink; const li = lum(ink); if (li == null) return ink; if (Math.abs(bg - li) > 0.3) return ink; return bg > 0.35 ? '#15161a' : '#f3f3f0';
}
function drawBoard(B, now) {
  const g = B.cv.getContext('2d'), k = B.cv.width / 100, st = B.st;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, B.cv.width, B.cv.height);
  if (st.paper && !B.layer && !/0\.0\)$/.test(st.paper)) { g.fillStyle = st.paper; g.fillRect(0, 0, B.cv.width, B.cv.height); }
  g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round';
  if (B.crop) g.transform(B.crop.s, 0, 0, B.crop.s, -B.crop.x0 * B.crop.s, -B.crop.y0 * B.crop.s);
  fitBoard(B, g);
  let anim = false; B.wq = [];
  B.items.forEach((it, i) => {
    if (!it || typeof it !== 'object') return;
    const step = it.k == null ? 0 : +it.k; if (step > B.stepTo) return;
    if (!B.reveal.has(i)) B.reveal.set(i, now);
    const p = Math.min(1, (now - B.reveal.get(i)) / (it.t === 'text' || it.t === 'math' ? 0.45 : it.t === 'icon' || it.t === 'svg' ? 1.4 : 0.7)); if (p < 1) anim = true;
    const hl = B.hl.has(String(it.id)) || (it.ref != null && B.hl.has(String(it.ref)));
    const ink = hl || it.color === 'accent' ? B.accent : it.color === 'sub' ? inkOn(B, i, st.sub) : (it.color && /^#/.test(it.color) ? it.color : inkOn(B, i, st.ink));
    // 有厚度與陰影：先畫一層柔和的影子，再畫本體
    g.save(); g.globalAlpha = p; g.shadowColor = 'rgba(0,0,0,0.22)'; g.shadowBlur = 0.8; g.shadowOffsetX = 0.25; g.shadowOffsetY = 0.35;
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = it.w != null ? +it.w : 0.7;
    const sz = it.s != null ? +it.s : 6;
    const pts = Array.isArray(it.pts) ? it.pts : null;
    const partial = (arr) => { const n = arr.length; if (n < 2) return arr; let L = 0; const seg = []; for (let j = 1; j < n; j++) { const d = Math.hypot(arr[j][0] - arr[j - 1][0], arr[j][1] - arr[j - 1][1]); seg.push(d); L += d; } let left = L * p; const out = [arr[0]]; for (let j = 1; j < n; j++) { if (left >= seg[j - 1]) { out.push(arr[j]); left -= seg[j - 1]; } else { const f = left / seg[j - 1]; out.push([arr[j - 1][0] + (arr[j][0] - arr[j - 1][0]) * f, arr[j - 1][1] + (arr[j][1] - arr[j - 1][1]) * f]); break; } } return out; };
    switch (it.t) {
      case 'text': { const F = B.fit[i]; g.font = `${it.b ? 700 : 400} ${F.fs}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = it.align || 'center'; F.lines.forEach((ln, j) => g.fillText(ln, F.x, F.y + j * F.fs * 1.3)); break; }
      case 'math': { const F = B.fit[i]; g.globalAlpha = p; drawMath(g, it.tex || it.text || '', F.x, F.y, 999, F.fs, ink, it.align || 'center', B.accent); break; }
      case 'line': case 'path': case 'arrow': { if (!pts) break; const q = partial(pts); g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let j = 1; j < q.length; j++) g.lineTo(q[j][0], q[j][1]); if (it.dash) g.setLineDash([2, 1.5]); if (it.close && p >= 1) g.closePath(); if (it.fill && p >= 1) { g.globalAlpha = p * 0.18; g.fill(); g.globalAlpha = p; } g.stroke();
        if (it.t === 'arrow' && q.length >= 2 && p > 0.85) { const a = q[q.length - 1], b = q[q.length - 2], ang = Math.atan2(a[1] - b[1], a[0] - b[0]), L = Math.max(2, g.lineWidth * 3.5); g.setLineDash([]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] - L * Math.cos(ang - 0.42), a[1] - L * Math.sin(ang - 0.42)); g.lineTo(a[0] - L * Math.cos(ang + 0.42), a[1] - L * Math.sin(ang + 0.42)); g.closePath(); g.fill(); }
        break; }
      case 'rect': { const F = B.fit[i], x = F.x, y = F.y, ww = F.ww, hh = F.hh; const r = it.r != null ? +it.r : 1.2; g.beginPath(); g.roundRect(x, y, ww, hh, r); if (it.fill) { g.globalAlpha = p * (it.fill === true ? 0.16 : 1); g.fillStyle = it.fill === true ? ink : it.fill; g.fill(); g.globalAlpha = p; } g.stroke(); if (it.text) { g.fillStyle = it.fill && it.fill !== true ? contrastInk(it.fill, ink) : ink; g.font = `${it.b ? 700 : 400} ${F.fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.text, x + ww / 2, y + hh / 2); } break; }
      case 'circle': { g.beginPath(); g.arc(+it.x, +it.y, +it.r || 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); if (it.fill && p >= 1) { g.globalAlpha = 0.16; g.fill(); g.globalAlpha = 1; } g.stroke(); if (it.text) { g.font = `${sz}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.text, +it.x, +it.y); } break; }
      case 'dot': { g.beginPath(); g.arc(+it.x, +it.y, +it.r || 1, 0, 7); g.fill(); break; }
      case 'plot': { /* 函數圖：fn 用 x，範圍 xr、yr，畫在框 box=[x,y,w,h] */
        const [bx, by, bw, bh] = (it.box || [10, 10, 80, B.hu - 20]).map(Number), [x0, x1] = it.xr || [-5, 5], [y0, y1] = it.yr || [-5, 5];
        g.lineWidth = 0.35; g.strokeStyle = st.sub; g.beginPath(); const X = (x) => bx + (x - x0) / (x1 - x0) * bw, Y = (y) => by + bh - (y - y0) / (y1 - y0) * bh;
        if (x0 < 0 && x1 > 0) { g.moveTo(X(0), by); g.lineTo(X(0), by + bh); } if (y0 < 0 && y1 > 0) { g.moveTo(bx, Y(0)); g.lineTo(bx + bw, Y(0)); } g.stroke();
        let f; try { f = compileExpr(it.fn || 'x', ['x']); } catch (e) { B.err = '看板圖「' + (it.id || it.fn) + '」：' + e.message; break; }
        g.strokeStyle = ink; g.lineWidth = it.w != null ? +it.w : 0.8; g.beginPath(); let on = false; const N = 200;
        for (let j = 0; j <= N * p; j++) { const x = x0 + (x1 - x0) * j / N; let y; try { y = +f(x); } catch (e) { y = NaN; } if (!isFinite(y) || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) { on = false; continue; } const yy = Math.max(by, Math.min(by + bh, Y(y))); if (!on) { g.moveTo(X(x), yy); on = true; } else g.lineTo(X(x), yy); }
        g.stroke(); break; }
      case 'table': { /* 表格：rows=[[...],[...]]，第一列當標題 */
        const F = B.fit[i], rows = it.rows || [], x = F.x, y = F.y, cw2 = F.cw, rh = F.rh, fz = F.fs; g.font = `400 ${fz}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        rows.forEach((r, ri) => { if (ri / rows.length > p) return; r.forEach((c, ci) => { g.font = `${ri === 0 ? 700 : 400} ${fz}px ${FONT}`; g.fillStyle = (it.hl || []).some(h => h[0] === ri && h[1] === ci) ? B.accent : ink; g.fillText(String(c), x + ci * cw2 + cw2 / 2, y + ri * rh + rh / 2); }); if (ri === 0) { g.lineWidth = 0.35; g.beginPath(); g.moveTo(x, y + rh); g.lineTo(x + r.length * cw2, y + rh); g.stroke(); } });
        break; }
      case 'svg': { /* 任意向量圖形：SVG path d（看板座標，x/y 是位移、sc 是縮放），一筆一筆描出來，fill 才在描完後填色 */
        const P = svgPath(it); if (!P) { if (!B._svgErr) { B._svgErr = 1; B.err = '看板圖形「' + (it.id || 'svg') + '」的 d 看不懂（要 SVG path，例 "M10 10 L30 10 A5 5 0 0 1 30 20 Z"）'; } break; }
        const F = B.fit[i]; g.save(); g.translate(F.x, F.y); g.scale(F.sc, F.sc); g.shadowColor = 'transparent'; g.lineWidth = (it.w != null ? +it.w : 0.7) / F.sc;
        const f = Math.min(1, p / 0.85); g.setLineDash(f < 1 ? [P.L * f, P.L] : []); g.stroke(P.p); g.setLineDash([]);
        if (it.fill && p > 0.85) { g.globalAlpha = (p - 0.85) / 0.15 * (it.fill === true ? 0.2 : 1); g.fillStyle = it.fill === true ? ink : it.fill === 'accent' ? B.accent : it.fill; g.fill(P.p, 'evenodd'); }
        g.restore(); break; }
      case 'sym': { const F = B.fit[i]; if (!F) break; const P = symPath(F.sym), S = SYMS[F.sym];
        g.save(); g.translate(F.x, F.y); g.rotate(F.rot * Math.PI / 180); if (F.flip) g.scale(-1, 1); g.scale(F.u, F.u); g.globalAlpha = 1; g.shadowColor = 'transparent'; g.lineWidth = (it.w != null ? +it.w : 0.6) / F.u;
        const f = Math.min(1, p / 0.85); g.setLineDash(f < 1 ? [P.L * f, P.L] : []); g.stroke(P.p); g.setLineDash([]); g.restore();
        const lab = it.text != null ? String(it.text) : S.txt ? S.txt[2] : ''; if (lab && p > 0.6) { g.font = `600 ${Math.max(4, F.u * 5)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = Math.min(1, (p - 0.6) / 0.3);
          if (S.txt) { const [tx, ty] = S.txt; g.fillText(lab, F.x + tx * F.u, F.y + (ty - (F.sym === 'vdd' ? 2 : 0)) * F.u); } else { const tr = /mos|np/.test(F.sym); if (tr && F.rot % 180 === 0) { g.textAlign = F.flip ? 'left' : 'right'; g.fillText(lab, F.x + (F.flip ? 4 : -4) * F.u, F.y - 6 * F.u); } else { const off = (F.rot % 180 === 0) ? [0, -8.5] : [8.5, 0]; g.fillText(lab, F.x + off[0] * F.u, F.y + off[1] * F.u); } } }
        break; }
      case 'wire': { /* 導線：from／to 寫「符號id.接腳」或 [x,y]；沒給 via 就走直角 */
        const pt = (r) => { if (typeof r === 'string' && /^\s*\[?\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\]?\s*$/.test(r)) r = r.replace(/[\[\]\s]/g, '').split(','); if (Array.isArray(r)) return [+r[0], +r[1] + (B.sdy || 0)]; const [sid, pin] = String(r || '').split('.'); const F = symFit(B, sid, g); return F && F.sym ? symPin(F, pin) : null; };
        const dirOf = (r) => { if (Array.isArray(r) || typeof r !== 'string') return null; const [sid, pin] = r.split('.'); const F = symFit(B, sid, g); const c = F && F.sym ? symPin(F, pin) : null; return c ? (Math.abs(c[0] - F.x) >= Math.abs(c[1] - F.y) ? 'h' : 'v') : null; };
        const a = pt(it.from), b = pt(it.to); if (!a || !b) { if (!B._wErr) { B._wErr = 1; const miss = [it.from, it.to].filter(r => !Array.isArray(r) && !pt(r)).map(r => { const [sid, pin] = String(r || '').split('.'); const j = B.items.findIndex(x => x && String(x.id) === sid); return j < 0 ? '「' + sid + '」不在這塊看板上（導線要和符號寫在同一塊看板的 items）' : '「' + sid + '」沒有接腳「' + pin + '」（' + (SYMS[(B.fit[j] || {}).sym] ? Object.keys(SYMS[B.fit[j].sym].pins).join(' ') : '') + '）'; }); B.err = '看板導線接不到：' + miss.join('；'); } break; }
        let q = [a]; if (Array.isArray(it.via)) { for (const v of it.via) if (Array.isArray(v)) q.push([+v[0], +v[1] + (B.sdy || 0)]); }
        else if (Math.abs(a[0] - b[0]) > 0.01 && Math.abs(a[1] - b[1]) > 0.01) { const dir = (r) => { if (Array.isArray(r)) return null; const [sid, pin] = String(r || '').split('.'); const j = B.items.findIndex(x => x && String(x.id) === sid); const F = j >= 0 ? B.fit[j] : null; const c = F && F.sym ? symPin(F, pin) : null; return c ? (Math.abs(c[0] - F.x) >= Math.abs(c[1] - F.y) ? 'h' : 'v') : null; };
          const da = dir(it.from), db = dir(it.to); const hFirst = da ? da === 'h' : db ? db !== 'h' : true; q.push(hFirst ? [b[0], a[1]] : [a[0], b[1]]); }   // 從接腳伸出的方向先走（左右的接腳先橫走、上下的先直走）
        q.push(b); if (Array.isArray(it.via) && it.ortho !== false) { const r = [q[0]]; for (let j = 1; j < q.length; j++) { const u = r[r.length - 1], v = q[j]; if (Math.abs(u[0] - v[0]) > 0.4 && Math.abs(u[1] - v[1]) > 0.4) r.push(j === 1 && dirOf(it.from) === 'v' ? [u[0], v[1]] : j === q.length - 1 && dirOf(it.to) === 'h' ? [u[0], v[1]] : [v[0], u[1]]); r.push(v); } q = r; }   // 電路圖一律橫平豎直：via 之間沒對齊就補轉角
        if (p >= 1) B.wq.push({ q: q.slice(), id: it.id != null ? String(it.id) : null }); q = partial(q); g.lineWidth = it.w != null ? +it.w : 0.6; g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let j = 1; j < q.length; j++) g.lineTo(q[j][0], q[j][1]); g.stroke();
        /* 接點：同一個接腳接了兩條以上的導線（三條以上導體交會）自動畫實心點 */
        if (p >= 1) { if (!B._jn) { B._jn = new Map(); for (const w of B.items) if (w && w.t === 'wire') for (const r of [w.from, w.to]) if (!Array.isArray(r)) B._jn.set(String(r), (B._jn.get(String(r)) || 0) + 1); }
          [[it.from, a], [it.to, b]].forEach(([r, e]) => { if (it.dot || (!Array.isArray(r) && (B._jn.get(String(r)) || 0) >= 2)) { g.beginPath(); g.arc(e[0], e[1], 0.9, 0, 7); g.fill(); } }); }
        break; }
      case 'hanzi': { /* 漢字：照真實筆順一筆一筆寫（筆刷沿中心線走、限制在筆畫外形裡）。by:'stroke' 時第 j 筆在第 k+j 步才寫；hl:[筆畫序號] 那幾筆用強調色 */
        const F = B.fit[i], chars = [...String(it.text || it.ch || '')], byS = it.by === 'stroke', k0 = it.k == null ? (byS ? 1 : 0) : +it.k, hls = new Set((Array.isArray(it.hl) ? it.hl : it.hl != null ? [it.hl] : []).map(Number));
        let sIdx = 0; const SPD = 0.55;   // 每筆約 0.55 秒
        chars.forEach((ch, ci) => { const r = hanzi(B, ch), x0 = F.x - F.S * F.n / 2 + ci * F.S, y0 = F.y - F.S / 2;
          if (r.st !== 'ok') { if (r.st === 'wait') anim = true; else { g.font = `400 ${F.S * 0.9}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x0 + F.S / 2, F.y); } return; }
          g.save(); g.translate(x0, y0); g.scale(F.S / 1024, -F.S / 1024); g.translate(0, -900); g.shadowColor = 'transparent'; g.globalAlpha = 1;
          r.paths.forEach((P, j) => { const gi = sIdx + j; let q;
            if (byS) { if (k0 + gi > B.stepTo) return; const key = i + ':' + gi; if (!B.reveal.has(key)) B.reveal.set(key, now); q = Math.min(1, (now - B.reveal.get(key)) / SPD); }
            else q = Math.max(0, Math.min(1, ((now - B.reveal.get(i)) - gi * SPD) / SPD));
            if (q <= 0) { anim = true; return; } if (q < 1) anim = true;
            const col = hls.has(gi) ? B.accent : ink; g.fillStyle = col; g.strokeStyle = col;
            if (q >= 1) { g.fill(P); return; }
            const md = (r.d.medians || [])[j]; if (!md || md.length < 2) { g.globalAlpha = q; g.fill(P); g.globalAlpha = 1; return; }
            let L = 0; for (let m = 1; m < md.length; m++) L += Math.hypot(md[m][0] - md[m - 1][0], md[m][1] - md[m - 1][1]);
            g.save(); g.clip(P); g.lineWidth = 200; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([L * q, L + 400]); g.beginPath(); g.moveTo(md[0][0], md[0][1]); for (let m = 1; m < md.length; m++) g.lineTo(md[m][0], md[m][1]); g.stroke(); g.restore(); });
          sIdx += r.paths.length; g.restore(); });
        if (!byS && B.reveal.has(i) && now - B.reveal.get(i) < sIdx * SPD + 0.1) anim = true;
        break; }
      case 'img': break;
      case 'icon': {
        const r = icon(B, it); if (r.st !== 'ok') { if (r.st === 'wait') anim = true; else if (!B._icErr) { B._icErr = 1; B.err = '看板圖示「' + (it.find || it.name) + '」素材庫找不到，請換個英文說法或用線條畫'; } break; }
        const S = B.fit[i].S, v = r.d.v || 24, k2 = S / v; g.save(); g.translate(B.fit[i].x - S / 2, B.fit[i].y - S / 2); g.scale(k2, k2); g.globalAlpha = 1; g.shadowColor = 'transparent';
        const tot = r.parts.reduce((a, q) => a + q.L, 0) || 1; let left = tot * Math.min(1, p / 0.85);
        g.lineWidth = (it.w != null ? +it.w : (r.d.k === 's' ? 1.6 : 1.2)); g.strokeStyle = ink; g.fillStyle = ink;
        for (const q of r.parts) { if (left <= 0) break; const f = Math.min(1, left / q.L); g.setLineDash(f < 1 ? [q.L * f, q.L] : []); g.stroke(q.p); left -= q.L; }
        g.setLineDash([]); if (r.d.k === 'f' && p > 0.85) { g.globalAlpha = (p - 0.85) / 0.15 * 0.9; for (const q of r.parts) g.fill(q.p, 'evenodd'); }
        g.restore(); break;
      }
      default: break;
    }
    g.restore();
  });
  /* 電流（flow 寫看板 id）：小亮點沿看板上畫好的導線走；only 可只挑幾條導線 */
  const FL = B.flow; if (FL && B.wq.length) { g.save(); g.shadowColor = 'transparent'; g.fillStyle = FL.color === 'accent' || !FL.color ? B.accent : FL.color; g.globalAlpha = 1;
    const gap = FL.gap || 7, sp = FL.speed || 14, t = now - FL.t0;
    for (const w of B.wq) { if (FL.only && !FL.only.has(w.id)) continue; const q = w.q, segL = []; let L = 0; for (let j = 1; j < q.length; j++) { const d = Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]); segL.push(d); L += d; } if (L < 1) continue;
      for (let d0 = (t * sp) % gap; d0 < L; d0 += gap) { let d = d0, j = 0; while (j < segL.length - 1 && d > segL[j]) { d -= segL[j]; j++; } const f = segL[j] ? Math.min(1, d / segL[j]) : 0, x = q[j][0] + (q[j + 1][0] - q[j][0]) * f, y = q[j][1] + (q[j + 1][1] - q[j][1]) * f;
        g.beginPath(); g.arc(x, y, FL.r || 0.9, 0, Math.PI * 2); g.fill(); } }
    g.restore(); anim = true; }
  B.tex.needsUpdate = true; B.dirty = anim; return anim;
}
