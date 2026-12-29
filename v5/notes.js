/* v5 新版介面：筆記這一邊。檔案頁右上角的「＋」選單（匯入 PDF／圖片、空白筆記本、匯入備份）。 */
(function () {
  var IC = {gear:'@@gear@@', plus:'@@plus@@', doc:'@@doc@@', img:'@@img@@', note:'@@note@@', box:'@@box@@', move:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.500 5.500h5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-5M3.500 12h11M10.500 8l4 4-4 4"/></svg>'};
  var pop = null;
  var close = function () { if (pop) pop.classList.remove('open'); };
  var open = function (btn) {
    if (!pop) {
      pop = document.createElement('div'); pop.id = 'v5Pop';
      pop.innerHTML = window.__ntMerge ? '<button data-a="new">' + IC.note + '空白筆記本</button><button data-a="any">' + IC.doc + '匯入講義、照片</button><button data-a="move">' + IC.move + '一鍵匯入專案</button><button data-a="dir">' + IC.box + '新資料夾</button>' : '<button data-a="pdf">' + IC.doc + '匯入 PDF</button><button data-a="img">' + IC.img + '匯入圖片</button>' +
        '<button data-a="new">' + IC.note + '空白筆記本</button><button data-a="bak">' + IC.box + '匯入備份</button>';
      (document.getElementById('ntFiles') || document.body).appendChild(pop);
      pop.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-a]'); if (!b) return; close();
        var f = document.getElementById('nfFile'), a = b.dataset.a;
        if (a === 'pdf' && f) { f.accept = 'application/pdf'; f.click(); }
        else if (a === 'any' && f) { f.accept = window.__ntOffice ? window.__ntOffice.accept() : 'application/pdf,image/*'; f.click(); }
        else if (a === 'move') window.__ntFilesApi.go('move');
        else if (a === 'dir') window.__ntFilesApi.newFolder();
        else if (a === 'img' && f) { f.accept = 'image/*'; f.click(); }
        else if (a === 'new') { var n = document.getElementById('nfNew'); n && n.click(); }
        else if (a === 'bak') { var k = document.getElementById('nfBak'); k && k.click(); }
      });
      addEventListener('pointerdown', function (e) { if (pop && !pop.contains(e.target) && e.target.id !== 'v5Add' && !(e.target.closest && e.target.closest('#v5Add'))) close(); }, true);
    }
    var r = btn.getBoundingClientRect();
    pop.style.top = (r.bottom + 8) + 'px'; pop.style.right = (innerWidth - r.right) + 'px';
    pop.classList.toggle('open');
  };
  var place = function () {
    var h = document.querySelector('#ntFiles header'); if (!h || document.getElementById('v5Add')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'v5Add'; b.setAttribute('aria-label', '新增'); b.innerHTML = IC.plus;
    b.addEventListener('click', function (e) { e.stopPropagation(); open(b); });
    var g = document.createElement('button'); g.type = 'button'; g.id = 'v5Gear'; g.setAttribute('aria-label', '設定'); g.innerHTML = IC.gear;
    g.addEventListener('click', function (e) { e.stopPropagation(); try { parent.__v5Settings(); } catch (x) {} });
    h.appendChild(g); h.appendChild(b);
  };
  /* #ntFiles 是加在 body 底下，原本看錯地方、靠每 0.5 秒檢查才補上 → 打開檔案頁半秒後整排鍵往左跳一下。現在它一出現就放好 */
  var mo = new MutationObserver(function () { place(); if (document.getElementById('v5Add')) mo.disconnect(); }); mo.observe(document.body || document.documentElement, { childList: true }); place();
})();

/* 外框傳來的整個 App 配色 */
window.__v5Pal = function (P) {
  var r = document.documentElement.style, set = function (k, v) { r.setProperty(k, v); };
  set('--v5bg', P.bg); set('--v5bd', P.bg); set('--v5s1', P.s1); set('--v5s2', P.s2); set('--v5ink', P.ink); set('--v5mut', P.mut); set('--v5dim', P.dim);
  set('--v5hair', P.hair); set('--v5g1', P.g1); set('--v5g2', P.g2); set('--v5on', P.on); set('--v5sh', P.sh);
  var f = document.getElementById('ntFiles'); if (!f) return;
  var V = { '--bg': P.bg, '--pane': P.s1, '--ink': P.ink, '--mut': P.mut, '--line': P.hair, '--fill': P.dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)',
    '--fill-h': P.dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.09)', '--accent': P.g2, '--on-accent': P.on, '--sheet': P.s1, '--field': P.bg, '--field-line': P.hair, '--thumb': P.s2, '--tint': P.g2 + '22' };
  for (var k in V) f.style.setProperty(k, V[k]);
};
(function () { var go = function () { if (!document.getElementById('ntFiles')) return false; try { var P = parent.__v5PalNow && parent.__v5PalNow(); if (P) window.__v5Pal(P); } catch (e) {} return true; }; if (go()) return; var o = new MutationObserver(function () { if (go()) o.disconnect(); }); o.observe(document.body || document.documentElement, { childList: true }); })();

/* 外框傳來：左上「檔案｜學習｜筆記｜出題」膠囊在哪裡。放得下就把筆刷列接在膠囊右邊、整條置中（融合成一條）；
   放不下（直拿、並排）就把筆刷列放在膠囊下面一排、置中。外框只量一次寬度，動畫只動 transform／left。 */
window.__v5Fuse = function (g) {
  var h = document.documentElement, r = h.style;
  r.setProperty('--v5ft', g.top + 'px'); r.setProperty('--v5fx', g.x + 'px'); r.setProperty('--v5fh', g.h + 'px');
  h.classList.add('v5top'); h.classList.toggle('v5fuse', !!g.fuse); h.classList.toggle('v5below', !g.fuse);
  if (g.enter) { var n = document.querySelector('main > nav.glass'); if (n) { n.classList.remove('v5in'); void n.offsetWidth; n.classList.add('v5in'); } }
};
window.__v5BarSize = function () { var n = document.querySelector('main > nav.glass'); if (!n) return null; var b = n.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; };
/* 題目卡：拿掉「隱藏成螢幕邊細條」（難點、又跟右邊捲軸打架），只留展開／收起兩段；之前存成隱藏的叫回來。
   卡片變大小的動畫原本用不等比縮放把舊大小拉到新大小（字會被壓扁、平板上卡），改成新大小直接出現、淡入加一點點放大，便宜又順 */
(function () {
  try { localStorage.removeItem('nq:cardGone'); } catch (e) {}
  var t = setInterval(function () { if (!window.__nqCardHide) return; clearInterval(t); try { window.__nqCardHide(false); } catch (e) {} }, 300);
  setTimeout(function () { clearInterval(t); }, 15000);
  window.__nqMorph = function (el, a, ms) {
    try {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
      var b = el.getBoundingClientRect(); if (!b.width || !b.height) return null;
      if (a && Math.abs(a.width - b.width) < 2 && Math.abs(a.height - b.height) < 2) return null;
      return el.animate([{ opacity: 0.35, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
    } catch (e) { return null; }
  };
})();

/* 頁面總覽開著時按上方工具列或其他面板的鍵：總覽自動收起（12/20 介面重測：筆的設定面板被總覽蓋住，兩層疊在一起） */
document.addEventListener('click', function (e) {
  var pg = document.getElementById('nqPg'); if (!pg || !pg.classList.contains('on') || pg.contains(e.target)) return;
  var t = e.target.closest && e.target.closest('nav button, aside button'); if (!t) return;
  var x = pg.querySelector('button.x[aria-label="關閉"]'); if (x) x.click();
}, true);
