
/* Note Things：筆記模式的「檔案頁」（取代原本的筆記庫）。
   左邊資料夾（科目），右邊文字清單，點一下才打開筆記本。
   為什麼另做一頁：原本的筆記庫會一次畫出所有筆記本的縮圖（幾十張 canvas），又蓋在還在運作的編輯頁上面，平板上很卡。
   這一頁只有文字列，顯示時把底下的編輯頁整個隱藏（不重畫）。
   管理功能都在這裡：AI 整理（筆記程式原有的功能，讀每本內容後建議標題與分類，套用前會先給你看）、改名、移到資料夾、
   移到垃圾桶與還原、新資料夾、匯入講義、匯出備份。這一頁沒有「永久刪除」。 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var lib = function () { return window.__hnqLib && window.__hnqLib(); };
  var st = function () { var l = lib(); return l && l.get ? l.get() : null; };
  var api = function () { return window.__hnqLibApi; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* 12/25 Richard：重複的功能合併。只有正式版 App（app-notes.html）會設 window.__ntMerge，上一版 v5 維持原樣。做法寫在 app/merge.md */
  var MG = window.__ntMerge;
  var sel = 'all', shown = false, unsub = null, drawT = 0, lastKey = '', selY = null;
  var mode = function () { try { return (window.__nqMode && window.__nqMode()) === 'quiz' ? 'quiz' : 'note'; } catch (e) { return 'note'; } };
  /* 筆記、出題是兩個筆記庫（library／library-quiz），同一時間只載入一個。檔案頁兩個都列出來（12/20 Richard）：
     現在這個用即時資料，另一個用 __hnqLibApi.peek 唯讀讀一次索引；要打開或管理另一個的檔案時先切過去。 */
  var LK = { note: 'library', quiz: 'library-quiz' }, LN = { note: '筆記', quiz: '出題' };
  var other = null, peeking = false;
  var othLib = function () { return mode() === 'quiz' ? 'note' : 'quiz'; };
  var peek = function () {
    var a = api(), l = othLib(); if (!a || !a.peek || peeking) return; peeking = true;
    a.peek(LK[l]).then(function (ix) { peeking = false; other = { lib: l, index: ix }; schedule(); }, function () { peeking = false; });
  };
  var switchTo = async function (lib) {
    if (mode() === lib) return true;
    try { window.__nqSetMode && window.__nqSetMode(lib, true); } catch (e) { return false; }
    for (var i = 0; i < 50; i++) {
      await new Promise(function (r) { setTimeout(r, 200); });
      var a = api(), s = st(); if (a && a.key && a.key() === LK[lib] && s && s.ready && s.status !== 'loading' && s.currentId) return true;
    }
    return false;
  };
  var selLib = function () { return sel === 'note' || sel === 'quiz' ? sel : sel.indexOf(':') > 0 ? sel.split(':')[0] : mode(); };
  var selSub = function () { var p = sel.split(':'); return p.length === 2 && p[1] !== 'none' ? p[1] : null; };
  var ago = function (iso) {
    var t = iso instanceof Date ? iso.getTime() : Date.parse(iso || ''); if (!t) return '';
    var d = (Date.now() - t) / 1000;
    if (d < 90) return '剛剛'; if (d < 3600) return Math.round(d / 60) + ' 分鐘前'; if (d < 86400) return Math.round(d / 3600) + ' 小時前';
    if (d < 86400 * 7) return Math.round(d / 86400) + ' 天前';
    var D = new Date(t); return (D.getMonth() + 1) + '/' + D.getDate();
  };
  var svg = function (p, w) { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.9) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var IC = {
    home: svg('<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>', 2),
    folder: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    doc: svg('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>', 1.8),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 1.8),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 2.4),
    more: svg('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>', 2.2),
    ai: svg('<path d="M11 4c.5 4.2 2.8 6.5 7 7-4.2.5-6.5 2.8-7 7-.5-4.2-2.8-6.5-7-7 4.2-.5 6.5-2.8 7-7z"/><path d="M19 3v4M21 5h-4"/>', 1.8),
    pen: svg('<path d="M4 20l3.6-.8L19 7.8a1.9 1.9 0 000-2.7l-.1-.1a1.9 1.9 0 00-2.7 0L4.8 16.4z"/>'),
    quiz: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>', 1.8),
    dev: svg('<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M10.5 17.5h3"/>', 1.8),
    vid: svg('<rect x="3" y="5.5" width="13" height="13" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/>', 1.8),
    cloud: svg('<path d="M7 18.5h10.5a4 4 0 00.6-7.95A6 6 0 006.4 9.3 4.6 4.6 0 007 18.5z"/>', 1.8),
    ho: svg('<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M12 11.2c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3z"/>', 1.8),
    split: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16"/></svg>'
  };
  var toast = function (t) { if (window.__ntHush && __ntHush(t)) return; var e = $('nfToast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 2600); };

  /* ---------- 小對話框（改名、選資料夾、確認）：回傳 Promise ---------- */
  var dialog = function (o) {
    return new Promise(function (res) {
      var d = $('nfDlg');
      var html = '<h2>' + esc(o.title) + '</h2>' + (o.text ? '<p>' + esc(o.text) + '</p>' : '') +
        (o.input != null ? '<input id="nfIn" type="text" maxlength="60" value="' + esc(o.input) + '" placeholder="' + esc(o.placeholder || '') + '">' : '') +
        (o.options ? '<div class="nfOpts">' + o.options.map(function (x, i) { return '<button type="button" data-o="' + i + '" class="' + (x.on ? 'on' : '') + (x.danger ? ' danger' : '') + '">' + (x.icon || '') + '<span>' + esc(x.label) + '</span></button>'; }).join('') + '</div>' : '') +
        '<div class="nfRow"><button type="button" data-x="0" class="nfBtn">取消</button>' + (o.ok ? '<button type="button" data-x="1" class="nfBtn ' + (o.danger ? 'danger' : 'pri') + '">' + esc(o.ok) + '</button>' : '') + '</div>', sh = d.firstElementChild;
      /* 選單接著問下一個（改名、移到資料夾）：同一塊視窗換內容，不要收掉再開一塊 */
      if (sh && window.__ntFluid && d.classList.contains('bye')) { window.__ntFluid.stop(sh); d.classList.remove('bye'); } else { d.innerHTML = '<div class="nfSheet" role="dialog"></div>'; sh = d.firstElementChild; }
      sh.setAttribute('aria-label', o.title); sh.innerHTML = html;
      var clear = function () { if (d.firstElementChild === sh) d.innerHTML = ''; };
      var done = function (v) { d.onclick = null; if (window.__ntFluid) window.__ntFluid.bye(d, sh, clear); else { d.classList.remove('on'); setTimeout(function () { if (!d.classList.contains('on')) clear(); }, 220); } res(v); };
      d.onclick = function (e) {
        if (e.target === d) return done(null);
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.o != null) return done(o.options[+b.dataset.o].value);
        if (b.dataset.x === '1') return done(o.input != null ? $('nfIn').value.trim() : true);
        if (b.dataset.x === '0') return done(null);
      };
      d.classList.add('on');
      var inp = $('nfIn'); if (inp) { inp.onkeydown = function (e) { if (e.key === 'Enter') done(inp.value.trim()); }; setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 60); }
    });
  };

  /* ---------- 管理動作（都走筆記程式自己的存檔管道 __hnqLibApi.update） ---------- */
  var upd = function (fn) { var a = api(); if (!a || !a.update) { toast('筆記庫還沒準備好'); return false; } a.update(fn); return true; };
  var patch = function (id, p) { return upd(function (ix) { return Object.assign({}, ix, { notebooks: ix.notebooks.map(function (n) { return n.id === id ? Object.assign({}, n, p) : n; }) }); }); };
  var COLORS = ['#ff6b6b', '#4d9bff', '#34c38f', '#f2a23a', '#b18cff', '#ff8fc7', '#5cd0b3', '#e0c341'];
  var newFolder = async function () {
    var name = await dialog({ title: '新資料夾', input: '', placeholder: '例如：微積分', ok: '建立' }); if (!name) return null;
    var s = st(), ex = s.index.subjects.find(function (x) { return x.name === name; }); if (ex) { sel = mode() + ':' + ex.id; draw(); return ex.id; }
    var id = 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    upd(function (ix) { return Object.assign({}, ix, { subjects: ix.subjects.concat([{ id: id, name: name.slice(0, 20), color: COLORS[ix.subjects.length % COLORS.length], paper: null, penId: null, folders: [] }]) }); });
    sel = mode() + ':' + id; schedule(); return id;
  };
  var fileMenu = async function (id) {
    var s = st(), n = s.index.notebooks.find(function (x) { return x.id === id; }); if (!n) return;
    var act = await dialog({ title: n.title || '未命名', options: [{ label: '改名', value: 'rename' }, { label: '移到資料夾', value: 'move', icon: '' }, { label: '移到垃圾桶（30 天內可還原）', value: 'trash', danger: true }] });
    if (act === 'rename') {
      var t = await dialog({ title: '改名', input: n.title || '', ok: '儲存' }); if (t) { patch(id, { title: t.slice(0, 60) }); toast('已改名'); }
    } else if (act === 'move') {
      var subs = st().index.subjects;
      var to = await dialog({ title: '移到資料夾', options: subs.map(function (x) { return { label: x.name, value: x.id, on: x.id === n.subjectId }; }).concat([{ label: '未分類', value: '', on: !n.subjectId }, { label: '＋ 新資料夾', value: '+' }]) });
      if (to === '+') { var keep = sel; to = await newFolder(); sel = keep; if (!to) return; }
      if (to != null) { patch(id, { subjectId: to || null, folder: null }); toast('已移動'); }
    } else if (act === 'trash') {
      var ok = await dialog({ title: '移到垃圾桶？', text: '「' + (n.title || '未命名') + '」會移到垃圾桶，30 天內可以從左邊的「垃圾桶」還原。', ok: '移到垃圾桶', danger: true }); if (!ok) return;
      if (st().currentId === id) { var other = st().index.notebooks.find(function (x) { return !x.trashedAt && x.id !== id; }); if (other) { try { await window.__hnqOpen(other.id); } catch (e) {} } }
      patch(id, { trashedAt: new Date() }); toast('已移到垃圾桶');
    }
    schedule();
  };
  /* 深色／淺色：由外殼記住（NativeMode.themeNow），這裡只在 <html> 標 data-nt-theme，顏色都在 files.css。
     筆記寫字頁自己的深淺色跟著系統，外殼換模式時會把整個 App 一起換。 */
  var themeNow = function () { try { if (window.NativeMode && window.NativeMode.themeNow) return window.NativeMode.themeNow() === 'light' ? 'light' : 'dark'; } catch (e) {} try { return localStorage.getItem('nt_theme') === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; } };
  var setTheme = function (t) { t = t === 'light' ? 'light' : 'dark'; document.documentElement.dataset.ntTheme = t; try { localStorage.setItem('nt_theme', t); } catch (e) {} };
  window.__ntTheme = setTheme; setTheme(themeNow());
  var pickTheme = function (t) { setTheme(t); try { window.NativeMode && window.NativeMode.theme && window.NativeMode.theme(t); } catch (e) {} };
  /* 備份檔＝筆記本身＋每張講義圖片（images：編號 → 圖片），換一個 App 匯入才看得到講義。
     以前整份接成一個大字串：講義多的時候超過瀏覽器字串上限或記憶體，程式默默改成匯出「沒有講義」的備份，還說已匯出（12/25 修）。
     現在一次只處理一張、直接接成檔案；App 外殼存檔要把整個檔案一次交過去，太大會當掉，所以在 App 裡超過 VOL 就分成幾個檔，還原時一起選。 */
  var VOL = 40e6;
  var backupFile = async function () {
      try {
        toast('正在準備備份…'); var j = await window.__hnqBackup(); if (!j) throw new Error('no data');
        var srcs = bgSrcs(JSON.parse(j)), id = Date.now().toString(36), miss = 0, size = j.length, vols = [[j.slice(0, j.lastIndexOf('}')) + ',"images":{']], n = 0;
        for (var k = 0; k < srcs.length; k++) {
          toast('正在放入講義 ' + (k + 1) + '／' + srcs.length);
          var u; try { u = await toDataURL(await window.__hnqImg(srcs[k])); } catch (e) { miss++; continue; }
          if (window.NativeDL && n && size + u.length > VOL) { vols.push(['{"part":"' + id + '","images":{']); size = n = 0; }
          vols[vols.length - 1].push(new Blob([n++ ? ',' : '', JSON.stringify(srcs[k]), ':"', u, '"'])); size += u.length;
        }
        var d = new Date(), name = '手寫筆記備份-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
        for (var v = 0; v < vols.length; v++) if (!(await window.__hnqDl(name + (vols.length > 1 ? '-' + (v + 1) + 'of' + vols.length : '') + '.json', new Blob(vols[v].concat('}}'), { type: 'application/json' })))) return false;
        toast(miss ? '已匯出備份，但有 ' + miss + ' 份講義讀不到，沒有放進去' : vols.length > 1 ? '已匯出備份，共 ' + vols.length + ' 個檔案，還原時要一起選' : '已匯出備份'); return true;
      } catch (e) { console.warn('[備份]', e); toast('匯出失敗'); return false; }
  };
  var pageMenu = async function () {
    var lt = themeNow() === 'light';
    /* 內建講義有沒有存進這台平板：固定顯示在這裡，還沒存完就再存一次 */
    var seedLine = '';
    try { if (window.__ntSeedStatus) { var ss = await window.__ntSeedStatus(); if (ss && ss.total) seedLine = ss.have >= ss.total ? '講義：已存進平板 ' + ss.have + '／' + ss.total : '講義：還沒存完 ' + ss.have + '／' + ss.total + (ss.canCopy ? '（正在存，請等一下再打開這裡看）' : '（這一版沒有帶講義，請先安裝有帶講義的版本）'); } } catch (e) {}
    var act = await dialog({ title: '更多', text: seedLine, options: MG ? [{ label: '講義設定', value: 'hoset' }, { label: '使用說明', value: 'tour' }] : [{ label: lt ? '改成深色模式' : '改成淺色模式', value: 'theme' }, { label: '新資料夾', value: 'folder' }, { label: '選裝置資料夾（同步、存講義）', value: 'dev' }, { label: '使用說明', value: 'tour' }, { label: '一鍵生成學習講義設定', value: 'hoset' }, { label: '匯入講義（PDF 或圖片）', value: 'import' }, { label: '匯出全部備份（含講義圖片）', value: 'backup' }, { label: '匯入備份', value: 'restore' }] });
    if (act === 'theme') pickTheme(lt ? 'dark' : 'light');
    else if (act === 'folder') { if (await switchTo(selLib())) await newFolder(); }
    else if (act === 'import') $('nfFile').click();
    else if (act === 'dev') { sel = 'dev'; draw(); if (window.__ntDev && !window.__ntDev.has() && window.__ntDev.kind() !== 'none') window.__ntDev.pick(); }
    else if (act === 'tour') { if (window.__ntTour) window.__ntTour.show(); }
    else if (act === 'hoset') { if (window.__ntHandout) window.__ntHandout.settings(); }
    else if (act === 'restore') $('nfBak').click();
    else if (act === 'backup') await backupFile();
  };
  /* 備份檔裡所有頁面用到的講義圖片編號（不重複） */
  /* PDF 講義的頁面寫成「檔案編號#p頁碼」：備份要拿的是整個檔案。以前拿整串去找，每一頁都讀不到，PDF 講義從來沒進過備份（12/25 修） */
  var fileOf = function (s) { return String(s).replace(/#p\d+$/, ''); };
  var bgSrcs = function (o) { var seen = {}, out = []; (o.notebooks || []).forEach(function (nb) { (nb.pages || []).forEach(function (pg) { var s = pg && pg.background && pg.background.src; if (typeof s !== 'string') return; s = fileOf(s); if (!seen[s]) { seen[s] = 1; out.push(s); } }); }); return out; };
  var toDataURL = function (blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); }); };
  /* 讀備份檔：一段一段讀，不把整個檔案變成一個字串（上百 MB 會讀不進來）。圖片只先記它在檔案裡的哪一段，要用時才拿 */
  var latin = function (b) { return b.arrayBuffer().then(function (x) { return new TextDecoder('latin1').decode(x); }); };
  var findIn = async function (f, from, needle) { var N = 4194304, k = needle.length - 1; for (var p = from; p < f.size; p += N) { var i = (await latin(f.slice(p, p + N + k))).indexOf(needle); if (i >= 0) return p + i; } return -1; };
  var readBak = async function (f) {
    var M = ',"images":{', p = -1, o = null, imgs = {};
    while ((p = await findIn(f, p + 1, M)) >= 0) try { o = JSON.parse(await f.slice(0, p).text() + '}'); break; } catch (e) {}
    if (!o) { o = JSON.parse(await f.text()); var im = o && o.images; delete o.images; for (var x in (im && typeof im === 'object' ? im : {})) if (typeof im[x] === 'string') imgs[x] = { f: new Blob([im[x]]), a: 0, b: im[x].length }; return { o: o, imgs: imgs }; }
    p += M.length;
    for (;;) { var m = /^\s*,?\s*("(?:[^"\\]|\\.)*")\s*:\s*"/.exec(await latin(f.slice(p, p + 2000))); if (!m) break;
      var a = p + m[0].length, b = await findIn(f, a, '"'); if (b < 0) break; imgs[JSON.parse(m[1])] = { f: f, a: a, b: b }; p = b + 1; }
    return { o: o, imgs: imgs };
  };
  var bakImg = async function (r) {
    var h = /^data:([^;,]*)[^,]*;base64,/.exec(await latin(r.f.slice(r.a, Math.min(r.b, r.a + 200)))); if (!h) throw new Error('不是圖片');
    var out = []; for (var p = r.a + h[0].length; p < r.b; p += 4194304) { var t = atob(await latin(r.f.slice(p, Math.min(r.b, p + 4194304)))), u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); out.push(new Blob([u])); }
    return new Blob(out, { type: h[1] || 'image/jpeg' });
  };
  /* 匯入備份：備份檔有帶講義圖片就先存進這台平板、把頁面改指到新的圖片，再交給筆記程式匯入。分成幾個檔的備份一起選 */
  var restore = async function (files) {
    if (!window.__ntImportBackup) { toast('這個版本不能匯入備份'); return; }
    var L = [], imgs = {}, part = false, missing = 0;
    toast('正在讀備份檔…');
    try { for (var i = 0; i < files.length; i++) { var r = await readBak(files[i]); Object.assign(imgs, r.imgs); if (r.o && Array.isArray(r.o.notebooks)) L.push(r.o); else if (r.o && r.o.part) part = true; } } catch (e) { toast('這不是有效的備份檔'); return; }
    if (!L.length) { toast(part ? '這是備份的其中一個檔案，要和「1of…」那個一起選' : '這個檔案不是手寫筆記的備份檔'); return; }
    var srcs = Object.keys(L.reduce(function (m, o) { bgSrcs(o).forEach(function (s) { m[s] = 1; }); return m; }, {})), map = {};
    for (var k = 0; k < srcs.length; k++) {
      var s = srcs[k];
      if (imgs[s]) {
        toast('正在還原講義 ' + (k + 1) + '／' + srcs.length);
        try { var b = await bakImg(imgs[s]); map[s] = await window.__hnqSave(b, b.type); } catch (e) { missing++; }
      } else { try { if (!(await window.__hnqImg(s))) throw 0; } catch (e) { missing++; } }   /* 沒帶圖片：看這台平板上是不是本來就有 */
    }
    var count = function () { return window.__hnqLib().get().index.notebooks.length; }, n0 = count(); window.__ntAsk = function (t, x, y) { return dialog({ title: t, text: x, ok: y }); };
    for (var q = 0; q < L.length; q++) {
      L[q].notebooks.forEach(function (nb) { (nb.pages || []).forEach(function (pg) { var s = pg && pg.background && pg.background.src; if (typeof s === 'string' && map[fileOf(s)]) pg.background.src = map[fileOf(s)] + s.slice(fileOf(s).length); }); });
      await window.__ntImportBackup(new Blob([JSON.stringify(L[q])], { type: 'application/json' }));
    }
    schedule(); if (count() === n0) { toast('匯入失敗：備份檔裡沒有可以匯入的筆記本'); return; } toast('備份已還原');
    if (missing) await dialog({ title: '有 ' + missing + ' 份講義沒有跟著備份過來', text: '筆記和手寫內容都已匯入，但這幾份講義的底圖會是空的。備份如果分成幾個檔案，請把它們一起選；還是沒有的話，在原來的 App 重新「存成一個備份檔」再匯入。' });
  };
  var organize = function () {
    if (!window.__ntOrganize) { toast('這個版本沒有 AI 整理'); return; }
    document.documentElement.classList.add('nt-org'); window.__ntOrganize(); watchOrg();
  };
  /* AI 整理的面板是筆記程式自己的；它關掉之後把檔案頁的狀態恢復 */
  var orgT = 0;
  var watchOrg = function () {
    clearInterval(orgT); var seen = false, n = 0;
    orgT = setInterval(function () {
      var open = !!document.querySelector('section[aria-label="AI 整理"]'); if (open) seen = true;
      if ((seen && !open) || (!seen && ++n > 20)) { clearInterval(orgT); document.documentElement.classList.remove('nt-org'); draw(); }   /* 內容沒變就不重畫，不然關掉視窗時清單會整個消失再浮上來 */
    }, 250);
  };

  var page = function () {
    var el = $('ntFiles'); if (el) return el;
    el = document.createElement('div'); el.id = 'ntFiles';
    el.innerHTML =
      '<header><button type="button" id="nfHome" class="nfBtn">' + IC.home + '<span>主畫面</span></button><h1 id="nfTitle">檔案</h1>' +
      '<span class="nfGrow"></span>' +
      '<button type="button" id="nfHo" class="nfBtn" title="根據上課紀錄、雲端硬碟、講義，生成一份從入門到進階、有題目有講解的講義">' + IC.ho + '<span>一鍵生成講義</span></button>' +
      '<button type="button" id="nfAI" class="nfBtn" title="讓 AI 看每本筆記的內容，幫你命名和分類">' + IC.ai + '<span>AI 整理</span></button>' +
      '<button type="button" id="nfSplit" class="nfBtn" title="一半教學、一半手寫">' + IC.split + '<span>並排學習</span></button>' +
      '<button type="button" id="nfMore" class="nfBtn ico" aria-label="更多">' + IC.more + '</button>' +
      '<button type="button" id="nfNew" class="nfBtn pri">' + IC.plus + '<span>新筆記本</span></button></header>' +
      '<div class="nfBody"><nav id="nfFolders" aria-label="資料夾"></nav><main><div id="nfHead"></div><div id="nfList"></div></main></div>' +
      '<input id="nfFile" type="file" accept="' + (window.__ntOffice ? window.__ntOffice.accept() : 'application/pdf,image/*') + '" multiple hidden><input id="nfBak" type="file" accept="application/json,.json" multiple hidden><div id="nfDlg"></div><div id="nfToast" role="status"></div>';
    document.body.appendChild(el);
    $('nfHome').onclick = function () { NT.go('home'); };
    $('nfSplit').onclick = function () { hide(); NT.go(NT.mode() === 'split' ? 'notes' : 'split'); };
    $('nfMore').onclick = function () { pageMenu(); };
    $('nfAI').onclick = organize;
    $('nfHo').onclick = function () { if (window.__ntHandout) window.__ntHandout.open(); else toast('這個版本沒有講義生成'); };
    $('nfFile').onchange = async function () {
      var fs = Array.from(this.files || []); this.value = ''; if (!fs.length || !window.__hnqImportFiles) return;
      var sid = selSub(); if (!(await switchTo(selLib()))) return toast('切換失敗');
      var s = st(), subj = s && s.index.subjects.find(function (x) { return x.id === sid; });
      try { await window.__hnqImportFiles(fs, { kind: 'new', subjectId: subj ? subj.id : null }); if (MG) MG.share(fs, subj ? subj.name : ''); hide(); } catch (e) { toast('匯入失敗'); }
    };
    $('nfBak').onchange = function () { var f = Array.from(this.files || []); this.value = ''; if (f.length) restore(f); };
    $('nfNew').onclick = async function () {
      var sid = selSub(); if (!(await switchTo(selLib()))) return toast('切換失敗');
      var s = st(); var subj = s && s.index.subjects.find(function (x) { return x.id === sid; });
      var d = new Date(); var title = (subj ? subj.name + ' ' : '') + (d.getMonth() + 1) + '/' + d.getDate() + ' 筆記';
      try { var id = await window.__hnqNewNb({ title: title, subjectId: subj ? subj.id : null }); if (id && st().currentId !== id) await window.__hnqOpen(id); hide(); } catch (e) {}
    };
    $('nfHead').addEventListener('click', function (e) { if (e.target.closest('[data-back]')) { sel = 'sync'; draw(); } });
    $('nfFolders').addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (!b) return; sel = b.dataset.f; draw(); });
    $('nfList').addEventListener('click', async function (e) {
      var it = e.target.closest('[data-lib]'), lib = it ? it.dataset.lib : mode();
      var m = e.target.closest('[data-menu]'); if (m) { e.stopPropagation(); if (await switchTo(lib)) fileMenu(m.dataset.menu); return; }
      var rs = e.target.closest('[data-restore]'); if (rs) { if (await switchTo(lib)) { patch(rs.dataset.restore, { trashedAt: null }); toast('已還原'); } schedule(); return; }
      var r = e.target.closest('[data-id]'); if (!r || sel === 'trash') return;
      r.classList.add('go');
      if (!(await switchTo(lib))) { r.classList.remove('go'); return toast('切換失敗'); }
      try { if (st().currentId !== r.dataset.id) await window.__hnqOpen(r.dataset.id); } catch (er) {}
      hide();
    });
    return el;
  };

  /* 換一頁不硬切（12/25 Richard：點進去會突然跳切）。以前是直接把清單整個換掉，中間沒有任何過渡。
     現在：舊的那頁留一份影子疊在上面淡掉，新的那頁一列一列浮上來；從卡片點進「備份與同步」時，兩個杯子從那張卡片長出來。
     這一頁的 Element.animate 被改過（時間、透明度會變），所以直接用 KeyframeEffect。 */
  var calmM = window.matchMedia('(prefers-reduced-motion:reduce)');
  var mv = function (e, kf, o) { try { var a = new Animation(new KeyframeEffect(e, kf, o), document.timeline); a.play(); return a; } catch (x) { return null; } };
  var from = null;
  var ghost = function (both) {
    var L = $('nfList'), H = $('nfHead'), m = L && L.parentNode; if (!m || calmM.matches || !L.firstChild || L.querySelectorAll('*').length > 1800) return null;
    var mr = m.getBoundingClientRect(), g = document.createElement('div'); g.className = 'nfGhost'; g.setAttribute('aria-hidden', 'true'); g.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:3';
    g.innerHTML = '<style>.nfGhost *{animation:none!important;transition:none!important}</style>';   /* 影子裡的東西不要重播自己的進場 */
    (both ? [H, L] : [L]).forEach(function (e) { var r = e.getBoundingClientRect(), c = e.cloneNode(true); c.classList.remove('sw'); c.style.cssText += ';position:absolute;box-sizing:border-box;margin:0;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;overflow:hidden;'; g.appendChild(c); c.__y = e.scrollTop; });
    if (!mr.width) return null;
    /* 影子放在真的後面：找 #nfList 的人還是先找到真的 */
    m.appendChild(g); Array.from(g.children).forEach(function (c) { if (c.__y) c.scrollTop = c.__y; });
    var o = g.getBoundingClientRect(); if (Math.abs(o.left) > .5 || Math.abs(o.top) > .5) { g.style.left = -o.left + 'px'; g.style.top = -o.top + 'px'; }
    return g;
  };
  var leave = function (g, d) { if (!g) return; var a = mv(g, [{ opacity: 1 }, { opacity: 0 }], { duration: d || 140, easing: 'ease-out', fill: 'forwards' }), end = function () { g.remove(); }; if (!a) return end(); a.onfinish = end; setTimeout(end, 600); };
  var enter = function (g) {
    leave(g); var L = $('nfList'), H = $('nfHead'), f = from; from = null; if (calmM.matches) return;
    Array.from(H.children).forEach(function (e) { mv(e, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 50, easing: 'cubic-bezier(.28,.4,.1,1)', fill: 'backwards' }); });
    if (L.classList.contains('sw')) return;
    var i = 0, cups = L.querySelector('.mgCups');
    if (cups && f) Array.from(cups.children).forEach(function (e, n) { var r = e.getBoundingClientRect(), k = Math.min(1, f.width / r.width);
      mv(e, [{ opacity: 0, transform: 'translate(' + (f.left + f.width / 2 - r.left - r.width / 2) + 'px,' + (f.top + f.height / 2 - r.top - r.height / 2) + 'px) scale(' + k + ')' }, { opacity: 1, offset: .3 }, { opacity: 1, transform: 'none' }], { duration: 460, delay: n * 35, easing: 'cubic-bezier(.28,.4,.1,1)', fill: 'backwards' }); });
    var up = function (e) { if (i > 13) return; mv(e, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 50 + 28 * i++, easing: 'cubic-bezier(.28,.4,.1,1)', fill: 'backwards' }); };
    Array.from(L.children).forEach(function (e) { if (e === cups) { if (!f) Array.from(e.children).forEach(up); } else up(e); });
  };
  /* 同一頁裡內容換了一批（讀取中 → 檔案清單、還沒連 → 連好）：疊著淡過去；只是改數字就不動 */
  var soft = function (fn) { var L = $('nfList'), n = L.querySelectorAll('.nfItem,.nfBtn,.hoInfo,.dvHero').length, g = ghost(false); fn(); if (n === L.querySelectorAll('.nfItem,.nfBtn,.hoInfo,.dvHero').length) { if (g) g.remove(); return; } leave(g, 200); if (g) mv(L, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); };

  /* 刪除、還原、新增一個檔案：以前清單直接換掉，那一列一格就不見、下面的一格跳上來 → 不見的淡掉，其他的滑到新位置，新的淡入。只看畫面上看得到的列 */
  var rk = function (e) { return e.dataset.lib + '/' + e.dataset.id; };
  var nfWas = function (L) {
    if (calmM.matches || !L.offsetWidth) return null; var b = L.getBoundingClientRect(), at = {}, n = 0;
    Array.from(L.querySelectorAll('.nfItem[data-id]')).some(function (e) { var r = e.getBoundingClientRect(); if (r.top > b.bottom || n > 30) return true; if (r.bottom >= b.top) { at[rk(e)] = r.top; n++; } return false; });
    return n ? { at: at, g: ghost(false) } : null;
  };
  var nfSlide = function (L, was) {
    var E = window.__ntFluid ? window.__ntFluid.ease : { duration: 550, easing: 'ease-out' }, here = {}, b = L.getBoundingClientRect(), n = 0, gone = 0;
    var now = Array.from(L.querySelectorAll('.nfItem[data-id]')); now.forEach(function (e) { here[rk(e)] = 1; });
    var mvs = []; now.some(function (e) { var r = e.getBoundingClientRect(); if (r.top > b.bottom || n++ > 30) return true; var o = was.at[rk(e)]; if (o === undefined) mvs.push([e, null]); else if (Math.abs(o - r.top) > 1) mvs.push([e, o - r.top]); return false; });
    if (was.g) { was.g.querySelectorAll('.nfItem').forEach(function (e) { if (here[rk(e)] || !e.dataset.id) e.style.visibility = 'hidden'; else gone++; }); if (gone) leave(was.g, 220); else was.g.remove(); }
    mvs.forEach(function (m) { mv(m[0], m[1] === null ? [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }] : [{ transform: 'translateY(' + m[1] + 'px)' }, { transform: 'none' }], { duration: E.duration, easing: E.easing }); });
  };

  var draw = function () {
    if (!shown) return;
    var s = st(), el = page();
    $('nfSplit').classList.toggle('on', NT.mode() === 'split');
    if (!s || !s.ready || !s.index) { $('nfFolders').innerHTML = ''; $('nfHead').textContent = '載入中…'; $('nfList').innerHTML = ''; return; }
    if (!other || other.lib !== othLib()) peek();
    /* 兩個筆記庫的檔案都列出來：每一列記住是哪個庫 */
    var IX = {}; IX[mode()] = s.index; if (other && other.lib === othLib() && other.index) IX[other.lib] = other.index;
    var rows = [];
    ['note', 'quiz'].forEach(function (l) { if (IX[l]) IX[l].notebooks.forEach(function (n) { rows.push({ n: n, lib: l }); }); });
    var live = rows.filter(function (r) { return !r.n.trashedAt; }), trash = rows.filter(function (r) { return r.n.trashedAt; });
    var subsOf = function (l) { return (IX[l] && IX[l].subjects) || []; };
    var inF = function (r, id) {
      if (id === 'all') return true; if (id === 'note' || id === 'quiz') return r.lib === id;
      var p = id.split(':'); return r.lib === p[0] && (p[1] === 'none' ? !r.n.subjectId : r.n.subjectId === p[1]);
    };
    var count = function (id) { if (id === 'sync') return ''; if (id === 'dev') return window.__ntDev ? window.__ntDev.count() : ''; if (id === 'cloud') return window.__ntCloudView ? window.__ntCloudView.count() : ''; if (id === 'vid') return window.__ntLesVid ? window.__ntLesVid.count() : ''; return id === 'trash' ? trash.length : live.filter(function (r) { return inF(r, id); }).length; };
    /* 資料夾：全部 → 筆記（底下它的科目）→ 出題（底下它的科目）→ 垃圾桶 */
    var F = [{ id: 'all', name: '全部', color: '' }];
    ['note', 'quiz'].forEach(function (l) {
      if (!IX[l]) return;
      F.push({ id: l, name: LN[l], color: '', main: l });
      subsOf(l).forEach(function (x) { F.push({ id: l + ':' + x.id, name: x.name, color: x.color || '', sub: 1 }); });
      if (subsOf(l).length && count(l + ':none')) F.push({ id: l + ':none', name: '未分類', color: '', sub: 1 });
    });
    /* 雲端硬碟（12/20 Richard：雲端改在檔案管理這裡連）：內容由 handout.js 的 __ntCloudView 畫 */
    /* 裝置資料夾（12/20 Richard：資料存使用者自己的空間，裝置為主）：由 handout.js 的 __ntDev 畫 */
    if (window.__ntDev && !MG) F.push({ id: 'dev', name: '裝置資料夾', color: '', dev: true });
    /* 上課影片（12/20 晚 Richard：上課時「做成影片」做好的精華影片在這裡看）：由 lesvid.js 的 __ntLesVid 畫 */
    if (window.__ntLesVid) F.push({ id: 'vid', name: MG ? '上課紀錄' : '上課影片', color: '', vid: true });
    if (window.__ntCloudView && !MG) F.push({ id: 'cloud', name: '雲端硬碟', color: '', cloud: true });
    /* 裝置資料夾、雲端硬碟、匯出、還原合成一頁；前兩個的內容從這頁點進去 */
    if (MG) F.push({ id: 'sync', name: '備份與同步', color: '', cloud: true });
    var subV = MG && (sel === 'dev' || sel === 'cloud' || (sel === 'move' && window.__ntMove)), side = subV ? 'sync' : sel;
    if (trash.length) F.push({ id: 'trash', name: '垃圾桶', color: '', trash: true });
    if (sel === 'trash' && !trash.length) side = sel = 'all';
    if (!subV && !F.some(function (f) { return f.id === sel; })) side = sel = 'all';
    var turn = lastKey && lastKey !== sel, old = turn ? ghost(true) : null;
    $('nfFolders').innerHTML = F.map(function (f) {
      var ic = f.trash ? IC.trash : f.vid ? IC.vid : f.dev ? IC.dev : f.cloud ? IC.cloud : f.main === 'note' ? IC.pen : f.main === 'quiz' ? IC.quiz : IC.folder;
      return '<button type="button" data-f="' + esc(f.id) + '" class="' + (f.id === side ? 'on' : '') + (f.trash ? ' tr' : '') + (f.sub ? ' sub' : '') + (f.main ? ' main' : '') + '"' + (f.color ? ' style="--c:' + esc(f.color) + '"' : '') + '><i>' + ic + '</i><span>' + esc(f.name) + '</span><em>' + count(f.id) + '</em></button>';
    }).join('') + '<div id="nfSel"></div>' + (window.__ntFoot ? window.__ntFoot() : '');
    /* 選中資料夾的底色：從上一個位置滑到新的位置。要量位置，所以等右邊清單也填好才做，整頁只排一次 */
    var place = function () {
      if (turn) { turn = false; enter(old); }
      var on = $('nfFolders').querySelector('button.on'), hl = $('nfSel'); if (!hl) return;
      if (!on) { hl.style.opacity = 0; return; }
      var y = on.offsetTop;
      /* 每次重畫這個底色都是新的元素：先不帶動畫放在上一次的位置（沒有上一次就直接放在定位），位置有變才滑過去。
         否則資料一更新它就從最上面彈回來，看起來像「全部」一直在抖。 */
      hl.style.transition = 'none'; hl.style.transform = 'translateY(' + (selY != null ? selY : y) + 'px)'; void hl.offsetWidth; hl.style.transition = '';
      hl.style.transform = 'translateY(' + y + 'px)'; hl.style.height = on.offsetHeight + 'px'; selY = y;
    };
    if (sel === 'sync') { lastKey = 'sync'; $('nfList').classList.remove('sw'); MG.drawSync($('nfHead'), $('nfList')); place(); return; }
    if (sel === 'move' && window.__ntMove) { lastKey = 'move'; $('nfList').classList.remove('sw'); window.__ntMove.draw($('nfHead'), $('nfList')); place(); return; }
    if (sel === 'dev' && window.__ntDev) { lastKey = 'dev'; $('nfList').classList.remove('sw'); window.__ntDev.draw($('nfHead'), $('nfList')); place(); return; }
    if (sel === 'vid' && window.__ntLesVid) { lastKey = 'vid'; $('nfList').classList.remove('sw'); window.__ntLesVid.draw($('nfHead'), $('nfList')); place(); return; }
    if (sel === 'cloud' && window.__ntCloudView) { lastKey = 'cloud'; $('nfList').classList.remove('sw'); window.__ntCloudView.draw($('nfHead'), $('nfList')); place(); return; }
    $('nfList').onclick = null;
    var isT = sel === 'trash';
    var tms = function (r) { var u = r.n.updatedAt; return String(u && u.toISOString ? u.toISOString() : u || ''); };
    var list = (isT ? trash : live.filter(function (r) { return inF(r, sel); })).sort(function (a, b) { return tms(b).localeCompare(tms(a)); });
    /* 科目裡有子資料夾（從其他 App 搬過來的照原本分）：同一個的排在一起，前面放名稱 */
    var grp = sel.indexOf(':') > 0 && list.some(function (r) { return r.n.folder; });
    if (grp) list.sort(function (a, b) { return String(a.n.folder || '').localeCompare(String(b.n.folder || ''), 'zh-TW', { numeric: true }); });
    var cur = F.find(function (f) { return f.id === sel; });
    $('nfHead').innerHTML = '<b>' + esc(cur ? cur.name : '全部') + '</b><span>' + list.length + ' 個檔案' + (isT ? '・30 天後自動清除' : '') + '</span>';
    var subX = function (r) { return subsOf(r.lib).find(function (y) { return y.id === r.n.subjectId; }); };
    var sub = function (r) { var x = subX(r); return x ? x.name : ''; };
    var col = function (r) { var x = subX(r); return x && x.color ? x.color : ''; };
    /* 換資料夾／換筆記・出題時，前幾列依序滑入；一般的資料更新不重播 */
    var key = sel, fresh = key !== lastKey; lastKey = key;
    var L = $('nfList');
    var html = list.length ? list.map(function (r, i) {
      var n = r.n, both = sel === 'all' || isT;
      return (grp && n.folder && (!i || list[i - 1].n.folder !== n.folder) ? '<h4 class="nfGrp">' + esc(n.folder) + '</h4>' : '') + '<div class="nfItem' + (n.id === s.currentId && r.lib === mode() && !isT ? ' cur' : '') + '" role="button" tabindex="0" style="' + (i < 14 ? '--i:' + i + ';' : '') + (col(r) ? '--c:' + esc(col(r)) : '') + '" data-id="' + esc(n.id) + '" data-lib="' + r.lib + '"><i>' + (r.lib === 'quiz' ? IC.quiz : IC.doc) + '</i><b>' + esc(n.title || '未命名') + '</b>' +
        '<span>' + (both ? LN[r.lib] + '・' : '') + ((sel === 'all' || sel === 'note' || sel === 'quiz') && n.subjectId && sub(r) ? esc(sub(r)) + '・' : '') + (function (x) { var d = new Date(x); return isNaN(d) ? '' : '<em class="nfCr">建立 ' + d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + '・</em>'; })(n.createdAt) + (n.pageCount || 1) + ' 頁・最後書寫 ' + ago(n.updatedAt) + '</span>' +
        (isT ? '<button type="button" class="nfMini" data-restore="' + esc(n.id) + '">還原</button>' : '<button type="button" class="nfMini ico" aria-label="管理這個檔案" data-menu="' + esc(n.id) + '">' + IC.more + '</button>') + '</div>';
    }).join('') : (window.__ntEmpty && !isT ? window.__ntEmpty() : '<p>這裡還沒有檔案。</p>');
    /* 內容一樣就不重畫：剛打開時切模式會再叫一次，重畫會讓正在淡入的檔案消失再出現 */
    if (fresh || L.__html !== html || !L.firstChild) { L.classList.toggle('sw', fresh); if (fresh) L.scrollTop = 0; var was = !fresh && nfWas(L); L.innerHTML = html; L.__html = html; if (was) nfSlide(L, was); }
    place();
  };
  var schedule = function () { if (!shown || drawT) return; drawT = setTimeout(function () { drawT = 0; draw(); }, 80); };

  var outT = 0, inT = 0;
  /* 「一鍵生成講義」第一次打開要現算每一種字的大小（慢 4 倍時約 60 ms，第二次約 5 ms）：檔案頁打開後趁空檔先排一次 */
  var done1 = 0, rehearse = function () { var F = window.__ntFluid; if (done1 || !F || !F.calm) return; done1 = 1; setTimeout(function () { F.calm(function () { if (shown && window.__ntHandout && window.__ntHandout.dry) window.__ntHandout.dry(); else done1 = 0; }); }, 700); };
  /* 底下的東西藏起來：浮動工具馬上藏，編輯頁（#root）等檔案頁淡入完才藏。之後才冒出來的也要藏 */
  var veilMO = null, veil = function (on, root) {
    var B = document.body, k = B.children, i, e;
    for (i = 0; i < k.length; i++) { e = k[i]; if (e.id === 'ntFiles' || /^(SCRIPT|STYLE|LINK)$/.test(e.tagName) || (on && e.id === 'root' && !root)) continue; if (e.hasAttribute('data-nfh') !== on) e.toggleAttribute('data-nfh', on); }
    if (on && !veilMO) { veilMO = new MutationObserver(function () { veil(true, !inT); }); veilMO.observe(B, { childList: true }); }
    if (!on && veilMO) { veilMO.disconnect(); veilMO = null; }
  };
  var closeOld = function () { try { var l = lib(), s = st(); if (l && s && s.open) l.set(Object.assign({}, s, { open: false })); } catch (e) {} };
  var show = function () {
    if (shown) return; shown = true; page();
    /* 配色先套好再顯示：原本等外框每 0.4 秒輪詢才換色，第一次打開會先閃一下深色再變淺色 */
    try { var P0 = parent.__v5PalNow && parent.__v5PalNow(); if (P0 && window.__v5Pal) window.__v5Pal(P0); } catch (e) {}
    closeOld();
    clearTimeout(outT); document.documentElement.classList.remove('nt-files-out', 'nt-files-hold');
    document.documentElement.classList.add('nt-files', 'nt-files-in');
    veil(true); clearTimeout(inT); inT = setTimeout(function () { inT = 0; document.documentElement.classList.remove('nt-files-in'); veil(true, true); rehearse(); }, 420);
    lastKey = ''; other = null;
    draw();
    tellShown();
    try { window.__ntCloudView && window.__ntCloudView.autoBackup(); } catch (e) {}
    try { window.__ntDev && window.__ntDev.autoBackup(); } catch (e) {}
    try { window.__ntTour && window.__ntTour.maybe(); } catch (e) {}
  };
  /* 檔案頁本身也趁空檔先建好、看不見地排一次版，第一次按「檔案」就不用從零開始 */
  setTimeout(function () { var F = window.__ntFluid; if (!F || !F.calm) return; F.calm(function () {
    if (shown || $('ntFiles') || !st()) return;
    var el = page(), z = 'display:flex!important;visibility:hidden!important;pointer-events:none!important;animation:none!important'; draw();
    el.style.cssText = z; el.offsetHeight; requestAnimationFrame(function () { requestAnimationFrame(function () { el.style.cssText = ''; }); });
  }); }, 3000);
  /* 告訴外殼檔案頁已經畫好（外殼第一次進筆記時用一張純色遮罩蓋住載入過程，收到才掀開） */
  var tellShown = function () {
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      try { window.NativeMode && window.NativeMode.filesShown && window.NativeMode.filesShown(); } catch (e) {}
    }); });
  };
  /* 離開：底下的編輯頁先恢復顯示，檔案頁在上面淡出（不是硬切） */
  var hide = function (now) {
    if (!shown) return; shown = false;
    if (now) { clearTimeout(inT); inT = 0; clearTimeout(outT); veil(false); document.documentElement.classList.remove('nt-files', 'nt-org', 'nt-files-in', 'nt-files-hold', 'nt-files-out'); return; }
    /* 先讓編輯頁在檔案頁底下畫好（這一下最花時間，被蓋著看不到），畫好後檔案頁才淡出 */
    clearTimeout(inT); inT = 0; veil(false); var h = document.documentElement; h.classList.remove('nt-files', 'nt-org', 'nt-files-in'); h.classList.add('nt-files-hold');
    clearTimeout(outT);
    var go = function () { if (shown) return; h.classList.remove('nt-files-hold'); h.classList.add('nt-files-out'); outT = setTimeout(function () { h.classList.remove('nt-files-out'); }, 380); };
    /* 等到連續兩格都順（編輯頁忙完）才開始淡出，最多等 0.7 秒 */
    var t0 = performance.now(), last = t0, ok = 0, done = false;
    var tick = function (t) {
      if (done || shown) return;
      ok = (t - last < 34) ? ok + 1 : 0; last = t;
      if ((ok >= 2 && t - t0 > 40) || t - t0 > 700) { done = true; go(); } else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    outT = setTimeout(function () { if (!done) { done = true; go(); } }, 1200);
  };

  /* 原本的筆記庫已經不用：任何地方要打開它（工具列的鍵、程式自己開），都改成這個檔案頁 */
  document.addEventListener('click', function (e) {
    if (!e.isTrusted) return;
    var b = e.target.closest && e.target.closest('nav[aria-label="工具列"] button[aria-label="筆記庫"]');
    if (!b) return; e.preventDefault(); e.stopPropagation(); show();
  }, true);
  var hook = function () {
    var l = lib(); if (!l || !l.subscribe) return false;
    unsub = l.subscribe(function () { var s = st(); if (s && s.open) { closeOld(); show(); } schedule(); });
    return true;
  };

  window.__ntFiles = { show: show, hide: hide, shown: function () { return shown; } };
  /* 給 handout.js（一鍵講義、雲端硬碟）用 */
  var subjectsOf = function (l) { var s = st(); if (l === mode()) return (s && s.index && s.index.subjects) || []; return (other && other.lib === l && other.index && other.index.subjects) || []; };
  window.__ntFilesApi = {
    toast: toast, dialog: dialog, switchTo: switchTo, colors: COLORS, subjects: subjectsOf,
    sel: function () { return sel; },
    go: function (id, r) { from = r || null; sel = id; draw(); from = null; }, soft: soft, move: mv,
    selName: function () { var id = selSub(); if (!id) return ''; var x = subjectsOf(selLib()).find(function (y) { return y.id === id; }); return x ? x.name : ''; },
    /* 一批 PDF／圖片匯入成筆記庫裡的新筆記本（放進同名科目資料夾，沒有就建） */
    backupFile: backupFile, newFolder: async function () { if (await switchTo(selLib())) await newFolder(); },
    importToNotes: async function (files, folderName, quiet) {
      if (!window.__hnqImportFiles) throw new Error('這個版本不能匯入');
      if (!(await switchTo('note'))) throw new Error('切換到筆記失敗');
      var sid = null, nm = String(folderName || '').trim().slice(0, 20);
      if (nm) {
        var ex = st().index.subjects.find(function (x) { return x.name === nm; });
        if (ex) sid = ex.id;
        else { sid = 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          upd(function (ix) { return Object.assign({}, ix, { subjects: ix.subjects.concat([{ id: sid, name: nm, color: COLORS[ix.subjects.length % COLORS.length], paper: null, penId: null, folders: [] }]) }); });
          for (var i = 0; i < 20 && !st().index.subjects.some(function (x) { return x.id === sid; }); i++) await new Promise(function (r) { setTimeout(r, 100); }); }
      }
      await window.__hnqImportFiles(files, { kind: 'new', subjectId: sid });
      if (MG && !quiet) MG.share(files, nm);
      if (sid && !quiet) sel = 'note:' + sid; schedule();
    }
  };
  /* 外殼從主畫面進入筆記模式時呼叫 */
  window.__ntEnter = function () { if (shown) tellShown(); else show(); };
  document.addEventListener('nt-mode', function () { if (shown) draw(); });
  /* 等筆記庫資料就緒：接上訂閱；App 啟動直接進筆記模式時也先顯示檔案頁 */
  var boot = function (n) {
    var s = st();
    if (s && s.ready) { if (!unsub) hook(); if (window.__ntNoLanding) return; var m = NT.mode(); if (m === 'notes' || m === 'home' || !m) show(); return; }
    if (n < 80) setTimeout(function () { boot(n + 1); }, 150);
  };
  if (window.NT && NT.inApp()) boot(0);
})();

