// 玻璃後面的手寫：捲動、縮放停下來、剛寫完、換頁回來之後都要還在（1/1 16:54 Richard：停下來玻璃後面的字突然不見）。
// 兩支程式都包住引擎的每一格，誰包在外面看當時快慢，兩種順序都要測。node app/test/glassink.js（約 60 秒；APP_ROOT=別的版本）
const { open, sleep } = require('./h');
const ua = 'Mozilla/5.0 (Linux; Android 16; SM-X810) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Safari/537.36 NotesApp/1 NoteThings/2';
const one = async slow => { let bad = 0; const a = await open({ w: 1400, h: 836, dpr: 1, touch: true, quiet: 1, ua, ls: { nt_lqS: '0' }, init: `(()=>{const s=window.setInterval;window.setInterval=(f,t,...a)=>s(t===${slow}&&typeof f==='function'?()=>{if(performance.now()>7000)f()}:f,t,...a)})()` }), T = a.pg.mainFrame(), N = a.N(), m = a.pg.mouse, c = await a.ctx.newCDPSession(a.pg);
  await sleep(3500); await T.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(5500);
  const ok = (n, v, x) => { v || bad++; console.log(v ? '過' : '不過', (slow === 500 ? '[甲] ' : '[乙] ') + n, x); };
  await N.evaluate(() => { const e = __hnqEditor(); __hnqUI.set(s => ({ ...s, tool: 'pen', panel: null })); e.cam.y = -60; e.cameraChanged(); }); await sleep(900);
  /* 整頁寫滿短短的直線，捲到哪裡玻璃後面都有字 */
  for (let y = 120; y < 720; y += 50) for (const x of [460, 620, 780, 940]) { await m.move(x, y); await m.down(); for (let i = 1; i < 5; i++) await m.move(x + i * 14, y + (i % 2) * 24); await m.up(); } await m.move(20, 420); await sleep(1500);
  const clips = await N.evaluate(() => { const r = document.querySelector('main > nav[aria-label="工具列"]').getBoundingClientRect(); return [{ x: 430, y: r.top + 2, width: 600, height: r.height - 4 }, { x: 430, y: innerHeight - 60, width: 600, height: 56 }]; });
  const shot = () => Promise.all(clips.map(async k => (await a.pg.screenshot({ clip: k })).toString('base64')));
  const diff = (p, q) => a.pg.evaluate(async ([p, q]) => { const g = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }; const A = await g(p), B = await g(q); let n = 0; for (let k = 0; k < A.length; k += 4) if (Math.abs(A[k] - B[k]) > 40) n++; return n; }, [p, q]);
  /* 停下來之後每隔一下拍一張，最後叫玻璃照現在的紙重畫一次當標準 */
  const still = async n => { const P = []; for (const t of [60, 200, 300, 500, 900]) { await sleep(t); P.push(await shot()); } await N.evaluate(() => { __ntVeil.touch(); __ntVeil.paint(); }); await sleep(250); const z = await shot(), d = []; for (const p of P) d.push(Math.max(await diff(p[0], z[0]), await diff(p[1], z[1]))); ok(n, d.slice(2).every(v => v < 60), '不一樣的點 ' + d.join(' ')); };
  const t = (type, P) => c.send('Input.dispatchTouchEvent', { type, touchPoints: P.map((p, i) => ({ x: p[0], y: p[1], id: i + 1 })) });
  const drag = async dy => { await t('touchStart', [[1100, 450]]); for (let i = 1; i <= 12; i++) { await t('touchMove', [[1100, 450 + dy * i / 12]]); await sleep(16); } await sleep(120); await t('touchEnd', []); };
  for (const d of [-70, 45, -120]) { await drag(d); await still('手指捲動停下來 ' + d); }
  await t('touchStart', [[800, 350], [800, 500]]); for (let i = 1; i <= 10; i++) { await t('touchMove', [[800, 350 - i * 3], [800, 500 + i * 3]]); await sleep(16); } await t('touchEnd', []); await still('兩指縮放停下來');
  await drag(-60); await m.move(700, 30); await still('停下來筆懸在玻璃上'); await m.move(20, 420);
  await m.move(700, 420); await m.down(); for (let i = 1; i < 6; i++) await m.move(700 + i * 15, 430); await m.up(); await m.move(20, 420); await still('剛寫完');
  const go = k => T.evaluate(k => document.querySelector(k).click(), k); await drag(40); await go('#seg button[data-m=L]'); await sleep(900); await go('#seg button[data-m=N]'); await sleep(600); await still('切走再回來');
  ok('沒有錯誤', !a.errs.length, a.errs); if (process.env.SHOT) await a.pg.screenshot({ path: process.env.SHOT + slow + '.png' }); await a.close(); return bad; };
(async () => { const b = (await Promise.all([one(500), one(400)])).reduce((x, y) => x + y); console.log(b ? b + ' 項不過' : '全部通過'); process.exit(b ? 1 : 0); })();
