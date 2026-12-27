// 紙的上下緣化開（app/edge-veil.js）：node app/test/edgeveil.js（約 25 秒）。靠邊的筆跡真的糊、中間沒動；寫字時不重畫、不閃；手停下才更新；按鍵周圍有一圈；沒有即時模糊
const { open, sleep } = require('./h');
(async () => {
  const a = await open({ w: 1280, h: 800, quiet: 1, dark: !!process.env.DARK }), pg = a.pg, m = pg.mouse; let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '不過', t, v ? '' : JSON.stringify(x)); };
  await pg.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N(), run = (f, x) => N.evaluate(f, x);
  await run(() => { window.__px = (k, x, y) => { const c = __ntVeil.L[k].c, d = c.getContext('2d').getImageData(Math.round(x * c.width / innerWidth), Math.round(y * c.height / innerHeight), 1, 1).data; return [...d]; }; window.__sum = () => { const c = __ntVeil.L.b.c, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i] + d[i + 3]) % 1e9; return s; }; });
  const line = async y => { await m.move(500, y); await m.down(); for (let i = 1; i < 12; i++) await m.move(500 + i * 8, y + (i % 2) * 6); await m.up(); };
  await m.move(640, 400); await m.wheel(0, 260); await sleep(900);   /* 往上捲，紙頂到畫面最上面 */
  let r = await run(() => [__px('b', 640, 6)[3], __px('b', 640, 40)[3], __px('b', 640, 400)[3], __px('b', 640, 794)[3]]); ok('上下緣蓋滿、中間完全透明', r[0] > 240 && r[1] > 200 && r[2] === 0 && r[3] > 240, r);
  r = await run(() => { const n = __ntVeil.pills; return [n.length, ...n.map(p => __px('h', p[0] + p[2] / 2, p[1] + p[3] / 2 < innerHeight / 2 ? p[1] + p[3] + 6 : p[1] - 6)[3])]; }); ok('每顆浮著的按鍵外面都有一圈', r[0] >= 4 && r.slice(1).every(v => v > 40), r);
  r = await run(() => [...document.querySelectorAll('#lnEd, #lnEd *')].some(e => { const s = getComputedStyle(e); return (s.backdropFilter && s.backdropFilter !== 'none') || s.filter !== 'none'; })); ok('沒有即時模糊', r === false, r);
  const s0 = await run(() => __sum()), c0 = await run(() => __px('b', 540, 30)); const seen = []; for (let i = 0; i < 5; i++) { await line(28); seen.push(await run(() => __sum())); await sleep(250); } ok('寫算式中間提筆：不重畫、不閃', seen.every(v => v === s0), [s0, seen]);
  let s1 = s0; for (let i = 0; i < 16 && s1 === s0; i++) { await sleep(250); s1 = await run(() => __sum()); } const c1 = await run(() => __px('b', 540, 30)); ok('手停下之後筆跡化進去', s1 !== s0 && c0[0] - c1[0] > 8, [c0, c1]);
  await m.move(640, 400); await m.wheel(0, 200); await sleep(700); ok('捲動之後跟著換', await run(() => __sum()) !== s1); ok('沒有錯誤', !a.errs.length, a.errs);
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
