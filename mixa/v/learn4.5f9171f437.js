/* Note Things AI 用量點數（12/20 Richard 重新評估：「一點大概就當作一塊錢的費用」）
 * - 1 點＝NT$1 的實際 AI 成本：點數＝美元 × USD_TWD ÷ NTD_PER_POINT（不再乘 2.8 的售價倍數；售價之後另外決定）。
 * - 有登入伺服器的頁面（MIX A 正式版，window.__ntSrv）：數字一律用伺服器帳本（GET /usage），
 *   包含 Claude 各模型 token（含快取）、網路搜尋、千問聽寫、念稿、OCR；這一頁只負責顯示。
 * - 沒有伺服器的舊頁面：照舊在這台裝置自己算（Gemini Live 語音＋Claude），存 localStorage nt_quota2，按台灣日期分天。
 * - 圓圈中間＝今天用了幾點；點開看今天／本月總點數與各項明細。
 * - 目前測試期無上限：LIMIT.on＝false。要開上限：改這裡（只擋這台裝置），或在伺服器設 USER_DAY_PTS／USER_MONTH_PTS（擋所有裝置，建議）。
 */
(function () {
  if (window.NTQuota) return;
  const USD_TWD = 33;          // 匯率常數（美元 → 台幣，12/18 約 33.1）。伺服器 /usage 有回 rate 時以伺服器為準（Cloudflare 變數 USD_TWD）
  const NTD_PER_POINT = 1;     // 1 點＝NT$1
  const LIMIT = { on: false, day: 0, month: 0 };   // 上限開關（預設關）；伺服器回的 cap 不是 0 時改用伺服器的
  const KEY = 'nt_quota2', POLL_MS = 30000;
  // 美元／百萬 token。Gemini Live：文字入、音訊入、文字出（含思考）、音訊出
  const GEM = { tin: 0.75, ain: 3, tout: 4.5, aout: 12 };
  // Claude：輸入、輸出、快取讀（快取寫 5 分鐘＝輸入 × 1.25、1 小時＝輸入 × 2）。Haiku 一次超過 10 萬 token 用長文單價
  const CL = { 'claude-haiku': [0.10, 0.50, 0.01], 'claude-sonnet': [2, 10, 0.10], 'claude-opus': [4, 20, 0.20] }, HAIKU_LONG = [0.5, 2.5, 0.05];
  const now = () => Date.now();
  const twDay = t => new Date((t || now()) + 8 * 3600e3).toISOString().slice(0, 10);

  /* ───── 這台裝置自己的帳（沒有伺服器時用） ───── */
  let S = load();
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.days) return s; } catch (e) {}
    const s = { v: 2, days: {}, liveMs: 0, first: 0, last: 0, old: 0 };
    try { const o = JSON.parse(localStorage.getItem('nt_quota')); if (o && o.usd) s.old = o.usd; } catch (e) {}   // 改版前累計（美元），只顯示
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function rec(item, usd, f) {
    if (!(usd > 0)) return;
    const d = twDay(), day = S.days[d] = S.days[d] || {}, m = day[item] = day[item] || { usd: 0, n: 0 };
    m.usd += usd; m.n++; for (const k in f || {}) m[k] = (m[k] || 0) + (f[k] || 0);
    const t = now(); if (!S.first) S.first = t; S.last = t;
    const ks = Object.keys(S.days).sort(); while (ks.length > 70) delete S.days[ks.shift()];   // 留 70 天
    save(); paint(); if (isFull()) block();
  }

  /* ───── 伺服器帳本（MIX A） ───── */
  let SV = null, SVt = 0, SVerr = '', pending = 0, inflight = null;
  const srv = () => { const s = window.__ntSrv; return s && s.base && s.token && s.token() ? s : null; };
  function pull() {
    const s = srv(); if (!s) return Promise.resolve(null);
    if (inflight) return inflight;
    inflight = realFetch(s.base + '/usage', { headers: { authorization: 'Bearer ' + s.token() }, cache: 'no-store' })
      .then(r => r.json()).then(j => { if (j && j.ok && j.today && j.thisMonth) { SV = j; SVt = now(); SVerr = ''; } else SVerr = (j && j.error) || '讀不到'; })
      .catch(e => { SVerr = '連不到伺服器'; }).finally(() => { inflight = null; paint(); refreshPanel(); });
    return inflight;
  }
  const soon = () => { clearTimeout(pending); pending = setTimeout(pull, 2500); };   // Claude 回完、伺服器記完帳之後再讀

  /* 統一的顯示資料：{src, rate, today:{pts,items}, month:{pts,items}, days, cap} */
  function view() {
    if (SV) return { src: 'server', rate: SV.rate || USD_TWD, today: SV.today, month: SV.thisMonth, days: SV.days || [],
      cap: SV.cap && (SV.cap.day || SV.cap.month) ? SV.cap : (LIMIT.on ? LIMIT : { day: 0, month: 0 }) };
    const d = twDay(), mon = d.slice(0, 7), sum = keys => { const by = {}; let usd = 0;
      keys.forEach(k => { const day = S.days[k] || {}; for (const it in day) { const m = by[it] = by[it] || { item: it }; for (const c in day[it]) m[c] = (m[c] || 0) + day[it][c]; usd += day[it].usd; } });
      const items = Object.values(by).map(m => ({ ...m, pts: pts(m.usd) })).sort((a, b) => b.usd - a.usd); return { usd, pts: pts(usd), items }; };
    const mk = Object.keys(S.days).filter(k => k.startsWith(mon)).sort();
    return { src: 'local', rate: USD_TWD, today: sum([d]), month: sum(mk), days: mk.map(k => ({ day: k, pts: pts(Object.values(S.days[k]).reduce((a, m) => a + m.usd, 0)) })),
      cap: LIMIT.on ? LIMIT : { day: 0, month: 0 } };
  }
  const pts = usd => usd * (SV && SV.rate || USD_TWD) / NTD_PER_POINT;
  function isFull() { const v = view(), c = v.cap || {}; return !!((c.day && v.today.pts >= c.day) || (c.month && v.month.pts >= c.month)); }

  /* ───── 語音（舊頁面的 Gemini Live）：包住 WebSocket ───── */
  const RealWS = window.WebSocket, open = new Set();
  let liveT0 = 0;
  function voiceCost(m) {
    const by = (arr) => (arr || []).reduce((a, d) => { a[d.modality] = (a[d.modality] || 0) + (d.tokenCount || 0); return a; }, {});
    const pin = by(m.promptTokensDetails), pout = by(m.responseTokensDetails);
    const ain = pin.AUDIO || 0, aout = pout.AUDIO || 0;
    const tin = Math.max(0, (m.promptTokenCount || 0) - ain), tout = Math.max(0, (m.responseTokenCount || 0) - aout) + (m.thoughtsTokenCount || 0);
    return { usd: (tin * GEM.tin + ain * GEM.ain + tout * GEM.tout + aout * GEM.aout) / 1e6, tin: tin + ain, tout: tout + aout };
  }
  function W(url, proto) {
    const u = String(url);
    if (!/^wss:\/\/generativelanguage\.googleapis\.com\/ws\//.test(u)) return proto === undefined ? new RealWS(url) : new RealWS(url, proto);
    if (isFull()) { setTimeout(() => showFull(), 0); return new RealWS('wss://quota-full.invalid/'); }
    const ws = proto === undefined ? new RealWS(url) : new RealWS(url, proto);
    open.add(ws);
    ws.addEventListener('open', () => { if (!liveT0) liveT0 = now(); });
    ws.addEventListener('close', () => { open.delete(ws); if (!open.size && liveT0) { S.liveMs += now() - liveT0; liveT0 = 0; save(); } });
    ws.addEventListener('message', async e => {
      try {
        let txt = e.data;
        if (typeof txt !== 'string') txt = txt instanceof Blob ? await txt.text() : new TextDecoder().decode(txt);
        if (txt.indexOf('usageMetadata') < 0) return;
        const m = JSON.parse(txt).usageMetadata;
        if (m) { const c = voiceCost(m); rec('gemini', c.usd, { tin: c.tin, tout: c.tout }); }
      } catch (_) {}
    });
    return ws;
  }
  W.prototype = RealWS.prototype;
  ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(k => { W[k] = RealWS[k]; });
  window.WebSocket = W;

  /* ───── Claude：包住 fetch。有伺服器時只用來「回完就去讀伺服器帳本」；沒有伺服器時自己算 ───── */
  const realFetch = window.fetch.bind(window);
  const tagOf = m => /haiku/i.test(m) ? 'claude-haiku' : /opus/i.test(m) ? 'claude-opus' : 'claude-sonnet';
  function claudeCost(model, u) {
    const tag = tagOf(model), tin = u.input_tokens || 0, cr = u.cache_read_input_tokens || 0, cw = u.cache_creation_input_tokens || 0, tout = u.output_tokens || 0;
    const cw1h = Math.min(cw, (u.cache_creation && u.cache_creation.ephemeral_1h_input_tokens) || 0);
    const p = tag === 'claude-haiku' && tin + cr + cw > 100000 ? HAIKU_LONG : CL[tag];
    const ns = (u.server_tool_use && u.server_tool_use.web_search_requests) || 0;
    if (ns) rec('search', ns * 0.01, {});
    rec(tag, (tin * p[0] + (cw - cw1h) * p[0] * 1.25 + cw1h * p[0] * 2 + cr * p[2] + tout * p[1]) / 1e6, { tin, tout, tcr: cr, tcw: cw });
  }
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!/^https:\/\/api\.anthropic\.com\/v1\/messages/.test(url)) return realFetch(input, init);
    if (LIMIT.on && !SV && isFull()) { setTimeout(() => showFull(), 0); return Promise.resolve(new Response(JSON.stringify({ type: 'error', error: { type: 'quota', message: 'AI 點數已用完' } }), { status: 402, headers: { 'content-type': 'application/json' } })); }
    let model = '';
    try { model = JSON.parse((init && init.body) || '{}').model || ''; } catch (_) {}
    return realFetch(input, init).then(r => {
      try {
        if (r.status === 429) r.clone().json().then(j => { if (j && j.points) showFull((j.error && j.error.message) || ''); }).catch(() => {});   // 伺服器點數上限
        const c = r.clone(), ct = r.headers.get('content-type') || '', local = !srv();
        const done = u => { if (local) { if (u) claudeCost(model, u); } else soon(); };
        if (!r.ok) return r;
        if (ct.includes('event-stream')) {
          // 串流：message_start 帶輸入用量，最後的 message_delta 帶輸出用量
          (async () => {
            const rd = c.body.getReader(), dec = new TextDecoder(); let buf = '', u = {};
            for (;;) {
              const { done: end, value } = await rd.read(); if (end) break;
              if (!local) continue;
              buf += dec.decode(value, { stream: true });
              let i; while ((i = buf.indexOf('\n')) >= 0) {
                const line = buf.slice(0, i); buf = buf.slice(i + 1);
                if (!line.startsWith('data:') || line.indexOf('"usage"') < 0) continue;
                try {
                  const j = JSON.parse(line.slice(5)), x = (j.message && j.message.usage) || j.usage || {};
                  for (const k of ['input_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens', 'output_tokens']) if (x[k] != null) u[k] = Math.max(u[k] || 0, x[k]);
                  if (x.cache_creation) u.cache_creation = x.cache_creation; if (x.server_tool_use) u.server_tool_use = x.server_tool_use;
                } catch (_) {}
              }
            }
            done(u);
          })().catch(() => {});
        } else {
          c.json().then(j => done(j && j.usage)).catch(() => {});
        }
      } catch (_) {}
      return r;
    });
  };

  /* 用完（只有開了上限才會）：關掉語音連線 */
  function block() {
    open.forEach(ws => { try { ws.close(4002, 'quota'); } catch (_) {} });
    showFull();
  }

  /* ───── 介面 ───── */
  const css = `
#ntq .ntq-n{position:absolute;inset:0;display:grid;place-items:center;font:600 10px/1 system-ui,sans-serif;letter-spacing:-.02em;font-variant-numeric:tabular-nums}#ntq{position:fixed;z-index:9;top:calc(var(--v15st,env(safe-area-inset-top,0px)) + 10px);right:calc(var(--v15sr,env(safe-area-inset-right,0px)) + 12px);width:36px;height:36px;border-radius:50%;border:1px solid var(--ntq-line);background:var(--ntq-bg);color:var(--ntq-ink);display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.08);-webkit-tap-highlight-color:transparent}
#ntq.red{color:var(--ntq-warn);border-color:var(--ntq-warn)}
#ntq svg circle.on{transition:stroke-dasharray .6s cubic-bezier(.2,.7,.2,1)}
.ntq-root{--ntq-bg:#fff;--ntq-ink:#111;--ntq-mute:#6b6b70;--ntq-line:#e6e6e9;--ntq-soft:#f4f4f5;--ntq-acc:#111;--ntq-warn:#b3261e;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif}
html[data-theme="ntd"] .ntq-root,html[data-theme="deep"] .ntq-root,html[data-theme="dark"] .ntq-root{--ntq-bg:#26262a;--ntq-ink:#eeede9;--ntq-mute:#a5a4a0;--ntq-line:#3a3a3f;--ntq-soft:#2f2f34;--ntq-acc:#c9a862;--ntq-warn:#f08a80}
.ntq-scrim{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.32);display:flex;align-items:center;justify-content:center;padding:16px}
.ntq-card{width:min(440px,100%);max-height:calc(100% - 32px);overflow:auto;background:var(--ntq-bg);color:var(--ntq-ink);border-radius:20px;padding:20px 20px 16px;box-shadow:0 18px 50px rgba(0,0,0,.25)}
.ntq-card h3{margin:0 0 14px;font-size:19px;display:flex;justify-content:space-between;align-items:center}
.ntq-card h3 button{border:0;background:none;color:inherit;font-size:22px;line-height:1;padding:4px 6px;cursor:pointer}
.ntq-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ntq-two button{text-align:left;background:var(--ntq-soft);border:1.5px solid transparent;border-radius:14px;padding:10px 12px;color:inherit;font:inherit;cursor:pointer}
.ntq-two button.on{border-color:var(--ntq-acc)}
.ntq-two small{display:block;color:var(--ntq-mute);font-size:12px}.ntq-two b{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}.ntq-two i{font-style:normal;font-size:13px;color:var(--ntq-mute);margin-left:3px}
.ntq-cap{margin-top:6px;height:6px;border-radius:3px;background:var(--ntq-line);overflow:hidden}.ntq-cap i{display:block;height:100%;background:var(--ntq-acc)}
.ntq-list{margin:12px 0 0;padding:0;list-style:none}
.ntq-list li{display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:9px 0;border-bottom:1px solid var(--ntq-line)}
.ntq-list li:last-child{border-bottom:0}.ntq-list span{font-size:14px}.ntq-list small{display:block;color:var(--ntq-mute);font-size:12px;margin-top:2px}
.ntq-list b{font-variant-numeric:tabular-nums;font-size:15px;white-space:nowrap}
.ntq-empty{color:var(--ntq-mute);font-size:13px;padding:10px 0}
.ntq-h{margin:16px 0 0;font-size:14px;font-weight:600}.ntq-list small+small{margin-top:4px;line-height:1.55}
.ntq-note{color:var(--ntq-mute);font-size:12.5px;line-height:1.6;margin:10px 0 0}
.ntq-more{margin-top:6px}.ntq-more summary{cursor:pointer;color:var(--ntq-mute);font-size:13px;padding:4px 0}
.ntq-days{display:flex;align-items:flex-end;gap:3px;height:56px;margin-top:6px}.ntq-days i{flex:1;min-width:3px;background:var(--ntq-acc);border-radius:2px 2px 0 0;opacity:.8}
.ntq-btns{display:flex;gap:8px;margin-top:14px}
.ntq-btns button{flex:1;height:40px;border-radius:12px;border:1px solid var(--ntq-line);background:var(--ntq-bg);color:var(--ntq-ink);font:inherit;font-size:14px;cursor:pointer}
.ntq-btns button.pri{background:var(--ntq-acc);color:var(--ntq-bg);border-color:var(--ntq-acc)}
.ntq-full{text-align:center}.ntq-full .big{font-size:22px;font-weight:800;margin:8px 0 6px}
.ntq-toast{position:fixed;z-index:2147483002;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);transform:translateX(-50%);max-width:min(92vw,420px);background:#111;color:#fff;border-radius:14px;padding:10px 16px;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.25)}
.ntq-toast.err{background:#b3261e}`;
  let btn, toastT, tab = 'today';
  const fmtP = p => p >= 1000 ? (p / 1000).toFixed(p >= 10000 ? 0 : 1) + 'k' : p >= 100 ? String(Math.round(p)) : p >= 10 ? p.toFixed(0) : p.toFixed(1);
  const fmtP2 = p => p >= 100 ? Math.round(p).toLocaleString() : p >= 1 ? p.toFixed(1) : p.toFixed(2);
  const fmtN = n => n >= 1e6 ? (n / 1e6).toFixed(1) + ' 百萬' : n >= 1e4 ? (n / 1e4).toFixed(1) + ' 萬' : Math.round(n).toLocaleString();
  const fmtMin = ms => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' 小時 ' + (m % 60) + ' 分' : m + ' 分鐘'; };
  const LABEL = { 'claude-opus': 'Claude Opus', 'claude-sonnet': 'Claude Sonnet', 'claude-haiku': 'Claude Haiku', search: '網路搜尋',
    asr: '聽寫（千問）', tts: '老師念稿（千問）', ocr: '文字辨識 OCR', 'ocr-sum': '講義摘要與目錄', gemini: 'Gemini 語音' };
  function detailOf(m) {
    const t = [];
    if (/^claude/.test(m.item)) { t.push(fmtN(m.n || 0) + ' 次'); if (m.tin) t.push('輸入 ' + fmtN(m.tin)); if (m.tcr) t.push('快取讀 ' + fmtN(m.tcr)); if (m.tcw) t.push('快取寫 ' + fmtN(m.tcw)); if (m.tout) t.push('輸出 ' + fmtN(m.tout)); return t.join('・') + ' token'; }
    if (m.item === 'search') return fmtN(m.n || 0) + ' 次';
    if (m.item === 'asr') return '音訊 ' + fmtMin((m.sec || 0) * 1000) + (m.tin ? '・' + fmtN(m.tin) + ' token' : '');
    if (m.item === 'tts') return fmtN(m.chars || 0) + ' 字' + (m.tout ? '・' + fmtN(m.tout) + ' token' : '');
    if (m.item === 'ocr') return fmtN(m.n || 0) + ' 頁';
    if (m.item === 'ocr-sum') return fmtN(m.n || 0) + ' 份';
    if (m.item === 'gemini') return '輸入 ' + fmtN(m.tin || 0) + '・輸出 ' + fmtN(m.tout || 0) + ' token';
    return '';
  }
  const ring = (f, size = 22, sw = 3) => { const r = (size - sw) / 2, c = 2 * Math.PI * r, d = Math.max(0, Math.min(1, f)) * c;
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="${sw}"/><circle class="on"${d < 0.05 ? ' opacity="0"' : ''} cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${d.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`; };
  function mount() {
    if (btn || !document.body) return;
    const st = document.createElement('style'); st.id = 'ntqCss'; st.textContent = css; document.head.appendChild(st);
    btn = document.createElement('button'); btn.id = 'ntq'; btn.type = 'button'; btn.className = 'ntq-root';
    btn.onclick = () => isFull() ? showFull() : showPanel();
    document.body.appendChild(btn); paint(); place();
    addEventListener('resize', place); setInterval(place, 700);
    pull(); setInterval(() => { if (!document.hidden) pull(); }, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
  }
  /* 位置：手機放右上角（畫板工具列往左讓）；電腦、平板放在右上角「無語音模式」開關的左邊，不重疊 */
  function place() {
    if (!btn) return;
    const mob = document.body.classList.contains('v15m');
    const q = document.getElementById('qTog'), r = q && q.getBoundingClientRect();
    let css = '';
    if (mob) css = 'right:calc(var(--v15sr,env(safe-area-inset-right,0px)) + ' + 12 + 'px);left:auto';
    else if (r && r.width && r.top < 80) css = 'right:' + Math.round(innerWidth - r.left + 8) + 'px;left:auto;top:' + Math.round(r.top + r.height / 2 - 18) + 'px';
    const th = document.getElementById('themes');
    if (mob && th && +getComputedStyle(th).opacity > 0.3) css += ';visibility:hidden';
    if (btn.dataset.pos !== css) { btn.dataset.pos = css; btn.style.cssText = css; }
  }
  function paint() {
    if (!btn) return;
    const v = view(), p = v.today.pts, c = v.cap || {}, f = c.day ? p / c.day : c.month ? v.month.pts / c.month : 0;
    const html = ring(f, 30, 2.5) + '<b class="ntq-n">' + fmtP(p) + '</b>';
    if (btn.dataset.h !== html) { btn.dataset.h = html; btn.innerHTML = html; }
    btn.className = 'ntq-root' + (f >= 0.9 ? ' red' : '');
    const t = 'AI 用量：今天 ' + fmtP2(p) + ' 點、本月 ' + fmtP2(v.month.pts) + ' 點（1 點＝NT$' + NTD_PER_POINT + '）';
    btn.setAttribute('aria-label', t + '，點一下看明細'); btn.title = t;
  }
  function toast(msg, err) {
    let el = document.querySelector('.ntq-toast');
    if (!el) { el = document.createElement('div'); el.className = 'ntq-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.classList.toggle('err', !!err); el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 4200);
  }
  function card(html, cls) {
    close();
    const sc = document.createElement('div'); sc.className = 'ntq-scrim ntq-root'; sc.id = 'ntqScrim';
    sc.innerHTML = `<div class="ntq-card ${cls || ''}" role="dialog" aria-modal="true" aria-label="AI 用量">${html}</div>`;
    sc.addEventListener('click', e => { if (e.target === sc) close(); });
    document.body.appendChild(sc);
    sc.querySelectorAll('[data-x]').forEach(x => { x.onclick = close; });
    return sc;
  }
  function close() { const s = document.getElementById('ntqScrim'); if (s) s.remove(); }
  function body() {
    const v = view(), c = v.cap || {}, cur = tab === 'month' ? v.month : v.today;
    const capBar = (val, cap) => cap ? `<div class="ntq-cap"><i style="width:${Math.min(100, val / cap * 100).toFixed(1)}%"></i></div><small>上限 ${cap} 點</small>` : '';
    const items = (cur.items || []).filter(m => m.pts >= 0.005);
    const max = Math.max(1, ...v.days.map(d => d.pts));
    const live = S.liveMs + (liveT0 ? now() - liveT0 : 0);
    return `<div class="ntq-two">
        <button type="button" data-tab="today" class="${tab === 'today' ? 'on' : ''}"><small>今天</small><b>${fmtP2(v.today.pts)}</b><i>點</i>${capBar(v.today.pts, c.day)}</button>
        <button type="button" data-tab="month" class="${tab === 'month' ? 'on' : ''}"><small>本月</small><b>${fmtP2(v.month.pts)}</b><i>點</i>${capBar(v.month.pts, c.month)}</button>
      </div>
      ${items.length ? '<ul class="ntq-list">' + items.map(m => `<li><span>${LABEL[m.item] || m.item}<small>${detailOf(m)}</small></span><b>${fmtP2(m.pts)} 點</b></li>`).join('') + '</ul>'
        : `<div class="ntq-empty">${tab === 'month' ? '這個月' : '今天'}還沒有用到 AI。</div>`}
      ${window.__lessonCost ? window.__lessonCost.html() : ''}
      <p class="ntq-note">1 點＝NT$${NTD_PER_POINT} 的實際 AI 成本（匯率 1 美元＝${v.rate} 元）。${c.day || c.month ? '' : '目前測試期沒有上限，只記錄用了多少。'}<br>
      ${v.src === 'server' ? '數字來自伺服器帳本，包含 Claude、網路搜尋、千問聽寫與念稿、文字辨識，所有裝置合計。' + (SVt ? '更新於 ' + new Date(SVt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) + '。' : '')
        : '這一頁沒有登入伺服器，數字只算這台裝置看得到的 AI 用量。' + (SVerr && srv() ? '（伺服器：' + SVerr + '）' : '')}</p>
      <details class="ntq-more"><summary>本月每天</summary>
        ${v.days.length ? `<div class="ntq-days" aria-hidden="true">${v.days.map(d => `<i title="${d.day.slice(5)}：${fmtP2(d.pts)} 點" style="height:${Math.max(4, d.pts / max * 100).toFixed(0)}%"></i>`).join('')}</div>
        <p class="ntq-note">${v.days.map(d => d.day.slice(5).replace('-', '/') + ' ' + fmtP2(d.pts) + ' 點').join('・')}</p>` : '<p class="ntq-note">還沒有紀錄。</p>'}
        ${live > 60000 ? `<p class="ntq-note">Gemini 語音連線總時間 ${fmtMin(live)}。</p>` : ''}
        ${S.old ? `<p class="ntq-note">改版前（12/20 前）這台裝置累計約 ${fmtP2(S.old * USD_TWD)} 點，沒有分天，不算進上面。</p>` : ''}
        ${v.src === 'server' && SV && SV.note ? `<p class="ntq-note">${SV.note}。</p>` : ''}
      </details>
      <div class="ntq-btns"><button type="button" id="ntqCopy">複製用量紀錄</button><button type="button" class="pri" data-x>好</button></div>`;
  }
  function wire(sc) {
    sc.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { tab = b.dataset.tab; refreshPanel(); }; });
    const cp = sc.querySelector('#ntqCopy'); if (cp) cp.onclick = copyLog;
    sc.querySelectorAll('[data-x]').forEach(x => { x.onclick = close; });
  }
  function refreshPanel() { const sc = document.getElementById('ntqScrim'), cd = sc && sc.querySelector('.ntq-card[data-p]'); if (!cd) return; cd.querySelector('.ntq-body').innerHTML = body(); wire(sc); }
  function showPanel() {
    const sc = card(`<h3>AI 用量<button type="button" data-x aria-label="關閉">×</button></h3><div class="ntq-body">${body()}</div>`);
    sc.querySelector('.ntq-card').dataset.p = '1'; wire(sc); pull();
  }
  function showFull(msg) {
    mount();
    if (document.getElementById('ntqScrim')) return;
    const sc = card(`<div class="ntq-full"><div style="color:var(--ntq-warn)">${ring(1, 56, 5)}</div>
      <div class="big">AI 點數已用完</div>
      <p class="ntq-note">${msg || '已達到設定的點數上限，語音老師和畫圖都先停止。之前的內容都還在。'}</p></div>
      <div class="ntq-btns"><button type="button" id="ntqCopy">複製用量紀錄</button><button type="button" class="pri" data-x>知道了</button></div>`, 'ntq-red');
    wire(sc);
  }
  function report() {
    const v = view(), line = (t, x) => [t + ' ' + fmtP2(x.pts) + ' 點'].concat((x.items || []).map(m => '  ' + (LABEL[m.item] || m.item) + ' ' + fmtP2(m.pts) + ' 點（' + detailOf(m) + '）'));
    return ['Note Things AI 用量（1 點＝NT$' + NTD_PER_POINT + ' 實際成本，匯率 ' + v.rate + '；來源：' + (v.src === 'server' ? '伺服器' : '這台裝置') + '）']
      .concat(line('今天 ' + twDay(), v.today), line('本月', v.month), ['', '本月每天：'], v.days.map(d => '  ' + d.day + ' ' + fmtP2(d.pts) + ' 點'), window.__lessonCost ? ['', window.__lessonCost.text()] : []).join('\n');
  }
  async function copyLog() {
    const txt = report();
    try { await navigator.clipboard.writeText(txt); toast('已複製用量紀錄'); }
    catch (_) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('已複製用量紀錄'); } catch (e) { toast('無法複製', true); } ta.remove(); }
  }

  window.NTQuota = { view, report, open: showPanel, refresh: pull, repaint: refreshPanel, state: () => JSON.parse(JSON.stringify(S)),
    left: () => { const v = view(), c = v.cap || {}; return c.day ? Math.max(0, c.day - v.today.pts) : Infinity; },
    // 清掉這台裝置自己的紀錄（伺服器帳本不受影響）
    reset() { S = { v: 2, days: {}, liveMs: 0, first: 0, last: 0, old: 0 }; save(); paint(); close(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  if (isFull()) setTimeout(() => showFull(), 800);
})();
