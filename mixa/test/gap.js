// 中英交界的空隙：node mixa/test/gap.js（假聲音，不用金鑰）
const fs = require('fs'), { GAPCUT, gapNeed } = (0, eval)(`(()=>{${fs.readFileSync(__dirname + '/../../beta/say-gap.js', 'utf8')};return{GAPCUT,gapNeed}})()`);
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? '過 ' : '錯 ') + n, v ? '' : x); };
const mk = L => { const o = []; L.forEach(([ms, a]) => { for (let i = 0; i < ms * 24; i++) o.push(Math.round(a * Math.sin(i / 8))); }); return Int16Array.from(o); };
const run = (p, step) => { const g = GAPCUT(), o = []; for (let i = 0; i < p.length; i += step) o.push(...g.push(p.slice(i, i + step))); o.push(...g.end()); return o.length / 24; };
for (const st of [777, 2400, 1e9]) { ok('200 毫秒縮成 90', Math.abs(run(mk([[300, 8000], [200, 3], [300, 8000]]), st) - 690) <= 20, run(mk([[300, 8000], [200, 3], [300, 8000]]), st));
  ok('250 毫秒縮成 140', Math.abs(run(mk([[300, 8000], [250, 3], [300, 8000]]), st) - 740) <= 20, run(mk([[300, 8000], [250, 3], [300, 8000]]), st));
  for (const g of [80, 300, 600]) ok(g + ' 毫秒不動', run(mk([[300, 8000], [g, 3], [300, 8000]]), st) === 600 + g, run(mk([[300, 8000], [g, 3], [300, 8000]]), st)); }
ok('開頭結尾的安靜不動', run(mk([[200, 3], [300, 8000], [200, 3]]), 999) === 700);
ok('判斷要不要用', gapNeed('這是 AND 閘') && !gapNeed('把 x 加 y') && !gapNeed('Hello there') && !gapNeed('中文'));
console.log(bad ? '沒過 ' + bad : '全部通過'); process.exit(bad ? 1 : 0);
