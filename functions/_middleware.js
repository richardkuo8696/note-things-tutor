/* Cloudflare Pages：整個網站要先登入才看得到（12/20 Richard：不要讓別人拿到裡面的技術）。
   通行證跟 AI 伺服器（qwen-relay/worker.js）是同一張：在 login.html 登入一次，網站和 AI 都能用。
   這裡不放任何密鑰：拿 cookie 裡的通行證去問 AI 伺服器 /me 是否有效，結果在這個 Worker 的記憶體記 5 分鐘。
   沒有登入只看得到 login.html 和圖示。環境變數 NT_SRV 可改伺服器網址。 */
/* 注意：Cloudflare Pages 會把 /login.html 308 轉到 /login（去掉 .html），兩種都要放行，不然會無限轉址。 */
const OPEN = /^\/(login(\.html)?|icon-[\w-]+\.png|favicon\.ico|robots\.txt)$/;
const seen = new Map();   // 通行證 → 驗到的時間
async function valid(env, tok) {
  if (!/^v1\.[\w-]+\.[\w-]+$/.test(tok || '')) return false;
  const t = seen.get(tok); if (t && Date.now() - t < 300e3) return true;
  try { const r = await fetch((env.NT_SRV || 'https://qwen-relay.richardkuo8696.workers.dev') + '/me', { headers: { authorization: 'Bearer ' + tok } });
    if (!r.ok) { seen.delete(tok); return false; } if (seen.size > 500) seen.clear(); seen.set(tok, Date.now()); return true; } catch (e) { return false; }
}
export async function onRequest(ctx) {
  const u = new URL(ctx.request.url);
  if (OPEN.test(u.pathname)) return ctx.next();
  const ck = ctx.request.headers.get('cookie') || '', m = ck.match(/(?:^|;\s*)nt_sess=([^;]+)/);
  if (m && await valid(ctx.env, decodeURIComponent(m[1]))) {
    const r = await ctx.next(); const h = new Headers(r.headers);
    h.set('x-robots-tag', 'noindex');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  }
  const nav = ctx.request.method === 'GET' && (ctx.request.headers.get('accept') || '').includes('text/html');
  if (nav) return Response.redirect(u.origin + '/login?next=' + encodeURIComponent(u.pathname + u.search), 302);
  return new Response('請先登入', { status: 401, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
