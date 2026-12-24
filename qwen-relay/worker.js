/* Note Things 伺服器（Cloudflare Worker，原本的千問中轉站擴充而來）
   為什麼要它（12/20 Richard）：網頁是公開的，金鑰不能放在網頁裡；網頁也不再有任何金鑰輸入欄。
   所以所有 AI 金鑰只存在 Cloudflare 的「秘密變數」，網頁先登入，拿到一張「通行證」，之後所有 AI 請求都經過這裡，由這裡加上金鑰再轉給 Anthropic／千問。

   12/20 稽核後的修正（thread「找出 MIX A 二十個漏洞」）：
   - 花費上限改成「先預扣、後結算」，記在 D1（全域，一筆 SQL 原子加減），同時送出的請求也擋得住（以前只算已結束的、各台伺服器各算各的）。
   - 千問語音也記花費（聽寫按送上來的音訊秒數、念稿按字數），每天台灣時間上限 QWEN_DAILY_USD（預設 US$5），到了就斷線；單一連線最長 2 小時。
   - Claude 請求只轉送白名單欄位與工具（自訂工具＋網路搜尋），不轉 anthropic-beta 標頭，避免開到計價沒算到的加價功能。
   - 通行密碼：同一個 IP 一小時猜錯 8 次、全站猜錯 40 次就暫停密碼登入；網址 ?p= 不再收通行密碼（只收通行證）；密碼登入有自己的雲端資料夾。
   - 通行證可以撤銷：POST /auth/logout 讓這一張失效，{all:true} 讓這個帳號所有裝置失效。

   秘密變數（Cloudflare → 這個 Worker → Settings → Variables and Secrets，類型選 Secret）：
     ANTHROPIC_KEY   Claude API 金鑰（sk-ant-…）
     DASHSCOPE_KEY   千問（百煉國際站）API 金鑰
     ALLOWED_EMAILS  可以用 Google 登入的帳號（逗號分隔）
     ACCESS_PASS     通行密碼（App 裡不能用 Google 登入時用；不填＝只能 Google 登入）
     SESSION_SECRET  簽通行證的密鑰（強烈建議設：不設就由 ANTHROPIC_KEY 推出來，換 Claude 金鑰＝大家重新登入）
   一般變數（可不填）：
     DAILY_USD       每天（台灣時間）Claude 花費上限，美元，預設 20
     QWEN_DAILY_USD  每天（台灣時間）千問語音花費上限，美元，預設 5
     PER_MIN         每分鐘最多幾個 Claude 請求（每台伺服器），預設 150
     GOOGLE_CLIENT_ID  Google 登入用戶端 ID（預設是 MIX A web 那個）
     ALLOWED_ORIGINS   允許的網頁來源（逗號分隔）
     LEGACY_PASS_URL   設 1＝舊頁面還能在網址 ?p= 放通行密碼（不建議：網址會進紀錄）
     WORKSPACE_ID / WS_URL  千問上游（同舊版）
   綁定（建議一定要有）：
     DB   D1 資料庫：花費、撤銷名單、猜密碼次數（沒有就只記在記憶體，Worker 重啟會歸零，上限比較不準）

   網址：
     POST /auth/google  {credential}  → {token, email, exp}   Google 登入
     POST /auth/pass    {pass}        → {token, exp}          通行密碼登入
     POST /auth/logout  {all?}        → 這張通行證（或這個帳號全部）失效
     GET  /me[?lite=1]                 → 通行證是否有效、今天花了多少（lite＝不查花費，網站閘門用）
     POST /claude/v1/messages          → 轉給 Anthropic（串流原樣回傳）
     GET  /ping?p=通行證 ／ /ws?p=通行證  → 千問
     GET/PUT/DELETE /files…            → 雲端空間（R2，綁定 FILES；做法在 files.js）
     POST /ocr ／ /ocr/sum              → 文字辨識（千問 qwen-vl-ocr／qwen-flash，金鑰同 DASHSCOPE_KEY；做法在 ocr.js），花費算進 Claude 同一個每日上限
     /mcp、/.well-known/oauth-*         → Claude 連接器：在 Claude App 把講義送到平板（mcp.js）；平板用 GET /inbox、POST /inbox/ack 收
     GET  /usage                        → 這個帳號今天／本月的 AI 用量點數與各項明細（usage.js 的說明）

   AI 用量點數（12/20 Richard：「一點就當作一塊錢的費用」）：
     每一筆實際花費（Claude 各模型 token 含快取、網路搜尋、千問聽寫、念稿、OCR）照帳號、日期、項目記在 D1 的 ledger 表，
     點數＝美元 × 匯率（USD_TWD，預設見 usage.js 的 USD_TWD）÷ 每點台幣（1）。上限開關：USER_DAY_PTS／USER_MONTH_PTS（不填或 0＝無上限，目前測試期不填）。 */

import { files } from './files.js';
import { ocr } from './ocr.js';
import { mcpPublic, mcpUser } from './mcp.js';
import { record, usageReport, pointsOver, claudeItem, CLAUDE_PRICE, SEARCH_USD, QW_PRICE } from './usage.js';

const DEF_CID = '728866418475-m7dno0bq9hv88nf3kot4150eru8gsl8h.apps.googleusercontent.com';
const DEF_ORIGINS = ['https://richardkuo8696.github.io', '*.note-things-tutor.pages.dev', 'https://appassets.androidplatform.net', 'notethings://localhost' /* iPad 版 ios/ */, 'http://localhost', 'http://127.0.0.1'];
const MODELS = CLAUDE_PRICE;   // 只放行這幾個；單價在 usage.js
const MAX_TOKENS = 32000;
const SESSION_DAYS = 30;
const QW_MAX_MS = 2 * 3600e3, QW_FLUSH_MS = 15000, QW_MAX_SOCKETS = 12;
/* Claude 請求只轉送這些欄位（App 實際用到的）；其他欄位一律拒絕，免得開到計價沒算到的功能 */
const BODY_KEYS = new Set(['model', 'max_tokens', 'messages', 'system', 'stream', 'tools', 'tool_choice', 'thinking', 'temperature', 'top_p', 'top_k', 'stop_sequences', 'metadata', 'output_config', 'output_format', 'cache_control']);

/* ---------- 小工具 ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const twDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const hex = u => [...new Uint8Array(u)].map(b => b.toString(16).padStart(2, '0')).join('');
function cors(req, env) {
  const o = req.headers.get('origin') || '';
  const list = env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean) : DEF_ORIGINS;
  const ok = list.some(a => o === a || (/^http:\/\/(localhost|127\.0\.0\.1)$/.test(a) && o.startsWith(a + ':')) || (a.startsWith('*.') && o.startsWith('https://') && (o.endsWith(a.slice(1)) || o === 'https://' + a.slice(2))));
  return { 'access-control-allow-origin': ok ? o : list[0], vary: 'origin', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'authorization,content-type,anthropic-version', 'access-control-max-age': '86400' };
}
const json = (c, o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...c } });
/* 比對密碼：先各自雜湊成固定長度再逐位比，不從長度或提早結束洩漏資訊 */
async function same(a, b) {
  const [x, y] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode('nt|' + String(a))), crypto.subtle.digest('SHA-256', enc.encode('nt|' + String(b)))]);
  const u = new Uint8Array(x), v = new Uint8Array(y); let d = 0; for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i]; return d === 0;
}

/* ---------- D1：花費、撤銷名單、猜密碼次數 ---------- */
let dbReady = false;
async function db(env) {
  if (!env.DB) return null;
  if (!dbReady) {
    await env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS spend (day TEXT PRIMARY KEY, usd REAL NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS revoked (j TEXT PRIMARY KEY, exp INTEGER NOT NULL)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS sess_min (who TEXT PRIMARY KEY, v INTEGER NOT NULL)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS fails (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)')]);
    dbReady = true;
  }
  return env.DB;
}

/* ---------- 花費：先預扣、後結算（key＝台灣日期；千問用 qw:日期） ---------- */
const MEM = {};   // 沒有 D1 時的備援（只在這台伺服器）
const claudeCap = env => +env.DAILY_USD > 0 ? +env.DAILY_USD : 20;
const qwenCap = env => +env.QWEN_DAILY_USD > 0 ? +env.QWEN_DAILY_USD : 5;
const perMin = env => +env.PER_MIN > 0 ? +env.PER_MIN : 150;
/* 加（或減）一筆，回傳加完之後今天的總額。D1 的單一 SQL 是原子的，所有伺服器共用同一個數字。 */
async function bump(env, key, usd, n) {
  const D = await db(env);
  if (!D) { const m = MEM[key] = MEM[key] || { usd: 0, n: 0 }; m.usd += usd; m.n += n; return m.usd; }
  const r = await D.prepare('INSERT INTO spend (day, usd, n) VALUES (?1, ?2, ?3) ON CONFLICT(day) DO UPDATE SET usd = usd + ?2, n = n + ?3 RETURNING usd').bind(key, usd, n).first();
  return r ? +r.usd : 0;
}
async function today(env, key) {
  const D = await db(env); if (!D) { const m = MEM[key] || { usd: 0, n: 0 }; return { usd: m.usd, n: m.n }; }
  const r = await D.prepare('SELECT usd, n FROM spend WHERE day = ?').bind(key).first(); return { usd: r ? +r.usd : 0, n: r ? +r.n : 0 };
}
const costOf = (model, u) => claudeItem(model, u).usd;
/* 預扣額：輸入以「字數」當 token（中文大約一字一 token，偏保守），全部當快取寫入價（1 小時快取＝輸入 × 2）；輸出以 max_tokens 計；網路搜尋以 max_uses 計。Haiku 超過 10 萬 token 用長文單價 */
function reserveOf(body, rawLen) {
  const P = MODELS[body.model]; const inTok = Math.min(400000, rawLen / 1.5), p = P.long && inTok > P.long.over ? P.long : P;
  let s = (inTok * p.i * 2 + (body.max_tokens === 0 ? 0 : (+body.max_tokens || 4096)) * p.o) / 1e6;   // max_tokens 0＝只寫快取（分鏡預熱），沒有輸出
  (body.tools || []).forEach(t => { if (t && /^web_search/.test(t.type || '')) s += (+t.max_uses || 5) * SEARCH_USD; });
  return s;
}
/* 串流邊轉邊看：message_start 帶輸入用量、message_delta 帶輸出用量（累計值） */
async function meter(stream, model) { const rd = stream.getReader(); let buf = '', u = {};
  const take = blk => { const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) return;
    let j; try { j = JSON.parse(d); } catch (e) { return; }
    if (j.type === 'message_start' && j.message && j.message.usage) u = { ...u, ...j.message.usage };
    else if (j.type === 'message_delta' && j.usage) u = { ...u, ...j.usage };
    else if (j.type === 'message_stop') u.__done = 1; };
  try { for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { take(buf.slice(0, i)); buf = buf.slice(i + 2); } } } catch (e) {}
  if (buf) take(buf); return u; }

/* ---------- 通行證：v1.<內容>.<簽章>（HMAC-SHA256）；內容 {w 誰, x 到期, i 發出時間, j 編號} ---------- */
let hk = null, hkFor = '';
const secretOf = env => env.SESSION_SECRET || (env.ANTHROPIC_KEY ? 'nt-session|' + env.ANTHROPIC_KEY : '');
async function hmacKey(env) { const sec = secretOf(env); if (hk && hkFor === sec) return hk; hkFor = sec;
  const raw = env.SESSION_SECRET ? enc.encode(sec) : await crypto.subtle.digest('SHA-256', enc.encode(sec));
  hk = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); return hk; }
async function issue(env, who) { const now = Date.now(), exp = now + SESSION_DAYS * 864e5;
  const body = b64u(enc.encode(JSON.stringify({ w: who, x: exp, i: now, j: hex(crypto.getRandomValues(new Uint8Array(9))) })));
  const sig = b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode('v1.' + body))); return { token: 'v1.' + body + '.' + sig, exp }; }
async function check(env, tok) {
  if (!tok || !secretOf(env)) return null; const p = String(tok).split('.'); if (p.length !== 3 || p[0] !== 'v1') return null;
  let ok = false; try { ok = await crypto.subtle.verify('HMAC', await hmacKey(env), unb64u(p[2]), enc.encode('v1.' + p[1])); } catch (e) { return null; }
  if (!ok) return null; let o; try { o = JSON.parse(dec.decode(unb64u(p[1]))); } catch (e) { return null; }
  return o && o.x > Date.now() ? o : null;
}
/* 撤銷：這一張（revoked.j）或這個帳號某個時間以前發的全部（sess_min.v）。每張通行證每台伺服器最多每分鐘查一次 D1。 */
const live = new Map();
async function notRevoked(env, o) {
  const D = await db(env); if (!D) return true;
  const k = (o.j || '') + '|' + o.w, c = live.get(k); if (c && Date.now() - c.t < 60e3) return c.ok;
  const r = await D.prepare('SELECT (SELECT v FROM sess_min WHERE who = ?1) AS m, (SELECT 1 FROM revoked WHERE j = ?2) AS r').bind(String(o.w), String(o.j || '-')).first();
  const issued = o.i || (o.x - SESSION_DAYS * 864e5);
  const ok = !(r && r.r) && !(r && r.m && issued < +r.m);
  if (live.size > 2000) live.clear(); live.set(k, { ok, t: Date.now() }); return ok;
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

const allowed = (env, email) => String(env.ALLOWED_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean).includes(String(email).toLowerCase());

/* ---------- 猜密碼次數：同 IP 一小時 8 次、全站一小時 300 次 ----------
   12/20 資安實測：以前是「讀次數 → 等 400ms → 比對 → 錯了才加一」，讀和加分開，同時送 1296 個請求全部讀到 0，
   本機 6.5 秒就把 2 碼密碼試完（每小時 8 次的限制完全沒擋到）。現在先用一筆 SQL 原子加一、拿到加完的數字再決定要不要比對。
   全站上限從 40 提到 300：40 次太容易被別人故意猜錯把你鎖在外面（實測猜錯 40 次後正確密碼也回 429）。 */
const FAILM = new Map();
async function failsOf(env, k) {
  const D = await db(env), now = Date.now();
  if (!D) { const f = FAILM.get(k); return f && now - f.t < 3600e3 ? f.n : 0; }
  const r = await D.prepare('SELECT n, t FROM fails WHERE k = ?').bind(k).first(); return r && now - r.t < 3600e3 ? +r.n : 0;
}
/* 原子加一並回傳加完的次數（一小時視窗）。沒有 D1 時用記憶體（同一台伺服器內是同步的，也是原子的） */
async function hit(env, k) {
  const D = await db(env), now = Date.now();
  if (!D) { const f = FAILM.get(k); if (!f || now - f.t >= 3600e3) { FAILM.set(k, { n: 1, t: now }); return 1; } return ++f.n; }
  const r = await D.prepare('INSERT INTO fails (k, n, t) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ?2 - t >= 3600000 THEN 1 ELSE n + 1 END, t = CASE WHEN ?2 - t >= 3600000 THEN ?2 ELSE t END RETURNING n').bind(k, now).first();
  return r ? +r.n : 1;
}
async function clearFail(env, k) { const D = await db(env); if (!D) { FAILM.delete(k); return; } await D.prepare('DELETE FROM fails WHERE k = ?').bind(k).run(); }
async function addFail(env, k) {
  const D = await db(env), now = Date.now();
  if (!D) { const f = FAILM.get(k); if (!f || now - f.t >= 3600e3) FAILM.set(k, { n: 1, t: now }); else f.n++; return; }
  await D.prepare('INSERT INTO fails (k, n, t) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN ?2 - t >= 3600000 THEN 1 ELSE n + 1 END, t = CASE WHEN ?2 - t >= 3600000 THEN ?2 ELSE t END').bind(k, now).run();
}

/* ---------- Claude ---------- */
const MIN = { m: 0, n: 0 };
function cleanBody(body) {
  for (const k of Object.keys(body)) if (!BODY_KEYS.has(k)) return '不開放的欄位：' + k;
  for (const t of body.tools || []) { if (!t || typeof t !== 'object') return '工具格式不對';
    const ty = t.type || 'custom'; if (ty !== 'custom' && !/^web_search_\d+$/.test(ty)) return '不開放的工具：' + ty; }
  return '';
}
async function claude(req, env, ctx, c, path, gate, who) {
  if (path !== '/v1/messages') return json(c, { error: { type: 'not_allowed', message: '伺服器只開放 /v1/messages' } }, 404);
  if (!env.ANTHROPIC_KEY) return json(c, { error: { type: 'server', message: '伺服器還沒設定 ANTHROPIC_KEY' } }, 500);
  const raw = await req.text(); let body = {}; try { body = JSON.parse(raw || '{}'); } catch (e) { return json(c, { error: { type: 'invalid_request_error', message: '內容不是 JSON' } }, 400); }
  const m = Math.floor(Date.now() / 60000); if (MIN.m !== m) { MIN.m = m; MIN.n = 0; }
  if (++MIN.n > perMin(env)) return json(c, { error: { type: 'rate_limit_error', message: '一分鐘內請求太多，稍等一下' } }, 429);   // 預熱也算
  /* 上面只算這一台伺服器；有綁 Rate Limiting（wrangler.jsonc 的 ratelimits，名稱 RL）就再以帳號做全域限制 */
  if (env.RL) { try { const { success } = await env.RL.limit({ key: 'c:' + who.w }); if (!success) return json(c, { error: { type: 'rate_limit_error', message: '一分鐘內請求太多，稍等一下' } }, 429); } catch (e) {} }
  const warm = !body.model;   // 預熱（body 是 {}）：照樣轉給 Anthropic 換一個 400，把 Worker→Anthropic 的連線暖好；不算錢
  if (warm && Object.keys(body).length) return json(c, { error: { type: 'invalid_request_error', message: '缺 model' } }, 400);
  let reserve = 0, day = '';
  if (!warm) {
    if (!Object.prototype.hasOwnProperty.call(MODELS, body.model)) return json(c, { error: { type: 'not_allowed', message: '這個模型不開放：' + body.model } }, 400);
    const bad = cleanBody(body); if (bad) return json(c, { error: { type: 'not_allowed', message: bad } }, 400);
    if (body.max_tokens === 0) delete body.stream;   // 預熱快取：max_tokens 0 照原樣轉（Anthropic 只寫快取、不產生輸出）
    else if (!(+body.max_tokens > 0) || +body.max_tokens > MAX_TOKENS) body.max_tokens = Math.min(MAX_TOKENS, +body.max_tokens > 0 ? +body.max_tokens : 4096);
    reserve = reserveOf(body, raw.length); day = twDay();
  }
  const h = { 'x-api-key': env.ANTHROPIC_KEY, 'anthropic-version': req.headers.get('anthropic-version') || '2023-06-01', 'content-type': 'application/json' };
  /* 預扣、撤銷檢查跟上游請求同時跑（不多等）；任何一個不通過就取消上游 */
  const ac = new AbortController();
  const resP = warm ? Promise.resolve(0) : bump(env, day, reserve, 0);
  const capP = warm ? Promise.resolve('') : pointsOver(env, who.w).catch(() => '');   // 點數上限（預設關，關著就不查）
  const upP = fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: h, body: warm ? raw : JSON.stringify(body), signal: ac.signal });
  const refund = () => warm ? null : ctx.waitUntil(bump(env, day, -reserve, 0).catch(() => {}));
  let tot = 0, ok = true, capMsg = '';
  try { [tot, ok, capMsg] = await Promise.all([resP, gate, capP]); } catch (e) { ac.abort(); refund(); return json(c, { error: { type: 'server', message: '伺服器記帳失敗，稍後再試' } }, 503); }
  if (!ok) { ac.abort(); refund(); return json(c, { ok: false, error: '登入已失效，請重新登入', login: true }, 401); }
  if (capMsg) { ac.abort(); refund(); return json(c, { error: { type: 'rate_limit_error', message: capMsg }, points: true }, 429); }
  if (!warm && tot > claudeCap(env)) { ac.abort(); refund(); return json(c, { error: { type: 'rate_limit_error', message: '今天的 AI 花費已到上限（US$' + claudeCap(env) + '），明天再用或到伺服器調高 DAILY_USD' } }, 429); }
  let up; try { up = await upP; } catch (e) { refund(); return json(c, { error: { type: 'api_error', message: '連不到 Anthropic：' + e.message } }, 502); }
  if (up.status === 401 || up.status === 403) { try { up.body && up.body.cancel(); } catch (e) {} refund(); return json(c, { error: { type: 'server_key', message: '伺服器上的 Claude 金鑰無效或沒有權限（' + up.status + '），請到 Cloudflare 檢查 ANTHROPIC_KEY' } }, 502); }   // 不回 401：401 只代表「你沒登入」
  const out = { 'content-type': up.headers.get('content-type') || 'application/json', 'cache-control': 'no-store', ...c };
  const rid = up.headers.get('request-id'); if (rid) out['request-id'] = rid;
  if (warm) return new Response(up.body, { status: up.status, headers: out });
  if (!up.ok || !up.body) { refund(); return new Response(up.body, { status: up.status, headers: out }); }
  /* 結算：每日上限那筆改成實際金額；點數帳本（ledger）記一筆實際用量 */
  /* 12/20 資安：串流沒收到 message_stop（使用者中途斷線、Worker 被收掉）時，帳上的輸出量不完整，上游其實還在算；
     這時保留預扣額（以 max_tokens 計），不改成偏低的數字，免得「開長回答就斷線」少記花費。 */
  const settle = u => { const it = claudeItem(body.model, u); if (body.stream && !u.__done && reserve > it.usd) { const add = reserve - it.usd; it.usd = reserve; if (it.rows[0]) it.rows[0].usd += add; }
    return Promise.all([bump(env, day, it.usd - reserve, 1), record(env, who.w, it.rows)]); };
  if (body.stream) { const [a, b] = up.body.tee(); ctx.waitUntil(meter(b, body.model).then(settle).catch(() => {})); return new Response(a, { status: up.status, headers: out }); }
  const t = await up.text(); let usg = null; try { usg = JSON.parse(t).usage; } catch (e) {}
  ctx.waitUntil((usg ? settle(usg) : bump(env, day, 0, 1)).catch(() => {}));
  return new Response(t, { status: up.status, headers: out });
}

/* ---------- 千問：轉送＋記花費 ---------- */
function upstream(env) {
  if (env.WS_URL) return env.WS_URL.replace(/^wss:/, 'https:');
  if (env.WORKSPACE_ID) return 'https://' + env.WORKSPACE_ID.trim() + '.ap-southeast-1.maas.aliyuncs.com/api-ws/v1/inference';
  return 'https://dashscope-intl.aliyuncs.com/api-ws/v1/inference';
}
const connect = env => fetch(upstream(env), { headers: { Upgrade: 'websocket', Authorization: 'bearer ' + String(env.DASHSCOPE_KEY || '').trim(), 'X-DashScope-DataInspection': 'enable' } });
const safeCode = c => (c === 1000 || (c >= 3000 && c <= 4999)) ? c : 1000;
let sockets = 0;
const qwFull = msg => { const pair = new WebSocketPair(); pair[1].accept(); pair[1].close(4429, msg); return new Response(null, { status: 101, webSocket: pair[0] }); };
async function qwen(req, env, ctx, c, u, who) {
  if (!env.DASHSCOPE_KEY) return json(c, { ok: false, error: '伺服器還沒設定 DASHSCOPE_KEY' }, 500);
  const day = 'qw:' + twDay();
  if (u.pathname === '/ping') {
    const t0 = Date.now(); let r;
    try { r = await connect(env); } catch (e) { return json(c, { ok: false, error: '連不到千問：' + e.message }); }
    const ws = r.webSocket; if (ws) { ws.accept(); ws.close(1000, 'ping'); }
    return json(c, { ok: !!ws, status: r.status, ms: Date.now() - t0, claude: !!env.ANTHROPIC_KEY, error: ws ? '' : (r.status === 401 || r.status === 403 ? '千問金鑰不對或沒有權限（' + r.status + '）' : '千問回 ' + r.status) });
  }
  if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json(c, { ok: false, error: '/ws 要用 WebSocket 連' }, 426);
  if ((await today(env, day)).usd >= qwenCap(env)) return qwFull('今日語音額度用完');
  const capMsg = await pointsOver(env, who.w).catch(() => ''); if (capMsg) return qwFull('今日點數用完');
  if (sockets >= QW_MAX_SOCKETS) return qwFull('語音連線太多');
  const pair = new WebSocketPair(); const client = pair[0], server = pair[1]; server.accept();
  let up = null;
  try { const r = await connect(env); up = r.webSocket; if (!up) { server.close(4000 + Math.min(999, r.status || 0), '千問拒絕連線 ' + r.status); return new Response(null, { status: 101, webSocket: client }); } }
  catch (e) { server.close(4000, '連不到千問'); return new Response(null, { status: 101, webSocket: client }); }
  up.accept(); sockets++;
  const t0 = Date.now(); let owe = 0, lastFlush = t0, closed = false;
  /* 點數帳本：聽寫（asr）、念稿（tts）各記一項。先用估計（聽寫按音訊秒數、念稿按字數），
     千問的 task-finished 如果帶 usage（token、秒數或字數），就用實際數字取代這段估計（差額補正，可能是負的）。 */
  const L = { asr: { usd: 0, n: 0, sec: 0, chars: 0, tin: 0, tout: 0 }, tts: { usd: 0, n: 0, sec: 0, chars: 0, tin: 0, tout: 0 } };
  const est = { asr: 0, tts: 0 }, model = { asr: '', tts: '' }, taskKind = new Map();
  const kindOf = m => /asr|paraformer|gummy/i.test(m || '') ? 'asr' : 'tts';
  const closeBoth = (code, reason) => { if (!closed) { closed = true; sockets = Math.max(0, sockets - 1); ctx.waitUntil(flush(true)); }
    try { server.close(safeCode(code), String(reason || '').slice(0, 30)); } catch (e) {} try { up.close(safeCode(code), String(reason || '').slice(0, 30)); } catch (e) {} };
  /* 累積的花費每 15 秒（和斷線時）寫進 D1；超過上限就斷線 */
  async function flush(final) {
    if (!owe && !final) return; const usd = owe; owe = 0; lastFlush = Date.now();
    const rows = ['asr', 'tts'].filter(k => L[k].usd || L[k].n || L[k].sec || L[k].chars).map(k => ({ item: k, ...L[k] }));
    rows.forEach(r => { L[r.item] = { usd: 0, n: 0, sec: 0, chars: 0, tin: 0, tout: 0 }; });
    try { const [tot] = await Promise.all([bump(env, day, usd, final ? 1 : 0), record(env, who.w, rows)]); if (!final && tot >= qwenCap(env)) closeBoth(4429, '今日語音額度用完'); } catch (e) {}
  }
  const tick = () => { const now = Date.now();
    if (now - t0 > QW_MAX_MS) { closeBoth(4408, '語音連線超過 2 小時'); return; }
    if (now - lastFlush > QW_FLUSH_MS) ctx.waitUntil(flush(false)); };
  const add = (k, usd, f) => { owe += usd; L[k].usd += usd; for (const x in f) L[k][x] += f[x]; };
  server.addEventListener('message', e => {
    if (typeof e.data === 'string') { try { const j = JSON.parse(e.data), h = (j && j.header) || {}, pl = (j && j.payload) || {};
      if (h.action === 'run-task') { if (!QW_PRICE.known(pl.model)) { closeBoth(4403, '不開放的語音模型'); return; }   // 12/20 資安實測：以前任何模型名都原樣轉給千問
        const k = kindOf(pl.model); model[k] = String(pl.model || ''); if (h.task_id) taskKind.set(h.task_id, k); L[k].n++; }
      const t = pl.input && pl.input.text; if (typeof t === 'string') { const n = t.replace(/\s/g, '').length, usd = n * QW_PRICE.estTtsChar; est.tts += usd; add('tts', usd, { chars: n }); } } catch (x) {} }
    else { const b = e.data.byteLength || 0, sec = b / 32000, usd = sec * QW_PRICE.estAsrSec; est.asr += usd; add('asr', usd, { sec }); }   // 16k 16 位元 PCM＝每秒 32000 位元組
    try { up.send(e.data); } catch (x) { closeBoth(4001, '轉送失敗'); return; } tick(); });
  up.addEventListener('message', e => {
    if (typeof e.data === 'string' && e.data.indexOf('"usage"') >= 0) { try { const j = JSON.parse(e.data), h = j.header || {}, us = j.payload && j.payload.usage;
      if (h.event === 'task-finished' && us) { const k = taskKind.get(h.task_id) || 'asr', real = QW_PRICE.of(model[k], k, us);
        if (real) { add(k, real.usd - est[k], { tin: real.tin, tout: real.tout }); est[k] = 0; } } } catch (x) {} }
    try { server.send(e.data); } catch (x) {} });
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
      const X = { db, hmacKey, notRevoked, allowed, bearer };
      if (secretOf(env)) { const r = await mcpPublic(req, env, u, X); if (r) return r; }   // Claude 連接器（mcp.js）：用自己的權杖，不收通行證
      if (u.pathname === '/auth/google' && req.method === 'POST') {
        if (!secretOf(env)) return json(c, { ok: false, error: '伺服器還沒設定 ANTHROPIC_KEY' }, 500);
        const { credential } = await req.json().catch(() => ({}));
        let email; try { email = await verifyGoogle(env, credential); } catch (e) { return json(c, { ok: false, error: e.message }, 403); }
        return json(c, { ok: true, email, ...await issue(env, email) });
      }
      if (u.pathname === '/auth/pass' && req.method === 'POST') {
        if (!secretOf(env)) return json(c, { ok: false, error: '伺服器還沒設定 ANTHROPIC_KEY' }, 500);
        const ip = req.headers.get('cf-connecting-ip') || 'x';
        /* 每一次嘗試都先原子加一（同時送也一個一個算），超過才擋；猜對就清掉這個 IP 的次數 */
        const [fi, fa] = await Promise.all([hit(env, 'ip:' + ip), failsOf(env, 'all')]);
        if (fi > 8 || fa >= 300) return json(c, { ok: false, error: '密碼錯太多次，請一小時後再試，或改用 Google 登入' }, 429);
        const { pass: p } = await req.json().catch(() => ({}));
        await new Promise(r => setTimeout(r, 400));   // 猜密碼變慢
        if (!pass || !await same(p || '', pass)) { await addFail(env, 'all').catch(() => {}); return json(c, { ok: false, error: '通行密碼不對' }, 403); }
        ctx.waitUntil(clearFail(env, 'ip:' + ip).catch(() => {}));
        return json(c, { ok: true, ...await issue(env, 'pass') });
      }
      // 下面都要通行證（網址 ?p= 只給 WebSocket 用，因為瀏覽器的 WebSocket 不能帶標頭）
      /* 12/20 資安實測：以前任何網址都收 ?p=通行證（/me、/files 實測都回 200），通行證會留在日誌與瀏覽紀錄。現在只有 WebSocket 用的 /ws、/ping 收。 */
      const q = (u.pathname === '/ws' || u.pathname === '/ping') ? (u.searchParams.get('p') || '') : '';
      let who = await check(env, bearer(req) || q);
      /* Google 帳號被拿出 ALLOWED_EMAILS 就立刻失效（以前要等通行證 30 天到期） */
      if (who && who.w !== 'pass' && !allowed(env, who.w)) who = null;
      if (!who && env.LEGACY_PASS_URL === '1' && pass && q && await same(q, pass)) who = { w: 'pass', x: 0, legacy: 1 };
      if (!who) return json(c, { ok: false, error: '請先登入', login: true }, 401);
      const gate = who.legacy ? Promise.resolve(true) : notRevoked(env, who);
      if (u.pathname.startsWith('/claude/') && req.method === 'POST') return await claude(req, env, ctx, c, u.pathname.slice(7), gate, who);
      if (!await gate) return json(c, { ok: false, error: '登入已失效，請重新登入', login: true }, 401);
      if (u.pathname === '/auth/logout' && req.method === 'POST') {
        const { all } = await req.json().catch(() => ({})); const D = await db(env);
        if (D && all) await D.prepare('INSERT INTO sess_min (who, v) VALUES (?1, ?2) ON CONFLICT(who) DO UPDATE SET v = ?2').bind(String(who.w), Date.now()).run();
        else if (D && who.j) await D.batch([D.prepare('INSERT OR IGNORE INTO revoked (j, exp) VALUES (?, ?)').bind(who.j, who.x), D.prepare('DELETE FROM revoked WHERE exp < ?').bind(Date.now())]);
        live.clear(); return json(c, { ok: true });
      }
      if (u.pathname === '/me') {
        if (u.searchParams.get('lite')) return json(c, { ok: true, who: who.w, exp: who.x || 0 });
        const [a, b] = await Promise.all([today(env, twDay()), today(env, 'qw:' + twDay())]);
        return json(c, { ok: true, who: who.w, exp: who.x || 0, today: { usd: +a.usd.toFixed(4), n: a.n, cap: claudeCap(env) }, voice: { usd: +b.usd.toFixed(4), cap: qwenCap(env) }, d1: !!env.DB, claude: !!env.ANTHROPIC_KEY, qwen: !!env.DASHSCOPE_KEY });
      }
      if (u.pathname === '/mcp/approve' || u.pathname === '/inbox' || u.pathname.startsWith('/inbox/')) return await mcpUser(req, env, c, u, who, X);   // Claude 送來的講義（mcp.js）
      if (u.pathname === '/usage') return json(c, await usageReport(env, who.w, u));   // AI 用量點數（usage.js）
      if (u.pathname === '/ping' || u.pathname === '/ws') return await qwen(req, env, ctx, c, u, who);
      if (u.pathname === '/files' || u.pathname.startsWith('/files/')) return await files(req, env, c, u, who);   // 雲端空間（files.js）
      if (u.pathname === '/ocr' || u.pathname === '/ocr/sum') return await ocr(req, env, c, u, {   // 文字辨識（ocr.js）：跟 Claude 共用每日花費上限（D1 全域）
        over: async () => (await pointsOver(env, who.w).catch(() => '')) || ((await today(env, twDay())).usd >= claudeCap(env) ? '今天的 AI 花費已到上限（US$' + claudeCap(env) + '），明天再辨識' : ''),
        add: (usd, row) => usd > 0 ? ctx.waitUntil(Promise.all([bump(env, twDay(), usd, 1), row ? record(env, who.w, [{ ...row, usd }]) : null]).catch(() => {})) : null });
      return json(c, { ok: false, error: '沒有這個網址' }, 404);
    } catch (e) { console.error(e); return json(c, { ok: false, error: '伺服器錯誤，稍後再試' }, 500); }
  }
};
