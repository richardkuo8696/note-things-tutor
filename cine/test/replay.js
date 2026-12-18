// 免費重播：node replay.js spec.json out [秒數間隔]  — 不呼叫模型，直接把 JSON 餵給引擎，逐段截圖
const { chromium } = require('playwright'); const fs = require('fs');
const [specf, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const spec = JSON.parse(fs.readFileSync(specf, 'utf8'));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost,api.anthropic.com' } });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { localStorage.setItem('ntut_claude_key', 'x'); localStorage.setItem('cine_mute', '1'); localStorage.setItem('cine_look_check', '0'); });
  await ctx.route(/hanzi-writer-data/, async r => { const fs2 = require('fs'), ch = decodeURIComponent(r.request().url().split('/').pop()); const f = '/tmp/hz/package/' + ch; if (fs2.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fs2.readFileSync(f) }); else r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); const cons = []; p.on('pageerror', e => cons.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') cons.push(m.text()); });
  await p.goto((process.env.CINE_URL || 'http://127.0.0.1:8800') + '/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  await p.evaluate((spec) => { const c = window.cine; document.body.classList.add('in3d'); c.gate = () => true; c.onBeat = () => null; cancelAnimationFrame(c._raf); c.running = false; c.opts.manual = true;
    if (!window.__noDescend) c.descend(9); c.load(spec, { patch: false, partial: false }); c.markFinal(); }, spec);
  await p.waitForFunction(() => [...cine.objs.values()].every(o => o.kind !== 'asset' || o._ready), null, { timeout: 8000 }).catch(() => {});   // 素材在真實時間載入，先等到齊（重播是快轉，不等會量到空殼）
  const step = (s) => p.evaluate((s) => { cine.advance(s, 20); return { bi: cine.bi, n: cine.beats.length, e: !!cine._ended, t: cine.time }; }, s);
  let last = -2, k = 0;
  if (process.env.INTRO) for (let i = 0; i < 10; i++) { await p.screenshot({ path: `${out}/intro-${i}.jpg`, type: 'jpeg', quality: 70 }); await step(0.9); }
  for (let i = 0; i < 400; i++) { const st = await step(0.25);
    if (st.bi !== last) { last = st.bi; k = 0; }
    if (k === 6 || k === 16) { await p.screenshot({ path: `${out}/b${st.bi}-${(st.t).toFixed(1)}.jpg`, type: 'jpeg', quality: 70 });
      if (process.env.DBG) console.log('b' + st.bi, JSON.stringify(await p.evaluate((D2) => ({ cam: cine.camera.position.toArray().map(v => +v.toFixed(2)), look: cine._lastCamK && cine._lastCamK.look, layout: cine.layout, fit: cine._fit ? { r: +(cine._fit.ratio||0).toFixed(2), d: cine._fit.target ? +cine._fit.target.dist.toFixed(2) : null, ids: cine._fit.ids, lay: cine._fit.layout } : null, boards: [...cine.objs.values()].filter(o => o.board).map(o => [o.id, +o.opacity.toFixed(2), o.layerOf || '', o.camFade == null ? 1 : +o.camFade.toFixed(2), o.root.position.toArray().map(v => +v.toFixed(2))]), solids: D2 ? [...cine.objs.values()].filter(o => !o.board && o.root.visible && o.opacity > 0.05).map(o => { const b = cine._box(o); return [o.id, b.getCenter(new o.root.position.constructor()).toArray().map(v => +v.toFixed(2)), b.getSize(new o.root.position.constructor()).toArray().map(v => +v.toFixed(2))]; }) : undefined }), process.env.DBG === '2'))); }
    k++; if (st.e) break; }
  await step(2);
 await p.screenshot({ path: `${out}/end.jpg`, type: 'jpeg', quality: 70 });
  const dbg = await p.evaluate(() => ({ issues: cine.issues, objs: [...cine.objs.values()].map(o => ({ id: o.id, kind: o.kind, vis: o.root.visible, op: o.opacity, mass: o.mass, arrowVis: o.arrow ? o.arrow.visible : undefined })) }));
  fs.writeFileSync(out + '/dbg.json', JSON.stringify({ dbg, cons }, null, 1)); console.log(JSON.stringify(dbg.issues), cons.slice(0, 5));
  await b.close();
})();
