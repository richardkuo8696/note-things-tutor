/* 公式庫與複習材料（考前小抄、練習題、週摘要、讀書計畫）的數學式（12/22 Richard：「改」）
   根因：這兩處的提示詞叫模型寫 Unicode 純文字，畫的地方也只會畫字：公式庫是 <code> 純文字，複習材料是紙張上的文字方塊（canvas fillText）。
   做法：1. 提示詞改用 $...$（app/build.py）。
         2. 紙張：MathJax 的 SVG 拆成字形路徑，直接畫在 canvas 上，所以畫面、縮圖、匯出 PDF 都是同一份向量數學式；
            量高度（分頁用）和畫圖走同一份排版，不會壓到下一行。沒有數學的行位置跟以前完全一樣。
         3. 公式庫：文字換成數學式；舊的 x²、√(x) 一起轉。
   MathJax 還沒載入時先畫 __nqMx.plain 的一般文字，載入後自動重畫；存縮圖、匯出前會等它載好（ready）。 */
(function () {
  const HAS = /[$\\^_√∛∫∑]|sqrt/;
  const mx = () => window.__nqMx;
  let MJ = null, wait = null, redraw = () => {};
  const load = () => wait || (wait = (async () => { try { MJ = window.__nqMJ ? await window.__nqMJ() : null; } catch (e) { console.warn('notes-math-page', e); } if (MJ) { memo.clear(); redraw(); } })());

  /* ── MathJax SVG → 可以直接畫在 canvas 的清單 ── */
  const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
  const trans = (M, s) => { for (const [, f, a] of String(s || '').matchAll(/(\w+)\(([^)]*)\)/g)) { const v = a.split(/[\s,]+/).filter(Boolean).map(Number);
    M = mul(M, f === 'translate' ? [1, 0, 0, 1, v[0], v[1] || 0] : f === 'scale' ? [v[0], 0, 0, v[1] ?? v[0], 0, 0] : f === 'matrix' ? v : [1, 0, 0, 1, 0, 0]); } return M; };
  const paths = new Map();
  const path = d => { let p = paths.get(d); if (!p) { p = new Path2D(d); if (paths.size > 600) paths.clear(); paths.set(d, p); } return p; };
  const num = (el, k) => parseFloat(el.getAttribute(k)) || 0;
  function walk(el, M, clip, out) { for (const c of el.children) { const t = c.tagName.toLowerCase(); let N = trans(M, c.getAttribute('transform'));
    if (t === 'path') { const d = c.getAttribute('d'); if (d) out.push({ m: N, p: path(d), clip }); }
    else if (t === 'rect') { if (!c.hasAttribute('data-bgcolor')) out.push({ m: N, r: [num(c, 'x'), num(c, 'y'), num(c, 'width'), num(c, 'height')], clip }); }
    else if (t === 'text') out.push({ m: N, t: c.textContent, fs: num(c, 'font-size') || 884, clip });
    else if (t === 'svg') { const vb = (c.getAttribute('viewBox') || '').split(/\s+/).map(Number), w = num(c, 'width'), h = num(c, 'height'); if (vb.length < 4) { walk(c, N, clip, out); continue; }   // 會伸長的括號、根號線
      N = mul(N, [w / vb[2], 0, 0, h / vb[3], num(c, 'x') - vb[0] * w / vb[2], num(c, 'y') - vb[1] * h / vb[3]]); walk(c, N, { m: N, r: vb }, out); }
    else if (t === 'g') walk(c, N, clip, out); } return out; }

  const memo = new Map();
  const BIG = /\\(?:frac|int|iint|oint|sum|prod|lim)(?![a-z])/;   // 紙上的字小，分數、積分一律用大的寫法
  function glyphs(tex) { if (!MJ) return null; let g = memo.get(tex); if (g !== undefined) return g; g = null;
    try { const n = MJ.tex2svg(tex, { display: BIG.test(tex) }), sv = n.querySelector('svg'); if (sv && !n.querySelector('[data-mjx-error]')) { const vb = sv.getAttribute('viewBox').split(/\s+/).map(Number); g = { w: vb[2] / 1000, up: -vb[1] / 1000, dn: (vb[3] + vb[1]) / 1000, a: walk(sv, [1, 0, 0, 1, 0, 0], null, []) }; } } catch (e) {}
    if (memo.size > 1500) memo.clear(); memo.set(tex, g); return g; }

  /* 太長的式子在等號前面斷開 */
  function split(tex) { const out = []; let d = 0, s = 0; if (/\\left|\\begin/.test(tex)) return [tex]; for (let i = 0; i < tex.length; i++) { const c = tex[i]; if (c === '\\') { if (!d && i > s && /^\\(?:Rightarrow|implies|iff|approx)(?![a-z])/.test(tex.slice(i))) { out.push(tex.slice(s, i)); s = i; } i++; } else if (c === '{' || c === '(' || c === '[') d++; else if (c === '}' || c === ')' || c === ']') d--; else if (c === '=' && !d && i > s) { out.push(tex.slice(s, i)); s = i; } } out.push(tex.slice(s)); return out.filter(x => x.trim()); }

  /* 文字方塊排版。回傳跟原本一樣的 {lines, height}；有數學的行多一個 runs */
  function layout(text, W, n, H) {
    if (!HAS.test(text) || !mx()) return null;
    const src = mx().fix(text.replace(/\r/g, '').replace(/\$\$([^$]+)\$\$/g, (m, a) => '$$' + a.replace(/\s*\n\s*/g, ' ') + '$$')); if (!/\$[^$\n]+\$/.test(src)) { if (src === text) return null; }
    else if (!MJ) load();
    const ctx = H.ctx(), lines = []; let y = 0;
    for (const raw of src.split('\n')) { const o = raw.replace(/\u200b/g, ''); if (!o.trim()) { y += n * .6; continue; }
      const h = /^#{1,3}\s+/.exec(o), b = h ? null : /^\s*[-*•]\s+/.exec(o), body = o.slice((h ?? b)?.[0].length ?? 0), z = h ? Math.round(n * 1.25) : n, ind = b ? n * 1.2 : 0, max = W - ind;
      if (h && y > 0) y += n * .5;
      ctx.font = `${h ? 600 : 400} ${z}px ${H.font}`; ctx.textBaseline = 'alphabetic';
      const A = ctx.measureText('x').fontBoundingBoxAscent; ctx.textBaseline = 'top'; const base = A - ctx.measureText('x').fontBoundingBoxAscent; ctx.textBaseline = 'alphabetic';   // 字框頂端到基線
      const k = z * 1.12, rows = []; let row = [], x = 0;
      const nl = () => { const l = row[row.length - 1]; if (l && l.s) l.s = l.s.trimEnd(); rows.push(row); row = []; x = 0; };
      const word = s => { let w = ctx.measureText(s).width; if (x && x + w > max && !/^[，。、；：！？）」』,.;:!?)]+$/.test(s)) { nl(); if (/^\s+$/.test(s)) return; }
        while (w > max && s.length > 1) { let j = s.length - 1; while (j > 1 && ctx.measureText(s.slice(0, j)).width > max) j--; row.push({ s: s.slice(0, j), x }); nl(); s = s.slice(j); w = ctx.measureText(s).width; }
        const l = row[row.length - 1]; if (l && l.s) { l.s += s; x = l.x + ctx.measureText(l.s).width; } else { row.push({ s, x }); x += w; } };
      const math = t => { const g = glyphs(t); if (!g) { for (const w of H.words(mx().plain(t))) word(w); return; }
        if (g.w * k > max) { const q = split(t); if (q.length > 1) { q.forEach(math); return; } }
        const s = Math.min(k, max / g.w), w = g.w * s; if (x && x + w > max) nl(); row.push({ g, k: s, x: x + z * .06 }); x += w + z * .12; };
      body.split(/(\$\$[^$]+\$\$|\$[^$\n]+\$)/).forEach((p, i) => { if (!p) return; if (i % 2) math(p.replace(/^\$+|\$+$/g, '').trim()); else for (const w of H.words(p.replace(/＄/g, '$'))) word(w); });
      if (row.length) nl();
      rows.forEach((r, i) => { let up = 0, dn = 0; for (const c of r) if (c.g) { up = Math.max(up, c.g.up * c.k); dn = Math.max(dn, c.g.dn * c.k); }
        const gap = z * .12; y += Math.max(0, up + gap - base); lines.push({ text: r.map(c => c.s || '').join(''), indent: ind, size: z, bold: !!h, bullet: !!b && i === 0, y, base, runs: r }); y += Math.max(z * 1.55, base + dn + gap + z * .15); }); }
    return { lines, height: y }; }

  function draw(e, L, X, Y, font) { const fnt = e.font; for (const c of L.runs) { if (!c.g) { e.fillText(c.s, X + c.x, Y); continue; }
    e.save(); e.translate(X + c.x, Y + L.base); e.scale(c.k / 1000, c.k / 1000);
    for (const q of c.g.a) { e.save(); if (q.clip) { e.save(); e.transform(...q.clip.m); const p = new Path2D(); p.rect(...q.clip.r); e.restore(); const P = new Path2D(); P.addPath(p, new DOMMatrix(q.clip.m)); e.clip(P); } e.transform(...q.m);
      if (q.p) e.fill(q.p); else if (q.r) e.fillRect(...q.r); else { e.textBaseline = 'alphabetic'; e.font = `400 ${q.fs}px ${font}`; e.fillText(q.t, 0, 0); } e.restore(); }
    e.restore(); e.font = fnt; } }

  const mathy = p => (p?.paper?.template?.blocks || []).some(b => b.kind === 'text' && HAS.test(b.text || ''));
  window.__nqPx = { layout, draw, load, ready: pages => pages.some(mathy) ? load() : null, onReady: f => { redraw = f; } };

  /* ── 公式庫 ── */
  const SUP = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9, '⁺': '+', '⁻': '-', 'ⁿ': 'n', 'ˣ': 'x' };
  const old = t => t.replace(/[⁰¹²³⁴-⁹⁺⁻ⁿˣ]+/g, m => '^(' + [...m].map(c => SUP[c]).join('') + ')').replace(/[₀-₉]+/g, m => '_(' + [...m].map(c => c.charCodeAt(0) - 0x2080).join('') + ')');
  const FNS = /^(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|exp|lim|max|min|det|sqrt|alpha|beta|gamma|delta|epsilon|theta|lambda|omega|sigma|phi|psi|rho|tau)$/;
  /* 整條都是式子的舊公式（沒有 $、沒有中文、沒有英文句子）整條轉 */
  function formula(t) { if (/\$|\\/.test(t) || /[\u3000-\u9fff\uff00-\uffef]/.test(t) || (t.match(/[A-Za-z]{3,}/g) || []).some(w => !FNS.test(w))) return mx().fix(/\\/.test(t) && !/\$|\\[([]/.test(t) ? '$' + t + '$' : old(t)); return '$' + mx().toTex(old(t)).replace(/[½¼¾⅓]/g, c => '\\frac' + { '½': '{1}{2}', '¼': '{1}{4}', '¾': '{3}{4}', '⅓': '{1}{3}' }[c]) + '$'; }
  window.__nqFx = (el, text, whole) => { if (!el || el.__nqT === text) return; el.__nqT = text; let s; try { s = whole ? formula(text) : mx().fix(text); } catch (e) { s = text; }
    el.textContent = ''; const todo = []; s.split(/(\$\$[^$]+\$\$|\$[^$\n]+\$)/).forEach((p, i) => { if (!p) return; if (!(i % 2)) { el.append(p.replace(/＄/g, '$').replace(/\u200b/g, '')); return; }
      const sp = document.createElement('span'), tex = p.replace(/^\$+|\$+$/g, ''); sp.className = 'nqFxM'; sp.textContent = mx().plain(tex); el.append(sp); todo.push([sp, tex]); });
    if (todo.length) load().then(() => { if (!MJ) return; const fs = parseFloat(getComputedStyle(el).fontSize) || 14;
      const svg = t => { const n = MJ.tex2svg(t, { display: whole || BIG.test(t) }); return n.querySelector('[data-mjx-error]') ? null : n.querySelector('svg'); };
      for (const [sp, tex] of todo) { try { let a = [svg(tex)]; if (!a[0]) continue;
        /* 比卡片寬：在等號前換行，不要整條縮到看不清楚 */
        if (el.clientWidth && a[0].viewBox.baseVal.width / 1000 * fs * 1.15 > el.clientWidth) { const q = split(tex).map(svg); if (q.length > 1 && q.every(Boolean)) a = q.flatMap((v, i) => i ? [' ', v] : [v]); }
        sp.setAttribute('aria-label', sp.textContent); sp.replaceChildren(...a); } catch (e) {} } }); };
  window.__nqFx.find = t => { try { return mx().copy(t); } catch (e) { return ''; } };

  /* 模型在 JSON 裡少寫一個反斜線時（\frac 會被讀成換頁符號、\theta 變成 Tab、\sqrt 整份讀不了），解析前補回來。
     \n 開頭的（\nu、\ne）會跟真的換行混淆，只在一段 $...$ 裡面才補 */
  const ESC = /\\\\|\\(u[\da-fA-F]{4}|[A-Za-z]+|[^A-Za-z\\])/g;
  const lost = (w, inM) => { if (/^(?:["\/\n]|u[\da-fA-F]{4}$)/.test(w)) return false; const c = w[0]; if (!/[bfnrt]/.test(c)) return true; if (w.length === 1) return false;
    return c === 'f' || c === 'b' ? /^(?:frac|forall|flat|beta|bar|big|Big|binom|begin|bmod|boldsymbol|bullet|because|bf|bot)/.test(w) : c === 't' ? /^(?:theta|times|text|tau|tan|to|tfrac|tilde|triangle|top|therefore)(?![a-z])/.test(w) : c === 'r' ? /^(?:rho|right|rangle|rightarrow|rm|rvert|rfloor|rceil)(?![a-z])/.test(w) : inM && /^(?:nu|ne|neq|neg|nabla|not|notin|ni)$/.test(w); };
  const mend = (t, inM) => t.replace(ESC, (a, w) => w && lost(w, inM) ? '\\' + a : a);
  mx().json = t => { try { return mend(String(t).replace(/\$[^$\n]{1,400}\$/g, m => mend(m, true)), false); } catch (e) { return t; } };
})();
