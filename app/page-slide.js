/* 翻頁滑桿：手指好抓、停得準、不擋筆（12/27 Richard：「讓手指更好地去滑動那個滑桿」「不要一點一點」「左側顯示第幾頁」）
   以前難拖的原因：
   1. 握把看起來只有 4 px 寬，手指要剛好按在那 44 px 高的一小段；按在旁邊（包括那些圓點）完全沒反應。
   2. 接觸面大於 32 px 就當手掌，拇指按下去常常超過；寫完 1.5 秒內也一律不理。
   3. 整條 30 px 寬都蓋在紙上：筆寫到紙邊，會變成跳頁。
   4. 上下兩端有一段拖了紙不動；頁數多的時候 1 頁只有十幾 px，停不準。
   現在：滑桿本身不接觸控（紙邊照樣能寫字），按下去時由這裡判斷是不是要拖。放開時對齊到標籤寫的那一頁。
   樣子在 notes-ui.js「捲動條」；位置換算只有一份，在 notes/index.html 的 range()。測試 node app/test/pageslide.js */
(() => {
  'use strict';
  const D = document, bar = D.getElementById('nqBar'), th = D.getElementById('nqThumb'); if (!bar || !th) return;
  const WIDE = 52, TALL = 26, PALM = 64, PEN = 500, SNAP = 60;   /* 手指離螢幕邊多遠內算；握把上下各多抓多少；多大算手掌；筆離開多久後手指才能拖；一頁在滑桿上不到幾 px 就對齊到頁 */
  const now = () => performance.now(), ed = () => { try { return window.__hnqEditor(); } catch (e) { return null; } }, kill = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  let d = null, penT = -1e9;
  const paper = t => t && t.tagName === 'CANVAS' && t.clientWidth > innerWidth / 2;   /* 上面蓋著面板、選單時不搶 */
  const go = y => { const e = ed(), g = window.__nqRange(), r = bar.getBoundingClientRect(); if (e && g) e.panBy(0, g.yMax - Math.max(0, Math.min(1, (y - r.top - d.grab) / Math.max(1, r.height - th.offsetHeight))) * g.span - e.cam.y); };
  function end(snap) {
    const o = d, e = ed(); d = null; bar.classList.remove('drag'); if (!snap || !o.moved || !e) return;
    /* 手指離開螢幕時會抖一下：最後 0.1 秒只動一點點，就用抖之前的那一頁 */
    const t = now(), k = o.log.filter(q => t - q[0] > 100).pop(), l = o.log[o.log.length - 1]; let i = e.pageIndex; if (k && l && Math.abs(l[1] - k[1]) < 10) i = k[2];
    const n = e.r.slots.length, z = e.r.slots[i]; if (!z || i === o.page || (bar.clientHeight - th.offsetHeight) / n >= SNAP) return;
    window.__nqCamTo({ ...e.cam, y: window.__nqTopY() - z.y * e.cam.scale });
  }
  addEventListener('pointerdown', e => {
    if (e.pointerType === 'pen') { penT = now(); if (d && d.touch) end(false); }
    if (d) { if (e.pointerType === 'touch') kill(e); return; }   /* 拖的時候另一根手指或手掌碰到紙，不要變成縮放 */
    const touch = e.pointerType === 'touch', L = document.documentElement.classList.contains('lnPL'), x = L ? e.clientX : innerWidth - e.clientX;
    if (x > WIDE || e.button || !paper(e.target) || !bar.classList.contains('on') || getComputedStyle(bar).visibility === 'hidden' || !ed()) return;
    const r = th.getBoundingClientRect(), more = touch ? TALL : 4, on = e.clientY >= r.top - more && e.clientY <= r.bottom + more;
    if (touch ? !on || !e.isPrimary || Math.max(e.width || 0, e.height || 0) > PALM || now() - penT < PEN : x > 20 || (!on && e.pointerType !== 'mouse')) return;
    kill(e); window.__nqCamStop && window.__nqCamStop(); if (window.__ntFocus) window.__ntFocus.back(); try { bar.setPointerCapture(e.pointerId); } catch (q) {}
    d = { id: e.pointerId, touch, y: e.clientY, grab: on ? e.clientY - r.top : r.height / 2, page: ed().pageIndex, log: [], moved: false }; bar.classList.add('drag'); if (!on) { d.moved = true; go(e.clientY); }
  }, true);
  addEventListener('pointermove', e => {
    if (e.pointerType === 'pen') { penT = now(); if (d && d.touch) return end(false); }
    if (!d || e.pointerId !== d.id) return; kill(e); if (!d.moved) { if (Math.abs(e.clientY - d.y) < 4) return; d.moved = true; d.grab += e.clientY - d.y; }   /* 手只是放著不算拖；開始動的時候不跳 */
    go(e.clientY); d.log.push([now(), e.clientY, ed().pageIndex]); if (d.log.length > 60) d.log.splice(0, 30);
  }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (d && e.pointerId === d.id) { kill(e); end(t === 'pointerup'); } }, true);
  addEventListener('blur', () => { if (d) end(false); });
})();
