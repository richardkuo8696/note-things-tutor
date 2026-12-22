/* cine2／kit.js：3D 元件共用的積木。
   原則（跟 2D 引擎 MIX A 一樣）：模型只給種類和題目數字；形狀、座標、計算、鏡頭、標籤位置都由引擎決定。
   每個元件回傳的 tick(t) 必須是「時間 t 的純函數」（不可累加狀態）：這樣參數變化、倒回、檢查任何一刻，結果都一樣。 */
import * as T from '../cine/vendor/three-cine.min.js';
import { makeMaterial, roundedBox, bevelCylinder } from '../cine/cine-assets.js';
export { T };
export const DEG = Math.PI / 180, TAU = Math.PI * 2, G = 9.8;
export const C = { blue: '#2f7df6', orange: '#f5862a', green: '#1fa971', red: '#e5484d', purple: '#8e5cf0', yellow: '#eab308', gray: '#9aa3ad', cyan: '#14b8c4', pink: '#ec4899', white: '#f4f5f7', dark: '#3a4048', brown: '#a4713c', sky: '#7cc0ff' };
const CN = { 藍: 'blue', 橘: 'orange', 橙: 'orange', 綠: 'green', 紅: 'red', 紫: 'purple', 黃: 'yellow', 灰: 'gray', 青: 'cyan', 粉: 'pink', 白: 'white', 黑: 'dark', 棕: 'brown', 咖啡: 'brown' };
export const color = (c, d) => { if (c == null) return d; c = String(c).trim(); if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)) return c; const k = c.replace(/色$/, ''); return C[CN[k]] || C[k.toLowerCase()] || d; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const ease = (p) => { p = clamp(p, 0, 1); return p * p * (3 - 2 * p); };
/* 來回播放：前 run 秒跑完動作，停 hold 秒再重來（回傳 0~1） */
export const loop = (t, run, hold = 1) => clamp((t % (run + hold)) / run, 0, 1);

/* 模型常把數字寫成字串：「30°」「4.7k」「2pi」「1/2」「1.6e-19」「10 cm」。看得懂就算出來，看不懂用預設 */
const PRE = { k: 1e3, K: 1e3, 'μ': 1e-6, u: 1e-6, n: 1e-9, p: 1e-12 };
export function num(v, d, lo = -Infinity, hi = Infinity) {
  let x = NaN;
  if (typeof v === 'number') x = v;
  else if (typeof v === 'string') {
    const s = v.replace(/[,，\s]/g, '').replace(/[−–]/g, '-').replace(/×10\^?/g, 'e').replace(/π|pi/gi, 'P').replace(/√\(?(\d+\.?\d*)\)?/g, (_, n) => String(Math.sqrt(+n)));
    const m = /^([-+]?\d*\.?\d*(?:e[-+]?\d+)?)(P?)(?:\/(\d*\.?\d+))?(.*)$/i.exec(s);
    if (m && (m[1] || m[2])) { x = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : +m[1]; if (m[2]) x *= Math.PI; if (m[3]) x /= +m[3];
      const u = m[4] || ''; if (/^[kKμunp][ΩFHAVWmg]/.test(u) && !/^kg/.test(u)) x *= PRE[u[0]]; else if (u === 'k' || u === 'K') x *= 1e3; }
  }
  if (!isFinite(x)) x = d; if (lo > 0 && lo <= 1e-3 && typeof d === 'number' && x < lo) x = x <= -lo ? -x : d; /* 必須是正數的量：寫成負的取絕對值，寫 0 用預設 */ return typeof x === 'number' ? clamp(x, lo, hi) : x;
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export function fmt(x, sig = 3) {
  if (!isFinite(x)) return '∞'; if (x === 0 || Math.abs(x) < 1e-30) return '0'; const a = Math.abs(x);
  if (a >= 1e5 || a < 1e-3) { let [m, e] = x.toExponential(sig - 1).split('e'); m = String(+m); return m + '×10' + [...String(+e)].map(c => SUP[c]).join(''); }
  return String(+x.toPrecision(sig)).replace('-', '−');
}

/* ---------- 材質：同名同色只建一份，元件重建（參數在變）時不用重編 ---------- */
const MATC = new Map();
export function mat(name = 'matte', col, o) {
  const k = name + '|' + (col || '') + '|' + (o ? JSON.stringify(o) : ''); let m = MATC.get(k); if (m) return m;
  m = makeMaterial(name, col); if (o) { if (o.opacity != null) { m.transparent = o.opacity < 1; m.opacity = o.opacity; m.depthWrite = o.opacity > 0.75; } if (o.side) m.side = T.DoubleSide; if (o.glow) { m.emissive = new T.Color(col || '#ffffff'); m.emissiveIntensity = o.glow; } if (o.flat) m.flatShading = true; if (o.rough != null) m.roughness = o.rough; if (o.over) { m.depthTest = false; m.transparent = true; } if (o.vc) m.vertexColors = true; if (o.offset) { m.polygonOffset = true; m.polygonOffsetFactor = o.offset; m.polygonOffsetUnits = o.offset; } }
  m.userData.shared = true; MATC.set(k, m); return m;
}
const up = V(0, 1, 0), tq = new T.Quaternion(), tv = V(), tv2 = V(), tm = new T.Matrix4();

/* 每個元件拿到一個 Kit：往裡面加形狀、標籤、數值；引擎再讀它 */
export class Kit {
  constructor(env = {}) { this.env = env; this.g = new T.Group(); this.labels = []; this.facts = []; this.parts = new Map(); this.ticks = []; this.ext = []; this.view = { yaw: 24, pitch: 16 }; this.span = 6; this.graph = null; this.notes = []; this.over = false; /* true＝箭頭永遠畫在最上面（力畫在物體裡面也看得到） */ }
  /* ---- 形狀 ---- */
  mesh(geo, m, x = 0, y = 0, z = 0, parent) { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = !m.transparent; q.receiveShadow = true; (parent || this.g).add(q); return q; }
  group(x = 0, y = 0, z = 0, parent) { const q = new T.Group(); q.position.set(x, y, z); (parent || this.g).add(q); return q; }
  box(w, h, d, m, x, y, z, parent) { return this.mesh(roundedBox(w, h, d, Math.min(w, h, d) * 0.08), m, x, y, z, parent); }
  ball(r, m, x, y, z, parent) { return this.mesh(new T.SphereGeometry(r, r > 0.3 ? 64 : 28, r > 0.3 ? 40 : 18), m, x, y, z, parent); }
  cyl(r, h, m, x, y, z, parent) { return this.mesh(bevelCylinder(r, h, Math.min(r, h) * 0.05), m, x, y, z, parent); }
  tubeC(r0, r1, h, m, x, y, z, parent) { return this.mesh(new T.CylinderGeometry(r1, r0, h, 48, 1, true), m, x, y, z, parent); }
  cone(r, h, m, x, y, z, parent) { return this.mesh(new T.ConeGeometry(r, h, 40), m, x, y, z, parent); }
  torus(r, t, m, x, y, z, parent, arc) { return this.mesh(new T.TorusGeometry(r, t, 14, 72, arc || TAU), m, x, y, z, parent); }
  disk(r, m, x, y, z, parent) { const q = this.mesh(new T.CircleGeometry(r, 64), m, x, y, z, parent); q.rotation.x = -Math.PI / 2; return q; }
  /* 兩點之間的圓棒；set(a,b) 可每格更新 */
  rod(r, m, a, b, parent) { const q = this.mesh(new T.CylinderGeometry(r, r, 1, 16), m, 0, 0, 0, parent); q.set = (a, b) => { tv.subVectors(b, a); const L = tv.length(); q.visible = L > 1e-5; if (!q.visible) return q; q.position.copy(a).addScaledVector(tv, 0.5); q.scale.set(1, L, 1); q.quaternion.setFromUnitVectors(up, tv.divideScalar(L)); return q; }; if (a && b) q.set(a, b); return q; }
  /* 箭頭：set(起點, 向量)。長度 0 自動藏起來 */
  arrow(col, a, v, r = 0.022, parent) {
    const m = mat('matte', col, this.over ? { glow: 0.25, over: 1 } : { glow: 0.25 }), q = this.group(0, 0, 0, parent), s = this.mesh(new T.CylinderGeometry(1, 1, 1, 16), m, 0, 0, 0, q), h = this.mesh(new T.ConeGeometry(1, 1, 24), m, 0, 0, 0, q); s.castShadow = h.castShadow = false; if (this.over) s.renderOrder = h.renderOrder = 6;
    q.tip = V(); q.mid = V(); q.set = (a, v) => { const L = v.length(); q.visible = L > 1e-4; q.position.copy(a); q.tip.copy(a).add(v); q.mid.copy(a).addScaledVector(v, 0.55); if (!q.visible) return q; const hl = Math.min(r * 6, L * 0.45), k = Math.min(1, hl / (r * 6) + 0.25); s.scale.set(r * k, L - hl, r * k); s.position.y = (L - hl) / 2; h.scale.set(r * 2.7 * k, hl, r * 2.7 * k); h.position.y = L - hl / 2; q.quaternion.setFromUnitVectors(up, tv2.copy(v).divideScalar(L)); return q; };
    if (a && v) q.set(a, v); return q; }
  /* 沿點列的管子；set(pts) 直接改頂點，不重建 */
  tube(pts, r, m, o = {}) {
    const n = pts.length, k = o.seg || 10, geo = new T.BufferGeometry(), P = new Float32Array(n * k * 3), N = new Float32Array(n * k * 3), I = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; I.push(a, a + k, b, b, a + k, b + k); }
    geo.setIndex(I); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3));
    const q = this.mesh(geo, m, 0, 0, 0, o.parent), t0 = V(), nn = V(), bb = V(), ref = V();
    q.count = n; q.set = (pts, rr) => { ref.set(0, 0, 0); for (let i = 0; i < n; i++) { const p = pts[i]; t0.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]); if (t0.lengthSq() < 1e-14) t0.set(0, 1, 0); t0.normalize();
      if (i === 0) { ref.set(0, 0, 1); if (Math.abs(t0.z) > 0.9) ref.set(0, 1, 0); } nn.copy(ref).addScaledVector(t0, -ref.dot(t0)); if (nn.lengthSq() < 1e-8) nn.set(1, 0, 0).addScaledVector(t0, -t0.x); nn.normalize(); ref.copy(nn); bb.crossVectors(t0, nn); const R = typeof rr === 'function' ? rr(i) : (rr || r);
      for (let j = 0; j < k; j++) { const a = j / k * TAU, c = Math.cos(a), s = Math.sin(a), e = (i * k + j) * 3; const x = nn.x * c + bb.x * s, y = nn.y * c + bb.y * s, z = nn.z * c + bb.z * s; N[e] = x; N[e + 1] = y; N[e + 2] = z; P[e] = p.x + x * R; P[e + 1] = p.y + y * R; P[e + 2] = p.z + z * R; } }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; geo.computeBoundingBox(); geo.computeBoundingSphere(); return q; };
    q.grow = (p) => { geo.setDrawRange(0, Math.max(0, Math.floor((n - 1) * clamp(p, 0, 1))) * k * 6); return q; };
    q.castShadow = o.shadow !== false && !m.transparent; return q.set(pts); }
  curve(fn, a, b, n, r, m, o) { const P = []; for (let i = 0; i <= n; i++) P.push(fn(a + (b - a) * i / n)); return this.tube(P, r, m, o); }
  spring(r, turns, wire, m) { const n = turns * 14 + 1, q = this.tube(Array.from({ length: n }, (_, i) => V(0, i / n, 0)), wire, m, { seg: 7 }), s0 = q.set, d = V(), e1 = V(), e2 = V(); q.span = (a, b) => { d.subVectors(b, a); const L = d.length() || 1e-6; d.divideScalar(L); e1.set(0, 0, 1); if (Math.abs(d.z) > 0.9) e1.set(1, 0, 0); e1.addScaledVector(d, -e1.dot(d)).normalize(); e2.crossVectors(d, e1); const P = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), e = clamp(Math.min(u, 1 - u) / 0.06, 0, 1), A = u * turns * TAU; P.push(a.clone().addScaledVector(d, L * u).addScaledVector(e1, Math.cos(A) * r * e).addScaledVector(e2, Math.sin(A) * r * e)); } return s0(P); }; return q; }
  /* 很多顆一樣的小球／小塊（電子、分子、雨滴）：at(i, 位置, 大小, 顏色) */
  dots(n, r, m, geo) { const q = new T.InstancedMesh(geo || new T.SphereGeometry(r, 14, 10), m, n); q.castShadow = !m.transparent && n < 200; q.frustumCulled = false; this.g.add(q); const s = V(), cc = new T.Color(); q.isDots = true; q.pos = Array.from({ length: n }, () => V());
    q.at = (i, p, k = 1, col, quat) => { q.pos[i].copy(p); s.setScalar(k); tm.compose(p, quat || tq.identity(), s); q.setMatrixAt(i, tm); if (col) q.setColorAt(i, cc.set(col)); q.instanceMatrix.needsUpdate = true; if (col && q.instanceColor) q.instanceColor.needsUpdate = true; }; for (let i = 0; i < n; i++) q.at(i, V(), 0.0001, m.color ? '#ffffff' : null); return q; }
  /* 曲面 y=f(x,z)：依高度上色 */
  surf(f, X, Z, n, m, map) { const geo = new T.PlaneGeometry(1, 1, n, n), p = geo.attributes.position, col = new Float32Array(p.count * 3), cc = new T.Color(); geo.setAttribute('color', new T.BufferAttribute(col, 3)); const q = this.mesh(geo, m, 0, 0, 0); q.castShadow = false;
    q.set = (f) => { let i = 0; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++, i++) { const u = a / n, v = b / n, w = f(lerp(X[0], X[1], u), lerp(Z[0], Z[1], v)); p.setXYZ(i, w.x, w.y, w.z); if (map) { const mc = map(w); mc.isColor ? cc.copy(mc) : cc.set(mc); col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; } else col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 1; } p.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere(); return q; };
    /* PlaneGeometry 轉成 XZ 平面後面朝下，索引順序反過來 */ const I = geo.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } return q.set(f); }
  /* ---- 語意 ---- */
  part(name, ...ms) { this.parts.set(name, (this.parts.get(name) || []).concat(ms)); return ms[0]; }
  /* 標籤：at 是點、物件、或每格算位置的函數；位置與引線由引擎排（不重疊、不跳動） */
  label(text, at, o = {}) { const L = { id: String(o.id || text), text: String(text), at: typeof at === 'function' ? at : at && at.isObject3D ? () => { at.updateWorldMatrix(true, false); return this.g.worldToLocal(at.getWorldPosition(V())); } : () => at, color: o.color || null, dir: o.dir || null, show: o.show || null, big: !!o.big }; this.labels.push(L); return L; }
  fact(name, value, col) { this.facts.push({ name, value, color: col || null }); }
  tick(f) { this.ticks.push(f); }
  /* 取景要多留的點（會飛到那裡、或箭頭會伸到那裡） */
  extend(...p) { this.ext.push(...p); }
  run(t) { for (const f of this.ticks) f(t); }
}
export { roundedBox, bevelCylinder };
