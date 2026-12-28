/* 開啟畫面（Richard 12/21：手機一點進去會卡、先看到沒排好的畫面）
   根因：手機首頁是好幾支程式接力排出來的（引擎 → 手機版面 v15m → 助理首頁、＋鍵 → ux／ui2／mobile 外觀），
   每一支都在上一支之後才改畫面，所以開啟的頭 2 秒會依序露出：白底、金色大圓（語音鍵還沒套手機樣式）、灰色側欄滑走、
   「輸入問題」舊輸入列、標題閃兩次、右上角按鈕跳位。
   修法：一開始就用主題底色蓋住，等版面排好（主要按鈕位置連續 3 次量都一樣）才一次淡入；最多等 4.5 秒，
   登入畫面一出現就立刻顯示。localStorage nt_boot=0 可關掉。 */
(function () {
  try {
    if (localStorage.getItem('nt_boot') === '0') return;
    var d = document.documentElement, dark = null;
    try { if (window.NativeMode && NativeMode.themeNow) dark = NativeMode.themeNow() !== 'light'; } catch (e) {}
    if (dark === null) { var v = localStorage.getItem('nt_theme'); dark = v ? v !== 'light' : matchMedia('(prefers-color-scheme: dark)').matches; }
    var bg = dark ? '#1e1e20' : '#ffffff';
    /* 在 App 外框裡用外框現在的底色，重載學習頁時才不會閃一下黑或白 */
    try { var P = parent !== window && parent.__v5PalNow && parent.__v5PalNow(); if (P && P.bg) bg = P.bg; } catch (e) {}
    d.classList.add('ntBoot');
    var st = document.createElement('style');
    st.id = 'ntBootCss';
    st.textContent = 'html.ntBoot{background:' + bg + '!important}html.ntBoot body{opacity:0!important;pointer-events:none!important}' +
      'html.ntBoot.ntBootOut body{opacity:1!important;transition:opacity .34s cubic-bezier(.22,1,.36,1)!important}';
    (document.head || d).appendChild(st);
    var t0 = performance.now(), last = '', same = 0, done = false;
    var KEYS = ['#vbtn', '#agPlus', '#idle', '#rail', '#v15kb', '#dock', '#v15depth', '#qTog', '#ntq'];
    var sig = function () {
      return KEYS.map(function (k) {
        var e = document.querySelector(k); if (!e) return '-';
        var r = e.getBoundingClientRect(), c = getComputedStyle(e);
        /* 看不見的（首頁把用量圈等收起來）之後再移位也沒人看到，不要為它多等（12/22 量：用量圈晚 0.7 秒才就位，整頁陪它等） */
        if (+c.opacity < .02) return '0';
        return Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width) + ',' + Math.round(r.height) + c.opacity.slice(0, 3);
      }).join('|');
    };
    var reveal = function () {
      if (done) return; done = true;
      d.classList.add('ntBootOut');
      setTimeout(function () { d.classList.remove('ntBoot', 'ntBootOut'); }, 400);
    };
    var tick = function () {
      if (done) return;
      var b = document.body, el = performance.now() - t0;
      if (el > 4500) return reveal();
      var g = document.getElementById('ntGate');
      if (g && getComputedStyle(g).display !== 'none') return reveal();
      var ready = b && document.readyState !== 'loading' && (b.classList.contains('ui2') || localStorage.getItem('nt_dev_ui2') === '0' || el > 3000);
      if (ready && b.classList.contains('v15m') && !document.getElementById('agPlus') && el < 3500) ready = false;
      if (ready) {
        var s = sig();
        if (s === last) { if (++same >= 2) return reveal(); } else { same = 0; last = s; }
      }
      setTimeout(tick, ready ? 80 : 100);
    };
    setTimeout(tick, 100);
  } catch (e) {
    try { document.documentElement.classList.remove('ntBoot'); } catch (_) {}
  }
})();
