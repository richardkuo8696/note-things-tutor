// 模型輸出 JSON 容錯自檢：node cine/test/json-check.mjs
import fs from 'fs';
const src = fs.readFileSync(new URL('../cine3d.js', import.meta.url), 'utf8');
const partialJSON = new Function(src.slice(src.indexOf('function fixJSON'), src.indexOf('export class Cine')).replace(/export /g, '') + '; return partialJSON;')();
const cases = [
  ['{"a":1,"b":[1,2]}', (r) => r.b.length === 2],
  ['{"a":[1,2', (r) => r.a.length === 2],                                   // 串流到一半
  ['{x:25,"y":[1,2,],}', (r) => r.x === 25 && r.y.length === 2],            // key 沒引號、結尾逗號
  // 物件陣列只寫完第一個就把整個物件關掉，後面的物件與 beats 要接回去
  ['{"objs":[{"id":"a","items":[1]}],"cam":{"look":"a"}},{"id":"b"}],"beats":[{"say":"x"}]}', (r) => r.objs.length === 2 && r.beats.length === 1],
  // 最外層關掉後又多一個 ] 才接 beats（第 103 題）
  ['{"topic":"t","objs":[{"id":"bd","items":[{"t":"text"}]}]}],"beats":[{"say":"x"}]}', (r) => r.objs.length === 1 && r.beats.length === 1],
];
let bad = 0; for (const [s, ok] of cases) { let r; try { r = partialJSON(s); } catch (e) { r = null; } if (!r || !ok(r)) { bad++; console.log('✗', s, '→', JSON.stringify(r)); } }
console.log(bad ? bad + ' 項失敗' : '全部通過（' + cases.length + ' 項）'); process.exit(bad ? 1 : 0);
