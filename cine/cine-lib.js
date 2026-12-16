/* 素材庫：3D 模型（約 890 個）與 2D 向量圖示（約 6500 個）。
   模型不拿清單：它在場景裡用英文寫想要什麼（find:"bunsen burner"），引擎在庫裡找最符合的一個。
   這樣庫再大，送給模型的字數都不變（Richard 12/16：庫變大不可把整份清單塞給模型）。
   索引用到才下載一次；模型檔、圖示資料也是用到才載入。 */
import { KIT_INDEX } from './cine-kit.js';
const BASE = new URL('./lib/', import.meta.url).href;
const V = new URL(import.meta.url).search;
let idx3 = null, idx2 = null, p3 = null, p2 = null;
const shards = new Map();

export function warmLib() { load3(); load2(); }
function load3() { return p3 || (p3 = fetch(BASE + 'index3d.json' + V).then(r => r.json()).then(a => { idx3 = KIT_INDEX.concat(a).map(prep); return idx3; }).catch(() => (idx3 = KIT_INDEX.map(prep)))); }
function load2() { return p2 || (p2 = fetch(BASE + 'index2d.json' + V).then(r => r.json()).then(a => { idx2 = a.map(prep); return idx2; }).catch(() => (idx2 = []))); }
function prep(e) {
  // _id：名字本身的字；_n：名字＋精確分類（自己標的）；_t：來源給的標籤；_d：描述
  e._id = words(e.i.slice(3).replace(/_\d+$/, '')); const src = e.s || e.i.slice(0, 2), own = !['ph', 'tb', 'hi'].includes(src);
  e._n = own ? e._id.concat(words(e.c || '')) : e._id.slice();
  e._t = words((e.e || '') + ' ' + (e.t || '') + ' ' + (own ? '' : e.c || '')); e._d = words(e.d || ''); e._z = e.z || ''; return e;
}
const STOP = new Set(['a', 'an', 'the', 'of', 'with', 'and', 'for', 'to', 'in', 'on', 'model', 'object', 'icon', 'simple', '3d', '2d']);
function stem(w) { return w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('es') && /(ch|sh|x|s)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w; }
function words(s) { return String(s || '').toLowerCase().replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w)).map(stem); }

/* 打分：名字裡的字最重要，其次標籤分類，再來描述；中文直接比對中文名。整個名字都對上加分。 */
function score(e, q, zq) {
  if (!q.length && !zq) return 0;
  let s = 0, hit = 0, nameHit = false;
  for (const w of q) {
    let k = 0;
    if (e._n.includes(w)) k = 3; else if (e._t.includes(w)) k = 1.6; else if (e._d.includes(w)) k = 0.8;
    else if (w.length > 3 && e._n.some(n => n.startsWith(w))) k = 1.5;
    if (k) { s += k; hit++; if (k !== 1.6 && k !== 0.8) nameHit = true; }
  }
  if (!nameHit && !(e._z && zq && e._z.includes(zq))) return 0;           // 名字完全沒對上就不算（避免「地球」找到燈泡）
  if (q.length) s -= 0.35 * e._id.filter(n => !q.includes(n)).length;       // 名字裡多出來的字越多越不像
  if (e._n.includes('off') && !q.includes('off')) s -= 2;                  // 圖示的「關閉」版本
  if (q.length && hit === q.length) s += 1.5;                          // 每個字都對上
  if (q.length && e._id.length && e._id.every(n => q.includes(n))) s += 1; // 名字被完整說到
  if (zq && e._z && (e._z.includes(zq) || zq.includes(e._z))) s += 3;
  if (e.s === 'kt' && s > 0) s += 0.8;
  return s;
}
function best(list, query, n = 1) {
  // "@素材id" 直接指定（模型看過說明書後想換成別的候選時用）
  const at = /^@(\S+)/.exec(String(query).trim()); if (at) { const e = list.find(x => x.i === at[1] || x.i.replace(/^\w+\./, '') === at[1]); return e ? [e] : []; }
  const q = words(query), zq = /[一-鿿]/.test(query) ? String(query).replace(/[^一-鿿]/g, '') : '';
  const minScore = Math.max(2.5, q.length * 1.15);
  const r = [];
  for (const e of list) { const s = score(e, q, zq); if (s >= minScore) r.push([s, e]); }
  r.sort((a, b) => b[0] - a[0] || (a[1].b || 0) - (b[1].b || 0));
  return r.slice(0, n).map(x => x[1]);
}

/* 3D：回傳 { url, h, name } 或 null（找不到就由模型自己用形狀或程式做） */
export async function find3D(query) {
  await load3(); const e = best(idx3, query)[0]; if (!e) return null;
  return entry3(e);
}
function entry3(e) {
  if (e.s === 'kt') return { id: e.i, kit: e.i.slice(3), h: e.h, name: e.z, note: e.o || '' };
  const url = e.s === 'ph' ? `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/${e.o}/${e.o}_1k.gltf` : BASE + 'm/' + e.i + '.glb' + V;
  return { id: e.i, url, h: e.h || null, w: e.w || null, name: e.z || e.e, credit: e.s === 'an' ? 'Open Anatomy 3D（CC BY 4.0）' : '' };
}
/* 說明書用：前幾名候選（給模型挑） */
export async function find3DList(query, n = 3) { await load3(); return best(idx3, query, n).map(e => ({ id: e.i, name: e.z || e.e })); }
export async function find2DList(query, n = 3) { await load2(); return best(idx2, query, n).map(e => ({ id: e.i, name: e.e || e.i })); }
/* 2D：回傳圖示資料 { v:寬, k:'s'線條|'f'外框填色, n:節點 或 b:svg 內容 } */
export async function find2D(query) {
  await load2(); const e = best(idx2, query)[0]; if (!e) return null;
  return await iconData(e.i);
}
async function iconData(id) {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const k = h % 48;
  if (!shards.has(k)) shards.set(k, fetch(BASE + 'i/' + k + '.json' + V).then(r => r.json()).catch(() => ({})));
  const s = await shards.get(k); return s[id] ? Object.assign({ id }, s[id]) : null;
}
/* 給測試用：看某個字會找到什麼 */
export async function searchLib(query, n = 5) { await Promise.all([load3(), load2()]); return { d3: best(idx3, query, n).map(e => e.i + ' ' + (e.z || '')), d2: best(idx2, query, n).map(e => e.i) }; }
