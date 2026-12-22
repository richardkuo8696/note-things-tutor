/* MIX A 上課紀錄＋精華影片重播（Richard 12/20 要的）。
   根因：以前一堂課講完就沒了，畫面（分鏡）和老師的話都沒留下來，想複習只能重新上一次。
   做法（不存影片，只存「重新播出來」需要的東西）：
   - 上課時：每段分鏡（每格畫面＋老師念的 say＋每格出現的時間）和學生說的話，存進學習資料夾 lessons/日期.json
     （IndexedDB「mixa_study」，路徑當鍵，之後雲端硬碟同步就是同步這個資料夾）。Kinema 元件畫好的場景也存，重播不用再叫 AI 畫。
   - 學生說要下課、或老師判斷這堂課教完（end_lesson 工具），而且已經上了一段內容（約 4 段、4 分鐘以上）時（關語音＝暫停，不問）：先問要不要整理成精華影片，並說明會多花一點 token。
     他按「整理」才開始：Sonnet 讀整堂課，挑出重點段落、重排成連貫的順序、每格改寫成較短的講稿並補上串場
     → 用現在的千問複製聲音重新配音 → 每格一段 Opus（約 28 kbps，WebCodecs 壓縮）存進 lessons/日期.hl.audio。動畫沿用原本的分鏡。
     長期只存精華版的聲音（原本上課的聲音本來就沒存）。
   - 上課紀錄頁（設定裡「上課紀錄」、或網址加 #lessons）：列出每堂課，可以重播精華版（有聲音）或原版（無聲、照原本的時間），
     上一格／下一格跳格、點進度條或段落跳過去、字幕開關。
   localStorage mixa_rec=0 關掉記錄。 */
(() => {
  'use strict';
  if (window.__mixLesson) return;
  const LSG = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const on = () => LSG('mixa_rec') !== '0';
  const log = (a, b) => { try { const B = window.__mixBr; B && B.log ? B.log(a, b) : console.log('[' + a + ']', b); } catch (e) {} };
  /* 科目＝左側目前的標籤（mixa/resume.js 負責；以前只看 V15.subj，App 剛打開時是空的）*/
  const subj = () => { try { const n = window.__mixResume && window.__mixResume.name(); if (n) return n; return String((window.__v15 || {}).subj || '').trim(); } catch (e) { return ''; } };
  const SONNET = 'claude-sonnet-5-6', SR = 24000, KBPS = 28000;
  const GAP = 30 * 60e3;   /* 隔 30 分鐘沒有新畫面就算新的一堂課 */

  /* ---------- 學習資料夾（IndexedDB：路徑 → 內容） ---------- */
  const DBN = 'mixa_study', ST = 'files'; let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => { dbp = null; rej(r.error); }; }));
  const tx = (mode, f) => db().then(d => new Promise((res, rej) => { const t = d.transaction(ST, mode), q = f(t.objectStore(ST)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }));
  const FS = { put: (p, v) => tx('readwrite', s => s.put(v, p)), get: p => tx('readonly', s => s.get(p)), del: p => tx('readwrite', s => s.delete(p)), keys: () => tx('readonly', s => s.getAllKeys()) };
  window.__mixStudy = FS;
  const P = { les: id => 'lessons/' + id + '.json', hl: id => 'lessons/' + id + '.hl.json', au: id => 'lessons/' + id + '.hl.audio' };
  const pad = n => String(n).padStart(2, '0');
  const idOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());

  /* ---------- 上課時記錄 ---------- */
  let L = null, refs = [], saveT = 0;
  const frameOf = x => x && (x.final || x.raw);
  function cur() {
    if (L && !L.end && Date.now() - (L.last || L.start) < GAP) return L;
    flushNow(); let id = idOf(new Date()); if (L && L.id === id) id += 'b';
    L = { v: 1, id, start: Date.now(), last: Date.now(), end: 0, subj: subj(), title: '', segs: [], talk: [], kin: {}, asked: 0, hlStale: 0 }; refs = [];
    return L;
  }
  function snap() {   /* 分鏡物件（mix-voice 的 A）→ 可以存的 JSON（重寫過的格用重寫後的） */
    if (!L) return;
    L.segs = refs.map(a => { const fr = (a.frames || []).map(frameOf).filter(Boolean); if (!fr.length) return null;
      const w0 = a.w0 || L.start;
      return { t: w0 - L.start, q: String(a.q || '').slice(0, 600), title: a.title || '', subj: (window.__mixSjOf && window.__mixSjOf(a)) || subj(), ask: a.askSaid || '',
        frames: JSON.parse(JSON.stringify(fr)), said: (a.said || []).slice(0, fr.length).map(s => String(s || '')),
        cues: fr.map((_, k) => a.cueAt && a.cueAt[k] ? a.cueAt[k] - w0 : null) }; }).filter(Boolean);
    if (!L.title) { const s = L.segs.find(x => x.title); if (s) L.title = s.title; }
    if (!L.subj) L.subj = subj();
  }
  function save() { if (!on() || !L) return; clearTimeout(saveT); saveT = setTimeout(flushNow, 2500); }
  function flushNow() { clearTimeout(saveT); if (!L || !on()) return Promise.resolve(); snap(); if (!L.segs.length) return Promise.resolve();
    const o = JSON.parse(JSON.stringify(L)); return FS.put(P.les(L.id), o).catch(e => log('上課紀錄', '存檔失敗：' + (e.message || e))); }
  /* mix-voice：每段分鏡一開始就登記（中途被打斷也留得住已經播出的格） */
  function seg(a) { if (!on() || !a) return; const l = cur(); if (!refs.includes(a)) refs.push(a); l.last = Date.now(); if (L.asked === 2) L.hlStale = 1; save(); }
  function kin(key, spec) { if (!on() || !L || !key || !spec) return; L.kin[key] = JSON.parse(JSON.stringify(spec)); save(); }
  /* bridge 每回合結束：記學生說的話（重播時給 Sonnet 看學生在哪裡卡住） */
  const txt = c => (Array.isArray(c) ? c : [{ type: 'text', text: String(c || '') }]).filter(b => b && b.type === 'text').map(b => b.text).join(' ').replace(/\s+/g, ' ').trim();
  const END_RE = /下課|今天(就|先)?(上|講)?到這|先(上|講)?到這(裡|邊)?|不上了|結束(上課|這堂|課程|今天)|上完了|掰掰|拜拜|晚安/;
  function turn(T, hist) {
    if (!on() || !T || !L || L.end) return;
    if (!/學生|打字/.test(T.why || '')) return;
    let u = ''; for (let i = hist.length - 1; i >= 0; i--) { const m = hist[i]; if (m.role !== 'user') continue; const t = txt(m.content); if (t && !/^（系統/.test(t)) { u = t; break; } }
    if (!u) return; const last = L.talk[L.talk.length - 1]; if (last && last.u === u) return;
    L.talk.push({ t: Date.now() - L.start, u: u.slice(0, 300) }); while (L.talk.length > 200) L.talk.shift(); save();
    if (END_RE.test(u)) setTimeout(() => offer('學生說要下課'), 1500);
  }
  /* 語音連線關掉：只存檔，不算下課、不問。
     12/20 Richard：「不用每次暫停都問」。根因：App 的語音鍵關掉（暫停）就會關連線，以前把關連線當成下課 → 每次暫停都問，
     而且下一段還被切成另一堂課。現在只有學生說要下課、或老師判斷教完（end_lesson），而且這堂課已經有一段像樣的內容，才問。
     同一堂課以隔 30 分鐘沒有新畫面為界。 */
  function end() { if (!L) return; snap(); flushNow(); setTimeout(() => offer('結束語音', 1), 600); }
  /* 12/20 晚 Richard：下課後找不到影片、也沒跳出來問。根因是上面那次改成「關語音不問」（PR 345），結果結束語音、切去筆記也都不問了。
     現在：結束語音時，只要這堂已經上了一段像樣的內容（約 4 段、4 分鐘以上）就跳一張小卡（看重播／整理精華／存成影片），
     同一堂課問過一次之後，要再多上 4 段以上才會再出現，所以中途暫停不會一直跳。 */
  const TOOLS = [{ name: 'end_lesson', description: '這堂課的內容已經教完、或學生說要下課／今天先到這裡時呼叫。程式會在畫面上問學生要不要把這堂課整理成精華影片（你不用自己問）。呼叫後用一兩句話總結今天學了什麼並道別。學生只是暫停、還要繼續上，就不要呼叫。',
    input_schema: { type: 'object', properties: { why: { type: 'string', description: '為什麼判斷這堂課結束，一句話' } } } },
    /* 12/21 Richard：說「幫我做成影片」老師沒做。根因：老師沒有做影片的工具（只有畫面上的鍵）。學生明確要把這堂課做成影片／精華／重播時呼叫 */
    { name: 'make_review_video', description: '學生明確要求把這堂課（或剛才學的內容）整理成影片、精華影片或重播時呼叫。程式會在畫面上開始整理（整理好會出現在檔案管理的「上課影片」）。呼叫後只用一句話告訴學生正在整理，不要畫圖、不要講課內容。學生只是提到影片、或在問別的，就不要呼叫。',
    input_schema: { type: 'object', properties: {} } }];
  const tools = () => on() ? TOOLS : [];
  const own = n => n === 'end_lesson' || n === 'make_review_video';
  function call(n, a) { if (n === 'make_review_video') { setTimeout(() => { try { now(); } catch (e) {} }, 300); return Promise.resolve('（畫面上已經開始把這堂課整理成影片了，整理好會出現在檔案管理的「上課影片」。用一句話告訴學生正在整理，不要再畫圖或講課。）'); }
    window.__mixEnded = Date.now(); setTimeout(() => offer('老師判斷這堂課結束' + (a && a.why ? '：' + String(a.why).slice(0, 40) : '')), 2500);
    return Promise.resolve('（畫面上已經在問學生要不要整理成精華影片了，你不要再問這件事。用一兩句話總結今天學了什麼、跟他道別。）'); }

  /* ---------- 下課時問：要不要整理成精華影片 ---------- */
  const spoken = l => (l.segs || []).reduce((n, s) => n + s.frames.reduce((m, f, k) => m + String((s.said && s.said[k]) || f.say || '').replace(/\s/g, '').length, 0), 0);
  const mins = l => { const c = spoken(l); return Math.max(1, Math.round(c / 4.6 / 60)); };
  let card = null;
  function offer(why, quiet) {
    if (!on() || !L) return; snap();
    if (card || making.has(L.id)) return;
    if (L.segs.length < 4 || spoken(L) < 1200) { log('上課紀錄', '這堂課還短，先不問精華影片（' + why + '）'); return; }
    if (L.askN && L.segs.length < L.askN + 4) return;   /* 問過了：要再多上 4 段才再問 */
    L.askN = L.segs.length; L.asked = 1; flushNow(); log('上課紀錄', '問要不要整理精華影片（' + why + '）');
    const m = mins(L), id = L.id, l = L;
    showCard('這堂課存好了（約 ' + m + ' 分鐘）',
      '可以直接看重播，或整理成約 ' + Math.max(1, Math.round(m * 0.5)) + ' 分鐘的精華影片（用你的聲音重新配音，約 NT$1–3），之後能存成 MP4。',
      [['整理成精華影片', () => { l.asked = 2; l.hlStale = 0; flushNow().then(() => make(id)); }], ['看重播', () => { hideCard(); open(id, 'raw'); }], ['關閉', () => { hideCard(); log('上課紀錄', '先不整理（之後可以在上課紀錄裡整理）'); }]], null, quiet ? 30000 : 0);
  }
  const css = document.createElement('style');
  css.textContent =
    '.mxCard{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483640;width:min(460px,calc(100vw - 24px));box-sizing:border-box;padding:16px 18px;border-radius:16px;' +
    'background:var(--mxbg,#fff);color:var(--mxfg,#111);box-shadow:0 10px 40px rgba(0,0,0,.25);border:1px solid rgba(127,127,127,.3);font:14px/1.55 -apple-system,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;text-align:left}' +
    '.mxCard b{display:block;font-size:16px;margin-bottom:6px}.mxCard p{margin:0 0 12px;opacity:.8}.mxCard .row{display:flex;gap:8px;flex-wrap:wrap}' +
    '.mxBtn{flex:1 1 auto;min-height:40px;padding:8px 14px;border-radius:10px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer}' +
    '#mxRec .cs{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 14px;border-bottom:1px solid rgba(127,127,127,.18);font-size:13px}#mxRec .cs .tx{flex:1 1 200px;min-width:0}#mxRec .cs .tx b{display:block;font-size:13px}#mxRec .cs .tx small{display:block;opacity:.65}' +
    '#mxRec .cs .mxBtn{flex:0 0 auto;min-height:34px;padding:5px 12px}#mxRec .cs label{display:flex;align-items:center;gap:6px;opacity:.85;cursor:pointer}' +
    '.mxBtn.pri{background:var(--mxfg,#111);color:var(--mxbg,#fff);border-color:transparent}.mxBtn:disabled{opacity:.45;cursor:default}' +
    '.mxBar{height:6px;border-radius:3px;background:rgba(127,127,127,.25);overflow:hidden;margin:4px 0 12px}.mxBar i{display:block;height:100%;width:0;background:var(--mxfg,#111);transition:width .3s}' +
    '#mxRec{position:fixed;inset:0;z-index:2147483600;display:none;flex-direction:column;background:var(--mxbg,#fff);color:var(--mxfg,#111);font:14px/1.5 -apple-system,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;text-align:left}' +
    /* 12/20 Richard 截圖「不知道怎麼退出」：根因是在 App 外框裡，外框的「學習／筆記」工具列浮在左上、蓋住了這裡的返回鍵和標題。
       現在右上有一顆寫著「關閉」的鍵（外框不會蓋到），Esc 也能關；在外框裡左邊讓出工具列的位置。 */
    '#mxRec .hd{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid rgba(127,127,127,.25)}html.u2shell #mxRec .hd{padding-left:min(340px,42vw)}' +
    '#mxRec .mxX{flex:none;display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px 0 10px;border-radius:10px;border:1px solid rgba(127,127,127,.45);background:var(--mxfg,#111);color:var(--mxbg,#fff);font:inherit;font-weight:600;cursor:pointer}' +
    '#mxRec .mxX svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}#mxRec .hd b{flex:1;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#mxRec .ib{width:40px;height:40px;flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:10px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;cursor:pointer;padding:0}' +
    '#mxRec .ib svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#mxRec .ib.on{background:var(--mxfg,#111);color:var(--mxbg,#fff)}' +
    '#mxRec .ls{flex:1;overflow:auto;padding:12px 14px}#mxRec .it{padding:12px 14px;border:1px solid rgba(127,127,127,.3);border-radius:12px;margin:0 0 10px;cursor:pointer}' +
    '#mxRec .it b{display:block;font-size:15px}#mxRec .it small{display:block;opacity:.65}#mxRec .it .tg{display:inline-block;font-size:12px;padding:1px 8px;border-radius:9px;border:1px solid rgba(127,127,127,.4);margin:4px 6px 0 0}' +
    '#mxRec .pl{flex:1;display:none;flex-direction:column;min-height:0}#mxRec .stg{flex:1;position:relative;overflow:hidden;min-height:0}#mxRec .stg iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0;pointer-events:none;transition:opacity .3s ease}#mxRec.ldg .stg iframe{opacity:0;transition:none}' +
    '#mxRec .sub{min-height:48px;padding:8px 16px;font-size:17px;line-height:1.5;text-align:center;border-top:1px solid rgba(127,127,127,.2)}#mxRec .sub.off{visibility:hidden}' +
    '#mxRec .ctl{display:flex;align-items:center;gap:8px;padding:8px 12px 12px;flex-wrap:wrap}#mxRec .tm{font-variant-numeric:tabular-nums;opacity:.75;min-width:92px;text-align:center}' +
    '#mxRec .prog{flex:1 1 160px;height:28px;position:relative;cursor:pointer}#mxRec .prog i{position:absolute;left:0;right:0;top:12px;height:4px;border-radius:2px;background:rgba(127,127,127,.3)}#mxRec .prog u{position:absolute;left:0;top:12px;height:4px;border-radius:2px;background:var(--mxfg,#111)}' +
    '#mxRec .prog s{position:absolute;top:8px;width:2px;height:12px;background:rgba(127,127,127,.55)}' +
    '#mxRec .ch{display:flex;gap:6px;overflow-x:auto;padding:0 12px 10px}#mxRec .ch button{flex:none;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:6px 10px;border-radius:9px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}' +
    '#mxRec .ch button.on{background:var(--mxfg,#111);color:var(--mxbg,#fff)}#mxRec .seg{display:inline-flex;border:1px solid rgba(127,127,127,.4);border-radius:10px;overflow:hidden}#mxRec .seg button{padding:8px 12px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer}#mxRec .seg button.on{background:var(--mxfg,#111);color:var(--mxbg,#fff)}' +
    '.mxRecBlk{margin:6px 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.35);border-radius:12px;text-align:left}.mxRecBlk b{display:block;font-size:14px;font-weight:700!important;margin-bottom:4px}.mxRecBlk small{display:block;font-size:12px;opacity:.65;margin:2px 0 8px}' +
    '.mxRecBlk button{min-height:36px!important;height:auto!important;width:auto!important;padding:6px 14px!important;font-size:14px!important;border-radius:9px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;cursor:pointer;margin:0!important}' +
    '.mxRecBlk label{display:flex!important;gap:8px;align-items:center;font-size:14px!important;margin:4px 0 8px!important;padding:0!important}.mxRecBlk input{width:18px!important;height:18px!important;min-height:0!important;margin:0!important;padding:0!important;flex:none;accent-color:currentColor;box-shadow:none!important}';
  function theme(el) { /* 跟 App 的底色：深色就淺字 */
    try { let e = document.getElementById('board') || document.body, c = ''; for (; e && e.nodeType === 1; e = e.parentElement) { c = getComputedStyle(e).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > .5)) break; c = ''; }
      if (!c) c = getComputedStyle(document.body).backgroundColor; const m = (c.match(/[\d.]+/g) || [255, 255, 255]).map(Number), lum = (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
      const bg = 'rgb(' + m[0] + ',' + m[1] + ',' + m[2] + ')'; if (el) { el.style.setProperty('--mxbg', bg); el.style.setProperty('--mxfg', lum < .42 ? '#f2f2f2' : '#111'); } return { dark: lum < .42, lum, bg }; } catch (e) { return { dark: false, lum: 1, bg: '#fff' }; } }
  const addCss = () => { if (!css.parentNode) document.head.appendChild(css); };
  /* 進度更新：同一張卡就地改字和進度條。以前每次更新都拆掉重建，等於每配好一格音就退場＋進場一次，看起來一直跳（12/22 Richard 錄影） */
  let quietMake = false;   /* 按了「在背景整理」或打開重播：進度小卡不再自己跳回來，整理好才通知 */
  function showCard(title, text, btns, bar, autoHide) {
    if (card && card.isConnected && bar != null && card._bar && card._t === title && card._bs.length === (btns || []).length && card._bs.every((x, i) => x.textContent === btns[i][0])) {
      if (card._p.textContent !== text) card._p.textContent = text;
      card._bar.style.width = Math.round(bar * 100) + '%'; card._bs.forEach((x, i) => { x.onclick = btns[i][1]; }); return card; }
    addCss(); hideCard(); card = document.createElement('div'); card.className = 'mxCard'; card.setAttribute('role', 'dialog'); theme(card);
    const b = document.createElement('b'); b.textContent = title; const p = document.createElement('p'); p.textContent = text; card.append(b, p); card._t = title; card._p = p; card._bs = [];
    if (bar != null) { const r = document.createElement('div'); r.className = 'mxBar'; r.innerHTML = '<i></i>'; card._bar = r.firstChild; card._bar.style.width = Math.round(bar * 100) + '%'; card.appendChild(r); }
    const row = document.createElement('div'); row.className = 'row';
    (btns || []).forEach(([t, f], i) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'mxBtn' + (i === 0 ? ' pri' : ''); x.textContent = t; x.onclick = f; card._bs.push(x); row.appendChild(x); });
    if (row.children.length) card.appendChild(row); document.body.appendChild(card); const me = card; if (autoHide) setTimeout(() => { if (card === me) hideCard(); }, autoHide); return card; }
  function hideCard() { if (card) { card.remove(); card = null; } }

  /* ---------- 整理成精華：Sonnet 濃縮重排＋串場 ---------- */
  const SYS = `你把一堂一對一家教課（老師邊講邊用分鏡動畫畫給學生看）剪成「精華影片」：學生之後會重看，用來複習。
輸入：這堂課每一段分鏡（編號、標題、每格畫面上有什麼、老師當時念的話），以及學生在中間說過的話。
你要做的：
1. 挑段落：留下真正教到東西的段落（觀念、定義、公式、例題、學生卡住後講懂的地方）；拿掉重複講的、離題的、打招呼與等待、純粹確認「懂了嗎」的段落。
2. 重排順序：排成一條連貫、由淺到深的學習路線（通常照原本順序，但同一個觀念被拆在前後兩處時可以排在一起）。
3. 每一格重寫講稿（say）：用老師的口吻對學生說，像在幫他複習這堂課；比原本精簡（整體大約剩一半），但定義、數值、步驟、結論不能少、不能改錯。
   講稿必須和那一格的畫面對得上（只講這格與前面格畫出來的東西）。不需要的格 say 寫空字串（畫面會很快帶過）。
   學生當時答錯或卡住的地方，可以一句話點出來（例如「這裡很多人會以為…，其實…」），但不要說「你剛剛說」。
   原本要學生回答的問題，改成自問自答（問了就直接給答案），影片不會停下來等。
4. 串場（intro）：每段開頭一句話，把上一段接到這一段（第一段寫開場：今天這堂課學了什麼）。最後 outro 一兩句總結重點。
講稿規則：口語、完整句子、繁體中文台灣用語；數學式用念的（例如「x 的平方」），不要 LaTeX、不要括號註解、不要表情符號、不要舞台說明；不要說「如圖所示」。
只輸出 JSON：{"title":"這堂課的標題，4～16 字","summary":"一句話說這堂課學了什麼","items":[{"seg":段落編號,"intro":"串場一句","says":["第 0 格的新講稿","第 1 格…"]}],"outro":"結尾總結"}
says 的數量要等於那一段的格數。不要其他文字。`;
  const panelDesc = f => Object.entries(f.show || {}).map(([id, p]) => { if (!p || typeof p !== 'object') return ''; const k = p.kind || ''; const nm = p.cap || p.term || p.title || p.label || p.expr || p.want || (Array.isArray(p.src) ? p.src[0] : p.src) || '';
    return k + (nm ? '「' + String(nm).replace(/\s+/g, ' ').slice(0, 50) + '」' : ''); }).filter(Boolean).join('、');
  function lessonText(l) {
    const ev = []; (l.segs || []).forEach((s, i) => ev.push({ t: s.t, s, i })); (l.talk || []).forEach(x => ev.push({ t: x.t, u: x.u })); ev.sort((a, b) => a.t - b.t);
    return ev.map(e => e.s ? '#' + e.i + '「' + (e.s.title || '') + '」（' + e.s.frames.length + ' 格）\n' + e.s.frames.map((f, k) => '  ' + k + '. [畫面：' + (panelDesc(f) || '沿用前一格') + '] ' + String((e.s.said && e.s.said[k]) || f.say || '')).join('\n') + (e.s.ask ? '\n  （問學生：' + e.s.ask + '）' : '')
      : '學生：' + e.u).join('\n\n'); }
  async function script(l) {
    const B = window.__mixBr; if (!B || !B.claude) throw new Error('AI 還沒準備好，稍後再試');
    let usage = {}; const r = await B.claude({ model: SONNET, max_tokens: 16000, system: [{ type: 'text', text: SYS }], messages: [{ role: 'user', content: '科目：' + (l.subj || '未定') + '\n\n' + lessonText(l) }], onUsage: u => { usage = u || {}; } });
    const raw = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join(''), m = raw.match(/\{[\s\S]*\}/);
    let o = null; try { o = m ? (window.__mixJ || JSON.parse)(m[0]) : null; } catch (e) { o = null; }
    if (!o || !Array.isArray(o.items)) throw new Error('這次沒整理好');
    const seen = new Set(), items = [];
    o.items.forEach(it => { const i = +it.seg; const s = l.segs[i]; if (!s || seen.has(i)) return; seen.add(i);
      const says = s.frames.map((_, k) => String((it.says || [])[k] || '').trim()); if (!says.some(Boolean) && !String(it.intro || '').trim()) return;
      items.push({ seg: i, intro: String(it.intro || '').trim(), says }); });
    if (!items.length) throw new Error('精華稿沒有任何段落');
    return { v: 1, id: l.id, title: String(o.title || l.title || '').slice(0, 30), summary: String(o.summary || '').slice(0, 120), outro: String(o.outro || '').trim(), items, usage, made: Date.now() }; }
  /* 每一格的講稿（第一格接串場、最後一格接結尾） */
  function clipTexts(h) { const out = []; h.items.forEach((it, j) => it.says.forEach((s, k) => { let t = s; if (k === 0 && it.intro) t = it.intro + (t ? ' ' + t : ''); if (j === h.items.length - 1 && k === it.says.length - 1 && h.outro) t = (t ? t + ' ' : '') + h.outro; out.push({ i: j, k, text: t.trim() }); })); return out; }

  /* 千問複製聲音念一段 → 24 kHz 16-bit PCM */
  function synth(text) { return new Promise((res, rej) => { const B = window.__mixBr, Q = B && B.qtts && B.qtts();
    if (!Q) { rej(new Error('念稿還沒準備好')); return; } if (B.qwReady && !B.qwReady()) { rej(new Error('還沒設定千問語音（設定裡填通行密碼）')); return; }
    const parts = []; let n = 0, done = false; const tm = setTimeout(() => { if (!done) { done = true; try { h.cancel(); } catch (e) {} rej(new Error('念稿逾時')); } }, 90000);
    const h = Q.begin(b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); parts.push(u); n += u.length; },
      () => { if (done) return; done = true; clearTimeout(tm); if (!n) { rej(new Error('千問念稿沒有聲音')); return; } const all = new Uint8Array(n); let o = 0; parts.forEach(p => { all.set(p, o); o += p.length; }); res(new Int16Array(all.buffer, 0, all.length >> 1)); });
    h.text(text, true); h.end(); }); }
  /* 壓縮：WebCodecs Opus（約 28 kbps）；舊瀏覽器沒有就存 16 kHz μ-law */
  async function encode(pcm) {
    const f32 = new Float32Array(pcm.length); for (let i = 0; i < pcm.length; i++) f32[i] = pcm[i] / 32768;
    if (window.AudioEncoder) try {
      const sup = await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: SR, numberOfChannels: 1, bitrate: KBPS });
      if (sup && sup.supported) {
        const ch = []; let er = null; const e = new AudioEncoder({ output: c => { const u = new Uint8Array(c.byteLength); c.copyTo(u); ch.push(u); }, error: x => { er = x; } });
        e.configure({ codec: 'opus', sampleRate: SR, numberOfChannels: 1, bitrate: KBPS });
        e.encode(new AudioData({ format: 'f32', sampleRate: SR, numberOfFrames: f32.length, numberOfChannels: 1, timestamp: 0, data: f32 })); await e.flush(); e.close(); if (er) throw er;
        const tot = ch.reduce((a, c) => a + c.length, 0), data = new Uint8Array(tot), lens = new Uint16Array(ch.length); let o = 0; ch.forEach((c, i) => { data.set(c, o); o += c.length; lens[i] = c.length; });
        return { f: 'opus', sr: SR, n: f32.length, lens, data }; } } catch (e) { log('上課紀錄', 'Opus 壓縮失敗，改用 μ-law：' + (e.message || e)); }
    const R = 16000, m = Math.floor(f32.length * R / SR), u = new Uint8Array(m);
    for (let i = 0; i < m; i++) { const x = f32[Math.min(f32.length - 1, Math.round(i * SR / R))], s = Math.sign(x), y = Math.log1p(255 * Math.min(1, Math.abs(x))) / Math.log1p(255); u[i] = Math.round((s * y + 1) * 127.5); }
    return { f: 'ulaw', sr: R, n: m, data: u }; }
  async function decode(c, ctx) {
    if (!c) return null; let f, sr = c.sr;
    if (c.f === 'opus') { const out = []; let er = null; const d = new AudioDecoder({ output: a => { sr = a.sampleRate || sr; const b = new Float32Array(a.numberOfFrames); a.copyTo(b, { planeIndex: 0, format: 'f32-planar' }); out.push(b); a.close(); }, error: x => { er = x; } });
      d.configure({ codec: 'opus', sampleRate: c.sr, numberOfChannels: 1 }); let o = 0; for (let i = 0; i < c.lens.length; i++) { d.decode(new EncodedAudioChunk({ type: 'key', timestamp: i * 20000, data: c.data.subarray(o, o + c.lens[i]) })); o += c.lens[i]; }
      await d.flush(); d.close(); if (er) throw er; const n = out.reduce((a, b) => a + b.length, 0); f = new Float32Array(n); let p = 0; out.forEach(b => { f.set(b, p); p += b.length; }); }
    else { f = new Float32Array(c.data.length); for (let i = 0; i < f.length; i++) { const y = c.data[i] / 127.5 - 1, s = Math.sign(y); f[i] = s * (Math.pow(256, Math.abs(y)) - 1) / 255; } }
    /* Opus 解碼器輸出常是 48 kHz（不管存的是 24 kHz），照解出來的取樣率建，不然會慢一倍 */
    const b = ctx.createBuffer(1, Math.max(1, f.length), sr); b.copyToChannel(f, 0); return b; }

  const making = new Set();
  async function make(id) {
    if (making.has(id)) return; making.add(id);
    quietMake = false; const prog = (t, x) => { if (!quietMake) showCard('整理精華影片中', t, [['在背景整理', () => { quietMake = true; hideCard(); }]], x); };
    try {
      const l = await FS.get(P.les(id)); if (!l || !l.segs || !l.segs.length) throw new Error('找不到這堂課的紀錄');
      prog('AI 正在挑重點、重排順序、寫串場…', .05); log('上課紀錄', '整理精華：Sonnet 寫精華稿');
      const h = await script(l); const cl = clipTexts(h), N = cl.length, clips = new Array(N).fill(null); let k = 0, ok = 0, fin = 0;
      log('上課紀錄', '精華稿 ' + h.items.length + ' 段／' + N + ' 格，開始配音');
      const worker = async () => { for (;;) { const j = k++; if (j >= N) return; const c = cl[j];
        if (c.text) { let pcm = null; for (let t = 0; t < 2 && !pcm; t++) { try { pcm = await synth(c.text); } catch (e) { if (t) log('上課紀錄', '第 ' + (j + 1) + ' 格配音失敗：' + (e.message || e)); else await new Promise(r => setTimeout(r, 800)); } }
          if (pcm) { clips[j] = await encode(pcm); ok++; } }
        fin++; prog('用你的聲音配音中（' + fin + '／' + N + ' 格）', .1 + .85 * fin / N); } };   /* 兩格同時配，誰先好不一定：數「完成幾格」，數字才不會倒退 */
      await Promise.all([worker(), worker()]);
      if (!ok && cl.some(c => c.text)) throw new Error('配音全部失敗（千問語音的通行密碼或聲音設定？）');
      h.clips = cl.map((c, j) => ({ i: c.i, k: c.k, text: c.text, dur: clips[j] ? clips[j].n / clips[j].sr : 1.2 }));
      h.dur = h.clips.reduce((a, c) => a + c.dur, 0); h.bytes = clips.reduce((a, c) => a + (c ? c.data.length : 0), 0);
      await FS.put(P.au(id), { v: 1, clips }); await FS.put(P.hl(id), h);
      if (L && L.id === id) L.hlStale = 0;
      try { dispatchEvent(new CustomEvent('mixvid', { detail: { id } })); } catch (e) {}
      const u = h.usage || {}, usd = ((u.input_tokens || 0) * 3 + (u.output_tokens || 0) * 15) / 1e6;
      log('上課紀錄', '精華影片完成：' + fmtT(h.dur) + '，聲音 ' + Math.round(h.bytes / 1024) + ' KB，Sonnet 約 US$' + usd.toFixed(3));
      showCard('精華影片整理好了', '「' + (h.title || l.title || id) + '」' + fmtT(h.dur) + (ok < cl.filter(c => c.text).length ? '（有幾格配音失敗，會只顯示字幕）' : '') + '。之後在檔案管理的「上課影片」、或設定的「上課紀錄」都能重看。', [['現在看', () => { hideCard(); open(id, 'hl'); }], ['存成影片', () => exportMp4(id, 'hl')], ['稍後', hideCard]]);
    } catch (e) { log('上課紀錄', '整理精華失敗：' + (e.message || e)); showCard('精華影片沒有整理成功', (/[\u4e00-\u9fff]/.test(String(e.message || e)) ? String(e.message || e) : '這次沒整理好') + '。之後可以在設定的「上課紀錄」再按一次整理。', [['重試', () => { making.delete(id); make(id); }], ['關閉', hideCard]]); }
    finally { making.delete(id); } }
  const fmtT = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + pad(s % 60); };

  /* ---------- 上課紀錄頁：列表＋播放器 ---------- */
  const ICON = { dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', back: '<path d="M15 5l-7 7 7 7"/>', play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>', prev: '<path d="M6 5v14M19 5l-9 7 9 7z" fill="currentColor"/>', next: '<path d="M18 5v14M5 5l9 7-9 7z" fill="currentColor"/>', cc: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/>', del: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>' };
  const ib = (n, t) => '<button type="button" class="ib" data-a="' + n + '" title="' + t + '" aria-label="' + t + '"><svg viewBox="0 0 24 24">' + ICON[n] + '</svg></button>';
  let R = null, PL = null;
  function root() {
    if (R) return R; addCss(); R = document.createElement('div'); R.id = 'mxRec';
    R.innerHTML = '<div class="hd">' + ib('back', '返回') + '<b>上課紀錄</b><button type="button" class="mxX" data-a="x" title="關閉（Esc）" aria-label="關閉上課紀錄"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg><span>關閉</span></button></div><div class="cs"></div><div class="ls"></div>' +
      '<div class="pl"><div class="stg"></div><div class="sub"></div><div class="ctl">' + ib('prev', '上一格') + ib('play', '播放') + ib('next', '下一格') +
      '<div class="prog"><i></i><u></u></div><span class="tm">0:00 / 0:00</span>' + ib('cc', '字幕') + ib('dl', '存成影片') + '<div class="seg"><button type="button" data-v="hl">精華版</button><button type="button" data-v="raw">原版</button></div></div><div class="ch"></div></div>';
    document.body.appendChild(R);
    R.querySelector('[data-a=x]').onclick = () => close();
    R.querySelector('[data-a=back]').onclick = () => { if (PL) { stopPl(); showList(); } else close(); };
    R.querySelector('[data-a=play]').onclick = () => PL && (PL.playing ? pause() : resume());
    R.querySelector('[data-a=prev]').onclick = () => PL && seek(Math.max(0, PL.n - 1), true);
    R.querySelector('[data-a=next]').onclick = () => PL && PL.n + 1 < PL.clips.length && seek(PL.n + 1, true);
    R.querySelector('[data-a=cc]').onclick = () => { const off = LSG('mixa_rec_cc') === '0'; try { localStorage.setItem('mixa_rec_cc', off ? '1' : '0'); } catch (e) {} ccSync(); };
    R.querySelector('.prog').onclick = e => { if (!PL) return; const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * PL.total; let a = 0; for (let j = 0; j < PL.clips.length; j++) { if (a + PL.clips[j].dur > x) { seek(j, true); return; } a += PL.clips[j].dur; } };
    R.querySelectorAll('.seg button').forEach(b => b.onclick = () => { if (PL && b.dataset.v !== PL.mode && !b.disabled) openPl(PL.id, b.dataset.v); });
    addEventListener('resize', place); addEventListener('keydown', e => { if (!R || R.style.display !== 'flex') return; if (e.key === 'Escape') { e.preventDefault(); close(); return; } if (!PL) return; if (e.key === ' ') { e.preventDefault(); PL.playing ? pause() : resume(); } else if (e.key === 'ArrowRight') seek(Math.min(PL.clips.length - 1, PL.n + 1), true); else if (e.key === 'ArrowLeft') seek(Math.max(0, PL.n - 1), true); });
    addEventListener('message', onMsg);
    return R; }
  const ccSync = () => { if (!R) return; const on2 = LSG('mixa_rec_cc') !== '0'; R.querySelector('.sub').classList.toggle('off', !on2); R.querySelector('[data-a=cc]').classList.toggle('on', on2); };
  async function open(id, mode) { if (card && !exporting) hideCard(); quietMake = true; root(); theme(R); R.style.display = 'flex'; ccSync(); if (!/#lessons/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search + '#lessons'); } catch (e) {}
    await flushNow(); if (id) openPl(id, mode || 'hl'); else showList(); }
  function close() { stopPl(); if (R) R.style.display = 'none'; if (/#lessons/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  async function showList() {
    PL = null; R.querySelector('.pl').style.display = 'none'; csPaint(); const ls = R.querySelector('.ls'); ls.style.display = 'block'; R.querySelector('.hd b').textContent = '上課紀錄'; ls.textContent = '讀取中…';
    let ks = []; try { ks = (await FS.keys()).map(String); } catch (e) { ls.textContent = '讀不到上課紀錄：' + (e.message || e); return; }
    const ids = ks.filter(k => /^lessons\/[^/]+\.json$/.test(k) && !/\.hl\.json$/.test(k)).map(k => k.slice(8, -5)).sort().reverse();
    ls.innerHTML = ''; if (!ids.length) { ls.textContent = '還沒有上課紀錄。上一堂 MIX A 的課，畫面和老師講的話就會存在這裡。'; return; }
    for (const id of ids) { let l = null, h = null; try { l = await FS.get(P.les(id)); h = ks.includes(P.hl(id)) ? await FS.get(P.hl(id)) : null; } catch (e) {} if (!l) continue;
      const it = document.createElement('div'); it.className = 'it'; const b = document.createElement('b'); b.textContent = (h && h.title) || l.title || '（沒有標題）';
      const sm = document.createElement('small'); const d = new Date(l.start); sm.textContent = d.toLocaleString('zh-TW', { hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + (l.subj ? '・' + l.subj : '') + '・' + l.segs.length + ' 段、約 ' + mins(l) + ' 分鐘';
      it.append(b, sm); if (h && h.summary) { const s2 = document.createElement('small'); s2.textContent = h.summary; it.appendChild(s2); }
      const tg = document.createElement('div'); const t1 = document.createElement('span'); t1.className = 'tg'; t1.textContent = h ? '精華版 ' + fmtT(h.dur) : making.has(id) ? '精華整理中' : '還沒整理精華'; tg.appendChild(t1); it.appendChild(tg);
      const row = document.createElement('div'); row.className = 'row'; row.style.cssText = 'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap';
      const bt = (t, f, pri) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'mxBtn' + (pri ? ' pri' : ''); x.textContent = t; x.onclick = e => { e.stopPropagation(); f(x); }; row.appendChild(x); return x; };
      if (h) bt('看精華版', () => openPl(id, 'hl'), 1); bt('看原版', () => openPl(id, 'raw'), !h);
      if (!making.has(id)) bt(h ? '重新整理精華' : '整理成精華影片', x => { x.disabled = true; x.textContent = '整理中…'; make(id); });
      if (h) bt('存成影片', () => exportMp4(id, 'hl'));
      let arm = 0; bt('刪除', x => { if (Date.now() - arm > 4000) { arm = Date.now(); x.textContent = '再按一次確定刪除'; return; } Promise.all([FS.del(P.les(id)), FS.del(P.hl(id)), FS.del(P.au(id))]).then(() => { if (L && L.id === id) { L = null; refs = []; } showList(); }); });
      it.appendChild(row); it.onclick = () => openPl(id, h ? 'hl' : 'raw'); ls.appendChild(it); } }

  /* ---------- 同步列（Richard 12/20：上課紀錄本地一定有，雲端自己決定要不要；換裝置要看得到） ---------- */
  let csBusy = '';
  function csPaint() {
    const cs = R && R.querySelector('.cs'); if (!cs) return; const C = window.__mixCloud;
    cs.style.display = C && C.syncNow && !PL ? 'flex' : 'none'; if (!C || !C.syncNow) return;
    const linked = C.linked(), lo = C.lesOn(), st = C.state(), ls = C.lesState();
    const hm = t => new Date(t).toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' });
    let b = '', sm = '', btn = '';
    if (!linked) { b = '只存在這台裝置'; sm = '想在手機、電腦等別台裝置看，可以連接你自己的 Google 雲端硬碟（選用）'; btn = '連接雲端硬碟'; }
    else if (!lo) { b = '只存在這台裝置'; sm = '雲端同步已關，打開就會存一份到你的雲端硬碟'; }
    else { b = '這台裝置＋你的雲端硬碟'; btn = '立即同步';
      sm = csBusy || (ls && st.ok ? '已同步 ' + hm(ls.t) + (ls.got ? '，從別台抓到 ' + ls.got + ' 個檔案' : '') : st.ok === false && st.msg ? st.msg + '（按「立即同步」）' : '還沒同步過這台，按「立即同步」');
      if (LSG('mixa_cloud') === '0') sm += '（自動同步關著，只有按才會同步）'; }
    cs.innerHTML = '<div class="tx"><b></b><small></small></div>'; cs.querySelector('b').textContent = b; cs.querySelector('small').textContent = sm;
    if (linked) { const lb = document.createElement('label'); lb.innerHTML = '<input type="checkbox"><span>同步到雲端</span>'; const cb = lb.firstChild; cb.checked = lo;
      cb.onchange = () => { try { localStorage.setItem('mixa_cloud_les', cb.checked ? '1' : '0'); } catch (e) {} csPaint(); if (cb.checked) go(); }; cs.appendChild(lb); }
    if (btn) { const x = document.createElement('button'); x.type = 'button'; x.className = 'mxBtn' + (linked ? '' : ' pri'); x.textContent = csBusy ? '同步中…' : btn; x.disabled = !!csBusy; x.onclick = go; cs.appendChild(x); }
    function go() { if (csBusy) return; csBusy = '同步中…'; csPaint();
      C.syncNow().then(() => { csBusy = ''; showList(); }).catch(e => { csBusy = ''; csPaint(); const s2 = cs.querySelector('small'); if (s2) s2.textContent = (e && e.message) || '同步失敗'; }); }
  }
  addEventListener('mixles', e => { if (!R || R.style.display !== 'flex' || PL) return; if (e.detail && e.detail.got) showList(); else csPaint(); });

  /* 播放器：分鏡引擎（mixa/engine.html，跟上課同一個）用「跟著語音換格」模式，一格一段聲音；原版沒有聲音就照原本的時間 */
  let fr = null, ready = false, rid = 0; const pend = new Map(); let SW = 1280, SH = 800, ctx = null;
  function onMsg(e) { if (!fr || e.source !== fr.contentWindow) return; const m = e.data || {}; if (m.ev === 'ready') { ready = true; return; } if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error)) : p.res(m); } }
  const rpc = (cmd, spec) => new Promise((res, rej) => { const id = 'rec' + (++rid); pend.set(id, { res, rej }); fr.contentWindow.postMessage({ cmd, spec, id }, '*'); setTimeout(() => { if (pend.has(id)) { pend.delete(id); rej(new Error('畫面沒回應')); } }, 20000); });
  const post = m => { try { fr.contentWindow.postMessage(m, '*'); } catch (e) {} };
  /* 轉橫直（長寬比差很多）：重建畫面再接著放同一格，不然手機上整個畫面縮得很小 */
  let reT = 0;
  function place() { if (!fr || !R) return; const st = R.querySelector('.stg'), b = st.getBoundingClientRect(), k = Math.min(b.width / SW, b.height / SH);
    const ar = b.width / Math.max(1, b.height); if (PL && b.width > 50 && Math.abs(ar - SW / SH) / (SW / SH) > .25) { clearTimeout(reT); reT = setTimeout(remount, 300); } fr.style.transform = 'scale(' + k + ')'; fr.style.left = Math.round((b.width - SW * k) / 2) + 'px'; fr.style.top = Math.round((b.height - SH * k) / 2) + 'px'; }
  function mountFr() { const st = R.querySelector('.stg'); if (fr) return Promise.resolve(); const b = st.getBoundingClientRect(), k0 = Math.min(1, Math.max(.62, Math.min(b.width / 1280, b.height / 800)));
    SW = Math.round(Math.max(600, Math.min(2600, b.width / k0))); SH = Math.round(Math.max(420, Math.min(2000, b.height / k0))); const th = theme(R); ready = false;
    fr = document.createElement('iframe'); fr.title = '上課紀錄重播'; fr.setAttribute('tabindex', '-1'); fr.src = 'mixa/engine.html?nosub=1&w=' + SW + '&h=' + SH + (th.dark ? '&dk=1&lum=' + th.lum.toFixed(3) + '&bg=' + encodeURIComponent(th.bg) : '');
    fr.style.width = SW + 'px'; fr.style.height = SH + 'px'; st.style.background = th.bg; st.appendChild(fr); place();
    return new Promise(r => { const t0 = Date.now(); const f = () => ready || Date.now() - t0 > 15000 ? r() : setTimeout(f, 80); f(); }); }
  async function remount() { const P2 = PL; if (!P2 || P2.dead || !fr) return; const was = P2.playing; if (was) pause();
    fr.remove(); fr = null; await mountFr(); if (PL !== P2 || P2.dead) return; Object.entries(P2.l.kin || {}).forEach(([key, spec]) => post({ cmd: 'kin', key, spec }));
    P2.item = -1; const off = P2.off; await show(P2.n); P2.off = off; if (was) startClip(); }
  /* 看影片時老師先停、麥克風先不聽（影片的聲音會被當成學生說話）；關掉影片就恢復 */
  function vidOn(on) { if (!!window.__mixVid === on) return; window.__mixVid = on; const T = window.__triLive; if (!T) return;
    try { if (on) { if (T.playing && T.playing()) { T.interrupt('看影片'); T.vidCut = true; } } else { if (T.vidCut && window.__triHint) window.__triHint('說「繼續」接著上', 4000); T.vidCut = false; } } catch (e) {} }
  function stopPl() { vidOn(false); if (!PL) return; PL.dead = true; try { PL.src && PL.src.stop(); } catch (e) {} clearTimeout(PL.tm); cancelAnimationFrame(PL.raf); if (fr) { post({ cmd: 'stop', id: 'x' }); fr.remove(); fr = null; } PL = null; }
  /* 片段清單：精華版＝精華稿的每一格；原版＝原本每段的每一格（時間照原本換格的時間）。播放和存成影片共用 */
  function plan(l, h, au, mode) { let items, clips;
    if (mode === 'hl') { items = h.items.map(it => ({ seg: l.segs[it.seg], title: (l.segs[it.seg] || {}).title || '' })); clips = h.clips.map((c, j) => ({ i: c.i, k: c.k, text: c.text, dur: c.dur, a: au && au.clips ? au.clips[j] : null }));
      items.forEach((it, j) => { it.says = clips.filter(c => c.i === j).map(c => c.text); }); }
    else { items = l.segs.map(s => ({ seg: s, title: s.title || '', says: s.frames.map((f, k) => String((s.said && s.said[k]) || f.say || '')) })); clips = [];
      items.forEach((it, j) => it.says.forEach((t, k) => { const c = it.seg.cues || [], a = c[k], b = c[k + 1]; const est = Math.max(2.2, t.replace(/\s/g, '').length / 4.6 + .6); const d = a != null && b != null && b > a ? Math.min(60, (b - a) / 1000) : est; clips.push({ i: j, k, text: t, dur: d, a: null }); })); }
    items.forEach(it => { if (!it.seg) it.seg = { title: '', frames: it.says.map(t => ({ say: t || ' ', show: {} })) }; });
    return { items, clips }; }
  async function openPl(id, mode) { { const c = R && R.querySelector('.cs'); if (c) c.style.display = 'none'; }
    stopPl(); const ls = R.querySelector('.ls'); ls.style.display = 'none'; const pl = R.querySelector('.pl'); pl.style.display = 'flex'; R.classList.add('ldg'); R.querySelector('.sub').textContent = '讀取中…';
    let l = null, h = null, au = null; try { l = await FS.get(P.les(id)); h = await FS.get(P.hl(id)); if (h && mode === 'hl') au = await FS.get(P.au(id)); } catch (e) {}
    if (!l) { R.querySelector('.sub').textContent = '找不到這堂課'; return; } if (mode === 'hl' && !h) mode = 'raw';
    R.querySelectorAll('.seg button').forEach(b => { b.classList.toggle('on', b.dataset.v === mode); b.disabled = b.dataset.v === 'hl' && !h; });
    R.querySelector('.hd b').textContent = (mode === 'hl' ? '精華版：' : '原版：') + ((h && h.title) || l.title || id);
    const pn = plan(l, h, au, mode), items = pn.items, clips = pn.clips;
    const total = clips.reduce((a, c) => a + c.dur, 0);
    vidOn(true); PL = { id, mode, l, items, clips, total, n: 0, playing: false, item: -1, kf: -1, off: 0, t0: 0, buf: new Map(), dead: false };
    R.querySelector('[data-a=dl]').onclick = () => { pause(); exportMp4(id, mode); };
    const prog = R.querySelector('.prog'); prog.querySelectorAll('s').forEach(x => x.remove()); let acc = 0;
    clips.forEach((c, j) => { if (c.k === 0 && j > 0) { const s = document.createElement('s'); s.style.left = (acc / total * 100) + '%'; prog.appendChild(s); } acc += c.dur; });
    const ch = R.querySelector('.ch'); ch.innerHTML = ''; items.forEach((it, j) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = (j + 1) + '. ' + (it.title || '第 ' + (j + 1) + ' 段'); b.onclick = () => { const n = clips.findIndex(c => c.i === j); if (n >= 0) seek(n, true); }; ch.appendChild(b); });
    await mountFr(); if (!PL || PL.id !== id) return;
    if (!ctx) try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    Object.entries(l.kin || {}).forEach(([key, spec]) => post({ cmd: 'kin', key, spec }));
    const P2 = PL; await seek(0, false); if (PL !== P2 || P2.dead) return; tick(); startClip(); }
  const specOf = it => ({ title: it.seg.title || '', frames: it.seg.frames.map((f, k) => Object.assign({}, f, { say: it.says[k] || ' ' })), cue: true });
  async function show(n) { const P2 = PL, c = P2.clips[n]; if (c.i !== P2.item || c.k < P2.kf) { P2.item = c.i; P2.kf = 0; await rpc('play', specOf(P2.items[c.i])).catch(e => log('上課紀錄', '重播畫面失敗：' + e.message)); if (P2.dead) return; }
    if (c.k !== P2.kf) { post({ cmd: 'goto', fi: c.k }); P2.kf = c.k; }
    R.querySelector('.sub').textContent = c.text; R.classList.remove('ldg');
    R.querySelectorAll('.ch button').forEach((b, j) => b.classList.toggle('on', j === c.i)); }
  async function buffer(n) { const P2 = PL, c = P2 && P2.clips[n]; if (!c || !c.a || !ctx) return null; if (!P2.buf.has(n)) P2.buf.set(n, decode(c.a, ctx).catch(() => null)); return P2.buf.get(n); }
  /* 跳到第 n 格：keep＝原本在播就接著播 */
  async function seek(n, keep) { const P2 = PL; if (!P2) return; const was = P2.playing; try { P2.src && (P2.src.onended = null, P2.src.stop()); } catch (e) {} P2.src = null; clearTimeout(P2.tm); P2.n = n; P2.off = 0;
    await show(n); if (P2.dead || P2.n !== n) return; if (keep && was) startClip(); else P2.playing = false; btn(); }
  async function startClip() { const P2 = PL; if (!P2 || P2.dead) return; const n = P2.n, c = P2.clips[n]; P2.playing = true; btn();
    if (ctx && ctx.state === 'suspended') { try { await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
      if (P2.dead || P2.n !== n || !P2.playing) return; if (ctx.state === 'suspended') { P2.playing = false; btn(); return; } }   /* 瀏覽器還不准出聲 → 停在播放鍵，等他按 */
    const b = await buffer(n); buffer(n + 1); if (P2.dead || P2.n !== n || !P2.playing) return;
    const done = () => { if (P2.dead || P2.n !== n || !P2.playing) return; if (n + 1 < P2.clips.length) { P2.n = n + 1; P2.off = 0; show(n + 1).then(() => startClip()); } else { P2.playing = false; P2.off = 0; btn(); } };
    P2.t0 = performance.now() - P2.off * 1000;
    if (b) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.onended = done; s.start(0, Math.min(P2.off, Math.max(0, b.duration - .05))); P2.src = s; }
    else P2.tm = setTimeout(done, Math.max(0, (c.dur - P2.off) * 1000));
    post({ cmd: 'goto', fi: c.k }); }
  function pause() { const P2 = PL; if (!P2 || !P2.playing) return; P2.off = (performance.now() - P2.t0) / 1000; P2.playing = false; try { P2.src && (P2.src.onended = null, P2.src.stop()); } catch (e) {} P2.src = null; clearTimeout(P2.tm); post({ cmd: 'stop', id: 'x' }); btn(); }
  function resume() { const P2 = PL; if (!P2 || P2.playing) return; if (P2.n >= P2.clips.length - 1 && P2.off >= P2.clips[P2.n].dur - .1) { seek(0, false).then(startClip); return; } startClip(); }
  function btn() { if (!R || !PL) return; const b = R.querySelector('[data-a=play]'); b.querySelector('svg').innerHTML = PL.playing ? ICON.pause : ICON.play; b.title = b.ariaLabel = PL.playing ? '暫停' : '播放'; }
  function tick() { const P2 = PL; if (!P2 || P2.dead) return; let t = 0; for (let j = 0; j < P2.n; j++) t += P2.clips[j].dur; t += P2.playing ? Math.min(P2.clips[P2.n].dur, (performance.now() - P2.t0) / 1000) : P2.off;
    R.querySelector('.prog u').style.width = (P2.total ? Math.min(100, t / P2.total * 100) : 0) + '%'; R.querySelector('.tm').textContent = fmtT(t) + ' / ' + fmtT(P2.total); P2.raf = requestAnimationFrame(tick); }

  /* ---------- 存成影片（MP4 下載到裝置） ----------
     不錄螢幕：另開一個看不見的分鏡畫面，自己一步一步推時間（跟上課同一個引擎，SB.advance），每一步拍一張（html-to-image），
     WebCodecs 壓成 H.264，聲音用精華版的配音（AAC，不支援就 Opus），mp4-muxer 封裝成 MP4。比即時播快、不用授權錄螢幕，手機平板也能用。 */
  const MUX = '@@MP4MUX@@', VW = 1280, VH = 720, FPS = 12;
  let exporting = false;
  const loadMux = () => window.Mp4Muxer ? Promise.resolve() : new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = MUX; sc.onload = () => ok(); sc.onerror = () => no(new Error('載入影片封裝程式失敗')); document.head.appendChild(sc); });
  async function pickCfg() {
    for (const codec of ['avc1.4d0028', 'avc1.42001f', 'avc1.640028']) { const c = { codec, width: VW, height: VH, bitrate: 1200000, framerate: FPS }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) {} }
    return null; }
  async function pickAud(sr) {
    for (const [codec, mux] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: sr, numberOfChannels: 1, bitrate: 64000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) return { c, mux }; } catch (e) {} }
    return null; }
  async function exportMp4(id, mode) {
    if (exporting) return; if (!window.VideoEncoder || !window.AudioEncoder) { showCard('這個瀏覽器不能存影片', '請用電腦或平板的 Chrome 開網頁版再試一次。', [['關閉', hideCard]]); return; }
    exporting = true; let cancel = false, fr2 = null;
    const prog = (t, x) => showCard('存成影片中', t, [['取消', () => { cancel = true; }]], x);
    try {
      prog('準備中…', 0);
      const l = await FS.get(P.les(id)), h = await FS.get(P.hl(id)), au = h && mode !== 'raw' ? await FS.get(P.au(id)) : null; if (!l) throw new Error('找不到這堂課');
      const md = h && mode !== 'raw' ? 'hl' : 'raw', pn = plan(l, h, au, md);
      await loadMux(); const vc = await pickCfg(); if (!vc) throw new Error('這台裝置不能壓 H.264 影片');
      /* 聲音：每格的配音接成一條（48 kHz）；沒有聲音的格補靜音。每格的長度以聲音為準 */
      const SRA = 48000, actx = new OfflineAudioContext(1, 1, SRA), bufs = [];
      for (let j = 0; j < pn.clips.length; j++) { const c = pn.clips[j]; let b = null; try { b = c.a ? await decode(c.a, actx) : null; } catch (e) {} bufs.push(b); if (b) c.dur = Math.max(.3, b.duration); }
      const nS = pn.clips.reduce((a, c) => a + Math.round(c.dur * FPS), 0), total = Math.round(pn.clips.reduce((a, c) => a + Math.round(c.dur * FPS) / FPS, 0) * SRA);
      const pcm = new Float32Array(total); let o = 0;
      pn.clips.forEach((c, j) => { const n = Math.round(Math.round(c.dur * FPS) / FPS * SRA), b = bufs[j]; if (b) { const d = b.getChannelData(0), k = b.sampleRate / SRA; for (let i = 0; i < n && o + i < total; i++) { const x = i * k, i0 = Math.floor(x); if (i0 + 1 < d.length) pcm[o + i] = d[i0] + (d[i0 + 1] - d[i0]) * (x - i0); else if (i0 < d.length) pcm[o + i] = d[i0]; } } o += n; });
      const ac = await pickAud(SRA);
      const M = window.Mp4Muxer, target = new M.ArrayBufferTarget();
      const mux = new M.Muxer({ target, video: { codec: 'avc', width: VW, height: VH, frameRate: FPS }, ...(ac ? { audio: { codec: ac.mux, numberOfChannels: 1, sampleRate: SRA } } : {}), fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
      let err = null; const ve = new VideoEncoder({ output: (ch, meta) => mux.addVideoChunk(ch, meta), error: e => { err = e; } }); ve.configure(vc);
      if (ac) { const ae = new AudioEncoder({ output: (ch, meta) => mux.addAudioChunk(ch, meta), error: e => { err = e; } }); ae.configure(ac.c);
        for (let i = 0; i < total; i += SRA) { const n = Math.min(SRA, total - i); ae.encode(new AudioData({ format: 'f32', sampleRate: SRA, numberOfFrames: n, numberOfChannels: 1, timestamp: Math.round(i / SRA * 1e6), data: pcm.subarray(i, i + n) })); }
        await ae.flush(); ae.close(); }
      /* 看不見的分鏡畫面（固定 1280×720） */
      const th = theme(); fr2 = document.createElement('iframe'); fr2.setAttribute('aria-hidden', 'true'); fr2.tabIndex = -1;
      fr2.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + VW + 'px;height:' + VH + 'px;border:0;pointer-events:none';
      fr2.src = 'mixa/engine.html?nosub=1&w=' + VW + '&h=' + VH + (th.dark ? '&dk=1&lum=' + th.lum.toFixed(3) + '&bg=' + encodeURIComponent(th.bg) : ''); document.body.appendChild(fr2);
      await new Promise((ok, no) => { const t0 = Date.now(); const f = () => { try { if (fr2.contentWindow.__sbReady && fr2.contentWindow.htmlToImage) return ok(); } catch (e) {} if (Date.now() - t0 > 20000) no(new Error('畫面載入逾時')); else setTimeout(f, 100); }; f(); });
      const W2 = fr2.contentWindow, SB = W2.SB, stg = W2.document.getElementById('stage'), HI = W2.htmlToImage;
      Object.entries(l.kin || {}).forEach(([key, spec]) => W2.postMessage({ cmd: 'kin', key, spec }, '*'));
      await new Promise(r2 => setTimeout(r2, 300));
      let fcss = ''; try { fcss = await HI.getFontEmbedCSS(stg); } catch (e) {}
      /* 深色：舞台整個用反相濾鏡，底色交給它會被反成淺灰（標題也看不見），所以深色的底只由下面的 fillRect 鋪 */
      const cv = document.createElement('canvas'); cv.width = VW; cv.height = VH; const g = cv.getContext('2d');
      let fi = 0, cur = -1; const t0 = performance.now();
      for (const c of pn.clips) {
        if (c.i !== cur) { cur = c.i; const it = pn.items[c.i]; SB.cueT = []; await SB.load({ title: it.seg.title || '', frames: it.seg.frames.map((f, k) => Object.assign({}, f, { say: it.says[k] || ' ' })), cue: true }); }
        if (c.k > 0) SB.cue(c.k);
        const n = Math.round(c.dur * FPS);
        for (let q = 0; q < n; q++) {
          if (cancel) throw new Error('已取消'); if (err) throw err;
          SB.advance(1 / FPS);
          try { (SB.kin || new Map()).forEach(e => { if (!e.p) return; try { if (e.p.playing) e.p.pause(); e._t = (e._t || 0) + 1 / FPS; e.p.seek(e._t); } catch (x) {} }); } catch (x) {}
          let im = null; try { im = await HI.toCanvas(stg, { width: VW, height: VH, pixelRatio: 1, backgroundColor: th.dark ? undefined : th.bg || '#fff', fontEmbedCSS: fcss || undefined, skipFonts: !fcss }); } catch (x) { im = null; }
          if (im) { g.fillStyle = th.bg || '#fff'; g.fillRect(0, 0, VW, VH); g.drawImage(im, 0, 0, VW, VH); }
          const vf = new VideoFrame(cv, { timestamp: Math.round(fi * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(vf, { keyFrame: fi % (FPS * 3) === 0 }); vf.close(); fi++;
          while (ve.encodeQueueSize > 6) await new Promise(r2 => setTimeout(r2, 5));
          if (fi % 6 === 0) { const el = (performance.now() - t0) / 1000, left = el / fi * (nS - fi); prog('第 ' + fmtT(fi / FPS) + '／' + fmtT(nS / FPS) + '，大約還要 ' + fmtT(left) + '。可以先做別的事，這頁不要關。', fi / nS); await new Promise(r2 => setTimeout(r2, 0)); } } }
      await ve.flush(); ve.close(); if (err) throw err; mux.finalize();
      const blob = new Blob([target.buffer], { type: 'video/mp4' }), url = URL.createObjectURL(blob);
      const name = String((h && h.title) || l.title || id).replace(/[\\/:*?"<>|]/g, '').slice(0, 40) + (md === 'hl' ? '（精華）' : '') + '.mp4';
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 120000);
      log('上課紀錄', '存成影片：' + name + ' ' + Math.round(blob.size / 1024) + ' KB');
      showCard('影片存好了', '「' + name + '」已下載到這台裝置（' + (blob.size / 1048576).toFixed(1) + ' MB）。沒看到的話，到瀏覽器的下載清單找。', [['關閉', hideCard]]);
    } catch (e) { log('上課紀錄', '存成影片失敗：' + (e.message || e)); showCard(cancel ? '已取消存影片' : '影片沒有存成功', cancel ? '' : String(e.message || e), [['關閉', hideCard]]); }
    finally { exporting = false; if (fr2) fr2.remove(); } }

  /* ---------- 設定頁：開關＋打開上課紀錄 ---------- */
  function inject() {
    if (!document.body) return; addCss();
    ['settings', 'shSet'].forEach(id => { const host = document.getElementById(id); if (!host || host.querySelector('.mxRecBlk')) return;
      const d = document.createElement('div'); d.className = 'mxRecBlk';
      d.innerHTML = '<b>上課紀錄</b><small>每堂課的畫面和老師講的話會存在這台裝置；連了 Google 雲端硬碟就會同步一份，換裝置也看得到（選用，可在上課紀錄頁關掉）。下課時可以整理成精華影片（用你的聲音重新配音），之後重播、跳格、看字幕。</small><label><input type="checkbox"><span>記錄上課</span></label><button type="button">打開上課紀錄</button>';
      const cb = d.querySelector('input'); cb.checked = on(); cb.onchange = () => { try { localStorage.setItem('mixa_rec', cb.checked ? '1' : '0'); } catch (e) {} };
      d.querySelector('button').onclick = () => open();
      const after = host.querySelector('.mxLpBlk') || host.querySelector('.mxTeachBlk') || host.querySelector(id === 'settings' ? 'h2' : 'h3'); after ? after.insertAdjacentElement('afterend', d) : host.prepend(d); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject); else inject();
  setInterval(inject, 1500);
  const hash = () => { if (/#lessons/.test(location.hash) && (!R || R.style.display !== 'flex')) open(); };
  addEventListener('hashchange', hash); setTimeout(hash, 600);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });

  /* ---------- 上課中自己決定：右上「做成影片」（12/20 晚 Richard）----------
     根因：以前只靠「下課」判斷（學生說下課、老師 end_lesson、或結束語音且內容夠長）才問，常判斷錯：
     有時只是隨便開來看看，過兩分鐘才想把現在的內容變成課程。現在由他自己按：深度模式左邊一顆「做成影片」，
     按下就把這次上課（到目前為止）整理成精華影片，不看長度門檻；做好的影片在檔案管理「上課影片」裡看。 */
  async function latest() { let ks = []; try { ks = (await FS.keys()).map(String); } catch (e) { return null; }
    const ids = ks.filter(k => /^lessons\/[^/]+\.json$/.test(k) && !/\.hl\.json$/.test(k)).map(k => k.slice(8, -5)).sort().reverse();
    for (const id of ids) { try { const l = await FS.get(P.les(id)); if (l && l.segs && l.segs.length) return l; } catch (e) {} } return null; }
  async function now() {
    if (!on()) { showCard('上課紀錄關著', '設定裡「上課紀錄」打開「記錄上課」，之後上的課才能做成影片。', [['關閉', hideCard]]); return; }
    if (L) snap();
    if (L && L.segs.length) {
      if (making.has(L.id)) { showCard('正在整理這堂課', '整理好會在這裡通知你，也會出現在檔案管理的「上課影片」。', [['好', hideCard]]); return; }
      const l = L; l.asked = 2; l.hlStale = 0; l.askN = l.segs.length; await flushNow(); log('上課紀錄', '學生按「做成影片」：' + l.segs.length + ' 段'); make(l.id); return; }
    const p = await latest();
    if (!p) { showCard('這次還沒有內容', '老師講過、畫過東西之後，再按一次就能把這次上課做成影片。', [['好', hideCard]]); return; }
    const d = new Date(p.start);
    showCard('這次還沒有新內容', '要把上一堂「' + (p.title || p.subj || '上課') + '」（' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '）做成影片嗎？',
      [['做成影片', () => make(p.id)], ['取消', hideCard]]);
  }
  /* 給檔案管理「上課影片」：每堂課的摘要（不含分鏡內容） */
  async function list() { let ks = []; try { ks = (await FS.keys()).map(String); } catch (e) { return []; }
    const ids = ks.filter(k => /^lessons\/[^/]+\.json$/.test(k) && !/\.hl\.json$/.test(k)).map(k => k.slice(8, -5)).sort().reverse(), out = [];
    for (const id of ids) { let l = null, h = null; try { l = await FS.get(P.les(id)); h = ks.includes(P.hl(id)) ? await FS.get(P.hl(id)) : null; } catch (e) {} if (!l || !l.segs || !l.segs.length) continue;
      out.push({ id, title: (h && h.title) || l.title || '', subj: l.subj || '', start: l.start, segs: l.segs.length, mins: mins(l), hl: h ? { dur: h.dur || 0, summary: h.summary || '' } : null, making: making.has(id) }); }
    return out; }
  const VBTN = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5.5" width="13" height="13" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/></svg><span>做成影片</span>';
  let vb = null;
  function vbtn() {
    if (!on() || !document.body) { if (vb) vb.style.display = 'none'; return; }
    const dp = document.getElementById('v15depth'); const r = dp && dp.getClientRects().length ? dp.getBoundingClientRect() : null;
    if (!r || !r.width || getComputedStyle(dp).visibility === 'hidden') { if (vb) vb.style.display = 'none'; return; }
    if (!vb) { vb = document.createElement('button'); vb.id = 'mxVidBtn'; vb.type = 'button'; vb.setAttribute('aria-label', '把這次上課做成影片'); vb.title = '把這次上課內容整理成精華影片（用你的聲音重新配音，約 NT$1–3）';
      vb.innerHTML = VBTN; vb.addEventListener('pointerdown', e => e.stopPropagation()); vb.onclick = e => { e.stopPropagation(); now(); }; document.body.appendChild(vb);
      const s = document.createElement('style'); s.textContent =
        '#mxVidBtn{position:fixed;z-index:8;height:36px;padding:0 12px 0 11px;border-radius:18px;border:1px solid var(--line,rgba(127,127,127,.35));background:var(--pane,#fff);color:var(--ink,#111);font:500 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;display:flex;align-items:center;gap:7px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.08);transition:color .25s,border-color .25s,background .25s,scale .08s;-webkit-tap-highlight-color:transparent;white-space:nowrap}' +
        '#mxVidBtn svg{flex:none;opacity:.8}#mxVidBtn:active{scale:.96}#mxVidBtn.busy{border-color:var(--ink,#111)}#mxVidBtn.busy svg{animation:mxVb 1.2s ease-in-out infinite}@keyframes mxVb{50%{opacity:.25}}' +
        '#mxVidBtn.uxHov{border-color:color-mix(in srgb,var(--ink,#111) 45%,var(--line,#ccc))}' +
        '#mxVidBtn.ico{width:36px;padding:0;justify-content:center;border-radius:50%}#mxVidBtn.ico span{display:none}' +
        '@media (prefers-reduced-motion:reduce){#mxVidBtn.busy svg{animation:none}}';
      document.head.appendChild(s); }
    vb.style.display = 'flex';
    const busy = !!(L && making.has(L.id)); vb.classList.toggle('busy', busy); const sp = vb.querySelector('span'), sw = busy ? '整理中' : '做成影片'; if (sp && sp.textContent !== sw) sp.textContent = sw;
    vb.classList.toggle('ico', r.width < 60);   /* 手機：深度模式是圓鈕，這顆也只留圖示 */
    const h = vb.offsetHeight || 36, top = Math.round(r.top + (r.height - h) / 2) + 'px';
    /* 深度模式靠右（電腦／平板）→ 放它左邊；手機深度模式被移到左上 → 放它右邊 */
    if (r.left > innerWidth / 2) { vb.style.left = 'auto'; vb.style.right = Math.round(innerWidth - r.left + 8) + 'px'; }
    else { vb.style.right = 'auto'; vb.style.left = Math.round(r.right + 8) + 'px'; }
    vb.style.top = top;
  }
  setInterval(vbtn, 500); addEventListener('resize', () => setTimeout(vbtn, 80));

  window.__mixLesson = { seg, kin, turn, end, tools, own, call, offer, make, open, close, flush: flushNow, cur: () => L, fs: FS, _script: script, _encode: encode, _decode: decode, exportMp4, now, list };
})();
