/* Cine3D 沙盒：執行模型寫的一小段 Three.js（借 Three-Live 的做法：Worker 隔離、拿掉網路、限制數量）
   可用：THREE、g（要放東西的 Group）、M('wood','#色碼')（引擎材質）。做好的東西以 JSON 傳回。 */
import * as THREE from './vendor/three-cine.min.js';

for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel']) { try { self[k] = undefined; } catch (e) { /* ignore */ } }
const LIMIT = { meshes: 300, verts: 150000 };

self.onmessage = (e) => {
  try {
    const g = new THREE.Group();
    const M = (name, color) => { const m = new THREE.MeshStandardMaterial({ color: color || '#cccccc' }); m.userData = { mat: name, color }; return m; };
    const fn = new Function('THREE', 'g', 'M', 'self', 'globalThis', '"use strict";\n' + e.data.code);
    fn(THREE, g, M, undefined, undefined);
    let meshes = 0, verts = 0;
    g.traverse(x => { if (x.isMesh) { meshes++; verts += x.geometry.attributes.position ? x.geometry.attributes.position.count : 0; if (x.material && x.material.userData && x.material.userData.mat) { x.userData.mat = x.material.userData.mat; x.userData.color = x.material.userData.color; } } });
    if (meshes > LIMIT.meshes || verts > LIMIT.verts) throw new Error('太多網格或頂點（' + meshes + ' 個、' + verts + ' 點）');
    g.updateMatrixWorld(true);   // toJSON 存的是 matrix：沒畫過的物件 matrix 還沒從 position／rotation 算出來，不更新的話子物件全部疊在原點
    self.postMessage({ ok: true, json: g.toJSON() });
  } catch (err) { self.postMessage({ ok: false, error: String(err && err.message || err) }); }
};
