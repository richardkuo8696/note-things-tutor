/* 每種外觀的元件特色（12/26 Richard：每個元件在每一種風格都要有自己的特色）。
   根因：外觀以前只換卡片底色，卡片裡的圖不管在黑板還是紙本都是同一套顏色和線。
   做法：放上舞台那一刻（dark.js 換完深色之後）再換一次裝：
     顏色  同一個色系只調深淺濃淡（老師會說「藍色那塊」，藍色不能變別的顏色）
     色塊  白金緞面、黑金拋光、深夜藍上緣發亮、黑板粉筆刷痕、紙本墨水網點
     線條  黑板有粉筆顆粒、深夜藍主線有一圈微光、紙本是墨水筆的圓頭
     卡片  角標、摺角、金線…全部是靜態的底圖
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
  const TEX = {
    gold: { f: (d, id, c) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: .35, y2: 1 }, d); [[0, mix(c, '#ffffff', .2)], [.42, c], [1, mix(c, '#1a1206', .13)]].forEach(([o, s]) => el('stop', { offset: o, 'stop-color': s }, g)); } },
    goldnight: { f: (d, id, c) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, d); [[0, mix(c, '#fff2cf', .42)], [.05, mix(c, '#fff2cf', .12)], [.5, c], [1, mix(c, '#080604', .36)]].forEach(([o, s]) => el('stop', { offset: o, 'stop-color': s }, g)); } },
    midnight: { f: (d, id, c) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, d); [[0, mix(c, '#dff6ff', .3)], [.1, c], [1, mix(c, '#0b1430', .42)]].forEach(([o, s]) => el('stop', { offset: o, 'stop-color': s }, g)); } },
    chalk: {
      f: (d, id, c) => { const p = el('pattern', { id, width: 64, height: 64, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 64, height: 64, fill: mix(c, K.card, .16) }, p); el('path', { d: SWEEP, stroke: mix(c, '#ffffff', .22), 'stroke-width': 2.2, 'stroke-opacity': .3, fill: 'none' }, p); el('path', { d: GRIT2, stroke: K.card, 'stroke-width': 1, 'stroke-opacity': .55, fill: 'none' }, p); },
      s: (d, id, c) => { const p = el('pattern', { id, width: 48, height: 48, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 48, height: 48, fill: c }, p); el('path', { d: GRIT, stroke: K.card, 'stroke-width': .9, 'stroke-opacity': .62, 'stroke-linecap': 'round', fill: 'none' }, p); } },
    paper: { f: (d, id, c) => { const p = el('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 7, height: 7, fill: c }, p); el('path', { d: 'M1.5 1.75h.01M5 5.25h.01', stroke: mix(c, K.card, .34), 'stroke-width': 1.7, 'stroke-linecap': 'round' }, p); } }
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
      if (!s && !e.getAttribute('stroke') && t !== 'path' && EDGE[lk]) { e.setAttribute('stroke', EDGE[lk](f)); e.setAttribute('stroke-width', 1.2); } } }
    const w = num(e, 'stroke-width'); if (!s || anim || !LINE.test(t) || w < 1.8 || chroma(s) < 0) return;
    if (lk === 'chalk') { const u = tex(svg, 's', s); if (u !== s) { e.setAttribute('data-s0', s); e.setAttribute('stroke', u); } if (!e.getAttribute('stroke-linecap')) e.setAttribute('stroke-linecap', 'round'); }
    else if (lk === 'paper') { if (!e.getAttribute('stroke-linecap') && !e.getAttribute('stroke-dasharray')) e.setAttribute('stroke-linecap', 'round'); }
    else if (lk === 'midnight' && w >= 2.2 && w <= 7 && chroma(s) > .05 && !f && !e.getAttribute('data-k') && !e.id && !e.children.length && st.glow < 14 && !e.closest('[data-loop]')) { st.glow++; st.add.push([e, s, w]); } }
  const EDGE = { midnight: f => mix(f, '#c8f0ff', .45), chalk: f => mix(f, '#ffffff', .45), paper: f => mix(f, '#1c1408', .38) };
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
  const corner = (c, r) => { const s = (x, y, d) => `${uri(26, 26, `<path d='${d}' fill='none' stroke='${c}' stroke-width='2.4'/>`)} ${x} ${y}/26px 26px no-repeat`; return [s('left -1px', 'top -1px', `M1.2 22V${r}Q1.2 1.2 ${r} 1.200H22`), s('right -1px', 'top -1px', `M4 1.200H${26 - r}Q24.8 1.200 24.8 ${r}V22`), s('left -1px', 'bottom -1px', `M1.2 4V${26 - r}Q1.2 24.8 ${r} 24.8H22`), s('right -1px', 'bottom -1px', `M4 24.8H${26 - r}Q24.8 24.8 24.8 ${26 - r}V4`)].join(','); };
  const P = k => `html[data-lk=${k}][data-lk][data-lk][data-lk][data-lk] `, bar = b => `width:64px!important;height:6px!important;bottom:-7px!important;border-radius:0!important;background:${b} 0 0/64px 6px no-repeat!important`;
  const SHEET = {
    gold: P('gold') + `.panel:not(.bare){background:#fefdf9!important;border:1px solid rgba(60,46,16,.13)!important;border-radius:16px!important;outline:1px solid rgba(196,158,86,.45);outline-offset:-6px;box-shadow:0 14px 26px -20px rgba(32,24,8,.34)!important}` +
      P('gold') + `#title:after{width:56px!important;height:2px!important;background:linear-gradient(90deg,#a87d2f,#e6cd92 60%,rgba(230,205,146,0))!important}`,
    goldnight: P('goldnight') + `.panel:not(.bare){background:linear-gradient(90deg,rgba(236,206,138,0),rgba(236,206,138,.85) 50%,rgba(236,206,138,0)) 50% 0/62% 1.5px no-repeat,#1c1a16!important;border:1px solid rgba(214,180,108,.24)!important;border-radius:14px!important;box-shadow:0 14px 26px -20px #000!important}` +
      P('goldnight') + `#title:after{width:56px!important;height:2px!important;background:linear-gradient(90deg,#f0d79c,#b48a3c 60%,rgba(180,138,60,0))!important}`,
    midnight: P('midnight') + `.panel:not(.bare){background:${corner('#62cfff', 8)},#111c3c!important;border:1px solid rgba(98,207,255,.2)!important;border-radius:9px!important;box-shadow:0 0 18px -3px rgba(74,160,255,.22)!important}` +
      P('midnight') + `#title:after{width:72px!important;height:2px!important;background:linear-gradient(90deg,#62cfff 0 14px,transparent 14px 18px,#62cfff 18px 26px,transparent 26px 30px,rgba(98,207,255,.5) 30px,rgba(98,207,255,0))!important}`,
    chalk: P('chalk') + `.panel:not(.bare){background:#24372d!important;border:0 solid transparent!important;border-image:${uri(60, 60, `<g fill='none' stroke='#f1f5ec' stroke-linecap='round'><path d='M5 4.400Q18 2.600 31 3.800T56 3.600Q57.400 16 56.300 30T56.600 56Q44 57.300 29 56.200T3.900 56.500Q2.700 42 3.700 29T4.200 3.500' stroke-width='2' stroke-opacity='.62'/><path d='M8 5.200Q28 4.200 52 5M55 9Q55.800 30 55 51M51 55Q30 55.900 9 55M5.200 50Q4.300 28 5.100 9' stroke-width='.8' stroke-opacity='.4' stroke-dasharray='5 2.500 1.500 3'/></g>`)} 8 / 8px / 3px stretch!important;border-radius:6px!important;box-shadow:none!important}` +
      P('chalk') + `#title:after{${bar(uri(64, 6, "<path d='M2 3.500Q18 1.600 34 3T61 2.200M6 5Q26 3.800 48 4.700' fill='none' stroke='#f6b1a6' stroke-width='1.700' stroke-linecap='round'/>"))}}`,
    paper: P('paper') + `.panel:not(.bare){background:linear-gradient(225deg,rgba(214,194,152,0) 11px,rgba(140,108,56,.4) 11.500px,#f0e4c8 12.5px,#fbf3de 17px,rgba(251,243,222,0) 17.500px) 100% 0/26px 26px no-repeat,#fcf6e8!important;border:1px solid rgba(112,82,38,.34)!important;border-radius:4px!important;box-shadow:0 12px 22px -18px rgba(84,58,20,.55)!important}` +
      P('paper') + `#title:after{width:78px!important;height:9px!important;bottom:-3px!important;left:-3px!important;border-radius:3px 6px 4px 7px!important;background:rgba(250,206,74,.5)!important;z-index:-1!important}`
  };
  /* 表格：只換顏色和線的樣子，欄寬不動 */
  const TB = 'table.sbt.sbt.sbt.sbt ', tab = (k, th, td) => P(k) + TB + `th{${th}}` + P(k) + TB + `tr:nth-child(n+3) td{${td}}`;
  SHEET.gold += tab('gold', 'border-bottom:1.6px solid #c9a55c!important;box-shadow:0 2.5px 0 -1px #c9a55c', 'border-top-color:#efe6d2!important');
  SHEET.goldnight += tab('goldnight', 'color:#ecd29a!important;border-bottom:1.6px solid rgba(220,184,114,.7)!important', 'border-top-color:#3b3327!important');
  SHEET.midnight += tab('midnight', 'color:#a9e4ff!important;background:rgba(98,207,255,.11)!important;border-bottom:1.6px solid #62cfff!important', 'border-top-color:rgba(98,207,255,.2)!important');
  SHEET.chalk += tab('chalk', 'border-bottom:1.6px dashed #f6b1a6!important', 'border-top-style:dashed!important;border-top-color:rgba(241,245,236,.34)!important');
  SHEET.paper += tab('paper', 'border-bottom:1.6px solid #2a2520!important;box-shadow:inset 0 2.2px 0 #2a2520', 'border-top-color:#dccfae!important');
  let sh = null;
  const read = () => { const q = /[?&]look=(\w+)/.exec(location.search); if (q) return q[1]; try { const p = window.parent !== window && window.parent.document.documentElement; if (!p) return ''; const d = p.dataset.lk; if (d) return LK[d] ? d : ''; return p.classList.contains('gd') ? (p.classList.contains('gdK') ? 'goldnight' : 'gold') : ''; } catch (e) { return ''; } };
  function look(k) { k = LK[k] ? k : ''; if (k === lk) return; lk = k; K = LK[k]; CA.clear(); if (k) H.dataset.lk = k; else delete H.dataset.lk; if (!sh) { sh = document.createElement('style'); sh.id = 'lkCard'; document.head.appendChild(sh); } sh.textContent = SHEET[k] || ''; SB.themeApply && SB.themeApply(); }
  SB.setLook = look; const go = () => look(read()); go();
  try { if (window.parent !== window) new MutationObserver(go).observe(window.parent.document.documentElement, { attributes: true, attributeFilter: ['class', 'data-lk'] }); } catch (e) {}
})();
