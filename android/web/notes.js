/* Note Things：筆記這一邊。切換鍵、接收家教送來的題組、列出筆記本、交作業直接傳給家教。 */
(function () {
  window.__ntApk = 1;
  try { var a = localStorage.getItem('nqp:key'), b = localStorage.getItem('ntut_claude_key');
    if (a && !b) localStorage.setItem('ntut_claude_key', a); else if (b && !a) localStorage.setItem('nqp:key', b); } catch (e) {}

  /* 筆記庫標題列：「學習」「並排」 */
  var IC_LEARN = '@@ICON_HOME@@', IC_SPLIT = '@@ICON_SPLIT@@';
  var mk = function (id, label, icon, title, mode) {
    var el = document.createElement('button'); el.id = id; el.type = 'button'; el.title = title; el.className = 'ntPill';
    el.innerHTML = icon + '<span>' + label + '</span>';
    el.addEventListener('click', function (e) { e.stopPropagation(); NT.go(mode()); });
    return el;
  };
  var place = function () {
    var row = document.querySelector('header[class*="_head_"] [class*="_titleRow_"]');
    var box = document.getElementById('ntPills');
    if (!row) { if (box) box.remove(); return; }
    if (box && box.parentElement === row) return;
    if (box) box.remove();
    box = document.createElement('div'); box.id = 'ntPills';
    box.appendChild(mk('ntGoLearn', '主畫面', IC_LEARN, '回到主畫面', function () { return 'home'; }));
    box.appendChild(mk('ntGoSplit', '並排學習', IC_SPLIT, '一半教學、一半手寫', function () { return NT.mode() === 'split' ? 'notes' : 'split'; }));
    var h = row.firstElementChild;
    if (h && h.nextSibling) row.insertBefore(box, h.nextSibling); else row.appendChild(box);
    paint();
  };
  var paint = function () { var s = document.getElementById('ntGoSplit'); if (s) s.classList.toggle('on', NT.mode() === 'split'); };
  document.addEventListener('nt-mode', paint);
  var t = 0;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = 0; place(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', place);

  /* 家教（或 Claude 代理人）送來一份題組／重點卡：建立一本新的練習筆記本，出題模式自動打開 */
  NT.on('quiz', function (q) {
    if (!window.__ntIngest) throw new Error('筆記還沒載入完成，請再試一次');
    return window.__ntIngest(q).then(function (r) { try { window.__ntFiles && window.__ntFiles.hide(); } catch (e) {} return r; });
  });
  /* 目前有哪些筆記本（只回標題等基本資料，不含內容） */
  NT.on('files', function () {
    var lib = window.__hnqLib && window.__hnqLib(); var st = lib && lib.get && lib.get(); var nbs = (st && st.index && st.index.notebooks) || [];
    return nbs.filter(function (n) { return !n.trashedAt; }).slice(0, 200).map(function (n) {
      return { id: n.id, title: n.title || '', subject: n.subject || n.folder || '', pages: n.pageCount || n.pages || undefined, updatedAt: n.updatedAt || undefined, current: st.currentId === n.id };
    });
  });
  NT.on('ping', function () { return 'notes'; });

  /* 紙飛機：學習那邊開著就直接傳過去（不經雲端中轉）。回傳 true 表示已直接送達。 */
  window.__ntDirect = async function (canvas, qn) {
    try {
      if (!NT.inApp() || !window.NativeMode.hasTutor || !window.NativeMode.hasTutor()) return false;
      var url = canvas.toDataURL('image/jpeg', 0.8);
      await NT.call('answer', { b64: url.split(',')[1], mime: 'image/jpeg', name: 'answer-q' + qn + '-' + Date.now() + '.jpg' }, 15000);
      return true;
    } catch (e) { return false; }
  };

  /* 並排時學習那邊在播動畫：兩個頁面共用同一條主執行緒，筆記的背景輪詢（會量版面）先等一下，
     每 2.5 秒還是放行一次，不會有東西一直被擋住。外殼呼叫 __ntPeerAnim(1/0)。 */
  var peer = 0, peerPass = 0;
  var peerTick = function () {
    if (!peer) return;
    var n = performance.now();
    window.__nqAnimBusy = Math.max(window.__nqAnimBusy || 0, n + 900);
    if (n - peerPass > 2500) { peerPass = n; window.__nqAnimPass = n + 150; }
    setTimeout(peerTick, 600);
  };
  window.__ntPeerAnim = function (on) {
    var was = peer; peer = on ? 1 : 0;
    if (peer && !was) { peerPass = performance.now(); peerTick(); }
    if (!peer && was) window.__nqAnimBusy = 0;
  };

  /* 準備好就通知外殼：筆記庫資料一就緒就通知（通常比原本固定等 0.8 秒快），最多等 0.8 秒 */
  var said = false;
  var ready = function () { if (said) return; said = true; try { window.NativeMode && window.NativeMode.ready && window.NativeMode.ready('notes'); } catch (e) {} };
  var poll = function (n) { if (said) return; var l = window.__hnqLib && window.__hnqLib(); var s = l && l.get && l.get(); if ((s && s.ready && window.__ntIngest) || n >= 8) ready(); else setTimeout(function () { poll(n + 1); }, 100); };
  if (document.readyState === 'complete') poll(0); else addEventListener('load', function () { poll(0); });
})();
