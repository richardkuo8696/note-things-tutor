// 離線測試台：不連任何外部服務、不花 API 費用。真的打開 App，伺服器（qwen-relay）、千問語音、Claude 全部用假的回答。
// const {open}=require('./h'); const a=await open({page:'app.html',w:1280,h:800,dark:false}); … await a.close();
const http = require('http'), fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const ROOT = path.resolve(process.env.APP_ROOT || path.join(__dirname, '..', '..'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webmanifest': 'application/json', '.wasm': 'application/wasm' };
let srv = null;
function serve() {
  if (srv) return srv; const cache = new Map();
  return srv = new Promise(ok => { const s = http.createServer((q, r) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    try { let b = cache.get(p); if (!b) { b = fs.readFileSync(p); cache.set(p, b); } r.writeHead(200, { 'content-type': (MIME[path.extname(p)] || 'application/octet-stream') + (/html|javascript|css|json/.test(MIME[path.extname(p)] || '') ? '; charset=utf-8' : '') }); r.end(b); } catch (e) { r.writeHead(404); r.end(); }
  }); s.listen(+process.env.APP_PORT || 0, '127.0.0.1', () => { s.unref(); ok(s.address().port); }); });
}
const SB1 = { title: '導數是什麼', plans: [{ name: '從速度看導數', secs: ['車子開多快', '把時間縮短', '切線斜率', '導數的定義', '算一題'] }], pick: 1, vars: { t: 2 },
  frames: [{ say: '想像一台車，我們每隔一秒記下它走多遠。', show: { a: { kind: 'plot', fns: [{ y: 'x*x', label: '距離' }], x: [0, 4], y: [0, 16], xlabel: '時間 (s)', ylabel: '距離 (m)' } } },
    { say: '你看，同樣一秒，後面走的距離比前面多很多。', show: { b: { kind: 'steps', items: ['第 1 秒走了 1 公尺', '第 2 秒走了 3 公尺', '第 3 秒走了 5 公尺'] } } }], ask: '你覺得第 4 秒會走幾公尺？' };
const SB2 = { title: '把時間縮短', pick: 1, frames: [{ say: '沒錯，第四秒走了七公尺。', show: { c: { kind: 'bars', items: [1, 3, 5, 7].map((v, i) => ({ label: '第 ' + (i + 1) + ' 秒', v })) } } },
  { say: '把間隔縮得越短，平均速度就越接近那一瞬間的速度。', show: { d: { kind: 'formula', tex: "f'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}" } } }], ask: '間隔縮到零的時候，會得到什麼？' };
const ev = (t, d) => 'event: ' + t + '\ndata: ' + JSON.stringify(d) + '\n\n';
const sse = (text, stop) => { let s = ev('message_start', { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], usage: { input_tokens: 10, cache_read_input_tokens: 5000, output_tokens: 1 } } }) + ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
  for (let i = 0; i < text.length; i += 24) s += ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: text.slice(i, i + 24) } });
  return s + ev('content_block_stop', { type: 'content_block_stop', index: 0 }) + ev('message_delta', { type: 'message_delta', delta: { stop_reason: stop || 'end_turn' }, usage: { output_tokens: 20 } }) + ev('message_stop', { type: 'message_stop' }); };
/* 大腦決定要畫圖時回傳工具呼叫：st.claude 對 'brain' 回傳 { show: '這段要教什麼' } */
/* 其他工具：{ tool: '名稱', input: {…} } */
const sseShow = q => sseTool('show', { request: q });
const sseTool = (name, input) => ev('message_start', { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], usage: { input_tokens: 10, output_tokens: 1 } } }) + ev('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'tu' + Date.now(), name, input: {} } }) + ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } }) + ev('content_block_stop', { type: 'content_block_stop', index: 0 }) + ev('message_delta', { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 20 } }) + ev('message_stop', { type: 'message_stop' });
function kind(bd) { const sys = JSON.stringify(bd.system || ''); if (bd.max_tokens === 0) return 'warm'; if (/這次只要先接一句話|白板的畫面和正式講解要再幾秒/.test(sys)) return 'ack';
  if (/haiku/.test(bd.model)) { if (/科目分類|歸到左側/.test(sys)) return 'h-topic'; if (/關鍵詞/.test(sys)) return 'h-kt'; } if (/frames|分鏡|第 0 格/.test(sys)) return 'sbdraw'; if (bd.tools && bd.tools.length) return 'brain'; return /haiku/.test(bd.model) ? 'h-other' : 's-other'; }

/* 內建假麥克風會一直嗶嗶叫，看音量的判斷永遠不算安靜；open({ quiet: 1 }) 換成一段無聲的錄音 */
function quietWav() { const f = require('path').join(require('os').tmpdir(), 'nt-quiet.wav'), n = 96000, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n, 40); require('fs').writeFileSync(f, b); return f; }

async function open(o = {}) {
  const port = await serve(), T0 = Date.now();
  const b = await chromium.launch({ args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean).concat(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'].concat(o.quiet ? ['--use-file-for-fake-audio-capture=' + quietWav()] : [])) });
  const ctx = await b.newContext({ storageState: o.state || undefined, viewport: { width: o.w || 1280, height: o.h || 800 }, deviceScaleFactor: o.dpr || +process.env.DPR || 1, isMobile: !!o.mob, hasTouch: o.touch !== false, colorScheme: o.dark ? 'dark' : 'light', serviceWorkers: 'block', ...(o.ua ? { userAgent: o.ua } : {}), permissions: ['microphone'], locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  await ctx.addInitScript(ls => { try { localStorage.setItem('nt_srv_sess', JSON.stringify({ token: 'x', exp: Date.now() + 9e9 })); localStorage.setItem('mic_sv', '0'); if (!sessionStorage.getItem('__t')) localStorage.setItem('nt_flow', '1'); if (!sessionStorage.getItem('__t')) { sessionStorage.setItem('__t', '1'); for (const k in ls) localStorage.setItem(k, ls[k]); } } catch (e) {} }, Object.assign(process.env.LOOK ? { 'nq:look': JSON.stringify({ style: process.env.LOOK, auto: 'off' }) } : {}, o.ls));   // LOOK=midnight|chalk|paper：所有測試都改用那種外觀跑
  if (o.init) await ctx.addInitScript(o.init);
  const errs = [], cons = [], calls = [], net = [], tts = []; let asr = null, sbN = 0; const wss = []; const st = { offline: false, fail: 0, claude: null, delay: 1 };
  await ctx.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname) && /^http/.test(u.protocol), async r => {
    const u = r.request().url(); if (st.offline) return r.abort('internetdisconnected');
    if (!/qwen-relay/.test(u)) { net.push(u.slice(0, 120)); return r.abort(); }
    if (!/\/claude\//.test(u)) { if (st.srv) { const x = await st.srv(u, r.request()); if (x) return r.fulfill({ status: x.status || 200, contentType: 'application/json', body: JSON.stringify(x.body || x) }); } return r.fulfill({ status: 200, contentType: 'application/json', body: /\/usage/.test(u) ? '{"ok":true,"rate":33,"today":{"pts":12.4,"items":[]},"thisMonth":{"pts":188,"items":[]},"month":{"pts":188,"items":[]},"cap":{}}' : /\/me/.test(u) ? '{"ok":true,"email":"student@example.com"}' : '{"ok":true}' }); }
    let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const k = kind(bd); calls.push({ t: (Date.now() - T0) / 1000, k, model: bd.model, bd });
    if (st.cut) { st.cut--; return r.abort('connectionreset'); }   /* 這個請求的連線被重設，網路其實是好的 */
    if (st.fail) return r.fulfill({ status: st.fail, contentType: 'application/json', body: '{"type":"error","error":{"type":"overloaded_error","message":"測試：伺服器忙"}}' });
    let text = st.claude ? await st.claude(bd, k) : null;
    if (text == null) text = k === 'h-topic' ? '{"subject":"微積分","title":"導數的意義","fixed":""}' : k === 'h-kt' ? '["導數","切線"]' : k === 'h-other' ? '{}' : k === 'sbdraw' ? JSON.stringify(++sbN === 1 ? SB1 : SB2) : k === 'ack' ? '好，稍等一下。' : k === 'warm' ? '' : '好。導數就是瞬間的變化率，例如 $x^2$ 的導數是 $2x$。';
    await sleep((/haiku/.test(bd.model) ? 200 : 700) * st.delay);
    if (bd.stream) return r.fulfill({ status: 200, contentType: 'text/event-stream', body: text.show ? sseShow(text.show) : text.tool ? sseTool(text.tool, text.input || {}) : sse(text) }).catch(() => {});
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: bd.model, content: text ? [{ type: 'text', text }] : [], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } }) }).catch(() => {});
  });
  await ctx.routeWebSocket(/qwen-relay/, async ws => { if (st.offline) return ws.close(); const me = {}; if (st.slowWs) { const q = []; ws.onMessage(m => q.push(m)); await sleep(st.slowWs); setTimeout(() => q.forEach(m => on(m)), 0); } wss.push(ws); st.wsN = (st.wsN || 0) + 1; ws.onMessage(m => on(m)); function on(m) { if (typeof m !== 'string') return; let j; try { j = JSON.parse(m); } catch (e) { return; } const h = j.header || {};
    if (h.action === 'run-task' && me.used && st.noReuse) return; if (h.action === 'run-task') { me.used = 1; me.said = 0; me.task = j.payload.task; if (me.task === 'asr') asr = { ws, id: h.task_id }; ws.send(JSON.stringify({ header: { event: 'task-started', task_id: h.task_id }, payload: {} })); }
    else if (h.action === 'continue-task' && me.task === 'tts' && st.ttsFail) { st.ttsFail--; try { ws.send(JSON.stringify({ header: { event: 'task-failed', task_id: h.task_id, error_code: 'InvalidParameter', error_message: 'Please ensure input text is valid.' }, payload: {} })); } catch (e) {} }
    else if (h.action === 'continue-task' && me.task === 'tts') { const txt = String(((j.payload || {}).input || {}).text || ''); if (txt.trim()) me.said = 1; if (txt) tts.push(txt); if (st.voice) { const bufs = st.voice(txt); for (const b of bufs) try { ws.send(b); } catch (e) {} return; }   /* 自己做的聲音（有快有慢、有停頓） */
      const n = Math.max(1, Math.round(txt.length * +(process.env.TTSK || 0.22) * 24000 * 2 / 4800)); (async () => { for (let i = 0; i < n; i++) { const a = Buffer.alloc(4800); for (let k = 0; k < 2400; k++) a.writeInt16LE(Math.round(Math.sin(k / 3.5) * 800), k * 2); try { ws.send(a); } catch (e) { return; } await sleep(15); } })(); }
    else if (h.action === 'finish-task' && me.task === 'tts' && !me.said) { st.emptyTts = (st.emptyTts || 0) + 1; try { ws.send(JSON.stringify({ header: { event: 'task-failed', task_id: h.task_id, error_code: 'InvalidParameter', error_message: 'Please ensure input text is valid.' }, payload: {} })); } catch (e) {} }   /* 真的千問收到沒有字的念稿就是這樣回 */
    else if (h.action === 'finish-task') setTimeout(() => { try { ws.send(JSON.stringify({ header: { event: 'task-finished', task_id: h.task_id }, payload: {} })); } catch (e) {} }, me.task === 'tts' ? 400 : 50); } });
  const pg = await ctx.newPage();
  if (o.inset) await (await ctx.newCDPSession(pg)).send('Emulation.setSafeAreaInsetsOverride', { insets: o.inset });   // 瀏覽器自己報的安全距離（只有最外層頁面讀得到）
  pg.on('pageerror', e => errs.push((e.stack || e.message || String(e)).split('\n').slice(0, 3).join(' | ').slice(0, 400)));
  pg.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::|404/.test(m.text())) cons.push(m.text().slice(0, 240)); });
  const dialogs = []; pg.on('dialog', d => { dialogs.push(d.type() + ':' + d.message().slice(0, 100)); d.dismiss().catch(() => {}); });
  await pg.goto('http://127.0.0.1:' + port + '/' + (o.page || 'app.html')); await sleep(o.wait || 4500);
  const fr = re => pg.frames().find(f => re.test(f.url()) && !/engine/.test(f.url()));
  const a = { b, ctx, pg, errs, cons, calls, net, tts, st, dialogs, sleep, port,
    L: () => fr(/app-learn|app-phone|mixa\.html/) || pg.mainFrame(), N: () => fr(/app-notes/), sh: (f, q) => pg.screenshot({ path: f, ...(q || {}) }),
    say: (t, fin = true) => { if (asr) asr.ws.send(JSON.stringify({ header: { event: 'result-generated', task_id: asr.id }, payload: { output: { sentence: { text: t, sentence_end: !!fin, end_time: fin ? 1 : null } } } })); return !!asr; },
    /* 斷網：切斷所有連線，之後的請求都失敗；online(true) 恢復 */
    /* 只有聽寫那條連線被伺服器關掉，網路是好的 */
    dropAsr: async code => { const w = asr && asr.ws; asr = null; if (w) await w.close({ code: code || 1011, reason: 'x' }).catch(() => {}); },
    /* 念稿的連線全部被切掉（聽寫那條留著） */
    dropTts: async () => { for (const w of wss.splice(0)) { if (asr && w === asr.ws) { wss.push(w); continue; } try { await w.close({ code: 1011, reason: 'x' }); } catch (e) {} } },
    online: async on => { st.offline = !on; await ctx.setOffline(!on).catch(() => {}); if (!on) for (const w of wss.splice(0)) try { await w.close(); } catch (e) {} },
    /* 切到背景／回來 */
    hide: async h => { for (const f of pg.frames()) await f.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }, h).catch(() => {}); },
    cpu: async n => { const c = await ctx.newCDPSession(pg); await c.send('Emulation.setCPUThrottlingRate', { rate: n }); return c; },
    close: () => b.close() };
  return a;
}
module.exports = { open, serve, sleep, ROOT, SB1, SB2 };
