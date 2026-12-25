/* Apple Pencil（只有 iPad 版會載入這支，由外殼注入；Android、S Pen、網頁版完全不受影響）。
   寫字本身沿用筆記原本的引擎（壓力、預測筆跡、停住變橡皮擦、懸停的筆尖圈），這裡只補 Apple Pencil 特有的事：
   1. 沒有壓力感應的筆（Apple Pencil USB-C）WebKit 會一直回報壓力 0，筆跡會細到看不見 → 改用固定的中間值。
      有壓力的筆：Apple 的壓力 1/4 左右就是一般力道，直接用會太細 → 套一條曲線，手感可在設定選。
   2. 點兩下（第二代、Pro）、擠壓（Pro）：外殼收到系統手勢後呼叫最上層的 __ntPencil(手勢, 資料)，轉給筆記頁。
   3. 沒有這些手勢的筆：手指在紙上點兩下打開同一個工具盤；可另外開「斜著寫變螢光筆」。
   4. 手指：iPad 回報的手指寬度是半徑的兩倍（一般 24～52，手掌 200 以上），比 Android 大很多，
      筆記引擎用 38 分手指和手掌，結果兩指縮放、單指滑動都被當成手掌 → 換算成和 Android 差不多的大小。
   5. 筆的點：iPad 每秒 240 點，慢慢寫時點和點不到 1 像素、還會前後抖，筆畫邊緣會出現白色小缺口 → 先整理過再給引擎。
   6. 網頁可能收不到某一筆（系統手勢先攔走）：外殼另外記下每一筆，放開後照順序核對，漏的補畫。
   設定（localStorage）：nt_pcl_tap、nt_pcl_squeeze = auto|eraser|prev|wheel|undo|ai|off；nt_pcl_tilt = 1；nt_pcl_feel = light|mid|firm */
(function () {
  if (window.__ntPencilOn) return; window.__ntPencilOn = 1;
  var get = function (k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ── 1 壓力 ── */
  var D = window.PointerEvent && Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pressure');
  var contact = false, kind = get('nt_pcl_p', ''), lo = 1, hi = 0, n = 0, feel = 0;
  var FEEL = { light: .45, mid: .6, firm: .85 };
  var readFeel = function () { feel = FEEL[get('nt_pcl_feel', 'mid')] || .6; }; readFeel();
  var raw = function (e) { return D ? D.get.call(e) : e.pressure; };
  var see = function (e) { var p = raw(e); n++; if (p < lo) lo = p; if (p > hi) hi = p; if (kind !== '1' && hi - lo > .02) { kind = '1'; put('nt_pcl_p', '1'); } };
  if (D && D.get) Object.defineProperty(PointerEvent.prototype, 'pressure', { configurable: true, enumerable: D.enumerable, get: function () {
    var p = D.get.call(this);
    if (this.pointerType !== 'pen' || !contact) return p;
    if (kind === '0' || (kind !== '1' && !p)) return .5;
    return Math.min(1, Math.pow(p, feel));
  } });
  var down = null, syn = false;   /* syn＝自己補的事件 */
  var send = function (el, type, id, q, b) {
    syn = true;
    try { el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: id, isPrimary: true, clientX: q[0], clientY: q[1], pressure: q[2] || 0, altitudeAngle: Math.PI / 2, buttons: b })); } finally { syn = false; }
  };
  addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'pen') return;
    if (contact && down && !syn) send(down.el, 'pointerup', down.id, down.at, 0);   /* 上一筆沒收到放開就又下筆：先補一個，不然引擎會把上一筆整個丟掉 */
    down = { el: e.target, id: e.pointerId, at: [e.clientX, e.clientY, raw(e)], x: e.clientX, y: e.clientY, t: e.timeStamp };
    contact = true; lo = 1; hi = 0; n = 0; see(e);
  }, true);
  addEventListener('pointermove', function (e) { if (contact && e.pointerType === 'pen') see(e); }, { capture: true, passive: true });
  /* 停住 0.6 秒變橡皮擦：引擎是用「多久沒收到移動」判斷。網頁卡住時移動還在排隊，會誤以為筆停著，
     結果那一筆沒寫出來，還把經過的筆跡擦掉 → 收到移動時看它真正發生的時間，0.6 秒內就動了的話換回寫字，前面的墨水接著畫 */
  var early = window.PointerEvent && PointerEvent.prototype.getCoalescedEvents;
  var unhold = function (e) {
    if (e.pointerType !== 'pen' || !contact || syn || !down) return;
    var E = window.__hnqEditor && __hnqEditor(), A = E && E.__arm; if (!A || !A.draft || E.mode !== 'erase') return;
    if (!(early ? early.call(e) : []).concat(e).some(function (q) { return q.timeStamp - down.t < 600 && Math.hypot(q.clientX - down.x, q.clientY - down.y) > 6; })) return;
    E.__arm = null; E.draft = A.draft; E.mode = 'draw'; E.__hE = 0; E.scene.cursor = null; E.lastErase = null; E.events.emit('hold', false); if (window.__ntPenStat) __ntPenStat.unhold = (__ntPenStat.unhold || 0) + 1;
  };
  addEventListener('pointermove', unhold, { capture: true, passive: true }); addEventListener('pointerup', unhold, true);
  var lift = function (e) {
    if (e.pointerType !== 'pen') return;
    if (contact && down && !syn && e.type === 'pointerup' && Math.hypot(e.clientX - down.at[0], e.clientY - down.at[1]) > 1) send(down.el, 'pointermove', down.id, [e.clientX, e.clientY, down.at[2]], 1);   /* 引擎不看放開的位置，快筆的尾巴會短一截 */
    contact = false; if (n >= 8 && hi - lo <= .005 && kind !== '0') { kind = '0'; put('nt_pcl_p', '0'); } };
  addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);

  /* ── 4 手指大小：寬 100（半徑 50）以上才算手掌 ── */
  ['width', 'height'].forEach(function (k) {
    var d = window.PointerEvent && Object.getOwnPropertyDescriptor(PointerEvent.prototype, k); if (!d || !d.get) return;
    Object.defineProperty(PointerEvent.prototype, k, { configurable: true, enumerable: d.enumerable, get: function () { var v = d.get.call(this); return this.pointerType === 'touch' ? v * .38 : v; } });
  });

  /* ── 5 整理筆的點：動得慢就多平滑一點，離上一點不到 1 像素的不要 ── */
  var rawCo = window.PointerEvent && PointerEvent.prototype.getCoalescedEvents, tidyMap = new WeakMap(), P = null;
  addEventListener('pointerdown', function (e) { if (e.pointerType === 'pen') P = { x: e.clientX, y: e.clientY, p: e.pressure, last: null }; }, true);
  var point = function (x, y, p) { return { clientX: x, clientY: y, pressure: p, pointerType: 'pen', buttons: 1 }; };
  if (rawCo) PointerEvent.prototype.getCoalescedEvents = function () {
    var L = rawCo.call(this); if (this.pointerType !== 'pen' || !contact || !P) return L;
    var got = tidyMap.get(this); if (got) return got;
    var out = []; if (!L.length) L = [this];
    for (var i = 0; i < L.length; i++) {
      var q = L[i], dx = q.clientX - P.x, dy = q.clientY - P.y, d = Math.hypot(dx, dy), a = Math.min(1, .3 + d * .2);
      var x = P.x + dx * a, y = P.y + dy * a; P.p += (q.pressure - P.p) * .5;
      if (P.last && Math.hypot(x - P.last.clientX, y - P.last.clientY) < 1) { P.x = x; P.y = y; continue; }
      P.x = x; P.y = y; out.push(P.last = point(x, y, P.p));
    }
    if (!out.length) out.push(P.last || (P.last = point(P.x, P.y, P.p)));   /* 空的話引擎會改用沒整理過的點 */
    tidyMap.set(this, out); return out;
  };

  /* ── 6 核對漏掉的筆畫：網頁收到的（got）和外殼記到的比，整筆沒收到、頭或尾少一段就補畫 ── */
  var got = [], cur = null, stat = window.__ntPenStat = { native: 0, cancelled: 0, missing: 0, head: 0, tail: 0 };
  var trace = function (e) { if (cur) { (rawCo ? rawCo.call(e) : []).concat(e).forEach(function (q) { cur.pts.push([q.clientX, q.clientY]); }); down.at = [e.clientX, e.clientY, raw(e)]; } };
  addEventListener('pointerdown', function (e) { if (e.pointerType !== 'pen' || syn) return; cur = { t: performance.now(), pts: [[e.clientX, e.clientY]] }; got.push(cur); if (got.length > 60) got.shift(); }, true);
  addEventListener('pointermove', function (e) { if (cur && !syn && e.pointerType === 'pen') trace(e); }, { capture: true, passive: true });
  addEventListener('pointerup', function (e) { if (e.pointerType === 'pen' && !syn && cur) { trace(e); cur = null; } }, true);
  addEventListener('pointercancel', function (e) { if (e.pointerType === 'pen') cur = null; }, true);
  var len = function (a) { var d = 0; for (var i = 1; i < a.length; i++) d += Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]); return d; };
  var near = function (a, q) { return Math.hypot(a[0] - q[0], a[1] - q[1]) <= 6; };
  var redraw = function (pts, view) {
    var E = window.__hnqEditor && __hnqEditor(), c = E && E.cam; if (!c || pts.length < 1) return false;
    var u = window.__hnqUI && __hnqUI.get().tool; if (u !== 'pen' && u !== 'highlighter' && u !== 'eraser') return false;
    var b = E.host.getBoundingClientRect(), k = c.scale / view.scale;   /* 等核對時畫面可能已經捲動或縮放 */
    pts = pts.map(function (q) { return [(q[0] - b.left - view.x) * k + c.x + b.left, (q[1] - b.top - view.y) * k + c.y + b.top, q[2]]; });
    var el = document.elementFromPoint(pts[0][0], pts[0][1]); if (!el || el.tagName !== 'CANVAS') return false;
    send(el, 'pointerdown', 990, pts[0], 1);
    for (var i = 1; i < pts.length; i++) send(el, 'pointermove', 990, pts[i], 1);
    send(el, 'pointerup', 990, pts[pts.length - 1], 0); stat.sent = (stat.sent || 0) + 1; return true;
  };
  /* 網頁忙的時候觸控會晚好幾秒才到，但順序不會變：後面的筆畫都對上了、這一筆還沒有，或網頁已經 1.5 秒沒有新的筆，才算真的漏掉 */
  var wait = [], timer = 0, webT = -1e9;
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(function (k) { addEventListener(k, function (e) { if (e.pointerType === 'pen' && !syn && (contact || k !== 'pointermove')) webT = performance.now(); }, { capture: true, passive: true }); });
  /* 補了之後那一筆才到：把補的那份拿掉 */
  var redone = [], lasts = function () { return __hnqEditor().doc.pages.map(function (p) { return p.strokes[p.strokes.length - 1]; }); };
  addEventListener('pointerup', function (e) {
    if (e.pointerType !== 'pen' || syn || !redone.length || !got.length) return;
    var g = got[got.length - 1], z = g.pts[g.pts.length - 1], now = performance.now();
    setTimeout(function () { redone = redone.filter(function (d) {
      var N = d.s.pts; if (now - d.t > 15000) return false;
      if (g.used || !near(N[0], g.pts[0]) || !near(N[N.length - 1], z)) return true;
      g.used = true; var D = __hnqEditor().doc, on = D.pages.some(function (p) { return p.strokes.indexOf(d.ink) >= 0; });
      if (on) { D.commit({ kind: 'strokes', removed: [d.ink], added: [] }); stat.missing--; } return false;
    }); }, 0);
  }, true);
  var find = function (s) {
    for (var a = 0; a < got.length; a++) if (!got[a].used && got[a].t > s.t0 - 1500) for (var i = 0; i < s.pts.length; i++) if (near(s.pts[i], got[a].pts[0])) return { g: got[a], h: i };
    return null;
  };
  var check = function () {
    timer = 0;
    while (wait.length) {
      if (contact) { timer = setTimeout(check, 60); return; }   /* 正在寫，等這一筆放開 */
      var s = wait[0], m = find(s), N = s.pts, now = performance.now();
      if (!m && !wait.slice(1).some(find) && (now - webT < 1500 || now - s.t1 < 1500)) { timer = setTimeout(check, 100); return; }
      wait.shift();
      if (!m) {
        var old = lasts(); if (!redraw(N, s.view)) continue;
        stat.missing++; lasts().forEach(function (q, k) { if (q && q !== old[k]) redone.push({ s: s, ink: q, t: now }); }); if (redone.length > 30) redone.shift(); continue;
      }
      m.g.used = true;
      var h = m.h, t = -1, z = m.g.pts[m.g.pts.length - 1]; for (var i = N.length - 1; i > h && t < 0; i--) if (near(N[i], z)) t = i;
      if (len(N.slice(0, h + 1)) > 12 && redraw(N.slice(0, h + 1), s.view)) stat.head++;
      if (len(N.slice(Math.max(t, h))) > 12 && redraw(N.slice(Math.max(t, h)), s.view)) stat.tail++;
    }
  };
  window.__ntStrokeIn = function (s) {
    if (!s.pen && !window.__ntPenAny) return;
    stat.native++; if (window.__ntPenAny) (stat.log = stat.log || []).push(s.pts);
    if (s.cancelled || !s.pts.length) { stat.cancelled++; return; }   /* 系統收走的（例如從角落滑出截圖）不補 */
    var E = window.__hnqEditor && __hnqEditor(); if (!E || !E.cam) return;
    var now = performance.now(); s.t0 = now - s.from; s.t1 = now - s.to; s.view = { x: E.cam.x, y: E.cam.y, scale: E.cam.scale };
    wait.push(s); if (!timer) timer = setTimeout(check, 100);
  };

  /* ── 2 外殼 → 最上層 → 筆記頁（座標換成筆記頁自己的）── */
  if (window === top) {
    window.__ntPencil = function (g, d) {
      var f = document.getElementById('fN'), w = f && f.contentWindow; if (!w || !w.__ntPencilIn) return;
      var r = f.getBoundingClientRect(); if (r.width < 50 || !f.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      d = d || {}; w.__ntPencilIn(g, { pref: d.pref, x: d.x == null ? null : d.x - r.left, y: d.y == null ? null : d.y - r.top });
    };
    /* 外殼記下的一筆（PenWindow.swift）→ 筆記頁核對 */
    var top0 = [];   /* 筆點在最上層的東西（選單、開場引導）：不是寫在紙上，不可以補進筆記 */
    addEventListener('pointerdown', function (e) { if (e.pointerType === 'pen') { top0.push([e.clientX, e.clientY, performance.now()]); if (top0.length > 30) top0.shift(); } }, true);
    window.__ntStroke = function (s) {
      var f = document.getElementById('fN'), w = f && f.contentWindow, a = s.pts[0], t = performance.now() - s.from; if (!w || !w.__ntStrokeIn || !a) return;
      if (document.elementFromPoint(a[0], a[1]) !== f || top0.some(function (q) { return Math.abs(q[2] - t) < 1500 && Math.hypot(q[0] - a[0], q[1] - a[1]) < 8; })) return;
      var r = f.getBoundingClientRect(); s.pts.forEach(function (p) { p[0] -= r.left; p[1] -= r.top; }); w.__ntStrokeIn(s);
    };
    /* 看得到紙：請外殼關掉「隨手寫」、開始記筆畫。學習頁、檔案頁沒有紙，打字欄位可以用筆寫 */
    var was = null;
    setInterval(function () {
      var f = document.getElementById('fN'), paper = false;
      if (f && f.getBoundingClientRect().width >= 50 && f.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        var F = f.contentWindow && f.contentWindow.__ntFiles; paper = !(F && F.shown && F.shown());
      }
      if (paper !== was) { was = paper; window.webkit.messageHandlers.shell.postMessage({ do: 'paper', on: paper }); }
    }, 300);
    return;
  }

  /* ── 筆記頁 ── */
  var UI = null, SET = null, swapped = null, prevTool = 'eraser', last = 'pen', hov = null, penT = -1e9, el = null, asked = false;
  var act = function (a) { window.__nqAct && window.__nqAct(a); };
  var tool = function (t) { UI.set(function (s) { return Object.assign({}, s, { tool: t }, t === 'pen' || t === 'highlighter' ? { lastInkTool: t } : {}); }); };
  var toast = function (t) { UI.set(function (s) { return Object.assign({}, s, { toast: { id: 'pcl' + Date.now(), text: t } }); }); };
  var NAME = { pen: '筆', highlighter: '螢光筆', eraser: '橡皮擦', shape: '形狀', lasso: '套索', ai: 'AI 筆' };

  function run(a, d) {
    if (a === 'eraser') act('toggleEraser');
    else if (a === 'undo') act('undo');
    else if (a === 'prev') { tool(prevTool); toast(NAME[last] || ''); }
    else if (a === 'ai') { tool(last === 'ai' ? UI.get().lastInkTool : 'ai'); toast(NAME[last]); }
    else if (a === 'wheel') el ? close() : open(d.x, d.y);
  }
  /* 「跟 iPad 設定」：設定 → Apple Pencil 選的動作 */
  var SYS = { switchEraser: 'eraser', switchPrevious: 'prev', showColorPalette: 'wheel', showInkAttributes: 'wheel', showContextualPalette: 'wheel' };
  window.__ntPencilIn = function (g, d) {
    if (!UI || contact) return;
    var a = get(g === 'squeeze' ? 'nt_pcl_squeeze' : 'nt_pcl_tap', 'auto');
    if (a === 'auto') a = SYS[d.pref] || 'off';
    if (d.x == null && hov && performance.now() - hov.t < 1500) { d.x = hov.x; d.y = hov.y; }
    if (a !== 'off') run(a, d);
  };

  /* ── 3 斜著寫、手指點兩下 ── */
  var altitude = function (e) {
    if (typeof e.altitudeAngle === 'number') return e.altitudeAngle;
    var a = Math.tan((e.tiltX || 0) * Math.PI / 180), b = Math.tan((e.tiltY || 0) * Math.PI / 180); return Math.atan2(1, Math.hypot(a, b));
  };
  var onPaper = function (e) { return e.target && e.target.tagName === 'CANVAS'; };
  var fingers = new Map(), tap0 = null;
  addEventListener('pointerdown', function (e) {
    if (el && !el.contains(e.target)) { close(); if (onPaper(e)) { e.stopPropagation(); e.preventDefault(); } return; }
    if (e.pointerType === 'pen') {
      penT = performance.now(); fingers.clear(); tap0 = null;
      if (UI && onPaper(e) && get('nt_pcl_tilt', '') === '1' && UI.get().tool === 'pen' && altitude(e) < .52) { swapped = 'pen'; tool('highlighter'); }
      return;
    }
    if (e.pointerType !== 'touch' || !onPaper(e)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), ok: fingers.size === 0 && Math.max(e.width || 0, e.height || 0) <= 38 });
    if (fingers.size > 1) { fingers.forEach(function (f) { f.ok = false; }); tap0 = null; }
  }, true);
  addEventListener('pointermove', function (e) {
    if (e.pointerType === 'pen') { penT = performance.now(); if (!contact) hov = { x: e.clientX, y: e.clientY, t: penT }; return; }
    var f = fingers.get(e.pointerId); if (f && Math.hypot(e.clientX - f.x, e.clientY - f.y) > 12) f.ok = false;
  }, { capture: true, passive: true });
  addEventListener('pointerup', function (e) {
    var now = performance.now();
    if (e.pointerType === 'pen') { penT = now; if (swapped) { var b = swapped; swapped = null; setTimeout(function () { tool(b); }, 0); } hint(); return; }
    var f = fingers.get(e.pointerId); fingers.delete(e.pointerId);
    if (!f || !f.ok || now - f.t > 250 || now - penT < 700 || !UI) { tap0 = null; return; }   /* 剛寫完字的手掌、手指不算 */
    if (tap0 && now - tap0.t < 350 && Math.hypot(tap0.x - f.x, tap0.y - f.y) < 40) { tap0 = null; open(f.x, f.y); } else tap0 = { x: f.x, y: f.y, t: now };
  }, true);
  addEventListener('pointercancel', function (e) { fingers.delete(e.pointerId); tap0 = null; if (e.pointerType === 'pen' && swapped) { tool(swapped); swapped = null; } }, true);
  var hint = function () { if (asked || !UI || get('nt_pcl_hint', '')) return; asked = true; put('nt_pcl_hint', '1'); setTimeout(function () { toast('手指在紙上點兩下，打開筆的工具盤'); }, 900); };

  /* 隨手寫（Scribble）會把連續快寫的筆畫攔去辨識，網頁就收不到那一筆 → 在紙上碰到就告訴系統網頁自己處理 */
  var mine = function (e) {
    if (!onPaper(e) || !e.cancelable) return;
    var pen = [].some.call(e.changedTouches, function (t) { return t.touchType === 'stylus'; }) || !!window.__ntPenAny;
    if (e.type === 'touchstart' && !pen) return;
    if (pen && e.type === 'touchstart') { var f = document.activeElement; if (f && f !== document.body && f.blur) f.blur(); }   /* 擋掉預設動作後，鍵盤不會自己收 */
    e.preventDefault();
  };
  addEventListener('touchstart', mine, { capture: true, passive: false }); addEventListener('touchmove', mine, { capture: true, passive: false });

  /* ── 工具盤 ── */
  var S = function (d) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var IC = {
    pen: '<path d="M4 20l1.2-4.6L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14.5 6.1l3.4 3.4"/>',
    highlighter: '<path d="M9 14l-2.5 2.5L8 18l2.5-2.5M9 14l7.5-9 3.5 3.5-9 7.5z"/><path d="M4 21h9"/>',
    eraser: '<path d="M8.5 19l-4-4a2 2 0 0 1 0-2.8l7.7-7.7a2 2 0 0 1 2.8 0l4 4a2 2 0 0 1 0 2.8L11.5 19z"/><path d="M8.5 8.5l6.5 6.5M8.5 19H20"/>',
    lasso: '<ellipse cx="12" cy="10" rx="8" ry="5.5" stroke-dasharray="3 2.6"/><path d="M7 14.5c-1.6 1-1.8 3.2 0 3.6 1.5.3 1.6 1.7.6 2.9"/>',
    ai: '<path d="M11 4c.5 4.2 2.8 6.5 7 7-4.2.5-6.5 2.8-7 7-.5-4.2-2.8-6.5-7-7 4.2-.5 6.5-2.8 7-7z"/><path d="M19 3v4M21 5h-4"/>',
    undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11h-3"/>',
    set: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
  };
  var css = '#ntPcl{position:fixed;z-index:2147483500;box-sizing:border-box;width:min(364px,calc(100vw - 16px));padding:8px;border-radius:26px;background:var(--gdG,light-dark(#fff,#26262a));color:var(--gdInk,light-dark(#1d1d1f,#f1ece2));box-shadow:var(--gdGs,0 14px 40px -12px rgba(0,0,0,.45),0 0 0 .75px rgba(127,127,127,.3));-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);font:500 14px/1.4 "Noto Sans TC","PingFang TC",system-ui,sans-serif;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}' +
    '#ntPcl .r{display:flex;justify-content:space-between}#ntPcl .r+.r{margin-top:4px}#ntPcl button{all:unset;box-sizing:border-box;display:grid;place-items:center;height:48px;flex:1;border-radius:20px;cursor:pointer}' +
    '#ntPcl button:active{scale:.92}#ntPcl button.on{background:var(--gdM,light-dark(#1d1d1f,#f1ece2));color:var(--gdOn,light-dark(#fff,#1d1d1f))}' +
    '#ntPcl .c i{width:22px;height:22px;border-radius:50%;box-shadow:0 0 0 1px rgba(127,127,127,.45)}#ntPcl .c.h i{height:12px;border-radius:4px}#ntPcl .c.on{background:none;box-shadow:inset 0 0 0 2px var(--gdLn,#a87b29)}' +
    '#ntPcl .o{display:flex;align-items:center;gap:12px;min-height:46px;padding:0 8px}#ntPcl .o span{flex:1}#ntPcl select{font:16px system-ui;color:inherit;background:transparent;border:0;min-height:44px;max-width:190px;text-align:right}#ntPcl option{color:#1d1d1f}#ntPcl input{width:24px;height:24px;accent-color:#a87b29}#ntPcl p{margin:4px 8px 6px;font-size:12.5px;font-weight:400;opacity:.75;text-wrap:pretty}' +
    'canvas,._board_od8ld_2{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}';
  function close() { if (el) { el.remove(); el = null; } }
  function place(x, y) { var w = el.offsetWidth, h = el.offsetHeight, m = 8;
    if (x == null) { x = innerWidth / 2; y = innerHeight / 2; }
    var top = y - h - 28; if (top < m) top = Math.min(y + 28, innerHeight - h - m);
    el.style.left = Math.max(m, Math.min(innerWidth - w - m, x - w / 2)) + 'px'; el.style.top = Math.max(m, top) + 'px'; }
  function open(x, y) {
    close(); el = document.createElement('div'); el.id = 'ntPcl'; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', '筆的工具盤');
    var cur = UI.get().tool, st = SET.get(), b = function (k, name, ic) { return '<button type="button" data-t="' + k + '" aria-label="' + name + '"' + (cur === k ? ' class="on" aria-pressed="true"' : '') + '>' + S(IC[ic || k]) + '</button>'; };
    var dot = function (p, h) { var on = h ? cur === 'highlighter' && st.activeHighlighterId === p.id : cur === 'pen' && st.activePenId === p.id, c = /^#[0-9a-f]{3,8}$/i.test(p.style.color) ? p.style.color : '#888';
      var d = document.createElement('button'); d.type = 'button'; d.className = 'c' + (h ? ' h' : '') + (on ? ' on' : ''); d.setAttribute('aria-label', p.name); d.innerHTML = '<i style="background:' + c + '"></i>';
      d.onclick = function () { SET.set(function (s) { var o = Object.assign({}, s); o[h ? 'activeHighlighterId' : 'activePenId'] = p.id; return o; }); tool(h ? 'highlighter' : 'pen'); close(); }; return d; };
    el.innerHTML = '<div class="r">' + b('pen', '筆') + b('highlighter', '螢光筆') + b('eraser', '橡皮擦') + b('lasso', '套索') + b('ai', 'AI 筆') + b('undo', '復原') + b('set', 'Apple Pencil 設定') + '</div><div class="r"></div>';
    var row = el.lastChild; st.pens.slice(0, 5).forEach(function (p) { row.appendChild(dot(p)); }); st.highlighters.slice(0, 3).forEach(function (p) { row.appendChild(dot(p, 1)); });
    el.addEventListener('click', function (e) { var t = e.target.closest('[data-t]'); if (!t) return; t = t.dataset.t;
      if (t === 'undo') return act('undo'); if (t === 'set') return settings(x, y); tool(t); close(); });
    document.body.appendChild(el); place(x, y);
  }
  function settings(x, y) {
    if (!el) { el = document.createElement('div'); el.id = 'ntPcl'; document.body.appendChild(el); }
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Apple Pencil 設定');
    var A = [['auto', '跟 iPad 的設定'], ['eraser', '切換橡皮擦'], ['prev', '上一個工具'], ['wheel', '打開工具盤'], ['undo', '復原'], ['ai', 'AI 筆'], ['off', '不做事']];
    var sel = function (k, d, list) { var v = get(k, d); return '<select data-k="' + k + '">' + list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; };
    el.innerHTML = '<label class="o"><span>點筆身兩下</span>' + sel('nt_pcl_tap', 'auto', A) + '</label><label class="o"><span>擠壓筆身</span>' + sel('nt_pcl_squeeze', 'auto', A) + '</label><p>點兩下要第二代或 Pro，擠壓要 Pro。其他的筆，用手指在紙上點兩下打開工具盤。</p>' +
      '<label class="o"><span>斜著寫變螢光筆</span><input type="checkbox" data-k="nt_pcl_tilt"' + (get('nt_pcl_tilt', '') === '1' ? ' checked' : '') + '></label>' +
      '<label class="o"><span>壓力手感</span>' + sel('nt_pcl_feel', 'mid', [['light', '輕輕寫就粗'], ['mid', '一般'], ['firm', '用力才粗']]) + '</label><p>USB-C 款沒有壓力感應，粗細固定。</p>';
    el.onchange = function (e) { var t = e.target; if (!t.dataset.k) return; put(t.dataset.k, t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value); readFeel(); };
    place(x, y);
  }
  /* 筆記設定裡的「S Pen 側鍵」在 iPad 上沒有用，換成 Apple Pencil 的入口；「用 Chrome 安裝」也用不到 */
  function hideTo(h) { var e = h; do { e.style.display = 'none'; e = e.nextElementSibling; } while (e && e.tagName !== 'H3'); }   /* 藏掉一個小標和它底下的內容 */
  function rename() {
    var w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (n.nodeValue.indexOf('S Pen 側鍵') >= 0 && !n.parentElement.closest('script,style,#nqpSet')) n.nodeValue = n.nodeValue.replace('S Pen 側鍵', 'Apple Pencil');
  }
  function fixSettings() {
    setTimeout(rename, 100); setTimeout(rename, 750); setTimeout(rename, 1400);
    var s = document.getElementById('nqpSpH'); if (!s || s.dataset.pcl) return; s.dataset.pcl = '1';
    var h = s.parentNode.querySelectorAll('h3'), t = null; h.forEach(function (x) { if (/S Pen/.test(x.textContent)) t = x; else if (x.textContent === '安裝') hideTo(x); }); if (!t) return;
    hideTo(t); t.style.display = ''; t.textContent = 'Apple Pencil';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = '點兩下、擠壓、手感'; b.onclick = function () { close(); settings(); }; t.after(b); }

  var tries = 0, boot = function () {
    if (!window.__hnqUI || !window.__hnqSet || !document.body) { if (++tries < 240) setTimeout(boot, 250); return; }   /* 學習頁沒有這兩個，一分鐘後就停 */
    UI = window.__hnqUI; SET = window.__hnqSet; last = UI.get().tool;
    UI.subscribe(function () { var t = UI.get().tool; if (t !== last) { prevTool = last; last = t; } });
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    addEventListener('click', fixSettings, true);
  };
  boot();
})();
