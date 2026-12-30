/* Claude 連接器的檔案進出（12/29 Richard：「你必須讓 AI 能夠進行檔案的匯入與匯出」）。
   自訂連接器不能直接收發檔案（只開放給上架目錄的），所以用連結：
     匯出：App 做好 PDF → 分段（每段 1.2 MB）POST /inbox/part → 這裡給一條下載連結 /mcp/dl/<編號>.<簽章>/<檔名>
     匯入：網址（伺服器代抓，App 直接抓會被對方網站的跨網域規則擋）、上傳連結 /mcp/up/…（使用者在瀏覽器選檔，或程式 PUT）、小檔直接放 base64
   連結就是鑰匙：編號 72 位元亂數＋HMAC，24 小時後失效並刪檔；每人最多留 100 MB，超過先刪最舊的。
   內容存 D1（base64 文字，一段一列），不經過任何 AI。 */
export const PART = 1200000, MAX_IN = 20 * 1048576, MAX_OUT = 25 * 1048576, FILE_MS = 864e5, KEEP_BYTES = 100 * 1048576, KEEP_N = 40;
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
const to64 = u => { if (u.toBase64) return u.toBase64(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const J = (o, s, h = {}) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
export const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f\\/:*?"<>|#%]+/g, '_').trim().slice(-120) || 'file';
export const FILE_TABLES = ['CREATE TABLE IF NOT EXISTS mcp_files (id TEXT PRIMARY KEY, who TEXT NOT NULL, dir TEXT NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL, size INTEGER NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS mcp_parts (id TEXT NOT NULL, k INTEGER NOT NULL, b TEXT NOT NULL, PRIMARY KEY (id, k))'];

const sig = async (C, id) => b64u(await crypto.subtle.sign('HMAC', await C.X.hmacKey(C.env), enc.encode('mcp-file:' + id))).slice(0, 32);
export async function linkOf(C, kind, id, name) { return C.origin + '/mcp/' + kind + '/' + id + '.' + await sig(C, id) + (name ? '/' + encodeURIComponent(name) : ''); }
export async function newFile(C, who, dir, name, url) {
  const D = C.D, now = Date.now(), id = 'f' + b64u(crypto.getRandomValues(new Uint8Array(9)));
  await sweep(D); const L = (await D.prepare('SELECT id, size FROM mcp_files WHERE who = ? ORDER BY t DESC').bind(who).all()).results; let sum = 0;
  for (const [i, x] of L.entries()) { sum += x.size; if (sum > KEEP_BYTES || i >= KEEP_N) await drop(D, x.id); }
  await D.prepare('INSERT INTO mcp_files (id, who, dir, name, url, size, n, t) VALUES (?, ?, ?, ?, ?, 0, 0, ?)').bind(id, who, dir, cleanName(name), url || '', now).run(); return id;
}
const drop = (D, id) => D.batch([D.prepare('DELETE FROM mcp_parts WHERE id = ?').bind(id), D.prepare('DELETE FROM mcp_files WHERE id = ?').bind(id)]);
export const sweep = D => D.batch([D.prepare('DELETE FROM mcp_parts WHERE id IN (SELECT id FROM mcp_files WHERE t < ?)').bind(Date.now() - FILE_MS), D.prepare('DELETE FROM mcp_files WHERE t < ?').bind(Date.now() - FILE_MS)]);
export const getFile = (D, id) => D.prepare('SELECT * FROM mcp_files WHERE id = ? AND t > ?').bind(String(id || ''), Date.now() - FILE_MS).first();
export const whole = async (D, f) => !!f && f.n > 0 && +(await D.prepare('SELECT COUNT(*) AS c FROM mcp_parts WHERE id = ?').bind(f.id).first()).c === f.n;

async function putPart(D, f, q, body, max) {
  const k = +q.get('k'), n = +q.get('n'), size = +q.get('size'); if (!Number.isInteger(k) || !Number.isInteger(n) || !Number.isInteger(size) || size < 1 || size > max || n !== Math.ceil(size / PART) || k < 0 || k >= n) return '分段不對，或檔案太大';
  if (body.length > PART / 3 * 4 + 8 || !/^[A-Za-z0-9+/]+=*$/.test(body)) return '內容不對';
  if (f.n && (f.n !== n || f.size !== size)) return '這條連結已經用過了';
  await D.batch([D.prepare('UPDATE mcp_files SET n = ?, size = ?, name = ? WHERE id = ?').bind(n, size, cleanName(q.get('name') || f.name), f.id), D.prepare('INSERT INTO mcp_parts (id, k, b) VALUES (?1, ?2, ?3) ON CONFLICT(id, k) DO UPDATE SET b = ?3').bind(f.id, k, body)]); return '';
}
function stream(D, f) { let k = 0; return new ReadableStream({ async pull(c) { if (k >= f.n) return c.close(); const r = await D.prepare('SELECT b FROM mcp_parts WHERE id = ? AND k = ?').bind(f.id, k++).first(); if (!r) return c.error(new Error('gone')); c.enqueue(un64(r.b)); } }); }
const typeOf = n => ({ pdf: 'application/pdf' }[(/\.(\w+)$/.exec(n) || [])[1]] || 'application/octet-stream');

/* 代抓的網址：只准公開的 https 網站；雲端硬碟、Google 文件、Dropbox 的分享連結換成下載連結 */
export function goodUrl(s, own) {
  let u; try { u = new URL(String(s)); } catch (e) { return null; } const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (u.protocol !== 'https:' || u.port || u.username || u.password || h === own || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/.test(h) || /(^|\.)(localhost|local|internal|lan|home|corp|arpa)$/.test(h)) return null;
  const g = u.pathname.match(/\/(document|presentation|spreadsheets)\/d\/([\w-]{20,})/), d = u.pathname.match(/\/file\/d\/([\w-]{20,})/);
  if (h === 'docs.google.com' && g && !/\/export/.test(u.pathname)) return new URL('https://docs.google.com/' + g[1] + '/d/' + g[2] + (g[1] === 'presentation' ? '/export/pdf' : '/export?format=pdf'));
  if (h === 'drive.google.com') { const id = d ? d[1] : u.searchParams.get('id'); if (id && /^[\w-]{20,}$/.test(id)) return new URL('https://drive.usercontent.google.com/download?id=' + id + '&export=download&confirm=t'); }
  if (/(^|\.)dropbox\.com$/.test(h)) u.searchParams.set('dl', '1'); return u;
}
async function grab(C, url) {
  let u = goodUrl(url, C.host), r; for (let i = 0; i < 6; i++) { if (!u) return { e: '這個網址不能用，只收公開的 https 網址' };
    try { r = await fetch(u.href, { redirect: 'manual', signal: AbortSignal.timeout(40000), headers: { accept: '*/*', 'user-agent': 'Mozilla/5.0 (compatible; file-import)' } }); } catch (e) { return { e: '連不到這個網址' }; }
    if (r.status < 300 || r.status > 399 || !r.headers.get('location')) break; u = goodUrl(new URL(r.headers.get('location'), u).href, C.host); }
  if (!r.ok || !r.body) return { e: r.status === 401 || r.status === 403 ? '對方網站不給下載（' + r.status + '），請把檔案改成知道連結的人都能看，或改用上傳連結' : '對方網站回 ' + r.status + '，沒有拿到檔案' };
  if (+r.headers.get('content-length') > MAX_IN) return { e: '檔案超過 20 MB 的上限' };
  const cd = r.headers.get('content-disposition') || '', m = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(cd) || /filename\s*=\s*"?([^";]+)/i.exec(cd); let name = m ? m[1] : u.pathname.split('/').pop(); try { name = decodeURIComponent(name); } catch (e) {}
  let n = 0; return { name, body: r.body.pipeThrough(new TransformStream({ transform(x, c) { n += x.length; if (n > MAX_IN) c.error(new Error('too big')); else c.enqueue(x); } })) };
}

/* App（有通行證）：拿檔案、送分段 */
export async function fileUser(req, C, c, u, w) {
  const D = C.D, q = u.searchParams, f = await getFile(D, q.get('id')); if (!f || f.who !== w) return J({ ok: false, error: '這個檔案不在了（只留 24 小時）' }, 404, c);
  if (u.pathname === '/inbox/part' && req.method === 'POST') { if (f.dir !== 'out') return J({ ok: false, error: '不能寫這個檔案' }, 403, c); const e = await putPart(D, f, q, await req.text(), MAX_OUT); return J({ ok: !e, error: e || undefined }, e ? 400 : 200, c); }
  if (u.pathname === '/inbox/file' && req.method === 'GET') {
    const H = n => ({ ...c, 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-expose-headers': 'x-file-name', 'x-file-name': encodeURIComponent(cleanName(n)) });
    if (f.dir === 'url') { const g = await grab(C, f.url); return g.e ? J({ ok: false, error: g.e }, 502, c) : new Response(g.body, { headers: H(f.name !== 'file' ? f.name : g.name) }); }
    if (f.dir !== 'up' || !await whole(D, f)) return J({ ok: false, error: '檔案還沒上傳完' }, 409, c); return new Response(stream(D, f), { headers: H(f.name) });
  }
  return J({ ok: false, error: '沒有這個網址' }, 404, c);
}

/* 連結（不用登入，靠簽章） */
export async function filePublic(req, C, u) {
  const m = /^\/mcp\/(dl|up)\/(f[\w-]{12})\.([\w-]{32})(?:\/([^/]*))?$/.exec(u.pathname); if (!m) return null; const D = C.D;
  const page = (h, s) => new Response(h, { status: s || 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-nt'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" } });
  const good = await sig(C, m[2]) === m[3], f = good ? await getFile(D, m[2]) : null, gone = () => page(HTML('連結失效了', '連結只有 24 小時有效。請在 Claude 重新要一條。'), 404);
  if (!f) return gone();
  if (m[1] === 'dl') { if (f.dir !== 'out' || !await whole(D, f)) return gone(); if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
    return new Response(req.method === 'HEAD' ? null : stream(D, f), { headers: { 'content-type': typeOf(f.name), 'content-disposition': (u.searchParams.has('download') ? 'attachment' : 'inline') + "; filename=\"notes.pdf\"; filename*=UTF-8''" + encodeURIComponent(f.name).replace(/['()*]/g, x => '%' + x.charCodeAt(0).toString(16).toUpperCase()), 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', ...(req.method === 'HEAD' ? { 'content-length': String(f.size) } : {}) } }); }
  if (f.dir !== 'up') return gone(); const done = await whole(D, f);
  if (req.method === 'GET') return page(done ? HTML('已經上傳好了', '「' + esc(f.name) + '」已收到。回到 Claude 說「上傳好了」就會匯入。') : UPLOAD);
  if (done) return J({ ok: false, error: '這條連結已經用過了' }, 409);
  if (req.method === 'POST') { const e = await putPart(D, f, u.searchParams, await req.text(), MAX_IN); return J({ ok: !e, error: e || undefined }, e ? 400 : 200); }
  if (req.method === 'PUT') { if (+req.headers.get('content-length') > MAX_IN) return J({ ok: false, error: '檔案超過 20 MB 的上限' }, 413); const b = new Uint8Array(await req.arrayBuffer()); if (!b.length || b.length > MAX_IN) return J({ ok: false, error: b.length ? '檔案超過 20 MB 的上限' : '檔案是空的' }, b.length ? 413 : 400);
    const n = Math.ceil(b.length / PART); let nm = m[4] || ''; try { nm = decodeURIComponent(nm); } catch (e) {} for (let k = 0; k < n; k++) { const e = await putPart(D, k ? { ...f, n, size: b.length } : f, new URLSearchParams({ k, n, size: b.length, name: nm || f.name }), to64(b.subarray(k * PART, (k + 1) * PART)), MAX_IN); if (e) return J({ ok: false, error: e }, 400); } return J({ ok: true, size: b.length }); }
  return new Response(null, { status: 405 });
}
const esc = s => String(s).replace(/[&<>"']/g, x => '&#' + x.charCodeAt(0) + ';');
const HTML = (t, b, x = '') => `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title><style>:root{color-scheme:light dark;--a:#1d1d1f;--b:#fff;--c:#6e6e73;--d:#d2d2d7}@media(prefers-color-scheme:dark){:root{--a:#f5f5f7;--b:#1c1c1e;--c:#a1a1a6;--d:#48484a}}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:var(--b);color:var(--a);font:16px/1.6 system-ui,sans-serif}main{width:min(420px,calc(100vw - 48px))}h1{font-size:22px;margin:0 0 8px}p{margin:0 0 20px;color:var(--c)}label{display:block;border:1px solid var(--d);border-radius:14px;padding:26px 18px;text-align:center;cursor:pointer;overflow-wrap:anywhere}label:focus-within{outline:2px solid var(--a);outline-offset:2px}input{position:absolute;opacity:0;width:1px;height:1px}#s{margin:16px 0 0;min-height:1.6em}</style><main><h1>${t}</h1><p>${b}</p>${x}</main></html>`;
const UPLOAD = HTML('把檔案交給 Note Things', 'PDF、圖片、Word、PowerPoint，20 MB 以內。', `<label><span id="n">選擇檔案</span><input id="f" type="file" accept=".pdf,.docx,.pptx,image/*"></label><p id="s" role="status"></p><script nonce="nt">
const $=i=>document.getElementById(i),P=${PART};$('f').onchange=async()=>{const f=$('f').files[0];if(!f)return;$('n').textContent=f.name;if(!f.size||f.size>${MAX_IN}){$('s').textContent=f.size?'檔案超過 20 MB，請換小一點的。':'檔案是空的。';return;}$('f').disabled=true;const n=Math.ceil(f.size/P);
try{for(let k=0;k<n;k++){$('s').textContent='上傳中 '+Math.round(k/n*100)+'%';const b=await new Promise((a,z)=>{const r=new FileReader();r.onload=()=>a(String(r.result).split(',')[1]);r.onerror=z;r.readAsDataURL(f.slice(k*P,(k+1)*P));});let j;for(let t=0;t<3;t++){try{j=await(await fetch(location.pathname+'?'+new URLSearchParams({k,n,size:f.size,name:f.name}),{method:'POST',body:b})).json();break;}catch(e){if(t===2)throw Error('網路不穩');}}if(!j.ok)throw Error(j.error||'失敗');}
$('s').textContent='上傳好了。回到 Claude 說「上傳好了」就會匯入。';}catch(e){$('s').textContent='沒有上傳成功：'+e.message+'。請再選一次。';$('f').disabled=false;$('f').value='';}};</script>`);
