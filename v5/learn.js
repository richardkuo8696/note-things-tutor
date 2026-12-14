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

/* 外框傳來的整個 App 配色：學習畫面跟著換（深色系用 ntd、淺色系用 ntl 的畫板顏色，再換底色與面板） */
window.__v5Pal = function (P) {
  var b = document.body; if (!b) return;
  b.dataset.theme = P.dark ? 'ntd' : 'ntl';
  var r = document.documentElement.style, set = function (k, v) { r.setProperty(k, v); };
  set('--v5bg', P.bg); set('--v5s1', P.s1); set('--v5s2', P.s2); set('--v5ink', P.ink); set('--v5mut', P.mut);
  set('--v5hair', P.hair); set('--v5g1', P.g1); set('--v5g2', P.g2); set('--v5on', P.on); set('--v5sh', P.sh);
  var V = { '--bg': P.bg, '--pane': P.s1, '--surf': P.s1, '--railbg': P.s1, '--ctl-bg': P.s1, '--ctl-bg-h': P.s2, '--ink': P.ink, '--c-ink': P.ink, '--mut': P.mut, '--line': P.hair,
    '--accent': P.g2, '--accent-ai': P.g2, '--on-accent': P.on };
  for (var k in V) b.style.setProperty(k, V[k]);
};
(function () { var go = function () { try { var P = parent.__v5PalNow && parent.__v5PalNow(); if (P) window.__v5Pal(P); } catch (e) {} }; if (document.body) go(); else addEventListener('DOMContentLoaded', go); })();
