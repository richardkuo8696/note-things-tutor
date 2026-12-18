// 分鏡引擎 v2「即時版」真 Sonnet 實測
// 用法：node run-v2.js [題目檔] [題號...]      例：node run-v2.js questions-n201.json n201 n202
// 金鑰從環境變數 ANTHROPIC_API_KEY 讀，不會寫進任何檔案。
// 每題用真瀏覽器、真時鐘跑跟試玩網頁一模一樣的流程（web/index.html）：
//   第 1 段 Sonnet effort low 串流邊寫邊播 → 背景 effort low 看圖檢查，只換還沒播的格
//   第 2、3 段在前一段播放時 effort high 寫＋effort medium 看圖檢查
// 記錄：第一格秒數、每段是無縫接上還是等了幾秒、學生實際看到的每一格截圖與旁白、花費。
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');

const KEY = process.env.ANTHROPIC_API_KEY;
const BASE = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
const MODEL = process.env.SB_MODEL || 'claude-sonnet-5-5';
const HEADED = !!process.env.HEADED;
const LIMIT_S = +(process.env.LIMIT_S || 600);           // 每題最多跑幾秒
const PRICE = { 'claude-sonnet-5-5': [2, 10, 2.5, 0.1], 'claude-haiku-5-5': [0.1, 0.5, 0.125, 0.01], 'claude-opus-5-5': [4, 20, 5, 0.2] };
if (!KEY) { console.error('請先設定環境變數 ANTHROPIC_API_KEY'); process.exit(1); }

const qfile = process.argv[2] || 'questions-n201.json', ids = process.argv.slice(3);
const QS = JSON.parse(fs.readFileSync(path.join(__dirname, qfile), 'utf8')).filter(q => !ids.length || ids.includes(q.id));
const OUT = path.join(__dirname, 'out-v2');

// 簡單靜態伺服器（不用另外裝東西）
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
function serve(root) {
  return new Promise(r => { const s = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  }); s.listen(0, '127.0.0.1', () => r(s)); });
}

async function callClaude(input, effort, imgs, onText) {
  const content = [{ type: 'text', text: input }];
  (imgs || []).forEach(d => content.push({ type: 'image', source: { type: 'base64', media_type: d.type, data: d.data } }));
  const body = { model: MODEL, max_tokens: 16000, stream: true, output_config: { effort: effort || 'high' }, messages: [{ role: 'user', content }] };
  let r, tries = 0;
  for (;;) {
    r = await fetch(BASE + '/v1/messages', { method: 'POST', headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 200) break;
    const t = await r.text();
    if ((r.status === 429 || r.status >= 500) && tries++ < 4) { await new Promise(s => setTimeout(s, 3000 * tries)); continue; }
    throw new Error('API ' + r.status + ' ' + t.slice(0, 300));
  }
  let txt = '', buf = '', usage = {}; const dec = new TextDecoder();
  for await (const ch of r.body) {
    buf += dec.decode(ch, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const ln = buf.slice(0, i); buf = buf.slice(i + 1); if (!ln.startsWith('data:')) continue;
      let o; try { o = JSON.parse(ln.slice(5)); } catch (e) { continue; }
      if (o.type === 'message_start') Object.assign(usage, o.message.usage || {});
      else if (o.type === 'message_delta') Object.assign(usage, o.usage || {});
      else if (o.delta && o.delta.type === 'text_delta') { txt += o.delta.text; onText && onText(txt); }
    }
  }
  const p = PRICE[MODEL] || PRICE['claude-sonnet-5-5'];
  const cost = ((usage.input_tokens || 0) * p[0] + (usage.output_tokens || 0) * p[1] + (usage.cache_creation_input_tokens || 0) * p[2] + (usage.cache_read_input_tokens || 0) * p[3]) / 1e6;
  return { txt, usage, cost };
}

async function runOne(browser, url, q) {
  const dir = path.join(OUT, q.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 1400 } }); const p = await ctx.newPage();
  const errs = [], calls = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  const main = () => p.mainFrame();
  await p.exposeFunction('__real', async (id, input, effort, imgs) => {
    const t0 = Date.now();
    const r = await callClaude(input, effort, imgs, t => main().evaluate(([id, t]) => window.__push && window.__push(id, t), [id, t]).catch(() => {}));
    calls.push({ effort, imgs: (imgs || []).length, sec: (Date.now() - t0) / 1000, usage: r.usage, cost: r.cost, kind: /內容檢查/.test(input.slice(0, 60)) ? 'check' : 'author' });
    return r.txt;
  });
  // 用真 API 取代 claude.ai 的 sample 能力（網頁本身一字不改）
  await p.addInitScript(() => {
    if (!window.__real) return; let n = 0; const cbs = {};
    window.__push = (id, t) => { cbs[id] && cbs[id]({ text: t }); };
    const toB64 = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r({ type: b.type || 'image/png', data: fr.result.split(',')[1] }); fr.readAsDataURL(b); });
    const s = async (inp, o) => { const id = ++n; cbs[id] = o.onText; const imgs = o.images ? await Promise.all(o.images.map(toB64)) : []; return { text: await window.__real(id, inp, o.effort, imgs) }; };
    s.limits = async () => ({ images: true }); window.claude = { use: async k => k === 'sample' ? s : null };
  });
  await p.goto(url); await main().waitForFunction(() => !document.getElementById('go').disabled, null, { timeout: 60000 });
  const engEl = await p.$('#eng'); const eng = await engEl.contentFrame();
  await p.fill('#q', q.q); const T0 = Date.now(); await p.click('#go');

  // 每 0.3 秒看一次：某格快播完（剩不到 0.7 秒）就截圖＝學生在那格最後看到的畫面
  const shots = {}; let done = false, status = '';
  while (!done && Date.now() - T0 < LIMIT_S * 1000) {
    await p.waitForTimeout(300);
    const st = await p.evaluate(() => ({ big: document.getElementById('big').textContent })).catch(() => null);
    const cur = await p.evaluate(() => Math.max(0, [...document.querySelectorAll('.seg')].findIndex(x => x.classList.contains('on')))).catch(() => 0);
    const e = await eng.evaluate(() => window.SB && SB.frames && SB.frames.length ? { fi: SB.fi, t: SB.time, end: (SB.frames[SB.fi] || {})._end, say: (SB.frames[SB.fi] || {}).say, n: SB.frames.length, done: SB.done } : null).catch(() => null);
    if (e && e.fi >= 0 && e.end && e.t >= e.end - 0.7) {
      const key = cur + '_' + e.fi;
      if (!shots[key]) { const f = `s${cur + 1}_f${String(e.fi).padStart(2, '0')}.jpg`; await engEl.screenshot({ path: path.join(dir, f), type: 'jpeg', quality: 80 }); shots[key] = { seg: cur + 1, frame: e.fi, file: f, say: e.say, at: (Date.now() - T0) / 1000 }; }
    }
    status = st ? st.big : status;
    if (/整堂課播完|出錯/.test(status)) done = true;
    const rows = await p.evaluate(() => [...document.querySelectorAll('.seg')].map(x => x.innerText)).catch(() => []);
    if (rows.some(r => /出錯/.test(r)) && /還在準備|出錯/.test(status)) { status = '出錯'; done = true; }
  }
  const logTxt = await p.evaluate(() => document.getElementById('log').innerText).catch(() => '');
  const segs = await p.evaluate(() => [...document.querySelectorAll('.seg')].map(x => x.innerText.replace(/\n/g, ' '))).catch(() => []);
  const tm = segs.map(s => (s.match(/(第一格 [\d.]+ 秒|無縫接上|等了 [\d.]+ 秒)\s*$/) || [])[1] || '');
  const plan = segs.map(s => s.replace(/^第 \d 段\s*/, '').split('｜')[0]);
  const res = {
    id: q.id, area: q.area, q: q.q, finished: /整堂課播完/.test(status), status, total_sec: (Date.now() - T0) / 1000,
    first_frame_sec: parseFloat(((tm[0] || '').match(/[\d.]+/) || [])[0]) || null,
    seg_join: tm.slice(1), plan, seg_rows: segs,
    frames: Object.values(shots).sort((a, b) => a.at - b.at),
    calls, cost_usd: +calls.reduce((a, c) => a + c.cost, 0).toFixed(4), page_errors: errs.slice(0, 10)
  };
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(res, null, 1));
  fs.writeFileSync(path.join(dir, 'log.txt'), logTxt + '\n\n' + segs.join('\n'));
  console.log(`${q.id} ${res.finished ? '播完' : '沒播完：' + status} 第一格 ${res.first_frame_sec}s 接段 [${res.seg_join.join(' / ')}] 共 ${res.frames.length} 格 US$${res.cost_usd}`);
  await ctx.close(); return res;
}

(async () => {
  const srv = await serve(path.join(__dirname, 'web')); const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch({ headless: !HEADED });
  const all = [];
  for (const q of QS) { try { all.push(await runOne(browser, url, q)); } catch (e) { console.log(q.id, '錯誤', e.message); all.push({ id: q.id, error: e.message }); } }
  await browser.close(); srv.close();
  const ok = all.filter(r => r.first_frame_sec);
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const waits = ok.flatMap(r => r.seg_join || []);
  console.log('\n=== 摘要 ===');
  console.log('題數', all.length, '播完', all.filter(r => r.finished).length);
  console.log('第一格秒數 中位', med(ok.map(r => r.first_frame_sec)), '最慢', Math.max(...ok.map(r => r.first_frame_sec)));
  console.log('接段', waits.filter(w => /無縫/.test(w)).length, '次無縫 /', waits.length, '次；有等的：', waits.filter(w => /等了/.test(w)).join('、') || '無');
  console.log('總花費 US$', all.reduce((a, r) => a + (r.cost_usd || 0), 0).toFixed(3));
  fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(all.map(r => ({ id: r.id, finished: r.finished, first: r.first_frame_sec, join: r.seg_join, frames: (r.frames || []).length, cost: r.cost_usd, error: r.error })), null, 1));
  console.log('下一步：node judge.js 評每一段有沒有一次過');
})();
