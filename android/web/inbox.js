/* Note Things：收 Claude 送來的講義（12/22 Richard：在 Claude App 生成講義，直接匯入平板）。
   Claude 連接器（qwen-relay/mcp.js）把講義文字放在伺服器收件匣；檔案頁開著時每 30 秒看一次，
   拿到就用「一鍵生成講義」同一套排版（他選的那款）畫成 PDF、變成筆記本。這裡不呼叫 AI，不花點數。
   只在檔案頁開著時收：匯入會切換筆記庫和目前的筆記本，正在寫字時不能動。
   12/22 之後也負責「讓 Claude 看和操作 App」：連接過的帳號，App 開著時每 4 秒問一次有沒有要做的動作（剛做過一個就改 1 秒），做完把結果送回。
   會切換筆記本或動到頁面的動作，一樣等檔案頁開著才做；其他（看、改名、建資料夾）隨時可以。不提供永久刪除。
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

  /* ---------- Claude 要做的動作 ---------- */
  var LK = { note: 'library', quiz: 'library-quiz' }, clip = function (t, n) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, n || 60); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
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
  var need = function () { if (!filesOn()) throw new Error('使用者正在寫筆記，請他回到「檔案」頁再試一次'); };
  var use = async function (lib) { if (LB().key() === LK[lib]) return; need(); if (!(await window.__ntFilesApi.switchTo(lib))) throw new Error('切換筆記庫失敗'); };
  var idx = function () { return window.__hnqLib().get().index; };
  var patch = function (id, p) { LB().update(function (ix) { return Object.assign({}, ix, { notebooks: ix.notebooks.map(function (n) { return n.id === id ? Object.assign({}, n, p) : n; }) }); }); };
  var folderId = function (nm) {
    var ex = idx().subjects.find(function (x) { return x.name === nm; }); if (ex) return ex.id;
    var id = 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    LB().update(function (ix) { return Object.assign({}, ix, { subjects: ix.subjects.concat([{ id: id, name: nm, color: '#4d9bff', paper: null, penId: null, folders: [] }]) }); });
    return id;
  };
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
  var clone = function (p) { var id = crypto.randomUUID(); return Object.assign({}, p, { id: id, strokes: (p.strokes || []).map(function (t) { return Object.assign({}, t, { id: crypto.randomUUID(), pageId: id }); }) }); };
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
      var f = await find(a.notebook), ps = await window.__hnqLoadNb(a.notebook); if (!ps || !ps.length) throw new Error('讀不到這本的頁面');
      var im = []; for (var i = 0; i < a.pages.length; i++) { var p = ps[a.pages[i] - 1]; if (!p) throw new Error('沒有第 ' + a.pages[i] + ' 頁，這本共 ' + ps.length + ' 頁'); im.push(await pageJpg(p, 900000 / a.pages.length)); }
      return { text: '「' + clip(f.n.title) + '」第 ' + a.pages.join('、') + ' 頁，共 ' + ps.length + ' 頁。', images: im };
    },
    open_notebook: async function (a) {
      var f = alive(await find(a.notebook)); need(); await use(f.lib); var ed = await openNb(a.notebook), n = ed.doc.pages.length, k = Math.min(a.page || 1, n);
      window.__ntFiles.hide(); if (a.page) { await wait(600); ed.goToPage(k - 1); }
      return { text: '已在裝置的筆記畫面打開「' + clip(f.n.title) + '」' + (a.page ? '第 ' + k + ' 頁' : '') + '。' };
    },
    update_notebook: async function (a) {
      var f = alive(await find(a.notebook)), p = {}; if (a.title === undefined && a.folder === undefined) throw new Error('沒有要改的內容');
      if (a.title !== undefined) { p.title = clip(a.title); if (!p.title) throw new Error('名稱不能空白'); }
      await use(f.lib); if (a.folder !== undefined) { var nm = clip(a.folder, 20); p.subjectId = nm ? folderId(nm) : null; p.folder = null; }
      patch(a.notebook, p); return { text: '已更新「' + (p.title || clip(f.n.title)) + '」' + (a.folder !== undefined ? '，在「' + (clip(a.folder, 20) || '未分類') + '」' : '') + '。', say: '已更新「' + (p.title || clip(f.n.title)) + '」' };
    },
    update_folder: async function (a) {
      var nm = clip(a.name, 20), to = clip(a.rename_to, 20);
      if (a.rename_to === undefined) { await use('note'); folderId(nm); return { text: '已有資料夾「' + nm + '」。', say: '已建立資料夾「' + nm + '」' }; }
      var L = await libs(), lib = ['note', 'quiz'].find(function (k) { return L[k] && (L[k].subjects || []).some(function (x) { return x.name === nm; }); });
      if (!lib) throw new Error('沒有「' + nm + '」這個資料夾'); if (L[lib].subjects.some(function (x) { return x.name === to; })) throw new Error('已經有「' + to + '」了');
      await use(lib); LB().update(function (ix) { return Object.assign({}, ix, { subjects: ix.subjects.map(function (x) { return x.name === nm ? Object.assign({}, x, { name: to }) : x; }) }); });
      return { text: '資料夾「' + nm + '」改名為「' + to + '」。', say: '資料夾改名為「' + to + '」' };
    },
    add_pages: async function (a) {
      var f = alive(await find(a.notebook)), H = window.__ntHandout, w = T(); need();
      if (!H || H.running() || !(w && w.MathJax && w.MathJax.tex2svg)) throw new Error('排版還沒準備好，請等幾秒再試');
      var out = await H._layout(H._mark(a.content), clip(f.n.title) || '補充', null, null, { lay: get('nt_ho_set', {}).lay || 'book' });
      need(); await use(f.lib); var ed = await openNb(a.notebook), old = ed.doc.pages, n = old.length, at = a.after === undefined ? n : Math.min(a.after, n), had = new Set(old.map(function (p) { return p.id; }));
      await window.__hnqImportFiles([new File([out.pdf], '補充.pdf', { type: 'application/pdf' })], { kind: 'insert' });
      var now = ed.doc.pages, add = now.filter(function (p) { return !had.has(p.id); }); if (!add.length) throw new Error('加入失敗');
      var rest = now.filter(function (p) { return had.has(p.id); }), want = rest.slice(0, at).concat(add, rest.slice(at));   /* 匯入會放在目前頁後面，這裡排到指定的位置 */
      if (want.some(function (p, i) { return p !== now[i]; })) ed.doc.commit({ kind: 'pages', before: now, after: want });
      return { text: '已加 ' + add.length + ' 頁到「' + clip(f.n.title) + '」，在第 ' + (at + 1) + '～' + (at + add.length) + ' 頁。', at: at + 1, say: '「' + clip(f.n.title) + '」加了 ' + add.length + ' 頁' };
    },
    remove_pages: async function (a) {
      var f = alive(await find(a.notebook)); need(); await use(f.lib); var ed = await openNb(a.notebook), ps = ed.doc.pages, S = new Set(a.pages);
      a.pages.forEach(function (k) { if (!ps[k - 1]) throw new Error('沒有第 ' + k + ' 頁，這本共 ' + ps.length + ' 頁'); });
      if (S.size >= ps.length) throw new Error('不能移除全部頁面，要整本丟掉請用 trash_notebook');
      /* 先另存一本再移除：中途失敗最多是多一本，不會少頁 */
      var ids = new Set(ps.filter(function (p, i) { return S.has(i + 1); }).map(function (p) { return p.id; })), t = clip(f.n.title, 45) + '（移除的頁）';
      await window.__hnqNewNb({ title: t, subjectId: f.n.subjectId, pages: ps.filter(function (p) { return ids.has(p.id); }).map(clone) });
      var l = window.__hnqLib().get(), bk = l.currentId; if (!bk || bk === a.notebook || l.status === 'error' || ((await window.__hnqLoadNb(bk)) || []).length !== ids.size) throw new Error('備份移除的頁失敗，沒有動原本的筆記');
      ed = await openNb(a.notebook); patch(bk, { trashedAt: new Date() });
      var now = ed.doc.pages; ed.doc.commit({ kind: 'pages', before: now, after: now.filter(function (p) { return !ids.has(p.id); }) });
      return { text: '已從「' + clip(f.n.title) + '」移除 ' + ids.size + ' 頁，另存在垃圾桶的「' + t + '」，30 天內可還原（編號 ' + bk + '）。', say: '「' + clip(f.n.title) + '」移除 ' + ids.size + ' 頁，垃圾桶可還原' };
    },
    trash_notebook: async function (a) {
      var f = alive(await find(a.notebook)); await use(f.lib);
      if (window.__hnqLib().get().currentId === a.notebook) { need(); var o = idx().notebooks.find(function (x) { return !x.trashedAt && x.id !== a.notebook; }); if (!o) throw new Error('這是最後一本，不能丟'); await openNb(o.id); }
      patch(a.notebook, { trashedAt: new Date() }); return { text: '「' + clip(f.n.title) + '」已移到垃圾桶，30 天內可還原。', say: '「' + clip(f.n.title) + '」已移到垃圾桶' };
    },
    restore_notebook: async function (a) {
      var f = await find(a.notebook); if (!f.n.trashedAt) return { text: '這本沒有在垃圾桶裡。' };
      await use(f.lib); patch(a.notebook, { trashedAt: null }); return { text: '已還原「' + clip(f.n.title) + '」。', say: '已還原「' + clip(f.n.title) + '」' };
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
  var FILES = { open_notebook: 1, add_pages: 1, remove_pages: 1 };   /* 一定要在檔案頁才做；還沒在就先不認領，等使用者回到檔案頁 */
  var doJob = async function (j) {
    if (!OP[j.op] || (FILES[j.op] && !filesOn())) return;
    if (!(await api('/inbox/claim', { id: j.id, dev: dev() })).ok) return;
    hotT = Date.now(); var r; try { r = await OP[j.op](j.args || {}); } catch (e) { console.warn('[Claude 動作]', j.op, e); r = { err: String(e && e.message || e) }; }
    if (r.say) try { window.__ntFilesApi.toast('Claude：' + r.say); } catch (e) {}
    for (var i = 0; i < 3; i++) { try { await api('/inbox/result', { id: j.id, dev: dev(), err: r.err, text: r.text, images: r.images }); return; } catch (e) { await wait(1500); } }
  };

  var pull = async function () {
    var s = srv(); if (busy || document.visibilityState !== 'visible' || !s || !s.token()) return; busy = true; last = Date.now();
    try {
      var j = await api('/inbox?v=2&dev=' + dev() + '&app=' + (name() === '平板' ? 1 : 0) + '&h=' + (ready() ? 1 : 0)); linked = !!j.linked;
      if (libReady()) for (var q = 0; q < (j.jobs || []).length; q++) await doJob(j.jobs[q]);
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
  setInterval(function () { if (Date.now() - last >= (linked ? (Date.now() - hotT < 60000 ? HOT : FAST) : EVERY)) run(); }, 1000);
  window.__ntInbox = { pull: run, op: OP };
})();
