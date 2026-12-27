/* 每種外觀的元件特色（12/26 Richard：每個元件在每一種風格都要有自己的特色）。
   根因：外觀以前只換卡片底色，卡片裡的圖不管在黑板還是紙本都是同一套顏色和線。
   做法：放上舞台那一刻（dark.js 換完深色之後）再換一次裝：
     顏色  同一個色系只調深淺濃淡（老師會說「藍色那塊」，藍色不能變別的顏色）
     色塊  白金緞面、黑金拋光、深夜藍上緣發亮、黑板粉筆刷痕、紙本墨水網點
     線條  黑板有粉筆顆粒、深夜藍主線有一圈微光、紙本是墨水筆的圓頭
     卡片  角標、摺角、金線…全部是靜態的底圖
     金屬  12/27 Richard 喜歡主按鈕（「繼續」鍵）的質感：深底、一圈環形金屬漸層、外面再一條細環、上緣一道光。圖卡、小標題名牌、色塊的邊都照這個做，顏色各用各的（MET）
   不能做的：不改座標、長度、文字，也不用濾鏡和動畫（平板會卡）。數字和圖的正確性不受影響。
   外觀從外層頁面讀：html.gd（白金）、.gdK（黑金）、data-lk（midnight／chalk／paper）；單獨開 engine.html 時沒有外觀，照原樣。
   原本的顏色留在 data-f0／data-s0，標註層要問「這塊是什麼顏色」時用 SB.inkOf(e, 'fill')。
   檢查：node mixa/test/looks.js */
(function () {
  if (!window.SB || !window.__dark || !__dark.parse) return;
  const H = document.documentElement, { parse, toLab, toRgb } = __dark, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const hex = q => '#' + q.map(x => x.toString(16).padStart(2, '0')).join('');
  /* L 亮度、C 濃度：t 字、f 色塊、s 線；warm＝灰階帶一點底色 [a,b]；card＝卡片底色（字的白邊要一樣） */
  const DK = L => L, LK = {
    gold: { t: L => Math.min(L, .56), f: L => L > .8 ? L : L * .96, s: L => L > .8 ? L : L * .95, C: 1.02, warm: [.002, .008], card: '#fffefb', grid: '#efe6d2', rx: 1 },
    goldnight: { t: DK, f: L => L > .55 ? .585 : L, s: DK, C: .9, warm: [.003, .012], card: '#1c1a17', grid: '#3b3327', rx: 0.7 },
    midnight: { t: L => Math.max(L, .8), f: L => L > .55 ? .53 : L, s: L => Math.max(L, .76), C: 1.12, warm: [-.008, -.028], card: '#111b38', grid: '#22406e', rx: 0.3 },
    chalk: { t: L => Math.max(L, .84), f: L => L > .55 ? .535 : L, s: L => Math.max(L, .82), C: .74, warm: [-.006, .012], card: '#24372d', grid: '#4c6757', rx: 0.4 },
    paper: { t: L => Math.min(L, .47), f: L => L > .8 ? L * .985 : Math.min(L, .53), s: L => L > .8 ? L * .95 : Math.min(L, .5), C: .84, warm: [.003, .018], card: '#fcf6e8', grid: '#c6d2e4', rx: 0.3 }
  };
  let lk = '', K = null; const CA = new Map();
  const tone = (c, role) => { if (!c) return c; const key = role + c; let r = CA.get(key); if (r !== undefined) return r; r = c; const v = parse(c);
    if (v && v[3] > 0) { const [L, a, b] = toLab(v[0], v[1], v[2]), C = Math.hypot(a, b), k = cl((C - .02) / .035); if (!(role === 't' && L > .97)) {
      const h = Math.atan2(b, a), yl = role === 't' ? 0 : cl(1.5 - Math.abs(h - 1.72) / .32), L1 = K[role](L), L2 = L + ((L1 < L ? Math.min(L, L1 + .17 * yl) : L1) - L) * k /* 黃色不能壓太深，會變成咖啡色 */, C2 = C * (1 + (K.C - 1) * k), n = 1 - k, w = role === 'f' && L > .985 ? .45 : 1, A = Math.cos(h) * C2 + K.warm[0] * n * w, B = Math.sin(h) * C2 + K.warm[1] * n * w, q = toRgb(L2, Math.hypot(A, B), Math.atan2(B, A)); r = v[3] < 1 ? `rgba(${q.join(',')},${v[3]})` : hex(q); } }
    if (CA.size > 4000) CA.clear(); CA.set(key, r); return r; };
  const CRE = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)/gi;
  const css = (s, dot) => s.replace(/([a-z-]+)(\s*:\s*)([^;{}]+)/gi, (m, p, c, v) => /url\(/.test(v) || !/^(?:background|border|color|fill|stroke|text-decoration)/i.test(p) ? m : p + c + v.replace(CRE, x => tone(x, /^color/i.test(p) ? 't' : /^(?:background|fill)/i.test(p) && !dot ? 'f' : 's')));
  const chroma = c => { const v = parse(c || ''); if (!v || v[3] < .5) return -1; const [L, a, b] = toLab(v[0], v[1], v[2]); return L > .3 && L < .86 ? Math.hypot(a, b) : 0; };
  const mix = (c, o, k) => { const a = parse(c), b = parse(o); return hex([0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k))); };

  /* ---- 材質：每種顏色在每張圖裡放一份，縮圖和影片複製整張圖時才帶得走 ---- */
  const NS = 'http://www.w3.org/2000/svg', el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647, R1 = rnd(7);
  const dots = (n, W, f) => { let d = ''; for (let i = 0; i < n; i++) d += `M${(R1() * W).toFixed(1)} ${(R1() * W).toFixed(1)}h${f().toFixed(1)}`; return d; };
  const GRIT = dots(70, 48, () => .2 + R1() * 1.3), GRIT2 = dots(46, 64, () => .3 + R1() * 2.2);
  const SWEEP = (() => { let d = ''; for (const x of [2, 9, 13, 24, 31, 45, 50, 59]) { d += `M${(x - 66).toFixed(1)} 66L${(x + 2).toFixed(1)} -2M${(x - 2).toFixed(1)} 66L${(x + 66).toFixed(1)} -2`; } return d; })();
  /* 金屬面：上緣亮邊 → 亮面 → 中間一道地平線 → 暗面 → 下緣反光。亮暗差要收著，字還要壓在上面 */
  const face = (hi, lo, a, b) => (d, id, c) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: .12, y2: 1 }, d); [[0, mix(c, hi, a * 2.2)], [.05, mix(c, hi, a)], [.32, mix(c, hi, a * .35)], [.5, c], [.53, mix(c, lo, b * .45)], [.88, mix(c, lo, b)], [1, mix(c, lo, b * .35)]].forEach(([o, s]) => el('stop', { offset: o, 'stop-color': s }, g)); };
  /* 金屬邊：和主按鈕那圈一樣，兩處亮、兩處暗 */
  const rim = (hi, lo, a, b) => (d, id, c) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, d); [[0, mix(c, hi, a * .6)], [.14, mix(c, hi, a)], [.34, c], [.52, mix(c, lo, b)], [.7, c], [.84, mix(c, hi, a * .85)], [1, mix(c, lo, b * .5)]].forEach(([o, s]) => el('stop', { offset: o, 'stop-color': s }, g)); };
  /* 白底、深底的方塊和圓：像按鍵那樣上緣亮一點、下緣沉一點 */
  const base = (hi, lo, a, b) => (d, id, c) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, d); [[0, mix(c, hi, a)], [.48, c], [1, mix(c, lo, b)]].forEach(([o, s]) => el('stop', { offset: o, 'stop-color': s }, g)); };
  const TEX = {
    gold: { n: base('#ffffff', '#6b4a12', .8, .12), f: face('#ffffff', '#1a1206', .24, .2), r: rim('#fff6dd', '#1a1206', .62, .28) },
    goldnight: { n: base('#fff2cf', '#000000', .13, .42), f: face('#fff2cf', '#080604', .24, .38), r: rim('#fff4d6', '#080604', .72, .42) },
    midnight: { n: base('#bfe6ff', '#050a18', .15, .42), f: face('#dff6ff', '#0b1430', .2, .42), r: rim('#f0fbff', '#0b1430', .75, .45) },
    chalk: {
      f: (d, id, c) => { const p = el('pattern', { id, width: 64, height: 64, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 64, height: 64, fill: mix(c, K.card, .16) }, p); el('path', { d: SWEEP, stroke: mix(c, '#ffffff', .22), 'stroke-width': 2.2, 'stroke-opacity': .3, fill: 'none' }, p); el('path', { d: GRIT2, stroke: K.card, 'stroke-width': 1, 'stroke-opacity': .55, fill: 'none' }, p); },
      s: (d, id, c) => { const p = el('pattern', { id, width: 48, height: 48, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 48, height: 48, fill: c }, p); el('path', { d: GRIT, stroke: K.card, 'stroke-width': .9, 'stroke-opacity': .62, 'stroke-linecap': 'round', fill: 'none' }, p); } },
    paper: { n: base('#ffffff', '#7a5a24', .5, .13), f: (d, id, c) => { const p = el('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 7, height: 7, fill: c }, p); el('path', { d: 'M1.5 1.75h.01M5 5.25h.01', stroke: mix(c, K.card, .34), 'stroke-width': 1.7, 'stroke-linecap': 'round' }, p); }, r: rim('#fffaf0', '#1c1408', .5, .34) }
  };
  const defsOf = s => { if (s.__lkd) return s.__lkd; let d = [...s.children].find(c => c.tagName === 'defs'); if (!d) { d = el('defs', {}); s.insertBefore(d, s.firstChild); } d.__ids = new Set(); return s.__lkd = d; };
  const tex = (s, kind, c) => { const T = TEX[lk][kind]; if (!T || !/^#[0-9a-f]{6}$/.test(c)) return c; const id = 'lk' + kind + '-' + lk + '-' + c.slice(1), d = defsOf(s); if (!d.__ids.has(id)) { if (d.__ids.size > 24) return c; d.__ids.add(id); T(d, id, c); } return `url(#${id})`; };

  /* ---- 換裝 ---- */
  const TXT = /^(text|tspan)$/i, SOLID = /^(rect|circle|ellipse|path|polygon)$/, LINE = /^(path|line|polyline)$/, num = (e, a) => parseFloat(e.getAttribute(a)) || 0;
  const big = e => { const t = e.tagName; return t === 'rect' ? num(e, 'width') >= 12 && num(e, 'height') >= 9 || !!e.querySelector('animate[attributeName=height],animate[attributeName=width]') : t === 'circle' ? num(e, 'r') >= 10 : t === 'ellipse' ? num(e, 'rx') >= 10 && num(e, 'ry') >= 8 : wide(e, t === 'polygon' ? e.getAttribute('points') : e.getAttribute('d')); };
  /* 直線圍成的小形狀（箭頭頭）量一下大小；有曲線的一律當大塊 */
  const wide = (e, d) => { if (!d || d.length > 120) return true; const a = d.replace(/[Zz\s]+$/, ''); if (/[a-zHVCSQTA]/.test(a.replace(/^m/, 'M').replace(/e/g, ''))) return !/^[^A-Z]*M?[-\d.,\s]*[lhv][-\d.,\slhv]*$/.test(a) || (a.match(/-?[\d.]+/g) || []).slice(2).some(v => Math.abs(+v) > 22); const n = (a.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return Math.max(x1 - x0, y1 - y0) > 24; };
  const DIGIT = /^[-−+±]?[\d.,]+\s*[%°]?$/;
  /* 座標格線那種淡淡的細線 */
  const faint = c => { const v = parse(c); if (!v || v[3] < .2) return false; const [L, a, b] = toLab(v[0], v[1], v[2]), q = parse(K.card), M = toLab(q[0], q[1], q[2])[0]; return Math.hypot(a, b) < .03 && Math.abs(L - M) < .16 && Math.abs(L - M) > .015; };
  /* 步驟的號碼圓圈：灰白的圈才換，有顏色的代表別的意思，不動 */
  const BADGE = { gold: ['#fbf3df', '#c39a4d', 1.8], goldnight: ['#2b251a', '#dcb872', 1.6], midnight: ['#12244a', '#62cfff', 2, '9 3.5'], chalk: ['#24372d', '#f6b1a6', 2.4], paper: ['#fdf3cf', '#2b5490', 2] };
  const badge = e => { const n = e.nextElementSibling, q = BADGE[lk], r = num(e, 'r'), c = e.getAttribute('fill'); if (r < 13 || r > 44 || !n || n.tagName !== 'text' || !/^\d{1,2}$/.test(n.textContent.trim()) || !c || c[0] !== '#' || chroma(c) > .05 || !(e.getAttribute('stroke') || '').startsWith('#') || chroma(e.getAttribute('stroke')) > .05) return; e.setAttribute('fill', q[0]); e.setAttribute('stroke', q[1]); e.setAttribute('stroke-width', q[2]); if (q[3] && !e.getAttribute('stroke-dasharray')) e.setAttribute('stroke-dasharray', q[3]); };
  function one(e, svg, st) { const t = e.tagName, tx = TXT.test(t), at = (a, r) => { const v = e.getAttribute(a); if (!v || v === 'none' || v[0] === 'u' || !/^(#|rgb|hsl)/i.test(v)) return ''; const n = tone(v, r); if (n !== v) e.setAttribute(a, n); return n; };
    const lg = tx || !SOLID.test(t) || big(e), f = at('fill', tx ? 't' : lg ? 'f' : 's'); let s = '';   /* 箭頭頭、小圓點跟著線的顏色走，不當成色塊 */
    if (tx) { const h = e.getAttribute('stroke'); if (h && h !== 'none' && h[0] !== 'u') { const v = parse(e.getAttribute('fill') || ''), l = v ? toLab(v[0], v[1], v[2])[0] : .5; if (toLab(...parse(K.card))[0] < .5 ? l > .5 : l < .9) e.setAttribute('stroke', K.card); }   /* 字的外框要跟卡片同色 */ if (lk === 'paper' && ![...e.children].some(c => /^tspan$/i.test(c.tagName)) && !e.style.fontFamily && DIGIT.test(e.textContent.trim())) e.style.fontFamily = 'KaTeX_Main,Georgia,serif'; }
    else { const g0 = e.getAttribute('stroke'); if (g0 && num(e, 'stroke-width') <= 1.6 && !f && faint(g0)) e.setAttribute('stroke', s = K.grid); else s = at('stroke', 's'); }
    if (t === 'rect' && K.rx !== 1 && e.getAttribute('rx') && svg) { const x = num(e, 'rx'); if (x > 1 && !e.getAttribute('data-knob')) e.setAttribute('rx', +(x * K.rx).toFixed(1)); }
    if (t === 'circle' && svg && !st.plain) badge(e);
    if (t === 'stop') at('stop-color', 'f');
    const y = e.getAttribute('style'); if (y && /#|rgb|hsl/i.test(y)) { const n = css(y, e.style && parseFloat(e.style.width) <= 20); if (n !== y) e.setAttribute('style', n); }
    if (/^(animate|set)$/i.test(t) && /^(fill|stroke)$/.test(e.getAttribute('attributeName'))) for (const a of ['values', 'from', 'to']) { const v = e.getAttribute(a); if (v) e.setAttribute(a, v.split(';').map(x => /^\s*(#|rgb|hsl)/.test(x) ? tone(x.trim(), e.getAttribute('attributeName') === 'fill' ? (TXT.test(e.parentNode.tagName) ? 't' : 'f') : 's') : x).join(';')); }
    if (!svg || st.plain || tx) return;
    const anim = [...e.children].some(c => /^(fill|stroke)$/.test(c.getAttribute('attributeName') || ''));
    if (f && !anim && lg && SOLID.test(t) && chroma(f) > .05 && (e.getAttribute('fill-opacity') || 1) > .5) { const u = tex(svg, 'f', f); if (u !== f) { e.setAttribute('data-f0', f); e.setAttribute('fill', u);
      if (!s && !e.getAttribute('stroke') && t !== 'path' && EDGE[lk]) { const c = EDGE[lk](f), q = tex(svg, 'r', c); if (q !== c) e.setAttribute('data-s0', c); e.setAttribute('stroke', q); e.setAttribute('stroke-width', q !== c ? 1.6 : 1.2); } } }
    /* 有底色的方塊、圓：外框換成金屬邊 */ if (s && !anim && t !== 'path' && lg && SOLID.test(t) && TEX[lk].r && e.getAttribute('fill') && e.getAttribute('fill') !== 'none' && !e.getAttribute('stroke-dasharray') && num(e, 'stroke-width') >= 1.4 && num(e, 'stroke-width') <= 7 && chroma(s) > .05) { const u = tex(svg, 'r', s); if (u !== s) { e.setAttribute('data-s0', s); e.setAttribute('stroke', u); } if (f && chroma(f) >= 0 && chroma(f) <= .05 && TEX[lk].n) { const v = tex(svg, 'n', f); if (v !== f) { e.setAttribute('data-f0', f); e.setAttribute('fill', v); } } return; }
    const w = num(e, 'stroke-width'); if (!s || anim || !LINE.test(t) || w < 1.8 || chroma(s) < 0) return;
    if (lk === 'chalk') { const u = tex(svg, 's', s); if (u !== s) { e.setAttribute('data-s0', s); e.setAttribute('stroke', u); } if (!e.getAttribute('stroke-linecap')) e.setAttribute('stroke-linecap', 'round'); }
    else if (lk === 'paper') { if (!e.getAttribute('stroke-linecap') && !e.getAttribute('stroke-dasharray')) e.setAttribute('stroke-linecap', 'round'); }
    else if (lk === 'midnight' && w >= 2.2 && w <= 7 && chroma(s) > .05 && !f && !e.getAttribute('data-k') && !e.id && !e.children.length && st.glow < 14 && !e.closest('[data-loop]')) { st.glow++; st.add.push([e, s, w]); } }
  const EDGE = { gold: f => mix(f, '#5a3f10', .3), goldnight: f => mix(f, '#f0d79c', .3), midnight: f => mix(f, '#c8f0ff', .45), chalk: f => mix(f, '#ffffff', .45), paper: f => mix(f, '#1c1408', .38) };
  function walk(e, svg, st) { if (e.nodeType !== 1) return; const c = e.classList, t = e.tagName; if (c && (c.contains('realc') || c.contains('artc') || c.contains('kinph') || c.contains('kinhost') || c.contains('katex'))) { if (c.contains('katex') && e.style.color) one(e, null, st); return; }
    if (/^(img|image|video|canvas|mask|clipPath)$/i.test(t)) return; if (t === 'svg' && !svg) svg = e;
    if (t === 'defs' || t === 'marker' || t === 'pattern') { const p = st.plain; st.plain = true; one(e, svg, st); [...e.children].forEach(k => walk(k, svg, st)); st.plain = p; return; }
    one(e, svg, st); for (let k = e.firstElementChild; k; k = k.nextElementSibling) walk(k, svg, st); }
  function dress(n) { if (!lk || !n || n.nodeType !== 1) return n; try { const st = { plain: false, glow: 0, add: [] }; walk(n, n.ownerSVGElement || null, st);
    for (const [e, s, w] of st.add) { const g = e.cloneNode(false); g.removeAttribute('marker-end'); g.removeAttribute('marker-start'); g.setAttribute('stroke', s); g.setAttribute('stroke-width', w * 2.9); g.setAttribute('stroke-opacity', .17); g.setAttribute('data-noink', 1); g.setAttribute('aria-hidden', 'true'); if (!g.getAttribute('stroke-linecap')) g.setAttribute('stroke-linecap', 'round'); e.parentNode.insertBefore(g, e); }
  } catch (x) { console.warn('[look]', x); } return n; }
  SB.dress = dress; SB.inkOf = (e, a) => e.getAttribute(a === 'fill' ? 'data-f0' : 'data-s0') || e.getAttribute(a) || '';
  const skin0 = SB.skin; SB.skin = n => dress(skin0 ? skin0(n) : n);

  /* 換色和換材質趁空檔先做好（下一格、下下格），換格那一刻直接拿來用：以前深色換色也擠在換格那一瞬間 */
  const keyOf = () => lk + '|' + H.classList.contains('dk') + '|' + H.style.cssText; let made = new Map(), madeK = '';
  const fresh = () => { const k = keyOf(); if (k !== madeK) { madeK = k; made = new Map(); } return made; };
  SB.ready = src => { const m = fresh(), n = m.get(src); if (n) m.delete(src); return n; };
  const ahead = dl => { try { if (SB.frames && (lk || H.classList.contains('dk'))) { const m = fresh(), W = SB.frames.slice(SB.fi + 1, SB.fi + 3), want = new Set(); for (const F of W) for (const id in F && F.rendered || {}) { const n = F.rendered[id] && F.rendered[id].node, P = SB.panels.get(id); if (n && !(P && P.node && P.node.__src === n)) want.add(n); }
    for (const n of m.keys()) if (!want.has(n)) m.delete(n);
    for (const n of want) if (!m.has(n)) { if (dl && dl.timeRemaining() < 6 && !dl.didTimeout) break; m.set(n, SB.skin(n.cloneNode(true))); break; } } } catch (e) {} };
  const idle = window.requestIdleCallback || (f => setTimeout(() => f(null), 60)); setInterval(() => { if (!document.hidden && SB.frames && SB.frames.length) idle(ahead, { timeout: 400 }); }, 180);

  /* ---- 卡片、標題、表格、說明條 ---- */
  const uri = (w, h, b) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${b}</svg>`)}")`;
  const P = k => `html[data-lk=${k}][data-lk][data-lk][data-lk][data-lk] `, bar = b => `width:64px!important;height:6px!important;bottom:-7px!important;border-radius:0!important;background:${b} 0 0/64px 6px no-repeat!important`;
  /* 金屬圖卡：ring＝環形金屬漸層（和主按鈕同一圈）、halo＝外圈細環、glare＝上緣的光、core＝卡片底、plate／on＝小標題名牌的底和字。
     底色要接近 LK.card（字的白邊用那個顏色）；全部是靜態底圖，沒有模糊、沒有動畫 */
  const MET = {
    gold: { core: '#fefdf9', ring: '#8d6a2c,#e9cf95 9%,#fff3d2 15%,#d2ac62 24%,#a07a35 38%,#d9b873 50%,#fdeec7 60%,#c59c4e 70%,#94702f 84%,#8d6a2c', halo: 'rgba(176,138,66,.36)', glare: 'rgba(236,206,138,.2)', glint: '#fffaf0', plate: 'linear-gradient(180deg,#2d2921,#131210)', on: '#f4e0b2', r: 18, sh: '0 16px 28px -20px rgba(32,24,8,.4)' },
    goldnight: { core: 'linear-gradient(180deg,#1f1c18,#191714)', ring: '#6f5321,#e9cf95 9%,#fff3d2 15%,#d2ac62 24%,#6f5321 38%,#c9a861 50%,#fdeec7 60%,#b48a3c 70%,#5e461b 84%,#6f5321', halo: 'rgba(224,194,130,.3)', glare: 'rgba(240,218,168,.13)', glint: '#fff8e6', plate: 'linear-gradient(180deg,#2b2821,#0c0b0a)', on: '#f4e0b2', r: 18, sh: '0 16px 28px -20px #000' },
    midnight: { core: 'linear-gradient(180deg,#132045,#0f1a36)', ring: '#2d6fd0,#9fe6ff 12%,#e3f8ff 17%,#5fbfff 30%,#2a63c4 45%,#7fd8ff 58%,#d6f4ff 64%,#4a93ff 78%,#2d6fd0', halo: 'rgba(98,207,255,.36)', glare: 'rgba(98,180,255,.2)', glint: '#ffffff', plate: 'linear-gradient(180deg,#16244c,#070d20)', on: '#a9e4ff', r: 18, sh: '0 0 22px -4px rgba(74,160,255,.32)' },
    chalk: { core: '#24372d', ring: '#7d857f,#e4e9e4 10%,#ffffff 15%,#b3bbb5 26%,#747c76 40%,#c6cdc7 52%,#f7faf7 61%,#a2aaa4 74%,#6c746e 87%,#7d857f', halo: 'rgba(246,177,166,.42)', glare: 'rgba(241,245,236,.075)', glint: '#ffffff', plate: 'linear-gradient(180deg,#2b4035,#131d17)', on: '#f8c4bb', r: 12, bw: 3, sh: '0 14px 26px -20px rgba(0,0,0,.8)' },   /* 黑板的鋁框 */
    paper: { core: '#fcf6e8', ring: '#7a5a24,#dcc08a 11%,#fff4d4 16%,#c29a50 28%,#7a5a24 43%,#cfae6d 55%,#f8e7bf 63%,#ae8640 76%,#6d4f1e 89%,#7a5a24', halo: 'rgba(43,84,144,.3)', glare: 'rgba(255,255,255,.55)', glint: '#fffdf5', plate: 'linear-gradient(180deg,#34609f,#1c3c6d)', on: '#fdf7e8', r: 9, sh: '0 14px 24px -18px rgba(84,58,20,.6)', ex: 'linear-gradient(225deg,rgba(214,194,152,0) 11px,rgba(140,108,56,.4) 11.500px,#f0e4c8 12.5px,#fbf3de 17px,rgba(251,243,222,0) 17.500px) 100% 0/26px 26px no-repeat padding-box,' }   /* 黃銅包邊，保留摺角 */
  };
  const cg = c => `conic-gradient(from 215deg,${c}) border-box`, solid = c => (/gradient/.test(c) ? c : `linear-gradient(${c},${c})`);
  const card = k => { const m = MET[k], b = m.bw || 2; return P(k) + `.panel:not(.bare){border:${b}px solid transparent!important;border-image:none!important;border-radius:${m.r}px!important;outline:1px solid ${m.halo};outline-offset:3.500px;box-shadow:${m.sh}!important;background:linear-gradient(90deg,transparent,${m.glint} 50%,transparent) 24% 0/130px ${b}px no-repeat border-box,radial-gradient(50% 100% at 50% 0,${m.glare},transparent) 50% 0/84% 84px no-repeat padding-box,${m.ex || ''}${solid(m.core)} padding-box,${cg(m.ring)}!important}` +
    P(k) + '.panel.zoom.zoom{outline:none}' +
    /* 小標題：騎在卡片上緣的金屬名牌，做法和主按鈕一樣。以前是貼著卡片外面的一行灰字，和上面的標題擠成一團 */
    P(k) + `.panel .cap{left:20px!important;top:-20px!important;box-sizing:border-box;height:34px;max-width:calc(100% - 40px);padding:0 16px!important;line-height:30.500px;border:1.75px solid transparent;border-radius:17px;overflow:hidden;text-overflow:ellipsis;font-size:18px!important;font-weight:600;letter-spacing:.02em;color:${m.on}!important;background:linear-gradient(180deg,rgba(255,255,255,.16),transparent 46%) padding-box,${m.plate} padding-box,${cg(m.ring)}!important;box-shadow:0 0 0 2.500px ${LK[k].card},0 0 0 3.500px ${m.halo}!important}`; };
  /* 老師出的題目：和主按鈕同一圈金屬邊、同一種底 */
  const ASK = { gold: ['#fffdf6', '#f3e4c2'], goldnight: ['#2a261f', '#100f0d'], midnight: ['#16254f', '#080f22'], chalk: ['#2f463a', '#15211a'], paper: ['#fffaf0', '#f3e6c6'] };
  const ask = k => !MET[k] ? '' : P(k) + '[data-k="ask:b"]>rect:nth-of-type(1){fill:url(#lkAskF) ' + ASK[k][0] + '!important;stroke:url(#lkAsk) ' + MET[k].ring.split(',')[0] + '!important;stroke-width:2.25px!important}' + P(k) + '[data-k="ask:b"]>rect:nth-of-type(2){stroke:none!important}';
  let defs = null;
  const askDef = k => { if (defs) defs.remove(); defs = null; if (!MET[k]) return; const st = MET[k].ring.split(','), v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('width', 0); v.setAttribute('height', 0); v.setAttribute('aria-hidden', 'true'); v.style.position = 'absolute';
    v.innerHTML = '<defs><linearGradient id="lkAsk" x1="0" y1="0" x2="1" y2="1">' + st.map((x, i) => { const [c, o] = x.trim().split(' '); return `<stop offset="${o || (i ? '100%' : '0%')}" stop-color="${c}"/>`; }).join('') + `</linearGradient><linearGradient id="lkAskF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ASK[k][0]}"/><stop offset="1" stop-color="${ASK[k][1]}"/></linearGradient></defs>`; (document.body || H).append(v); defs = v; };
  const SHEET = {
    gold: card('gold') + P('gold') + `#title:after{width:56px!important;height:2px!important;background:linear-gradient(90deg,#a87d2f,#e6cd92 60%,rgba(230,205,146,0))!important}`,
    goldnight: card('goldnight') + P('goldnight') + `#title:after{width:56px!important;height:2px!important;background:linear-gradient(90deg,#f0d79c,#b48a3c 60%,rgba(180,138,60,0))!important}`,
    midnight: card('midnight') + P('midnight') + `#title:after{width:72px!important;height:2px!important;background:linear-gradient(90deg,#62cfff 0 14px,transparent 14px 18px,#62cfff 18px 26px,transparent 26px 30px,rgba(98,207,255,.5) 30px,rgba(98,207,255,0))!important}`,
    chalk: card('chalk') + P('chalk') + `#title:after{${bar(uri(64, 6, "<path d='M2 3.500Q18 1.600 34 3T61 2.200M6 5Q26 3.800 48 4.700' fill='none' stroke='#f6b1a6' stroke-width='1.700' stroke-linecap='round'/>"))}}`,
    paper: card('paper') + P('paper') + `#title:after{width:78px!important;height:9px!important;bottom:-3px!important;left:-3px!important;border-radius:3px 6px 4px 7px!important;background:rgba(250,206,74,.5)!important;z-index:-1!important}`
  };
  /* 表格：只換顏色和線的樣子，欄寬不動 */
  const TB = 'table.sbt.sbt.sbt.sbt ', tab = (k, th, td) => P(k) + TB + `th{${th}}` + P(k) + TB + `tr:nth-child(n+3) td{${td}}`;
  const row = (k, a, b) => P(k) + TB + `tr td{background:${a}!important}` + P(k) + TB + `tr:nth-child(odd) td{background:${b}!important}`;   /* 底色跟著卡片，不要另外一塊灰的 */
  SHEET.gold += row('gold', '#fffefb', '#fbf6ea'); SHEET.goldnight += row('goldnight', '#1e1b17', '#26211a'); SHEET.midnight += row('midnight', '#101b39', '#15234a'); SHEET.chalk += row('chalk', '#24372d', '#2a4034'); SHEET.paper += row('paper', '#fcf6e8', '#f6ecd4');
  SHEET.gold += tab('gold', 'background:linear-gradient(180deg,#fffdf6,#f1e6c9 49%,#ebdcb6 51%,#f7eed6)!important;border-bottom:1.6px solid #c9a55c!important;box-shadow:0 2.5px 0 -1px #c9a55c', 'border-top-color:#efe6d2!important');
  SHEET.goldnight += tab('goldnight', 'background:linear-gradient(180deg,#3a3327,#29241c 49%,#211d17 51%,#2c271e)!important;color:#ecd29a!important;border-bottom:1.6px solid rgba(220,184,114,.7)!important', 'border-top-color:#3b3327!important');
  SHEET.midnight += tab('midnight', 'color:#a9e4ff!important;background:linear-gradient(180deg,#24396f,#182853 49%,#132148 51%,#1b2c5c)!important;border-bottom:1.6px solid #62cfff!important', 'border-top-color:rgba(98,207,255,.2)!important');
  SHEET.chalk += tab('chalk', 'background:linear-gradient(180deg,#3a5145,#2c4236 49%,#263a30 51%,#30473b)!important;border-bottom:1.6px dashed #f6b1a6!important', 'border-top-style:dashed!important;border-top-color:rgba(241,245,236,.34)!important');
  SHEET.paper += tab('paper', 'background:linear-gradient(180deg,#fdf6e2,#efe0ba 49%,#e8d6a8 51%,#f4e8c8)!important;border-bottom:1.6px solid #2a2520!important;box-shadow:inset 0 2.2px 0 #2a2520', 'border-top-color:#dccfae!important');
  let sh = null;
  const read = () => { const q = /[?&]look=(\w+)/.exec(location.search); if (q) return q[1]; try { const p = window.parent !== window && window.parent.document.documentElement; if (!p) return ''; const d = p.dataset.lk; if (d) return LK[d] ? d : ''; return p.classList.contains('gd') ? (p.classList.contains('gdK') ? 'goldnight' : 'gold') : ''; } catch (e) { return ''; } };
  function look(k) { k = LK[k] ? k : ''; if (k === lk) return; lk = k; K = LK[k]; CA.clear(); if (k) H.dataset.lk = k; else delete H.dataset.lk; if (!sh) { sh = document.createElement('style'); sh.id = 'lkCard'; document.head.appendChild(sh); } sh.textContent = (SHEET[k] || '') + ask(k); askDef(k); SB.themeApply && SB.themeApply(); }
  SB.setLook = look; const go = () => look(read()); go();
  try { if (window.parent !== window) new MutationObserver(go).observe(window.parent.document.documentElement, { attributes: true, attributeFilter: ['class', 'data-lk'] }); } catch (e) {}
})();
