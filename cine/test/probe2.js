const { chromium } = require('playwright'); const fs = require('fs');
const [specf, T, expr] = process.argv.slice(2); const spec = JSON.parse(fs.readFileSync(specf, 'utf8'));
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { localStorage.setItem('ntut_claude_key', 'x'); localStorage.setItem('cine_mute', '1'); localStorage.setItem('cine_look_check', '0'); });
  await ctx.route(/hanzi-writer-data/, async r => { const fs2 = require('fs'), ch = decodeURIComponent(r.request().url().split('/').pop()); const f = '/tmp/hz/package/' + ch; if (fs2.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fs2.readFileSync(f) }); else r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8800/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  await p.evaluate((spec) => { const c = window.cine; document.body.classList.add('in3d'); c.gate = () => true; c.onBeat = () => null; cancelAnimationFrame(c._raf); c.running = false; c.opts.manual = true; c.descend(9); c.load(spec, { patch: false, partial: false }); c.markFinal(); }, spec);
  await p.waitForFunction(() => [...cine.objs.values()].every(o => o.kind !== 'asset' || o._ready), null, { timeout: 8000 }).catch(() => {});   // 素材在真實時間載入，先等到齊（重播是快轉，不等會量到空殼）
  await p.evaluate(d => cine.advance(d, 20), +T);
  console.log(await p.evaluate(e => { try { return JSON.stringify(eval(e)); } catch (x) { return 'ERR ' + x.message; } }, expr));
  await b.close(); })();
