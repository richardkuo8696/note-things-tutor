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
  document.addEventListener('nt-mode', function () { paint(); try { if (!window.__ntRz) dispatchEvent(new Event('resize')); } catch (e) {} });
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

  /* 並排效能：動畫在播的時候告訴外殼（外殼讓沒在用的筆記那一邊暫時當成一張圖，不用每一格重新合成），
     也讓筆記那邊的背景輪詢先等一下（兩個頁面共用同一條主執行緒）。120Hz 螢幕上並排時動畫畫 60 格就好。 */
  var animOn = false, animT = 0, animLast = 0;
  var tellAnim = function (on) {
    if (on === animOn) return; animOn = on;
    try { window.NativeMode && window.NativeMode.anim && window.NativeMode.anim(on); } catch (e) {}
  };
  var animWatch = function () {
    if (!animOn) { animT = 0; return; }
    if (performance.now() - animLast > 700) { tellAnim(false); animT = 0; return; }
    animT = setTimeout(animWatch, 400);
  };
  var hookKinema = function () {
    var K = window.Kinema; if (!K || !K.Player || K.Player.prototype.__ntHook) return !!(K && K.Player);
    var P = K.Player.prototype, loop = P.loop;
    P.__ntHook = 1;
    P.loop = function (ts) {
      animLast = performance.now();
      if (!animOn && this.playing) { tellAnim(true); if (!animT) animT = setTimeout(animWatch, 400); }
      return loop.call(this, ts);
    };
    return true;
  };
  var splitFx = function () { try { if (window.Kinema) window.Kinema.maxFps = NT.mode() === 'split' ? 60 : 0; } catch (e) {} };
  document.addEventListener('nt-mode', splitFx);
  var tries = 0, hk = setInterval(function () { if (hookKinema() || ++tries > 40) { clearInterval(hk); splitFx(); } }, 500);
})();
