/* 「打開就上課」測試版載入器：抓目前最新的正式版頁面，插進 open/ 的兩支程式就寫出來（做法同 line/boot.js）。
   不另存副本 → 正式版一更新，測試版自動跟上。正式版檔案完全不動。
   - open/opener.js 放在最前面：App 還沒載入完，老師就先開口。
   - open/lesson.js 放在最後面：學生回答後接到正常的上課流程，並準備下一次的開場。 */
(async () => {
  const V = '?v=1';
  const get = async u => { const r = await fetch(u, { cache: 'no-cache', credentials: 'same-origin' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };
  const tag = f => '<script charset="utf-8" src="open/' + f + V + '"></' + 'script>';
  const head = h => h.replace('<head>', () => '<head>' + tag('opener.js'));
  const tail = h => { const i = h.lastIndexOf('</body>'); return i < 0 ? h + tag('lesson.js') : h.slice(0, i) + tag('lesson.js') + h.slice(i); };
  /* 剛好出現一次才換；找不到就回 null，由呼叫的地方決定怎麼辦 */
  const once = (h, a, b) => { const p = h.split(a); return p.length === 2 ? p[0] + b + p[1] : null; };
  /* 老師的開場要放進對話紀錄，之後的講解才接得上：把語音轉接層的對話紀錄露出來。正式版改寫過就略過（lesson.js 會改用備註的方式） */
  const HIST = "const G = { hist: [], sid: '', img: null };";
  const lesson = h => tail(once(h, HIST, HIST + ' window.__opG = G;') || h);
  /* 老師開場的畫面先出來，才載入 3.7 MB 的學習頁，兩邊不搶處理器 */
  const SRC = "F.T.src='app-learn.html';F.N.src='app-notes.html';";
  const phone = Math.min(screen.width, screen.height) < 600 || /[?&]phone=1/.test(location.search);
  try {
    let h;
    if (window.OPEN_PAGE === 'learn') h = lesson(await get('app-learn.html'));
    else if (phone) h = head(lesson(await get('app-phone.html')));
    else { h = once(await get('app.html'), SRC, "window.__opHold(()=>{F.T.src='open-learn.html';F.N.src='app-notes.html';});"); if (!h) throw new Error('app.html 找不到學習頁'); h = head(h); }
    document.open(); document.write(h); document.close();
  } catch (e) { document.body.textContent = '載入失敗，請重新整理。（' + e.message + '）'; }
})();
