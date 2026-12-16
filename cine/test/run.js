// 用法：node run.js out目錄 model "問題1" ["追問2"...]
const { chromium } = require('playwright'); const fs = require('fs');
const [out, model, ...qs] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost,api.anthropic.com' } });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true, serviceWorkers: 'block' });
  await ctx.addInitScript(([k, m]) => { localStorage.setItem('ntut_claude_key', k); localStorage.setItem('cine_model3', m); localStorage.setItem('cine_mute', '1'); }, [process.env.ANTHROPIC_API_KEY, model]);
  await ctx.route(/elevenlabs/, r => r.abort());
  await ctx.route(/hanzi-writer-data/, async r => { const fs2 = require('fs'), ch = decodeURIComponent(r.request().url().split('/').pop()); const f = '/tmp/hz/package/' + ch; if (fs2.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fs2.readFileSync(f) }); else r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(); const cons = [];
  p.on('console', m => cons.push(m.type() + ' ' + m.text())); p.on('pageerror', e => cons.push('PAGEERR ' + e.message));
  await p.goto('http://127.0.0.1:8800/cine/index.html?nosw=1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  let shot = 0; const stats = []; const t0 = Date.now();
  const snap = async (tag) => { const f = `${out}/${String(++shot).padStart(2, '0')}-${tag}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 70 }); return f; };
  for (let qi = 0; qi < qs.length; qi++) {
    await p.evaluate(q => window.cineAsk(q), qs[qi]);
    // 每 4 秒拍一張，直到寫完且所有段落播完（或 150 秒上限）
    const start = Date.now(); let lastBi = -2;
    if (qi === 0) for (let k = 0; k < 14; k++) { await p.waitForTimeout(400); await snap('intro' + k); }
    while (Date.now() - start < 150000) {
      await p.waitForTimeout(4000);
      const st = await p.evaluate(() => { const c = window.cine; return { busy: document.body.classList.contains('busy'), bi: c.bi, n: c.beats.length, ended: !!c._ended }; });
      if (!st.stat0 && st.bi >= 0) {}
      if (st.bi !== lastBi) { lastBi = st.bi; await snap(`q${qi + 1}-b${st.bi}`); }
      stats.push(qi + ':' + (await p.evaluate(() => document.querySelector('#stat').textContent)));
      if (!st.busy && st.n && (st.ended || st.bi >= st.n - 1)) { await p.waitForTimeout(6000); await snap(`q${qi + 1}-end`); break; }
    }
    await p.waitForTimeout(qi === qs.length - 1 ? 9000 : 3000); // 等看圖檢查
  }
  await snap('final');
  const info = await p.evaluate(() => ({ raw: window.cineRaw, stat: document.querySelector('#stat').textContent, usage: window.cineUsage, issues: window.cine.issues, log: document.querySelector('#log') ? document.querySelector('#log').textContent : '' }));
  fs.writeFileSync(out + '/info.json', JSON.stringify(info, null, 1)); fs.writeFileSync(out + '/stats.txt', stats.join('\n')); fs.writeFileSync(out + '/console.txt', cons.join('\n'));
  console.log('usd', info.usage.usd.toFixed(4), 'issues', info.issues.length, 'secs', ((Date.now() - t0) / 1000).toFixed(0));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
