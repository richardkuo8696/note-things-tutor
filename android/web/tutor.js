/* Note Things：學習（語音家教）這一邊。切換鍵、把題組直接送進筆記、接收手寫作答。 */
(function () {
  window.__ntApk = 1;
  try { var a = localStorage.getItem('nqp:key'), b = localStorage.getItem('ntut_claude_key');
    if (a && !b) localStorage.setItem('ntut_claude_key', a); else if (b && !a) localStorage.setItem('nqp:key', b); } catch (e) {}

  var IC = { home: '@@ICON_HOME@@', notes: '@@ICON_NOTES@@', split: '@@ICON_SPLIT@@', agent: '@@ICON_AGENT@@' };
  var btn = function (id, icon, label, fn) {
    var el = document.createElement('button'); el.id = id; el.type = 'button'; el.title = label;
    el.innerHTML = '<span class="ic">' + icon + '</span><span class="nm">' + label + '</span>';
    el.addEventListener('click', function (e) { e.stopPropagation(); fn(el); });
    return el;
  };
  var place = function () {
    var rail = document.getElementById('rail'); if (!rail || document.getElementById('ntGoNotes')) return;
    var first = rail.firstChild;
    rail.insertBefore(btn('ntGoNotes', IC.home, '主畫面', function () { NT.go('home'); }), first);
    rail.insertBefore(btn('ntGoSplit', IC.split, '並排手寫', function () { NT.go(NT.mode() === 'split' ? 'tutor' : 'split'); }), first);
    rail.insertBefore(btn('ntAgentBtn', IC.agent, '交辦 Claude', function () { window.NTAgent && NTAgent.openPanel(); }), first);
    paint();
  };
  var paint = function () {
    var s = document.getElementById('ntGoSplit'); if (s) s.classList.toggle('on', NT.mode() === 'split');
    document.body.classList.toggle('nt-split', NT.mode() === 'split');
  };
  document.addEventListener('nt-mode', function () { paint(); try { dispatchEvent(new Event('resize')); } catch (e) {} });
  var start = function () {
    var rail = document.getElementById('rail'); if (!rail) return; place();
    new MutationObserver(place).observe(rail, { childList: true });
    try { window.NativeMode && window.NativeMode.ready && window.NativeMode.ready('tutor'); } catch (e) {}
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* 題組直接寫進筆記的出題頁（同一個 App，不經雲端中轉）。成功回傳空字串，失敗回傳原因。 */
  window.__ntSend = async function (data) {
    try {
      await NT.call('quiz', data, 45000);
      if (NT.mode() === 'tutor') NT.go('split');
      return '';
    } catch (e) { return String(e && e.message || e); }
  };
  /* 筆記那邊按紙飛機：手寫作答直接送來批改 */
  NT.on('answer', function (j) {
    if (!window.__ntGot) throw new Error('家教還沒準備好');
    Promise.resolve().then(function () { return window.__ntGot(j); }).catch(function () {});
    return true;
  });
  NT.on('ping', function () { return 'tutor'; });
})();
