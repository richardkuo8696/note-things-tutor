const { chromium } = require('playwright'); const fs = require('fs');
const [specf, out, times] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true }); const spec = JSON.parse(fs.readFileSync(specf, 'utf8'));
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { localStorage.setItem('ntut_claude_key', 'x'); localStorage.setItem('cine_mute', '1'); localStorage.setItem('cine_look_check', '0'); });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8800/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  await p.evaluate((spec) => { const c = window.cine; document.body.classList.add('in3d'); c.gate = () => true; c.onBeat = () => null; cancelAnimationFrame(c._raf); c.running = false; c.opts.manual = true; c.descend(9); c.load(spec, { patch: false, partial: false }); c.markFinal(); }, spec);
  let t = 0; for (const T of times.split(',').map(Number)) { await p.evaluate(d => cine.advance(d, 20), T - t); t = T; await p.screenshot({ path: `${out}/t${T}.jpg`, type: 'jpeg', quality: 70 }); }
  await b.close(); })();
