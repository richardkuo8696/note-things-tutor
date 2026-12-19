/* 千問（阿里雲百煉國際站）即時語音中轉站：Cloudflare Worker
   為什麼要它：千問即時聽寫／念稿的 WebSocket 只接受「把金鑰放在 Authorization 標頭」，瀏覽器的 WebSocket 不能加標頭。
   這支程式在 Cloudflare 上替網頁開連線、加上金鑰，再把兩邊的訊息原封不動互傳。金鑰只存在 Cloudflare 的「秘密變數」，不會出現在網頁或 GitHub。
   要設定的變數（Cloudflare → 這個 Worker → Settings → Variables and Secrets）：
     DASHSCOPE_KEY  百煉的 API Key（類型選 Secret）
     ACCESS_PASS    自己想一組通行密碼（類型選 Secret），網頁設定填同一組；沒有它別人不能用你的額度
     WORKSPACE_ID   （可不填）百煉業務空間 ID；填了就走 {WorkspaceId}.ap-southeast-1.maas.aliyuncs.com，沒填走 dashscope-intl.aliyuncs.com
     WS_URL         （可不填）直接指定上游網址（https://…/api-ws/v1/inference），優先於上面兩種
   網址：/ping?p=密碼 → 檢查設定與金鑰（會試連一次上游）；/ws?p=密碼 → WebSocket 中轉。 */
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,OPTIONS', 'access-control-allow-headers': '*' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
function upstream(env) {
  if (env.WS_URL) return env.WS_URL.replace(/^wss:/, 'https:');
  if (env.WORKSPACE_ID) return 'https://' + env.WORKSPACE_ID.trim() + '.ap-southeast-1.maas.aliyuncs.com/api-ws/v1/inference';
  return 'https://dashscope-intl.aliyuncs.com/api-ws/v1/inference';
}
const connect = env => fetch(upstream(env), { headers: { Upgrade: 'websocket', Authorization: 'bearer ' + String(env.DASHSCOPE_KEY || '').trim(), 'X-DashScope-DataInspection': 'enable' } });
const safeCode = c => (c === 1000 || (c >= 3000 && c <= 4999)) ? c : 1000;
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const pass = String(env.ACCESS_PASS || '');
    if (!pass) return json({ ok: false, error: '中轉站還沒設定 ACCESS_PASS' }, 500);
    if (u.searchParams.get('p') !== pass) return json({ ok: false, error: '通行密碼不對' }, 403);
    if (!env.DASHSCOPE_KEY) return json({ ok: false, error: '中轉站還沒設定 DASHSCOPE_KEY' }, 500);
    if (u.pathname === '/ping') {
      const t0 = Date.now(); let r;
      try { r = await connect(env); } catch (e) { return json({ ok: false, error: '連不到千問：' + e.message }); }
      const ws = r.webSocket; if (ws) { ws.accept(); ws.close(1000, 'ping'); }
      return json({ ok: !!ws, status: r.status, ms: Date.now() - t0, upstream: upstream(env).replace(/^https:/, 'wss:'), error: ws ? '' : (r.status === 401 || r.status === 403 ? '金鑰不對或沒有權限（' + r.status + '）' : '千問回 ' + r.status) });
    }
    if (u.pathname !== '/ws') return json({ ok: false, error: '只有 /ping 和 /ws' }, 404);
    if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json({ ok: false, error: '/ws 要用 WebSocket 連' }, 426);
    const pair = new WebSocketPair(); const client = pair[0], server = pair[1]; server.accept();
    let up = null;
    try { const r = await connect(env); up = r.webSocket; if (!up) { server.close(4000 + Math.min(999, r.status || 0), '千問拒絕連線 ' + r.status); return new Response(null, { status: 101, webSocket: client }); } }
    catch (e) { server.close(4000, '連不到千問'); return new Response(null, { status: 101, webSocket: client }); }
    up.accept();
    const closeBoth = (code, reason) => { try { server.close(safeCode(code), String(reason || '').slice(0, 100)); } catch (e) {} try { up.close(safeCode(code), String(reason || '').slice(0, 100)); } catch (e) {} };
    server.addEventListener('message', e => { try { up.send(e.data); } catch (x) { closeBoth(4001, '轉送失敗'); } });
    up.addEventListener('message', e => { try { server.send(e.data); } catch (x) {} });
    server.addEventListener('close', e => closeBoth(e.code, e.reason));
    up.addEventListener('close', e => closeBoth(e.code, e.reason));
    server.addEventListener('error', () => closeBoth(4002, '網頁端錯誤'));
    up.addEventListener('error', () => closeBoth(4003, '千問端錯誤'));
    return new Response(null, { status: 101, webSocket: client });
  }
};
