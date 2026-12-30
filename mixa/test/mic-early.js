/* 老師一停你就開口（12/28）：閘門要把那 0.45 秒補送；回音和正式版照舊丟掉。假的時間、假的人聲偵測。node mixa/test/mic-early.js */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '../..'); let bad = 0, n = 0; const is = (t, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('錯', t, '得到', JSON.stringify(a), '應該', JSON.stringify(b)); } };
const H = fs.readFileSync(path.join(R, 'mixa.html'), 'utf8'), i = H.indexOf('const f0=Gate.feed.bind(Gate);const G='), j = H.indexOf('V15.gate=Gate.feed', i), src = H.slice(i, j);
/* me：他出聲的時間（毫秒，老師 1000 停）；echo：喇叭尾音到幾毫秒；回傳聽寫真的收到哪幾格（每格 100 毫秒，用格子的起點代表） */
function run(mix, me, echo, lag = 100) {
  let t = 0; const got = [], Gate = { feed: () => false }, V15 = { __spk: true }, fr = [], sv = { on: () => true, feed() {}, lastMine: () => { const f = fr.filter(x => x + lag <= t); return f.length ? f[f.length - 1] + lag : -1e9; }, mineMs: (a, b) => fr.filter(x => x + lag <= t && x + lag >= a && x + lag <= b).length * 32 };
  for (let x = me[0]; x < me[1]; x += 32) fr.push(x);
  new Function('Gate', 'V15', 'performance', 'window', 'store', 'Ev', 'sessionStorage', 'Player', src)(Gate, V15, { now: () => t }, { __sv: sv, __duck() {} }, { get: (k, d) => d }, { add() {} }, { getItem: k => mix && k === 'mixa_mix2' ? '1' : null }, { busy: () => false });
  for (let b = 0; b < 3000; b += 100) { t = b + 100; V15.__spk = t <= 1000; const v = b + 100 > me[0] && b < me[1] ? .05 : b < echo ? .02 : .0005, a = new Float32Array(8).fill(v); a.b = b; const S = a.slice.bind(a); a.slice = () => { const c = S(); c.b = b; return c; };
    const g = Gate.feed(a, a, 100); if (!g) { if (Gate.pre) { Gate.pre.forEach(p => got.push(p.b)); } got.push(b); } Gate.pre = null; }
  return got; }
const has = (g, a, b) => { for (let x = Math.floor(a / 100) * 100; x < b; x += 100) if (!g.includes(x)) return false; return true; }, once = g => new Set(g).size === g.length && g.every((x, k) => !k || x > g[k - 1]);
for (const at of [1050, 1100, 1200, 1300, 1400, 1450, 1600]) { const g = run(true, [at, 2200], 1150); is('停下後 ' + (at - 1000) + ' 毫秒開口：一格都不漏、不重複', [has(g, at, 2200), once(g)], [true, true]); }
{ const g = run(true, [1100, 1350], 1150); is('很短的一句（「對」）也收到', [has(g, 1100, 1350), once(g)], [true, true]); }
for (const e of [1100, 1300]) { const g = run(true, [9000, 9000], e); is('只有喇叭尾音：不送（尾音到 ' + (e - 1000) + '）', g.some(x => x < e), false); is('之後照常收', has(g, 1700, 2900), true); }
{ const g = run(false, [1100, 2200], 1150); is('正式版照舊', [Math.min(...g) >= 1400, once(g)], [true, true]); }
/* 正負號不同就不是同一句 */
{ const B = fs.readFileSync(path.join(R, 'beta/bridge.js'), 'utf8'), a = B.indexOf('const norm = t =>'), b = B.indexOf('/* 12/21：推回原意只收', a), mk = on => new Function('sessionStorage', B.slice(a, b) + ';return {norm,nsg,sameSig,mathSay};')({ getItem: () => on ? '1' : null }), M = mk(1), O = mk(0);
  is('-2-4i 不等於 2+4i、2-4i', [M.nsg('-2-4i.') === M.nsg('2+4i'), M.nsg('-2-4i.') === M.nsg('2-4i'), M.nsg('負二減四 i') === M.nsg('-2-4i.'), M.nsg('二加四 i') === M.nsg('2+4i')], [false, false, true, true]);
  is('整句是算式', ['-2-4i.', '是負二減四 i', '負二減四 i 嗎', '老師說負二減四所以往左', '好'].map(M.mathSay), [true, true, true, false, false]); is('正式版比對照舊', [O.nsg('-2-4i.'), O.mathSay('-2-4i'), O.sameSig('1', '2')], ['24i', false, true]); }
console.log(bad ? bad + ' 項錯／' + n : '全過（' + n + ' 項）'); process.exit(bad ? 1 : 0);
