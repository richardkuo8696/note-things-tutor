// 翻頁滑桿：手指按偏也抓得到、拖得到頭尾、43 頁停得準、紙邊寫得到字、手掌不誤觸（app/page-slide.js）。
// node app/test/pageslide.js（約 40 秒；SHOT=檔名前綴 會存圖；LOOK、DARK=1 換外觀；W、H 換尺寸）
const { open, sleep } = require('./h'), S = process.env.SHOT, W = +process.env.W || 1280, HH = +process.env.H || 800;
(async () => {
  const a = await open({ w: W, h: HH, dpr: S ? 2 : 1, dark: !!process.env.DARK, ls: { nt_np_wrote: '1', ...(process.env.LOOK ? { nt_look: process.env.LOOK } : {}) } }), pg = a.pg, top = pg.mainFrame(); let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, x === undefined ? '' : JSON.stringify(x)); };
  await top.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(5000); const N = a.N(), run = (f, ...x) => N.evaluate(f, ...x), c = await pg.context().newCDPSession(pg);
  await run(() => { const E = __hnqEditor(); while (E.doc.pages.length < 43) E.doc.addPage(); E.goToPage(0); }); await sleep(2500);
  const st = () => run(() => { const E = __hnqEditor(), F = frameElement.getBoundingClientRect(), h = document.getElementById('nqThumb').getBoundingClientRect(), b = document.getElementById('nqBar').getBoundingClientRect(), z = E.r.slots[E.pageIndex]; return { p: E.pageIndex, off: Math.round(E.cam.y + z.y * E.cam.scale - __nqTopY()), cam: Math.round(E.cam.y), x: h.x + h.width / 2 + F.x, y: h.y + F.y, h: h.height, t: b.y + F.y, d: b.bottom + F.y, tip: document.getElementById('nqTip').innerText.trim(), n: E.doc.pages.reduce((s, q) => s + q.strokes.length, 0) }; });
  const T = (type, x, y, r = 14) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, radiusX: r, radiusY: r, id: 1 }] });
  const drag = async (x, y0, y1, r, n = 24) => { await T('touchStart', x, y0, r); for (let i = 1; i <= n; i++) { await T('touchMove', x, y0 + (y1 - y0) * i / n, r); await sleep(16); } };
  const home = async p => { await run(p => __hnqEditor().goToPage(p), p); await sleep(1400); return st(); };
  let s = await home(0), q; if (S) await pg.screenshot({ path: S + '-rest.png' });
  ok('沒有圓點，滑桿旁邊寫第幾頁', !(await run(() => document.querySelector('#lnPg'))) && s.tip === '1', s.tip); ok('第 1 頁時握把在最上面', Math.abs(s.y - s.t) < 2, [s.y, s.t]);
  for (const [n, dx, dy, r] of [['正中', 0, .5, 14], ['往裡偏 30 px', -30, .5, 14], ['握把上緣外 18 px', -10, -18, 14], ['拇指（接觸 50 px）', -14, .6, 25]]) { s = await home(5); await drag(s.x + dx, s.y + (Math.abs(dy) < 1 ? dy * s.h : dy), s.y + 200, r); await T('touchEnd'); await sleep(1300); q = await st(); ok('抓得到：' + n, q.p > 10 && !q.off, [s.p, q.p, q.off]); }
  /* 拖到底、拖回頂 */
  s = await home(0); await drag(s.x, s.y + 20, s.d + 40); q = await st(); if (S) await pg.screenshot({ path: S + '-end.png' }); ok('拖到底是最後一頁', q.p === 42, q); await T('touchEnd'); await sleep(1200); s = await st(); await drag(s.x, s.y + 20, s.t - 40); await T('touchEnd'); await sleep(1200); q = await st(); ok('拖回頂是第 1 頁開頭', q.p === 0 && Math.abs(q.off) < 2, q);
  /* 停在標籤寫的那一頁，放開時手抖也一樣 */
  let hit = 0; const L = []; for (const go of [7, 13, 20, 27, 34]) { s = await home(0); const step = (s.d - s.t - s.h) / 42; let y = s.y + 20; await T('touchStart', s.x - 8, y); for (let i = 0; i < 600; i++) { q = await st(); if (q.p >= go) break; y += q.p < go - 3 ? step : 2; await T('touchMove', s.x - 8, y); await sleep(12); } if (S && go === 20) await pg.screenshot({ path: S + '-drag.png' }); await sleep(250); const say = parseInt((await st()).tip); await T('touchMove', s.x - 8, y + 5); await T('touchMove', s.x - 8, y + 8); await T('touchEnd'); await sleep(1300); q = await st(); L.push([go + 1, say, q.p + 1, q.off]); if (q.p === go && say === go + 1 && Math.abs(q.off) < 2) hit++; } ok('43 頁停在想要的頁，對齊頁首', hit === 5, L);
  /* 按下去不動：不會跳 */
  s = await home(9); await T('touchStart', s.x - 20, s.y + 5); await sleep(200); await T('touchMove', s.x - 20, s.y + 7); await T('touchEnd'); await sleep(500); q = await st(); ok('只按住不動，紙不動', q.cam === s.cam, [s.cam, q.cam]);
  /* 手掌 */
  s = await home(9); await drag(s.x - 10, s.y + 20, s.y + 160, 45); await T('touchEnd'); await sleep(900); q = await st(); ok('手掌不會抓到滑桿', !(await run(() => document.getElementById('nqBar').classList.contains('drag'))) && Math.abs(q.p - 9) < 2, [s.p, q.p]);
  /* 紙邊寫字：筆寫過滑桿那條線 */
  await home(9); await run(() => { const E = __hnqEditor(); Element.prototype.setPointerCapture = () => {}; E.cam = { ...E.cam, scale: 1.6, x: -60 }; E.cameraChanged(); __hnqUI.set(q => ({ ...q, tool: 'pen' })); }); await sleep(900); s = await st();
  const pen = (y, d) => run(async (y, d) => { const F = frameElement.getBoundingClientRect(), W = innerWidth, el = document.elementFromPoint(W - 10, y - F.y), ev = (t, x, o = {}) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 7, isPrimary: true, pressure: .5, buttons: 1, clientX: x, clientY: y - F.y, ...o })); ev('pointerdown', W - 10); for (let i = 1; i < 14; i++) { await new Promise(r => setTimeout(r, 16)); ev('pointermove', W - 10 - i * 5, { clientY: y - F.y + i }); } ev('pointerup', W - 75, { buttons: 0 }); await new Promise(r => setTimeout(r, 200)); return el.tagName; }, y, d);
  const el = await pen(s.y + s.h + 120); q = await st(); ok('筆在滑桿那條線上起筆：寫得到字，不會跳頁', q.n === s.n + 1 && q.cam === s.cam, [el, s.n, q.n, s.cam, q.cam]);
  await drag(s.x - 8, q.y + 20, q.y + 120); await T('touchEnd'); q = await st(); 
  await sleep(900); s = await st(); await drag(s.x - 8, s.y + 20, s.y + 140); await T('touchEnd'); await sleep(1200); q = await st(); ok('寫完手指馬上能拖', q.p > s.p + 4, [s.p, q.p]);
  /* 面板蓋住時不搶 */
  s = await home(9); await run(() => __nqPages()); await sleep(1200); await drag(s.x - 8, s.y + 20, s.y + 160); const dg = await run(() => document.getElementById('nqBar').classList.contains('drag')); await T('touchEnd'); ok('頁面總覽打開時不搶', !dg);
  console.log('錯誤', a.errs.length, a.errs.slice(0, 3)); if (a.errs.length) bad++; await a.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
