// 翻頁、捲動、縮放後馬上寫字：字要馬上看得到；復原後要馬上不見。捲動時蓋在上面的快取圖層不可以留著擋住紙。
// node app/test/writeafter.js（約 60 秒；APP_ROOT=資料夾 測別的版本；W=820 H=1180 DPR=2 換直向；CPU=4 放慢）
const { open, sleep } = require('./h');
(async () => {
  const w = +process.env.W || 1180, h = +process.env.H || 820, a = await open({ w, h, touch: true });
  await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N();
  await N.evaluate(() => { __hnqUI.set(s => ({ ...s, tool: 'pen', panel: null })); const e = __hnqEditor(); while (e.doc.pages.length < 4) e.addPage(); e.goToPage(1); }); await sleep(1800);
  const c = await a.pg.context().newCDPSession(a.pg); if (process.env.CPU) await c.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
  const T = (type, P) => c.send('Input.dispatchTouchEvent', { type, touchPoints: P.map((p, i) => ({ x: p[0], y: p[1], id: i + 1, radiusX: 9, radiusY: 9 })) });
  const X = w * .4 | 0, Y = h * .5 | 0; let bad = 0; const ok = (n, v, x) => { v || bad++; console.log(v ? '過' : '不過', n, x ?? ''); };
  const pen = async () => { const E = (type, x, y, buttons) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, pointerType: 'pen' }); await E('mousePressed', X, Y, 1); for (let i = 1; i <= 4; i++) await E('mouseMoved', X + i * 30, Y + i * 9, 1); await E('mouseReleased', X + 120, Y + 36, 0); };   // 很快的一小筆：捲動剛停、快取圖層還蓋著的時候就寫完
  /* 真的看螢幕：寫字那一塊有多少深色的點 */
  const dark = async () => { const b = await a.pg.screenshot({ clip: { x: X - 10, y: Y - 10, width: 150, height: 60 } }); return a.pg.evaluate(async ([s, dk]) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) { const v = d[k] + d[k + 1] + d[k + 2]; if (dk ? v > 330 : v < 330) n++; } return n; }, [b.toString('base64'), /chalk|midnight/.test(process.env.LOOK || '')]); };   // 深色的紙（黑板、深夜藍）上寫的是淺色
  const count = () => N.evaluate(() => __hnqEditor().doc.pages.reduce((n, p) => n + p.strokes.length, 0));
  const how = {
    新增頁面: async () => { const p = await N.evaluate(() => { const r = [...document.querySelectorAll('button')].find(b => /^新增頁面/.test(b.getAttribute('aria-label') || '') && b.offsetWidth).getBoundingClientRect(), f = frameElement.getBoundingClientRect(); return [f.left + r.left + r.width / 2, f.top + r.top + r.height / 2]; }); await a.pg.touchscreen.tap(...p); },
    '手指捲動': async () => { await T('touchStart', [[X + 200, Y + 60]]); for (let i = 1; i <= 8; i++) { await T('touchMove', [[X + 200, Y + 60 - i * 6]]); await sleep(12); } await T('touchEnd', []); },
    '兩指縮放': async () => { const d = i => [[X + 200, Y - 60 - i * 3], [X + 220, Y + 60 + i * 3]]; await T('touchStart', d(0)); for (let i = 1; i <= 8; i++) { await T('touchMove', d(i)); await sleep(12); } await T('touchEnd', []); },
    '翻到下一頁': async () => { await N.evaluate(() => { const e = __hnqEditor(); e.goToPage(e.pageIndex > 1 ? 1 : 2); }); },
  };
  for (const n in how) for (const gap of [0, 60, 300, 700]) {
    await N.evaluate(() => { const e = __hnqEditor(); e.goToPage(1); e.cam = { ...e.cam, scale: 1.4 }; e.cameraChanged(); }); await sleep(1500);
    await how[n](); await sleep(gap); const b0 = await count(), d0 = await dark(); await pen(); await sleep(120); const d1 = await dark(); await sleep(900); const d2 = await dark(), b1 = await count();
    await N.evaluate(() => __hnqEditor().undo()); await sleep(500); const d3 = await dark();
    ok(`${n}後 ${gap} 毫秒寫字`, b1 === b0 + 1 && d1 > d0 + 60 && d2 > d0 + 60 && d3 < d2 - 60, `筆數 ${b0}→${b1}，深色點 前 ${d0} 寫完 ${d1} 一秒後 ${d2} 復原 ${d3}`);
  }
  console.log(a.errs); await a.close(); console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
