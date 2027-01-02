/* MIX A 演出（12/25）
   根因：老師給的只有「這張圖有什麼」，引擎把所有東西一起淡入，兩秒後就整張不動。
         學生看不出哪個先、哪個後、怎麼變過去的，所以覺得「沒有動態感」。
   做法：每一種圖自己知道「關鍵過程」是什麼，畫好以後在元素上標先後和進場方式（data-in／data-fx，見 sb.js stagePlan），
         演完再由一個小主角慢慢示範（data-loop），做一段、休息一段；同一格只有一張圖在示範，其他安靜。
   老師的欄位完全不變。window.__mixAct=false 全部關掉，回到以前的樣子。
   載入順序：所有畫圖的檔案之後、mathtext.js 之前。 */
(function () {
  const G = window.__GEN; if (!G || !window.SB) return;
  const R = SB.R, { el, ACC, marker } = G, on = () => window.__mixAct !== false;
  const q = (n, k) => n.querySelector(`[data-k="${CSS.escape(k)}"]`), qa = (n, k) => [...n.querySelectorAll(`[data-k^="${k}"]`)], at = (e, k) => +e.getAttribute(k) || 0;
  const put = (e, t, fx, fd) => { if (!e) return e; e.setAttribute('data-in', (+t).toFixed(2)); if (fx) e.setAttribute('data-fx', fx); if (fd) e.setAttribute('data-fd', fd); return e; };
  /* 由自己寫的動作管的元素：引擎不要再替它淡入 */
  const own = (n, ...ks) => ks.forEach(k => qa(n, k).forEach(e => e.setAttribute('data-own', 1)));
  const nums = s => (String(s || '').match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number);
  /* 接在 R.kind 後面。原本就有自己動作（lv: 層、裡面有動畫）的圖不碰 */
  const busy = n => !!n.querySelector('[data-k^="lv:"],animate,animateMotion,animateTransform');
  const after = (kinds, fn, force) => kinds.split(' ').forEach(k => { const f = R[k]; if (!f) return; R[k] = async (p, ...more) => { const n = await f(p, ...more); try { if (on() && n && n.querySelectorAll && !n.querySelector('[data-in]') && (force || !busy(n))) fn(n, p || {}); } catch (e) { console.warn('[act]', k, e); } return n; }; });

  /* ---------- 示範層 ---------- */
  const lay = n => el('g', { 'data-late': 1, 'data-loop': 1, 'pointer-events': 'none' }, n);
  const kt = (T, L) => L.map(v => Math.max(0, Math.min(1, v / T)).toFixed(4)).join(';');
  const X = (T, more) => ({ dur: T.toFixed(2) + 's', begin: 'indefinite', repeatCount: 'indefinite', ...more });
  const EZ = '.45 0 .25 1', LN = '0 0 1 1';
  /* 小球沿著一條線走：t0 出發、t1 到，其餘時間看不見 */
  const ride = (g, d, T, t0, t1, c, r) => { const o = el('g', { opacity: 0 }, g); el('circle', { r: (r || 9) + 6, fill: c, 'fill-opacity': .22 }, o); el('circle', { r: r || 9, fill: c, stroke: '#fff', 'stroke-width': 2.5 }, o);
    el('animateMotion', X(T, { path: d, keyPoints: '0;0;1;1', keyTimes: kt(T, [0, t0, t1, T]), calcMode: 'spline', keySplines: [LN, EZ, LN].join(';') }), o); show(o, T, t0 - .15, t1 + .3); return o; };
  const show = (o, T, a, b) => el('animate', X(T, { attributeName: 'opacity', values: '0;0;1;1;0;0', keyTimes: kt(T, [0, a, a + .15, b, b + .3, T]) }), o);
  /* 一圈光暈：到了 */
  const ring = (g, x, y, T, t, c) => { const o = el('circle', { cx: x, cy: y, r: 9, fill: 'none', stroke: c, 'stroke-width': 3, opacity: 0 }, g); el('animate', X(T, { attributeName: 'r', values: '9;9;26;26', keyTimes: kt(T, [0, t, t + .6, T]) }), o); el('animate', X(T, { attributeName: 'opacity', values: '0;0;.9;0;0', keyTimes: kt(T, [0, t, t + .05, t + .6, T]) }), o); };
  /* 外框一格一格走過去 */
  const walk = (n, boxes, c, step, rx) => { if (boxes.length < 2 || boxes.length > 12) return; const g = lay(n), T = boxes.length * step + 5; boxes.forEach((b, i) => { const o = el('rect', { x: b[0], y: b[1], width: b[2], height: b[3], rx: rx || 14, fill: 'none', stroke: c || ACC, 'stroke-width': 4, opacity: 0 }, g); show(o, T, .05 + i * step, (i + 1) * step - .2); }); };

  /* ---------- 數線（gen.js 畫好後叫這裡加示範） ---------- */
  window.__ACT = { numline(sv, L, half) { if (!on()) { sv.querySelectorAll('[data-in]').forEach(e => { e.removeAttribute('data-in'); e.removeAttribute('data-fx'); }); return; } if (!L.length) return; const g = lay(sv), st = half ? 1.35 : 1.1, T = L.length * st + 4.5;
    L.forEach((s, i) => { const t = .2 + i * st; if (s.d) { ride(g, s.d, T, t, t + (s.slow ? 1.9 : .8), s.c, 8); return; }
      /* 兩端的點同時往中間走，在正中間會合，掉到數線上 */ [s.x0, s.x1].forEach(x => { const o = ride(g, `M${x},${s.y} L${s.xm},${s.y}`, T, t, t + .7, s.c, 6); void o; }); ride(g, `M${s.xm},${s.y} L${s.xm},0`, T, t + .8, t + 1.05, s.c, 7); ring(g, s.xm, 0, T, t + 1.05, s.c); }); } };

  /* ---------- 座標圖：曲線一條一條描出來，再有一個點沿著曲線走，虛線落在兩條軸上 ---------- */
  const near = (P, x, y) => P.some(a => Math.hypot(a[0] - x, a[1] - y) < 5);
  const plotAct = (n, p) => { const C = qa(n, 'curve:').filter(e => e.querySelector('path[data-pts]')); if (!C.length) return; const ax = q(n, 'axes'); let t = 0;
    C.forEach(g => { const pth = g.querySelector('path'); if (C.length > 6) return; put(pth, t, pth.getAttribute('stroke-dasharray') ? 'wipe' : 'draw', 1); g.querySelectorAll('text').forEach(x => put(x, t + .85)); t += C.length > 3 ? .6 : .95; });
    if (C.length <= 6) [...n.children].forEach(e => { const k = e.getAttribute && e.getAttribute('data-k'); if (!k || /^(axes|grid|curve:)/.test(k) || e.closest('[data-in]')) return; const riem = /^riem/.test(k); put(e, t, riem ? 'draw' : e.tagName === 'circle' ? 'pop' : /^(shade|area)/.test(k) ? 'wipe' : e.querySelector && e.querySelector('path,line') && !/^pt:/.test(k) ? 'draw' : 'up', /^(shade|area)/.test(k) ? 1 : 0); t += /^(pl|rl):/.test(k) ? .05 : .35; });
    if (!ax || C.length > 3 || arr0(p.paths).length || arr0(p.points).length && C.length < 2 /* 老師已經標了點：再多一顆自己走的點會搶、會看成資料 */) return; const ap = [...ax.querySelectorAll('path')].slice(0, 2).map(e => nums(e.getAttribute('d'))), y0 = ap[0] && ap[0][1], x0 = ap[1] && ap[1][0]; if (!isFinite(x0) || !isFinite(y0)) return;
    const S = C.map(g => { const e = g.querySelector('path[data-pts]'); return { P: JSON.parse(e.dataset.pts), c: e.getAttribute('stroke') }; }).filter(s => s.P.length > 10); if (!S.length) return; const g = lay(n), T = 9, N = 36;
    const go = (P, c, t0, t1, keep) => { const L = []; for (let i = 0; i <= N; i++) L.push(P[Math.round(i * (P.length - 1) / N)]); const K = [0, ...L.map((_, i) => t0 + (t1 - t0) * (i / N < .5 ? 2 * (i / N) ** 2 : 1 - 2 * (1 - i / N) ** 2)), T], V = j => [L[0], ...L, L[N]].map(z => z[j].toFixed(1)).join(';'), kk = kt(T, K), an = (o, a, v) => el('animate', X(T, { attributeName: a, values: v, keyTimes: kk }), o), o = el('g', { opacity: 0 }, g), s = { stroke: c, 'stroke-width': 2, 'stroke-dasharray': '5 5', opacity: .75 };
      const v = el('line', { x1: L[0][0], x2: L[0][0], y1: y0, y2: L[0][1], ...s }, o), h = el('line', { x1: x0, x2: L[0][0], y1: L[0][1], y2: L[0][1], ...s }, o); an(v, 'x1', V(0)); an(v, 'x2', V(0)); an(v, 'y2', V(1)); an(h, 'x2', V(0)); an(h, 'y1', V(1)); an(h, 'y2', V(1));
      const a = el('circle', { r: 5, cy: y0, cx: L[0][0], fill: c }, o), b = el('circle', { r: 5, cx: x0, cy: L[0][1], fill: c }, o), d = el('circle', { r: 9, cx: L[0][0], cy: L[0][1], fill: c, stroke: '#fff', 'stroke-width': 2.5 }, o); an(a, 'cx', V(0)); an(b, 'cy', V(1)); an(d, 'cx', V(0)); an(d, 'cy', V(1)); show(o, T, t0, t1 + (keep || .5)); };
    /* 兩條線的交點有標出來：兩個點各自沿著自己的線走，在交點會合 */
    const pt = [...n.querySelectorAll('circle')].filter(e => !e.closest('[data-loop]')).map(e => [at(e, 'cx'), at(e, 'cy')]).find(([x, y]) => S.length > 1 && S.slice(0, 2).every(s => near(s.P, x, y)));
    if (pt) { S.slice(0, 2).forEach(s => { const i = s.P.reduce((b, a, k) => Math.abs(a[0] - pt[0]) < Math.abs(s.P[b][0] - pt[0]) ? k : b, 0), A = i > s.P.length * .35 ? s.P.slice(0, i + 1) : s.P.slice(i).reverse(); go(A.length > 3 ? A : s.P, s.c, .2, 3, 1); }); ring(g, pt[0], pt[1], T, 3, ACC); }
    else go(S[0].P, S[0].c, .2, 4.2); };
  const arr0 = v => Array.isArray(v) ? v : [];
  after('plot function graph2d', plotAct);

  /* ---------- 推導：上一行的符號飛下來組成下一行；新變出來的（算出的結果）亮一下 ----------
     上課紀錄裡最常用的就是這張（12/24～25 兩堂課 61 格裡 21 次），以前是整行淡入，看不出每個符號從哪裡來 */
  after('derive derivation calc', n => { const r = [...n.querySelectorAll('tr')]; if (r.length < 2) return; const st = r.length > 6 ? .95 : 1.35; r.forEach((e, i) => { if (i) { e.dataset.own = 1; put(e, i * st - .5, 'js:drow', 1.25); } else put(e, 0, 'wipe', .7); }); });
  const leaves = e => { const o = []; if (e) e.querySelectorAll('.katex-html *').forEach(c => { if (!c.children.length && c.textContent.trim() && c.textContent !== '\u200b') o.push(c); }); return o; };
  SB.actFx.drow = (tr, tw, { glide, back }) => { const pv = tr.previousElementSibling, A = pv ? leaves(pv) : [], B = leaves(tr).slice(0, 90), note = tr.querySelector('td.n'), hot = [...tr.children]; tr.style.opacity = ''; const box = e => e.getBoundingClientRect(), pn = tr.closest('.panel .inner') || tr, k = pn.getBoundingClientRect().width / (pn.offsetWidth || 1) || 1;
    /* 上一行自己可能還在半路（講很快、被打斷）：要量它「站好以後」的位置，不然新的一行會從散開的地方出發，字飛得到處都是（1/2） */
    const up9 = []; for (let q = pv; q && q !== pn; q = q.parentElement) up9.push(q); const off = (pv ? [...up9, ...pv.querySelectorAll('*')] : []).filter(e => e.style).map(e => [e, e.style.left, e.style.top, e.style.transform]).filter(q => q[1] || q[2] || q[3]); const own = new Set(A); off.forEach(([e]) => { e.style.transform = ''; if (own.has(e)) e.style.left = e.style.top = ''; /* 外層的 top 是 KaTeX 自己排上下標用的，不可以動 */ });
    const /* 哪個符號從哪裡來：跟換式子用同一套規則（12/30）。以前是找最近、長得一樣的，1 和 x 會從不相干的地方飛來 */ src = new Map(SB.texPair ? SB.texPair(A, B).map(([x, y]) => [y, x]) : []), few = src.size < B.length * .4 /* 只對得到幾個符號：不是從上一行變來的，整行直接進來 */, M = B.map(e => { const x = few ? null : src.get(e); return { e, r: box(e), s: x ? box(x) : null }; });
    /* 起點不可以壓在上一行身上：直的方向從上一行的下緣開始，只橫著對準它原本的位置 */ const low = A.length ? Math.max(...A.map(e => { const b = box(e), h = Math.min(b.height, parseFloat(getComputedStyle(e).fontSize) * k * 1.1); return b.top + b.height / 2 + h * .42; })) : -1e9, high = M.length ? Math.min(...M.map(m => { const h = Math.min(m.r.height, parseFloat(getComputedStyle(m.e).fontSize) * k * 1.1); return m.r.top + m.r.height / 2 - h * .42; })) : 0, lift = -Math.max(0, high - low); /* 前後順序換了的（上一行的答案變成下一行開頭）：從下面繞過去，不從別的字中間穿過 */ const mv9 = M.filter(m => m.s).sort((a, b) => a.r.left - b.r.left) /* 照左右排：分數的上下兩層不算換順序 */, best = mv9.map(() => 1), pr = mv9.map(() => -1), hop = new Set(mv9); let z9 = -1; mv9.forEach((m, i) => { for (let j = 0; j < i; j++) if (mv9[j].s.left <= m.s.left + Math.max(4, m.s.width * .6) && best[j] + 1 > best[i]) { best[i] = best[j] + 1; pr[i] = j; } if (z9 < 0 || best[i] > best[z9]) z9 = i; }); for (; z9 >= 0; z9 = pr[z9]) hop.delete(mv9[z9]); off.forEach(([e, x, y, z]) => { e.style.left = x; e.style.top = y; e.style.transform = z; });
    /* 分數線、根號這些不是字的筆畫：跟著淡入 */ const deco = [...tr.querySelectorAll('.katex-html .frac-line,.katex-html svg,.katex-html .overline-line,.katex-html .underline-line')];
    /* 一行的順序：上一行有的符號先走下來，新變出來的接著補上，最後才是旁邊的說明。以前說明最先出來、算式空等一秒（1/2） */
    const all = [...M.map(m => m.e), ...deco]; all.forEach(e => { e.style.opacity = 0; }); void hot; const going = M.some(m => m.s), w0 = going ? .5 : 0, fresh = M.filter(m => !m.s), gap = Math.min(.03, .35 / Math.max(1, fresh.length));
    M.forEach(m => { const e = m.e; if (m.s) { const dx = (m.s.left - m.r.left) / k, dy = Math.max(m.s.top - m.r.top, lift) / k; tw(0, .85, p => { if (p <= 0) return; e.style.opacity = p >= 1 ? '' : p < .6 ? Math.min(.45, .15 + p) : .45 + .55 * (p - .6) / .4; /* 還在路上是淡的，到位才變深：半路上的式子不完整，不能讓人當成一條式子念 */ e.style.position = p >= 1 ? '' : 'relative'; /* 先往下離開上一行，再橫著走到位：不從上一行的字上面穿過 */ const u = glide(Math.min(1, p * 1.7)), v = glide(Math.max(0, (p - .3) / .7)); e.style.left = p >= 1 ? '' : (dx * (1 - v)).toFixed(1) + 'px'; e.style.top = p >= 1 ? '' : (dy * (1 - u) + (hop.has(m) ? m.r.height / k * .95 * Math.sin(Math.PI * v) : 0)).toFixed(1) + 'px'; }, x => x); } });
    /* 新變出來的：帶著顏色進來，再慢慢退回原色；整行都是新的就直接進來，不變色 */
    fresh.forEach((m, i) => { const e = m.e, c0 = e.style.color, tint = going && !c0; tw(w0 + i * gap, .42, p => { if (p <= 0) return; e.style.opacity = p >= 1 ? '' : glide(p); if (tint && p < 1) e.style.color = ACC; }); if (tint) { const rgb = c => (c.match(/[\d.]+/g) || []).map(Number), hot9 = ACC.match(/\w\w/g).map(x => parseInt(x, 16)), c1 = rgb(getComputedStyle(e.parentNode).color); tw(w0 + 1.15 + i * gap, .6, p => { if (p <= 0) return; e.style.color = p >= 1 ? c0 : `rgb(${hot9.map((v, j) => Math.round(v + (c1[j] - v) * p)).join()})`; }); } });
    deco.forEach(e => tw(w0, .42, p => { if (p > 0) e.style.opacity = p >= 1 ? '' : p; })); if (note) { note.style.opacity = 0; tw(w0 + .45, .45, p => { note.style.opacity = p >= 1 ? '' : p; }); } };
  /* ---------- 幾何圖：先放點，再一條一條連起來，最後才標記 ---------- */
  /* geo（老師自己標點連線的圖）：不排時間表，交給 sb.js 的 penPlan：線畫到哪，箭頭的頭、點、字就跟到哪（以前先把所有的點和字放好，線再一條一條來，看起來各走各的，12/30） */

  /* ---------- 單獨一條式子：像寫字一樣從左寫到右 ---------- */
  after('tex math equation', n => { const L = [...n.querySelectorAll('.texl')]; (L.length ? L : n.classList && n.classList.contains('texl') ? [] : [...n.children].filter(e => e.querySelector('.katex'))).slice(0, 8).forEach((e, i) => put(e, i * .9, 'wipe', .9)); });
  after('matrix', n => { const L = [...n.children].filter(e => e.tagName !== 'STYLE'); L.forEach((e, i) => put(e, i * .6, 'wipe', .9)); });

  /* ---------- 步驟：一步一步進來，再由外框照順序走一遍（老師有指定現在第幾步就停在那裡，不走） ---------- */
  after('steps process procedure flow', (n, p) => { const S = qa(n, 'st:').filter(e => e.tagName === 'g'); if (S.length < 2) return; let t = 0; [...n.children].forEach(e => { const k = e.getAttribute('data-k') || ''; if (/^(defs|style)$/i.test(e.tagName)) return; if (/^st:/.test(k)) { put(e, t, 'up', .6); t += .65; } else if (k) put(e, Math.max(0, t - .3), 'draw', .45); });
    if (p.hl != null) return; const B = S.map(g => { const r = [...g.querySelectorAll('rect')].sort((a, b) => at(b, 'width') * at(b, 'height') - at(a, 'width') * at(a, 'height'))[0]; return r && at(r, 'width') > 60 && at(r, 'height') > 34 ? [at(r, 'x') - 3, at(r, 'y') - 3, at(r, 'width') + 6, at(r, 'height') + 6, +r.getAttribute('rx') || 12] : null; }); if (B.every(Boolean)) walk(n, B, ACC, 1.15, B[0][4] + 3); });

  /* ---------- 對照：兩邊同一列一起出現，一列一列比 ---------- */
  after('compare comparison versus vs', n => { const m = {}; let mx = 0; [...n.querySelectorAll('[data-k]')].forEach(e => { const k = e.dataset.k, r = k.match(/^cmi:(.*):(\d+)$/); if (r) { put(e, .7 + .75 * +r[2], 'up'); mx = Math.max(mx, +r[2]); } else if (/^cm[bt]:/.test(k)) put(e, 0, 'up'); }); void m; });
  /* ---------- 表格：表頭，再一列一列 ---------- */
  after('table', n => { const r = [...n.querySelectorAll('tr')]; if (r.length < 2 || r.length > 14) return; const st = r.length > 7 ? .3 : .5; r.forEach((e, i) => put(e, i * st, 'up', .45)); });
  /* ---------- 名詞卡：名字 → 定義 → 一點一點 → 例子 ---------- */
  after('card definition concept term', n => { if (n.tagName !== 'svg') return; const box = n.querySelector('g') && n.children.length < 4 && n.querySelector('g').children.length > 3 ? n.querySelector('g') : n; let t = 0, was = ''; [...box.children].forEach(e => { const k = e.getAttribute('data-k') || '', c = /^cd(bar|b$|t|e$)/.test(k) ? 'a' : /^cdd/.test(k) ? 'd' : /^cdp\d+/.test(k) ? 'p' : /^cd(eg|g)/.test(k) ? 'g' : e.tagName === 'circle' ? 'o' : ''; if (/^(defs|style)$/i.test(e.tagName)) return; const s = c === 'p' && was === 'o' ? 'o' : c || was; if ((s !== was && was) || c === 'o') t += .6; was = c === 'p' ? 'P' : s; if (c === 'p' && t && was === 'P') { /* 同一點的下一行跟著同一點 */ } put(e, t, 'up'); }); });
  /* ---------- 重點文字：一句一句 ---------- */
  after('text', n => { const L = [...n.children].filter(e => /^(DIV|LI|P)$/i.test(e.tagName)); if (L.length > 1 && L.length < 9) L.forEach((e, i) => put(e, i * .8, 'up', .6)); });
  after('check conditions checklist', n => { const L = qa(n, 'ck:'); let t = 0; L.forEach(g => { const [r, ...m] = [...g.children]; put(r, t, 'up'); m.forEach(e => put(e, e.tagName === 'text' ? t : t + .45, e.tagName === 'text' ? 'up' : e.tagName === 'circle' ? 'pop' : 'wipe', .35)); t += .85; }); ['ckr', 'ckrt'].forEach(k => put(q(n, k), t + .1, 'pop')); });
  after('stat stats', n => qa(n, 'sx:').forEach((e, i) => put(e, i * .7, 'pop')));
  after('code', n => { const r = [...n.querySelectorAll('tr')]; if (r.length > 1 && r.length < 20) { r.forEach((e, i) => put(e, i * .35, 'wipe', .5)); put(n.querySelector('.cdo'), r.length * .35 + .3, 'up'); } });

  /* ---------- 時間軸：照先後一段一段往右長 ---------- */
  after('timeline events', n => { const L = qa(n, 'tl:').filter(e => e.tagName === 'g'); if (L.length < 2) return; L.forEach((e, i) => { const [a, ...m] = [...e.children]; const big = a && a.tagName === 'path'; if (big) { put(a, i * .8, 'wipe', .6); m.forEach(x => put(x, i * .8 + .35)); } else put(e, i * .8, 'up'); }); });
  /* ---------- 樹：一層一層往下長（先長線、再長節點） ---------- */
  after('tree', n => { const dp = k => k.replace(/^t[ne]:/, '').split('>').pop().split('.').length - 1; const N = qa(n, 'tn:'), E = qa(n, 'te:'); if (!N.length) return; const st = Math.max(...N.map(e => dp(e.dataset.k))) > 4 ? .6 : .95; E.forEach(e => { const d = dp(e.dataset.k); put(e, d * st - st * .55, 'draw', .4); }); const c = {}; N.forEach(e => { const d = dp(e.dataset.k), i = c[d] = (c[d] || 0) + 1; put(e, d * st + Math.min(.4, (i - 1) * .08), 'pop'); }); });
  /* ---------- 圖、狀態圖：小球順著箭頭走一趟 ---------- */
  const tour = (n, E, start) => { if (!E.length || E.length > 14) return; const seen = new Set(), path = []; let cur = start != null && E.some(e => e.a === start) ? start : (E.find(e => !E.some(z => z.b === e.a)) || E[0]).a; for (let i = 0; i < 6; i++) { const e = E.find(z => z.a === cur && !seen.has(z)); if (!e) break; seen.add(e); path.push(e); cur = e.b; } if (!path.length) return; const g = lay(n), st = 1.15, T = path.length * st + 5; path.forEach((e, i) => ride(g, e.d, T, .2 + i * st, .2 + i * st + .8, ACC, 7)); };
  after('graph flowchart', n => { const E = qa(n, 'e:').map(e => { const m = e.dataset.k.slice(2).split('>'), pth = e.querySelector('path'); return pth && m.length === 2 ? { a: m[0], b: m[1], d: pth.getAttribute('d'), e } : null; }).filter(Boolean), N = qa(n, 'n:'); if (!E.length || !N.length) return;
    /* 節點照箭頭的先後出現，箭頭跟在它的起點後面 */ const lv = {}; N.forEach(x => lv[x.dataset.k.slice(2)] = null); const roots = Object.keys(lv).filter(k => !E.some(e => e.b === k)); let fr = roots.length ? roots : [E[0].a], d = 0; while (fr.length && d < 20) { fr.forEach(k => { if (lv[k] == null) lv[k] = d; }); fr = [...new Set(E.filter(e => fr.includes(e.a) && lv[e.b] == null).map(e => e.b))]; d++; } const st = d > 6 ? .55 : .85;
    N.forEach(x => put(x, (lv[x.dataset.k.slice(2)] ?? d) * st, 'pop')); E.forEach(e => put(e.e, Math.max(lv[e.a] ?? 0, (lv[e.b] ?? 1) - 1) * st + st * .45, 'draw', .4)); tour(n, E); });
  after('fsm state_machine statemachine states', (n, p) => { const E = qa(n, 'fte:').map(e => { const m = e.dataset.k.slice(4).split('>'); return { a: m[0], b: m[1], d: e.getAttribute('d') }; }); if (!E.length) return; const S = qa(n, 'fs:'); S.forEach((e, i) => put(e, i * .35, 'pop')); let t = S.length * .35 + .2; qa(n, 'ft:').forEach(e => { put(e, t, 'draw', .5); t += .45; }); tour(n, E, p.start != null ? String(p.start) : null); });

  /* ---------- 陣列格子：指標從左邊滑到它指的那一格 ---------- */
  after('cells array', n => { const c = qa(n, 'cell').filter(e => /^cell\d+$/.test(e.dataset.k)), r0 = c[0] && c[0].querySelector('rect'); if (!r0) return; c.forEach((e, i) => put(e, i * .12, 'pop', .4)); let t = c.length * .12 + .4; qa(n, 'mark:').forEach(e => { const x = nums((e.querySelector('path') || e).getAttribute('d'))[0]; if (!isFinite(x)) return; put(e, t, 'up', .4); /* 直接在它指的那一格出現：以前從第 1 格滑過去，路上會一格一格指錯 */ t += .3; }); });
  after('kmap karnaugh', n => { const M = qa(n, 'km:'); if (!M.length) return; M.forEach(e => { const one = e.textContent.trim() === '1'; put(e, one ? .5 + .22 * M.filter(z => z.textContent.trim() === '1').indexOf(e) : 0, one ? 'pop' : 'up', .4); }); let t = .9 + M.filter(z => z.textContent.trim() === '1').length * .22; qa(n, 'kg:').forEach(e => { put(e, t, 'draw', .8); t += .9; }); put(q(n, 'kres'), t, 'up'); });
  /* 時序圖：一條掃描線往右走，同一時刻上下對著看 */
  after('timing timing_diagram waveform', n => { const g0 = q(n, 'tm:grid'), W = qa(n, 'tmw:').concat(qa(n, 'tmd:'), qa(n, 'tmf:')); if (!W.length) return; W.forEach(e => put(e, .2, 'wipe', 2.2)); const L = g0 ? [...g0.querySelectorAll('line')] : []; if (!L.length) return; const xs = L.map(l => at(l, 'x1')), a = Math.min(...xs), b = Math.max(...L.map(l => at(l, 'x2'))), y0 = Math.min(...L.map(l => at(l, 'y1'))), y1 = Math.max(...L.map(l => at(l, 'y2'))); if (b - a < 60) return; const g = lay(n), T = 8.5, o = el('line', { x1: a, x2: a, y1: y0, y2: y1, stroke: ACC, 'stroke-width': 3, opacity: 0 }, g); ['x1', 'x2'].forEach(k => el('animate', X(T, { attributeName: k, values: [a, a, b, b].join(';'), keyTimes: kt(T, [0, .2, 4.4, T]) }), o)); show(o, T, .05, 4.4); });

  /* ---------- 文氏圖：兩圈從兩邊靠過來疊在一起，最後才放共同的 ---------- */
  after('venn', n => { const C = qa(n, 'vs:'); if (C.length < 2 || C.some(c => c.tagName !== 'circle')) return; const mx = C.reduce((a, c) => a + at(c, 'cx'), 0) / C.length; C.forEach((c, i) => put(c, .1, `from:${((at(c, 'cx') - mx) * .7).toFixed(0)},0`, 1.1)); qa(n, 'vl:').forEach(e => put(e, .7)); let t = 1.3; qa(n, 'vi:').forEach(e => { put(e, t, 'pop'); t += .28; }); t += .3; qa(n, 'vb:').forEach(e => { put(e, t, 'pop'); t += .4; }); });
  after('fraction fractions', n => { let t = 0; qa(n, 'fr:').forEach(g => { const c = qa(g, 'fc:'); [...g.children].forEach(e => { if (!c.includes(e)) put(e, e.tagName === 'text' ? t + .3 + c.length * .13 : t); }); c.forEach((e, i) => put(e, t + .1 + i * .13, 'wipe', .35)); t += .5 + c.length * .13; }); });
  after('tape bar_model barmodel', n => { let t = 0; qa(n, 'tp:').forEach(g => { [...g.children].forEach(e => { const k = e.getAttribute('data-k') || ''; if (/^ts:/.test(k)) { put(e, t + .15, 'wipe', .7); t += .5; } else put(e, t + (e.tagName === 'path' ? .4 : .1), e.tagName === 'path' ? 'grow' : 'up'); }); t += .5; }); });
  after('pyramid', n => { const L = qa(n, 'py:'); L.forEach((e, i) => put(e, (L.length - 1 - i) * .5, 'from:0,-26', .5)); });
  after('layers', (n, p) => { const L = qa(n, 'L').filter(e => /^L\d+$/.test(e.dataset.k)); if (L.length < 2 || L.some(e => !e.querySelector('rect'))) return; const up = !p.arrow; L.forEach((e, i) => put(e, (up ? L.length - 1 - i : i) * .5, 'from:0,-30', .5)); });
  after('quad', n => { qa(n, 'qq').forEach((e, i) => put(e, i * .2, 'pop')); qa(n, 'qn').forEach((e, i) => put(e, i * .2 + .1)); qa(n, 'qi:').forEach((e, i) => put(e, 1.2 + i * .6, 'pop')); });
  after('sankey', n => { const L = [...n.querySelectorAll('path')].filter(e => { const f = e.getAttribute('fill'), w = +e.getAttribute('stroke-width'); return !e.closest('defs,marker') && ((f && f !== 'none') || w > 3); }); if (L.length && L.length < 24) L.forEach((e, i) => put(e, .3 + i * .25, 'wipe', 1.1)); });
  /* 受力圖：物體先在，力一個一個從物體推出去 */
  after('forces freebody fbd free_body', n => { const F = qa(n, 'fa:'); if (!F.length) return; put(q(n, 'fgnd'), 0); put(q(n, 'fbody'), .1); F.forEach((e, i) => put(e, .7 + i * .75, 'draw', .6)); });
  after('levels', n => { const L = qa(n, 'lvl:').filter(e => e.tagName === 'g'); if (L.length < 2) return; const y = e => at(e.querySelector('line') || e, 'y1'); L.slice().sort((a, b) => y(b) - y(a)).forEach((e, i) => put(e, i * .55, 'from:0,24', .55)); });

  /* 電子一個一個填進去：低的先滿，同一層先每格一個、再回頭配對 */
  after('orbitals electron_config electron_configuration', n => { const A = qa(n, 'or:').filter(e => /^or:[^:]+:\d+[ud]$/.test(e.dataset.k)); if (A.length < 2) return; const O = [], S = {}; A.forEach(e => { const [, o, m] = e.dataset.k.split(':'); if (!S[o]) { S[o] = { u: [], d: [] }; O.push(o); } S[o][m.slice(-1)].push(e); }); const st = Math.min(.38, 5.4 / A.length); let i = 0; qa(n, 'or:').forEach(e => { if (!A.includes(e)) put(e, 0); }); O.forEach(o => [...S[o].u, ...S[o].d].forEach(e => put(e, .6 + st * i++, 'pop', .35))); [...n.children].filter(e => e.tagName === 'text' && !/^or:/.test(e.dataset.k || '')).forEach((e, j) => put(e, j < 2 ? 0 : .8 + st * i)); });
  /* 刻度尺：指針從最左邊滑到那個數；錶盤：弧從頭長到那裡 */
  after('gauge meter_scale ph_scale thermometer_scale', n => { const g = q(n, 'gp'), pth = g && g.querySelector('path'), z = q(n, 'gzv'); if (z) put(z, .5, z.tagName === 'path' ? 'draw' : 'wipe', 1.5); if (!pth) return; const m = nums(pth.getAttribute('d')); if (q(n, 'gtr') && m[0] > 40) put(g, .5, `from:${(-m[0]).toFixed(0)},0`, 1.5); else put(g, 1.2, 'pop'); });

  /* ---------- 自己寫的動作 ---------- */
  /* 天平：東西一個一個放上去，哪邊重就往哪邊沉，最後停在該停的位置 */
  after('balance', n => { const b = q(n, 'bbm'); if (!b || !q(n, 'bpanL')) return; b.setAttribute('data-n', qa(n, 'biL:').length + ',' + qa(n, 'biR:').length); own(n, 'biL:', 'biR:', 'beq', 'bpan', 'bstrL', 'bstrR'); put(b, 0, 'js:balance', 3.6); });
  SB.actFx.balance = (b, tw, { glide, back }) => { const n = b.ownerSVGElement, y1 = at(b, 'y1'), y2 = at(b, 'y2'), L = qa(n, 'biL:'), RR = qa(n, 'biR:'), gl = [q(n, 'bstrL'), q(n, 'bpanL'), ...L], gr = [q(n, 'bstrR'), q(n, 'bpanR'), ...RR], eq0 = q(n, 'beq'), M = 30, all = L.length + RR.length, st = Math.min(.6, 2.6 / Math.max(1, all)); if (!L.length || !RR.length) return;
    let off = 0; const set = v => { off = v; const p = Math.max(-1, Math.min(1, v)); b.setAttribute('y1', y1 + p * M); b.setAttribute('y2', y2 - p * M); gl.forEach(e => { if (e) e.style.transform = v ? `translateY(${p * M}px)` : ''; }); gr.forEach(e => { if (e) e.style.transform = v ? `translateY(${-p * M}px)` : ''; }); };
    const drop = (e, t) => { e.style.opacity = 0; e.querySelectorAll('rect,text').forEach(c => { c.style.transform = 'translateY(-60px)'; }); tw(t, st * .8, p => { e.style.opacity = p >= 1 ? '' : Math.min(1, p * 3); e.querySelectorAll('rect,text').forEach(c => { c.style.transform = p >= 1 ? '' : `translateY(${-60 * (1 - p)}px)`; }); }, glide); };
    let t = .2, v = 0; const to = (w, t, d) => { const a = v; v = w; tw(t, d, p => { if (p > 0) set(p >= 1 ? w : a + (w - a) * p); }, back); }; if (eq0) { eq0.style.opacity = 0; }
    L.forEach((e, i) => { drop(e, t); to((i + 1) / L.length, t + st * .6, st * .9); t += st; }); RR.forEach((e, i) => { drop(e, t); to(1 - (i + 1) / RR.length, t + st * .6, i === RR.length - 1 ? 1 : st * .9); t += st; }); if (eq0) tw(t + .6, .4, p => eq0.style.opacity = p >= 1 ? '' : p); };
  /* 單位圓：半徑從 0 度轉到那個角度，sin、cos 跟著變 */
  after('unitcircle unit_circle', n => { const r = q(n, 'uc:r'), P = q(n, 'uc:P'), c = q(n, 'uc:c'); if (!r || !P || !c) return; own(n, 'uc:P', 'uc:cos', 'uc:sin', 'uc:arc', 'uc:th', 'uc:r1', 'uc:v'); put(r, 0, 'js:ucircle', 2.4); });
  SB.actFx.ucircle = (r, tw, { glide }) => { const n = r.ownerSVGElement, c = q(n, 'uc:c'), P = q(n, 'uc:P'), cx = at(c, 'cx'), cy = at(c, 'cy'), Rr = at(c, 'r'), x1 = at(P, 'cx'), y1 = at(P, 'cy'); let th = Math.atan2(cy - y1, x1 - cx); if (th <= 1e-3) th += 2 * Math.PI; const E = { r, cos: q(n, 'uc:cos'), sin: q(n, 'uc:sin'), arc: q(n, 'uc:arc') }, D = {}; Object.entries(E).forEach(([k, e]) => { if (e) D[k] = e.getAttribute('d'); }); const lab = ['uc:th', 'uc:r1', 'uc:cost', 'uc:sint', 'uc:Pt', 'uc:v0', 'uc:vv0', 'uc:v1', 'uc:vv1', 'uc:v2', 'uc:vv2', 'uc:v3', 'uc:vv3'].map(k => q(n, k)).filter(Boolean);
    lab.forEach((e, i) => { e.style.opacity = 0; tw(1.7 + i * .07, .4, p => e.style.opacity = p >= 1 ? '' : p); });
    tw(.1, 1.7, p => { if (p >= 1) { Object.entries(E).forEach(([k, e]) => { if (e) e.setAttribute('d', D[k]); }); P.setAttribute('cx', x1); P.setAttribute('cy', y1); return; } const a = th * p, x = cx + Rr * Math.cos(a), y = cy - Rr * Math.sin(a), ar = 38; r.setAttribute('d', `M${cx},${cy} L${x},${y}`); if (E.cos) E.cos.setAttribute('d', `M${cx},${cy} L${x},${cy}`); if (E.sin) E.sin.setAttribute('d', `M${x},${cy} L${x},${y}`); if (E.arc) E.arc.setAttribute('d', `M${cx + ar},${cy} A${ar},${ar} 0 ${a > Math.PI ? 1 : 0} 0 ${cx + ar * Math.cos(a)},${cy - ar * Math.sin(a)}`); P.setAttribute('cx', x); P.setAttribute('cy', y); }, glide); };
  /* 一個角：一邊不動，另一邊張開 */
  after('angle', n => { const e = q(n, 'agL'); if (e && nums(e.getAttribute('d')).length === 5) { own(n, 'agA', 'agt', 'agn'); put(e, 0, 'js:angle', 1.9); } });
  SB.actFx.angle = (e, tw, { glide }) => { const n = e.ownerSVGElement, d1 = e.getAttribute('d'), [x0, oy, ox, x1, y1] = nums(d1), A = q(n, 'agA'), dA = A && A.getAttribute('d'), len = Math.hypot(x1 - ox, y1 - oy); let th = Math.atan2(oy - y1, x1 - ox); if (th <= 1e-3) th += 2 * Math.PI; const ra = A ? nums(dA)[2] - ox : 60; ['agt', 'agn'].forEach(k => { const t = q(n, k); if (t) { t.style.opacity = 0; tw(1.3, .4, p => t.style.opacity = p >= 1 ? '' : p); } });
    const draw = a => { e.setAttribute('d', `M${x0},${oy} H${ox} L${ox + len * Math.cos(a)},${oy - len * Math.sin(a)}`); if (A) A.setAttribute('d', `M${ox},${oy} L${ox + ra},${oy} A${ra},${ra} 0 ${a > Math.PI ? 1 : 0} 0 ${ox + ra * Math.cos(a)},${oy - ra * Math.sin(a)} Z`); }; tw(.1, 1.5, p => { if (p >= 1) { e.setAttribute('d', d1); if (A) A.setAttribute('d', dA); } else draw(Math.max(.02, th * p)); }, glide); };

  const css = document.createElement('style'); css.textContent = '.rest *{animation-play-state:paused!important}.lpq [data-loop]{display:none}' +
    /* 式子拆解：一個符號一個符號輪流放大一下，做一輪休息一段（--i 第幾個，--n 幾個） */
    '@keyframes lpb{0%,100%{transform:none}4%{transform:scale(1.13)}11%{transform:scale(1.13)}15%{transform:none}}' +
    '.panel:not(.lpq) .lpon .lp,.panel:not(.lpq) .lpon.lp{animation:lpb 9s ease-in-out 1;animation-delay:calc(var(--i) * 1.1s)}';
  document.head.appendChild(css);
})();
