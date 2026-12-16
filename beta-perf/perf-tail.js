/* 省效能測試版：介面效果減量（不碰教學動畫的畫板）。
   1. 毛玻璃（backdrop-filter 模糊＋飽和、折射）全部拿掉，半透明底色加深成幾乎不透明，看起來一樣乾淨。
   2. 面板出現、消失時的模糊過場（CSS 動畫與 JS 動畫裡的 filter: blur）拿掉，只留淡入與位移。
   3. 大範圍陰影（模糊半徑 ≥ 16px）改成細線框＋淡陰影。
   4. 筆記頁收起來時，三張全螢幕畫布先縮成 1×1 放掉記憶體；再打開時重排重畫。 */
(function () {
  if (window.__ntSlim) return; window.__ntSlim = 1;
  var W = window, SKIP = /stage|cvWorld|kin|svg|#glx|lesson .st|nqLesson .st/i;
  var RING = '0 0 0 1px rgba(128,128,128,.16),0 2px 6px rgba(0,0,0,.08)';
  function alphaUp(s) {
    var bg = s.getPropertyValue('background-color') || '';
    var m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)\s*[,/]\s*([\d.]+%?)\s*\)/.exec(bg);
    if (m) { var a = parseFloat(m[4]) / (/%/.test(m[4]) ? 100 : 1); if (a < .92) s.setProperty('background-color', 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + Math.max(.94, a).toFixed(2) + ')', s.getPropertyPriority('background-color')); }
    var b = s.getPropertyValue('background') || '';
    if (!m && /rgba\(/.test(b) && !/gradient|url\(/.test(b)) s.setProperty('background', b.replace(/rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/g, function (x, r, g, bb, a) { return 'rgba(' + r + ',' + g + ',' + bb + ',' + Math.max(.94, +a) + ')'; }), s.getPropertyPriority('background'));
  }
  function bigShadow(v) {
    if (!v || v === 'none' || /var\(/.test(v)) return false;
    var parts = v.split(/,(?![^(]*\))/), big = false;
    parts.forEach(function (p) { if (/inset/.test(p)) return; var n = (p.match(/-?[\d.]+px/g) || []).map(parseFloat); if (n.length >= 3 && n[2] >= 16) big = true; });
    return big;
  }
  function fixRules(rules, depth) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      try {
        if (r.cssRules && depth < 4 && !(r.type === 7)) fixRules(r.cssRules, depth + 1);
        if (r.type === 7) { /* @keyframes：拿掉 filter 裡的模糊 */
          for (var k = 0; k < r.cssRules.length; k++) { var ks = r.cssRules[k].style; if (ks && /blur/.test(ks.getPropertyValue('filter'))) ks.removeProperty('filter'); }
          continue;
        }
        var s = r.style; if (!s) continue;
        var sel = r.selectorText || '';
        if (SKIP.test(sel)) continue;
        var bf = s.getPropertyValue('backdrop-filter') || s.getPropertyValue('-webkit-backdrop-filter');
        if (bf && bf !== 'none') { s.setProperty('backdrop-filter', 'none', 'important'); s.setProperty('-webkit-backdrop-filter', 'none', 'important'); alphaUp(s); }
        var f = s.getPropertyValue('filter');
        if (f && /blur\(\s*[1-9]/.test(f) && !/drop-shadow/.test(f)) s.setProperty('filter', f.replace(/blur\([^)]*\)/g, '').trim() || 'none', s.getPropertyPriority('filter'));
        if (bigShadow(s.getPropertyValue('box-shadow'))) s.setProperty('box-shadow', RING, s.getPropertyPriority('box-shadow'));
      } catch (e) {}
    }
  }
  var done = new WeakMap();
  function pass() {
    var ss = document.styleSheets;
    for (var i = 0; i < ss.length; i++) { var sh = ss[i], rl; try { rl = sh.cssRules; } catch (e) { continue; } if (!rl) continue;
      if (done.get(sh) === rl.length) continue; fixRules(rl, 0); done.set(sh, rl.length); }
  }
  W.__ntSlimPass = pass;
  /* JS 動畫（Element.animate）裡的模糊過場：介面元素拿掉 filter，教學畫板（SVG、舞台）不動 */
  var A = Element.prototype.animate;
  if (A) Element.prototype.animate = function (kf, o) {
    try {
      if (!(this instanceof SVGElement) && !(this.closest && this.closest('#stage,#cvWorld,svg,canvas'))) {
        var strip = function (x) { if (x && typeof x.filter === 'string' && /blur/.test(x.filter)) { x = Object.assign({}, x); delete x.filter; } return x; };
        if (Array.isArray(kf)) kf = kf.map(strip);
        else if (kf && kf.filter) { if (Array.isArray(kf.filter) ? kf.filter.some(function (v) { return /blur/.test(v); }) : /blur/.test(kf.filter)) { kf = Object.assign({}, kf); delete kf.filter; } }
      }
    } catch (e) {}
    return A.call(this, kf, o);
  };
  var sched = 0; function soon() { if (sched) return; sched = setTimeout(function () { sched = 0; pass(); }, 120); }
  function watch(el) { try { new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) for (var n of ms[i].addedNodes) if (n.nodeName === 'STYLE' || n.nodeName === 'LINK') return soon(); }).observe(el, { childList: true }); } catch (e) {} }
  watch(document.head); if (document.body) watch(document.body); else addEventListener('DOMContentLoaded', function () { watch(document.body); });
  pass(); addEventListener('DOMContentLoaded', pass); addEventListener('load', function () { pass(); setTimeout(pass, 1500); setTimeout(pass, 6000); });

  /* 筆記頁收起來時放掉畫布記憶體 */
  var slept = false;
  W.__ntSleep = function (on) {
    var ed = null; try { ed = W.__hnqEditor && W.__hnqEditor(); } catch (e) {}
    var r = ed && ed.r; if (!r || !r.paper) return;
    if (on) { if (slept) return; slept = true;
      try { if (ed.__pc) { ed.__pc.forEach(function (E) { E.cv && E.cv.remove(); }); ed.__pc.clear(); } } catch (e) {}
      [r.paper, r.ink, r.live].forEach(function (c) { if (c) { c.width = 1; c.height = 1; } }); r.dpr = -1; }
    else { if (!slept) return; slept = false; try { ed.resize(); } catch (e) {} }
  };
})();
