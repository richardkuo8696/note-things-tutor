/* 「一條線」測試版載入器：抓目前最新的正式版頁面，只在最後插進 line/line.js 就寫出來。
   不另存一份 3.7 MB 的副本 → 正式版一更新，測試版自動跟上。正式版檔案完全不動。 */
(async () => {
  const get = async u => { const r = await fetch(u, { cache: 'no-cache', credentials: 'same-origin' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
  const add = h => { const i = h.lastIndexOf('</body>'); const s = '<script src="line/line.js?v=1"></' + 'script>'; return i < 0 ? h + s : h.slice(0, i) + s + h.slice(i); };
  const phone = Math.min(screen.width, screen.height) < 600 || /[?&]phone=1/.test(location.search);
  try {
    let h;
    if (window.LINE_PAGE === 'learn') h = add(await get('app-learn.html'));
    else if (phone) h = add(await get('app-phone.html'));
    else { h = await get('app.html'); if (h.split("F.T.src='app-learn.html';").length !== 2) throw new Error('app.html 找不到學習頁'); h = h.replace("F.T.src='app-learn.html';", () => "F.T.src='line-learn.html';"); }
    document.open(); document.write(h); document.close();
  } catch (e) { document.body.textContent = '載入失敗，請重新整理。（' + e.message + '）'; }
})();
