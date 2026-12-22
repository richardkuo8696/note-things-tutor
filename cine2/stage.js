/* cine2／stage.js：3D 舞台。
   模型只說「放哪個元件、數字多少、現在講哪個部位」，舞台負責：
   - 取景：量元件「整段動作」的範圍（不是只看這一刻），算出剛好放進可用區域的鏡頭；區域已扣掉標題、數值列、字幕、2D 看板。
   - 標籤：全部一起排，互不重疊、不出界；排好後黏住位置，真的撞到才換邊，換邊時滑過去（不跳）。
   - 換參數：同一個元件只改數字時，形狀平滑變到新值；換元件時鏡頭飛到旁邊的新位置，前一個留著，回頭講會飛回去。
   - 數值列與同步小圖：數字由元件算好交出來，不經過模型。 */
import { T, Kit, V, DEG, clamp, ease, fmt, C } from './kit.js';
import { buildSet } from '../cine/cine-assets.js';
import { buildRig } from './rigs.js';

const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif';
export const LOOKS = {
  light: { bg: '#ffffff', floor: '#fbfcfe', mirror: 0.22, grid: '#5b8fd9', gridGlow: 1, gridOpacity: 0.4, lineW: 0.8, cell: 0.5, major: 4, minor: 0.35, cross: true, sky: ['#ffffff', '#ffffff'], fogNear: 9, fogFar: 40, envI: 0.95, sunI: 2.3, sunColor: '#ffffff', ink: '#15171b', sub: 'rgba(21,23,27,.62)', halo: 'rgba(255,255,255,.95)', acc: '#e4572e', line: 'rgba(21,23,27,.5)', tone: 'neutral', card: 'rgba(255,255,255,.86)', edge: 'rgba(0,0,0,.09)' },
  dark: { bg: '#05070a', floor: '#080c11', mirror: 0.5, grid: '#cfd8e3', gridGlow: 1, gridOpacity: 0.28, lineW: 0.8, cell: 0.5, major: 4, minor: 0.4, cross: true, sky: ['#05070a', '#10171f'], fogNear: 9, fogFar: 36, envI: 0.5, sunI: 2.0, sunColor: '#ffffff', ink: '#f3f4f6', sub: 'rgba(243,244,246,.66)', halo: 'rgba(0,0,0,.85)', acc: '#f2c14e', line: 'rgba(243,244,246,.55)', tone: 'neutral', card: 'rgba(22,25,30,.82)', edge: 'rgba(255,255,255,.12)' },
};
const sig = (s) => JSON.stringify(s);
/* 數字欄位漸變：同一種元件、只有數字不同時用 */
function mix(a, b, p) { if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * p; if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return b.map((x, i) => mix(a[i], x, p)); if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(b)) { const o = {}; for (const k in b) o[k] = k in a ? mix(a[k], b[k], p) : b[k]; return o; } return b; }
const shape = (s) => JSON.stringify(s, (k, v) => typeof v === 'number' ? 0 : v);

export class Stage {
  constructor(host, o = {}) {
    this.host = host; this.o = o; this.dark = !!o.dark; this.time = 0; this.slots = []; this.cur = null; this.issues = []; this.hl = new Set(); this.title = ''; this.rect = null; this.quality = 2; this.buildMs = 0;
    const cv = this.canvas = document.createElement('canvas'), ov = this.ov = document.createElement('canvas'); for (const c of [cv, ov]) { c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'; host.appendChild(c); } this.ctx = ov.getContext('2d');
    const r = this.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.manual }); r.outputColorSpace = T.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(30, 1, 0.1, 400); this.world = new T.Group(); this.scene.add(this.world);
    const pm = new T.PMREMGenerator(r); this.scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose();
    this.sun = new T.DirectionalLight('#fff', 2.4); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.012; this.sun.shadow.radius = 3; this.scene.add(this.sun, this.sun.target);
    this.fill = new T.HemisphereLight('#ffffff', '#8b94a3', 0.5); this.scene.add(this.fill);
    this.cam = { look: V(0, 0.8, 0), yaw: 24, pitch: 16, dist: 7, ox: 0, oy: 0 }; this.goal = null; this.setTheme(this.dark);
    this.resize(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.resize()).observe(host);
    if (!o.manual) { this._last = performance.now(); this._perf = []; const f = () => { this._raf = requestAnimationFrame(f); if (document.hidden || this.paused) { this._last = performance.now(); return; } const n = performance.now(), dt = Math.min(0.1, (n - this._last) / 1000); this._last = n; try { this.frame(dt); } catch (e) { this.issue('畫面更新出錯：' + e.message); } this._auto(dt); }; this._raf = requestAnimationFrame(f); }
  }
  setTheme(dark) { this.dark = !!dark; const L = this.L = LOOKS[dark ? 'dark' : 'light']; if (this.set) this.scene.remove(this.set.group); this.set = buildSet('grid', this.scene, Object.assign({}, L, this.quality < 1 ? { mirror: 0 } : {})); this.set.group.traverse(x => { if (x.isMesh && x.position.y === 0.002) x.position.y = 0.004; if (x.isMesh && x.renderOrder >= 0) x.renderOrder = -5; /* 地板先畫：不然後半邊的透明物體（透鏡、玻璃）會被地板蓋掉 */ });
    const sky = this.set.group.userData.sky; if (sky) sky.material.toneMapped = false; /* 白底就是白的，不被色調映射壓成灰 */
    this.scene.background = new T.Color(L.bg); this.scene.fog = this.set.fog; this.scene.environmentIntensity = L.envI; this.sun.intensity = L.sunI; this.renderer.toneMapping = T.NeutralToneMapping; this.renderer.toneMappingExposure = 1; }
  resize() { const w = Math.max(2, this.host.clientWidth), h = Math.max(2, this.host.clientHeight), d = Math.min(window.devicePixelRatio || 1, this.quality >= 2 ? 1.75 : this.quality === 1 ? 1.25 : 1); this.W = w; this.H = h; this.renderer.setPixelRatio(d); this.renderer.setSize(w, h, false); const k = this.dpr = Math.min(window.devicePixelRatio || 1, 2); this.ov.width = Math.round(w * k); this.ov.height = Math.round(h * k); this.camera.aspect = w / h; if (this.cur) { this._aim(0); this.frame(0); /* 改大小會清空畫布，馬上補畫一張，不閃黑 */ } }
  /* 掉格時自動省：先降解析度，再拿掉地板倒影 */
  _auto(dt) { this._perf.push(dt); if (this._perf.length < 80) return; const a = this._perf.sort((x, y) => x - y)[40]; this._perf = []; this.fps = 1 / a; if (a > 0.03 && this.quality > 0) { this.quality--; if (this.quality < 1) this.setTheme(this.dark); this.resize(); } }
  /* 3D 可用的區域（像素）；沒設就是整個畫面 */
  setRect(r, dur = 0.7) { const s = r ? [r.x, r.y, r.w, r.h].join() : ''; if (s === this._rs) return; this._rs = s; this.rect = r; if (this.cur) this._aim(dur); }

  /* ---------------- 放元件 ---------------- */
  _make(spec) {
    const t0 = performance.now(), arr = (Array.isArray(spec) ? spec : [spec]).filter(Boolean).slice(0, 3); let K;
    if (arr.length === 1) K = buildRig(arr[0], this.dark); else K = this._row(arr.map(s => ({ s, k: buildRig(s, this.dark) })));
    this._measure(K); const big = K.bounds.getSize(V()).length(); if (!(big < 60)) throw new Error('參數讓形狀大到放不進畫面'); if (!K.over && K.bounds.min.y < 0.02) { const d = 0.02 - K.bounds.min.y; K.g.position.y = d; K.bounds.min.y += d; K.bounds.max.y += d; for (const p of K.pts) p.y += d; } /* 不可插進地板：整個抬高 */ this.buildMs = performance.now() - t0; return K; }
  /* 並排比較：各自量好大小、縮到一樣高、排成一列，底部對齊 */
  /* 並排之後會變成又寬又扁的一條（例如兩組光路）就改成上下疊，字才看得清楚 */
  _row(L) { const K = new Kit(), W = []; for (const { k } of L) { this._measure(k); const b = k.bounds, sz = b.getSize(V()); W.push({ k, b, s: 1 / Math.max(sz.y, sz.x * 0.75, 0.2) * 2 }); }
    const ws = W.map(q => (q.b.max.x - q.b.min.x) * q.s), hs = W.map(q => (q.b.max.y - q.b.min.y) * q.s), stack = L.length > 1 && (ws.reduce((a, b) => a + b, 0) + 0.8 * (L.length - 1)) / Math.max(...hs) > 4; let x = 0, y = 0; if (stack) y = hs.reduce((a, b) => a + b + 0.75, 0) - 0.75;
    W.forEach(({ k, b, s }, i) => { const h = new T.Group(); h.add(k.g); k.g.scale.setScalar(s); if (stack) { y -= hs[i]; k.g.position.set(-(b.min.x + b.max.x) / 2 * s, y - b.min.y * s, 0); y -= 0.75; } else { k.g.position.set(x - b.min.x * s, Math.max(0, -b.min.y * s), 0); x += ws[i] + 0.8; } K.g.add(h); const off = k.g.position.clone();
      const nm = L[i].s.name || L[i].s.label; if (nm) K.label(nm, V(off.x + (b.min.x + b.max.x) / 2 * s, b.max.y * s + off.y, 0), { big: true, dir: 'up' });
      for (const q of k.labels) K.labels.push(Object.assign({}, q, { id: (i + 1) + '.' + q.id, raw: q.id, at: (t) => q.at(t).clone().multiplyScalar(s).add(off) })); for (const f of k.facts) K.facts.push(Object.assign({}, f, { name: (nm ? nm + ' ' : '') + f.name })); for (const [n, m] of k.parts) K.part(n, ...m); K.tick(t => k.run(t)); K.span = Math.max(K.span, k.span); });
    K.view = { yaw: clamp(W[0].k.view.yaw * 0.5, -20, 20), pitch: stack ? Math.min(8, W[0].k.view.pitch) : W[0].k.view.pitch }; return K; }
  /* 量「整段動作」的範圍：取樣一整輪，把每個時間點的外框與標籤點都算進去 */
  _measure(K) { const B = new T.Box3(), pts = [], b = new T.Box3(), inv = new T.Matrix4(), m4 = new T.Matrix4(); const n = K.samples || 14; K.g.updateMatrixWorld(true); inv.copy(K.g.matrixWorld).invert();
    for (let i = 0; i <= n; i++) { K.run(K.span * i / n); K.g.updateMatrixWorld(true); K.g.traverse(q => { if (!q.isMesh || !q.visible || q.userData.nobox) return; let v = q.parent; while (v && v !== K.g) { if (!v.visible) return; v = v.parent; }
        if (q.isInstancedMesh) { if (q.isDots) for (const p of q.pos) { b.min.copy(p); b.max.copy(p); m4.multiplyMatrices(inv, q.matrixWorld); b.applyMatrix4(m4); B.union(b); if (i % 4 === 0 && pts.length < 3000) pts.push(b.min.clone()); } return; }
        if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); b.copy(q.geometry.boundingBox); if (b.isEmpty() || !isFinite(b.min.x)) return; m4.multiplyMatrices(inv, q.matrixWorld); for (let c = 0; c < 8; c++) { const p = V(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z).applyMatrix4(m4); B.expandByPoint(p); if (pts.length < 6000) pts.push(p); } });
      for (const L of K.labels) { try { const p = L.at(K.span * i / n); if (p && isFinite(p.x + p.y + p.z)) { B.expandByPoint(p); pts.push(p.clone()); } } catch (e) {} } }
    for (const p of K.ext) { B.expandByPoint(p); pts.push(p.clone()); } if (B.isEmpty()) B.set(V(-1, 0, -1), V(1, 1, 1));
    K.bounds = B; K.pts = hull(pts, B); }

  show(spec, o = {}) {
    if (!spec || (Array.isArray(spec) && !spec.length)) { return null; } const S = sig(spec), kind = [].concat(spec).map(x => x && x.kind).join('+');
    let s = this.slots.find(q => q.sig === S), c = this.cur;
    if (s && s === c) { this._opts(o); this._aim(o.dur == null ? 0.9 : o.dur); return s; }
    if (!s && c && c.kind === kind) { /* 同一個元件改參數：留在原地，數字平滑變過去 */
      const from = c.spec, same = shape(from) === shape(spec); let K; try { K = this._make(spec); } catch (e) { this.issue('元件「' + kind + '」做不出來：' + e.message); return null; }
      const slow = this.buildMs > 14; c.morph = null; if (same && !slow && !this.o.nomorph) c.morph = { a: from, b: spec, t0: this.time, dur: 0.8 }; this._swap(c, K); c.spec = spec; c.sig = S; this._opts(o); this._aim(o.dur == null ? 0.9 : o.dur); return c; }
    if (!s) { let K; try { K = this._make(spec); } catch (e) { this.issue('元件「' + kind + '」做不出來：' + e.message); console.error(e); return null; }
      const R = K.bounds.getSize(V()).length() / 2, last = this.slots.length ? Math.max(...this.slots.map(q => q.x + q.r)) : null; s = { kind, spec, sig: S, K: null, x: last == null ? 0 : last + R + 3, r: R, root: new T.Group(), t0: this.time, lab: new Map() }; s.root.position.x = s.x; this.world.add(s.root); this._swap(s, K); this.slots.push(s); }
    s.root.visible = true; this.cur = s; this._opts(o); this._aim(o.dur == null ? (c ? 1.25 : 0) : o.dur, !!c); if (!c || o.dur === 0) s.born = this.time - 9; else s.born = this.time;
    while (this.slots.length > 5) { const q = this.slots.find(q => q !== s && q !== c); this._drop(q); } return s; }
  _opts(o) { this.hl = new Set([].concat(o.hl || []).map(String)); this.viewReq = o.view || null; this.focusReq = o.focus || null; if (this.cur) { this._hlFix(this.cur.K); this._paint(this.cur); } }
  /* 模型寫的部位名稱對到元件裡真的有的名字：「摩擦力」對到數值列「靜摩擦力 f」和標籤「f」；完全對不到就不強調，免得整個畫面變淡 */
  _hlFix(K) { const n = (x) => String(x).replace(/[\s_()（）]/g, '').toLowerCase(), out = new Set(), names = [...K.labels.map(l => l.id), ...K.labels.map(l => l.raw || l.text), ...K.parts.keys()].map(String); for (const h of this.hl) { const b = n(h); if (!b) continue; for (const x of names) { const a = n(x); if (a === b || (a.length > 1 && b.length > 1 && (a.includes(b) || b.includes(a)))) out.add(x); } for (const f of K.facts) if (n(f.name) === b || (b.length > 1 && n(f.name).includes(b))) { out.add(f.name); const t = String(f.name).split(/[\s（）()]+/).pop(); for (const x of names) if (n(x) === n(t)) out.add(x); } } this.hl = out; }
  _swap(s, K) { if (s.K) { s.root.remove(s.K.g); dispose(s.K.g); } s.K = K; s.root.add(K.g); s.r = K.bounds.getSize(V()).length() / 2; this._paint(s); }
  _drop(q) { this.world.remove(q.root); dispose(q.root); this.slots.splice(this.slots.indexOf(q), 1); }
  clear() { this.issues.length = 0; for (const q of this.slots.slice()) this._drop(q); this.cur = null; this.hl = new Set(); this.goal = null; }
  issue(m) { if (!this.issues.includes(m)) { this.issues.push(m); (this.o.log || (() => {}))('[3D] ' + m); } }
  /* 現在講的部位：發亮；名稱可寫部位名或標籤文字 */
  _isHl(id, raw) { if (!this.hl.size) return false; const n = (x) => String(x).replace(/[\s_()（）]/g, '').toLowerCase(), a = n(id), r = raw && n(raw); for (const h of this.hl) { const b = n(h); if (b && (a === b || r === b || a.startsWith(b) || b.startsWith(a))) return true; } return false; }
  _paint(s) { const K = s.K; K.g.traverse(q => { if (q.isMesh && q.userData.m0) { if (q.material !== q.userData.m0) q.material.dispose(); q.material = q.userData.m0; q.userData.m0 = null; } }); s.pulse = [];
    if (this.hl.size) for (const [n, ms] of K.parts) if (this._isHl(n)) for (const r of ms) r.traverse(q => { if (!q.isMesh || q.isInstancedMesh || !q.material.emissive) return; q.userData.m0 = q.material; q.material = q.material.clone(); q.material.emissive.set(this.L.acc); s.pulse.push(q.material); }); }

  /* ---------------- 取景 ---------------- */
  _region() { const r = this.rect || { x: 0, y: 0, w: this.W, h: this.H }, K = this.cur && this.cur.K, m = Math.min(26, r.w * 0.04), top = 10 + (this.title ? 40 : 0); const fh = K && K.facts.length ? this._factLines(r.w - 2 * m).length * 30 + 12 : 0; let w = r.w, gr = null; let h = r.h;
    if (K && K.graph) { if (r.w > 700) { const gw = clamp(r.w * 0.32, 250, 400); w -= gw + 10; const gh = Math.min(gw * 0.78, r.h - top - fh - 30); gr = { x: r.x + r.w - gw - 8, y: r.y + top + (r.h - top - fh - gh) / 2, w: gw, h: gh }; } else if (r.h > 420) { const gh = clamp(r.h * 0.26, 120, 190); h -= gh + 8; gr = { x: r.x + m, y: r.y + r.h - fh - gh, w: r.w - 2 * m, h: gh }; } }
    return { r, m, top, fh, gr, x: r.x + m, y: r.y + top, w: w - 2 * m, h: h - top - fh, fy: r.y + r.h - fh }; }
  _pose(yaw, pitch) { const y = yaw * DEG, p = pitch * DEG; return V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); }
  /* 二分找最近距離，再把投影中心對到區域中心；做三次就收斂 */
  fit(pts, origin, yaw, pitch, R, padK = 1) {
    const cam = this.camera.clone(); cam.fov = 30; cam.clearViewOffset(); cam.aspect = this.W / this.H; cam.near = 0.01; cam.far = 1000; cam.updateProjectionMatrix(); const dir = this._pose(yaw, pitch), hw = R.w / this.W, hh = R.h / this.H; const labels = this.cur && this.cur.K.labels.length ? 1 : 0, px = clamp(1 - (labels ? 150 : 20) / R.w, 0.62, 0.95) * padK, py = clamp(1 - (labels ? 84 : 16) / R.h, 0.62, 0.95) * padK;
    const look = V(); const B = new T.Box3().setFromPoints(pts); B.getCenter(look).add(origin); const P = pts.map(p => p.clone().add(origin)), q = V(); let dist = 10;
    const ext = (d) => { cam.position.copy(look).addScaledVector(dir, d); cam.lookAt(look); cam.updateMatrixWorld(); let a = 9, b = -9, c = 9, e = -9; for (const p of P) { q.copy(p).project(cam); if (q.z > 1 || q.z < -1) return null; a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); e = Math.max(e, q.y); } return [a, b, c, e]; };
    for (let it = 0; it < 4; it++) { let lo = 0.05, hi = 400; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2, x = ext(m); if (x && x[1] - x[0] <= 2 * hw * px && x[3] - x[2] <= 2 * hh * py) hi = m; else lo = m; } dist = hi; const x = ext(dist); if (!x) break; const s = Math.tan(15 * DEG) * dist, right = V(1, 0, 0).applyQuaternion(cam.quaternion), u = V(0, 1, 0).applyQuaternion(cam.quaternion); look.addScaledVector(right, (x[0] + x[1]) / 2 * s * cam.aspect).addScaledVector(u, (x[2] + x[3]) / 2 * s); }
    return { look, dist, yaw, pitch, ox: 0.5 - (R.x + R.w / 2) / this.W, oy: 0.5 - (R.y + R.h / 2) / this.H }; }
  _aim(dur, fly) { const s = this.cur; if (!s) return; const K = s.K, R = this._region(); let { yaw, pitch } = K.view; const vw = this.viewReq; if (vw === 'front') { yaw = 0; pitch = 6; } else if (vw === 'side') { yaw = 90; pitch = 8; } else if (vw === 'top') { yaw = 0; pitch = 78; } else if (vw === 'back') { yaw += 180; } else if (vw === 'iso') { yaw = 38; pitch = 30; }
    let pts = K.pts, pad = 1; if (this.focusReq) { const f = this._focusPts(K, this.focusReq); if (f) { pts = f; pad = 0.72; } }
    const g = this.fit(pts, s.root.position, yaw, pitch, R, pad); this.reg = R;
    const r = K.bounds.getSize(V()).length() / 2, c0 = K.bounds.getCenter(V()).add(s.root.position), sc = this.sun.shadow.camera; this.sun.target.position.copy(c0); this.sun.position.copy(c0).add(V(0.35, 1, 0.55).normalize().multiplyScalar(r * 2 + 4)); sc.left = sc.bottom = -r * 1.25; sc.right = sc.top = r * 1.25; sc.near = 0.1; sc.far = r * 4 + 9; sc.updateProjectionMatrix();   // 陰影範圍固定在元件上，不跟鏡頭跑（跟著跑影子邊緣會一直閃）
    this.set.group.position.x = Math.round(c0.x / 2) * 2;
    if (!dur) { Object.assign(this.cam, g, { look: g.look.clone() }); this.goal = null; } else { const a = Object.assign({}, this.cam, { look: this.cam.look.clone() }); while (g.yaw - a.yaw > 180) a.yaw += 360; while (g.yaw - a.yaw < -180) a.yaw -= 360; this.goal = { a, b: g, t0: this.time, dur, arc: fly ? 0.16 : 0 }; } }
  _focusPts(K, f) { const ids = [].concat(f).map(String), n = (x) => String(x).toLowerCase().replace(/\s/g, ''), out = []; K.run(0); K.g.updateMatrixWorld(true); const inv = K.g.parent ? K.g.parent.matrixWorld.clone().invert() : K.g.matrixWorld.clone().invert(); for (const id of ids) { for (const [k, ms] of K.parts) if (n(k) === n(id)) for (const m of ms) { const b = new T.Box3().setFromObject(m); if (!b.isEmpty()) { b.applyMatrix4(inv); for (let c = 0; c < 8; c++) out.push(V(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z)); } } if (!out.length) for (const L of K.labels) if (n(L.id) === n(id)) out.push(L.at(0).clone().applyMatrix4(K.g.matrix)); }
    if (!out.length) return null; const b = new T.Box3().setFromPoints(out), sz = K.bounds.getSize(V()).length() * 0.3, c = b.getCenter(V()), h = b.getSize(V()).multiplyScalar(0.5); const e = Math.max(sz / 2, h.length()); return [c.clone().add(V(e, e * 0.7, 0)), c.clone().add(V(-e, -e * 0.7, 0)), c.clone().add(V(0, 0, e * 0.6)), c.clone().add(V(0, 0, -e * 0.6))]; }

  /* ---------------- 每一格 ---------------- */
  advance(sec, fps = 30) { const n = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < n; i++) this.frame(1 / fps, i === n - 1); }
  frame(dt, draw = true) {
    this.time += dt; const s = this.cur, c = this.cam; if (!s) { if (draw && !this.bare) { this._camera(); this.renderer.render(this.scene, this.camera); this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.ov.width, this.ov.height); } return; }
    if (s.morph) { const m = s.morph, p = clamp((this.time - m.t0) / m.dur, 0, 1); try { this._swap(s, buildRig2(p >= 1 ? m.b : mix(m.a, m.b, ease(p)), this)); } catch (e) { } if (p >= 1) s.morph = null; }
    if (this.goal) { const g = this.goal, p = clamp((this.time - g.t0) / g.dur, 0, 1), e = ease(p); c.look.lerpVectors(g.a.look, g.b.look, e); for (const k of ['yaw', 'pitch', 'ox', 'oy']) c[k] = g.a[k] + (g.b[k] - g.a[k]) * e; c.dist = Math.exp(Math.log(g.a.dist) + (Math.log(g.b.dist) - Math.log(g.a.dist)) * e) * (1 + g.arc * Math.sin(Math.PI * e)); if (p >= 1) this.goal = null; }
    for (const q of this.slots) { const on = q === s || (this.goal && this.goal.arc); q.root.visible = !!on; if (on) { const t = this.time - q.t0; q.K.run(t); if (q === s && q.born != null) { const e = ease((this.time - q.born) / 0.7); q.root.scale.setScalar(0.86 + 0.14 * e); } else q.root.scale.setScalar(1); } }
    if (s.pulse) for (const m of s.pulse) m.emissiveIntensity = 0.42 + 0.3 * Math.sin(this.time * 4);
    if (!draw) { this._labels(dt, false); return; } this._camera(); if (!this.o.nogl) { this.renderer.render(this.scene, this.camera); s.drawn = true; } this._labels(dt, true); }
  _camera() { const c = this.cam, cam = this.camera, y = c.yaw + (this.o.nosway ? 0 : 3.2 * Math.sin(this.time / 3.4)), d = this._pose(y, c.pitch); cam.position.copy(c.look).addScaledVector(d, c.dist); if (cam.position.y < 0.06) cam.position.y = 0.06; cam.up.set(0, 1, 0); cam.lookAt(c.look); cam.fov = 30; cam.near = Math.max(0.02, c.dist * 0.04); cam.far = c.dist * 6 + 400; cam.setViewOffset(this.W, this.H, this.W * c.ox, this.H * c.oy, this.W, this.H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const F = this.scene.fog; if (F) { F.near = c.dist + 5; F.far = c.dist + 38; } for (const m of this.set.group.userData.gridMats || []) { m.uniforms.fadeFar.value = c.dist * 1.6 + 16; m.uniforms.cell.value = c.dist > 14 ? 1 : 0.5; } }
  px(p) { const q = p.clone().project(this.camera); return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, z: q.z }; }

  /* ---------------- 標籤：整批一起排、黏住位置 ---------------- */
  _labels(dt, draw) {
    const g = this.ctx, s = this.cur, K = s.K, t = this.time - s.t0, R = this.reg || this._region(), L0 = this.L; if (!draw) { this._ldt = (this._ldt || 0) + dt; return; } dt += this._ldt || 0; this._ldt = 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.ov.width, this.ov.height); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); const flying = !!(this.goal && this.goal.arc), fs = clamp(Math.min(R.w / 34, R.h / 19), 15, 21);
    const box = { x0: R.r.x + 6, y0: R.y - 2, x1: R.x + R.w + R.m * 0.6, y1: R.y + R.h + 4 };
    K.g.updateWorldMatrix(true, true); const cen = this.px(K.bounds.getCenter(V()).applyMatrix4(s.root.matrixWorld)), items = [];
    for (const L of K.labels) { let on = true; try { on = !L.show || L.show(t); } catch (e) {} let st = s.lab.get(L.id); if (!st) { st = { a: 0, dx: null }; s.lab.set(L.id, st); } st.a = clamp(st.a + (on && !flying ? dt / 0.35 : -dt / 0.2), 0, 1); if (st.a <= 0) { st.dx = null; continue; } let p; try { p = L.at(t); } catch (e) { continue; } if (!p || !isFinite(p.x + p.y + p.z)) continue; p = this.px(p.clone().applyMatrix4(K.g.matrixWorld)); if (p.z > 1) continue; const f = L.big ? fs * 1.12 : fs; g.font = `600 ${f}px ${FONT}`; items.push({ L, st, x: p.x, y: p.y, w: subWidth(g, L.text, f) + 10, h: f * 1.38, f }); }
    this._place(items, box, cen, s);
    const placed = this.lastLabels = [];
    for (const q of items) { const { L, st } = q, hl = this._isHl(L.id, L.raw), dim = this.hl.size && !hl && !this.hlSoft ? 0.42 : 1; const k = 1 - Math.exp(-dt * 9); if (st.sx == null || st.a < 0.05) { st.sx = st.dx; st.sy = st.dy; } st.sx += (st.dx - st.sx) * k; st.sy += (st.dy - st.sy) * k; const cx = q.x + st.sx, cy = q.y + st.sy; placed.push({ id: L.id, x0: cx - q.w / 2, x1: cx + q.w / 2, y0: cy - q.h / 2, y1: cy + q.h / 2, ax: q.x, ay: q.y, a: st.a });
      g.globalAlpha = st.a * dim; const ex = clamp(q.x, cx - q.w / 2, cx + q.w / 2), ey = clamp(q.y, cy - q.h / 2 + 2, cy + q.h / 2 - 2), d = Math.hypot(ex - q.x, ey - q.y); if (d > 9) { g.strokeStyle = L0.halo; g.lineWidth = 3.4; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(ex, ey); g.stroke(); g.strokeStyle = hl ? L0.acc : L0.line; g.lineWidth = 1.4; g.stroke(); g.fillStyle = hl ? L0.acc : L0.ink; g.beginPath(); g.arc(q.x, q.y, 2.6, 0, 7); g.fill(); }
      g.font = `600 ${q.f}px ${FONT}`; subText(g, L.text, cx - q.w / 2 + 5, cy, q.f, hl ? L0.acc : L.color ? ink(L.color, this.dark) : L0.ink, L0.halo); }
    g.globalAlpha = flying ? 0 : 1; if (!flying) { this._drawFacts(g, R); if (K.graph && R.gr) this._drawGraph(g, K.graph, R.gr, t, K.span); } g.globalAlpha = 1;
    if (this.title) { g.font = `700 21px ${FONT}`; subText(g, this.title, R.r.x + R.m, R.r.y + 26, 21, L0.ink, L0.halo); }
  }
  _place(items, B, cen, s) {
    const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, cand = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; cand.push([Math.cos(a), Math.sin(a)]); }
    const rc = (q, dx, dy) => [q.x + dx - q.w / 2, q.y + dy - q.h / 2, q.x + dx + q.w / 2, q.y + dy + q.h / 2], ov = (a, b, m = 3) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + m);
    const cost = (q, dx, dy, others) => { const r = rc(q, dx, dy); let c = 0; const out = Math.max(0, B.x0 - r[0]) + Math.max(0, r[2] - B.x1) + Math.max(0, B.y0 - r[1]) + Math.max(0, r[3] - B.y1); c += out * 60; for (const o of others) { if (o === q) continue; if (o.r) { const v = ov(r, o.r); if (v) c += 900 + v * 6; if (segHit(q.x, q.y, q.x + dx, q.y + dy, o.r)) c += 380; if (segHit(o.x, o.y, (o.r[0] + o.r[2]) / 2, (o.r[1] + o.r[3]) / 2, r)) c += 380; } if (o.x > r[0] - 5 && o.x < r[2] + 5 && o.y > r[1] - 5 && o.y < r[3] + 5) c += 260; }
      const L = Math.hypot(dx, dy); c += L * 0.9; const ux = q.x - cen.x, uy = q.y - cen.y, U = Math.hypot(ux, uy) || 1; c -= (dx * ux + dy * uy) / (L || 1) / U * 26; const D = DIR[q.L.dir]; if (D) c -= (dx * D[0] + dy * D[1]) / (L || 1) * 120; return c; };
    /* 已經有位置的：沒撞到就不動 */
    for (const q of items) q.r = q.st.dx != null ? rc(q, q.st.dx, q.st.dy) : null;
    const bad = (q) => { if (!q.r) return true; if (q.r[0] < B.x0 - 4 || q.r[2] > B.x1 + 4 || q.r[1] < B.y0 - 4 || q.r[3] > B.y1 + 4) return true; return items.some(o => o !== q && o.r && ov(q.r, o.r, 0) > 0); };
    const best = (q) => { let b = null; for (const [ux, uy] of cand) for (const k of [1, 1.7, 2.7, 4]) { const dx = ux * (q.w / 2 + 13 * k), dy = uy * (q.h / 2 + 13 * k), c = cost(q, dx, dy, items); if (!b || c < b.c) b = { c, dx, dy }; } q.st.dx = b.dx; q.st.dy = b.dy; q.r = rc(q, b.dx, b.dy); };
    let todo = items.filter(bad); if (!todo.length) return; for (let pass = 0; pass < 4 && todo.length; pass++) { for (const q of todo) best(q); todo = items.filter(bad); } if (todo.length) { for (const q of items) q.r = null; for (const q of items) best(q); for (let p = 0; p < 3; p++) for (const q of items.filter(bad)) best(q); } }

  /* ---------------- 數值列與同步小圖 ---------------- */
  _factLines(W) { const g = this.ctx, F = this.cur ? this.cur.K.facts : [], out = [[]]; let x = 0; g.font = `600 16px ${FONT}`; for (const f of F) { const w = subWidth(g, f.name + ' = ' + f.value, 16) + 30; if (x + w > W && out[out.length - 1].length) { if (out.length >= 3) break; out.push([]); x = 0; } out[out.length - 1].push({ f, x, w }); x += w; } for (const l of out) l.W = l.reduce((a, q) => a + q.w, 0); return out; }
  _drawFacts(g, R) { if (!R.fh) return; const L0 = this.L, lines = this._factLines(R.r.w - 2 * R.m); lines.forEach((l, i) => { const y = R.fy + 17 + i * 30, x0 = R.r.x + (R.r.w - l.W) / 2; for (const q of l) { const hl = this._isHl(q.f.name); g.fillStyle = L0.card; g.strokeStyle = hl ? L0.acc : L0.edge; g.lineWidth = hl ? 2 : 1; g.beginPath(); g.roundRect(x0 + q.x + 3, y - 13, q.w - 6, 26, 8); g.fill(); g.stroke(); g.font = `600 16px ${FONT}`; subText(g, q.f.name + ' = ' + q.f.value, x0 + q.x + 15, y, 16, q.f.color ? ink(q.f.color, this.dark) : L0.ink); } }); }
  _drawGraph(g, G, r, t, span) { const L0 = this.L, tt = G.period ? t % G.period : t; g.fillStyle = L0.card; g.strokeStyle = L0.edge; g.lineWidth = 1; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 12); g.fill(); g.stroke(); const x0 = r.x + 48, x1 = r.x + r.w - 16, y0 = r.y + r.h - 32, y1 = r.y + 34, X = (v) => x0 + (v - G.X[0]) / (G.X[1] - G.X[0]) * (x1 - x0), Y = (v) => y0 - (v - G.Y[0]) / ((G.Y[1] - G.Y[0]) || 1) * (y0 - y1);
    g.strokeStyle = L0.line; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x0, y1 - 6); g.lineTo(x0, y0); g.lineTo(x1 + 6, y0); g.stroke(); if (G.Y[0] < 0 && G.Y[1] > 0) { g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x0, Y(0)); g.lineTo(x1, Y(0)); g.stroke(); g.globalAlpha = 1; }
    g.font = `500 12.5px ${FONT}`; for (const v of ticks(G.Y[0], G.Y[1], 4)) { g.textAlign = 'right'; g.fillStyle = L0.sub; g.textBaseline = 'middle'; g.fillText(fmt(v), x0 - 7, Y(v)); } for (const v of ticks(G.X[0], G.X[1], 5)) { g.textAlign = 'center'; g.fillStyle = L0.sub; g.fillText(fmt(v), X(v), y0 + 12); } g.textAlign = 'left'; g.font = `600 13.5px ${FONT}`; subText(g, G.y, r.x + 12, r.y + 16, 13.5, L0.ink); const wx = subWidth(g, G.x, 13); subText(g, G.x, x1 - wx + 6, y0 + 24.5, 13, L0.ink);
    g.save(); g.beginPath(); g.rect(x0, y1 - 6, x1 - x0 + 4, y0 - y1 + 8); g.clip(); const cx = G.cursor ? G.cursor(tt) : null; for (const l of G.lines) { g.strokeStyle = l.color || L0.acc; g.lineWidth = l.dash ? 1.6 : 2.6; g.setLineDash(l.dash ? [5, 4] : []); g.globalAlpha = l.dash ? 0.75 : 1; g.beginPath(); let pen = false; for (let i = 0; i <= 160; i++) { const x = G.X[0] + (G.X[1] - G.X[0]) * i / 160; if (G.draw && !l.dash && cx != null && x > cx) break; const y = l.f(x); if (!isFinite(y)) { pen = false; continue; } pen ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)); pen = true; } g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; g.restore();
    let ly = r.y + 16, lx = r.x + r.w - 14; for (const l of [...G.lines].reverse()) if (l.label) { g.font = `600 13px ${FONT}`; const w = subWidth(g, l.label, 13); lx -= w; subText(g, l.label, lx, ly, 13, ink(l.color || L0.acc, this.dark)); lx -= 14; }
    if (cx != null) for (const l of G.lines) { if (l.dash) continue; const y = l.f(clamp(cx, G.X[0], G.X[1])); if (!isFinite(y)) continue; g.fillStyle = l.color || L0.acc; g.beginPath(); g.arc(X(clamp(cx, G.X[0], G.X[1])), Y(y), 5, 0, 7); g.fill(); g.strokeStyle = L0.halo; g.lineWidth = 1.6; g.stroke(); } }
}
function buildRig2(spec, st) { return st._make(spec); }
/* 取景只需要外圍的點：各方向最遠的那幾個 */
function hull(pts, B) { const out = [], seen = new Set(); for (let i = 0; i < 90; i++) { const z = 1 - 2 * (i + 0.5) / 90, a = i * 2.399963, r = Math.sqrt(1 - z * z), d = [r * Math.cos(a), z, r * Math.sin(a)]; let m = -Infinity, k = -1; for (let j = 0; j < pts.length; j++) { const v = pts[j].x * d[0] + pts[j].y * d[1] + pts[j].z * d[2]; if (v > m) { m = v; k = j; } } if (k >= 0 && !seen.has(k)) { seen.add(k); out.push(pts[k]); } } return out.length ? out : [B.min.clone(), B.max.clone()]; }
function dispose(g) { g.traverse(q => { if (q.isMesh) { q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); if (q.userData.m0) q.material.dispose(); else if (!q.material.userData.shared) q.material.dispose(); } }); }
function segHit(ax, ay, bx, by, r) { let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay; for (const [p, q] of [[-dx, ax - r[0]], [dx, r[2] - ax], [-dy, ay - r[1]], [dy, r[3] - ay]]) { if (p === 0) { if (q < 0) return false; } else { const u = q / p; if (p < 0) t0 = Math.max(t0, u); else t1 = Math.min(t1, u); if (t0 > t1) return false; } } return true; }
function ticks(a, b, n) { const s0 = (b - a) / n, m = Math.pow(10, Math.floor(Math.log10(s0))), k = s0 / m, s = (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * m, o = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-6; v += s) o.push(Math.abs(v) < s * 1e-6 ? 0 : v); return o; }
/* 顏色在白底／黑底上都要讀得到：太亮壓暗、太暗提亮 */
const INK = new Map(); function ink(c, dark) { const k = c + dark; if (INK.has(k)) return INK.get(k); const q = new T.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, h.s, dark ? Math.max(h.l, 0.66) : Math.min(h.l, 0.42)); const r = '#' + q.getHexString(); INK.set(k, r); return r; }
/* 小排版：F_N、v_{0}、x^2 的上下標 */
function runs(s) { const out = []; const re = /([_^])(\{[^}]*\}|[A-Za-z0-9+\-−]+)|([^_^]+)/g; let m; while ((m = re.exec(String(s)))) out.push(m[1] ? { t: m[2].replace(/[{}]/g, ''), k: m[1] === '_' ? 1 : -1 } : { t: m[3], k: 0 }); return out; }
function subWidth(g, s, f) { const F = g.font; let w = 0; for (const r of runs(s)) { g.font = F.replace(/[\d.]+px/, (r.k ? f * 0.72 : f) + 'px'); w += g.measureText(r.t).width; } g.font = F; return w; }
function subText(g, s, x, y, f, col, halo) { const F = g.font; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const R = runs(s); for (const ps of halo ? [0, 1] : [1]) { let X = x; for (const r of R) { g.font = F.replace(/[\d.]+px/, (r.k ? f * 0.72 : f) + 'px'); const yy = y + r.k * f * 0.3; if (!ps) { g.strokeStyle = halo; g.lineWidth = f * 0.26; g.strokeText(r.t, X, yy); } else { g.fillStyle = col; g.fillText(r.t, X, yy); } X += g.measureText(r.t).width; } } g.font = F; }
export { C, fmt };
