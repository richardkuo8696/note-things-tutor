/* cine2／lesson.js：把模型寫的分鏡整理成「每一格畫面上有什麼」。不碰畫面，方便單獨測試。 */
import { compileExpr } from '../cine/cine-expr.js';
import { fmt } from './kit.js';
/* 算式：角度版三角函數、排列組合、累加先算掉，其餘交給 compileExpr（不用 eval） */
const D = Math.PI / 180, fac = (n) => { let r = 1; for (let i = 2; i <= Math.min(n, 170); i++) r *= i; return r; };
const XF = { sind: x => Math.sin(x * D), cosd: x => Math.cos(x * D), tand: x => Math.tan(x * D), asind: x => Math.asin(x) / D, acosd: x => Math.acos(x) / D, atand: x => Math.atan(x) / D, fact: fac, C: (n, k) => fac(n) / fac(k) / fac(n - k), P: (n, k) => fac(n) / fac(n - k), deg: x => x * D };
export function evalx(src, env = {}) { let s = String(src); const names = Object.keys(env); for (let g = 0; g < 60; g++) { const m = /(^|[^A-Za-z0-9_])(sind|cosd|tand|asind|acosd|atand|fact|deg|sum|prod|C|P)\(/.exec(s); if (!m) break; const a = m.index + m[0].length; let d = 1, k = a, cut = a; const A = []; for (; k < s.length && d; k++) { const c = s[k]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if ((c === ',' && d === 1) || !d) { A.push(s.slice(cut, k)); cut = k + 1; } } if (d) throw new Error('括號沒收'); let v; if (m[2] === 'sum' || m[2] === 'prod') { const q = /^\s*\(?\s*([a-zA-Z])\s*\)?\s*=>\s*([\s\S]+)$/.exec(A.slice(2).join(',')); const lo = evalx(A[0], env), hi = Math.min(evalx(A[1], env), lo + 5000); if (!q) throw new Error('累加寫法'); v = m[2] === 'sum' ? 0 : 1; for (let i = lo; i <= hi; i++) { const x = evalx(q[2], { ...env, [q[1]]: i }); v = m[2] === 'sum' ? v + x : v * x; } } else v = XF[m[2]](...A.map(x => evalx(x, env))); s = s.slice(0, m.index) + m[1] + '(' + v + ')' + s.slice(k); } return compileExpr(s, names)(...names.map(n => env[n])); }
/* 旁白、標籤裡的 {=算式|小數位} 由程式算好代入 */
export function calcText(s, bad) { s = String(s == null ? '' : s); let o = '', i = 0; while (i < s.length) { const j = s.indexOf('{=', i); if (j < 0) { o += s.slice(i); break; } o += s.slice(i, j); let d = 1, k = j + 2; for (; k < s.length && d; k++) { if (s[k] === '{') d++; else if (s[k] === '}') d--; } if (d) break; let b = s.slice(j + 2, k - 1), dg = null; const m = b.match(/\|(\d+)\s*$/); if (m) { dg = +m[1]; b = b.slice(0, m.index); }
    let v = NaN; try { v = evalx(b); } catch (e) {} if (typeof v === 'number' && isFinite(v)) o += dg != null ? v.toFixed(dg) : fmt(v, 4); else { bad && bad(b); o += '算出來的值'; } i = k; } return o; }
const deep = (v, f) => typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map(x => deep(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, f)])) : v;
const isNum = (s) => /^-?\d+(\.\d+)?(e-?\d+)?$/i.test(s);
const TEXT = new Set(['say', 'name', 'label', 'title', 'note', 'cap']);
/* world 裡的算式算成數字（名稱類的欄位保留文字） */
export function worldOf(w, bad) { const one = (o) => { if (typeof o === 'string') o = { kind: o }; if (!o || typeof o !== 'object' || !o.kind) return null; const r = {}; for (const k in o) { const v = deep(o[k], (s) => s.includes('{=') ? calcText(s, bad) : s); r[k] = !TEXT.has(k) && typeof v === 'string' && String(o[k]).includes('{=') && isNum(v) ? +v : v; } return r; }; if (Array.isArray(w)) { const a = w.map(one).filter(Boolean).slice(0, 3); return a.length > 1 ? a : a[0] || null; } return one(w); }
/* 一格是不是寫完整了（串流時最後一格可能還在寫） */
export const usable = (f) => f && typeof f === 'object' && (f.say || f.world || (f.show && Object.keys(f.show).length));
/* 可以放在 3D 旁邊補充的 2D 面板（公式、數值、圖表）；其他的都是「另一個主角的圖」 */
const SIDE = new Set('tex text table derive formula plot stat card bars compare check forces vectors matrix numline gauge pie steps cells triangle motion scatter levels profile phscale chem orbitals periodic spectrum tangent integral dist code quad timeline'.split(' '));
/* 旁白和一段文字有幾組相同的兩字詞：用來判斷旁白在講哪一個 */
export const relate = (say, text) => { const s = new Set(), t = String(text); for (const m of String(say).match(/[\u3400-\u9fff]+/g) || []) for (let i = 0; i < m.length - 1; i++) s.add(m.slice(i, i + 2)); let n = 0; for (const x of s) if (t.includes(x)) n++; return n; };
/* 把一格加進整段。同一格只能有一個主角，而且要是旁白在講的：
   world 寫元件＝換上；"same"＝留著上一格的；null＝收掉；沒寫時，這一格換了別的主角圖就收掉，只補公式才留著。
   3D 和另一張主角圖同時出現，就留跟旁白有關的那個。about(w)＝那個 3D 元件的說明和標籤文字。面板照 show／hide 累積，最多 3 塊，新的優先 */
/* solid＝哪些 kind 有 3D 元件。模型把它寫進 2D 面板（show）時，直接搬到 3D；搬過去的面板 id 記在 moved，之後 hide 那個 id 就收掉 3D */
export function step(prev, f, { can, log = () => {}, solid = () => false, about = () => '' } = {}) {
  const same = f.world === 'same' || f.world === 'keep'; if (same) f = Object.assign({}, f, { world: undefined });
  const bad = (b) => log('算式算不出來：' + b), F = { say: calcText(f.say || '', bad), hl: [].concat(f.hl || []).filter(x => typeof x === 'string'), view: ['front', 'side', 'top', 'back', 'iso'].includes(f.view) ? f.view : null, show: {}, hide: [].concat(f.hide || []).map(String), focus: [].concat(f.focus || []).filter(x => typeof x === 'string') };
  F.world = prev ? prev.world : null; if (f.world !== undefined) { const w = f.world ? worldOf(f.world, bad) : null; if (!w) F.world = null; else { const e = can ? can(w) : null; if (e) { log('3D 元件不能用：' + e); F.failed = e; F.world = null; } else F.world = w; } }
  if (f.show && typeof f.show === 'object' && !Array.isArray(f.show)) for (const [k, p] of Object.entries(f.show)) if (p && typeof p === 'object' && (p.kind || p.src)) F.show[k] = p;
  F.moved = prev && prev.moved && f.world === undefined && !F.hide.includes(prev.moved) && !F.show[prev.moved] ? prev.moved : null; if (prev && prev.moved && !F.moved && f.world === undefined) F.world = null;
  for (const [k, p] of Object.entries(F.show)) { if (!solid(p.kind)) continue; const own = [].concat(f.world || []).some(w => w && w.kind === p.kind); if (own && !F.failed) { delete F.show[k]; continue; } if (f.world || F.moved) continue; const { cap, ...q } = p, w = worldOf(q, bad), e = can ? can(w) : null; if (e) { log('面板「' + p.kind + '」搬不到 3D：' + e); F.failed = e; continue; } F.world = w; F.moved = k; F.failed = null; delete F.show[k]; F.hide.push(k); log('「' + p.kind + '」寫在 2D 面板，已搬到 3D'); }
  const figs = Object.keys(F.show).filter(k => !SIDE.has(F.show[k].kind)), words = (q) => JSON.stringify(q), drop = () => { F.world = null; F.moved = null; F.off = true; };
  if (F.world && figs.length) { if (f.world === undefined && !same && !(F.moved && F.hide.includes(F.moved))) drop(); else { const a = relate(F.say, about(F.world) + words(F.world)), b = relate(F.say, figs.map(k => words(F.show[k]) + about(F.show[k])).join('')); if (b > a) { drop(); log('3D 跟旁白無關，收掉'); } else for (const k of figs) { delete F.show[k]; F.hide.push(k); log('面板「' + k + '」跟 3D 是兩個主角，只留 3D'); } } }
  /* 前面留下來的主角圖：這一格的主角是 3D 就收掉 */
  const old = (prev && prev.figs || []).filter(k => !F.hide.includes(k) && !F.show[k]); if (F.world) for (const k of old) F.hide.push(k); F.figs = (F.world ? [] : old).concat(Object.keys(F.show).filter(k => !SIDE.has(F.show[k].kind)));
  let on = prev ? prev.panels.filter(k => !F.hide.includes(k)) : []; for (const k of Object.keys(F.show)) { on = on.filter(x => x !== k); on.push(k); }
  /* 畫面上什麼都沒有：旁白的重點寫成字卡，不留白畫面 */
  if (!F.world && !on.length) { F.show.note = { kind: 'text', src: [F.say || '…'] }; on.push('note'); }
  if (on.length > 3) { F.hide.push(...on.slice(0, -3)); on = on.slice(-3); }
  F.panels = on; F.mode = F.world ? (on.length ? 'both' : 'world') : 'flat'; return F; }
/* 念一句話大約幾秒（沒有聲音時用） */
export const readSec = (s) => { s = String(s || ''); const zh = (s.match(/[\u3400-\u9fff]/g) || []).length, en = (s.match(/[A-Za-z]+/g) || []).length, nu = (s.match(/\d/g) || []).length, pu = (s.match(/[，。；：！？、]/g) || []).length; return Math.max(3.2, 0.9 + zh / 4.6 + en * 0.42 + nu * 0.24 + pu * 0.2); };
/* 從還在寫的 JSON 裡拿出「已經寫完整」的格子。壞掉的反斜線（LaTeX 少寫一條）和多餘逗號會修好 */
const TEX = /^(frac|forall|flat|tfrac|times|theta|tan|tanh|tau|text\w*|to|top|triangle\w*|therefore|nu|neq|ne|neg|nabla|not|notin|nmid|ni|natural|rho|right\w*|rangle|rceil|rfloor|rVert|rvert|rightleftharpoons|beta|bar|begin|binom|big\w*|because|bmod|boldsymbol|boxed|bot|bullet|breve|backslash)(?![a-z])/;
const fixEsc = (s) => s.replace(/\\(\\|["\/]|u[0-9a-fA-F]{4}|[a-zA-Z]+|.)/g, (m, a) => a === '\\' || a === '"' || a === '/' || /^u[0-9a-f]{4}$/i.test(a) || (/^[ntrbf]/.test(a) && !TEX.test(a)) ? m : '\\' + m).replace(/,\s*([}\]])/g, '$1');
const J = (s) => { const f = fixEsc(s); try { return JSON.parse(f); } catch (e) { try { return JSON.parse(f.replace(/[\u0000-\u001f]/g, ' ')); } catch (x) { return null; } } };
export function scan(text) { const o = { title: '', d3: '', ask: '', frames: [], bad: 0, end: false }; const t = /"title"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(text); if (t) o.title = J(t[1]) || ''; const w = /"d3"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(text); if (w) o.d3 = J(w[1]) || ''; const a = /"frames"\s*:\s*\[/.exec(text); if (!a) return o; let i = a.index + a[0].length, d = 0, q = false, e = false, st = -1; for (; i < text.length; i++) { const c = text[i]; if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{' || c === '[') { if (!d) st = i; d++; } else if (c === '}' || c === ']') { if (!d) { o.end = true; break; } d--; if (!d) { const f = J(text.slice(st, i + 1)); if (f) o.frames.push(f); else o.bad++; } } } if (o.end) { const k = /"ask"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(text.slice(i)); if (k) o.ask = J(k[1]) || ''; } return o; }

/* 這一格為什麼是 2D：元件用不了／模型說不用／模型沒說原因 */
export const why = (f, d3) => { if (!f || f.world) return ''; if (f.off) return '這句旁白在講旁邊的圖，跟前面的 3D 無關，所以收掉 3D'; if (f.failed) return '3D 元件用不了，' + f.failed; const m = /^\s*(?:無|none|no)\s*[：:，,]?\s*([\s\S]*)$/i.exec(d3 || ''); return m ? 'AI 判斷這題不用 3D' + (m[1] ? '，' + m[1] : '') : d3 ? 'AI 選了 ' + d3 + '，但這一格沒有放進 3D' : 'AI 沒有選 3D 元件'; };

/* 第 0 格還沒寫完，但 world 已經寫完整（前面可以有 say）：先拿出來。還沒寫完回 undefined，寫 null 回 null */
export function firstWorld(text) { const m = /"frames"\s*:\s*\[\s*\{\s*(?:"say"\s*:\s*"(?:[^"\\]|\\.)*"\s*,\s*)?"world"\s*:\s*/.exec(text); if (!m) return undefined; const i = m.index + m[0].length; if (/^null/.test(text.slice(i))) return null; if (!/[{[]/.test(text[i] || '')) return undefined; let d = 0, q = false, e = false; for (let k = i; k < text.length; k++) { const c = text[k]; if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && !--d) return J(text.slice(i, k + 1)); } return undefined; }
