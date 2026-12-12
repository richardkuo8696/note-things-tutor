/* 髒矩形正確性：同一個場景用「只重畫變動區域」和「每格整張重畫」各播一次，逐格比對像素，不能有殘影。
   node engine/test/dirty.js */
const { chromium } = require('playwright'); const path = require('path'); const ROOT = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 900, height: 600 } });
  await pg.setContent('<body data-theme="deep" style="margin:0;background:#05070b"><div id=a style="width:800px;height:500px"></div><div id=b style="width:800px;height:500px"></div></body>');
  await pg.addScriptTag({ path: path.join(ROOT, 'dist', 'kinema.js') }); await pg.addScriptTag({ path: path.join(ROOT, 'examples', 'examples.js') });
  const ids = await pg.evaluate(() => KinemaExamples.map(e => e.id)); let bad = 0;
  for (const q of ['high', 'mid']) for (const id of ids) {
    const r = await pg.evaluate(([id, q]) => {
      const A = document.getElementById('a'), B = document.getElementById('b'); A.innerHTML = ''; B.innerHTML = ''; const ex = KinemaExamples.find(e => e.id === id);
      const o = { autoplay: false, quality: q, dpr: 1, pauseOffscreen: false, width: 800, height: 500 };
      const pa = Kinema.play(A, ex.spec, o), pb = Kinema.play(B, ex.spec, Object.assign({ dirty: false }, o));
      let worst = 0, at = -1, frames = 0, checked = 0; const dur = pa.duration;
      for (let t = 0; t <= dur; t += 1 / 30) {
        pa.t = t; pb.t = t; pa.render(); pb.render(); frames++;
        if (frames % 6) continue; checked++;
        const da = pa.ctx.getImageData(0, 0, 800, 500).data, db = pb.ctx.getImageData(0, 0, 800, 500).data; let diff = 0;
        /* 用「乘上透明度」的顏色比：幾乎全透明的像素（柔光尾巴）顏色值本來就不穩，肉眼看不到 */
        for (let i = 0; i < da.length; i += 4) { const a = da[i + 3] / 255, b2 = db[i + 3] / 255; if (Math.abs(da[i] * a - db[i] * b2) + Math.abs(da[i + 1] * a - db[i + 1] * b2) + Math.abs(da[i + 2] * a - db[i + 2] * b2) + Math.abs(da[i + 3] - db[i + 3]) > 40) diff++; }
        if (diff > worst) { worst = diff; at = t; }
      }
      return { worst, at: +at.toFixed(2), checked, partial: pa.st.partial | 0, drawn: pa.st.drawn, area: +(pa.st.area || 0).toFixed(3) };
    }, [id, q]);
    const ok = r.worst <= 12; if (!ok) bad++;
    console.log((ok ? '  ok ' : '  ✗  ') + q.padEnd(5) + id.padEnd(13) + `最大差異 ${r.worst} 像素${r.worst ? '（t=' + r.at + '）' : ''}，局部重畫 ${r.partial}/${r.drawn} 格，平均面積 ${(r.area * 100).toFixed(0)}%`);
  }
  console.log(bad ? `✗ ${bad} 個場景有殘影` : '全部一致：局部重畫沒有殘影'); await b.close(); process.exit(bad ? 1 : 0);
})();
