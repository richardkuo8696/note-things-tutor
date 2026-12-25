// 面板進出（app/fluid.js，淡入淡出加一點點移動）的行為檢查：進出、快速連點、半路反悔、換工具、對話列、四種外觀。node app/test/fluid.js
const { open, sleep } = require('./h.js');
(async () => {
  const a = await open({ touch: true }), T = a.pg.mainFrame(); let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? '過' : '沒過', n, v ? '' : JSON.stringify(x)); };
  await T.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(4000); const N = a.N();
  await N.evaluate(() => { const s = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '跳過'); s && s.click(); window.__tool = n => [...document.querySelectorAll('nav button')].find(b => b.getAttribute('aria-label') === n).click(); window.__x = () => document.querySelector('aside:not([inert]) button[aria-label=關閉]').click(); }); await sleep(800);
  const st = () => N.evaluate(() => { const s = [...document.querySelectorAll('aside')], c = [...document.querySelectorAll('.ntFluid')], d = document.querySelector('[class^=_dock_]'), g = d && getComputedStyle(d), r = s[0] && s[0].getBoundingClientRect(); return { n: s.length, name: s[0] && s[0].getAttribute('aria-label'), op: s[0] && getComputedStyle(s[0]).opacity, clip: s[0] && getComputedStyle(s[0]).clipPath, hit: r && s[0].contains(document.elementFromPoint(r.x + r.width / 2, r.y + 30)), cv: c.map(x => x.width), nc: c.length, dock: g && [g.scale, g.visibility, g.opacity, d.style.transition], ai: document.documentElement.classList.contains('nq-ai') }; });
  const clean = s => s.cv.every(w => !w) && s.nc <= 2, up = s => s.n === 1 && s.op === '1' && s.clip === 'none' && s.hit && clean(s);
  const go = f => N.evaluate(f); let s;
  for (const t of ['筆', '螢光筆', '橡皮擦']) { await go(`__tool('${t}')`); await sleep(500); if (!(await st()).n) await go(`__tool('${t}')`); await sleep(1000); s = await st(); ok(t + ' 打開', up(s) && s.name === t, s); await go('__x()'); await sleep(900); s = await st(); ok(t + ' 收起', s.n === 0 && clean(s), s); }
  await go(`__tool('筆')`); await sleep(300); if (!(await st()).n) await go(`__tool('筆')`); await sleep(100); await go('__x()'); await sleep(1000); s = await st(); ok('打開到一半就按叉叉', s.n === 0 && clean(s), s);
  await go(`__tool('筆')`); await sleep(900); await go('__x()'); await sleep(120); await go(`__tool('筆')`); await sleep(1300); s = await st(); ok('收到一半又打開', up(s), s);
  await go(`__tool('螢光筆')`); await sleep(150); await go(`__tool('筆')`); await sleep(1300); s = await st(); ok('開著時換工具', s.n <= 1 && clean(s) && (!s.n || up(s)), s); if (s.n) { await go('__x()'); await sleep(900); }
  for (let i = 0; i < 9; i++) { await go(`__tool('筆')`); await sleep(40 + i * 25); } await sleep(1300); s = await st(); ok('筆連按 9 下', clean(s) && (s.n === 0 || up(s)), s); if (s.n) { await go('__x()'); await sleep(900); }
  const ai = () => go(`document.querySelector('#nqAI').click()`);
  await ai(); await sleep(1300); s = await st(); ok('對話列打開', s.ai && s.dock[0] === 'none' | s.dock[0] === '1' && s.dock[1] === 'visible' && s.dock[2] === '1' && !s.dock[3] && clean(s), s); await ai(); await sleep(1000); s = await st(); ok('對話列收起', !s.ai && s.dock[1] === 'hidden' && !s.dock[3] && clean(s), s);
  for (let i = 0; i < 8; i++) { await ai(); await sleep(50 + i * 30); } await sleep(1200); s = await st(); ok('圓鍵連按 8 下後是收起', !s.ai && s.dock[1] === 'hidden' && clean(s), s);
  for (let i = 0; i < 5; i++) { await ai(); await sleep(90); } await sleep(1300); s = await st(); ok('圓鍵連按 5 下後是打開', s.ai && s.dock[1] === 'visible' && s.dock[2] === '1' && clean(s), s); await ai(); await sleep(900);
  for (const side of ['left', 'right', 'bottom', 'top']) { const y = await N.evaluate(v => { const b = window.__hnqSet; if (!b) return 0; b.set(o => ({ ...o, toolbar: { ...o.toolbar, side: v } })); return 1; }, side); if (!y) break; await sleep(900); await go(`__tool('筆')`); await sleep(1100); s = await st(); ok('工具列在 ' + side, up(s), s); await go('__x()'); await sleep(900); }
  ok('頁面沒有錯誤', !a.errs.length, a.errs); console.log(bad ? bad + ' 項沒過' : '全部通過'); await a.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(1); });
