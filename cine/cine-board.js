/* Cine3D 看板：3D 空間裡的白板／紙／玻璃／黑板，上面畫清晰的 2D 內容（式子、圖、表、時間軸、地圖、漫畫格…）。
   看板本身是有厚度、有陰影的實物；內容畫在 canvas 上當貼圖（自帶發光，背景調暗時仍清楚）。
   座標：x 0~100（左到右），y 0~高（上到下，高 = 100 × 板高/板寬）。 */
import * as T from './vendor/three-cine.min.js';
const num = (v, d) => { v = v == null || v === '' ? NaN : +v; return isFinite(v) ? v : d; };   // 0 也是座標（x:0 不可以變成預設值）
import { roundedBox, makeMaterial } from './cine-assets.js';
import { compileExpr } from './cine-expr.js';
import { find2D, find2DList } from './cine-lib.js';
import { layoutCircuit } from './cine-circuit.js';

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
  tribuf: { d: 'M-10 0 H-5 M-5 -6 L6 0 L-5 6 Z M6 0 H10 M0 -10 V-3.3', pins: { a: [-10, 0], y: [10, 0], en: [0, -10] }, z: '三態緩衝器（en 在上方，en=0 輸出高阻抗 Z）' },
  sw: { d: 'M-10 0 H-4 M-4 0 L4 -4 M4 0 H10 M-3 0 a1 1 0 1 0 -2 0 a1 1 0 1 0 2 0 M5 0 a1 1 0 1 0 -2 0 a1 1 0 1 0 2 0', pins: H2, z: '開關' },
  opamp: { d: 'M-6 -8 L8 0 L-6 8 Z M-10 -4 H-6 M-10 4 H-6 M8 0 H10 M-4.8 -4 h2 M-4.8 4 h2 M-3.8 3 v2', pins: { n: [-10, -4], p: [-10, 4], o: [10, 0] }, z: '運算放大器（上 - 下 +）' },
  lamp: { d: 'M-10 0 H-5 M5 0 H10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5', pins: H2, z: '燈泡' },
  meter: { d: 'M-10 0 H-5 M5 0 H10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', pins: H2, txt: [0, 0, 'V'], z: '電表（text 寫 V、A、Ω）' },
  motor: { d: 'M-10 0 H-5 M5 0 H10 M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0', pins: H2, txt: [0, 0, 'M'], z: '馬達' },
};
const _symP = new Map(); function symPath(k) { if (!_symP.has(k)) { const d = SYMS[k].d; _symP.set(k, { p: new Path2D(d), L: pathLen(d) }); } return _symP.get(k); }
/* 接腳在看板上的位置（含旋轉、鏡射） */
/* 接腳別名：兩端元件的 a/b、p/n、+/-、1/2 通用；輸出 y/o/out、輸入 in；大小寫不分 */
const PIN_AL = { a: ['p', '+', '1', 'in', 'pos', 'anode'], b: ['n', '-', '2', 'out', 'neg'], p: ['a', '+', 'pos', '1'], n: ['b', '-', 'neg', '2'], '+': ['p', 'a'], '-': ['n', 'b', 'k'], '1': ['a', 'p'], '2': ['b', 'n'], k: ['b', 'n', 'cathode', '-'], y: ['o', 'out', 'q'], o: ['y', 'out'], out: ['y', 'o', 'b'], in: ['a', 'i', 'p'], t: ['a', 'top', 'p'], top: ['t', 'a', 'b'], g: ['gate'], d: ['drain'], s: ['source'], c: ['collector'], e: ['emitter'] };
function pinOf(S, pin) { if (!S) return null; const ps = S.pins; let k = String(pin == null ? '' : pin); if (ps[k]) return ps[k]; k = k.toLowerCase(); if (ps[k]) return ps[k]; for (const a of PIN_AL[k] || []) if (ps[a]) return ps[a]; for (const [n, al] of Object.entries(PIN_AL)) if (ps[n] && al.includes(k)) return ps[n]; return null; }
/* 邏輯閘電路圖檢查：每個閘的輸入腳都要有導線接到（接到別的腳或接到外面的輸入點都算），兩個閘的輸出不可直接接在一起。
   跟 3D 電路一樣是「數學交引擎」：模型畫的圖漏接一條線，學生就看不懂訊號從哪來 */
const GATES = new Set(['and', 'nand', 'or', 'nor', 'xor', 'xnor', 'not', 'buf', 'tribuf']);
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
  varphi: 'φ', vartheta: 'ϑ', varepsilon: 'ε', varrho: 'ϱ', varsigma: 'ς', varpi: 'ϖ', ell: 'ℓ', hbar: 'ℏ', forall: '∀', exists: '∃', neg: '¬', land: '∧', lor: '∨', oplus: '⊕', odot: '⊙', ominus: '⊖', otimes: '⊗',
  cup: '∪', cap: '∩', subset: '⊂', subseteq: '⊆', supset: '⊃', notin: '∉', emptyset: '∅', propto: '∝', sim: '∼', equiv: '≡', cong: '≅', perp: '⊥', parallel: '∥', angle: '∠', triangle: '△',
  ldots: '…', cdots: '⋯', dots: '…', mp: '∓', div: '÷', ast: '∗', star: '⋆', bullet: '•', leftrightarrow: '↔', Leftrightarrow: '⇔', iff: '⇔', implies: '⇒', uparrow: '↑', downarrow: '↓', mapsto: '↦', gets: '←', ne: '≠', ll: '≪', gg: '≫', prod: '∏', oint: '∮', sqrt: '√',
  cdot: '·', times: '×', pm: '±', to: '→', rightarrow: '→', leftarrow: '←', le: '≤', ge: '≥', leq: '≤', geq: '≥', neq: '≠', approx: '≈', infty: '∞', int: '∫', sum: 'Σ', partial: '∂', nabla: '∇', degree: '°', circ: '°', Rightarrow: '⇒', in: '∈', prime: '′',
  rightleftharpoons: '⇌', leftrightharpoons: '⇋', rightharpoonup: '⇀', leftharpoondown: '↽', longrightarrow: '⟶', longleftarrow: '⟵', longleftrightarrow: '⟷', Longrightarrow: '⟹', Longleftarrow: '⟸', Leftarrow: '⇐', Longleftrightarrow: '⟺', nearrow: '↗', searrow: '↘', nwarrow: '↖', swarrow: '↙', updownarrow: '↕', rightrightarrows: '⇉', hookrightarrow: '↪',
  therefore: '∴', because: '∵', setminus: '∖', mid: '∣', nmid: '∤', vee: '∨', wedge: '∧', top: '⊤', bot: '⊥', vdash: '⊢', models: '⊨', aleph: 'ℵ', Re: 'ℜ', Im: 'ℑ', wp: '℘', complement: '∁', iint: '∬', iiint: '∭', bigcup: '⋃', bigcap: '⋂', coprod: '∐', leqslant: '⩽', geqslant: '⩾', lesssim: '≲', gtrsim: '≳', simeq: '≃', asymp: '≍', doteq: '≐', triangleq: '≜', coloneqq: '≔', prec: '≺', succ: '≻', preceq: '⪯', succeq: '⪰', sqsubseteq: '⊑', supseteq: '⊇', subsetneq: '⊊', ni: '∋', varnothing: '∅', square: '□', blacksquare: '■', diamond: '⋄', lozenge: '◊', clubsuit: '♣', heartsuit: '♡', spadesuit: '♠', diamondsuit: '♢', flat: '♭', sharp: '♯', natural: '♮', checkmark: '✓', dagger: '†', ddagger: '‡', S: '§', P: '¶', copyright: '©', textdegree: '°', celsius: '℃', ohm: 'Ω', micro: 'µ', AA: 'Å', angstrom: 'Å', hslash: 'ℏ', lbrace: '{', rbrace: '}', langle: '⟨', rangle: '⟩', lceil: '⌈', rceil: '⌉', lfloor: '⌊', rfloor: '⌋', vert: '|', Vert: '‖', backslash: '\\', quad: '  ', qquad: '    ', colon: ':', lt: '<', gt: '>', percent: '%', And: '&', sin: 'sin', cos: 'cos', tan: 'tan', log: 'log', ln: 'ln', exp: 'exp', lim: 'lim', max: 'max', min: 'min', det: 'det', deg: 'deg' };

/* 填色方塊上的字：依底色亮度自動選深字或淺字（淺底配白字會看不見） */
function contrastInk(fill, ink) { try { const c = new T.Color(fill), L = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; const k = new T.Color(ink), Lk = 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; if (Math.abs(L - Lk) > 0.35) return ink; return L > 0.45 ? '#16181c' : '#f4f6f8'; } catch (e) { return ink; } }
/* ---------- 迷你排版器：a^{2}、x_{1}、\frac{a}{b}、\sqrt{x}、\theta ---------- */
function parseMath(s) {
  // 只影響大小的排版指令（\left \right \, \displaystyle 等）直接拿掉，不要變成字印出來
  s = String(s).replace(/\\(left|right|big|Big|bigg|Bigg|displaystyle|textstyle)(?![a-zA-Z])/g, '').replace(/(?<!\\)\\[,;:! ]/g, ' ');   // 換列的 \\ 後面接空白不能被當成「\ 空白」吃掉
  /* 直接打的組合符號（Q̄、x̂、ẋ）：數學排版是一個字一個字排，上面的橫線會跑到旁邊，先換成對應的指令 */
  s = s.replace(/([A-Za-z0-9])[\u0304\u0305]/g, '\\overline{$1}').replace(/([A-Za-z0-9])\u0302/g, '\\hat{$1}').replace(/([A-Za-z0-9])\u0307/g, '\\dot{$1}').replace(/([A-Za-z0-9])\u0303/g, '\\tilde{$1}');
  /* 單一個變數字母後面直接接數字（ω0、R1、x2、V0）是下標的寫法：排成下標。前面是字母（CO2、MP3）或後面還接字母、小數點的不動 */
  s = s.replace(/(^|[^A-Za-z\u0370-\u03ff\\_^{])([A-Za-z\u03b1-\u03c9\u0391-\u03a9])(\d{1,2})(?![\dA-Za-z.\u0370-\u03ff])/g, '$1$2_{$3}');
  /* 2^(7/12)、e^(-t/τ)：模型用小括號包整個指數（計算機寫法），整組當成上標；只認對得起來的括號 */
  for (let k = s.indexOf('^('); k >= 0; k = s.indexOf('^(', k + 1)) { let d = 0, j = k + 1; for (; j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')' && --d === 0) break; } if (j < s.length && j - k <= 40) s = s.slice(0, k) + '^{' + s.slice(k + 2, j) + '}' + s.slice(j + 1); }
  let i = 0;
  const group = () => { if (s[i] === '{') { i++; const r = seq('}'); i++; return r; } if (s[i] === '\\') return [cmd()]; return [{ t: 'ch', c: s[i++] || '' }]; };
  const cmd = () => { i++; let name = ''; while (i < s.length && /[A-Za-z]/.test(s[i])) name += s[i++]; if (!name) return { t: 'ch', c: s[i++] || '' };
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac' || name === 'cfrac') { const a = group(), b = group(); return { t: 'frac', a, b }; }
    if (name === 'binom' || name === 'dbinom' || name === 'tbinom') { const a = group(), b = group(); return { t: 'mat', env: 'pmatrix', rows: [[a], [b]] }; }   // 二項係數、直行向量 (1,1)ᵀ：上下兩格加括號，不再印出 binom 字樣
    if (name === 'sqrt') return { t: 'sqrt', a: group() };
    if (name === 'vec') return { t: 'vec', a: group() };
    if (name === 'overline' || name === 'bar' || name === 'widebar') return { t: 'over', a: group() };   // 反相（邏輯的 NOT）、平均值
    if (name === 'hat' || name === 'widehat') return { t: 'acc', c: '^', a: group() };
    if (name === 'dot') return { t: 'acc', c: '˙', a: group() };
    if (name === 'ddot') return { t: 'acc', c: '¨', a: group() };
    if (name === 'tilde' || name === 'widetilde') return { t: 'acc', c: '~', a: group() };
    if (name === 'mathrm' || name === 'mathbf' || name === 'operatorname' || name === 'mathit' || name === 'boldsymbol') return { t: 'grp', a: group() };
    if (name === 'xrightarrow' || name === 'xleftarrow') { if (s[i] === '[') { while (i < s.length && s[i] !== ']') i++; i++; } const lab = group(); return { t: 'grp', a: [{ t: 'sym', c: name === 'xrightarrow' ? '⟶' : '⟵' }, ...(lab.length ? [{ t: 'sup', b: { t: 'ch', c: '' }, a: lab }].filter(() => false) : [])] }; }
    if (name === 'ce') {   // 化學式（mhchem）：<=> 可逆、-> 箭頭、元素後面的數字是下標
      if (s[i] !== '{') return { t: 'sym', c: '' }; let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; }
      const src = s.slice(i + 1, j).replace(/<=>|<->|<=>>|<<=>/g, ' ⇌ ').replace(/->/g, ' → ').replace(/<-/g, ' ← ').replace(/([A-Za-z\)\]])(\d+)/g, '$1_{$2}').replace(/\^\{?([0-9]*[+-])\}?/g, '^{$1}');
      s = s.slice(0, i) + '{' + src + '}' + s.slice(j + 1); return { t: 'grp', a: group() }; }
    if (name === 'bmod' || name === 'mod') return { t: 'sym', c: 'mod' };
    if (name === 'pmod') return { t: 'grp', a: [{ t: 'ch', c: '(' }, { t: 'sym', c: 'mod' }, { t: 'ch', c: ' ' }, ...group(), { t: 'ch', c: ')' }] };
    if (name === 'begin') {   /* 矩陣、聯立、分段函數：\begin{pmatrix} a & b \\ c & d \end{pmatrix}。列用 \\ 分、格用 & 分，每格各自排版，引擎對齊欄寬與括號高度 */
      let env = ''; if (s[i] === '{') { const k = s.indexOf('}', i); env = s.slice(i + 1, k < 0 ? s.length : k).trim(); i = k < 0 ? s.length : k + 1; }
      const endTag = '\\end{' + env + '}'; let k = s.indexOf(endTag, i); if (k < 0) k = s.length; const body = s.slice(i, k); i = Math.min(s.length, k + endTag.length);
      const rows = body.split(/\\\\/).map(r => r.trim()).filter((r, j, a) => r || j < a.length - 1).map(r => r.split('&').map(c => parseMath(c.trim())));
      return { t: 'mat', env: env.replace('*', ''), rows }; }
    if (name === 'text') return { t: 'text', a: group() };
    if (name === 'hl') return { t: 'hl', a: group() };
    return { t: 'sym', c: GREEK[name] || name }; };
  const seq = (end) => { const out = []; while (i < s.length && s[i] !== end) {
      const c = s[i];
      if (c === '\\') out.push(cmd());
      else if (c === '^' || c === '_') { i++; const run = c === '_' && s.slice(i).match(/^(?:[A-Za-z0-9]{1,3},[A-Za-z]{2,4}|[A-Za-z0-9]{2,3})(?![A-Za-z0-9_^])/); const g = run ? [...run[0]].map(ch => ({ t: 'ch', c: ch })) : group(); if (run) i += run[0].length;   /* V_GS、V_th、C_in、f_s,max：沒加大括號的多字下標當成一組（模型寫式子的習慣）；後面緊接 _ ^ 的字母是下一個變數（D_2S_1 是 D₂S₁ 不是 D₂ₛ₁） */ const base = out.pop() || { t: 'ch', c: '' }; if (c === '^') { if (base.t === 'sup' || base.t === 'subsup') base.sup = g, base.t = 'subsup'; else out.push({ t: 'sup', base, sup: g }); continue; } if (base.t === 'sup') { out.push({ t: 'subsup', base: base.base, sup: base.sup, sub: g }); continue; } out.push({ t: 'sub', base, sub: g }); continue; }
      else if (c === '{') { i++; out.push({ t: 'grp', a: seq('}') }); i++; }
      else out.push({ t: 'ch', c: s[i++] });
      if (out.length && out[out.length - 1] === undefined) out.pop();
    } return out; };
  return seq(undefined);
}
if (typeof globalThis !== 'undefined') globalThis.__cineParseMath = parseMath;   // 給自動驗收用（test/invariants.js 檢查式子解析）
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
  if (n.t === 'mat') {
    const cf = fs * 0.92, R = n.rows.map(r => r.map(c => measure(g, c, cf, opts))), nc = Math.max(1, ...R.map(r => r.length)), gap = fs * 0.8, rg = fs * 0.28;
    const cw = []; for (let j = 0; j < nc; j++) cw.push(Math.max(0, ...R.map(r => r[j] ? r[j].w : 0)));
    const ra = R.map(r => Math.max(cf * 0.72, ...r.map(c => c.a))), rd = R.map(r => Math.max(cf * 0.24, ...r.map(c => c.d)));
    const H = ra.reduce((a, b) => a + b, 0) + rd.reduce((a, b) => a + b, 0) + rg * Math.max(0, R.length - 1), IW = cw.reduce((a, b) => a + b, 0) + gap * Math.max(0, nc - 1);
    const L = { pmatrix: '(', bmatrix: '[', vmatrix: '|', Vmatrix: '‖', Bmatrix: '{', cases: '{', dcases: '{' }[n.env] || '', Rt = { pmatrix: ')', bmatrix: ']', vmatrix: '|', Vmatrix: '‖', Bmatrix: '}' }[n.env] || '';
    const left = /cases|aligned|align|array|gathered|split/.test(n.env), dw = fs * 0.42, pad = fs * 0.15, axis = fs * 0.3, w = (L ? dw : 0) + (Rt ? dw : 0) + IW + 2 * pad;
    const delim = (c, x0, y0, y1, right) => { const s = right ? -1 : 1, xm = right ? x0 + dw * 0.35 : x0 + dw * 0.65, xe = right ? x0 + dw * 0.75 : x0 + dw * 0.25; g.beginPath();
      if (c === '(' || c === ')') { g.moveTo(xm, y0); g.quadraticCurveTo(xe - s * dw * 0.05, (y0 + y1) / 2, xm, y1); }
      else if (c === '[' || c === ']') { g.moveTo(xm, y0); g.lineTo(xe, y0); g.lineTo(xe, y1); g.lineTo(xm, y1); }
      else if (c === '|') { g.moveTo(xe + s * dw * 0.15, y0); g.lineTo(xe + s * dw * 0.15, y1); }
      else if (c === '‖') { g.moveTo(xe, y0); g.lineTo(xe, y1); g.moveTo(xe + s * dw * 0.25, y0); g.lineTo(xe + s * dw * 0.25, y1); }
      else if (c === '{' || c === '}') { const ym = (y0 + y1) / 2, q = (y1 - y0) / 4; g.moveTo(xm, y0); g.quadraticCurveTo(xe, y0, xe, y0 + q); g.lineTo(xe, ym - q * 0.4); g.quadraticCurveTo(xe, ym, xe - s * dw * 0.35, ym); g.quadraticCurveTo(xe, ym, xe, ym + q * 0.4); g.lineTo(xe, y1 - q); g.quadraticCurveTo(xe, y1, xm, y1); }
      g.stroke(); };
    return { w, a: axis + H / 2, d: H / 2 - axis, draw: (x, y) => { const top = y - axis - H / 2; let yy = top; const x0 = x + pad + (L ? dw : 0);
      R.forEach((r, ri) => { const base = yy + ra[ri]; let xx = x0; for (let j = 0; j < nc; j++) { const c = r[j]; if (c) c.draw(left ? xx : xx + (cw[j] - c.w) / 2, base); xx += cw[j] + gap; } yy = base + rd[ri] + rg; });
      g.save(); g.strokeStyle = col(); g.lineWidth = Math.max(0.6, fs * 0.06); if (L) delim(L, x + pad, top - fs * 0.05, top + H + fs * 0.05, false); if (Rt) delim(Rt, x + w - pad - dw, top - fs * 0.05, top + H + fs * 0.05, true); g.restore(); } };
  }
  if (n.t === 'over') {
    const A = measure(g, n.a, fs, opts);
    return { w: A.w, a: A.a + fs * 0.2, d: A.d, draw: (x, y) => { A.draw(x, y); g.fillStyle = col(); g.fillRect(x + fs * 0.06, y - A.a - fs * 0.14, A.w - fs * 0.1, Math.max(0.5, fs * 0.045)); } };   // 線離字頂留空：字型量到的高度比字形本身矮，貼太近會和字頂黏成一塊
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
/* 引擎排版：文字、式子、表格、圖示、漢字沒寫座標（x、y 都沒寫）＝交給引擎排。
   有座標的東西（線、點、方框、圓、svg、電路符號、模型自己定位的標籤）是「圖」，整組當一塊；沒座標的照閱讀順序排成一欄，
   放在圖的右邊或下面（選拼起來最接近畫面可用範圍長寬比的那種），開頭的粗體字當標題放最上面。
   最後整張等比例放大到填滿看板寬度，板子高度跟著內容走。回傳新的 { items, h }；沒有要排的就回傳 null */
/* 表格格子換行：長格子（「yesterday, last year, ago」）在逗號、空白、中文字之間折成幾行，不要讓一格撐寬整欄、全表字變小。
   回傳每格的行、每列高度（依該列最多行）、總高、最長「折不斷的一段」寬（字太大連一段都放不下才縮字） */
const TB_BRK = /[\u3400-\u9fff\uf900-\ufaff][，、。；：）」]?|[^\s\u3400-\u9fff]+?(?:[,;:/，、；]\s*|\s+|$)|[^\s\u3400-\u9fff]+|\s+/g;
function tableWrap(rows, fs, cw, mw) {
  let tok = 0, lim = 0;   // tok：最長一段佔該欄寬的比例（>0.94 就放不下）
  const L = rows.map((r, ri) => (Array.isArray(r) ? r : [r]).map((c, ci) => { lim = (Array.isArray(cw) ? (cw[ci] || cw[cw.length - 1]) : cw) * 0.94; const s = String(c == null ? '' : c), b = ri === 0 ? 1 : 0; if (mw(s, fs, b) <= lim) { tok = Math.max(tok, mw(s, fs, b) / lim * 0.94); return [s]; }
    const T = s.match(TB_BRK) || [s], out = []; let line = '';
    for (const t of T) { tok = Math.max(tok, mw(t.trim(), fs, b) / lim * 0.94); if (line && mw((line + t).trimEnd(), fs, b) > lim) { out.push(line.trimEnd()); line = t.trimStart(); } else line += t; }
    if (line.trim()) out.push(line.trimEnd());
    /* 行長平均：貪婪折行常剩一個孤字（「…ago, in」「2010」），改用較短的行寬重折，行數不變就用平均的那版 */
    if (out.length > 1) { const tw = mw(s, fs, b); for (let lw = tw / out.length * 1.04; lw < lim; lw *= 1.08) { const o2 = []; let l2 = ''; for (const t of T) { if (l2 && mw((l2 + t).trimEnd(), fs, b) > lw) { o2.push(l2.trimEnd()); l2 = t.trimStart(); } else l2 += t; } if (l2.trim()) o2.push(l2.trimEnd()); if (o2.length === out.length) return o2; } }
    return out.length ? out : [s]; }));
  const rhs = L.map(r => fs * (1.6 + 1.22 * (Math.max(1, ...r.map(c => c.length)) - 1)));
  return { L, rhs, H: rhs.reduce((a, b) => a + b, 0), tok };
}
const _tg = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
const tmw = (txt, fs, b) => { if (!_tg) return String(txt).length * fs * 0.6; _tg.font = `${b ? 700 : 400} ${fs}px ${FONT}`; return _tg.measureText(txt).width; };
/* 表格欄寬（每欄各自）：照該欄最長格子，但不讓一兩格特別長的撐寬（超過全表中位數 2.2 倍就折行），至少放得下最長的一段；
   標題欄「時間詞」「重點」很短就窄，內容欄寬，整張表才不會為了一格把所有字縮小 */
function tableColW(rows, fs, mw) {
  rows = rows.map(r => Array.isArray(r) ? r : [r]); const n = Math.max(1, ...rows.map(r => r.length)), all = rows.flat().map(c => String(c == null ? '' : c)).map(c => mw(c, fs, 1) / 0.85).sort((a, b) => a - b);
  const med = all.length ? all[all.length >> 1] : 12, cap = Math.max(med * 2.2, fs * 9), out = [];
  for (let j = 0; j < n; j++) { const col = rows.map(r => String(r[j] == null ? '' : r[j])), mx = Math.max(0, ...col.map(c => mw(c, fs, 1) / 0.85)), seg = Math.max(0, ...col.map(c => Math.max(0, ...(c.match(TB_BRK) || [c]).map(t => mw(t.trim(), fs, 1) / 0.85)))); out.push(Math.max(fs * 3, seg, Math.min(mx, cap))); }
  return out;
}
const sumW = (cw, n) => Array.isArray(cw) ? cw.reduce((a, b) => a + b, 0) : cw * n;
const FLOW_T = new Set(['text', 'math', 'table', 'icon', 'hanzi', 'array', 'graph']);
function isFlow(it) { return it && FLOW_T.has(it.t) && it.x == null && it.y == null && typeof it.at !== 'string' && typeof it.in !== 'string'; }   // 標在符號接腳旁、畫在函數圖上的字跟著圖走，不進文字欄
function autoFlow(items, w, tgtA) {
  if (!Array.isArray(items) || !items.some(isFlow)) return null;
  const g = document.createElement('canvas').getContext('2d'), mw = (txt, fs, b) => { g.font = `${b ? 700 : 400} ${fs}px ${FONT}`; return g.measureText(txt).width; };
  /* 圖的範圍（模型座標） */
  const bb = [Infinity, Infinity, -Infinity, -Infinity], P = (x, y) => { if (isFinite(x) && isFinite(y)) { bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y); } };
  const fixed = items.filter(it => it && typeof it === 'object' && !isFlow(it));
  for (const it of fixed) { if (typeof it.at === 'string' && it.x == null) continue; const x = num(it.x, 50), y = num(it.y, 30);
    if (Array.isArray(it.pts)) for (const q of it.pts) if (Array.isArray(q)) P(+q[0], +q[1]);
    if (Array.isArray(it.via)) for (const q of it.via) if (Array.isArray(q)) P(+q[0], +q[1]);
    if (Array.isArray(it.box)) { P(+it.box[0], +it.box[1]); P(+it.box[0] + +it.box[2], +it.box[1] + +it.box[3]); }
    if (it.t === 'circle' || it.t === 'dot') { const r = +it.r || (it.t === 'dot' ? 1 : 5); P(x - r, y - r); P(x + r, y + r); }
    else if (it.t === 'rect' || it.t === 'wave') { P(num(it.x, 0), num(it.y, 0)); P(num(it.x, 0) + +(it.wd || it.width || 20), num(it.y, 0) + +(it.ht || it.height || 10)); }
    else if (it.t === 'sym') { const S = num(it.s, 14), lab = items.some(q => q && typeof q.at === 'string' && q.at.split('.')[0] === String(it.id)) ? S * 0.2 + 7.5 : 0; P(x - S / 2 - lab, y - S / 2 - lab); P(x + S / 2 + lab, y + S / 2 + lab); }   // 接腳旁有字：圖的範圍留出字的位置
    else if (it.t === 'svg') { const Q = svgPath(it); if (Q) { const sc = it.sc != null ? +it.sc : 1, ox = num(it.x, 0), oy = num(it.y, 0); P(ox + Q.b[0] * sc, oy + Q.b[1] * sc); P(ox + Q.b[2] * sc, oy + Q.b[3] * sc); } }
    else if (it.t === 'text' || it.t === 'math') { const fs = num(it.s, 6), tw = it.t === 'text' ? mw(String(it.text || ''), fs, it.b) : String(it.tex || '').length * fs * 0.35, al = it.align || 'center', x0 = al === 'left' ? x : al === 'right' ? x - tw : x - tw / 2; P(x0, y - fs * 0.7); P(x0 + tw, y + fs * 0.7); }
    else if (it.t === 'icon' || it.t === 'hanzi') { const S = num(it.s, it.t === 'icon' ? 14 : 30); P(x - S / 2, y - S / 2); P(x + S / 2, y + S / 2); } }
  const hasFig = isFinite(bb[0]) && fixed.some(it => it.t !== 'text' && it.t !== 'math');
  /* 沒座標的項目：量自然大小 */
  const flow = []; items.forEach((it, i) => { if (!isFlow(it)) return; let fs = num(it.s, it.b ? 8 : 6), ww = 0, hh = 0;
    if (it.t === 'text') { const L = String(it.text || '').split('\n'); ww = Math.max(...L.map(l => mw(l, fs, it.b))); hh = fs * 1.3 * L.length; }
    else if (it.t === 'math') { const m = measure(g, parseMath(String(it.tex || it.text || '')), fs, { color: '#000' }); ww = m.w; hh = m.a + m.d; }
    else if (it.t === 'table') { const rows = it.rows || [], n = Math.max(1, ...rows.map(r => r.length)); fs = num(it.s, 5); const cw = +it.cw || tableColW(rows, fs, mw); ww = Math.max(10, sumW(cw, n)); hh = tableWrap(rows, fs, cw, mw).H; }
    else if (it.t === 'graph') { const GL = graphLayout(it, mw); ww = GL.w; hh = GL.h; }
    else if (it.t === 'array') { const n = Math.max(1, (it.vals || []).length); ww = n * 9; hh = 9 + (Array.isArray(it.steps) && it.steps.some(q => q && q.ptr) ? 9.5 : 0); }
    else if (it.t === 'icon') { ww = hh = num(it.s, 14); }
    else if (it.t === 'hanzi') { const S = num(it.s, 24), n = Math.max(1, [...String(it.text || it.ch || '')].length); ww = S * n; hh = S; }
    flow.push({ i, it, ww, hh, fs }); });
  /* 關係圖比旁邊的字窄：放大到跟最寬的字一樣寬（最多 2.2 倍），圖才不會縮在角落 */
  { const ow = Math.max(0, ...flow.filter(f => f.it.t !== 'graph').map(f => f.ww)); for (const f of flow) if (f.it.t === 'graph' && ow > f.ww) { const gr = Math.min(2.2, ow / f.ww); f.gr = gr; f.ww *= gr; f.hh *= gr; } }
  /* 開頭的粗體字（在任何圖之前）當標題 */
  const firstFix = items.findIndex(it => it && !isFlow(it)); let title = null;
  if (flow.length && flow[0].it.t === 'text' && flow[0].it.b && (firstFix < 0 || flow[0].i < firstFix)) title = flow.shift();
  /* 沒有座標圖、但有一個大的圖表（關係圖、陣列、表格、漢字）：把它當成「圖」，字排在它旁邊，畫面才是橫的 */
  let pf = null; if (!hasFig && flow.length >= 2) { const cand = flow.filter(f => ['graph', 'array', 'table', 'hanzi', 'icon'].includes(f.it.t)); if (cand.length) { pf = cand.reduce((a, f) => (f.ww * f.hh > a.ww * a.hh ? f : a)); flow.splice(flow.indexOf(pf), 1); if (pf.it.t === 'graph') { const ow = Math.max(1, ...flow.map(f => f.ww)), g0 = pf.gr || 1, gr = Math.min(3, Math.max(g0, 1.5 * ow / (pf.ww / g0))); pf.ww *= gr / g0; pf.hh *= gr / g0; pf.gr = gr; } } }
  const GAP = 2.6, colW = Math.max(0, ...flow.map(f => f.ww)), colH = flow.reduce((a, f) => a + f.hh, 0) + GAP * Math.max(0, flow.length - 1);
  const F = hasFig ? { x0: bb[0], y0: bb[1], w: bb[2] - bb[0], h: bb[3] - bb[1] } : pf ? { x0: 0, y0: 0, w: pf.ww, h: pf.hh, pf } : null;
  /* 候選：圖在左字在右、圖在上字在下；沒有圖：一欄或兩欄 */
  const cands = [];
  if (F && flow.length) { const gx = Math.max(4, F.w * 0.06), H2 = Math.max(F.h, colH); cands.push({ k: 'R', W: F.w + gx + colW, H: H2, fig: [0, (H2 - F.h) / 2], col: [F.w + gx, (H2 - colH) / 2], align: 'left' });
    const W2 = Math.max(F.w, colW); cands.push({ k: 'D', W: W2, H: F.h + GAP * 1.5 + colH, fig: [(W2 - F.w) / 2, 0], col: [W2 / 2, F.h + GAP * 1.5], align: 'center' }); }
  else if (F) cands.push({ k: 'F', W: F.w, H: F.h, fig: [0, 0], col: [0, 0], align: 'center' });
  else { cands.push({ k: '1', W: colW, H: colH, col: [colW / 2, 0], align: 'center' });
    /* 不自動拆成兩欄：兩欄會打亂閱讀順序（詩句和它的平仄被拆到兩邊）；要並排的內容請用表格 */
  }
  const tH = title ? title.hh + GAP : 0, score = (c) => { const Wt = Math.max(c.W, title ? title.ww : 0), Ht = c.H + tH; return Math.abs(Math.log((Wt / Math.max(Ht, 1e-6)) / tgtA)); };
  const C = cands.reduce((a, c) => (!a || score(c) < score(a) ? c : a), null); if (!C) return null;
  const Wt = Math.max(C.W, title ? title.ww : 0), Ht = C.H + tH, ox = (Wt - C.W) / 2;
  /* 等比例放大／縮小到看板寬度（左右各留 4） */
  const m = 4, k = Math.min((100 - 2 * m) / Math.max(Wt, 1e-6), 3), hu = Ht * k + 2 * m;
  const out = items.map(it => it);
  /* 圖：整組平移縮放 */
  if (F) { const fx = (x) => (x - F.x0 + C.fig[0] + ox) * k + m, fy = (y) => (y - F.y0 + C.fig[1] + tH) * k + m, pt = (q) => Array.isArray(q) ? [fx(+q[0]), fy(+q[1])].concat(q.slice(2)) : q;
    items.forEach((it, i) => { if (!it || typeof it !== 'object' || isFlow(it)) return; const o = Object.assign({}, it);
      if (it.t === 'svg') { o.x = fx(num(it.x, 0)); o.y = fy(num(it.y, 0)); o.sc = (it.sc != null ? +it.sc : 1) * k; }
      else if (it.t === 'rect' || it.t === 'wave') { o.x = fx(num(it.x, 0)); o.y = fy(num(it.y, 0)); }
      else if (it.x != null || it.y != null || it.t === 'sym' || it.t === 'circle' || it.t === 'dot' || it.t === 'text' || it.t === 'math' || it.t === 'icon' || it.t === 'hanzi') { o.x = fx(num(it.x, 50)); o.y = fy(num(it.y, 30)); }
      if (Array.isArray(it.pts)) o.pts = it.pts.map(pt); if (Array.isArray(it.via)) o.via = it.via.map(pt);
      if (Array.isArray(it.box)) o.box = [fx(+it.box[0]), fy(+it.box[1]), +it.box[2] * k, +it.box[3] * k];
      for (const f of ['r', 'wd', 'width', 'ht', 'height', 'cw', 'rh', 'maxw']) if (it[f] != null && isFinite(+it[f])) o[f] = +it[f] * k;
      if (it.t !== 'svg' && (it.s != null || ['text', 'math', 'sym', 'icon', 'hanzi', 'rect', 'table', 'circle'].includes(it.t))) o.s = num(it.s, it.t === 'sym' || it.t === 'icon' ? 14 : it.t === 'hanzi' ? 30 : 6) * k;
      out[i] = o; }); }
  /* 字：一欄（或兩欄） */
  const put = (f, x, y, al) => { const o = Object.assign({}, f.it, { s: f.fs * k, align: al, lock: 1 }); if (f.it.t === 'table' || f.it.t === 'array' || f.it.t === 'graph') { o.x = x * k + m; o.y = y * k + m; if (f.it.t === 'array') o.cw = 9 * k; if (f.it.t === 'table') { const cw = +f.it.cw || tableColW((f.it.rows || []), f.fs, mw), n = Math.max(1, ...(f.it.rows || [[1]]).map(r => (Array.isArray(r) ? r.length : 1))), sc = f.ww / Math.max(1e-6, sumW(cw, n)); o.cw = Array.isArray(cw) ? cw.map(v => v * sc * k) : cw * sc * k; } if (f.it.t === 'graph') { o.wd = f.ww * k; o.s = num(f.it.s, 5) * (f.gr || 1) * k; } } else if (f.it.t === 'icon' || f.it.t === 'hanzi') { const cx = al === 'left' ? x + f.ww / 2 : x; o.x = cx * k + m; o.y = (y + f.hh / 2) * k + m; o.s = (f.it.t === 'icon' ? num(f.it.s, 14) : num(f.it.s, 24)) * k; } else { o.x = x * k + m; o.y = (y + f.hh / 2) * k + m; } if (f.it.t === 'table' || f.it.t === 'array' || f.it.t === 'graph') { o.align = undefined; if (al === 'center') o.x = (x - f.ww / 2) * k + m; } out[f.i] = o; };
  if (F && F.pf) put(F.pf, ox + C.fig[0], tH + C.fig[1], 'left');
  if (title) put(title, Wt / 2, 0, 'center');
  if (C.split) { flow.forEach((f, j) => { const c = j < C.split ? 0 : 1, list = c ? flow.slice(C.split) : flow.slice(0, C.split), jj = c ? j - C.split : j; let y = tH; for (let q = 0; q < jj; q++) y += list[q].hh + GAP; put(f, ox + C.cols[c][0], y, 'left'); }); }
  else { let y = tH + C.col[1]; for (const f of flow) { put(f, ox + C.col[0], y, C.align); y += f.hh + GAP; } }
  return { items: out, h: w * hu / 100 };
}
/* 畫在函數圖上的東西用「資料座標」：寫 in:'圖id'，x、y 是函數的數值（不是看板的百分比），引擎換算成看板位置。
   點只寫 x：自動落在曲線上（y＝f(x)）；線的點只寫 [x]：一樣落在曲線上（割線）；line 寫 tan:x：引擎算那一點的切線斜率畫切線。
   所以點、割線、切線一定剛好在曲線上，模型不用自己算像素位置（算錯就會「切線沒碰到曲線」） */
function dataCoords(items, plots, hu) {
  const local = new Map(items.filter(it => it && it.t === 'plot' && it.id != null).map(it => [String(it.id), { it, hu }]));
  /* 疊在另一張圖上的曲線（plot 寫 in）：沿用那張圖的框與範圍，不再畫一次座標軸 */
  const base = (P, n = 0) => { if (!P || n > 4 || typeof P.it.in !== 'string') return P; const Q = base(local.get(P.it.in) || plots[P.it.in], n + 1); return Q ? { it: Object.assign({}, P.it, { box: Q.it.box, xr: Q.it.xr, yr: Q.it.yr }), hu: Q.hu } : P; };
  return items.map(it => { if (!it || typeof it.in !== 'string') return it; const P = base(local.get(it.in) || plots[it.in]); if (!P) return it;
    if (it.t === 'plot') { const o = Object.assign({}, it, { box: P.it.box || [10, 10, 80, P.hu - 20], xr: P.it.xr, yr: P.it.yr, noAxes: true }); delete o.in; return o; }
    const pl = P.it, [bx, by, bw, bh] = (pl.box || [10, 10, 80, P.hu - 20]).map(Number), [x0, x1] = (pl.xr || [-5, 5]).map(Number), [y0, y1] = (pl.yr || [-5, 5]).map(Number);
    let f; try { f = compileExpr(pl.fn || 'x', ['x']); } catch (e) { return it; } const F = (x) => { try { return +f(x); } catch (e) { return NaN; } };
    const X = (x) => bx + (x - x0) / (x1 - x0) * bw, Y = (y) => by + bh - (y - y0) / (y1 - y0) * bh, pt = (q) => { const x = +q[0], y = q.length > 1 && q[1] != null ? +q[1] : F(x); return [X(x), Y(y)]; };
    const o = Object.assign({}, it); delete o.in;
    if (it.tan != null && (it.t === 'line' || it.t === 'arrow')) { const x = +it.tan, e = (x1 - x0) * 1e-4, m = (F(x + e) - F(x - e)) / (2 * e), y = F(x); let a = x - (x1 - x0) * 0.3, b = x + (x1 - x0) * 0.3;
      /* 切線裁在圖框裡（y 超出範圍的那段不畫） */ if (Math.abs(m) > 1e-12) { const ya = y + m * (a - x), yb = y + m * (b - x), lo = Math.min(y0, y1), hi = Math.max(y0, y1); const ta = (yy) => x + (yy - y) / m; if (ya < lo || ya > hi) a = Math.max(a, Math.min(ta(lo), ta(hi))); if (yb < lo || yb > hi) b = Math.min(b, Math.max(ta(lo), ta(hi))); }
      a = Math.max(a, Math.min(x0, x1)); b = Math.min(b, Math.max(x0, x1)); o.pts = [[X(a), Y(y + m * (a - x))], [X(b), Y(y + m * (b - x))]]; delete o.tan; return o; }
    if (Array.isArray(it.pts)) o.pts = it.pts.map(q => Array.isArray(q) ? pt(q) : q);
    if (it.x != null) { const [px, py] = pt([it.x, it.y]); o.x = px; o.y = py; if (it.dy != null) o.y += +it.dy; if (it.dx != null) o.x += +it.dx; }
    return o; });
}
export function buildBoard(s, accent) {
  /* fill:'none'（SVG 的寫法）＝不填色；不處理的話 canvas 不認得 'none'，會用上一個顏色整塊填滿 */
  if (s && Array.isArray(s.items) && s.items.some(it => it && /^(none|transparent|false)$/i.test(String(it.fill)))) s = Object.assign({}, s, { items: s.items.map(it => it && /^(none|transparent|false)$/i.test(String(it.fill)) ? Object.assign({}, it, { fill: undefined }) : it) });
  if (s && Array.isArray(s.items) && s.items.some(it => it && it.t === 'wave')) s = Object.assign({}, s, { items: expandWave(s.items) });
  /* 接點 net：{t:'net',pins:['V.p','S1.a','S2.a']}＝這些接腳接在一起。展開成導線（第一支接到其他每一支），線怎麼走由引擎排 */
  if (s && Array.isArray(s.items) && s.items.some(it => it && it.t === 'net')) s = Object.assign({}, s, { items: s.items.flatMap(it => { if (!it || it.t !== 'net' || !Array.isArray(it.pins)) return [it]; const P = it.pins.map(String); return P.slice(1).map((q, j) => ({ t: 'wire', id: it.id != null ? it.id + (j ? '_' + j : '') : undefined, from: P[0], to: q, k: it.k, color: it.color })); }) });
  const st = STYLES[s.style] || STYLES.white;
  let [w, h] = Array.isArray(s.size) ? s.size.map(Number) : [0.8, 0.5];
  if (s && Array.isArray(s.items) && s.items.some(it => it && typeof it.in === 'string')) s = Object.assign({}, s, { items: dataCoords(s.items, s.plots || {}, 100 * h / w) });
  { const A = autoFlow(s.items, w, s.tgtA || 2.4); if (A) { s = Object.assign({}, s, { items: A.items }); h = A.h; } }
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
    if (tmp2._sch) { for (const q of tmp2._sch.wire.values()) for (const v of q) P(v[0], v[1]);
      items.forEach((it, i) => { const f = tmp2.fit[i], o = it && it.id != null && tmp2._sch.sym.get(String(it.id)); if (!f || !o || o.nx == null || !it.text) return; const fs = Math.max(4, f.u * 5), tw = String(it.text).length * fs * 0.62, d = 8.5 * f.u; P(f.x - d - tw, f.y - d - fs); P(f.x + d + tw, f.y + d + fs); }); }   // 自動排版：元件名字在兩側，也要在裁切範圍裡   // 自動排版的電路：導線到節點的轉角也要在裁切範圍裡
    if (!s.nocrop && isFinite(bb[0])) { const m = 5, x0 = Math.max(0, bb[0] - m), x1 = Math.min(100, bb[2] + m), y0 = Math.max(0, bb[1] - m), y1 = Math.min(hu, bb[3] + m), cw = x1 - x0, chh = y1 - y0;
      if (cw > 20 && chh > 10 && (cw < 80 || chh < hu * 0.8)) { crop = { x0, y0, s: 100 / cw }; huL = hu; const w2 = w * cw / 100; h = w2 * chh / cw; w = w2; } } } catch (e) { crop = null; }
  const root = new T.Group(); const mats = [];
  const slabMat = makeMaterial(st.slab[0], st.slab[1]); mats.push(slabMat); if (st.slabOpacity) { slabMat.transparent = true; slabMat.opacity = st.slabOpacity; slabMat.userData.op0 = st.slabOpacity; slabMat.roughness = 0.25; }
  const t = s.style === 'glass' ? 0.006 : 0.014;
  const slab = new T.Mesh(roundedBox(w, h, t, Math.min(w, h) * 0.02), slabMat); slab.castShadow = slab.receiveShadow = true; root.add(slab);
  const res = 1; const cw = 1536, ch = Math.round(1536 * h / w);   // 看板常常是畫面主體（推近到佔滿）：貼圖解析度要夠，字和線才不糊
  const cv = document.createElement('canvas'); cv.width = cw * res; cv.height = ch * res;
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const face = new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, metalness: 0, emissive: new T.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: new T.Color(st.ink).getHSL({}).l > 0.5 ? 0.95 : 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  mats.push(face);
  const plane = new T.Mesh(new T.PlaneGeometry(w * 0.985, h * 0.985), face); plane.position.z = t / 2 + 0.0008; plane.receiveShadow = true; root.add(plane);
  // 原點在底邊中心：把板子往上抬半個高度
  slab.position.y = h / 2; plane.position.y = h / 2;
  const B = { crop, root, mats, w, h, cv, tex, face, st, items: Array.isArray(s.items) ? s.items : [], stepTo: s.step != null ? +s.step : (Array.isArray(s.items) && s.items.some(it => itemKs(it).some(k => k > 0)) ? 0 : Infinity), reveal: new Map(), hl: new Set(), accent, dirty: true, units: 100 / w, hu: crop ? huL : 100 * h / w, time: 0 };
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
    else if (it.t === 'table') { const rows = (it.rows || []).map(r => Array.isArray(r) ? r : [r]), n = Math.max(1, ...rows.map(r => r.length)), cw = (Array.isArray(it.cw) ? it.cw : +it.cw) || (+it.wd || +it.width ? (+it.wd || +it.width) / n : tableColW(rows, sz, tmw)); Y(num(it.y, 10) + (+it.rh ? +it.rh * rows.length : tableWrap(rows, sz, cw, tmw).H)); }
    else if (it.t === 'dot') Y(num(it.y, 0) + (+it.r || 1));
    else if (it.y != null) Y(num(it.y, 0) + (it.r != null ? +it.r : it.ht != null ? +it.ht : it.t === 'circle' ? 5 : sz * 0.7));   // 其他有位置的（圓、橢圓、新種類）：至少算到半徑／高度，不會被裁掉
    if (Array.isArray(it.pts)) for (const p of it.pts) if (Array.isArray(p)) Y(p[1]);
    if (Array.isArray(it.box)) Y(+it.box[1] + +it.box[3]); }
  return m;
}
/* 排版：每個字、式子、圖示先量出外框，超出看板就縮小或換行並推回板內；互相壓到就往下移（框住字的方框不算重疊） */
/* 關係圖（狀態圖、流程圖、概念圖、因果鏈、食物網、家族樹）：模型只寫節點和箭頭，位置由引擎排。
   有迴圈（狀態機）排成一圈；沒迴圈排成由左到右（dir:'tb' 由上到下）分層，層內順序用重心法減少交叉。回傳節點中心（局部座標，單位≈看板座標）和整體大小 */
/* 一個看板項目用到的所有步驟編號 k（項目本身、陣列每一步、流程圖／狀態圖每個節點和箭頭）：引擎決定看板從第 0 步開始、每段自動往下一步 */
export function itemKs(it) { if (!it || typeof it !== 'object') return []; const out = []; if (it.k != null && isFinite(+it.k)) out.push(+it.k);
  if (it.t === 'array' && Array.isArray(it.steps)) it.steps.forEach((_, j) => out.push((+it.k || 0) + j));
  if (it.t === 'graph') for (const q of [...(Array.isArray(it.nodes) ? it.nodes : []), ...(Array.isArray(it.edges) ? it.edges : [])]) if (q && q.k != null && isFinite(+q.k)) out.push(+q.k);
  return out; }
function graphLayout(it, mw) {
  const N = (Array.isArray(it.nodes) ? it.nodes : []).filter(n => n && n.id != null).map(n => ({ id: String(n.id), text: String(n.text != null ? n.text : n.id), n })), E = (Array.isArray(it.edges) ? it.edges : []).filter(e => e && e.from != null && e.to != null).map(e => ({ a: String(e.from), b: String(e.to), e }));
  for (const e of E) for (const id of [e.a, e.b]) if (!N.some(n => n.id === id)) N.push({ id, text: id, n: {} });
  /* 節點的字太長（「前期 1895～1919 武官總督」）：在最靠近中間的空白或標點換行，框變窄，整張圖才放得大、字才看得清楚 */
  for (const n of N) { const t = n.text; if (t.indexOf('\n') >= 0 || [...t].length <= 8) continue; const cs = [...t], mid = cs.length / 2; let best = -1;
    cs.forEach((c, j) => { if (j > 1 && j < cs.length - 2 && /[\s、，,：:；;／/]/.test(c) && (best < 0 || Math.abs(j - mid) < Math.abs(best - mid))) best = j; });
    if (best > 0) n.text = (cs.slice(0, best + (/\s/.test(cs[best]) ? 0 : 1)).join('') + '\n' + cs.slice(best + 1).join('')).replace(/^\s+|\s+$/gm, ''); }
  const fs = num(it.s, 5); { const ix = new Map(N.map((n, i) => [n.id, i])), o2 = N.map(() => []); for (const e of E) if (e.a !== e.b) o2[ix.get(e.a)].push(ix.get(e.b)); const st = N.map(() => 0); let c = false; const d = (u) => { st[u] = 1; for (const v of o2[u]) { if (st[v] === 1) c = true; else if (!st[v]) d(v); } st[u] = 2; }; N.forEach((_, i) => { if (!st[i]) d(i); }); if (!it.layout && c) it = Object.assign({}, it, { layout: 'circle' }); }
  for (const n of N) { const L = n.text.split('\n'); n.tw = Math.max(...L.map(l => mw(l, fs, 0))); n.th = fs * 1.3 * L.length; const circ = (n.n.shape || it.shape) === 'circle' || (!(n.n.shape || it.shape) && it.layout === 'circle'); n.circ = circ; n.w = circ ? Math.max(n.tw, n.th) + fs * 1.4 : n.tw + fs * 1.6; n.h = circ ? n.w : n.th + fs * 1.1; }
  const idx = new Map(N.map((n, i) => [n.id, i])), out = N.map(() => []), inn = N.map(() => []); for (const e of E) { if (e.a === e.b) continue; out[idx.get(e.a)].push(idx.get(e.b)); inn[idx.get(e.b)].push(idx.get(e.a)); }
  /* 有沒有迴圈 */
  const st = N.map(() => 0); let cyc = false; const dfs = (u) => { st[u] = 1; for (const v of out[u]) { if (st[v] === 1) cyc = true; else if (!st[v]) dfs(v); } st[u] = 2; }; N.forEach((_, i) => { if (!st[i]) dfs(i); });
  const mode = it.layout || (cyc ? 'circle' : 'layer'), tb = it.dir === 'tb';
  if (mode === 'circle') { const mxN = Math.max(...N.map(n => Math.max(n.w, n.h))), lab = Math.max(0, ...E.map(e => e.e.text ? mw(String(e.e.text), fs * 0.85, 0) : 0)), chord = mxN + lab + fs * 3, R = Math.max(chord / (2 * Math.sin(Math.PI / Math.max(N.length, 2))), mxN * 1.2, 12);   /* 相鄰兩個狀態之間要放得下箭頭和條件文字 */ N.forEach((n, i) => { const a = -Math.PI / 2 + i / N.length * Math.PI * 2; n.x = R * Math.cos(a); n.y = R * Math.sin(a); });
    const sl = E.some(e => e.a === e.b) ? mxN * 0.9 + fs * 1.2 : fs * 1.5, mx = Math.max(...N.map(n => n.w)) / 2 + sl + lab * 0.5, my = Math.max(...N.map(n => n.h)) / 2 + sl + fs; /* 外框算到真正畫得到的地方（節點、朝外的自環和它的字、起始箭頭、邊上的字），不留四周一樣寬的空白 */
    void mx; void my; const bx = [1e9, 1e9, -1e9, -1e9], P2 = (x, y) => { bx[0] = Math.min(bx[0], x); bx[1] = Math.min(bx[1], y); bx[2] = Math.max(bx[2], x); bx[3] = Math.max(bx[3], y); };
    for (const n of N) { P2(n.x - n.w / 2, n.y - n.h / 2); P2(n.x + n.w / 2, n.y + n.h / 2); if (n.n.start) P2(n.x - n.w / 2 - fs * 2.4, n.y); }
    for (const e of E) { const A = N.find(n => n.id === e.a), Bn = N.find(n => n.id === e.b); if (!A || !Bn) continue; const tw = e.e.text ? mw(String(e.e.text), fs * 0.85, 0) / 2 + fs * 0.4 : 0, th = fs * 0.7;
      if (A === Bn) { const L0 = Math.hypot(A.x, A.y), ux = L0 > 1e-6 ? A.x / L0 : 0, uy = L0 > 1e-6 ? A.y / L0 : -1, r = A.circ ? A.w / 2 : A.h / 2, tx = A.x + ux * (r * 3.4 + fs * 0.9), ty = A.y + uy * (r * 3.4 + fs * 0.9); P2(A.x + ux * r * 3.5, A.y + uy * r * 3.5); P2(tx - tw, ty - th); P2(tx + tw, ty + th); }
      else if (tw) { const mxp = (A.x + Bn.x) / 2, myp = (A.y + Bn.y) / 2; P2(mxp - tw, myp - th); P2(mxp + tw, myp + th); } }
    const pad = fs * 0.6; N.forEach(n => { n.x += pad - bx[0]; n.y += pad - bx[1]; }); return { N, E, fs, w: bx[2] - bx[0] + 2 * pad, h: bx[3] - bx[1] + 2 * pad, cx: pad - bx[0], cy: pad - bx[1] }; }
  /* 分層：最長路徑 */
  const lay = N.map(() => 0), order = []; { const deg = inn.map(x => x.length), q = N.map((_, i) => i).filter(i => !deg[i]); while (q.length) { const u = q.shift(); order.push(u); for (const v of out[u]) { lay[v] = Math.max(lay[v], lay[u] + 1); if (--deg[v] === 0) q.push(v); } } }
  const L = []; N.forEach((n, i) => { (L[lay[i]] = L[lay[i]] || []).push(i); }); for (let k = 0; k < L.length; k++) L[k] = L[k] || [];
  for (let pass = 0; pass < 4; pass++) for (let k = 1; k < L.length; k++) { const pos = new Map(); L[k - 1].forEach((u, j) => pos.set(u, j)); const bc = (v) => { const ps = inn[v].filter(u => pos.has(u)).map(u => pos.get(u)); return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 1e9; }; L[k].sort((a, b) => bc(a) - bc(b)); }
  /* 層與層的間隔要放得下箭頭上的字（不然字擠在兩個框之間看不清） */
  /* 每一個間隔各自算：只有那一段真的有箭頭上的字才放寬（不要因為一條箭頭有字，整串都拉開、字變很小） */
  const gapN = fs * 1.6, gapAt = L.map((_, k) => { if (tb) return fs * 4; const lw = Math.max(0, ...E.filter(e => e.a !== e.b && e.e.text && Math.min(lay[idx.get(e.a)], lay[idx.get(e.b)]) <= k && Math.max(lay[idx.get(e.a)], lay[idx.get(e.b)]) > k).map(e => mw(String(e.e.text), fs * 0.85, 0))); return Math.max(fs * 3.6, lw ? lw + fs * 2.4 : 0); }); const span = L.map(l => l.reduce((a, i) => a + (tb ? N[i].w : N[i].h), 0) + gapN * Math.max(0, l.length - 1)), S = Math.max(...span, 1);
  const thk = L.map(l => Math.max(...l.map(i => tb ? N[i].h : N[i].w), 0));
  /* 長長一串（時間軸、流程）：一排太寬字會變很小，改成蛇形換行（一排走完接到下一排開頭），排數挑最接近橫幅 2.2:1 的 */
  let per = L.length; if (!tb && L.length >= 4) { const tot = (a, b) => thk.slice(a, b).reduce((x, y) => x + y, 0) + gapAt.slice(a, Math.max(a, b - 1)).reduce((x, y) => x + y, 0), rowH = S + fs * 4.5; let best = Math.abs(Math.log(tot(0, L.length) / S / 2.2));
    for (let r = 2; r <= Math.ceil(L.length / 2); r++) { const q = Math.ceil(L.length / r); let wm = 0; for (let j = 0; j < L.length; j += q) wm = Math.max(wm, tot(j, Math.min(L.length, j + q))); const sc = Math.abs(Math.log(wm / (r * rowH - fs * 4.5) / 2.2)); if (sc < best - 0.05) { best = sc; per = q; } } }
  let W0 = 0, H0 = 0; for (let j = 0, row = 0; j < L.length; j += per, row++) { let off = 0; const y0 = row * (S + fs * 4.5);
    for (let k = j; k < Math.min(L.length, j + per); k++) { const l = L[k], th = thk[k]; let c = (S - span[k]) / 2; for (const i of l) { const n = N[i], sz = tb ? n.w : n.h; if (tb) { n.x = c + sz / 2; n.y = off + th / 2; } else { n.x = off + th / 2; n.y = y0 + c + sz / 2; } c += sz + gapN; } off += th + gapAt[k]; }
    const lastG = gapAt[Math.min(L.length, j + per) - 1]; if (tb) { W0 = S; H0 = off - lastG; } else { W0 = Math.max(W0, off - lastG); H0 = y0 + S; } }
  const pad = fs * 1.2; N.forEach(n => { n.x += pad; n.y += pad; }); return { N, E, fs, w: W0 + 2 * pad, h: H0 + 2 * pad };
}
/* 兩張同位置、同大小的看板，內容是不是擠在同一個地方（字疊字）：是的話後來那張是「換一張」，不是透明圖層 */
export function boardClash(A, Bb) { try { fitBoard(A, A.cv.getContext('2d')); fitBoard(Bb, Bb.cv.getContext('2d')); } catch (e) { return false; }
  const bx = (B) => (B.fit || []).map((f, i) => { const it = B.items[i]; return f && f.b && it && !f.box && !/^(rect|line|arrow|wire|dot)$/.test(it.t) ? f.b : null; }).filter(Boolean);
  const a = bx(A), b = bx(Bb); for (const p of a) for (const q of b) { const ix = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), iy = Math.min(p[3], q[3]) - Math.max(p[1], q[1]); if (ix > 0 && iy > 0 && ix * iy > 0.3 * Math.min((p[2] - p[0]) * (p[3] - p[1]), (q[2] - q[0]) * (q[3] - q[1]))) return true; }
  return false; }
function fitBoard(B, g) {
  const key = B.items.length + ':' + JSON.stringify(B.items).length + ':' + (B.peers || []).filter(X => (X._lay || 0) < (B._lay || 0)).length; if (B._fitKey === key) return; B._fitKey = key; B._jn = null;
  /* 放不下時整體等比例縮小再排一次（最多縮到四成）：字小一點總比疊在一起或叫模型重寫好 */
  for (let k = 1; k > 0.38; k *= 0.86) { B.warn = null; fitOnce(B, g, k); if (!B.warn) return; }
  /* 還是疊在一起：照模型寫的上下順序一行一行往下排（不管原本的 y），再不行才縮小 */
  /* 有線、點、箭頭、圖形的看板是一張圖：字的位置跟圖綁在一起，不能改成一行一行排，只能縮小 */
  if (B.items.some(it => it && /^(line|dot|arrow|curve|plot|svg|circle|arc|poly|path)$/.test(it.t))) return;
  for (let k = 1; k > 0.3; k *= 0.86) { B.warn = null; fitOnce(B, g, k, true); if (!B.warn) return; }
}
/* 電路圖自動排版（不分題目）：看板上的電路（兩腳元件、電源、開關、電表、接地）由引擎依「接法」重新擺：
   每個接點組（net）是一個節點，元件放在它連接的兩個節點之間、沿著那條邊；節點位置在方格上找到「邊互不交叉、不穿過別的節點、元件不重疊」，
   其次橫平豎直、總長短、離模型原本畫的位置近。導線改成「接腳 → 節點」的直線（並聯的元件走梯子形），三條以上交會的節點畫實心點。
   所以模型只要寫對「誰接誰」，圖一定讀得懂（不會再有線疊線、交叉、繞圈）；數值、電流照舊由引擎算。
   含電晶體、運放、邏輯閘的電路圖照模型畫的（那些有慣例的訊號方向，之後另外處理）；導線接到座標（不是接腳）的也不動 */
const SCH_OK = new Set(['motor', 'res', 'cap', 'ind', 'diode', 'led', 'zener', 'bat', 'vsrc', 'isrc', 'ac', 'sw', 'lamp', 'meter', 'gnd', 'vdd']);
function schematic(B) {
  const items = B.items, key = JSON.stringify(items.filter(it => it && (it.t === 'sym' || it.t === 'wire')).map(it => [it.t, it.id, it.sym, it.x, it.y, it.s, it.from, it.to])) + ':' + B.hu;
  if (B._schKey === key) return B._sch; B._schKey = key; B._sch = null;
  if (B.noLayout) return null;
  const syms = new Map(); items.forEach((it, i) => { if (it && it.t === 'sym' && it.id != null) { const k = String(it.sym || '').toLowerCase(); if (SYMS[k]) syms.set(String(it.id), { it, k, i }); } });
  const wires = items.map((it, i) => ({ it, i })).filter(w => w.it && w.it.t === 'wire');
  if (syms.size < 2 || wires.length < 2) return null;
  const pref = (r) => { if (typeof r !== 'string') return null; const d = r.indexOf('.'); if (d < 0) return null; const S = syms.get(r.slice(0, d)); if (!S) return null; const ps = Object.keys(SYMS[S.k].pins); const q = pinOf(SYMS[S.k], r.slice(d + 1)); const pn = ps.find(n => SYMS[S.k].pins[n] === q); return pn ? r.slice(0, d) + '.' + pn : null; };
  for (const w of wires) if (!pref(w.it.from) || !pref(w.it.to) || Array.isArray(w.it.via)) return null;   // 接到座標、自己指定路線：照模型的
  const used = new Set(); for (const w of wires) { used.add(pref(w.it.from).split('.')[0]); used.add(pref(w.it.to).split('.')[0]); }
  for (const id of used) if (!SCH_OK.has(syms.get(id).k)) return null;
  /* 接點組：導線兩端連在一起；接地符號全部同一組 */
  const uf = new Map(), F = (x) => { if (!uf.has(x)) uf.set(x, x); while (uf.get(x) !== x) { uf.set(x, uf.get(uf.get(x))); x = uf.get(x); } return x; }, U = (a, b) => uf.set(F(a), F(b));
  for (const w of wires) U(pref(w.it.from), pref(w.it.to));
  let g0 = null; for (const id of used) { const S = syms.get(id); if (S.k === 'gnd') { const p = id + '.t'; if (g0) U(g0, p); else g0 = p; } }
  const netOf = new Map(), nets = []; const N = (pin) => { const r = F(pin); if (!netOf.has(r)) { netOf.set(r, nets.length); nets.push([]); } const n = netOf.get(r); if (!nets[n].includes(pin)) nets[n].push(pin); return n; };
  const comps = []; for (const id of used) { const S = syms.get(id), pins = Object.keys(SYMS[S.k].pins); if (pins.length === 1) continue; comps.push({ id, nets: pins.map(pn => N(id + '.' + pn)), S }); }
  if (comps.length < 2) return null;
  for (const id of used) { const S = syms.get(id); if (Object.keys(SYMS[S.k].pins).length === 1) N(id + '.' + Object.keys(SYMS[S.k].pins)[0]); }
  /* 模型自己畫的已經乾淨（不同接點的線不交叉、不疊、不穿過別的符號）：照模型畫的（旁白說的「左邊那條」「由左往右」才對得上） */
  let crowd = false; const fitOf = (id) => { const it = syms.get(id).it, S = num(it.s, 14); return { sym: syms.get(id).k, x: num(it.x, 50), y: num(it.y, 30), u: S / 20, rot: ((+it.rot || 0) % 360 + 360) % 360, flip: !!it.flip, S }; };
    const pinP = (ref) => { const [id, pn] = ref.split('.'); return symPin(fitOf(id), pn); };
    const dirOf = (ref) => { const [id] = ref.split('.'), f = fitOf(id), c = pinP(ref); return Math.abs(c[0] - f.x) >= Math.abs(c[1] - f.y) ? 'h' : 'v'; };
    const segs = []; for (const w of wires) { const A = pref(w.it.from), Bq = pref(w.it.to), a = pinP(A), b = pinP(Bq), q = [a]; if (Math.abs(a[0] - b[0]) > 0.01 && Math.abs(a[1] - b[1]) > 0.01) { const da = dirOf(A), db = dirOf(Bq), hF = da ? da === 'h' : db !== 'h'; q.push(hF ? [b[0], a[1]] : [a[0], b[1]]); } q.push(b); const n = F(A); for (let k = 1; k < q.length; k++) segs.push({ a: q[k - 1], b: q[k], n, ends: [A.split('.')[0], Bq.split('.')[0]] }); }
    const o2 = (p, q, r) => { const v = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return Math.abs(v) < 1e-6 ? 0 : Math.sign(v); }, on = (p, a, b) => o2(a, b, p) === 0 && p[0] >= Math.min(a[0], b[0]) - 1e-6 && p[0] <= Math.max(a[0], b[0]) + 1e-6 && p[1] >= Math.min(a[1], b[1]) - 1e-6 && p[1] <= Math.max(a[1], b[1]) + 1e-6;
    let bad = 0; for (let i = 0; i < segs.length && !bad; i++) for (let j = i + 1; j < segs.length; j++) { const s1 = segs[i], s2 = segs[j]; if (s1.n === s2.n) continue; if ((o2(s1.a, s1.b, s2.a) * o2(s1.a, s1.b, s2.b) < 0 && o2(s2.a, s2.b, s1.a) * o2(s2.a, s2.b, s1.b) < 0) || on(s2.a, s1.a, s1.b) || on(s2.b, s1.a, s1.b) || on(s1.a, s2.a, s2.b) || on(s1.b, s2.a, s2.b)) { bad++; break; } }
    if (!bad) for (const sg of segs) { for (const id of used) { if (sg.ends.includes(id)) continue; const f = fitOf(id), r = f.S * 0.35, x0 = Math.min(sg.a[0], sg.b[0]), x1 = Math.max(sg.a[0], sg.b[0]), y0 = Math.min(sg.a[1], sg.b[1]), y1 = Math.max(sg.a[1], sg.b[1]); if (x1 > f.x - r && x0 < f.x + r && y1 > f.y - r && y0 < f.y + r) { bad++; break; } } if (bad) break; }
    /* 符號疊在一起（模型沒寫座標，全部擠在預設位置）也不算乾淨 */
    { const U2 = [...used].map(fitOf); for (let i = 0; i < U2.length && !crowd; i++) for (let j = i + 1; j < U2.length; j++) { const a = U2[i], b = U2[j], r = (a.S + b.S) * 0.4; if (Math.abs(a.x - b.x) < r && Math.abs(a.y - b.y) < r) { crowd = true; break; } } }
    /* 符號斜著擺（菱形電橋的 45°）：引擎的導線只走直角，斜的接腳接不乾淨，原地重走也會繞成一團。整張照接法重新排 */
    if ([...used].some(id => fitOf(id).rot % 90 > 1e-6)) crowd = true;
    if (!bad && !crowd) return null;
  /* 第二步：符號留在模型畫的位置（旁白的「左邊」「右上」才對得上），只把導線重新走：方格上找直角路線，
     繞開符號、不碰別的接點組的線（同一組的線可以共用），轉彎越少越好。全部走得通就用這個；走不通才整張重新排 */
  if (!crowd) { const cs = 1, nx = 101, ny = Math.ceil(B.hu) + 1, idx = (x, y) => y * nx + x, occ = new Int32Array(nx * ny).fill(-1), blk = new Uint8Array(nx * ny);
    const C = (v) => [Math.max(0, Math.min(nx - 1, Math.round(v[0] / cs))), Math.max(0, Math.min(ny - 1, Math.round(v[1] / cs)))];
    const sft = new Uint8Array(nx * ny), soft = (x0, y0, x1, y1) => { for (let x = Math.ceil(x0); x <= Math.floor(x1); x++) for (let y = Math.ceil(y0); y <= Math.floor(y1); y++) if (x >= 0 && y >= 0 && x < nx && y < ny) sft[idx(x, y)] = 1; };   // 名字底下：可以走但很貴
    const box = (x0, y0, x1, y1) => { for (let x = Math.ceil(x0); x <= Math.floor(x1); x++) for (let y = Math.ceil(y0); y <= Math.floor(y1); y++) if (x >= 0 && y >= 0 && x < nx && y < ny) blk[idx(x, y)] = 1; };
    for (const id of used) { const f = fitOf(id), r = f.S * 0.42, it = syms.get(id).it; box(f.x - r, f.y - r, f.x + r, f.y + r);
      /* 符號旁的名字也不給線壓過（位置跟畫的時候一樣） */
      const lab = it.text != null ? String(it.text) : ''; if (lab) { const fs = Math.max(4, f.u * 5), tw = lab.length * fs * 0.62 / 2 + 0.6, th = fs * 0.6, horiz = f.rot % 180 === 0, lx = f.x + (horiz ? 0 : 8.5 * f.u), ly = f.y + (horiz ? -8.5 * f.u : 0); soft(horiz ? lx - tw : lx - 0.5, ly - th, horiz ? lx + tw : lx + tw * 2, ly + th); } }
    /* 每支接腳往外伸的方向：從符號中心指向接腳；伸出去那幾格不算擋 */
    const stub = (ref) => { const [id] = ref.split('.'), f = fitOf(id), c = pinP(ref); let dx = c[0] - f.x, dy = c[1] - f.y; if (Math.abs(dx) >= Math.abs(dy)) { dx = Math.sign(dx) || 1; dy = 0; } else { dy = Math.sign(dy) || 1; dx = 0; } return { c, d: [dx, dy] }; };
    const pinCells = new Map(); for (const w of wires) for (const r of [pref(w.it.from), pref(w.it.to)]) if (!pinCells.has(r)) { const st = stub(r), [x, y] = C(st.c), cells = []; for (let k = 0; k <= 2; k++) { const xx = x + st.d[0] * k, yy = y + st.d[1] * k; if (xx >= 0 && yy >= 0 && xx < nx && yy < ny) { blk[idx(xx, yy)] = 0; cells.push([xx, yy]); } } pinCells.set(r, { st, cells }); }
    const route = (A, Bq, net) => { const pa = pinCells.get(A), pb = pinCells.get(Bq), s0 = pa.cells[pa.cells.length - 1], g0 = pb.cells[pb.cells.length - 1], N = nx * ny;
      const dist = new Float64Array(N * 4).fill(Infinity), prev = new Int32Array(N * 4).fill(-1), heap = [], D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const push = (st, d) => { heap.push([d, st]); let j = heap.length - 1; while (j > 0) { const q = (j - 1) >> 1; if (heap[q][0] <= heap[j][0]) break; [heap[q], heap[j]] = [heap[j], heap[q]]; j = q; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let j = 0; for (;;) { const l = 2 * j + 1, r = l + 1; let m = j; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === j) break; [heap[m], heap[j]] = [heap[j], heap[m]]; j = m; } } return top; };
      const sd = D.findIndex(d => d[0] === pa.st.d[0] && d[1] === pa.st.d[1]); dist[idx(...s0) * 4 + sd] = 0; push(idx(...s0) * 4 + sd, 0); let goal = -1, it = 0;
      while (heap.length && it++ < 300000) { const [dd, st] = pop(); if (dd > dist[st]) continue; const c = st >> 2, dr = st & 3, cx2 = c % nx, cy2 = (c - cx2) / nx; if (cx2 === g0[0] && cy2 === g0[1]) { goal = st; break; }
        for (let k = 0; k < 4; k++) { const x = cx2 + D[k][0], y = cy2 + D[k][1]; if (x < 0 || y < 0 || x >= nx || y >= ny) continue; const ci = idx(x, y); if (blk[ci]) continue; const o = occ[ci]; if (o >= 0 && o !== net) continue;
          let near = 0; if (o < 0) for (const [ex, ey] of D) { const xx = x + ex, yy = y + ey; if (xx >= 0 && yy >= 0 && xx < nx && yy < ny) { const oo = occ[idx(xx, yy)]; if (oo >= 0 && oo !== net) near = 1; } }
          const cost = dd + (o === net ? 0.4 : 1) + (k !== dr ? 8 : 0) + near * 6 + sft[ci] * 12, ns = ci * 4 + k; if (cost < dist[ns]) { dist[ns] = cost; prev[ns] = st; push(ns, cost); } } }
      if (goal < 0) return null; const cells = []; for (let st = goal; st >= 0; st = prev[st]) cells.push(st >> 2); cells.reverse(); for (const ci of cells) occ[ci] = net;
      const pts = [pa.st.c, ...cells.map(ci => [(ci % nx) * cs, Math.floor(ci / nx) * cs]), pb.st.c]; return pts; };
    /* 先佔住每支接腳伸出去的格子，別的線就不會貼著接腳走 */
    const netId = (r) => { const k = F(r); if (!netOf.has(k)) netOf.set(k, -10 - netOf.size); return netOf.get(k); };
    for (const [r, pc] of pinCells) for (const [x, y] of pc.cells) occ[idx(x, y)] = netId(r);
    const order = wires.slice().sort((a, b) => { const L = (w) => { const p = pinCells.get(pref(w.it.from)).st.c, q = pinCells.get(pref(w.it.to)).st.c; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); }; return L(a) - L(b); });
    const wire = new Map(); let ok = true; for (const w of order) { const A = pref(w.it.from), Bq = pref(w.it.to); const P = route(A, Bq, netId(A)); if (!P) { ok = false; break; }
      const q = [P[0]]; for (let k = 1; k < P.length - 1; k++) { const a = q[q.length - 1], b = P[k], c = P[k + 1]; if ((Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(b[0] - c[0]) < 1e-6) || (Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(b[1] - c[1]) < 1e-6)) continue; q.push(b); } q.push(P[P.length - 1]); wire.set(w.i, q); }
    if (ok) { const byNet = new Map(); for (const w of wires) { const n = netId(pref(w.it.from)); if (!byNet.has(n)) byNet.set(n, []); byNet.get(n).push(wire.get(w.i)); }
      return (B._sch = { sym: new Map(), wire, dots: junctions([...byNet.values()]), cx: 50, cy: B.hu / 2, routed: true }); } }
  /* 模型原本畫的位置 → 格子上的初始位置；範圍＝模型畫電路的那一塊（太擠就至少佔板子一半寬） */
  const pos = (id) => { const it = syms.get(id).it; return [num(it.x, 50), num(it.y, 30)]; };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const id of used) { const [x, y] = pos(id); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const sz = Math.max(...[...used].map(id => num(syms.get(id).it.s, 14))), H = B.hu;
  let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let w = Math.max(x1 - x0 + sz, 55), h = Math.max(y1 - y0 + sz, Math.min(H * 0.6, 40)); w = Math.min(w, 94); h = Math.min(h, H - 8);
  const npos = nets.map(list => { let sx = 0, sy = 0; for (const p of list) { const [x, y] = pos(p.split('.')[0]); sx += x; sy += y; } return [sx / list.length, sy / list.length]; });
  const Gg = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(nets.length)) + 1)), ix0 = Math.min(...npos.map(p => p[0])), ix1 = Math.max(...npos.map(p => p[0])), iy0 = Math.min(...npos.map(p => p[1])), iy1 = Math.max(...npos.map(p => p[1]));
  const init = npos.map(([x, y]) => ({ x: (x - ix0) / Math.max(1e-6, ix1 - ix0) * (Gg - 1), z: (y - iy0) / Math.max(1e-6, iy1 - iy0) * (Gg - 1) }));   // 模型原本的相對位置（左右上下）當起點，也盡量靠近
  const R = layoutCircuit(comps.map(c => ({ id: c.id, nets: c.nets })), nets.length, init);
  const allP = [...R.routes.values()].flat().concat(R.nodes); let gx0 = Infinity, gx1 = -Infinity, gz0 = Infinity, gz1 = -Infinity; for (const n of allP) { gx0 = Math.min(gx0, n.x); gx1 = Math.max(gx1, n.x); gz0 = Math.min(gz0, n.z); gz1 = Math.max(gz1, n.z); }
  /* 朝向：照模型原本左右上下的大概關係（格子可能整個左右或上下顛倒、轉 90 度），選最接近的 */
  let best = null; for (const fx of [1, -1]) for (const fz of [1, -1]) for (const tr of [false, true]) { let d = 0; R.nodes.forEach((n, k) => { let a = (n.x - (gx0 + gx1) / 2) * fx, b = (n.z - (gz0 + gz1) / 2) * fz; if (tr) [a, b] = [b, a]; d += (Math.sign(a) - Math.sign(npos[k][0] - cx)) ** 2 + (Math.sign(b) - Math.sign(npos[k][1] - cy)) ** 2; }); d += ((tr ? gx1 - gx0 : gz1 - gz0) > (tr ? gz1 - gz0 : gx1 - gx0) ? 0.5 : 0); if (!best || d < best.d) best = { d, fx, fz, tr }; }   // 一樣接近時選橫的（寬比高多）
  const cols = (best.tr ? gz1 - gz0 : gx1 - gx0) || 1, rows = (best.tr ? gx1 - gx0 : gz1 - gz0) || 1;
  /* 畫幅：螢幕是橫的，電路圖也排成橫的（寬約是高的 2.2 倍），裁切後看板跟畫面同比例，鏡頭推近時圖最大；橫、直格距可以不一樣 */
  /* 上方的標題（寫了座標、在板子上緣的字）：電路圖讓出那一條，不讓元件名字壓到標題 */
  let topR = 0; for (const it of items) if (it && (it.t === 'text' || it.t === 'math') && it.y != null && typeof it.at !== 'string' && +it.y < H * 0.3) topR = Math.max(topR, +it.y + num(it.s, 6) * 0.75 + 3);
  /* 左右要留元件名字的寬度（直放的元件名字寫在旁邊，名字長就留多一點，不然被板子邊切掉） */
  const nameW = Math.max(0, ...[...used].map(id => { const it = syms.get(id).it; return it.text != null ? [...String(it.text)].length * Math.max(4, num(it.s, 14) / 20 * 5) : 0; })), mL = Math.min(26, Math.max(13, nameW + 5));
  const W2 = Math.min(100 - 2 * mL + 6, Math.max(w, 80)), H2 = Math.min(H - 8 - topR, Math.max(h, W2 / 2.2)), csx = Math.min(W2 / cols, sz * 3.2), csy = Math.min(Math.max(4, H2) / rows, sz * 2.4);
  cx = Math.min(Math.max(cx, cols * csx / 2 + mL), 100 - mL - cols * csx / 2);   // 兩側留給元件名字
  cy = Math.min(Math.max(cy, topR + rows * csy / 2 + 6), H - 6 - rows * csy / 2);   // 整張圖留在板子裡、在標題下面（上下各留元件名字的位置）
  const P = (v) => { let a = (v.x - (gx0 + gx1) / 2) * best.fx, b = (v.z - (gz0 + gz1) / 2) * best.fz; if (best.tr) [a, b] = [b, a]; return [cx + a * csx, cy + b * csy]; };
  const node = R.nodes.map(P), sym = new Map(), wire = new Map(), pinPath = new Map();
  for (const c of comps) { const L = R.comps.get(c.id), rt = R.routes.get(c.id); if (!L || !rt) continue; const pts = rt.map(P), k = L.seg, A = pts[k], Bp = pts[k + 1], dx = Bp[0] - A[0], dy = Bp[1] - A[1], len = Math.hypot(dx, dy) || 1;
    const S = SYMS[c.S.k], ps = Object.keys(S.pins), q0 = S.pins[ps[0]], q1 = S.pins[ps[1]], base = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]);
    let rot = (Math.atan2(dy, dx) - base) * 180 / Math.PI; rot = Math.round(((rot % 360) + 360) % 360);
    const s1 = Math.min(num(c.S.it.s, 14), len * 0.7 / (Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) / 20)), mx = (A[0] + Bp[0]) / 2, my = (A[1] + Bp[1]) / 2;
    sym.set(c.id, { x: mx, y: my, rot, s: s1, nx: -dy / len, ny: dx / len });
    const half = (Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) / 2) * s1 / 20, ux = dx / len, uy = dy / len, p0 = [mx - ux * half, my - uy * half], p1 = [mx + ux * half, my + uy * half];
    pinPath.set(c.id + '.' + ps[0], [p0, ...pts.slice(0, k + 1).reverse()]); pinPath.set(c.id + '.' + ps[1], [p1, ...pts.slice(k + 1)]); }
  /* 一腳的符號（接地、電源端）：掛在它那個節點下方／上方 */
  for (const id of used) { const S = syms.get(id); if (Object.keys(SYMS[S.k].pins).length !== 1) continue; const pn = Object.keys(SYMS[S.k].pins)[0], n = netOf.get(F(id + '.' + pn)); const [x, y] = node[n], s1 = num(S.it.s, 10); sym.set(id, { x, y: y + (S.k === 'vdd' ? -1 : 1) * s1 / 2, rot: 0, s: s1 }); pinPath.set(id + '.' + pn, [[x, y]]); }
  for (const w of wires) { const a = pinPath.get(pref(w.it.from)), b = pinPath.get(pref(w.it.to)); if (!a || !b) return null; const pts = a.concat(b.slice().reverse()); const q = [pts[0]]; for (let k = 1; k < pts.length; k++) if (Math.hypot(pts[k][0] - q[q.length - 1][0], pts[k][1] - q[q.length - 1][1]) > 0.05) q.push(pts[k]); wire.set(w.i, q); }
  const dots = junctions(nets.map(list => list.map(pin => pinPath.get(pin)).filter(Boolean)));
  return (B._sch = { sym, wire, dots, cx, cy });
}
/* 實心點：同一個接點組的線在某一點往三個以上方向走（T 字、十字交會）。lists：每組一串折線 */
function junctions(lists) {
  const dots = []; lists.forEach((polys) => { const sg = []; for (const q of polys) for (let k = 1; k < q.length; k++) sg.push([q[k - 1], q[k]]);
    const cand = []; for (const [a, b] of sg) for (const v of [a, b]) if (!cand.some(c => Math.hypot(c[0] - v[0], c[1] - v[1]) < 0.05)) cand.push(v);
    for (const v of cand) { const dirs = new Set(); for (const [a, b] of sg) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; const da = Math.hypot(v[0] - a[0], v[1] - a[1]), db = Math.hypot(v[0] - b[0], v[1] - b[1]); if (Math.abs(da + db - L) > 0.05) continue;
        const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; if (da > 0.05) dirs.add(Math.round(Math.atan2(-u[1], -u[0]) * 10)); if (db > 0.05) dirs.add(Math.round(Math.atan2(u[1], u[0]) * 10)); }
      if (dirs.size >= 3) dots.push(v); } });
  return dots;
}
/* 找電路符號的排版：先找自己這塊看板，再找同一張圖的其他圖層（底圖畫閘、上面一層畫導線） */
function symFit(B, sid, g) { for (const X of [B, ...(B.peers || [])]) { if (!X || !X.items) continue; if (X !== B && g && (!X.fit || !X.fit.length)) fitBoard(X, g); const j = X.items.findIndex(x => x && String(x.id) === sid); if (j >= 0 && X.fit && X.fit[j]) return X.fit[j]; } return null; }
function fitOnce(B, g, K, stack = false) {
  const W = 100, H = B.hu, M = 2, boxes = []; B.fit = []; B._svgG = null; let yc = M; if (!B._sdyDone) { B.sdy = 0; B._need = 0; }
  /* 電路符號是一整張圖的骨架，不會被推動：先佔位（含上方名字），前面寫的字碰到它就讓開（上面有空間先往上） */
  const SCH = schematic(B), ov = (it) => SCH && it.id != null && SCH.sym.get(String(it.id));
  for (const it of B.items) if (it && it.t === 'sym' && SYMS[String(it.sym || '').toLowerCase()]) { const o = ov(it), S = (o ? o.s : it.s != null ? +it.s : 14) * K, x = o ? o.x : it.x != null ? +it.x : 50, y = (o ? o.y : it.y != null ? +it.y : 30) + (B.sdy || 0), top = SYMS[String(it.sym).toLowerCase()].txt ? Math.max(4, S / 4) : 0; const bx = [x - S / 2, y - S / 2 - top, x + S / 2, y + S / 2]; bx.sym = 1; boxes.push(bx); }
  /* 前面幾步已經畫好的線（時間軸、曲線、箭頭）：後面才出現的字、表格不可以蓋在上面 */
  /* 同一張圖的下層圖層（之前幾段畫的）：上面才寫的字、圖示不可以壓在下層的字、圖示、方框字上（肺靜脈標籤壓到肺的圖示） */
  for (const X of (B.peers || [])) { if (!X || X === B || (X._lay || 0) >= (B._lay || 0)) continue; if (!X.fit || !X.fit.length) fitBoard(X, g);
    (X.fit || []).forEach((q, j) => { if (!q || !q.b || q.sym) return; const it = X.items[j] || {}; if (q.box) { if (it.text) { const tw = (q.ww || 0) / 2 * 0.9, th = (q.fs || 4) * 0.65, cx = q.x + q.ww / 2, cy = q.y + q.hh / 2; boxes.push([cx - tw, cy - th, cx + tw, cy + th]); } return; } boxes.push(q.b.slice()); }); }
  const segs = []; for (const it of B.items) if (it && it.t === 'circle' && isFinite(+it.r) && +it.r > 6) { const cx = +it.x || 0, cy = +it.y || 0, r = +it.r; for (let j = 0; j < 24; j++) { const a0 = j / 24 * Math.PI * 2, a1 = (j + 1) / 24 * Math.PI * 2; segs.push({ k: +it.k || 0, a: [cx + r * Math.cos(a0), cy + r * Math.sin(a0)], b: [cx + r * Math.cos(a1), cy + r * Math.sin(a1)] }); } }   // 大圓（五度圈、時鐘、軌道）也算畫好的線
  for (const it of B.items) if (it && Array.isArray(it.pts)) for (let j = 1; j < it.pts.length; j++) { const a = it.pts[j - 1], b = it.pts[j]; if (Array.isArray(a) && Array.isArray(b)) segs.push({ k: +it.k || 0, a: [+a[0], +a[1]], b: [+b[0], +b[1]] }); }
  const segHit = (bx, k) => segs.find(q => { if (q.k >= k) return false; const [x0, y0, x1, y1] = bx; for (let t = 0; t <= 1.0001; t += 0.05) { const x = q.a[0] + (q.b[0] - q.a[0]) * t, y = q.a[1] + (q.b[1] - q.a[1]) * t; if (x > x0 - 0.3 && x < x1 + 0.3 && y > y0 - 0.3 && y < y1 + 0.3) return true; } return false; });
  const mw = (txt, fs, b) => { g.font = `${b ? 700 : 400} ${fs}px ${FONT}`; return g.measureText(txt).width; };
  /* 字標在電路符號的接腳旁：{t:'text',text:'V+',at:'U1.p'}，位置跟著符號（含引擎重排過的電路），往接腳外側放；只寫 at:'U1' 放在符號上方 */
  if (B.items.some(it => it && typeof it.at === 'string' && /^(text|math|dot)$/.test(it.t))) B.items = B.items.map(it => { if (!it || typeof it.at !== 'string' || !/^(text|math|dot)$/.test(it.t)) return it;
    const d = it.at.indexOf('.'), sid = d < 0 ? it.at : it.at.slice(0, d), pn = d < 0 ? null : it.at.slice(d + 1), si = B.items.find(x => x && x.t === 'sym' && String(x.id) === sid); if (!si) return it;
    const k = String(si.sym || '').toLowerCase(); if (!SYMS[k]) return it; const o = ov(si), S = (o ? o.s : si.s != null ? +si.s : 14) * K, f = { sym: k, x: o ? o.x : si.x != null ? +si.x : 50, y: (o ? o.y : si.y != null ? +si.y : 30) + (B.sdy || 0), u: S / 20, rot: o ? o.rot : ((+si.rot || 0) % 360 + 360) % 360, flip: o ? false : !!si.flip };
    const fs = num(it.s, 5) * K, q = pn ? symPin(f, pn) : [f.x, f.y - S / 2]; if (!q) return it; let ux = q[0] - f.x, uy = q[1] - f.y; const L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L; if (!pn) { ux = 0; uy = -1; }
    /* 接腳的線會從接腳端往外接導線：字放在接腳那一段的旁邊（橫的接腳放上方、直的接腳放右邊），不壓在導線上；位置固定，不給排版器推走 */
    const hz = Math.abs(ux) >= Math.abs(uy), c = Object.assign({}, it, { lock: 1 });
    if (!pn) { c.x = q[0]; c.y = q[1] - fs * 0.9; c.align = 'center'; } else if (hz) { const vy = q[1] - f.y; c.x = q[0] + ux * fs * 0.15; c.y = q[1] + (Math.abs(vy) > 0.5 ? Math.sign(vy) : -1) * fs * 0.62; c.align = ux > 0 ? 'left' : 'right'; }   // 上面那支腳的字放線上方、下面那支放線下方，不會擠到兩腳中間分不清 else { c.x = q[0] + fs * 0.45; c.y = q[1] - uy * S * 0.12; c.align = 'left'; }
    if (it.t === 'dot') { c.x = q[0]; c.y = q[1]; } return c; });
  /* 會壓到字的「記號」：線、箭頭、圓周、點、方框邊；後面步驟才出現的實心色塊整塊算（會蓋掉先寫的字） */
  const MK = []; B.items.forEach((q, j) => { if (!q || typeof q !== 'object') return; const kq = +q.k || 0;
    if (Array.isArray(q.pts)) for (let m = 1; m < q.pts.length; m++) { const a = q.pts[m - 1], b = q.pts[m]; if (Array.isArray(a) && Array.isArray(b)) MK.push({ s: [+a[0], +a[1] + (B.sdy || 0) * 0, +b[0], +b[1]], j }); }
    else if (q.t === 'circle' && isFinite(+q.r)) { const cx = num(q.x, 50), cy = num(q.y, 30), r = +q.r; MK.push({ circ: [cx, cy, r], j, fill: !!q.fill, txt: !!q.text }); }
    else if (q.t === 'dot') { const r = (+q.r || 1) + 0.3, cx = num(q.x, 50), cy = num(q.y, 30); MK.push({ box: [cx - r, cy - r, cx + r, cy + r], j }); }
    else if (q.t === 'rect') { const x = num(q.x, 0), y = num(q.y, 0), w = +(q.wd || q.width || 20), h = +(q.ht || q.height || 10); MK.push({ rect: [x, y, x + w, y + h], j, k: kq, fill: !!q.fill }); } });
  const segBox = (s4, b) => { let t0 = 0, t1 = 1; const dx = s4[2] - s4[0], dy = s4[3] - s4[1]; for (const [p, q] of [[-dx, s4[0] - b[0]], [dx, b[2] - s4[0]], [-dy, s4[1] - b[1]], [dy, b[3] - s4[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; } const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } return t1 - t0 > 0.02; };
  const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const placeCost = (b, it, i) => { let c = 0; const gp = 0.6, bb = [b[0] - gp, b[1] - gp, b[2] + gp, b[3] + gp], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, ki = +it.k || 0;
    if (b[0] < M - 0.01 || b[2] > W - M + 0.01 || b[1] < M - 0.01 || b[3] > H - M + 0.01) c += 1000;
    for (const o of boxes) { const A = area(bb, o); if (A > 0) c += 200 + A * 20; }
    for (const m of MK) { if (m.j === i) continue;
      if (m.s) { if (segBox(m.s, b)) c += 120; }
      else if (m.box) { if (area(b, m.box) > 0) c += 120; }
      else if (m.circ) { const [x, y, r] = m.circ, inside = Math.hypot(cx - x, cy - y) < r; if (inside && (r >= (b[2] - b[0]) / 2 * 0.9 || m.txt)) continue;   // 字寫在圓圈裡（圓圈當框）
        const nx = Math.max(b[0], Math.min(x, b[2])), ny = Math.max(b[1], Math.min(y, b[3])), dIn = Math.hypot(nx - x, ny - y), far = Math.max(Math.hypot(b[0] - x, b[1] - y), Math.hypot(b[2] - x, b[1] - y), Math.hypot(b[0] - x, b[3] - y), Math.hypot(b[2] - x, b[3] - y));
        if (dIn < r && far > r) c += 120; else if (m.fill && dIn < r) c += 120; }
      else if (m.rect) { const R = m.rect, inside = cx > R[0] && cx < R[2] && cy > R[1] && cy < R[3];
        if (inside) { if (m.fill && (m.k > ki || (m.k === ki && m.j > i))) c += 150; else if (b[0] < R[0] || b[2] > R[2] || b[1] < R[1] || b[3] > R[3]) c += 60; continue; }   // 方框當容器：字整個在框裡；後來才出現的色塊會蓋住字
        if (area(b, R) > 0) c += m.fill ? 150 : 60; } }
    return c; };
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
      const k = String(it.sym || it.k2 || it.name || '').toLowerCase(), o = ov(it); const S = (o ? o.s : it.s != null ? +it.s : 14) * K, x = o ? o.x : it.x != null ? +it.x : 50, y = (o ? o.y : it.y != null ? +it.y : 30) + (B.sdy || 0);
      f = SYMS[k] ? { sym: k, x, y, u: S / 20, rot: o ? o.rot : ((+it.rot || 0) % 360 + 360) % 360, flip: o ? false : !!it.flip, b: [x - S / 2, y - S / 2, x + S / 2, y + S / 2], box: 1, lab: o && o.nx != null ? [o.nx, o.ny, SCH.cx, SCH.cy] : null } : null;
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
      let fs = sz; if (it.text) { const T = String(it.text);
        while (mw(T, fs, it.b) > ww * 0.92 && fs > sz * 0.8) fs *= 0.92;   // 方框裡的字先小縮一點
        if (mw(T, fs, it.b) > ww * 0.92) { const cx = x + ww / 2, nw = Math.min(W - 2 * M, mw(T, fs, it.b) / 0.92 + 0.5); ww = nw; x = Math.max(M, Math.min(W - M - ww, cx - ww / 2)); }   // 還放不下就把方框往兩邊加寬（中心不動），不把字縮到看不見
        while (mw(T, fs, it.b) > ww * 0.92 && fs > 1.5) fs *= 0.92;
        if (hh < fs * 1.35) { const cy = y + hh / 2; hh = Math.min(H - 2 * M, fs * 1.35); y = Math.max(M, Math.min(H - M - hh, cy - hh / 2)); } }
      f = { x, y, ww, hh, fs, box: 1, b: [x, y, x + ww, y + hh] };
    } else if (it.t === 'graph') {
      const GL = graphLayout(it, mw); let sc = Math.min(1, (W - 2 * M) / GL.w, (H - 2 * M) / GL.h); if (it.wd) sc = Math.min((W - 2 * M) / GL.w, (H - 2 * M) / GL.h, +it.wd / GL.w);   /* 給了寬度（引擎排版）就放大到那個寬 */ const w = GL.w * sc, h = GL.h * sc;
      let x = it.x != null ? +it.x : 50 - w / 2, y = num(it.y, 10); x = Math.max(M, Math.min(W - M - w, x)); y = Math.max(M, Math.min(H - M - h, y)); f = { x, y, sc, GL, b: [x, y, x + w, y + h] };
    } else if (it.t === 'array') {   // 陣列／一排格子：演算法步驟（搜尋、排序、雙指標、堆疊）；steps 每一步的指標、反白、變暗由引擎畫
      const vals = Array.isArray(it.vals) ? it.vals : [], n = Math.max(1, vals.length); let cs = +it.cw || Math.min(11, (W - 2 * M) / n); cs = Math.min(cs, (W - 2 * M) / n);
      const ph = Array.isArray(it.steps) && it.steps.some(q => q && q.ptr) ? cs * 1.05 : 0; let x = it.x != null ? +it.x : 50 - n * cs / 2, y = num(it.y, 10);
      x = Math.max(M, Math.min(W - M - n * cs, x)); y = Math.max(M, Math.min(H - M - cs - ph, y)); f = { x, y, cs, n, fs: cs * 0.42, ph, b: [x, y, x + n * cs, y + cs + ph] };
    } else if (it.t === 'table') {
      /* 欄寬：模型給 cw 用 cw，給整張表寬 wd 就平分，都沒給就照格子（特別長的格子折行，不撐寬整欄） */
      const rows = (it.rows || []).map(r => Array.isArray(r) ? r : [r]), n = Math.max(1, ...rows.map(r => r.length)); let fs = sz;
      let cw = (Array.isArray(it.cw) ? it.cw.map(Number) : +it.cw) || (+it.wd || +it.width ? (+it.wd || +it.width) / n : tableColW(rows, fs, mw)); { const tw = sumW(cw, n); if (tw > W - 2 * M) cw = Array.isArray(cw) ? cw.map(v => v * (W - 2 * M) / tw) : (W - 2 * M) / n; }
      const yy0 = num(it.y, 10), room = H - M - Math.max(M, yy0);
      let T = tableWrap(rows, fs, cw, mw); for (let q = 0; q < 40 && fs > 1.5 && (T.tok > 0.94 || (!it.rh && T.H > room)); q++) { fs *= 0.92; T = tableWrap(rows, fs, cw, mw); }   // 連一段都放不下、或整張高過板子，才縮字
      /* 欄很寬、字很小（整張表變成一條細細的字）：沒指定字級時把字放大，最長的一行約佔欄寬八成五，高度也要放得下 */
      if (it.s == null && !it.rh && rows.length) { let g = Math.min(2.2, 0.9 / Math.max(1e-6, T.tok), room / T.H); if (g > 1.05) { fs *= g; T = tableWrap(rows, fs, cw, mw); } }
      const rhs = it.rh ? rows.map(() => +it.rh) : T.rhs, th = rhs.reduce((a, b) => a + b, 0), ys = []; rhs.reduce((a, h) => (ys.push(a), a + h), 0);
      const tw = sumW(cw, n), cx = []; for (let j = 0, a = 0; j < n; j++) { cx.push(a); a += Array.isArray(cw) ? cw[j] : cw; } let x = Math.max(M, Math.min(W - M - tw, num(it.x, 10))), y = Math.max(M, Math.min(H - M - th, yy0));
      f = { x, y, cw: Array.isArray(cw) ? tw / n : cw, cws: Array.isArray(cw) ? cw : null, cx, rh: rhs[0] || fs * 1.6, rhs, ys, L: T.L, fs, b: [x, y, x + tw, y + th] };
    }
    if (!f) return; B.fit[i] = f;
    if (stack && !f.box && typeof it.at !== 'string' && typeof it.in !== 'string') { const dy = yc - f.b[1]; f.y += dy; f.b = [f.b[0], f.b[1] + dy, f.b[2], f.b[3] + dy]; yc = f.b[3] + 1.2; if (f.b[3] > H - M + 0.01) B.warn = B.warn || '看板內容太多放不下，請把看板加大或內容減少'; }
    if (f.box) { if (f.sym) return; if (it.text) { const tw = mw(String(it.text), f.fs, it.b) / 2, th = f.fs * 0.65, cx = f.x + f.ww / 2, cy = f.y + f.hh / 2; boxes.push([cx - tw, cy - th, cx + tw, cy + th]); } return; }
    /* 字的位置由引擎找：模型給的 x,y 只當「錨點」（模型有時把 x 當左邊、有時當中心），在錨點附近找一個
       不壓到別的字、不被線／點／後來才出現的色塊壓到、不出板子的位置；原位置沒問題就不動 */
    if (!stack && (it.t === 'text' || it.t === 'math') && !(it.lock)) { const cst = placeCost(f.b, it, i);
      if (cst > 0.01) { const w = f.b[2] - f.b[0], h = f.b[3] - f.b[1], al = it.align || 'center', shifts = al === 'center' ? [0, w / 2, -w / 2] : [0, al === 'left' ? -w / 2 : w / 2];
        let best = { c: cst, dx: 0, dy: 0 };
        for (const sh of shifts) for (const ddx of [0, 3, -3, 6, -6, 10, -10]) for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const dx = sh + ddx, dy = k * h * 0.9, b2 = [f.b[0] + dx, f.b[1] + dy, f.b[2] + dx, f.b[3] + dy];
          const c = placeCost(b2, it, i) + Math.abs(ddx) * 0.08 + Math.abs(dy) * 0.1 + Math.abs(sh) * 0.02; if (c < best.c - 1e-6) best = { c, dx, dy }; }
        if (best.dx || best.dy) { f.x += best.dx; f.y += best.dy; f.b = [f.b[0] + best.dx, f.b[1] + best.dy, f.b[2] + best.dx, f.b[3] + best.dy]; } } }
    // 跟前面的字、式子、圖示（含方框裡的字）壓到就往下移；方框本身是容器，不算（標在接腳旁的字本來就貼著符號，不推）
    for (let tries = 0; tries < (typeof it.at === 'string' && it.lock ? 0 : 12); tries++) {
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
/* 一條導線實際畫出來的折線（畫圖和「照畫出來的圖反推電路」共用同一份） */
function wirePoly(B, it, i, g) {
        const pt = (r) => { if (typeof r === 'string' && /^\s*\[?\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\]?\s*$/.test(r)) r = r.replace(/[\[\]\s]/g, '').split(','); if (Array.isArray(r)) return [+r[0], +r[1] + (B.sdy || 0)]; const [sid, pin] = String(r || '').split('.'); const F = symFit(B, sid, g); return F && F.sym ? symPin(F, pin) : null; };
        const dirOf = (r) => { if (Array.isArray(r) || typeof r !== 'string') return null; const [sid, pin] = r.split('.'); const F = symFit(B, sid, g); const c = F && F.sym ? symPin(F, pin) : null; return c ? (Math.abs(c[0] - F.x) >= Math.abs(c[1] - F.y) ? 'h' : 'v') : null; };
        const a = pt(it.from), b = pt(it.to); if (!a || !b) return { a, b, q: null };
        const SW = B._sch && B._sch.wire.get(i); let q = [a]; if (SW) { q = SW.map(v => [v[0], v[1] + (B.sdy || 0)]); } else if (Array.isArray(it.via)) { for (const v of it.via) if (Array.isArray(v)) q.push([+v[0], +v[1] + (B.sdy || 0)]); }
        else if (Math.abs(a[0] - b[0]) > 0.01 && Math.abs(a[1] - b[1]) > 0.01) { const dir = (r) => { if (Array.isArray(r)) return null; const [sid, pin] = String(r || '').split('.'); const j = B.items.findIndex(x => x && String(x.id) === sid); const F = j >= 0 ? B.fit[j] : null; const c = F && F.sym ? symPin(F, pin) : null; return c ? (Math.abs(c[0] - F.x) >= Math.abs(c[1] - F.y) ? 'h' : 'v') : null; };
          const da = dir(it.from), db = dir(it.to); const hFirst = da ? da === 'h' : db ? db !== 'h' : true; q.push(hFirst ? [b[0], a[1]] : [a[0], b[1]]); }   // 從接腳伸出的方向先走（左右的接腳先橫走、上下的先直走）
        if (!SW) q.push(b); if (!SW && Array.isArray(it.via) && it.ortho !== false) { const r = [q[0]]; for (let j = 1; j < q.length; j++) { const u = r[r.length - 1], v = q[j]; if (Math.abs(u[0] - v[0]) > 0.4 && Math.abs(u[1] - v[1]) > 0.4) r.push(j === 1 && dirOf(it.from) === 'v' ? [u[0], v[1]] : j === q.length - 1 && dirOf(it.to) === 'h' ? [u[0], v[1]] : [v[0], u[1]]); r.push(v); } q = r; }   // 電路圖一律橫平豎直：via 之間沒對齊就補轉角
        return { a, b, q, SW };
}
/* 照「畫出來的圖」反推電路，跟導線本來要接的比：數值對不代表圖對，學生看的是圖。
   - 不同接點組的線碰在一起（T 字、端點落在別人線上、平行貼太近）＝圖上看起來短路
   - 不同接點組的線十字交叉＝看不出有沒有接
   - 線穿過不是它兩端的符號、壓到別的元件接腳＝看起來接進那個元件
   回傳問題清單（空＝圖跟電路一致） */
export function drawCheck(B, g) {
  const out = [], items = B && B.items; if (!Array.isArray(items) || !Array.isArray(B.fit)) return out;
  const syms = new Map(); items.forEach((it, i) => { if (it && it.t === 'sym' && it.id != null && B.fit[i] && B.fit[i].sym) syms.set(String(it.id), B.fit[i]); });
  const ref = (r) => { if (typeof r !== 'string' || /^\s*\[?\s*-?[\d.]+\s*,/.test(r)) return null; const d = r.indexOf('.'); if (d < 0) return null; const f = syms.get(r.slice(0, d)); if (!f) return null; const q = pinOf(SYMS[f.sym], r.slice(d + 1)); const pn = q && Object.keys(SYMS[f.sym].pins).find(n => SYMS[f.sym].pins[n] === q); return pn ? r.slice(0, d) + '.' + pn : null; };
  const uf = new Map(), F = (x) => { if (!uf.has(x)) uf.set(x, x); while (uf.get(x) !== x) { uf.set(x, uf.get(uf.get(x))); x = uf.get(x); } return x; }, U = (a, b) => uf.set(F(a), F(b));
  const W = []; items.forEach((it, i) => { if (!it || it.t !== 'wire') return; const P = wirePoly(B, it, i, g); if (!P || !P.q || P.q.length < 2) return; const A = ref(it.from), Bq = ref(it.to), k = 'w' + i; if (A) U(k, A); if (Bq) U(k, Bq);
    W.push({ k, q: P.q, ends: [A, Bq], free: [!A ? P.q[0] : null, !Bq ? P.q[P.q.length - 1] : null], name: it.id != null ? String(it.id) : (it.from + '→' + it.to) }); });
  if (W.length < 2) return out;
  /* 寫座標的端點：照圖（落在哪條線上就是接那條）——那是模型自己畫的 T 字接點 */
  const onSeg = (p, a, b, tol) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-9) return Math.hypot(p[0] - a[0], p[1] - a[1]) < tol; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]) < tol; };
  const onPoly = (p, q, tol) => { for (let j = 1; j < q.length; j++) if (onSeg(p, q[j - 1], q[j], tol)) return true; return false; };
  for (const w of W) for (const p of w.free) if (p) { for (const v of W) if (v !== w && onPoly(p, v.q, 0.3)) U(w.k, v.k); for (const [id, f] of syms) for (const pn of Object.keys(SYMS[f.sym].pins)) { const c = symPin(f, pn); if (c && Math.hypot(c[0] - p[0], c[1] - p[1]) < 0.4) U(w.k, id + '.' + pn); } }
  const net = (k) => F(k), lab = (w) => '「' + w.name + '」';
  const seen = new Set(), add = (m) => { if (!seen.has(m)) { seen.add(m); out.push(m); } };
  const o2 = (p, q, r) => { const v = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return Math.abs(v) < 1e-6 ? 0 : Math.sign(v); };
  const segs = (w) => { const r = []; for (let j = 1; j < w.q.length; j++) r.push([w.q[j - 1], w.q[j]]); return r; };
  for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const a = W[i], b = W[j]; if (net(a.k) === net(b.k)) continue;
    let touch = false, cross = false, close = false;
    for (const [p1, p2] of segs(a)) for (const [p3, p4] of segs(b)) {
      if (onSeg(p3, p1, p2, 0.35) || onSeg(p4, p1, p2, 0.35) || onSeg(p1, p3, p4, 0.35) || onSeg(p2, p3, p4, 0.35)) touch = true;
      else if (o2(p1, p2, p3) * o2(p1, p2, p4) < 0 && o2(p3, p4, p1) * o2(p3, p4, p2) < 0) cross = true;
      else { /* 平行而且貼得很近：畫出來線寬會黏在一起 */
        const h1 = Math.abs(p1[1] - p2[1]) < 1e-6, h2 = Math.abs(p3[1] - p4[1]) < 1e-6, v1 = Math.abs(p1[0] - p2[0]) < 1e-6, v2 = Math.abs(p3[0] - p4[0]) < 1e-6;
        if (h1 && h2 && Math.abs(p1[1] - p3[1]) < 0.9 && Math.min(Math.max(p1[0], p2[0]), Math.max(p3[0], p4[0])) - Math.max(Math.min(p1[0], p2[0]), Math.min(p3[0], p4[0])) > 0.5) close = true;
        if (v1 && v2 && Math.abs(p1[0] - p3[0]) < 0.9 && Math.min(Math.max(p1[1], p2[1]), Math.max(p3[1], p4[1])) - Math.max(Math.min(p1[1], p2[1]), Math.min(p3[1], p4[1])) > 0.5) close = true; } }
    if (touch) add('導線' + lab(a) + '和' + lab(b) + '屬於不同接點，但畫出來碰在一起，看起來像短路');
    else if (close) add('導線' + lab(a) + '和' + lab(b) + '屬於不同接點，但平行貼得太近，看起來接在一起');
    else if (cross) add('導線' + lab(a) + '和' + lab(b) + '十字交叉，看不出有沒有接（電路圖不同接點的線不要交叉）'); }
  /* 線穿過符號本體、壓到不是它接的接腳 */
  for (const w of W) { const own = new Set(w.ends.filter(Boolean).map(r => r.split('.')[0]));
    for (const [id, f] of syms) { const S = SYMS[f.sym], pins = Object.keys(S.pins);
      for (const pn of pins) { const c = symPin(f, pn); if (!c) continue; const pr = id + '.' + pn; if (net(pr) === net(w.k)) continue; if (onPoly(c, w.q, 0.3)) add('導線' + lab(w) + '壓到「' + id + '」的接腳 ' + pn + '，看起來接進去了'); }
      if (own.has(id) || pins.length < 2) continue; const r = f.u * 20 * 0.3; let hit = false;
      for (const [p1, p2] of segs(w)) { const x0 = Math.min(p1[0], p2[0]), x1 = Math.max(p1[0], p2[0]), y0 = Math.min(p1[1], p2[1]), y1 = Math.max(p1[1], p2[1]); if (x1 > f.x - r && x0 < f.x + r && y1 > f.y - r && y0 < f.y + r) hit = true; }
      if (hit) add('導線' + lab(w) + '穿過「' + id + '」，看起來接進那個元件'); } }
  return out;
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
        if (!it.noAxes) { if (x0 < 0 && x1 > 0) { g.moveTo(X(0), by); g.lineTo(X(0), by + bh); } if (y0 < 0 && y1 > 0) { g.moveTo(bx, Y(0)); g.lineTo(bx + bw, Y(0)); } g.stroke(); }
        let f; try { f = compileExpr(it.fn || 'x', ['x']); } catch (e) { B.err = '看板圖「' + (it.id || it.fn) + '」：' + e.message; break; }
        g.strokeStyle = it.color === 'accent' || (it.noAxes && !it.color) ? B.accent : it.color && it.color !== 'ink' ? it.color : ink; if (it.dash) g.setLineDash([2, 1.5]); g.lineWidth = it.w != null ? +it.w : 0.8; g.beginPath(); let on = false; const N = 200;
        for (let j = 0; j <= N * p; j++) { const x = x0 + (x1 - x0) * j / N; let y; try { y = +f(x); } catch (e) { y = NaN; } if (!isFinite(y) || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) { on = false; continue; } const yy = Math.max(by, Math.min(by + bh, Y(y))); if (!on) { g.moveTo(X(x), yy); on = true; } else g.lineTo(X(x), yy); }
        g.stroke(); g.setLineDash([]); break; }
      case 'graph': { const F = B.fit[i]; if (!F) break; const { N, E, fs } = F.GL, sc = F.sc, P = (n) => [F.x + n.x * sc, F.y + n.y * sc], vis = (q) => (+(q && q.k) || 0) <= B.stepTo;
        const byId = new Map(N.map(n => [n.id, n])), hls = new Set([].concat(it.hl == null ? [] : it.hl).map(String)); g.textAlign = 'center'; g.textBaseline = 'middle';
        /* 從節點中心往外，碰到節點邊界的點（圓：半徑；方框：矩形邊） */
        const edgePt = (n, dx, dy) => { const [cx, cy] = P(n), L = Math.hypot(dx, dy) || 1; if (n.circ) { const r = n.w / 2 * sc; return [cx + dx / L * r, cy + dy / L * r]; } const hw = n.w / 2 * sc, hh = n.h / 2 * sc, t = Math.min(hw / Math.max(Math.abs(dx), 1e-9), hh / Math.max(Math.abs(dy), 1e-9)); return [cx + dx * t, cy + dy * t]; };
        const pe = Math.max(0, Math.min(1, (p - 0.35) / 0.65)), lw = Math.max(0.3, fs * sc * 0.09);
        E.forEach((e) => { if (!vis(e.e) || pe <= 0) return; const A = byId.get(e.a), Bn = byId.get(e.b); if (!A || !Bn || !vis(A.n) || !vis(Bn.n)) return; const col = e.e.color === 'accent' || hls.has(e.a + '>' + e.b) ? B.accent : ink; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; g.setLineDash(e.e.dash ? [lw * 3, lw * 2] : []);
          let a, b, c; if (A === Bn) { /* 自己指向自己的箭頭：朝圖的外側畫 */ const [cx, cy] = P(A), r = (A.circ ? A.w / 2 : A.h / 2) * sc, gx = F.x + (F.GL.cx != null ? F.GL.cx : F.GL.w / 2) * sc, gy = F.y + (F.GL.cy != null ? F.GL.cy : F.GL.h / 2) * sc, L0 = Math.hypot(cx - gx, cy - gy), ux = L0 > 1e-6 ? (cx - gx) / L0 : 0, uy = L0 > 1e-6 ? (cy - gy) / L0 : -1, vx = -uy, vy = ux;
            a = [cx + (ux * 0.87 - vx * 0.5) * r, cy + (uy * 0.87 - vy * 0.5) * r]; b = [cx + (ux * 0.87 + vx * 0.5) * r, cy + (uy * 0.87 + vy * 0.5) * r]; c = [cx + ux * r * 3.4, cy + uy * r * 3.4]; }
          else { const [x1, y1] = P(A), [x2, y2] = P(Bn), two = E.some(q => q.a === e.b && q.b === e.a), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, bend = two ? fs * sc * 1.6 : 0;
            const mx = (x1 + x2) / 2 + nx * bend, my = (y1 + y2) / 2 + ny * bend; a = edgePt(A, mx - x1, my - y1); b = edgePt(Bn, mx - x2, my - y2); c = [mx * 2 - (a[0] + b[0]) / 2, my * 2 - (a[1] + b[1]) / 2]; }
          const Q = (t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
          const hd = fs * sc * 0.7, tEnd = pe; g.beginPath(); g.moveTo(a[0], a[1]); for (let t = 0.05; t <= tEnd + 1e-6; t += 0.05) { const q = Q(Math.min(t, tEnd)); g.lineTo(q[0], q[1]); } g.stroke(); g.setLineDash([]);
          if (pe >= 1) { const q1 = Q(0.97), ang = Math.atan2(b[1] - q1[1], b[0] - q1[0]); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - hd * Math.cos(ang - 0.4), b[1] - hd * Math.sin(ang - 0.4)); g.lineTo(b[0] - hd * Math.cos(ang + 0.4), b[1] - hd * Math.sin(ang + 0.4)); g.closePath(); g.fill();
            if (e.e.text) { const m = Q(0.5), t = String(e.e.text), f2 = fs * sc * 0.85; g.font = `500 ${f2}px ${FONT}`; const tw = g.measureText(t).width; g.fillStyle = B.st.paper && !/0\.0\)$/.test(B.st.paper) ? B.st.paper : 'rgba(30,32,36,0.92)'; g.fillRect(m[0] - tw / 2 - f2 * 0.25, m[1] - f2 * 0.62, tw + f2 * 0.5, f2 * 1.24); g.fillStyle = col; g.fillText(t, m[0], m[1]); } } });
        N.forEach((n) => { if (!vis(n.n)) return; const [cx, cy] = P(n), w = n.w * sc, h = n.h * sc, on = hls.has(n.id) || n.n.hl || n.n.color === 'accent'; g.lineWidth = lw * (n.n.final ? 1 : 1);
          g.beginPath(); if (n.circ) g.arc(cx, cy, w / 2, 0, Math.PI * 2 * Math.min(1, p / 0.35)); else if (g.roundRect) g.roundRect(cx - w / 2, cy - h / 2, w, h, h * 0.25); else g.rect(cx - w / 2, cy - h / 2, w, h);
          if (on) { g.fillStyle = B.accent; g.globalAlpha *= 0.9; g.fill(); g.globalAlpha /= 0.9; } g.strokeStyle = on ? B.accent : ink; g.stroke();
          if (n.n.final && n.circ) { g.beginPath(); g.arc(cx, cy, w / 2 - lw * 2.2, 0, Math.PI * 2); g.stroke(); }
          if (n.n.start) { g.beginPath(); g.moveTo(cx - w / 2 - fs * sc * 2.2, cy); g.lineTo(cx - w / 2, cy); g.stroke(); }
          if (p > 0.2) { g.fillStyle = on ? contrastInk(B.accent, ink) : ink; g.font = `600 ${fs * sc}px ${FONT}`; const Ls = n.text.split('\n'); Ls.forEach((l, j) => g.fillText(l, cx, cy + (j - (Ls.length - 1) / 2) * fs * sc * 1.3)); } });
        break; }
      case 'array': { const F = B.fit[i]; if (!F) break; const vals = Array.isArray(it.vals) ? it.vals : [], steps = Array.isArray(it.steps) ? it.steps : [];
        const si = steps.length ? Math.max(0, Math.min(steps.length - 1, (B.stepTo === Infinity ? Infinity : Math.floor(B.stepTo)) - (+it.k || 0))) : -1, S = si >= 0 ? steps[si] || {} : {};
        const idx = (v) => { const out = new Set(); for (const q of [].concat(v == null ? [] : v)) { const m = /^(\d+)\s*[-~]\s*(\d+)$/.exec(String(q)); if (m) { for (let j = +m[1]; j <= +m[2]; j++) out.add(j); } else if (Array.isArray(q) && q.length === 2) { for (let j = +q[0]; j <= +q[1]; j++) out.add(j); } else if (isFinite(+q)) out.add(+q); } return out; };
        const dim = idx(S.dim), hl = idx(S.hl != null ? S.hl : it.hl), ok = idx(S.ok), cs = F.cs, sv = S.vals || vals;
        /* 換到下一步時陣列的值換了位置（交換、插入）：格子從原本的位置沿弧線滑過去，看得出是誰跟誰換 */
        const AS = B._arrS || (B._arrS = {}); let st0 = AS[i]; if (!st0 || st0.si !== si) { st0 = AS[i] = { si, prev: st0 ? st0.sv : sv, sv, t0: now }; }
        const e0 = Math.min(1, (now - st0.t0) / 0.7), e = e0 < 0.5 ? 2 * e0 * e0 : 1 - Math.pow(-2 * e0 + 2, 2) / 2; if (e0 < 1) anim = true;
        const from = []; { const used = new Set(); sv.forEach((v, j) => { if (st0.prev[j] === v && !used.has(j)) { from[j] = j; used.add(j); } }); sv.forEach((v, j) => { if (from[j] != null) return; const q = st0.prev.findIndex((u, k) => u === v && !used.has(k)); from[j] = q >= 0 ? q : j; if (q >= 0) used.add(q); }); }
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = Math.max(0.25, cs * 0.04);
        for (let j = 0; j < F.n; j++) { if (j / F.n > p) break; const mv = (from[j] - j) * (1 - e), x = F.x + (j + mv) * cs, a0 = g.globalAlpha; g.save(); if (from[j] !== j && e < 1) g.translate(0, -Math.sin(Math.PI * e) * cs * 0.7 * (from[j] < j ? 1 : -1)); g.globalAlpha = a0 * (dim.has(j) ? 0.22 : 1);
          if (hl.has(j) || ok.has(j)) { g.fillStyle = ok.has(j) ? '#3fbf7f' : B.accent; g.globalAlpha *= 0.85; g.beginPath(); g.roundRect ? g.roundRect(x + cs * 0.06, F.y + cs * 0.06, cs * 0.88, cs * 0.88, cs * 0.12) : g.rect(x + cs * 0.06, F.y + cs * 0.06, cs * 0.88, cs * 0.88); g.fill(); g.globalAlpha = a0 * (dim.has(j) ? 0.22 : 1); }
          g.strokeStyle = ink; g.beginPath(); g.roundRect ? g.roundRect(x + cs * 0.06, F.y + cs * 0.06, cs * 0.88, cs * 0.88, cs * 0.12) : g.rect(x + cs * 0.06, F.y + cs * 0.06, cs * 0.88, cs * 0.88); g.stroke();
          g.fillStyle = hl.has(j) || ok.has(j) ? contrastInk(ok.has(j) ? '#3fbf7f' : B.accent, ink) : ink; g.font = `600 ${F.fs}px ${FONT}`; g.fillText(String(sv[j] != null ? sv[j] : ''), x + cs / 2, F.y + cs / 2); g.globalAlpha = a0; g.restore(); }
        if (S.ptr && p >= 1) { const by = new Map(); for (const [name, v] of Object.entries(S.ptr)) { const j = +v; if (!isFinite(j)) continue; if (!by.has(j)) by.set(j, []); by.get(j).push(name); }
          for (const [j, names] of by) { const cx = F.x + (j + 0.5) * cs, y0 = F.y + cs * 1.02; g.fillStyle = B.accent; g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx - cs * 0.16, y0 + cs * 0.24); g.lineTo(cx + cs * 0.16, y0 + cs * 0.24); g.closePath(); g.fill();
            g.font = `600 ${F.fs * 0.8}px ${FONT}`; g.fillText(names.join(','), cx, y0 + cs * 0.55); } }
        break; }
      case 'table': { /* 表格：rows=[[...],[...]]，第一列當標題 */
        const F = B.fit[i], rows = it.rows || [], x = F.x, y = F.y, cw2 = F.cw, rh = F.rh, fz = F.fs; g.font = `400 ${fz}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        rows.forEach((r, ri) => { if (ri / rows.length > p) return; const ry = F.ys ? y + F.ys[ri] : y + ri * rh, rr = F.rhs ? F.rhs[ri] : rh; (Array.isArray(r) ? r : [r]).forEach((c, ci) => { g.font = `${ri === 0 ? 700 : 400} ${fz}px ${FONT}`; g.fillStyle = (it.hl || []).some(h => h[0] === ri && h[1] === ci) ? B.accent : ink; const ls = F.L && F.L[ri] && F.L[ri][ci] ? F.L[ri][ci] : [String(c)], lh = fz * 1.22; const cxx = F.cx ? x + F.cx[ci] + (F.cws ? F.cws[ci] : cw2) / 2 : x + ci * cw2 + cw2 / 2; ls.forEach((t, li) => g.fillText(t, cxx, ry + rr / 2 + (li - (ls.length - 1) / 2) * lh)); }); if (ri === 0) { g.lineWidth = 0.35; g.beginPath(); g.moveTo(x, ry + rr); g.lineTo(F.b ? F.b[2] : x + (Array.isArray(r) ? r.length : 1) * cw2, ry + rr); g.stroke(); } });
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
          if (S.txt && !F.lab) { const [tx, ty] = S.txt; g.fillText(lab, F.x + tx * F.u, F.y + (ty - (F.sym === 'vdd' ? 2 : 0)) * F.u); } else if (F.lab) {   // 自動排版的電路：名字放在元件外側（離電路中心遠的那一側），文字橫寫
            let [nx, ny, ccx, ccy] = F.lab; if ((F.x - ccx) * nx + (F.y - ccy) * ny < 0) { nx = -nx; ny = -ny; } const d = 8.5 + (S.txt ? 0 : 0); g.textAlign = Math.abs(nx) > 0.5 ? (nx > 0 ? 'left' : 'right') : 'center';
            if (S.txt) { g.fillText(lab, F.x, F.y); } else g.fillText(lab, F.x + nx * (d - (Math.abs(nx) > 0.5 ? 3 : 0)) * F.u, F.y + ny * d * F.u); } else { const tr = /mos|np/.test(F.sym); if (tr && F.rot % 180 === 0) { g.textAlign = F.flip ? 'left' : 'right'; g.fillText(lab, F.x + (F.flip ? 4 : -4) * F.u, F.y - 6 * F.u); } else { const off = (F.rot % 180 === 0) ? [0, -8.5] : [8.5, 0]; g.fillText(lab, F.x + off[0] * F.u, F.y + off[1] * F.u); } } }
        break; }
      case 'wire': { /* 導線：from／to 寫「符號id.接腳」或 [x,y]；沒給 via 就走直角 */
        const W = wirePoly(B, it, i, g), a = W.a, b = W.b; if (!a || !b) { if (!B._wErr) { B._wErr = 1; const miss = [[it.from, a], [it.to, b]].filter(([r, q]) => !q && !Array.isArray(r)).map(([r]) => { const [sid, pin] = String(r || '').split('.'); const j = B.items.findIndex(x => x && String(x.id) === sid); return j < 0 ? '「' + sid + '」不在這塊看板上（導線要和符號寫在同一塊看板的 items）' : '「' + sid + '」沒有接腳「' + pin + '」（' + (SYMS[(B.fit[j] || {}).sym] ? Object.keys(SYMS[B.fit[j].sym].pins).join(' ') : '') + '）'; }); B.err = '看板導線接不到：' + miss.join('；'); } break; }
        const SW = W.SW; let q = W.q;
        if (p >= 1) B.wq.push({ q: q.slice(), id: it.id != null ? String(it.id) : null, it }); q = partial(q); g.lineWidth = it.w != null ? +it.w : 0.6; g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let j = 1; j < q.length; j++) g.lineTo(q[j][0], q[j][1]); g.stroke();
        /* 接點：同一個接腳接了兩條以上的導線（三條以上導體交會）自動畫實心點 */
        if (p >= 1) { if (!B._jn) { B._jn = new Map(); for (const w of B.items) if (w && w.t === 'wire') for (const r of [w.from, w.to]) if (!Array.isArray(r)) B._jn.set(String(r), (B._jn.get(String(r)) || 0) + 1); }
          if (SW) { for (const d of B._sch.dots) if (q.some(v => Math.hypot(v[0] - d[0], v[1] - d[1] - (B.sdy || 0)) < 0.05)) { g.beginPath(); g.arc(d[0], d[1] + (B.sdy || 0), 0.9, 0, 7); g.fill(); } }
          else [[it.from, a], [it.to, b]].forEach(([r, e]) => { if (it.dot || (!Array.isArray(r) && (B._jn.get(String(r)) || 0) >= 2)) { g.beginPath(); g.arc(e[0], e[1], 0.9, 0, 7); g.fill(); } }); }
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
    for (const w of B.wq) { if (FL.only && !FL.only.has(w.id)) continue; const wc = B.wcur && B.wcur.get(w.it); if (wc && (wc.I === 0 || wc.rel < 0.02)) continue;   // 引擎算出沒有電流的那條不流
      const q = wc && wc.I < 0 ? w.q.slice().reverse() : w.q, segL = [], spw = wc ? sp * (0.3 + 0.7 * wc.rel) : sp; let L = 0; for (let j = 1; j < q.length; j++) { const d = Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]); segL.push(d); L += d; } if (L < 1) continue;
      for (let d0 = (t * spw) % gap; d0 < L; d0 += gap) { let d = d0, j = 0; while (j < segL.length - 1 && d > segL[j]) { d -= segL[j]; j++; } const f = segL[j] ? Math.min(1, d / segL[j]) : 0, x = q[j][0] + (q[j + 1][0] - q[j][0]) * f, y = q[j][1] + (q[j + 1][1] - q[j][1]) * f;
        g.beginPath(); g.arc(x, y, FL.r || 0.9, 0, Math.PI * 2); g.fill(); } }
    g.restore(); anim = true; }
  B.tex.needsUpdate = true; B.dirty = anim; return anim;
}
