
/* 左側課程標籤：下次點同一個標籤就接著上次上（Richard 12/20 要的）。
   根因（不是老師忘記，是程式從來沒告訴老師）：
   1. App 一打開，目前標籤 cur 一律是空的（只存不讀），V15.subj 也空著 → 老師不知道現在是哪個標籤；
      學習檔案（learner.js）、上課紀錄（lessons.js）、學科元件包都用 V15.subj 當科目 → 國文課讀不到國文的檔案，還會被猜成物理元件包。
   2. 點左側標籤：沒在上課時只換畫板，什麼都沒告訴老師；上課中只送一句「請用 topic 切過去、說上次學到哪」，
      但 topic 工具在 1.5 引擎回老師的是 'ok'，App 準備好的「上次的進度」被丟掉 → 老師根本不知道上次教了什麼。
   做法（一個地方負責「這個標籤上到哪」，壓縮過但一直留著）：
   - 每個標籤（用名稱當鍵）存一份接續資料：教過的主題（舊→新，最多 24 條）、最後幾回合的師生對話（每句截短）、最後一次上課的時間。
     存在 localStorage mixa_resume（很小，不用 AI）。較長期、壓縮過的內容由學習檔案的「科目檔案」負責（Haiku 每 6 回合整理一次），兩份都用同一個科目名稱。
   - 老師的系統提示詞多一段「目前標籤＋上次上到哪」（block()）：標籤名、上次上課時間、教過的主題、章節地圖、最後講到的地方、上次上課紀錄（lessons/）的段落；
     一個標籤拍一張快照（換標籤或下課才換），不會每回合打壞提示快取。
   - 換標籤時（學生點、或老師／程式呼叫 topic），topic 工具的回覆直接帶這一段給老師（ctx()）。
   - 雲端：跟著學習檔案同步（每個標籤的進度＋左側標籤清單），換裝置點同一個標籤也接得上。
   localStorage mixa_resume_off=1 整個關掉。 */
(() => {
  'use strict';
  if (window.__mixResume) return;
  const KEY = 'mixa_resume', TOP_MAX = 24, LAST_MAX = 4;
  const off = () => { try { return localStorage.getItem('mixa_resume_off') === '1'; } catch (e) { return false; } };
  let D = {};
  try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); if (j && typeof j === 'object') D = j; } catch (e) {}
  /* 雲端同步（Richard 12/20：裝置和雲端都有，雲端自己決定要不要）：跟著學習檔案那份 JSON 一起同步（learner exportData／mergeData），
     不另開檔案；有連雲端（自己的空間或 Google 雲端硬碟）就會同步，沒連就只存這台。 */
  const strs = a => Array.isArray(a) && a.length >= 1 && a.length <= 8 && a.every(x => typeof x === 'string' && x.length <= 60);
  const olOk = o => !!o && typeof o === 'object' && (strs(o.secs) || (Array.isArray(o.plans) && o.plans.length > 0 && o.plans.length <= 4 && o.plans.every(p => p && typeof p.name === 'string' && strs(p.secs))));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} try { window.__mixCloud && window.__mixCloud.dirty(); } catch (e) {} try { window.__mixDrive && window.__mixDrive.dirty(); } catch (e) {} };
  /* 刪掉的標籤（名稱 → 刪除時間）：別台同步過來時不再補回來。存在 D 的保留鍵 '\u0000gone' */
  const G0 = '\u0000gone'; const goneMap = () => (D[G0] = D[G0] && typeof D[G0] === 'object' ? D[G0] : {});
  const tabs = () => Object.keys(D).filter(k => k !== G0);
  function gone(n) { n = String(n || ''); if (!n) return; goneMap()[n] = Date.now(); delete D[n]; save(); const m = mats(); if (m[n]) { delete m[n]; matPut(m); } }
  function exportR() { let cats = []; try { cats = ((window.__qcats && window.__qcats()) || []).map(c => ({ name: String(c.name || ''), glyph: String(c.glyph || '') })).filter(c => c.name); } catch (e) {}
    return { v: 1, tabs: Object.fromEntries(tabs().map(k => [k, D[k]])), gone: goneMap(), cats }; }
  function mergeR(R) { if (!R || R.v !== 1) return false; let ch = false; const gm = goneMap();
    Object.entries(R.gone || {}).forEach(([n, t]) => { if (+t > (gm[n] || 0)) { gm[n] = +t; ch = true; if (D[n] && (D[n].t || 0) <= +t) delete D[n]; } });
    Object.entries(R.tabs || {}).forEach(([n, r]) => { if (!r || typeof r !== 'object' || n === G0) return; if ((gm[n] || 0) >= (r.t || 0)) return; const l = D[n];
      if (!l || (r.t || 0) > (l.t || 0)) { D[n] = { t: +r.t || 0, top: Array.isArray(r.top) ? r.top.slice(-TOP_MAX).map(String) : [], last: Array.isArray(r.last) ? r.last.slice(-LAST_MAX) : [] }; if (olOk(r.ol)) D[n].ol = r.ol; ch = true; } });
    /* 這台沒有的標籤：補進左側（換裝置點同一個標籤就能接著上） */
    try { (R.cats || []).forEach(c => { const n = String(c && c.name || '').trim(); if (!n) return; const rt = ((R.tabs || {})[n] || {}).t || 0; if (gm[n] && rt <= gm[n]) return; window.__qaddCat && window.__qaddCat(n, String(c.glyph || '')); }); } catch (e) {}
    if (ch) { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} thaw(); }
    return ch; }
  const log = (a, b) => { try { const B = window.__mixBr; B && B.log ? B.log(a, b) : console.log('[' + a + ']', b); } catch (e) {} };
  const tab = () => { try { return (window.__qcur && window.__qcur()) || null; } catch (e) { return null; } };
  /* 12/20 晚 Richard：打開 App 自動停在上次的標籤（資料結構），他說「教我竹枝詞」，老師卻一直跳回中序走訪。
     根因：上次的標籤一打開就被當成「這堂課的科目」：V15.subj 被設好（App 擋換科目的規則把他新說的主題擋掉）、提示詞說「沒明確說要換就不要換」、
     上次進度塞給老師和分鏡老師、判斷科目的 Haiku 也被告知目前是資料結構 → 新的話被舊進度蓋過。
     現在：上次的標籤只是「停在那裡」，不算這堂課的科目；只有學生點標籤（或說要學的東西剛好就是這個標籤）、或明說「接著上次」，才帶入舊進度。 */
  let armed = false, sbN = 0;
  const RESUME_RE = /接著上次|接續上次|繼續上次|上次(上|教|學|講)到|接著上課|繼續上課|上次的(內容|進度|課)|從上次/;
  /* 重開 App 後第一句只說「繼續」「接著教」「我回來了」：也是要接上次（掛斷時老師就是請他這樣做）。上課中途的「繼續」不算，照平常往下教 */
  const BARE_RE = /^(老師|好|嗯|那|我|我們|可以|請|來)*(繼續|接著|往下|回來了)(上課|上|教|講|學|下去)*(吧|了|囉|啊|好嗎|嗎)?$/;
  /* 他說要從頭、從零、打地基：以前上過的都不算教過（12/26 Richard：說了從打地基開始，老師還是接著上次的教，連 i 都沒介紹。
     根因：進度照樣寫著「教過的不要重教，從上次停下的地方接著教」）。「這題從頭算」「從頭到尾」「不用從頭」不算 */
  const FRESH_RE = /(從頭|重頭|從零|重新)(再)?(開始)?(教|學|上課|講起|來過|帶我)|(從頭|從零|重新)(再)?(開始|來)|打(好|穩)?(地基|基礎|根基|底子)|從(最)?(地基|基礎|基本|底層)(的)?(地方|部分|觀念|概念|東西|內容)?(開始|教|學|講|帶|慢慢|$)/, NOFRESH_RE = /(不要|不用|不必|別|不想|不是)(再)?(又)?(從頭|重頭|從零|重新|打地基|打基礎|從基礎|從最)|從頭到尾|[這那]一?(題|段|步|節|部分|個)|第.{1,3}[題步節段]|(從頭|重新)(再)?(推|算|證|畫|解)/;
  const fresh = t => { t = String(t || '').replace(/[\s，。！？,.!?、]/g, ''); return !!t && t.length <= 60 && FRESH_RE.test(t) && !NOFRESH_RE.test(t); };
  let anew = false; const isNew = () => { const t = stuX(); if (fresh(t)) anew = true; else if (RESUME_RE.test(t)) anew = false; return anew; };
  let nTurn = 0, asked = false;   /* asked＝他自己點標籤或說要接著上；只是剛好講到同一科不算，不把舊大綱塞回來 */
  const bare = t => BARE_RE.test(String(t || '').replace(/[\s，。！？,.!?、]/g, ''));
  let hear = ''; const stuX = () => { if (hear) return hear; try { return String(((window.__v15 || {}).stu || {}).x || ''); } catch (e) { return ''; } };
  const isArmed = () => { if (!armed && tab() && (RESUME_RE.test(stuX()) || (!nTurn && bare(stuX())))) { armed = asked = true; sbN = 0; } return armed; };
  const name = () => { const c = tab(); if (c && c.name && isArmed()) return String(c.name); try { return String((window.__v15 || {}).subj || '').trim(); } catch (e) { return ''; } };
  const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
  const txt = c => (Array.isArray(c) ? c : [{ type: 'text', text: String(c || '') }]).filter(b => b && b.type === 'text').map(b => b.text).join(' ').replace(/\s+/g, ' ').trim();
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); if (m < 2) return '剛剛'; if (m < 60) return m + ' 分鐘前'; const h = Math.round(m / 60); if (h < 36) return '約 ' + h + ' 小時前'; return '約 ' + Math.round(h / 24) + ' 天前'; };
  const when = t => { try { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + '（' + ago(t) + '）'; } catch (e) { return ''; } };
  const slot = n => { const r = D[n] = D[n] || { t: 0, top: [], last: [] }; try { delete goneMap()[n]; } catch (e) {} return r; };

  /* ---------- 上課時記錄（bridge 呼叫） ---------- */
  let shows = [];
  function addTopic(n, s) { s = clip(s, 40); if (!s) return; const r = slot(n); const i = r.top.indexOf(s); if (i >= 0) r.top.splice(i, 1); r.top.push(s); while (r.top.length > TOP_MAX) r.top.shift(); }
  function show(input) { if (off() || !input) return; const q = String(input.request || input.req || '').trim(); if (q) shows.push(q); }
  /* 插話時：排在後面、學生根本沒聽到的段落，不算教過（不然下次接續會跳過它） */
  function unheard(qs) { try { const n = name(), r = n && D[n]; (qs || []).forEach(q => { q = String(q || '').trim(); if (!q) return; shows = shows.filter(x => x !== q); if (!r) return; const s = clip(q.split(/[，。；;,:：\n]/)[0], 40), i = r.top.indexOf(s); if (i >= 0) r.top.splice(i, 1); }); if (r) save(); } catch (e) {} }
  function turn(T, hist) {
    if (off() || !T) return; if (T.why === '沒有動靜') return;   /* 自動掛斷的道別不算上課內容 */
    nTurn++; const old = clickT && T.id < clickT, n = old ? prevN : name(); if (!n) { shows = []; return; }
    let u = '';
    if (/學生|打字/.test(T.why || '')) for (let i = hist.length - 1; i >= 0; i--) { const m = hist[i]; if (m.role !== 'user') continue; const t = txt(m.content); if (t && !/^（系統/.test(t)) { u = t; break; } }
    if (old && /^（我點了左側/.test(u)) u = '';
    const a = String(T.spoken || '').replace(/\s+/g, ' ').trim(), d = shows.splice(0);
    if (!u && !a && !d.length) return;
    snapOf(n); const r = slot(n); r.t = Date.now();
    try { const V = window.__v15 || {}, tp = String(V.tpName || ''); if (tp && !old) addTopic(n, tp.replace(new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[：:]?'), '') || tp); } catch (e) {}
    d.forEach(q => addTopic(n, q.split(/[，。；;,:：\n]/)[0]));
    r.last.push({ t: Date.now(), u: clip(u, 160), a: clip(a.slice(-500), 260), i: T.id || 0, d: d.length ? clip(d[d.length - 1], 90) : '' });
    while (r.last.length > LAST_MAX) r.last.shift();
    /* 大綱和教到第幾節也要記：以前只放在記憶體，關掉重開就沒了，說「繼續」又被問一次要走哪條路線 */
    if (!old) keepOl(n, r);   /* 換標籤前那一回合：大綱在點的當下已經替舊標籤存好 */
    else save();
  }
  /* 講完才被插話、掛斷：剛記下的那一回合，老師說的改成學生真的聽到的 */
  function cut(heard, id, w) { const old = clickT && id < clickT, n = old ? prevN : name(), r = n && D[n]; if (!r || !heardAt(r, id, heard, w || '他就插話了')) return; if (old) save(); else keepOl(n, r); }
  /* 編號 id 的那一回合只聽到 heard；排在它後面、還沒念到的回合整段拿掉 */
  function heardAt(r, id, heard, w) { const L = r.last || [], k = L.findIndex(x => x.i === id), x = k < 0 ? L[L.length - 1] : L[k]; if (!x || !x.a || (k < 0 && Date.now() - x.t > 120000)) return false;
    const h = String(heard || '').replace(/\s+/g, ' ').trim(); x.a = (h ? clip(h.slice(-500), 240) : '') + '（講到這裡' + w + '）'; if (k >= 0) { L.slice(k + 1).forEach(y => { y.a = ''; y.d = ''; }); r.last = L.filter((y, i) => i <= k || y.u); } return true; }
  /* 老師念到一半 App 被關掉（滑掉、當機、沒電）：沒有任何事件可以靠，進度早就在寫好時記成「整段都教了」。
     所以正在念的時候每秒另外記一行「現在念到哪」，念完就拿掉；下次打開還看得到這一行，就是上次沒念完 → 照它改 */
  const LK = 'mixa_resume_live'; let liveS = '';
  function live(o) { if (off()) return; let s = ''; if (o) { const old = clickT && o.id < clickT, n = old ? prevN : name(); if (n) { let u = ''; if (/學生|打字/.test(o.why || '')) for (let i = o.hist.length - 1; i >= 0; i--) { const m = o.hist[i], t = m.role === 'user' ? txt(m.content) : ''; if (t && !/^（系統/.test(t)) { u = clip(t, 160); break; } } s = JSON.stringify({ n, id: o.id, u, h: String(o.heard || '').slice(-500), cur: o.cur, mat: o.mat, un: o.un }); } }
    if (s === liveS) return; liveS = s; try { s ? localStorage.setItem(LK, s) : localStorage.removeItem(LK); } catch (e) {} }
  function boot() { try { const o = JSON.parse(localStorage.getItem(LK) || 'null'); localStorage.removeItem(LK); if (!o || !o.n || off()) return; const r = D[o.n]; const has = r && (r.last || []).some(x => x.i === o.id);
      if (has) { heardAt(r, o.id, o.h, ' App 就關掉了'); if (r.ol && r.ol.secs && o.cur != null && o.cur < r.ol.cur) r.ol.cur = o.cur; if (o.mat != null) { const m = mats(); if (m[o.n] && m[o.n].on) { m[o.n].cur = o.mat; matPut(m); } } (o.un || []).forEach(q => { const i = r.top.indexOf(clip(String(q).split(/[，。；;,:：\n]/)[0], 40)); if (i >= 0) r.top.splice(i, 1); }); save(); }
      else if (o.h || o.u) { const s = slot(o.n); s.t = o.id || Date.now(); s.last.push({ t: s.t, i: o.id, u: o.u || '', a: o.h ? clip(o.h, 240) + '（講到這裡 App 就關掉了）' : '', d: '' }); while (s.last.length > LAST_MAX) s.last.shift(); save(); } } catch (e) {} }
  function keepOl(n, r) {
    try { const o = window.__mixOutline && window.__mixOutline(); if (o && (o.secs || o.plans)) r.ol = { t: Date.now(), name: clip(o.name, 40), cur: +o.cur || 0, secs: o.secs || null, pts: o.secs && o.pts || undefined, list: o.secs && o.list || undefined, src: o.src || undefined, plans: o.secs ? null : o.plans }; else if (o && o.skip) delete r.ol; matKeep(n, o); } catch (e) {}
    save();
  }

  /* 照講義教到第幾題也要記：以前講義原文只放在記憶體，重開後要重傳一次、又從第 1 題開始。
     原文比較大，另外放一個鍵、只留最近 3 個標籤，不跟著雲端同步。 */
  const MK = 'mixa_matkeep'; const mats = () => { try { const j = JSON.parse(localStorage.getItem(MK) || '{}'); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch (e) { return {}; } };
  const matPut = m => { const ks = Object.keys(m).sort((a, b) => (m[b].t || 0) - (m[a].t || 0)); ks.slice(3).forEach(k => delete m[k]); for (let i = Math.min(ks.length, 3); i >= 0; i--) { try { const j = JSON.stringify(m); if (j.length < 4e5) { localStorage.setItem(MK, j); return; } } catch (e) {} if (i > 0) delete m[ks[i - 1]]; } };
  let matSig = '';
  function matKeep(n, o) { const M = window.__mixMat && window.__mixMat.state && window.__mixMat.state(); if (!M) return;
    if (!M.items.length || !(M.on || M.pin >= 0 || (o && o.pts && o.src === M.src))) { if (o && o.secs && !M.items.length) { const m = mats(); if (m[n]) { delete m[n]; matPut(m); matSig = ''; } } return; }
    const sig = [n, M.src, M.items.length, M.items[0].x.length, M.on, M.cur].join('|'); if (sig === matSig) return; matSig = sig; const m = mats();
    m[n] = {   /* 教完的也先留著（cur＝題數，mat() 不會還）：最後一題念到一半 App 被關掉時還要退得回來 */ t: Date.now(), src: M.src, on: !!M.on, cur: M.on ? M.cur : Math.max(0, M.pin), items: M.items.map(x => ({ t: x.t, x: x.x, info: !!x.info, q: !!x.q, c: x.c || undefined, key: x.key || undefined, ok: x.ok || undefined })) }; matPut(m); }

  /* ---------- 上次上課紀錄（lessons/，IndexedDB）：換標籤時先讀好，給提示詞用 ---------- */
  const lastLes = {}; let lesFor = '';
  function loadLessons(n) {
    const FS = window.__mixStudy; if (!FS || !n || lesFor === n) return; lesFor = n;
    FS.keys().then(async ks => {
      const ids = (ks || []).map(String).filter(k => /^lessons\/[^/]+\.json$/.test(k) && !/\.hl\.json$/.test(k)).sort().reverse().slice(0, 30);
      const curId = (() => { try { const l = window.__mixLesson && window.__mixLesson.cur && window.__mixLesson.cur(); return l && !l.end ? String(l.id || '') : ''; } catch (e) { return ''; } })();
      for (const k of ids) { if (curId && k === 'lessons/' + curId + '.json') continue; const l = await FS.get(k).catch(() => null); if (!l || !(l.segs || []).length || (String(l.subj || '') !== n && !l.segs.some(s => s.subj === n))) continue;
        const mine = l.segs.filter(s => !s.subj || s.subj === n); if (!mine.length) continue; const segs = mine.map(s => clip(s.title || s.q, 30)).filter(Boolean), ls = mine[mine.length - 1], said = (ls.said || []).filter(Boolean);
        lastLes[n] = { t: l.start, title: mine.length === l.segs.length ? l.title || '' : '',   /* 同一堂上過好幾科：整堂的標題是別科的 */ segs: segs.slice(-12), tail: clip(said.slice(-2).join(' '), 220), ask: clip(ls.ask, 120) }; thaw(); return; }
    }).catch(() => {});
  }

  /* ---------- 給老師的內容 ---------- */
  /* 這堂課自己剛記下的不算「之前的進度」：那些已經在最近的對話裡，再寫一次老師會以為學生是第二次來。用這堂課開始前的樣子 */
  let before = {}, lesT = 0;
  const snapOf = n => { if (!lesT) lesT = Date.now(); if (!(n in before)) before[n] = D[n] ? JSON.parse(JSON.stringify(D[n])) : null; };
  function body(n) {
    if (isNew()) return '';
    const c = tab(), r = n in before ? before[n] : D[n], L = lastLes[n], out = [];
    let road = null, hist = [];
    try { if (c && c.id && window.__qrec) { const R = window.__qrec(c.id) || {}; road = R.road; hist = (R.hist || []).filter(h => !lesT || (h.t || 0) < lesT - 60000); } } catch (e) {}
    const lastT = Math.max(r ? r.t : 0, L ? L.t : 0, hist.length ? hist[hist.length - 1].t || 0 : 0);
    if (lastT) out.push('- 上次在這個標籤上課：' + when(lastT));
    if (r && r.top.length) out.push('- 教過的主題（舊→新）：' + r.top.join('；'));
    if (road && road.items && road.items.length) out.push('- 章節地圖「' + (road.title || n) + '」：' + road.items.map((t, i) => ((road.done || []).includes(i) ? '✓' : i === road.current ? '→' : '・') + t).join('；'));
    if (L) out.push('- 上次上課紀錄' + (L.title ? '「' + L.title + '」' : '') + '的段落：' + L.segs.join('；') + (r && r.last.length && r.t >= L.t ? '' /* 下面「最後幾回合」就是這一段，而且只寫他聽到的 */ : (L.tail ? '。最後一段老師講到：「' + L.tail + '」' : '') + (L.ask ? '。最後問學生：「' + L.ask + '」' : '')));
    const last = r && r.last.length ? r.last : hist.slice(-LAST_MAX).map(h => ({ u: clip(h.u, 160), a: clip(String(h.m || '').slice(-500), 260), d: '' }));
    if (last.length) out.push('- 最後幾回合（舊→新）：\n' + last.map(x => '  ' + (x.u ? '學生：' + x.u + '／' : '') + (x.a ? '老師：' + x.a : '') + (x.d ? '（畫面：' + x.d + '）' : '')).join('\n'));
    return out.join('\n');
  }
  let frozen = null, frozenFor = '';
  const thaw = () => { frozen = null; };
  const reset = () => { thaw(); sbN = 0; before = {}; lesT = 0; nTurn = 0; anew = false; };
  function block() {
    if (off()) return ''; const n = name(); const c = tab(); const A = isArmed(); const k = (c ? c.id : '') + '|' + n + '|' + (A ? 1 : 0) + (isNew() ? 'n' : '');
    if (frozen !== null && frozenFor === k) return frozen; frozenFor = k;
    if (!A) {   /* 沒點標籤、也沒說接著上次：不帶舊進度，以學生這次說的為準 */
      frozen = c && c.name ? '\n\n【左側標籤】畫面左側目前停在上次用過的「' + c.name + '」，但學生這次還沒說要接著上它。以學生這次說的話為準：他要學什麼就教什麼（不同科目就呼叫 topic 換過去），不要主動提起或接回「' + c.name + '」以前的內容；他說「接著上次」才接回去。' : '';
      return frozen; }
    if (!n) { frozen = ''; return ''; }
    loadLessons(n);
    const b = body(n);
    frozen = '\n\n【目前的課程標籤】學生選了左側的「' + n + '」，要上這一科。他這次說要學別的東西，就以他說的為準（呼叫 topic 換過去），不要拉回這一科。' +
      (b ? '\n【這個標籤之前上到哪裡（程式記下的上課進度，給你接續用；不要念出來）】\n' + b +
        '\n接續方式：教過的不要從頭重教。剛開始上課、學生說「繼續」「接著上」或剛點這個標籤時，先用一兩句說上次學到哪，再直接接著教下一步；上次最後問了問題還沒回答，就先把那題接回來。'
        : anew ? '\n學生說要從頭學：以前在這個標籤上過的都當成還沒教過，不要說「上次學過」，從最基礎的第一步開始。' : '\n這個標籤還沒有上課紀錄：這是第一次上這一科，不要說「上次學到…」，從他想學的地方開始。');
    return frozen;
  }
  function ctx() { const n = name(); curN = n || curN; if (!n || off() || !isArmed()) return ''; loadLessons(n); const b = body(n); return '目前標籤：「' + n + '」。' + (b ? '這個標籤之前的進度：\n' + b + '\n教過的不要重教，從上次停下的地方接著教。' : anew ? '學生說要從頭學：以前上過的都當成還沒教過，從最基礎的第一步開始。' : nTurn ? '' : '這個標籤還沒有上課紀錄，從頭帶。'); }
  /* 分鏡老師（MIX A 語音同步時，每格的 say 就是老師念的話）也要知道：剛開課或剛換標籤的前 3 段給完整進度，之後只給科目名（最近的對話它本來就有） */
  function sbNote(dry) { const n = name(); curN = n || curN; if (!n || off() || !isArmed()) return ''; if ((dry ? sbN : sbN++) >= 3) return '\n\n目前的課程標籤（科目）：' + n + '。'; return '\n\n' + ctx(); }
  /* 接著上次時，把上次的大綱還給分鏡老師（教完的、超過 30 天的不還） */
  function outline() { try { if (!askedNow() || isNew()) return null; const r = D[name()], o = r && r.ol; if (!olOk(o) || Date.now() - (o.t || 0) > 30 * 864e5 || (o.secs && !(o.cur < o.secs.length))) return null; return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } }
  const askedNow = () => { if (off() || !isArmed()) return false; if (RESUME_RE.test(stuX())) asked = true; return asked; };
  function mat() { try { if (!askedNow()) return null; const o = mats()[name()]; return o && Array.isArray(o.items) && o.items.length && o.items.every(x => x && typeof x.x === 'string') && !(o.on && o.cur >= o.items.length) && Date.now() - (o.t || 0) < 30 * 864e5 ? o : null; } catch (e) { return null; } }
  /* 話還沒確認就先想的時候：先當他說了這句來看，看完還原 */
  function peek(t) { const s = [armed, asked, sbN, frozen, frozenFor, hear, anew]; hear = String(t || ''); return () => { [armed, asked, sbN, frozen, frozenFor, hear, anew] = s; }; }
  /* 他說「繼續」而且這個標籤真的上過課 → 直接接著教，不要再請他選路線 */
  const going = t => { try { const r = D[name()]; return !off() && isArmed() && !!(r && (r.last || []).length) && (RESUME_RE.test(String(t || '')) || bare(t)); } catch (e) { return false; } };
  const wantBack = t => !off() && (RESUME_RE.test(String(t || '')) || (!nTurn && bare(t)));   /* 這句話是不是要接上次（重開後第一句「繼續」也算） */
  /* 換標籤：App 已經切好畫板與 V15.subj；這裡丟掉舊快照、先讀上次的上課紀錄 */
  /* 點標籤時老師那一回合還沒結束，結束時標籤已經換了 → 那一回合說的話、大綱、講義都記到新標籤去。記下點的時間和原本的標籤 */
  let clickT = 0, prevN = '', curN = '';
  function leave() { const n = name(); try { if (curN && curN !== n) { clickT = Date.now(); prevN = curN; const o = window.__mixOutline && window.__mixOutline(); if (D[curN] || (o && (o.secs || o.plans))) keepOl(curN, slot(curN)); window.__mixSubjClick && window.__mixSubjClick(curN); } } catch (e) {} curN = n; }
  function picked(c, byTopic) { if (byTopic) curN = name(); else leave(); armed = true; before = {}; lesT = 0;   /* 換科再換回來：要接的是剛才停下的地方，不是上課前的 */ asked = !byTopic; if (!byTopic) anew = false; thaw(); sbN = 0; lesFor = ''; loadLessons(name()); }
  setTimeout(() => { try { const c = tab(); loadLessons(name() || (c && c.name) || ''); } catch (e) {} }, 1500);   /* 先讀好，他說「繼續」時才不用等 */

  boot();
  window.__mixResume = { fresh, armed: () => armed, outline, going, wantBack, mat, peek, block, ctx, sbNote, turn, cut, live, show, unheard, picked, thaw, reset, gone, exportR, mergeR, name, _data: () => D };
})();

