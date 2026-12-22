// 更新的瞬間：舊頁面配新主機、離線存檔存到一半，都不能開出壞掉的 App。node app/test/update.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'); const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.APP_ROOT || path.join(__dirname, '..', '..')), sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', css: 'text/css' };
let ver = 1, cut = null, spa = true, stale = 0;   /* ver＝主機上的版本；cut＝這些檔案下載失敗；stale＝每一頁第一次先回舊的 */ const done = new Set();
const page = (f, v) => { let h = fs.readFileSync(path.join(ROOT, f), 'utf8'); return v === 1 ? h : h.replace(/mixa\/v\/((?:learn|notes)\d+)\.([0-9a-f]{10})\.js/g, (_, n, x) => `mixa/v/${n}.${x.slice(1)}${v}.js`).replace('<head>', '<head><script>window.__V' + v + '=1</script>'); };
const srv = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1), ext = p.split('.').pop();
  const send = (s, b, t) => { r.writeHead(s, { 'content-type': t || MIME[ext] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(b); };
  if (cut && cut.test(p)) return r.destroy();
  if (/^app-(learn|notes)\.html$/.test(p)) { if (stale > 0 && !done.has(p)) { done.add(p); return send(200, page(p, 1)); } return send(200, page(p, ver)); }
  const m = /^mixa\/v\/((?:learn|notes)\d+)\.([0-9a-f]{10})\.js$/.exec(p);
  if (m) { const f = fs.readdirSync(path.join(ROOT, 'mixa/v')).find(x => { const y = x.split('.'); return y[0] === m[1] && (ver === 1 ? y[1] === m[2] : y[1].slice(1) + ver === m[2]); }); if (f) return send(200, fs.readFileSync(path.join(ROOT, 'mixa/v', f))); return spa ? send(200, '<!doctype html><p>首頁', 'text/html') : send(404, ''); }
  try { send(200, fs.readFileSync(path.join(ROOT, p))); } catch (e) { send(404, ''); } });
(async () => {
  await new Promise(k => srv.listen(0, '127.0.0.1', k)); const U = 'http://127.0.0.1:' + srv.address().port + '/app.html', b = await chromium.launch(); let bad = 0;
  const mk = async () => { const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); await c.addInitScript(() => { try { localStorage.setItem('nt_srv_sess', JSON.stringify({ token: 'x', exp: Date.now() + 9e9 })); } catch (e) {} }); return [c, await c.newPage()]; };
  const st = pg => pg.evaluate(() => [...document.querySelectorAll('iframe')].filter(f => /app-/.test(f.src)).map(f => { const w = f.contentWindow; try { return (w.document.querySelector('#v15depth') || (w.__hnqEditor && w.__hnqEditor())) ? (w.__V2 ? '新' : '舊') : '壞'; } catch (e) { return '壞'; } }).join('')).catch(e => e.message);
  const chk = (n, got, ok) => { if (!ok.includes(got)) bad++; console.log(ok.includes(got) ? '過' : '沒過', n, got); };
  for (const s of [true, false]) { spa = s; ver = 1; const [c, pg] = await mk(); ver = 2; stale = 1; done.clear(); await pg.goto(U); await sleep(9000); chk('舊頁面、舊程式已被刪（主機回' + (s ? '網頁' : ' 404') + '）', await st(pg), ['新新']); stale = 0; await c.close(); }
  { ver = 1; spa = true; const [c, pg] = await mk(); await pg.goto(U); await sleep(6000); await pg.reload(); await sleep(6000); chk('舊版存好離線檔', await st(pg), ['舊舊']);
    ver = 2; cut = /mixa\/v\/(learn7|notes2)\./; await pg.reload().catch(() => {}); await sleep(9000); chk('更新到一半斷線', await st(pg), ['舊舊']); await c.setOffline(true); await pg.reload().catch(() => {}); await sleep(6000); chk('存到一半就離線重開', await st(pg), ['舊舊']);
    await c.setOffline(false); cut = null; await pg.evaluate(() => sessionStorage.clear()); await pg.reload(); await sleep(7000); chk('網路回來', await st(pg), ['新新']); await c.setOffline(true); await pg.reload().catch(() => {}); await sleep(6000); chk('新版離線重開', await st(pg), ['新新']);
    const n = await pg.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).filter(q => /mixa\/v\/(learn|notes)\d/.test(q.url)).length; return n; }); const want = fs.readdirSync(path.join(ROOT, 'mixa/v')).filter(f => /^(learn|notes)\d/.test(f)).length; chk('舊程式清掉了，只留 ' + want + ' 個', n, [want]); await c.close(); }
  await b.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
