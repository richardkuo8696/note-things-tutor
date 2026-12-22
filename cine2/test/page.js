/* node cine2/test/page.js 輸出前綴 分鏡.json [寬 高 深色 dpr]：在真的頁面播一段分鏡，每格拍一張 */
const { chromium } = require('playwright'), fs = require('fs'), { serve, args } = require('./shot.js');
(async () => { const [out, file, W = 1280, H = 800, dk = 0, dpr = 1] = process.argv.slice(2); const srv = await serve(), port = srv.address().port, close = () => srv.close(); const b = await chromium.launch({ args }); const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: +dpr }); p.on('pageerror', e => console.log('頁面錯誤', e.message)); p.on('console', m => { if (/error/.test(m.type()) || /\[3D|\[2D|出錯/.test(m.text())) console.log(m.text()); });
  await p.addInitScript(() => localStorage.setItem('nt_srv_sess', JSON.stringify({ token: 'local-test', exp: Date.now() + 9e8 })));
  await p.goto(`http://127.0.0.1:${port}/cine2/index.html?nosw&mute&manual&dk=${dk}`); await p.waitForFunction(() => window.C3); 
  if (file === 'home') { await p.waitForTimeout(500); await p.screenshot({ path: out + '.jpg', quality: 88 }); } else { const spec = JSON.parse(fs.readFileSync(file, 'utf8')); await p.evaluate(async s => { await C3.play(s); C3.P.tok++; C3.P.first = 0; }, spec);
    for (let i = 0; i < spec.frames.length; i++) { await p.evaluate(async i => { C3.apply(i); C3.stage.advance(3, 12); }, i); await p.waitForTimeout(i ? 2600 : 4200); await p.screenshot({ path: `${out}${i}.jpg`, quality: 88 }); } }
  await b.close(); close(); })();
