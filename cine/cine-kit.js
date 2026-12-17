/* 程式產生的教學物件（各科常用、免費素材裡很少的那些）：化學器材、分子與原子、電子元件、細胞、DNA、3C、磁鐵、行星。
   每個 build(T, mat, opt) 回傳一個 Group，單位公尺，原點在底面中心。opt 是模型給的參數（例如分子式、電阻色環）。
   搜尋時跟素材庫一起比對：名字（英文）＋中文名。 */
const G = (T) => new T.Group();
function add(T, g, geo, m, x = 0, y = 0, z = 0) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
const lathe = (T, pts, seg = 48) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
/* 玻璃容器：外壁＋內壁（有厚度）＋可選的液體 */
function glassware(T, mat, prof, liquid, opt) {
  const g = G(T), w = 0.0018;
  const outer = prof, inner = prof.map(([r, y]) => [Math.max(0, r - w), Math.max(w, y)]).reverse();
  /* 外壁從軸心的杯底開始、內壁收回軸心：杯底是封閉的（不然從低角度看杯子沒有底） */
  const close = (a, b) => (a[0] > 0 ? [b] : []);
  add(T, g, lathe(T, close(outer[0], [0, outer[0][1]]).concat(outer, inner, close(inner[inner.length - 1], [0, inner[inner.length - 1][1]]))), mat('glass'));
  const lv = opt.level != null ? +opt.level : liquid;
  if (lv > 0) { const top = prof[prof.length - 1][1] * lv; const pts = [[0, w]]; for (const [r, y] of prof) { if (y > top) { pts.push([Math.max(0, interp(prof, top) - w * 1.6), top]); break; } pts.push([Math.max(0, r - w * 1.6), Math.max(w, y)]); } pts.push([0, top]); add(T, g, lathe(T, pts), mat('water', opt.color || '#7fc3ff')); }
  return g;
}
function interp(prof, y) { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / Math.max(1e-6, y1 - y0); } return prof[prof.length - 1][0]; }

/* 元素顏色與大小（CPK 配色） */
const EL = { H: ['#f4f4f4', 0.31], C: ['#3a3a3a', 0.5], N: ['#3b5bdb', 0.48], O: ['#e03131', 0.46], F: ['#94d82d', 0.42], Cl: ['#2f9e44', 0.6], Br: ['#a5482a', 0.66], I: ['#7048e8', 0.72], S: ['#f2c94c', 0.6], P: ['#f08c00', 0.6], Na: ['#845ef7', 0.75], K: ['#7048e8', 0.85], Ca: ['#868e96', 0.8], Mg: ['#66a80f', 0.7], Fe: ['#d9480f', 0.7], Cu: ['#c2703d', 0.68], Zn: ['#868e96', 0.68], Si: ['#c9a227', 0.62], He: ['#99e9f2', 0.3], Ne: ['#74c0fc', 0.35], Li: ['#cc5de8', 0.65], B: ['#ffa8a8', 0.5], Al: ['#adb5bd', 0.66] };
/* 常見分子：原子 [元素, x, y, z]（單位埃）、鍵 [i, j, 鍵數] */
const MOL = {
  h2o: { z: '水 H2O', a: [['O', 0, 0, 0], ['H', 0.76, 0.59, 0], ['H', -0.76, 0.59, 0]], b: [[0, 1], [0, 2]] },
  co2: { z: '二氧化碳 CO2', a: [['C', 0, 0, 0], ['O', 1.16, 0, 0], ['O', -1.16, 0, 0]], b: [[0, 1, 2], [0, 2, 2]] },
  ch4: { z: '甲烷 CH4', a: [['C', 0, 0, 0], ['H', 0.63, 0.63, 0.63], ['H', -0.63, -0.63, 0.63], ['H', -0.63, 0.63, -0.63], ['H', 0.63, -0.63, -0.63]], b: [[0, 1], [0, 2], [0, 3], [0, 4]] },
  nh3: { z: '氨 NH3', a: [['N', 0, 0.12, 0], ['H', 0.94, -0.26, 0], ['H', -0.47, -0.26, 0.81], ['H', -0.47, -0.26, -0.81]], b: [[0, 1], [0, 2], [0, 3]] },
  o2: { z: '氧氣 O2', a: [['O', -0.6, 0, 0], ['O', 0.6, 0, 0]], b: [[0, 1, 2]] },
  h2: { z: '氫氣 H2', a: [['H', -0.37, 0, 0], ['H', 0.37, 0, 0]], b: [[0, 1]] },
  n2: { z: '氮氣 N2', a: [['N', -0.55, 0, 0], ['N', 0.55, 0, 0]], b: [[0, 1, 3]] },
  hcl: { z: '氯化氫 HCl', a: [['Cl', 0, 0, 0], ['H', 1.27, 0, 0]], b: [[0, 1]] },
  nacl: { z: '氯化鈉 NaCl 晶格', lattice: true },
  c2h6: { z: '乙烷 C2H6', a: [['C', -0.77, 0, 0], ['C', 0.77, 0, 0], ['H', -1.16, 1.02, 0], ['H', -1.16, -0.51, 0.88], ['H', -1.16, -0.51, -0.88], ['H', 1.16, -1.02, 0], ['H', 1.16, 0.51, 0.88], ['H', 1.16, 0.51, -0.88]], b: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [1, 6], [1, 7]] },
  c2h4: { z: '乙烯 C2H4', a: [['C', -0.67, 0, 0], ['C', 0.67, 0, 0], ['H', -1.23, 0.92, 0], ['H', -1.23, -0.92, 0], ['H', 1.23, 0.92, 0], ['H', 1.23, -0.92, 0]], b: [[0, 1, 2], [0, 2], [0, 3], [1, 4], [1, 5]] },
  c2h2: { z: '乙炔 C2H2', a: [['C', -0.6, 0, 0], ['C', 0.6, 0, 0], ['H', -1.66, 0, 0], ['H', 1.66, 0, 0]], b: [[0, 1, 3], [0, 2], [1, 3]] },
  ethanol: { z: '乙醇 C2H5OH', a: [['C', -1.17, -0.4, 0], ['C', 0.17, 0.32, 0], ['O', 1.2, -0.62, 0], ['H', -1.97, 0.33, 0], ['H', -1.27, -1.04, 0.88], ['H', -1.27, -1.04, -0.88], ['H', 0.26, 0.97, 0.88], ['H', 0.26, 0.97, -0.88], ['H', 2.04, -0.15, 0]], b: [[0, 1], [1, 2], [0, 3], [0, 4], [0, 5], [1, 6], [1, 7], [2, 8]] },
  benzene: { z: '苯 C6H6', ring: true },
  glucose: { z: '葡萄糖（環狀，示意）', ring: 'glucose' },
};
function molecule(T, mat, opt) {
  const key = String(opt.formula || opt.mol || 'h2o').toLowerCase().replace(/[^a-z0-9]/g, '');
  const alias = { water: 'h2o', carbondioxide: 'co2', methane: 'ch4', ammonia: 'nh3', oxygen: 'o2', hydrogen: 'h2', nitrogen: 'n2', ethane: 'c2h6', ethene: 'c2h4', ethylene: 'c2h4', ethyne: 'c2h2', acetylene: 'c2h2', c2h5oh: 'ethanol', c6h6: 'benzene', c6h12o6: 'glucose', saltcrystal: 'nacl', salt: 'nacl', sodiumchloride: 'nacl' };
  let M = MOL[alias[key] || key];
  if (!M) M = MOL.h2o;
  let A = M.a, Bd = M.b;
  if (M.ring) { A = []; Bd = []; for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; A.push(['C', 1.39 * Math.cos(t), 1.39 * Math.sin(t), 0]); } for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; A.push([M.ring === 'glucose' && i === 0 ? 'O' : 'H', 2.47 * Math.cos(t), 2.47 * Math.sin(t), 0]); Bd.push([i, (i + 1) % 6, i % 2 ? 1 : 2], [i, i + 6]); } if (M.ring === 'glucose') Bd = Bd.map(b => [b[0], b[1]]); }
  if (M.lattice) { A = []; Bd = []; const n = 3, d = 1.4; const id = (x, y, z) => (x * n + y) * n + z; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) A.push([(x + y + z) % 2 ? 'Cl' : 'Na', (x - 1) * d, (y - 1) * d, (z - 1) * d]); for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) { if (x + 1 < n) Bd.push([id(x, y, z), id(x + 1, y, z)]); if (y + 1 < n) Bd.push([id(x, y, z), id(x, y + 1, z)]); if (z + 1 < n) Bd.push([id(x, y, z), id(x, y, z + 1)]); } }
  const g = G(T), k = (+opt.scale || 1) * 0.045, style = opt.style || 'ballstick';
  const P = A.map(([e, x, y, z]) => new T.Vector3(x * k, y * k, z * k));
  A.forEach(([e], i) => { const [c, r] = EL[e] || ['#bbbbbb', 0.5]; const rr = (style === 'space' ? r * 2.2 : r * 0.55) * k; const m = add(T, g, new T.SphereGeometry(rr, 32, 20), mat('plastic', c)); m.position.copy(P[i]); m.name = e + (i + 1); });
  if (style !== 'space') for (const [i, j, n = 1] of Bd) { const a = P[i], b = P[j], d = b.clone().sub(a), L = d.length(); const off = new T.Vector3(0, 0, 1).cross(d).normalize().multiplyScalar(0.12 * k); for (let q = 0; q < n; q++) { const s = (q - (n - 1) / 2); const c = add(T, g, new T.CylinderGeometry(0.06 * k, 0.06 * k, L, 12), mat('plastic', '#cfcfcf')); c.position.copy(a.clone().add(b).multiplyScalar(0.5).add(off.clone().multiplyScalar(s))); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); } }
  return g;
}
/* 原子殼層模型：opt.z 原子序（或 opt.el 元素符號），電子依 2,8,8,18 排 */
const ZN = { H: 1, He: 2, Li: 3, Be: 4, B: 5, C: 6, N: 7, O: 8, F: 9, Ne: 10, Na: 11, Mg: 12, Al: 13, Si: 14, P: 15, S: 16, Cl: 17, Ar: 18, K: 19, Ca: 20 };
function atom(T, mat, opt) {
  const Z = Math.max(1, Math.min(20, +opt.z || ZN[opt.el] || 6)), g = G(T);
  const nuc = G(T); nuc.name = 'nucleus'; g.add(nuc);   // 部位用名字找（殼層數不同，原子核高度不同，不寫死座標）
  for (let i = 0; i < Z * 2; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, r = 0.012 * Math.cbrt(Z * 2) * Math.cbrt(Math.random()); add(T, nuc, new T.SphereGeometry(0.0055, 16, 10), mat('plastic', i % 2 ? '#e03131' : '#adb5bd'), r * Math.sqrt(1 - u * u) * Math.cos(t), r * u, r * Math.sqrt(1 - u * u) * Math.sin(t)); }
  let left = Z, sh = 0; const caps = [2, 8, 8, 18];
  while (left > 0) { const n = Math.min(left, caps[sh]), R = 0.04 + sh * 0.03; const ring = add(T, g, new T.TorusGeometry(R, 0.0009, 8, 96), mat('ink', '#9aa4b2')); ring.rotation.x = Math.PI / 2; for (let i = 0; i < n; i++) { const t = i / n * 6.283; add(T, g, new T.SphereGeometry(0.0045, 16, 10), mat('emissive', '#4dabf7'), R * Math.cos(t), 0, R * Math.sin(t)).name = 'e' + (sh + 1) + '_' + (i + 1); } left -= n; sh++; }
  g.position.y = 0; const wrap = G(T); g.position.y = 0.04 + (sh - 1) * 0.03; wrap.add(g); return wrap;
}
/* 電阻色環 */
const BAND = ['#111111', '#7a4a1f', '#d62828', '#f77f00', '#fcbf49', '#2a9d3f', '#1d4ed8', '#7b2cbf', '#8a8a8a', '#f5f5f5'];
function resistor(T, mat, opt) {
  const ohm = Math.max(1, +opt.ohm || +opt.value || 220), e = Math.floor(Math.log10(ohm)) - 1, d = Math.round(ohm / Math.pow(10, e)), d1 = Math.floor(d / 10) % 10, d2 = d % 10;
  const g = G(T), L = 0.03, r = 0.0045;
  const body = add(T, g, new T.CapsuleGeometry(r, L - 2 * r, 8, 24), mat('ceramic', '#d9c3a0')); body.rotation.z = Math.PI / 2; body.position.y = r + 0.012;
  [[d1, -0.008], [d2, -0.003], [Math.max(0, e), 0.002], [-1, 0.009]].forEach(([c, x]) => { const b = add(T, g, new T.CylinderGeometry(r * 1.04, r * 1.04, 0.0025, 24), c < 0 ? mat('gold') : mat('plastic', BAND[c])); b.rotation.z = Math.PI / 2; b.position.set(x, r + 0.012, 0); });
  for (const s of [-1, 1]) { const w = add(T, g, new T.CylinderGeometry(0.0005, 0.0005, 0.02, 8), mat('aluminum')); w.rotation.z = Math.PI / 2; w.position.set(s * (L / 2 + 0.008), r + 0.012, 0); const lg = add(T, g, new T.CylinderGeometry(0.0005, 0.0005, r + 0.012, 8), mat('aluminum')); lg.position.set(s * (L / 2 + 0.018), (r + 0.012) / 2, 0); }
  return g;
}
function box(T, g, m, w, h, d, x = 0, y = 0, z = 0, r) { const geo = r ? new T.BoxGeometry(w, h, d) : new T.BoxGeometry(w, h, d); return add(T, g, geo, m, x, y + h / 2, z); }
function cyl(T, g, m, r, h, x = 0, y = 0, z = 0, seg = 32) { return add(T, g, new T.CylinderGeometry(r, r, h, seg), m, x, y + h / 2, z); }
/* 指針式電表（檢流計 G、電壓表 V、電流表 A、歐姆表 Ω）：錶面朝 +z，指針角度 read：-1 最左、0 中間、1 最右（set 可以平滑改它，做偏轉） */
function meter(T, mat, opt) {
  const g = G(T), W = 0.07, H = 0.055, D = 0.035, read = Math.max(-1, Math.min(1, +opt.read || 0)), sym = String(opt.kind || opt.label || 'G').slice(0, 2);
  box(T, g, mat('plastic', '#2a2d33'), W, H, D, 0, 0, 0);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 200; const x = cv.getContext('2d');
  x.fillStyle = '#f4f2ea'; x.fillRect(0, 0, 256, 200); x.strokeStyle = '#222'; x.lineWidth = 3; x.beginPath(); x.arc(128, 170, 120, Math.PI * 1.2, Math.PI * 1.8); x.stroke();
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.2 + 0.06 * i); x.lineWidth = i % 5 ? 2 : 4; x.beginPath(); x.moveTo(128 + Math.cos(a) * 120, 170 + Math.sin(a) * 120); x.lineTo(128 + Math.cos(a) * (i % 5 ? 106 : 98), 170 + Math.sin(a) * (i % 5 ? 106 : 98)); x.stroke(); }
  x.fillStyle = '#222'; x.font = 'bold 56px sans-serif'; x.textAlign = 'center'; x.fillText(sym, 128, 150);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; const fm = new T.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  const face = add(T, g, new T.PlaneGeometry(W * 0.86, H * 0.78), fm, 0, H * 0.5, D / 2 + 0.0001);
  const piv = new T.Group(); piv.name = 'needle'; piv.position.set(0, H * 0.5 - H * 0.39 + H * 0.78 * (30 / 200), D / 2 + 0.0006); g.add(piv);
  const nd = add(T, piv, new T.BoxGeometry(0.0012, H * 0.62, 0.0008), mat('plastic', '#d62828'), 0, H * 0.31, 0); piv.rotation.z = -read * 0.94;
  for (const sx of [-1, 1]) { cyl(T, g, mat('plastic', sx < 0 ? '#1b1b1b' : '#c92a2a'), 0.0045, 0.008, sx * W * 0.32, H, -D * 0.1); cyl(T, g, mat('aluminum'), 0.0022, 0.004, sx * W * 0.32, H + 0.008, -D * 0.1); }
  return g;
}
/* 細胞：半透明細胞膜＋細胞核＋胞器 */
function cell(T, mat, opt) {
  const plant = /plant|植物/.test(opt.kind || opt.type || ''), g = G(T), R = 0.12;
  if (plant) { const w = add(T, g, new T.BoxGeometry(R * 2.2, R * 1.4, R * 1.6), mat('glass', '#8fd18a')); w.position.y = R * 0.7; const v = add(T, g, new T.SphereGeometry(R * 0.45, 32, 20), mat('water', '#a5d8ff')); v.position.set(R * 0.25, R * 0.7, 0); v.scale.set(1.4, 1, 1); v.name = 'vacuole';
    for (let i = 0; i < 9; i++) { const c = add(T, g, new T.SphereGeometry(R * 0.09, 20, 12), mat('plastic', '#40c057')); c.scale.set(1.6, 0.7, 1); c.position.set((Math.random() - 0.5) * R * 1.8, R * (0.2 + Math.random() * 1.0), (Math.random() - 0.5) * R * 1.2); c.name = 'chloroplast'; } }
  else { const m = add(T, g, new T.SphereGeometry(R, 48, 32), mat('glass', '#ffd8e8')); m.scale.set(1.25, 0.8, 1); m.position.y = R * 0.8; m.name = 'membrane'; }
  const n = add(T, g, new T.SphereGeometry(R * 0.32, 32, 20), mat('plastic', '#7048e8')); n.position.set(-R * 0.35, R * 0.75, 0); n.name = 'nucleus';
  add(T, g, new T.SphereGeometry(R * 0.12, 20, 12), mat('plastic', '#e64980'), -R * 0.35, R * 0.78, R * 0.18).name = 'nucleolus';
  for (let i = 0; i < 6; i++) { const mt = add(T, g, new T.CapsuleGeometry(R * 0.05, R * 0.14, 6, 12), mat('plastic', '#f76707')); mt.position.set(R * (0.2 + Math.random() * 0.6) * (i % 2 ? 1 : -0.4), R * (0.45 + Math.random() * 0.6), (Math.random() - 0.5) * R * 0.9); mt.rotation.z = Math.random() * 3; mt.name = 'mitochondria'; }
  for (let i = 0; i < 3; i++) { const er = add(T, g, new T.TorusGeometry(R * (0.42 + i * 0.07), R * 0.012, 6, 48, 2.2), mat('plastic', '#fab005')); er.position.set(-R * 0.35, R * 0.75, 0); er.rotation.z = 0.6; er.name = 'er'; }
  for (let i = 0; i < 30; i++) add(T, g, new T.SphereGeometry(R * 0.015, 8, 6), mat('plastic', '#495057'), (Math.random() - 0.5) * R * 1.8, R * (0.3 + Math.random() * 1.0), (Math.random() - 0.5) * R * 1.0).name = 'ribosome';
  return g;
}
function dna(T, mat, opt) {
  const g = G(T), turns = +opt.turns || 2, H = 0.3, R = 0.035, n = Math.round(turns * 10), C = ['#e03131', '#1971c2', '#2f9e44', '#f08c00'];
  const pts = (ph) => Array.from({ length: n * 4 + 1 }, (_, i) => { const t = i / (n * 4), a = t * turns * 6.283 + ph; return new T.Vector3(R * Math.cos(a), t * H + 0.01, R * Math.sin(a)); });
  for (const ph of [0, Math.PI]) add(T, g, new T.TubeGeometry(new T.CatmullRomCurve3(pts(ph)), n * 8, 0.0035, 10), mat('plastic', '#adb5bd'));
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * 6.283, y = t * H + 0.01; const p = new T.Vector3(R * Math.cos(a), y, R * Math.sin(a)), q = new T.Vector3(-p.x, y, -p.z); const k = i % 4; for (const [s, e, c] of [[p, new T.Vector3(0, y, 0), C[k]], [new T.Vector3(0, y, 0), q, C[3 - k]]]) { const d = e.clone().sub(s); const m = add(T, g, new T.CylinderGeometry(0.0028, 0.0028, d.length(), 8), mat('plastic', c)); m.position.copy(s.clone().add(e).multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); } }
  return g;
}
function screenDevice(T, mat, w, h, d, r, opt) {
  const g = G(T); const body = add(T, g, new T.BoxGeometry(w, h, d), mat('aluminum', opt.color || '#2b2f36')); body.position.y = h / 2;
  const scr = add(T, g, new T.PlaneGeometry(w * 0.92, h * 0.94), mat('emissive', opt.screen || '#1c7ed6')); scr.position.set(0, h / 2, d / 2 + 0.0001); scr.name = 'screen';
  return g;
}

export const KIT = {
  beaker: { z: '燒杯', e: 'beaker chemistry glass lab', h: 0.12, a: { mouth: [0, 0.12, 0], spout: [0.037, 0.12, 0] }, o: '直立的玻璃杯，杯口朝上；mouth 杯口中心、spout 倒水口在 +x', b: (T, m, o) => glassware(T, m, [[0.032, 0], [0.034, 0.002], [0.034, 0.11], [0.037, 0.12]], 0.5, o) },
  erlenmeyer_flask: { z: '錐形瓶 三角燒瓶', e: 'erlenmeyer flask conical chemistry lab', h: 0.15, a: { mouth: [0, 0.15, 0] }, o: '直立，瓶口朝上', b: (T, m, o) => glassware(T, m, [[0.04, 0], [0.042, 0.004], [0.04, 0.03], [0.012, 0.11], [0.012, 0.145], [0.015, 0.15]], 0.3, o) },
  round_flask: { z: '圓底燒瓶', e: 'round bottom flask chemistry lab', h: 0.17, a: { mouth: [0, 0.17, 0] }, o: '直立，瓶口朝上，圓底（放在鐵架上用）', b: (T, m, o) => glassware(T, m, Array.from({ length: 14 }, (_, i) => { const a = -Math.PI / 2 + i / 13 * Math.PI * 0.86; return [Math.max(0.0001, 0.045 * Math.cos(a)), 0.045 + 0.045 * Math.sin(a)]; }).concat([[0.011, 0.1], [0.011, 0.165], [0.014, 0.17]]), 0.3, o) },
  test_tube: { z: '試管', e: 'test tube chemistry lab', h: 0.15, a: { mouth: [0, 0.15, 0], bottom: [0, 0, 0] }, o: '直立，管口朝上', b: (T, m, o) => glassware(T, m, Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 + i / 7 * Math.PI / 2; return [Math.max(0.0001, 0.008 * Math.cos(a)), 0.008 + 0.008 * Math.sin(a)]; }).concat([[0.008, 0.145], [0.0095, 0.15]]), 0.35, o) },
  test_tube_rack: { z: '試管架 試管', e: 'test tube rack chemistry lab', h: 0.15, a: { tube1: [-0.06, 0.16, 0], tube2: [-0.02, 0.16, 0], tube3: [0.02, 0.16, 0], tube4: [0.06, 0.16, 0] }, o: '長邊沿 x，四支試管直立排在 x 方向', b: (T, m, o) => { const g = G(T), w = m('wood'); box(T, g, w, 0.2, 0.01, 0.05); box(T, g, w, 0.2, 0.01, 0.05, 0, 0.07); for (const x of [-0.095, 0.095]) box(T, g, w, 0.01, 0.07, 0.05, x); const cs = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419']; for (let i = 0; i < 4; i++) { const t = KIT.test_tube.b(T, m, { color: cs[i], level: 0.4 + i * 0.1 }); t.position.set(-0.06 + i * 0.04, 0.012, 0); g.add(t); } return g; } },
  graduated_cylinder: { z: '量筒', e: 'graduated cylinder measuring chemistry lab', h: 0.25, a: { mouth: [0, 0.25, 0] }, o: '直立，開口朝上', b: (T, m, o) => { const g = G(T); cyl(T, g, m('plastic', '#4dabf7'), 0.03, 0.008); const t = glassware(T, m, [[0.012, 0], [0.012, 0.235], [0.015, 0.242]], 0.6, o); t.position.y = 0.008; g.add(t); return g; } },
  pipette: { z: '滴管 吸管', e: 'pipette dropper chemistry lab', h: 0.15, a: { tip: [0, 0, 0], bulb: [0, 0.135, 0] }, o: '直立，尖端（tip）朝下，紅色橡皮球在上', b: (T, m, o) => { const g = G(T); const t = glassware(T, m, [[0.0001, 0], [0.0025, 0.01], [0.004, 0.03], [0.004, 0.11]], 0, o); g.add(t); const bulb = add(T, g, new T.SphereGeometry(0.009, 24, 16), m('rubber', '#c92a2a')); bulb.position.y = 0.122; bulb.scale.y = 1.6; return g; } },
  petri_dish: { z: '培養皿', e: 'petri dish biology lab culture', h: 0.015, a: { center: [0, 0.008, 0] }, o: '扁平圓盤，平放', b: (T, m, o) => glassware(T, m, [[0.045, 0], [0.046, 0.002], [0.046, 0.014], [0.047, 0.015]], 0.4, Object.assign({ color: '#f3d9a4' }, o)) },
  alcohol_lamp: { z: '酒精燈', e: 'alcohol lamp spirit burner chemistry lab', h: 0.1, a: { flame: [0, 0.11, 0] }, o: '直立，火焰在頂端', b: (T, m, o) => { const g = glassware(T, m, [[0.035, 0], [0.037, 0.004], [0.035, 0.04], [0.012, 0.065], [0.01, 0.07]], 0.5, o); cyl(T, g, m('aluminum'), 0.011, 0.012, 0, 0.068); cyl(T, g, m('fabric', '#f8f0e0'), 0.003, 0.02, 0, 0.078); const f = add(T, g, new T.ConeGeometry(0.006, 0.025, 16), m('emissive', '#ffa94d')); f.position.y = 0.11; f.name = 'flame'; return g; } },
  tripod_stand: { z: '鐵架 三腳架 石棉網', e: 'tripod stand wire gauze lab', h: 0.15, a: { top: [0, 0.152, 0] }, o: '三腳架，頂端是平的石棉網（top），可把燒杯放 on 它', b: (T, m, o) => { const g = G(T), s = m('steel'); for (let i = 0; i < 3; i++) { const a = i * 2.094; const l = add(T, g, new T.CylinderGeometry(0.003, 0.003, 0.15, 8), s); l.position.set(0.05 * Math.cos(a), 0.075, 0.05 * Math.sin(a)); l.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); } const r = add(T, g, new T.TorusGeometry(0.055, 0.003, 8, 48), s); r.rotation.x = Math.PI / 2; r.position.y = 0.148; box(T, g, m('matte', '#9aa0a6'), 0.11, 0.002, 0.11, 0, 0.15); return g; } },
  molecule: { z: '分子 分子模型 球棍模型 水分子 二氧化碳 甲烷 氨 苯 乙醇 葡萄糖 氯化鈉 晶格', e: 'molecule molecular model ball stick water h2o co2 methane ammonia benzene ethanol glucose oxygen hydrogen nitrogen salt crystal lattice', h: 0.12, a: {}, o: '原子以 元素＋編號 命名（例如 O1、H2），可直接指名', p: 'formula:"H2O"（可 CO2 CH4 NH3 O2 H2 N2 HCl C2H6 C2H4 C2H2 ethanol benzene glucose NaCl）, style:"ballstick"|"space"', b: molecule },
  atom: { loose: true, z: '原子 原子模型 電子 殼層 原子核 質子 中子', e: 'atom atomic model bohr electron shell nucleus proton neutron', h: 0.2, a: {}, o: '原子核（部位 nucleus）在中心，電子軌道是水平圓環（在 xz 平面），電子名稱 e殼層_第幾個（例如 e2_3）', p: 'el:"C"（或 z:原子序 1–20）', b: atom },
  animal_cell: { z: '細胞 動物細胞 細胞核 粒線體 細胞膜', e: 'cell animal cell biology nucleus mitochondria membrane organelle', h: 0.2, a: {}, o: '半透明細胞膜包著胞器；可指名的部位：nucleus 細胞核、nucleolus 核仁、mitochondria 粒線體、er 內質網、ribosome 核糖體', b: (T, m, o) => cell(T, m, Object.assign({}, o, { kind: 'animal' })) },
  plant_cell: { z: '植物細胞 葉綠體 細胞壁 液泡', e: 'plant cell biology chloroplast cell wall vacuole', h: 0.17, a: {}, o: '方形細胞壁；部位：nucleus、vacuole 液泡、chloroplast 葉綠體、mitochondria', b: (T, m, o) => cell(T, m, Object.assign({}, o, { kind: 'plant' })) },
  dna: { z: 'DNA 去氧核糖核酸 雙螺旋 基因', e: 'dna double helix gene genetics', h: 0.32, a: { top: [0, 0.31, 0], bottom: [0, 0.01, 0] }, o: '直立的雙螺旋，長軸沿 y', b: dna },
  resistor: { z: '電阻 色環電阻', e: 'resistor electronic component circuit', h: 0.025, a: { a: [-0.033, 0, 0], b: [0.033, 0, 0] }, o: '本體橫躺、長軸沿 x，兩腳在左右兩端往下；接點 a（-x 端腳底）、b（+x 端腳底）', p: 'ohm:220', b: resistor },
  capacitor: { z: '電容', e: 'capacitor electrolytic electronic component circuit', h: 0.04, a: { '+': [0.0025, 0, 0], '-': [-0.0025, 0, 0] }, o: '直立圓柱，兩腳在底下；+ 腳在 +x 側', p: 'uf:100', b: (T, m) => { const g = G(T); cyl(T, g, m('aluminum', '#1f4fa8'), 0.007, 0.02, 0, 0.012); cyl(T, g, m('aluminum'), 0.0072, 0.001, 0, 0.032); for (const x of [-0.0025, 0.0025]) cyl(T, g, m('aluminum'), 0.0004, 0.012, x); return g; } },
  led: { z: 'LED 發光二極體', e: 'led light emitting diode electronic component', h: 0.03, a: { anode: [0.0012, 0, 0], cathode: [-0.0012, 0, 0], light: [0, 0.021, 0] }, o: '直立，燈頭在上、兩腳在下；anode（正，+x 側）、cathode（負，-x 側）', p: 'color:"#ff4040"', b: (T, m, o) => { const g = G(T); const c = o.color || '#ff4040'; cyl(T, g, m('glass', c), 0.0028, 0.006, 0, 0.012); const d = add(T, g, new T.SphereGeometry(0.0028, 16, 10, 0, 6.283, 0, Math.PI / 2), m('emissive', c)); d.position.y = 0.018; d.name = 'light'; for (const x of [-0.0012, 0.0012]) cyl(T, g, m('aluminum'), 0.0003, 0.012, x); return g; } },
  meter: { z: '電表 檢流計 電壓表 電流表 伏特計 安培計 歐姆表', e: 'meter galvanometer voltmeter ammeter multimeter gauge dial needle', h: 0.067, a: { a: [-0.0224, 0.067, -0.0035], b: [0.0224, 0.067, -0.0035] }, o: '錶面朝 +z（朝鏡頭），兩個接線柱在頂上：a（-x 黑）、b（+x 紅）；kind 寫錶面上的字（G／V／A／Ω），read 指針位置 -1～1（0 置中），用 {"set":"id","read":0.6} 讓指針偏轉', p: 'kind:G read:0', b: meter },
  battery: { z: '電池 乾電池', e: 'battery cell aa electric', h: 0.05, a: { '+': [0, 0.0485, 0], '-': [0, 0, 0] }, o: '直立圓柱、長軸沿 y，正極（+，有凸點）在上端、負極（-）在底面；要躺平寫 axis:"+x"（正極朝右）或 axis:"-x"（正極朝左），引擎自己轉', p: 'v:電壓（預設 1.5）', b: (T, m) => { const g = G(T); cyl(T, g, m('aluminum', '#2b2b2b'), 0.007, 0.046); cyl(T, g, m('aluminum', '#e8590c'), 0.00705, 0.012, 0, 0.034); cyl(T, g, m('aluminum'), 0.0025, 0.0025, 0, 0.046); return g; } },
  switch: { z: '開關 閘刀開關', e: 'knife switch electric circuit', h: 0.03, a: { a: [-0.02, 0.018, 0], b: [0.02, 0.018, 0] }, p: 'open:true 打開（斷路）', o: '平放在木底座上，兩個接點沿 x；閘刀 lever', b: (T, m, o) => { const g = G(T); box(T, g, m('wood'), 0.06, 0.006, 0.03); for (const x of [-0.02, 0.02]) box(T, g, m('copper'), 0.004, 0.012, 0.01, x, 0.006);
      /* 閘刀繞左邊的接點轉：閉合時平放壓在兩個接點上（通路），open:true 時掀起來（斷路）；跟電路解算用同一個參數 */
      const pv = new T.Group(); pv.name = 'lever'; pv.position.set(-0.02, 0.018, 0); g.add(pv); box(T, pv, m('copper'), 0.046, 0.002, 0.006, 0.022, -0.001); pv.rotation.z = o.open === true || o.closed === false || o.on === false ? 0.9 : 0; return g; } },
  transistor: { z: '電晶體', e: 'transistor electronic component to-92', h: 0.0175, a: { e: [-0.00127, 0, -0.0012], b: [0, 0, -0.0012], c: [0.00127, 0, -0.0012] }, o: '直立 TO-92：黑色半圓柱本體在上、平面（有字的那面）朝 +z，三支腳在下，沿 x 依序 e、b、c', b: (T, m) => { const g = G(T), R = 0.0023, H = 0.0045, y0 = 0.013, pm = m('plastic', '#222');
      /* 本體：軸線直立的半圓柱，圓背朝 -z、平面朝 +z（平面補一片，不是空的），底面坐在腳上 */
      add(T, g, new T.CylinderGeometry(R, R, H, 24, 1, false, Math.PI / 2, Math.PI), pm, 0, y0 + H / 2, 0); add(T, g, new T.BoxGeometry(2 * R, H, 0.0003), pm, 0, y0 + H / 2, -0.00015);
      for (const x of [-0.00127, 0, 0.00127]) cyl(T, g, m('aluminum'), 0.0002, y0 + 0.0005, x, 0, -0.0012); return g; } },
  ic_chip: { z: 'IC 晶片 積體電路', e: 'ic chip integrated circuit microchip', h: 0.006, a: { pin1: [-0.0088, 0.001, -0.0048] }, o: '平放，長邊沿 x，兩排腳在 ±z', b: (T, m) => { const g = G(T); box(T, g, m('plastic', '#1e1e1e'), 0.02, 0.003, 0.008, 0, 0.002); for (let i = 0; i < 8; i++) for (const z of [-0.0048, 0.0048]) box(T, g, m('aluminum'), 0.0006, 0.002, 0.0016, -0.0088 + i * 0.0025, 0, z); return g; } },
  inductor: { z: '電感 線圈', e: 'inductor coil wire electromagnet', h: 0.03, a: { a: [-0.02, 0.012, 0], b: [0.02, 0.012, 0] }, o: '線圈長軸沿 x（橫躺），兩端 a（-x）、b（+x）', p: 'mh:10', b: (T, m) => { const g = G(T); const pts = Array.from({ length: 241 }, (_, i) => { const t = i / 240 * 12 * 6.283; return new T.Vector3(-0.02 + i / 240 * 0.04, 0.012 + 0.01 * Math.sin(t), 0.01 * Math.cos(t)); }); add(T, g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 480, 0.0012, 8), m('copper')); const c = add(T, g, new T.CylinderGeometry(0.007, 0.007, 0.046, 24), m('steel', '#555')); c.rotation.z = Math.PI / 2; c.position.y = 0.012; return g; } },
  breadboard: { z: '麵包板', e: 'breadboard prototyping electronics', h: 0.01, a: { center: [0, 0.009, 0] }, o: '平放，長邊沿 x，插孔面朝上', b: (T, m) => { const g = G(T); box(T, g, m('plastic', '#f1f3f5'), 0.165, 0.009, 0.055); for (let i = 0; i < 30; i++) for (let j = 0; j < 10; j++) box(T, g, m('rubber'), 0.0012, 0.0002, 0.0012, -0.075 + i * 0.0052, 0.009, -0.023 + j * 0.0052 + (j > 4 ? 0.003 : 0)); return g; } },
  smartphone: { z: '手機 智慧型手機', e: 'smartphone mobile phone cellphone', h: 0.15, a: { screen: [0, 0.075, 0.0045] }, o: '直立，螢幕朝 +z（朝前）；要平放（螢幕朝上）寫 axis 不適用，用 rot:[-90,0,0]', b: (T, m, o) => { const g = screenDevice(T, m, 0.072, 0.15, 0.008, 0, o); return g; } },
  tablet: { z: '平板 平板電腦', e: 'tablet ipad', h: 0.25, a: { screen: [0, 0.125, 0.004] }, o: '直立，螢幕朝 +z', b: (T, m, o) => screenDevice(T, m, 0.17, 0.25, 0.007, 0, o) },
  monitor: { z: '螢幕 顯示器 電腦螢幕', e: 'monitor display computer screen', h: 0.45, a: { screen: [0, 0.28, 0.011] }, o: '放在桌上的螢幕，螢幕朝 +z', b: (T, m, o) => { const g = G(T); box(T, g, m('aluminum', '#2b2f36'), 0.2, 0.01, 0.15); cyl(T, g, m('aluminum', '#2b2f36'), 0.012, 0.12, 0, 0.01); const s = screenDevice(T, m, 0.6, 0.34, 0.02, 0, o); s.position.y = 0.11; g.add(s); return g; } },
  laptop: { z: '筆電 筆記型電腦', e: 'laptop notebook computer', h: 0.22, a: { screen: [0, 0.12, -0.08] }, o: '打開的筆電，鍵盤平放、螢幕在後方立起、面朝 +z', b: (T, m, o) => { const g = G(T); box(T, g, m('aluminum', '#c9ccd1'), 0.32, 0.015, 0.22); box(T, g, m('plastic', '#222'), 0.27, 0.001, 0.1, 0, 0.015, -0.03); const lid = screenDevice(T, m, 0.32, 0.21, 0.008, 0, Object.assign({ color: '#c9ccd1' }, o)); lid.position.set(0, 0.015, -0.11); lid.rotation.x = -0.25; g.add(lid); return g; } },
  bar_magnet: { z: '磁鐵 條形磁鐵', e: 'bar magnet north south', h: 0.025, a: { N: [-0.06, 0.01, 0], S: [0.06, 0.01, 0] }, o: '橫躺、長軸沿 x；紅色 N 極在 -x 端、藍色 S 極在 +x 端', b: (T, m) => { const g = G(T); box(T, g, m('plastic', '#e03131'), 0.06, 0.02, 0.025, -0.03); box(T, g, m('plastic', '#1971c2'), 0.06, 0.02, 0.025, 0.03); return g; } },
  horseshoe_magnet: { z: '馬蹄形磁鐵 U形磁鐵', e: 'horseshoe magnet u shaped', h: 0.1, a: { N: [-0.035, 0, 0], S: [0.035, 0, 0] }, o: 'U 形開口朝下立著，N 腳在 -x、S 腳在 +x', b: (T, m) => { const g = G(T); const t = add(T, g, new T.TorusGeometry(0.035, 0.009, 16, 48, Math.PI), m('plastic', '#e03131')); t.position.y = 0.065; for (const [x, c] of [[-0.035, '#e03131'], [0.035, '#e03131']]) cyl(T, g, m('plastic', c), 0.009, 0.05, x, 0.015); for (const x of [-0.035, 0.035]) cyl(T, g, m('aluminum'), 0.0092, 0.015, x); return g; } },
  planet: { z: '行星 星球 地球 火星 木星 土星 月亮 月球 衛星', e: 'planet earth mars jupiter saturn moon globe sphere', h: 0.3, a: { center: [0, 0.15, 0], north: [0, 0.3, 0] }, o: '球，北極朝 +y', p: 'kind:"earth"|"mars"|"jupiter"|"saturn"|"moon"；tilt:23.5（地軸傾斜幾度，會畫出地軸，公轉時方向不變）', b: (T, m, o) => { const g0 = G(T), g = G(T), k = String(o.kind || o.name || 'earth').toLowerCase(); const C = { earth: '#2f7ddb', mars: '#c1440e', jupiter: '#d8a26a', saturn: '#e3c98a', moon: '#b8b8b8', venus: '#e6c17a', mercury: '#9a9a9a', neptune: '#3f6fd8', uranus: '#9fe0e8' }; const s = add(T, g, new T.SphereGeometry(0.15, 64, 40), m(k === 'moon' ? 'stone' : 'matte', C[k] || '#2f7ddb')); s.position.y = 0.15; if (k === 'earth') for (let i = 0; i < 7; i++) { const c = add(T, g, new T.SphereGeometry(0.152, 24, 16, Math.random() * 6, 0.6, 0.6 + Math.random(), 0.5), m('matte', '#3c9a4b')); c.position.y = 0.15; } if (k === 'saturn') { const r = add(T, g, new T.RingGeometry(0.19, 0.28, 96), m('matte', '#cdb88a')); r.rotation.x = -Math.PI / 2 + 0.4; r.position.y = 0.15; r.material.side = T.DoubleSide; }
      /* 地軸：整顆星球（連同環）繞球心傾斜，軸線穿過兩極、兩端各露出一截 */
      if (o.tilt != null && isFinite(+o.tilt)) { const ax = add(T, g, new T.CylinderGeometry(0.004, 0.004, 0.44, 8), m('emissive', '#ffffff')); ax.position.y = 0.15; const piv = new T.Group(); piv.position.y = 0.15; g.position.y = -0.15; piv.add(g); piv.rotation.z = -(+o.tilt) * Math.PI / 180; g0.add(piv); return g0; }
      g0.add(g); return g0; } },
  sun: { z: '太陽 恆星', e: 'sun star', h: 0.4, a: { center: [0, 0.2, 0] }, o: '會發光的球', b: (T, m) => { const g = G(T); add(T, g, new T.SphereGeometry(0.2, 64, 40), m('emissive', '#ffb703'), 0, 0.2, 0); return g; } },
  globe: { z: '地球儀', e: 'globe earth world map', h: 0.35, a: { center: [0, 0.21, 0] }, o: '地球儀，地軸傾斜', b: (T, m, o) => { const g = G(T); cyl(T, g, m('wood', null), 0.07, 0.02); cyl(T, g, m('gold'), 0.006, 0.12, 0, 0.02); const p = KIT.planet.b(T, m, { kind: 'earth' }); p.scale.setScalar(0.7); p.position.y = 0.11; p.rotation.z = 0.41; g.add(p); return g; } },
  thermometer: { z: '溫度計', e: 'thermometer temperature', h: 0.2, a: { bulb: [0, 0.006, 0], top: [0, 0.2, 0] }, o: '直立，紅色液泡在下', b: (T, m) => { const g = glassware(T, m, [[0.0001, 0], [0.006, 0.006], [0.004, 0.014], [0.004, 0.2]], 0, {}); add(T, g, new T.SphereGeometry(0.005, 16, 10), m('plastic', '#e03131'), 0, 0.006, 0); cyl(T, g, m('plastic', '#e03131'), 0.0015, 0.1, 0, 0.008).name = 'mercury'; return g; } },
  prism: { z: '三稜鏡 稜鏡', e: 'prism triangular glass optics light', h: 0.08, a: { center: [0, 0.05, 0] }, o: '三角柱橫躺、長軸沿 z，光從 ±x 方向射入射出', b: (T, m) => { const g = G(T); const geo = new T.CylinderGeometry(0.05, 0.05, 0.08, 3); const p = add(T, g, geo, m('glass')); p.rotation.x = Math.PI / 2; p.rotation.y = Math.PI / 2; p.position.y = 0.025; return g; } },
  /* 齒輪：teeth 齒數、module 模數（公尺；節圓半徑＝module×teeth/2）、thick 厚度。平放、軸沿 y。
     兩個齒輪要咬合寫 mesh:'另一個齒輪id'（可加 side）：中心距、齒對齒縫、轉速比與方向都由引擎算，只要讓其中一個 spin */
  gear: { z: '齒輪 正齒輪 傳動齒輪', e: 'gear spur gear cog wheel mechanical transmission', h: 0.012, a: { center: [0, 0.012, 0] }, o: '平放的正齒輪，軸沿 y；要咬合寫 mesh:"另一個齒輪id"（或節圓剛好相切擺放），引擎自己算中心距、相位、轉速比；internal:true 是內齒輪（齒圈，齒朝內）；行星齒輪：行星輪寫 mesh:["太陽輪id","齒圈id"]，引擎讓行星輪一邊自轉一邊繞太陽輪公轉（行星架轉角＝(太陽齒數×太陽轉角＋齒圈齒數×齒圈轉角)÷(兩者齒數和)），齒圈齒數要＝太陽＋2×行星', p: 'teeth:齒數（預設 20） module:模數公尺（預設 0.003，節圓半徑＝module×teeth/2；咬合的齒輪 module 要一樣） thick:厚度 internal:true 內齒輪', b: (T, m, o) => {
      const z = Math.max(6, Math.min(200, Math.round(+o.teeth || +o.z || 20))), md = +o.module > 0 ? +o.module : 0.003, th = +o.thick > 0 ? +o.thick : 0.012;
      const r = md * z / 2, ra = r + md, rf = Math.max(r - 1.25 * md, md), pa = 2 * Math.PI / z, bore = Math.min(rf * 0.35, Math.max(md, 0.004));
      const sh = new T.Shape(), P = (rr, a) => [rr * Math.cos(a), rr * Math.sin(a)];
      if (o.internal) {   // 內齒輪（齒圈）：外圈是實心環，齒朝內；齒中心在角度 k×(2π/z)，齒尖半徑 r−m、齒根 r+1.25m
        const ri = r - md, rr = r + 1.25 * md, ro = rr + Math.max(2 * md, 0.004);
        sh.absarc(0, 0, ro, 0, Math.PI * 2, false); const hp = new T.Path();
        for (let k = 0; k < z; k++) { const c = k * pa; const pts = [P(rr, c - 0.5 * pa), P(rr, c - 0.27 * pa), P(ri, c - 0.12 * pa), P(ri, c + 0.12 * pa), P(rr, c + 0.27 * pa)]; pts.forEach(([x, y], i) => (k === 0 && i === 0 ? hp.moveTo(x, y) : hp.lineTo(x, y))); }
        hp.closePath(); sh.holes.push(hp);
        const geo = new T.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 48 }); geo.rotateX(-Math.PI / 2);
        const g = G(T); add(T, g, geo, m('steel', o.color && o.color !== 'accent' ? o.color : null)); g.userData.gear = { z, m: md, r, th, internal: true }; return g; }
      /* 齒形：齒尖 ±0.12、齒根 ±0.27 個齒距（2D 模擬 12–12、8–24、6–40、內齒 36–12、40–10 全程不相交；原本 ±0.15／±0.30 是直線齒腹，嚙合中途會互相吃進去） */
      for (let k = 0; k < z; k++) { const c = k * pa; const pts = [P(rf, c - 0.5 * pa), P(rf, c - 0.27 * pa), P(ra, c - 0.12 * pa), P(ra, c + 0.12 * pa), P(rf, c + 0.27 * pa)]; pts.forEach(([x, y], i) => (k === 0 && i === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y))); }
      sh.closePath(); const hole = new T.Path(); hole.absarc(0, 0, bore, 0, Math.PI * 2, true); sh.holes.push(hole);
      const geo = new T.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 24 }); geo.rotateX(-Math.PI / 2);   // 擠出方向轉成朝上（y），齒在 xz 平面
      const g = G(T); add(T, g, geo, m('steel', o.color && o.color !== 'accent' ? o.color : null)); g.userData.gear = { z, m: md, r, th }; return g; } },
  lens: { z: '透鏡 凸透鏡 放大鏡片', e: 'lens convex optics', h: 0.1, a: { center: [0, 0.05, 0] }, o: '直立的雙凸透鏡，鏡面朝 ±x（光沿 x 方向穿過）', b: (T, m) => { const g = G(T), R = 0.05, t = 0.012, pts = [];
      /* 一整塊雙凸透鏡（車床旋轉體，兩面球冠接在邊緣），軸轉到 x */
      for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + Math.PI * i / 16; pts.push([R * Math.cos(a), t * Math.sin(a)]); }
      const l = add(T, g, lathe(T, pts, 64), m('glass')); l.rotation.z = Math.PI / 2; l.position.y = 0.05; return g; } },
};
export const KIT_INDEX = Object.entries(KIT).map(([k, v]) => ({ i: 'kt.' + k, z: v.z, e: k.replace(/_/g, ' ') + ' ' + v.e, s: 'kt', h: v.h, p: v.p, o: v.o }));
