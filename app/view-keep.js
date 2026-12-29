/* 視角：筆記畫面只有使用者自己捲、縮放、跳頁時才會動，其他時候都留在原本的地方（12/27 Richard）。
   以前的根因：畫面大小一變（鍵盤、系統列、並排、轉向、工具列換排）或筆記重新載入，好幾段程式各自「符合寬度」再「回到頁首」。
   現在只有這裡決定：記住最後一次由使用者決定的視角（哪一頁、畫面上什麼高度、多大），大小變了就從那份記錄換算，不從換算過的再換算，所以來回切會回到一模一樣。
   引擎（notes/index.html 的 class ei）在 resize、cameraChanged、換筆記本、頁面增減時呼叫；接線在 app/notes-fix.py。測試 app/test/viewkeep.js。 */
window.__ntView = (() => {
  const KEY = 'nt_views', MAX = 80;
  let rec = null, put = null, busy = 0, gone = null, tm = 0, pen = null, E = null;
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const topY = () => { try { return window.__nqTopY() || 0; } catch (e) { return 28; } };
  const slot = (e, id) => e.r.slots.find(s => s.id === id), fit = w => Math.min(1.6, Math.max(.3, (w - 40) / 794));
  const same = (a, b) => !!a && Math.abs(a.x - b.x) < .01 && Math.abs(a.y - b.y) < .01 && Math.abs(a.scale - b.scale) < 1e-5;
  /* oy＝那一頁的頁首在畫面上的高度；前面加頁、刪頁都不影響 */
  function snap(e, c) {
    const { w, h } = e.r.size, S = e.r.slots; if (!S.length || !w || !h) return null; const wy = (h / 2 - c.y) / c.scale;
    let z = S[0]; for (const s of S) if (s.y <= wy) z = s; else break;
    return { pid: z.id, x: c.x, oy: c.y + z.y * c.scale, s: c.scale, w, h, top: topY() };
  }
  function place(e) {
    const z = rec && slot(e, rec.pid), { w, h } = e.r.size; if (!z || !w || !h) return false;
    let s = rec.s, x = rec.x, y = rec.oy - z.y * s; const y0 = y, first = y0 >= rec.top - 8;   /* 停在整本最上面：跟著工具列下緣 */
    if (first) y = y0 - rec.top + topY();
    if (w !== rec.w) {
      s = Math.min(5, Math.max(.3, rec.s * fit(w) / fit(rec.w)));
      /* 以剛寫的地方為準（還在畫面上的話），不然以畫面中間為準：它在畫面上的相對位置不變 */
      const p = rec.pen, pz = p && slot(e, p.pid); let ax = rec.w / 2, ay = rec.h / 2, on = false;
      if (pz) { const px = rec.x + (pz.x + p.x) * rec.s, py = y0 + (pz.y + p.y) * rec.s; if (px > 0 && px < rec.w && py > rec.top && py < rec.h) { ax = px; ay = py; on = true; } }
      const wx = (ax - rec.x) / rec.s, wy = (ay - y0) / rec.s;
      x = Math.abs(rec.x - rec.w / 2) < 3 ? w / 2 : ax * w / rec.w - wx * s;
      if (!first || (on && y + wy * s > h * .92)) y = ay * h / rec.h - wy * s;
    }
    e.cam = { x, y, scale: s }; return true;
  }
  const quiet = (e, f) => { busy++; try { f(); e.cameraChanged(); } finally { busy--; } put = { ...e.cam }; };
  /* 正在滑去某一頁時換大小：直接當作已經到了，不然會滑到舊大小的位置 */
  const land = e => { const t = window.__nqCamStop && window.__nqCamStop(); if (!t || !rec) return; const o = rec.top, r = snap(e, t); if (r) { r.w = rec.w; r.h = rec.h; r.top = o; rec = r; } };
  /* 正在文字方塊裡打字：輸入框自己跟著紙走（__nqTxPlace）；正在打的那一行被鍵盤蓋住才把紙往上抬剛好夠的一段，鍵盤收起就放回去（記錄沒改） */
  function typing(e) {
    const t = document.getElementById('nqTxEd'); if (!t || !window.__nqTxPlace) return; window.__nqTxPlace();
    const y = parseFloat(t.style.top), line = parseFloat(t.style.fontSize) * 1.55; let low = y + t.offsetHeight;
    if (t.selectionEnd < t.value.length) { const m = t.cloneNode(); m.removeAttribute('id'); m.style.cssText = `${t.style.cssText};position:fixed;left:-9999px;height:0;border:0;overflow:hidden;font-family:${getComputedStyle(t).fontFamily};line-height:1.55;white-space:pre-wrap`; m.value = t.value.slice(0, t.selectionEnd) || 'x'; document.body.append(m); low = Math.min(low, y + m.scrollHeight); m.remove(); }
    const up = Math.min(low + 14 - e.r.size.h, low - line - topY() - 20); if (up <= 0) return;
    quiet(e, () => { e.cam = { ...e.cam, y: e.cam.y - up }; }); window.__nqTxPlace?.();
  }
  function save() {
    clearTimeout(tm); tm = 0; if (!rec || !rec.pages) return;
    try { const { pages, ...r } = rec, ids = new Set(pages.map(p => p.id)); localStorage.setItem(KEY, JSON.stringify([r, ...read().filter(v => v && !ids.has(v.pid))].slice(0, MAX))); } catch (e) {}
  }
  const nbOpen = () => { try { return !!window.__hnqLib().get().currentId; } catch (e) { return true; } };
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  addEventListener('pointerup', ev => {
    if (!E || !rec || ev.pointerType === 'touch' || !E.host.contains(ev.target)) return;
    const b = E.host.getBoundingClientRect(), c = E.cam, x = (ev.clientX - b.left - c.x) / c.scale, y = (ev.clientY - b.top - c.y) / c.scale;
    const z = E.r.slots.find(s => y >= s.y && y <= s.y + s.h); if (!z) return; pen = { pid: z.id, x: x - z.x, y: y - z.y };
    if (same(put, c)) take(E); else rec.pen = pen; tm = tm || setTimeout(save, 600);
  }, true);
  function take(e) { const r = snap(e, e.cam); if (!r) return; rec = r; rec.pen = pen; rec.pages = e.doc.pages; put = { ...e.cam }; gone = null; if (nbOpen()) tm = tm || setTimeout(save, 600); }
  return {
    /* 鏡頭動了：不是我們擺的，就是使用者（或他按的跳頁）決定的 */
    cam(e) { E = e; if (!busy && !same(put, e.cam)) take(e); },
    size(e) { E = e; land(e); if (rec) { quiet(e, () => place(e)); typing(e); } },
    caret: typing,
    /* 打開筆記本：回到上次看的地方；沒看過的從第一頁最上面開始 */
    load(e) {
      E = e; save(); window.__nqCamStop && window.__nqCamStop(); const P = e.doc.pages, ids = new Set(P.map(p => p.id)); gone = null;
      const v = read().find(v => v && ids.has(v.pid) && [v.x, v.oy, v.s, v.w, v.h, v.top].every(Number.isFinite) && v.s > 0 && v.w > 0 && v.h > 0);
      if (v) { rec = { ...v, pages: P }; pen = v.pen || null; quiet(e, () => place(e)); }
      else { rec = put = pen = null; Object.getPrototypeOf(e).fitWidth.call(e); }
    },
    /* 頁面增減、換順序：正在看的那頁留在原位；那頁被刪掉又復原，就回到它 */
    pages(e) {
      if (!rec) return e.cameraChanged(); const g = gone, was = rec.pid;
      if (g && slot(e, g.pid)) { rec = g; gone = null; quiet(e, () => place(e)); }
      else if (slot(e, was)) quiet(e, () => place(e));
      else { const o = rec; e.cameraChanged(); take(e); gone = o; }
      if (rec) rec.pages = e.doc.pages;
    }
  };
})();
