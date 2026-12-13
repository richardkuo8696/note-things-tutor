/* 口袋家教（手機版）：只有問答與動畫。
   ・語音：Gemini Live。固定內容很小（短提示詞＋最多兩個工具），上下文壓在 8k token 內，程式不會自己催老師說話 → 每回合重送的量大約是主程式的二十分之一。
   ・動畫：老師呼叫 show（立刻回傳，不佔回合），由 Claude Sonnet 邊寫邊演 Kinema 場景。
   ・打字問（沒開語音時）：直接交給 Sonnet，字幕就是講解，完全不經過 Gemini。
   金鑰與主程式共用（同一個網址底下的 localStorage：ntut_key、ntut_claude_key、ntut_dbkey）。 */
(() => {
'use strict';
const VER = '1.7.0';
const NAT = window.NativePocket || null;   /* 包成 APK 時的外殼 */
const $ = id => document.getElementById(id);
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const s2t = t => { try { return window.S2T ? S2T.conv(String(t || '')) : String(t || ''); } catch (e) { return String(t || ''); } };
const K = window.Kinema;
try { if (K && /^https?:/.test(location.protocol)) K.threeUrl = '../vendor/three.min.js'; } catch (e) {}

/* ---------- 設定連結：#g=Gemini金鑰&c=Claude金鑰&k=課程資料鑰匙（只在網址 # 後面，不會送到伺服器） ---------- */
(() => { const h = location.hash.replace(/^#/, ''); if (!h) return; const p = new URLSearchParams(h); let hit = false;
  [['g', 'ntut_key'], ['c', 'ntut_claude_key'], ['k', 'ntut_dbkey']].forEach(([a, b]) => { const v = (p.get(a) || '').trim(); if (v) { LS.set(b, v); hit = true; } });
  if (hit) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} })();

/* ---------- 主題 ---------- */
const THEMES = [['deep', '深空', '#05070b'], ['paper', '方格紙', '#fbfbf8'], ['blueprint', '藍圖', '#0f3a68'], ['soft', '柔光', '#efecf7']];
function setTheme(t) { if (!THEMES.some(x => x[0] === t)) t = 'deep'; document.body.dataset.theme = t; LS.set('pk_theme', t);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = THEMES.find(x => x[0] === t)[2];
  try { NAT && NAT.theme(THEMES.find(x => x[0] === t)[2], t === 'deep' || t === 'blueprint'); } catch (e) {}
  [...$('themes').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t))); }
THEMES.forEach(([id, name]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tb'; b.dataset.t = id; b.textContent = name; b.onclick = () => setTheme(id); $('themes').append(b); });
setTheme(LS.get('pk_theme', LS.get('ntut_theme', 'deep')));

/* ---------- 小元件：狀態膠囊、一行字 ---------- */
let pillT = 0, pillAct = null;
function pill(t, o) { o = o || {}; const p = $('pill'); clearTimeout(pillT); pillAct = o.act || null; if (t) p.textContent = t; p.classList.toggle('err', !!(t && o.err)); p.classList.toggle('act', !!(t && o.act)); p.classList.toggle('busy', !!(t && o.ms === 0)); $('info').classList.toggle('show', !!t);
  if (t && o.ms !== 0) pillT = setTimeout(() => pill(''), o.ms || (o.err ? 5000 : 2200)); }
$('pill').onclick = () => { const f = pillAct; pill(''); if (f) f(); };
/* 畫面上不放字幕：語音時老師用講的，所以把場景裡每一步的字幕拿掉；爆開的粒子特效（burst）也一律不用 */
let capOff = false;
function clean(spec) { if (!spec || !Array.isArray(spec.steps)) return spec; spec.steps.forEach(st => { if (!st || typeof st !== 'object') return; if (capOff) delete st.caption;
    if (Array.isArray(st.do)) st.do = st.do.filter(a => !(a && typeof a === 'object' && ('burst' in a))); }); return spec; }
if (K) { const pj = K.partialJSON; K.__pj = pj; K.partialJSON = t => clean(pj(t)); try { if (K.verbs && K.verbs.burst) K.verbs.burst.compile = () => {}; } catch (e) {} }

/* ---------- 動畫記錄（每一題一張，可左右翻） ---------- */
let hist = []; try { hist = JSON.parse(LS.get('pk_hist', '[]')) || []; } catch (e) { hist = []; }
let at = hist.length - 1, player = null, layer = null;
function saveHist() { hist = hist.slice(-24); for (;;) { try { localStorage.setItem('pk_hist', JSON.stringify(hist)); break; } catch (e) { if (hist.length <= 1) break; hist.shift(); } } }
function nav() { $('prev').disabled = at <= 0; $('next').disabled = at >= hist.length - 1; $('empty').classList.toggle('gone', !!(hist.length || layer)); }
function newLayer() { const d = document.createElement('div'); d.className = 'layer'; $('stage').append(d); return d; }
function swapTo(d, p) { const old = layer, op = player; layer = d; player = p || null; requestAnimationFrame(() => d.classList.add('on'));
  if (old && old !== d) { old.classList.remove('on'); old.classList.add('out'); setTimeout(() => { try { op && op.destroy(); } catch (e) {} old.remove(); }, 300); } nav(); }
function fixSpec(spec) { /* 白底／全不透明色塊在深色主題會變成一大塊白：進引擎前先處理（主程式 keep_snip 的做法） */
  const W = /^(white|#fff|#ffffff|paper|bg|background)$/i, pale = c => c === 'ink' || c === 'grey';
  (spec.actors || []).forEach(a => { if (!a || typeof a !== 'object') return; if (a.color && W.test(String(a.color))) a.color = 'ink';
    if (/^(box|circle|polygon)$/.test(a.type)) { if (typeof a.fill === 'string') a.fill = W.test(a.fill) ? 0 : true; if (typeof a.fill === 'number') { if (a.fill > 1) a.fill = 1; if (a.fill > 0.18 && pale(a.color)) a.fill = 0.18; } }
    if (a.type === 'sprite' && Array.isArray(a.parts)) a.parts.forEach(p => { if (!p || typeof p !== 'object') return; if (p.stroke && W.test(String(p.stroke))) p.stroke = 'ink'; if (!p.fill) return; if (W.test(String(p.fill))) p.fill = 'ink';
      if (typeof p.fa !== 'number') p.fa = pale(p.fill) ? 0.15 : 0.3; else if (pale(p.fill) && p.fa > 0.18) p.fa = 0.18; }); });
  return spec; }
function show(i, opt) { if (i < 0 || i >= hist.length) return; at = i; const c = hist[i], d = newLayer(); let p = null;
  try { p = K.play(d, JSON.parse(JSON.stringify(c.spec)), { theme: 'auto', autoplay: !(opt && opt.still), print: false }); if (opt && opt.still) p.seek(p.duration); }
  catch (e) { console.warn('play', e); d.remove(); pill('這張動畫打不開', { err: 1 }); nav(); return; }
  swapTo(d, p); }
$('prev').onclick = () => show(at - 1); $('next').onclick = () => show(at + 1);
/* 點一下重播；左右滑翻頁（3D 場景拖曳時引擎會自己攔下，不會誤翻） */
(() => { const st = $('stage'); let d0 = null;
  st.addEventListener('pointerdown', e => { d0 = [e.clientX, e.clientY, performance.now()]; });
  st.addEventListener('pointerup', e => { if (!d0) return; const dx = e.clientX - d0[0], dy = e.clientY - d0[1], dt = performance.now() - d0[2]; d0 = null;
    if (e.target.closest('#chips')) return;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 600) { show(at + (dx < 0 ? 1 : -1)); return; }
    if (Math.hypot(dx, dy) < 8 && dt < 400) { if (aiOn || Player.busy()) { hush(); return; } if (player && e.target.tagName === 'CANVAS') { try { player.replay(); } catch (x) {} } } });
  st.addEventListener('pointercancel', () => { d0 = null; }); })();

/* ---------- Claude（Sonnet）寫動畫 ---------- */
const CM = 'claude-sonnet-5-5', PRICE = { i: 2, o: 10, cr: 0.2 };
const ckey = () => LS.get('ntut_claude_key', '').trim();
function addUsage(u) { if (!u) return; const usd = ((u.input_tokens || 0) * PRICE.i + (u.cache_creation_input_tokens || 0) * PRICE.i * 1.25 + (u.cache_read_input_tokens || 0) * PRICE.cr + (u.output_tokens || 0) * PRICE.o) / 1e6;
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); let all = {}; try { all = JSON.parse(LS.get('pk_usage', '{}')) || {}; } catch (e) {}
  const r = all[k] || { usd: 0, n: 0 }; r.usd += usd; r.n++; all = { [k]: r }; LS.set('pk_usage', JSON.stringify(all)); }
let SYS = '';
function drawSys() { if (SYS) return SYS; let cat = '';
  try { const d = K.describe(), c = K.catalog(); const fa = k => '- **' + k + '**' + c.actors[k].doc + '\n  ' + Object.keys(c.actors[k].props || {}).map(p => p + ': ' + c.actors[k].props[p]).join('；'), fv = k => '- **' + k + '** ' + c.verbs[k].doc + '\n  ' + Object.keys(c.verbs[k].args || {}).map(p => p + ': ' + c.verbs[k].args[p]).join('；');
    const A = Object.keys(c.actors).filter(k => !d.includes('**' + k + '**')), V = Object.keys(c.verbs).filter(k => !d.includes('**' + k + '**'));
    cat = d.replace(/- \*\*burst\*\*[^\n]*\n[^\n]*\n?/, '') + (A.length ? '\n\n## 演員：3D 立體（真的 3D，可拖曳旋轉）\n' + A.map(fa).join('\n') : '') + (V.length ? '\n\n## 動作：3D 立體\n' + V.map(fv).join('\n') : ''); } catch (e) { cat = ''; }
  SYS = `你是教學動畫的編劇。會有人給你一個要講解給大一學生的主題，你寫一份 Kinema 場景，由動畫引擎演出來。你只決定「有什麼演員、每一步發生什麼、一句字幕」；長相、排版、取景、物理、配色、不重疊都由引擎負責。

# 輸出格式（嚴格）
只輸出一個 JSON 物件：{"title":…,"actors":[…],"steps":[…]}，照這個順序寫（畫面會邊寫邊演）。不要任何說明文字，不要 markdown 程式碼框。
- JSON 字串裡的反斜線要寫兩個（TeX 的 \\frac 寫成 "\\\\frac"）。
- 一律繁體中文、台灣用語；專有名詞第一次出現可中英並列。

# 這是手機小螢幕
- 一個場景只講一件事。演員 3～6 個，步驟 3～6 步。寧可少，不要擠。
- 字少：title 12 字內；caption 一句話、18 字內；側欄最多一條式子加兩條重點。
- 你寫多少字，學生就等多久：省略預設值，整份以 300～800 字為目標。
- 不要自己算像素、不要給色碼（只用色名）、圖表類演員不要給 at。
- 先靜後動：第一步讓人看清楚有什麼，再開始動。會變的數值用 readout，不要寫死在文字裡。
- 讓引擎算：碰撞寫 collide、拋體寫 launch、訊號寫 signal，不要自己用 move 假裝。
- 題材沒有現成演員時用 sprite（給 SVG path）或 box／circle／line／text 組合。
- 學生要 3D／立體／可以轉的東西時，一定用 space3d。
- 風格要沉穩：不要用爆開、閃爍這類特效，東西平順地出現、移動、變化就好。

# 例
{"title":"角動量守恆：$I\\\\omega$ 不變","actors":[{"id":"g","type":"ground"},{"id":"s","type":"skater","at":[0,0]},{"id":"w","type":"readout","text":"$\\\\omega$ = {} 圈/秒","watch":"s.omega"}],"steps":[{"caption":"雙手張開：轉得慢","do":[{"show":"all"},{"spin":"s","dur":3,"omega":0.5}]},{"caption":"收手：轉得快","do":[{"spin":"s","arms":0,"dur":3}]}]}
{"title":"割線變切線","actors":[{"id":"ax","type":"axes","x":[-1,4],"y":[-1,9]},{"id":"f","type":"plot","fn":"x^2"},{"id":"s","type":"secant","a":1,"h":1.5}],"steps":[{"caption":"兩點連成割線"},{"caption":"h 越小，越接近切線","do":[{"set":"s","h":0.01,"dur":2.5}]}]}
{"title":"氣泡排序第一輪","actors":[{"id":"a","type":"array","values":[5,2,9,1]}],"steps":[{"caption":"相鄰兩個比大小","seq":true,"do":[{"compare":"a","i":0,"j":1},{"swap":"a","i":0,"j":1}]},{"caption":"最大的浮到最後","seq":true,"do":[{"compare":"a","i":1,"j":2},{"compare":"a","i":2,"j":3},{"swap":"a","i":2,"j":3},{"mark":"a","i":3,"color":"green"}]}]}

${cat}`;
  return SYS; }
class CErr extends Error {}
async function claude(messages, onText, max) { const o = max && typeof max === 'object' ? max : { max }; const k = ckey(); if (!k) throw new CErr('還沒填 Claude 金鑰');
  const ac = new AbortController(), tmo = setTimeout(() => ac.abort(), 45000);
  const body = { model: CM, max_tokens: o.max || 2600, stream: true, system: o.sys ? [{ type: 'text', text: o.sys }] : [{ type: 'text', text: drawSys(), cache_control: { type: 'ephemeral' } }], messages, output_config: { effort: o.effort || 'low' } };
  let r; try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ac.signal, headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) }); }
  catch (e) { clearTimeout(tmo); throw new CErr(e && e.name === 'AbortError' ? '動畫等太久了' : '連不到 Claude'); }
  if (!r.ok) { clearTimeout(tmo); let j = null; try { j = await r.json(); } catch (e) {} throw new CErr(r.status === 401 || r.status === 403 ? 'Claude 金鑰無效' : r.status === 429 ? 'Claude 忙線，稍後再試' : 'Claude 錯誤 ' + r.status + (j && j.error && j.error.message ? '：' + String(j.error.message).slice(0, 60) : '')); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '', stop = null; const usage = {};
  const ev = d => { let j; try { j = JSON.parse(d); } catch (e) { return; }
    if (j.type === 'message_start' && j.message && j.message.usage) Object.assign(usage, j.message.usage);
    else if (j.type === 'content_block_delta' && j.delta && j.delta.type === 'text_delta' && j.delta.text) { text += j.delta.text; if (onText) try { onText(j.delta.text); } catch (e) { console.warn(e); } }
    else if (j.type === 'message_delta') { if (j.delta && j.delta.stop_reason) stop = j.delta.stop_reason; if (j.usage) Object.assign(usage, j.usage); } };
  const drain = () => { let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).replace(/^ /, '')).join('\n'); if (d) ev(d); } };
  try { for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }).replace(/\r/g, ''); drain(); } }
  catch (e) { if (!text) throw new CErr(e && e.name === 'AbortError' ? '動畫等太久了' : '連不到 Claude'); }
  finally { clearTimeout(tmo); }
  buf += '\n\n'; drain(); addUsage(usage);
  if (stop === 'refusal') throw new CErr('Claude 拒絕了這個要求');
  return text; }
const parseSpec = t => { const s = K.partialJSON(String(t || '')); return s && Array.isArray(s.actors) && s.actors.length ? s : null; };
function check(spec) { try { const v = K.validate(JSON.parse(JSON.stringify(spec))); return v.ok ? '' : (v.errors || []).slice(0, 5).join('；') || '沒通過檢查'; } catch (e) { return '場景格式錯誤（' + e.message + '）'; } }

let drawN = 0, drawing = 0, lastJob = null;
/* job：{req 要畫什麼, q 學生的問題, edit 在現有動畫上修改, solo 沒有語音老師（字幕就是講解）} */
async function draw(job) { lastJob = job; const id = ++drawN; if (!ckey()) { pill('填 Claude 金鑰才有動畫', { err: 1, act: openSheet }); return; }
  drawing++; if (!job.auto) pill('畫動畫中…', { ms: 0 }); const base = job.edit && hist[at] ? hist[at] : null;
  let user = base ? '在現有的動畫上修改，不是畫新的。要求：' + job.req + '\n\n現有的場景（學生正在看）：\n' + JSON.stringify(base.spec) + '\n\n規則：原本的演員（id、type、位置、屬性）與步驟全部照抄保留，只新增或修改要求裡說的那一件事；新的動作加在 steps 最後面。輸出完整的新場景。' : '要講解的內容：' + job.req;
  if (job.auto) { const cur = hist[at] && layer ? JSON.stringify(hist[at].spec) : '';
    user = '學生剛才問：「' + (job.q || '（沒聽清楚）') + '」\n老師正在這樣回答：「' + job.said + '…」' + (cur && cur.length < 7000 ? '\n\n學生畫面上目前的動畫：\n' + cur : '') +
      '\n\n判斷後三選一：\n1. 這段是閒聊、道謝、打招呼、聽不清楚，或和目前畫面上的動畫講的是同一件事而且不需要改 → 只輸出 SKIP 這四個字母。\n2. 學生是要在目前的動畫上增加或修改（「再加…／把…改成…／讓它動」）→ 輸出修改後的完整場景：原本的演員與步驟照抄保留，只加他要的，新的動作放在 steps 最後；並在 JSON 最外層最後加 "edit":true。\n3. 其他情況 → 畫一個新場景，配合老師正在講的內容，把學生問的那件事演出來。'; }
  capOff = !job.solo;
  user += job.solo ? '\n\n這次沒有語音老師，字幕就是講解：步驟 4～7 步，每一步的 caption 用一句完整的話把道理講清楚（25 字內），從直覺講到結論。' : '\n\n有語音老師在講解，畫面上不放字幕：steps 裡不要寫 caption，只寫 do。';
  const d = newLayer(); let st = null, broken = false, shown = false, text = '', skip = false, seen = '';
  const reveal = () => { if (shown || id !== drawN) return; shown = true; swapTo(d, st && st.player); pill(''); };
  try {
    st = K.stream(d, { theme: 'auto', print: false, onstep: reveal });
    text = await claude([{ role: 'user', content: user }], ch => { if (skip || broken) return; if (job.auto && seen.length < 12) { seen += ch; const h = seen.replace(/^\s+/, ''); if (/^SKIP/i.test(h)) { skip = true; return; } if (h.length >= 4 && id === drawN) pill('畫動畫中…', { ms: 0 }); } try { st.push(ch); if (st.player && player !== st.player && shown) player = st.player; } catch (e) { broken = true; console.warn('stream', e); } });
    if (skip || (job.auto && /^\s*SKIP/i.test(text))) { log('draw', '不需要動畫'); try { st.player && st.player.destroy(); } catch (e) {} d.remove(); return; }
    let spec = parseSpec(text), err = spec ? check(spec) : '不是合法的 JSON 場景';
    if (err) { /* 自我修正一次：把引擎的錯誤訊息交回去 */
      console.warn('[scene] retry:', err); const t2 = await claude([{ role: 'user', content: user }, { role: 'assistant', content: text || '（空）' }, { role: 'user', content: '這份場景沒通過引擎檢查：' + err + '\n照訊息修正，只輸出修正後的完整 JSON 物件。' }]);
      spec = parseSpec(t2); err = spec ? check(spec) : '不是合法的 JSON 場景'; broken = true; if (err) throw new CErr('動畫沒畫成功'); }
    if (id !== drawN && !shown) { try { st.player && st.player.destroy(); } catch (e) {} d.remove(); return; }
    delete spec.answer; const asEdit = spec.edit === true && job.auto && hist[at]; delete spec.edit; fixSpec(spec); log('draw', (asEdit ? '修改：' : '新動畫：') + String(spec.title || '').slice(0, 30));
    let p = null;
    if (!broken && st.player) { try { st.end(); p = st.player; } catch (e) { broken = true; } }
    if (broken || !p) { try { st.player && st.player.destroy(); } catch (e) {} d.textContent = ''; p = K.play(d, JSON.parse(JSON.stringify(spec)), { theme: 'auto', print: false }); }
    const card = { q: job.q || job.req.slice(0, 60), spec, t: Date.now() };
    if ((base && hist[at] === base) || asEdit) hist[at] = card; else { hist.push(card); at = hist.length - 1; }
    saveHist();
    if (!shown) { shown = true; swapTo(d, p); } else { player = p; nav(); }
    pill('');
  } catch (e) { console.warn('draw', e); if (shown && layer === d) { layer = null; player = null; if (hist.length) show(Math.min(at, hist.length - 1), { still: 1 }); else nav(); }
    try { st && st.player && st.player.destroy(); } catch (x) {} d.remove();
    if (id === drawN) pill((e instanceof CErr ? e.message : '動畫沒畫成功') + '，點這裡重試', { err: 1, ms: 9000, act: () => draw(job) }); }
  finally { drawing--; } }

/* ---------- 課堂記錄（加密，和主程式同一把鑰匙；第一次查才下載） ---------- */
const KB = (() => { let kb = null, pend = null;
  const b64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  const on = () => !!LS.get('ntut_dbkey', '') && LS.get('pk_kb', '1') === '1';
  async function load() { if (kb) return kb; if (pend) return pend; pend = (async () => { const r = await fetch('db.enc'); if (!r.ok) throw new Error('db ' + r.status); const j = await r.json();
      const key = await crypto.subtle.importKey('raw', b64(LS.get('ntut_dbkey', '')), 'AES-GCM', false, ['decrypt']); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(j.iv) }, key, b64(j.ct));
      kb = JSON.parse(await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); return kb; })(); try { return await pend; } finally { pend = null; } }
  function grams(q) { q = String(q || '').toLowerCase(); const out = new Set(); q.split(/[\s,，、。]+/).filter(Boolean).forEach(w => { if (/^[\x00-\x7f]+$/.test(w)) { if (w.length > 1) out.add(w); } else for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2)); if (w.length === 1) out.add(w); }); return [...out]; }
  async function search(a) { let db; try { db = await load(); } catch (e) { console.warn(e); return '課堂記錄打不開（鑰匙不對或沒有網路）。照實跟學生說，用你自己的知識回答並說明是補充。'; }
    const terms = grams(a.query); if (!terms.length) return '請給關鍵字。'; const sub = String(a.subject || ''); const ks = db.filter(k => !sub || k.name.includes(sub) || sub.includes(k.name)); const use = ks.length ? ks : db;
    const pool = [].concat(...use.map(k => [{ src: k.name + ' 期末考資訊（00 總覽）', body: k.exam || '' }].concat(k.lessons.map(l => ({ src: k.name + ' 上課記錄 ' + l.id + ' ' + l.h, body: l.body }))).concat(k.docs.map(d => ({ src: k.name + ' 講義考古題 ' + d.h, body: d.body })))));
    const sc = pool.map(p => { const b = p.body.toLowerCase(); let s = 0, best = -1; terms.forEach(t => { let i = b.indexOf(t), c = 0; while (i >= 0 && c < 30) { c++; if (best < 0) best = i; i = b.indexOf(t, i + 1); } s += Math.min(c, 10) * (t.length > 2 ? 2 : 1); }); return { p, s, best }; }).filter(x => x.s > 0).sort((x, y) => y.s - x.s).slice(0, 2);
    if (!sc.length) return '記錄裡沒找到相關內容。照實跟學生說記錄裡沒有；要補充就說明是你自己的補充。';
    return sc.map(x => { const st = Math.max(0, x.best - 200); return '【' + x.p.src + '】\n' + x.p.body.slice(st, st + 900); }).join('\n\n'); }
  return { on, search }; })();

/* ---------- Gemini Live：語音問答 ----------
   分工：Sonnet 是大腦（決定怎麼教、排順序、寫動畫與每一步的講稿），Gemini 是開口的老師（照著講、簡單的插話自己答）。
   流程：老師呼叫 show／plan → 畫面立刻放上標題與重點（文字卡，來自老師這次呼叫，不另外花錢）→ 老師講銜接段，大腦同時在背景準備
        → 銜接段講完而且動畫也好了，才把動畫換上來並把步驟交給老師 → 動畫每一步等老師講到才往下播。
   等待期間不顯示任何「等待中」的提示。 */
const SUBJ = '微積分、普通物理、數位邏輯、計算機概論、英文、國文、程式設計實習、線性代數';
const BRAIN = '你是一對一家教的大腦。開口講話的是語音老師，你負責想清楚：從哪裡教起、順序怎麼排、用什麼最簡單的方式讓初學者學會。學生可能想學任何東西，不限科目。一律繁體中文、台灣用語。';
let PLAN = null; try { PLAN = JSON.parse(LS.get('pk_plan', 'null')); } catch (e) { PLAN = null; }
let V = null, vN = 0, cueT = 0, pumpT = 0;
const nrm = t => String(t || '').toLowerCase().replace(/[\s，。、！？!?,.：:；;「」『』（）()…~～\-]/g, '');
function sysPrompt() { const brain = !!ckey(); return `你是一對一語音家教，學生正在用手機問你問題，他可能想學任何東西。一律用繁體中文、台灣用語，口語自然。把他當初學者：先直覺、後公式，不跳步；不確定就說不確定。不要複述他的問題。${brain ? `
你有一個負責思考與畫面的夥伴。分工如下：
1. 閒聊、打招呼、是非題、一兩句就能講完的追問：你自己直接回答，不呼叫工具。
2. 他問了一個需要講解的問題，或要在目前的動畫上加東西、修改：開口之前先呼叫 show，同一個問題只呼叫一次。接著照工具的回覆做：先講銜接段，講完就停下來；之後你會收到「（畫面）」開頭的步驟，再照步驟的順序一步一步講，內容以步驟為準，用你自己的口語把每一步講清楚再講下一步。
3. 他想有系統地學一個主題（「教我…」「從頭學…」「幫我複習…」「我想學會…」）：先聊一兩句弄清楚他的程度和目標，然後呼叫 plan。收到規劃後照規劃一段一段教：每一段開始時呼叫 show 並填 section；一段教完問他一句有沒有問題，他說好再教下一段。
4. 他插話問的問題你沒有十足把握，或需要仔細推理、計算：呼叫 think，照它的回覆回答。
5. 絕對不要說「畫好了」「圖出來了」「我畫給你看」「請看畫面」「稍等一下」「接下來我們進入…」「現在來看第幾步」這類報幕或提到等待的話，直接講內容。
6. 同一句話只講一次；講過的內容不要換句話重說。沒有新的東西要講就安靜等他開口。他講到一半停下來想，不要搶話。` : `
1. 直接回答他最新這一句。先講一句結論，再用兩三句講為什麼；他追問才展開。一次不要講超過半分鐘。
2. 同一句話只講一次；講過的內容不要換句話重說。沒有新的東西要講就安靜等他開口。他講到一半停下來想，不要搶話。`}${KB.on() ? `
他問到「老師上課怎麼說／會考什麼／考試範圍／講義／考古題」時，先呼叫 search_notes 查他的課堂記錄再回答，並說出處（哪一科、第幾堂或哪份講義）。查不到就照實說；你自己補充的要說是補充。查完直接回答，查之前說過的話不要重複。可查科目：${SUBJ}。` : ''}`; }
function tools() { const t = [], S = (d, x) => Object.assign({ type: 'STRING', description: d }, x || {});
  if (ckey()) { t.push({ name: 'show', description: '他問了需要講解的問題時，開口之前先呼叫。畫面會先放上標題與重點；動畫與每一步的講法由夥伴準備好之後交給你。', parameters: { type: 'OBJECT', properties: { title: S('這一題的主題，12 字內'), points: { type: 'ARRAY', items: { type: 'STRING' }, description: '2～4 個關鍵詞或短句（每個 10 字內），先放在畫面上' }, req: S('要講解什麼，一兩句話'), edit: { type: 'BOOLEAN', description: '是在目前的動畫上增加或修改' }, section: { type: 'INTEGER', description: '照教學規劃上課時，這是第幾段' } }, required: ['title', 'req'] } });
    t.push({ name: 'plan', description: '他想有系統地學一個主題時呼叫：夥伴會排出從哪裡教起、分幾段、每段怎麼教的完整規劃。', parameters: { type: 'OBJECT', properties: { title: S('主題，12 字內'), need: S('他的需求、程度與目標，照他說的整理') }, required: ['title', 'need'] } });
    t.push({ name: 'think', description: '遇到沒有把握、或需要仔細推理計算的問題時，請夥伴想清楚再回答。', parameters: { type: 'OBJECT', properties: { question: S('要想清楚的問題，寫完整') }, required: ['question'] } }); }
  if (KB.on()) t.push({ name: 'search_notes', description: '查學生這學期的課堂記錄、講義、考古題與期末考資訊。', parameters: { type: 'OBJECT', properties: { query: { type: 'STRING', description: '關鍵字，用空白分開' }, subject: { type: 'STRING', description: '科目名稱（選用）' } }, required: ['query'] } });
  return t; }
/* 文字卡：銜接段期間畫面上的標題與重點 */
function cardLayer(title, pts, num) { const d = newLayer(); d.classList.add('card'); const h = document.createElement('h2'); h.textContent = s2t(title).slice(0, 24); d.append(h);
  pts = (pts || []).map(x => s2t(x).trim().slice(0, 22)).filter(Boolean).slice(0, 6);
  if (pts.length) { const ul = document.createElement(num ? 'ol' : 'ul'); pts.forEach((x, i) => { const li = document.createElement('li'); li.textContent = x; li.style.setProperty('--i', i); ul.append(li); }); d.append(ul); }
  swapTo(d, null); return d; }
const jparse = t => { t = String(t || ''); const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null; try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; } };
async function think(a) { if (!ckey()) return '（沒有夥伴可以問，照你自己的理解回答，不確定就說不確定。）';
  try { const ctx = V && V.says && V.says.length ? '\n目前正在教：' + V.says.join('／') : ''; const t = await claude([{ role: 'user', content: '學生問：' + String(a.question || '') + ctx + '\n\n用最簡單的方式回答，120 字內，先結論再理由，需要計算就把關鍵步驟寫出來。語音老師會照你的內容口頭回答，所以不要用符號排版。' }], null, { sys: BRAIN, max: 500 }); return s2t(t).trim().slice(0, 400) || '（沒有想出來，照實說不確定。）'; }
  catch (e) { return '（夥伴暫時連不上，照你自己的理解回答，不確定就說不確定。）'; } }
async function makePlan(v) { const t = await claude([{ role: 'user', content: '學生的原話：「' + v.q + '」\n老師整理的需求：' + String(v.a.need || v.a.title || '') + '\n\n排一份教學路線：從他已經會的地方接起，一段只教一件事，由淺到深，用最簡單的方式教會他。只輸出 JSON：{"title":"主題，12 字內","sections":[{"t":"段落標題，10 字內","goal":"這段學完會什麼，20 字內","how":"從哪個直覺、例子或比喻切入，40 字內"}]}，3～6 段。' }], null, { sys: BRAIN, max: 900, effort: 'medium' });
  const j = jparse(t); if (!j || !Array.isArray(j.sections) || !j.sections.length) throw new Error('規劃格式不對'); j.sections = j.sections.slice(0, 7).map(x => ({ t: s2t(x.t || '').slice(0, 20), goal: s2t(x.goal || '').slice(0, 40), how: s2t(x.how || '').slice(0, 80) })); j.title = s2t(j.title || v.a.title || '').slice(0, 24); return j; }
/* 語音模式的動畫：不邊寫邊演，整張準備好才交出來；每一步的 caption 是老師的講稿（不顯示） */
const rawSpec = t => { const s = K.__pj(String(t || '')); return s && Array.isArray(s.actors) && s.actors.length ? s : null; };
function layoutWarn(spec) { if (!((spec.actors || []).length >= 6 || (spec.steps || []).length >= 6 || (spec.actors || []).some(a => a && /3d/.test(String(a.type))))) return '';
  try { const v = K.validate(JSON.parse(JSON.stringify(spec))); return (v.warnings || []).filter(w => /擠|蓋|重疊|出界|超出/.test(w)).slice(0, 4).join('；'); } catch (e) { return ''; } }
async function getScene(v) { const a = v.a, key = nrm(a.req).slice(0, 80), base = a.edit && hist[at] ? hist[at] : null;
  if (!base) { const hit = hist.find(c => c.k && c.k === key && Array.isArray(c.says)); if (hit) { log('draw', '重用畫過的動畫：' + String(hit.spec.title || '').slice(0, 30)); return { spec: JSON.parse(JSON.stringify(hit.spec)), says: hit.says.slice(), key, reuse: hit }; } }
  const sec = PLAN && a.section >= 1 && PLAN.sections[a.section - 1] ? PLAN.sections[a.section - 1] : null;
  let user = '學生的原話：「' + (v.q || '（沒聽清楚）') + '」\n老師要講解的內容：' + String(a.req || a.title || '') + (sec ? '\n這是教學規劃「' + PLAN.title + '」的第 ' + a.section + ' 段「' + sec.t + '」：目標是' + sec.goal + '；教法：' + sec.how : '');
  if (base) user += '\n\n這是在現有的動畫上修改，不是畫新的。現有的場景（學生正在看）：\n' + JSON.stringify(base.spec) + '\n原本的演員（id、type、位置、屬性）與步驟全部照抄保留，只新增或修改他要的那一件事；新的動作加在 steps 最後面。輸出完整的新場景。';
  user += '\n\n你同時是這一段的教學設計者：決定用什麼最簡單的方式教會他，動畫和講稿要完全對得上。\n- 這個問題只做這一張動畫，要完整：steps 3～6 步，一步只講一件事，從直覺講到結論。\n- 每一步都要寫 caption：老師在這一步要講的內容（講稿重點，40 字內，講的就是這一步畫面上正在發生的事）。caption 不會顯示在畫面上，是給語音老師照著講的。\n- 動畫會停在每一步等老師講到才往下播，所以每一步的動作要短（3 秒內）。';
  let text = await claude([{ role: 'user', content: user }], null, { effort: 'medium', max: 3200 });
  let spec = rawSpec(text), err = spec ? check(spec) : '不是合法的 JSON 場景';
  if (err) { console.warn('[scene] retry:', err); text = await claude([{ role: 'user', content: user }, { role: 'assistant', content: text || '（空）' }, { role: 'user', content: '這份場景沒通過引擎檢查：' + err + '\n照訊息修正，只輸出修正後的完整 JSON 物件。' }], null, { max: 3200 }); spec = rawSpec(text); err = spec ? check(spec) : '不是合法的 JSON 場景'; if (err) throw new CErr('動畫沒畫成功'); }
  else { const w = layoutWarn(spec); /* 只有複雜的動畫才做畫後檢查，而且只在引擎真的發現擁擠／遮擋時才多花一次 */
    if (w) { log('draw', '複雜動畫檢查：' + w.slice(0, 60)); try { const t2 = await claude([{ role: 'user', content: user }, { role: 'assistant', content: text }, { role: 'user', content: '引擎排版檢查發現：' + w + '\n減少演員或文字、拆開擠在一起的東西，只輸出修正後的完整 JSON 物件（每一步仍要有 caption）。' }], null, { max: 3200 }); const s2 = rawSpec(t2); if (s2 && !check(s2)) spec = s2; } catch (e) {} } }
  if (!Array.isArray(spec.steps)) spec.steps = [];
  spec.steps = spec.steps.map(x => x && typeof x === 'object' ? x : {});
  const says = spec.steps.map(x => s2t(x.caption || '').slice(0, 90)); spec.steps.forEach(x => { delete x.caption; });
  delete spec.answer; delete spec.edit; const co = capOff; capOff = true; clean(spec); capOff = co; fixSpec(spec); log('draw', (base ? '修改：' : '新動畫：') + String(spec.title || '').slice(0, 30));
  return { spec, says, key, base }; }
function beginJob(kind, a) { if (V && !V.cued && !V.user && Date.now() - V.t0 < 40000) return '已經在準備了，不用再呼叫。把銜接段講完就停。';
  if (V) flushV(V);
  const v = V = { id: ++vN, kind, a, q: s2t(capU).trim() || lastQ || String(a.req || a.need || ''), t0: Date.now(), ready: false, fail: false, bridge: false, cued: false, user: false, res: null, p: null, says: [], acc: '', mark: 0, i: -1, due: [], rel: 0 };
  log('tool', kind + ' ' + String(a.title || '').slice(0, 30)); cardLayer(a.title || a.req || '', a.points); drawing++;
  (kind === 'plan' ? makePlan(v) : getScene(v)).then(r => { v.res = r; }, e => { console.warn(kind, e); v.fail = true; log('draw', '沒準備成功：' + String(e && e.message || e).slice(0, 60)); }).then(() => { drawing--; v.ready = true; if (v.late) { if (!v.fail && kind === 'show' && (V === v || !V)) mount(v, false); } else if (V === v) tryCue(); });
  return kind === 'plan' ? '好。現在先用三到五句回應他：說你理解的需求、問一句他目前的程度或最想先弄懂什麼；先不要開始教。講完就停。之後你會收到完整的教學規劃。'
    : '好。現在只講銜接段：三到五句、大約十五秒，把這一題和他剛學過的或已經會的東西接起來，講為什麼值得弄懂、等一下要注意哪個關鍵；先不要講答案的核心。講完就停，不要說你在等，不要提到畫面或動畫。之後你會收到「（畫面）」開頭的步驟，再照著講。'; }
function sendSys(t) { if (live && ws && ws.readyState === 1) { ws.send(JSON.stringify({ realtimeInput: { text: t } })); lastAct = Date.now(); log('cue', t.replace(/\n/g, ' ')); } }
function mount(v, cue) { const r = v.res, d = newLayer(), sp = JSON.parse(JSON.stringify(r.spec)); if (cue) sp.steps.forEach(x => { x.wait = 'cue'; }); let p;
  try { p = K.play(d, sp, { theme: 'auto', print: false }); } catch (e) { console.warn('play', e); d.remove(); return false; }
  swapTo(d, p); v.p = p; v.says = r.says;
  if (r.reuse && hist.includes(r.reuse)) at = hist.indexOf(r.reuse);
  else { const card = { q: (v.q || String(v.a.title || '')).slice(0, 60), spec: r.spec, says: r.says, k: r.key, t: Date.now() }; if (r.base && hist[at] === r.base) hist[at] = card; else { hist.push(card); at = hist.length - 1; } saveHist(); }
  nav(); return true; }
const TXTONLY = '（畫面）目前畫面上只有文字重點。直接用口頭把這一題講完整：先結論，再一步一步講為什麼。不要提到畫面。';
function tryCue() { clearTimeout(cueT); const v = V; if (!v || v.cued) return; if (!live) { endV(); return; }
  if (!v.bridge) return;
  if (v.user) { if (!v.ready) { cueT = setTimeout(tryCue, 300); return; } v.cued = true; if (!v.fail) { if (v.kind === 'plan') setPlan(v); else mount(v, false); } return; }   /* 他已經開口講別的：不再交代老師，動畫好了直接放上來 */
  if (nrm(capU).length > 1) { v.user = true; tryCue(); return; }
  if (aiOn || Player.busy() || turnOpen) { cueT = setTimeout(tryCue, 200); return; }
  if (!v.ready) { if (Date.now() - v.bridgeAt > 12000) { v.cued = true; v.late = true; sendSys(TXTONLY); } else cueT = setTimeout(tryCue, 250); return; }
  v.cued = true;
  if (v.fail) { sendSys(TXTONLY); return; }
  if (v.kind === 'plan') { setPlan(v); sendSys('（畫面）教學規劃排好了，畫面上是大綱「' + PLAN.title + '」：\n' + PLAN.sections.map((x, i) => (i + 1) + '. ' + x.t + '：' + x.goal + '（教法：' + x.how + '）').join('\n') + '\n現在用兩三句把整條路線講給他聽，然後問他從第 1 段開始可以嗎。之後每教一段先呼叫 show 並填 section，一次只教一段，照規劃的教法教。不要說「規劃好了」。'); return; }
  if (!mount(v, true)) { sendSys(TXTONLY); return; }
  const n = v.says.length;
  sendSys('（畫面）動畫已經在他的畫面上，共 ' + n + ' 步，會跟著你講的進度一步一步播：\n' + v.says.map((x, i) => (i + 1) + '. ' + (x || '（這一步自己看畫面變化，用一句話帶過）')).join('\n') + '\n現在照順序講：每一步用兩三句口語講清楚再講下一步，內容以上面為準。直接接著剛才的話講下去，不要說畫好了，不要說「第幾步」或「接下來看」。');
  clearInterval(pumpT); pumpT = setInterval(pump, 120); }
function setPlan(v) { PLAN = v.res; LS.set('pk_plan', JSON.stringify(PLAN)); log('plan', PLAN.title + '：' + PLAN.sections.map(x => x.t).join('／')); cardLayer(PLAN.title, PLAN.sections.map(x => x.t), true); }
/* 動畫跟著老師的話走：逐字稿比聲音早到，所以放行時間要加上還沒播完的聲音長度 */
function overlap(txt, cap) { cap = nrm(cap); txt = nrm(txt); if (cap.length < 4) return 0; let n = 0, m = 0; for (let i = 0; i < cap.length - 1; i++) { m++; if (txt.includes(cap.slice(i, i + 2))) n++; } return n / m; }
function narr(t) { const v = V; if (!v || !v.cued || !v.p || v.kind !== 'show') return; v.acc += t; const n = v.says.length;
  if (v.i < 0) { if (nrm(v.acc).length >= 2) adv(v); return; } if (v.i >= n - 1) return;
  const since = nrm(v.acc).length - v.mark, cur = nrm(v.says[v.i]), budget = Math.max(34, Math.min(110, cur.length * 2.2 + 10));
  if (since >= 12 && (since >= budget || overlap(v.acc.slice(-30), v.says[v.i + 1]) >= 0.5)) adv(v); }
function adv(v) { v.i++; v.mark = nrm(v.acc).length; v.due.push(performance.now() + Math.max(0, lead() - 350)); }
function pump() { const v = V; if (!v || !v.p || v.p.dead) { clearInterval(pumpT); return; } const p = v.p, n = v.says.length;
  if (v.rel >= n) { clearInterval(pumpT); return; }
  if (v.rel < v.due.length && performance.now() >= v.due[v.rel] && !p.playing) { v.rel++; try { p.next(); } catch (e) {} } }
function flushV(v) { if (!v || !v.p) return; const now = performance.now(); while (v.due.length < v.says.length) v.due.push(now); v.i = v.says.length - 1; }
function turnEnd(cut) { const v = V; if (!v) return;
  if (!v.bridge) { v.bridge = true; v.bridgeAt = Date.now(); if (cut) v.user = true; tryCue(); return; }
  if (v.cued && v.p && v.kind === 'show') { if (cut) flushV(v); else if (v.i >= 0) { const t = performance.now() + lead(); while (v.due.length < v.says.length) v.due.push(t); v.i = v.says.length - 1; } } }
function endV() { clearTimeout(cueT); const v = V; V = null; if (!v) return; if (v.p) { flushV(v); V = v; const iv = setInterval(() => { if (V !== v || v.rel >= v.says.length || v.p.dead) { clearInterval(iv); if (V === v) V = null; } }, 500); return; }
  if (layer && layer.classList.contains('card') && !(v.kind === 'plan' && v.cued)) { layer.classList.remove('on'); const d = layer; setTimeout(() => d.remove(), 300); layer = null; if (hist.length) show(Math.min(Math.max(at, 0), hist.length - 1), { still: 1 }); else nav(); } }
let ws = null, live = false, wantLive = false, setupOK = false, retries = 0, handle = null, pending = null, noVad = LS.get('pk_novad', '') === '1';
let skipAudio = false, spoke = 0, turnOpen = false, lastQ = '', audEnd = 0;
const lead = () => Math.max(0, audEnd - performance.now());
/* ---------- 診斷記錄：最近 150 筆（你說了什麼、老師說了什麼、打斷、重複、連線），設定裡可以複製出來 ---------- */
let LOG = []; try { LOG = JSON.parse(LS.get('pk_log', '[]')) || []; } catch (e) { LOG = []; }
function log(k, t) { const d = new Date(), p = n => String(n).padStart(2, '0'); LOG.push(p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + ' ' + k + ' ' + String(t || '').slice(0, 160)); if (LOG.length > 150) LOG = LOG.slice(-150); }
function saveLog() { LS.set('pk_log', JSON.stringify(LOG)); }
/* ---------- 重複保險：老師這一輪的開頭和前幾輪講過的一樣，而且你沒有說話 → 這一輪直接靜音（不另外通知老師，避免再多一輪） ---------- */
const Rep = (() => { const prev = []; const norm = t => String(t || '').replace(/[\s，。、！？!?,.：:；;「」『』（）()…~～\-]/g, '');
  return { hear() { if (skipAudio || norm(capU).length > 1) return; const m = norm(capM); if (m.length < 24 || m.length > 60) return; const head = m.slice(0, 24); if (!prev.some(p => p.includes(head))) return;
      log('repeat', '靜音重複的一輪：' + head); hush(); skipAudio = true; },
    done(m0, cut) { let m = norm(m0); if (cut) m = m.slice(0, Math.max(0, m.length - 30)); if (m.length >= 24) { prev.push(m); if (prev.length > 6) prev.shift(); } } }; })();
/* 點一下畫面：老師立刻停下來聽你說（這一輪剩下的聲音丟掉） */
function hush() { skipAudio = turnOpen; Player.flush(); audEnd = 0; if (V && !V.cued) V.user = true; else if (V) flushV(V); log('hush', '停下老師的聲音'); }
let actx = null, stream = null, proc = null, srcN = null, outNode = null, aiOn = false, aiOffT = 0, capU = '', capM = '', lastAct = 0, idleT = 0, wake = null, hiddenT = 0;
const sess = { in: 0, out: 0, turns: 0 };
function setAI(on) { clearTimeout(aiOffT); if (!on && aiOn) { aiOffT = setTimeout(() => setAI0(false), 450); return; } setAI0(on); }
function setAI0(on) { aiOn = on; document.body.classList.toggle('ai', on); if (on) lastAct = Date.now(); }
/* 播放：AudioWorklet 環形緩衝（音訊執行緒，畫動畫時不會斷音） */
const Player = (() => { let node = null, on = false, gain = null;
  async function init(c) { node = null; on = false; try { let u = 'worklet.js'; try { const r = await fetch('worklet.js'); if (r.ok) u = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' })); } catch (e) {} await c.audioWorklet.addModule(u); node = new AudioWorkletNode(c, 'tutor-play', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
      node.port.onmessage = e => { const m = e.data; if (m.t === 'on') { on = m.on; if (!on) setAI(false); } }; gain = c.createGain(); node.connect(gain); gain.connect(outNode || c.destination); return true; } catch (e) { console.warn('worklet', e); node = null; return false; } }
  function push(b64s, rate) { if (!node) return; const bin = atob(b64s), n = bin.length >> 1, f = new Float32Array(n); for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; }
    node.port.postMessage({ t: 'push', d: f, r: rate, pr: 1 }, [f.buffer]); on = true; setAI(true); }
  return { init, push, duck(v) { try { gain && gain.gain.setTargetAtTime(v, gain.context.currentTime, 0.025); } catch (e) {} }, get ok() { return !!node; }, busy: () => on, end() { node && node.port.postMessage({ t: 'end' }); }, flush() { node && node.port.postMessage({ t: 'flush' }); on = false; setAI0(false); }, reset() { try { node && node.disconnect(); gain && gain.disconnect(); } catch (e) {} node = null; gain = null; on = false; } }; })();
/* 回音消除：Chrome 只會扣掉經過 WebRTC／<audio> 播出的聲音，所以把老師的聲音繞一圈 RTCPeerConnection 再播，手機用喇叭才不會被自己的聲音打斷 */
const AEC = (() => { let el = null, pcs = [];
  async function setup() { try { teardown(); const dst = actx.createMediaStreamDestination(); const a = new RTCPeerConnection(), b = new RTCPeerConnection(); pcs = [a, b];
      a.onicecandidate = e => e.candidate && b.addIceCandidate(e.candidate); b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate);
      const got = new Promise((res, rej) => { b.ontrack = e => res(e.streams[0] || new MediaStream([e.track])); setTimeout(() => rej(new Error('aec timeout')), 2500); });
      dst.stream.getTracks().forEach(t => a.addTrack(t, dst.stream)); const off = await a.createOffer();
      off.sdp = off.sdp.replace(/a=fmtp:111 ([^\r\n]*)/, 'a=fmtp:111 $1;stereo=0;maxaveragebitrate=96000;useinbandfec=1');
      await a.setLocalDescription(off); await b.setRemoteDescription(off); const ans = await b.createAnswer(); await b.setLocalDescription(ans); await a.setRemoteDescription(ans);
      const st = await got; el = new Audio(); el.autoplay = true; el.playsInline = true; el.srcObject = st; await el.play(); outNode = dst; return true; } catch (e) { console.warn('AEC loopback off', e); teardown(); return false; } }
  function teardown() { pcs.forEach(p => { try { p.close(); } catch (e) {} }); pcs = []; if (el) { try { el.pause(); el.srcObject = null; } catch (e) {} el = null; } outNode = null; }
  return { setup, teardown }; })();
/* 插話閘門：老師講話時麥克風先不送出去（手機喇叭離麥克風很近，回音會讓老師被自己的聲音打斷而重講同一句），
   改在手機上自己判斷「是不是你在說話」，用「壓低音量測試」分辨：
   1. 麥克風突然比這段話的回音峰值大很多（連續 0.2 秒）→ 先把老師的音量壓到兩成；
   2. 如果那是回音，音量一壓麥克風收到的也會跟著掉 → 恢復音量、把門檻調高；
      如果壓低後麥克風還是一樣大聲 → 是你在說話：老師立刻停，把你剛剛那半秒連同接下來的聲音送出去。
   設定關掉「用說的插話」時就完全不收音，只能點畫面打斷。 */
function makeGate(env) { let peak = 0, hot = 0, state = 0, duckAt = 0, ref = 0, conf = 0, miss = 0, openUntil = 0, ring = [], pre = null, tail = 0, t0 = 0;
  const rms = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, a.length)); };
  const unduck = () => { if (state) { state = 0; env.duck(1); } };
  return { take() { const p = pre; pre = null; return p; }, get state() { return state; }, get peak() { return peak; },
    /* 回傳 true＝這一包送靜音 */
    feed(pcm, now) { now = now == null ? performance.now() : now; const r = rms(pcm), speaking = env.speaking();
      if (now < openUntil) { if (r > 0.02) openUntil = now + 900; return false; }           /* 你正在說話：照常送 */
      if (!speaking) { unduck(); hot = 0; t0 = 0; peak = 0; ring = []; return now < tail; }  /* 老師剛講完的 0.35 秒：喇叭餘音不送 */
      tail = now + 350; if (!env.voice()) return true;
      if (!t0) { t0 = now; peak = 0; hot = 0; }
      ring.push(pcm.slice()); if (ring.length > 6) ring.shift();
      if (state === 0) { const thr = Math.max(0.025, peak * 1.7);
        if (now - t0 >= 400 && r > thr) { if (++hot >= 2) { state = 1; duckAt = now; ref = thr; conf = miss = 0; env.duck(0.2); } }
        else { hot = 0; peak = Math.max(peak * 0.97, r); }
        return true; }
      if (now - duckAt < 140) return true;                                                  /* 等音量真的降下來 */
      if (r > ref * 0.75) conf++; else miss++;
      if (conf >= 2) { state = 0; env.duck(1); env.hush(); openUntil = now + 1200; tail = 0; pre = ring.slice(0, -1); ring = []; hot = 0; return false; }
      if (miss >= 2) { state = 0; env.duck(1); peak = Math.max(peak, ref / 1.7 * 1.35); hot = 0; }
      return true; } }; }
const Gate = makeGate({ speaking: () => aiOn || Player.busy(), voice: () => LS.get('pk_voicecut', '1') === '1', duck: v => Player.duck(v), hush: () => hush() });
function b64(buf) { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function sendPcm(f) { if (!live || !ws || ws.readyState !== 1) return; const o = new Int16Array(f.length); for (let k = 0; k < o.length; k++) { const v = Math.max(-1, Math.min(1, f[k])); o[k] = v < 0 ? v * 32768 : v * 32767; } ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(o.buffer), mimeType: 'audio/pcm;rate=16000' } } })); }
async function openAudio(mic) {
  try { actx = new AudioContext({ latencyHint: 'balanced' }); } catch (e) { actx = new AudioContext(); } try { await actx.resume(); } catch (e) {}
  if (mic) { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); await AEC.setup(); }
  if (!await Player.init(actx)) throw new Error('這個瀏覽器不支援語音播放');
  if (!mic) return;
  srcN = actx.createMediaStreamSource(stream); proc = new AudioWorkletNode(actx, 'tutor-mic', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  const mb = $('mic'); proc.port.onmessage = e => { const pcm = e.data.pcm; mb.style.setProperty('--lv', Math.min(1, e.data.peak * 3).toFixed(2)); if (!live) return;
    if (Gate.feed(pcm)) pcm.fill(0); else { const pre = Gate.take(); if (pre) for (const p of pre) sendPcm(p); } sendPcm(pcm); };
  srcN.connect(proc); }
const GM = () => LS.get('pk_gm_fb', '') || LS.get('ntut_model', 'gemini-4-live');
function connect() { const key = LS.get('ntut_key', '').trim(); setupOK = false;
  ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(key)); const my = ws;
  ws.onopen = () => { const gc = { responseModalities: ['AUDIO'] }, v = LS.get('ntut_voice', ''); if (v) gc.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: v } } };
    const setup = { model: 'models/' + GM(), generationConfig: gc, systemInstruction: { parts: [{ text: sysPrompt() }] }, ...(tools().length ? { tools: [{ functionDeclarations: tools() }] } : {}), inputAudioTranscription: {}, outputAudioTranscription: {},
      contextWindowCompression: LS.get('pk_cwc_off', '') ? { slidingWindow: {} } : { triggerTokens: '8000', slidingWindow: { targetTokens: '4000' } }, sessionResumption: handle ? { handle } : {} };
    if (!noVad) setup.realtimeInputConfig = { automaticActivityDetection: { prefixPaddingMs: 300, silenceDurationMs: 1000, startOfSpeechSensitivity: 'START_SENSITIVITY_LOW', endOfSpeechSensitivity: 'END_SENSITIVITY_LOW' } };
    my.gm = GM(); ws.send(JSON.stringify({ setup })); };
  ws.onmessage = async ev => { if (ws !== my) return; const t = typeof ev.data === 'string' ? ev.data : await ev.data.text(); let m; try { m = JSON.parse(t); } catch (e) { return; }
    if (m.setupComplete) { live = true; setupOK = true; retries = 0; document.body.classList.remove('conn'); document.body.classList.add('live'); $('mic').setAttribute('aria-label', '結束語音問答'); pill(stream ? '直接說話就好' : '已連線'); log('net', '連上 ' + my.gm + (handle ? '（續接）' : '')); lastAct = Date.now(); if (pending) { const p = pending; pending = null; setTimeout(() => sendText(p), 150); } return; }
    if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.resumable && m.sessionResumptionUpdate.newHandle) handle = m.sessionResumptionUpdate.newHandle;
    if (m.usageMetadata) { const u = m.usageMetadata; sess.in += u.promptTokenCount || 0; sess.out += (u.responseTokenCount || u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0); sess.turns++; }
    if (m.goAway) { log('net', '伺服器要求重連'); reconnect(); return; }
    if (m.toolCall && m.toolCall.functionCalls) { Player.end(); lastAct = Date.now(); const resp = await Promise.all(m.toolCall.functionCalls.map(async fc => { const a = fc.args || {}; let result;
        if (fc.name === 'search_notes') { pill('查課堂記錄…', { ms: 0 }); result = await KB.search(a); pill(''); log('tool', 'search_notes ' + String(a.query || '').slice(0, 30)); }
        else if (fc.name === 'show' || fc.name === 'plan') result = beginJob(fc.name, a);
        else if (fc.name === 'think') { log('tool', 'think ' + String(a.question || '').slice(0, 40)); result = await think(a); }
        else result = 'error: 沒有這個工具';
        return { id: fc.id, name: fc.name, response: { result } }; }));
      if (ws !== my) return; ws.send(JSON.stringify({ toolResponse: { functionResponses: resp } })); return; }
    const sc = m.serverContent; if (!sc) return;
    if (sc.interrupted) { Player.flush(); audEnd = 0; log('cut', '老師被打斷'); }
    if (sc.modelTurn && sc.modelTurn.parts) turnOpen = true;
    if (sc.modelTurn && sc.modelTurn.parts && !skipAudio) for (const p of sc.modelTurn.parts) if (p.inlineData && p.inlineData.data) { const r = +((p.inlineData.mimeType || '').match(/rate=(\d+)/) || [0, 24000])[1]; spoke++; audEnd = Math.max(performance.now(), audEnd) + p.inlineData.data.length * 0.375 / r * 1000; Player.push(p.inlineData.data, r); }
    if (sc.generationComplete || sc.turnComplete) Player.end();
    if (sc.inputTranscription && sc.inputTranscription.text) { capU += sc.inputTranscription.text; lastAct = Date.now(); }
    if (sc.outputTranscription && sc.outputTranscription.text) { capM += sc.outputTranscription.text; Rep.hear(); narr(sc.outputTranscription.text); }
    if (sc.turnComplete || sc.interrupted) { const u = s2t(capU).trim(), m2 = s2t(capM).trim(); if (u) log('you', u); if (m2) log('ai', m2); Rep.done(m2, !!sc.interrupted); if (u) lastQ = u; capU = ''; capM = ''; skipAudio = false; turnOpen = false; saveLog(); turnEnd(!!sc.interrupted); } };
  ws.onclose = ev => { if (ws !== my) return; live = false; ws = null; log('net', '斷線 ' + ev.code + ' ' + String(ev.reason || '').slice(0, 60)); saveLog(); const why = ev.reason || '', keyBad = /API key|key not valid|permission/i.test(why), quota = /quota|exhaust|rate/i.test(why);
    if (wantLive && !setupOK && ev.code !== 1000 && !keyBad && !quota) {
      if (!LS.get('pk_cwc_off', '') && /compress|window|trigger|token/i.test(why)) { LS.set('pk_cwc_off', '1'); setTimeout(connect, 300); return; }
      if (!noVad && /realtime|activity|silence|sensitivity/i.test(why)) { noVad = true; LS.set('pk_novad', '1'); setTimeout(connect, 300); return; }
      if (my.gm === 'gemini-4-live') { LS.set('pk_gm_fb', 'gemini-3.8-live'); setTimeout(connect, 300); return; } }
    if (wantLive && ev.code !== 1000 && retries < 3 && !keyBad && !quota) { retries++; document.body.classList.remove('live'); document.body.classList.add('conn'); pill('重新連線中…', { ms: 0 }); setTimeout(connect, 800); return; }
    const was = wantLive; stopAll(); if (was) pill(ev.code === 1000 ? '已結束' : keyBad ? 'Gemini 金鑰無效，點這裡設定' : quota ? 'Gemini 額度用完了，晚點再試' : '連線中斷（' + (why || ev.code).toString().slice(0, 40) + '）', ev.code === 1000 ? {} : { err: 1, act: keyBad ? openSheet : null }); }; }
function reconnect() { if (!ws) return; const old = ws; ws = null; try { old.close(1000); } catch (e) {} live = false; connect(); }
async function start(mic) { if (wantLive) return; if (!LS.get('ntut_key', '').trim()) { openSheet(); pill('先填 Gemini 金鑰', { err: 1 }); return; }
  wantLive = true; document.body.classList.add('conn'); pill(mic ? '開啟麥克風…' : '連線中…', { ms: 0 });
  try { await openAudio(mic); } catch (e) { console.warn(e); stopAll(); pill({ NotAllowedError: '麥克風被拒絕：到瀏覽器的網站設定改成允許', NotReadableError: '麥克風被別的 App 占用', NotFoundError: '找不到麥克風' }[e.name] || '語音打不開：' + (e.message || e.name), { err: 1, ms: 7000 }); return; }
  if (!wantLive) return; pill('連線中…', { ms: 0 }); handle = null; LS.set('pk_gm_fb', ''); retries = 0; sess.in = sess.out = sess.turns = 0; connect();
  try { NAT && NAT.awake(true); } catch (e) {}
  try { wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; }
  clearInterval(idleT); lastAct = Date.now(); idleT = setInterval(() => { if (live && !aiOn && !drawing && Date.now() - lastAct > 150000) { stopAll(); pill('太久沒說話，先掛斷了（省電也省錢）', { ms: 5000 }); } }, 5000); }
function stopAll() { wantLive = false; live = false; endV(); clearInterval(idleT); const w = ws; ws = null; try { w && w.close(1000); } catch (e) {} Player.flush(); Player.reset(); AEC.teardown();
  try { proc && proc.disconnect(); srcN && srcN.disconnect(); } catch (e) {} proc = srcN = null; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } if (actx) { try { actx.close(); } catch (e) {} actx = null; }
  try { NAT && NAT.awake(false); } catch (e) {} try { wake && wake.release(); } catch (e) {} wake = null; pending = null; capU = capM = ''; setAI0(false); document.body.classList.remove('live', 'conn'); $('mic').setAttribute('aria-label', '開始語音問答'); $('mic').style.removeProperty('--lv'); }
function sendText(t) { if (live && ws && ws.readyState === 1) { ws.send(JSON.stringify({ realtimeInput: { text: t } })); capU = t; lastAct = Date.now(); } else pending = t; }
$('mic').onclick = () => { if (wantLive) { stopAll(); pill('已結束'); } else start(true); };
document.addEventListener('visibilitychange', () => { clearTimeout(hiddenT); if (document.hidden) { if (wantLive) hiddenT = setTimeout(() => { if (document.hidden && wantLive) stopAll(); }, 45000); }
  else if (wantLive && !wake) navigator.wakeLock && navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {}); });

/* ---------- 打字問 ---------- */
function ask(t) { t = String(t || '').trim(); if (!t) return;
  if (wantLive) { sendText(t); return; }          /* 語音開著：交給老師（會出聲） */
  if (ckey()) { draw({ req: t, q: t.slice(0, 80), solo: true }); return; }   /* 沒開語音：只用 Sonnet，字幕就是講解 */
  if (LS.get('ntut_key', '').trim()) { pending = t; start(false); return; }  /* 只有 Gemini 金鑰：連線用聲音回答（不開麥克風） */
  openSheet(); pill('先填金鑰', { err: 1 }); }
function openAsk() { $('ask').classList.add('show'); $('scrim').classList.add('show'); setTimeout(() => $('q').focus(), 30); }
function closeAsk() { $('ask').classList.remove('show'); if (!$('sheet').classList.contains('show')) $('scrim').classList.remove('show'); $('q').blur(); }
$('kb').onclick = openAsk;
$('ask').onsubmit = e => { e.preventDefault(); const t = $('q').value; $('q').value = ''; closeAsk(); ask(t); };
$('chips').onclick = e => { const b = e.target.closest('button'); if (b) ask(b.textContent); };
/* 鍵盤跳出時把打字列頂在鍵盤上方（不支援 resizes-content 的瀏覽器） */
if (window.visualViewport) { const vv = visualViewport, f = () => { $('ask').style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px'; }; vv.addEventListener('resize', f); vv.addEventListener('scroll', f); }

/* ---------- 設定 ---------- */
function usageText() { let u = null; try { const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); u = (JSON.parse(LS.get('pk_usage', '{}')) || {})[k]; } catch (e) {}
  return '動畫（Claude Sonnet）：本月約 US$' + (u ? u.usd.toFixed(u.usd < 1 ? 3 : 2) + '，' + u.n + ' 次' : '0') + '。' + (sess.turns ? '這次語音（Gemini）：' + sess.turns + ' 回合，輸入 ' + sess.in.toLocaleString() + '、輸出 ' + sess.out.toLocaleString() + ' token。' : '語音用量在連線後顯示。'); }
function kbText() { return LS.get('ntut_dbkey', '') ? '開著時，問「老師怎麼說、會考什麼」老師會先查你的上課記錄與講義再回答。下次連線生效。' : '這台裝置還沒有課程資料的鑰匙：用「設定連結」從電腦帶過來，或開一次家教主程式的解鎖連結。'; }
function openSheet() { closeAsk(); $('gkey').value = LS.get('ntut_key', ''); $('ckey').value = LS.get('ntut_claude_key', ''); $('voice').value = LS.get('ntut_voice', '');
  $('barge').checked = LS.get('pk_voicecut', '1') === '1'; $('kbOn').checked = KB.on(); $('kbOn').disabled = !LS.get('ntut_dbkey', ''); $('kbMsg').textContent = kbText(); $('usage').textContent = usageText(); $('ver').textContent = '口袋家教 ' + VER + (hist.length ? '・已存 ' + hist.length + ' 張動畫' : '');
  $('sheet').classList.add('show'); $('scrim').classList.add('show'); }
function closeSheet() { if (!$('sheet').classList.contains('show')) return; let g = $('gkey').value.trim(), c = $('ckey').value.trim();
  { const m = [g, c].find(v => /[#?&](g|c|k)=/.test(v)); if (m) { const p = new URLSearchParams(m.replace(/^[^#?]*[#?]/, '')); g = (p.get('g') || '').trim() || (g === m ? '' : g); c = (p.get('c') || '').trim() || (c === m ? '' : c); const k = (p.get('k') || '').trim(); if (k) LS.set('ntut_dbkey', k); pill('設定連結已套用'); } }
  g ? LS.set('ntut_key', g) : LS.del('ntut_key'); c ? LS.set('ntut_claude_key', c) : LS.del('ntut_claude_key');
  LS.set('ntut_voice', $('voice').value); LS.set('pk_kb', $('kbOn').checked ? '1' : '0'); LS.set('pk_voicecut', $('barge').checked ? '1' : '0'); $('sheet').classList.remove('show'); $('scrim').classList.remove('show'); emptyHint(); }
$('gear').onclick = openSheet; $('done').onclick = closeSheet; $('scrim').onclick = () => { closeAsk(); closeSheet(); };
addEventListener('keydown', e => { if (e.key === 'Escape') { closeAsk(); closeSheet(); } });
$('share').onclick = async () => { const p = new URLSearchParams(); const g = $('gkey').value.trim(), c = $('ckey').value.trim(), k = LS.get('ntut_dbkey', ''); if (g) p.set('g', g); if (c) p.set('c', c); if (k) p.set('k', k);
  if (![...p.keys()].length) { $('shareMsg').textContent = '這台裝置還沒有金鑰可以帶。'; return; } const url = location.origin + location.pathname + '#' + p.toString(); let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { try { const a = document.createElement('textarea'); a.value = url; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } catch (x) {} }
  $('shareMsg').textContent = ok ? '已複製。傳給自己（例如 LINE Keep），在手機點開一次就設定好了。連結含金鑰，不要給別人。' : '複製失敗，請再按一次。'; };
$('logCopy').onclick = async () => { const txt = '口袋家教 ' + VER + (NAT ? '（安裝版）' : '（網頁版）') + '\n' + LOG.join('\n'); let ok = false; try { if (NAT && NAT.copy) { NAT.copy(txt); ok = true; } } catch (e) {}
  if (!ok) try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) { try { const a = document.createElement('textarea'); a.value = txt; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } catch (x) {} }
  $('logCopy').textContent = ok ? '已複製，貼給 Claude' : '複製失敗'; setTimeout(() => { $('logCopy').textContent = '複製診斷記錄'; }, 2500); };
$('wipe').onclick = () => { if ($('wipe').dataset.sure !== '1') { $('wipe').dataset.sure = '1'; $('wipe').textContent = '再按一次確定清除'; setTimeout(() => { $('wipe').dataset.sure = ''; $('wipe').textContent = '清除動畫記錄'; }, 3000); return; }
  hist = []; at = -1; LS.del('pk_hist'); try { player && player.destroy(); } catch (e) {} if (layer) layer.remove(); layer = null; player = null; nav(); $('wipe').dataset.sure = ''; $('wipe').textContent = '清除動畫記錄'; $('ver').textContent = '口袋家教 ' + VER; };
function emptyHint() { const g = !!LS.get('ntut_key', '').trim(), c = !!ckey(); $('emptyP').textContent = g || c ? '按麥克風直接問，或按鍵盤打字' : '第一次用：先按右邊的設定填金鑰'; $('chips').style.display = c ? '' : 'none'; }

/* ---------- 安裝與離線 ---------- */
let bip = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; $('inst').style.display = ''; });
$('inst').onclick = async () => { if (!bip) return; const e = bip; bip = null; $('inst').style.display = 'none'; try { await e.prompt(); } catch (x) {} };
if (!NAT && 'serviceWorker' in navigator && /^https:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});

/* 安裝版：外殼告訴網頁系統列／瀏海的寬度與螢幕圓角半徑（CSS px）。畫面鋪滿整個螢幕，光暈順著圓角走；known=0 表示系統查不到圓角，用常見的 28px */
window.__pkInsets = (t, r, b, l, rad, known) => { const st = document.documentElement.style; st.setProperty('--st', t + 'px'); st.setProperty('--sr', r + 'px'); st.setProperty('--sb', b + 'px'); st.setProperty('--sl', l + 'px'); st.setProperty('--cr', (rad > 0 ? rad : known ? 0 : 28) + 'px'); };
window.__pkBack = () => { if ($('sheet').classList.contains('show')) { closeSheet(); return true; } if ($('ask').classList.contains('show')) { closeAsk(); return true; } return false; };
/* APK 內附課程資料鑰匙（簽章前才放進安裝檔，不在公開的 repo 裡） */
if (NAT && !LS.get('ntut_dbkey', '')) fetch('key.txt').then(r => r.ok ? r.text() : '').then(t => { t = t.trim(); if (/^[\w-]{20,}$/.test(t)) LS.set('ntut_dbkey', t); }).catch(() => {});
/* ---------- 啟動 ---------- */
emptyHint(); nav();
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
if (hist.length) show(hist.length - 1, { still: 1 });
setTimeout(() => { try { K.warm && K.warm(); } catch (e) {} }, 2500);
window.__pk = { get V() { return V; }, get plan() { return PLAN; }, makeGate, draw, ask, show, get hist() { return hist; }, get at() { return at; }, get live() { return live; }, sys: sysPrompt, tools, drawSys };
})();
