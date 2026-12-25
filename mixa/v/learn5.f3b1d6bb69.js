
/* Note Things：Claude 代理人。
   給它一個目標（例如「幫我準備計概期末」「出十題模擬考」），它會自己規劃、查內建資料庫、
   在筆記的出題頁建立新檔案（題組、重點卡），做完回報。

   加新能力：NTAgent.def({ name, description, input_schema, run: async (input, ctx) => 結果字串或物件 })
   ctx：{ made: [已建立的東西], say(狀態文字), signal }

   守則（寫死在工具層，不靠提示詞）：
   - 內建資料庫唯讀（只有 kb_* 讀取工具）。
   - 沒有任何刪除、覆寫筆記的工具；新內容一律放進新檔案。
   - 每個任務最多 MAX_STEPS 輪、MAX_FILES 個新檔案；可以隨時取消；開始與結束都會顯示。 */
(function () {
  var API = 'https://api.anthropic.com/v1/messages';
  var MAX_STEPS = 18, MAX_FILES = 6, MAX_ITEMS = 40;
  var TOOLS = {}, order = [];
  var state = { busy: false, ac: null, made: [], goal: '' };

  var def = function (t) { if (!TOOLS[t.name]) order.push(t.name); TOOLS[t.name] = t; };
  var key = function () { return (localStorage.getItem('ntut_claude_key') || localStorage.getItem('nqp:key') || '').trim(); };
  var model = function () { var m = localStorage.getItem('ntut_agent_model') || ''; return /^claude-/.test(m) && m !== 'claude-sonnet-5-5' ? m : 'claude-sonnet-5-6'; };
  var clip = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…（後面省略）' : s; };
  var KB = function () { return window.__ntKB || []; };

  /* ---------- 資料庫（唯讀） ---------- */
  var findSubj = function (name) {
    var kb = KB(); if (!name) return null; name = String(name).trim();
    return kb.find(function (k) { return k.name === name || k.id === name; }) || kb.find(function (k) { return String(k.name || '').indexOf(name) >= 0 || name.indexOf(String(k.name || '')) >= 0; }) || null;
  };
  var grams = function (q) {
    var out = [], seen = {};
    String(q || '').toLowerCase().split(/[\s,，、。；;]+/).forEach(function (w) {
      if (!w) return;
      if (/^[\x00-\x7f]+$/.test(w)) { if (w.length > 1 && !seen[w]) { seen[w] = 1; out.push(w); } return; }
      if (w.length <= 2) { if (!seen[w]) { seen[w] = 1; out.push(w); } return; }
      for (var i = 0; i < w.length - 1; i++) { var g = w.slice(i, i + 2); if (!seen[g]) { seen[g] = 1; out.push(g); } }
    });
    return out;
  };
  var pool = function (subject) {
    var ks = subject ? [findSubj(subject)].filter(Boolean) : KB(); var out = [];
    ks.forEach(function (k) {
      (k.lessons || []).forEach(function (l) { out.push({ subject: k.name, kind: '上課記錄', id: l.id, h: l.h || '', body: l.body || '' }); });
      (k.docs || []).forEach(function (d, i) { out.push({ subject: k.name, kind: '講義考古題', id: 'D' + (i + 1), h: d.h || '', body: d.body || '' }); });
    });
    return out;
  };

  def({
    name: 'kb_overview', description: '列出內建資料庫有哪些科目，以及每科的上課記錄（L 編號與標題）與講義／考古題（D 編號與標題）。開始規劃前先看這個。subject 可只看某一科。',
    input_schema: { type: 'object', properties: { subject: { type: 'string' } } },
    run: function (a) {
      var ks = a.subject ? [findSubj(a.subject)].filter(Boolean) : KB();
      if (!ks.length) return '找不到科目。現有：' + KB().map(function (k) { return k.name; }).join('、');
      var one = ks.length === 1;
      return clip(ks.map(function (k) {
        var L = (k.lessons || []).map(function (l) { return l.id + ' ' + clip(l.h, one ? 60 : 24); });
        var D = (k.docs || []).map(function (d, i) { return 'D' + (i + 1) + ' ' + clip(d.h, one ? 60 : 24); });
        return '【' + k.name + '】\n上課記錄：' + (one ? L.join('；') : L.length + ' 堂（' + L.slice(0, 4).join('；') + '…）') + '\n講義考古題：' + (one ? D.join('；') : D.length + ' 份（' + D.slice(0, 4).join('；') + '…）') + (k.exam ? '\n期末考資訊：' + clip(typeof k.exam === 'string' ? k.exam : JSON.stringify(k.exam), one ? 2500 : 400) : '');
      }).join('\n\n'), 9000);
    }
  });
  def({
    name: 'kb_search', description: '用關鍵字搜尋上課記錄、講義、考古題、習題解答，回傳最相關的幾段（含出處）。出題前用它找老師的考法與考古題題型，例如「期末考 範圍」「必考」「考古題 K-map」。',
    input_schema: { type: 'object', properties: { query: { type: 'string' }, subject: { type: 'string', description: '只搜某一科（建議填）' } }, required: ['query'] },
    run: function (a) {
      var terms = grams(a.query); if (!terms.length) return '請給關鍵字。';
      var scored = pool(a.subject).map(function (p) {
        var b = p.body.toLowerCase(), sc = 0, best = -1;
        terms.forEach(function (t) { var i = b.indexOf(t), c = 0; while (i >= 0 && c < 30) { c++; if (best < 0) best = i; i = b.indexOf(t, i + 1); } sc += Math.min(c, 10) * (t.length > 2 ? 2 : 1); });
        if (p.h.toLowerCase().indexOf(String(a.query).toLowerCase()) >= 0) sc += 20;
        return { p: p, sc: sc, best: best };
      }).filter(function (x) { return x.sc > 0; }).sort(function (x, y) { return y.sc - x.sc; }).slice(0, 6);
      if (!scored.length) return '沒有找到。換個關鍵字，或用 kb_overview 看有哪些內容。';
      return scored.map(function (x) {
        var s = Math.max(0, x.best - 200);
        return '〔' + x.p.subject + ' ' + x.p.kind + ' ' + x.p.id + ' ' + clip(x.p.h, 40) + '〕\n' + x.p.body.slice(s, s + 1100);
      }).join('\n\n---\n\n');
    }
  });
  def({
    name: 'kb_read', description: '讀某一科某一份完整內容：id 用 kb_overview 的編號（L10 是上課記錄，D2 是講義／考古題）。一次最多回傳約 7000 字，可用 offset 往後讀。',
    input_schema: { type: 'object', properties: { subject: { type: 'string' }, id: { type: 'string' }, offset: { type: 'integer' } }, required: ['subject', 'id'] },
    run: function (a) {
      var id = String(a.id || '').toUpperCase().trim();
      var p = pool(a.subject).find(function (x) { return x.id === id; });
      if (!p) return '找不到 ' + a.subject + ' ' + id + '。用 kb_overview 看編號。';
      var off = Math.max(0, +a.offset || 0);
      return '〔' + p.subject + ' ' + p.kind + ' ' + p.id + ' ' + p.h + '；全長 ' + p.body.length + ' 字，從第 ' + off + ' 字起〕\n' + p.body.slice(off, off + 7000);
    }
  });

  /* ---------- 筆記（只能新增，不能刪改） ---------- */
  var cl = function (s) { return String(s || '').replace(/\\n/g, '\n').replace(/\*\*|__|`/g, '').replace(/^\s*#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '・').replace(/\$\$/g, '$').trim(); };
  var makeFile = async function (kind, a, items, ctx) {
    if (!window.NT || !NT.inApp()) return '這個版本不在 Note Things App 裡，不能建立筆記檔案。';
    if (ctx.made.length >= MAX_FILES) return '這個任務已經建立 ' + MAX_FILES + ' 個檔案，達到上限。請收尾並回報。';
    if (!items.length) return '沒有內容。';
    var data = { subject: String(a.subject || '家教練習').slice(0, 20), title: cl(a.title || kind).slice(0, 28), description: kind === '重點卡' ? 'Claude 整理的重點卡' : 'Claude 出的練習', id: 'agent-' + Date.now(), start: 0, updatedAt: new Date().toISOString(), items: items.slice(0, MAX_ITEMS) };
    var r = await NT.call('quiz', data, 45000);
    ctx.made.push({ kind: kind, title: (r && r.title) || data.title, n: data.items.length, subject: data.subject });
    return '已建立' + kind + '檔案「' + ((r && r.title) || data.title) + '」，共 ' + data.items.length + ' ' + (kind === '重點卡' ? '張' : '題') + '，放在筆記的出題頁（科目：' + data.subject + '）。';
  };
  def({
    name: 'create_quiz_file', description: '在筆記 App 的出題頁建立一個新的練習檔案（一本新的練習筆記本），把題目全部放進去；學生會在每一題旁邊手寫作答，按紙飛機交給家教批改。一個檔案最多 ' + MAX_ITEMS + ' 題，學生要幾題就放幾題在同一個檔案。q 是題目、a 是答案與完整步驟。數學式包在 $...$，不要用 Markdown 符號。',
    input_schema: { type: 'object', properties: { title: { type: 'string', description: '檔名，例如「計概期末模擬考」' }, subject: { type: 'string', description: '科目名稱，例如「計算機概論」' },
      items: { type: 'array', items: { type: 'object', properties: { tag: { type: 'string', description: '例如「第 1 題（10 分）」' }, q: { type: 'string' }, a: { type: 'string' } }, required: ['q', 'a'] } } }, required: ['title', 'subject', 'items'] },
    run: function (a, ctx) {
      var items = (a.items || []).filter(function (x) { return x && x.q; }).map(function (x, i) { return { tag: cl(x.tag || ('第 ' + (i + 1) + ' 題')), q: cl(x.q), a: cl(x.a) }; });
      return makeFile('題組', a, items, ctx);
    }
  });
  def({
    name: 'create_cards_file', description: '在筆記 App 建立一個「重點卡」檔案：每張卡一個重點（公式、定義、老師強調的考點、易錯點、解題步驟、讀書計畫的一天…），學生可以翻卡並在旁邊手寫筆記。content 是卡片正面（重點本身），detail 是按「看答案」才出現的補充（推導、例子、出處）。適合：重點整理、公式表、易錯點清單、讀書計畫。',
    input_schema: { type: 'object', properties: { title: { type: 'string' }, subject: { type: 'string' },
      cards: { type: 'array', items: { type: 'object', properties: { tag: { type: 'string', description: '小標，例如「Ch3 排序」「Day 1」' }, content: { type: 'string' }, detail: { type: 'string' } }, required: ['content'] } } }, required: ['title', 'subject', 'cards'] },
    run: function (a, ctx) {
      var items = (a.cards || []).filter(function (x) { return x && x.content; }).map(function (x, i) { return { tag: cl(x.tag || ('重點 ' + (i + 1))), q: cl(x.content), a: cl(x.detail || '') }; });
      return makeFile('重點卡', a, items, ctx);
    }
  });
  def({
    name: 'list_files', description: '看筆記 App 裡現在有哪些筆記本（只有標題、科目，不含手寫內容）。用來避免重複建立同名檔案，或了解學生平常在寫哪些科目。',
    input_schema: { type: 'object', properties: {} },
    run: async function () {
      if (!window.NT || !NT.inApp()) return '不在 App 裡，看不到筆記。';
      var r = await NT.call('files', null, 15000);
      if (!r || !r.length) return '還沒有筆記本。';
      return r.map(function (n) { return '・' + n.title + (n.subject ? '（' + n.subject + '）' : '') + (n.current ? ' ← 目前打開' : ''); }).join('\n');
    }
  });
  def({
    name: 'board_note', description: '在教學畫板上列出一小段文字（標題＋最多 5 行），例如讀書計畫的摘要、接下來要做的事。只放關鍵字，不要長句。',
    input_schema: { type: 'object', properties: { title: { type: 'string' }, lines: { type: 'array', items: { type: 'string' } } }, required: ['title', 'lines'] },
    run: function (a) {
      if (!window.__ntBoard) return '畫板還沒準備好。';
      try { window.__ntBoard.run('quiz', { title: cl(a.title).slice(0, 30), items: (a.lines || []).slice(0, 5).map(function (t, i) { return { tag: String(i + 1), q: cl(t).slice(0, 60) }; }) }); return '已顯示在畫板。'; }
      catch (e) { return '畫板顯示失敗：' + e.message; }
    }
  });

  /* ---------- 規劃迴圈 ---------- */
  var SYSTEM = function () {
    var subj = ''; try { subj = (window.__ntCur && window.__ntCur()) || ''; } catch (e) {}
    return [
      '你是 Note Things App 裡的 Claude 代理人，替一位北科大電子系大一學生準備期末考。你在背景工作：自己規劃、查資料、做出成品，最後簡短回報。學生看不到你的思考過程，只會看到你建立的檔案和最後的回報。',
      '',
      '【你能做的事】用工具查內建資料庫（老師上課記錄、講義、考古題，唯讀），並在學生的筆記 App 出題頁建立新檔案：題組（create_quiz_file）與重點卡（create_cards_file）。你不能刪除或修改學生現有的筆記。',
      '',
      '【做事方式】',
      '1. 先想清楚目標要的成品是什麼；資訊不足時用最合理的假設直接做，不要反問（學生不在旁邊）。',
      '2. 出題或整理前一定先查資料庫：kb_overview 看範圍 → kb_search 找「期末考 範圍」「必考」「老師強調」「考古題」→ 必要時 kb_read 讀考古題原文，學老師的題型、配分、難度。',
      '3. 學生說幾題就出幾題，全部放在同一個檔案。沒說題數時，模擬考出 8～10 題。',
      '4. 主動多做一步：如果目標是「準備某科期末」，除了模擬考，再做一份老師強調考點的重點卡，必要時加一份到考試日的讀書計畫（重點卡，一天一張）。但不要灌水，每個檔案都要真的有用；一個任務最多 ' + MAX_FILES + ' 個檔案。',
      '5. 內容只根據資料庫與正確的學科知識；資料庫沒寫的考試日期、範圍不要編，寫「資料庫沒有記錄」。',
      '',
      '【題目格式】',
      '- 一律繁體中文（台灣用語）。計算機概論、數位邏輯、普通物理的題目用英文出，並在題目後面附中文翻譯（考卷是英文）；國文只出簡答與問答，不出選擇與翻譯；其他科目用中文，專有名詞中英並列。',
      '- 題型與配分要像老師的考法（看考古題）。tag 寫「第 N 題（配分）」。',
      '- a 寫答案與完整步驟，計算題每一步都寫出來，最後標出處（哪一堂或哪份考古題）。',
      '- 數學式包在 $...$（LaTeX）。不要用 Markdown 符號（# * ** `），條列用「・」，換行直接換行。',
      '',
      '【回報】全部做完後，用 3～6 行純文字回報：做了哪些檔案（檔名、幾題／幾張）、根據什麼出的、建議他先做哪一份。不要客套。',
      subj ? '\n（學生目前在上的科目：' + subj + '）' : '',
      '（今天：' + new Date().toLocaleDateString('zh-TW') + '）'
    ].join('\n');
  };

  var pill = function () {
    var el = document.getElementById('ntAgentPill'); if (el) return el;
    el = document.createElement('div'); el.id = 'ntAgentPill'; el.setAttribute('role', 'status'); el.innerHTML = '<i></i><span></span><button type="button">取消</button>';
    el.querySelector('button').onclick = function (e) { e.stopPropagation(); cancel(); };
    document.body.appendChild(el); return el;
  };
  var hideT = 0;
  var status = function (text, kind) {
    var p = pill(); clearTimeout(hideT); p.className = 'on' + (kind ? ' ' + kind : ''); p.querySelector('span').textContent = text;
    if (kind) hideT = setTimeout(function () { p.className = kind; }, 7000);
  };
  var LABEL = { kb_overview: '看資料庫有什麼', kb_search: '查資料庫', kb_read: '讀考古題與上課記錄', list_files: '看筆記本', create_quiz_file: '建立題組', create_cards_file: '建立重點卡', board_note: '寫到畫板' };

  var call = async function (messages, signal, sys) {
    var body = { model: model(), max_tokens: 16000, system: [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }],
      tools: order.map(function (n) { var t = TOOLS[n]; return { name: t.name, description: t.description, input_schema: t.input_schema }; }), messages: messages };
    for (var attempt = 0; ; attempt++) {
      var r;
      try { r = await fetch(API, { method: 'POST', signal: signal, headers: { 'x-api-key': key(), 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) }); }
      catch (e) { if (e && e.name === 'AbortError') throw e; if (attempt < 1) { await new Promise(function (z) { setTimeout(z, 1500); }); continue; } throw new Error('連不到 Claude（檢查網路）'); }
      if (r.status === 401 || r.status === 403) throw new Error('Claude 金鑰無效');
      if (r.status === 429 || r.status >= 500) { if (attempt < 2) { await new Promise(function (z) { setTimeout(z, 2500 * (attempt + 1)); }); continue; } throw new Error(r.status === 429 ? 'Claude 忙線，稍後再試' : 'Claude 伺服器錯誤'); }
      var j = await r.json().catch(function () { return null; });
      if (!r.ok || !j) throw new Error((j && j.error && j.error.message) || ('Claude 回應錯誤 ' + r.status));
      return j;
    }
  };

  /* 執行一個目標。回傳 { ok, report, made, usage }；不會丟例外。 */
  var run = async function (goal, opt) {
    opt = opt || {};
    if (state.busy) return { ok: false, report: 'Claude 代理人正在忙上一個任務（' + clip(state.goal, 30) + '），請等它做完或按取消。', made: [] };
    if (!key()) return { ok: false, report: '還沒填 Claude 金鑰（設定裡），代理人不能工作。', made: [] };
    if (!KB().length) return { ok: false, report: '資料庫還沒解鎖，代理人不能工作。', made: [] };
    state.busy = true; state.goal = String(goal || ''); state.made = []; state.ac = new AbortController();
    var ctx = { made: state.made, signal: state.ac.signal, say: function (t) { status('Claude：' + t); } };
    var sys = SYSTEM();   /* 整個任務用同一份系統提示：中途改掉，Sonnet 5.6 會拒收前面的思考 */
    var usage = { in: 0, out: 0 }, messages = [{ role: 'user', content: '目標：' + state.goal }], report = '', ok = false;
    status('Claude 開始：' + clip(state.goal, 40));
    try {
      for (var step = 1; step <= MAX_STEPS; step++) {
        var j = await call(messages, ctx.signal, sys);
        if (j.usage) { usage.in += (j.usage.input_tokens || 0) + (j.usage.cache_read_input_tokens || 0) + (j.usage.cache_creation_input_tokens || 0); usage.out += j.usage.output_tokens || 0; }
        var blocks = j.content || [];
        var uses = blocks.filter(function (b) { return b.type === 'tool_use'; });
        var text = blocks.filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n').trim();
        messages.push({ role: 'assistant', content: blocks });
        if (!uses.length) {
          if (j.stop_reason === 'max_tokens') { messages.push({ role: 'user', content: '（上一段被截斷了。請直接繼續：若在建立檔案，把內容分成較小的檔案再建立。）' }); continue; }
          report = text; ok = true; break;
        }
        var results = [];
        for (var k = 0; k < uses.length; k++) {
          var u = uses[k], t = TOOLS[u.name], out;
          ctx.say((LABEL[u.name] || u.name) + (u.input && (u.input.query || u.input.title) ? '：' + clip(u.input.query || u.input.title, 18) : '') + '（第 ' + step + ' 步）');
          if (!t) out = '沒有這個工具：' + u.name;
          else { try { out = await t.run(u.input || {}, ctx); } catch (e) { if (e && e.name === 'AbortError') throw e; out = '失敗：' + (e && e.message || e); } }
          results.push({ type: 'tool_result', tool_use_id: u.id, content: clip(typeof out === 'string' ? out : JSON.stringify(out), 12000) });
        }
        if (step === MAX_STEPS - 1) results.push({ type: 'text', text: '（只剩最後一步。請現在收尾並回報。）' });
        messages.push({ role: 'user', content: results });
      }
      if (!ok) report = '步驟用完了。' + (state.made.length ? '已完成：' + state.made.map(function (m) { return '「' + m.title + '」' + m.n + (m.kind === '重點卡' ? ' 張' : ' 題'); }).join('、') : '沒有完成任何檔案。');
    } catch (e) {
      var aborted = e && e.name === 'AbortError';
      report = (aborted ? '已取消。' : '中斷：' + (e && e.message || e) + '。') + (state.made.length ? '取消前已建立：' + state.made.map(function (m) { return '「' + m.title + '」'; }).join('、') : '');
    }
    var made = state.made.slice();
    state.busy = false; state.ac = null;
    status(ok ? '完成：' + (made.length ? made.map(function (m) { return '「' + m.title + '」'; }).join('、') : '沒有建立檔案') : clip(report, 60), ok ? 'done' : 'err');
    try { var U = JSON.parse(localStorage.getItem('ntut_agent_usage') || '{}'); U.in = (U.in || 0) + usage.in; U.out = (U.out || 0) + usage.out; U.runs = (U.runs || 0) + 1; localStorage.setItem('ntut_agent_usage', JSON.stringify(U)); } catch (e) {}
    var res = { ok: ok, report: report, made: made, usage: usage };
    if (opt.notify !== false) {
      try { window.__ntFeed && window.__ntFeed('（系統通知：背景的 Claude 代理人' + (ok ? '完成了' : '沒有完成') + '「' + clip(state.goal, 60) + '」。它的回報：' + clip(report, 900) + '。請用兩三句話告訴學生做了什麼、放在哪裡（筆記的出題頁），並問他要先做哪一份；不要逐字唸回報。）'); } catch (e) {}
    }
    return res;
  };
  var cancel = function () { if (state.ac) state.ac.abort(); };

  /* 交辦面板：不開語音也能直接交代工作 */
  var panel = function () {
    var el = document.getElementById('ntAgentPanel'); if (el) return el;
    el = document.createElement('div'); el.id = 'ntAgentPanel';
    el.innerHTML = '<h3>交辦 Claude</h3><p>說一個目標，Claude 會自己查資料庫、規劃，在筆記的出題頁建立新檔案。不會動到你現有的筆記。</p>' +
      '<textarea placeholder="例如：出十題計算機概論期末模擬考"></textarea><div class="chips"></div><div class="row"><span class="msg"></span><button type="button" class="x">關閉</button><button type="button" class="go">開始</button></div>';
    var ta = el.querySelector('textarea'), msg = el.querySelector('.msg');
    var subj = function () { try { return (window.__ntCur && window.__ntCur()) || ''; } catch (e) { return ''; } };
    var chips = function () {
      var s = subj() || '這一科';
      el.querySelector('.chips').innerHTML = ['幫我準備' + s + '期末', '出十題' + s + '期末模擬考', '整理' + s + '老師強調的考點', '排到考試日的讀書計畫'].map(function (t) { return '<button type="button">' + t + '</button>'; }).join('');
      el.querySelectorAll('.chips button').forEach(function (b) { b.onclick = function () { ta.value = b.textContent; ta.focus(); }; });
    };
    el.__chips = chips;
    el.querySelector('.x').onclick = function () { el.classList.remove('on'); };
    el.querySelector('.go').onclick = function () {
      var g = ta.value.trim(); if (!g) { msg.textContent = '先寫一個目標'; return; }
      if (state.busy) { msg.textContent = '上一個任務還在做'; return; }
      if (!key()) { msg.textContent = '先到設定填 Claude 金鑰'; return; }
      msg.textContent = ''; el.classList.remove('on'); ta.value = '';
      run(g).then(function (r) { if (!r.ok && !r.made.length) status(clip(r.report, 60), 'err'); });
    };
    el.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function () { el.classList.remove('on'); });
    /* 按別的鍵（有些會 stopPropagation，例如左欄「筆記」）或 Esc 也要收，免得兩個面板疊在一起 */
    document.addEventListener('pointerdown', function (e) { if (el.classList.contains('on') && !el.contains(e.target) && !(e.target.closest && e.target.closest('#ntAgentBtn'))) el.classList.remove('on'); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') el.classList.remove('on'); });
    document.body.appendChild(el); var veil = document.createElement('div'); veil.id = 'ntAgentVeil'; document.body.appendChild(veil); return el;   /* 背景自己一層：跟著面板的影子一起畫的話，會在一格之內整片出現 */
  };
  var openPanel = function () { var p = panel(); p.__chips(); requestAnimationFrame(function () { p.classList.add('on'); }); };

  /* 給語音家教（Gemini）用的工具：交辦後立刻回來，做完用系統通知告訴它 */
  var fromTutor = function (a) {
    var goal = String((a && a.goal) || '').trim(); if (!goal) return '請給 goal（要代理人完成的目標）。';
    if (state.busy) return 'Claude 代理人還在忙上一個任務，請等它完成的通知。';
    if (!key()) return '還沒填 Claude 金鑰，代理人不能用。請改用 push_question 自己出題（一次可放很多題），並提醒學生到設定填 Claude 金鑰。';
    run(goal);
    return '已交給背景的 Claude 代理人，大約一兩分鐘。完成時你會收到系統通知，成品會出現在平板筆記的出題頁。現在先簡短告訴學生「正在準備，好了會告訴你」，然後繼續上課，不要乾等。';
  };

  window.NTAgent = { def: def, run: run, cancel: cancel, openPanel: openPanel, fromTutor: fromTutor, tools: TOOLS, state: state };
})();

