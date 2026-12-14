/* Kinema — text：文字排版與「先描邊再填色」的書寫效果
   - 一般文字、**強調**、$數學式$ 可以混排，會自動換行
   - 內建輕量 TeX 排版（分數、上下標、根號、矩陣、常用符號），不需要 MathJax；
     遇到看不懂的指令而且主程式有 MathJax 時才交給 MathJax
   - 每個字是一個 item，依序描邊→填色；畫質 low 時改成逐字淡入 */
(function (K) {
  'use strict';
  const U = K.util;
  const MATHF = "'STIX Two Text','Cambria','Times New Roman','Noto Serif','DejaVu Serif',serif";
  let mctx = null;
  const wCache = new Map();
  /* 量字寬：一律用 100px 量一次再按比例換算。
     排版時為了「塞得下」會試很多種字級，以前每個字級都要重新量（平板上一個場景要花上百毫秒），
     現在同一段字不管試幾種大小都只量一次 */
  const SZ = /(\d+(?:\.\d+)?)px/; let lastFont = '';
  function measure(font, s) {
    const m = SZ.exec(font), size = m ? +m[1] : 0, base = m ? font.replace(SZ, '100px') : font;
    const key = base + '\u0001' + s; let w = wCache.get(key);
    if (w === undefined) {
      if (!mctx) mctx = document.createElement('canvas').getContext('2d');
      if (lastFont !== base) { mctx.font = base; lastFont = base; }
      w = mctx.measureText(s).width;
      if (wCache.size > 20000) wCache.clear(); wCache.set(key, w);
    }
    return m ? w * size / 100 : w;
  }
  const isCJK = c => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(c);
  const NOHEAD = /[，。、；：！？）」』》〉,.;:!?)\]%]/;

  /* ================= 輕量 TeX ================= */
  const SYM = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', implies: '⇒', iff: '⇔', mapsto: '↦', uparrow: '↑', downarrow: '↓',
    infty: '∞', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝', ll: '≪', gg: '≫',
    partial: '∂', nabla: '∇', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
    cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱', circ: '∘', angle: '∠', perp: '⊥', parallel: '∥', oplus: '⊕', otimes: '⊗', odot: '⊙', land: '∧', wedge: '∧', lor: '∨', vee: '∨', neg: '¬', lnot: '¬',
    prime: '′', degree: '°', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', therefore: '∴', because: '∵', langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', star: '⋆', bullet: '•', mid: '|', vert: '|', lbrace: '{', rbrace: '}', backslash: '\\', triangle: '△', square: '□'
  };
  const FNS = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp lim max min sup inf det dim ker gcd deg arg mod rank tr span'.split(' '));
  const TXT = new Set('text textbf textit textrm textsf texttt textnormal mathrm mathbf mathit mathsf mathtt operatorname mbox boldsymbol bm mathbb mathcal'.split(' '));
  const ACC = new Set('vec bar hat overline underline tilde dot ddot overrightarrow widehat'.split(' '));
  const SPACE = { ',': 0.17, ':': 0.22, ';': 0.28, '!': -0.1, ' ': 0.25, quad: 1, qquad: 2, '\\': 0.6 };
  const OPS = new Set('+−=<>×·÷±∓→←↔⇒⇐⇔↦≤≥≠≈≡∼∝≪≫∈∉⊂⊆∪∩⊕⊗∧∨'.split(''));

  function parseTex(s) {
    let i = 0, unknown = false;
    const skip = () => { while (s[i] === ' ' || s[i] === '\n' || s[i] === '\t') i++; };
    function group() { /* 讀 {...} 的原始字串 */
      skip(); if (s[i] !== '{') { const c = s[i] || ''; i++; return c; }
      let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '\\') { j++; continue; } if (s[j] === '{') d++; else if (s[j] === '}' && !--d) break; }
      const r = s.slice(i + 1, j); i = j + 1; return r;
    }
    function arg() { skip(); if (s[i] === '{') { i++; const r = row(true); if (s[i] === '}') i++; return r; } const a = atom(); return { t: 'row', c: a ? [a] : [] }; }
    function row(stop) {
      const out = [];
      while (i < s.length) {
        if (s[i] === '}') { if (stop) break; i++; continue; }
        let a = atom(); if (!a) continue;
        for (;;) {
          skip();
          if (s[i] === '^' || s[i] === '_') { const k = s[i++]; const b = arg(); if (a.t !== 'scr') a = { t: 'scr', base: a }; a[k === '^' ? 'sup' : 'sub'] = b; }
          else if (s[i] === "'") { i++; out.push(a); a = { t: 'ch', ch: '′' }; }
          else break;
        }
        out.push(a);
      }
      return { t: 'row', c: out };
    }
    function matrix(env) {
      const end = '\\end{' + env + '}', j = s.indexOf(end, i), body = s.slice(i, j < 0 ? s.length : j); i = j < 0 ? s.length : j + end.length;
      const rows = []; let cur = [''], d = 0;
      for (let k = 0; k < body.length; k++) {
        const c = body[k];
        if (c === '{') d++; if (c === '}') d--;
        if (!d && c === '\\' && body[k + 1] === '\\') { rows.push(cur); cur = ['']; k++; continue; }
        if (!d && c === '&') { cur.push(''); continue; }
        if (c === '\\') { cur[cur.length - 1] += c + (body[k + 1] || ''); k++; continue; }
        cur[cur.length - 1] += c;
      }
      if (cur.some(x => x.trim())) rows.push(cur);
      const delim = { pmatrix: '(', bmatrix: '[', vmatrix: '|', Bmatrix: '{', matrix: '', smallmatrix: '', array: '', cases: '{', aligned: '', align: '' }[env];
      if (delim === undefined) unknown = true;
      return { t: 'mat', delim: delim || '', left: env === 'cases' || /align/.test(env), open: env === 'cases', rows: rows.map(r => r.map(c => { const p = parseTex(c.trim()); if (p.unknown) unknown = true; return p.tree; })) };
    }
    function cmd(name) {
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') return { t: 'frac', n: arg(), d: arg() };
      if (name === 'binom') return { t: 'frac', n: arg(), d: arg(), binom: true };
      if (name === 'sqrt') { skip(); let idx = null; if (s[i] === '[') { const j = s.indexOf(']', i); idx = s.slice(i + 1, j); i = j + 1; } return { t: 'sqrt', b: arg(), idx }; }
      if (TXT.has(name)) return { t: 'txt', s: group(), bold: /bf|bm|boldsymbol/.test(name), math: /^math(bf|it)|^bm|boldsymbol/.test(name) };
      if (ACC.has(name)) return { t: 'acc', kind: name, b: arg() };
      if (name === 'left' || name === 'right' || /^[bB]igg?[lrm]?$/.test(name)) {
        skip(); let ch = s[i]; i++;
        if (ch === '\\') { const m = /^([a-zA-Z]+|.)/.exec(s.slice(i)); i += m[0].length; ch = SYM[m[1]] || m[1]; }
        return ch === '.' ? null : { t: 'ch', ch, delim: true };
      }
      if (name === 'begin') { const env = group(); if (env === 'array') { skip(); if (s[i] === '{') group(); } return matrix(env); }
      if (name === 'end') { group(); return null; }
      if (name === 'textcolor' || name === 'color') { const c = group(); return { t: 'col', c, b: name === 'color' ? row(true) : arg() }; }
      if (name === 'int' || name === 'oint') return { t: 'big', ch: name === 'int' ? '∫' : '∮' };
      if (name === 'sum') return { t: 'big', ch: 'Σ', lim: true };
      if (name === 'prod') return { t: 'big', ch: 'Π', lim: true };
      if (FNS.has(name)) return { t: 'fn', s: name, lim: /^(lim|max|min|sup|inf)$/.test(name) };
      if (name in SPACE) return { t: 'sp', w: SPACE[name] };
      if (SYM[name]) return { t: 'ch', ch: SYM[name] };
      if ('{}%$#_&|'.includes(name)) return { t: 'ch', ch: name };
      if (/^(displaystyle|textstyle|limits|nolimits|nonumber|qed|,)$/.test(name)) return null;
      unknown = true; return { t: 'txt', s: name };
    }
    function atom() {
      const c = s[i];
      if (c === ' ' || c === '\n' || c === '\t' || c === '&') { i++; return null; }
      if (c === '{') { i++; const r = row(true); if (s[i] === '}') i++; return r; }
      if (c === '\\') { const m = /^\\([a-zA-Z]+|[\s\S])/.exec(s.slice(i)); if (!m) { i++; return null; } i += m[0].length; return cmd(m[1]); }
      if (c === '~') { i++; return { t: 'sp', w: 0.25 }; }
      const cp = s.codePointAt(i), ch = String.fromCodePoint(cp); i += ch.length;
      if (isCJK(ch)) { let j = i; while (j < s.length && isCJK(s[j])) j++; const t = ch + s.slice(i, j); i = j; return { t: 'txt', s: t }; }
      return { t: 'ch', ch };
    }
    const tree = row(false);
    return { tree, unknown };
  }

  /* 排版：回傳 {w, a(基線以上), d(基線以下), it:[item]}，item 座標相對於 (0, 基線) */
  function layTex(n, sz, env) {
    const it = [], E = sz;
    const glyph = (ch, x, y, font, w, extra) => { const g = Object.assign({ k: 0, ch, x, y, f: font, w, sz: E }, extra); it.push(g); return g; };
    const place = (b, dx, dy) => { for (const q of b.it) { q.x += dx; q.y += dy; if (q.pts) q.pts = q.pts.map(p => [p[0] + dx, p[1] + dy]); it.push(q); } };
    const up = E + 'px ' + MATHF, ital = 'italic ' + E + 'px ' + MATHF;
    switch (n.t) {
      case 'row': {
        let x = 0, a = E * 0.72, d = E * 0.22, prev = null; const delims = [];
        n.c.forEach((c, idx) => {
          const isOp = c.t === 'ch' && OPS.has(c.ch === '-' ? '−' : c.ch === '*' ? '·' : c.ch);
          const unary = isOp && (!prev || (prev.t === 'ch' && (OPS.has(prev.ch === '-' ? '−' : prev.ch) || '([{,'.includes(prev.ch))));
          if (isOp && !unary) x += E * 0.2;
          if (c.t === 'fn' && prev && !(prev.t === 'ch' && '([{'.includes(prev.ch)) && prev.t !== 'sp') x += E * 0.14;
          const b = layTex(c, E, env);
          const before = it.length; place(b, x, 0);
          if (c.t === 'ch' && c.delim) delims.push(it[before]);
          x += b.w; if (isOp && !unary) x += E * 0.2;
          if (c.t === 'ch' && c.ch === ',') x += E * 0.16;
          if (c.t === 'fn') x += E * 0.14;
          if (!(c.t === 'ch' && c.delim)) { a = Math.max(a, b.a); d = Math.max(d, b.d); }
          prev = c;
        });
        if (a + d > E * 1.3) delims.forEach(g => { g.sy = (a + d) / (E * 0.98); g.cy = (d - a) / 2; });
        return { w: x, a, d, it };
      }
      case 'ch': {
        let ch = n.ch; if (ch === '-') ch = '−'; else if (ch === '*') ch = '·';
        const letter = /^[A-Za-zα-ωϑ]$/.test(ch), font = letter && !env.up ? ital : up, w = measure(font, ch);
        glyph(ch, 0, 0, font, w, env.c ? { c: env.c } : null);
        return { w, a: E * 0.72, d: E * 0.22, it };
      }
      case 'txt': {
        const font = (n.bold ? 'bold ' : '') + (n.math ? 'italic ' : '') + E + 'px ' + (n.math ? MATHF : env.font), chars = Array.from(n.s); let x = 0;
        for (const ch of chars) { const w = measure(font, ch); if (ch !== ' ') glyph(ch, x, 0, font, w, env.c ? { c: env.c } : null); x += w; }
        return { w: x, a: E * 0.78, d: E * 0.22, it };
      }
      case 'fn': {
        const w = measure(up, n.s); let x = 0;
        for (const ch of n.s) { const cw = measure(up, ch); glyph(ch, x, 0, up, cw, env.c ? { c: env.c } : null); x += cw; }
        return { w, a: E * 0.72, d: E * 0.22, it, lim: n.lim };
      }
      case 'sp': return { w: n.w * E, a: 0, d: 0, it };
      case 'col': { const b = layTex(n.b, E, Object.assign({}, env, { c: n.c })); return b; }
      case 'big': {
        const s2 = E * (n.ch === 'Σ' || n.ch === 'Π' ? 1.35 : 1.5), font = s2 + 'px ' + MATHF, w = measure(font, n.ch);
        it.push({ k: 0, ch: n.ch, x: 0, y: E * 0.16, f: font, w, sz: s2, c: env.c });
        return { w: w + E * 0.06, a: E * 1.0, d: E * 0.45, it, lim: n.lim, big: true };
      }
      case 'scr': {
        const base = layTex(n.base, E, env), ss = Math.max(E * 0.68, env.min);
        const sup = n.sup && layTex(n.sup, ss, env), sub = n.sub && layTex(n.sub, ss, env);
        if (base.lim) { /* 上下限疊在正上方／正下方 */
          const w = Math.max(base.w, sup ? sup.w : 0, sub ? sub.w : 0);
          place(base, (w - base.w) / 2, 0); let a = base.a, d = base.d;
          if (sup) { place(sup, (w - sup.w) / 2, -(base.a + sup.d + E * 0.06)); a = base.a + sup.d + sup.a + E * 0.06; }
          if (sub) { place(sub, (w - sub.w) / 2, base.d + sub.a + E * 0.02); d = base.d + sub.a + sub.d + E * 0.02; }
          return { w: w + E * 0.1, a, d, it };
        }
        place(base, 0, 0); let a = base.a, d = base.d, w = base.w;
        const gap = E * 0.03;
        if (sup) { const y = base.big ? -(base.a - sup.a * 0.6) : -Math.max(E * 0.36, base.a - sup.a * 0.45); place(sup, base.w + gap, y); a = Math.max(a, -y + sup.a); w = Math.max(w, base.w + gap + sup.w); }
        if (sub) { const y = base.big ? base.d - sub.d * 0.2 : Math.max(E * 0.2, base.d - sub.d * 0.2 + sub.a * 0.15); place(sub, base.w + gap - (base.big ? E * 0.22 : 0), y); d = Math.max(d, y + sub.d); w = Math.max(w, base.w + gap + sub.w - (base.big ? E * 0.22 : 0)); }
        return { w: w + E * 0.02, a, d, it };
      }
      case 'frac': {
        const s2 = Math.max(E * 0.86, env.min), nb = layTex(n.n, s2, env), db = layTex(n.d, s2, env);
        const axis = E * 0.27, pad = E * 0.14, w = Math.max(nb.w, db.w) + pad * 2, x0 = n.binom ? E * 0.3 : E * 0.06;
        place(nb, x0 + (w - nb.w) / 2, -(axis + E * 0.13 + nb.d));
        place(db, x0 + (w - db.w) / 2, -axis + E * 0.15 + db.a);
        const a = axis + E * 0.13 + nb.d + nb.a, d = -axis + E * 0.15 + db.a + db.d;
        if (!n.binom) it.push({ k: 1, x: x0, y: -axis - Math.max(0.6, E * 0.03), w, h: Math.max(1.2, E * 0.06), c: env.c });
        else { bracket(it, '(', 0, -a, E * 0.28, a + d, E, env.c); bracket(it, ')', x0 + w, -a, E * 0.28, a + d, E, env.c); }
        return { w: w + x0 * 2, a, d, it };
      }
      case 'sqrt': {
        const b = layTex(n.b, E, env), rw = E * 0.56, top = b.a + E * 0.14, lw = Math.max(1.2, E * 0.06);
        it.push({ k: 2, pts: [[E * 0.04, -b.a * 0.38], [E * 0.16, -b.a * 0.46], [E * 0.32, b.d * 0.9], [rw - E * 0.04, -top], [rw + b.w + E * 0.08, -top]], lw, c: env.c });
        if (n.idx) { const f = E * 0.5 + 'px ' + MATHF; it.push({ k: 0, ch: n.idx, x: E * 0.02, y: -b.a * 0.62, f, w: measure(f, n.idx), sz: E * 0.5, c: env.c }); }
        place(b, rw, 0);
        return { w: rw + b.w + E * 0.12, a: top + lw, d: b.d, it };
      }
      case 'acc': {
        const b = layTex(n.b, E, env), lw = Math.max(1.1, E * 0.055); place(b, 0, 0); let a = b.a, d = b.d;
        const y = -(b.a + E * 0.07), k = n.kind;
        if (k === 'bar' || k === 'overline') { it.push({ k: 1, x: E * 0.02, y: y - lw, w: Math.max(b.w - E * 0.04, E * 0.3), h: lw, c: env.c }); a += E * 0.16; }
        else if (k === 'underline') { it.push({ k: 1, x: 0, y: b.d + E * 0.04, w: b.w, h: lw, c: env.c }); d += E * 0.12; }
        else if (k === 'vec' || k === 'overrightarrow') { const x1 = Math.max(b.w, E * 0.45), yy = y - E * 0.06; it.push({ k: 2, pts: [[E * 0.02, yy], [x1, yy]], lw, c: env.c }, { k: 2, pts: [[x1 - E * 0.14, yy - E * 0.09], [x1, yy], [x1 - E * 0.14, yy + E * 0.09]], lw, c: env.c }); a += E * 0.26; }
        else if (k === 'hat' || k === 'widehat') { const cx = b.w / 2; it.push({ k: 2, pts: [[cx - E * 0.16, y], [cx, y - E * 0.13], [cx + E * 0.16, y]], lw, c: env.c }); a += E * 0.22; }
        else { const ch = k === 'tilde' ? '~' : k === 'ddot' ? '¨' : '˙', f = E + 'px ' + MATHF, w = measure(f, ch); it.push({ k: 0, ch, x: (b.w - w) / 2, y: -(b.a - E * 0.5), f, w, sz: E, c: env.c }); a += E * 0.2; }
        return { w: Math.max(b.w, E * 0.3), a, d, it };
      }
      case 'mat': {
        const s2 = Math.max(E * 0.95, env.min), cells = n.rows.map(r => r.map(c => layTex(c, s2, env)));
        const nc = Math.max.apply(0, cells.map(r => r.length).concat([1])), cw = new Array(nc).fill(0);
        cells.forEach(r => r.forEach((c, j) => { cw[j] = Math.max(cw[j], c.w); }));
        const ra = cells.map(r => Math.max.apply(0, r.map(c => c.a).concat([s2 * 0.72]))), rd = cells.map(r => Math.max.apply(0, r.map(c => c.d).concat([s2 * 0.22])));
        const rg = E * 0.34, cg = E * 0.75, H = ra.reduce((s, v, i) => s + v + rd[i], 0) + rg * (cells.length - 1);
        const dw = n.delim ? E * 0.34 : 0, axis = E * 0.27; let y = -axis - H / 2;
        cells.forEach((r, i) => { let x = dw + (n.delim ? E * 0.12 : 0); y += ra[i]; r.forEach((c, j) => { place(c, x + (n.left ? 0 : (cw[j] - c.w) / 2), y); x += cw[j] + cg; }); y += rd[i] + rg; });
        const W = cw.reduce((s, v) => s + v, 0) + cg * (nc - 1) + (n.delim ? E * 0.24 : 0);
        const pad = E * 0.1, top = -axis - H / 2 - pad;
        if (n.delim) { bracket(it, n.delim, 0, top, dw, H + pad * 2, E, env.c); if (!n.open) bracket(it, { '(': ')', '[': ']', '|': '|', '{': '}' }[n.delim], dw + W, top, dw, H + pad * 2, E, env.c); }
        return { w: W + dw * (n.open ? 1 : 2), a: axis + H / 2 + pad, d: H / 2 - axis + pad, it };
      }
    }
    return { w: 0, a: 0, d: 0, it };
  }
  /* 高的括號：用折線畫，才不會把字拉到變形 */
  function bracket(it, ch, x, top, w, h, E, c) {
    const lw = Math.max(1.2, E * 0.06), l = x + w * 0.25, r = x + w * 0.75, pts = [];
    if (ch === '[') pts.push([r, top], [l, top], [l, top + h], [r, top + h]);
    else if (ch === ']') pts.push([l, top], [r, top], [r, top + h], [l, top + h]);
    else if (ch === '|') pts.push([x + w / 2, top], [x + w / 2, top + h]);
    else if (ch === '(' || ch === ')') { const s = ch === '(' ? 1 : -1, x0 = ch === '(' ? r : l; for (let i = 0; i <= 12; i++) { const t = i / 12, u = 4 * t * (1 - t); pts.push([x0 - s * u * w * 0.5, top + h * t]); } }
    else if (ch === '{' || ch === '}') { const s = ch === '{' ? 1 : -1, x0 = ch === '{' ? r : l, m = x0 - s * w * 0.3, tip = x0 - s * w * 0.62, q = h * 0.06; pts.push([x0, top], [m, top + q], [m, top + h / 2 - q], [tip, top + h / 2], [m, top + h / 2 + q], [m, top + h - q], [x0, top + h]); }
    if (pts.length) it.push({ k: 2, pts, lw, c });
  }

  /* MathJax 接口（選用）：K.text.mathjax = tex => <svg>。只有內建排版看不懂時才會用到 */
  function mjBox(tex, sz) {
    try {
      const out = K.text.mathjax(tex), svg = out && (out.tagName === 'svg' ? out : out.querySelector('svg')); if (!svg || svg.querySelector('[data-mjx-error]')) return null;
      const vb = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number), k = sz / 1000 * 1.05, it = [];
      const host = K._measureSvg(); host.appendChild(svg);
      svg.querySelectorAll('path,rect').forEach(e => {
        let m = new DOMMatrix();
        for (let p = e; p && p !== svg; p = p.parentNode) {
          const tl = p.transform && p.transform.baseVal, c = tl && tl.numberOfItems ? tl.consolidate().matrix : null; if (c) m = new DOMMatrix([c.a, c.b, c.c, c.d, c.e, c.f]).multiply(m);
          if (p.tagName === 'svg') { /* MathJax 的可伸縮符號放在內層 svg：補上它的 x／y 與 viewBox 換算 */
            const vb2 = (p.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), x = parseFloat(p.getAttribute('x')) || 0, y = parseFloat(p.getAttribute('y')) || 0, w = parseFloat(p.getAttribute('width')), h = parseFloat(p.getAttribute('height'));
            if (vb2.length === 4 && w && h && vb2[2] && vb2[3]) m = new DOMMatrix([w / vb2[2], 0, 0, h / vb2[3], x - vb2[0] * w / vb2[2], y - vb2[1] * h / vb2[3]]).multiply(m); else m = new DOMMatrix([1, 0, 0, 1, x, y]).multiply(m);
          }
        }
        m = new DOMMatrix([k, 0, 0, k, 0, 0]).multiply(m);
        const src = e.tagName === 'path' ? new Path2D(e.getAttribute('d')) : (() => { const r = new Path2D(); r.rect(+e.getAttribute('x') || 0, +e.getAttribute('y') || 0, +e.getAttribute('width'), +e.getAttribute('height')); return r; })();
        const p2 = new Path2D(); p2.addPath(src, m); let len = sz * 4; try { if (e.getTotalLength) len = e.getTotalLength() * k; } catch (_) { }
        it.push({ k: 3, p2d: p2, len, x: 0, y: 0 });
      });
      svg.remove();
      return { w: vb[2] * k, a: -vb[1] * k, d: (vb[3] + vb[1]) * k, it };
    } catch (e) { return null; }
  }
  const texCache = new Map();
  function mathBox(tex, sz, font) {
    const key = sz + '|' + font + '|' + tex; let b = texCache.get(key);
    if (!b) {
      const p = parseTex(tex);
      b = (p.unknown && K.text.mathjax && mjBox(tex, sz)) || layTex(p.tree, sz, { font, min: Math.max(9, sz * 0.5) });
      if (texCache.size > 800) texCache.clear(); texCache.set(key, b);
    }
    /* 複製一份（之後會被平移） */
    return { w: b.w, a: b.a, d: b.d, it: b.it.map(q => Object.assign({}, q, q.pts ? { pts: q.pts.map(p => [p[0], p[1]]) } : null)) };
  }

  /* ================= 混排與換行 ================= */
  /* 把字串切成 token：math／word／space／newline；**…** 之間是強調 */
  function tokenize(str) {
    const out = []; let em = false;
    String(str == null ? '' : str).split(/(\$[^$]+\$|\*\*|\n)/).forEach(seg => {
      if (!seg) return;
      if (seg === '**') { em = !em; return; }
      if (seg === '\n') { out.push({ t: 'nl' }); return; }
      if (seg.length > 2 && seg[0] === '$' && seg[seg.length - 1] === '$') { out.push({ t: 'math', s: seg.slice(1, -1), em }); return; }
      let w = '';
      const flush = () => { if (w) { out.push({ t: 'word', s: w, em }); w = ''; } };
      for (const ch of Array.from(seg)) {
        if (ch === ' ' || ch === '\t') { flush(); out.push({ t: 'sp' }); }
        else if (isCJK(ch)) { flush(); out.push({ t: 'word', s: ch, em, cjk: true }); }
        else w += ch;
      }
      flush();
    });
    return out;
  }
  /* 沒寫 $ 但明顯是 TeX（\frac、x^2、a_1）的字串，自動當數學式 */
  function autoMath(str) {
    const s = String(str == null ? '' : str);
    if (s.includes('$')) return s.replace(/\$\$/g, '$');
    if (/\\[a-zA-Z]+|[_^]\{|[A-Za-z0-9)]\^[0-9A-Za-z(-]|[A-Za-z]_[0-9A-Za-z]/.test(s)) return s.replace(/[^⺀-￿，。：；、（）！？\n]+/g, m => (/\\[a-zA-Z]+|[_^]/.test(m) ? m.replace(/^(\s*)([\s\S]*?)(\s*)$/, '$1$$$2$$$3') : m));
    return s;
  }

  /* layout(str, {size, font, weight, maxW, align, lineH, math})
     回傳 box：{w, h, asc, lines, items, n, runs}；items 的座標以 box 左上角為原點 */
  const boxCache = new Map();
  function layout(str, o) {
    o = o || {};
    const size = o.size || 20, family = o.font || 'sans-serif', weight = o.weight || 400, maxW = o.maxW || Infinity, align = o.align || 'left', lineH = o.lineH || 1.36;
    const key = [str, size, family, weight, maxW, align, lineH, o.math ? 1 : 0].join('\u0001');
    let box = boxCache.get(key); if (box) return box;
    const font = weight + ' ' + size + 'px ' + family, bold = '700 ' + size + 'px ' + family;
    const src = o.math ? '$' + String(str).replace(/\$/g, '') + '$' : autoMath(str);
    const toks = tokenize(src), frags = [];
    for (const tk of toks) {
      if (tk.t === 'nl') { frags.push({ nl: true, w: 0 }); continue; }
      if (tk.t === 'sp') { frags.push({ sp: true, w: measure(font, ' ') }); continue; }
      if (tk.t === 'math') { const b = mathBox(tk.s, size * 1.04, family); if (tk.em) b.it.forEach(q => { if (!q.c) q.c = 'accent'; }); frags.push({ w: b.w + size * 0.12, a: b.a, d: b.d, it: b.it, dx: size * 0.06, math: true }); continue; }
      const f = tk.em ? bold : font, it = []; let x = 0;
      for (const ch of Array.from(tk.s)) { const w = measure(f, ch); it.push({ k: 0, ch, x, y: 0, f, w, sz: size, c: tk.em ? 'accent' : null, r: 1 }); x += w; }
      /* 用整個字串量寬（含字距調整），再把字平均修正回去 */
      const W = measure(f, tk.s); if (it.length > 1 && Math.abs(W - x) > 0.01) { const k = W / x; it.forEach(q => { q.x *= k; }); }
      frags.push({ w: W, a: size * 0.8, d: size * 0.22, it, dx: 0, str: tk.s, f, c: tk.em ? 'accent' : null, glue: NOHEAD.test(tk.s[0]) });
    }
    /* 斷行 */
    const lines = []; let cur = { fr: [], w: 0 };
    const push = () => { while (cur.fr.length && cur.fr[cur.fr.length - 1].sp) { cur.w -= cur.fr.pop().w; } lines.push(cur); cur = { fr: [], w: 0 }; };
    frags.forEach((fr, i) => {
      if (fr.nl) { push(); return; }
      if (fr.sp && !cur.fr.length) return;
      if (!fr.sp && cur.fr.length && cur.w + fr.w > maxW && !fr.glue) push();
      cur.fr.push(fr); cur.w += fr.w;
    });
    if (cur.fr.length || !lines.length) push();
    /* 組裝 */
    const items = [], runs = []; let y = 0, W = 0;
    lines.forEach(ln => { W = Math.max(W, ln.w); });
    if (maxW !== Infinity && align !== 'left') W = Math.max(W, 0);
    const out = { lines: [] }; let asc0 = size * 0.8;
    lines.forEach((ln, li) => {
      let a = size * 0.8, d = size * 0.22;
      ln.fr.forEach(fr => { if (!fr.sp) { a = Math.max(a, fr.a); d = Math.max(d, fr.d); } });
      const lh = Math.max(size * lineH, a + d + size * 0.14), base = y + (lh - (a + d)) / 2 + a;
      if (li === 0) asc0 = base;
      let x = align === 'center' ? (W - ln.w) / 2 : align === 'right' ? W - ln.w : 0;
      ln.fr.forEach(fr => {
        if (!fr.sp) {
          fr.it.forEach(q => { q.x += x + fr.dx; q.y += base; if (q.pts) q.pts = q.pts.map(p => [p[0] + x + fr.dx, p[1] + base]); items.push(q); });
          if (fr.str) runs.push({ s: fr.str, x, y: base, f: fr.f, c: fr.c });
        }
        x += fr.w;
      });
      out.lines.push({ y: base, w: ln.w });
      y += lh;
    });
    items.forEach((q, i) => { q.i = i; });
    box = { w: W, h: y, asc: asc0, lines: out.lines, items, runs, n: items.length, size };
    if (boxCache.size > 1500) boxCache.clear(); boxCache.set(key, box);
    return box;
  }

  /* draw(ctx, box, x, y, p, {color, col, mode})
     p=0..1 書寫進度；mode 'stroke'（描邊→填色）或 'fade'（逐字淡入）；col(name)→顏色 */
  function draw(ctx, box, x, y, p, o) {
    if (p <= 0) return;
    const base = o.color, col = o.col, n = box.n, a0 = ctx.globalAlpha;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (p >= 1) { /* 靜態：能合併的字合成一串畫，繪圖指令最少 */
      let f = null, c = null;
      const setc = cc => { const v = cc ? col(cc) : base; if (v !== c) { c = v; ctx.fillStyle = v; ctx.strokeStyle = v; } };
      for (const r of box.runs) { if (r.f !== f) { f = r.f; ctx.font = f; } setc(r.c); ctx.fillText(r.s, x + r.x, y + r.y); }
      for (const q of box.items) {
        if (q.r) continue; setc(q.c);
        if (q.k === 0) { if (q.f !== f) { f = q.f; ctx.font = f; } if (q.sy) { ctx.save(); ctx.translate(x + q.x, y + q.y + q.cy); ctx.scale(1, q.sy); ctx.fillText(q.ch, 0, q.sz * 0.25); ctx.restore(); } else ctx.fillText(q.ch, x + q.x, y + q.y); }
        else if (q.k === 1) ctx.fillRect(x + q.x, y + q.y, q.w, q.h);
        else if (q.k === 2) { ctx.lineWidth = q.lw; ctx.beginPath(); q.pts.forEach((pt, i) => (i ? ctx.lineTo(x + pt[0], y + pt[1]) : ctx.moveTo(x + pt[0], y + pt[1]))); ctx.stroke(); }
        else if (q.k === 3) { ctx.save(); ctx.translate(x, y + box.asc); ctx.fill(q.p2d); ctx.restore(); }
      }
      return;
    }
    const stroke = o.mode !== 'fade', w = n <= 1 ? 1 : U.clamp(5 / n, 0.1, 0.55);
    let f = null;
    for (const q of box.items) {
      const st = n <= 1 ? 0 : (q.i / (n - 1)) * (1 - w), g = U.win(p, st, st + w); if (g <= 0) continue;
      const c = q.c ? col(q.c) : base; ctx.fillStyle = c; ctx.strokeStyle = c;
      const fa = stroke ? U.win(g, 0.45, 1) : g, sa = stroke ? 1 - U.win(g, 0.62, 1) : 0, sp = U.win(g, 0, 0.7);
      if (q.k === 0) {
        if (q.f !== f) { f = q.f; ctx.font = f; }
        const tall = q.sy; if (tall) { ctx.save(); ctx.translate(x + q.x, y + q.y + q.cy); ctx.scale(1, q.sy); }
        const gx = tall ? 0 : x + q.x, gy = tall ? q.sz * 0.25 : y + q.y;
        if (sa > 0) { const L = q.sz * 6.5; ctx.globalAlpha = a0 * sa; ctx.lineWidth = Math.max(0.8, q.sz / 34); ctx.setLineDash([L * sp, L * 2]); ctx.strokeText(q.ch, gx, gy); ctx.setLineDash([]); }
        if (fa > 0) { ctx.globalAlpha = a0 * fa; ctx.fillText(q.ch, gx, gy); }
        if (tall) ctx.restore();
      } else if (q.k === 1) { ctx.globalAlpha = a0 * g; ctx.fillRect(x + q.x, y + q.y, q.w * (stroke ? U.win(g, 0, 0.8) : 1), q.h); }
      else if (q.k === 2) {
        let L = 0; for (let i = 1; i < q.pts.length; i++) L += Math.hypot(q.pts[i][0] - q.pts[i - 1][0], q.pts[i][1] - q.pts[i - 1][1]);
        ctx.globalAlpha = a0 * (stroke ? 1 : g); ctx.lineWidth = q.lw; if (stroke) ctx.setLineDash([L * g, L * 2]);
        ctx.beginPath(); q.pts.forEach((pt, i) => (i ? ctx.lineTo(x + pt[0], y + pt[1]) : ctx.moveTo(x + pt[0], y + pt[1]))); ctx.stroke(); ctx.setLineDash([]);
      } else if (q.k === 3) {
        ctx.save(); ctx.translate(x, y + box.asc);
        if (sa > 0) { ctx.globalAlpha = a0 * sa; ctx.lineWidth = Math.max(0.8, box.size / 34); ctx.setLineDash([q.len * sp, q.len * 2]); ctx.stroke(q.p2d); ctx.setLineDash([]); }
        if (fa > 0) { ctx.globalAlpha = a0 * fa; ctx.fill(q.p2d); }
        ctx.restore();
      }
    }
    ctx.globalAlpha = a0;
  }

  /* 把文字縮到放得下：先換行，再縮字，最後才截斷（回傳 box 與實際用的字級） */
  function fit(str, o, maxW, maxH, minSize) {
    let size = o.size; minSize = minSize || Math.max(11, size * 0.6);
    for (let i = 0; i < 12; i++) {
      const b = layout(str, Object.assign({}, o, { size, maxW }));
      if ((b.w <= maxW + 0.5 && b.h <= maxH + 0.5) || size <= minSize) return { box: b, size, ok: b.w <= maxW + 0.5 && b.h <= maxH + 0.5 };
      size = Math.max(minSize, size * 0.92);
    }
    return { box: layout(str, Object.assign({}, o, { size, maxW })), size, ok: false };
  }

  K.text = { layout, draw, fit, measure, mathjax: null, _parseTex: parseTex, clearCache() { lastFont = ''; wCache.clear(); boxCache.clear(); texCache.clear(); } };
})(Kinema);
