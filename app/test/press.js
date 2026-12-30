// 逐顆檢查「按下去不會晃」（12/30 晚 Richard）：node app/test/press.js [畫面]（home|more|settings|lesson|notes|files|phone）
// 語音鍵、打字鍵按下就開始上課、換版面，不在這裡量。
// 每顆：滑鼠移上去、按下 60 毫秒、放開（TOUCH=1 改用手指），擋掉 click（不換畫面），逐格量按鍵和圖示的位置、大小，任何一格差 0.4 px 以上就算晃。
const { open, sleep } = require('./h');
const P = process.argv[2] || 'home', DARK = process.env.DARK === '1';
(async () => {
  const a = await open({ touch: !!process.env.TOUCH, dark: DARK, ...(P === 'phone' ? { page: 'app-phone.html', w: 390, h: 844, mob: true } : { page: 'app.html' }) }), T = a.pg.mainFrame();
  const fr = re => a.pg.frames().find(f => re.test(f.url()) && !/engine/.test(f.url())), F = () => P === 'phone' ? T : /notes|files/.test(P) ? fr(/app-notes/) : fr(/app-learn/);
  const clk = (f, s) => f.evaluate(s => { const e = [...document.querySelectorAll('button,[role=button],[role=menuitem]')].filter(e => e.checkVisibility({ opacityProperty: true }) && e.offsetWidth).find(e => (e.ariaLabel || '').startsWith(s) || e.textContent.trim().startsWith(s)); e && e.click(); return !!e; }, s);
  await sleep(3500);
  if (P === 'more') await clk(F(), '更多'); if (P === 'settings') { await clk(F(), '更多'); await sleep(500); await clk(F(), '設定'); }
  if (P === 'notes') await clk(T, '筆記'); if (P === 'files') { await clk(T, '檔案'); await sleep(2500); await clk(F(), '略過'); }
  if (P === 'lesson') { await F().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); await a.say('我想學導數'); await sleep(8000); }
  await sleep(2000);
  const c = await a.ctx.newCDPSession(a.pg), seen = [];
  for (const f of P === 'phone' ? [T] : [T, F()]) {
    const o = f === T ? { x: 0, y: 0 } : await (await f.frameElement()).boundingBox();
    await f.evaluate(() => { addEventListener('click', e => { if (window.__blk) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); window.__blk = 1; });
    const n = await f.evaluate(() => { window.__L = [...document.querySelectorAll('button,[role=button],[role=menuitem],[role=switch],[role=tab],summary')].filter(b => !b.disabled && b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && b.offsetWidth > 8 && !b.closest('[inert]') && !b.matches('#vbtn,#mxKb')); return __L.length; });
    for (let i = 0; i < n; i++) {
      const p = await f.evaluate(i => { const b = __L[i], r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); if (!t || !(b.contains(t) || t.contains(b)) || getComputedStyle(b).pointerEvents === 'none') return null;
        const g = b.querySelector('svg'), q = () => [b, g].filter(Boolean).flatMap(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), z = q(), t0 = performance.now(); window.__m = [0, '']; const s = () => { q().forEach((v, i) => { const d = Math.abs(v - z[i]); if (d > __m[0]) __m = [d, (i > 3 ? '圖示' : '按鍵') + ['左右', '上下', '寬', '高'][i % 4]]; }); if (performance.now() - t0 < 700) requestAnimationFrame(s); }; requestAnimationFrame(s);
        return { x, y, w: Math.round(r.width), n: (b.id ? '#' + b.id + ' ' : '') + (b.ariaLabel || b.textContent.trim() || b.className + '').slice(0, 14) }; }, i);
      if (!p) continue;
      if (process.env.TOUCH) { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: o.x + p.x, y: o.y + p.y }] }); await sleep(60); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else { await a.pg.mouse.move(o.x + p.x, o.y + p.y); await sleep(120); await a.pg.mouse.down(); await sleep(60); await a.pg.mouse.up(); }
      await sleep(330); const m = await f.evaluate(() => window.__m); seen.push({ n: p.n, d: m[0], k: m[1] });
    }
  }
  const bad = seen.filter(s => s.d > .4); console.log(P, '量了', seen.length, '顆｜會晃', bad.length, '顆'); bad.forEach(s => console.log('  晃：', s.n, s.k, s.d.toFixed(1) + 'px'));
  console.log('  錯誤', a.errs.slice(0, 3)); await a.close(); process.exit(bad.length ? 1 : 0);
})();
