/* 「家教模式」測試版載入器（做法同 line/boot.js、open/boot.js）：抓目前最新的正式版頁面，在學習頁最後面多放兩支程式。
   正式版檔案完全不動；沒按「家教模式」時，畫面和上課都跟正式版一樣。 */
(async () => {
  const V = '?v=1';
  const get = async u => { const r = await fetch(u, { cache: 'no-cache', credentials: 'same-origin' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
  const tag = f => '<script charset="utf-8" src="tutor/' + f + V + '"></' + 'script>';
  const learn = h => { const t = tag('plan.js') + tag('tutor.js'), i = h.lastIndexOf('</body>'); return i < 0 ? h + t : h.slice(0, i) + t + h.slice(i); };
  const SRC = "F.T.src='app-learn.html';";
  const phone = Math.min(screen.width, screen.height) < 600 || /[?&]phone=1/.test(location.search);
  try {
    let h;
    if (window.TUTOR_PAGE === 'learn') h = learn(await get('app-learn.html'));
    else if (phone) h = learn(await get('app-phone.html'));
    else { const p = (await get('app.html')).split(SRC); if (p.length !== 2) throw new Error('app.html 找不到學習頁'); h = p.join("F.T.src='tutor-learn.html';"); }
    document.open(); document.write(h); document.close();
  } catch (e) { document.body.textContent = '載入失敗，請重新整理。（' + e.message + '）'; }
})();
