// 塗一塗擦掉：真的用指標在紙上來回塗。node app/test/scratch.js（約 40 秒；SHOT=前綴 會存設定的圖）。辨識本身在 scratch-geo.js
const { open, sleep } = require('./h'), S = process.env.SHOT;
(async () => {
  let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, v ? '' : JSON.stringify(x)); };
  const a = await open({ w: 1180, h: 820, ls: { nt_np_wrote: '1' } }), top = a.pg.mainFrame(); await top.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N(), run = (f, x) => N.evaluate(f, x);
  const n = () => run(() => __hnqEditor().doc.pages.reduce((s, p) => s + p.strokes.length, 0)), M = a.pg.mouse;
  const draw = async (P, ms, hold) => { await M.move(P[0][0], P[0][1]); await M.down(); const t0 = Date.now(); for (let i = 1; i < P.length; i++) { await M.move(P[i][0], P[i][1]); const w = t0 + ms * i / P.length - Date.now(); if (w > 1) await sleep(w); } if (hold) await sleep(hold); await M.up(); await sleep(120); };
  const seg = (...q) => q.slice(1).flatMap((b, i) => Array.from({ length: 5 }, (_, k) => [q[i][0] + (b[0] - q[i][0]) * (k + (i ? 1 : 0)) / (i ? 5 : 4), q[i][1] + (b[1] - q[i][1]) * (k + (i ? 1 : 0)) / (i ? 5 : 4)]));
  const word = async (x, y) => { for (const q of [[[x, y + 12], [x + 56, y + 12]], [[x + 28, y], [x + 28, y + 60]], [[x + 6, y + 34], [x + 50, y + 34]]]) { await draw(seg(...q), 90); await sleep(60); } };
  const rub = (x, y, hold) => draw(seg(...Array.from({ length: 10 }, (_, i) => [x - 8 + (i % 2 ? 72 : 0), y - 4 + i * 7.500])), 700, hold);
  const use = k => run(k => __ntGest.set(k), k), clear = () => run(() => { const d = __hnqEditor().doc; for (const p of d.pages) if (p.strokes.length) d.commit({ kind: 'strokes', removed: [...p.strokes], added: [] }); });
  const go = async hold => { await clear(); await word(300, 300); const b = await n(); await rub(300, 300, hold); return [b, await n()]; }; let r;
  r = await go(); ok('預設版不會擦', r.join() === '3,4', r);
  await use('goodnotes'); r = await go(); ok('Goodnotes：塗過去，字和這一筆都不見', r.join() === '3,0', r);
  r = await run(() => { __nqAct('undo'); return __hnqEditor().doc.pages[0].strokes.length; }); ok('復原一次全部回來', r === 3, r);
  r = await run(() => { __nqAct('redo'); return __hnqEditor().doc.pages[0].strokes.length; }); ok('重做也對', r === 0, r);
  await clear(); await word(300, 300); await word(420, 300); await rub(300, 300); r = await n(); ok('旁邊的字留著', r === 3, r);
  await clear(); await rub(300, 300); r = await n(); ok('空白處塗，照樣是一筆', r === 1, r);
  await clear(); await word(300, 300); await run(() => __hnqUI.set(s => ({ ...s, tool: 'highlighter' }))); await rub(300, 300); r = await n(); await run(() => __hnqUI.set(s => ({ ...s, tool: 'pen' }))); ok('螢光筆來回塗不會擦', r === 4, r);
  await run(() => __ntRub.toggle('goodnotes')); r = await go(); ok('關掉就不擦', r.join() === '3,4', r); await run(() => __ntRub.toggle('goodnotes'));
  await use('samsung'); r = await go(); ok('Samsung 預設不擦', r.join() === '3,4', r);
  await use('onenote'); r = await go(); ok('OneNote 會擦', r.join() === '3,0', r);
  await use('apple'); r = await go(); ok('Apple 沒停住不擦', r.join() === '3,4', r); r = await go(420); ok('Apple 停一下才擦', r.join() === '3,0', r);
  await use('own'); await run(() => __ntRub.toggle('own')); r = await go(); ok('預設版自己打開也能用', r.join() === '3,0', r); await run(() => __ntRub.toggle('own'));
  /* 放大書寫的大框裡 */
  await use('goodnotes'); await clear(); await run(() => __nqZoom(true)); await sleep(700); const q = await run(() => { const r = document.querySelectorAll('#nqZW canvas')[1].getBoundingClientRect(); return [r.left, r.top]; }); await word(q[0] + 80, q[1] + 60); const b0 = await n(); await rub(q[0] + 80, q[1] + 60); r = [b0, await n()]; ok('放大書寫裡也能擦', r.join() === '3,0', r); await run(() => __nqZoom(false)); await use('own');
  /* 設定 */
  await top.evaluate(() => document.querySelector('#seg button[data-m=L]').click()); await sleep(3500); const T = a.pg.frames().find(f => /app-learn/.test(f.url())); await T.evaluate(() => document.getElementById('settings').classList.add('show')); await sleep(900);
  const st = () => T.evaluate(() => { const g = document.querySelector('.ntGestBlk .ntGe'), b = g.querySelector('[data-rub]'); return [b.textContent, b.getAttribute('aria-pressed'), /擦掉底下的字/.test(g.querySelector('dl').textContent)]; }), pick = k => T.evaluate(k => document.querySelector('.ntGestBlk [data-k=' + k + ']').click(), k);
  r = await st(); ok('設定：預設版是關的', r[1] === 'false' && !r[2], r); await pick('goodnotes'); r = await st(); ok('設定：Goodnotes 是開的', r[1] === 'true' && r[2], r);
  if (S) { await T.evaluate(() => document.querySelector('.ntGestBlk').scrollIntoView()); await sleep(400); await a.pg.screenshot({ path: S + '-set.png' }); }
  await T.evaluate(() => document.querySelector('.ntGestBlk [data-rub]').click()); r = await st(); ok('設定：按一下關掉', r[1] === 'false' && !r[2], r); r = await run(() => __ntRub.on('goodnotes')); ok('筆記頁跟著變', r === false, r); await T.evaluate(() => document.querySelector('.ntGestBlk [data-rub]').click()); await pick('own');
  ok('沒有錯誤', !a.errs.length, a.errs.slice(0, 3)); console.log(bad ? bad + ' 項沒過' : '全部通過'); await a.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
