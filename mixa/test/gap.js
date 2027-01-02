// 中英交界的空隙：node mixa/test/gap.js（假聲音，不用金鑰）
const fs = require('fs'), { GAPCUT, gapNeed } = (0, eval)(`(()=>{${fs.readFileSync(__dirname + '/../../beta/say-gap.js', 'utf8')};return{GAPCUT,gapNeed}})()`);
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? '過 ' : '錯 ') + n, v ? '' : x); };
const mk = L => { const o = []; L.forEach(([ms, a]) => { for (let i = 0; i < ms * 24; i++) o.push(Math.round(a * Math.sin(i / 8))); }); return Int16Array.from(o); };
const run = (p, step, op) => { const g = GAPCUT(op), o = []; for (let i = 0; i < p.length; i += step) o.push(...g.push(p.slice(i, i + step))); o.push(...g.end()); return o.length / 24; };
for (const st of [777, 2400, 1e9]) { ok('200 毫秒縮成 90', Math.abs(run(mk([[300, 8000], [200, 3], [300, 8000]]), st) - 690) <= 20, run(mk([[300, 8000], [200, 3], [300, 8000]]), st));
  ok('250 毫秒縮成 140', Math.abs(run(mk([[300, 8000], [250, 3], [300, 8000]]), st) - 740) <= 20, run(mk([[300, 8000], [250, 3], [300, 8000]]), st));
  for (const g of [80, 300, 600]) ok(g + ' 毫秒不動', run(mk([[300, 8000], [g, 3], [300, 8000]]), st) === 600 + g, run(mk([[300, 8000], [g, 3], [300, 8000]]), st)); }
ok('開頭結尾的安靜不動', run(mk([[200, 3], [300, 8000], [200, 3]]), 999) === 700);
for (const st of [777, 2400, 1e9]) for (const [n, op, g, w] of [['講慢：逗號 300 多 240', { add: 240 }, 300, 540], ['講慢：200 不是標點不動', { add: 240 }, 200, 200], ['講慢兩級：500 多 480', { add: 480 }, 500, 980], ['講快一點點：300 縮一成', { cut: .1 }, 300, 270], ['講快很多：300 最短留 200', { cut: .6 }, 300, 200], ['講快：600 縮四成', { cut: .4 }, 600, 360], ['只加 50', { add: 50 }, 300, 350], ['只加 130', { add: 130 }, 300, 430], ['講慢也縮中英交界', { add: 240, en: 1 }, 200, 90]]) { const v = run(mk([[300, 8000], [g, 3], [300, 8000]]), st, op) - 600; ok(n, Math.abs(v - w) <= 25, v); }
{ const p = mk([[300, 8000], [400, 60], [300, 8000]]), g = GAPCUT({ add: 480 }), o = [...g.push(p), ...g.end()]; let d = 0; for (let i = 7400; i < o.length - 7400; i++) d = Math.max(d, Math.abs(o[i] - o[i - 1])); ok('拉長的地方沒有爆音', d <= 16, d); }
ok('判斷要不要用', gapNeed('這是 AND 閘') && !gapNeed('把 x 加 y') && !gapNeed('Hello there') && !gapNeed('中文'));
console.log(bad ? '沒過 ' + bad : '全部通過'); process.exit(bad ? 1 : 0);
