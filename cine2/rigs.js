/* cine2／rigs.js：元件總表。模型寫的 kind 先過別名，再找元件；參數名稱跟 2D 引擎同名元件一致。 */
import { Kit } from './kit.js';
import { M } from './rigs-mech.js';
import { E } from './rigs-em.js';
import { B } from './rigs-chem.js';
import { A } from './rigs-earth.js';
import { X } from './rigs-math.js';
export const RIGS = Object.assign({}, M, E, B, A, X);
export const ALIAS = { slope: 'incline', ramp: 'incline', freefall: 'fall', terminal: 'fall', pendulum: 'shm', spring: 'shm', pulley: 'atwood', torque: 'lever', balance: 'lever', rollercoaster: 'energycons', pascal: 'hydraulic', float: 'buoyancy' };
export const kindOf = (k) => { k = String(k || '').trim(); return RIGS[k] ? k : ALIAS[k.toLowerCase()] || (RIGS[k.toLowerCase()] ? k.toLowerCase() : k); };
/* 空的欄位、空的項目等於沒寫，讓元件用預設值 */
const tidy = (v) => Array.isArray(v) ? v.filter(x => x != null).map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null).map(([k, x]) => [k, tidy(x)])) : v;
export function buildRig(spec, dark) {
  /* 2D 引擎的駐波寫成 wave 的一種 */
  if (spec && spec.kind === 'wave' && spec.type === 'standing') spec = Object.assign({}, spec, { kind: 'standing', type: 'string', ns: spec.ns || [spec.n || 1] });
  const kind = kindOf(spec && spec.kind), f = RIGS[kind]; if (!f) throw new Error('沒有「' + (spec && spec.kind) + '」這個 3D 元件');
  const p = Object.assign(spec.kind === 'pendulum' ? { type: 'pendulum' } : {}, tidy(spec)), K = new Kit({ dark }); f(p, K);
  /* 安全網：算出 NaN 的元件不能上畫面（跟 2D 引擎一樣，寧可報錯換 2D） */
  for (const t of [0, K.span * 0.37, K.span * 0.8]) K.run(t); K.g.updateMatrixWorld(true); let bad = false; K.g.traverse(q => { if (!isFinite(q.matrixWorld.elements.reduce((a, b) => a + b, 0))) bad = true; const P = q.geometry && q.geometry.attributes.position; if (P && !isFinite(P.getX(0) + P.getY(P.count >> 1) + P.getZ(P.count - 1))) bad = true; }); if (bad || K.facts.some(q => /NaN|undefined/.test(q.value))) throw new Error('參數算不出有限的結果');
  return K; }
