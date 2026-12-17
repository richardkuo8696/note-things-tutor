/* 通用數學式解析器：模型（或人）寫的式子，不管寫成程式風格、數學風格還是 LaTeX，都翻成安全的函式。
   接受：Math.sin(x)、sin x、\sin{x}、2x、3(x+1)、x²、x^2、x**2、|x|、π、pi、e、ln、log10、√x、\sqrt{x}、\frac{a}{b}、
         ×、·、÷、−、\cdot、\left( \right)、[a, b, c]（向量，曲線用）、sinc、sec/csc/cot、sgn…
   只會產生白名單裡的名字，所以不會執行任意程式。解析失敗時丟出看得懂的錯誤（會回傳給模型讓它修）。 */
const FN = {
  sin: 'Math.sin', cos: 'Math.cos', tan: 'Math.tan', asin: 'Math.asin', acos: 'Math.acos', atan: 'Math.atan', atan2: 'Math.atan2',
  arcsin: 'Math.asin', arccos: 'Math.acos', arctan: 'Math.atan', sinh: 'Math.sinh', cosh: 'Math.cosh', tanh: 'Math.tanh',
  asinh: 'Math.asinh', acosh: 'Math.acosh', atanh: 'Math.atanh', sqrt: 'Math.sqrt', cbrt: 'Math.cbrt', abs: 'Math.abs', exp: 'Math.exp',
  log: 'Math.log', ln: 'Math.log', log10: 'Math.log10', log2: 'Math.log2', lg: 'Math.log10', pow: 'Math.pow', min: 'Math.min', max: 'Math.max',
  floor: 'Math.floor', ceil: 'Math.ceil', round: 'Math.round', sign: 'Math.sign', sgn: 'Math.sign', hypot: 'Math.hypot', trunc: 'Math.trunc',
  sec: '_F.sec', csc: '_F.csc', cot: '_F.cot', sinc: '_F.sinc', step: '_F.step', heaviside: '_F.step', clamp: '_F.clamp', mod: '_F.mod',
  fract: '_F.fract', lerp: '_F.lerp', sigmoid: '_F.sigmoid', gauss: '_F.gauss', rect: '_F.rect', tri: '_F.tri', sq: '_F.sq',
};
const CONST = { pi: 'Math.PI', π: 'Math.PI', PI: 'Math.PI', tau: '(2*Math.PI)', τ: '(2*Math.PI)', E: 'Math.E', inf: 'Infinity', infty: 'Infinity', '∞': 'Infinity' };
export const _F = {
  sec: (x) => 1 / Math.cos(x), csc: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x), sinc: (x) => (x === 0 ? 1 : Math.sin(x) / x),
  step: (x) => (x >= 0 ? 1 : 0), clamp: (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mod: (a, b) => ((a % b) + b) % b, fract: (x) => x - Math.floor(x),
  lerp: (a, b, t) => a + (b - a) * t, sigmoid: (x) => 1 / (1 + Math.exp(-x)), gauss: (x, s = 1) => Math.exp(-x * x / (2 * s * s)),
  rect: (x) => (Math.abs(x) <= 0.5 ? 1 : 0), tri: (x) => Math.max(0, 1 - Math.abs(x)), sq: (x) => Math.sign(Math.sin(x)) || 1,
};
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };

/* LaTeX 與符號先換成一般寫法 */
function pre(src) {
  let s = String(src == null ? '0' : src).trim();
  s = s.replace(/^\s*[a-zA-Z]\s*\(\s*[a-zA-Z,\s]*\)\s*=/, '').replace(/^\s*y\s*=/, '');           // 「f(x) = …」「y = …」
  s = s.replace(/\\left|\\right|\\,|\\;|\\!|\\quad/g, '').replace(/\\cdot|\\times/g, '*').replace(/\\div/g, '/');
  for (let k = 0; k < 4; k++) s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))').replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)');
  s = s.replace(/\\(pi|tau|infty|alpha|beta|theta|omega|phi|lambda|mu|sigma)\b/g, '$1').replace(/\\([a-z]+)/g, '$1');
  s = s.replace(/[{]/g, '(').replace(/[}]/g, ')').replace(/Math\./g, '');
  s = s.replace(/[×·∙⋅]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√/g, 'sqrt ');
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => '^(' + [...m].map(c => SUP[c]).join('') + ')');
  return s;
}

function lex(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) { const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i)); if (!m) throw new Error('看不懂的數字：' + s.slice(i, i + 6)); out.push({ t: 'num', v: m[0] }); i += m[0].length; continue; }
    if (/[A-Za-zα-ωΑ-Ωπτ∞_]/.test(c)) { const m = /^[A-Za-zα-ωΑ-Ωπτ∞_][A-Za-z0-9_]*/.exec(s.slice(i)); out.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
    if (s.startsWith('**', i)) { out.push({ t: 'op', v: '^' }); i += 2; continue; }
    /* 比較、且／或、條件（c<3?1:0）：each 裡依條件換顏色、大小 */
    { const m = /^(<=|>=|==|!=|&&|\|\||≤|≥|≠|<|>)/.exec(s.slice(i)); if (m) { const v = { '≤': '<=', '≥': '>=', '≠': '!=', '==': '===', '!=': '!==' }[m[0]] || m[0]; out.push({ t: v === '&&' || v === '||' ? 'log' : 'cmp', v }); i += m[0].length; continue; } }
    if (c === '?' || c === ':') { out.push({ t: c }); i++; continue; }
    if (c === "'" || c === '"') { const j = s.indexOf(c, i + 1); if (j < 0) throw new Error('字串少了結尾的引號'); const v = s.slice(i + 1, j); if (!/^[#\w\s.,%()-]*$/.test(v)) throw new Error('字串裡只能放顏色或名字：' + v); out.push({ t: 'str', v }); i = j + 1; continue; }
    if ('+-*/^(),[]|!%'.includes(c)) { out.push({ t: c === '(' || c === ')' || c === '[' || c === ']' || c === ',' || c === '|' ? c : 'op', v: c }); i++; continue; }
    throw new Error('式子裡有看不懂的符號「' + c + '」');
  }
  return out;
}

/* 把一串字母拆成已知的名字：xy → x*y、sinx → sin x、2pix → 2*pi*x */
function splitId(v, args) {
  if (args.includes(v) || has(FN, v) || has(CONST, v) || v === 'e') return [v];
  const known = [...args, ...Object.keys(FN), ...Object.keys(CONST), 'e'].sort((a, b) => b.length - a.length);
  const parts = []; let r = v;
  while (r.length) { const k = known.find(n => r.startsWith(n)); if (!k) return null; parts.push(k); r = r.slice(k.length); }
  return parts;
}

export function compileExpr(src, args = ['x']) {
  const toks0 = lex(pre(src)), toks = [];
  for (const t of toks0) { if (t.t !== 'id') { toks.push(t); continue; } const p = splitId(t.v, args); if (!p) throw new Error('式子裡不認得「' + t.v + '」（可用的變數：' + args.join('、') + '）'); p.forEach(v => toks.push({ t: 'id', v })); }
  let i = 0; const peek = () => toks[i], next = () => toks[i++];
  const startsAtom = (t) => t && (t.t === 'num' || t.t === 'id' || t.t === '(' || t.t === '[' || (t.t === '|' && !absDepth));
  let absDepth = 0;
  const expect = (k) => { const t = next(); if (!t || t.t !== k) throw new Error('式子少了「' + k + '」'); };
  function full() { const c = orx(); if (peek() && peek().t === '?') { next(); const a = full(); expect(':'); const b = full(); return `(${c}?${a}:${b})`; } return c; }
  function orx() { let a = andx(); while (peek() && peek().t === 'log' && peek().v === '||') { next(); a = `(${a}||${andx()})`; } return a; }
  function andx() { let a = cmp(); while (peek() && peek().t === 'log' && peek().v === '&&') { next(); a = `(${a}&&${cmp()})`; } return a; }
  function cmp() { let a = expr(); while (peek() && peek().t === 'cmp') { const o = next().v; a = `(${a}${o}${expr()})`; } return a; }
  function expr() { let a = term(); while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) { const o = next().v; a = `(${a}${o}${term()})`; } return a; }
  function term() { let a = unary();
    for (;;) { const t = peek(); if (t && t.t === 'op' && (t.v === '*' || t.v === '/' || t.v === '%')) { next(); const b = unary(); a = t.v === '%' ? `_F.mod(${a},${b})` : `(${a}${t.v}${b})`; }
      else if (startsAtom(t)) a = `(${a}*${unary()})`;               // 隱藏的乘號：2x、3(x+1)、x sin x
      else return a; } }
  function unary() { const t = peek(); if (t && t.t === 'op' && (t.v === '-' || t.v === '+')) { next(); const a = unary(); return t.v === '-' ? `(-${a})` : a; } return power(); }
  function power() { let a = postfix(); const t = peek(); if (t && t.t === 'op' && t.v === '^') { next(); const b = unary(); a = `Math.pow(${a},${b})`; } return a; }
  function postfix() { let a = atom(); while (peek() && peek().t === 'op' && peek().v === '!') { next(); a = `_F.fact(${a})`; } return a; }
  function callArgs() { expect('('); const xs = []; if (peek() && peek().t === ')') { next(); return xs; } xs.push(full()); while (peek() && peek().t === ',') { next(); xs.push(full()); } expect(')'); return xs; }
  function atom() {
    const t = next(); if (!t) throw new Error('式子沒寫完');
    if (t.t === 'num') return '(' + t.v + ')';
    if (t.t === 'str') return JSON.stringify(t.v);
    if (t.t === '(') { const a = full(); expect(')'); return a; }
    if (t.t === '[') { const xs = [full()]; while (peek() && peek().t === ',') { next(); xs.push(full()); } expect(']'); return '[' + xs.join(',') + ']'; }
    if (t.t === '|') { absDepth++; const a = expr(); absDepth--; expect('|'); return `Math.abs(${a})`; }
    if (t.t === 'id') {
      const v = t.v;
      if (args.includes(v)) return v;
      if (has(FN, v)) { // sin(x)、sin x、sin^2 x
        let p = null; if (peek() && peek().t === 'op' && peek().v === '^') { next(); p = postfix(); }
        const xs = peek() && peek().t === '(' ? callArgs() : [power()];
        const call = `${FN[v]}(${xs.join(',')})`; return p ? `Math.pow(${call},${p})` : call; }
      if (has(CONST, v)) return CONST[v];
      if (v === 'e') return 'Math.E';
      throw new Error('式子裡不認得「' + v + '」');
    }
    throw new Error('式子在「' + (t.v || t.t) + '」這裡看不懂');
  }
  const code = full(); if (i < toks.length) throw new Error('式子在「' + (toks[i].v || toks[i].t) + '」之後多了東西');
  const F = Object.assign({ fact: (n) => { let r = 1; for (let k = 2; k <= Math.round(n); k++) r *= k; return r; } }, _F);
  const f = new Function('_F', ...args, '"use strict"; return (' + code + ');');
  return (...a) => f(F, ...a);
}

/* 舊介面：只做文字正規化（給還沒換新解析器的地方用） */
export function normExpr(expr) { return pre(expr).replace(/\^/g, '**'); }
