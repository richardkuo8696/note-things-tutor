/* iPad 外殼接給網頁的物件，名稱和 Android 版（MainActivity.java 的 addJavascriptInterface）相同，網頁不用改。
   Android 的 NTAuth（Google 登入、雲端硬碟授權）與 NTFolder（選裝置資料夾）iPad 版還沒做：網頁找不到就會自己藏起來或改用通行密碼。 */
(function () {
  var post = function (o) { window.webkit.messageHandlers.shell.postMessage(o); };
  /* 下載：交給系統的分享／儲存畫面。Android 版是同步存檔後回報成功，這裡送出就算成功，學生可以在系統畫面取消 */
  window.NativeDL = { save: function (b64, name, mime) { post({ do: 'save', data: b64, name: name || 'download', mime: mime || '' }); return true; } };
  window.NativeNotes = { printHtml: function (html, name) { post({ do: 'print', html: html, name: name || 'Note Things' }); } };
  window.NativeEdge = { color: function (hex) { post({ do: 'edge', hex: hex }); } };
  /* 筆記只存在這台 iPad：請系統不要在空間不足時清掉 */
  if (window === top) try { navigator.storage.persist(); } catch (e) {}
})();
