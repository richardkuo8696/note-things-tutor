/* 手機複習技能的計算核心（12/25 Richard：手機的 skill 大幅度升級）。只有純計算，不碰畫面、不叫 AI，可用 node 直接測：node app/test/skills-core.js
   1. 間隔複習：會了就隔 1、3、7、14、30 天再出現；不會的明天再來，當次也會再考一次。有考試日期時不會排到考後。
   2. 錯題換數字：AI 只給一次「題目樣板」（哪些數字可換、答案怎麼算），之後每次換數字、算答案、對答案都在這裡算，不用再叫 AI。
      樣板要先過三關才收：原本的數字代進去要等於原本的答案、第二條獨立的驗算式要成立、隨機換 20 組都算得出來。 */
(function (root) {
  'use strict';
  const DAY = 864e5, STEPS = [1, 1, 3, 7, 14, 30];
  const day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const addDays = (t, n) => { const d = new Date(day0(t)); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
  const p2 = n => String(n).padStart(2, '0'), ymd = t => { const d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const parseDay = s => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || '')); if (!m) return 0; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 ? d.getTime() : 0; };
  const daysTo = (t, now) => Math.round((day0(t) - day0(now)) / DAY);

  /* ---------- 間隔複習 ---------- */
  /* c：{b 第幾格, due 哪天再出現, n 複習過幾次, x 錯幾次, l 上次}；again＝這張在這次複習裡剛答錯過（現在答對只是補考，不加格） */
  function grade(c, ok, now, o) { o = o || {}; const fresh = !c.n; if (!o.again) c.n = (c.n || 0) + 1; c.l = now;
    if (!ok) { if (!o.again) c.x = (c.x || 0) + 1; c.b = 0; c.due = addDays(now, 1); }
    else if (!o.again) { c.b = Math.min(STEPS.length - 1, fresh ? 2 : (c.b || 0) + 1); c.due = addDays(now, STEPS[c.b]); }
    else c.due = addDays(now, 1);
    if (o.exam && daysTo(o.exam, now) > 0) { const last = addDays(o.exam, -1); if (c.due > last) c.due = Math.max(addDays(now, 1), last); }
    return c; }
  const due = (c, now) => !!c.n && c.due < addDays(now, 1), neu = c => !c.n;
  /* 一次要複習哪些：先到期的（最不熟的在前），再加新的；不同組輪流出，不會一直考同一組 */
  function queue(decks, now, o) { o = o || {}; const lim = o.limit || 20, L = decks.filter(d => !o.subj || d.subj === o.subj).map(d => ({
      a: d.cards.filter(c => due(c, now)).sort((x, y) => (x.b || 0) - (y.b || 0) || x.due - y.due), b: d.cards.filter(neu), d }));
    const out = [], turn = (k, max) => { let n = 0, any = true; while (any && out.length < lim && n < max) { any = false; for (const g of L) if (g[k].length && out.length < lim && n < max) { out.push({ c: g[k].shift(), d: g.d }); n++; any = true; } } };
    turn('a', lim); turn('b', o.fresh == null ? 10 : o.fresh); return out; }
  const count = (decks, now) => { let d = 0, n = 0, t = 0, tm = 0; const t1 = addDays(now, 1); decks.forEach(k => k.cards.forEach(c => { t++; if (due(c, now)) d++; else if (neu(c)) n++; else if (c.due === t1) tm++; })); return { due: d, fresh: n, all: t, tmr: tm }; };
  const known = d => d.cards.length ? d.cards.filter(c => (c.b || 0) >= 3).length / d.cards.length : 0;

  /* ---------- 算式（自己解析，不用 eval：樣板是 AI 給的文字） ---------- */
  const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sind: x => Math.sin(x * Math.PI / 180), cosd: x => Math.cos(x * Math.PI / 180), tand: x => Math.tan(x * Math.PI / 180), sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp, round: Math.round, floor: Math.floor, max: Math.max, min: Math.min, atan2: Math.atan2 };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function calc(src, vars) { const s = String(src).replace(/[０-９．]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[×·∙]/g, '*').replace(/÷/g, '/').replace(/[−–—－]/g, '-').replace(/[＋]/g, '+').replace(/（/g, '(').replace(/）/g, ')').replace(/π/g, ' pi ').replace(/√/g, ' sqrt ').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^');
    if (s.length > 400) throw Error('算式太長'); vars = vars || {};
    const T = []; const re = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_]\w*)|(<=|>=|==|!=|&&|\|\||[-+*/^(),<>!]))/y; let m; re.lastIndex = 0;
    while (re.lastIndex < s.length) { if (/^\s*$/.test(s.slice(re.lastIndex))) break; m = re.exec(s); if (!m) throw Error('看不懂的算式'); T.push(m[1] != null ? { n: +m[1] } : m[2] ? { id: m[2] } : { o: m[3] }); }
    let i = 0, dep = 0; const is = o => T[i] && T[i].o === o, eat = o => is(o) && (i++, true), need = o => { if (!eat(o)) throw Error('少了 ' + o); };
    const or = () => { let a = and(); while (eat('||')) { const b = and(); a = a || b ? 1 : 0; } return a; }, and = () => { let a = cmp(); while (eat('&&')) { const b = cmp(); a = a && b ? 1 : 0; } return a; };
    const cmp = () => { const a = add(); for (const o of ['<=', '>=', '==', '!=', '<', '>']) if (eat(o)) { const b = add(), e = 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); return +(o === '<=' ? a <= b + e : o === '>=' ? a >= b - e : o === '==' ? Math.abs(a - b) <= e : o === '!=' ? Math.abs(a - b) > e : o === '<' ? a < b - e : a > b + e); } return a; };
    const add = () => { let a = mul(); for (;;) { if (eat('+')) a += mul(); else if (eat('-')) a -= mul(); else return a; } };
    const mul = () => { let a = un(); for (;;) { if (eat('*')) a *= un(); else if (eat('/')) a /= un(); else if (T[i] && (T[i].id || is('('))) a *= pow(); /* 2pi、3(4+1) */ else return a; } };
    const un = () => eat('-') ? -un() : eat('+') ? un() : pow(), pow = () => { const a = post(); return eat('^') ? Math.pow(a, un()) : a; };
    const post = () => { let a = atom(); while (is('!')) { i++; if (!(a >= 0 && a <= 170 && Math.abs(a - Math.round(a)) < 1e-9)) throw Error('階乘'); let r = 1; for (let k = 2; k <= Math.round(a); k++) r *= k; a = r; } return a; };
    const atom = () => { if (++dep > 300) throw Error('算式太深'); const t = T[i++]; if (!t) throw Error('算式沒寫完'); if (t.n != null) return t.n; if (t.o === '(') { const a = or(); need(')'); return a; }
      if (t.id) { if (own(vars, t.id)) return +vars[t.id]; if (own(FN, t.id)) { if (is('(')) { i++; const A = [or()]; while (eat(',')) A.push(or()); need(')'); return FN[t.id](...A); } if (t.id === 'sqrt') return Math.sqrt(atom()); throw Error('函數少了括號'); } if (t.id === 'pi') return Math.PI; if (t.id === 'e') return Math.E; throw Error('不認得 ' + t.id); } throw Error('看不懂的算式'); };
    const v = or(); if (i < T.length) throw Error('算式多了東西'); return v; }
  const tryCalc = (s, v) => { try { const x = calc(s, v); return Number.isFinite(x) ? x : null; } catch (e) { return null; } };
  const near = (a, b, r) => a != null && b != null && Math.abs(a - b) <= Math.max((r || .01) * Math.abs(b), Math.abs(b) < 1e-12 ? 1e-9 : 0);
  /* 顯示數字：最多 4 位有效數字，整數不加小數點，很大很小用 ×10ⁿ */
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'; function fmt(x) { if (!Number.isFinite(x)) return ''; if (Math.abs(x) < 1e-12) return '0'; const a = Math.abs(x); if (Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, a) && a < 1e7) return String(Math.round(x)).replace('-', '−');
    if (a >= 1e6 || a < 1e-3) { const [m, e] = x.toExponential(3).split('e'); return String(+m).replace('-', '−') + '×10' + (e < 0 ? '⁻' : '') + [...String(Math.abs(+e))].map(d => SUP[d]).join(''); } return String(+x.toPrecision(4)).replace('-', '−'); }

  /* ---------- 題目樣板 ---------- */
  const SLOT = /\[\[([^\[\]]{1,160})\]\]/g, fill = (s, v) => String(s || '').replace(SLOT, (_, e) => { const x = tryCalc(e, v); return x == null ? '?' : fmt(x); });
  const solve = (t, v) => tryCalc(t.ans, v);
  const okCond = (t, v) => (t.cond || []).every(c => tryCalc(c, v) === 1);
  const resid = (t, v, x) => { const a = tryCalc(t.chk, Object.assign({}, v, { x })), f = tryCalc(t.chk, Object.assign({}, v, { x: x * 1.08 + (Math.abs(x) < 1e-9 ? .1 : 0) })); return a != null && f != null && Math.abs(f) > 0 && Math.abs(a) <= 2e-3 * Math.abs(f); };
  function pick(t, rnd) { const v = {}; for (const k of Object.keys(t.vars)) { const x = t.vars[k], n = Math.floor((x.max - x.min) / x.step + 1e-9); v[k] = +(x.min + x.step * Math.floor(rnd() * (n + 1))).toPrecision(10); } return v; }
  const nice = x => Math.abs(x * 100 - Math.round(x * 100)) < 1e-7 && Math.abs(x) >= .01;
  /* 收 AI 給的樣板：不合格就丟出原因 */
  function template(j) { const bad = m => { throw Error(m); }; if (!j || typeof j !== 'object') bad('沒有樣板');
    const t = { q: String(j.q || '').trim().slice(0, 900), ans: String(j.ans || '').trim(), chk: String(j.chk || '').trim(), unit: String(j.unit || '').trim().slice(0, 24), cond: (Array.isArray(j.cond) ? j.cond : []).map(String).slice(0, 8), steps: (Array.isArray(j.steps) ? j.steps : []).map(s => String(s).trim().slice(0, 300)).filter(Boolean).slice(0, 8), vars: {} };
    const V = j.vars || {}, ks = Object.keys(V).slice(0, 8), v0 = {}; if (!t.q || !t.ans || !ks.length) bad('題目或數字不完整');
    for (const k of ks) { const x = V[k] || {}, o = { v: +x.v, min: +x.min, max: +x.max, step: +x.step || 1 }; if (!/^[A-Za-z_]\w*$/.test(k) || k === 'x' || own(FN, k) || k === 'pi' || k === 'e') bad('變數名稱不能用：' + k); if (![o.v, o.min, o.max, o.step].every(Number.isFinite) || !(o.max > o.min) || !(o.step > 0) || (o.max - o.min) / o.step > 1e5) bad('範圍不對：' + k); t.vars[k] = o; v0[k] = o.v; if (!new RegExp('\\[\\[\\s*' + k + '\\s*\\]\\]').test(t.q)) bad('題目裡沒有 ' + k); }
    const orig = +j.orig, a0 = solve(t, v0); if (!Number.isFinite(orig)) bad('沒有原本的答案'); if (a0 == null || !near(a0, orig, .012)) bad('代回原本的數字，答案對不上（' + fmt(a0 == null ? NaN : a0) + ' ≠ ' + fmt(orig) + '）');
    if (!okCond(t, v0)) bad('原本的數字不符合自己的條件');
    const flat = s => s.replace(/[\s()]/g, ''); if (!/\bx\b/.test(t.chk) || [`x-${flat(t.ans)}`, `${flat(t.ans)}-x`].includes(flat(t.chk))) bad('驗算式只是把答案再抄一次'); if (!resid(t, v0, a0)) bad('驗算式不成立');
    if (/\?/.test(fill(t.q.replace(/\?/g, ''), v0)) || t.steps.some(s => /\?/.test(fill(s.replace(/\?/g, ''), v0)))) bad('題目或步驟裡有算不出來的數字');
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let ok = 0; for (let i = 0; i < 400 && ok < 20; i++) { const v = pick(t, rnd); if (!okCond(t, v)) continue; const x = solve(t, v); if (x == null || !resid(t, v, x)) bad('換了數字就算不對'); ok++; } if (ok < 20) bad('條件太嚴，換不出新數字');
    t.v0 = v0; t.a0 = a0; return t; }
  /* 換一組數字：不跟原題、上一次一樣；答案盡量好算 */
  function make(t, rnd, last) { rnd = rnd || Math.random; let best = null; const same = v => [t.v0, last].some(o => o && Object.keys(v).every(k => near(v[k], o[k], 1e-6)));
    for (let i = 0; i < 160; i++) { const v = pick(t, rnd); if (same(v) || !okCond(t, v)) continue; const x = solve(t, v); if (x == null || !resid(t, v, x)) continue; const r = { v, x }; if (nice(x)) { best = r; break; } if (!best) best = r; }
    if (!best) return null; return { v: best.v, x: best.x, q: fill(t.q, best.v), steps: t.steps.map(s => fill(s, best.v)), unit: t.unit }; }
  /* 對答案：ok／no／''（看不懂，不能算他錯）。差 1% 以內都算對；沒約分的分數、根號、π、科學記號都可以 */
  function judge(input, x, unit) { let s = String(input || '').trim(); if (!s) return ''; if (unit) s = s.split(unit).join(' '); s = s.replace(/^[^=]*=/, '').replace(/×\s*10\s*\^?\s*([-−+]?[\d⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)/g, (_, e) => '*10^(' + e.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => SUP.indexOf(c)).replace(/[⁻−]/g, '-') + ')').replace(/,(?=\d{3}(\D|$))/g, ''); const v = tryCalc(s); if (v == null) return ''; if (Math.abs(x) < 1e4 && Number.isInteger(+x.toPrecision(10)) && Number.isInteger(v)) return v === +x.toPrecision(10) ? 'ok' : 'no';   /* 答案是整數就要剛好（120 種排法不是 121 種） */
    return near(v, x, .01) ? 'ok' : 'no'; }

  const API = { DAY, STEPS, day0, addDays, ymd, parseDay, daysTo, grade, due, neu, queue, count, known, calc, tryCalc, fmt, fill, template, make, judge };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.__ntSkC = API;
})(typeof window !== 'undefined' ? window : globalThis);
