/* Note Things：內建資料（只有個人版在簽章前放進 APK 的 assets/notes/seed/，公開的 repo 裡沒有）。
   seed/index.json：{ v: 版本, blobs: { 圖片編號: { f: 檔名, t: 類型 } }, backups: [檔名…] }
   1. 講義圖片：筆記頁面只記圖片編號（asset:編號）。這台平板的儲存裡找不到時，改從 APK 內建的檔案拿，
      所以之前匯入、底圖是空的那些筆記本不用重新匯入就會好，筆記本身完全不動。
   2. 筆記本：平板上沒有的才補進來（比對標題＋頁數），已經有的不重複、不覆蓋。
   3. 內建的講義檔案會複製進平板自己的儲存，之後的版本不帶 seed 也看得到。 */
(function () {
  var prev = window.fetch.bind(window), idxP = null;
  var index = function () { return idxP || (idxP = prev('seed/index.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })); };
  window.__ntSeedIndex = index;
  window.fetch = function (input, init) {
    var id = null;
    try {
      var u = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
      if (u) { var p = u.indexOf(location.origin) === 0 ? u.slice(location.origin.length) : u; if (p.indexOf('/_blob/') === 0) id = decodeURIComponent(p.slice(7).split(/[?#]/)[0]); }
    } catch (e) {}
    if (!id) return prev(input, init);
    return prev(input, init).then(function (r) {
      if (r.status !== 404) return r;
      return index().then(function (ix) {
        var e = ix && ix.blobs && ix.blobs[id]; if (!e) return r;
        return prev('seed/blob/' + e.f).then(function (x) {
          if (!x.ok) return r;
          return x.blob().then(function (b) { return new Response(b.slice(0, b.size, e.t), { status: 200, headers: { 'Content-Type': e.t } }); });
        }, function () { return r; });
      });
    });
  };
  /* 2. 補筆記本：目前這個筆記庫（筆記／出題各一份）準備好之後做一次。 */
  var busy = false, done = {};
  var flag = function (ix, lk) { return 'nt_seed:' + ix.v + ':' + lk; };
  var tryImport = function () {
    if (busy || !window.__hnqLib || !window.__hnqLibApi || !window.__ntImportBackup) return;
    var st = window.__hnqLib().get(), lk = window.__hnqLibApi.key();
    if (!st || !st.ready || st.status === 'loading' || !lk || done[lk]) return;
    busy = true;
    index().then(function (ix) {
      var b = ix && (ix.backups || []).filter(function (x) { return x.lib === lk; })[0];
      if (!b || localStorage.getItem(flag(ix, lk))) { done[lk] = 1; return; }
      return prev('seed/' + b.f).then(function (r) { return r.ok ? r.json() : null; }).then(function (o) {
        if (!o || window.__hnqLibApi.key() !== lk) return;
        var have = window.__hnqLib().get().index.notebooks, ids = {}, same = {};
        have.forEach(function (n) { ids[n.id] = 1; same[n.title + '\u0001' + n.pageCount] = 1; });
        var add = (o.notebooks || []).filter(function (nb) {
          var m = nb && nb.meta; if (!m || m.trashedAt) return false;
          return !ids[m.id] && !same[m.title + '\u0001' + ((nb.pages || []).length)];
        });
        var fin = function () { localStorage.setItem(flag(ix, lk), String(add.length)); done[lk] = 1; };
        if (!add.length) { fin(); return; }
        o.notebooks = add; delete o.extras; delete o.images;
        return window.__ntImportBackup(new Blob([JSON.stringify(o)], { type: 'application/json' })).then(fin);
      });
    }).catch(function (e) { console.warn('seed import failed', e); }).then(function () { busy = false; });
  };
  var hook = function () {
    var l = window.__hnqLib && window.__hnqLib();
    if (!l || !l.subscribe) { setTimeout(hook, 500); return; }
    l.subscribe(tryImport); tryImport();
  };
  setTimeout(hook, 800);
  /* 3. 把內建的講義檔案複製進這台平板自己的儲存（和匯入的講義放同一個地方、沿用原本的編號），
        複製完之後就不再需要 APK 裡的這份，之後的版本可以不帶。已經有的不覆蓋。 */
  var say = function (t, ms) {
    var d = document.createElement('div'); d.textContent = t;
    d.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483600;background:#2c2c2e;color:#fff;font:14px/1.4 system-ui,sans-serif;padding:10px 16px;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.3);pointer-events:none;max-width:86vw';
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 6000);
  };
  var openDb = function () { return new Promise(function (res, rej) {
    var r = indexedDB.open('nqp-store', 1);
    r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs'); if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs'); };
    r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
  }); };
  var req = function (r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); };
  /* 狀態：內建講義共幾個、平板儲存裡已有幾個；canCopy＝這一版 APK 有沒有帶講義檔案 */
  var missing = function (ix, db) { return req(db.transaction('blobs', 'readonly').objectStore('blobs').getAllKeys()).then(function (have) {
    var has = {}; have.forEach(function (k) { has[k] = 1; }); return Object.keys(ix.blobs).filter(function (i) { return !has[i]; }); }); };
  var canCopy = function (ix) { var ids = Object.keys(ix.blobs); if (!ids.length) return Promise.resolve(false);
    return prev('seed/blob/' + ix.blobs[ids[0]].f, { method: 'HEAD' }).then(function (r) { return r.ok; }, function () { return false; }); };
  var copying = null;
  var keep = function () {
    if (copying) return copying;
    copying = index().then(function (ix) {
      if (!ix || !ix.blobs) return;
      return openDb().then(function (db) {
        return missing(ix, db).then(function (ids) {
          if (!ids.length) return;
          var want = ids.length, n = 0, fail = 0;
          var step = function () {
            if (!ids.length) return;
            var id = ids.shift(), e = ix.blobs[id];
            return prev('seed/blob/' + e.f).then(function (x) { if (!x.ok) throw new Error('missing'); return x.blob(); }).then(function (b) {
              b = b.slice(0, b.size, e.t);
              return req(db.transaction('blobs', 'readwrite').objectStore('blobs').put({ blob: b, type: e.t, name: '', size: b.size, at: Date.now() }, id));
            }).then(function () { n++; }, function () { fail++; }).then(step);
          };
          return Promise.resolve(step()).then(function () {
            if (n) say('講義已存進這台平板（' + n + ' 個檔案）');
            if (fail) say('有 ' + fail + '／' + want + ' 個講義檔案還沒存進平板：這一版沒有帶講義，請先安裝有帶講義的版本', 15000);
          });
        });
      });
    }).catch(function (e) { console.warn('seed keep failed', e); }).then(function () { copying = null; });
    return copying;
  };
  window.__ntSeedStatus = function () {
    return index().then(function (ix) {
      if (!ix || !ix.blobs) return null;
      var total = Object.keys(ix.blobs).length;
      return openDb().then(function (db) { return missing(ix, db); }).then(function (ids) {
        if (!ids.length) return { total: total, have: total, canCopy: true };
        return canCopy(ix).then(function (c) { if (c) keep(); return { total: total, have: total - ids.length, canCopy: c }; });
      });
    }).catch(function () { return null; });
  };
  setTimeout(keep, 4000);
})();
