/* Note Things 用量限制（實測用，12/15 Richard 要求）
 * - 按實際 AI 用量扣點：點數 ＝ 成本（美元）× 32 × 2.8 ÷ 10，1 點＝NT$10（12/15 他要提高每點價值；與商業版 demo 相同算法）
 * - 語音（Gemini Live）讀每回合的 usageMetadata；畫圖／整理（Claude）讀回應的 usage
 * - 額度 6 點（＝NT$60）；用完就擋住語音與畫圖，顯示「用量已滿，無法使用」
 * - 用量圓圈：繞完一圈＝用完，90% 變紅。畫面只顯示百分比與約剩幾分鐘（他覺得看點數掉很快），圓圈平滑地走；確切點數收在「詳細」
 * 資料存在 localStorage nt_quota（只在這台裝置）。
 */
(function () {
  if (window.NTQuota) return;
  /* 12/15 20:34 他：「手機版本的目前用量請你重置，改成六百個點數」→ 手機 App（UA 含 NoteThingsV15）額度 600 點，裝新版後第一次開啟自動歸零一次（g600 標記）；平板／網頁照舊 6 點 */
  const PHONE = /NoteThingsV15/.test(navigator.userAgent || '');
  const KEY = 'nt_quota', PT_NTD = 10, CAP0 = PHONE ? 600 : 6, RATE = 32 * 2.8 / PT_NTD, EST_PER_HOUR = 160 / PT_NTD;
  // 美元／百萬 token。Gemini Live：文字入、音訊入、文字出（含思考）、音訊出
  const GEM = { tin: 0.75, ain: 3, tout: 4.5, aout: 12 };
  // Claude：輸入、輸出、快取讀、快取寫
  const CL = { haiku: [0.10, 0.50, 0.01, 0.125], sonnet: [2, 10, 0.10, 2.5], opus: [4, 20, 0.20, 5] };
  const now = () => Date.now();
  let S = load(); try { if (PHONE) localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.cap && PHONE && s.g600 !== 1) return fresh();
      if (s && s.cap) {
        if (!s.unit) {   // 舊資料是 1 點＝NT$1：換成 1 點＝NT$10，金額不變
          s.cap /= 10; s.used /= 10; s.voice /= 10; s.draw /= 10; (s.log || []).forEach(x => { x.p = x.p / 10; }); s.unit = PT_NTD;
        }
        return s;
      }
    } catch (e) {}
    return fresh();
  }
  function fresh() { return { unit: PT_NTD, cap: CAP0, used: 0, voice: 0, draw: 0, usd: 0, first: 0, last: 0, liveMs: 0, warned: 0, full: 0, log: [], g600: PHONE ? 1 : 0 }; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  /* 12/15 20:45 他：「請你先把目前的用量都設到無上限」（網頁、平板、手機都是）。只記錄用了多少，不擋、不提醒、不跳用量已滿。
     要恢復額度：NOLIMIT 改回 false */
  const NOLIMIT = true;
  const left = () => Math.max(0, S.cap - S.used);
  const frac = () => Math.min(1, S.used / S.cap);
  const isFull = () => !NOLIMIT && S.used >= S.cap;

  function charge(kind, usd, detail) {
    if (!(usd > 0)) return;
    const p = usd * RATE, t = now();
    S.used += p; S.usd += usd; S[kind] += p;
    if (!S.first) S.first = t;
    S.last = t;
    S.log.push({ t, k: kind === 'voice' ? 'v' : 'd', p: Math.round(p * 10000) / 10000, m: detail || '' });
    if (S.log.length > 3000) S.log.splice(0, S.log.length - 3000);
    if (isFull() && !S.full) S.full = t;
    save(); paint(); warn();
    if (isFull()) block();
  }

  /* ───── 語音：包住 WebSocket ───── */
  const RealWS = window.WebSocket, open = new Set();
  let liveT0 = 0;
  function voiceCost(m) {
    const by = (arr) => (arr || []).reduce((a, d) => { a[d.modality] = (a[d.modality] || 0) + (d.tokenCount || 0); return a; }, {});
    const pin = by(m.promptTokensDetails), pout = by(m.responseTokensDetails);
    const ain = pin.AUDIO || 0, aout = pout.AUDIO || 0;
    const tin = Math.max(0, (m.promptTokenCount || 0) - ain), tout = Math.max(0, (m.responseTokenCount || 0) - aout) + (m.thoughtsTokenCount || 0);
    return (tin * GEM.tin + ain * GEM.ain + tout * GEM.tout + aout * GEM.aout) / 1e6;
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
        if (m) charge('voice', voiceCost(m), 'voice');
      } catch (_) {}
    });
    return ws;
  }
  W.prototype = RealWS.prototype;
  ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(k => { W[k] = RealWS[k]; });
  window.WebSocket = W;

  /* ───── 畫圖、整理：包住 fetch ───── */
  const realFetch = window.fetch.bind(window);
  function claudeCost(model, u) {
    const pr = /haiku/i.test(model) ? CL.haiku : /opus/i.test(model) ? CL.opus : CL.sonnet;
    return ((u.input_tokens || 0) * pr[0] + (u.output_tokens || 0) * pr[1] + (u.cache_read_input_tokens || 0) * pr[2] + (u.cache_creation_input_tokens || 0) * pr[3]) / 1e6;
  }
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!/^https:\/\/api\.anthropic\.com\/v1\/messages/.test(url)) return realFetch(input, init);
    if (isFull()) { setTimeout(() => showFull(), 0); return Promise.resolve(new Response(JSON.stringify({ type: 'error', error: { type: 'quota', message: '用量已滿，無法使用' } }), { status: 402, headers: { 'content-type': 'application/json' } })); }
    let model = '';
    try { model = JSON.parse((init && init.body) || '{}').model || ''; } catch (_) {}
    const tag = /haiku/i.test(model) ? 'haiku' : /opus/i.test(model) ? 'opus' : 'sonnet';
    return realFetch(input, init).then(r => {
      try {
        const ct = r.headers.get('content-type') || '';
        const c = r.clone();
        if (ct.includes('event-stream')) {
          // 串流：message_start 帶輸入用量，最後的 message_delta 帶輸出用量
          (async () => {
            const rd = c.body.getReader(), dec = new TextDecoder(); let buf = '', u = {};
            for (;;) {
              const { done, value } = await rd.read(); if (done) break;
              buf += dec.decode(value, { stream: true });
              let i; while ((i = buf.indexOf('\n')) >= 0) {
                const line = buf.slice(0, i); buf = buf.slice(i + 1);
                if (!line.startsWith('data:') || line.indexOf('"usage"') < 0) continue;
                try {
                  const j = JSON.parse(line.slice(5)), x = (j.message && j.message.usage) || j.usage || {};
                  for (const k of ['input_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens', 'output_tokens']) if (x[k] != null) u[k] = Math.max(u[k] || 0, x[k]);
                } catch (_) {}
              }
            }
            charge('draw', claudeCost(model, u), tag);
          })().catch(() => {});
        } else {
          c.json().then(j => { if (j && j.usage) charge('draw', claudeCost(model, j.usage), tag); }).catch(() => {});
        }
      } catch (_) {}
      return r;
    });
  };

  /* 用完：關掉語音連線 */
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
.ntq-card{width:min(420px,100%);max-height:calc(100% - 32px);overflow:auto;background:var(--ntq-bg);color:var(--ntq-ink);border-radius:20px;padding:20px 20px 16px;box-shadow:0 18px 50px rgba(0,0,0,.25)}
.ntq-card h3{margin:0 0 14px;font-size:19px;display:flex;justify-content:space-between;align-items:center}
.ntq-card h3 button{border:0;background:none;color:inherit;font-size:22px;line-height:1;padding:4px 6px;cursor:pointer}
.ntq-h{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px}
.ntq-h span{color:var(--ntq-mute);font-size:14px}.ntq-h b{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}
.ntq-bar{height:10px;border-radius:5px;background:var(--ntq-soft);overflow:hidden}.ntq-bar i{display:block;height:100%;border-radius:5px;background:var(--ntq-acc)}
.ntq-red .ntq-bar i{background:var(--ntq-warn)}.ntq-red .ntq-h b{color:var(--ntq-warn)}
.ntq-g{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0}
.ntq-g div{background:var(--ntq-soft);border-radius:12px;padding:10px}.ntq-g small{display:block;color:var(--ntq-mute);font-size:12px}.ntq-g b{font-size:15px;font-variant-numeric:tabular-nums}
.ntq-note{color:var(--ntq-mute);font-size:13px;line-height:1.6;margin:8px 0 0}
.ntq-more{margin-top:4px}.ntq-more summary{cursor:pointer;color:var(--ntq-mute);font-size:13px;padding:4px 0}
.ntq-btns{display:flex;gap:8px;margin-top:14px}
.ntq-btns button{flex:1;height:40px;border-radius:12px;border:1px solid var(--ntq-line);background:var(--ntq-bg);color:var(--ntq-ink);font:inherit;font-size:14px;cursor:pointer}
.ntq-btns button.pri{background:var(--ntq-acc);color:var(--ntq-bg);border-color:var(--ntq-acc)}
.ntq-full{text-align:center}.ntq-full .big{font-size:22px;font-weight:800;margin:8px 0 6px}
.ntq-toast{position:fixed;z-index:2147483002;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);transform:translateX(-50%);max-width:min(92vw,420px);background:#111;color:#fff;border-radius:14px;padding:10px 16px;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.25)}
.ntq-toast.err{background:#b3261e}`;
  let btn, toastT;
  const fmtMin = ms => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' 小時 ' + (m % 60) + ' 分' : m + ' 分鐘'; };
  const fmtT = t => { if (!t) return '—'; const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ring = (f, size = 22, sw = 3) => { const r = (size - sw) / 2, c = 2 * Math.PI * r, d = Math.max(0, Math.min(1, f)) * c;
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="${sw}"/><circle class="on"${d < 0.05 ? ' opacity="0"' : ''} cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${d.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`; };
  function mount() {
    if (btn || !document.body) return;
    const st = document.createElement('style'); st.id = 'ntqCss'; st.textContent = css; document.head.appendChild(st);
    btn = document.createElement('button'); btn.id = 'ntq'; btn.type = 'button'; btn.className = 'ntq-root';
    btn.onclick = () => isFull() ? showFull() : showPanel();
    document.body.appendChild(btn); paint(); place();
    addEventListener('resize', place); setInterval(place, 700);
  }
  /* 位置：手機放右上角（畫板工具列往左讓）；電腦、平板放在右上角「無語音模式」開關的左邊，不重疊 */
  function place() {
    if (!btn) return;
    const mob = document.body.classList.contains('v15m');
    const q = document.getElementById('qTog'), r = q && q.getBoundingClientRect();
    let css = '';
    /* 12/15 他：手機圖標放右上角 → 放最右邊，畫板工具列（#cvBar）往左讓一格；橫拿時右邊是按鈕列，放在它左邊 */
    if (mob) css = 'right:calc(var(--v15sr,env(safe-area-inset-right,0px)) + ' + 12 + 'px);left:auto';
    else if (r && r.width && r.top < 80) css = 'right:' + Math.round(innerWidth - r.left + 8) + 'px;left:auto;top:' + Math.round(r.top + r.height / 2 - 18) + 'px';
    // 主題選單（左上角彈出）打開時先讓開
    const th = document.getElementById('themes');
    if (mob && th && +getComputedStyle(th).opacity > 0.3) css += ';visibility:hidden';
    if (btn.dataset.pos !== css) { btn.dataset.pos = css; btn.style.cssText = css; }
  }
  /* 顯示用的進度：每次扣點後不直接跳過去，而是每秒最多走 1.5%，看起來是慢慢用掉 */
  let shown = -1, smoothT = 0;
  function smooth() {
    const f = frac();
    if (shown < 0 || shown > f) shown = f;
    if (shown < f) { shown = Math.min(f, shown + 0.0015); if (!smoothT) smoothT = setInterval(() => { paint(); if (shown >= frac()) { clearInterval(smoothT); smoothT = 0; } }, 100); }
    return shown;
  }
  const leftPct = () => Math.max(0, Math.round((1 - smooth()) * 100));
  function estMin() {
    const st = stats(), rate = st.live > 10 * 60000 && st.perHour ? st.perHour : EST_PER_HOUR;
    return Math.max(0, Math.round(left() / rate * 60));
  }
  function paint() {
    if (!btn) return;
    if (NOLIMIT) {   // 無上限：圓圈不填，中間寫已用點數
      const u = S.used < 10 ? S.used.toFixed(1) : String(Math.round(S.used));
      btn.innerHTML = ring(0, 30, 2.5) + '<b class="ntq-n">' + u + '</b>'; btn.className = 'ntq-root';
      btn.setAttribute('aria-label', 'AI 已用 ' + u + ' 點（無上限），點一下看詳細'); btn.title = 'AI 已用 ' + u + ' 點（無上限）';
      const lp = document.getElementById('ntqPct'); if (lp) lp.textContent = u + ' 點'; return;
    }
    const f = smooth(), pct = Math.round(f * 100);
    /* 12/15 他：圓圈在平板上看起來像「載入中」（用量 0 時只有一圈淡灰＋一個點）。
       中間寫百分比；12/15 10:11 他又說「不要剩下多少，而是以使用多少」→ 圓圈與數字都顯示已用 */
    btn.innerHTML = ring(f, 30, 2.5) + '<b class="ntq-n">' + pct + '</b>';
    btn.className = 'ntq-root' + (f >= 0.9 ? ' red' : '');
    btn.setAttribute('aria-label', 'AI 已用 ' + pct + '%，點一下看詳細');
    const lp = document.getElementById('ntqPct'); if (lp) lp.textContent = pct + '%';
    const lb = document.getElementById('ntqBarI'); if (lb) lb.style.width = pct + '%';
    btn.title = 'AI 已用 ' + pct + '%';
  }
  function toast(msg, err) {
    let el = document.querySelector('.ntq-toast');
    if (!el) { el = document.createElement('div'); el.className = 'ntq-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.classList.toggle('err', !!err); el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 4200);
  }
  function warn() {
    if (NOLIMIT) return;
    const f = frac(), lv = f >= 1 ? 3 : f >= 0.9 ? 2 : f >= 0.75 ? 1 : 0;
    if (lv <= (S.warned || 0)) return;
    S.warned = lv; save();
    if (lv === 3) return;   // 用完另外跳「用量已滿」
    if (lv === 1) toast('AI 用量剩 25%，約可再上 ' + fmtMin(estMin() * 60000) + '。');
    if (lv === 2) toast('AI 用量剩 10%，快用完了。', true);
  }
  function stats() {
    const live = S.liveMs + (liveT0 ? now() - liveT0 : 0);
    const perHour = live > 60000 ? S.used / (live / 3600000) : 0;
    return { live, perHour, span: S.first ? (S.last || now()) - S.first : 0 };
  }
  function card(html, cls) {
    close();
    const sc = document.createElement('div'); sc.className = 'ntq-scrim ntq-root'; sc.id = 'ntqScrim';
    sc.innerHTML = `<div class="ntq-card ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
    sc.addEventListener('click', e => { if (e.target === sc) close(); });
    document.body.appendChild(sc);
    const x = sc.querySelector('[data-x]'); if (x) x.onclick = close;
    return sc;
  }
  function close() { const s = document.getElementById('ntqScrim'); if (s) s.remove(); }
  function detail() {
    const st = stats();
    const pv = S.used > 0 ? Math.round(S.voice / S.used * 100) : 0;
    return `<div class="ntq-g">
      <div><small>語音佔</small><b>${pv}%</b></div>
      <div><small>畫圖、整理佔</small><b>${S.used > 0 ? 100 - pv : 0}%</b></div>
      <div><small>語音連線總時間</small><b>${fmtMin(st.live)}</b></div>
      <div><small>已用點數</small><b>${S.used.toFixed(2)} 點</b></div>
      <div><small>第一次使用</small><b>${fmtT(S.first)}</b></div>
      <div><small>${S.full ? '用完的時間' : '最近一次使用'}</small><b>${fmtT(S.full || S.last)}</b></div>
    </div>
    <details class="ntq-more"><summary>詳細</summary>
      <p class="ntq-note">${NOLIMIT ? '目前無上限' : '額度 ' + S.cap + ' 點'}（1 點＝NT$${PT_NTD}），已用 ${S.used.toFixed(2)} 點${NOLIMIT ? '' : '，剩 ' + left().toFixed(2) + ' 點'}。語音 ${S.voice.toFixed(2)} 點、畫圖整理 ${S.draw.toFixed(2)} 點。按實際 AI 用量扣：每段老師講話約 0.2～0.5 點，一般動畫不到 0.01 點，精細版動畫約 0.5～0.9 點。</p>
    </details>`;
  }
  function showPanel() {
    const f = smooth(), pct = Math.round(f * 100), m = estMin();
    if (NOLIMIT) {
      const s2 = card(`<h3>AI 用量<button type="button" data-x aria-label="關閉">×</button></h3>
        <div class="ntq-h"><span>已使用</span><b id="ntqPct">${S.used.toFixed(1)} 點</b></div>
        <p class="ntq-note">目前沒有用量上限，只記錄用了多少（1 點＝NT$${PT_NTD}）。</p>
        ${detail()}
        <div class="ntq-btns"><button type="button" id="ntqCopy">複製用量紀錄</button><button type="button" class="pri" data-x>好</button></div>`);
      s2.querySelector('#ntqCopy').onclick = copyLog; return;
    }
    const sc = card(`<h3>AI 用量<button type="button" data-x aria-label="關閉">×</button></h3>
      <div class="${f >= 0.9 ? 'ntq-red' : ''}">
        <div class="ntq-h"><span>已使用</span><b id="ntqPct">${pct}%</b></div>
        <div class="ntq-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i id="ntqBarI" style="width:${pct}%"></i></div>
      </div>
      <p class="ntq-note">約可再上 ${fmtMin(m * 60000)}${stats().live > 10 * 60000 ? '（照你目前的用法估算）' : '（以老師一直講課估算）'}。</p>
      ${detail()}
      <div class="ntq-btns"><button type="button" id="ntqCopy">複製用量紀錄</button><button type="button" class="pri" data-x>好</button></div>`);
    sc.querySelector('#ntqCopy').onclick = copyLog;
  }
  function showFull() {
    mount();
    if (document.getElementById('ntqScrim')) return;
    const sc = card(`<div class="ntq-full"><div style="color:var(--ntq-warn)">${ring(1, 56, 5)}</div>
      <div class="big">用量已滿，無法使用</div>
      <p class="ntq-note">這次的 AI 用量已經用完，語音老師和畫圖都已停止。之前的內容都還在。</p></div>
      ${detail()}
      <div class="ntq-btns"><button type="button" id="ntqCopy">複製用量紀錄</button><button type="button" class="pri" data-x>知道了</button></div>`, 'ntq-red');
    sc.querySelector('#ntqCopy').onclick = copyLog;
  }
  function report() {
    const st = stats();
    const lines = ['Note Things AI 用量紀錄（1 點＝NT$' + PT_NTD + '）', '額度 ' + S.cap + ' 點，已用 ' + S.used.toFixed(2) + ' 點（US$' + S.usd.toFixed(3) + '）',
      '語音 ' + S.voice.toFixed(2) + ' 點、畫圖整理 ' + S.draw.toFixed(2) + ' 點',
      '語音連線總時間 ' + fmtMin(st.live) + '，平均每小時 ' + (st.perHour ? st.perHour.toFixed(1) : '—') + ' 點',
      '第一次使用 ' + fmtT(S.first) + '，' + (S.full ? '用完 ' + fmtT(S.full) : '最近 ' + fmtT(S.last)), '', '每 10 分鐘用量（點）：'];
    const b = {};
    S.log.forEach(x => { const k = Math.floor(x.t / 600000) * 600000; (b[k] = b[k] || { v: 0, d: 0 })[x.k] += x.p; });
    Object.keys(b).sort().forEach(k => lines.push(fmtT(+k) + '  語音 ' + b[k].v.toFixed(3) + '  畫圖 ' + b[k].d.toFixed(3)));
    return lines.join('\n');
  }
  async function copyLog() {
    const txt = report();
    try { await navigator.clipboard.writeText(txt); toast('已複製用量紀錄'); }
    catch (_) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('已複製用量紀錄'); } catch (e) { toast('無法複製', true); } ta.remove(); }
  }

  window.NTQuota = { state: () => JSON.parse(JSON.stringify(S)), left, report, open: showPanel,
    // 測試／重新給點：NTQuota.reset(6)
    reset(cap) { S = fresh(); S.cap = cap || CAP0; save(); paint(); close(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  if (isFull()) setTimeout(showFull, 800);
})();
