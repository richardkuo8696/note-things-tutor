/* 電路的通用檢查與解算（不分題目）：3D 電路（circuit nets、wire through 接點）和看板電路圖（sym＋wire）都先轉成同一種「接線圖」：
   元件 { id, type, pins:[接腳名], val }＋接點組 nets（每組是電學上接在一起的「元件id.接腳」）。
   檢查：元件兩腳接在一起（短路）、電源被導線或零電阻直接接通（電源短路）、接腳沒接（斷路）、電源沒有經過元件接回另一極（沒有回路）。
   解算：線性元件（電阻、電池、電壓／電流源、開關、電表、電感、電容當斷路、二極體與 LED 用分段線性反覆求解）用節點分析（MNA）求每個節點電壓、每個元件電流。
   含電晶體、IC、邏輯閘的電路只做拓撲檢查，不解算（不猜數值）。 */

/* 元件種類：t＝解算用類型；pins＝接腳（順序：第一個是正端／電流流入端）；alias＝常見別名 */
export const PARTS = {
  resistor: { t: 'R', pins: ['a', 'b'] }, res: { t: 'R', pins: ['a', 'b'] },
  inductor: { t: 'L', pins: ['a', 'b'] }, ind: { t: 'L', pins: ['a', 'b'] },
  capacitor: { t: 'C', pins: ['+', '-'] }, cap: { t: 'C', pins: ['a', 'b'] },
  battery: { t: 'V', pins: ['+', '-'] }, bat: { t: 'V', pins: ['p', 'n'] }, vsrc: { t: 'V', pins: ['p', 'n'] }, ac: { t: 'V', pins: ['p', 'n'] },
  isrc: { t: 'I', pins: ['p', 'n'] },
  led: { t: 'D', pins: ['anode', 'cathode'], vf: 2 }, diode: { t: 'D', pins: ['a', 'k'], vf: 0.7 }, zener: { t: 'D', pins: ['a', 'k'], vf: 0.7 },
  switch: { t: 'S', pins: ['a', 'b'] }, sw: { t: 'S', pins: ['a', 'b'] },
  meter: { t: 'M', pins: ['a', 'b'] }, lamp: { t: 'R', pins: ['a', 'b'] }, bulb: { t: 'R', pins: ['a', 'b'] },
  transistor: { t: 'Q', pins: ['e', 'b', 'c'] }, npn: { t: 'Q', pins: ['b', 'c', 'e'] }, pnp: { t: 'Q', pins: ['b', 'c', 'e'] }, nmos: { t: 'Q', pins: ['g', 'd', 's'] }, pmos: { t: 'Q', pins: ['g', 'd', 's'] },
  gnd: { t: 'G', pins: ['t'] }, vdd: { t: 'P', pins: ['b'] },
};
const ALIAS = { p: ['+', 'pos', 'plus', 'a', '1'], n: ['-', 'neg', 'minus', 'b', '2'], '+': ['p', 'pos', 'plus', 'a', '1'], '-': ['n', 'neg', 'minus', 'b', '2'], a: ['1', 'p', '+', 'anode', 'in'], b: ['2', 'n', '-', 'cathode', 'out'], anode: ['a', '+', 'p'], cathode: ['k', 'c', '-', 'n'], k: ['cathode', 'c', '-', 'n', 'b'] };
/* 把模型寫的接腳名對到元件的正式接腳（大小寫、別名都認） */
export function pinOf(part, name) {
  const P = PARTS[part]; if (!P) return String(name); const s = String(name).toLowerCase(); if (P.pins.includes(s)) return s;
  for (const q of P.pins) if ((ALIAS[q] || []).includes(s)) return q; return null;
}

/* 拓撲檢查：comps（id→{type,pins,val}），nets（[[ "id.pin", ... ], ...]）。回傳錯誤訊息陣列（給模型看的中文） */
export function checkCircuit(comps, nets, opt = {}) {
  const errs = [], node = new Map(); let k = 0;
  const uf = new Map(), F = (x) => { while (uf.get(x) !== x) { uf.set(x, uf.get(uf.get(x))); x = uf.get(x); } return x; }, U = (a, b) => { for (const x of [a, b]) if (!uf.has(x)) uf.set(x, x); uf.set(F(a), F(b)); };
  for (const n of nets) { if (n.length === 1) U(n[0], n[0]); for (let i = 1; i < n.length; i++) U(n[0], n[i]); }
  /* 接地、電源端符號：同名的都是同一個節點（電路圖的慣例） */
  const rails = { G: null, P: new Map() };
  for (const [id, c] of comps) { if (c.type === 'G') { const p = id + '.' + c.pins[0]; if (!uf.has(p)) uf.set(p, p); if (rails.G) U(rails.G, p); else rails.G = p; }
    if (c.type === 'P') { const p = id + '.' + c.pins[0], key = String(c.label || 'VDD'); if (!uf.has(p)) uf.set(p, p); if (rails.P.has(key)) U(rails.P.get(key), p); else rails.P.set(key, p); } }
  const nodeOf = (pin) => { if (!uf.has(pin)) return null; const r = F(pin); if (!node.has(r)) node.set(r, k++); return node.get(r); };
  const cnt = new Map(); for (const x of uf.keys()) { const r = F(x); cnt.set(r, (cnt.get(r) || 0) + 1); }
  for (const [id, c] of comps) {
    if (c.type === 'G' || c.type === 'P') continue;
    const ps = c.pins.map(p => id + '.' + p), ns = ps.map(nodeOf);
    const wired = ns.filter(x => x != null).length; if (!wired) continue;   // 完全沒接的元件（只是擺著看）不管
    if (!opt.lenient) ps.forEach((p, i) => { if (ns[i] == null || cnt.get(F(p)) < 2) errs.push('斷路：「' + id + '」的接腳「' + c.pins[i] + '」沒有接到任何東西'); });
    if (c.pins.length === 2 && ns[0] != null && ns[0] === ns[1] && c.type !== 'S') errs.push(c.type === 'V' ? '電源短路：「' + id + '」的兩極直接接在同一個接點' : '短路：「' + id + '」的兩支腳接在同一個接點（' + c.pins.join('、') + '），電流不會經過它');
  }
  /* 電源：兩極之間要有一條經過其他元件的路（回路），而且不可以只經過導線、閉合開關、電流表（電源短路） */
  const edges = []; for (const [id, c] of comps) { if (c.pins.length < 2 || c.type === 'G' || c.type === 'P') continue; const ns = c.pins.map(p => nodeOf(id + '.' + p)); if (ns.some(x => x == null)) continue;
    for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) edges.push({ id, a: ns[i], b: ns[j], zero: c.type === 'L' || (c.type === 'S' && c.val !== 0) || (c.type === 'M' && /^a/i.test(String(c.kind || ''))), open: c.type === 'S' && c.val === 0 }); /* 電容在拓撲上算通路（交流、充放電都會流），只有打開的開關是斷的 */ }
  const reach = (s, t, skip, zeroOnly) => { const seen = new Set([s]), st = [s]; while (st.length) { const x = st.pop(); if (x === t) return true; for (const e of edges) { if (e.id === skip || e.open || (zeroOnly && !e.zero)) continue; const y = e.a === x ? e.b : e.b === x ? e.a : null; if (y != null && !seen.has(y)) { seen.add(y); st.push(y); } } } return false; };
  for (const [id, c] of comps) { if (c.type !== 'V' && c.type !== 'I') continue; const a = nodeOf(id + '.' + c.pins[0]), b = nodeOf(id + '.' + c.pins[1]); if (a == null || b == null) continue;
    if (a === b) continue;   // 兩極同一點已在上面報過短路
    if (c.type === 'V' && reach(a, b, id, true)) errs.push('電源短路：「' + id + '」的兩極只經過導線（或閉合開關、電流表）就接在一起');
    else if (!reach(a, b, id, false)) errs.push('沒有形成回路：「' + id + '」的兩極沒有經過元件接回來，電流流不動'); }
  return { errs: [...new Set(errs)], nodeOf, nodes: k };
}

/* 節點分析（MNA）：只含能解的元件才解。回傳 { ok, I: Map(元件id → 從第一支腳流進、第二支腳流出的電流), V: 節點電壓 } */
export function solveCircuit(comps, nets) {
  const chk = checkCircuit(comps, nets, { lenient: true }); const nodeOf = chk.nodeOf;
  for (const [, c] of comps) if (c.type === 'Q') return { ok: false, why: '含電晶體，只檢查接法不解算' };
  const els = []; let gnd = null;
  for (const [id, c] of comps) { if (c.type === 'P') return { ok: false, why: '含電源端符號，只檢查接法' }; const ns = c.pins.map(p => nodeOf(id + '.' + p)); if (c.type === 'G') { if (ns[0] != null) gnd = ns[0]; continue; } if (ns.some(x => x == null)) continue; els.push({ id, c, a: ns[0], b: ns[1] }); }
  if (!els.some(e => e.c.type === 'V' || e.c.type === 'I')) return { ok: false, why: '沒有電源' };
  if (gnd == null) { const v = els.find(e => e.c.type === 'V' || e.c.type === 'I'); gnd = v.b; }
  const N = chk.nodes, idx = (n) => (n === gnd ? -1 : n < gnd ? n : n - 1), nn = N - 1, vs = els.filter(e => e.c.type === 'V');
  const dOn = new Map(els.filter(e => e.c.type === 'D').map(e => [e.id, true]));
  let sol = null;
  for (let it = 0; it < 12; it++) {
    const M = nn + vs.length, A = Array.from({ length: M }, () => new Float64Array(M + 1));
    const G = (a, b, g) => { const i = idx(a), j = idx(b); if (i >= 0) A[i][i] += g; if (j >= 0) A[j][j] += g; if (i >= 0 && j >= 0) { A[i][j] -= g; A[j][i] -= g; } };
    const Iinj = (n, I) => { const i = idx(n); if (i >= 0) A[i][M] += I; };
    for (let i = 0; i < nn; i++) A[i][i] += 1e-12;   // 浮接節點不讓矩陣奇異
    for (const e of els) { const t = e.c.type, R = (r) => G(e.a, e.b, 1 / Math.max(1e-6, r));
      if (t === 'R') R(+e.c.val > 0 ? +e.c.val : 100); else if (t === 'L') R(1e-3); else if (t === 'C') R(1e12);
      else if (t === 'S') R(e.c.val === 0 ? 1e12 : 1e-3); else if (t === 'M') R(/^v/i.test(String(e.c.kind || '')) ? 1e7 : /^a/i.test(String(e.c.kind || '')) ? 1e-2 : 50);
      else if (t === 'I') { const I = +e.c.val || 0.01; Iinj(e.a, I); Iinj(e.b, -I); }   // 電流源把電流從第一支腳（p）推出去
      else if (t === 'D') { if (dOn.get(e.id)) { const vf = e.c.vf || 0.7, rs = 10; G(e.a, e.b, 1 / rs); Iinj(e.a, vf / rs); Iinj(e.b, -vf / rs); } else R(1e12); } }
    vs.forEach((e, k) => { const r = nn + k, i = idx(e.a), j = idx(e.b); if (i >= 0) { A[i][r] += 1; A[r][i] += 1; } if (j >= 0) { A[j][r] -= 1; A[r][j] -= 1; } A[r][M] = +e.c.val > 0 ? +e.c.val : 1.5; });
    /* 高斯消去 */
    for (let c = 0; c < M; c++) { let p = c; for (let r = c + 1; r < M; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-18) return { ok: false, why: '電路解不出來（可能是電源並聯或迴路矛盾）' }; [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < M; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let q = c; q <= M; q++) A[r][q] -= f * A[c][q]; } }
    const x = A.map((row, i) => row[M] / row[i]), V = (n) => (n === gnd ? 0 : x[idx(n)]);
    let changed = false; for (const e of els) if (e.c.type === 'D') { const vd = V(e.a) - V(e.b), on = dOn.get(e.id), want = on ? vd >= (e.c.vf || 0.7) - 1e-9 : vd > (e.c.vf || 0.7); if (want !== on) { dOn.set(e.id, want); changed = true; } }
    sol = { x, V }; if (!changed) break; }
  const I = new Map(); const { V, x } = sol;
  for (const e of els) { const t = e.c.type, dv = V(e.a) - V(e.b); let i = 0;
    if (t === 'R') i = dv / (+e.c.val > 0 ? +e.c.val : 100); else if (t === 'L') i = dv / 1e-3; else if (t === 'C') i = 0; else if (t === 'S') i = e.c.val === 0 ? 0 : dv / 1e-3;
    else if (t === 'M') i = dv / (/^v/i.test(String(e.c.kind || '')) ? 1e7 : /^a/i.test(String(e.c.kind || '')) ? 1e-2 : 50); else if (t === 'I') i = -(+e.c.val || 0.01);
    else if (t === 'D') i = dOn.get(e.id) ? (dv - (e.c.vf || 0.7)) / 10 : 0; else if (t === 'V') i = x[nn + vs.indexOf(e)];   // 電壓源：從 + 腳流進電源（供電時是負的，代表電流從 + 腳流出到外面）
    I.set(e.id, Math.abs(i) < 1e-12 ? 0 : i); }
  return { ok: true, I, V, nodeOf, dOn };
}
