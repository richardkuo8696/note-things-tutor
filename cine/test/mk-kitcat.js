const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] }); const ctx = await b.newContext({ serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto((process.env.CINE_URL || 'http://127.0.0.1:8800') + '/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  const r = await p.evaluate(async () => { const K = await import('./cine-kit.js'); const names = Object.keys(K.KIT || {}); const out = [];
    for (const n of names) { try { const s = await cine.inspect(n, {}); delete s.img; s.p = K.KIT[n].p || ''; out.push(s); } catch (e) { out.push({ find: n, error: e.message }); } } return out; });
  const lines = r.filter(x => x.found !== false && !x.error).map(x => { const parts = x.parts ? Object.entries(x.parts).map(([k, v]) => k + JSON.stringify(v)).join(' ') : ''; return '- ' + x.find.replace(/_/g, ' ') + '（' + (x.name || '') + '）' + JSON.stringify(x.size_cm) + 'cm 長軸' + x.long_axis + (parts ? ' 部位 ' + parts : '') + (x.note ? '：' + x.note : '') + (x.p ? '；參數直接寫在物件上 ' + x.p : ''); });
  const js = '/* 由 cine/test/mk-kitcat.js 產生（改了 cine-kit.js 就重跑：開本機伺服器後 node cine/test/mk-kitcat.js）。內建物件的說明書直接放進系統提示（會被快取），模型不用為這些東西呼叫 look_up。 */\nexport const KIT_CAT = ' + JSON.stringify(lines.join('\n')) + ';\n';
  fs.writeFileSync(require('path').join(__dirname, '..', 'cine-kitcat.js'), js); console.log(lines.length, js.length); await b.close(); })();
