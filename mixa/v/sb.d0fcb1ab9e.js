/* 分鏡引擎（Storyboard Engine）實驗原型
   模型只寫「每一格要出現哪些面板、面板裡是什麼（用它最熟的語言：LaTeX、Mermaid、ABC 樂譜、SMILES、SPICE 網表、函數式子…）」
   引擎負責：各語言的成熟繪圖器 → 自動貼合邊界 → 螢幕空間排版（保證不疊、字夠大）→ 兩格之間自動補動畫（同一個東西平滑移動、新東西一筆一筆畫出）→ 上屏前檢查。 */
(function () {
  /* 畫面大小：預設 1280×800；外層可用 ?w=&h= 指定（MIX A：跟著畫板的長寬比，整個畫板就是一頁大畫面）。沒有字幕（nosub=1）時下方不用留字幕區 */
  const QS = new URLSearchParams(location.search), szW = v => Math.max(560, Math.min(2600, +v || 1280)), szH = v => Math.max(400, Math.min(2000, +v || 800)); let W = szW(QS.get('w')), H = szH(QS.get('h'));
  const AREA = { x: 28, y: 74, w: W - 56, h: H - 74 - (QS.get('nosub') === '1' ? 40 : 126) }, PAD = 14;
  const setSize = (w, h) => { W = szW(w); H = szH(h); AREA.w = W - 56; AREA.h = H - 74 - (QS.get('nosub') === '1' ? 40 : 126); stage.style.setProperty('width', W + 'px', 'important'); stage.style.setProperty('height', H + 'px', 'important'); };
  const MIN_FONT = 18, SOFT_MIN = 16, MAX_SCALE = 2.4, ACC = '#e0662b', INK = '#111';
  const stage = document.getElementById('stage'), hl = document.getElementById('hl'), sub = document.getElementById('sub');
  const meas = document.createElement('div'); meas.style.cssText = 'position:absolute;left:-9000px;top:0;visibility:hidden'; document.body.appendChild(meas);
  const SB = window.SB = { time: 0, tweens: [], panels: new Map(), frames: [], fi: -1, issues: [], dropped: [], log: [], done: false };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  /* 出現、描線用「先快後慢」（一開始就看得到東西在動，同樣秒數感覺更快更俐落）；搬移、縮放維持前後都慢 */
  const out = t => 1 - Math.pow(1 - t, 3);
  /* 彈出：先快、稍微衝過頭一點點再回來（新東西「放上去」的手感）；搬移：快出慢停（比前後都慢的 ease 俐落） */
  /* 一群有字的東西同時從 a 滑到 b：起點、終點都不相疊，半路卻疊在一起的有哪些。回傳同一類（名字冒號前相同）的全部 */
  const crossing = L => { const mid = (q, p) => { const f = n => q.a[n] + (q.b[n] - q.a[n]) * p; return { left: f('left'), top: f('top'), width: f('width'), height: f('height') }; }, hit = (m, n) => { const w = Math.min(m.left + m.width, n.left + n.width) - Math.max(m.left, n.left), h = Math.min(m.top + m.height, n.top + n.height) - Math.max(m.top, n.top); return w > 0 && h > 0 ? w * h / Math.min(m.width * m.height, n.width * n.height) : 0; };
    if (L.length < 4 || L.length > 60) return null; const P = [0, .25, .5, .75, 1].map(p => L.map(q => mid(q, p))), bad = new Set(); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hit(P[0][i], P[0][j]) < .05 && hit(P[4][i], P[4][j]) < .05 && [1, 2, 3].some(t => hit(P[t][i], P[t][j]) > .2)) { bad.add(i); bad.add(j); }
    if (bad.size < 2) return null; const pre = k => String(k).split(':')[0], K = new Set([...bad].map(i => pre(L[i].k))); if (window.__XN) window.__XN.push([...K]); return new Set(L.filter(q => K.has(pre(q.k))).map(q => q.e)); };
  /* 彈簧（12/29 Richard：要非常連貫、絲滑、Q 彈）
     根因：以前搬移、彈出的曲線第一格就是最高速（像被踢一腳），然後拖很長的尾巴慢慢停；沒有起步，也沒有回彈，所以看起來硬。
     現在一律用真的彈簧：從靜止起步 → 加速 → 稍微過頭 → 停穩。z＝阻尼（越小越 Q），k＝整段時間裡彈簧走多快。
       glide 圖裡的東西搬家、變形（過頭約 3%）　slide 整張卡片（幾乎不過頭，不會撞到旁邊）　back 長條、天平這種「高低有意義」的（約 5%）
       pop 放上去的小東西（約 15%）　pen 描線、寫字（不過頭） */
  const spring = (z, k) => { const N = 240, w = k * Math.sqrt(Math.max(1e-6, 1 - z * z)), T = new Float64Array(N + 2), f = p => z >= 1 ? 1 - Math.exp(-k * p) * (1 + k * p) : 1 - Math.exp(-z * k * p) * (Math.cos(w * p) + z * k / w * Math.sin(w * p)), e = 1 - f(1);
    for (let i = 0; i <= N; i++) { const p = i / N; T[i] = f(p) + e * p * p * p; } T[N + 1] = 1; return p => { if (!(p > 0)) return 0; if (p >= 1) return 1; const x = p * N, i = x | 0; return T[i] + (T[i + 1] - T[i]) * (x - i); }; };
  const glide = spring(.74, 10), slide = spring(.88, 9.5), back = spring(.68, 9.5), pop = spring(.52, 13), pen = spring(1, 7.5), calm = spring(1, 9);
  /* 換格那一瞬要量幾十個東西的舊位置、新位置。量一個、改一個，瀏覽器每次都得重排 → 平板上會頓一下。
     HOLD 開著的時候，起始狀態先記著，等全部量完再一次寫進去（12/26） */
  let HOLD = null; const flush = () => { const h = HOLD; HOLD = []; h.forEach(f => f(0)); };
  function tween(dur, fn, delay = 0, ez) { SB.tweens.push({ t0: SB.time + delay, dur, fn, ez }); if (HOLD) HOLD.push(fn); else fn(0); }
  SB.advance = function (dt) {
    const steps = Math.max(1, Math.round(dt / (1 / 30)));
    for (let k = 0; k < steps; k++) { SB.time += dt / steps; tick(); }
  };
  /* 省電（12/26）：人切到筆記頁時，上課畫面只是被外層設成看不見，圖裡的動作和計時還是一秒跑六十次。
     看不見就把所有圖停在原地、計時放慢（換格要跟著聲音走，不能全停）；同一格放很久也停，換格或回來再接著動。 */
  const REST = { at: 0, hid: false, on: false, next: 0, woke: 0 };
  SB.wake = () => { REST.woke = SB.time; };   /* 並排、轉向把圖重畫過：從現在重新算「放很久」。以前沿用舊的時間，新的圖一畫好就被停住，題目卡停在淡入的第一格（全透明），一直看不到（12/28） */
  SB.hidden = () => { const n = performance.now(); if (n - REST.at < 400) return REST.hid; REST.at = n; let h = document.hidden; try { for (let w = window; !h && w !== w.parent && w.frameElement; w = w.parent) { const c = w.parent.getComputedStyle(w.frameElement); h = c.visibility === 'hidden' || c.display === 'none'; } } catch (e) { /* 不同網域看不到外層：當成看得見 */ } return (REST.hid = h); };
  /* 這張圖自己的動作演到第幾秒為止；有一直循環的（電流、水波）就是 Infinity。等著被叫起來的示範不算 */
  const sec9 = v => { const m = /^\s*(\d*\.?\d+)(ms|s)?\s*$/.exec(v || ''); return m ? +m[1] / (m[2] === 'ms' ? 1000 : 1) : NaN; };
  const smilEnd = v => { let end = 0; for (const a of v.querySelectorAll('animate,animateMotion,animateTransform,set')) { const b = a.getAttribute('begin') || '0s'; if (b === 'indefinite') continue; const t = sec9(b.replace(/^-/, '')), n = a.getAttribute('repeatCount'), d = sec9(a.getAttribute('dur')) || 0; if (!isFinite(t) || n === 'indefinite') return Infinity; end = Math.max(end, t + d * (+n || 1)); } return end; };
  function rest() { const F = SB.frames[SB.fi], st = document.getElementById('stage'); if (!st) return; const on = SB.hidden() || !!(F && F.__t0 != null && SB.time > Math.max(F.__t0, REST.woke > SB.time ? 0 : REST.woke) + Math.max(isFinite(F.dur) ? F.dur : 0, 14) + 8); if (on !== REST.on) st.classList.toggle('rest', on); else if (SB.time < REST.next && SB.time > REST.next - 1) return; REST.on = on; REST.next = SB.time + .5;
    for (const v of st.querySelectorAll('svg')) { if (v.ownerSVGElement || !v.pauseAnimations || !v.querySelector('animate,animateMotion,animateTransform,set')) continue; const off = v.animationsPaused();
      /* 動作都演完的圖也要停：瀏覽器不管有沒有東西在動，時間軸開著就一秒重算六十次 */ if (v.__end == null) v.__end = smilEnd(v); const stop = on || v.getCurrentTime() > v.__end + .3 && !(v.__demo > SB.time); if (stop && !off) v.pauseAnimations(); else if (!stop && off) v.unpauseAnimations(); } }
  function tick() {
    const cur = SB.tweens; SB.tweens = []; const keep = cur.filter(tw => { if (SB.time < tw.t0) return true;   /* 還沒開始的（排隊等著一筆一筆畫的）不要每格重寫樣式：建立時已經設好起點，每格重寫會讓整頁重算樣式 */ const p = Math.min(1, (SB.time - tw.t0) / tw.dur); tw.fn((tw.ez || ease)(p)); return p < 1; }); SB.tweens = keep.concat(SB.tweens);
    rest(); const f = SB.frames[SB.fi];
    if (!SB.done && (SB.fi < 0 || SB.time >= f._end)) { if (SB.fi + 1 < SB.frames.length) enterFrame(SB.fi + 1); else SB.done = true; }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) { if (/^on/i.test(k) || (/href$/i.test(k) && /^\s*javascript:/i.test(String(attrs[k])))) continue; e.setAttribute(k, attrs[k]); } if (parent) parent.appendChild(e); return e; };
  /* ---------- 安全（12/20 稽核）：模型寫的東西只能是「圖」和「算式」，不能變成會執行的程式 ----------
     根因：以前模型寫的 SVG 直接塞進 innerHTML、只用正規式刪雙引號的 on…=""（單引號、沒引號都能繞過），算式直接丟 new Function；
     而引擎和 App 同網域，模型被講義或對話裡夾帶的內容誘導寫出一段程式，就能讀走登入通行證。
     現在：SVG 先在不會執行任何東西的文件裡解析，只留白名單標籤與屬性；算式只准數字、運算子、括號、已知函式與變數名。 */
  const SVG_OK = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'textpath', 'defs', 'marker', 'lineargradient', 'radialgradient', 'stop', 'pattern', 'clippath', 'mask', 'use', 'symbol', 'title', 'desc', 'image', 'style', 'filter', 'fegaussianblur', 'feoffset', 'feblend', 'fecolormatrix', 'fecomposite', 'feflood', 'femerge', 'femergenode', 'fedropshadow', 'femorphology', 'feturbulence', 'fedisplacementmap',
    /* 12/20 檢查：模型自畫圖常用 SMIL 讓東西動（球滾、指針轉），352 清洗時整個拔掉 → 變成靜止圖。動畫標籤本身不會跑程式；
       唯一危險是把連結類屬性（href）動畫成 javascript: → 下面擋 attributeName 是 href／on… 的，以及值裡有 javascript: 的 */
    'animate', 'animatetransform', 'animatemotion', 'mpath', 'set']);
  const okUrl = v => /^\s*#/.test(v) || /^\s*data:image\/(png|jpe?g|gif|webp);/i.test(v);
  function cleanSvgTree(root) {
    const bad = []; const walk = n => { for (const c of [...n.children]) { const t = c.localName.toLowerCase();
        if (!SVG_OK.has(t)) { bad.push(c); continue; }
        for (const a of [...c.attributes]) { const nm = a.name.toLowerCase(), v = a.value;
          if (/^on/.test(nm) || nm === 'formaction' || ((nm === 'href' || nm === 'xlink:href' || nm === 'src') && !okUrl(v)) || (nm === 'style' && /url\s*\(\s*['"]?\s*(?!#)|expression\s*\(|@import/i.test(v)) || (/^(fill|stroke|filter|clip-path|mask|marker-(start|mid|end))$/.test(nm) && /url\s*\(\s*['"]?\s*(?!#)/i.test(v))) c.removeAttribute(a.name); }
        if (/^(animate|animatetransform|animatemotion|set)$/.test(t) && (/href|^\s*on/i.test(c.getAttribute('attributeName') || '') || /javascript:|data:(?!image\/(png|jpe?g|gif|webp);)/i.test(['values', 'from', 'to', 'by'].map(k => c.getAttribute(k) || '').join(' ')))) { bad.push(c); continue; }
        if (t === 'style') c.textContent = c.textContent.replace(/@import[^;]*;?/gi, '').replace(/url\s*\(\s*['"]?\s*(?!#)[^)]*\)/gi, 'none');
        walk(c); } };
    walk(root); bad.forEach(b => b.remove()); return root;
  }
  /* 字串 → 乾淨的 <svg> 元素（解析在不會載入圖片、不會跑程式的文件裡做） */
  function safeSvg(src, wrap) {
    const doc = new DOMParser().parseFromString('<!DOCTYPE html><html><body>' + (wrap ? '<svg xmlns="' + NS + '">' + src + '</svg>' : src) + '</body></html>', 'text/html');
    const sv = doc.querySelector('svg'); if (!sv) return document.createElementNS(NS, 'svg');
    for (const a of [...sv.attributes]) if (/^on/i.test(a.name)) sv.removeAttribute(a.name);
    return document.importNode(cleanSvgTree(sv), true);
  }
  SB.safeSvg = safeSvg;
  /* 算式白名單：數字、運算子、括號、逗號、?: 與比較；識別字只能是已知函式／常數、宣告過的變數、或單一字母（箭頭函式參數） */
  const EXPR_NAMES = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'log', 'log10', 'log2', 'sqrt', 'cbrt', 'abs', 'pow', 'min', 'max', 'round', 'floor', 'ceil', 'hypot', 'sign', 'sinh', 'cosh', 'tanh', 'PI', 'pi', 'E', 'ln', 'deg', 'sind', 'cosd', 'tand', 'asind', 'acosd', 'atand', 'fact', 'sum', 'prod', 'npdf', 'Infinity', 'NaN', 'true', 'false']);
  function exprOk(s, vars) {
    s = String(s).replace(/\bMath\.([A-Za-z0-9_]+)\b/g, (m, n) => EXPR_NAMES.has(n) || /^(LN2|LN10|LOG2E|LOG10E|SQRT2|SQRT1_2)$/.test(n) ? 'PI' : '#');   // Math.PI、Math.sin 這種寫法照收
    if (/[^0-9a-zA-Z_+\-*/%(). ,<>=?:!&|\s]/.test(s)) return false; if (/(^|[^=!<>])=(?![=>])/.test(s)) return false;   // 12/20 資安：不准指定（x=…），算式只能算、不能改頁面上的變數          // 沒有引號、反引號、方括號、大括號、分號、反斜線
    if (/\.(?!\d)|(?<!\d)\.(?!\d)/.test(s.replace(/\d*\.\d+(e[+-]?\d+)?|\d+\.(?!\w)/gi, '0'))) return false;   // 點只能在數字裡（不能取屬性）
    for (const id of s.match(/[A-Za-z_$][\w$]*/g) || []) { if (/^\d/.test(id)) continue;
      if (id.length === 1 || EXPR_NAMES.has(id) || (vars && vars.has(id))) continue;
      if (/^e[+-]?\d*$/i.test(id)) continue;
      return false; }
    return true;
  }
  SB.exprOk = exprOk;
  /* 12/22 夜（B75）：老師常照課本寫式子：「2x+1」「sin x」「|x|」「y=x^2」「\frac{1}{1+x^2}」「cos(2πx)」。以前只收程式寫法（2*x+1），其他的整條曲線不見、只剩空座標。
     這裡把課本寫法解析成算式。輸出只由認得的函式、數字、變數組成，不會執行到別的東西。看不懂就回 null */
  const MF = { sin: 'sin', cos: 'cos', tan: 'tan', arcsin: 'asin', arccos: 'acos', arctan: 'atan', asin: 'asin', acos: 'acos', atan: 'atan', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', exp: 'exp', ln: 'log', log: 'log', lg: 'log10', log10: 'log10', log2: 'log2', sqrt: 'sqrt', cbrt: 'cbrt', abs: 'abs', sgn: 'sign', sign: 'sign', sinc: 1, floor: 'floor', ceil: 'ceil', round: 'round', min: 'min', max: 'max', pow: 'pow', sec: 1, csc: 1, cot: 1, step: 1 };
  const MNAMES = Object.keys(MF).sort((a, b) => b.length - a.length), MINV = { sin: 'asin', cos: 'acos', tan: 'atan' };
  function mathJs(src, vars) {
    const V = vars || ['x']; let s = String(src == null ? '' : src).replace(/\$/g, '').replace(/\\(?:left|right|displaystyle|,|;|!|quad|:)/g, ' ').replace(/^\s*(?:y|[a-zA-Z]['′]?\s*\(\s*[a-zA-Z]\s*\))\s*=(?!=)/, '');
    s = s.replace(/[−–]/g, '-').replace(/[·×⋅]|\\cdot|\\times/g, '*').replace(/[÷]|\\div/g, '/').replace(/π|\\pi/g, ' pi ').replace(/≤|\\leq?(?![a-z])/g, '<=').replace(/≥|\\geq?(?![a-z])/g, '>=').replace(/\*\*/g, '^').replace(/\\operatorname\s*\{(\w+)\}/g, '$1').replace(/[（]/g, '(').replace(/[）]/g, ')');
    s = s.replace(/[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹ˣ]+/g, m => '^(' + [...m].map(c => c === '⁻' ? '-' : c === '⁺' ? '+' : c === 'ˣ' ? 'x' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('') + ')');
    /* 切成一個一個：數字、名字、符號 */
    const T = []; for (let i = 0; i < s.length;) { const r = s.slice(i); let m; if (/^\s/.test(r)) { i++; continue; }
      if ((m = r.match(/^(\d+\.?\d*|\.\d+)(e[-+]?\d+(?![\d.]))?/i))) { T.push({ n: m[0] }); i += m[0].length; continue; }
      if ((m = r.match(/^\\(frac|dfrac|tfrac)(?![a-z])/))) { T.push({ o: 'frac' }); i += m[0].length; continue; } if (r[0] === '√') { T.push({ f: 'sqrt' }); i++; continue; }
      if ((m = r.match(/^\\?([a-zA-Z]+\d*)/))) { const w = m[1], nm = V.find(v => v.length > 1 && w.startsWith(v)) || MNAMES.find(k => w.startsWith(k)); i += m[0].length - w.length;
        if (nm && MF[nm]) { T.push({ f: nm }); i += nm.length; } else if (/^(pi|PI)/.test(w)) { T.push({ c: 'Math.PI' }); i += 2; } else { const c = nm || w[0]; T.push(V.includes(c) ? { v: c } : c === 'e' || c === 'E' ? { c: 'Math.E' } : { u: c }); i += c.length; } continue; }
      if (/^[θωφαβλτ]/.test(r)) { T.push(V.includes(r[0]) ? { v: r[0] } : { u: r[0] }); i++; continue; }
      if ((m = r.match(/^(<=|>=|==|!=|&&|\|\||[-+*\/^(){}\[\],<>?:|_%!])/))) { T.push({ o: m[1] }); i += m[1].length; continue; } return null; }
    /* 式子用別的字母當變數（sin t、v = 3t）：只有一個不認得的字母、而且沒有 x → 它就是變數 */
    const U = [...new Set(T.filter(t => t.u).map(t => t.u))]; if (U.length === 1 && V.length === 1 && !T.some(t => t.v)) T.forEach(t => { if (t.u) { t.v = V[0]; delete t.u; } }); else if (U.length) return null;
    let p = 0, bar = 0; const at = o => T[p] && T[p].o === o, eat = o => { if (!at(o)) throw 0; p++; };
    const starts = () => { const t = T[p]; return !!t && (t.n != null || t.f || t.c || t.v || t.o === '(' || t.o === '{' || t.o === '[' || t.o === 'frac' || (t.o === '|' && !bar)); };
    const group = () => { const o = T[p].o, c = { '(': ')', '{': '}', '[': ']' }[o]; p++; const b0 = bar; bar = 0; const e = tern(); bar = b0; eat(c); return '(' + e + ')'; };
    const call = (f, a) => f === 'sec' ? `(1/Math.cos(${a}))` : f === 'csc' ? `(1/Math.sin(${a}))` : f === 'cot' ? `(1/Math.tan(${a}))` : f === 'sinc' ? `((${a})===0?1:Math.sin(${a})/(${a}))` : f === 'step' ? `((${a})>=0?1:0)` : `Math.${MF[f] || f}(${a})`;
    const func = f => { let ex = null, base = null; if (f === 'sqrt' && at('[')) { p++; const n = tern(); eat(']'); const a = arg(); return `((${a})<0&&(${n})%2?-Math.pow(-(${a}),1/(${n})):Math.pow(${a},1/(${n})))`; }
      if (at('_')) { p++; base = atom(); } if (at('^')) { p++; ex = at('-') ? (p++, '-' + atom()) : atom(); }
      if (ex && ex.replace(/[()]/g, '') === '-1' && MINV[f]) { f = MINV[f]; ex = null; } const a = arg(), r = base ? `(Math.log(${a})/Math.log(${base}))` : call(f, a); return ex ? `Math.pow(${r},${ex})` : r; };
    const arg = () => { if (at('(') || at('{')) { const c = at('(') ? ')' : '}'; p++; const b0 = bar; bar = 0; const L = [tern()]; while (at(',')) { p++; L.push(tern()); } bar = b0; eat(c); return L.join(','); } if (at('-')) { p++; return '-' + arg(); } let r = power(); while (starts() && !T[p].f && !at('(') && !at('|')) r += '*' + power(); return r; };   /* sin 2x、ln x：沒括號就吃到這一項結束 */
    const atom = () => { const t = T[p]; if (!t) throw 0; if (t.n != null) { p++; return '(' + t.n + ')'; } if (t.c) { p++; return t.c; } if (t.v) { p++; return t.v; } if (t.f) { p++; return func(t.f); }
      if (t.o === '(' || t.o === '{' || t.o === '[') return group(); if (t.o === 'frac') { p++; const one = () => at('{') ? group() : atom(), a = one(), b = one(); return `(${a}/${b})`; }
      if (t.o === '|') { p++; bar++; const e = tern(); bar--; eat('|'); return `Math.abs(${e})`; } throw 0; };
    const power = () => { let a = atom(); while (at('!')) { p++; a = `SB.fact(${a})`; } if (at('^')) { p++; let sg = ''; while (at('-') || at('+')) { if (at('-')) sg = sg ? '' : '-'; p++; } return `Math.pow(${a},${sg}${power()})`; } return a; };
    const unary = () => { if (at('-')) { p++; return '(-' + unary() + ')'; } if (at('+')) { p++; return unary(); } let r; if (T[p] && T[p].n != null && T[p + 1] && T[p + 1].o === '/' && T[p + 2] && T[p + 2].n != null && T[p + 3] && (T[p + 3].v || T[p + 3].f)) { r = `(${T[p].n}/${T[p + 2].n})`; p += 3; }   /* 1/2x、3/4 sin x：前面的分數是係數 */
      else r = power(); while (starts()) r = `(${r}*${power()})`; return r; };
    const mul = () => { let r = unary(); while (at('*') || at('/') || at('%')) { const o = T[p++].o; r = `(${r}${o}${unary()})`; } return r; };
    const add = () => { let r = mul(); while (at('+') || at('-')) { const o = T[p++].o; r = `(${r}${o}${mul()})`; } return r; };
    const cmp = () => { let r = add(), l = r, out = null; while (T[p] && /^(<|>|<=|>=|==|!=)$/.test(T[p].o || '')) { const o = T[p++].o, b = add(); out = (out ? out + '&&' : '') + `(${l}${o}${b})`; l = b; } return out ? '(' + out + ')' : r; };
    const logic = () => { let r = cmp(); while (at('&&') || at('||')) { const o = T[p++].o; r = `(${r}${o}${cmp()})`; } return r; };
    const tern = () => { const c = logic(); if (!at('?')) return c; p++; const a = tern(); eat(':'); return `(${c}?${a}:${tern()})`; };
    try { if (!T.length) return null; const r = tern(); return p === T.length ? r : null; } catch (e) { return null; }
  }
  SB.mathJs = mathJs;
  /* n!：整數直接乘；中間的點用 Γ 函數（史特靈修正），曲線才連得起來 */
  SB.fact = x => { if (!(x > -1)) return NaN; if (x > 170) return Infinity; if (x % 1 === 0) { let r = 1; for (let i = 2; i <= x; i++) r *= i; return r; } let z = x + 1, d = 1; while (z < 8) d *= z++; return Math.sqrt(2 * Math.PI / z) * Math.pow(z / Math.E, z) * Math.exp(1 / (12 * z) - 1 / (360 * z ** 3)) / d; };

  /* ---------- 繪圖器：每種圖一個，輸入是模型熟悉的語言 ---------- */
  let uid = 0;
  /* 讓出主執行緒：引擎跟 App 在同一條執行緒，算版面（擺字、重疊修正）一次算太久整個 App 會卡住。每 12ms 讓一次，讓畫面和按鈕先動 */
  const yld = (() => { let t = performance.now(); const mc = new MessageChannel(), q = []; mc.port1.onmessage = () => { const r = q.shift(); if (r) r(); };
    return () => { if (performance.now() - t < 12) return null; return new Promise(r => { q.push(() => { t = performance.now(); r(); }); mc.port2.postMessage(0); }); }; })();
  SB.yld = yld;
  /* 每個元件（含後來外掛、包裝的）認得哪些參數名字：登記時把函式留下，用到才從原始碼找 p.xxx（synP 用） */
  const RSRC = {}, RNM = {}, R = new Proxy({}, { set(t, k, f) { t[k] = f; if (typeof f === 'function') { (RSRC[k] = RSRC[k] || []).push(f); delete RNM[k]; } return true; } }); SB.R = R; const RXN = {}, RDL = {}; SB.pname = (k, L, to) => { (RXN[k] = RXN[k] || new Set()); (L || []).forEach(x => RXN[k].add(x)); if (to) RDL[k] = to; delete RNM[k]; };   /* 名字不是寫成 p.xxx 的（別名表）用 SB.pname 補 */   /* 外掛面板（MIX A 的 kin＝Kinema 元件）從這裡加 */
  R.tex = async (p) => {   // 式子：LaTeX（含 \ce 化學式），每行一個 key
    const d = document.createElement('div'); d.style.cssText = 'display:inline-block;padding:6px 10px';
    const lines = ((() => { const q = p.src ?? p.tex ?? p.expr ?? p.eq ?? p.rows ?? p.lines ?? p.eqs ?? p.steps ?? p.items ?? ''; return Array.isArray(q) ? q.map(x => x && typeof x === 'object' && x.t == null ? String(x.tex ?? x.src ?? x.eq ?? x.expr ?? x.label ?? '') : x) : String(q).split('\n'); })()).filter(ln => ln != null && String(typeof ln === 'string' ? ln : ln.t ?? '').trim());   /* 模型偶爾寫 tex/expr/eq 或漏給 src：以前畫出「undefined」 */
    if (!lines.length) throw new Error('tex 沒有內容');
    for (const ln of lines) { const s = typeof ln === 'string' ? ln : String(ln.t); const row = document.createElement('div'); row.className = 'texl' + (ln.small ? ' small' : '');
      row.dataset.k = 'L:' + s; row.innerHTML = katex.renderToString((/\\(lim|sum|prod|int|iint|oint|bigcup|bigcap|max|min)(?![a-zA-Z])/.test(s) || (lines.length <= 2 && /\\frac/.test(s)) ? '\\displaystyle ' : '') + s, { throwOnError: false, trust: false, strict: false, displayMode: false });   /* 獨立一行的 lim、Σ、∫：上下標寫在正上方／正下方（B12） */ d.appendChild(row);
      if (row.querySelector('.katex-error')) SB.issues.push({ kind: 'parse', panel: p.id, msg: s }); }
    return d;
  };
  R.text = async (p) => {  // 重點條列（純文字）
    const d = document.createElement('div'); d.style.cssText = 'display:inline-block;padding:8px 12px;font-size:24px;line-height:1.6;color:#111';
    for (const s of (Array.isArray(p.src) ? p.src : [p.src]).filter(x => x != null)) { const r = document.createElement('div'); r.dataset.k = 'T:' + s; r.style.whiteSpace = 'nowrap';
      r.innerHTML = esc(s).replace(/\*\*(.+?)\*\*/g, `<b style="color:${ACC}">$1</b>`); d.appendChild(r); }
    return d;
  };
  R.table = async (p) => {
    const t = document.createElement('table'); t.className = 'sbt';
    const hlset = new Set((p.hl || []).map(a => a.join(',')));
    (p.hl || []).forEach(a => { if (!Array.isArray(a) || !(p.rows || [])[a[0]] || a[1] >= (p.rows[a[0]] || []).length) SB.issues.push({ kind: 'table-hl-out-of-range', msg: JSON.stringify(a) + '（hl 從 0 起算，不含表頭）' }); });
    if (p.head) { const tr = t.insertRow(); p.head.forEach((h, j) => { const th = document.createElement('th'); th.textContent = h; th.dataset.k = 'H' + j; tr.appendChild(th); }); }
    (p.rows || []).forEach((row, i) => { const tr = t.insertRow(); row.forEach((c, j) => { const td = tr.insertCell(); td.innerHTML = esc(c).replace(/\*\*(.+?)\*\*/g, `<b style="color:${ACC}">$1</b>`); td.dataset.k = `C${i},${j}`;
      if (j === 0 && (p.rowhead || p.rowHead || p.head && /[\\\/＼／]/.test(String(p.head[0] || '')) && String(p.head[0]).length < 14)) { td.style.fontWeight = '700'; td.style.background = 'rgba(120,125,145,.12)'; }
      if (hlset.has(i + ',' + j)) { td.style.background = '#fde9dc'; td.style.fontWeight = '700'; td.dataset.hl = 1; } }); });
    const d = document.createElement('div'); d.style.cssText = 'display:inline-block;padding:4px'; d.appendChild(t); return d;
  };
  R.cells = async (p) => {   // 陣列、序列、資料格（演算法步驟、鴿籠、摩斯碼…）
    /* rows：好幾排、每格一樣寬、左邊對齊（比長短、對照兩種排法） */ let RS = null; if (Array.isArray(p.rows) && p.rows.length && !(Array.isArray(p.cells) && p.cells.length)) { RS = []; const flat = [], lab = [], h9 = {}; p.rows.forEach(r => { const c = Array.isArray(r) ? r : (r && r.cells) || []; if (!c.length) return; const o9 = flat.length, h = r && !Array.isArray(r) ? r.hl : null; if (h != null) (Array.isArray(h) || typeof h !== 'object' ? [].concat(h).map(k => [k, 'hot']) : Object.entries(h)).forEach(([k, v]) => { if (isFinite(+k) && v) h9[o9 + +k] = v === true ? 'hot' : v; }); RS.push(o9); lab.push(r.label || ''); flat.push(...c); }); p = { ...p, cells: flat, rowL: lab, ...(Object.keys(h9).length ? { hl: { ...(p.hl && typeof p.hl === 'object' && !Array.isArray(p.hl) ? p.hl : {}), ...h9 } } : {}) }; }
    /* 一格可以寫成 {t,hl} */ if ((p.cells || []).some(c => c && typeof c === 'object')) { const h9 = Array.isArray(p.hl) || typeof p.hl === 'number' ? Object.fromEntries([].concat(p.hl).filter(k => isFinite(+k)).map(k => [k, 'hot'])) : { ...(p.hl || {}) }; p = { ...p, cells: p.cells.map((c, i) => { if (!c || typeof c !== 'object') return c; if (c.hl) h9[i] = c.hl === true ? 'hot' : c.hl; return c.t ?? c.v ?? c.label ?? c.text ?? ''; }), hl: h9 }; }
    /* 有花色（7♥、♠A）就畫成撲克牌：直的、紅心方塊紅字；寫 ? 是蓋著的牌 */ const CARD = v => /^\s*(10|[2-9AJQK])?\s*[♠♥♦♣]\ufe0f?\s*(10|[2-9AJQK])?\s*$/i.test(String(v)), PK = p.cells.some(CARD) && p.cells.every(v => CARD(v) || /^\s*[?？]?\s*$/.test(String(v ?? '')));
    /* 全部都是麻將牌（三萬、五筒、七條、東、中、發…）就畫成牌：筒畫圈、條畫竹、中發白照顏色，下面留字，第一次學的人也對得起來 */
    const MJ = v => { const s = String(v ?? '').trim(), m = s.match(/^([一二三四五六七八九1-9])\s*([萬万筒餅條条索])子?$/); if (m) return { n: '一二三四五六七八九'.indexOf(m[1]) + 1 || +m[1], s: /[萬万]/.test(m[2]) ? '萬' : /[筒餅]/.test(m[2]) ? '筒' : '條', t: s }; const z = { 紅中: '中', 青發: '發', 白板: '白', 東風: '東', 南風: '南', 西風: '西', 北風: '北' }[s] || s; return /^[東南西北中發白春夏秋冬梅蘭竹菊]$/.test(z) ? { z, t: s } : null; }, TL = !PK && p.cells.some(v => MJ(v)) && p.cells.every(v => MJ(v) || /^\s*[?？]?\s*$/.test(String(v ?? ''))) && (p.cells.some(v => (MJ(v) || {}).s) || p.cells.filter(v => /[中發白]/.test((MJ(v) || {}).z || '')).length > 1);
    const sv = el('svg', {}); const n = p.cells.length, ch = PK ? 88 : TL ? 96 : 56, JP = (j => Array.isArray(j) ? j : j ? [j] : [])(p.jumps ?? p.arcs ?? p.links ?? p.arrows).map(j => { if (!j || typeof j !== 'object') return j; const ix = v => { if (v == null || isFinite(+v)) return v; const s = String(v).trim(), E = p.cells.map(c => String(c ?? '').trim()), i = E.indexOf(s); return i >= 0 ? i : E.findIndex(c => c && (c.includes(s) || s.includes(c))); }, o = { ...j, from: ix(j.from ?? j.a), to: ix(j.to ?? j.b) }; if (o.to == null) delete o.to; return o; }).filter(j => j && typeof j === 'object' && isFinite(+j.from)).map(j => { const a = +j.from, b = j.to != null ? +j.to : ((a + (+j.step || 1)) % n + n) % n; return { ...j, a, b }; }).filter(j => j.a >= 0 && j.a < n && j.b >= 0 && j.b < n && j.a !== j.b); const tw = Math.max(...p.cells.map(v => [...String(v)].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 24 : 14), 0))); const cw = PK ? 70 : TL ? 68 : Math.max(64, tw + 26); const marks = p.marks || {};
    /* hl 寫成 [3] 或 3（第幾格）：以前把 3 當成顏色，結果第 0 格變成一塊黑色 */ const HK = /^(hot|ok|dim|key|used|#[0-9a-f]{3,8}|[a-z]{3,})$/i, hlc = {}; if (Array.isArray(p.hl) || typeof p.hl === 'number') [].concat(p.hl).forEach((v, i) => { if (typeof v === 'string' && HK.test(v)) hlc[i] = v; else if (v && typeof v === 'object') hlc[v.i ?? v.at ?? v.index] = v.c || v.state || 'hot'; else if (v !== null && v !== '' && isFinite(+v)) hlc[+v] = 'hot'; }); else Object.entries(p.hl || {}).forEach(([k, v]) => { hlc[k] = typeof v === 'string' && HK.test(v) ? v : v ? 'hot' : null; });
    /* 排成幾欄：cols 可以指定。每格是一個詞、一排會太長時自己換行（一組一列，或平均分兩三列）；數字陣列維持一排，位置才看得出來 */
    const GR = (Array.isArray(p.groups) ? p.groups : []).filter(g => g && Array.isArray(g.span)).map(g => ({ ...g, a: Math.max(0, +g.span[0] || 0), b: Math.min(n - 1, +(g.span[1] ?? g.span[0]) || 0) })), word = p.cells.some(v => /[\u4e00-\u9fff]{2}|[A-Za-z]{4}/.test(String(v))), wide = n * cw > 1000 && word || n * cw > 1900;
    const step = GR.length > 1 && GR.every((g, i) => i === 0 ? g.a === 0 : g.a === GR[i - 1].b + 1) ? GR.map(g => g.a) : null; let start9 = null, C = Math.round(+p.cols) || 0;
    if (!C && wide) { if (step && GR[GR.length - 1].b === n - 1 && Math.max(...GR.map(g => g.b - g.a + 1)) * cw <= 1100) start9 = step; else C = Math.max(2, Math.min(Math.floor(1000 / cw), Math.ceil(n / Math.ceil(n * cw / 1000)))); }
    if (RS) start9 = RS; if (!(C > 0 && C < n)) C = n;
    const gt = GR.length ? 44 : 0, it9 = p.index ? 30 : 0, mt = Object.values(marks).some(v => v != null && v !== '') ? 58 : 0, jh = JP.length ? 78 : 0, rh = ch + 12 + gt + it9 + mt + jh;
    /* 牌：一組一組中間留縫，放不下整組換到下一排，不把一組拆開 */
    let XY9 = null; if ((PK || TL) && !RS && GR.length && GR.every((g, i) => !i || g.a > GR[i - 1].b)) { const seg = [], mxw = (C < n ? C : n * cw > 1000 ? Math.ceil(n / 2) + 1 : n) * cw + GR.length * 18; for (let i = 0, k = 0; i < n;) { if (k < GR.length && GR[k].a === i) { seg.push([i, GR[k].b]); i = GR[k].b + 1; k++; } else { const e = (k < GR.length ? GR[k].a : n) - 1; seg.push([i, e]); i = e + 1; } } XY9 = []; let x = 0, r = 0; seg.forEach(([a, b]) => { const w = (b - a + 1) * cw; if (x && x + w > mxw) { x = 0; r++; } for (let i = a; i <= b; i++) { if (x + cw > mxw && i > a) { x = 0; r++; } XY9[i] = [x, r * rh]; x += cw; } x += 18; }); }
    const at = i => { if (XY9) return XY9[i]; if (start9) { let r = start9.length - 1; while (r > 0 && start9[r] > i) r--; return [(i - start9[r]) * cw, r * rh]; } return [(i % C) * cw, Math.floor(i / C) * rh]; }, base = p.index === true ? +(p.start ?? (p.cells.some(v => /[\u4e00-\u9fff]/.test(String(v))) ? 1 : 0)) || 0 : 0; /* 格子裡是中文（10元、餅）：從 1 數，不是程式的第 0 格 */
    /* 紅7、藍3（牌、球、線的顏色就寫在字裡）：格子塗成那個顏色，不然「都是紅的」看不出來 */ const CW = /^(紅|藍|綠|黃|橘|紫|黑|灰)色?\s*(?=[\dA-Za-z一二三四五六七八九十球牌])/, cwN = p.cells.filter(v => CW.test(String(v ?? ''))).length, CT = (cwN > 1 || cwN === 1 && n === 1) && cwN >= p.cells.filter(v => String(v ?? '').trim()).length * .6 ? v => { const m = String(v ?? '').match(CW); return m ? CN[m[1]] || (m[1] === '黑' ? '#1d1d22' : null) : null; } : () => null;
    p.cells.forEach((v, i) => { const [X, Y] = at(i), g = el('g', { 'data-k': 'cell' + (p.keys ? p.keys[i] : i) }, sv), used = hlc[i] === 'used';
      const fill = hlc[i] ? ({ hot: '#fdeee5', ok: '#eef8f1', dim: '#f4f4f6', used: '#f4f4f6', key: '#eef4fe' }[hlc[i]] || hlc[i]) : '#fff';
      el('rect', { x: X, y: Y, width: cw - 6, height: ch, rx: 7, ...(CT(v) && hlc[i] !== 'dim' && !used ? { 'data-ct': 1 } : {}), fill: CT(v) && hlc[i] !== 'dim' && !used ? CT(v) + '1f' : fill === '#fff' ? '#fafbfd' : fill, stroke: CT(v) && hlc[i] !== 'dim' && !used ? CT(v) : ({ hot: '#e0662b', ok: '#8fcba1', key: '#9dbbee' })[hlc[i]] || '#d3d7e3', 'stroke-width': hlc[i] === 'hot' ? 1.8 : 1.4 }, g);
      /* 塗了顏色的牌再標亮：外面多一圈，看得出是哪一張 */ if (CT(v) && ({ hot: 1, ok: 1, key: 1 })[hlc[i]]) el('rect', { x: X - 3.5, y: Y - 3.5, width: cw + 1, height: ch + 7, rx: 10, fill: 'none', stroke: { hot: '#e0662b', ok: '#2f9e5b', key: '#3f7be0' }[hlc[i]], 'stroke-width': 3.6 }, g);
      const back = (PK || TL) && /[?？]/.test(String(v)); if (back) { el('rect', { x: X + 6, y: Y + 6, width: cw - 18, height: ch - 12, rx: 4, fill: '#3f6fc0' }, g); el('path', { d: `M${X + 12},${Y + 14} L${X + cw - 18},${Y + ch - 14} M${X + cw - 18},${Y + 14} L${X + 12},${Y + ch - 14}`, stroke: '#fff', 'stroke-width': 2, opacity: .5, fill: 'none' }, g); }
      if (PK && !back && v) { const s9 = String(v).match(/[♠♥♦♣]/)[0], r9 = String(v).replace(/[♠♥♦♣\ufe0f\s]/g, ''), c9 = hlc[i] === 'dim' || used ? '#999' : /[♥♦]/.test(s9) ? '#d1353b' : INK; [[r9, Y + 36, 27], [s9 + '\ufe0e', Y + 70, 30]].forEach(([q, y, z]) => { if (!q) return; const t = el('text', { x: X + (cw - 6) / 2, y: r9 ? y : Y + ch / 2 + 11, 'text-anchor': 'middle', 'font-size': z, 'font-weight': 700, fill: c9 }, g); t.textContent = q; }); }
      else if (TL && !back && MJ(v)) { const m = MJ(v), dm = hlc[i] === 'dim' || used, cx = X + (cw - 6) / 2, tx = (t, y, z, c) => { const e = el('text', { x: cx, y, 'text-anchor': 'middle', 'font-size': z, 'font-weight': 700, fill: dm ? '#999' : c }, g); e.textContent = t; }, R9 = '#d1353b', G9 = '#23874a', B9 = '#2f5fb8';
        if (m.s === '萬') { tx('一二三四五六七八九'[m.n - 1], Y + 38, 30, INK); tx('萬', Y + 74, 32, R9); }
        else if (m.s) { const LY = [0, [[1, 1]], [[1, 0], [1, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]], [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]][m.n];
          LY.forEach(([a, b], q) => { const px = cx + (a - 1) * 17, py = Y + 15 + b * 20, c = dm ? '#aaa' : m.s === '條' ? (m.n % 2 && a === 1 ? R9 : G9) : [B9, G9, R9][b]; if (m.s === '筒') { const r = m.n === 1 ? 19 : 7.4; el('circle', { cx: px, cy: py, r, fill: '#fff', stroke: c, 'stroke-width': r > 9 ? 5 : 3.4 }, g); el('circle', { cx: px, cy: py, r: r > 9 ? 6 : 2, fill: c }, g); } else el('rect', { x: px - (m.n === 1 ? 5 : 3.4), y: py - (m.n === 1 ? 20 : 8), width: m.n === 1 ? 10 : 6.8, height: m.n === 1 ? 40 : 16, rx: 3, fill: c }, g); }); tx(m.t, Y + 87, 18, "#6b6b75"); }
        else if (m.z === '白') { el('rect', { x: X + 12, y: Y + 12, width: cw - 30, height: 50, rx: 4, fill: 'none', stroke: dm ? '#aaa' : B9, 'stroke-width': 3.4 }, g); tx('白', Y + 87, 18, "#6b6b75"); }
        else tx(m.z, Y + ch / 2 + 14, 40, m.z === '中' ? R9 : m.z === '發' ? G9 : /[春夏秋冬梅蘭竹菊]/.test(m.z) ? '#a0561e' : INK); }
      else if (!back) { const t = el('text', { x: X + (cw - 6) / 2, y: Y + ch / 2 + 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': CT(v) ? 700 : null, fill: hlc[i] === 'dim' || used ? '#999' : CT(v) || INK }, g); t.textContent = v == null ? '' : v; }
      if (used) g.insertBefore(el('path', { d: `M${X + cw - 21},${Y + 7} l9,9 m0,-9 l-9,9`, stroke: '#d98880', 'stroke-width': 2.6, 'stroke-linecap': 'round', fill: 'none' }), g.querySelector('text'));   /* 斜線在字的後面：數字還讀得到 */   /* used＝用掉、劃掉 */
      if (p.index) { const lb = p.index === true ? i + base : p.index[i]; if (lb != null && lb !== '') { const ti = el('text', { x: X + (cw - 6) / 2, y: Y - 10, 'text-anchor': 'middle', 'font-size': 18, fill: '#888', 'data-label': 1, 'data-ax': X + (cw - 6) / 2, 'data-ay': Y - 4 }, sv); ti.textContent = lb; } }
    });
    (p.rowL || []).forEach((t, r) => { if (!t) return; const e = el('text', { x: -16, y: r * rh + ch / 2 + 7, 'text-anchor': 'end', 'font-size': 20, 'font-weight': 600, fill: INK, 'data-k': 'crl:' + r }, sv); e.textContent = t; });
    /* jumps：從這格跳到那格的弧線（往後數三格、交換、鏈結）；數到底再繞回來時，走到底、從頭再進來 */
    JP.forEach((j, i) => { const c = CN[j.color] || j.color || ACC, g = el('g', { 'data-k': 'cj:' + (j.id ?? i) }, sv), up = it9 + gt + 6, P = q => { const [x, y] = at(q); return [x + (cw - 6) / 2, y - up]; }, arc = (u, v, hd) => { const h = Math.min(62, 20 + Math.abs(v[0] - u[0]) * .16), my = Math.min(u[1], v[1]) - h * 1.5; el('path', { d: `M${u[0]},${u[1]} Q${(u[0] + v[0]) / 2},${my} ${v[0]},${v[1]}`, stroke: c, 'stroke-width': +j.w > 0 ? Math.max(1.4, Math.min(9, (+j.w > 1 ? +j.w / 10 : +j.w) * 9)) : 2.8, fill: 'none', 'stroke-linecap': 'round' }, g); if (hd) { const a = Math.atan2(v[1] - my, v[0] - (u[0] + v[0]) / 2), sw = +j.w > 0 ? Math.max(1.4, Math.min(9, (+j.w > 1 ? +j.w / 10 : +j.w) * 9)) : 2.8, z = Math.max(11, sw * 3); v = [v[0] + (sw > 4 ? Math.cos(a) * sw : 0), v[1] + (sw > 4 ? Math.sin(a) * sw : 0)]; el('path', { d: `M${v[0]},${v[1]} L${v[0] - z * Math.cos(a - .45)},${v[1] - z * Math.sin(a - .45)} L${v[0] - z * Math.cos(a + .45)},${v[1] - z * Math.sin(a + .45)} Z`, fill: c }, g); } return [(u[0] + v[0]) / 2, (Math.min(u[1], v[1]) + my) / 2]; };
      const hop = +j.step && Math.abs(+j.step) > 1 && Math.abs(+j.step) <= 12 && j.to == null, wrapj = +j.step && j.to == null && (j.b - j.a) * +j.step < 0; let tp;
      if (hop || wrapj) { const s = Math.sign(+j.step), m = Math.abs(+j.step); let q = j.a; for (let k = 0; k < m; k++) { const z = ((q + s) % n + n) % n, u = P(q), v = P(z); let w; if (Math.abs(z - q) > 1) { arc(u, [u[0] + s * cw * .7, u[1]], 0); w = arc([v[0] - s * cw * .7, v[1]], v, 1); } else w = arc(u, v, 1); const t = el('text', { x: w[0], y: w[1] - 5, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700, fill: c }, g); t.textContent = k + 1; if (!k || w[1] < tp[1]) tp = w; q = z; } tp = [(P(j.a)[0] + (wrapj ? P(j.a)[0] : P(j.b)[0])) / 2, tp[1] - 22]; } else tp = arc(P(j.a), P(j.b), 1);
      if (j.label != null && String(j.label)) { const t = el('text', { x: tp[0], y: tp[1] - 7, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 700, fill: c, 'data-label': 1, 'data-ax': tp[0], 'data-ay': tp[1] }, g); t.textContent = j.label; } });
    Object.entries(marks).forEach(([i, lab]) => { if (lab == null || lab === '' || lab === false || !(+i >= 0 && +i < n)) return; i = +i; const g = el('g', { 'data-k': 'mark:' + lab }, sv), [X, Y] = at(i); const x = X + (cw - 6) / 2, y = Y + ch;
      el('path', { d: `M${x},${y + 30} L${x},${y + 8} M${x - 6},${y + 16} L${x},${y + 8} L${x + 6},${y + 16}`, stroke: ACC, 'stroke-width': 2.5, fill: 'none' }, g);
      const t = el('text', { x, y: y + 52, 'text-anchor': 'middle', 'font-size': 18, fill: ACC, 'data-label': 1, 'data-ax': x, 'data-ay': y + 32 }, g); t.textContent = lab; });
    GR.forEach(gp => { const g = el('g', { 'data-k': 'grp:' + gp.label }, sv), up = it9 ? 30 : 8; let i = gp.a, first = 1; while (i <= gp.b) { const [x0, y0] = at(i); let j = i; while (j < gp.b && at(j + 1)[1] === y0) j++; const x1 = at(j)[0] + cw - 6; el('path', { d: `M${x0 + 2},${y0 - up} v-7 H${x1 - 2} v7`, stroke: '#555', fill: 'none', 'stroke-width': 1.6 }, g);
        if (first && gp.label != null) { const mx = (x0 + x1) / 2, t = el('text', { x: mx, y: y0 - up - 14, 'text-anchor': 'middle', 'font-size': 18, fill: '#333', 'font-weight': 600, 'data-label': 1, 'data-ax': mx, 'data-ay': y0 - up - 7 }, g); t.textContent = gp.label; } first = 0; i = j + 1; } });
    sv.setAttribute('data-placelabels', '1'); return sv;
  };
  // 函數與資料圖：模型只給式子與語意點，座標、交點、曲線上的 y 都由引擎算
  function compile0(expr) {
    const s = String(expr).replace(/\^/g, '**').replace(/\bln\b/g, 'log');
    if (/[^0-9a-zA-Z_+\-*/(). ,<>=?:!&|]/.test(s) || !exprOk(s)) throw new Error('bad expr ' + expr);
    const names = ['sin', 'cos', 'tan', 'exp', 'log', 'sqrt', 'abs', 'min', 'max', 'pow', 'floor', 'ceil', 'atan', 'asin', 'acos', 'sign', 'log10', 'log2', 'cbrt', 'round', 'atan2', 'sinh', 'cosh', 'tanh', 'hypot'];   // 跟 {=算式} 用同一套函式
    // eslint-disable-next-line no-new-func
    return new Function('x', 'const {' + names.join(',') + '}=Math,PI=Math.PI,E=Math.E,pi=Math.PI;const npdf=(x,m,s)=>Math.exp(-((x-m)**2)/(2*s*s))/(s*Math.sqrt(2*Math.PI));const e=Math.E;return (' + s + ');');
  }
  /* 先照程式寫法算；不行（或一算就錯）再當成課本寫法解析 */
  /* 用幾個點描一條曲線（實測資料、沒有公式的趨勢）：保形三次內插，通過每個點、不會在點與點之間亂凸；點以外的地方不畫 */
  function throughPts(P) { const n = P.length, h = [], d = [], m = []; for (let i = 0; i < n - 1; i++) { h[i] = P[i + 1][0] - P[i][0]; d[i] = (P[i + 1][1] - P[i][1]) / h[i]; }
    m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
    return x => { if (!(x >= P[0][0] - 1e-9 && x <= P[n - 1][0] + 1e-9)) return NaN; let i = 0; while (i < n - 2 && x > P[i + 1][0]) i++; const t = Math.max(0, Math.min(1, (x - P[i][0]) / h[i])), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * P[i + 1][1] + (t3 - t2) * h[i] * m[i + 1]; }; }
  const ptsOf = a => { const m = new Map(); (Array.isArray(a) ? a : []).forEach(q => { const x = Array.isArray(q) ? q[0] : q && (q.x ?? (q.at || [])[0]), y = Array.isArray(q) ? q[1] : q && (q.y ?? (q.at || [])[1]); if (x != null && y != null && isFinite(+x) && isFinite(+y)) m.set(+x, +y); }); return [...m].sort((a, b) => a[0] - b[0]); };
  function compile(expr) { if (/^pts:/.test(expr)) return throughPts(JSON.parse(String(expr).slice(4))); try { const f = compile0(expr); f(.5); return f; } catch (e) { const j = mathJs(expr); if (!j) throw new Error('bad expr ' + expr); return new Function('x', 'return (' + j + ');'); } }
  R.plot = async (p) => {
    try { p = JSON.parse(JSON.stringify(p)); } catch (e) { }   /* 下面會在 lines／points 上寫算好的座標：用副本，同一份規格重畫（轉向、重播）不會越畫越多點 */
    let pw = Math.max(420, Math.min(620, AREA.w - 2 * PAD - 6)), ph = 400; if (p._ar && !p.equal) { if (p._ar >= 1.5 && AREA.w >= 760) pw = Math.round(ph * p._ar); else { if (AREA.w >= 760) pw = 500; /* 方的、高的框：畫小一點再放大，刻度字才不會跟著縮 */ ph = Math.round(pw / p._ar); } } const m = { l: 70, r: 30, t: 24, b: 56 };   // 窄舞台（手機直式）：圖寬跟著舞台，不然字縮到太小就被整塊收起
    const sv = el('svg', {}); const curves = {};
    // 路徑（循環、狀態變化路線）：一串點，或「沿著某條函數走到 x=…」，引擎取樣；可閉合、中段加方向箭頭
    const pathCache = new Map(); const pathOf = (P) => { if (pathCache.has(P)) return pathCache.get(P); const out = []; let cur = null;
      (P.pts || []).forEach(q => { if (Array.isArray(q)) { cur = [+q[0], +q[1]]; out.push(cur); }
        else if (q && q.f != null && cur) { const f = compile(q.f); const xe = +q.to; for (let k = 1; k <= 60; k++) { const x = cur[0] + (xe - cur[0]) * k / 60; const y = f(x); if (isFinite(y)) out.push([x, y]); } cur = out[out.length - 1]; }
        else if (q && q.at) { cur = [+q.at[0], +q.at[1]]; out.push(cur); } });
      if (P.closed && out.length > 2) out.push(out[0]); pathCache.set(P, out); return out; };
    const pathPts = () => (p.paths || []).flatMap(pathOf);
    /* 範圍容錯：x／y 要是兩個不同的有限數字，否則自動（模型寫過 x:[]、x:[0]、y:"0..10"）；沒有 f 的曲線、式子錯的曲線略過並記下，不讓整張圖畫不出來 */
    if (p.xlabel == null) p.xlabel = p.xl ?? p.xLabel ?? p.x_label; if (p.ylabel == null) p.ylabel = p.yl ?? p.yLabel ?? p.y_label;
    /* 直的線段、會往回走的路線（掉頭、環圈）：照寫的順序連，不照 x 排序（以前直線整條不見、掉頭變鋸齒） */
    { const go = [], raw = c => (c.pts || c.points || c.data).map(q => Array.isArray(q) ? [+q[0], +q[1]] : q && [+(q.x ?? (q.at || [])[0]), +(q.y ?? (q.at || [])[1])]).filter(q => q && isFinite(q[0]) && isFinite(q[1]));
      if (Array.isArray(p.curves)) p.curves = p.curves.filter(c => { if (!c || typeof c !== 'object' || c.f != null && c.f !== '' || !Array.isArray(c.pts || c.points || c.data)) return true; const Q = raw(c); if (Q.length < 2) return true; let up = 0, dn = 0, eq = 0, turn = 0, was = 0; for (let i = 1; i < Q.length; i++) { const d = Math.sign(Q[i][0] - Q[i - 1][0]); if (!d) eq++; else { d > 0 ? up++ : dn++; if (was && d !== was) turn++; was = d; } } if (!eq && !(up && dn) || turn > 3) return true;
        let P = Q; if (!eq && Q.length > 2) { P = []; for (let i = 0; i < Q.length - 1; i++) { const a = Q[Math.max(0, i - 1)], b = Q[i], e = Q[i + 1], z = Q[Math.min(Q.length - 1, i + 2)]; for (let k = 0; k < 14; k++) { const t = k / 14, u = j => .5 * (2 * b[j] + (e[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * e[j] - z[j]) * t * t + (3 * b[j] - a[j] - 3 * e[j] + z[j]) * t * t * t); P.push([u(0), u(1)]); } } P.push(Q[Q.length - 1]); }
        go.push({ ...c, pts: P, points: undefined, data: undefined, arrows: false, _ln: 1 }); return false; });
      if (go.length) { p.paths = (Array.isArray(p.paths) ? p.paths : []).concat(go); if (!Array.isArray(p.x) && p.curves.length) { const X9 = go.flatMap(c => c.pts.map(q => q[0])).concat(p.curves.filter(c => c && Array.isArray(c.pts)).flatMap(c => raw(c).map(q => q[0]))), a = Math.min(...X9), b = Math.max(...X9); if (b > a) p.x = [a >= 0 && a < (b - a) * .5 ? 0 : a, b + (b - a) * .04]; } } }
    { const C = (Array.isArray(p.curves) ? p.curves : []).filter(c => c && (c.f == null || c.f === '') && Array.isArray(c.pts || c.points || c.data)).map(c => { const P = ptsOf(c.pts || c.points || c.data); if (P.length > 1) c.f = 'pts:' + JSON.stringify(P); return P; }).filter(P => P.length > 1); if (C.length && !Array.isArray(p.x) && C.length === p.curves.length) { const X9 = C.flat().map(q => q[0]), a = Math.min(...X9), b = Math.max(...X9); p.x = [a >= 0 && a < (b - a) * .5 ? 0 : a, b + (b - a) * .04]; } }
    const rng = v => Array.isArray(v) && v.length >= 2 && isFinite(+v[0]) && isFinite(+v[1]) && +v[0] !== +v[1] ? [Math.min(+v[0], +v[1]), Math.max(+v[0], +v[1])] : null;
    const p0c = (Array.isArray(p.curves) ? p.curves : []).filter(c => c && c.f != null && String(c.f).trim()), nCv = p0c.length;
    p = { ...p, x: rng(p.x), y: rng(p.y), curves: (Array.isArray(p.curves) ? p.curves : []).filter(c => { if (!c || c.f == null || String(c.f).trim() === '') return false; try { const f0 = compile(c.f); f0(.5); return true; } catch (e) { SB.issues.push({ kind: 'parse', panel: p.id, msg: '曲線式子 ' + c.f }); return false; } }), points: (Array.isArray(p.points) ? p.points : []).filter(q => q && typeof q === 'object') };
    if (nCv && !p.curves.length && !p.points.length && !(p.paths || []).length && !(p.lines || []).length) { const e = new Error('plot：式子都看不懂'); e.words = p0c.map(c => (c.label ? c.label + '：' : '') + 'y = ' + String(c.f).replace(/^\s*(y|f\(x\))\s*=\s*/, '')); throw e; }   /* 只剩空座標：改成把式子寫出來 */
    const [x0, x1] = p.x || ((p.paths || []).length ? (() => { const xs = pathPts().map(q => q[0]); const a = Math.min(0, ...xs), b = Math.max(...xs); return [a, b + (b - a) * .1]; })() : [-5, 5]);
    (p.curves || []).forEach((c, i) => { const f = compile(c.f); const fy = x => { const y = f(x); return isFinite(y) ? y : NaN; }; const pts = []; let px = null, py = NaN;
      for (let k = 0; k <= 320; k++) { const x = x0 + (x1 - x0) * k / 320; const y = fy(x);
        if (px !== null && (isNaN(y) !== isNaN(py))) { let a = px, b = x; for (let it = 0; it < 40; it++) { const mid = (a + b) / 2; if (isNaN(fy(mid)) === isNaN(py)) a = mid; else b = mid; } const xe = isNaN(py) ? b : a; pts.push([xe, fy(xe)]); }   // 定義域的邊（例如 sqrt 畫圓的左右兩端）找到最邊的點，圓才不會斷開
        pts.push([x, y]); px = x; py = y; }
      curves[c.id || ('c' + i)] = { c, f, pts }; });
    /* 自動的 y 範圍：碰到漸近線（1/x、tan x、ln x）時，靠近那條線的值會衝到幾十兆，其他地方全被壓成一條平線
       → 確定是真的發散（越靠近越大）才只看大部分的值；尖尖的山峰不算，照樣畫完整 */
    const tame = o => { const Y9 = o.pts.map(q => q[1]).filter(isFinite), P = o.pts, w = x1 - x0; if (Y9.length < 8) return Y9; let bad = false; const F = x => Math.abs(o.f(x));
      for (let k = 1; k < P.length && !bad; k++) { const a = P[k - 1], b = P[k], na = isFinite(a[1]), nb = isFinite(b[1]); if (na === nb) continue; const e = na ? a[0] : b[0], s = na ? -1 : 1, u = F(e + s * w * 1e-3), v = F(e + s * w * 1e-6), z = F(e + s * w * 1e-9); bad = v > u * 1.4 && z > v * 1.2 && z > 3; }
      if (!bad) { let k = 0; P.forEach((q, i) => { if (Math.abs(q[1]) > Math.abs(P[k][1]) || !isFinite(P[k][1])) k = i; }); let c = P[k][0], h = w / 320, m = Math.abs(P[k][1]), g = 0, m0 = m; for (let r = 0; r < 4; r++) { let bx = c, bm = 0; for (let j = -32; j <= 32; j++) { const v = F(c + h * j / 32); if (v > bm) { bm = v; bx = c + h * j / 32; } } if (bm > m * 4) g++; m = bm; c = bx; h /= 24; } bad = g >= 3 || m > 1e6 * m0; }
      if (!bad) return Y9; const A = Y9.map(Math.abs).sort((a, b) => a - b), R = 2.4 * A[Math.floor(A.length * .8)]; return R > 0 ? Y9.map(v => Math.max(-R, Math.min(R, v))) : Y9; };
    let [y0, y1] = p.y || (() => { const ys = Object.values(curves).flatMap(o => tame(o)); (p.points || []).forEach(q => q.at && ys.push(q.at[1])); pathPts().forEach(q => ys.push(q[1])); return ys.length ? [Math.min(0, ...ys), Math.max(...ys) * 1.12 || 1] : [0, 1]; })();
    if (p.equal) { const r = (y1 - y0) / (x1 - x0); let iw = pw - m.l - m.r, ih = iw * r; if (ih > 520) { ih = 520; iw = ih / r; } if (ih < 200) { ih = 200; iw = ih / r; } pw = iw + m.l + m.r; ph = ih + m.t + m.b; }   // 一單位在兩軸一樣長（圓就是圓）
    const X = d3.scaleLinear([x0, x1], [m.l, pw - m.r]), Y = d3.scaleLinear([y0, y1], [ph - m.b, m.t]);
    const clipId = 'pc' + (++uid); { const dd = el('defs', {}, sv); const cp = el('clipPath', { id: clipId }, dd); el('rect', { x: m.l - 2, y: m.t - 6, width: pw - m.r - m.l + 8, height: ph - m.b - m.t + 8 }, cp); }
    const ax = el('g', { 'data-k': 'axes' }, sv);
    el('path', { d: `M${m.l},${Y(Math.max(y0, Math.min(y1, 0)))} H${pw - m.r + 10}`, stroke: '#6b6b75', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none' }, ax);
    el('path', { d: `M${X(Math.max(x0, Math.min(x1, 0)))},${ph - m.b + 4} V${m.t - 10}`, stroke: '#6b6b75', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none' }, ax);
    if (p.ticks !== false) {   // 刻度字固定在圖框左緣、下緣（不跟著 0 軸跑進曲線裡，也不給擺字器搬動）
      const yb = ph - m.b, xl = m.l; const yAx = Y(Math.max(y0, Math.min(y1, 0))), xAx = X(Math.max(x0, Math.min(x1, 0)));
      if (Math.abs(yAx - yb) > 2) el('path', { d: `M${m.l},${yb} H${pw - m.r}`, stroke: '#bbb', 'stroke-width': 1.2, fill: 'none' }, ax);
      if (Math.abs(xAx - xl) > 2) el('path', { d: `M${xl},${yb} V${m.t}`, stroke: '#bbb', 'stroke-width': 1.2, fill: 'none' }, ax);
      (p.xticks ? Object.keys(p.xticks).map(Number).filter(v => v >= x0 && v <= x1) : X.ticks(6)).forEach(t => { el('path', { d: `M${X(t)},${yb} v6`, stroke: '#999', 'stroke-width': 1.2 }, ax); const tt = el('text', { x: X(t), y: yb + 24, 'text-anchor': 'middle', 'font-size': 18, fill: '#666', 'data-tick': 1 }, ax); tt.textContent = p.xticks ? (p.xticks[t] ?? p.xticks[String(t)] ?? '') : +t.toFixed(3); });
      (p.yticks ? Object.keys(p.yticks).map(Number).filter(v => v >= y0 && v <= y1) : Y.ticks(5)).forEach(t => { el('path', { d: `M${xl},${Y(t)} h-6`, stroke: '#999', 'stroke-width': 1.2 }, ax); const tt = el('text', { x: xl - 9, y: Y(t) + 6, 'text-anchor': 'end', 'font-size': 18, fill: '#666', 'data-tick': 1 }, ax); tt.textContent = p.yticks ? (p.yticks[t] ?? '') : +t.toFixed(3); }); }
    if (p.xlabel) { const t = el('text', { x: pw - m.r, y: ph - 5, 'text-anchor': 'end', 'font-size': 18, fill: INK }, ax); t.textContent = p.xlabel; }
    if (p.ylabel) { const t = el('text', { x: m.l + 8, y: m.t - 2, 'font-size': 18, fill: INK }, ax); t.textContent = p.ylabel; }
    const pal = ['#1f5fbf', ACC, '#2e9b57', '#8a3fbf', '#c2185b'];
    const inY = y => isFinite(y) ? Math.max(y0, Math.min(y1, y)) : Math.max(y0, Math.min(y1, 0));   /* 面積不超出畫框 */
    /* zones：x 軸上的一段整條塗淡色、名字寫在頂端（安全區、危險區、各階段），不用有曲線 */
    const ZN = [].concat(p.zones || p.bands || []).filter(z => z && typeof z === 'object'), znc = z => { const n = [...new Set(ZN.map(q => String(q.label ?? '')))]; return n.length < ZN.length && z.label ? n.indexOf(String(z.label)) : ZN.indexOf(z); };
    /* 三段以上：名字盡量全部同一排（上面或下面，曲線走不到的那邊），不要一上一下 */
    const zrow = ZN.length < 3 || ZN.some(z => z.at) ? null : (() => { const k = 40 * (y1 - y0) / (ph - m.t - m.b), hit = lo => ZN.some(z => { const a = Math.max(x0, z.from != null ? +z.from : x0), b = Math.min(x1, z.to != null ? +z.to : x1), c = (a + b) / 2, h = Math.min((b - a) / 2, ([...String(z.label ?? '')].length * 9 + 6) * (x1 - x0) / (pw - m.l - m.r)); for (let q = -4; q <= 4; q++) for (const o of Object.values(curves)) { const v = o.f(c + h * q / 4); if (isFinite(v) && (lo ? v < y0 + k : v > y1 - k)) return true; } return false; }); return !hit(true) ? 'bottom' : !hit(false) ? 'top' : null; })();
    ZN.forEach((z, i) => { if (!z || typeof z !== 'object') return; const a = Math.max(x0, z.from != null ? +z.from : x0), b = Math.min(x1, z.to != null ? +z.to : x1); if (!(b > a)) return; const c = CN[z.color] || z.color || pal[znc(z) % pal.length], g = el('g', { 'data-k': 'zone:' + (z.id || z.label || i) }, sv); el('rect', { x: X(a), y: m.t, width: X(b) - X(a), height: ph - m.b - m.t, fill: c, 'fill-opacity': i % 2 ? .13 : .2 }, g); if (i || a > x0) el('path', { d: `M${X(a)},${m.t} V${ph - m.b}`, stroke: c, 'stroke-width': 1.4, opacity: .55 }, g); if (z.label) { /* 名字放在曲線走不到的那一頭；太窄就放到圖外下面會擠，改成交錯兩排 */ const W9 = [...String(z.label)].reduce((q, ch) => q + (ch.charCodeAt(0) > 255 ? 18 : 10), 0), mid = (a + b) / 2, ys = Object.values(curves).map(o => o.f(mid)).filter(isFinite), top = ys.length ? Math.max(...ys) < (y0 + y1) / 2 : !/bottom|下/.test(z.at || ''), low = z.at ? /bottom|下/.test(z.at) : zrow ? zrow === 'bottom' : !top, tight = W9 > X(b) - X(a) + 6, hx = Math.max(m.l + W9 / 2 + 6, Math.min(pw - m.r - W9 / 2, (X(a) + X(b)) / 2)); const t = el('text', { x: hx, y: low ? ph - m.b - 12 - (tight ? (i % 2 ? 24 : 0) : 0) : m.t + 22 + (tight ? (i % 2 ? 24 : 0) : 0), 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: c }, g); t.textContent = z.label; } });
    /* 塗色的區域很小時（無謂損失、兩條線夾的小三角形）：加深、加邊線，沒指定顏色就挑一個線和點都沒用到的。以前一律淡橘色，和點的光暈同色，被三個光暈蓋到看不見（12/29） */
    const shLow = s => s.lower && curves[s.lower] ? curves[s.lower].f : s.base != null ? () => +s.base : () => Math.max(y0, 0);
    const shSmall = (s, o, a, b) => { const lo = shLow(s); let A = 0; for (let k = 0; k < 40; k++) { const x = a + (b - a) * (k + .5) / 40, h = Math.abs(Y(inY(o.f(x))) - Y(inY(lo(x)))); if (isFinite(h)) A += h * Math.abs(X(b) - X(a)) / 40; } return A < 5200; };
    const shCol = ['#8a3fbf', '#2e9b57', '#c2185b'].find(c => !Object.values(curves).some((o, i) => (o.c.color || pal[i % pal.length]).toLowerCase() === c || o.c.color === CN['紫'] && c === '#8a3fbf' || o.c.color === CN['綠'] && c === '#2e9b57')) || '#1aa3a3';
    (p.shade || []).forEach((s, i) => { const o = curves[s.under]; if (!o) return; const a = s.from ?? x0, b = s.to ?? x1; const pts = []; for (let k = 0; k <= 80; k++) { const x = a + (b - a) * k / 80; pts.push([X(x), Y(inY(o.f(x)))]); }
      const g = el('g', { 'data-k': 'shade:' + (s.label || i) }, sv), near = shSmall(s, o, a, b), fc = s.color || (near ? shCol : ACC), fo = near ? .5 : .22, ed = near ? { stroke: fc, 'stroke-width': 2, 'stroke-linejoin': 'round' } : { stroke: 'none' };
      /* 下緣：預設 x 軸；base＝水平線（消費者剩餘＝需求線和價格線之間）；lower＝另一條曲線（兩曲線之間的面積） */
      const lo = s.lower && curves[s.lower] ? x => curves[s.lower].f(x) : s.base != null ? () => +s.base : null;
      if (lo) { const bt = []; for (let k = 80; k >= 0; k--) { const x = a + (b - a) * k / 80; bt.push([X(x), Y(inY(lo(x)))]); } el('path', { d: `M${pts.map(q => q.join(',')).join(' L')} L${bt.map(q => q.join(',')).join(' L')} Z`, fill: fc, 'fill-opacity': fo, ...ed }, g); }
      else el('path', { d: `M${X(a)},${Y(Math.max(y0, 0))} L${pts.map(q => q.join(',')).join(' L')} L${X(b)},${Y(Math.max(y0, 0))} Z`, fill: fc, 'fill-opacity': fo, ...ed }, g);
      if (s.label) { const xm = lo ? a + (b - a) * .35 : (a + b) / 2, ym = lo ? (o.f(xm) + lo(xm)) / 2 : o.f(xm) / 2.2; const t = el('text', { x: X(xm), y: Y(ym), 'text-anchor': 'middle', 'font-size': 18, fill: near ? fc : '#a0441a', 'data-label': 1 }, g); t.textContent = s.label; } });
    /* 黎曼和：曲線下面切 n 個長方形（left／right／mid 取高），下一格改 n 長方形會變細變多（同 key 依序長出來） */
    [].concat(p.riemann || []).forEach((r, ri) => { const o = curves[r.under || r.of || Object.keys(curves)[0]]; if (!o) return; const a = +(r.from ?? x0), b = +(r.to ?? x1), n = Math.max(1, Math.min(200, Math.round(+r.n || 6))), dx = (b - a) / n, rule = r.rule || 'left', c = r.color || '#2f6fd6';
      const g = el('g', { 'data-k': 'riem:' + ri }, sv); for (let k = 0; k < n; k++) { const xl = a + k * dx, xs = rule === 'right' ? xl + dx : rule === 'mid' ? xl + dx / 2 : xl, h = o.f(xs); if (!isFinite(h)) continue; const yb = Y(Math.max(y0, Math.min(y1, 0))), yt = Y(Math.max(y0, Math.min(y1, h)));
        el('rect', { x: X(xl), y: Math.min(yb, yt), width: Math.max(.5, X(xl + dx) - X(xl)), height: Math.abs(yb - yt), fill: c, 'fill-opacity': .18, stroke: c, 'stroke-width': n > 40 ? .6 : 1.4, 'data-k': `rr:${ri}:${k}`, 'data-grow': 'y' }, g); }
      if (r.label) { const t = el('text', { x: X(x0) + 16, y: Y(y1) + 24, 'text-anchor': 'start', 'font-size': 22, 'font-weight': 700, fill: '#1f4f9f', 'data-k': 'rl:' + r.label }, g); t.textContent = r.label; } });   /* 標在左上角（不擠在長條之間） */
    Object.entries(curves).forEach(([id, o], i) => { const col = o.c.color || pal[i % pal.length]; const g = el('g', { 'data-k': 'curve:' + id }, sv);
      /* 只留畫框裡的線段：超出去的在邊界切掉（以前留在圖裡，1/x、tan x 會把整張圖擠出畫框）；兩點之間是漸近線就斷開，不要連成一條直線 */
      const segs = []; let cur = []; const pad = (y1 - y0) * 4 / Math.max(1, ph - m.t - m.b), lo = y0 - pad, hi = y1 + pad, inn = y => y >= lo && y <= hi, end = () => { if (cur.length > 1) segs.push(cur); cur = []; }, put = (x, y) => cur.push([X(x), Y(y)]);
      const pole = (a, ya, b, yb) => { if (Math.abs(yb - ya) < (y1 - y0) * .4) return false; for (let it = 0; it < 40; it++) { const c = (a + b) / 2, yc = o.f(c); if (!isFinite(yc) || Math.abs(yc) > 50 * (Math.abs(y0) + Math.abs(y1) + Math.abs(y1 - y0))) return true; if (Math.abs(yc - ya) > Math.abs(yb - yc)) { b = c; yb = yc; } else { a = c; ya = yc; } } return false; };
      const edge = (x, y, xo, yo) => { const e = yo > hi ? hi : lo; return [x + (xo - x) * (e - y) / (yo - y), e]; };
      for (let k = 0; k < o.pts.length; k++) { const [x, y] = o.pts[k]; if (!isFinite(y)) { end(); continue; } const q = o.pts[k - 1]; if (q && isFinite(q[1])) { const [xq, yq] = q; if (!(inn(y) && inn(yq) && Math.abs(y - yq) < (y1 - y0) * .4) && pole(xq, yq, x, y)) { if (cur.length && inn(yq)) { const up = o.pts[k - 2] && isFinite(o.pts[k - 2][1]) ? yq > o.pts[k - 2][1] : yq > 0; put(xq, up ? hi : lo); } end(); if (inn(y)) { const n = o.pts[k + 1], up = n && isFinite(n[1]) ? y > n[1] : y > 0; put(x, up ? hi : lo); put(x, y); } continue; }
            if (inn(yq) !== inn(y)) { const c = inn(yq) ? edge(xq, yq, x, y) : edge(x, y, xq, yq); if (inn(yq)) { put(c[0], c[1]); end(); } else { put(c[0], c[1]); put(x, y); } continue; }
            if (!inn(y) && (y > hi) !== (yq > hi)) { put(...edge(xq, yq, x, y).map((v, i) => i ? (yq > hi ? hi : lo) : xq + (x - xq) * ((yq > hi ? hi : lo) - yq) / (y - yq))); put(xq + (x - xq) * ((y > hi ? hi : lo) - yq) / (y - yq), y > hi ? hi : lo); end(); continue; } }
        if (inn(y)) put(x, y); } end();
      const path = el('path', { 'clip-path': `url(#${clipId})`, d: segs.map(s => 'M' + s.map(q => q.map(v => v.toFixed(1)).join(',')).join(' L')).join(' '), stroke: col, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': o.c.dash ? 'butt' : 'round', fill: 'none', 'stroke-dasharray': o.c.dash ? '9 7' : '' }, g);
      path.dataset.pts = JSON.stringify(segs.flat()); path.dataset.box = [m.l, m.t, pw - m.l - m.r, ph - m.t - m.b].join();
      if (o.c.label) { const vis = segs.flat().filter(q => q[1] > m.t + 10 && q[1] < ph - m.b - 10); const q = vis[Math.round(vis.length * (o.c.labelAt ?? .92)) - 1] || vis[vis.length - 1] || (a9 => a9[Math.round(a9.length * .92) - 1])(segs.flat()) /* 整條貼著上下緣：還是標在自己的線旁邊，以前跑到右上角、像在標別條 */ || [pw - m.r, m.t];
        const t = el('text', { x: q[0] + 6, y: q[1] - 10, 'font-size': 21, fill: col, 'font-weight': 750, 'data-label': 1, 'data-ax': q[0], 'data-ay': q[1] }, g); t.textContent = o.c.label; } });
    /* 挖空的點：(x²−1)/(x−1) 在 x＝1 沒有定義，但左右兩邊靠近同一個值 → 畫空心圈（以前畫成沒斷的直線，等於教錯） */
    const HOLE = []; Object.entries(curves).forEach(([id, o], i) => { const w = x1 - x0, st = w <= 30 ? .5 : w <= 400 ? 1 : 0, C = new Set((Array.isArray(p.holes) ? p.holes : []).map(h => +(Array.isArray(h) ? h[0] : h && h.x != null ? h.x : h))); if (st) for (let x = Math.ceil(x0 / st) * st; x <= x1 + 1e-9; x += st) C.add(x);
      C.forEach(x => { if (!isFinite(x) || x <= x0 || x >= x1 || isFinite(o.f(x))) return; const d = w * 1e-6, a = o.f(x - d), b = o.f(x + d), y = (a + b) / 2; if (!isFinite(y) || Math.abs(a - b) > (y1 - y0) * 1e-3 || y < y0 || y > y1) return; HOLE.push([id, x, +y.toFixed(6), o.c.color || pal[i % pal.length]]); }); });
    HOLE.slice(0, 8).forEach(([id, x, y, c], i) => { const g = el('g', { 'data-k': 'hole:' + id + ':' + x }, sv); el('circle', { cx: X(x), cy: Y(y), r: 8, fill: '#fff', stroke: c, 'stroke-width': 3.2 }, g); if (HOLE.length < 4 && !(p.points || []).some(q => Math.abs((q.at ? +q.at[0] : +q.x) - x) < 1e-6)) { const n = v => String(+v.toFixed(3)).replace('-', '−'), t = el('text', { x: X(x) + 14, y: Y(y) + 26, 'font-size': 18, 'font-weight': 700, fill: c, 'data-label': 1, 'data-ax': X(x), 'data-ay': Y(y) }, g); t.textContent = `(${n(x)}, ${n(y)}) 沒有定義`; } });
    // 先算所有點的資料座標（曲線上的點、交點），之後線可以引用點名
    const PT = {}; p.points = p.points.filter(q => (q.on && curves[q.on] && (!q.on2 || curves[q.on2]) && (q.on2 || isFinite(+q.x))) || (Array.isArray(q.at) && isFinite(+q.at[0]) && isFinite(+q.at[1])));   /* 點在不存在的曲線上、或沒給座標：略過（以前整張丟錯） */
    p.points.forEach(q => { let x, y; if (q.on && q.on2) { const f = curves[q.on].f, g2 = curves[q.on2].f; let a = x0, b = x1, fa = f(a) - g2(a); for (let k = 0; k < 60; k++) { const c = (a + b) / 2, fc = f(c) - g2(c); if (fa * fc <= 0) b = c; else { a = c; fa = fc; } } x = (a + b) / 2; y = f(x); }
      else if (q.on) { x = +q.x; y = curves[q.on].f(x); } else [x, y] = [+q.at[0], +q.at[1]]; q._x = x; q._y = y; if (q.label) { PT[q.label] = [x, y]; PT[String(q.label).trim()] = PT[String(q.label).trim()] || [x, y]; } });
    const deriv = (f, x) => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
    const arr0 = v => Array.isArray(v) ? v : [];
    (p.lines || []).forEach(l => {
      if (l.through && arr0(l.through).length < 2) { l._bad = 1; return; }
      if (l.through) { const [A, B] = l.through.map(n => PT[n] || PT[String(n).trim()]); if (!(A && B)) { SB.issues.push({ kind: 'plot-point-missing', msg: l.through.filter(n => !PT[n]).join('、') + ' 不是已命名的點' }); l._bad = 1; }   /* 以前點找不到時這條線變成從左下角畫到右上角的斜線 */ if (A && B) { const m2 = (B[1] - A[1]) / (B[0] - A[0]); const vert = Math.abs(B[0] - A[0]) < 1e-9 * (Math.abs(x1 - x0) + 1); const ext = l.extend === false ? [A, B] : vert ? [[A[0], y0], [A[0], y1]] : [[x0, A[1] + m2 * (x0 - A[0])], [x1, A[1] + m2 * (x1 - A[0])]]; l.from = ext[0]; l.to = ext[1]; l._slope = m2; } }
      if (l.tangent && curves[l.tangent]) { const f = curves[l.tangent].f; let xt = l.x != null ? parseFloat(l.x) : l.at != null ? (PT[l.at] ? PT[l.at][0] : parseFloat(l.at)) : null; if (!l.slopeOf && !Number.isFinite(xt)) { SB.issues.push({ kind: 'plot-point-missing', msg: 'tangent 沒有 x' }); l._bad = 1; return; }
        if (l.slopeOf && arr0(l.slopeOf).map(n => PT[n]).filter(Boolean).length < 2) { SB.issues.push({ kind: 'plot-point-missing', msg: 'slopeOf ' + JSON.stringify(l.slopeOf) }); l._bad = 1; return; }
        if (l.slopeOf) { const [A, B] = l.slopeOf.map(n => PT[n]); const m2 = (B[1] - A[1]) / (B[0] - A[0]); const lo = Math.min(A[0], B[0]), hi = Math.max(A[0], B[0]); let best = null;
          for (let k = 1; k < 400; k++) { const x = lo + (hi - lo) * k / 400; const d = deriv(f, x) - m2; if (best === null || Math.abs(d) < Math.abs(best[1])) best = [x, d]; } xt = best[0]; }
        const m2 = deriv(f, xt), y = f(xt); const half = (x1 - x0) * (l.len || .35); l.from = [xt - half, y - m2 * half]; l.to = [xt + half, y + m2 * half]; delete l.x; l.dash = l.dash ?? false;
        if (l.mark) { (p.points = p.points || []).push({ at: [xt, y], label: l.mark, drop: l.drop, _x: xt, _y: y }); } } });
    (p.lines || []).forEach((l, i) => { if (!l || l._bad) return; const g = el('g', { 'data-k': 'line:' + (l.label || i) }, sv);
      const a = l.from || [l.x ?? x0, l.y ?? y0], b = l.to || [l.x ?? x1, l.y ?? y1];
      const A = l.x != null && !l.from ? [l.x, y0] : l.y != null && !l.from ? [x0, l.y] : a, B = l.x != null && !l.to ? [l.x, y1] : l.y != null && !l.to ? [x1, l.y] : b;
      if (![A[0], A[1], B[0], B[1]].every(isFinite)) { g.remove(); return; }
      el('path', { d: `M${X(A[0])},${Y(A[1])} L${X(B[0])},${Y(B[1])}`, stroke: l.color || ((l.x != null && !l.from && +l.x === 0) || (l.y != null && !l.from && +l.y === 0) ? ACC : '#555') /* 剛好疊在座標軸上：換顏色才看得到 */, 'stroke-width': (l.x != null && !l.from && +l.x === 0) || (l.y != null && !l.from && +l.y === 0) ? 3.4 : 2.2, fill: 'none', 'stroke-dasharray': l.dash === false ? '' : '7 6', 'marker-end': l.arrow ? 'url(#arr)' : '' }, g);
      if (l.label) { const t = el('text', { x: X(B[0]) + 6, y: Y(B[1]) + (l.x != null ? 18 : -8), 'font-size': 18, fill: l.color || '#444', 'data-label': 1, 'data-ax': X(B[0]), 'data-ay': Y(B[1]) }, g); t.textContent = l.label; } });
    (p.paths || []).forEach((P, i) => { const pts = pathOf(P); if (pts.length < 2) { SB.issues.push({ kind: 'plot', panel: p.id, msg: '路徑點太少' }); return; } const col = CN[P.color] || P.color || pal[(i + 1) % pal.length]; const g = el('g', { 'data-k': 'path:' + (P.id || i) }, sv);
      const d = 'M' + pts.map(q => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' L') + (P.closed ? ' Z' : '');
      if (P.fill) el('path', { d, fill: col, 'fill-opacity': .15, stroke: 'none' }, g);
      el('path', { d, stroke: col, 'stroke-width': 3.2, fill: 'none', 'stroke-dasharray': P.dash ? '9 7' : '' }, g);
      // 方向箭頭：每一段（使用者給的轉折點之間）中間放一個
      if (P.arrows !== false) { const marks = []; let acc = [pts[0]]; const corners = new Set(); (P.pts || []).forEach(q => { if (Array.isArray(q)) corners.add(+q[0] + ',' + +q[1]); });
        for (let k = 1; k < pts.length; k++) { acc.push(pts[k]); if (corners.has(pts[k][0] + ',' + pts[k][1]) || k === pts.length - 1) { if (acc.length >= 2) marks.push(acc); acc = [pts[k]]; } }
        marks.forEach(seg => { const sp = seg.map(q => [X(q[0]), Y(q[1])]); let L = 0; const cum = [0]; for (let k = 1; k < sp.length; k++) { L += Math.hypot(sp[k][0] - sp[k - 1][0], sp[k][1] - sp[k - 1][1]); cum.push(L); } if (L < 30) return;
          let k = cum.findIndex(c => c >= L / 2); k = Math.max(1, k); const a = sp[k - 1], b = sp[k], t = (L / 2 - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1); const mx = a[0] + (b[0] - a[0]) * t, my = a[1] + (b[1] - a[1]) * t, an = Math.atan2(b[1] - a[1], b[0] - a[0]);
          el('path', { d: `M${mx + 9 * Math.cos(an)},${my + 9 * Math.sin(an)} L${mx - 7 * Math.cos(an) + 7 * Math.sin(an)},${my - 7 * Math.sin(an) - 7 * Math.cos(an)} L${mx - 7 * Math.cos(an) - 7 * Math.sin(an)},${my - 7 * Math.sin(an) + 7 * Math.cos(an)} Z`, fill: col }, g); }); }
      (P.labels || []).forEach((lb, k) => { const q = (P.pts || []).filter(Array.isArray)[k]; if (!q || !lb) return; el('circle', { cx: X(+q[0]), cy: Y(+q[1]), r: 5, fill: col }, g); const t = el('text', { x: X(+q[0]) + 8, y: Y(+q[1]) - 8, 'font-size': 19, 'font-weight': 600, fill: INK, 'data-label': 1, 'data-ax': X(+q[0]), 'data-ay': Y(+q[1]) }, g); t.textContent = lb; });
      if (P.label) { const c = P._ln ? pts[Math.floor(pts.length * .6)] : pts.reduce((z, q) => [z[0] + q[0] / pts.length, z[1] + q[1] / pts.length], [0, 0]); const t = el('text', { x: X(c[0]), y: Y(c[1]) + 6, 'text-anchor': 'middle', 'font-size': 19, fill: col, 'data-label': 1, 'data-ax': X(c[0]), 'data-ay': Y(c[1]) }, g); t.textContent = P.label; } });
    (p.points || []).forEach((q, i) => { const x = q._x, y = q._y;
      const g = el('g', { 'data-k': 'pt:' + (q.label || i) }, sv);
      if (q.drop) el('path', { d: `M${X(x)},${Y(y)} V${Y(Math.max(y0, 0))} M${X(x)},${Y(y)} H${X(Math.max(x0, 0))}`, stroke: '#999', 'stroke-dasharray': '5 5', 'stroke-width': 1.5, fill: 'none' }, g);
      /* 旁邊就有別的點：光暈會互相蓋住、也蓋住中間塗的顏色，就不畫光暈、點小一點 */
      const crowd = p.points.some(z => z !== q && Math.hypot(X(z._x) - X(x), Y(z._y) - Y(y)) < 72);
      if (!crowd) el('circle', { cx: X(x), cy: Y(y), r: 15, fill: q.color || ACC, opacity: .18 }, g); el('circle', { cx: X(x), cy: Y(y), r: crowd ? 6.5 : 8, fill: q.color || ACC, stroke: '#fff', 'stroke-width': 2.5 }, g);
      if (q.label) { const t = el('text', { x: X(x) + 13, y: Y(y) - 13, 'font-size': 20, 'font-weight': 700, fill: INK, 'data-label': 1, 'data-ax': X(x), 'data-ay': Y(y) }, g); t.textContent = q.label; } });
    const defs = el('defs', {}, sv); const mk = el('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#555' }, mk);
    sv.setAttribute('data-placelabels', '1');
    return sv;
  };
  // 流程圖改由引擎自己排：讀 Mermaid flowchart 語法 → ELK 分層排版＋自動折行（長鏈會蛇行排滿畫面），不再擠成一條細線
  function parseFlow(src) {
    const lines = String(src).split('\n'); const m0 = lines[0].trim().match(/^(flowchart|graph)\s*(LR|RL|TD|TB|BT)?/); if (!m0) return null;
    const nodes = new Map(), edges = []; const shapeRe = /^([A-Za-z0-9_\u4e00-\u9fff]+)\s*(\["[^"]*"\]|\("[^"]*"\)|\{"[^"]*"\}|\(\(.*?\)\)|\[\[.*?\]\]|\[\(.*?\)\]|\[\/.*?\/\]|\[.*?\]|\(\[.*?\]\)|\(.*?\)|\{\{.*?\}\}|\{.*?\}|>.*?\])?/;
    const node = (tok) => { tok = tok.trim().replace(/:::\w+$/, ''); const m = tok.match(shapeRe); if (!m) return null; const id = m[1]; let label = m[2] ? m[2].replace(/^[\[\(\{>\/]+|[\]\)\}\/]+$/g, '') : null; if (label) label = label.replace(/^"|"$/g, '').replace(/<br\s*\/?>/g, '\n');
      const shape = m[2] ? (m[2].startsWith('{') ? 'diamond' : m[2].startsWith('((') ? 'circle' : m[2].startsWith('(') ? 'round' : 'rect') : null;
      const o = nodes.get(id) || { id, label: id, shape: 'rect' }; if (label) o.label = label; if (shape) o.shape = shape; nodes.set(id, o); return id; };
    /* 寫了 classDef／class／style（前面的字變淡、這一個標亮）：以前整行略過，旁白說變淡、圖上沒變 */
    const CD = {}, CL = new Map(), css = s => Object.fromEntries(String(s).split(',').map(z => z.split(':').map(q => q.trim())).filter(z => z.length === 2)); const put = (ids, c) => ids.split(',').map(z => z.trim()).filter(Boolean).forEach(z => CL.set(z, c));
    for (let ln of lines.slice(1)) { ln = ln.trim().replace(/;$/, ''); let m; if (m = ln.match(/^classDef\s+(\S+)\s+(.+)$/)) CD[m[1]] = css(m[2]); else if (m = ln.match(/^class\s+(.+?)\s+([\w\u4e00-\u9fff-]+)$/)) put(m[1], m[2]); else if (m = ln.match(/^style\s+(\S+)\s+(.+)$/)) { CD['#' + m[1]] = css(m[2]); put(m[1], '#' + m[1]); } else for (const q of ln.matchAll(/([A-Za-z0-9_\u4e00-\u9fff]+)\s*(?:\[[^\]]*\]|\([^)]*\)|\{[^}]*\})?:::([\w-]+)/g)) put(q[1], q[2]); }
    for (let ln of lines.slice(1)) { ln = ln.trim().replace(/;$/, ''); if (!ln || /^(subgraph|end$|classDef|class |style |linkStyle|%%|direction)/.test(ln)) continue;
      ln = ln.replace(/-\.\s*([^-.>|][^>|]*?)\s*\.->/g, '-.->|$1|').replace(/==\s*([^=>|][^>|]*?)\s*==>/g, '==>|$1|'); const parts = ln.split(/\s*(--\s*[^->|]+?\s*-->|~{3,}|<?(?:-\.+-|-{2,}|={2,})(?:>|[xo](?=[\s|]))?\s*(?:\|[^|]*\|)?)\s*/);
      if (parts.length === 1) { node(parts[0]); continue; }
      let prev = node(parts[0]); for (let i = 1; i < parts.length; i += 2) { const op = parts[i]; const lab = (op.match(/\|([^|]*)\|/) || op.match(/^--\s*(.+?)\s*-->$/) || [])[1]; const cur = node(parts[i + 1]); if (prev && cur && /^~+$/.test(op.trim())) { prev = cur; continue; } if (prev && cur) edges.push({ from: prev, to: cur, label: lab ? lab.trim().replace(/^"|"$/g, '') : '', dash: /-\./.test(op), head: /^[^|]*>/.test(op) ? 'arr' : /x\s*(\||$)/.test(op) ? 'x' : /o\s*(\||$)/.test(op) ? 'o' : '' }); prev = cur; } }
    CL.forEach((c, id) => { const n = nodes.get(id), d = CD[c] || {}; if (!n) return; if (/dim|fade|gray|grey|old|forget|淡|灰/i.test(c) || /^#([a-f])\1?\1?[a-f]?/i.test(d.color || '') && /^#(9|a|b|c)/i.test(d.color || '')) n.dim = 1; else { n.fill = d.fill; n.stroke = d.stroke || (/hot|key|now|focus|hl|亮/i.test(c) || d.fill ? '#e0662b' : null); } });
    return nodes.size ? { dir: m0[2] || 'TD', nodes: [...nodes.values()], edges } : null;
  }
  const ctxM = document.createElement('canvas').getContext('2d');
  const textW = (t, fs) => { ctxM.font = `${fs}px "Noto Sans CJK TC", sans-serif`; return ctxM.measureText(t).width; };
  function wrapLabel(t, fs, maxW) { const out = []; for (const para of String(t).split('\n')) { let cur = ''; for (const ch of [...para]) { if (textW(cur + ch, fs) > maxW && cur) { out.push(cur); cur = ch; } else cur += ch; }
      /* 最後一行只剩一兩個字（「主力攻／營」）：改成平均分行，附近有標點就在標點後面斷 */ const T = [...para], k = out.length; if (k && [...cur].length < 3 && T.length > 6 && T.length <= 26 && textW(para, fs) <= maxW * 1.3) { let c = Math.ceil(T.length / 2); for (let j = 0; j < 4; j++) { const q = [c + j, c - j].find(z => /[，、：；,:;]/.test(T[z - 1] || '')); if (q) { c = q; break; } } out.pop(); out.push(T.slice(0, c).join('')); cur = T.slice(c).join(''); }
      out.push(cur); } return out; }
  function crossings(res) { const segs = []; (res.edges || []).forEach((e, i) => (e.sections || []).forEach(sc => { const pts = [sc.startPoint, ...(sc.bendPoints || []), sc.endPoint]; for (let k = 1; k < pts.length; k++) segs.push([pts[k - 1], pts[k], i]); }));
    let n = 0; for (let a = 0; a < segs.length; a++) for (let b = a + 1; b < segs.length; b++) { const [p1, p2, i] = segs[a], [p3, p4, j] = segs[b]; if (i === j) continue;
      const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x); if (Math.abs(d) < 1e-9) continue; const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d, u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d; if (t > .02 && t < .98 && u > .02 && u < .98) n++; } return n; }
  R.flow = async (p, g) => {
    const FS = 20, elk = new ELK(); const kids = g.nodes.map(n => { const ls = wrapLabel(n.label, FS, 230); const w = Math.max(...ls.map(l => textW(l, FS))) + 34; const h = ls.length * 26 + 22;
      n._ls = ls; const sz = n.shape === 'diamond' ? [w * 1.5, h * 1.6] : n.shape === 'circle' ? [Math.max(w, h) + 6, Math.max(w, h) + 6] : [w, h]; return { id: n.id, width: sz[0], height: sz[1] }; });
    const es = g.edges.map((e, i) => ({ id: 'e' + i, sources: [e.from], targets: [e.to], labels: e.label ? [{ text: e.label, width: textW(e.label, 18) + 10, height: 24 }] : [] }));
    const dir = { LR: 'RIGHT', RL: 'LEFT', TD: 'DOWN', TB: 'DOWN', BT: 'UP' }[g.dir];
    // 目標框＝這個舞台實際能用的大小（手機直的、平板橫的），不是固定 1180×560；作者寫的方向（TD 流程圖有迴圈時尤其）優先
    const stg = document.getElementById('stage'), FW = Math.max(480, ((stg && stg.clientWidth) || 1280) - 100), FH = Math.max(360, ((stg && stg.clientHeight) || 800) - 240);
    let best = null;
    for (const d of [dir, dir === 'RIGHT' || dir === 'LEFT' ? 'DOWN' : 'RIGHT']) for (const wrap of g.edges.length === g.nodes.length - 1 && g.edges.every((e, i) => e.from === g.nodes[i].id && e.to === g.nodes[i + 1].id) ? ['OFF'] : ['OFF', 'MULTI_EDGE']) for (const mo of ['NODES_AND_EDGES', 'NONE']) for (const lg of wrap === 'OFF' && d === dir && g.nodes.length > 4 ? ['46', '24'] : ['46']) for (const rt of (g.nodes.length > 1 && g.nodes.every(n => n.shape === 'circle') ? ['SPLINES'] : g.edges.length > g.nodes.length * 1.25 ? ['ORTHOGONAL', 'POLYLINE'] : ['ORTHOGONAL'])) {
      const res = await elk.layout({ id: 'root', layoutOptions: { 'elk.algorithm': 'layered', 'elk.direction': d, 'elk.edgeRouting': rt, 'elk.spacing.nodeNode': g.edges.length > g.nodes.length * 1.25 ? '44' : '28', 'elk.layered.spacing.nodeNodeBetweenLayers': lg, 'elk.spacing.edgeLabel': '4', 'elk.layered.wrapping.strategy': wrap, 'elk.layered.considerModelOrder.strategy': mo, 'elk.layered.crossingMinimization.forceNodeModelOrder': mo !== 'NONE', 'elk.layered.cycleBreaking.strategy': 'DEPTH_FIRST', 'elk.aspectRatio': String(FW / FH), 'elk.edgeLabels.inline': 'true', 'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF', 'elk.layered.nodePlacement.bk.fixedAlignment': 'BALANCED' }, children: kids.map(k => ({ ...k })), edges: es.map(e => ({ ...e, labels: e.labels.map(l => ({ ...l })) })) });
      const fit = Math.min(FW / res.width, FH / res.height), fit2 = FW < 700 ? Math.min(FW / res.width, Math.min(FH, 420) / res.height) : fit; /* 直的舞台：高度之後還要分給別張圖，排得扁一點才不會一縮就看不見 */ const xs = crossings(res);   // 先求整張放得下（不用推近裁切），再求線交叉少，最後才照作者方向
      /* 折成兩欄會拉出一條繞大圈的長線，而且加一個節點就整張重排：照原方向把層距收緊還放得下，就不折（12/28 模型回饋） */
      const sc = (fit >= (wrap === 'OFF' && d === dir ? .66 : .8) ? 10 : 0) - (wrap === 'OFF' ? 0 : 1.2) - (lg === '24' ? .12 : 0) + Math.min(fit2, 1.6) * (d === dir ? 1.3 : 1) * (wrap === 'OFF' ? 1.3 : 1) * (mo !== 'NONE' ? 1.04 : 1) - xs * .25; if (!best || sc > best.sc) best = { sc, res }; }
    /* 一條直線的流程、一排放不下：排成整齊的蛇形（往右、下一列往左），每格一樣寬。以前交給 elk 折行，會變成 1、2、1、1 個一列，線繞來繞去 */
    { const N = g.nodes, k0 = N[0], line = N.length > 2 && dir !== 'UP' && dir !== 'LEFT' && g.edges.length === N.length - 1 && g.edges.every((e, i) => !e.label && e.from === N[i].id && e.to === N[i + 1].id), tw = kids.reduce((a, k) => a + k.width, 0) + 46 * (N.length - 1);
      if (k0 && line && (dir === 'RIGHT' || FW < 700) && FW / tw < .97) { const cw = Math.max(...kids.map(k => k.width)), ch = Math.max(...kids.map(k => k.height)), gx = 46, gy = 44, mx = Math.max(1, Math.min(N.length - 1, Math.floor((FW * 1.12 + gx) / (cw + gx)))), rows = Math.ceil(N.length / mx), per = Math.ceil(N.length / rows);
        const children = kids.map((k, i) => { const r = Math.floor(i / per), q = i % per, c = r % 2 ? per - 1 - q : q; const own = N[i].shape === 'diamond' || N[i].shape === 'circle' || kids.some((z, m) => N[m].shape === 'diamond'), w = own ? k.width : cw, h = own ? k.height : ch; return { ...k, width: w, height: h, x: c * (cw + gx) + (cw - w) / 2, y: r * (ch + gy) + (ch - h) / 2 }; });
        const edges = es.map((e, i) => { const a = children[i], b = children[i + 1], same = Math.floor(i / per) === Math.floor((i + 1) / per), rt = b.x > a.x; return { ...e, labels: [], sections: [{ startPoint: same ? { x: rt ? a.x + a.width : a.x, y: a.y + a.height / 2 } : { x: a.x + a.width / 2, y: a.y + a.height }, endPoint: same ? { x: rt ? b.x : b.x + b.width, y: b.y + b.height / 2 } : { x: b.x + b.width / 2, y: b.y } }] }; });
        best = { sc: 99, res: { children, edges, width: per * (cw + gx) - gx, height: rows * (ch + gy) - gy } }; } }
    /* 一條鏈＋幾條跳著連（或指回去）的線：鏈照樣一排不動，多出來的畫成弧線。以前交給排版重排，整條鏈換位置，回頭的線還可能沒畫（12/28） */
    { const N = g.nodes, E = g.edges, m = N.length - 1, ch = E.slice(0, m), ex = E.slice(m), IX = new Map(N.map((n, i) => [n.id, i])); if (dir === 'RIGHT' && m >= 2 && ex.length && ex.length <= 5 && ch.length === m && ch.every((e, i) => !e.label && e.from === N[i].id && e.to === N[i + 1].id) && !(ex.length === 1 && !ex[0].dash && !ex[0].label && ex[0].from === N[m].id && ex[0].to === N[0].id) && kids.reduce((a, k) => a + k.width + 40, 0) < FW * 1.25) {
        const h = Math.max(...kids.map(k => k.height)); let x = 0; const children = kids.map(k => { const o = { ...k, x, y: (h - k.height) / 2 }; x += k.width + 40; return o; }), W9 = x - 40, mx = q => children[q].x + children[q].width / 2; let deep = 0;
        const edges = es.map((e, i) => { if (i < m) { const a = children[i], b = children[i + 1]; return { ...e, labels: [], sections: [{ startPoint: { x: a.x + a.width, y: h / 2 }, endPoint: { x: b.x, y: h / 2 } }] }; } const ge = g.edges[i], a = IX.get(ge.from), b = IX.get(ge.to), s = b > a ? 1 : -1, x1 = mx(a) + s * 10, x2 = mx(b) - s * 10 * (a === b ? -1 : 1), H = Math.min(130, 44 + Math.abs(x2 - x1) * .13) + (i - m) * 6, y1 = children[a].y - 2, y2 = children[b].y - 4; deep = Math.max(deep, H); const l = (e.labels || [])[0]; return { ...e, curve: [{ x: x1, y: y1 }, { x: (x1 + x2) / 2, y: Math.min(y1, y2) - H }, { x: x2, y: y2 }], labels: l ? [{ ...l, x: (x1 + x2) / 2 - l.width / 2, y: Math.min(y1, y2) - H - 12 }] : [] }; });
        best.res = { children, edges, width: W9, height: h + deep, _chain: 1 }; } }
    // 單一循環（每個節點一進一出、全部連成一圈）：排成環狀，比折行更像「循環」
    const indeg = {}, outdeg = {}; g.edges.forEach(e => { outdeg[e.from] = (outdeg[e.from] || 0) + 1; indeg[e.to] = (indeg[e.to] || 0) + 1; });
    const isRing = g.nodes.length >= 4 && g.edges.length === g.nodes.length && g.nodes.every(n => indeg[n.id] === 1 && outdeg[n.id] === 1) && (() => { let c = g.nodes[0].id, k = 0; do { c = g.edges.find(e => e.from === c).to; k++; } while (c !== g.nodes[0].id && k <= g.nodes.length); return k === g.nodes.length; })();
    if (isRing && !best.res._chain) { const order = []; let c = g.nodes[0].id; do { order.push(c); c = g.edges.find(e => e.from === c).to; } while (c !== g.nodes[0].id);
      const n = order.length, sz = Object.fromEntries(kids.map(k => [k.id, k])); const rx = Math.max(200, n * 44), ry = Math.max(140, n * 26);
      const res2 = { children: order.map((id, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; const k = sz[id]; return { id, width: k.width, height: k.height, x: rx * Math.cos(a) - k.width / 2, y: ry * Math.sin(a) - k.height / 2, a }; }), edges: [] };
      const C = Object.fromEntries(res2.children.map(c => [c.id, c]));
      g.edges.forEach((e, i) => { const A = C[e.from], B = C[e.to]; const clip = (c, tx, ty) => { const cx = c.x + c.width / 2, cy = c.y + c.height / 2, dx = tx - cx, dy = ty - cy; const t = Math.min(Math.abs(c.width / 2 / (dx || 1e-9)), Math.abs(c.height / 2 / (dy || 1e-9))); return { x: cx + dx * t * 1.08, y: cy + dy * t * 1.08 }; };
        const am = (A.a + B.a) / 2 + (B.a < A.a ? Math.PI : 0); const mid = { x: rx * 1.04 * Math.cos(am), y: ry * 1.04 * Math.sin(am) };
        res2.edges.push({ curve: [clip(A, mid.x, mid.y), mid, clip(B, mid.x, mid.y)], labels: (es[i].labels || []).map(l => ({ ...l, x: mid.x - l.width / 2, y: mid.y - 11 })) }); });
      best.res = res2; }
    const res = best.res; const sv = el('svg', {}); const defs = el('defs', {}, sv); const mk = el('marker', { id: 'fa' + (++uid), viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#8a8c97' }, mk); const mkx = el('marker', { id: 'fx' + uid, viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 9, markerHeight: 9, orient: 'auto' }, defs); el('path', { d: 'M1,1 L9,9 M9,1 L1,9', stroke: '#8a8c97', 'stroke-width': 2 }, mkx); const mko = el('marker', { id: 'fo' + uid, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto' }, defs); el('circle', { cx: 5, cy: 5, r: 3.5, fill: '#fff', stroke: '#8a8c97', 'stroke-width': 1.6 }, mko); const mEnd = ge => ge.head === 'x' ? `url(#${mkx.id})` : ge.head === 'o' ? `url(#${mko.id})` : ge.head === '' ? '' : `url(#${mk.id})`;
    // 菱形、圓形：ELK 當成方框排，線的端點落在外框上（菱形斜邊外面懸空）→ 沿著線的第一段（水平或垂直）推到真正的邊上
    const CH = Object.fromEntries(res.children.map(c => [c.id, c])), SH = Object.fromEntries(g.nodes.map(n => [n.id, n.shape]));
    const snapEnd = (q, id) => { const c = CH[id], sh = SH[id]; if (!c || !q || (sh !== 'diamond' && sh !== 'circle')) return; const cx = c.x + c.width / 2, cy = c.y + c.height / 2, hw = c.width / 2, hh = c.height / 2, tol = 2;
      const side = Math.abs(q.x - (c.x + c.width)) < tol ? 'R' : Math.abs(q.x - c.x) < tol ? 'L' : Math.abs(q.y - c.y) < tol ? 'T' : Math.abs(q.y - (c.y + c.height)) < tol ? 'B' : ''; if (!side) return;
      if (side === 'R' || side === 'L') { const dy = Math.min(Math.abs(q.y - cy), hh), dx = sh === 'diamond' ? hw * (1 - dy / hh) : Math.sqrt(Math.max(0, hw * hw - dy * dy)); q.x = cx + (side === 'R' ? dx : -dx); }
      else { const dx = Math.min(Math.abs(q.x - cx), hw), dy = sh === 'diamond' ? hh * (1 - dx / hw) : Math.sqrt(Math.max(0, hh * hh - dx * dx)); q.y = cy + (side === 'B' ? dy : -dy); } };
    res.edges.forEach((e, i) => { const ge = g.edges[i]; (e.sections || []).forEach(sc => { snapEnd(sc.startPoint, ge.from); snapEnd(sc.endPoint, ge.to); }); });
    res.edges.forEach((e, i) => { const ge = g.edges[i]; const gg = el('g', { 'data-k': 'e:' + ge.from + '>' + ge.to }, sv);
      if (e.curve) { const [a, m2, b] = e.curve; el('path', { d: `M${a.x},${a.y} Q${2 * m2.x - (a.x + b.x) / 2},${2 * m2.y - (a.y + b.y) / 2} ${b.x},${b.y}`, stroke: res._chain ? '#e0662b' : '#8a8c97', 'stroke-width': res._chain ? 2.6 : 1.7, fill: 'none', 'stroke-dasharray': ge.dash ? '7 5' : '', 'marker-end': mEnd(ge) }, gg); }
      (e.sections || []).forEach(sc => { const pts = [sc.startPoint, ...(sc.bendPoints || []), sc.endPoint], bp = sc.bendPoints || [], cub = bp.length && (bp.length + 1) % 3 === 0 && g.nodes.every(n => n.shape === 'circle'); el('path', { d: cub ? `M${pts[0].x},${pts[0].y}` + [...Array((pts.length - 1) / 3)].map((_, j) => ' C' + pts.slice(1 + j * 3, 4 + j * 3).map(q => q.x + ',' + q.y).join(' ')).join('') : 'M' + pts.map(q => q.x + ',' + q.y).join(' L'), stroke: '#8a8c97', 'stroke-width': 1.6, fill: 'none', 'marker-end': mEnd(ge), 'stroke-dasharray': ge.dash ? '6 5' : '' }, gg); });
      (e.labels || []).forEach(l => { const r = el('rect', { x: l.x - 2, y: l.y, width: l.width + 4, height: l.height, fill: '#fff' }, gg); const t = el('text', { x: l.x + l.width / 2, y: l.y + 16, 'text-anchor': 'middle', 'font-size': 18, fill: '#555' }, gg); t.textContent = l.text; }); });
    res.children.forEach(c => { const n = g.nodes.find(q => q.id === c.id); const gg = el('g', { 'data-k': 'n:' + n.id }, sv); const cx = c.x + c.width / 2, cy = c.y + c.height / 2;
      if (n.shape === 'diamond') el('path', { d: `M${cx},${c.y} L${c.x + c.width},${cy} L${cx},${c.y + c.height} L${c.x},${cy} Z`, fill: '#fdf6f1', stroke: '#e9a987', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, gg);
      else if (n.shape === 'circle') el('circle', { cx, cy, r: c.width / 2, fill: '#f4faf6', stroke: '#9fcfae', 'stroke-width': 1.5 }, gg);
      else el('rect', { x: c.x, y: c.y, width: c.width, height: c.height, rx: n.shape === 'round' ? c.height / 2 : 10, fill: n.fill && /^#[0-9a-f]{3,6}$/i.test(n.fill) ? n.fill : n.stroke ? '#fdeee5' : n.shape === 'round' ? '#f4faf6' : '#f6f8fd', stroke: n.stroke || (n.shape === 'round' ? '#9fcfae' : '#b3c7ea'), 'stroke-width': n.stroke ? 2.6 : 1.5 }, gg);
      if (n.dim) gg.setAttribute('opacity', .32);
      if (n.head && n._ls.length > 1) el('path', { d: `M${c.x + 12},${cy - (n._ls.length - 1) / 2 * 26 + 15} H${c.x + c.width - 12}`, stroke: '#abc4ef', 'stroke-width': 1.8 }, gg);   /* 類別、資料表：第一行是名字，下面是欄位 */
      n._ls.forEach((l, k) => { const t = el('text', { x: cx, 'font-weight': n.head && !k ? 800 : null, y: cy + (k - (n._ls.length - 1) / 2) * 26 + 7, 'text-anchor': 'middle', 'font-size': FS, fill: INK }, gg); t.textContent = l; }); });
    return sv;
  };
  R.graph = async (p) => {   // 流程、狀態、樹、時間軸、心智圖：Mermaid
    { let src = String(p.src == null ? (p.code ?? p.mermaid ?? '') : p.src).replace(/^\s*```(?:mermaid)?\s*|\s*```\s*$/g, '');   /* 容錯：漏 src、包了 ``` 、開頭關鍵字大小寫寫錯（STATEDIAGRAM-V2） */
      if (!src.trim()) throw new Error('graph 沒有內容');
      const KW = ['flowchart', 'graph', 'stateDiagram-v2', 'stateDiagram', 'sequenceDiagram', 'classDiagram', 'erDiagram', 'gantt', 'pie', 'mindmap', 'timeline', 'journey', 'quadrantChart', 'gitGraph', 'xychart-beta', 'block-beta', 'sankey-beta'];
      src = src.replace(/^\s*([A-Za-z][\w-]*)/, (m0, w) => { const k = KW.find(k => k.toLowerCase() === w.toLowerCase()); return k ? m0.replace(w, k) : m0; });
      if (/^\s*(flowchart|graph)\s+(lr|rl|td|tb|bt)\b/.test(src)) src = src.replace(/^(\s*(?:flowchart|graph)\s+)(\w+)/, (m0, a, d) => a + d.toUpperCase());
      p = { ...p, src }; }
    { const g = parseFlow(p.src); if (g) { try { return await R.flow(p, g); } catch (e) { console.warn('flow fallback', e); } } }
    // 方向交給引擎：流程圖同時試橫排與直排，選在畫面上字最大的那個（長鏈不會被擠成一條細線）
    const m0 = String(p.src).match(/^\s*(flowchart|graph)\s+(LR|RL|TD|TB|BT)/);
    const tries = m0 ? [p.src, p.src.replace(m0[0], m0[1] + ' ' + (/LR|RL/.test(m0[2]) ? 'TD' : 'LR'))] : [p.src];
    let svg = null, best = -1;
    for (const src of tries) { const id = 'mm' + (++uid); let out; try { out = (await mermaid.render(id, src)).svg; } catch (e) { if (!svg && src === tries[tries.length - 1]) throw e; continue; }
      const vb = out.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/); const stg = document.getElementById('stage'), FW = Math.max(480, ((stg && stg.clientWidth) || 1280) - 100), FH = Math.max(320, ((stg && stg.clientHeight) || 800) - 240), sc = vb ? Math.min(FW / +vb[3], FH / +vb[4]) : 1;   /* 用這個舞台實際的大小挑橫排或直排（以前固定 1180×560：手機直式也挑橫排，整張縮到很小） */ if (sc > best * 1.15) { best = sc; svg = out; } }
    const d = document.createElement('div'); d.appendChild(safeSvg(svg)); const s = d.querySelector('svg'); s.style.maxWidth = 'none'; s.removeAttribute('width');
    s.querySelectorAll('[data-id]').forEach(n => n.setAttribute('data-k', (n.classList.contains('edge') || /^L_/.test(n.dataset.id) ? 'e:' : 'n:') + n.dataset.id));
    /* 時序圖的角色框：預設是灰色直角框，和其他元件不像同一套 → 淺藍圓角、訊息線用藍色 */
    s.querySelectorAll('rect.actor').forEach(n => { n.style.cssText = 'fill:#eaf1fc;stroke:#a9c4ee;stroke-width:1.6px'; n.setAttribute('rx', 14); n.setAttribute('ry', 14); }); s.querySelectorAll('text.actor, text.actor tspan').forEach(n => { n.style.fontWeight = 600; }); s.querySelectorAll('line.actor-line').forEach(n => { n.style.cssText = 'stroke:#c3cad6;stroke-width:1.6px;stroke-dasharray:5 6'; }); s.querySelectorAll('.messageLine0,.messageLine1').forEach(n => { n.style.stroke = '#2f6fd6'; n.style.strokeWidth = '2.2px'; }); if (s.querySelector('rect.actor')) s.querySelectorAll('marker path').forEach(n => { n.style.fill = '#2f6fd6'; n.style.stroke = '#2f6fd6'; });
    s.querySelectorAll('g.node:not([data-id]), g.section, g.mindmap-node').forEach(n => n.setAttribute('data-k', 'n:' + n.textContent.trim()));
    return s;
  };
  R.music = async (p) => {   // 樂譜：ABC notation
    const d = document.createElement('div'); meas.appendChild(d);
    ABCJS.renderAbc(d, p.src, { add_classes: true, staffwidth: p.width || 520, scale: 1, paddingtop: 4, paddingbottom: 4, paddingleft: 4, paddingright: 4 });
    const s = d.querySelector('svg'); d.remove();
    s.querySelectorAll('.abcjs-note, .abcjs-chord, .abcjs-annotation').forEach((n, i) => n.setAttribute('data-k', 'note' + i)); s.setAttribute('data-boost', 1.4);
    return s;
  };
  R.chem = async (p) => {   // 分子結構：SMILES
    const s = el('svg', { width: 420, height: 300 }); meas.appendChild(s);
    await new Promise((res) => { const sd = new SmilesDrawer.SvgDrawer({ width: 420, height: 300, bondLength: 44, bondSpacing: 7, bondThickness: 1.8, fontSizeLarge: 14, fontSizeSmall: 10, padding: 10, compactDrawing: false });
      SmilesDrawer.parse(p.src, tree => { try { sd.draw(tree, s, 'light'); } catch (e) { SB.issues.push({ kind: 'parse', panel: p.id, msg: String(e) }); } res(); }, err => { SB.issues.push({ kind: 'parse', panel: p.id, msg: String(err) }); res(); }); });
    /* SmilesDrawer 用 CSS style 的 translate 擺原子字（O、OH、CH₃）；畫面動畫會改寫 style.transform → 字全擠到原點。換成 SVG transform 屬性 */
    s.querySelectorAll('[style*="translate"]').forEach(e => { const t = e.style.transform || '', x = t.match(/translateX\((-?[\d.e-]+)px\)/), y = t.match(/translateY\((-?[\d.e-]+)px\)/), m = t.match(/translate\((-?[\d.e-]+)px,\s*(-?[\d.e-]+)px\)/);
      const dx = m ? +m[1] : x ? +x[1] : 0, dy = m ? +m[2] : y ? +y[1] : 0; e.style.transform = ''; e.setAttribute('transform', `translate(${dx},${dy}) ` + (e.getAttribute('transform') || '')); });
    s.remove(); s.setAttribute('data-boost', 4); return s;
  };
  // 電路：模型寫它最熟的 SPICE 網表，引擎用 ELK 自動排成直角接線的電路圖
  const SKIN_EXTRA = `
<g s:type="meter" s:width="34" s:height="52"><s:alias val="meter"/><text x="38" y="22" s:attribute="ref" class="$cell_id">M</text>
<circle cx="17" cy="26" r="16" class="symbol $cell_id"/><text x="17" y="33" class="nodelabel $cell_id" s:attribute="value" style="font-size:18px">G</text>
<path d="M17,0 V10 M17,42 V52" class="connect $cell_id"/><g s:x="17" s:y="0" s:pid="A" s:position="top"/><g s:x="17" s:y="52" s:pid="B" s:position="bottom"/></g>
<g s:type="battery" s:width="32" s:height="52"><s:alias val="battery"/><text x="36" y="20" s:attribute="ref" class="$cell_id">B</text><text x="36" y="36" s:attribute="value" class="$cell_id">V</text>
<path d="M2,22 H30 M9,30 H23" class="symbol $cell_id"/><path d="M16,0 V22 M16,30 V52" class="connect $cell_id"/><g s:x="16" s:y="0" s:pid="+" s:position="top"/><g s:x="16" s:y="52" s:pid="-" s:position="bottom"/></g>
<g s:type="lamp" s:width="32" s:height="52"><s:alias val="lamp"/><text x="36" y="22" s:attribute="ref" class="$cell_id">L</text>
<circle cx="16" cy="26" r="15" class="symbol $cell_id"/><path d="M5,15 L27,37 M27,15 L5,37" class="symbol $cell_id"/><path d="M16,0 V11 M16,41 V52" class="connect $cell_id"/><g s:x="16" s:y="0" s:pid="A" s:position="top"/><g s:x="16" s:y="52" s:pid="B" s:position="bottom"/></g>
<g s:type="switch" s:width="20" s:height="52"><s:alias val="switch"/><text x="26" y="28" s:attribute="ref" class="$cell_id">S</text>
<path d="M10,0 V14 M10,38 V52" class="connect $cell_id"/><path d="M10,38 L20,16" class="symbol $cell_id"/><circle cx="10" cy="14" r="2.5" class="symbol $cell_id"/><circle cx="10" cy="38" r="2.5" class="symbol $cell_id"/><g s:x="10" s:y="0" s:pid="A" s:position="top"/><g s:x="10" s:y="52" s:pid="B" s:position="bottom"/></g>
<g s:type="opamp3" s:width="52" s:height="60"><s:alias val="opamp3"/><text x="44" y="34" s:attribute="ref" class="$cell_id">U</text>
<path d="M2,8 L50,8 L26,52 Z" class="symbol $cell_id"/><path d="M14,0 V8 M38,0 V8 M26,52 V60 M10,15 H18 M34,15 H42 M38,11 V19" class="connect $cell_id"/><g s:x="14" s:y="0" s:pid="-" s:position="top"/><g s:x="38" s:y="0" s:pid="+" s:position="top"/><g s:x="26" s:y="60" s:pid="OUT" s:position="bottom"/></g>
<g s:type="switch_c" s:width="20" s:height="52"><s:alias val="switch_c"/><text x="26" y="28" s:attribute="ref" class="$cell_id">S</text>
<path d="M10,0 V14 M10,38 V52" class="connect $cell_id"/><path d="M10,38 L11,15" class="symbol $cell_id"/><circle cx="10" cy="14" r="2.5" class="symbol $cell_id"/><circle cx="10" cy="38" r="2.5" class="symbol $cell_id"/><g s:x="10" s:y="0" s:pid="A" s:position="top"/><g s:x="10" s:y="52" s:pid="B" s:position="bottom"/></g>`;
  let skinCache = null;
  async function skin() { if (skinCache) return skinCache; let t = window.__ANALOG;
    t = t.replace('font-size: 10px', 'font-size: 13px').replace('</svg>', SKIN_EXTRA + '</svg>'); return (skinCache = t); }
  R.circuit = async (p) => {
    const cells = {}; const nets = {}; let nid = 2; const net = n => { n = String(n).toLowerCase(); if (n === '0' || n === 'gnd') n = '0'; return nets[n] ??= nid++; };
    const lines = String(p.src).split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('*') && !s.startsWith('.'));
    for (const ln of lines) { const parts = ln.split(/\s+/); const c0 = parts[0][0].toUpperCase();
      if (c0 === 'U' || (c0 === 'Q' && parts.length >= 4 && !/^[\d.]/.test(parts[3]))) {   /* 三隻腳：運算放大器 U 名稱 正輸入 負輸入 輸出；電晶體 Q 名稱 C B E [pnp] */
        const [ref, x, y, z, ...rest] = parts; const val = rest.join(' ');
        if (c0 === 'U') cells[ref] = { type: 'opamp3', port_directions: { '+': 'input', '-': 'input', OUT: 'output' }, connections: { '+': [net(x)], '-': [net(y)], OUT: [net(z)] }, attributes: { ref, value: val } };
        else cells[ref] = { type: /pnp/i.test(val) ? 'q_pnp' : 'q_npn', port_directions: { B: 'input', C: 'output', E: 'output' }, connections: { C: [net(x)], B: [net(y)], E: [net(z)] }, attributes: { ref, value: val.replace(/\b[np]np\b/i, '').trim() } };
        continue; }
      const [ref, a, b, ...rest] = parts; const val = rest.join(' ');
      const type = { R: 'r_v', C: 'c_v', L: 'l_v', V: 'v', I: 'i', D: 'd_v', G: 'meter', A: 'meter', M: 'meter', B: 'battery', X: 'lamp', S: 'switch', Q: 'q_npn' }[c0] || 'r_v';
      let type2 = type; if (type === 'switch') { if (/^(closed?|on|1|閉合?|接通|導通|按下)$/i.test(val.trim())) type2 = 'switch_c'; }
      const pins = { v: ['+', '-'], i: ['+', '-'], battery: ['+', '-'], d_v: ['+', '-'] }[type] || ['A', 'B'];
      const conn = {}; conn[pins[0]] = [net(a)]; conn[pins[1]] = [net(b)];
      const valOut = type === 'meter' ? ({ G: 'G', A: 'A', M: 'V' }[c0] || 'G') : type === 'switch' ? '' : (val === ref ? '' : val);
      cells[ref] = { type: type2, port_directions: { [pins[0]]: 'input', [pins[1]]: 'output' }, connections: conn, attributes: { ref, value: valOut } }; }
    if (nets['0'] !== undefined) cells['GND'] = { type: 'gnd', port_directions: { A: 'input' }, connections: { A: [nets['0']] }, attributes: {} };
    const nl = { modules: { top: { ports: {}, cells } } };
    let svgTxt; try { svgTxt = await netlistsvg.render(await skin(), nl); } catch (e) { SB.issues.push({ kind: 'parse', panel: p.id, msg: String(e) }); svgTxt = '<svg></svg>'; }
    const d = document.createElement('div'); d.appendChild(safeSvg(svgTxt)); const s = d.querySelector('svg'); s.removeAttribute('width'); s.removeAttribute('height');
    // 電路圖內建的 <style> 會套到整頁（讓別的面板的字變成粗體等寬小字）→ 只限定在這張圖裡
    const sc = 'ckt' + (++uid); s.classList.add(sc); s.querySelectorAll('style').forEach(st => { st.textContent = st.textContent.replace(/([^{}]+)\{/g, (m0, sel) => sel.split(',').map(x => { x = x.trim(); if (!x || x.startsWith('@')) return x; return /^svg\b/.test(x) ? x.replace(/^svg/, 'svg.' + sc) : `.${sc} ${x}`; }).join(', ') + ' {'); });
    s.querySelectorAll('g[s\\:type], g').forEach(g => { const m = [...g.classList].find(c => c.startsWith('cell_')); if (m) g.setAttribute('data-k', m); });
    // 從畫出來的圖反推：每個元件的接腳都要有線連到
    return s;
  };
  let world = null;
  R.map = async (p) => {   // 地圖：地名與經緯度，投影、縮放、標籤避讓由引擎做
    if (!world) world = topojson.feature(await new Promise((ok, no) => { if (window.__WORLD) return ok(window.__WORLD); const sc = document.createElement('script'); sc.src = '../sbe/lib/world.js'; sc.onload = () => ok(window.__WORLD); sc.onerror = no; document.head.appendChild(sc); }), 'countries');
    const pw = 640, ph = 420; const sv = el('svg', {});
    const pts = (p.places || []).map(q => ({ ...q })); const hlc = new Set((p.highlight || []).map(h => (h.name || h).toLowerCase()));
    const feats = world.features.filter(f => hlc.has((f.properties.name || '').toLowerCase()));
    const mainland = f => { if (f.geometry.type !== 'MultiPolygon') return f; let best = null, ba = -1; f.geometry.coordinates.forEach(c => { const g = { type: 'Feature', geometry: { type: 'Polygon', coordinates: c } }; const a = d3.geoArea(g); if (a > ba) { ba = a; best = g; } }); return best; };
    const area = f => d3.geoArea(mainland(f)); const med = feats.length ? feats.map(area).sort((a, b) => a - b)[Math.floor(feats.length / 2)] : 0;
    const fitFeats = feats.filter(f => feats.length < 3 || area(f) <= med * 4).map(mainland);   // 特別大的國家（俄羅斯）不決定縮放
    const bbox = { type: 'FeatureCollection', features: [...fitFeats, ...pts.map(q => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [q.lon, q.lat] } }))] };
    const proj = d3.geoMercator().fitExtent([[30, 30], [pw - 30, ph - 30]], bbox.features.length > 1 ? bbox : { type: 'Sphere' });
    if (p.zoomOut) proj.scale(proj.scale() / p.zoomOut);
    const path = d3.geoPath(proj).digits(1);   /* 座標只留 1 位小數：路徑字串小一半以上，量測、點陣化都快 */
    el('rect', { x: 0, y: 0, width: pw, height: ph, fill: '#eef5fb', rx: 8 }, sv);
    const cdefs = el('defs', {}, sv); const cp = el('clipPath', { id: 'mclip' + (++uid) }, cdefs); el('rect', { x: 0, y: 0, width: pw, height: ph, rx: 8 }, cp);
    const gl = el('g', { 'data-k': 'land', 'clip-path': `url(#${cp.id})` }, sv);
    world.features.forEach(f => { const d = path(f); if (!d) return; const on = hlc.has((f.properties.name || '').toLowerCase()); const hh = (p.highlight || []).find(h => (h.name || h).toLowerCase() === (f.properties.name || '').toLowerCase());
      el('path', { d, fill: on ? (hh && hh.color || '#f3c9ad') : '#f4f1ea', stroke: '#b9b2a6', 'stroke-width': .7 }, gl); });
    feats.forEach(f => { const hh = (p.highlight || []).find(h => (h.name || h).toLowerCase() === f.properties.name.toLowerCase()); if (hh && hh.label === false) return; const c = path.centroid(f); const g = el('g', { 'data-k': 'cn:' + f.properties.name }, sv);
      if (!(c[0] > 10 && c[0] < pw - 10 && c[1] > 10 && c[1] < ph - 10)) return; const t = el('text', { x: c[0], y: c[1], 'text-anchor': 'middle', 'font-size': 18, fill: '#6a3a1a', 'data-label': 1, 'data-ax': c[0], 'data-ay': c[1] }, g); t.textContent = (hh && hh.label) || f.properties.name; });
    const P = {}; pts.forEach(q => { const [x, y] = proj([q.lon, q.lat]); P[q.name] = [x, y]; });
    (p.routes || []).forEach((r, i) => { const a = P[r.from], b = P[r.to]; if (!a || !b) return; const g = el('g', { 'data-k': 'rt:' + r.from + '>' + r.to }, sv);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], k = .18;
      el('path', { d: `M${a[0]},${a[1]} Q${mx - dy * k},${my + dx * k} ${b[0]},${b[1]}`, stroke: r.color || ACC, 'stroke-width': 3, fill: 'none', 'marker-end': 'url(#marr)' }, g);
      if (r.label) { const t = el('text', { x: mx - dy * k / 2, y: my + dx * k / 2 - 6, 'text-anchor': 'middle', 'font-size': 18, fill: r.color || '#a0441a', 'data-label': 1, 'data-ax': mx - dy * k / 2, 'data-ay': my + dx * k / 2 }, g); t.textContent = r.label; } });
    pts.forEach(q => { const [x, y] = P[q.name]; const g = el('g', { 'data-k': 'pl:' + q.name }, sv);
      el('circle', { cx: x, cy: y, r: 5.5, fill: q.color || INK, stroke: '#fff', 'stroke-width': 1.8 }, g);
      const t = el('text', { x: x + 8, y: y - 8, 'font-size': 18, fill: INK, 'font-weight': 600, 'data-label': 1, 'data-ax': x, 'data-ay': y }, g); t.textContent = q.label || q.name; });
    const defs = el('defs', {}, sv); const mk = el('marker', { id: 'marr', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: ACC }, mk);
    sv.setAttribute('data-placelabels', '1'); sv.setAttribute('data-fixed', `0 0 ${pw} ${ph}`);
    return sv;
  };
  // 實物場景：模型只寫「有哪些東西（英文圖示名＋中文標籤）、誰指向誰」，位置、大小、箭頭避讓都由引擎算
  R.scene = async (p) => {
    const sv = el('svg', {}); const items = (Array.isArray(p.items) ? p.items : []).filter(it => it && typeof it === 'object').map((it, i) => { const o = { ...it }; if (o.id == null || o.id === '') o.id = 'i' + i;   /* 沒給 id 的物件以前全疊在同一個位置 */ if (o.at != null && !(Array.isArray(o.at) && o.at.length >= 2 && o.at.slice(0, 2).every(v => isFinite(+v)))) { const a = Array.isArray(o.at) ? o.at : []; o.at = [isFinite(+a[0]) && a[0] !== '' && a[0] != null ? +a[0] : i, isFinite(+a[1]) && a[1] != null && a[1] !== '' ? +a[1] : 0]; } else if (o.at) o.at = [+o.at[0], +o.at[1]]; return o; }); { const seen = new Set(); items.forEach((it, i) => { if (seen.has(it.id)) it.id = it.id + '_' + i; seen.add(it.id); }); } const n = items.length || 1;
    /* 箭頭的端點也收「第幾個」和「標籤文字」：以前只認 id，寫成 0→1 或「太陽→大氣」整條箭頭都不見 */
    const eid = v => items.some(it => it.id === v) ? v : (p.groups || []).some(g => g && g.id === v) ? v : (items.find(it => String(it.id) === String(v) || (it.label != null && String(it.label) === String(v))) || (v !== '' && v != null && Number.isInteger(+v) ? items[+v] : null) || { id: v }).id;
    const ARW = ([p.arrows, p.links, p.edges, p.lines].find(a => Array.isArray(a) && a.length) || []).map(a => Array.isArray(a) ? { from: a[0], to: a[1], label: a[2] } : a).filter(a => a && typeof a === 'object').map(a => ({ ...a, from: eid(a.from), to: eid(a.to) })); p = { ...p, arrows: ARW };
    /* 只給 x、y（比例或座標）沒給 at：照左右順序分欄、上下分列 */
    if (n > 1 && !p.layout && !items.some(it => it.at) && items.every(it => it.x != null && it.y != null && isFinite(+it.x) && isFinite(+it.y))) { const rk = k => { const V = items.map(it => +it[k]), sp = Math.max(...V) - Math.min(...V) || 1, u = [...new Set(V)].sort((a, b) => a - b), m = new Map(); let r = 0; u.forEach((v, i) => { if (i && (v - u[i - 1]) / sp > (k === 'x' ? .12 : .3)) r++; m.set(v, r); }); return V.map(v => m.get(v)); }; const cx = rk('x'), cy = Math.max(...items.map(it => +it.y)) - Math.min(...items.map(it => +it.y)) > (Math.max(...items.map(it => Math.abs(+it.x))) || 1) * .5 ? rk('y') : items.map(() => 0); if (new Set(cx.map((c, i) => c + ',' + cy[i])).size === n) items.forEach((it, i) => { it.at = [cx[i], cy[i]]; }); }
    /* 雨雲、閃電打到地上的東西：雲在上面。排成一左一右，雨會變成水平飛過來（r11） */
    { const sky = it => /雲|雨|閃電|雷|cloud|rain|storm|lightning/i.test((it.icon || '') + (it.label || '')) && !/傘|umbrella|雲端|伺服/i.test((it.icon || '') + (it.label || '')), src = items.filter(sky), rest = items.filter(it => !sky(it)); if (src.length === 1 && rest.length && rest.length <= 3 && /^(row|)$/.test(p.layout || '') && !items.some(it => it.at) && ARW.length && ARW.every(a => a.from === src[0].id)) { src[0].at = [(rest.length - 1) / 2, 0]; rest.forEach((it, i) => { it.at = [i, 1]; }); } }
    /* 一排車、「前車」排在最左邊：車頭要朝左，不然前車反而在後面（r12） */
    { const V = items.filter(it => /車|car|truck|bus|scooter|motor|bike/i.test((it.icon || '') + (it.label || ''))); if (V.length > 1 && !items.some(it => it.flip != null || it.at && it.at[1]) && /^(row|)$/.test(p.layout || '') && /前車|前面|帶頭|第一[台輛]|最前/.test(V[0].label || '') && !/前車|前面|帶頭|第一[台輛]|最前/.test(V[V.length - 1].label || '')) V.forEach(it => { it.flip = true; }); }
    const lay = p.layout || (n >= 5 && !ARW.length && !items.some(it => it.at) && !(p.groups || []).length ? 'two' : 'row');   /* 五個以上又沒有箭頭：排兩列，一長排會縮得很小、上下全空 */
    /* 排成三列以上：圖示小一點、列距跟著縮，字才不會跟著整張縮小（以前太高就整張推近，下面幾列被裁掉） */ const RWS = items.some(it => Array.isArray(it.at)) ? [...new Set(items.map(it => (it.at || [0, 0])[1]))].sort((a, b) => a - b) : [], ICR = RWS.length >= 4 ? 78 : RWS.length === 3 ? 94 : lay === 'column' && !RWS.length && n > 2 && AREA.w > AREA.h * 1.15 ? (n > 3 ? 84 : 108) : 0;
    const IC = +p.ic || ICR || (n <= 3 || (n === 4 && !ARW.length) ? 132 : 104), CW = 210, CH = 96 + IC + Math.max(0, Math.min(160, +p.vgap || 0)), CSD = lay === 'column' && n > 2 && !items.some(it => Array.isArray(it.at)) && AREA.w > AREA.h * 1.15 /* 寬畫面排成一直行：名字寫在圖的右邊，不然整排又高又小、上下被裁（12/28 模型回饋） */, CHC = IC + (ARW.some(a => a.label) ? 72 : ARW.length ? 58 : 26), PR = +p.per || (AREA.w < 700 ? 2 : Math.ceil(n / 2));   /* vgap：列與列之間加高（上下兩列之間有箭頭＋說明字時才放得下） */ const pos = {};
    const anyAt = items.some(it => Array.isArray(it.at));
    const tw0 = t => [...String(t || '')].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .55), 0);
    const hwE = it => Math.max(IC * (+it.size || 1) * (+it.count > 1 ? 1.3 : 1) / 2, tw0(it.label) * 11, tw0(it.note) * 9) + 8;
    const colOf = (it, i) => anyAt ? ((it.at || [i, 0])[0]) : lay === 'two' ? i % PR : (lay === 'row' || !['cycle', 'column', 'grid'].includes(lay)) ? i : lay === 'grid' ? i % Math.ceil(Math.sqrt(n)) : 0;
    const colW = {}; items.forEach((it, i) => { const c = colOf(it, i); colW[c] = Math.max(colW[c] || 0, hwE(it)); });
    if (anyAt) { const C = Object.keys(colW).map(Number), hi = Math.max(...C); if (C.every(Number.isInteger) && hi - Math.min(...C) < 9) for (let c = Math.min(0, ...C); c < hi; c++) if (colW[c] == null) colW[c] = IC / 2; }   /* 中間空著的欄要留位子：以前空欄被壓掉，東西從第 0 欄搬到第 1 欄，畫面完全沒動（12/25） */
    const colX = {}; let acc = 0; Object.keys(colW).map(Number).sort((a, b) => a - b).forEach((c, j, arr) => { if (j) acc += colW[arr[j - 1]] + colW[c] + (p.gap != null ? +p.gap : ARW.length || (p.groups || []).length ? 96 : n > 3 ? 36 : 64 /* 沒有箭頭要放：靠近一點，圖才大 */); colX[c] = acc; });
    const rowY = {}; if (anyAt) { const whole = RWS.every(Number.isInteger); let y = (RWS[0] || 0) * CH; const up9 = it => (it.icon || it.img || it.dot ? IC / 2 : IC * .34) * (+it.size || 1), dn9 = it => up9(it) + ((it.icon || it.img || it.dot) && it.label ? 32 : 0) + (it.note ? 28 : 0), rowOf = r => items.filter(it => (it.at || [0, 0])[1] === r), gp = ARW.length ? (ARW.some(a => a.label) ? 64 : 46) : 30; RWS.forEach((r, j) => { if (j && ICR) y += Math.max(...rowOf(RWS[j - 1]).map(dn9)) + Math.max(...rowOf(r).map(up9)) + gp + (whole ? (r - RWS[j - 1] - 1) * 50 : 0); /* 三列以上：列距照每列真的多高 */ else if (j) y += whole ? CH + (r - RWS[j - 1] - 1) * CH * .45 : (r - RWS[j - 1]) * CH; rowY[r] = y; }); }   /* 中間空著的列只留一點位子 */
    items.forEach((it, i) => { let cx, cy;
      if (anyAt) { const [c, r] = it.at || [i, 0]; cx = colX[c]; cy = rowY[r]; }
      else if (lay === 'cycle' && n > 2) { const R0 = Math.max(130, n * 46), a = -Math.PI / 2 + i * 2 * Math.PI / n; cx = R0 * Math.cos(a) * 1.15; cy = R0 * Math.sin(a); }
      else if (lay === 'column') { cx = 0; cy = i * (CSD ? CHC : CH); }
      else if (lay === 'grid') { const cols = Math.ceil(Math.sqrt(n)); cx = colX[i % cols]; cy = Math.floor(i / cols) * CH; }
      else if (lay === 'two') { const r = Math.floor(i / PR), m = Math.min(PR, n - r * PR); cx = colX[i % PR] + (m < PR ? (colX[PR - 1] - colX[m - 1]) / 2 : 0); cy = Math.floor(i / PR) * CH; }
      else { cx = colX[i]; cy = 0; }
      pos[it.id] = { x: cx, y: cy }; });
    for (const it of items) { const { x, y } = pos[it.id]; const col = CN[it.color] || it.color || INK; const dim = it.state === 'dim';
      const g = el('g', { 'data-k': 'it:' + it.id, opacity: dim ? .5 : 1 }, sv);
      let hotR = it.state === 'hot' ? IC * (+it.size || 1) * .58 : 0; const hotC = hotR && el('circle', { cx: x, cy: y, r: hotR, fill: '#fde0cf', stroke: 'none' }, g);
      const cnt = Math.max(1, Math.min(12, +it.count || 1)); let sz = cnt === 1 ? IC * (+it.size || 1) : Math.max(40, IC * 1.25 / Math.ceil(Math.sqrt(cnt))); if (it.dot != null) { const tw = [...String(it.dot)].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .6), 0) * 22; sz = Math.max(sz, (tw + 22) / .72 * .72 + 8, 64); }
      const per = Math.ceil(Math.sqrt(cnt)); let ic = null; const isDot = it.dot != null; try { ic = !isDot && window.ICONS && it.icon ? await ICONS.find(it.icon) : null; } catch (_) {}
      if (hotC && !ic && !isDot) { hotC.remove(); hotR = 0; }   /* 沒圖示的卡片：強調＝卡片自己加橘框，不要後面一顆大圓蓋到小字 */
      if (!isDot) g.setAttribute('data-icon', (it.label || it.id) + '＝圖示「' + (it.icon || '沒寫') + '」→ ' + (ic ? ic.id.slice(3) : '找不到，畫成方框'));
      if (!ic && it.icon && !isDot) SB.issues.push({ kind: 'icon', panel: p.id, msg: '找不到圖示「' + it.icon + '」，用方框代替（' + (it.label || it.id) + '）' });
      /* 沒有圖示又寫了 count：畫一個框，裡面放那麼多顆點；以前畫成一堆重複的空方框 */
      const inBox = !ic && !isDot && cnt > 1, dn = inBox ? Math.max(1, Math.min(60, Math.round(+it.count))) : 0; if (inBox) { sz = IC * (+it.size || 1) * 1.15; const pc = Math.ceil(Math.sqrt(dn * 1.6)), pr = Math.ceil(dn / pc), s1 = Math.min((sz - 20) / pc, (sz * .8 - 20) / pr);
        el('rect', { x: x - sz / 2, y: y - sz * .4, width: sz, height: sz * .8, rx: 12, fill: col === INK ? '#e8effb' : col, 'fill-opacity': col === INK ? 1 : .16, stroke: 'none' }, g);
        for (let k = 0; k < dn; k++) { const row = Math.floor(k / pc), m = Math.min(pc, dn - row * pc); el('circle', { 'data-k': 'cd:' + it.id + ':' + k, cx: x + (k % pc - (m - 1) / 2) * s1, cy: y + (row - (pr - 1) / 2) * s1, r: Math.min(12, s1 * .36), fill: col === INK ? '#2f6fd6' : col }, g); } }
      const gone = Math.max(0, Math.min(cnt, Math.round(+it.gone || 0)));   /* gone：最後幾個離開了，只留淡淡的影子 */
      for (let k = 0; k < (inBox ? 0 : cnt); k++) { const g1 = g; { const g = gone && k >= cnt - gone ? el('g', { opacity: .16, 'data-k': 'gn:' + it.id + ':' + k }, g1) : g1; const ox = cnt === 1 ? 0 : ((k % per) - (per - 1) / 2) * sz * 1.05, oy = cnt === 1 ? 0 : (Math.floor(k / per) - (Math.ceil(cnt / per) - 1) / 2) * sz * 1.05;
        if (isDot) { const fz0 = 22; const rr = Math.max(sz * .36, [...String(it.dot)].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .6), 0) * fz0 / 2 + 11); el('circle', { cx: x + ox, cy: y + oy, r: rr, fill: col === INK ? '#f1f1f1' : col, 'fill-opacity': col === INK ? 1 : .18, stroke: col, 'stroke-width': 2.5 }, g); const tt = el('text', { x: x + ox, y: y + oy + rr * .32, 'text-anchor': 'middle', 'font-size': fz0, fill: col === INK ? INK : col, 'font-weight': 600 }, g); tt.textContent = it.dot; }
        else if (ic) { const v = ic.v || 24, s = sz / v; const gi = el('g', { transform: `translate(${x + ox - sz / 2},${y + oy - sz / 2}) scale(${s})${it.tilt ? ` rotate(${+it.tilt || 0} ${v / 2} ${v / 2})` : ''}${it.flip ? ` translate(${v},0) scale(-1,1)` : ''}`, color: col, fill: ic.k === 'f' ? col : 'none', stroke: ic.k === 'f' ? 'none' : col, 'stroke-width': ic.k === 'f' ? 0 : 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
          if (ic.b) gi.innerHTML = ic.b; else (ic.n || []).forEach(([t, a]) => el(t, a, gi)); }
        else { const bw = cnt === 1 ? Math.max(sz, tw0(it.label || it.id) * 20 + 24) : sz; el('rect', { x: x + ox - bw / 2, y: y + oy - sz * .32, width: bw, height: sz * .64, rx: 12, fill: hotC && !hotR ? '#fde0cf' : col === INK ? '#e8effb' : col, 'fill-opacity': hotC && !hotR || col === INK ? 1 : .16, stroke: hotC && !hotR ? ACC : 'none', 'stroke-width': 3 }, g); } } }
      const hgt = Math.max(inBox ? sz * .8 : cnt === 1 ? sz : sz * 1.05 * Math.ceil(cnt / per), hotR * 2 + 10);   /* 強調的圓底比圖示大：標籤放在圓底外面 */
      if (!ic && !isDot && cnt === 1) { const t = el('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 20, fill: col }, g); t.textContent = it.label || it.id; }
      else if (CSD && it.label) { const t = el('text', { x: x + Math.max(hgt, IC) / 2 + 16, y: y + (it.note ? -4 : 8), 'text-anchor': 'start', 'font-size': 24, fill: col === INK ? INK : col, 'font-weight': 600 }, g); t.textContent = it.label; }
      else if (it.label) { const t = el('text', { x, y: y + hgt / 2 + 28, 'text-anchor': 'middle', 'font-size': 21, fill: col === INK ? INK : col, 'font-weight': 600 }, g); t.textContent = it.label; }
      const card = !ic && !isDot && cnt === 1, cbw = card ? Math.max(sz, tw0(it.label || it.id) * 20 + 24) : 0; if (it.note && CSD) { const t = el('text', { x: x + (card ? cbw / 2 : Math.max(hgt, IC) / 2) + 16, y: y + (card ? 7 : 26), 'text-anchor': 'start', 'font-size': 20, fill: '#555' }, g); t.textContent = it.note; } else if (it.note) { const t = el('text', { x, y: card ? y + sz * .32 + 26 : y + hgt / 2 + 54, 'text-anchor': 'middle', 'font-size': 18, fill: '#555' }, g); t.textContent = it.note; }   /* 卡片（沒圖示）的小字緊貼卡片下面 */
      const tw = t => [...String(t || '')].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .55), 0);
      const hw = Math.max(sz * (cnt === 1 || inBox ? 1 : Math.ceil(Math.sqrt(cnt)) * 1.05) / 2, tw(it.label) * 11, tw(it.note) * 9) + 8;
      const bot = CSD ? (card ? sz * .32 : hgt / 2) : card ? sz * .32 + (it.note ? 34 : 0) : hgt / 2 + (it.note ? 60 : it.label ? 34 : 4), hwL = CSD ? (card ? cbw / 2 : sz / 2) + 6 : hw, hwR = CSD ? (card ? cbw / 2 : Math.max(hgt, IC) / 2) + 16 + Math.max(card ? 0 : tw(it.label) * 24, tw(it.note) * 20) + 4 : hw;
      Object.assign(pos[it.id], { x0: x - hwL, x1: x + hwR, y0: y - hgt / 2 - 6, y1: y + bot + 4 }); }
    // 群組：把幾個東西框在一起（CPU 裡有快取、葉綠體裡有類囊體），框也能當箭頭端點
    (p.groups || []).forEach((gp, gi) => { const mem = (gp.items || []).map(id => pos[id]).filter(Boolean); if (!mem.length) { SB.issues.push({ kind: 'scene', panel: p.id, msg: '群組 ' + (gp.id || gi) + ' 沒有成員' }); return; }
      const pad = 22, x0 = Math.min(...mem.map(m => m.x0)) - pad, x1 = Math.max(...mem.map(m => m.x1)) + pad, y0 = Math.min(...mem.map(m => m.y0)) - pad - 30, y1 = Math.max(...mem.map(m => m.y1)) + pad; const c = CN[gp.color] || gp.color || '#7a8aa0';
      const g = el('g', { 'data-k': 'gp:' + (gp.id || gi) }); sv.insertBefore(g, sv.firstChild);
      el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 18, fill: c, 'fill-opacity': .08, stroke: c, 'stroke-width': 2.2, 'stroke-dasharray': gp.dash ? '8 6' : 'none' }, g);
      if (gp.label) { const t = el('text', { x: x0 + 16, y: y0 + 26, 'font-size': 20, 'font-weight': 700, fill: c }, g); t.textContent = gp.label; }
      if (gp.id) pos[gp.id] = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, x0, x1, y0, y1 }; });
    // 箭頭：從 A 框邊到 B 框邊；直線會穿過別的東西就改成弧線繞開
    const edge = (P, ux, uy) => { const tx = ux ? ((ux > 0 ? P.x1 : P.x0) - P.x) / ux : 1e9, ty = uy ? ((uy > 0 ? P.y1 : P.y0) - P.y) / uy : 1e9; return Math.min(Math.abs(tx), Math.abs(ty)) + 6; };
    const gids = new Set((p.groups || []).map(g => g.id).filter(Boolean)); const hits = (pts, skip) => Object.entries(pos).some(([id, P]) => !skip.includes(id) && !gids.has(id) && pts.some(([px, py]) => px > P.x0 - 6 && px < P.x1 + 6 && py > P.y0 - 6 && py < P.y1 + 6));
    const used = [];
    (p.arrows || []).forEach((a, j) => { const A = pos[a.from], B = pos[a.to]; if (!A || !B) { SB.issues.push({ kind: 'scene', panel: p.id, msg: '箭頭端點不存在：' + a.from + '→' + a.to }); return; }
      const col = CN[a.color] || a.color || '#444'; const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const back = (p.arrows || []).some(b => b.from === a.to && b.to === a.from);
      /* 同一對東西有兩支以上同方向、或三支以上的箭頭：平行排開，不要繞成大 U 形 */ const mate = (p.arrows || []).filter(b => (b.from === a.from && b.to === a.to) || (b.from === a.to && b.to === a.from)), lane = !a.through && (mate.length > 2 || mate.length === 2 && !back) ? (mate.indexOf(a) - (mate.length - 1) / 2) * 34 * (a.from === mate[0].from ? 1 : -1) : null;
      let best = null;
      for (const bend of a.through || lane != null ? [0] : a.curve || a.bend ? (/down|下|-/.test(String(a.bend)) ? [-60, 60, -110, 110] : [60, -60, 110, -110]) : back ? [0, 26, 70, 120, 170] : [0, 70, -70, 120, -120, 170, -170, 230, -230]) {
        const ea = edge(A, ux, uy), eb = edge(B, -ux, -uy), sh = lane != null ? lane : back && !bend ? 15 : 0 /* 一來一回：分成兩條平行的直線 */; const x1 = A.x + ux * ea + nx * sh, y1 = A.y + uy * ea + ny * sh, x2 = B.x - ux * eb + nx * sh, y2 = B.y - uy * eb + ny * sh;
        const cx = (x1 + x2) / 2 + nx * bend * 2, cy = (y1 + y2) / 2 + ny * bend * 2; const pts = [];
        for (let t = .04; t < .97; t += .04) pts.push([(1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2]);
        const clash = hits(pts, [a.from, a.to]) || used.some(q => pts.some(([px, py]) => q.some(([qx, qy]) => Math.hypot(px - qx, py - qy) < 10)));
        best = { x1, y1, x2, y2, cx, cy, pts, bend }; if (!clash) break; }
      used.push(best.pts); const { x1, y1, x2, y2, cx, cy, bend } = best;
      const g = el('g', { 'data-k': 'ar:' + a.from + '>' + a.to }, sv);
      /* through：直直穿過中間那一塊。線走在方塊後面，字才不會被劃掉；箭頭上的字寫在起點到那一塊之間的空檔 */
      let thx = null; if (a.through) { const M = items.filter(it => it.id !== a.from && it.id !== a.to && pos[it.id] && !(it.icon || it.img || it.dot)).map(it => ({ it, d: (pos[it.id].x - A.x) * ux + (pos[it.id].y - A.y) * uy, off: Math.abs((pos[it.id].x - A.x) * nx + (pos[it.id].y - A.y) * ny) })).filter(q => q.d > 0 && q.d < L && q.off < 40).sort((q, r) => q.d - r.d); if (M.length) { sv.insertBefore(g, sv.firstChild); const e = M[0].d - edge(pos[M[0].it.id], -ux, -uy), s0 = Math.hypot(x1 - A.x, y1 - A.y); thx = [A.x + ux * (s0 + e) / 2, A.y + uy * (s0 + e) / 2]; } } const mid = 'ah' + (++uid);
      const mk = el('marker', { id: mid, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, g); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, mk);
      el('path', { d: bend ? `M${x1},${y1} Q${cx},${cy} ${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`, stroke: col, 'stroke-width': 3, fill: 'none', 'marker-end': a.stop ? null : `url(#${mid})`, 'marker-start': a.both ? `url(#${mid})` : null, 'stroke-dasharray': a.dash ? '8 6' : 'none' }, g);
      if (a.stop) { const L9 = Math.hypot(x2 - cx, y2 - cy) || 1, vx = (x2 - cx) / L9, vy = (y2 - cy) / L9; el('path', { d: `M${x2 - vy * 15},${y2 + vx * 15} L${x2 + vy * 15},${y2 - vx * 15}`, stroke: col, 'stroke-width': 5, 'stroke-linecap': 'round', fill: 'none' }, g); }   /* stop：被擋住，到不了（箭頭換成一道橫槓） */
      if (a.label) { const mxp = thx ? thx[0] : .25 * x1 + .5 * cx + .25 * x2, myp = thx ? thx[1] : .25 * y1 + .5 * cy + .25 * y2, s2 = bend >= 0 ? 1 : -1;
        const t = el('text', { x: mxp + nx * 22 * s2, y: myp + ny * 22 * s2 + 6, 'text-anchor': 'middle', 'font-size': 18, fill: col === '#444' ? '#333' : col, 'data-label': 1, 'data-ax': mxp, 'data-ay': myp }, g); t.textContent = a.label; } });
    sv.setAttribute('data-placelabels', '1'); return sv;
  };
  // 幾何／示意圖：模型只給點（座標或「從某點走多長、幾度」）和要連什麼，座標、比例、角度弧、標籤位置都由引擎算（x 向右、y 向上、角度從 +x 逆時針）
  /* 老師的寫法很多種（pts／vertices、多邊形寫成 ['A','B','C'] 或 'ABC'、線段寫 'AB'、角寫 'ABC'、圓寫 center／radius）：進來先換成同一種。以前對不上的圖形直接不見，只剩幾個點（12/25） */
  const geoIn = p => {
    const ob = v => v && typeof v === 'object' && !Array.isArray(v), ls = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
    let pts = p.points ?? p.pts ?? p.vertices ?? p.nodes ?? p.coords; if (Array.isArray(pts)) { const o = {}; pts.forEach((v, i) => { const n = String(ob(v) ? v.name ?? v.id ?? v.label ?? '' : Array.isArray(v) && typeof v[0] === 'string' && v.length === 3 ? v[0] : '') || String.fromCharCode(65 + i); o[n] = ob(v) ? (v.x != null ? [v.x, v.y] : v.at ?? v.pos ?? v) : Array.isArray(v) && v.length === 3 ? v.slice(1) : v; }); pts = o; } pts = { ...(pts || {}) };
    const K = Object.keys(pts).sort((a, b) => b.length - a.length), split = v => { if (typeof v !== 'string') return Array.isArray(v) ? v : null; if (pts[v]) return [v]; let t = v.replace(/^(△|∠|線段|多邊形|三角形|四邊形|triangle|angle|segment)\s*/i, ''); const q = t.split(/\s*(?:[,，、\-–—→]|->)\s*|\s+/).filter(Boolean); if (q.length > 1 && q.every(x => pts[x])) return q; t = t.replace(/[\s\-–—,，、]/g, ''); const o = []; while (t) { const k = K.find(k => t.startsWith(k)); if (!k) return null; o.push(k); t = t.slice(k.length); } return o; };
    const q = { ...p, points: pts }, take = (k, al, f) => { const L = [k, ...al].flatMap(z => (z === k || Array.isArray(p[z]) || typeof p[z] === 'string' || ob(p[z]) ? ls(p[z]) : [])); if (L.length) q[k] = L.map(v => { const n = f(v); if (!n) { SB.issues.push({ kind: 'geo', panel: p.id, msg: k + ' 看不懂：' + JSON.stringify(v).slice(0, 60) }); SB.drop(p, k); } return n; }).filter(Boolean); };
    const poly = v => { if (ob(v)) { const a = split(v.pts ?? v.points ?? v.vertices ?? v.path ?? v.names ?? v.of); return a ? { ...v, pts: a } : null; } const a = split(v); return a && a.length > 2 ? { pts: a } : null; };
    take('polys', ['polygons', 'polygon', 'triangles', 'triangle', 'shapes', 'regions'], poly);
    /* 一條線段寫成一串點（折線）：拆成一段一段 */ if (p.segs || p.segments || p.lines || p.edges || p.sides) { const L = [p.segs, p.segments, p.lines, p.edges, p.sides].flatMap(ls).flatMap(v => { if (typeof v === 'string' || Array.isArray(v)) { const a = split(v); if (!a || a.length < 2) { SB.drop(p, 'segs'); return []; } return a.length === 2 ? [a] : a.slice(1).map((b, i) => [a[i], b]); } if (!ob(v)) return []; let a = v.from ?? v.a ?? v.p1 ?? v.start, b = v.to ?? v.b ?? v.p2 ?? v.end; if (a == null || b == null) { const z = split(v.pts ?? v.points ?? v.of ?? v.between ?? v.seg ?? v.name ?? v.id); if (z && z.length >= 2) return z.slice(1).map((b, i) => ({ ...v, from: z[i], to: b, ...(i ? { label: null } : {}) })); } if (a == null || b == null) { SB.drop(p, 'segs'); return []; } return [{ ...v, from: a, to: b }]; }); q.segs = L; }
    take('circles', ['circle'], v => { if (!ob(v)) return Array.isArray(v) && v.length === 2 ? { c: v[0], r: v[1] } : null; const c = v.c ?? v.center ?? v.centre ?? v.o ?? v.at, r0 = v.r ?? v.radius; let r = r0; if (r == null && v.through != null && Array.isArray(pts[v.through]) && Array.isArray(pts[c])) r = Math.hypot(pts[v.through][0] - pts[c][0], pts[v.through][1] - pts[c][1]); return c != null && r != null ? { ...v, c, r } : null; });
    take('angles', [], v => { if (ob(v)) { if (v.at != null && v.from != null && v.to != null) return v; const z = split(v.pts ?? v.points ?? v.of ?? v.angle ?? v.name), at = v.at ?? v.vertex ?? v.v; if (at != null && Array.isArray(v.between ?? v.sides)) { const w = v.between ?? v.sides, e = x => { const s = split(x); return s && s.length > 1 ? s.find(n => n !== at) : x; }; return { ...v, at, from: e(w[0]), to: e(w[1]) }; } return z && z.length === 3 ? { ...v, from: z[0], at: z[1], to: z[2] } : null; } const z = split(v); return z && z.length === 3 ? { from: z[0], at: z[1], to: z[2] } : null; });
    if (p.vectors || p.arrows || Array.isArray(p.vecs)) q.vecs = [p.vecs, p.vectors, p.arrows].flatMap(ls).map(v => { if (ob(v)) { const f = v.from ?? v.at ?? v.start ?? v.tail, t = v.to ?? v.end ?? v.head; return { ...v, ...(f != null ? { from: f } : {}), ...(t != null ? { to: t } : {}) }; } const z = split(v); return z && z.length === 2 ? { from: z[0], to: z[1] } : null; }).filter(Boolean);
    if (Array.isArray(p.labels)) { const o = {}; p.labels.forEach((v, i) => { if (ob(v) && (v.at ?? v.point) != null && typeof (v.at ?? v.point) === 'string') o[v.at ?? v.point] = v.text ?? v.label; else if (typeof v === 'string' && Object.keys(pts)[i]) o[Object.keys(pts)[i]] = v; }); q.labels = o; }
    return q; };
  SB.pname('geo', ['pts', 'vertices', 'nodes', 'coords', 'polygons', 'polygon', 'triangles', 'triangle', 'shapes', 'regions', 'segments', 'lines', 'edges', 'sides', 'circle', 'vectors', 'arrows']);
  R.geo = async (p) => {
    p = geoIn(p); const sv = el('svg', {}); const P = {}; const raw = { ...(p.points || {}) };
    // 數值可以是數字、"3*cosd(30)" 這種算式、"{=…}"（已先算好）；全部交給引擎算
    const num = v => { if (typeof v === 'number') return v; if (v == null || v === '') return 0; const t = String(v).trim(); if (/^-?[\d.]+(e-?\d+)?$/.test(t)) return +t; try { if (!exprOk(t.replace(/\^/g, '**'))) return NaN; const r = new Function(HELP + 'return (' + t.replace(/\^/g, '**') + ');')(); return typeof r === 'number' ? r : NaN; } catch (_) { return NaN; } };
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1], len = a => Math.hypot(a[0], a[1]) || 1e-12, unit = a => mul(a, 1 / len(a));
    // ---- 常見情境由引擎算：斜面（坡、木塊、受力分解）----
    const extraSegs = [], extraPolys = [], extraVecs = [], extraAngles = [], extraLabels = {};
    if (p.incline) { const I = p.incline, th = num(I.ang != null ? I.ang : 30), L = num(I.len || 6), H = L * Math.tan(th * Math.PI / 180);
      const left = I.dir !== 'left';   // 坡從左下往右上（dir:"left" 反過來）
      raw.__A = left ? [0, 0] : [L, 0]; raw.__B = left ? [L, 0] : [0, 0]; raw.__C = left ? [L, H] : [0, H];
      extraPolys.push({ pts: ['__A', '__B', '__C'], fill: I.color || '灰', id: 'incline' }); extraAngles.push({ at: '__A', from: '__B', to: '__C', label: I.angLabel || 'θ', color: '橘' }); extraAngles.push({ at: '__B', from: '__A', to: '__C', right: true, color: '灰' });
      const t = Math.max(.15, Math.min(.85, I.pos != null ? num(I.pos) : .55)); const base = add(raw.__A, mul(sub(raw.__C, raw.__A), t)); const u = unit(sub(raw.__C, raw.__A)), nrm = [-u[1], u[0]];
      const bw = L * .16, bh = L * .1; const c0 = add(base, mul(nrm, bh / 2)); raw.__M = c0;
      if (I.block !== false) { const q = [add(base, mul(u, -bw / 2)), add(base, mul(u, bw / 2)), add(add(base, mul(u, bw / 2)), mul(nrm, bh)), add(add(base, mul(u, -bw / 2)), mul(nrm, bh))]; q.forEach((v, i) => raw['__K' + i] = v); extraPolys.push({ pts: ['__K0', '__K1', '__K2', '__K3'], fill: I.blockColor || '藍', id: 'block', label: I.block && I.block !== true ? I.block : '' }); }
      const g = L * .32, m = I.mass || 'mg'; const F = I.forces || ['mg', 'N'];
      const downSlope = left ? mul(u, -1) : mul(u, -1); const ang = v => Math.atan2(v[1], v[0]) * 180 / Math.PI;
      const fmap = { mg: { v: [0, -g], label: m, color: '紅' }, N: { v: mul(nrm, g * Math.cos(th * Math.PI / 180)), label: 'N', color: '藍' }, f: { v: mul(downSlope, (I.slide === 'up' ? 1 : -1) * g * .45), label: 'f', color: '綠' }, F: { v: mul(u, g * .8), label: 'F', color: '紫' },
        'mg sinθ': { v: mul(downSlope, g * Math.sin(th * Math.PI / 180)), label: 'mg sinθ', color: '橘', dash: 1 }, 'mg cosθ': { v: mul(nrm, -g * Math.cos(th * Math.PI / 180)), label: 'mg cosθ', color: '橘', dash: 1 } };
      if (I.components) F.push('mg sinθ', 'mg cosθ');
      F.forEach(k0 => { const k = typeof k0 === 'string' ? k0 : k0.name; const d = fmap[k] || fmap[String(k).replace(/\s+/g, ' ')]; if (!d) { SB.issues.push({ kind: 'geo', panel: p.id, msg: '斜面不認得力：' + k }); return; } extraVecs.push({ from: '__M', len: len(d.v), ang: ang(d.v), label: (typeof k0 === 'object' && k0.label) || d.label, color: (typeof k0 === 'object' && k0.color) || d.color, dash: d.dash, id: 'F:' + k }); });
      ['__A', '__B', '__C', '__M', '__K0', '__K1', '__K2', '__K3'].forEach(k => extraLabels[k] = ''); if (I.labels) Object.assign(extraLabels, { __A: 'A', __B: 'B', __C: 'C' }); }
    const pt0 = v => { if (typeof v === 'string') return resolve(v); if (Array.isArray(v)) { const q = [num(v[0]), num(v[1])]; return q.every(isFinite) ? q : null; } return null; };
    const lineOf = (A, B) => { const a = pt0(A), b = pt0(B); return a && b ? [a, b] : null; };
    const resolve = (k, depth = 0) => { if (P[k]) return P[k]; let v = raw[k]; if (v == null || depth > 30) return null; let q = null;
      if (typeof v === 'string') { const m = v.match(/^\s*\(?\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)?\s*$/); v = m ? [m[1], m[2]] : v; }
      if (Array.isArray(v)) q = [num(v[0]), num(v[1])];
      else if (typeof v === 'object') {
        if (v.x != null && v.y != null) q = [num(v.x), num(v.y)];
        else if (v.at) q = pt0(v.at);
        else if (v.foot || v.proj) { const [P0, A, B] = v.foot || v.proj; const c = pt0(P0), l = lineOf(A, B); if (c && l) { const d = unit(sub(l[1], l[0])); q = add(l[0], mul(d, dot(sub(c, l[0]), d))); } }   // 垂足／投影
        else if (v.inter) { const [A, B, C, D] = v.inter; const l1 = lineOf(A, B), l2 = lineOf(C, D); if (l1 && l2) { const r = sub(l1[1], l1[0]), s2 = sub(l2[1], l2[0]), den = r[0] * s2[1] - r[1] * s2[0]; if (Math.abs(den) > 1e-12) { const t = ((l2[0][0] - l1[0][0]) * s2[1] - (l2[0][1] - l1[0][1]) * s2[0]) / den; q = add(l1[0], mul(r, t)); } } }   // 兩直線交點
        else if (v.rot) { const [P0, O, d] = v.rot; const a = pt0(P0), o = pt0(O); if (a && o) { const t = num(d) * Math.PI / 180, w = sub(a, o); q = add(o, [w[0] * Math.cos(t) - w[1] * Math.sin(t), w[0] * Math.sin(t) + w[1] * Math.cos(t)]); } }   // 繞點旋轉
        else if (v.mirror) { const [P0, A, B] = v.mirror; const c = pt0(P0), l = lineOf(A, B); if (c && l) { const d = unit(sub(l[1], l[0])); const f = add(l[0], mul(d, dot(sub(c, l[0]), d))); q = sub(mul(f, 2), c); } }   // 對直線鏡射
        else if (v.from != null) { const o = pt0(v.from); if (o) { const L = num(v.len != null ? v.len : 1); let a;
            if (v.toward || v.along) { const l = v.along ? lineOf(v.along[0], v.along[1]) : [o, pt0(v.toward)]; a = l && l[1] ? Math.atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]) : 0; }
            else if (v.perp) { const l = lineOf(v.perp[0], v.perp[1]); a = l ? Math.atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]) + Math.PI / 2 * (v.side === -1 || v.side === 'right' ? -1 : 1) : 0; }
            else a = num(v.ang || 0) * Math.PI / 180;
            q = [o[0] + L * Math.cos(a), o[1] + L * Math.sin(a)]; } }
        else if (v.mid) { const a = pt0(v.mid[0]), b = pt0(v.mid[1]); if (a && b) { const t = v.t != null ? num(v.t) : .5; q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } }
        else if (v.on) { const [O, r, d] = v.on; const o = pt0(O); if (o) { const t = num(d) * Math.PI / 180; q = [o[0] + num(r) * Math.cos(t), o[1] + num(r) * Math.sin(t)]; } }   // 圓上一點：[圓心, 半徑, 角度]
        else if (v.polar) { const [r, d] = v.polar; const t = num(d) * Math.PI / 180; q = [num(r) * Math.cos(t), num(r) * Math.sin(t)]; } }
      if (q && q.every(isFinite)) P[k] = q; else SB.issues.push({ kind: 'geo', panel: p.id, msg: '點 ' + k + ' 算不出來（' + JSON.stringify(raw[k]).slice(0, 60) + '）' }); return P[k] || null; };
    Object.keys(raw).forEach(k => resolve(k));
    const pt = pt0;
    const L0 = (k, ex) => [...(ex || []), ...(Array.isArray(p[k]) ? p[k] : [])];
    p = { ...p, segs: L0('segs', extraSegs), polys: L0('polys', extraPolys), vecs: L0('vecs', extraVecs), angles: L0('angles', extraAngles), circles: L0('circles'), arcs: L0('arcs').filter(a => a && typeof a === 'object'), labels: { ...extraLabels, ...(p.labels || {}) } };
    // 向量方向可以用語意寫：dir 上下左右、along/perp 某條線，長度不給就用整張圖的 1/5
    const named = { up: 90, down: -90, left: 180, right: 0, '上': 90, '下': -90, '左': 180, '右': 0 };
    p.vecs = p.vecs.map(v => { if (v.to != null || (v.ang != null && v.dir == null && !v.along && !v.perp)) return v; let a = 0;
      if (v.dir != null && named[v.dir] != null) a = named[v.dir]; else if (v.along) { const l = lineOf(v.along[0], v.along[1]); if (l) a = Math.atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]) * 180 / Math.PI; } else if (v.perp) { const l = lineOf(v.perp[0], v.perp[1]); if (l) a = Math.atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]) * 180 / Math.PI + (v.side === -1 || v.side === 'right' ? -90 : 90); }
      return { ...v, ang: a }; });
    // 只有點、什麼都沒連 → 依序連成多邊形（不然畫面只剩一堆字）
    const nShapes = p.arcs.length + p.segs.length + p.polys.length + p.circles.length + p.vecs.length + (p.shadows || []).length + (p.angles || []).length + Object.values(raw).filter(v => v && v.r).length; const named0 = Object.keys(P).filter(k => !k.startsWith('__'));
    if (!nShapes && named0.length >= 3) { p.polys = [{ pts: named0, fill: '' }]; SB.issues.push({ kind: 'geo', panel: p.id, msg: '只有點沒有線，引擎依序連成多邊形' }); }
    if (!nShapes && named0.length === 2 && !named0.every(k => [...String((p.labels || {})[k] ?? k)].length > 1) /* 衛星、手機：是兩樣東西，不是線段 AB */) p.segs = [named0];
    // 點全部擠在同一處（算式錯、全寫 0）→ 回報並攤開，不畫成一團字
    { const vs = Object.values(P); if (vs.length > 1) { const sx = Math.max(...vs.map(q => q[0])) - Math.min(...vs.map(q => q[0])), sy = Math.max(...vs.map(q => q[1])) - Math.min(...vs.map(q => q[1])); if (sx + sy < 1e-9) { SB.issues.push({ kind: 'geo', panel: p.id, msg: '所有點都在同一個位置' }); Object.keys(P).forEach((k, i) => { P[k] = [Math.cos(i * 2 * Math.PI / vs.length) * 3, Math.sin(i * 2 * Math.PI / vs.length) * 3]; }); } } }
    // 先算範圍與比例（兩軸同比例）
    const all = Object.values(P).slice();
    /* 同一個中心一圈一圈往外（震波、聲波），圖上又有一條比圓還長的地面線：圓只畫地面以下、圖的範圍以內的那一段。以前三個大圓把整張圖撐大，房子和字縮成一小團（r12） */
    let CB = null; { const C = (p.circles || []).filter(c => pt(c.c) && num(c.r) > 0), key = c => pt(c.c).map(v => (+v).toFixed(3)).join(), P9 = Object.values(P), x9 = P9.map(q => q[0]), y9 = P9.map(q => q[1]), W9 = Math.max(...x9) - Math.min(...x9), H9 = Math.max(...y9) - Math.min(...y9);
      if (C.length > 1 && P9.length > 3 && C.every(c => !c.fill && key(c) === key(C[0]))) { const o = pt(C[0].c), R9 = Math.max(...C.map(c => num(c.r))), r9 = Math.min(...C.map(c => num(c.r))), top = Math.max(...y9), gd = p.segs.some(s => { const a = pt(Array.isArray(s) ? s[0] : s.from), b = pt(Array.isArray(s) ? s[1] : s.to); return a && b && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[1] - top) < 1e-6 && Math.abs(a[0] - b[0]) > R9 && o[1] < a[1]; });
        if (gd && 2 * R9 > 1.3 * H9 && Math.max(Math.max(...x9), o[0] + R9) - Math.min(Math.min(...x9), o[0] - R9) > 1.15 * W9 || gd && 2 * R9 > 2 * H9) CB = [Math.min(...x9), Math.min(Math.min(...y9), o[1] - Math.min(r9, H9 * .5 || r9)), Math.max(...x9), top]; } }
    if (CB) all.push([CB[0], CB[1]], [CB[2], CB[3]]); else (p.circles || []).forEach(c => { const o = pt(c.c); if (o) { all.push([o[0] - num(c.r), o[1] - num(c.r)], [o[0] + num(c.r), o[1] + num(c.r)]); } });
    /* arcs：圓弧、半圓。from、to 是角度（從右邊逆時針算），從 from 走到 to；to 比 from 小就是順時針走。以前只有整個圓，「上半圓」只畫得出底下那條線（12/25） */
    const arcPt = (a, t) => { const o = pt(a.c), q = (num(a.from ?? 0) + (num(a.to ?? 180) - num(a.from ?? 0)) * t) * Math.PI / 180, r = num(a.r ?? 1); return [o[0] + r * Math.cos(q), o[1] + r * Math.sin(q)]; };
    p.arcs = p.arcs.filter(a => { const ok = pt(a.c) && isFinite(num(a.r ?? 1)) && isFinite(num(a.from ?? 0)) && isFinite(num(a.to ?? 180)); if (!ok) SB.issues.push({ kind: 'geo', panel: p.id, msg: '圓弧的圓心或角度看不懂' }); return ok; }); p.arcs.forEach(a => { for (let i = 0; i <= 12; i++) all.push(arcPt(a, i / 12)); });
    (p.vecs || []).forEach(v => { const o = pt(v.from); if (o && v.len != null) { const a = num(v.ang || 0) * Math.PI / 180; all.push([o[0] + num(v.len) * Math.cos(a), o[1] + num(v.len) * Math.sin(a)]); } });
    /* notes：寫在座標上的字 {at:"A"|[x,y], text}，或 {"A":"字"}；沒寫位置的放在圖的下面。以前不認得這個欄位，字直接不見（12/25） */
    const NT = (N => (Array.isArray(N) ? N : N && typeof N === 'object' && N.text == null && N.label == null ? Object.entries(N).map(([at, text]) => ({ at, text })) : N ? [N] : []).map(v => { if (v == null) return null; if (typeof v !== 'object') return { t: String(v) }; if (Array.isArray(v)) return v.length > 2 ? { t: String(v[2]), q: pt([v[0], v[1]]) } : { t: String(v[1] ?? v[0]), q: v.length > 1 ? pt(v[0]) : null }; const t = v.text ?? v.label ?? v.t ?? v.note, at = v.at ?? v.pos ?? v.point ?? (v.x != null && v.y != null ? [v.x, v.y] : null); return t == null || typeof t === 'object' ? null : { t: String(t), q: at != null ? pt(at) : null, on: typeof at === 'string', c: v.color }; }).filter(v => v && v.t.trim()))(p.notes ?? p.texts ?? p.note);
    NT.forEach(v => { if (v.q) all.push(v.q); });
    (p.shadows || []).forEach(h => { const L0 = pt(h.light), O0 = pt(h.obj); if (L0 && O0) { const d = sub(O0, L0), u = unit(d), ln = num(h.len) || len(d); all.push(add(O0, mul(u, ln))); } });   /* 影子的範圍也要算進去（不然地球被裁掉） */
    if (!all.length) { SB.issues.push({ kind: 'geo', panel: p.id, msg: '沒有任何點' }); return sv; }
    /* view:[x0,y0,x1,y1]：這張圖固定看這一塊範圍。沒寫時範圍跟著東西走，點一移動整張圖就放大縮小，球場、軌道看起來會跳（12/28） */
    const VW = (v => { if (typeof v === 'string') v = v.split(/[\s,]+/); const q = Array.isArray(v) ? v.flat().map(num) : v && typeof v === 'object' ? [].concat(v.x, v.y).map(num) : []; const b = Array.isArray(v) ? (Array.isArray(v[0]) && v.length === 2 ? q : [q[0], q[1], q[2], q[3]]) : [q[0], q[2], q[1], q[3]]; return b.length === 4 && b.every(isFinite) && b[2] !== b[0] && b[3] !== b[1] ? [Math.min(b[0], b[2]), Math.min(b[1], b[3]), Math.max(b[0], b[2]), Math.max(b[1], b[3])] : null; })(p.view ?? p.range ?? p.window); if (p.view != null && !VW && SB.drop) SB.drop(p, 'view');
    if (VW) all.push([VW[0], VW[1]], [VW[2], VW[3]]);
    const xs = all.map(q => q[0]), ys = all.map(q => q[1]); const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-6);
    const k = +p.size ? +p.size / span : AREA.w >= 900 ? Math.min(520 / Math.max(1e-6, Math.max(...xs) - Math.min(...xs)), 400 / Math.max(1e-6, Math.max(...ys) - Math.min(...ys))) : Math.min(520, AREA.w - 2 * PAD - 90) / span;   /* 橫式：高的圖以前畫太大，放進畫面時字跟著縮小 */   /* 手機窄舞台：圖跟著縮，字維持大小 */ const X = x => x * k, Y = y => -y * k;
    if (VW) el('rect', { x: X(VW[0]), y: Y(VW[3]), width: (VW[2] - VW[0]) * k, height: (VW[3] - VW[1]) * k, fill: 'none', stroke: 'none', 'data-k': 'view' }, sv);
    const g0 = el('g', {}, sv); const col = c => CN[c] || c || INK; let mi = 0;
    const marker = c => { const id = 'gm' + (++uid) + '_' + (mi++); const mk = el('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, g0); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, mk); return `url(#${id})`; };
    const lab = (text, x, y, c, key) => { if (!text) return; const t = el('text', { x, y: y + 6, 'text-anchor': 'middle', 'font-size': 20, fill: c === INK ? '#222' : c, 'data-label': 1, 'data-ax': x, 'data-ay': y }, sv); t.textContent = text; if (key) t.setAttribute('data-k', key); return t; };
    /* on：現在講到的那一段（線段或向量的 label、id、"A-B"）；其他變淡，位置都不變 */
    const onL = [].concat(p.on ?? []).map(v => String(v).replace(/\s/g, '')), onHit = new Set(), named1 = s => [s.label, s.id, s.name, s.from + '-' + s.to, s.to + '-' + s.from, `${s.from}${s.to}`, `${s.to}${s.from}`].filter(v => v != null).map(v => String(v).replace(/\s/g, '')), isOn = s => { const h = named1(s).filter(v => onL.includes(v)); h.forEach(v => onHit.add(v)); return s.on === true || h.length > 0; }, SV = [...(p.segs || []).map(s => Array.isArray(s) ? { from: s[0], to: s[1] } : s), ...(p.vecs || []), ...p.arcs], anyOn = SV.filter(s => s && isOn(s)).length > 0, faint = (e, s) => { if (e && anyOn && !isOn(s)) e.setAttribute('opacity', .3); return e; }; if (onL.some(v => !onHit.has(v)) && SB.drop) SB.drop(p, 'on');
    (p.polys || []).forEach((q, i) => { const ps = (q.pts || []).map(pt).filter(Boolean); if (ps.length < 3) return; const c = col(q.color || q.fill); el('polygon', { points: ps.map(a => X(a[0]) + ',' + Y(a[1])).join(' '), fill: q.fill ? c : 'none', 'fill-opacity': q.fill ? (q.id === 'block' ? .55 : .16) : 0, stroke: c, 'stroke-width': 2.5, 'data-k': 'poly:' + (q.id || i) }, sv); if (q.label) { const cx = ps.reduce((z, a) => z + a[0], 0) / ps.length, cy = ps.reduce((z, a) => z + a[1], 0) / ps.length; lab(q.label, X(cx), Y(cy), c === INK ? INK : '#222'); }
      /* turn：沿著這塊的邊繞行。箭頭畫在每一邊的內側，兩塊並排時共用的那一邊會看到兩支方向相反的箭頭 */
      if (q.turn) { const cw = /順|^cw|clockwise(?!.*counter)/i.test(q.turn) && !/逆|counter/i.test(q.turn), S = ps.map(a => [X(a[0]), Y(a[1])]), sg = S.reduce((z, a, j) => { const b = S[(j + 1) % S.length]; return z + a[0] * b[1] - b[0] * a[1]; }, 0), Q = (sg > 0) === cw ? S : S.slice().reverse(), g = el('g', { 'data-k': 'turn:' + (q.id || i) }, sv), tc = q.fill && c !== INK ? c : '#1d1d22', mk = marker(tc);   /* 畫面座標 y 向下：面積為正＝順時針 */
        Q.forEach((a, j) => { const b = Q[(j + 1) % Q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = cw ? [-u[1], u[0]] : [u[1], -u[0]], d = Math.min(16, L * .12), at = f => [a[0] + u[0] * L * f + m[0] * d, a[1] + u[1] * L * f + m[1] * d], s = at(.28), e = at(.72); el('path', { d: `M${s[0]},${s[1]} L${e[0]},${e[1]}`, stroke: tc, 'stroke-width': 3.4, fill: 'none', 'marker-end': mk }, g); }); } });
    (p.circles || []).forEach((c, i) => { const o = pt(c.c); if (!o) return; const cc = col(c.color || c.fill);
      if (CB) { const r = num(c.r), runs = []; let run = null; for (let t = 0; t <= 720; t++) { const a = Math.PI / 2 + t * Math.PI / 360, x = o[0] + r * Math.cos(a), y = o[1] + r * Math.sin(a); if (x >= CB[0] - 1e-6 && x <= CB[2] + 1e-6 && y >= CB[1] - 1e-6 && y <= CB[3] + 1e-6) { if (!run) runs.push(run = []); run.push([X(x), Y(y)]); } else run = null; }
        el('path', { d: runs.filter(q => q.length > 1).map(q => 'M' + q.map(v => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join(' L')).join(' ') || 'M0,0', fill: 'none', stroke: cc, 'stroke-width': 2.5, 'stroke-dasharray': c.dash ? '8 6' : 'none', 'data-k': 'circ:' + (c.id || i) }, sv); if (c.label) { const L9 = runs.reduce((a, b) => b.length > a.length ? b : a, []), q = L9[Math.floor(L9.length / 2)]; if (q) lab(c.label, q[0], q[1] - 14, cc); } return; }
      el('circle', { cx: X(o[0]), cy: Y(o[1]), r: num(c.r) * k, fill: c.fill ? cc : 'none', 'fill-opacity': c.fill ? (c.solid ? 1 : .2) : 0, stroke: cc, 'stroke-width': 2.5, 'stroke-dasharray': c.dash ? '8 6' : 'none', 'data-k': 'circ:' + (c.id || i) }, sv); if (c.label) lab(c.label, X(o[0]), Y(o[1] + num(c.r)) - 14, cc);
      /* dir：沿圓的方向（自轉、公轉、環繞）：四個箭頭＋一顆會繞的點 */
      if (c.dir) { const cw = /^cw|順|clockwise$/i.test(String(c.dir)) && !/counter|逆|ccw/i.test(String(c.dir)), cx = X(o[0]), cy = Y(o[1]), r = num(c.r) * k, s = cw ? 1 : -1, g = el('g', { 'data-k': 'cdir:' + (c.id || i) }, sv), z = Math.max(7, Math.min(11, r * .1)); [45, 135, 225, 315].forEach(d => { const a = d * Math.PI / 180, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), b = a + s * Math.PI / 2; el('path', { d: `M${x + z * Math.cos(b)},${y + z * Math.sin(b)} L${x + z * Math.cos(b + 2.4)},${y + z * Math.sin(b + 2.4)} L${x + z * Math.cos(b - 2.4)},${y + z * Math.sin(b - 2.4)} Z`, fill: cc }, g); });
        const m = el('circle', { r: 7, fill: cc, stroke: '#fff', 'stroke-width': 2, 'data-noink': 1 }, g); el('animateMotion', { path: `M${cx + r},${cy} A${r},${r} 0 1 ${cw ? 1 : 0} ${cx - r},${cy} A${r},${r} 0 1 ${cw ? 1 : 0} ${cx + r},${cy}`, dur: '6s', repeatCount: 'indefinite' }, m); } });
    p.arcs.forEach((a, i) => { const c = col(a.color), n = 48, Q = Array.from({ length: n + 1 }, (_, j) => arcPt(a, j / n)).map(q => [X(q[0]), Y(q[1])]), d = L => 'M' + L.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' L'), key = a.id || a.label || i;
      if (a.fill) el('path', { d: d(Q) + 'z', fill: col(a.fill === true ? a.color || '藍' : a.fill), 'fill-opacity': .16, stroke: 'none', 'data-k': 'arcf:' + key }, sv);
      if (anyOn && isOn(a)) el('path', { d: d(Q), stroke: ACC, 'stroke-width': 15, 'stroke-opacity': .28, 'stroke-linecap': 'round', fill: 'none', 'data-k': 'aon:' + key }, sv);
      faint(el('path', { d: d(Q), stroke: c, 'stroke-width': 3, fill: 'none', 'stroke-dasharray': a.dash ? '8 6' : 'none', 'data-k': 'arc:' + key }, sv), a);
      if (a.arrow !== false) faint(el('path', { d: d(Q.slice(26, 32)), stroke: c, 'stroke-width': 4, fill: 'none', 'marker-end': marker(c), 'data-k': 'arca:' + key }, sv), a);
      if (a.label) { const o = pt(a.c), q = Q[n / 2 - 9], ox = X(o[0]), oy = Y(o[1]), L = Math.hypot(q[0] - ox, q[1] - oy) || 1; faint(lab(a.label, q[0] + (q[0] - ox) / L * 26, q[1] + (q[1] - oy) / L * 26, c), a); } });
    (p.segs || []).forEach((s0, i) => { const s = Array.isArray(s0) ? { from: s0[0], to: s0[1] } : s0; const a = pt(s.from), b = pt(s.to); if (!a || !b) { SB.issues.push({ kind: 'geo', panel: p.id, msg: '線段端點不存在：' + s.from + '→' + s.to }); return; } const c = col(s.color);
      let A = a, B = b; if (s.extend) { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, e = num(s.extend) * L; A = [a[0] - dx / L * e, a[1] - dy / L * e]; B = [b[0] + dx / L * e, b[1] + dy / L * e]; }
      if (anyOn && isOn(s)) el('path', { d: `M${X(A[0])},${Y(A[1])} L${X(B[0])},${Y(B[1])}`, stroke: ACC, 'stroke-width': 15, 'stroke-opacity': .28, 'stroke-linecap': 'round', fill: 'none', 'data-k': 'son:' + (s.id || (s.from + '-' + s.to)) }, sv);
      faint(el('path', { d: `M${X(A[0])},${Y(A[1])} L${X(B[0])},${Y(B[1])}`, stroke: c, 'stroke-width': +s.width > 0 ? Math.min(14, +s.width) : s.thick ? 4 : 2.5, fill: 'none', 'stroke-dasharray': s.dash ? '8 6' : 'none', 'marker-end': s.arrow ? marker(c) : 'none', 'data-k': 'seg:' + (s.id || (s.from + '-' + s.to)) }, sv), s);
      /* 有繞行箭頭時，夾在兩塊中間的那條邊：名字放到線的上端外面，不要蓋住兩支箭頭 */
      const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], shr = s.label && p.polys.filter(q => q.turn && (q.pts || []).map(pt).filter(Boolean).some((v, j, L) => { const w = L[(j + 1) % L.length]; return Math.hypot((v[0] + w[0]) / 2 - mid[0], (v[1] + w[1]) / 2 - mid[1]) < 1e-6 * span; })).length > 1, up = Y(A[1]) < Y(B[1]) ? A : B;
      if (s.label) { const t = faint(lab(s.label, shr ? X(up[0]) : X(mid[0]), shr ? Y(up[1]) - 24 : Y(mid[1]), c), s); if (t && shr) t.removeAttribute('data-label'); } });
    (p.vecs || []).forEach((v, i) => { const a = pt(v.from); if (!a) return; let b = v.to != null ? pt(v.to) : null; if (!b) { const t = num(v.ang || 0) * Math.PI / 180, vl = v.len != null ? num(v.len) : span / 5; b = [a[0] + vl * Math.cos(t), a[1] + vl * Math.sin(t)]; } if (!b) return; const c = col(v.color || '紅');
      faint(el('path', { d: `M${X(a[0])},${Y(a[1])} L${X(b[0])},${Y(b[1])}`, stroke: c, 'stroke-width': v.dash ? 3 : 4, 'stroke-dasharray': v.dash ? '8 6' : 'none', fill: 'none', 'marker-end': marker(c), 'data-k': 'vec:' + (v.id || v.label || i) }, sv), v);
      if (v.label) { const dx = X(b[0]) - X(a[0]), dy = Y(b[1]) - Y(a[1]), L = Math.hypot(dx, dy) || 1; faint(lab(v.label, X(b[0]) + dx / L * 22, Y(b[1]) + dy / L * 22, c), v); } });
    (p.angles || []).forEach((g, i) => { const o = pt(g.at), a = pt(g.from), b = pt(g.to); if (!o || !a || !b) return; const c = col(g.color || '橘');
      let t1 = Math.atan2(a[1] - o[1], a[0] - o[0]), t2 = Math.atan2(b[1] - o[1], b[0] - o[0]); let d = t2 - t1; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI; const r = 34 + (g.r || 0);
      if (g.right) { const u = [Math.cos(t1), Math.sin(t1)], w = [Math.cos(t2), Math.sin(t2)], q = 18; el('path', { d: `M${X(o[0]) + u[0] * q},${Y(o[1]) - u[1] * q} L${X(o[0]) + (u[0] + w[0]) * q},${Y(o[1]) - (u[1] + w[1]) * q} L${X(o[0]) + w[0] * q},${Y(o[1]) - w[1] * q}`, stroke: c, fill: 'none', 'stroke-width': 2 }, sv); }
      else { const pts = []; for (let s2 = 0; s2 <= 24; s2++) { const t = t1 + d * s2 / 24; pts.push([X(o[0]) + r * Math.cos(t), Y(o[1]) - r * Math.sin(t)]); } el('path', { d: 'M' + pts.map(q => q.join(',')).join(' L'), stroke: c, fill: 'none', 'stroke-width': 2.2, 'data-k': 'ang:' + (g.id || g.label || i) }, sv);
        if (g.label) { const tm = t1 + d / 2; lab(g.label, X(o[0]) + (r + 20) * Math.cos(tm), Y(o[1]) - (r + 20) * Math.sin(tm), c); } } });
    // 影子（日食、月食、點光源的本影與半影）：光源圓、擋光圓，切線與影子範圍由引擎算
    (p.shadows || []).forEach((h, i) => { const c1 = pt(h.light), c2 = pt(h.obj); if (!c1 || !c2) { SB.issues.push({ kind: 'geo', panel: p.id, msg: '影子找不到光源或物體' }); return; }
      const r1 = num(h.lr != null ? h.lr : (raw[h.light] && raw[h.light].r) || 0), r2 = num(h.r != null ? h.r : (raw[h.obj] && raw[h.obj].r) || .5); const d = sub(c2, c1), D = len(d), u = unit(d), w = [-u[1], u[0]]; const Lx = h.len != null ? num(h.len) : D * .8;
      const ext = (n, sgn) => { const T2 = add(c2, mul(n, sgn * r2)), T1 = add(c1, mul(n, r1)); const dir = unit(sub(T2, T1)); return [T2, add(T2, mul(dir, Lx))]; };
      const nOut = s2 => { const a = Math.max(-1, Math.min(1, (r1 - r2) / D)); return add(mul(u, a), mul(w, s2 * Math.sqrt(1 - a * a))); }, nIn = s2 => { const a = Math.max(-1, Math.min(1, (r1 + r2) / D)); return add(mul(u, a), mul(w, s2 * Math.sqrt(1 - a * a))); };
      const g = el('g', { 'data-k': 'shadow:' + (h.id || i) }); sv.insertBefore(g, sv.firstChild);   // 影子畫在最底層，被擋光的物體蓋住
      if (h.penumbra !== false && r1 > 0) { const a = ext(nIn(1), -1), b = ext(nIn(-1), -1); el('polygon', { points: [a[0], a[1], b[1], b[0]].map(q => X(q[0]) + ',' + Y(q[1])).join(' '), fill: '#888', 'fill-opacity': .18, stroke: '#999', 'stroke-dasharray': '5 5' }, g); if (h.plabel !== '') lab(h.plabel || '半影', X(a[1][0] * .6 + a[0][0] * .4), Y(a[1][1] * .6 + a[0][1] * .4) - 16, '#777'); }
      const a = ext(nOut(1), 1), b = ext(nOut(-1), 1); let poly; if (r1 > r2) { const apex = add(c2, mul(u, r2 * D / (r1 - r2))); const far = len(sub(apex, c2)) < Lx ? [apex] : [a[1], b[1]]; poly = [a[0], ...far, b[0]]; } else poly = [a[0], a[1], b[1], b[0]];
      el('polygon', { points: poly.map(q => X(q[0]) + ',' + Y(q[1])).join(' '), fill: '#333', 'fill-opacity': .45, stroke: '#333' }, g); if (h.label !== '') { const m0 = add(c2, mul(u, r2 + Math.min(Lx, r1 > r2 ? r2 * D / (r1 - r2) : Lx) * .45)); lab(h.label || '本影', X(m0[0]), Y(m0[1]) + 4, '#222'); }
      if (h.rays !== false && r1 > 0) [a, b].forEach((q, j) => { const T1 = add(c1, mul(nOut(j ? -1 : 1), r1)); el('path', { d: `M${X(T1[0])},${Y(T1[1])} L${X((poly.length === 3 ? poly[1] : q[1])[0])},${Y((poly.length === 3 ? poly[1] : q[1])[1])}`, stroke: '#d9a400', 'stroke-width': 1.5, fill: 'none' }, g); }); });
    /* 只拿來當箭頭終點或虛線輔助的點（F 的箭頭尖端 R）：箭頭自己有名字了，不要再冒出一個點名（12/25） */
    const eq = (a, k) => a === k, use = k => [...(p.polys || []).flatMap(q => q.pts || []), ...(p.circles || []).map(c => c.c), ...(p.segs || []).filter(s => Array.isArray(s) || !s.arrow && !s.dash).flatMap(s => Array.isArray(s) ? s : [s.from, s.to]), ...(p.angles || []).map(g => g.at)].some(a => eq(a, k)), tip = k => [...(p.vecs || []), ...(p.segs || []).filter(s => !Array.isArray(s) && s.arrow)].some(v => eq(v.to, k) && v.label) && !use(k);
    NT.forEach((v, i) => { if (v.q) lab(v.t, X(v.q[0]) + (v.on ? 18 : 0), Y(v.q[1]) + (v.on ? 22 : 0), v.c ? col(v.c) : '#222', 'gn:' + i); });
    { const fr = NT.filter(v => !v.q), y9 = Math.max(...all.map(q => Y(q[1]))) + 58, xm = (Math.min(...all.map(q => X(q[0]))) + Math.max(...all.map(q => X(q[0])))) / 2; fr.forEach((v, i) => { const t = el('text', { x: xm, y: y9 + i * 30, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 600, fill: v.c ? col(v.c) : '#444', 'data-k': 'gf:' + i }, sv); t.textContent = v.t; }); }
    const lb = p.labels || {}; const dots = p.dots === false ? false : true;
    /* 箭頭的尖端：箭頭自己就標出那個位置，再點一顆圓點會黏在箭頭上（12/28 Richard 的偏導數那張）。那個點同時是別的線、形狀的端點就照樣點 */
    const arrowTip = new Set([...(p.vecs || []), ...(p.segs || []).filter(s => s && !Array.isArray(s) && s.arrow)].map(v => v.to).filter(k => typeof k === 'string' && !use(k)));
    /* 線段已經寫了「高 130」，端點就不要再寫一次「130」 */
    const twice = (k, t) => /^[-−]?[\d.,]+$/.test(String(t).trim()) && [...(p.segs || []), ...(p.vecs || [])].some(s => s && !Array.isArray(s) && s.label && (s.from === k || s.to === k) && (String(s.label).match(/[-−]?\d[\d.,]*/g) || []).includes(String(t).trim()));
    /* 標籤寫的是符號（⊗ 穿入、⊙ 穿出、✕、✓）：符號就畫在那個點上，不再點黑點。以前是「黑點＋旁邊一個字」，⊗ 旁邊多一顆黑點，看起來像 ⊙（12/29） */
    const MK = /^\s*([⊗⨂⊙⨀☉✕✖✗×✓✔])\s*|\s*([⊗⨂⊙⨀☉✕✖✗×✓✔])\s*$/, mark = (m, x, y, c, key) => { const g = el('g', { 'data-k': key, 'data-sym': m }, sv), st = { stroke: c, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, r = 11, d = r * .62; if (/[⊗⨂⊙⨀☉]/.test(m)) el('circle', { cx: x, cy: y, r, stroke: c, 'stroke-width': 2, fill: '#fff' }, g); if (/[⊙⨀☉]/.test(m)) el('circle', { cx: x, cy: y, r: 3.6, fill: c }, g); else if (/[✓✔]/.test(m)) el('path', { d: `M${x - 9},${y} L${x - 2},${y + 8} L${x + 10},${y - 8}`, ...st, 'stroke-width': 3.2 }, g); else el('path', { d: `M${x - d},${y - d} L${x + d},${y + d} M${x + d},${y - d} L${x - d},${y + d}`, ...st, 'stroke-width': /[⊗⨂]/.test(m) ? 2.4 : 3.2 }, g); };
    Object.entries(P).forEach(([name, q]) => { const v = raw[name] || {}; const c = col(v.color); let show = lb[name] !== undefined ? lb[name] : (v.label !== undefined ? v.label : (/^[A-Z][0-9′']?$/.test(name) && !tip(name) && !(v.r && v.color) ? name : '')); let shown = show; if (show && twice(name, show)) show = ''; const sm = dots && !v.r && !v.icon && typeof show === 'string' && show.match(MK); if (sm) show = show.replace(MK, '').trim();
      if (dots && v.r && (p.shadows || []).some(h => h.obj === name || h.light === name)) el('circle', { cx: X(q[0]), cy: Y(q[1]), r: num(v.r) * k, fill: '#fff' }, sv);   // 有大小的天體先墊白底：後面的影子、線不會透出來
      const ic9 = v.icon && window.ART && window.ART.find(String(v.icon), typeof v.label === 'string' ? v.label : ''); if (ic9) { const z = Math.max(44, Math.min(110, v.size ? num(v.size) * k : v.r ? num(v.r) * 2 * k : 64)); el('g', { transform: `translate(${X(q[0]) - z / 2},${Y(q[1]) - z}) scale(${z / 100})`, 'data-k': 'pt:' + name, class: 'artc' }, sv).innerHTML = ic9.b; }   /* 點上放小插圖（房子、人）：腳踩在那個座標上 */
      else if (/^_[xy](-?\d|[ab]$)/.test(name) || name === '_o') { if (/\d/.test(name)) { const hx = name[1] === 'x'; el('path', { d: hx ? `M${X(q[0])},${Y(q[1]) - 6} v12` : `M${X(q[0]) - 6},${Y(q[1])} h12`, stroke: '#555', 'stroke-width': 1.8, 'data-k': 'pt:' + name }, sv); } }   /* 座標軸的刻度畫短線：以前是黑圓點，看起來像資料點 */
      else if (sm) mark(sm[1] || sm[2], X(q[0]), Y(q[1]), c, 'pt:' + name);
      else if (dots && (v.dot || v.r || (shown || v.color) && !arrowTip.has(name))) el('circle', { cx: X(q[0]), cy: Y(q[1]), r: v.r ? num(v.r) * k : shown ? 4.5 : 8, fill: c, 'fill-opacity': v.r ? .25 : 1, stroke: c, 'stroke-width': v.r ? 2 : 0, 'data-k': 'pt:' + name }, sv);
      if (show && /^_[xy]-?\d/.test(name)) { const hx = name[1] === 'x', t = el('text', hx ? { x: X(q[0]), y: Y(q[1]) + 27, 'text-anchor': 'middle', 'font-size': 18, fill: '#555', 'data-tick': 1, 'data-k': 'pl:' + name } : { x: X(q[0]) - 13, y: Y(q[1]) + 6, 'text-anchor': 'end', 'font-size': 18, fill: '#555', 'data-tick': 1, 'data-k': 'pl:' + name }, sv); t.textContent = show; }   /* 刻度的字固定在軸外側，不給擺字器搬 */
      else if (show && dots && v.r && num(v.r) * k > 26 && [...String(show)].reduce((a, c9) => a + (c9.charCodeAt(0) > 255 ? 20 : 11), 0) < num(v.r) * k * 1.7 && ![...(p.vecs || []), ...(p.segs || [])].some(s => Array.isArray(s) ? s.includes(name) : s && (s.from === name || s.to === name)) && !(p.angles || []).some(a => a && a.at === name)) { const t = el('text', { x: X(q[0]), y: Y(q[1]) + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 600, fill: c === INK ? '#222' : c, 'data-k': 'pl:' + name }, sv); t.textContent = show; }   /* 一顆大圓的名字寫在圓的正中間 */
      else if (show) ic9 ? lab(show, X(q[0]), Y(q[1]) + 20, c, 'pl:' + name) : (t => { if (t) { t.setAttribute('data-lx', X(q[0])); t.setAttribute('data-ly', Y(q[1])); } })(lab(show, X(q[0]) + 14, Y(q[1]) - 16, c, 'pl:' + name)); });   /* data-lx：引線要指到點上，不是指到字原本的位置（以前指到旁邊的空白） */
    sv.setAttribute('data-placelabels', '1'); return sv;
  };
  // 原子（波耳模型）：給元素符號或原子序，殼層電子數由引擎算；ion 加減電子；hl:"valence" 強調最外層
  const ELS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe'.split(' ');
  const shellsOf = Z => { if (Z <= 20) { const out = []; let r = Z; for (const c of [2, 8, 8, 2]) { if (r <= 0) break; out.push(Math.min(c, r)); r -= c; } return out; }
    const order = [[1, 0], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [3, 2], [4, 1], [5, 0], [4, 2], [5, 1], [6, 0]]; const sh = []; let r = Z;
    for (const [n, l] of order) { if (r <= 0) break; const c = Math.min(r, 2 * (2 * l + 1)); sh[n - 1] = (sh[n - 1] || 0) + c; r -= c; } return [...sh].map(x => x || 0); };
  R.atom = async (p) => {
    const sv = el('svg', {}); let Z = +p.z || (ELS.indexOf(String(p.el || '').trim()) + 1); const sym = p.el || ELS[Z - 1] || '?';
    let sh = Array.isArray(p.shells) ? p.shells.map(Number) : Z ? shellsOf(Z) : []; if (!sh.length) SB.issues.push({ kind: 'atom', panel: p.id, msg: '不認得元素 ' + p.el });
    let ion = +p.ion || 0; if (ion && !Array.isArray(p.shells)) { sh = sh.slice(); if (ion > 0) { let k = ion; while (k > 0 && sh.length) { const i = sh.length - 1; const t = Math.min(k, sh[i]); sh[i] -= t; k -= t; if (!sh[i]) sh.pop(); } } else { let k = -ion; const i = sh.length - 1; sh[i] += k; } }
    const R0 = 46, dR = 44; const col = CN[p.color] || p.color || '#2f6fd6';
    el('circle', { cx: 0, cy: 0, r: R0 - 8, fill: '#fbe3d6', stroke: '#d1453b', 'stroke-width': 2.5, 'data-k': 'nuc' }, sv);
    const t = el('text', { x: 0, y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: '#a0301f', 'data-k': 'sym' }, sv); t.textContent = sym + (ion ? (Math.abs(ion) > 1 ? Math.abs(ion) : '') + (ion > 0 ? '⁺' : '⁻') : '');
    if (p.nucleus !== false && Z) { const t2 = el('text', { x: 0, y: R0 + 4 + sh.length * dR + 34, 'text-anchor': 'middle', 'font-size': 18, fill: '#555' }, sv); t2.textContent = '原子核：' + Z + ' 個質子' + (ion ? '，電子 ' + (Z - ion) + ' 個' : ''); }
    const out = sh.length - 1; let ei = 0;
    sh.forEach((n, i) => { const r = R0 + (i + 1) * dR - 20; const hot = (p.hl === 'valence' && i === out) || (Array.isArray(p.hl) && p.hl.includes(i + 1));
      el('circle', { cx: 0, cy: 0, r, fill: 'none', stroke: hot ? '#e0662b' : '#9aa7b8', 'stroke-width': hot ? 3 : 1.8, 'stroke-dasharray': hot ? 'none' : '5 5', 'data-k': 'sh' + i }, sv);
      if (p.labels !== false) { const lt = el('text', { x: r * .72 + 6, y: -r * .72 - 4, 'font-size': 17, fill: hot ? '#c0501d' : '#556', 'data-label': 1, 'data-ax': r * .7, 'data-ay': -r * .7 }, sv); lt.textContent = (p.shellNames ? 'KLMNOP'[i] + ' ' : '') + n; }
      for (let j = 0; j < n; j++) { const a = -Math.PI / 2 + j * 2 * Math.PI / n + i * .3; const g = el('g', { 'data-k': 'e' + i + '_' + j }, sv); el('circle', { cx: r * Math.cos(a), cy: r * Math.sin(a), r: 8, fill: hot ? '#e0662b' : col, stroke: '#fff', 'stroke-width': 1.5 }, g); ei++; } });
    if (p.lost) { const r = R0 + sh.length * dR + 30; const g = el('g', { 'data-k': 'lost' }, sv); const ro = R0 + (sh.length - 1) * dR, a0 = -Math.PI / 6; el('path', { d: `M${ro * Math.cos(a0) + 10},${ro * Math.sin(a0) - 4} Q${(ro + r) / 2 + 20},${-r * .55 + 8} ${r + 18},${-r * .55}`, stroke: '#e0662b', 'stroke-width': 2, 'stroke-dasharray': '5 5', fill: 'none' }, g); for (let j = 0; j < +p.lost; j++) el('circle', { cx: r + 30 + j * 26, cy: -r * .55, r: 8, fill: '#e0662b', stroke: '#fff' }, g); const lt = el('text', { x: r + 30, y: -r * .55 - 18, 'font-size': 19, fill: '#c0501d' }, g); lt.textContent = '失去的電子'; }
    sv.setAttribute('data-placelabels', '1'); return sv; };
  // 分層結構：stack＝由上到下一層層（網路分層、大氣、地層），ring＝同心圓（地球內部、細胞膜、洋蔥）
  R.layers = async (p) => {
    const sv = el('svg', {}); const L = (p.items || []).map(x => typeof x === 'string' ? { label: x } : x); const pal = ['#dce8fb', '#fde4cf', '#dff3e4', '#f6e3f3', '#fff3c4', '#e3e3e3', '#d6f1f1', '#f9d9d6'];
    const tw = t => [...String(t || '')].reduce((q, c) => q + (c.charCodeAt(0) > 255 ? 1 : .55), 0);
    /* 由內到外寫的（地核、地函、地殼）：圈圈是從最外面開始畫，要倒過來 */ if (p.style === 'ring' && L.length > 1 && /核|內|心|core|inner|nucle/i.test(L[0].label) && /殼|外|皮|表|crust|outer|surface|shell/i.test(L[L.length - 1].label)) { L.reverse(); if (Array.isArray(p.hl)) p = { ...p, hl: p.hl.map(i => (typeof i === 'number' ? L.length - 1 - i : i)) }; }
    if (p.style === 'ring') { const n = L.length, R1 = 50 + n * 40, LS = 54; L.forEach((it, i) => { const r = R1 - i * (R1 - 30) / n * (1); const c = CN[it.color] || it.color || pal[i % pal.length]; const hot = (p.hl || []).includes(i);
        el('circle', { cx: 0, cy: 0, r, fill: c, stroke: hot ? '#e0662b' : '#777', 'stroke-width': hot ? 4 : 1.5, 'data-k': 'L' + i }, sv); });
      L.forEach((it, i) => { const r = R1 - i * (R1 - 30) / n, rn = i + 1 < n ? R1 - (i + 1) * (R1 - 30) / n : 0, rm = (r + rn) / 2; const y = -rm; const lx = R1 + 44, ly = -R1 * .75 + i * LS + 8;
        el('path', { d: `M${rm * .5},${-rm * .866} L${lx - 8},${ly - 6}`, stroke: '#666', 'stroke-width': 1.5, fill: 'none' }, sv); el('circle', { cx: rm * .5, cy: -rm * .866, r: 3.5, fill: '#444' }, sv);
        const t = el('text', { x: lx, y: ly, 'font-size': 25, fill: (p.hl || []).includes(i) ? '#c0501d' : '#222', 'font-weight': (p.hl || []).includes(i) ? 800 : 500 }, sv); t.textContent = it.label + (it.note ? '  ' : ''); if (it.note) { const t2 = el('tspan', { fill: '#666', 'font-size': 19 }, t); t2.textContent = it.note; } });
      if (p.arrow || p.arrowLabel) { const up = p.arrow === 'up', x = -R1 - 34, a = up ? [R1, -R1 + 14] : [-R1, R1 - 14], s = up ? 1 : -1; el('path', { d: `M${x},${a[0]} L${x},${a[1]}`, stroke: '#e0662b', 'stroke-width': 4, fill: 'none', 'data-k': 'Lar' }, sv); el('path', { d: `M${x},${a[1] - s * 14} l9,${s * 17} h-18 z`, fill: '#e0662b', 'data-k': 'Larh' }, sv); if (p.arrowLabel) { const t = el('text', { x: x - 12, y: 7, 'text-anchor': 'end', 'font-size': 22, 'font-weight': 700, fill: '#c0501d', 'data-k': 'Larl' }, sv); t.textContent = p.arrowLabel; } } }
    else { const W = Math.max(260, ...L.map(it => tw(it.label) * 21 + 40)), NW = Math.max(0, ...L.map(it => tw(it.note) * 17)); let y = 0;
      L.forEach((it, i) => { const h = 52 * (+it.thick || 1); const c = CN[it.color] || it.color || pal[i % pal.length]; const hot = (p.hl || []).includes(i); const g = el('g', { 'data-k': 'L' + (it.id || i) }, sv);
        /* 疊起來的厚板：正面、右側面、最上層的頂面（以前是一格一格的黑框） */ const dk9 = (k => { const m = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(c); return m ? '#' + [1, 2, 3].map(q => Math.round(Math.min(255, parseInt(m[q], 16) * k)).toString(16).padStart(2, '0')).join('') : c; }), DX = 30, DY = 16;
        el('path', { d: `M${W},${y} l${DX},${-DY} v${h} l${-DX},${DY} z`, fill: dk9(.8) }, g); if (!i) el('path', { d: `M0,${y} l${DX},${-DY} h${W} l${-DX},${DY} z`, fill: dk9(1.06) }, g);
        el('rect', { x: 0, y, width: W, height: h, fill: c }, g); el('path', { d: `M0,${y + 1} H${W}`, stroke: '#fff', 'stroke-width': 2, opacity: .7 }, g); if (hot) el('rect', { x: 2, y: y + 2, width: W - 4, height: h - 4, rx: 4, fill: 'none', stroke: '#e0662b', 'stroke-width': 4 }, g);
        const t = el('text', { x: W / 2, y: y + h / 2 + 8, 'text-anchor': 'middle', 'font-size': 22, fill: '#222', 'font-weight': hot ? 800 : 650 }, g); t.textContent = it.label;
        if (it.note) { const t2 = el('text', { x: W + 46, y: y + h / 2 + 1, 'font-size': 18, fill: '#555' }, g); t2.textContent = it.note; } y += h; });
      if (p.arrow) { const a = p.arrow === 'up' ? [y, 0] : [0, y]; const mid = 'la' + (++uid); const mk = el('marker', { id: mid, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, sv); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#e0662b' }, mk);
        el('path', { d: `M-28,${a[0] + 6} L-28,${a[1] - 6}`, stroke: '#e0662b', 'stroke-width': 3, 'marker-end': `url(#${mid})`, fill: 'none' }, sv); if (p.arrowLabel) { const t = el('text', { x: -40, y: y / 2, 'text-anchor': 'end', 'font-size': 18, fill: '#c0501d' }, sv); t.textContent = p.arrowLabel; } } }
    return sv; };
  // 鋼琴鍵盤：from／to 音名（C4、F#3），hl 標出要按的鍵（值是要寫在鍵上的字，例如指法或音名）
  R.keys = async (p) => {
    const sv = el('svg', {}); const NM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']; const FL = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', 'D♭': 'C#', 'E♭': 'D#', 'G♭': 'F#', 'A♭': 'G#', 'B♭': 'A#' };
    const midi = s => { const m = String(s).replace('♯', '#').match(/^([A-Ga-g])([#b♭]?)(-?\d)$/); if (!m) return null; let n = m[1].toUpperCase() + (m[2] || ''); n = FL[n] || n; const i = NM.indexOf(n); return i < 0 ? null : (+m[3] + 1) * 12 + i; };
    let a = midi(p.from || 'C4'), b = midi(p.to || 'B4'); if (a == null || b == null || b < a) { a = 60; b = 71; } while (NM[a % 12].includes('#')) a--; while (NM[b % 12].includes('#')) b++;
    const hl = {}; Object.entries(p.hl || {}).forEach(([k, v]) => { if (v === null || v === false) return; const m = midi(k); if (m != null) hl[m] = v === true ? '' : String(v); }); if (Array.isArray(p.hl)) p.hl.forEach(k => { const m = midi(k); if (m != null) hl[m] = ''; });
    const WW = 46, WH = 200, BW = 28, BH = 124; const wx = {}; let x = 0; for (let m = a; m <= b; m++) if (!NM[m % 12].includes('#')) { wx[m] = x; x += WW; }
    const HOT = CN[p.color] || p.color || '#e0662b';
    for (let m = a; m <= b; m++) if (wx[m] != null) { const on = m in hl; el('rect', { x: wx[m], y: 0, width: WW, height: WH, rx: 4, fill: on ? HOT : '#fff', 'fill-opacity': on ? .85 : 1, stroke: '#333', 'stroke-width': 1.5, 'data-k': 'k' + m }, sv);
      if (p.names !== false) { const t = el('text', { x: wx[m] + WW / 2, y: WH - 12, 'text-anchor': 'middle', 'font-size': 16, fill: on ? '#fff' : '#666' }, sv); t.textContent = NM[m % 12] + (p.octave ? Math.floor(m / 12) - 1 : ''); }
      if (on && hl[m]) { const t = el('text', { x: wx[m] + WW / 2, y: WH + 28, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#c0501d' }, sv); t.textContent = hl[m]; } }
    for (let m = a; m <= b; m++) if (NM[m % 12].includes('#')) { const on = m in hl; const xx = wx[m - 1] + WW - BW / 2; el('rect', { x: xx, y: 0, width: BW, height: BH, rx: 3, fill: on ? HOT : '#222', stroke: '#111', 'data-k': 'k' + m }, sv);
      if (on && hl[m]) { const t = el('text', { x: xx + BW / 2, y: -10, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: '#c0501d' }, sv); t.textContent = hl[m]; } }
    return sv; };
  // 樹：巢狀 {label, children}，位置由引擎排（葉子等距、父節點置中在孩子上方）。二元樹、分類、族譜、機率樹、決策樹、句法樹
  R.tree = async (p) => {
    const sv = el('svg', {}); const LR = p.dir === 'LR'; const tw = t => textW(String(t || ''), 20);
    const norm = (n, path) => { if (n == null) return null; if (typeof n !== 'object') n = { label: String(n) }; const o = { ...n, label: n.label != null ? String(n.label) : (n.id || ''), _k: n.id || path }; o.kids = (n.children || []).map((c, i) => c == null ? { _null: 1, _k: path + '.' + i, kids: [] } : norm(c, path + '.' + i)); return o; };
    const root = norm(p.root || (p.nodes && p.nodes[0]) || { label: '?' }, 'r'); if (!p.root) SB.issues.push({ kind: 'tree', panel: p.id, msg: 'tree 要給 root' });
    const all = []; (function walk(n, d) { n.d = d; all.push(n); n.kids.forEach(c => walk(c, d + 1)); })(root, 0);
    all.forEach(n => { const w = n._null ? 20 : tw(n.label); n.round = !n._null && [...n.label].length <= 3; n.w = n.round ? Math.max(48, w + 22) : w + 30; n.h = n.round ? n.w : 46; });
    /* 概念分類（動物→脊椎→魚）：同一種圓角框、每一大支一個顏色、彎的連線；數字或代號的樹（資料結構）維持圓圈 */
    const cpt = !all.some(n => n._null || n.path) /* 只加了 hl 不換樣式：以前一強調，膠囊就全變成方框和圓圈（r12） */ && all.filter(n => /[\u4e00-\u9fff]|[A-Za-z]{3}/.test(n.label)).length >= all.length * .7, TC = ['#2f6fd6', '#e0662b', '#2e9d55', '#8b4fc9', '#1aa3a3', '#c9941a', '#d1453b'];
    if (cpt) { root.kids.forEach((k, i) => (function w(n) { n.bc = TC[i % 7]; n.kids.forEach(w); })(k)); all.forEach(n => { n.round = false; n.w = Math.max(76, tw(n.label) * (n.d ? 1.04 : 1.2) + 40); n.h = n.d ? 48 : 56; }); }
    const deep = Math.max(...all.map(n => n.d)), gap = 26, dGap = LR ? (deep > 4 ? 44 : 70) : deep > 4 ? 32 : 64 /* 六七代的族譜：層距收小，字不用跟著縮 */; let next = 0; const sizeOf = n => LR ? n.h : n.w;
    /* edge：每一層排到哪裡。寬的節點底下只有一個窄的小孩（日耳曼語支→英文）時，以前只留小孩的寬，框會壓到隔壁那一枝 */ const edge = [], mv = (n, d) => { n.c += d; edge[n.d] = Math.max(edge[n.d] ?? -1e9, n.c + sizeOf(n) / 2); n.kids.forEach(k => mv(k, d)); }, clear = n => { const d = (edge[n.d] ?? -1e9) + gap - (n.c - sizeOf(n) / 2); mv(n, Math.max(0, d)); next = Math.max(next, next + Math.max(0, d)); };
    (function place(n) { if (!n.kids.length) { n.c = next + sizeOf(n) / 2; next += sizeOf(n) + gap; clear(n); return; } n.kids.forEach(place); const a = n.kids[0].c, b = n.kids[n.kids.length - 1].c; n.c = (a + b) / 2;
      if (n.kids.length === 1 && p.binary !== false && n.kids[0]._side) n.c = n.kids[0].c; clear(n); })(root);
    const depthPos = []; all.forEach(n => { depthPos[n.d] = Math.max(depthPos[n.d] || 0, LR ? n.w : n.h); }); const dp = [0]; for (let d = 1; d < depthPos.length; d++) dp[d] = dp[d - 1] + depthPos[d - 1] / 2 + depthPos[d] / 2 + dGap;
    all.forEach(n => { n.x = LR ? dp[n.d] : n.c; n.y = LR ? n.c : dp[n.d]; });
    const HL = { hot: ['#fde0cf', '#e0662b'], ok: ['#dff3e4', '#2e9d55'], dim: ['#f4f4f4', '#bbb'], key: ['#dce8fb', '#2f6fd6'] };
    all.forEach(n => n.kids.forEach(c => { if (c._null) return; const g = el('g', { 'data-k': 'te:' + n._k + '>' + c._k }, sv); const col = c.edgeColor ? (CN[c.edgeColor] || c.edgeColor) : (c.hl === 'dim' ? '#ccc' : '#555');
      const x1 = n.x + (LR ? n.w / 2 : 0), y1 = n.y + (LR ? 0 : n.h / 2), x2 = c.x - (LR ? c.w / 2 : 0), y2 = c.y - (LR ? 0 : c.h / 2);
      el('path', cpt ? { d: LR ? `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}` : `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`, stroke: c.edgeColor ? col : c.bc, 'stroke-width': n.d ? 1.5 : 1.8, 'stroke-linecap': 'round', opacity: .6, fill: 'none' } : { d: `M${x1},${y1} L${x2},${y2}`, stroke: col, 'stroke-width': c.path ? 3 : 1.7, fill: 'none' }, g);
      if (c.edge != null && c.edge !== '') { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const t = el('text', { x: mx + (LR ? 0 : (x2 < x1 ? -10 : 10)), y: my + (LR ? -8 : 6), 'text-anchor': LR ? 'middle' : (x2 < x1 ? 'end' : 'start'), 'font-size': 18, fill: '#a0441a', 'data-label': 1, 'data-ax': mx, 'data-ay': my }, g); t.textContent = c.edge; } }));
    all.forEach(n => { if (n._null) return; const [fill, stroke] = HL[n.hl] || ['#f6f8fd', '#b9cbea']; const g = el('g', { 'data-k': 'tn:' + n._k, opacity: n.hl === 'dim' ? .5 : 1 }, sv);
      if (cpt) el('rect', { x: n.x - n.w / 2, y: n.y - n.h / 2, width: n.w, height: n.h, rx: n.h / 2, ...(HL[n.hl] && n.hl !== 'dim' ? { fill, stroke, 'stroke-width': 2.6 } : { fill: n.d ? n.bc : '#e0662b', 'fill-opacity': n.d === 0 ? .1 : n.d === 1 ? .07 : .03, stroke: n.d ? n.bc : '#e0662b', 'stroke-opacity': n.d === 0 ? 1 : n.d === 1 ? .7 : .45, 'stroke-width': n.d === 0 ? 1.9 : 1.4 }) }, g); else if (n.round) el('circle', { cx: n.x, cy: n.y, r: n.w / 2, fill, stroke, 'stroke-width': n.hl && n.hl !== 'dim' ? 2.2 : 1.5 }, g); else el('rect', { x: n.x - n.w / 2, y: n.y - n.h / 2, width: n.w, height: n.h, rx: 10, fill, stroke, 'stroke-width': n.hl && n.hl !== 'dim' ? 2.2 : 1.5 }, g);
      const t = el('text', { x: n.x, y: n.y + 7, 'text-anchor': 'middle', 'font-size': cpt && !n.d ? 23 : 20, fill: INK, 'font-weight': cpt ? (n.d === 0 || n.hl === 'hot' ? 700 : n.d === 1 ? 600 : 500) : n.hl === 'hot' ? 700 : 400 }, g); t.textContent = n.label;
      if (n.note && LR && !n.kids.length) { const t2 = el('text', { x: n.x + n.w / 2 + 12, y: n.y + 6, 'text-anchor': 'start', 'font-size': 17, fill: '#555' }, g); t2.textContent = n.note; } /* 橫的樹：最後一層的小字接在右邊，不要跑到樹枝上 */
      else if (n.note) { const t2 = el('text', { x: n.x, y: n.y + (LR ? n.h / 2 + 20 : n.h / 2 + 22), 'text-anchor': 'middle', 'font-size': 16, fill: '#666', 'data-label': 1, 'data-ax': n.x, 'data-ay': n.y + n.h / 2 }, g); t2.textContent = n.note; } });
    sv.setAttribute('data-placelabels', '1'); return sv; };
  R.svg = async (p) => {   // 逃生口：模型自己畫的示意圖（引擎仍負責貼合邊界、字不疊、排版）
    if (p.src == null) { const s9 = [p.svg, p.code, p.body, p.content, p.markup, p.html].find(v => typeof v === 'string' && /</.test(v)); if (s9) p = { ...p, src: s9 }; } if (p.src == null || !String(p.src).trim()) throw new Error('svg 沒有內容');   /* 沒給圖：以前畫出一個寫著 undefined 的空框 */
    const d = document.createElement('div'); d.appendChild(safeSvg(String(p.src).replace(/^\s*<\?xml[^>]*>/i, '').replace(/^\s*<svg\b[^>]*>|<\/svg>\s*$/gi, ''), true));
    const s = d.querySelector('svg'); { const V = (Array.isArray(p.viewBox) ? p.viewBox : String(p.viewBox || p.viewbox || '').trim().split(/[\s,]+/)).map(Number); if (V.length === 4 && V.every(isFinite) && V[2] > 20 && V[3] > 20) { const f = el('rect', { x: V[0], y: V[1], width: V[2], height: V[3], fill: '#fff', 'fill-opacity': .001, 'data-noink': 1 }); s.insertBefore(f, s.firstChild); } }   /* 寫了 viewBox：畫布固定，之後加東西框不會跳 */ s.querySelectorAll('svg svg').forEach(x => { while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x); x.remove(); });
    /* set：下一格只改幾個有 id 的東西，不用整張重寫（{"id":{"fill":"red","x":40,"text":"新字"}}，null＝拿掉那個東西） */
    if (p.set && typeof p.set === 'object') Object.entries(p.set).forEach(([id, a]) => { const e = s.querySelector('#' + CSS.escape(id)); if (!e) { SB.issues.push({ kind: 'svg', panel: p.id, msg: 'set 找不到 id：' + id }); return; } if (a === null) { e.remove(); return; } if (!a || typeof a !== 'object') return; Object.entries(a).forEach(([k, v]) => { if (k === 'text') e.textContent = String(v); else if (/^on|href|^(id|style|src)$/i.test(k)) return; else if (v === null) e.removeAttribute(k); else if (!/url\(|javascript/i.test(String(v)) && /^[a-zA-Z][\w-]*$/.test(k)) e.setAttribute(k, String(v)); }); });
    s.querySelectorAll('[id]').forEach(e => e.setAttribute('data-k', 'id:' + e.id)); s.querySelectorAll('text').forEach(t => { t.setAttribute('data-label', 1); t.setAttribute('data-model', 1); t.setAttribute('data-noln', 1); if (!t.getAttribute('font-size') && !t.style.fontSize) t.setAttribute('font-size', 18); const fz = parseFloat(t.getAttribute('font-size') || t.style.fontSize); if (fz && fz < 16) { t.setAttribute('font-size', 16); t.style.fontSize = ''; } });   /* 模型的小字統一拉到 16：不然整張圖要推近、裁掉邊 */ s.querySelectorAll('[font-size]').forEach(e => { const fz = parseFloat(e.getAttribute('font-size')); if (fz && fz < 16) e.setAttribute('font-size', 16); });
    // 模型用了 marker-end="url(#a)" 卻沒定義 marker：引擎補一個同名箭頭頭（顏色跟線一樣）
    let defs = s.querySelector('defs'); s.querySelectorAll('[marker-end],[marker-start],[marker-mid]').forEach(e => ['marker-end', 'marker-start', 'marker-mid'].forEach(a => { const v = e.getAttribute(a); const m = v && v.match(/url\(#([^)]+)\)/); if (!m || s.querySelector('#' + CSS.escape(m[1]))) return;
      const col = e.getAttribute('stroke') || '#333'; if (!defs) { defs = el('defs', {}, s); s.insertBefore(defs, s.firstChild); } const mk = el('marker', { id: m[1], viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse', markerUnits: 'strokeWidth' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, mk); }));
    s.setAttribute('data-placelabels', '1'); return s;
  };

  /* ---------- 渲染一個面板：繪圖 → 貼合邊界 → 標籤避讓 → 量字級 ---------- */
  /* 畫過的面板記起來（內容一樣就直接沿用）：邊寫邊播時每多一格就會 extend 一次、整段重載，
     以前每次都把前面所有面板重畫一遍（電路排版、流程圖、重疊修正），一次 1 秒以上卡住整個 App（12/19 量：降速 4 倍時每次 1.1–1.4 秒）。 */
  const RC = new Map();
  async function renderPanel(p) {
    if (p.kind === 'kin') return renderPanel0(p);
    let key; try { key = JSON.stringify(p); } catch (e) { return renderPanel0(p); }
    const hit = RC.get(key); if (hit) { RC.delete(key); RC.set(key, hit); hit.iss.forEach(x => SB.issues.push(x)); return { ...hit.res }; }
    const n0 = SB.issues.length, a0 = SB._awf; SB._awf = p._aw || 0; SB._awq = 0; let res; try { res = await renderPanel0(p); res.awk = !!SB._awq; } finally { SB._awf = a0; } const iss = SB.issues.slice(n0);
    if (!iss.some(x => x.kind === 'render')) { RC.set(key, { res, iss }); while (RC.size > 80) RC.delete(RC.keys().next().value); }
    return { ...res };
  }
  /* 把一塊面板裡「要給學生看的內容」全部收出來（不管老師用什麼欄位名稱）；有標籤又有數值的合成「標籤：數值」 */
  const GSKIP = /^(kind|id|as|color|c|style|layout|icon|k|hl|dir|lang|cap|answer|ans|show|type|mode|op|algo|algorithm|shape|body|focus|size|w|h|at|x|y|r|from|to|state|ok|trace|grid|curves|fns|f|expr|src)$/;
  const kv = p => Object.keys(p).filter(k => !/^(_.*|kind|id|as|w|h|at|span|hl|color|style)$/.test(k) && /^[-\d.]+\s?[^\s]{0,8}$/.test(String(p[k]))).slice(0, 5).map(k => k.replace(/_/g, ' ') + ' = ' + p[k]);   /* 只有數字、畫不出圖時，至少把題目的數字寫出來 */
  function gist(p) { const L = [], seen = new Set(); const put = s => { s = String(s).trim(); if (s && s.length <= 90 && L.length < 8 && !seen.has(s) && !/^[\s\d.,:;#()[\]{}|\\/<>=+*^_-]*$/.test(s) && !/^#?[0-9a-f]{6}$/i.test(s)) { seen.add(s); L.push(s); } };
    const go = (v, d) => { if (v == null || d > 4 || typeof v === 'boolean') return; if (typeof v !== 'object') { put(v); return; } if (Array.isArray(v)) { if (v.length > 1 && v.length <= 6 && v.every(x => typeof x === 'string' || typeof x === 'number') && d > 1) { put(v.join('　')); return; } v.forEach(x => go(x, d + 1)); return; }
      const lb = v.label ?? v.name ?? v.title ?? v.term ?? v.t ?? v.k, vl = v.value ?? v.v ?? v.val ?? v.note ?? v.def ?? v.desc; if (lb != null && vl != null && typeof lb !== 'object' && typeof vl !== 'object') { put(lb + '：' + vl + (v.unit || (typeof vl === 'number' && p.unit) || '')); return; }
      for (const k of Object.keys(v)) if (!GSKIP.test(k)) go(v[k], d + 1); }; go(p, 0); return L; }
  const INKED = 'path,rect,circle,ellipse,line,polyline,polygon,image,img,canvas,use';
  /* 數字寫成字串（"3"、"−3"、全形 "３"）：有的元件拿去相加變成接字串、或讀成 0（12/22 夜，擺、拋體、曲線下面積都中）→ 進元件前一律換成真的數字。
     文字類元件和標籤不動（表格的 "3.0" 要照原樣） */
  const NTXT = /^(text|list|bullets|note|steps|table|card|compare|cells|array|matrix|derive|formula|tex|stat|stats|fraction|graph|flowchart|mermaid|code|check|checklist|timeline|quad|cycle|chat|sentence|venn|tree|scene|music|svg|kin|circuit|lab|keys|qa)$/, NKEY = /^(wave|label|title|name|term|t|text|note|cap|src|f|fn|expr|fns|functions|unit|id|k|kind|def|color|c|style|type|mode|items|rows|head|cells|words|labels|ticks|src|on|on2|under|lower|of|formula|smiles|sym|el|element|from|to|bits|bin|code|key|message|value2)$/, NARR = /^(x|y|z|xr|yr|xlim|ylim|xrange|yrange|domain|range|at|a|b|u|v|vec|center)$/, NRE = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i;
  /* 位元、編號不是數量：「0011」轉成數字會變 11，時序圖前面的 0 全不見，波形整條畫錯（12/23 監督抓到）。
     0 開頭的整數（0011、007）一律保留原字；數位邏輯類的圖，只有 0 和 1 的字串（101、1100）也保留；
     波形 wave 一律保留：「0101.010」被當成小數，開頭的 0 不見、整條錯一格（12/28） */
  let BITK = false; const BITR = /timing|wave|logic|gate|^bin|binary|twos|ones_c|complement|kmap|karnaugh|truth|shift|register|fsm|state|automat|dfa|nfa|moore|mealy|encod|decod|huffman|crc|parity|hamming|checksum|gray|hex|convers|base_|adder|subtract|flip|latch|counter|mux|bit|ieee|float|uart|spi|i2c|serial|xor|bcd/i, keep0 = v => /^\s*0\d+\s*$/.test(v) || (BITK && /^\s*[01]{2,}\s*$/.test(v));
  const nstr = v => { if (typeof v !== 'string' || v.length > 24 || keep0(v)) return v; const t = v.replace(/[０-９．＋－]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/−/g, '-'); return NRE.test(t) ? +t : v; };
  /* 全形數字（「５」「３．５」「２０％」）：所有元件、所有文字一律先轉半形；以前 67 種元件會把它當成 0 或漏掉 */
  const half = s => /[０-９]/.test(s) ? s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/(\d)．(?=\d)/g, '$1.').replace(/(\d)％/g, '$1%').replace(/[－＋](?=\d)/g, c => c === '－' ? '-' : '+').replace(/(\d)：(?=\d)/g, '$1:') : s;
  const halfAll = o => typeof o === 'string' ? half(o) : Array.isArray(o) ? o.map(halfAll) : o && typeof o === 'object' && Object.getPrototypeOf(o) === Object.prototype ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'id' ? v : halfAll(v)])) : o;
  const about = (k, v) => typeof v === 'string' && !/^(value|val|v|t|amount)$/.test(k) ? nstr(v.replace(/^\s*(大約|約為|約|≈|～|~)\s*(?=[-−+]?[\d.])/, '')) : nstr(v);
  const nkey = (k, v) => { const n = about(k, v); return typeof n === 'number' ? n : v; };
  function numIn(p) { if (!p || typeof p !== 'object' || NTXT.test(p.kind)) return p; BITK = BITR.test(p.kind || ''); const plot = /^(plot|tangent|integral|limit|numline|gauge)$/.test(p.kind);
    const go = (o, d) => { const q = { ...o }; for (const k of Object.keys(q)) { const v = q[k]; if (Array.isArray(v)) { if (NARR.test(k)) q[k] = v.map(x => nkey(k, x)); else if (d < 2 && v.length && typeof v[0] === 'object' && v[0] && !Array.isArray(v[0]) && k !== 'items') q[k] = v.map(x => x && typeof x === 'object' && !Array.isArray(x) ? go(x, d + 1) : x); }
        else if (typeof v === 'string') { if (!NKEY.test(k) || (plot && /^(from|to)$/.test(k))) q[k] = nkey(k, v); } } return q; };
    const deep = o => Array.isArray(o) ? (o.length > 1 && o.every(x => typeof nstr(x) === 'number') ? o.map(nstr) : o.map(deep)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /^(ang|angle|len|deg|dist|r|x|y|dx|dy)$/.test(k) ? nstr(v) : deep(v)])) : o;
    p = go(p, 0); return p.kind === 'geo' ? deep(p) : p; }
  /* 參數名字寫得不一樣（speed／v0、theta／angle、mass／m）：以前元件沒讀到就默默用預設數字，畫出來的不是老師出的題目。
     做法：元件的程式裡讀了哪些名字就是它認得的；老師給了它不認得的，換成它認得、又還沒給的同義名字。 */
  const SYN = ['work_function workFunction phi φ W 功函數', 'semi_major semiMajor semi_major_axis a 半長軸', 'rate_constant rateConstant k 速率常數', 'acid acid_conc Ca 酸濃度', 'base base_conc Cb 鹼濃度', 'primary N1 turns1 n1 一次側', 'secondary N2 turns2 n2 二次側', 'trials n times 次數', 'volume vol V Va v 體積', 'area A S 面積', 'field B E 場', 'distance L D screen 距離', 'displacement x A 位移', 'v v0 v1 speed velocity vel initial_velocity initialVelocity initial_speed 初速 速度 速率', 'angle ang theta θ deg degree degrees tilt incline slope launch_angle angle1 theta1 θ1 a1 角度 仰角 傾角 入射角', 'm mass m1 質量', 'M mass_big m2', 'h height H h0 y0 高度 高', 'L l length len rope 長度 繩長', 'r radius R rad 半徑', 'T temp temperature 溫度', 'T period 週期', 'f freq frequency f0 頻率', 'lambda wavelength λ wl 波長', 'n count N num number 個數 項數', 'mu μ friction muk mu_k mus coefficient coeff 摩擦係數', 'A amp amplitude 振幅', 'k spring_constant springConstant stiffness K 彈性係數', 'V voltage volt volts vs Vs U emf 電壓', 'I current i amps 電流', 'R resistance ohm ohms r 電阻', 'C capacitance cap_value 電容', 'L inductance 電感', 'P pressure p 壓力', 'P power 功率', 'd distance separation spacing gap_distance 距離 間距', 'q charge Q 電荷 電量', 'g gravity 重力加速度', 't time 時間', 'w width b base 寬 底', 'E energy 能量', 'do object_distance objectDistance dobj u p so 物距', 'f focal focal_length focalLength 焦距', 'F force 力', 'a acceleration acc accel 加速度', 'n1 index1 n_1', 'n2 index2 n_2', 'm1 mass1 m_1', 'm2 mass2 m_2', 'v1 u1 v_1 speed1', 'v2 u2 v_2 speed2', 'q1 charge1 q_1', 'q2 charge2 q_2', 'R1 r1 R_1', 'R2 r2 R_2', 'half halflife half_life halfLife t_half T_half t12 T12 半衰期', 'n0 N0 initial A0 初始量', 'rho density ρ 密度', 'B field magnetic_field magneticField 磁場', 'wn omega_n omegan ωn wn0 natural_frequency', 'zeta damping ζ xi damping_ratio 阻尼比', 'omega w ω angular_velocity angular_frequency 角速度 角頻率', 'mean mu μ average 平均 平均數', 'sd sigma σ std stdev stddev 標準差', 'p prob probability 機率', 'principal P 本金', 'years n t year 年數', 'rate r 利率', 'x0 point at a 切點', 'f fn expr function func equation formula y 函數', 'data values nums numbers list array 數據 資料', 'matrix A M mat 矩陣', 'angle theta θ theta0 θ0 A 擺角'].map(s => s.split(' '));
  const META = /^(eqs|formulas|equations|kind|id|as|title|name|label|cap|caption|note|unit|units|color|colors|style|w|h|at|span|size|hl|show|mode|type|dir|layout|dur|desc|description|text|k|_m|answer|animate|animated|grid|axis|legend|theme|lang|focus|width|height)$/;
  const pnames = (k, dep = 0) => RNM[k] || (RNM[k] = (() => { const o = new Set(RXN[k] || []); RNM[k] = o; if (RDL[k] && RDL[k] !== k) pnames(RDL[k], dep + 1).forEach(x => o.add(x)); (RSRC[k] || []).forEach(f => { const t = Function.prototype.toString.call(f); for (const m of t.matchAll(/\bp0?\s*\.\s*([A-Za-z_λμθφρσωζ]\w*)/g)) o.add(m[1]); for (const m of t.matchAll(/\bp0?\[['"]([^'"]+)['"]\]/g)) o.add(m[1]); for (const m of t.matchAll(/\{([^{}=]*)\}\s*=\s*p\b/g)) m[1].split(',').forEach(x => o.add(x.split(':')[0].trim())); if (dep < 4) for (const m of t.matchAll(/\bR\.([a-z]\w*)\s*\(/g)) if (m[1] !== k && RSRC[m[1]] && m[1] !== 'text') pnames(m[1], dep + 1).forEach(x => o.add(x)); }); return o; })());
  /* 元件有沒有把整包參數交給別的小函式去讀（那樣從程式看不出讀了哪些名字）*/
  const viaHelper = (k, d = 0) => (RSRC[k] || []).some(f => [...Function.prototype.toString.call(f).matchAll(/(^|[^.\w])([A-Za-z_]\w*)\(p[,)]/g)].some(m => !/^([fg]\d*|normP|fn|old|catch|if|String|stringify)$/.test(m[2]))) || !!(RDL[k] && RDL[k] !== k && d < 3 && viaHelper(RDL[k], d + 1));
  /* 從程式碼看不出來有讀到（p[k] 這種動態讀法看不出來，正反器給 D＝1011 曾被換成一行字）→ 拿掉那些參數再畫一次，圖一模一樣才算真的沒用到 */
  let UNUSED = null; const bare = n => String(n && n.outerHTML || '').replace(/(id|url|clip|href)[\w="#(:-]*/g, '').replace(/#?[a-z]{2,4}[a-z0-9]{4,8}(?=[")])/g, '');
  let LEFT = null;
  /* 從程式碼看不出有讀到的欄位：一個一個拿掉再畫，圖沒有變才算真的丟掉 */
  async function lost(p, q, left, f, U, node) { left = left.filter(k => !(k in NAMEK && typeof q[k] === 'string' && q[k].length <= 10));   /* 名字類的，後面會補寫在圖的上方 */ if (!left.length) return; const B = bare(node), without = async ks => { const z = { ...q }; ks.forEach(k => delete z[k]); const n = SB.dropped.length, m = SB.issues.length; try { return bare(await f(U(z))) === B; } catch (e) { return false; } finally { SB.dropped.length = Math.min(SB.dropped.length, n); SB.issues.length = Math.min(SB.issues.length, m); } };
    if (left.length === 1 || await without(left)) { if (left.length > 1 || await without(left)) left.forEach(k => SB.drop(p, k)); return; } for (const k of left) if (await without([k])) SB.drop(p, k); }
  async function drawP(p) { UNUSED = null; LEFT = null; const q = synP(p), un = UNUSED, left = LEFT, f = R[p.kind] || R.text, U = v => (SB._units ? SB._units(v) : v); UNUSED = null; const node = await f(U(q)); if (!node) throw new Error(p.kind + ' 沒有畫出東西');   /* 元件回傳空的：走「改寫成文字」那條，不能讓整格停住 */ if (left) await lost(p, q, left, f, U, node); if (!un) return node; const q0 = { ...q }; un.keys.forEach(k => delete q0[k]); let n0 = null; try { n0 = await f(U(q0)); } catch (e) { return node; } if (bare(node) !== bare(n0)) return node;
    /* 老師給的數字剛好和範例一樣（12 V、1 kΩ、2 kΩ）時，拿掉也會一模一樣：再換一組數字畫，圖有跟著變就是有用到 */
    const bump = v => (typeof v === 'number' ? (v || 1) * 1.7 : Array.isArray(v) ? v.map(bump) : typeof v === 'string' ? v.replace(/[\d.]+/, x => String(+((+x || 1) * 1.7).toFixed(4))) : v), q1 = { ...q }; un.keys.forEach(k => { q1[k] = bump(q[k]); }); let n1 = null; try { n1 = await f(U(q1)); } catch (e) { return node; } if (n1 && bare(n1) !== bare(node)) return node; throw un; }
  /* 老師給了、圖沒畫出來的欄位記在 SB.dropped＝[{kind, field, panel, text?}]，外面讀了可以退回重畫；讀的人自己清空。改了名字接上的（別名）不算（12/25：path 被默默丟掉，老師講的方格不在畫面上） */
  SB.drop = (p, field, text) => { const q = { kind: p.kind, field, panel: p.id, ...(text ? { text } : {}) }; if (!SB.dropped.some(o => o.kind === q.kind && o.field === field && o.panel === q.panel)) SB.dropped.push(q); };
  SB.pnames = pnames;
  function synP(p) { if (!p || !R[p.kind] || /^(kin|svg|text|code|tex|music|scene|lab|table|card)$/.test(p.kind)) return p; const N = pnames(p.kind); if (!N.size) return p; const un = Object.keys(p).filter(k => p[k] != null && !N.has(k) && !META.test(k)); if (!un.length) return p;
    const q = { ...p }, left = [], nz = x => x.replace(/[_\s]/g, '').toLowerCase(), free = z => q[z] == null && N.has(z); for (const k of un) { const c = (k.length > 1 && [...N].find(z => z.length > 1 && z !== k && free(z) && nz(z) === nz(k))) || SYN.filter(g => g.includes(k)).flat().find(z => z !== k && free(z)); if (c) { q[c] = p[k]; SB.issues.push({ kind: 'alias', panel: p.id, msg: p.kind + '.' + k + ' → ' + c }); } else if (k[0] !== '_') left.push(k); }
    if (left.length) LEFT = left; if (left.length) SB.issues.push({ kind: 'unused', panel: p.id, msg: p.kind + ' 沒用到 ' + left.join('、') });
    /* 給的數字一個都沒讀到：畫出來只會是預設範例，寧可把老師的數字寫出來 */
    const given = Object.keys(p).filter(k => p[k] != null && !META.test(k) && k[0] !== '_'), nv = v => typeof v === 'number' || Array.isArray(v) && v.length > 0 && v.every(x => typeof x === 'number') || typeof v === 'string' && /^\s*[-+−]?[\d.]+\s*[a-zA-ZΩμ°%]{0,3}\s*$/.test(v);
    if (given.length && given.every(k => left.includes(k)) && left.every(k => nv(p[k])) && !viaHelper(p.kind)) { const e = new Error(p.kind + '：給的數字都沒用到'); e.words = left.map(k => k.replace(/_/g, ' ') + ' = ' + (Array.isArray(p[k]) ? p[k].slice(0, 8).join('、') : p[k])); e.keys = left; UNUSED = e; }
    return q; }
  /* 內容缺一塊或寫錯時的整理。原則：畫不對就改用文字說清楚，不要用 0 或預設值頂替（以前「甲：很多」會畫成 0 的長條、分母 0 會改成 1） */
  const LKEY = /^(items|steps|lines|points|curves|events|bullets|marks|segments|msgs|messages)$/;
  const HASN = v => typeof v === 'number' ? isFinite(v) : /\d|[πe∞√零]/.test(String(v ?? '')) || !!(v && window.__GEN && window.__GEN.num && window.__GEN.num(v));
  function tidy(p) {
    if (!p || typeof p !== 'object' || /^(kin|svg|code|tex|music)$/.test(p.kind)) return p;
    const blank = v => v == null || typeof v === 'string' && !v.trim() || typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length;
    for (const k of Object.keys(p)) if (LKEY.test(k) && Array.isArray(p[k]) && p[k].some(blank)) p = { ...p, [k]: p[k].filter(v => !blank(v)) };
    if (p.kind === 'table') { const cut = r => typeof r === 'string' ? (r.includes('|') ? r.trim().replace(/^\||\|$/g, '').split('|') : r.split(/\t|,|，/)).map(c => c.trim()) : r;
      let rows = typeof p.rows === 'string' ? p.rows.split(/\n|;|；/).filter(r => r.trim() && !/^[\s|:-]+$/.test(r)).map(cut) : Array.isArray(p.rows) && p.rows.length && p.rows.every(r => typeof r === 'string') && p.rows.some(r => /[|\t]/.test(r)) ? p.rows.filter(r => !/^[\s|:-]+$/.test(r)).map(cut) : p.rows, head = typeof p.head === 'string' ? cut(p.head) : p.head;
      if (rows !== p.rows || head !== p.head) p = { ...p, rows, ...(head ? { head } : {}) }; }
    if ((p.kind === 'bars' || p.kind === 'pie') && Array.isArray(p.items) && p.items.length) {
      const L = p.items.map(q => Array.isArray(q) ? [q[0], q[1]] : q && typeof q === 'object' ? [q.label ?? q.name ?? q.t ?? q.text ?? q.title, q.v ?? q.value ?? q.val ?? q.count ?? q.amount ?? q.percent ?? q.y ?? q.n] : [null, q]);
      const own = L.every(q => q[0] != null), miss = L.filter(q => !HASN(q[1]));
      if (own && !miss.length && p.items.some(Array.isArray)) p = { ...p, items: p.items.map(q => Array.isArray(q) && typeof q[1] === 'string' && !/^\s*[-−+]?[\d.,]+\s*%?\s*$/.test(q[1]) ? { label: String(q[0]), v: q[1], ...(q[2] != null ? { note: String(q[2]) } : {}) } : q) };   /* ['甲', '三成'] */
      if (own && miss.length && !p.items.some(q => q && typeof q === 'object' && !Array.isArray(q) && (q.vals || q.values || q.items || q.parts))) { SB.issues.push({ kind: 'novalue', panel: p.id, msg: p.kind + ' 有項目沒有數字：' + miss.map(q => q[0]).join('、') }); return { kind: 'table', id: p.id, at: p.at, cap: p.cap, title: p.title, head: ['項目', p.unit ? '數值（' + p.unit + '）' : '數值'], rows: L.map(q => [String(q[0]), q[1] == null || q[1] === '' ? '—' : String(q[1])]) }; }
      if (p.kind === 'pie' && own) { const V = L.map(q => parseFloat(String(q[1]).replace(/−/g, '-').replace(/[^\d.eE+-]/g, ''))); if (V.some(v => v < 0) || V.every(v => v === 0)) p = { ...p, kind: 'bars', style: null }; } }
    if (p.kind === 'graph' && typeof p.src === 'string') { const C = { '[': ']', '(': ')', '{': '}' }; const s2 = p.src.replace(/^(\s*(?:[^\n]*?(?:-->|---|==>|-\.->)\s*(?:\|[^|\n]*\|\s*)?)?[\w\u4e00-\u9fff]+)([[({])([^\][(){}"\n]*?)(?=\s*(?:-->|---|==>|-\.->|$))/gm, (m, a, o, t) => a + o + t.trimEnd() + C[o]); if (s2 !== p.src) p = { ...p, src: s2 }; }   /* 節點少一個右括號：以前整個節點的字不見 */
    return p; }
  /* 種類不認得、又一個字都沒寫的面板：以前整格不見，畫面全白。改放這一格正在講的重點（那句話的第一小句） */
  const sayKey = p => { const F = (SB._spec && SB._spec.frames || []).find(f => f && f.show && Object.entries(f.show).some(([k, v]) => k === p.id || v === p)), t = F && String(F.title || F.say || '').replace(/\$[^$]*\$/g, '').split(/[。！？!?；;\n]/)[0].trim(); if (!t) return ['']; const c = t.split(/[，,：:]/); let o = c[0]; for (let i = 1; i < c.length && (o + c[i]).length < 22; i++) o += '，' + c[i]; return [o.slice(0, 34)]; };
  /* 文字欄位寫成 true（老師以為是開關）：當作沒寫，用元件自己的字。不清掉的話圖上會印「true」，
     formula:true 還會被當成函數 f＝true，圓的面積畫成積分。立體圖的 formula:true 是真的開關，留著 */
  const FLAGTXT = ['title', 'note', 'label', 'unit', 'caption', 'formula', 'xlabel', 'ylabel', 'indicator'];
  const givenNums = p => { const o = new Set(), go = (v, k, d) => { if (d > 3 || /^(id|kind|w|h|at|dur|size|step|index)$/.test(k) || k[0] === '_') return; if (Array.isArray(v)) return v.forEach(x => go(x, k, d + 1)); if (v && typeof v === 'object') return Object.entries(v).forEach(([a, b]) => go(b, a, d + 1)); const m = typeof v === 'number' ? v : typeof v === 'string' && /^\s*[-+−]?\d[\d.]*\s*[a-zA-ZΩμ°%/²³]{0,5}\s*$/.test(v) ? parseFloat(v.replace(/−/g, '-')) : NaN; if (isFinite(m) && m) o.add(m); }; Object.entries(p).forEach(([k, v]) => go(v, k, 0)); return [...o]; };
  /* 專門用來放名字的欄位：圖上沒寫到的，補在圖的上方 */
  const NAMEK = { device: '', event: '', solute: '', planet: '', object: '', object_name: '', liquid: '', isotope: '', good: '', product: '', substance: '', material: '', trait: '', name1: '1：', name2: '2：' };
  const lostNames = (p, T, N) => { const L = Object.entries(NAMEK).map(([k, t]) => typeof p[k] === 'string' && /[\u4e00-\u9fffA-Za-z]/.test(p[k]) && !/^\s*[\d.]/.test(p[k]) && p[k].length <= 10 && !T.includes(N(p[k])) ? t + p[k].trim() : '').filter(Boolean); if (Array.isArray(p.names) && p.names.length < 4) p.names.forEach((s, i) => { if (typeof s === 'string' && s.length <= 10 && !T.includes(N(s))) L.push(`${i + 1}：${s}`); }); if (Array.isArray(p.series) && p.series.length === 1 && p.series[0] && typeof p.series[0].name === 'string' && !p.title && !T.includes(N(p.series[0].name))) L.push(p.series[0].name); return [...new Set(L)].join('　'); };
  const flagIn = p => { if (!p || typeof p !== 'object') return p; const bad = FLAGTXT.filter(t => p[t] === true && !(t === 'formula' && /^(solid|cube|rubik|blocks|fold|cylinder|cone|sphere|prism|pyramid|cuboid|frustum)$/.test(p.kind))); if (!bad.length) return p; const q = { ...p }; bad.forEach(t => delete q[t]); return q; };
  /* 進場節奏：各張圖自己排的時間差很多，有的 1.2 秒了畫面還是空的，老師已經在講圖上的東西。八成的東西要在 PACE 秒內開始出現；太慢的整段等比例加快（先後順序不變），一直循環的動作速度不變、只是早一點開始 */
  /* 字的東西（表格、步驟、名詞卡、對照）讀得比看圖快：整段 .6 秒內都要開始出現，不讓卡片空著等 */
  const PACE = 1.3, PACE_T = .6, BRISK = /^(table|compare|comparison|versus|vs|steps|process|procedure|flow|chain|card|definition|concept|term|keyword|text|list|bullets|points|check|conditions|checklist|stat|stats|code|matrix|tex|formula|math|equation|derive|timeline|events|callout|quote|note)$/, secs = v => { const m = /^\s*(\d*\.?\d+)\s*(ms|s)?\s*$/.exec(v || ''); return m ? +m[1] / (m[2] === 'ms' ? 1000 : 1) : NaN; };
  function pace(node, kind) {
    if (!node || !node.querySelectorAll) return; const A = [], D = [...node.querySelectorAll('[data-in]')].filter(e => !e.closest('[data-loop]'));
    node.querySelectorAll('animate,animateTransform,animateMotion,set').forEach(e => { if (e.closest('[data-loop]')) return; const b = secs(e.getAttribute('begin') || '0'); if (!isFinite(b)) return; const rc = e.getAttribute('repeatCount'); A.push({ e, b, d: secs(e.getAttribute('dur')), loop: rc && rc !== '1' }); });
    const B = [...A.filter(a => !a.loop).map(a => a.b), ...D.map(e => +e.getAttribute('data-in') || 0)].sort((x, y) => x - y); const bk = BRISK.test(kind), lim = bk ? PACE_T : PACE; if (B.length < (bk ? 2 : 4)) return; const late = B[Math.min(B.length - 1, Math.floor(B.length * .8))]; if (!(late > lim)) return; const f = Math.max(bk ? .2 : .45, lim / late);
    A.forEach(({ e, b, d, loop }) => { if (b) e.setAttribute('begin', (b * f).toFixed(3) + 's'); if (!loop && d > .2) e.setAttribute('dur', Math.max(.2, d * f).toFixed(3) + 's'); });
    D.forEach(e => { e.setAttribute('data-in', ((+e.getAttribute('data-in') || 0) * f).toFixed(3)); const d = +e.getAttribute('data-fd'); if (d > .25) e.setAttribute('data-fd', Math.max(.25, d * Math.sqrt(f)).toFixed(3)); }); }
  /* ---------- 底座先出現（12/28）----------
     根因：軸線、刻度、數字沒有名字，引擎分不出哪些是底座。(1) 有演出順序的圖，點照自己的時間表走，軸線卻跟其他沒標的東西排隊慢慢描，兩邊互不等待；
     (2) 同一張圖再加一個點時，點認得出是同一個就留著，軸線沒有名字，每換一格都重畫一次。
     做法：圖一畫好就從幾何認出底座，標 data-bs（a 軸線、g 格線、t 刻度、n 數字和軸名）、data-bf（在軸上的位置 0–1）、data-bk（換格認人用的名字）。
     所有圖共用，不必每種元件自己標；認不出軸線的圖（電路、流程圖、文字）完全照舊。 */
  const NOBASE = /circuit|ckt|schem|logic|gate|flip_?flop|latch|^(graph|flowchart|mermaid|fsm|tree|kin|scene|molecule|music|qa|ask|kmap|truth_?table|keys|chat|sentence|conditional|ice|lewis|twos|graphalgo)$|_sort$|queue|stack$|register/i;
  /* 12/29：geo（老師自己標點、自己畫線的圖）和 svg 以前整類跳過，所以直角坐標照「先點再連線」演：1234 先出來，軸線最後才畫。
     這兩種圖的線不一定是軸，認定要嚴：線上的數字照位置等距遞增，或帶箭頭、尾端寫著 x、y、實軸這類軸名，才算。三角形的底邊不會被當成軸 */
  const FREE = /^(geo|geometry|geometric|plane_geometry|figure2d|svg)$/, AXN = /^([xyztuv]|Re|Im|[^\s\d]{0,6}軸|數線)$/i, numT = t => /^[-−+]?\d[\d.,]*$/.test(t) ? +t.replace('−', '-').replace(/,/g, '') : NaN;
  function markBase(node, kind) { const free = FREE.test(kind), has = (e, k) => { const v = e.getAttribute(k); return !!v && v !== 'none'; };
    if (!node || !node.querySelectorAll || BRISK.test(kind) || NOBASE.test(kind)) return; const roots = (node.tagName === 'svg' ? [node] : [...node.querySelectorAll('svg')]).filter(v => !v.closest('.katex')); let n9 = 0;
    for (const root of roots) { const off = new Map([[root, [0, 0]]]), offOf = g => { if (off.has(g)) return off.get(g); const t = g.getAttribute('transform'), m = t ? /^\s*translate\(\s*(-?[\d.]+)[ ,]*(-?[\d.]+)?\s*\)\s*$/.exec(t) : 0, q = g.parentNode ? offOf(g.parentNode) : null, o = !q || t && !m ? null : m ? [q[0] + +m[1], q[1] + +(m[2] || 0)] : q; off.set(g, o); return o; };
      const gray = c => { if (!c || c === 'none') return null; const v = c === 'currentColor' ? [60, 60, 60] : rgbOf(c); return v && Math.max(...v) - Math.min(...v) <= 60 ? Math.min(...v) : null; };
      const S = [], T = [], RC = [], CC = [];
      for (const e of root.querySelectorAll('line,path,text,rect,circle')) { if (e.closest('defs,marker,clipPath,mask,[data-loop],[data-late],[data-own]') || (free ? e.parentNode : e).closest('[data-in]')) continue; const o = offOf(e); if (!o) continue;
        if (e.tagName === 'text') { const x = parseFloat(e.getAttribute('x')) || 0, y = parseFloat(e.getAttribute('y')) || 0, t = e.textContent.trim(); if (t && t.length <= 14) T.push({ e, x: x + o[0], y: y + o[1], t, an: e.getAttribute('text-anchor'), c: gray(e.getAttribute('fill') || 'currentColor') }); continue; }
        const c = gray(e.getAttribute('stroke')), f = e.getAttribute('fill'); if (e.tagName === 'circle') { CC.push({ e, c, x: (+e.getAttribute('cx') || 0) + o[0], y: (+e.getAttribute('cy') || 0) + o[1], r: +e.getAttribute('r') || 0, f }); continue; } if (e.tagName === 'rect') { const x = (+e.getAttribute('x') || 0) + o[0], y = (+e.getAttribute('y') || 0) + o[1], w = +e.getAttribute('width') || 0, h = +e.getAttribute('height') || 0; if (c != null && w > 90 && h > 60) RC.push({ e, x, y, w, h }); continue; } if (c == null || e.tagName === 'path' && f && f !== 'none') continue; let seg = [];
        if (e.tagName === 'line') seg = [['x1', 'y1', 'x2', 'y2'].map(k => +e.getAttribute(k) || 0)];
        else { const d = e.getAttribute('d') || ''; if (d.length > 3000 || /[^MLHVhvl\d\s.,eE+-]/.test(d)) continue; let x = 0, y = 0, sub = 0; for (const m of d.matchAll(/([MLHVhvl])([^MLHVhvl]*)/g)) { const v = (m[2].match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number), k = m[1]; if (k === 'M') { x = v[0]; y = v[1]; sub = 0; for (let i = 2; i + 1 < v.length; i += 2) { seg.push([x, y, x = v[i], y = v[i + 1]]); sub++; } continue; }
            if (/[Ll]/.test(k)) for (let i = 0; i + 1 < v.length; i += 2) { const nx = k === 'l' ? x + v[i] : v[i], ny = k === 'l' ? y + v[i + 1] : v[i + 1]; seg.push([x, y, nx, ny]); x = nx; y = ny; sub++; } else { const nx = k === 'H' ? v[0] : k === 'h' ? x + v[0] : x, ny = k === 'V' ? v[0] : k === 'v' ? y + v[0] : y; seg.push([x, y, nx, ny]); x = nx; y = ny; sub++; }
            if (sub > 2) { seg = []; break; } } }
        if (!seg.length || seg.some(q => q.some(v => !isFinite(v)) || Math.abs(q[0] - q[2]) > .6 && Math.abs(q[1] - q[3]) > .6)) continue;
        S.push({ e, c, mk: has(e, 'marker-end') || has(e, 'marker-start'), dash: has(e, 'stroke-dasharray'), q: seg.map(q => { const h = Math.abs(q[1] - q[3]) <= .6; return { h, at: h ? q[1] + o[1] : q[0] + o[0], a: h ? Math.min(q[0], q[2]) + o[0] : Math.min(q[1], q[3]) + o[1], b: h ? Math.max(q[0], q[2]) + o[0] : Math.max(q[1], q[3]) + o[1] }; }) }); }
      const len = z => z.b - z.a; /* 極座標：同心圓就是格線 */ const cen = CC.filter(q => q.c != null && q.c >= 150 && (!q.f || q.f === 'none') && q.r > 14).filter((q, _, L) => L.filter(k => Math.hypot(k.x - q.x, k.y - q.y) < 1).length >= 2);
      if (!S.length) continue; const big = Math.max(...S.flatMap(s => s.q.map(len))), long = Math.max(80, big * .3), A = S.filter(s => !s.dash && s.c < 200 && s.q.length <= 4 && s.q.every(z => len(z) >= long)).flatMap(s => s.q.map(z => ({ ...z, s })));
      const row = z => z.h ? T.filter(t => t.c != null && t.y > z.at + 6 && t.y < z.at + 52 && t.x > z.a - 14 && t.x < z.b + 14) : T.filter(t => t.c != null && t.x < z.at + 2 && t.x > z.at - 64 && t.an !== 'start' && t.y > z.a - 6 && t.y < z.b + 16), tick = z => S.filter(s => s.q.every(k => k.h !== z.h && len(k) <= 26 && k.a <= z.at + 7 && k.b >= z.at - 7 && k.at >= z.a - 3 && k.at <= z.b + 3)), ntick = z => tick(z).reduce((n, s) => n + s.q.length, 0), line = (z, L) => { const by = {}; L.forEach(t => { const k = Math.round((z.h ? t.y : t.x) / 4); by[k] = (by[k] || 0) + 1; }); return Math.max(0, ...Object.values(by)); };
      const meet = (z, k) => z.h !== k.h && z.at >= k.a - 5 && z.at <= k.b + 5 && k.at >= z.a - 5 && k.at <= z.b + 5, GL = S.filter(s => s.c >= 190).flatMap(s => s.q).filter(z => len(z) >= 60), web = GL.filter(z => z.h).length >= 2 && GL.filter(z => !z.h).length >= 2;
      /* 方框圖（波德圖、方向場）：框裡有格線或框外有一排數字，四邊就是軸 */ RC.forEach(q => { const E4 = [[1, q.y + q.h, q.x, q.x + q.w], [0, q.x, q.y, q.y + q.h]].map(([h, at, a, b]) => ({ h: !!h, at, a, b, s: { e: q.e, box: 1 } })), n = GL.filter(z => z.h ? z.at > q.y - 2 && z.at < q.y + q.h + 2 && z.a >= q.x - 3 && z.b <= q.x + q.w + 3 : z.at > q.x - 2 && z.at < q.x + q.w + 2 && z.a >= q.y - 3 && z.b <= q.y + q.h + 3).length; if (n >= 3 && E4.some(z => line(z, row(z)) >= 2)) A.push(...E4); else if (A.filter(z => z.at > (z.h ? q.y : q.x) && z.at < (z.h ? q.y + q.h : q.x + q.w) && Math.abs(len(z) - (z.h ? q.w : q.h)) < 26).length >= 2) A.push(...E4); });
      /* 線上的數字和位置成正比（1、2、3 等距）才是刻度；邊長 3、4 不會 */
      const near = z => T.filter(t => !isNaN(numT(t.t)) && (z.h ? Math.abs(t.y - 6 - z.at) < 46 && t.x > z.a - 16 && t.x < z.b + 16 : Math.abs(t.x - z.at) < 46 && t.y - 6 > z.a - 16 && t.y - 6 < z.b + 16)), even = (z, L) => { const Q = L.map(t => [z.h ? t.x : -t.y, numT(t.t)]).sort((a, b) => a[0] - b[0]); if (Q.length < (z.s.mk ? 2 : 3)) return false; const n = Q.length - 1, k = (Q[n][1] - Q[0][1]) / (Q[n][0] - Q[0][0]); return k > 0 && isFinite(k) && Q.every(q => Math.abs(Q[0][1] + k * (q[0] - Q[0][0]) - q[1]) < .22 * (Q[n][1] - Q[0][1]) / n); }, named = z => T.some(t => AXN.test(t.t) && Math.hypot(t.x - (z.h ? z.b : z.at), t.y - 6 - (z.h ? z.at : z.a)) < 48), side = z => T.some(t => AXN.test(t.t) && (z.h ? Math.abs(t.y - 6 - z.at) < 40 && t.x > z.a && t.x < z.b + 48 : Math.abs(t.x - z.at) < 40 && t.y - 6 > z.a - 48 && t.y < z.b)), nums = z => { for (const L of [z.h ? near(z).filter(t => t.y > z.at + 4) : near(z).filter(t => t.x < z.at), near(z).filter(t => z.h ? t.y - 6 < z.at : t.x > z.at)]) if (even(z, L)) return L; return []; };
      const ax = free ? new Set(A.filter(z => nums(z).length || z.s.mk && named(z) && (/軸|數線/.test(T.map(t => t.t).join()) || A.some(k => k.s.mk && meet(z, k) && named(k))) || z.s.mk && side(z) && A.some(k => k.s.mk && meet(z, k) && side(k)) || /^seg:_[xy]a-/.test(z.s.e.getAttribute('data-k') || ''))) : new Set(A.filter(z => z.s.box || nums(z).length > 2 || line(z, row(z)) >= 2 || ntick(z) >= 3)); if (!free) A.forEach(z => { if (A.some(k => meet(z, k) && (ax.has(k) || z.s.mk && k.s.mk || web)) || z.h && z.s.mk && S.some(s => !s.dash && s.c < 200 && s.q.length === 1 && !s.q[0].h && len(s.q[0]) >= 60 && Math.abs(s.q[0].at - z.a) < 5 && meet(z, s.q[0])) || [...ax].some(k => k !== z && k.h === z.h && !k.s.box && Math.abs(k.a - z.a) < 3 && Math.abs(k.b - z.b) < 3)) z.on = 1; }); A.forEach(z => { if (z.on) ax.add(z); });
      /* 上下疊的小圖：縱軸短，只要接在橫軸的一端就算 */ if (!free) S.forEach(s => { if (!s.dash && s.c < 200 && s.q.length <= 2) s.q.forEach(z => { if (len(z) >= 30 && len(z) < long && [...ax].some(k => meet(z, k) && (Math.abs(z.at - k.a) < 4 || Math.abs(k.at - z.b) < 4 && Math.abs(z.at - k.b) < 4))) ax.add({ ...z, s }); }); });
      const own = root.querySelector('[data-k="axes"],[data-k="grid"]'); if (!ax.size && (free || !own && !cen.length)) continue; const seen = new Set(), put = (e, r, f, k) => { if (seen.has(e)) return; seen.add(e); n9++; if (free) ['data-in', 'data-fx', 'data-fd'].forEach(a => e.removeAttribute(a)); /* 底座不跟著點和線的演出順序走 */ e.setAttribute('data-bs', r); e.setAttribute('data-bf', Math.max(0, Math.min(1, f || 0)).toFixed(2)); let b = r + ':' + k, i = 1; while (seen.has(b)) b = r + ':' + k + '#' + ++i; seen.add(b); if (!e.closest('[data-k]')) e.setAttribute('data-bk', b); };
      [...ax].forEach((z, i) => put(z.s.e, 'a', 0, (z.h ? 'h' : 'v') + i)); [...ax].forEach(z => { const d = z.h ? 'h' : 'v', f = v => z.h ? (v - z.a) / len(z) : (z.b - v) / len(z), R = free ? [...new Set([...nums(z), ...T.filter(t => /^pl:_[xyo]/.test(t.e.getAttribute('data-k') || '') && near(z).includes(t) || AXN.test(t.t) && Math.hypot(t.x - (z.h ? z.b : z.at), t.y - 6 - (z.h ? z.at : z.a)) < 48)])] : row(z).filter(t => { const g = t.e.closest('[data-k]'); return !g || g === t.e && !/^(pt|nm|vec|cap|nt|note)/.test(g.dataset.k) || /(^|:)(ax|axis|axes|gr|grid)$/.test(g.dataset.k); }), pos = t => z.h ? t.x : t.y - 6;
        tick(z).forEach(s => { const k = s.q[0], t = s.q.length === 1 && R.find(t => Math.abs(pos(t) - k.at) < 5); put(s.e, 't', f(k.at), d + (t ? t.t : '')); }); if (R.length) R.filter(t => free || line(z, R) >= 2 || ntick(z) >= 3 || /^[-−]?[\d.]+$/.test(t.t)).forEach(t => put(t.e, 'n', f(pos(t)), d + t.t));
        /* 軸的名字：貼在軸的尾端 */ T.forEach(t => { if (t.c == null || t.e.closest('[data-k]')) return; const [x, y] = z.h ? [z.b, z.at] : [z.at, z.a]; if (z.s.mk && Math.hypot(t.x - x, t.y - y) < 62) put(t.e, 'n', 1, d + t.t); }); });
      const G = free ? [] : S.filter(s => !seen.has(s.e) && s.c >= 190 && s.q.every(z => len(z) >= long * .8)); G.forEach((s, i) => { if (s.q.length > 2 || G.filter(k => k.q[0].h === s.q[0].h && Math.abs(len(k.q[0]) - len(s.q[0])) < 3).length >= 3) put(s.e, 'g', 0, (s.q[0].h ? 'h' : 'v') + Math.round(s.q[0].at)); });
      /* 只有格線、沒畫縱軸的圖（折線圖）：格線頭上的數字也是底座 */ if (!free) { const gz = S.filter(s => seen.has(s.e) && /[ag]/.test(s.e.getAttribute('data-bs'))).flatMap(s => s.q), hit = T.filter(t => t.c != null && !seen.has(t.e) && /^[-−+]?[\d.,]+\s*\S{0,4}$/.test(t.t) && (t.e.parentNode === root || !t.e.parentNode.closest('[data-k]') || /(^|:)(ax|axis|axes|gr|grid)$/.test(t.e.parentNode.closest('[data-k]').dataset.k)) && gz.some(z => z.h ? Math.abs(t.y - 6 - z.at) < 7 && t.x <= z.a + 4 && t.x > z.a - 60 : Math.abs(t.x - z.at) < 6 && t.y > z.b && t.y < z.b + 40)); if (hit.length >= 2) hit.forEach(t => put(t.e, 'n', .5, 'g' + t.t)); }
      if (cen.length && !free) { cen.forEach((q, i) => put(q.e, 'g', 0, 'c' + i)); const c0 = cen[0]; root.querySelectorAll('line').forEach(e => { if (seen.has(e) || (gray(e.getAttribute('stroke')) ?? 0) < 150) return; const o = offOf(e); if (o && [['x1', 'y1'], ['x2', 'y2']].some(([a, b]) => Math.hypot(+e.getAttribute(a) + o[0] - c0.x, +e.getAttribute(b) + o[1] - c0.y) < 2)) put(e, 'g', 0, 'r'); }); const rm = Math.max(...cen.map(q => q.r)); T.forEach(t => { if (t.c != null && t.t.length <= 6 && !t.e.closest('[data-k]') && Math.hypot(t.x - c0.x, t.y - c0.y) < rm + 44) put(t.e, 'n', .5, 'p' + t.t); }); }
      /* 沒取名字的資料點：照順序認人，換格時滑過去，不要整批消失再出現 */ CC.forEach(q => { if (q.r <= 12 && !seen.has(q.e) && !q.e.closest('[data-k]')) { let i = 0, k; do k = `u:${q.r}${q.f || ''}#${i++}`; while (seen.has(k)); seen.add(k); q.e.setAttribute('data-bk', k); } });
      root.querySelectorAll('[data-k="axes"] text,[data-k="axes"] line,[data-k="axes"] path').forEach(e => { if (!seen.has(e)) put(e, e.tagName === 'text' ? 'n' : ax.size ? 't' : 'g', .5, ''); });
      /* 用 SMIL 自己排時間的圖：底座之外的進場，整段往後推到底座之後（先後不變） */
      const sm = [...root.querySelectorAll('animate,animateTransform,animateMotion,set')].filter(a => !a.closest('[data-loop]')).map(a => [a, secs(a.getAttribute('begin') || '0'), a.getAttribute('repeatCount')]).filter(([, b]) => isFinite(b)), sees = ([a, , c]) => (!c || c === '1') && /^(opacity|stroke-dashoffset|r|width|height)$/.test(a.getAttribute('attributeName')), onBase = ([a]) => a.closest('[data-bs]') || a.parentNode !== root && a.parentNode.querySelector && a.parentNode.querySelector('[data-bs]');   /* 軸線那一組自己的淡入不推，不然連底座都晚了 */
      const E = sm.filter(q => !onBase(q)), en = E.filter(sees), be = sm.filter(q => onBase(q) && sees(q)), at0 = new Map([...root.querySelectorAll('[data-bs]')].map(e => { const L = be.filter(([a]) => a.parentNode === e || a.parentNode.contains(e)).map(q => q[1]); return [e, L.length ? Math.max(...L) : 0]; })), b0 = Math.min(1e9, ...at0.values()); at0.forEach((t, e) => { if (t >= .6) e.removeAttribute('data-bs'); }); /* 後面才輪到的一塊（先寫式子、再畫圖）不算底座：前面的不必等它 */ if (b0 < .6 && en.length) { const d = b0 + BASE_T - Math.min(...en.map(q => q[1])); if (d > 0) E.forEach(([a, b, c]) => { if (!c || c === '1' || b > 0) a.setAttribute('begin', (b + d).toFixed(3) + 's'); }); } }
    return n9; }
  const LINE_T = .24, BASE_T = .46;   /* 軸線 0～.24 秒畫完 → 刻度、數字 .24～.46 → 點和曲線。12/28 的版本數字在 .06 秒就開始淡入，和線同時跑，看起來還是數字先到（12/29 Richard：一定要先有線） */
  async function renderPanel0(p) {
    p = flagIn(p);
    if (p && p.kind !== 'kin' && p.kind !== 'svg') p = halfAll(p);
    p = tidy(p);
    if (!p || !/^sig(nificant)?_?(fig|digit)/.test(p.kind)) p = numIn(p);   /* 有效數字題的 0.00420：轉成數字會掉尾巴的 0，答案就錯了 */
    if (SB.mtIn) p = SB.mtIn(p);   /* 文字裡的 $…$ 數學式：所有元件共用入口處理（mixa/mathtext.js），不必每個元件各自認 LaTeX */
    /* 流程圖忘了寫第一行 graph LR：以前整段原始碼（A[下雨] -->）直接露在畫面上 */
    if (typeof p.src === 'string' && /-->|==>|-\.->/.test(p.src) && !/^\s*(```\w*\s*)?(%%.*\n\s*)?(graph|flowchart|stateDiagram|sequenceDiagram|classDiagram|erDiagram|gantt|pie|mindmap|timeline|journey|gitGraph|quadrantChart|requirementDiagram)\b/i.test(p.src) && (/^(flow|flowchart|graph|mermaid|diagram|process|chain)$/i.test(p.kind) || /\w\s*[\[({][^\])}]+[\])}]/.test(p.src)) && !/^(tex|formula|code|derive|matrix)$/.test(p.kind)) { const s = p.src.replace(/^\s*```\w*\s*|\s*```\s*$/g, ''); p = { ...p, kind: 'graph', src: (s.match(/-->|==>|-\.->/g).length > 5 ? 'graph TD\n' : 'graph LR\n') + s }; }
    if (!R[p.kind] && SB.guessKind) p = SB.guessKind(p) || p;   /* 種類名沒看過：先從名字和欄位猜最接近的元件，猜不到才改成文字 */
    const known = !!R[p.kind]; if (!known) { SB.issues.push({ kind: 'unknown-kind', panel: p.id, msg: '不認得的面板種類 ' + p.kind });
      /* 不認得的種類（例如 callout、quote）：把裡面寫的字整理成名詞卡或文字，絕不把「畫不出來」秀給學生看 */
      if (p.body == null && p.def == null && p.sub == null && typeof p.text === 'string' && typeof (p.title ?? p.term ?? p.name) === 'string') p = { ...p, body: p.text };   /* 標題和內文都有（案例、提示）：以前只留下標題 */
      const S = v => (v == null || typeof v === 'boolean' ? [] : Array.isArray(v) ? v.flatMap(S) : typeof v === 'object' ? S(v.text ?? v.label ?? v.title ?? v.name ?? v.def) : [String(v)]), k0 = p.kind, head = S(p.term ?? p.title ?? p.text ?? p.quote ?? p.name ?? p.label ?? p.q)[0], sub = S(p.sub ?? p.def ?? p.note ?? p.body ?? p.desc ?? p.from ?? p.author ?? p.source), pts = S(p.items ?? p.points ?? p.lines ?? p.steps), src = S(p.src ?? p.want);
      if (head && (sub.length || pts.length) && R.card) p = { ...p, kind: 'card', term: head, def: sub.join('，'), points: pts, ...(/quote|poem|verse/.test(k0) ? { style: 'quote', def: '', from: sub[0] } : {}) };
      else { const L = [...src, ...(head ? [head] : []), ...sub, ...pts]; const fx = ['f', 'fn', 'expr', 'eq', 'equation', 'formula', 'tf', 'ode', 'src'].map(k => p[k]).find(v => typeof v === 'string' && v.trim() && /[=^+*/()\\]/.test(v)), fz = fx && ['f', 'g', 'h', 'F', 'G', 'H'].filter(k => typeof p[k] === 'string' && p[k].trim() && p[k].length < 60), G2 = L.length ? L : fz && fz.length > 1 ? fz.map(k => (/^\s*[a-zA-Z]\s*(\([^)]*\))?\s*=/.test(p[k]) ? '' : k + ' ＝ ') + p[k].replace(/\$/g, '')).map(s => /\\/.test(s) ? '$' + s.replace('＝', '=') + '$' : s) : fx ? [fx.includes('$') ? fx : /\\/.test(fx) ? '$' + fx + '$' : fx] : (g => { const k = kv(p); return k.length > g.length && Object.values(p).every(v => v == null || typeof v !== 'object') ? k : g; })(gist(p)); p = { ...p, kind: 'text', src: G2.length ? G2 : kv(p).length ? kv(p) : p.cap ? [p.cap] : sayKey(p) }; } }
    let node; try { node = await Promise.race([drawP(p), new Promise((_, no) => setTimeout(() => no(new Error('畫太久（超過 6 秒）')), 6000))]); }   /* 任何一塊畫不出來都不能卡住整段播放 */ catch (e) { SB.issues.push({ kind: 'render', panel: p.id, msg: String(e.message || e) }); console.warn('render', p.kind, e);
      /* 12/21：以前顯示「（畫不出來）」給學生看。改成把這塊要講的字（標題、名詞、標籤）整理成重點卡；連字都沒有才留空 */
      const words = []; const seen = new Set(); const pick = (v, d) => { if (words.length >= 5 || d > 3 || v == null) return; if (typeof v === 'string') { const t = v.trim(); if (t && t.length <= 60 && !/^[#\d.\s,:;=+\-*/^()[\]{}<>|\\]*$/.test(t) && !/^(flowchart|graph|stateDiagram|sequenceDiagram)/i.test(t) && !seen.has(t)) { seen.add(t); words.push(t); } return; } if (Array.isArray(v)) { v.forEach(x => pick(x, d + 1)); return; } if (typeof v === 'object') for (const k of ['title', 'term', 'label', 'name', 'def', 'text', 't', 'items', 'cols', 'steps', 'points', 'src', 'f', 'fn', 'expr']) if (k in v) pick(v[k], d + 1); };
      if (p.cap) seen.add(String(p.cap).trim()); pick(p, 0); if (e && e.words) words.splice(0, 9, ...e.words); if (!words.length) words.push(...kv(p));
      if (words.length) { try { node = await R.text({ src: words }); } catch (e2) { node = null; } }
      if (!node) { node = document.createElement('div'); node.className = 'err'; node.style.cssText = 'width:40px;height:20px'; } }
    /* 只叫了圖名、什麼資料都沒給，畫出來是空的：改畫課本上的標準例子並寫明（mixa/samples.js） */
    if (SB.sample && (!node || !node.querySelector || !node.querySelector(INKED))) { const q = SB.sample(p); if (q) try { const n = await drawP(q), svg = n && n.tagName && n.tagName.toLowerCase() === 'svg'; if (n && (String(n.textContent || '').trim() || n.querySelector(INKED))) { const b = document.createElement('div'), t = document.createElement('div'); if (svg) { node = n; p = { ...q, title: q.title ? q.title + '（例子）' : '示範用的例子' }; } else { t.textContent = '這是示範用的例子'; t.style.cssText = 'font-size:18px;line-height:1.4;margin-top:8px;color:#5d5d66;text-align:center'; b.style.cssText = 'display:inline-block'; b.append(n, t); node = b; p = q; } } } catch (e) { console.warn('sample', p.kind, e); } }
    /* 只是多寫了「哪一種、看哪裡」這類提示字（type:"jump"、highlight:"left"），圖本來就把每一種都畫出來：拿掉提示字照畫。以前有近千種圖名因此整格空白（12/25） */
    if (known && !/^(kin|svg|code|tex|formula|text|graph|music|scene|card)$/.test(p.kind) && (!node || !node.querySelector || !node.querySelector(INKED) && /^(資料不夠.*)?$/.test(String(node.textContent || '').trim()))) { const HINT = /^(type|variant|case|view|which|highlight|focus|show|stage|phase|step|scale|theme|animate|animation|size)$/, G = Object.keys(p).filter(k => !/^(_.*|kind|id|as|at|span|hl|color|style|title|name|label|cap|caption|note|mode)$/.test(k) && p[k] != null && typeof p[k] !== 'boolean'); if (G.length && G.every(k => HINT.test(k) && typeof p[k] !== 'object')) { const q = { ...p }; G.forEach(k => delete q[k]); return renderPanel0(q); } }
    /* 觀念圖（光纖、馬達、軟骨…）本來就不吃數字，老師多寫了 n1、n2 就整塊不見（12/23 掃到約 570 種名字）→ 拿掉數字畫觀念圖，題目給的數字寫在圖上方。圖上自己帶了例題數字的不行（會跟題目對不上），改成把題目的數字寫出來 */
    if (known && !/^(kin|svg|code|tex|formula|text|graph|music|scene|lab|card)$/.test(p.kind) && (!node || !node.querySelector || (!String(node.textContent || '').trim() && !node.querySelector(INKED)))) { const G = Object.keys(p).filter(k => !/^(_.*|kind|id|as|at|span|hl|color|style|title|name|label|cap|caption|note|mode)$/.test(k) && p[k] != null && typeof p[k] !== 'boolean'), plain = G.length && G.every(k => /^-?[\d.]+(e-?\d+)?\s?[^\s\d]{0,8}$/i.test(String(p[k])) && typeof p[k] !== 'object');
      if (plain) { const q = { ...p }; G.forEach(k => delete q[k]); let n = null; try { n = await drawP(q); } catch (e) { } const L = kv(p), t = n && String(n.textContent || '');
        if (n && n.tagName && n.tagName.toLowerCase() === 'svg' && (t.trim() || n.querySelector(INKED)) && !/[=＝≈]\s*[-−]?\d|\d\s*(m|s|V|A|N|J|W|Hz|Ω|kg|cm|mm|°|%)(?![a-z])/.test(t)) { node = n; const c = L.map(v => v.replace(/\s*=\s*/, '＝')); while (c.length > 1 && c.join('，').length > 20) c.pop(); if (c.length) p = { ...q, title: '題目給的：' + c.join('，') }; SB.dropped = SB.dropped.filter(o => !(o.panel === p.id && G.includes(o.field))); }
        else if (L.length) try { node = await R.text({ kind: 'text', id: p.id, src: L }); } catch (e) { } } }
    /* 認得的種類但欄位名稱對不上：以前是一張空白卡片（沒有報錯）→ 把內容收出來寫成文字 */
    if (node && p.kind !== 'kin' && node.querySelector && !String(node.textContent || '').trim() && !node.querySelector(INKED) && !/^(img|canvas|image)$/i.test(node.tagName)) { const L = gist(p); SB.issues.push({ kind: 'empty', panel: p.id, msg: p.kind + ' 畫出來是空的，改寫成文字' }); if (L.length) try { node = await R.text({ kind: 'text', id: p.id, src: L }); } catch (e) { } else { node = document.createElement('div'); node.className = 'err'; node.style.cssText = 'width:40px;height:20px'; } /* 連一個字都沒有：整塊拿掉，不留空框 */ }
    /* 內容對不上：老師寫的字一個都沒出現在圖上，代表這個元件沒讀到資料、畫的是預設範例（人物介紹畫成化學反應能量圖）→ 改用文字，錯的圖比沒有圖更糟 */
    /* 但是題目的數字都在圖上，就代表有讀到、畫的是這一題，只是名字沒寫上去 → 留著圖，把名字寫在圖的上方（以前「紅車撞藍車」整張圖被換成「紅車、藍車」兩行字） */
    const nums = known ? givenNums(p) : [], tx0 = nums.length ? String(node && node.textContent || '').replace(/−/g, '-') : '', hit = nums.filter(v => { const A = Math.abs(v), E = Math.floor(Math.log10(A)), M = +(A / 10 ** E).toPrecision(6), H = z => String(z).replace('.', '\\.'); return new RegExp('(^|[^\\d.])' + H(A) + '(?![\\d]|\\.\\d)').test(tx0) || ((E < -2 || E > 3) && new RegExp('(^|[^\\d.])' + H(M) + '\\s*(×|\\\\times)\\s*10').test(tx0)); /* 科學記號：2e-6 在圖上寫成 2 × 10⁻⁶ */ }), kept = nums.length > 0 && hit.length * 2 >= nums.length && (hit.length > 1 || Math.abs(hit[0]) > 9);
    if (known && !kept && node && node.querySelector && !/^(kin|svg|code|tex|formula|text|graph|music|scene|lab)$/.test(p.kind)) { const L = gist({ ...p, title: null, note: null, caption: null, ...(Array.isArray(p.places) ? { region: null, places: p.places.filter(q => !(q && (q.label === '' || q.label === false))) } : {}) /* 老師說不要印名字的地點，圖上本來就不會有字 */ }).filter(s => /[\u4e00-\u9fff]/.test(s)) /* 只看中文：英文和數字多半是參數（CH4、ring、1e-9），元件會換成圖或別的寫法 */, N = s => String(s).replace(/臺/g, '台').replace(/[裏裡]/g, '裡').replace(/峯/g, '峰').replace(/[\s　，。、：:（）()「」]/g, '').toLowerCase(), T = N(node.textContent || ''); if (L.filter(s => (s.match(/[\u4e00-\u9fff]/g) || []).length > 1).length > 1 && !L.some(s => String(s).split(/[：　]/).some(q => N(q).length > 0 && (T.includes(N(q).slice(0, 4)) || N(q).length > 2 && /^[\u4e00-\u9fff]{3}/.test(N(q)) && new RegExp([...N(q).slice(0, 4)].map(c => c.replace(/[^\u4e00-\u9fff\w]/g, '.')).join('.{0,4}')).test(T) /* 一字一格的圖（平仄、注音）字和字中間隔著標記 */)))) { SB.issues.push({ kind: 'mismatch', panel: p.id, msg: p.kind + ' 沒有用到老師給的內容：' + L.join('／').slice(0, 80) }); if (SB.noMismatch !== true) try { node = p.name || p.title ? await R.card({ kind: 'card', id: p.id, term: String(p.name || p.title), points: L.filter(s => s !== String(p.name || p.title)) }) : await R.text({ kind: 'text', id: p.id, src: L }); } catch (e) { } } }
    /* 指定了英文單字、圖上卻沒有那個字：畫的是別的字的範例 */
    if (known && node && node.querySelector && typeof p.word === 'string' && /^[A-Za-z]{3,20}$/.test(p.word.trim()) && !/^(kin|svg|code|tex|text)$/.test(p.kind) && (() => { let i = 0; const w = p.word.trim().toLowerCase(); for (const c of String(node.textContent || '').toLowerCase()) if (c === w[i]) i++; return i < w.length; })() /* 字母照順序都有就算有：拆音節、拆字根的圖會把字拆開 */) { SB.issues.push({ kind: 'mismatch', panel: p.id, msg: p.kind + ' 沒有畫到指定的單字 ' + p.word }); try { node = await R.card({ kind: 'card', id: p.id, term: p.word.trim(), def: p.def || p.meaning || p.note || '' }); } catch (e) { } }
    const EQ = known && !/^(kin|svg|code|tex|formula|text|music|table|card)$/.test(p.kind) ? ['eqs', 'formulas', 'equations'].filter(k => k === 'eqs' || !pnames(p.kind).has(k)).flatMap(k => [].concat(p[k] ?? (k === 'eqs' && node && node.__eqs) ?? [])).filter(Boolean).map(v => String(v && typeof v === 'object' ? v.tex ?? v.text ?? '' : v).trim()).filter(Boolean).slice(0, 3) : [];
    /* 老師給了圖名（「P 波」「1990 年」）但元件沒畫出來 → 補在圖的正上方。兩張同種的圖擺在一起時，沒有名字就分不出誰是誰 */
    let capT = null; if (known && node && node.tagName && node.tagName.toLowerCase() === 'svg' && !/^(kin|svg|code|tex|formula|text|music|table)$/.test(p.kind)) { const N = s => String(s).replace(/[\s　，。、：:（）()「」$\\{}]/g, '').toLowerCase(), T = N(node.textContent || ''), who = lostNames(p, T, N), q = [[p.title, p.name, p.label].find(s => typeof s === 'string' && s.trim()), who].filter(Boolean).join('　'), qt = q && q.trim();
      if (qt && qt.length <= 26 && !/[$\\<>_^{}]/.test(qt) && (/[\u4e00-\u9fff]/.test(qt) || /chord/.test(p.kind) || /[A-Za-z]{2}/.test(qt) && !/^[a-z][\w-]*$/.test(qt)) && !T.includes(N(qt)) && !N(SB._spec && SB._spec.title || '').includes(N(qt))) { capT = document.createElementNS(NS, 'text'); capT.setAttribute('font-size', 21); capT.setAttribute('font-weight', 700); capT.setAttribute('fill', '#26262b'); capT.setAttribute('text-anchor', 'middle'); capT.setAttribute('data-k', 'cap:title'); capT.setAttribute('class', 'onbg'); capT.textContent = qt; node.appendChild(capT); } }
    if (SB.mtOut && p.kind !== 'kin') SB.mtOut(node);
    if (SB.post && p.kind !== 'kin') try { SB.post(node, p.kind); } catch (e) { console.warn('post', e); }
    if (p.kind !== 'kin') try { if (!SB.noBase) markBase(node, p.kind); pace(node, p.kind); } catch (e) { console.warn('pace', e); }
    if (node.querySelectorAll) { const ns = 'p' + (++uid) + '_'; const ids = new Map(); node.querySelectorAll('[id]').forEach(e => { if (e.closest('[data-noid]')) return; const o = e.id; if (!o || ids.has(o)) return; ids.set(o, ns + o); e.id = ns + o; });   // 每塊面板自己的 id：兩塊面板（或換格時新舊兩版）都用 id="arrow" 時，箭頭頭不會互相搶、消失
      if (ids.size) node.querySelectorAll('*').forEach(e => { for (const a of [...e.attributes]) { if (a.name === 'id' || a.name === 'data-k') continue; let v = a.value; if (!v.includes('#')) continue; const nv = v.replace(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/g, (m0, id) => ids.has(id) ? `url(#${ids.get(id)})` : m0).replace(/^#(.+)$/, (m0, id) => ids.has(id) ? '#' + ids.get(id) : m0); if (nv !== v) e.setAttribute(a.name, nv); } }); }
    if (capT) capT.remove();
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;display:inline-block'; box.appendChild(node); meas.appendChild(box);
    const mov = [...box.querySelectorAll('svg')].filter(v => !v.ownerSVGElement); mov.forEach(v => { try { v.pauseAnimations(); v.setCurrentTime(0); } catch (_) { } });   /* 量的時候會動的東西停在起點：不然讓出畫面的空檔它走到一半，圖的大小每次量都不一樣 */
    { const w = yld(); if (w) await w; } void box.offsetWidth; await document.fonts.ready;   // 大括號等字型是用到才載：等字型到齊再量，否則量出來比實際小
    /* 圖包在版面裡（圖＋算式那一類）：裡面的圖也要檢查。以前只查最外層就是圖的，這一類從來沒查過（12/27） */
    if (!p._m && node.tagName.toLowerCase() !== 'svg' && p.kind !== 'kin' && node.querySelectorAll) for (const v of [...node.querySelectorAll('svg')].slice(0, 6)) { if (v.ownerSVGElement || v.closest('.katex') || v.querySelectorAll('text').length < 1 || v.hasAttribute('data-placelabels')) continue; const q = v.viewBox && v.viewBox.baseVal; if (!q || !(q.width > 60)) continue; const f0 = v.getAttribute('data-fixed'); if (!f0) v.setAttribute('data-fixed', [q.x, q.y, q.width, q.height].join(' ')); try { await fixOverlaps(v, p.id); } catch (e) { SB.issues.push({ kind: 'ov-err', panel: p.id, msg: String(e) }); } if (!f0) v.removeAttribute('data-fixed'); }
    if (node.tagName.toLowerCase() === 'svg') { node.style.overflow = 'visible'; node.style.width = ''; node.style.height = ''; node.style.transform = '';
      const vb0 = node.viewBox && node.viewBox.baseVal; if (vb0 && vb0.width) { node.setAttribute('width', vb0.width); node.setAttribute('height', vb0.height); }
      if (p.kind === 'svg') fitTextInBoxes(node);
      if (SB._wrapCaps) try { SB._wrapCaps(node); } catch (e) { SB.issues.push({ kind: 'bigtext-err', panel: p.id, msg: String(e) }); }
      if (!p._m) { if (node.getAttribute('data-placelabels')) await placeLabels(node); { const w = yld(); if (w) await w; } }   /* _m：只要大小（排版用），標籤位置等真正的長寬比決定了再擺一次就好 */
      if (!p._m) try { const r = await fixOverlaps(node, p.id); node.__ov = r.ov; node.__ov0 = r.first; } catch (e) { node.__ov = []; SB.issues.push({ kind: 'ov-err', panel: p.id, msg: String(e) }); }
      if (!p._m && SB._bigText) try { await SB._bigText(node); } catch (e) { SB.issues.push({ kind: 'bigtext-err', panel: p.id, msg: String(e) }); }
      const fixed = node.getAttribute('data-fixed'); let bb;
      if (fixed) { const [a, b, c, d] = fixed.split(' ').map(Number); bb = { x: a, y: b, width: c, height: d };
        /* 元件自己給的畫布常比內容大（右邊、下面留一塊空白，圖就被縮小）：裁到內容外 14 為止，只裁不放大 */
        const f = fullBBox(node);
        /* 輪流出現的字（河內塔、二分搜尋的「第 3 步…」）量的當下是藏著的：也算進範圍，不然會被裁到卡片外面 */
        node.querySelectorAll('text').forEach(t => { if (!t.querySelector('animate,set') && !(t.parentNode.querySelector && t.parentNode !== node && t.parentNode.querySelector(':scope>animate,:scope>set'))) return; const hid = t.getAttribute('display') === 'none' || +t.getAttribute('opacity') === 0 && t.hasAttribute('opacity') || t.getAttribute('visibility') === 'hidden'; if (!hid || t.closest('[transform]')) return; const X = +t.getAttribute('x'), Y = +t.getAttribute('y'), z = parseFloat(t.getAttribute('font-size')) || 16; if (!isFinite(X) || !isFinite(Y)) return;
          const tw = textW(t.textContent, z), an = t.getAttribute('text-anchor'), l = an === 'end' ? X - tw : an === 'middle' ? X - tw / 2 : X, r = l + tw, q = Y - z, b2 = Y + z * .3; const fr = f.x + f.width, fb2 = f.y + f.height; f.x = Math.min(f.x, l); f.y = Math.min(f.y, q); f.width = Math.max(fr, r) - f.x; f.height = Math.max(fb2, b2) - f.y; });
        const x0 = Math.max(a, f.x - 14), y0 = Math.max(b, f.y - 14), x1 = Math.min(a + c, f.x + f.width + 14), y1 = Math.min(b + d, f.y + f.height + 14); if (x1 - x0 > 60 && y1 - y0 > 40) bb = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
        /* 反過來，字超出畫布（一行字比預估寬）→ 往外撐到看得到整行，不切字 */
        const tb = textBoxes(node); if (tb.length) { const X0 = Math.min(bb.x, Math.max(a - 90, Math.min(...tb.map(t => t.x)) - 6)), X1 = Math.max(bb.x + bb.width, Math.min(a + c + 160, Math.max(...tb.map(t => t.x + t.w)) + 8)), Y1 = Math.max(bb.y + bb.height, Math.min(b + d + 60, Math.max(...tb.map(t => t.y + t.h)) + 6)); bb = { x: X0, y: bb.y, width: X1 - X0, height: Y1 - bb.y }; } } else bb = fullBBox(node);
      if (capT) { const w = textW(capT.textContent, 21), cx = bb.x + bb.width / 2, x0 = Math.min(bb.x, cx - w / 2), x1 = Math.max(bb.x + bb.width, cx + w / 2); capT.setAttribute('x', cx); capT.setAttribute('y', bb.y - 16); node.insertBefore(capT, node.firstChild); bb = { x: x0, y: bb.y - 38, width: x1 - x0, height: bb.height + 38 }; }
      const pad = 10; node.setAttribute('viewBox', `${bb.x - pad} ${bb.y - pad} ${bb.width + 2 * pad} ${bb.height + 2 * pad}`);
      node.setAttribute('width', bb.width + 2 * pad); node.setAttribute('height', bb.height + 2 * pad); }
    /* eqs：圖的旁邊（寬的格子）或下面（窄的格子）寫一到三行式子。以前圖沒有地方放式子，老師只好整格換成字卡，圖就不見了 */
    if (EQ.length && !(node.dataset && node.dataset.eqs) && node.tagName.toLowerCase() === 'svg') { const w0 = +node.getAttribute('width'), h0 = +node.getAttribute('height'), side = AREA.w >= 760 && (p._ar ? p._ar > w0 / h0 * 1.25 : w0 / h0 < 1.25), b = document.createElement('div'), t = document.createElement('div'), z = Math.max(24, Math.min(34, Math.round((side ? h0 : w0) * .062)));
      b.style.cssText = `display:inline-flex;flex-direction:${side ? 'row' : 'column'};align-items:center;gap:${side ? 34 : 16}px`; t.style.cssText = `display:flex;flex-direction:column;gap:${Math.round(z * .55)}px;font-size:${z}px;line-height:1.35;color:#1d1d22;font-weight:600;white-space:nowrap;align-items:${side ? 'flex-start' : 'center'}`; t.dataset.k = 'eqs';
      EQ.forEach((s, i) => { const d = document.createElement('div'), m = s.replace(/^\$+|\$+$/g, ''); d.className = 'texl'; d.dataset.k = 'eq:' + i; d.setAttribute('data-in', (.8 + i * .45).toFixed(2)); d.setAttribute('data-fx', 'up'); if (/\\[a-zA-Z]/.test(m) && !/\$/.test(m)) try { d.innerHTML = katex.renderToString('\\displaystyle ' + m, { throwOnError: true, trust: false, strict: false }); } catch (e) { d.textContent = m; } else d.textContent = s; t.appendChild(d); });
      node.style.flex = 'none'; box.replaceChild(b, node); b.append(node, t); if (SB.post) try { SB.post(t, 'text'); } catch (e) { console.warn('post', e); } await document.fonts.ready; node = b; }
    const r = box.getBoundingClientRect(); let minF = 99;
    const fz = []; box.querySelectorAll('text, .texl, td, th, div[data-k], span.nodeLabel').forEach(t => { const fs = parseFloat(getComputedStyle(t).fontSize) || 16, n = t.textContent.trim().length; if (n) { const f = fs * svgScale(t); minF = Math.min(minF, f); fz.push([f, n]); } });
    /* window.__minfPct（MIX A 開）：主字級＝依字數加權的第 p 百分位，零星的小標註（殼層數字、角標）不再卡住整張圖不准縮 → 不會因此被自動收起 */
    if (window.__minfPct && fz.length > 2 && !TXK.test(p.kind) /* 文字卡的說明字就是內容，不能當成零星小標註 */) { fz.sort((a, b) => a[0] - b[0]); const tot = fz.reduce((q, a) => q + a[1], 0); let acc = 0; for (const [f, n] of fz) { acc += n; if (acc >= tot * window.__minfPct) { minF = Math.max(minF, Math.min(f, minF * 1.5)); break; } } }
    mov.forEach(v => { try { v.unpauseAnimations(); } catch (_) { } }); box.remove(); const boost = +(node.getAttribute && node.getAttribute('data-boost')) || 1;
    if (boost !== 1) { node.setAttribute('width', r.width * boost); node.setAttribute('height', r.height * boost); }
    const mf = node.dataset && node.dataset.minf ? +node.dataset.minf : 0;   /* 外掛面板自己保證字夠大（例如 Kinema 畫在實際像素上）：給一個字級讓排版可以縮放 */
    return { node, w: Math.max(40, r.width * boost), h: Math.max(30, r.height * boost), minF: mf || (minF === 99 ? 18 : minF) * boost };
  }
  // 方框裡的字放不下：把框撐寬（不縮字），框裡的字也不當作可以搬走的標籤
  function fitTextInBoxes(s) {
    const rects = [...s.querySelectorAll('rect,ellipse,circle')].map(r => { try { return { r, b: r.getBBox() }; } catch (_) { return null; } }).filter(Boolean).filter(o => o.b.width > 20 && o.b.height > 14);
    s.querySelectorAll('text').forEach(t => { let b; try { b = t.getBBox(); } catch (_) { return; } const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      const host = rects.filter(o => cx > o.b.x && cx < o.b.x + o.b.width && cy > o.b.y && cy < o.b.y + o.b.height && o.b.width * o.b.height < 8 * b.width * b.height && o.b.height < b.height * 4.5).sort((a, b2) => a.b.width * a.b.height - b2.b.width * b2.b.height)[0];
      if (!host) return; t.removeAttribute('data-label');
      /* 老師自己畫的圖：框是照位置畫的，撐寬會壓到旁邊的線 → 字先縮一點（最多縮到七成），真的放不下才撐 */
      if (t.hasAttribute('data-model')) { const k = (host.b.width - 3) / b.width; if (k >= 1) return; if (k >= .7) { const fz = parseFloat(t.getAttribute('font-size')) || 16; t.setAttribute('font-size', (fz * k).toFixed(2)); return; } }
      const need = b.width + 12 - host.b.width; if (need > 0) { const r = host.r;
        if (r.tagName === 'rect') { r.setAttribute('x', host.b.x - need / 2); r.setAttribute('width', host.b.width + need); }
        else if (r.tagName === 'ellipse') r.setAttribute('rx', (host.b.width + need) / 2); else if (r.tagName === 'circle') r.setAttribute('r', (host.b.width + need) / 2);
        host.b = r.getBBox(); } });
  }
  function svgScale(t) { const s = t.ownerSVGElement; if (!s) return 1; const m = t.getScreenCTM(), m0 = s.getScreenCTM(); return m && m0 ? Math.hypot(m.a, m.b) / (Math.hypot(m0.a, m0.b) || 1) : 1; }
  /* 一張圖＋旁邊（下面）一欄說明文字 → 只留圖和貼著圖的標籤。找不到那一欄就回傳 null */
  function drawOnly(r) { const n0 = r.node; if (!n0 || !n0.cloneNode || n0.tagName.toLowerCase() !== 'svg') return null; const n = n0.cloneNode(true), box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;display:inline-block'; box.appendChild(n); meas.appendChild(box);
    try { const o = n.getBoundingClientRect(), vb = n.viewBox.baseVal, k = o.width / vb.width || 1, R0 = e => { const q = e.getBoundingClientRect(); return { x: (q.left - o.left) / k + vb.x, y: (q.top - o.top) / k + vb.y, w: q.width / k, h: q.height / k, e }; }, T = [...n.querySelectorAll('text')].filter(t => !t.closest('defs') && t.textContent.trim()).map(R0), S = [...n.querySelectorAll('path,line,polyline,polygon,rect,circle,ellipse,image,use')].filter(e => !e.closest('defs,marker,clipPath,mask')).map(R0).filter(q => q.w + q.h > 3);
      const inn = (t, q) => t.x + t.w / 2 > q.x && t.x + t.w / 2 < q.x + q.w && t.y + t.h / 2 > q.y && t.y + t.h / 2 < q.y + q.h, note0 = q => q.e.tagName === 'rect' && q.w > vb.width * .22 /* 說明框是一整塊；一格一格裝數字的框是圖的一部分，不能拿掉（二元搜尋的 7 格曾只剩 3 格） */ && T.some(t => inn(t, q) && t.w > q.w * .4) && !S.some(z => z !== q && z.e.tagName !== 'rect' && z.x >= q.x && z.y >= q.y && z.x + z.w <= q.x + q.w && z.y + z.h <= q.y + q.h), N9 = S.filter(note0), note = q => N9.length === 1 && N9[0] === q /* 兩塊以上就不是說明框，是圖裡的方塊（CPU、克氏循環） */, D = S.filter(q => !note(q) && !(q.w > vb.width * .96 && q.h > vb.height * .96)); if (D.length < 3) return null;
      let x0 = Math.min(...D.map(q => q.x)), y0 = Math.min(...D.map(q => q.y)), x1 = Math.max(...D.map(q => q.x + q.w)), y1 = Math.max(...D.map(q => q.y + q.h)); const far = t => { const dx = Math.max(x0 - t.x - t.w, t.x - x1, 0), dy = Math.max(y0 - t.y - t.h, t.y - y1, 0); return dx > 26 || dy > 26 || (dx > 0 || dy > 0) && t.w > 190; }, out = T.filter(far), keep = T.filter(t => !far(t)); if (out.length < 2) return null;
      out.forEach(t => t.e.remove()); S.filter(note).forEach(q => q.e.remove()); [...n.querySelectorAll('g')].reverse().forEach(g => { if (!g.children.length) g.remove(); });   /* 空的群組也拿掉：不然算式回來時會從左上角飛出來 */ keep.forEach(t => { x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x + t.w); y1 = Math.max(y1, t.y + t.h); }); const W1 = x1 - x0 + 20, H1 = y1 - y0 + 20; if (!(W1 * H1 < vb.width * vb.height * .8)) return null;
      const z = r.w / vb.width; n.setAttribute('viewBox', `${x0 - 10} ${y0 - 10} ${W1} ${H1}`); n.setAttribute('width', W1 * z); n.setAttribute('height', H1 * z); n.remove(); return { node: n, w: W1 * z, h: H1 * z, minF: r.minF }; } catch (e) { console.warn('drawOnly', e); return null; } finally { box.remove(); } }
  function fullBBox(s, noText) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const r0 = s.getBoundingClientRect(), m = s.getScreenCTM(); const k = m ? m.a : 1;
    s.querySelectorAll(noText ? 'path,line,polyline,polygon,rect,circle,ellipse,use,image,foreignObject' : 'path,line,polyline,polygon,rect,circle,ellipse,text,use,image,foreignObject').forEach(e => { if (e.closest('defs,marker') || e.dataset.nobox) return; const r = e.getBoundingClientRect(); if (!r.width && !r.height) return;
      x0 = Math.min(x0, (r.left - r0.left) / k); y0 = Math.min(y0, (r.top - r0.top) / k); x1 = Math.max(x1, (r.right - r0.left) / k); y1 = Math.max(y1, (r.bottom - r0.top) / k); });
    if (x0 > x1) return { x: 0, y: 0, width: 100, height: 60 }; const vb = s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width ? s.viewBox.baseVal : { x: 0, y: 0 };
    return { x: x0 + vb.x, y: y0 + vb.y, width: x1 - x0, height: y1 - y0 }; }
  // ===== 重疊檢查（上屏前，在面板自己的座標裡量）=====
  // 把「除了字以外」的東西畫成一張邊緣圖；每個字的框裡如果有線、箭頭、色塊邊 → 壓線／出圈；字框彼此相交 → 字疊字
  /* 一開始透明、等一下會淡入並留著的字（各科元件一步步出場）也要算：以前被當成看不見而跳過，出場後才發現疊在別的字上 */
  const shows = q => { const a = [...q.children].filter(c => c.tagName === 'animate' && c.getAttribute('attributeName') === 'opacity'); return a.length === 1 && a[0].getAttribute('to') === '1' && a[0].getAttribute('fill') === 'freeze'; };
  function textBoxes(s) { const root = s.getScreenCTM(); const inv = root ? root.inverse() : null; const out = [];
    s.querySelectorAll('text').forEach(t => { if (!t.textContent.trim() || t.closest('defs,marker,clipPath')) return; for (let q = t; q && q !== s; q = q.parentNode) { const o = q.getAttribute && q.getAttribute('opacity'); if ((o != null && parseFloat(o) < .05 && !shows(q)) || (q.getAttribute && (q.getAttribute('display') === 'none' || q.getAttribute('visibility') === 'hidden'))) return; }
      let b0; try { b0 = t.getBBox(); } catch (_) { return; } if (!b0.width) return; const pm = inv && t.getScreenCTM() ? inv.multiply(t.getScreenCTM()) : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      const xs = [b0.x, b0.x + b0.width], ys = [b0.y, b0.y + b0.height]; const P = []; xs.forEach(x => ys.forEach(y => P.push([x * pm.a + y * pm.c + pm.e, x * pm.b + y * pm.d + pm.f])));
      const x = Math.min(...P.map(q => q[0])), y = Math.min(...P.map(q => q[1])); out.push({ t, x, y, w: Math.max(...P.map(q => q[0])) - x, h: Math.max(...P.map(q => q[1])) - y }); }); return out; }
  /* 邊緣積分圖（重疊檢查與標籤擺放共用）。12/21 效能：以前迴圈裡每個像素呼叫 px()、diff()、Math.max／abs，地圖、干涉圖一次 100–150 ms → 全部內聯，同樣判斷快好幾倍 */
  function edgeInt(D, rw, rh, T) {
    const E = new Uint32Array((rw + 1) * (rh + 1)), rw4 = rw * 4, dn = rw4 * 2, P = new Uint32Array(D.buffer, D.byteOffset, rw * rh), rw2 = rw * 2;   /* 12/22：先整個像素一次比，一樣就不是邊（圖上九成以上是平的） */
    for (let y = 0; y < rh; y++) { let row = 0; const b0 = y * rw4, e1 = (y + 1) * (rw + 1) + 1, e0 = y * (rw + 1) + 1, canDn = y + 2 < rh;
      for (let x = 0; x < rw; x++) { const i = b0 + x * 4, q = i >> 2, pq = P[q]; let e = 0, a, j;
        if (x + 2 < rw && pq !== P[q + 2]) { j = i + 8; a = D[i] - D[j]; if (a > T || a < -T) e = 1; else { a = D[i + 1] - D[j + 1]; if (a > T || a < -T) e = 1; else { a = D[i + 2] - D[j + 2]; if (a > T || a < -T) e = 1; } } }
        if (!e && canDn && pq !== P[q + rw2]) { j = i + dn; a = D[i] - D[j]; if (a > T || a < -T) e = 1; else { a = D[i + 1] - D[j + 1]; if (a > T || a < -T) e = 1; else { a = D[i + 2] - D[j + 2]; if (a > T || a < -T) e = 1; } } }
        row += e; E[e1 + x] = E[e0 + x] + row; } }
    return E; }
  /* 圖的線多半是「先藏著、再畫出來」：量重疊時要看畫完的樣子。以前拿第 0 秒的圖去量，線都還沒出現 → 檢查說沒壓到，畫完才發現線從字中間穿過去（12/27 根因） */
  function inkEnd(c) { const M = new Map(); c.querySelectorAll('animate,set').forEach(a => { const e = a.parentNode, n = a.getAttribute('attributeName'); if (!e || !n || a.getAttribute('repeatCount') === 'indefinite') return; const fr = a.getAttribute('fill') === 'freeze' || a.tagName === 'set' && !a.getAttribute('dur'), v = a.getAttribute('to') ?? (a.getAttribute('values') || '').split(';').map(x => x.trim()).filter(Boolean).pop(); let m = M.get(e); if (!m) M.set(e, m = {}); const t = parseFloat(a.getAttribute('begin')) || 0; if (!m[n] || t >= m[n].t) m[n] = { t, v: fr ? v : null }; });
    M.forEach((m, e) => { for (const n in m) if (m[n].v != null) { e.setAttribute(n, m[n].v); if (e.style && e.style.getPropertyValue(n)) e.style.removeProperty(n); } }); c.querySelectorAll('animate,set').forEach(a => { if (a.getAttribute('repeatCount') !== 'indefinite') a.remove(); }); }
  const INKC = new Map();
  async function inkMap(s) { const cb = fullBBox(s, true); const M = 20;
    /* 12/21 效能：只量「字以外」的範圍（字搬來搬去時範圍不變 → 快取接得上），並裁到面板自己宣告的可見框（干涉圖被裁掉的波紋圓以前讓點陣圖變成 1500×1360、一次一百多毫秒） */
    { const fx = s.getAttribute('data-fixed'); if (fx) { const [a, b, c, d] = fx.split(' ').map(Number); if ([a, b, c, d].every(isFinite) && c > 0 && d > 0) { const X0 = Math.max(cb.x, a - 30), Y0 = Math.max(cb.y, b - 30), X1 = Math.min(cb.x + cb.width, a + c + 30), Y1 = Math.min(cb.y + cb.height, b + d + 30); if (X1 > X0 && Y1 > Y0) { cb.x = X0; cb.y = Y0; cb.width = X1 - X0; cb.height = Y1 - Y0; } } } } const rx = Math.floor((cb.x - M) / 16) * 16, ry = Math.floor((cb.y - M) / 16) * 16, rw = Math.ceil((cb.x + cb.width + M - rx) / 16) * 16, rh = Math.ceil((cb.y + cb.height + M - ry) / 16) * 16;   /* 對齊 16px：差一兩個像素時快取也接得上 */
    if (rw * rh > 6e6) return null; const cl = s.cloneNode(true); cl.querySelectorAll('text,[data-noink]').forEach(t => t.remove()); inkEnd(cl);   /* data-noink：很淡的底圖（地圖上沒亮起來的國家），本來就不算壓線，不必畫進檢查圖 */
    cl.setAttribute('xmlns', NS); cl.setAttribute('viewBox', `${rx} ${ry} ${rw} ${rh}`); cl.setAttribute('width', rw); cl.setAttribute('height', rh); cl.removeAttribute('style');
    const src = new XMLSerializer().serializeToString(cl), hit = INKC.get(src); if (hit) return hit;   /* 12/21 效能：重疊檢查每一輪都把整張圖重新點陣化（地圖、地球儀一次 40–80 ms）；圖形（不含字）沒變就用上一次的結果 */
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); try { await img.decode(); } catch (e) { return null; }
    { const w = yld(); if (w) await w; } 
    const cv = document.createElement('canvas'); cv.width = rw; cv.height = rh; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, rw, rh); g.drawImage(img, 0, 0); const D = g.getImageData(0, 0, rw, rh).data;
    { const w = yld(); if (w) await w; }   /* 大張點陣圖：量完先讓畫面動一下再算邊緣 */
    const E = edgeInt(D, rw, rh, 48);
    { const w = yld(); if (w) await w; } 
    const out = { sum: (x0, y0, x1, y1) => { x0 = Math.max(0, Math.min(rw, Math.round(x0 - rx))); x1 = Math.max(0, Math.min(rw, Math.round(x1 - rx))); y0 = Math.max(0, Math.min(rh, Math.round(y0 - ry))); y1 = Math.max(0, Math.min(rh, Math.round(y1 - ry))); if (x1 <= x0 || y1 <= y0) return 0; return E[y1 * (rw + 1) + x1] - E[y0 * (rw + 1) + x1] - E[y1 * (rw + 1) + x0] + E[y0 * (rw + 1) + x0]; } }; INKC.set(src, out); if (INKC.size > 6) INKC.delete(INKC.keys().next().value); return out; }
  async function overlapCheck(s) { const res = []; const B = textBoxes(s); const ink = B.every(b => b.t.hasAttribute('data-keep')) ? null /* 每個字都自己找過位置（立體圖的標籤）：不用再把整張圖點陣化一次，出圖快一截；字疊字照樣檢查 */ : await inkMap(s);
    B.forEach(b => { if (!ink || b.t.hasAttribute('data-keep')) return; /* data-keep：本來就畫在線上的字（刪除線、面上的標示） */ const ix = Math.min(3, b.w * .08), iy = b.h * .22; const n = ink.sum(b.x + ix, b.y + iy, b.x + b.w - ix, b.y + b.h - iy); const area = (b.w - 2 * ix) * (b.h - 2 * iy);
      if (n > Math.max(8, Math.min(area * .012, b.h * .5) /* 上限照字高：以前照面積，長的標籤被直線從中間穿過也算過關 */)) res.push({ kind: 'ink', t: b.t, text: b.t.textContent.trim().slice(0, 14), n, halo: b.t.getAttribute('paint-order') === 'stroke' || /paint-order:\s*stroke/.test(b.t.getAttribute('style') || '') }); });
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], c = B[j]; if (a.t.contains(c.t) || c.t.contains(a.t)) continue; const ox = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
      if (ox > 2 && oy > a.h * .25 && oy > c.h * .25) res.push({ kind: 'text', t: c.t, t2: a.t, text: c.t.textContent.trim().slice(0, 14) + '／' + a.t.textContent.trim().slice(0, 14) }); }
    return res; }
  SB._overlapCheck = overlapCheck; SB._textBoxes = textBoxes; SB._inkMap = inkMap; SB._fullBBox = fullBBox; SB._svgScale = svgScale;   /* 給 mixa/bigtext.js（手機放大圖裡的字）用 */
  // 偵測到重疊 → 這塊面板由引擎重畫：字在框／圈裡就把框撐大；散落的字改成可搬的標籤，整張重新找位置（不壓線、不疊字），真的沒位置才加白邊保底
  function hostOf(t, b, s) { const cx = b.x + b.w / 2, cy = b.y + b.h / 2; const root = s.getScreenCTM(); const inv = root ? root.inverse() : null; let best = null, ba = 1e18, TB = null;   /* TB：所有字的位置只量一次，不是每個框都重量 */
    s.querySelectorAll('rect,circle,ellipse').forEach(r => { if (r.closest('defs,marker,clipPath') || r.contains(t)) return; const f = r.getAttribute('fill'); if (!f || f === 'none' || r.getAttribute('data-nohost')) { if (!(r.getAttribute('stroke') && r.getAttribute('stroke') !== 'none')) return; }
      let q; try { q = r.getBBox(); } catch (_) { return; } const pm = inv && r.getScreenCTM() ? inv.multiply(r.getScreenCTM()) : { a: 1, d: 1, e: 0, f: 0 }; const X0 = q.x * pm.a + pm.e, Y0 = q.y * pm.d + pm.f, W = q.width * pm.a, H = q.height * pm.d;
      if (!(cx > X0 && cx < X0 + W && cy > Y0 && cy < Y0 + H)) return; const A = W * H;
      const inside = Math.max(0, Math.min(b.x + b.w, X0 + W) - Math.max(b.x, X0)) * Math.max(0, Math.min(b.y + b.h, Y0 + H) - Math.max(b.y, Y0)); if (inside < .6 * b.w * b.h) return;   /* 大半在框外：是放錯位置的標籤，不是框太小 */
      if ((TB || (TB = textBoxes(s))).some(q => q.t !== t && q.x >= X0 && q.y >= Y0 && q.x + q.w <= X0 + W && q.y + q.h <= Y0 + H)) return;   /* 框裡已經有自己的字：這個字是闖進來的 */ if (A > 10 * b.w * b.h + 6000 || H > b.h * 5 + 40) return; if (A < ba) { ba = A; best = { r, X0, Y0, W, H, k: pm.a || 1 }; } }); return best; }
  /* 一格挨一格的表（浮點數的 32 個位元）：撐大會蓋住隔壁那格的字，不撐 */
  function crowd(h, b, s) { if (h.r.tagName !== 'rect') return false; const m = h.r.getBoundingClientRect(), z = m.width / (h.W || 1), dx = Math.max(0, (b.w + 20 - h.W) / 2 * z), dy = Math.max(0, (b.h + 10 - h.H) / 2 * z); if (!dx && !dy) return false; return [...s.querySelectorAll('rect')].some(r => { if (r === h.r || r.closest('defs,marker,clipPath')) return false; const q = r.getBoundingClientRect(); if (q.width > m.width * 2.5 || q.height > m.height * 2.5 || q.width < m.width * .4) return false; const x = Math.min(q.right, m.right + dx) - Math.max(q.left, m.left - dx), y = Math.min(q.bottom, m.bottom + dy) - Math.max(q.top, m.top - dy); return x > 1 && y > 1; }); }
  function growHost(h, b) { const r = h.r, pad = 10, k = h.k; const needW = b.w + 2 * pad, needH = b.h + pad;
    if (r.tagName === 'rect') { if (h.W < needW) { const x = +r.getAttribute('x') || 0, w = +r.getAttribute('width') || 0, d = (needW - h.W) / k; r.setAttribute('x', x - d / 2); r.setAttribute('width', w + d); } if (h.H < needH) { const y = +r.getAttribute('y') || 0, hh = +r.getAttribute('height') || 0, d = (needH - h.H) / k; r.setAttribute('y', y - d / 2); r.setAttribute('height', hh + d); } return true; }
    const cx = h.X0 + h.W / 2, cy = h.Y0 + h.H / 2; const far = Math.max(...[[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => Math.hypot(x - cx, y - cy))) + 4;
    if (r.tagName === 'circle') { if (far > h.W / 2) r.setAttribute('r', far / k); return true; }
    if (r.tagName === 'ellipse') { const sc = Math.max(1, Math.hypot((b.w / 2 + 6) / (h.W / 2), (b.h / 2 + 3) / (h.H / 2))); if (sc > 1) { r.setAttribute('rx', (+r.getAttribute('rx') || 0) * sc); r.setAttribute('ry', (+r.getAttribute('ry') || 0) * sc); } return true; } return false; }
  /* 這個字是在標誰：旁邊同顏色的小圓點、小方塊最可能；找不到就用字自己的位置。以前一律用自己的位置，字被挪開時會跑到別的點旁邊 */
  function ownDot(s, t, b, bb) { const c = getComputedStyle(t).fill, m = t.getScreenCTM(), i = m && m.inverse(), r = t.getBoundingClientRect(); let best = null, bd = 34 * (m ? Math.hypot(m.a, m.b) : 1);
    if (i) s.querySelectorAll('circle,ellipse,rect').forEach(e => { if (e.closest('defs,marker,clipPath')) return; const q = e.getBoundingClientRect(); if (q.width < 3 || q.width * q.height > 1600 * m.a * m.a) return; const cs = getComputedStyle(e); if (cs.fill !== c && cs.stroke !== c) return; const x = q.left + q.width / 2, y = q.top + q.height / 2, d = Math.hypot(Math.max(0, r.left - x, x - r.right), Math.max(0, r.top - y, y - r.bottom)); if (d < bd) { bd = d; best = [x, y]; } });
    return best ? [best[0] * i.a + best[1] * i.c + i.e, best[0] * i.b + best[1] * i.d + i.f] : Object.assign([bb.x + bb.width / 2, bb.y + bb.height / 2], { self: 1 }); }
  async function fixOverlaps(s, pid) { let ov = await overlapCheck(s); const first = ov.length; if (!first) return { ov, first };
    for (let round = 0; round < 2 && ov.length; round++) { const B = new Map(textBoxes(s).map(b => [b.t, b])); let moved = 0;
      ov.forEach(o => { [o.t, o.t2].filter(Boolean).forEach(t => { const b = B.get(t); if (!b || t.__fixed) return; const h = o.kind === 'ink' || o.kind === 'text' ? hostOf(t, b, s) : null;
        if (h && h.W * h.H < 6 * b.w * b.h + 5000) {   // 字在框／圈裡：先把字縮小（不小於 16px），還放不下才把框撐大
          const fs = parseFloat(t.getAttribute('font-size') || getComputedStyle(t).fontSize) || 18; const inner = h.r.tagName === 'rect' ? [h.W - 16, h.H - 6] : [h.W * .7, h.H * .7]; const sc = Math.min(inner[0] / b.w, inner[1] / b.h);
          if (sc < 1 && fs > 16) { t.setAttribute('font-size', Math.max(16, fs * sc)); t.style.fontSize = ''; const nb = textBoxes(s).find(q => q.t === t); if (nb) Object.assign(b, nb); }
          if (!crowd(h, b, s)) growHost(h, b); t.__fixed = 1; return; }
        if (t.hasAttribute('data-model') && t.textContent.trim().length > 2) { t.removeAttribute('data-model'); if (!t.hasAttribute('data-ax')) { let bb; try { bb = t.getBBox(); } catch (_) { bb = null; } if (bb) { const own = ownDot(s, t, b, bb); t.setAttribute('data-ax', own[0]); t.setAttribute('data-ay', own[1]); if (own.self) t.setAttribute('data-near', 2); } } }   // 模型放的字真的壓到東西：找得到同色的點才搬遠、拉引線；找不到就只挪一點，不拉引線（以前引線指著字原本的位置，會指到別的東西上）
        /* 極板上的正負號、運算符號是圖的一部分；一段話的其中一行也不能單獨搬走 */
        if (!t.hasAttribute('data-label') && (/^[+＋\-−–×✕÷·•=＝<>]$/.test(t.textContent.trim()) || o.kind === 'ink' && [...B.values()].some(q => q.t !== t && Math.abs(q.x - b.x) < 2 && Math.abs(q.h - b.h) < 2 && Math.abs(q.y - b.y) > b.h * .5 && Math.abs(q.y - b.y) < b.h * 1.5 && (q.w > b.h * 6 || b.w > b.h * 6)))) return;
        if (!t.hasAttribute('data-label') && !t.hasAttribute('data-tick')) { let bb; try { bb = t.getBBox(); } catch (_) { return; } t.setAttribute('data-label', 1); if (o.kind === 'ink') t.setAttribute('data-loose', 1); if (o.kind === 'ink' && o.halo) t.setAttribute('data-near', 1) /* 本來就有白邊、放在圖畫上的字（岩漿、變質岩）：只准挪到旁邊，不准搬去別的地方 */; const own = ownDot(s, t, b, bb); if (own.self && o.kind === 'ink' && !t.hasAttribute('data-near')) t.setAttribute('data-near', 2); /* 找不到它在標哪個點：只挪到旁邊，搬遠了就不知道在說誰 */ t.setAttribute('data-ax', own[0]); t.setAttribute('data-ay', own[1]); moved++; }   // 散落的字：交給擺字器重新找位置
        else if (t.hasAttribute('data-label')) moved++; }); });
      if (moved) { s.setAttribute('data-placelabels', '1'); await placeLabels(s); }
      { const w = yld(); if (w) await w; }
      ov = await overlapCheck(s); }
    // 還是壓到線的字：加白邊（線從字底下穿過，字看得清楚）
    s.querySelectorAll('text[data-near]').forEach(t => { if (!t.getAttribute('paint-order') && !/paint-order/.test(t.getAttribute('style') || '') && !ov.some(o => o.t === t)) ov.push({ kind: 'ink', t }); });
    ov.filter(o => o.kind === 'ink').forEach(o => { const t = o.t, fc = String(t.getAttribute('fill') || '').match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i), lite = fc ? .3 * parseInt(fc[1], 16) + .59 * parseInt(fc[2], 16) + .11 * parseInt(fc[3], 16) > 165 : /^(#fff|white)$/i.test(t.getAttribute('fill') || ''), deep = lite && !!(t.closest && t.closest('.realc'));   /* 深色底（太空）上的淺色字：外框用底色，不然變成白糊一團；實景圖上的深色字照樣加白邊 */
      t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', deep ? '#0d1424' : lite ? '#33333b' : '#fff'); t.setAttribute('stroke-width', 5); t.setAttribute('stroke-linejoin', 'round'); });
    const left = ov.filter(o => o.kind === 'text');
    SB.issues.push({ kind: 'ov-fix', panel: pid, msg: `偵測到 ${first} 處重疊，引擎重畫後剩 ${left.length} 處字疊字` + (ov.length - left.length ? `、${ov.length - left.length} 處壓線（已加白邊）` : '') });
    return { ov: left, first }; }
  // 標籤擺放（障礙圖版）：把「除了標籤以外」畫出來的所有東西（線、箭頭頭、色塊邊、別的字、框）點成一張邊緣圖，
  // 所有標籤一起在這張圖上找位置：不壓任何墨水、彼此留空隙、不出固定框；兩輪（先各自放，再逐一重放看有沒有更好），
  // 找不到乾淨位置的才加白色描邊保底，並記進 issues。
  const PLC = new Map();
  async function placeLabels(s) {
    const hid = t => { for (let q = t; q && q !== s; q = q.parentNode) { const o = q.getAttribute && q.getAttribute('opacity'); if ((o != null && parseFloat(o) < .05 && !shows(q)) || (q.getAttribute && q.getAttribute('display') === 'none') || (q.getAttribute && q.getAttribute('visibility') === 'hidden')) return true; } return false; };   // 透明（還沒出現）的字不算障礙，也不搬
    const labs = [...s.querySelectorAll('text[data-label]')].filter(t => t.textContent.trim() && !hid(t)); if (!labs.length) return;
    // 重複標籤：同一錨點、一個字串包含另一個 → 留長的
    const anc = t => [+(t.getAttribute('data-ax') ?? t.getAttribute('x')), +(t.getAttribute('data-ay') ?? t.getAttribute('y'))];
    for (let i = 0; i < labs.length; i++) for (let j = 0; j < labs.length; j++) { if (i === j || !labs[i].isConnected || !labs[j].isConnected) continue; const A = anc(labs[i]), B = anc(labs[j]); const ti = labs[i].textContent.trim(), tj = labs[j].textContent.trim();
      if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 16 && ti.length < tj.length && tj.includes(ti)) labs[i].remove(); }
    const L = labs.filter(t => t.isConnected);
    const fixed = s.getAttribute('data-fixed'); const fb = fixed ? fixed.split(' ').map(Number) : null;
    const cb = fullBBox(s); const M = 90; const rx = Math.floor((fb ? fb[0] : cb.x) - (fb ? 0 : M)), ry = Math.floor((fb ? fb[1] : cb.y) - (fb ? 0 : M));
    const rw = Math.ceil((fb ? fb[2] : cb.width) + (fb ? 0 : 2 * M)), rh = Math.ceil((fb ? fb[3] : cb.height) + (fb ? 0 : 2 * M));
    if (!(rw * rh <= 6e6)) { SB.issues.push({ kind: 'label-raster', msg: '圖太大，不重新擺字' }); return; }   /* 點寫在很遠的地方（x＝20000）：以前要一張幾十億像素的圖，整格出錯 */
    // 1) 畫障礙圖（不含標籤）
    const cl = s.cloneNode(true); cl.querySelectorAll('text[data-label],[data-noink]').forEach(t => t.remove()); inkEnd(cl); cl.querySelectorAll('[data-inkfill]').forEach(t => t.setAttribute('fill', t.getAttribute('data-inkfill')));   /* 底圖拿掉後，用代表色當底，判斷字的對比 */
    cl.setAttribute('xmlns', NS); cl.setAttribute('viewBox', `${rx} ${ry} ${rw} ${rh}`); cl.setAttribute('width', rw); cl.setAttribute('height', rh); cl.removeAttribute('style');
    { const w = yld(); if (w) await w; } const srcL = new XMLSerializer().serializeToString(cl); let RC = PLC.get(srcL);   /* 12/21 效能：障礙圖（不含標籤）沒變就沿用上一次點陣化的結果（重疊修正每輪都會再擺一次字） */
    if (!RC) { const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(srcL);
    try { await img.decode(); } catch (e) { SB.issues.push({ kind: 'label-raster', msg: String(e) }); return; }
    const cv = document.createElement('canvas'); cv.width = rw; cv.height = rh; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, rw, rh); g.drawImage(img, 0, 0);
    if (window.__dbgRaster) window.__dbgRaster.push(cv.toDataURL()); const D = g.getImageData(0, 0, rw, rh).data; { const w = yld(); if (w) await w; } const E = edgeInt(D, rw, rh, 48); { const w = yld(); if (w) await w; }    // 邊緣的積分圖
    const px = (x, y) => (y * rw + x) * 4;
    // 底色積分圖（算字和底色的對比，白字不能搬到白底上）
    const rw1 = rw + 1, IR = new Uint32Array(rw1 * (rh + 1)), IG = new Uint32Array(rw1 * (rh + 1)), IB = new Uint32Array(rw1 * (rh + 1));   /* 255×寬×高 遠小於 2^32，整數陣列比較小也比較快 */
    for (let y = 0, i = 0; y < rh; y++) { if (!(y & 63)) { const w = yld(); if (w) await w; } let a = 0, b2 = 0, c2 = 0, k0 = y * rw1 + 1, k = k0 + rw1; for (let x = 0; x < rw; x++, i += 4, k++, k0++) { a += D[i]; b2 += D[i + 1]; c2 += D[i + 2]; IR[k] = IR[k0] + a; IG[k] = IG[k0] + b2; IB[k] = IB[k0] + c2; } }
    RC = { D, E, IR, IG, IB }; PLC.set(srcL, RC); if (PLC.size > 4) PLC.delete(PLC.keys().next().value); }
    const { D, E, IR, IG, IB } = RC; const px = (x, y) => (y * rw + x) * 4;
    const avg = (b) => { let x0 = Math.max(0, Math.min(rw, Math.round(b.x - rx))), x1 = Math.max(0, Math.min(rw, Math.round(b.x + b.width - rx))), y0 = Math.max(0, Math.min(rh, Math.round(b.y - ry))), y1 = Math.max(0, Math.min(rh, Math.round(b.y + b.height - ry)));
      if (x1 <= x0 || y1 <= y0) return [255, 255, 255]; const n = (x1 - x0) * (y1 - y0); const f = I => (I[y1 * (rw + 1) + x1] - I[y0 * (rw + 1) + x1] - I[y1 * (rw + 1) + x0] + I[y0 * (rw + 1) + x0]) / n; return [f(IR), f(IG), f(IB)]; };
    const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
    const contrast = (a, b) => { const A = lum(a), B = lum(b); return (Math.max(A, B) + .05) / (Math.min(A, B) + .05); };
    const colOf = t => { const m = (getComputedStyle(t).fill || '').match(/\d+(\.\d+)?/g); return m && m.length >= 3 ? m.slice(0, 3).map(Number) : [17, 17, 17]; };
    // 純色深底（例如綠色球場）不算墨水：只有「邊緣」或「深色細線」算。深色大色塊另外判斷
    const sum = (x0, y0, x1, y1) => { x0 = Math.max(0, Math.min(rw, Math.round(x0 - rx))); x1 = Math.max(0, Math.min(rw, Math.round(x1 - rx))); y0 = Math.max(0, Math.min(rh, Math.round(y0 - ry))); y1 = Math.max(0, Math.min(rh, Math.round(y1 - ry)));
      if (x1 <= x0 || y1 <= y0) return 0; return E[y1 * (rw + 1) + x1] - E[y0 * (rw + 1) + x1] - E[y1 * (rw + 1) + x0] + E[y0 * (rw + 1) + x0]; };
    const solidDark = (b) => { // 盒子整塊都是深色（字放在深色色塊上）→ 視為底色，不算墨水
      const x0 = Math.round(b.x + b.width / 2 - rx), y0 = Math.round(b.y + b.height / 2 - ry); if (x0 < 0 || y0 < 0 || x0 >= rw || y0 >= rh) return false; const i = px(x0, y0); return D[i] + D[i + 1] + D[i + 2] < 330; };
    const smalls = [...s.querySelectorAll('circle,ellipse,rect,polygon')].filter(e => !e.closest('defs,marker') && !hid(e)).map(e => { try { return e.getBBox(); } catch (_) { return null; } }).filter(b => b && b.width * b.height < 2500 && b.width > 3);
    L.forEach(t => { if (t.hasAttribute('data-ax')) return; const b = t.getBBox(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2; let best = null, bd = 1e9;
      smalls.forEach(q => { const qx = q.x + q.width / 2, qy = q.y + q.height / 2; const d = Math.hypot(Math.max(0, Math.abs(qx - cx) - b.width / 2), Math.max(0, Math.abs(qy - cy) - b.height / 2)); if (d < bd) { bd = d; best = [qx, qy]; } });
      if (best && bd < 30) { t.setAttribute('data-ax', best[0]); t.setAttribute('data-ay', best[1]); } });
    const rootInv = s.getScreenCTM() ? s.getScreenCTM().inverse() : null;
    const items = L.map(t => { const b0 = t.getBBox(); const pm = rootInv && t.parentNode.getScreenCTM ? rootInv.multiply(t.parentNode.getScreenCTM()) : { a: 1, d: 1, e: 0, f: 0 }; const b = { x: b0.x * pm.a + pm.e, y: b0.y * pm.d + pm.f, width: b0.width * pm.a, height: b0.height * pm.d }; const [ax0, ay0] = anc(t); const ax = ax0 * pm.a + pm.e, ay = ay0 * pm.d + pm.f;   /* 在群組 transform 裡的字：換到整張圖的座標再判斷撞不撞 */ const hasA = t.hasAttribute('data-ax'); return { t, b, ax, ay, pm, hasA, model: t.hasAttribute('data-model'), near: t.hasAttribute('data-near'), mid: t.getAttribute('data-near') === '2', base: t.hasAttribute('data-loose') ? avg(b) /* 寫在色塊上的字（亮面、灰面）：只能待在同一塊顏色裡，換到隔壁那塊就標錯了 */ : null, ox: +t.getAttribute('x') || 0, oy: +t.getAttribute('y') || 0, dx: 0, dy: 0, col: colOf(t) }; });
    const tolOf = b => Math.max(4, Math.min(b.width * b.height * .03, b.height * .5)); const content = cb; const GAPL = 4;
    /* lim：目前最好的分數。分數只會往上加，超過就不用算完（結果一樣，整張粗掃快很多） */
    const OVER = { c: 1e18, ink: 1e9, ov: 1e9, bad: true };
    const cost = (it, dx, dy, others, lim) => { lim = lim == null ? 1e18 : lim; let c = Math.hypot(dx, dy) * .6; if (c >= lim) return OVER; const b = { x: it.b.x + dx, y: it.b.y + dy, width: it.b.width, height: it.b.height };
      let ov = 0, bad = false; const ink = sum(b.x - 2, b.y + b.height * .1 - 2, b.x + b.width + 2, b.y + b.height * .95 + 2); const dark = false; c += ink * 6 + (!it.model && ink > tolOf(b) ? 120 : 0) /* 寧可挪遠一點，也不要線從字中間穿過去 */; if (c >= lim) return OVER; const cr = contrast(it.col, avg(b)); if (cr < 3) { c += (3 - cr) * 400; if (!it.model) bad = true; }
      if (it.base) { const c2 = avg(b), dc = Math.max(Math.abs(c2[0] - it.base[0]), Math.abs(c2[1] - it.base[1]), Math.abs(c2[2] - it.base[2])); if (dc > (Math.min(...it.base) < 200 ? 30 : 60)) { c += 600; bad = true; } }
      if (it.hasA) { const cx = b.x + b.width / 2, cy = b.y + b.height / 2; const dOwn = Math.hypot(Math.max(0, Math.abs(it.ax - cx) - b.width / 2), Math.max(0, Math.abs(it.ay - cy) - b.height / 2));
        // 不能比較靠近「別的」物件（否則會被看成在標別的東西）
        for (const q of smalls) { const qx = q.x + q.width / 2, qy = q.y + q.height / 2; if (Math.hypot(qx - it.ax, qy - it.ay) < 4) continue; const d = Math.hypot(Math.max(0, Math.abs(qx - cx) - b.width / 2 - q.width / 2), Math.max(0, Math.abs(qy - cy) - b.height / 2 - q.height / 2)); if (d + 6 < dOwn) { c += 250; break; } }
        // 引線穿過墨水也扣分
        if (dOwn > 14) { const ex = Math.max(b.x, Math.min(it.ax, b.x + b.width)), ey = Math.max(b.y, Math.min(it.ay, b.y + b.height)); const n = Math.ceil(dOwn / 4); let hits = 0;
          for (let k = 2; k < n - 1; k++) { const x = it.ax + (ex - it.ax) * k / n, y = it.ay + (ey - it.ay) * k / n; hits += sum(x - 1, y - 1, x + 1, y + 1) > 0 ? 1 : 0; } c += hits * 25 + dOwn * .8; } }
      if (fb && (b.x < fb[0] + 2 || b.y < fb[1] + 2 || b.x + b.width > fb[0] + fb[2] - 2 || b.y + b.height > fb[1] + fb[3] - 2)) { c += 5000; bad = true; }
      if (c >= lim) return OVER;
      for (const o of others) { if (o === it) continue; const ob = { x: o.b.x + o.dx - GAPL, y: o.b.y + o.dy - GAPL, width: o.b.width + 2 * GAPL, height: o.b.height + 2 * GAPL };
        const ix = Math.max(0, Math.min(b.x + b.width, ob.x + ob.width) - Math.max(b.x, ob.x)), iy = Math.max(0, Math.min(b.y + b.height, ob.y + ob.height) - Math.max(b.y, ob.y)); c += ix * iy * 8; ov += ix * iy; }
      const grow = Math.max(0, content.x - b.x) + Math.max(0, b.x + b.width - content.x - content.width) + Math.max(0, content.y - b.y) + Math.max(0, b.y + b.height - content.y - content.height); c += grow * 1.5;
      return { c, ink: dark ? 0 : ink, ov, bad }; };
    const cands = it => { const out = [[0, 0]]; const w = it.b.width, h = it.b.height;
      if (it.hasA) { // 以錨點為準的 8 個方位 × 距離
        const cx0 = it.b.x + w / 2, cy0 = it.b.y + h / 2; for (const d of [4, 10, 18, 28, 40, 56, 76]) for (const [ux, uy] of [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]]) {
          const tx = it.ax + ux * (w / 2 + d) , ty = it.ay + uy * (h / 2 + d * .7); out.push([tx - cx0, ty - cy0]); } }
      for (const r of [6, 12, 20, 30, 42, 56, 72, 90]) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; out.push([Math.cos(a) * r, Math.sin(a) * r * .8]); }
      if (it.near) return out.filter(([dx, dy]) => Math.hypot(dx, dy) <= (it.mid ? 90 : 34 + w * .6));
      if (it.model) return out.filter(([dx, dy]) => Math.hypot(dx, dy) <= 64);   // 模型自己放的字：只允許小幅挪動
      return out; };
    const grid = it => { const out = [], w = it.b.width, h = it.b.height; for (let y = ry; y < ry + rh - h; y += 8) for (let x = rx; x < rx + rw - w; x += 8) out.push([x - it.b.x, y - it.b.y]); return out; };   // 整張圖粗掃：近處都被佔滿時也找得到空位
    // 原位就乾淨的字不動（只在真的撞到時才搬）；模型自己放的字容忍碰到線（角度標在扇形裡、原子字母在鍵的端點），兩個字以內的永遠不搬
    const core = it => { const b = it.b; const x0 = b.x + b.width * .12, x1 = b.x + b.width * .88, y0 = b.y + b.height * .3, y1 = b.y + b.height * .85; return [sum(x0, y0, x1, y1), (x1 - x0) * (y1 - y0)]; };
    const okAt0 = (it, r) => { const A = it.b.width * it.b.height; if (r.ov > 0 || r.bad) return false; if (it.model) { const [ci, ca] = core(it); return ci <= Math.max(3, ca * .02); } return r.ink <= tolOf(it.b); };
    for (let pass = 0; pass < 3; pass++) for (const it of items) { let best = null; const placed = pass === 0 ? items.slice(0, items.indexOf(it)) : items;
      const r0 = cost(it, 0, 0, placed); if (okAt0(it, r0) || (it.model && it.t.textContent.trim().length <= 2 && r0.ov === 0 && core(it)[0] <= Math.max(3, core(it)[1] * .05))) { it.dx = 0; it.dy = 0; it.ink = r0.ink > (it.model ? 1e9 : 6) ? r0.ink : 0; continue; }
      for (const [dx, dy] of cands(it)) { const r = cost(it, dx, dy, placed, best && best.c); if (!best || r.c < best.c) best = { ...r, dx, dy }; }
      /* 近處已經有乾淨的位置就不必整張掃（以前每個字都掃整張圖，一張圖要算幾萬次）；近處都被佔滿才粗掃 */
      if (!it.model && !it.near && !(best.ov === 0 && !best.bad && best.ink <= tolOf(it.b))) for (const [dx, dy] of grid(it)) { const r = cost(it, dx, dy, placed, best.c); if (r.c < best.c) best = { ...r, dx, dy }; }
      { const w = yld(); if (w) await w; }
      if ((it.near || it.base && Math.min(...it.base) < 200) && r0.ov === 0 && (best.bad || best.ink > tolOf(it.b))) best = { ...r0, dx: 0, dy: 0 };   /* 旁邊也沒有乾淨的位置：留在原地 */
      it.dx = best.dx; it.dy = best.dy; it.ink = best.ink; }
    for (const it of items) { const t = it.t; if (it.dx || it.dy) { t.setAttribute('x', it.ox + it.dx / (it.pm.a || 1)); t.setAttribute('y', it.oy + it.dy / (it.pm.d || 1)); }
      const nb = { x: it.b.x + it.dx, y: it.b.y + it.dy, width: it.b.width, height: it.b.height };
      const far = Math.hypot(it.ax - (nb.x + nb.width / 2), it.ay - (nb.y + nb.height / 2)) - Math.hypot(nb.width, nb.height) / 2;
      if (it.hasA && (!it.near || it.mid) && far > 14 && Math.hypot(it.dx, it.dy) > 12 && !t.hasAttribute('data-noln')) { const cx = Math.max(nb.x, Math.min(it.ax, nb.x + nb.width)), cy = Math.max(nb.y, Math.min(it.ay, nb.y + nb.height));
        const lx = t.hasAttribute('data-lx') ? +t.getAttribute('data-lx') * it.pm.a + it.pm.e : it.ax, ly = t.hasAttribute('data-ly') ? +t.getAttribute('data-ly') * it.pm.d + it.pm.f : it.ay, ln = el('line', { x1: lx, y1: ly, x2: cx, y2: cy, stroke: '#aaa', 'stroke-width': 1.2 }); if (it.pm.a === 1 && it.pm.d === 1 && !it.pm.e && !it.pm.f) t.parentNode.insertBefore(ln, t); else s.appendChild(ln); }
      if (it.ink > 6) { const bx = Math.round(nb.x + nb.width / 2 - rx), by = Math.round(nb.y - 3 - ry); const q = px(Math.max(0, Math.min(rw - 1, bx)), Math.max(0, Math.min(rh - 1, by))); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke', `rgb(${D[q]},${D[q + 1]},${D[q + 2]})`); t.setAttribute('stroke-width', 5); t.setAttribute('stroke-linejoin', 'round'); SB.issues.push({ kind: 'label-ink', msg: t.textContent.trim().slice(0, 16) }); } }
  }

  /* ---------- 螢幕空間排版：保證不疊、不出框、字夠大 ---------- */
  /* 縮到角落的面板（pin）：12/20 晚 Richard「前一張動畫一閃就消失，來不及看」。
     面板加 "pin":true（或因為放不下被引擎收掉時），不刪掉，改縮小放在右邊一條（窄舞台放上面一條）當參考，最多 2 塊；主畫面只用剩下的區域排。
     同一個 id 再 show 一次、沒寫 pin → 回到主畫面；hide 才真的收掉。 */
  /* ---------- 構圖（12/22 晚）：一個主角＋對齊的側欄 ----------
     以前每一格都重新找「各自最大」的排法：舊卡每次跳到別的位置、卡片只包住內容所以邊都對不齊、一半畫面是空的。
     現在：
     ・主角區固定從左上角開始，最新出現（或正在講）的那張放這裡，最大
     ・其他的排進右邊一欄（直式畫面：由上往下疊），同一欄左右邊切齊、間距固定；已經在欄裡的不動，新加入的接在下面
     ・題目卡橫放在主角下面，和主角同寬，圖不用讓位
     ・卡片填滿自己的格子，內容置中 */
  /* 手機直拿：整個畫面還要再縮成六成四，這裡的 20 像素到手機上才是 13 */
  const PHONE = () => AREA.w < 700 && AREA.h > AREA.w * 1.1, NARK = /^(steps|flow|chain|process|procedure|workflow|timeline|events|history|compare|comparison|versus|vs|stat|stats|table|graph|flowchart|bars|bar|bar_chart|barchart)$/;
  const FLOOR = () => AREA.h < 420 ? 7.5 : 10.5;   /* 整張圖看得到比字大重要：手機橫向很矮，寧可字小一點也不要裁掉半張圖 */
  function compose(items, prev) {
    if (!items.length) return { ok: true, name: '0', res: [] };   /* 這一格只講話、沒有面板（或前面的都收掉了）：以前整段會載入失敗 */
    const A = AREA, g = items.length > 1 && items.some(i => i.cap) ? 28 /* 小標題掛在卡片上緣外面，約 24 像素高：間距要放得下，不然會被上面那張卡片壓到 */ : A.h < 420 ? 12 : 18, fl = FLOOR(), tMin = A.h < 420 ? 11 : 16 /* 輔助文字最小字級 */, land = A.w >= 760 && A.w > A.h * .95 /* 平板直拿（800×1200）也算直式：主角滿寬在上，其他排下面 */, ask = items.length > 1 ? items.find(i => i.ask) : null, fig = items.some(i => !i.ask && !i.txt && i.w < i.h * 2.6), rest = items.filter(i => i !== ask), P2 = 2 * PAD, FGS = rest.filter(i => !i.txt && !i.words).sort((a, b) => b.seq - a.seq), FG0 = FGS.find(i => i.w < i.h * 2.6) || FGS[0] /* 只有扁的圖（拋體＋右邊算式）也算：以前步驟搶走主位，拋體圖的字只剩 7～9 像素 */ /* 這一格真正的圖（曲線、地圖、電路）：步驟、對照表這類整理用的不可以搶它的位置 */; let best = null;
    const ph9 = PHONE(); let HERO = 0; const alts = it => [it.alt, HERO && it !== HERO && !it.fresh && !it.focus && it.only].filter(Boolean);   /* only＝縮到旁邊時只留圖、不帶那一欄算式 */
    const fit1 = (it, w, h, cap) => Math.min((w - P2) / it.w, (h - P2) / it.h, Math.max(.2, cap / it.minF)), F = (it, s) => s * it.minF;
    /* 同一張圖有兩種排法（圖旁邊放式子／圖下面放式子）：框給定以後用字比較大的那一種。這裡回傳的倍率換算成原本那張的字級，版型之間才能比 */
    const fit = (it, w, h, cap) => { const s = fit1(it, w, h, cap); return h > 1e8 ? s : alts(it).reduce((m, q) => Math.max(m, fit1(q, w, h, cap) * q.minF / it.minF), s); };
    const inkOf = r => { const w = r.cell.w - P2, h = r.cell.h - P2, al = alts(r.it).find(q => F(q, fit1(q, r.cell.w, r.cell.h, 99)) > F(r.it, fit1(r.it, r.cell.w, r.cell.h, 99)) * 1.05), k = al ? al.w * al.h * (r.s * r.it.minF / al.minF) ** 2 : r.it.w * r.it.h * r.s * r.s; return r.it.flex && w / h > .7 && w / h < 2.8 ? Math.max(k, w * h * .85) /* 曲線圖會照框重畫 */ : Math.min(k, w * h); }, sideOf = (a, b) => a.x + a.w <= b.x + 2 ? 'L' : b.x + b.w <= a.x + 2 ? 'R' : a.y < b.y ? 'U' : 'D';
    const wasRail = it => prev && (prev[it.id] || it.took && prev[it.took] || {}).rail /* 接手的卡片也站原來那一格 */, py = it => { const q = prev && (prev[it.id] || it.took && prev[it.took]); return q ? q.cell.y * 3 + q.cell.x : 1e6; };
    const add = (name, res, bonus) => { let sc = bonus || 0, ok = true; res.forEach(r => { const it = r.it, f = F(it, r.s), hot = it.fresh || it.focus; if (r.hero) { sc += 1.7 * Math.log(Math.min(f / 18, 2.4)) + (it.fresh ? FG0 && FG0 !== it ? .3 : it === FG0 && FGS.length > 1 ? 3.4 /* 正在講的新圖一定最大，舊圖讓到旁邊；寧可多搬一次（12/26 監督） */ : 1.2 : 0) /* 有真正的圖時，新來的文字或小圖表不因為新就搶主位 */ + (it.focus ? .8 : 0) - (it.txt && !r.left && (fig || FG0) ? (ask ? 3.2 : 1.6) /* 問問題的那一格，看的是圖，不是放大的式子 */ : it.words && FG0 && FG0 !== it ? 3 : FG0 && FG0 !== it && it.w > it.h * 2.6 ? 1.3 /* 又扁又寬的（刻度尺、一排流程）放大只是多出空白：高的圖當主角，它縮成一條 */ : 0) + .9 * Math.sqrt(Math.min(1, it.w * it.h * r.s * r.s / (A.w * A.h))); if (f < 15.5) { sc -= (15.5 - f) * .5; if (f < (it.txt ? (A.h < 480 ? 12 : 15.4) : it.grp ? fl * .72 /* 三張並排：字小一點也要三張都在 */ : fl)) { ok = false; sc -= 3; } } }
        else if (r.it === ask) { const f2 = /^(rail|dock)ask/.test(name) && f > 9 ? Math.max(f, 18) : f; /* 右欄的題目卡之後會照欄寬重排、字放大 */ sc += Math.log(Math.min(f2 / 18, 1.2)); if (f2 < 14) ok = false; }
        else { sc += (hot ? 1 : .5) * Math.log(Math.min(f / 18, 1.7)) - (r.left ? 0 : .5) * (1 - it.w * it.h * r.s * r.s / Math.max(1, (r.cell.w - P2) * ((r.room || r.cell.h) - P2))) - (hot && f < 16 ? (16 - f) * .3 : 0) - (hot && f < 24 ? (24 - f) * .1 : 0); const tx = it.txt || r.left || it.words; if (!hot) sc -= tx ? Math.max(0, tMin - f) * .25 : Math.max(0, 11 - f) * .1; if (hot && f < 13) ok = false; if (!hot && f < (it.txt || r.left ? tMin * .84 : it.words ? 9 : 6.5)) ok = false; }
        /* 新來的只是文字、算式、題目：剛才的主圖繼續當主圖。以前縮到旁邊的老圖會忽然又放大，忽小忽大（12/26 監督） */ if (r.hero && !it.fresh && !it.focus && !it.txt && !it.words && prev && prev[it.id] && prev[it.id].rail && FGS.every(o => !o.fresh) && FGS.some(o => o !== it && prev[o.id] && !prev[o.id].rail)) sc -= 2.4;
        if (it === FG0 && !r.hero) { const fh = it.h * r.s; sc -= Math.max(0, 12 - f) * .35 + (it.w < it.h * 2.6 ? Math.max(0, .3 - fh / A.h) * 6 : 0); }   /* 圖當配角時也要讀得到：刻度字 12px、高度三成以下扣分 */
        const q = prev && prev[it.id]; if (q) { const d = Math.hypot(q.cell.x - r.cell.x, q.cell.y - r.cell.y), ds = Math.abs(Math.log(q.s / r.s)); sc -= 1.8 * Math.min(1, d / 500) + .8 * Math.min(1, ds) + (d > 2 ? .12 : 0) + 1.5 * (q.rail ? 0 : Math.max(0, Math.log(q.s / r.s) - .1)) /* 主圖不要一加東西就整張縮小、搬家（12/27 模型回饋：兩個模型每一課都抱怨） */; if (it.flex) sc -= 1.1 * Math.min(1, Math.max(0, Math.abs(Math.log(q.cell.w / q.cell.h * r.cell.h / r.cell.w)) - .15)); /* 曲線圖的框忽然變扁或變高，同一條曲線看起來就像換了一條 */ } });
      /* 同一把尺（12/26）：每個版型都看「內容真的占了畫面多少」和「老的卡片有沒有左右、上下對調」。以前只有側欄會扣空白，下排不扣，圖常被文字擠成一小條 */
      let use = 0; for (const r of res) use += inkOf(r); sc += 2.4 * use / (A.w * A.h); const f0 = FG0 && res.find(r => r.it === FG0); if (f0) sc -= 4.5 * Math.max(0, (res.length > 2 ? .4 : .5) - Math.sqrt(inkOf(f0) / (A.w * A.h)));
      if (f0) { const ff = F(FG0, f0.s), mx = Math.max(0, ...res.filter(r => r !== f0).map(r => F(r.it, r.s))); if (ff < 12 && mx > ff * 1.5) sc -= (12 - ff) * .5; if (land && A.h >= 560 && f0.hero && !FG0.flex && ff < 18) sc -= (18 - ff) * .3; /* 主圖的字也有下限，和側欄、題目同一把尺（平板再縮成七成後約 12.6）：低於 18 就把高度從舊卡拿回來。曲線圖會照框重畫、字不會變小，不用算 */ }   /* 圖上的字小到看不清，旁邊的文字卡卻很大：先把地方讓給圖 */
      if (prev) for (let i = 0; i < res.length; i++) for (let j = i + 1; j < res.length; j++) { const a = prev[res[i].it.id], b = prev[res[j].it.id]; if (a && b && sideOf(a.cell, b.cell) !== sideOf(res[i].cell, res[j].cell)) sc -= res[i].it.fresh || res[j].it.fresh ? .35 : 1; }
      if (ph9) for (const r of res) { const f = F(r.it, r.s); if (r.it !== ask && f < 19) sc -= (19 - f) * (r.it.words || r.it.txt ? .22 : r.it.flex ? .07 : .14) + (r.it.flex ? 0 : Math.max(0, 13 - f) * .3); }
      /* 題目是這一刻最重要的字（平板上這張畫面會再縮到七成左右）：側欄裝不下「題目 26、其他卡片的字 18」就扣分，讓題目改放主圖下面（12/26 監督抓到題目只剩 14 像素） */
      if (ask && land && A.h >= 560 && /ask/.test(name)) { const q = res.find(r => r.it === ask), col = res.filter(r => r !== q && !r.hero && Math.abs(r.cell.x - q.cell.x) < 3), TW = (ask.w - 150) * Math.max(1, Math.round((ask.h - 44) / 40.6)) * 26 / 28, need = Math.ceil(TW / Math.max(80, q.cell.w - 76)) * 38 + 116 + col.reduce((a, r) => a + r.it.h * Math.min(Math.max(18, prev && prev[r.it.id] && !r.it.fresh ? Math.min(26, F(r.it, prev[r.it.id].s)) * .92 : 0) /* 已經在側欄的卡：字不可以因為題目擠進來就縮掉一成以上 */ / F(r.it, 1), (r.cell.w - P2) / r.it.w) + P2 + g, 0); if (col.length && need > A.h) sc -= 2.5 + 6 * (need / A.h - 1); }
      if (!ok) sc -= 50; if (!best || sc > best.sc) best = { sc, ok, name, res: res.map(r => ({ id: r.it.id, cell: r.cell, s: r.s, fill: true, rows: name === 'rows' || name === 'keep' && !!(prev[r.it.id] || r.it.took && prev[r.it.took] || {}).rows, left: (r.left || !r.hero && r.it.txt) && !r.it.tex && !r.it.words && !(res.some(q => !q.it.txt) && r.it.w * r.s < (r.cell.w - P2) * .6) /* 12/25：滿寬的圖下面一張短卡片靠左，右半邊會空一整片 → 式子一律置中；短文字和圖排在一起時也置中 */, strip: r.strip, ak: r.it === ask, rail: !r.hero && r.it !== ask, pin: !r.hero && r.it !== ask && !r.it.fresh && !r.it.focus })) }; };
    if (items.length === 1 && items[0].txt) { const it = items[0], s = fit(it, A.w * .92, A.h * .8, it.tex ? (land ? 64 : 48) : land ? 54 : 42);   /* 整個畫面只有這一句：字放大到像板書，不是中間一張小紙條 */ if (F(it, s) >= MIN_FONT * .98) { const h = Math.min(A.h, it.h * s + P2 * 1.6), w = Math.min(A.w, Math.max(land ? A.w * .56 : A.w, it.w * s + P2 * 1.6)); if (h < A.h * .8) return { ok: true, name: '1', res: [{ id: it.id, cell: { x: A.x + (A.w - w) / 2, y: A.y + (land ? Math.min((A.h - h) * .32, A.h * .2) : 0), w, h }, s, fill: true }] }; } }   /* 只有一張短文字卡：框貼著內容，不撐成整面空白 */
    if (items.length === 1) { const it = items[0], s = fit(it, A.w, A.h, it.words ? 40 /* 步驟、時間軸、對照單獨一張：字不用大到像標語 */ : 46);   /* 一開始放太大，下一格多一塊就整張縮一半（12/27 模型回饋） */
      if (!land && it.h * s < A.h * .5 && F(it, s) >= MIN_FONT * .98) { const h = it.flex ? Math.max(it.h * s + P2 * 2.4, Math.min(A.h * .72, A.w)) /* 座標圖會照框重畫：給它接近正方形的框，下半面不空著 */ : Math.max(A.h * .34, it.h * s + P2 * 2.4); return { ok: true, name: '1', res: [{ id: it.id, cell: { x: A.x, y: A.y, w: A.w, h }, s, fill: true }] }; }   /* 直式只有一張扁的圖：框跟著圖的高度、放在上面，下一張接在它下面，不用整張搬家 */
 return { ok: F(it, s) >= MIN_FONT * .98, name: '1', res: [{ id: it.id, cell: { ...A }, s, fill: true }] }; }
    /* 一欄裡各張的高度：照內容給，放不下時先縮舊的 */
    const heights = (L, w, H, cap) => { const need = L.map(it => it.h * fit(it, w, 1e9, cap(it)) + P2);
      /* 平板側欄：橫排縮進來字會小到看不清、直排那一份字明顯比較大，欄裡也還有高度 → 一開始就照直排要的高度留，不要等下一格才換 */
      if (A.w >= 900 && A.h >= 560) L.forEach((it, i) => { if (!it.alt || it.fresh || !/^(compare|comparison|versus|vs)$/.test(it.kd)) return; const f0 = it.minF * fit(it, w, 1e9, cap(it)), sa = Math.min((w - P2) / it.alt.w, 24 / it.alt.minF), left = H - g * (L.length - 1) - need.reduce((a, b, j) => a + (j === i ? 0 : b), 0), s9 = Math.min(sa, (left - P2) / it.alt.h); if (f0 < 19 && s9 * it.alt.minF > f0 * 1.2) need[i] = it.alt.h * s9 + P2; });
      const tot = need.reduce((a, b) => a + b, 0), room = H - g * (L.length - 1); if (tot <= room) return need; const hot = L.map(it => it.fresh || it.focus), hs = need.reduce((a, n, i) => a + (hot[i] ? n : 0), 0), cold = tot - hs, forCold = Math.max(room - hs, Math.min(cold, room * .3)); return need.map((n, i) => hot[i] ? n * Math.min(1, (room - (cold ? forCold : 0)) / hs) : n * forCold / cold); };
    /* 幾張都是文字卡（名詞、重點、式子、一排步驟）：沒有誰是主圖 → 照出現順序由上往下排，字靠左切齊。
       放得下就一列一張；會縮到看不清時改成一列兩張；框的寬度跟著內容走，右邊不留一大片空白 */
    if (rest.length > 1 && rest.filter(i => i.txt).length >= rest.length - 1 && rest.every(i => i.txt || i.w > i.h * 2.6) && !rest.some(i => i.pinReq)) { const O = rest.slice().sort((a, b) => a.ord - b.ord || a.seq - b.seq), hot = O.find(i => i.fresh) || O.reduce((a, b) => b.seq > a.seq ? b : a), cap = it => (it.fresh || it.focus ? 60 : 48) * (land ? 1 : .72);
      const packs = [[]]; O.forEach(it => { const n = packs.length; for (let q = 0; q < n; q++) { const P = packs[q], l = P[P.length - 1]; if (land && l && l.length === 1) packs.push([...P.slice(0, -1), [l[0], it]]); P.push([it]); } });
      const ah = ask ? ask.h * fit(ask, A.w, A.h * .3, 34) + P2 : 0;
      for (const rows of packs) { const room = A.h - (ask ? ah + g : 0) - g * (rows.length - 1), ws = rows.map(R => { if (R.length < 2) return [A.w]; const n = R.map(it => it.w * fit(it, A.w * .62, 1e9, cap(it)) + P2 + 28), t = n[0] + n[1], a = Math.max(.36, Math.min(.64, n[0] / t)); return [(A.w - g) * a, (A.w - g) * (1 - a)]; });
        const ndAt = q => rows.map((R, i) => Math.max(...R.map((it, j) => it.h * fit(it, ws[i][j], 1e9, Math.min(cap(it), q * (it === hot ? 1.5 : 1) * (it.tex ? .7 : 1))) + P2))); let nd = ndAt(99);
        if (nd.reduce((a, b) => a + b, 0) > room) { let lo = 6, hi = 60; for (let z = 0; z < 14; z++) { const m = (lo + hi) / 2; if (ndAt(m).reduce((a, b) => a + b, 0) > room) hi = m; else lo = m; } nd = ndAt(lo); }   /* 放不下時先縮字最大的那張，讓各張的字差不多大（以前照高度等比例縮：大字卡還是很大，流程圖只剩十幾像素） */
        const tot = nd.reduce((a, b) => a + b, 0), k = Math.min(1.8, room / tot), one = rows.every(R => R.length < 2);
        const nw = one ? Math.max(...O.map((it, i) => it.w * fit(it, A.w, nd[i] * k, cap(it)) + P2 + 28)) : A.w, pw = prev && prev[O[0].id] && prev[O[0].id].rows ? prev[O[0].id].cell.w : 0, W0 = land && one ? (pw >= nw && pw > A.w * .6 ? pw : Math.max(A.w * .62, Math.min(A.w, nw * 1.12))) : A.w, x0 = A.x + (A.w - W0) / 2; let y = A.y, cov = 0, sq = 0; const res = [];
        rows.forEach((R, i) => { const h = nd[i] * k; let x = x0; R.forEach((it, j) => { const w = one ? W0 : ws[i][j], s = fit(it, w, h + .5, cap(it)); cov += it.w * it.h * s * s; if (!it.txt && R.length > 1) sq += Math.max(0, 22 - F(it, s)) * .2; res.push({ it, hero: it === hot, left: true, s, cell: { x, y, w, h } }); x += w + g; }); y += h + g; });
        if (ask) res.push({ it: ask, s: fit(ask, W0, ah + .5, 34), cell: { x: x0, y, w: W0, h: ah } });
        add('rows', res, .9 - sq + 2 * cov / (A.w * A.h) + (O.some(i => prev && prev[i.id] && prev[i.id].rows) ? .4 : 0)); } }
    /* 題目放在圖下面時排成一條：「題目」兩字和題目同一列，字照樣 26 以上，高度只要原本方塊的一半，圖幾乎不用縮（12/27） */
    const strip = (w, h) => { if (!ask || !ask.tw || !land || A.h < 560) return null; const z = PHONE() ? 22 : 27, k = z / 28, inn = (w - P2) / k - 150; if (inn < 300) return null; const n = Math.ceil(ask.tw * 1.03 / inn), hh = (n * 40.6 + 52) * k + P2; return n > 3 || hh > h * .3 ? null : { s: z / ask.minF, h: hh }; };
    /* 同一組的圖：一樣大、排成一列（直拿時上下），看得出是在比較；其他的卡片放下面 */
    { const G9 = rest.filter(i => i.grp), id9 = G9.length && G9[G9.length - 1].grp, Q = G9.filter(i => i.grp === id9), oth = rest.filter(i => !Q.includes(i)); if (Q.length > 1 && !(oth.some(i => i.fresh && !i.txt && !i.words))) { const top9 = Q.some(i => i.cap) ? 24 : 0 /* 標題寫在卡片上面：留位置，不要貼到大標題 */, row = (A.w > A.h * .95 || Q.every(i => i.h > i.w * 1.3) && Q.length < 3) && !(Q.every(i => i.kd === 'cells') && Q.some(i => i.w > i.h * 3.4) /* 一長排的格子：上下疊，字才大、才對得起來 */), n = Q.length, st9 = strip(A.w, A.h), lh = [...oth, ask].filter(Boolean).map(it => it === ask && st9 ? st9.h : it.h * fit(it, A.w, A.h * .3, it.fresh || it.focus || it === ask ? 32 : 24) + P2), H9 = A.h - top9, room = Math.max(H9 * .55, H9 - lh.reduce((a, b) => a + b + g, 0)), k9 = lh.length ? Math.min(1, (H9 - room - g * lh.length) / lh.reduce((a, b) => a + b, 0)) : 1, cw = row ? (A.w - g * (n - 1)) / n : A.w, ch = row ? room : (room - g * (n - 1)) / n; let ss = Q.map(it => fit(it, cw, ch, 46)); if (new Set(Q.map(i => i.kd)).size === 1 && Q.every(i => !i.alt)) { const m = Math.min(...ss); ss = ss.map(x => Math.min(x, m * (Q[0].kd === 'bars' ? 1 : 1.12))); }
        let y = A.y + top9 + room + g; const res = Q.map((it, i) => ({ it, hero: 1, s: ss[i], cell: { x: A.x + (row ? i * (cw + g) : 0), y: A.y + top9 + (row ? 0 : i * (ch + g)), w: cw, h: ch } })); [...oth, ask].filter(Boolean).forEach((it, i) => { const h = it === ask && st9 ? st9.h : lh[i] * k9; res.push({ it, s: it === ask && st9 ? st9.s : fit(it, A.w, h + .5, 32), strip: it === ask && st9 ? 1 : 0, cell: { x: A.x, y, w: A.w, h } }); y += h + g; }); add('group', res, 6);
        /* 旁邊多一張高的小圖（長條）：放下面會太扁、整組就被拆開重排，正在講的那張還會跑到另一邊 → 放右欄，那一組照樣左右並排、順序不變 */
        if (land && row && oth.length === 1 && oth[0].w < oth[0].h * 1.8) for (const r of [.22, .28, .34]) { const rw = Math.round((A.w - g) * r), lw = A.w - g - rw, hA = ask ? (st9 ? st9.h : ask.h * fit(ask, A.w, A.h * .3, 32) + P2) + g : 0, h = H9 - hA, O = oth[0]; for (const st of n === 2 ? [0, 1] : [0]) { const w = st ? lw : (lw - g * (n - 1)) / n, h1 = st ? (h - g) / 2 : h, s2 = Q.map(it => fit(it, w, h1, 46)), m = Math.min(...s2);
          add('groupR' + (st ? 'S' : '') + r, [...Q.map((it, i) => ({ it, hero: 1, s: Math.min(s2[i], m * 1.12), cell: { x: A.x + (st ? 0 : i * (w + g)), y: A.y + top9 + (st ? i * (h1 + g) : 0), w, h: h1 } })), { it: O, s: fit(O, rw, h, 32), cell: { x: A.x + lw + g, y: A.y + top9, w: rw, h } }, ...(ask ? [{ it: ask, s: st9 ? st9.s : fit(ask, A.w, hA - g + .5, 32), strip: st9 ? 1 : 0, cell: { x: A.x, y: A.y + top9 + h + g, w: A.w, h: hA - g } }] : [])], 6); } } } }
    /* 試過「平常就先留題目的位置、圖不縮放」：蒙眼 40 題輸 33，字變小、四周空比換格縮一點更難看（12/28） */
    /* 沿用上一格的框（12/27 模型回饋）：畫面上還是同一批圖、只是內容換了 → 框不動；多了題目 → 整組往上收一點，把題目那一條放下面 */
    if (prev && rest.length > 1 && land) { const pv = rest.map(it => prev[it.id] || it.took && prev[it.took]), n9 = Object.keys(prev).filter(k => !(prev[k].ak)).length;
      if (pv.every(q => q && !q.zoom) && n9 === rest.length && pv.some(q => !q.rail)) { const box = pv.map(q => q.cell), y0 = Math.min(...box.map(c => c.y)), y1 = Math.max(...box.map(c => c.y + c.h)), put = (k, extra, b) => add('keep', [...rest.map((it, i) => { const c = { ...box[i], y: y0 + (box[i].y - y0) * k, h: box[i].h * k }; return { it, hero: pv[i].rail ? 0 : 1, s: fit(it, c.w, c.h, pv[i].rail ? (it.fresh || it.focus ? 34 : 27) * (it.tex ? 1.3 : 1) : 50), cell: c }; }), ...extra], b + (rw9 ? 1.6 : 0)), rw9 = pv.some(q => q.rows), pa = ask && prev[ask.id];
        if (!ask && y1 - y0 > A.h * .8) put(1, [], .5); else if (ask && pa) put(1, [{ it: ask, s: fit(ask, pa.cell.w, pa.cell.h, 34), cell: { ...pa.cell }, strip: pa.strip }], .5);
        else if (ask) { const st = strip(A.w, A.h); if (st) put((A.h - st.h - g) / Math.max(y1 - y0, A.h - st.h - g), [{ it: ask, s: st.s, strip: 1, cell: { x: A.x, y: A.y + A.h - st.h, w: A.w, h: st.h } }], .3); } } }
    const heroes = rest.filter(i => !i.pinReq); (heroes.length ? heroes : rest).forEach(hero => { HERO = hero; const L = rest.filter(i => i !== hero).sort((a, b) => (wasRail(b) ? 1 : 0) - (wasRail(a) ? 1 : 0) || py(a) - py(b) || a.seq - b.seq), rc = it => (it.fresh || it.focus ? 34 : 27) * (it.tex ? 1.3 : 1);
      const withAsk = (x, y, w, h, put) => { if (!ask) return put(h, []); const st = strip(w, h); if (st) return put(h - st.h - g, [{ it: ask, s: st.s, strip: 1, cell: { x, y: y + h - st.h, w, h: st.h } }]); const sa = fit(ask, w, h * (!land && L.length ? .36 : .45), !land && L.length ? 23 : 27) /* 直式：題目字小一點，正在問的那張圖才看得清楚 */, ah = ask.h * sa + P2; put(h - ah - g, [{ it: ask, s: sa, cell: { x, y: y + h - ah, w, h: ah } }]); };
      const side = !land && A.h < 480 && A.w >= 480 && A.w > A.h * 1.2;   /* 平板並排、手機橫放：格子又矮又寬，左右並排也要考慮（以前只會上下疊，第三塊放不下就把圖收掉） */
      if (land || side) {
        if (!L.length && ask && land && (hero.w < hero.h * 2.6 && !hero.txt && !hero.words /* 寬一點的圖也比比看：滴定、單擺放在題目上面會被壓成一小張 */ || A.h < 480 /* 手機橫放：題目放下面會把圖壓成一小條 */)) for (const r of [.34, .4, .46]) { const rw = Math.round((A.w - g) * r), hw = A.w - g - rw, sa = fit(ask, rw, A.h * .7, 27), ah = ask.h * sa + P2; add('soloask' + r, [{ it: hero, hero: 1, s: fit(hero, hw, A.h, 54), cell: { x: A.x, y: A.y, w: hw, h: A.h } }, { it: ask, s: sa, cell: { x: A.x + hw + g, y: A.y + (A.h - ah) / 2, w: rw, h: ah } }], A.h < 480 ? 1 : .1); }   /* 高的圖＋題目：題目放右邊，圖不用變矮 */
        if (!L.length) { if (land) withAsk(A.x, A.y, A.w, A.h, (h, extra) => add('solo', [{ it: hero, hero: 1, s: fit(hero, A.w, h, 54), cell: { x: A.x, y: A.y, w: A.w, h } }, ...extra])); if (land) return; }
        if (L.length) for (const r of L.length === 1 ? [.28, .34, .4, .5, .58] : [.28, .34, .4, .48]) { const rw = Math.round((A.w - g) * r), hw = A.w - g - rw, hs = heights(L, rw, A.h, rc); let y = A.y; const tot = hs.reduce((a, b) => a + b, 0) + g * (L.length - 1); if (land && L.length === 1 && !L[0].flex && tot < A.h * .62) hs[0] = tot * 1.12; /* 旁邊只有一張扁的卡：卡片高度跟著內容走。以前先撐滿整欄、下一格又縮回來，空一大片 */ else if (tot > A.h * (land ? .5 : .72) || land && L.length === 1) hs.forEach((v, i) => { hs[i] = v + (A.h - tot) * v / (tot - g * (L.length - 1)); }); const rail = L.map((it, i) => { const c = { x: A.x + hw + g, y, w: rw, h: hs[i] }; y += hs[i] + g; return { it, s: fit(it, rw, hs[i] + .5, rc(it)), cell: c, room: land && L.length === 1 ? A.h : 0 /* 卡片下面空出來的也算空白 */ }; });
          /* 題目卡放進右欄最下面：主圖維持原來的大小（以前一律塞在主圖下面，正在問的那張圖反而縮成六成，右下角卻空著） */
          if (ask && land) { const sa = fit(ask, rw, A.h * .45, 27), ah = ask.h * sa + P2, H2 = A.h - ah - g, h2 = heights(L, rw, H2, rc); let y7 = A.y; const rl = L.map((it, i) => { const c = { x: A.x + hw + g, y: y7, w: rw, h: h2[i] }; y7 += h2[i] + g; return { it, s: fit(it, rw, h2[i] + .5, rc(it)), cell: c }; }); add('railask' + r, [{ it: hero, hero: 1, s: fit(hero, hw, A.h, 50), cell: { x: A.x, y: A.y, w: hw, h: A.h } }, ...rl, { it: ask, s: sa, cell: { x: A.x + hw + g, y: y7, w: rw, h: ah } }], .3); }
          /* 新的圖是主角、舊的本來就在左邊：舊的原地縮小，新的從右邊空出來的地方出現，誰都不用橫越畫面 */
          if (land && !ask && L.length === 1 && hero.fresh && !(prev && prev[hero.id]) && prev && prev[L[0].id] && prev[L[0].id].cell.x < A.x + 4) add('railL' + r, [{ it: hero, hero: 1, s: fit(hero, hw, A.h, 50), cell: { x: A.x + rw + g, y: A.y, w: hw, h: A.h } }, ...rail.map(q => ({ ...q, cell: { ...q.cell, x: A.x, y: A.y } }))], L.some(i => !i.txt && !i.words && i.w > i.h * 5) && tot < A.h * .6 && A.h >= 480 ? -2.4 /* 陣列、數線這種一長條的：縮進側欄只剩一小排 */ : L.some(i => !i.txt && !i.words && i.w > i.h * 3) && tot < A.h * .6 ? -.9 : 0);
          /* 主圖已經在右邊、老圖在左邊：再加一行算式或題目時，算式、題目接在左邊那一欄，主圖原地不動。以前只有「主圖在左」一種排法，老圖因此又被放大 */
          if (land && prev && !hero.fresh && prev[hero.id] && !prev[hero.id].rail && prev[hero.id].cell.x > A.x + 4 && L.some(i => prev[i.id] && prev[i.id].cell.x < A.x + 4)) { const sa = ask ? fit(ask, rw, A.h * .45, 27) : 0, ah = ask ? ask.h * sa + P2 : 0, h2 = heights(L, rw, ask ? A.h - ah - g : A.h, rc), t2 = h2.reduce((a, b) => a + b, 0) + g * (L.length - 1) + (ask ? ah + g : 0), ex = Math.max(0, A.h - t2) / L.length; let y8 = A.y; const rl = L.map((it, i) => { const h = h2[i] + ex, c = { x: A.x, y: y8, w: rw, h }; y8 += h + g; return { it, s: fit(it, rw, h + .5, rc(it)), cell: c }; });
            add((ask ? 'railaskR' : 'railR') + r, [{ it: hero, hero: 1, s: fit(hero, hw, A.h, 50), cell: { x: A.x + rw + g, y: A.y, w: hw, h: A.h } }, ...rl, ...(ask ? [{ it: ask, s: sa, cell: { x: A.x, y: y8, w: rw, h: ah } }] : [])], .6);
            /* 側欄放不下大一點的題目時：題目放在主圖下面，主圖還在右邊、側欄不動 */
            if (ask && A.h >= 560) { const sb = fit(ask, hw, A.h * .3, 30), ab = ask.h * sb + P2, h3 = heights(L, rw, A.h, rc), t3 = h3.reduce((a, b) => a + b, 0) + g * (L.length - 1), e3 = Math.max(0, A.h - t3) / L.length; let y9 = A.y; const r3 = L.map((it, i) => { const h = h3[i] + e3, c = { x: A.x, y: y9, w: rw, h }; y9 += h + g; return { it, s: fit(it, rw, h + .5, rc(it)), cell: c }; });
              add('railRlow' + r, [{ it: hero, hero: 1, s: fit(hero, hw, A.h - ab - g, 50), cell: { x: A.x + rw + g, y: A.y, w: hw, h: A.h - ab - g } }, ...r3, { it: ask, s: sb, cell: { x: A.x + rw + g, y: A.y + A.h - ab, w: hw, h: ab } }], .6); } }
          withAsk(A.x, A.y, hw, A.h, (h, extra) => add('rail' + r, [{ it: hero, hero: 1, s: fit(hero, hw, h, 50), cell: { x: A.x, y: A.y, w: hw, h } }, ...rail, ...extra], L.some(i => !i.txt && !i.words && i.w > i.h * 5) && tot < A.h * .6 && A.h >= 480 ? -2.4 /* 陣列、數線這種一長條的：縮進側欄只剩一小排 */ : L.some(i => !i.txt && !i.words && i.w > i.h * 3) && tot < A.h * .6 ? -.9 : 0)); }   /* 扁長的圖塞進右欄會縮得很小、下面又空一大片 → 改放主角下方一整排 */
        /* 又寬又扁的主角或配角（一排步驟、長式子）：主角用整個寬度，其他排在下面一列 */
        if (land) for (const r of [.24, .32, .42, .5]) withAsk(A.x, A.y, A.w, A.h, (h, extra) => { const hn = hero.h * fit(hero, A.w, 1e9, 50) + P2, dh = Math.round(Math.max((h - g) * r, Math.min((h - g) * .56, h - g - hn * 1.2))), hh = h - g - dh, nd = L.map(it => it.w * fit(it, 1e9, dh, rc(it)) + P2), tot = nd.reduce((a, b) => a + b, 0), room = A.w - g * (L.length - 1), k = room / tot; let x = A.x;
          add('dock' + r, [{ it: hero, hero: 1, s: fit(hero, A.w, hh, 50), cell: { x: A.x, y: A.y, w: A.w, h: hh } }, ...L.map((it, i) => { const w = nd[i] * k, c = { x, y: A.y + hh + g, w, h: dh }; x += w + g; return { it, s: fit(it, w, dh, rc(it)), cell: c }; }), ...extra]); });
        /* 下面已經有一排卡片時出題：題目放到圖的右邊，下面那排不動。以前整排被趕到右欄，跟題目半路對穿 */
        if (land && ask && L.length) for (const r of [.32, .38, .44, .5]) { const H = A.h, hn = hero.h * fit(hero, A.w, 1e9, 50) + P2, dh = Math.round(Math.max((H - g) * r, Math.min((H - g) * .56, H - g - hn * 1.2))), hh = H - g - dh, nd = L.map(it => it.w * fit(it, 1e9, dh, rc(it)) + P2), k = (A.w - g * (L.length - 1)) / nd.reduce((a, b) => a + b, 0);
          for (const q of [.32, .4]) { const rw = Math.round((A.w - g) * q), hw = A.w - g - rw, sa = fit(ask, rw, hh, 27), ah = Math.min(hh, ask.h * sa + P2); let x = A.x; add('dockask' + r, [{ it: hero, hero: 1, s: fit(hero, hw, hh, 50), cell: { x: A.x, y: A.y, w: hw, h: hh } }, ...L.map((it, i) => { const w = nd[i] * k, c = { x, y: A.y + hh + g, w, h: dh }; x += w + g; return { it, s: fit(it, w, dh, rc(it)), cell: c }; }), { it: ask, s: sa, cell: { x: A.x + hw + g, y: A.y + (hh - ah) / 2, w: rw, h: ah } }], .1); } }
      }
      /* 矮的格子（平板並排）：照「縮完後字一樣大」分高度，不是照原本高度等比例縮——不然長條圖的字剩十像素、公式卻很大（B70） */
      { const O = rest.slice().sort((a, b) => a.ord - b.ord || a.seq - b.seq); if (A.h < 640 && O.length > 1 && hero === O[O.length - 1]) { const rA = A.h - g * (O.length - 1 + (ask ? 1 : 0)), at = q => O.map(it => it.h * fit(it, A.w, 1e9, Math.min(46, q * (it.tex ? .62 /* 式子量到的最小字是下標，本文大約是它的 1.6 倍 */ : it.txt ? 1.2 : 1))) + P2), ha = q => ask ? ask.h * fit(ask, A.w, 1e9, Math.min(27, Math.max(15, q * 1.3))) + P2 * .8 : 0, tt = q => at(q).reduce((a, b) => a + b, 0) + ha(q); let lo = 5, hi = 60; for (let z = 0; z < 14; z++) { const m = (lo + hi) / 2; if (tt(m) > rA) hi = m; else lo = m; } const hs2 = at(lo), aH = ha(lo), ex = Math.max(0, rA - aH - hs2.reduce((a, b) => a + b, 0)) / O.length; let y6 = A.y;
        const res = O.map((it, i) => { const c = { x: A.x, y: y6, w: A.w, h: hs2[i] + Math.min(ex, hs2[i] * .5) }; y6 += c.h + g; return { it, hero: it === hero, s: fit(it, A.w, c.h + .5, 46), cell: c }; }); if (ask) res.push({ it: ask, s: fit(ask, A.w, aH, 27), cell: { x: A.x, y: y6, w: A.w, h: aH } }); add('even', res, .9); } }
      if (!land) {
        /* 直式：照出現順序由上往下，每張都是整個寬度；主角拿剩下的高度 */
        withAsk(A.x, A.y, A.w, A.h, (h, extra) => { const O = rest.slice().sort((a, b) => a.ord - b.ord || a.seq - b.seq), oth = O.filter(i => i !== hero), hn = hero.h * fit(hero, A.w, 1e9, 46) + P2, room = h - g * (O.length - 1), hs = heights(oth, A.w, Math.max(room * .3, room - hn) + g * Math.max(0, oth.length - 1), it => it.fresh || it.focus ? 34 : 24), used = hs.reduce((a, b) => a + b, 0), hh = room - used; let y = A.y;
          add('stack', [...O.map(it => { const H1 = it === hero ? hh : hs[oth.indexOf(it)], c = { x: A.x, y, w: A.w, h: H1 }; y += H1 + g; return { it, hero: it === hero, s: fit(it, A.w, H1 + .5, it === hero ? 46 : it.fresh || it.focus ? 34 : 24), cell: c }; }), ...extra]);
          /* 圖（曲線、地圖、實驗）先分到高度：至少拿到四成，文字和步驟用剩下的；字還看得清楚就用這種 */
          const FG = O.filter(i => !i.txt && !i.words); if (FG.length === 1 && O.length > 1) { const f0 = FG[0], ws = O.filter(i => i !== f0), fh = Math.min(f0.h * fit(f0, A.w, 1e9, 46) + P2, room * .62), hw = heights(ws, A.w, room - Math.max(fh, room * .4) + g * Math.max(0, ws.length - 1), it => it.fresh || it.focus ? 38 : 26), uw = hw.reduce((a, b) => a + b, 0), hf = Math.min(room - uw, fh * 1.25), ex = (room - uw - hf) / ws.length; let y3 = A.y;
            add('figfirst', [...O.map(it => { const j = ws.indexOf(it), H1 = it === f0 ? hf : Math.min(hw[j] + ex, hw[j] * 1.5), c = { x: A.x, y: y3, w: A.w, h: H1 }; y3 += H1 + g; return { it, hero: it === hero, s: fit(it, A.w, H1 + .5, it === f0 ? 46 : it.fresh || it.focus ? 38 : 26), cell: c }; }), ...extra], .8); }
          /* 兩張圖上下疊（電路＋曲線）：照各自「滿寬時要多高」分高度，方的電路不會被塞進扁框縮成一小塊（B67） */
          if (FG.length === 2) { const ws = O.filter(i => !FG.includes(i)), hw = ws.length ? heights(ws, A.w, room * .34, it => it.fresh || it.focus ? 34 : 24) : [], uw = hw.reduce((a, b) => a + b, 0), nd = FG.map(it => Math.min(1.1, it.h / it.w) * A.w), tn = nd[0] + nd[1], flat = nd.map(n => n < A.w * .36), hf = nd.map((n, i) => flat[i] && !flat[1 - i] ? Math.min(n + P2, (room - uw) * .4) : 0); nd.forEach((n, i) => { if (!hf[i]) hf[i] = Math.min(hf[1 - i] && flat[1 - i] ? room - uw - hf[1 - i] : (room - uw) * n / tn, n + P2); }) /* 一張扁的（數線、陣列）＋一張高的：扁的先拿到它要的那一條，字才不會縮掉 */; let y5 = A.y;
            add('figs2', [...O.map(it => { const j = ws.indexOf(it), H1 = j < 0 ? hf[FG.indexOf(it)] : hw[j], c = { x: A.x, y: y5, w: A.w, h: H1 }; y5 += H1 + g; return { it, hero: it === hero, s: fit(it, A.w, H1 + .5, j < 0 ? 46 : it.fresh || it.focus ? 34 : 24), cell: c }; }), ...extra], .7); }
          /* 直拿的平板夠寬：圖在上面滿寬，兩張小卡並排在下面，字才不用縮 */
          if (FG.length === 1 && O.length >= 3) { const f0 = FG[0], ws = O.filter(i => i !== f0), cw = (A.w - g) / 2, rows = []; for (let i = 0; i < ws.length; i += 2) rows.push(ws.slice(i, i + 2)); const rh = rows.map(R => Math.max(...R.map(it => it.h * fit(it, R.length > 1 ? cw : A.w, 1e9, it.fresh || it.focus ? 34 : 26) + P2))), tot = rh.reduce((a, b) => a + b, 0) + g * rows.length, k = Math.min(1, Math.max(h * .58, h - f0.h * fit(f0, A.w, 1e9, 46) - P2) / tot) /* 上面那張是扁的（數線、陣列）：用不到的高度給下面兩張 */, hf = Math.min(h - tot * k, f0.h * fit(f0, A.w, 1e9, 46) * 1.5 + P2); let y4 = A.y + hf + g;
            const rr = rows.flatMap((R, i) => { const o = R.map((it, j) => { const w = R.length > 1 ? cw : A.w, c = { x: A.x + j * (cw + g), y: y4, w, h: rh[i] * k }; return { it, hero: it === hero, s: fit(it, w, rh[i] * k + .5, it.fresh || it.focus ? 34 : 26), cell: c }; }); y4 += rh[i] * k + g; return o; }); add('figpair', [{ it: f0, hero: f0 === hero, s: fit(f0, A.w, hf, 46), cell: { x: A.x, y: A.y, w: A.w, h: hf } }, ...rr, ...extra], .9); }
          if (oth.length > 1) for (const r of [.2, .28, .36, .44]) { const sh = Math.round(room * r), cw = (A.w - g * (oth.length - 1)) / oth.length, y2 = A.y + sh + g; add('strip' + r, [...oth.map((it, i) => ({ it, s: fit(it, cw, sh, 24), cell: { x: A.x + i * (cw + g), y: A.y, w: cw, h: sh } })), { it: hero, hero: 1, s: fit(hero, A.w, h - sh - g, 46), cell: { x: A.x, y: y2, w: A.w, h: h - sh - g } }, ...extra], r > .3 ? -.25 : 0); } });
      } });
    return best;
  }

  /* ---------- 載入分鏡：先全部畫好、排好、檢查（上屏前），再播放 ---------- */
  // 數值交給引擎算：任何字串裡的 {=式子} 或 {=式子|小數位} 由引擎計算後代入（旁白也一樣，保證畫面與旁白一致）
  const HELP = 'let __B=2e6;const {sin,cos,tan,asin,acos,atan,atan2,exp,log,log10,log2,sqrt,cbrt,abs,pow,min,max,round,floor,ceil,hypot,sign,PI,E}=Math,pi=Math.PI,ln=Math.log,deg=x=>x*Math.PI/180,sind=x=>Math.sin(x*Math.PI/180),cosd=x=>Math.cos(x*Math.PI/180),tand=x=>Math.tan(x*Math.PI/180),asind=x=>Math.asin(x)*180/Math.PI,acosd=x=>Math.acos(x)*180/Math.PI,atand=x=>Math.atan(x)*180/Math.PI,fact=n=>{let r=1;for(let i=2;i<=n;i++)r*=i;return r},C=(n,k)=>{let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r},P=(n,k)=>{let r=1;for(let i=0;i<k;i++)r*=n-i;return r},sum=(a,b,f)=>{let r=0;for(let i=a;i<=b&&i-a<1e6;i++){if(--__B<0)throw 0;r+=f(i);}return r},prod=(a,b,f)=>{let r=1;for(let i=a;i<=b&&i-a<1e6;i++){if(--__B<0)throw 0;r*=f(i);}return r};';
  // 整段共用的數值：spec.vars（每格可用 set 改），算式裡直接用名字，前後格、旁白與圖保證是同一個數
  let VARS = '';
  function setVars(obj, base) { const out = { ...(base || {}) }; for (const [k, v] of Object.entries(obj || {})) { if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) { SB.issues.push({ kind: 'calc', msg: '變數名稱只能用英文字母：' + k }); continue; }
      const pre = Object.entries(out).map(([a, b]) => `const ${a}=${b};`).join(''); try { if (typeof v !== 'number' && !exprOk(String(v).replace(/^\{=|\}$/g, '').replace(/\^/g, '**'), new Set(Object.keys(out)))) throw 0; const val = typeof v === 'number' ? v : new Function(HELP + 'return (() => { ' + pre + ' return (' + String(v).replace(/^\{=|\}$/g, '').replace(/\^/g, '**') + '); })();')(); if (typeof val !== 'number' || !isFinite(val)) throw 0; out[k] = val; }
      catch (e) { SB.issues.push({ kind: 'calc', msg: '變數 ' + k + ' 算不出來：' + String(v).slice(0, 60) }); } } return out; }
  let VARSET = new Set();
  const varsSrc = o => { VARSET = new Set(Object.keys(o)); return Object.entries(o).map(([a, b]) => `const ${a}=${b};`).join(''); };
  function calcStr(str) { let out = '', i = 0;
    while (i < str.length) { const j = str.indexOf('{=', i); if (j < 0) { out += str.slice(i); break; } out += str.slice(i, j);
      let d = 1, k = j + 2; for (; k < str.length && d > 0; k++) { if (str[k] === '{') d++; else if (str[k] === '}') d--; } if (d) { out += str.slice(j); break; }
      let body = str.slice(j + 2, k - 1), dg = null; const m = body.match(/\|(\d+)\s*$/); if (m) { dg = +m[1]; body = body.slice(0, m.index); }
      let rep; try { if (!exprOk(body.replace(/\^/g, '**'), VARSET)) throw 0; const val = new Function(HELP + 'return (() => { ' + VARS + ' return (' + body.replace(/\^/g, '**') + '); })();')(); if (typeof val !== 'number' || !isFinite(val)) throw 0; rep = dg != null ? val.toFixed(dg) : (+val.toPrecision(6)).toString(); }
      catch (e) { SB.issues.push({ kind: 'calc', msg: '算式算不出來：' + body.slice(0, 80) }); rep = '（算式錯）'; }
      out += rep; i = k; }
    return out; }
  function calc(v) { if (typeof v === 'string') return v.includes('{=') ? calcStr(v) : v;
    if (Array.isArray(v)) return v.map(calc); if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = calc(v[k]); return o; } return v; }
  // 在面板座標裡找「這一格要看的那一塊」：焦點文字 → 這格新出現的東西 → 沒有就回傳 null
  function regionOf(node, focusTexts, prevNode, allNew) {
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;display:inline-block'; const n = node.cloneNode(true); box.appendChild(n); meas.appendChild(box);
    const r0 = n.getBoundingClientRect(); let els = [];
    const norm = t => String(t).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉⁺⁻₊₋]/g, c => '0123456789012345678901+-+-'['⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉⁺⁻₊₋'.indexOf(c)]).replace(/\*\*|[\s（）()^_{}$\\]|−/g, m => m === '−' ? '-' : '');
    if (focusTexts.length) { const all = [...n.querySelectorAll('text, .texl, td, th, div[data-k], g[data-k]')]; focusTexts.forEach(ft => { const tx = norm(SB.mtPlain ? SB.mtPlain(ft) : ft); const c = all.filter(e => norm(e.textContent).includes(tx)).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (c) els.push(c); }); }
    if (!els.length && prevNode && !allNew) { const old = new Set([...prevNode.querySelectorAll('[data-k]')].map(e => e.getAttribute('data-k'))); els = [...n.querySelectorAll('[data-k]')].filter(e => !old.has(e.getAttribute('data-k')) && !e.parentElement.closest('[data-k]')); }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; els.forEach(e => { const r = e.getBoundingClientRect(); if (!r.width) return; x0 = Math.min(x0, r.left - r0.left); y0 = Math.min(y0, r.top - r0.top); x1 = Math.max(x1, r.right - r0.left); y1 = Math.max(y1, r.bottom - r0.top); });
    box.remove(); return x1 > x0 ? { x: x0 - 20, y: y0 - 20, w: x1 - x0 + 40, h: y1 - y0 + 40 } : null;
  }
  // 顏色可以用中文名：模型在旁白說「藍線」，就在圖上給 color:"藍"，引擎換成調色盤上的藍
  const CN = { '紅': '#d1453b', '橘': '#e0662b', '橙': '#e0662b', '黃': '#d9a400', '綠': '#2e9d55', '青': '#1aa3a3', '藍': '#2f6fd6', '紫': '#8b4fc9', '灰': '#8a8a8a', '黑': '#111111' };
  function cnColor(v) { if (Array.isArray(v)) return v.map(cnColor); if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = (k === 'color' && typeof v[k] === 'string' && CN[v[k].replace(/色$/, '')]) ? CN[v[k].replace(/色$/, '')] : cnColor(v[k]); return o; } return v; }
  /* 數學字型在頁面一打開就先載，不等第一格要用時才載（以前第一格固定多等 300 毫秒）。量尺寸前一定要到齊，否則量出來比實際小 */
  let fontsP = null; const fontsReady = () => fontsP || (fontsP = Promise.race([Promise.all([...document.fonts].filter(f => /KaTeX/.test(f.family)).map(f => f.load().catch(() => 0))), new Promise(r => setTimeout(r, 1500))]).then(() => { SB._fonts = 1; }));
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', fontsReady); else fontsReady();
  /* 流程圖的排版程式第一次跑要多花 0.25 秒（平板）：頁面閒著時先跑一張兩格的小圖暖機，真的要畫流程圖時才不會頓 */
  { const warm = () => { try { new ELK().layout({ id: 'w', layoutOptions: { 'elk.algorithm': 'layered' }, children: [{ id: 'a', width: 9, height: 9 }, { id: 'b', width: 9, height: 9 }], edges: [{ id: 'e', sources: ['a'], targets: ['b'] }] }).catch(() => 0); } catch (e) { } }; if (window.requestIdleCallback) setTimeout(() => requestIdleCallback(warm), 900); }
  /* 真正畫出來的種類：inverting_amplifier 這類名字是猜種類才對到 opamp 的。以前排版直接看原名、查不到就當成文字卡，電路因此搶不到主位、放不下時先被收掉 */
  const RKM = new WeakMap(), RK = c => { if (R[c.kind] || !SB.guessKind) return c.kind; if (!RKM.has(c)) { let q = null; try { q = SB.guessKind(c); } catch (e) { } RKM.set(c, (q && q.kind) || c.kind); } return RKM.get(c); };
  const TXK = /^(card|callout|text|quote|gloss|formula|tex|matrix|derive|example|annotate|annotation|equation|latex|math|eq|definition|concept|keyword|note|list|bullets|points|key_points)$/, STK = /^(steps|flow|chain|process|procedure|workflow)$/, WDK = /^(steps|flow|chain|process|procedure|workflow|compare|table|timeline|check|checklist|stat|stats)$/;
  const BRK = c => /^(bars|bar|bar_chart|barchart|stats_bars|histogram)$/.test(c.kind) && Array.isArray(c.items) && c.items.length >= 2 && c.items.length <= 8;
  const ARK = c => SB.ark && SB.ark(c) || /^(plot|line|line_?chart|linegraph|trend|function|graph2d|parabola|riemann)$/.test(c.kind) && !c.equal;   /* 可以照框重畫長寬比的圖 */
  SB.compile = compile;
  /* ---------- 圖的組合（12/26）----------
     根因：老師想把兩張圖並排、改變前後對照、圖配一張表，會寫成一塊裡面再放圖（compare 的 left／right 是電路、before／after 是曲線、group 的 items）。
           每個元件只會畫自己，裡面的圖被當成文字，畫面只剩兩個空框。
     做法：進排版以前先拆開：一塊變成幾塊真正的圖，標題掛在各自的卡片上，位置、大小、轉場都交給同一套排版（同一組的排成一樣大）。老師只要寫一塊。 */
  const GRP = /^(compare|comparison|versus|vs|before_?after|group|split|side_by_side|pair|panels|combo|combine|row|columns|cols|grid|layout|figures|multi)$/, BOX = o => o && typeof o === 'object' && !Array.isArray(o);
  /* 同一件事只寫一次：卡片小標題和這一格的標題意思一樣就不寫（以前「SR 禁止狀態」上下疊兩行）。只有一張圖時才省，兩張以上要靠小標題分 */
  const bareT = t => String(t || '').replace(/\$|\\[a-z]+|[\s，。、：:（）()「」『』\-–—·.？?！!]/gi, '').toLowerCase();
  SB.sameT = (a, b) => { a = bareT(a); b = bareT(b); if (!a || !b) return false; const [s, l] = a.length < b.length ? [a, b] : [b, a]; return l.includes(s) && s.length >= Math.min(3, l.length) && s.length / l.length > .45; };
  const capOf = (F, id) => { const c = F.cur.get(id) && F.cur.get(id).cap; return c && F.cur.size === 1 && SB.sameT(c, document.getElementById('title').textContent) ? '' : c; };
  const figIn = (q, t) => { if (!BOX(q)) return null; const inn = ['figure', 'fig', 'panel', 'content', 'visual', 'show', 'diagram', 'image'].map(k => q[k]).find(v => BOX(v) && typeof v.kind === 'string'), cap = q.title ?? q.label ?? q.name ?? q.cap ?? t; if (inn) return { ...inn, cap: inn.cap ?? cap }; if (typeof q.kind !== 'string') return null; const o = { ...q }; if (o.cap == null && cap != null) { o.cap = cap; if (o.title === cap) delete o.title; } return o; };
  function parts(p) { if (!BOX(p)) return null; const k = String(p.kind || '').toLowerCase();
    if (GRP.test(k)) { const ends = [['left', 'right'], ['before', 'after'], ['a', 'b'], ['first', 'second']].find(([a, b]) => BOX(p[a]) && BOX(p[b])), list = ends ? [p[ends[0]], p[ends[1]], ends[0] === 'left' && p.middle].filter(Boolean) : [p.items, p.cols, p.columns, p.panels, p.figures, p.children, p.parts, p.cells].find(v => Array.isArray(v) && v.some(BOX)); if (!list) return null; const F = list.map((q, i) => figIn(q, ends && ends[0] === 'before' ? ['改變前', '改變後'][i] : null)); if (F.filter(Boolean).length < 2 || F.length > 4) return null;
      const notes = list.map(q => BOX(q) && !Array.isArray(q.figure) ? (figIn(q) && (q.figure || q.fig || q.panel || q.content || q.visual || q.diagram) ? q.items || q.points : null) : null); const L = F.map((q, i) => q || (typeof list[i] === 'string' ? { kind: 'text', src: [list[i]] } : null)).filter(Boolean), words = q => TXK.test(q.kind) || WDK.test(q.kind), same = L.every(q => !words(q)) && L.length < 4; if (same) L.forEach(q => q._grp = 1); if (p.cap && L[0].cap == null) L[0].cap = p.cap;
      if (notes.some(n => Array.isArray(n) && n.length) && L.length < 3) L.push({ kind: 'compare', cols: list.map((q, i) => ({ title: F[i] && F[i].cap || '', items: notes[i] || [] })) }); return L; }
    /* 圖裡順手附了一張表：圖自己不會畫表的，拆成圖＋表 */
    const t = BOX(p.table) && Array.isArray(p.table.rows) ? p.table : null; if (t && !TXK.test(k) && !WDK.test(k)) { const o = { ...p }; delete o.table; return [o, { kind: 'table', ...t }]; }
    return null; }
  function ungroup(frames) { const kids = new Map(); return frames.map(f => { if (!f || typeof f !== 'object') return f; let hide = [].concat(f.hide || []).map(String), show = f.show, ch = 0; hide = hide.flatMap(id => { const K = kids.get(id); if (!K) return [id]; ch = 1; kids.delete(id); return K; });
      if (BOX(show)) { const out = {}; for (const [id, p] of Object.entries(show)) { const L = parts(p), K = kids.get(id); if (!L) { if (K) { hide.push(...K.slice(1)); kids.delete(id); ch = 1; } out[id] = p; continue; } ch = 1; const ids = L.map((_, i) => i ? id + '~' + (i + 1) : id); if (K) hide.push(...K.filter(x => !ids.includes(x))); kids.set(id, ids); L.forEach((q, i) => { delete q.id; out[ids[i]] = { ...q, ...(q._grp ? { _grp: id } : {}) }; }); } show = out; }
      const focus = kids.size && f.focus ? [].concat(f.focus).map(x => { const s = String(x), i = s.indexOf(':'), K = i > 0 && kids.get(s.slice(0, i)); if (!K) return x; const t = s.slice(i + 1), hit = K.find(id => JSON.stringify(show && show[id] || '').includes(t)); return (hit || K[0]) + ':' + t; }) : f.focus;
      return ch || focus !== f.focus ? { ...f, hide, show, ...(focus ? { focus } : {}) } : f; }); }
  SB.parts = parts;
  SB.load = async function (spec, keep) { SB._spec = spec; { let V = setVars(spec.vars); const fr = (Array.isArray(spec.frames) ? spec.frames : []).map(f => f && typeof f === 'object' ? f : { say: typeof f === 'string' ? f : '' }).map(f => { if (f && f.set) V = setVars(f.set, V); VARS = varsSrc(V); return calc(f); }); VARS = varsSrc(V); spec = { ...spec, title: calc(spec.title), frames: ungroup(fr) }; VARS = ''; } spec = cnColor(spec);
    await fontsReady();
    document.getElementById('title').textContent = spec.title || '';
    const ALT = new Map(); let altN = 0, HOLD = null; const cur = new Map(); let lastLay = null; const touched = new Map(), first = new Map(), PARK = new Map() /* 引擎放不下才收起來的圖 */, ORD = new Map() /* 排版的先後：接手的卡片用被換掉那張的 */, FR = [], prevOf = (id, fi) => { for (let k = fi - 1; k >= 0; k--) if (FR[k].rendered[id]) return FR[k].rendered[id]; return null; };   /* 先排在旁邊、排好才換上去：載入新的一格時，正在播的畫面不用停 */
    for (let fi = 0; fi < spec.frames.length; fi++) {
      const f = spec.frames[fi]; const F = { _j: JSON.stringify(f), say: f.say || '', focus: Array.isArray(f.focus) ? f.focus : f.focus ? [String(f.focus)] : [], fat: Array.isArray(f.fat) ? f.fat : null, states: {}, rendered: {} };
      /* 這格把圖全收掉、卻沒有新的：先留著，等下一格有新東西再收（以前整格空白） */
      let HD = [].concat(f.hide || []).map(String); if (cur.size && !Object.keys(f.show || {}).length && [...cur.keys()].every(k => HD.includes(k))) { HOLD = HD; HD = []; } else if (HOLD && Object.keys(f.show || {}).length) { HD = HD.concat(HOLD); HOLD = null; }
      HD.forEach(id => { cur.delete(String(id)); PARK.delete(String(id)); }); Object.keys(f.show || {}).forEach(id => PARK.delete(id));
      /* 老師沒說要收、是引擎放不下才收起來的圖：這一格只剩題目時放回來，題目才知道在問哪張圖 */
      if (PARK.size) { const nx = [...cur.values(), ...Object.values(f.show || {})].filter(q => q && typeof q === 'object'); if (nx.length && !nx.some(q => q.kind !== 'ask')) { const id = [...PARK.keys()].pop(), q = PARK.get(id); PARK.delete(id); cur.set(id, q.c); F.rendered[id] = q.r; SB.log.push(`f${fi} 放回 ${id}`); } }
      for (let [id, p] of Object.entries(f.show && typeof f.show === 'object' ? f.show : {})) { if (!p || typeof p !== 'object') { if (p == null || p === false) continue; p = { kind: 'text', src: [String(p)] }; SB.issues.push({ kind: 'show-str', panel: id, msg: '面板內容不是物件，改當文字顯示' }); }   /* 模型偶爾把面板寫成一串字（"a":"說明…"）：以前 'cap' in 字串 直接丟錯，整段播放失敗（12/20 上課紀錄） */ const P = { ...p, id }; if (!('cap' in p) && cur.get(id) && cur.get(id).cap && cur.get(id).kind === p.kind) P.cap = cur.get(id).cap;   /* 換了種類＝換了內容，舊標題不留 */ { /* 旁邊已經有一張圖時，一排步驟改成直排：橫排又寬又扁，只能和圖上下疊，圖會被壓到剩一小塊 */ const old = cur.get(id); if (STK.test(P.kind) && AREA.w >= 760 && AREA.w > AREA.h * .95 && (old && STK.test(old.kind) ? old._side : [...cur.entries()].some(([k, c]) => { if (k === id || c.kind === 'ask' || TXK.test(c.kind) || WDK.test(c.kind)) return false; const r = F.rendered[k] || prevOf(k, fi); return r && r.w < r.h * 2.6; }))) P._side = 1; }
        if (P.kind === 'scene' && Array.isArray(P.items) && Array.isArray(P.arrows)) { const o = cur.get(id); if (o && o.kind === 'scene' && Array.isArray(o.items) && JSON.stringify(o.arrows) === JSON.stringify(P.arrows)) { const has = new Set(P.items.map(it => it && it.id)), old = new Set(o.items.map(it => it && it.id)); if (P.items.length < o.items.length && [...has].every(k => k != null && old.has(k)) && P.arrows.some(a => a && [a.from, a.to].some(k => old.has(k) && !has.has(k)))) P.items = o.items.map(it => { const n = P.items.find(q => q.id === (it && it.id)); return n ? { ...it, ...n } : it; }); } }   /* 只寫了其中一項、沿用的箭頭還指著沒寫的那幾項：老師是要改那一項，不是要把其他的收掉（以前兩輛車整個不見） */
        if (P.kind === 'market' && !P.shift) { const o = cur.get(id); if (o && o.kind === 'market') { const s9 = v => JSON.stringify(v ?? null), ch = ['demand', 'supply'].filter(k => s9(o[k]) !== s9(P[k])); if (ch.length) P._was = Object.fromEntries(ch.map(k => [k, o[k]])); else if (o._was) P._was = o._was; } } /* 供需線換了位置：舊的留一條淡虛線對照 */
        if (/^(map|worldmap|geomap)$/.test(P.kind)) { const o = cur.get(id), r = o && o.kind === P.kind && prevOf(id, fi); if (r) { const { _pv, ...o1 } = o, { _pv: _, ...p1 } = P; if (JSON.stringify(o1) === JSON.stringify(p1)) { if (_pv) P._pv = _pv; } else if (r.node && r.node.dataset && r.node.dataset.view) P._pv = JSON.parse(r.node.dataset.view); } } /* 地圖：接著上一格的取景 */
        if (P._grp) { const n = Object.values(f.show).filter(q => q && q._grp === P._grp).length; if (AREA.w > AREA.h * .95 && AREA.w / n < 760 || AREA.w < 600) P._aw = 540; }   /* 並排的一格比較窄：一開始就用窄的排法畫 */ if (!cur.has(id)) first.set(id, fi * 100 + first.size); cur.set(id, P); touched.set(id, fi); { const m = ARK(P); F.rendered[id] = await renderPanel(m ? { ...P, _m: 1 } : P); if (m) F.rendered[id].lite = true; } if (F.rendered[id].node.classList && F.rendered[id].node.classList.contains('err')) { delete F.rendered[id]; cur.delete(id); touched.delete(id); SB.log.push('f' + fi + ' ' + id + ' 沒有內容，不顯示空框'); }   /* 整塊沒東西可畫：不要留一個空白框在畫面上 */ { const w = yld(); if (w) await w; } }
      /* 兩三張長條圖、項目和單位都一樣＝在互相比：用同一把尺（以前 82 和 60 畫得一樣高） */
      { const B = [...cur.entries()].filter(([, c]) => /^(bars|bar|bar_chart|barchart)$/.test(c.kind) && c.max == null && Array.isArray(c.items) && c.items.length > 1), sg = c => [c.unit || '', c.dir || '', ...c.items.map(i => i && i.label)].join('|'), vm = c => Math.max(...c.items.map(i => Math.abs(+(i && (i.v ?? i.value)) || 0)));
        if (B.length > 1 && B.length < 4 && B.every(([, c]) => sg(c) === sg(B[0][1]))) { const m = Math.max(...B.map(([, c]) => vm(c))); for (const [id, c] of B) if (m > 0 && c._mx !== m) { const P = { ...c, _mx: m }, r = await renderPanel(P); if (r) { cur.set(id, P); F.rendered[id] = r; } } } }
      /* 步驟先出來、圖後來才到：步驟跟著改成直排（同一批圓點和字滑過去），側欄裡才讀得到 */
      if (AREA.w >= 760 && AREA.w > AREA.h * .95) for (const [id, c] of [...cur.entries()]) { const TL = /^(timeline|events|history)$/.test(c.kind); if (!(STK.test(c.kind) || TL) || c._side) continue;   /* 時間軸：大圖旁邊只剩一條窄欄，橫的會縮到字看不清（約 8px），新出現的也直接排成直的 */ const fg = [...cur.entries()].some(([k, q]) => k !== id && q.kind !== 'ask' && !TXK.test(q.kind) && !WDK.test(q.kind) && F.rendered[k] && F.rendered[k].w < F.rendered[k].h * 2.6); if (!fg) continue; const P = { ...c, _side: 1 }; const r = await renderPanel(P); if (r) { cur.set(id, P); F.rendered[id] = r; } }
      // 引擎自動收畫面：同時最多 3 塊；放不下就收掉最久沒動的（不是焦點的）
      const focusIds = new Set(F.focus.map(s => String(s).split(':')[0]));
      let vis = [...cur.keys()];
      const sizeOf = id => { for (let k = fi; k >= 0; k--) if (FR[k] && FR[k].rendered[id]) return FR[k].rendered[id]; return F.rendered[id]; };
      let lay;
      /* 圖旁邊自己帶一排式子的圖（拋體、斜面、透鏡、熱學…）有寬、窄兩種排法。以前只看整個畫面多寬就決定，縮到旁邊的直卡片裡還是「左圖右式」：
         只用到三分之一的高度、字小到看不清。→ 兩種都先畫好，分到什麼框就用哪一種（12/26 監督抓到） */
      /* 兩種排法要是同一張圖：有取名字的東西一半以上對得到才換。有的元件窄的時候畫的是另一張（蠟燭變箭頭），換過去學生會以為換題目了 */
      const kin9 = (a, b) => { const A = keyed(a), B = keyed(b); let n = 0; B.forEach((_, k) => { if (A.has(k)) n++; }); return n >= Math.max(2, B.size * .55); };
      const only9 = (id, r, c, n) => { if (n < 2 || !r.awk || c.kind === 'ask' || touched.get(id) === fi || WDK.test(RK(c)) || TXK.test(RK(c)) || ARK(c)) return null; const key = id + '|only|' + JSON.stringify(c); if (!ALT.has(key)) ALT.set(key, drawOnly(r.nat || r)); return ALT.get(key); };
      const lonely = r => { const k = Math.min(AREA.w / r.w, AREA.h / r.h); return r.w * r.h * k * k < AREA.w * AREA.h * .6; };
      const altAll = async () => { let any = 0;
        /* 手機：一排步驟、時間軸、對照這些橫的，先備好一份直排的，分到半寬的小卡時就用它（12/26 監督抓到：整張等比縮，字只剩 8px） */
        const wide9 = AREA.w >= 900 && AREA.h >= 560; /* 平板：三欄的比較縮到側欄時字只剩十像素，下面卻空著 → 也備一份直排的 */ if ((PHONE() || wide9) && vis.length > 1) for (const id of vis) { if (wide9 && !/^(compare|comparison|versus|vs)$/.test((cur.get(id) || {}).kind)) continue; const r = F.rendered[id] || sizeOf(id), c = cur.get(id); if (!r || c._grp || c._side || r.alt || r.v2 || !NARK.test(RK(c))) continue; const src = typeof c.src === 'string' ? c.src.replace(/^(\s*(?:graph|flowchart)\s+)(LR|RL)\b/, '$1TD') : c.src, n0 = SB.issues.length, N = await renderPanel({ ...c, ...(src ? { src } : {}), _nar: 1, _side: 1, _aw: 300 }); SB.issues.length = n0;
          r.alt = id + '|' + (altN++); r.awk = true; if (N && N.node && !(N.node.classList && N.node.classList.contains('err')) && N.w / N.minF < r.w / r.minF * .86) { ALT.set(r.alt, N); any = 1; } if (F.rendered[id] !== r) for (let k = fi - 1; k >= 0; k--) if (FR[k].rendered[id]) { FR[k].rendered[id].alt = r.alt; FR[k].rendered[id].awk = true; break; } }
        if (AREA.w >= 420) for (const id of vis) { const r = F.rendered[id] || sizeOf(id), c = cur.get(id); if (!r || !r.awk || c._grp || c.kind === 'sentence' /* 句子不為了填滿而斷行 */ || r.alt || r.v2 || c.kind === 'ask' || ARK(c) || BRK(c) || WDK.test(RK(c)) || TXK.test(RK(c)) /* 步驟、對照表另有自己的款式，來回換會從箭頭變圓圈又變回來 */ || !(r.node && r.node.tagName && r.node.tagName.toLowerCase() === 'svg') || !(vis.length > 1 || lonely(r))) continue; { const q = lay.res.find(x => x.id === id), z = r.nat || r; if (q && q.s * z.minF >= 15 && z.w * z.h * q.s * q.s > (q.cell.w - 2 * PAD) * (q.cell.h - 2 * PAD) * .6) continue; } any = 1; const q = { ...c, _aw: W >= 860 ? 540 : 1180 }; { const w = yld(); if (w) await w; }
        const n0 = SB.issues.length, N = await renderPanel(q); SB.issues.length = n0; const ok = N && N.node && !(N.node.classList && N.node.classList.contains('err')) && (Math.abs(Math.log(N.w / N.h * r.h / r.w)) > .16 || N.w < r.w * .75 || N.w > r.w * 1.33) && kin9(r.node, N.node); r.alt = id + '|' + (altN++); if (ok) ALT.set(r.alt, N); if (F.rendered[id] !== r) for (let k = fi - 1; k >= 0; k--) if (FR[k].rendered[id]) { FR[k].rendered[id].alt = r.alt; break; } } return any; }; let tried = 0;   /* 第一次排完字夠大、框填得滿的，就不多畫一份 */
      /* 同一格一起出現的兩三塊同一種圖（舊版、新版的點陣，兩張小圖）：當成一組並排、一樣大、照寫的順序由左到右 */
      const twin = (id, c) => { if (!/^(dots|pie|dice|molecule|svg|cells|geo|plot|atom|board)$/.test(c.kind || '') && !(/^(bars|scene)$/.test(c.kind || '') && c.cap)) return undefined; const f9 = Math.floor(first.get(id) / 100), L = vis.filter(q => (cur.get(q) || {}).kind === c.kind && !cur.get(q)._grp && Math.floor(first.get(q) / 100) === f9); const T3 = vis.filter(q => (cur.get(q) || {}).kind === c.kind && !cur.get(q)._grp); if (T3.length === 3 && /^(svg|geo|dots|pie|board)$/.test(c.kind) || T3.length === 2 && (/^(dots|pie)$/.test(c.kind) || /^(svg|board|cells)$/.test(c.kind) && T3.every(q => cur.get(q).cap) /* 兩張都寫了標題＝在對照：一樣大 */ && (z => z[0] < z[1] * 1.5 && z[1] < z[0] * 1.5 || c.kind === 'cells')(T3.map(q => sizeOf(q).w)))) return '~3' + c.kind; /* 一張一張加到三張（推鏡、搖鏡、環繞）：三張一樣大並排 */ return L.length > 1 && L.length < 4 ? '~' + c.kind + f9 : undefined; };
      while (true) {
        const items = vis.map(id => { const r1 = F.rendered[id] || sizeOf(id), r = r1.nat ? { ...r1.nat, node: r1.node } : r1, c = cur.get(id), bf = fi > 0 && FR[fi - 1].lay[id]; return { grp: c._grp || twin(id, c), kd: c.kind, id, w: r.w, h: r.h, minF: r.minF, alt: (vis.length > 1 || lonely(r)) && ALT.get(r.alt || r1.alt), only: only9(id, r1, c, vis.length), ask: c.kind === 'ask', tw: c.kind === 'ask' && +r.node.dataset?.tw || 0, cap: !!c.cap, pinReq: !!c.pin, seq: first.get(id), fresh: touched.get(id) === fi && (!bf || sizeOf(id).node !== (F.rendered[id] || {}).node || r1 !== prevOf(id, fi)), focus: focusIds.has(id), tex: /^(tex|formula|derive|equation|math)$/.test(RK(c)), txt: TXK.test(RK(c)) || !R[RK(c)], words: WDK.test(RK(c)), flex: !!ARK(c), few: /^(bars|bar|bar_chart|barchart|stats_bars|gauge|meter)$/.test(RK(c)) && !(Array.isArray(c.items) && c.items.length > 6) }; });
        /* 換一張圖＝新的接舊的位置，留下的都不用搬。以前一律照「出現的先後」由上往下排：換掉上面那張圖，下面的文字就被抬到最上面，跟新的圖半路對穿（12/26） */
        { const old = fi > 0 ? FR[fi - 1].vis.filter(id => !vis.includes(id)) : [], role = id => { const c = FR[fi - 1].cur.get(id); return c.kind === 'ask' ? 2 : TXK.test(RK(c)) || WDK.test(RK(c)) ? 1 : 0; }, nw = items.filter(i => fi > 0 && !FR[fi - 1].vis.includes(i.id));
          for (const same of [1, 0]) for (const i of nw) { if (i.took || i.ask) continue; const q = old.findIndex(id => role(id) !== 2 && (!same || role(id) === (i.txt || i.words ? 1 : 0))); if (q >= 0) i.took = old.splice(q, 1)[0]; }
          items.forEach(i => { const o = i.took ? ORD.get(i.took) : FR[fi - 1]?.vis.includes(i.id) ? ORD.get(i.id) : null; i.ord = o ?? i.seq; }); }
        if (items.some(i => !i.ask && !i.txt && !i.words && !i.few)) items.forEach(i => { if (i.few) i.words = true; });   /* 旁邊有真正的圖（電路、分子、牙齒）時，三四根長條只是整理數字，不搶主位 */
        items.forEach(i => ORD.set(i.id, i.ord)); lay = compose(items, lastLay); if (!tried) { tried = 1; if (await altAll()) continue; }
        /* 直式出題：圖的字小到看不清（<14px）時，也收掉一張整理用的，把位置讓給圖 */ const tight = lay.ok && AREA.w < 1000 && AREA.h > AREA.w && vis.length === 4 && items.some(i => i.ask) && items.some(i => (i.txt || i.words) && !i.fresh) && lay.res.some(r => { const i = items.find(x => x.id === r.id); return !i.ask && !i.txt && !i.words && r.s * i.minF < 14; });
        /* 手機橫放、並排的矮格子：有圖的字已經小到 12px 以下（手機上整個畫面還會再縮成六成二），就收掉一張老的，不硬擠三塊；出題時旁邊最多留一張 */ const low9 = lay.ok && AREA.h < 560 && vis.length > 2 && items.some(i => !i.ask && !i.fresh) && (vis.length > 3 && items.some(i => i.ask)) || lay.ok && AREA.h < 560 && vis.length > 2 && items.some(i => !i.ask && !i.fresh) && lay.res.some(r => { const i = items.find(x => x.id === r.id); return r.s * i.minF < 12; });
        /* 手機直拿：三塊擠在一起、有一塊字已經小到手機上不到 9px → 收掉一張老的，留下來的都看得清楚 */ const low8 = lay.ok && PHONE() && vis.length > 2 && items.some(i => !i.ask && !i.fresh) && lay.res.some(r => { const i = items.find(x => x.id === r.id); return !i.ask && (i.flex && /^(plot|axes|function|graphfn)$/.test(i.kd) ? r.cell.h < 210 /* 座標圖會照框重畫，字不會跟著縮 */ : r.s * i.minF < (i.txt || i.words ? 15 : 13)); });
        if (lay.ok && vis.length <= 4 && !tight && !low9 && !low8 || vis.length <= 1) break;
        /* 只剩「一張圖＋題目」：寧可圖的字小一點也要留著。以前整張收掉，畫面只剩題目，學生看不到題目在問哪張圖 */
        if (!lay.ok && vis.length === 2 && items.some(i => i.ask) && lay.res.length === 2) { const g = items.find(i => !i.ask), r = lay.res.find(q => q.id === g.id); if (!g.txt && !g.words && r.s * g.minF >= 7.5) { lay.ok = true; SB.log.push(`f${fi} ${g.id} 和題目一起留著（字 ${(r.s * g.minF).toFixed(1)}px）`); break; } }
        /* 放不下：收掉最久沒動、也不是正在講的那張（它至少已經在側欄看過一格） */
        /* 有題目的時候：題目講到的那張、和真正的圖要留著，先收整理用的步驟、表格、文字（以前先收最早畫的，常常把正在問的那張圖收掉） */
        const AQ = vis.find(id => cur.get(id).kind === 'ask'), rel = id => { if (!AQ) return 0; if (id === AQ) return 99; const c = cur.get(id), it = items.find(x => x.id === id), q = JSON.stringify([cur.get(AQ).q, cur.get(AQ).text, cur.get(AQ).title]).replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, ''), t = JSON.stringify(c) + ((F.rendered[id] || sizeOf(id)).node.textContent || ''); let n = 0; for (let i = 0; i + 1 < q.length; i++) if (/[\u4e00-\u9fff]{2}/.test(q.slice(i, i + 2)) && t.includes(q.slice(i, i + 2))) n++; return (it.txt || it.words ? 0 : 2) + Math.min(3, n) * .8 - (!it.txt && !it.words && it.minF * Math.min(AREA.w / it.w, AREA.h * .55 / it.h) < 10 ? 2.5 : 0) /* 和題目一起放一定小到看不清的圖，讓給看得清的那張 */; };
        /* 沒有題目的格：整格只有一張真正的圖（電路、斜面）時留著它，先收整理用的式子、步驟。以前先收最早畫的 → 講放大器講到表格時，電路反而不見 */
        const FO = items.filter(i => !i.ask && !i.txt && !i.words), RL = new Map(vis.map(id => [id, AQ ? rel(id) : touched.get(id) === fi ? 2 : FO.length === 1 && FO[0].id === id && FO[0].minF * Math.min(AREA.w / FO[0].w, AREA.h * .6 / FO[0].h) >= 9 ? 1 : 0]));
        const drop = vis.slice().sort((a, b) => (RL ? RL.get(b) - RL.get(a) : 0) || ((touched.get(b) === fi) - (touched.get(a) === fi)) || (focusIds.has(b) - focusIds.has(a)) || touched.get(b) - touched.get(a) || first.get(b) - first.get(a)).pop(); vis = vis.filter(x => x !== drop); { const c = cur.get(drop); if (c && c.kind !== 'ask' && !TXK.test(RK(c)) && !WDK.test(RK(c))) PARK.set(drop, { c, r: F.rendered[drop] || sizeOf(drop) }); } cur.delete(drop); SB.issues.push({ kind: 'auto-hide', frame: fi, msg: drop + ' 放不下被自動收起' }); SB.log.push(`f${fi} 自動收起 ${drop}`);
      }
      if (!lay.ok && lay.res.length === 1 && lay.res[0].s * (F.rendered[lay.res[0].id] || sizeOf(lay.res[0].id)).minF >= SOFT_MIN) { lay.ok = true; SB.log.push(`f${fi} ${lay.res[0].id} 整塊稍縮（字 ${(lay.res[0].s * (F.rendered[lay.res[0].id] || sizeOf(lay.res[0].id)).minF).toFixed(1)}px），不裁切`); }   // 只差一點：寧可字小一點點，也不要裁掉整張圖的頭尾
      if (!lay.ok && lay.res.length === 1) { const r0 = lay.res[0], mf = (F.rendered[r0.id] || sizeOf(r0.id)).minF, foc = F.focus.some(x => String(x).split(':')[0] === r0.id && String(x).includes(':'));
        /* 12/21：沒有指定要看哪一塊時，推近只會看到左上角、右半邊（電路、圖表）整個被裁掉 → 寧可字小一點（≥13.5px）整張放進來；有重點區才推近 */
        if (!foc && r0.s * mf >= FLOOR()) { lay.ok = true; SB.log.push(`f${fi} ${r0.id} 整塊縮（字 ${(r0.s * mf).toFixed(1)}px），沒有重點區不推近`); } }
      if (!lay.ok) { // 字級是硬底線：單一面板放到最大也達不到 → 不再縮小，改用鏡頭推近「正在講的那一塊」
        const r0 = lay.res[0]; r0.s = MIN_FONT / (F.rendered[r0.id] || sizeOf(r0.id)).minF; r0.zoom = true;
        const rr = F.rendered[r0.id] || sizeOf(r0.id); const prevR = fi > 0 ? (() => { for (let k = fi - 1; k >= 0; k--) if (FR[k].rendered[r0.id]) return FR[k].rendered[r0.id]; return null; })() : null;
        const reg = regionOf(rr.node, F.focus.filter(x => String(x).split(':')[0] === r0.id).map(x => String(x).slice(String(x).indexOf(':') + 1)), F.rendered[r0.id] && prevR ? prevR.node : null, !!F.rendered[r0.id] && !prevR);
        const vw = (r0.cell.w - 2 * PAD) / r0.s, vh = (r0.cell.h - 2 * PAD) / r0.s; const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const prevV = lastLay && lastLay[r0.id] && lastLay[r0.id].zoom ? lastLay[r0.id] : null;
        let ox, oy; if (reg) { ox = reg.w <= vw ? reg.x + reg.w / 2 - vw / 2 : reg.x; oy = reg.h <= vh ? reg.y + reg.h / 2 - vh / 2 : reg.y; } else if (prevV) { ox = prevV.ox; oy = prevV.oy; } else { ox = 0; oy = 0; }
        r0.ox = cl(ox, 0, Math.max(0, rr.w - vw)); r0.oy = cl(oy, 0, Math.max(0, rr.h - vh)); r0.vw = vw; r0.vh = vh;
        SB.log.push(`f${fi} ${r0.id} 推近 ×${r0.s.toFixed(2)} 看 (${r0.ox | 0},${r0.oy | 0})`); }
      /* 曲線圖、折線圖：照分到的框重畫長寬比，字級不變。以前固定 3:2 再整張等比縮，寬框裡兩邊全空、刻度字又小（B63） */
      if (lay.ok) for (const r of lay.res) { const c = cur.get(r.id); if (!c || !ARK(c) || r.zoom) continue; const R1 = F.rendered[r.id] || sizeOf(r.id), nat = R1.nat || { w: R1.w, h: R1.h, minF: R1.minF }, cw = r.cell.w - 2 * PAD, ch = r.cell.h - 2 * PAD;
        const near = v => [.7, .85, 1, 1.2, 1.5, 1.8, 2.1, 2.4, 2.8].reduce((a, b) => Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a), ar = near(cw / ch), now = R1.ar || near(nat.w / nat.h); /* 這張圖已經在畫面上、放進新的框兩個方向都還用掉八成八以上：比例不動，只縮放（不然照新的框重畫，曲線和軸各自滑過去）。以前一出題曲線就被重畫成扁的（12/26 監督抓到） */ const old9 = fi > 0 && FR[fi - 1].lay[r.id] && prevOf(r.id, fi), oc = old9 && (!R1.lite || prevOf(r.id, fi) && JSON.stringify(c) === JSON.stringify(FR[fi - 1].cur.get(r.id))) ? old9 : null; if (oc) { const s = Math.min(cw / oc.w, ch / oc.h, 50 / oc.minF); if (Math.min(oc.w * s / cw, oc.h * s / ch) > .88 && s * oc.minF >= 11 && !R1.lite) { r.s = s; continue; } }
        if (ar === now && !R1.lite) { if (R1.ar) r.s = Math.min(cw / R1.w, ch / R1.h, 50 / R1.minF); continue; } /* 沿用前一格已換過長寬比的圖：縮放要照這張圖的尺寸重算，不能用原本那張的（會高出框外、壓到標題） */ { const w = yld(); if (w) await w; }
        const N = await renderPanel(ar === near(nat.w / nat.h) ? c : { ...c, _ar: ar }); if (!N || !N.node || N.node.classList.contains('err')) continue; N.nat = nat; N.ar = ar; F.rendered[r.id] = N; r.s = Math.min(cw / N.w, ch / N.h, 50 / N.minF); }
      /* 有寬、窄兩種排法的圖：照分到的框挑字比較大、比較填得滿的；差不多就沿用前一格的，不來回換 */
      if (lay.ok) for (const r of lay.res) { const R1 = F.rendered[r.id] || sizeOf(r.id), N0 = R1.alt && ALT.get(R1.alt), c = cur.get(r.id); if (!R1.awk || R1.ar && ARK(c) /* 已經照框重畫過，倍率也算好了；這裡用原本那張的尺寸算會把它縮小 */ || r.zoom || !N0 && !R1.v2 && !r.rail && vis.length < 2) continue; const nat = R1.nat || { w: R1.w, h: R1.h, minF: R1.minF, node: R1.node }, cw = r.cell.w - 2 * PAD, ch = r.cell.h - 2 * PAD, cap = r.rail ? 30 : 46, sc = q => { const s = Math.min(cw / q.w, ch / q.h, cap / q.minF); return { s, v: Math.log(Math.min(24, s * q.minF)) + .5 * Math.log(Math.min(1, q.w * q.h * s * s / (cw * ch))) }; };
        const V = [[0, nat], N0 && [1, N0]].filter(Boolean).map(([k, q]) => ({ k, q, ...sc(q) })), now = R1.v2 || 0, here = fi > 0 && FR[fi - 1].lay[r.id]; V.forEach(x => x.v += x.k === now ? here ? .25 : .08 : 0); let best = V.reduce((a, b) => b.v > a.v ? b : a);
        /* 老的圖縮到旁邊、字已經小到看不清：旁邊那一欄算式先收起來，只留圖本身（剛剛才大大地講過）；再回到主位時整張都在 */
        if (touched.get(r.id) !== fi && !focusIds.has(r.id) && best.s * best.q.minF < (r.rail ? 12.5 : vis.length > 1 ? 9.5 : 0)) { const q = only9(r.id, R1, c, 2); if (q) { const x = { k: 2, q, ...sc(q) }; if (now === 2 || x.s * q.minF > best.s * best.q.minF * 1.2) best = x; } }
        if (best.k === now) { r.s = now || R1.nat ? best.s : Math.min(r.s, best.s); continue; }
        const N = best.k ? { ...best.q } : await renderPanel(c); N.alt = R1.alt; N.awk = true; if (best.k) { N.v2 = best.k; N.nat = nat; } F.rendered[r.id] = N; r.s = best.s; }
      /* 內容沒變、框也還放得下：維持剛才的大小。以前一變成配角就先縮成七成，下一格又放大，看起來忽大忽小 */
      if (lay.ok && fi > 0) for (const r of lay.res) { const q = FR[fi - 1].lay[r.id], R1 = F.rendered[r.id] || sizeOf(r.id), R0 = q && prevOf(r.id, fi); if (!q || q.zoom || r.zoom || !R0 || Math.abs(R0.w - R1.w) > 2 && Math.abs(R0.w / R0.h - R1.w / R1.h) > .02) continue; const mx = Math.min((r.cell.w - 2 * PAD) / R1.w, (r.cell.h - 2 * PAD) / R1.h), keep9 = q.s * R0.w / R1.w; if (r.s < keep9) r.s = Math.max(r.s, Math.min(mx, keep9)); }
      /* 一列一列的長條／格子圖分到又寬又矮的框：改排成左右兩欄，字能大三成以上才換（B70 並排時字只剩十像素） */
      if (lay.ok) for (const r of lay.res) { const c = cur.get(r.id); if (!c || !BRK(c) || r.zoom) continue; const R1 = F.rendered[r.id] || sizeOf(r.id), nat = R1.nat || { w: R1.w, h: R1.h, minF: R1.minF }, cw = r.cell.w - 2 * PAD, ch = r.cell.h - 2 * PAD, s1 = Math.min(cw / nat.w, ch / nat.h, 50 / nat.minF), wide = cw / ch > nat.w / nat.h * 1.6 && s1 * nat.minF < 22;
        if (!wide) { if (R1.ar) { const N = await renderPanel(c); F.rendered[r.id] = N; } continue; } const N = await renderPanel({ ...c, _ar: 4, _bx: +(cw / ch).toFixed(1) }), s2 = N && N.node ? Math.min(cw / N.w, ch / N.h, 30 / N.minF) : 0; if (s2 * (N.minF || 0) > s1 * nat.minF * 1.15) { N.nat = nat; N.ar = 4; F.rendered[r.id] = N; r.s = s2; } else if (R1.ar) F.rendered[r.id] = await renderPanel(c); }
      /* 對照卡分到又寬又矮的框：標題改放左邊，字大兩成以上才換 */
      if (lay.ok) for (const r of lay.res) { const c = cur.get(r.id); if (!c || !/^(compare|comparison|versus|vs)$/.test(c.kind) || r.zoom) continue; const R1 = F.rendered[r.id] || sizeOf(r.id); if (R1.v2) continue; const nat = R1.nat || { w: R1.w, h: R1.h, minF: R1.minF }, cw = r.cell.w - 2 * PAD, ch = r.cell.h - 2 * PAD, s1 = Math.min(cw / nat.w, ch / nat.h, 46 / nat.minF), wide = cw / ch > nat.w / nat.h * 1.35 && s1 * nat.minF < 21;
        if (!wide) { if (R1.bx) F.rendered[r.id] = await renderPanel(c), r.s = s1; continue; } { const P0 = fi > 0 && FR[fi - 1].lay[r.id] && prevOf(r.id, fi); if (!R1.bx && P0 && !P0.bx && s1 * nat.minF >= 13) continue; }   /* 上一格就在、標題在上面：字還看得清就別把標題搬到旁邊，跳來跳去比字小一點更難看 */ const N = R1.bx ? R1 : await renderPanel({ ...c, _bx: 1 }), s2 = N && N.node ? Math.min(cw / N.w, ch / N.h, 30 / N.minF) : 0; if (s2 * (N.minF || 0) > s1 * nat.minF * 1.2) { N.nat = nat; N.bx = 1; F.rendered[r.id] = N; r.s = s2; } else if (R1.bx) { F.rendered[r.id] = await renderPanel(c); r.s = s1; } }
      /* 題目是畫面上最重要的字：分到右下角的窄欄時，整張卡等比縮會只剩十幾像素（12/23 監督抓到）→ 照欄寬重排題目，字和同一欄的步驟一樣大；高度不夠就先縮同一欄的表格、公式，主圖不動 */
      if (lay.ok) for (const r of lay.res) { const c = cur.get(r.id); if (!c || c.kind !== 'ask' || r.zoom) continue; if (r.strip) { const R1 = F.rendered[r.id] || sizeOf(r.id), nat = R1.nat || { w: R1.w, h: R1.h, minF: R1.minF }, cw = r.cell.w - 2 * PAD, N = await renderPanel({ ...c, _w: cw * 28 / 27 - 20, _strip: 1 }); if (N && N.node && !N.node.classList.contains('err')) { N.nat = nat; N.aw = 1; F.rendered[r.id] = N; r.s = Math.min(cw / N.w, (r.cell.h - 2 * PAD) / N.h); continue; } }
        const R1 = F.rendered[r.id] || sizeOf(r.id), nat = R1.nat || { w: R1.w, h: R1.h, minF: R1.minF }, fs = W < 860 ? 22 : 28, cw = r.cell.w - 2 * PAD, P2 = 2 * PAD, dk = /^dockask/.test(lay.name) /* 題目在圖的右邊、下面還有一排卡片：只能用到圖那麼高 */, big = dk ? lay.res.find(q => q.cell.x < r.cell.x && q.cell.y <= r.cell.y + 1) : lay.res.reduce((a, b) => (b.cell.w * b.cell.h > a.cell.w * a.cell.h ? b : a)), RR = q => F.rendered[q.id] || sizeOf(q.id), col = lay.res.filter(q => Math.abs(q.cell.x - r.cell.x) < 3 && Math.abs(q.cell.w - r.cell.w) < 3 && (q === r || (q !== big && !q.zoom && !(Math.abs(big.cell.x - r.cell.x) < 3 && big !== r && (q.cell.y < big.cell.y) !== (r.cell.y < big.cell.y)) /* 直式：主圖夾在中間時，只動跟題目同一邊的。以前連主圖上面那張一起重排，題目就壓到主圖 */))).sort((a, b) => a.cell.y - b.cell.y), s0 = Math.min(cw / nat.w, (r.cell.h - P2) / nat.h, r.s * R1.w / nat.w), big9 = AREA.w > 1200 && AREA.h >= 560 /* 平板橫拿：整個畫面會再縮到七成左右，字要排大一點 */, want0 = Math.max(big9 ? 27 : 24, Math.min(32, ...[Math.max(big9 ? 27 : 24, ...col.filter(q => q !== r).map(q => q.s * RR(q).minF))]));
        let done = false; if (lay.res.length > 1 && s0 * fs < want0 - 1) { const bot = dk ? big.cell.y + big.cell.h : Math.max(...lay.res.filter(q => q.cell.x === big.cell.x || q === r).map(q => q.cell.y + q.cell.h)), i0 = col.indexOf(r), top = dk ? big.cell.y : col[0].cell.y, gp = col.length > 1 ? Math.max(0, col[1].cell.y - col[0].cell.y - col[0].cell.h) : 0, room = (col[col.length - 1].cell === r.cell || i0 === col.length - 1 ? bot : col[col.length - 1].cell.y + col[col.length - 1].cell.h) - top - gp * (col.length - 1), rest = col.filter(q => q !== r), used = q => Math.min(q.cell.h, RR(q).h * q.s + P2);
          for (const lim of AREA.h < 560 ? [12, 11] /* 手機橫放：旁邊的小卡不再往下縮 */ : [12, 9, 7]) for (let want = want0; want > Math.max(s0 * fs + 1, AREA.h < 560 ? 17 : lim > 7 ? (big9 && lim > 11 ? 25 : 21) : 0) && !done; want -= 2) { const N = await renderPanel({ ...c, _w: cw * fs / want }); if (!N || !N.node || N.node.classList.contains('err')) break; const s1 = cw / N.w, ah = N.h * s1 + P2, left = room - ah, sum = rest.reduce((a, q) => a + used(q), 0), low = q => { const z = RR(q); return Math.min(used(q), z.h * Math.min(q.s, lim / z.minF) + P2); } /* 每張最少要多高：字到下限為止，本來就比下限小的不再縮 → 先縮字大的那張 */, base = rest.reduce((a, q) => a + low(q), 0), k = sum - base < 1 ? 1 : Math.min(1, (left - base) / (sum - base)), hk = q => low(q) + (used(q) - low(q)) * k; if (left < 0 || base > left + .5) continue;
            let y = dk ? top + Math.max(0, left) / 2 : top; const ex = rest.length ? Math.max(0, left - rest.reduce((a, q) => a + hk(q), 0)) / rest.length : 0; col.forEach(q => { const h = q === r ? ah : Math.min(q.cell.h, hk(q) + ex); q.cell = { ...q.cell, y, h }; y += h + gp; if (q !== r) { const z = RR(q); q.s = Math.min(q.s, (h - P2) / z.h); } }); N.nat = nat; N.aw = 1; F.rendered[r.id] = N; r.s = s1; done = true; } }
        if (!done && R1.aw) { F.rendered[r.id] = await renderPanel(c); r.s = s0; } }
      for (const id of Object.keys(F.rendered)) if (F.rendered[id].lite) { const r = lay.res.find(q => q.id === id), n0 = F.rendered[id]; if (r && cur.get(id)) { F.rendered[id] = await renderPanel(cur.get(id)); if (!r.zoom) r.s *= n0.w / F.rendered[id].w; } }
      /* 同一組、同一種圖：放大倍率一樣，才比得出大小 */
      { const G9 = {}; if (lay.ok) lay.res.forEach(r => { const c = cur.get(r.id); if (c && c._grp && !r.zoom) (G9[c._grp + c.kind] = G9[c._grp + c.kind] || []).push(r); }); if (lay.ok) { const D9 = lay.res.filter(r => /^(dots|pie|dice|cells)$/.test((cur.get(r.id) || {}).kind) && !(cur.get(r.id) || {})._grp && !r.zoom), z = r => F.rendered[r.id] || sizeOf(r.id); if (D9.length === 2 && cur.get(D9[0].id).kind === cur.get(D9[1].id).kind && Math.abs(z(D9[0]).w / z(D9[1]).w - 1) < .08 && Math.abs(z(D9[0]).h / z(D9[1]).h - 1) < .08) G9['~2'] = D9; } /* 兩塊一樣的點陣（舊版、新版）：一樣大才比得出來 */ Object.values(G9).forEach(L => { if (L.length < 2) return; const m = Math.min(...L.map(r => r.s)); if (Math.max(...L.map(r => r.s)) < m * 1.8) L.forEach(r => r.s = m); }); }
      F.ovLeft = Object.entries(F.rendered).flatMap(([id, R]) => (R.node.__ov || []).map(o => id + '：' + o.text));   // 引擎重畫後還留著的重疊（回報給上層，請模型重寫這格）
      F.lay = {}; lay.res.forEach(r => F.lay[r.id] = r); lastLay = F.lay; F.vis = vis.slice(); F.cur = new Map(cur);
      FR.push(F);
    }
    /* 邊寫邊播（extend）：已經播過的格都沒變，就接著播，不從第 0 秒重跑一遍。
       12/22：以前每多寫好一格就停住畫面、重新載入、再從頭快轉到現在，課越長每次停得越久 */
    const old = SB.frames, n0 = SB.fi; let kept = !!keep && n0 >= 0 && n0 < FR.length; for (let k = 0; kept && k <= n0; k++) kept = sameFrame(old[k], FR[k]);
    if (kept) for (let k = 0; k <= n0; k++) FR[k] = old[k];
    /* 從頭重播：還在排隊、還沒跑完的舊補間先收尾清掉。以前留著 → 時間歸零後重播到那一秒又被叫醒，把面板拉回舊的位置和尺寸（並排後圖卡超出畫面） */
    else { const T = SB.tweens; SB.tweens = []; T.forEach(tw => { try { tw.fn(1); } catch (e) { } }); SB.tweens = []; }
    SB.frames = FR;
    let t = 0; SB.frames.forEach(F => { F._start = t; F.dur = Math.max(3.2, F.say.replace(/\s/g, '').length / 4.6 + 1.2); t += F.dur; F._end = t; });
    SB.total = t; SB._t0 = SB.time; if (!kept) { SB.fi = -1; SB.time = 0; } SB.done = false; SB.kept = kept;
    /* 跟著語音換格（MIX A）：spec.cue＝不自己計時，第 k 格在外層說「念到第 k 格了」（SB.cue）那一刻才出現 */
    SB.cueOn = !!spec.cue; if (SB.cueOn) cueTimes();
  };
  const sameFrame = (a, b) => { if (!a || !b || a._j !== b._j || a.vis.join() !== b.vis.join()) return false;
    for (const id of b.vis) { const x = a.lay[id], y = b.lay[id]; if (!x || !y || Math.abs(x.s - y.s) > .002 || !!x.pin !== !!y.pin || ['x', 'y', 'w', 'h'].some(q => Math.abs(x.cell[q] - y.cell[q]) > .6)) return false; }
    const ka = Object.keys(a.rendered); return ka.length === Object.keys(b.rendered).length && ka.every(id => b.rendered[id] && a.rendered[id].node === b.rendered[id].node); };
  /* 畫面大小變了（平板、手機轉向，並排開關）：用新的寬高把整段重新排版（不是把舊畫面等比縮小），再回到原本那一格 */
  SB.resize = async function (w, h) { if (szW(w) === W && szH(h) === H) return false; setSize(w, h); RC.clear(); return true; };
  SB.cueT = [];
  function cueTimes() { SB.frames.forEach((F, k) => { F._start = k === 0 ? 0 : (SB.cueT[k] ?? Infinity); F._end = SB.cueT[k + 1] ?? Infinity; }); SB.total = Infinity; }
  SB.cue = function (k) { for (let j = 1; j <= k; j++) if (SB.cueT[j] == null) SB.cueT[j] = SB.time; if (SB.cueOn) cueTimes(); };
  function frameOf(id, fi) { for (let k = fi; k >= 0; k--) if (SB.frames[k].rendered[id]) return k; return -1; }

  /* ---------- 換格的調度（12/26）----------
     根因：以前老師換一個編號，舊卡片當場不見、新卡片等半秒才從空白冒出來，兩張圖之間沒有關係，看起來就是「跳」。
     handOver：要離開的卡片，如果新的一格在差不多的地方（或同一種圖）有新卡片，就把整張卡交給它：框留著、滑到新位置，裡面照「同一張圖換內容」處理。
               沒人接的淡出（以前寫了淡出卻當場移除，等於沒有）。
     entryLag：新卡片等舊的讓開才出現，不會疊在還在走的卡片下面；等多久用兩張卡的路徑算，最多 .4 秒。 */
  const areaOf = (F, fi, id) => { const L = F.lay[id], c = L.cell; if (L.fill && !L.zoom) return { x: c.x, y: c.y, w: c.w, h: c.h }; const r = F.rendered[id] || SB.frames[frameOf(id, fi)].rendered[id], w = Math.min(c.w, r.w * L.s + 2 * PAD), h = Math.min(c.h, r.h * L.s + 2 * PAD); return { x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w, h }; };
  const share = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h : 0; };
  /* 四個邊各走各的：p＝往內縮的邊走了多少，q＝往外長的邊走了多少 */
  const boxAt = (a, b, p, q) => { const L = a.x + (b.x - a.x) * (b.x > a.x ? p : q), T = a.y + (b.y - a.y) * (b.y > a.y ? p : q), ar = a.x + a.w, br = b.x + b.w, ab = a.y + a.h, bb = b.y + b.h, R = ar + (br - ar) * (br < ar ? p : q), B = ab + (bb - ab) * (bb < ab ? p : q); return { x: L, y: T, w: R - L, h: B - T }; };
  const handOver = function (F, fi) {
    const gone = [...SB.panels].filter(([id]) => !F.vis.includes(id)), fresh = F.vis.filter(id => !SB.panels.has(id)), pair = [];
    for (const [a, P] of gone) for (const b of fresh) { const B = areaOf(F, fi, b), A = P.box, near = share(A, B) / Math.min(A.w * A.h, B.w * B.h), k0 = (JSON.parse(P.spec || '{}') || {}).kind, k1 = (F.cur.get(b) || {}).kind, v = near + (k0 && k0 === k1 ? .5 : 0); if ((v > .12 || gone.length === 1 && fresh.length === 1) && !P.node?.querySelector('[data-kin]') && !F.rendered[b]?.node.querySelector?.('[data-kin]')) pair.push([v, a, b]); }
    pair.sort((x, y) => y[0] - x[0]); const used = new Set();
    for (const [, a, b] of pair) { if (used.has('a' + a) || used.has('b' + b)) continue; used.add('a' + a); used.add('b' + b); const P = SB.panels.get(a); SB.panels.delete(a); SB.panels.set(b, P); }
    for (const [id, P] of gone) { if (used.has('a' + id)) continue; SB.panels.delete(id); const e = P.el; P.dead = true; P.mv = null; e.dataset.dead = 1; stage.insertBefore(e, stage.querySelector('.panel')); tween(.24, p => { e.style.opacity = 1 - p; e.style.transform = `scale(${1 - .03 * p})`; if (p >= 1) e.remove(); }, 0, out); }
    return used.size; };
  /* 要換位置的卡片走哪條路（12/26）：同一張圖一定要看得到它移過去，不可以淡掉再出現。
     每張卡有幾條路可以選（直走、晚一點走、先橫後直、先直後橫、框先縮再長），把所有卡片每一刻的位置算出來，挑互相蓋住最少的那一組。
     內容也在變的卡片（軸和曲線跟框同步）只能直走或先縮再長。 */
  const LANE = { go: [0, 0, 0, 0, .78], late: [.16, 0, .16, 0, .82], later: [.28, 0, .28, 0, .94], xy: [0, 0, .2, 0, .86], yx: [.2, 0, 0, 0, .86], xyL: [.12, 0, .34, 0, 1], yxL: [.34, 0, .12, 0, 1] };
  function lane(k, a, b, t) { if (k === 'box') { const u = t / MV; return boxAt(a, b, slide(u / .72), slide((u - .16) / .84)); }
    const L = LANE[k], D = .66, e = d => slide((t - d) / D), x = k === 'go' ? slide(t / MV) : e(L[0]), y = k === 'go' ? x : e(L[2]), z = k === 'go' ? x : e(Math.min(L[0], L[2])); /* 大小先變：縮小的先縮再走，路上占的地方少 */ const w = a.w + (b.w - a.w) * z, h = a.h + (b.h - a.h) * z, cx = a.x + a.w / 2, cy = a.y + a.h / 2; return { x: cx + (b.x + b.w / 2 - cx) * x - w / 2, y: cy + (b.y + b.h / 2 - cy) * y - h / 2, w, h, z }; }
  function lanes(go) { const N = 14, T = Array.from({ length: N }, (_, i) => (i + 1) / N * .94), opt = go.map(g => (g.fix ? ['go', 'box'] : ['go', 'box', 'late', 'xy', 'yx', 'later', 'xyL', 'yxL']).map(k => ({ k, c: k === 'go' ? 0 : k === 'box' ? .12 : /L$|later/.test(k) ? .3 : .15, q: T.map(t => lane(k, g.a, g.b, t)) }))), pick = go.map(() => 0);
    const hit = (A, B) => { let n = 0; for (let i = 0; i < N; i++) { const a = A.q[i], b = B.q[i], s = share(a, b) / Math.max(1, Math.min(a.w * a.h, b.w * b.h)); if (s > .02) n += s + .15; } return n; };
    for (let turn = 0; turn < 3; turn++) { let moved = false; for (let i = 0; i < go.length; i++) { let best = null; opt[i].forEach((o, n) => { let c = o.c; for (let j = 0; j < go.length; j++) if (j !== i) c += hit(o, opt[j][pick[j]]); if (!best || c < best.c - 1e-6) best = { c, n }; }); if (best.n !== pick[i]) { pick[i] = best.n; moved = true; } } if (!moved) break; }
    return pick.map((n, i) => opt[i][n].k); }
  function entryLag(F, fi) {
    const M = new Map(), move = [], T = id => { const P = SB.panels.get(id); return P && P.node && F.rendered[id] && P.node.__src === F.rendered[id].node; };
    for (const id of F.vis) { const P = SB.panels.get(id); if (P) move.push([P.at || P.box, areaOf(F, fi, id)]); }
    for (const id of F.vis) if (SB.panels.has(id)) M.set(id, 0);
    /* 縮小的走在上面、放大的在下面：小卡從大卡前面經過，不會被大卡整個蓋掉 */
    { const L = F.vis.filter(id => SB.panels.has(id)), go = L.map((id, i) => ({ a: move[i][0], b: move[i][1], fix: !T(id) && !!F.rendered[id] })); L.forEach(id => { SB.panels.get(id).lane = 'go'; }); if (L.length > 1 && L.length < 7) lanes(go).forEach((k, i) => { SB.panels.get(L[i]).lane = k; });
      L.forEach((id, i) => { move[i][2] = SB.panels.get(id).lane; }); }
    /* 新卡片：放在最下面一層，地方幾乎空出來的那一刻就開始進場，不讓畫面留白 */
    { let n = 0; for (const id of F.vis) { if (SB.panels.has(id)) { if (!T(id) && F.rendered[id]) n++; continue; } const B = areaOf(F, fi, id); let t = 0; for (; t < .4; t += .04) if (!move.some(([a, b, k]) => share(lane(k, a, b, t), B) > B.w * B.h * .5 /* 新卡墊在最底下，舊卡讓開一半就開始出現，像從後面露出來；等到讓開八成才出現，中間會空一塊 */)) break; M.set(id, Math.max(0, t - .04, n++ * .16)); } }
    const els = F.vis.map(id => [SB.panels.get(id), id]).filter(x => x[0]).map(([P, id]) => { const a = P.box, b = areaOf(F, fi, id); return [P.el, b.w * b.h / (a.w * a.h || 1)]; }).sort((x, y) => y[1] - x[1]); if (els.length > 1) els.forEach(([e], i) => e.style.zIndex = i + 1), SB.tweens.push({ t0: SB.time + .92, dur: .01, fn: p => { if (p >= 1) els.forEach(([e]) => e.style.zIndex = ''); } });
    return M; }

  /* 對調時的路徑：框照 boxAt 走，裡面的圖置中，框暫時變小就跟著縮一點 */
  function detour(q, a, b, u) { const B = boxAt(a, b, slide(u / .72), slide((u - .16) / .84)), min = 60; if (B.w < min || B.h < min) return;
    const kw = q.w - 2 * PAD, kh = q.h - 2 * PAD, k = Math.min(1, Math.max(.3, Math.min((B.w - 2 * PAD) / kw, (B.h - 2 * PAD) / kh))), cx = q.w / 2 - q.tx, cy = q.h / 2 - q.ty; q.tx = B.w / 2 - cx * k; q.ty = B.h / 2 - cy * k; q.sx *= k; q.sy *= k; q.x = B.x; q.y = B.y; q.w = B.w; q.h = B.h; }

  /* 新卡片從旁邊那張卡片的方向長出來（看得出是接著它來的）；畫面上沒有別張卡就從下面浮上來 */
  function bornFrom(B, id, F) { let best = null; for (const [k, P] of SB.panels) { if (k === id || P.dead || !P.box || !F.vis.includes(k)) continue; const x = P.box.x + P.box.w / 2 - B.x - B.w / 2, y = P.box.y + P.box.h / 2 - B.y - B.h / 2, d = Math.hypot(x, y); if (d > 1 && (!best || d < best.d)) best = { x, y, d }; } return best ? [best.x / best.d * 46, best.y / best.d * 46] : [0, 22]; }

  /* ---------- 進入一格：排版補間 + 內容差異動畫 + 焦點 ---------- */
  function enterFrame(fi) { if (SB.frames[fi]) SB.frames[fi].__t0 = SB.time;
    SB.fi = fi; const F = SB.frames[fi]; sub.textContent = SB.mtPlain ? SB.mtPlain(F.say) : F.say; hl.innerHTML = '';
    handOver(F, fi);   /* 要離開的卡片交棒給新卡片，或淡出 */
    const hadOld = F.vis.some(id => SB.panels.has(id)), lag = entryLag(F, fi);
    F.vis.forEach(id => {
      const L = F.lay[id]; const r = F.rendered[id] || SB.frames[frameOf(id, fi)].rendered[id]; const s = L.s;
      let bw = (L.zoom ? Math.min(r.w * s, L.cell.w - 2 * PAD) : r.w * s) + 2 * PAD, bh = (L.zoom ? Math.min(r.h * s, L.cell.h - 2 * PAD) : r.h * s) + 2 * PAD; let ox = L.zoom ? L.ox : 0, oy = L.zoom ? L.oy : 0, bx = L.cell.x + (L.cell.w - bw) / 2, by = L.cell.y + (L.cell.h - bh) / 2;
      if (L.fill && !L.zoom) { bw = L.cell.w; bh = L.cell.h; bx = L.cell.x; by = L.cell.y; ox = -(L.left ? Math.min(14, (bw - 2 * PAD - r.w * s) / 2) : (bw - 2 * PAD - r.w * s) / 2) / s; oy = -(bh - 2 * PAD - r.h * s) / 2 / s; }   /* 卡片填滿格子、內容置中 */
      let P = SB.panels.get(id);
      if (!P) { const e = document.createElement('div'); e.className = 'panel'; const inner = document.createElement('div'); inner.className = 'inner'; e.appendChild(inner);
        const cap = capOf(F, id); if (cap) { const c = document.createElement('div'); c.className = 'cap'; if (SB.mtSet) SB.mtSet(c, cap); else c.textContent = cap; e.appendChild(c); }
        stage.insertBefore(e, hadOld && stage.querySelector('.panel') || hl);   /* 新卡片放在舊卡片下面：舊的滑到旁邊時才不會隔著半透明的新卡片，兩張圖疊在一起 */ P = { el: e, inner, box: { x: bx, y: by, w: bw, h: bh }, s, ox, oy, node: null, st: { x: bx, y: by, w: bw, h: bh, tx: PAD - ox * s, ty: PAD - oy * s, sx: s, sy: s } }; SB.panels.set(id, P);
        const side9 = bornFrom({ x: bx, y: by, w: bw, h: bh }, id, F); Object.assign(e.style, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' }); e.style.opacity = 0; tween(.72, p => { e.style.opacity = p >= 1 ? 1 : out(Math.min(1, p * 2.6)); const q = 1 - glide(p); e.style.transform = p >= 1 ? '' : `translate(${side9[0] * q}px,${side9[1] * q}px) scale(${.92 + .08 * pop(p)})`; }, lag.get(id) || 0, x => x); }   /* 新面板：淡入＋微微浮上來 */
      else { /* 舊面板換位置／換大小：框和裡面的圖用同一段時間、同一條曲線一起走。st＝這一刻的框與內容縮放 */
        const st1 = { x: bx, y: by, w: bw, h: bh, tx: PAD - ox * s, ty: PAD - oy * s, sx: s, sy: s }, st0 = P.at || P.st || st1, mv = P.mv = {}, nw = F.rendered[id] && !(P.node && P.node.__src === F.rendered[id].node), whole = nw && P.node && P.spec === JSON.stringify(F.cur.get(id)) && P.rw > 0 && P.rh > 0 && Math.abs(Math.log(P.rw / P.rh * r.h / r.w)) < .1 /* 換了排法（左右 → 上下）的不能整張硬拉，字會被壓扁：讓每個東西各自滑過去 */; P.st = st1;
        let a0 = st0, kz = 1; const A = nw && !L.zoom && !P.zoom && P.node && plotBox(P.node, P.rw, P.rh), B = A && plotBox(F.rendered[id].node, r.w, r.h); if (nw) { if (A && B) { const kx = A[2] / B[2], ky = A[3] / B[3]; a0 = { ...st0, sx: st0.sx * kx, sy: st0.sy * ky, tx: st0.tx + st0.sx * (A[0] - B[0] * kx), ty: st0.ty + st0.sy * (A[1] - B[1] * ky) }; }   /* 曲線圖：新的座標框正好疊在舊的座標框上，軸、格線、曲線、裁切範圍從頭到尾對齊 */
          else if (whole) a0 = { ...st0, sx: st0.sx * P.rw / r.w, sy: st0.sy * P.rh / r.h };   /* 內容一樣、只是重新排過寬度：新的一份從舊圖的外框開始，整張一起變過去 */
          else { const k = Math.min(1, (st0.w - PAD) / Math.max(1, r.w * st0.sx), (st0.h - PAD) / Math.max(1, r.h * st0.sy)); kz = k; a0 = L.zoom || P.zoom ? st0 : { ...st0, sx: st0.sx * k, sy: st0.sy * k }; } }   /* 新內容比較大：先縮到裝得進舊框，再一起長大，過程中不會跑出框 */
        P.from = { a0, st0, whole, kz }; P.sq = Math.abs(Math.log(a0.sx / a0.sy)) > .05; const op0 = P.el.style.opacity === '' ? 1 : +P.el.style.opacity, way = LANE[P.lane] && P.lane !== 'go' ? P.lane : '', DUR = way ? LANE[way][4] : MV;
        const v0 = !nw && P.lane !== 'box' && P.at && P.vel && SB.time - P.vel.t < .1 ? P.vel.v : null, keep = q => { const o = P.at, t = SB.time; if (!q) { P.at = P.vel = null; P.tt = 0; return; } if (o && P.tt && t > P.tt) { const v = {}; for (const k in q) v[k] = (q[k] - o[k]) / (t - P.tt); P.vel = { v, t }; } P.at = q; P.tt = t; };
        const put9 = (q, p) => { if (op0 < 1) P.el.style.opacity = p >= 1 ? '' : op0 + (1 - op0) * Math.min(1, p * 1.6); Object.assign(P.el.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' }); P.inner.style.transform = p >= 1 ? tf(s, ox, oy) : tf4(q); };
        if (way) tween(DUR, u => { if (P.mv !== mv) return; if (u >= 1) { keep(null); put9(st1, 1); return; } const q = { ...lane(way, st0, st1, u * DUR) }, z = q.z; ['tx', 'ty', 'sx', 'sy'].forEach(k => { q[k] = a0[k] + (st1[k] - a0[k]) * z; }); keep(q); put9(q, Math.min(.999, u)); }, 0, x => x);
        else tween(MV, u => { if (P.mv !== mv) return;   /* 移動到一半又要換位置：從現在的位置、現在的速度接著走（12/29 以前會先煞停再重新起步），舊的那段作廢 */ const p = slide(u), q = {}, c = v0 && u < 1 ? u * MV * Math.exp(-9.5 * .88 * u) : 0; for (const k in st1) q[k] = a0[k] + (st1[k] - a0[k]) * p + (c ? v0[k] * c : 0); keep(u >= 1 ? null : q); if (P.lane === 'box' && u < 1) detour(q, st0, st1, u); put9(q, u); }, 0, x => x);
        P.box = { x: bx, y: by, w: bw, h: bh }; P.s = s; P.ox = ox; P.oy = oy;
        const cap2 = capOf(F, id); let ce = P.el.querySelector('.cap');   // 同一塊面板換了標題：標題跟著換
        if ((cap2 || '') !== (ce ? ce.dataset.raw ?? ce.textContent : '')) { if (!cap2) { if (ce) ce.remove(); } else { if (!ce) { ce = document.createElement('div'); ce.className = 'cap'; P.el.appendChild(ce); } const c3 = ce; c3.style.opacity = 0; if (SB.mtSet) SB.mtSet(c3, cap2); else c3.textContent = cap2; tween(.4, p => c3.style.opacity = p, .2); } } }
      P.el.classList.toggle('zoom', !!L.zoom); P.el.classList.toggle('pin', !!L.pin); P.el.classList.toggle('bare', !!(r.node.dataset && r.node.dataset.bare));   /* bare：內容自己就是一張卡（題目卡），外面不再套一層框 */
      P.inner.style.width = r.w + 'px';   // 內層寬度固定成量的時候的寬度：縮小顯示時 HTML 字才不會換行變高、跑出面板
      /* 內容完全沒變（邊寫邊播時每多一格就整段重載、同一塊又被 show 一次）：留著原本那份，不換新的。
         以前一律換成新複製的 svg → 裡面的 SMIL 動畫（彈簧木塊、單擺、軌道…）每次都從第 0 秒重來，
         而且新舊對位的動畫又把木塊從舊位置拉過去 → 12/20 他看到「木塊一開始會跳動，等分鏡寫完才穩定」 */
      const same = F.rendered[id] && P.node && P.node.__src === F.rendered[id].node;
      const isNew = !P.node; if (isNew) P.from = null;
      if (F.rendered[id] && !same) { const src9 = F.rendered[id].node, nn = SB.ready && SB.ready(src9) || (n => SB.skin ? SB.skin(n) : n)(src9.cloneNode(true)); nn.__src = src9;   /* SB.ready：look.js 趁空檔先換好的那一份 */   /* 深色配色（mixa/dark.js）：新舊比對前就換好顏色 */ swapContent(P, nn, s, lag.get(id) || 0, P.spec === JSON.stringify(F.cur.get(id)), P.spec && (JSON.parse(P.spec) || {}).kind === (F.cur.get(id) || {}).kind); upright(P); }
      else if (isNew) P.inner.style.transform = tf(s, ox, oy);   /* 舊面板的縮放交給上面那段補間：以前這裡直接設成最後的大小，每次換格都會閃一格 */
      if (F.rendered[id]) { P.rw = r.w; P.rh = r.h; } P.zoom = !!L.zoom;
      P.spec = JSON.stringify(F.cur.get(id));
      if (SB.onPanel) try { SB.onPanel(P, s, id); } catch (e) { }   /* 外掛面板：放進畫面、縮放改變時通知 */
    });
    loopLead(F);
    // 焦點：其他面板變淡、被點名的元素加框
    const fids = new Set(F.focus.map(x => String(x).split(':')[0]));
    for (const [id, P] of SB.panels) { const target = 1; const o0 = +(P.el.dataset.op || 1); P.el.dataset.op = target; if (o0 !== target) tween(.5, p => P.el.style.filter = p >= 1 && target === 1 ? '' : `opacity(${o0 + (target - o0) * p})`, .2); else if (target === 1) P.el.style.filter = ''; }   /* 不透明度 1 時拿掉 filter：每塊面板一直掛著 filter 會各自多一層合成、動畫時整塊重畫 */
    const tSettle = Math.max(1.2, Math.min(F.dur - .35, 3.3)); SB.tweens.push({ t0: SB.time + tSettle, dur: .01, fn: p => { if (p >= 1 && SB.frames[SB.fi] === F) settle(F); } });   // 每格定格後重畫成最終狀態：清殘影、補完沒跑完的描線，再查一次重疊
    if (SB.onFrame) try { SB.onFrame(F, fi); } catch (e) { console.warn('onFrame', e); }   /* 外掛（MIX A 標註層 marks.js）：換格時通知 */
    SB.tweens.push({ t0: SB.time + 1.0, dur: .01, fn: p => { if (p >= 1) drawFocus(F); } }); [1.8, 2.6].forEach(d => SB.tweens.push({ t0: SB.time + d, dur: .01, fn: p => { if (p >= 1 && SB.frames[SB.fi] === F) drawFocus(F, true); } }));   // 面板還在移動／縮放時框會錯位：之後再對齊兩次（不重播動畫）
  }
  function settle(F) {
    for (const [id, P] of SB.panels) { if (P.dead) continue; [...P.inner.children].forEach(c => { if (c !== P.node) c.remove(); });   // 上一版的殘影
      const acts = P.node && P.node.querySelector('[data-in]'); if (P.node) P.node.querySelectorAll('*').forEach(e => { if (e.closest('[data-kin]')) return; if (acts) { const u = e.closest('[data-in]'); if (u && u.__till > SB.time) return; }   /* 外掛面板（Kinema）自己管畫面 */ const st = e.style; if (!st) return; if (st.strokeDasharray || st.strokeDashoffset) { st.strokeDasharray = ''; st.strokeDashoffset = ''; } if (e.__mk) { e.__mk.forEach(([a, v]) => e.setAttribute(a, v)); e.__mk = null; } if (st.fillOpacity !== '') st.fillOpacity = ''; if (st.opacity !== '') st.opacity = ''; if (acts && st.clipPath) st.clipPath = ''; if (st.transform && (e instanceof HTMLElement || e.__anim)) st.transform = '';
        const tr = e.getAttribute && e.getAttribute('transform'); if (tr && /^translate\([^)]*\)\s/.test(tr) && e.__baseTf !== undefined) e.setAttribute('transform', e.__baseTf); }); }
    [...stage.querySelectorAll('.panel[data-dead]')].forEach(e => e.remove());
    { let i = 0; for (const [, P] of SB.panels) if (!P.dead) SB.tweens.push({ t0: SB.time + .3 + .1 * i++, dur: .01, fn: p => { if (p >= 1 && SB.frames[SB.fi] === F && !(P.node && P.node.querySelector('[data-in]') && [...P.node.querySelectorAll('[data-in]')].some(e => e.__till > SB.time))) preShape(P); } }); }
    const c = SB.check(); const fi = SB.frames.indexOf(F); F.stageOv = c.overlap; if (c.overlap.length) SB.issues.push({ kind: 'stage-ov', frame: fi, msg: c.overlap.map(x => x.join('／')).join('；') });
    drawFocus(F, true); }
  /* 曲線圖換了長寬比：曲線和座標軸跟著框一起伸縮，字不可以跟著被壓扁 → 每一步把字反向拉回正常比例 */
  /* 圖裡的東西從舊位置滑過來。SVG 的字每改一次位置瀏覽器就要重排一次，收尾那段每步不到半個像素，看不出來就不寫（12/26） */
  function slip(e, X, Y, base, px) { let last = Infinity; const D = Math.hypot(X, Y) * (px || 1); tween(MV, p => { const u = p >= 1 ? 0 : 1 - p; if (u && Math.abs(last - u) * D < .5) return; last = u; e.setAttribute('transform', u ? `translate(${(X * u).toFixed(2)},${(Y * u).toFixed(2)}) ${base}` : base); }, 0, glide); }
  function upright(P) { const n = P.node; if (!n || !P.sq) return; const L = [...n.querySelectorAll('text')].slice(0, 80).map(t => { let b; try { b = t.getBBox(); } catch (e) { return null; } return b.width ? { t, x: b.x + b.width / 2, y: b.y + b.height / 2, last: '' } : null; }).filter(Boolean), mv = P.mv; let r9 = 9; P.sq = 0;
    tween(MV, p => { if (P.mv !== mv) p = 1; const q = P.at, r = p >= 1 || !q ? 1 : Math.sqrt(q.sx / q.sy); if (p < 1 && Math.abs(r - r9) < .012) return; r9 = r; for (const o of L) { let c = o.t.getAttribute('transform') || ''; if (o.last && c.endsWith(o.last)) c = c.slice(0, -o.last.length); o.last = Math.abs(r - 1) < .01 ? '' : ` translate(${o.x},${o.y}) scale(${(1 / r).toFixed(4)},${r.toFixed(4)}) translate(${-o.x},${-o.y})`; if (c + o.last) o.t.setAttribute('transform', c + o.last); else o.t.removeAttribute('transform'); } }, 0, glide); }
  const plotBox = (n, w, h) => { const e = n.querySelector && n.querySelector('path[data-box]'), v = e && e.dataset.box.split(',').map(Number); if (!(v && v.length === 4 && v.every(isFinite) && v[2] > 0 && v[3] > 0)) return null; const V = (e.ownerSVGElement || e.closest('svg')).viewBox.baseVal; if (!V || !(V.width > 0)) return v; const kx = w / V.width, ky = h / V.height; return [(v[0] - V.x) * kx, (v[1] - V.y) * ky, v[2] * kx, v[3] * ky]; };   /* 座標框在圖裡的位置（換成內層的像素；svg 的 viewBox 可能裁過邊） */
  const MV = .78;   /* 換格時框、整張圖、圖裡每個東西的移動都用這個秒數和 glide：不同步的話曲線會跟座標軸錯開 */
  const tf4 = q => `translate(${q.tx}px,${q.ty}px) scale(${q.sx},${q.sy})`;
  const tf = (s, ox, oy) => `translate(${PAD - ox * s}px,${PAD - oy * s}px) scale(${s})`;
  function keyed(root) { const m = new Map(); root.querySelectorAll('[data-k]').forEach(e => { let k = e.dataset.k || e.getAttribute('data-k'); if (!m.has(k)) m.set(k, e); });
    root.querySelectorAll('[data-bk]').forEach(e => { const k = 'bs:' + e.getAttribute('data-bk'); if (!m.has(k)) m.set(k, e); });   /* 軸線、刻度、刻度數字：同一張圖換格時留著，不重畫 */
    root.querySelectorAll('text').forEach(t => { if (t.closest('[data-k],[data-bk]') || t.querySelector('set,animate[repeatCount]')) return;   /* 自己會變的字（倒數、逐格讀數）不拿來對位 */ const k = 'tx:' + t.textContent.trim(); if (t.textContent.trim() && !m.has(k)) m.set(k, t); }); return m; }
  /* ---------- 式子換成下一條（12/26）----------
     根因：式子整行是一塊，換了內容就是「舊的淡出、新的淡入」，9.8 和 13.9 疊在一起，也看不出是哪個符號變了。
     現在：兩條式子逐個符號比對（最長共同順序），一樣的符號滑到新位置，不見的先退，新的在它的位置補進來。 */
  const texToks = r => [...r.querySelectorAll('.katex-html *')].filter(e => !e.children.length && (e.textContent.replace(/\u200b/g, '').trim() || e.classList.contains('frac-line'))), tokOf = e => e.classList.contains('frac-line') ? '—' : e.textContent + (e.closest('.msupsub') ? '^' : '');
  function lcs(a, b) { const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = a[i] === b[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]); const o = []; for (let i = 0, j = 0; i < n && j < m;) if (a[i] === b[j]) { o.push([i, j]); i++; j++; } else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++; return o; }
  function pairTex(old, node) {
    const rows = n => [...n.querySelectorAll('.texl,[data-eq]'), ...(n.matches('.texl,[data-eq]') ? [n] : [])].filter(r => r.querySelector('.katex')), id = r => (r.dataset.k || '') + '|' + r.textContent, a0 = rows(old), b0 = rows(node), ia = new Set(a0.map(id)), ib = new Set(b0.map(id)), A = a0.filter(r => !ib.has(id(r))), B = b0.filter(r => !ia.has(id(r))), C = [];
    if (!A.length || !B.length || A.length * B.length > 60) return []; const ta = A.map(texToks), tb = B.map(texToks), sa = ta.map(t => t.map(tokOf)), sb = tb.map(t => t.map(tokOf));
    A.forEach((a, i) => B.forEach((b, j) => { if (sa[i].length > 120 || sb[j].length > 120) return; const m = lcs(sa[i], sb[j]), v = m.length / Math.max(1, Math.min(sa[i].length, sb[j].length)); if (v >= .4 && m.length > 1) C.push({ v: v - Math.abs(i - j) * .05, a, b, m: m.map(([x, y]) => [ta[i][x], tb[j][y]]), A: ta[i], B: tb[j] }); }));
    const used = new Set(), out = []; C.sort((x, y) => y.v - x.v).forEach(q => { if (used.has(q.a) || used.has(q.b)) return; used.add(q.a); used.add(q.b); q.r = q.m.map(([x]) => x.getBoundingClientRect()); out.push(q); }); return out; }
  function texFlip(q) {
    const row = q.b, kk = row.getBoundingClientRect().width / (row.offsetWidth || 1) || 1, same = new Set(q.m.map(m => m[1])), gone = new Set(q.m.map(m => m[0]));
    q.a.style.opacity = 1; q.A.forEach(e => { if (gone.has(e)) e.style.visibility = 'hidden'; else tween(.14, p => e.style.opacity = 1 - p, 0, out); });
    /* 先一次改完、再一次量完：邊改邊量會讓瀏覽器每個符號重排一次，長式子換格那一瞬會頓一下 */
    const fix = q.m.map(([, e]) => e.classList.contains('frac-line') || !!e.closest('.delimsizing,.delimsizinginner,.mopen,.mclose')); q.m.forEach(([, e]) => { if (!e.classList.contains('frac-line') && !e.closest('.delimsizing')) e.style.display = 'inline-block';  }); const R1 = q.m.map(([, e]) => e.getBoundingClientRect());
    q.m.forEach(([, e], i) => { const a = q.r[i], bar = e.classList.contains('frac-line'), b = R1[i]; if (!b.width || !a.width) return; const k = fix[i] ? 1 : Math.max(.5, Math.min(2, a.height / b.height)), x = (a.left + a.width / 2 - b.left - b.width / 2) / kk, y = (a.top + a.height / 2 - b.top - b.height / 2) / kk, w = bar ? a.width / b.width : k; if (Math.abs(x) + Math.abs(y) < .5 && Math.abs(w - 1) < .02) { e.style.display = ''; return; }
      e.style.transformOrigin = 'center'; tween(MV, p => { if (p >= 1) { e.style.transform = e.style.display = ''; return; } e.style.transform = `translate(${x * (1 - p)}px,${y * (1 - p)}px) scale(${w + (1 - w) * p},${k + (1 - k) * p})`; }, 0, glide); });
    q.B.filter(e => !same.has(e)).forEach((e, i) => { e.style.opacity = 0; tween(.3, p => e.style.opacity = p >= 1 ? '' : p, .14 + Math.min(.3, i * .03), out); });
    row.querySelectorAll('svg').forEach(e => { e.style.opacity = 0; tween(.3, p => e.style.opacity = p >= 1 ? '' : p, .14, out); }); }

  /* 表格、推導多了一列：整張會重新縮放，原本那幾列的每一格從舊的位置、舊的大小接著走。以前字會先瞬間變小一號再長回來 */
  function rowFlip(a, b) { const A = [...a.children], B = [...b.children]; if (A.length !== B.length) return false; const kid = c => c.firstElementChild || c, R0 = A.map(c => kid(c).getBoundingClientRect()), R1 = B.map(c => kid(c).getBoundingClientRect()), T = B.map(c => c.getBoundingClientRect());
    B.forEach((c, i) => { const r0 = R0[i], r1 = R1[i], z = T[i].width / (c.offsetWidth || 1) || 1; if (!r1.width || !r0.width || !c.textContent.trim()) return; const K = r0.height / r1.height, x = (r0.left + r0.width / 2 - r1.left - r1.width / 2) / z, y = (r0.top + r0.height / 2 - r1.top - r1.height / 2) / z; if (!(K > .3 && K < 3)) return;
      c.style.transformOrigin = `${(r1.left + r1.width / 2 - T[i].left) / z}px ${(r1.top + r1.height / 2 - T[i].top) / z}px`; tween(MV, p => c.style.transform = p >= 1 ? '' : `translate(${x * (1 - p)}px,${y * (1 - p)}px) scale(${K + (1 - K) * p})`, 0, glide); }); return true; }

  /* ---------- 變身（12/29 Richard：A 元件絲滑變形到 B 元件，再變形到 C 元件）----------
     根因：以前只有「同一種圖、名字對得上」的東西會變過去；換成另一種圖就整張淡出、另一張淡入，兩張圖之間沒有關係。
     做法：把舊圖和新圖都拆成一個一個形狀（框、圓、線、曲線、扇形、表格的格子），每個形狀都換成同樣點數的外框，挑最近、最像的配成一對，外框一點一點流過去。
           舊的比較多＝幾個流進同一個；新的比較多＝一個分成幾個。行進方向前面的點先走、後面的點晚一點，所以是「流」過去，不是硬拉。
           流到定位那一刻換成真正的元件，之後照舊。只管形狀，字照原本的方式（一樣的字滑過去，新的字浮上來）。
     不碰：一直在動的東西、有先後順序的演出裡「還沒輪到」的東西（重點先後不能亂）。SB.noFlow=true 全關。 */
  const FN = 48, SHP = 'path,rect,circle,ellipse,polygon,polyline,line,td,th,.fbox', NOPE = 'defs,marker,clipPath,mask,pattern,symbol,[data-late],[data-loop],[data-own],[data-kin],.katex,[data-fx^="js:"]';
  /* 一個形狀 → FN 個點（自己的座標）。角落一定留一個點，方的才不會變圓角 */
  function ringOf(e) { const t = e.tagName.toLowerCase(), g = k => parseFloat(e.getAttribute(k)) || 0; let V = null, closed = true;
    if (t === 'rect') { const x = g('x'), y = g('y'), w = g('width'), h = g('height'), r = Math.min(g('rx') || g('ry'), w / 2, h / 2); if (!(w > 0 && h > 0)) return null; if (r > 1) { V = []; [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]].forEach(([a, b, d]) => { for (let i = 0; i <= 4; i++) { const q = (d + i * 22.5) * Math.PI / 180; V.push([a + r * Math.cos(q), b + r * Math.sin(q)]); } }); } else V = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
    else if (t === 'circle' || t === 'ellipse') { const a = t === 'circle' ? g('r') : g('rx'), b = t === 'circle' ? a : g('ry'), x = g('cx'), y = g('cy'); if (!(a > 0 && b > 0)) return null; const o = []; for (let i = 0; i < FN; i++) { const q = i / FN * 2 * Math.PI - Math.PI / 2; o.push([x + a * Math.cos(q), y + b * Math.sin(q)]); } return { P: o, closed }; }
    else if (t === 'line') { V = [[g('x1'), g('y1')], [g('x2'), g('y2')]]; closed = false; }
    else if (t === 'polygon' || t === 'polyline') { const n = (e.getAttribute('points') || '').match(NUMRE) || []; V = []; for (let i = 0; i + 1 < n.length; i += 2) V.push([+n[i], +n[i + 1]]); closed = t === 'polygon'; }
    else { const d = e.getAttribute('d') || ''; if (!d || d.length > 30000) return null; if ((d.match(/m/gi) || []).length > 1) return null; /* 一條路徑裡好幾段（箭頭、格線）：拆不開，照原本的方式 */ closed = /z\s*$/i.test(d);
      if (/^[\sMLZz0-9.,eE+-]*$/.test(d)) { const n = d.match(NUMRE) || []; V = []; for (let i = 0; i + 1 < n.length; i += 2) V.push([+n[i], +n[i + 1]]); }
      else { let L = 0; try { L = e.getTotalLength(); } catch (_) { } if (!(L > 1 && L < 20000)) return null; const o = [], m = closed ? FN : FN - 1; for (let i = 0; i < FN; i++) { const q = e.getPointAtLength(L * i / m); o.push([q.x, q.y]); } return { P: o, closed }; } }
    if (!V || V.length < 2) return null; if (closed && Math.hypot(V[0][0] - V[V.length - 1][0], V[0][1] - V[V.length - 1][1]) < .01) V.pop(); const n = closed ? V.length : V.length - 1, S = [], C = [0]; for (let i = 0; i < n; i++) { const a = V[i], b = V[(i + 1) % V.length]; S.push(Math.hypot(b[0] - a[0], b[1] - a[1])); C.push(C[i] + S[i]); } const T = C[n]; if (!(T > .5)) return null;
    if (n > FN / 2) { const o = [], m = closed ? FN : FN - 1; for (let i = 0, j = 0; i < FN; i++) { const q = T * i / m; while (j < n - 1 && C[j + 1] < q) j++; const a = V[j], b = V[(j + 1) % V.length], u = S[j] ? (q - C[j]) / S[j] : 0; o.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } return { P: o, closed }; }
    const room = closed ? FN : FN - 1, c = S.map(v => 1 + Math.floor((room - n) * v / T)); let left = room - c.reduce((a, b) => a + b, 0); for (const i of S.map((v, i) => i).sort((a, b) => S[b] - S[a])) { if (left-- <= 0) break; c[i]++; }
    const o = []; for (let i = 0; i < n; i++) { const a = V[i], b = V[(i + 1) % V.length]; for (let k = 0; k < c[i]; k++) o.push([a[0] + (b[0] - a[0]) * k / c[i], a[1] + (b[1] - a[1]) * k / c[i]]); } if (!closed) o.push(V[V.length - 1]); return { P: o, closed }; }
  const paintOf = (v, e, cs, k) => { let k9 = 1; if (!v || v === 'none') return null; const u = /url\(["']?#([^"')]+)/.exec(v); if (u) { const g = document.getElementById(u[1]), t = g && g.querySelectorAll('stop'); if (!t || !t.length) return null; const c9 = getComputedStyle(t[t.length >> 1]); v = c9.stopColor; k9 = parseFloat(c9.stopOpacity); } const c = rgbOf(v); if (!c) return null; const m = /rgba\([^)]*,\s*([\d.]+)\)/.exec(v), a = (m ? +m[1] : 1) * (k ? parseFloat(cs[k]) : 1) * k9; return a > .02 ? { c, a: isFinite(a) ? a : 1 } : null; };
  const bs9 = e => e.closest('[data-bs],[data-k="axes"]');
  /* 收集一張圖裡看得到的形狀；座標一律換成內層（.inner）的 */
  function shapesOf(root, skip, box, late, cap = 26) { const out9 = [], all = [...(root.matches && root.matches(SHP) ? [root] : []), ...root.querySelectorAll(SHP)]; if (all.length > 320) return out9; const R9 = root.getBoundingClientRect();
    for (const e of all) { if (e.closest(NOPE) || skip(e)) continue; const bs = e.closest('[data-bs]'); if (bs && bs.getAttribute('data-bs') !== 'a') continue; if (e.closest('[data-k="grid"]')) continue; let q = e, moving = false; for (; q && q !== root.parentNode; q = q.parentNode) if ([...q.children].some(c => /^(animate|animateMotion|animateTransform|set)$/i.test(c.tagName))) { moving = true; break; } if (moving) continue;
      const u = late && e.closest('[data-in]'); if (u && +u.getAttribute('data-in') - late.lo > .35) continue; const r = e.getBoundingClientRect(); if (r.width + r.height < 7) continue; /* 比畫面大、被裁掉一部分的（地圖上的整個國家）：外框會跑出卡片 */ if (r.left < R9.left - 16 || r.top < R9.top - 16 || r.right > R9.right + 16 || r.bottom > R9.bottom + 16) continue; out9.push({ e, r, area: Math.max(r.width, 3) * Math.max(r.height, 3) }); }
    out9.sort((a, b) => b.area - a.area); const L = []; for (const o of out9) { if (L.length >= cap) break; const cs = getComputedStyle(o.e), html = !(o.e instanceof SVGElement); let op = 1; for (let q = o.e; q && q !== root.parentNode; q = q.parentNode) { op *= opT(q); if (q.style && q.style.visibility === 'hidden') op = 0; } if (op < .05 || cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (html) { o.f = paintOf(cs.backgroundColor, o.e, cs); o.s = ['Top', 'Right', 'Bottom', 'Left'].every(d => parseFloat(cs['border' + d + 'Width']) > 0 && cs['border' + d + 'Style'] !== 'none') /* 只有一邊有線的不是框 */ ? paintOf(cs.borderBottomColor, o.e, cs) : null; o.w = parseFloat(cs.borderBottomWidth) || 0; const X = v => (v - box.x) / box.kx, Y = v => (v - box.y) / box.ky, a = X(o.r.left), b = Y(o.r.top), c = X(o.r.right), d = Y(o.r.bottom), P = [], m = FN / 4; [[a, b, c, b], [c, b, c, d], [c, d, a, d], [a, d, a, b]].forEach(([x, y, z, w]) => { for (let i = 0; i < m; i++) P.push([x + (z - x) * i / m, y + (w - y) * i / m]); }); o.P = P; o.closed = true; }
      else { o.f = paintOf(cs.fill, o.e, cs, 'fillOpacity'); o.s = paintOf(cs.stroke, o.e, cs, 'strokeOpacity'); const g = ringOf(o.e), M = g && o.e.getScreenCTM(); if (!M) continue; if (!g.closed && !(o.f && o.s === null)) o.f = null; const k = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)); o.w = o.s ? (parseFloat(cs.strokeWidth) || 1) * (cs.vectorEffect === 'non-scaling-stroke' ? 1 : k) / Math.sqrt(box.kx * box.ky) : 0; o.closed = g.closed; o.P = g.P.map(([x, y]) => [(M.a * x + M.c * y + M.e - box.x) / box.kx, (M.b * x + M.d * y + M.f - box.y) / box.ky]); }
      if (!o.f && !o.s) continue; o.op = op; let x = 0, y = 0; o.P.forEach(p => { x += p[0]; y += p[1]; }); o.cx = x / FN; o.cy = y / FN; o.sz = (o.closed ? Math.sqrt(o.area) : Math.hypot(o.r.width, o.r.height) * .6) / Math.sqrt(box.kx * box.ky); o.dg = Math.hypot(o.r.width, o.r.height) / Math.sqrt(box.kx * box.ky); o.html = html; o.ax = !!bs9(o.e); L.push(o); }
    return L; }
  /* 圖停穩、沒事做的時候先把形狀量好，換圖那一格就少做一半 */
  function preShape(P) { const n = P.node; if (!n || SB.noFlow || n.__shp && n.__shp.w === P.inner.offsetWidth || n.querySelector('[data-kin]')) return; const inner = P.inner, r = inner.getBoundingClientRect(); if (!(r.width > 2) || !inner.offsetHeight) return; const box = { x: r.left, y: r.top, kx: r.width / inner.offsetWidth, ky: r.height / inner.offsetHeight }; n.__shp = { L: shapesOf(n, () => false, box, null, 60), w: inner.offsetWidth }; }
  const areaS = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
  /* 兩圈點對齊：同一個繞法、起點轉到總距離最短 */
  function align(a, b) { let A = a.P, B = b.P; if (a.closed && !b.closed || !a.closed && b.closed) { const fold = Q => { const o = [], h = FN / 2; for (let i = 0; i < FN; i++) { const j = i < h ? i * 2 : (FN - 1 - i) * 2 + 1; o.push(Q[Math.min(FN - 1, j)]); } return o; }; if (a.closed) B = fold(B); else A = fold(A); }
    const closed = a.closed || b.closed, X = new Float64Array(FN * 2), Y = new Float64Array(FN * 2); if (a.closed && b.closed && areaS(A) * areaS(B) < 0) A = A.slice().reverse(); for (let i = 0; i < FN; i++) { X[2 * i] = A[i][0] - a.cx; X[2 * i + 1] = A[i][1] - a.cy; Y[2 * i] = B[i][0] - b.cx; Y[2 * i + 1] = B[i][1] - b.cy; }
    /* k＝從第幾個點開始對，d＝往前或往後繞 */ const cost = (k, d, step) => { let c = 0; for (let i = 0; i < FN; i += step) { const q = 2 * ((k + d * i + FN) % FN), u = X[q] - Y[2 * i], v = X[q + 1] - Y[2 * i + 1]; c += u * u + v * v; } return c; };
    if (!closed) return [cost(FN - 1, -1, 4) < cost(0, 1, 4) ? A.slice().reverse() : A, B, false]; let k0 = 0, c0 = Infinity; for (let k = 0; k < FN; k += 3) { const c = cost(k, 1, 4); if (c < c0) { c0 = c; k0 = k; } } c0 = Infinity; let k1 = k0; for (let k = k0 - 2; k <= k0 + 2; k++) { const z = (k + FN) % FN, c = cost(z, 1, 2); if (c < c0) { c0 = c; k1 = z; } } return [A.slice(k1).concat(A.slice(0, k1)), B, true]; }
  /* 舊圖流成新圖。回傳新圖裡「已經由變身接手」的元素，外面就不要再讓它進場一次 */
  const AXF = .5;   /* 舊圖的軸變成新圖的軸花幾秒 */
  function flow(P, old, node, isOld, isNew, alien, fr) {
    if (SB.noFlow || !old || old.querySelector('[data-kin]') || node.querySelector('[data-kin]')) return []; const inner = P.inner, ir = inner.getBoundingClientRect(); if (!(ir.width > 2) || !inner.offsetWidth || !inner.offsetHeight) return []; const box = { x: ir.left, y: ir.top, kx: ir.width / inner.offsetWidth, ky: ir.height / inner.offsetHeight };
    /* 先量好的是舊縮放下的座標：跟舊圖一樣換算到新的起點縮放 */ const { a0, st0 } = fr, zx = st0.sx / a0.sx, zy = st0.sy / a0.sy, ex = (st0.tx - a0.tx) / a0.sx, ey = (st0.ty - a0.ty) / a0.sy, kz = Math.sqrt(zx * zy);
    const O = old.__shp ? old.__shp.L.filter(o => o.e.isConnected && !isOld(o.e)).slice(0, 26).map(o => ({ ...o, P: o.P.map(p => [ex + p[0] * zx, ey + p[1] * zy]), cx: ex + o.cx * zx, cy: ey + o.cy * zy, sz: o.sz * kz, w: o.w * kz, dg: o.dg * kz })) : shapesOf(old, isOld, box); if (!O.length) return []; const ins = [...node.querySelectorAll('[data-in]')].filter(e => !e.closest(NOPE)).map(e => +e.getAttribute('data-in') || 0), N = shapesOf(node, isNew, box, { lo: ins.length ? Math.min(...ins) : 0 }); if (!N.length) return [];
    /* 新圖有新的軸（12/29）：軸只能由軸變來；曲線、長條等軸和刻度站好才變過去；點不變形，照順序最後放上去。以前全部一起變，曲線和點都比軸早到 */
    const newAx = N.some(b => b.ax); if (newAx) for (let j = N.length - 1; j >= 0; j--) if (!N[j].ax && N[j].dg < 36) N.splice(j, 1);
    const D = Math.hypot(inner.offsetWidth, inner.offsetHeight) || 1, price = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy) / D + Math.abs(Math.log(a.sz / b.sz)) * .22 + (a.closed !== b.closed ? .5 : 0) + (!!a.f !== !!b.f ? .15 : 0) + (a.f && b.f || a.s && b.s ? Math.hypot(...(a.f && b.f ? [a.f.c, b.f.c] : [a.s.c, b.s.c]).reduce((p, q) => p.map((v, i) => (v - q[i]) / 900))) : 0);
    /* 大小差太多（整張卡片縮成一個小黑點）看起來不是變形，是塌掉：不配。線和面只有大小接近時才互變；分裂、合併只在同一類裡 */ const can = (a, b, more) => { if (newAx && a.ax !== b.ax) return false; const g = Math.log(b.sz / a.sz), k = g > 0 ? g * .7 : -g; /* 長大可以比縮小多一點：小方塊鼓成大圓很自然 */ return a.closed === b.closed ? k < (more ? 1.3 : 1.7) : !more && !b.ax && !a.ax && Math.abs(Math.log(a.dg / b.dg)) < 1; };
    const C = []; O.forEach((a, i) => N.forEach((b, j) => { if (can(a, b)) C.push([price(a, b), i, j]); })); C.sort((x, y) => x[0] - y[0]);
    /* 主角先挑：換成別種圖時，新圖最大的幾個形狀先選（軸線最後），曲線才會由剛才的主圖變過來 */ if (alien) { const rk = N.map((b, j) => [j, (b.ax ? 0 : 1e9) + b.area]).sort((x, y) => y[1] - x[1]), at = []; rk.forEach(([j], i) => at[j] = i < 3 && !N[j].ax ? i : N[j].ax ? 5 : 4); C.sort((x, y) => at[x[2]] - at[y[2]] || x[0] - y[0]); }
    const uo = new Set(), un = new Set(), pair = []; for (const [c, i, j] of C) { if (uo.has(i) || un.has(j) || !alien && c > .75) continue; uo.add(i); un.add(j); pair.push([O[i], N[j], 0]); }
    /* 剩下的新形狀從最近的舊形狀分出來；剩下的舊形狀流進最近的新形狀 */
    if (alien) { let room = 30 - pair.length; N.forEach((b, j) => { if (un.has(j) || room <= 0) return; const a = O.filter(q => can(q, b, 1)).sort((p, q) => price(p, b) - price(q, b))[0]; if (!a) return; un.add(j); room--; pair.push([a, b, 1]); }); O.forEach((a, i) => { if (uo.has(i) || room <= 0) return; const b = N.filter(q => can(a, q, 1)).sort((p, q) => price(a, p) - price(a, q))[0]; if (!b) return; uo.add(i); room--; pair.push([a, b, 2]); }); }
    if (!pair.length) return []; pair.sort((x, y) => y[1].area - x[1].area); const hold9 = newAx ? (pair.some(p => p[1].ax && p[2] !== 2) ? AXF + .06 : LINE_T) + BASE_T - LINE_T : 0;
    const later = f => HOLD ? HOLD.push(f) : f(), g = el('svg', { width: 1, height: 1, 'data-flow': 1 }); g.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none;z-index:-2'; g.__sk = 1; /* 顏色是從換好色的圖讀來的，深色外觀不要再換一次 */
    /* 量在換圖那一格，對點和畫外框留到下一格：兩份工作分開，平板才不會頓一下 */ let J = null;
    /* 還在等軸的舊形狀：卡片變小或變窄時先收進新的卡片裡，不會懸在外面。回傳每一點要移多少 */ const fitIn = X => { const W = inner.offsetWidth, H = inner.offsetHeight; let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (let n = 0; n < X.length; n += 4) { l = Math.min(l, X[n]); r = Math.max(r, X[n]); t = Math.min(t, X[n + 1]); b = Math.max(b, X[n + 1]); } if (l > -8 && t > -8 && r < W + 8 && b < H + 8) return null; const k = Math.min(1, W / (r - l || 1), H / (b - t || 1)), x0 = Math.max(0, Math.min(W - (r - l) * k, l)), y0 = Math.max(0, Math.min(H - (b - t) * k, t)), F = new Float64Array(FN * 2); for (let i = 0; i < FN; i++) { F[i * 2] = x0 + (X[i * 4] - l) * k - X[i * 4]; F[i * 2 + 1] = y0 + (X[i * 4 + 1] - t) * k - X[i * 4 + 1]; } return { F, w: 0 }; };
    const build = () => pair.map(([a, b, how], n) => { const [A, B, closed] = align(a, b), dx = b.cx - a.cx, dy = b.cy - a.cy, len = Math.hypot(dx, dy) || 1, R = Math.max(1, ...A.map(p => Math.abs((p[0] - a.cx) * dx + (p[1] - a.cy) * dy) / len)); /* 前面的點先走（0），後面的晚走（1） */ const L = Float64Array.from(A, p => (1 - ((p[0] - a.cx) * dx + (p[1] - a.cy) * dy) / len / R) / 2), XY = new Float64Array(FN * 4); for (let i = 0; i < FN; i++) { XY[i * 4] = A[i][0]; XY[i * 4 + 1] = A[i][1]; XY[i * 4 + 2] = B[i][0] - A[i][0]; XY[i * 4 + 3] = B[i][1] - A[i][1]; }
      const e = el('path', { fill: 'none', stroke: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g); return { a, b, how, e, L, XY, closed, wob: Math.min(.1, len / D * .16, .16 * b.sz / len) /* 小東西飛很遠時不要拉成一根針 */, lag: Math.min(.12, n * .008), at: newAx && !b.ax ? hold9 : 0, fit: newAx && !b.ax ? fitIn(XY) : null, len: newAx && b.ax ? AXF / .84 : MV + .16 }; });
    /* 網頁排的東西（表格的格子）：只把底色和框藏起來，裡面的字照原本的方式進退 */ const bare = e => { const st = e.style, o = [st.background, st.borderColor]; st.background = 'none'; st.borderColor = 'transparent'; return () => { st.background = o[0]; st.borderColor = o[1]; }; }, back9 = new Map();
    later(() => pair.forEach(([, b, how]) => { if (how === 2) return; if (b.html) back9.set(b, bare(b.e)); else { b.e.style.opacity = 0; b.e.__anim = 1; } }));
    const mix = (j, k, p, X) => { const u = j.a[k], v = j.b[k], c0 = (u || v), c1 = (v || u); if (!c0) return; const q = Math.min(1, p * 1.25), a = (u ? u.a : 0) * j.a.op * (1 - q) + (v ? v.a : 0) * j.b.op * q; j.e.setAttribute(X, `rgb(${c0.c.map((z, i) => Math.round(z + (c1.c[i] - z) * q)).join()})`); j.e.setAttribute(X + '-opacity', a.toFixed(3)); };
    const T = MV + .16 + hold9; let gone = false; tween(T, u9 => { if (gone) return; if (P.node !== node || u9 >= 1) { gone = true; g.remove(); pair.forEach(([, b, how]) => { if (how === 2) return; if (b.html) back9.get(b)(); else b.e.style.opacity = ''; }); return; }
      if (!(u9 > 0)) return; if (!J) { J = build(); inner.insertBefore(g, node); for (const [a] of pair) if (a.html) { if (!a.bare) a.bare = bare(a.e); } else a.e.style.visibility = 'hidden'; }
      for (const j of J) { const u = Math.max(0, Math.min(1, (u9 * T - j.at) / j.len)), z = Math.max(0, (u - .84) / .16), t = Math.max(0, u * 1.12 - j.lag), X = j.XY; if (j.fit && j.fit.w < 1) { const w = Math.min(1, glide(Math.min(1, u9 * T / .34))), k = u > 0 ? 1 - j.fit.w : w - j.fit.w; j.fit.w += k; for (let i = 0; i < FN; i++) { const p = j.fit.F[i * 2] * k, q = j.fit.F[i * 2 + 1] * k, n = i * 4; X[n] += p; X[n + 1] += q; X[n + 2] -= p; X[n + 3] -= q; } } let d = ''; for (let i = 0; i < FN; i++) { const p = glide(t - j.wob * j.L[i]), n = i * 4; d += (i ? 'L' : 'M') + Math.round((X[n] + X[n + 2] * p) * 10) / 10 + ' ' + Math.round((X[n + 1] + X[n + 3] * p) * 10) / 10; }
        j.e.setAttribute('d', j.closed ? d + 'Z' : d); const p = Math.min(1, glide(t - j.wob / 2)); mix(j, 'f', p, 'fill'); mix(j, 's', p, 'stroke'); j.e.setAttribute('stroke-width', (j.a.w + (j.b.w - j.a.w) * p || (j.a.w || j.b.w)).toFixed(2));
        /* 到定位了：真正的元件先在底下亮起來，這一層再退掉，看不出交接 */ if (j.how !== 2) { if (j.b.html) { if (z && !j.on) { j.on = 1; back9.get(j.b)(); } } else j.b.e.style.opacity = z ? String(Math.min(1, z * 2) * opT(j.b.e)) : 0; j.e.setAttribute('opacity', z > .5 ? (2 - z * 2).toFixed(2) : 1); } else j.e.setAttribute('opacity', u < .5 ? 1 : Math.max(0, 1 - (u - .5) / .3).toFixed(2)); } }, 0, x => x);
    return pair.filter(p => p[2] !== 2).map(p => p[1]).filter(b => !b.html).map(b => b.e).concat(pair.some(p => p[1].html) ? [el('g')] : []); }

  function swapContent(P, node, s, lag, keepT, again) {
    const fr = P.from; P.from = null;
    if (P.node && fr) { const { a0, st0 } = fr, old = P.node; old.style.transformOrigin = '0 0'; old.style.transform = `translate(${(st0.tx - a0.tx) / a0.sx}px,${(st0.ty - a0.ty) / a0.sy}px) scale(${st0.sx / a0.sx},${st0.sy / a0.sy})`; }   /* 框的補間已經把內層換成新圖的起點縮放：舊的那份反向換算回去，留在原地（要在量舊位置之前做，不然每個東西都以為自己沒動） */
    /* 卡片縮小、圖同時換排法時，還沒到位的字和線會有一瞬間在卡片右邊、下面的外面 → 換格這段時間裁在卡片內（左、上留給標題） */
    if (P.node && fr && P.inner.parentNode) { const box = P.inner.parentNode, id = box.__cut = (box.__cut || 0) + 1; box.style.clipPath = 'inset(-40px -8px -8px -40px)'; tween(MV + .05, p => { if (p >= 1 && box.__cut === id) box.style.clipPath = ''; }, 0); }
    const old = P.node; const oldMap = old ? keyed(old) : new Map(); const oldPos = new Map();
    if (!again && !(old && [...keyed(node).keys()].some(k => /^(nm|nr|na|pt|vec|seg|c|axes)(:|$)/.test(k) && oldMap.has(k)))) for (const k of [...oldMap.keys()]) if (k.startsWith('bs:')) oldMap.delete(k);   /* 換成別種圖：軸不是同一條 */
    for (const [k, e] of oldMap) { const r = e.getBoundingClientRect(); oldPos.set(k, r); }
    const sig = e => e.outerHTML.replace(/ style="[^"]*"/g, '').replace(/ id="[^"]*"/g, '').replace(/url\(#[^)]*\)/g, 'url()').replace(/(href)="#[^"]*"/g, '$1=""');   /* 12/21：每次重畫的箭頭頭、漸層、裁切 id 都不一樣（p12_gm…），以前箭頭線、漸層填色每換一格都被當成「變了」淡出再淡入（閃一下） */   /* 比內容不比動畫殘留的 style，不然沒變的東西也會閃一下 */ let oldSig = null;
    const inner = P.inner; const ghost = old; if (ghost) { ghost.style.position = 'absolute'; ghost.style.left = 0; ghost.style.top = 0; ghost.style.zIndex = -1; /* 淡出中的舊圖墊在新圖下面：以前浮在上面，舊的格線會把新的曲線切成一段一段 */ }
    const svgs = q => [...(q.tagName === 'svg' ? [q] : []), ...q.querySelectorAll('svg')].filter(v => !v.ownerSVGElement), T0 = keepT && old ? svgs(old).map(v => { try { return v.getCurrentTime(); } catch (_) { return 0; } }) : null;
    inner.appendChild(node); if (T0) svgs(node).forEach((v, i) => { try { v.setCurrentTime(T0[i] || 0); } catch (_) { } });   /* 只是框變了、內容沒變：動畫接著原本的時間走，不要整張空白再從頭畫一次 */
    P.node = node; inner.style.transform = old && fr ? tf4(fr.a0) : tf(s, P.ox || 0, P.oy || 0);   /* 量位置時就用「起點」的縮放：以前用終點的縮放量、卻從起點的縮放開始動，每個東西都差一截，曲線跟座標軸錯開、跑出框 */
    if (old && fr && fr.whole) { ghost.remove(); return; }   /* 舊的那份立刻拿掉：新的一份從同一個位置、同樣大小接著走；以前慢慢淡出，標題和曲線的名字會疊成兩份 */   /* 內容沒變：整張圖當一個整體縮放，裡面的東西不各自動、也不重畫 */
    /* 沒取名字的標籤只改了數字（N = 39.1 → N = 44.4）：句型一樣、兩邊都只有一個，就當成同一個，滑過去、數字數過去 */
    if (old) { const pat = k => k.replace(/-?\d[\d,]*\.?\d*/g, '#'), one = (ks, other) => { const m = new Map(); for (const k of ks) if (k.startsWith('tx:') && !other.has(k)) { const q = pat(k); if (q !== k && q !== 'tx:#') m.set(q, m.has(q) ? null : k); } return m; }, nk = keyed(node), O = one(oldMap.keys(), nk), N = one(nk.keys(), oldMap);
      for (const [q, k1] of N) { const k0 = O.get(q); if (!k0 || !k1) continue; oldMap.set(k1, oldMap.get(k0)); oldPos.set(k1, oldPos.get(k0)); oldMap.delete(k0); oldPos.delete(k0); } }
    /* 名字跟著標籤走的東西（數線的點、區間、跳躍、曲線上的點）：老師只換了位置和標籤（1/2 → 1/4）時名字也變了，以前就變成「舊的消失、新的冒出來」。
       同一類、兩邊對不到的數量一樣多 → 依順序當成同一個，滑過去（12/25） */
    if (old && !fr?.whole) { const nk = keyed(node); ['nm:', 'nr:', 'na:', 'pt:', 'vec:', 'seg:', 'tl:'].forEach(pf => { const a = [...oldMap.keys()].filter(k => k.startsWith(pf) && !nk.has(k)), b = [...nk.keys()].filter(k => k.startsWith(pf) && !oldMap.has(k)); if (!a.length || a.length !== b.length) return;
      a.forEach((k0, i) => { const k1 = b[i]; oldMap.set(k1, oldMap.get(k0)); oldPos.set(k1, oldPos.get(k0)); oldMap.delete(k0); oldPos.delete(k0); }); }); }
    if (old) { calmIn(old, null); calmIn(node, new Set(oldMap.keys())); } oldSig = new Map([...oldMap].map(([k, e]) => [k, sig(e)]));
    const eq = old && !keepT ? pairTex(old, node) : [];
    /* 同一組事件或步驟換了排法（橫排 → 直排）：每一項裡「字在點的下面」變成「字在點的右邊」，各自滑會疊成一團 → 整份淡出再淡入 */
    const turn = old && fr && (() => { let n = 0, t = 0; const A9 = [], B9 = []; for (const [k, e] of keyed(node)) { if (!/^(tl|st|sp):/.test(k) || !oldPos.has(k)) continue; const a = oldPos.get(k), b = e.getBoundingClientRect(); if (!a.width || !a.height || !b.width || !b.height) continue; n++; if (Math.abs(Math.log(a.width / a.height * b.height / b.width)) > .6) t++; if (k[0] === 't') { A9.push(a); B9.push(b); } } const ax = L => { const r = (p, q) => Math.max(...L.map(z => z[p] + z[q] / 2)) - Math.min(...L.map(z => z[p] + z[q] / 2)); return r('left', 'width') > r('top', 'height'); }; return n > 1 && (!keepT && t > n / 2 || A9.length > 2 && ax(A9) !== ax(B9) /* 時間軸橫的換成直的：年份會在半路疊在一起 */); })();
    const alien = turn || old && fr && !eq.length && ![...keyed(node).keys()].some(k => oldPos.has(k) && !/^(tx|bs):/.test(k)), cut = alien;   /* 對不到同一個東西：先收掉舊的再讓新的進來，不要兩份疊在一起（12/23 以前只有舊圖比較大時才這樣，大圖換成一行式子時字會疊在圖上） */
    
    if (ghost) { const g = ghost; tween(cut ? .16 : .3, p => { g.style.opacity = 1 - p; const q = alien && P.at, o = fr && fr.st0; if (q) { const k = Math.min(1, q.w / o.w, q.h / o.h); g.style.transform = `translate(${(o.tx * k - q.tx) / q.sx}px,${(o.ty * k - q.ty) / q.sy}px) scale(${o.sx * k / q.sx},${o.sy * k / q.sy})`; } });   /* 12/23：換成完全不同的圖時，舊的那份淡出前留在原地；卡片變小就跟著卡片縮小。以前外層往新圖的大小縮放，舊圖也跟著變大、跑出卡片 */ SB.tweens.push({ t0: SB.time + .32, dur: .01, fn: p => { if (p >= 1) g.remove(); } }); }
    if (turn) { node.style.opacity = 0; tween(.22, p => node.style.opacity = p >= 1 ? '' : p, .06, out); }
    const said = q => [...(q.textContent || '').replace(/\s/g, '')].sort().join(''); if (turn && (keepT || said(old) === said(node))) return;   /* 內容沒變、只是橫排換直排：整份直接在，不要從第一個事件重新演一次 */
    if (turn) { oldPos.clear(); oldMap.clear(); }
    const newMap = keyed(node), skipO = new Set(), skipN = new Set(); for (const [k, e] of newMap) if (oldMap.has(k)) { skipO.add(oldMap.get(k)); skipN.add(e); } const inS = S => e => { for (let q = e; q; q = q.parentNode) if (S.has(q)) return true; return false; };
    let k2 = 0; const moved = eq.map(q => q.b); eq.forEach(texFlip);
    /* 新舊兩版都有的東西：新版會從舊位置／舊尺寸接著動，舊版那份立刻藏起來（不然淡出的 0.3 秒會看到兩份疊在一起，數字疊字、長條有殘影） */
    const hideOld = k => { const o = oldMap.get(k); if (o) try { o.style.visibility = 'hidden'; } catch (_) { } };
    const allDraw = [], noOp = h => h.replace(/^(<\w+[^>]*?) opacity="[^"]*"/, '$1');
    /* 新位置一次量完。包在別的有名字的東西裡面的（外層先移了，它的位置才對）等輪到時再量 */
    const top9 = new Map(); for (const [k, e] of newMap) if (oldPos.has(k) && !moved.includes(e) && !(e.parentNode.closest && e.parentNode.closest('[data-k]'))) top9.set(e, e.getBoundingClientRect());
    /* 說明欄從一欄改成兩欄：每一列各自滑到新位置，半路會互相穿過、字疊成一團 → 會撞在一起的那一群不滑，舊的先淡掉、新的直接在新位置出現（12/26） */
    const crossed = old && fr /* 卡片大小沒變、只改數字時照樣滑 */ ? crossing([...top9].map(([e, b]) => { const k = e.getAttribute('data-k'); return { k, e, a: oldPos.get(k), b }; }).filter(q => q.k && q.a && q.a.width > 2 && q.b.width > 2 && (q.e.textContent || '').trim() && !q.e.querySelector('path,line,circle,ellipse,rect,polygon,polyline,image,canvas'))) : null;   /* 只看純文字，圖本身照樣滑過去 */
    if (old && fr && !keepT && !turn && !fr.whole && !SB.noFlow && newMap.size < 400) node.querySelectorAll(DR.join()).forEach(e => { if (!e.closest('defs,marker')) gauge9(e); });   /* 線長也趁還沒改樣式時一起量 */
    HOLD = [];   /* 變身要量的跟上面一起量完，改動先記著，跟其他起始狀態一次寫進去（不多一次重排） */
    const flown = old && fr && !keepT && !turn && !fr.whole ? flow(P, old, node, inS(skipO), inS(skipN), alien, fr) : []; if (cut && !turn && (!flown.length || !(node instanceof SVGElement))) { node.style.opacity = 0; tween(.22, p => node.style.opacity = p >= 1 ? '' : p, flown.length ? .2 : .06, out); }   /* 有變身時由形狀接手，整張不用先消失 */
    try { for (const [k, e] of newMap) {
      if (crossed && crossed.has(e)) { const o = oldMap.get(k), o0 = o ? opT(o) : 0, ot = opT(e); if (o) tween(.14, p => o.style.opacity = (1 - p) * o0, 0, out); e.style.opacity = 0; tween(.3, p => e.style.opacity = p >= 1 ? '' : p * ot, .2, out); continue; }
      if (moved.includes(e)) continue; if (HOLD.length && !top9.has(e) && oldPos.has(k)) flush();
      if (oldPos.has(k)) { const r0 = oldPos.get(k), r1 = top9.get(e) || e.getBoundingClientRect(); let dx = r0.left - r1.left, dy = r0.top - r1.top; const op0 = old && oldMap.get(k);
        if (op0 && ([...e.children].some(c => /^animateMotion$/i.test(c.tagName)) || /^lv:/.test(k) && Math.abs(dx) + Math.abs(dy) > 1 && e.querySelector('animate[repeatCount="indefinite"]'))) { const ot = opT(e); hideOld(k); e.style.opacity = 0; tween(.3, p => e.style.opacity = p >= 1 ? '' : p * ot, MV * .7, out); continue; }   /* 沿著路線跑的點（lv: 也是）：自己有路線，量到的位置每一刻都不同，不可以再加平移（會飛離曲線）；等曲線變好再出現 */
        if (op0 && Math.abs(dx) + Math.abs(dy) < 1 && opT(op0) !== opT(e) && noOp(oldSig.get(k)) === noOp(sig(e))) { const o0 = opT(op0), o1 = opT(e); hideOld(k); e.style.opacity = o0; tween(.4, p => e.style.opacity = p >= 1 ? '' : o0 + (o1 - o0) * p, 0, out); continue; }   /* 只是變亮或變淡：從原本的深淺接著變，不要先消失再出現 */
        if (op0 && e.tagName === 'g' && op0.tagName === 'g' && !/^(axes|grid)$/.test(k) && !e.querySelector('path[data-pts]') && oldSig.get(k) !== sig(e) && deepMorph(op0, e, oldPos)) { hideOld(k); continue; }
        if (op0 && (morphShape(op0, e) || morphD(op0, e))) { dx = 0; dy = 0; hideOld(k); }   /* 同一個長條／圓／框換了大小：直接把尺寸變過去（長條長高、圓變大），不是整塊平移再淡入 */
        if (op0 && countUp(op0, e)) hideOld(k);
        if (op0 && e.tagName === 'g' && e.querySelector('path[data-pts]') && op0.querySelector('path[data-pts]')) { dx = 0; dy = 0; hideOld(k);   /* 曲線自己會變形過去，整組不再平移（以前兩種一起做，曲線會多跑一段）；只有旁邊的名字跟著移 */
          const tx = e.querySelectorAll('text'); op0.querySelectorAll('text').forEach((o, i) => { const t = tx[i]; if (!t || t.textContent !== o.textContent) return; const a = o.getBoundingClientRect(), b = t.getBoundingClientRect(), m = t.getScreenCTM(); if (m && Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 1) { const X = (a.left - b.left) / m.a, Y = (a.top - b.top) / m.d; t.__baseTf = t.getAttribute('transform') || ''; slip(t, X, Y, t.__baseTf, Math.abs(m.a)); } }); }
        const axG = k === 'axes' || k !== 'grid' && e.tagName === 'g' && !!e.querySelector(':scope>[data-bs="a"]') && !e.querySelector('circle,rect,path[data-pts]');   /* 別的圖把軸線放在自己取名的一組裡 */
        if (op0 && (axG || k === 'grid') && e.tagName === 'g' && op0.tagName === 'g' && oldSig.get(k) !== sig(e)) {   /* 座標範圍變了：軸線和每個刻度數字從舊的位置滑到新的位置，跟曲線一起走；沒有對到的淡入 */
          const nm = t => t.tagName === 'text' ? 't' + t.textContent + (t.getAttribute('text-anchor') || '') : ln(t), ln = t => { let b; try { b = t.getBBox(); } catch (e) { return 'p'; } return b.width > 200 && b.height < 3 ? 'h' : b.height > 100 && b.width < 3 ? 'v' : 'p' + b.width.toFixed(0) + 'x' + b.height.toFixed(0); }, seen = {}, isA = t => t.getAttribute('data-bs') === 'a', id9 = t => { const n = (isA(t) ? 'A' : '') + nm(t), i = seen[n] = (seen[n] || 0) + 1; return n + '#' + i; }, M0 = new Map([...op0.children].filter(t => (axG || isA(t)) && /^(text|path|line)$/.test(t.tagName)).map(t => [id9(t), t.getBoundingClientRect()])); for (const n in seen) delete seen[n]; if (axG) hideOld(k); else [...op0.children].forEach(t => { if (isA(t)) t.style.visibility = 'hidden'; });   /* 軸線畫在格線那一組裡的圖（向量）：軸線滑過去，不淡出 */
          [...e.children].forEach(t => { const a = /^(text|path|line)$/.test(t.tagName) && M0.get(id9(t)), b = a && t.getBoundingClientRect(), m = a && e.getScreenCTM(); if (!a || !m) { const ot = opT(t); t.style.opacity = 0; tween(.45, p => t.style.opacity = p >= 1 ? '' : p * ot, .15, out); return; } const X = (a.left + a.width / 2 - b.left - b.width / 2) / m.a, Y = (a.top + a.height / 2 - b.top - b.height / 2) / m.d; if ((Math.abs(X) + Math.abs(Y)) * Math.abs(m.a) < 3) return; /* 差不到 3 個像素看不出來，不必每一格重排 */ slip(t, X, Y, t.__baseTf = t.getAttribute('transform') || '', Math.abs(m.a)); }); continue; }
        if (op0 && e.tagName === 'TR' && op0.tagName === 'TR' && rowFlip(op0, e)) { hideOld(k); if (oldSig.get(k) === sig(e) || e.textContent === op0.textContent) continue; }
        /* 圖上的名稱從「編號＋清單」換成「拉線」：不是同一種東西，位置對不上，拉過去線會指錯地方 → 舊的先淡出，新的在正確的位置淡入 */
        if (op0 && /^fl:/.test(k) && e.tagName === 'g' && op0.tagName === 'g' && [...e.querySelectorAll('*')].map(q => q.tagName).join() !== [...op0.querySelectorAll('*')].map(q => q.tagName).join()) { const o0 = opT(op0), ot = opT(e); op0.style.visibility = 'visible'; tween(.16, p => op0.style.opacity = (1 - p) * o0, 0, out); e.style.opacity = 0; tween(.3, p => e.style.opacity = p >= 1 ? '' : p * ot, .28, out); continue; }
        /* 同一個東西、大小不一樣（字變小、箭頭塊變窄）：從舊的大小接著縮過去。以前只搬左上角，大小兩份會疊在一起 */
        const kx = r0.width / r1.width, ky = r0.height / r1.height, K = Math.sqrt(kx * ky); let zoomed = false;
        if (op0 && !e.__morphed && /^(g|text|div|span)$/i.test(e.tagName) && r1.width > 2 && r1.height > 2 && r0.width > 2 && Math.abs(K - 1) > .06 && kx / ky > .7 && kx / ky < 1.4 && e.textContent === op0.textContent && (dx || dy || !e.querySelector('path[data-pts]')) && !e.parentNode.closest('[data-fl]')) { zoomed = true; hideOld(k); e.dataset.fl = 1;
          if (e instanceof SVGElement) { const pm = e.parentNode.getScreenCTM(), I = pm && pm.inverse(), q = (x, y) => [I.a * x + I.c * y + I.e, I.b * x + I.d * y + I.f]; if (I) { const a = q(r0.left, r0.top), b = q(r1.left, r1.top), base = e.getAttribute('transform') || ''; e.__baseTf = base; tween(MV, p => { if (p >= 1) { e.setAttribute('transform', base); delete e.dataset.fl; return; } const z = K + (1 - K) * p; e.setAttribute('transform', `translate(${a[0] + (b[0] - a[0]) * p - b[0] * z},${a[1] + (b[1] - a[1]) * p - b[1] * z}) scale(${z}) ${base}`); }, 0, glide); } }
          else { const kk = fr ? fr.a0.sx : s; e.style.transformOrigin = '0 0'; tween(MV, p => { if (p >= 1) delete e.dataset.fl; e.style.transform = p >= 1 ? '' : `translate(${dx / kk * (1 - p)}px,${dy / kk * (1 - p)}px) scale(${K + (1 - K) * p})`; }, 0, glide); } }
        if (!zoomed && Math.abs(dx) + Math.abs(dy) > 1 && !e.parentNode.closest('[data-fl]')) { hideOld(k);
          if (e instanceof SVGElement) {   // SVG 元素：把位移疊在原本的 transform 屬性前面（不能用 CSS transform，會蓋掉原本的位置）
            const pm = e.parentNode.getScreenCTM(); const kk = pm ? Math.hypot(pm.a, pm.b) : s; const base = e.getAttribute('transform') || ''; e.__baseTf = base;
            slip(e, dx / kk, dy / kk, base, kk);
          } else { const kk = fr ? fr.a0.sx : s; tween(MV, p => e.style.transform = `translate(${dx / kk * (1 - p)}px,${dy / kk * (1 - p)}px)`, 0, glide); } }
        const pth = e.tagName === 'path' ? e : e.querySelector && e.querySelector('path[data-pts]'); const op = old && oldMap.get(k); const opth = op && (op.tagName === 'path' ? op : op.querySelector && op.querySelector('path[data-pts]'));
        if (pth && opth && pth.dataset.pts && opth.dataset.pts && pth.dataset.pts !== opth.dataset.pts) morphPath(pth, reBox(JSON.parse(opth.dataset.pts), opth.dataset.box, pth.dataset.box), JSON.parse(pth.dataset.pts));
        else if (pth && opth && pth.dataset.pts && pth.dataset.pts === opth.dataset.pts && opT(pth) === opT(opth) && pth.getAttribute('stroke') === opth.getAttribute('stroke')) hideOld(k);   /* 同一條曲線（只是旁邊多了一條、編號換了）：留著，不要先變淡再回來 */
        else if (oldSig.get(k) !== sig(e) && !(Math.abs(dx) + Math.abs(dy) > 1) && !e.__morphed) { const ot = opT(e); e.style.opacity = 0; tween(.4, p => e.style.opacity = p * ot, 0, out); }
      } else allDraw.push(e);
    } } finally { const h = HOLD; HOLD = null; h.forEach(f => f(0)); }
    // 沒對到的：依文件順序一筆一筆畫出來
    const held = [...newMap].filter(([k]) => oldPos.has(k)).map(([, m]) => m).concat(moved, flown); if (flown.length && !flown.some(bs9) && !node.querySelector('[data-bs="a"]')) lag += .2;   /* 舊版也有的（含沒取名字、用文字對位的標籤）：已經接手了，不要再淡入一次 */
    const loose0 = [...node.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect,text,.texl,td,th,div[data-k]')].filter(e => !e.closest('defs,marker,[data-late],[data-own]') && !held.some(m => m.contains(e)));
    /* 底座（軸線、格線、刻度、數字）先站好，資料才進來（12/28）。以前底座和資料各排各的隊，點會浮在還沒畫好的線上 */
    const isAx = e => e.closest && e.closest('[data-bs],[data-k="axes"],[data-k="grid"]'), axs = loose0.filter(isAx), roots9 = new Set(axs.map(e => rootOf(e))), wait9 = e => roots9.has(rootOf(e)) && !(e.querySelector && e.querySelector('[data-bs]')), keepOn = !!old && !alien, axF = flown.some(e => e.getAttribute('data-bs') === 'a'), line9 = axF ? AXF + .06 : LINE_T, fresh = axF || axs.some(e => e.getAttribute('data-bs') === 'a'), base = axs.length || axF ? keepOn && !fresh ? .36 : line9 + BASE_T - LINE_T : 0; if (axF) flown.forEach(e => isAx(e) && roots9.add(rootOf(e)));
    const act = stagePlan(node, held, lag, keepOn, base, wait9), ink = loose0.filter(e => !isAx(e) && !(act && act.has(e)));
    axs.forEach(e => { const r = e.getAttribute('data-bs'), f = +e.getAttribute('data-bf') || 0; if (r === 'a') return drawOn(e, lag, LINE_T); const ot = opT(e), d = !fresh ? .18 : !r || r === 'g' ? 0 : line9 + f * .08; e.style.opacity = 0; tween(!r || r === 'g' ? .3 : .14, p => e.style.opacity = p >= 1 ? '' : p * ot, lag + d, out); });
    /* 還是同一種圖，但舊的大半在新的裡找不到（格數變了、整片箭頭重算）：新的一起淡入接手，不要排隊重畫，不然舊的收掉後會空白一兩秒 */
    const swap = again && old && ink.length > 4 && (() => { const q = [...old.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect,text,td')].filter(e => !e.closest('defs,marker')), kept = q.filter(e => { const z = e.closest('[data-k]'), k = z && old.contains(z) ? z.dataset.k : 'tx:' + e.textContent.trim(); return newMap.has(k); }); return q.length > 4 && kept.length < q.length * .5; })();
    if (swap) { calmIn(node, null); ink.forEach(e => { const ot = opT(e); e.style.opacity = 0; tween(.3, p => e.style.opacity = p >= 1 ? '' : p * ot, .04, out); }); }
    const nItems = ink.length; const span = act ? Math.min(.55, .1 + nItems * .03) : base ? Math.min(.9, .25 + nItems * .02) : Math.min(1.15, .35 + nItems * .02);   /* 以前最長拖到 2.2 秒，後面一半的圖還沒出來老師就講完了 */
    if (!swap) { ink.forEach(gauge9); const D9 = ink.map((e, i) => lag + (base && wait9(e) ? base : 0) + span * i / Math.max(1, nItems)); if (base && !act) follow(ink, D9); ink.forEach((e, i) => drawOn(e, D9[i])); }
    /* data-late：畫完才淡入的一層（例如電路的電流流動小點），不跟著描線 */
    node.querySelectorAll('[data-late]').forEach(e => { if (held.some(m => m.contains(e))) return; e.style.opacity = 0; tween(.6, p => e.style.opacity = p >= 1 ? '' : p, lag + span + .15, out); });
  }
  /* ---------- 演出（12/25）：圖自己標好先後，引擎照順序一步一步演 ----------
     根因：以前每張圖都照「程式寫的先後」在兩秒內全部淡入，重點和配角同時出現，看不出過程，之後就整張不動。
     做法：畫圖的程式在元素上標
       data-in  ＝第幾秒輪到它（相對時間；換格時只剩後面幾個是新的，會自動從頭算起）
       data-fx  ＝怎麼進來：up 浮上來、pop 彈出來、wipe 由左往右寫出來、grow 由中間往兩邊拉開、from:x,y 從別的地方過來、draw 一筆一筆畫、js:名字 自己寫的動作
       data-fd  ＝花幾秒
       data-loop＝演完以後的示範（SMIL 要寫 begin="indefinite"），一格只讓一張圖示範，其他安靜
     沒標的照舊。元素畫好就是最後的樣子，所以縮圖、檢查、停用演出都不受影響。 */
  SB.actFx = {};
  /* 有底座的圖：點和數值跟著它的曲線或長條走，線畫到那裡才出現，長條長起來才寫數字 */
  function follow(ink, D) { const N = (e, k) => parseFloat(e.getAttribute(k)), C = [], B = []; ink.forEach((e, i) => { const t = e.tagName; if (e.getAttribute('data-grow')) { if (e.getAttribute('data-grow')[0] === 'y') B.push([N(e, 'x'), N(e, 'x') + N(e, 'width'), D[i], e.parentNode]); } else if (/^(path|polyline)$/.test(t) && (e.getAttribute('fill') || 'none') === 'none' && !e.getAttribute('transform') && e.__mz && e.__mz.L > 80) { let b; try { b = e.getBBox(); } catch (_) { } if (b && b.width > 80) C.push([b.x, b.x + b.width, D[i], e.parentNode]); } });
    if (!C.length && !B.length) return; ink.forEach((e, i) => { const c = e.tagName === 'circle'; if (e.__ride || !(c && N(e, 'r') <= 12 || e.tagName === 'text')) return; const x = N(e, c ? 'cx' : 'x'); for (const [L, t] of [[C, 0], [B, .3]]) for (const [a, b, d, g] of L) if (g === e.parentNode && x >= a - 3 && x <= b + 3) { D[i] = Math.max(D[i], d + (t || .06 + .34 * (x - a) / (b - a))); break; } }); }
  const rootOf = e => { let v = e.tagName === 'svg' ? e : e.ownerSVGElement; while (v && v.ownerSVGElement) v = v.ownerSVGElement; return v; };
  function stagePlan(node, held, lag, had, base, waits) {
    if (SB.noAct) return null; const U = [...node.querySelectorAll('[data-in]')].filter(e => !e.closest('defs,marker,[data-late]') && !held.some(m => m === e || m.contains(e) || e.contains(m)));
    const F = SB.frames[SB.fi], b0 = lag + (had ? .2 : .08), b1 = base ? Math.max(0, lag + base - .02 - b0) : 0; let end = b0, done = null;
    if (U.length) { done = new Set(); const at = U.map(e => +e.dataset.in || 0), lo = Math.min(...at), hi = Math.max(...U.map((e, i) => at[i] + (+e.dataset.fd || .55))) - lo, room = SB.cueOn || !F || !isFinite(F.dur) ? 7 : Math.max(1.5, Math.min(7, F.dur - .8 - b0)), K = Math.min(1, room / Math.max(.1, hi));
      U.forEach(e => { if (e.dataset.fx === 'draw') (/^g$/i.test(e.tagName) ? e.querySelectorAll(DR.join()) : [e]).forEach(gauge9); });
      if (base && !had) node.querySelectorAll('[data-own],[data-fx^="js:"]').forEach(e => { if (e.closest('defs,[data-late]') || held.some(m => m === e || m.contains(e))) return; tween(.01, p => e.style.visibility = p >= 1 ? '' : 'hidden', b0 + b1 - .01); });   /* 自己寫動作的東西（單位圓上的點）：底座好了才看得見 */
      U.forEach((e, i) => { const t = b0 + (b1 && waits(e) ? b1 : 0) + (at[i] - lo) * K, d = (+e.dataset.fd || .55) * Math.max(.45, K), fx = e.dataset.fx || 'up'; let n = 0; e.__till = SB.time + t + d; end = Math.max(end, t + d);
        e.querySelectorAll('*').forEach(c => { if (!c.closest('[data-late]')) done.add(c); }); done.add(e);
        if (fx === 'draw') { const L = [...(/^g$/i.test(e.tagName) ? e.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect,text') : [e])].filter(c => !c.closest('defs,marker,[data-late]')); L.forEach(c => drawOn(c, t + Math.min(.3, .06 * n++), d)); return; }
        if (fx.startsWith('js:')) { const f = SB.actFx[fx.slice(3)]; if (f) { try { f(e, (a, len, fn, ez) => tween(len * K, fn, t + a * K, ez || (x => x)), { out, back, glide }); } catch (err) { console.warn('[act]', err); } return; } }
        const ot = opT(e), svg = e instanceof SVGElement, free = !(svg && e.getAttribute('transform')), box = (o) => { if (svg) { e.style.transformBox = 'fill-box'; } e.style.transformOrigin = o; };
        e.style.opacity = 0; e.__anim = 1; const op = p => { e.style.opacity = p >= 1 ? '' : String(Math.min(1, p) * ot); };
        if (fx === 'pop' && free) { box('center'); tween(d * 1.45, p => { op(p * 3.4); e.style.transform = p >= 1 ? '' : jelly(p, .3); }, t, x => x); e.__till = SB.time + t + d * 1.45; end = Math.max(end, t + d * 1.45); }
        else if ((fx === 'wipe' || fx === 'grow') && free) { tween(d, p => { e.style.opacity = p > 0 ? '' : 0; const r = (100 * (1 - p)).toFixed(1); e.style.clipPath = p >= 1 ? '' : fx === 'wipe' ? `inset(-30% ${r}% -30% -5%)` : `inset(-30% ${r / 2}%)`; }, t, pen); }
        else { const m = fx.startsWith('from:') ? fx.slice(5).split(',').map(Number) : [0, 12]; tween(d, p => { op(p * 1.6); if (free) e.style.transform = p >= 1 ? '' : `translate(${(m[0] * (1 - p)).toFixed(2)}px,${(m[1] * (1 - p)).toFixed(2)}px)`; }, t, glide); } });
      if (F) SB.tweens.push({ t0: SB.time + end + .1, dur: .01, fn: p => { if (p >= 1 && SB.frames[SB.fi] === F) settle(F); } }); }
    /* 演完再示範 */
    if (node.querySelector('[data-loop],.lp')) SB.tweens.push({ t0: SB.time + end + .7, dur: .01, fn: p => { if (p < 1 || !node.isConnected) return; const pe = node.closest('.panel'); if (had && pe && pe.__demo) return; if (pe) pe.__demo = 1; /* 示範演一兩輪就停，同一張圖換格時不重演：以前一直轉到下課，平板很耗電（12/26） */ node.classList.add('lpon'); const sv9 = node.matches('svg') ? node : node.querySelector('svg'); if (sv9 && sv9.unpauseAnimations) { sv9.__demo = SB.time + 24; if (!SB.hidden()) sv9.unpauseAnimations(); } node.querySelectorAll('[data-loop] animate,[data-loop] animateMotion,[data-loop] animateTransform').forEach(a => { try { if (a.getAttribute('repeatCount') === 'indefinite') a.setAttribute('repeatCount', parseFloat(a.getAttribute('dur')) >= 6 ? 1 : 2); a.beginElement(); } catch (_) { } }); } });
    return done; }
  /* 一格只讓一張圖示範：新出現的優先，圖比文字卡優先 */
  function loopLead(F) { const L = F.vis.map(id => [id, SB.panels.get(id)]).filter(([, P]) => P && P.node && P.node.querySelector('[data-loop],.lp')); let b = null; L.forEach(([id, P], i) => { const v = (F.rendered[id] ? 4 : 0) + (P.node.querySelector('[data-loop]') ? 2 : 0) - i * .1; if (!b || v > b.v) b = { v, P }; }); L.forEach(([, P]) => P.el.classList.toggle('lpq', P !== b.P)); }

  /* 進場動畫（淡入、描線）只給「第一次出現」的東西。同一張圖只改一個數字時，兩版都有的東西直接停在畫好的樣子，
     不然整張圖會先消失再從頭畫一次（12/23：課本題 12 種都這樣）。keys＝舊版有的名字；null＝全部 */
  function calmIn(root, keys) { root.querySelectorAll('animate').forEach(a => { const at = a.getAttribute('attributeName'), e = a.parentNode; if (!(/^(opacity|stroke-dashoffset)$/.test(at) || at === 'r' && /^0;/.test(a.getAttribute('values') || '') /* 從 0 彈出來的點 */) || a.getAttribute('fill') !== 'freeze' || a.getAttribute('repeatCount') || at === 'opacity' && parseFloat(a.getAttribute('dur')) > 1.6 /* 一步一步的過程動畫不是進場，要照演 */ || !/^[\d.]+s$/.test(a.getAttribute('begin') || '0s') || !e || !e.setAttribute) return;
      if (keys) { const bk = e.closest('[data-bk]'); if (bk && root.contains(bk) && !e.closest('[data-k]')) { if (!keys.has('bs:' + bk.getAttribute('data-bk'))) return; } else { const q = e.closest('[data-k]'), own = q && root.contains(q); if (!(own ? keys.has(q.dataset.k) : [...e.querySelectorAll('[data-k]')].some(z => keys.has(z.dataset.k)) || [e, ...e.querySelectorAll('text')].some(t => t.tagName === 'text' && keys.has('tx:' + t.textContent.trim())))) return; } }
      const to = a.getAttribute('to') ?? (a.getAttribute('values') || '').split(';').pop(); if (!to) return; if (at === 'opacity' && +to === 1) e.removeAttribute('opacity'); else e.setAttribute(at, to.trim()); a.remove(); }); }
  /* 同一組東西、骨架一樣、只有數字不同：裡面每一條線、每一個字各自滑到新位置，數字數過去；骨架不同就回 false，照原本整組處理 */
  const leavesOf = (g, solo) => { const L = [], go = e => { for (const c of e.children) { const t = c.tagName.toLowerCase(); if (/^(animate|animatetransform|animatemotion|set|defs|marker|title|clippath|mask|desc)$/.test(t)) continue; if (c.dataset && c.dataset.k) { solo.push(c); continue; } if (t === 'g') go(c); else L.push(c); } }; go(g); return L; };
  function deepMorph(g0, g1, pos) { const S0 = [], S1 = [], A = leavesOf(g0, S0), B = leavesOf(g1, S1); if (!(B.length + S1.length) || A.length !== B.length || B.length > 160 || A.some((a, i) => a.tagName !== B[i].tagName)) return false;
    /* 先全部量好再動：邊量邊改會逼瀏覽器每個都重排一次 */
    const at = (e, n) => e.tagName.toLowerCase() === 'text' ? parseFloat(e.getAttribute(n)) || 0 : 0;
    const Q = B.map((b, i) => { const a = A[i]; try { const p = a.getScreenCTM(), I = b.getScreenCTM().inverse(), x = at(a, 'x'), y = at(a, 'y'), sx = p.a * x + p.c * y + p.e, sy = p.b * x + p.d * y + p.f; return [I.a * sx + I.c * sy + I.e - at(b, 'x'), I.b * sx + I.d * sy + I.f - at(b, 'y')]; } catch (_) { return [0, 0]; } });
    const fade = (b, d) => { const ot = opT(b); b.style.opacity = 0; tween(.3, p => b.style.opacity = p >= 1 ? '' : p * ot, d, out); };
    const soft = (a, b) => { const o0 = opT(a); a.style.visibility = 'visible'; tween(.14, p => a.style.opacity = (1 - p) * o0); fade(b, .12); };   /* 舊的先收掉、新的才進來：同一個位置的兩段字不會疊在一起 */
    /* 裡面有自己名字的東西由外面那圈各自處理；這裡只管「這次才多出來」和「這次不見了」的 */
    const K1 = new Set(S1.map(e => e.dataset.k)); S1.forEach(e => { if (!pos.has(e.dataset.k)) fade(e, .2); }); S0.forEach(e => { if (!K1.has(e.dataset.k)) { e.style.visibility = 'visible'; } });
    const slide = (b, m) => { if (Math.abs(m[0]) + Math.abs(m[1]) < .5) return; const base = b.getAttribute('transform') || ''; b.__baseTf = base; tween(MV, p => { if (p < 1) b.setAttribute('transform', `translate(${(m[0] * (1 - p)).toFixed(2)},${(m[1] * (1 - p)).toFixed(2)}) ${base}`); else if (base) b.setAttribute('transform', base); else b.removeAttribute('transform'); }, 0, glide); };
    B.forEach((b, i) => { const a = A[i], m = Q[i], tx = b.tagName.toLowerCase() === 'text';
      if (!tx) { if (morphShape(a, b) || morphD(a, b)) return; if (['d', 'points', 'transform', 'fill', 'stroke'].some(n => a.getAttribute(n) !== b.getAttribute(n))) soft(a, b); else if (!b.getAttribute('transform')) slide(b, m); return; }
      if (a.getAttribute('text-anchor') === b.getAttribute('text-anchor') && !b.getAttribute('transform')) slide(b, m);
      if (a.textContent !== b.textContent && !countUp(a, b)) soft(a, b); }); return true; }
  const opT = e => { const a = e.getAttribute && e.getAttribute('opacity'); const v = a == null ? 1 : parseFloat(a); return isNaN(v) ? 1 : v; };
  const fopT = e => { const a = e.getAttribute && e.getAttribute('fill-opacity'); const v = a == null ? 1 : parseFloat(a); return isNaN(v) ? 1 : v; };
  /* 同一個 key 的形狀換了尺寸：x/y/width/height/r 直接補間（長條長高、圓變大、框變寬） */
  const SHAPE = { rect: ['x', 'y', 'width', 'height'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'] };
  /* 同一個 key 的 path（曲線平移、天平傾斜、形狀變形）：指令結構一樣、只有數字不同 → 數字逐一補間，曲線會「滑」過去而不是淡出淡入 */
  const NUMRE = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
  function morphD(a, b) { if (!a.tagName || a.tagName.toLowerCase() !== 'path' || b.tagName.toLowerCase() !== 'path') return false; const d0 = a.getAttribute('d') || '', d1 = b.getAttribute('d') || ''; if (d0 === d1 || d1.length > 20000 || /[Aa]/.test(d0 + d1)) return false;   /* 圓弧的旗標（0/1）不能補間 */
    const n0 = d0.match(NUMRE), n1 = d1.match(NUMRE); if (!n0 || !n1 || n0.length !== n1.length || d0.replace(NUMRE, '#') !== d1.replace(NUMRE, '#')) return false;
    let v0 = n0.map(Number); const v1 = n1.map(Number), parts = d1.split(NUMRE);
    const M = ctmMap(a, b); if (M) { if (!/^[\sMLQCTSZ0-9.,eE+-]*$/.test(d0) || v0.length % 2) return false; const q = []; for (let i = 0; i < v0.length; i += 2) q.push(...mapPt(M, v0[i], v0[i + 1])); v0 = q; }   /* 只有絕對座標成對的 path 才能換算 */
    if (v0.every((v, i) => Math.abs(v - v1[i]) < .5)) { if (!M || ['fill', 'stroke', 'stroke-width'].some(n => a.getAttribute(n) !== b.getAttribute(n))) return false; b.__morphed = 1; return true; } b.__morphed = 1;
    tween(MV, p => { if (p >= 1) { b.setAttribute('d', d1); return; } let o = parts[0]; v1.forEach((v, i) => { o += (v0[i] + (v - v0[i]) * p).toFixed(2) + parts[i + 1]; }); b.setAttribute('d', o); }, 0, glide); return true; }
  const rgbOf = c => { if (!c) return null; c = String(c).trim(); let m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (m) { let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); const n = parseInt(h, 16); return [n >> 16, n >> 8 & 255, n & 255]; } m = c.match(/^rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i); return m ? [+m[1], +m[2], +m[3]] : null; };
  /* 舊元素的座標換算到新元素的座標系（面板換格時常會重新縮放、搬位置：不換算的話變形會先跳一下，跟旁邊平移過去的東西對不上） */
  const ctmMap = (a, b) => { try { const A = a.getScreenCTM && a.getScreenCTM(), B = b.getScreenCTM && b.getScreenCTM(); if (!A || !B) return null; const M = B.inverse().multiply(A); if (Math.abs(M.a - 1) < 1e-3 && Math.abs(M.d - 1) < 1e-3 && Math.abs(M.b) < 1e-3 && Math.abs(M.c) < 1e-3 && Math.abs(M.e) < .3 && Math.abs(M.f) < .3) return null; return M; } catch (_) { return null; } };
  const mapPt = (M, x, y) => M ? [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f] : [x, y];
  const mapShape = (tg, M, v) => { if (!M) return v; const k = Math.hypot(M.a, M.b);
    if (tg === 'rect') { const [x0, y0] = mapPt(M, v[0], v[1]), [x1, y1] = mapPt(M, v[0] + v[2], v[1] + v[3]); return [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)]; }
    if (tg === 'circle') { const [x, y] = mapPt(M, v[0], v[1]); return [x, y, v[2] * k]; }
    if (tg === 'ellipse') { const [x, y] = mapPt(M, v[0], v[1]); return [x, y, v[2] * k, v[3] * k]; }
    if (tg === 'line') { const [x0, y0] = mapPt(M, v[0], v[1]), [x1, y1] = mapPt(M, v[2], v[3]); return [x0, y0, x1, y1]; } return v; };
  function morphShape(a, b) { const tg = b.tagName && b.tagName.toLowerCase(), ks = SHAPE[tg]; if (!ks || !a.tagName || a.tagName.toLowerCase() !== tg) return false;
    const M = ctmMap(a, b), fr = mapShape(tg, M, ks.map(k => parseFloat(a.getAttribute(k)) || 0)), to = ks.map(k => parseFloat(b.getAttribute(k)) || 0); if (fr.every((v, i) => Math.abs(v - to[i]) < .5) && a.getAttribute('fill') === b.getAttribute('fill') && a.getAttribute('stroke') === b.getAttribute('stroke')) { if (!M) return false; b.__morphed = 1; return true; }   /* 換了比例的框、位置剛好對上：就是同一個東西，留著。以前當成「變了」整塊消失再淡入（長條和的長條閃一下，12/26） */
    b.__morphed = 1; const f0 = a.getAttribute('fill'), f1 = b.getAttribute('fill');
    tween(MV, p => { ks.forEach((k, i) => { const v = fr[i] + (to[i] - fr[i]) * p; b.setAttribute(k, (/^(width|height|r|rx|ry)$/.test(k) ? Math.max(0, v) : v).toFixed(2)); }); }, 0, glide);
    [['fill', a.getAttribute('fill'), b.getAttribute('fill')], ['stroke', a.getAttribute('stroke'), b.getAttribute('stroke')]].forEach(([at, c0, c1]) => { const A = rgbOf(c0), B = rgbOf(c1); if (!A || !B || c0 === c1) return; tween(.55, p => b.setAttribute(at, p >= 1 ? c1 : `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * p)).join(',')})`), 0, out); });   /* 顏色也補間（強調的那條從淡變深），不靠 CSS transition */
    return true; }
  /* 同一個 key 的字只改了數字（例如 120 → 180、35% → 60%）：數字一路數過去，不是整段閃一下 */
  function countUp(a, b) { const tg = b.tagName && b.tagName.toLowerCase(); if (!(tg === 'text' || tg === 'td' || tg === 'div') || b.children.length) return false;
    const s0 = a.textContent, s1 = b.textContent; if (s0 === s1) return false; const re = /-?\d[\d,]*\.?\d*/g, n0 = s0.match(re), n1 = s1.match(re);
    if (!n0 || !n1 || n0.length !== n1.length || s0.replace(re, '#') !== s1.replace(re, '#')) return false;
    const v0 = n0.map(x => parseFloat(x.replace(/,/g, ''))), v1 = n1.map(x => parseFloat(x.replace(/,/g, ''))), dg = n1.map(x => (x.split('.')[1] || '').length), cm = n1.map(x => x.includes(','));
    b.__morphed = 1; const parts = s1.split(re);
    tween(.8, p => { let o = parts[0]; v1.forEach((v, i) => { const x = v0[i] + (v - v0[i]) * p; let t = p >= 1 ? n1[i] : x.toFixed(dg[i]); if (cm[i] && p < 1) t = (+t).toLocaleString('en-US', { minimumFractionDigits: dg[i], maximumFractionDigits: dg[i] }); o += t + parts[i + 1]; }); b.textContent = o; }, .05, calm);
    return true; }
  /* 放上去的彈性：橫的先到、直的慢一點點，兩個方向各自回彈，像果凍 */
  const jelly = (p, a) => `scale(${(a + (1 - a) * pop(p)).toFixed(4)},${(a + (1 - a) * pop(Math.max(0, p - .045) / .955)).toFixed(4)})`;
  /* 描線要線長、彈出要外框：先全部量好再開始改樣式 */
  const DR = ['path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect'];
  const gauge9 = e => { if (e.__mz || !(e instanceof SVGGraphicsElement) || !DR.includes(e.tagName.toLowerCase()) || e.getAttribute('data-grow')) return; const m = e.__mz = {}, tag = e.tagName.toLowerCase(), f = e.getAttribute('fill'), k = e.getAttribute('stroke'); if (f && f !== 'none' && !(k && k !== 'none' && (tag === 'path' || tag === 'polygon')) && !e.getAttribute('transform')) { try { m.bb = e.getBBox(); } catch (_) { } if (m.bb && m.bb.width * m.bb.height < 90000 && m.bb.width > 4 && m.bb.height > 4) return; } try { m.L = e.getTotalLength(); } catch (_) { } };
  function drawOn(e, delay, len) {
    if (e.__ride) return;   /* 已經跟著長條走的數字 */
    const tag = e.tagName.toLowerCase();
    const gr = e.getAttribute && e.getAttribute('data-grow');
    if (gr && e instanceof SVGElement) {   /* 長條：從基線長出來 */ const ax = gr[0] === 'x'; e.style.transformBox = 'fill-box'; e.style.transformOrigin = ax ? 'left center' : gr === 'y-' ? 'center top' : 'center bottom'; e.style.transform = ax ? 'scale(0,1)' : 'scale(1,0)'; e.__anim = 1;
      const rk = String(e.getAttribute('data-k') || ''), hh = +e.getAttribute(ax ? 'width' : 'height') || 0, nt = /^g?b:/.test(rk) && e.ownerSVGElement && [...e.ownerSVGElement.querySelectorAll('text')].find(q => q.getAttribute('data-k') === rk.replace(/^(g?b):/, '$1v:'));   /* 數字跟著長條頂端一起走（以前先站在終點，長條長上來把它蓋住） */
      if (nt && !nt.getAttribute('transform')) { const ot = opT(nt), sg = ax || gr === 'y-' ? -1 : 1, at = v => ax ? `translateX(${sg * hh * (1 - v)}px)` : `translateY(${sg * hh * (1 - v)}px)`; nt.__anim = 1; nt.__ride = 1; nt.style.opacity = 0; nt.style.transform = at(0);
        tween(.85, p => { nt.style.opacity = p >= 1 ? '' : String(Math.min(1, p * 4) * ot); nt.style.transform = p >= 1 ? '' : at(back(p)); }, delay, x => x); }
      tween(.85, p => { const v = back(p), w = 1 + Math.max(-.05, Math.min(.1, (1 - v) * .16)); /* 往上長的時候胖一點點，過頭時瘦一點點：體積不變才有彈性 */ e.style.transform = p >= 1 ? '' : (ax ? `scale(${v},${w})` : `scale(${w},${v})`); }, delay, x => x); return; }
    const fill0 = e.getAttribute && e.getAttribute('fill'), solid = fill0 && fill0 !== 'none' && !(e.getAttribute('stroke') && e.getAttribute('stroke') !== 'none' && (tag === 'path' || tag === 'polygon'));
    if (solid && ['circle', 'ellipse', 'rect', 'path', 'polygon'].includes(tag) && !e.getAttribute('transform') && e instanceof SVGGraphicsElement) { let bb = e.__mz && e.__mz.bb || null; if (!bb) try { bb = e.getBBox(); } catch (_) { }
      if (bb && bb.width * bb.height < 90000 && bb.width > 4 && bb.height > 4) {   /* 實心小東西（點、圓、方塊、扇形）：輕輕彈出來，比描邊再填色更像「放上去」 */
        const ft = fopT(e); e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center'; e.style.transform = 'scale(.4)'; e.style.opacity = 0; e.__anim = 1;
        const ot = opT(e); tween(.74, p => { e.style.opacity = p >= 1 ? '' : String(Math.min(1, p * 3.2) * ot); e.style.transform = p >= 1 ? '' : jelly(p, .35); }, delay, x => x); void ft; return; } }
    if (tag === 'text' && !e.getAttribute('transform') && e instanceof SVGGraphicsElement) {   /* 字：淡入＋往上浮一點 */
      const ot = opT(e); e.style.opacity = 0; e.style.transform = 'translateY(10px)'; e.__anim = 1; tween(.6, p => { e.style.opacity = out(Math.min(1, p * 1.5)) * ot; e.style.transform = p >= 1 ? '' : `translateY(${(10 * (1 - glide(p))).toFixed(2)}px)`; }, delay, x => x); return; }
    if (['path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect'].includes(tag) && e.getTotalLength) { let L = e.__mz && e.__mz.L || 0; if (!L) try { L = e.getTotalLength(); } catch (_) { }
      const fill = e.getAttribute('fill'); const hasFill = fill && fill !== 'none';
      if (L > 0 && L < 6000) { e.style.strokeDasharray = L; e.style.strokeDashoffset = L; if (hasFill) e.style.fillOpacity = 0;
        /* 箭頭頭（marker）不跟著描線：先拿掉，線畫到底再出現（不然線還沒畫，箭頭頭已經浮在終點） */
        const mk = ['marker-end', 'marker-start', 'marker-mid'].map(a => [a, e.getAttribute(a)]).filter(x => x[1]); if (mk.length && !e.__mk) { e.__mk = mk; mk.forEach(([a]) => e.setAttribute(a, 'none')); /* 不拿掉屬性：拿掉再放回，順序會變，換格時會被當成改過而閃一下 */ }
        tween(len || .6, p => { e.style.strokeDashoffset = L * (1 - p); if (p >= 1) { e.style.strokeDasharray = ''; if (e.__mk) { e.__mk.forEach(([a, v]) => e.setAttribute(a, v)); e.__mk = null; } } }, delay, pen);
        if (hasFill) { const ft = fopT(e); tween(.4, p => e.style.fillOpacity = p * ft, delay + (len || .6) * .66, out); } return; } }
    const ot = opT(e); e.style.opacity = 0; tween(.45, p => e.style.opacity = p * ot, delay, out);
  }
  /* 曲線變形：同一個 x 的高度從舊的滑到新的。照新曲線原本的分段畫，畫完還原成原本的路徑（以前把每一段接成一條，1/x、tan x 會多出連接線） */
  /* 圖的框變大變小時（例如下面多一張題目卡），舊曲線的點要先換算到新的框。以前直接拿舊像素去對，寬圖縮成窄圖時中間會斷成一個直角缺口 */
  const reBox = (pts, o, n) => { if (!o || !n || o === n) return pts; const [l0, t0, w0, h0] = o.split(',').map(Number), [l1, t1, w1, h1] = n.split(',').map(Number); return w0 > 0 && h0 > 0 && w1 > 0 && h1 > 0 ? pts.map(q => [l1 + (q[0] - l0) * w1 / w0, t1 + (q[1] - t0) * h1 / h0]) : pts; };
  function morphPath(pth, a, b) { const d1 = pth.getAttribute('d') || '', S = d1.split('M').filter(q => q.trim()).map(q => q.split(/\s*L\s*/).map(v => v.trim().split(',').map(Number))); if (a.length < 2 || !S.length) return;
    const old = x => { let lo = 0, hi = a.length - 1; if (x < a[0][0] || x > a[hi][0]) return null; while (hi - lo > 1) { const c = (lo + hi) >> 1; if (a[c][0] <= x) lo = c; else hi = c; } const w = a[hi][0] - a[lo][0]; return w > 0 ? a[lo][1] + (a[hi][1] - a[lo][1]) * (x - a[lo][0]) / w : a[lo][1]; }, Y0 = S.map(g => g.map(q => old(q[0]) ?? q[1])); if (S.every((g, i) => g.every((q, k) => Math.abs(q[1] - Y0[i][k]) < .6))) return;
    tween(MV, p => pth.setAttribute('d', p >= 1 ? d1 : S.map((g, i) => 'M' + g.map((q, k) => q[0].toFixed(1) + ',' + (Y0[i][k] + (q[1] - Y0[i][k]) * p).toFixed(1)).join(' L')).join(' ')), 0, glide); }
  /* 點名的東西同一排（對照的標題、步驟、數線的點…）只漏一個：補上，照排列順序 */
  function peers(F) { const L = F.focus.map(String), by = new Map(); L.forEach(fx => { const i = fx.indexOf(':'); if (i > 0) { const id = fx.slice(0, i); by.set(id, (by.get(id) || []).concat(fx.slice(i + 1))); } });
    for (const [id, T] of by) { if (T.length < 2) continue; const P = SB.panels.get(id); if (!P || !P.node) continue; const K = {}; P.node.querySelectorAll('[data-k]').forEach(e => { const m = /^(cmt|st):/.exec(e.dataset.k); if (m) (K[m[1]] = K[m[1]] || []).push(e.dataset.k.slice(m[1].length + 1)); });
      const name = { cmt: K.cmt }; if (!K.cmt && K.st) name.st = [...P.node.querySelectorAll('[data-k^="st:"]')].map(g => { const t = [...g.querySelectorAll('text')].map(x => x.textContent).filter(x => !/^\d+$/.test(x)); return t[0] || ''; });
      for (const A of Object.values(name)) { if (!A || A.length !== T.length + 1 || A.length < 3 || !T.every(t => A.includes(t))) continue; const o = L.filter(fx => !fx.startsWith(id + ':')); return A.map(t => id + ':' + t).concat(o); } }
    return L; }
  function drawFocus(F, quiet) {
    hl.innerHTML = ''; const sr = stage.getBoundingClientRect(); if (F._f0 == null || !quiet) F._f0 = SB.time;
    /* 12/25 他圈的「三張卡後兩張有橘底、第一張沒有」：老師點名哪幾個，以前就同時塗上同一種橘色、整格都不退。
       改成像雷射筆：一個一個亮、顏色跟著那個字、亮一下就淡掉；同一排的東西點了幾個卻只漏一個時，漏的那個補上（一排要一致） */
    const FX = peers(F);
    FX.forEach((fx, fi0) => { const i0 = String(fx).indexOf(':'); const id = i0 < 0 ? fx : fx.slice(0, i0); const P = SB.panels.get(id); if (!P && i0 >= 0) SB.issues.push({ kind: 'focus-panel-not-on-screen', frame: SB.fi, msg: fx + '（面板 ' + id + ' 這格不在畫面上）' }); if (!P || i0 < 0) return;
      const norm = t => String(t).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉⁺⁻₊₋]/g, c => '0123456789012345678901+-+-'['⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉⁺⁻₊₋'.indexOf(c)]).replace(/\*\*|[\s（）()^_{}$\\]|−/g, m => m === '−' ? '-' : ''); const txt = norm(SB.mtPlain ? SB.mtPlain(fx.slice(i0 + 1)) : fx.slice(i0 + 1));
      const all = [...P.node.querySelectorAll('text, .texl, td, th, div[data-k], g.node, .katex .mord, tspan')];
      let cands = all.filter(e => norm(e.textContent).includes(txt));
      if (!cands.length) for (let L = txt.length - 1; L >= 2 && !cands.length; L--) cands = all.filter(e => norm(e.textContent).includes(txt.slice(0, L)));
      let run9 = null; if (txt.length > 1 && !cands.some(e => norm(e.textContent).includes(txt))) { const T = [...P.node.querySelectorAll('text')].filter(t => [...t.textContent.trim()].length === 1); let s9 = '', at9 = []; T.forEach(t => { s9 += norm(t.textContent); while (at9.length < s9.length) at9.push(t); }); const i = s9.indexOf(txt); if (i >= 0) { run9 = at9.slice(i, i + txt.length); const y9 = run9.map(t => t.getBoundingClientRect()); if (Math.max(...y9.map(r => r.top)) - Math.min(...y9.map(r => r.top)) > y9[0].height * .6 && Math.max(...y9.map(r => r.left)) - Math.min(...y9.map(r => r.left)) > y9[0].width * .6) run9 = null; else cands = [run9[0]]; } }
      cands.sort((a, b) => (norm(b.textContent) === txt) - (norm(a.textContent) === txt) || a.textContent.length - b.textContent.length); const e = cands[0]; if (!e) { SB.issues.push({ kind: 'focus-miss', frame: SB.fi, msg: fx }); return; }
      const unit = e.closest('[data-in]'), AT = F.fat && FX.length === F.fat.length ? F.fat : null /* 上課：念到哪一句才亮哪裡（秒） */, on0 = Math.max(F._f0 + (AT ? AT[fi0] : fi0 * 1.25), unit && unit.__till ? unit.__till + .15 : 0), keep = AT ? Math.max(1.35, Math.min(4, (AT[fi0 + 1] ?? 99) - AT[fi0])) : FX.length > 1 ? 1.35 : 3.6, off = on0 + keep; if (SB.time > off + .7) return;
      const tone = (() => { const c = e instanceof SVGElement ? (e.getAttribute('data-f0') || e.getAttribute('fill')) : e.style && e.style.color, m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return ACC; const v = [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16)); return Math.max(...v) - Math.min(...v) > 50 ? c : ACC; })();
      const glow = q => { const op = () => { const t = SB.time; return t < on0 ? 0 : t < on0 + .3 ? (t - on0) / .3 : t < off ? 1 : Math.max(0, 1 - (t - off) / .6); }; q.style.opacity = op(); SB.tweens.push({ t0: Math.max(SB.time, on0), dur: Math.max(.05, off + .65 - Math.max(SB.time, on0)), fn: p => { if (p >= 1) q.remove(); else q.style.opacity = op(); }, ez: x => x }); };
      // 框整個單位：多行節點（同一組裡好幾行字）就框全部行
      let rs = [e.getBoundingClientRect()]; const grp = e.closest && e.closest('g[data-k]'); let boxy = false;
      const cell = e.closest && e.closest('td,th'); if (run9) rs = run9.map(t => t.getBoundingClientRect()); else if (cell) { rs = [cell.getBoundingClientRect()]; boxy = true; if (cell.dataset.hl) return; }
      else if (grp && grp !== P.node) { const pr = P.node.getBoundingClientRect(), gr = grp.getBoundingClientRect(); const shape = [...grp.querySelectorAll('rect,circle,ellipse,path,polygon')].find(q => { const r = q.getBoundingClientRect(), t = e.getBoundingClientRect(); return r.left <= t.left + 1 && r.right >= t.right - 1 && r.top <= t.top + 1 && r.bottom >= t.bottom - 1; });
        if (shape && gr.width * gr.height < .4 * pr.width * pr.height) { rs = [shape.getBoundingClientRect()]; boxy = true; }   // 字在框裡：框整個框
        else if (grp.querySelectorAll('text').length > 1 && grp.querySelectorAll('text').length <= 6) { const T = [...grp.querySelectorAll('text')].map(t => t.getBoundingClientRect()), ar = q => q.width * q.height, un = (Math.max(...T.map(q => q.right)) - Math.min(...T.map(q => q.left))) * (Math.max(...T.map(q => q.bottom)) - Math.min(...T.map(q => q.top))); if (un < 2.6 * T.reduce((v, q) => v + ar(q), 0)) rs = T; } }   /* 同一組的字要真的排成一段才一起框；散在圖上各處（N、mg、mg sinθ）只標老師說的那個，以前會畫出一個大空框 */
      const U = { l: Math.min(...rs.map(q => q.left)), t: Math.min(...rs.map(q => q.top)), r: Math.max(...rs.map(q => q.right)), b: Math.max(...rs.map(q => q.bottom)) };
      const mine = new Set(run9 || (grp && rs.length > 1 ? grp.querySelectorAll('text') : [e]));
      const others = [...stage.querySelectorAll('.panel:not([data-dead]) text, .panel:not([data-dead]) .texl, .panel:not([data-dead]) td, .panel:not([data-dead]) th, .panel:not([data-dead]) div[data-k]')].filter(o => !mine.has(o) && !o.contains(e) && !e.contains(o) && o.textContent.trim()).map(o => o.getBoundingClientRect()).filter(q => q.width > 1);
      const hits = (x, y, w, h) => others.some(q => { const ix = Math.min(x + w, q.right - sr.left) - Math.max(x, q.left - sr.left), iy = Math.min(y + h, q.bottom - sr.top) - Math.max(y, q.top - sr.top); return ix > 1 && iy > 1 && !(q.left - sr.left >= x && q.right - sr.left <= x + w && q.top - sr.top >= y && q.bottom - sr.top <= y + h); });
      // 框線不可切過別的線、箭頭（例如框住一個字時剛好切過旁邊箭頭的尖端）→ 會切到就改用螢光筆
      const segPts = []; if (!boxy) stage.querySelectorAll('.panel:not([data-dead]) path, .panel:not([data-dead]) line, .panel:not([data-dead]) polyline').forEach(q => { if (q.closest('defs,marker,clipPath') || (grp && grp.contains(q))) return; const cs = getComputedStyle(q); if (cs.stroke === 'none' || parseFloat(cs.strokeOpacity) < .2 || parseFloat(cs.strokeWidth) < 1) return; let L = 0; try { L = q.getTotalLength(); } catch (_) { return; } if (!L || L > 5000) return; const M = q.getScreenCTM(); if (!M) return; const n = Math.min(400, Math.ceil(L / 4)); for (let k = 0; k <= n; k++) { const pt = q.getPointAtLength(L * k / n); segPts.push([pt.x * M.a + pt.y * M.c + M.e - sr.left, pt.x * M.b + pt.y * M.d + M.f - sr.top]); } });
      const cuts = (x, y, w, h) => { let c = 0; for (const [px, py] of segPts) { const inX = px > x - 3 && px < x + w + 3, inY = py > y - 3 && py < y + h + 3; if (!inX || !inY) continue; const d = Math.min(Math.abs(px - x), Math.abs(px - x - w), Math.abs(py - y), Math.abs(py - y - h)); if (d < 3) c++; } return c >= 3; };
      let done = false; const freeTxt = !boxy && e.tagName && e.tagName.toLowerCase() === 'text' && !(grp && grp !== P.node && grp.querySelector('rect,ellipse,polygon'));   // 圖上散落的字：框線會壓到旁邊的線，改用螢光筆
      if (!freeTxt) for (const [px, py] of (boxy ? [[-4, -4], [-6, -6]] : [[6, 5], [3, 2]])) { const x = U.l - sr.left - px, y = U.t - sr.top - py, w = U.r - U.l + 2 * px, h = U.b - U.t + 2 * py;
        if (!hits(x, y, w, h) && !cuts(x, y, w, h)) { const rc = el('rect', { x, y, width: w, height: h, rx: 10, fill: 'none', stroke: tone, 'stroke-width': 2 }, hl); glow(rc); done = true; break; } }
      if (!done) { const mk = el('rect', { x: U.l - sr.left - 2, y: U.t - sr.top, width: U.r - U.l + 4, height: U.b - U.t, rx: 4, fill: tone, 'fill-opacity': .2 }, hl); glow(mk); } });   // 擠到框不下：改成螢光筆底色，不壓任何東西
  }

  /* ---------- 上屏前檢查：直接從畫出來的畫面量 ---------- */
  SB.check = function () {
    const sr = stage.getBoundingClientRect(); const out = { overlap: [], small: [], outside: [] };
    const texts = [...stage.querySelectorAll('.panel:not([data-dead]) text, .panel:not([data-dead]) .texl, .panel:not([data-dead]) td, .panel:not([data-dead]) th, #sub')].filter(t => t.textContent.trim() && !t.closest('[style*="opacity: 0"]') && !t.closest('.panel.pin') && getComputedStyle(t).visibility !== 'hidden');   /* 逐格動畫（摺展開圖）沒輪到的那幾格是隱藏的，不算疊字 */   /* 縮到角落的參考圖本來就小，不算字太小 */
    const boxes = texts.map(t => ({ t, r: t.getBoundingClientRect() })).filter(b => b.r.width > 1);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i].r, b = boxes[j].r; if (boxes[i].t.contains(boxes[j].t) || boxes[j].t.contains(boxes[i].t)) continue;
      const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)), iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      if (ix * iy > .2 * Math.min(a.width * a.height, b.width * b.height)) out.overlap.push([boxes[i].t.textContent.trim().slice(0, 12), boxes[j].t.textContent.trim().slice(0, 12)]); }
    boxes.forEach(({ t, r }) => { const fs = parseFloat(getComputedStyle(t).fontSize) * (r.height / Math.max(1, t.offsetHeight || r.height)); const px = t.getBBox ? r.height * .8 : fs;
      if (px < 11 && t.id !== 'sub') out.small.push(t.textContent.trim().slice(0, 12));
      if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) out.outside.push(t.textContent.trim().slice(0, 12)); });
    return out;
  };
  /* ---------- 這一格畫面上「真的有什麼」：給內容檢查用（文字清單＋顏色），以及旁白顏色詞自動對色 ---------- */
  const HUE = [['紅', 0], ['橘', 28], ['黃', 55], ['綠', 125], ['青', 185], ['藍', 220], ['紫', 280], ['紅', 360]];
  function colorName(c) { const m = String(c || '').match(/\d+(\.\d+)?/g); if (!m || m.length < 3) return null; let [r, g, b] = m.slice(0, 3).map(Number); if (m.length > 3 && +m[3] === 0) return null;
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; const sat = d / (1 - Math.abs(2 * l - 1) || 1);
    if (l > .93) return null; if (sat < .18 || d < .08) return l < .25 ? '黑' : '灰';
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; if (l > .8 && sat < .5) return null;   // 很淡的底色不算
    let best = null, bd = 1e9; HUE.forEach(([n, hh]) => { const dd = Math.abs(h - hh); if (dd < bd) { bd = dd; best = n; } }); if (best === '橘' && l < .35) best = '紅'; return best; }
  SB.describe = function () {
    const out = { frame: SB.fi, say: SB.frames[SB.fi] ? SB.frames[SB.fi].say : '', panels: [], colors: {} };
    for (const [id, P] of SB.panels) { if (P.dead) continue; const texts = [], marks = {};
      const vis0 = e => { for (let q = e; q && q !== P.el; q = q.parentElement) { const cs = getComputedStyle(q); if (parseFloat(cs.opacity) < .05 || cs.display === 'none' || cs.visibility === 'hidden') return false; const fo = q.getAttribute && q.getAttribute('fill-opacity'); if (q === e && fo != null && parseFloat(fo) < .05 && q.tagName === 'text') return false; } return true; };
      P.node.querySelectorAll('text, .texl, td, th, div[data-k]').forEach(t => { if (t.parentElement && t.parentElement.closest('.texl')) return; if (!vis0(t)) return; const tx = t.classList && t.classList.contains('texl') ? '式子 ' + (t.dataset.k || '').slice(2) : t.textContent.trim(); if (!tx) return; const cn = colorName(getComputedStyle(t)[t instanceof SVGElement ? 'fill' : 'color']); texts.push(cn && cn !== '黑' && cn !== '灰' ? `${tx}（${cn}字）` : tx); });
      P.node.querySelectorAll('path,line,polyline,polygon,rect,circle,ellipse').forEach(e => { if (e.closest('defs,marker,clipPath') || !vis0(e)) return; const cs = getComputedStyle(e); const st = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 1.5 ? colorName(cs.stroke) : null; const fl = cs.fill !== 'none' ? colorName(cs.fill) : null;
        if (st) { marks[st + '線'] = (marks[st + '線'] || 0) + 1; out.colors[st] = 1; } if (fl) { marks[fl + '色塊'] = (marks[fl + '色塊'] || 0) + 1; out.colors[fl] = 1; } });
      P.node.querySelectorAll('td, th, b, .texl *').forEach(e => { const c1 = colorName(getComputedStyle(e).color); if (c1) out.colors[c1] = 1; const c2 = colorName(getComputedStyle(e).backgroundColor); if (c2) out.colors[c2] = 1; });
      texts.forEach(t => { const m = t.match(/（(.)字）$/); if (m) out.colors[m[1]] = 1; });
      const cap = P.el.querySelector('.cap'); out.panels.push({ id, cap: cap ? cap.textContent : '', kind: (SB.frames[SB.fi].cur.get(id) || {}).kind, texts: [...new Set(texts)].slice(0, 60), marks }); }
    // 旁白說了某個顏色（藍線、紅色箭頭…），畫面上卻沒有這個顏色
    const say = out.say; out.colorIssues = []; const words = { '紅': /紅(色|線|的|點|框|箭)/, '橘': /[橘橙](色|線|的|點)/, '黃': /黃(色|線|的|點)/, '綠': /綠(色|線|的|點)/, '藍': /藍(色|線|的|點)/, '紫': /紫(色|線|的|點)/, '灰': /灰(色|線|的|點)/ };
    // 「藍線是複利」這種說法：找那個名字的標籤，顏色要對
    const allT = out.panels.flatMap(p => p.texts);
    for (const m of say.matchAll(/([紅橘橙黃綠青藍紫])色?的?(線|曲線|點|箭頭)(是|代表|表示|就是)「?([^，。；、「」]{2,10})/g)) { const want = m[1] === '橙' ? '橘' : m[1]; const key = m[4].slice(0, 2);
      const hits = allT.filter(t => t.includes(key) && /（(.)字）$/.test(t)); if (hits.length && !hits.some(t => t.endsWith(`（${want}字）`))) out.colorIssues.push(`旁白說${m[1]}${m[2]}是「${m[4]}」，但畫面上「${hits[0]}」不是${want}色`); }
    for (const [n, re] of Object.entries(words)) if (re.test(say) && !out.colors[n] && !(n === '橘' && out.colors['紅']) && !(n === '紅' && out.colors['橘'])) out.colorIssues.push(`旁白提到「${n}」色，但畫面上沒有${n}色的東西`);
    return out;
  };
  mermaid.initialize({ startOnLoad: false, theme: 'base', sequence: { actorMargin: 90, messageMargin: 32, wrap: true, width: 190, messageFontSize: 20, actorFontSize: 20, noteFontSize: 19, mirrorActors: false, boxMargin: 8 }, themeCSS: '.messageText,.labelText,.loopText,.edgeLabel{paint-order:stroke;stroke:#fff;stroke-width:6px;stroke-linejoin:round}', flowchart: { htmlLabels: false, curve: 'basis' }, themeVariables: { primaryColor: '#e8effb', primaryBorderColor: '#abc4ef', primaryTextColor: '#1d1d22', lineColor: '#5a6472', secondaryColor: '#fcebe2', tertiaryColor: '#e3f2e8', fontSize: '19px', fontFamily: 'Noto Sans CJK TC, sans-serif' }, securityLevel: 'strict' });
  SB._render = renderPanel; SB._drawOnly = drawOnly; SB._tidy = p => numIn(tidy(p)); window.__sbReady = true;
})();
