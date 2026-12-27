/* 語言層（12/27 Richard：多國語言測試版，先放英文）。說明在 lang/README.md。
   只在 en.html 這類「語言頁」載入，正式版的頁面和程式一個字都不改。
   做法：程式照樣寫中文，畫到畫面上之前換成 LX.ui（字典）裡的字。
   - 查法：整句 → 句型（{} 是會變的部分）→ 拆成一段一段都查得到才換。查不到就保留原文，不亂換。
   - 你打的字、筆跡、筆記內容、數學式不碰（SKIP）。
   - 程式會讀畫面上的字來判斷（例如按鈕上是不是「繼續」），所以讀的時候還給它原本的中文。
   - title、aria-label 是程式和樣式找按鈕用的名字，留原文；滑鼠停著時才暫時換成翻譯。 */
(() => {
  const LX = window.__LX; if (!LX || window.__lx) return;
  const CJ = /[\u3400-\u9fff]/, ENG = /engine(\.html)?$/.test(location.pathname)   /* 網站上會把 .html 拿掉 */;
  /* 圖裡字典沒有的字，請便宜的模型翻過一次就記在這台裝置（nt_lx_語言） */
  const AK = 'nt_lx_' + LX.code; let ADD = {}; try { ADD = JSON.parse(localStorage.getItem(AK) || '{}'); } catch (e) {} for (const k in ADD) if (LX.ui[k] === undefined) LX.ui[k] = ADD[k];
  const D = new Map(Object.entries(LX.ui)), PUN = LX.punct || {}, memo = new Map();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /* 句型：依第一個固定字分桶，開頭就是 {} 的另外放 */
  const pats = [], pat = (z, e) => { const fix = z.split('{}'); pats.push({ z, e, fix, w: fix.join('').length, key: fix.reduce((a, b) => b.length > a.length ? b : a, ''), re: null }); };
  for (const [z, e] of D) if (z.includes('{}') && CJ.test(z)) pat(z, e); pats.sort((a, b) => b.w - a.w);
  /* 片段：以第一個字找，長的優先 */
  const frag = new Map(); for (const z of D.keys()) if (!z.includes('{}') && z.length <= 60) { const c = z.trim()[0]; if (!frag.has(c)) frag.set(c, []); frag.get(c).push(z.trim()); }
  for (const l of frag.values()) l.sort((a, b) => b.length - a.length);
  const FD = new Map(); for (const [z, e] of D) if (!z.includes('{}')) { const k = z.trim(); if (!FD.has(k) || z === k) FD.set(k, e); }
  const punct = s => s.replace(/[，。、；：！？（）「」『』《》〈〉【】　・～＝＋－＜＞]/g, c => PUN[c] !== undefined ? PUN[c] : c);
  const fill = (e, g) => { let i = 0; return e.replace(/\{(\d*)\}/g, (m, n) => { const v = g[n === '' ? i++ : +n]; return v === undefined ? '' : v; }); };
  const join = p => { let o = ''; for (const x of p) { if (!x) continue; if (o && /[A-Za-z0-9%)’”"]$/.test(o) && /^[A-Za-z0-9(“"]/.test(x.t) && (x.f || x.pf)) o += ' '; o += x.t; } return o; };
  function cover(s, deep) {   /* 從左到右，每一段中文都要查得到，才整句換掉 */
    const n = s.length, best = new Array(n + 1).fill(null); best[n] = { c: 0, nx: -1 };
    for (let i = n - 1; i >= 0; i--) { const ch = s[i]; let b = null;
      const l = frag.get(ch); if (l) for (const f of l) { if (!s.startsWith(f, i)) continue; const r = best[i + f.length]; if (r && (!b || r.c + 1 < b.c)) b = { c: r.c + 1, nx: i + f.length, f }; }
      if (ch === '「' && deep < 3) { const j = s.indexOf('」', i); if (j > 0 && best[j + 1]) { const c = best[j + 1].c + 1.5; if (!b || c < b.c) b = { c, nx: j + 1, q: s.slice(i + 1, j) }; } }
      if (!CJ.test(ch) && best[i + 1] && (!b || best[i + 1].c <= b.c - 1)) b = { c: best[i + 1].c, nx: i + 1, r: ch };
      best[i] = b; }
    if (!best[0]) return null; const out = []; let i = 0, k = 0, raw = ''; const fl = () => { if (raw) { out.push({ t: punct(raw) }); raw = ''; } };
    while (i < n) { const b = best[i]; if (b.r !== undefined) raw += b.r; else { fl(); if (b.f) { out.push({ t: FD.get(b.f), f: 1 }); k++; } else out.push({ t: '“' + (T(b.q, deep + 1) || b.q) + '”', f: 1 }); } i = b.nx; }
    fl(); for (let q = 1; q < out.length; q++) out[q].pf = out[q - 1].f; if (k > 9 && n < 40) return null; return join(out).replace(/ {2,}/g, ' '); }
  function look(s, deep) {
    if (D.has(s)) return D.get(s); if (FD.has(s)) return FD.get(s);
    const sp = s.replace(/\s+/g, ' '); if (sp !== s && FD.has(sp)) return FD.get(sp);
    if (s.length > 400) return null;
    for (const p of pats) { if (p.w < 1 || !s.includes(p.key)) continue; if (!p.re) p.re = new RegExp('^' + p.fix.map(esc).join('([\\s\\S]*?)') + '$'); const m = s.match(p.re); if (!m) continue;
      let bad = false; const g = m.slice(1).map(x => { if (!CJ.test(x)) return punct(x); const y = deep < 3 ? T(x, deep + 1) : null; if (y == null || CJ.test(y)) { if (!/[「“]$/.test(s.slice(0, s.indexOf(x))) && x.length > 24) bad = true; return x; } return y; }); if (bad) continue;
      /* 句型裡會變的部分有查不到的中文：只有固定的字夠多才用（例如「已刪除「我的筆記」」） */
      if (g.some(x => CJ.test(x)) && p.w < 3) continue; return fill(p.e, g); }
    return cover(s, deep); }
  function T(s, deep) { if (typeof s !== 'string' || !CJ.test(s)) return null; const k = s; if (!deep && memo.has(k)) return memo.get(k);
    const a = s.match(/^\s*/)[0], b = s.match(/\s*$/)[0], c = s.slice(a.length, s.length - b.length); let r = null; try { r = look(c, deep || 0); } catch (e) {}
    if (r != null) r = a + r + b; if (!deep) { if (memo.size > 6000) memo.clear(); memo.set(k, r); if (LX.miss && c.length < 160 && (r == null || CJ.test(r))) LX.miss(c); } return r; }
  const tr = s => { const r = T(s); return r == null ? s : r; };

  /* ---------- 畫面 ---------- */
  const SKIP = 'textarea,[contenteditable]:not([contenteditable="false"]),.katex,script,style,noscript,[data-nolang]' + (LX.skip ? ',' + LX.skip : '');
  const orig = new WeakMap();   /* 換過的文字節點 → { zh, en } */
  const P = Node.prototype, tc = Object.getOwnPropertyDescriptor(P, 'textContent'), cd = Object.getOwnPropertyDescriptor(CharacterData.prototype, 'data'), nv = Object.getOwnPropertyDescriptor(P, 'nodeValue');
  const it = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText'); let any = 0;
  const doText = n => { const v = cd.get.call(n); if (!CJ.test(v)) return; const o = orig.get(n); if (o && o.en === v) return; const p = n.parentElement; if (!p || p.closest(SKIP)) return; const e = T(v); if (e == null || e === v) return; orig.set(n, { zh: v, en: e }); any++; cd.set.call(n, e); };
  const doAttr = e => { const v = e.getAttribute('placeholder'); if (v && CJ.test(v)) { const r = T(v); if (r != null && r !== v) e.setAttribute('placeholder', r); } const d = e.getAttribute('data-placeholder'); if (d && CJ.test(d)) { const r = T(d); if (r != null) e.setAttribute('data-placeholder', r); } if (e.localName === 'optgroup' || e.localName === 'option') { const l = e.getAttribute('label'); if (l && CJ.test(l)) { const r = T(l); if (r != null) e.setAttribute('label', r); } } };
  const walk = r => { if (r.nodeType === 3) { doText(r); return; } if (r.nodeType !== 1 && r.nodeType !== 9 && r.nodeType !== 11) return; if (r.nodeType === 1) { if (r.localName === 'script' || r.localName === 'style') return; doAttr(r); }
    const w = document.createTreeWalker(r, 5, { acceptNode: x => x.nodeType === 1 && (x.localName === 'script' || x.localName === 'style') ? 2 : 1 }); let n; const l = []; while ((n = w.nextNode())) if (n.nodeType === 3) l.push(n); else if (n.hasAttribute('placeholder') || n.hasAttribute('data-placeholder') || n.hasAttribute('label')) doAttr(n); l.forEach(doText); };
  const mo = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') doText(m.target); else if (m.type === 'attributes') doAttr(m.target); else m.addedNodes.forEach(walk); } });
  const watch = root => { mo.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'data-placeholder', 'label'] }); walk(root); };
  watch(document);
  { const as = Element.prototype.attachShadow; Element.prototype.attachShadow = function (o) { const r = as.call(this, o); watch(r); return r; }; }
  /* 程式讀畫面上的字：還給它中文 */
  const back = (el, v) => { if (!any || !v || v.length > 4000) return v; let hit = false, o = ''; const w = document.createTreeWalker(el, 4); let n; while ((n = w.nextNode())) { const x = orig.get(n), d = cd.get.call(n); if (x && x.en === d) { hit = true; o += x.zh; } else o += d; } return hit ? o : v; };
  if (!ENG) {
    const own = n => { const x = orig.get(n), d = cd.get.call(n); return x && x.en === d ? x.zh : d; };
    Object.defineProperty(P, 'textContent', { configurable: true, enumerable: true, get() { if (this.nodeType === 3) return own(this); const v = tc.get.call(this); return this.nodeType === 1 || this.nodeType === 11 ? back(this, v) : v; }, set(v) { tc.set.call(this, v); } });
    Object.defineProperty(HTMLElement.prototype, 'innerText', { configurable: true, enumerable: true, get() { const v = it.get.call(this); if (!any || !v || v.length > 4000) return v; const c = this.childNodes; if (c.length === 1 && c[0].nodeType === 3) { const x = orig.get(c[0]); return x && x.en === cd.get.call(c[0]) ? x.zh : v; } return v; }, set(v) { it.set.call(this, v); } });
    Object.defineProperty(CharacterData.prototype, 'data', { configurable: true, enumerable: true, get() { return this.nodeType === 3 ? own(this) : cd.get.call(this); }, set(v) { cd.set.call(this, v); } });
    Object.defineProperty(P, 'nodeValue', { configurable: true, enumerable: true, get() { return this.nodeType === 3 ? own(this) : nv.get.call(this); }, set(v) { nv.set.call(this, v); } });
    /* 滑鼠提示：停著才換，離開或按下就換回來 */
    let tip = null; const put = () => { if (tip) { if (tip.el.getAttribute('title') === tip.en) tip.el.setAttribute('title', tip.zh); tip = null; } };
    addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || !e.target.closest) return; const el = e.target.closest('[title]'); if (tip && tip.el === el) return; put(); if (!el) return; const zh = el.getAttribute('title'), en = T(zh); if (en) { el.setAttribute('title', en); tip = { el, zh, en }; } }, true);
    addEventListener('pointerdown', put, true); addEventListener('pointerout', e => { if (tip && !tip.el.contains(e.relatedTarget)) put(); }, true);
    for (const k of ['alert', 'confirm', 'prompt']) { const f = window[k]; window[k] = function (m, ...r) { return f.call(window, tr(String(m)), ...r); }; }
  }
  /* 日期用這個語言的寫法 */
  for (const k of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) { const f = Date.prototype[k]; Date.prototype[k] = function (l, ...r) { return f.call(this, /^zh/.test(String(l || '')) ? LX.locale : l, ...r); }; }
  /* 畫在畫布上的字，和量字寬 */
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C) for (const k of ['fillText', 'strokeText', 'measureText']) { const f = C.prototype[k]; C.prototype[k] = function (s, ...r) { return f.call(this, typeof s === 'string' ? tr(s) : s, ...r); }; }
  document.documentElement.lang = LX.code;

  /* 檢查用：畫面上看得到、還沒換掉的中文（lang/test/look.js） */
  const left = () => { const o = new Set(), w = document.createTreeWalker(document.documentElement, 4); let n; while ((n = w.nextNode())) { const v = cd.get.call(n), p = n.parentElement; if (CJ.test(v) && p && !/^(script|style|noscript|template)$/.test(p.localName) && (!p.checkVisibility || p.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) o.add(v.trim()); } document.querySelectorAll('[placeholder]').forEach(e => { const v = e.getAttribute('placeholder'); if (CJ.test(v) && e.checkVisibility()) o.add(v); }); document.querySelectorAll('*').forEach(e => { for (const k of ['::before', '::after']) { const c = getComputedStyle(e, k).content; if (CJ.test(c) && e.checkVisibility()) o.add('CSS ' + k + ' ' + c + ' ' + (e.id || e.className)); } }); return [...o]; };
  window.__lx = { code: LX.code, T, tr, left };

  /* ---------- 圖（engine.html 裡）：字一建立就換好，位置才量得準 ---------- */
  if (ENG) {
    const html = s => typeof s === 'string' && CJ.test(s) ? s.replace(/(^|>)([^<>]*)(?=<|$)/g, (m, a, t) => CJ.test(t) ? a + tr(t) : m) : s;
    Object.defineProperty(P, 'textContent', { configurable: true, enumerable: true, get: tc.get, set(v) { tc.set.call(this, typeof v === 'string' && this.localName !== 'style' && this.localName !== 'script' ? tr(v) : v); } });
    for (const E of [Element.prototype]) { const d = Object.getOwnPropertyDescriptor(E, 'innerHTML'); Object.defineProperty(E, 'innerHTML', { configurable: true, enumerable: true, get: d.get, set(v) { d.set.call(this, html(v)); } }); }
    const ih = Element.prototype.insertAdjacentHTML; Element.prototype.insertAdjacentHTML = function (p, h) { return ih.call(this, p, html(h)); };
    const ct = Document.prototype.createTextNode; Document.prototype.createTextNode = function (s) { return ct.call(this, tr(String(s))); };
    /* 字典沒有的：集中起來請外層翻，翻好記住，畫面上的也換掉。數字換成 {}，下次別的數字也通用 */
    const want = new Set(), asked = new Set(); let tm = 0, runs = 0;
    LX.miss = c => { const k = c.replace(/\d+(?:\.\d+)?/g, '{}'); if (asked.has(k) || /\{\}\{\}/.test(k)) return; asked.add(k); want.add(k); clearTimeout(tm); tm = setTimeout(ask, 900); };
    const ask = async () => { const f = window.parent !== window && parent.__lx && parent.__lx.fill, l = [...want].slice(0, 40); if (!f || !l.length || runs++ > 12) return; l.forEach(x => want.delete(x)); let r = null; try { r = await f(l); } catch (e) {} if (!r) return;
      for (const z in r) { D.set(z, r[z]); if (z.includes('{}')) pat(z, r[z]); else { FD.set(z, r[z]); const a = frag.get(z[0]) || []; a.push(z); a.sort((x, y) => y.length - x.length); frag.set(z[0], a); } } memo.clear(); walk(document); if (want.size) tm = setTimeout(ask, 300); };
    return; }
  /* 外層：請 Haiku 翻圖裡的字。只翻圖的字（老師畫的內容），你的筆記、檔名不會送出去 */
  window.__lx.fill = async l => { const B = window.__mixBr; if (!B || !B.claude || localStorage.getItem('nt_lx_fill') === '0') return null;
    const r = await B.claude({ model: 'claude-haiku-5-5', max_tokens: 3000, system: [{ type: 'text', text: 'Translate labels of teaching figures from Chinese to ' + LX.name + '. Keep each as short as the original, use the standard term of the subject, keep every {} (a number) in the same order, keep symbols and units. Reply with one JSON object: {"original": "translation", ...}, nothing else.' }], messages: [{ role: 'user', content: JSON.stringify(l) }] });
    const m = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join('').match(/\{[\s\S]*\}/); if (!m) return null; const o = JSON.parse(m[0]), ok = {}, n = s => s.split('{}').length;
    for (const z of l) if (typeof o[z] === 'string' && o[z] && !CJ.test(o[z]) && n(z) === n(o[z])) ok[z] = o[z]; try { const a = JSON.parse(localStorage.getItem(AK) || '{}'); Object.assign(a, ok); const k = Object.keys(a); if (k.length > 3000) k.slice(0, k.length - 3000).forEach(x => delete a[x]); localStorage.setItem(AK, JSON.stringify(a)); } catch (e) {} return ok; };

  /* ---------- 圖的畫面換成這個語言的那一份 ---------- */
  const eng = u => typeof u === 'string' ? u.replace(/mixa\/engine\.html/, 'mixa/' + LX.code + '.engine.html') : u;
  { const d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src'); Object.defineProperty(HTMLIFrameElement.prototype, 'src', { configurable: true, enumerable: true, get: d.get, set(v) { d.set.call(this, eng(v)); } });
    const sa = HTMLIFrameElement.prototype.setAttribute; HTMLIFrameElement.prototype.setAttribute = function (k, v) { return sa.call(this, k, k === 'src' ? eng(v) : v); }; }

  const V = window.__LXV; if (!V) return; Object.assign(window.__lx, V.make({ T, tr, CJ }));

  /* ---------- 老師的聲音：設定的「教法」下面點一個就試聽並換上 ---------- */
  const VK = 'qw_voice_' + LX.code, VL = V.voices.flatMap(g => g[1]), vget = () => { let v = ''; try { v = localStorage.getItem(VK) || ''; } catch (e) {} return VL.some(n => V.voiceId(n) === v) ? v : V.voiceId(VL[0]); };
  window.__lx.voice = vget; let vac = null, vh = null, vsrc = [];
  const vstop = () => { if (vh) try { vh.cancel(); } catch (e) {} vh = null; vsrc.forEach(x => { try { x.stop(); } catch (e) {} }); vsrc = []; document.querySelectorAll('.lxV button').forEach(b => { b.classList.remove('busy'); }); };
  const vtry = b => { vstop(); const B = window.__mixBr, Q = B && B.qtts && B.qtts(), L = window.__triLive; if (!Q || (L && L.readyState === 1)) return;   /* 正在上課：只換聲音，下一句就用新的 */
    vac = vac || new (window.AudioContext || window.webkitAudioContext)(); vac.resume(); let at = 0, got = 0; b.classList.add('busy'); Q.close(); let me = null;
    me = vh = Q.begin(a => { if (me && vh !== me) return; got = 1; const s = atob(a), k = s.length >> 1, f = new Float32Array(k); for (let i = 0; i < k; i++) { let v = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; } if (!k) return; const u = vac.createBuffer(1, k, 24000), x = vac.createBufferSource(); u.copyToChannel(f, 0); x.buffer = u; x.connect(vac.destination); at = Math.max(at, vac.currentTime + 0.05); x.start(at); at += u.duration; vsrc.push(x); },
      () => { if (vh !== me) return; vh = null; setTimeout(() => { if (!vh) b.classList.remove('busy'); }, got ? Math.max(0, (at - vac.currentTime) * 1000) : 0); }); vh.text(V.sample, true); vh.end(); };
  const vui = () => { document.querySelectorAll('.mxTeachBlk').forEach(h => { if (h.querySelector('.lxV')) return; if (!document.getElementById('lxVcss')) { const c = document.createElement('style'); c.id = 'lxVcss'; c.textContent = '.lxV{margin-top:12px;padding-top:12px;border-top:1px solid rgba(127,127,127,.25)}.lxV i{display:block;font-style:normal;font-size:12px;opacity:.65;margin:8px 0 6px}.lxV div{display:flex;flex-wrap:wrap;gap:8px}html body .lxV.lxV .lxVg button{all:unset;box-sizing:border-box;min-height:44px;padding:0 18px;border-radius:22px;display:inline-flex;align-items:center;font-size:15px;font-weight:500;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));transition:scale .15s}html body .lxV.lxV .lxVg button:active{scale:.96}html body .lxV.lxV .lxVg button.on:not(#_#_#_#_){font-weight:600;background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important}html body .lxV.lxV .lxVg button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}html body .lxV.lxV .lxVg button.busy{animation:lxVb 1s ease-in-out infinite alternate}@keyframes lxVb{to{opacity:.45}}'; document.head.appendChild(c); }
      const d = document.createElement('div'); d.className = 'lxV'; const t = document.createElement('b'); t.textContent = tr('老師的聲音'); d.appendChild(t);
      V.voices.forEach(([g, l]) => { const i = document.createElement('i'), w = document.createElement('div'); i.textContent = g; w.className = 'lxVg'; l.forEach(n => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.v = V.voiceId(n); b.setAttribute('aria-pressed', String(b.dataset.v === vget())); b.classList.toggle('on', b.dataset.v === vget());
        b.onclick = e => { e.preventDefault(); try { localStorage.setItem(VK, b.dataset.v); } catch (x) {} document.querySelectorAll('.lxV button').forEach(o => { const on = o.dataset.v === b.dataset.v; o.classList.toggle('on', on); o.setAttribute('aria-pressed', String(on)); }); vtry(b); }; w.appendChild(b); }); d.append(i, w); }); h.appendChild(d); }); };
  if (V.voices && /learn|phone/.test(location.pathname)) setInterval(vui, 1200);

  /* ---------- 老師：每次請 Claude 都在最後加一段「用這個語言」 ---------- */
  const f0 = window.fetch; window.fetch = function (u, o) {
    try { const url = typeof u === 'string' ? u : (u && u.url) || ''; if (o && typeof o.body === 'string' && /\/claude\/|api\.anthropic\.com/.test(url) && /"messages"/.test(o.body)) { const b = JSON.parse(o.body), s = V.system(b); if (s) { b.system = typeof b.system === 'string' ? b.system + '\n\n' + s : (Array.isArray(b.system) ? b.system : []).concat([{ type: 'text', text: s }]); o = Object.assign({}, o, { body: JSON.stringify(b) }); } } } catch (e) {}
    return f0.call(this, u, o); };
  /* ---------- 聽寫：告訴千問學生講這個語言 ---------- */
  const s0 = WebSocket.prototype.send; WebSocket.prototype.send = function (d) {
    if (typeof d === 'string' && d.length < 60000 && /"(asr|continue-task)"/.test(d)) try { const j = JSON.parse(d), p = j.payload || {}; if (p.task === 'asr') { p.parameters = p.parameters || {}; p.parameters.language_hints = V.hints; } const c = (p.input || {}).context; if (Array.isArray(c)) c.forEach(m => (m.content || []).forEach(x => { if (m.role === 'user' && x.text) x.text = V.asrContext(x.text); })); d = JSON.stringify(j); } catch (e) {}
    return s0.call(this, d); };
})();
