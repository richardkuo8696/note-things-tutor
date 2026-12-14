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
  var sel = 'all', shown = false, unsub = null, drawT = 0, lastKey = '', selY = null;
  var mode = function () { try { return (window.__nqMode && window.__nqMode()) === 'quiz' ? 'quiz' : 'note'; } catch (e) { return 'note'; } };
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
    split: '@@ICON_SPLIT@@'
  };
  var toast = function (t) { var e = $('nfToast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 2600); };

  /* ---------- 小對話框（改名、選資料夾、確認）：回傳 Promise ---------- */
  var dialog = function (o) {
    return new Promise(function (res) {
      var d = $('nfDlg');
      d.innerHTML = '<div class="nfSheet" role="dialog" aria-label="' + esc(o.title) + '"><h2>' + esc(o.title) + '</h2>' + (o.text ? '<p>' + esc(o.text) + '</p>' : '') +
        (o.input != null ? '<input id="nfIn" type="text" maxlength="60" value="' + esc(o.input) + '" placeholder="' + esc(o.placeholder || '') + '">' : '') +
        (o.options ? '<div class="nfOpts">' + o.options.map(function (x, i) { return '<button type="button" data-o="' + i + '" class="' + (x.on ? 'on' : '') + (x.danger ? ' danger' : '') + '">' + (x.icon || '') + '<span>' + esc(x.label) + '</span></button>'; }).join('') + '</div>' : '') +
        '<div class="nfRow"><button type="button" data-x="0" class="nfBtn">取消</button>' + (o.ok ? '<button type="button" data-x="1" class="nfBtn ' + (o.danger ? 'danger' : 'pri') + '">' + esc(o.ok) + '</button>' : '') + '</div></div>';
      var done = function (v) { d.classList.remove('on'); d.onclick = null; setTimeout(function () { if (!d.classList.contains('on')) d.innerHTML = ''; }, 220); res(v); };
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
    var s = st(), ex = s.index.subjects.find(function (x) { return x.name === name; }); if (ex) { sel = ex.id; draw(); return ex.id; }
    var id = 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    upd(function (ix) { return Object.assign({}, ix, { subjects: ix.subjects.concat([{ id: id, name: name.slice(0, 20), color: COLORS[ix.subjects.length % COLORS.length], paper: null, penId: null, folders: [] }]) }); });
    sel = id; schedule(); return id;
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
  var pageMenu = async function () {
    var lt = themeNow() === 'light';
    /* 內建講義有沒有存進這台平板：固定顯示在這裡，還沒存完就再存一次 */
    var seedLine = '';
    try { if (window.__ntSeedStatus) { var ss = await window.__ntSeedStatus(); if (ss && ss.total) seedLine = ss.have >= ss.total ? '講義：已存進平板 ' + ss.have + '／' + ss.total : '講義：還沒存完 ' + ss.have + '／' + ss.total + (ss.canCopy ? '（正在存，請等一下再打開這裡看）' : '（這一版沒有帶講義，請先安裝有帶講義的版本）'); } } catch (e) {}
    var act = await dialog({ title: '更多', text: seedLine, options: [{ label: lt ? '改成深色模式' : '改成淺色模式', value: 'theme' }, { label: '新資料夾', value: 'folder' }, { label: '匯入講義（PDF 或圖片）', value: 'import' }, { label: '匯出全部備份（含講義圖片）', value: 'backup' }, { label: '匯入備份', value: 'restore' }] });
    if (act === 'theme') pickTheme(lt ? 'dark' : 'light');
    else if (act === 'folder') await newFolder();
    else if (act === 'import') $('nfFile').click();
    else if (act === 'restore') $('nfBak').click();
    else if (act === 'backup') {
      try {
        toast('正在準備備份…'); var j = await window.__hnqBackup(); if (!j) throw new Error('no data');
        /* 原本的備份只記講義圖片的編號（圖片本身留在原來那個 App 裡），換一個 App 匯入就看不到講義。
           這裡把每張講義圖片一起放進備份檔（images：編號 → 圖片）。 */
        try {
          var o = JSON.parse(j), imgs = {}, miss = 0, srcs = bgSrcs(o);
          for (var k = 0; k < srcs.length; k++) { toast('正在放入講義圖片 ' + (k + 1) + '／' + srcs.length); try { imgs[srcs[k]] = await toDataURL(await window.__hnqImg(srcs[k])); } catch (e) { miss++; } }
          if (srcs.length) { o.images = imgs; j = JSON.stringify(o); }
          if (miss) toast('有 ' + miss + ' 張講義圖片讀不到，沒有放進備份');
        } catch (e) { console.warn('embedding handout images failed', e); }
        var d = new Date(), name = '手寫筆記備份-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.json';
        var ok = await window.__hnqDl(name, new Blob([j], { type: 'application/json' })); if (ok) toast('已匯出備份');
      } catch (e) { toast('匯出失敗'); }
    }
  };
  /* 備份檔裡所有頁面用到的講義圖片編號（不重複） */
  var bgSrcs = function (o) { var seen = {}, out = []; (o.notebooks || []).forEach(function (nb) { (nb.pages || []).forEach(function (pg) { var s = pg && pg.background && pg.background.src; if (typeof s === 'string' && !seen[s]) { seen[s] = 1; out.push(s); } }); }); return out; };
  var toDataURL = function (blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); }); };
  /* 匯入備份：備份檔有帶講義圖片就先存進這台平板、把頁面改指到新的圖片，再交給筆記程式匯入 */
  var restore = async function (file) {
    if (!window.__ntImportBackup) { toast('這個版本不能匯入備份'); return; }
    var o; try { o = JSON.parse(await file.text()); } catch (e) { toast('這不是有效的備份檔'); return; }
    if (!o || !Array.isArray(o.notebooks)) { toast('這個檔案不是手寫筆記的備份檔'); return; }
    var srcs = bgSrcs(o), map = {}, missing = 0, imgs = o.images && typeof o.images === 'object' ? o.images : {};
    for (var k = 0; k < srcs.length; k++) {
      var s = srcs[k];
      if (typeof imgs[s] === 'string' && imgs[s].indexOf('data:') === 0) {
        toast('正在還原講義圖片 ' + (k + 1) + '／' + srcs.length);
        try { var b = await (await fetch(imgs[s])).blob(); map[s] = await window.__hnqSave(b, b.type || 'image/jpeg'); } catch (e) { missing++; }
      } else { try { await window.__hnqImg(s); } catch (e) { missing++; } }   /* 沒帶圖片：看這台平板上是不是本來就有 */
    }
    o.notebooks.forEach(function (nb) { (nb.pages || []).forEach(function (pg) { var s = pg && pg.background && pg.background.src; if (s && map[s]) pg.background.src = map[s]; }); });
    delete o.images;
    await window.__ntImportBackup(new Blob([JSON.stringify(o)], { type: 'application/json' }));
    schedule();
    if (missing) await dialog({ title: '有 ' + missing + ' 張講義圖片沒有跟著備份過來', text: '筆記和手寫內容都已匯入，但這份備份檔只記了講義圖片的編號，圖片本身還留在原來那個 App 裡，所以那幾頁的講義底圖會是空的。請在原來的 App 用新版的「匯出全部備份（含講義圖片）」重新匯出一次，再匯入這裡。' });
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
      if ((seen && !open) || (!seen && ++n > 20)) { clearInterval(orgT); document.documentElement.classList.remove('nt-org'); lastKey = ''; draw(); }
    }, 250);
  };

  var page = function () {
    var el = $('ntFiles'); if (el) return el;
    el = document.createElement('div'); el.id = 'ntFiles';
    el.innerHTML =
      '<header><button type="button" id="nfHome" class="nfBtn">' + IC.home + '<span>主畫面</span></button><h1 id="nfTitle">筆記</h1>' +
      '<div class="nfSeg" role="tablist"><button type="button" data-m="note">筆記</button><button type="button" data-m="quiz">出題</button></div>' +
      '<span class="nfGrow"></span>' +
      '<button type="button" id="nfAI" class="nfBtn" title="讓 AI 看每本筆記的內容，幫你命名和分類">' + IC.ai + '<span>AI 整理</span></button>' +
      '<button type="button" id="nfSplit" class="nfBtn" title="一半教學、一半手寫">' + IC.split + '<span>並排學習</span></button>' +
      '<button type="button" id="nfMore" class="nfBtn ico" aria-label="更多">' + IC.more + '</button>' +
      '<button type="button" id="nfNew" class="nfBtn pri">' + IC.plus + '<span>新筆記本</span></button></header>' +
      '<div class="nfBody"><nav id="nfFolders" aria-label="資料夾"></nav><main><div id="nfHead"></div><div id="nfList"></div></main></div>' +
      '<input id="nfFile" type="file" accept="application/pdf,image/*" multiple hidden><input id="nfBak" type="file" accept="application/json,.json" hidden><div id="nfDlg"></div><div id="nfToast" role="status"></div>';
    document.body.appendChild(el);
    $('nfHome').onclick = function () { NT.go('home'); };
    $('nfSplit').onclick = function () { hide(); NT.go(NT.mode() === 'split' ? 'notes' : 'split'); };
    $('nfMore').onclick = function () { pageMenu(); };
    $('nfAI').onclick = organize;
    $('nfFile').onchange = async function () {
      var fs = Array.from(this.files || []); this.value = ''; if (!fs.length || !window.__hnqImportFiles) return;
      var s = st(), subj = s && s.index.subjects.find(function (x) { return x.id === sel; });
      try { await window.__hnqImportFiles(fs, { kind: 'new', subjectId: subj ? subj.id : null }); hide(); } catch (e) { toast('匯入失敗'); }
    };
    $('nfBak').onchange = function () { var f = this.files && this.files[0]; this.value = ''; if (f) restore(f); };
    $('nfNew').onclick = async function () {
      var s = st(); var subj = s && s.index.subjects.find(function (x) { return x.id === sel; });
      var d = new Date(); var title = (subj ? subj.name + ' ' : '') + (d.getMonth() + 1) + '/' + d.getDate() + ' 筆記';
      try { var id = await window.__hnqNewNb({ title: title, subjectId: subj ? subj.id : null }); if (id && st().currentId !== id) await window.__hnqOpen(id); hide(); } catch (e) {}
    };
    el.querySelector('.nfSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-m]'); if (!b || b.dataset.m === mode()) return;
      try { window.__nqSetMode && window.__nqSetMode(b.dataset.m, true); } catch (er) {}
      sel = 'all'; draw(); setTimeout(draw, 500); setTimeout(draw, 1500);
    });
    $('nfFolders').addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (!b) return; sel = b.dataset.f; draw(); });
    $('nfList').addEventListener('click', async function (e) {
      var m = e.target.closest('[data-menu]'); if (m) { e.stopPropagation(); fileMenu(m.dataset.menu); return; }
      var rs = e.target.closest('[data-restore]'); if (rs) { patch(rs.dataset.restore, { trashedAt: null }); toast('已還原'); schedule(); return; }
      var r = e.target.closest('[data-id]'); if (!r || sel === 'trash') return;
      r.classList.add('go');
      try { if (st().currentId !== r.dataset.id) await window.__hnqOpen(r.dataset.id); } catch (er) {}
      hide();
    });
    return el;
  };

  var draw = function () {
    if (!shown) return;
    var s = st(), el = page();
    el.querySelectorAll('.nfSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === mode()); });
    el.querySelector('.nfSeg').classList.toggle('q', mode() === 'quiz');
    $('nfSplit').classList.toggle('on', NT.mode() === 'split');
    $('nfTitle').textContent = mode() === 'quiz' ? '出題' : '筆記';
    if (!s || !s.ready || !s.index) { $('nfFolders').innerHTML = ''; $('nfHead').textContent = '載入中…'; $('nfList').innerHTML = ''; return; }
    var all = s.index.notebooks, nbs = all.filter(function (n) { return !n.trashedAt; }), trash = all.filter(function (n) { return n.trashedAt; });
    var subs = s.index.subjects || [];
    var inF = function (n, id) { return id === 'all' ? true : id === 'none' ? !n.subjectId : n.subjectId === id; };
    var count = function (id) { return id === 'trash' ? trash.length : nbs.filter(function (n) { return inF(n, id); }).length; };
    if (sel === 'trash' && !trash.length) sel = 'all';
    if (sel !== 'all' && sel !== 'none' && sel !== 'trash' && !subs.some(function (x) { return x.id === sel; })) sel = 'all';
    var F = [{ id: 'all', name: '全部', color: '' }].concat(subs.map(function (x) { return { id: x.id, name: x.name, color: x.color || '' }; }));
    if (count('none') && subs.length) F.push({ id: 'none', name: '未分類', color: '' });
    if (trash.length) F.push({ id: 'trash', name: '垃圾桶', color: '', trash: true });
    $('nfFolders').innerHTML = F.map(function (f) {
      return '<button type="button" data-f="' + esc(f.id) + '" class="' + (f.id === sel ? 'on' : '') + (f.trash ? ' tr' : '') + '"' + (f.color ? ' style="--c:' + esc(f.color) + '"' : '') + '><i>' + (f.trash ? IC.trash : IC.folder) + '</i><span>' + esc(f.name) + '</span><em>' + count(f.id) + '</em></button>';
    }).join('') + '<div id="nfSel"></div>';
    /* 選中資料夾的底色：從上一個位置滑到新的位置 */
    (function () {
      var on = $('nfFolders').querySelector('button.on'), hl = $('nfSel'); if (!hl) return;
      if (!on) { hl.style.opacity = 0; return; }
      var y = on.offsetTop;
      /* 每次重畫這個底色都是新的元素：先不帶動畫放在上一次的位置（沒有上一次就直接放在定位），位置有變才滑過去。
         否則資料一更新它就從最上面彈回來，看起來像「全部」一直在抖。 */
      hl.style.transition = 'none'; hl.style.transform = 'translateY(' + (selY != null ? selY : y) + 'px)'; void hl.offsetWidth; hl.style.transition = '';
      hl.style.transform = 'translateY(' + y + 'px)'; selY = y;
    })();
    var isT = sel === 'trash';
    var list = (isT ? trash : nbs.filter(function (n) { return inF(n, sel); }))
      .sort(function (a, b) { return String(b.updatedAt && b.updatedAt.toISOString ? b.updatedAt.toISOString() : b.updatedAt || '').localeCompare(String(a.updatedAt && a.updatedAt.toISOString ? a.updatedAt.toISOString() : a.updatedAt || '')); });
    var cur = F.find(function (f) { return f.id === sel; });
    $('nfHead').innerHTML = '<b>' + esc(cur ? cur.name : '全部') + '</b><span>' + list.length + ' 個檔案' + (isT ? '・30 天後自動清除' : '') + '</span>';
    var sub = function (id) { var x = subs.find(function (y) { return y.id === id; }); return x ? x.name : ''; };
    var col = function (id) { var x = subs.find(function (y) { return y.id === id; }); return x && x.color ? x.color : ''; };
    /* 換資料夾／換筆記・出題時，前幾列依序滑入；一般的資料更新不重播 */
    var key = mode() + '|' + sel, fresh = key !== lastKey; lastKey = key;
    var L = $('nfList'); L.classList.remove('sw');
    if (fresh) { void L.offsetWidth; L.classList.add('sw'); L.scrollTop = 0; }
    L.innerHTML = list.length ? list.map(function (n, i) {
      return '<div class="nfItem' + (n.id === s.currentId && !isT ? ' cur' : '') + '" role="button" tabindex="0" style="' + (i < 14 ? '--i:' + i + ';' : '') + (col(n.subjectId) ? '--c:' + esc(col(n.subjectId)) : '') + '" data-id="' + esc(n.id) + '"><i>' + IC.doc + '</i><b>' + esc(n.title || '未命名') + '</b>' +
        '<span>' + (sel === 'all' && n.subjectId ? esc(sub(n.subjectId)) + '・' : '') + (n.pageCount || 1) + ' 頁・' + ago(n.updatedAt) + '</span>' +
        (isT ? '<button type="button" class="nfMini" data-restore="' + esc(n.id) + '">還原</button>' : '<button type="button" class="nfMini ico" aria-label="管理這個檔案" data-menu="' + esc(n.id) + '">' + IC.more + '</button>') + '</div>';
    }).join('') : '<p>這裡還沒有檔案。按右上角「新筆記本」開始，或在學習模式請家教出題。</p>';
  };
  var schedule = function () { if (!shown || drawT) return; drawT = setTimeout(function () { drawT = 0; draw(); }, 80); };

  var outT = 0;
  var closeOld = function () { try { var l = lib(), s = st(); if (l && s && s.open) l.set(Object.assign({}, s, { open: false })); } catch (e) {} };
  var show = function () {
    if (shown) return; shown = true; page();
    closeOld();
    clearTimeout(outT); document.documentElement.classList.remove('nt-files-out', 'nt-files-hold');
    document.documentElement.classList.add('nt-files');
    lastKey = '';
    draw();
    tellShown();
  };
  /* 告訴外殼檔案頁已經畫好（外殼第一次進筆記時用一張純色遮罩蓋住載入過程，收到才掀開） */
  var tellShown = function () {
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      try { window.NativeMode && window.NativeMode.filesShown && window.NativeMode.filesShown(); } catch (e) {}
    }); });
  };
  /* 離開：底下的編輯頁先恢復顯示，檔案頁在上面淡出（不是硬切） */
  var hide = function () {
    if (!shown) return; shown = false;
    /* 先讓編輯頁在檔案頁底下畫好（這一下最花時間，被蓋著看不到），畫好後檔案頁才淡出 */
    var h = document.documentElement; h.classList.remove('nt-files', 'nt-org'); h.classList.add('nt-files-hold');
    clearTimeout(outT);
    var go = function () { if (shown) return; h.classList.remove('nt-files-hold'); h.classList.add('nt-files-out'); outT = setTimeout(function () { h.classList.remove('nt-files-out'); }, 240); };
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
