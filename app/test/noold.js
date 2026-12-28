// 畫面上沒有切換新舊介面的入口；以前存過「關」的裝置自動回到最新介面（12/28 Richard）。node app/test/noold.js（約 30 秒）
const { open, sleep } = require('./h'); const BAD = /上一版|舊版|一條線介面|新版介面|原本的介面/;
(async () => {
  let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '不過', t, v ? '' : JSON.stringify(x)); };
  for (const phone of [0, 1]) {
    const n = phone ? '手機' : '平板', a = await open({ ...(phone ? { page: 'app-phone.html', w: 390, h: 844, mob: true } : { w: 1280, h: 800 }), quiet: 1, ls: { nt_line: '0', nt_ui2: '0' } }), pg = a.pg; await sleep(5000);
    const fr = pg.frames().filter(f => /app(-learn|-phone|-notes)?\.html/.test(f.url())), L = fr.find(f => /app-(learn|phone)/.test(f.url())) || pg.mainFrame();
    const r = await L.evaluate(() => [document.documentElement.classList.contains('ln'), document.body.classList.contains('ui2')]); ok(n + '：存過「關」也是最新介面', r[0] && r[1], r);
    for (const f of fr) { const t = await f.evaluate(re => { const o = []; for (const e of document.querySelectorAll('button,label,a,summary,small')) if (new RegExp(re).test(e.textContent) && !e.closest('script,style')) o.push(e.textContent.trim().slice(0, 40)); return o; }, BAD.source); ok(n + '：' + f.url().split('/').pop().split('?')[0] + ' 沒有切換新舊介面的項目', !t.length, t); }
    ok(n + '：老師聲音的選項還在', phone || await L.evaluate(() => !!document.querySelector('#lnOut input')) || await pg.evaluate(() => !!document.querySelector('#bAudio')));
    ok(n + '：沒有錯誤', !a.errs.length, a.errs); await pg.screenshot({ path: `/tmp/noold-${phone}.png` }); await a.close();
  }
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
