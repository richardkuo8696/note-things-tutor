/* 「一條線」下一版的測試載入器：抓目前最新的正式版頁面，把裡面的 app/line-ui.js 換成 line/line2.js（精簡版）、筆記頁加 line/notes.js。
   不另存一份 3.7 MB 的副本 → 正式版一更新，測試版自動跟上。正式版檔案完全不動。 */
(async () => {
  const get = async u => { const r = await fetch(u, { cache: 'no-cache', credentials: 'same-origin' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
  const LINE = 'line/line2.js?v=4';
  /* gold.js（白金／黑金配色）三頁共用，排在各頁自己的程式前面 */
  const add = (h, page, f) => { const i = h.lastIndexOf('</body>'); const s = '<script>window.LINE_PAGE="' + page + '"</' + 'script>' + ['line/gold.js?v=1', f].map(u => '<script src="' + u + '"></' + 'script>').join(''); return i < 0 ? h + s : h.slice(0, i) + s + h.slice(i); };
  /* 正式版已經有「一條線」（app/line-ui.js）：測試版把它拿掉，換成這裡的下一版 */
  const drop = h => { const a = h.lastIndexOf('<script id="ntLineUi">'); if (a < 0) return h; const b = h.indexOf('</' + 'script>', a); return h.slice(0, a) + h.slice(b + 9); };
  const phone = Math.min(screen.width, screen.height) < 600 || /[?&]phone=1/.test(location.search);
  try {
    let h;
    if (window.LINE_PAGE === 'learn') h = add(drop(await get('app-learn.html')), 'learn', LINE);
    else if (window.LINE_PAGE === 'notes') h = add(await get('app-notes.html'), 'notes', 'line/notes.js?v=3');
    else if (phone) h = add(drop(await get('app-phone.html')), 'phone', LINE);
    else { h = await get('app.html'); if (h.split("F.T.src='app-learn.html';").length !== 2) throw new Error('app.html 找不到學習頁'); h = h.replace("F.T.src='app-learn.html';", () => "F.T.src='line-learn.html';"); h = h.replace("F.N.src='app-notes.html';", () => "F.N.src='line-notes.html';");
      const pal = /P=palOf\(L\);if\(!P\.dark&&\['system','light','dark'\]\.includes\(P\.id\)\)\{[^}]*\}/; if (!pal.test(h)) throw new Error('app.html 找不到預設配色');
      h = h.replace(pal, () => 'P=__ntGold.pal(palOf(L));').replace('<head>', () => '<head><script src="line/gold.js?v=1"></' + 'script>'); }
    document.open(); document.write(h); document.close();
  } catch (e) { document.body.textContent = '載入失敗，請重新整理。（' + e.message + '）'; }
})();
