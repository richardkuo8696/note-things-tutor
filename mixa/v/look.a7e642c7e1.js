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
   12/30 Richard：元件質感再大幅提升、增加色彩。根因有四個：①一塊顏色從頭到尾只有同一個色相的亮和暗（像老式按鈕，中間還有一道硬的分界線）②線和點是平的，沒有前後 ③沒上色的方塊一律灰白 ④卡片底是一片空白。
     做法：jewel()＝同一個顏色往隔壁色相走一點（藍→天藍、橘→金橘、綠→翠綠、紫→玫紫），名字還是那個顏色；
           曲線沿著走有色彩變化、背後一圈光；點是有光的小球；灰白方塊帶邊框的顏色；卡片兩個角有很淡的色光。
     光和影子是多出來的形狀（data-glow，也標 data-own、data-noink）：本尊怎麼動，MutationObserver 就照抄，所以變形、描線、live 滑動都貼著走。換圖變形（data-flow）時先不見，變完淡入。
   12/30 晚 Richard：「有顏色的元素外面可以增加一些發光的光暈」「再增加一些液態玻璃的效果」。光暈（HALO、lit）取代影子；玻璃（glass、face、lip）照定案樣本：外緣深一圈、裡面一條亮邊、面是透的，不蓋白霧。
   原本的顏色留在 data-f0／data-s0，標註層要問「這塊是什麼顏色」時用 SB.inkOf(e, 'fill')。
   檢查：node mixa/test/looks.js */
(function () {
  if (!window.SB || !window.__dark || !__dark.parse) return;
  const H = document.documentElement, { parse, toLab, toRgb } = __dark, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const hex = q => '#' + q.map(x => x.toString(16).padStart(2, '0')).join('');
  /* L 亮度、C 濃度：t 字、f 色塊、s 線；warm＝灰階帶一點底色 [a,b]；card＝卡片底色（字的白邊要一樣） */
  const DK = L => L, LK = {
    gold: { t: L => Math.min(L, .55), f: L => L > .8 ? L : L * .99, s: L => L > .8 ? L : L * .98, C: 1.14, warm: [.002, .008], card: '#fffefb', grid: '#efe6d2', rx: 1 },
    goldnight: { t: DK, f: L => L > .55 ? .585 : L, s: DK, C: 1.08, warm: [.003, .012], card: '#1c1a17', grid: '#3b3327', rx: 0.7 },
    midnight: { t: L => Math.max(L, .8), f: L => L > .55 ? .53 : L, s: L => Math.max(L, .76), C: 1.2, warm: [-.008, -.028], card: '#111b38', grid: '#22406e', rx: 0.3 },
    chalk: { t: L => Math.max(L, .84), f: L => L > .55 ? .56 : L, s: L => Math.max(L, .82), C: .88, warm: [-.006, .012], card: '#24372d', grid: '#4c6757', rx: 0.4 },
    paper: { t: L => Math.min(L, .47), f: L => L > .8 ? L * .985 : Math.min(L, .53), s: L => L > .8 ? L * .95 : Math.min(L, .5), C: 1, warm: [.003, .018], card: '#fcf6e8', grid: '#c6d2e4', rx: 0.3 }
  };
  let lk = '', K = null; const CA = new Map();
  const tone = (c, role) => { if (!c) return c; const key = role + c; let r = CA.get(key); if (r !== undefined) return r; r = c; const v = parse(c);
    if (v && v[3] > 0) { const [L, a, b] = toLab(v[0], v[1], v[2]), C = Math.hypot(a, b), k = cl((C - .02) / .035); if (!(role === 't' && L > .97)) {
      const h = Math.atan2(b, a), yl = role === 't' ? 0 : Math.max(cl(1.5 - Math.abs(h - 1.72) / .32), .3 * cl(1.6 - Math.abs(h - .82) / .3)) /* 橘色也留一點亮度 */, L1 = K[role](L), L2 = L + ((L1 < L ? Math.min(L, L1 + .17 * yl) : L1) - L) * k /* 黃色不能壓太深，會變成咖啡色 */, C2 = C * (1 + (K.C - 1) * k), n = 1 - k, w = role === 'f' && L > .985 ? .45 : 1, A = Math.cos(h) * C2 + K.warm[0] * n * w, B = Math.sin(h) * C2 + K.warm[1] * n * w, q = toRgb(L2, Math.hypot(A, B), Math.atan2(B, A)); r = v[3] < 1 ? `rgba(${q.join(',')},${v[3]})` : hex(q); } }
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
  /* 同一個顏色往隔壁色相走：a>0 亮的那頭、a<0 深的那頭。色相角度→亮的時候轉幾度；不會轉到別的顏色 */
  const TURN = [[0, 10], [28, 9], [50, 15], [85, 8], [110, 8], [150, -12], [195, 10], [235, -12], [262, -20], [290, 10], [310, 18], [340, 12], [360, 10]];
  const jewel = (c, a, l) => { const v = parse(c), [L, x, y] = toLab(v[0], v[1], v[2]), C = Math.hypot(x, y); if (C < .025) return mix(c, a > 0 ? '#ffffff' : '#000000', Math.abs(l) * 1.4); const d = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360; let t = 0; for (let i = 1; i < TURN.length; i++) if (d <= TURN[i][0]) { const [p, q] = TURN[i - 1], [r, w] = TURN[i]; t = q + (w - q) * (d - p) / (r - p); break; } return hex(toRgb(cl(L + l), C * (a > 0 ? 1.02 : 1), (d + t * a) * Math.PI / 180)); };
  const lg = (d, id, x2, y2, S, ex) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2, y2, ...ex }, d); S.forEach(([o, c, k]) => el('stop', { offset: o, 'stop-color': c, ...(k == null ? {} : { 'stop-opacity': k }) }, g)); return g; };
  /* 色塊：有顏色的玻璃。左上進光亮，中間偏下最深，光穿過去後在右下角又亮回來（同色系的亮，不是蓋一層白，蓋白會變毛玻璃） */
  const face = (up, dn) => (d, id, c) => lg(d, id, .3, 1, [[0, jewel(c, 1, up)], [.24, jewel(c, .45, up * .42)], [.5, c], [.7, jewel(c, -.22, -dn * .6)], [.84, jewel(c, -.1, -dn * .3)], [1, jewel(c, .18, up * .4)]]);
  /* 色塊的邊：玻璃邊緣光折掉了，比面深一圈；亮邊另外畫在裡面（glass） */
  const lip = (hi, k, dn) => (d, id, c) => lg(d, id, .6, 1, [[0, jewel(c, .4, -dn * .4)], [.5, jewel(c, -.5, -dn)], [1, jewel(c, -.3, -dn * .7)]]);
  /* 框線：環形的兩處亮（和主按鈕那圈一樣），亮的地方換到隔壁色 */
  const rim = (hi, k, dn) => (d, id, c) => lg(d, id, 1, 1, [[0, jewel(c, 1, .05)], [.18, mix(jewel(c, 1, .08), hi, k)], [.42, c], [.6, jewel(c, -.6, -dn)], [.82, mix(jewel(c, 1, .06), hi, k * .8)], [1, c]]);
  /* 灰白、淡色的方塊和圓：帶一點邊框的顏色。key 是「底色-邊色」 */
  const pale = (up, a, b) => (d, id, c, e) => lg(d, id, .35, 1, [[0, mix(mix(c, up, .7), e || c, a * .3)], [.5, mix(c, e || c, a)], [1, mix(c, e || c, b)]]);
  /* 曲線：沿著整張圖從左到右換色（用圖的座標，水平線、垂直線也畫得出來） */
  const vein = (a, b) => (d, id, c, e, s) => { const v = (s.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), W = v.length === 4 && v.every(isFinite) ? v : [0, 0, 800, 500]; lg(d, id, 0, 0, [[0, jewel(c, -.7, -a)], [.45, c], [1, jewel(c, 1.1, b)]], { gradientUnits: 'userSpaceOnUse', x1: W[0] + W[2] * .06, y1: W[1] + W[3] * .9, x2: W[0] + W[2] * .94, y2: W[1] + W[3] * .1 }); };
  /* 小球：左上一點光 */
  const orb = (hi, k, dn) => (d, id, c) => { const g = el('radialGradient', { id, cx: .5, cy: .5, r: .56, fx: .34, fy: .28 }, d); [[0, mix(jewel(c, 1, .1), hi, k)], [.32, jewel(c, 1, .05)], [.7, c], [1, jewel(c, -.6, -dn)]].forEach(([o, s]) => el('stop', { offset: o, 'stop-color': s }, g)); };
  /* 半透明的面積：上面濃、下面淡 */
  const veil = (d, id, c) => lg(d, id, .15, 1, [[0, jewel(c, 1, .04), 1], [.5, c, .82], [1, c, .5]]);
  const TEX = {
    gold: { n: pale('#ffffff', .07, .17), f: face(.085, .05), l: lip('#ffffff', .5, .07), r: rim('#ffffff', .45, .06), s: vein(.05, .06), o: orb('#ffffff', .6, .07), a: veil },
    goldnight: { n: pale('#3a352b', .1, .24), f: face(.08, .1), l: lip('#fff4d6', .45, .1), r: rim('#fff4d6', .5, .12), s: vein(.05, .06), o: orb('#fffaf0', .65, .14), a: veil },
    midnight: { n: pale('#24386e', .1, .26), f: face(.09, .1), l: lip('#e6f8ff', .55, .1), r: rim('#f0fbff', .55, .12), s: vein(.06, .05), o: orb('#ffffff', .75, .16), a: veil },
    chalk: { n: pale('#34503f', .06, .16), a: veil,
      f: (d, id, c) => { const p = el('pattern', { id, width: 64, height: 64, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 64, height: 64, fill: mix(c, K.card, .16) }, p); el('path', { d: SWEEP, stroke: mix(c, '#ffffff', .22), 'stroke-width': 2.2, 'stroke-opacity': .3, fill: 'none' }, p); el('path', { d: GRIT2, stroke: K.card, 'stroke-width': 1, 'stroke-opacity': .55, fill: 'none' }, p); },
      s: (d, id, c) => { const p = el('pattern', { id, width: 48, height: 48, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 48, height: 48, fill: c }, p); el('path', { d: GRIT, stroke: K.card, 'stroke-width': .9, 'stroke-opacity': .62, 'stroke-linecap': 'round', fill: 'none' }, p); } },
    paper: { n: pale('#fffdf6', .08, .19), o: orb('#fff8e6', .4, .06), a: veil, f: (d, id, c) => { const p = el('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse' }, d); el('rect', { width: 7, height: 7, fill: c }, p); el('path', { d: 'M1.5 1.75h.01M5 5.25h.01', stroke: mix(c, K.card, .34), 'stroke-width': 1.7, 'stroke-linecap': 'round' }, p); }, r: rim('#fffaf0', .35, .07) }
  };
  const defsOf = s => { if (s.__lkd) return s.__lkd; let d = [...s.children].find(c => c.tagName === 'defs'); if (!d) { d = el('defs', {}); s.insertBefore(d, s.firstChild); } d.__ids = new Set(); return s.__lkd = d; };
  const tex = (s, kind, c, e) => { const T = TEX[lk][kind]; if (!T || !/^#[0-9a-f]{6}$/.test(c)) return c; if (!/^#[0-9a-f]{6}$/.test(e || '')) e = ''; const id = 'lk' + kind + '-' + lk + '-' + c.slice(1) + e.slice(1), d = defsOf(s); if (!d.__ids.has(id)) { if (d.__ids.size > 40) return c; d.__ids.add(id); T(d, id, c, e, s); } return `url(#${id})`; };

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
    const lgE = tx || !SOLID.test(t) || big(e), f = at('fill', tx ? 't' : lgE ? 'f' : 's'); let s = '';   /* 箭頭頭、小圓點跟著線的顏色走，不當成色塊 */
    if (tx) { const h = e.getAttribute('stroke'); if (h && h !== 'none' && h[0] !== 'u') { const v = parse(e.getAttribute('fill') || ''), l = v ? toLab(v[0], v[1], v[2])[0] : .5; if (toLab(...parse(K.card))[0] < .5 ? l > .5 : l < .9) e.setAttribute('stroke', K.card); }   /* 字的外框要跟卡片同色 */ if (lk === 'paper' && ![...e.children].some(c => /^tspan$/i.test(c.tagName)) && !e.style.fontFamily && DIGIT.test(e.textContent.trim())) e.style.fontFamily = 'KaTeX_Main,Georgia,serif'; }
    else { const g0 = e.getAttribute('stroke'); if (g0 && num(e, 'stroke-width') <= 1.6 && !f && faint(g0)) e.setAttribute('stroke', s = K.grid); else s = at('stroke', 's'); }
    if (t === 'rect' && K.rx !== 1 && e.getAttribute('rx') && svg) { const x = num(e, 'rx'); if (x > 1 && !e.getAttribute('data-knob')) e.setAttribute('rx', +(x * K.rx).toFixed(1)); }
    if (t === 'circle' && svg && !st.plain) badge(e);
    if (t === 'stop') at('stop-color', 'f');
    const y = e.getAttribute('style'); if (y && /#|rgb|hsl/i.test(y)) { const n = css(y, e.style && parseFloat(e.style.width) <= 20); if (n !== y) e.setAttribute('style', n); }
    if (/^(animate|set)$/i.test(t) && /^(fill|stroke)$/.test(e.getAttribute('attributeName'))) for (const a of ['values', 'from', 'to']) { const v = e.getAttribute(a); if (v) e.setAttribute(a, v.split(';').map(x => /^\s*(#|rgb|hsl)/.test(x) ? tone(x.trim(), e.getAttribute('attributeName') === 'fill' ? (TXT.test(e.parentNode.tagName) ? 't' : 'f') : 's') : x).join(';')); }
    if (!svg || st.plain || tx) return;
    const anim = [...e.children].some(c => /^(fill|stroke)$/.test(c.getAttribute('attributeName') || ''));
    /* 字的襯底：跟卡片同色，留一點透，卡片角落的色光才不會被切出一塊方的 */
    if (t === 'rect' && f && !s && !anim && num(e, 'height') < 44 && !e.getAttribute('fill-opacity') && near(f)) { e.setAttribute('fill', K.card); e.setAttribute('fill-opacity', .8); return; }
    /* 題目卡（ask）的顏色由外觀的樣式表整套決定，影子跟不上，不加 */ const fo = e.getAttribute('fill-opacity') || 1, own = !!e.closest('[data-own],[data-loop],[data-late],[data-k="ask:b"]'), put = (a, k, c, x) => { const u = tex(svg, k, c, x); if (u === c) return false; e.setAttribute(a === 'fill' ? 'data-f0' : 'data-s0', c); e.setAttribute(a, u); return true; };
    if (f && !anim && lgE && SOLID.test(t) && chroma(f) > .05) {
      if (fo > .5) { put('fill', 'f', f); if (!s && !e.getAttribute('stroke') && t !== 'path') { const T = TEX[lk]; if (T.l) { e.setAttribute('data-s0', f); e.setAttribute('stroke', tex(svg, 'l', f)); e.setAttribute('stroke-width', 1.4); } else { const c = EDGE[lk](f); e.setAttribute('stroke', c); e.setAttribute('stroke-width', 1.2); } } if (!own && (t !== 'path' || boxy(e)) && thick(e)) st.sh.push([e, f]); }
      else if (fo > .08 && !own) put('fill', 'a', f); }
    /* 灰色的長條、方塊：同樣是玻璃，只是不發光 */
    if (f && !s && !anim && !own && t === 'rect' && lgE && fo > .5 && TEX[lk].f && thick(e) && chroma(f) >= 0 && chroma(f) <= .05 && !e.getAttribute('stroke')) { const v = parse(f), L = toLab(v[0], v[1], v[2])[0]; if (L > .42 && L < .8) { put('fill', 'f', f); e.setAttribute('data-s0', f); e.setAttribute('stroke', TEX[lk].l ? tex(svg, 'l', f) : EDGE[lk](f)); e.setAttribute('stroke-width', 1.4); st.sh.push([e, f, true]); } }
    /* 小圓點：有光的小球（半透明的光圈不算） */
    if (f && !anim && t === 'circle' && !lgE && num(e, 'r') >= 3 && chroma(f) > .05 && fo > .5) put('fill', 'o', f);
    /* 有底色的方塊、圓：外框換成金屬邊，底帶一點邊的顏色 */
    if (s && !anim && (t !== 'path' || boxy(e)) && lgE && SOLID.test(t) && TEX[lk].n && f && num(e, 'stroke-width') <= 7 && !e.getAttribute('stroke-dasharray')) { const cs = chroma(s), cf = chroma(f), v = parse(f), Lf = v ? toLab(v[0], v[1], v[2])[0] : 0, Lk = toLab(...parse(K.card))[0];
      if (fo > .5 && cf >= 0 && cf <= .05 && Math.abs(Lf - Lk) < .16) { put('fill', 'n', f, cs > .05 && !e.closest('[data-k="ask:b"]') ? s : TINT[lk]); if (!own && thick(e)) st.sh.push([e, s, cs <= .05]); if (cs >= 0 && cs <= .05 && faintB(s)) e.setAttribute('stroke', mix(s, TINT[lk], .34)); }
      if (cs > .05 && num(e, 'stroke-width') >= 1.2 && TEX[lk].r) put('stroke', 'r', s); return; }
    const w = num(e, 'stroke-width'); if (!s || anim || !LINE.test(t) || w < 1.8 || chroma(s) < 0) return;
    if (lk === 'chalk') { put('stroke', 's', s); if (!e.getAttribute('stroke-linecap')) e.setAttribute('stroke-linecap', 'round'); }
    else { if (lk === 'paper' && !e.getAttribute('stroke-linecap') && !e.getAttribute('stroke-dasharray')) e.setAttribute('stroke-linecap', 'round');
      if (chroma(s) > .05 && !f && !e.getAttribute('stroke-dasharray')) { const live = e.closest('[data-live]'); if (TEX[lk].s && (live ? /^(cu|da)/.test(e.getAttribute('data-q') || '') : bent(e))) put('stroke', 's', s); if (w >= 2.2 && w <= 7 && !own) st.glow.push([e, s, w]); } } }
  /* 曲線才換色；直線、箭頭桿留單色，箭頭頭才接得上 */
  const bent = e => { const d = e.getAttribute('d') || e.getAttribute('points') || ''; return d.length > 60 && (/[CQSAcqsa]/.test(d) || (d.match(/-?\d*\.?\d+/g) || []).length > 14); };
  const near = c => { const v = parse(c), k = parse(K.card); return v && v[3] > .5 && Math.abs(v[0] - k[0]) + Math.abs(v[1] - k[1]) + Math.abs(v[2] - k[2]) < 34; };
  /* 太扁的、半透明的不加影子 */
  const thick = e => !(+(e.getAttribute('opacity') || 1) < .95) && (e.tagName !== 'rect' || num(e, 'height') >= 14 && num(e, 'width') >= 14);
  /* 直線圍成的一塊（梯形、階梯）也當方塊 */
  const boxy = e => { const d = e.getAttribute('d') || ''; return d.length < 160 && /z\s*$/i.test(d) && (d.match(/m/gi) || []).length === 1; };
  const faintB = c => { const v = parse(c); return v && toLab(v[0], v[1], v[2])[0] > .3; };
  /* 沒有顏色的方塊帶一點這個色 */
  const TINT = { gold: '#5b7fd4', goldnight: '#d6ae62', midnight: '#5fb4ff', chalk: '#cfe6c8', paper: '#4a6fae' };
  /* 光暈（12/30 Richard：「有顏色的元素外面可以增加一些發光的光暈」）：同一個顏色一圈一圈疊，裡面密、外面疏，看起來是連續淡出去的；圈數太少會看到一階一階，只有一圈會像螢光筆。[伸出去幾點, 全部多濃, 幾圈] */
  /* 12/30 19:25 Richard：「這個光暈也太大了吧」。原因：伸出去的距離是固定的點數，小圖（電路、邏輯閘）放大兩倍時光也跟著放大，線卻很細。現在線的光照線寬算、方塊的光照圖的大小算，只貼著一圈。[方塊伸出去幾點, 線的光是線寬的幾倍, 全部多濃, 幾圈] */
  const HALO = { gold: [8, 1.2, .42, 7], goldnight: [10, 1.5, .5, 8], midnight: [10, 1.5, .56, 8], chalk: [8, 1.3, .4, 7], paper: [7.5, 1.15, .38, 7] };
  /* 光的顏色：同一個色相，拉到夠鮮。照抄本尊的淡藍，在深色底會變成灰霧 */
  const LUM = { gold: [.7, .15], goldnight: [.66, .16], midnight: [.64, .19], chalk: [.74, .13], paper: [.68, .13] };
  const lit = c => { const v = parse(c), [, x, y] = toLab(v[0], v[1], v[2]), [L, C] = LUM[lk]; return hex(toRgb(L, Math.max(C, Math.min(.2, Math.hypot(x, y))), Math.atan2(y, x))); };
  /* 玻璃的光（照定案樣本）：左上一道亮邊、右下弱一點，中間透明；亮邊兩側帶一點冷、暖色（色散）。面上只有上緣一層薄光、底下一點透過來的光。k＝邊多亮、m＝面多亮 */
  const GLASS = { gold: [1, .3], goldnight: [.8, .13], midnight: [.9, .14], chalk: [.6, .08], paper: [.85, .2] };
  const sheen = (d, k, m) => { lg(d, 'lkGe', 1, 1, [[0, '#ffffff', k], [.14, '#ffffff', k * .85], [.24, '#cfe9ff', k * .4], [.4, '#ffffff', k * .06], [.62, '#ffffff', k * .05], [.78, '#ffe6cc', k * .3], [.88, '#ffffff', k * .62], [1, '#ffffff', k * .7]]); lg(d, 'lkGf', .12, 1, [[0, '#ffffff', m], [.2, '#ffffff', m * .42], [.44, '#ffffff', 0], [1, '#ffffff', 0]]); };
  /* 方塊的亮邊往裡縮一點：外面一圈深、裡面一條亮，才有玻璃的厚度 */
  function glass(e) { const s = e.ownerSVGElement, d = s && defsOf(s); if (!d) return; if (!d.__ids.has('lkG')) { d.__ids.add('lkG'); sheen(d, ...GLASS[lk]); }
    const k = num(e, 'stroke-width') / 2 + .6, inset = e.tagName === 'rect' && !e.querySelector('animate') ? g => { const w = num(e, 'width'), h = num(e, 'height'), i = Math.min(k, w / 2, h / 2), rx = num(e, 'rx'); for (const [a, v] of [['x', num(e, 'x') + i], ['y', num(e, 'y') + i], ['width', w - 2 * i], ['height', h - 2 * i], ['rx', Math.max(0, rx - i)]]) g.setAttribute(a, +v.toFixed(2)); g.removeAttribute('ry'); } : e.tagName === 'circle' && !e.querySelector('animate') ? g => g.setAttribute('r', Math.max(0, num(e, 'r') - k).toFixed(2)) : null;
    shadow(e, [{ fill: 'url(#lkGf)', stroke: 'url(#lkGe)', 'stroke-width': 1.4, 'fill-opacity': 1, 'stroke-opacity': 1 }], true, inset); }
  /* 光和影子照抄本尊的一切變化 */
  const SKIP = /^(id|class|data-.*|marker-.*|stroke|fill|stroke-width|stroke-opacity|fill-opacity|filter)$/;
  /* sets：每一圈的樣子。好幾圈包成一組，移動只改組，淡入也只有一個動畫。透明度要給每一圈：給整組的話，每一格都要另開一張暫存圖來合成，滑動的圖會變慢 */
  const GRP = /^(transform|style)$/;
  function shadow(e, sets, at, fix) { const c0 = e.cloneNode(true); [...c0.attributes].forEach(a => { if (/^(id|class|data-.*|marker-.*|transform|style)$/.test(a.name)) c0.removeAttribute(a.name); }); [...c0.children].forEach(c => { c.removeAttribute('id'); if (/^(fill|stroke|stroke-width)$/.test(c.getAttribute('attributeName') || '')) c.remove(); });
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); for (const k of ['data-glow', 'data-own', 'data-noink', 'aria-hidden']) g.setAttribute(k, k === 'aria-hidden' ? 'true' : 1);
    const put = (q, n) => { const v = e.getAttribute(n); if (v == null) q.removeAttribute(n); else if (q.getAttribute(n) !== v) q.setAttribute(n, v); if (n === 'style' && q === g) { const o = g.style.opacity; if (o !== '') { g.style.opacity = ''; } for (const r of R) if (r.style.opacity !== o) r.style.opacity = o; } }, R = [];
    sets.forEach((set, i) => { const r = i ? c0.cloneNode(true) : c0; for (const k in set) r.setAttribute(k, set[k]); if (fix) fix(r); g.appendChild(r); R.push(r); }); for (const n of ['transform', 'style']) if (e.hasAttribute(n)) put(g, n); e.parentNode.insertBefore(g, at === true ? e.nextSibling : at || e);
    new MutationObserver(M => { const N = new Set(); for (const m of M) if (!SKIP.test(m.attributeName)) N.add(m.attributeName); if (!N.size) return; let geo = false; for (const n of N) if (GRP.test(n)) put(g, n); else { geo = true; for (const r of R) put(r, n); } if (fix && geo) for (const r of R) fix(r); }).observe(e, { attributes: true }); }
  const EDGE = { gold: f => mix(f, '#5a3f10', .3), goldnight: f => mix(f, '#f0d79c', .3), midnight: f => mix(f, '#c8f0ff', .45), chalk: f => mix(f, '#ffffff', .45), paper: f => mix(f, '#1c1408', .38) };
  /* 真實顏色的圖（realc）：顏色有意義，不換色也不轉色相，只加上緣亮、下緣沉的光影 */
  const REAL = { f: (d, id, c) => lg(d, id, .4, 1, [[0, jewel(c, .001, .065)], [.5, c], [1, jewel(c, -.001, -.055)]]), o: (d, id, c) => { const g = el('radialGradient', { id, cx: .5, cy: .5, r: .58, fx: .34, fy: .28 }, d); [[0, mix(c, '#ffffff', .5)], [.35, jewel(c, .001, .04)], [.75, c], [1, jewel(c, -.001, -.07)]].forEach(([o, q]) => el('stop', { offset: o, 'stop-color': q }, g)); } };
  function real(r) { const n = [...r.querySelectorAll('rect,circle,ellipse,polygon')]; if (n.length > 160) return; const same = {}; n.forEach(e => { const k = e.getAttribute('width') + '|' + e.getAttribute('height'); if (e.tagName === 'rect') same[k] = (same[k] || 0) + 1; }); for (const e of n) { if (e.tagName === 'rect' && same[e.getAttribute('width') + '|' + e.getAttribute('height')] > 24 /* 棋盤那種鋪滿的格子 */ || num(e, 'r') > 60) continue; const c = e.getAttribute('fill'), t = e.tagName, w = t === 'rect' ? num(e, 'width') : 0, h = t === 'rect' ? num(e, 'height') : 0; if (!/^#[0-9a-f]{6}$/i.test(c || '') || e.closest('defs,marker,mask,clipPath,pattern,[data-loop],[data-late]') || (e.getAttribute('fill-opacity') || 1) < .7 || [...e.children].some(k => k.getAttribute('attributeName') === 'fill')) continue; const v = parse(c), L = toLab(v[0], v[1], v[2])[0]; if (L < .22 || L > .97 || t === 'rect' && (w < 14 || h < 10 || w * h > 90000) || t === 'polygon' && !big(e)) continue;
    const s = e.ownerSVGElement, k = t === 'circle' && num(e, 'r') < 16 ? 'o' : 'f', id = 'lkR' + k + c.slice(1).toLowerCase(), d = s && defsOf(s); if (!d || num(e, 'r') && num(e, 'r') < 3) continue; if (!d.__ids.has(id)) { if (d.__ids.size > 40) return; d.__ids.add(id); REAL[k](d, id, c.toLowerCase()); } e.setAttribute('data-f0', c); e.setAttribute('fill', `url(#${id})`); } }
  function walk(e, svg, st) { if (e.nodeType !== 1) return; const c = e.classList, t = e.tagName; if (c && (c.contains('realc') || c.contains('artc') || c.contains('kinph') || c.contains('kinhost') || c.contains('katex'))) { if (c.contains('katex') && e.style.color) one(e, null, st); if (c.contains('realc')) real(e); return; }
    if (/^(img|image|video|canvas|mask|clipPath)$/i.test(t)) return; if (t === 'svg' && !svg) svg = e;
    if (t === 'defs' || t === 'marker' || t === 'pattern') { const p = st.plain; st.plain = true; one(e, svg, st); [...e.children].forEach(k => walk(k, svg, st)); st.plain = p; return; }
    one(e, svg, st); for (let k = e.firstElementChild; k; k = k.nextElementSibling) walk(k, svg, st); }
  function dress(n) { if (!lk || !n || n.nodeType !== 1) return n; try { const st = { plain: false, glow: [], sh: [] }; walk(n, n.ownerSVGElement || null, st);
    const [R0, K0, A, N] = HALO[lk], H = st.sh.filter(q => !q[2]), cnt = st.glow.length + H.length, m0 = cnt > 16 ? 4 : cnt > 8 ? 5 : cnt > 5 ? N - 2 : N, /* 兩段線頭尾相接：接的地方不加圓頭，不然光會疊成一團 */ ends = new Map(st.glow.map(([e]) => { try { const n = e.getTotalLength(), k = q => Math.round(q.x) + ',' + Math.round(q.y); return [e, n ? [k(e.getPointAtLength(0)), k(e.getPointAtLength(n))] : []]; } catch (_) { return [e, []]; } })), joined = e => st.glow.some(([o]) => o !== e && o.parentNode === e.parentNode && ends.get(o).some(q => ends.get(e).includes(q))), first = new Map(), under = e => { const q = e.parentNode; if (!first.has(q)) { let a = e; for (const [x] of H) if (x.parentNode === q && x.compareDocumentPosition(a) & 4) a = x; first.set(q, a); } return first.get(q); }, /* 光一律墊在同一組所有方塊底下，才不會染到隔壁那塊 */ halo = (e, c, w, fix) => { const live = e.closest('[data-live]'), m = live ? Math.min(m0, 6) : m0, t = e.tagName, sz = t === 'rect' ? Math.min(num(e, 'width'), num(e, 'height')) / 30 : t === 'circle' ? num(e, 'r') / 18 : 1, vb = ((e.ownerSVGElement && e.ownerSVGElement.getAttribute('viewBox')) || '').split(/[\s,]+/)[2] / 900 || 1, R = w ? Math.max(5.5 * Math.max(.45, Math.min(1, vb)), Math.min(7, w * K0)) : R0 * Math.max(.5, Math.min(1, sz)) * Math.max(.45, Math.min(1, vb)), h = lit(c), at = w ? e : under(e), Q = []; for (let i = m; i > 0; i--) Q.push({ fill: 'none', stroke: h, 'stroke-width': +(w + 2 * R * Math.pow(i / m, 1.15)).toFixed(1), 'stroke-opacity': +(A / m * (2.05 - 2 * (i - .5) / m)).toFixed(3), 'stroke-linecap': w && joined(e) ? 'butt' : 'round', 'stroke-linejoin': 'round' }); shadow(e, Q, at, fix); };
    if (st.glow.length <= 14) for (const [e, s, w] of st.glow) halo(e, s, w);
    if (H.length <= 24) { const seen = new Set(), X = (e, a) => num(e, a); for (const [e, c] of H) { if (seen.has(e)) continue; let z = e, w = X(e, 'width'); if (e.tagName === 'rect' && !e.firstElementChild) for (const [o, c2] of H) if (o !== e && o.tagName === 'rect' && !o.firstElementChild && c2 === c && o.parentNode === e.parentNode && Math.abs(X(o, 'x') - X(z, 'x') - X(z, 'width')) < 2 && Math.abs(X(o, 'y') - X(e, 'y')) < .5 && Math.abs(X(o, 'height') - X(e, 'height')) < .5) { seen.add(o); w = X(o, 'x') + X(o, 'width') - X(e, 'x'); z = o; } /* 緊接著的同色格子算一條，接縫才不會多亮一團 */ halo(e, c, 0, z === e ? null : g => g.setAttribute('width', w)); } }
    if (st.sh.length <= 60) for (const [e] of st.sh) glass(e);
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
    gold: { a1: 'rgba(86,140,240,.13)', a2: 'rgba(255,158,92,.14)', core: '#fefdf9', ring: '#8d6a2c,#e9cf95 9%,#fff3d2 15%,#d2ac62 24%,#a07a35 38%,#d9b873 50%,#fdeec7 60%,#c59c4e 70%,#94702f 84%,#8d6a2c', halo: 'rgba(176,138,66,.36)', glare: 'rgba(236,206,138,.2)', glint: '#fffaf0', plate: 'linear-gradient(180deg,#2d2921,#131210)', on: '#f4e0b2', r: 18, sh: '0 16px 28px -20px rgba(32,24,8,.4)' },
    goldnight: { a1: 'rgba(96,110,220,.13)', a2: 'rgba(226,158,70,.13)', core: 'linear-gradient(180deg,#1f1c18,#191714)', ring: '#6f5321,#e9cf95 9%,#fff3d2 15%,#d2ac62 24%,#6f5321 38%,#c9a861 50%,#fdeec7 60%,#b48a3c 70%,#5e461b 84%,#6f5321', halo: 'rgba(224,194,130,.3)', glare: 'rgba(240,218,168,.13)', glint: '#fff8e6', plate: 'linear-gradient(180deg,#2b2821,#0c0b0a)', on: '#f4e0b2', r: 18, sh: '0 16px 28px -20px #000' },
    midnight: { a1: 'rgba(140,84,255,.2)', a2: 'rgba(40,190,255,.15)', core: 'linear-gradient(180deg,#132045,#0f1a36)', ring: '#2d6fd0,#9fe6ff 12%,#e3f8ff 17%,#5fbfff 30%,#2a63c4 45%,#7fd8ff 58%,#d6f4ff 64%,#4a93ff 78%,#2d6fd0', halo: 'rgba(98,207,255,.36)', glare: 'rgba(98,180,255,.2)', glint: '#ffffff', plate: 'linear-gradient(180deg,#16244c,#070d20)', on: '#a9e4ff', r: 18, sh: '0 0 22px -4px rgba(74,160,255,.32)' },
    chalk: { a1: 'rgba(120,190,220,.09)', a2: 'rgba(246,200,130,.09)', core: '#24372d', ring: '#7d857f,#e4e9e4 10%,#ffffff 15%,#b3bbb5 26%,#747c76 40%,#c6cdc7 52%,#f7faf7 61%,#a2aaa4 74%,#6c746e 87%,#7d857f', halo: 'rgba(246,177,166,.42)', glare: 'rgba(241,245,236,.075)', glint: '#ffffff', plate: 'linear-gradient(180deg,#2b4035,#131d17)', on: '#f8c4bb', r: 12, bw: 3, sh: '0 14px 26px -20px rgba(0,0,0,.8)' },   /* 黑板的鋁框 */
    paper: { a1: 'rgba(70,120,190,.1)', a2: 'rgba(222,120,70,.12)', core: '#fcf6e8', ring: '#7a5a24,#dcc08a 11%,#fff4d4 16%,#c29a50 28%,#7a5a24 43%,#cfae6d 55%,#f8e7bf 63%,#ae8640 76%,#6d4f1e 89%,#7a5a24', halo: 'rgba(43,84,144,.3)', glare: 'rgba(255,255,255,.55)', glint: '#fffdf5', plate: 'linear-gradient(180deg,#34609f,#1c3c6d)', on: '#fdf7e8', r: 9, sh: '0 14px 24px -18px rgba(84,58,20,.6)', ex: 'linear-gradient(225deg,rgba(214,194,152,0) 11px,rgba(140,108,56,.4) 11.500px,#f0e4c8 12.5px,#fbf3de 17px,rgba(251,243,222,0) 17.500px) 100% 0/26px 26px no-repeat padding-box,' }   /* 黃銅包邊，保留摺角 */
  };
  const cg = c => `conic-gradient(from 215deg,${c}) border-box`, solid = c => (/gradient/.test(c) ? c : `linear-gradient(${c},${c})`);
  /* 底卡的顏色：左下和右上各帶一點色，直接調進底色，只鋪一層。疊兩層圓形漸層時，圖每動一格就要整張重算，換圖的格數少一成多 */
  const over = (rgba, c) => { const a = rgba.match(/[\d.]+/g).map(Number); return mix(c, '#' + a.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), a[3]); };
  const face2 = m => { const h = m.core.match(/#[0-9a-f]{6}/gi), lo = h[h.length - 1], hi = h[0], md = h.length > 1 ? mix(lo, hi, .5) : lo; return `linear-gradient(to top right,${over(m.a1, lo)},${over(m.a1.replace(/[\d.]+\)$/, v => parseFloat(v) * .35 + ')'), md)} 22%,${md} 45%,${md} 58%,${over(m.a2.replace(/[\d.]+\)$/, v => parseFloat(v) * .35 + ')'), md)} 80%,${over(m.a2, hi)})`; };
  const card = k => { const m = MET[k], b = m.bw || 2; return P(k) + `.panel:not(.bare){border:${b}px solid transparent!important;border-image:none!important;border-radius:${m.r}px!important;outline:1px solid ${m.halo};outline-offset:3.500px;box-shadow:${m.sh}!important;background:linear-gradient(90deg,transparent,${m.glint} 50%,transparent) 24% 0/130px ${b}px no-repeat border-box,radial-gradient(50% 100% at 50% 0,${m.glare},transparent) 50% 0/84% 84px no-repeat padding-box,${m.ex || ''}${face2(m)} padding-box,${cg(m.ring)}!important}` +
    P(k) + '.panel.zoom.zoom{outline:none}' +
    /* 小標題：騎在卡片上緣的金屬名牌，做法和主按鈕一樣。以前是貼著卡片外面的一行灰字，和上面的標題擠成一團 */
    P(k) + `.panel .cap{left:20px!important;top:-20px!important;box-sizing:border-box;height:34px;max-width:calc(100% - 40px);padding:0 16px!important;line-height:30.500px;border:1.75px solid transparent;border-radius:17px;overflow:hidden;text-overflow:ellipsis;font-size:18px!important;font-weight:600;letter-spacing:.02em;color:${m.on}!important;background:linear-gradient(180deg,rgba(255,255,255,.16),transparent 46%) padding-box,${m.plate} padding-box,${cg(m.ring)}!important;box-shadow:0 0 0 2.500px ${LK[k].card},0 0 0 3.500px ${m.halo}!important}`; };
  /* 老師出的題目：和主按鈕同一圈金屬邊、同一種底 */
  const ASK = { gold: ['#fffdf6', '#f3e4c2'], goldnight: ['#2a261f', '#100f0d'], midnight: ['#16254f', '#080f22'], chalk: ['#2f463a', '#15211a'], paper: ['#fffaf0', '#f3e6c6'] };
  const ask = k => !MET[k] ? '' : P(k) + '[data-k="ask:b"]>rect[data-ask=card]{fill:url(#lkAskF) ' + ASK[k][0] + '!important;stroke:url(#lkAsk) ' + MET[k].ring.split(',')[0] + '!important;stroke-width:2.25px!important}' + P(k) + '[data-k="ask:b"]>rect[data-ask=tag]{stroke:none!important}';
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
  /* 表格：只換顏色變數（款式和線在 styles.js）。tl 格線、tk 粗線、th／thc 表頭、tt 左欄底、tz 隔列底、tb／tbc 深色表頭、thb／tht 重點格 */
  const tab = (k, v) => { SHEET[k] += P(k) + 'table.sbt{' + Object.entries(v).map(([n, c]) => `--${n}:${c}`).join(';') + '}'; };
  tab('gold', { tl: '#d9c696', tk: '#b58a3c', th: 'linear-gradient(180deg,#fffdf6,#f1e6c9 49%,#ebdcb6 51%,#f7eed6)', tt: '#f9f1dd', tz: '#faf4e6', tb: 'linear-gradient(180deg,#3a342a,#1b1916 60%,#131210)', tbc: '#f4e0b2' });
  tab('goldnight', { tl: '#574b33', tk: '#d3ae65', th: 'linear-gradient(180deg,#3a3327,#29241c 49%,#211d17 51%,#2c271e)', thc: '#ecd29a', tt: '#2b261c', tz: '#25211a', tb: 'linear-gradient(180deg,#ecd29a,#c9a35a)', tbc: '#1c1710' });
  tab('midnight', { tl: 'rgba(98,207,255,.3)', tk: '#62cfff', th: 'linear-gradient(180deg,#24396f,#182853 49%,#132148 51%,#1b2c5c)', thc: '#a9e4ff', tt: '#182a57', tz: '#15234a', tb: 'linear-gradient(180deg,#3a7be0,#2456ab)', tbc: '#ffffff' });
  tab('chalk', { tl: 'rgba(241,245,236,.38)', tk: '#f6b1a6', th: 'linear-gradient(180deg,#3a5145,#2c4236 49%,#263a30 51%,#30473b)', tt: '#2e463a', tz: '#2a4034', tb: '#e9eee4', tbc: '#24372d' });
  tab('paper', { tl: '#cbb888', tk: '#34609f', th: 'linear-gradient(180deg,#fdf6e2,#efe0ba 49%,#e8d6a8 51%,#f4e8c8)', tt: '#f3e7c9', tz: '#f6ecd4', tb: 'linear-gradient(180deg,#34609f,#1f4279)', tbc: '#fdf7e8' });
  /* 光、影子：換圖變形的時候先不見，變完再淡入 */
  { const c = document.createElement('style'); c.textContent = '@keyframes lkGl{from{opacity:0}}[data-glow]{animation:lkGl .7s ease-out;pointer-events:none}.panel:has([data-flow]) [data-glow]{animation:none;visibility:hidden!important}'; document.head.appendChild(c); }
  let sh = null;
  const read = () => { const q = /[?&]look=(\w+)/.exec(location.search); if (q) return q[1]; try { const p = window.parent !== window && window.parent.document.documentElement; if (!p) return ''; const d = p.dataset.lk; if (d) return LK[d] ? d : ''; return p.classList.contains('gd') ? (p.classList.contains('gdK') ? 'goldnight' : 'gold') : ''; } catch (e) { return ''; } };
  function look(k) { k = LK[k] ? k : ''; if (k === lk) return; lk = k; K = LK[k]; CA.clear(); if (k) H.dataset.lk = k; else delete H.dataset.lk; if (!sh) { sh = document.createElement('style'); sh.id = 'lkCard'; document.head.appendChild(sh); } sh.textContent = (SHEET[k] || '') + ask(k); askDef(k); SB.themeApply && SB.themeApply(); }
  SB.setLook = look; const go = () => look(read()); go();
  try { if (window.parent !== window) new MutationObserver(go).observe(window.parent.document.documentElement, { attributes: true, attributeFilter: ['class', 'data-lk'] }); } catch (e) {}
})();
