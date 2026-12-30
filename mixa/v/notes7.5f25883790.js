
/* Note Things：檔案頁的「一鍵生成學習講義」與「雲端硬碟」（12/20 Richard）。
   他要的：
   - 雲端硬碟改在檔案管理這裡連（不是在學習 AI 那邊），連上後檔案頁可以看到、上傳雲端硬碟「Note Things」資料夾裡的檔案，筆記也能備份上去。
   - 檔案頁一鍵生成學習講義：根據上課紀錄、雲端硬碟的檔案、手上的講義，生成一份完整、好看、方便寫的講義（有講解、有題目），
     從入門一路到進階，不在乎頁數，在乎有沒有學會。生成後直接變成筆記本（每頁是講義底圖，可以直接在上面寫），同時存一份 PDF 到雲端硬碟。
   - 設定（檔案頁「更多」→「一鍵生成學習講義」）：講義提示詞（風格、特色）＋選項：詳細、摘要、重點、題目。
   做法：
   - AI、雲端硬碟、上課紀錄都借學習頁（同一個 App 裡的 MIX A，iframe #fT）已經有的：__mixBr.claude（走伺服器，金鑰不在網頁）、
     __mixDrive／__mixCloud（雲端硬碟權杖與檔案）、__mixStudy（上課紀錄）、__mixLearner（學生檔案）、MathJax（數學式轉 SVG）、__Up（讀 PDF、Word）。
   - 講義：Sonnet 寫成限定標籤的 HTML（數學用 LaTeX）→ 在不跑程式的隔離 iframe 排版、量高度、分頁（A4）
     → 每頁用 SVG foreignObject 畫成 JPEG → 交給筆記程式原本的「匯入講義」做成新筆記本；同一批圖片另外包成 PDF 存雲端硬碟／下載。
   localStorage nt_ho_set：{ opts: ['detail','quiz'], prompt: '', lay: 排版模板 id }。 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = function () { try { var f = parent !== window && parent.document.getElementById('fT'); return f && f.contentWindow; } catch (e) { return null; } };
  var FA = function () { return window.__ntFilesApi; };
  var toast = function (t) { var a = FA(); if (a) a.toast(t); };
  var SONNET = 'claude-sonnet-5-5';
  var OPTS = [{ k: 'detail', n: '詳細', d: '完整講解、推導、多個例題' }, { k: 'sum', n: '摘要', d: '精簡整理，一章一兩頁' }, { k: 'key', n: '重點', d: '公式、觀念、易錯點、考前速讀' }, { k: 'quiz', n: '題目', d: '由淺到深的練習題＋詳解' }];
  if (window.__ntMerge) OPTS.push({ k: 'cheat', n: '小抄', d: '考前一兩頁，只留公式、步驟、易錯點' });
  var SK = 'nt_ho_set';
  var getSet = function () { try { var o = JSON.parse(localStorage.getItem(SK) || 'null'); if (o && Array.isArray(o.opts)) return { opts: o.opts.filter(function (k) { return OPTS.some(function (x) { return x.k === k; }); }), prompt: String(o.prompt || ''), lay: String(o.lay || 'book') }; } catch (e) {} return { opts: ['detail', 'quiz'], prompt: '', lay: 'book' }; };
  var putSet = function (o) { try { localStorage.setItem(SK, JSON.stringify(o)); } catch (e) {} };
  var svg = function (p) { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var IC = {
    cloud: svg('<path d="M7 18.5h10.5a4 4 0 00.6-7.95A6 6 0 006.4 9.3 4.6 4.6 0 007 18.5z"/>'),
    up: svg('<path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14"/>'),
    sync: svg('<path d="M19.5 12a7.5 7.5 0 01-13.2 4.9M4.5 12a7.5 7.5 0 0113.2-4.9"/><path d="M17.7 3.5v3.6h-3.6M6.3 20.5v-3.6h3.6"/>'),
    save: svg('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'),
    ho: svg('<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M12 11.2c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3z"/>'),
    file: svg('<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/>'),
    folder: svg('<path d="M3.5 7.5a2 2 0 012-2h4l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>'),
    device: svg('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M10.5 18h3"/>')
  };

  /* ================= 共用小工具 ================= */
  var cut = function (s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '\n…（以下省略）' : s; };
  var fmtSize = function (b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
  var day = function (t) { var d = new Date(t); return isNaN(d) ? '' : (d.getMonth() + 1) + '/' + d.getDate(); };
  var learnReady = function () { var w = T(); return !!(w && w.__mixBr && w.__mixBr.claude); };
  var loggedIn = function () { var w = T(); try { return !!(w && w.__ntSrv && w.__ntSrv.token()); } catch (e) { return false; } };
  var driveOn = function () { var w = T(); try { return !!(w && w.__mixDrive && w.__mixDrive.on()); } catch (e) { return false; } };
  var blobToB64 = function (b) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(b); }); };
  var shrinkImg = async function (blob, max) {
    var url = URL.createObjectURL(blob);
    try {
      var im = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = url; });
      var k = Math.min(1, (max || 1600) / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      return await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.85); });
    } finally { URL.revokeObjectURL(url); }
  };

  /* ================= 備份的結果（12/27 Richard：按了連接看不出有沒有連上、有沒有備份） =================
     資料夾（dev）和雲端（cloud）各記一份：正在備份、上次成功的時間、上次失敗的原因。以前自動備份失敗完全不說。 */
  var Bak = {
    run: {}, why: '',
    get: function (k) { var e = null; try { e = JSON.parse(localStorage.getItem('nt_' + k + '_err') || 'null'); } catch (x) {} return { run: !!Bak.run[k], t: +localStorage.getItem('nt_' + k + '_bak') || 0, err: e }; },
    tell: function () { try { window.__ntMerge && window.__ntMerge.paint && window.__ntMerge.paint(); } catch (e) {} },
    start: function (k) { Bak.run[k] = 1; Bak.tell(); },
    end: function (k, e) { Bak.run[k] = 0; try { if (e) localStorage.setItem('nt_' + k + '_err', JSON.stringify({ t: Date.now(), m: e.message || String(e) })); else { localStorage.setItem('nt_' + k + '_bak', String(Date.now())); localStorage.removeItem('nt_' + k + '_err'); } } catch (x) {} Bak.tell(); },
    /* 新的一份突然小很多（剛重裝、換平板）：原本那份先另存一份，不可以被幾乎空白的筆記蓋掉 */
    shrunk: function (was, now) { return was > now * 1.5 && was - now > 20000; },
    day: function () { var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + p(d.getMinutes()); }
  };

  /* ================= 雲端硬碟（檔案頁左邊「雲端硬碟」） ================= */
  var Cloud = (function () {
    var files = null, busy = false, msg = '', backT = 0;
    var C = function () { var w = T(); return w && w.__mixCloud; };
    var D = function () { var w = T(); return w && w.__mixDrive; };
    var count = function () { return files ? files.length : ''; };
    /* 使用者自己按的（備份、上傳、重新整理）：過期就在這一下重新連；自己打開頁面、背景做的事不可以跳 Google 視窗（drive.js token） */
    var stale = function () { var d = D(); return !!(d && driveOn() && !d.native && d.live && !d.live()); };
    var renew = async function () { if (stale()) await D().token(true); };
    var refresh = async function (quiet) {
      if (!D() || !C()) { msg = '學習頁還沒載入，等一下再試'; return redraw(); }
      if (!driveOn()) { files = null; msg = ''; return redraw(); }
      busy = true; if (!quiet) { msg = '讀取中…'; redraw(); }
      try { var L = await C().list(); files = (L.files || []).filter(function (f) { return f.path.indexOf('up/') === 0; }).sort(function (a, b) { return b.t - a.t; }); msg = ''; }
      catch (e) { msg = stale() ? '' : e.message || String(e); }
      busy = false; redraw();
    };
    var connect = async function () {
      var d = D(); if (!d) { toast('學習頁還沒載入，等一下再試'); return; }
      if (!d.ok || !d.ok()) { toast('雲端硬碟功能還沒設定好'); return; }
      if (d.inApp) { toast('這一版 App 不能連雲端硬碟，請更新 App'); return; }
      msg = '連接中…'; redraw();
      try {
        await d.token(true);
        if (!d.folder()) await (d.auto ? d.auto() : d.pick());   /* 用（或建立）雲端硬碟最上層的「Note Things」，不用自己挑資料夾 */
        await d.sync(false);
        msg = ''; await refresh(true); if (!(window.__ntMerge && FA().sel() === 'sync')) toast('已連接雲端硬碟：' + (d.fname() || 'Note Things'));   /* 備份與同步那頁水滿了就看得出來 */
        backup(false); return true;
      } catch (e) { var why = e.message || String(e); msg = why; redraw(); msg = ''; Bak.why = why; return /關掉|沒有選|沒有授權|access_denied/.test(why) ? 0 : false; }   /* 0＝自己關掉或不同意，不是出錯 */
    };
    var subjDir = function (s) { return String(s || '未分類').replace(/[\\/:*?"<>|#%]/g, '_').slice(0, 30) || '未分類'; };
    var safeName = function (s) { return String(s || '檔案').replace(/[\\/:*?"<>|#%]/g, '_').slice(0, 80); };
    var upload = async function (fs, subj) {
      var c = C(); if (!c || !driveOn()) { toast('請先連接雲端硬碟'); return; }
      var L = null; try { await renew(); L = await c.list(); } catch (e) { toast(e.message || '雲端硬碟讀取失敗'); return; }
      var ok = 0;
      for (var i = 0; i < fs.length; i++) {
        var f = fs[i]; msg = '上傳 ' + (i + 1) + '／' + fs.length + '：' + f.name; redraw();
        try { await c.upload('up/' + subjDir(subj) + '/' + safeName(f.name), f, f.type || 'application/octet-stream', function (p) { msg = '上傳 ' + (i + 1) + '／' + fs.length + '：' + f.name + ' ' + Math.round(p * 100) + '%'; redraw(); }, L); ok++; }
        catch (e) { toast(f.name + '：' + (e.message || '上傳失敗')); }
      }
      msg = ''; toast('已上傳 ' + ok + ' 個檔案到雲端硬碟'); refresh(true);
    };
    /* 筆記全部備份成一個 JSON 放雲端硬碟（學習資料/筆記備份.json）。connect 後、以及檔案頁打開時距上次超過 6 小時自動做 */
    var backup = async function (loud) {
      var c = C(); if (!c || !driveOn() || !window.__hnqBackup) { if (loud) toast('請先連接雲端硬碟'); return false; }
      Bak.start('cloud'); var bad = null;
      try {
        if (D().native) await D().token(false);   /* App 裡安靜拿權杖不會跳畫面；以前沒拿，重開 App 後自動備份一直沒做 */
        if (loud) { await renew(); msg = '正在備份筆記…'; redraw(); }
        var j = await window.__hnqBackup(); if (!j) throw new Error('筆記還沒準備好');
        var b = new Blob([j], { type: 'application/json' }), L = await c.list(), P = 'study/筆記備份.json', o = (L.files || []).find(function (f) { return f.path === P; });
        if (o && Bak.shrunk(o.size, b.size)) await c.upload(P.replace('.json', ' ' + Bak.day() + '.json'), await (await c.api('GET', P)).blob(), 'application/json', null, L);
        await c.upload(P, b, 'application/json', null, L);
        if (loud) toast('筆記已備份到雲端硬碟（學習資料／筆記備份.json）');
      } catch (e) { bad = e; if (loud) toast('備份失敗：' + (e.message || e)); }
      Bak.end('cloud', bad); msg = ''; redraw(); return !bad;
    };
    var autoBackup = function () {
      clearTimeout(backT);
      backT = setTimeout(function () { var last = +(localStorage.getItem('nt_cloud_bak') || 0); var d = D();
        if (driveOn() && d && (d.native || (d.live && d.live())) && Date.now() - last > 6 * 3600e3) backup(false); }, 4000);
    };
    var open = async function (f) {
      var c = C(); if (!c) return;
      var name = f.path.split('/').pop(), canNote = (window.__ntOffice ? /\.(pdf|png|jpe?g|webp|docx|pptx)$/i : /\.(pdf|png|jpe?g|webp)$/i).test(name);
      var a = FA(); var act = await a.dialog({ title: name, text: f.path.split('/')[1] + '・' + fmtSize(f.size) + '・' + day(f.t),
        options: [canNote ? { label: '加入筆記（可以直接在上面寫）', value: 'note' } : null, { label: '用它一鍵生成學習講義', value: 'ho' }].filter(Boolean) });
      if (act === 'note') {
        try { toast('下載中…'); var b = await (await c.api('GET', f.path)).blob(); var file = new File([b], name, { type: b.type || (/\.pdf$/i.test(name) ? 'application/pdf' : 'image/jpeg') });
          await a.importToNotes([file], f.path.split('/')[1]); } catch (e) { toast('加入失敗：' + (e.message || e)); }
      } else if (act === 'ho') Gen.open({ cloud: [f.path], topic: f.path.split('/')[1] === '未分類' ? '' : f.path.split('/')[1] });
    };
    var host = null;
    var redraw = function () { if (host && host.isConnected && FA() && FA().sel() === 'cloud') FA().soft(function () { draw(host.head, host.list); }); };
    var draw = function (head, list) {
      host = { head: head, list: list };
      var d = D(), on = driveOn();
      head.innerHTML = (window.__ntMerge ? window.__ntMerge.back : '') + '<b>雲端硬碟</b><span>' + (on ? esc((d && d.fname()) || 'Note Things') + (files ? '・' + files.length + ' 個檔案' : '') : '還沒連接') + '</span>';
      var bar = '<div class="hoBar">' + (on && stale() ? '<button type="button" class="nfBtn pri" data-c="go">' + IC.cloud + '<span>再連一次</span></button>' : '') + (on
        ? '<button type="button" class="nfBtn" data-c="up">' + IC.up + '<span>上傳檔案</span></button><button type="button" class="nfBtn" data-c="bak">' + IC.save + '<span>備份筆記</span></button><button type="button" class="nfBtn" data-c="ref">' + IC.sync + '<span>重新整理</span></button>' + (window.__ntMerge ? '<button type="button" class="nfBtn" data-c="mng">容量與清理</button>' : '') + '<button type="button" class="nfBtn" data-c="off">中斷連線</button>'
        : '<button type="button" class="nfBtn pri" data-c="go">' + IC.cloud + '<span>連接 Google 雲端硬碟（選用）</span></button>') + '</div>' +
        (msg ? '<p class="hoMsg">' + esc(msg) + '</p>' : '');
      var body = '';
      if (!on) body = '<div class="hoInfo"><p>選用。資料平常都存在這台裝置上；想多一份備份、換裝置也能用，可以連你自己的 Google 雲端硬碟：上課紀錄、學習檔案、筆記備份會存到它的「Note Things」資料夾。</p>' +
        '<p class="hoSub">Google 只給 App「自己建的檔案」的權限：雲端硬碟裡原本的檔案要用「上傳檔案」選進來。</p></div>';
      else if (files && files.length) body = files.map(function (f, i) { var nm = f.path.split('/').pop(), sj = f.path.split('/')[1];
        return '<div class="nfItem" role="button" tabindex="0" data-cf="' + i + '"' + (i < 14 ? ' style="--i:' + i + '"' : '') + '><i>' + IC.file + '</i><b>' + esc(nm) + '</b><span>' + esc(sj) + '・' + fmtSize(f.size) + '・' + day(f.t) + '</span></div>'; }).join('');
      else if (files) body = '<p>雲端硬碟資料夾裡還沒有檔案。按「上傳檔案」把上課紀錄、講義、考試範圍放進來。</p>';
      list.innerHTML = bar + body;
      list.onclick = function (e) {
        var b = e.target.closest('[data-c]');
        if (b) { var k = b.dataset.c;
          if (k === 'go') connect(); else if (k === 'mng') window.__ntMerge.toLearn(function (w) { w.__mixCloud.open(); }); else if (k === 'ref') renew().then(function () { refresh(); }, function (x) { toast(x.message || String(x)); }); else if (k === 'bak') backup(true);
          else if (k === 'off') { FA().dialog({ title: '中斷雲端硬碟連線？', text: '雲端硬碟上的檔案都還在，之後可以再連。', ok: '中斷連線', danger: true }).then(function (y) { if (y) { try { D().off(); } catch (x) {} files = null; redraw(); } }); }
          else if (k === 'up') pickUp(); return; }
        var r = e.target.closest('[data-cf]'); if (r && files) open(files[+r.dataset.cf]);
      };
      if (on && !files && !busy && !msg) refresh();
    };
    var pickUp = async function () {
      var subs = (FA().subjects('note') || []).map(function (x) { return x.name; });
      var subj = await FA().dialog({ title: '放到哪個科目資料夾？', options: subs.map(function (n) { return { label: n, value: n }; }).concat([{ label: '未分類', value: '未分類' }]) });
      if (subj == null) return;
      var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'application/pdf,image/*,.txt,.md,.csv,.docx,.pptx,.xlsx';
      inp.onchange = function () { var fs = Array.from(inp.files || []); if (fs.length) upload(fs, subj); }; inp.click();
    };
    return { draw: draw, count: count, refresh: refresh, connect: connect, autoBackup: autoBackup, backup: backup, stale: stale, upload: upload, files: function () { return files; } };
  })();

  /* ================= 一鍵生成學習講義 ================= */
  var Gen = (function () {
    var el = null, running = false, abort = null;
    /* ---------- 資料來源 ---------- */
    var lessons = async function () {
      var w = T(); if (!w || !w.__mixStudy) return [];
      try {
        var ks = (await w.__mixStudy.keys()).map(String).filter(function (k) { return /^lessons\/[^/]+\.json$/.test(k) && !/\.hl\.json$/.test(k) && !/pins\.json$/.test(k); }).sort().reverse().slice(0, 30);
        var out = [];
        for (var i = 0; i < ks.length; i++) { var l = await w.__mixStudy.get(ks[i]); if (l && l.segs && l.segs.length) out.push({ key: ks[i], l: l }); }
        return out;
      } catch (e) { return []; }
    };
    var lessonText = function (l) {
      var ev = []; (l.segs || []).forEach(function (s) { ev.push({ t: s.t, s: s }); }); (l.talk || []).forEach(function (x) { ev.push({ t: x.t, u: x.u }); });
      ev.sort(function (a, b) { return a.t - b.t; });
      return ev.map(function (e) {
        if (!e.s) return '學生：' + e.u;
        var s = e.s; return '【' + (s.title || '一段') + '】\n' + (s.frames || []).map(function (f, k) { return String((s.said && s.said[k]) || f.say || '').trim(); }).filter(Boolean).join('\n') + (s.ask ? '\n（老師問：' + s.ask + '）' : '');
      }).join('\n');
    };
    var fileText = async function (f) {
      var w = T(), U = w && w.__Up, n = f.name || '';
      if (/^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(n)) return { img: await shrinkImg(f, 1600) };
      if (/\.(txt|md|csv|json)$/i.test(n) || /^text\//.test(f.type)) return { text: await f.text() };
      if (/\.pdf$/i.test(n) || f.type === 'application/pdf') {
        if (!U || !U.pdfLib) throw new Error('讀不了 PDF（學習頁還沒載入）');
        var L = await U.pdfLib(), doc = await L.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, out = [];
        for (var i = 1; i <= Math.min(doc.numPages, 60); i++) { var pg = await doc.getPage(i), tc = await pg.getTextContent(); out.push('【第 ' + i + ' 頁】' + tc.items.map(function (x) { return x.str + (x.hasEOL ? '\n' : ''); }).join('').replace(/[ \t]+/g, ' ').trim()); }
        var t = out.join('\n');
        if (t.replace(/【第 \d+ 頁】|\s/g, '').length > 60) return { text: t };
        /* 掃描版 PDF（沒有文字層）：前 8 頁畫成圖交給 AI 看 */
        var imgs = [];
        for (var j = 1; j <= Math.min(doc.numPages, 8); j++) { var p = await doc.getPage(j), vp = p.getViewport({ scale: 1.4 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
          await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; imgs.push(await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.8); })); }
        return { imgs: imgs };
      }
      if (U && U.office && /\.(docx|pptx|xlsx)$/i.test(n)) return { text: await U.office(f, U.kind(f), []) };
      throw new Error('這種檔案讀不了');
    };

    /* ---------- 提示詞 ---------- */
    /* 12/20 Richard（第二輪）：內容用更簡單的方式講更深、更難的東西；深度不設上限也不設下限，先問學生現在的程度，
       從那裡開始一階一階往上疊，而且是「線性」：每一階比上一階多的量都一樣（不是越來越陡的曲線）。
       根因：一次寫完的講義，模型會前面講很慢、後面一口氣跳很多（難度曲線變陡），也不知道學生從哪裡開始。
       做法：分兩步。先排「深度階梯」（每階只多一個同樣大小的新東西、檢查相鄰兩階的跳躍量一樣），再照階梯逐階寫；
       同主題下一份從上一份的最後一階接著往上（所以沒有上限）。 */
    var LEVELS = [
      { k: 0, n: '完全沒學過', d: '名詞都沒聽過' },
      { k: 1, n: '聽過', d: '知道名詞，但不太懂' },
      { k: 2, n: '會基本題', d: '照公式算得出來' },
      { k: 3, n: '會考試題', d: '題目變一下也會' },
      { k: 4, n: '想挑戰', d: '要更深、更進階' }
    ];
    /* 12/20 Richard（大學講義規格＋上限）：不要整本；一份講義「簡略但完整、主體是題目」，撰寫與題目驗算都交給 Sonnet，全文 5,000～10,000 字。
       根因（費用）：講義的錢幾乎都花在「輸出字數」和「重複送資料」。舊流程先排階梯再寫（資料送兩次）＋不限字數（可寫到 3 萬字）。
       做法：一次寫完（模型自己排順序，不另外呼叫）、限字數；再用一次小呼叫只送「練習題＋詳解」給 Sonnet 重算，有錯才回傳改好的那幾題。
       每份硬上限 NT$5：送出前依資料長度算好輸出上限（見 budgetOut）。 */
    var HO_CAP = 5, TWD = 32;
    var SYS = [
      '你是大學教科書作者。為學生寫一份「精簡但完整」的講義：觀念講清楚就好，主體是題目。',
      '篇幅：全文（含題目與詳解）5,000～10,000 字，寧可精簡，不要超過。',
      '',
      '結構（照順序）：',
      '# 講義標題',
      '> 一句話：讀完這份會什麼',
      '## 導論　（2～3 小段：為什麼要學、和學生已經會的東西怎麼接、這份會走到哪）',
      '## 1 小節標題　（2～4 節，依序編號；由淺到深，每節只比上一節多一件事）',
      '　每節順序：現象（一個看得到的情境）→ 具體例子（用真的數字算一次）→ 規則（[公式]／[關鍵]）→ [範例]（完整步驟）。',
      '## 練習題　（8～15 題，前一半基本、後一半進階，像考試的題型與難度）',
      '## 詳解　（每題一個 =n；計算題寫完整步驟，最後一行「答：…」，再一行「驗算：…」代回或換方法檢查）',
      '## 總整理　（一張表：觀念／公式／常錯）',
      '最後一行：%%接續 下一份可以從哪裡接著往上（已經到頂就寫 %%接續 無）',
      '',
      '寫作：',
      '- 繁體中文、台灣用語、教科書語氣；專有名詞第一次出現附英文，例如「連鎖律 (Chain Rule)」。不要 emoji。',
      '- 先講道理再給結論；新符號第一次出現就說它的名稱與單位；推導不跳步，不要用「顯然」「易知」。',
      '- 數字一定要自己算過；不確定的事實寫一行 %% 待確認（不會印出）。資料殘缺就用原理推回正確式子。',
      '- 依據學生給的資料寫；資料沒有、但學會一定需要的前置觀念，用一兩句補上。',
      '- 數學一律 LaTeX：行內 $...$，獨立一行 $$...$$。',
      '',
      '排版由程式負責，你只用下面的標記寫，不要寫 HTML、不要 ``` 。每個標記放在一行開頭：',
      '[公式] 名稱　→ 下一行 $$…$$ → 再一行說明每個符號（名稱、單位）',
      '[範例] 標題　→ 題目 → 1. 2. 3. 編號步驟 → 答：…',
      '[關鍵] 一句最重要的觀念',
      '[注意] 容易錯的地方',
      '[深入一點] 想多懂的人看的延伸（選用，最多一個）',
      '[/]　方框結束（後面還要寫一般段落時才需要）',
      '| 比較表第一列是標題 | 欄 | 欄 |',
      '[圖] 圖說　→ 下一行起一段 <svg viewBox="0 0 W H">…</svg>（只用 line、path、rect、circle、polygon、text；顏色 #1b3358 #b8860b #b3333a #8a8f99；最多 2 張，只在圖比文字清楚時才畫）',
      '?4 題目　（? 後面的數字＝留給學生寫的空白行數 2～12；題號程式自動編）',
      '=3 第 3 題的詳解',
      '- 條列　／　1. 編號條列　／　**粗體**；沒有標記的行就是一般段落（一行一段）。'
    ].join('\n');
    var OPT_TXT = {
      detail: '【詳細】觀念與推導寫完整，每節一個範例。',
      sum: '【摘要】觀念部分更短，每節幾句話加一個範例就好，把篇幅留給題目。',
      key: '【重點】觀念部分改成條列與方框（公式、必背觀念、解題流程、常錯點），總整理加一張公式總表。',
      quiz: '【題目】題目放最多：練習題寫到 12～15 題，題型多樣（計算、觀念、判斷、應用）。',
      cheat: '【考前小抄】一到兩頁、1,500 字以內，不照上面的結構：不要導論、範例、練習題、詳解。只留公式（附符號意義）、解題步驟、常錯點，用方框、條列和表格排緊。有附錯題時，優先收會錯的那幾個觀念。'
    };
    var levelText = function (lv) {
      if (lv.cont) return '學生已經讀完上一份同主題講義，最後學到「' + lv.cont.title + '」。' + (lv.cont.next ? '上一份寫的下一步：' + lv.cont.next + '。' : '') + '這一份從那裡接著往上，不要重講。';
      var L0 = LEVELS[lv.k] || LEVELS[0]; return '學生現在的程度：' + L0.n + '（' + L0.d + '）' + (lv.note ? '。他自己說：' + lv.note : '') + '。從這裡開始，不要重講他已經會的。';
    };
    var buildUser = function (topic, opts, extra, srcs, prof, lv) {
      var t = '講義主題：' + (topic || '（依資料判斷）') + '\n' + levelText(lv) + '\n';
      if (opts && opts.length) t += '\n講義形式：\n' + opts.map(function (k) { return OPT_TXT[k]; }).join('\n') + '\n';
      if (extra) t += '\n學生對講義的要求（風格、特色，照做）：\n' + extra + '\n';
      if (prof) t += '\n學生的學習檔案（依此調整講法與深度）：\n' + prof + '\n';
      if (srcs.length) { t += '\n以下是資料：\n'; srcs.forEach(function (s) { if (s.text) t += '\n===== ' + s.label + ' =====\n' + s.text + '\n'; }); }
      return t;
    };
    /* 驗算：只送練習題＋詳解，Sonnet 逐題重算，只回傳有錯的題 */
    var CHECK_SYS = [
      '你是嚴格的助教。下面是一份講義的練習題與詳解。逐題自己重算一次，檢查題目條件、每一步計算、答案與單位。',
      '先每題一行快速重算：「題號：你算出的答案 對／錯」（一行內寫完，不要長篇）。',
      '接著只針對錯的題（或題目條件不足、答案不唯一的題）輸出修正：每題以「=題號」開頭重寫完整詳解（同樣格式：步驟、答：、驗算：）；題目本身要改就在那題的 =題號 前一行寫「?題目新版」。',
      '全部都對就不用輸出修正。不要輸出其他文字。'
    ].join('\n');
    /* 估 token：中文一字約 1 token，英數約 0.3；圖片每張約 1,600 */
    var estTok = function (s) { s = String(s || ''); var cjk = (s.match(/[\u3000-\u9fff\uff00-\uffef]/g) || []).length; return Math.ceil(cjk * 1.05 + (s.length - cjk) * 0.32); };
    var twdOf = function (i, o) { return (i * 2e-6 + o * 10e-6) * TWD; };
    /* 依輸入長度算撰寫的輸出上限，讓「撰寫＋驗算」最壞情況也不超過 HO_CAP；驗算預留約 NT$0.9 */
    var budgetOut = function (inTok) { var left = HO_CAP - 0.9 - twdOf(inTok, 0); return Math.max(0, Math.min(11000, Math.floor(left / (10e-6 * TWD)))); };

    /* 練習題＋詳解那一段（給驗算用） */
    var qaPart = function (raw) {
      var L = String(raw).split('\n'), a = L.findIndex(function (l) { return /^##\s*(練習題|練習)/.test(l.trim()); });
      if (a < 0) return '';
      var b = L.findIndex(function (l, i) { return i > a && /^##\s*總整理/.test(l.trim()); });
      return L.slice(a, b < 0 ? L.length : b).filter(function (l) { return !/^%%/.test(l.trim()); }).join('\n').slice(0, 14000);
    };
    /* 把驗算回傳的「=n 新詳解」（前面可有一行「?新題目」）換進講義；回傳換了幾題 */
    var applyFix = function (raw, fix) {
      var L = String(raw).split('\n'), F = String(fix).replace(/\r/g, '').split('\n'), n = 0, pendQ = null, i, j;
      var isEnd = function (l) { l = l.trim(); return /^=\s*\d/.test(l) || /^#{1,3}\s/.test(l) || /^%%/.test(l); };
      var blocks = []; F.forEach(function (l) { var t = l.trim(), m;
        if ((m = t.match(/^\?\s*(\d{0,2})\s*(.+)$/))) { pendQ = m; return; }
        if ((m = t.match(/^=\s*(\d+)\b/))) { blocks.push({ n: +m[1], q: pendQ, lines: [l] }); pendQ = null; return; }
        if (blocks.length) blocks[blocks.length - 1].lines.push(l); });
      blocks.forEach(function (b) {
        while (b.lines.length && !b.lines[b.lines.length - 1].trim()) b.lines.pop();
        for (i = 0; i < L.length; i++) { var m = L[i].trim().match(/^=\s*(\d+)\b/); if (m && +m[1] === b.n) break; }
        if (i >= L.length) return;
        for (j = i + 1; j < L.length && !isEnd(L[j]); j++);
        while (j > i + 1 && !L[j - 1].trim()) j--;
        L.splice.apply(L, [i, j - i].concat(b.lines)); n++;
        if (b.q) { var c = 0; for (var k = 0; k < L.length; k++) { var qm = L[k].trim().match(/^\?\s*(\d{0,2})\s*(.+)$/); if (qm && ++c === b.n) { L[k] = '?' + (b.q[1] || qm[1] || '4') + ' ' + b.q[2]; break; } } }
      });
      return { raw: L.join('\n'), n: n };
    };

    /* ---------- HTML 清洗＋數學 ---------- */
    var TAGS = 'h1 h2 h3 h4 p ul ol li b strong i em u table thead tbody tr th td div span sub sup hr br blockquote section figure figcaption'.split(' ');
    var CLS = 'lead box idea def ex tip key q space ans bt deep fm kc an fig'.split(' ');
    /* 版型標記 → HTML（12/20 Richard：先用程式建好固定版型，AI 只填文字；省掉 HTML 標籤的 token、版面不會被寫壞） */
    /* 真實用量：每份講義的 token 數與費用記在 localStorage nt_ho_use（最近 20 份）。Sonnet 5.5：輸入 US$2、輸出 US$10／百萬 token */
    var logUse = function (us, chars) {
      try {
        var i = 0, o = 0; us.forEach(function (u) { if (!u) return; i += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); o += u.output_tokens || 0; });
        if (!i && !o) return null;
        var usd = i * 2e-6 + o * 10e-6, rec = { t: Date.now(), in: i, out: o, chars: chars, usd: +usd.toFixed(3), twd: Math.round(usd * 32 * 10) / 10 };
        var L = JSON.parse(localStorage.getItem('nt_ho_use') || '[]'); L.push(rec); localStorage.setItem('nt_ho_use', JSON.stringify(L.slice(-20)));
        console.log('[講義用量]', rec); return rec;
      } catch (e) { return null; }
    };
    var fromMark = function (txt) {
      var E = function (t) { return esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); };
      /* 整本講義（12/20 Richard 的大學講義規格）多了：公式、範例、關鍵（觀念）、圖；章 # 第 n 章，題號 n-1…n-15 */
      var BOX = { '觀察': 'idea', '定義': 'def', '例題': 'ex', '注意': 'tip', '深入一點': 'tip deep', '學會了嗎': 'key', '公式': 'def fm', '範例': 'ex', '關鍵': 'kc', '關鍵觀念': 'kc' };
      var BT = { '觀察': '先觀察', '學會了嗎': '學會了嗎？', '關鍵': '關鍵觀念' };
      var TITLED = { '公式': 1, '範例': 1 };
      var out = [], box = null, list = null, tbl = null, step = 0, qn = 0, lead = false, ch = 0, fig = null;
      var endList = function () { if (list) { out.push('</' + list + '>'); list = null; } };
      var endTbl = function () { if (tbl) { out.push('<table><thead><tr>' + tbl[0].map(function (c) { return '<th>' + E(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + tbl.slice(1).map(function (row) { return '<tr>' + row.map(function (c) { return '<td>' + E(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'); tbl = null; } };
      var flat = function () { endList(); endTbl(); };
      var endBox = function () { flat(); if (box) { out.push('</div>' + (box === 'q' ? '<div class="space" data-h="' + qh + '"></div>' : '')); box = null; } };
      var qh = 4;
      var flushFig = function () { out.push('<figure class="fig">' + fig.svg + (fig.cap ? '<figcaption>' + E(fig.cap) + '</figcaption>' : '') + '</figure>'); fig = null; };
      String(txt).replace(/\r/g, '').split('\n').forEach(function (raw) {
        var l = raw.trim(), m;
        /* 圖：[圖] 說明 → 一段 <svg>…</svg> → [/]（svg 在 clean() 裡過濾，只留畫圖用的元素） */
        if (fig) {
          if (l === '[/]') { flushFig(); return; }
          fig.svg += raw + '\n'; if (/<\/svg>\s*$/.test(l)) flushFig(); return;
        }
        if ((m = l.match(/^\[圖\]\s*(.*)$/))) { endBox(); flat(); fig = { cap: m[1], svg: '' }; return; }
        if (/^%%/.test(l)) return;
        if (!l) { flat(); return; }
        if (l === '[/]') { endBox(); return; }
        if ((m = l.match(/^(#{1,3})\s*(.+)$/))) {
          endBox(); var h = m[1].length, t = m[2];
          if (h === 2) { var k = t.match(/^第\s*(\d+)\s*階/); if (k) step = +k[1]; }
          if (h === 1) { var c1 = t.match(/^第\s*(\d+)\s*章/); if (c1) { ch = +c1[1]; qn = 0; } }
          out.push('<h' + h + '>' + E(t) + '</h' + h + '>'); return;
        }
        if (!lead && (m = l.match(/^>\s*(.+)$/))) { endBox(); lead = true; out.push('<p class="lead">' + E(m[1]) + '</p>'); return; }
        if ((m = l.match(/^\[([^\]\/]{1,6})\]\s*(.*)$/)) && BOX[m[1]]) {
          /* 方框標題（.bt）：排版模板用它做標題列、色條、螢光筆 */
          endBox(); box = BOX[m[1]];
          if (TITLED[m[1]]) { out.push('<div class="box ' + box + '"><div class="bt">' + esc(m[1]) + (m[2] ? '　' + E(m[2]) : '') + '</div>'); return; }
          out.push('<div class="box ' + box + '"><div class="bt">' + esc(BT[m[1]] || m[1]) + '</div>' + (m[2] ? '<p>' + E(m[2]) + '</p>' : '')); return;
        }
        if ((m = l.match(/^\?\s*(\d{0,2})\s*(.+)$/))) {
          endBox(); qn++; qh = Math.max(2, Math.min(12, +m[1] || 4)); box = 'q';
          out.push('<div class="q"><p><b>' + (ch ? ch + '-' + qn : '練習 ' + qn) + '</b> ' + E(m[2]) + '</p>'); return;
        }
        if ((m = l.match(/^=\s*(\d+(?:-\d+)?)\s*(.*)$/))) { endBox(); box = 'ans'; out.push('<div class="ans"><p><b>' + (/-/.test(m[1]) ? m[1] : ch ? ch + '-' + m[1] : '練習 ' + m[1]) + '</b> ' + E(m[2]) + '</p>'); return; }
        if (l.charAt(0) === '|') {
          endList(); var cells = l.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); });
          if (cells.every(function (c) { return /^:?-{2,}:?$/.test(c); })) return;
          (tbl = tbl || []).push(cells); return;
        }
        endTbl();
        if ((m = l.match(/^[-・•]\s+(.+)$/)) || (m = l.match(/^(?:\d+)[.、)]\s+(.+)$/))) {
          var kind = /^[-・•]/.test(l) ? 'ul' : 'ol'; if (list !== kind) { endList(); list = kind; out.push('<' + kind + '>'); }
          out.push('<li>' + E(m[1]) + '</li>'); return;
        }
        endList();
        if (/^\$\$[\s\S]*\$\$$/.test(l)) { out.push('<p>' + esc(l) + '</p>'); return; }
        out.push(/^答[：:]/.test(l) ? '<p class="an">' + E(l) + '</p>' : '<p>' + E(l) + '</p>');
      });
      if (fig) flushFig();
      endBox(); flat();
      return out.join('');
    };
    /* 講義裡的圖（AI 畫的 SVG）：只留畫圖用的元素與屬性，拿掉事件、連結、外部資源 */
    var SVG_OK = 'svg g path line polyline polygon rect circle ellipse text tspan defs marker'.split(' ');
    var svgSafe = function (n, doc) {
      var NS = 'http://www.w3.org/2000/svg';
      var cp = function (a) {
        var tg = a.tagName.toLowerCase(); if (SVG_OK.indexOf(tg) < 0) return null;
        var e = doc.createElementNS(NS, tg);
        Array.from(a.attributes).forEach(function (at) { var nm = at.name.toLowerCase(), v = at.value;
          if (/^on|href|^xmlns|^style$/.test(nm) && nm !== 'style') return;
          if (nm === 'style' && /url\(|expression|@import/i.test(v)) return;
          if (/url\(\s*['"]?(?!#)/i.test(v)) return;
          try { e.setAttribute(nm === 'viewbox' ? 'viewBox' : nm === 'markerwidth' ? 'markerWidth' : nm === 'markerheight' ? 'markerHeight' : nm === 'refx' ? 'refX' : nm === 'refy' ? 'refY' : nm === 'markerunits' ? 'markerUnits' : nm === 'text-anchor' ? 'text-anchor' : at.name, v); } catch (x) {} });
        Array.from(a.childNodes).forEach(function (c) { if (c.nodeType === 3) e.appendChild(doc.createTextNode(c.nodeValue)); else if (c.nodeType === 1) { var k = cp(c); if (k) e.appendChild(k); } });
        return e;
      };
      try { return cp(n); } catch (e) { return null; }
    };
    /* 圖的字或線超出 viewBox 時，把 viewBox 放大到包住全部（不會被裁掉） */
    var fitSvg = function (root) {
      root.querySelectorAll('figure svg').forEach(function (sv) {
        try {
          var vb = sv.viewBox && sv.viewBox.baseVal, bb = sv.getBBox(); if (!vb || !vb.width) { sv.setAttribute('viewBox', [bb.x - 6, bb.y - 6, bb.width + 12, bb.height + 12].join(' ')); vb = sv.viewBox.baseVal; }
          var x0 = Math.min(vb.x, bb.x - 4), y0 = Math.min(vb.y, bb.y - 4), x1 = Math.max(vb.x + vb.width, bb.x + bb.width + 4), y1 = Math.max(vb.y + vb.height, bb.y + bb.height + 4);
          if (x0 < vb.x || y0 < vb.y || x1 > vb.x + vb.width || y1 > vb.y + vb.height) sv.setAttribute('viewBox', [x0, y0, x1 - x0, y1 - y0].join(' '));
          var w = sv.viewBox.baseVal.width; sv.removeAttribute('height'); sv.setAttribute('width', String(Math.round(Math.min(w, 600)))); sv.style.maxWidth = '100%'; sv.style.height = 'auto';
        } catch (e) {}
      });
    };
    var clean = function (html, doc) {
      var src = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html').body.firstChild, out = doc.createElement('div');
      var walk = function (from, to) {
        Array.from(from.childNodes).forEach(function (n) {
          if (n.nodeType === 3) { to.appendChild(doc.createTextNode(n.nodeValue)); return; }
          if (n.nodeType !== 1) return;
          var tg = n.tagName.toLowerCase();
          if (tg === 'svg' && from.tagName && from.tagName.toLowerCase() === 'figure') { var sv = svgSafe(n, doc); if (sv) to.appendChild(sv); return; }
          if (/^(script|style|iframe|object|embed|link|meta|img|svg|math|form|input|button|textarea|select|video|audio)$/.test(tg)) return;
          if (TAGS.indexOf(tg) < 0) { walk(n, to); return; }
          var e = doc.createElement(tg === 'section' ? 'div' : tg);
          var cl = String(n.getAttribute('class') || '').split(/\s+/).filter(function (c) { return CLS.indexOf(c) >= 0; }); if (cl.length) e.className = cl.join(' ');
          if (cl.indexOf('space') >= 0) { var h = Math.max(2, Math.min(14, parseInt(n.getAttribute('data-h'), 10) || 5)); e.style.height = (h * 30) + 'px'; }
          if ((tg === 'td' || tg === 'th') && n.getAttribute('colspan')) e.setAttribute('colspan', String(Math.min(8, parseInt(n.getAttribute('colspan'), 10) || 1)));
          to.appendChild(e); walk(n, e);
        });
      };
      walk(src, out); return out;
    };
    var MATH = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$/g;
    /* 公式一條一條排；每做 12 毫秒就讓出去一次，不然幾十條公式會讓畫面整個停住將近一秒 */
    var math = async function (root, doc) {
      var w = T(), MJ = w && w.MathJax && w.MathJax.tex2svg ? w.MathJax : null;
      var tw = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [], n;
      while ((n = tw.nextNode())) if (/\$|\\\[|\\\(/.test(n.nodeValue)) list.push(n);
      var t0 = performance.now();
      for (var li = 0; li < list.length; li++) {
        if (performance.now() - t0 > 12) { await new Promise(function (r) { setTimeout(r, 0); }); t0 = performance.now(); }
        var tn = list[li], s = tn.nodeValue, frag = doc.createDocumentFragment(), last = 0, m; MATH.lastIndex = 0;
        while ((m = MATH.exec(s))) {
          if (m.index > last) frag.appendChild(doc.createTextNode(s.slice(last, m.index)));
          var disp = m[1] != null || m[2] != null, tex = (m[1] || m[2] || m[3] || m[4] || '').trim(), sp = doc.createElement('span');
          sp.className = disp ? 'mth d' : 'mth';
          var ok = false;
          if (MJ) { try { var c = MJ.tex2svg(tex, { display: disp }), sv = c && c.querySelector('svg'); if (sv && !sv.querySelector('[data-mjx-error]')) { sp.innerHTML = sv.outerHTML; ok = true; } } catch (e) {} }
          if (!ok) { sp.className += ' raw'; sp.textContent = tex; }
          frag.appendChild(sp); last = MATH.lastIndex;
        }
        if (last < s.length) frag.appendChild(doc.createTextNode(s.slice(last)));
        tn.parentNode.replaceChild(frag, tn);
      }
    };

    /* ---------- 排版模板（12/20 Richard 從 50 款預覽挑的九款） ----------
       每款＝一段蓋在基本樣式上的 CSS。tab：右側直書章名標籤；rail：左側進度軌；font：要內嵌的字型（畫成圖片時不能載外部字型，見 fontCss）。
       sub／sample：設定裡預覽用的示範科目（他要九款各用一科示範）。 */
    var SERIF = '"Noto Serif TC","Noto Serif CJK TC","Source Han Serif TC","Songti TC",serif';
    var HN = '"NTHn","Noto Sans TC","Noto Sans CJK TC",sans-serif';
    var LAYS = [
      /* 12/20 Richard 的大學講義規格：明體內文 10.8pt、行高 1.95、首行縮排；標題黑體深藍 #1b3358；邊界上 22mm 左右下 20mm；六種固定的框 */
      { id: 'book', n: '大學課本', sub: '電子學', font: 'ns', cap: 1123 - 83 - 76 - 16, sw: ['#fff', '#1b3358', '#eef1f6'], css:
        '.pg{font-family:"NTns",' + SERIF + ';font-size:14.4px;line-height:1.95;color:#23262d}' +
        '.in{left:76px;right:76px;top:83px}#doc{width:' + (794 - 152) + 'px}' +
        '.hd{left:76px;right:76px;top:36px;border-bottom:1px solid #d5dae3;color:#5b6474;letter-spacing:.04em;font-family:"Noto Sans TC","Noto Sans CJK TC",sans-serif}.ft{bottom:30px;font-family:"Noto Sans TC",sans-serif}' +
        'h1,h2,h3,h4,.bt,th,.q b,.ans b,figcaption{font-family:"Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif}' +
        'h1{color:#1b3358;font-size:27px;margin:4px 0 18px;padding-bottom:12px;border-bottom:2px solid #1b3358}h2{color:#1b3358;border-left:0;padding-left:0;font-size:19px;margin:26px 0 8px}h3{color:#1b3358;font-size:16px}' +
        'p{text-indent:2em;margin:0 0 6px}.lead,.box p,li p,.q p,.ans p,.fig p,td p{text-indent:0}.lead{border-bottom:1px solid #1b3358;color:#4a5263}' +
        '.box{border:0;border-radius:0;background:transparent;margin:14px 0;padding:10px 16px}.box .bt{color:#1b3358;font-size:13.5px}' +
        '.box.fm{background:#eef1f6;text-align:center;padding:12px 18px}.box.fm .bt{text-align:left}.box.fm p{font-size:12.6px;color:#4a5263}.box.fm .mth.d{font-size:16px;color:#23262d}' +
        '.box.ex{border:1px solid #cfd5df;padding:0 16px 12px}.box.ex>.bt{background:#f1f3f6;border-bottom:1px solid #cfd5df;margin:0 -16px 8px;padding:7px 16px}' +
        '.box.kc{border-left:5px solid #1b3358;background:#fff}.box.tip{border-left:5px solid #b3333a;background:#fff}.box.tip .bt{color:#b3333a}' +
        '.box.deep{border-left:5px solid #b8860b;background:#fbf8ef}.box.deep .bt{color:#8a6508}.box.idea,.box.def:not(.fm){background:#f6f7f9}.box.key{border:1px dashed #9aa6bb}' +
        'table{font-size:13.5px;line-height:1.7}th{background:#eef1f6;color:#1b3358}th,td{border-color:#cfd5df}' +
        '.q{background:none;border-left:0;padding:0;margin:12px 0 2px}.q b{color:#1b3358;margin-right:6px}.space{--spl:#e8ebf0;border:1px solid #e0e4ea;border-radius:4px}' +
        '.ans{background:#fafbfc;border:1px solid #e3e6ec;border-radius:4px}.ans b{color:#1b3358}.an{font-weight:700;color:#1b3358}' +
        '.fig{margin:16px 0}.fig figcaption{font-size:12.5px;color:#5b6474}' },
      { id: 'emt', n: '藏青書卷', sub: '電學', tab: 1, sw: ['#fff', '#1f2d4d', '#b8902f'], css:
        '.pg{color:#22252b}.hd{color:#5a6070;border-bottom:0}.hd span:last-child{color:#1f2d4d;font-weight:700}' +
        '.tab{display:flex;position:absolute;right:0;top:96px;width:26px;min-height:92px;padding:10px 0;background:#1f2d4d;color:#fff;writing-mode:vertical-rl;font-size:11px;font-weight:700;align-items:center;justify-content:center;letter-spacing:.2em}' +
        'h1{color:#1f2d4d}.lead{border-bottom:2px solid #1f2d4d}h2{color:#1f2d4d;border-left:0;padding-left:0}h3{color:#1f2d4d}' +
        '.lvb{background:none;color:#1f2d4d;padding:0;font-size:20px;font-weight:800;letter-spacing:0}.lvbar i.f{background:#9fb0cc}.lvbar i.c{background:#1f2d4d}' +
        '.box{border-radius:10px}.box .bt{color:#1f2d4d}.box.idea{background:#f3f6fb;border:1px solid #e2e8f2}.box.def{background:#eef2f8;border:0}' +
        '.box.ex{background:#fff;border:1px solid #e3e6ec;padding:0 16px 12px}.box.ex>.bt{background:#f7f8fa;border-bottom:1px solid #e3e6ec;padding:9px 16px;margin:0 -16px 8px;border-radius:10px 10px 0 0}' +
        '.box.tip{background:#fbf6ea;border:0;border-left:4px solid #b8902f;border-radius:0}.box.tip .bt{color:#a07818}.box.key{background:#f3f6fb;border:1px dashed #9fb0cc}' +
        '.q{border-left-color:#1f2d4d;background:#f3f6fb}.space{border:1px solid #e6e8ee}th{color:#1f2d4d;background:#eef2f8}.lsB{background:#1f2d4d}.lsS{border-color:#1f2d4d}' },
      { id: 'card', n: '彩條卡片', sub: '生物', sw: ['#f4f5f8', '#3b82f6', '#10b981'], css:
        '.pg{background:#f4f5f8;--spb:#fff}.hd{border-bottom:0}.lead{border-bottom:0;background:#fff;border-radius:16px;padding:14px 18px;box-shadow:0 2px 0 #e3e5ea}' +
        'h2{border-left:0;padding-left:0}.lvb{border-radius:20px}.lvbar i{background:#e3e5ea}.lvbar i.f{background:#9cc3f7}.lvbar i.c{background:#3b82f6}' +
        '.box{background:#fff;border:0;border-top:5px solid;border-radius:16px;box-shadow:0 2px 0 #e3e5ea}' +
        '.box.idea{border-color:#3b82f6}.box.def{border-color:#8b5cf6}.box.ex{border-color:#10b981}.box.tip{border-color:#f59e0b}.box.key{border-color:#111}' +
        '.idea .bt{color:#3b82f6}.def .bt{color:#8b5cf6}.ex .bt{color:#0e9f6e}.tip .bt{color:#d97706}' +
        '.q{background:#fff;border-left:0;border-radius:14px;box-shadow:0 2px 0 #e3e5ea}.space{border:0;border-radius:14px}.ans{background:#fff;border:0;border-radius:14px}' +
        'table{background:#fff}th{background:#eef0f5}th,td{border-color:#e6e8ee}.ladc{background:#fff;border:0;box-shadow:0 2px 0 #e3e5ea}' },
      { id: 'luxe', n: '黑金典藏', sub: '哲學', dark: 1, sw: ['#0e0e10', '#c9a45c', '#efece4'], css:
        '.pg{background:#0e0e10;color:#efece4;--spb:#141416;--spl:#25242a}.hd{color:#a39e92;border-color:#2c2a26}.ft{color:#a39e92}' +
        'h1{font-family:' + SERIF + ';color:#e6c98c;font-size:34px;letter-spacing:.06em;text-align:center}.lead{text-align:center;color:#a39e92;border-bottom:1px solid #c9a45c}' +
        'h2,h3{font-family:' + SERIF + ';color:#e6c98c}h2{border-left:0;padding-left:0}.lvb{background:none;border:1px solid #c9a45c;color:#c9a45c;border-radius:0;font-family:"Noto Sans TC",sans-serif}' +
        '.lvbar i{background:#2c2a26}.lvbar i.f{background:#7a6738}.lvbar i.c{background:#c9a45c}' +
        '.box{background:#18171a;border:1px solid #2c2a26;border-radius:4px}.box .bt{color:#c9a45c;letter-spacing:.08em}.box.def,.box.key{border-color:#c9a45c}' +
        '.q{background:#18171a;border-left-color:#c9a45c}.space{border-color:#2c2a26}.ans{background:#18171a;border-color:#2c2a26}' +
        'th,td{border-color:#2c2a26}th{background:#18171a;color:#e6c98c}blockquote{color:#a39e92;border-color:#c9a45c}hr{border-color:#2c2a26}' +
        '.ladc{border-color:#2c2a26}.lsH span,.lsF{color:#a39e92}.lsS{border-color:#c9a45c}.lsB{background:linear-gradient(#e6c98c,#9c7c3c)}.lsB em{color:#0e0e10}.lsF b{border-color:#c9a45c;color:#c9a45c}.mth.raw{color:#bbb}' },
      { id: 'rail', n: '階梯導航', sub: '微積分', rail: 1, sw: ['#fff', '#2563eb', '#f3f6ff'], css:
        '.in{left:170px}#doc{width:' + (794 - 170 - 64) + 'px}' +
        '.rail{position:absolute;left:30px;top:92px;width:118px;display:flex;flex-direction:column}' +
        '.rail i{font-style:normal;display:flex;flex-direction:column;align-items:flex-start;padding:0 0 22px;position:relative;font-size:11px;line-height:1.35;color:#6b6b72}' +
        '.rail i:not(:last-child)::after{content:"";position:absolute;left:12px;top:27px;bottom:2px;width:2px;background:#e3e4e8}' +
        '.rail em{font-style:normal;width:26px;height:26px;border-radius:50%;border:2px solid #d5d7de;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;background:#fff}' +
        '.rail span{margin-top:4px;max-height:30px;overflow:hidden}.rail .done em{background:#2563eb;border-color:#2563eb;color:#fff}.rail .on em{border-color:#2563eb;color:#2563eb;box-shadow:0 0 0 4px #c9d8fb}.rail .on span{color:#1d1d1f;font-weight:700}' +
        'h2{border-left:0;padding-left:0}.lvb{background:#2563eb}.lvbar i.f{background:#a8c0f5}.lvbar i.c{background:#2563eb}.lead{border-bottom-color:#2563eb}' +
        '.box{background:#fff;border:1px solid #e3e7f0}.box .bt{color:#2563eb}.box.def{background:#f3f6ff;border-color:#f3f6ff}.box.tip{border:0;border-left:3px solid #2563eb;border-radius:0 10px 10px 0}' +
        '.box.key{background:#2563eb;color:#fff;border:0}.box.key .bt{color:#fff}.q{border-left-color:#2563eb;background:#f3f6ff}.space{border-color:#c9d3ea}.lsB{background:#2563eb}.lsS{border-color:#2563eb}' },
      { id: 'flow', n: '流程解題', sub: '化學', sw: ['#fff', '#7c3aed', '#f5f3ff'], css:
        'h2{border-left:0;padding-left:0}.lvb{background:#7c3aed}.lvbar i.f{background:#c4b5fd}.lvbar i.c{background:#7c3aed}.lead{border-bottom-color:#7c3aed}' +
        '.box{background:#fff;border:1px solid #e9e5f7}.box .bt{color:#7c3aed}.box.def{background:#f5f3ff;border-color:#f5f3ff}.box.tip{border:0;border-left:3px solid #7c3aed;border-radius:0}' +
        '.box.ex ol{list-style:none;padding-left:0;counter-reset:fs}.box.ex ol li{counter-increment:fs;position:relative;border:1.5px solid #7c3aed;border-radius:10px;padding:6px 12px;margin:0 0 18px;background:#fff}' +
        '.box.ex ol li:not(:last-child)::after{content:"";position:absolute;left:50%;bottom:-17px;width:2px;height:14px;background:#7c3aed}' +
        '.box.ex ol li::before{content:counter(fs);display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:#7c3aed;color:#fff;font-size:12px;font-weight:700;margin-right:8px}' +
        '.ans{background:#7c3aed;color:#fff;border:0}.q{border-left-color:#7c3aed;background:#f5f3ff}.space{border-color:#d8cff5}.box.key{background:#f5f3ff;border-color:#d8cff5}.lsB{background:#7c3aed}.lsS{border-color:#7c3aed}' },
      { id: 'muji', n: '牛皮極簡', sub: '國文', sw: ['#f5efe3', '#7b5b3a', '#efe6d6'], css:
        '.pg{background:#f5efe3;color:#3b3026;--spb:#f9f5ec;--spl:#e9dfcd}.hd{color:#8a7a66;border-color:#d8ccb6}.ft{color:#8a7a66}' +
        'h1{font-weight:500;font-size:30px}.lead{border-bottom:1px solid #7b5b3a;color:#6e5f4e}h2{font-weight:500;border-left:0;padding-left:0}' +
        '.lvb{background:#7b5b3a;border-radius:0}.lvbar i{background:#e3d8c4}.lvbar i.f{background:#bfa684}.lvbar i.c{background:#7b5b3a}' +
        '.box{border-radius:0;background:transparent;border:1px solid #cdbfa6}.box .bt{color:#7b5b3a;font-weight:500;letter-spacing:.15em}.box.ex{background:#efe6d6;border:0}.box.key{border:0;border-left:3px solid #7b5b3a}' +
        '.q{background:transparent;border-left:2px solid #7b5b3a;border-radius:0}.space{border:1px solid #d8ccb6;border-radius:0}.ans{background:#efe6d6;border:0;border-radius:0}' +
        'th{background:#efe6d6;color:#7b5b3a;font-weight:500}th,td{border-color:#d8ccb6}.ladc{border-color:#d8ccb6;border-radius:0}.lsB{background:#7b5b3a;border-radius:0}.lsS{border-color:#7b5b3a}.lsF b{border-color:#7b5b3a;color:#7b5b3a}' },
      { id: 'kissa', n: '焦糖拿鐵', sub: '歷史', font: 'hn', sw: ['#faf1e4', '#7a3e16', '#c26a2b'], css:
        '.pg{background:#faf1e4;color:#3a2a1e;font-family:' + HN + ';--spb:#fffaf2;--spl:#f1e4d0}.hd{color:#a1501b;border-color:#e3cfb3}.ft{color:#a1501b}' +
        'h1{color:#7a3e16}.lead{background:#7a3e16;color:#faf1e4;border:0;border-radius:18px;padding:14px 20px}h2{color:#7a3e16;border-left:0;padding-left:0}h3{color:#7a3e16}' +
        '.lvb{background:#c26a2b;border-radius:20px}.lvbar i{background:#ecdcc4}.lvbar i.f{background:#e0a77a}.lvbar i.c{background:#c26a2b}' +
        '.box{border-radius:14px;background:#f3e6d3;border:2px solid #e3cfb3}.box .bt{color:#a1501b}.box.ex{background:#fffaf2}.box.key{background:#fff7ec;border-color:#c26a2b}' +
        '.q{background:#f3e6d3;border-left-color:#c26a2b;border-radius:14px}.space{border:2px dashed #e3cfb3;border-radius:14px}.ans{background:#fffaf2;border-color:#e3cfb3}' +
        'th{background:#f3e6d3}th,td{border-color:#e3cfb3}.ladc{border-color:#e3cfb3;background:#fffaf2}.lsB{background:#c26a2b}.lsS{border-color:#7a3e16}' },
      { id: 'marker', n: '螢光重點', sub: '英文', font: 'hn', sw: ['#fff', '#fff176', '#ffd1dc'], css:
        '.pg{font-family:' + HN + '}.lead{border-bottom:2px solid #1d1d1f}' +
        'h2{border-left:0;padding-left:0;background:linear-gradient(transparent 55%,#ffd1dc 55%,#ffd1dc 85%,transparent 85%) no-repeat 0 0/100% 1.45em}.lvb{background:none;color:#1d1d1f;padding:0;font-size:21px;font-weight:800;letter-spacing:0}' +
        'b,strong,.box .bt{background:linear-gradient(transparent 55%,var(--hl,#fff176) 55%,var(--hl,#fff176) 92%,transparent 92%)}.box .bt{display:inline-block;padding:0 2px}' +
        '.box{background:transparent;border:0;padding:4px 0;border-radius:0}.box.def{--hl:#b9f6ca}.box.tip{--hl:#ffd1dc}.box.key{--hl:#b3e5fc}.box.ex{border:1.5px solid #1d1d1f;border-radius:10px;padding:12px 16px}' +
        '.q{background:transparent;border-left:3px solid #1d1d1f;border-radius:0}.space{border:1.5px dashed #ccc}.lsB{background:#1d1d1f}' },
      { id: 'kuma', n: '小熊奶茶', sub: '物理', font: 'hn', sw: ['#fffaf5', '#9c6b4e', '#f6ebe1'], css:
        '.pg{background:#fffaf5;font-family:' + HN + ';--spl:#f3e6da}h1,h2,h3{color:#7a4f37}.lead{border-bottom:3px dotted #c9a389}h2{border-left:0;padding-left:0}' +
        '.lvb{background:#9c6b4e;border-radius:20px}.lvbar i{background:#f0e2d5}.lvbar i.f{background:#d5b199}.lvbar i.c{background:#9c6b4e}' +
        '.box{background:#f6ebe1;border:0;border-radius:22px;position:relative;margin-top:22px}' +
        '.box::before,.box::after{content:"";position:absolute;top:-10px;width:22px;height:22px;border-radius:50%;background:#f6ebe1}.box::before{left:18px}.box::after{left:46px}' +
        '.box.ex{background:#fff;box-shadow:0 0 0 2px #ead8c6}.box.ex::before,.box.ex::after{background:#ead8c6}' +
        '.box.key{background:#9c6b4e;color:#fff}.box.key::before,.box.key::after{background:#9c6b4e}.box.key .bt{color:#ffe7cf}.box .bt{color:#9c6b4e}' +
        '.q{background:#f6ebe1;border-left:0;border-radius:18px}.space{border:2px dashed #ead8c6;border-radius:20px}.ans{background:#fff;border-color:#ead8c6;border-radius:18px}' +
        'th{background:#f6ebe1}th,td{border-color:#ead8c6}.ladc{border-color:#ead8c6;border-radius:20px}.lsB{background:#9c6b4e}.lsS{border-color:#9c6b4e}' }
    ];
    var layOf = function (id) { return LAYS.filter(function (x) { return x.id === id; })[0] || LAYS[0]; };
    /* 內嵌字型：SVG 畫成圖片時不會載外部字型，所以把這份講義用到的字向 Google Fonts 要「只含這些字」的小字型（text= 參數），轉成 data URL 放進樣式。
       只送出排序後的不重複單字（看不出原文）。抓不到就用系統字，照樣能生成。 */
    var FAM = { hn: 'Huninn', ns: 'Noto+Serif+TC' }, FNAME = { hn: 'NTHn', ns: 'NTns' }, faces = {};
    var fontCss = async function (lay, text) {
      if (!lay.font) return '';
      var fam = FAM[lay.font], have = faces[fam] || (faces[fam] = []), seen = {};
      have.forEach(function (f) { f.chars.forEach(function (c) { seen[c] = 1; }); });
      var need = Array.from(new Set(Array.from(String(text).replace(/\s/g, '')))).filter(function (c) { return !seen[c]; }).sort();
      var chunks = []; for (var i = 0; i < need.length; i += 120) chunks.push(need.slice(i, i + 120));
      var one = async function (cs) {
        var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 12000);
        try {
          var css = await (await fetch('https://fonts.googleapis.com/css2?family=' + fam + '&text=' + encodeURIComponent(cs.join('')), { signal: ac.signal })).text();
          var m = css.match(/url\((https:[^)]+)\)/); if (!m) return;
          var b = await (await fetch(m[1], { signal: ac.signal })).blob();
          var du = await new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(b); });
          have.push({ chars: cs, css: '@font-face{font-family:"' + FNAME[lay.font] + '";font-weight:400 800;src:url(' + du + ');unicode-range:' + cs.map(function (c) { return 'U+' + c.codePointAt(0).toString(16); }).join(',') + '}' });
        } catch (e) { console.warn('講義字型', e); } finally { clearTimeout(to); }
      };
      for (var j = 0; j < chunks.length; j += 4) await Promise.all(chunks.slice(j, j + 4).map(one));
      var inText = {}; Array.from(String(text)).forEach(function (c) { inText[c] = 1; });
      return have.filter(function (f) { return f.chars.some(function (c) { return inText[c]; }); }).map(function (f) { return f.css; }).join('');
    };
    /* 進度軌（rail 款）：每頁標出這一頁在第幾階 */
    var railHtml = function (plan, k) {
      if (!plan || !plan.steps || !plan.steps.length) return '';
      var st = [{ k: 0, title: '起點' }].concat(plan.steps.slice(0, 11));
      return '<div class="rail">' + st.map(function (x) { var c = x.k === k ? 'on' : x.k < k ? 'done' : ''; return '<i class="' + c + '"><em>' + x.k + '</em><span>' + esc(x.title) + '</span></i>'; }).join('') + '</div>';
    };
    /* 設定裡的排版預覽：九款各用一科示範（12/20 Richard：國文、英文、微積分、電學、化學、物理、哲學、歷史…） */
    var SAMPLE = {
      book: { t: '電子學・二極體', s: ['只讓電流走一邊', '導通電壓', '半波整流', '全波整流'], m:
        '# 二極體\n> 從「電流的單行道」爬到「把交流電變成直流電」\n## 第 1 階　只讓電流走一邊\n[觀察]\n把電池反過來接，燈泡照樣亮；中間串一顆二極體再反接，燈泡就不亮了。\n[/]\n[定義]\n**二極體 (Diode)**：只讓電流從陽極流向陰極的元件。順向時導通，反向時幾乎沒有電流。\n[/]\n[例題] 5 V 電源串一顆矽二極體和 1 kΩ 電阻，電流是多少？\n1. 順向導通，二極體壓降約 $0.7$ V\n2. 電阻上的電壓：$5-0.7=4.3$ V\n3. $I=\\frac{4.3}{1000}=4.3$ mA\n[/]\n[注意]\n先判斷是順向還是反向；反向時電流當作 0，不能再減 0.7 V。\n[/]\n?3 電源改成 12 V，電流變成多少？' },
      emt: { t: '電學・節點電壓法', s: ['節點與參考點', '用 KCL 列方程式', '解聯立', '加入電壓源'], m:
        '# 節點電壓法\n> 從「會用 KCL」爬到「任何電路都能一次列完方程式」\n## 第 1 階　節點與參考點\n[觀察]\n導線連在一起的地方電壓都一樣，所以整塊導線可以當成「一個點」。\n[/]\n[定義]\n**節點電壓**：某個節點相對於參考點的電壓，寫成 $v_1, v_2$。**參考點**：自己選一個節點當 0 V。\n[/]\n[例題] 兩個節點、三個電阻，列出節點 1 的方程式。\n1. 每條支路都寫「流出」：$\\frac{v_1}{4}+\\frac{v_1-v_2}{2}=2$\n2. 整理：$3v_1-2v_2=8$\n[/]\n[注意]\n一律寫流出，就不用先猜方向；算出負號代表其實是流進。\n[/]\n?3 把 2 Ω 換成 4 Ω，重新列出節點 1 的方程式。' },
      card: { t: '生物・細胞呼吸', s: ['葡萄糖拆開', '糖解作用', '克氏循環', '電子傳遞鏈'], m:
        '# 細胞呼吸\n> 從「吃進去的糖」一路追到「細胞拿到的能量」\n## 第 1 階　葡萄糖拆開\n[觀察]\n跑步時呼吸變快、肌肉發熱：身體正在把糖「燒」掉，換成能用的能量。\n[/]\n[定義]\n**細胞呼吸**：細胞把葡萄糖分解成二氧化碳和水，同時產生 **ATP**（細胞的能量貨幣）。\n[/]\n[例題] 一分子葡萄糖完全分解，總反應式是什麼？\n1. 反應物：葡萄糖＋氧氣\n2. 產物：二氧化碳＋水＋能量\n3. $C_6H_{12}O_6+6O_2\\to6CO_2+6H_2O$\n[/]\n[學會了嗎]\n你能說出細胞呼吸「吃進什麼、吐出什麼」嗎？\n[/]' },
      luxe: { t: '哲學・笛卡兒的懷疑', s: ['懷疑一切', '我思故我在', '心物二元', '對後世的影響'], m:
        '# 笛卡兒：我思故我在\n> 從「什麼都可以懷疑」走到「唯一不能懷疑的那一件事」\n## 第 1 階　懷疑一切\n[觀察]\n夢裡的一切都很真實，醒來才知道是假的。那你怎麼確定現在不是在做夢？\n[/]\n[定義]\n**方法論的懷疑**：把所有「有可能是錯的」想法先放一邊，只留下完全確定的東西。\n[/]\n[例題] 用笛卡兒的方法檢查「我有一隻手」。\n1. 感官會騙人（例如幻肢）\n2. 我可能在做夢\n3. 所以這句話「可以被懷疑」，先放一邊\n[/]\n[深入一點]\n懷疑不是目的，而是工具：先拆掉所有地基，才能找到最穩的那一塊。\n[/]\n?3 舉一個你覺得「絕對不可能懷疑」的例子，並試著懷疑它。' },
      rail: { t: '微積分・連鎖律', s: ['函數套函數', '連鎖律公式', '多層套用', '隱函數微分'], m:
        '# 連鎖律\n> 從「會微分單一函數」爬到「任何套在一起的函數都會微分」\n## 第 1 階　函數套函數\n[觀察]\n$y=(3x+1)^5$ 不是單純的 $x^5$，而是「先算 $3x+1$，再五次方」：外面一層、裡面一層。\n[/]\n[定義]\n**合成函數**：$y=f(g(x))$，$g$ 是內層、$f$ 是外層。\n[/]\n[例題] 求 $y=(3x+1)^5$ 的導數。\n1. 內層 $u=3x+1$，$\\frac{du}{dx}=3$\n2. 外層 $y=u^5$，$\\frac{dy}{du}=5u^4$\n3. 相乘：$\\frac{dy}{dx}=15(3x+1)^4$\n[/]\n?4 求 $y=\\sin(x^2)$ 的導數。' },
      flow: { t: '化學・莫耳計算', s: ['莫耳是什麼', '質量換莫耳', '化學計量', '限量試劑'], m:
        '# 莫耳與化學計量\n> 從「一打＝12 個」的想法，爬到算出反應要放多少藥品\n## 第 1 階　莫耳是什麼\n[觀察]\n一打雞蛋是 12 顆。原子太小，化學家用一個很大的「打」來數它們。\n[/]\n[定義]\n**莫耳 (mol)**：$6.02\\times10^{23}$ 個粒子。**莫耳質量**：1 莫耳的質量，數值等於原子量（g/mol）。\n[/]\n[例題] 36 g 的水是幾莫耳？\n1. 水的莫耳質量：$2\\times1+16=18$ g/mol\n2. 莫耳數＝質量÷莫耳質量\n3. $36\\div18=2$ mol\n[/]\n?3 88 g 的二氧化碳是幾莫耳？' },
      muji: { t: '國文・〈出師表〉', s: ['寫作背景', '危急存亡之秋', '親賢臣遠小人', '鞠躬盡瘁'], m:
        '# 諸葛亮〈出師表〉\n> 從「為什麼要寫這封信」讀到「一句話看出一個人的忠誠」\n## 第 1 階　寫作背景\n[觀察]\n出兵前，一位老臣寫信給年輕的皇帝。他擔心的不是打仗，而是自己離開後朝廷會不會變。\n[/]\n[定義]\n**表**：臣子寫給君主的奏章，用來陳述心意、提出請求。\n[/]\n[例題] 「今天下三分，益州疲弊，此誠危急存亡之秋也」在說什麼？\n1. 天下分成魏、蜀、吳三國\n2. 蜀漢（益州）國力疲弱\n3. 正是生死關頭，所以要奮起\n[/]\n[學會了嗎]\n你能用一句話說出諸葛亮寫這篇的目的嗎？\n[/]' },
      kissa: { t: '歷史・工業革命', s: ['為什麼在英國', '蒸汽機', '工廠與城市', '影響全世界'], m:
        '# 工業革命\n> 從「一台機器」看懂世界怎麼變成現在的樣子\n## 第 1 階　為什麼在英國\n[觀察]\n十八世紀的英國有煤、有鐵、有殖民地市場，還有很多想賺錢的商人。\n[/]\n[定義]\n**工業革命**：大約 1760 年起，用機器取代手工生產，帶來經濟與社會的大轉變。\n[/]\n[例題] 為什麼工業革命先發生在英國？\n1. 資源：煤礦與鐵礦豐富\n2. 市場：海外殖民地需要大量商品\n3. 資金：海外貿易累積大量財富\n[/]\n[深入一點]\n「圈地運動」讓很多農民失去土地，只好進城當工人，工廠因此不缺人手。\n[/]' },
      marker: { t: '英文・現在完成式', s: ['時間軸上的兩個點', 'have + p.p.', 'for 和 since', '和過去式比較'], m:
        '# Present Perfect 現在完成式\n> 從「過去發生、現在還有影響」這個感覺，學會什麼時候用它\n## 第 1 階　時間軸上的兩個點\n[觀察]\n「I have lost my key.」鑰匙在過去弄丟，**現在**還找不到，所以進不了家門。\n[/]\n[定義]\n**現在完成式**：**have / has + 過去分詞**，表示過去的事和現在有關。\n[/]\n[例題] 選對的句子：I ___ (finish) my homework, so I can play now.\n1. 重點是「現在可以玩」\n2. 過去做完、影響到現在\n3. 答案：**have finished**\n[/]\n?3 用現在完成式寫一句和你今天有關的句子。' },
      kuma: { t: '物理・牛頓第二定律', s: ['力讓速度改變', 'F = ma', '多個力', '摩擦力'], m:
        '# 牛頓第二定律\n> 從「推一下東西會動」爬到「算出它加速多快」\n## 第 1 階　力讓速度改變\n[觀察]\n推空的購物車很輕鬆，裝滿東西就很難推動：一樣的力，東西越重越難加速。\n[/]\n[定義]\n**牛頓第二定律**：$F=ma$，合力等於質量乘上加速度。\n[/]\n[例題] 2 kg 的箱子受 10 N 的力，加速度多少？\n1. 寫下公式：$a=\\frac{F}{m}$\n2. 代入：$a=\\frac{10}{2}$\n3. 答案：$5\\ \\text{m/s}^2$\n[/]\n[學會了嗎]\n同一個力推兩倍重的箱子，加速度會變幾倍？\n[/]' }
    };
    /* ---------- 排版、分頁、畫成圖 ---------- */
    var PW = 794, PH = 1123, MX = 64, MT = 70, MB = 64;
    var CSS = function (lay) {
      return '*{box-sizing:border-box}html,body{margin:0;background:#fff}' +
        '.pg{width:' + PW + 'px;height:' + PH + 'px;position:relative;overflow:hidden;background:#fff;color:#1d1d1f;font:15.5px/1.75 "Noto Sans TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif}' +
        '.in{position:absolute;left:' + MX + 'px;right:' + MX + 'px;top:' + MT + 'px}' +
        '.hd{position:absolute;left:' + MX + 'px;right:' + MX + 'px;top:28px;display:flex;justify-content:space-between;font-size:11.5px;color:#8a8a8e;letter-spacing:.08em;border-bottom:1px solid #ececec;padding-bottom:8px}' +
        '.ft{position:absolute;left:0;right:0;bottom:26px;text-align:center;font-size:11.5px;color:#9a9a9e;letter-spacing:.1em}' +
        '#doc{width:' + (PW - 2 * MX) + 'px}' +
        'h1{font-size:30px;line-height:1.3;margin:0 0 10px;font-weight:800;letter-spacing:.01em}' +
        '.lead{font-size:16px;color:#55555a;margin:0 0 22px;padding-bottom:16px;border-bottom:3px solid #111}' +
        'h2{font-size:21px;line-height:1.4;margin:26px 0 10px;font-weight:800;padding-left:12px;border-left:5px solid #b08a3e}' +
        'h3{font-size:17px;margin:18px 0 6px;font-weight:700}h4{font-size:15.5px;margin:12px 0 4px}' +
        'p{margin:6px 0}ul,ol{margin:6px 0;padding-left:26px}li{margin:3px 0}b,strong{font-weight:700}' +
        'table{border-collapse:collapse;width:100%;margin:10px 0;font-size:14.5px}th,td{border:1px solid #d9d9dc;padding:6px 9px;text-align:left;vertical-align:top}th{background:#f4f2ec;font-weight:700}' +
        'blockquote{margin:8px 0;padding:6px 14px;border-left:3px solid #ccc;color:#555}hr{border:0;border-top:1px solid #e3e3e3;margin:16px 0}' +
        '.box{margin:12px 0;padding:12px 16px;border-radius:12px;border:1.5px solid #e2e2e2;background:#fafafa}' +
        '.box:where(.idea){background:#f2f7ff;border-color:#cfe0fb}.box:where(.def){background:#fbf7ee;border-color:#e6d6ae}.box:where(.ex){background:#fff;border-color:#d4d4d8}' +
        '.box:where(.tip){background:#fff5f2;border-color:#f3cfc4}.box:where(.key){background:#f3f8f1;border-color:#cfe3c6}' +
        '.q{margin:14px 0 4px;padding:10px 14px;border-radius:10px;background:#f6f6f7;border-left:4px solid #111}' +
        '.space{border:1.5px dashed #d0d0d4;border-radius:10px;margin:4px 0 12px;background:repeating-linear-gradient(var(--spb,#fff),var(--spb,#fff) 29px,var(--spl,#eeeef0) 29px,var(--spl,#eeeef0) 30px)}' +
        '.box .bt{font-weight:700;font-size:13.5px;margin-bottom:4px;color:#55555a;letter-spacing:.04em}.tab,.rail{display:none}' +
        '.box:where(.kc){background:#f3f6fb;border-color:#c9d3e6;border-left:4px solid #1b3358}.box:where(.fm){text-align:center}.box:where(.fm) .bt{text-align:left}.an{font-weight:700}' +
        '.fig{margin:12px 0;text-align:center}.fig svg{max-width:100%;height:auto}.fig figcaption{font-size:12.5px;color:#666;margin-top:4px;text-indent:0}' +
        '.ans{margin:10px 0;padding:10px 14px;border-radius:10px;background:#fafafa;border:1px solid #e5e5e8}' +
        'h2.st{border-left:0;padding-left:0;display:flex;flex-wrap:wrap;align-items:center;gap:10px}.lvb{display:inline-block;padding:3px 10px;border-radius:7px;background:#111;color:#fff;font-size:13px;font-weight:700;letter-spacing:.06em;line-height:1.5}' +
        '.lvbar{display:flex;gap:3px;flex-basis:100%;margin-top:2px}.lvbar i{flex:1;height:4px;border-radius:2px;background:#ececee}.lvbar i.f{background:#c9b48a}.lvbar i.c{background:#111}' +
        '.ladc{margin:4px 0 18px;padding:16px 18px;border:1.5px solid #e4e4e6;border-radius:14px}.lsH{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:10px}.lsH b{font-size:15px}.lsH span{font-size:12px;color:#8a8a8e}' +
        '.lsS{display:flex;align-items:flex-end;gap:4px;height:92px;border-bottom:1.5px solid #111;padding:0 2px}.lsB{flex:1;background:linear-gradient(#2a2a2d,#111);border-radius:5px 5px 0 0;display:flex;justify-content:center}.lsB em{font-style:normal;color:#fff;font-size:11.5px;font-weight:700;margin-top:4px}' +
        '.lsT{columns:2;column-gap:24px;margin:10px 0 4px;padding-left:24px;font-size:13.5px;line-height:1.6}.lsT li{margin:1px 0;break-inside:avoid}.lsF{margin:6px 0 0;font-size:13px;color:#55555a}.lsF b{display:inline-block;margin-right:8px;padding:0 7px;border-radius:5px;border:1px solid #111;color:#111;font-size:12px}' +
        '.mth svg{vertical-align:middle;max-width:100%}.mth.d{display:block;text-align:center;margin:8px 0;overflow:hidden}.mth.raw{font-family:ui-monospace,Consolas,monospace;font-size:13.5px;color:#444}' + (lay && lay.css || '') + (lay && lay.fc || '');
    };
    var frame = function (lay) {
      var f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.setAttribute('aria-hidden', 'true');
      f.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + PW + 'px;height:' + PH + 'px;border:0;visibility:hidden';
      f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>' + CSS(lay) + '</style></head><body><div class="pg"><div class="in"><div id="doc"></div></div></div></body></html>';
      document.body.appendChild(f);
      return new Promise(function (res) { f.onload = function () { res(f); }; });
    };
    var outerH = function (e) { var cs = e.ownerDocument.defaultView.getComputedStyle(e); return e.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0); };
    /* 把排好的內容切成一頁一頁：一般元素整塊搬；比一頁還高的清單、表格、方框再拆成子元素；標題不放在頁尾 */
    var paginate = function (doc, lay) {
      var root = doc.getElementById('doc'), cap = (lay && lay.cap) || PH - MT - MB - 20, pages = [], cur = [], used = 0;
      var blocks = [];
      var push = function (e) {
        var h = outerH(e), TG = e.tagName.toUpperCase();
        if (h > cap && e.children.length > 1 && /^(UL|OL|TABLE|DIV|BLOCKQUOTE)$/.test(TG)) {
          var kids = TG === 'TABLE' ? Array.from(e.querySelectorAll('tr')) : Array.from(e.children), head = TG === 'TABLE' ? e.querySelector('tr') : null;
          var chunk = null, ch = 0, cuts = [];
          kids.forEach(function (k) { var kh = outerH(k); if (!chunk || ch + kh > cap - 60) { chunk = []; ch = 0; cuts.push(chunk); } chunk.push(k); ch += kh; });
          cuts.forEach(function (c, i) {
            var w = e.cloneNode(false); if (TG === 'TABLE') { var tb = doc.createElement('tbody'); if (i && head) tb.appendChild(head.cloneNode(true)); c.forEach(function (k) { tb.appendChild(k.cloneNode(true)); }); w.appendChild(tb); }
            else c.forEach(function (k) { w.appendChild(k.cloneNode(true)); });
            if (TG === 'OL' && i) { var st0 = 1; for (var j = 0; j < i; j++) st0 += cuts[j].length; w.setAttribute('start', String(st0)); }
            blocks.push({ html: w.outerHTML, h: 0, el: w, tag: TG });
          });
          return;
        }
        blocks.push({ html: e.outerHTML, h: h, tag: TG });
      };
      /* clean() 回傳的是包一層的 <div>：要拆開那一層，否則整份被當成一塊硬切，「標題不放頁尾」「練習題／詳解換新頁」都不會生效 */
      var top = root.children.length === 1 && root.firstElementChild.tagName.toUpperCase() === 'DIV' && !root.firstElementChild.className ? root.firstElementChild : root;
      Array.from(top.children).forEach(push);
      /* 拆開的部分要重新量高度 */
      blocks.forEach(function (b) { if (!b.h) { var tmp = doc.createElement('div'); tmp.innerHTML = b.html; root.appendChild(tmp); b.h = outerH(tmp.firstChild); root.removeChild(tmp); } });
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i], h = b.h, isHead = /^H[1-4]$/.test(b.tag);
        var need = h + (isHead && blocks[i + 1] ? Math.min(blocks[i + 1].h, 120) : 0);
        /* 解答開新的一頁 */
        var newPage = cur.length && ((b.tag === 'H2' && /解答|詳解|練習題/.test(b.html)) || (b.tag === 'H1' && /第\s*\d+\s*章|附錄|總整理|使用說明|目錄/.test(b.html)));
        if (cur.length && (used + need > cap || newPage)) { pages.push(cur); cur = []; used = 0; }
        cur.push(b.html); used += h;
      }
      if (cur.length) pages.push(cur);
      return pages;
    };
    var renderPage = async function (html, n, total, title, scale, lay, extra) {
      var inner = '<div class="pg" xmlns="http://www.w3.org/1999/xhtml"><div class="hd"><span>' + esc(lay && lay.hd ? lay.hd[0] : title) + '</span><span>' + esc(lay && lay.hd ? lay.hd[1] : 'NOTE THINGS 學習講義') + '</span></div>' +
        (lay && lay.tab ? '<div class="tab">' + esc(String(title).split(/[・·\s]/)[0].slice(0, 8)) + '</div>' : '') + (extra || '') +
        '<div class="in"><div id="doc">' + html + '</div></div><div class="ft">' + n + ' / ' + total + '</div></div>';
      /* foreignObject 要 XHTML：先用 XMLSerializer 轉一次 */
      var tmp = new DOMParser().parseFromString('<!doctype html><html><body>' + inner + '</body></html>', 'text/html');
      var xhtml = new XMLSerializer().serializeToString(tmp.body.firstChild);
      var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + PW + '" height="' + PH + '"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>' + CSS(lay) + '</style>' + xhtml + '</div></foreignObject></svg>';
      var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
      var im = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('第 ' + n + ' 頁畫不出來')); }; i.src = url; });
      var c = document.createElement('canvas'); c.width = Math.round(PW * scale); c.height = Math.round(PH * scale);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      return await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.92); });
    };
    /* JPEG 一頁一張 → PDF（A4） */
    var makePdf = async function (jpgs, scale) {
      var enc = new TextEncoder(), parts = [], off = 0, xref = [];
      var add = function (x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); off += b.length; };
      var obj = function (id, body) { xref[id] = off; add(id + ' 0 obj\n'); (Array.isArray(body) ? body : [body]).forEach(add); add('\nendobj\n'); };
      var W = 595.28, H = 841.89, N = jpgs.length, kids = [];
      add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
      for (var i = 0; i < N; i++) kids.push((3 + i * 3) + ' 0 R');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Count ' + N + ' /Kids [' + kids.join(' ') + '] >>');
      for (var k = 0; k < N; k++) {
        var id = 3 + k * 3, data = new Uint8Array(await jpgs[k].arrayBuffer()), cs = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
        obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' + (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>');
        obj(id + 1, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
        obj(id + 2, ['<< /Type /XObject /Subtype /Image /Width ' + Math.round(PW * scale) + ' /Height ' + Math.round(PH * scale) + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + data.length + ' >>\nstream\n', data, '\nendstream']);
      }
      var xs = off, n = 3 + N * 3, x = 'xref\n0 ' + n + '\n0000000000 65535 f \n';
      for (var j = 1; j < n; j++) x += String(xref[j]).padStart(10, '0') + ' 00000 n \n';
      add(x + 'trailer\n<< /Size ' + n + ' /Root 1 0 R >>\nstartxref\n' + xs + '\n%%EOF');
      return new Blob(parts, { type: 'application/pdf' });
    };
    /* HTML → 每頁 JPEG（給筆記）＋PDF（給雲端／下載） */
    /* 12/20 Richard：講義上不要特別強調階梯（第 k 階、階梯圖、進度格都不畫）。內容照樣一節一節線性往上；
       這裡只把標題前的「第 k 階」拿掉，留 data-k 給「階梯導航」款的側邊導覽用 */
    var decorate = function (root, doc) {
      var RX = /^\s*第\s*(\d+)\s*階[\s\u3000：:、.．]*/;
      Array.from(root.querySelectorAll('h2')).forEach(function (h) {
        var m = RX.exec(h.textContent); if (!m) return;
        var tw = doc.createTreeWalker(h, NodeFilter.SHOW_TEXT), tn; while ((tn = tw.nextNode())) { if (tn.nodeValue.trim()) { tn.nodeValue = tn.nodeValue.replace(RX, ''); break; } }
        h.setAttribute('data-k', m[1]);
      });
    };
    var layout = async function (html, title, onp, plan, opt) {
      opt = opt || {};
      var L0 = layOf(opt.lay || getSet().lay), lay = { id: L0.id, css: L0.css, tab: L0.tab, rail: L0.rail, font: L0.font, cap: L0.cap, hd: opt.hd, fc: '' };
      if (lay.font) {
        var txt = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html').body.textContent + title + '先觀察定義例題注意深入一點學會了嗎？練習起點0123456789 /NOTETHINGS學習講義' + (plan && plan.steps ? plan.steps.map(function (x) { return x.title; }).join('') : '') + (opt.hd ? opt.hd.join('') : '') + '公式範例關鍵觀念答：第章部';
        try { lay.fc = await fontCss(L0, txt); } catch (e) { lay.fc = ''; }
      }
      var f = await frame(lay);
      try {
        var d = f.contentDocument, root = d.getElementById('doc');
        root.appendChild(clean(html, d)); await math(root, d); try { decorate(root, d); } catch (e) { console.warn('ladder decorate', e); }
        try { await d.fonts.ready; } catch (e) {}
        fitSvg(root);
        await new Promise(function (r) { setTimeout(r, 60); });
        /* 畫質（12/20 Richard 說太糊）：至少 2560（螢幕上講義底圖的長邊）。12/29 起 24 頁以內畫 300 dpi，匯出、列印才清楚；超過 20 MB 的 PDF 匯入時會被重新壓縮，所以太大就退回 2560 */
        var HI = 3508 / 1123;
        var pages = paginate(d, lay), out = [], sc = opt.scale || (pages.length <= 24 ? HI : 2560 / 1123), kNow = 0, sum = 0, N = opt.first ? 1 : pages.length;
        for (var i = 0; i < N; i++) {
          var ph = pages[i].join(''), ks = ph.match(/data-k="(\d+)"/g); if (ks) kNow = +ks[ks.length - 1].match(/\d+/)[0];
          onp && onp(i + 1, pages.length);
          out.push(await renderPage(ph, i + 1, pages.length, title, sc, lay, lay.rail ? railHtml(plan, kNow) : '')); sum += out[i].size;
          if (sc === HI && !opt.scale && sum > 18e6) { sc = 2560 / 1123; out = []; sum = kNow = 0; i = -1; }
        }
        if (opt.first) return { jpgs: out };
        return { jpgs: out, pdf: await makePdf(out, sc) };
      } finally { f.remove(); }
    };
    /* 預覽：用這款的示範科目畫第一頁（快取） */
    var prevCache = {};
    var preview = function (id) {
      if (prevCache[id]) return prevCache[id];
      var S0 = SAMPLE[id]; if (!S0) return Promise.reject(new Error('no sample')); var plan = { start: '', noLad: 1, steps: S0.s.map(function (t, i) { return { k: i + 1, title: t }; }) };
      return (prevCache[id] = layout(fromMark(S0.m), S0.t, null, plan, { lay: id, first: true, scale: 1 }).then(function (r) { return URL.createObjectURL(r.jpgs[0]); }).catch(function (e) { delete prevCache[id]; throw e; }));
    };

    /* ---------- 面板 ---------- */
    var close = function (keep) { if (!el) return; var sh = el.querySelector('.hoSheet'), clear = function () { if (el && keep !== 1 && el.querySelector('.hoSheet') === sh) el.innerHTML = ''; }; if (window.__ntFluid) return window.__ntFluid.bye(el, sh, clear); el.classList.remove('on'); setTimeout(function () { if (!el.classList.contains('on')) clear(); }, 240); };
    var open = async function (pre) {
      pre = pre || {};
      var host = $('ntFiles'); if (!host) return;
      if (!el) { el = document.createElement('div'); el.id = 'ntHo'; host.appendChild(el); }
      if (running) { el.classList.add('on'); return; }
      var S = getSet(), a = FA();
      var subj = pre.topic != null ? pre.topic : (a && a.selName()) || '';
      /* 12/20 Richard：0.3 秒看懂。主畫面只留 主題／程度／形式／生成；資料來源、要求、補充說明收進「資料與要求」 */
      el.innerHTML = '<div class="hoSheet hoMini" role="dialog" aria-label="一鍵生成學習講義"><div class="hoTop"><h2>' + IC.ho + '一鍵講義</h2><button type="button" class="nfBtn ico" data-x aria-label="關閉"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
        '<input id="hoTopic" class="hoBig" type="text" maxlength="60" placeholder="主題，例如：連鎖律" value="' + esc(subj) + '">' +
        '<div id="hoLvWrap"></div>' +
        '<div class="hoChips">' + OPTS.map(function (o) { return '<button type="button" data-o="' + o.k + '" title="' + o.d + '" class="' + (S.opts.indexOf(o.k) >= 0 ? 'on' : '') + '"><b>' + o.n + '</b></button>'; }).join('') + '</div>' +
        '<button type="button" class="hoLayB" id="hoLayB" aria-label="選排版"><span class="hoSw" id="hoLaySw"></span><span>排版</span><b id="hoLayN"></b><i></i></button>' +
        '<button type="button" class="hoMoreB" id="hoMoreB" aria-expanded="false"><span>資料與要求</span><em id="hoCnt"></em><i></i></button>' +
        '<div class="hoAdv" id="hoAdv"><div>' +
        '<div id="hoSrc" class="hoSrc"><p class="hoSub">讀取中…</p></div>' +
        '<button type="button" class="nfBtn" id="hoAdd">' + IC.up + '<span>加入檔案</span></button><div id="hoLocal" class="hoSrc"></div>' +
        '<input id="hoLvNote" type="text" maxlength="120" placeholder="（選填）已經會什麼、卡在哪">' +
        '<textarea id="hoPrompt" rows="2" placeholder="（選填）講義要求，例如：多用生活例子">' + esc(S.prompt) + '</textarea>' +
        '</div></div>' +
        '<button type="button" class="nfBtn pri hoGoB" id="hoGo">' + IC.ho + '<span>生成</span></button><p class="hoSub hoTiny">約 3～5 分鐘，完成後變成一本可以寫的筆記</p></div>';
      if (!pre.dry) el.classList.add('on');
      var local = [], lvSel = +(localStorage.getItem('nt_ho_lv') || 1) || 0, useCont = true;
      /* 程度：五個點一條直線；同主題有上一份就多一顆「接著第 k 階」 */
      var drawLv = function () {
        if (!$('hoTopic')) return; /* 打完主題馬上按生成，這個計時才到，欄位已經換掉了 */
        var cont = getLad($('hoTopic').value.trim()), off = cont && useCont;
        $('hoLvWrap').innerHTML = '<div class="hoLv' + (off ? ' off' : '') + '">' + LEVELS.map(function (L0) { return '<button type="button" data-lv="' + L0.k + '" title="' + L0.d + '" class="' + (!off && L0.k === lvSel ? 'on' : '') + (!off && L0.k < lvSel ? ' past' : '') + '"><i></i><b>' + L0.n + '</b></button>'; }).join('') + '</div>' +
          (cont ? '<button type="button" class="hoCont' + (useCont ? ' on' : '') + '" data-cont title="' + esc(cont.next || '') + '"><b>接著上一份往下學</b><span>' + esc(cont.title) + '</span></button>' : '');
        var n = $('hoLvNote'); if (n) n.hidden = !!off;
      };
      var cnt = function () { var k = el.querySelectorAll('#hoAdv input[type=checkbox]:checked').length; $('hoCnt').textContent = k ? k + ' 份' : ''; };
      $('hoMoreB').onclick = function () { var o = el.classList.toggle('adv'); this.setAttribute('aria-expanded', o ? 'true' : 'false'); };
      el.onchange = function (e) { if (e.target.type === 'checkbox') cnt(); };
      var drawLay = function () { var L1 = layOf(getSet().lay); $('hoLayN').textContent = L1.n; $('hoLaySw').innerHTML = L1.sw.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join(''); };
      drawLay(); $('hoLayB').onclick = function () { picker(drawLay); };
      drawLv(); if (pre.dry) { el.offsetHeight; return; }   /* 排練：看不見的時候先排一次版，第一次按就不用現算字的大小 */
      var tT = 0; $('hoTopic').addEventListener('input', function () { clearTimeout(tT); tT = setTimeout(drawLv, 250); });
      el.onclick = function (e) {
        if (e.target === el || e.target.closest('[data-x]')) return close();
        var c = e.target.closest('.hoChips button'); if (c) { c.classList.toggle('on'); return; }
        var v = e.target.closest('[data-lv]'); if (v) { lvSel = +v.dataset.lv; try { localStorage.setItem('nt_ho_lv', String(lvSel)); } catch (x) {} useCont = false; drawLv(); return; }
        if (e.target.closest('[data-cfgo]')) { T().__mixDrive.token(true).then(function () { open(Object.assign({}, pre, { topic: $('hoTopic').value })); }, function () {}); return; }
        if (e.target.closest('[data-cont]')) { useCont = !useCont; drawLv(); return; }
      };
      $('hoAdd').onclick = function () {
        var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'application/pdf,image/*,.txt,.md,.csv,.docx,.pptx';
        inp.onchange = function () { Array.from(inp.files || []).forEach(function (f) { local.push(f); }); drawLocal(); }; inp.click();
      };
      var drawLocal = function () { $('hoLocal').innerHTML = local.map(function (f, i) { return '<label class="hoChk"><input type="checkbox" checked data-l="' + i + '"><span>' + esc(f.name) + '</span><em>' + fmtSize(f.size) + '</em></label>'; }).join(''); cnt(); };
      /* 上課紀錄＋雲端硬碟檔案 */
      var L = await lessons(), cf = [];
      if (driveOn()) { try { var CL = T().__mixCloud; cf = ((await CL.list()).files || []).filter(function (f) { return f.path.indexOf('up/') === 0 && !/\.(json)$/i.test(f.path) || /\.講義\.json$/.test(f.path); }).sort(function (a, b) { return b.t - a.t; }).slice(0, 40); } catch (e) {} }
      var again = driveOn() && !cf.length && (function () { try { var d = T().__mixDrive; return !d.native && !d.live(); } catch (e) { return false; } })();
      if (!el.classList.contains('on')) return;
      var want = (pre.cloud || []), kw = String(subj || '').trim();
      var hit = function (s) { return kw && s && (s.indexOf(kw) >= 0 || kw.indexOf(s) >= 0); };
      var html = '';
      if (L.length) html += '<div class="hoGrp">上課紀錄</div>' + L.map(function (x, i) { var l = x.l; var on = !want.length && (hit(l.subj) || hit(l.title) || (!kw && i < 3));
        return '<label class="hoChk"><input type="checkbox" data-les="' + i + '"' + (on ? ' checked' : '') + '><span>' + esc(l.title || '上課紀錄') + '</span><em>' + esc((l.subj ? l.subj + '・' : '') + day(l.start)) + '</em></label>'; }).join('');
      if (cf.length) html += '<div class="hoGrp">雲端硬碟</div>' + cf.map(function (f, i) { var sj = f.path.split('/')[1], on = want.indexOf(f.path) >= 0 || (!want.length && hit(sj));
        return '<label class="hoChk"><input type="checkbox" data-cf="' + i + '"' + (on ? ' checked' : '') + '><span>' + esc(f.path.split('/').pop()) + '</span><em>' + esc(sj) + '</em></label>'; }).join('');
      else if (again) html += '<div class="hoGrp">雲端硬碟</div><button type="button" class="nfBtn" style="margin-bottom:14px" data-cfgo>' + IC.cloud + '<span>連接</span></button>';

      /* 12/25 合併：手寫筆記、錯題本、公式庫也能當資料（以前只有筆記裡的「複習」讀得到，那邊又讀不到上課紀錄） */
      var nbs = [], wantN = pre.nb || [];
      if (window.__ntMerge) { nbs = await window.__ntMerge.books(); if (!el.classList.contains('on') || !$('hoSrc')) return;
        if (nbs.length) html = '<div class="hoGrp">我的筆記（手寫也看得懂，最多讀 12 頁）</div>' + nbs.map(function (n, i) { var on = wantN.length ? wantN.indexOf(n.id) >= 0 : !want.length && kw && hit(n.subj);
          return '<label class="hoChk"><input type="checkbox" data-nb="' + i + '"' + (on && nbs.filter(function (x, j) { return j < i && hit(x.subj); }).length < 3 ? ' checked' : '') + '><span>' + esc(n.title) + '</span><em>' + esc((n.subj ? n.subj + '・' : '') + n.pages + ' 頁') + '</em></label>'; }).join('') + html;
        var ex = window.__ntMerge.extras(); if (ex.length) html += '<div class="hoGrp">複習</div>' + ex.map(function (x, i) { return '<label class="hoChk"><input type="checkbox" data-ex="' + i + '"><span>' + esc(x.label) + '</span><em>' + x.n + '</em></label>'; }).join('');
      }
      if (!html && !Dev.has()) html = '<p class="hoSub">還沒有上課紀錄或資料，用主題就能生成。</p>';
      var df = []; if (Dev.has()) { try { df = (Dev.files() || await Dev.list()).slice(0, 60); } catch (e) {} }
      var wantD = pre.dev || [];
      if (df.length) html += '<div class="hoGrp">裝置資料夾「' + esc(Dev.name()) + '」</div>' + df.map(function (f, i) { var on = wantD.indexOf(f.path) >= 0 || (!wantD.length && !want.length && hit(f.path));
        return '<label class="hoChk"><input type="checkbox" data-df="' + i + '"' + (on ? ' checked' : '') + '><span>' + esc(f.name) + '</span><em>' + esc(f.path.indexOf('/') > 0 ? f.path.replace(/\/[^/]*$/, '') : fmtSize(f.size)) + '</em></label>'; }).join('');
      $('hoSrc').innerHTML = html; cnt();
      $('hoGo').onclick = function () {
        var opts = Array.from(el.querySelectorAll('.hoChips button.on')).map(function (b) { return b.dataset.o; }); if (!opts.length) opts = ['detail'];
        var pick = {
          topic: $('hoTopic').value.trim(), opts: opts, prompt: $('hoPrompt').value.trim(),
          lv: (function () { var c = getLad($('hoTopic').value.trim()); return c && useCont ? { cont: c } : { k: lvSel, note: ($('hoLvNote') && $('hoLvNote').value.trim()) || '' }; })(),
          les: Array.from(el.querySelectorAll('[data-les]:checked')).map(function (c) { return L[+c.dataset.les]; }),
          cloud: Array.from(el.querySelectorAll('[data-cf]:checked')).map(function (c) { return cf[+c.dataset.cf]; }),
          dev: Array.from(el.querySelectorAll('[data-df]:checked')).map(function (c) { return df[+c.dataset.df]; }),
          nb: Array.from(el.querySelectorAll('[data-nb]:checked')).map(function (c) { return nbs[+c.dataset.nb]; }),
          ex: Array.from(el.querySelectorAll('[data-ex]:checked')).map(function (c) { return ex[+c.dataset.ex]; }),
          local: Array.from(el.querySelectorAll('[data-l]:checked')).map(function (c) { return local[+c.dataset.l]; })
        };
        if (!pick.topic && !pick.les.length && !pick.cloud.length && !pick.local.length && !pick.dev.length && !pick.nb.length && !pick.ex.length) { toast('寫個主題，或勾一個資料來源'); return; }
        run(pick);
      };
    };
    /* 進度：三個步驟（排階梯 → 寫 → 排版）＋階梯本身（寫到第幾階就亮到第幾階）。只更新會變的地方，不整塊重畫 */
    var progress = function (t, pct, plan, stage, txt) {
      if (!el) return;
      var R = el.querySelector('.hoRun');
      if (!R) {
        el.innerHTML = '<div class="hoSheet hoRun" role="status"><h2>正在生成學習講義</h2>' +
          '<ol class="hoStg"><li data-s="1"><i></i>撰寫講義</li><li data-s="2"><i></i>驗算題目</li><li data-s="3"><i></i>排版成筆記</li></ol>' +
          '<div class="hoBarP"><i></i></div><p class="hoNow"></p><div class="hoLad"></div>' +
          '<p class="hoSub">可以先隱藏這個視窗去做別的事，好了會通知你；不要關掉 App。</p><div class="nfRow"><button type="button" class="nfBtn" data-hide>先隱藏</button><button type="button" class="nfBtn danger" data-stop>停止</button></div></div>';
        el.onclick = function (e) { if (e.target.closest('[data-hide]')) close(1); if (e.target.closest('[data-stop]') && abort) abort.abort(); };
        R = el.querySelector('.hoRun');
      }
      R.querySelector('.hoBarP i').style.width = Math.round((pct || 0) * 100) + '%';
      R.querySelector('.hoNow').textContent = t;
      R.querySelectorAll('.hoStg li').forEach(function (li) { var k = +li.dataset.s; li.className = k < (stage || 0) ? 'done' : k === stage ? 'on' : ''; });
      var LD = R.querySelector('.hoLad');
      if (plan && plan.steps && LD.dataset.n !== String(plan.steps.length)) {
        LD.dataset.n = String(plan.steps.length);
        LD.innerHTML = '<div class="hoLadS"><b>起點</b>' + esc(plan.start || '') + '</div>' + plan.steps.map(function (x, i) {
          return '<div class="hoStep" style="--i:' + i + '"><em>' + x.k + '</em><span>' + esc(x.title) + '</span></div>'; }).join('') +
          (plan.step ? '<p class="hoSub">每一階增加：' + esc(plan.step) + '</p>' : '');
      }
      if (plan && plan.steps) {
        var cur = stage >= 3 ? 1e9 : txt ? ((txt.match(/(?:<h2[^>]*>|^##)\s*第\s*\d+\s*階/gm) || []).length) : 0;
        LD.querySelectorAll('.hoStep').forEach(function (d, i) { d.classList.toggle('done', i < cur - 1 || stage >= 3); d.classList.toggle('on', stage === 2 && i === cur - 1); });
      }
    };
    var run = async function (p) {
      if (running) return;
      var w = T();
      if (!learnReady()) { toast('學習頁還沒載入好，等幾秒再按一次'); return; }
      if (!loggedIn()) { toast('請先到「學習」登入 Note Things，再回來生成'); return; }
      running = true; abort = new AbortController();
      var srcs = [], imgs = [], budget = 24000;
      try {
        progress('整理資料來源…', 0.02, null, 1);
        p.les.forEach(function (x) { var l = x.l, t = cut(lessonText(l), 24000); srcs.push({ label: '上課紀錄：' + (l.title || '') + '（' + (l.subj || '') + ' ' + day(l.start) + '）', text: t }); });
        for (var i = 0; i < p.cloud.length; i++) { progress('讀雲端硬碟檔案 ' + (i + 1) + '／' + p.cloud.length + '…', 0.03);
          try { srcs.push({ label: '雲端檔案：' + p.cloud[i].path.replace(/^up\//, ''), text: cut(await w.__mixCloud.readText(p.cloud[i].path), 30000) }); } catch (e) { toast(p.cloud[i].path.split('/').pop() + ' 讀不了：' + (e.message || e)); } }
        for (var d2 = 0; d2 < (p.dev || []).length; d2++) { progress('讀裝置資料夾檔案 ' + (d2 + 1) + '／' + p.dev.length + '…', 0.035, null, 1); try { p.local.push(await Dev.read(p.dev[d2])); p.dev.splice(d2--, 1); } catch (e) { toast(e.message || String(e)); } }
        for (var j = 0; j < p.local.length; j++) { progress('讀檔案 ' + (j + 1) + '／' + p.local.length + '…', 0.04);
          try { var r = await fileText(p.local[j]); if (r.text) srcs.push({ label: '檔案：' + p.local[j].name, text: cut(r.text, 30000) }); if (r.img) imgs.push(r.img); if (r.imgs) imgs = imgs.concat(r.imgs); }
          catch (e) { toast(p.local[j].name + '：' + (e.message || e)); } }
        (p.ex || []).forEach(function (x) { srcs.push({ label: x.label, text: cut(x.text, 12000) }); });
        var nbI = p.done || !(p.nb || []).length ? null : await window.__ntMerge.pageImgs(p.nb, 12, function (t) { progress(t, 0.045, null, 1); });
        if (nbI) { imgs = nbI.imgs.concat(imgs.slice(0, 4)); srcs.push({ label: '附圖說明', text: '前 ' + nbI.imgs.length + ' 張圖是學生自己的手寫筆記頁（' + p.nb.map(function (n) { return n.title; }).join('、') + '），內容以它為主，字跡看不清楚就用原理推回來。' }); }
        /* 總長上限：平均裁 */
        var tot = srcs.reduce(function (n, s) { return n + s.text.length; }, 0);
        if (tot > budget) srcs.forEach(function (s) { s.text = cut(s.text, Math.floor(s.text.length * budget / tot)); });
        if (!nbI) imgs = imgs.slice(0, 4);
        var prof = ''; try { var D = w.__mixLearner && w.__mixLearner.data(); if (D) { prof = String(D.profile || ''); var sj = p.topic && Object.keys(D.subjects || {}).find(function (k) { return p.topic.indexOf(k) >= 0 || k.indexOf(p.topic) >= 0; }); if (sj) prof += '\n科目「' + sj + '」學過的：\n' + String(D.subjects[sj].text || ''); } } catch (e) {}
        var plan = null, got = 0, acc = '', t0 = Date.now();
        /* 費用硬上限：依輸入長度算輸出上限；資料太長就再裁到輸出至少留 6,000 token */
        var mk = function () { return buildUser(p.topic, p.opts, p.prompt, srcs, cut(prof, 2000), p.lv); };
        var inTok = function () { return estTok(SYS) + estTok(mk()) + imgs.length * 1600 + 50; };
        for (var g = 0; g < 12 && budgetOut(inTok()) < 6000; g++) { if (nbI && srcs.some(function (s) { return s.text.length > 5000; })) srcs.forEach(function (s) { s.text = cut(s.text, Math.max(4000, Math.floor(s.text.length * 0.7))); }); else if (imgs.length > 2) imgs = imgs.slice(0, imgs.length - 2); else srcs.forEach(function (s) { s.text = cut(s.text, Math.floor(s.text.length * 0.7)); }); }
        var maxOut = budgetOut(inTok());
        if (maxOut < 4000) throw new Error('資料太多，超過每份 NT$' + HO_CAP + ' 的上限；請少選幾個來源');
        var content = []; for (var k = 0; k < imgs.length; k++) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await blobToB64(imgs[k]) } });
        content.push({ type: 'text', text: mk() });
        progress('AI 正在寫講義…', 0.06, null, 1);
        /* 上一次已經寫好、後面排版才失敗：再試一次時直接用寫好的，不重寫、不重複花費 */
        var res = p.done || await w.__mixBr.claude({ model: SONNET, max_tokens: maxOut, system: [{ type: 'text', text: SYS }], messages: [{ role: 'user', content: content }], signal: abort.signal,
          onText: function (d) { got += d.length; acc += d; var sec = Math.round((Date.now() - t0) / 1000); if (got % 40 < d.length) progress('AI 正在寫講義…已寫約 ' + got + ' 字（' + sec + ' 秒）', Math.min(0.7, 0.06 + got / 15000), null, 1, acc); } });
        if (abort.signal.aborted) throw new Error('已停止');
        var raw = (res.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('').replace(/^```(?:html|markdown|md)?\s*|```\s*$/g, '').trim();
        /* 驗算：只送練習題＋詳解給 Sonnet 重算，有錯的題換掉 */
        var chk = null, qa = p.done ? '' : qaPart(raw), spent = twdOf((res.usage && (res.usage.input_tokens || 0) + (res.usage.cache_read_input_tokens || 0) + (res.usage.cache_creation_input_tokens || 0)) || inTok(), (res.usage && res.usage.output_tokens) || estTok(raw));
        var cOut = Math.min(3000, Math.floor((HO_CAP - spent - twdOf(estTok(CHECK_SYS + qa), 0)) / (10e-6 * TWD)));
        if (qa && cOut >= 600) {
          progress('正在逐題驗算…', 0.74, null, 2);
          try {
            chk = await w.__mixBr.claude({ model: SONNET, max_tokens: cOut, system: [{ type: 'text', text: CHECK_SYS }], messages: [{ role: 'user', content: [{ type: 'text', text: qa }] }], signal: abort.signal });
            var ct = (chk.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('').trim();
            if (/^=\s*\d/m.test(ct)) { var fx = applyFix(raw, ct); raw = fx.raw; if (fx.n) toast('驗算修正了 ' + fx.n + ' 題'); }
          } catch (e) { if (abort.signal.aborted) throw new Error('已停止'); }
        }
        var nextLine = (raw.match(/^%%\s*接續\s*(.*)$/m) || [])[1] || '';
        var html = /^</.test(raw) ? raw : fromMark(raw);
        var use = p.done ? p.use : logUse([res && res.usage, chk && chk.usage], raw.length);
        if (html.length < 200) throw new Error('這次沒有寫出內容。');
        p.done = { content: [{ type: 'text', text: raw }] }; p.use = use;
        var title = (new DOMParser().parseFromString(html, 'text/html').querySelector('h1') || {}).textContent || p.topic || '學習講義';
        title = String(title).trim().slice(0, 40);
        progress('排版中…', 0.88, null, 3);
        var out = await layout(html, title, function (n, N) { progress('畫第 ' + n + '／' + N + ' 頁…', 0.88 + 0.1 * n / N, null, 3); }, null, { lay: getSet().lay });
        var stamp = (new Date().getMonth() + 1) + '-' + new Date().getDate();
        /* 用 PDF 匯入：筆記程式會保留 PDF 原檔、直接從 PDF 畫頁面；用 JPEG 匯入會再縮小、再壓一次 JPEG（畫質差的根因之一） */
        var files = [new File([out.pdf], title + ' 講義.pdf', { type: 'application/pdf' })];
        progress('加入筆記…', 0.99);
        var a = FA(), sjName = (p.topic || '').split(/\s+/)[0];
        var folder = a.subjects('note').some(function (x) { return x.name === sjName; }) ? sjName : '學習講義';
        await a.importToNotes(files, folder);
        lastPdf = { blob: out.pdf, name: title + ' 講義 ' + stamp + '.pdf' };
        try { var hs = Array.from(new DOMParser().parseFromString(html, 'text/html').querySelectorAll('h2')).map(function (h) { return h.textContent.trim(); }).filter(function (t) { return !/^(導論|練習題|詳解|解答|總整理)/.test(t); });
          if (hs.length) saveLad(p.topic || title, { k: (p.lv.cont ? p.lv.cont.k : 0) + hs.length, title: hs[hs.length - 1].replace(/^\d+[\s.、]*/, ''), step: '', next: /^無/.test(nextLine) ? '' : nextLine, doc: title, t: Date.now() }); } catch (e) {}
        var where = '已加入筆記（' + folder + '）';
        if (Dev.has()) { try { if (await Dev.write(lastPdf.name.replace(/[\\/:*?"<>|#%]/g, '_'), out.pdf)) where += '，PDF 存到資料夾「' + Dev.name() + '」'; } catch (e) {} }
        if (driveOn()) { try { await w.__mixCloud.upload('up/學習講義/' + lastPdf.name.replace(/[\\/:*?"<>|#%]/g, '_'), out.pdf, 'application/pdf'); where += '，PDF 已存到雲端硬碟（檔案／學習講義）'; } catch (e) { where += '；PDF 沒存到雲端：' + (e.message || e); } }
        running = false; close();
        toast('學習講義完成：' + out.jpgs.length + ' 頁' + (use ? '，約 NT$' + use.twd : '') + '。' + where);
        try { navigator.vibrate && navigator.vibrate(18); } catch (e) {}
      } catch (e) {
        running = false;
        var m = e && e.name === 'AbortError' ? '已停止' : (e.message || String(e)), stop = m === '已停止';
        console.warn('講義', e);
        if (!stop) m = navigator.onLine === false || /fetch|network|load failed|斷線/i.test(m) ? '網路斷了，連上之後再試一次。' : /\b(429|5\d\d)\b|overload|rate.?limit/i.test(m) ? '老師現在有點忙，等一下再試。' : /^[\x00-\x7f]*$/.test(m) ? '中途出了點問題，再試一次通常就好。' : m.replace(/([^。！？])$/, '$1。');
        if (!stop) m += p.done ? '內容已經寫好了，再試只會重新排版。' : '你選的主題和資料都還在。';
        if (el) { el.classList.add('on'); el.innerHTML = '<div class="hoSheet"><h2>' + (stop ? '已經停止' : '講義沒有做完') + '</h2><p>' + esc(stop ? '你選的主題和資料都還在。' : m) + '</p><div class="nfRow"><button type="button" class="nfBtn" data-x>關閉</button><button type="button" class="nfBtn pri" data-re>再試一次</button></div></div>'; el.onclick = function (ev) { if (ev.target.closest('[data-re]')) { el.innerHTML = ''; run(p); return; } if (ev.target === el || ev.target.closest('[data-x]')) close(); }; }
      } finally { abort = null; }
    };
    var lastPdf = null;
    /* 每個主題爬到第幾階（localStorage nt_ho_lad）：下一份同主題從這裡接著往上 */
    var LADK = 'nt_ho_lad', normT = function (t) { return String(t || '').replace(/\s+/g, '').toLowerCase().slice(0, 40); };
    var getLad = function (t) { try { return (JSON.parse(localStorage.getItem(LADK) || '{}'))[normT(t)] || null; } catch (e) { return null; } };
    var saveLad = function (t, v) { try { var o = JSON.parse(localStorage.getItem(LADK) || '{}'); o[normT(t)] = v; var ks = Object.keys(o); if (ks.length > 60) delete o[ks[0]]; localStorage.setItem(LADK, JSON.stringify(o)); } catch (e) {} };
    /* 排版選擇：九款的第一頁預覽（用各自的示範科目即時畫），點一下選、大圖看清楚 */
    var picker = function (done) {
      var sh = el.querySelector('.hoSheet'); if (!sh) return;
      var cur = getSet().lay, pk = document.createElement('div'); pk.className = 'hoPick';
      pk.innerHTML = '<div class="hoPkTop"><button type="button" class="nfBtn ico" data-pkx aria-label="返回"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h2>排版</h2><button type="button" class="nfBtn pri" data-pkok><span>用這款</span></button></div>' +
        '<div class="hoPkBody"><div class="hoPkBig"><img alt="" id="hoPkImg"><p id="hoPkCap"></p></div><div class="hoPkGrid">' +
        LAYS.map(function (L1) { return '<button type="button" data-ly="' + L1.id + '" class="' + (L1.id === cur ? 'on' : '') + '"><span class="hoPkTh"><img alt=""><i class="hoPkLd"></i></span><b>' + esc(L1.n) + '</b><small>' + esc(L1.sub) + (L1.dark ? '・深色' : '') + '</small></button>'; }).join('') + '</div></div>';
      el.appendChild(pk); requestAnimationFrame(function () { pk.classList.add('on'); });
      var show = function (id) {
        var L1 = layOf(id); $('hoPkCap').textContent = L1.n + '｜示範：' + L1.sub;
        pk.querySelectorAll('[data-ly]').forEach(function (b) { b.classList.toggle('on', b.dataset.ly === id); });
        var big = $('hoPkImg'); big.classList.remove('in'); preview(id).then(function (u) { if (cur === id) { big.src = u; big.classList.add('in'); } }).catch(function () {});
      };
      var shut = function () { pk.classList.remove('on'); setTimeout(function () { pk.remove(); }, 260); };
      show(cur);
      (async function () { for (var i = 0; i < LAYS.length; i++) { var id = LAYS[i].id, b = pk.querySelector('[data-ly="' + id + '"]'); try { var u = await preview(id); if (b) { b.querySelector('img').src = u; b.classList.add('ok'); } } catch (e) { if (b) b.classList.add('ok'); } if (!pk.isConnected) return; } })();
      pk.onclick = function (e) {
        e.stopPropagation();
        var b = e.target.closest('[data-ly]'); if (b) { cur = b.dataset.ly; show(cur); return; }
        if (e.target.closest('[data-pkx]')) return shut();
        if (e.target.closest('[data-pkok]')) { var S2 = getSet(); S2.lay = cur; putSet(S2); done && done(); shut(); }
      };
    };
    /* 設定：預設形式＋講義提示詞 */
    var settings = function () {
      var host = $('ntFiles'); if (!host) return;
      if (!el) { el = document.createElement('div'); el.id = 'ntHo'; host.appendChild(el); }
      if (running) { el.classList.add('on'); return; }
      var S = getSet();
      el.innerHTML = '<div class="hoSheet" role="dialog" aria-label="一鍵生成學習講義設定"><div class="hoTop"><h2>一鍵生成學習講義設定</h2></div>' +
        '<label class="hoL">預設形式（可複選）</label><div class="hoChips">' + OPTS.map(function (o) { return '<button type="button" data-o="' + o.k + '" class="' + (S.opts.indexOf(o.k) >= 0 ? 'on' : '') + '"><b>' + o.n + '</b><small>' + o.d + '</small></button>'; }).join('') + '</div>' +
        '<label class="hoL">排版</label><button type="button" class="hoLayB" id="hoLayB"><span class="hoSw" id="hoLaySw"></span><b id="hoLayN"></b><span class="hoSub">看預覽</span><i></i></button>' +
        '<label class="hoL">講義提示詞（每次生成都會帶上）</label><textarea id="hoSetP" rows="6" placeholder="寫你要的講義風格與特色，例如：&#10;- 每節開頭先用生活例子&#10;- 公式旁邊寫一句白話解釋&#10;- 題目偏考試題型、配分標出來">' + esc(S.prompt) + '</textarea>' +
        (lastPdf ? '<button type="button" class="nfBtn" id="hoDl">' + IC.save + '<span>下載上一份講義 PDF</span></button>' : '') +
        '<div class="nfRow"><button type="button" class="nfBtn" data-x>取消</button><button type="button" class="nfBtn pri" id="hoSave">儲存</button></div></div>';
      el.classList.add('on');
      el.onclick = function (e) { if (e.target === el || e.target.closest('[data-x]')) return close(); var c = e.target.closest('.hoChips button'); if (c) c.classList.toggle('on'); };
      var drawLay = function () { var L1 = layOf(getSet().lay); $('hoLayN').textContent = L1.n; $('hoLaySw').innerHTML = L1.sw.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join(''); };
      drawLay(); $('hoLayB').onclick = function () { picker(drawLay); };
      $('hoSave').onclick = function () { var o = Array.from(el.querySelectorAll('.hoChips button.on')).map(function (b) { return b.dataset.o; }); putSet({ opts: o.length ? o : ['detail'], prompt: $('hoSetP').value.trim(), lay: getSet().lay }); close(); toast('已儲存講義設定'); };
      if ($('hoDl')) $('hoDl').onclick = function () { if (window.__hnqDl) window.__hnqDl(lastPdf.name, lastPdf.blob); };
    };
    var dry = function () { if (running || (el && el.innerHTML)) return; open({ dry: true }); requestAnimationFrame(function () { requestAnimationFrame(function () { if (el && !el.classList.contains('on') && !el.classList.contains('bye')) el.innerHTML = ''; }); }); };
    return { open: open, dry: dry, settings: settings, running: function () { return running; }, _layout: layout, _clean: clean, lessons: lessons, lessonText: lessonText, _mark: fromMark, _preview: preview, LAYS: LAYS, usage: function () { try { return JSON.parse(localStorage.getItem('nt_ho_use') || '[]'); } catch (e) { return []; } } };
  })();


  /* ================= 裝置資料夾（12/20 Richard：資料以使用者自己的空間為主＝這台裝置；雲端硬碟只是多一個可選的連接） =================
     平板 App：外殼的 NTFolder（Android 系統的「選資料夾」，權限會一直保留）。電腦的 Chrome／Edge：File System Access API（記在 IndexedDB）。
     其他（舊版 App、手機瀏覽器）：不能選資料夾，改用「匯入檔案」。
     能做的：列出資料夾裡的 PDF、照片、文字、Office 檔 → 加入筆記、拿來生成講義、（有連雲端硬碟時）同步上傳；講義 PDF 和筆記備份也存回這個資料夾。 */
  var Dev = (function () {
    var NF = function () { try { var n = window.NTFolder || (top !== window && top.NTFolder); return n && typeof n.list === 'function' ? n : null; } catch (e) { return null; } };
    var kind = function () { return NF() ? 'native' : (window.showDirectoryPicker ? 'fsa' : 'none'); };
    var OK = /\.(pdf|png|jpe?g|webp|gif|bmp|txt|md|csv|docx|pptx|xlsx)$/i;
    var files = null, msg = '', dirH = null, dirName = '';
    /* 電腦版：資料夾的 handle 存在 IndexedDB，下次打開要再按一次「允許」 */
    var idb = function (mode, f) { return new Promise(function (res, rej) { var r = indexedDB.open('nt_dev', 1); r.onupgradeneeded = function () { r.result.createObjectStore('h'); };
      r.onsuccess = function () { var t = r.result.transaction('h', mode), q = f(t.objectStore('h')); t.oncomplete = function () { res(q && q.result); }; t.onerror = function () { rej(t.error); }; }; r.onerror = function () { rej(r.error); }; }); };
    var loadH = async function () { if (dirH) return dirH; try { dirH = await idb('readonly', function (s) { return s.get('dir'); }); dirName = dirH ? dirH.name : ''; } catch (e) {} return dirH; };
    var perm = async function (write) { var h = await loadH(); if (!h) return false; var o = { mode: write ? 'readwrite' : 'read' };
      try { if ((await h.queryPermission(o)) === 'granted') return true; return (await h.requestPermission(o)) === 'granted'; } catch (e) { return false; } };
    var name = function () { var n = NF(); if (n) { try { return n.name() || ''; } catch (e) { return ''; } } return dirName; };
    var has = function () { return !!name(); };
    var pick = function () {
      var n = NF();
      if (n) return new Promise(function (res, rej) {
        var t0 = Date.now(), cb = function (ok, v) { if (ok) res(v); else if (Date.now() - t0 < 900) rej(new Error('選資料夾的畫面打不開'));   /* 不到一秒就回「沒選」＝畫面根本沒出現，不是人按的取消 */
          else rej(new Error(v || '沒有選資料夾')); };
        try { window.__ntFolderResult = cb; if (top !== window) top.__ntFolderResult = cb; } catch (e) {}
        try { n.pick(); } catch (e) { rej(new Error('不能選資料夾')); } });
      if (window.showDirectoryPicker) return window.showDirectoryPicker({ id: 'notethings', mode: 'readwrite' }).then(async function (h) { dirH = h; dirName = h.name; try { await idb('readwrite', function (s) { return s.put(h, 'dir'); }); } catch (e) {} return h.name; });
      return Promise.reject(new Error('這個版本還不能選資料夾，請先用「匯入檔案」'));
    };
    /* 按一下就連：App 有 auto() 就直接用 Documents/Note Things，不跳選資料夾的畫面；沒有（舊安裝檔、電腦）才自己選 */
    var ask = function () { var n = NF(); try { var v = n && typeof n.auto === 'function' && n.auto(); if (v) return Promise.resolve(v); } catch (e) {} return pick(); };
    /* 資料夾裡現有的那份備份檔；沒有回 null */
    var peek = async function (nm) { var n = NF(); if (n) return JSON.parse(n.list() || '[]').find(function (f) { return f.path === nm; }) || null; if (!(await perm(true))) throw new Error('要再按一次，允許 App 寫這個資料夾'); try { var h = await dirH.getFileHandle(nm), f = await h.getFile(); return { name: nm, size: f.size, t: f.lastModified, h: h }; } catch (e) { return null; } };
    var forget = async function () { var n = NF(); if (n) { try { n.clear(); } catch (e) {} } else { dirH = null; dirName = ''; try { await idb('readwrite', function (s) { return s.delete('dir'); }); } catch (e) {} } files = null; };
    var list = async function () {
      var n = NF(), out = [];
      if (n) { try { out = JSON.parse(n.list() || '[]'); } catch (e) { out = []; } }
      else if (await perm(false)) {
        var walk = async function (d, pre, depth) { for await (var e of d.values()) { if (out.length >= 500 || e.name[0] === '.') continue;
          if (e.kind === 'directory') { if (depth < 2) await walk(e, pre + e.name + '/', depth + 1); continue; }
          var f = await e.getFile(); out.push({ id: pre + e.name, name: e.name, path: pre + e.name, size: f.size, t: f.lastModified, mime: f.type, h: e }); } };
        await walk(dirH, '', 0);
      } else throw new Error('要先允許 App 讀這個資料夾');
      return out.filter(function (f) { return OK.test(f.name); }).sort(function (a, b) { return b.t - a.t; });
    };
    var mimeOf = function (n) { var e = (n.split('.').pop() || '').toLowerCase(); return { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }[e] || 'application/octet-stream'; };
    var read = async function (f) {
      var n = NF();
      if (n) { var b = n.read(f.id); if (!b) throw new Error(f.name + ' 讀不了（超過 20MB 或沒有權限）'); var bin = atob(b), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new File([u], f.name, { type: f.mime || mimeOf(f.name), lastModified: f.t }); }
      var fl = await f.h.getFile(); return new File([fl], f.name, { type: fl.type || mimeOf(f.name), lastModified: fl.lastModified });
    };
    var write = async function (nm, blob) {
      var n = NF();
      if (n) { var b64 = await blobToB64(blob); return !!n.write(nm, blob.type || 'application/octet-stream', b64); }
      if (!(await perm(true))) return false;
      var fh = await dirH.getFileHandle(nm, { create: true }), w = await fh.createWritable(); await w.write(blob); await w.close(); return true;
    };
    /* 同步上傳：沒傳過或改過的檔案傳到雲端硬碟「檔案／資料夾名稱」 */
    var SYNK = 'nt_dev_sync';
    var synced = function () { try { return JSON.parse(localStorage.getItem(SYNK) || '{}'); } catch (e) { return {}; } };
    var sig = function (f) { return f.size + ':' + f.t; };
    var syncUp = async function (only) {
      var C = T() && T().__mixCloud; if (!C || !driveOn()) { toast('要同步上傳，請先在左邊「雲端硬碟」連接（選用）'); return; }
      var L0 = files || await list(), m = synced(), todo = (only || L0).filter(function (f) { return m[f.path] !== sig(f); });
      if (!todo.length) { toast('都已經同步了'); return; }
      var CL = null; try { CL = await C.list(); } catch (e) { toast(e.message || '雲端硬碟讀取失敗'); return; }
      var ok = 0, sub = String(name() || '裝置資料夾').replace(/[\\/:*?"<>|#%]/g, '_').slice(0, 30);
      for (var i = 0; i < todo.length; i++) { var f = todo[i]; msg = '同步上傳 ' + (i + 1) + '／' + todo.length + '：' + f.name; redraw();
        try { var fl = await read(f); await C.upload('up/' + sub + '/' + f.path.replace(/[\\/:*?"<>|#%]/g, '_'), fl, fl.type, null, CL); m[f.path] = sig(f); ok++; } catch (e) { toast(f.name + '：' + (e.message || '上傳失敗')); } }
      try { localStorage.setItem(SYNK, JSON.stringify(m)); } catch (e) {}
      msg = ''; redraw(); toast('已同步上傳 ' + ok + ' 個檔案到雲端硬碟');
    };
    /* 筆記備份存回資料夾（裝置為主）：手動按，或打開檔案頁時距上次超過 6 小時自動 */
    var backup = async function (loud) {
      if (!has() || !window.__hnqBackup) { if (loud) toast('請先選一個資料夾'); return false; }
      Bak.start('dev'); var bad = null;
      try { var j = await window.__hnqBackup(); if (!j) throw new Error('筆記還沒準備好');
        var P = 'Note Things 筆記備份.json', b = new Blob([j], { type: 'application/json' }), o = await peek(P);
        if (o && Bak.shrunk(o.size, b.size) && !(await write(P.replace('.json', ' ' + Bak.day() + '.json'), new Blob([await read(o)], { type: 'application/json' })))) throw new Error('寫不進這個資料夾');
        var ok = await write(P, b); if (!ok) throw new Error('寫不進這個資料夾');
        if (loud) toast('筆記已備份到「' + name() + '」'); }
      catch (e) { bad = e; if (loud) toast('備份失敗：' + (e.message || e)); }
      Bak.end('dev', bad); return !bad;
    };
    var autoBackup = function () { setTimeout(function () { if (kind() === 'native' && has() && Date.now() - +(localStorage.getItem('nt_dev_bak') || 0) > 6 * 3600e3) backup(false); }, 5000); };
    var refresh = async function () { msg = '讀取中…'; redraw(); try { files = await list(); msg = ''; } catch (e) { files = null; msg = e.message || String(e); } redraw(); };
    var host = null;
    var redraw = function () { if (host && host.list.isConnected && FA() && FA().sel() === 'dev') FA().soft(function () { draw(host.head, host.list); }); };
    var choose = async function () { try { var n = await pick(); files = null; toast('已選資料夾「' + n + '」'); if (FA() && FA().go) FA().go('dev'); refresh(); } catch (e) { if (e && e.name !== 'AbortError') toast(e.message || String(e)); } };
    var open = async function (f) {
      var a = FA(), canNote = (window.__ntOffice ? /\.(pdf|png|jpe?g|webp|docx|pptx)$/i : /\.(pdf|png|jpe?g|webp)$/i).test(f.name), m = synced();
      var act = await a.dialog({ title: f.name, text: (f.path.indexOf('/') > 0 ? f.path.replace(/\/[^/]*$/, '') + '・' : '') + fmtSize(f.size) + '・' + day(f.t) + (m[f.path] === sig(f) ? '・已同步到雲端' : ''),
        options: [canNote ? { label: '加入筆記（可以直接在上面寫）', value: 'note' } : null, { label: '用它一鍵生成學習講義', value: 'ho' }, driveOn() ? { label: '上傳到雲端硬碟', value: 'up' } : null].filter(Boolean) });
      if (act === 'note') { try { toast('加入中…'); await a.importToNotes([await read(f)], f.path.indexOf('/') > 0 ? f.path.split('/')[0] : ''); } catch (e) { toast('加入失敗：' + (e.message || e)); } }
      else if (act === 'ho') Gen.open({ dev: [f.path] });
      else if (act === 'up') syncUp([f]);
    };
    var draw = function (head, list) {
      host = { head: head, list: list };
      var k = kind(), nm = name();
      head.innerHTML = (window.__ntMerge ? window.__ntMerge.back : '') + '<b>裝置資料夾</b><span>' + (nm ? esc(nm) + (files ? '・' + files.length + ' 個檔案' : '') : '還沒選資料夾') + '</span>';
      var h = '';
      if (!nm) {
        h = '<div class="dvHero"><div class="dvArt" aria-hidden="true">' + ART.folder + '</div><h3>選一個平板上的資料夾</h3><p>把上課紀錄、講義、考試範圍放在這個資料夾，App 隨時拿來用：加入筆記、一鍵生成講義。生成的講義 PDF 和筆記備份也會存回這裡。</p>' +
          (k === 'none' ? '<p class="hoSub">這個版本還不能選資料夾（要新版 App，或用電腦的 Chrome）。現在可以先用「匯入檔案」。</p><div class="hoBar"><button type="button" class="nfBtn pri" data-d="imp">' + IC.up + '<span>匯入檔案</span></button></div>'
            : '<div class="hoBar"><button type="button" class="nfBtn pri" data-d="pick">' + IC.folder + '<span>選擇資料夾</span></button><button type="button" class="nfBtn" data-d="imp">' + IC.up + '<span>只匯入幾個檔案</span></button></div>') + '</div>';
      } else {
        h = '<div class="hoBar"><button type="button" class="nfBtn" data-d="ref">' + IC.sync + '<span>重新整理</span></button>' +
          (driveOn() ? '<button type="button" class="nfBtn" data-d="sync">' + IC.cloud + '<span>同步上傳到雲端硬碟</span></button>' : '') +
          '<button type="button" class="nfBtn" data-d="bak">' + IC.save + '<span>備份筆記到這裡</span></button><button type="button" class="nfBtn" data-d="pick">換資料夾</button><button type="button" class="nfBtn" data-d="off">不用這個資料夾</button></div>' +
          (msg ? '<p class="hoMsg">' + esc(msg) + '</p>' : '');
        var m = synced();
        if (files && files.length) h += files.map(function (f, i) { var sub = f.path.indexOf('/') > 0 ? f.path.replace(/\/[^/]*$/, '') + '・' : '';
          return '<div class="nfItem" role="button" tabindex="0" data-df="' + i + '"' + (i < 14 ? ' style="--i:' + i + '"' : '') + '><i>' + IC.file + '</i><b>' + esc(f.name) + '</b><span>' + esc(sub) + fmtSize(f.size) + '・' + day(f.t) + (m[f.path] === sig(f) ? '・已同步' : '') + '</span></div>'; }).join('');
        else if (files) h += '<p>這個資料夾裡還沒有 PDF、照片或文字檔。把檔案放進「' + esc(nm) + '」，再按「重新整理」。</p>';
      }
      list.innerHTML = h;
      list.onclick = function (e) {
        var b = e.target.closest('[data-d]');
        if (b) { var c = b.dataset.d;
          if (c === 'pick') choose(); else if (c === 'ref') refresh(); else if (c === 'sync') syncUp(); else if (c === 'bak') backup(true);
          else if (c === 'imp') { var fi = document.getElementById('nfFile'); if (fi) fi.click(); }
          else if (c === 'off') FA().dialog({ title: '不用這個資料夾？', text: '資料夾和裡面的檔案都不會被刪，只是 App 不再讀它。', ok: '不用了', danger: true }).then(function (y) { if (y) forget().then(function () { if (FA() && FA().go) FA().go('dev'); else redraw(); }); });
          return; }
        var r = e.target.closest('[data-df]'); if (r && files) open(files[+r.dataset.df]);
      };
      if (nm && !files && !msg) refresh();
    };
    if (kind() === 'fsa') loadH();
    return { kind: kind, has: has, name: name, ask: ask, reset: function () { files = null; }, pick: choose, list: list, read: read, write: write, draw: draw, autoBackup: autoBackup, backup: backup, count: function () { return files ? files.length : ''; }, files: function () { return files; } };
  })();

  /* ================= 讓人知道有這些功能：第一次打開檔案頁的三步導覽（更多 → 使用說明 可以再看） ================= */
  var ART = {
    imp: '<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect class="a1" x="6" y="16" width="42" height="58" rx="6"/><path class="a1" d="M15 32h24M15 42h24M15 52h14"/><path class="a2" d="M56 45h14M65 39l6 6-6 6"/><rect class="a3" x="78" y="16" width="36" height="58" rx="6"/><path class="a3" d="M86 16v58"/><path class="a3" d="M93 50c3-9 5-9 6-2s3 5 7-3"/></svg>',
    folder: '<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="a1" d="M14 26a6 6 0 016-6h20l7 7h33a6 6 0 016 6v35a6 6 0 01-6 6H20a6 6 0 01-6-6z"/><rect class="a2" x="30" y="38" width="18" height="22" rx="3"/><rect class="a2" x="54" y="38" width="18" height="22" rx="3"/><path class="a3" d="M114 49H92M100 41l-8 8 8 8"/></svg>',
    ho: '<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="a1" d="M30 12h40l14 14v52H30z"/><path class="a2" d="M40 66h10v-8h10v-8h10v-8h10"/><path class="a3" d="M57 22c.6 4 2.6 6 6.6 6.6-4 .6-6 2.6-6.6 6.6-.6-4-2.6-6-6.6-6.6 4-.6 6-2.6 6.6-6.6z"/></svg>'
  };
  var Tour = (function () {
    var STEPS = [
      { art: 'imp', h: '匯入檔案', p: 'PDF、Word、PPT、照片放進來就變成筆記本，每一頁都可以直接寫。', where: '右上「新增」' },
      window.__ntMerge ? { art: 'folder', h: '備份一次就好', p: '選一個平板資料夾或連雲端硬碟，之後會自動備份。', where: '左邊「備份與同步」' } :
      { art: 'folder', h: '選一個資料夾', p: '講義和上課紀錄放這裡，老師隨時拿來用。資料都留在你的平板上。', where: '左邊「裝置資料夾」' },
      { art: 'ho', h: '一鍵生成講義', p: '選你的程度，AI 從簡單寫到難，有題目、有詳解。', where: '右上「一鍵生成講義」' }
    ];
    var show = function () {
      var host = $('ntFiles'); if (!host || $('ntTour')) return;
      var el = document.createElement('div'); el.id = 'ntTour'; host.appendChild(el); var k = 0;
      var paint = function () {
        var s = STEPS[k];
        var sh = el.firstElementChild; if (!sh) { el.innerHTML = '<div class="tuSheet" role="dialog" aria-label="使用說明"></div>'; sh = el.firstElementChild; }   /* 換下一步只換裡面，外框留著 */
        sh.innerHTML = '<div class="tuArt" data-k="' + k + '">' + ART[s.art] + '</div><h2>' + s.h + '</h2><p>' + s.p + '</p><small>在哪裡：' + s.where + '</small>' +
          '<div class="tuDots">' + STEPS.map(function (x, i) { return '<i class="' + (i === k ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
          '<div class="nfRow"><button type="button" class="nfBtn" data-t="skip">略過</button><button type="button" class="nfBtn pri" data-t="next">' + (k < STEPS.length - 1 ? '下一步' : '開始使用') + '</button></div>';
      };
      var end = function () { try { localStorage.setItem('nt_files_tour', '1'); } catch (e) {} if (window.__ntFluid) return window.__ntFluid.bye(el, el.firstElementChild, function () { el.remove(); }); el.classList.remove('on'); setTimeout(function () { el.remove(); }, 260); };
      el.onclick = function (e) { if (e.target === el) return end(); var b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'skip' || k >= STEPS.length - 1) return end(); k++; paint(); };
      paint(); requestAnimationFrame(function () { el.classList.add('on'); });
    };
    var maybe = function () { try { if (localStorage.getItem('nt_files_tour')) return; } catch (e) { return; } setTimeout(show, 700); };
    return { show: show, maybe: maybe };
  })();
  /* 檔案頁左下的一行：資料存在哪 */
  var foot = function () {
    var d = Dev.has(), c = driveOn();
    return '<div class="nfWhere">' + IC.device + '<span>資料存在這台裝置' + (d ? '<br>資料夾：' + esc(Dev.name()) : '') + (c ? '<br>也備份到雲端硬碟' : '') + '</span></div>';
  };
  /* 檔案頁空的時候：給三個大按鈕 */
  var empty = function () {
    return '<div class="nfEmpty"><p>這裡還沒有檔案。</p><div class="hoBar"><button type="button" class="nfBtn" data-e="imp">' + IC.up + '<span>匯入檔案</span></button>' +
      (Dev.kind() !== 'none' ? '<button type="button" class="nfBtn" data-e="dev">' + IC.folder + '<span>選裝置資料夾</span></button>' : '') +
      '<button type="button" class="nfBtn" data-e="ho">' + IC.ho + '<span>一鍵生成講義</span></button></div></div>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#nfList [data-e]'); if (!b) return;
    var k = b.dataset.e; if (k === 'imp') { var fi = $('nfFile'); if (fi) fi.click(); } else if (k === 'ho') Gen.open(); else if (k === 'dev') { FA().go('dev'); if (!Dev.has()) Dev.pick(); }
  });

  window.__ntDev = Dev; window.__ntBak = Bak; window.__ntTour = Tour; window.__ntFoot = foot; window.__ntEmpty = empty;

  window.__ntHandout = Gen;
  window.__ntCloudView = Cloud;
})();

