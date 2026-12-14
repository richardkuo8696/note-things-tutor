/* 平板模式效能實測：node engine/test/perf.js [cpu降速倍數=4]
   模擬 Galaxy Tab（1280×800、dpr 2、觸控），用 CDP 把 CPU 降速，實際用 requestAnimationFrame 播完每個範例，
   量每一格的間隔。卡頓＝單格超過 33ms（掉到 30fps 以下）。開場前兩格是建立場景（排版），另外列在「建立」欄，不算在播放裡。沒有真的 GPU：無頭 Chromium 是軟體繪圖，數字偏保守。 */
const { chromium } = require('playwright'); const path = require('path');
const ROOT = path.join(__dirname, '..'), RATE = +process.argv[2] || 4, QUAL = process.argv[3] || 'auto', THREE = process.argv[4] === 'three';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); const cdp = await ctx.newCDPSession(pg);
  await pg.setContent('<body data-theme="deep" style="margin:0;background:#05070b"><div id=s style="width:1280px;height:800px"></div></body>');
  await pg.addScriptTag({ path: path.join(ROOT, 'dist', 'kinema.js') }); await pg.addScriptTag({ path: path.join(ROOT, 'examples', 'examples.js') }); if (THREE) await pg.addScriptTag({ path: path.join(ROOT, 'vendor', 'three.min.js') });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  const ids = await pg.evaluate(T => KinemaExamples.filter(e => !T || e.subject === '3d').map(e => e.id), THREE);
  console.log(`平板模式 1280×800 dpr2，CPU 降速 ${RATE} 倍，畫質 ${QUAL}${THREE ? '，3D 用 Three.js（軟體 WebGL）' : ''}`); console.log('範例          平均fps  p95(ms)  最慢(ms)  >33ms格數/總格  建立(ms)  結束畫質');
  let worst = 0, janky = 0, total = 0;
  for (const id of ids) {
    const r = await pg.evaluate(([id, QUAL]) => new Promise(res => {
      const host = document.getElementById('s'); host.innerHTML = ''; const ex = KinemaExamples.find(e => e.id === id);
      const t0 = performance.now(); const p = Kinema.play(host, ex.spec, { autoplay: false, quality: QUAL, pauseOffscreen: false }); const build = performance.now() - t0;
      p.speed = 1; const dts = []; let last = 0; const end = Math.min(p.duration, 12);
      let fi = 0; const tick = now => { if (last && fi++ >= 2) dts.push(now - last); last = now; if (p.t >= end - 0.02 || !p.playing) { p.pause(); dts.sort((a, b) => a - b); const n = dts.length; res({ n, avg: 1000 / (dts.reduce((a, b) => a + b, 0) / n), p95: dts[Math.floor(n * 0.95)], max: dts[n - 1], jank: dts.filter(d => d > 33.4).length, build, tier: p.tier }); return; } requestAnimationFrame(tick); };
      p.play(); requestAnimationFrame(tick);
    }), [id, QUAL]);
    worst = Math.max(worst, r.max); janky += r.jank; total += r.n;
    console.log(id.padEnd(13), r.avg.toFixed(1).padStart(6), r.p95.toFixed(1).padStart(8), r.max.toFixed(1).padStart(9), (r.jank + '/' + r.n).padStart(14), r.build.toFixed(0).padStart(9), '  ' + r.tier);
  }
  console.log(`合計：${total} 格，其中 ${janky} 格超過 33ms（${(janky / total * 100).toFixed(2)}%），最慢一格 ${worst.toFixed(1)}ms`);
  await b.close();
})();
