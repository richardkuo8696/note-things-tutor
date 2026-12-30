
/* Note Things：收 Claude 送來的講義（12/22 Richard：在 Claude App 生成講義，直接匯入平板）。
   Claude 連接器（qwen-relay/mcp.js）把講義文字放在伺服器收件匣；檔案頁開著時每 30 秒看一次，
   拿到就用「一鍵生成講義」同一套排版（他選的那款）畫成 PDF、變成筆記本。這裡不呼叫 AI，不花點數。
   12/25 起不用停在檔案頁（Richard：一邊寫或開著那本時也能直接操作）：改頁面走 notes/index.html 的 __hnqEdit／__hnqAdd，
   開著的那本當場更新、沒開的在背景存檔，都不換筆記本、不搶畫面。
   12/22 之後也負責「讓 Claude 看和操作 App」：連接過的帳號，App 開著時每 4 秒問一次有沒有要做的動作（剛做過一個就改 1 秒），做完把結果送回。
   邊寫邊批改：wait_for_writing 等他停筆就把那頁的圖送回去，mark_page 用紅筆寫在頁面上。
   Claude 的筆跡 style.ai＝1、文字框 ai＝true，和他寫的分得開，clear_marks 一次清掉。不提供永久刪除。
   每台裝置各收一次：收過的編號記在 localStorage nt_inbox_done，就算回報失敗也不會重複匯入。 */
(function () {
  var EVERY = 30000, FAST = 4000, HOT = 1000, hotT = 0, linked = false, TRIES = 3, busy = false, last = 0, tries = {};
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
    return document.visibilityState === 'visible' && window.__ntFilesApi && window.__hnqAdd && libReady() && window.__ntHandout && !window.__ntHandout.running()
      && s && s.token() && w && w.MathJax && w.MathJax.tex2svg;   /* 數學式要靠學習頁的 MathJax，還沒載好就等下一輪 */
  };
  var pdfPages = async function (out, title) { var f = new File([out.pdf], title.replace(/[\\/:*?"<>|]/g, '_') + '.pdf', { type: 'application/pdf' }); return { f: f, pages: await window.__hnqFilePages([f]) }; };
  var one = async function (it) {
    var H = window.__ntHandout, title = String(it.title || '講義'), sub = clip(it.subject, 20) || '學習講義';
    say('Claude 送來「' + title + '」，排版中…'); await penUp();
    var out = await H._layout(H._mark(String(it.content || '')), title, null, null, { lay: get('nt_ho_set', {}).lay || 'book' }), q = await pdfPages(out, title);
    await window.__hnqAdd(LK.note, { title: title, subjectId: await folderId('note', sub), pages: q.pages });
    if (window.__ntMerge) try { window.__ntMerge.share([q.f], sub); } catch (e) {}
    return q.pages.length;
  };

  /* ---------- Claude 要做的動作 ---------- */
  var LK = { note: 'library', quiz: 'library-quiz' }, clip = function (t, n) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, n || 60); };
  /* 他一直寫的時候 Chromium 會把計時器往後推好幾秒（量到 7 秒），畫格不會：短的等待兩個都看，先到先算 */
  var wait = function (ms) { return new Promise(function (r) { var t = performance.now() + ms, on = true, end = function () { if (on) { on = false; r(); } }; setTimeout(end, ms); if (ms < 300) (function f() { if (!on) return; if (performance.now() >= t) end(); else requestAnimationFrame(f); })(); }); };
  var say = function (t) { if (filesOn()) window.__ntFilesApi.toast(t); else if (window.__hnqUI) window.__hnqUI.set(function (x) { return Object.assign({}, x, { toast: { id: Date.now() + Math.random(), text: t } }); }); };
  var ED = function () { return window.__hnqEditor && window.__hnqEditor(); }, now = function () { return performance.now(); };
  var quiet = function (ms) { var e = ED(); return !(e && e.draft) && now() - (window.__nqPenT || -1e9) > ms; };
  var penUp = async function () { for (var i = 0; i < 40 && !quiet(500); i++) await wait(100); };   /* 盡量挑停筆 0.5 秒的空檔；他一直寫就只等 4 秒，之後在兩筆中間改（__hnqEdit 不會切斷正在寫的那一筆） */
  var filesOn = function () { return !!(window.__ntFiles && window.__ntFiles.shown()); };
  var LB = function () { return window.__hnqLibApi; }, libReady = function () { var l = window.__hnqLib && window.__hnqLib().get(); return !!(LB() && LB().key() && l && l.ready && l.status !== 'loading' && l.index); };
  var libs = async function () {   /* 筆記、出題兩個庫的目錄：開著的那個用記憶體裡的，另一個讀存檔 */
    var cur = LB().key(), out = {};
    for (var k in LK) out[k] = LK[k] === cur ? window.__hnqLib().get().index : await LB().peek(LK[k]);
    return out;
  };
  var find = async function (id) {
    var L = await libs();
    for (var k in L) { var n = L[k] && (L[k].notebooks || []).find(function (x) { return x.id === id; }); if (n) return { lib: k, n: n, ix: L[k], cur: LK[k] === LB().key() }; }
    throw new Error('找不到這本筆記，請重新 list_notebooks');
  };
  var use = async function (lib) { if (LB().key() !== LK[lib] && !(await window.__ntFilesApi.switchTo(lib))) throw new Error('切換筆記庫失敗'); };
  var idx = function () { return window.__hnqLib().get().index; }, curId = function () { return window.__hnqLib().get().currentId; };
  var index = function (lib, fn) { return window.__hnqIndex(LK[lib], fn); };
  var patch = function (lib, id, p) { return index(lib, function (ix) { return Object.assign({}, ix, { notebooks: ix.notebooks.map(function (n) { return n.id === id ? Object.assign({}, n, p) : n; }) }); }); };
  var folderId = async function (lib, nm) {
    var id = 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    await index(lib, function (ix) {
      var ex = ix.subjects.find(function (x) { return x.name === nm; }); if (ex) { id = ex.id; return ix; }
      return Object.assign({}, ix, { subjects: ix.subjects.concat([{ id: id, name: nm, color: '#4d9bff', paper: null, penId: null, folders: [] }]) });
    });
    return id;
  };
  var pagesOf = async function (id, disk) { var ps = await window.__hnqLoadNb(id, disk); if (!ps || !ps.length) throw new Error('讀不到這本的頁面'); return ps; };
  var pick1 = function (ps, k) { if (!ps[k - 1]) throw new Error('沒有第 ' + k + ' 頁，這本共 ' + ps.length + ' 頁'); return ps[k - 1]; };
  var edit = async function (lib, id, fn) { if (id === curId()) await penUp(); return window.__hnqEdit(id, LK[lib], fn); };
  var hasAll = function (ids) { return function (p) { return !ids.has(p.id); }; };
  var openNb = async function (id) {
    var l = window.__hnqLib().get(); if (l.currentId !== id) await window.__hnqOpen(id);
    l = window.__hnqLib().get(); if (l.currentId !== id || l.status === 'error') throw new Error('打不開這本筆記');
    var ed = window.__hnqEditor && window.__hnqEditor(); if (!ed) throw new Error('筆記畫面還沒準備好'); return ed;
  };
  var alive = function (f) { if (f.n.trashedAt) throw new Error('這本在垃圾桶裡，請先還原'); return f; };
  var b64 = function (blob) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = no; r.readAsDataURL(blob); }); };
  var pageJpg = async function (p, max) {   /* 縮到放得進回傳上限 */
    var SZ = [[1600, .82], [1400, .75], [1200, .7], [1000, .6]], s = '';
    for (var i = 0; i < SZ.length; i++) { var b = await window.__hnqPageImg(p, SZ[i][0], 'image/jpeg', SZ[i][1]); if (!b) throw new Error('頁面畫不出來'); s = await b64(b); if (s.length <= max) return s; }
    throw new Error('這頁圖片太大');
  };
  var clone = function (p) { var id = crypto.randomUUID(); return Object.assign({}, p, { id: id, paper: JSON.parse(JSON.stringify(p.paper || {})), strokes: (p.strokes || []).map(function (t) { return Object.assign({}, t, { id: crypto.randomUUID(), pageId: id }); }) }); };
  /* 從存檔重讀，確認這些頁真的存進那本（手寫、底圖、文字框都要在） */
  var onDisk = async function (id, want) {
    var m = {}; (await pagesOf(id, true)).forEach(function (p) { m[p.id] = p; });
    return want.every(function (p) { var q = m[p.id]; return q && same(p, q) && sig(q) === sig(p); });
  };
  var sig = function (p) { var r = p.paper || {}; return JSON.stringify([r.color, r.pattern, (r.template && r.template.blocks || []).map(function (b) { return [b.kind, b.text || '', b.src || '', !!b.ai]; })]); };
  var same = function (p, q) { var n = function (x) { return (x.strokes || []).reduce(function (t, k) { return t + k.points.length; }, 0); }; return (p.strokes || []).length === (q.strokes || []).length && n(p) === n(q) && (p.background || {}).src === (q.background || {}).src; };
  /* 頁面換了編號，跟著頁面的另外兩份資料也抄過去：版本紀錄（IndexedDB nq-hist）、AI 讀過的搜尋關鍵字 */
  var carry = async function (pairs, from, to) {
    try {
      var a = get('nq:pidx:' + from, {}), b = get('nq:pidx:' + to, {}), hit = false;
      pairs.forEach(function (x) { if (a[x[0]]) { b[x[1]] = a[x[0]]; hit = true; } }); if (hit) put('nq:pidx:' + to, b);
      await new Promise(function (ok) {
        var q = indexedDB.open('nq-hist', 1); q.onupgradeneeded = function () { q.result.createObjectStore('snaps'); }; q.onerror = q.onblocked = ok;
        q.onsuccess = function () {
          var d = q.result, t = d.transaction('snaps', 'readwrite'), st = t.objectStore('snaps'), end = function () { d.close(); ok(); }; t.oncomplete = t.onerror = t.onabort = end;
          pairs.forEach(function (x) { var g = st.get(x[0]); g.onsuccess = function () { if (g.result) st.put(g.result, x[1]); }; });
        };
      });
    } catch (e) { console.warn('[搬頁] 版本紀錄沒跟過去', e); }
  };
  var span = function (at, n) { return n > 1 ? '第 ' + (at + 1) + '～' + (at + n) + ' 頁' : '第 ' + (at + 1) + ' 頁'; };
  /* Claude 看到哪裡：每本記住每頁有哪些他寫的筆跡，之後多了、少了就知道是新寫的 */
  var seen = {}, W = null, toldT = 0, mine = function (s) { return !(s.style && s.style.ai); };
  var here = function () {
    var l = window.__hnqLib().get(), ed = ED(), id = l.currentId; if (!id || !ed || l.status === 'loading') throw new Error('使用者還沒打開任何筆記本');
    var n = l.index.notebooks.find(function (x) { return x.id === id; }) || {}; return { id: id, name: clip(n.title) || '未命名', ps: ed.doc.pages, k: Math.min(Math.max(0, ed.pageIndex || 0), ed.doc.pages.length - 1) };
  };
  var look = function (id) { var m = new Map(); ED().doc.pages.forEach(function (p) { m.set(p.id, { r: p.strokes, s: new Set(p.strokes.filter(mine).map(function (x) { return x.id; })) }); }); seen[id] = m; };
  var changed = function (id, ps) {
    var out = []; ps.forEach(function (p, i) {
      var o = seen[id].get(p.id); if (o && o.r === p.strokes) return; var ink = p.strokes.filter(mine), had = o ? o.s : new Set(), add = ink.filter(function (s) { return !had.has(s.id); }), gone = had.size - (ink.length - add.length); if (!add.length && !gone) return;
      var x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0, last = ''; add.forEach(function (s) { if (String(s.createdAt) > last) last = String(s.createdAt); s.points.forEach(function (q) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); });
      var pc = function (v, m) { return Math.max(0, Math.min(100, Math.round(v / m * 100))); }, W0 = p.width || 794, H0 = p.height || 1123;
      out.push({ p: p, i: i, last: last, what: add.length ? '（新寫的在 x ' + pc(x0, W0) + '～' + pc(x1, W0) + '、y ' + pc(y0, H0) + '～' + pc(y1, H0) + '）' : '（只擦掉了一些）' });
    });
    return out.sort(function (a, b) { return a.last < b.last ? 1 : -1; });
  };
  var marksOn = function (p) { var b = p.paper.template && p.paper.template.blocks || []; return p.strokes.some(function (s) { return s.style && s.style.ai === 1; }) || b.some(function (x) { return x.ai; }) ? '，上面已有 Claude 的紅色批改' : ''; };
  /* 一個批改 → 紅筆筆跡或紅字文字框。座標是頁面的百分比 */
  var draw = function (m, p, st, bx) {
    var PW = p.width || 794, PH = p.height || 1123, small = m.type === 'check' || m.type === 'cross', x = m.x / 100 * PW, y = m.y / 100 * PH;
    var w = m.w ? m.w / 100 * PW : small ? 26 : m.type === 'text' ? Math.min(320, PW - x - 12) : 120, h = m.h ? m.h / 100 * PH : small ? 26 : 40, L = [];
    w = Math.max(8, Math.min(w, PW - x)); h = Math.max(8, Math.min(h, PH - y));
    if (m.type === 'text') {
      var tx = String(m.text || '').trim(), sz = m.size || 18; if (!tx) throw new Error('text 要有文字'); if (w < 60) throw new Error('文字太靠右邊，x 請小一點');
      var per = Math.max(4, Math.floor(w / (sz * 1.02))), rows = tx.split('\n').reduce(function (t, l) { return t + Math.max(1, Math.ceil(l.length / per)); }, 0), hh = rows * sz * 1.55 + 4;
      if (y + hh > PH) y = Math.max(0, PH - hh);
      bx.push({ kind: 'text', x: x / PW, y: y / PH, w: w / PW, h: Math.min(hh, PH) / PH, text: tx, accent: false, size: sz, ai: true }); return;
    }
    if (m.type === 'check') L = [[[0, .55], [.36, 1], [1, 0]]];
    else if (m.type === 'cross') L = [[[0, 0], [1, 1]], [[1, 0], [0, 1]]];
    else if (m.type === 'underline') L = [[[0, 0], [1, 0]]];
    else { var o = []; for (var i = 0; i <= 40; i++) { var g = -2 + i / 40 * Math.PI * 2.08; o.push([.5 + .5 * Math.cos(g), .5 + .5 * Math.sin(g)]); } L = [o]; }
    L.forEach(function (l) {
      var pt = []; l.forEach(function (q, i) { var k = i && l.length < 9 ? 10 : 1, a = l[i - 1]; for (var j = 1; j <= k; j++) { var u = k > 1 ? j / k : 1; pt.push({ x: Math.max(0, Math.min(PW, x + w * (a && k > 1 ? a[0] + (q[0] - a[0]) * u : q[0]))), y: Math.max(0, Math.min(PH, y + h * (a && k > 1 ? a[1] + (q[1] - a[1]) * u : q[1]))), p: .5 }); } });
      st.push({ id: crypto.randomUUID(), pageId: p.id, kind: 'pen', style: { brush: 'ballpoint', color: '#e5372b', width: 2.6, opacity: 1, thinning: 0, smoothing: .5, streamline: .3, ai: 1 }, points: pt, createdAt: new Date().toISOString() });
    });
  };
  var OP = {
    list_notebooks: async function (a) {
      var L = await libs(), out = [], cur = window.__hnqLib().get().currentId;
      for (var k in L) {
        var ix = L[k]; if (!ix) continue; var nm = {}; (ix.subjects || []).forEach(function (x) { nm[x.id] = x.name; });
        var ns = (ix.notebooks || []).filter(function (n) { return !!n.trashedAt === !!a.trash; });
        out.push('【' + (k === 'quiz' ? '出題' : '筆記') + '】' + (a.trash ? '垃圾桶 ' : '資料夾：' + ((ix.subjects || []).map(function (x) { return clip(x.name); }).join('、') || '無') + '；') + ns.length + ' 本');
        ns.sort(function (x, y) { return new Date(y.updatedAt) - new Date(x.updatedAt); }).slice(0, 400).forEach(function (n) { out.push('- ' + n.id + '｜' + (clip(n.title) || '未命名') + '｜' + clip(nm[n.subjectId] || '未分類') + '｜' + (n.pageCount || 0) + ' 頁｜' + new Date(n.updatedAt).toLocaleString('zh-TW', { hour12: false }) + (n.id === cur ? '｜目前開著' : '')); });
      }
      return { text: out.join('\n') };
    },
    read_pages: async function (a) {
      var f = await find(a.notebook), ps = await pagesOf(a.notebook);
      var im = []; for (var i = 0; i < a.pages.length; i++) im.push(await pageJpg(pick1(ps, a.pages[i]), 900000 / a.pages.length));
      return { text: '「' + clip(f.n.title) + '」第 ' + a.pages.join('、') + ' 頁，共 ' + ps.length + ' 頁。', images: im };
    },
    open_notebook: async function (a) {
      var f = alive(await find(a.notebook)); await penUp(); await use(f.lib); var ed = await openNb(a.notebook), n = ed.doc.pages.length, k = Math.min(a.page || 1, n);
      if (filesOn()) window.__ntFiles.hide(); if (a.page) { await wait(600); ed.goToPage(k - 1); }
      return { text: '已在裝置的筆記畫面打開「' + clip(f.n.title) + '」' + (a.page ? '第 ' + k + ' 頁' : '') + '。' };
    },
    update_notebook: async function (a) {
      var f = alive(await find(a.notebook)), p = {}; if (a.title === undefined && a.folder === undefined && a.description === undefined) throw new Error('沒有要改的內容');
      if (a.title !== undefined) { p.title = clip(a.title); if (!p.title) throw new Error('名稱不能空白'); }
      if (a.folder !== undefined) { var nm = clip(a.folder, 20); p.subjectId = nm ? await folderId(f.lib, nm) : null; p.folder = null; }
      if (a.description !== undefined) p.description = String(a.description).trim().slice(0, 500);
      await patch(f.lib, a.notebook, p); return { text: '已更新「' + (p.title || clip(f.n.title)) + '」' + (a.folder !== undefined ? '，在「' + (clip(a.folder, 20) || '未分類') + '」' : '') + '。', say: '已更新「' + (p.title || clip(f.n.title)) + '」' };
    },
    update_folder: async function (a) {
      var nm = clip(a.name, 20), to = clip(a.rename_to, 20);
      if (a.color !== undefined && !/^#[0-9a-f]{6}$/i.test(a.color)) throw new Error('color 要寫成 #rrggbb');
      var paint = function (k, n1) { return a.color ? index(k, function (ix) { return Object.assign({}, ix, { subjects: ix.subjects.map(function (x) { return x.name === n1 ? Object.assign({}, x, { color: a.color }) : x; }) }); }) : null; };
      var L = await libs(), has = ['note', 'quiz'].filter(function (k) { return L[k] && (L[k].subjects || []).some(function (x) { return x.name === nm; }); });
      if (a.rename_to === undefined) { if (!has.length) { await folderId('note', nm); has = ['note']; } for (var i = 0; i < has.length; i++) await paint(has[i], nm); return { text: '已有資料夾「' + nm + '」' + (a.color ? '，顏色改好了' : '') + '。', say: a.color ? '資料夾「' + nm + '」換了顏色' : '已建立資料夾「' + nm + '」' }; }
      var lib = ['note', 'quiz'].find(function (k) { return L[k] && (L[k].subjects || []).some(function (x) { return x.name === nm; }); });
      if (!lib) throw new Error('沒有「' + nm + '」這個資料夾'); if (L[lib].subjects.some(function (x) { return x.name === to; })) throw new Error('已經有「' + to + '」了');
      await index(lib, function (ix) { return Object.assign({}, ix, { subjects: ix.subjects.map(function (x) { return x.name === nm ? Object.assign({}, x, { name: to }) : x; }) }); }); await paint(lib, to);
      return { text: '資料夾「' + nm + '」改名為「' + to + '」。', say: '資料夾改名為「' + to + '」' };
    },
    add_pages: async function (a) {
      var f = alive(await find(a.notebook)), nm = clip(f.n.title) || '未命名', at = 0, add;
      if ((a.content === undefined) === (a.blank === undefined)) throw new Error('content 和 blank 要填一個');
      if (a.blank === undefined) {
        var H = window.__ntHandout, w = T(); if (!H || H.running() || !(w && w.MathJax && w.MathJax.tex2svg)) throw new Error('排版還沒準備好，請等幾秒再試');
        await penUp(); add = (await pdfPages(await H._layout(H._mark(a.content), clip(f.n.title) || '補充', null, null, { lay: get('nt_ho_set', {}).lay || 'book' }), '補充')).pages;
      }
      await edit(f.lib, a.notebook, function (ps) {
        at = a.after === undefined ? ps.length : Math.min(a.after, ps.length);
        if (!add) { var pp = (ps[Math.max(0, at - 1)] || ps[0]).paper; add = []; for (var i = 0; i < a.blank; i++) add.push(window.__hnqBlank(Object.assign({}, pp, { template: null }))); }
        return ps.slice(0, at).concat(add, ps.slice(at));
      });
      return { text: '已加 ' + add.length + ' 頁到「' + nm + '」，在' + span(at, add.length) + '。', at: at + 1, say: '「' + nm + '」加了 ' + add.length + ' 頁' };
    },
    /* 搬頁／複製頁。跨筆記本的順序：先把複本存進目的地 → 從存檔重讀確認 → 才移除原頁。
       哪一步中斷，原頁都還在，最多是兩邊各有一份。 */
    move_pages: async function (a) {
      var f = alive(await find(a.notebook)), neu = a.new_title !== undefined, to = a.to_notebook || a.notebook, nm = clip(f.n.title) || '未命名';
      if (neu && a.to_notebook) throw new Error('to_notebook 和 new_title 只能填一個');
      if (a.folder !== undefined && !neu) throw new Error('folder 只在用 new_title 建新筆記本時填；整本換資料夾用 update_notebook');
      if (new Set(a.pages).size !== a.pages.length) throw new Error('pages 裡有重複的頁碼');
      var g = neu ? null : alive(await find(to)), n = a.pages.length, pg = '第 ' + a.pages.join('、') + ' 頁', at = 0;

      if (!neu && to === a.notebook) {   /* 同一本：調順序，或就地複製。一次改動，那本開著時按復原就回來 */
        var from = [], put1 = [];
        await edit(f.lib, to, function (ps) {
          from = a.pages.map(function (k) { return pick1(ps, k); }); put1 = a.copy ? from.map(clone) : from; var ids = new Set(from.map(function (p) { return p.id; }));
          var cut = a.after === undefined ? (a.copy ? Math.max.apply(null, a.pages) : ps.length) : Math.min(a.after, ps.length);
          var keep = function (p) { return a.copy || !ids.has(p.id); }, head = ps.slice(0, cut).filter(keep), want = head.concat(put1, ps.slice(cut).filter(keep)); at = head.length;
          return want.some(function (p, i) { return p !== ps[i]; }) ? want : ps;
        });
        if (a.copy) await carry(from.map(function (p, i) { return [p.id, put1[i].id]; }), to, to);
        return { text: '「' + nm + '」原本的' + pg + (a.copy ? '複製了一份，在' : '現在是') + span(at, n) + '。', say: '「' + nm + '」已' + (a.copy ? '複製 ' + n + ' 頁' : '調整頁面順序') };
      }

      if (a.notebook === curId()) await penUp();
      var src = await pagesOf(a.notebook), pick = a.pages.map(function (k) { return pick1(src, k); }), ids = new Set(pick.map(function (p) { return p.id; })), cp = pick.map(clone), title = '';
      if (neu) {
        title = clip(a.new_title); if (!title) throw new Error('名稱不能空白');
        var fd = a.folder === undefined ? null : clip(a.folder, 20), sid = fd === null ? f.n.subjectId : fd ? await folderId(f.lib, fd) : null;
        to = await window.__hnqAdd(LK[f.lib], { title: title, subjectId: sid, pages: cp });
      } else {
        title = clip(g.n.title) || '未命名';
        try { await edit(g.lib, to, function (old) { at = a.after === undefined ? old.length : Math.min(a.after, old.length); return old.slice(0, at).concat(cp, old.slice(at)); }); }
        catch (e) { throw new Error('存進「' + title + '」失敗（' + (e && e.message || e) + '）。原本的頁都還在，沒有動；「' + title + '」可能多出幾頁'); }
      }
      await carry(pick.map(function (p, i) { return [p.id, cp[i].id]; }), a.notebook, to);
      if (!(await onDisk(to, cp))) throw new Error('「' + title + '」裡的頁核對不過。原本的頁都還在，沒有動；「' + title + '」可能多出幾頁');
      var where = '「' + title + '」' + span(at, n) + '（編號 ' + to + '）', back = ' 要復原：從那本把' + span(at, n) + '搬回 ' + a.notebook + '。';
      if (a.copy) return { text: '已把「' + nm + '」' + pg + '複製到' + where + '。', say: '已複製 ' + n + ' 頁到「' + title + '」' };

      if (src.length === n) {   /* 整本都搬走：原本那本整本進垃圾桶，頁面都還在裡面 */
        try { await OP.trash_notebook({ notebook: a.notebook }); } catch (e) { return { text: '頁面已在' + where + '。原本那本沒有丟掉（' + e.message + '），所以兩邊都有。' }; }
        return { text: '已把「' + nm + '」全部 ' + n + ' 頁搬到' + where + '。原本那本已空，移到垃圾桶，30 天內可還原。', say: '「' + nm + '」整本搬進「' + title + '」' };
      }
      try {
        await edit(f.lib, a.notebook, function (ps) {
          if (pick.some(function (p) { var q = ps.find(function (x) { return x.id === p.id; }); return !q || !same(p, q); })) throw new Error('搬到一半原本的頁又被改過，所以沒有移除');
          return ps.filter(hasAll(ids));
        });
      } catch (e) { throw new Error('頁面已在' + where + '，但原本的頁沒有移除，現在可能兩邊都有（' + (e && e.message || e) + '）'); }
      return { text: '已把「' + nm + '」' + pg + '搬到' + where + '，手寫一起過去。' + back, say: '已搬 ' + n + ' 頁到「' + title + '」' };
    },
    remove_pages: async function (a) {
      var f = alive(await find(a.notebook)); if (a.notebook === curId()) await penUp();
      var ps = await pagesOf(a.notebook), S = new Set(a.pages); a.pages.forEach(function (k) { pick1(ps, k); });
      if (S.size >= ps.length) throw new Error('不能移除全部頁面，要整本丟掉請用 trash_notebook');
      /* 先另存一本再移除：中途失敗最多是多一本，不會少頁 */
      var out = ps.filter(function (p, i) { return S.has(i + 1); }), ids = new Set(out.map(function (p) { return p.id; })), t = clip(f.n.title, 45) + '（移除的頁）', bak = out.map(clone), bk;
      try { bk = await window.__hnqAdd(LK[f.lib], { title: t, subjectId: f.n.subjectId, pages: bak }); if (!(await onDisk(bk, bak))) throw 0; } catch (e) { throw new Error('備份移除的頁失敗，沒有動原本的筆記'); }
      await patch(f.lib, bk, { trashedAt: new Date() });
      await edit(f.lib, a.notebook, function (q) {
        if (out.some(function (p) { var x = q.find(function (y) { return y.id === p.id; }); return !x || !same(p, x); })) throw new Error('那幾頁剛剛又被改過，所以沒有移除，請重看一次再試');
        return q.filter(hasAll(ids));
      });
      return { text: '已從「' + clip(f.n.title) + '」移除 ' + ids.size + ' 頁，另存在垃圾桶的「' + t + '」，30 天內可還原（編號 ' + bk + '）。', say: '「' + clip(f.n.title) + '」移除 ' + ids.size + ' 頁，垃圾桶可還原' };
    },

    /* ---- 邊寫邊看、寫在頁面上的批改 ---- */
    view_current: async function () {
      var c = here(); await penUp(); c = here(); look(c.id); var p = c.ps[c.k];
      return { text: '使用者目前開著「' + c.name + '」（編號 ' + c.id + '）第 ' + (c.k + 1) + ' 頁，共 ' + c.ps.length + ' 頁' + marksOn(p) + '。' + (filesOn() ? '他現在停在檔案頁，這是最後開的那本。' : ''), images: [await pageJpg(p, 900000)] };
    },
    wait_for_writing: async function (a) {
      if (W) W.stop = true; var me = W = { stop: false }, end = Date.now() + 75000, still = (a.pause || 2) * 1000, ref = null, t = now(), id = null;
      if (Date.now() - toldT > 6e5) { toldT = Date.now(); say('Claude 正在看你寫'); }
      while (!me.stop && Date.now() < end) {
        await wait(400); var l = window.__hnqLib().get(), ed = ED(); if (!ed || !l.currentId || l.status === 'loading') continue;
        if (l.currentId !== id) { id = l.currentId; ref = null; if (!seen[id]) look(id); }
        if (ed.doc.pages !== ref) { ref = ed.doc.pages; t = now(); }
        if (now() - t < still || !quiet(still)) continue;
        var ch = changed(id, ref); if (!ch.length) continue;
        look(id); hotT = Date.now(); if (W === me) W = null;
        var two = ch.slice(0, 2), im = []; for (var i = 0; i < two.length; i++) im.push(await pageJpg(two[i].p, 900000 / two.length));
        return { text: '他停筆了。「' + here().name + '」（編號 ' + id + '）' + two.map(function (x) { return '第 ' + (x.i + 1) + ' 頁' + x.what + marksOn(x.p); }).join('；') + (ch.length > 2 ? '；另外第 ' + ch.slice(2).map(function (x) { return x.i + 1; }).join('、') + ' 頁也有改，用 read_pages 看' : '') + '。批改完要繼續看就再呼叫一次 wait_for_writing。', images: im };
      }
      if (W === me) W = null;
      return { text: me.stop ? '改做別的動作，先停止等待。' : '這 75 秒內沒有新寫的內容。使用者還在寫或還在想，要繼續看就再呼叫一次 wait_for_writing。' };
    },
    mark_page: async function (a) {
      var f = alive(await find(a.notebook)), n = 0;
      await edit(f.lib, a.notebook, function (ps) {
        var p = pick1(ps, a.page), st = [], bx = []; a.marks.forEach(function (m) { draw(m, p, st, bx); }); n = a.marks.length;
        var tpl = p.paper.template, old = tpl && tpl.blocks || []; if (old.length + bx.length > 40) throw new Error('這頁的文字框太多了（最多 40 個），先用 clear_marks 清掉舊批改，或加一頁再寫');
        var q = Object.assign({}, p, { strokes: p.strokes.concat(st) }); if (bx.length) q.paper = Object.assign({}, p.paper, { template: { name: tpl && tpl.name || '批改', blocks: old.concat(bx) } });
        return ps.map(function (x) { return x === p ? q : x; });
      });
      return { text: '已在「' + clip(f.n.title) + '」第 ' + a.page + ' 頁寫上 ' + n + ' 個批改。' };
    },
    clear_marks: async function (a) {
      var f = alive(await find(a.notebook)), n = 0;
      await edit(f.lib, a.notebook, function (ps) {
        if (a.page) pick1(ps, a.page);
        var out = ps.map(function (p, i) {
          if (a.page && a.page !== i + 1) return p; var tpl = p.paper.template, bl = tpl && tpl.blocks || [], keep = p.strokes.filter(function (s) { return !(s.style && s.style.ai === 1 || s.style && s.style.ai === true); }), kb = bl.filter(function (b) { return !b.ai; }), d = p.strokes.length - keep.length + bl.length - kb.length;
          if (!d) return p; n += d; var q = Object.assign({}, p); if (keep.length !== p.strokes.length) q.strokes = keep;
          if (kb.length !== bl.length) q.paper = Object.assign({}, p.paper, { template: kb.length ? Object.assign({}, tpl, { blocks: kb }) : null }); return q;
        });
        return n ? out : ps;
      });
      return { text: n ? '已清掉「' + clip(f.n.title) + '」' + (a.page ? '第 ' + a.page + ' 頁' : '整本') + '的 Claude 批改，使用者自己寫的沒有動。' : '沒有 Claude 的批改可以清。', say: n ? '批改已清掉' : '' };
    },
    trash_notebook: async function (a) {
      var f = alive(await find(a.notebook));
      if (curId() === a.notebook) { if (!filesOn()) throw new Error('使用者正開著這本，請他先離開這本再丟'); var o = idx().notebooks.find(function (x) { return !x.trashedAt && x.id !== a.notebook; }); if (!o) throw new Error('這是最後一本，不能丟'); await openNb(o.id); }
      await patch(f.lib, a.notebook, { trashedAt: new Date() }); return { text: '「' + clip(f.n.title) + '」已移到垃圾桶，30 天內可還原。', say: '「' + clip(f.n.title) + '」已移到垃圾桶' };
    },
    restore_notebook: async function (a) {
      var f = await find(a.notebook); if (!f.n.trashedAt) return { text: '這本沒有在垃圾桶裡。' };
      await patch(f.lib, a.notebook, { trashedAt: null }); return { text: '已還原「' + clip(f.n.title) + '」。', say: '已還原「' + clip(f.n.title) + '」' };
    },
    list_lessons: async function () {
      var L = await window.__ntHandout.lessons(); if (!L.length) return { text: '還沒有上課紀錄（或學習頁還沒載入好）。' };
      return { text: L.map(function (x) { return '- ' + x.key + '｜' + (clip(x.l.title) || '未命名') + '｜' + clip(x.l.subj || '') + '｜' + new Date(x.l.start || 0).toLocaleString('zh-TW', { hour12: false }); }).join('\n') };
    },
    read_lesson: async function (a) {
      var x = (await window.__ntHandout.lessons()).find(function (y) { return y.key === a.lesson; }); if (!x) throw new Error('找不到這堂課，請重新 list_lessons');
      var t = window.__ntHandout.lessonText(x.l), s = a.from || 0, e = Math.min(t.length, s + 30000);
      return { text: '「' + clip(x.l.title) + '」' + (e < t.length ? '（還有後面，下次 from=' + e + '）' : '') + '\n' + t.slice(s, e) };
    }
  };
  var doJob = async function (j) {
    if (!OP[j.op]) return;
    if (!(await api('/inbox/claim', { id: j.id, dev: dev() })).ok) return;
    hotT = Date.now(); var r; try { r = await OP[j.op](j.args || {}); } catch (e) { console.warn('[Claude 動作]', j.op, e); r = { err: String(e && e.message || e) }; }
    if (r.say) try { say('Claude：' + r.say); } catch (e) {}
    for (var i = 0; i < 3; i++) { try { await api('/inbox/result', { id: j.id, dev: dev(), err: r.err, text: r.text, images: r.images }); return; } catch (e) { await wait(1500); } }
  };

  var pull = async function () {
    var s = srv(); if (busy || document.visibilityState !== 'visible' || !s || !s.token()) return; busy = true; last = Date.now();
    try {
      var j = await api('/inbox?v=2&dev=' + dev() + '&app=' + (name() === '平板' ? 1 : 0) + '&h=' + (ready() ? 1 : 0)); linked = !!j.linked;
      if (libReady()) for (var q = 0; q < (j.jobs || []).length; q++) {
        if (W) W.stop = true;   /* 有新的動作：不再等他停筆 */
        if (j.jobs[q].op === 'wait_for_writing') doJob(j.jobs[q]); else await doJob(j.jobs[q]);   /* 等停筆不佔住後面的動作 */
      }
      for (var i = 0; i < (j.items || []).length; i++) {
        var it = j.items[i], done = get('nt_inbox_done', []);
        if (done.indexOf(it.id) >= 0) { await ack(it.id); continue; }
        try {
          var n = await one(it);
          done.push(it.id); put('nt_inbox_done', done.slice(-300)); await ack(it.id);
          say('已加入筆記「' + (it.subject || '學習講義') + '」：' + it.title + '（' + n + ' 頁）');
        } catch (e) {
          console.warn('[收件匣]', e); tries[it.id] = (tries[it.id] || 0) + 1;
          if (tries[it.id] >= TRIES) { await ack(it.id, String(e && e.message || e)); say('「' + it.title + '」加入失敗：' + (e && e.message || e)); }
        }
      }
    } catch (e) {}   /* 沒網路：下一輪再試 */
    busy = false;
  };
  var run = function () { if (!navigator.locks) return pull(); return navigator.locks.request('nt-inbox', { ifAvailable: true }, function (l) { return l ? pull() : null; }); };   /* 同一台開兩個分頁也只收一次 */
  var due = function () { if (Date.now() - last >= (linked ? (Date.now() - hotT < 60000 ? HOT : FAST) : EVERY)) run(); };
  setInterval(due, 1000); addEventListener('pointerup', due, { capture: true, passive: true });   /* 一直寫的時候靠每次提筆來問 */
  window.__ntInbox = { pull: run, op: OP, h: { T: T, srv: srv, wait: wait, clip: clip, find: find, alive: alive, edit: edit, pagesOf: pagesOf, pick1: pick1, folderId: folderId, index: index, patch: patch, libs: libs, LK: LK, curId: curId, penUp: penUp, ED: ED, filesOn: filesOn, b64: b64, say: say } };
})();

