/* Note Things：筆記模式的「檔案頁」。
   進入筆記模式先看到這一頁：左邊資料夾（科目），右邊檔案清單，點一下才打開筆記本。
   為什麼另做一頁：原本的筆記庫會一次畫出所有筆記本的縮圖（幾十張 canvas），又蓋在還在運作的編輯頁上面，平板上很卡。
   這一頁只有文字列，顯示時把底下的編輯頁整個隱藏（不重畫）。匯入、備份、垃圾桶等進階功能仍在原本的筆記庫（「更多」）。 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var lib = function () { return window.__hnqLib && window.__hnqLib(); };
  var st = function () { var l = lib(); return l && l.get ? l.get() : null; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sel = 'all', shown = false, bypass = false, unsub = null, drawT = 0;
  var mode = function () { try { return (window.__nqMode && window.__nqMode()) === 'quiz' ? 'quiz' : 'note'; } catch (e) { return 'note'; } };
  var ago = function (iso) {
    var t = Date.parse(iso || ''); if (!t) return '';
    var d = (Date.now() - t) / 1000;
    if (d < 90) return '剛剛'; if (d < 3600) return Math.round(d / 60) + ' 分鐘前'; if (d < 86400) return Math.round(d / 3600) + ' 小時前';
    if (d < 86400 * 7) return Math.round(d / 86400) + ' 天前';
    var D = new Date(t); return (D.getMonth() + 1) + '/' + D.getDate();
  };
  var IC = {
    home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/></svg>',
    folder: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    doc: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    split: '@@ICON_SPLIT@@'
  };

  var page = function () {
    var el = $('ntFiles'); if (el) return el;
    el = document.createElement('div'); el.id = 'ntFiles';
    el.innerHTML =
      '<div class="nfAura a"></div><div class="nfAura b"></div>' +
      '<header><button type="button" id="nfHome" class="nfBtn">' + IC.home + '<span>主畫面</span></button><h1 id="nfTitle">筆記</h1>' +
      '<div class="nfSeg" role="tablist"><button type="button" data-m="note">筆記</button><button type="button" data-m="quiz">出題</button></div>' +
      '<span class="nfGrow"></span>' +
      '<button type="button" id="nfSplit" class="nfBtn" title="一半教學、一半手寫">' + IC.split + '<span>並排學習</span></button>' +
      '<button type="button" id="nfMore" class="nfBtn">更多</button>' +
      '<button type="button" id="nfNew" class="nfBtn pri">' + IC.plus + '<span>新筆記本</span></button></header>' +
      '<div class="nfBody"><nav id="nfFolders" aria-label="資料夾"></nav><main><div id="nfHead"></div><div id="nfList"></div></main></div>';
    document.body.appendChild(el);
    $('nfHome').onclick = function () { NT.go('home'); };
    $('nfSplit').onclick = function () { hide(); NT.go(NT.mode() === 'split' ? 'notes' : 'split'); };
    $('nfMore').onclick = function () { openOriginal(); };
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
      var r = e.target.closest('button[data-id]'); if (!r) return;
      r.classList.add('go');
      try { if (st().currentId !== r.dataset.id) await window.__hnqOpen(r.dataset.id); } catch (er) {}
      hide();
    });
    return el;
  };

  var lastKey = '', selY = null;
  var draw = function () {
    if (!shown) return;
    var s = st(), el = page();
    el.querySelectorAll('.nfSeg button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === mode()); });
    el.querySelector('.nfSeg').classList.toggle('q', mode() === 'quiz');
    $('nfSplit').classList.toggle('on', NT.mode() === 'split');
    if (!s || !s.ready || !s.index) { $('nfFolders').innerHTML = ''; $('nfHead').textContent = '載入中…'; $('nfList').innerHTML = ''; return; }
    var nbs = s.index.notebooks.filter(function (n) { return !n.trashedAt; });
    var subs = s.index.subjects || [];
    var count = function (id) { return nbs.filter(function (n) { return id === 'all' ? true : id === 'none' ? !n.subjectId : n.subjectId === id; }).length; };
    if (sel !== 'all' && sel !== 'none' && !subs.some(function (x) { return x.id === sel; })) sel = 'all';
    var F = [{ id: 'all', name: '全部', color: '' }].concat(subs.map(function (x) { return { id: x.id, name: x.name, color: x.color || '' }; }));
    if (count('none') && subs.length) F.push({ id: 'none', name: '未分類', color: '' });
    $('nfFolders').innerHTML = F.map(function (f) {
      return '<button type="button" data-f="' + esc(f.id) + '" class="' + (f.id === sel ? 'on' : '') + '"' + (f.color ? ' style="--c:' + esc(f.color) + '"' : '') + '><i>' + IC.folder + '</i><span>' + esc(f.name) + '</span><em>' + count(f.id) + '</em></button>';
    }).join('') + '<div id="nfSel"></div>';
    /* 選中資料夾的亮片：從上一個位置滑到新的位置 */
    (function () {
      var on = $('nfFolders').querySelector('button.on'), hl = $('nfSel'); if (!hl) return;
      if (!on) { hl.style.opacity = 0; return; }
      var y = on.offsetTop;
      if (selY != null && selY !== y) { hl.style.transition = 'none'; hl.style.transform = 'translateY(' + selY + 'px)'; void hl.offsetWidth; hl.style.transition = ''; }
      hl.style.transform = 'translateY(' + y + 'px)'; selY = y;
    })();
    var list = nbs.filter(function (n) { return sel === 'all' ? true : sel === 'none' ? !n.subjectId : n.subjectId === sel; })
      .sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
    var cur = F.find(function (f) { return f.id === sel; });
    $('nfTitle').textContent = mode() === 'quiz' ? '出題' : '筆記';
    $('nfHead').innerHTML = '<b>' + esc(cur ? cur.name : '全部') + '</b><span>' + list.length + ' 個檔案</span>';
    var col = function (id) { var x = subs.find(function (y) { return y.id === id; }); return x && x.color ? x.color : ''; };
    var sub = function (id) { var x = subs.find(function (y) { return y.id === id; }); return x ? x.name : ''; };
    /* 換資料夾／換筆記・出題時，前幾列依序滑入；一般的資料更新不重播 */
    var key = mode() + '|' + sel, fresh = key !== lastKey; lastKey = key;
    var L = $('nfList'); L.classList.remove('sw'); $('nfFolders').classList.toggle('sw', fresh);
    if (fresh) { void L.offsetWidth; L.classList.add('sw'); L.scrollTop = 0; }
    $('nfList').innerHTML = list.length ? list.map(function (n, i) {
      return '<button type="button" style="' + (i < 14 ? '--i:' + i + ';' : '') + (col(n.subjectId) ? '--c:' + esc(col(n.subjectId)) : '') + '" data-id="' + esc(n.id) + '" class="' + (n.id === s.currentId ? 'cur' : '') + '"><i>' + IC.doc + '</i><b>' + esc(n.title || '未命名') + '</b>' +
        '<span>' + (sel === 'all' && n.subjectId ? esc(sub(n.subjectId)) + '・' : '') + (n.pageCount || 1) + ' 頁・' + ago(n.updatedAt) + '</span></button>';
    }).join('') : '<p>這裡還沒有檔案。按右上角「新筆記本」開始，或在學習模式請家教出題。</p>';
  };
  var schedule = function () { if (!shown || drawT) return; drawT = setTimeout(function () { drawT = 0; draw(); }, 80); };

  var show = function () {
    if (shown) return; shown = true; page();
    /* 關掉原本的筆記庫（如果開著），底下的編輯頁整個隱藏不重畫 */
    try { var l = lib(); if (l && st() && st().open) l.set(Object.assign({}, l.get(), { open: false })); } catch (e) {}
    clearTimeout(outT); document.documentElement.classList.remove('nt-files-out', 'nt-files-hold');
    document.documentElement.classList.add('nt-files');
    lastKey = '';
    if (!unsub && lib() && lib().subscribe) unsub = lib().subscribe(schedule);
    draw();
  };
  /* 離開：底下的編輯頁先恢復顯示，檔案頁在上面淡出（不是硬切） */
  var outT = 0;
  var hide = function () {
    if (!shown) return; shown = false;
    /* 先讓編輯頁在檔案頁底下畫好（這一下最花時間，被蓋著看不到），畫好後檔案頁才淡出 */
    var h = document.documentElement; h.classList.remove('nt-files'); h.classList.add('nt-files-hold');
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
  var openOriginal = function () {
    hide(); bypass = true;
    var b = document.querySelector('nav[aria-label="工具列"] button[aria-label="筆記庫"]');
    if (b) b.click(); else { try { lib().set(Object.assign({}, lib().get(), { open: true })); } catch (e) {} }
    setTimeout(function () { bypass = false; }, 300);
  };

  /* 工具列的「筆記庫」鍵改成打開這個輕量檔案頁 */
  document.addEventListener('click', function (e) {
    if (bypass || !e.isTrusted) return;
    var b = e.target.closest && e.target.closest('nav[aria-label="工具列"] button[aria-label="筆記庫"]');
    if (!b) return; e.preventDefault(); e.stopPropagation(); show();
  }, true);

  window.__ntFiles = { show: show, hide: hide, shown: function () { return shown; } };
  /* 外殼從主畫面進入筆記模式時呼叫 */
  window.__ntEnter = function () { show(); };
  document.addEventListener('nt-mode', function () { if (shown) draw(); });
  /* App 啟動直接進筆記模式時，也先顯示檔案頁（等筆記庫資料就緒） */
  var boot = function (n) {
    if (window.__ntNoLanding) return;
    var s = st(); if (s && s.ready) { var m = NT.mode(); if (m === 'notes' || m === 'home' || !m) show(); return; }
    if (n < 80) setTimeout(function () { boot(n + 1); }, 150);
  };
  if (window.NT && NT.inApp()) boot(0);
})();
