/* 省效能測試版（12/16 Richard：UI 最有效能、最省記憶體顯卡）：計時器管理。
   1. 0.25～1.2 秒的輪詢不再各自叫醒 CPU：併進三個共用節拍（0.25、0.5、1 秒），清掉之後節拍自己停。
   2. 這一頁沒在畫面上（App 切到背景，或外殼把這半邊收起來）而且沒在上課、AI 沒在回答時，5 秒以內的輪詢先不跑；
      回到畫面時每個被跳過的立刻補跑一次。剛開頁的 20 秒不跳（啟動時的接線程式要跑完）。
   0.25 秒以下（念稿、動畫同步）和 5 秒以上（連線保持、備份）原封不動。 */
(function () {
  if (window.__ntTG) return; window.__ntTG = 1;
  if (/[?&]nl=1/.test(location.search)) window.__ntNoLanding = 1;
  var W = window, SI = W.setInterval, CI = W.clearInterval, CT = W.clearTimeout, T0 = Date.now();
  var J = {}, B = {}, nid = 0x3ff00000, st = W.__ntTGstat = { ticks: 0, runs: 0, skips: 0 };
  function busy() {
    try { if (W.__qlive) { var L = W.__qlive(); if (L && (L.want || L.live)) return true; } } catch (e) {}
    try { var c = document.body && document.body.classList; if (c && c.contains('ai')) return true; } catch (e) {}
    return false;
  }
  function off() {
    if (Date.now() - T0 < 20000) return false;
    var h = document.hidden;
    if (!h) { try { h = !!(W.frameElement && W.frameElement.__ntOff); } catch (e) {} }
    return h && !busy();
  }
  W.__ntIsOff = off;
  function run(j) { st.runs++; try { j.f.apply(W, j.a); } catch (e) { setTimeout(function () { throw e; }); } }
  function tick(b) {
    st.ticks++; var o = null, k, n = 0;
    for (k in J) { var j = J[k]; if (j.b !== b) continue; n++;
      if (o === null) o = off();
      if (o) { j.miss = 1; st.skips++; continue; }
      run(j); }
    if (!n && B[b]) { CI.call(W, B[b]); delete B[b]; }
  }
  function bucketOf(p) { return p < 250 || p >= 1200 ? 0 : p < 300 ? 250 : p < 600 ? 500 : 1000; }
  W.setInterval = function (f, p) {
    p = +p || 0;
    if (typeof f !== 'function' || p < 250 || p >= 5000) return SI.apply(W, arguments);
    var a = Array.prototype.slice.call(arguments, 2), id = ++nid, b = bucketOf(p);
    var j = J[id] = { f: f, a: a, p: p, b: b };
    if (b) { if (!B[b]) B[b] = SI.call(W, function () { tick(b); }, b); }
    else j.h = SI.call(W, function () { if (off()) { j.miss = 1; st.skips++; return; } run(j); }, p);
    return id;
  };
  function clr(id) { var j = J[id]; if (!j) return false; delete J[id]; if (j.h) CI.call(W, j.h); return true; }
  W.clearInterval = function (id) { if (!clr(id)) return CI.apply(W, arguments); };
  W.clearTimeout = function (id) { if (!clr(id)) return CT.apply(W, arguments); };
  W.__ntWake = function () { for (var k in J) { var j = J[k]; if (j && j.miss) { j.miss = 0; run(j); } } };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(W.__ntWake, 0); });
})();
