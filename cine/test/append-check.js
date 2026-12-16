// 看板追加不重複：node append-check.js 第一輪.json 追問.json（追問用 append，邊寫邊畫重複套用 5 次，數項目數）
const { chromium } = require('playwright'); const fs = require('fs');
const s0 = JSON.parse(fs.readFileSync(process.argv[2],'utf8')), s1 = JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'], proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } });
  const ctx = await b.newContext({ serviceWorkers: 'block' }); await ctx.addInitScript(() => { localStorage.setItem('ntut_claude_key', 'x'); localStorage.setItem('cine_mute', '1'); });
  const p = await ctx.newPage(); await p.goto('http://127.0.0.1:8800/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  const r = await p.evaluate(([s0, s1]) => { const c = window.cine; c.gate = () => true; c.onBeat = () => null; cancelAnimationFrame(c._raf); c.opts.manual = true;
    c.load(s0, { patch: false, partial: false }); c.markFinal(); c.advance(30, 20);
    for (let k = 0; k < 4; k++) c.load(s1, { patch: true, partial: true }); c.load(s1, { patch: true, partial: false });
    const Z = c._zoneOf(c.zone); return Z.specs.get('bd').items.length + ' base ' + s0.beats.flatMap(b=>b.objs||[]).concat(s0.objs||[]).filter(o=>o.id==='bd').map(o=>o.items.length); }, [s0, s1]);
  console.log(r); await b.close(); })();
