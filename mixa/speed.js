/* MIX A 連線預熱（12/20 Richard：互動要更即時、更快；功能與架構不變）
   只做「提早把路鋪好」，不改任何回合流程：
   1. 預先連線（preconnect）：Anthropic、千問中轉站、ElevenLabs。第一次開口不用再等 DNS＋TLS 握手。
   2. 開 App 閒下來、按語音鍵的那一刻、切回這個分頁時，送一個空的請求給 Anthropic（body 是 {}，伺服器回 400、不算錢、不跑模型），
      讓瀏覽器先做完 CORS 預檢、建好 HTTP/2 連線；第一句話送出去時就直接走熱的連線。
   3. 上課中學生想很久（超過 50 秒沒有任何 Anthropic 請求）時再暖一次，免得連線被伺服器閒置關掉，下一句又要重新握手。
   localStorage mixa_warm=0 關掉。 */
(() => {
  const LS = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  if (LS('mixa_warm') === '0') return;
  const API = 'https://api.anthropic.com';
  const key = () => { let k = LS('ntut_claude_key').trim(); if (k) return k; k = LS('nqt_nbrain_key').trim(); if (/^sk-ant-/.test(k)) return k;
    try { const c = JSON.parse(LS('nt_dev') || 'null'); if (c && c.text && /^sk-ant-/.test(c.text.key || '')) return c.text.key; } catch (e) {} return ''; };
  const pre = u => { try { const l = document.createElement('link'); l.rel = 'preconnect'; l.href = u; l.crossOrigin = 'anonymous'; document.head.appendChild(l); } catch (e) {} };
  /* 12/20 稽核：請求現在都改走伺服器（mixa/server.js），以前這裡還在預先連線 Anthropic、看 api.anthropic.com 的紀錄判斷「最近有沒有說話」，
     永遠以為很久沒連線 → 上課中也每 50 秒多送一次預熱，而且真正要用的伺服器反而沒預先連。現在看伺服器網址。 */
  const SRV = (window.__ntSrv && window.__ntSrv.base) || '';
  const HOT = SRV ? SRV + '/claude/' : API;
  pre(SRV ? new URL(SRV).origin : API);

  /* 最後一次跟 AI 伺服器說話的時間：看瀏覽器的資源紀錄（App、bridge、畫圖引擎的請求都算），不用包任何人的 fetch */
  let lastNet = 0, busy = false;
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name.startsWith(HOT)) lastNet = Date.now(); }).observe({ type: 'resource', buffered: true }); } catch (e) {}
  const F = window.fetch.bind(window);
  function warm(why) { const k = key(); if (!k || busy || Date.now() - lastNet < 20000 || document.hidden || navigator.onLine === false) return;
    busy = true; lastNet = Date.now();
    F(API + '/v1/messages', { method: 'POST', body: '{}', keepalive: false, priority: 'low',
      headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' } })
      .then(r => r.body && r.body.cancel()).catch(() => {}).finally(() => { busy = false; });
    void why; }
  window.__mixWarm = warm;
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1));
  setTimeout(() => idle(() => warm('load'), { timeout: 3000 }), 1800);
  /* 按語音鍵：pointerdown 比 click 早約 0.1 秒，搶在 App 開麥克風、連聽寫之前先暖 */
  document.addEventListener('pointerdown', e => { const t = e.target; if (t && t.closest && t.closest('#vbtn,#agPlus,#v15kb')) warm('mic'); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) warm('back'); });
  setInterval(() => { const c = document.body && document.body.classList; if (c && c.contains('live') && !c.contains('ai') && Date.now() - lastNet > 50000) warm('keep'); }, 10000);
})();
