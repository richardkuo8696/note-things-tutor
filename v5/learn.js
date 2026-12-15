/* v5 新版介面：學習這一邊。外框右上角 ⋯ 選單的動作。 */
(function () {
  var click = function (sel) { var e = document.querySelector(sel); if (e) e.click(); return !!e; };
  var railBtn = function (t) { var r = document.getElementById('rail'); if (!r) return null; return [].slice.call(r.querySelectorAll('button')).find(function (b) { return (b.title || '').indexOf(t) === 0; }); };
  window.__v5Act = function (a) {
    var c = document.body.classList;
    var cvOpen = function () { var b = document.getElementById('cvBtn'); return b && b.getAttribute('aria-expanded') === 'true'; };
    if (a === 'subjects') { if (!c.contains('v5rail') && cvOpen()) click('#cvBtn'); c.toggle('v5rail'); return; }
    c.remove('v5rail');
    if (a === 'ink') { c.toggle('v5ink'); inkMode(c.contains('v5ink')); }
    else if (a === 'quiet') click('#qTog');
    else if (a === 'deep') { if (window.__v15deep) window.__v15deep.toggle(); }
    else if (a === 'mute') { if (window.__v15mute) window.__v15mute(); }
    else if (a === 'log') click('#cvBtn');
    else if (a === 'settings') { var b = railBtn('設定'); if (b) b.click(); }
  };
  /* 手寫工具：筆和橡皮擦是二選一（按筆就是筆、按橡皮擦就是橡皮擦，不用再按一次取消），
     筆色不用選：淺色畫面黑筆、深色畫面白筆，跟著風格自動換 */
  var inkBtn = function (t) { return document.querySelector('#inkBar button[data-t=' + t + ']'); };
  var inkTool = function () { var b = document.querySelector('#inkBar button.act'); return b ? b.dataset.t : ''; };
  function inkMode(on) { var cur = inkTool(); if (on) { if (!cur) { var p = inkBtn('pen'); if (p) p.click(); } } else if (cur) { var b = inkBtn(cur); if (b) { inkOff = true; b.click(); inkOff = false; } } }
  var inkOff = false;
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('#inkBar button'); if (!b) return; var t = b.dataset.t;
    if (!inkOff && (t === 'pen' || t === 'eraser') && inkTool() === t) { e.stopPropagation(); e.preventDefault(); } }, true);
  try { localStorage.removeItem('ntut_inkcol'); } catch (e) {}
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

/* 外框告訴學習頁：左上、右上兩顆膠囊在哪裡（px，學習頁自己的座標），標題、科目欄、對話框照著排 */
window.__v5Geo = function (g) { var r = document.documentElement.style;
  r.setProperty('--v5top', g.top + 'px'); r.setProperty('--v5ph', g.h + 'px'); r.setProperty('--v5side', g.side + 'px');
  r.setProperty('--v5navr', g.navR + 'px'); r.setProperty('--v5toolL', g.toolL + 'px'); r.setProperty('--v5toolB', g.toolB + 'px');
  /* 學習變手機版面時（並排、直拿）：畫板與面板從兩顆膠囊下面開始，不被蓋住 */
  var t = g.toolB + 6; if (window.__pkInsets && window.__v5InsT !== t) { window.__v5InsT = t; try { window.__pkInsets(t, 0, 0, 0, 0); } catch (e) {} } };
