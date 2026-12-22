/* node cine2/test/unit.mjs：分鏡整理（不開瀏覽器）*/
import assert from 'node:assert/strict'; import { evalx, calcText, scan, step } from '../lesson.js';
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
console.log('分鏡整理：全過');
