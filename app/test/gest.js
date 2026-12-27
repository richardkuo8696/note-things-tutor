// 熟悉的手勢：每一家的手指手勢、手掌和剛寫完不誤觸、切回來設定還原、設定頁和開場空位。node app/test/gest.js（約 40 秒；SHOT=檔名前綴 會存圖）
const { open, sleep } = require('./h'), S = process.env.SHOT;
(async () => {
  const a = await open({ dark: !!process.env.DARK, w: 1180, h: 820, touch: true, dark: !!process.env.DARK }), top = a.pg.mainFrame(); let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, v ? '' : JSON.stringify(x)); };
  await top.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N();
  await N.evaluate(() => {
    const E = window.__E = __hnqEditor(), c = window.__c = document.elementFromPoint(innerWidth / 2, innerHeight / 2); Element.prototype.setPointerCapture = () => {}; const W = ms => new Promise(r => setTimeout(r, ms));
    const ev = (t, id, x, y, o = {}) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: id, clientX: x, clientY: y, width: 24, height: 24, pressure: .5, buttons: 1, ...o }));
    window.__tap = async (n, o = {}) => { for (let i = 0; i < n; i++) { ev('pointerdown', 50 + i, 400 + i * 70, 420, o); await W(o.gap || 12); } await W(40); for (let i = 0; i < n; i++) ev(o.cancel ? 'pointercancel' : 'pointerup', 50 + i, 400 + i * 70, 420, { ...o, buttons: 0 }); };
    window.__swipe = async (n, dx) => { for (let i = 0; i < n; i++) ev('pointerdown', 50 + i, 500 + i * 70, 420); for (let k = 1; k <= 10; k++) { await W(14); for (let i = 0; i < n; i++) ev('pointermove', 50 + i, 500 + i * 70 + dx * k / 10, 420 + k); } for (let i = 0; i < n; i++) ev('pointerup', 50 + i, 500 + i * 70 + dx, 430, { buttons: 0 }); };
    window.__pen = async (y, hold) => { const p = { pointerType: 'pen', width: 1, height: 1 }; ev('pointerdown', 7, 400, y, p); if (hold) await W(900); for (let i = 1; i < 12; i++) ev('pointermove', 7, 400 + i * 14, y + (i % 2) * 9, p); ev('pointerup', 7, 554, y, { ...p, buttons: 0 }); };
    window.__n = () => E.doc.pages.reduce((s, p) => s + p.strokes.length, 0); window.__W = W;
  });
  const use = k => N.evaluate(k => __ntGest.set(k), k), run = (f, ...x) => N.evaluate(f, ...x);
  /* 先寫三筆，做動作，看剩幾筆 */
  const n3 = () => run(async () => { const E = __E, L = E.doc.pages.flatMap(p => p.strokes); if (L.length) E.doc.commit({ kind: 'strokes', removed: L, added: [] }); for (const y of [300, 400, 500]) await __pen(y); await __W(900); return __n(); });
  const after = async (f, ...x) => { const b = await n3(); await run(f, ...x); await sleep(120); return [b, await run(() => __n())]; };
  const is = (r, n) => r[0] === 3 && r[1] === n; let r;
  await use('own'); ok('沒選：兩指點不動作', is(r = await after(() => __tap(2)), 3), r);
  const o0 = await run(() => JSON.stringify([__hnqSet.get().eraserSwitch, __hnqSet.get().gestures.threeFingerTap]));
  await use('goodnotes');
  ok('Goodnotes 兩指點一下不動作', is(r = await after(() => __tap(2)), 3), r); await sleep(600);
  ok('Goodnotes 兩指點兩下復原一次', is(r = await after(async () => { await __tap(2); await __W(90); await __tap(2); }), 2), r);
  ok('Goodnotes 三指點兩下重做', is(r = await after(async () => { __E.undo(); __E.undo(); await __tap(3); await __W(90); await __tap(3); }), 2), r);
  ok('筆尖按住不動不變橡皮擦', await run(async () => { const b = __n(); await __pen(600, 1); return __n() === b + 1; }));
  await use('notability');
  ok('Notability 兩指點一下復原', is(r = await after(() => __tap(2)), 2), r);
  ok('Notability 三指點一下只重做一次', is(r = await after(async () => { __E.undo(); __E.undo(); await __tap(3); }), 2), r);
  ok('Notability 三指左滑復原', is(r = await after(() => __swipe(3, -160)), 2), r);
  const cam = await run(() => [__E.cam.x, __E.cam.y]); ok('三指滑的時候頁面不動', await run(async c => { await __swipe(3, 160); await __W(300); return Math.hypot(__E.cam.x - c[0], __E.cam.y - c[1]) < 14; }, cam));
  ok('兩指滑動不是復原', is(r = await after(() => __swipe(2, -160)), 3), r);
  ok('手掌不算', is(r = await after(() => __tap(2, { width: 70, height: 60 })), 3), r);
  ok('慢慢放上來的手指不算', is(r = await after(() => __tap(2, { gap: 300 })), 3), r);
  ok('系統收走不算', is(r = await after(() => __tap(2, { cancel: 1 })), 3), r);
  ok('剛寫完 0.2 秒內不算', is(r = await after(async () => { await __pen(620); await __W(200); await __tap(2); }), 4), r);
  ok('擦完換回筆', await run(async () => { __hnqUI.set(s => ({ ...s, tool: 'eraser' })); await __pen(300); await __W(80); return __hnqUI.get().tool; }) === 'pen');
  await sleep(900); await run(() => __tap(4)); await sleep(900); ok('四指收起工具列', await run(() => __hnqUI.get().toolbarOpen) === false); if (S) await a.pg.screenshot({ path: S + '-focus.png' }); await run(() => __tap(4)); await sleep(700); ok('四指再點回來', await run(() => __hnqUI.get().toolbarOpen));
  await use('apple'); ok('Apple 三指左滑復原', is(r = await after(() => __swipe(3, -160)), 2), r); ok('Apple 三指右滑重做', is(r = await after(async () => { __E.undo(); await __swipe(3, 160); }), 3), r); ok('Apple 三指點不動作', is(r = await after(() => __tap(3)), 3), r);
  await use('samsung'); ok('Samsung 側鍵設定', await run(() => localStorage.getItem('nqp:spenClick') === 'off' && __nqSpenState().hold === 'eraser'));
  await use('own'); ok('切回來設定還原', await run(() => JSON.stringify([__hnqSet.get().eraserSwitch, __hnqSet.get().gestures.threeFingerTap])) === o0 && await run(() => !localStorage.getItem('nqp:spenClick')));
  /* 工具列和紙張 */
  const kit = () => run(async () => { await __W(300); const nav = document.querySelector('main > nav[aria-label="工具列"]'), r = nav.getBoundingClientRect(), sh = nav.querySelector('button[aria-label="形狀"]').getBoundingClientRect().width > 30; return { p: [...document.querySelectorAll('#ntPin button')].filter(b => b.offsetWidth > 20).map(b => b.dataset.p).join(), sh, l: r.left, paper: __hnqSet.get().paperPresets.map(p => p.name).join() }; });
  const w0 = await kit(); ok('沒選：工具列和紙張跟以前一樣', !w0.p && !w0.sh && w0.paper.startsWith('純白,米白'), w0);
  await run(() => __hnqSet.set(s => ({ ...s, paperPresets: [...s.paperPresets, { id: 'mine', name: '我的', paper: s.paperPresets[0].paper }] })));
  await use('goodnotes'); ok('「更多」還沒長出來時，多的工具也馬上在', await run(async () => { const m = document.getElementById('nqMore'), p = document.getElementById('ntPin'); if (p) p.remove(); if (m) m.remove(); dispatchEvent(new Event('resize')); const n = document.querySelectorAll('#ntPin button').length; document.querySelector('main > nav[aria-label="工具列"]').append(...(m ? [m] : [])); return n === 6; }));
  r = await kit(); ok('Goodnotes 工具列多它的功能、沒有撞到切換鍵', r.p === 'tape,text,laser,note,zoom,ruler' && r.sh && r.l > 290, r); ok('Goodnotes 紙張排最前面，自己存的還在', r.paper.startsWith('空白,點格,方格,橫線窄,橫線寬,康乃爾,純白') && r.paper.endsWith('我的'), r.paper);
  ok('直尺按一下出來、再按收起', await run(async () => { const b = document.querySelector('#ntPin [data-p=ruler]'); b.click(); await __W(500); const a = b.classList.contains('on'); b.click(); await __W(500); return a && !b.classList.contains('on'); }));
  ok('拿雷射筆時按橡皮擦就收起雷射筆', await run(async () => { document.querySelector('#ntPin [data-p=laser]').click(); await __W(200); const a = document.documentElement.classList.contains('nq-laser'); document.querySelector('main > nav button[aria-label="橡皮擦"]').click(); await __W(200); const z = !document.documentElement.classList.contains('nq-laser'); document.querySelector('main > nav button[aria-label="筆"]').click(); return a && z; }));
  ok('文字方塊按一下就能打字', await run(async () => { document.querySelector('#ntPin [data-p=text]').click(); await __W(700); const e = document.activeElement, y = /TEXTAREA|INPUT/.test(e.tagName) || e.isContentEditable; e.blur && e.blur(); await __W(500); return y; }));
  await a.pg.setViewportSize({ width: 1024, height: 768 }); await sleep(900); r = await kit(); ok('窄一點：工具列自己一排，沒有超出畫面', r.l > 8 && r.sh && await run(() => document.documentElement.classList.contains('lnR2') && document.querySelector('main > nav[aria-label="工具列"]').getBoundingClientRect().right < innerWidth - 8), r); await a.pg.setViewportSize({ width: 1180, height: 820 }); await sleep(600);
  await use('own'); r = await kit(); ok('切回來：工具列和紙張還原', !r.p && !r.sh && r.paper === w0.paper + ',我的', r);
  /* 開場空位 */
  r = await run(async () => { localStorage.setItem('nt_from', 'goodnotes'); const d = document.createElement('div'); d.dataset.ntGest = ''; document.body.append(d); await __W(400); const c = __ntGest.cur(), n = d.querySelectorAll('button').length; __ntGest.set('own'); d.replaceWith(Object.assign(document.createElement('div'), { id: 'x9' })); const e = document.createElement('div'); e.dataset.ntGest = ''; document.getElementById('x9').append(e); await __W(400); const c2 = __ntGest.cur(), f = !!e.querySelector('button'); e.remove(); return [c, n, c2, f]; });
  ok('開場空位自動填、重畫不蓋掉改選', r[0] === 'goodnotes' && r[1] === 2 && r[2] === 'own' && r[3], r);
  /* 設定頁選了，筆記頁跟著變 */
  await top.evaluate(() => document.querySelector('#seg button[data-m=L]').click()); await sleep(5000); const T = a.pg.frames().find(f => /app-learn/.test(f.url()));
  await T.evaluate(() => document.getElementById('settings').classList.add('show')); await sleep(900);
  ok('設定裡有「筆記操作」', await T.evaluate(() => { const b = document.querySelector('#lnSetNav button[data-k=gest]'); if (!b || !b.offsetWidth) return false; b.click(); return true; })); await sleep(700);
  if (S) await a.pg.screenshot({ path: S + '-set0.png' });
  await T.evaluate(() => document.querySelector('.ntGestBlk button[data-k=notability]').click()); await sleep(500); if (S) await a.pg.screenshot({ path: S + '-set.png' });
  r = await T.evaluate(() => { const W = /good ?notes|notability|samsung|三星|one ?note|備忘錄|apple/i, d = document.querySelector('.ntGestBlk'), c = [...d.querySelectorAll('[data-k]')]; return { bad: c.filter(b => W.test(b.textContent + b.getAttribute('aria-label'))).length + (W.test(d.innerText) ? 1 : 0), look: c.filter(b => b.querySelector('i') && b.querySelector('i').offsetHeight > 10 && b.querySelector('svg.osA').getBoundingClientRect().width > 60).length, n: c.length }; });
  ok('畫面和朗讀文字沒有別家名稱，每種都有特徵句和小圖', !r.bad && r.look === 6 && r.n === 6, r);
  ok('設定改了筆記頁馬上套用', await N.evaluate(() => [__ntGest.cur(), __hnqSet.get().eraserSwitch].join()) === 'notability,button');
  r = await T.evaluate(() => { const s = document.getElementById('settings').getBoundingClientRect(); return [...document.querySelectorAll('.ntGestBlk button:not([hidden]),.ntGestBlk dd')].every(e => { const q = e.getBoundingClientRect(); return q.width > 10 && q.right <= s.right && q.left >= s.left; }); }); ok('設定內容沒有超出面板', r);
  console.log('錯誤', a.errs.length, a.errs.slice(0, 3)); await a.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
