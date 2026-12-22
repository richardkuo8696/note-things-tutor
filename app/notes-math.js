/* 筆記 AI 回答的數學式（12/22 Richard：次方要縮小寫在右上，不要露出 ^ 這類符號）
   根因：筆記模式的提示詞叫模型「用 x^2、sqrt(x) 這種一般文字寫，不要用 LaTeX」，只有出題模式才叫它用 LaTeX；
   而對話框的排版程式只認得 $...$，所以 ^ 原樣露出來。
   做法：1. 提示詞改成一律用 $...$（app/build.py）。
         2. 這支在排版前先整理文字：\(…\)、\[…\] 換成 $…$；模型漏掉 $ 的 x^2、sqrt(x)、v_0 也補成數學式（舊對話一起修好）；
            金額 $5 不當數學；還在打字、$ 還沒收尾的那一小段先不顯示，免得閃出原始碼。
         3. 按「複製」時換成看得懂的一般文字（x²、√(2gh)）。
   還沒排好的那一瞬間顯示的是 SB.mtPlain（mixa/mathtext.js）轉的一般文字，不是原始碼。 */
(function () {
  const FN = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh ln log exp lim max min det'.split(' '));
  const GK = new Set('alpha beta gamma delta epsilon theta lambda mu nu xi pi rho sigma tau phi chi psi omega Gamma Delta Theta Lambda Sigma Phi Psi Omega'.split(' '));
  const NOT = new Set('is it in on of or to so we if as at an be by do go he me my no up us am pm vs ok ie eg'.split(' '));   // 兩個字母的英文字，不是變數
  const UNI = { '×': '\\times ', '÷': '\\div ', '·': '\\cdot ', '⋅': '\\cdot ', '±': '\\pm ', '≤': '\\le ', '≥': '\\ge ', '≠': '\\ne ', '≈': '\\approx ', '→': '\\to ', '∞': '\\infty ', '∫': '\\int ', '∑': '\\sum ', 'Σ': '\\sum ', '∂': '\\partial ', '−': '-', '′': "'", '°': '^\\circ ' };
  const CJK = /[\u3000-\u9fff\uff00-\uffef]/;
  const TOK = /\\[A-Za-z]+|[A-Za-z]+|\d+(?:\.\d+)?|\s+|[\s\S]/g;
  const isWord = t => /^[A-Za-z]+$/.test(t);
  const okTok = t => isWord(t) ? (t.length <= 2 && !NOT.has(t.toLowerCase())) || t === 'sqrt' || FN.has(t) || GK.has(t) : /^\d/.test(t) || /^[ \t]+$/.test(t) || /^[+\-*/=^_(){}[\]|!<>',.√∛²³⁰¹⁴⁵⁶⁷⁸⁹ⁿ₀-₉α-ωΑ-Ω×÷·⋅±≤≥≠≈→∞∫∑∂−′°]$/.test(t);
  const TRIG = /[\w)\]}'α-ωΑ-Ω]\s?\^\s?[\w({+\-−α-ω∞]|(?:^|[^A-Za-z])sqrt\s?\(|[√∛]|(?:^|[^A-Za-z_])[A-Za-zα-ωΑ-Ω]_[A-Za-z0-9{(]|(?:^|[^A-Za-z_])(?:[A-Z]{2}|log)_\d|[∫∑]\s?[_^]/;

  /* x^(n+1)/2、sqrt(2gh) → LaTeX */
  function toTex(src) {
    const T = src.match(TOK) || []; let i = 0;
    const sp = () => { while (i < T.length && /^\s+$/.test(T[i])) i++; };
    const group = () => { const o = T[i++], c = { '(': ')', '{': '}', '[': ']' }[o]; const s = seq(c); if (T[i] === c) i++; else s.open = true; return { o, c, s: s.t }; };
    const bare = () => { sp(); if (T[i] === '(' || T[i] === '{') return group().s; let sg = ''; if (/^[+\-−]$/.test(T[i] || '')) { sg = T[i++] === '+' ? '+' : '-'; } return sg + (i < T.length ? word(T[i++]) : ''); };
    const word = t => t === 'sqrt' ? '\\sqrt{' + bare() + '}' : t === '√' ? '\\sqrt{' + bare() + '}' : t === '∛' ? '\\sqrt[3]{' + bare() + '}' : FN.has(t) || GK.has(t) ? '\\' + t + ' ' : UNI[t] || (t === '*' ? '\\cdot ' : t);
    /* 一個項：主體＋上下標；同時記下去掉外層括號的樣子，做分數用 */
    function item() { let t, inn, fn = false, app = false; if (/^[({[]$/.test(T[i])) { const g = group(); t = g.o === '{' ? '{' + g.s + '}' : g.o + g.s + g.c; inn = g.o === '[' ? t : g.s; } else { fn = FN.has(T[i]); app = fn || /^[A-Za-zα-ω]$/.test(T[i]); t = inn = word(T[i++]); }
      while (i < T.length) { const k = i; sp(); if (T[i] === '^' || T[i] === '_') { const op = T[i++]; let a = bare(); if (op === '_' && /^[A-Za-z]+$/.test(a) && /^\d+$/.test(T[i] || '')) a += T[i++]; t += op + '{' + a + '}'; inn = t; } else if (T[i] === "'" || T[i] === '′') { t += "'"; inn = t; i++; } else { i = k; break; } }
      /* sin(x)、f(x) 是一個整體，後面接 / 時不能只拿 (x) 去當分子 */
      if (app && T[i] === '(') { const e = T.indexOf(')', i), arg = T.slice(i + 1, e).join(''); if (e > 0 && (fn || /^[A-Za-z0-9α-ω]{1,3}$/.test(arg))) { const g = group(); t = t.trim() + '(' + g.s + ')'; inn = t; fn = false; } }
      return { t, inn, fn }; }
    function seq(end) { let out = [], last = null, argOf = false; while (i < T.length && T[i] !== end) { const c = T[i];
        if (/^\s+$/.test(c)) { i++; out.push(' '); continue; }
        if (c === '/' && last && !last.fn && !argOf) { i++; sp(); if (i >= T.length || T[i] === end) { out.push('/'); break; } const b = item(); while (out[out.length - 1] === ' ') out.pop();
          /* (…)/2a、q/4πr 的分母是整串 2a；1/2mv^2 的 1/2 是係數，維持 1/2 */
          if (/^\d/.test(b.inn) && !/^[\d.]+$/.test(last.inn)) while (/^[A-Za-zα-ω]{1,2}$/.test(T[i] || '') && !NOT.has(T[i])) b.inn += item().t;
          /* 3x^2/2：分子把緊鄰相乘的項一起收進來；sin x/x 這種函數名不併 */
          let num = last.inn; out.pop(); while (out.length && last.t[0] !== '(' && /^(?:[\w.α-ω]|.*\}$)/.test(out[out.length - 1]) && !/^\\(?:int|sum|cdot|times)/.test(out[out.length - 1])) num = out.pop() + num;
                    const f = '\\frac{' + num + '}{' + b.inn + '}'; out.push(f); last = { t: f, inn: f }; continue; }
        if (/^[+\-−*=<>,.|!×÷·⋅±≤≥≠≈→)\]}]$/.test(c)) { i++; out.push(word(c)); last = null; continue; }
        last = item(); out.push(last.t); argOf = last.fn || (argOf && last.fn !== false); if (!last.fn && out.length > 2 && fnBefore(out)) argOf = true; }
      return { t: out.join('').trim() }; }
    function fnBefore(o) { let k = o.length - 2; while (k >= 0 && o[k] === ' ') k--; return k >= 0 && /^\\(?:sin|cos|tan|cot|sec|csc|arc\w+|\w+h|ln|log|exp)(?:[_^]\{[^}]*\})? *$/.test(o[k]); }   // sin x/x 沒有括號、意思不明：斜線照留
    let s = ''; while (i < T.length) { s += seq(null).t; if (i < T.length) s += T[i++]; }
    return s.replace(/ +([_^])/g, '$1').replace(/ {2,}/g, ' '); }

  const bal = s => { let d = 0; for (const c of s) { if (c === '(') d++; else if (c === ')' && --d < 0) return false; } return d === 0; };
  /* 一段沒有 $ 的字：把其中的數學找出來加上 $ */
  function wrapBare(s) { if (!TRIG.test(s)) return s; const T = s.match(TOK) || []; let out = '', run = [];
    const flush = () => { if (!run.length) return; let r = run.join(''); run = []; if (!TRIG.test(r)) { out += r; return; }
      let a = /^[\s+*/=<>,.)\]}|!·×→]*/.exec(r)[0], b; r = r.slice(a.length); b = /[\s+\-*/=<>,.([{|·×→:]*$/.exec(r)[0]; r = r.slice(0, r.length - b.length);
      while (r[0] === '(' && !bal(r)) { a += '('; r = r.slice(1); } while (/\)$/.test(r) && !bal(r)) { b = ')' + b; r = r.slice(0, -1); }
      if (!r || !TRIG.test(r)) { out += a + r + b; return; }
      /* 逗號隔開的兩個式子分開排，才能換行 */
      out += a + r.split(/(, +)/).map((x, k) => k % 2 || !TRIG.test(x) || !bal(x) ? x : '$' + toTex(x) + '$').join('') + b; };
    for (const t of T) { if (okTok(t)) run.push(t); else { flush(); out += t; } } flush(); return out; }

  const money = t => !/[\\^_=]/.test(t) && (CJK.test(t) || /^\s*[\d.,]+\s+[A-Za-z]{3,}/.test(t));
  function line(L) { const pre = /^\s*(?:[-*•]\s+|\d+[.)、](?!\d)\s*|#{1,4}\s+)?/.exec(L)[0]; const s = L.slice(pre.length);
    return pre + s.split(/(\$\$[^$]+\$\$|\$[^$\n]+\$|`[^`]*`|\*\*|https?:\/\/\S+)/).map((p, i) => { if (!(i % 2)) { const q = wrapBare(p); return q === p ? p : wrapBare(p.replace(/\$/g, '＄')); }
      if (p[0] === '$' && p[1] !== '$' && money(p.slice(1, -1))) return p.replace(/\$/g, '＄'); return p; }).join('').replace(/^(\s*)(?=\d+\.\d)/, '$1\u200b'); }   // 9.8 m/s 開頭的行不要被當成「9.」編號
  function fix(text, busy) { let s = String(text || ''); if (!/[$\\^_√∛∫∑]|sqrt/.test(s)) return s;
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, (m, a) => '\n$$' + a.trim() + '$$\n').replace(/\\\((.+?)\\\)/g, (m, a) => '$' + a.trim() + '$');
    if (busy) { const k = s.lastIndexOf('\n') + 1, t = s.slice(k); s = s.replace(/\\[[(][^\n]*$/, '');
      if ((s.match(/\$\$/g) || []).length % 2) s = s.slice(0, s.lastIndexOf('$$'));
      else if ((t.replace(/\$\$/g, '').match(/\$/g) || []).length % 2 && !/^\$\d[\d.,]*(?:\s|$|[\u3000-\uffef])/.test(s.slice(s.lastIndexOf('$')))) s = s.slice(0, s.lastIndexOf('$')); }
    let disp = false, code = false; return s.split('\n').map(L => { if (/^\s*```/.test(L)) { code = !code; return L; } if (code) return L; const n = (L.match(/\$\$/g) || []).length; if (disp || n % 2) { if (n % 2) disp = !disp; return L; } return line(L); }).join('\n'); }

  const plain = t => { try { return window.SB && SB.mtPlain ? SB.mtPlain('$' + t.replace(/\\sqrt\{([^{}]{2,})\}/g, '√($1)').replace(/(\\[dt]?frac\{[^{}]*\}\{[^{}]*\})(?=\s*[A-Za-z])/g, '$1\\ ') + '$').replace(/^\$|\$$/g, '') : t; } catch (e) { return t; } };
  window.__nqMx = { fix, toTex, plain, copy: t => { try { return fix(t).replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$/g, (m, a, b) => plain(a || b)).replace(/＄/g, '$').replace(/\u200b/g, ''); } catch (e) { return t; } } };
  const hook = () => { const f = window.__hnqFmt; if (!f) return false; if (f.__mx) return true;
    window.__hnqFmt = (el, text) => { let s = text; try { let b = false; try { const st = window.__hnqAsk.get(), l = st.turns[st.turns.length - 1]; b = !!(st.busy && l && l.text === text); } catch (e) {} s = fix(text, b); } catch (e) { console.warn('notes-math', e); } return f(el, s); };
    window.__hnqFmt.__mx = 1; return true; };
  if (!hook()) { const t = setInterval(() => { if (hook()) clearInterval(t); }, 50); setTimeout(() => clearInterval(t), 20000); }
})();
