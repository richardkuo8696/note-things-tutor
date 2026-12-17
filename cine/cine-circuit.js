/* 電路的通用檢查與解算（不分題目）：3D 電路（circuit nets、wire through 接點）和看板電路圖（sym＋wire）都先轉成同一種「接線圖」：
   元件 { id, type, pins:[接腳名], val }＋接點組 nets（每組是電學上接在一起的「元件id.接腳」）。
   檢查：元件兩腳接在一起（短路）、電源被導線或零電阻直接接通（電源短路）、接腳沒接（斷路）、電源沒有經過元件接回另一極（沒有回路）。
   解算：線性元件（電阻、電池、電壓／電流源、開關、電表、電感、電容（直流時電容斷路、電感短路；給狀態時做暫態一步）、二極體與 LED 用分段線性反覆求解）用節點分析（MNA）求每個節點電壓、每個元件電流。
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
  meter: { t: 'M', pins: ['a', 'b'] }, lamp: { t: 'R', pins: ['a', 'b'] }, motor: { t: 'R', pins: ['a', 'b'] }, bulb: { t: 'R', pins: ['a', 'b'] },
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
  const reach = (s, t, skip, zeroOnly) => { const seen = new Set([s]), st = [s]; while (st.length) { const x = st.pop(); if (x === t) return true; for (const e of edges) { if (e.id === skip || (zeroOnly && (e.open || !e.zero))) continue;   /* 回路：打開的開關也算一條路（畫成打開是等一下要按下去）；電源短路才只看接通的 */ const y = e.a === x ? e.b : e.b === x ? e.a : null; if (y != null && !seen.has(y)) { seen.add(y); st.push(y); } } } return false; };
  for (const [id, c] of comps) { if (c.type !== 'V' && c.type !== 'I') continue; const a = nodeOf(id + '.' + c.pins[0]), b = nodeOf(id + '.' + c.pins[1]); if (a == null || b == null) continue;
    if (a === b) continue;   // 兩極同一點已在上面報過短路
    if (c.type === 'V' && reach(a, b, id, true)) errs.push('電源短路：「' + id + '」的兩極只經過導線（或閉合開關、電流表）就接在一起');
    else if (!reach(a, b, id, false)) errs.push('沒有形成回路：「' + id + '」的兩極沒有經過元件接回來，電流流不動'); }
  return { errs: [...new Set(errs)], nodeOf, nodes: k };
}

const srcV = (c) => (c.z ? 0 : +c.val > 0 ? +c.val : 1.5), srcI = (c) => (c.z ? 0 : +c.val || 0.01);
/* 節點分析（MNA）：只含能解的元件才解。回傳 { ok, I: Map(元件id → 從第一支腳流進、第二支腳流出的電流), V: 節點電壓 }
   st＝{ dt, vc: Map(電容id→電壓), il: Map(電感id→電流) } 時做暫態一步（後向尤拉：電容＝電導 C/dt 並聯電流源、電感＝電導 dt/L 並聯電流源），
   回傳的 vc／il 是這一步之後的狀態；沒有 st 就是直流穩態（電容斷路、電感短路） */
export function solveCircuit(comps, nets, st = null) {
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
      if (t === 'R') R(+e.c.val > 0 ? +e.c.val : 100);
      else if (t === 'L') { if (st) { const g = st.dt / (e.c.cap || 0.01), i0 = st.il.get(e.id) || 0; G(e.a, e.b, g); Iinj(e.a, -i0); Iinj(e.b, i0); } else R(1e-3); }
      else if (t === 'C') { if (st) { const g = (e.c.cap || 1e-4) / st.dt, v0 = st.vc.get(e.id) || 0; G(e.a, e.b, g); Iinj(e.a, g * v0); Iinj(e.b, -g * v0); } else R(1e12); }
      else if (t === 'S') R(e.c.val === 0 ? 1e12 : 1e-3); else if (t === 'M') R(/^v/i.test(String(e.c.kind || '')) ? 1e7 : /^a/i.test(String(e.c.kind || '')) ? 1e-2 : 50);
      else if (t === 'I') { const I = srcI(e.c); Iinj(e.a, I); Iinj(e.b, -I); }   // 電流源把電流從第一支腳（p）推出去
      else if (t === 'D') { if (dOn.get(e.id)) { const vf = e.c.vf || 0.7, rs = 10; G(e.a, e.b, 1 / rs); Iinj(e.a, vf / rs); Iinj(e.b, -vf / rs); } else R(1e12); } }
    vs.forEach((e, k) => { const r = nn + k, i = idx(e.a), j = idx(e.b); if (i >= 0) { A[i][r] += 1; A[r][i] += 1; } if (j >= 0) { A[j][r] -= 1; A[r][j] -= 1; } A[r][M] = srcV(e.c); });
    /* 高斯消去 */
    for (let c = 0; c < M; c++) { let p = c; for (let r = c + 1; r < M; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-18) return { ok: false, why: '電路解不出來（可能是電源並聯或迴路矛盾）' }; [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < M; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let q = c; q <= M; q++) A[r][q] -= f * A[c][q]; } }
    const x = A.map((row, i) => row[M] / row[i]), V = (n) => (n === gnd ? 0 : x[idx(n)]);
    let changed = false; for (const e of els) if (e.c.type === 'D') { const vd = V(e.a) - V(e.b), on = dOn.get(e.id), want = on ? vd >= (e.c.vf || 0.7) - 1e-9 : vd > (e.c.vf || 0.7); if (want !== on) { dOn.set(e.id, want); changed = true; } }
    sol = { x, V }; if (!changed) break; }
  const I = new Map(); const { V, x } = sol;
  for (const e of els) { const t = e.c.type, dv = V(e.a) - V(e.b); let i = 0;
    if (t === 'R') i = dv / (+e.c.val > 0 ? +e.c.val : 100);
    else if (t === 'L') i = st ? (st.il.get(e.id) || 0) + st.dt / (e.c.cap || 0.01) * dv : dv / 1e-3;
    else if (t === 'C') i = st ? (e.c.cap || 1e-4) / st.dt * (dv - (st.vc.get(e.id) || 0)) : 0; else if (t === 'S') i = e.c.val === 0 ? 0 : dv / 1e-3;
    else if (t === 'M') i = dv / (/^v/i.test(String(e.c.kind || '')) ? 1e7 : /^a/i.test(String(e.c.kind || '')) ? 1e-2 : 50); else if (t === 'I') i = -srcI(e.c);
    else if (t === 'D') i = dOn.get(e.id) ? (dv - (e.c.vf || 0.7)) / 10 : 0; else if (t === 'V') i = x[nn + vs.indexOf(e)];   // 電壓源：從 + 腳流進電源（供電時是負的，代表電流從 + 腳流出到外面）
    I.set(e.id, Math.abs(i) < 1e-12 ? 0 : i); }
  let vc = null, il = null; if (st) { vc = new Map(); il = new Map(); for (const e of els) { if (e.c.type === 'C') vc.set(e.id, V(e.a) - V(e.b)); if (e.c.type === 'L') il.set(e.id, I.get(e.id) || 0); } }
  return { ok: true, I, V, nodeOf, dOn, vc, il };
}

/* 每個電容、電感的時間常數（不分題目）：把它換成 1 V 測試電源、其他電源歸零、其他電容斷路／電感短路，量到的電流 → 它看出去的等效電阻 R，
   τ＝R·C 或 L／R。看不到電阻（τ 無限大，例如開關打開）就不算。給引擎決定暫態要放慢多少倍才看得見 */
export function timeConstants(comps, nets) {
  const out = new Map();
  for (const [id, c] of comps) { if (c.type !== 'C' && c.type !== 'L') continue;
    const m = new Map(); for (const [k, d] of comps) m.set(k, k === id ? { type: 'V', pins: d.pins, val: 1 } : d.type === 'V' || d.type === 'I' ? Object.assign({}, d, { z: 1 }) : d);
    const s = solveCircuit(m, nets); if (!s.ok) continue; const i = Math.abs(s.I.get(id) || 0); if (i < 1e-9) continue;
    const R = 1 / i; out.set(id, c.type === 'C' ? R * (c.cap || 1e-4) : (c.cap || 0.01) / R); }
  return out;
}

/* 電路擺位（不分題目，像課本的電路圖）：每個 net（接在一起的那組接點）是一個節點，每個兩腳元件是連接兩個節點的一條「橫平豎直」的線
   （直線、L 形、或往外繞的 ㄈ 形），元件放在那條線最長的一段中間。在小方格上同時找節點位置和每條線的走法：
   線之間不交叉、不疊在一起、不穿過別的節點、元件不重疊；其次轉彎少、總長短、離模型原本畫的位置近。
   comps：[{ id, nets:[兩支腳的 net 編號] }]（三腳以上的元件不在這裡排），nNets，init：[{x,z}|null]（格子單位）。
   回傳 nodes[{x,z}]、routes Map(id → 折線 [{x,z}...]，從第一支腳的節點走到第二支腳的節點)、comps Map(id → {x,z,dir:{x,z},seg})、cost */
export function layoutCircuit(comps, nNets, init = []) {
  const edges = comps.filter(c => c.nets.length === 2 && c.nets[0] !== c.nets[1]).map(c => ({ a: c.nets[0], b: c.nets[1], c }));
  const G = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(nNets)) + 1));
  let seed = 987654; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  /* 一條邊的走法：0 直線（同一行／列才行）、1–2 L 形、3+ 往外繞（兩個彎，m 是繞到哪一行／列） */
  const route = (A, B, r) => { const t = r.t; if (t === 0) return [A, B]; if (t === 1) return [A, { x: B.x, z: A.z }, B]; if (t === 2) return [A, { x: A.x, z: B.z }, B];
    if (t === 3) return [A, { x: A.x, z: r.m }, { x: B.x, z: r.m }, B]; return [A, { x: r.m, z: A.z }, { x: r.m, z: B.z }, B]; };
  const clean = (P) => { const q = [P[0]]; for (let k = 1; k < P.length; k++) { const l = q[q.length - 1]; if (P[k].x !== l.x || P[k].z !== l.z) q.push(P[k]); } const o = [q[0]]; for (let k = 1; k < q.length - 1; k++) { const a = o[o.length - 1], b = q[k], c = q[k + 1]; if ((a.x === b.x && b.x === c.x) || (a.z === b.z && b.z === c.z)) continue; o.push(b); } if (q.length > 1) o.push(q[q.length - 1]); return o; };
  const diag = (P) => P.some((v, k) => k && v.x !== P[k - 1].x && v.z !== P[k - 1].z);
  const segs = (P) => { const S = []; for (let k = 1; k < P.length; k++) S.push([P[k - 1], P[k]]); return S; };
  const inside = (v, a, b) => v > Math.min(a, b) && v < Math.max(a, b), within = (v, a, b) => v >= Math.min(a, b) && v <= Math.max(a, b);
  /* 兩段（都是橫或直）有沒有打架：交叉、T 字碰到、疊在同一條線上；共用的端點（同一個節點）不算 */
  const clash = (s, t, shared) => { const [a, b] = s, [c, d] = t; const sh = a.x === b.x, th = c.x === d.x;   // sh：s 是直的（x 固定）
    const isEnd = (p) => shared.some(q => q.x === p.x && q.z === p.z);
    if (sh === th) { if (sh ? a.x !== c.x : a.z !== c.z) return false; const k = sh ? 'z' : 'x', lo = Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k])), hi = Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k])); if (hi > lo) return true; if (hi === lo) { const p = sh ? { x: a.x, z: lo } : { x: lo, z: a.z }; return !isEnd(p); } return false; }
    const V = sh ? s : t, Hs = sh ? t : s; const x = V[0].x, z = Hs[0].z; if (!within(x, Hs[0].x, Hs[1].x) || !within(z, V[0].z, V[1].z)) return false; return !isEnd({ x, z }); };
  const st = { P: [], R: edges.map(() => ({ t: 1, m: 0 })) };
  const used = new Set(); for (let n = 0; n < nNets; n++) { const t = init[n] || { x: (G - 1) / 2, z: (G - 1) / 2 }; let best = null, bd = Infinity; for (let x = 0; x < G; x++) for (let z = 0; z < G; z++) if (!used.has(x + ',' + z)) { const d = (x - t.x) ** 2 + (z - t.z) ** 2 + rnd() * 1e-3; if (d < bd) { bd = d; best = { x, z }; } } st.P.push(best); used.add(best.x + ',' + best.z); }
  const geo = (S) => edges.map((e, i) => clean(route(S.P[e.a], S.P[e.b], S.R[i])));
  const compSeg = (P) => { let bi = 0, bl = -1; const n = P.length - 1; segs(P).forEach(([a, b], k) => { const l = Math.abs(a.x - b.x) + Math.abs(a.z - b.z) - Math.abs(k - (n - 1) / 2) * 1e-3; if (l > bl) { bl = l; bi = k; } }); return { k: bi, L: Math.round(bl) }; };   // 最長的一段；一樣長選中間那段（ㄈ 形的元件在橫的那段上）
  /* 每一段屬於誰：元件那一段只屬於元件；元件之前那幾段是第一支腳的 net、之後是第二支腳的 net。同一個 net 的線可以疊在一起、碰在一起（本來就是同一條導體，交會處畫實心點） */
  const tag = (P, i) => { const k = compSeg(P).k; return segs(P).map((sg, j) => ({ sg, net: j < k ? edges[i].a : j > k ? edges[i].b : -1 - i })); };
  const onSegP = (p, a, b) => (a.x === b.x && p.x === a.x && within(p.z, a.z, b.z)) || (a.z === b.z && p.z === a.z && within(p.x, a.x, b.x));
  const cost = (S) => { const Gm = geo(S); let c = 0; const all = Gm.map(tag);
    for (let i = 0; i < edges.length; i++) { const P = Gm[i]; c += (P.length - 2) * 2.5; for (const { sg: [a, b] } of all[i]) c += Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
      const cs = compSeg(P); if (cs.L < 1) c += 40;
      for (let n = 0; n < nNets; n++) for (const { sg: [a, b], net } of all[i]) { if (net === n) continue; const p = S.P[n]; if (onSegP(p, a, b) && !((n === edges[i].a && p.x === P[0].x && p.z === P[0].z) || (n === edges[i].b && p.x === P[P.length - 1].x && p.z === P[P.length - 1].z))) c += 100; }
      for (let j = i + 1; j < edges.length; j++) { const sh = [edges[i].a, edges[i].b].filter(n => n === edges[j].a || n === edges[j].b).map(n => S.P[n]);
        for (const s of all[i]) for (const t of all[j]) { if (s.net >= 0 && s.net === t.net) continue;
          const ex = (x, y, ei) => x.net < 0 && y.net >= 0 ? (y.net === edges[ei].a ? [x.sg[0]] : y.net === edges[ei].b ? [x.sg[1]] : []) : [];   // 元件那段的端點就是它的接腳：同一個 net 的線接在那裡是對的
          if (clash(s.sg, t.sg, sh.concat(ex(s, t, i), ex(t, s, j)))) c += 100; } } }
    /* 元件中點不可以重疊 */
    const mids = new Set(); Gm.forEach(P => { const { k } = compSeg(P), [a, b] = segs(P)[k], m = (a.x + b.x) / 2 + ',' + (a.z + b.z) / 2; if (mids.has(m)) c += 100; mids.add(m); });
    for (let n = 0; n < nNets; n++) if (init[n]) c += 0.6 * (Math.abs(S.P[n].x - init[n].x) + Math.abs(S.P[n].z - init[n].z));
    return c; };
  const fixR = (S, i) => { const A = S.P[edges[i].a], B = S.P[edges[i].b], r = S.R[i]; if (r.t === 0 && A.x !== B.x && A.z !== B.z) r.t = 1; };
  const copy = (S) => ({ P: S.P.map(p => ({ ...p })), R: S.R.map(r => ({ ...r })) });
  for (let i = 0; i < edges.length; i++) { const A = st.P[edges[i].a], B = st.P[edges[i].b]; st.R[i] = { t: A.x === B.x || A.z === B.z ? 0 : 1, m: 0 }; }
  let cur = cost(st), best = copy(st), bestC = cur; const ITER = 20000;
  for (let it = 0; it < ITER && bestC > 0; it++) { const T = 25 * (1 - it / ITER) + 0.05, S = copy(st);
    if (rnd() < 0.5 && edges.length) { const i = Math.floor(rnd() * edges.length), t = Math.floor(rnd() * 5); S.R[i] = { t, m: Math.floor(rnd() * (G + 4)) - 2 }; fixR(S, i); }
    else { const n = Math.floor(rnd() * nNets), nx = Math.floor(rnd() * G), nz = Math.floor(rnd() * G), o = S.P.findIndex(p => p.x === nx && p.z === nz); if (o >= 0) S.P[o] = { ...S.P[n] }; S.P[n] = { x: nx, z: nz };
      edges.forEach((e, i) => { if (e.a === n || e.b === n || e.a === o || e.b === o) { const A = S.P[e.a], B = S.P[e.b]; if (A.x === B.x || A.z === B.z) S.R[i] = { t: 0, m: 0 }; else if (S.R[i].t === 0) S.R[i].t = 1; } }); }
    const c2 = cost(S); if (c2 <= cur || rnd() < Math.exp((cur - c2) / T)) { st.P = S.P; st.R = S.R; cur = c2; if (c2 < bestC) { bestC = c2; best = copy(S); } } }
  const Gm = geo(best), routes = new Map(), out = new Map();
  edges.forEach((e, i) => { const P = Gm[i]; routes.set(e.c.id, P); const { k } = compSeg(P), [a, b] = segs(P)[k], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; out.set(e.c.id, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, dir: { x: (b.x - a.x) / L, z: (b.z - a.z) / L }, seg: k }); });
  return { nodes: best.P, routes, comps: out, cost: bestC, G };
}
