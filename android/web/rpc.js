/* Note Things：兩個頁面（筆記、學習）之間的訊息通道。
   外殼提供 NativeMode.post(json)：把訊息送到另一個頁面的 window.__ntMsg(obj)。
   NT.on(type, handler)：接收；handler 可回傳值或 Promise，會自動回覆。
   NT.call(type, data, timeoutMs)：送出並等回覆（Promise）。 */
(function () {
  if (window.NT) return;
  var H = {}, P = {}, seq = 0;
  var native = function () { return window.NativeMode || null; };
  var post = function (o) { var n = native(); if (!n || !n.post) throw new Error('不在 Note Things App 裡'); n.post(JSON.stringify(o)); };
  window.NT = {
    inApp: function () { return !!(native() && native().post); },
    mode: function () { try { return native().current(); } catch (e) { return ''; } },
    go: function (m) { try { native().go(m); } catch (e) {} },
    on: function (type, fn) { H[type] = fn; },
    send: function (type, data) { post({ t: type, d: data }); },
    call: function (type, data, ms) {
      return new Promise(function (res, rej) {
        var id = 'm' + Date.now().toString(36) + (++seq);
        var to = setTimeout(function () { delete P[id]; rej(new Error('另一邊沒有回應')); }, ms || 30000);
        P[id] = { res: res, rej: rej, to: to };
        try { post({ t: type, d: data, id: id }); } catch (e) { clearTimeout(to); delete P[id]; rej(e); }
      });
    }
  };
  window.__ntMsg = function (o) {
    try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { return; }
    if (!o) return;
    if (o.re) { var p = P[o.re]; if (!p) return; delete P[o.re]; clearTimeout(p.to); if (o.ok) p.res(o.d); else p.rej(new Error(o.err || '失敗')); return; }
    var fn = H[o.t];
    var reply = function (ok, d, err) { if (o.id) { try { post({ re: o.id, ok: ok, d: d, err: err }); } catch (e) {} } };
    if (!fn) { reply(false, null, '不支援：' + o.t); return; }
    Promise.resolve().then(function () { return fn(o.d); }).then(function (d) { reply(true, d === undefined ? null : d); }, function (e) { reply(false, null, String(e && e.message || e)); });
  };
  /* 外殼切換模式時會呼叫（notes / tutor / split） */
  window.__ntMode = function (m) {
    try { document.documentElement.dataset.ntMode = m; document.dispatchEvent(new CustomEvent('nt-mode', { detail: m })); } catch (e) {}
  };
})();
