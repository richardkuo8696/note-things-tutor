// 寫字時按鈕縮放模糊退開：四個角落都退、連續寫不閃、手拿開滑回原樣、半路打斷不跳、退開時按鈕按得到對的那顆。
// node app/test/focus.js（約 40 秒；SHOT=檔名前綴 會存圖；LOOK=midnight|chalk|paper、DARK=1 換外觀）
const { open, sleep } = require('./h'), S = process.env.SHOT;
(async () => {
  const a = await open({ w: 1280, h: 800, dpr: S ? 2 : 1, dark: !!process.env.DARK, ls: { nt_np_wrote: '1' } }), top = a.pg.mainFrame(); let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, v ? '' : JSON.stringify(x)); };
  await top.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(5500); const N = a.N(), run = (f, ...x) => N.evaluate(f, ...x);
  await run(() => {
    const E = window.__E = __hnqEditor(), c = document.elementFromPoint(innerWidth / 2, innerHeight / 2); Element.prototype.setPointerCapture = () => {}; window.__W = ms => new Promise(r => setTimeout(r, ms));
    window.__ev = (t, x, y, o = {}) => (o.on || c).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 7, clientX: x, clientY: y, pressure: .5, buttons: 1, ...o }));
    window.__stroke = async (x, y, ms = 160) => { __ev('pointerdown', x, y); const n = Math.max(2, Math.round(ms / 16)); for (let i = 1; i <= n; i++) { await __W(16); __ev('pointermove', x + i * 5, y + 14 * Math.sin(i)); } __ev('pointerup', x + n * 5, y, { buttons: 0 }); };
    window.__n = () => E.doc.pages.reduce((s, p) => s + p.strokes.length, 0);
    const P = parent.document, el = { 上左: P.getElementById('nav'), 上右: document.querySelector('main > nav[aria-label="工具列"]'), 左下: document.querySelector('main > div.glass.solid:has(> button[aria-label="頁面總覽"])'), 右下: document.getElementById('nqAI') };
    window.__see = () => Object.fromEntries(Object.entries(el).map(([k, e]) => { const s = e.ownerDocument.defaultView.getComputedStyle(e), m = s.scale === 'none' ? 1 : parseFloat(s.scale); const g = (__ntFocus.shots.get(e) || { L: [] }).L[2], o = g ? getComputedStyle(g) : { display: 'none' }; return [k, [+(+s.opacity).toFixed(3), o.display === 'none' ? 0 : +(+o.opacity).toFixed(3), +m.toFixed(3)]]; }));
    window.__rec = async ms => { const L = [], t0 = performance.now(); while (performance.now() - t0 < ms) { L.push([Math.round(performance.now() - t0), __ntFocus.p()]); await new Promise(requestAnimationFrame); } return L; };
  });
  const all = (s, f) => Object.values(s).length === 4 && Object.values(s).every(f), rest = v => v[0] > .999 && v[1] === 0 && v[2] === 1, gone = v => v[0] < .01 && v[1] > .2 && v[2] < .95; let r;
  ok('還沒寫：原樣', all(r = await run(() => __see()), rest), r); if (S) await a.pg.screenshot({ path: S + '-0.png' });
  await run(() => __stroke(500, 300, 32)); await sleep(300); ok('只點一下不動作', all(r = await run(() => __see()), rest), r); await sleep(1000);
  /* 連續寫 8 筆，筆畫之間抬起 0.3 秒 */
  const p = run(async () => { const L = []; let stop = 0; const w = (async () => { while (!stop) { L.push(__ntFocus.p()); await new Promise(requestAnimationFrame); } })(); for (let i = 0; i < 8; i++) { await __stroke(420 + i * 50, 380, 160); await __W(300); } stop = 1; await w; return L; });
  if (S) for (let i = 1; i < 5; i++) { await sleep(110); await a.pg.screenshot({ path: S + '-out' + i + '.png' }); } r = await p;
  ok('連續寫不會一閃一閃：退開之後一直待著', r.slice(-20).every(v => v > .98) && r.every((v, i) => !i || v >= r[i - 1] - 1e-6), r.filter((_, i) => i % 12 === 0));
  ok('四個角落都縮小、模糊、變淡', all(r = await run(() => __see()), gone), r); if (S) await a.pg.screenshot({ path: S + '-1.png' });
  /* 筆懸在紙上＝手還在 */
  await run(async () => { for (let i = 0; i < 24; i++) { __ev('pointermove', 780 + i, 390, { buttons: 0 }); await __W(50); } }); ok('筆懸在紙上 1.2 秒：還是退開', await run(() => __ntFocus.p() > .98));
  /* 一個算式：寫幾筆就提筆，筆離開感應範圍，停 0.6～2.6 秒再寫（12/28 Richard：四個角落不斷模糊與恢復） */
  r = await run(async () => { let lo = 1, n = 0, stop = 0; const c = e => n++; document.addEventListener('ntfocus', c); const w = (async () => { while (!stop) { lo = Math.min(lo, __ntFocus.p()); await new Promise(requestAnimationFrame); } })(); let i = 0; for (const g of [600, 1200, 2600, 900, 1800]) { await __stroke(420 + i++ * 60, 440, 200); document.documentElement.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'pen', pointerId: 7 })); await __W(g); } await __stroke(740, 440, 200); stop = 1; await w; document.removeEventListener('ntfocus', c); return { lo, n }; }); ok('寫一個算式中間提筆 0.6～2.6 秒：完全不動', r.lo > .98 && !r.n, r);
  r = await run(() => __rec(6200)); const v = r.map(x => x[1]), step = Math.max(...v.map((q, i) => i ? (v[i - 1] - q) / Math.max(1, (r[i][0] - r[i - 1][0]) / 16.7) : 0));
  ok('手拿開：一路滑回來，沒有倒退、每一格走不到一成四', v[v.length - 1] === 0 && v.every((q, i) => !i || q <= v[i - 1] + 1e-6) && step < .14, { step, v: v.filter((_, i) => i % 8 === 0) });
  ok('回來之後和原來一模一樣', all(r = await run(() => __see()), rest) && await run(() => !document.getElementById('nqAI').getAnimations().some(q => q.playState !== 'finished' && !q.transitionProperty && !q.animationName)), r);
  /* 半路打斷：回來到一半又寫、退到一半就停 */
  r = await run(async () => { await __stroke(420, 460, 700); __ntFocus.back(); await __W(170); const a0 = __ntFocus.p(), L = []; let stop = 0; const w = (async () => { let l = performance.now(); while (!stop) { const n = performance.now(); L.push([n - l, __ntFocus.p()]); l = n; await new Promise(requestAnimationFrame); } })(); await __stroke(420, 500, 400); stop = 1; await w; let m = 0; L.forEach((q, i) => { if (i) m = Math.max(m, Math.abs(q[1] - L[i - 1][1]) / Math.max(1, q[0] / 16.7)); }); return { a0, m, end: L[L.length - 1][1] }; });
  ok('回來到一半又寫：從當下接著退，不跳', r.a0 > .02 && r.a0 < .98 && r.m < .15 && r.end > .8, r);
  /* 退開時按最右邊的「更多工具」的邊邊（縮小後位置差最多，那裡已經沒有按鈕） */
  /* 放著沒動自己回來、又馬上接著寫：下次等久一點；手指點一下紙：馬上回來；手指捲紙：不回來 */
  r = await run(async () => { const h = __ntFocus.hold(); await __W(h + 900); const p = __ntFocus.p(); await __stroke(420, 500, 300); return [h, p, __ntFocus.hold()]; }); ok('回來得太早：下次等久一點', r[1] < .9 && r[2] > r[0], r);
  r = await run(async () => { await __stroke(420, 520, 400); await __W(700); const o = { pointerType: 'touch', pointerId: 21, width: 20, height: 20 }; __ev('pointerdown', 700, 420, o); for (let i = 1; i < 12; i++) { await __W(16); __ev('pointermove', 700, 420 - i * 6, o); } __ev('pointerup', 700, 354, { ...o, buttons: 0 }); await __W(60); const a = __ntFocus.away(); __ev('pointerdown', 700, 420, o); await __W(60); __ev('pointerup', 700, 420, { ...o, buttons: 0 }); await __W(60); return [a, __ntFocus.away()]; }); ok('手指捲紙不回來、點一下紙馬上回來', r[0] && !r[1], r);
  /* 別支程式登記的東西跟著走，回來後拿掉 */
  r = await run(async () => { const e = document.createElement('i'); document.body.append(e); __ntFocus.join(e, { opacity: p => 1 - p * .5 }); __ntFocus.join(e, { opacity: p => 1 - p * .4 }); await __W(1200); await __stroke(420, 560, 900); const a = +getComputedStyle(e).opacity; __ntFocus.back(); await __W(1500); const b = +getComputedStyle(e).opacity, n = e.getAnimations().length; e.remove(); return [a, b, n]; }); ok('登記的元素跟著退開、回來', Math.abs(r[0] - .6) < .03 && r[1] === 1 && !r[2], r);
  for (const [who, f] of [['手指', { pointerType: 'touch', pointerId: 9, width: 20, height: 20 }], ['筆', { pointerType: 'pen', pointerId: 7 }]]) {
    await run(() => { __hnqUI.set(s => ({ ...s, tool: 'pen' })); }); await sleep(900); await run(() => __stroke(420, 540, 700)); await sleep(who === '手指' ? 320 : 100);
    r = await run(async f => { const b = document.querySelector('main > nav[aria-label="工具列"] #nqMore'), q = __ntFocus.set().flatMap(s => s.bs).find(x => x.b === b), F = frameElement.getBoundingClientRect(), x = q.r - 5 - F.left, y = (q.t + q.d) / 2 - F.top, on = document.elementFromPoint(x, y), n = __n(), p = __ntFocus.p(); __ev('pointerdown', x, y, { ...f, on }); __ev('pointerup', x, y, { ...f, on, buttons: 0 }); await __W(60); return { p, off: !b.contains(on), open: document.getElementById('nqMoreM').classList.contains('on'), drew: __n() - n }; }, f);
    ok('退開時用' + who + '按「更多工具」的邊邊：打得開，沒有畫到紙上', r.p > .9 && r.off && r.open && !r.drew, r); await run(() => document.getElementById('nqMore').click()); await sleep(1500);
  }
  ok('按了之後馬上回來', all(r = await run(() => __see()), rest), r);
  await run(() => { __hnqUI.set(s => ({ ...s, tool: 'pen' })); }); await run(() => __stroke(420, 580, 700)); await run(async () => { for (let i = 0; i < 8; i++) { __ev('pointermove', 640 + i * 45, 520 - i * 50, { buttons: 0 }); await __W(16); } }); await sleep(120); r = await run(() => [__ntFocus.away(), __ntFocus.p()]); ok('筆往工具列靠近：馬上開始回來', !r[0] && r[1] < .97, r); await sleep(1500);
  await run(() => { __hnqUI.set(s => ({ ...s, tool: 'lasso' })); }); await run(() => __stroke(420, 300, 500)); ok('套索圈選不退開', await run(() => __ntFocus.p() === 0)); await run(() => { __hnqUI.set(s => ({ ...s, tool: 'pen' })); }); await sleep(900);
  const p2 = run(() => __stroke(420, 620, 700)); await p2; await run(() => __ntFocus.back()); if (S) for (let i = 1; i < 5; i++) { await sleep(60); await a.pg.screenshot({ path: S + '-back' + i + '.png' }); } await sleep(1500);
  /* 寫完馬上按橡皮擦：真的觸控，筆抬起後 0、60、150、300、500 毫秒各按一次；每次都要算數，動畫還在走 */
  const eb = await run(() => { const b = document.querySelector('main > nav button[aria-label="橡皮擦"]').getBoundingClientRect(), F = frameElement.getBoundingClientRect(); return [b.x + b.width / 2 + F.x, b.y + b.height / 2 + F.y]; }), T = [];
  for (const d of [0, 60, 150, 300, 500]) { await run(() => { __hnqUI.set(s => ({ ...s, tool: 'pen', panel: null })); }); await sleep(1100); await run(() => __stroke(420, 340, 500)); if (d) await sleep(d); await a.pg.touchscreen.tap(eb[0], eb[1]); T.push(await run(() => [__hnqUI.get().tool, +__ntFocus.p().toFixed(2), !!__hnqUI.get().panel])); }
  ok('寫完馬上用手指按橡皮擦：每一次第一下就換好', T.every(q => q[0] === 'eraser' && !q[2]) && T[0][1] > .5, T);
  await sleep(900); r = await run(async () => { const b = __n(); await __stroke(420, 340, 500); await __W(200); return [b, __n()]; }); ok('換好馬上就能擦', r[1] < r[0], r);
  await run(() => { __hnqUI.set(s => ({ ...s, tool: 'pen' })); }); await sleep(900);
  /* 手掌：寫完 0.1 秒碰到左下角 */
  r = await run(async () => { await __stroke(420, 300, 500); await __W(100); const n = __ntFocus.set().find(q => q.paper), b = n.bs[n.bs.length - 1], F = frameElement.getBoundingClientRect(), x = (b.l + b.r) / 2 - F.x, y = (b.t + b.d) / 2 - F.y; let c = 0; const f = () => c++; b.b.addEventListener('click', f); const o = { pointerType: 'touch', pointerId: 31, on: document.elementFromPoint(x, y) }; __ev('pointerdown', x, y, { ...o, width: 20 }); __ev('pointerup', x, y, { ...o, buttons: 0 }); await __W(50); b.b.removeEventListener('click', f); return c; }); ok('剛寫完手掌碰到左下角：不會按到', r === 0, r); await sleep(1500);
  /* 在工具列正下方寫字，筆在字之間懸著小小移動 */
  r = await run(async () => { let lo = 1; for (let i = 0; i < 5; i++) { await __stroke(700 + i * 40, 92, 200); if (i) for (let k = 0; k < 14; k++) { __ev('pointermove', 740 + i * 40 - k, 88 - k % 5, { buttons: 0 }); await __W(16); lo = Math.min(lo, __ntFocus.p()); } } return lo; }); ok('在工具列正下方寫字：不會閃回來', r > .85, r); await sleep(1500);
  /* 筆寫完往橡皮擦移過去 */
  r = await run(async e => { const F = frameElement.getBoundingClientRect(), x1 = e[0] - F.x, y1 = e[1] - F.y; await __stroke(420, 520, 500); const x0 = 575, y0 = 520; let first = 0; for (let k = 1; k <= 20; k++) { await __W(16); __ev('pointermove', x0 + (x1 - x0) * k / 20, y0 + (y1 - y0) * k / 20, { buttons: 0 }); if (!first && !__ntFocus.away()) first = k; } return { first, p: __ntFocus.p() }; }, eb); ok('筆往橡皮擦移：還沒到就開始回來', r.first > 0 && r.first < 16, r); await sleep(1200);
  /* 筆抬起的訊號不見了 */
  await run(async () => { __ev('pointerdown', 420, 300); for (let i = 1; i < 20; i++) { await __W(16); __ev('pointermove', 420 + i * 4, 300); } }); await sleep(12500); ok('筆抬起的訊號不見：自己回來', await run(() => !__ntFocus.away())); await run(() => __ev('pointerup', 500, 300, { buttons: 0 }));
  console.log('錯誤', a.errs.length, a.errs.slice(0, 3)); if (a.errs.length) bad++; await a.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
