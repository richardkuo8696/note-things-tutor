/* Claude 連接器（MCP）：在 Claude App 寫好講義，直接送進 Note Things 平板（12/22 Richard）。

   路線：Claude → POST /mcp（工具 send_handout，內容是講義的「版型標記」文字）→ 存在 D1 的收件匣 mcp_items
        → 平板檔案頁（android/web/inbox.js）GET /inbox 拿到，用他選的講義排版畫成 PDF、變成筆記本 → POST /inbox/ack 回報。
   為什麼傳文字不傳 PDF：自訂連接器不能收檔案（Claude 的檔案傳送只開放給上架目錄的連接器），而且文字由平板排版，外觀和「一鍵生成講義」一樣。

   登入（OAuth 2.1 + PKCE）：光知道網址不能用。Claude 第一次連會打開網站的 /mcp-connect，用原本的 Note Things 登入按「允許」。
     - 只認 claude.ai／claude.com 的回呼網址，授權碼不會送到別的地方。
     - 發給 Claude 的權杖以 m1. 開頭，只能用 /mcp；拿去打 /claude、/files 一律無效（那邊只收 v1.）。權杖一小時，換發用的每次都換新。
     - 帳號被拿出 ALLOWED_EMAILS、或在 App 按「登出所有裝置」，Claude 這邊也立刻失效。
   上限：一份 60,000 字、每人一天 40 份、收件匣最多 60 份；內容 30 天後刪。這裡不呼叫任何 AI，不花點數。 */

const CALLBACKS = new Set(['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback']);
const DCR_ID = 'nt-claude';
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const ACCESS_MS = 3600e3, REFRESH_MS = 90 * 864e5, CODE_MS = 5 * 60e3, GRACE_MS = 120e3, KEEP_MS = 30 * 864e5;
const MAX_CHARS = 60000, MAX_BODY = 400000, PER_DAY = 40, MAX_ITEMS = 60;

const FORMAT = `content 的寫法（排版由平板負責，不要寫 HTML、不要用 \`\`\` 包起來；標記放在一行開頭）：
# 講義標題（只有一個，第一行）
> 一句話：讀完這份會什麼
## 1 小節標題
### 小標
- 條列　或　1. 編號步驟　；**粗體**
[觀察]、[定義]、[關鍵]、[注意]、[深入一點]　後面接內容＝一個方框
[公式] 名稱　→ 下一行 $$…$$ → 再一行說明每個符號
[範例] 標題　→ 題目 → 1. 2. 3. 步驟 → 答：…
[/]　方框結束（後面還要寫一般段落時才需要）
| 表頭 | 表頭 |　→ 下一行 | 內容 | 內容 |
[圖] 圖說　→ 下一行起一段 <svg viewBox="0 0 W H">…</svg>（只用 line、path、rect、circle、polygon、text）
## 練習題　→ 每題一行：?5 題目（5＝留給學生手寫的空白行數，2～12；題號自動編）
## 詳解　→ 每題一段：=1 第 1 題的詳解（最後一行「答：…」）
數學一律 LaTeX：行內 $...$，獨立一行 $$...$$。繁體中文、台灣用語，不要 emoji。`;

const TOOLS = [
  { name: 'send_handout', title: '把講義送到平板',
    description: '把一份寫好的講義送進使用者的 Note Things 平板 App，會變成一本可以直接手寫的筆記本。使用者說「送到平板」「匯入我的筆記 App」時用。要送完整內容，不要只送摘要；一份最多 ' + MAX_CHARS + ' 字，更長就分成幾份送。\n\n' + FORMAT,
    inputSchema: { type: 'object', additionalProperties: false, required: ['title', 'content'], properties: {
      title: { type: 'string', minLength: 1, maxLength: 60, description: '講義名稱，會是筆記本的名字' },
      subject: { type: 'string', maxLength: 20, description: '科目資料夾，例如「微積分」；平板沒有這個資料夾會自動建立。不填就放「學習講義」' },
      content: { type: 'string', minLength: 1, maxLength: MAX_CHARS, description: '講義全文，照上面的寫法' } } },
    annotations: { title: '把講義送到平板', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false } },
  { name: 'list_handouts', title: '看送出的講義',
    description: '列出最近送到平板的講義，以及平板是不是已經收進筆記了。',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
    annotations: { title: '看送出的講義', readOnlyHint: true, openWorldHint: false } },
  { name: 'cancel_handout', title: '取消還沒收的講義',
    description: '從收件匣拿掉一份講義，還沒收的裝置就不會再收到。已經收進平板的筆記本不受影響。',
    inputSchema: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: { type: 'string', description: 'send_handout 或 list_handouts 給的編號' } } },
    annotations: { title: '取消還沒收的講義', readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false } }
];

const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => b64u(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const oerr = (e, d, s = 400) => J({ error: e, error_description: d }, s);

let ready = null;
async function tables(D) {
  if (!ready) ready = D.batch([
    D.prepare('CREATE TABLE IF NOT EXISTS mcp_code (h TEXT PRIMARY KEY, who TEXT NOT NULL, cid TEXT NOT NULL, redir TEXT NOT NULL, chal TEXT NOT NULL, exp INTEGER NOT NULL)'),
    D.prepare('CREATE TABLE IF NOT EXISTS mcp_refresh (h TEXT PRIMARY KEY, fam TEXT NOT NULL, who TEXT NOT NULL, cid TEXT NOT NULL, born INTEGER NOT NULL, exp INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)'),
    D.prepare('CREATE TABLE IF NOT EXISTS mcp_items (id TEXT PRIMARY KEY, who TEXT NOT NULL, title TEXT NOT NULL, subject TEXT NOT NULL, content TEXT NOT NULL, t INTEGER NOT NULL)'),
    D.prepare('CREATE TABLE IF NOT EXISTS mcp_acks (id TEXT NOT NULL, dev TEXT NOT NULL, name TEXT NOT NULL, err TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (id, dev))'),
    D.prepare('CREATE TABLE IF NOT EXISTS mcp_day (k TEXT PRIMARY KEY, n INTEGER NOT NULL)')
  ]).catch(e => { ready = null; throw e; });
  await ready;
}

/* ---------- 給 Claude 的權杖：m1.<內容>.<簽章>，簽章涵蓋 m1. 前綴，不能改成 v1. 冒充通行證 ---------- */
async function sign(X, env, who, fam, born) {
  const body = b64u(enc.encode(JSON.stringify({ w: who, x: Date.now() + ACCESS_MS, i: born, j: fam })));
  return 'm1.' + body + '.' + b64u(await crypto.subtle.sign('HMAC', await X.hmacKey(env), enc.encode('m1.' + body)));
}
async function verify(X, env, tok) {
  const p = String(tok || '').split('.'); if (p.length !== 3 || p[0] !== 'm1') return null;
  try {
    if (!await crypto.subtle.verify('HMAC', await X.hmacKey(env), unb64u(p[2]), enc.encode('m1.' + p[1]))) return null;
    const o = JSON.parse(dec.decode(unb64u(p[1]))); if (!(o.x > Date.now())) return null;
    return await alive(X, env, o) ? o : null;
  } catch (e) { return null; }
}
/* i＝當初按「允許」的時間：之後按過「登出所有裝置」就失效 */
const alive = async (X, env, o) => (o.w === 'pass' || X.allowed(env, o.w)) && await X.notRevoked(env, o);

/* ---------- OAuth ---------- */
const okClient = id => { if (id === DCR_ID) return true; try { const u = new URL(id); return u.protocol === 'https:' && (u.hostname === 'claude.ai' || u.hostname === 'claude.com'); } catch (e) { return false; } };
function checkAuth(p, origin) {
  if (!okClient(p.client_id)) return '只接受 Claude 的連接';
  if (!CALLBACKS.has(p.redirect_uri)) return '回呼網址不對';
  if (p.response_type !== 'code') return 'response_type 要是 code';
  if (p.code_challenge_method !== 'S256' || !/^[\w-]{43}$/.test(p.code_challenge || '')) return '缺 PKCE（S256）';
  if (p.resource && p.resource.replace(/\/$/, '') !== origin + '/mcp') return 'resource 不對';
  if (String(p.state || '').length > 2000) return 'state 太長';
  return '';
}
async function newTokens(X, env, D, who, cid, fam, born) {
  const r = 'mr.' + rnd(32), now = Date.now();
  await D.prepare('INSERT INTO mcp_refresh (h, fam, who, cid, born, exp) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha(r), fam, who, cid, born, now + REFRESH_MS).run();
  return J({ access_token: await sign(X, env, who, fam, born), token_type: 'Bearer', expires_in: ACCESS_MS / 1000, refresh_token: r, scope: 'handouts' });
}
async function token(req, X, env, D) {
  const f = new URLSearchParams(await req.text()), g = f.get('grant_type'), now = Date.now();
  if (g === 'authorization_code') {
    const r = await D.prepare('DELETE FROM mcp_code WHERE h = ? RETURNING *').bind(await sha(f.get('code') || '')).first();   // 刪掉同時取出：一個碼只能用一次
    if (!r || r.exp < now || r.cid !== f.get('client_id') || r.redir !== f.get('redirect_uri') || await sha(f.get('code_verifier') || '') !== r.chal) return oerr('invalid_grant', '授權碼無效或已過期');
    await D.batch([D.prepare('DELETE FROM mcp_code WHERE exp < ?').bind(now), D.prepare('DELETE FROM mcp_refresh WHERE exp < ?').bind(now)]);
    return newTokens(X, env, D, r.who, r.cid, rnd(12), now);
  }
  if (g === 'refresh_token') {
    const h = await sha(f.get('refresh_token') || '');
    const r = await D.prepare('SELECT * FROM mcp_refresh WHERE h = ?').bind(h).first();
    if (!r || r.exp < now || (f.get('client_id') && f.get('client_id') !== r.cid)) return oerr('invalid_grant', '請重新連接');
    /* 換過的舊權杖又出現：兩分鐘內當成網路重送；更晚就當成外流，整組作廢 */
    if ((r.used && now - r.used > GRACE_MS) || !await alive(X, env, { w: r.who, i: r.born, j: r.fam })) { await D.prepare('DELETE FROM mcp_refresh WHERE fam = ?').bind(r.fam).run(); return oerr('invalid_grant', '請重新連接'); }
    await D.prepare('UPDATE mcp_refresh SET used = ? WHERE h = ? AND used = 0').bind(now, h).run();
    return newTokens(X, env, D, r.who, r.cid, r.fam, r.born);
  }
  return oerr('unsupported_grant_type', '不支援');
}

/* ---------- 工具 ---------- */
const day = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const when = t => new Date(t + 8 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
const text = (t, bad) => ({ content: [{ type: 'text', text: t }], ...(bad ? { isError: true } : {}) });
const line = s => String(s).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
async function call(D, who, name, a) {
  const now = Date.now();
  if (name === 'send_handout') {
    if (typeof a.title !== 'string' || typeof a.content !== 'string' || (a.subject != null && typeof a.subject !== 'string')) return text('title、content 要是文字', true);
    const title = line(a.title).slice(0, 60), subject = line(a.subject || '').slice(0, 20), content = a.content.replace(/\u0000/g, '').trim();
    if (!title || !content) return text('標題和內容不能空白', true);
    if (content.length > MAX_CHARS) return text('內容 ' + content.length + ' 字，超過一份 ' + MAX_CHARS + ' 字的上限，請分成幾份送。', true);
    await D.batch([D.prepare('DELETE FROM mcp_acks WHERE id IN (SELECT id FROM mcp_items WHERE t < ?)').bind(now - KEEP_MS), D.prepare('DELETE FROM mcp_items WHERE t < ?').bind(now - KEEP_MS)]);
    const c = await D.prepare('SELECT COUNT(*) AS n FROM mcp_items WHERE who = ?').bind(who).first();
    if (+c.n >= MAX_ITEMS) return text('收件匣滿了（' + MAX_ITEMS + ' 份），請先用 cancel_handout 拿掉舊的。', true);
    const d = await D.prepare('INSERT INTO mcp_day (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n').bind(day() + '|' + who, PER_DAY).first();
    if (!d) return text('今天已經送了 ' + PER_DAY + ' 份，明天再送。', true);
    const id = 'h' + rnd(6).replace(/[-_]/g, '0');
    await D.prepare('INSERT INTO mcp_items (id, who, title, subject, content, t) VALUES (?, ?, ?, ?, ?, ?)').bind(id, who, title, subject, content, now).run();
    return text('已送出「' + title + '」（編號 ' + id + '）。請使用者在平板打開 Note Things 的「檔案」頁，約半分鐘內會自動加入「' + (subject || '學習講義') + '」資料夾。平板要用同一個帳號登入' + (who === 'pass' ? '（目前是通行密碼登入）' : '：' + who) + '。');
  }
  if (name === 'list_handouts') {
    const [L, A] = await D.batch([D.prepare('SELECT id, title, subject, t FROM mcp_items WHERE who = ? ORDER BY t DESC LIMIT 20').bind(who),
      D.prepare('SELECT a.* FROM mcp_acks a JOIN mcp_items i ON i.id = a.id WHERE i.who = ?').bind(who)]);
    if (!L.results.length) return text('最近 30 天沒有送過講義。');
    return text(L.results.map(x => { const k = A.results.filter(y => y.id === x.id);
      return x.id + '｜' + x.title + '｜' + (x.subject || '學習講義') + '｜送出 ' + when(x.t) + '｜' + (k.length ? k.map(y => y.err ? y.name + ' 加入失敗：' + y.err : y.name + ' 已加入 ' + when(y.t)).join('、') : '還沒有裝置收'); }).join('\n'));
  }
  if (name === 'cancel_handout') {
    const r = await D.prepare('DELETE FROM mcp_items WHERE id = ? AND who = ? RETURNING title').bind(String(a.id || ''), who).first();
    if (!r) return text('找不到這份講義', true);
    await D.prepare('DELETE FROM mcp_acks WHERE id = ?').bind(String(a.id)).run();
    return text('已取消「' + r.title + '」。');
  }
  return null;
}

/* ---------- MCP（Streamable HTTP，無狀態，一問一答 JSON） ---------- */
async function rpc(D, who, m) {
  const id = m && m.id, ok = result => ({ jsonrpc: '2.0', id, result }), bad = (code, message) => ({ jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } });
  if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0') return bad(-32600, 'Invalid Request');
  if (id === undefined || typeof m.method !== 'string') return null;   // 通知或回應：不用回
  const p = m.params || {};
  if (m.method === 'initialize') return ok({ protocolVersion: VERSIONS.includes(p.protocolVersion) ? p.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'note-things', title: 'Note Things 平板', version: '1.0.0' },
    instructions: '把講義送進使用者的 Note Things 平板 App。使用者要你做講義並送到平板時，照 send_handout 說明裡的寫法寫完整內容再送；送完告訴使用者打開平板的「檔案」頁。' });
  if (m.method === 'ping') return ok({});
  if (m.method === 'tools/list') return ok({ tools: TOOLS });
  if (m.method === 'tools/call') {
    if (!TOOLS.some(t => t.name === p.name)) return bad(-32602, 'Unknown tool');
    try { return ok(await call(D, who, p.name, p.arguments && typeof p.arguments === 'object' ? p.arguments : {})); }
    catch (e) { console.error('mcp', p.name, e && e.message); return ok(text('伺服器暫時出錯，請再試一次。', true)); }
  }
  return bad(-32601, 'Method not found');
}

/* 不需要通行證的網址（Claude 會來的）。不是這裡的網址就回 null，交回 worker.js */
export async function mcpPublic(req, env, u, X) {
  const P = u.pathname, O = u.origin;
  if (req.method === 'GET' && (P === '/.well-known/oauth-protected-resource/mcp' || P === '/.well-known/oauth-protected-resource'))
    return J({ resource: O + '/mcp', authorization_servers: [O], scopes_supported: ['handouts'], bearer_methods_supported: ['header'], resource_name: 'Note Things 平板' });
  if (req.method === 'GET' && P === '/.well-known/oauth-authorization-server')
    return J({ issuer: O, authorization_endpoint: O + '/mcp/authorize', token_endpoint: O + '/mcp/token', registration_endpoint: O + '/mcp/register', scopes_supported: ['handouts'], response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'], token_endpoint_auth_methods_supported: ['none'], code_challenge_methods_supported: ['S256'], client_id_metadata_document_supported: true });
  if (P !== '/mcp' && !P.startsWith('/mcp/')) return null;
  if (P === '/mcp/approve') return null;
  if (P === '/mcp/register' && req.method === 'POST') {   // 不存東西：只要回呼是 Claude 的，就給同一個固定代號
    const b = await req.json().catch(() => null), r = b && b.redirect_uris;
    if (!Array.isArray(r) || !r.length || r.length > 5 || !r.every(x => CALLBACKS.has(x))) return oerr('invalid_redirect_uri', '只接受 Claude 的回呼網址');
    return J({ client_id: DCR_ID, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: 'Claude', redirect_uris: r, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }, 201);
  }
  if (P === '/mcp/authorize' && req.method === 'GET') {
    const bad = checkAuth(Object.fromEntries(u.searchParams), O);
    if (bad) return new Response('不能連接：' + bad, { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    return new Response(null, { status: 302, headers: { location: (env.NT_SITE || 'https://note-things-tutor.pages.dev') + '/mcp-connect' + u.search, 'cache-control': 'no-store' } });
  }
  const D = await X.db(env); if (!D) return J({ error: 'server_error', error_description: '伺服器沒有接資料庫' }, 503);
  if (P === '/mcp/token' && req.method === 'POST') { await tables(D); return token(req, X, env, D); }
  if (P !== '/mcp') return J({ error: 'not_found' }, 404);
  const who = await verify(X, env, X.bearer(req));
  if (!who) return J({ error: 'invalid_token', error_description: '請先連接 Note Things' }, 401, { 'www-authenticate': 'Bearer ' + (X.bearer(req) ? 'error="invalid_token", ' : '') + 'resource_metadata="' + O + '/.well-known/oauth-protected-resource/mcp", scope="handouts"' });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
  if (+req.headers.get('content-length') > MAX_BODY) return J({ jsonrpc: '2.0', id: null, error: { code: -32600, message: '內容太大' } }, 413);
  const raw = await req.text(); if (raw.length > MAX_BODY) return J({ jsonrpc: '2.0', id: null, error: { code: -32600, message: '內容太大' } }, 413);
  let m; try { m = JSON.parse(raw); } catch (e) { return J({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  await tables(D);
  if (Array.isArray(m)) { if (!m.length || m.length > 10) return J({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }, 400);
    const out = []; for (const x of m) { const r = await rpc(D, String(who.w), x); if (r) out.push(r); } return out.length ? J(out) : new Response(null, { status: 202 }); }
  const r = await rpc(D, String(who.w), m); return r ? J(r) : new Response(null, { status: 202 });
}

/* 需要 Note Things 通行證的網址（網站的允許頁、平板收件） */
export async function mcpUser(req, env, c, u, who, X) {
  const D = await X.db(env); if (!D) return J({ ok: false, error: '伺服器沒有接資料庫' }, 503, c);
  await tables(D); const w = String(who.w);
  if (u.pathname === '/mcp/approve' && req.method === 'POST') {
    const p = await req.json().catch(() => ({})), bad = checkAuth(p || {}, u.origin); if (bad) return J({ ok: false, error: bad }, 400, c);
    const code = 'mc.' + rnd(32), r = new URL(p.redirect_uri);
    await D.prepare('INSERT INTO mcp_code (h, who, cid, redir, chal, exp) VALUES (?, ?, ?, ?, ?, ?)').bind(await sha(code), w, p.client_id, p.redirect_uri, p.code_challenge, Date.now() + CODE_MS).run();
    r.searchParams.set('code', code); if (p.state) r.searchParams.set('state', p.state);
    return J({ ok: true, url: r.href }, 200, c);
  }
  if (u.pathname === '/inbox' && req.method === 'GET') {
    const dev = u.searchParams.get('dev') || ''; if (!/^[\w-]{8,40}$/.test(dev)) return J({ ok: false, error: '裝置代號不對' }, 400, c);
    const r = await D.prepare('SELECT id, title, subject, content, t FROM mcp_items WHERE who = ?1 AND t > ?2 AND NOT EXISTS (SELECT 1 FROM mcp_acks a WHERE a.id = mcp_items.id AND a.dev = ?3) ORDER BY t LIMIT 5').bind(w, Date.now() - KEEP_MS, dev).all();
    return J({ ok: true, items: r.results }, 200, c);
  }
  if (u.pathname === '/inbox/ack' && req.method === 'POST') {
    const b = await req.json().catch(() => ({})) || {}; if (!/^[\w-]{8,40}$/.test(b.dev || '')) return J({ ok: false, error: '裝置代號不對' }, 400, c);
    await D.prepare('INSERT INTO mcp_acks (id, dev, name, err, t) SELECT id, ?2, ?3, ?4, ?5 FROM mcp_items WHERE id = ?1 AND who = ?6 ON CONFLICT(id, dev) DO UPDATE SET err = ?4, t = ?5').bind(String(b.id || ''), b.dev, line(b.name || '裝置').slice(0, 20), line(b.err || '').slice(0, 120), Date.now(), w).run();
    return J({ ok: true }, 200, c);
  }
  return J({ ok: false, error: '沒有這個網址' }, 404, c);
}
