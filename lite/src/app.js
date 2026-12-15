/* Note Things 極簡版（測試網頁）
   上面一塊「黑板」，中間一顆大麥克風，下面一條搜尋列。
   語音老師即時對話；黑板上的東西（單字卡、題目、步驟、修正、照片圈選）都是 App 內建模板，老師只填內容，所以立刻出現；
   動畫另外交給畫圖模型，幾秒後出現。所有東西都存進學習庫（這台裝置的 IndexedDB）。 */
'use strict';
const BUILD = '@@BUILD@@';
const $ = id => document.getElementById(id);
const LS = { get(k, d = '') { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const s2t = t => { try { return window.S2T ? S2T.conv(String(t || '')) : String(t || ''); } catch (e) { return String(t || ''); } };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const DAY = 864e5;
/* 文字＋數學式：$…$ 交給 KaTeX，其餘跳脫 */
function tx(s) {
  s = s2t(s);
  return String(s).split(/(\$[^$]+\$)/g).map(p => {
    if (/^\$[^$]+\$$/.test(p) && window.katex) { try { return katex.renderToString(p.slice(1, -1), { throwOnError: false }); } catch (e) {} }
    return esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  }).join('');
}

/* ---------- 圖示（自己畫的線條圖示） ---------- */
const P = {
  lib: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H9v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M9 4h4v16H9"/><path d="m15 5.2 3.2-.9 2.6 14.9-3.2.9z"/>',
  newl: '<path d="M12 20h8"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  cam: '<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.3l1.6-2.2h7.2L17.2 7h2.3A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/><circle cx="12" cy="13" r="3.6"/>',
  cards: '<rect x="3" y="6" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', back: '<path d="m15 18-6-6 6-6"/>', fwd: '<path d="m9 18 6-6-6-6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.7-.8 1.2v.6M12 17h.01"/>',
  steps: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  points: '<path d="M5 4h14M5 9h14M5 14h9M5 19h6"/>',
  fix: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
  scene: '<path d="M4 18c3-8 6-12 8-12s3 6 8 12"/><circle cx="12" cy="6" r="1.5"/>',
  lesson: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l.9-4.4A8 8 0 1 1 20 12z"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>', right: '<path d="M5 12h14M13 6l6 6-6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
};
const ic = (n, s) => `<svg class="i" viewBox="0 0 24 24"${s ? ` style="width:${s}px;height:${s}px"` : ''} aria-hidden="true">${P[n] || ''}</svg>`;
$('bLib').innerHTML = ic('lib'); $('bNew').innerHTML = ic('newl'); $('bSet').innerHTML = ic('gear'); $('mic').insertAdjacentHTML('beforeend', ic('mic'));
$('bCam').innerHTML = ic('cam'); $('bRev').innerHTML = ic('cards'); $('sIc').innerHTML = ic('search', 20); $('lIc').innerHTML = ic('search', 20); $('sgo').innerHTML = ic('up');
$('pv').innerHTML = ic('back', 18); $('nx').innerHTML = ic('fwd', 18); $('bLibX').innerHTML = ic('back'); $('bUp').innerHTML = ic('plus');
$('ver').textContent = '測試版 ' + BUILD;

let tT = 0;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 2600); }

/* ---------- 資料庫：學習庫（items）與記憶（kv） ---------- */
const DB = (() => {
  let p = null;
  const db = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('ntl', 1); r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('kv', { keyPath: 'k' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const run = async (s, mode, f) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { all: () => run('items', 'readonly', s => s.getAll()), put: it => run('items', 'readwrite', s => s.put(it)), del: id => run('items', 'readwrite', s => s.delete(id)),
    get: k => run('kv', 'readonly', s => s.get(k)).then(r => r && r.v), set: (k, v) => run('kv', 'readwrite', s => s.put({ k, v })), wipe: () => Promise.all([run('items', 'readwrite', s => s.clear()), run('kv', 'readwrite', s => s.clear())]) };
})();
let ITEMS = [], MEM = [];
async function loadAll() { try { ITEMS = (await DB.all()).sort((a, b) => b.t - a.t); MEM = (await DB.get('mem')) || []; } catch (e) { console.warn(e); } dueBadge(); }
function save(it) { it.t = it.t || Date.now(); const i = ITEMS.findIndex(x => x.id === it.id); if (i >= 0) ITEMS[i] = it; else ITEMS.unshift(it); const c = {}; for (const k in it) if (k.slice(0, 2) !== '__') c[k] = it[k]; DB.put(c).catch(e => console.warn('save', e)); dueBadge(); return it; }
const SUBJC = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'];
const subjColor = s => SUBJC[[...String(s || '一般')].reduce((a, c) => a + c.charCodeAt(0), 0) % SUBJC.length];
const KIND = { deck: ['cards', '單字卡'], quiz: ['quiz', '題目'], steps: ['steps', '解題'], points: ['points', '重點'], fix: ['fix', '修正'], photo: ['image', '照片'], scene: ['scene', '動畫'], lesson: ['lesson', '上課記錄'] };
const fmtD = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? '今天 ' + d.toTimeString().slice(0, 5) : (d.getMonth() + 1) + '/' + d.getDate(); };

/* ---------- 外觀 ---------- */
function setTheme(t, anim) {
  const go = () => { document.documentElement.dataset.ui = t; LS.set('ntl_theme', t); document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#1e1e21' : '#ffffff';
    document.querySelectorAll('#seg button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('seg').querySelector('.th').style.transform = t === 'dark' ? 'translateX(100%)' : 'none'; };
  if (anim && document.startViewTransition) document.startViewTransition(() => { go(); reTheme(); }); else go();
}
setTheme(document.documentElement.dataset.ui === 'dark' ? 'dark' : 'light');
document.querySelectorAll('#seg button').forEach(b => b.onclick = () => setTheme(b.dataset.t, true));
/* 動畫配色：淺色多彩、深色降飽和 */
const KT = () => document.documentElement.dataset.ui === 'dark'
  ? { dark: true, glow: 0.15, bg: '#27272b', ink: '#ececef', blue: '#86a8dc', yellow: '#d9c07a', green: '#86bf98', red: '#e09a92', teal: '#7cc0b4', gold: '#c9a052', purple: '#ab98cf', grey: '#8d8d96', font: 'system-ui,"Noto Sans TC",sans-serif', lw: 2.2, radius: 10 }
  : { dark: false, glow: 0, bg: '#f4f4f5', ink: '#111113', blue: '#2563eb', yellow: '#e8590c', green: '#0f9d58', red: '#dc2626', teal: '#0891b2', gold: '#ca8a04', purple: '#9333ea', grey: '#80838a', font: 'system-ui,"Noto Sans TC",sans-serif', lw: 2.2, radius: 10 };

/* ---------- 黑板 ---------- */
const stage = $('stage');
let B = [], at = -1;          /* B：這堂課放上黑板的東西（第 0 張是首頁） */
function pushBoard(item, opt = {}) { B.push(item); show(B.length - 1, 1); return item; }
function show(i, dir = 1) {
  if (i < 0 || i >= B.length) return;
  const old = stage.querySelector('.bd.on');
  if (old) { old.classList.remove('on'); old.classList.add(dir > 0 ? 'out-l' : 'out-r'); const o = old; setTimeout(() => { if (o.__player) try { o.__player.destroy(); } catch (e) {} o.remove(); }, 450); }
  at = i; const it = B[i], el = document.createElement('div'); el.className = 'bd ' + (it.kind || ''); el.__it = it; stage.insertBefore(el, $('nav'));
  try { (R[it.kind] || R.home)(el, it); } catch (e) { console.warn('render', e); el.innerHTML = '<div class="empty">這張沒辦法顯示</div>'; }
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  nav();
}
function cur() { return stage.querySelector('.bd.on'); }
function nav() { const n = B.length - 1; $('nav').hidden = n < 2 || at < 1; $('navN').textContent = at + ' / ' + n; $('pv').disabled = at <= 1; $('nx').disabled = at >= B.length - 1;
  const it = B[at]; $('title').innerHTML = it && it.kind !== 'home' ? esc(it.subject || 'Note Things') + '<small>' + esc((KIND[it.kind] || ['', ''])[1]) + '</small>' : 'Note Things'; }
$('pv').onclick = () => show(at - 1, -1); $('nx').onclick = () => show(at + 1, 1);
function reTheme() { const el = cur(); if (el && el.__it && el.__it.kind === 'scene') show(at, 1); }
const tagH = it => `<div class="tag"><i style="background:${subjColor(it.subject)}"></i>${esc(it.subject || '一般')}・${esc((KIND[it.kind] || ['', ''])[1])}</div>`;

const R = {};
R.home = el => {
  el.classList.add('home');
  const due = dueCards().length, last = ITEMS.find(x => x.kind === 'lesson');
  el.innerHTML = `<h1>今天想學什麼？</h1><p class="sub">按下面的大按鈕直接說，<br>或拍一張題目、課本給我看</p><div class="tiles">
    <button class="tile" data-a="rev">${ic('cards')}<b>${due ? '複習 ' + due + ' 張' : '單字卡'}</b>${due ? '今天該背的' : '說「幫我做單字卡」'}</button>
    <button class="tile" data-a="cam">${ic('cam')}<b>拍照解題</b>先圈重點，再一起解</button>
    ${last ? `<button class="tile" data-a="last">${ic('lesson')}<b>繼續上次</b>${esc(last.title.slice(0, 14))}</button>` : `<button class="tile" data-a="talk">${ic('mic')}<b>直接問</b>「什麼是導數？」</button>`}
    <button class="tile" data-a="lib">${ic('lib')}<b>學習庫</b>${ITEMS.filter(x => x.kind !== 'lesson').length} 項，依科目分類</button></div>`;
  el.querySelectorAll('.tile').forEach(b => b.onclick = () => ({ rev: review, cam: () => $('fImg').click(), last: () => openItem(last), talk: () => start(true), lib: () => lib(true) })[b.dataset.a]());
};

/* 單字卡：左滑＝還要再看、右滑＝記住了，點一下翻面 */
R.deck = (el, it) => {
  el.classList.add('deck');
  const st = it.__st || (it.__st = { i: 0, yes: 0, no: [], order: (it.review || it.cards).map((c, k) => k) });
  const total = st.order.length;
  const card = k => { const src = it.review ? it.review[k] : { deck: it, k }, c = src.deck.cards[src.k]; return c; };
  const draw = () => {
    if (st.i >= total) return finish();
    el.innerHTML = `<div class="dkhd"><span>${esc(it.title)}</span><span class="bar"><i style="width:${st.i / total * 100}%"></i></span><span>${st.i + 1}/${total}</span></div><div class="pile"></div>
      <div class="swh"><span>${ic('left', 16)}還要再看</span><span>點卡片翻面</span><span>記住了${ic('right', 16)}</span></div>`;
    const pile = el.querySelector('.pile');
    for (let d = Math.min(2, total - st.i - 1); d >= 0; d--) {
      const c = card(st.order[st.i + d]), f = document.createElement('div');
      f.className = 'fc' + (d ? ' back' + d : '');
      f.innerHTML = `<div class="in"><div class="sd"><div class="w">${tx(c.f)}</div>${d ? '' : '<div class="hint">左滑：還要再看　右滑：記住了</div>'}<span class="lbl y">記住了</span><span class="lbl n">再看一次</span></div><div class="sd bk"><div class="d">${tx(c.b)}</div>${c.e ? `<div class="e">${tx(c.e)}</div>` : ''}<span class="lbl y">記住了</span><span class="lbl n">再看一次</span></div></div>`;
      pile.append(f);
      if (!d) swipe(f, ok => { mark(st.order[st.i], ok); if (ok) st.yes++; else st.no.push(st.order[st.i]); st.i++; draw(); });
    }
  };
  const mark = (k, ok) => { const src = it.review ? it.review[k] : { deck: it, k }, c = src.deck.cards[src.k], n = Date.now();
    c.box = ok ? Math.min(5, (c.box || 0) + 1) : 0; c.due = ok ? n + [1, 2, 4, 7, 15, 30][c.box - 1] * DAY : n + 10 * 60e3; c.seen = (c.seen || 0) + 1; save(src.deck); };
  const finish = () => {
    const miss = st.no.map(k => card(k).f);
    el.innerHTML = `<div class="fin"><div class="big">${st.yes}/${total}</div><div>這輪記住 ${st.yes} 張</div>${miss.length ? `<div class="note">還要再看：${esc(miss.slice(0, 6).join('、'))}</div><div style="display:flex;gap:8px;margin-top:8px"><button class="btn" data-a="again">只背還不會的</button></div>` : '<div class="note">全部記住了，之後會隔幾天再出現</div>'}</div>`;
    const a = el.querySelector('[data-a=again]'); if (a) a.onclick = () => { st.order = st.no.slice(); st.no = []; st.i = 0; st.yes = 0; R.deck(el, it); };
    if (live) say('（學生背完「' + it.title + '」：記住 ' + st.yes + '／' + total + ' 張' + (miss.length ? '，還不會：' + miss.join('、') : '') + '。簡短鼓勵一句，需要的話用一個小問題幫他記住還不會的。）');
    logL('b', '背完「' + it.title + '」' + st.yes + '/' + total);
  };
  draw();
};
function swipe(f, done) {
  let x0 = 0, y0 = 0, dx = 0, on = false, moved = false;
  const ly = f.querySelectorAll('.lbl.y'), ln = f.querySelectorAll('.lbl.n');
  const set = () => { f.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; ly.forEach(e => e.style.opacity = Math.max(0, Math.min(1, dx / 90))); ln.forEach(e => e.style.opacity = Math.max(0, Math.min(1, -dx / 90))); };
  f.onpointerdown = e => { on = true; moved = false; x0 = e.clientX; y0 = e.clientY; dx = 0; f.style.transition = 'none'; f.setPointerCapture(e.pointerId); };
  f.onpointermove = e => { if (!on) return; dx = e.clientX - x0; if (Math.abs(dx) > 6 || Math.abs(e.clientY - y0) > 6) moved = true; set(); };
  const end = () => { if (!on) return; on = false; f.style.transition = 'transform .35s var(--ez)';
    if (!moved) { f.classList.toggle('flip'); dx = 0; set(); return; }
    if (Math.abs(dx) > 90) { const ok = dx > 0; f.style.transform = `translateX(${ok ? 160 : -160}%) rotate(${ok ? 22 : -22}deg)`; f.style.opacity = '0'; f.style.transition = 'transform .38s var(--ez),opacity .38s';
      try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} setTimeout(() => done(ok), 300); }
    else { dx = 0; set(); } };
  f.onpointerup = end; f.onpointercancel = end;
}

/* 選擇題：學生點了之後，錯的劃掉、對的打勾，答案接回給老師 */
R.quiz = (el, it) => {
  el.innerHTML = tagH(it) + `<h2>${tx(it.q)}</h2>` + it.options.map((o, k) => `<button class="opt" data-k="${k}"><b>${'ABCDEF'[k]}</b><span>${tx(o)}</span></button>`).join('') + '<div class="whyw"></div>';
  const opts = [...el.querySelectorAll('.opt')];
  const strike = b => b.insertAdjacentHTML('beforeend', '<svg class="mk" viewBox="0 0 100 40" preserveAspectRatio="none"><path pathLength="1" d="M3 22 Q50 16 97 21"/></svg>');
  const tick = b => b.insertAdjacentHTML('beforeend', '<svg class="mk" viewBox="0 0 24 24" style="left:auto;right:12px;width:24px;top:50%;margin-top:-12px;height:24px"><path pathLength="1" d="m5 12 4.5 4.5L19 7"/></svg>');
  const reveal = (k, anim) => {
    const ok = k === it.answer;
    opts.forEach((b, j) => { b.disabled = true; if (j !== k && j !== it.answer) b.classList.add('dim'); });
    if (ok) { opts[k].classList.add('ok'); tick(opts[k]); }
    else { opts[k].classList.add('no'); strike(opts[k]); setTimeout(() => { opts[it.answer].classList.add('ok'); tick(opts[it.answer]); }, anim ? 650 : 0); }
    if (it.explain) setTimeout(() => el.querySelector('.whyw').innerHTML = `<div class="why">${tx(it.explain)}</div>`, anim ? 1100 : 0);
  };
  if (it.chosen != null) reveal(it.chosen, false);
  opts.forEach((b, k) => b.onclick = () => {
    if (it.chosen != null) return; it.chosen = k; save(it); reveal(k, true);
    try { navigator.vibrate && navigator.vibrate(k === it.answer ? 12 : [20, 40, 20]); } catch (e) {}
    const msg = '（學生作答：選了 ' + 'ABCDEF'[k] + '「' + it.options[k] + '」，' + (k === it.answer ? '答對了' : '答錯了，正確是 ' + 'ABCDEF'[it.answer] + '「' + it.options[it.answer] + '」') + '。畫面已經標出對錯並顯示解析。接著講：答錯就針對他選的那個想法說明錯在哪，答對就簡短肯定再往下教。）';
    logL('s', '作答：' + it.options[k] + (k === it.answer ? '（對）' : '（錯）'));
    if (live) say(msg); else if (it.explain) setCap(k === it.answer ? '答對了' : '再看一下解析', 'st');
  });
};
/* 解題步驟／重點：一步一步出現 */
function listBoard(el, it, cls) {
  el.innerHTML = tagH(it) + `<h2>${tx(it.title || '')}</h2><ol class="steps ${cls}">` + (it.list || []).map(s => `<li>${tx(s)}</li>`).join('') + '</ol>';
  const li = [...el.querySelectorAll('li')];
  const fast = it.__seen; it.__seen = 1;
  li.forEach((l, k) => setTimeout(() => { l.classList.add('on'); if (!fast && el.scrollHeight > el.clientHeight) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); }, fast ? 0 : 300 + k * 900));
}
R.steps = (el, it) => listBoard(el, it, '');
R.points = (el, it) => listBoard(el, it, 'pts');
/* 修正：學生錯的那行劃掉，正確的寫在下面 */
R.fix = (el, it) => {
  el.innerHTML = tagH(it) + `<h2>${tx(it.title || '這裡要修正')}</h2><div class="fx">
    <div class="row wr"><small>原本的寫法</small><span class="v">${tx(it.wrong)}</span><svg viewBox="0 0 100 24" preserveAspectRatio="none"><path pathLength="1" d="M0 13 Q30 9 60 12 T100 11"/></svg></div>
    <div class="ar">${ic('down')}</div>
    <div class="row rt"><small>正確</small>${tx(it.right)}</div>
    <div class="whyw"></div></div>`;
  const wr = el.querySelector('.wr'), rt = el.querySelector('.rt'), ar = el.querySelector('.ar');
  setTimeout(() => wr.classList.add('done'), 300); setTimeout(() => ar.classList.add('on'), 1000); setTimeout(() => rt.classList.add('on'), 1250);
  if (it.why) setTimeout(() => el.querySelector('.whyw').innerHTML = `<div class="why">${tx(it.why)}</div>`, 1900);
};
/* 照片：老師圈出關鍵字 */
R.photo = (el, it) => {
  el.innerHTML = `<div class="pw"><img src="${it.img}" alt="照片">${it.__scan ? '<div class="scan"></div>' : ''}<svg viewBox="0 0 1000 1000" preserveAspectRatio="none"></svg></div>`;
  drawMarks(el, it);
};
function drawMarks(el, it) {
  const sv = el.querySelector('svg'), pw = el.querySelector('.pw'); if (!sv) return;
  pw.querySelectorAll('.pl').forEach(x => x.remove()); sv.innerHTML = '';
  (it.marks || []).forEach((m, k) => {
    const [y0, x0, y1, x1] = m.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.max(12, (x1 - x0) / 2 + 14), ry = Math.max(12, (y1 - y0) / 2 + 12);
    sv.insertAdjacentHTML('beforeend', `<ellipse pathLength="1" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" style="animation-delay:${k * 0.25}s"/>`);
    if (m.label) pw.insertAdjacentHTML('beforeend', `<span class="pl" style="left:${cx / 10}%;top:${Math.max(4, (cy - ry) / 10)}%;animation-delay:${k * 0.25 + 0.4}s">${esc(s2t(m.label))}</span>`);
  });
}
/* 動畫 */
R.scene = (el, it) => {
  const k = document.createElement('div'); k.className = 'kin'; el.append(k);
  if (it.spec) { try { el.__player = Kinema.play(k, JSON.parse(JSON.stringify(it.spec)), { theme: KT(), print: false }); } catch (e) { k.innerHTML = '<div class="busy">這段動畫播不出來</div>'; } }
  else if (it.__err) k.innerHTML = `<div class="busy">${esc(it.__err)}</div>`;
  else { k.innerHTML = '<div class="busy"><div style="width:220px"><div class="shim"></div><div class="shim" style="width:50%"></div><div style="margin-top:10px">畫動畫中</div></div></div>'; it.__mount = k; }
};
/* 上課記錄：逐句＋放上黑板的東西 */
R.lesson = (el, it) => {
  el.innerHTML = tagH(it) + `<h2>${esc(it.title)}</h2><div class="note" style="margin:-6px 0 10px">${fmtD(it.t0 || it.t)}</div><div class="tr">` + (it.log || []).map(l => l.w === 's' ? `<div class="s">${esc(l.x)}</div>` : l.w === 't' ? `<div class="t">${tx(l.x)}</div>` : `<button class="bdl" data-id="${esc(l.id || '')}">${ic(l.id ? (KIND[(ITEMS.find(x => x.id === l.id) || {}).kind] || ['points'])[0] : 'check')}${esc(l.x)}</button>`).join('') + '</div>' +
    `<div style="display:flex;gap:8px;margin-top:16px"><button class="btn" data-a="go">接著這堂課問</button></div>`;
  el.querySelectorAll('.bdl[data-id]').forEach(b => b.onclick = () => { const x = ITEMS.find(y => y.id === b.dataset.id); if (x) pushBoard(x); });
  el.querySelector('[data-a=go]').onclick = () => { lesson = it; say0 = '（學生回到之前這堂課，主題：' + it.title + '。最後幾句是：' + (it.log || []).filter(l => l.w !== 'b').slice(-4).map(l => (l.w === 's' ? '學生：' : '老師：') + l.x).join('／') + '。先用一句話接上，問他想從哪裡繼續。）'; start(true); };
};

/* ---------- 上課記錄（每一句、每一張都存） ---------- */
let lesson = null, say0 = '';
function ensureLesson(title) { if (!lesson) lesson = save({ id: uid('L'), kind: 'lesson', title: (title || '新的一堂課').slice(0, 30), subject: '', log: [], t: Date.now(), t0: Date.now() }); return lesson; }
let lsT = 0;
function logL(w, x, id) { x = s2t(String(x || '')).trim(); if (!x) return; const L = ensureLesson(w === 's' ? x : ''); if (L.title === '新的一堂課' && w === 's') L.title = x.slice(0, 30);
  L.log.push(id ? { w, x, id } : { w, x }); if (L.log.length > 600) L.log.splice(0, L.log.length - 600); L.t = Date.now(); clearTimeout(lsT); lsT = setTimeout(() => save(L), 800); }
function addBoard(it) { it.id = it.id || uid('i'); it.t = Date.now(); it.subject = s2t(it.subject || (lesson && lesson.subject) || '一般'); const L = ensureLesson(it.title || it.q);
  it.lesson = L.id; L.subject = it.subject; save(it); logL('b', (KIND[it.kind] || ['', ''])[1] + '：' + (it.title || it.q || '').slice(0, 24), it.id); return pushBoard(it); }

/* ---------- 字幕 ---------- */
let capM = '', capU = '';
function tail(s, n = 56) { s = s2t(s).trim(); if (s.length <= n) return s; let t = s.slice(-n); const k = t.search(/[，。！？；,.!?]/); return k >= 0 && k < 16 ? t.slice(k + 1) : t; }
function setCap(t, cls) { const c = $('capT'); c.className = cls || ''; c.innerHTML = cls ? esc(t) : tx(t); }
function setCapU(t) { $('capU').textContent = t ? tail(t, 40) : ''; }

/* ---------- 搜尋列：打字＝搜尋學習庫；送出＝問老師 ---------- */
const sq = $('sq');
function textOf(x) { return [x.title, x.q, x.subject, x.wrong, x.right, ...(x.options || []), ...(x.list || []), ...(x.cards || []).map(c => c.f + ' ' + c.b), ...(x.log || []).map(l => l.x), ...(x.marks || []).map(m => m.label)].join(' ').toLowerCase(); }
function find(q, n = 8) { const ws = s2t(q).toLowerCase().split(/\s+/).filter(Boolean); if (!ws.length) return []; return ITEMS.filter(x => { const t = textOf(x); return ws.every(w => t.includes(w)); }).slice(0, n); }
function itemRow(x, cls) { return `<button class="${cls}" data-id="${esc(x.id)}"><span class="ic">${x.kind === 'photo' ? `<img src="${x.img}" alt="">` : ic(KIND[x.kind][0], 18)}</span><span class="k">${esc(x.title || x.q || '')}<small>${esc(x.subject || '一般')}・${KIND[x.kind][1]}・${fmtD(x.t)}${x.kind === 'deck' ? '・' + x.cards.length + ' 張' : ''}</small></span>${x.kind === 'deck' && dueOf(x) ? `<span class="bg2">${dueOf(x)} 待複習</span>` : ''}</button>`; }
sq.oninput = () => { const v = sq.value.trim(); $('sgo').hidden = !v; const r = $('sres');
  if (!v) { r.hidden = true; return; }
  const hits = find(v);
  r.innerHTML = `<button class="ri ask"><span class="ic">${ic('mic', 18)}</span><span class="k">問老師：${esc(v)}<small>老師會用說的回答，並放上黑板</small></span></button>` + hits.map(x => itemRow(x, 'ri')).join('') + (hits.length ? '' : '<div class="note" style="padding:6px 10px">學習庫沒有找到「' + esc(v) + '」</div>');
  r.hidden = false; r.querySelector('.ask').onclick = askNow;
  r.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const x = ITEMS.find(y => y.id === b.dataset.id); sq.value = ''; sq.oninput(); sq.blur(); openItem(x); }); };
sq.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); askNow(); } };
sq.onblur = () => setTimeout(() => { if (document.activeElement !== sq) $('sres').hidden = true; }, 200);
sq.onfocus = () => sq.value && sq.oninput();
$('sgo').onclick = askNow;
function askNow() { const v = sq.value.trim(); if (!v) return; sq.value = ''; sq.oninput(); sq.blur(); logL('s', v); setCapU(v); say(v, true); }

/* ---------- 學習庫頁 ---------- */
const TABS = [['全部', null], ['單字卡', ['deck']], ['上課記錄', ['lesson']], ['照片', ['photo']], ['題目', ['quiz', 'fix']], ['筆記', ['steps', 'points']], ['動畫', ['scene']]];
let tab = 0;
$('tabs').innerHTML = TABS.map((t, k) => `<button data-k="${k}">${t[0]}</button>`).join('');
$('tabs').querySelectorAll('button').forEach(b => b.onclick = () => { tab = +b.dataset.k; libDraw(); });
$('lq').oninput = () => libDraw();
function libDraw() {
  $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.k === tab));
  const q = $('lq').value.trim(), ks = TABS[tab][1];
  let xs = q ? find(q, 200) : ITEMS.slice(); xs = xs.filter(x => (!ks || ks.includes(x.kind)) && (x.kind !== 'lesson' || (x.log || []).length));
  const by = new Map(); xs.forEach(x => { const s = x.subject || '一般'; if (!by.has(s)) by.set(s, []); by.get(s).push(x); });
  $('libL').innerHTML = by.size ? [...by].map(([s, a]) => `<div class="subj"><div class="h"><i style="background:${subjColor(s)}"></i>${esc(s)}<span>${a.length}</span></div>${a.slice(0, 60).map(x => itemRow(x, 'it')).join('')}</div>`).join('')
    : `<div class="empty">${q ? '找不到「' + esc(q) + '」' : '還是空的。上課時放上黑板的東西、拍的照片、做的單字卡，都會自動存到這裡，依科目分類。'}</div>`;
  $('libL').querySelectorAll('[data-id]').forEach(b => b.onclick = () => openItem(ITEMS.find(y => y.id === b.dataset.id)));
}
function lib(on) { if (on) { libDraw(); closeSheet(); } $('pLib').classList.toggle('on', on); }
$('bLib').onclick = () => lib(true); $('bLibX').onclick = () => lib(false); $('bUp').onclick = () => { lib(false); $('fImg').click(); };
function openItem(x) { if (!x) return; lib(false); delete x.__st; pushBoard(x); }

/* ---------- 複習 ---------- */
const dueOf = d => (d.cards || []).filter(c => !c.due || c.due <= Date.now()).length;
function dueCards() { const out = []; ITEMS.filter(x => x.kind === 'deck').forEach(d => d.cards.forEach((c, k) => { if (!c.due || c.due <= Date.now()) out.push({ deck: d, k }); })); return out; }
function dueBadge() { const n = dueCards().length; $('bRev').innerHTML = ic('cards') + (n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''); }
function review() { const r = dueCards().slice(0, 30); if (!r.length) { toast(ITEMS.some(x => x.kind === 'deck') ? '今天的單字卡都背完了' : '還沒有單字卡：上課時說「幫我做單字卡」'); return; }
  lib(false); pushBoard({ kind: 'deck', title: '今天的複習', subject: '複習', cards: [], review: r }); }
$('bRev').onclick = review;

/* ---------- 設定 ---------- */
let sheetOn = null;
function openSheet(id) { closeSheet(); sheetOn = $(id); sheetOn.classList.add('on'); $('scrim').classList.add('on'); }
function closeSheet() { if (sheetOn) { sheetOn.classList.remove('on'); if (sheetOn.id === 'shSet') { LS.set('ntut_key', $('kG').value.trim()); LS.set('ntut_claude_key', $('kC').value.trim()); } } sheetOn = null; $('scrim').classList.remove('on'); }
$('scrim').onclick = closeSheet;
function memDraw() { $('memL').innerHTML = MEM.length ? MEM.map((m, k) => `<div class="mem"><span>${esc(m)}</span><button data-k="${k}" aria-label="忘掉">${ic('x', 18)}</button></div>`).join('') : '<div class="note">還沒有。上課時你講到目標、弱點、考試日期，老師會自己記下來。</div>';
  $('memL').querySelectorAll('button').forEach(b => b.onclick = () => { MEM.splice(+b.dataset.k, 1); DB.set('mem', MEM); memDraw(); toast('已忘掉'); }); }
$('bSet').onclick = () => { $('kG').value = LS.get('ntut_key'); $('kC').value = LS.get('ntut_claude_key'); memDraw(); openSheet('shSet'); };
$('bWipe').onclick = async () => { if ($('bWipe').dataset.sure !== '1') { $('bWipe').dataset.sure = '1'; $('bWipe').textContent = '再按一次確定清除'; return; }
  await DB.wipe(); ITEMS = []; MEM = []; lesson = null; $('bWipe').dataset.sure = ''; $('bWipe').textContent = '清除這台裝置的學習庫'; memDraw(); dueBadge(); B = [{ kind: 'home' }]; show(0); toast('已清除'); };
$('bNew').onclick = () => { if (wantLive) stopAll(); lesson = null; B = [{ kind: 'home' }]; show(0, -1); setCap('', 'st'); setCapU(''); toast('開始新的一堂課'); };

/* ---------- 拍照 ---------- */
$('bCam').onclick = () => $('fImg').click();
$('fImg').onchange = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
  let url; try { url = await shrink(f, 1280); } catch (x) { toast('讀不到這張照片'); return; }
  const it = addBoard({ kind: 'photo', title: '照片 ' + fmtD(Date.now()), img: url, marks: [], __scan: 1 });
  setTimeout(() => { delete it.__scan; const sc = cur() && cur().querySelector('.scan'); sc && sc.remove(); }, 2600);
  lastImg = { data: url.split(',')[1], t: Date.now(), id: it.id };
  setCap('看照片中…', 'st');
  queue({ v: lastImg.data }); say('（學生拍了一張照片，已經放在黑板上。先看照片：是題目就用 mark 圈出已知條件和要求的東西，先問他第一步怎麼想，不要直接解；是單字表或課本就圈出重點字，然後用 flashcards 做成單字卡；是筆記就用 keypoints 整理。照片的科目用 subject 告訴我。）', true);
};
let lastImg = null;
function shrink(file, max) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src); res(c.toDataURL('image/jpeg', 0.82)); }; im.onerror = rej; im.src = URL.createObjectURL(file); }); }

/* ---------- 老師（即時語音） ---------- */
function sysPrompt() {
  const recent = ITEMS.filter(x => x.kind !== 'lesson').slice(0, 10).map(x => '- ' + (KIND[x.kind] || ['', ''])[1] + '「' + (x.title || x.q || '').slice(0, 24) + '」（' + (x.subject || '一般') + '，' + fmtD(x.t) + (x.kind === 'quiz' && x.chosen != null ? (x.chosen === x.answer ? '，答對' : '，答錯') : '') + '）');
  const due = dueCards().length;
  return `你是 Note Things 的一對一家教老師，正在用手機和學生即時語音對話。一律繁體中文、台灣用語；口語、簡短、溫和，一次講兩三句就停。
學生的畫面上方是一塊「黑板」，你用工具把東西放上去；學生看得到黑板、聽得到你。

怎麼教：
1. 先開口：學生說完，你立刻用一句話回應（點出關鍵或反問），同時呼叫工具。不要讓學生在安靜中等。
2. 動畫優先：每講一個概念、過程、原理、圖形、公式的意思，都先呼叫 show 畫動畫（幾乎每個問題都要），邊畫邊講；動畫幾秒後自己出現，不要等它，也不要說「畫好了」。學生說「再加…／改成…」就 show 並設 edit。
   文字模板只用在這些地方：要背的詞 → flashcards；確認懂不懂 → quiz；完整解題步驟 → steps；學生說錯或寫錯 → correct；學生要求整理時才用 keypoints。不要用文字模板代替動畫。
3. 教學節奏：講一小段就問一個小問題（用說的或用 quiz），等他回答再往下。解題時先問他第一步怎麼想，他回答後才用 steps 寫出完整步驟。
4. 學生答錯：第一次先給提示讓他再想；第二次用 correct 把錯的地方劃掉、寫出正確的，再解釋為什麼。答對就簡短肯定，接著往下。
5. quiz 放上去之後等學生點選。他的作答會以「（學生作答：…）」傳給你；在那之前不要公布答案。
6. 學生拍照：先用 mark 圈出關鍵（題目的已知條件、要求的量，或課本的重點字），再開始引導。
7. 記憶：學生講到目標、弱點、喜好、考試日期時呼叫 remember。學生提到「之前、上次、我拍過、我做過」時先呼叫 search_library，找到就用 open_item 放回黑板。
8. 每個工具都填 subject（科目，例如 英文、微積分、物理、生物；不確定填 一般）。
9. 同一句話只講一次；工具回傳後從你停下的地方接著講。括號開頭的「（…）」是系統訊息，不是學生說的話，不要唸出來。
10. 不要提到你是什麼模型、哪家公司做的。不要用表情符號。

你記得的學生資訊：
${MEM.length ? MEM.map(m => '- ' + m).join('\n') : '（還沒有）'}
學習庫最近的內容：
${recent.length ? recent.join('\n') : '（還是空的）'}
今天待複習的單字卡：${due} 張。`;
}
const O = (props, req) => ({ type: 'OBJECT', properties: props, required: req });
const S = d => ({ type: 'STRING', description: d });
const SUBJ = S('科目，例如 英文、微積分、物理、生物；不確定填 一般');
function tools() {
  return [
    { name: 'show', ...(LS.get('ntl_nb_off') ? {} : { behavior: 'NON_BLOCKING' }), description: '在黑板上播放一段教學動畫（主要的教學方式，每個概念都要用）。立刻回傳，動畫幾秒後自己出現。', parameters: O({ request: S('要演什麼，寫具體：主題、畫面上要有的東西、依序發生的步驟、要標出的數值或式子。60～150 字。'), subject: SUBJ, edit: { type: 'BOOLEAN', description: '學生要在目前這段動畫上增加或修改時設 true' } }, ['request']) },
    { name: 'flashcards', description: '把要背的詞做成一組單字卡放上黑板（學生左滑右滑背），並存進學習庫。', parameters: O({ title: S('這組卡的名稱，例如「Unit 3 單字」'), subject: SUBJ, cards: { type: 'ARRAY', description: '3～20 張', items: O({ front: S('正面：單字或名詞'), back: S('背面：意思（中文，詞性可寫在前面）'), example: S('例句或一句說明（可省略）') }, ['front', 'back']) } }, ['title', 'cards']) },
    { name: 'quiz', description: '在黑板上出一題選擇題，等學生點選。', parameters: O({ question: S('題目，數學式用 $…$'), options: { type: 'ARRAY', items: { type: 'STRING' }, description: '2～4 個選項' }, answer: { type: 'INTEGER', description: '正確選項的索引，從 0 開始' }, explain: S('作答後顯示的一句解析'), subject: SUBJ }, ['question', 'options', 'answer']) },
    { name: 'steps', description: '在黑板上一步一步寫出解題步驟（每步一行，會依序出現）。', parameters: O({ title: S('題目或標題'), steps: { type: 'ARRAY', items: { type: 'STRING' }, description: '2～8 步，每步一句，數學式用 $…$' }, subject: SUBJ }, ['title', 'steps']) },
    { name: 'keypoints', description: '在黑板上列出重點整理。', parameters: O({ title: S('標題'), points: { type: 'ARRAY', items: { type: 'STRING' }, description: '2～6 點，每點一句' }, subject: SUBJ }, ['title', 'points']) },
    { name: 'correct', description: '學生說錯或寫錯時：把錯的劃掉、在下面寫出正確的，並附一句原因。', parameters: O({ wrong: S('學生原本的說法或算式'), right: S('正確的說法或算式'), why: S('錯在哪裡，一句話'), title: S('簡短標題（可省略）'), subject: SUBJ }, ['wrong', 'right']) },
    { name: 'mark', description: '在學生剛拍的照片上圈出關鍵的地方。', parameters: O({ items: { type: 'ARRAY', description: '1～8 個', items: O({ box: { type: 'ARRAY', items: { type: 'NUMBER' }, description: '[ymin, xmin, ymax, xmax]，0～1000 的比例座標' }, label: S('2～8 字的標籤') }, ['box']) }, subject: SUBJ }, ['items']) },
    { name: 'remember', description: '記住一件關於學生的事（目標、弱點、喜好、考試日期），之後每次上課都會記得。', parameters: O({ fact: S('一句話') }, ['fact']) },
    { name: 'search_library', description: '查學生的學習庫：之前做過的單字卡、拍過的照片、答過的題目、上課記錄。', parameters: O({ query: S('關鍵字，用空白分開') }, ['query']) },
    { name: 'open_item', description: '把學習庫裡的一項（用 search_library 查到的 id）放回黑板。', parameters: O({ id: S('項目 id') }, ['id']) }
  ];
}
function runTool(name, a) {
  a = a || {}; const subject = a.subject;
  switch (name) {
    case 'flashcards': { const cards = (a.cards || []).filter(c => c && c.front).slice(0, 40).map(c => ({ f: s2t(c.front), b: s2t(c.back || ''), e: s2t(c.example || '') }));
      if (!cards.length) return 'error: cards 是空的';
      const it = addBoard({ kind: 'deck', title: s2t(a.title || '單字卡'), subject, cards }); return '已放上黑板並存進學習庫（' + cards.length + ' 張，id ' + it.id + '）。學生會左右滑來背，背完會告訴你結果。'; }
    case 'quiz': { const o = (a.options || []).map(s2t).slice(0, 6); if (o.length < 2) return 'error: 選項太少';
      addBoard({ kind: 'quiz', q: s2t(a.question || ''), title: s2t(a.question || '').slice(0, 30), options: o, answer: Math.max(0, Math.min(o.length - 1, +a.answer || 0)), explain: s2t(a.explain || ''), subject });
      return '題目已放上黑板。等學生點選，作答會以（學生作答：…）傳給你；在那之前不要公布答案，可以簡短唸一下題目。'; }
    case 'steps': addBoard({ kind: 'steps', title: s2t(a.title || '解題步驟'), list: (a.steps || []).map(s2t), subject }); return '步驟已一行一行出現在黑板上。照步驟用說的帶他走一遍，每步一兩句。';
    case 'keypoints': addBoard({ kind: 'points', title: s2t(a.title || '重點'), list: (a.points || []).map(s2t), subject }); return '重點已放上黑板。';
    case 'correct': addBoard({ kind: 'fix', title: s2t(a.title || ''), wrong: s2t(a.wrong || ''), right: s2t(a.right || ''), why: s2t(a.why || ''), subject }); return '黑板上已經把錯的劃掉、寫出正確的。用說的解釋為什麼，然後問他一個類似的小問題確認。';
    case 'mark': { const ph = [...B].reverse().find(x => x.kind === 'photo') || (lastImg && ITEMS.find(x => x.id === lastImg.id)); if (!ph) return 'error: 黑板上沒有照片';
      ph.marks = (a.items || []).filter(m => Array.isArray(m.box) && m.box.length === 4).slice(0, 10).map(m => ({ box: m.box.map(Number), label: s2t(m.label || '') })); if (subject) ph.subject = s2t(subject); save(ph);
      const i = B.indexOf(ph); if (i >= 0 && i !== at) show(i, -1); else { const el = cur(); el && drawMarks(el, ph); }
      return '已在照片上圈出 ' + ph.marks.length + ' 處。'; }
    case 'remember': { const f = s2t(a.fact || '').trim(); if (f && !MEM.includes(f)) { MEM.unshift(f); MEM = MEM.slice(0, 40); DB.set('mem', MEM); toast('記住了：' + f.slice(0, 20)); } return 'ok'; }
    case 'search_library': { const hits = find(a.query || '', 8); if (!hits.length) return '學習庫裡沒有找到「' + (a.query || '') + '」。';
      return hits.map(x => 'id ' + x.id + '｜' + KIND[x.kind][1] + '｜' + (x.subject || '') + '｜' + fmtD(x.t) + '｜' + (x.title || x.q || '') +
        (x.kind === 'deck' ? '｜' + x.cards.map(c => c.f + (c.box ? '' : (c.seen ? '(不熟)' : ''))).join('、').slice(0, 300) : '') + (x.kind === 'quiz' && x.chosen != null ? '｜' + (x.chosen === x.answer ? '答對' : '答錯，選了「' + x.options[x.chosen] + '」') : '') +
        (x.kind === 'lesson' ? '｜' + (x.log || []).filter(l => l.w === 's').slice(0, 4).map(l => l.x).join('／').slice(0, 200) : '')).join('\n'); }
    case 'open_item': { const x = ITEMS.find(y => y.id === a.id); if (!x) return 'error: 找不到這個 id'; openItem(x); return '已放回黑板：' + (x.title || x.q); }
  }
  return 'error: 沒有這個工具';
}

/* 連線、收音、播放（沿用口袋家教驗證過的做法：AudioWorklet 播放、回音繞路、插話閘門） */
let ws = null, live = false, wantLive = false, setupOK = false, retries = 0, handle = null, outbox = [];
let skipAudio = false, spoke = 0, turnOpen = false, actx = null, stream = null, proc = null, srcN = null, outNode = null, aiOn = false, aiOffT = 0, lastAct = 0, idleT = 0, wake = null;
function hush() { skipAudio = turnOpen; Player.flush(); }
function setAI(on) { clearTimeout(aiOffT); if (!on && aiOn) { aiOffT = setTimeout(() => setAI0(false), 450); return; } setAI0(on); }
function setAI0(on) { aiOn = on; document.body.classList.toggle('ai', on); if (on) lastAct = Date.now(); micLabel(); }
const Player = (() => { let node = null, on = false, gain = null;
  async function init(c) { node = null; on = false; try { let u = 'worklet.js'; try { const r = await fetch('worklet.js', { cache: 'no-cache' }); if (r.ok) u = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' })); } catch (e) {} await c.audioWorklet.addModule(u); node = new AudioWorkletNode(c, 'tutor-play', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
      node.port.onmessage = e => { const m = e.data; if (m.t === 'on') { on = m.on; if (!on) setAI(false); } }; gain = c.createGain(); node.connect(gain); gain.connect(outNode || c.destination); return true; } catch (e) { console.warn('worklet', e); node = null; return false; } }
  function push(b, rate) { if (!node) return; const bin = atob(b), n = bin.length >> 1, f = new Float32Array(n); for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; } node.port.postMessage({ t: 'push', d: f, r: rate, pr: 1 }, [f.buffer]); on = true; setAI(true); }
  return { init, push, duck(v) { try { gain && gain.gain.setTargetAtTime(v, gain.context.currentTime, 0.025); } catch (e) {} }, busy: () => on, end() { node && node.port.postMessage({ t: 'end' }); }, flush() { node && node.port.postMessage({ t: 'flush' }); on = false; setAI0(false); }, reset() { try { node && node.disconnect(); gain && gain.disconnect(); } catch (e) {} node = null; gain = null; on = false; } }; })();
const AEC = (() => { let el = null, pcs = [];
  async function setup() { try { teardown(); const dst = actx.createMediaStreamDestination(); const a = new RTCPeerConnection(), b = new RTCPeerConnection(); pcs = [a, b];
      a.onicecandidate = e => e.candidate && b.addIceCandidate(e.candidate); b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate);
      const got = new Promise((res, rej) => { b.ontrack = e => res(e.streams[0] || new MediaStream([e.track])); setTimeout(() => rej(new Error('aec timeout')), 2500); });
      dst.stream.getTracks().forEach(t => a.addTrack(t, dst.stream)); const off = await a.createOffer(); off.sdp = off.sdp.replace(/a=fmtp:111 ([^\r\n]*)/, 'a=fmtp:111 $1;stereo=0;maxaveragebitrate=96000;useinbandfec=1');
      await a.setLocalDescription(off); await b.setRemoteDescription(off); const ans = await b.createAnswer(); await b.setLocalDescription(ans); await a.setRemoteDescription(ans);
      const st = await got; el = new Audio(); el.autoplay = true; el.playsInline = true; el.srcObject = st; await el.play(); outNode = dst; return true; } catch (e) { console.warn('AEC off', e); teardown(); return false; } }
  function teardown() { pcs.forEach(p => { try { p.close(); } catch (e) {} }); pcs = []; if (el) { try { el.pause(); el.srcObject = null; } catch (e) {} el = null; } outNode = null; }
  return { setup, teardown }; })();
function makeGate(env) { let peak = 0, hot = 0, state = 0, duckAt = 0, ref = 0, conf = 0, miss = 0, openUntil = 0, ring = [], pre = null, tail2 = 0, t0 = 0;
  const rms = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, a.length)); };
  const unduck = () => { if (state) { state = 0; env.duck(1); } };
  return { take() { const p = pre; pre = null; return p; },
    feed(pcm, now) { now = now == null ? performance.now() : now; const r = rms(pcm), speaking = env.speaking();
      if (now < openUntil) { if (r > 0.02) openUntil = now + 900; return false; }
      if (!speaking) { unduck(); hot = 0; t0 = 0; peak = 0; ring = []; return now < tail2; }
      tail2 = now + 350;
      if (!t0) { t0 = now; peak = 0; hot = 0; }
      ring.push(pcm.slice()); if (ring.length > 6) ring.shift();
      if (state === 0) { const thr = Math.max(0.025, peak * 1.7); if (now - t0 >= 400 && r > thr) { if (++hot >= 2) { state = 1; duckAt = now; ref = thr; conf = miss = 0; env.duck(0.2); } } else { hot = 0; peak = Math.max(peak * 0.97, r); } return true; }
      if (now - duckAt < 140) return true;
      if (r > ref * 0.75) conf++; else miss++;
      if (conf >= 2) { state = 0; env.duck(1); env.hush(); openUntil = now + 1200; tail2 = 0; pre = ring.slice(0, -1); ring = []; hot = 0; return false; }
      if (miss >= 2) { state = 0; env.duck(1); peak = Math.max(peak, ref / 1.7 * 1.35); hot = 0; }
      return true; } }; }
const Gate = makeGate({ speaking: () => aiOn || Player.busy(), duck: v => Player.duck(v), hush: () => hush() });
function b64(buf) { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function sendPcm(f) { if (!live || !ws || ws.readyState !== 1) return; const o = new Int16Array(f.length); for (let k = 0; k < o.length; k++) { const v = Math.max(-1, Math.min(1, f[k])); o[k] = v < 0 ? v * 32768 : v * 32767; } ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(o.buffer), mimeType: 'audio/pcm;rate=16000' } } })); }
async function openAudio() { try { actx = new AudioContext({ latencyHint: 'balanced' }); } catch (e) { actx = new AudioContext(); } try { await actx.resume(); } catch (e) {} if (!await Player.init(actx)) throw new Error('這個瀏覽器不支援語音播放'); }
async function addMic() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  if (await AEC.setup()) { Player.reset(); await Player.init(actx); }
  srcN = actx.createMediaStreamSource(stream); proc = new AudioWorkletNode(actx, 'tutor-mic', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  const mb = $('mic'); proc.port.onmessage = e => { const pcm = e.data.pcm; mb.style.setProperty('--lv', Math.min(1, e.data.peak * 3).toFixed(2)); if (!live) return;
    if (Gate.feed(pcm)) pcm.fill(0); else { const pre = Gate.take(); if (pre) for (const p of pre) sendPcm(p); } sendPcm(pcm); };
  srcN.connect(proc); micLabel();
}
const GM = () => LS.get('ntl_gm_fb') || LS.get('ntut_model', 'gemini-4-live');
function connect() { const key = LS.get('ntut_key').trim(); setupOK = false;
  ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(key)); const my = ws;
  ws.onopen = () => { const gc = { responseModalities: ['AUDIO'] }, v = LS.get('ntut_voice'); if (v) gc.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: v } } };
    const setup = { model: 'models/' + GM(), generationConfig: gc, systemInstruction: { parts: [{ text: sysPrompt() }] }, tools: [{ functionDeclarations: tools() }], inputAudioTranscription: {}, outputAudioTranscription: {},
      contextWindowCompression: { triggerTokens: '12000', slidingWindow: { targetTokens: '6000' } }, sessionResumption: handle ? { handle } : {},
      realtimeInputConfig: { automaticActivityDetection: { prefixPaddingMs: 300, silenceDurationMs: 900, startOfSpeechSensitivity: 'START_SENSITIVITY_LOW', endOfSpeechSensitivity: 'END_SENSITIVITY_LOW' } } };
    my.gm = GM(); ws.send(JSON.stringify({ setup })); };
  ws.onmessage = async ev => { if (ws !== my) return; const t = typeof ev.data === 'string' ? ev.data : await ev.data.text(); let m; try { m = JSON.parse(t); } catch (e) { return; }
    if (m.setupComplete) { live = true; setupOK = true; retries = 0; document.body.classList.remove('conn'); document.body.classList.add('live'); micLabel(); lastAct = Date.now();
      if (!capM) setCap(stream ? '直接說話就好' : '已連線', 'st'); if (say0) { outbox.unshift({ t: say0 }); say0 = ''; } flush(); return; }
    if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.resumable && m.sessionResumptionUpdate.newHandle) handle = m.sessionResumptionUpdate.newHandle;
    if (m.goAway) { reconnect(); return; }
    if (m.toolCall && m.toolCall.functionCalls) { Player.end(); lastAct = Date.now();
      const resp = m.toolCall.functionCalls.map(fc => { const a = fc.args || {}; let result;
        if (fc.name === 'show') { const req = s2t(a.request || '').slice(0, 500); if (!req) result = 'error: request 是空的';
          else if (!LS.get('ntut_claude_key').trim()) result = '這台裝置沒有設定動畫功能，這次沒有動畫。直接用說的講清楚，不要提到動畫。';
          else { draw({ req, subject: a.subject, edit: !!a.edit }); if (!LS.get('ntl_nb_off')) return { id: fc.id, name: fc.name, response: { result: 'ok', scheduling: 'SILENT' } }; result = '動畫製作中，幾秒後會自己出現。從你剛才停下的地方接著講。'; } }
        else { try { result = runTool(fc.name, a); } catch (e) { console.warn(e); result = 'error: ' + e.message; } }
        return { id: fc.id, name: fc.name, response: { result } }; });
      if (ws === my) ws.send(JSON.stringify({ toolResponse: { functionResponses: resp } })); return; }
    const sc = m.serverContent; if (!sc) return;
    if (sc.interrupted) Player.flush();
    if (sc.modelTurn && sc.modelTurn.parts) { turnOpen = true; if (capU) { logL('s', capU); capU = ''; } }
    if (sc.modelTurn && sc.modelTurn.parts && !skipAudio) for (const p of sc.modelTurn.parts) if (p.inlineData && p.inlineData.data) { const r = +((p.inlineData.mimeType || '').match(/rate=(\d+)/) || [0, 24000])[1]; spoke++; Player.push(p.inlineData.data, r); }
    if (sc.outputTranscription && sc.outputTranscription.text) { capM += sc.outputTranscription.text; setCap(tail(capM)); }
    if (sc.inputTranscription && sc.inputTranscription.text) { capU += sc.inputTranscription.text; setCapU(capU); lastAct = Date.now(); }
    if (sc.generationComplete || sc.turnComplete) Player.end();
    if (sc.turnComplete || sc.interrupted) { if (capU) logL('s', capU); if (capM) logL('t', capM); capU = ''; capM = ''; skipAudio = false; turnOpen = false; } };
  ws.onclose = ev => { if (ws !== my) return; live = false; ws = null; const why = ev.reason || '', keyBad = /API key|key not valid|permission/i.test(why), quota = /quota|exhaust|rate/i.test(why);
    if (wantLive && !setupOK && ev.code !== 1000 && !keyBad && !quota) {
      if (!LS.get('ntl_nb_off')) { LS.set('ntl_nb_off', '1'); setTimeout(connect, 300); return; }
      if (my.gm === 'gemini-4-live') { LS.set('ntl_gm_fb', 'gemini-3.8-live'); setTimeout(connect, 300); return; } }
    if (wantLive && ev.code !== 1000 && retries < 3 && !keyBad && !quota) { retries++; document.body.classList.remove('live'); document.body.classList.add('conn'); setCap('重新連線中…', 'st'); setTimeout(connect, 800); return; }
    const was = wantLive; stopAll(); if (was && ev.code !== 1000) { setCap(keyBad ? '語音金鑰無效，到右上設定檢查' : quota ? '語音額度用完了，晚點再試' : '連線中斷（' + String(why || ev.code).slice(0, 40) + '）', 'err'); } }; }
function reconnect() { if (!ws) return; const old = ws; ws = null; try { old.close(1000); } catch (e) {} live = false; connect(); }
async function start(mic) {
  if (wantLive) { if (mic && !stream) try { await addMic(); } catch (e) { micErr(e); } return; }
  if (!LS.get('ntut_key').trim()) { $('bSet').onclick(); setCap('先在設定填語音金鑰', 'err'); return; }
  wantLive = true; document.body.classList.add('conn'); micLabel(); setCap(mic ? '開啟麥克風…' : '連線中…', 'st');
  try { await openAudio(); if (mic) await addMic(); } catch (e) { stopAll(); micErr(e); return; }
  if (!wantLive) return; handle = null; LS.set('ntl_gm_fb', ''); retries = 0; capM = ''; capU = ''; connect();
  try { wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; }
  clearInterval(idleT); lastAct = Date.now(); idleT = setInterval(() => { if (live && !aiOn && Date.now() - lastAct > 150000) { stopAll(); setCap('太久沒說話，先暫停了。按中間的按鈕繼續', 'st'); } }, 5000);
}
function micErr(e) { console.warn(e); setCap({ NotAllowedError: '麥克風被拒絕：到瀏覽器的網站設定改成允許', NotReadableError: '麥克風被別的 App 占用', NotFoundError: '找不到麥克風' }[e.name] || '語音打不開：' + (e.message || e.name), 'err'); }
function stopAll() { wantLive = false; live = false; clearInterval(idleT); const w = ws; ws = null; try { w && w.close(1000); } catch (e) {} Player.flush(); Player.reset(); AEC.teardown();
  try { proc && proc.disconnect(); srcN && srcN.disconnect(); } catch (e) {} proc = srcN = null; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if (actx) { try { actx.close(); } catch (e) {} actx = null; }
  try { wake && wake.release(); } catch (e) {} wake = null; outbox = []; if (capU) logL('s', capU); if (capM) logL('t', capM); capU = capM = ''; setAI0(false); document.body.classList.remove('live', 'conn'); $('mic').style.removeProperty('--lv'); micLabel(); if (lesson) save(lesson); }
function queue(x) { outbox.push(x); if (!wantLive) start(false); else flush(); }
let outT = 0;
function flush() { if (outT) return; const step = () => { outT = 0; if (!outbox.length || !(live && ws && ws.readyState === 1)) return; const it = outbox.shift();
    if (it.v) ws.send(JSON.stringify({ realtimeInput: { video: { data: it.v, mimeType: 'image/jpeg' } } })); else ws.send(JSON.stringify({ realtimeInput: { text: it.t } }));
    lastAct = Date.now(); if (outbox.length) outT = setTimeout(step, it.v ? 250 : 120); }; step(); }
/* 傳文字給老師（學生打字、作答、系統訊息） */
function say(t, typed) { if (typed) hush(); queue({ t }); }
function micLabel() { $('micL').textContent = !wantLive ? '點一下開始說話' : !live ? '連線中…' : aiOn ? '老師說話中，可以直接插話' : stream ? '在聽，直接說　再點一下結束' : '點一下打開麥克風';
  $('mic').setAttribute('aria-label', !wantLive ? '開始上課' : stream ? '結束上課' : '打開麥克風'); }
$('mic').onclick = () => { if (!wantLive) start(true); else if (!stream) start(true); else { stopAll(); setCap('這堂課存到學習庫了', 'st'); } };
document.addEventListener('visibilitychange', () => { if (document.hidden && wantLive) setTimeout(() => { if (document.hidden && wantLive) stopAll(); }, 45000); });

/* ---------- 動畫（畫圖模型寫 Kinema 場景，邊寫邊演） ---------- */
let DSYS = '';
function drawSys() { if (DSYS) return DSYS; const K = window.Kinema; let cat = ''; try { cat = K.describe().replace(/- \*\*burst\*\*[^\n]*\n[^\n]*\n?/, ''); } catch (e) {}
  DSYS = `你是教學動畫的編劇。會有人給你一個要講解給學生的主題，你寫一份 Kinema 場景，由動畫引擎演出來。你只決定「有什麼演員、每一步發生什麼」；長相、排版、取景、物理、配色、不重疊都由引擎負責。

# 輸出格式（嚴格）
只輸出一個 JSON 物件：{"title":…,"actors":[…],"steps":[…]}，照這個順序寫（畫面會邊寫邊演）。不要任何說明文字，不要 markdown 程式碼框。
- JSON 字串裡的反斜線要寫兩個（TeX 的 \\frac 寫成 "\\\\frac"）。
- 一律繁體中文、台灣用語。

# 手機直式畫面上的一塊黑板（寬高差不多）
- 一個場景只講一件事。演員 3～6 個，步驟 3～6 步。寧可少，不要擠。
- 有語音老師在講解，畫面上不放字幕：steps 裡不要寫 caption，只寫 do。
- 字少：title 12 字內；側欄最多一條式子加兩條重點。文字、標籤、式子、圖形不可以互相重疊。
- 顏色要鮮明：不同角色用不同色名（blue、yellow、green、red、teal、gold、purple），只用色名。
- 你寫多少字，學生就等多久：省略預設值，整份以 300～800 字為目標。不要自己算像素、圖表類演員不要給 at。
- 先靜後動：第一步讓人看清楚有什麼，再開始動。會變的數值用 readout。
- 一定要有會動的圖，不可以只放一張文字卡。抽象概念也畫成圖：用比喻的圖形（方塊、圓、箭頭、流程、左右對比、長條表示多少、數線、時間軸）讓東西出現、移動、變化；文字只當標籤。
- 絕對不要用表情符號。風格沉穩，不要爆開、閃爍的特效。

# 例
{"title":"割線變切線","actors":[{"id":"ax","type":"axes","x":[-1,4],"y":[-1,9]},{"id":"f","type":"plot","fn":"x^2"},{"id":"s","type":"secant","a":1,"h":1.5}],"steps":[{"do":[{"show":"all"}]},{"do":[{"set":"s","h":0.01,"dur":2.5}]}]}

${cat}`; return DSYS; }
async function claude(messages, onText) { const k = LS.get('ntut_claude_key').trim();
  const ac = new AbortController(), tmo = setTimeout(() => ac.abort(), 45000);
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ac.signal, headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 3000, stream: true, system: [{ type: 'text', text: drawSys(), cache_control: { type: 'ephemeral' } }], messages, output_config: { effort: 'low' } }) }).catch(e => { clearTimeout(tmo); throw new Error('連不到動畫服務'); });
  if (!r.ok) { clearTimeout(tmo); throw new Error(r.status === 401 || r.status === 403 ? '動畫金鑰無效' : r.status === 429 ? '動畫服務忙線' : '動畫服務錯誤 ' + r.status); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
  const drain = () => { let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) continue;
      let j; try { j = JSON.parse(d); } catch (e) { continue; } if (j.type === 'content_block_delta' && j.delta && j.delta.text) { text += j.delta.text; onText && onText(j.delta.text); } } };
  try { for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }).replace(/\r/g, ''); drain(); } } finally { clearTimeout(tmo); }
  buf += '\n\n'; drain(); return text; }
const parseSpec = t => { const s = Kinema.partialJSON(String(t || '')); return s && Array.isArray(s.actors) && s.actors.length ? s : null; };
const check = spec => { try { const v = Kinema.validate(JSON.parse(JSON.stringify(spec))); return v.ok ? '' : (v.errors || []).slice(0, 5).join('；') || '沒通過檢查'; } catch (e) { return '場景格式錯誤'; } };
async function draw(job) {
  const base = job.edit ? [...B].reverse().find(x => x.kind === 'scene' && x.spec) : null;
  const it = addBoard({ kind: 'scene', title: job.req.slice(0, 30), req: job.req, subject: job.subject, spec: null });
  let user = base ? '在現有的動畫上修改，不是畫新的。要求：' + job.req + '\n\n現有的場景：\n' + JSON.stringify(base.spec) + '\n\n原本的演員與步驟照抄保留，只新增或修改要求裡說的那件事；新的動作加在 steps 最後面。輸出完整的新場景。' : '要講解的內容：' + job.req;
  const img = lastImg && Date.now() - lastImg.t < 600000 ? lastImg.data : '';
  const uc = img ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img } }, { type: 'text', text: '（上面是學生拍的照片）\n' + user }] : user;
  let st = null, broken = false;
  const mountNow = () => it.__mount && it.__mount.isConnected ? it.__mount : null;
  try {
    const m0 = mountNow(); if (m0) { m0.innerHTML = ''; st = Kinema.stream(m0, { theme: KT(), print: false }); }
    const text = await claude([{ role: 'user', content: uc }], ch => { if (broken || !st) return; try { st.push(ch); } catch (e) { broken = true; } });
    let spec = parseSpec(text), err = spec ? check(spec) : '不是合法的 JSON 場景';
    if (err) { const t2 = await claude([{ role: 'user', content: uc }, { role: 'assistant', content: text || '（空）' }, { role: 'user', content: '這份場景沒通過引擎檢查：' + err + '\n照訊息修正，只輸出修正後的完整 JSON 物件。' }]);
      spec = parseSpec(t2); err = spec ? check(spec) : '不是合法的 JSON 場景'; broken = true; if (err) throw new Error('這段動畫沒畫成功'); }
    if (spec.title) it.title = s2t(spec.title);
    it.spec = spec; save(it);
    const m = mountNow();
    if (m && st && !broken) { try { st.end(); m.closest('.bd').__player = st.player; } catch (e) { broken = true; } }
    if (m && (broken || !st)) { try { st && st.player && st.player.destroy(); } catch (e) {} m.innerHTML = ''; m.closest('.bd').__player = Kinema.play(m, JSON.parse(JSON.stringify(spec)), { theme: KT(), print: false }); }
  } catch (e) { console.warn('draw', e); it.__err = e.message || '動畫沒畫成功'; try { st && st.player && st.player.destroy(); } catch (x) {} const m = mountNow(); if (m) m.innerHTML = `<div class="busy">${esc(it.__err)}</div>`; }
}

/* ---------- 開始 ---------- */
window.__ntBack = () => { if (sheetOn) { closeSheet(); return true; } if ($('pLib').classList.contains('on')) { lib(false); return true; } if (at > 0) { show(at - 1, -1); return true; } return false; };
(async () => { await loadAll(); B = [{ kind: 'home' }]; show(0); setCap('', 'st'); micLabel(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); })();
window.NTL = { runTool, B: () => B, items: () => ITEMS, sysPrompt };
