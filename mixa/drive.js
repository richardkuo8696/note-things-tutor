/* MIX A 學習檔案同步到自己的 Google 雲端硬碟（Richard 12/20「第 0 步：自用版」）。
   - 只用 drive.file 權限。使用者自己在雲端硬碟建資料夾，用 Google Picker 選它（12/20 Richard：要讓使用者指定資料夾）；
     App 只在那個資料夾裡建立、讀寫自己的「學習檔案.json」。drive.file 下 App 看不到資料夾裡原有的檔案和子資料夾，也看不到雲端硬碟其他東西。
   - 網頁直接用 Google Identity Services 拿短效權杖（約 1 小時），不經過我們的伺服器。
   - 連上時先把雲端那份合併進來（各項以較新的為準），之後本機一有變動，5 秒後上傳。
   - 權杖過期就在下一次按「同步」或開設定時重新拿；App 內嵌網頁（APK）不能登入 Google，請用瀏覽器開網頁版。
   用戶端 ID 是公開資訊（不是密碼）；也可用 localStorage mixa_gdrive_cid 覆蓋。localStorage mixa_gdrive=1 表示使用者連過。 */
(() => {
  'use strict';
  if (window.__mixDrive) return;
  const PKEY = '@@GDRIVE_PKEY@@', APPID = '@@GDRIVE_APPID@@';
  const CID = (() => { try { return localStorage.getItem('mixa_gdrive_cid') || '@@GDRIVE_CID@@'; } catch (e) { return '@@GDRIVE_CID@@'; } })();
  const SCOPE = 'https://www.googleapis.com/auth/drive.file', FILE = '學習檔案.json', API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  /* 12/20 稽核：Google 存取權杖只放這個分頁的 sessionStorage（關掉分頁就沒了），不放 localStorage（同網域任何頁面都讀得到）；舊的那份清掉 */
  const SS = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  try { localStorage.removeItem('mixa_gdrive_tok'); } catch (e) {}
  const ready = () => !!CID && !/@@/.test(CID);
  /* App 外殼有原生雲端硬碟授權（NTAuth.drive，Android AuthorizationClient）就用它拿權杖（12/20 Richard：App 裡也要用自己的雲端硬碟）。
     平板正式版的學習頁在 iframe 裡，外殼的物件和回呼都在最上層頁面。沒有的舊版 APK 才算「App 裡不能用」。 */
  const NAT = (() => { try { const n = window.NTAuth || (top !== window && top.NTAuth); return n && typeof n.drive === 'function' ? n : null; } catch (e) { return null; } })();
  const inApp = !NAT && (/; wv\)|NoteThingsApp/i.test(navigator.userAgent) || location.protocol === 'notethings:');   /* iPad 外殼還沒有雲端硬碟授權 */
  function natToken(interactive) { return new Promise((ok, no) => {
    const cb = (good, v) => { if (good && v) { tok = v; exp = Date.now() + 55 * 60e3; LS.set('mixa_gdrive', '1'); SS.set('mixa_gdrive_tok', JSON.stringify({ t: tok, exp })); ok(tok); } else no(new Error(v || '沒有授權')); };
    try { window.__ntDriveResult = cb; if (top !== window) top.__ntDriveResult = cb; } catch (e) {}
    try { NAT.drive(!!interactive); } catch (e) { no(new Error('雲端硬碟授權無法使用')); } }); }
  let tok = '', exp = 0;
  try { const o = JSON.parse(SS.get('mixa_gdrive_tok') || 'null'); if (o && o.exp > Date.now() + 120e3) { tok = o.t; exp = o.exp; } } catch (e) {}
  let  tc = null, fileId = LS.get('mixa_gdrive_file') || '', folder = LS.get('mixa_gdrive_folder') || '', timer = 0, state = '', busy = false;
  const setSt = s => { state = s; document.querySelectorAll('.mxDrvSt').forEach(e => { e.textContent = s; }); };
  const log = (a, b) => { try { const B = window.__mixBr; B && B.log ? B.log(a, b) : console.log('[' + a + ']', b); } catch (e) {} };

  let gis = null;   /* 只載一次：備份頁每重畫一次就會叫一次 warm */
  function loadGis() { return gis = gis || new Promise((ok, no) => { if (window.google && google.accounts && google.accounts.oauth2) return ok();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => ok(); s.onerror = () => { gis = null; s.remove(); no(new Error('載入 Google 登入失敗')); }; document.head.appendChild(s); }); }
  async function token(interactive) {
    if (tok && Date.now() < exp - 60000) return tok;
    if (!ready()) throw new Error('還沒設定 Google 用戶端 ID');
    if (NAT) return natToken(interactive);
    if (inApp) throw new Error('App 裡不能登入 Google，請用瀏覽器開網頁版');
    /* 12/25 Richard：按一鍵生成講義會閃出 Google 登入視窗，不到 0.1 秒又消失。根因：網頁的權杖約一小時就過期，Google 這套登入「安靜更新」（prompt:'none'）也一定會開一個視窗再關掉，
       而讀雲端清單、上傳都會順手來更新。所以沒有按「連接」這類按鍵時，過期就直接說要再連一次，絕對不開視窗。App 外殼有原生授權，安靜更新真的不會跳畫面，照舊。 */
    if (!interactive) throw Object.assign(new Error('雲端硬碟要再連一次'), { again: 1 });
    await loadGis();
    return new Promise((ok, no) => {
      tc = google.accounts.oauth2.initTokenClient({ client_id: CID, scope: SCOPE,
        callback: r => { if (r && r.access_token) { tok = r.access_token; exp = Date.now() + (+r.expires_in || 3600) * 1000; LS.set('mixa_gdrive', '1'); SS.set('mixa_gdrive_tok', JSON.stringify({ t: tok, exp })); ok(tok); } else no(new Error((r && r.error) || '沒有授權')); },
        error_callback: e => no(new Error(e && e.type === 'popup_closed' ? '登入視窗被關掉了' : e && e.type === 'popup_failed_to_open' ? '登入視窗被擋，請按「同步」再試' : '登入失敗')) });
      tc.requestAccessToken({ prompt: '' });
    });
  }
  /* 「從其他 App 搬過來」（12/27，app/move.js）：drive.file 看不到別的 App 建的資料夾，要讀 Goodnotes、Notability 的自動備份得另外要「唯讀」。
     跟上面那把權杖完全分開：只有按「連雲端硬碟」才要、只讀不寫，不會拿去做備份。一樣的規則：不是自己按的就絕對不開 Google 視窗（App 外殼的安靜更新不會跳畫面，可以）。 */
  let rtok = null; try { rtok = JSON.parse(SS.get('nt_move_tok') || 'null'); } catch (e) {}
  const readOk = () => ready() && (NAT ? typeof NAT.driveRead === 'function' : !inApp), readLive = () => !!(rtok && rtok.exp > Date.now() + 60000);
  async function readToken(interactive) {
    if (readLive()) return rtok.t; if (!readOk()) throw new Error('這個版本還不能讀雲端硬碟');
    const keep = (t, s) => { rtok = { t, exp: Date.now() + s * 1000 }; SS.set('nt_move_tok', JSON.stringify(rtok)); return t; };
    if (NAT) return new Promise((ok, no) => { const cb = (good, v) => good && v ? ok(keep(v, 3300)) : no(new Error(v || '沒有授權')); try { window.__ntDriveReadResult = cb; if (top !== window) top.__ntDriveReadResult = cb; } catch (e) {} NAT.driveRead(!!interactive); });
    if (!interactive) throw Object.assign(new Error('要再連一次'), { again: 1 });
    await loadGis();
    return new Promise((ok, no) => google.accounts.oauth2.initTokenClient({ client_id: CID, scope: 'https://www.googleapis.com/auth/drive.readonly', include_granted_scopes: false,
      callback: r => r && r.access_token ? google.accounts.oauth2.hasGrantedAllScopes && !google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive.readonly') ? no(new Error('要勾選允許讀取')) : ok(keep(r.access_token, +r.expires_in || 3600)) : no(new Error('沒有授權')),
      error_callback: e => no(Object.assign(new Error('沒有連上'), { closed: e && e.type === 'popup_closed' })) }).requestAccessToken({ prompt: '' }));
  }
  const readOff = () => { rtok = null; SS.set('nt_move_tok', ''); };
  async function api(url, o = {}) {
    const t = await token(false); const r = await fetch(url, Object.assign({}, o, { headers: Object.assign({ Authorization: 'Bearer ' + t }, o.headers || {}) }));
    if (r.status === 401) { tok = ''; SS.set('mixa_gdrive_tok', ''); throw new Error('授權過期，請按「同步」'); }
    if (r.status === 404) { const e = new Error('找不到檔案'); e.nf = 1; throw e; }
    if (!r.ok) throw new Error('雲端硬碟錯誤 ' + r.status);
    return r; }
  const q = s => encodeURIComponent(s);
  /* Google Picker：讓使用者選自己建好的資料夾（只列資料夾、只能選資料夾） */
  /* Google 的選擇器預設 z-index 約 1000，被設定頁、雲端頁（全螢幕、z-index 很高）蓋住 → 選完帳號後看起來「什麼都沒出現」。拉到最上層。 */
  function pickerOnTop() { if (document.getElementById('mxPickTop')) return; const st = document.createElement('style'); st.id = 'mxPickTop';
    st.textContent = '.picker-dialog-bg{z-index:2147483645 !important}.picker-dialog{z-index:2147483646 !important}'; document.head.appendChild(st); }
  function loadPicker() { pickerOnTop(); return new Promise((ok, no) => { const go = () => window.gapi.load('picker', { callback: ok, onerror: () => no(new Error('載入資料夾選擇器失敗')) });
    if (window.gapi && gapi.load) return go(); const s = document.createElement('script'); s.src = 'https://apis.google.com/js/api.js'; s.onload = go; s.onerror = () => no(new Error('載入資料夾選擇器失敗')); document.head.appendChild(s); }); }
  async function pickFolder() {
    /* App 裡跑不動 Google 的資料夾選擇器（它只認網站網址）：改成用（或建立）雲端硬碟最上層的「Note Things」資料夾 */
    if (NAT) { await token(true); try { const ff = await (await api(API + '/files?q=' + q("name='Note Things' and mimeType='application/vnd.google-apps.folder' and trashed=false") + '&fields=files(id,name)&spaces=drive')).json();
        const f = ff.files && ff.files[0]; if (f) { folder = f.id; fileId = ''; LS.set('mixa_gdrive_folder', f.id); LS.set('mixa_gdrive_fname', f.name); LS.set('mixa_gdrive_file', ''); render(); return f; } } catch (e) {}
      const id = await mkFolder(); return { id, name: 'Note Things' }; }
    const t = await token(true); await loadPicker();
    return new Promise((ok, no) => {
      const P = google.picker, v = new P.DocsView(P.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes('application/vnd.google-apps.folder');
      new P.PickerBuilder().addView(v).setOAuthToken(t).setDeveloperKey(PKEY).setAppId(APPID).setTitle('點一下要用的資料夾（不要點兩下進去），再按左下「選取」').setLocale('zh-TW')
        .setCallback(d => { if (d.action === P.Action.PICKED) { const f = d.docs && d.docs[0]; if (!f) return no(new Error('沒有選到資料夾'));
            folder = f.id; fileId = ''; LS.set('mixa_gdrive_folder', f.id); LS.set('mixa_gdrive_fname', f.name || ''); LS.set('mixa_gdrive_file', ''); render(); ok(f); }
          else if (d.action === P.Action.CANCEL) no(new Error('沒有選資料夾')); }).build().setVisible(true);
    }); }
  /* 12/25 Richard：連雲端硬碟要一按就好。原本 Google 帳號按完，還要在 Google 的選擇器裡挑資料夾（點兩下會進到空的地方，看起來像壞掉）。
     現在一律自己用（或建立）最上層的「Note Things」，只剩 Google 那一次同意；想換資料夾的，設定裡的「換資料夾」還在。 */
  async function auto() { await token(true); return folder ? ensure() : home(); }
  /* 記著的資料夾可能已經不能用：被使用者丟進垃圾桶、刪掉，或這次登入的是另一個 Google 帳號。以前會一直寫到垃圾桶裡，或每次都回「找不到檔案」，
     畫面還是顯示已連接（12/25）。每次打開 App 第一次用到時確認一次，不能用就換成最上層的「Note Things」。 */
  let okFolder = '', ensuring = null;
  function ensure() { if (!folder || okFolder === folder) return Promise.resolve(folder);
    return ensuring = ensuring || (async () => { let gone = false;
      try { gone = !!(await (await api(API + '/files/' + folder + '?fields=id,trashed')).json()).trashed; } catch (e) { if (!e.nf) throw e; gone = true; }
      if (gone) { log('雲端硬碟', '原本的資料夾不在了，改用「Note Things」'); folder = ''; fileId = ''; await home(); }
      okFolder = folder; return folder; })().finally(() => { ensuring = null; }); }
  async function home() {
    try { const f = ((await (await api(API + '/files?q=' + q("name='Note Things' and mimeType='application/vnd.google-apps.folder' and trashed=false") + '&fields=files(id,name)&spaces=drive')).json()).files || [])[0];
      if (f) { folder = f.id; fileId = ''; LS.set('mixa_gdrive_folder', f.id); LS.set('mixa_gdrive_fname', f.name); LS.set('mixa_gdrive_file', ''); render(); return f.id; } } catch (e) { if (/過期|40[13]/.test(e.message || '')) throw e; }
    return mkFolder(); }
  /* 不想自己選：在雲端硬碟最上層建一個「Note Things」資料夾直接用 */
  async function mkFolder() {
    await token(true);
    const id = (await (await api(API + '/files?fields=id,name', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Note Things', mimeType: 'application/vnd.google-apps.folder' }) })).json()).id;
    folder = id; fileId = ''; LS.set('mixa_gdrive_folder', id); LS.set('mixa_gdrive_fname', 'Note Things'); LS.set('mixa_gdrive_file', ''); render(); return id; }
  /* 雲端空間「從雲端硬碟加入」：讓使用者在選擇器裡勾自己原本的檔案（選了 App 才有權限讀） */
  async function pickFiles(parent) {
    if (NAT) throw new Error('App 裡不能挑雲端硬碟原有的檔案：請用「上傳」把檔案加進來，或用網頁版挑選');
    const t = await token(true); await loadPicker();
    return new Promise((ok, no) => {
      const P = google.picker, v = new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(false).setMode(P.DocsViewMode.LIST);
      if (parent) v.setParent(parent);
      new P.PickerBuilder().addView(v).enableFeature(P.Feature.MULTISELECT_ENABLED).setOAuthToken(t).setDeveloperKey(PKEY).setAppId(APPID).setTitle('勾選要加進雲端空間的檔案（可以多選），再按「選取」').setLocale('zh-TW')
        .setCallback(d => { if (d.action === P.Action.PICKED) ok(d.docs || []); else if (d.action === P.Action.CANCEL) ok([]); }).build().setVisible(true);
    }); }
  async function findFile() {
    if (fileId) return fileId;
    if (!folder) throw new Error('還沒選資料夾');
    const ff = await (await api(API + '/files?q=' + q("name='" + FILE + "' and '" + folder + "' in parents and trashed=false") + '&fields=files(id)&spaces=drive')).json();
    let id = ff.files && ff.files[0] && ff.files[0].id;
    if (!id) id = (await (await api(API + '/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FILE, parents: [folder], mimeType: 'application/json' }) })).json()).id;
    fileId = id; LS.set('mixa_gdrive_file', id); return id; }
  async function pull() { const L = window.__mixLearner; const id = await findFile();
    const r = await api(API + '/files/' + id + '?alt=media'); const t = await r.text(); if (!t.trim()) return false;
    let j = null; try { j = JSON.parse(t); } catch (e) { return false; } return L && L.mergeData(j); }
  async function push() { const L = window.__mixLearner; if (!L) return; const id = await findFile();
    await api(UP + '/files/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(L.exportData()) }); }
  async function sync(interactive) {
    if (busy) return; busy = true; setSt('同步中…');
    try { await token(interactive);
      if (!folder) await home(); else await ensure();
      try { await pull(); } catch (e) { if (e.nf) { fileId = ''; LS.set('mixa_gdrive_file', ''); await pull(); } else throw e; }
      await push(); setSt('已同步 ' + new Date().toLocaleTimeString('zh-TW', { hour12: false })); log('雲端硬碟', '學習檔案已同步');  try { window.__mixCloud && window.__mixCloud.afterConnect(); } catch (e) {} }
    catch (e) { setSt(e.message || String(e)); log('雲端硬碟', '同步失敗：' + (e.message || e)); }
    finally { busy = false; } }
  function dirty() { if (LS.get('mixa_gdrive') !== '1') return; clearTimeout(timer);
    timer = setTimeout(() => { if (tok && Date.now() < exp - 60000) sync(false); else setSt('有新內容還沒上傳，按「同步」'); }, 5000); }
  function off() { try { if (tok && window.google) google.accounts.oauth2.revoke(tok, () => {}); } catch (e) {} SS.set('mixa_gdrive_tok', ''); tok = ''; exp = 0; fileId = ''; folder = ''; LS.set('mixa_gdrive', '0'); LS.set('mixa_gdrive_file', ''); LS.set('mixa_gdrive_folder', ''); LS.set('mixa_gdrive_fname', ''); setSt('已中斷連線（雲端上的檔案還在）'); render(); }

  /* 設定頁：放在「學習檔案」區塊最下面 */
  function render() { document.querySelectorAll('.mxDrv').forEach(d => { const on = LS.get('mixa_gdrive') === '1';
    d.querySelector('[data-a=go]').textContent = on ? '同步' : '連接 Google 雲端硬碟'; d.querySelector('[data-a=off]').style.display = on ? '' : 'none';
    d.querySelector('[data-a=pick]').style.display = on ? '' : 'none'; d.querySelector('[data-a=mk]').style.display = folder ? 'none' : '';
    const fn = LS.get('mixa_gdrive_fname'); d.querySelector('.mxDrvF').textContent = folder ? '目前連的資料夾：' + (fn || '（已選）') : '還沒選資料夾'; }); }
  function inject() { document.querySelectorAll('.mxLpBlk').forEach(b => { if (b.querySelector('.mxDrv')) return;
    const d = document.createElement('div'); d.className = 'mxDrv';
    d.innerHTML = '<span>Google 雲端硬碟</span><small>把學習檔案存到你自己的雲端硬碟，換裝置也能接著用。</small>' +
      '<small>按「連接」後選一個資料夾：在選擇器裡「點一下」資料夾再按左下「選取」（點兩下會進到資料夾裡面，裡面只列子資料夾，看起來會是空的）。不想選就按「幫我建資料夾」，會在雲端硬碟最上層建一個「Note Things」。App 只會在這個資料夾裡建立並讀寫自己的檔案：「學習檔案.json」，以及雲端空間的「檔案」「上課紀錄」兩個子資料夾。' +
      'Google 給的權限（drive.file）只允許 App 碰你選的資料夾和它自己建的檔案：你雲端硬碟裡的其他檔案、這個資料夾裡原本就有的檔案和子資料夾，App 都看不到也改不到。</small>' +
      '<small class="mxDrvF"></small>' +
      '<div class="row"><button type="button" data-a="go"></button><button type="button" data-a="mk">幫我建資料夾</button><button type="button" data-a="pick">換資料夾</button><button type="button" data-a="off">中斷連線</button></div><small class="mxDrvSt"></small>';
    d.querySelector('[data-a=go]').onclick = () => sync(true);
    d.querySelector('[data-a=off]').onclick = off;
    d.querySelector('[data-a=mk]').onclick = async () => { try { await mkFolder(); sync(true); } catch (e) { setSt(e.message || String(e)); } };
    d.querySelector('[data-a=pick]').onclick = async () => { try { await pickFolder(); sync(true); } catch (e) { setSt(e.message || String(e)); } };
    if (!ready()) d.querySelector('.mxDrvSt').textContent = '雲端硬碟功能還沒設定好';
    else if (inApp) d.querySelector('.mxDrvSt').textContent = 'App 裡不能登入 Google，請用瀏覽器開網頁版連接';
    else if (state) d.querySelector('.mxDrvSt').textContent = state;
    b.appendChild(d); render(); }); }
  setInterval(inject, 1500);
  /* 雲端空間（mixa/cloud.js）暫時用雲端硬碟當儲存處（Richard 12/20：R2 先不開）：借它權杖、資料夾和 API */
  window.__mixDrive = { readOk, readLive, readToken, readOff, sync, dirty, off, state: () => state, token, pick: pickFolder, auto, ensure, warm: () => { if (ready() && !NAT && !inApp) loadGis().catch(() => {}); }, pickFiles, mkFolder, inApp, native: !!NAT, ok: ready,
    folder: () => folder, fname: () => LS.get('mixa_gdrive_fname') || '', live: () => !!(tok && Date.now() < exp - 60000 && folder), on: () => LS.get('mixa_gdrive') === '1' && !!folder };
})();
