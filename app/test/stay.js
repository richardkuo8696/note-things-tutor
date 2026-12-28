// 寫字時四個角落的按鈕完全不變（不隱藏、不變淡、不模糊、不換底色），寫完馬上能按橡皮擦，手掌不會誤按。
// node app/test/stay.js（約 25 秒；LOOK=midnight|chalk|paper、DARK=1 換外觀；SHOT=檔名前綴 會存圖）
const { open, sleep } = require('./h'), S = process.env.SHOT;
(async () => {
  const a = await open({ w: 1280, h: 800, dark: !!process.env.DARK, ls: { nt_np_wrote: '1' } }), top = a.pg.mainFrame(); let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, v ? '' : JSON.stringify(x)); };
  await top.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(5000); const N = a.N(), run = (f, ...x) => N.evaluate(f, ...x);
  await run(() => {
    const c = document.elementFromPoint(innerWidth / 2, innerHeight / 2); Element.prototype.setPointerCapture = () => {}; window.__W = ms => new Promise(r => setTimeout(r, ms));
    window.__ev = (t, x, y, o = {}) => (o.on || c).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 7, clientX: x, clientY: y, pressure: .5, buttons: 1, ...o }));
    window.__stroke = async (x, y, ms = 160) => { __ev('pointerdown', x, y); const n = Math.max(2, Math.round(ms / 16)); for (let i = 1; i <= n; i++) { await __W(16); __ev('pointermove', x + i * 5, y + 14 * Math.sin(i)); } __ev('pointerup', x + n * 5, y, { buttons: 0 }); };
    const P = parent.document, el = [P.getElementById('nav'), document.querySelector('main > nav[aria-label="工具列"]'), document.querySelector('main > div.glass.solid:has(> button[aria-label="頁面總覽"])'), document.getElementById('nqAI'), document.querySelector('.nqTbMore')].filter(Boolean);
    window.__look = () => el.map(e => { const s = e.ownerDocument.defaultView.getComputedStyle(e), r = e.getBoundingClientRect(); return [s.opacity, s.visibility, s.scale, s.filter, s.backgroundColor, s.backgroundImage.length, Math.round(r.left), Math.round(r.top), Math.round(r.width)].join('|'); }).join('\n');
  });
  let r = await run(() => __look().split('\n').length); ok('四個角落都在', r >= 4, r); if (S) await a.pg.screenshot({ path: S + '-0.png' });
  const p = run(async () => { const L = new Set([__look()]); let stop = 0; const w = (async () => { while (!stop) { L.add(__look()); await new Promise(requestAnimationFrame); } })(); for (let i = 0; i < 6; i++) { await __stroke(420 + i * 60, 380, 300); await __W([200, 600, 1500, 300, 900, 200][i]); } await __W(1600); stop = 1; await w; return [...L]; });
  await sleep(1500); if (S) await a.pg.screenshot({ path: S + '-1.png' }); r = await p; ok('寫一個算式、中間提筆、寫完：每一格都和原樣一樣', r.length === 1, r);
  const eb = await run(() => { const b = document.querySelector('main > nav button[aria-label="橡皮擦"]').getBoundingClientRect(), F = frameElement.getBoundingClientRect(); return [b.x + b.width / 2 + F.x, b.y + b.height / 2 + F.y]; }), T = [];
  for (const d of [0, 100, 300]) { await run(() => { __hnqUI.set(s => ({ ...s, tool: 'pen', panel: null })); }); await sleep(500); await run(() => __stroke(420, 340, 300)); if (d) await sleep(d); await a.pg.touchscreen.tap(eb[0], eb[1]); T.push(await run(() => __hnqUI.get().tool)); }
  ok('寫完馬上用手指按橡皮擦：每一次第一下就換好', T.every(q => q === 'eraser'), T); await run(() => { __hnqUI.set(s => ({ ...s, tool: 'pen' })); }); await sleep(500);
  /* 手掌：寫的時候、寫完 0.1 秒、接觸面很大；一般手指過一下再按就要算 */
  const bl = await run(() => { const bar = document.querySelector('main > div.glass.solid:has(> button[aria-label="頁面總覽"])'), b = [...bar.querySelectorAll('button')].find(q => q.offsetWidth).getBoundingClientRect(), F = frameElement.getBoundingClientRect(); window.__c = 0; bar.addEventListener('click', e => { __c++; e.stopPropagation(); e.preventDefault(); }, true); return [b.x + b.width / 2 + F.x, b.y + b.height / 2 + F.y]; }), n = () => run(() => { const c = __c; __c = 0; return c; });
  await run(() => { __ev('pointerdown', 420, 300); __ev('pointermove', 430, 304); }); await a.pg.touchscreen.tap(...bl); const c1 = await n(); await run(() => __ev('pointerup', 430, 304, { buttons: 0 })); await a.pg.touchscreen.tap(...bl); const c2 = await n(); await sleep(700); await a.pg.touchscreen.tap(...bl); const c3 = await n(); ok('手掌：筆在寫、剛寫完不算，之後手指按就算', !c1 && !c2 && c3 === 1, [c1, c2, c3]);
  ok('沒有錯誤', !a.errs.length, a.errs.slice(0, 3)); await a.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
