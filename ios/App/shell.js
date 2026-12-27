/* WebKit 把 adoptedStyleSheets 也列進 document.styleSheets，Chromium（Android、電腦）不會。
   筆記有幾支程式會把 styleSheets 裡每一條樣式改寫（透明度 0 改成縮到很小、拿掉模糊…），
   v5 之後的樣式放在 adoptedStyleSheets 就是為了不被改寫；在 iPad 上全被改到，檔案頁才會從一個小點冒出來、縮回去。
   → 讓 document.styleSheets 和 Chromium 一樣，只列寫在頁面上的樣式表。 */
(function () {
  var d = Object.getOwnPropertyDescriptor(Document.prototype, 'styleSheets'); if (!d || !d.get) return;
  Object.defineProperty(Document.prototype, 'styleSheets', { configurable: true, enumerable: d.enumerable, get: function () {
    var a = this.adoptedStyleSheets, all = d.get.call(this); if (!a || !a.length) return all;
    var skip = new Set(a), out = Array.from(all).filter(function (s) { return !skip.has(s); });
    if (out.length === all.length) return all;
    out.item = function (i) { return out[i] || null; }; return out;
  } });
})();
/* iPad 外殼接給網頁的物件，名稱和 Android 版（MainActivity.java 的 addJavascriptInterface）相同，網頁不用改。
   Android 的 NTAuth（Google 登入、雲端硬碟授權）與 NTFolder（備份用的資料夾）iPad 版還沒做：網頁找不到就會自己藏起來或改用通行密碼。 */
(function () {
  var post = function (o) { window.webkit.messageHandlers.shell.postMessage(o); };
  /* 下載：交給系統的分享／儲存畫面。Android 版是同步存檔後回報成功，這裡送出就算成功，學生可以在系統畫面取消 */
  window.NativeDL = { save: function (b64, name, mime) { post({ do: 'save', data: b64, name: name || 'download', mime: mime || '' }); return true; } };
  window.NativeNotes = { printHtml: function (html, name) { post({ do: 'print', html: html, name: name || 'Note Things' }); } };
  /* 從其他 App 搬過來：選一個資料夾、只讀（MoveFolder.swift）。清單和檔案用 fetch 拿，所以 list、read 回傳 Promise；read 一次給整個檔 */
  window.NTMove = {
    pick: function () { post({ do: 'movePick' }); },
    clear: function () { post({ do: 'moveClear' }); },
    list: function () { return fetch('/__move/list').then(function (r) { return r.ok ? r.text() : null; }); },
    file: function (id) { return fetch('/__move/file?id=' + encodeURIComponent(id)).then(function (r) { if (!r.ok) throw new Error('讀不到'); return r.blob(); }); }
  };
  window.NativeEdge = { color: function (hex) { post({ do: 'edge', hex: hex }); } };
  /* 筆記只存在這台 iPad：請系統不要在空間不足時清掉 */
  if (window === top) try { navigator.storage.persist(); } catch (e) {}
})();
