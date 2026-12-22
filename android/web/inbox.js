/* Note Things：收 Claude 送來的講義（12/22 Richard：在 Claude App 生成講義，直接匯入平板）。
   Claude 連接器（qwen-relay/mcp.js）把講義文字放在伺服器收件匣；檔案頁開著時每 30 秒看一次，
   拿到就用「一鍵生成講義」同一套排版（他選的那款）畫成 PDF、變成筆記本。這裡不呼叫 AI，不花點數。
   只在檔案頁開著時收：匯入會切換筆記庫和目前的筆記本，正在寫字時不能動。
   每台裝置各收一次：收過的編號記在 localStorage nt_inbox_done，就算回報失敗也不會重複匯入。 */
(function () {
  var EVERY = 30000, TRIES = 3, busy = false, last = 0, tries = {};
  var T = function () { try { var f = parent !== window && parent.document.getElementById('fT'); return f && f.contentWindow; } catch (e) { return null; } };
  var srv = function () { var w = T(); return window.__ntSrv || (w && w.__ntSrv) || null; };
  var get = function (k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  var dev = function () { var d = get('nt_inbox_dev', ''); if (!d) { d = 'd' + Array.from(crypto.getRandomValues(new Uint8Array(12))).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(''); put('nt_inbox_dev', d); } return d; };
  var name = function () { return location.hostname === 'appassets.androidplatform.net' ? '平板' : '網頁版'; };
  var api = async function (path, body) {
    var s = srv(), r = await fetch(s.base + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ authorization: 'Bearer ' + s.token() }, body ? { 'content-type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error('伺服器回 ' + r.status); return r.json();
  };
  var ack = function (id, err) { return api('/inbox/ack', { id: id, dev: dev(), name: name(), err: err || '' }).catch(function () {}); };
  var ready = function () {
    var w = T(), s = srv();
    return document.visibilityState === 'visible' && window.__ntFiles && window.__ntFiles.shown() && window.__ntFilesApi && window.__hnqImportFiles && window.__ntHandout && !window.__ntHandout.running()
      && s && s.token() && w && w.MathJax && w.MathJax.tex2svg;   /* 數學式要靠學習頁的 MathJax，還沒載好就等下一輪 */
  };
  var one = async function (it) {
    var H = window.__ntHandout, a = window.__ntFilesApi, title = String(it.title || '講義');
    a.toast('Claude 送來「' + title + '」，排版中…');
    var html = H._mark(String(it.content || '')), set = get('nt_ho_set', {});
    var out = await H._layout(html, title, null, null, { lay: set.lay || 'book' });
    if (!window.__ntFiles.shown()) return false;   /* 排版途中開了筆記：先不匯入，下次打開檔案頁再收 */
    await a.importToNotes([new File([out.pdf], title.replace(/[\\/:*?"<>|]/g, '_') + '.pdf', { type: 'application/pdf' })], it.subject || '學習講義');
    return out.jpgs.length;
  };
  var pull = async function () {
    if (busy || !ready()) return; busy = true; last = Date.now();
    try {
      var j = await api('/inbox?dev=' + dev());
      for (var i = 0; i < (j.items || []).length; i++) {
        var it = j.items[i], done = get('nt_inbox_done', []);
        if (done.indexOf(it.id) >= 0) { await ack(it.id); continue; }
        try {
          var n = await one(it); if (n === false) break;
          done.push(it.id); put('nt_inbox_done', done.slice(-300)); await ack(it.id);
          window.__ntFilesApi.toast('已加入筆記「' + (it.subject || '學習講義') + '」：' + it.title + '（' + n + ' 頁）');
        } catch (e) {
          console.warn('[收件匣]', e); tries[it.id] = (tries[it.id] || 0) + 1;
          if (tries[it.id] >= TRIES) { await ack(it.id, String(e && e.message || e)); window.__ntFilesApi.toast('「' + it.title + '」加入失敗：' + (e && e.message || e)); }
        }
      }
    } catch (e) {}   /* 沒網路：下一輪再試 */
    busy = false;
  };
  var run = function () { if (!navigator.locks) return pull(); return navigator.locks.request('nt-inbox', { ifAvailable: true }, function (l) { return l ? pull() : null; }); };   /* 同一台開兩個分頁也只收一次 */
  setInterval(function () { if (Date.now() - last >= EVERY) run(); }, 3000);
  window.__ntInbox = { pull: run };
})();
