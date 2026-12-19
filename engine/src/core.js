/* Kinema 動畫引擎 — core：命名空間、工具、緩動、主題、畫質分級、幾何、登錄表
   這個檔案不畫任何東西，只提供其他檔案共用的底層。 */
(function (root) {
  'use strict';
  const K = root.Kinema = root.Kinema || {};
  K.version = '0.1.0';

  /* ---------- 工具 ---------- */
  const U = K.util = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    /* 把整體進度 p 對應到 [a,b] 這一小段的 0..1（複合圖形裡「先畫框、再寫字」用） */
    win: (p, a, b) => (p <= a ? 0 : p >= b ? 1 : (p - a) / (b - a)),
    arr: v => (v == null ? [] : Array.isArray(v) ? v : [v]),
    num: (v, d) => (typeof v === 'number' && isFinite(v) ? v : d),
    uid: (() => { let n = 0; return p => (p || 'n') + (++n); })(),
    rectsHit: (a, b, m) => { m = m || 0; return a[0] < b[2] - m && b[0] < a[2] - m && a[1] < b[3] - m && b[1] < a[3] - m; },
    rectArea: (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h : 0; },
    fmt: (v, d) => { const s = (+v).toFixed(d == null ? 1 : d); return s.replace(/^-0(\.0*)?$/, '0$1'); }
  };

  /* ---------- 緩動：整個引擎只用這幾條，動作才會有一致的手感 ---------- */
  const E = K.ease = {
    linear: t => t,
    /* smooth：3Blue1Brown 的預設（起步與收尾都很柔） */
    smooth: t => t * t * t * (t * (6 * t - 15) + 10),
    inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t * t,
    back: t => { const c = 1.70158, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; },
    spring: t => 1 - Math.exp(-6 * t) * Math.cos(9 * t) * (1 - t),
    bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; }
  };
  K.easeOf = e => (typeof e === 'function' ? e : E[e] || E.smooth);

  /* ---------- 主題：全部用「顏色代號」，不寫死色碼 ----------
     來源優先序：player 的 theme 物件 > 主程式 body 上的 CSS 變數（--c-blue 等）> 這裡的內建表。
     所以主程式之後新增第五、第六個主題，只要有同一組 CSS 變數，引擎不用改。 */
  const NAMES = K.colorNames = ['ink', 'blue', 'yellow', 'green', 'red', 'teal', 'gold', 'purple', 'grey'];
  const ALIAS = { white: 'ink', black: 'ink', accent: 'yellow', accent2: 'blue', muted: 'grey', gray: 'grey', orange: 'gold', pink: 'red', cyan: 'teal' };
  const SANS = "'Noto Sans TC','Microsoft JhengHei','PingFang TC','Heiti TC',sans-serif";
  K.themes = {
    deep: { dark: true, glow: 1, bg: '#05070b', ink: '#f3f5f9', blue: '#58C4DD', yellow: '#F7D96F', green: '#83C167', red: '#FC6255', teal: '#5CD0B3', gold: '#F0AC5F', purple: '#9A72AC', grey: '#8e96a6', font: "'Noto Serif TC','PMingLiU','Songti TC'," + SANS, lw: 2.4, radius: 10 },
    paper: { dark: false, glow: 0, bg: '#fbfbf8', ink: '#17181b', blue: '#1f6fb2', yellow: '#d9531c', green: '#2e8b3e', red: '#c8372d', teal: '#138a7a', gold: '#b86b12', purple: '#7a4fa0', grey: '#80838a', font: SANS, lw: 2.2, radius: 5 },
    blueprint: { dark: true, glow: 0.35, bg: '#0f3a68', ink: '#ffffff', blue: '#9fe3ff', yellow: '#ffd447', green: '#a6ec8f', red: '#ff8f7f', teal: '#6fe8cf', gold: '#ffbf6b', purple: '#d6b8ff', grey: '#a9c0da', font: "'IBM Plex Mono'," + SANS, lw: 1.8, radius: 2 },
    soft: { dark: false, glow: 0, bg: '#efecf7', ink: '#251f3d', blue: '#3d63e8', yellow: '#e0457f', green: '#1f9d63', red: '#d6334a', teal: '#0f8f88', gold: '#c8730d', purple: '#7a52ff', grey: '#8a84a8', font: "'Huninn'," + SANS, lw: 2.6, radius: 14 },
    /* 列印／PDF 用：白底、深色線，不靠發光 */
    print: { dark: false, glow: 0, bg: '#ffffff', ink: '#111111', blue: '#1a5fa0', yellow: '#c2410c', green: '#22763a', red: '#b42318', teal: '#0f766e', gold: '#a16207', purple: '#6d3fa0', grey: '#6b7280', font: SANS, lw: 2, radius: 5 }
  };
  function lum(hex) { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex).trim()); if (!m) return 1; let h = m[1]; if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
  /* 解析主題：'auto' 讀主程式的 CSS 變數；讀不到的欄位用同名內建主題（或 deep）補 */
  K.resolveTheme = function (theme, el) {
    if (theme && typeof theme === 'object') return Object.assign({}, K.themes.deep, theme);
    if (theme && theme !== 'auto' && K.themes[theme]) return Object.assign({ name: theme }, K.themes[theme]);
    const body = root.document && root.document.body, name = body && body.getAttribute('data-theme') || 'deep';
    const T = Object.assign({ name }, K.themes[name] || K.themes.deep);
    if (body && root.getComputedStyle) {
      const cs = root.getComputedStyle(el || body), get = k => cs.getPropertyValue(k).trim();
      let hit = 0;
      NAMES.forEach(n => { const v = get('--c-' + n); if (v) { T[n] = v; hit++; } });
      const bg = get('--bg'), font = get('--font');
      if (bg && /^#/.test(bg)) T.bg = bg;
      if (font) T.font = font;
      if (hit && !K.themes[name]) { T.dark = lum(T.bg) < 0.5; T.glow = T.dark ? 0.6 : 0; }   /* 沒看過的新主題：依背景深淺自動決定要不要發光 */
    }
    return T;
  };
  function rgbOf(c) {
    c = String(c).trim(); let m = /^#([0-9a-f]{3,8})$/i.exec(c);
    if (m) { let h = m[1]; if (h.length <= 4) h = h.replace(/./g, '$&$&'); const n = parseInt(h.slice(0, 6), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
    m = /^rgba?\(([^)]+)\)/i.exec(c); if (m) { const p = m[1].split(/[\s,\/]+/).map(parseFloat); return [p[0], p[1], p[2]]; }
    return null;
  }
  function relLum(rgb) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); }
  /* 對比度（WCAG），看不懂的顏色回傳 null */
  K.mix = function (bg, fg, a) { const x = rgbOf(bg), y = rgbOf(fg); if (!x || !y) return fg; return '#' + [0, 1, 2].map(i => Math.round(x[i] + (y[i] - x[i]) * a).toString(16).padStart(2, '0')).join(''); };
  K.contrast = function (a, b) { const x = rgbOf(a), y = rgbOf(b); if (!x || !y) return null; const l1 = relLum(x), l2 = relLum(y); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  /* 顏色只走主題代號。操作者硬塞色碼時：跟背景對比不到 3 就改用最接近的主題色（還是不夠就用墨色），
     所以不會再出現「藍圖主題上的深色字／深色點」。 */
  K.color = function (T, name) {
    if (!name) return T.ink;
    const s = String(name), n = ALIAS[s.toLowerCase()] || s.toLowerCase();
    if (T[n] && NAMES.includes(n)) return T[n];
    const rgb = rgbOf(s); if (!rgb) return T.ink;
    const cr = K.contrast(s, T.bg); if (cr == null || cr >= 3) return s;
    let best = T.ink, bd = 1e9;
    NAMES.forEach(k => { const q = rgbOf(T[k]); if (!q || (K.contrast(T[k], T.bg) || 0) < 3) return; const d = (q[0] - rgb[0]) ** 2 + (q[1] - rgb[1]) ** 2 + (q[2] - rgb[2]) ** 2; if (d < bd && k !== 'ink' && k !== 'grey') { bd = d; best = T[k]; } });
    return best;
  };
  /* 寫在「填了色的形狀」上的字要用什麼顏色：填色不透明度高時，挑跟填色對比最大的（背景色或墨色） */
  K.onColor = function (T, fill, alpha) {
    if (!fill || (alpha != null && alpha < 0.55)) return T.ink;
    const a = K.contrast(T.ink, fill) || 0, b = K.contrast(T.bg, fill) || 0;
    return a >= b ? T.ink : T.bg;
  };
  /* 多個東西自動配色時用的順序 */
  K.palette = ['blue', 'yellow', 'green', 'red', 'teal', 'gold', 'purple'];

  /* ---------- 畫質分級：GPU／CPU 不夠時怎麼省 ----------
     dpr    畫布解析度上限（最省：像素數直接少 2～4 倍）
     glow   發光（shadowBlur 是 Canvas 最貴的效果，mid 以下關掉）
     write  'stroke'＝逐字描邊再填色；'fade'＝逐字淡入（少一半繪圖指令）
     fps    幀率上限
     curve  曲線取樣間隔（px），越大點越少
     fx     碰撞火花、殘影、陰影等裝飾
     snap   不補間，只顯示每一步完成後的畫面 */
  K.tiers = {
    high: { name: 'high', dpr: 2, glow: true, write: 'stroke', fps: 60, curve: 2, fx: true },
    mid: { name: 'mid', dpr: 1.5, glow: 'soft', write: 'stroke', fps: 60, curve: 3, fx: true },
    low: { name: 'low', dpr: 1, glow: false, write: 'fade', fps: 60, curve: 5, fx: false },
    /* static：最省的模式（也是「減少動態效果」的無障礙模式）——不做補間，只在每一步完成時換一張畫面，像投影片 */
    static: { name: 'static', dpr: 1, glow: false, write: 'fade', fps: 10, curve: 5, fx: false, snap: true }
  };
  K.tierOrder = ['high', 'mid', 'low'];
  K.themeSig = T => [T.bg, T.ink, T.blue, T.yellow, T.green, T.red, T.teal, T.gold, T.purple, T.grey, T.font, T.lw, T.radius, T.glow, T.dark].join('|');
  /* 依裝置猜起始畫質（之後由 player 的監測器依實際幀時間往下調） */
  K.guessTier = function () {
    const n = root.navigator || {}, cores = n.hardwareConcurrency || 4, mem = n.deviceMemory || 4;
    const mobile = /Android|iPad|iPhone|Mobile/i.test(n.userAgent || '');
    if (cores <= 2 || mem <= 2) return 'low';
    /* 平板／手機一律從 mid 開始：螢幕像素多（2560×1600 等級），dpr 2 全解析度每格要處理 400 萬像素，
       mid（dpr 上限 1.5、柔光用雙層描邊代替模糊）肉眼幾乎看不出差別，但像素少了快一半 */
    const touch = (n.maxTouchPoints || 0) > 0 && Math.min(root.screen ? root.screen.width : 9999, root.screen ? root.screen.height : 9999) < 1400;
    if (mobile || touch) return 'mid';
    return 'high';
  };

  /* ---------- 幾何：所有形狀都是 {p2d, len, box}，len 用來做「畫出來」的進度 ---------- */
  let msvg = null;
  function measureSvg() {
    if (!msvg) { msvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); msvg.setAttribute('width', 0); msvg.setAttribute('height', 0); msvg.style.cssText = 'position:absolute;left:-9999px;top:-9999px;visibility:hidden;overflow:hidden'; (document.body || document.documentElement).appendChild(msvg); }
    return msvg;
  }
  K._measureSvg = measureSvg;
  const dCache = new Map();
  const G = K.geom = {
    /* SVG path 字串 → 形狀（長度與外框用瀏覽器量，快取） */
    d(str) {
      let s = dCache.get(str); if (s) return s;
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); el.setAttribute('d', str); measureSvg().appendChild(el);
      let len = 1, bb = { x: 0, y: 0, width: 0, height: 0 };
      try { len = el.getTotalLength() || 1; bb = el.getBBox(); } catch (e) { }
      el.remove();
      s = { p2d: new Path2D(str), len, box: [bb.x, bb.y, bb.x + bb.width, bb.y + bb.height] };
      if (dCache.size > 2000) dCache.clear();
      dCache.set(str, s); return s;
    },
    line(x1, y1, x2, y2) { const p = new Path2D(); p.moveTo(x1, y1); p.lineTo(x2, y2); return { p2d: p, len: Math.hypot(x2 - x1, y2 - y1) || 1e-6, box: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)] }; },
    poly(pts, closed) {
      const p = new Path2D(); let len = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < pts.length; i++) { const q = pts[i]; if (i) { p.lineTo(q[0], q[1]); len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]); } else p.moveTo(q[0], q[1]); if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
      if (closed && pts.length > 1) { p.closePath(); len += Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]); }
      return { p2d: p, len: len || 1e-6, box: [x0, y0, x1, y1] };
    },
    rect(x, y, w, h, r) {
      const p = new Path2D(); r = Math.max(0, Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2));
      if (r > 0 && p.roundRect) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h);
      return { p2d: p, len: 2 * (w + h) - r * (8 - 2 * Math.PI), box: [x, y, x + w, y + h] };
    },
    circle(cx, cy, r) { const p = new Path2D(); p.arc(cx, cy, r, -Math.PI / 2, Math.PI * 1.5); return { p2d: p, len: 2 * Math.PI * r, box: [cx - r, cy - r, cx + r, cy + r] }; },
    ellipse(cx, cy, rx, ry) { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); return { p2d: p, len: Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry))), box: [cx - rx, cy - ry, cx + rx, cy + ry] }; },
    arc(cx, cy, r, a0, a1) { const p = new Path2D(); p.arc(cx, cy, r, a0, a1, a1 < a0); return { p2d: p, len: Math.abs(a1 - a0) * r || 1e-6, box: [cx - r, cy - r, cx + r, cy + r] }; }
  };
  /* 旋轉＋縮放後的外框 */
  K.xformBox = function (b, s, rot) {
    if (!rot) return [b[0] * s, b[1] * s, b[2] * s, b[3] * s];
    const c = Math.cos(rot), n = Math.sin(rot), xs = [], ys = [];
    [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].forEach(q => { xs.push((q[0] * c - q[1] * n) * s); ys.push((q[0] * n + q[1] * c) * s); });
    return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)];
  };

  /* ---------- 安全的數學式解析（給 plot 用，不用 eval） ---------- */
  K.parseFn = function (src) {
    const s = String(src).replace(/\s+/g, '').replace(/\*\*/g, '^').replace(/π/g, 'pi').toLowerCase(); let i = 0;
    const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, log: Math.log10 || (x => Math.log(x) / Math.LN10), sqrt: Math.sqrt, abs: Math.abs, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, floor: Math.floor, sign: Math.sign };
    function expr() { let a = term(); for (;;) { if (s[i] === '+') { i++; const b = term(), a0 = a; a = x => a0(x) + b(x); } else if (s[i] === '-') { i++; const b = term(), a0 = a; a = x => a0(x) - b(x); } else return a; } }
    function term() { let a = unary(); for (;;) { if (s[i] === '*') { i++; const b = unary(), a0 = a; a = x => a0(x) * b(x); } else if (s[i] === '/') { i++; const b = unary(), a0 = a; a = x => a0(x) / b(x); } else if (i < s.length && /[a-z0-9.(]/.test(s[i])) { const b = unary(), a0 = a; a = x => a0(x) * b(x); } else return a; } }
    function unary() { if (s[i] === '-') { i++; const a = unary(); return x => -a(x); } if (s[i] === '+') { i++; return unary(); } return pow(); }
    function pow() { const a = atom(); if (s[i] === '^') { i++; const b = unary(); return x => Math.pow(a(x), b(x)); } return a; }
    function atom() {
      if (s[i] === '(') { i++; const a = expr(); if (s[i] === ')') i++; return a; }
      if (s[i] === '|') { i++; const a = expr(); if (s[i] === '|') i++; return x => Math.abs(a(x)); }
      let m = /^\d*\.?\d+(e[+-]?\d+)?/.exec(s.slice(i)); if (m) { i += m[0].length; const v = parseFloat(m[0]); return () => v; }
      m = /^[a-z]+/.exec(s.slice(i)); if (!m) throw new Error('看不懂的函數式：' + src);
      let w = m[0];
      for (const k of Object.keys(FN).sort((a, b) => b.length - a.length)) if (w.startsWith(k)) { i += k.length; const f = FN[k]; if (s[i] === '(') { i++; const a = expr(); if (s[i] === ')') i++; return x => f(a(x)); } const a = pow(); return x => f(a(x)); }
      if (w.startsWith('pi')) { i += 2; return () => Math.PI; }
      if (w[0] === 'e' && w[1] !== 'x') { i++; return () => Math.E; }
      if (w[0] === 'x' || w[0] === 't') { i++; const k = w[0]; return x => (typeof x === 'object' ? (x[k] != null ? x[k] : x.x) : x); }
      if ('yzuv'.includes(w[0])) { i++; const k = w[0]; return x => (typeof x === 'object' ? x[k] || 0 : 0); }      /* 多變數：K.parseFn('sin(x)*cos(y)')({x:1, y:2}) */
      throw new Error('看不懂的函數式：' + src);
    }
    const f = expr(); if (i < s.length) throw new Error('看不懂的函數式：' + src); return f;
  };

  /* ---------- 登錄表：演員（畫面上的東西）與動作（動詞） ---------- */
  /* 表情符號（emoji）一律不畫：畫面要用引擎自己的向量圖形。把場景裡所有字串的 emoji 拿掉（保留 ✓ ★ → 這類一般符號）。
     回傳拿掉了幾個；只剩 emoji 的字串會變成空字串 */
  const EMO = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F000}-\u{1FAFF}]|[\u{1F3FB}-\u{1F3FF}]|[\u200D\uFE0F\u20E3]/gu;
  K.hasEmoji = s => typeof s === 'string' && (EMO.lastIndex = 0, EMO.test(s));
  K.stripEmoji = function (v, cnt) {
    cnt = cnt || { n: 0 };
    const fix = s => { if (typeof s !== 'string') return s; EMO.lastIndex = 0; if (!EMO.test(s)) return s; cnt.n++; EMO.lastIndex = 0; return s.replace(EMO, '').replace(/\s{2,}/g, ' ').trim(); };
    const walk = o => { if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { if (typeof o[i] === 'string') o[i] = fix(o[i]); else if (o[i] && typeof o[i] === 'object') walk(o[i]); } } else if (o && typeof o === 'object') { for (const k in o) { if (typeof o[k] === 'string') o[k] = fix(o[k]); else if (o[k] && typeof o[k] === 'object') walk(o[k]); } } };
    if (typeof v === 'string') return fix(v); walk(v); return cnt.n;
  };
  K.actors = {};
  K.verbs = {};
  /* def：{ subject, doc, props:{名:說明}, space:'world'|'flow', unit:'world'|'px', init(n,R), box(n,R), draw(n,pen), anchors(n), reveal(n) } */
  K.defActor = function (type, def) { def.type = type; K.actors[type] = def; };
  /* def：{ subject, doc, args:{名:說明}, compile(action, C) } */
  K.defVerb = function (name, def) { def.name = name; K.verbs[name] = def; };
})(typeof window !== 'undefined' ? window : globalThis);
