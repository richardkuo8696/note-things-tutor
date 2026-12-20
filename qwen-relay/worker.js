/* Note Things 伺服器（Cloudflare Worker，原本的千問中轉站擴充而來）
   為什麼要它（12/20 Richard）：網頁是公開的，金鑰不能放在網頁裡；網頁也不再有任何金鑰輸入欄。
   所以所有 AI 金鑰只存在 Cloudflare 的「秘密變數」，網頁先登入，拿到一張「通行證」，之後所有 AI 請求都經過這裡，由這裡加上金鑰再轉給 Anthropic／千問。
   沒有通行證的人什麼都叫不動；就算通行證外流，也有每分鐘次數與每日花費上限。

   秘密變數（Cloudflare → 這個 Worker → Settings → Variables and Secrets，類型選 Secret）：
     ANTHROPIC_KEY   Claude API 金鑰（sk-ant-…）
     DASHSCOPE_KEY   千問（百煉國際站）API 金鑰
     ALLOWED_EMAILS  可以用 Google 登入的帳號（逗號分隔）
     ACCESS_PASS     通行密碼（App 裡不能用 Google 登入時用；不填＝只能 Google 登入）
   一般變數（可不填）：
     SESSION_SECRET  簽通行證的密鑰（不填就由 ANTHROPIC_KEY 推出來；換掉它＝所有人都要重新登入）
     DAILY_USD       每天（台灣時間）Claude 花費上限，美元，預設 20
     PER_MIN         每分鐘最多幾個 Claude 請求，預設 150
     GOOGLE_CLIENT_ID  Google 登入用戶端 ID（預設是 MIX A web 那個）
     ALLOWED_ORIGINS   允許的網頁來源（逗號分隔）
     WORKSPACE_ID / WS_URL  千問上游（同舊版）
   綁定（可不填，建議填）：
     DB   D1 資料庫：記每天花了多少錢（不填就只記在記憶體，Worker 重啟會歸零，上限比較不準）

   網址：
     POST /auth/google  {credential}  → {token, email, exp}   Google 登入
     POST /auth/pass    {pass}        → {token, exp}          通行密碼登入
     GET  /me                          → 通行證是否有效、今天花了多少
     POST /claude/v1/messages          → 轉給 Anthropic（串流原樣回傳）
     GET  /ping?p=通行證 ／ /ws?p=通行證  → 千問（同舊版；p 也接受通行密碼，舊頁面照樣能用）
     GET/PUT/DELETE /files…            → 雲端空間（R2，綁定 FILES；做法在 files.js）
     POST /ocr ／ /ocr/sum              → 文字辨識（千問 qwen-vl-ocr／qwen-flash，金鑰同 DASHSCOPE_KEY；做法在 ocr.js），花費算進同一個每日上限 */

import { files } from './files.js';
import { ocr } from './ocr.js';

const DEF_CID = '728866418475-m7dno0bq9hv88nf3kot4150eru8gsl8h.apps.googleusercontent.com';
const DEF_ORIGINS = ['https://richardkuo8696.github.io', '*.note-things-tutor.pages.dev', 'https://appassets.androidplatform.net', 'http://localhost', 'http://127.0.0.1'];
const MODELS = {   // 美元／百萬 token：輸入、輸出、快取讀；快取寫＝輸入 × 1.25。只放行這幾個。
  'claude-opus-5-5': [4, 20, 0.2], 'claude-sonnet-5-5': [2, 10, 0.1], 'claude-haiku-5-5': [0.1, 0.5, 0.01] };
const SEARCH_USD = 0.01;   // 網路搜尋每次
const MAX_TOKENS = 32000;
const SESSION_DAYS = 30;

/* ---------- 小工具 ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const twDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
function cors(req, env) {
  const o = req.headers.get('origin') || '';
  const list = env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean) : DEF_ORIGINS;
  const ok = list.some(a => o === a || (/^http:\/\/(localhost|127\.0\.0\.1)$/.test(a) && o.startsWith(a + ':')) || (a.startsWith('*.') && o.startsWith('https://') && (o.endsWith(a.slice(1)) || o === 'https://' + a.slice(2))));
  return { 'access-control-allow-origin': ok ? o : list[0], vary: 'origin', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'authorization,content-type,anthropic-version,anthropic-beta', 'access-control-max-age': '86400' };
}
const json = (c, o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...c } });
const same = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/* ---------- 通行證：v1.<內容>.<簽章>（HMAC-SHA256） ---------- */
let hk = null, hkFor = '';
/* 簽章用的密鑰：有 SESSION_SECRET 就用它；沒有就從 ANTHROPIC_KEY 推出一把（少設一個變數；換 Claude 金鑰＝大家重新登入） */
const secretOf = env => env.SESSION_SECRET || (env.ANTHROPIC_KEY ? 'nt-session|' + env.ANTHROPIC_KEY : '');
async function hmacKey(env) { const sec = secretOf(env); if (hk && hkFor === sec) return hk; hkFor = sec;
  const raw = env.SESSION_SECRET ? enc.encode(sec) : await crypto.subtle.digest('SHA-256', enc.encode(sec));
  hk = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); return hk; }
async function issue(env, who) { const exp = Date.now() + SESSION_DAYS * 864e5; const body = b64u(enc.encode(JSON.stringify({ w: who, x: exp })));
  const sig = b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode('v1.' + body))); return { token: 'v1.' + body + '.' + sig, exp }; }
async function check(env, tok) {
  if (!tok || !secretOf(env)) return null; const p = String(tok).split('.'); if (p.length !== 3 || p[0] !== 'v1') return null;
  let ok = false; try { ok = await crypto.subtle.verify('HMAC', await hmacKey(env), unb64u(p[2]), enc.encode('v1.' + p[1])); } catch (e) { return null; }
  if (!ok) return null; let o; try { o = JSON.parse(dec.decode(unb64u(p[1]))); } catch (e) { return null; }
  return o && o.x > Date.now() ? o : null;
}
const bearer = req => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();

/* ---------- Google 登入：驗 ID token 的簽章、對象、帳號 ---------- */
let jwks = null, jwksT = 0;
async function googleKeys() { if (jwks && Date.now() - jwksT < 3600e3) return jwks;
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs'); jwks = (await r.json()).keys || []; jwksT = Date.now(); return jwks; }
async function verifyGoogle(env, cred) {
  const p = String(cred || '').split('.'); if (p.length !== 3) throw new Error('登入資料格式不對');
  const head = JSON.parse(dec.decode(unb64u(p[0]))), pl = JSON.parse(dec.decode(unb64u(p[1])));
  const jwk = (await googleKeys()).find(k => k.kid === head.kid); if (!jwk || head.alg !== 'RS256') throw new Error('Google 簽章金鑰對不上');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(p[2]), enc.encode(p[0] + '.' + p[1]))) throw new Error('Google 簽章不對');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(pl.iss)) throw new Error('不是 Google 發的');
  if (pl.aud !== (env.GOOGLE_CLIENT_ID || DEF_CID)) throw new Error('不是這個網站的登入');
  if (!(pl.exp * 1000 > Date.now())) throw new Error('登入已過期，再按一次');
  if (!pl.email_verified) throw new Error('這個 Google 帳號的信箱沒有驗證');
  const allow = String(env.ALLOWED_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (!allow.includes(String(pl.email).toLowerCase())) throw new Error('這個帳號沒有使用權限');
  return String(pl.email).toLowerCase();
}

/* ---------- 次數與花費上限 ---------- */
const M = { day: '', usd: 0, n: 0, min: 0, mn: 0, synced: 0, ready: false };
const cap = env => +env.DAILY_USD > 0 ? +env.DAILY_USD : 20, perMin = env => +env.PER_MIN > 0 ? +env.PER_MIN : 150;
async function db(env) { if (!env.DB) return null; if (!M.ready) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS spend (day TEXT PRIMARY KEY, usd REAL NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0)').run(); M.ready = true; } return env.DB; }
async function sync(env) { const d = twDay(); if (M.day !== d) { M.day = d; M.usd = 0; M.n = 0; }
  const D = await db(env); if (!D) return; const r = await D.prepare('SELECT usd, n FROM spend WHERE day = ?').bind(d).first();
  if (r) { M.usd = Math.max(M.usd, r.usd); M.n = Math.max(M.n, r.n); } M.synced = Date.now(); }
async function add(env, usd) { const d = twDay(); if (M.day !== d) { M.day = d; M.usd = 0; M.n = 0; } M.usd += usd; M.n++;
  const D = await db(env); if (!D) return;
  await D.prepare('INSERT INTO spend (day, usd, n) VALUES (?, ?, 1) ON CONFLICT(day) DO UPDATE SET usd = usd + excluded.usd, n = n + 1').bind(d, usd).run(); }
function costOf(model, u) { const p = MODELS[model]; if (!p || !u) return 0;
  const cw = u.cache_creation_input_tokens || 0, cr = u.cache_read_input_tokens || 0;
  return ((u.input_tokens || 0) * p[0] + cw * p[0] * 1.25 + cr * p[2] + (u.output_tokens || 0) * p[1]) / 1e6
    + ((u.server_tool_use && u.server_tool_use.web_search_requests) || 0) * SEARCH_USD; }
/* 串流邊轉邊看：message_start 帶輸入用量、message_delta 帶輸出用量（累計值） */
async function meter(stream, model, env) { const rd = stream.getReader(); let buf = '', u = {};
  const take = blk => { const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) return;
    let j; try { j = JSON.parse(d); } catch (e) { return; }
    if (j.type === 'message_start' && j.message && j.message.usage) u = { ...u, ...j.message.usage };
    else if (j.type === 'message_delta' && j.usage) u = { ...u, ...j.usage }; };
  try { for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { take(buf.slice(0, i)); buf = buf.slice(i + 2); } } } catch (e) {}
  if (buf) take(buf); await add(env, costOf(model, u)); }

/* ---------- Claude ---------- */
async function claude(req, env, ctx, c, path) {
  if (path !== '/v1/messages') return json(c, { error: { type: 'not_allowed', message: '伺服器只開放 /v1/messages' } }, 404);
  if (!env.ANTHROPIC_KEY) return json(c, { error: { type: 'server', message: '伺服器還沒設定 ANTHROPIC_KEY' } }, 500);
  const raw = await req.text(); let body = {}; try { body = JSON.parse(raw || '{}'); } catch (e) { return json(c, { error: { type: 'invalid_request_error', message: '內容不是 JSON' } }, 400); }
  const warm = !body.model;   // 預熱（body 是 {}）：照樣轉給 Anthropic 換一個 400，把 Worker→Anthropic 的連線暖好；不算錢
  if (!warm) {
    if (!MODELS[body.model]) return json(c, { error: { type: 'not_allowed', message: '這個模型不開放：' + body.model } }, 400);
    if (+body.max_tokens > MAX_TOKENS) body.max_tokens = MAX_TOKENS;
    const m = Math.floor(Date.now() / 60000); if (M.min !== m) { M.min = m; M.mn = 0; }
    if (++M.mn > perMin(env)) return json(c, { error: { type: 'rate_limit_error', message: '一分鐘內請求太多，稍等一下' } }, 429);
  }
  const syncP = !warm && Date.now() - M.synced > 15000 ? sync(env).catch(() => {}) : null;   // 跟上游請求同時跑，不多等
  if (!warm && M.day === twDay() && M.usd >= cap(env)) return json(c, { error: { type: 'rate_limit_error', message: '今天的 AI 花費已到上限（US$' + cap(env) + '），明天再用或到伺服器調高 DAILY_USD' } }, 429);
  const h = { 'x-api-key': env.ANTHROPIC_KEY, 'anthropic-version': req.headers.get('anthropic-version') || '2023-06-01', 'content-type': 'application/json' };
  const beta = req.headers.get('anthropic-beta'); if (beta) h['anthropic-beta'] = beta;
  const up = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: h, body: warm ? raw : JSON.stringify(body) });
  if (syncP) { await syncP; if (M.usd >= cap(env)) { try { up.body && up.body.cancel(); } catch (e) {} return json(c, { error: { type: 'rate_limit_error', message: '今天的 AI 花費已到上限（US$' + cap(env) + '）' } }, 429); } }
  if (up.status === 401 || up.status === 403) { try { up.body && up.body.cancel(); } catch (e) {} return json(c, { error: { type: 'server_key', message: '伺服器上的 Claude 金鑰無效或沒有權限（' + up.status + '），請到 Cloudflare 檢查 ANTHROPIC_KEY' } }, 502); }   // 不回 401：401 只代表「你沒登入」
  const out = { 'content-type': up.headers.get('content-type') || 'application/json', 'cache-control': 'no-store', ...c };
  const rid = up.headers.get('request-id'); if (rid) out['request-id'] = rid;
  if (warm || !up.ok || !up.body) return new Response(up.body, { status: up.status, headers: out });
  if (body.stream) { const [a, b] = up.body.tee(); ctx.waitUntil(meter(b, body.model, env)); return new Response(a, { status: up.status, headers: out }); }
  const t = await up.text(); try { ctx.waitUntil(add(env, costOf(body.model, JSON.parse(t).usage))); } catch (e) {}
  return new Response(t, { status: up.status, headers: out });
}

/* ---------- 千問（同舊版） ---------- */
function upstream(env) {
  if (env.WS_URL) return env.WS_URL.replace(/^wss:/, 'https:');
  if (env.WORKSPACE_ID) return 'https://' + env.WORKSPACE_ID.trim() + '.ap-southeast-1.maas.aliyuncs.com/api-ws/v1/inference';
  return 'https://dashscope-intl.aliyuncs.com/api-ws/v1/inference';
}
const connect = env => fetch(upstream(env), { headers: { Upgrade: 'websocket', Authorization: 'bearer ' + String(env.DASHSCOPE_KEY || '').trim(), 'X-DashScope-DataInspection': 'enable' } });
const safeCode = c => (c === 1000 || (c >= 3000 && c <= 4999)) ? c : 1000;
async function qwen(req, env, c, u) {
  if (!env.DASHSCOPE_KEY) return json(c, { ok: false, error: '伺服器還沒設定 DASHSCOPE_KEY' }, 500);
  if (u.pathname === '/ping') {
    const t0 = Date.now(); let r;
    try { r = await connect(env); } catch (e) { return json(c, { ok: false, error: '連不到千問：' + e.message }); }
    const ws = r.webSocket; if (ws) { ws.accept(); ws.close(1000, 'ping'); }
    return json(c, { ok: !!ws, status: r.status, ms: Date.now() - t0, claude: !!env.ANTHROPIC_KEY, error: ws ? '' : (r.status === 401 || r.status === 403 ? '千問金鑰不對或沒有權限（' + r.status + '）' : '千問回 ' + r.status) });
  }
  if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json(c, { ok: false, error: '/ws 要用 WebSocket 連' }, 426);
  const pair = new WebSocketPair(); const client = pair[0], server = pair[1]; server.accept();
  let up = null;
  try { const r = await connect(env); up = r.webSocket; if (!up) { server.close(4000 + Math.min(999, r.status || 0), '千問拒絕連線 ' + r.status); return new Response(null, { status: 101, webSocket: client }); } }
  catch (e) { server.close(4000, '連不到千問'); return new Response(null, { status: 101, webSocket: client }); }
  up.accept();
  const closeBoth = (code, reason) => { try { server.close(safeCode(code), String(reason || '').slice(0, 30)); } catch (e) {} try { up.close(safeCode(code), String(reason || '').slice(0, 30)); } catch (e) {} };
  server.addEventListener('message', e => { try { up.send(e.data); } catch (x) { closeBoth(4001, '轉送失敗'); } });
  up.addEventListener('message', e => { try { server.send(e.data); } catch (x) {} });
  server.addEventListener('close', e => closeBoth(e.code, e.reason));
  up.addEventListener('close', e => closeBoth(e.code, e.reason));
  server.addEventListener('error', () => closeBoth(4002, '網頁端錯誤'));
  up.addEventListener('error', () => closeBoth(4003, '千問端錯誤'));
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), c = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { headers: c });
    const pass = String(env.ACCESS_PASS || '');
    try {
      if (u.pathname === '/auth/google' && req.method === 'POST') {
        if (!secretOf(env)) return json(c, { ok: false, error: '伺服器還沒設定 ANTHROPIC_KEY' }, 500);
        const { credential } = await req.json().catch(() => ({}));
        let email; try { email = await verifyGoogle(env, credential); } catch (e) { return json(c, { ok: false, error: e.message }, 403); }
        return json(c, { ok: true, email, ...await issue(env, email) });
      }
      if (u.pathname === '/auth/pass' && req.method === 'POST') {
        if (!secretOf(env)) return json(c, { ok: false, error: '伺服器還沒設定 ANTHROPIC_KEY' }, 500);
        const { pass: p } = await req.json().catch(() => ({}));
        await new Promise(r => setTimeout(r, 400));   // 猜密碼變慢
        if (!pass || !same(p || '', pass)) return json(c, { ok: false, error: '通行密碼不對' }, 403);
        return json(c, { ok: true, ...await issue(env, 'pass') });
      }
      // 下面都要通行證（千問的舊網址也接受通行密碼）
      const q = u.searchParams.get('p') || '';
      const who = await check(env, bearer(req) || q) || (pass && q && same(q, pass) ? { w: 'pass' } : null);
      if (!who) return json(c, { ok: false, error: '請先登入', login: true }, 401);
      if (u.pathname === '/me') { await sync(env).catch(() => {}); return json(c, { ok: true, who: who.w, exp: who.x || 0, today: { usd: +M.usd.toFixed(4), n: M.n, cap: cap(env) }, d1: !!env.DB, claude: !!env.ANTHROPIC_KEY, qwen: !!env.DASHSCOPE_KEY }); }
      if (u.pathname.startsWith('/claude/') && req.method === 'POST') return await claude(req, env, ctx, c, u.pathname.slice(7));
      if (u.pathname === '/ping' || u.pathname === '/ws') return await qwen(req, env, c, u);
      if (u.pathname === '/files' || u.pathname.startsWith('/files/')) return await files(req, env, c, u, who);   // 雲端空間（files.js）
      if (u.pathname === '/ocr' || u.pathname === '/ocr/sum') return await ocr(req, env, c, u, {   // 文字辨識（ocr.js）：跟 Claude 共用每日花費上限
        over: async () => { if (Date.now() - M.synced > 15000) await sync(env).catch(() => {}); return M.day === twDay() && M.usd >= cap(env) ? cap(env) : 0; },
        add: usd => usd > 0 ? add(env, usd).catch(() => {}) : null });
      return json(c, { ok: false, error: '沒有這個網址' }, 404);
    } catch (e) { return json(c, { ok: false, error: '伺服器錯誤：' + e.message }, 500); }
  }
};
