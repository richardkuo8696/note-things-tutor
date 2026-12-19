// 用你自己的 Anthropic API 金鑰在本機試玩分鏡引擎。
// 用法：先設環境變數 ANTHROPIC_API_KEY，再執行  node serve.js sb-live   或   node serve.js sb-accurate
// 然後用瀏覽器開 http://localhost:8800
// 金鑰只在這個程式的記憶體裡，網頁拿不到，也不會寫進任何檔案。
const http = require('http'), fs = require('fs'), path = require('path');
const KEY = process.env.ANTHROPIC_API_KEY;
const DIR = path.join(__dirname, process.argv[2] || 'sb-live');
const PORT = +(process.env.PORT || 8800);
if (!KEY) { console.log('請先設定 ANTHROPIC_API_KEY'); process.exit(1); }
if (!fs.existsSync(path.join(DIR, 'index.html'))) { console.log('找不到 ' + DIR + '/index.html'); process.exit(1); }
const PRICE = { 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-opus-5-5': [4, 20] };
let total = 0;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.png': 'image/png' };

// 取代 claude.ai 的 sample 能力：網頁呼叫 sample() 時改送到本機 /__api
const SHIM = `<script>(()=>{const toB64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r({type:b.type||'image/png',data:f.result.split(',')[1]});f.readAsDataURL(b)});
const s=async(input,o={})=>{const imgs=o.images?await Promise.all(o.images.map(toB64)):[];
const r=await fetch('/__api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({input,model:o.model,effort:o.effort,imgs})});
if(!r.ok) throw new Error(await r.text());const rd=r.body.getReader(),dec=new TextDecoder();let t='';
for(;;){const {done,value}=await rd.read();if(done)break;t+=dec.decode(value,{stream:true});o.onText&&o.onText({text:t});}
if(t.startsWith('\\u0000ERR')) throw new Error(t.slice(4));return {text:t}};
s.limits=async()=>({images:true});window.claude={use:async k=>k==='sample'?s:null};})();</script>`;

async function callApi(q, res) {
  const content = [{ type: 'text', text: q.input }];
  (q.imgs || []).forEach(d => content.push({ type: 'image', source: { type: 'base64', media_type: d.type, data: d.data } }));
  const model = q.model || 'claude-sonnet-5-5';
  const body = { model, max_tokens: 16000, stream: true, output_config: { effort: q.effort || 'high' }, messages: [{ role: 'user', content }] };
  const t0 = Date.now(); let r, tries = 0;
  for (;;) {
    r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 200) break;
    const t = await r.text();
    if ((r.status === 429 || r.status >= 500) && tries++ < 4) { await new Promise(s => setTimeout(s, 3000 * tries)); continue; }
    console.log('API 錯誤', r.status, t.slice(0, 300)); res.writeHead(500); return res.end('API ' + r.status + ' ' + t.slice(0, 300));
  }
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  let buf = '', usage = {}, first = 0; const dec = new TextDecoder();
  for await (const ch of r.body) {
    buf += dec.decode(ch, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const ln = buf.slice(0, i); buf = buf.slice(i + 1); if (!ln.startsWith('data:')) continue;
      let o; try { o = JSON.parse(ln.slice(5)); } catch (e) { continue; }
      if (o.type === 'message_start') Object.assign(usage, o.message.usage || {});
      else if (o.type === 'message_delta') Object.assign(usage, o.usage || {});
      else if (o.delta && o.delta.type === 'text_delta') { if (!first) first = Date.now(); res.write(o.delta.text); }
    }
  }
  res.end();
  const p = PRICE[model] || PRICE['claude-sonnet-5-5'];
  const cost = ((usage.input_tokens || 0) * p[0] + (usage.output_tokens || 0) * p[1]) / 1e6; total += cost;
  console.log(`${model} effort ${q.effort || 'high'}${(q.imgs || []).length ? ' 附圖' : ''}：第一個字 ${((first || Date.now()) - t0) / 1000}s，全部 ${(Date.now() - t0) / 1000}s，US$${cost.toFixed(4)}（累計 US$${total.toFixed(3)}）`);
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/__api') {
    let b = ''; req.on('data', c => b += c); req.on('end', () => callApi(JSON.parse(b), res).catch(e => { console.log(e.message); try { res.end(); } catch (_) {} }));
    return;
  }
  const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(DIR, u === '/' ? 'index.html' : u);
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  if (path.basename(f) === 'index.html') { res.writeHead(200, { 'content-type': MIME['.html'] }); return res.end(fs.readFileSync(f, 'utf8').replace(/<head>/i, '<head>' + SHIM)); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`開好了：用瀏覽器開 http://localhost:${PORT}  （${path.basename(DIR)}）`));
