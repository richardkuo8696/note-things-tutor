
/* MIX A 走伺服器（12/20 Richard：網頁不能再有任何金鑰輸入，金鑰只放伺服器；別人不能用他的額度）
   放在 <head> 最前面，比 App 和語音轉接（bridge）都早跑：
   1. 登入：Google 登入（只有伺服器 ALLOWED_EMAILS 裡的帳號拿得到通行證），App 裡不能用 Google 時可用通行密碼。通行證存 localStorage nt_srv_sess，30 天。
   2. 所有送往 api.anthropic.com 的請求改送伺服器 /claude/…，拿掉金鑰標頭、改帶通行證；金鑰由伺服器加。
   3. App 各處「有沒有金鑰」的判斷，在這一頁一律回答「有」（只在這一頁的讀取上回答，localStorage 裡原本的值不動、也不讀出來，其他頁面不受影響）。
   4. 千問聽寫／念稿：中轉站網址＝伺服器，通行密碼欄＝通行證；ElevenLabs、Deepgram 這一頁不用（要金鑰）。
   5. 設定裡所有金鑰、密碼欄位藏起來，改顯示「已登入」與登出。
   localStorage nt_srv 可改伺服器網址（預設 qwen-relay），只接受 richardkuo8696 的 workers.dev 或本機網址（12/20 稽核：以前任何網址都收，
   同網域的其他頁面寫一個值就能把所有 AI 請求連同通行證導到別的伺服器）。
   12/20 稽核也改了：網站閘門的 cookie 改由 Cloudflare 網站本身（/auth/session）發 HttpOnly cookie，網頁程式讀不到；登入後的 next 只能轉到同一個網站；
   登出會通知伺服器讓這張通行證失效；在 pages.dev 上清掉以前存的真金鑰（github.io 上其他頁面還在用，所以那邊不動）。 */
(() => {
  const S = window.localStorage, gi = Storage.prototype.getItem, si = Storage.prototype.setItem, ri = Storage.prototype.removeItem;
  const raw = k => { try { return gi.call(S, k); } catch (e) { return null; } };
  const put = (k, v) => { try { si.call(S, k, v); } catch (e) {} }, del = k => { try { ri.call(S, k); } catch (e) {} };
  const DEF = 'https://qwen-relay.richardkuo8696.workers.dev';
  const BASE = (() => { const v = String(raw('nt_srv') || '').trim().replace(/\/+$/, '');
    return /^https:\/\/[a-z0-9-]+\.richardkuo8696\.workers\.dev$/.test(v) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(v) ? v : DEF; })();
  const PAGES = /\.pages\.dev$/.test(location.hostname);
  if (PAGES) ['ntut_claude_key', 'nqt_nbrain_key', 'nqp:key', 'tri_el_key', 'tri_dg_key', 'qw_pass', 'nt_dev', 'mixa_gdrive_tok'].forEach(k => { if (raw(k) != null) del(k); });
  const CID = '728866418475-m7dno0bq9hv88nf3kot4150eru8gsl8h.apps.googleusercontent.com';
  const sess = () => { try { const o = JSON.parse(raw('nt_srv_sess') || 'null'); return o && o.token && o.exp > Date.now() + 60e3 ? o : null; } catch (e) { return null; } };
  const tok = () => (sess() || {}).token || '';
  /* Cloudflare 網站（functions/_middleware.js）看 cookie nt_sess 決定給不給看網頁。cookie 由網站的 /auth/session 發（HttpOnly，網頁程式讀不到）；
     GitHub Pages 上沒有這個網址，送了也沒影響。舊版用 document.cookie 寫的那個也一起清掉。 */
  const cookie = (t) => { if (!PAGES) return Promise.resolve(); try { document.cookie = 'nt_sess=; path=/; max-age=0'; } catch (e) {}
    return F0('/auth/session', { method: t ? 'POST' : 'DELETE', headers: { 'content-type': 'application/json' }, body: t ? JSON.stringify({ token: t }) : undefined, credentials: 'same-origin' }).catch(() => {}); };
  const LOGIN = /\/login(\.html)?$/.test(location.pathname);
  const F0 = window.fetch.bind(window);
  if (PAGES && sess() && !LOGIN) { try { if (!sessionStorage.getItem('nt_ck')) { sessionStorage.setItem('nt_ck', '1'); cookie(sess().token); } } catch (e) {} }
  /* 登出：通知伺服器讓這張（或這個帳號全部的）通行證失效，再清本機 */
  const logout = async all => { const t = tok(); if (t) { try { await F0(BASE + '/auth/logout', { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ all: !!all }) }); } catch (e) {} }
    del('nt_srv_sess'); await cookie(''); try { google.accounts.id.disableAutoSelect(); } catch (e) {} };

  /* Haiku 對照版（haiku-only.html，1/2 Richard：架構、提示詞、教案都不改，只把 Sonnet 換成 Haiku，看差多少）。
     整個 App 照正式版跑、照樣以為自己在叫 Sonnet，只在請求送出去的最後一刻換掉模型，所以兩版的提示詞和流程一字不差。
     現場寫過的教案、這堂的花費另外存一份（名稱加 _hk），兩版不會混在一起。haiku-only.html 只在那個分頁有效 */
  /* 平板 App 暫時用 Haiku（1/2 22:17 台灣 Richard：先放到平板正式版給自己和別人測，測完換回來）。
     換回 Sonnet：下面這個 1 改成 0，跑 python3 mixa/build.py、python3 app/build.py、合併到 main，平板重開 App 就好。
     只認平板外殼（MainActivity.java 的 NotesApp/）；iPad 外殼也帶 NotesApp/ 所以另外排除；手機 App 和瀏覽器沒有這個字。
     不看也不寫任何存起來的開關，所以關掉後平板上不會殘留；_hk 那兩格正式版不讀。
     開著的時候，平板上以前存過的思考模型、分頁裡別的測試版記號都不算數，不然有些人會測到別種組合 */
  const TABLET_HAIKU = 1;
  const TH = !!TABLET_HAIKU && /NotesApp\//.test(navigator.userAgent) && !/NoteThingsIOS/.test(navigator.userAgent);
  if (TH) try { ['mixa_haiku', 'mixa_save'].forEach(k => sessionStorage.removeItem(k)); sessionStorage.setItem('mixa_mix2', '1'); } catch (e) {}   // 筆記頁也會跑到這裡，而且比較晚：用設的，不能用清的，不然上課頁的合作上課會被關掉
  const HS = TH || (() => { try { return sessionStorage.getItem('mixa_hswap') === '1'; } catch (e) { return false; } })();
  if (HS) { window.__ntHS = 1; try { window.top.document.title = 'Note Things Haiku 對照版'; } catch (e) {} }
  const KN = k => HS && (k === 'mixa_sheets' || k === 'nt_use_ls') ? k + '_hk' : k;

  /* ---- 3＋4：這一頁讀到的值 ---- */
  const FAKE = 'sk-ant-server';   // 不是金鑰，只是讓 App 的「有金鑰嗎」判斷通過；真正的請求由下面的 fetch 改走伺服器
  const OVR = { ntut_claude_key: () => FAKE, nqt_nbrain_key: () => FAKE, 'nqp:key': () => FAKE,
    tri_el_key: () => '', tri_dg_key: () => '', mixa_stt: () => 'qw', beta_stt: () => 'qw', beta_ttsp: () => 'qw',
    qw_relay: () => BASE, qw_pass: () => tok() };
  if (TH) OVR.beta_brain = () => 'claude-sonnet-5-6';   // 送出去時一律換成 Haiku
  Storage.prototype.getItem = function (k) { if (this === S && Object.prototype.hasOwnProperty.call(OVR, k)) return OVR[k](); return gi.call(this, this === S ? KN(k) : k); };
  Storage.prototype.setItem = function (k, v) { if (this === S && Object.prototype.hasOwnProperty.call(OVR, k)) return; return si.call(this, this === S ? KN(k) : k, v); };
  Storage.prototype.removeItem = function (k) { if (this === S && Object.prototype.hasOwnProperty.call(OVR, k)) return; return ri.call(this, this === S ? KN(k) : k); };

  /* ---- 2：Claude 請求改走伺服器 ---- */
  const F = F0, API = 'https://api.anthropic.com/';
  /* 12/22 Richard：思考用的 Sonnet 換成 5.6。5.6 跟 5.5 有兩點不同，集中在這裡處理，各頁面不用各改一份：
     1. 不能關思考（between_tools／disabled 會 400）→ 拿掉這個設定，思考多少由 effort 決定。
     2. 之前的對話、系統提示、工具只要改過，帶回去的 thinking 區塊就會 400 → 被拒時拿掉 thinking 區塊重送一次。
     伺服器還沒放行 5.6（剛更新的那幾分鐘）→ 這次先用 5.5。 */
  const S56 = 'claude-sonnet-5-6', isTh = b => !!b && (b.type === 'thinking' || b.type === 'redacted_thinking');
  const noTh = b => ({ ...b, messages: (b.messages || []).map(m => Array.isArray(m.content) && m.content.some(isTh) ? { ...m, content: m.content.filter(x => !isTh(x)) } : m).filter(m => !Array.isArray(m.content) || m.content.length) });
  async function send56(u, o, b) {
    if (b.thinking && b.thinking.type !== 'adaptive') { b = { ...b }; delete b.thinking; }
    const go = x => sure(u, { ...o, body: JSON.stringify(x) });
    const r = await go(b); if (r.status !== 400) return r;
    let m = ''; try { m = String((await r.clone().json()).error.message || ''); } catch (e) {}
    if (/不開放/.test(m) && m.includes(S56)) return go({ ...noTh(b), model: 'claude-sonnet-5-5' });
    if (/thinking|different conversation/i.test(m) && (b.messages || []).some(x => Array.isArray(x.content) && x.content.some(isTh))) return go(noTh(b));
    return r; }
  /* 對照版：換成 Haiku 5.5。思考跟原本一樣：5.6 一定會想（拿掉設定、強弱照 effort）；5.5 的「不先想」between_tools Haiku 不認得，改成它的寫法 disabled */
  async function sendHk(u, o, b) {
    const off = b.thinking && b.thinking.type !== 'adaptive' && !/5[-]6$/.test(b.model); b = { ...b, model: 'claude-haiku-5-5' };
    if (off) b.thinking = { type: 'disabled' }; else if (b.thinking && b.thinking.type !== 'adaptive') delete b.thinking;
    const go = x => sure(u, { ...o, body: JSON.stringify(x) }), r = await go(b); if (r.status !== 400) return r;
    return (b.messages || []).some(x => Array.isArray(x.content) && x.content.some(isTh)) ? go(noTh(b)) : r; }
  /* 12/22 抓 bug（B02）：上課中網路閃斷一下，學生那句話就不見了，還跳英文「Failed to fetch」。根因：連不上時沒有人重試。
     所有 AI 請求都經過這裡，所以只在這裡處理一次：連不上（fetch 直接失敗，伺服器沒收到）就等網路回來再送，最多約 12 秒；被取消（插話、結束上課）立刻放棄。
     有收到回應的（不管狀態碼）不重送，避免重複計費。 */
  /* 12/27 Richard：網路明明正常，卻一直跳「網路有問題」。根因：以前只要一個請求失敗、一條語音連線被伺服器關掉、或裝置說一聲 offline，就直接當成網路斷了，沒有人去確認。
     現在全部問這裡：真的連一次我們的伺服器（不用登入、不花費用），隔 1.2 秒兩次都不通才算斷線。斷線後每 3 秒再試，通了就發 nt-net 讓提示自己收掉。
     down()＝已確認不通；check()＝現在確認一次，回傳是不是不通。 */
  const Net = window.__ntNet = (() => { let bad = false, p = null, tm = 0;
    const hit = () => new Promise(ok => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 5000); F0(BASE + '/', { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: ac.signal }).then(() => ok(true), () => ok(false)).then(() => clearTimeout(t)); });
    const set = v => { clearTimeout(tm); if (v) tm = setTimeout(again, 3000); if (v === bad) return; bad = v; dispatchEvent(new CustomEvent('nt-net', { detail: v })); };
    const again = async () => { if (document.hidden) { tm = setTimeout(again, 3000); return; } set(!(await hit())); };
    const check = () => p || (p = (async () => { let up = await hit(); if (!up && !bad) { await new Promise(z => setTimeout(z, 1200)); up = await hit(); } p = null; set(!up); return !up; })());
    addEventListener('offline', check); addEventListener('online', () => { if (bad) again(); }); if (navigator.onLine === false) check();
    return { down: () => bad, check }; })();
  const nap = (ms, sg) => new Promise(ok => { const f = () => { clearTimeout(t); removeEventListener('online', f); removeEventListener('nt-net', f); sg && sg.removeEventListener('abort', f); ok(); }; const t = setTimeout(f, ms); addEventListener('online', f); addEventListener('nt-net', f); sg && sg.addEventListener('abort', f); });
  async function sure(u, o) {
    const sg = o.signal, once = o.body && typeof o.body !== 'string'; let over = false; const done = () => { over = true; Tell.clear('net'); };
    for (let k = 0; ; k++) {
      try { const r = await F(u, o); if (k) done(); return r; }
      catch (e) { if ((sg && sg.aborted) || (e && e.name === 'AbortError')) { over = true; throw e; }
        if (once || k >= 4) { const off = await Net.check(); done(); throw Object.assign(new Error(off ? '網路斷了，這句沒有送出去。連上後再說一次' : '老師沒接上，這句沒有送出去。再說一次'), { offline: true }); }
        /* 先安靜地重送；確認網路真的不通才說 */
        if (!k) Net.check().then(off => { if (off && !over && !(sg && sg.aborted)) Tell.say('網路不穩，正在重新連線', { id: 'net', ms: 15000 }); });
        await nap(k && Net.down() ? 4000 : [400, 900, 2000, 3000][k], sg);
        if (sg && sg.aborted) { over = true; throw new DOMException('Aborted', 'AbortError'); } } } }
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input && input.url) || '';
    if (!url.startsWith(API)) return F(input, init);
    init = init || {};
    const h = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
    ['x-api-key', 'anthropic-dangerous-direct-browser-access'].forEach(k => h.delete(k));
    const t = tok(); if (!t) { Gate.show(); return Promise.reject(new Error('還沒登入：請先登入 Note Things')); }
    h.set('authorization', 'Bearer ' + t);
    const u2 = BASE + '/claude/' + url.slice(API.length), o2 = { ...init, headers: h, ...(input instanceof Request && !init.body ? { method: input.method, body: input.body, duplex: 'half' } : {}) };
    let b56 = null; if (typeof o2.body === 'string' && o2.body.includes(S56)) { try { b56 = JSON.parse(o2.body); } catch (e) {} if (b56 && b56.model !== S56) b56 = null; }
    let bhk = null; if (HS && typeof o2.body === 'string' && o2.body.includes('claude-sonnet-')) { try { bhk = JSON.parse(o2.body); } catch (e) {} if (bhk && !/^claude-sonnet-/.test(bhk.model || '')) bhk = null; }
    const p = bhk ? sendHk(u2, o2, bhk) : b56 ? send56(u2, o2, b56) : sure(u2, o2);
    return p.then(r => { if (r.status === 401) { del('nt_srv_sess'); cookie(''); Gate.show('登入已失效，請重新登入'); } return r; });
  };

  /* ---- 6：提醒（12/22 抓 bug B01、B03）----
     根因：App 的提醒分散在三個地方，而且學生都看不到或看不懂：hint() 寫進 #hint，但主題樣式把 #hint 整個藏起來（麥克風被拒絕時畫面什麼都沒說）；
     bridge 的錯誤寫進 #btToast，內容是「大腦錯誤 529 …」這種原始錯誤。
     現在統一從這裡顯示一張小卡：說發生什麼事、可以怎麼做，需要時給一顆按鍵。其他檔案用 window.__ntNotice(文字, { id, ms, act, run })。 */
  const APP = /; wv\)/.test(navigator.userAgent) || location.hostname === 'appassets.androidplatform.net';
  const typeIn = () => { try { window.__mixText && window.__mixText.enter(true); } catch (e) {} };
  const RULE = [
    [/麥克風被拒絕|NotAllowed|Permission/i, () => ({ id: 'mic', t: APP ? '麥克風沒有開啟權限。到系統設定 → 應用程式 → Note Things → 權限，打開麥克風' : '麥克風被擋住了。點網址列左邊的圖示，把麥克風改成允許', act: '先用打字', run: typeIn, ms: 12000 })],
    [/麥克風被別的程式占用|NotReadable/i, () => ({ id: 'mic', t: '麥克風正被別的 App 使用，關掉它再按一次', act: '先用打字', run: typeIn, ms: 10000 })],
    [/麥克風打不開|NotFoundError/i, () => ({ id: 'mic', t: '找不到可以用的麥克風', act: '先用打字', run: typeIn, ms: 10000 })],
    [/千問|語音連線|聽寫|念稿/, () => ({ id: 'voice', t: '語音暫時連不上。檢查網路後再按一次麥克風', act: '先用打字', run: typeIn, ms: 10000 })],
    [/Failed to fetch|NetworkError|Load failed|網路斷了/i, () => ({ id: 'net', t: '網路斷了，這句沒有送出去。連上後再說一次', ms: 8000 })],
    [/沒接上，這句沒有送出去/, () => ({ id: 'busy', t: '老師剛才沒接上，請再說一次', ms: 7000 })],
    [/429|忙線|(大腦|串流)錯誤 ?(5\d\d|.*overloaded)/i, () => ({ id: 'busy', t: 'AI 老師現在有點忙，請再說一次', ms: 7000 })],
    [/金鑰無效|大腦錯誤 401|還沒登入/, () => ({ id: 'auth', t: '登入過期了，請重新登入', ms: 7000 })],
    [/大腦(錯誤|串流錯誤)/, () => ({ id: 'busy', t: '剛剛沒有接上，請再說一次', ms: 7000 })],
    [/連線中斷/, () => ({ id: 'voice', t: '連線中斷了，按一下麥克風繼續', ms: 8000 })]
  ];
  const Tell = {
    el: null, tm: 0, id: '',
    mount() { if (this.el || !document.body) return this.el; const st = document.createElement('style');
      st.textContent = `#btToast{display:none!important}
#ntTell{position:fixed;left:50%;top:max(14px,var(--ntst,env(safe-area-inset-top,0px)));translate:-50% 0;z-index:2147483100;display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:min(560px,calc(100vw - 32px));padding:10px 16px;border-radius:20px;
background:var(--gdG,var(--pane,#fff));color:var(--gdInk,var(--ink,#1d1d1f));box-shadow:var(--gdGs,0 10px 30px -12px rgba(0,0,0,.4),0 0 0 .75px rgba(127,127,127,.28));-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);
font:500 14px/1.5 system-ui,-apple-system,"Noto Sans TC",sans-serif;text-wrap:pretty;opacity:0;scale:.96;visibility:hidden;transform:translateY(-10px);transition:opacity .22s ease,scale .55s cubic-bezier(.28,.4,.1,1),transform .55s cubic-bezier(.28,.4,.1,1),visibility 0s linear .3s}
#ntTell.on{opacity:1;scale:1;visibility:visible;transform:none;transition-delay:0s}#ntTell.lo{top:max(70px,calc(var(--ntst,env(safe-area-inset-top,0px)) + 70px))}
#ntTell svg{width:20px;height:20px;flex:none;fill:none;stroke:var(--gdLn,var(--accent,#a87b29));stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#ntTell button{all:unset;box-sizing:border-box;flex:none;min-height:36px;display:grid;place-items:center;padding:0 14px;border-radius:18px;background:var(--gdM,var(--ink,#1d1d1f));color:var(--gdOn,var(--pane,#fff));font:600 13.5px/1 inherit;font-family:inherit;white-space:nowrap;cursor:pointer}
@media (prefers-reduced-motion:reduce){#ntTell{transition:opacity .2s,visibility 0s linear .2s;transform:none;scale:1}}`;
      document.head.appendChild(st); const d = this.el = document.createElement('div'); d.id = 'ntTell'; d.setAttribute('role', 'status'); d.setAttribute('aria-live', 'polite');
      d.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.4v.1"/></svg><span></span>';
      d.addEventListener('click', e => { const b = e.target.closest('button'); this.clear(); if (b && this.run) { try { this.run(); } catch (x) {} } }); document.body.appendChild(d); return d; },
    /* 一條線介面有自己的提示卡（app/tell.js），那時全部交給它，同一件事只說一次；它也看 #hint 和 #btToast，所以只有重新連線這種要另外告訴它 */
    say(t, o) { o = o || {}; if (window.__lnTell) { if (o.id === 'net') window.__lnTell(t); return; } const d = this.mount(); if (!d || !t) return; this.id = o.id || ''; this.run = o.run; d.querySelector('span').textContent = t; const b = d.querySelector('button'); if (b) b.remove();
      if (o.act) { const n = document.createElement('button'); n.type = 'button'; n.textContent = o.act; d.appendChild(n); }
      /* 外框左上的膠囊、右上的「⋯」在窄畫面會擋到，往下移一排 */
      d.classList.toggle('lo', innerWidth < 1000 || document.body.classList.contains('v15m')); d.classList.add('on'); clearTimeout(this.tm); this.tm = setTimeout(() => this.clear(), o.ms || 5000); },
    clear(id) { if (id === 'net' && window.__ntTell) window.__ntTell.ok(); if (id && id !== this.id) return; clearTimeout(this.tm); this.id = ''; if (this.el) this.el.classList.remove('on'); },
    raw(m) { const s = String(m || '').trim(); if (!s) return false; for (const [re, f] of RULE) if (re.test(s)) { const o = f(); this.say(o.t, o); return true; } return false; },
    /* 監看舊的兩個出口：#hint 只轉出事的那幾種（平常的「連線中」「換你說」不用跳）；#btToast 全部轉 */
    watch() { const see = (el, all) => { if (!el || el.__ntW) return; el.__ntW = 1; let last = ''; const f = () => { const s = el.textContent; if (all ? el.style.display === 'none' : s === last) { last = s; return; } last = s; if (!this.raw(s) && all && s) this.say(s, { ms: 5000 }); };
        new MutationObserver(f).observe(el, { childList: true, characterData: true, subtree: true, attributes: !!all, attributeFilter: all ? ['style'] : undefined }); };
      see(document.getElementById('hint'), false); const t = document.getElementById('btToast'); if (t) see(t, true); else { const m = new MutationObserver(() => { const x = document.getElementById('btToast'); if (x) { m.disconnect(); see(x, true); } }); m.observe(document.body, { childList: true }); } }
  };
  window.__ntNotice = (t, o) => Tell.say(t, o);
  document.addEventListener('DOMContentLoaded', () => Tell.watch());
  /* 沒有網路：說清楚還能做什麼，回來了也說一聲。筆記頁和學習頁都載入這支，藏著的那頁不說 */
  const seen = () => { try { const f = window.frameElement; return !f || f.checkVisibility({ opacityProperty: true, visibilityProperty: true }); } catch (e) { return true; } };
  let wasOff = false;
  addEventListener('nt-net', e => { if (e.detail) { wasOff = true; if (seen()) Tell.say('沒有網路。筆記照樣能寫，AI 老師要等連上網', { id: 'off', ms: 8000 }); return; } if (wasOff && seen()) Tell.say('網路回來了', { id: 'off', ms: 2200 }); wasOff = false; });

  /* ---- 1：登入畫面 ---- */
  const Gate = {
    el: null,
    show(msg) { const go = () => { if (!this.el) this.build(); const was = this.el.style.display === 'flex'; this.el.style.display = 'flex'; if (!msg && !was) this.msg(''); this.google(); if (msg) this.msg(msg); /* 已經開著、又沒有新訊息：留著原本那句，不然剛說完「登入已失效」就被下一個請求或登入鍵的說明清掉 */ };
      document.body ? go() : document.addEventListener('DOMContentLoaded', go, { once: true }); },
    hide() { if (this.el) this.el.style.display = 'none'; },
    msg(m) { const n = this.el && this.el.querySelector('.ntgM'); if (n) n.textContent = m; },
    build() {
      const st = document.createElement('style');
      st.textContent = `#ntGate{position:fixed;inset:0;z-index:2147483600;display:none;align-items:center;justify-content:center;background:rgba(255,255,255,.96);font:15px/1.5 system-ui,-apple-system,"Noto Sans TC",sans-serif;color:#111}
#ntGate .bx{width:min(360px,88vw);padding:28px 24px;border:1px solid #e5e5e5;border-radius:16px;background:#fff;box-shadow:0 8px 30px rgba(0,0,0,.08);text-align:center}
#ntGate .ntLogo{display:block;margin:0 auto 12px;color:#111}#ntGate h2{margin:0 0 6px;font-size:20px}#ntGate .sub{color:#666;font-size:13px;margin-bottom:18px}
#ntGate .gbtn{display:flex;justify-content:center;min-height:44px}#ntGate .ntgM{min-height:20px;margin-top:12px;color:#b00020;font-size:13px}
#ntGate .alt{margin-top:14px;font-size:13px;color:#555;background:none;border:0;text-decoration:underline;cursor:pointer}
#ntGate form{display:none;margin-top:10px;gap:8px}#ntGate form.on{display:flex}#ntGate input{flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;font-size:15px}
#ntGate form button{padding:10px 14px;border:0;border-radius:10px;background:#111;color:#fff;font-size:15px}
@media (prefers-color-scheme: dark){#ntGate{background:rgba(20,20,22,.96);color:#eee}#ntGate .bx{background:#1d1d1f;border-color:#333}#ntGate .sub,#ntGate .alt{color:#aaa}#ntGate input{background:#2a2a2c;color:#eee;border-color:#444}#ntGate .ntLogo{color:#f1ece2}#ntGate .ntLs{fill:#c9a052}}
#key,label[for="key"],#key+small,#ckey,label[for="ckey"],#ckey+small,#kG,#btKE2,label[for="btKE2"],#btKC2,label[for="btKC2"],#btKC,label[for="btKC"],#btKE,label[for="btKE"],#btKD,label[for="btKD"],#qwRelay,label[for="qwRelay"],#qwPass,label[for="qwPass"],#btStt option[value="el"],#btStt option[value="dg"],#btTtsP option[value="el"],#btSetBlk>b{display:none!important}`;
      document.head.appendChild(st);
      const d = document.createElement('div'); d.id = 'ntGate';
      d.innerHTML = '<div class="bx"><svg class="ntLogo" viewBox="70 70 380 380" width="64" height="64" aria-hidden="true"><defs><mask id="ntLm"><rect x="0" y="0" width="512" height="512" fill="#fff"/><circle cx="388" cy="124" r="50"/></mask></defs><g mask="url(#ntLm)" fill="currentColor"><circle cx="256" cy="256" r="176" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="256" cy="256" r="160" fill="none" stroke="currentColor" stroke-width="2"/><g transform="translate(176 168)"><rect width="8" height="176"/><rect x="152" width="8" height="176"/><polygon points="0,0 30,0 160,176 130,176"/><rect x="-20" y="-4" width="50" height="6"/><rect x="-20" y="174" width="48" height="6"/><rect x="132" y="-4" width="48" height="6"/></g></g><path d="M388 78 Q388 124 434 124 Q388 124 388 170 Q388 124 342 124 Q388 124 388 78Z" fill="#b08a3e" class="ntLs"/></svg><h2>登入 Note Things</h2><div class="sub">登入後才能使用 AI 老師</div><div class="gbtn"></div><div class="ntgM"></div>' +
        '<button type="button" class="alt">用通行密碼登入</button><form><input type="password" autocomplete="current-password" aria-label="通行密碼" placeholder="通行密碼"><button type="submit">登入</button></form></div>';
      document.body.appendChild(d); this.el = d;
      d.querySelector('.alt').onclick = () => { d.querySelector('form').classList.add('on'); d.querySelector('input').focus(); };
      d.querySelector('form').onsubmit = e => { e.preventDefault(); const v = d.querySelector('input').value; d.querySelector('input').value = ''; this.login('/auth/pass', { pass: v }); };
    },
    google() { const box = this.el.querySelector('.gbtn'); if (box.dataset.ok) return; box.dataset.ok = '1';
      /* 12/20 Richard 在平板 APK 按 Google 登入跳 400 origin_mismatch：App 的網頁來源是 appassets.androidplatform.net（不在 Google 允許清單），
         而且 Google 本來就不讓 App 內嵌的網頁登入。App 裡不顯示 Google 鈕，直接給通行密碼。 */
      if (location.hostname === 'appassets.androidplatform.net' || window.__ntApk) {
        /* App 外殼有原生 Google 登入（NTAuth，Android Credential Manager）就用它：拿到 Google ID token 交給伺服器 /auth/google（12/20 Richard 要 App 裡也能 Google 登入）。
           回呼是外殼在最上層頁面呼叫 window.__ntAuthResult，所以掛在 top（平板正式版的學習頁在 iframe 裡）。沒有 NTAuth（舊版 APK）就只給通行密碼。 */
        let NA = null; try { NA = window.NTAuth || (top !== window && top.NTAuth) || null; } catch (e) {}
        if (NA && NA.google) {
          box.innerHTML = '<button type="button" class="ntG" style="display:flex;align-items:center;gap:10px;height:44px;padding:0 20px;border-radius:22px;border:1px solid #dadce0;background:#fff;color:#1f1f1f;font:500 15px system-ui,sans-serif;cursor:pointer">'
            + '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>用 Google 登入</button>';
          const setCb = f => { try { window.__ntAuthResult = f; if (top !== window) top.__ntAuthResult = f; } catch (e) {} };
          setCb((ok, v) => { if (ok) this.login('/auth/google', { credential: v }); else this.msg(v || 'Google 登入失敗，可改用通行密碼'); });
          box.querySelector('.ntG').onclick = () => { this.msg('開啟 Google 帳號選單…'); try { NA.google(); } catch (e) { this.msg('Google 登入無法使用，可改用通行密碼'); } };
          return; }
        box.style.display = 'none'; const a = this.el.querySelector('.alt'); if (a) a.style.display = 'none';
        this.el.querySelector('form').classList.add('on'); this.msg('App 裡請用通行密碼登入'); return; }
      const init = () => { try { google.accounts.id.initialize({ client_id: CID, callback: r => this.login('/auth/google', { credential: r.credential }), auto_select: true, ux_mode: 'popup' });
        google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'zh-TW' }); google.accounts.id.prompt(); } catch (e) { this.msg('Google 登入載入失敗，可改用通行密碼'); } };
      if (window.google && google.accounts && google.accounts.id) return init();
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = init; s.onerror = () => this.msg('Google 登入載入失敗，可改用通行密碼'); document.head.appendChild(s); },
    async login(path, body) { this.msg('登入中…');
      try { const r = await F(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.token) { this.msg(j.error || ('登入失敗（' + r.status + '）')); return; }
        put('nt_srv_sess', JSON.stringify({ token: j.token, exp: j.exp, who: j.email || '通行密碼' })); await cookie(j.token); this.msg('');
        if (LOGIN) { location.replace(safeNext(new URLSearchParams(location.search).get('next'))); return; }
        this.hide(); Info.render();
      } catch (e) { this.msg('連不到伺服器，請檢查網路'); } }
  };

  /* 登入後要回去的頁面：只能是同一個網站的路徑（12/20 稽核：「/\evil.com」會被瀏覽器當成 //evil.com，變成登入後跳到假網站） */
  function safeNext(n) { try { const u = new URL(n || '/', location.origin); return u.origin === location.origin ? u.pathname + u.search + u.hash : '/'; } catch (e) { return '/'; } }

  /* ---- 5：設定裡顯示登入狀態 ---- */
  const Info = {
    render() { ['btPanel', 'settings', 'shSet'].forEach(id => { const host = document.getElementById(id); if (!host) return;
      let b = host.querySelector('.ntSrvInfo'); if (!b) { b = document.createElement('div'); b.className = 'ntSrvInfo'; b.style.cssText = 'margin:8px 0;padding:8px 10px;border:1px solid rgba(127,127,127,.35);border-radius:8px;font-size:13px';
        const at = id === 'btPanel' ? host.querySelector('.note') : host.querySelector('h2,h3'); at ? at.insertAdjacentElement('afterend', b) : host.prepend(b); }
      const s = sess(); b.innerHTML = ''; const t = document.createElement('span');
      t.textContent = s ? '已登入：' + (s.who || '') + '。AI 金鑰都放在伺服器，這裡不用填。' : '還沒登入。'; b.appendChild(t);
      const x = document.createElement('button'); x.type = 'button'; x.textContent = s ? '登出' : '登入'; x.style.cssText = 'margin-left:8px;padding:2px 10px;border-radius:8px;border:1px solid #888;background:none;color:inherit';
      x.onclick = async () => { if (s) await logout(false); Gate.show(); Info.render(); }; b.appendChild(x);
      if (s) { const y = document.createElement('button'); y.type = 'button'; y.textContent = '登出所有裝置'; y.style.cssText = x.style.cssText; y.title = '手機遺失或密碼外流時用：所有裝置上的登入都會失效';
        let arm = 0; y.onclick = async () => { if (Date.now() - arm > 4000) { arm = Date.now(); y.textContent = '再按一次確定'; return; } await logout(true); Gate.show(); Info.render(); }; b.appendChild(y); } }); }
  };
  const mo = new MutationObserver(() => { if (document.getElementById('btPanel') && !document.querySelector('#btPanel .ntSrvInfo')) Info.render(); });
  document.addEventListener('DOMContentLoaded', () => { mo.observe(document.body, { childList: true }); Info.render(); if ((!sess() && !window.__ntSrvLazy) || LOGIN) Gate.show(); else Gate.build(); });
  window.__ntSrv = { base: BASE, token: tok, logout: async all => { await logout(all); Gate.show(); }, me: () => F(BASE + '/me', { headers: { authorization: 'Bearer ' + tok() } }).then(r => r.json()) };
})();

