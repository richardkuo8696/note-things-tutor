
/* 文字裡的數學式（12/22 Richard 截圖：表格露出 $1^\infty$、$(\cos x)^{1/x^2}$ 原始碼）
   根因：只有 tex／formula／derive／matrix 會排數學式，其他一百多種元件都把字直接貼上去，模型在格子或標籤裡寫 LaTeX 就露出原始碼。
   做法：不逐一改元件，在「畫面板」的共用入口前後各做一次：
     SB.mtIn(p)    畫之前：把規格裡的 $…$、\(…\)、沒加 $ 的 \frac 之類轉成可量寬度的字（∞、x²、上下標記號），元件估字寬才準
     SB.mtOut(node) 畫之後：網頁文字（表格、重點）用 KaTeX 排；SVG 文字用小字上下標。漏掉的原始碼也在這裡補
     SB.mtPlain(s) 純文字版（重點框找字、字幕、流程圖用）
   $5、程式碼、算式欄位不動。 */
(function () {
  const S1 = '\x91', S2 = '\x92', B1 = '\x93', B2 = '\x94', M1 = '\x96', M2 = '\x97';   // 上標開／關、下標開／關、整段數學開／關（字碼 < 255，估字寬時只算半個字）
  const MARK = /[\x91-\x97]/, MARKG = /[\x91-\x97]/g, MAP = new Map();
  const SYM = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', emptyset: '∅', varnothing: '∅', forall: '∀', exists: '∃', angle: '∠', triangle: '△', degree: '°', prime: '′', star: '⋆', bullet: '•', Re: 'Re', Im: 'Im', aleph: 'ℵ',
    int: '∫', iint: '∬', iiint: '∭', oint: '∮', sum: 'Σ', prod: 'Π', cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱', therefore: '∴', because: '∵', checkmark: '✓', langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', vert: '|', mid: '|', lvert: '|', rvert: '|', Vert: '‖', lbrace: '{', rbrace: '}', backslash: '\\', neg: '¬', lnot: '¬', circ: '°', uparrow: '↑', downarrow: '↓' };
  const OP = { cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', to: '→', rightarrow: '→', longrightarrow: '→', leftarrow: '←', gets: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', implies: '⇒', iff: '⇔', mapsto: '↦', rightleftharpoons: '⇌', le: '≤', leq: '≤', leqslant: '≤', ge: '≥', geq: '≥', geqslant: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝', ll: '≪', gg: '≫', in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', cup: '∪', cap: '∩', setminus: '∖', perp: '⊥', parallel: '∥', oplus: '⊕', otimes: '⊗', odot: '⊙', land: '∧', wedge: '∧', lor: '∨', vee: '∨', ast: '∗', bmod: 'mod' };
  const FN = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg exp lim max min sup inf det dim ker gcd deg arg Pr limsup liminf'.split(' '));
  const WRAP = new Set('text textbf textit textrm textsf texttt textnormal mathrm mathbf mathit mathsf mathtt mathcal mathbb mathscr mathfrak boldsymbol bm operatorname mbox underbrace overbrace boxed cancel displaystyle'.split(' '));
  const ACC = { vec: '\u20d7', overrightarrow: '\u20d7', hat: '\u0302', widehat: '\u0302', bar: '\u0304', overline: '\u0304', tilde: '\u0303', widetilde: '\u0303', dot: '\u0307', ddot: '\u0308', underline: '\u0332' };
  const SKIP = new Set('left right middle big Big bigg Bigg bigl bigr Bigl Bigr limits nolimits displaystyle textstyle scriptstyle color mathstrut'.split(' '));
  const known = n => n in SYM || n in OP || FN.has(n) || WRAP.has(n) || n in ACC || SKIP.has(n) || /^([dtc]?frac|sqrt|binom|ce|quad|qquad|begin|end|pmod)$/.test(n);
  const SUP = {}, SUB = {}; [...'0123456789+−=()ni'].forEach((c, i) => { SUP[c] = [...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ'][i]; }); [...'0123456789+−=()'].forEach((c, i) => { SUB[c] = [...'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎'][i]; });
  const uni = (s, T) => { const o = [...s].map(c => T[c]); return o.every(Boolean) ? o.join('') : null; };
  const flat = s => s.replace(/\x91([^\x92]*)\x92/g, (m, a) => '^' + (([...a].length > 1) ? '(' + a + ')' : a)).replace(/\x93([^\x94]*)\x94/g, (m, a) => '_' + a).replace(MARKG, '');
  const script = (s, up) => { s = s.trim(); if (!s) return ''; if (up && /^[′'°∗]+$/.test(s)) return s.replace(/'/g, '′'); const u = uni(s, up ? SUP : SUB); return u || (up ? S1 : B1) + flat(s) + (up ? S2 : B2); };
  const paren = s => /^[\p{L}\p{N}.∞\u0300-\u036f\u20d7⁰¹²³⁴-⁹ⁿ₀-₉]+$/u.test(s) || /^\([^()]*\)$/.test(s) ? s : '(' + s + ')';
  const clean = s => s.replace(/ {2,}/g, ' ').replace(/([(\[]) /g, '$1').replace(/ ([)\],])/g, '$1').trim();

  /* TeX → 一行可讀的字 */
  function lin(src) { const s = String(src); let i = 0;
    const grp = () => { while (s[i] === ' ') i++; if (s[i] !== '{') return null; let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '\\') { j++; continue; } if (s[j] === '{') d++; else if (s[j] === '}' && !--d) break; } const r = s.slice(i + 1, j); i = j + 1; return r; };
    const arg = () => { const g = grp(); if (g != null) return clean(lin(g)); if (s[i] === '\\') return clean(atom()); if (i >= s.length) return ''; const c = s[i++]; return c === '-' ? '−' : c; };
    const opt = () => { while (s[i] === ' ') i++; if (s[i] !== '[') return null; const j = s.indexOf(']', i); if (j < 0) return null; const r = s.slice(i + 1, j); i = j + 1; return r; };
    function atom() {
      const c = s[i];
      if (c === '\\') { const m = /^\\([A-Za-z]+)\*?/.exec(s.slice(i)); if (!m) { const n = s[i + 1] || ''; i += 2; return n === '\\' ? '；' : /[,;: ]/.test(n) ? ' ' : n === '!' ? '' : n === '|' ? '‖' : n; }
        i += m[0].length; const n = m[1];
        if (/^[dtc]?frac$/.test(n)) { const a = arg(), b = arg(); return paren(a) + '/' + paren(b); }
        if (n === 'sqrt') { const k = opt(), a = arg(), r = k ? script(lin(k), true) : ''; return r + '√' + (/^(\d+(\.\d+)?|.)$/u.test(a) || /^\([^()]*\)$/.test(a) ? a : '(' + a + ')'); }
        if (n === 'binom') { const a = arg(), b = arg(); return 'C(' + a + ',' + b + ')'; }
        if (n === 'pmod') return ' (mod ' + arg() + ')';
        if (n === 'ce') { const g = grp() || ''; return g.replace(/<=>/g, ' ⇌ ').replace(/->/g, ' → ').replace(/\^\{?(\d*[+-])\}?/g, (q, a) => script(a.replace('-', '−'), true)).replace(/_\{?(\w+)\}?/g, (q, a) => script(a, false)).replace(/([A-Za-z)\]])(\d+)/g, (q, a, b) => a + script(b, false)); }
        if (n === 'color' || n === 'textcolor') { grp(); return ''; }
        if (n === 'begin' || n === 'end') { grp(); return ' '; }
        if (n === 'quad' || n === 'qquad') return '  ';
        if (SKIP.has(n)) { while (s[i] === ' ') i++; if (/^(left|right|middle)$/.test(n) && s[i] === '.') i++; return ''; }
        if (/^(text|mbox|operatorname|mathrm|textrm)/.test(n)) { const g = grp(); return g == null ? '' : /\\/.test(g) ? lin(g) : g; }
        if (WRAP.has(n)) { const g = grp(); return g == null ? '' : lin(g); }
        if (n in ACC) { const a = arg(), ch = [...a]; return ch.length === 1 ? a + ACC[n] : n === 'overline' ? ch.map(x => x + ACC[n]).join('') : a; }
        if (FN.has(n)) return '\x00' + n + '\x01';
        if (n in OP) return ' ' + OP[n] + ' ';
        if (n in SYM) return SYM[n];
        return n; }
      if (c === '{') { const g = grp(); return lin(g); }
      if (c === '}') { i++; return ''; }
      i++;
      if (c === '^') return script(arg(), true); if (c === '_') return script(arg(), false);
      if (c === '-') return '−'; if (c === "'") return '′'; if (c === '~') return ' '; if (c === '&') return ' '; if (c === '=' || c === '<' || c === '>') return ' ' + c + ' ';
      return c; }
    let out = ''; while (i < s.length) out += atom();
    return out.replace(/([\p{L}\p{N})])\x00/gu, '$1 ').replace(/\x00/g, '').replace(/\x01(?=[\s(（^_\x91\x93⁰¹²³⁴-ⁿ₀-₎]|$)/g, '').replace(/\x01/g, ' '); }

  /* 找出一串字裡的數學段。$5、$5 和 $10、$PATH 這種不算 */
  const CJK = /[\u3000-\u9fff\uff00-\uffef]/, mathy = t => { const u = t.replace(/\\(text\w*|mbox|mathrm)\s*\{[^{}]*\}/g, ''); return !CJK.test(u) && (/[\\^_={}+\-*/<>()|]/.test(u) || /^[A-Za-zα-ωΑ-Ω]{1,3}'*$/.test(u) || /^[\d.,\s]+$/.test(u) || /^[\d.]*\s?[A-Za-z]{1,2}([,\s]+[A-Za-z\d]{1,2})*$/.test(u) || /[α-ωΑ-Ω∞≤≥→]/.test(u)); };
  const BARE = /\\([A-Za-z]+)/g;
  function segs(str) { const out = []; let last = 0, m; const re = /\$\$([^$]+?)\$\$|(?<!\\)\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)|\\\((.+?)\\\)|\\\[(.+?)\\\]/g;
    while ((m = re.exec(str))) { const t = m[1] || m[2] || m[3] || m[4]; if (m[2] != null && !mathy(t)) { re.lastIndex = m.index + 1; continue; } if (m.index > last) out.push(...bare(str.slice(last, m.index))); out.push({ m: t }); last = m.index + m[0].length; }
    if (last < str.length) out.push(...bare(str.slice(last))); return out; }
  /* 沒加 $ 的 \frac{1}{2}：從中文／標點切開，含已知指令的那一段當數學 */
  function bare(t) { BARE.lastIndex = 0; let hit = false, m; while ((m = BARE.exec(t))) if (known(m[1])) { hit = true; break; } if (!hit) return [{ t }];
    const out = []; let cur = '', d = 0; const push = () => { if (!cur) return; BARE.lastIndex = 0; let k = false, q; while ((q = BARE.exec(cur))) if (known(q[1])) k = true; const a = /^\s*/.exec(cur)[0], b = /\s*$/.exec(cur)[0]; if (k) { if (a) out.push({ t: a }); out.push({ m: cur.trim() }); if (b) out.push({ t: b }); } else out.push({ t: cur }); cur = ''; };
    let mode = null; for (const c of t) { if (c === '{') d++; else if (c === '}') d = Math.max(0, d - 1); const z = d === 0 && CJK.test(c); if (mode !== null && z !== mode) push(); mode = z; cur += c; } push(); return out; }
  const has = s => typeof s === 'string' && (s.includes('$') || s.includes('\\'));
  const one = tex => clean(lin(tex));
  const cv = (s, rich) => !has(s) ? s : segs(s).map(g => { if (g.t != null) return g.t; const l = one(g.m); if (rich && /[\\^_]/.test(g.m)) { if (MAP.size > 3000) MAP.clear(); MAP.set(l, g.m); return M1 + l + M2; } return l; }).join('');
  SB.mtPlain = s => typeof s === 'string' && has(s) ? flat(cv(s)) : s;

  /* 這些欄位元件自己會用 KaTeX 排：只把多餘的 $ 拿掉（留著 KaTeX 會變紅字） */
  const undollar = s => { if (typeof s !== 'string' || !s.includes('$')) return s; const g = segs(s); if (!g.some(x => x.m != null)) return s; if (g.every(x => x.m != null || !x.t.trim())) return g.map(x => x.m || ' ').join(''); return g.map(x => x.m != null ? x.m : '\\text{' + x.t + '}').join(''); };
  const deep = (v, f) => typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map(x => deep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, f)])) : v;
  const RAW = new Set(['svg', 'kin', 'code']);                                                    // 自己有語法：不動（svg 畫完再補）
  const KEEP = /^(id|kind|style|color|icon|type|smiles|key|lang|src_code)$/, EXPR = /^(f|fn|fx|fy|fz|g|expr|cond|eq|dy|dx|func|function|eqs)$/;
  const TEXK = { tex: /^(src|tex|expr|eqs?|t|rows|lines|steps|items|label)$/, formula: /^(t|tex|src|eq|latex|result|formula|equation|expr|math)$/, derive: /^(l|r|t|op|steps|lines|items)$/, matrix: /^(rows|m|name|note_tex|with|rhs)$/ };
  /* 別名也要列：寫成 equation 時以前被當一般文字轉換，式子變成方框亂碼 */
  TEXK.equation = TEXK.latex = TEXK.math = TEXK.eq = /^(src|tex|latex|math|expr|eqs?|t|rows|lines|steps|items|label)$/; TEXK.calc = TEXK.derivation = TEXK.steps_math = TEXK.derive; TEXK.determinant = TEXK.matrix;
  const RICH = new Set(['table', 'text', 'formula', 'derive']);
  SB.mtIn = p => { if (!p || typeof p !== 'object' || RAW.has(p.kind)) return p; let j; try { j = JSON.stringify(p); } catch (e) { return p; } if (!j.includes('$') && !j.includes('\\\\')) return p;
    if (p.kind === 'graph' || p.kind === 'flow') return { ...p, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, KEEP.test(k) ? v : deep(v, SB.mtPlain)])) };
    const T = TEXK[p.kind], rich = RICH.has(p.kind);
    const walk = (v, k, inTex) => { if (typeof v === 'string') return KEEP.test(k) ? v : inTex || EXPR.test(k) ? undollar(v) : cv(v, rich); if (Array.isArray(v)) return v.map(x => walk(x, k, inTex)); if (v && typeof v === 'object') { const o = {}; for (const q in v) o[q] = walk(v[q], q, T ? T.test(q) : false); return o; } return v; };
    return walk(p, '', false); };

  /* 顏色寫中文（綠、紅色、深藍）或亂寫（primary）：瀏覽器看不懂就整條線不見 → 畫完統一換成看得見的顏色 */
  const ZHC = [[/黑/, '#2b2b33'], [/白/, '#ffffff'], [/灰/, '#8a8a96'], [/[粉]/, '#d6568c'], [/紫/, '#8b4fc9'], [/[青]/, '#1aa3a3'], [/[藍蓝]/, '#2f6fd6'], [/[綠绿]/, '#2e9d55'], [/[黃黄金]/, '#d99a16'], [/[橙橘]/, '#e0662b'], [/[棕褐咖]/, '#9b6a3f'], [/[紅红]/, '#d1453b']];
  SB.colorFix = v => { const s = String(v).trim(); if (!s || /^(none|currentColor|inherit|transparent|context-(fill|stroke)|url\(|var\()/i.test(s) || CSS.supports('color', s)) return v; const h = ZHC.find(([r]) => r.test(s)); return h ? h[1] : (window.__GEN && __GEN.ACC) || '#e0662b'; };
  const fixColors = root => { [root, ...root.querySelectorAll('[fill],[stroke],[stop-color]')].forEach(e => ['fill', 'stroke', 'stop-color'].forEach(a => { const v = e.getAttribute && e.getAttribute(a); if (!v || v[0] === '#' || /^(animate|set)/.test(e.tagName)) return; const w = SB.colorFix(v); if (w !== v) e.setAttribute(a, w); })); };

  /* 畫完之後 */
  /* 大運算符號的上下限沒加 $（∫_0^1、∮_C、Σ_(i=1)^n、lim_(x→0)、[y]_0^1）：先寫上或先寫下都可以。以前「_」前面只認字母，留下一條底線（12/25） */
  const LIM = '(?:\\{([^{}]*)\\}|\\(([^()]{1,16})\\)|([+\\-−]?(?:[A-Za-z]\\s?=\\s?[+\\-−]?\\w+|\\d+(?:\\.\\d+)?[π∞]?|∞|π(?:\\/\\d)?|[A-Za-zα-ωΑ-Ω]′?)))', LIM1 = new RegExp('([∫∬∭∮∯∰∑Σ∏⋃⋂|\\]]|(?<![A-Za-z])(?:lim|max|min|sup|inf))\\s?([_^])' + LIM + '(?:\\s?([_^])' + LIM + ')?', 'g');
  const limits = s => !/[_^]/.test(s) ? s : s.replace(LIM1, (m, op, k1, a, b, c, k2, d, e, f) => { const word = /[a-z]/.test(op), z = v => String(v).replace(/-/g, '−'), x = z(a ?? b ?? c), y = k2 ? z(d ?? e ?? f) : null; if (k1 === k2 || /[|\]]/.test(op) && !y) return m; const lo = k1 === '_' ? x : k2 ? y : '', hi = k1 === '^' ? x : k2 ? y : ''; return op + (lo ? B1 + lo + B2 : '') + (hi ? S1 + hi + S2 : '') + (word ? ' ' : ''); }).replace(/(\x92|\x94) (?= )/g, '$1');
  const supsub = s => limits(s).replace(/([\p{L}\p{N})\]])\^(?:\{([^{}]*)\}|\(([^()]{1,12})\)|([+\-−]?(?:\d+(?:\.\d+)?|[A-Za-zα-ω])[A-Za-zα-ω]?(?![A-Za-z])))/gu, (m, a, b, c, d) => a + script((b || c || d || '').replace(/-/g, '−'), true)).replace(/((?:^|[^\p{L}\p{N}_])[\p{L}])_(?:\{([^{}]*)\}|([A-Za-z0-9]{1,3})(?![\p{L}\p{Nd}_]))/gu, (m, a, b, c) => a + script(b || c || '', false));
  const toks = s => { const o = []; let mode = 0, cur = ''; const push = () => { if (cur) o.push([mode, cur]); cur = ''; }; for (const c of s) { if (c === S1) { push(); mode = 1; } else if (c === B1) { push(); mode = -1; } else if (c === S2 || c === B2) { push(); mode = 0; } else if (c === M1 || c === M2) continue; else cur += c; } push(); return o; };
  const NS = 'http://www.w3.org/2000/svg';
  /* 根號（12/25 Richard：「2 要在根號裡面」）：字型的 √ 只是一個字，橫線蓋不到後面的數字。
     這裡把 √ 換成 KaTeX 的勾、後面整個數字或括號加上線；字的內容不變，找字、念稿、動畫都照舊。
     線的高度本來跟著各裝置的字型走，所以線的字型固定成 NTrad（只有空白的小字型），真正的字仍用原來的字型。
     沒寫括號時蓋到哪：√2、√0.5、√LC、√2gh、√2π 整串；√2a、√3i 只蓋數字；√(…) 蓋整個括號，括號就不用畫了 */
  const RW = /[\p{Script=Latin}\p{Script=Greek}\d.⁰¹²³⁴-⁹⁺⁻ⁿ₀-₉∞]/u;
  function rads(L) { const C = []; L.forEach(([m, x]) => [...x].forEach(c => C.push({ m, c, d: 0 }))); let hit = false;
    for (let i = 0; i < C.length; i++) { if (C[i].c !== '√') continue; let a = i + 1; if (C[a] && C[a].c === ' ') a++; if (!C[a]) continue; let e = a;
      if (/[(（]/.test(C[a].c)) { let k = 0; for (e = a; e < C.length; e++) { if (/[(（]/.test(C[e].c)) k++; else if (/[)）]/.test(C[e].c) && !--k) break; } if (e >= C.length || e === a + 1) continue; C[a].h = C[e].h = 1; for (let q = a + 1; q < e; q++) C[q].d = 1; }
      else { while (C[e] && RW.test(C[e].c)) e++; while (e > a && C[e - 1].c === '.') e--; if (e === a) continue; const t = C.slice(a, e).map(q => q.c).join(''), n = /^\d+(\.\d+)?/.exec(t); if (n && t.length > n[0].length) { const z = t.slice(n[0].length); if (/^[a-zA-Z]$/.test(z) || /^(sin|cos|tan|ln|log|cm|mm|km|kg|Hz)/.test(z)) e = a + n[0].length; } for (let q = a; q < e; q++) C[q].d = 1; }
      C[i].r = 1; hit = true; }
    if (!hit) return null; const O = []; C.forEach(q => { const k = q.r ? 'r' : q.h ? 'h' : q.d ? 'd' : ''; const z = O[O.length - 1]; if (z && z.k === k && z.m === q.m && k !== 'r') z.x += q.c; else O.push({ m: q.m, k, x: q.c, d: q.d }); }); return O; }
  let FAM = null; const fam = () => FAM || (FAM = getComputedStyle(document.getElementById('stage') || document.body).fontFamily || 'sans-serif');
  const radCss = (e, q) => { if (q.k === 'r') { e.classList.add('rs'); if (q.d) { e.classList.add('ra'); e.style.fontFamily = 'NTrad,KaTeX_Main'; } } else if (q.k === 'h') e.style.fontSize = '0'; else if (q.k === 'd') { e.classList.add('ra'); e.style.fontFamily = (q.m > 0 ? 'NTradU,' : q.m < 0 ? 'NTradD,' : 'NTrad,') + fam(); if (q.m) e.style.textDecorationThickness = '.086em'; } };
  /* 上下限疊在符號右邊的同一欄（∫、Σ、∮），不要一前一後排成一長串。i 是下限，i+1 是上限 */
  const BIG = /[∫∬∭∮∯∰∑Σ∏⋃⋂|\]]$/, stackAt = (A, i) => A[i] && A[i + 1] && A[i - 1] && A[i].m < 0 && A[i + 1].m > 0 && !A[i].k && !A[i + 1].k && !A[i - 1].m && BIG.test(A[i - 1].x);
  let CX = null; const emW = x => { CX = CX || document.createElement('canvas').getContext('2d'); CX.font = '100px ' + fam(); return CX.measureText(x).width / 100; };
  function svgText(t, s) { const L = toks(s), P = t.parentNode, O = rads(L); let back = 0; if (!O && L.every(x => !x[0])) { t.nodeValue = L.map(x => x[1]).join(''); return; }
    const fr = document.createDocumentFragment(), A = O || L.map(([m, x]) => ({ m, x, k: '' })); let gap = 0; A.forEach((q, i) => { const m = q.m, e = document.createElementNS(NS, 'tspan'); e.setAttribute('class', 'mts'); const z = m ? .7 : 1, g = q.k === 'r' && !q.d ? 1.12 : 1;
      /* back＝目前離基線多高（母字級的 em）；每段換成自己字級的 em */ const to = m > 0 ? -.364 : m < 0 ? .182 : 0, dy = q.k === 'h' ? 0 : to - back; if (z * g !== 1) e.style.fontSize = (z * g).toFixed(3) + 'em'; if (Math.abs(dy) > 1e-6) { e.setAttribute('dy', (dy / (z * g)).toFixed(3) + 'em'); back = to; }
      if (gap) { e.setAttribute('dx', (gap / (z * g)).toFixed(3) + 'em'); gap = 0; } if (stackAt(A, i)) gap = -emW(q.x) * .7; else if (stackAt(A, i - 1)) gap = Math.max(0, emW(A[i - 1].x) - emW(q.x)) * .7;
      radCss(e, q); e.textContent = q.x; fr.appendChild(e); });
    if (back && t.nextSibling) { const e = document.createElementNS(NS, 'tspan'); e.setAttribute('dy', (-back).toFixed(3) + 'em'); e.textContent = '\u200b'; fr.appendChild(e); }
    P.replaceChild(fr, t); }
  const plainHtml = (s, fr) => { const L = toks(s), O = rads(L), A = O || L.map(([m, x]) => ({ m, x, k: '' })); A.forEach((q, i) => { if (stackAt(A, i - 1)) return; if (stackAt(A, i)) { const b = document.createElement('span'); b.className = 'mlim'; b.style.cssText = 'display:inline-flex;flex-direction:column-reverse;vertical-align:middle;font-size:.62em;line-height:1.12;margin:0 .15em 0 .04em;text-align:left'; [q, A[i + 1]].forEach(z => { const e = document.createElement('span'); e.textContent = z.x; b.appendChild(e); }); fr.appendChild(b); return; } if (!q.m && !q.k) { fr.appendChild(document.createTextNode(q.x)); return; } const e = document.createElement(q.k || !q.m ? 'span' : q.m > 0 ? 'sup' : 'sub'); if (q.m) e.style.cssText = 'font-size:.7em;line-height:0' + (q.k ? ';vertical-align:' + (q.m > 0 ? '.52em' : '-.26em') : ''); if (q.k === 'r' && !q.m && !q.d) e.style.cssText = 'font-size:1.12em;line-height:0'; radCss(e, q); e.textContent = q.x; fr.appendChild(e); }); };
  function htmlText(t, s) { const fr = document.createDocumentFragment(); s.split(/(\x96[^\x97]*\x97)/).forEach(q => { if (!q) return; const w = q[0] === M1 && q.slice(-1) === M2, tex = w && MAP.get(q.slice(1, -1));
      if (tex) { try { const e = document.createElement('span'); e.className = 'mtk'; e.innerHTML = katex.renderToString(tex.replace(/^\s*\\displaystyle/, ''), { throwOnError: true, trust: false, strict: false }); fr.appendChild(e); return; } catch (e) { } }
      plainHtml(q, fr); }); t.parentNode.replaceChild(fr, t); }
  SB.mtOut = root => { if (!root || !root.querySelectorAll) return root;
    try { fixColors(root); } catch (e) { }
    try { [root, ...root.querySelectorAll('*')].forEach(e => { if (e.attributes) for (const a of e.attributes) if (MARK.test(a.value)) e.setAttribute(a.name, a.value.replace(MARKG, '')); });
      const W = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = []; while (W.nextNode()) { const v = W.currentNode.nodeValue; if (/[\x91-\x97$\\^_√]/.test(v)) L.push(W.currentNode); }
      L.forEach(t => { const P = t.parentElement; if (!P || P.closest('.katex,.cdx,pre,code,style,script,defs,title,desc,.kinph,.rs,.ra')) return; const svg = P.namespaceURI === NS; let s = t.nodeValue;
        if (has(s)) s = cv(s, !svg); s = s.split(/(\x96[^\x97]*\x97)/).map(q => q[0] === M1 ? q : supsub(q)).join(''); if (s === t.nodeValue && !MARK.test(s) && !/√./.test(s)) return; if (svg) svgText(t, s); else htmlText(t, s); });
    } catch (e) { console.warn('mathtext', e); } return root; };
  /* 一行標題（面板標題） */
  SB.mtSet = (e, s) => { e.textContent = e.dataset.raw = String(s); if (/[$\\^_√]/.test(String(s))) SB.mtOut(e); return e; };
  const css = document.createElement('style'); const RF = 'data:font/ttf;base64,AAEAAAAKAIAAAwAgT1MvMkVkQugAAAEoAAAAYGNtYXAADABzAAABkAAAADRnbHlmAAAAAAAAAcwAAAABaGVhZC29g0gAAACsAAAANmhoZWEDXgAqAAAA5AAAACRobXR4ARgAAAAAAYgAAAAGbG9jYQAAAAAAAAHEAAAABm1heHAAAwACAAABCAAAACBuYW1lO+wyswAAAdAAAABacG9zdAAHADwAAAIsAAAAJgABAAAAAQAAPmSpsF8PPPUAAwPoAAAAAOdToTQAAAAA51OhNAAAAAAAAAAAAAAAAwACAAAAAAAAAAEAAANc/xAAAAEYAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAEAAAACAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAwEYAZAABQAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAAACAAIANc/xAAAANcAPAAAAAAAAAAAAAAAAAAAAAgAAABGAAAAAAAAAAAAAIAAAADAAAAFAADAAEAAAAUAAQAIAAAAAQABAABAAAAIP//AAAAIP///+EAAQAAAAAAAAAAAAAAAAAAAAAAAAAEADYAAQAAAAAAAQAFAAAAAQAAAAAAAgAHAAUAAwABBAkAAQAKAAwAAwABBAkAAgAOABZOVHJhZFJlZ3VsYXIATgBUAHIAYQBkAFIAZQBnAHUAbABhAHIAAAACAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAADAAA='; css.textContent = [['NTrad', 86], ['NTradU', 71], ['NTradD', 149]].map(([n, a]) => `@font-face{font-family:${n};src:url(${RF});font-weight:100 900;ascent-override:${a}%}`).join('') + '.rs{font-family:KaTeX_Main}.ra{text-decoration:overline;text-decoration-thickness:.06em}.mtk .katex{font-size:1.08em;line-height:1.25}.sbt th .mtk .katex{font-weight:700}.cap .mtk .katex{font-size:1em}'; document.head.appendChild(css);
})();

