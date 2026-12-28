// 粗細滑桿：常用的粗細平均排開、五個點一點就到、舊設定不變、螢光筆和橡皮擦也一樣。
// 拉完 0.2 秒內馬上點，Chrome 不會送出 click（瀏覽器本來就這樣），所以拉完等 0.4 秒。
// node app/test/penwidth.js（約 40 秒；LOOK=midnight|chalk|paper、DARK=1 換外觀；SHOT=檔名前綴 會存圖）
const { open, sleep } = require('./h'), S = process.env.SHOT, L = process.env.LOOK;
(async () => {
  const a = await open({ w: 1280, h: 800, dpr: S ? 2 : 1, dark: !!process.env.DARK, ls: L ? { 'nq:look': JSON.stringify({ style: L, auto: 'off' }) } : {} }), pg = a.pg; let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, v ? '' : JSON.stringify(x)); };
  await pg.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(4500); const N = a.N(), run = (f, ...x) => N.evaluate(f, ...x);
  const tab = async n => { await run(n => [...document.querySelectorAll('main > nav button')].find(b => new RegExp(n).test(b.ariaLabel || '')).click(), n); await sleep(1000); };
  const cur = () => run(() => { const s = __hnqSet.get(), u = __hnqUI.get(); return u.panel === 'eraser' ? s.eraserSize : (u.panel === 'highlighter' ? s.highlighters.find(p => p.id === s.activeHighlighterId) : s.pens.find(p => p.id === s.activePenId)).style.width; });
  const box = () => run(() => { const w = document.querySelector('aside .ntW'), F = frameElement.getBoundingClientRect(), i = w.querySelector('input').getBoundingClientRect(); return { x: i.x + F.x, y: i.y + i.height / 2 + F.y, w: i.width, v: +w.querySelector('input').value, dots: [...w.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2 + F.x, r.y + r.height / 2 + F.y, r.width, r.height, b.getAttribute('aria-pressed')]; }) }; });
  const before = await run(() => JSON.stringify([__hnqSet.get().pens, __hnqSet.get().highlighters, __hnqSet.get().eraserSize]));
  const cdp = await pg.context().newCDPSession(pg), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x0, x1, y) => { const seen = []; await T('touchStart', x0, y); for (let i = 1; i <= 24; i++) { await T('touchMove', x0 + (x1 - x0) * i / 24, y); await sleep(20); seen.push(await cur()); } await T('touchEnd'); await sleep(400); return seen; };
  for (const [name, want] of [['^筆($|，)', [1, 1.8, 2.6, 4.5, 9]], ['^螢光筆', [8, 12, 18, 25, 36]], ['^橡皮擦', [6, 9, 14, 24, 40]]]) {
    await tab(name); if (!await run(() => !!document.querySelector('aside .ntW'))) await tab(name); let b = await box(); const nm = name.slice(1, 4); if (S) await pg.screenshot({ path: S + '-' + { '筆': 'pen', '螢': 'hl', '橡': 'er' }[name[1]] + '.png' });
    ok(nm + ' 打開時：預設值在正中間、中間那點亮著', b.v === 500 && b.dots[2][4] === 'true', b);
    const fit = await run(() => { const p = document.querySelector('aside[class*="_sheet_"],aside'), q = document.querySelector('aside .ntW').parentElement, r = q.getBoundingClientRect(); return [p.getBoundingClientRect().bottom <= innerHeight, r.bottom <= innerHeight]; }); ok(nm + ' 滑桿在畫面裡', fit.every(Boolean), fit);
    const got = []; for (const d of b.dots) { await pg.touchscreen.tap(d[0], d[1]); await sleep(150); got.push(await cur()); } ok(nm + ' 五個點：一點就到', got.join() === want.join(), got);
    b = await box(); const off = []; for (let i = 0; i < 5; i++) { await pg.touchscreen.tap(b.dots[i][0], b.y); await sleep(120); off.push(Math.abs(await cur() - want[i]) / want[i]); } ok(nm + ' 點和滑桿位置對得上（差不到 6%）', off.every(o => o < .06), off);
    await pg.touchscreen.tap(b.dots[1][0], b.dots[1][1]); await sleep(150); const s = await drag(b.dots[1][0], b.dots[3][0], b.y); ok(nm + ' 慢慢拉：一路變粗、不跳', s.every((v, i) => !i || v >= s[i - 1] && v / s[i - 1] < 1.25) && s[23] > want[2], s);
    await drag(b.dots[3][0], b.x - 5, b.y); const lo = await cur(); b = await box(); await drag(b.x + 10, b.x + b.w + 5, b.y); const hi = await cur(); ok(nm + ' 最細、最粗和以前一樣', [lo, hi].join() === { '筆': '0.5,24', '螢': '6,48', '橡': '4,60' }[name[1]], [lo, hi]);
    await pg.touchscreen.tap(b.dots[2][0], b.dots[2][1]); await sleep(150); const k = await run(async () => { const i = document.querySelector('aside .ntW input'); i.focus(); return 1; }); await pg.keyboard.press('ArrowRight'); await sleep(80); const up = await cur(); await pg.keyboard.press('ArrowLeft'); await sleep(80); ok(nm + ' 鍵盤方向鍵一次一小格', up > want[2] && await cur() === want[2], up);
  }
  const after = await run(() => JSON.stringify([__hnqSet.get().pens, __hnqSet.get().highlighters, __hnqSet.get().eraserSize])); ok('調回來之後，設定和原本一字不差', before === after, [before, after]);
  /* 自訂過的怪數字：只是打開面板，不能被改掉 */
  await run(() => { const s = __hnqSet.get(); __hnqSet.set(x => ({ ...x, pens: x.pens.map(p => p.id === s.activePenId ? { ...p, style: { ...p.style, width: 3.37 } } : p) })); }); await tab('^筆($|，)'); if (!await run(() => !!document.querySelector('aside .ntW'))) await tab('^筆($|，)'); await sleep(400); ok('原本設的粗細打開面板不會被改', await cur() === 3.37, await cur());
  for (const i of [1, 3, 4, 5]) { await run(i => document.querySelectorAll('aside [class*="_presets_"] button')[i].click(), i); await sleep(200); const b = await box(); ok('換第 ' + (i + 1) + ' 支筆：預設在正中間', b.v === 500, b.v); }
  ok('沒有錯誤', !a.errs.length, a.errs.slice(0, 3)); await a.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
