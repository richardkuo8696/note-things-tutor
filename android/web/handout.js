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
   localStorage nt_ho_set：{ opts: ['detail','quiz'], prompt: '' }。 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = function () { try { var f = parent !== window && parent.document.getElementById('fT'); return f && f.contentWindow; } catch (e) { return null; } };
  var FA = function () { return window.__ntFilesApi; };
  var toast = function (t) { var a = FA(); if (a) a.toast(t); };
  var SONNET = 'claude-sonnet-5-5';
  var OPTS = [{ k: 'detail', n: '詳細', d: '完整講解、推導、多個例題' }, { k: 'sum', n: '摘要', d: '精簡整理，一章一兩頁' }, { k: 'key', n: '重點', d: '公式、觀念、易錯點、考前速讀' }, { k: 'quiz', n: '題目', d: '由淺到深的練習題＋詳解' }];
  var SK = 'nt_ho_set';
  var getSet = function () { try { var o = JSON.parse(localStorage.getItem(SK) || 'null'); if (o && Array.isArray(o.opts)) return { opts: o.opts.filter(function (k) { return OPTS.some(function (x) { return x.k === k; }); }), prompt: String(o.prompt || '') }; } catch (e) {} return { opts: ['detail', 'quiz'], prompt: '' }; };
  var putSet = function (o) { try { localStorage.setItem(SK, JSON.stringify(o)); } catch (e) {} };
  var svg = function (p) { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var IC = {
    cloud: svg('<path d="M7 18.5h10.5a4 4 0 00.6-7.95A6 6 0 006.4 9.3 4.6 4.6 0 007 18.5z"/>'),
    up: svg('<path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14"/>'),
    sync: svg('<path d="M19.5 12a7.5 7.5 0 01-13.2 4.9M4.5 12a7.5 7.5 0 0113.2-4.9"/><path d="M17.7 3.5v3.6h-3.6M6.3 20.5v-3.6h3.6"/>'),
    save: svg('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'),
    ho: svg('<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M12 11.2c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3z"/>'),
    file: svg('<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/>')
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

  /* ================= 雲端硬碟（檔案頁左邊「雲端硬碟」） ================= */
  var Cloud = (function () {
    var files = null, busy = false, msg = '', backT = 0;
    var C = function () { var w = T(); return w && w.__mixCloud; };
    var D = function () { var w = T(); return w && w.__mixDrive; };
    var count = function () { return files ? files.length : ''; };
    var refresh = async function (quiet) {
      if (!D() || !C()) { msg = '學習頁還沒載入，等一下再試'; return redraw(); }
      if (!driveOn()) { files = null; msg = ''; return redraw(); }
      busy = true; if (!quiet) { msg = '讀取中…'; redraw(); }
      try { var L = await C().list(); files = (L.files || []).filter(function (f) { return f.path.indexOf('up/') === 0; }).sort(function (a, b) { return b.t - a.t; }); msg = ''; }
      catch (e) { msg = e.message || String(e); }
      busy = false; redraw();
    };
    var connect = async function () {
      var d = D(); if (!d) { toast('學習頁還沒載入，等一下再試'); return; }
      if (!d.ok || !d.ok()) { toast('雲端硬碟功能還沒設定好'); return; }
      if (d.inApp) { toast('這一版 App 不能連雲端硬碟，請更新 App'); return; }
      msg = '連接中…'; redraw();
      try {
        await d.token(true);
        if (!d.folder()) await d.pick();   /* App 裡：用（或建立）雲端硬碟最上層的「Note Things」 */
        await d.sync(false);
        msg = ''; await refresh(true); toast('已連接雲端硬碟：' + (d.fname() || 'Note Things'));
        backup(false);
      } catch (e) { msg = e.message || String(e); redraw(); }
    };
    var subjDir = function (s) { return String(s || '未分類').replace(/[\\/:*?"<>|#%]/g, '_').slice(0, 30) || '未分類'; };
    var safeName = function (s) { return String(s || '檔案').replace(/[\\/:*?"<>|#%]/g, '_').slice(0, 80); };
    var upload = async function (fs, subj) {
      var c = C(); if (!c || !driveOn()) { toast('請先連接雲端硬碟'); return; }
      var L = null; try { L = await c.list(); } catch (e) { toast(e.message || '雲端硬碟讀取失敗'); return; }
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
      var c = C(); if (!c || !driveOn() || !window.__hnqBackup) { if (loud) toast('請先連接雲端硬碟'); return; }
      try {
        if (loud) { msg = '正在備份筆記…'; redraw(); }
        var j = await window.__hnqBackup(); if (!j) throw new Error('筆記還沒準備好');
        await c.upload('study/筆記備份.json', new Blob([j], { type: 'application/json' }), 'application/json');
        localStorage.setItem('nt_cloud_bak', String(Date.now()));
        if (loud) toast('筆記已備份到雲端硬碟（學習資料／筆記備份.json）');
      } catch (e) { if (loud) toast('備份失敗：' + (e.message || e)); }
      msg = ''; redraw();
    };
    var autoBackup = function () {
      clearTimeout(backT);
      backT = setTimeout(function () { var last = +(localStorage.getItem('nt_cloud_bak') || 0); var d = D();
        if (driveOn() && d && d.live && d.live() && Date.now() - last > 6 * 3600e3) backup(false); }, 4000);
    };
    var open = async function (f) {
      var c = C(); if (!c) return;
      var name = f.path.split('/').pop(), canNote = /\.(pdf|png|jpe?g|webp)$/i.test(name);
      var a = FA(); var act = await a.dialog({ title: name, text: f.path.split('/')[1] + '・' + fmtSize(f.size) + '・' + day(f.t),
        options: [canNote ? { label: '加入筆記（可以直接在上面寫）', value: 'note' } : null, { label: '用它一鍵生成學習講義', value: 'ho' }].filter(Boolean) });
      if (act === 'note') {
        try { toast('下載中…'); var b = await (await c.api('GET', f.path)).blob(); var file = new File([b], name, { type: b.type || (/\.pdf$/i.test(name) ? 'application/pdf' : 'image/jpeg') });
          await a.importToNotes([file], f.path.split('/')[1]); } catch (e) { toast('加入失敗：' + (e.message || e)); }
      } else if (act === 'ho') Gen.open({ cloud: [f.path], topic: f.path.split('/')[1] === '未分類' ? '' : f.path.split('/')[1] });
    };
    var host = null;
    var redraw = function () { if (host && host.isConnected && FA() && FA().sel() === 'cloud') draw(host.head, host.list); };
    var draw = function (head, list) {
      host = { head: head, list: list };
      var d = D(), on = driveOn();
      head.innerHTML = '<b>雲端硬碟</b><span>' + (on ? esc((d && d.fname()) || 'Note Things') + (files ? '・' + files.length + ' 個檔案' : '') : '還沒連接') + '</span>';
      var bar = '<div class="hoBar">' + (on
        ? '<button type="button" class="nfBtn" data-c="up">' + IC.up + '<span>上傳檔案</span></button><button type="button" class="nfBtn" data-c="bak">' + IC.save + '<span>備份筆記</span></button><button type="button" class="nfBtn" data-c="ref">' + IC.sync + '<span>重新整理</span></button><button type="button" class="nfBtn" data-c="off">中斷連線</button>'
        : '<button type="button" class="nfBtn pri" data-c="go">' + IC.cloud + '<span>連接 Google 雲端硬碟</span></button>') + '</div>' +
        (msg ? '<p class="hoMsg">' + esc(msg) + '</p>' : '');
      var body = '';
      if (!on) body = '<div class="hoInfo"><p>連上以後：</p><ul><li>上課紀錄、學習檔案、你上傳的講義都存在雲端硬碟的「Note Things」資料夾，換裝置也在。</li><li>筆記會自動備份到雲端硬碟。</li><li>放進來的檔案可以直接加入筆記，或拿來一鍵生成學習講義。</li></ul>' +
        '<p class="hoSub">Google 只給 App「自己建的檔案」的權限：雲端硬碟裡其他檔案 App 看不到。原本就在雲端硬碟的檔案，請用「上傳檔案」從平板的檔案選擇器（裡面也有 Google 雲端硬碟）選進來。</p></div>';
      else if (files && files.length) body = files.map(function (f, i) { var nm = f.path.split('/').pop(), sj = f.path.split('/')[1];
        return '<div class="nfItem" role="button" tabindex="0" data-cf="' + i + '"' + (i < 14 ? ' style="--i:' + i + '"' : '') + '><i>' + IC.file + '</i><b>' + esc(nm) + '</b><span>' + esc(sj) + '・' + fmtSize(f.size) + '・' + day(f.t) + '</span></div>'; }).join('');
      else if (files) body = '<p>雲端硬碟資料夾裡還沒有檔案。按「上傳檔案」把上課紀錄、講義、考試範圍放進來。</p>';
      list.innerHTML = bar + body;
      list.onclick = function (e) {
        var b = e.target.closest('[data-c]');
        if (b) { var k = b.dataset.c;
          if (k === 'go') connect(); else if (k === 'ref') refresh(); else if (k === 'bak') backup(true);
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
    return { draw: draw, count: count, refresh: refresh, connect: connect, autoBackup: autoBackup, upload: upload, files: function () { return files; } };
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
    var SYS = [
      '你是一位非常會教的家教，要為學生寫一份「學習講義」。目標只有一個：學生照著讀、照著寫完，就真的學會。不在乎頁數，在乎有沒有學會。',
      '',
      '內容規則：',
      '- 依據學生給的資料（上課紀錄、講義、檔案）寫；資料裡沒有、但學會一定需要的前置觀念，要補上。資料殘缺（PDF 抽出來的公式壞掉）就用原理推回正確的式子。',
      '- 從入門一路到進階：先用直觀的例子觀察、鋪陳（「這是一顆球，然後…」），再帶出名詞與定理（「而這就是…」）；每一步只跳一小步，新名詞第一次出現就解釋。',
      '- 每一節：直觀引入 → 觀念與定義 → 公式或方法（為什麼成立）→ 例題（完整步驟）→ 小練習（留空讓學生寫）→ 常見錯誤。',
      '- 繁體中文、台灣用語；專有名詞中英並列，例如「連鎖律 (Chain Rule)」。語氣像老師在旁邊講解，句子短、好讀。',
      '- 數學一律用 LaTeX：行內 $...$，獨立一行 $$...$$。不要用 emoji。',
      '',
      '輸出格式（只輸出 HTML 片段，不要 ``` 、不要 <html>、<head>、<style>、<script>）：',
      '- 第一個元素是 <h1>講義標題</h1>，接著 <p class="lead">一句話說這份講義會帶你學會什麼</p>。',
      '- 可用標籤：h1 h2 h3 p ul ol li b i u table thead tbody tr th td div span sub sup hr br blockquote。',
      '- 章節用 <h2>，小節用 <h3>。',
      '- 方框：<div class="box idea">直觀／觀察</div>、<div class="box def">定義、定理</div>、<div class="box ex"><b>例題</b>…</div>、<div class="box tip">提醒、常見錯誤</div>、<div class="box key">本節重點</div>。',
      '- 題目：<div class="q"><b>練習 1</b>（基礎）題目內容</div>，緊接著 <div class="space" data-h="5"></div> 留給學生寫的空白（data-h＝大約幾行，2～12）。',
      '- 題目的答案與詳解全部放在最後：<h2>解答與詳解</h2>，每題 <div class="ans"><b>練習 1</b> 詳解…</div>，計算題寫完整步驟。',
      '- 最後一節 <h2>總整理</h2>：重點清單＋自我檢查（學生能不能回答這幾個問題）。'
    ].join('\n');
    var OPT_TXT = {
      detail: '【詳細】每個觀念都完整講解，推導要寫出來，例題至少兩題（一題基本、一題變化），不要省略步驟。',
      sum: '【摘要】精簡整理：每個主題用最短的篇幅講清楚核心觀念與公式，例題只留最具代表性的一題。',
      key: '【重點】考前速讀：公式、必背觀念、解題流程、易錯點用條列與方框整理，最後附一頁公式總表（用 table）。',
      quiz: '【題目】大量練習：每節 3～6 題，由淺到深（基礎→應用→進階，標在題號後面），最後附完整詳解；另加一回 8～12 題的綜合測驗。'
    };
    var buildUser = function (topic, opts, extra, srcs, prof) {
      var t = '講義主題：' + (topic || '（依資料判斷）') + '\n\n講義形式：\n' + opts.map(function (k) { return OPT_TXT[k]; }).join('\n') + '\n';
      if (opts.indexOf('quiz') < 0) t += '（沒選「題目」：每節仍附 1～2 題小練習與詳解，確認學會。）\n';
      if (extra) t += '\n學生對講義的要求（風格、特色，照做）：\n' + extra + '\n';
      if (prof) t += '\n學生的學習檔案（依此調整講法與深度）：\n' + prof + '\n';
      t += '\n以下是資料：\n';
      srcs.forEach(function (s) { if (s.text) t += '\n===== ' + s.label + ' =====\n' + s.text + '\n'; });
      if (srcs.some(function (s) { return s.imgs && s.imgs.length; })) t += '\n（另附圖片：講義或筆記的照片，請一起參考。）\n';
      return t;
    };

    /* ---------- HTML 清洗＋數學 ---------- */
    var TAGS = 'h1 h2 h3 h4 p ul ol li b strong i em u table thead tbody tr th td div span sub sup hr br blockquote section'.split(' ');
    var CLS = 'lead box idea def ex tip key q space ans'.split(' ');
    var clean = function (html, doc) {
      var src = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html').body.firstChild, out = doc.createElement('div');
      var walk = function (from, to) {
        Array.from(from.childNodes).forEach(function (n) {
          if (n.nodeType === 3) { to.appendChild(doc.createTextNode(n.nodeValue)); return; }
          if (n.nodeType !== 1) return;
          var tg = n.tagName.toLowerCase();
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
    var math = function (root, doc) {
      var w = T(), MJ = w && w.MathJax && w.MathJax.tex2svg ? w.MathJax : null;
      var tw = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [], n;
      while ((n = tw.nextNode())) if (/\$|\\\[|\\\(/.test(n.nodeValue)) list.push(n);
      list.forEach(function (tn) {
        var s = tn.nodeValue, frag = doc.createDocumentFragment(), last = 0, m; MATH.lastIndex = 0;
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
      });
    };

    /* ---------- 排版、分頁、畫成圖 ---------- */
    var PW = 794, PH = 1123, MX = 64, MT = 70, MB = 64;
    var CSS = function () {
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
        '.box.idea{background:#f2f7ff;border-color:#cfe0fb}.box.def{background:#fbf7ee;border-color:#e6d6ae}.box.ex{background:#fff;border-color:#d4d4d8}' +
        '.box.tip{background:#fff5f2;border-color:#f3cfc4}.box.key{background:#f3f8f1;border-color:#cfe3c6}' +
        '.q{margin:14px 0 4px;padding:10px 14px;border-radius:10px;background:#f6f6f7;border-left:4px solid #111}' +
        '.space{border:1.5px dashed #d0d0d4;border-radius:10px;margin:4px 0 12px;background:repeating-linear-gradient(#fff,#fff 29px,#eeeef0 29px,#eeeef0 30px)}' +
        '.ans{margin:10px 0;padding:10px 14px;border-radius:10px;background:#fafafa;border:1px solid #e5e5e8}' +
        '.mth svg{vertical-align:middle;max-width:100%}.mth.d{display:block;text-align:center;margin:8px 0;overflow:hidden}.mth.raw{font-family:ui-monospace,Consolas,monospace;font-size:13.5px;color:#444}';
    };
    var frame = function () {
      var f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.setAttribute('aria-hidden', 'true');
      f.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + PW + 'px;height:' + PH + 'px;border:0;visibility:hidden';
      f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>' + CSS() + '</style></head><body><div class="pg"><div class="in"><div id="doc"></div></div></div></body></html>';
      document.body.appendChild(f);
      return new Promise(function (res) { f.onload = function () { res(f); }; });
    };
    var outerH = function (e) { var cs = e.ownerDocument.defaultView.getComputedStyle(e); return e.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0); };
    /* 把排好的內容切成一頁一頁：一般元素整塊搬；比一頁還高的清單、表格、方框再拆成子元素；標題不放在頁尾 */
    var paginate = function (doc) {
      var root = doc.getElementById('doc'), cap = PH - MT - MB - 20, pages = [], cur = [], used = 0;
      var blocks = [];
      var push = function (e) {
        var h = outerH(e);
        if (h > cap && e.children.length > 1 && /^(UL|OL|TABLE|DIV|BLOCKQUOTE)$/.test(e.tagName)) {
          var kids = e.tagName === 'TABLE' ? Array.from(e.querySelectorAll('tr')) : Array.from(e.children), head = e.tagName === 'TABLE' ? e.querySelector('tr') : null;
          var chunk = null, ch = 0, cuts = [];
          kids.forEach(function (k) { var kh = outerH(k); if (!chunk || ch + kh > cap - 60) { chunk = []; ch = 0; cuts.push(chunk); } chunk.push(k); ch += kh; });
          cuts.forEach(function (c, i) {
            var w = e.cloneNode(false); if (e.tagName === 'TABLE') { var tb = doc.createElement('tbody'); if (i && head) tb.appendChild(head.cloneNode(true)); c.forEach(function (k) { tb.appendChild(k.cloneNode(true)); }); w.appendChild(tb); }
            else c.forEach(function (k) { w.appendChild(k.cloneNode(true)); });
            if (e.tagName === 'OL' && i) { var st0 = 1; for (var j = 0; j < i; j++) st0 += cuts[j].length; w.setAttribute('start', String(st0)); }
            blocks.push({ html: w.outerHTML, h: 0, el: w, tag: e.tagName });
          });
          return;
        }
        blocks.push({ html: e.outerHTML, h: h, tag: e.tagName });
      };
      Array.from(root.children).forEach(push);
      /* 拆開的部分要重新量高度 */
      blocks.forEach(function (b) { if (!b.h) { var tmp = doc.createElement('div'); tmp.innerHTML = b.html; root.appendChild(tmp); b.h = outerH(tmp.firstChild); root.removeChild(tmp); } });
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i], h = b.h, isHead = /^H[1-4]$/.test(b.tag);
        var need = h + (isHead && blocks[i + 1] ? Math.min(blocks[i + 1].h, 120) : 0);
        /* 解答開新的一頁 */
        var newPage = b.tag === 'H2' && /解答|詳解/.test(b.html) && cur.length;
        if (cur.length && (used + need > cap || newPage)) { pages.push(cur); cur = []; used = 0; }
        cur.push(b.html); used += h;
      }
      if (cur.length) pages.push(cur);
      return pages;
    };
    var renderPage = async function (html, n, total, title, scale) {
      var inner = '<div class="pg" xmlns="http://www.w3.org/1999/xhtml"><div class="hd"><span>' + esc(title) + '</span><span>NOTE THINGS 學習講義</span></div><div class="in"><div id="doc">' + html + '</div></div><div class="ft">' + n + ' / ' + total + '</div></div>';
      /* foreignObject 要 XHTML：先用 XMLSerializer 轉一次 */
      var tmp = new DOMParser().parseFromString('<!doctype html><html><body>' + inner + '</body></html>', 'text/html');
      var xhtml = new XMLSerializer().serializeToString(tmp.body.firstChild);
      var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + PW + '" height="' + PH + '"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>' + CSS() + '</style>' + xhtml + '</div></foreignObject></svg>';
      var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
      var im = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('第 ' + n + ' 頁畫不出來')); }; i.src = url; });
      var c = document.createElement('canvas'); c.width = Math.round(PW * scale); c.height = Math.round(PH * scale);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      return await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.86); });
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
    var layout = async function (html, title, onp) {
      var f = await frame();
      try {
        var d = f.contentDocument, root = d.getElementById('doc');
        root.appendChild(clean(html, d)); math(root, d);
        await new Promise(function (r) { setTimeout(r, 60); });
        var pages = paginate(d), out = [], sc = 2;
        for (var i = 0; i < pages.length; i++) { onp && onp(i + 1, pages.length); out.push(await renderPage(pages[i].join(''), i + 1, pages.length, title, sc)); }
        return { jpgs: out, pdf: await makePdf(out, sc) };
      } finally { f.remove(); }
    };

    /* ---------- 面板 ---------- */
    var close = function () { if (el) { el.classList.remove('on'); setTimeout(function () { if (el && !el.classList.contains('on')) el.innerHTML = ''; }, 240); } };
    var open = async function (pre) {
      pre = pre || {};
      var host = $('ntFiles'); if (!host) return;
      if (!el) { el = document.createElement('div'); el.id = 'ntHo'; host.appendChild(el); }
      if (running) { el.classList.add('on'); return; }
      var S = getSet(), a = FA();
      var subj = pre.topic != null ? pre.topic : (a && a.selName()) || '';
      el.innerHTML = '<div class="hoSheet" role="dialog" aria-label="一鍵生成學習講義"><div class="hoTop"><h2>一鍵生成學習講義</h2><button type="button" class="nfBtn ico" data-x aria-label="關閉"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
        '<label class="hoL">主題或科目</label><input id="hoTopic" type="text" maxlength="60" placeholder="例如：微積分 連鎖律、電子學 BJT 偏壓" value="' + esc(subj) + '">' +
        '<label class="hoL">形式（可複選）</label><div class="hoChips">' + OPTS.map(function (o) { return '<button type="button" data-o="' + o.k + '" class="' + (S.opts.indexOf(o.k) >= 0 ? 'on' : '') + '"><b>' + o.n + '</b><small>' + o.d + '</small></button>'; }).join('') + '</div>' +
        '<label class="hoL">資料來源</label><div id="hoSrc" class="hoSrc"><p class="hoSub">讀取上課紀錄與雲端硬碟…</p></div>' +
        '<button type="button" class="nfBtn" id="hoAdd">' + IC.up + '<span>加入檔案（平板或雲端硬碟裡的 PDF、照片、文字）</span></button><div id="hoLocal" class="hoSrc"></div>' +
        '<label class="hoL">講義要求（風格、特色）<small>預設值在「更多」→「一鍵生成學習講義設定」</small></label><textarea id="hoPrompt" rows="3" placeholder="例如：多用生活例子、每節最後一句話總結、題目偏考試題型">' + esc(S.prompt) + '</textarea>' +
        '<p class="hoSub" id="hoCost">用 Sonnet 生成，一份約 2～4 分鐘、約 NT$10～20 的點數。生成完會變成一本新筆記本（每頁可以直接寫），連著雲端硬碟時也存一份 PDF。</p>' +
        '<div class="nfRow"><button type="button" class="nfBtn" data-x>取消</button><button type="button" class="nfBtn pri" id="hoGo">' + IC.ho + '<span>生成講義</span></button></div></div>';
      el.classList.add('on');
      var local = [];
      el.onclick = function (e) {
        if (e.target === el || e.target.closest('[data-x]')) return close();
        var c = e.target.closest('.hoChips button'); if (c) { c.classList.toggle('on'); return; }
      };
      $('hoAdd').onclick = function () {
        var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'application/pdf,image/*,.txt,.md,.csv,.docx,.pptx';
        inp.onchange = function () { Array.from(inp.files || []).forEach(function (f) { local.push(f); }); drawLocal(); }; inp.click();
      };
      var drawLocal = function () { $('hoLocal').innerHTML = local.map(function (f, i) { return '<label class="hoChk"><input type="checkbox" checked data-l="' + i + '"><span>' + esc(f.name) + '</span><em>' + fmtSize(f.size) + '</em></label>'; }).join(''); };
      /* 上課紀錄＋雲端硬碟檔案 */
      var L = await lessons(), cf = [];
      if (driveOn()) { try { var CL = T().__mixCloud; cf = ((await CL.list()).files || []).filter(function (f) { return f.path.indexOf('up/') === 0 && !/\.(json)$/i.test(f.path) || /\.講義\.json$/.test(f.path); }).sort(function (a, b) { return b.t - a.t; }).slice(0, 40); } catch (e) {} }
      if (!el.classList.contains('on')) return;
      var want = (pre.cloud || []), kw = String(subj || '').trim();
      var hit = function (s) { return kw && s && (s.indexOf(kw) >= 0 || kw.indexOf(s) >= 0); };
      var html = '';
      if (L.length) html += '<div class="hoGrp">上課紀錄</div>' + L.map(function (x, i) { var l = x.l; var on = !want.length && (hit(l.subj) || hit(l.title) || (!kw && i < 3));
        return '<label class="hoChk"><input type="checkbox" data-les="' + i + '"' + (on ? ' checked' : '') + '><span>' + esc(l.title || '上課紀錄') + '</span><em>' + esc((l.subj ? l.subj + '・' : '') + day(l.start)) + '</em></label>'; }).join('');
      if (cf.length) html += '<div class="hoGrp">雲端硬碟</div>' + cf.map(function (f, i) { var sj = f.path.split('/')[1], on = want.indexOf(f.path) >= 0 || (!want.length && hit(sj));
        return '<label class="hoChk"><input type="checkbox" data-cf="' + i + '"' + (on ? ' checked' : '') + '><span>' + esc(f.path.split('/').pop()) + '</span><em>' + esc(sj) + '</em></label>'; }).join('');
      else if (!driveOn()) html += '<p class="hoSub">雲端硬碟還沒連接：在檔案頁左邊「雲端硬碟」連接後，這裡會列出雲端的講義和資料。</p>';
      if (!L.length) html += '<p class="hoSub">這台還沒有上課紀錄（在學習頁上過課才會有）。</p>';
      $('hoSrc').innerHTML = html;
      $('hoGo').onclick = function () {
        var opts = Array.from(el.querySelectorAll('.hoChips button.on')).map(function (b) { return b.dataset.o; }); if (!opts.length) opts = ['detail'];
        var pick = {
          topic: $('hoTopic').value.trim(), opts: opts, prompt: $('hoPrompt').value.trim(),
          les: Array.from(el.querySelectorAll('[data-les]:checked')).map(function (c) { return L[+c.dataset.les]; }),
          cloud: Array.from(el.querySelectorAll('[data-cf]:checked')).map(function (c) { return cf[+c.dataset.cf]; }),
          local: Array.from(el.querySelectorAll('[data-l]:checked')).map(function (c) { return local[+c.dataset.l]; })
        };
        if (!pick.topic && !pick.les.length && !pick.cloud.length && !pick.local.length) { toast('寫個主題，或勾一個資料來源'); return; }
        run(pick);
      };
    };
    var progress = function (t, pct) {
      if (!el) return;
      el.innerHTML = '<div class="hoSheet hoRun" role="status"><h2>正在生成學習講義</h2><div class="hoBarP"><i style="width:' + Math.round((pct || 0) * 100) + '%"></i></div><p>' + esc(t) + '</p>' +
        '<p class="hoSub">可以先關掉這個視窗去做別的事，好了會通知你；不要關掉 App。</p><div class="nfRow"><button type="button" class="nfBtn" data-hide>先隱藏</button><button type="button" class="nfBtn danger" data-stop>停止</button></div></div>';
      el.onclick = function (e) { if (e.target.closest('[data-hide]')) el.classList.remove('on'); if (e.target.closest('[data-stop]') && abort) abort.abort(); };
    };
    var run = async function (p) {
      if (running) return;
      var w = T();
      if (!learnReady()) { toast('學習頁還沒載入好，等幾秒再按一次'); return; }
      if (!loggedIn()) { toast('請先到「學習」登入 Note Things，再回來生成'); return; }
      running = true; abort = new AbortController();
      var srcs = [], imgs = [], budget = 90000;
      try {
        progress('整理資料來源…', 0.02);
        p.les.forEach(function (x) { var l = x.l, t = cut(lessonText(l), 24000); srcs.push({ label: '上課紀錄：' + (l.title || '') + '（' + (l.subj || '') + ' ' + day(l.start) + '）', text: t }); });
        for (var i = 0; i < p.cloud.length; i++) { progress('讀雲端硬碟檔案 ' + (i + 1) + '／' + p.cloud.length + '…', 0.03);
          try { srcs.push({ label: '雲端檔案：' + p.cloud[i].path.replace(/^up\//, ''), text: cut(await w.__mixCloud.readText(p.cloud[i].path), 30000) }); } catch (e) { toast(p.cloud[i].path.split('/').pop() + ' 讀不了：' + (e.message || e)); } }
        for (var j = 0; j < p.local.length; j++) { progress('讀檔案 ' + (j + 1) + '／' + p.local.length + '…', 0.04);
          try { var r = await fileText(p.local[j]); if (r.text) srcs.push({ label: '檔案：' + p.local[j].name, text: cut(r.text, 30000) }); if (r.img) imgs.push(r.img); if (r.imgs) imgs = imgs.concat(r.imgs); }
          catch (e) { toast(p.local[j].name + '：' + (e.message || e)); } }
        /* 總長上限：平均裁 */
        var tot = srcs.reduce(function (n, s) { return n + s.text.length; }, 0);
        if (tot > budget) srcs.forEach(function (s) { s.text = cut(s.text, Math.floor(s.text.length * budget / tot)); });
        imgs = imgs.slice(0, 12);
        var prof = ''; try { var D = w.__mixLearner && w.__mixLearner.data(); if (D) { prof = String(D.profile || ''); var sj = p.topic && Object.keys(D.subjects || {}).find(function (k) { return p.topic.indexOf(k) >= 0 || k.indexOf(p.topic) >= 0; }); if (sj) prof += '\n科目「' + sj + '」學過的：\n' + String(D.subjects[sj].text || ''); } } catch (e) {}
        var content = []; for (var k = 0; k < imgs.length; k++) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await blobToB64(imgs[k]) } });
        content.push({ type: 'text', text: buildUser(p.topic, p.opts, p.prompt, srcs, cut(prof, 3000)) });
        var got = 0, t0 = Date.now();
        progress('AI 正在寫講義…', 0.06);
        var res = await w.__mixBr.claude({ model: SONNET, max_tokens: 32000, system: [{ type: 'text', text: SYS }], messages: [{ role: 'user', content: content }], signal: abort.signal, noThinking: true,
          onText: function (d) { got += d.length; var sec = Math.round((Date.now() - t0) / 1000); if (got % 40 < d.length) progress('AI 正在寫講義…已寫約 ' + got + ' 字（' + sec + ' 秒）', Math.min(0.85, 0.06 + got / 30000)); } });
        if (abort.signal.aborted) throw new Error('已停止');
        var html = (res.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('').replace(/^```(?:html)?\s*|```\s*$/g, '').trim();
        if (html.length < 200) throw new Error('AI 沒有寫出講義內容');
        var title = (new DOMParser().parseFromString(html, 'text/html').querySelector('h1') || {}).textContent || p.topic || '學習講義';
        title = String(title).trim().slice(0, 40);
        progress('排版中…', 0.88);
        var out = await layout(html, title, function (n, N) { progress('畫第 ' + n + '／' + N + ' 頁…', 0.88 + 0.1 * n / N); });
        var stamp = (new Date().getMonth() + 1) + '-' + new Date().getDate();
        var files = out.jpgs.map(function (b, i) { return new File([b], (i ? title + '-' + (i + 1) : title + ' 講義') + '.jpg', { type: 'image/jpeg' }); });
        progress('加入筆記…', 0.99);
        var a = FA(), sjName = (p.topic || '').split(/\s+/)[0];
        var folder = a.subjects('note').some(function (x) { return x.name === sjName; }) ? sjName : '學習講義';
        await a.importToNotes(files, folder);
        lastPdf = { blob: out.pdf, name: title + ' 講義 ' + stamp + '.pdf' };
        var where = '已加入筆記（' + folder + '）';
        if (driveOn()) { try { await w.__mixCloud.upload('up/學習講義/' + lastPdf.name.replace(/[\\/:*?"<>|#%]/g, '_'), out.pdf, 'application/pdf'); where += '，PDF 已存到雲端硬碟（檔案／學習講義）'; } catch (e) { where += '；PDF 沒存到雲端：' + (e.message || e); } }
        running = false; close();
        toast('學習講義完成：' + out.jpgs.length + ' 頁。' + where);
        try { navigator.vibrate && navigator.vibrate(18); } catch (e) {}
      } catch (e) {
        running = false;
        var m = e && e.name === 'AbortError' ? '已停止' : (e.message || String(e));
        if (el) { el.classList.add('on'); el.innerHTML = '<div class="hoSheet"><h2>講義沒有生成</h2><p>' + esc(m) + '</p><div class="nfRow"><button type="button" class="nfBtn" data-x>關閉</button></div></div>'; el.onclick = function (ev) { if (ev.target === el || ev.target.closest('[data-x]')) close(); }; }
      } finally { abort = null; }
    };
    var lastPdf = null;
    /* 設定：預設形式＋講義提示詞 */
    var settings = function () {
      var host = $('ntFiles'); if (!host) return;
      if (!el) { el = document.createElement('div'); el.id = 'ntHo'; host.appendChild(el); }
      if (running) { el.classList.add('on'); return; }
      var S = getSet();
      el.innerHTML = '<div class="hoSheet" role="dialog" aria-label="一鍵生成學習講義設定"><div class="hoTop"><h2>一鍵生成學習講義設定</h2></div>' +
        '<label class="hoL">預設形式（可複選）</label><div class="hoChips">' + OPTS.map(function (o) { return '<button type="button" data-o="' + o.k + '" class="' + (S.opts.indexOf(o.k) >= 0 ? 'on' : '') + '"><b>' + o.n + '</b><small>' + o.d + '</small></button>'; }).join('') + '</div>' +
        '<label class="hoL">講義提示詞（每次生成都會帶上）</label><textarea id="hoSetP" rows="6" placeholder="寫你要的講義風格與特色，例如：&#10;- 每節開頭先用生活例子&#10;- 公式旁邊寫一句白話解釋&#10;- 題目偏北科期末題型、配分標出來">' + esc(S.prompt) + '</textarea>' +
        (lastPdf ? '<button type="button" class="nfBtn" id="hoDl">' + IC.save + '<span>下載上一份講義 PDF</span></button>' : '') +
        '<div class="nfRow"><button type="button" class="nfBtn" data-x>取消</button><button type="button" class="nfBtn pri" id="hoSave">儲存</button></div></div>';
      el.classList.add('on');
      el.onclick = function (e) { if (e.target === el || e.target.closest('[data-x]')) return close(); var c = e.target.closest('.hoChips button'); if (c) c.classList.toggle('on'); };
      $('hoSave').onclick = function () { var o = Array.from(el.querySelectorAll('.hoChips button.on')).map(function (b) { return b.dataset.o; }); putSet({ opts: o.length ? o : ['detail'], prompt: $('hoSetP').value.trim() }); close(); toast('已儲存講義設定'); };
      if ($('hoDl')) $('hoDl').onclick = function () { if (window.__hnqDl) window.__hnqDl(lastPdf.name, lastPdf.blob); };
    };
    return { open: open, settings: settings, running: function () { return running; }, _layout: layout, _clean: clean };
  })();

  window.__ntHandout = Gen;
  window.__ntCloudView = Cloud;
})();
