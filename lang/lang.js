/* 語言層（12/27 Richard：多國語言測試版，先放英文）。說明在 lang/README.md。
   只在 en.html 這類「語言頁」載入，正式版的頁面和程式一個字都不改。
   做法：程式照樣寫中文，畫到畫面上之前換成 LX.ui（字典）裡的字。
   - 查法：整句 → 句型（{} 是會變的部分）→ 拆成一段一段都查得到才換。查不到就保留原文，不亂換。
   - 你打的字、筆跡、筆記內容、數學式不碰（SKIP）。
   - 程式會讀畫面上的字來判斷（例如按鈕上是不是「繼續」），所以讀的時候還給它原本的中文。
   - title、aria-label 是程式和樣式找按鈕用的名字，留原文；滑鼠停著時才暫時換成翻譯。 */
(() => {
  const LX = window.__LX; if (!LX || window.__lx) return;
  const CJ = /[\u3400-\u9fff]/, ENG = /engine\.html/.test(location.pathname);
  const D = new Map(Object.entries(LX.ui)), PUN = LX.punct || {}, memo = new Map();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /* 句型：依第一個固定字分桶，開頭就是 {} 的另外放 */
  const pats = []; for (const [z, e] of D) if (z.includes('{}') && CJ.test(z)) { const fix = z.split('{}'); pats.push({ z, e, fix, w: fix.join('').length, key: fix.reduce((a, b) => b.length > a.length ? b : a, ''), re: null }); }
  pats.sort((a, b) => b.w - a.w);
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
    if (r != null) r = a + r + b; if (!deep) { if (memo.size > 6000) memo.clear(); memo.set(k, r); if (r == null && LX.miss) LX.miss.add(c); } return r; }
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
    return; }

  /* ---------- 圖的畫面換成這個語言的那一份 ---------- */
  const eng = u => typeof u === 'string' ? u.replace(/mixa\/engine\.html/, 'mixa/' + LX.code + '.engine.html') : u;
  { const d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src'); Object.defineProperty(HTMLIFrameElement.prototype, 'src', { configurable: true, enumerable: true, get: d.get, set(v) { d.set.call(this, eng(v)); } });
    const sa = HTMLIFrameElement.prototype.setAttribute; HTMLIFrameElement.prototype.setAttribute = function (k, v) { return sa.call(this, k, k === 'src' ? eng(v) : v); }; }

  const V = window.__LXV; if (!V) return; Object.assign(window.__lx, V.make({ T, tr, CJ }));

  /* ---------- 老師：每次請 Claude 都在最後加一段「用這個語言」 ---------- */
  const f0 = window.fetch; window.fetch = function (u, o) {
    try { const url = typeof u === 'string' ? u : (u && u.url) || ''; if (o && typeof o.body === 'string' && /\/claude\/|api\.anthropic\.com/.test(url) && /"messages"/.test(o.body)) { const b = JSON.parse(o.body), s = V.system(b); if (s) { b.system = typeof b.system === 'string' ? b.system + '\n\n' + s : (Array.isArray(b.system) ? b.system : []).concat([{ type: 'text', text: s }]); o = Object.assign({}, o, { body: JSON.stringify(b) }); } } } catch (e) {}
    return f0.call(this, u, o); };
  /* ---------- 聽寫：告訴千問學生講這個語言 ---------- */
  const s0 = WebSocket.prototype.send; WebSocket.prototype.send = function (d) {
    if (typeof d === 'string' && d.length < 60000 && /"(asr|continue-task)"/.test(d)) try { const j = JSON.parse(d), p = j.payload || {}; if (p.task === 'asr') { p.parameters = p.parameters || {}; p.parameters.language_hints = V.hints; } const c = (p.input || {}).context; if (Array.isArray(c)) c.forEach(m => (m.content || []).forEach(x => { if (m.role === 'user' && x.text) x.text = V.asrContext(x.text); })); d = JSON.stringify(j); } catch (e) {}
    return s0.call(this, d); };
})();
