// 塗一塗擦掉：辨識的幾何。不開瀏覽器，每種畫法用不同大小、角度、抖動各跑 200 次。node app/test/scratch-geo.js（幾秒）
const fs = require('fs'), path = require('path'); global.window = { LINE_PAGE: 'notes' }; global.addEventListener = () => {}; global.localStorage = { getItem: () => null };
(0, eval)(fs.readFileSync(path.join(__dirname, '../scratch.js'), 'utf8')); const find = window.__ntRub.find;
let sd = 11; const r = (a = 0, b = 1) => a + (b - a) * ((sd = sd * 16807 % 2147483647) / 2147483647), PI = Math.PI;
const line = (...q) => { const o = []; for (let i = 1; i < q.length; i++) { const [a, b] = [q[i - 1], q[i]], n = Math.max(2, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 | 0); for (let k = 0; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
const arc = (cx, cy, rx, ry, a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
const jit = (P, k) => { let x = 0, y = 0; return P.map(([a, b]) => { x = x * .9 + r(-k, k) * .3; y = y * .9 + r(-k, k) * .3; return [a + x, b + y]; }); };
const zig = (x, y, w, h, n) => line(...Array.from({ length: n + 1 }, (_, i) => [x + (i % 2 ? w : 0) + r(-.06, .06) * w, y + h * i / n]));   /* 左右來回，慢慢往下 */
const zigV = (x, y, w, h, n) => line(...Array.from({ length: n + 1 }, (_, i) => [x + w * i / n, y + (i % 2 ? h : 0) + r(-.08, .08) * h]));   /* 上下來回，往右走 */
const loops = (x, y, w, h, n) => Array.from({ length: n * 30 + 1 }, (_, i) => { const t = i / 30 * 2 * PI; return [x + w * i / (n * 30) + h * .5 * Math.cos(t), y + h / 2 + h * .55 * Math.sin(t)]; });
const spin = (cx, cy, w, h, n) => Array.from({ length: n * 30 + 1 }, (_, i) => { const t = i / 30 * 2 * PI, q = .55 + .45 * Math.sin(i / 23); return [cx + w * q * Math.cos(t), cy + h * q * Math.sin(t)]; });
/* 一個字 30 高 */
const zi = (x, y, s = 30) => [line([x + 2, y + s * .2], [x + s - 2, y + s * .2]), line([x + s / 2, y], [x + s / 2, y + s]), line([x + 4, y + s * .55], [x + s - 4, y + s * .55]), line([x + s * .45, y + s * .55], [x + 2, y + s * .95]), line([x + s * .55, y + s * .55], [x + s - 2, y + s * .95])];
const cur = (x, y, n = 6, h = 14) => Array.from({ length: n * 24 + 1 }, (_, i) => { const t = i / 24; return [x + t * 13 + 5 * Math.sin(t * 2 * PI), y + h / 2 - h / 2 * Math.cos(t * 2 * PI)]; });
const box = (x, y, w, h) => line([x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]);
const axes = [line([40, 300], [440, 300]), line([60, 320], [60, 40])], curve = Array.from({ length: 80 }, (_, i) => [60 + i * 4.500, 300 - (i / 80) ** 2 * 220]);
/* [名字, 紙上有的, 這一筆, 秒, 應該擦掉幾筆（編號）] */
const C = {
  '擦一個字：左右來回': () => [zi(100, 100), zig(94, 98, 42, 34, 8), r(.4, 1), 'all'],
  '擦一個字：轉圈': () => [zi(100, 100), spin(115, 115, 20, 20, 6), r(.6, 1.1), 'all'],
  '擦一排字：上下來回往右': () => [[...zi(100, 100), ...zi(136, 100), ...zi(172, 100)], zigV(94, 96, 114, 38, 16), r(.9, 1.6), 'all'],
  '擦一排字：繞圈往右': () => [[...zi(100, 100), ...zi(136, 100), ...zi(172, 100)], loops(98, 96, 106, 38, 9), r(1, 1.8), 'all'],
  '擦連筆英文': () => [[cur(100, 100)], zig(94, 95, 96, 24, 6), r(.4, .9), 'all'],
  '擦字，旁邊的字和長線留著': () => [[...zi(100, 100), ...zi(150, 100), line([20, 136], [400, 136])], zig(94, 98, 42, 34, 8), r(.4, 1), [0, 1, 2, 3, 4]],
  '擦座標軸旁的標籤，軸和曲線留著': () => [[...axes, curve, ...zi(180, 260, 24)], zig(176, 256, 32, 32, 8), r(.4, 1), [3, 4, 5, 6, 7]],
  '塗過一次沒擦到，再塗一次': () => [[...zi(100, 100), zig(96, 100, 38, 30, 7)], zig(92, 96, 46, 38, 9), r(.5, 1), 'all'],
  '空白處來回畫': () => [[], zig(100, 100, 50, 40, 9), r(.4, 1), []],
  '寫字疊在別的字上': () => [zi(100, 100), line([100, 100], [130, 130], [130, 104], [104, 128]), r(.3, .6), []],
  '寫 www、mmm 蓋過底線': () => [[line([90, 114], [200, 114])], cur(100, 100, 7), r(.8, 1.6), []],
  '一條、兩條刪除線': () => [zi(100, 100), line([94, 112], [136, 113], [95, 118]), r(.2, .4), []],
  '打叉': () => [zi(100, 100), line([98, 98], [132, 132], [132, 98], [98, 132]), r(.3, .6), []],
  '圈重點一圈': () => [zi(100, 100), arc(115, 115, 30, 26, 0, 2.2 * PI), r(.4, .9), []],
  '圈重點三圈': () => [zi(100, 100), jit(arc(115, 115, 28, 26, 0, 6.3 * PI, 180), 3), r(.6, 1.2), []],
  '塗黑畫好的圓（選擇題）': () => [[arc(115, 115, 12, 12, 0, 2 * PI)], zig(105, 105, 20, 20, 8), r(.5, 1.2), []],
  '塗黑畫好的框': () => [[box(100, 100, 60, 40)], zig(102, 102, 56, 36, 10), r(.7, 1.5), []],
  '塗黑四筆畫的框': () => [[line([100, 100], [160, 100]), line([160, 100], [160, 140]), line([160, 140], [100, 140]), line([100, 140], [100, 100])], zigV(102, 102, 56, 36, 12), r(.7, 1.5), []],
  '曲線下面畫陰影': () => [[...axes, curve], zigV(200, 230, 120, 66, 14), r(1, 2), []],
  '陰影線再疊一層': () => [[zigV(100, 100, 100, 60, 14)], zig(102, 102, 96, 56, 12), r(1, 1.8), []],
  '塗黑再塗一次': () => [[box(100, 100, 40, 30), zig(102, 102, 36, 26, 10)], zig(102, 102, 36, 26, 10), r(.6, 1.2), []],
  '畫彈簧，兩頭接線': () => [[line([40, 120], [102, 120]), line([198, 120], [260, 120])], loops(100, 108, 100, 24, 7), r(1, 1.8), []],
  '線圈疊在長導線上': () => [[line([40, 120], [300, 120])], loops(100, 108, 100, 24, 7), r(1, 1.8), []],
  '慢慢畫的線圈繞過短鐵芯': () => [[line([95, 120], [205, 120])], loops(100, 106, 100, 28, 8), r(3.4, 5), []],
  '電阻鋸齒': () => [[line([40, 120], [100, 120]), line([160, 120], [220, 120])], zigV(100, 112, 60, 16, 7), r(.8, 1.4), []]
};
let bad = 0; for (const [n, f] of Object.entries(C)) { let miss = 0, eg = ''; for (let i = 0; i < 200; i++) { const [S, P, t, want] = f(), a = r(-.25, .25), k = r(.6, 1.8), R = ([x, y]) => ({ x: (x * Math.cos(a) - y * Math.sin(a)) * k, y: (x * Math.sin(a) + y * Math.cos(a)) * k }), st = S.map((q, id) => ({ id, kind: 'pen', points: jit(q, 1).map(R) })), got = find(jit(P, 1.5).map(R), st, t).map(s => s.id).sort((x, y) => x - y), w = want === 'all' ? S.map((_, j) => j) : want; if (got.join() !== w.join()) { miss++; eg = got.join() || '沒擦'; } }
  const ok = miss <= (f().at(-1).length ? 10 : 0); if (!ok) bad++; console.log(ok ? '過' : '沒過', n, miss ? '錯 ' + miss + '/200 例：' + eg : ''); }   /* 該擦的容許 5% 要再塗一次；不該擦的一次都不行 */
console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
