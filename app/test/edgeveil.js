// 紙的上下緣漸層（app/edge-veil.js；1/1 起跟著外觀深淺，糊只留最邊邊）：node app/test/edgeveil.js（約 25 秒）。靠邊的筆跡真的糊、中間沒動；寫字時一直維持；寫在邊上才先退掉、不閃；捲動每一格都跟上；按鍵周圍有一圈；沒有即時模糊
const { open, sleep } = require('./h');
(async () => {
  const a = await open({ w: 1280, h: 800, quiet: 1, dark: !!process.env.DARK }), pg = a.pg, m = pg.mouse; let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '不過', t, v ? '' : JSON.stringify(x)); };
  await pg.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N(), run = (f, x) => N.evaluate(f, x);
  /* px：畫布上那一點（重畫一次再讀）；sum：上下兩段的內容指紋 */
  await run(() => { window.__px = (x, y) => __ntVeil.px(x, y); window.__sum = () => { let s = 0; for (const y of [14, 40, 70, innerHeight - 40, innerHeight - 14]) for (let x = 60; x < innerWidth; x += 24) for (const v of __ntVeil.px(x, y)) s = (s * 31 + v) % 1e9; return s; }; });
  const line = async y => { await m.move(500, y); await m.down(); for (let i = 1; i < 12; i++) await m.move(500 + i * 8, y + (i % 2) * 6); await m.up(); };
  await m.move(640, 400); await m.wheel(0, 260); await sleep(900);   /* 往上捲，紙頂到畫面最上面 */
  let r = await run(() => [__px(640, 6)[3], __px(640, 40)[3], __px(640, 400)[3], __px(640, 794)[3]]); ok('上下緣蓋滿、中間完全透明', r[0] > 240 && r[1] > 200 && r[2] === 0 && r[3] > 240, r);
  r = await run(() => [__px(250, 74)[3], __px(560, 74)[3], __ntVeil.pills.length]); ok('按鍵外面沒有多一圈糊（1/1 Richard：後面不要有底）', Math.abs(r[0] - r[1]) < 30 && r[2] >= 4, r);
  r = await run(() => [__px(640, 2), __px(640, innerHeight - 3), getComputedStyle(document.documentElement).getPropertyValue('--v5bg')]); { const d = !!process.env.DARK; ok('漸層跟著外觀：深色往深、淺色往淺', [r[0], r[1]].every(q => d ? q[0] < 70 : q[0] > 180), r); }
  r = await run(() => [...document.querySelectorAll('#lnEd, #lnEd *')].some(e => { const s = getComputedStyle(e); return (s.backdropFilter && s.backdropFilter !== 'none') || s.filter !== 'none'; })); ok('沒有即時模糊', r === false, r);
  const gone = (y = 30) => run(y => __ntVeil.holes[y < 400 ? 0 : 1].v, y), al = (x, y) => run(([x, y]) => __px(x, y)[3], [x, y]), s0 = await run(() => __sum()), c0 = await run(() => __px(540, 30));
  /* 寫在中間：一點都不變，停 1.5 秒再寫也一樣 */
  let v = []; for (const g of [250, 1500, 250]) { await line(400); v.push(await gone()); await sleep(g); v.push(await gone()); } ok('寫在中間：上下邊的漸層一直維持原樣', v.every(q => q === 0) && await run(() => __sum()) === s0, v);
  /* 寫在被蓋住的那一條：附近讓開看得到字，遠處不動；中間停 1.5 秒不合起來 */
  const far = await al(1000 - 760, 72); v = []; for (const g of [400, 1500, 1500, 250]) { await line(28); await sleep(g); v.push(await gone(), await al(540, 72)); } ok('寫在邊上：附近讓開看得到字，停 1.5 秒也不閃', v.every((q, i) => i % 2 ? q < 12 : q === 1), v); ok('離筆遠的地方不變', Math.abs(await al(240, 72) - far) < 3);
  await sleep(2500); ok('離開沒多久：還不合起來', await gone() === 1); await m.move(640, 400); await sleep(3000); const c1 = await run(() => __px(540, 30)); ok('之後慢慢合起來，筆跡已經化進去', await gone() === 0 && Math.abs(c0[0] - c1[0]) > 4, [await gone(), c0, c1]); const s1 = await run(() => __sum());
  /* 從紙中間畫進來（引擎抓住筆，事件不落在畫布上）：畫到之前就讓開 */
  for (const [y0, y1] of [[300, 20], [500, 780]]) { await m.move(560, y0); await m.down(); for (let i = 1; i <= 24; i++) { await m.move(560 + i % 3, y0 + (y1 - y0) * i / 24); await sleep(16); } await sleep(200); const q = [await gone(y1), await al(560, y1 < 400 ? 72 : 745)]; ok('筆從中間畫進' + (y1 < 400 ? '上' : '下') + '邊：不會被切斷', q[0] === 1 && q[1] < 12, q); await m.up(); }
  await m.move(640, 400); await m.wheel(0, 200); await sleep(1300); ok('捲動之後跟著換，讓開的地方合起來', await gone() === 0 && await gone(700) === 0); ok('捲動之後跟著換', await run(() => __sum()) !== s1);
  /* 一層一層：從上往下，糊度要一路變小；疊影會在中途突然變銳利 */
  r = await run(() => { const v = []; for (let y = 4; y < 170; y += 2) v.push(__px(420, y)[3]); return [Math.max(...v.map((a, i) => i && v[i - 1] ? Math.abs(a - v[i - 1]) : 0)), v[0], v[v.length - 1]]; }); ok('往裡面慢慢消失，沒有邊界', r[0] < 80 && r[1] > 250 && r[2] === 0, r);
  /* 跳動：捲動的每一格，化開的畫面都是同一格畫的 */
  r = await run(async () => { const e = __hnqEditor(), raw = WebGLRenderingContext.prototype.clear; let n = 0, f = 0, cam = ''; WebGLRenderingContext.prototype.clear = function (...q) { if (this.canvas === __ntVeil.cv) n++; return raw.apply(this, q); }; const fr = e.frame; e.frame = function (t) { const b = n, z = fr.call(this, t), c = this.cam.x + ',' + this.cam.y; if (c !== cam) { if (cam) f += n > b ? 1 : 100; cam = c; } return z; }; window.__fin = () => { e.frame = fr; WebGLRenderingContext.prototype.clear = raw; return f; }; });
  for (let i = 0; i < 12; i++) { await m.wheel(0, i < 6 ? -14 : 14); await sleep(40); } await sleep(300); r = await run(() => __fin()); ok('捲動的每一格都跟著畫，不慢一格', r > 3 && r < 100, r);
  /* 橫拿矮：範圍小、糊得少；轉成直拿恢復原本大小，轉回來再收小 */
  const len = () => run(() => { for (let y = 170; y > 60; y--) if (__px(420, y)[3] > 2) return y; return 0; }), d = []; d.push(await len()); for (const [w, h] of [[800, 1280], [1280, 800]]) { await pg.setViewportSize({ width: w, height: h }); await sleep(1500); await run(() => { const e = __hnqEditor(); e.cam.y = -300; }); d.push(await len()); } ok('橫拿收小、直拿照舊，轉方向會跟著換', d[0] < 100 && d[1] > 105 && d[1] > d[0] && d[2] === d[0], d);
  ok('沒有錯誤', !a.errs.length, a.errs);
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
