// 真的用觸控點下去，量每個動作後 0.9 秒內主執行緒最長一格（CPU 慢 4 倍）。APP_ROOT=另一個資料夾 可以量舊版；新舊要交錯量至少三輪
const { open, sleep } = require('./h');
(async () => {
  const a = await open({ touch: true }), T = a.pg.mainFrame(), fr = re => a.pg.frames().find(f => re.test(f.url()) && !/engine/.test(f.url())), out = {};
  const c = await a.ctx.newCDPSession(a.pg); await c.send('Emulation.setCPUThrottlingRate', { rate: +process.env.RATE || 4 }); await sleep(8000);
  const tap = async (n, f, s) => {
    const o = f === T ? { x: 0, y: 0 } : await (await f.frameElement()).boundingBox();
    const p = await f.evaluate(s => { const e = [...document.querySelectorAll('button,[role=button],[role=menuitem]')].filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.offsetWidth).find(e => (e.ariaLabel || '').startsWith(s) || e.textContent.trim().startsWith(s)); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, s); if (!p) { out[n] = '找不到'; return; }
    await T.evaluate(() => { window.__g = []; let l = performance.now(); const t0 = l, q = () => { const n = performance.now(); __g.push(n - l); l = n; if (n - t0 < 1100) requestAnimationFrame(q); }; requestAnimationFrame(q); }); await sleep(60);
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: o.x + p[0], y: o.y + p[1] }] }); await sleep(60); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(1300);
    out[n] = Math.round(Math.max(...(await T.evaluate(() => __g)))); await sleep(400);
  };
  const L = fr(/app-learn/); await tap('更多', L, '更多'); await tap('設定', L, '設定'); await tap('設定分頁', L, '學習檔案'); await tap('關閉', L, '關閉'); await tap('筆記', T, '筆記'); await sleep(2500);
  const N = fr(/app-notes/); await tap('螢光筆', N, '螢光筆'); await tap('橡皮擦', N, '橡皮擦'); await tap('更多工具', N, '更多工具'); await tap('紙張', N, '紙張'); await tap('關紙張', N, '關閉'); await tap('回學習', T, '學習'); await tap('並排', T, '並排筆記');
  console.log(JSON.stringify(out), a.errs.length); await a.close(); process.exit();
})();
