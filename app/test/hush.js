/* 提示文字：看得出來的不跳（筆盒收起…），錯誤還是會跳。node app/test/hush.js；OUT=前綴 會存筆盒收起前後的圖 */
const { open, sleep } = require('./h'); (async () => { let bad = 0; const ok = (n, v) => { console.log(v ? '過' : '沒過', n); if (!v) bad++; }, OUT = process.env.OUT;
  const a = await open({ page: 'app.html', w: 1280, h: 800, dark: process.env.DARK === '1' }), pg = a.pg; await sleep(3500);
  await pg.evaluate(() => document.querySelector('#seg button[data-m="N"]').click()); await sleep(3000); const f = pg.frames().find(f => /app-notes/.test(f.url()));
  if (!await f.$('#nqPB .pbt')) { await f.evaluate(() => window.__hnqNewNb && window.__hnqNewNb({ title: '測試' })); await sleep(3000); }
  const vis = () => f.evaluate(() => [...document.querySelectorAll('#nqToast.on,[class*="_toast_"],#nfToast.on')].map(e => e.textContent)), box = () => f.evaluate(() => { const b = document.querySelector('#nqPB'), t = b && b.querySelector('.pbt'); return b && { cl: b.classList.contains('cl'), dots: [...b.querySelectorAll('.pbd')].filter(e => e.getBoundingClientRect().width > 3).length, t: t && Math.round(t.getBoundingClientRect().width), n: t && t.getAttribute('aria-label') }; });
  const shot = async n => OUT && pg.screenshot({ path: OUT + n + '.png' }); console.log(JSON.stringify(await box())); await shot(0);
  const tap = () => f.evaluate(() => document.querySelector('#nqPB .pbt').click()); await tap(); await sleep(400); ok('收起筆盒沒有提示', !(await vis()).length); await sleep(700); console.log(JSON.stringify(await box())); await shot(1); await tap(); await sleep(400); ok('展開筆盒沒有提示', !(await vis()).length);
  const core = async t => { await f.evaluate(t => window.__hnqUI.set(x => ({ ...x, toast: { id: Math.random(), text: t } })), t); await sleep(250); return (await vis()).join(); };
  ok('復原不提示', !await core('已復原')); ok('錯誤照樣提示', /無法讀取/.test(await core('無法讀取筆記庫'))); await sleep(2200); ok('刪頁可復原照樣提示', /按復原/.test(await core('已刪除這一頁。按復原可以找回')));
  const L = pg.frames().find(f => /app-learn/.test(f.url()) && !/engine/.test(f.url())); ok('學習頁名單', await L.evaluate(() => __ntHush('深度模式：推導、例題講完整') && !__ntHush('連線中斷，重連中…') && !__ntHush('思考中…')));
  console.log('頁面錯誤', a.errs); process.exit(bad || a.errs.length ? 1 : 0); })();
