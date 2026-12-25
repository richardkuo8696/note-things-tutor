/* Cloudflare Pages：整個網站要先登入才看得到（12/20 Richard：不要讓別人拿到裡面的技術）。
   通行證跟 AI 伺服器（qwen-relay/worker.js）是同一張：在 login.html 登入一次，網站和 AI 都能用。
   這裡不放任何密鑰：拿 cookie 裡的通行證去問 AI 伺服器 /me 是否有效，結果在這個 Worker 的記憶體記 5 分鐘。
   沒有登入只看得到 login.html 和圖示。環境變數 NT_SRV 可改伺服器網址。 */
/* 注意：Cloudflare Pages 會把 /login.html 308 轉到 /login（去掉 .html），兩種都要放行，不然會無限轉址。 */
const OPEN = /^\/(login(\.html)?|icon-[\w-]+\.png|favicon\.ico|robots\.txt)$/;
/* 12/20 稽核：
   - 驗證結果只快取 60 秒（以前 5 分鐘），登出或撤銷後很快失效；用 /me?lite=1（不查花費、不碰 D1 花費表）。
   - 伺服器暫時掛掉（連不上或 5xx）時，12 小時內驗過的通行證照樣放行，網站（含筆記）不會整個打不開；伺服器明確說無效（401）才擋。 */
const seen = new Map();   // 通行證 → { t: 上次驗過的時間 }
async function valid(env, tok) {
  if (!/^v1\.[\w-]+\.[\w-]+$/.test(tok || '')) return false;
  const s = seen.get(tok), now = Date.now(); if (s && now - s.t < 60e3) return true;
  let r = null; try { r = await fetch((env.NT_SRV || 'https://qwen-relay.richardkuo8696.workers.dev') + '/me?lite=1', { headers: { authorization: 'Bearer ' + tok } }); } catch (e) {}
  if (r && r.ok) { if (seen.size > 500) seen.clear(); seen.set(tok, { t: now }); return true; }
  if (r && (r.status === 401 || r.status === 403)) { seen.delete(tok); return false; }
  return !!(s && now - s.t < 12 * 3600e3);   // 伺服器出狀況：最近驗過就先放行
}
/* /auth/session：登入後網頁把通行證交給這裡，這裡向伺服器確認後發 HttpOnly cookie（網頁程式讀不到，XSS 偷不走這個 cookie）；DELETE＝登出清掉 */
async function session(ctx) {
  const req = ctx.request, h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
  if (req.method === 'DELETE') return new Response('{"ok":true}', { headers: { ...h, 'set-cookie': 'nt_sess=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
  if (req.method !== 'POST') return new Response('{"ok":false}', { status: 405, headers: h });
  if ((req.headers.get('origin') || '') !== new URL(req.url).origin) return new Response('{"ok":false}', { status: 403, headers: h });
  const { token } = await req.json().catch(() => ({}));
  if (!await valid(ctx.env, String(token || ''))) return new Response('{"ok":false,"login":true}', { status: 401, headers: h });
  let exp = 0; try { exp = JSON.parse(atob(String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).x || 0; } catch (e) {}
  const age = Math.max(60, Math.floor(((exp || Date.now() + 864e5) - Date.now()) / 1000));
  return new Response('{"ok":true}', { headers: { ...h, 'set-cookie': 'nt_sess=' + encodeURIComponent(token) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + age } });
}
export async function onRequest(ctx) {
  const u = new URL(ctx.request.url);
  if (u.pathname === '/auth/session') return session(ctx);
  if (OPEN.test(u.pathname)) return ctx.next();
  const ck = ctx.request.headers.get('cookie') || '', m = ck.match(/(?:^|;\s*)nt_sess=([^;]+)/);
  if (m && await valid(ctx.env, decodeURIComponent(m[1]))) {
    const r = await ctx.next(); const h = new Headers(r.headers);
    h.set('x-robots-tag', 'noindex');
    if (/^\/mcp-connect(\.html)?$/.test(u.pathname)) { h.set('content-security-policy', "frame-ancestors 'none'"); h.set('x-frame-options', 'DENY'); h.set('referrer-policy', 'no-referrer'); h.set('cache-control', 'no-store'); }   // 允許 Claude 連接的頁面：不給別的網站嵌進去騙人按
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  }
  const nav = ctx.request.method === 'GET' && (ctx.request.headers.get('accept') || '').includes('text/html');
  if (nav) return Response.redirect(u.origin + '/login?next=' + encodeURIComponent(u.pathname + u.search), 302);
  return new Response('請先登入', { status: 401, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
