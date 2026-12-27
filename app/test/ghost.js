// 兩指縮放時，紙的外圍不可以留著上一個大小的舊畫面。真的送兩指觸控；放開後背後還在重畫時馬上再縮放最容易出現。
// node app/test/ghost.js（約 60 秒；APP_ROOT=資料夾 可以測別的版本；LOOK=midnight 換外觀；SHOT=檔名 存下第一張出錯的畫面；預設把 CPU 放慢 8 倍，照原速跑抓不到，CPU=1 是原速）
const { open, sleep } = require('./h');
(async () => {
  let bad = 0;
  for (const [name, w, h] of [['直向', 820, 1180], ['橫向', 1180, 820]]) {
    const a = await open({ w, h, ls: process.env.LOOK ? { nt_look: process.env.LOOK } : {} });
    await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N();
    const ai = await N.evaluate(() => {
      const E = window.__E = __hnqEditor(), pg = E.doc.pages[0], L = []; let sd = 7; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
      for (let k = 0; k < 700; k++) { const x = 40 + r() * 600, y = 40 + r() * 850, P = []; for (let i = 0; i < 60; i++) P.push({ x: x + i * 1.6, y: y + Math.sin(i / 4 + k) * 14, p: .5 }); L.push({ id: 'g' + k, pageId: pg.id, kind: 'pen', style: { width: 2.6, opacity: 1, thinning: .6, smoothing: .55, streamline: .4, color: '#1d1d1f', brush: 'fountain' }, points: P, createdAt: 1 }); }
      E.doc.commit({ kind: 'strokes', removed: [], added: L });
      /* 每一格都看（手指剛碰到、還沒動的那一格不算）：快速縮放用的圖層開著時，底下兩張畫布應該是空的 */
      const R = window.__R = { seen: 0, bad: 0, off: [], now: 0 };
      const look = () => { requestAnimationFrame(look); if (!E.__glOn || !E.__gl || E.__gl.style.display === 'none' || !(E.gestureCam)) return; R.seen++; const q = E.r, W = q.paper.width, H = q.paper.height, d = q.ictx.getImageData(0, (H * .3) | 0, W, 2).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; const p = q.pctx.getImageData(0, (H * .3) | 0, W, 1).data; let m = 0; for (let i = 4; i < p.length; i += 4) if (Math.abs(p[i] - p[0]) + Math.abs(p[i + 2] - p[2]) > 12) m++; if (!n && !m) R.now = 0; else if (++R.now > 1) { R.bad++; if (R.off.length < 3) R.off.push([n, m]); } }; look();
      return !!document.querySelector('[data-act=ai],#nqAi,.nqAi');
    });
    const c = await a.pg.context().newCDPSession(a.pg); await c.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.CPU || 8) });
    const T = (type, d) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: w / 2, y: h / 2 - d, id: 1, radiusX: 9, radiusY: 9 }, { x: w / 2 + 20, y: h / 2 + d, id: 2, radiusX: 9, radiusY: 9 }] });
    const pinch = async (from, to, n = 10) => { await T('touchStart', from); for (let i = 1; i <= n; i++) { await T('touchMove', from + (to - from) * i / n); await sleep(12); } };
    let shot = 0;
    for (const gap of [40, 120, 170, 185, 200, 220, 250, 300, 400]) for (const again of [1, 0]) {
      await pinch(90, 260); await T('touchEnd'); await sleep(gap); await pinch(260, again ? 60 : 120);
      if (!shot && process.env.SHOT && await N.evaluate(() => __R.now > 1)) { shot = 1; await a.pg.screenshot({ path: process.env.SHOT + '-' + name + '.png' }); }
      await T('touchEnd'); await sleep(gap);
    }
    await sleep(1500); const r = await N.evaluate(() => ({ ...__R, end: [__E.__glOn, __E.cam.scale] })), ok = r.seen > 60 && !r.bad && !a.errs.length; if (!ok) bad++;
    console.log((ok ? '過 ' : '沒過 ') + name + ' 縮放中看了 ' + r.seen + ' 格，留著舊畫面 ' + r.bad + ' 格', ok ? '' : JSON.stringify([r.off, a.errs.slice(0, 2)])); await a.close();
  }
  console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
