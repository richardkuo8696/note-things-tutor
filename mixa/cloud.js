/* MIX A 雲端空間（Richard 12/20 要的）：每個帳號在我們伺服器（Cloudflare R2）有一個自己的資料夾。
   - 使用者自己上傳：講義、文件、照片（PDF、圖片、Word、PowerPoint、Excel、文字檔）。不收影片和音檔。單檔 20MB、每人 300MB。
   - App 自動存（不算進 300MB）：學生學習檔案、上課紀錄、精華課的分鏡和聲音。上課紀錄只留最近 50 堂，釘選的不會被刪。
   - 平板 App 上傳講義時，原檔一起存到雲端（設定可關）；這台裝置之前的講義可以在雲端頁一鍵上傳、在別台裝置放回 App。
   - 容量：用到 80% 提醒、滿了擋上傳並列出清理建議（最大的檔案、舊的上課紀錄）。之後的加購容量先留位置。
   - 全部下載：把雲端裡所有東西打包成一個 zip。
   登入用伺服器那張通行證（mixa/server.js 的 window.__ntSrv，或 localStorage nt_srv_sess）。
   設定裡「雲端空間」或網址加 #cloud 打開。localStorage mixa_cloud=0 關掉自動同步，mixa_cloud_ho=0 關掉講義自動上傳。 */
(() => {
  'use strict';
  if (window.__mixCloud) return;
  const LSG = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const LSS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const log = (a, b) => { try { const B = window.__mixBr; B && B.log ? B.log(a, b) : console.log('[' + a + ']', b); } catch (e) {} };
  const MB = 1024 * 1024;
  const base = () => { const S = window.__ntSrv; return ((S && S.base) || LSG('nt_srv') || 'https://qwen-relay.richardkuo8696.workers.dev').trim().replace(/\/+$/, ''); };
  const token = () => { const S = window.__ntSrv; if (S && S.token) return S.token() || '';
    try { const o = JSON.parse(LSG('nt_srv_sess') || 'null'); return o && o.token && o.exp > Date.now() ? o.token : ''; } catch (e) { return ''; } };
  const enc = p => p.split('/').map(encodeURIComponent).join('/');
  const autoOn = () => LSG('mixa_cloud') !== '0', hoOn = () => LSG('mixa_cloud_ho') !== '0';

  /* ---------- 伺服器 ---------- */
  async function api(method, path, body, type) {
    const t = token(); if (!t) { const e = new Error('還沒登入'); e.login = 1; throw e; }
    const h = { authorization: 'Bearer ' + t }; if (type) h['content-type'] = type;
    const r = await fetch(base() + '/files' + (path ? '/' + enc(path) : ''), { method, headers: h, body });
    if (method === 'GET' && path && r.ok) return r;
    const j = await r.json().catch(() => ({ ok: false, error: '伺服器回 ' + r.status }));
    if (!r.ok || j.ok === false) { const e = new Error(j.error || ('伺服器回 ' + r.status)); e.status = r.status; e.code = j.code; e.setup = j.setup; e.login = r.status === 401; throw e; }
    return j;
  }
  /* 上傳要看進度，所以用 XHR */
  function upload(path, blob, type, onp) {
    return new Promise((res, rej) => {
      const t = token(); if (!t) { const e = new Error('還沒登入'); e.login = 1; rej(e); return; }
      const x = new XMLHttpRequest(); x.open('PUT', base() + '/files/' + enc(path));
      x.setRequestHeader('authorization', 'Bearer ' + t); x.setRequestHeader('content-type', type || blob.type || 'application/octet-stream');
      x.upload.onprogress = e => onp && e.lengthComputable && onp(e.loaded / e.total);
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} if (x.status < 300 && j.ok !== false) res(j); else { const e = new Error(j.error || ('伺服器回 ' + x.status)); e.code = j.code; e.status = x.status; rej(e); } };
      x.onerror = () => rej(new Error('網路連不上')); x.send(blob);
    });
  }
  let last = null;   /* 最近一次的清單 */
  const list = async () => (last = await api('GET', ''));
  const getBlob = async p => (await api('GET', p)).blob();

  /* ---------- 學習資料（App 自動存，不算容量） ---------- */
  /* 任何值 → 檔案：沒有二進位就存成 JSON；有（例如精華課聲音）就存成「標頭長度＋JSON＋二進位」 */
  function pack(v) {
    const bins = [];
    const s = JSON.stringify(v, (k, x) => {
      if (x instanceof ArrayBuffer) { bins.push(new Uint8Array(x)); return { __bin: bins.length - 1, t: 'ab' }; }
      if (ArrayBuffer.isView(x)) { bins.push(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)); return { __bin: bins.length - 1, t: x.constructor.name }; }
      return x; });
    if (!bins.length) return new Blob([s], { type: 'application/json' });
    const head = new TextEncoder().encode(JSON.stringify({ j: s, n: bins.map(b => b.byteLength) })), len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, head.byteLength);
    return new Blob([len, head, ...bins], { type: 'application/octet-stream' });
  }
  async function unpack(blob, bin) {
    if (!bin) return JSON.parse(await blob.text());
    const buf = await blob.arrayBuffer(), hl = new DataView(buf).getUint32(0), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
    let off = 4 + hl; const bins = head.n.map(n => { const b = buf.slice(off, off + n); off += n; return b; });
    const T = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
    return JSON.parse(head.j, (k, x) => x && typeof x === 'object' && typeof x.__bin === 'number' ? (x.t === 'ab' ? bins[x.__bin] : new (T[x.t] || Uint8Array)(bins[x.__bin])) : x);
  }
  const fnv = async blob => { const b = new Uint8Array(await blob.arrayBuffer()); let h = 2166136261; for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + b.length; };
  /* 本機路徑 lessons/x.hl.audio → 雲端 study/lessons/x.hl.audio.bin（有二進位的加 .bin） */
  const remoteOf = (k, bin) => 'study/' + k + (bin ? '.bin' : /\.json$/.test(k) ? '' : '.json');
  const localOf = r => { const k = r.slice(6); return k.replace(/\.bin$/, '').replace(/(\.hl\.audio)\.json$/, '$1'); };
  const sentMap = () => { try { return JSON.parse(LSG('mixa_cloud_sent') || '{}'); } catch (e) { return {}; } };
  const saveSent = m => LSS('mixa_cloud_sent', JSON.stringify(m));

  let syncing = null, dirtyT = 0, state = { ok: null, msg: '', t: 0 };
  function dirty() { if (!autoOn() || !token()) return; clearTimeout(dirtyT); dirtyT = setTimeout(() => sync().catch(() => {}), 5000); }
  function sync() { if (syncing) return syncing; syncing = doSync().finally(() => { syncing = null; }); return syncing; }
  async function doSync() {
    if (!token()) { state = { ok: false, msg: '還沒登入', t: Date.now() }; return; }
    try {
      const L = await list(), have = {}; L.files.forEach(f => { have[f.path] = f; });
      /* 1. 學習檔案：拿雲端的合併（較新的贏），再存回去 */
      const ML = window.__mixLearner;
      if (ML && ML.exportData) {
        const P = 'study/學習檔案.json';
        if (have[P]) { try { ML.mergeData(await unpack(await getBlob(P))); } catch (e) { log('雲端', '學習檔案讀取失敗：' + e.message); } }
        const b = pack(ML.exportData()), h = await fnv(b), m = sentMap();
        if (m[P] !== h || !have[P]) { await upload(P, b, 'application/json'); m[P] = h; saveSent(m); }
      }
      /* 2. 上課紀錄（IndexedDB mixa_study 的 lessons/…） */
      const FS = window.__mixStudy;
      if (FS) {
        const m = sentMap(), keys = (await FS.keys()).map(String).filter(k => /^lessons\//.test(k)), local = new Set(keys);
        const remote = {}; L.files.filter(f => /^study\/lessons\//.test(f.path) && f.path !== 'study/lessons/pins.json').forEach(f => { remote[localOf(f.path)] = f.path; });
        for (const k of keys) {
          const v = await FS.get(k); if (v == null) continue;
          const b = pack(v), bin = b.type !== 'application/json', h = await fnv(b), R = remoteOf(k, bin);
          if (m['L:' + k] && m['L:' + k] !== '' && !remote[k]) { await FS.del(k); delete m['L:' + k]; continue; }   /* 雲端刪了（自己刪或超過 50 堂被淘汰）→ 這台也刪 */
          if (m['L:' + k] !== h || !remote[k]) { try { await upload(R, b, b.type); m['L:' + k] = h; } catch (e) { if (e.code === 'study') throw e; log('雲端', k + ' 上傳失敗：' + e.message); } }
        }
        for (const k of Object.keys(remote)) {
          if (local.has(k)) continue;
          if (m['L:' + k]) { await api('DELETE', remote[k]).catch(() => {}); delete m['L:' + k]; continue; }   /* 這台刪了 → 雲端也刪 */
          try { const R = remote[k], v = await unpack(await getBlob(R), /\.bin$/.test(R)); await FS.put(k, v); m['L:' + k] = await fnv(pack(v)); } catch (e) { log('雲端', k + ' 下載失敗：' + e.message); }   /* 別台的 → 抓下來 */
        }
        saveSent(m);
      }
      state = { ok: true, msg: '已同步', t: Date.now() };
    } catch (e) { state = { ok: false, msg: e.setup ? '雲端空間還沒開通' : e.login ? '還沒登入' : e.message, t: Date.now() }; if (!e.setup && !e.login) log('雲端', '同步失敗：' + e.message); }
    paintBlk();
  }

  /* ---------- 講義：平板 App 上傳講義時一起存原檔 ---------- */
  const safeName = s => String(s || '未命名').replace(/[\\/\u0000-\u001f]/g, '_').replace(/^\.+/, '_').slice(0, 120) || '未命名';
  const subjDir = s => safeName(s || '未分類').slice(0, 40);
  async function handout(filesIn, d) {
    if (!hoOn() || !token() || !filesIn || !filesIn.length) return;
    for (const f of filesIn) {
      if (!f || !f.size || f.size > (last ? last.maxFile : 20 * MB)) continue;
      const p = 'up/' + subjDir(d && d.subjName) + '/' + safeName(f.name && !/^image\.\w+$/.test(f.name) ? f.name : (d && d.name) || '講義');
      try { await upload(p, f, f.type); log('雲端', '講義原檔已存到雲端：' + p); } catch (e) { log('雲端', '講義存雲端失敗：' + e.message); if (e.code === 'quota') toast('雲端空間滿了，講義只存在這台裝置。打開「雲端空間」看清理建議。'); }
    }
    if (R && R.style.display === 'flex') refresh();
  }
  /* 這台裝置已有的講義（App 裡整理好的索引＋頁面圖）打包上傳；別台裝置可直接放回 App，不用再花 AI 整理 */
  const hoDocs = () => { try { return (window.Handout && window.Handout.docs && window.Handout.docs()) || []; } catch (e) { return []; } };
  async function hoBundle(d) {
    const H = window.Handout, pages = [];
    const dbx = await H._db();
    for (const p of d.pages || []) { if (!p.img) continue; const src = await new Promise(r => { const q = dbx.transaction('img', 'readonly').objectStore('img').get(d.id + ':' + p.p); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); if (src) pages.push([p.p, src]); }
    return new Blob([JSON.stringify({ v: 1, kind: 'note-things-handout', doc: d, imgs: pages })], { type: 'application/json' });
  }
  const hoPath = d => 'up/' + subjDir(d.subjName) + '/' + safeName(d.name) + '.講義.json';
  async function hoRestore(path) {
    const j = JSON.parse(await (await getBlob(path)).text()); if (!j || j.kind !== 'note-things-handout' || !j.doc) throw new Error('不是 App 講義檔');
    const H = window.Handout; if (!H || !H._db) throw new Error('這一頁沒有講義功能');
    const dbx = await H._db(), d = j.doc;
    await new Promise((ok, no) => { const t = dbx.transaction(['docs', 'img'], 'readwrite'); t.objectStore('docs').put(d); (j.imgs || []).forEach(([p, src]) => t.objectStore('img').put(src, d.id + ':' + p)); t.oncomplete = ok; t.onerror = () => no(t.error); });
    if (H.load) await H.load();
  }

  /* ---------- 圖示（自己畫的線條，不用 emoji） ---------- */
  const I = {
    back: '<path d="M15 5l-7 7 7 7"/>', ref: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>', up: '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
    dl: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>', eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    del: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', pin: '<path d="M9 4h6l-1 6 4 4H6l4-4zM12 14v6"/>', play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 9.2 4.5 4.5 0 0 0 7 18z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', box: '<path d="M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8M12 12v8"/>',
    pdf: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><rect x="3" y="12" width="13" height="6.5" rx="1.5" fill="currentColor" stroke="none"/><path d="M5.6 17v-3.4h1.2a1 1 0 0 1 0 2H5.6M9.4 17v-3.4h.9a1.7 1.7 0 0 1 0 3.4zM13 17v-3.4h2M13 15.2h1.6" stroke="var(--cbg,#fff)" stroke-width="1"/>', img: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M9 11h6M9 14h6M9 17h4"/>', sheet: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>',
    slide: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M12 17v3M8 20h8"/>', lesson: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M10 8.5v5l4.5-2.5z" fill="currentColor"/><path d="M8 20h8"/>',
    note: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 9h8M8 12h8M8 15h5"/>'
  };
  const svg = (n, s) => '<svg viewBox="0 0 24 24" width="' + (s || 18) + '" height="' + (s || 18) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + '</svg>';
  const ext = p => (/\.([a-z0-9]+)$/i.exec(p) || [])[1] ? RegExp.$1.toLowerCase() : '';
  function kindOf(p) {
    if (/\.講義\.json$/.test(p)) return 'ho'; const e = ext(p);
    if (e === 'pdf') return 'pdf'; if (/^(png|jpe?g|webp|gif|heic|heif|bmp)$/.test(e)) return 'img';
    if (/^(xlsx?|ods|csv)$/.test(e)) return 'sheet'; if (/^(pptx?|odp)$/.test(e)) return 'slide'; return 'doc';
  }
  const KIC = { pdf: 'pdf', img: 'img', sheet: 'sheet', slide: 'slide', doc: 'doc', ho: 'note' };
  const TAB = { all: '全部', ho: '講義', doc: '文件', img: '圖片', les: '上課紀錄' };
  const tabOf = k => k === 'pdf' || k === 'ho' ? 'ho' : k === 'img' ? 'img' : 'doc';
  const fmt = b => b >= MB ? (b % MB === 0 || b >= 100 * MB ? Math.round(b / MB) : (b / MB).toFixed(1)) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';
  const day = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function theme(el) {   /* 跟 App 底色：深色就淺字、金色重點；淺色黑白 */
    try { let e = document.getElementById('board') || document.body, c = ''; for (; e && e.nodeType === 1; e = e.parentElement) { c = getComputedStyle(e).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > .5)) break; c = ''; }
      if (!c) c = getComputedStyle(document.body).backgroundColor; const m = (c.match(/[\d.]+/g) || [255, 255, 255]).map(Number), dark = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 < .42;
      el.classList.toggle('dk', dark); el.style.setProperty('--cbg', dark ? 'rgb(' + m[0] + ',' + m[1] + ',' + m[2] + ')' : '#fafafa'); } catch (e) {} }

  let cssDone = false;
  function addCss() {
    if (cssDone) return; cssDone = true; const st = document.createElement('style'); st.id = 'mxCloudCss';
    st.textContent = `
#mxCloud{--cbg:#fff;--cfg:#111;--cmu:#6b6b6b;--cln:rgba(0,0,0,.1);--ccard:rgba(0,0,0,.035);--cac:#111;--cacf:#fff;--cwarn:#b7791f;--cbad:#c0392b;--cok:#2f855a;
  position:fixed;inset:0;z-index:2147483630;display:none;flex-direction:column;background:var(--cbg);color:var(--cfg);font:15px/1.5 system-ui,-apple-system,"Noto Sans TC",sans-serif}
#mxCloud.dk{--cfg:#eee;--cmu:#a3a3a3;--cln:rgba(255,255,255,.12);--ccard:rgba(255,255,255,.05);--cac:#d6b46a;--cacf:#1b1b1b;--cwarn:#e0a84a;--cbad:#ef6b5b;--cok:#6fcf97}
#mxCloud *{box-sizing:border-box}#mxCloud button{font:inherit;color:inherit;cursor:pointer}
#mxCloud .hd{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--cln)}#mxCloud .hd b{font-size:18px;flex:1}
#mxCloud .ib{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border:0;border-radius:10px;background:transparent}
#mxCloud .ib:hover{background:var(--ccard)}#mxCloud .ib:disabled{opacity:.35;cursor:default}
#mxCloud .bd{flex:1;overflow:auto;padding:16px;max-width:880px;width:100%;margin:0 auto}
#mxCloud .cd{border:1px solid var(--cln);border-radius:14px;padding:14px 16px;margin-bottom:12px;background:var(--ccard)}
#mxCloud .use{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}#mxCloud .use b{font-size:22px}#mxCloud .mu{color:var(--cmu);font-size:13px}
#mxCloud .bar{height:10px;border-radius:6px;background:var(--cln);overflow:hidden;margin:10px 0 6px}#mxCloud .bar i{display:block;height:100%;width:0;background:var(--cac);border-radius:6px;transition:width .5s cubic-bezier(.2,.8,.2,1),background .3s}
#mxCloud .bar.w i{background:var(--cwarn)}#mxCloud .bar.f i{background:var(--cbad)}
#mxCloud .ban{display:none;margin-top:10px;padding:10px 12px;border-radius:10px;font-size:14px;border:1px solid currentColor}#mxCloud .ban.on{display:block}
#mxCloud .ban.w{color:var(--cwarn)}#mxCloud .ban.f{color:var(--cbad)}#mxCloud .ban button{margin-left:8px;border:0;background:none;text-decoration:underline;padding:0}
#mxCloud .acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
#mxCloud .bt{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;border:1px solid var(--cln);background:transparent}
#mxCloud .bt.pri{background:var(--cac);color:var(--cacf);border-color:var(--cac)}#mxCloud .bt:disabled{opacity:.45;cursor:default}
#mxCloud select{font:inherit;color:inherit;background:var(--cbg);border:1px solid var(--cln);border-radius:10px;padding:8px 10px}
#mxCloud .drop{border:1.5px dashed var(--cln);border-radius:14px;padding:14px;text-align:center;color:var(--cmu);font-size:13px;margin-bottom:12px;transition:border-color .2s,background .2s}
#mxCloud .drop.on{border-color:var(--cac);background:var(--ccard);color:var(--cfg)}
#mxCloud .tabs{display:flex;gap:4px;border-bottom:1px solid var(--cln);margin-bottom:8px;overflow-x:auto}
#mxCloud .tabs button{border:0;background:none;padding:9px 12px;border-bottom:2px solid transparent;color:var(--cmu);white-space:nowrap}
#mxCloud .tabs button.on{color:var(--cfg);border-bottom-color:var(--cac);font-weight:600}#mxCloud .tabs small{margin-left:4px;color:var(--cmu)}
#mxCloud .grp{margin:14px 0 4px;font-size:13px;color:var(--cmu);font-weight:600}
#mxCloud .row{display:flex;align-items:center;gap:10px;padding:8px 6px;border-radius:10px}#mxCloud .row:hover{background:var(--ccard)}
#mxCloud .row .ic{flex:none;width:36px;height:36px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:var(--ccard);border:1px solid var(--cln)}
#mxCloud .row .nm{flex:1;min-width:0}#mxCloud .row .nm b{display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mxCloud .row .nm small{color:var(--cmu);font-size:12px}#mxCloud .row .ib.on{color:var(--cac)}#mxCloud .row .ib.arm{color:var(--cbad)}
#mxCloud .tag{display:inline-block;font-size:11px;padding:1px 7px;border-radius:9px;border:1px solid var(--cln);margin-left:6px;color:var(--cmu)}
#mxCloud .emp{padding:28px 10px;text-align:center;color:var(--cmu)}
#mxCloud .q{margin:4px 0}#mxCloud .q .bar{height:4px;margin:4px 0 0}
#mxCloud .msg{padding:22px;text-align:center}#mxCloud .msg p{color:var(--cmu)}
#mxCloud .pv{position:absolute;inset:0;background:rgba(0,0,0,.72);display:none;align-items:center;justify-content:center;padding:20px;z-index:2}
#mxCloud .pv.on{display:flex}#mxCloud .pv .in{position:relative;width:min(1000px,100%);height:min(86vh,100%);background:var(--cbg);border-radius:14px;display:flex;flex-direction:column;overflow:hidden}
#mxCloud .pv .ph{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 16px;border-bottom:1px solid var(--cln)}#mxCloud .pv .ph b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mxCloud .pv .pc{flex:1;overflow:auto;display:flex;align-items:center;justify-content:center}#mxCloud .pv img{max-width:100%;max-height:100%;object-fit:contain}
#mxCloud .pv iframe{width:100%;height:100%;border:0;background:#fff}#mxCloud .pv pre{align-self:stretch;margin:0;padding:16px;white-space:pre-wrap;font:13px/1.6 ui-monospace,monospace;width:100%}
#mxCloud .toast{position:absolute;left:50%;bottom:22px;transform:translateX(-50%) translateY(20px);opacity:0;transition:.25s;background:var(--cfg);color:var(--cbg);padding:10px 16px;border-radius:12px;font-size:14px;max-width:calc(100% - 32px);pointer-events:none;z-index:3}
#mxCloud .toast.on{opacity:1;transform:translateX(-50%)}
.mxCloudBlk{margin:6px 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.35);border-radius:12px;text-align:left}
.mxCloudBlk b{display:block;margin-bottom:2px}.mxCloudBlk small{display:block;opacity:.75;font-size:12px;margin-bottom:6px}
.mxCloudBlk .cb{height:6px;border-radius:4px;background:rgba(127,127,127,.25);overflow:hidden;margin:6px 0}.mxCloudBlk .cb i{display:block;height:100%;width:0;background:currentColor;opacity:.75}
.mxCloudBlk label{display:flex;gap:6px;align-items:center;font-size:13px;margin:4px 0}.mxCloudBlk button{margin-top:6px}`;
    document.head.appendChild(st);
  }

  /* ---------- 雲端頁 ---------- */
  let R = null, tab = 'all', busy = 0;
  const q = s => R.querySelector(s);
  function toast(m) { if (!R) { log('雲端', m); return; } const t = q('.toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 3200); }
  function root() {
    if (R) return R; addCss(); R = document.createElement('div'); R.id = 'mxCloud';
    R.innerHTML = '<div class="hd"><button type="button" class="ib" data-a="back" title="返回" aria-label="返回">' + svg('back', 22) + '</button><b>雲端空間</b>' +
      '<button type="button" class="ib" data-a="ref" title="重新整理" aria-label="重新整理">' + svg('ref') + '</button></div><div class="bd"></div>' +
      '<div class="pv"><div class="in"><div class="ph"><b></b><button type="button" class="ib" data-a="pdl" title="下載" aria-label="下載">' + svg('dl') + '</button><button type="button" class="ib" data-a="px" title="關閉" aria-label="關閉">' + svg('x') + '</button></div><div class="pc"></div></div></div>' +
      '<div class="toast"></div><input type="file" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.heif,.bmp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.odp,.ods,.rtf,.txt,.md,.csv,.json">';
    document.body.appendChild(R);
    q('[data-a=back]').onclick = close; q('[data-a=ref]').onclick = () => refresh();
    q('[data-a=px]').onclick = closePv; q('.pv').onclick = e => { if (e.target === q('.pv')) closePv(); };
    q('input[type=file]').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
    R.addEventListener('dragover', e => { e.preventDefault(); const d = q('.drop'); d && d.classList.add('on'); });
    R.addEventListener('dragleave', e => { if (e.target === R || !R.contains(e.relatedTarget)) { const d = q('.drop'); d && d.classList.remove('on'); } });
    R.addEventListener('drop', e => { e.preventDefault(); const d = q('.drop'); d && d.classList.remove('on'); addFiles([...(e.dataTransfer && e.dataTransfer.files || [])]); });
    addEventListener('keydown', e => { if (R.style.display === 'flex' && e.key === 'Escape') { if (q('.pv').classList.contains('on')) closePv(); else close(); } });
    return R;
  }
  function open(t) { root(); theme(R); R.style.display = 'flex'; if (t) tab = t; if (!/#cloud/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search + '#cloud'); } catch (e) {} refresh(); }
  function close() { if (R) R.style.display = 'none'; closePv(); if (/#cloud/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }

  function msgView(title, text, btn, fn) {
    const b = q('.bd'); b.innerHTML = '<div class="msg"><div style="opacity:.6">' + svg('cloud', 44) + '</div><h3></h3><p></p></div>';
    b.querySelector('h3').textContent = title; b.querySelector('p').textContent = text;
    if (btn) { const x = document.createElement('button'); x.type = 'button'; x.className = 'bt pri'; x.textContent = btn; x.onclick = fn; b.querySelector('.msg').appendChild(x); }
  }
  async function refresh() {
    if (!R) return; const b = q('.bd'); if (!last) b.innerHTML = '<div class="emp">讀取中…</div>';
    try { await list(); }
    catch (e) {
      if (e.login) return msgView('先登入才能用雲端空間', '登入後，你的講義、文件、學習檔案和上課紀錄會存在你自己的雲端資料夾，只有你看得到。', '登入', () => { const S = window.__ntSrv; if (S && S.logout) S.logout(); else location.href = 'login.html'; });
      if (e.setup) return msgView('雲端空間還沒開通', '伺服器還沒接上儲存空間。開通後這裡就能上傳和下載。');
      return msgView('連不上雲端', e.message, '再試一次', () => refresh());
    }
    render();
  }

  function usageCard(L) {
    const pct = L.quota ? L.used / L.quota : 0, lv = pct >= 1 ? 'f' : pct >= .8 ? 'w' : '';
    const d = document.createElement('div'); d.className = 'cd';
    d.innerHTML = '<div class="use"><b></b><span class="mu"></span></div><div class="bar ' + lv + '"><i></i></div><div class="mu sub"></div><div class="ban ' + lv + (lv ? ' on' : '') + '"></div>';
    d.querySelector('.use b').textContent = fmt(L.used) + ' / ' + fmt(L.quota);
    d.querySelector('.use .mu').textContent = '剩 ' + fmt(Math.max(0, L.quota - L.used)) + '（' + Math.round(pct * 100) + '%）';
    d.querySelector('.sub').textContent = '學習檔案和上課紀錄另外存、不算在內：' + fmt(L.study) + '，上課紀錄 ' + L.lessons + ' / ' + L.keep + ' 堂';
    requestAnimationFrame(() => { d.querySelector('.bar i').style.width = Math.min(100, pct * 100) + '%'; });
    const ban = d.querySelector('.ban');
    if (lv === 'f') ban.textContent = '空間已滿，新的檔案傳不上去。刪掉一些檔案就能繼續上傳。';
    else if (lv === 'w') ban.textContent = '快滿了，已用 ' + Math.round(pct * 100) + '%。滿了之後新的檔案會傳不上去。';
    if (lv) { const x = document.createElement('button'); x.type = 'button'; x.textContent = '看清理建議'; x.onclick = () => cleanup(); ban.appendChild(x); }
    return d;
  }
  const subjects = () => { const s = new Set(['未分類']); try { Object.keys(((window.__mixLearner || {}).data || (() => ({})))().subjects || {}).forEach(x => s.add(x)); } catch (e) {} try { hoDocs().forEach(d => d.subjName && s.add(d.subjName)); } catch (e) {} (last ? last.files : []).forEach(f => { const p = f.path.split('/'); if (p[0] === 'up' && p.length > 2) s.add(p[1]); }); return [...s].slice(0, 40); };

  function render() {
    const L = last, b = q('.bd'); b.innerHTML = '';
    b.appendChild(usageCard(L));
    const ups = L.files.filter(f => f.path.startsWith('up/')), full = L.used >= L.quota;
    /* 上傳列 */
    const acts = document.createElement('div'); acts.className = 'acts';
    acts.innerHTML = '<button type="button" class="bt pri" data-a="up">' + svg('up') + '上傳檔案</button><label class="mu">放到科目 <select></select></label><span style="flex:1"></span>' +
      '<button type="button" class="bt" data-a="all">' + svg('box') + '全部下載</button><button type="button" class="bt" data-a="clean">清理建議</button>';
    const sel = acts.querySelector('select'); subjects().forEach(s => { const o = document.createElement('option'); o.value = o.textContent = s; sel.appendChild(o); });
    const cs = LSG('mixa_cloud_subj'); if (cs && subjects().includes(cs)) sel.value = cs; sel.onchange = () => LSS('mixa_cloud_subj', sel.value);
    acts.querySelector('[data-a=up]').onclick = () => { if (full) { toast('空間已滿，請先刪掉一些檔案'); cleanup(); return; } q('input[type=file]').click(); };
    acts.querySelector('[data-a=all]').onclick = e => zipAll(e.currentTarget); acts.querySelector('[data-a=clean]').onclick = () => cleanup();
    b.appendChild(acts);
    const drop = document.createElement('div'); drop.className = 'drop';
    drop.textContent = full ? '空間已滿，暫時不能上傳' : '把檔案拖到這裡也可以上傳。PDF、圖片、Word、PowerPoint、Excel、文字檔，每個檔案 ' + fmt(L.maxFile) + ' 以內；不收影片和音檔。';
    b.appendChild(drop); const qd = document.createElement('div'); qd.className = 'qwrap'; b.appendChild(qd);
    /* 分頁 */
    const les = lessonsOf(L), cnt = { all: ups.length, ho: 0, doc: 0, img: 0, les: les.length };
    ups.forEach(f => cnt[tabOf(kindOf(f.path))]++);
    const tb = document.createElement('div'); tb.className = 'tabs';
    Object.keys(TAB).forEach(k => { const x = document.createElement('button'); x.type = 'button'; x.className = k === tab ? 'on' : ''; x.innerHTML = esc(TAB[k]) + '<small>' + cnt[k] + '</small>'; x.onclick = () => { tab = k; render(); }; tb.appendChild(x); });
    b.appendChild(tb);
    const box = document.createElement('div'); b.appendChild(box);
    if (tab === 'les') return lessonView(box, les);
    const sh = ups.filter(f => tab === 'all' || tabOf(kindOf(f.path)) === tab);
    if (tab === 'ho' || tab === 'all') deviceHandouts(box, ups);
    if (!sh.length) { const e = document.createElement('div'); e.className = 'emp'; e.textContent = ups.length ? '這一類還沒有檔案' : '雲端還沒有檔案。按「上傳檔案」或把檔案拖進來。'; box.appendChild(e); return; }
    const by = {}; sh.forEach(f => { const p = f.path.split('/'), g = p.length > 2 ? p[1] : '未分類'; (by[g] = by[g] || []).push(f); });
    Object.keys(by).sort((a, c) => a === '未分類' ? 1 : c === '未分類' ? -1 : a.localeCompare(c, 'zh-Hant')).forEach(g => {
      const h = document.createElement('div'); h.className = 'grp'; h.textContent = g + '（' + by[g].length + '）'; box.appendChild(h);
      by[g].sort((a, c) => c.t - a.t).forEach(f => box.appendChild(fileRow(f)));
    });
  }
  function fileRow(f) {
    const k = kindOf(f.path), name = f.path.split('/').pop().replace(/\.講義\.json$/, ''), r = document.createElement('div'); r.className = 'row';
    r.innerHTML = '<div class="ic">' + svg(KIC[k]) + '</div><div class="nm"><b></b><small></small></div>';
    r.querySelector('b').textContent = name; r.querySelector('small').textContent = fmt(f.size) + '・' + day(f.t) + (k === 'ho' ? '・App 講義（含整理好的重點）' : '');
    const add = (ic, t, fn) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'ib'; x.title = x.ariaLabel = t; x.innerHTML = svg(ic); x.onclick = e => { e.stopPropagation(); fn(x); }; r.appendChild(x); return x; };
    if (k === 'ho') add('dl', '放回這台 App 的講義', x => { x.disabled = true; hoRestore(f.path).then(() => toast('已放回 App 的講義：' + name)).catch(e => toast('放回失敗：' + e.message)).finally(() => { x.disabled = false; render(); }); });
    else add('eye', '預覽', () => preview(f));
    if (k !== 'ho') add('dl', '下載', () => download(f.path));
    delBtn(add, f.path, name);
    if (k !== 'ho') r.onclick = () => preview(f);
    return r;
  }
  function delBtn(add, path, name, after) {
    let arm = 0;
    add('del', '刪除', x => { if (Date.now() - arm > 4000) { arm = Date.now(); x.classList.add('arm'); x.title = '再按一次刪除'; toast('再按一次刪除「' + name + '」'); setTimeout(() => x.classList.remove('arm'), 4000); return; }
      x.disabled = true; (after ? after() : api('DELETE', path)).then(() => { toast('已刪除「' + name + '」'); refresh(); }).catch(e => { toast('刪除失敗：' + e.message); x.disabled = false; }); });
  }

  /* 這台裝置的 App 講義：還沒在雲端的可以一鍵上傳 */
  function deviceHandouts(box, ups) {
    const ds = hoDocs(); if (!ds.length) return; const have = new Set(ups.map(f => f.path)), miss = ds.filter(d => !have.has(hoPath(d)));
    const c = document.createElement('div'); c.className = 'cd';
    c.innerHTML = '<b>這台裝置的講義</b><div class="mu"></div>';
    c.querySelector('.mu').textContent = miss.length ? 'App 裡有 ' + ds.length + ' 份講義，' + miss.length + ' 份還沒存到雲端。存上去之後換裝置也能直接放回 App，不用再整理一次。' : 'App 裡的 ' + ds.length + ' 份講義都已經在雲端。';
    if (miss.length) { const x = document.createElement('button'); x.type = 'button'; x.className = 'bt'; x.style.marginTop = '8px'; x.innerHTML = svg('up') + '全部存到雲端';
      x.onclick = async () => { x.disabled = true; let ok = 0;
        for (const d of miss) { x.lastChild.textContent = '上傳中 ' + (ok + 1) + '/' + miss.length; try { await upload(hoPath(d), await hoBundle(d), 'application/json'); ok++; } catch (e) { toast('《' + d.name + '》上傳失敗：' + e.message); if (e.code === 'quota') break; } }
        toast('已存 ' + ok + ' 份講義到雲端'); refresh(); };
      c.appendChild(x); }
    box.appendChild(c);
  }

  /* 上課紀錄：每堂課一列，可釘選（不被自動淘汰）、在這台播放、刪除 */
  function lessonsOf(L) {
    const by = {}; L.files.forEach(f => { const m = /^study\/lessons\/([^/]+?)\.(json|hl\.json|hl\.audio\.bin|hl\.audio\.json)$/.exec(f.path); if (!m || m[1] === 'pins') return; const o = by[m[1]] = by[m[1]] || { id: m[1], size: 0, hl: false, t: 0 }; o.size += f.size; o.t = Math.max(o.t, f.t); if (m[2] !== 'json') o.hl = true; else o.main = true; });
    return Object.values(by).filter(o => o.main).sort((a, c) => a.id < c.id ? 1 : -1);
  }
  async function pins() { try { return ((await unpack(await getBlob('study/lessons/pins.json'))) || {}).ids || []; } catch (e) { return []; } }
  async function lessonView(box, les) {
    const top = document.createElement('div'); top.className = 'mu'; top.style.margin = '6px 0 8px';
    top.textContent = '保留最近 ' + last.keep + ' 堂（目前 ' + les.length + ' 堂），超過會自動刪掉最舊的；釘選的課不會被刪。上課紀錄不算進 ' + fmt(last.quota) + ' 的上傳空間。';
    box.appendChild(top);
    if (!les.length) { const e = document.createElement('div'); e.className = 'emp'; e.textContent = '雲端還沒有上課紀錄。上完一堂 MIX A 的課就會自動存上來' + (autoOn() ? '。' : '（自動同步目前關著，在設定的「雲端空間」打開）。'); box.appendChild(e); return; }
    const P = await pins();
    for (const o of les) {
      const r = document.createElement('div'); r.className = 'row';
      r.innerHTML = '<div class="ic">' + svg('lesson') + '</div><div class="nm"><b></b><small></small></div>';
      const m = /^(\d{4})-(\d\d)-(\d\d)-(\d\d)(\d\d)/.exec(o.id);
      r.querySelector('b').innerHTML = esc(m ? (+m[2]) + '/' + (+m[3]) + ' ' + m[4] + ':' + m[5] + ' 的課' : o.id) + (o.hl ? '<span class="tag">精華版</span>' : '') + (P.includes(o.id) ? '<span class="tag">已釘選</span>' : '');
      r.querySelector('small').textContent = fmt(o.size) + '・更新於 ' + day(o.t);
      const add = (ic, t, fn) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'ib'; x.title = x.ariaLabel = t; x.innerHTML = svg(ic); x.onclick = e => { e.stopPropagation(); fn(x); }; r.appendChild(x); return x; };
      const pb = add('pin', P.includes(o.id) ? '取消釘選' : '釘選（不會被自動刪）', async x => { x.disabled = true; const cur = await pins(), on = cur.includes(o.id), nx = on ? cur.filter(i => i !== o.id) : cur.concat(o.id);
        try { await upload('study/lessons/pins.json', pack({ ids: nx }), 'application/json'); toast(on ? '已取消釘選' : '已釘選，這堂課不會被自動刪掉'); } catch (e) { toast('釘選失敗：' + e.message); } render(); });
      if (P.includes(o.id)) pb.classList.add('on');
      if (window.__mixLesson) add('play', '在這台播放', async x => { x.disabled = true; try { if (syncing) await syncing; else await sync(); } catch (e) {} close(); window.__mixLesson.open(o.id); });
      delBtn(add, '', (m ? (+m[2]) + '/' + (+m[3]) + ' 的課' : o.id), async () => { const ks = last.files.filter(f => f.path.startsWith('study/lessons/' + o.id + '.')).map(f => f.path); for (const k of ks) await api('DELETE', k); });
      box.appendChild(r);
    }
  }

  /* 清理建議：最大的檔案、最舊的上課紀錄、加購（之後） */
  function cleanup() {
    tab = 'all'; render(); const b = q('.bd'), c = document.createElement('div'); c.className = 'cd'; c.id = 'mxClean';
    const ups = last.files.filter(f => f.path.startsWith('up/')).sort((a, d) => d.size - a.size).slice(0, 5);
    c.innerHTML = '<b>清理建議</b><div class="mu">刪掉用不到的大檔案最快騰出空間。刪除後無法復原，需要的話先下載。</div>';
    if (!ups.length) { const e = document.createElement('div'); e.className = 'emp'; e.textContent = '雲端沒有上傳的檔案'; c.appendChild(e); }
    else { const g = document.createElement('div'); g.className = 'grp'; g.textContent = '最大的 ' + ups.length + ' 個檔案'; c.appendChild(g); ups.forEach(f => c.appendChild(fileRow(f))); }
    const les = lessonsOf(last); if (les.length > last.keep * .8) { const g = document.createElement('div'); g.className = 'mu'; g.style.marginTop = '8px'; g.textContent = '上課紀錄有 ' + les.length + ' 堂，滿 ' + last.keep + ' 堂後會自動刪最舊的；想留的課到「上課紀錄」分頁釘選。'; c.appendChild(g); }
    const more = document.createElement('div'); more.style.marginTop = '10px'; more.innerHTML = '<button type="button" class="bt" disabled>加購空間（即將推出）</button>'; c.appendChild(more);
    const first = b.querySelector('.acts'); b.insertBefore(c, first); c.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* 上傳：先在這裡擋掉一定會失敗的（類型、大小、容量），再一個一個傳、顯示進度 */
  const OKX = /\.(pdf|png|jpe?g|webp|gif|heic|heif|bmp|docx?|pptx?|xlsx?|odt|odp|ods|rtf|txt|md|csv|json)$/i;
  async function addFiles(fs) {
    if (!fs.length || !last) return; if (busy) { toast('上一批還在上傳'); return; }
    const subj = (q('.acts select') || {}).value || '未分類'; let used = last.used; const ok = [], bad = [];
    for (const f of fs) {
      if (/^(video|audio)\//.test(f.type)) bad.push(f.name + '：不收影片和音檔');
      else if (!OKX.test(f.name)) bad.push(f.name + '：這種檔案不能放雲端');
      else if (f.size > last.maxFile) bad.push(f.name + '：超過 ' + fmt(last.maxFile) + '（可以壓縮或拆成幾個檔）');
      else if (used + f.size > last.quota) bad.push(f.name + '：空間不夠（剩 ' + fmt(Math.max(0, last.quota - used)) + '）');
      else { ok.push(f); used += f.size; }
    }
    const badMsg = bad.length ? bad[0] + (bad.length > 1 ? '（還有 ' + (bad.length - 1) + ' 個沒傳）' : '') : ''; if (badMsg) toast(badMsg);
    if (bad.some(s => /空間不夠/.test(s))) setTimeout(cleanup, 600);
    if (!ok.length) return; busy = 1; const qd = q('.qwrap'); let n = 0;
    for (const f of ok) {
      const it = document.createElement('div'); it.className = 'q'; it.innerHTML = '<div class="mu"></div><div class="bar"><i></i></div>'; it.querySelector('.mu').textContent = '上傳中：' + f.name; qd && qd.appendChild(it);
      const p = 'up/' + subjDir(subj) + '/' + safeName(f.name);
      try { await upload(p, f, f.type, x => { it.querySelector('i').style.width = Math.round(x * 100) + '%'; }); n++; it.remove(); }
      catch (e) { it.querySelector('.mu').textContent = f.name + '：' + e.message; it.querySelector('.bar').classList.add('f'); if (e.code === 'quota') break; }
    }
    busy = 0; await refresh(); if (n) toast('已上傳 ' + n + ' 個檔案' + (badMsg ? '；' + badMsg : ''));
  }
  async function download(path, name) {
    try { const b = await getBlob(path), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name || path.split('/').pop(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }
    catch (e) { toast('下載失敗：' + e.message); }
  }
  let pvUrl = '', pvPath = '';
  async function preview(f) {
    const pv = q('.pv'), pc = q('.pv .pc'), k = kindOf(f.path), e = ext(f.path); pvPath = f.path;
    q('.pv .ph b').textContent = f.path.split('/').pop(); q('[data-a=pdl]').onclick = () => download(f.path);
    pc.innerHTML = '<div class="mu">讀取中…</div>'; pv.classList.add('on');
    try {
      const b = await getBlob(f.path); if (pvPath !== f.path) return; if (pvUrl) URL.revokeObjectURL(pvUrl); pc.innerHTML = '';
      if (k === 'img' && !/^hei[cf]$/.test(e)) { pvUrl = URL.createObjectURL(b); const im = new Image(); im.src = pvUrl; im.alt = ''; pc.appendChild(im); }
      else if (k === 'pdf') { pvUrl = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); const fr = document.createElement('iframe'); fr.src = pvUrl; fr.title = '預覽'; pc.appendChild(fr); }
      else if (/^(txt|md|csv|json)$/.test(e)) { const pre = document.createElement('pre'); pre.textContent = (await b.text()).slice(0, 200000); pc.appendChild(pre); }
      else { pc.innerHTML = '<div class="msg"><p>這種檔案沒辦法在這裡預覽，下載後用 Office 或其他 App 打開。</p></div>'; const x = document.createElement('button'); x.type = 'button'; x.className = 'bt pri'; x.innerHTML = svg('dl') + '下載'; x.onclick = () => download(f.path); pc.firstChild.appendChild(x); }
    } catch (er) { pc.innerHTML = ''; const m = document.createElement('div'); m.className = 'mu'; m.textContent = '讀不到：' + er.message; pc.appendChild(m); }
  }
  function closePv() { if (!R) return; q('.pv').classList.remove('on'); q('.pv .pc').innerHTML = ''; pvPath = ''; if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = ''; } }

  /* 全部下載：zip（不壓縮，只打包），檔名照雲端資料夾 */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(entries) {
    const te = new TextEncoder(), parts = [], cen = []; let off = 0;
    const dt = new Date(), dosT = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1), dosD = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
    for (const [name, data] of entries) {
      const nb = te.encode(name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dosT, true); h.setUint16(12, dosD, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, nb, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dosT, true); c.setUint16(14, dosD, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      cen.push(c.buffer, nb); off += 30 + nb.length + data.length;
    }
    const cl = cen.reduce((a, x) => a + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, entries.length, true); e.setUint16(10, entries.length, true); e.setUint32(12, cl, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, e.buffer], { type: 'application/zip' });
  }
  async function zipAll(btn) {
    if (!last || !last.files.length) { toast('雲端還沒有東西'); return; }
    btn.disabled = true; const lab = btn.lastChild, was = lab.textContent, out = [];
    try {
      for (let i = 0; i < last.files.length; i++) { const f = last.files[i]; lab.textContent = '打包中 ' + (i + 1) + '/' + last.files.length;
        const nm = f.path.replace(/^up\//, '檔案/').replace(/^study\/lessons\//, '上課紀錄/').replace(/^study\//, '學習資料/');
        out.push([nm, new Uint8Array(await (await getBlob(f.path)).arrayBuffer())]); }
      out.push(['說明.txt', new TextEncoder().encode('Note Things 雲端空間備份（' + new Date().toLocaleString('zh-TW', { hour12: false }) + '）\n檔案/：你上傳的講義、文件、照片（依科目分資料夾）。\n學習資料/學習檔案.json：老師記得的學習偏好、各科教過的內容、教學 skill。\n上課紀錄/：每堂課的分鏡和老師的話（.json）、精華版稿（.hl.json）和精華版聲音（.bin），可以在 App 的「上課紀錄」重播。\n')]);
      const d = new Date(), n = 'NoteThings-雲端-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.zip';
      const u = URL.createObjectURL(zip(out)), a = document.createElement('a'); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      toast('已打包 ' + (out.length - 1) + ' 個檔案');
    } catch (e) { toast('打包失敗：' + e.message); }
    btn.disabled = false; lab.textContent = was;
  }

  /* ---------- 設定頁的小區塊 ---------- */
  function paintBlk() {
    document.querySelectorAll('.mxCloudBlk').forEach(d => {
      const L = last, s = d.querySelector('.st');
      if (L) { d.querySelector('.cb i').style.width = Math.min(100, L.used / L.quota * 100) + '%'; }
      s.textContent = (L ? '已用 ' + fmt(L.used) + ' / ' + fmt(L.quota) + '。' : '') + (state.msg ? (state.ok ? '上次同步 ' + day(state.t) : state.msg) : (token() ? '' : '還沒登入'));
    });
  }
  function inject() {
    if (!document.body) return; addCss();
    ['settings', 'shSet'].forEach(id => { const host = document.getElementById(id); if (!host || host.querySelector('.mxCloudBlk')) return;
      const d = document.createElement('div'); d.className = 'mxCloudBlk';
      d.innerHTML = '<b>雲端空間</b><small>你自己的雲端資料夾：放講義、文件、照片（每人 300MB、單檔 20MB），學習檔案和上課紀錄也會自動存上去（最近 50 堂）。只有你看得到。</small>' +
        '<div class="cb"><i></i></div><small class="st"></small><label><input type="checkbox" data-k="mixa_cloud"><span>自動同步學習檔案和上課紀錄</span></label>' +
        '<label><input type="checkbox" data-k="mixa_cloud_ho"><span>上傳講義時，原檔也存到雲端</span></label><button type="button" class="mxBtn pri">打開雲端空間</button>';
      d.querySelectorAll('input[data-k]').forEach(cb => { cb.checked = LSG(cb.dataset.k) !== '0'; cb.onchange = () => { LSS(cb.dataset.k, cb.checked ? '1' : '0'); if (cb.checked && cb.dataset.k === 'mixa_cloud') sync().catch(() => {}); }; });
      d.querySelector('button').onclick = () => open();
      const after = host.querySelector('.mxRecBlk') || host.querySelector('.mxLpBlk') || host.querySelector(id === 'settings' ? 'h2' : 'h3'); after ? after.insertAdjacentElement('afterend', d) : host.prepend(d);
      paintBlk(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject); else inject();
  setInterval(inject, 1500);
  const hash = () => { if (/#cloud/.test(location.hash) && (!R || R.style.display !== 'flex')) open(); };
  addEventListener('hashchange', hash); setTimeout(hash, 600);

  /* 上課紀錄存檔／刪檔時記得同步（lessons.js 用的就是 window.__mixStudy 這個物件） */
  function hookStudy() { const S = window.__mixStudy; if (!S || S.__cloud) return !!S; S.__cloud = 1; const p = S.put, dl = S.del; S.put = (k, v) => p(k, v).then(r => { dirty(); return r; }); S.del = k => dl(k).then(r => { dirty(); return r; }); return true; }
  { let n = 0; const t = setInterval(() => { if (hookStudy() || ++n > 40) clearInterval(t); }, 500); }
  setTimeout(() => { if (autoOn() && token()) sync().catch(() => {}); }, 4000);
  setInterval(() => { if (autoOn() && token() && document.visibilityState === 'visible') sync().catch(() => {}); }, 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && autoOn() && token()) { clearTimeout(dirtyT); sync().catch(() => {}); } });

  window.__mixCloud = { open, close, sync, dirty, handout, list, upload, api, state: () => state, _pack: pack, _unpack: unpack, _zip: zip };
})();
