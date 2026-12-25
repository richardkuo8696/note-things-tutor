// 逐顆按鍵量「手指快點一下」看得到多少動作：node app/test/press.js [畫面]（home|more|settings|lesson|notes|files|phone）
// 每顆用真的觸控點 60 毫秒，擋掉 click（不換畫面），逐格量按鍵大小。印出沒有反應的、最小縮到多少、有沒有彈回、動了幾毫秒。
const { open, sleep } = require('./h');
const P = process.argv[2] || 'home', DARK = process.env.DARK === '1';
(async () => {
  const a = await open({ touch: true, dark: DARK, ...(P === 'phone' ? { page: 'app-phone.html', w: 390, h: 844, mob: true } : { page: 'app.html' }) }), T = a.pg.mainFrame();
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
    const n = await f.evaluate(() => { window.__L = [...document.querySelectorAll('button,[role=button],[role=menuitem],[role=switch],[role=tab],summary')].filter(b => !b.disabled && b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && b.offsetWidth > 8 && !b.closest('[inert]')); return __L.length; });
    for (let i = 0; i < n; i++) {
      const p = await f.evaluate(i => { const b = __L[i], r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); if (!t || !(b.contains(t) || t.contains(b)) || getComputedStyle(b).pointerEvents === 'none') return null;
        window.__m = []; const w = b.offsetWidth, t0 = performance.now(), s = () => { const g = b.querySelector('svg'); __m.push([performance.now() - t0, b.getBoundingClientRect().width / r.width, g && g.getAnimations().length ? 1 : 0]); if (performance.now() - t0 < 620) requestAnimationFrame(s); }; requestAnimationFrame(s);
        return { x, y, w: Math.round(r.width), n: (b.id ? '#' + b.id + ' ' : '') + (b.ariaLabel || b.textContent.trim() || b.className + '').slice(0, 14) }; }, i);
      if (!p) continue;
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: o.x + p.x, y: o.y + p.y }] }); await sleep(60); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(640);
      const m = await f.evaluate(() => window.__m), mv = m.filter(x => Math.abs(x[1] - 1) > .003);
      seen.push({ n: p.n, w: p.w, min: Math.min(...m.map(x => x[1])), max: Math.max(...m.map(x => x[1])), ms: mv.length ? Math.round(mv[mv.length - 1][0] - mv[0][0]) : 0, px: Math.round((1 - Math.min(...m.map(x => x[1]))) * p.w * 10) / 10, ic: m.some(x => x[2]) });
    }
  }
  const dead = seen.filter(s => s.px < .8);
  if (process.env.V) seen.forEach(s => console.log(s.n, s.w, 'px', s.px, 'max', s.max.toFixed(3), s.ms + 'ms', s.ic ? '圖示有動' : ''));
  const md = k => { const v = seen.map(s => s[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  console.log(P, '量了', seen.length, '顆｜幾乎沒動', dead.length, '顆｜縮小中位數', md('px'), 'px｜動作中位數', md('ms'), 'ms｜有彈回', seen.filter(s => s.max > 1.004).length, '顆｜圖示有動', seen.filter(s => s.ic).length, '顆');
  if (dead.length) console.log('  沒動：', dead.slice(0, 14).map(s => s.n).join('、'));
  console.log('  錯誤', a.errs.slice(0, 3)); await a.close(); process.exit();
})();
