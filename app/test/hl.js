// 螢光筆：筆型那排找得到、和其他筆型互換、不動到原本的筆、墊在字底下。node app/test/hl.js（約 25 秒；DARK=1 深色，W=820 H=1180 直拿）
const { open, sleep } = require('./h');
(async () => {
  const a = await open({ w: +process.env.W || 1180, h: +process.env.H || 820, touch: true, dark: !!process.env.DARK }), top = a.pg.mainFrame(); let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, v ? '' : JSON.stringify(x)); };
  await top.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N(), SH = 'aside[class*="_sheet_"]:not([data-nq-ghost])';
  const st = () => N.evaluate(SH => { const B = [...document.querySelectorAll(SH + ' [class*="_brushBtn_"]')], q = document.querySelector(SH).getBoundingClientRect(); return { tool: __hnqUI.get().tool, title: document.querySelector(SH + ' h2').textContent, hl: document.querySelector(SH + ' .nqHlB').getAttribute('aria-pressed'), row: B.map(b => b.textContent).join(), one: new Set(B.map(b => Math.round(b.getBoundingClientRect().top))).size, cut: B.some(b => b.scrollWidth > b.clientWidth), fit: q.bottom <= innerHeight && q.right <= innerWidth, pens: JSON.stringify(__hnqSet.get().pens), lz: document.documentElement.classList.contains('nq-laserpen') }; }, SH);
  const tap = async l => { await N.locator(SH + ' [class*="_brushBtn_"]', { hasText: l }).first().tap(); await sleep(800); return st(); };
  await N.locator('main > nav button[aria-label="筆"]').tap(); await sleep(900); const s0 = await st(); let r = s0;
  ok('筆型一排七種，螢光筆在奇異筆旁邊，字沒被切', r.row === '鋼筆,原子筆,鉛筆,奇異筆,螢光筆,毛筆,雷射筆' && r.one === 1 && !r.cut && r.fit, r);
  r = await tap('螢光筆'); ok('點了就換成螢光筆', r.tool === 'highlighter' && r.title === '螢光筆' && r.hl === 'true' && r.pens === s0.pens, r);
  r = await tap('鋼筆'); ok('點回鋼筆，原本的筆沒變', r.tool === 'pen' && r.title === '筆' && r.hl === 'false' && r.pens === s0.pens, r);
  r = await tap('雷射筆'); r = await tap('螢光筆'); ok('雷射筆換到螢光筆，雷射會關掉', r.tool === 'highlighter' && !r.lz, r);
  r = await tap('雷射筆'); ok('螢光筆換到雷射筆', r.tool === 'pen' && r.title === '筆' && r.lz, r);
  r = await tap('奇異筆'); ok('奇異筆還在', r.tool === 'pen' && !r.lz && JSON.parse(r.pens)[0].style.brush === 'marker', r);
  await tap('鋼筆'); await N.locator(SH + ' button[aria-label="關閉"]').tap(); await sleep(600);
  r = await N.evaluate(async () => {
    for (const k of ['setPointerCapture', 'releasePointerCapture']) Element.prototype[k] = () => {}; const E = __hnqEditor(), pid = __nqImg.curPid(), W = ms => new Promise(r => setTimeout(r, ms));
    const line = async (t, x0, y0, x1, y1) => { __hnqUI.set(s => ({ ...s, tool: t })); await W(80); const G = __nqImg.geo(pid), P = Array.from({ length: 14 }, (_, i) => G.toS(x0 + (x1 - x0) * i / 13, y0 + (y1 - y0) * i / 13)), c = document.elementFromPoint(...P[0]), ev = (t, p, b) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, isPrimary: true, pointerType: 'pen', pointerId: 7, clientX: p[0], clientY: p[1], width: 1, height: 1, pressure: .5, buttons: b })); ev('pointerdown', P[0], 1); for (const p of P.slice(1)) { await W(9); ev('pointermove', p, 1); } ev('pointerup', P[13], 0); await W(80); };
    await line('pen', 120, 200, 420, 200); await line('highlighter', 120, 200, 420, 200);
    const i = await createImageBitmap(await E.pagePng(pid, 1123)), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const k = i.width / 794, px = (x, y) => [...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data].slice(0, 3); return { ink: px(270, 200), hl: px(270, 206), kinds: E.doc.page(pid).strokes.map(s => s.kind).join() };
  });
  ok('後畫的螢光筆墊在字底下，字還是黑的', r.kinds === 'pen,highlighter' && Math.max(...r.ink) < 90 && r.hl[0] > 200 && r.hl[2] < 200, r);
  ok('沒有程式錯誤', !a.errs.length, a.errs); await a.close(); console.log(bad ? bad + ' 項沒過' : '全部過'); process.exit(bad ? 1 : 0);
})();
