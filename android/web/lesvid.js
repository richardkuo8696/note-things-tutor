/* 檔案管理「上課影片」（12/20 晚 Richard：上課時按「做成影片」做好的精華影片，要能在檔案管理直接看）。
   上課紀錄和精華影片存在學習頁（同一個 App 裡的 MIX A，iframe #fT）的 IndexedDB「mixa_study」，播放器也在那邊
   （mixa/lessons.js 的 __mixLesson）。這裡只列出來：按一下就切到學習頁、打開那堂課的播放器；整理、存成 MP4 也交給它。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = function () { try { var f = parent !== window && parent.document.getElementById('fT'); return f && f.contentWindow; } catch (e) { return null; } };
  var LS = function () { var w = T(); return w && w.__mixLesson; };
  var FA = function () { return window.__ntFilesApi; };
  var svg = function (p, w) { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.9) + '" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var IC = {
    vid: svg('<rect x="3" y="5.5" width="13" height="13" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/>', 1.8),
    play: svg('<path d="M8 5.5v13l10.5-6.5z"/>', 1.8),
    rec: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>', 1.8)
  };
  var items = null, busy = false, lastR = 0, msg = '', host = null, hooked = null;
  var fmtT = function (s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  var day = function (t) { var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  /* 切到學習頁再叫它做事（播放器、整理卡片都在學習頁上） */
  var toLearn = function (f) {
    var w = T(), m = LS(); if (!w || !m) { if (FA()) FA().toast('學習頁還沒準備好，等一下再試'); return; }
    try { var b = parent.document.querySelector('#seg button[data-m="L"]'); if (b) b.click(); } catch (e) {}
    setTimeout(function () { try { f(m); } catch (e) { if (FA()) FA().toast(e.message || String(e)); } }, 260);
  };
  var refresh = function () {
    var m = LS(); if (!m || !m.list) { msg = '學習頁還沒準備好（先打開一次學習頁）'; items = null; redraw(); return; }
    if (busy) return; busy = true; msg = ''; lastR = Date.now();
    var c0 = window.__ntLesVid.count(); m.list().then(function (a) { items = a || []; if (window.__ntLesVid.count() !== c0 && FA() && document.getElementById('nfFolders')) FA().go(FA().sel()); }).catch(function (e) { msg = '讀不到上課紀錄：' + (e.message || e); }).then(function () { busy = false; redraw(); });
  };
  var hook = function () { var w = T(); if (!w || hooked === w) return; hooked = w; try { w.addEventListener('mixvid', function () { items = null; refresh(); }); } catch (e) {} };
  var redraw = function () { if (host && host.list.isConnected && FA() && FA().sel() === 'vid') draw(host.head, host.list); };
  var draw = function (head, list) {
    host = { head: head, list: list }; hook();
    var vids = (items || []).filter(function (x) { return x.hl; }), rest = (items || []).filter(function (x) { return !x.hl; });
    head.innerHTML = '<b>上課影片</b><span>' + (items ? vids.length + ' 部精華影片・' + items.length + ' 堂課' : busy ? '讀取中…' : '') + '</span>';
    var bar = '<div class="hoBar"><button type="button" class="nfBtn" data-v="all">' + IC.rec + '<span>打開上課紀錄</span></button></div>' + (msg ? '<p class="hoMsg">' + esc(msg) + '</p>' : '');
    var row = function (x, i, kind) {
      var t = esc(x.title || x.subj || '上課 ' + day(x.start));
      var sub = (x.subj && x.title ? esc(x.subj) + '・' : '') + day(x.start) + '・' + (kind === 'v' ? '精華 ' + fmtT(x.hl.dur) : x.making ? '整理中…' : '約 ' + x.mins + ' 分鐘・還沒做成影片');
      return '<div class="nfItem lvItem" role="button" tabindex="0" data-lv="' + esc(x.id) + '" data-k="' + kind + '"' + (i < 14 ? ' style="--i:' + i + '"' : '') + '><i>' + (kind === 'v' ? IC.vid : IC.rec) + '</i><b>' + t + '</b><span>' + sub + '</span>' +
        (kind === 'v' ? '<button type="button" class="nfBtn lvB" data-a="mp4">存成 MP4</button><button type="button" class="nfBtn pri lvB" data-a="hl">' + IC.play + '<span>看</span></button>'
          : (x.making ? '' : '<button type="button" class="nfBtn lvB" data-a="make">做成影片</button>') + '<button type="button" class="nfBtn lvB" data-a="raw">重播</button>') + '</div>';
    };
    var body = '';
    if (items) {
      if (!items.length) body = '<div class="hoInfo"><p>還沒有上課紀錄。上課時按右上「做成影片」，就會把這次上課整理成精華影片（用你的聲音重新配音），做好會出現在這裡。</p></div>';
      else {
        body = vids.length ? vids.map(function (x, i) { return row(x, i, 'v'); }).join('') : '<p class="lvNote">還沒有精華影片。上課時按右上「做成影片」，或在下面的課按「做成影片」。</p>';
        if (rest.length) body += '<p class="lvH">其他上課紀錄</p>' + rest.map(function (x, i) { return row(x, vids.length + i, 'r'); }).join('');
      }
    }
    list.innerHTML = bar + body;
    list.onclick = function (e) {
      var b = e.target.closest('[data-v]'); if (b) { toLearn(function (m) { m.open(); }); return; }
      var r = e.target.closest('[data-lv]'); if (!r) return;
      var id = r.dataset.lv, a = e.target.closest('[data-a]'), k = a ? a.dataset.a : (r.dataset.k === 'v' ? 'hl' : 'raw');
      if (k === 'hl' || k === 'raw') toLearn(function (m) { m.open(id, k); });
      else if (k === 'make') toLearn(function (m) { m.make(id); });
      else if (k === 'mp4') toLearn(function (m) { m.exportMp4(id, 'hl'); });
    };
    list.onkeydown = function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-lv]')) { e.preventDefault(); e.target.click(); } };
    if (!busy && (!items && !msg || Date.now() - lastR > 5000)) refresh();
  };
  window.__ntLesVid = { draw: draw, count: function () { return items ? items.filter(function (x) { return x.hl; }).length || '' : ''; }, refresh: refresh };
  /* 開檔案頁時背景先讀一次，左邊的數字才有 */
  setTimeout(function () { if (LS()) refresh(); }, 2500);
})();
