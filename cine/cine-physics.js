/* Cine3D 物理：真正的剛體物理（Rapier，Apache-2.0），用到時才載入。
   模型只描述物體（形狀、質量、材質、摩擦、彈性、放在哪），說「放手」；滑、滾、彈、碰撞、倒下、靜止都由物理算。
   - 形狀：球、圓柱、圓錐、盒子用精確的幾何；其他動的物體用凸包；不動的物體（斜面、桌子、碗、軌道）用原本的三角網格，凹的也對。
   - 轉動慣量依形狀與質量自動算；空心（hollow:true）與圓環改用薄殼的轉動慣量。
   - 摩擦係數：兩個物體接觸時取兩者「有寫的」那個（都沒寫用 0.5）；彈性預設 0.15。
   - 放手後若物理算出來它不會動、掉出畫面，回報給模型（它可以改口或修正）。 */
import * as T from './vendor/three-cine.min.js';

let R = null, loading = null;
export function physicsReady() { return !!R; }
export function loadPhysics() {
  if (R) return Promise.resolve(R);
  if (!loading) loading = import('./vendor/rapier.mjs').then(async (m) => { const X = m.default && m.default.init ? m.default : m; await X.init(); R = X; return X; });
  return loading;
}

const DEF_MU = 0.5, STATIC_MU = 50, DEF_E = 0.15;
const SOLIDS = new Set(['box', 'plank', 'ball', 'cyl', 'cone', 'torus', 'ramp', 'lathe', 'extrude', 'glb', 'code', 'bar', 'asset']);

/* 物體在 root 座標裡的幾何：精確形狀（球、圓柱…）或頂點 */
function partsOf(o) {
  const root = o.root; root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert();
  const s = o.spec || {}, k = o.kind, sc = root.scale.x || 1;
  const poseM = o.pose ? o.pose.matrix.clone() : new T.Matrix4();
  const prim = (desc, center, rotQ) => { const m = new T.Matrix4().compose(center, rotQ || new T.Quaternion(), new T.Vector3(1, 1, 1)); return { desc, m: poseM.clone().multiply(m) }; };
  if (k === 'ball') { const r = (+s.r || 0.08); return [prim(R.ColliderDesc.ball(r * sc), new T.Vector3(0, r * sc, 0))]; }
  if (k === 'cyl') { const r = (+s.r || 0.08), h = (+s.h || 0.16); return [prim(R.ColliderDesc.cylinder(h / 2 * sc, r * sc), new T.Vector3(0, h / 2 * sc, 0)), { roundR: r * sc, h: h * sc, axis: 'y' }].slice(0, 1); }
  if (k === 'cone') { const r = (+s.r || 0.08), h = (+s.h || 0.18); return [prim(R.ColliderDesc.cone(h / 2 * sc, r * sc), new T.Vector3(0, h / 2 * sc, 0))]; }
  if (k === 'torus') { const r = (+s.r || 0.1), t = (+s.tube || 0.025); return [prim(R.ColliderDesc.cylinder(t * sc, (r + t) * sc), new T.Vector3(0, (r + t) * sc, 0), new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2))]; }
  if ((k === 'box' || k === 'plank') && Array.isArray(s.size)) { const [w, h, d] = s.size.map(Number); return [prim(R.ColliderDesc.cuboid(w / 2 * sc, h / 2 * sc, d / 2 * sc), new T.Vector3(0, h / 2 * sc, 0))]; }
  // 其他：收集頂點（root 座標）
  const pos = [], idx = [];
  root.traverse((x) => { if (!x.isMesh || !x.geometry || x.userData.edge || x.material && x.material.depthTest === false) return;
    const g = x.geometry, P = g.attributes.position; if (!P) return; const m = new T.Matrix4().multiplyMatrices(inv, x.matrixWorld), v = new T.Vector3(), base = pos.length / 3;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i); });
  if (!pos.length) return [];
  return [{ verts: new Float32Array(pos), idx: new Uint32Array(idx) }];
}

/* 薄殼的轉動慣量（圓環、空心圓柱、空心球）：軸向 mR²；球殼 2/3 mR² */
function hollowInertia(o, mass) {
  const s = o.spec || {}, k = o.kind, sc = o.root.scale.x || 1;
  if (k === 'torus') { const R0 = ((+s.r || 0.1)) * sc; return { I: new T.Vector3(mass * R0 * R0 / 2, mass * R0 * R0, mass * R0 * R0 / 2), local: true }; }
  if (k === 'cyl' && s.hollow) { const r = (+s.r || 0.08) * sc, h = (+s.h || 0.16) * sc; return { I: new T.Vector3(mass * (r * r / 2 + h * h / 12), mass * r * r, mass * (r * r / 2 + h * h / 12)), local: true }; }
  if (k === 'ball' && s.hollow) { const r = (+s.r || 0.08) * sc, I = 2 / 3 * mass * r * r; return { I: new T.Vector3(I, I, I), local: true }; }
  return null;
}

export class PhysicsRun {
  /* cine：引擎；ids：要放手的物體；opt = { v:{id:[x,y,z]}, w:{id:[...]}, mu:{id:μ}, slow, dur } */
  constructor(cine, ids, opt = {}) {
    this.c = cine; this.opt = opt; this.ids = new Set(ids.map(String)); this.t = 0; this.acc = 0; this.done = false;
    const W = this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    try { W.integrationParameters.lengthUnit = 0.1 * ((cine.set && cine.set.scale) || 1); } catch (e) { /* 舊版沒有 */ }
    this.slow = isFinite(opt.slow) ? +opt.slow : 0.6; this.limit = isFinite(opt.dur) ? +opt.dur : 8;
    const zone = cine.zones.get(cine.zone);
    this.bodies = [];
    if (cine.set && cine.set.ground != null) { const gb = W.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, cine.set.ground - 0.5, 0)); W.createCollider(R.ColliderDesc.cuboid(500, 0.5, 500).setFriction(STATIC_MU).setFrictionCombineRule(R.CoefficientCombineRule.Min), gb); }
    for (const o of cine.objs.values()) {
      if (!SOLIDS.has(o.kind) || o.opacity < 0.05) continue;
      if (zone && o.zone && o.zone !== zone) continue;
      const dyn = this.ids.has(o.id) || this.ids.has(o.fk);
      const parts = partsOf(o); if (!parts.length) continue;
      const p = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(); o.root.matrixWorld.decompose(p, q, sc);
      const bd = (dyn ? R.RigidBodyDesc.dynamic().setCanSleep(true).setCcdEnabled(true) : R.RigidBodyDesc.fixed()).setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      const body = W.createRigidBody(bd);
      const s = o.spec || {}, mu = opt.mu && opt.mu[o.id] != null ? +opt.mu[o.id] : isFinite(s.mu) ? +s.mu : (dyn ? DEF_MU : STATIC_MU);
      const e = isFinite(s.bounce) ? +s.bounce : DEF_E, mass = isFinite(o.mass) && o.mass > 0 ? o.mass : 1;
      for (const pt of parts) {
        let cd;
        if (pt.desc) { cd = pt.desc; const tp = new T.Vector3(), tq = new T.Quaternion(), ts = new T.Vector3(); pt.m.decompose(tp, tq, ts); cd.setTranslation(tp.x, tp.y, tp.z).setRotation({ x: tq.x, y: tq.y, z: tq.z, w: tq.w }); }
        else cd = dyn ? R.ColliderDesc.convexHull(pt.verts) : R.ColliderDesc.trimesh(pt.verts, pt.idx);
        if (!cd) continue;
        cd.setFriction(mu).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(e);
        if (dyn) { const hi = hollowInertia(o, mass);
          if (hi) { const tq = pt.m ? new T.Quaternion().setFromRotationMatrix(pt.m) : new T.Quaternion(); const tp = new T.Vector3().setFromMatrixPosition(pt.m || new T.Matrix4());
            cd.setMassProperties(mass, { x: tp.x, y: tp.y, z: tp.z }, { x: hi.I.x, y: hi.I.y, z: hi.I.z }, { x: tq.x, y: tq.y, z: tq.z, w: tq.w }); }
          else cd.setMass(mass / parts.length); }
        W.createCollider(cd, body);
      }
      if (dyn) {
        const v = opt.v && opt.v[o.id], w = opt.w && opt.w[o.id];
        if (Array.isArray(v)) body.setLinvel({ x: +v[0] || 0, y: +v[1] || 0, z: +v[2] || 0 }, true);
        if (Array.isArray(w)) body.setAngvel({ x: (+w[0] || 0), y: (+w[1] || 0), z: (+w[2] || 0) }, true);
        o.support = null; o.moving = { v: 0 }; o.phys = this;
        this.bodies.push({ o, body, p0: p.clone(), moved: 0, kicked: !!(v || w), origin: o.zone ? o.zone.origin : new T.Vector3() });
      }
    }
  }
  /* 往前推進（dt 是畫面時間）；回傳 true 表示結束 */
  step(dt) {
    if (this.done) return true;
    const W = this.world, h = 1 / 120; this.acc += dt * this.slow;
    let n = 0; while (this.acc >= h && n < 12) { W.timestep = h; W.step(); this.acc -= h; this.t += h; n++; }
    let allStill = true;
    for (const b of this.bodies) { const tr = b.body.translation(), rq = b.body.rotation(), o = b.o;
      o.root.position.set(tr.x - b.origin.x, tr.y - b.origin.y, tr.z - b.origin.z); o.root.quaternion.set(rq.x, rq.y, rq.z, rq.w);
      const lv = b.body.linvel(); const sp = Math.hypot(lv.x, lv.y, lv.z); if (o.moving) o.moving.v = sp;
      b.moved = Math.max(b.moved, Math.hypot(tr.x - b.p0.x, tr.y - b.p0.y, tr.z - b.p0.z));
      if (!b.body.isSleeping() && sp > 0.002) allStill = false;
      if (tr.y < (this.c.set && this.c.set.ground != null ? this.c.set.ground : -50) - 1 && !b.fellOut) { b.fellOut = true; this.c._issue('「' + o.id + '」放手後掉出畫面（底下沒有東西接住）'); } }
    if (this.t > 1.0 && !this.checked) { this.checked = true;
      for (const b of this.bodies) if (b.moved < 0.002 && !b.kicked) this.c._issue('「' + b.o.id + '」放手後沒有動：物理算出來它會靜止（例如靜摩擦撐得住、或被擋住、或本來就平放）。如果要它動，改小摩擦係數 mu、改斜面角度，或給初速度 v；不然旁白要說它不會動'); }
    if (this.t > this.limit || (this.t > 0.6 && allStill)) return this.finish();
    return false;
  }
  finish() { if (this.done) return true; this.done = true; for (const b of this.bodies) { b.o.moving = null; b.o.phys = null; b.o.root.updateMatrixWorld(true); } try { this.world.free(); } catch (e) { /* ignore */ } return true; }
}
