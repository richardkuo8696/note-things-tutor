/* MIX A 走伺服器（12/20 Richard：網頁不能再有任何金鑰輸入，金鑰只放伺服器；別人不能用他的額度）
   放在 <head> 最前面，比 App 和語音轉接（bridge）都早跑：
   1. 登入：Google 登入（只有伺服器 ALLOWED_EMAILS 裡的帳號拿得到通行證），App 裡不能用 Google 時可用通行密碼。通行證存 localStorage nt_srv_sess，30 天。
   2. 所有送往 api.anthropic.com 的請求改送伺服器 /claude/…，拿掉金鑰標頭、改帶通行證；金鑰由伺服器加。
   3. App 各處「有沒有金鑰」的判斷，在這一頁一律回答「有」（只在這一頁的讀取上回答，localStorage 裡原本的值不動、也不讀出來，其他頁面不受影響）。
   4. 千問聽寫／念稿：中轉站網址＝伺服器，通行密碼欄＝通行證；ElevenLabs、Deepgram 這一頁不用（要金鑰）。
   5. 設定裡所有金鑰、密碼欄位藏起來，改顯示「已登入」與登出。
   localStorage nt_srv 可改伺服器網址（預設 qwen-relay）。 */
(() => {
  const S = window.localStorage, gi = Storage.prototype.getItem, si = Storage.prototype.setItem, ri = Storage.prototype.removeItem;
  const raw = k => { try { return gi.call(S, k); } catch (e) { return null; } };
  const put = (k, v) => { try { si.call(S, k, v); } catch (e) {} }, del = k => { try { ri.call(S, k); } catch (e) {} };
  const BASE = (raw('nt_srv') || 'https://qwen-relay.richardkuo8696.workers.dev').trim().replace(/\/+$/, '');
  const CID = '@@GDRIVE_CID@@';
  const sess = () => { try { const o = JSON.parse(raw('nt_srv_sess') || 'null'); return o && o.token && o.exp > Date.now() + 60e3 ? o : null; } catch (e) { return null; } };
  const tok = () => (sess() || {}).token || '';
  /* Cloudflare 網站（functions/_middleware.js）看 cookie nt_sess 決定給不給看網頁：登入時一起寫，登出時清掉。GitHub Pages 上寫了也沒影響。 */
  const cookie = (t, exp) => { try { document.cookie = 'nt_sess=' + (t ? encodeURIComponent(t) : '') + '; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '') + '; max-age=' + (t ? Math.floor((exp - Date.now()) / 1000) : 0); } catch (e) {} };
  const LOGIN = /\/login(\.html)?$/.test(location.pathname);
  { const s0 = sess(); if (s0 && !/(?:^|;\s*)nt_sess=/.test(document.cookie)) cookie(s0.token, s0.exp); }

  /* ---- 3＋4：這一頁讀到的值 ---- */
  const FAKE = 'sk-ant-server';   // 不是金鑰，只是讓 App 的「有金鑰嗎」判斷通過；真正的請求由下面的 fetch 改走伺服器
  const OVR = { ntut_claude_key: () => FAKE, nqt_nbrain_key: () => FAKE, 'nqp:key': () => FAKE,
    tri_el_key: () => '', tri_dg_key: () => '', mixa_stt: () => 'qw', beta_stt: () => 'qw', beta_ttsp: () => 'qw',
    qw_relay: () => BASE, qw_pass: () => tok() };
  Storage.prototype.getItem = function (k) { if (this === S && Object.prototype.hasOwnProperty.call(OVR, k)) return OVR[k](); return gi.call(this, k); };
  Storage.prototype.setItem = function (k, v) { if (this === S && Object.prototype.hasOwnProperty.call(OVR, k)) return; return si.call(this, k, v); };
  Storage.prototype.removeItem = function (k) { if (this === S && Object.prototype.hasOwnProperty.call(OVR, k)) return; return ri.call(this, k); };

  /* ---- 2：Claude 請求改走伺服器 ---- */
  const F = window.fetch.bind(window), API = 'https://api.anthropic.com/';
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input && input.url) || '';
    if (!url.startsWith(API)) return F(input, init);
    init = init || {};
    const h = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
    ['x-api-key', 'anthropic-dangerous-direct-browser-access'].forEach(k => h.delete(k));
    const t = tok(); if (!t) { Gate.show(); return Promise.reject(new Error('還沒登入：請先登入 Note Things')); }
    h.set('authorization', 'Bearer ' + t);
    const p = F(BASE + '/claude/' + url.slice(API.length), { ...init, headers: h, ...(input instanceof Request && !init.body ? { method: input.method, body: input.body, duplex: 'half' } : {}) });
    return p.then(r => { if (r.status === 401) { del('nt_srv_sess'); cookie(''); Gate.show('登入已失效，請重新登入'); } return r; });
  };

  /* ---- 1：登入畫面 ---- */
  const Gate = {
    el: null,
    show(msg) { const go = () => { if (!this.el) this.build(); this.el.style.display = 'flex'; this.msg(msg || ''); this.google(); };
      document.body ? go() : document.addEventListener('DOMContentLoaded', go, { once: true }); },
    hide() { if (this.el) this.el.style.display = 'none'; },
    msg(m) { const n = this.el && this.el.querySelector('.ntgM'); if (n) n.textContent = m; },
    build() {
      const st = document.createElement('style');
      st.textContent = `#ntGate{position:fixed;inset:0;z-index:2147483600;display:none;align-items:center;justify-content:center;background:rgba(255,255,255,.96);font:15px/1.5 system-ui,-apple-system,"Noto Sans TC",sans-serif;color:#111}
#ntGate .bx{width:min(360px,88vw);padding:28px 24px;border:1px solid #e5e5e5;border-radius:16px;background:#fff;box-shadow:0 8px 30px rgba(0,0,0,.08);text-align:center}
#ntGate h2{margin:0 0 6px;font-size:20px}#ntGate .sub{color:#666;font-size:13px;margin-bottom:18px}
#ntGate .gbtn{display:flex;justify-content:center;min-height:44px}#ntGate .ntgM{min-height:20px;margin-top:12px;color:#b00020;font-size:13px}
#ntGate .alt{margin-top:14px;font-size:13px;color:#555;background:none;border:0;text-decoration:underline;cursor:pointer}
#ntGate form{display:none;margin-top:10px;gap:8px}#ntGate form.on{display:flex}#ntGate input{flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;font-size:15px}
#ntGate form button{padding:10px 14px;border:0;border-radius:10px;background:#111;color:#fff;font-size:15px}
@media (prefers-color-scheme: dark){#ntGate{background:rgba(20,20,22,.96);color:#eee}#ntGate .bx{background:#1d1d1f;border-color:#333}#ntGate .sub,#ntGate .alt{color:#aaa}#ntGate input{background:#2a2a2c;color:#eee;border-color:#444}}
#key,label[for="key"],#key+small,#ckey,label[for="ckey"],#ckey+small,#kG,#btKE2,label[for="btKE2"],#btKC2,label[for="btKC2"],#btKC,label[for="btKC"],#btKE,label[for="btKE"],#btKD,label[for="btKD"],#qwRelay,label[for="qwRelay"],#qwPass,label[for="qwPass"],#btStt option[value="el"],#btStt option[value="dg"],#btTtsP option[value="el"],#btSetBlk>b{display:none!important}`;
      document.head.appendChild(st);
      const d = document.createElement('div'); d.id = 'ntGate';
      d.innerHTML = '<div class="bx"><h2>登入 Note Things</h2><div class="sub">登入後才能使用 AI 老師</div><div class="gbtn"></div><div class="ntgM"></div>' +
        '<button type="button" class="alt">用通行密碼登入</button><form><input type="password" autocomplete="current-password" aria-label="通行密碼" placeholder="通行密碼"><button type="submit">登入</button></form></div>';
      document.body.appendChild(d); this.el = d;
      d.querySelector('.alt').onclick = () => { d.querySelector('form').classList.add('on'); d.querySelector('input').focus(); };
      d.querySelector('form').onsubmit = e => { e.preventDefault(); const v = d.querySelector('input').value; d.querySelector('input').value = ''; this.login('/auth/pass', { pass: v }); };
    },
    google() { const box = this.el.querySelector('.gbtn'); if (box.dataset.ok) return; box.dataset.ok = '1';
      const init = () => { try { google.accounts.id.initialize({ client_id: CID, callback: r => this.login('/auth/google', { credential: r.credential }), auto_select: true, ux_mode: 'popup' });
        google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'zh-TW' }); google.accounts.id.prompt(); } catch (e) { this.msg('Google 登入載入失敗，可改用通行密碼'); } };
      if (window.google && google.accounts && google.accounts.id) return init();
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = init; s.onerror = () => this.msg('Google 登入載入失敗，可改用通行密碼'); document.head.appendChild(s); },
    async login(path, body) { this.msg('登入中…');
      try { const r = await F(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.token) { this.msg(j.error || ('登入失敗（' + r.status + '）')); return; }
        put('nt_srv_sess', JSON.stringify({ token: j.token, exp: j.exp, who: j.email || '通行密碼' })); cookie(j.token, j.exp); this.msg('');
        if (LOGIN) { const n = new URLSearchParams(location.search).get('next') || '/'; location.replace(/^\/(?!\/)/.test(n) ? n : '/'); return; }
        this.hide(); Info.render();
      } catch (e) { this.msg('連不到伺服器，請檢查網路'); } }
  };

  /* ---- 5：設定裡顯示登入狀態 ---- */
  const Info = {
    render() { ['btPanel', 'settings', 'shSet'].forEach(id => { const host = document.getElementById(id); if (!host) return;
      let b = host.querySelector('.ntSrvInfo'); if (!b) { b = document.createElement('div'); b.className = 'ntSrvInfo'; b.style.cssText = 'margin:8px 0;padding:8px 10px;border:1px solid rgba(127,127,127,.35);border-radius:8px;font-size:13px';
        const at = id === 'btPanel' ? host.querySelector('.note') : host.querySelector('h2,h3'); at ? at.insertAdjacentElement('afterend', b) : host.prepend(b); }
      const s = sess(); b.innerHTML = ''; const t = document.createElement('span');
      t.textContent = s ? '已登入：' + (s.who || '') + '。AI 金鑰都放在伺服器，這裡不用填。' : '還沒登入。'; b.appendChild(t);
      const x = document.createElement('button'); x.type = 'button'; x.textContent = s ? '登出' : '登入'; x.style.cssText = 'margin-left:8px;padding:2px 10px;border-radius:8px;border:1px solid #888;background:none;color:inherit';
      x.onclick = () => { if (s) { del('nt_srv_sess'); cookie(''); try { google.accounts.id.disableAutoSelect(); } catch (e) {} } Gate.show(); Info.render(); }; b.appendChild(x); }); }
  };
  const mo = new MutationObserver(() => { if (document.getElementById('btPanel') && !document.querySelector('#btPanel .ntSrvInfo')) Info.render(); });
  document.addEventListener('DOMContentLoaded', () => { mo.observe(document.body, { childList: true }); Info.render(); if (!sess() || LOGIN) Gate.show(); else Gate.build(); });
  window.__ntSrv = { base: BASE, token: tok, logout: () => { del('nt_srv_sess'); cookie(''); Gate.show(); }, me: () => F(BASE + '/me', { headers: { authorization: 'Bearer ' + tok() } }).then(r => r.json()) };
})();
