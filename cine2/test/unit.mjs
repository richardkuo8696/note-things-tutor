/* node cine2/test/unit.mjs：分鏡整理（不開瀏覽器）*/
import assert from 'node:assert/strict'; import { evalx, calcText, scan, step, why, firstWorld, relate } from '../lesson.js'; import { fixed, vary, KINDS3D, KEEP2D } from '../prompt.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), a + ' ≠ ' + b);
near(evalx('2*9.8*sind(30)'), 9.8); near(evalx('C(5,2)+fact(4)'), 34); near(evalx('sum(1,4,i=>i^2)'), 30); near(evalx('cosd(60)^2'), 0.25); near(evalx('atand(1)'), 45);
assert.equal(calcText('力是 {=2*9.8*sind(30)|1} 牛頓'), '力是 9.8 牛頓'); assert.equal(calcText('{=foo(3)}'), '算出來的值');
let s = scan('{"title":"斜面","frames":[{"say":"a","world":{"kind":"incline"}},{"say":"b","show":{"x":{"kind":"tex","src":["\\\\frac{1}{2}\\sin x",]}}},{"say":"c');
assert.equal(s.frames.length, 2); assert.equal(s.frames[1].show.x.src[0], '\\frac{1}{2}\\sin x'); assert.equal(s.end, false);
s = scan('```json\n{"title":"t","frames":[{"say":"a ] } \\" ["}],"ask":"為什麼？"}'); assert.equal(s.frames.length, 1); assert.equal(s.ask, '為什麼？');
s = scan('{"frames":[{"show":{"g":{"src":"flowchart LR\\nA-->B\\nabc"},"t":{"src":"\\theta+\\frac12"}}}]}'); assert.equal(s.frames[0].show.g.src, 'flowchart LR\nA-->B\nabc'); assert.equal(s.frames[0].show.t.src, '\\theta+\\frac12');
let a = step(null, { say: 'x', world: { kind: 'incline', angle: '{=10*3}', name: '{=30}°' } }); assert.equal(a.world.angle, 30); assert.equal(a.world.name, '30°'); assert.equal(a.mode, 'world');
let b = step(a, { say: 'y', show: { p: { kind: 'tex', src: ['a'] } } }); assert.equal(b.world, a.world); assert.equal(b.mode, 'both');
let c = step(b, { say: 'z', world: null, hide: ['p'] }); assert.equal(c.mode, 'flat'); assert.deepEqual(c.panels, ['note']);
let d = step(null, { say: 'q', world: { kind: 'nope' } }, { can: () => '沒有這種元件' }); assert.equal(d.world, null); assert.ok(d.failed);
/* 寫進 2D 面板的 3D 元件會搬到 3D，收掉面板時 3D 也收掉 */
const O = { solid: (k) => ['kepler', 'incline'].includes(k), can: (w) => w.angle === 'x' ? '角度看不懂' : null };
let m1 = step(null, { say: 'a', show: { k: { kind: 'kepler', e: 0.6, cap: '軌道' }, t: { kind: 'tex', src: ['a'] } } }, O); assert.deepEqual(m1.world, { kind: 'kepler', e: 0.6 }); assert.deepEqual(m1.panels, ['t']); assert.equal(m1.mode, 'both');
let m2 = step(m1, { say: 'b', show: { k: { kind: 'kepler', e: 0.2 } } }, O); assert.equal(m2.world.e, 0.2); let m3 = step(m2, { say: 'c' }, O); assert.equal(m3.world, m2.world); assert.equal(step(m3, { say: 'd', hide: ['k'] }, O).world, null);
let m4 = step(null, { say: 'a', world: { kind: 'incline' }, show: { k: { kind: 'incline' }, z: { kind: 'kepler' } } }, O); assert.equal(m4.world.kind, 'incline'); assert.deepEqual(m4.panels, []);
let m5 = step(null, { say: 'a', show: { k: { kind: 'incline', angle: 'x' } } }, O); assert.equal(m5.mode, 'flat'); assert.match(why(m5, 'incline'), /角度看不懂/); assert.match(why({ panels: [] }, '無：電路沒有立體形狀'), /電路沒有立體形狀/); assert.match(why({ panels: [] }, ''), /沒有選/); assert.equal(why(m1, ''), '');
/* 同一格只講一件事：相對論那題，光鐘出現時電磁波要收掉 */
const A = { about: (w) => ({ emwave: '電磁波 電場 磁場 波長', relativity: '光鐘 靜止 移動 時間膨脹' })[w.kind] || '' }, say2 = '看光鐘：移動鐘裡的光走斜線，路更長。', clk = { c: { kind: 'svg', src: '靜止的鐘 移動的鐘' } };
const r1 = step(null, { say: '光速對每個人都一樣。', world: { kind: 'emwave' } }, A); assert.equal(step(r1, { say: say2, show: clk }, A).world, null); assert.match(why(step(r1, { say: say2, show: clk }, A), 'emwave'), /無關/);
assert.equal(step(r1, { say: say2, world: 'same', show: clk }, A).world, null); assert.equal(step(r1, { say: say2, world: { kind: 'emwave' }, show: clk }, A).world, null);
assert.equal(step(r1, { say: '電場和磁場互相垂直。', world: 'same' }, A).world, r1.world); assert.equal(step(r1, { say: '波長乘頻率。', show: { t: { kind: 'tex', src: ['c'] } } }, A).world, r1.world);
const r2 = step(r1, { say: '電場在上下振動。', world: 'same', show: clk }, A); assert.equal(r2.world, r1.world); assert.deepEqual(r2.panels, []); assert.equal(step(r1, { say: 'x', world: { kind: 'nope' } }, { can: () => '沒有' }).world, null);
const f1 = step(null, { say: say2, world: null, show: clk }, A), f2 = step(f1, { say: '電場在上下振動。', world: { kind: 'emwave' } }, A); assert.deepEqual(f1.panels, ['c']); assert.equal(f2.world.kind, 'emwave'); assert.deepEqual(f2.panels, []); assert.ok(f2.hide.includes('c'));
assert.ok(relate(say2, '光鐘') === 1);
assert.deepEqual(firstWorld('{"frames":[{"say":"a\\"b","world":{"kind":"shm"},'), { kind: 'shm' });
assert.equal(scan('{"title":"t","d3":"shm","frames":[').d3, 'shm');
const fw = '{"title":"t","d3":"shm","frames":[{"world":{"kind":"shm","a":[1,2],"n":"}"},"say":"寫到一'; assert.deepEqual(firstWorld(fw), { kind: 'shm', a: [1, 2], n: '}' }); assert.equal(firstWorld(fw.slice(0, 60)), undefined); assert.equal(firstWorld('{"frames":[{"world":null,'), null);
/* 提示詞：3D 有的元件不可以又出現在 2D 說明裡；3D 說明要在 2D 前面；要改的 2D 句子都對得到 */
const warn = []; console.warn = (x) => warn.push(x); await import('../prompt.js?again'); assert.deepEqual(warn, []);
const all = fixed(), i2 = all.indexOf('=== 2D 面板'), t2 = all.slice(i2) + ['物理', '電磁', '化學', '太陽系 季節', '變壓器', '立體幾何 圓柱', '地圖', '旋轉體 微積分', 'MOSFET 電路'].map(vary).join('\n'); assert.ok(i2 > all.indexOf('=== 3D 空間')); assert.deepEqual(KINDS3D.filter(k => !KEEP2D.includes(k) && new RegExp('"kind":"' + k + '"|用 ' + k + '(?![a-z])').test(t2)), []);
console.log('分鏡整理：全過');
