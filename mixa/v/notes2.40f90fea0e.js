
/* ══ 手寫筆記 安裝版（PWA）：取代 claude.ai 的 window.claude ══
   db / assets → 這台平板的 IndexedDB；sample → Claude API（自己的金鑰）；
   mcp("Google Drive") → 北科家教中轉（Apps Script）；downloads → 一般下載。 */
(function () {
  "use strict";
  window.__hnqPWA = true;
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { if (v == null || v === "") localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  };
  /* 第一次設定用的連結：#relay=密碼 （讀完立刻從網址清掉） */
  try {
    var h = location.hash || "";
    var m = h.match(/[#&]relay=([^&]+)/);
    if (m) { LS.set("nqp:relayS", decodeURIComponent(m[1])); history.replaceState(null, "", location.pathname + location.search); }
  } catch (e) {}
  var DEF_RELAY = "https://script.google.com/macros/s/AKfycbyIK8VKl75y9gqwKDqw9j8j-oagcDIF193snl-B756XU0EIRPIiHRRlt8cIz3lxg3FY/exec";
  var CFG = window.__nqpCfg = {
    key: function () { return LS.get("nqp:key", ""); },
    model: function () { return LS.get("nqp:model", "auto"); },
    quickModel: function () { return LS.get("nqp:quick", "same"); },
    relayUrl: function () { return LS.get("nqp:relayU", DEF_RELAY); },
    relayS: function () { return LS.get("nqp:relayS", ""); },
    /* 低延遲畫布只在 Android 開：Chrome 規定透明的低延遲畫布上面不能有別的元件，電腦上整塊會變黑（12/27） */
    lowLat: function () { return /Android/.test(navigator.userAgent) && LS.get("nqp:lowlat", "1") === "1"; },
    LS: LS
  };
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

  /* ── IndexedDB ── */
  var dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open("nqp-store", 1);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains("docs")) d.createObjectStore("docs"); if (!d.objectStoreNames.contains("blobs")) d.createObjectStore("blobs"); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return idb().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(store, mode), s = t.objectStore(store), out;
        var q = fn(s); if (q) q.onsuccess = function () { out = q.result; };
        if (mode === "readwrite" && document.visibilityState === "hidden" && t.commit) try { t.commit(); } catch (e) {} /* 頁面要關了：不等下一輪就提交，不然整筆會被取消 */
        t.oncomplete = function () { res(out); };
        t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error("aborted")); };
      });
    });
  }
  /* 手寫流水帳：每寫完一筆就記一小份（這次多了哪幾筆、少了哪幾筆），整頁存好才刪掉；打開筆記本時把還沒存進去的補回來。
     為什麼：整頁存檔要等停筆 1.5 秒，中間 App 被關掉、當掉、重載，那幾筆就不見（12/22 量到）。
     兩邊都寫：localStorage 在頁面突然被關掉時不會漏；IndexedDB 在整個 App 被系統砍掉時不會漏。 */
  var WK = "nqwal/";
  window.__nqWal = {
    put: function (k, v) {
      var ok = 1; try { localStorage.setItem(WK + k, v); } catch (e) { ok = 0; }
      idb().then(function (d) { var t = d.transaction("docs", "readwrite"); t.objectStore("docs").put(v, WK + k); t.onabort = t.onerror = function () {}; if (t.commit) t.commit(); }).catch(function () {});
      return ok;
    },
    del: function (ks) {
      ks.forEach(function (k) { try { localStorage.removeItem(WK + k); } catch (e) {} });
      if (ks.length) tx("docs", "readwrite", function (s) { ks.forEach(function (k) { s.delete(WK + k); }); }).catch(function () {});
    },
    /* 某本筆記（或全部）留下的流水帳，舊的在前 */
    read: function (nb) {
      var pre = WK + (nb ? nb + "/" : ""), m = {};
      try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf(pre) === 0) m[k] = localStorage.getItem(k); } } catch (e) {}
      return idb().then(function (d) { return new Promise(function (res) {
        var t = d.transaction("docs", "readonly"), c = t.objectStore("docs").openCursor(IDBKeyRange.bound(pre, pre + "\uffff"));
        c.onsuccess = function () { var u = c.result; if (!u) return; if (!(u.key in m)) m[u.key] = u.value; u.continue(); };
        t.oncomplete = t.onerror = t.onabort = function () { res(); };
      }); }).catch(function () {}).then(function () {
        return Object.keys(m).sort().map(function (k) { try { return [k.slice(WK.length), JSON.parse(m[k])]; } catch (e) { return [k.slice(WK.length), null]; } });
      });
    }
  };
  var err = function (code, message, extra) { var e = { code: code, message: message || code }; if (extra) for (var k in extra) e[k] = extra[k]; return e; };
  var clone = function (v) { return v == null ? v : JSON.parse(JSON.stringify(v)); };
  function freeze(o) { if (o && typeof o === "object") { Object.freeze(o); for (var k in o) freeze(o[k]); } return o; }

  /* ── db：只用到 doc(path).get/set/update/delete/onSnapshot ── */
  var subs = {};
  function snap(path, data) {
    var id = path.split("/").pop(), d = data === undefined ? undefined : freeze(clone(data));
    return { id: id, exists: d !== undefined, data: function () { return d; }, metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function notify(path, data) { (subs[path] || []).slice().forEach(function (f) { try { f(snap(path, data)); } catch (e) { console.error(e); } }); }
  function merge(a, b) { for (var k in b) { var v = b[k]; if (v && typeof v === "object" && !Array.isArray(v) && a[k] && typeof a[k] === "object" && !Array.isArray(a[k])) merge(a[k], v); else a[k] = clone(v); } return a; }
  function checkPath(p, even) { var n = String(p).split("/"); if (n.some(function (x) { return !x; }) || (n.length % 2 === 0) !== even) throw new TypeError("bad path " + p); }
  function docRef(path) {
    checkPath(path, true);
    return {
      id: path.split("/").pop(), path: path,
      get: function () { return tx("docs", "readonly", function (s) { return s.get(path); }).then(function (v) { return snap(path, v); }); },
      set: function (data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) return Promise.reject(err("invalid_argument", "body must be an object"));
        var v = clone(data); return tx("docs", "readwrite", function (s) { return s.put(v, path); }).then(function () { notify(path, v); });
      },
      update: function (data) {
        return tx("docs", "readonly", function (s) { return s.get(path); }).then(function (cur) {
          if (cur === undefined) throw err("invalid_argument", "document does not exist");
          var v = merge(cur, data); return tx("docs", "readwrite", function (s) { return s.put(v, path); }).then(function () { notify(path, v); });
        });
      },
      delete: function () { return tx("docs", "readwrite", function (s) { return s.delete(path); }).then(function () { notify(path, undefined); }); },
      acquire: function (o) { return Promise.resolve({ acquired: true, version: 1, holder: o && o.holder, expiresAt: new Date(Date.now() + 30000).toISOString() }); },
      onSnapshot: function (next, onErr) {
        var live = true, f = function (s) { if (live) next(s); };
        (subs[path] = subs[path] || []).push(f);
        this.get().then(f, function (e) { onErr && onErr(err("unavailable", String(e))); });
        return function () { live = false; subs[path] = (subs[path] || []).filter(function (x) { return x !== f; }); };
      },
      collection: function (sub) { return colRef(path + "/" + sub); }
    };
  }
  function colRef(path) {
    checkPath(path, false);
    var q = { path: path, f: [], o: null, l: 0 };
    function mk(q) {
      return {
        path: q.path,
        where: function (a, op, v) { return mk({ path: q.path, f: q.f.concat([[a, op, v]]), o: q.o, l: q.l }); },
        orderBy: function (a, d) { return mk({ path: q.path, f: q.f, o: [a, d || "asc"], l: q.l }); },
        limit: function (n) { return mk({ path: q.path, f: q.f, o: q.o, l: n }); },
        doc: function (id) { return docRef(q.path + "/" + (id || ("d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)))); },
        add: function (data) { var r = this.doc(); return r.set(data).then(function () { return r; }); },
        get: function () {
          var pre = q.path + "/";
          return idb().then(function (d) {
            return new Promise(function (res, rej) {
              var out = [], t = d.transaction("docs", "readonly"), c = t.objectStore("docs").openCursor(IDBKeyRange.bound(pre, pre + "￿"));
              c.onsuccess = function () { var cu = c.result; if (!cu) return; var k = String(cu.key); if (k.slice(pre.length).indexOf("/") < 0) out.push(snap(k, cu.value)); cu.continue(); };
              t.oncomplete = function () { res(out); }; t.onerror = function () { rej(t.error); };
            });
          }).then(function (docs) {
            var ok = function (v, op, w) { switch (op) { case "==": return v === w; case "!=": return v !== w; case "<": return v < w; case "<=": return v <= w; case ">": return v > w; case ">=": return v >= w; case "in": return (w || []).indexOf(v) >= 0; case "not-in": return (w || []).indexOf(v) < 0; case "array-contains": return Array.isArray(v) && v.indexOf(w) >= 0; } return false; };
            docs = docs.filter(function (s) { var d = s.data(); return q.f.every(function (f) { return ok(d[f[0]], f[1], f[2]); }); });
            if (q.o) { var a = q.o[0], dir = q.o[1] === "desc" ? -1 : 1; docs.sort(function (x, y) { var u = x.data()[a], v = y.data()[a]; return u === v ? 0 : (u === undefined ? 1 : v === undefined ? -1 : (u < v ? -1 : 1) * dir); }); }
            if (q.l) docs = docs.slice(0, q.l);
            return { docs: docs, size: docs.length, empty: !docs.length, docChanges: function () { return docs.map(function (d, i) { return { type: "added", doc: d, oldIndex: -1, newIndex: i }; }); }, metadata: { fromCache: false, hasPendingWrites: false } };
          });
        },
        onSnapshot: function (next, onErr) { var live = true; this.get().then(function (s) { live && next(s); }, function (e) { onErr && onErr(err("unavailable", String(e))); }); return function () { live = false; }; }
      };
    }
    return mk(q);
  }
  var DB = Object.freeze({ doc: docRef, collection: colRef });
  var USER = Object.freeze({ id: function () { return Promise.resolve("local"); }, isOwner: function () { return Promise.resolve(true); }, canEdit: function () { return Promise.resolve(true); }, can: function () { return Promise.resolve(true); }, name: function () { return Promise.resolve("我"); } });

  /* ── assets：存在這台平板；/_blob/<id> 由 fetch 攔截 ── */
  var ASSETS = Object.freeze({
    upload: function (blob, o) {
      if (!(blob instanceof Blob)) return Promise.reject(err("invalid_argument", "not a blob"));
      var type = (o && o.type) || blob.type || "application/octet-stream";
      var id = "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      var rec = { blob: blob, type: type, name: blob.name || "", size: blob.size, at: Date.now() };
      return tx("blobs", "readwrite", function (s) { return s.put(rec, id); }).then(function () { return { id: id, url: "/_blob/" + id, sizeBytes: blob.size, contentType: type }; }, function () { throw err("storage", "這台裝置的儲存空間不足"); });
    },
    list: function () {
      return idb().then(function (d) { return new Promise(function (res) { var out = [], t = d.transaction("blobs", "readonly"), c = t.objectStore("blobs").openCursor(); c.onsuccess = function () { var cu = c.result; if (!cu) return; out.push({ id: cu.key, url: "/_blob/" + cu.key, sizeBytes: cu.value.size, contentType: cu.value.type, createdAt: new Date(cu.value.at).toISOString() }); cu.continue(); }; t.oncomplete = function () { res({ assets: out, usage: { files: out.length, bytes: out.reduce(function (a, b) { return a + (b.sizeBytes || 0); }, 0) } }); }; }); });
    },
    delete: function (id) { return tx("blobs", "readwrite", function (s) { return s.delete(id); }); }
  });
  var ofetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      var u = typeof input === "string" ? input : input instanceof URL ? input.href : input && input.url;
      if (u) {
        var p = u.indexOf(location.origin) === 0 ? u.slice(location.origin.length) : u;
        if (p.indexOf("/_blob/") === 0) {
          var id = decodeURIComponent(p.slice(7).split(/[?#]/)[0]);
          return tx("blobs", "readonly", function (s) { return s.get(id); }).then(function (r) {
            if (r) return new Response(r.blob, { status: 200, headers: { "Content-Type": r.type } });
            return new Response("這張圖還在 Claude App 版裡，安裝版沒有", { status: 404 });
          });
        }
      }
    } catch (e) {}
    return ofetch(input, init);
  };

  /* ── downloads ── */
  var DL = Object.freeze({
    save: function (o) {
      var data = o.data instanceof Blob ? o.data : new Blob([o.data], { type: o.type || "application/octet-stream" });
      if (window.NativeDL) return blobToB64(data).then(function (b) { if (!window.NativeDL.save(b, o.filename || "download", data.type || "")) throw err("unavailable", "存檔失敗"); return { ok: true }; });
      var a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = o.filename || "download"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 15000); return Promise.resolve({ ok: true });
    }
  });

  /* ── mcp("Google Drive") → 北科家教中轉 ── */
  function relay(tool, input) {
    var url = CFG.relayUrl(), s = CFG.relayS();
    if (!url || !s) return Promise.reject(err("not_configured", "還沒設定平板中轉密碼（設定 → 寫字手感與備份）"));
    return ofetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ s: s, op: "drive", tool: tool, input: input || {} }) })
      .then(function (r) { if (!r.ok) throw err("tool_error", "中轉 " + r.status, { retryable: true }); return r.json(); })
      .then(function (j) { if (j && j.err) throw err(j.err === "auth" ? "needs_reauth" : "tool_error", "中轉：" + j.err); return { payload: j, content: [] }; });
  }
  var MCP = Object.freeze({
    listTools: function () { return Promise.resolve({ "Google Drive": ["search_files", "create_file", "trash_file", "read_file_content", "download_file_content"] }); },
    callTool: function (server, tool, input) { if (server !== "Google Drive") return Promise.reject(err("server_not_connected", server)); return relay(tool, input); },
    server: function (name) { return Promise.resolve(new Proxy({}, { get: function (_, t) { return function (inp) { return MCP.callTool(name, t, inp).then(function (r) { return r.payload; }); }; } })); }
  });

  /* ── sample → Claude Messages API（瀏覽器直接呼叫，金鑰只存在這台平板） ── */
  var API = "https://api.anthropic.com/v1/messages";
  function blobToB64(b) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1]); }; r.onerror = function () { rej(r.error); }; r.readAsDataURL(b); }); }
  function prepImage(b) {
    /* 縮到約 1.2 百萬像素、轉 JPEG，跟 claude.ai 一樣 */
    return createImageBitmap(b).then(function (bm) {
      var k = Math.min(1, Math.sqrt(1200000 / (bm.width * bm.height))), w = Math.max(1, Math.round(bm.width * k)), h = Math.max(1, Math.round(bm.height * k));
      var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(bm, 0, 0, w, h); bm.close && bm.close();
      return new Promise(function (r) { c.toBlob(r, "image/jpeg", 0.88); });
    }).then(function (j) { return blobToB64(j).then(function (d) { return { type: "image", source: { type: "base64", media_type: "image/jpeg", data: d } }; }); },
      function () { throw err("image_rejected", "圖片讀不出來"); });
  }
  /* 自動選模型：快速工作→Haiku；一般→Sonnet；難的（看整頁解題、批改、證明、推導、長篇、complex）→Opus */
  var HARD = /證明|推導|批改|改作業|看我的|哪一步錯|哪裡錯|錯在|詳解|完整解|一步步|逐步|為什麼|原理|本質|電路|克希荷夫|KCL|KVL|積分|微分方程|矩陣|特徵值|固有值|卡諾|K-?map|狀態圖|有限狀態|時序|觸發器|受力|動量|轉動|出題|模擬考|讀書計畫|小抄|整理|規劃|proof|derive|explain why/i;
  function lastUserText(input) { if (typeof input === "string") return input; for (var i = input.length - 1; i >= 0; i--) if (input[i].role === "user") return String(input[i].content || ""); return ""; }
  function autoModel(o, input, nImg) {
    var tier = o.modelTier || "default"; if (tier === "quick") return ["claude-haiku-5-5", "快速工作"];
    if (tier === "complex") return ["claude-opus-5-5", "困難工作"];
    var t = lastUserText(input), all = typeof input === "string" ? input : input.map(function (m) { return m.content; }).join("\n");
    var tail = t.slice(-1500);
    if (nImg >= 3) return ["claude-opus-5-5", "多頁內容"];
    if (nImg && tail.replace(/\s/g, "").length < 120) return ["claude-opus-5-5", "看整頁解題"];
    if (HARD.test(tail)) return ["claude-opus-5-5", "難題"];
    if (all.length > 24000) return ["claude-opus-5-5", "內容很長"];
    if (!nImg && tail.length < 25 && !(o.tools && o.tools.length)) return ["claude-haiku-5-5", "簡單問題"];
    return ["claude-sonnet-5-6", "一般問題"];
  }
  function pickModel(o, input, nImg) {
    if (o.model && /^claude-/.test(o.model)) return [o.model, "指定"];
    var tier = o.modelTier || "default", main = CFG.model(), q = CFG.quickModel();
    if (main === "auto") return autoModel(o, input, nImg);
    if (tier === "quick" && q !== "same") return [q, "快速工作"];
    return [main, "手動"];
  }
  var MNAME = { "claude-opus-5-5": "Opus 5.5", "claude-sonnet-5-6": "Sonnet 5.6", "claude-haiku-5-5": "Haiku 5.5" };
  function showModel(m, why, o) {
    window.__nqpLast = { model: m, why: why, at: Date.now() };
    if (1) return;
    try { var t = document.getElementById("nqToast"); if (!t) return; t.textContent = "這次用 " + (MNAME[m] || m) + "（" + why + "）"; t.classList.add("on"); clearTimeout(t.__h); t.__h = setTimeout(function () { t.classList.remove("on"); }, 2200); } catch (e) {}
  }
  function pickEffort(o) {
    if (o.effort === "low" || o.effort === "medium" || o.effort === "high") return o.effort;
    return o.modelTier === "quick" ? "low" : o.modelTier === "complex" ? "high" : "medium";
  }
  var SYS = "你在使用者自己的平板手寫筆記 App 裡回答（北科大電子系大一）。一律用繁體中文（台灣用語），不用表情符號。照提示要求的格式回答。";
  function postStream(body, signal, onDelta) {
    var key = CFG.key();
    var headers = { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2026-10-21", "anthropic-dangerous-direct-browser-access": "true" };
    var withFb = /^claude-(opus|sonnet)-5-5$/.test(body.model) && !postStream.noFb;
    var b = JSON.parse(JSON.stringify(body)); if (withFb) { headers["anthropic-beta"] = "server-side-fallback-2026-07-01"; b.fallbacks = "default"; }
    return ofetch(API, { method: "POST", headers: headers, body: JSON.stringify(b), signal: signal }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) {
        var msg = t; try { msg = JSON.parse(t).error.message; } catch (e) {}
        if (r.status === 400 && withFb && /fallback|beta/i.test(msg)) { postStream.noFb = true; return postStream(body, signal, onDelta); }
        var code = r.status === 401 || r.status === 403 ? "not_granted" : r.status === 429 ? "rate_limited" : r.status === 400 ? (/too long|too large|prompt is too/i.test(msg) ? "prompt_too_large" : "invalid_request") : r.status === 413 ? "prompt_too_large" : "upstream_error";
        throw err(code, (r.status === 401 ? "Claude API 金鑰無效或過期：" : "Claude API " + r.status + "：") + msg);
      });
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = "", blocks = [], stop = null, stopDetails = null;
      function handle(ev) {
        if (ev.type === "content_block_start") { var cb = JSON.parse(JSON.stringify(ev.content_block)); if (cb.type === "tool_use") { cb._j = ""; } blocks[ev.index] = cb; }
        else if (ev.type === "content_block_delta") {
          var bl = blocks[ev.index], d = ev.delta; if (!bl) return;
          if (d.type === "text_delta") { bl.text = (bl.text || "") + d.text; onDelta(d.text); }
          else if (d.type === "thinking_delta") bl.thinking = (bl.thinking || "") + d.thinking;
          else if (d.type === "signature_delta") bl.signature = (bl.signature || "") + d.signature;
          else if (d.type === "input_json_delta") bl._j += d.partial_json;
          else if (d.type === "citations_delta") { (bl.citations = bl.citations || []).push(d.citation); }
        }
        else if (ev.type === "content_block_stop") { var b2 = blocks[ev.index]; if (b2 && b2.type === "tool_use") { try { b2.input = b2._j ? JSON.parse(b2._j) : {}; } catch (e) { b2.input = {}; b2._bad = true; } delete b2._j; } }
        else if (ev.type === "message_delta") { if (ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason; if (ev.delta && ev.delta.stop_details) stopDetails = ev.delta.stop_details; }
        else if (ev.type === "error") { throw err(ev.error && ev.error.type === "overloaded_error" ? "upstream_error" : "upstream_error", (ev.error && ev.error.message) || "串流錯誤"); }
      }
      function pump() {
        return rd.read().then(function (x) {
          if (x.done) return { content: blocks.filter(Boolean), stop_reason: stop, stop_details: stopDetails };
          buf += dec.decode(x.value, { stream: true }); var i;
          while ((i = buf.indexOf("\n\n")) >= 0) { var chunk = buf.slice(0, i); buf = buf.slice(i + 2); var line = chunk.split("\n").filter(function (l) { return l.indexOf("data:") === 0; }).map(function (l) { return l.slice(5).trim(); }).join(""); if (line) { var ev; try { ev = JSON.parse(line); } catch (e) { continue; } handle(ev); } }
          return pump();
        });
      }
      return pump();
    });
  }
  function toMessages(input) {
    if (typeof input === "string") { if (!input.trim()) throw err("invalid_request", "empty input"); return [{ role: "user", content: input }]; }
    if (!Array.isArray(input) || !input.length) throw err("invalid_request", "input must be a string or turns");
    var out = [];
    input.forEach(function (t) { var role = t.role === "assistant" ? "assistant" : "user", c = String(t.content || ""); if (!c) return; var last = out[out.length - 1]; if (last && last.role === role) last.content += "\n\n" + c; else out.push({ role: role, content: c }); });
    if (!out.length || out[0].role !== "user" || out[out.length - 1].role !== "user") throw err("invalid_request", "turns must start and end on user");
    return out;
  }
  function run(input, o, asJson) {
    o = o || {};
    if (!CFG.key()) return Promise.reject(err("not_granted", "還沒設定 Claude API 金鑰"));
    var ctl = new AbortController(), sig = o.signal;
    if (sig) { if (sig.aborted) return Promise.reject(err("cancelled", "cancelled")); sig.addEventListener("abort", function () { ctl.abort(); }); }
    var whole = "", sep = "", onText = typeof o.onText === "function" ? o.onText : null;
    var emit = function (d) { if (!d) return; if (!whole.trim() && !d.trim()) { whole += d; return; } var piece = sep + d; sep = ""; whole += piece; if (onText && whole.trim()) { try { onText({ text: whole, delta: piece }); } catch (e) { console.error(e); } } };
    var msgs, effort = pickEffort(o);
    try { msgs = toMessages(input); } catch (e) { return Promise.reject(e); }
    var tools = Array.isArray(o.tools) ? o.tools : null, toolMap = {};
    var apiTools = tools ? tools.map(function (t) { toolMap[t.name] = t; return { name: t.name, description: t.description, input_schema: t.inputSchema || { type: "object", properties: {} } }; }) : null;
    var imgs = o.images ? (o.images instanceof Blob ? [o.images] : Array.prototype.slice.call(o.images)) : [];
    var mw = pickModel(o, input, imgs.length), model = mw[0]; showModel(model, mw[1], o);
    var sys = SYS + (asJson ? "\n你的最後一則回覆會被程式解析：只輸出要求的 JSON 值，不要其他文字。" : "");
    var maxRounds = 8, truncated = false;
    return Promise.all(imgs.slice(0, 20).map(prepImage)).then(function (ib) {
      var last = msgs[msgs.length - 1]; if (ib.length) last.content = ib.concat([{ type: "text", text: last.content }]);
      function round(n) {
        var body = { model: model, max_tokens: 32000, stream: true, system: sys, messages: msgs, output_config: { effort: effort } };
        if (/haiku-4/.test(model)) delete body.output_config;
        if (apiTools) { body.tools = apiTools; if (n >= maxRounds - 1) body.tool_choice = { type: "none" }; }
        return postStream(body, ctl.signal, emit).then(function (res) {
          if (res.stop_reason === "refusal") throw err("refused", "Claude 拒絕回答這個內容");
          if (res.stop_reason === "max_tokens") truncated = true;
          var uses = res.content.filter(function (b) { return b.type === "tool_use"; });
          if (res.stop_reason === "pause_turn") { msgs.push({ role: "assistant", content: res.content }); return round(n + 1); }
          if (!uses.length || res.stop_reason !== "tool_use") return;
          msgs.push({ role: "assistant", content: res.content.map(function (b) { var c = {}; for (var k in b) if (k !== "_bad") c[k] = b[k]; return c; }) });
          if (whole.trim()) sep = "\n\n";
          return Promise.all(uses.map(function (u) {
            var t = toolMap[u.name], tc = new AbortController(); ctl.signal.addEventListener("abort", function () { tc.abort(); }); var tm = setTimeout(function () { tc.abort(); }, 150000);
            if (!t) return { type: "tool_result", tool_use_id: u.id, content: "Error: unknown tool", is_error: true };
            if (u._bad) return { type: "tool_result", tool_use_id: u.id, content: "Error: INVALID_JSON input", is_error: true };
            return Promise.resolve().then(function () { return t.execute(u.input || {}, { signal: tc.signal }); }).then(function (v) {
              var s = typeof v === "string" ? v : JSON.stringify(v === undefined ? null : v); return { type: "tool_result", tool_use_id: u.id, content: (s || "").slice(0, 32768) };
            }, function (e) { return { type: "tool_result", tool_use_id: u.id, content: "Error: " + ((e && e.message) || String(e)), is_error: true }; }).then(function (r) { clearTimeout(tm); return r; });
          })).then(function (results) { msgs.push({ role: "user", content: results }); return round(n + 1); });
        });
      }
      return round(0);
    }).then(function () {
      if (!whole.trim()) throw err("empty_completion", "Claude 沒有回答");
      if (!asJson) return { text: whole, truncated: truncated, modelTierApplied: o.modelTier || "default", modelApplied: o.model ? model : undefined };
      var t = whole.trim(), v, ok = false; if (window.__nqMx && window.__nqMx.json) t = window.__nqMx.json(t);
      var tryP = function (s) { try { v = JSON.parse(s); ok = true; } catch (e) {} };
      tryP(t); if (!ok) { var f = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (f) tryP(f[1].trim()); }
      if (!ok) { var a = t.search(/[\[{]/), b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]")); if (a >= 0 && b > a) tryP(t.slice(a, b + 1)); }
      if (!ok || truncated) throw err("invalid_json", "回覆不是完整的 JSON", { text: whole });
      return v;
    }).catch(function (e) {
      if (ctl.signal.aborted || (e && e.name === "AbortError")) throw err("cancelled", "cancelled", whole ? { text: whole } : null);
      if (e && e.code) { if (whole && e.code !== "refused" && e.text === undefined) e.text = whole; throw e; }
      throw err("upstream_error", "連不到 Claude API：" + ((e && e.message) || e), whole ? { text: whole } : null);
    });
  }
  var SAMPLE = function (input, o) { return run(input, o, false); };
  SAMPLE.json = function (input, o) { return run(input, o, true); };
  SAMPLE.limits = function () { return Promise.resolve({ maxPromptBytes: 262144, images: { maxCount: 20, maxInputBytes: 20000000, mediaTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"] }, tools: { maxCount: 64 }, modelTiers: ["default", "complex", "quick"] }); };
  Object.freeze(SAMPLE);

  var CAPS = { db: DB, user: USER, assets: ASSETS, downloads: DL, mcp: MCP };
  window.claude = Object.freeze({
    use: function (name) {
      if (name === "sample") return Promise.resolve(CFG.key() ? SAMPLE : null);
      return Promise.resolve(CAPS[name] || null);
    }
  });
})();

