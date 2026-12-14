/* v5 新版介面：學習這一邊。外框右上角 ⋯ 選單的動作。 */
(function () {
  var click = function (sel) { var e = document.querySelector(sel); if (e) e.click(); return !!e; };
  var railBtn = function (t) { var r = document.getElementById('rail'); if (!r) return null; return [].slice.call(r.querySelectorAll('button')).find(function (b) { return (b.title || '').indexOf(t) === 0; }); };
  window.__v5Act = function (a) {
    var c = document.body.classList;
    if (a === 'subjects') { c.toggle('v5rail'); return; }
    c.remove('v5rail');
    if (a === 'ink') c.toggle('v5ink');
    else if (a === 'quiet') click('#qTog');
    else if (a === 'log') click('#cvBtn');
    else if (a === 'settings') { var b = railBtn('設定'); if (b) b.click(); }
  };
  addEventListener('pointerdown', function (e) { var r = document.getElementById('rail'); if (document.body.classList.contains('v5rail') && r && !r.contains(e.target)) document.body.classList.remove('v5rail'); }, true);
})();
