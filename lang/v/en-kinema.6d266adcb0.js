/*! Kinema 動畫引擎 — 由 engine/build.py 產生，請改 engine/src/ 後重新建置 */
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

/* Kinema — text：文字排版與「先描邊再填色」的書寫效果
   - 一般文字、**強調**、$數學式$ 可以混排，會自動換行
   - 內建輕量 TeX 排版（分數、上下標、根號、矩陣、常用符號），不需要 MathJax；
     遇到看不懂的指令而且主程式有 MathJax 時才交給 MathJax
   - 每個字是一個 item，依序描邊→填色；畫質 low 時改成逐字淡入 */
(function (K) {
  'use strict';
  const U = K.util;
  const MATHF = "'STIX Two Text','Cambria','Times New Roman','Noto Serif','DejaVu Serif',serif";
  let mctx = null;
  const wCache = new Map();
  /* 量字寬：一律用 100px 量一次再按比例換算。
     排版時為了「塞得下」會試很多種字級，以前每個字級都要重新量（平板上一個場景要花上百毫秒），
     現在同一段字不管試幾種大小都只量一次 */
  const SZ = /(\d+(?:\.\d+)?)px/; let lastFont = '';
  function measure(font, s) {
    const m = SZ.exec(font), size = m ? +m[1] : 0, base = m ? font.replace(SZ, '100px') : font;
    const key = base + '\u0001' + s; let w = wCache.get(key);
    if (w === undefined) {
      if (!mctx) mctx = document.createElement('canvas').getContext('2d');
      if (lastFont !== base) { mctx.font = base; lastFont = base; }
      w = mctx.measureText(s).width;
      if (wCache.size > 20000) wCache.clear(); wCache.set(key, w);
    }
    return m ? w * size / 100 : w;
  }
  const isCJK = c => /[⺀-鿿豈-﫿＀-￯　-〿]/.test(c);
  const NOHEAD = /[，。、；：！？）」』》〉,.;:!?)\]%]/;

  /* ================= 輕量 TeX ================= */
  const SYM = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', implies: '⇒', iff: '⇔', mapsto: '↦', uparrow: '↑', downarrow: '↓',
    infty: '∞', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝', ll: '≪', gg: '≫',
    partial: '∂', nabla: '∇', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
    cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱', circ: '∘', angle: '∠', perp: '⊥', parallel: '∥', oplus: '⊕', otimes: '⊗', odot: '⊙', land: '∧', wedge: '∧', lor: '∨', vee: '∨', neg: '¬', lnot: '¬',
    prime: '′', degree: '°', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', therefore: '∴', because: '∵', langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', star: '⋆', bullet: '•', mid: '|', vert: '|', lbrace: '{', rbrace: '}', backslash: '\\', triangle: '△', square: '□'
  };
  const FNS = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp lim max min sup inf det dim ker gcd deg arg mod rank tr span'.split(' '));
  const TXT = new Set('text textbf textit textrm textsf texttt textnormal mathrm mathbf mathit mathsf mathtt operatorname mbox boldsymbol bm mathbb mathcal'.split(' '));
  const ACC = new Set('vec bar hat overline underline tilde dot ddot overrightarrow widehat'.split(' '));
  const SPACE = { ',': 0.17, ':': 0.22, ';': 0.28, '!': -0.1, ' ': 0.25, quad: 1, qquad: 2, '\\': 0.6 };
  const OPS = new Set('+−=<>×·÷±∓→←↔⇒⇐⇔↦≤≥≠≈≡∼∝≪≫∈∉⊂⊆∪∩⊕⊗∧∨'.split(''));

  function parseTex(s) {
    let i = 0, unknown = false;
    const skip = () => { while (s[i] === ' ' || s[i] === '\n' || s[i] === '\t') i++; };
    function group() { /* 讀 {...} 的原始字串 */
      skip(); if (s[i] !== '{') { const c = s[i] || ''; i++; return c; }
      let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '\\') { j++; continue; } if (s[j] === '{') d++; else if (s[j] === '}' && !--d) break; }
      const r = s.slice(i + 1, j); i = j + 1; return r;
    }
    function arg() { skip(); if (s[i] === '{') { i++; const r = row(true); if (s[i] === '}') i++; return r; } const a = atom(); return { t: 'row', c: a ? [a] : [] }; }
    function row(stop) {
      const out = [];
      while (i < s.length) {
        if (s[i] === '}') { if (stop) break; i++; continue; }
        let a = atom(); if (!a) continue;
        for (;;) {
          skip();
          if (s[i] === '^' || s[i] === '_') { const k = s[i++]; const b = arg(); if (a.t !== 'scr') a = { t: 'scr', base: a }; a[k === '^' ? 'sup' : 'sub'] = b; }
          else if (s[i] === "'") { i++; out.push(a); a = { t: 'ch', ch: '′' }; }
          else break;
        }
        out.push(a);
      }
      return { t: 'row', c: out };
    }
    function matrix(env) {
      const end = '\\end{' + env + '}', j = s.indexOf(end, i), body = s.slice(i, j < 0 ? s.length : j); i = j < 0 ? s.length : j + end.length;
      const rows = []; let cur = [''], d = 0;
      for (let k = 0; k < body.length; k++) {
        const c = body[k];
        if (c === '{') d++; if (c === '}') d--;
        if (!d && c === '\\' && body[k + 1] === '\\') { rows.push(cur); cur = ['']; k++; continue; }
        if (!d && c === '&') { cur.push(''); continue; }
        if (c === '\\') { cur[cur.length - 1] += c + (body[k + 1] || ''); k++; continue; }
        cur[cur.length - 1] += c;
      }
      if (cur.some(x => x.trim())) rows.push(cur);
      const delim = { pmatrix: '(', bmatrix: '[', vmatrix: '|', Bmatrix: '{', matrix: '', smallmatrix: '', array: '', cases: '{', aligned: '', align: '' }[env];
      if (delim === undefined) unknown = true;
      return { t: 'mat', delim: delim || '', left: env === 'cases' || /align/.test(env), open: env === 'cases', rows: rows.map(r => r.map(c => { const p = parseTex(c.trim()); if (p.unknown) unknown = true; return p.tree; })) };
    }
    function cmd(name) {
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') return { t: 'frac', n: arg(), d: arg() };
      if (name === 'binom') return { t: 'frac', n: arg(), d: arg(), binom: true };
      if (name === 'sqrt') { skip(); let idx = null; if (s[i] === '[') { const j = s.indexOf(']', i); idx = s.slice(i + 1, j); i = j + 1; } return { t: 'sqrt', b: arg(), idx }; }
      if (TXT.has(name)) return { t: 'txt', s: group(), bold: /bf|bm|boldsymbol/.test(name), math: /^math(bf|it)|^bm|boldsymbol/.test(name) };
      if (ACC.has(name)) return { t: 'acc', kind: name, b: arg() };
      if (name === 'left' || name === 'right' || /^[bB]igg?[lrm]?$/.test(name)) {
        skip(); let ch = s[i]; i++;
        if (ch === '\\') { const m = /^([a-zA-Z]+|.)/.exec(s.slice(i)); i += m[0].length; ch = SYM[m[1]] || m[1]; }
        return ch === '.' ? null : { t: 'ch', ch, delim: true };
      }
      if (name === 'begin') { const env = group(); if (env === 'array') { skip(); if (s[i] === '{') group(); } return matrix(env); }
      if (name === 'end') { group(); return null; }
      if (name === 'textcolor' || name === 'color') { const c = group(); return { t: 'col', c, b: name === 'color' ? row(true) : arg() }; }
      if (name === 'int' || name === 'oint') return { t: 'big', ch: name === 'int' ? '∫' : '∮' };
      if (name === 'sum') return { t: 'big', ch: 'Σ', lim: true };
      if (name === 'prod') return { t: 'big', ch: 'Π', lim: true };
      if (FNS.has(name)) return { t: 'fn', s: name, lim: /^(lim|max|min|sup|inf)$/.test(name) };
      if (name in SPACE) return { t: 'sp', w: SPACE[name] };
      if (SYM[name]) return { t: 'ch', ch: SYM[name] };
      if ('{}%$#_&|'.includes(name)) return { t: 'ch', ch: name };
      if (/^(displaystyle|textstyle|limits|nolimits|nonumber|qed|,)$/.test(name)) return null;
      unknown = true; return { t: 'txt', s: name };
    }
    function atom() {
      const c = s[i];
      if (c === ' ' || c === '\n' || c === '\t' || c === '&') { i++; return null; }
      if (c === '{') { i++; const r = row(true); if (s[i] === '}') i++; return r; }
      if (c === '\\') { const m = /^\\([a-zA-Z]+|[\s\S])/.exec(s.slice(i)); if (!m) { i++; return null; } i += m[0].length; return cmd(m[1]); }
      if (c === '~') { i++; return { t: 'sp', w: 0.25 }; }
      const cp = s.codePointAt(i), ch = String.fromCodePoint(cp); i += ch.length;
      if (isCJK(ch)) { let j = i; while (j < s.length && isCJK(s[j])) j++; const t = ch + s.slice(i, j); i = j; return { t: 'txt', s: t }; }
      return { t: 'ch', ch };
    }
    const tree = row(false);
    return { tree, unknown };
  }

  /* 排版：回傳 {w, a(基線以上), d(基線以下), it:[item]}，item 座標相對於 (0, 基線) */
  function layTex(n, sz, env) {
    const it = [], E = sz;
    const glyph = (ch, x, y, font, w, extra) => { const g = Object.assign({ k: 0, ch, x, y, f: font, w, sz: E }, extra); it.push(g); return g; };
    const place = (b, dx, dy) => { for (const q of b.it) { q.x += dx; q.y += dy; if (q.pts) q.pts = q.pts.map(p => [p[0] + dx, p[1] + dy]); it.push(q); } };
    const up = E + 'px ' + MATHF, ital = 'italic ' + E + 'px ' + MATHF;
    switch (n.t) {
      case 'row': {
        let x = 0, a = E * 0.72, d = E * 0.22, prev = null; const delims = [];
        n.c.forEach((c, idx) => {
          const isOp = c.t === 'ch' && OPS.has(c.ch === '-' ? '−' : c.ch === '*' ? '·' : c.ch);
          const unary = isOp && (!prev || (prev.t === 'ch' && (OPS.has(prev.ch === '-' ? '−' : prev.ch) || '([{,'.includes(prev.ch))));
          if (isOp && !unary) x += E * 0.2;
          if (c.t === 'fn' && prev && !(prev.t === 'ch' && '([{'.includes(prev.ch)) && prev.t !== 'sp') x += E * 0.14;
          const b = layTex(c, E, env);
          const before = it.length; place(b, x, 0);
          if (c.t === 'ch' && c.delim) delims.push(it[before]);
          x += b.w; if (isOp && !unary) x += E * 0.2;
          if (c.t === 'ch' && c.ch === ',') x += E * 0.16;
          if (c.t === 'fn') x += E * 0.14;
          if (!(c.t === 'ch' && c.delim)) { a = Math.max(a, b.a); d = Math.max(d, b.d); }
          prev = c;
        });
        if (a + d > E * 1.3) delims.forEach(g => { g.sy = (a + d) / (E * 0.98); g.cy = (d - a) / 2; });
        return { w: x, a, d, it };
      }
      case 'ch': {
        let ch = n.ch; if (ch === '-') ch = '−'; else if (ch === '*') ch = '·';
        const letter = /^[A-Za-zα-ωϑ]$/.test(ch), font = letter && !env.up ? ital : up, w = measure(font, ch);
        glyph(ch, 0, 0, font, w, env.c ? { c: env.c } : null);
        return { w, a: E * 0.72, d: E * 0.22, it };
      }
      case 'txt': {
        const font = (n.bold ? 'bold ' : '') + (n.math ? 'italic ' : '') + E + 'px ' + (n.math ? MATHF : env.font), chars = Array.from(n.s); let x = 0;
        for (const ch of chars) { const w = measure(font, ch); if (ch !== ' ') glyph(ch, x, 0, font, w, env.c ? { c: env.c } : null); x += w; }
        return { w: x, a: E * 0.78, d: E * 0.22, it };
      }
      case 'fn': {
        const w = measure(up, n.s); let x = 0;
        for (const ch of n.s) { const cw = measure(up, ch); glyph(ch, x, 0, up, cw, env.c ? { c: env.c } : null); x += cw; }
        return { w, a: E * 0.72, d: E * 0.22, it, lim: n.lim };
      }
      case 'sp': return { w: n.w * E, a: 0, d: 0, it };
      case 'col': { const b = layTex(n.b, E, Object.assign({}, env, { c: n.c })); return b; }
      case 'big': {
        const s2 = E * (n.ch === 'Σ' || n.ch === 'Π' ? 1.35 : 1.5), font = s2 + 'px ' + MATHF, w = measure(font, n.ch);
        it.push({ k: 0, ch: n.ch, x: 0, y: E * 0.16, f: font, w, sz: s2, c: env.c });
        return { w: w + E * 0.06, a: E * 1.0, d: E * 0.45, it, lim: n.lim, big: true };
      }
      case 'scr': {
        const base = layTex(n.base, E, env), ss = Math.max(E * 0.68, env.min);
        const sup = n.sup && layTex(n.sup, ss, env), sub = n.sub && layTex(n.sub, ss, env);
        if (base.lim) { /* 上下限疊在正上方／正下方 */
          const w = Math.max(base.w, sup ? sup.w : 0, sub ? sub.w : 0);
          place(base, (w - base.w) / 2, 0); let a = base.a, d = base.d;
          if (sup) { place(sup, (w - sup.w) / 2, -(base.a + sup.d + E * 0.06)); a = base.a + sup.d + sup.a + E * 0.06; }
          if (sub) { place(sub, (w - sub.w) / 2, base.d + sub.a + E * 0.02); d = base.d + sub.a + sub.d + E * 0.02; }
          return { w: w + E * 0.1, a, d, it };
        }
        place(base, 0, 0); let a = base.a, d = base.d, w = base.w;
        const gap = E * 0.03;
        if (sup) { const y = base.big ? -(base.a - sup.a * 0.6) : -Math.max(E * 0.36, base.a - sup.a * 0.45); place(sup, base.w + gap, y); a = Math.max(a, -y + sup.a); w = Math.max(w, base.w + gap + sup.w); }
        if (sub) { const y = base.big ? base.d - sub.d * 0.2 : Math.max(E * 0.2, base.d - sub.d * 0.2 + sub.a * 0.15); place(sub, base.w + gap - (base.big ? E * 0.22 : 0), y); d = Math.max(d, y + sub.d); w = Math.max(w, base.w + gap + sub.w - (base.big ? E * 0.22 : 0)); }
        return { w: w + E * 0.02, a, d, it };
      }
      case 'frac': {
        const s2 = Math.max(E * 0.86, env.min), nb = layTex(n.n, s2, env), db = layTex(n.d, s2, env);
        const axis = E * 0.27, pad = E * 0.14, w = Math.max(nb.w, db.w) + pad * 2, x0 = n.binom ? E * 0.3 : E * 0.06;
        place(nb, x0 + (w - nb.w) / 2, -(axis + E * 0.13 + nb.d));
        place(db, x0 + (w - db.w) / 2, -axis + E * 0.15 + db.a);
        const a = axis + E * 0.13 + nb.d + nb.a, d = -axis + E * 0.15 + db.a + db.d;
        if (!n.binom) it.push({ k: 1, x: x0, y: -axis - Math.max(0.6, E * 0.03), w, h: Math.max(1.2, E * 0.06), c: env.c });
        else { bracket(it, '(', 0, -a, E * 0.28, a + d, E, env.c); bracket(it, ')', x0 + w, -a, E * 0.28, a + d, E, env.c); }
        return { w: w + x0 * 2, a, d, it };
      }
      case 'sqrt': {
        const b = layTex(n.b, E, env), rw = E * 0.56, top = b.a + E * 0.14, lw = Math.max(1.2, E * 0.06);
        it.push({ k: 2, pts: [[E * 0.04, -b.a * 0.38], [E * 0.16, -b.a * 0.46], [E * 0.32, b.d * 0.9], [rw - E * 0.04, -top], [rw + b.w + E * 0.08, -top]], lw, c: env.c });
        if (n.idx) { const f = E * 0.5 + 'px ' + MATHF; it.push({ k: 0, ch: n.idx, x: E * 0.02, y: -b.a * 0.62, f, w: measure(f, n.idx), sz: E * 0.5, c: env.c }); }
        place(b, rw, 0);
        return { w: rw + b.w + E * 0.12, a: top + lw, d: b.d, it };
      }
      case 'acc': {
        const b = layTex(n.b, E, env), lw = Math.max(1.1, E * 0.055); place(b, 0, 0); let a = b.a, d = b.d;
        const y = -(b.a + E * 0.07), k = n.kind;
        if (k === 'bar' || k === 'overline') { it.push({ k: 1, x: E * 0.02, y: y - lw, w: Math.max(b.w - E * 0.04, E * 0.3), h: lw, c: env.c }); a += E * 0.16; }
        else if (k === 'underline') { it.push({ k: 1, x: 0, y: b.d + E * 0.04, w: b.w, h: lw, c: env.c }); d += E * 0.12; }
        else if (k === 'vec' || k === 'overrightarrow') { const x1 = Math.max(b.w, E * 0.45), yy = y - E * 0.06; it.push({ k: 2, pts: [[E * 0.02, yy], [x1, yy]], lw, c: env.c }, { k: 2, pts: [[x1 - E * 0.14, yy - E * 0.09], [x1, yy], [x1 - E * 0.14, yy + E * 0.09]], lw, c: env.c }); a += E * 0.26; }
        else if (k === 'hat' || k === 'widehat') { const cx = b.w / 2; it.push({ k: 2, pts: [[cx - E * 0.16, y], [cx, y - E * 0.13], [cx + E * 0.16, y]], lw, c: env.c }); a += E * 0.22; }
        else { const ch = k === 'tilde' ? '~' : k === 'ddot' ? '¨' : '˙', f = E + 'px ' + MATHF, w = measure(f, ch); it.push({ k: 0, ch, x: (b.w - w) / 2, y: -(b.a - E * 0.5), f, w, sz: E, c: env.c }); a += E * 0.2; }
        return { w: Math.max(b.w, E * 0.3), a, d, it };
      }
      case 'mat': {
        const s2 = Math.max(E * 0.95, env.min), cells = n.rows.map(r => r.map(c => layTex(c, s2, env)));
        const nc = Math.max.apply(0, cells.map(r => r.length).concat([1])), cw = new Array(nc).fill(0);
        cells.forEach(r => r.forEach((c, j) => { cw[j] = Math.max(cw[j], c.w); }));
        const ra = cells.map(r => Math.max.apply(0, r.map(c => c.a).concat([s2 * 0.72]))), rd = cells.map(r => Math.max.apply(0, r.map(c => c.d).concat([s2 * 0.22])));
        const rg = E * 0.34, cg = E * 0.75, H = ra.reduce((s, v, i) => s + v + rd[i], 0) + rg * (cells.length - 1);
        const dw = n.delim ? E * 0.34 : 0, axis = E * 0.27; let y = -axis - H / 2;
        cells.forEach((r, i) => { let x = dw + (n.delim ? E * 0.12 : 0); y += ra[i]; r.forEach((c, j) => { place(c, x + (n.left ? 0 : (cw[j] - c.w) / 2), y); x += cw[j] + cg; }); y += rd[i] + rg; });
        const W = cw.reduce((s, v) => s + v, 0) + cg * (nc - 1) + (n.delim ? E * 0.24 : 0);
        const pad = E * 0.1, top = -axis - H / 2 - pad;
        if (n.delim) { bracket(it, n.delim, 0, top, dw, H + pad * 2, E, env.c); if (!n.open) bracket(it, { '(': ')', '[': ']', '|': '|', '{': '}' }[n.delim], dw + W, top, dw, H + pad * 2, E, env.c); }
        return { w: W + dw * (n.open ? 1 : 2), a: axis + H / 2 + pad, d: H / 2 - axis + pad, it };
      }
    }
    return { w: 0, a: 0, d: 0, it };
  }
  /* 高的括號：用折線畫，才不會把字拉到變形 */
  function bracket(it, ch, x, top, w, h, E, c) {
    const lw = Math.max(1.2, E * 0.06), l = x + w * 0.25, r = x + w * 0.75, pts = [];
    if (ch === '[') pts.push([r, top], [l, top], [l, top + h], [r, top + h]);
    else if (ch === ']') pts.push([l, top], [r, top], [r, top + h], [l, top + h]);
    else if (ch === '|') pts.push([x + w / 2, top], [x + w / 2, top + h]);
    else if (ch === '(' || ch === ')') { const s = ch === '(' ? 1 : -1, x0 = ch === '(' ? r : l; for (let i = 0; i <= 12; i++) { const t = i / 12, u = 4 * t * (1 - t); pts.push([x0 - s * u * w * 0.5, top + h * t]); } }
    else if (ch === '{' || ch === '}') { const s = ch === '{' ? 1 : -1, x0 = ch === '{' ? r : l, m = x0 - s * w * 0.3, tip = x0 - s * w * 0.62, q = h * 0.06; pts.push([x0, top], [m, top + q], [m, top + h / 2 - q], [tip, top + h / 2], [m, top + h / 2 + q], [m, top + h - q], [x0, top + h]); }
    if (pts.length) it.push({ k: 2, pts, lw, c });
  }

  /* MathJax 接口（選用）：K.text.mathjax = tex => <svg>。只有內建排版看不懂時才會用到 */
  function mjBox(tex, sz) {
    try {
      const out = K.text.mathjax(tex), svg = out && (out.tagName === 'svg' ? out : out.querySelector('svg')); if (!svg || svg.querySelector('[data-mjx-error]')) return null;
      const vb = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number), k = sz / 1000 * 1.05, it = [];
      const host = K._measureSvg(); host.appendChild(svg);
      svg.querySelectorAll('path,rect').forEach(e => {
        let m = new DOMMatrix();
        for (let p = e; p && p !== svg; p = p.parentNode) {
          const tl = p.transform && p.transform.baseVal, c = tl && tl.numberOfItems ? tl.consolidate().matrix : null; if (c) m = new DOMMatrix([c.a, c.b, c.c, c.d, c.e, c.f]).multiply(m);
          if (p.tagName === 'svg') { /* MathJax 的可伸縮符號放在內層 svg：補上它的 x／y 與 viewBox 換算 */
            const vb2 = (p.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), x = parseFloat(p.getAttribute('x')) || 0, y = parseFloat(p.getAttribute('y')) || 0, w = parseFloat(p.getAttribute('width')), h = parseFloat(p.getAttribute('height'));
            if (vb2.length === 4 && w && h && vb2[2] && vb2[3]) m = new DOMMatrix([w / vb2[2], 0, 0, h / vb2[3], x - vb2[0] * w / vb2[2], y - vb2[1] * h / vb2[3]]).multiply(m); else m = new DOMMatrix([1, 0, 0, 1, x, y]).multiply(m);
          }
        }
        m = new DOMMatrix([k, 0, 0, k, 0, 0]).multiply(m);
        const src = e.tagName === 'path' ? new Path2D(e.getAttribute('d')) : (() => { const r = new Path2D(); r.rect(+e.getAttribute('x') || 0, +e.getAttribute('y') || 0, +e.getAttribute('width'), +e.getAttribute('height')); return r; })();
        const p2 = new Path2D(); p2.addPath(src, m); let len = sz * 4; try { if (e.getTotalLength) len = e.getTotalLength() * k; } catch (_) { }
        it.push({ k: 3, p2d: p2, len, x: 0, y: 0 });
      });
      svg.remove();
      return { w: vb[2] * k, a: -vb[1] * k, d: (vb[3] + vb[1]) * k, it };
    } catch (e) { return null; }
  }
  const texCache = new Map();
  function mathBox(tex, sz, font) {
    const key = sz + '|' + font + '|' + tex; let b = texCache.get(key);
    if (!b) {
      const p = parseTex(tex);
      b = (p.unknown && K.text.mathjax && mjBox(tex, sz)) || layTex(p.tree, sz, { font, min: Math.max(9, sz * 0.5) });
      if (texCache.size > 800) texCache.clear(); texCache.set(key, b);
    }
    /* 複製一份（之後會被平移） */
    return { w: b.w, a: b.a, d: b.d, it: b.it.map(q => Object.assign({}, q, q.pts ? { pts: q.pts.map(p => [p[0], p[1]]) } : null)) };
  }

  /* ================= 混排與換行 ================= */
  /* 把字串切成 token：math／word／space／newline；**…** 之間是強調 */
  function tokenize(str) {
    const out = []; let em = false;
    String(str == null ? '' : str).split(/(\$[^$]+\$|\*\*|\n)/).forEach(seg => {
      if (!seg) return;
      if (seg === '**') { em = !em; return; }
      if (seg === '\n') { out.push({ t: 'nl' }); return; }
      if (seg.length > 2 && seg[0] === '$' && seg[seg.length - 1] === '$') { out.push({ t: 'math', s: seg.slice(1, -1), em }); return; }
      let w = '';
      const flush = () => { if (w) { out.push({ t: 'word', s: w, em }); w = ''; } };
      for (const ch of Array.from(seg)) {
        if (ch === ' ' || ch === '\t') { flush(); out.push({ t: 'sp' }); }
        else if (isCJK(ch)) { flush(); out.push({ t: 'word', s: ch, em, cjk: true }); }
        else w += ch;
      }
      flush();
    });
    return out;
  }
  /* 沒寫 $ 但明顯是 TeX（\frac、x^2、a_1）的字串，自動當數學式 */
  function autoMath(str) {
    const s = String(str == null ? '' : str);
    if (s.includes('$')) return s.replace(/\$\$/g, '$');
    if (/\\[a-zA-Z]+|[_^]\{|[A-Za-z0-9)]\^[0-9A-Za-z(-]|[A-Za-z]_[0-9A-Za-z]/.test(s)) return s.replace(/[^⺀-￿，。：；、（）！？\n]+/g, m => (/\\[a-zA-Z]+|[_^]/.test(m) ? m.replace(/^(\s*)([\s\S]*?)(\s*)$/, '$1$$$2$$$3') : m));
    return s;
  }

  /* layout(str, {size, font, weight, maxW, align, lineH, math})
     回傳 box：{w, h, asc, lines, items, n, runs}；items 的座標以 box 左上角為原點 */
  const boxCache = new Map();
  function layout(str, o) {
    o = o || {};
    const size = o.size || 20, family = o.font || 'sans-serif', weight = o.weight || 400, maxW = o.maxW || Infinity, align = o.align || 'left', lineH = o.lineH || 1.36;
    const key = [str, size, family, weight, maxW, align, lineH, o.math ? 1 : 0].join('\u0001');
    let box = boxCache.get(key); if (box) return box;
    const font = weight + ' ' + size + 'px ' + family, bold = '700 ' + size + 'px ' + family;
    const src = o.math ? '$' + String(str).replace(/\$/g, '') + '$' : autoMath(str);
    const toks = tokenize(src), frags = [];
    for (const tk of toks) {
      if (tk.t === 'nl') { frags.push({ nl: true, w: 0 }); continue; }
      if (tk.t === 'sp') { frags.push({ sp: true, w: measure(font, ' ') }); continue; }
      if (tk.t === 'math') { const b = mathBox(tk.s, size * 1.04, family); if (tk.em) b.it.forEach(q => { if (!q.c) q.c = 'accent'; }); frags.push({ w: b.w + size * 0.12, a: b.a, d: b.d, it: b.it, dx: size * 0.06, math: true }); continue; }
      const f = tk.em ? bold : font, it = []; let x = 0;
      for (const ch of Array.from(tk.s)) { const w = measure(f, ch); it.push({ k: 0, ch, x, y: 0, f, w, sz: size, c: tk.em ? 'accent' : null, r: 1 }); x += w; }
      /* 用整個字串量寬（含字距調整），再把字平均修正回去 */
      const W = measure(f, tk.s); if (it.length > 1 && Math.abs(W - x) > 0.01) { const k = W / x; it.forEach(q => { q.x *= k; }); }
      frags.push({ w: W, a: size * 0.8, d: size * 0.22, it, dx: 0, str: tk.s, f, c: tk.em ? 'accent' : null, glue: NOHEAD.test(tk.s[0]) });
    }
    /* 斷行 */
    const lines = []; let cur = { fr: [], w: 0 };
    const push = () => { while (cur.fr.length && cur.fr[cur.fr.length - 1].sp) { cur.w -= cur.fr.pop().w; } lines.push(cur); cur = { fr: [], w: 0 }; };
    frags.forEach((fr, i) => {
      if (fr.nl) { push(); return; }
      if (fr.sp && !cur.fr.length) return;
      if (!fr.sp && cur.fr.length && cur.w + fr.w > maxW && !fr.glue) push();
      cur.fr.push(fr); cur.w += fr.w;
    });
    if (cur.fr.length || !lines.length) push();
    /* 組裝 */
    const items = [], runs = []; let y = 0, W = 0;
    lines.forEach(ln => { W = Math.max(W, ln.w); });
    if (maxW !== Infinity && align !== 'left') W = Math.max(W, 0);
    const out = { lines: [] }; let asc0 = size * 0.8;
    lines.forEach((ln, li) => {
      let a = size * 0.8, d = size * 0.22;
      ln.fr.forEach(fr => { if (!fr.sp) { a = Math.max(a, fr.a); d = Math.max(d, fr.d); } });
      const lh = Math.max(size * lineH, a + d + size * 0.14), base = y + (lh - (a + d)) / 2 + a;
      if (li === 0) asc0 = base;
      let x = align === 'center' ? (W - ln.w) / 2 : align === 'right' ? W - ln.w : 0;
      ln.fr.forEach(fr => {
        if (!fr.sp) {
          fr.it.forEach(q => { q.x += x + fr.dx; q.y += base; if (q.pts) q.pts = q.pts.map(p => [p[0] + x + fr.dx, p[1] + base]); items.push(q); });
          if (fr.str) runs.push({ s: fr.str, x, y: base, f: fr.f, c: fr.c });
        }
        x += fr.w;
      });
      out.lines.push({ y: base, w: ln.w });
      y += lh;
    });
    items.forEach((q, i) => { q.i = i; });
    box = { w: W, h: y, asc: asc0, lines: out.lines, items, runs, n: items.length, size };
    if (boxCache.size > 1500) boxCache.clear(); boxCache.set(key, box);
    return box;
  }

  /* draw(ctx, box, x, y, p, {color, col, mode})
     p=0..1 書寫進度；mode 'stroke'（描邊→填色）或 'fade'（逐字淡入）；col(name)→顏色 */
  function draw(ctx, box, x, y, p, o) {
    if (p <= 0) return;
    const base = o.color, col = o.col, n = box.n, a0 = ctx.globalAlpha;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (p >= 1) { /* 靜態：能合併的字合成一串畫，繪圖指令最少 */
      let f = null, c = null;
      const setc = cc => { const v = cc ? col(cc) : base; if (v !== c) { c = v; ctx.fillStyle = v; ctx.strokeStyle = v; } };
      for (const r of box.runs) { if (r.f !== f) { f = r.f; ctx.font = f; } setc(r.c); ctx.fillText(r.s, x + r.x, y + r.y); }
      for (const q of box.items) {
        if (q.r) continue; setc(q.c);
        if (q.k === 0) { if (q.f !== f) { f = q.f; ctx.font = f; } if (q.sy) { ctx.save(); ctx.translate(x + q.x, y + q.y + q.cy); ctx.scale(1, q.sy); ctx.fillText(q.ch, 0, q.sz * 0.25); ctx.restore(); } else ctx.fillText(q.ch, x + q.x, y + q.y); }
        else if (q.k === 1) ctx.fillRect(x + q.x, y + q.y, q.w, q.h);
        else if (q.k === 2) { ctx.lineWidth = q.lw; ctx.beginPath(); q.pts.forEach((pt, i) => (i ? ctx.lineTo(x + pt[0], y + pt[1]) : ctx.moveTo(x + pt[0], y + pt[1]))); ctx.stroke(); }
        else if (q.k === 3) { ctx.save(); ctx.translate(x, y + box.asc); ctx.fill(q.p2d); ctx.restore(); }
      }
      return;
    }
    const stroke = o.mode !== 'fade', w = n <= 1 ? 1 : U.clamp(5 / n, 0.1, 0.55);
    let f = null;
    for (const q of box.items) {
      const st = n <= 1 ? 0 : (q.i / (n - 1)) * (1 - w), g = U.win(p, st, st + w); if (g <= 0) continue;
      const c = q.c ? col(q.c) : base; ctx.fillStyle = c; ctx.strokeStyle = c;
      const fa = stroke ? U.win(g, 0.45, 1) : g, sa = stroke ? 1 - U.win(g, 0.62, 1) : 0, sp = U.win(g, 0, 0.7);
      if (q.k === 0) {
        if (q.f !== f) { f = q.f; ctx.font = f; }
        const tall = q.sy; if (tall) { ctx.save(); ctx.translate(x + q.x, y + q.y + q.cy); ctx.scale(1, q.sy); }
        const gx = tall ? 0 : x + q.x, gy = tall ? q.sz * 0.25 : y + q.y;
        if (sa > 0) { const L = q.sz * 6.5; ctx.globalAlpha = a0 * sa; ctx.lineWidth = Math.max(0.8, q.sz / 34); ctx.setLineDash([L * sp, L * 2]); ctx.strokeText(q.ch, gx, gy); ctx.setLineDash([]); }
        if (fa > 0) { ctx.globalAlpha = a0 * fa; ctx.fillText(q.ch, gx, gy); }
        if (tall) ctx.restore();
      } else if (q.k === 1) { ctx.globalAlpha = a0 * g; ctx.fillRect(x + q.x, y + q.y, q.w * (stroke ? U.win(g, 0, 0.8) : 1), q.h); }
      else if (q.k === 2) {
        let L = 0; for (let i = 1; i < q.pts.length; i++) L += Math.hypot(q.pts[i][0] - q.pts[i - 1][0], q.pts[i][1] - q.pts[i - 1][1]);
        ctx.globalAlpha = a0 * (stroke ? 1 : g); ctx.lineWidth = q.lw; if (stroke) ctx.setLineDash([L * g, L * 2]);
        ctx.beginPath(); q.pts.forEach((pt, i) => (i ? ctx.lineTo(x + pt[0], y + pt[1]) : ctx.moveTo(x + pt[0], y + pt[1]))); ctx.stroke(); ctx.setLineDash([]);
      } else if (q.k === 3) {
        ctx.save(); ctx.translate(x, y + box.asc);
        if (sa > 0) { ctx.globalAlpha = a0 * sa; ctx.lineWidth = Math.max(0.8, box.size / 34); ctx.setLineDash([q.len * sp, q.len * 2]); ctx.stroke(q.p2d); ctx.setLineDash([]); }
        if (fa > 0) { ctx.globalAlpha = a0 * fa; ctx.fill(q.p2d); }
        ctx.restore();
      }
    }
    ctx.globalAlpha = a0;
  }

  /* 把文字縮到放得下：先換行，再縮字，最後才截斷（回傳 box 與實際用的字級） */
  function fit(str, o, maxW, maxH, minSize) {
    let size = o.size; minSize = minSize || Math.max(11, size * 0.6);
    for (let i = 0; i < 12; i++) {
      const b = layout(str, Object.assign({}, o, { size, maxW }));
      if ((b.w <= maxW + 0.5 && b.h <= maxH + 0.5) || size <= minSize) return { box: b, size, ok: b.w <= maxW + 0.5 && b.h <= maxH + 0.5 };
      size = Math.max(minSize, size * 0.92);
    }
    return { box: layout(str, Object.assign({}, o, { size, maxW })), size, ok: false };
  }

  K.text = { layout, draw, fit, measure, mathjax: null, _parseTex: parseTex, clearCache() { lastFont = ''; wCache.clear(); boxCache.clear(); texCache.clear(); } };
})(Kinema);

/* Kinema — scene：演員節點、畫筆、時間軸編譯、排版（分區／鏡頭自動取景／標籤避讓）、重疊檢查
   流程：new Scene(spec) → 建節點 → 編譯時間軸（世界座標，跟畫面大小無關）
        → layout(W,H) 排版（跟畫面大小有關，可重複呼叫）→ evaluate(t) 算出某一刻的狀態 → 由 player 畫出來 */
(function (K) {
  'use strict';
  const U = K.util, RAD = Math.PI / 180, ZERO = [0, 0, 0, 0];

  /* ================= 節點 ================= */
  class Node {
    constructor(spec, def, scene) {
      this.id = spec.id; this.type = def.type; this.def = def; this.spec = spec; this.scene = scene;
      const flowType = def.space === 'flow';
      this.space = flowType && !spec.at ? 'flow' : 'world';
      this.unit = flowType ? 'px' : (def.unit || 'world');
      this.zone = this.space === 'flow' ? (spec.in || null) : 'stage';
      this.z = spec.z != null ? spec.z : (def.z || 0);
      const at = spec.at || [0, 0];
      this.base = { x: +at[0] || 0, y: +at[1] || 0, rot: +spec.rot || 0, s: isFinite(+spec.scale) && spec.scale !== null && spec.scale !== "" ? +spec.scale : 1, op: spec.opacity == null ? 1 : +spec.opacity, p: 0, dx: 0, dy: 0, glow: 0, bk: 0, gpart: null, color: spec.color || def.color || null };
      if (def.state) Object.assign(this.base, def.state(this));
      this.st = Object.assign({}, this.base); this.logic = Object.assign({}, this.base);
      this.tracks = {}; this.spans = []; this.fx = 0; this.fy = 0; this.fk = 1; this.maxW = Infinity; this.pad = null;
      this.label = spec.label != null && !def.ownLabel ? { text: String(spec.label), slot: spec.labelAt || null, fixed: !!spec.labelAt, box: null } : null;
      this.deps = def.deps ? def.deps(this) : [];
      this.auto = true;   /* 沒被 show 點名的演員，開場自動進場 */
    }
    init(R) { this.R = R; this.pad = null; if (this.def.init) this.def.init(this, R); if (this.label) this.label.box = R.text(this.label.text, { size: R.S * 0.86 }); }
    box() { return this.def.box ? this.def.box(this, this.R) : ZERO; }
    pivot() {
      if (this.unit !== 'px') return ZERO;
      const b = this.box(), a = this.spec.anchor || 'center';
      return [a === 'left' ? b[0] : a === 'right' ? b[2] : (b[0] + b[2]) / 2, a === 'top' ? b[1] : a === 'bottom' ? b[3] : (b[1] + b[3]) / 2];
    }
    revealDur() { const d = this.def.reveal ? this.def.reveal(this) : 0.8; return U.clamp(d, 0.3, 3); }
    visible() { return this.st.p > 0 && this.st.op > 0.01; }
    /* 世界座標下的範圍（world 單位的部分會跟鏡頭縮放，l/t/r/b 是固定的 px） */
    item() {
      const st = this.st, b = this.box(), pad = this.pad || ZERO, x = st.x + st.dx, y = st.y * this.scene.ys + st.dy;
      if (this.unit === 'world') { const q = K.xformBox(b, st.s, -st.rot * RAD); return { x0: x + q[0], y0: y - q[3], x1: x + q[2], y1: y - q[1], l: -pad[0], t: -pad[1], r: pad[2], b: pad[3] }; }
      const pv = this.pivot(), q = K.xformBox([b[0] - pv[0], b[1] - pv[1], b[2] - pv[0], b[3] - pv[1]], st.s, -st.rot * RAD);
      return { x0: x, y0: y, x1: x, y1: y, l: q[0], t: q[1], r: q[2], b: q[3] };
    }
    /* 具名錨點（世界座標）：c l r t b，或演員自己定義的（例如 gate 的 out） */
    anchor(name) {
      const st = this.st, b = this.box(), A = this.def.anchors ? this.def.anchors(this) : null;
      let p = A && A[name];
      if (!p) { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; p = { c: [cx, cy], l: [b[0], cy], r: [b[2], cy], t: [cx, b[1]], b: [cx, b[3]], o: [0, 0] }[name || 'c'] || [cx, cy]; }
      const a = -st.rot * RAD, c = Math.cos(a), s = Math.sin(a), k = this.unit === 'world' ? st.s : 0;
      return [st.x + st.dx + (p[0] * c - p[1] * s) * k, st.y * this.scene.ys + st.dy - (p[0] * s + p[1] * c) * k];
    }
    activeAt(t) { for (const s of this.spans) if (t >= s[0] - 0.02 && t <= s[1] + 0.02) return true; return false; }
  }
  K.Node = Node;

  /* ================= 畫筆：所有演員都用它畫，才會有一致的筆觸與書寫效果 ================= */
  class Pen {
    constructor(R) { this.R = R; }
    begin(ctx, n, u, dpr) { this.fills = []; this.ctx = ctx; this.n = n; this.p = n.st.p; this.u = u; this.dpr = dpr || 1; this.T = this.R.T; this.Q = this.R.Q; return this; }
    col(c) { return K.color(this.T, c); }
    px(v) { return v / this.u; }
    /* 畫一個形狀。style：{stroke, fill, lw, fa(填色不透明度), dash, glow:false}；a,b：在整體進度中的哪一段出現 */
    part(sh, style, a, b) {
      let p = this.p; if (a != null) p = U.win(p, a, b); if (p <= 0 || !sh) return;
      const ctx = this.ctx, u = this.u, a0 = ctx.globalAlpha, T = this.T;
      const stroke = style.stroke ? this.col(style.stroke) : null, fill = style.fill ? this.col(style.fill) : null;
      const lw = (style.lw || T.lw) / u, fa = style.fa == null ? 1 : style.fa;
      if (fill && fa > 0.3 && sh.box && this.fills) this.fills.push({ b: sh.box, c: K.mix(T.bg, fill, Math.min(1, fa)) });      /* 記下這塊底色，等一下寫在上面的字要跟它比對比 */
      const gq = this.Q.glow, soft = gq === 'soft' && stroke && T.glow && style.glow !== false && !style.dash;
      const glow = stroke && T.glow && gq === true && style.glow !== false && !style.dash;
      ctx.lineCap = style.cap || 'round'; ctx.lineJoin = 'round';
      if (p >= 1 || this.Q.write === 'fade' || style.dash) {
        const al = p >= 1 ? 1 : p;
        if (fill) { ctx.globalAlpha = a0 * fa * al; ctx.fillStyle = fill; ctx.fill(sh.p2d); }
        if (stroke) {
          ctx.globalAlpha = a0 * al; ctx.strokeStyle = stroke; ctx.lineWidth = lw;
          if (style.dash) ctx.setLineDash(style.dash.map(v => v / u));
          if (glow) { ctx.shadowColor = stroke; ctx.shadowBlur = 7 * T.glow * this.dpr; }
          if (soft) { ctx.globalAlpha = a0 * al * 0.2 * T.glow; ctx.lineWidth = lw * 2.8; ctx.stroke(sh.p2d); ctx.globalAlpha = a0 * al; ctx.lineWidth = lw; }   /* 便宜的柔光：底下墊一條寬的半透明線，不用模糊 */
          ctx.stroke(sh.p2d);
          if (glow) ctx.shadowBlur = 0;
          if (style.dash) ctx.setLineDash([]);
        }
        ctx.globalAlpha = a0; return;
      }
      /* 書寫中：先描邊（0→70%），再填色（40%→100%）；只有填色的形狀會先出現一條細邊再淡掉 */
      const sp = U.win(p, 0, 0.7), fp = U.win(p, 0.4, 1);
      if (fill && fp > 0) { ctx.globalAlpha = a0 * fa * fp; ctx.fillStyle = fill; ctx.fill(sh.p2d); }
      ctx.strokeStyle = stroke || fill; ctx.lineWidth = stroke ? lw : Math.min(lw, 1.4 / u);
      ctx.globalAlpha = a0 * (stroke ? 1 : 1 - fp);
      if (ctx.globalAlpha > 0.01) { ctx.setLineDash([sh.len * sp, sh.len + 1]); ctx.stroke(sh.p2d); ctx.setLineDash([]); }
      ctx.globalAlpha = a0;
    }
    line(x1, y1, x2, y2, style, a, b) { this.part(K.geom.line(x1, y1, x2, y2), style, a, b); }
    /* 箭頭（線＋實心箭頭），head 是 px */
    arrow(x1, y1, x2, y2, style, a, b) {
      const h = (style.head || 11) / this.u, ang = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
      if (L < 1e-9) return;
      const bx = x2 - Math.cos(ang) * Math.min(h * 0.8, L), by = y2 - Math.sin(ang) * Math.min(h * 0.8, L);
      const aa = a == null ? 0 : a, bb = b == null ? 1 : b, mid = aa + (bb - aa) * 0.75;
      this.part(K.geom.line(x1, y1, bx, by), style, aa, mid);
      const hh = Math.min(h, L), w = hh * 0.42;
      const head = K.geom.poly([[x2, y2], [x2 - Math.cos(ang) * hh + Math.sin(ang) * w, y2 - Math.sin(ang) * hh - Math.cos(ang) * w], [x2 - Math.cos(ang) * hh - Math.sin(ang) * w, y2 - Math.sin(ang) * hh + Math.cos(ang) * w]], true);
      this.part(head, { fill: style.stroke, glow: false }, mid, bb);
    }
    /* 文字。box 由 R.text() 排好；ax/ay：0 左／上、0.5 置中、1 右／下 */
    text(box, x, y, o, a, b) {
      let p = this.p; if (a != null) p = U.win(p, a, b); if (p <= 0 || !box) return;
      o = o || {}; const ctx = this.ctx, u = this.u, ax = o.ax == null ? 0.5 : o.ax, ay = o.ay == null ? 0.5 : o.ay;
      ctx.save(); ctx.translate(x, y); if (u !== 1) ctx.scale(1 / u, 1 / u);
      let tc = o.raw || this.col(o.color);
      /* 字寫在有底色的形狀上：對比不到 3 就自動換成墨色或背景色中比較清楚的那個（深色圓圈上的字不會再看不見） */
      if (this.fills && this.fills.length) { for (let i = this.fills.length - 1; i >= 0; i--) { const f = this.fills[i], b = f.b; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) { const cr = K.contrast(tc, f.c); if (cr != null && cr < 3) { const a1 = K.contrast(this.T.ink, f.c) || 0, a2 = K.contrast(this.T.bg, f.c) || 0; tc = a1 >= a2 ? this.T.ink : this.T.bg; this.fixes = (this.fixes | 0) + 1; } break; } } }
      K.text.draw(ctx, box, -box.w * ax, -box.h * ay, p, { color: tc, col: c => this.col(c), mode: this.Q.write });
      ctx.restore();
    }
  }
  K.Pen = Pen;

  /* ================= 時間軸 ================= */
  function valAt(list, t, base) {
    for (let i = list.length - 1; i >= 0; i--) {
      const tr = list[i]; if (tr.t0 > t) continue;
      if (tr.set !== undefined) return tr.set;
      const d = tr.t1 - tr.t0, u = d <= 0 ? 1 : U.clamp((t - tr.t0) / d, 0, 1);
      return tr.fn ? tr.fn(u, Math.min(t, tr.t1) - tr.t0) : tr.a + (tr.b - tr.a) * tr.e(u);
    }
    return base;
  }

  /* 編譯器：動詞用它把「要做什麼」變成時間軸上的軌道 */
  class Compiler {
    constructor(scene) { this.scene = scene; this.t0 = 0; this.end = 0; }
    warn(m) { this.scene.warn(m); }
    node(id) { const n = this.scene.byId[id] || K.partOwner(this.scene, id); if (!n) this.warn('找不到演員「' + id + '」'); return n; }
    nodes(v) { if (v === 'all') return this.scene.nodes.filter(n => !n.sys); return U.arr(v).map(id => this.node(id)).filter(Boolean); }
    cur(n, prop) { return n.logic[prop]; }
    _push(n, prop, tr) { (n.tracks[prop] || (n.tracks[prop] = [])).push(tr); if (tr.t1 > this.end) this.end = tr.t1; if (tr.t1 > tr.t0) n.spans.push([tr.t0, tr.t1]); else n.spans.push([tr.t0, tr.t0 + 0.05]); }
    /* 數值補間 */
    tween(n, prop, to, dur, o) {
      o = o || {}; const t0 = this.t0 + (o.delay || 0), list = n.tracks[prop];
      const a = o.from != null ? o.from : list && list.length ? valAt(list, t0, n.base[prop]) : n.logic[prop];
      this._push(n, prop, { t0, t1: t0 + Math.max(0, dur), a: a == null ? 0 : a, b: to, e: K.easeOf(o.ease) });
      n.logic[prop] = to; return t0 + dur;
    }
    /* 函數軌道：f(u, 秒) → 值（物理運動、抖動用） */
    fn(n, prop, dur, f, o) {
      o = o || {}; const t0 = this.t0 + (o.delay || 0);
      this._push(n, prop, { t0, t1: t0 + dur, fn: f });
      n.logic[prop] = o.end !== undefined ? o.end : f(1, dur); return t0 + dur;
    }
    /* 瞬間切換（非數值，或不需要過場） */
    set(n, prop, val, delay) { const t0 = this.t0 + (delay || 0); this._push(n, prop, { t0, t1: t0, set: val }); n.logic[prop] = val; }
    show(n, how, dur, delay) {
      delay = delay || 0; if (n.logic.p >= 1 && n.logic.op > 0) return this.t0 + delay;
      how = how || n.def.how || 'write';
      if (n.logic.op !== 1 && how !== 'fade') this.set(n, 'op', n.base.op || 1, delay);
      if (how === 'fade') { this.set(n, 'p', 1, delay); return this.tween(n, 'op', n.base.op || 1, dur || 0.5, { delay, from: 0, ease: 'out' }); }
      if (how === 'slide' || how === 'drop') {      /* slide：從下方滑進來；drop：從上面掉下來彈一下 */
        this.set(n, 'p', 1, delay); const off = n.space === 'flow' ? (how === 'drop' ? -46 : 34) : (how === 'drop' ? -1.1 : 0.8) * (n.space === 'flow' ? 1 : -1), d0 = n.logic.dy;
        this.tween(n, 'op', n.base.op || 1, Math.min(0.35, dur || 0.5), { delay, from: 0, ease: 'out' });
        return this.tween(n, 'dy', d0, dur || (how === 'drop' ? 0.75 : 0.55), { delay, from: d0 + off, ease: how === 'drop' ? 'bounce' : 'out' });
      }
      if (how === 'pop') { this.set(n, 'p', 1, delay); const s = n.logic.s; return this.tween(n, 's', s, dur || 0.5, { delay, from: 0, ease: 'back' }); }
      return this.tween(n, 'p', 1, dur || n.revealDur(), { delay, from: 0, ease: 'inOut' });
    }
    hide(n, dur, delay) {
      delay = delay || 0; if (n.logic.p <= 0) return this.t0 + delay;
      const op = n.logic.op, e = this.tween(n, 'op', 0, dur || 0.4, { delay, ease: 'in' });
      this.set(n, 'p', 0, delay + (dur || 0.4)); this.set(n, 'op', op, delay + (dur || 0.4) + 0.001); return e;
    }
    /* 臨時加一個輔助演員（例如拋體的軌跡線、碰撞的火花） */
    add(spec) { const n = this.scene.addNode(spec); if (n) { n.auto = false; n.aux = true; } return n; }
    /* 執行一個動作物件 */
    run(a) {
      for (const k in a) { const v = K.verbs[k]; if (v) { v.compile(a, this); return true; } }
      this.warn('看不懂的動作：' + JSON.stringify(a).slice(0, 80)); return false;
    }
  }
  K.Compiler = Compiler;

  /* ================= 場景 ================= */
  class Scene {
    constructor(spec, env) {
      this.spec = spec = spec || {}; this.warnings = []; this.nodes = []; this.byId = {}; this.steps = []; this.duration = 0;
      this.T = env.T; this.Q = env.Q; this.inset = env.inset || {};
      this.cam = { s: 1, z: 1, ox: 0, oy: 0 }; this.zones = {};
      /* ys：有座標軸而且 y 範圍跟 x 範圍差很多時，y 方向另外縮放（位置用資料座標，形狀不變形） */
      this.ys = 1; const w0 = spec.world || {}, ax = (spec.actors || []).find(a => a && a.type === 'axes');
      /* 12/15（Richard 截圖：半徑 2 的圓在 y 軸到 3）：只有「純函數圖」才可以壓 y 方向；
         場上有圓、多邊形、箭頭、角度等幾何圖形時一律等比例，否則圓、角度、長度都會跟刻度對不上。
         另外 x、y 範圍差不多（0.4～1.2 倍，含正方形）時不壓。 */
      const FN = /^(axes|plot|point|tangent|secant|area|riemann|text|formula|list|table|readout|dot|brace)$/;
      if (w0.yscale) this.ys = +w0.yscale; else if (ax && ax.x && ax.y && (spec.actors || []).every(a => !a || FN.test(a.type))) { const rx = ax.x[1] - ax.x[0], ry = ax.y[1] - ax.y[0], asp = ry / rx; if (rx > 0 && ry > 0 && (asp < 0.4 || asp > 1.2)) this.ys = 0.62 * rx / ry; }
      /* 系統節點：鏡頭、標題、字幕 */
      this.camNode = { id: '@cam', sys: true, base: { m: 0, ra: null, rb: null }, st: {}, logic: { m: 0, ra: null, rb: null }, tracks: {}, spans: [], activeAt: Node.prototype.activeAt };
      try { if (K.stripEmoji && K.stripEmoji(spec)) this.warnings.push('場景裡有表情符號（emoji），已經拿掉：畫面一律用引擎的圖形，不用 emoji'); } catch (e) { }
      try { if (K.hoistSets) K.hoistSets(spec); } catch (e) { }
      (spec.actors || []).forEach(a => this.addNode(a));
      if (spec.title) { const n = this.addNode({ id: '@title', type: 'text', text: String(spec.title), size: 1.3, weight: 700, in: 'title' }); n.sys = true; }
      this.caps = [];
      (spec.steps || []).forEach((s, i) => { if (s && s.caption) { const n = this.addNode({ id: '@cap' + i, type: 'text', text: String(s.caption), in: 'caption', align: 'center', color: 'grey' }); n.sys = true; n.auto = false; this.caps.push({ i, n }); } });
      const hasWorld = this.nodes.some(n => n.space === 'world' && !n.sys);
      this.hasWorld = hasWorld;
      this.nodes.forEach(n => { if (n.space === 'flow' && !n.zone) n.zone = hasWorld ? 'side' : 'stage'; if (n.space === 'flow' && n.zone === 'stage' && hasWorld) { n.zone = 'side'; } });
      this.buildR(900, 560); this.nodes.forEach(n => n.init(this.R));
      this.compile();
    }
    warn(m) { if (!this.warnings.includes(m)) this.warnings.push(m); }
    addNode(a) {
      if (!a || typeof a !== 'object') return null;
      const spec = Object.assign({}, a); if (!spec.type) spec.type = 'text';
      const def = K.actors[spec.type];
      if (!def) { this.warn('沒有「' + spec.type + '」這種演員（已略過）。可用：' + Object.keys(K.actors).join('、')); return null; }
      if (!spec.id) spec.id = U.uid(spec.type);
      if (this.byId[spec.id]) { this.warn('演員 id 重複：' + spec.id); spec.id = U.uid(spec.id + '_'); }
      const n = new Node(spec, def, this); this.nodes.push(n); this.byId[spec.id] = n;
      if (this.R) { if (n.space === 'flow' && !n.zone) n.zone = this.hasWorld ? 'side' : 'stage'; n.init(this.R); }
      return n;
    }
    buildR(W, H) {
      const S = U.clamp(Math.sqrt(W * H) / 34, 13, 26), T = this.T, Q = this.Q;
      this.R = { W, H, S, T, Q, col: c => K.color(T, c), text: (str, o) => { o = o || {}; return K.text.layout(str, Object.assign({ font: T.font }, o, { size: o.size || S })); } };
      this.pen = new Pen(this.R);
    }
    /* 世界座標點：[x,y]、'id'、'id.錨點' */
    point(ref) {
      if (Array.isArray(ref)) return [+ref[0] || 0, (+ref[1] || 0) * this.ys];
      const m = String(ref).split('.'), n = this.byId[m[0]]; if (!n) return [0, 0];
      return n.anchor(m[1] || 'c');
    }

    /* ---------- 編譯時間軸 ---------- */
    compile() {
      const C = new Compiler(this), steps = this.spec.steps || [];
      /* 被 show 點名的演員開場先藏起來 */
      steps.forEach(s => U.arr(s && s.do).forEach(a => { if (a && a.show != null) U.arr(a.show).forEach(id => { const n = this.byId[id]; if (n) n.auto = false; }); }));
      this.nodes.forEach(n => { if (n.spec.show === false || n.spec.hidden) n.auto = false; });
      /* 開場：標題先寫，其餘自動進場的演員依序出現（不會同時冒出來） */
      let t = 0.15; C.t0 = t;
      const title = this.byId['@title']; if (title) { title.auto = false; t = C.show(title, 'write', 0.8) + 0.1; }
      const autos = this.nodes.filter(n => n.auto && !n.sys); let lag = autos.length > 8 ? 0.08 : 0.16, end = t;
      autos.forEach((n, i) => { C.t0 = t + i * lag; end = Math.max(end, C.show(n, n.spec.how)); });
      t = autos.length ? end + 0.35 : t;
      this.intro = t;
      let prevCap = null;
      steps.forEach((s, si) => {
        s = s || {}; const st = { i: si, t0: t, cue: s.wait === 'cue' || s.cue === true };
        C.end = t;
        const cap = this.caps.find(c => c.i === si);
        if (cap) { C.t0 = t; let d = 0; if (prevCap) { C.hide(prevCap.n, 0.2); d = 0.2; } C.show(cap.n, 'fade', 0.35, d); prevCap = cap; }
        let at = t + (cap ? 0.15 : 0); const stag = s.lag == null ? 0.14 : +s.lag;
        U.arr(s.do).forEach((a, i) => {
          if (!a || typeof a !== 'object') return;
          C.t0 = at + (+a.delay || 0); const e0 = C.end; C.end = C.t0; C.run(a);
          const e = C.end; C.end = Math.max(e0, e);
          at = s.seq ? e + (s.gap == null ? 0.1 : +s.gap) : at + stag;
        });
        st.t1 = Math.max(C.end, t + 0.3);
        const read = cap ? Math.min(3, 0.6 + String(s.caption).length * 0.07) : 0.5;
        st.t2 = st.t1 + (s.hold != null ? +s.hold : read);
        t = st.t2; this.steps.push(st);
      });
      this.duration = t + 0.2;
      this.nodes.concat([this.camNode]).forEach(n => { for (const k in n.tracks) n.tracks[k].sort((a, b) => a.t0 - b.t0); n.spans.sort((a, b) => a[0] - b[0]); });
      this.times = null;
    }
    evaluate(t) {
      for (const n of this.nodes) { const st = n.st, b = n.base; for (const k in b) st[k] = b[k]; for (const k in n.tracks) st[k] = valAt(n.tracks[k], t, b[k]); }
      for (const n of this.nodes) if (n.def.derive) n.def.derive(n);
      const c = this.camNode; for (const k in c.base) c.st[k] = c.base[k]; for (const k in c.tracks) c.st[k] = valAt(c.tracks[k], t, c.base[k]);
      this.t = t;
    }
    sampleTimes(max) {
      const out = new Set([0, this.duration]); this.steps.forEach(s => { out.add(s.t0); out.add(s.t1); out.add(s.t2); });
      const step = Math.max(0.2, this.duration / (max || 160)); for (let t = 0; t < this.duration; t += step) out.add(+t.toFixed(3));
      return Array.from(out).sort((a, b) => a - b);
    }

    /* ---------- 排版 ---------- */
    layout(W, H) {
      this.buildR(W, H); const R = this.R, S = R.S, ins = this.inset;
      const m = U.clamp(Math.min(W, H) * 0.04, 10, 28);
      let x0 = m + (ins.left || 0), y0 = m + (ins.top || 0), x1 = W - m - (ins.right || 0), y1 = H - m - (ins.bottom || 0);
      const Z = this.zones = {}, gap = m * 0.7;
      const byZone = z => this.nodes.filter(n => n.space === 'flow' && n.zone === z);
      this.nodes.forEach(n => { n.maxW = Infinity; n.fk = 1; });
      /* 標題區 */
      const title = this.byId['@title'];
      if (title) { title.maxW = x1 - x0; title.init(R); const b = title.box(); Z.title = [x0, y0, x1, y0 + b[3]]; title.fx = x0 + (b[2] - b[0]) / 2; title.fy = y0 + b[3] / 2; y0 += b[3] + gap * 0.6; }
      /* 字幕區：固定留兩行的高度，每一句各自縮到放得下 */
      if (this.caps.length) {
        const ch = S * 1.36 * 2; Z.caption = [x0, y1 - ch, x1, y1];
        this.caps.forEach(c => { const n = c.n; n.maxW = x1 - x0; n.fitH = ch; n.init(R); n.fx = (x0 + x1) / 2; n.fy = y1 - ch / 2; });
        y1 -= ch + gap * 0.6;
      }
      /* 側欄：橫向畫面放右邊，直向放下面 */
      const side = byZone('side');
      if (side.length) {
        const land = (x1 - x0) / (y1 - y0) > 1.15 || !this.hasWorld && (x1 - x0) > 520;
        if (land) { let w = U.clamp((x1 - x0) * 0.36, 180, 420); side.forEach(n => { n.maxW = w; n.init(R); }); w = U.clamp(Math.max.apply(0, side.map(n => n.box()[2] - n.box()[0])) + 2, Math.min(w, 150), w); Z.side = [x1 - w, y0, x1, y1]; x1 -= w + gap * 1.6; }
        else { const h = (y1 - y0) * 0.4; Z.side = [x0, y1 - h, x1, y1]; y1 -= h + gap; }
        this.flow(side, Z.side, 'left');
      }
      Z.stage = [x0, y0, x1, y1];
      const stageFlow = byZone('stage');
      if (stageFlow.length) this.arrange(stageFlow, Z.stage);
      this.nodes.forEach(n => { if (n.space === 'world') { n.maxW = Infinity; n.init(R); } });
      /* 鏡頭取景 → 標籤避讓 → 再取景一次 */
      this.times = this.sampleTimes(84);
      if (this.hasWorld) { this.nodes.forEach(n => { if (n.label && !n.label.fixed) n.label.slot = n.def.labelAt || 'N'; }); this.fit(); this.solveLabels(); this.fit(); }
      else { this.cam = { s: 1, z: 1, ox: (x0 + x1) / 2, oy: (y0 + y1) / 2 }; }
      this._report = null;                       /* 版面檢查改成「有人要看才算」，不佔開場第一格的時間 */
      if (this.t != null) this.evaluate(this.t);
      return this;
    }
    get report() { if (!this._report) { const t = this.t; this._report = this.audit(); if (t != null) this.evaluate(t); } return this._report; }
    set report(v) { this._report = v; }
    /* 直向堆疊（側欄）：放不下就整區等比例縮小（縮小後可用寬度變大，重新換行） */
    flow(nodes, zone, align) {
      const R = this.R, W = zone[2] - zone[0], H = zone[3] - zone[1], g = R.S * 0.7;
      /* 太寬的那一個自己縮；整欄太高才全部一起縮（縮小後可用寬度變大，重新換行） */
      let ks = [], gk = 1;
      for (let it = 0; it < 4; it++) {
        nodes.forEach(n => { n.maxW = W / gk; n.init(R); });
        ks = nodes.map(n => { const b = n.box(); return Math.min(1, (W / gk) / Math.max(1, b[2] - b[0])); });
        const h = nodes.reduce((s, n, i) => s + (n.box()[3] - n.box()[1]) * ks[i], 0) + g * (nodes.length - 1);
        if (h * gk <= H + 0.5) break;
        gk = Math.max(0.45, gk * Math.max(0.7, H / (h * gk)) * 0.98);
        if (gk <= 0.45) { this.warn('側欄內容太多，字已縮到最小，請減少條目或拆成兩個場景'); break; }
      }
      if (ks.some(k => k * gk < 0.5)) this.warn('側欄有一行太長（已縮小），請改短或換行');
      let y = zone[1];
      nodes.forEach((n, i) => { const b = n.box(), k = ks[i] * gk, w = (b[2] - b[0]) * k, h = (b[3] - b[1]) * k; n.fk = k; n.fx = align === 'left' ? zone[0] + w / 2 : (zone[0] + zone[2]) / 2; n.fy = y + h / 2; y += h + g * gk; });
    }
    /* 沒有世界座標的場景：圖表類演員自動排成一列／一欄，置中，放不下就等比例縮小 */
    arrange(nodes, zone) {
      const R = this.R, W = zone[2] - zone[0], H = zone[3] - zone[1], g = R.S * 1.5, mode = this.spec.arrange || 'auto';
      nodes.forEach(n => { n.maxW = W; n.init(R); });
      const sz = () => nodes.map(n => { const b = n.box(); return [b[2] - b[0], b[3] - b[1]]; });
      let d = sz();
      const rowW = d.reduce((s, v) => s + v[0], 0) + g * (d.length - 1), rowH = Math.max.apply(0, d.map(v => v[1]));
      const colW = Math.max.apply(0, d.map(v => v[0])), colH = d.reduce((s, v) => s + v[1], 0) + g * (d.length - 1);
      const kr = Math.min(1, W / rowW, H / rowH), kc = Math.min(1, W / colW, H / colH);
      const row = mode === 'row' || (mode !== 'column' && nodes.length > 1 && kr >= kc - 0.02 && kr > 0.8);
      let k = row ? kr : kc;
      if (!row && k < 1) { /* 一欄放不下：縮小後重新換行一次 */ nodes.forEach(n => { n.maxW = W / k; n.init(R); }); d = sz(); const w2 = Math.max.apply(0, d.map(v => v[0])), h2 = d.reduce((s, v) => s + v[1], 0) + g * (d.length - 1); k = Math.min(1, W / w2, H / h2); }
      /* 內容很少的圖（樹、堆積、優先佇列…）放大到佔舞台約七成，不要小小一個擠在中間 */
      if (k >= 1) { const w1 = row ? rowW : colW, h1 = row ? rowH : colH, TEXTY = { text: 1, formula: 1, list: 1, readout: 1 }, cap = nodes.some(n => n.def.grow) ? 2.6 : nodes.some(n => !TEXTY[n.type]) ? 2 : 1.35; k = U.clamp(Math.min(W * 0.66 / w1, H * 0.74 / h1), 1, cap); }
      if (k < 0.5) this.warn('舞台內容太多（縮到 ' + Math.round(k * 100) + '%），請拆成兩個場景');
      const tw = row ? d.reduce((s, v) => s + v[0], 0) + g * (d.length - 1) : Math.max.apply(0, d.map(v => v[0])), th = row ? Math.max.apply(0, d.map(v => v[1])) : d.reduce((s, v) => s + v[1], 0) + g * (d.length - 1);
      let x = (zone[0] + zone[2]) / 2 - tw * k / 2, y = (zone[1] + zone[3]) / 2 - th * k / 2;
      nodes.forEach((n, i) => {
        n.fk = k;
        if (row) { n.fx = x + d[i][0] * k / 2; n.fy = (zone[1] + zone[3]) / 2; x += (d[i][0] + g) * k; }
        else { n.fx = (zone[0] + zone[2]) / 2; n.fy = y + d[i][1] * k / 2; y += (d[i][1] + g) * k; }
      });
    }
    labelItem(n, h, slot, resolved) {
      if (n.def.labelHost && !resolved) h = n.def.labelHost(n, h) || h;
      const L = n.label, w = L.box.w, hh = L.box.h, g = 6, cxw = (h.x0 + h.x1) / 2, cyw = (h.y0 + h.y1) / 2, cl = (h.l + h.r) / 2, ct = (h.t + h.b) / 2;
      switch (slot) {
        case 'S': return { x0: cxw, x1: cxw, y0: h.y0, y1: h.y0, l: cl - w / 2, r: cl + w / 2, t: h.b + g, b: h.b + g + hh };
        case 'E': return { x0: h.x1, x1: h.x1, y0: cyw, y1: cyw, l: h.r + g, r: h.r + g + w, t: ct - hh / 2, b: ct + hh / 2 };
        case 'W': return { x0: h.x0, x1: h.x0, y0: cyw, y1: cyw, l: h.l - g - w, r: h.l - g, t: ct - hh / 2, b: ct + hh / 2 };
        case 'NE': return { x0: h.x1, x1: h.x1, y0: h.y1, y1: h.y1, l: h.r + 2, r: h.r + 2 + w, t: h.t - hh - 2, b: h.t - 2 };
        case 'NW': return { x0: h.x0, x1: h.x0, y0: h.y1, y1: h.y1, l: h.l - 2 - w, r: h.l - 2, t: h.t - hh - 2, b: h.t - 2 };
        case 'SE': return { x0: h.x1, x1: h.x1, y0: h.y0, y1: h.y0, l: h.r + 2, r: h.r + 2 + w, t: h.b + 2, b: h.b + 2 + hh };
        case 'SW': return { x0: h.x0, x1: h.x0, y0: h.y0, y1: h.y0, l: h.l - 2 - w, r: h.l - 2, t: h.b + 2, b: h.b + 2 + hh };
        case 'C': return { x0: cxw, x1: cxw, y0: cyw, y1: cyw, l: cl - w / 2, r: cl + w / 2, t: ct - hh / 2, b: ct + hh / 2 };
        default: return { x0: cxw, x1: cxw, y0: h.y1, y1: h.y1, l: cl - w / 2, r: cl + w / 2, t: h.t - g - hh, b: h.t - g };
      }
    }
    itemRect(it, c) { c = c || this.cam; return [c.ox + c.z * (it.x0 * c.s + it.l), c.oy + c.z * (-it.y1 * c.s + it.t), c.ox + c.z * (it.x1 * c.s + it.r), c.oy + c.z * (-it.y0 * c.s + it.b)]; }
    /* 某節點目前的畫面外框 */
    rectOf(n, c) {
      if (n.space === 'flow') { const b = n.box(), st = n.st, k = n.fk * st.s, w = (b[2] - b[0]) * k / 2, h = (b[3] - b[1]) * k / 2, x = n.fx + st.dx * n.fk, y = n.fy + st.dy * n.fk; return [x - w, y - h, x + w, y + h]; }
      return this.itemRect(n.item(), c);
    }
    labelRect(n, c) { return this.itemRect(this.labelItem(n, n.item(), n.label.slot), c); }
    /* 鏡頭取景：把整段時間軸上所有東西出現過的範圍都算進來，找出放得下的最大比例尺 */
    fit() {
      const Z = this.zones.stage, items = [], W = Z[2] - Z[0], H = Z[3] - Z[1], world = this.spec.world || {};
      const stage = this.nodes.filter(n => n.space === 'world');
      for (const t of this.times) { this.evaluate(t); for (const n of stage) { if (!n.visible() || n.def.noFit) continue; const it = n.item(); items.push(it); if (n.label) items.push(this.labelItem(n, it, n.label.slot)); } }
      if (world.view) items.push({ x0: world.view[0], x1: world.view[1], y0: world.view[2], y1: world.view[3], l: 0, t: 0, r: 0, b: 0 });
      if (!items.length) { this.cam = { s: 60, z: 1, ox: (Z[0] + Z[2]) / 2, oy: (Z[1] + Z[3]) / 2 }; return; }
      const ext = s => { let L = 1e9, Rr = -1e9, T = 1e9, B = -1e9; for (const it of items) { const l = it.x0 * s + it.l, r = it.x1 * s + it.r, t = -it.y1 * s + it.t, b = -it.y0 * s + it.b; if (l < L) L = l; if (r > Rr) Rr = r; if (t < T) T = t; if (b > B) B = b; } return [L, T, Rr, B]; };
      const cap = W / (world.minSpan || 3);
      let z = 1, s = 0, e = null;
      for (; z >= 0.35; z -= 0.08) {
        const w = W / z, h = H / z, e0 = ext(1e-6);
        if (e0[2] - e0[0] > w || e0[3] - e0[1] > h) continue;
        let lo = 1e-6, hi = cap; const eh = ext(hi);
        if (eh[2] - eh[0] <= w && eh[3] - eh[1] <= h) lo = hi;
        else for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, em = ext(mid); if (em[2] - em[0] <= w && em[3] - em[1] <= h) lo = mid; else hi = mid; }
        s = lo; e = ext(s); break;
      }
      if (!e) { z = 0.35; s = 1e-6; e = ext(s); this.warn('舞台上的東西太多，放不下'); }
      if (z < 0.6) this.warn('舞台內容太擠（縮到 ' + Math.round(z * 100) + '%），請減少演員或拆成兩個場景');
      this.cam = { s, z, ox: (Z[0] + Z[2]) / 2 - z * (e[0] + e[2]) / 2, oy: (Z[1] + Z[3]) / 2 - z * (e[1] + e[3]) / 2 };
    }
    /* 標籤避讓：每個標籤在八個方位裡挑「跟別人重疊最少、不出界」的位置 */
    solveLabels() {
      const labeled = this.nodes.filter(n => n.label && n.space === 'world'); if (!labeled.length) return;
      const Z = this.zones.stage, stage = this.nodes.filter(n => n.space === 'world'), times = this.times.filter((_, i) => i % Math.ceil(this.times.length / 40) === 0);
      const SLOTS = ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW'];
      const frames = times.map(t => { this.evaluate(t); return stage.filter(n => n.visible() && !n.def.noFit).map(n => ({ n, it: n.def.labelHost ? n.def.labelHost(n, n.item()) || n.item() : n.item(), r: this.rectOf(n), soft: !!n.def.soft, obs: n.def.obstacles ? n.def.obstacles(n).map(o => this.itemRect(o)) : null })); });
      const chosen = new Map();
      for (const n of labeled) {
        if (n.label.fixed) { chosen.set(n, n.label.slot); continue; }
        const pref = n.def.labelSlots || SLOTS; let best = pref[0], bc = Infinity;
        pref.forEach((slot, si) => {
          let cost = si * 2;
          for (const fr of frames) {
            const me = fr.find(f => f.n === n); if (!me) continue;
            const r = this.itemRect(this.labelItem(n, me.it, slot, true));
            cost += 12 * (Math.max(0, Z[0] - r[0]) + Math.max(0, r[2] - Z[2]) + Math.max(0, Z[1] - r[1]) + Math.max(0, r[3] - Z[3])) * (r[3] - r[1]);
            for (const f of fr) {
              if (f.obs) { if (f.n !== n || n.def.selfObs) for (const o of f.obs) cost += 3 * U.rectArea(r, o); } else if (f.n !== n) cost += U.rectArea(r, f.r) * (f.soft ? 0.15 : 1);
              const s2 = chosen.get(f.n); if (f.n !== n && s2) cost += 4 * U.rectArea(r, this.itemRect(this.labelItem(f.n, f.it, s2, true)));
            }
          }
          if (cost < bc - 1e-6) { bc = cost; best = slot; }
        });
        n.label.slot = best; chosen.set(n, best);
      }
    }
    /* 檢查：有沒有東西出界、有沒有字疊在一起。回傳 {errors, soft}（給測試與操作者自我修正用） */
    audit() {
      const errors = new Set(), soft = new Set(), Z = this.zones, tol = 2;
      const zoneOf = n => (n.space === 'world' ? Z.stage : Z[n.zone]) || [0, 0, this.R.W, this.R.H];
      const out = (r, z) => r[0] < z[0] - tol || r[1] < z[1] - tol || r[2] > z[2] + tol || r[3] > z[3] + tol;
      const times = this.times || this.sampleTimes(160);
      for (const t of times) {
        this.evaluate(t); const cam = this.camAt(), zoomed = this.camNode.st.m > 0.001, texts = [], bodies = [];
        for (const n of this.nodes) {
          if (!n.visible()) continue; const s0 = n.st.s; if (s0 > n.base.s) n.st.s = n.base.s; const r = this.rectOf(n, cam), z = zoneOf(n); n.st.s = s0;
          if (!zoomed && !n.def.noFit && out(r, z)) errors.add('「' + n.id + '」超出' + (n.space === 'world' ? '舞台' : n.zone) + '範圍');
          const isText = n.unit === 'px';
          /* 演員內部自我檢查（樹的說明、卡片上的字…）：字要在它的框裡、字不壓到別的字或別的圖形 */
          if (n.def.parts && n.st.p >= 1) {
            const ps = n.def.parts(n), hit = (a, b) => a[0] < b[2] - 1 && a[2] > b[0] + 1 && a[1] < b[3] - 1 && a[3] > b[1] + 1;
            ps.forEach((a, i) => {
              if (a.in != null) { const b = ps[a.in].r; if (a.r[0] < b[0] - 1 || a.r[2] > b[2] + 1 || a.r[1] < b[1] - 1 || a.r[3] > b[3] + 1) errors.add('「' + n.id + '」裡的「' + a.id + '」超出它的框'); }
              if (a.kind !== 'text' || a.solo) return;
              ps.forEach((b, j) => { if (j === i || b.solo || a.in === j || (b.kind === 'text' && j < i)) return; if (hit(a.r, b.r)) errors.add('「' + n.id + '」裡的「' + a.id + '」和「' + b.id + '」重疊'); });
            });
          }
          (isText ? texts : bodies).push({ n, r, id: n.id });
          if (n.label && n.space === 'world') { const lr = this.labelRect(n, cam); if (!zoomed && out(lr, z)) errors.add('「' + n.id + '」的標籤超出舞台'); texts.push({ n, r: lr, id: n.id + ' 的標籤', own: n }); }
        }
        for (let i = 0; i < texts.length; i++) {
          for (let j = i + 1; j < texts.length; j++) { const a = texts[i], b = texts[j]; if (a.n === b.n) continue; if (a.n.sys && b.n.sys && a.n.zone === b.n.zone) continue; if (U.rectArea(a.r, b.r) > 6) errors.add('「' + a.id + '」和「' + b.id + '」的文字重疊'); }
          for (const b of bodies) { const a = texts[i]; if (a.own === b.n || a.n === b.n || b.n.def.soft || a.n.def.over) continue; if (U.rectArea(a.r, b.r) > 12) soft.add('「' + a.id + '」蓋到「' + b.id + '」'); }
        }
      }
      return { errors: Array.from(errors), soft: Array.from(soft) };
    }
    /* 目前的鏡頭（含 focus 動作造成的推近） */
    camAt() {
      const c = this.cam, m = this.camNode.st.m; if (!m || m <= 0) return c;
      const Z = this.zones.stage, W = Z[2] - Z[0], H = Z[3] - Z[1];
      const fitRect = [(Z[0] - c.ox) / (c.z * c.s), -(Z[3] - c.oy) / (c.z * c.s), (Z[2] - c.ox) / (c.z * c.s), -(Z[1] - c.oy) / (c.z * c.s)];
      const ra = this.camNode.st.ra || fitRect, rb = this.camNode.st.rb || fitRect, r = [0, 1, 2, 3].map(i => U.lerp(ra[i], rb[i], m));
      const s = Math.min(W / Math.max(1e-6, r[2] - r[0]), H / Math.max(1e-6, r[3] - r[1])) / c.z;
      return { s, z: c.z, ox: (Z[0] + Z[2]) / 2 - c.z * s * (r[0] + r[2]) / 2, oy: (Z[1] + Z[3]) / 2 + c.z * s * (r[1] + r[3]) / 2 };
    }
  }
  K.Scene = Scene;
  /* 線段沿途的小障礙物（世界座標、y 向上），讓標籤避開「線」而不是避開整個外框 */
  K.segItems = function (x1, y1, x2, y2, n, pad) {
    const out = []; pad = pad == null ? 5 : pad; n = n || 8;
    for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; out.push({ x0: x, x1: x, y0: y, y1: y, l: -pad, t: -pad, r: pad, b: pad }); }
    return out;
  };

  /* ================= 通用動詞 ================= */
  const V = K.defVerb;
  V('show', { doc: '讓演員出現', args: { show: 'id 或 id 陣列', how: "'write'（預設，描邊再填色）｜'fade'｜'pop'（彈出）｜'slide'（從下方滑入）｜'drop'（掉下來彈一下）", dur: '秒', lag: '多個演員之間的間隔秒數' },
    compile(a, C) { C.nodes(a.show).forEach((n, i) => C.show(n, a.how, a.dur, i * (a.lag == null ? 0.14 : a.lag))); } });
  V('hide', { doc: '讓演員消失', args: { hide: 'id 或 id 陣列', how: "'fade'（預設）｜'shrink'（縮小消失）", dur: '秒' }, compile(a, C) { C.nodes(a.hide).forEach(n => { if (a.how === 'shrink') { const s0 = n.logic.s; C.tween(n, 's', s0 * 0.4, a.dur || 0.4, { ease: 'in' }); C.hide(n, a.dur || 0.4); C.set(n, 's', s0, (a.dur || 0.4) + 0.05); } else C.hide(n, a.dur); }); } });
  /* 聚光：把注意力放在某幾個演員上，其他的變暗（比放大更不打擾版面） */
  V('spotlight', { doc: "聚光：指定的演員保持明亮，其他全部變暗。講到哪裡就亮哪裡。{spotlight:'off'} 全部恢復", args: { spotlight: "id、id 陣列，或 'off'", dim: '其他演員的亮度（預設 0.22）', dur: '秒' },
    compile(a, C) {
      const off = a.spotlight === 'off' || a.spotlight === false, keep = off ? [] : C.nodes(a.spotlight), dur = a.dur == null ? 0.5 : +a.dur, dim = a.dim == null ? 0.22 : +a.dim;
      C.scene.nodes.forEach(n => { if (n.sys || n.def.internal || String(n.id)[0] === '@' || n.logic.op <= 0.01 || n.logic.p < 1) return; const base = n.base.op || 1, lit = off || keep.includes(n) || keep.some(k => k.deps && n.deps.includes(k.id)) || keep.some(k => k.deps.includes(n.id)); const to = lit ? base : base * dim; if (Math.abs(n.logic.op - to) > 0.01) C.tween(n, 'op', to, dur, { ease: 'out' }); });
    } });
  /* 慶祝／強調的粒子：從演員中心噴出來（位置只跟進度有關，可以拖時間軸） */
  V('burst', { doc: '從演員身上噴出一圈彩色粒子（答對了、重點出現時用，不要濫用）', args: { burst: 'id 或 id 陣列', dur: '秒（預設 1.1）' },
    compile(a, C) { C.nodes(a.burst).forEach(n => { C.tween(n, 'bk', 1, a.dur == null ? 1.1 : +a.dur, { from: 0.001, ease: 'linear' }); C.set(n, 'bk', 0, (a.dur == null ? 1.1 : +a.dur) + 0.02); }); } });
  V('move', { doc: '移動（世界座標）', args: { move: 'id', to: '[x,y] 絕對位置', by: '[dx,dy] 相對位移', dur: '秒（預設 1）', ease: "'smooth'｜'linear'｜'out'｜'in'｜'back'｜'bounce'", arc: '弧形路徑的高度' },
    compile(a, C) {
      const n = C.node(a.move); if (!n) return; const dur = a.dur == null ? 1 : +a.dur, o = { ease: a.ease };
      if (n.space === 'flow') { const by = a.by || [0, 0]; if (a.to) C.warn('「' + n.id + '」是自動排版的演員，只能用 by 位移'); C.tween(n, 'dx', n.logic.dx + by[0], dur, o); C.tween(n, 'dy', n.logic.dy - by[1], dur, o); return; }
      const to = a.to ? [+a.to[0], +a.to[1]] : [n.logic.x + (a.by ? +a.by[0] : 0), n.logic.y + (a.by ? +a.by[1] : 0)];
      C.tween(n, 'x', to[0], dur, o); C.tween(n, 'y', to[1], dur, o);
      if (a.arc) C.fn(n, 'dy', dur, u => Math.sin(Math.PI * u) * a.arc, { end: 0 });
    } });
  V('rotate', { doc: '旋轉（度，逆時針為正）', args: { rotate: 'id', to: '角度', by: '相對角度', dur: '秒' },
    compile(a, C) { const n = C.node(a.rotate); if (n) C.tween(n, 'rot', a.to != null ? +a.to : n.logic.rot + (+a.by || 0), a.dur == null ? 1 : +a.dur, { ease: a.ease }); } });
  V('scale', { doc: '縮放', args: { scale: 'id', to: '倍率', dur: '秒' }, compile(a, C) { const n = C.node(a.scale); if (n) C.tween(n, 's', +a.to || 1, a.dur == null ? 0.8 : +a.dur, { ease: a.ease }); } });
  V('set', { doc: '改演員的屬性（數值會平滑過渡，例如切線的 x、黎曼和的 n）', args: { set: 'id', '<屬性>': '新值', dur: '秒', ease: '緩動' },
    compile(a, C) {
      const n = C.node(a.set); if (!n) return; const dur = a.dur == null ? 1 : +a.dur;
      for (const k in a) {
        if (k === 'set' || k === 'dur' || k === 'ease' || k === 'delay') continue;
        if (!(k in n.base)) { C.warn('「' + n.id + '」（' + n.type + '）沒有屬性 ' + k + '；可用：' + Object.keys(n.base).filter(x => !/^(dx|dy|glow|p)$/.test(x)).join(', ')); continue; }
        if (typeof a[k] === 'number' && typeof n.base[k] === 'number' && !(n.def.discrete && n.def.discrete.includes(k))) C.tween(n, k, a[k], dur, { ease: a.ease });
        else C.set(n, k, a[k]);
      }
    } });
  function indicate(C, n, glow, amp, dur) {
    dur = dur || 0.9; const s = n.logic.s;
    C.fn(n, 's', dur, u => s * (1 + amp * Math.sin(Math.PI * u)), { end: s });
    if (glow) C.fn(n, 'glow', dur, u => Math.sin(Math.PI * u), { end: 0 });
  }
  K.indicate = indicate;
  /* 'id' 或 'id.部位'（部位＝樹／堆積的節點值、優先佇列的項目名稱）。框一定是照引擎算出來的真實外框畫的 */
  /* 模型常把示意圖的「部位」當成演員（'plateA'、'pl.plateA'、'cell.葉綠體'）：找得到擁有這個部位的示意圖就用它，不要整張失敗 */
  K.partOwner = function (scene, ref) {
    ref = String(ref == null ? '' : ref); if (!ref) return null; const i = ref.indexOf('.');
    if (i > 0 && scene.byId[ref.slice(0, i)]) return scene.byId[ref.slice(0, i)];
    const key = i > 0 ? ref.slice(i + 1) : ref;
    return scene.nodes.find(n => n.D && n.D.L && n.D.L.some(p => p.k === key)) || null;
  };
  function partRef(C, ref) {
    ref = String(ref); let n = C.scene.byId[ref], part = null;
    if (!n) { const i = ref.indexOf('.'); if (i > 0) { n = C.scene.byId[ref.slice(0, i)]; part = ref.slice(i + 1); } }
    if (!n) { n = K.partOwner(C.scene, ref); if (n) part = ref.indexOf('.') > 0 && C.scene.byId[ref.slice(0, ref.indexOf('.'))] ? ref.slice(ref.indexOf('.') + 1) : ref; }
    if (!n) { C.warn('找不到演員「' + ref + '」'); return null; }
    if (part != null && !n.def.partBox) { C.warn('「' + n.id + '」（' + n.type + '）不能指定部位，改框整個'); part = null; }
    return { n, part };
  }
  V('highlight', { doc: "強調：外框亮一下（整個演員會輕微放大）。可指定部位：'樹id.節點值'", args: { highlight: "id、'id.部位' 或陣列", dur: '秒' },
    compile(a, C) { U.arr(a.highlight).forEach(r => { const q = partRef(C, r); if (!q) return; C.set(q.n, 'gpart', q.part); if (q.part == null) indicate(C, q.n, true, 0.08, a.dur); else C.fn(q.n, 'glow', a.dur || 1.1, u => Math.sin(Math.PI * u), { end: 0 }); }); } });
  V('frame', { doc: "畫一個留著不消失的外框，框住演員或它的某個部位（框的位置由引擎照真實外框算，含留白）。off:true 拿掉", args: { frame: "id 或 'id.部位'（例如 'tree.B'、'heap.3'、'pq.A'）", off: 'true 拿掉外框' },
    compile(a, C) { const q = partRef(C, a.frame); if (!q) return; if (!a.off) C.set(q.n, 'gpart', q.part); C.tween(q.n, 'glow', a.off ? 0 : 1, 0.4, { ease: 'out' }); } });
  V('pulse', { doc: '脈動一下（不亮框）', args: { pulse: 'id 或 id 陣列' }, compile(a, C) { C.nodes(a.pulse).forEach(n => indicate(C, n, false, 0.14, a.dur || 0.6)); } });
  V('shake', { doc: '左右抖動', args: { shake: 'id', amp: '幅度（世界單位，預設 0.08）' },
    compile(a, C) { C.nodes(a.shake).forEach(n => { const amp = a.amp == null ? (n.space === 'flow' ? 6 : 0.08) : +a.amp; C.fn(n, 'dx', a.dur || 0.5, u => Math.sin(u * Math.PI * 7) * amp * (1 - u), { end: 0 }); }); } });
  V('recolor', { doc: '換顏色（只能用主題色名）', args: { recolor: 'id', color: '色名' }, compile(a, C) { const n = C.node(a.recolor); if (n) C.set(n, 'color', a.color); } });
  V('wait', { doc: '停一下', args: { wait: '秒' }, compile(a, C) { C.end = Math.max(C.end, C.t0 + (+a.wait || 0)); } });
  V('focus', { doc: '鏡頭推近到某些演員（"all" 回到全景）', args: { focus: "id、id 陣列或 'all'", pad: '留白比例（預設 0.25）', dur: '秒' },
    compile(a, C) {
      const cam = C.scene.camNode, dur = a.dur == null ? 1.1 : +a.dur; let rect = null;
      if (a.focus !== 'all') {
        const ns = C.nodes(a.focus).filter(n => n.space === 'world'); if (!ns.length) return;
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        ns.forEach(n => { const keep = n.st; n.st = n.logic; const it = n.item(); n.st = keep; x0 = Math.min(x0, it.x0); y0 = Math.min(y0, it.y0); x1 = Math.max(x1, it.x1); y1 = Math.max(y1, it.y1); });
        const pad = a.pad == null ? 0.25 : +a.pad, w = Math.max(x1 - x0, 0.5), h = Math.max(y1 - y0, 0.5);
        rect = [x0 - w * pad, y0 - h * pad - 0.3, x1 + w * pad, y1 + h * pad + 0.3];
      }
      C.set(cam, 'ra', cam.logic.m >= 1 ? cam.logic.rb : null); C.set(cam, 'rb', rect);
      C.tween(cam, 'm', 1, dur, { from: 0, ease: 'smooth' });
      if (!rect) C.set(cam, 'm', 0, dur + 0.001), C.set(cam, 'rb', null, dur + 0.001);
    } });
})(Kinema);

/* Kinema — player：把場景畫到 Canvas 上，並負責省運算
   省運算的手段（由上到下越來越省）：
   1. 沒有東西在動就不重畫（停留、暫停、播完時 CPU／GPU 用量是 0）
   2. 靜止的底層演員先畫到快取畫布，每一幀只貼一張圖＋重畫正在動的
   3. 畫質分級 high → mid → low → static（解析度、發光、書寫方式、幀率）
   4. 監測實際幀時間，跟不上就自動降一級（只降不升，避免忽好忽壞）
   5. 捲出畫面、分頁在背景時完全停止 */
(function (K) {
  'use strict';
  const U = K.util, RAD = Math.PI / 180;

  class Player {
    constructor(target, spec, o) {
      o = this.o = o || {};
      const el = typeof target === 'string' ? document.querySelector(target) : target;
      if (el && el.tagName === 'CANVAS') { this.canvas = el; this.host = el.parentNode; }
      else { this.host = el; this.canvas = document.createElement('canvas'); this.canvas.style.cssText = 'display:block;width:100%;height:100%'; if (el) el.appendChild(this.canvas); this.own = true; }
      this.ctx = this.canvas.getContext('2d');
      const q0 = o.quality || K.quality;      /* K.quality：App 設定可以一次指定所有動畫的畫質（'auto'／high／mid／low／static） */
      this.auto = !q0 || q0 === 'auto';
      this.tier = this.auto ? K.guessTier() : q0;
      if (!K.tiers[this.tier]) this.tier = 'high';
      if (this.auto && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) this.tier = 'static';
      this.themeOpt = o.theme || 'auto';
      this.T = K.resolveTheme(this.themeOpt, this.host);
      this.t = 0; this.playing = false; this.speed = o.speed || 1; this.released = new Set(); this.raf = 0; this.visible = true;
      this.fixed = o.width && o.height ? [o.width, o.height] : null;
      this.st = { frames: 0, drawn: 0, skipped: 0, ema: 0, drawMs: 0, slow: 0, downgrades: 0, cacheHits: 0, partial: 0, full: 0 };
      this.pace = 1; this.vs = 0; this._tick = 0; this.pf = { dt: new Float32Array(900), dr: new Float32Array(900), n: 0, out: 0, t0: 0 };
      this.cache = { canvas: null, key: '' };
      this.load(spec);
      if (K._players) K._players.add(this);
      /* 指標事件：轉給有互動的演員（3D 視窗拖曳旋轉、滾輪／兩指縮放）。沒有演員要接就完全不攔，頁面照常捲動 */
      { const cv = this.canvas, hit = (ev, type, arg) => {
          const r = cv.getBoundingClientRect(), mx = (ev.clientX - r.left) * (this.W / (r.width || this.W)), my = (ev.clientY - r.top) * (this.H / (r.height || this.H)); let done = false;
          for (let i = this.order.length - 1; i >= 0 && !done; i--) { const n = this.order[i]; if (!n.def.pointer || n.space !== 'flow' || !n.visible()) continue; const b = n.box(), k = n.fk * n.st.s; const lx = (mx - n.fx) / k + (b[0] + b[2]) / 2, ly = (my - n.fy) / k + (b[1] + b[3]) / 2; if (type !== 'down' && type !== 'zoom' && this._grab && this._grab !== n) continue; if (n.def.pointer(n, type, lx, ly, arg)) { done = true; if (type === 'down') this._grab = n; } }
          return done; };
        const pts = new Map(); let pinch = 0;
        this._pd = ev => { pts.set(ev.pointerId, [ev.clientX, ev.clientY]); if (pts.size === 2) { const a = [...pts.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (this._grab) { this._grab.def.pointer(this._grab, 'up'); } return; } if (hit(ev, 'down')) { ev.stopPropagation(); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} cv.style.touchAction = 'none'; } };
        this._pm = ev => { if (pts.has(ev.pointerId)) pts.set(ev.pointerId, [ev.clientX, ev.clientY]); if (pts.size === 2 && pinch && this._grab) { const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (hit(ev, 'zoom', d / pinch)) { pinch = d; ev.stopPropagation(); this.cache.key = ''; this.render(true); } return; } if (this._grab && hit(ev, 'move')) { ev.stopPropagation(); ev.preventDefault(); this.cache.key = ''; this.render(true); } };
        this._pu = ev => { pts.delete(ev.pointerId); if (pts.size < 2) pinch = 0; if (this._grab && !pts.size) { hit(ev, 'up'); this._grab = null; cv.style.touchAction = ''; } };
        this._wh = ev => { if (hit(ev, 'zoom', ev.deltaY < 0 ? 1.1 : 1 / 1.1)) { ev.preventDefault(); ev.stopPropagation(); this.cache.key = ''; this.render(true); } };
        cv.addEventListener('pointerdown', this._pd); cv.addEventListener('pointermove', this._pm); cv.addEventListener('pointerup', this._pu); cv.addEventListener('pointercancel', this._pu); cv.addEventListener('wheel', this._wh, { passive: false });
      }
      this._onResize = () => this.resize();
      if (!this.fixed && window.ResizeObserver && this.host) { this.ro = new ResizeObserver(this._onResize); this.ro.observe(this.own ? this.host : this.canvas); }
      if (this.themeOpt === 'auto' && window.MutationObserver && document.body) { /* body 的 class／style 常常在變（老師開始講話、拖曳畫板…），跟配色無關的變動不能觸發重新排版：
           先比對配色簽章，真的換主題才重排，而且併到下一格做 */
        this._tsig = K.themeSig(this.T);
        this.mo = new MutationObserver(() => { if (this._moq) return; this._moq = requestAnimationFrame(() => { this._moq = 0; if (this.dead || this.themeOpt !== 'auto') return; const T = K.resolveTheme('auto', this.host), g = K.themeSig(T); if (g !== this._tsig) { this._tsig = g; this.T = T; this.resize(); } }); }); this.mo.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] }); }
      if (window.IntersectionObserver && o.pauseOffscreen !== false) { this.io = new IntersectionObserver(es => { this.visible = es[es.length - 1].isIntersecting; if (this.visible) { if (this.wantPlay) this.play(); else this.render(true); } else if (this.playing) { this.pause(); this.wantPlay = true; } }); this.io.observe(this.canvas); }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!this.dead) { K.text.clearCache(); this.resize(); } });
      /* 列印／存 PDF：自動換成白底配色並停在最後一格 */
      this._bp = () => { this._printKeep = { t: this.t, theme: this.themeOpt }; this.setTheme('print'); this.seek(this.scene.duration); };
      this._ap = () => { if (this._printKeep) { this.setTheme(this._printKeep.theme); this.seek(this._printKeep.t); this._printKeep = null; } };
      if (o.print !== false) { window.addEventListener('beforeprint', this._bp); window.addEventListener('afterprint', this._ap); }
      if (o.autoplay !== false) this.play();
    }
    get Q() { return K.tiers[this.tier]; }
    get duration() { return this.scene.duration; }
    get warnings() { return this.scene.warnings; }
    get report() { return this.scene.report; }
    load(spec) {
      if (this.scene) this.scene.nodes.forEach(n => { if (n.def.dispose) n.def.dispose(n); });
      this.scene = new K.Scene(spec, { T: this.T, Q: this.Q, inset: this.o.inset });
      this.t = 0; this.released.clear(); this.resize();
    }
    size() {
      if (this.fixed) return this.fixed;
      const r = (this.own && this.host ? this.host : this.canvas).getBoundingClientRect();
      return [Math.max(120, Math.round(r.width) || 640), Math.max(90, Math.round(r.height) || 400)];
    }
    resize() {
      if (this.dead) return;
      const [W, H] = this.size(), dpr = Math.min(this.o.dpr || window.devicePixelRatio || 1, this.Q.dpr) * (this.o.scale || 1);
      this.W = W; this.H = H; this.dpr = dpr;
      const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
      if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
      if (this.fixed) { this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px'; }
      this.scene.T = this.T; this.scene.Q = this.Q;
      this.scene.layout(W, H);
      const ns = this.scene.nodes;
      this.order = ns.map((n, i) => ({ n, i })).sort((a, b) => (a.n.space === b.n.space ? 0 : a.n.space === 'world' ? -1 : 1) || a.n.z - b.n.z || a.i - b.i).map(o => o.n);
      this.cache.key = ''; this.clean = false; this._prev = null;
      this.render(true);
    }
    /* 自動降畫質：只換畫布解析度與畫法，不重新排版（排版結果跟畫質無關），所以切換的那一格不會頓 */
    retier() {
      const dpr = Math.min(this.o.dpr || window.devicePixelRatio || 1, this.Q.dpr) * (this.o.scale || 1);
      if (dpr !== this.dpr) { this.dpr = dpr; this.canvas.width = Math.round(this.W * dpr); this.canvas.height = Math.round(this.H * dpr); }
      this.scene.Q = this.Q; if (this.scene.R) this.scene.R.Q = this.Q;
      this.cache.key = ''; this.clean = false; this._prev = null; this.render(true);
    }
    setTheme(th) { this.themeOpt = th; this.T = K.resolveTheme(th, this.host); this._tsig = K.themeSig(this.T); this.resize(); }
    setQuality(q) { if (q === 'auto') { this.auto = true; q = K.guessTier(); } else this.auto = false; if (K.tiers[q]) { this.tier = q; this.resize(); } }

    /* ---------- 播放控制 ---------- */
    play() { this.wantPlay = true; if (this.playing || this.dead) return this; if (this.t >= this.scene.duration - 1e-3) this.t = 0, this.released.clear(); this.playing = true; this.last = 0; this.kick(); return this; }
    pause() { this.playing = false; this.wantPlay = false; this.perfEmit(); return this; }
    seek(t) { this.t = U.clamp(t, 0, this.scene.duration); this.scene.steps.forEach(s => { if (s.t0 <= this.t) this.released.add(s.i); }); this.clean = false; this.render(true); return this; }
    /* 放行下一個等待中的步驟（語音講到這裡時呼叫）；沒有在等就跳到下一步開頭 */
    next() {
      const steps = this.scene.steps, cur = steps.find(s => s.cue && !this.released.has(s.i) && s.t0 >= this.t - 0.05);
      if (cur && Math.abs(cur.t0 - this.t) < 0.06) { this.released.add(cur.i); return this.play(); }
      const nx = steps.find(s => s.t0 > this.t + 0.05); if (nx) { steps.forEach(s => { if (s.t0 <= nx.t0) this.released.add(s.i); }); this.t = nx.t0; this.clean = false; }
      return this.play();
    }
    step(i) { const s = this.scene.steps[i]; if (s) { this.seek(s.t0); this.released.add(s.i); } return this; }
    replay() { this.t = 0; this.released.clear(); this.clean = false; return this.play(); }
    kick() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(ts => this.loop(ts)); }
    loop(ts) {
      this.raf = 0; if (this.dead || !this.playing) return;
      const Q = this.Q, s = this.st;
      /* 螢幕更新間隔（60／90／120Hz 都有）：取最近看到的最短間隔 */
      if (this._raw) { const rd = ts - this._raw; if (rd > 3 && rd < 60) this.vs = this.vs ? (rd < this.vs ? rd : this.vs * 0.97 + rd * 0.03) : rd; }
      this._raw = ts;
      const vs = this.vs || 16.7;
      /* 節拍：平常每次螢幕更新都畫；引擎自己畫不完就固定「每兩次畫一次」。
         固定節拍的 45／30 格看起來是順的，忽快忽慢的 50 格反而像卡頓 */
      if (Q.fps < 31) { if (this.last && ts - this.last < 1000 / Q.fps - 2) { this.kick(); return; } }
      else if (this.last && ++this._tick < this.pace) { this.kick(); return; }
      this._tick = 0;
      const dt = this.last ? Math.min(100, ts - this.last) : 0, raw = this.last ? ts - this.last : 0; this.last = ts;
      let t = this.t + dt / 1000 * this.speed;
      /* 等待語音提示的步驟：停在它前面 */
      for (const st of this.scene.steps) if (st.cue && !this.released.has(st.i) && this.t <= st.t0 && t >= st.t0) { t = st.t0; this.t = t; this.playing = false; this.wantPlay = false; this.render(); this.perfEmit(); if (this.o.onCue) this.o.onCue(st.i, this); return; }
      const si = this.stepIndex(t);
      if (t >= this.scene.duration) { this.t = this.scene.duration; this.playing = false; this.wantPlay = false; this.render(true); this.perfEmit(); if (this.o.onEnd) this.o.onEnd(this); return; }
      this.t = t;
      if (si !== this._si) { this._si = si; if (this.o.onStep) this.o.onStep(si, this); }
      const d0 = performance.now(), drew = this.render(), own = performance.now() - d0;
      if (drew && raw > 0) {
        const want = Q.fps < 31 ? 1000 / Q.fps : vs * this.pace, late = raw > want * 1.6, pf = this.pf;
        if (!pf.n) pf.t0 = d0;
        const k = pf.n % 900; pf.dt[k] = raw; pf.dr[k] = own; pf.n++;
        if (late && own < want * 0.5) pf.out++;                 /* 這一格慢，但引擎自己只花一點點：是頁面其他東西拖慢的 */
        s.ema = s.ema ? s.ema * 0.9 + raw * 0.1 : raw;
        if (late) s.slow++; else s.slow = Math.max(0, s.slow - 1);
        /* 畫質監測：連續跟不上就降一級（少像素、少效果）；已經最低還跟不上，就把節拍放慢一拍換取穩定 */
        if (this.auto && s.slow > 12) {
          const i = K.tierOrder.indexOf(this.tier); s.slow = 0; s.ema = 0;
          if (i >= 0 && i < K.tierOrder.length - 1) { this.tier = K.tierOrder[i + 1]; s.downgrades++; this.retier(); if (this.o.onQuality) this.o.onQuality(this.tier, this); }
          else if (this.pace < 3 && Q.fps > 30) this.pace++;
        }
        else if (Q.fps > 30) { if (this.pace === 1 && s.drawMs > vs * 0.75 && s.drawn > 20) this.pace = 2; }
      }
      this.kick();
    }
    /* ---------- 流暢度記錄（真機上貼回來看的那一行）---------- */
    perf() {
      const pf = this.pf, n = Math.min(pf.n, 900), s = this.st; if (!n) return null;
      const a = Array.from(pf.dt.subarray(0, n)).sort((x, y) => x - y), d = pf.dr.subarray(0, n);
      let sum = 0, ds = 0, dm = 0, over = 0; for (let i = 0; i < n; i++) { sum += a[i]; ds += d[i]; if (d[i] > dm) dm = d[i]; if (a[i] > 34) over++; }
      const fo = this.canvas.closest && this.canvas.closest('foreignObject'), tot = s.partial + s.full;
      const r = { title: String(this.scene.spec && this.scene.spec.title || '').slice(0, 24), frames: n, fps: +(1000 / (sum / n)).toFixed(1), hz: Math.round(1000 / (this.vs || 16.7)), p95: Math.round(a[Math.floor(n * 0.95)]), worst: Math.round(a[n - 1]), over33: +(over / n * 100).toFixed(1),
        drawAvg: +(ds / n).toFixed(1), drawMax: +dm.toFixed(1), outside: +(pf.out / Math.max(1, pf.n) * 100).toFixed(1), tier: this.tier, dpr: +this.dpr.toFixed(2), px: [this.canvas.width, this.canvas.height], pace: this.pace, partial: tot ? Math.round(s.partial / tot * 100) : 0, downgrades: s.downgrades, host: fo ? 'svg' : 'html', actors: this.scene.nodes.length };
      r.verdict = r.over33 < 3 ? '順' : (r.drawAvg > 1000 / r.hz * 0.6 || r.outside < r.over33 * 0.5) ? '引擎畫太慢' : '引擎外拖慢';
      r.line = 'Kinema｜' + r.title + '｜' + r.fps + ' 格/秒（螢幕 ' + r.hz + 'Hz，每 ' + r.pace + ' 次畫一格）｜卡頓格 ' + r.over33 + '%｜最慢 ' + r.worst + 'ms｜引擎每格 ' + r.drawAvg + 'ms（最多 ' + r.drawMax + '）｜引擎外拖慢 ' + r.outside + '%｜' + r.tier + ' ' + r.px[0] + '×' + r.px[1] + '｜局部重畫 ' + r.partial + '%｜降級 ' + r.downgrades + '｜' + r.actors + ' 個物件｜' + r.host + '｜判斷：' + r.verdict;
      return r;
    }
    perfEmit() {
      if (this.pf.n < 30) return; const r = this.perf(); this.pf.n = 0; this.pf.out = 0; if (!r) return;
      K.perfLog.push(r); if (K.perfLog.length > 40) K.perfLog.shift();
      try { if (this.o.onPerf) this.o.onPerf(r, this); if (K.onPerf) K.onPerf(r, this); } catch (e) {}
    }
    stepIndex(t) { const s = this.scene.steps; let k = -1; for (let i = 0; i < s.length; i++) if (s[i].t0 <= t) k = i; return k; }

    /* ---------- 繪圖 ---------- */
    render(force) {
      if (this.dead || !this.order) return false;
      const sc = this.scene, Q = this.Q; let t = this.t;
      if (Q.snap) { /* static：只顯示每一步完成後的畫面（像投影片） */ let s = 0; if (t >= sc.intro) s = sc.intro; for (const st of sc.steps) if (t >= st.t1) s = st.t1; else if (t >= st.t0) s = Math.max(s, st.t0); t = t >= sc.duration ? sc.duration : s; }
      const cam0 = sc.camNode, camActive = cam0.activeAt(t);
      const anyActive = camActive || sc.nodes.some(n => n.activeAt(t));
      if (!force && !anyActive && this.clean && (!Q.snap || this._snapT === t)) { this.st.skipped++; return false; }
      const t0 = performance.now();
      sc.evaluate(t); this._snapT = t;
      const cam = sc.camAt(), ctx = this.ctx, order = this.order;
      /* 靜止前綴 → 快取 */
      let k = 0;
      if (!camActive && this.o.cache !== false) {
        const stat = n => !n.activeAt(t) && !n.def.live && n.deps.every(id => { const d = sc.byId[id]; return !d || (!d.activeAt(t) && d.deps.every(i2 => { const d2 = sc.byId[i2]; return !d2 || !d2.activeAt(t); })); });
        while (k < order.length && stat(order[k])) k++;
      }
      /* 快取（靜止前綴）要不要重建 */
      let useCache = false, rebuilt = false; const c = this.cache;
      if (k >= 3 && anyActive) {
        let sig = 0; for (let i = 0; i < k; i++) { const n = order[i]; for (const s of n.spans) if (s[1] < t) sig++; }
        const key = k + '|' + sig + '|' + this.canvas.width + 'x' + this.canvas.height;
        if (!c.canvas) c.canvas = document.createElement('canvas');
        if (c.key !== key) {
          if (c.canvas.width !== this.canvas.width || c.canvas.height !== this.canvas.height) { c.canvas.width = this.canvas.width; c.canvas.height = this.canvas.height; }
          const cc = c.canvas.getContext('2d'); cc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); cc.clearRect(0, 0, this.W, this.H);
          this.drawRange(cc, 0, k, cam); c.key = key; rebuilt = true;
        } else this.st.cacheHits++;
        useCache = true;
      }
      /* 只重畫有變動的區域（髒矩形）：每一格要清、要貼、要畫的像素從整張畫布變成一小塊。
         這是平板上最大的省法——整張 2560×1600 每格清一次，光清除就會掉格。
         算不準的情況（鏡頭在動、強制重畫、火花這種畫在框外的東西、剛換快取）就整張重畫，寧可慢不要留殘影。 */
      let dirty = null;
      if (!force && !camActive && !rebuilt && this.o.dirty !== false && this._prev && this._prevFull === false) {
        const PAD = 30; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, full = false; const cur = [];
        const add = r => { if (r[0] < x0) x0 = r[0]; if (r[1] < y0) y0 = r[1]; if (r[2] > x1) x1 = r[2]; if (r[3] > y1) y1 = r[3]; };
        for (let i = 0; i < order.length && !full; i++) {
          const n = order[i]; if (i < k && useCache) continue;
          const moving = n.activeAt(t) || (n.def.live && anyActive) || n.deps.some(id => { const d = sc.byId[id]; return d && (d.activeAt(t) || d.deps.some(i2 => { const d2 = sc.byId[i2]; return d2 && d2.activeAt(t); })); });
          if (!moving) continue;
          if (n.def.internal || n.def.noFit || n.def.fullDirty || (n.st.bk > 0 && n.st.bk <= 1)) { full = true; break; }
          if (!n.visible()) continue;
          const r = sc.rectOf(n, cam); add(r); cur.push(r);
          if (n.label && n.space === 'world') { const lr = sc.labelRect(n, cam); add(lr); cur.push(lr); }
        }
        if (!full) { for (const r of this._prev) add(r); this._prev = cur; if (x1 > x0) { x0 = Math.max(0, Math.floor(x0 - PAD)); y0 = Math.max(0, Math.floor(y0 - PAD)); x1 = Math.min(this.W, Math.ceil(x1 + PAD)); y1 = Math.min(this.H, Math.ceil(y1 + PAD)); if ((x1 - x0) * (y1 - y0) < this.W * this.H * 0.85) dirty = [x0, y0, x1 - x0, y1 - y0]; } else dirty = [0, 0, 0, 0]; }
      }
      if (!dirty) {
        /* 整張重畫，並記下這一格會動的東西的位置，下一格才知道要清哪裡 */
        const cur = []; let ok = !camActive;
        if (ok) for (let i = 0; i < order.length; i++) { const n = order[i]; if (!n.visible()) continue; if (n.def.internal || n.def.noFit || n.def.fullDirty) { if (n.activeAt(t)) { ok = false; break; } continue; } if (n.st.bk > 0) { ok = false; break; } const r = sc.rectOf(n, cam); cur.push(r); if (n.label && n.space === 'world') cur.push(sc.labelRect(n, cam)); }
        this._prev = ok ? cur : null; this._prevFull = ok ? false : true;
      }
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (dirty && dirty[2] <= 0) { /* 沒有任何看得見的東西在動 */ }
      else {
        if (dirty) { ctx.save(); ctx.beginPath(); ctx.rect(dirty[0], dirty[1], dirty[2], dirty[3]); ctx.clip(); ctx.clearRect(dirty[0], dirty[1], dirty[2], dirty[3]); this.st.partial++; this.st.area = (this.st.area || 0) * 0.9 + (dirty[2] * dirty[3]) / (this.W * this.H) * 0.1; }
        else { ctx.clearRect(0, 0, this.W, this.H); this.st.full++; }
        if (this.o.background) { ctx.fillStyle = this.o.background === true ? this.T.bg : this.o.background; ctx.fillRect(0, 0, this.W, this.H); }
        if (useCache) {
          const d = this.dpr;
          if (dirty) { const sx = Math.floor(dirty[0] * d), sy = Math.floor(dirty[1] * d), sw = Math.min(c.canvas.width - sx, Math.ceil(dirty[2] * d) + 1), sh = Math.min(c.canvas.height - sy, Math.ceil(dirty[3] * d) + 1); ctx.setTransform(1, 0, 0, 1, 0, 0); if (sw > 0 && sh > 0) ctx.drawImage(c.canvas, sx, sy, sw, sh, sx, sy, sw, sh); ctx.setTransform(d, 0, 0, d, 0, 0); }
          else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c.canvas, 0, 0); ctx.setTransform(d, 0, 0, d, 0, 0); }
          this.drawRange(ctx, k, order.length, cam, dirty);
        } else this.drawRange(ctx, 0, order.length, cam, dirty);
        if (dirty) ctx.restore();
      }
      this.clean = !anyActive;
      const s = this.st; s.drawn++; s.drawMs = s.drawMs ? s.drawMs * 0.9 + (performance.now() - t0) * 0.1 : performance.now() - t0;
      return true;
    }
    drawRange(ctx, i0, i1, cam, dirty) {
      const sc = this.scene, Z = sc.zones.stage, pen = sc.pen; let clipped = false;
      for (let i = i0; i < i1; i++) {
        const n = this.order[i]; if (!n.visible()) continue;
        if (dirty && !n.def.internal && !n.def.noFit) { const r = sc.rectOf(n, cam), g = 34; let x0 = r[0] - g, y0 = r[1] - g, x1 = r[2] + g, y1 = r[3] + g; if (n.label && n.space === 'world') { const lr = sc.labelRect(n, cam); x0 = Math.min(x0, lr[0] - g); y0 = Math.min(y0, lr[1] - g); x1 = Math.max(x1, lr[2] + g); y1 = Math.max(y1, lr[3] + g); } if (x1 < dirty[0] || y1 < dirty[1] || x0 > dirty[0] + dirty[2] || y0 > dirty[1] + dirty[3]) continue; }
        const world = n.space === 'world';
        if (world && !clipped) { ctx.save(); ctx.beginPath(); ctx.rect(Z[0] - 3, Z[1] - 3, Z[2] - Z[0] + 6, Z[3] - Z[1] + 6); ctx.clip(); clipped = true; }
        if (!world && clipped) { ctx.restore(); clipped = false; }
        this.drawNode(ctx, n, cam, pen);
      }
      if (clipped) ctx.restore();
    }
    drawNode(ctx, n, cam, pen) {
      const st = n.st, sc = this.scene; let u = 1;
      ctx.save(); ctx.globalAlpha = U.clamp(st.op, 0, 1);
      if (n.space === 'flow') { const b = n.box(), k = n.fk * st.s; ctx.translate(n.fx + st.dx * n.fk, n.fy + st.dy * n.fk); ctx.scale(k, k); ctx.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); }
      else {
        ctx.translate(cam.ox + cam.z * cam.s * (st.x + st.dx), cam.oy - cam.z * cam.s * (st.y * sc.ys + st.dy));
        if (st.rot) ctx.rotate(-st.rot * RAD);
        if (n.unit === 'world') { const k = cam.z * cam.s * st.s; ctx.scale(k, k); u = cam.s; }
        else { const k = cam.z * st.s, pv = n.pivot(); ctx.scale(k, k); ctx.translate(-pv[0], -pv[1]); }
      }
      n.def.draw(n, pen.begin(ctx, n, u, this.dpr));
      ctx.restore();
      if (n.label && n.space === 'world' && st.p > 0.4) {
        const r = sc.labelRect(n, cam), L = n.label;
        ctx.save(); ctx.globalAlpha = U.clamp(st.op, 0, 1); ctx.translate(r[0], r[1]); ctx.scale(cam.z, cam.z);
        K.text.draw(ctx, L.box, 0, 0, U.win(st.p, 0.4, 1), { color: K.color(this.T, n.spec.labelColor || st.color), col: c => K.color(this.T, c), mode: this.Q.write });
        ctx.restore();
      }
      if (st.bk > 0 && st.bk < 1) { /* 粒子噴發 */
        const r = sc.rectOf(n, cam), cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, k = st.bk, N = this.Q.fx ? 28 : 12, cols = ['yellow', 'blue', 'green', 'red', 'teal', 'gold'], e = 1 - Math.pow(1 - k, 3), rad = Math.max(r[2] - r[0], r[3] - r[1]) * 0.35 + 30;
        ctx.save(); ctx.globalAlpha = (1 - k) * (1 - k * 0.3);
        for (let i = 0; i < N; i++) { const a = i * 2.39996 + 0.5, v = rad + 70 * ((i * 37) % 10) / 10, x = cx + Math.cos(a) * v * e, y = cy + Math.sin(a) * v * e + 90 * k * k, sz = 2.4 + (i % 3) * 1.1; ctx.fillStyle = K.color(this.T, cols[i % cols.length]); ctx.beginPath(); if (i % 2) ctx.arc(x, y, sz, 0, 6.2832); else { ctx.translate(x, y); ctx.rotate(a + k * 6); ctx.rect(-sz, -sz * 0.6, sz * 2, sz * 1.2); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); } ctx.fill(); }
        ctx.restore();
      }
      if (st.glow > 0.01) { /* 強調外框 */
        let r = sc.rectOf(n, cam); const g = 7, c = K.color(this.T, 'accent');
        if (st.gpart != null && n.def.partBox && n.space === 'flow') { const pb = n.def.partBox(n, st.gpart); if (pb) { const b = n.box(), k = n.fk * st.s, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, x = n.fx + st.dx * n.fk, y = n.fy + st.dy * n.fk; r = [x + (pb[0] - cx) * k, y + (pb[1] - cy) * k, x + (pb[2] - cx) * k, y + (pb[3] - cy) * k]; } }
        ctx.save(); ctx.globalAlpha = st.glow; ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2.5;
        const p = K.geom.rect(r[0] - g, r[1] - g, r[2] - r[0] + 2 * g, r[3] - r[1] + 2 * g, Math.min(12, this.T.radius + 4));
        ctx.globalAlpha = st.glow * 0.1; ctx.fill(p.p2d); ctx.globalAlpha = st.glow; ctx.stroke(p.p2d); ctx.restore();
      }
    }
    stats() { const s = this.st; return { pace: this.pace, hz: Math.round(1000 / (this.vs || 16.7)), tier: this.tier, fps: s.ema ? Math.round(1000 / s.ema) : 0, drawMs: +s.drawMs.toFixed(2), drawn: s.drawn, skipped: s.skipped, cacheHits: s.cacheHits, downgrades: s.downgrades, pixels: this.canvas.width * this.canvas.height }; }
    toDataURL(type) { return this.canvas.toDataURL(type || 'image/png'); }
    destroy() {
      try { this.perfEmit(); } catch (e) {} this.dead = true; this.playing = false; if (this.raf) cancelAnimationFrame(this.raf); if (this._moq) cancelAnimationFrame(this._moq);
      if (K._players) K._players.delete(this); if (this.scene) this.scene.nodes.forEach(n => { if (n.def.dispose) n.def.dispose(n); });
      const cv = this.canvas; cv.removeEventListener('pointerdown', this._pd); cv.removeEventListener('pointermove', this._pm); cv.removeEventListener('pointerup', this._pu); cv.removeEventListener('pointercancel', this._pu); cv.removeEventListener('wheel', this._wh);
      if (this.ro) this.ro.disconnect(); if (this.mo) this.mo.disconnect(); if (this.io) this.io.disconnect();
      window.removeEventListener('beforeprint', this._bp); window.removeEventListener('afterprint', this._ap);
      if (this.own && this.canvas.parentNode) this.canvas.remove();
    }
  }
  K.Player = Player;
  /* 流暢度記錄：每段動畫播完（或停下來等語音）記一筆。K.perfText() 給使用者整段複製 */
  K.perfLog = []; K.onPerf = null;
  K.perfText = () => K.perfLog.map(r => r.line).join('\n');

  /* ================= 對外的三個入口 ================= */
  /* 1. 互動播放：Kinema.play(容器或 canvas, 場景, 選項) */
  K.play = (target, spec, o) => new Player(target, spec, o);

  /* 2. 靜態圖（講義／PDF 用）：回傳畫好的 canvas。t 預設 'end'（全部畫完的樣子），也可以給秒數或 {step:i} */
  K.still = function (spec, o) {
    o = o || {}; const W = o.width || 800, H = o.height || 500, c = document.createElement('canvas');
    const p = new Player(c, spec, { width: W, height: H, theme: o.theme || 'auto', quality: 'high', dpr: o.scale || 2, autoplay: false, background: o.background, pauseOffscreen: false, print: false, cache: false });
    let t = p.scene.duration; if (typeof o.t === 'number') t = o.t; else if (o.t && o.t.step != null && p.scene.steps[o.t.step]) t = p.scene.steps[o.t.step].t1;
    p.seek(t); const out = p.canvas, rep = p.report, warn = p.warnings; p.dead = true;
    out.kinema = { report: rep, warnings: warn };
    return out;
  };
  /* 預熱：App 啟動後閒置時呼叫一次。先把排版、文字量測、JIT 都跑過，第一個場景出現時就不會頓。
     也可以丟一個「等一下要畫的場景」進來，連它用到的文字一起量好。 */
  K.warm = function (spec, o) {
    try {
      o = o || {}; const c = document.createElement('canvas'), sp = spec || { title: '預熱 $x^2$', actors: [{ id: 'g', type: 'ground' }, { id: 'b', type: 'ball', at: [0, 0.3], label: '$m$' }, { id: 't', type: 'text', text: '文字 **重點** $\\frac{a}{b}$' }], steps: [{ caption: '字幕', do: [{ show: 'all' }, { move: 'b', by: [2, 0] }] }] };
      const p = new Player(c, sp, { width: o.width || 900, height: o.height || 504, theme: o.theme || 'auto', autoplay: false, pauseOffscreen: false, print: false, cache: false }); p.seek(p.duration * 0.5); p.seek(p.duration); p.destroy(); return true;
    } catch (e) { return false; }
  };
  K.toPNG = (spec, o) => K.still(spec, o).toDataURL('image/png');

  /* 3. 嵌在講義／文章裡：捲到看得見才開始播，點一下重播；列印時自動變成白底靜態圖 */
  K.embed = function (el, spec, o) {
    o = Object.assign({ autoplay: false }, o);
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el.style.height && !el.clientHeight) el.style.height = Math.round((el.clientWidth || 640) * (o.ratio || 0.6)) + 'px';
    const p = new Player(el, spec, o); p.seek(p.duration);   /* 還沒播之前先顯示完成圖，不會是空白 */
    let started = false;
    if (window.IntersectionObserver) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting && !started) { started = true; p.replay(); io.disconnect(); } }, { threshold: 0.5 }); io.observe(p.canvas); }
    p.canvas.style.cursor = 'pointer'; p.canvas.title = '點一下重播';
    p.canvas.addEventListener('click', () => p.replay());
    return p;
  };
  /* 4. 邊生成邊播放：模型的 JSON 還沒寫完就開始演。
        const s = Kinema.stream(容器, 選項);  每收到一段文字 s.push(片段)；寫完 s.end()
        規則：場景要照「title → actors → steps」的順序寫（預設就是）。每多一個「完整的步驟」就接著演，
        已經演過的不會重來。回傳物件上的 player 是目前的播放器，spec 是目前解析到的場景。 */
  /* 解析還沒寫完（串流中）的 JSON：補上還沒關的括號。也順便修模型常犯的括號錯：
     兩個右括號寫反（{"par":["b","c"}] → ]}）就對調；其他對不上的右括號先補上該關的；根本沒開過的右括號就丟掉 */
  K.partialJSON = function (txt) {
    const i0 = txt.indexOf('{'); if (i0 < 0) return null; txt = txt.slice(i0);
    const st = []; let str = false, esc = false, out = '', cut = -1, cutSt = '';
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (str) { out += ch; if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') str = false; continue; }
      if (ch === '"') { str = true; out += ch; }
      else if (ch === '{' || ch === '[') { st.push(ch === '{' ? '}' : ']'); out += ch; }
      else if (ch === '}' || ch === ']') {
        if (!st.includes(ch)) continue;
        const top = st[st.length - 1];
        if (top !== ch && st[st.length - 2] === ch) { let j = i + 1; while (j < txt.length && /\s/.test(txt[j])) j++; if (txt[j] === top) { out += top + ch; st.pop(); st.pop(); i = j; cut = out.length; cutSt = st.slice().reverse().join(''); if (!st.length) break; continue; } }   /* "c"}] 寫反成 "c"]} */
        while (st.length && st[st.length - 1] !== ch) out += st.pop();
        st.pop(); out += ch; cut = out.length; cutSt = st.slice().reverse().join(''); if (!st.length) break;
      } else out += ch;
    }
    if (cut < 0) return null;
    try { return JSON.parse(out.slice(0, cut) + cutSt); } catch (e) { return null; }
  };
  K.stream = function (target, o) {
    o = o || {}; let buf = '', nSteps = 0, done = false;
    const S = { player: null, spec: null, text: () => buf,
      push(chunk) {
        buf += chunk; const spec = K.partialJSON(buf); if (!spec || !spec.actors || !spec.steps) return S;
        let full = false; try { JSON.parse(buf.slice(buf.indexOf('{'))); full = true; } catch (e) {}
        if (!full && !done) spec.steps = spec.steps.slice(0, -1);       /* 最後一個步驟可能還沒寫完，先不演 */
        const steps = spec.steps; if (!steps.length || steps.length <= nSteps) return S;
        nSteps = steps.length; S.spec = spec;
        const p = S.player;
        if (!p) { S.player = new Player(target, spec, Object.assign({}, o, { autoplay: o.autoplay !== false })); if (o.onstep) o.onstep(nSteps, S); return S; }
        const t = p.t, was = p.wantPlay || p.t >= p.scene.duration - 1e-3, rel = new Set(p.released);
        p.load(spec); p.released = rel; p.seek(t); if (was && o.autoplay !== false && !p.playing) p.play();
        if (o.onstep) o.onstep(nSteps, S); return S;
      },
      end() { done = true; S.push(''); if (!S.player) { const spec = K.partialJSON(buf); if (spec && spec.actors) { S.spec = spec; S.player = new Player(target, spec, o); } } if (o.onend) o.onend(S); return S; } };
    return S;
  };
})(Kinema);

/* Kinema — common：每一科都會用到的基本演員
   text formula list table readout（自動排版，px 大小）
   box circle dot line arrow polygon brace sprite（世界座標） */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor;

  /* 在世界單位的形狀裡放 px 文字：放不下就縮小，永遠不會凸出形狀 */
  function textIn(pen, tb, x, y, w, h, o) {
    if (!tb) return; const u = pen.u, k = Math.min(1, (w * u * 0.88) / Math.max(1, tb.w), (h * u * 0.84) / Math.max(1, tb.h));
    const ctx = pen.ctx; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); pen.text(tb, 0, 0, o, o && o.a, o && o.b); ctx.restore();
  }
  K.textIn = textIn;
  const refIds = (...refs) => refs.filter(r => typeof r === 'string').map(r => r.split('.')[0]);
  /* 兩端點（世界座標）。端點寫演員 id（沒指定錨點）時，線會停在演員外框邊緣，不會插進去 */
  function ends(n) {
    const sc = n.scene, s = n.spec; let a = sc.point(s.from || [0, 0]), b = sc.point(s.to || [1, 0]);
    const clip = (ref, p, q) => {
      if (typeof ref !== 'string' || ref.includes('.')) return p; const m = sc.byId[ref]; if (!m || m === n) return p;
      const it = m.item(), g = 0.06, x0 = it.x0 - g, x1 = it.x1 + g, y0 = it.y0 - g, y1 = it.y1 + g, dx = q[0] - p[0], dy = q[1] - p[1]; let t = 0;
      if (Math.abs(dx) > 1e-9) { const tx = ((dx > 0 ? x1 : x0) - p[0]) / dx; t = tx; }
      if (Math.abs(dy) > 1e-9) { const ty = ((dy > 0 ? y1 : y0) - p[1]) / dy; t = Math.abs(dx) > 1e-9 ? Math.min(t, ty) : ty; }
      t = U.clamp(t, 0, 0.45); return [p[0] + dx * t, p[1] + dy * t];
    };
    const a2 = clip(s.from, a, b), b2 = clip(s.to, b, a);
    return [a2[0] - n.st.x * 0, a2[1], b2[0], b2[1]];
  }
  K.ends = ends;

  /* ---------- text / formula ---------- */
  const textDef = {
    subject: 'common', space: 'flow', how: 'write',
    doc: '文字。可混排 $數學式$ 與 **強調**。沒給 at 時自動排版（有世界演員時放側欄），給 at 就釘在世界座標',
    props: { text: '內容', size: '字級倍率（預設 1）', weight: '粗細', align: "'left'｜'center'", in: "'side'｜'stage'", at: '[x,y]（選用）', anchor: "釘在 at 的哪一邊：'center'｜'left'｜'right'｜'top'｜'bottom'" },
    state: n => ({ v: 0 }), discrete: ['v'],
    init(n, R) {
      const s = n.spec, base = { size: R.S * (s.size || n.def.size || 1), weight: s.weight || n.def.weight || R.T.weight || 400, align: s.align || 'left', math: !!n.def.math };
      const maxW = isFinite(n.maxW) ? n.maxW : (n.space === 'world' ? R.W * 0.5 : R.W);
      n.vars = (n.variants || [n.def.math ? s.tex != null ? s.tex : s.text : s.text]).map(t => (n.fitH ? K.text.fit(String(t == null ? '' : t), Object.assign({ font: R.T.font }, base), maxW, n.fitH).box : R.text(String(t == null ? '' : t), Object.assign({ maxW }, base))));
      n.w = Math.max.apply(0, n.vars.map(b => b.w)); n.h = Math.max.apply(0, n.vars.map(b => b.h));
    },
    box: n => [0, 0, n.w, n.h],
    reveal: n => 0.4 + 0.05 * (n.vars ? n.vars[0].n : 10),
    draw(n, pen) { const tb = n.vars[n.st.v] || n.vars[0], al = n.spec.align === 'center' ? 0.5 : n.spec.align === 'right' ? 1 : 0; pen.text(tb, n.w * al, 0, { ax: al, ay: 0, color: n.st.color }); }
  };
  A('text', textDef);
  A('formula', Object.assign({}, textDef, { math: true, size: 1.2, doc: '數學式（整段都是 TeX，不用加 $）。支援分數、上下標、根號、矩陣、\\overline、\\vec 等', props: { tex: 'TeX 內容', size: '字級倍率（預設 1.2）', in: "'side'｜'stage'" } }));
  K.defVerb('retext', { subject: 'common', doc: '把 text／formula 的內容換掉（淡出→換→淡入；版面會預留最大的那個大小）', args: { retext: 'id', text: '新內容' },
    compile(a, C) {
      const n = C.node(a.retext); if (!n || !('v' in n.base)) return;
      if (!n.variants) n.variants = [n.def.math && n.spec.tex != null ? n.spec.tex : n.spec.text];
      n.variants.push(a.text != null ? a.text : a.tex); const idx = n.variants.length - 1; n.init(n.R);
      if (n.logic.p <= 0) { C.set(n, 'v', idx); C.show(n); return; }
      C.tween(n, 'op', 0, 0.2, { ease: 'in' }); C.set(n, 'v', idx, 0.2); C.tween(n, 'op', 1, 0.3, { delay: 0.21, ease: 'out' });
    } });

  /* ---------- list ---------- */
  A('list', {
    subject: 'common', space: 'flow',
    doc: '條列重點。用 {set:id, shown:k} 一條一條出現',
    props: { items: '字串陣列', shown: '一開始顯示幾條（預設全部）', numbered: 'true 用 1. 2. 3.' },
    state: n => ({ shown: n.spec.shown == null ? (n.spec.items || []).length : +n.spec.shown }),
    init(n, R) {
      const S = R.S * (n.spec.size || 1), ind = S * 1.25, maxW = (isFinite(n.maxW) ? n.maxW : R.W * 0.6) - ind; let y = 0, w = 0;
      n.rows = (n.spec.items || []).map((t, i) => { const tb = R.text(String(t), { size: S, maxW }), row = { tb, y, i }; y += tb.h + S * 0.35; w = Math.max(w, tb.w); return row; });
      n.w = w + ind; n.h = Math.max(0, y - S * 0.35); n.ind = ind; n.S = S;
    },
    box: n => [0, 0, n.w, n.h],
    reveal: n => 0.5 + 0.35 * n.rows.length,
    draw(n, pen) {
      const N = n.rows.length;
      n.rows.forEach((r, i) => {
        const a = N > 1 ? (i / N) * 0.9 : 0, b = N > 1 ? a + 1 / N : 1, k = U.clamp(n.st.shown - i, 0, 1); if (k <= 0) return;
        const ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * k;
        if (n.spec.numbered) pen.text(n.R.text((i + 1) + '.', { size: n.S }), 0, r.y, { ax: 0, ay: 0, color: 'grey' }, a, b);
        else pen.part(G.circle(n.S * 0.42, r.y + r.tb.lines[0].y - n.S * 0.3, n.S * 0.14), { fill: n.st.color || K.palette[i % K.palette.length] }, a, b);
        pen.text(r.tb, n.ind, r.y, { ax: 0, ay: 0, color: 'ink' }, a, b);
        ctx.globalAlpha = a0;
      });
    }
  });

  /* ---------- table ---------- */
  A('table', {
    subject: 'common', space: 'flow',
    doc: '表格（真值表、比較表）。{set:id, hl:列號} 標出某一列；{set:id, shown:k} 一列一列出現',
    props: { head: '表頭陣列', rows: '二維陣列', hl: '標出的列（-1 沒有）', shown: '顯示幾列（預設全部）', hlCol: '標出的欄（-1 沒有）' },
    state: n => ({ hl: n.spec.hl == null ? -1 : +n.spec.hl, hlCol: n.spec.hlCol == null ? -1 : +n.spec.hlCol, shown: n.spec.shown == null ? (n.spec.rows || []).length : +n.spec.shown }), discrete: ['hl', 'hlCol'],
    init(n, R) {
      const s = n.spec, rows = s.rows || [], head = s.head || null, nc = Math.max(head ? head.length : 0, ...rows.map(r => r.length), 1);
      const build = S => {
        const padX = S * 0.7, padY = S * 0.32, cell = (t, hd) => R.text(String(t == null ? '' : t), { size: S * 0.92, weight: hd ? 700 : undefined });
        const H = head ? head.map(t => cell(t, 1)) : null, B = rows.map(r => r.map(t => cell(t)));
        const cw = new Array(nc).fill(S * 1.6); (H ? [H] : []).concat(B).forEach(r => r.forEach((c, j) => { cw[j] = Math.max(cw[j], c.w + padX * 2); }));
        const rh = Math.max(S * 1.5, ...(H ? [H] : []).concat(B).map(r => Math.max(0, ...r.map(c => c.h)) + padY * 2));
        return { H, B, cw, rh, w: cw.reduce((a, b) => a + b, 0), h: rh * (B.length + (H ? 1 : 0)), S };
      };
      let t = build(R.S); const maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      if (t.w > maxW) t = build(Math.max(R.S * 0.55, R.S * maxW / t.w * 0.98));
      n.tb = t; n.nc = nc;
    },
    box: n => [0, 0, n.tb.w, n.tb.h],
    reveal: n => 0.7 + 0.12 * n.tb.B.length,
    draw(n, pen) {
      const t = n.tb, st = n.st, hd = t.H ? 1 : 0, N = t.B.length + hd, x = [0]; t.cw.forEach(w => x.push(x[x.length - 1] + w));
      const rowsShown = U.clamp(st.shown, 0, t.B.length), hShown = (hd + rowsShown) * t.rh;
      if (st.hl >= 0 && st.hl < t.B.length) pen.part(G.rect(0, (st.hl + hd) * t.rh, t.w, t.rh, 3), { fill: 'accent', fa: 0.2 }, 0.5, 1);
      if (st.hlCol >= 0 && st.hlCol < n.nc) pen.part(G.rect(x[st.hlCol], 0, t.cw[st.hlCol], hShown, 3), { fill: 'blue', fa: 0.16 }, 0.5, 1);
      if (hd) pen.line(0, t.rh, t.w, t.rh, { stroke: 'ink', lw: 2 }, 0, 0.35);
      for (let j = 1; j < n.nc; j++) pen.line(x[j], 0, x[j], hShown, { stroke: 'grey', lw: 1, glow: false }, 0.1, 0.45);
      const rows = (hd ? [t.H] : []).concat(t.B);
      rows.forEach((r, i) => {
        const k = i < hd ? 1 : U.clamp(st.shown - (i - hd), 0, 1); if (k <= 0) return;
        const a = 0.15 + (i / N) * 0.6, b = Math.min(1, a + 0.4), ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * k;
        r.forEach((c, j) => pen.text(c, x[j] + t.cw[j] / 2, i * t.rh + t.rh / 2, { color: i < hd ? (n.st.color || 'blue') : 'ink' }, a, b));
        ctx.globalAlpha = a0;
      });
    }
  });

  /* ---------- readout：即時數值 ---------- */
  A('readout', {
    subject: 'common', space: 'flow', live: true, how: 'fade',
    doc: '即時讀數，跟著某個演員的屬性變（例如速度）。text 裡的 {} 會換成數值',
    props: { text: "例如 'v = {} m/s'", watch: "'演員id.屬性'，例如 'car.vx'", digits: '小數位數（預設 1）' },
    deps: n => refIds(n.spec.watch),
    init(n, R) { const s = n.spec, S = R.S * (s.size || 1); n.S = S; n.w = R.text(String(s.text || '{}').replace('{}', '−888.' + '8'.repeat(s.digits == null ? 1 : s.digits)), { size: S }).w; n.h = S * 1.36; },
    box: n => [0, 0, n.w, n.h],
    draw(n, pen) {
      const s = n.spec, m = String(s.watch || '').split('.'), o = n.scene.byId[m[0]], v = o ? +o.st[m[1]] || 0 : 0;
      pen.text(n.R.text(String(s.text || '{}').replace('{}', U.fmt(v, s.digits == null ? 1 : s.digits).replace('-', '−')), { size: n.S }), 0, 0, { ax: 0, ay: 0, color: n.st.color });
    }
  });

  /* ---------- 世界座標的基本形狀 ---------- */
  const shapeText = (n, R) => { n.tb = n.spec.text != null ? R.text(String(n.spec.text), { size: R.S * 0.9 }) : null; };
  /* 填色一律是「淡淡一層」：fill 給 true／沒給＝預設不透明度；給數字＝不透明度；給色名＝用那個顏色、預設不透明度。
     中性色（ink／grey／白／黑）填滿會變成一大塊白底或黑底，所以上限 0.18 */
  const NEUTRAL = c => { const k = String(c || '').toLowerCase(); return k === 'ink' || k === 'grey' || k === 'gray' || k === 'white' || k === 'black' || k === 'muted' || /^#(fff|ffffff|000|000000)$/.test(k); };
  const fillOf = (n, def) => { const f = n.spec.fill; if (f === false || f === 0) return null; let a = typeof f === 'number' ? U.clamp(f, 0, 1) : def; const c = typeof f === 'string' ? f : (n.st.color || n.spec.color); if (NEUTRAL(c)) a = Math.min(a, 0.18); return a; };
  const fillCol = (n, c) => (typeof n.spec.fill === 'string' ? n.spec.fill : c);
  K.softFill = (color, fa, big) => { let a = fa == null ? 0.3 : U.clamp(+fa, 0, 1); if (NEUTRAL(color) && (fa == null || big)) a = Math.min(a, 0.18); return a; };
  A('box', {
    subject: 'common', ownText: true,
    doc: '方框（世界單位），字會自動縮到框內',
    props: { at: '[x,y] 中心', w: '寬', h: '高', text: '框內文字', tpos: "'top' 字放在框的上緣（框裡面還要放別的框時用；引擎在框裡有別的框時會自動改成 top）", fill: '填色不透明度 0~1（預設 0.15；也可給色名。中性色 ink／grey 最多 0.18，不會變成一大塊白底）', radius: '圓角（世界單位）' },
    state: n => ({ w: +n.spec.w || 2, h: +n.spec.h || 1 }),
    init: shapeText,
    box: n => [-n.st.w / 2, -n.st.h / 2, n.st.w / 2, n.st.h / 2],
    draw(n, pen) { const w = n.st.w, h = n.st.h, fa = fillOf(n, 0.15), c = n.st.color || 'blue'; pen.part(G.rect(-w / 2, -h / 2, w, h, n.spec.radius != null ? n.spec.radius : pen.px(pen.T.radius * 0.6)), { stroke: c, fill: fa ? fillCol(n, c) : null, fa }, 0, 0.7); const tp = n.spec.tpos === 'top', sh = tp ? Math.min(h * 0.3, Math.max(0.45, h * 0.18)) : h; textIn(pen, n.tb, 0, tp ? -(h / 2 - sh / 2) * (pen.yflip || 1) : 0, w, sh, { raw: K.onColor(pen.T, pen.col(c), fa), a: 0.4, b: 1 }); }
  });
  A('circle', {
    subject: 'common',
    doc: '圓（世界單位），字會自動縮到圓內',
    props: { at: '[x,y] 圓心', r: '半徑', text: '圓內文字', fill: '填色不透明度（預設 0.15）' },
    state: n => ({ r: +n.spec.r || 0.5 }),
    init: shapeText,
    box: n => [-n.st.r, -n.st.r, n.st.r, n.st.r],
    draw(n, pen) { const r = n.st.r, fa = fillOf(n, 0.15), c = n.st.color || 'blue'; pen.part(G.circle(0, 0, r), { stroke: c, fill: fa ? fillCol(n, c) : null, fa }, 0, 0.7); textIn(pen, n.tb, 0, 0, r * 1.5, r * 1.5, { raw: K.onColor(pen.T, pen.col(c), fa), a: 0.4, b: 1 }); }
  });
  A('dot', {
    subject: 'common', how: 'pop',
    doc: '點（大小固定為 px，不隨鏡頭縮放）。標籤用 label，會自動避開其他東西',
    props: { at: '[x,y]', r: '半徑 px（預設 5）', label: '標籤' },
    init(n) { const r = +n.spec.r || 5; n.r = r; n.pad = [r, r, r, r]; },
    box: () => [0, 0, 0, 0],
    draw(n, pen) { pen.part(G.circle(0, 0, pen.px(n.r)), { fill: n.st.color || 'accent' }); }
  });
  const lineDef = {
    subject: 'common',
    props: { from: "[x,y] 或 '演員id' 或 '演員id.錨點'", to: '同上', dash: 'true 畫虛線', label: '標籤' },
    deps: n => refIds(n.spec.from, n.spec.to), labelSlots: ['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW'], soft: true,
    box(n) { const e = ends(n); return [Math.min(e[0], e[2]), -Math.max(e[1], e[3]), Math.max(e[0], e[2]), -Math.min(e[1], e[3])]; },
    obstacles(n) { const e = ends(n); return K.segItems(e[0], e[1], e[2], e[3], 8); },
    reveal: () => 0.6,
    draw(n, pen) {
      const e = ends(n), st = { stroke: n.st.color || (n.def.arrow ? 'accent' : 'ink'), lw: n.spec.lw, dash: n.spec.dash ? [6, 6] : null };
      if (n.def.arrow) { pen.arrow(e[0], -e[1], e[2], -e[3], st); if (n.spec.both) pen.arrow(e[2], -e[3], e[0], -e[1], st); } else pen.line(e[0], -e[1], e[2], -e[3], st);
    }
  };
  A('line', Object.assign({ doc: '線段。端點可以是座標或演員（會跟著演員動）' }, lineDef));
  A('arrow', Object.assign({ doc: '箭頭。端點寫演員 id 時自動停在外框邊緣', arrow: true }, lineDef, { props: Object.assign({ both: 'true 雙向箭頭' }, lineDef.props) }));
  /* angle：角度記號（12/15 Richard 截圖：θ 浮在空白處、沒有角弧）。頂點＋兩邊上的點 → 程式畫角弧、θ 放在角平分線上、90° 自動畫直角記號 */
  function angleGeo(n) {
    const sc = n.scene, s = n.spec, V = sc.point(s.vertex || s.at || [0, 0]), P = sc.point(s.from || [1, 0]);
    let Q = s.to != null ? sc.point(s.to) : null;
    const a1 = Math.atan2(P[1] - V[1], P[0] - V[0]);
    let d;
    if (s.deg != null && Q == null) d = +s.deg * Math.PI / 180;
    else { if (!Q) Q = [V[0], V[1] + 1]; const a2 = Math.atan2(Q[1] - V[1], Q[0] - V[0]); d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (s.reflex) d = d > 0 ? d - 2 * Math.PI : d + 2 * Math.PI; }
    const L1 = Math.hypot(P[0] - V[0], P[1] - V[1]) || 1, L2 = Q ? Math.hypot(Q[0] - V[0], Q[1] - V[1]) || 1 : L1;
    const r = s.r != null ? +s.r : Math.min(L1, L2) * (Math.abs(d) < 0.6 ? 0.45 : 0.28);
    const a2 = a1 + d, Q2 = Q || [V[0] + L1 * Math.cos(a2), V[1] + L1 * Math.sin(a2)];
    return { V, P, Q: Q2, a1, a2, d, r, mid: a1 + d / 2, right: Math.abs(Math.abs(d) - Math.PI / 2) < 0.01 && !s.arrow };
  }
  K.angleGeo = angleGeo;
  A('angle', {
    subject: 'common', soft: true, ownLabel: true, z: 1,
    doc: '角度記號：給頂點和兩邊上的點，程式畫角弧（90° 畫直角記號），標籤自動放在角平分線上、緊貼角弧。轉過的角、夾角、入射角都用它，不要用箭頭或文字自己拼',
    props: { vertex: "頂點 [x,y] 或演員 id", from: '第一邊上的點（起始邊）', to: '第二邊上的點（終邊）', deg: '沒有 to 時：從起始邊逆時針轉幾度（負的＝順時針）', label: "標籤（預設 'θ'；'' 不標）", rays: 'true 也畫出兩條邊', arrow: 'true 角弧加箭頭（表示轉動方向 from→to）', r: '角弧半徑（世界單位，預設自動）', reflex: 'true 畫大於 180° 的那一邊' },
    deps: n => refIds(n.spec.vertex || n.spec.at, n.spec.from, n.spec.to),
    init(n, R) { const lb = n.spec.label == null ? 'θ' : String(n.spec.label); n.tb = lb ? R.text(lb, { size: R.S * 0.95 }) : null; n.pad = [14, 14, 14, 14]; },
    org(n) { return [n.st.x + n.st.dx, n.st.y * n.scene.ys + n.st.dy]; },
    box(n) { const g = angleGeo(n), o = n.def.org(n), xs = [g.V[0], g.P[0], g.Q[0], g.V[0] + g.r * Math.cos(g.mid) * 1.6], ys = [g.V[1], g.P[1], g.Q[1], g.V[1] + g.r * Math.sin(g.mid) * 1.6];
      if (!n.spec.rays) { xs.length = 1; ys.length = 1; [-1, 0, 1].forEach(k => { const a = g.mid + k * g.d / 2; xs.push(g.V[0] + g.r * 1.6 * Math.cos(a)); ys.push(g.V[1] + g.r * 1.6 * Math.sin(a)); }); }
      return [Math.min(...xs) - o[0], -(Math.max(...ys) - o[1]), Math.max(...xs) - o[0], -(Math.min(...ys) - o[1])]; },
    obstacles(n) { const g = angleGeo(n), out = []; for (let i = 0; i <= 8; i++) { const a = g.a1 + g.d * i / 8; out.push({ x0: g.V[0] + g.r * Math.cos(a), x1: g.V[0] + g.r * Math.cos(a), y0: g.V[1] + g.r * Math.sin(a), y1: g.V[1] + g.r * Math.sin(a), l: -5, t: -5, r: 5, b: 5 }); }
      if (n.spec.rays) out.push(...K.segItems(g.V[0], g.V[1], g.P[0], g.P[1], 8), ...K.segItems(g.V[0], g.V[1], g.Q[0], g.Q[1], 8));
      if (n.tb) { const k = g.r + 0.0001, lx = g.V[0] + k * Math.cos(g.mid), ly = g.V[1] + k * Math.sin(g.mid); out.push({ x0: lx, x1: lx, y0: ly, y1: ly, l: -n.tb.w / 2 - 10, r: n.tb.w / 2 + 10, t: -n.tb.h / 2 - 10, b: n.tb.h / 2 + 10 }); }
      return out; }, selfObs: false,
    reveal: () => 1.0,
    draw(n, pen) {
      const g = angleGeo(n), o = n.def.org(n), X = x => x - o[0], Y = y => -(y - o[1]), c = n.st.color || 'gold', vx = X(g.V[0]), vy = Y(g.V[1]);
      if (n.spec.rays) { pen.line(vx, vy, X(g.P[0]), Y(g.P[1]), { stroke: 'ink' }, 0, 0.35); pen.line(vx, vy, X(g.Q[0]), Y(g.Q[1]), { stroke: 'ink' }, 0.1, 0.45); }
      if (g.right) { const k = g.r * 0.55, u1 = [Math.cos(g.a1), Math.sin(g.a1)], u2 = [Math.cos(g.a2), Math.sin(g.a2)];
        pen.part(G.poly([[vx + u1[0] * k, vy - u1[1] * k], [vx + (u1[0] + u2[0]) * k, vy - (u1[1] + u2[1]) * k], [vx + u2[0] * k, vy - u2[1] * k]]), { stroke: c, lw: 2 }, 0.35, 0.8); }
      else { const sh = G.arc(vx, vy, g.r, -g.a1, -g.a2); pen.part(sh, { stroke: c, lw: 2.2 }, 0.35, 0.85);
        if (n.spec.arrow) { const e = -g.a2, sg = g.d > 0 ? -1 : 1, t = [-Math.sin(e) * sg, Math.cos(e) * sg], ex = vx + g.r * Math.cos(e), ey = vy + g.r * Math.sin(e), h = pen.px(4); pen.arrow(ex - t[0] * h, ey - t[1] * h, ex, ey, { stroke: c, lw: 2.2, head: 10 }, 0.75, 0.9); } }
      if (n.tb) { const off = g.r + pen.px(6 + Math.max(n.tb.w, n.tb.h) / 2); pen.text(n.tb, vx + off * Math.cos(g.mid), vy - off * Math.sin(g.mid), { ax: 0.5, ay: 0.5, color: c }, 0.7, 1); }
    }
  });
  A('polygon', {
    subject: 'common', soft: true,
    doc: '多邊形（世界座標的點）',
    props: { points: '[[x,y],…]', fill: '填色不透明度（預設 0.2）' },
    init(n) { n.sh = G.poly((n.spec.points || []).map(p => [p[0], -p[1] * n.scene.ys]), true); },
    box: n => n.sh.box,
    draw(n, pen) { const fa = fillOf(n, 0.2), c = n.st.color || 'blue'; pen.part(n.sh, { stroke: c, fill: fa ? fillCol(n, c) : null, fa }); }
  });
  A('brace', {
    subject: 'common', soft: true, labelSlots: ['S', 'N', 'E', 'W'],
    doc: '大括號，標出一段長度。label 自動放在括號外側',
    props: { from: '[x,y]', to: '[x,y]', label: '標籤', flip: 'true 換到另一側' },
    deps: n => refIds(n.spec.from, n.spec.to),
    geo(n, u) {
      const sc = n.scene, a = sc.point(n.spec.from || [0, 0]), b = sc.point(n.spec.to || [1, 0]), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6;
      const nx = dy / L * (n.spec.flip ? -1 : 1), ny = -dx / L * (n.spec.flip ? -1 : 1), d = 12 / u, q = Math.min(d, L / 4), pts = [];
      const P = (t, off) => [a[0] + dx * t + nx * off, -(a[1] + dy * t + ny * off)];
      const N = 8; for (let i = 0; i <= N; i++) { const t = i / N; pts.push(P(q / L * (1 - Math.cos(t * Math.PI / 2)), d * Math.sin(t * Math.PI / 2) * 0.5)); }
      pts.push(P(0.5 - q / L, d * 0.5)); for (let i = 1; i <= N; i++) { const t = i / N; pts.push(P(0.5 - q / L * (1 - Math.sin(t * Math.PI / 2)), d * (0.5 + 0.5 * (1 - Math.cos(t * Math.PI / 2))))); }
      for (let i = N - 1; i >= 0; i--) { const t = i / N; pts.push(P(0.5 + q / L * (1 - Math.sin(t * Math.PI / 2)), d * (0.5 + 0.5 * (1 - Math.cos(t * Math.PI / 2))))); }
      pts.push(P(1 - q / L, d * 0.5)); for (let i = N; i >= 0; i--) { const t = i / N; pts.push(P(1 - q / L * (1 - Math.cos(t * Math.PI / 2)), d * Math.sin(t * Math.PI / 2) * 0.5)); }
      return G.poly(pts);
    },
    init(n) { n.pad = [14, 14, 14, 14]; },
    box(n) { const sc = n.scene, a = sc.point(n.spec.from || [0, 0]), b = sc.point(n.spec.to || [1, 0]); return [Math.min(a[0], b[0]), -Math.max(a[1], b[1]), Math.max(a[0], b[0]), -Math.min(a[1], b[1])]; },
    draw(n, pen) { pen.part(n.def.geo(n, pen.u), { stroke: n.st.color || 'grey', lw: 1.8 }); }
  });
  /* sprite：操作者自己用 SVG path 畫新東西（創意自由），筆觸、配色、書寫效果仍由引擎負責 */
  A('sprite', {
    subject: 'common',
    doc: '自訂圖形：用 SVG path 字串畫（y 向下，單位隨意），引擎會縮放成 w 寬、底部中央對齊 at，並套用描邊→填色',
    props: { at: '[x,y] 底部中央', w: '寬（世界單位）', parts: "[{d:'M…', stroke:'色名', fill:'色名', fa:0.3}]（fa 是填色不透明度，沒給＝0.3 淡色；大面積的 ink／grey 最多 0.18。不要用填色當背景，畫布本身就是背景）", label: '標籤' },
    init(n) {
      const parts = (n.spec.parts || []).filter(p => p && p.d).map(p => ({ sh: G.d(String(p.d)), p }));
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; parts.forEach(q => { const b = q.sh.box; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
      if (!parts.length) { x0 = y0 = 0; x1 = y1 = 1; }
      const k = (+n.spec.w || 1.5) / Math.max(1e-6, x1 - x0), M = new DOMMatrix([k, 0, 0, k, -(x0 + x1) / 2 * k, -y1 * k]);
      const area = Math.max(1e-9, (x1 - x0) * (y1 - y0));
      n.parts = parts.map(q => { const p2 = new Path2D(); p2.addPath(q.sh.p2d, M); const b = q.sh.box; return { sh: { p2d: p2, len: q.sh.len * k }, p: q.p, big: (b[2] - b[0]) * (b[3] - b[1]) / area > 0.25 }; });
      n.bx = [-(x1 - x0) * k / 2, -(y1 - y0) * k, (x1 - x0) * k / 2, 0];
    },
    box: n => n.bx,
    reveal: n => 0.7 + 0.15 * n.parts.length,
    draw(n, pen) { const N = n.parts.length; n.parts.forEach((q, i) => { const a = N > 1 ? i / N * 0.6 : 0; pen.part(q.sh, { stroke: q.p.stroke === undefined && !q.p.fill ? (n.st.color || 'ink') : q.p.stroke, fill: q.p.fill, fa: q.p.fill ? K.softFill(q.p.fill, q.p.fa, q.big) : q.p.fa, lw: q.p.lw }, a, Math.min(1, a + 0.6)); }); }
  });
})(Kinema);

/* Kinema — calculus：微積分模組
   axes（座標軸，定義整個場景的座標）、plot（函數圖形）、point（曲線上的點）、tangent（切線）、
   secant（割線，h→0 變切線）、area（曲線下面積）、riemann（黎曼和）
   座標一律用「資料座標」：at:[1,2] 就是圖上的 (1,2)。y 範圍很大或很小時引擎自動調整縱向比例。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;
  const nice = span => { const raw = span / 6, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
  const tickFmt = (v, step) => { const d = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step))); return U.fmt(v, d).replace('-', '−'); };
  const axesOf = n => n.scene.byId[n.spec.axes] || n.scene.nodes.find(m => m.type === 'axes');
  const plotOf = n => n.scene.byId[n.spec.on] || n.scene.nodes.find(m => m.type === 'plot');
  const fOf = n => { const p = plotOf(n); return p && p.f ? p.f : (x => 0); };
  const dfdx = (f, x) => { const h = 1e-4; return (f(x + h) - f(x - h)) / (2 * h); };
  const rangeOf = n => { const ax = axesOf(n); return ax ? { x: ax.rx, y: ax.ry } : { x: [-5, 5], y: [-3, 3] }; };

  A('axes', {
    subject: 'calculus', z: -2, soft: true,
    doc: '座標軸。一個場景放一個，之後所有演員的座標就是圖上的座標',
    props: { x: '[最小, 最大]', y: '[最小, 最大]', xlabel: 'x 軸名稱（預設 x）', ylabel: 'y 軸名稱（預設 y）', grid: 'true 畫淡格線', step: '[x 刻度間距, y 刻度間距]（選用）' },
    init(n, R) {
      const s = n.spec, rx = n.rx = (s.x || [-5, 5]).map(Number), ry = n.ry = (s.y || [-3, 3]).map(Number), ys = n.scene.ys, S = R.S * 0.68;
      const sx = s.step ? +s.step[0] : nice(rx[1] - rx[0]), sy = s.step ? +s.step[1] : nice(ry[1] - ry[0]);
      n.ax0 = U.clamp(0, rx[0], rx[1]); n.ay0 = U.clamp(0, ry[0], ry[1]);
      const mk = (lo, hi, st) => { const out = []; for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-6; v += st) out.push(Math.abs(v) < st * 1e-6 ? 0 : v); return out; };
      n.tx = mk(rx[0], rx[1], sx).filter(v => v !== n.ax0 || n.ax0 === rx[0]).map(v => ({ v, tb: R.text(tickFmt(v, sx), { size: S }) }));
      n.ty = mk(ry[0], ry[1], sy).filter(v => v !== n.ay0 || n.ay0 === ry[0]).map(v => ({ v, tb: R.text(tickFmt(v, sy), { size: S }) }));
      n.lx = R.text(s.xlabel == null ? '$x$' : String(s.xlabel), { size: R.S * 0.82 }); n.ly = R.text(s.ylabel == null ? '$y$' : String(s.ylabel), { size: R.S * 0.82 });
      const wy = Math.max(0, ...n.ty.map(t => t.tb.w));
      n.pad = [n.ax0 === rx[0] ? wy + 10 : 4, n.ly.h + 10, n.lx.w + 16, n.ay0 === ry[0] ? S * 1.36 + 8 : 4];
    },
    box: n => [n.rx[0], -n.ry[1] * n.scene.ys, n.rx[1], -n.ry[0] * n.scene.ys],
    reveal: () => 1.1,
    obstacles(n) {
      const ys = n.scene.ys, rx = n.rx, ry = n.ry, S = n.R.S;
      return K.segItems(rx[0], n.ay0 * ys, rx[1], n.ay0 * ys, 16, 4).map(o => (o.b = S * 1.3, o)).concat(K.segItems(n.ax0, ry[0] * ys, n.ax0, ry[1] * ys, 12, 4).map(o => (o.l = -S * 1.6, o)));
    },
    draw(n, pen) {
      const rx = n.rx, ry = n.ry, ys = n.scene.ys, Y = v => -v * ys, c = n.st.color || 'grey', px = pen.px.bind(pen);
      if (n.spec.grid) { n.tx.forEach(t => pen.line(t.v, Y(ry[0]), t.v, Y(ry[1]), { stroke: 'grey', lw: 0.6, glow: false }, 0.3, 0.9)); n.ty.forEach(t => pen.line(rx[0], Y(t.v), rx[1], Y(t.v), { stroke: 'grey', lw: 0.6, glow: false }, 0.3, 0.9)); pen.ctx.globalAlpha *= 1; }
      pen.arrow(rx[0], Y(n.ay0), rx[1] + px(10), Y(n.ay0), { stroke: c, lw: 1.8, head: 9, glow: false }, 0, 0.6);
      pen.arrow(n.ax0, Y(ry[0]), n.ax0, Y(ry[1]) - px(10), { stroke: c, lw: 1.8, head: 9, glow: false }, 0.1, 0.7);
      n.tx.forEach(t => { pen.line(t.v, Y(n.ay0) - px(3), t.v, Y(n.ay0) + px(3), { stroke: c, lw: 1.2, glow: false }, 0.4, 0.8); pen.text(t.tb, t.v, Y(n.ay0) + px(6), { ax: 0.5, ay: 0, color: 'grey' }, 0.5, 1); });
      n.ty.forEach(t => { pen.line(n.ax0 - px(3), Y(t.v), n.ax0 + px(3), Y(t.v), { stroke: c, lw: 1.2, glow: false }, 0.4, 0.8); pen.text(t.tb, n.ax0 - px(7), Y(t.v), { ax: 1, ay: 0.5, color: 'grey' }, 0.5, 1); });
      pen.text(n.lx, rx[1] + px(14), Y(n.ay0), { ax: 0, ay: 0.5, color: 'grey' }, 0.6, 1);
      pen.text(n.ly, n.ax0, Y(ry[1]) - px(12), { ax: 0.5, ay: 1, color: 'grey' }, 0.6, 1);
    }
  });

  /* 把函數取樣成線段（超出 y 範圍的地方切斷）。init 和 morph（函數變形）共用 */
  function plotBuild(n, R, f) {
      const s = n.spec, r = rangeOf(n), ys = n.scene.ys, d = s.domain || r.x, N = R.Q.name === 'low' || R.Q.name === 'static' ? 110 : 240;
      const lo = r.y[0], hi = r.y[1], segs = []; let cur = [], prev = null;
      for (let i = 0; i <= N; i++) {
        const x = d[0] + (d[1] - d[0]) * i / N, y = f(x), ok = isFinite(y) && y >= lo && y <= hi;
        if (prev && isFinite(y) && isFinite(prev[1]) && ok !== prev[2] && Math.abs(y - prev[1]) < (hi - lo) * 3) { /* 進出邊界：補一個剛好在邊界上的點 */
          const b = (ok ? prev[1] : y) > hi ? hi : lo, t = (b - prev[1]) / (y - prev[1]), xb = prev[0] + (x - prev[0]) * t;
          if (isFinite(xb)) cur.push([xb, -b * ys]);
        }
        if (ok) cur.push([x, -y * ys]); else if (cur.length) { if (cur.length > 1) segs.push(cur); cur = []; }
        prev = [x, y, ok];
      }
      if (cur.length > 1) segs.push(cur);
      n.segs = segs.map(p => G.poly(p)); n.len = n.segs.reduce((a, b) => a + b.len, 0) || 1;
      const all = [].concat(...segs); n.pts = all; n.obsStep = Math.max(1, Math.round(all.length / 30)); n.last = all.length ? all[all.length - 1] : [0, 0];
      n.bx = all.length ? [Math.min(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[0])), Math.max(...all.map(p => p[1]))] : [0, 0, 0, 0];
  }
  A('plot', {
    subject: 'calculus', z: -1, soft: true, labelSlots: ['E', 'NE', 'SE', 'N', 'S', 'NW', 'W', 'SW'],
    doc: '函數圖形（畫在 axes 上，超出 y 範圍的部分自動裁掉）。morph 動作可以讓它平滑變形成另一個函數',
    state: () => ({ ver: 0, mix: 1 }), discrete: ['ver'],
    derive(n) {
      if (!n.fns || n.fns.length < 2) return; const v = Math.round(n.st.ver), m = U.clamp(n.st.mix, 0, 1), key = v + '|' + m.toFixed(3); if (n.builtKey === key) return; n.builtKey = key;
      const A0 = n.fns[Math.max(0, v - 1)], B0 = n.fns[v] || A0; n.f = m >= 1 ? B0 : x => { const a = A0(x), b = B0(x); return a + (b - a) * m; };
      plotBuild(n, n.R, n.f);
    },
    props: { fn: "x 的函數，例如 'x^2'、'sin(x)'、'exp(-x)*cos(3x)'、'1/x'", domain: '[從, 到]（預設整個 x 範圍）', label: '標籤（自動放在曲線尾端不擋線的地方）' },
    init(n, R) {
      const s = n.spec;
      try { n.f = K.parseFn(s.fn || 'x'); } catch (e) { n.scene.warn(e.message); n.f = x => 0; }
      n.fns = n.fns || [n.f]; n.fns[0] = n.f; n.builtKey = null;
      plotBuild(n, R, n.f);
      const plots = n.scene.nodes.filter(m => m.type === 'plot'); n.auto = K.palette[plots.indexOf(n) % K.palette.length];
    },
    box: n => n.bx,
    obstacles(n) { const out = [], ys = 1; n.pts.forEach((p, i) => { if (i % n.obsStep === 0) out.push({ x0: p[0], x1: p[0], y0: -p[1], y1: -p[1], l: -6, t: -6, r: 6, b: 6 }); }); return out; }, selfObs: true,
    labelHost: n => ({ x0: n.last[0], x1: n.last[0], y0: -n.last[1], y1: -n.last[1], l: -2, r: 2, t: -2, b: 2 }),
    reveal: () => 1.4,
    draw(n, pen) { let a = 0; n.segs.forEach(sg => { const b = a + sg.len / n.len; pen.part(sg, { stroke: n.st.color || n.auto, lw: pen.T.lw + 0.4 }, a, b); a = b; }); }
  });

  V('morph', { subject: 'calculus', doc: '讓函數圖形平滑變形成另一個函數（例如 sin(x) 變成 sin(2x)、泰勒多項式一項一項逼近）', args: { morph: 'plot id', fn: '新的函數', dur: '秒' },
    compile(a, C) { const n = C.node(a.morph); if (!n || n.type !== 'plot') return; let f; try { f = K.parseFn(a.fn); } catch (e) { C.warn(e.message); return; } n.fns = n.fns || [n.f]; n.fns.push(f); const dur = a.dur == null ? 1.6 : +a.dur; C.set(n, 'ver', n.fns.length - 1); C.tween(n, 'mix', 1, dur, { from: 0, ease: a.ease || 'inout' }); } });
  A('point', {
    subject: 'calculus', how: 'pop', z: 2,
    doc: '曲線上的點。{set:id, a:新的x} 會沿著曲線滑過去',
    props: { on: '哪一條 plot（預設第一條）', a: 'x 座標', guides: 'true 畫到兩軸的虛線', label: '標籤' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ a: +n.spec.a || 0 }),
    init(n) { n.pad = [6, 6, 6, 6]; },
    derive(n) { n.st.fy = fOf(n)(n.st.a); },
    box(n) { const y = -fOf(n)(n.st.a) * n.scene.ys; return [n.st.a, y, n.st.a, y]; },
    obstacles(n) { if (!n.spec.guides) return []; const ax = axesOf(n), ys = n.scene.ys, a = n.st.a, y = fOf(n)(a) * ys; return ax ? K.segItems(a, y, a, ax.ay0 * ys, 5, 4).concat(K.segItems(a, y, ax.ax0, y, 5, 4)) : []; }, selfObs: true,
    draw(n, pen) {
      const a = n.st.a, y = -fOf(n)(a) * n.scene.ys, ax = axesOf(n);
      if (n.spec.guides && ax) { const st = { stroke: 'grey', lw: 1.2, dash: [5, 5] }; pen.line(a, y, a, -ax.ay0 * n.scene.ys, st); pen.line(a, y, ax.ax0, y, st); }
      pen.part(G.circle(a, y, pen.px(5.5)), { fill: n.st.color || 'accent' });
    }
  });

  function clipLine(x1, y1, x2, y2, b) { /* Liang–Barsky */
    let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1, P = [-dx, dx, -dy, dy], Q = [x1 - b[0], b[2] - x1, y1 - b[1], b[3] - y1];
    for (let i = 0; i < 4; i++) { if (Math.abs(P[i]) < 1e-12) { if (Q[i] < 0) return null; } else { const r = Q[i] / P[i]; if (P[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } } }
    return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
  }
  function lineThrough(n, x, y, m) {
    const ys = n.scene.ys, r = rangeOf(n), L = (n.spec.len != null ? +n.spec.len : (r.x[1] - r.x[0]) * 0.5) / 2, k = Math.hypot(1, m * ys), dx = L / k, dy = m * ys * L / k;
    return clipLine(x - dx, -(y * ys) + dy, x + dx, -(y * ys) - dy, [r.x[0], -r.y[1] * ys, r.x[1], -r.y[0] * ys]);
  }
  A('tangent', {
    subject: 'calculus', z: 1, soft: true,
    doc: '切線，跟著 a 滑動。斜率存在屬性 m，可用 readout 顯示（watch:"id.m"）',
    props: { on: '哪一條 plot', a: '切點的 x', len: '線長（x 方向的單位）', label: '標籤' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ a: +n.spec.a || 0, m: 0 }),
    init(n) { n.pad = [6, 6, 6, 6]; },
    derive(n) { n.st.m = dfdx(fOf(n), n.st.a); },
    geo(n) { const f = fOf(n), a = n.st.a; return lineThrough(n, a, f(a), dfdx(f, a)) || [a, 0, a, 0]; },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], -g[1], g[2], -g[3], 8); },
    box(n) { const g = n.def.geo(n); return [Math.min(g[0], g[2]), Math.min(g[1], g[3]), Math.max(g[0], g[2]), Math.max(g[1], g[3])]; },
    draw(n, pen) { const g = n.def.geo(n), a = n.st.a; pen.line(g[0], g[1], g[2], g[3], { stroke: n.st.color || 'accent' }, 0, 0.8); pen.part(G.circle(a, -fOf(n)(a) * n.scene.ys, pen.px(5)), { fill: n.st.color || 'accent' }, 0.6, 1); }
  });
  A('secant', {
    subject: 'calculus', z: 1, soft: true,
    doc: '割線：通過 x=a 與 x=a+h 兩點。{set:id, h:0.01} 就會看到割線變成切線。斜率在屬性 m',
    props: { on: '哪一條 plot', a: '第一點的 x', h: '兩點的 x 距離', len: '線長' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ a: +n.spec.a || 0, h: n.spec.h == null ? 1 : +n.spec.h, m: 0 }),
    init(n) { n.pad = [6, 6, 6, 6]; },
    slope(n) { const f = fOf(n), a = n.st.a, h = n.st.h; return Math.abs(h) < 1e-4 ? dfdx(f, a) : (f(a + h) - f(a)) / h; },
    derive(n) { n.st.m = n.def.slope(n); },
    geo(n) { /* 線一定延伸超過兩個點；h→0 時長度平滑收斂成切線的長度 */
      const f = fOf(n), a = n.st.a, h = n.st.h, m = n.def.slope(n), ys = n.scene.ys, r = rangeOf(n), ext = (n.spec.len != null ? +n.spec.len : (r.x[1] - r.x[0]) * 0.5) / 2 / Math.hypot(1, m * ys);
      const x1 = Math.min(a, a + h) - ext, x2 = Math.max(a, a + h) + ext, y = x => -(f(a) + m * (x - a)) * ys;
      return clipLine(x1, y(x1), x2, y(x2), [r.x[0], -r.y[1] * ys, r.x[1], -r.y[0] * ys]) || [a, 0, a, 0];
    },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], -g[1], g[2], -g[3], 8); },
    box(n) { const g = n.def.geo(n); return [Math.min(g[0], g[2]), Math.min(g[1], g[3]), Math.max(g[0], g[2]), Math.max(g[1], g[3])]; },
    draw(n, pen) {
      const g = n.def.geo(n), f = fOf(n), a = n.st.a, h = n.st.h, ys = n.scene.ys, c = n.st.color || 'green';
      pen.line(g[0], g[1], g[2], g[3], { stroke: c }, 0, 0.8);
      pen.part(G.circle(a, -f(a) * ys, pen.px(5)), { fill: c }, 0.6, 1); pen.part(G.circle(a + h, -f(a + h) * ys, pen.px(5)), { fill: c }, 0.7, 1);
    }
  });
  const simpson = (f, a, b) => { const N = 64, h = (b - a) / N; let s = f(a) + f(b); for (let i = 1; i < N; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return s * h / 3; };
  A('area', {
    subject: 'calculus', z: -1.5, soft: true, how: 'fade',
    doc: '曲線下面積（著色）。{set:id, to:3} 會讓面積掃過去。面積值在屬性 val',
    props: { on: '哪一條 plot', from: '起點 x', to: '終點 x' },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ from: +n.spec.from || 0, to: n.spec.to == null ? 1 : +n.spec.to, val: 0 }),
    derive(n) { n.st.val = simpson(fOf(n), n.st.from, n.st.to); },
    box(n) { const f = fOf(n), ys = n.scene.ys, a = n.st.from, b = n.st.to; let lo = 0, hi = 0; for (let i = 0; i <= 12; i++) { const y = f(a + (b - a) * i / 12); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } const r = rangeOf(n); return [Math.min(a, b), -Math.min(hi, r.y[1]) * ys, Math.max(a, b), -Math.max(lo, r.y[0]) * ys]; },
    draw(n, pen) {
      const f = fOf(n), ys = n.scene.ys, a = n.st.from, b = n.st.to, r = rangeOf(n), N = 60, pts = [[a, 0]];
      if (Math.abs(b - a) < 1e-6) return;
      for (let i = 0; i <= N; i++) { const x = a + (b - a) * i / N; pts.push([x, -U.clamp(f(x), r.y[0], r.y[1]) * ys]); }
      pts.push([b, 0]); pen.part(G.poly(pts, true), { fill: n.st.color || 'blue', fa: 0.28 });
    }
  });
  A('riemann', {
    subject: 'calculus', z: -1.5, soft: true,
    doc: '黎曼和的長方形。{set:id, n:32} 長方形會越切越細。總和在屬性 sum',
    props: { on: '哪一條 plot', from: '起點 x', to: '終點 x', n: '幾個長方形', kind: "'left'｜'right'｜'mid'" },
    deps: n => { const p = plotOf(n); return p ? [p.id] : []; },
    state: n => ({ n: +n.spec.n || 4, sum: 0 }),
    rects(n) { const f = fOf(n), s = n.spec, a = +s.from || 0, b = s.to == null ? 1 : +s.to, N = Math.max(1, Math.round(n.st.n)), w = (b - a) / N, k = s.kind === 'right' ? 1 : s.kind === 'mid' ? 0.5 : 0, out = []; for (let i = 0; i < N; i++) out.push([a + i * w, w, f(a + (i + k) * w)]); return out; },
    derive(n) { n.st.sum = n.def.rects(n).reduce((s, r) => s + r[1] * r[2], 0); },
    box(n) { const s = n.spec, a = +s.from || 0, b = s.to == null ? 1 : +s.to, ys = n.scene.ys, f = fOf(n); let lo = 0, hi = 0; for (let i = 0; i <= 16; i++) { const y = f(a + (b - a) * i / 16); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [a, -hi * ys, b, -lo * ys]; },
    reveal: () => 1.2,
    draw(n, pen) {
      const rs = n.def.rects(n), ys = n.scene.ys, c = n.st.color || 'teal', N = rs.length, thin = N > 40;
      rs.forEach((r, i) => { const a = N > 1 ? i / N * 0.7 : 0, y = -r[2] * ys; pen.part(G.rect(r[0], Math.min(0, y), r[1], Math.abs(y), 0), { stroke: thin ? null : c, fill: c, fa: 0.25, lw: 1.3, glow: false }, a, Math.min(1, a + 0.3)); });
    }
  });
})(Kinema);

/* Kinema — physics：物理模組
   演員（長相由引擎決定）：ground wall incline train cart car block ball spring pendulum vector
   動作（物理由引擎計算）：drive accelerate launch collide oscillate swing slide spin（skater 角動量守恆）
   單位：世界座標 1 = 1 公尺；y 向上；地面預設在 y=0，車輛／方塊的 at 是「底部中央」。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb, RAD = Math.PI / 180;

  /* ---------- 共用畫法 ---------- */
  function wheel(pen, cx, cy, r, ang, c, a, b) {
    pen.part(G.circle(cx, cy, r), { stroke: c, fill: 'ink', fa: 0.08 }, a, b);
    const sp = new Path2D(); for (let i = 0; i < 3; i++) { const t = ang + i * Math.PI / 3; sp.moveTo(cx - Math.cos(t) * r * 0.72, cy - Math.sin(t) * r * 0.72); sp.lineTo(cx + Math.cos(t) * r * 0.72, cy + Math.sin(t) * r * 0.72); }
    pen.part({ p2d: sp, len: r * 4.4 }, { stroke: c, lw: 1.3, glow: false }, a, b);
    pen.part(G.circle(cx, cy, r * 0.2), { fill: c }, a, b);
  }
  /* 地上的影子與速度線：便宜但很有「真的在動」的感覺（畫質 low 時關掉） */
  function grounded(n, pen, halfW) {
    if (!pen.Q.fx || n.st.p < 1) return;
    const ctx = pen.ctx, a0 = ctx.globalAlpha;
    if (n.spec.shadow !== false && Math.abs(n.st.rot) < 1) { ctx.globalAlpha = a0 * 0.16; ctx.fillStyle = pen.col('grey'); ctx.beginPath(); ctx.ellipse(0, 0.03, halfW * 1.02, 0.07, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = a0; }
    const mv = n.st.mv || 0, v = n.st.vx || 0;
    if (mv > 0.01 && Math.abs(v) > 0.3) {
      const dir = v > 0 ? -1 : 1, len = U.clamp(Math.abs(v) * 0.12, 0.15, 0.9), b = n.box(), h = b[3] - b[1];
      ctx.globalAlpha = a0 * 0.5 * mv; ctx.strokeStyle = pen.col('grey'); ctx.lineWidth = pen.px(1.6); ctx.lineCap = 'round'; ctx.beginPath();
      [0.3, 0.55, 0.8].forEach((f, i) => { const y = b[1] + h * f, x = dir * (halfW + 0.12 + i % 2 * 0.1); ctx.moveTo(x, y); ctx.lineTo(x + dir * len * (1 - i * 0.2), y); });
      ctx.stroke(); ctx.globalAlpha = a0;
    }
  }
  const moving = () => ({ vx: 0, vy: 0, mv: 0 });
  /* 放在斜面上：spec.on = 斜面 id，spec.s = 從斜面底端沿斜面的距離 */
  function onIncline(n, st) {
    const inc = (n.scene.spec.actors || []).find(a => a && a.id === n.spec.on && a.type === 'incline'); if (!inc) return st;
    const p = inclinePos(inc, +n.spec.s || 0); st.x = p[0]; st.y = p[1]; st.rot = p[2]; return st;
  }
  function inclinePos(inc, s) {
    const at = inc.at || [0, 0], ang = (inc.angle == null ? 30 : +inc.angle), w = +inc.w || 4, left = inc.rise === 'left';
    /* rise:'right'（預設）＝右邊高；底端在低的那一側 */
    const x0 = left ? at[0] + w / 2 : at[0] - w / 2, dir = left ? -1 : 1;
    return [x0 + dir * Math.cos(ang * RAD) * s, at[1] + Math.sin(ang * RAD) * s, dir * ang];
  }
  K.inclinePos = inclinePos;
  const massText = (n, R) => { const t = n.spec.text != null ? n.spec.text : n.spec.mass != null ? n.spec.mass + ' kg' : null; n.tb = t != null ? R.text(String(t), { size: R.S * 0.82 }) : null; };

  /* ---------- 場地 ---------- */
  A('ground', {
    subject: 'physics', z: -3, soft: true, how: 'write', live: true,
    doc: '地面（一條線加斜紋）。沒寫範圍時自動涵蓋所有演員會到的地方',
    props: { y: '高度（預設 0）', from: '左端 x', to: '右端 x' },
    state: n => ({ y: +n.spec.y || 0 }),
    init(n) {
      const s = n.spec; let lo = 1e9, hi = -1e9;
      /* 沒寫範圍：涵蓋所有演員在整段時間軸上會到的 x，再多留 0.8 公尺 */
      n.scene.nodes.forEach(m => {
        if (m === n || !m.R || m.space !== 'world' || m.unit !== 'world' || m.def.internal || m.deps.length) return;
        const b = m.box(), xs = [m.base.x]; (m.tracks.x || []).forEach(tr => { if (tr.fn) [0, 0.25, 0.5, 0.75, 1].forEach(u => xs.push(tr.fn(u, u * (tr.t1 - tr.t0)))); else if (tr.set === undefined) xs.push(tr.a, tr.b); });
        xs.forEach(x => { if (isFinite(x)) { lo = Math.min(lo, x + b[0]); hi = Math.max(hi, x + b[2]); } });
      });
      if (lo > hi) { lo = -4; hi = 4; }
      n.x0 = s.from != null ? +s.from : lo - 0.8; n.x1 = s.to != null ? +s.to : hi + 0.8; n.pad = [0, 0, 0, 10];
    },
    box: n => [n.x0, 0, n.x1, 0],
    obstacles(n) { const y = n.st.y * n.scene.ys; return K.segItems(n.x0, y, n.x1, y, 40, 4).map(o => (o.b = 12, o)); },
    draw(n, pen) {
      const c = n.st.color || 'grey'; pen.line(n.x0, 0, n.x1, 0, { stroke: c, lw: 2.2 }, 0, 0.7);
      const h = new Path2D(), d = pen.px(9), step = pen.px(14); let len = 0; for (let x = n.x0 + step * 0.5; x < n.x1; x += step) { h.moveTo(x, 0); h.lineTo(x - d * 0.7, d); len += d; }
      pen.part({ p2d: h, len }, { stroke: c, lw: 1, glow: false }, 0.4, 1);
    }
  });
  A('wall', {
    subject: 'physics', z: -3, soft: true,
    doc: '牆（垂直線加斜紋），彈簧可以接在上面',
    props: { at: '[x, 底部 y]', h: '高度（預設 2）', face: "'right'（斜紋在左，預設）｜'left'" },
    init(n) { n.h = +n.spec.h || 2; n.pad = n.spec.face === 'left' ? [0, 0, 10, 0] : [10, 0, 0, 0]; },
    box: n => [0, -n.h, 0, 0],
    draw(n, pen) {
      const c = n.st.color || 'grey', s = n.spec.face === 'left' ? 1 : -1; pen.line(0, 0, 0, -n.h, { stroke: c, lw: 2.2 }, 0, 0.7);
      const h = new Path2D(), d = pen.px(9), step = pen.px(14); let len = 0; for (let y = -step * 0.5; y > -n.h; y -= step) { h.moveTo(0, y); h.lineTo(s * d, y + d * 0.7); len += d; }
      pen.part({ p2d: h, len }, { stroke: c, lw: 1, glow: false }, 0.4, 1);
    }
  });
  A('incline', {
    subject: 'physics', z: -2, soft: true,
    doc: '斜面。其他演員寫 on:"斜面id", s:距離 就會貼在斜面上；用 slide 動作沿斜面滑',
    props: { at: '[底邊中央 x, 底邊 y]', w: '底邊長（預設 4）', angle: '傾斜角（度，預設 30）', rise: "'right'（右邊高，預設）｜'left'" },
    init(n, R) { const s = n.spec; n.w = +s.w || 4; n.ang = s.angle == null ? 30 : +s.angle; n.h = n.w * Math.tan(n.ang * RAD); n.left = s.rise === 'left'; n.tb = R.text(n.ang + '°', { size: R.S * 0.74 }); },
    box: n => [-n.w / 2, -n.h, n.w / 2, 0],
    obstacles(n) { const x = n.st.x, y = n.st.y * n.scene.ys, lo = n.left ? x + n.w / 2 : x - n.w / 2, hi = n.left ? x - n.w / 2 : x + n.w / 2; return K.segItems(lo, y, hi, y + n.h, 12).concat(K.segItems(hi, y, hi, y + n.h, 6), K.segItems(lo, y, hi, y, 10)); },
    draw(n, pen) {
      const w = n.w, h = n.h, c = n.st.color || 'ink', L = n.left, lo = L ? w / 2 : -w / 2, hi = L ? -w / 2 : w / 2;
      pen.part(G.poly([[lo, 0], [hi, 0], [hi, -h]], true), { stroke: c, fill: c, fa: 0.07 }, 0, 0.8);
      const r = Math.min(w * 0.22, 0.8), a0 = L ? Math.PI : 0, a1 = L ? Math.PI + n.ang * RAD : -n.ang * RAD;
      pen.part(G.arc(lo, 0, r, a0, a1), { stroke: 'grey', lw: 1.3, glow: false }, 0.6, 1);
      const am = (a0 + a1) / 2; pen.text(n.tb, lo + Math.cos(am) * (r + pen.px(16)), Math.sin(am) * (r + pen.px(16)) - pen.px(2), { color: 'grey' }, 0.6, 1);
    }
  });

  /* ---------- 會動的東西 ---------- */
  const TRAIN = {
    body: 'M-1.5 -0.36 L-1.5 -1.26 Q-1.5 -1.42 -1.34 -1.42 L0.72 -1.42 Q1.22 -1.4 1.43 -0.78 L1.5 -0.52 Q1.52 -0.36 1.36 -0.36 Z',
    front: 'M0.56 -1.24 L0.84 -1.24 Q1.1 -1.17 1.23 -0.84 L0.56 -0.84 Z',
    stripe: 'M-1.5 -0.62 L1.47 -0.62',
    base: 'M-1.32 -0.36 L1.3 -0.36 L1.24 -0.24 L-1.26 -0.24 Z',
    car: 'M-1.3 -0.36 L-1.3 -1.26 Q-1.3 -1.42 -1.14 -1.42 L1.14 -1.42 Q1.3 -1.42 1.3 -1.26 L1.3 -0.36 Z'
  };
  A('train', {
    subject: 'physics',
    doc: '火車（車頭朝右；車輪會依移動距離轉動）。at 是車頭的底部中央',
    props: { at: '[x, y]', cars: '後面掛幾節車廂（0~3）', face: "'left' 車頭朝左", label: '標籤', mass: '質量（collide 會用）' },
    state: moving,
    init(n) { n.cars = U.clamp(Math.round(+n.spec.cars || 0), 0, 3); n.face = n.spec.face === 'left' ? -1 : 1; },
    box(n) { const back = 1.5 + n.cars * 2.9; return n.face > 0 ? [-back, -1.42, 1.52, 0] : [-1.52, -1.42, back, 0]; },
    reveal: n => 1.3 + 0.3 * n.cars,
    draw(n, pen) {
      const c = n.st.color || 'blue', ctx = pen.ctx, ang = (n.st.x / 0.2) * n.face;
      grounded(n, pen, 1.5);
      ctx.save(); if (n.face < 0) ctx.scale(-1, 1);
      for (let k = n.cars; k >= 1; k--) { /* 車廂 */
        const ox = -k * 2.9, a = 0.25 + (k / (n.cars + 1)) * 0.3; ctx.save(); ctx.translate(ox, 0);
        pen.part(G.d(TRAIN.car), { stroke: c, fill: c, fa: 0.14 }, a, a + 0.45);
        for (let i = 0; i < 4; i++) pen.part(G.rect(-1.08 + i * 0.56, -1.22, 0.4, 0.36, 0.05), { stroke: c, lw: 1.4, fill: 'ink', fa: 0.1, glow: false }, a + 0.2, a + 0.55);
        pen.line(-1.3, -0.62, 1.3, -0.62, { stroke: c, lw: 1.3, glow: false }, a + 0.2, a + 0.5);
        pen.line(1.3, -0.5, 1.4, -0.5, { stroke: c, lw: 2 }, a + 0.3, a + 0.5);
        wheel(pen, -0.85, -0.2, 0.2, ang, c, a + 0.25, a + 0.6); wheel(pen, 0.85, -0.2, 0.2, ang, c, a + 0.3, a + 0.65);
        ctx.restore();
      }
      pen.part(G.d(TRAIN.body), { stroke: c, fill: c, fa: 0.16 }, 0, 0.55);
      pen.part(G.d(TRAIN.front), { stroke: c, lw: 1.5, fill: 'ink', fa: 0.12, glow: false }, 0.3, 0.7);
      for (let i = 0; i < 3; i++) pen.part(G.rect(-1.26 + i * 0.56, -1.22, 0.4, 0.36, 0.05), { stroke: c, lw: 1.4, fill: 'ink', fa: 0.1, glow: false }, 0.35 + i * 0.05, 0.75);
      pen.part(G.d(TRAIN.stripe), { stroke: 'accent', lw: 2, glow: false }, 0.45, 0.8);
      pen.part(G.d(TRAIN.base), { stroke: c, lw: 1.4, fill: c, fa: 0.3, glow: false }, 0.4, 0.8);
      pen.part(G.circle(1.36, -0.5, 0.06), { fill: 'accent' }, 0.7, 1);
      [-1.0, -0.42, 0.42, 1.0].forEach((x, i) => wheel(pen, x, -0.2, 0.2, ang, c, 0.5 + i * 0.05, 0.9 + i * 0.03));
      ctx.restore();
    }
  });
  A('cart', {
    subject: 'physics',
    doc: '實驗台車（平板＋兩個輪子），碰撞、牛頓定律題常用。at 是底部中央',
    props: { at: '[x, y]', w: '長（預設 1.6）', mass: '質量，會寫在車上', text: '車上文字（取代質量）', label: '標籤', on: '斜面 id', s: '在斜面上的位置' },
    state: n => onIncline(n, moving()),
    init(n, R) { n.w = +n.spec.w || 1.6; massText(n, R); },
    box: n => [-n.w / 2, -0.85, n.w / 2, 0],
    draw(n, pen) {
      const w = n.w, c = n.st.color || 'blue', r = 0.17, ang = n.st.x / r;
      grounded(n, pen, w / 2);
      pen.part(G.rect(-w / 2, -0.85, w, 0.52, 0.07), { stroke: c, fill: c, fa: 0.16 }, 0, 0.6);
      K.textIn(pen, n.tb, 0, -0.59, w, 0.52, { color: 'ink', a: 0.45, b: 1 });
      wheel(pen, -w / 2 + 0.3, -r, r, ang, c, 0.35, 0.85); wheel(pen, w / 2 - 0.3, -r, r, ang, c, 0.45, 0.95);
    }
  });
  const CAR = 'M-1.1 -0.3 L-1.1 -0.62 Q-1.08 -0.74 -0.94 -0.76 L-0.62 -0.8 L-0.3 -1.12 Q-0.22 -1.2 -0.1 -1.2 L0.42 -1.2 Q0.54 -1.2 0.62 -1.1 L0.84 -0.8 L1.0 -0.74 Q1.1 -0.7 1.1 -0.58 L1.1 -0.3 Z';
  A('car', {
    subject: 'physics',
    doc: '小汽車（朝右）。at 是底部中央',
    props: { at: '[x, y]', face: "'left' 朝左", label: '標籤', mass: '質量' },
    state: moving,
    init(n) { n.face = n.spec.face === 'left' ? -1 : 1; },
    box: () => [-1.1, -1.2, 1.1, 0],
    draw(n, pen) {
      const c = n.st.color || 'green', ctx = pen.ctx, ang = (n.st.x / 0.22) * n.face;
      grounded(n, pen, 1.1); ctx.save(); if (n.face < 0) ctx.scale(-1, 1);
      pen.part(G.d(CAR), { stroke: c, fill: c, fa: 0.16 }, 0, 0.6);
      pen.part(G.d('M-0.5 -0.82 L-0.24 -1.08 L0.1 -1.08 L0.1 -0.82 Z M0.2 -1.08 L0.42 -1.08 L0.66 -0.82 L0.2 -0.82 Z'), { stroke: c, lw: 1.3, fill: 'ink', fa: 0.1, glow: false }, 0.35, 0.8);
      wheel(pen, -0.62, -0.22, 0.22, ang, c, 0.45, 0.9); wheel(pen, 0.62, -0.22, 0.22, ang, c, 0.5, 0.95);
      ctx.restore();
    }
  });
  A('block', {
    subject: 'physics',
    doc: '方塊（木塊／物體）。at 是底部中央；mass 會寫在方塊上',
    props: { at: '[x, y]', w: '寬（預設 1）', h: '高（預設 1）', mass: '質量', text: '方塊上的字', label: '標籤', on: '斜面 id', s: '在斜面上的位置（沿斜面距離）' },
    state: n => onIncline(n, moving()),
    init(n, R) { n.w = +n.spec.w || 1; n.h = +n.spec.h || 1; massText(n, R); },
    box: n => [-n.w / 2, -n.h, n.w / 2, 0],
    draw(n, pen) {
      const c = n.st.color || 'gold'; grounded(n, pen, n.w / 2);
      pen.part(G.rect(-n.w / 2, -n.h, n.w, n.h, Math.min(0.08, n.w * 0.08)), { stroke: c, fill: c, fa: 0.18 }, 0, 0.7);
      K.textIn(pen, n.tb, 0, -n.h / 2, n.w, n.h, { color: 'ink', a: 0.45, b: 1 });
    }
  });
  A('ball', {
    subject: 'physics',
    doc: '球。at 是球心（放在地上就把 y 設成半徑）。roll:true 會依移動距離滾動',
    props: { at: '[x, y] 球心', r: '半徑（預設 0.3）', mass: '質量', text: '球上的字', roll: 'true 顯示滾動', label: '標籤' },
    state: moving,
    init(n, R) { n.r = +n.spec.r || 0.3; massText(n, R); },
    box: n => [-n.r, -n.r, n.r, n.r],
    draw(n, pen) {
      const r = n.r, c = n.st.color || 'red';
      pen.part(G.circle(0, 0, r), { stroke: c, fill: c, fa: 0.22 }, 0, 0.8);
      if (n.spec.roll) { const a = n.st.x / r; pen.line(0, 0, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, { stroke: c, lw: 1.6, glow: false }, 0.5, 1); pen.part(G.circle(0, 0, r * 0.12), { fill: c }, 0.5, 1); }
      else K.textIn(pen, n.tb, 0, 0, r * 1.5, r * 1.5, { color: 'ink', a: 0.45, b: 1 });
    }
  });
  A('spring', {
    subject: 'physics', soft: true, live: true,
    doc: '彈簧，接在兩個東西之間，會跟著伸縮',
    props: { from: "[x,y] 或 '演員id' 或 'id.錨點'（l r t b c）", to: '同上', coils: '圈數（預設 8）', label: '標籤（例如 k）' },
    deps: n => [n.spec.from, n.spec.to].filter(r => typeof r === 'string').map(r => r.split('.')[0]),
    geo(n) { const e = K.ends(n); return [e[0], -e[1], e[2], -e[3]]; },
    box(n) { const g = n.def.geo(n), w = 0.16; return [Math.min(g[0], g[2]) - (g[0] === g[2] ? w : 0), Math.min(g[1], g[3]) - (g[1] === g[3] ? w : 0), Math.max(g[0], g[2]) + (g[0] === g[2] ? w : 0), Math.max(g[1], g[3]) + (g[1] === g[3] ? w : 0)]; },
    draw(n, pen) {
      const g = n.def.geo(n), dx = g[2] - g[0], dy = g[3] - g[1], L = Math.hypot(dx, dy) || 1e-6, ux = dx / L, uy = dy / L, N = (+n.spec.coils || 8) * 2, lead = Math.min(0.18, L * 0.12), amp = 0.15, pts = [[g[0], g[1]], [g[0] + ux * lead, g[1] + uy * lead]];
      for (let i = 0; i < N; i++) { const t = lead + (L - 2 * lead) * (i + 0.5) / N, s = i % 2 ? -1 : 1; pts.push([g[0] + ux * t - uy * amp * s, g[1] + uy * t + ux * amp * s]); }
      pts.push([g[2] - ux * lead, g[3] - uy * lead], [g[2], g[3]]);
      pen.part(G.poly(pts), { stroke: n.st.color || 'teal', lw: 2 });
    }
  });
  A('pendulum', {
    subject: 'physics',
    doc: '單擺。at 是懸掛點；用 swing 動作讓它擺動，或 {set:id, angle:20}',
    props: { at: '[x, y] 懸掛點', length: '擺長（預設 2）', angle: '起始角度（度，偏右為正）', r: '擺錘半徑', label: '標籤' },
    state: n => ({ angle: +n.spec.angle || 0 }),
    init(n) { n.L = +n.spec.length || 2; n.r = +n.spec.r || 0.22; n.pad = [0, 12, 0, 0]; },
    bob(n) { const a = n.st.angle * RAD; return [Math.sin(a) * n.L, Math.cos(a) * n.L]; },
    box(n) { const b = n.def.bob(n); return [Math.min(-0.5, b[0] - n.r), 0, Math.max(0.5, b[0] + n.r), b[1] + n.r]; },
    labelHost(n, h) { const b = n.def.bob(n), x = n.st.x + b[0], y = n.st.y * n.scene.ys - b[1]; return { x0: x - n.r, x1: x + n.r, y0: y - n.r, y1: y + n.r, l: 0, t: 0, r: 0, b: 0 }; },
    labelSlots: ['S', 'E', 'W', 'SE', 'SW'],
    anchors: n => ({ bob: n.def.bob(n) }),
    draw(n, pen) {
      const b = n.def.bob(n), c = n.st.color || 'gold';
      pen.line(-0.5, 0, 0.5, 0, { stroke: 'grey', lw: 2.2 }, 0, 0.4);
      const h = new Path2D(), d = pen.px(8); let len = 0; for (let x = -0.4; x <= 0.5; x += pen.px(13)) { h.moveTo(x, 0); h.lineTo(x + d * 0.7, -d); len += d; }
      pen.part({ p2d: h, len }, { stroke: 'grey', lw: 1, glow: false }, 0.2, 0.6);
      if (Math.abs(n.st.angle) > 0.5) pen.line(0, 0, 0, n.L * 0.5, { stroke: 'grey', lw: 1, dash: [4, 5] }, 0.4, 1);
      pen.line(0, 0, b[0], b[1], { stroke: 'ink', lw: 1.6 }, 0.3, 0.8);
      pen.part(G.circle(b[0], b[1], n.r), { stroke: c, fill: c, fa: 0.25 }, 0.6, 1);
    }
  });
  A('skater', {
    subject: 'physics', live: true,
    doc: '溜冰選手（正面看、繞鉛直軸自轉）。用 spin 動作讓他轉；spin 給 arms 就會收手／張手，轉速由角動量守恆自動算。可被 readout 讀：id.omega（圈/秒）、id.I（相對轉動慣量）',
    props: { at: '[x, y] 腳的位置', arms: '手張開程度 0~1（預設 1 全開）', omega: '起始轉速（圈/秒，預設 0）', label: '標籤' },
    state: n => { const a = n.spec.arms == null ? 1 : +n.spec.arms; return { arms: a, phase: 0, omega: +n.spec.omega || 0, I: 1 + 3 * a * a }; },
    init(n) { n.pad = [0, 6, 0, 0]; },
    box: () => [-0.86, -1.82, 0.86, 0.06],
    labelSlots: ['S', 'E', 'W', 'N'],
    draw(n, pen) {
      const c = n.st.color || 'blue', a = U.clamp(n.st.arms, 0, 1), ph = n.st.phase * RAD, R = 0.15 + 0.65 * a, co = Math.cos(ph), si = Math.sin(ph), sy = -1.33;
      const f = 0.5 + 0.5 * Math.abs(co), u = pen.u, limb = 0.085 * u, hem = 0.25 + Math.min(0.13, Math.abs(n.st.omega) * 0.07), P = (pts, cl) => G.poly(pts, cl);
      pen.line(0, -1.98, 0, 0.02, { stroke: 'grey', lw: 1, dash: [4, 5], glow: false }, 0, 0.3);
      pen.part(G.ellipse(0, sy, R, R * 0.2), { stroke: 'grey', lw: 1, dash: [3, 5], glow: false }, 0.6, 1);
      const arm = (k, a0, b0) => {
        const front = k * si > 0, sx = k * 0.19 * co, hx = k * R * co, hy = sy + k * R * 0.2 * si + 0.1 * (1 - a), ex = (sx + hx) / 2 + k * 0.05 * (1 - a) * co, ey = (sy + hy) / 2 + 0.13 * (1 - a);
        pen.part(P([[sx, sy + 0.03], [ex, ey], [hx, hy]]), { stroke: c, lw: limb * (front ? 0.82 : 0.66), glow: false }, a0, b0);
        pen.part(G.circle(hx, hy, front ? 0.06 : 0.048), { fill: 'ink', fa: front ? 0.95 : 0.6 }, a0, b0);
      };
      arm(si > 0 ? -1 : 1, 0.45, 0.9);                                  /* 後面的手先畫 */
      /* 抬起來的腳（收在支撐腳的膝蓋旁）、支撐腳、冰鞋 */
      pen.part(P([[-0.07 * co, -0.78], [-0.3 * co, -0.5], [-0.07 * co, -0.34]]), { stroke: c, lw: limb * 0.9, glow: false }, 0.25, 0.7);
      pen.part(P([[0.04 * co, -0.78], [0.02, -0.12]]), { stroke: c, lw: limb, glow: false }, 0.2, 0.65);
      pen.part(P([[-0.06, -0.2], [0.07, -0.2], [0.07 + 0.09 * f, -0.045], [-0.06, -0.045]], true), { stroke: 'ink', fill: 'ink', fa: 0.85, lw: 1.2, glow: false }, 0.5, 0.85);
      pen.line(-0.1, 0, 0.14 + 0.09 * f, 0, { stroke: 'ink', lw: 2, glow: false }, 0.6, 0.9);
      /* 裙襬（轉越快張越開）、上身、脖子、髮髻、頭 */
      pen.part(P([[-0.115 * f, -1.0], [0.115 * f, -1.0], [hem * (0.75 + 0.25 * f), -0.72], [-hem * (0.75 + 0.25 * f), -0.72]], true), { stroke: c, fill: c, fa: 0.55 }, 0.2, 0.75);
      pen.part(P([[-0.2 * f, sy - 0.03], [0.2 * f, sy - 0.03], [0.115 * f, -0.98], [-0.115 * f, -0.98]], true), { stroke: c, fill: c, fa: 0.3 }, 0.1, 0.65);
      pen.line(0, sy - 0.03, 0, -1.47, { stroke: c, lw: limb * 0.6, glow: false }, 0.1, 0.4);
      pen.part(G.circle(-0.12 * si, -1.71, 0.065), { fill: c, fa: 0.9 }, 0.3, 0.6);
      pen.part(G.circle(0, -1.6, 0.14), { stroke: c, fill: c, fa: 0.3 }, 0, 0.5);
      arm(si > 0 ? 1 : -1, 0.45, 0.9);
    }
  });
  A('vector', {
    subject: 'physics', z: 3, live: true, soft: true, labelSlots: ['E', 'N', 'S', 'W', 'NE', 'SE', 'NW', 'SW'],
    doc: '力／速度的箭頭，黏在某個演員上跟著走。標籤自動放在箭頭尖端外側',
    props: { on: '黏在哪個演員', from: "從演員的哪個錨點出發（'c' 中心，預設｜'t'｜'b'｜'l'｜'r'）", dir: '方向（度：0 向右、90 向上、-90 向下、180 向左）', len: '長度（公尺）', label: "標籤，例如 '$mg$'" },
    deps: n => (n.spec.on ? [n.spec.on] : []),
    state: n => ({ dir: +n.spec.dir || 0, len: n.spec.len == null ? 1 : +n.spec.len }),
    init(n) { n.pad = [5, 5, 5, 5]; },
    geo(n) {
      const o = n.scene.byId[n.spec.on], p = o ? o.anchor(n.spec.from || 'c') : [n.st.x, n.st.y * n.scene.ys], rot = o && n.spec.local ? o.st.rot : 0, a = (n.st.dir + rot) * RAD;
      return [p[0], p[1], p[0] + Math.cos(a) * n.st.len, p[1] + Math.sin(a) * n.st.len];
    },
    box(n) { const g = n.def.geo(n), x = n.st.x, y = n.st.y * n.scene.ys; return [Math.min(g[0], g[2]) - x, -(Math.max(g[1], g[3]) - y), Math.max(g[0], g[2]) - x, -(Math.min(g[1], g[3]) - y)]; },
    labelHost(n) { const g = n.def.geo(n); return { x0: g[2], x1: g[2], y0: g[3], y1: g[3], l: -3, t: -3, r: 3, b: 3 }; },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], g[1], g[2], g[3], 6); },
    reveal: () => 0.6,
    draw(n, pen) { const g = n.def.geo(n), x = n.st.x, y = n.st.y * n.scene.ys; if (n.st.len > 1e-3) pen.arrow(g[0] - x, -(g[1] - y), g[2] - x, -(g[3] - y), { stroke: n.st.color || 'accent', lw: 2.6, head: 12 }); }
  });

  /* 輔助演員：拋體軌跡、碰撞火花 */
  A('trail', {
    subject: 'physics', internal: true, soft: true, z: -1, noFit: false,
    doc: '（內部用）運動軌跡',
    init(n) { n.sh = G.poly(n.spec.pts.map(p => [p[0], -p[1]])); },
    box: n => n.sh.box,
    draw(n, pen) { const ctx = pen.ctx, sh = n.sh, p = n.st.p; ctx.save(); ctx.strokeStyle = pen.col(n.st.color || 'grey'); ctx.lineWidth = pen.px(1.6); ctx.setLineDash([pen.px(6), pen.px(6)]); ctx.beginPath(); const pts = n.spec.pts, N = Math.max(1, Math.round((pts.length - 1) * p)); for (let i = 0; i <= N; i++) i ? ctx.lineTo(pts[i][0], -pts[i][1]) : ctx.moveTo(pts[i][0], -pts[i][1]); ctx.stroke(); ctx.restore(); }
  });
  A('spark', {
    subject: 'physics', internal: true, soft: true, z: 5, how: 'fade',
    doc: '（內部用）碰撞火花',
    state: n => ({ k: 0 }),
    init(n) { n.pad = [26, 26, 26, 26]; },
    box: () => [0, 0, 0, 0],
    obstacles: () => [],
    draw(n, pen) {
      const k = n.st.k, ctx = pen.ctx; if (k <= 0 || k >= 1) return;
      const r0 = pen.px(6 + 10 * k), r1 = pen.px(10 + 22 * k), N = pen.Q.fx ? 8 : 5;
      ctx.save(); ctx.globalAlpha *= 1 - k; ctx.strokeStyle = pen.col('accent'); ctx.lineWidth = pen.px(2.2); ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + 0.3; ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); }
      ctx.stroke(); ctx.restore();
    }
  });

  /* ================= 物理動作 ================= */
  const massOf = n => +n.spec.mass || 1;
  /* 等速／等加速：x(t) 用真正的運動方程式，不是緩動曲線 */
  function motion1D(C, n, v0, a, dur, delay) {
    const x0 = n.logic.x, o = { delay: delay || 0 };
    C.fn(n, 'x', dur, (u, t) => x0 + v0 * t + 0.5 * a * t * t, o);
    C.fn(n, 'vx', dur, (u, t) => v0 + a * t, o);
    C.fn(n, 'mv', dur, u => (u < 1 ? Math.min(1, u * 8, (1 - u) * 8 + 0.3) : 0), Object.assign({ end: 0 }, o));
    return x0 + v0 * dur + 0.5 * a * dur * dur;
  }
  V('drive', { subject: 'physics', doc: '等速直線運動', args: { drive: 'id', v: '速度 m/s（負的往左）', dur: '秒', to: '或是給終點 x（自動算時間）' },
    compile(a, C) { const n = C.node(a.drive); if (!n) return; const v = a.v == null ? 2 : +a.v; let dur = a.dur == null ? 2 : +a.dur; if (a.to != null && v) dur = Math.abs((+a.to - n.logic.x) / v); if (a.to != null && v && Math.sign(+a.to - n.logic.x) !== Math.sign(v)) C.warn('drive：「' + n.id + '」的速度方向到不了 to'); motion1D(C, n, v, 0, dur); } });
  V('accelerate', { subject: 'physics', doc: '等加速度直線運動（x = x₀ + v₀t + ½at²）', args: { accelerate: 'id', a: '加速度 m/s²', v0: '初速（預設延續目前速度）', dur: '秒' },
    compile(a, C) { const n = C.node(a.accelerate); if (!n) return; motion1D(C, n, a.v0 != null ? +a.v0 : (n.logic.vx || 0), +a.a || 0, a.dur == null ? 2 : +a.dur); } });
  V('launch', { subject: 'physics', doc: '拋體運動（真的拋物線，落到 ground 高度為止，並畫出虛線軌跡）', args: { launch: 'id', v: '[vx, vy] 或用 speed＋angle', speed: '初速大小', angle: '仰角（度）', g: '重力加速度（預設 9.8）', ground: '落地高度（預設：球的半徑或 0）', trail: 'false 不畫軌跡' },
    compile(a, C) {
      const n = C.node(a.launch); if (!n) return;
      const v = a.v ? [+a.v[0], +a.v[1]] : [(+a.speed || 5) * Math.cos((+a.angle || 0) * RAD), (+a.speed || 5) * Math.sin((+a.angle || 0) * RAD)], g = a.g == null ? 9.8 : +a.g;
      const x0 = n.logic.x, y0 = n.logic.y, yg = a.ground != null ? +a.ground : (n.type === 'ball' ? n.r : 0), disc = v[1] * v[1] + 2 * g * (y0 - yg);
      const T = a.dur != null ? +a.dur : g > 0 && disc >= 0 ? (v[1] + Math.sqrt(disc)) / g : 2;
      if (T <= 0.01) { C.warn('launch：「' + n.id + '」已經在地面上，請給向上的速度'); return; }
      C.fn(n, 'x', T, (u, t) => x0 + v[0] * t); C.fn(n, 'y', T, (u, t) => y0 + v[1] * t - 0.5 * g * t * t);
      C.fn(n, 'vx', T, () => v[0]); C.fn(n, 'vy', T, (u, t) => v[1] - g * t);
      if (a.trail !== false) { const pts = []; for (let i = 0; i <= 40; i++) { const t = T * i / 40; pts.push([x0 + v[0] * t, y0 + v[1] * t - 0.5 * g * t * t]); } const tr = C.add({ type: 'trail', pts, color: n.spec.color }); if (tr) C.tween(tr, 'p', 1, T, { from: 0, ease: 'linear' }); }
    } });
  V('collide', { subject: 'physics', doc: '一維碰撞：兩個東西以各自的速度接近，引擎算出剛好碰到的時刻與碰後速度（動量守恆），並加上火花與震動', args: { collide: '[左邊的id, 右邊的id]', v: '[v₁, v₂] 碰前速度 m/s', e: '恢復係數：1 完全彈性、0 完全非彈性（黏在一起）、0~1 之間', after: '碰後再演幾秒（預設 1.5）', m: '[m₁, m₂]（預設用演員的 mass）' },
    compile(a, C) {
      const ids = U.arr(a.collide), A1 = C.node(ids[0]), B1 = C.node(ids[1]); if (!A1 || !B1) return;
      let L = A1, R = B1, v = a.v ? [+a.v[0], +a.v[1]] : [2, 0];
      if (L.logic.x > R.logic.x) { L = B1; R = A1; v = [v[1], v[0]]; }
      const m = a.m ? (L === A1 ? [+a.m[0], +a.m[1]] : [+a.m[1], +a.m[0]]) : [massOf(L), massOf(R)], e = a.e == null ? 1 : U.clamp(+a.e, 0, 1);
      const bl = L.box(), br = R.box(), gap = (R.logic.x + br[0] * R.logic.s) - (L.logic.x + bl[2] * L.logic.s), rel = v[0] - v[1];
      if (rel <= 1e-6) { C.warn('collide：「' + L.id + '」追不上「' + R.id + '」（左邊的速度要比右邊大）'); return; }
      const tc = Math.max(0.05, gap / rel), after = a.after == null ? 1.5 : +a.after;
      if (tc > 6) C.warn('collide：要 ' + tc.toFixed(1) + ' 秒才碰到，請把兩者放近一點或加快速度');
      const p = m[0] * v[0] + m[1] * v[1], M = m[0] + m[1], u1 = (p - m[1] * e * rel) / M, u2 = (p + m[0] * e * rel) / M;
      motion1D(C, L, v[0], 0, tc); motion1D(C, R, v[1], 0, tc);
      const xc = L.logic.x + bl[2] * L.logic.s, yc = L.logic.y + Math.min(-bl[1], -br[1]) * 0.5;
      motion1D(C, L, u1, 0, after, tc); motion1D(C, R, u2, 0, after, tc);
      /* 碰撞瞬間：火花＋短暫震動（非彈性比較悶，震得小） */
      const sp = C.add({ type: 'spark', at: [xc, yc] });
      if (sp) { C.set(sp, 'p', 1, tc); C.tween(sp, 'k', 1, 0.45, { delay: tc, from: 0, ease: 'out' }); C.set(sp, 'p', 0, tc + 0.46); }
      const amp = 0.03 + 0.04 * e;
      [L, R].forEach(n => C.fn(n, 'dy', 0.28, u => Math.sin(u * Math.PI * 5) * amp * (1 - u), { delay: tc, end: 0 }));
      C.end = Math.max(C.end, C.t0 + tc + after);
    } });
  V('oscillate', { subject: 'physics', doc: '簡諧運動：先拉到振幅處，再放手振盪（x = x₀ + A cos ωt）', args: { oscillate: 'id', amp: '振幅（公尺）', period: '週期（秒）', cycles: '幾個週期（預設 3）', damping: '阻尼（0 不衰減）', axis: "'x'（預設）｜'y'" },
    compile(a, C) {
      const n = C.node(a.oscillate); if (!n) return; const A0 = a.amp == null ? 0.8 : +a.amp, T = a.period == null ? 1.6 : +a.period, cyc = a.cycles == null ? 3 : +a.cycles, g = +a.damping || 0, k = a.axis === 'y' ? 'y' : 'x', x0 = n.logic[k], w = 2 * Math.PI / T;
      C.tween(n, k, x0 + A0, 0.7, { ease: 'out' });
      C.fn(n, k, T * cyc, (u, t) => x0 + A0 * Math.exp(-g * t) * Math.cos(w * t), { delay: 0.9 });
      if (k === 'x') C.fn(n, 'vx', T * cyc, (u, t) => -A0 * w * Math.exp(-g * t) * Math.sin(w * t), { delay: 0.9, end: 0 });
    } });
  V('swing', { subject: 'physics', doc: '單擺擺動（θ = θ₀ cos ωt）', args: { swing: '單擺 id', amp: '最大擺角（度）', period: '週期（秒，預設依擺長算 2π√(L/g)）', cycles: '幾個週期（預設 3）' },
    compile(a, C) {
      const n = C.node(a.swing); if (!n || !('angle' in n.base)) return; const A0 = a.amp == null ? 25 : +a.amp, T = a.period != null ? +a.period : 2 * Math.PI * Math.sqrt(n.L / 9.8), cyc = a.cycles == null ? 3 : +a.cycles, w = 2 * Math.PI / T;
      C.tween(n, 'angle', A0, 0.7, { ease: 'out' }); C.fn(n, 'angle', T * cyc, (u, t) => A0 * Math.cos(w * t), { delay: 0.9 });
    } });
  V('slide', { subject: 'physics', doc: '沿斜面滑動（預設等加速往下滑）', args: { slide: 'id', on: '斜面 id', to: '終點（沿斜面距離 s）', dur: '秒', ease: "'in' 加速（預設）｜'linear' 等速" },
    compile(a, C) {
      const n = C.node(a.slide), inc = C.node(a.on || n && n.spec.on); if (!n || !inc) return;
      const s0 = n.logic.s_ != null ? n.logic.s_ : (+n.spec.s || 0), s1 = a.to == null ? 0 : +a.to, dur = a.dur == null ? 1.6 : +a.dur, e = K.easeOf(a.ease || (s1 < s0 ? 'in' : 'out'));
      const pos = u => K.inclinePos(inc.spec, s0 + (s1 - s0) * e(u));
      C.fn(n, 'x', dur, u => pos(u)[0]); C.fn(n, 'y', dur, u => pos(u)[1]); C.set(n, 'rot', pos(0)[2]); n.logic.s_ = s1;
    } });
  V('spin', { subject: 'physics', doc: '原地旋轉。對 skater：給 arms 就邊轉邊收手／張手，轉速依角動量守恆 Iω = 常數 自動變快變慢', args: { spin: 'id', turns: '轉幾圈（負的順時針；skater 不用給）', dur: '秒', arms: 'skater 專用：手要變成多開 0~1', omega: 'skater 專用：這一段開始時的轉速（圈/秒；不給就延續上一段，一開始預設 0.5）' },
    compile(a, C) {
      const n = C.node(a.spin); if (!n) return;
      if (!('arms' in n.base)) { C.tween(n, 'rot', n.logic.rot + 360 * (a.turns == null ? 1 : +a.turns), a.dur == null ? 2 : +a.dur, { ease: a.ease || 'linear' }); return; }
      const dur = a.dur == null ? 3 : +a.dur, a0 = n.logic.arms, a1 = a.arms == null ? a0 : U.clamp(+a.arms, 0, 1), I = x => 1 + 3 * x * x;
      const w0 = a.omega != null ? +a.omega : (n.logic.omega || 0.5), L = I(a0) * w0, e = K.easeOf('inout'), N = 240, tab = [0], ph0 = n.logic.phase || 0;
      const arms = u => a0 + (a1 - a0) * e(u), om = u => L / I(arms(u));
      for (let i = 1; i <= N; i++) tab[i] = tab[i - 1] + (om((i - 0.5) / N)) * dur / N * 360;
      const phase = u => { const x = U.clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)); return ph0 + tab[i] + (tab[i + 1] - tab[i]) * (x - i); };
      C.fn(n, 'arms', dur, arms); C.fn(n, 'omega', dur, om); C.fn(n, 'I', dur, u => I(arms(u))); C.fn(n, 'phase', dur, phase);
    } });
})(Kinema);

/* Kinema — logic：數位邏輯模組
   circuit（邏輯電路：只給「誰接誰」，擺放、走線、訊號傳遞都由引擎算）
   gate（單一邏輯閘符號）、kmap（卡諾圖＋圈組）、waveform（時序圖）、truthtable（由布林式自動產生真值表）
   動作：signal（改輸入，訊號沿著線一級一級傳過去） */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;

  /* ---------- 邏輯閘外形（原點＝左側中央，寬 w 高 h），回傳 {body, extra, out:輸出點 x, pinX(y):輸入腳的 x} ---------- */
  function gateShape(kind, w, h, bub) {
    const k = String(kind || 'and').toLowerCase(), inv = /^(nand|nor|xnor|not)$/.test(k), base = k.replace(/^n(?=and|or)/, '').replace('xnor', 'xor');
    let body, extra = null, bodyW = w, pinX = () => 0;
    if (base === 'and') body = G.d(`M0 ${-h / 2} L${w - h / 2} ${-h / 2} A${h / 2} ${h / 2} 0 0 1 ${w - h / 2} ${h / 2} L0 ${h / 2} Z`);
    else if (base === 'or' || base === 'xor') {
      const x0 = base === 'xor' ? w * 0.14 : 0;
      body = G.d(`M${x0} ${-h / 2} Q${w * 0.55} ${-h / 2} ${w} 0 Q${w * 0.55} ${h / 2} ${x0} ${h / 2} Q${x0 + w * 0.24} 0 ${x0} ${-h / 2} Z`);
      if (base === 'xor') extra = G.d(`M0 ${-h / 2} Q${w * 0.24} 0 0 ${h / 2}`);
      pinX = y => { const t = (y + h / 2) / h; return (base === 'xor' ? 0 : 0) + 0.48 * w * t * (1 - t); };
    } else { bodyW = w * 0.8; body = G.d(`M0 ${-h / 2} L${bodyW} 0 L0 ${h / 2} Z`); }   /* not / buf */
    return { body, extra, bubble: inv ? G.circle(bodyW + bub, 0, bub) : null, out: bodyW + (inv ? bub * 2 : 0), pinX };
  }
  const evalGate = (kind, ins) => {
    const k = String(kind || 'and').toLowerCase(), n = ins.length, ones = ins.reduce((a, b) => a + (b ? 1 : 0), 0);
    switch (k) { case 'and': return +(ones === n); case 'nand': return +(ones !== n); case 'or': return +(ones > 0); case 'nor': return +(ones === 0); case 'xor': return ones % 2; case 'xnor': return +(ones % 2 === 0); case 'not': return +!ins[0]; default: return +!!ins[0]; }
  };

  /* ---------- circuit ---------- */
  A('circuit', {
    subject: 'logic', space: 'flow',
    doc: '邏輯電路。只要寫每個閘的種類和輸入來源，引擎自動分層擺放、直角走線（線不會穿過閘）。用 signal 動作改輸入值，訊號會一級一級傳到輸出',
    props: { inputs: "輸入名稱陣列，例如 ['A','B','C']", gates: "[{id:'g1', kind:'and|or|not|nand|nor|xor|xnor', in:['A','B']}]（in 可以是輸入名稱或其他閘的 id）", outputs: "{F:'g2'}（輸出名稱：來源）", values: '起始輸入值 {A:0,B:1}' },
    state(n) { const s = n.spec, st = { wave: 1 }; (s.inputs || []).forEach(k => { const v = s.values && s.values[k] ? 1 : 0; st['in_' + k] = v; st['pin_' + k] = v; }); return st; },
    discrete: [],
    init(n, R) {
      const s = n.spec, S = R.S, ins = s.inputs || [], gates = (s.gates || []).map(g => Object.assign({}, g, { in: U.arr(g.in) })), outs = s.outputs ? (Array.isArray(s.outputs) ? s.outputs.reduce((o, k) => (o[k] = k, o), {}) : s.outputs) : {};
      const byId = {}; gates.forEach(g => { byId[g.id] = g; });
      const lvl = {}; ins.forEach(k => { lvl[k] = 0; });
      const level = (id, seen) => { if (lvl[id] != null) return lvl[id]; const g = byId[id]; if (!g || (seen && seen.has(id))) return 0; seen = seen || new Set(); seen.add(id); return (lvl[id] = 1 + Math.max(0, ...g.in.map(x => level(x, seen)))); };
      gates.forEach(g => level(g.id)); const maxL = Math.max(0, ...gates.map(g => lvl[g.id]));
      const gw = S * 2.5, bub = S * 0.2, colW = S * 5.4, x0 = S * 2.2, rowH = S * 2.9;
      const pos = {}; ins.forEach((k, i) => { pos[k] = { x: x0, y: i * rowH, out: x0, lvl: 0 }; });
      const cols = []; for (let L = 1; L <= maxL; L++) cols.push(gates.filter(g => lvl[g.id] === L));
      cols.forEach((col, ci) => {
        col.forEach(g => { g.h = S * Math.max(1.7, 0.75 * g.in.length + 0.5) * (/^(not|buf)$/i.test(g.kind) ? 0.8 : 1); g.w = /^(not|buf)$/i.test(g.kind) ? gw * 0.72 : gw; g.want = g.in.reduce((a, x) => a + (pos[x] ? pos[x].y : 0), 0) / Math.max(1, g.in.length); });
        col.sort((a, b) => a.want - b.want); let y = -1e9;
        col.forEach(g => { g.y = Math.max(g.want, y + g.h / 2); y = g.y + g.h / 2 + S * 1.1; g.x = x0 + S * 1.6 + ci * colW + S * 1.4; g.sh = gateShape(g.kind, g.w, g.h, bub); pos[g.id] = { x: g.x, y: g.y, out: g.x + g.sh.out, lvl: lvl[g.id], g }; });
      });
      /* 走線：來源 →（來源右邊的通道）→ 水平走道 →（目標左邊的通道）→ 輸入腳。水平走道會避開中間那幾層的閘 */
      const wires = [], chan = {}, track = {};
      const lane = (key) => { chan[key] = (chan[key] || 0) + 1; return (chan[key] - 1) * S * 0.42; };
      const srcLane = {};
      const blocked = (y, L0, L1) => gates.some(g => lvl[g.id] > L0 && lvl[g.id] < L1 && Math.abs(y - g.y) < g.h / 2 + S * 0.35);
      const route = (src, tx, ty, tl) => {
        const p = pos[src]; if (!p) return null; const sl = p.lvl;
        if (srcLane[src] == null) srcLane[src] = lane('c' + sl);
        const cx1 = (sl === 0 ? x0 + S * 0.9 : p.out + S * 0.7) + srcLane[src];
        if (tl - sl <= 1) return [[p.out, p.y], [cx1, p.y], [cx1, ty], [tx, ty]];
        const cx2 = tx - S * 0.7 - lane('t' + tl);
        let cands = [ty, p.y]; const ys = gates.map(g => g.y).concat(ins.map((k, i) => i * rowH)); const lo = Math.min(...ys) - rowH, hi = Math.max(...ys) + rowH; for (let y = lo; y <= hi; y += S * 0.7) cands.push(y);
        cands = cands.filter(y => !blocked(y, sl, tl)).sort((a, b) => (Math.abs(a - p.y) + Math.abs(a - ty)) - (Math.abs(b - p.y) + Math.abs(b - ty)));
        let yh = cands.length ? cands[0] : ty; const key = Math.round(yh / (S * 0.3)); if (yh !== p.y) { track[key] = (track[key] || 0) + 1; yh += (track[key] - 1) * S * 0.4; }
        return [[p.out, p.y], [cx1, p.y], [cx1, yh], [cx2, yh], [cx2, ty], [tx, ty]];
      };
      gates.forEach(g => g.in.forEach((src, i) => { const py = g.y + (g.in.length === 1 ? 0 : (i - (g.in.length - 1) / 2) * Math.min(S * 0.75, (g.h - S * 0.5) / Math.max(1, g.in.length - 1))), pts = route(src, g.x + g.sh.pinX(py - g.y), py, lvl[g.id]); if (pts) wires.push({ src, pts, to: g.id }); else n.scene.warn('circuit「' + n.id + '」：閘 ' + g.id + ' 的輸入「' + src + '」不存在'); }));
      /* 輸出：拉到最右邊同一條直線上；彼此至少隔一行，線同樣會避開閘 */
      const lastX = Math.max(x0 + S * 3, ...gates.map(g => g.x + g.sh.out)), outX = lastX + S * 2.6, outList = [];
      const want = Object.keys(outs).map(name => ({ name, src: outs[name], p: pos[outs[name]] })).filter(o => { if (!o.p) n.scene.warn('circuit「' + n.id + '」：輸出 ' + o.name + ' 的來源「' + o.src + '」不存在'); return !!o.p; }).sort((a, b) => a.p.y - b.p.y);
      let oy = -1e9; want.forEach(o => {
        let y = Math.max(o.p.y, oy + S * 1.7); while (blocked(y, o.p.lvl, maxL + 1)) y += S * 0.5;
        oy = y; const pts = o.p.lvl >= maxL && y === o.p.y ? [[o.p.out, o.p.y], [outX, y]] : route(o.src, outX, y, maxL + 2);
        wires.push({ src: o.src, pts, out: o.name }); outList.push({ name: o.name, src: o.src, y, tb: R.text('$' + o.name + '$', { size: S }) });
      });
      wires.forEach(w => { const pts = w.pts.filter((p, i) => !i || Math.hypot(p[0] - w.pts[i - 1][0], p[1] - w.pts[i - 1][1]) > 0.01); w.sh = G.poly(pts); w.pts = pts; });
      /* 分岔點 */
      const dots = []; const bySrc = {}; wires.forEach(w => { (bySrc[w.src] = bySrc[w.src] || []).push(w); });
      Object.keys(bySrc).forEach(src => { const ws = bySrc[src]; if (ws.length < 2) return; const p = ws[0].pts[1]; if (p) dots.push({ src, x: p[0], y: pos[src].y }); });
      const allY = [].concat(...wires.map(w => w.pts.map(p => p[1])), gates.map(g => g.y - g.h / 2), gates.map(g => g.y + g.h / 2), ins.map((k, i) => i * rowH));
      const top = Math.min(...allY, 0) - S * 0.9, bot = Math.max(...allY, 0) + S * 0.9, vw = S * 1.3;
      n.c = { ins, gates, outs, outList, wires, dots, pos, lvl, maxL, x0, outX, top, S, byId, inTb: ins.map(k => R.text('$' + k + '$', { size: S })), d0: R.text('0', { size: S * 0.78 }), d1: R.text('1', { size: S * 0.78, weight: 700 }) };
      n.bx = [0, 0, outX + S * 0.5 + Math.max(0, ...outList.map(o => o.tb.w)) + vw, bot - top];
    },
    box: n => n.bx,
    reveal: n => 1.4 + 0.3 * n.c.maxL,
    /* 目前（或前一組）輸入下，每條線的值 */
    values(n, prev) { const c = n.c, val = {}; c.ins.forEach(k => { val[k] = n.st[(prev ? 'pin_' : 'in_') + k] ? 1 : 0; }); const ev = id => { if (val[id] != null) return val[id]; const g = c.byId[id]; if (!g) return 0; val[id] = 0; return (val[id] = evalGate(g.kind, g.in.map(ev))); }; c.gates.forEach(g => ev(g.id)); return val; },
    derive(n) { if (!n.c) return; const v = n.def.values(n); Object.keys(n.c.outs).forEach(k => { n.st['out_' + k] = v[n.c.outs[k]] || 0; }); },
    draw(n, pen) {
      const c = n.c, S = c.S, ctx = pen.ctx, now = n.def.values(n), old = n.def.values(n, true), wave = n.st.wave, span = c.maxL + 1.6;
      const col = v => (v ? 'accent' : 'grey');
      /* 第 L 層的來源在 wave 進行到哪裡時切換 */
      const front = L => U.clamp(wave * span - L, 0, 1), cur = id => (front(c.lvl[id] || 0) > 0.5 ? now[id] : old[id]);
      ctx.save(); ctx.translate(0, -c.top);
      const N = c.maxL + 2, wn = (L, a, b) => [U.lerp(0.02, 0.75, L / N) + a * 0.2, Math.min(1, U.lerp(0.02, 0.75, L / N) + b * 0.25)];
      c.wires.forEach(w => {
        const L = c.lvl[w.src] || 0, f = front(L), [a, b] = wn(L, 0.4, 1);
        if (now[w.src] === old[w.src] || f <= 0 || f >= 1) pen.part(w.sh, { stroke: col(f >= 1 || now[w.src] === old[w.src] ? now[w.src] : old[w.src]), lw: 2, glow: !!now[w.src] && f >= 1 }, a, b);
        else { /* 訊號正在這條線上跑：舊顏色打底，新顏色從來源端蓋過去 */
          pen.part(w.sh, { stroke: col(old[w.src]), lw: 2, glow: false }, a, b);
          ctx.save(); ctx.strokeStyle = pen.col(col(now[w.src])); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([w.sh.len * f, w.sh.len + 1]); ctx.stroke(w.sh.p2d); ctx.restore();
        }
      });
      c.dots.forEach(d => pen.part(G.circle(d.x, d.y, S * 0.14), { fill: col(cur(d.src)) }, 0.5, 1));
      c.ins.forEach((k, i) => { const y = c.pos[k].y, v = cur(k); pen.text(c.inTb[i], S * 0.1, y, { ax: 0, ay: 0.5, color: 'ink' }, 0, 0.4); pen.text(v ? c.d1 : c.d0, c.x0 - S * 0.35, y, { ax: 1, ay: 0.5, color: col(v) }, 0.1, 0.5); });
      c.gates.forEach(g => {
        const L = c.lvl[g.id], [a, b] = wn(L, 0, 1), v = cur(g.id), st = { stroke: v ? 'accent' : 'ink', fill: v ? 'accent' : 'ink', fa: v ? 0.16 : 0.05 };
        ctx.save(); ctx.translate(g.x, g.y); pen.part(g.sh.body, st, a, b); if (g.sh.extra) pen.part(g.sh.extra, { stroke: st.stroke }, a, b); if (g.sh.bubble) pen.part(g.sh.bubble, { stroke: st.stroke, fill: 'ink', fa: 0.05 }, a, b); ctx.restore();
      });
      c.outList.forEach(o => { const v = cur(o.src); pen.text(o.tb, c.outX + S * 0.4, o.y, { ax: 0, ay: 0.5, color: 'ink' }, 0.7, 1); pen.text(v ? c.d1 : c.d0, c.outX + S * 0.4 + o.tb.w + S * 0.45, o.y, { ax: 0, ay: 0.5, color: col(v) }, 0.75, 1); });
      ctx.restore();
    }
  });
  V('signal', { subject: 'logic', doc: '改 circuit 的輸入值；引擎算出每個閘的新輸出，訊號沿著線一級一級傳過去', args: { signal: 'circuit 的 id', set: '{A:1, B:0}（沒寫的輸入不變）', dur: '整段傳遞秒數（預設依層數）' },
    compile(a, C) {
      const n = C.node(a.signal); if (!n || n.type !== 'circuit') return; const ins = n.spec.inputs || [], set = a.set || {};
      Object.keys(set).forEach(k => { if (!ins.includes(k)) C.warn('signal：circuit「' + n.id + '」沒有輸入 ' + k); });
      ins.forEach(k => { C.set(n, 'pin_' + k, n.logic['in_' + k]); if (k in set) C.set(n, 'in_' + k, set[k] ? 1 : 0, 0.001); });
      C.tween(n, 'wave', 1, a.dur != null ? +a.dur : 0.7 + 0.55 * ((n.c && n.c.maxL) || 2), { from: 0, ease: 'linear', delay: 0.002 });
    } });

  /* ---------- gate：單獨一個閘的符號 ---------- */
  A('gate', {
    subject: 'logic', space: 'flow',
    doc: '單一邏輯閘符號（介紹符號用）。名稱寫在下方',
    props: { kind: 'and｜or｜not｜nand｜nor｜xor｜xnor｜buf', name: '下方文字（預設是種類的大寫）', inputs: '輸入腳數（預設 2）' },
    init(n, R) { const S = R.S, k = n.spec.kind || 'and', one = /^(not|buf)$/i.test(k); n.ni = one ? 1 : Math.max(2, +n.spec.inputs || 2); n.gh = S * (one ? 1.5 : Math.max(1.9, 0.75 * n.ni + 0.5)); n.gw = S * (one ? 1.9 : 2.7); n.sh = gateShape(k, n.gw, n.gh, S * 0.2); n.tb = R.text(n.spec.name != null ? String(n.spec.name) : k.toUpperCase(), { size: S * 0.82 }); n.S = S; n.W = Math.max(S * 1.2 + n.sh.out + S * 1.2, n.tb.w); },
    box: n => [0, 0, n.W, n.gh + n.S * 0.5 + n.tb.h],
    draw(n, pen) {
      const S = n.S, ctx = pen.ctx, c = n.st.color || 'blue', gx = (n.W - (n.sh.out + S * 2.4)) / 2 + S * 1.2;
      ctx.save(); ctx.translate(gx, n.gh / 2);
      for (let i = 0; i < n.ni; i++) { const y = n.ni === 1 ? 0 : (i - (n.ni - 1) / 2) * Math.min(S * 0.75, (n.gh - S * 0.5) / (n.ni - 1)); pen.line(-S * 1.2, y, n.sh.pinX(y), y, { stroke: 'ink', lw: 2 }, 0, 0.4); }
      pen.line(n.sh.out, 0, n.sh.out + S * 1.2, 0, { stroke: 'ink', lw: 2 }, 0.5, 0.9);
      pen.part(n.sh.body, { stroke: c, fill: c, fa: 0.14 }, 0.15, 0.85); if (n.sh.extra) pen.part(n.sh.extra, { stroke: c }, 0.3, 0.9); if (n.sh.bubble) pen.part(n.sh.bubble, { stroke: c, fill: 'ink', fa: 0.05 }, 0.5, 1);
      ctx.restore(); pen.text(n.tb, n.W / 2, n.gh + S * 0.5, { ax: 0.5, ay: 0, color: 'grey' }, 0.6, 1);
    }
  });

  /* ---------- kmap ---------- */
  const GRAY = [[0], [0, 1], [0, 1, 3, 2]];
  A('kmap', {
    subject: 'logic', space: 'flow',
    doc: '卡諾圖（2～4 變數，格雷碼順序）。groups 是要圈的組；{set:id, g:2} 依序圈出前 2 組（會處理跨邊界的圈）',
    props: { vars: "變數名稱，例如 ['A','B','C','D']（前一半是列）", ones: '值為 1 的最小項編號', dc: "don't care 的編號（顯示 X）", groups: '[{cells:[最小項編號…], color:色名}]', g: '一開始圈幾組（預設 0）' },
    state: n => ({ g: +n.spec.g || 0 }),
    init(n, R) {
      const s = n.spec, S = R.S, vars = s.vars || ['A', 'B', 'C', 'D'], nv = U.clamp(vars.length, 2, 4), nr = nv === 4 ? 2 : 1, ncv = nv - nr, rows = GRAY[nr], cols = GRAY[ncv], cs = S * 2.3;
      const bits = (v, w) => v.toString(2).padStart(w, '0');
      n.k = { S, cs, nr, ncv, rows, cols, x0: S * 2.6, y0: S * 2.4,
        corner: [R.text('$' + vars.slice(0, nr).join('') + '$', { size: S * 0.8 }), R.text('$' + vars.slice(nr, nv).join('') + '$', { size: S * 0.8 })],
        rl: rows.map(v => R.text(bits(v, nr), { size: S * 0.8 })), cl: cols.map(v => R.text(bits(v, ncv), { size: S * 0.8 })),
        cell: (r, c) => (rows[r] << ncv) | cols[c], one: R.text('1', { size: S * 1.05, weight: 700 }), zero: R.text('0', { size: S * 1.05 }), x: R.text('X', { size: S * 1.05 }),
        idx: Array.from({ length: 1 << nv }, (_, i) => R.text(String(i), { size: S * 0.4 })) };
      n.bx = [0, 0, n.k.x0 + cols.length * cs + S * 0.5, n.k.y0 + rows.length * cs + S * 0.5];
    },
    box: n => n.bx,
    reveal: () => 1.5,
    draw(n, pen) {
      const k = n.k, s = n.spec, S = k.S, cs = k.cs, R = k.rows.length, Cn = k.cols.length, ones = new Set(s.ones || []), dc = new Set(s.dc || []), ctx = pen.ctx;
      const X = c => k.x0 + c * cs, Y = r => k.y0 + r * cs;
      pen.part(G.rect(X(0), Y(0), Cn * cs, R * cs, 2), { stroke: 'ink' }, 0, 0.5);
      for (let c = 1; c < Cn; c++) pen.line(X(c), Y(0), X(c), Y(R), { stroke: 'grey', lw: 1, glow: false }, 0.15, 0.5);
      for (let r = 1; r < R; r++) pen.line(X(0), Y(r), X(Cn), Y(r), { stroke: 'grey', lw: 1, glow: false }, 0.15, 0.5);
      pen.line(X(0) - S * 1.5, Y(0) - S * 1.3, X(0), Y(0), { stroke: 'grey', lw: 1, glow: false }, 0.1, 0.4);
      pen.text(k.corner[0], X(0) - S * 1.25, Y(0) - S * 0.3, { ax: 0.5, ay: 0.5, color: 'blue' }, 0.2, 0.6); pen.text(k.corner[1], X(0) - S * 0.35, Y(0) - S * 1.05, { ax: 0.5, ay: 0.5, color: 'green' }, 0.2, 0.6);
      k.rl.forEach((t, r) => pen.text(t, X(0) - S * 0.4, Y(r) + cs / 2, { ax: 1, ay: 0.5, color: 'blue' }, 0.25, 0.65));
      k.cl.forEach((t, c) => pen.text(t, X(c) + cs / 2, Y(0) - S * 0.3, { ax: 0.5, ay: 1, color: 'green' }, 0.25, 0.65));
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) { const m = k.cell(r, c), a = 0.35 + (r * Cn + c) / (R * Cn) * 0.4; pen.text(k.idx[m], X(c) + S * 0.1, Y(r) + S * 0.05, { ax: 0, ay: 0, color: 'grey' }, a, a + 0.2); pen.text(dc.has(m) ? k.x : ones.has(m) ? k.one : k.zero, X(c) + cs / 2, Y(r) + cs / 2 + S * 0.08, { color: dc.has(m) ? 'grey' : ones.has(m) ? 'ink' : 'grey' }, a, a + 0.25); }
      if (n.st.p < 1) return;
      /* 圈組：列與欄各自拆成連續區段；跨邊界的組畫成兩個開口朝外的半圈（用裁切做出開口） */
      const runs = (set, N) => { const has = i => set.has(i); if (set.size === N) return [[0, N - 1, false, false]]; const out = []; for (let i = 0; i < N; i++) if (has(i) && !has(i - 1)) { let j = i; while (has(j + 1)) j++; out.push([i, j, false, false]); } if (out.length === 2 && out[0][0] === 0 && out[1][1] === N - 1) { out[0][2] = true; out[1][3] = true; } return out; };
      (s.groups || []).forEach((g, gi) => {
        const f = U.clamp(n.st.g - gi, 0, 1); if (f <= 0) return;
        const rs = new Set(), cc = new Set(); for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) if ((g.cells || []).includes(k.cell(r, c))) { rs.add(r); cc.add(c); }
        const col = g.color || K.palette[gi % K.palette.length], pad = S * (0.5 + 0.09 * (gi % 3));
        ctx.save(); ctx.beginPath(); ctx.rect(X(0) - 1, Y(0) - 1, Cn * cs + 2, R * cs + 2); ctx.clip();
        runs(rs, R).forEach(rr => runs(cc, Cn).forEach(cr => {
          const x = X(cr[0]) + pad - (cr[2] ? cs : 0), y = Y(rr[0]) + pad - (rr[2] ? cs : 0), w = (cr[1] - cr[0] + 1) * cs - 2 * pad + (cr[2] || cr[3] ? cs : 0), h = (rr[1] - rr[0] + 1) * cs - 2 * pad + (rr[2] || rr[3] ? cs : 0);
          const sh = G.rect(x, y, w, h, Math.min(cs * 0.42, w / 2, h / 2)), keep = pen.p; pen.p = f; pen.part(sh, { stroke: col, fill: col, fa: 0.13, lw: 2.6 }); pen.p = keep;
        }));
        ctx.restore();
      });
    }
  });

  /* ---------- waveform：時序圖 ---------- */
  A('waveform', {
    subject: 'logic', space: 'flow',
    doc: "時序圖。每個訊號用一串 0/1 表示（'x' 表示未知）；書寫時由左往右掃出來。{set:id, cursor:3} 移動時間游標",
    props: { signals: "[{name:'CLK', wave:'01010101'}, {name:'Q', wave:'00110011'}]", cursor: '游標位置（第幾格，-1 不顯示）' },
    state: n => ({ cursor: n.spec.cursor == null ? -1 : +n.spec.cursor }),
    init(n, R) {
      const S = R.S, sig = (n.spec.signals || []).map(s => ({ name: s.name, wave: String(s.wave || ''), tb: R.text('$' + String(s.name).replace(/\$/g, '') + '$', { size: S * 0.9 }) })), len = Math.max(1, ...sig.map(s => s.wave.length));
      const nameW = Math.max(S, ...sig.map(s => s.tb.w)) + S * 0.8, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, slot = U.clamp((maxW - nameW) / len, S * 0.5, S * 1.7), rowH = S * 2.3, amp = S * 1.05;
      sig.forEach((s, i) => { const y0 = i * rowH + S * 0.5, pts = []; let prev = null; for (let t = 0; t < s.wave.length; t++) { const ch = s.wave[t], y = y0 + (ch === '1' ? 0 : ch === '0' ? amp : amp / 2), x = nameW + t * slot; if (prev != null && prev !== y) pts.push([x, prev]); pts.push([x, y], [x + slot, y]); prev = y; } s.sh = pts.length ? G.poly(pts) : null; s.y0 = y0; });
      n.w = { S, sig, len, nameW, slot, rowH, amp }; n.bx = [0, 0, nameW + len * slot, sig.length * rowH];
    },
    box: n => n.bx,
    reveal: n => 1 + 0.12 * n.w.len,
    draw(n, pen) {
      const w = n.w, S = w.S, ctx = pen.ctx, p = n.st.p, H = n.bx[3];
      for (let t = 0; t <= w.len; t++) pen.line(w.nameW + t * w.slot, 0, w.nameW + t * w.slot, H, { stroke: 'grey', lw: 0.7, dash: [3, 5] }, 0, 0.3);
      w.sig.forEach((s, i) => pen.text(s.tb, 0, s.y0 + w.amp / 2, { ax: 0, ay: 0.5, color: K.palette[i % K.palette.length] }, 0, 0.3));
      /* 由左往右掃：用裁切，不用逐段計算 */
      const f = U.win(p, 0.2, 1); ctx.save(); ctx.beginPath(); ctx.rect(w.nameW - 2, -2, (w.len * w.slot + 4) * f, H + 4); ctx.clip();
      const keep = pen.p; pen.p = 1; w.sig.forEach((s, i) => { if (s.sh) pen.part(s.sh, { stroke: K.palette[i % K.palette.length], lw: 2.4 }); }); pen.p = keep; ctx.restore();
      if (n.st.cursor >= 0 && p >= 1) { const x = w.nameW + U.clamp(n.st.cursor, 0, w.len) * w.slot; pen.line(x, -S * 0.1, x, H, { stroke: 'accent', lw: 2 }); }
    }
  });

  /* ---------- truthtable：由布林式自動算 ---------- */
  function boolFn(src, vars) {
    const s = String(src).replace(/\s+/g, '').replace(/·|\*|∧/g, '&').replace(/∨/g, '|').replace(/⊕/g, '^').replace(/¬|~/g, '!'); let i = 0;
    const names = vars.slice().sort((a, b) => b.length - a.length);
    const or = () => { let a = xor(); while (s[i] === '|' || s[i] === '+') { i++; const b = xor(), a0 = a; a = e => a0(e) | b(e); } return a; };
    const xor = () => { let a = and(); while (s[i] === '^') { i++; const b = and(), a0 = a; a = e => a0(e) ^ b(e); } return a; };
    const and = () => { let a = not(); for (;;) { if (s[i] === '&') { i++; const b = not(), a0 = a; a = e => a0(e) & b(e); } else if (i < s.length && (s[i] === '(' || s[i] === '!' || names.some(v => s.startsWith(v, i)))) { const b = not(), a0 = a; a = e => a0(e) & b(e); } else return a; } };
    const not = () => { if (s[i] === '!') { i++; const a = not(); return e => +!a(e); } let a = atom(); while (s[i] === "'") { i++; const a0 = a; a = e => +!a0(e); } return a; };
    const atom = () => { if (s[i] === '(') { i++; const a = or(); if (s[i] === ')') i++; return a; } if (s[i] === '0' || s[i] === '1') { const v = +s[i++]; return () => v; } const v = names.find(x => s.startsWith(x, i)); if (!v) throw new Error('看不懂的布林式：' + src); i += v.length; return e => e[v]; };
    const f = or(); if (i < s.length) throw new Error('看不懂的布林式：' + src); return f;
  }
  K.boolFn = boolFn;
  const table = K.actors.table;
  A('truthtable', Object.assign({}, table, {
    subject: 'logic',
    doc: "真值表：給變數和布林式，引擎自動算出每一列。布林式寫法：A&B 或 AB（AND）、A|B 或 A+B（OR）、!A 或 A'（NOT）、A^B（XOR）。{set:id, hl:列號} 標出某一列",
    props: { vars: "['A','B','C']", outputs: "{F:\"A&B | !C\"}（可以多個輸出欄）", hl: '標出的列', shown: '顯示幾列' },
    state: n => ({ hl: n.spec.hl == null ? -1 : +n.spec.hl, hlCol: -1, shown: n.spec.shown == null ? 1 << (n.spec.vars || []).length : +n.spec.shown }),
    init(n, R) {
      const s = n.spec, vars = s.vars || ['A', 'B'], outs = s.outputs || {}, names = Object.keys(outs), fns = names.map(k => { try { return boolFn(outs[k], vars); } catch (e) { n.scene.warn(e.message); return () => 0; } });
      const rows = []; for (let m = 0; m < (1 << vars.length); m++) { const env = {}; vars.forEach((v, i) => { env[v] = (m >> (vars.length - 1 - i)) & 1; }); rows.push(vars.map(v => env[v]).concat(fns.map(f => (f(env) ? '**1**' : '0')))); }
      const keep = n.spec; n.spec = Object.assign({}, s, { head: vars.map(v => '$' + v + '$').concat(names.map(v => '$' + v + '$')), rows }); table.init(n, R); n.spec = keep;
    }
  }));
})(Kinema);

/* Kinema — cs：計算機概論／程式設計模組
   array（陣列：交換、比較、標記、指標）、stack／queue（推入、取出）、tree（樹：走訪）、
   bits（二進位位元：位權、翻轉）、flow（流程／管線／分層圖）
   全部是自動排版的圖表；放不下會自己縮，位移動畫預留了空間，不會撞到別人。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;

  /* ---------- array ---------- */
  A('array', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '陣列。動作：swap（兩格弧線交換）、compare（比較兩格）、mark（標顏色，例如已排序）、write（改值）、pointer（下方的 i／j 指標）',
    props: { values: '[5, 2, 9, 1]', items: '同 values（兩個名字都可以）', index: 'false 不顯示索引', name: '左邊的名稱（例如 arr）' },
    state(n) { if (!n.spec.values && Array.isArray(n.spec.items)) n.spec.values = n.spec.items; const st = {}; (n.spec.values || []).forEach((v, i) => { st['x' + i] = i; st['y' + i] = 0; st['c' + i] = null; st['v' + i] = 0; st['f' + i] = 0; }); return st; },
    init(n, R) {
      const s = n.spec, S = R.S, vals = s.values || [], N = vals.length;
      n.ord = n.ord || vals.map((_, i) => i);                       /* 編譯時記錄：位置 → 元素 */
      n.vers = n.vers || vals.map(v => [v]);                         /* 每個元素出現過的值 */
      const build = sc => { const tbs = n.vers.map(vs => vs.map(v => R.text(String(v), { size: S * sc }))), cs = Math.max(S * 2.1 * sc, ...[].concat(...tbs).map(t => t.w + S * 0.8 * sc)); return { tbs, cs, sc }; };
      let b = build(1); const nameTb = s.name ? R.text(String(s.name), { size: S * 0.9 }) : null, nameW = nameTb ? nameTb.w + S * 0.7 : 0, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      if (nameW + b.cs * N > maxW) b = build(Math.max(0.5, (maxW - nameW) / (b.cs * N) * 0.98));
      const cs = b.cs, lift = n.hasSwap ? cs * 0.62 : 0, ptr = (n.ptrs || []).length ? S * 2.1 * b.sc : 0, idxH = s.index === false ? 0 : S * 1.0 * b.sc;
      n.a = { S: S * b.sc, cs, N, tbs: b.tbs, lift, idxH, ptr, nameTb, nameW, idx: vals.map((_, i) => R.text(String(i), { size: S * 0.62 * b.sc })), ptb: (n.ptrs || []).map(k => R.text('$' + k + '$', { size: S * 0.85 * b.sc })) };
      n.bx = [0, 0, nameW + cs * N, lift + cs + Math.max(lift, idxH + ptr)];
    },
    box: n => n.bx,
    reveal: n => 0.7 + 0.1 * n.a.N,
    draw(n, pen) {
      const a = n.a, st = n.st, cs = a.cs, S = a.S, y0 = a.lift, x0 = a.nameW, N = a.N;
      if (a.nameTb) pen.text(a.nameTb, 0, y0 + cs / 2, { ax: 0, ay: 0.5, color: 'grey' }, 0, 0.4);
      for (let i = 0; i < N; i++) { /* 底格（位置）與索引 */
        const w0 = N > 1 ? i / N * 0.6 : 0;
        pen.part(G.rect(x0 + i * cs, y0, cs, cs, 3), { stroke: 'grey', lw: 1.4, glow: false }, w0, w0 + 0.4);
        if (a.idxH) pen.text(a.idx[i], x0 + i * cs + cs / 2, y0 + cs + S * 0.2, { ax: 0.5, ay: 0, color: 'grey' }, w0 + 0.2, w0 + 0.5);
      }
      const order = Array.from({ length: N }, (_, e) => e).sort((p, q) => Math.abs(st['y' + p]) - Math.abs(st['y' + q]));
      for (const e of order) { /* 元素（會移動的值），正在移動的最後畫 */
        const x = x0 + st['x' + e] * cs, y = y0 - st['y' + e] * cs * 0.6, c = st['c' + e], w0 = N > 1 ? e / N * 0.6 : 0, f = st['f' + e] || 0, pad = cs * 0.09;
        if (c || f > 0.01) pen.part(G.rect(x + pad, y + pad, cs - 2 * pad, cs - 2 * pad, 4), { stroke: c || 'accent', fill: c || 'accent', fa: 0.2 + 0.3 * f, lw: 2 }, w0 + 0.3, w0 + 0.5);
        const tb = a.tbs[e][st['v' + e]] || a.tbs[e][0]; pen.text(tb, x + cs / 2, y + cs / 2, { color: 'ink' }, w0 + 0.2, w0 + 0.6);
      }
      (n.ptrs || []).forEach((k, i) => { /* 指標：小箭頭＋名稱，會滑到新位置 */
        const at = st['p_' + k], al = st['pa_' + k] || 0; if (at == null || al <= 0.01) return;
        const x = x0 + (at + 0.5) * cs, y = y0 + cs + a.idxH + S * 0.15, ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * al;
        const col = K.palette[(i + 1) % K.palette.length], keep = pen.p; pen.p = 1;
        pen.arrow(x, y + S * 0.95, x, y, { stroke: col, lw: 2, head: 8 }); pen.text(a.ptb[i], x, y + S * 1.0, { ax: 0.5, ay: 0, color: col }); pen.p = keep; ctx.globalAlpha = a0;
      });
    }
  });
  const arr = (C, id) => { const n = C.node(id); return n && n.type === 'array' ? n : null; };
  const inRange = (C, n, ...is) => is.every(i => { const ok = Number.isInteger(i) && i >= 0 && i < n.ord.length; if (!ok) C.warn('array「' + n.id + '」沒有第 ' + i + ' 格（0～' + (n.ord.length - 1) + '）'); return ok; });
  V('swap', { subject: 'cs', doc: '交換陣列的兩格（一個從上面繞、一個從下面繞）', args: { swap: 'array id', i: '位置', j: '位置', dur: '秒' },
    compile(a, C) {
      const n = arr(C, a.swap); if (!n || !inRange(C, n, a.i, a.j) || a.i === a.j) return; const dur = a.dur == null ? 0.8 : +a.dur, ea = n.ord[a.i], eb = n.ord[a.j];
      if (!n.hasSwap) { n.hasSwap = true; n.init(n.R); }
      C.tween(n, 'x' + ea, a.j, dur); C.tween(n, 'x' + eb, a.i, dur);
      C.fn(n, 'y' + ea, dur, u => Math.sin(Math.PI * u), { end: 0 }); C.fn(n, 'y' + eb, dur, u => -Math.sin(Math.PI * u), { end: 0 });
      n.ord[a.i] = eb; n.ord[a.j] = ea;
    } });
  V('compare', { subject: 'cs', doc: '比較兩格（暫時亮起來）', args: { compare: 'array id', i: '位置', j: '位置' },
    compile(a, C) { const n = arr(C, a.compare); if (!n || !inRange(C, n, a.i, a.j)) return; [a.i, a.j].forEach(i => C.fn(n, 'f' + n.ord[i], a.dur || 0.7, u => Math.sin(Math.PI * u), { end: 0 })); } });
  V('mark', { subject: 'cs', doc: '把某幾格標上顏色（例如排好的標 green；color:null 取消）', args: { mark: 'array id', i: '位置或位置陣列', color: '色名' },
    compile(a, C) { const n = arr(C, a.mark); if (!n) return; U.arr(a.i).forEach(i => { if (inRange(C, n, i)) { C.set(n, 'c' + n.ord[i], a.color === undefined ? 'green' : a.color); C.fn(n, 'f' + n.ord[i], 0.5, u => Math.sin(Math.PI * u), { end: 0 }); } }); } });
  V('write', { subject: 'cs', doc: '改陣列某一格的值', args: { write: 'array id', i: '位置', value: '新值' },
    compile(a, C) { const n = arr(C, a.write); if (!n || !inRange(C, n, a.i)) return; const e = n.ord[a.i]; n.vers[e].push(a.value); n.init(n.R); C.set(n, 'v' + e, n.vers[e].length - 1, 0.15); C.fn(n, 'f' + e, 0.6, u => Math.sin(Math.PI * u), { end: 0 }); } });
  V('pointer', { subject: 'cs', doc: '陣列下方的指標（i、j、low、high…），第一次出現會淡入，之後滑到新位置；at:null 收起來', args: { pointer: 'array id', name: '指標名稱', at: '指到第幾格' },
    compile(a, C) {
      const n = arr(C, a.pointer); if (!n) return; const k = String(a.name || 'i'); n.ptrs = n.ptrs || [];
      if (!n.ptrs.includes(k)) { n.ptrs.push(k); n.init(n.R); n.logic['pa_' + k] = 0; }
      if (a.at == null) { C.tween(n, 'pa_' + k, 0, 0.3); return; }
      if (!inRange(C, n, a.at)) return;
      if (!n.logic['pa_' + k]) { C.set(n, 'p_' + k, a.at); C.tween(n, 'pa_' + k, 1, 0.35, { from: 0 }); } else C.tween(n, 'p_' + k, a.at, a.dur == null ? 0.5 : +a.dur);
    } });

  /* ---------- stack / queue ---------- */
  function cellsDef(vertical) {
    return {
      subject: 'cs', space: 'flow',
      state: () => ({}),
      init(n, R) {
        const s = n.spec, S = R.S;
        if (!n.el) { n.el = (s.items || []).map(v => ({ v, born: true })); n.live = n.el.map((_, i) => i); n.maxLen = n.el.length; }
        n.el.forEach(e => { e.tb = R.text(String(e.v), { size: S }); });
        const cw = Math.max(S * (vertical ? 3.6 : 2.3), ...n.el.map(e => e.tb.w + S * 1.1)), ch = S * 1.9, cap = Math.max(n.maxLen, +s.cap || 0, 1) + 1;
        n.q = { S, cw, ch, cap, tb: s.name ? R.text(String(s.name), { size: S * 0.85 }) : null, tag: R.text(vertical ? 'top' : 'front', { size: S * 0.7 }), tag2: vertical ? null : R.text('rear', { size: S * 0.7 }) };
        const nameH = n.q.tb ? n.q.tb.h + S * 0.3 : 0;
        n.bx = vertical ? [0, 0, cw + S * 0.6 + S * 2.6, cap * ch + S * 0.3 + nameH] : [0, 0, cap * cw + S * 0.6, ch + S * 1.5 + nameH];
        n.el.forEach((e, i) => { if (e.born) { n.base['s' + i] = i; n.base['a' + i] = 1; if (n.logic['s' + i] == null) { n.logic['s' + i] = i; n.logic['a' + i] = 1; } } });
      },
      box: n => n.bx,
      draw(n, pen) {
        const q = n.q, S = q.S, st = n.st, H = q.cap * q.ch, c = st.color || 'blue';
        if (vertical) {
          pen.part(G.poly([[0, 0], [0, H], [q.cw + S * 0.6, H], [q.cw + S * 0.6, 0]]), { stroke: 'ink' }, 0, 0.5);
          let top = -1;
          n.el.forEach((e, i) => { const a = st['a' + i], sl = st['s' + i]; if (a == null || a <= 0.01) return; const y = H - S * 0.3 - (sl + 1) * q.ch + q.ch * 0.08, ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * U.clamp(a, 0, 1); pen.part(G.rect(S * 0.3, y, q.cw, q.ch * 0.84, 4), { stroke: c, fill: c, fa: 0.16 }, 0.3, 0.9); pen.text(e.tb, S * 0.3 + q.cw / 2, y + q.ch * 0.42, { color: 'ink' }, 0.5, 1); ctx.globalAlpha = a0; if (a > 0.5 && Math.abs(sl - Math.round(sl)) < 0.05) top = Math.max(top, Math.round(sl)); });
          if (top >= 0 && st.p >= 1) { const y = H - S * 0.3 - (top + 0.5) * q.ch, x = q.cw + S * 0.9; pen.arrow(x + S * 1.1, y, x, y, { stroke: 'accent', lw: 2, head: 8 }); pen.text(q.tag, x + S * 1.25, y, { ax: 0, ay: 0.5, color: 'accent' }); }
          if (q.tb) pen.text(q.tb, (q.cw + S * 0.6) / 2, H + S * 0.3, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
        } else {
          const W = q.cap * q.cw + S * 0.6, y0 = S * 1.2;
          pen.line(0, y0, W, y0, { stroke: 'ink' }, 0, 0.4); pen.line(0, y0 + q.ch, W, y0 + q.ch, { stroke: 'ink' }, 0.1, 0.5);
          n.el.forEach((e, i) => { const a = st['a' + i], sl = st['s' + i]; if (a == null || a <= 0.01) return; const x = S * 0.3 + sl * q.cw + q.cw * 0.06, ctx = pen.ctx, a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * U.clamp(a, 0, 1); pen.part(G.rect(x, y0 + q.ch * 0.1, q.cw * 0.88, q.ch * 0.8, 4), { stroke: c, fill: c, fa: 0.16 }, 0.3, 0.9); pen.text(e.tb, x + q.cw * 0.44, y0 + q.ch / 2, { color: 'ink' }, 0.5, 1); ctx.globalAlpha = a0; });
          pen.text(q.tag, S * 0.3, y0 - S * 0.15, { ax: 0, ay: 1, color: 'accent' }, 0.5, 1); pen.text(q.tag2, W - S * 0.3, y0 - S * 0.15, { ax: 1, ay: 1, color: 'accent' }, 0.5, 1);
          if (q.tb) pen.text(q.tb, W / 2, y0 + q.ch + S * 0.3, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
        }
      }
    };
  }
  A('stack', Object.assign(cellsDef(true), { doc: '堆疊（後進先出）。動作：push（從上面掉進來）、pop（最上面那個飛走）', props: { items: '由底到頂的起始內容', name: '下方名稱', cap: '預留幾格高度' } }));
  A('queue', Object.assign(cellsDef(false), { doc: '佇列（先進先出）。動作：enqueue（從右邊排進來）、dequeue（最前面離開，其餘往前移）', props: { items: '由前到後的起始內容', name: '下方名稱', cap: '預留幾格' } }));
  function pushEl(C, id, value, type) {
    const n = C.node(id); if (!n || n.type !== type) return; const i = n.el.length, slot = n.live.length;
    n.el.push({ v: value }); n.live.push(i); n.maxLen = Math.max(n.maxLen, n.live.length); n.init(n.R);
    C.set(n, 's' + i, slot + 1.1); C.tween(n, 'a' + i, 1, 0.3, { from: 0 }); C.tween(n, 's' + i, slot, 0.55, { from: slot + 1.1, ease: type === 'stack' ? 'bounce' : 'out' });
  }
  V('push', { subject: 'cs', doc: '推入堆疊', args: { push: 'stack id', value: '值' }, compile(a, C) { pushEl(C, a.push, a.value, 'stack'); } });
  V('enqueue', { subject: 'cs', doc: '排進佇列尾端', args: { enqueue: 'queue id', value: '值' }, compile(a, C) { pushEl(C, a.enqueue, a.value, 'queue'); } });
  V('pop', { subject: 'cs', doc: '從堆疊頂端取出', args: { pop: 'stack id' },
    compile(a, C) { const n = C.node(a.pop); if (!n || n.type !== 'stack') return; if (!n.live.length) { C.warn('pop：堆疊「' + n.id + '」已經空了'); return; } const i = n.live.pop(), sl = n.live.length; C.tween(n, 's' + i, sl + 1.1, 0.45, { ease: 'in' }); C.tween(n, 'a' + i, 0, 0.4, { delay: 0.1 }); } });
  V('dequeue', { subject: 'cs', doc: '佇列最前面的離開，其餘往前遞補', args: { dequeue: 'queue id' },
    compile(a, C) { const n = C.node(a.dequeue); if (!n || n.type !== 'queue') return; if (!n.live.length) { C.warn('dequeue：佇列「' + n.id + '」已經空了'); return; } const i = n.live.shift(); C.tween(n, 'a' + i, 0, 0.35); C.fn(n, 's' + i, 0.4, u => -0.6 * u, { end: -0.6 }); n.live.forEach((e, k) => C.tween(n, 's' + e, k, 0.45, { delay: 0.25 })); } });

  /* ---------- pqueue：優先佇列（卡片依優先度排隊，字多長卡片就多寬，永遠不會字壓到圖） ---------- */
  const PQCOL = ['red', 'gold', 'green', 'teal', 'blue', 'purple'];
  const pqItem = v => (v && typeof v === 'object' ? { v: v.v != null ? v.v : v.name, note: v.note, pri: v.pri } : { v });
  function pqSort(n) { const sg = n.spec.order === 'max' ? -1 : 1; n.live.sort((a, b) => sg * (n.el[a].pri - n.el[b].pri) || a - b); }
  A('pqueue', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '優先佇列：每個項目是一張卡片（名稱＋說明＋優先度），自動依優先度排好，最優先的在最前面（左）。顏色依優先度自動給（最急紅色）。動作：insert（新項目從上方進來，插到該排的位置）、extract（最前面的離開）',
    props: { items: "由 {v:'A', note:'重症', pri:1} 組成的陣列（pri 越小越優先；也可只寫 'A'，優先度就是順序）", order: "'min'（預設，數字小的先）｜'max'（數字大的先）", name: '下方名稱', cap: '預留幾格', prilabel: "優先度前面的字（預設 '優先 '；給 '' 就只顯示數字）" },
    state: () => ({}),
    init(n, R) {
      const s = n.spec, S = R.S;
      if (!n.el) { n.el = (s.items || []).map((v, i) => { const e = pqItem(v); if (e.pri == null) e.pri = i + 1; e.born = true; return e; }); n.live = n.el.map((_, i) => i); pqSort(n); n.maxLen = n.el.length; }
      const pl = s.prilabel == null ? '優先 ' : String(s.prilabel);
      n.el.forEach(e => { e.tb = R.text(String(e.v), { size: S, weight: 700 }); e.nb = e.note != null ? R.text(String(e.note), { size: S * 0.78 }) : null; e.pb = R.text(pl + e.pri, { size: S * 0.66 }); });
      const pris = Array.from(new Set(n.el.map(e => e.pri))).sort((a, b) => (s.order === 'max' ? b - a : a - b));
      n.el.forEach(e => { e.col = PQCOL[Math.min(PQCOL.length - 1, pris.indexOf(e.pri))]; });
      const hasNote = n.el.some(e => e.nb), cap = Math.max(n.maxLen, +s.cap || 0, 1) + 1, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      let cw = Math.max(S * 2.6, ...n.el.map(e => Math.max(e.tb.w, e.nb ? e.nb.w : 0, e.pb.w) + S * 1.2)), k = Math.min(1, (maxW - S * 0.6) / (cap * cw));
      if (k < 1 && k > 0.5 && !n._shr) { n._shr = true; }          /* 放不下時整組等比例縮小（文字與卡片一起，比例不變） */
      const tH = Math.max(...n.el.map(e => e.tb.h), S), nH = Math.max(0, ...n.el.map(e => (e.nb ? e.nb.h : 0))), ch = hasNote ? tH + nH + S * 0.5 : S * 1.9, gap = S * 0.3;
      n.q = { S, cw, ch, cap, k, gap, tH, lift: ch + S * 1.7, tb: s.name ? R.text(String(s.name), { size: S * 0.85 }) : null, tag: R.text('最優先', { size: S * 0.7 }), hasNote };
      const nameH = n.q.tb ? n.q.tb.h + S * 0.4 : 0;
      n.bx = [0, 0, (cap * cw + S * 0.6) * k, (n.q.lift + S * 1.3 + ch + S * 1.5 + nameH) * k];
      n.el.forEach((e, i) => { if (e.born) { const sl = n.el.filter(x => x.born).map((x, j) => j); const order = n.el.map((x, j) => j).filter(j => n.el[j].born).sort((a, b) => (s.order === 'max' ? -1 : 1) * (n.el[a].pri - n.el[b].pri) || a - b); const at = order.indexOf(i); n.base['s' + i] = at; n.base['a' + i] = 1; n.base['y' + i] = 0; if (n.logic['s' + i] == null) { n.logic['s' + i] = at; n.logic['a' + i] = 1; n.logic['y' + i] = 0; } } });
    },
    box: n => n.bx,
    patchPart(spec, key, props) { const it = spec.items || [], i = it.findIndex(x => String(x && typeof x === 'object' ? (x.v != null ? x.v : x.name) : x) === String(key)); if (i < 0) return '優先佇列「' + spec.id + '」沒有「' + key + '」'; if (typeof it[i] !== 'object') it[i] = { v: it[i] }; Object.keys(props).forEach(k => { if (props[k] === null) delete it[i][k]; else it[i][k] = props[k]; }); return true; },
    readState(n) { return { 由前到後: n.el.map((e, i) => ({ e, i })).filter(o => (n.st['a' + o.i] || 0) > 0.5).sort((a, b) => n.st['s' + a.i] - n.st['s' + b.i]).map(o => String(o.e.v) + (o.e.note ? '（' + o.e.note + '）' : '') + ' 優先' + o.e.pri) }; },
    partBox(n, key) { const q = n.q, S = q.S, i = n.el.findIndex((e, j) => String(e.v) === String(key) && (n.st['a' + j] || 0) > 0.5); if (i < 0) return null; const x = S * 0.3 + n.st['s' + i] * q.cw + q.gap / 2, y = q.lift + S * 1.3 - (n.st['y' + i] || 0) * q.lift; return [x * q.k, y * q.k, (x + q.cw - q.gap) * q.k, (y + q.ch) * q.k]; },
    parts(n) {
      const q = n.q, S = q.S, st = n.st, ps = [], y0 = q.lift + S * 1.3;
      n.el.forEach((e, i) => { if ((st['a' + i] || 0) < 0.99) return; const x = S * 0.3 + st['s' + i] * q.cw + q.gap / 2, y = y0 - (st['y' + i] || 0) * q.lift, w = q.cw - q.gap, c = ps.length; ps.push({ id: '卡片 ' + e.v, kind: 'shape', solo: true, r: [x, y, x + w, y + q.ch] }); ps.push({ id: e.v, kind: 'text', solo: true, in: c, r: [x + w / 2 - e.tb.w / 2, y + S * 0.22, x + w / 2 + e.tb.w / 2, y + S * 0.22 + (e.nb ? q.tH : q.ch - S * 0.44)] }); if (e.nb) ps.push({ id: e.v + ' 的說明', kind: 'text', solo: true, in: c, r: [x + w / 2 - e.nb.w / 2, y + S * 0.22 + q.tH, x + w / 2 + e.nb.w / 2, y + S * 0.22 + q.tH + e.nb.h - S * 0.2] }); });
      return ps;
    },
    reveal: n => 0.9 + 0.15 * n.el.length,
    draw(n, pen) {
      const q = n.q, S = q.S, st = n.st, ctx = pen.ctx, W = q.cap * q.cw + S * 0.6, y0 = q.lift + S * 1.3;
      ctx.save(); ctx.scale(q.k, q.k);
      pen.line(0, y0 - S * 0.25, W, y0 - S * 0.25, { stroke: 'grey', lw: 1.4 }, 0, 0.4); pen.line(0, y0 + q.ch + S * 0.25, W, y0 + q.ch + S * 0.25, { stroke: 'grey', lw: 1.4 }, 0.1, 0.5);
      pen.arrow(S * 0.3 + q.cw * 0.5, y0 - S * 1.25, S * 0.3 + q.cw * 0.5, y0 - S * 0.4, { stroke: 'accent', lw: 2, head: 8 }, 0.5, 0.9); pen.text(q.tag, S * 0.3 + q.cw * 0.5 + S * 0.4, y0 - S * 0.85, { ax: 0, ay: 0.5, color: 'accent' }, 0.5, 1);
      n.el.forEach((e, i) => {
        const a = st['a' + i], sl = st['s' + i]; if (a == null || a <= 0.01) return;
        const x = S * 0.3 + sl * q.cw + q.gap / 2, y = y0 - (st['y' + i] || 0) * q.lift, w = q.cw - q.gap, a0 = ctx.globalAlpha, w0 = 0.2 + 0.5 * i / Math.max(1, n.el.length);
        ctx.globalAlpha = a0 * U.clamp(a, 0, 1);
        pen.part(G.rect(x, y, w, q.ch, S * 0.35), { stroke: e.col, fill: e.col, fa: 0.18 }, w0, w0 + 0.3);
        if (e.nb) { pen.text(e.tb, x + w / 2, y + S * 0.22, { ay: 0, color: 'ink' }, w0 + 0.1, w0 + 0.35); pen.text(e.nb, x + w / 2, y + S * 0.22 + q.tH, { ay: 0, color: 'ink' }, w0 + 0.15, w0 + 0.4); }
        else pen.text(e.tb, x + w / 2, y + q.ch / 2, { color: 'ink' }, w0 + 0.1, w0 + 0.35);
        if ((st['y' + i] || 0) < 0.05) pen.text(e.pb, x + w / 2, y + q.ch + S * 0.38, { ay: 0, color: e.col }, w0 + 0.2, w0 + 0.45);
        ctx.globalAlpha = a0;
      });
      if (q.tb) pen.text(q.tb, W / 2, y0 + q.ch + S * 1.75, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
      ctx.restore();
    }
  });
  V('insert', { subject: 'cs', doc: '放進優先佇列或堆積。堆積：放到最後一格後自動比較、上浮。優先佇列：先出現在隊伍上方，滑到該排的位置，後面的讓開，再落進去', args: { insert: 'pqueue 或 heap 的 id', value: '名稱／數值', note: 'pqueue：說明（選用）', pri: 'pqueue：優先度' },
    compile(a, C) {
      const n = C.node(a.insert); if (n && n.type === 'heap') { heapInsert(C, n, a.value); return; } if (!n || n.type !== 'pqueue') { if (n) C.warn('insert 只能用在 pqueue 或 heap'); return; }
      const i = n.el.length; n.el.push({ v: a.value, note: a.note, pri: a.pri == null ? i + 1 : +a.pri }); n.live.push(i); pqSort(n); n.maxLen = Math.max(n.maxLen, n.live.length); n.init(n.R);
      const at = n.live.indexOf(i), tail = n.live.length - 1;
      C.set(n, 's' + i, tail + 0.6); C.set(n, 'y' + i, 1); C.tween(n, 'a' + i, 1, 0.3, { from: 0 });
      C.tween(n, 's' + i, at, 0.35 + 0.22 * (tail - at + 1), { from: tail + 0.6, delay: 0.3, ease: 'inout' });
      const t1 = 0.3 + 0.35 + 0.22 * (tail - at + 1);
      n.live.forEach((e, k) => { if (e !== i && k > at) C.tween(n, 's' + e, k, 0.4, { delay: t1 - 0.25 }); });
      C.tween(n, 'y' + i, 0, 0.45, { from: 1, delay: t1 + 0.1, ease: 'bounce' });
    } });
  V('extract', { subject: 'cs', doc: '取出最優先的。堆積：根離開、最後一個補上、自動下沉。優先佇列：最前面離開，其餘遞補', args: { extract: 'pqueue 或 heap 的 id' },
    compile(a, C) {
      const n = C.node(a.extract); if (n && n.type === 'heap') { heapExtract(C, n); return; } if (!n || n.type !== 'pqueue') { if (n) C.warn('extract 只能用在 pqueue 或 heap'); return; } if (!n.live.length) { C.warn('extract：優先佇列「' + n.id + '」已經空了'); return; }
      const i = n.live.shift(); C.tween(n, 'y' + i, 1, 0.45, { ease: 'out' }); C.tween(n, 'a' + i, 0, 0.35, { delay: 0.3 });
      n.live.forEach((e, k) => C.tween(n, 's' + e, k, 0.45, { delay: 0.35 }));
    } });

  /* ---------- tree ---------- */
  A('tree', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '樹（二元樹或一般樹）。自動排版：值永遠在圓圈正中間、線停在圓圈邊緣、同一層的說明文字同高。節點可加 note（角色說明，放在圓圈正下方），links 畫兄弟之間的虛線。動作：visit（依序走訪）、frame／highlight 可指定單一節點（"樹id.節點"）',
    props: { root: "巢狀結構：{v:8, children:[{v:3, note:'子節點'}, {v:10, children:[{v:14}]}]}；二元樹可用 l／r；節點可加 color（色名）、fill:'solid'（實心，字會自動換成看得清楚的顏色）", items: '或給陣列（依層序，自動排成完全二元樹）', links: "兄弟／任意兩節點之間的虛線：[['B','C','兄弟節點']]", name: '下方名稱' },
    state(n) { const st = {}; let i = 0; const walk = t => { if (!t) return; st['c' + i] = null; st['f' + i] = 0; i++; kids(t).forEach(walk); }; walk(treeRoot(n)); return st; },
    init(n, R) {
      const S = R.S, list = []; let leaf = 0; const root = treeRoot(n);
      const walk = (t, d) => { const nd = { v: t.v, note: t.note, color: t.color, solid: t.fill === 'solid' || t.solid, id: t.id != null ? t.id : t.v, d, kids: [], i: list.length }; list.push(nd); const ks = kids(t); if (!ks.length) nd.x = leaf++; else { ks.forEach(k => nd.kids.push(walk(k, d + 1))); nd.x = (nd.kids[0].x + nd.kids[nd.kids.length - 1].x) / 2; if (t.l && !t.r) nd.x += 0.5; if (t.r && !t.l) nd.x -= 0.5; } return nd; };
      if (root) walk(root, 0);
      const depth = Math.max(0, ...list.map(d => d.d)), maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, span = Math.max(1, leaf - 1);
      const tbs0 = list.map(d => R.text(String(d.v), { size: S * 0.9 })), r0 = Math.max(S * 0.95, ...tbs0.map(t => t.w / 2 + S * 0.32));
      const nbs = list.map(d => (d.note != null ? R.text(String(d.note), { size: S * 0.72 }) : null)), noteW = Math.max(0, ...nbs.map(t => (t ? t.w : 0))), noteH = Math.max(0, ...nbs.map(t => (t ? t.h : 0)));
      const lk = U.arr(n.spec.links || []).map(l => ({ a: list.find(x => x.id === l[0] || x.v === l[0]), b: list.find(x => x.id === l[1] || x.v === l[1]), tb: l[2] != null ? R.text(String(l[2]), { size: S * 0.72 }) : null })).filter(l => l.a && l.b);
      const need = Math.max(r0 * 2.15, noteW + S * 0.7, ...lk.map(l => (l.tb ? (l.tb.w + Math.max(2 * r0, noteW) + S * 1.0) / Math.max(0.5, Math.abs(l.a.x - l.b.x)) : 0)));
      const side = Math.max(r0, noteW / 2), hx = Math.min(Math.max(S * 3.1, need), Math.max(need, (maxW - 2 * side) / span)), vy = Math.max(S * 3, 2 * r0 + S * 1.1) + (noteH ? noteH + S * 0.9 : 0);
      n.t = { S, r: r0, list, hx, vy, tbs: tbs0, nbs, lk, noteH };
      const minX = Math.min(0, ...list.map(d => d.x));
      list.forEach(d => { d.px = (d.x - minX) * hx + side; d.py = d.d * vy + r0; });
      n.bx = [0, 0, Math.max(...list.map(d => d.px), 0) + side, depth * vy + 2 * r0 + (noteH ? noteH + S * 0.3 : 0)];
    },
    box: n => n.bx,
    patchPart(spec, key, props) {
      const root = spec.root; let hit = null;
      const walk = t => { if (!t || hit) return; if (String(t.id != null ? t.id : t.v) === String(key) || String(t.v) === String(key)) { hit = t; return; } kids(t).forEach(walk); };
      if (root) walk(root); else if (Array.isArray(spec.items)) { const i = spec.items.findIndex(x => String(x && typeof x === 'object' ? x.v : x) === String(key)); if (i >= 0) { if (typeof spec.items[i] !== 'object') spec.items[i] = { v: spec.items[i] }; hit = spec.items[i]; } }
      if (!hit) return '樹「' + spec.id + '」沒有節點「' + key + '」';
      Object.keys(props).forEach(k => { if (props[k] === null) delete hit[k]; else hit[k] = props[k]; }); return true;
    },
    readState(n) { return { 節點: n.t.list.map(d => String(d.v) + (d.note ? '（' + d.note + '）' : '')) }; },
    partBox(n, key) { const t = n.t, d = t.list.find(x => String(x.id) === String(key) || String(x.v) === String(key)); if (!d) return null; const nb = t.nbs[d.i], w = Math.max(t.r, nb ? nb.w / 2 : 0); return [d.px - w, d.py - t.r, d.px + w, d.py + t.r + (nb ? nb.h + t.S * 0.3 : 0)]; },
    parts(n) {
      const t = n.t, S = t.S, ps = [];
      t.list.forEach((d, i) => { ps.push({ id: '節點 ' + d.v, kind: 'shape', r: [d.px - t.r, d.py - t.r, d.px + t.r, d.py + t.r] }); const tb = t.tbs[i]; ps.push({ id: '值 ' + d.v, kind: 'text', in: ps.length - 1, r: [d.px - tb.w / 2, d.py - Math.min(tb.h / 2, t.r), d.px + tb.w / 2, d.py + Math.min(tb.h / 2, t.r)] }); });
      t.list.forEach((d, i) => { const nb = t.nbs[i]; if (nb) ps.push({ id: d.v + ' 的說明', kind: 'text', r: [d.px - nb.w / 2, d.py + t.r + S * 0.3, d.px + nb.w / 2, d.py + t.r + S * 0.3 + nb.h] }); });
      t.lk.forEach(l => { if (l.tb) { const x = (l.a.px + l.b.px) / 2, y = (l.a.py + l.b.py) / 2 + S * 0.25; ps.push({ id: '連線說明', kind: 'text', r: [x - l.tb.w / 2, y, x + l.tb.w / 2, y + l.tb.h] }); } });
      return ps;
    },
    reveal: n => 0.8 + 0.12 * n.t.list.length,
    draw(n, pen) {
      const t = n.t, N = t.list.length, st = n.st, S = t.S;
      t.list.forEach((d, i) => d.kids.forEach(k => { const w0 = N > 1 ? k.i / N * 0.6 : 0, g = t.r + S * 0.12, nb = t.nbs[i]; let x1 = d.px, y1 = d.py; if (nb) y1 = d.py + t.r + S * 0.3 + nb.h + S * 0.15; const a = Math.atan2(k.py - y1, k.px - x1); if (!nb) { x1 += Math.cos(a) * g; y1 += Math.sin(a) * g; } pen.line(x1, y1, k.px - Math.cos(a) * g, k.py - Math.sin(a) * g, { stroke: 'grey', lw: 1.6 }, w0, w0 + 0.3); }));
      t.lk.forEach(l => { const A = l.a.px < l.b.px ? l.a : l.b, B = A === l.a ? l.b : l.a, a = Math.atan2(B.py - A.py, B.px - A.px), g = t.r + S * 0.25; pen.line(A.px + Math.cos(a) * g, A.py + Math.sin(a) * g, B.px - Math.cos(a) * g, B.py - Math.sin(a) * g, { stroke: 'accent', lw: 1.6, dash: [5, 5] }, 0.7, 1); if (l.tb) pen.text(l.tb, (A.px + B.px) / 2, (A.py + B.py) / 2 + S * 0.25, { ay: 0, color: 'accent' }, 0.75, 1); });
      t.list.forEach((d, i) => { const w0 = N > 1 ? i / N * 0.6 : 0, c = st['c' + i], f = st['f' + i] || 0, col = c || d.color || st.color || 'blue'; pen.part(G.circle(d.px, d.py, t.r * (1 + 0.12 * f)), { stroke: col, fill: col, fa: d.solid ? 1 : c ? 0.3 + 0.3 * f : 0.1 + 0.4 * f }, w0 + 0.1, w0 + 0.4); pen.text(t.tbs[i], d.px, d.py, { color: 'ink' }, w0 + 0.2, w0 + 0.45); if (t.nbs[i]) pen.text(t.nbs[i], d.px, d.py + t.r + S * 0.3, { ay: 0, color: 'ink' }, w0 + 0.3, w0 + 0.55); });
    }
  });
  function treeRoot(n) {
    if (n.spec.root || !Array.isArray(n.spec.items)) return n.spec.root;
    if (!n._root) { const it = n.spec.items, mk = i => (i < it.length ? Object.assign({}, typeof it[i] === 'object' ? it[i] : { v: it[i] }, { l: mk(2 * i + 1), r: mk(2 * i + 2) }) : null); n._root = mk(0); }
    return n._root;
  }

  /* ---------- heap：堆積（完全二元樹）。insert／extract 由引擎自動做上浮、下沉 ---------- */
  const hSlot = j => { const d = Math.floor(Math.log2(j + 1)), q = j + 1 - (1 << d); return [(q + 0.5) / (1 << d), d]; };
  A('heap', {
    subject: 'cs', space: 'flow', grow: true,
    doc: '堆積（min-heap／max-heap）。給層序陣列，自動排成完全二元樹；值在圓圈正中間、線停在圓圈邊緣。動作：insert（放到最後一格，自動一路比較、上浮）、extract（取走根，最後一個補上來，自動下沉）。不用自己寫交換步驟',
    props: { items: '層序陣列，例如 [1,3,5,7,9]（要已經符合堆積性質）', order: "'min'（預設，最小的在上）｜'max'", name: '下方名稱', cap: '預留幾個節點' },
    state: n => ({ n: (n.spec.items || []).length }),
    init(n, R) {
      const s = n.spec, S = R.S;
      if (!n.el) { n.el = (s.items || []).map(v => ({ v, born: true })); n.arr = n.el.map((_, i) => i); n.maxLen = n.el.length; n.logic.n = n.el.length; const sg = s.order === 'max' ? -1 : 1; n.arr.forEach((e, j) => { if (j && sg * (n.el[n.arr[(j - 1) >> 1]].v - n.el[e].v) > 0) n.scene.warn('heap「' + n.id + '」的 items 不符合' + (s.order === 'max' ? '最大' : '最小') + '堆積：' + n.el[e].v + ' 在 ' + n.el[n.arr[(j - 1) >> 1]].v + ' 下面'); }); }
      n.el.forEach(e => { e.tb = R.text(String(e.v), { size: S * 0.95 }); });
      const cnt = Math.max(n.maxLen, +s.cap || 0, 1), D = Math.floor(Math.log2(cnt)), r = Math.max(S * 0.95, ...n.el.map(e => e.tb.w / 2 + S * 0.32)), W = (1 << D) * r * 2.5, vy = S * 2.9, top = r + S * 1.2;
      n.h = { S, r, W, vy, D, top, cnt, tb: s.name ? R.text(String(s.name), { size: S * 0.85 }) : null };
      n.bx = [0, 0, W, top + D * vy + r + (n.h.tb ? n.h.tb.h + S * 0.5 : 0)];
      n.el.forEach((e, i) => { if (e.born) { const p = hSlot(i); n.base['x' + i] = p[0]; n.base['d' + i] = p[1]; n.base['a' + i] = 1; n.base['f' + i] = 0; n.base['c' + i] = null; ['x', 'd', 'a', 'f', 'c'].forEach(k => { if (n.logic[k + i] === undefined) n.logic[k + i] = n.base[k + i]; }); } });
    },
    box: n => n.bx,
    patchPart(spec, key, props) { const it = spec.items || [], i = it.findIndex(x => String(x) === String(key)); if (i < 0) return '堆積「' + spec.id + '」沒有「' + key + '」'; if (props.v != null) it[i] = props.v; return true; },
    readState(n) { return { 層序: n.arr.filter(i => (n.st['a' + i] || 0) > 0.5).map(i => n.el[i].v) }; },
    partBox(n, key) { const h = n.h, i = n.el.findIndex((e, j) => String(e.v) === String(key) && (n.st['a' + j] || 0) > 0.5); if (i < 0) return null; const x = n.st['x' + i] * h.W, y = h.top + n.st['d' + i] * h.vy; return [x - h.r, y - h.r, x + h.r, y + h.r]; },
    parts(n) { const h = n.h, ps = []; n.el.forEach((e, i) => { if ((n.st['a' + i] || 0) < 0.99) return; const x = n.st['x' + i] * h.W, y = h.top + n.st['d' + i] * h.vy; ps.push({ id: '節點 ' + e.v, kind: 'shape', solo: true, r: [x - h.r, y - h.r, x + h.r, y + h.r] }); ps.push({ id: '值 ' + e.v, kind: 'text', solo: true, in: ps.length - 1, r: [x - e.tb.w / 2, y - Math.min(e.tb.h / 2, h.r), x + e.tb.w / 2, y + Math.min(e.tb.h / 2, h.r)] }); }); return ps; },
    reveal: n => 0.8 + 0.12 * n.el.length,
    draw(n, pen) {
      const h = n.h, st = n.st, S = h.S, ctx = pen.ctx, P = j => { const p = hSlot(j); return [p[0] * h.W, h.top + p[1] * h.vy]; }, N = Math.max(1, n.el.length);
      for (let j = 1; j < h.cnt; j++) { const al = U.clamp(st.n - j, 0, 1); if (al <= 0.01) continue; const A = P((j - 1) >> 1), B = P(j), a = Math.atan2(B[1] - A[1], B[0] - A[0]), g = h.r + S * 0.12, a0 = ctx.globalAlpha, w0 = 0.5 * j / N; ctx.globalAlpha = a0 * al; pen.line(A[0] + Math.cos(a) * g, A[1] + Math.sin(a) * g, B[0] - Math.cos(a) * g, B[1] - Math.sin(a) * g, { stroke: 'grey', lw: 1.6 }, w0, w0 + 0.3); ctx.globalAlpha = a0; }
      n.el.forEach((e, i) => {
        const al = st['a' + i]; if (al == null || al <= 0.01) return; const x = st['x' + i] * h.W, y = h.top + st['d' + i] * h.vy, f = st['f' + i] || 0, c = st['c' + i], col = c || st.color || 'blue', a0 = ctx.globalAlpha, w0 = 0.5 * i / N;
        ctx.globalAlpha = a0 * U.clamp(al, 0, 1);
        if (st.p >= 1) { ctx.fillStyle = pen.T.bg; ctx.beginPath(); ctx.arc(x, y, h.r, 0, 6.2832); ctx.fill(); }      /* 先蓋掉底下的線，節點移動時不會透出來 */
        pen.part(G.circle(x, y, h.r * (1 + 0.12 * f)), { stroke: col, fill: col, fa: (c ? 0.3 : 0.12) + 0.4 * f }, w0 + 0.1, w0 + 0.4); pen.text(e.tb, x, y, { color: 'ink' }, w0 + 0.2, w0 + 0.45);
        ctx.globalAlpha = a0;
      });
      if (h.tb) pen.text(h.tb, h.W / 2, h.top + h.D * h.vy + h.r + S * 0.5, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
    }
  });
  function heapSift(C, n, j, t, up) {
    const sg = n.spec.order === 'max' ? -1 : 1, val = k => n.el[n.arr[k]].v, flash = (e, at, col) => { C.set(n, 'c' + e, col, at); C.fn(n, 'f' + e, 0.4, u => Math.sin(Math.PI * u), { delay: at, end: 0 }); };
    const swap = (p, c) => { const ep = n.arr[p], ec = n.arr[c], pp = hSlot(p), pc = hSlot(c); [['x', 0], ['d', 1]].forEach(([k, i]) => { C.tween(n, k + ep, pc[i], 0.5, { delay: t, ease: 'inout' }); C.tween(n, k + ec, pp[i], 0.5, { delay: t, ease: 'inout' }); }); n.arr[p] = ec; n.arr[c] = ep; t += 0.6; };
    for (;;) {
      let c;
      if (up) { if (j === 0) break; c = j; j = (j - 1) >> 1; flash(n.arr[j], t, 'accent'); flash(n.arr[c], t, 'accent'); t += 0.5; if (sg * (val(j) - val(c)) <= 0) { C.set(n, 'c' + n.arr[j], null, t); break; } C.set(n, 'c' + n.arr[j], null, t); swap(j, c); }
      else { const l = 2 * j + 1, r = l + 1, L = n.arr.length; if (l >= L) break; c = r < L && sg * (val(r) - val(l)) < 0 ? r : l; flash(n.arr[j], t, 'accent'); flash(n.arr[c], t, 'accent'); t += 0.5; if (sg * (val(j) - val(c)) <= 0) { C.set(n, 'c' + n.arr[c], null, t); break; } C.set(n, 'c' + n.arr[c], null, t); swap(j, c); j = c; }
    }
    return t;
  }
  function heapInsert(C, n, value) {
    const i = n.el.length, j = n.arr.length, p = hSlot(j); n.el.push({ v: value }); n.arr.push(i); n.maxLen = Math.max(n.maxLen, n.arr.length); n.init(n.R);
    C.set(n, 'x' + i, p[0]); C.set(n, 'd' + i, p[1]); C.set(n, 'c' + i, 'accent'); C.tween(n, 'a' + i, 1, 0.35, { from: 0 }); C.tween(n, 'n', j + 1, 0.35); n.logic['f' + i] = 0;
    const t = heapSift(C, n, j, 0.55, true); C.set(n, 'c' + i, null, t + 0.3); C.end = Math.max(C.end, C.t0 + t + 0.3);
  }
  function heapExtract(C, n) {
    if (!n.arr.length) { C.warn('extract：堆積「' + n.id + '」已經空了'); return; }
    const e0 = n.arr[0], last = n.arr.pop(), L = n.arr.length;
    C.set(n, 'c' + e0, 'red'); C.tween(n, 'd' + e0, -0.42, 0.45, { ease: 'out' }); C.tween(n, 'a' + e0, 0, 0.35, { delay: 0.45 });
    let t = 0.85;
    if (L) { n.arr[0] = last; C.tween(n, 'x' + last, 0.5, 0.6, { delay: t, ease: 'inout' }); C.tween(n, 'd' + last, 0, 0.6, { delay: t, ease: 'inout' }); C.tween(n, 'n', L, 0.3, { delay: t }); t = heapSift(C, n, 0, t + 0.75, false); C.set(n, 'c' + last, null, t); }
    else C.tween(n, 'n', 0, 0.3);
    C.end = Math.max(C.end, C.t0 + t + 0.2);
  }
  function kids(t) { return t.children ? t.children : [t.l, t.r].filter(Boolean); }
  V('visit', { subject: 'cs', doc: '依序走訪樹的節點（一個一個亮起來並留下顏色）', args: { visit: 'tree id', nodes: '節點的值（或 id）陣列，依走訪順序', color: '留下的顏色（預設 accent）', gap: '每個節點間隔秒數' },
    compile(a, C) {
      const n = C.node(a.visit); if (!n || n.type !== 'tree') return; const gap = a.gap == null ? 0.55 : +a.gap;
      U.arr(a.nodes).forEach((v, k) => { const d = n.t.list.find(x => x.id === v || x.v === v); if (!d) { C.warn('visit：樹「' + n.id + '」沒有節點 ' + v); return; } C.set(n, 'c' + d.i, a.color || 'accent', k * gap); C.fn(n, 'f' + d.i, 0.5, u => Math.sin(Math.PI * u), { delay: k * gap, end: 0 }); });
    } });

  /* ---------- bits ---------- */
  A('bits', {
    subject: 'cs', space: 'flow',
    doc: "一排位元（暫存器／二進位數）。weights:true 在上方顯示位權。動作：setbits（改值，變動的位元會翻過去）",
    props: { value: "'1011' 或數字", width: '位元數（value 是數字時用）', weights: 'true 顯示 2ⁿ 位權', signed: 'true 最高位權顯示成負的（二補數）', name: '左邊名稱' },
    state(n) { const st = { ver: 0, mix: 1 }; return st; }, discrete: ['ver'],
    init(n, R) {
      const s = n.spec, S = R.S, str = v => (typeof v === 'number' ? (v >>> 0).toString(2).padStart(+s.width || 8, '0').slice(-(+s.width || 8)) : String(v));
      n.vals = (n.raw || (n.raw = [s.value == null ? '0000' : s.value])).map(str); const W = Math.max(...n.vals.map(v => v.length)); n.vals = n.vals.map(v => v.padStart(W, '0'));
      const nameTb = s.name ? R.text(String(s.name), { size: S * 0.9 }) : null, nameW = nameTb ? nameTb.w + S * 0.7 : 0, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, cs = Math.min(S * 1.9, (maxW - nameW) / W), k = cs / (S * 1.9);
      n.b = { S: S * k, cs, W, nameTb, nameW, d: [R.text('0', { size: S * 1.05 * k }), R.text('1', { size: S * 1.05 * k, weight: 700 })], wt: s.weights ? Array.from({ length: W }, (_, i) => R.text((s.signed && i === 0 ? '−' : '') + '$2^{' + (W - 1 - i) + '}$', { size: S * 0.66 * k })) : null };
      n.bx = [0, 0, nameW + cs * W, cs + (s.weights ? S * 1.3 * k : 0)];
    },
    box: n => n.bx,
    derive(n) { const v = n.vals && n.vals[n.st.ver]; if (v) { let x = parseInt(v, 2); if (n.spec.signed && v[0] === '1') x -= 1 << v.length; n.st.dec = x; } },
    draw(n, pen) {
      const b = n.b, st = n.st, cs = b.cs, y0 = n.spec.weights ? b.S * 1.3 : 0, cur = n.vals[st.ver] || n.vals[0], prev = n.vals[Math.max(0, st.ver - 1)] || cur, mix = st.mix, ctx = pen.ctx;
      if (b.nameTb) pen.text(b.nameTb, 0, y0 + cs / 2, { ax: 0, ay: 0.5, color: 'grey' }, 0, 0.4);
      for (let i = 0; i < b.W; i++) {
        const x = b.nameW + i * cs, w0 = i / b.W * 0.6, flip = cur[i] !== prev[i] && mix < 1, bit = flip && mix < 0.5 ? prev[i] : cur[i], on = bit === '1';
        pen.part(G.rect(x + cs * 0.06, y0 + cs * 0.06, cs * 0.88, cs * 0.88, 4), { stroke: on ? 'accent' : 'grey', fill: on ? 'accent' : null, fa: 0.2, lw: on ? 2 : 1.3, glow: on }, w0, w0 + 0.4);
        if (b.wt) pen.text(b.wt[i], x + cs / 2, y0 - b.S * 0.2, { ax: 0.5, ay: 1, color: 'grey' }, w0 + 0.1, w0 + 0.4);
        ctx.save(); ctx.translate(x + cs / 2, y0 + cs / 2); if (flip) ctx.scale(1, Math.max(0.02, Math.abs(Math.cos(Math.PI * mix)))); pen.text(b.d[on ? 1 : 0], 0, 0, { color: on ? 'ink' : 'grey' }, w0 + 0.2, w0 + 0.5); ctx.restore();
      }
    }
  });
  V('setbits', { subject: 'cs', doc: '改 bits 的值；有變的位元會翻面', args: { setbits: 'bits id', value: "'0110' 或數字" },
    compile(a, C) { const n = C.node(a.setbits); if (!n || n.type !== 'bits') return; n.raw.push(a.value); n.init(n.R); C.set(n, 'mix', 0); C.set(n, 'ver', n.raw.length - 1, 0.001); C.tween(n, 'mix', 1, a.dur == null ? 0.6 : +a.dur, { from: 0, delay: 0.002 }); } });

  /* ---------- flow ---------- */
  A('flow', {
    subject: 'cs', space: 'flow',
    doc: '流程／管線／分層圖：一串方框用箭頭接起來。{set:id, at:2} 標出目前在哪一步',
    props: { steps: "['取指令','解碼','執行','寫回']", dir: "'right'（預設，放不下自動改直的）｜'down'", at: '目前步驟（-1 沒有）', arrows: 'false 不畫箭頭（分層圖）' },
    state: n => ({ at: n.spec.at == null ? -1 : +n.spec.at }),
    init(n, R) {
      const s = n.spec, S = R.S, steps = s.steps || [], maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9, gap = s.arrows === false ? S * 0.25 : S * 1.5;
      let tbs = steps.map(t => R.text(String(t), { size: S * 0.92, align: 'center' })), bw = tbs.map(t => t.w + S * 1.4), bh = Math.max(S * 2, ...tbs.map(t => t.h + S * 0.8));
      let down = s.dir === 'down' || bw.reduce((a, b) => a + b, 0) + gap * (steps.length - 1) > maxW;
      if (down) { const w = Math.min(maxW, Math.max(...bw, S * 4)); tbs = steps.map(t => R.text(String(t), { size: S * 0.92, maxW: w - S * 1.2, align: 'center' })); bw = steps.map(() => w); }
      const pos = []; let x = 0, y = 0;
      steps.forEach((_, i) => { const h = down ? Math.max(S * 1.9, tbs[i].h + S * 0.7) : bh; pos.push([x, y, bw[i], h]); if (down) y += h + (s.arrows === false ? S * 0.25 : S * 1.2); else x += bw[i] + gap; });
      n.f = { S, tbs, pos, down }; const last = pos[pos.length - 1] || [0, 0, 0, 0];
      n.bx = [0, 0, down ? bw[0] || 0 : last[0] + last[2], down ? last[1] + last[3] : bh];
    },
    box: n => n.bx,
    reveal: n => 0.6 + 0.3 * n.f.pos.length,
    draw(n, pen) {
      const f = n.f, N = f.pos.length, at = n.st.at;
      f.pos.forEach((b, i) => {
        const w0 = N > 1 ? i / N * 0.75 : 0, k = U.clamp(1 - Math.abs(at - i), 0, 1), col = n.st.color || K.palette[i % K.palette.length];
        pen.part(G.rect(b[0], b[1], b[2], b[3], pen.T.radius * 0.7), { stroke: k > 0.5 ? 'accent' : col, fill: k > 0.5 ? 'accent' : col, fa: 0.12 + 0.22 * k, lw: 2 + k }, w0, w0 + 0.3);
        pen.text(f.tbs[i], b[0] + b[2] / 2, b[1] + b[3] / 2, { color: 'ink' }, w0 + 0.1, w0 + 0.35);
        if (i < N - 1 && n.spec.arrows !== false) { const c = f.pos[i + 1]; if (f.down) pen.arrow(b[0] + b[2] / 2, b[1] + b[3] + 3, c[0] + c[2] / 2, c[1] - 3, { stroke: 'grey', lw: 1.8, head: 9 }, w0 + 0.25, w0 + 0.4); else pen.arrow(b[0] + b[2] + 4, b[1] + b[3] / 2, c[0] - 4, c[1] + c[3] / 2, { stroke: 'grey', lw: 1.8, head: 9 }, w0 + 0.25, w0 + 0.4); }
      });
    }
  });
})(Kinema);

/* Kinema — linalg：線性代數模組
   plane（可被矩陣變形的格線平面，3Blue1Brown 的招牌畫面）、vec（平面上的向量，會跟著變形）、
   matrix（矩陣：列運算時數字交叉淡化、標出某一列／欄）
   動作：transform（對平面套用矩陣）、setmatrix（把矩陣換成新的數字） */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;
  const planeOf = n => n.scene.byId[n.spec.on] || n.scene.nodes.find(m => m.type === 'plane');

  A('plane', {
    subject: 'linalg', z: -2, soft: true, live: true,
    doc: '格線平面。用 transform 動作套用 2×2 矩陣，整個格線（和上面的 vec）會平滑變形。det 存在屬性 det，可用 readout 顯示',
    props: { x: '[最小, 最大]（預設 [-5,5]）', y: '[最小, 最大]（預設 [-3,3]）', basis: 'true 顯示基底向量 î ĵ', square: 'true 顯示單位正方形（看面積＝行列式）', matrix: '起始矩陣 [[a,b],[c,d]]' },
    state(n) { const m = n.spec.matrix || [[1, 0], [0, 1]]; return { a: +m[0][0], b: +m[0][1], c: +m[1][0], d: +m[1][1], det: 1 }; },
    init(n, R) { const s = n.spec; n.rx = (s.x || [-5, 5]).map(Number); n.ry = (s.y || [-3, 3]).map(Number); },
    box: n => [n.rx[0], -n.ry[1], n.rx[1], -n.ry[0]],
    obstacles: () => [],
    derive(n) { const s = n.st; s.det = s.a * s.d - s.b * s.c; },
    reveal: () => 1.3,
    draw(n, pen) {
      const s = n.st, rx = n.rx, ry = n.ry, ctx = pen.ctx, p = s.p, low = pen.Q.name === 'low' || pen.Q.name === 'static';
      const M = (x, y) => [s.a * x + s.b * y, -(s.c * x + s.d * y)];
      /* 原本的格線（淡）：讓人看得出「變了多少」 */
      const bg = new Path2D(); for (let x = Math.ceil(rx[0]); x <= rx[1]; x++) { bg.moveTo(x, -ry[0]); bg.lineTo(x, -ry[1]); } for (let y = Math.ceil(ry[0]); y <= ry[1]; y++) { bg.moveTo(rx[0], -y); bg.lineTo(rx[1], -y); }
      ctx.save(); ctx.globalAlpha *= 0.28 * U.win(p, 0, 0.4); ctx.strokeStyle = pen.col('grey'); ctx.lineWidth = pen.px(1); ctx.stroke(bg); ctx.restore();
      /* 變形後的格線：裁在平面範圍內，所以再怎麼拉伸也不會跑出去 */
      ctx.save(); ctx.beginPath(); ctx.rect(rx[0], -ry[1], rx[1] - rx[0], ry[1] - ry[0]); ctx.clip();
      const ext = Math.max(rx[1] - rx[0], ry[1] - ry[0]) * 1.5, k = Math.ceil(ext), step = low ? 2 : 1, g = new Path2D(), ax = new Path2D();
      for (let i = -k; i <= k; i += step) { if (i === 0) continue; let q = M(i, -ext), r = M(i, ext); g.moveTo(q[0], q[1]); g.lineTo(r[0], r[1]); q = M(-ext, i); r = M(ext, i); g.moveTo(q[0], q[1]); g.lineTo(r[0], r[1]); }
      let q = M(0, -ext), r = M(0, ext); ax.moveTo(q[0], q[1]); ax.lineTo(r[0], r[1]); q = M(-ext, 0); r = M(ext, 0); ax.moveTo(q[0], q[1]); ax.lineTo(r[0], r[1]);
      const f = U.win(p, 0.15, 0.9);
      if (f < 1) { ctx.beginPath(); ctx.arc(0, 0, ext * f, 0, Math.PI * 2); ctx.clip(); }   /* 進場：從原點往外展開 */
      ctx.globalAlpha *= 0.75; ctx.strokeStyle = pen.col(s.color || 'blue'); ctx.lineWidth = pen.px(1.2); ctx.stroke(g);
      ctx.globalAlpha /= 0.75; ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = pen.px(1.8); ctx.stroke(ax);
      if (n.spec.square) { const a = M(1, 0), b = M(1, 1), c = M(0, 1); pen.part(G.poly([[0, 0], a, b, c], true), { stroke: 'accent', fill: 'accent', fa: 0.25, lw: 1.6 }, 0.6, 1); }
      ctx.restore();
      if (n.spec.basis) {
        const i = M(1, 0), j = M(0, 1);
        pen.arrow(0, 0, i[0], i[1], { stroke: 'green', lw: 3, head: 11 }, 0.6, 1); pen.arrow(0, 0, j[0], j[1], { stroke: 'red', lw: 3, head: 11 }, 0.7, 1);
      }
    }
  });
  V('transform', { subject: 'linalg', doc: '對 plane 套用矩陣（從目前的狀態平滑變到新矩陣；compose:true 表示「再乘上去」）', args: { transform: 'plane id', matrix: '[[a,b],[c,d]]', compose: 'true：新矩陣 × 目前矩陣', dur: '秒（預設 2）' },
    compile(a, C) {
      const n = C.node(a.transform); if (!n || n.type !== 'plane') return; let m = a.matrix || [[1, 0], [0, 1]]; const L = n.logic;
      if (a.compose) m = [[m[0][0] * L.a + m[0][1] * L.c, m[0][0] * L.b + m[0][1] * L.d], [m[1][0] * L.a + m[1][1] * L.c, m[1][0] * L.b + m[1][1] * L.d]];
      const dur = a.dur == null ? 2 : +a.dur; C.tween(n, 'a', +m[0][0], dur); C.tween(n, 'b', +m[0][1], dur); C.tween(n, 'c', +m[1][0], dur); C.tween(n, 'd', +m[1][1], dur);
    } });

  A('vec', {
    subject: 'linalg', z: 2, soft: true, live: true, labelSlots: ['NE', 'E', 'N', 'SE', 'NW', 'S', 'W', 'SW'],
    doc: '平面上的向量（從原點或 from 出發）。有 plane 時會跟著矩陣變形。{set:id, vx:2, vy:1} 平滑改變',
    props: { v: '[x, y]', from: '[x, y] 起點（預設原點）', label: "標籤，例如 '$\\vec{v}$'", fixed: 'true 不跟著 plane 變形', coords: 'true 在尖端顯示座標（改用 label 更自由）' },
    deps: n => { const p = planeOf(n); return p ? [p.id] : []; },
    state: n => ({ vx: n.spec.v ? +n.spec.v[0] : 1, vy: n.spec.v ? +n.spec.v[1] : 1 }),
    init(n) { n.pad = [5, 5, 5, 5]; },
    geo(n) {
      const s = n.st, p = n.spec.fixed ? null : planeOf(n), f = n.spec.from || [0, 0], M = p ? (x, y) => [p.st.a * x + p.st.b * y, p.st.c * x + p.st.d * y] : (x, y) => [x, y];
      const a = M(+f[0], +f[1]), b = M(+f[0] + s.vx, +f[1] + s.vy); return [a[0], a[1], b[0], b[1]];
    },
    box(n) { const g = n.def.geo(n); return [Math.min(g[0], g[2]), -Math.max(g[1], g[3]), Math.max(g[0], g[2]), -Math.min(g[1], g[3])]; },
    labelHost(n) { const g = n.def.geo(n); return { x0: g[2], x1: g[2], y0: g[3], y1: g[3], l: -3, t: -3, r: 3, b: 3 }; },
    obstacles(n) { const g = n.def.geo(n); return K.segItems(g[0], g[1], g[2], g[3], 6); },
    reveal: () => 0.7,
    draw(n, pen) { const g = n.def.geo(n); if (Math.hypot(g[2] - g[0], g[3] - g[1]) > 1e-3) pen.arrow(g[0], -g[1], g[2], -g[3], { stroke: n.st.color || 'accent', lw: 3, head: 12 }); }
  });

  /* ---------- matrix ---------- */
  A('matrix', {
    subject: 'linalg', space: 'flow',
    doc: '矩陣（數字或 TeX）。setmatrix 把內容換成新的（有變的格子交叉淡化），可同時標出一列。{set:id, hlRow:1} 或 hlCol 標示',
    props: { rows: '[[1,2],[3,4]]', name: "左邊的名稱，例如 'A ='", aug: '增廣矩陣的分隔線在第幾欄之前', hlRow: '標出的列（-1 沒有）', hlCol: '標出的欄' },
    state: n => ({ ver: 0, mix: 1, hlRow: n.spec.hlRow == null ? -1 : +n.spec.hlRow, hlCol: n.spec.hlCol == null ? -1 : +n.spec.hlCol }), discrete: ['ver', 'hlRow', 'hlCol'],
    init(n, R) {
      const s = n.spec, S = R.S; n.vers = n.vers || [s.rows || [[1, 0], [0, 1]]];
      const cell = v => R.text(typeof v === 'number' ? '$' + String(+v.toFixed(3)).replace('-', '-') + '$' : '$' + String(v).replace(/\$/g, '') + '$', { size: S });
      const T = n.vers.map(rows => rows.map(r => r.map(cell))), nr = Math.max(...n.vers.map(v => v.length)), nc = Math.max(...n.vers.map(v => Math.max(...v.map(r => r.length))));
      const cw = new Array(nc).fill(S * 1.2), rh = new Array(nr).fill(S * 1.5);
      T.forEach(v => v.forEach((r, i) => r.forEach((c, j) => { cw[j] = Math.max(cw[j], c.w); rh[i] = Math.max(rh[i], c.h + S * 0.2); })));
      const gapX = S * 1.1, br = S * 0.55, name = s.name ? R.text(String(s.name), { size: S }) : null, nameW = name ? name.w + S * 0.5 : 0;
      const xs = [], ys = []; let x = nameW + br + S * 0.3; cw.forEach((w, j) => { if (s.aug != null && j === +s.aug) x += S * 0.5; xs.push(x + w / 2); x += w + gapX; }); x -= gapX; let y = S * 0.2; rh.forEach(h => { ys.push(y + h / 2); y += h; });
      n.m = { S, T, xs, ys, cw, rh, nr, nc, br, name, nameW, right: x + S * 0.3, H: y + S * 0.2, augX: s.aug != null && xs[+s.aug] != null ? xs[+s.aug] - cw[+s.aug] / 2 - gapX / 2 - S * 0.25 : null };
      n.bx = [0, 0, n.m.right + br, n.m.H];
    },
    box: n => n.bx,
    reveal: n => 0.8 + 0.08 * n.m.nr * n.m.nc,
    draw(n, pen) {
      const m = n.m, st = n.st, S = m.S, cur = m.T[st.ver] || m.T[0], prev = m.T[Math.max(0, st.ver - 1)] || cur, mix = st.mix, ctx = pen.ctx, L = m.nameW, c = st.color || 'ink';
      if (m.name) pen.text(m.name, 0, m.H / 2, { ax: 0, ay: 0.5, color: 'ink' }, 0, 0.4);
      if (st.hlRow >= 0 && st.hlRow < m.nr) pen.part(G.rect(L + m.br, m.ys[st.hlRow] - m.rh[st.hlRow] / 2, m.right - L - m.br, m.rh[st.hlRow], 4), { fill: 'accent', fa: 0.2 }, 0.5, 1);
      if (st.hlCol >= 0 && st.hlCol < m.nc) pen.part(G.rect(m.xs[st.hlCol] - m.cw[st.hlCol] / 2 - S * 0.3, S * 0.1, m.cw[st.hlCol] + S * 0.6, m.H - S * 0.2, 4), { fill: 'blue', fa: 0.2 }, 0.5, 1);
      pen.part(G.poly([[L + m.br, 0], [L, 0], [L, m.H], [L + m.br, m.H]]), { stroke: c, lw: 2 }, 0, 0.5);
      pen.part(G.poly([[m.right, 0], [m.right + m.br, 0], [m.right + m.br, m.H], [m.right, m.H]]), { stroke: c, lw: 2 }, 0.1, 0.6);
      if (m.augX != null) pen.line(m.augX, S * 0.25, m.augX, m.H - S * 0.25, { stroke: 'grey', lw: 1.3, dash: [4, 4] }, 0.3, 0.7);
      const srcOf = v => (n.vers[v] || []);
      for (let i = 0; i < m.nr; i++) for (let j = 0; j < m.nc; j++) {
        const a = cur[i] && cur[i][j], b = prev[i] && prev[i][j], w0 = 0.2 + (i * m.nc + j) / (m.nr * m.nc) * 0.5, changed = mix < 1 && String((srcOf(st.ver)[i] || [])[j]) !== String((srcOf(Math.max(0, st.ver - 1))[i] || [])[j]), a0 = ctx.globalAlpha;
        if (changed && b && mix < 0.5) { ctx.globalAlpha = a0 * (1 - mix * 2); pen.text(b, m.xs[j], m.ys[i], { color: 'ink' }); }
        else if (a) { ctx.globalAlpha = a0 * (changed ? (mix - 0.5) * 2 : 1); pen.text(a, m.xs[j], m.ys[i], { color: changed ? 'accent' : 'ink' }, w0, w0 + 0.3); }
        ctx.globalAlpha = a0;
      }
    }
  });
  V('setmatrix', { subject: 'linalg', doc: '把 matrix 的內容換成新的（列運算的結果）。有變的數字會淡出再淡入並短暫變色', args: { setmatrix: 'matrix id', rows: '新的二維陣列', hlRow: '同時標出哪一列（選用）', dur: '秒' },
    compile(a, C) {
      const n = C.node(a.setmatrix); if (!n || n.type !== 'matrix') return; n.vers.push(a.rows || n.vers[n.vers.length - 1]); n.init(n.R);
      if (a.hlRow != null) C.set(n, 'hlRow', +a.hlRow);
      C.set(n, 'mix', 0); C.set(n, 'ver', n.vers.length - 1, 0.001); C.tween(n, 'mix', 1, a.dur == null ? 0.9 : +a.dur, { from: 0, delay: 0.002, ease: 'linear' });
    } });
})(Kinema);

/* Kinema — effects：會「自己動」的東西（波、向量場的流動粒子）。都是決定性的：同一個時間點畫出來一定一樣，可以拖時間軸。
   用 run 動作讓時間往前走：{"run":"w","dur":5} */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb;

  A('wave', {
    subject: 'physics', soft: true,
    doc: "波。travel 行進波 y=A sin(kx−ωt)、standing 駐波（顯示節點）。用 run 動作讓它動起來；medium:true 會畫出介質上的點（只上下動，不跟著波跑）",
    props: { at: '[x, y] 左端中心', length: '長度（預設 8）', amp: '振幅（預設 1）', wavelength: '波長（預設 2）', speed: '波速（單位/秒，預設 1；負的往左）', kind: "'travel'（預設）｜'standing'", medium: 'true 畫介質質點', label: '標籤' },
    state: () => ({ time: 0 }),
    init(n) { const s = n.spec; n.L = +s.length || 8; n.A = s.amp == null ? 1 : +s.amp; n.lam = +s.wavelength || 2; n.v = s.speed == null ? 1 : +s.speed; n.pad = [0, 6, 0, 6]; },
    box: n => [0, -n.A * 1.12, n.L, n.A * 1.12],
    y(n, x, t) { const k = 2 * Math.PI / n.lam, w = k * n.v; return n.spec.kind === 'standing' ? n.A * Math.sin(k * x) * Math.cos(w * t) : n.A * Math.sin(k * x - w * t); },
    draw(n, pen) {
      const c = n.st.color || 'blue', t = n.st.time, N = pen.Q.name === 'low' ? 70 : 140, pts = [];
      pen.line(0, 0, n.L, 0, { stroke: 'grey', lw: 1, dash: [4, 5], glow: false }, 0, 0.3);
      if (n.spec.kind === 'standing') { const e1 = [], e2 = []; for (let i = 0; i <= N; i++) { const x = n.L * i / N, y = n.A * Math.sin(2 * Math.PI / n.lam * x); e1.push([x, -y]); e2.push([x, y]); } pen.part(G.poly(e1), { stroke: c, lw: 1, dash: [3, 5], glow: false }, 0.3, 0.7); pen.part(G.poly(e2), { stroke: c, lw: 1, dash: [3, 5], glow: false }, 0.3, 0.7); for (let x = 0; x <= n.L + 1e-6; x += n.lam / 2) pen.part(G.circle(x, 0, pen.px(4)), { fill: 'accent' }, 0.6, 1); }
      for (let i = 0; i <= N; i++) { const x = n.L * i / N; pts.push([x, -n.def.y(n, x, t)]); }
      pen.part(G.poly(pts), { stroke: c, lw: 2.6 }, 0.1, 0.9);
      if (n.spec.medium) { const M = Math.round(n.L / n.lam * 8); for (let i = 0; i <= M; i++) { const x = n.L * i / M, y = -n.def.y(n, x, t); pen.part(G.circle(x, y, pen.px(3.2)), { fill: i === Math.round(M / 2) ? 'accent' : c, fa: i === Math.round(M / 2) ? 1 : 0.7 }, 0.5, 1); } }
    }
  });

  A('flowfield', {
    subject: 'physics', soft: true,
    doc: "平面向量場：格點上的箭頭＋順著場流動的粒子（看得出旋轉、發散、匯聚）。用 run 動作讓粒子流動。微積分的斜率場、物理的電場／流場都可以用",
    props: { fn: "['P(x,y)', 'Q(x,y)']，例如 ['-y','x']（旋轉）、['x','y']（發散）", at: '[x, y] 中心', x: '[-3,3]', y: '[-3,3]', n: '每邊幾個箭頭（預設 9）', particles: '粒子數（預設 60，0 不畫）', label: '標籤' },
    state: () => ({ time: 0 }),
    init(n) {
      const s = n.spec, fs = U.arr(s.fn || ['-y', 'x']).map(f => { try { return K.parseFn(String(f)); } catch (e) { n.scene.warn(e.message); return () => 0; } });
      n.xr = s.x || [-3, 3]; n.yr = s.y || [-3, 3]; n.F = (x, y) => { const p = { x, y }; const a = fs[0](p), b = fs[1] ? fs[1](p) : 0; return [isFinite(a) ? a : 0, isFinite(b) ? b : 0]; };
      const N = U.clamp(+s.n || 9, 3, 15); n.arrows = []; let mx = 1e-9;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = n.xr[0] + (n.xr[1] - n.xr[0]) * (i + 0.5) / N, y = n.yr[0] + (n.yr[1] - n.yr[0]) * (j + 0.5) / N, v = n.F(x, y), m = Math.hypot(v[0], v[1]); mx = Math.max(mx, m); n.arrows.push([x, y, v[0], v[1], m]); }
      n.mx = mx; n.cell = (n.xr[1] - n.xr[0]) / N; n.pc = null; n.NP = s.particles == null ? 60 : U.clamp(+s.particles, 0, 160);
    },
    box: n => [n.xr[0], -n.yr[1], n.xr[1], -n.yr[0]],
    /* 粒子位置只跟時間有關（固定亂數種子、固定步長），往回拖時間就從頭重算 */
    parts3(n, t) {
      const DT = 0.04, steps = Math.round(t / DT); let pc = n.pc;
      if (!pc || pc.k > steps) { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; pc = n.pc = { k: 0, rnd, p: [] }; for (let i = 0; i < n.NP; i++) pc.p.push({ x: n.xr[0] + (n.xr[1] - n.xr[0]) * rnd(), y: n.yr[0] + (n.yr[1] - n.yr[0]) * rnd(), h: [], age: Math.floor(rnd() * 90) }); }
      const sp = n.cell * 1.6 / n.mx;
      for (; pc.k < steps; pc.k++) for (const q of pc.p) {
        const v1 = n.F(q.x, q.y), mxp = q.x + v1[0] * sp * DT / 2, myp = q.y + v1[1] * sp * DT / 2, v2 = n.F(mxp, myp);
        q.h.push(q.x, q.y); if (q.h.length > 16) q.h.splice(0, 2);
        q.x += v2[0] * sp * DT; q.y += v2[1] * sp * DT; q.age++;
        if (q.x < n.xr[0] || q.x > n.xr[1] || q.y < n.yr[0] || q.y > n.yr[1] || q.age > 150 || Math.hypot(v2[0], v2[1]) < n.mx * 0.004) { q.x = n.xr[0] + (n.xr[1] - n.xr[0]) * pc.rnd(); q.y = n.yr[0] + (n.yr[1] - n.yr[0]) * pc.rnd(); q.h = []; q.age = 0; }
      }
      return pc.p;
    },
    draw(n, pen) {
      const c = n.st.color || 'blue', ctx = pen.ctx, a0 = ctx.globalAlpha, L = n.cell * 0.78;
      pen.part(G.rect(n.xr[0], -n.yr[1], n.xr[1] - n.xr[0], n.yr[1] - n.yr[0], 0), { stroke: 'grey', lw: 1, glow: false }, 0, 0.3);
      n.arrows.forEach((a, i) => { if (a[4] < n.mx * 0.01) return; const k = (0.35 + 0.65 * Math.sqrt(a[4] / n.mx)) * L / a[4], x1 = a[0] - a[2] * k / 2, y1 = a[1] - a[3] * k / 2, x2 = a[0] + a[2] * k / 2, y2 = a[1] + a[3] * k / 2, w0 = 0.6 * i / n.arrows.length; ctx.globalAlpha = a0 * (0.35 + 0.5 * a[4] / n.mx); pen.arrow(x1, -y1, x2, -y2, { stroke: c, lw: 1.4, head: 5, glow: false }, w0 + 0.1, w0 + 0.4); });
      ctx.globalAlpha = a0;
      if (n.NP && n.st.p >= 1 && pen.Q.name !== 'static') { const ps = n.def.parts3(n, n.st.time), col = pen.col('accent'), u = pen.u; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; for (const q of ps) { const h = q.h, m = h.length; if (m >= 4 && pen.Q.name !== 'low') { for (let i = 0; i < m - 2; i += 2) { ctx.globalAlpha = a0 * 0.5 * (i + 2) / m; ctx.lineWidth = 1.6 / u; ctx.beginPath(); ctx.moveTo(h[i], -h[i + 1]); ctx.lineTo(i + 2 < m ? h[i + 2] : q.x, -(i + 3 < m ? h[i + 3] : q.y)); ctx.stroke(); } } ctx.globalAlpha = a0 * 0.95; ctx.beginPath(); ctx.arc(q.x, -q.y, 2.3 / u, 0, 6.2832); ctx.fill(); } ctx.globalAlpha = a0; }
    }
  });

  V('run', { subject: 'common', doc: '讓會自己動的演員（wave、flowfield、電流、流體、軌道…說明裡寫「會動」的）的時間往前走', args: { run: 'id 或 id 陣列', dur: '跑幾秒（預設 4）', speed: '時間流速（預設 1；0.5 慢動作）' },
    compile(a, C) { C.nodes(a.run).forEach(n => { if (!('time' in n.base)) { C.warn('run：「' + n.id + '」不是會自己動的演員'); return; } const dur = a.dur == null ? 4 : +a.dur; C.tween(n, 'time', (n.logic.time || 0) + dur * (a.speed == null ? 1 : +a.speed), dur, { ease: 'linear' }); }); } });
})(Kinema);

/* Kinema — space3d：3D 場景（一個演員就是一個可以拖曳旋轉的 3D 視窗）
   操作者寫的還是同一種 JSON：{id:'s', type:'space3d', objects:[{type:'surface', fn:'sin(x)*cos(y)'}, …]}
   兩條繪圖路徑，同一份幾何：
     1. 有 Three.js（延遲載入，2D 場景完全不用付出代價）→ WebGL 畫有光影、深度正確的曲面與實體
     2. 沒有 Three.js／WebGL 開不起來／裝置太弱 → 引擎自己投影，用畫家演算法畫（一樣能轉、一樣的配色）
   線條、座標軸、標籤永遠由引擎的 2D 畫筆畫在上面，所以字體、描邊、主題顏色跟其他演員一致。
   載入 Three.js：Kinema.load3d('路徑/three.min.js')；或先設 Kinema.threeUrl，場景裡出現 space3d 時自動載入。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom, A = K.defActor, V = K.defVerb, RAD = Math.PI / 180, root = typeof window !== 'undefined' ? window : globalThis;
  const v3 = (a, d) => (Array.isArray(a) ? [+a[0] || 0, +a[1] || 0, +a[2] || 0] : d || [0, 0, 0]);
  const fnOf = (src, n) => { try { return K.parseFn(String(src)); } catch (e) { n.scene.warn(e.message); return () => 0; } };

  /* ---------- 延遲載入 Three.js ---------- */
  K.threeUrl = K.threeUrl || null; K.use3d = true; K._players = K._players || new Set();
  let loading = null;
  K.load3d = function (url) {
    if (root.THREE) return Promise.resolve(root.THREE);
    url = url || K.threeUrl; if (!url || typeof document === 'undefined') return Promise.reject(new Error('沒有設定 Three.js 的位置（Kinema.threeUrl）'));
    if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = url; s.async = true; s.onload = () => { try { const T3 = root.THREE, gl = renderer(32, 32); if (gl) { const sc = new T3.Scene(), cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 10), g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.computeVertexNormals(); const m = new T3.MeshPhongMaterial({ transparent: true, opacity: 0.6, side: T3.DoubleSide }); sc.add(new T3.Mesh(g, m)); sc.add(new T3.HemisphereLight(0xffffff, 0x555566, 1)); sc.add(new T3.DirectionalLight(0xffffff, 1)); cam.position.set(0, 0, 5); gl.render(sc, cam); g.dispose(); m.dispose(); } } catch (e) {}      /* 先編譯好著色器，第一個 3D 場景出現時不會頓 */
      K._players.forEach(p => { try { p.cache.key = ''; p.render(true); } catch (e) {} }); res(root.THREE); }; s.onerror = () => { loading = null; rej(new Error('Three.js 載入失敗：' + url)); }; document.head.appendChild(s); });
    return loading;
  };
  /* 共用一個 WebGL 繪圖器（瀏覽器的 WebGL context 數量有限，不能一個演員開一個） */
  let GL = null, glFailed = false;
  function renderer(w, h) {
    const T3 = root.THREE; if (!T3 || !K.use3d || glFailed) return null;
    if (!GL) { try { GL = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); GL.setPixelRatio(1); GL.setClearColor(0x000000, 0); GL.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); glFailed = true; }); } catch (e) { glFailed = true; K.threeError = String(e && e.message || e); return null; } }
    const sz = GL.getSize(new T3.Vector2()); if (sz.x !== w || sz.y !== h) GL.setSize(w, h, false);
    return GL;
  }
  K.status3d = () => ({ three: !!root.THREE, webgl: !!GL && !glFailed, failed: glFailed, error: K.threeError || null });

  /* ---------- 幾何：每種物件回傳 {mesh:{pos, idx}, lines:[[點…]], labels:[{at, text}]}，k 是 0~1 的進度 ---------- */
  function grid(nu, nv, f) {       /* 參數曲面 → 三角網格 */
    const pos = new Float32Array((nu + 1) * (nv + 1) * 3), idx = []; let p = 0;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i / nu, j / nv); pos[p++] = q[0]; pos[p++] = q[1]; pos[p++] = q[2]; }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    return { pos, idx, nu, nv };
  }
  function isoLines(m, every) {    /* 每隔幾格抽一條線當格線 */
    const out = [], P = (i, j) => { const a = (i * (m.nv + 1) + j) * 3; return [m.pos[a], m.pos[a + 1], m.pos[a + 2]]; };
    for (let i = 0; i <= m.nu; i += every) { const l = []; for (let j = 0; j <= m.nv; j++) l.push(P(i, j)); out.push(l); }
    for (let j = 0; j <= m.nv; j += every) { const l = []; for (let i = 0; i <= m.nu; i++) l.push(P(i, j)); out.push(l); }
    return out;
  }
  const RES = { high: 36, mid: 26, low: 16, static: 16 };
  const B = {
    surface(o, k, n, res) {
      const R = n.R3, xr = o.x || [-R, R], yr = o.y || [-R, R], f = o._f || (o._f = fnOf(o.fn || 'x*y/3', n)), m = grid(res, res, (u, v) => { const x = xr[0] + (xr[1] - xr[0]) * u, y = yr[0] + (yr[1] - yr[0]) * v; let z = f({ x, y }); if (!isFinite(z)) z = 0; return [x, y, U.clamp(z * k, -R * 1.5, R * 1.5)]; });
      return { mesh: m, lines: isoLines(m, Math.max(2, Math.round(res / 9))), lineAlpha: 0.55, opacity: o.opacity == null ? 0.62 : +o.opacity };
    },
    revolve(o, k, n, res) {         /* 旋轉體：y=f(x) 繞 x 軸（或 axis:'y' 繞 y 軸）轉 k×360° */
      const r = o.range || [0, 2], f = o._f || (o._f = fnOf(o.fn || 'sqrt(x)', n)), ang = Math.max(0.0001, k) * Math.PI * 2, ay = o.axis === 'y', nu = Math.max(8, Math.round(res * 0.8)), nv = Math.max(10, Math.round(res * Math.max(0.25, k)));
      const m = grid(nu, nv, (u, v) => { const x = r[0] + (r[1] - r[0]) * u, y = f(x) || 0, a = ang * v; return ay ? [x * Math.cos(a), x * Math.sin(a), y] : [x, y * Math.cos(a), y * Math.sin(a)]; });
      const prof = []; for (let i = 0; i <= nu; i++) { const x = r[0] + (r[1] - r[0]) * i / nu, y = f(x) || 0; prof.push(ay ? [x, 0, y] : [x, y, 0]); }
      const lines = [prof]; if (k > 0.02) { const e = []; for (let i = 0; i <= nu; i++) { const a = (i * (nv + 1) + nv) * 3; e.push([m.pos[a], m.pos[a + 1], m.pos[a + 2]]); } lines.push(e); for (const i of [0, nu]) { const l = []; for (let j = 0; j <= nv; j++) { const a = (i * (nv + 1) + j) * 3; l.push([m.pos[a], m.pos[a + 1], m.pos[a + 2]]); } lines.push(l); } }
      return { mesh: k > 0.01 ? m : null, lines, lineAlpha: 0.9, opacity: o.opacity == null ? 0.6 : +o.opacity, strong: 1 };
    },
    plane(o, k, n) {
      const R = (o.size || n.R3) * k, nr = v3(o.normal, [0, 0, 1]), L = Math.hypot(nr[0], nr[1], nr[2]) || 1, nn = nr.map(c => c / L), c = o.at ? v3(o.at) : nn.map(q => q * (+o.d || 0));
      let a = Math.abs(nn[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; const u = cross(nn, a), ul = Math.hypot(u[0], u[1], u[2]); u.forEach((q, i) => { u[i] = q / ul; }); const w = cross(nn, u);
      const m = grid(4, 4, (s, t) => { const x = (s * 2 - 1) * R, y = (t * 2 - 1) * R; return [c[0] + u[0] * x + w[0] * y, c[1] + u[1] * x + w[1] * y, c[2] + u[2] * x + w[2] * y]; });
      return { mesh: m, lines: isoLines(m, 1), lineAlpha: 0.5, opacity: o.opacity == null ? 0.35 : +o.opacity };
    },
    sphere(o, k, n, res) { const c = v3(o.at), r = (o.r == null ? 1 : +o.r) * k, m = grid(res, Math.round(res / 2), (u, v) => { const a = u * 2 * Math.PI, b = (v - 0.5) * Math.PI; return [c[0] + r * Math.cos(b) * Math.cos(a), c[1] + r * Math.cos(b) * Math.sin(a), c[2] + r * Math.sin(b)]; }); return { mesh: m, lines: isoLines(m, Math.max(3, Math.round(res / 6))), lineAlpha: 0.35, opacity: o.opacity == null ? 0.8 : +o.opacity }; },
    torus(o, k, n, res) { const c = v3(o.at), R1 = (o.r == null ? 1.2 : +o.r) * k, r2 = (o.tube == null ? 0.4 : +o.tube) * k, m = grid(res, Math.round(res / 2), (u, v) => { const a = u * 2 * Math.PI, b = v * 2 * Math.PI; return [c[0] + (R1 + r2 * Math.cos(b)) * Math.cos(a), c[1] + (R1 + r2 * Math.cos(b)) * Math.sin(a), c[2] + r2 * Math.sin(b)]; }); return { mesh: m, lines: isoLines(m, Math.max(3, Math.round(res / 6))), lineAlpha: 0.35, opacity: o.opacity == null ? 0.8 : +o.opacity }; },
    cylinder(o, k, n, res) { const c = v3(o.at), r = o.r == null ? 0.8 : +o.r, h = (o.h == null ? 2 : +o.h) * k, r2 = o.type === 'cone' ? 0 : (o.r2 == null ? r : +o.r2), m = grid(res, 2, (u, v) => { const a = u * 2 * Math.PI, rr = r + (r2 - r) * v; return [c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a), c[2] + h * v]; }); const ring = (z, rr) => { const l = []; for (let i = 0; i <= res; i++) { const a = i / res * 2 * Math.PI; l.push([c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a), c[2] + z]); } return l; }; return { mesh: m, lines: [ring(0, r), ring(h, Math.max(0.001, r2)), [[c[0] + r, c[1], c[2]], [c[0] + r2, c[1], c[2] + h]], [[c[0] - r, c[1], c[2]], [c[0] - r2, c[1], c[2] + h]]], lineAlpha: 0.8, opacity: o.opacity == null ? 0.7 : +o.opacity }; },
    box(o, k) { const c = v3(o.at), s = (Array.isArray(o.size) ? o.size : [o.size || 1.5, o.size || 1.5, o.size || 1.5]).map(q => q * k / 2), P = [], idx = [0, 1, 2, 2, 1, 3, 4, 6, 5, 5, 6, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 6, 3, 7, 0, 2, 4, 4, 2, 6, 1, 5, 3, 3, 5, 7]; for (let i = 0; i < 8; i++) P.push([c[0] + (i & 1 ? s[0] : -s[0]), c[1] + (i & 2 ? s[1] : -s[1]), c[2] + (i & 4 ? s[2] : -s[2])]); const pos = new Float32Array(24); P.forEach((p, i) => pos.set(p, i * 3)); const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]; return { mesh: { pos, idx, flat: true }, lines: E.map(e => [P[e[0]], P[e[1]]]), lineAlpha: 0.9, opacity: o.opacity == null ? 0.55 : +o.opacity }; },
    vector(o, k) { const a = v3(o.from), b = v3(o.to, [1, 1, 1]), e = a.map((q, i) => q + (b[i] - q) * k); return { lines: [[a, e]], arrow: k > 0.05 ? [a, e] : null, lineAlpha: 1, lw: 2.6, labels: o.label && k > 0.6 ? [{ at: e, text: o.label }] : [] }; },
    line(o, k) { const a = v3(o.from), b = v3(o.to, [1, 0, 0]); return { lines: [[a, a.map((q, i) => q + (b[i] - q) * k)]], lineAlpha: 1, dash: o.dash ? [5, 5] : null }; },
    point(o, k) { return { dots: k > 0.3 ? [v3(o.at)] : [], labels: o.label && k > 0.6 ? [{ at: v3(o.at), text: o.label }] : [] }; },
    curve(o, k, n, res) { const r = o.range || [0, 6.283], fs = o._fs || (o._fs = U.arr(o.fn || ['cos(t)', 'sin(t)', 't/3']).map(s => fnOf(s, n))), N = res * 5, l = []; for (let i = 0; i <= Math.round(N * k); i++) { const t = r[0] + (r[1] - r[0]) * i / N; l.push([fs[0]({ t, x: t }) || 0, fs[1] ? fs[1]({ t, x: t }) || 0 : 0, fs[2] ? fs[2]({ t, x: t }) || 0 : 0]); } return { lines: l.length > 1 ? [l] : [], lineAlpha: 1, lw: 2.6 }; },
    field(o, k, n) {                /* 向量場：格點上的小箭頭 */
      const R = n.R3 * 0.85, N = Math.max(2, Math.min(5, +o.n || 4)), fs = o._fs || (o._fs = U.arr(o.fn || ['-y', 'x', '0']).map(s => fnOf(s, n))), out = [], arrows = []; let mx = 1e-6; const raw = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let l = 0; l < (o.flat ? 1 : N); l++) { const p = { x: -R + 2 * R * i / (N - 1), y: -R + 2 * R * j / (N - 1), z: o.flat ? 0 : -R + 2 * R * l / (N - 1) }, v = [fs[0](p) || 0, fs[1] ? fs[1](p) || 0 : 0, fs[2] ? fs[2](p) || 0 : 0], m = Math.hypot(v[0], v[1], v[2]); mx = Math.max(mx, m); raw.push([p, v]); }
      const sc = 2 * R / (N - 1) * 0.8 / mx * k; raw.forEach(([p, v]) => { const a = [p.x, p.y, p.z], b = [p.x + v[0] * sc, p.y + v[1] * sc, p.z + v[2] * sc]; out.push([a, b]); if (Math.hypot(v[0], v[1], v[2]) * sc > 0.08) arrows.push([a, b]); });
      return { lines: out, arrows, lineAlpha: 0.9, lw: 1.5, head: 5 };
    }
  };
  B.cone = B.cylinder;
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  K.objects3d = Object.keys(B);

  A('space3d', {
    subject: '3d', space: 'flow', grow: true, fullDirty: false,
    doc: '3D 視窗：可以用手指／滑鼠拖曳旋轉、兩指或滾輪縮放。裡面放 objects。座標 z 朝上。有 Three.js 時畫出光影曲面，沒有時自動改用線框投影。動作：orbit（轉視角）、grow（讓某個物件長出來／旋轉體掃出來）',
    props: {
      objects: "物件陣列，每個 {id, type, color, …}。type：surface {fn:'sin(x)*cos(y)', x:[-3,3], y:[-3,3]}｜revolve {fn:'sqrt(x)', range:[0,4], axis:'x'}（旋轉體）｜plane {normal:[1,1,1], d:0}｜vector {from:[0,0,0], to:[1,2,1], label:'$\\\\vec v$'}｜point {at:[1,1,1], label}｜line {from, to}｜curve {fn:['cos(t)','sin(t)','t/3'], range:[0,12]}｜field {fn:['-y','x','0'], n:4}｜sphere {at, r}｜box {at, size}｜cylinder {at, r, h}｜cone {at, r, h}｜torus {r, tube}。物件加 k:0 表示一開始還沒長出來（之後用 grow）",
      range: '座標範圍（±多少，預設 3）', yaw: '水平視角（度，預設 35）', pitch: '俯視角（度，預設 22）', zoom: '縮放（預設 1）', axes: 'false 不畫座標軸', w: '寬（px，預設自動）', ratio: '高寬比（預設 0.72）', name: '下方名稱'
    },
    state(n) { const s = n.spec, st = { yaw: s.yaw == null ? 35 : +s.yaw, pitch: s.pitch == null ? 22 : +s.pitch, zoom: s.zoom == null ? 1 : +s.zoom }; U.arr(s.objects).forEach((o, i) => { st['k' + i] = o && o.k != null ? +o.k : 1; }); return st; },
    init(n, R) {
      const s = n.spec, S = R.S, maxW = isFinite(n.maxW) ? n.maxW : R.W * 0.9;
      const ratio = +s.ratio || 0.72; n.w3 = Math.min(maxW, +s.w || Math.max(S * 20, R.H * 0.68 / ratio)); n.h3 = n.w3 * ratio; n.R3 = +s.range || 3; n.S3 = S;
      n.objs = U.arr(s.objects).filter(o => o && typeof o === 'object').map((o, i) => { if (!B[o.type]) n.scene.warn('space3d「' + n.id + '」沒有「' + o.type + '」這種物件（可用：' + K.objects3d.join('、') + '）'); return o; });
      n.tb = s.name ? R.text(String(s.name), { size: S * 0.85 }) : null;
      n.lab = {}; n.axl = ['x', 'y', 'z'].map(c => R.text('$' + c + '$', { size: S * 0.8 }));
      n.bx = [0, 0, n.w3, n.h3 + (n.tb ? n.tb.h + S * 0.3 : 0)]; n.user = n.user || { yaw: 0, pitch: 0, zoom: 1 }; n.geoKey = null;
      if (!root.THREE && K.threeUrl && K.use3d) K.load3d().catch(() => {});
    },
    box: n => n.bx,
    reveal: () => 1.4,
    readState(n) { return { 視角: [Math.round(n.st.yaw + n.user.yaw), Math.round(n.st.pitch + n.user.pitch)], 物件: n.objs.map((o, i) => (o.id || o.type + i) + '（' + o.type + (o.fn ? ' ' + JSON.stringify(o.fn) : '') + '）' + (n.st['k' + i] < 0.02 ? '還沒出現' : n.st['k' + i] < 0.98 ? '出現到 ' + Math.round(n.st['k' + i] * 100) + '%' : '')), 繪圖: root.THREE && GL && !glFailed ? 'Three.js' : '線框備援' }; },
    /* 拖曳旋轉／縮放（Player 會把指標事件轉進來；座標是演員框內的 px） */
    pointer(n, type, x, y, ev) {
      if (type === 'down') { if (x < 0 || y < 0 || x > n.w3 || y > n.h3) return false; n.drag = { x, y, yaw: n.user.yaw, pitch: n.user.pitch }; return true; }
      if (type === 'move' && n.drag) { n.user.yaw = n.drag.yaw - (x - n.drag.x) * 0.5; n.user.pitch = U.clamp(n.drag.pitch + (y - n.drag.y) * 0.4, -89 - n.st.pitch, 89 - n.st.pitch); return true; }
      if (type === 'up') { const d = !!n.drag; n.drag = null; return d; }
      if (type === 'zoom') { if (x < 0 || y < 0 || x > n.w3 || y > n.h3) return false; n.user.zoom = U.clamp(n.user.zoom * ev, 0.4, 4); return true; }
      if (type === 'reset') { n.user = { yaw: 0, pitch: 0, zoom: 1 }; return true; }
      return false;
    },
    dispose(n) { if (n.t3) { n.t3.meshes.forEach(m => { if (m) { m.geometry.dispose(); m.material.dispose(); } }); n.t3 = null; } n.img = null; },
    draw(n, pen) {
      const st = n.st, T = pen.T, Q = pen.Q, ctx = pen.ctx, w = n.w3, h = n.h3, S = n.S3;
      const yaw = (st.yaw + n.user.yaw) * RAD, pit = (st.pitch + n.user.pitch) * RAD, zoom = st.zoom * n.user.zoom, sc = Math.min(w, h) / 2 / (n.R3 * 1.27) * zoom, cx = w / 2, cy = h / 2;
      const d = [Math.cos(pit) * Math.cos(yaw), Math.cos(pit) * Math.sin(yaw), Math.sin(pit)], rt = [-Math.sin(yaw), Math.cos(yaw), 0], up = [-Math.sin(pit) * Math.cos(yaw), -Math.sin(pit) * Math.sin(yaw), Math.cos(pit)];
      const P = p => [cx + (p[0] * rt[0] + p[1] * rt[1]) * sc, cy - (p[0] * up[0] + p[1] * up[1] + p[2] * up[2]) * sc, p[0] * d[0] + p[1] * d[1] + p[2] * d[2]];
      const res = RES[Q.name] || 26, rev = U.clamp(st.p, 0, 1);
      /* 幾何：進度 k 有變才重建 */
      const ks = n.objs.map((o, i) => +(U.clamp(st['k' + i] == null ? 1 : st['k' + i], 0, 1) * K.easeOf('out')(U.clamp(rev * 1.3 - 0.15 * Math.min(i, 2), 0, 1))).toFixed(3));
      if (!n.geo || n.geoRes !== res) { n.geo = []; n.geoK = []; n.geoRes = res; }
      const changed = [];
      n.objs.forEach((o, i) => { if (n.geoK[i] !== ks[i] || !n.geo[i]) { n.geo[i] = B[o.type] && ks[i] > 0.001 ? B[o.type](o, ks[i], n, res) : {}; n.geoK[i] = ks[i]; changed.push(i); } });
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      const colOf = (o, i) => pen.col(o.color || ['blue', 'teal', 'gold', 'purple', 'green', 'red'][i % 6]);
      /* --- 曲面／實體：Three.js 或畫家演算法 --- */
      const hasMesh = n.geo.some(g => g.mesh);
      const dpr = Math.min(pen.dpr || 1, Q.dpr || 1), gl = hasMesh ? renderer(Math.round(w * dpr), Math.round(h * dpr)) : null;
      if (gl) {
        const T3 = root.THREE;
        if (!n.t3) { const scn = new T3.Scene(), cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0.1, 500), key = new T3.DirectionalLight(0xffffff, 1.5), amb = new T3.HemisphereLight(0xffffff, 0x555566, 1.25); scn.add(amb); scn.add(key); cam.up.set(0, 0, 1); n.t3 = { scn, cam, key, meshes: [] }; changed.length = 0; n.objs.forEach((o, i) => changed.push(i)); }
        const t3 = n.t3;
        changed.forEach(i => {
          const g = n.geo[i], old = t3.meshes[i]; if (old) { t3.scn.remove(old); old.geometry.dispose(); old.material.dispose(); t3.meshes[i] = null; }
          if (!g || !g.mesh) return;
          const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(g.mesh.pos, 3)); geo.setIndex(g.mesh.idx); geo.computeVertexNormals();
          const mat = new T3.MeshPhongMaterial({ color: new T3.Color(colOf(n.objs[i], i)), transparent: g.opacity < 0.999, opacity: g.opacity, side: T3.DoubleSide, shininess: 55, specular: new T3.Color(0x444444), flatShading: !!g.mesh.flat, depthWrite: g.opacity > 0.75 });
          const m = new T3.Mesh(geo, mat); t3.scn.add(m); t3.meshes[i] = m;
        });
        const key3 = [yaw, pit, zoom, w, h, dpr, ks.join(','), T.bg].join('|');
        if (n.imgKey !== key3 || !n.img) {
          const cam = t3.cam, hw = w / 2 / sc, hh = h / 2 / sc; cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.position.set(d[0] * 60, d[1] * 60, d[2] * 60); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
          t3.key.position.set(d[0] * 2 + rt[0] * 1.5 + up[0] * 2.5, d[1] * 2 + rt[1] * 1.5 + up[1] * 2.5, d[2] * 2 + up[2] * 2.5);
          gl.render(t3.scn, cam);
          if (!n.img) n.img = document.createElement('canvas'); const iw = Math.round(w * dpr), ih = Math.round(h * dpr); if (n.img.width !== iw || n.img.height !== ih) { n.img.width = iw; n.img.height = ih; }
          const ic = n.img.getContext('2d'); ic.clearRect(0, 0, iw, ih); ic.drawImage(gl.domElement, 0, 0); n.imgKey = key3; n.renders = (n.renders | 0) + 1;
        }
        ctx.drawImage(n.img, 0, 0, w, h); n.mode = 'three';
      } else if (hasMesh) {
        /* 備援：三角形由遠到近畫（畫家演算法），用法向量算明暗 */
        const tris = [], L = [d[0] * 0.5 + up[0] * 0.75 + rt[0] * 0.4, d[1] * 0.5 + up[1] * 0.75 + rt[1] * 0.4, d[2] * 0.5 + up[2] * 0.75], Ll = Math.hypot(L[0], L[1], L[2]);
        n.geo.forEach((g, gi) => { if (!g.mesh) return; const pos = g.mesh.pos, idx = g.mesh.idx, pp = []; for (let i = 0; i < pos.length; i += 3) pp.push(P([pos[i], pos[i + 1], pos[i + 2]])); for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2], ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2], e1 = [pos[b * 3] - ax, pos[b * 3 + 1] - ay, pos[b * 3 + 2] - az], e2 = [pos[c * 3] - ax, pos[c * 3 + 1] - ay, pos[c * 3 + 2] - az], nr = cross(e1, e2), nl = Math.hypot(nr[0], nr[1], nr[2]) || 1; tris.push({ z: pp[a][2] + pp[b][2] + pp[c][2], a: pp[a], b: pp[b], c: pp[c], sh: Math.abs(nr[0] * L[0] + nr[1] * L[1] + nr[2] * L[2]) / nl / Ll, gi }); } });
        tris.sort((p, q) => p.z - q.z); const a0 = ctx.globalAlpha;
        for (const t of tris) { const g = n.geo[t.gi], col = colOf(n.objs[t.gi], t.gi); ctx.globalAlpha = a0 * g.opacity * 0.9; ctx.fillStyle = K.mix(K.mix(T.bg, col, 0.45), col, 0.25 + 0.75 * t.sh); ctx.beginPath(); ctx.moveTo(t.a[0], t.a[1]); ctx.lineTo(t.b[0], t.b[1]); ctx.lineTo(t.c[0], t.c[1]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6; ctx.stroke(); }
        ctx.globalAlpha = a0; n.mode = 'fallback';
      } else n.mode = 'lines';
      /* --- 座標軸、線、箭頭、點、標籤：一律用引擎的畫筆（跟 2D 演員同一種筆觸） --- */
      const a0 = ctx.globalAlpha, R3 = n.R3;
      const line = (pts, style) => { if (pts.length < 2) return; const q = pts.map(P); pen.part(G.poly(q.map(p => [p[0], p[1]])), style); };
      const axSeg = [], placed = [];
      if (n.spec.axes !== false) { const ax = [[R3 * 1.12, 0, 0], [0, R3 * 1.12, 0], [0, 0, R3 * 1.12]]; ax.forEach((e, i) => { const a = P(e.map(q => -q * 0.9)), b = P(e); axSeg.push([a[0], a[1], b[0], b[1]]); ctx.globalAlpha = a0 * 0.75 * rev; pen.arrow(a[0], a[1], b[0], b[1], { stroke: 'grey', lw: 1.3, head: 6, glow: false }); ctx.globalAlpha = a0 * rev; pen.text(n.axl[i], b[0] + (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1] || 1e-6) * S * 0.6, b[1] + (b[1] - a[1]) / Math.hypot(b[0] - a[0] || 1e-6, b[1] - a[1]) * S * 0.6, { color: 'grey' }); }); }
      n.geo.forEach((g, i) => {
        const o = n.objs[i], col = o.color || ['blue', 'teal', 'gold', 'purple', 'green', 'red'][i % 6];
        if (g.lines) { ctx.globalAlpha = a0 * (g.lineAlpha == null ? 1 : g.lineAlpha); g.lines.forEach(l => line(l, { stroke: g.mesh && !g.strong ? 'ink' : col, lw: g.lw || (g.mesh ? 0.9 : 2), dash: g.dash, glow: !g.mesh })); }
        ctx.globalAlpha = a0;
        const heads = g.arrows || (g.arrow ? [g.arrow] : []); heads.forEach(ar => { const a = P(ar[0]), b = P(ar[1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 4) { const an = Math.atan2(b[1] - a[1], b[0] - a[0]), hd = g.head || 9; pen.part(G.poly([[b[0], b[1]], [b[0] - hd * Math.cos(an - 0.4), b[1] - hd * Math.sin(an - 0.4)], [b[0] - hd * Math.cos(an + 0.4), b[1] - hd * Math.sin(an + 0.4)]], true), { fill: col, stroke: col, lw: 1, glow: false }); } });
        (g.dots || []).forEach(p => { const q = P(p); pen.part(G.circle(q[0], q[1], S * 0.22), { fill: col, stroke: col, lw: 1 }); });
        /* 標籤在四個角落裡挑一個：離座標軸線最遠、不壓到已經放好的標籤 */
        (g.labels || []).forEach(lb => {
          const key = i + '|' + lb.text, tb = n.lab[key] || (n.lab[key] = n.R.text(String(lb.text), { size: S * 0.85 })), q = P(lb.at); let best = null, bs = -1e9;
          for (const [sx, sy] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
            const x = U.clamp(q[0] + sx * (tb.w / 2 + S * 0.45), tb.w / 2, w - tb.w / 2), y = U.clamp(q[1] + sy * (tb.h / 2 + S * 0.3), tb.h / 2, h - tb.h / 2), r = [x - tb.w / 2, y - tb.h / 2, x + tb.w / 2, y + tb.h / 2]; let sc2 = sy < 0 ? 2 : 0;
            for (const sg of axSeg) { for (let k = 0; k <= 8; k++) { const px = sg[0] + (sg[2] - sg[0]) * k / 8, py = sg[1] + (sg[3] - sg[1]) * k / 8; if (px > r[0] - 3 && px < r[2] + 3 && py > r[1] - 3 && py < r[3] + 3) sc2 -= 12; } }
            for (const o2 of placed) if (r[0] < o2[2] && r[2] > o2[0] && r[1] < o2[3] && r[3] > o2[1]) sc2 -= 60;
            if (sc2 > bs) { bs = sc2; best = [x, y, r]; }
          }
          placed.push(best[2]); pen.text(tb, best[0], best[1], { color: col });
        });
      });
      ctx.restore();
      if (n.tb) pen.text(n.tb, w / 2, h + S * 0.3, { ax: 0.5, ay: 0, color: 'grey' }, 0.4, 0.8);
    }
  });

  V('orbit', { subject: '3d', doc: '轉動 3D 視角（平滑）', args: { orbit: 'space3d id', yaw: '水平轉到幾度（或用 by 轉多少度）', by: '再轉幾度（例如 360 轉一圈）', pitch: '俯視角轉到幾度', zoom: '縮放到多少', dur: '秒' },
    compile(a, C) { const n = C.node(a.orbit); if (!n || n.type !== 'space3d') return; const dur = a.dur == null ? 2.5 : +a.dur, ease = a.ease || 'inout'; if (a.by != null) C.tween(n, 'yaw', n.logic.yaw + +a.by, dur, { ease }); else if (a.yaw != null) C.tween(n, 'yaw', +a.yaw, dur, { ease }); if (a.pitch != null) C.tween(n, 'pitch', +a.pitch, dur, { ease }); if (a.zoom != null) C.tween(n, 'zoom', +a.zoom, dur, { ease }); } });
  V('grow', { subject: '3d', doc: "讓 3D 物件長出來：曲面從平面升起、旋轉體掃出來、向量伸出去。物件要先寫 k:0。寫法 'space3d的id.物件id'", args: { grow: "'視窗id.物件id'（物件沒有 id 就用它的順序 0、1、2…）", to: '長到多少（0~1，預設 1）', dur: '秒' },
    compile(a, C) {
      const ref = String(a.grow), i = ref.indexOf('.'), n = C.node(i > 0 ? ref.slice(0, i) : ref); if (!n || n.type !== 'space3d') return; const key = i > 0 ? ref.slice(i + 1) : '0', objs = U.arr(n.spec.objects);
      let oi = objs.findIndex(o => o && String(o.id) === key); if (oi < 0 && /^\d+$/.test(key)) oi = +key; if (oi < 0 || !objs[oi]) { C.warn('grow：「' + n.id + '」裡沒有物件「' + key + '」'); return; }
      C.tween(n, 'k' + oi, a.to == null ? 1 : +a.to, a.dur == null ? 2.5 : +a.dur, { ease: a.ease || 'inout' });
    } });
})(Kinema);

/* Kinema — describe：給操作者（Sonnet／Opus／Gemini）的介面
   catalog()   所有演員與動作的清單（機器可讀）
   describe()  同一份清單的文字版，可直接放進系統提示
   validate()  先檢查場景：打錯的名稱、找不到的 id、超出版面、文字重疊 → 回傳看得懂的訊息讓模型自己修
   toolSchema() 給 function calling 用的工具宣告 */
(function (K) {
  'use strict';
  const COMMON = { id: '名稱（動作用它指定演員）', type: '演員種類', at: '[x,y] 世界座標', color: '主題色名：ink blue yellow green red teal gold purple grey（或 accent）', label: '標籤文字（位置由引擎決定，會避開其他東西）', labelAt: "強制標籤方位：'N' 'S' 'E' 'W' 'NE' 'NW' 'SE' 'SW'", labelColor: '標籤顏色', in: "'side'（側欄）｜'stage'（舞台）", show: 'false：開場先不出現，之後用 show 動作叫出來', hidden: '同 show:false', z: '前後順序', scale: '倍率', rot: '旋轉角度', opacity: '不透明度', size: '字級倍率', anchor: '對齊錨點', how: "進場方式 'write'｜'fade'｜'pop'" };
  const VCOMMON = { delay: '延後幾秒開始', dur: '秒', ease: '緩動' };
  const SUBJECTS = { common: '通用', calculus: '微積分', physics: '物理', logic: '數位邏輯', cs: '計概／程式', linalg: '線性代數', '3d': '立體（3D）' };
  K.subjects = SUBJECTS;

  K.catalog = function (subject) {
    /* subject 可以是一科（字串）或好幾科（陣列，學科元件包按需載入用）；通用演員一律包含 */
    const subs = subject == null || subject === '' ? null : [].concat(subject);
    const pick = d => !d.internal && (!subs || subs.includes(d.subject || 'common') || d.subject === 'common' || !d.subject || (d.also || []).some(x => subs.includes(x)));
    const actors = {}, verbs = {};
    Object.keys(K.actors).forEach(k => { const d = K.actors[k]; if (pick(d)) actors[k] = { subject: d.subject || 'common', doc: d.doc || '', props: d.props || {}, layout: d.space === 'flow' ? 'auto' : 'world' }; });
    Object.keys(K.verbs).forEach(k => { const d = K.verbs[k]; if (pick(d)) verbs[k] = { subject: d.subject || 'common', doc: d.doc || '', args: d.args || {} }; });
    return { version: K.version, actors, verbs, colors: K.colorNames, eases: Object.keys(K.ease) };
  };

  /* 文字版速查表（可放進系統提示；subject 可只取某一科＋通用，省 token） */
  K.describe = function (subject) {
    const c = K.catalog(subject), out = [];
    out.push('# Kinema 場景格式', '{ "title": "標題", "actors": [ {演員}, … ], "steps": [ { "caption": "字幕", "do": [ {動作}, … ] }, … ] }',
      '- 演員沒給 at 的圖表類（text、table、array…）由引擎自動排版；世界類（火車、座標軸…）用世界座標，鏡頭自動取景。',
      '- 沒被 show 點名的演員開場自動依序進場；要晚點出現就寫 "show": false，再用 {"show":"id"}。',
      '- 同一步的動作同時進行（自動錯開 0.14 秒）；步驟加 "seq": true 則一個接一個。步驟加 "wait":"cue" 會停住等 player.next()。',
      '- 顏色只能用色名：' + c.colors.join(' ') + '、accent。文字可用 $TeX$ 與 **強調**。', '');
    /* 學科元件包的用法提示（只放挑中的包） */
    const subs2 = subject == null ? Object.keys(K.packs || {}) : [].concat(subject);
    const tips = subs2.map(id => K.packs && K.packs[id] && K.packs[id].tip ? '- ' + K.packs[id].name + '：' + K.packs[id].tip : '').filter(Boolean);
    if (tips.length) out.push('## 學科元件包提示', ...tips, '');
    /* 學科表裡沒有的 subject 也要列出來（歸到「其他」），不能因為少登記一個學科就讓整組演員從說明書消失 */
    const bySub = (obj, title, fmt) => { const subs = Object.keys(SUBJECTS); Object.keys(K.packs || {}).forEach(k => { if (!subs.includes(k)) subs.push(k); }); Object.keys(obj).forEach(k => { const sb = obj[k].subject; if (!subs.includes(sb)) subs.push(sb); }); subs.forEach(s => { const ks = Object.keys(obj).filter(k => obj[k].subject === s); if (!ks.length) return; out.push('## ' + title + '：' + (SUBJECTS[s] || (K.packs && K.packs[s] && K.packs[s].name) || '其他')); ks.forEach(k => out.push(fmt(k, obj[k]))); out.push(''); }); };
    bySub(c.actors, '演員', (k, d) => '- **' + k + '**（' + (d.layout === 'auto' ? '自動排版' : '世界座標') + '）' + d.doc + '\n  ' + Object.keys(d.props).map(p => p + ': ' + d.props[p]).join('；'));
    bySub(c.verbs, '動作', (k, d) => '- **' + k + '** ' + d.doc + '\n  ' + Object.keys(d.args).map(p => p + ': ' + d.args[p]).join('；'));
    return out.join('\n');
  };

  const near = (w, list) => { let best = null, bd = 3; list.forEach(k => { const a = w.toLowerCase(), b = k.toLowerCase(); if (b.startsWith(a) || a.startsWith(b)) { best = k; bd = 0; return; } let d = Math.abs(a.length - b.length); for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) d++; if (d < bd) { bd = d; best = k; } }); return best; };

  /* validate(spec, {width, height}) → { ok, errors:[…], warnings:[…] }
     errors：一定要修（打錯種類、id 不存在、出界、文字重疊）；warnings：建議修（未知屬性、內容太擠、標籤蓋到東西） */
  K.validate = function (spec, o) {
    o = o || {}; const errors = [], warnings = [];
    if (!spec || typeof spec !== 'object') return { ok: false, errors: ['場景必須是物件 {title, actors, steps}'], warnings };
    try { if (K.hoistSets) K.hoistSets(spec); } catch (e) { }   /* 先做和 Scene 一樣的整理（hl 動作、設定變版本、示意圖不吃 at） */
    if (!Array.isArray(spec.actors) || !spec.actors.length) errors.push('actors 必須是非空陣列');
    const ids = new Set(), types = Object.keys(K.actors).filter(k => !K.actors[k].internal), verbs = Object.keys(K.verbs);
    (spec.actors || []).forEach((a, i) => {
      if (!a || typeof a !== 'object') { errors.push('actors[' + i + '] 不是物件'); return; }
      const t = a.type || 'text', d = K.actors[t];
      if (!d) { const s = near(String(t), types); errors.push('actors[' + i + ']：沒有「' + t + '」這種演員' + (s ? '，是不是 ' + s + '？' : '')); return; }
      if (a.id != null) { if (ids.has(a.id)) errors.push('演員 id 重複：' + a.id); ids.add(a.id); }
      Object.keys(a).forEach(k => { if (k !== '__vars' && !(k in COMMON) && !(d.props && k in d.props)) { const s = near(k, Object.keys(d.props || {}).concat(Object.keys(COMMON))); warnings.push('演員「' + (a.id || t) + '」（' + t + '）沒有屬性 ' + k + (s ? '，是不是 ' + s + '？' : '') + '（會被忽略）'); } });
      if (a.color && !/^#|^rgb/.test(a.color) && !K.colorNames.includes(String(a.color).toLowerCase()) && !['accent', 'accent2', 'white', 'black', 'muted', 'gray', 'orange', 'pink', 'cyan'].includes(String(a.color).toLowerCase())) warnings.push('演員「' + (a.id || t) + '」的顏色「' + a.color + '」不是主題色名（會用墨色）');
    });
    (spec.steps || []).forEach((s, si) => {
      if (!s || typeof s !== 'object') { errors.push('steps[' + si + '] 不是物件'); return; }
      (Array.isArray(s.do) ? s.do : s.do ? [s.do] : []).forEach((a, ai) => {
        if (!a || typeof a !== 'object') { errors.push('steps[' + si + '].do[' + ai + '] 不是物件'); return; }
        const v = Object.keys(a).find(k => K.verbs[k]);
        if (!v) { const k0 = Object.keys(a)[0] || '', s2 = near(k0, verbs); errors.push('steps[' + si + '].do[' + ai + ']：看不懂的動作 ' + JSON.stringify(a).slice(0, 60) + (s2 ? '，是不是 ' + s2 + '？' : '')); return; }
        const d = K.verbs[v];
        Object.keys(a).forEach(k => { if (k !== v && !(k in VCOMMON) && !(d.args && k in d.args) && v !== 'set') warnings.push('steps[' + si + '] 的 ' + v + ' 動作沒有參數 ' + k + '（會被忽略）'); });
      });
    });
    if (errors.length) return { ok: false, errors, warnings };
    /* 實際建一次場景並排版：出界、重疊、找不到 id 等問題都在這裡抓 */
    try {
      const T = K.resolveTheme(o.theme || 'deep'), sc = new K.Scene(JSON.parse(JSON.stringify(spec)), { T, Q: K.tiers.high, inset: o.inset });
      sc.layout(o.width || 900, o.height || 560); const rep = sc.report;
      sc.warnings.forEach(w => (/找不到|沒有|看不懂|不存在|追不上|已經空了/.test(w) ? errors : warnings).push(w));
      rep.errors.forEach(e => errors.push(e)); rep.soft.forEach(e => warnings.push(e));
      return { ok: !errors.length, errors, warnings, duration: +sc.duration.toFixed(2), steps: sc.steps.map(s => ({ start: +s.t0.toFixed(2), end: +s.t2.toFixed(2) })) };
    } catch (e) { errors.push("Couldn't build the scene: " + (e && e.message || e)); return { ok: false, errors, warnings }; }
  };

  /* function calling 用的工具宣告（Gemini／Claude 都吃這種 JSON Schema） */
  K.toolSchema = function (subject) {
    return {
      name: 'animate',
      description: '在畫板上播放一段講解動畫。你只要決定「有哪些東西、發生什麼事」；長相、排版、配色、不重疊、動作手感都由引擎處理。\n' + K.describe(subject),
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: '標題（短）' },
          actors: { type: 'array', description: '畫面上的東西', items: { type: 'object', properties: { id: { type: 'string' }, type: { type: 'string', enum: Object.keys(K.catalog(subject).actors) } }, required: ['type'] } },
          steps: { type: 'array', description: '依序發生的事', items: { type: 'object', properties: { caption: { type: 'string', description: '這一步的字幕（一句話）' }, do: { type: 'array', items: { type: 'object' } }, seq: { type: 'boolean' }, hold: { type: 'number' }, wait: { type: 'string' } } } }
        },
        required: ['actors']
      }
    };
  };
})(Kinema);

/* Kinema — inspect：讓模型「看得到畫面」並且「照使用者說的改」
   1. player.snapshot()        → 目前畫面上實際畫了什麼（機器可讀）
      player.snapshotText()    → 同樣內容的精簡文字版，直接貼給模型
   2. Kinema.patch(spec, ops)  → 依 id 局部修改場景（改字、改色、移動、增刪演員、加步驟），回傳新場景
      player.patch(ops)        → 套用到正在播的畫面：不重來、不閃，回傳 {ok, errors, snapshot}
   操作（ops 陣列裡的每一項）：
     {"set":"id", "text":"新字", "color":"red", "at":[1,2], …任何屬性; null 代表刪掉該屬性}
     {"set":"樹id.節點", "v":10, "note":"根", "color":"gold"}     ← 改演員裡的某個部位（tree／heap／pqueue）
     {"add":{id,type,…}, "before":"某id"}     {"remove":"id"}
     {"title":"新標題"}   {"caption":[步驟編號, "新字幕"]}   {"addStep":{caption, do:[…]}}   {"removeStep":步驟編號} */
(function (K) {
  'use strict';
  const U = K.util, clone = o => JSON.parse(JSON.stringify(o)), R = v => Math.round(v);

  K.patch = function (spec, ops) {
    spec = clone(spec || {}); spec.actors = spec.actors || []; spec.steps = spec.steps || [];
    const errors = [], ids = () => spec.actors.map(a => a.id), find = id => spec.actors.find(a => String(a.id) === String(id));
    const missing = id => '找不到演員「' + id + '」（畫面上有：' + ids().join('、') + '）';
    U.arr(ops).forEach((op, oi) => {
      if (!op || typeof op !== 'object') { errors.push('ops[' + oi + '] 不是物件'); return; }
      if (op.set != null) {
        const ref = String(op.set), props = Object.assign({}, op); delete props.set;
        let a = find(ref), part = null;
        if (!a) { const i = ref.indexOf('.'); if (i > 0) { a = find(ref.slice(0, i)); part = ref.slice(i + 1); } }
        if (!a) { errors.push(missing(ref)); return; }
        if (part != null) { const d = K.actors[a.type]; if (!d || !d.patchPart) { errors.push('「' + a.id + '」（' + a.type + '）不能改單一部位，請直接改它的屬性'); return; } const r = d.patchPart(a, part, props); if (r !== true) errors.push(r || '「' + a.id + '」裡找不到「' + part + '」'); return; }
        Object.keys(props).forEach(k => { if (k === 'id' || k === 'type') return; if (props[k] === null) delete a[k]; else a[k] = props[k]; });
      } else if (op.add) {
        const a = op.add; if (!a.id || !a.type) { errors.push('add 要有 id 和 type'); return; } if (find(a.id)) { errors.push('已經有演員「' + a.id + '」，要改它請用 set'); return; }
        if (!K.actors[a.type]) { errors.push('沒有「' + a.type + '」這種演員'); return; }
        const bi = op.before != null ? spec.actors.findIndex(x => String(x.id) === String(op.before)) : -1; if (bi >= 0) spec.actors.splice(bi, 0, a); else spec.actors.push(a);
      } else if (op.remove != null) {
        const id = String(op.remove), i = spec.actors.findIndex(x => String(x.id) === id); if (i < 0) { errors.push(missing(id)); return; }
        spec.actors.splice(i, 1);
        const hits = v => U.arr(v).some(x => typeof x === 'string' && (x === id || x.split('.')[0] === id));
        spec.steps.forEach(s => { if (s && s.do) s.do = U.arr(s.do).filter(a => { const k = Object.keys(a)[0]; return !(k && hits(a[k])) && !hits(a.on); }); });
        spec.actors = spec.actors.filter(x => !(typeof x.on === 'string' && x.on === id) && !(typeof x.watch === 'string' && x.watch.split('.')[0] === id));
      } else if (op.title !== undefined) { if (op.title === null) delete spec.title; else spec.title = String(op.title); }
      else if (op.caption) { const s = spec.steps[+op.caption[0]]; if (!s) errors.push('沒有第 ' + op.caption[0] + ' 步（步驟從 0 開始，共 ' + spec.steps.length + ' 步）'); else s.caption = op.caption[1]; }
      else if (op.addStep) spec.steps.push(op.addStep);
      else if (op.removeStep != null) { if (!spec.steps[+op.removeStep]) errors.push('沒有第 ' + op.removeStep + ' 步'); else spec.steps.splice(+op.removeStep, 1); }
      else errors.push('ops[' + oi + ']：看不懂 ' + JSON.stringify(op).slice(0, 60) + '（可用：set、add、remove、title、caption、addStep、removeStep）');
    });
    return { spec, errors };
  };

  const P = K.Player.prototype;
  P.patch = function (ops) {
    const r = K.patch(this.scene.spec, ops), atEnd = this.t >= this.scene.duration - 0.05, t = this.t, oldDur = this.scene.duration, added = U.arr(ops).some(o => o && o.addStep), rel = new Set(this.released), was = this.playing;
    const v = K.validate ? K.validate(r.spec) : { errors: [] };
    if (v.errors && v.errors.length) return { ok: false, errors: r.errors.concat(v.errors), snapshot: this.snapshot() };     /* 改壞了就不套用，畫面維持原樣 */
    this.load(r.spec); this.released = rel;
    if (added) { this.seek(Math.min(oldDur, this.scene.duration)); this.play(); }       /* 新步驟：從原本的結尾接著演 */
    else { this.seek(atEnd ? this.scene.duration : Math.min(t, this.scene.duration)); if (was && !atEnd) this.play(); }
    return { ok: !r.errors.length, errors: r.errors, snapshot: this.snapshot() };
  };

  P.snapshot = function () {
    const sc = this.scene, cam = sc.camAt(), steps = sc.steps, t = this.t;
    let si = -1; steps.forEach(s => { if (s.t0 <= t + 1e-6) si = s.i; });
    const rectOf = n => { const r = sc.rectOf(n, cam); return [R(r[0]), R(r[1]), R(r[2] - r[0]), R(r[3] - r[1])]; };
    const actors = sc.nodes.filter(n => !n.sys && String(n.id)[0] !== '@').map(n => {
      const vis = n.visible(), o = { id: n.id, type: n.type, visible: vis };
      if (vis) o.rect = rectOf(n);
      const props = {}; Object.keys(n.spec).forEach(k => { if (k !== 'id' && k !== 'type') props[k] = n.spec[k]; }); o.props = props;
      if (n.st.color && n.st.color !== n.spec.color) o.color = n.st.color;
      if (n.st.glow > 0.5) o.framed = n.st.gpart != null ? String(n.st.gpart) : true;
      if (vis && n.def.parts && n.space === 'flow') {
        const b = n.box(), k = n.fk * n.st.s, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, x = n.fx + n.st.dx * n.fk, y = n.fy + n.st.dy * n.fk;
        o.parts = n.def.parts(n).map(p => ({ id: p.id, kind: p.kind, rect: [R(x + (p.r[0] - cx) * k), R(y + (p.r[1] - cy) * k), R((p.r[2] - p.r[0]) * k), R((p.r[3] - p.r[1]) * k)] }));
      }
      if (vis && n.def.readState) o.state = n.def.readState(n);
      return o;
    });
    const rep = sc.report || { errors: [], soft: [] };
    return { size: [this.W, this.H], theme: this.T.name || 'auto', t: +t.toFixed(2), duration: +sc.duration.toFixed(2), playing: this.playing, step: si, steps: steps.length,
      title: sc.spec.title || null, caption: si >= 0 && sc.spec.steps[si] ? sc.spec.steps[si].caption || null : null, actors,
      problems: rep.errors.concat(rep.soft || [], sc.warnings || []), contrastFixes: sc.pen ? sc.pen.fixes | 0 : 0 };
  };
  P.snapshotText = function () {
    const s = this.snapshot(), L = [];
    L.push('畫面 ' + s.size[0] + '×' + s.size[1] + '｜第 ' + (s.step + 1) + '/' + s.steps + ' 步｜' + (s.playing ? '播放中' : '停在 ' + s.t + ' 秒') + (s.title ? '｜標題：' + s.title : '') + (s.caption ? '｜字幕：' + s.caption : ''));
    s.actors.forEach(a => {
      let line = '- ' + a.id + '（' + a.type + '）' + (a.visible ? '看得見，位置 x' + a.rect[0] + ' y' + a.rect[1] + ' 寬' + a.rect[2] + ' 高' + a.rect[3] : '還沒出現／已隱藏');
      const pj = JSON.stringify(a.props); line += '｜' + (pj.length > 260 ? pj.slice(0, 260) + '…' : pj);
      if (a.state) line += '｜現在：' + JSON.stringify(a.state);
      if (a.color) line += '｜顏色 ' + a.color; if (a.framed) line += '｜有外框' + (a.framed === true ? '' : '（' + a.framed + '）');
      L.push(line);
    });
    L.push(s.problems.length ? '問題：' + s.problems.join('；') : '版面檢查：沒有出界、沒有重疊、文字對比足夠');
    return L.join('\n');
  };
})(Kinema);

/* Kinema — 學科元件包的底層
   1. K.defPack(id, {name, keys, tip})：登記一個學科包。keys 是關鍵字（中英都可），K.pickPacks(文字) 用它挑出這堂課要給畫圖模型看的包，
      只有被挑中的包會寫進系統提示（K.describe(['concept','circuits'])），學科再多也不會變貴。
   2. K.defDiagram(type, def)：寫一個「自己排版」的示意圖演員。def.build(n, D, spec, R) 用畫圖器 D 把整張圖一次算好
      （線、形狀、文字的位置全部由程式決定），引擎只負責依序寫出來、縮放、置中。所以模型只要寫高階的描述（元件、數值、名稱），
      排版、接線、避開重疊都是程式在 0 秒內算好的。
      每個示意圖演員都支援：
        step：分段出現（D.step(k) 之後畫的東西在 {set:id, step:k} 時才出現；預設全部顯示）
        hl  ：強調某一部分（D.key('名稱') 包起來的東西，在 {set:id, hl:'名稱'} 時變成強調色）
        time：會動的圖（def.live）用 {run:id, dur:秒} 讓時間往前走
   3. 自我檢查：def.parts 回傳每段文字的外框，引擎的 audit 會檢查字有沒有互相重疊。 */
(function (K) {
  'use strict';
  const U = K.util, G = K.geom;

  /* ---------------- 學科包登記與挑選 ---------------- */
  K.packs = K.packs || {};
  K.defPack = function (id, o) { K.packs[id] = Object.assign({ id, name: id, keys: [], tip: '' }, o); };
  const norm = s => String(s || '').toLowerCase();
  /* 依關鍵字打分數：每個命中的關鍵字算一分，長的關鍵字（比較專一）多一點分 */
  /* 被更長的關鍵字整個包住的命中不算（例：「資料結構」裡的「結構」、「卡諾循環」裡的「卡諾」、「動詞」裡的「詞」） */
  K.scorePacks = function (text) {
    const t = norm(text), out = [], hits = [];
    Object.keys(K.packs).forEach(id => {
      const p = K.packs[id]; if (p.always) return;
      if ((p.neg || []).some(k => t.includes(norm(k)))) return;
      p.keys.forEach(k => { const kk = norm(k); if (!kk) return;
        if (/^[a-z0-9 ]+$/.test(kk)) { const re = new RegExp('(^|[^a-z])(' + kk.replace(/ /g, '\\s*') + ')(?=[^a-z]|$)', 'g'); let m; while ((m = re.exec(t))) { const a = m.index + m[1].length; hits.push({ id, kk, a, b: a + m[2].length }); if (re.lastIndex === m.index) re.lastIndex++; } }
        else { let i = t.indexOf(kk); while (i >= 0) { hits.push({ id, kk, a: i, b: i + kk.length }); i = t.indexOf(kk, i + 1); } } });
    });
    const keep = hits.filter(h => !hits.some(o => o.b - o.a > h.b - h.a && o.a <= h.a && o.b >= h.b));
    const sc = {}, seen = {};
    keep.forEach(h => { const u = h.id + '|' + h.kk; if (seen[u]) return; seen[u] = 1; sc[h.id] = (sc[h.id] || 0) + 1 + Math.min(2, h.kk.length / 4); });
    Object.keys(sc).forEach(id => out.push({ id, score: +sc[id].toFixed(2) }));
    return out.sort((a, b) => b.score - a.score);
  };
  /* 挑出最相關的幾個包（預設最多 3 個）。prefer：上一張圖用的包，同分時優先（同一堂課不會跳來跳去） */
  K.pickPacks = function (text, o) {
    o = o || {}; const max = o.max || 3, sc = K.scorePacks(text);
    if (o.prefer) [].concat(o.prefer).forEach(id => { const e = sc.find(x => x.id === id); if (e) e.score += 0.5; else if (K.packs[id] && o.sticky !== false) sc.push({ id, score: 0.4 }); });
    sc.sort((a, b) => b.score - a.score);
    const top = sc.length ? sc[0].score : 0;
    return sc.filter(x => x.score >= Math.min(1, top * 0.34)).slice(0, max).map(x => x.id);
  };
  K.packList = () => Object.keys(K.packs).map(id => ({ id, name: K.packs[id].name, actors: Object.keys(K.actors).filter(k => K.actors[k].subject === id), verbs: Object.keys(K.verbs).filter(k => K.verbs[k].subject === id) }));

  /* ---------------- 畫圖器：把一張示意圖拆成一串「圖元」 ---------------- */
  class Dia {
    constructor(R) { this.R = R; this.S = R.S; this.L = []; this.g = 0; this.sk = 0; this.k = null; }
    stage() { this.g++; return this; }               /* 之後的東西晚一點才寫出來（書寫順序） */
    step(k) { this.sk = k; return this; }             /* 之後的東西屬於第 k 段（{set:id, step:k} 時才出現） */
    key(k, fn) { const o = this.k; this.k = k == null ? null : String(k); if (fn) { fn(); this.k = o; } return this; }
    add(kind, sh, st, ex) { const o = Object.assign({ kind, sh, st: st || {}, g: this.g, s: this.sk, k: this.k }, ex); this.L.push(o); return o; }
    line(x1, y1, x2, y2, st) { return this.add('line', G.line(x1, y1, x2, y2), st, { pts: [[x1, y1], [x2, y2]] }); }
    poly(pts, closed, st) { return this.add('poly', G.poly(pts, closed), st, { pts: closed ? pts.concat([pts[0]]) : pts }); }
    rect(x, y, w, h, r, st) { return this.add('rect', G.rect(x, y, w, h, r), st, { pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]] }); }
    circle(cx, cy, r, st) { return this.add('circle', G.circle(cx, cy, r), st, { circ: [cx, cy, r] }); }
    ellipse(cx, cy, rx, ry, st) { const pts = []; for (let k = 0; k <= 36; k++) pts.push([cx + rx * Math.cos(k / 36 * 6.2832), cy + ry * Math.sin(k / 36 * 6.2832)]); return this.add('ellipse', G.ellipse(cx, cy, rx, ry), st, { pts }); }
    arc(cx, cy, r, a0, a1, st) { const pts = []; for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return this.add('arc', G.arc(cx, cy, r, a0, a1), st, { pts }); }
    curve(pts, st, closed) { /* 平滑曲線（穿過每個點） */
      const p = new Path2D(); let len = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const P = closed ? pts.concat(pts.slice(0, 2)) : pts;
      p.moveTo(P[0][0], P[0][1]);
      for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c; p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); len += Math.hypot(c[0] - b[0], c[1] - b[1]); }
      P.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      return this.add('curve', { p2d: p, len: len * 1.05 || 1, box: [x0, y0, x1, y1] }, st, { pts: P });
    }
    arrow(x1, y1, x2, y2, st) { return this.add('arrow', null, st, { a: [x1, y1, x2, y2], pts: [[x1, y1], [x2, y2]], sh: { box: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)] } }); }
    /* SVG path：以 (x,y) 為左上角、縮放 k 倍 */
    path(d, x, y, k, st) { const s0 = G.d(String(d)), M = new DOMMatrix([k, 0, 0, k, x, y]), p = new Path2D(); p.addPath(s0.p2d, M); const b = s0.box; return this.add('path', { p2d: p, len: s0.len * k, box: [x + b[0] * k, y + b[1] * k, x + b[2] * k, y + b[3] * k] }, st); }
    dot(x, y, r, c) { return this.add('circle', G.circle(x, y, r), { f: c || 'accent', fa: 1, c: null }, { circ: [x, y, r], solid: true }); }
    /* 文字：回傳外框 [x0,y0,x1,y1]。o：size（字級倍率）、ax/ay（對齊 0~1）、c（色名）、weight、maxW、bg（底下墊背景色，蓋住線） */
    text(str, x, y, o) {
      o = o || {}; const tb = this.R.text(String(str == null ? '' : str), { size: this.S * (o.size || 1), weight: o.weight, maxW: o.maxW, align: o.align });
      const ax = o.ax == null ? 0.5 : o.ax, ay = o.ay == null ? 0.5 : o.ay, box = [x - tb.w * ax, y - tb.h * ay, x - tb.w * ax + tb.w, y - tb.h * ay + tb.h];
      this.add('text', null, o, { tb, str: String(str), x, y, box, ax, ay, sh: { box } }); return box;
    }
    /* 目前畫面上的障礙物：文字外框、線段（看不見的、純填色的不算） */
    obstacles(skip) {
      const out = [];
      this.L.forEach(p => { if (skip && skip(p)) return; const st = p.st; if (p.kind === 'text') { out.push(p.box); return; } if (st.c === null && !st.f) return; if (st.c === null && st.f && p.kind !== 'circle') return;
        let pts = p.pts; if (p.circ) { pts = []; for (let k = 0; k <= 24; k++) pts.push([p.circ[0] + p.circ[2] * Math.cos(k / 24 * 6.2832), p.circ[1] + p.circ[2] * Math.sin(k / 24 * 6.2832)]); }
        if (!pts) return; for (let i = 1; i < pts.length; i++) out.push({ seg: [pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]] }); });
      return out;
    }
    /* 自動擺標籤：在 (x,y) 附近找一個不壓到任何已畫東西的位置（候選：o.cands，或自動產生一圈圈的方位） */
    label(str, x, y, o) {
      o = o || {}; const S = this.S, [w, h] = this.measure(str, o), r0 = o.r == null ? S * 0.35 : o.r;
      let cands = o.cands;
      if (!cands) { cands = []; const dirs = o.dirs || [[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1]]; for (let ring = 0; ring < 5; ring++) dirs.forEach(d => { const L = Math.hypot(d[0], d[1]) || 1, dx = d[0] / L, dy = d[1] / L, rr = r0 + ring * S * 0.55; cands.push([x + dx * (rr + w / 2), y + dy * (rr + h / 2)]); }); }
      const obs = this.obstacles(o.skip).concat(o.avoid || []), c = K.placeText(this, str, cands, obs, o);   /* o.avoid：之後才會畫的線段／外框，先讓開 */
      /* 實在找不到乾淨的位置（只壓到線）：字底下墊一塊背景色，線從字後面穿過，仍然看得清楚 */
      this.text(str, c[0], c[1], Object.assign({}, o, { ax: c[2] == null ? 0.5 : c[2], ay: c[3] == null ? 0.5 : c[3], bg: o.bg || (K._placeCost > 0 && K._placeCost < 25) }));
      return c;
    }
    /* 在目前整張圖的正下方置中寫一行字（說明、公式、結果），自動接在最下面不重疊 */
    foot(str, o) { o = o || {}; const bb = this.bounds(); return this.text(str, o.x != null ? o.x : (bb[0] + bb[2]) / 2, bb[3] + this.S * (o.gap == null ? 0.45 : o.gap), Object.assign({ ay: 0 }, o)); }
    measure(str, o) { o = o || {}; const tb = this.R.text(String(str == null ? '' : str), { size: this.S * (o.size || 1), weight: o.weight, maxW: o.maxW }); return [tb.w, tb.h]; }
    bounds() {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      this.L.forEach(p => { const b = p.sh && p.sh.box; if (!b) return; const w = p.kind === 'text' ? 0 : (p.st.lw || 2) / 2 + (p.kind === 'arrow' ? 6 : 0); x0 = Math.min(x0, b[0] - w); y0 = Math.min(y0, b[1] - w); x1 = Math.max(x1, b[2] + w); y1 = Math.max(y1, b[3] + w); });
      if (x0 > x1) { x0 = y0 = 0; x1 = y1 = 10; } return [x0, y0, x1, y1];
    }
  }
  K.Dia = Dia;

  /* 兩個外框是否重疊（留 1px） */
  const hit = (a, b, m) => { m = m == null ? 1 : m; return a[0] < b[2] - m && a[2] > b[0] + m && a[1] < b[3] - m && a[3] > b[1] + m; };
  K.boxHit = hit;
  /* 文字擺位：在候選位置裡挑第一個不撞到已佔用區域的（回傳 [x,y,ax,ay]） */
  /* 線段是否穿過外框 */
  const segHit = (b, s) => { const m = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 3)); for (let i = 0; i <= m; i++) { const x = s[0] + (s[2] - s[0]) * i / m, y = s[1] + (s[3] - s[1]) * i / m; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; } return false; };
  K.segHit = segHit;
  /* taken 裡可以放外框 [x0,y0,x1,y1] 或線段 {seg:[x1,y1,x2,y2]}；全部候選都撞到時挑撞得最少的 */
  K.placeText = function (D, str, cands, taken, o) {
    o = o || {}; const [w, h] = D.measure(str, o); let best = null, bc = 1e9;
    for (const c of cands) { const ax = c[2] == null ? 0.5 : c[2], ay = c[3] == null ? 0.5 : c[3], b = [c[0] - w * ax - 2, c[1] - h * ay - 2, c[0] - w * ax + w + 2, c[1] - h * ay + h + 2]; let cost = 0, tx = 0; for (const t of taken) { if (t.seg) { if (segHit(b, t.seg)) cost++; } else if (hit(b, t, 0)) { cost += 25; tx++; } if (cost >= bc) break; } if (cost < bc) { bc = cost; best = [c, b]; if (!cost) break; } }
    K._placeCost = bc; taken.push(best[1]); return best[0];
  };
  /* 線段（貼著 t 的方向）旁邊的標籤候選點：垂直方向推開剛好不碰線的距離 */
  K.sideCands = function (D, str, x1, y1, x2, y2, o) {
    const [w, h] = D.measure(str, o || {}), L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L, d = Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2 + 5, out = [];
    [0.5, 0.35, 0.65, 0.22, 0.78].forEach(t => { const mx = x1 + (x2 - x1) * t, my = y1 + (y2 - y1) * t; out.push([mx + nx * d, my + ny * d], [mx - nx * d, my - ny * d]); });
    return out;
  };

  /* ---------------- 示意圖演員 ---------------- */
  /* 模型常在步驟裡用 set 改示意圖的「設定」（例如 {set:'sd', shift:{supply:2}}），但設定是畫圖時才用的：
     先把這些 set 收成「版本」放回演員（__vars），步驟裡換成 {set:id, ver:k}，畫圖器每個版本各畫一張，到那一步再切過去 */
  K.hoistSets = function (spec) {
    if (!spec || !Array.isArray(spec.actors) || !Array.isArray(spec.steps)) return spec;
    /* 示意圖自己排版：模型給的 at（世界座標）只會讓兩張圖疊在一起，一律交給版面配置 */
    const by = {}; spec.actors.forEach(a => { const d = a && K.actors[a.type]; if (d && d.isDiagram) { by[a.id] = { a, d }; if (a.at != null && !(d.props && 'at' in d.props)) delete a.at; if ('shown' in a && !(d.props && 'shown' in d.props)) { a.step = a.shown; delete a.shown; } } });
    /* {hl:'id'} 沒寫 set：模型把 hl 當成動作 → 當成 highlight（找得到部位就框部位） */
    const fixHl = acts => (acts || []).forEach(x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x.do)) fixHl(x.do); if (x.hl != null && x.set == null && !Object.keys(x).some(k => k !== 'hl' && k !== 'dur' && K.verbs[k])) { x.highlight = x.hl; delete x.hl; } });
    spec.steps.forEach(st => st && fixHl(st.do));
    if (!Object.keys(by).length) return spec;
    const keep = { set: 1, dur: 1, ease: 1, delay: 1, step: 1, hl: 1, time: 1, ver: 1, speed: 1, color: 1, x: 1, y: 1, ro: 1, s: 1, op: 1, rot: 1 };
    const walk = acts => (acts || []).forEach(x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x.do)) walk(x.do); const e = by[x.set]; if (!e) return;
      if ('shown' in x && !(e.d.props && 'shown' in e.d.props)) { x.step = x.shown; delete x.shown; }   /* list 的 shown 用在示意圖上＝分段 step */
      const live = e.d.state ? Object.keys(e.d.state({ spec: e.a, scene: {} }) || {}) : [];
      const mv = Object.keys(x).filter(k => !keep[k] && !live.includes(k) && e.d.props && k in e.d.props); if (!mv.length) return;
      const v = {}; mv.forEach(k => { v[k] = x[k]; delete x[k]; }); e.a.__vars = (e.a.__vars || []).concat([v]); x.ver = e.a.__vars.length; });
    spec.steps.forEach(st => st && walk(st.do));
    return spec;
  };
  K.defDiagram = function (type, def) {
    const st0 = def.state;
    const props = Object.assign({}, def.props || {});
    if (!def.noStep) props.step = props.step || '分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）';
    if (def.keys) props.hl = props.hl || ('強調某部分：' + def.keys);
    if (def.live) props.speed = props.speed || '動畫速度倍率（預設 1）';
    K.defActor(type, Object.assign({}, def, {
      space: 'flow', props,
      state(n) { const s = n.spec, o = { step: s.step == null ? 99 : +s.step, hl: s.hl == null ? null : String(s.hl), time: 0, ver: 0 }; return Object.assign(o, st0 ? st0(n) : {}); },
      discrete: ['hl', 'ver'].concat(def.discrete || []),
      isDiagram: true,
      init(n, R) {
        /* 每個版本（K.hoistSets 把步驟裡改設定的 set 變成版本）各畫一張，外框取聯集，切換版本時位置不跳 */
        const mk = sp => { const D = new Dia(R); D.n = n; n.D = D; try { def.build(n, D, sp, R); } catch (e) { n.scene.warn(type + '「' + n.id + '」畫不出來：' + (e && e.message || e)); D.L.length = 0; D.text('（' + type + '）', 0, 0); } return D; };
        let sp = n.spec; n.Ds = [mk(sp)]; (n.spec.__vars || []).forEach(v => { sp = Object.assign({}, sp, v); n.Ds.push(mk(sp)); });
        const D = n.D = n.Ds[0], bs = n.Ds.map(d => d.bounds()), b = [Math.min(...bs.map(x => x[0])), Math.min(...bs.map(x => x[1])), Math.max(...bs.map(x => x[2])), Math.max(...bs.map(x => x[3]))], pad = R.S * 0.25; n.ox = b[0] - pad; n.oy = b[1] - pad; n.w = b[2] - b[0] + pad * 2; n.h = b[3] - b[1] + pad * 2;
        n.G = Math.max(0, ...D.L.map(p => p.g));
        if (def.after) def.after(n, D, R);
      },
      box: n => [0, 0, n.w, n.h],
      reveal: n => U.clamp(0.8 + 0.25 * n.G + (def.slow || 0), 0.8, 3),
      /* 引擎 audit 用：每段文字的外框（字不可以互相重疊） */
      parts(n) { return n.D.L.filter(p => p.kind === 'text' && !p.st.solo).map((p, i) => ({ id: String(p.str || ('文字' + i)).slice(0, 16), kind: 'text', r: [p.box[0] - n.ox, p.box[1] - n.oy, p.box[2] - n.ox, p.box[3] - n.oy] })); },
      partBox(n, key) {
        const ps = n.D.L.filter(p => p.k === String(key)); if (!ps.length) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        ps.forEach(p => { const b = p.sh && p.sh.box; if (!b) return; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
        return [x0 - n.ox, y0 - n.oy, x1 - n.ox, y1 - n.oy];
      },
      draw(n, pen) {
        if (n.Ds && n.Ds.length > 1) n.D = n.Ds[Math.max(0, Math.min(n.Ds.length - 1, Math.round(+n.st.ver || 0)))];
        const ctx = pen.ctx, a0 = ctx.globalAlpha, GG = n.G + 1, step = n.st.step, hl = n.st.hl;
        ctx.save(); ctx.translate(-n.ox, -n.oy);
        for (const p of n.D.L) {
          const vis = p.s > 0 ? U.clamp(step - p.s + 1, 0, 1) : 1; if (vis <= 0) continue;
          const a = GG > 1 ? (p.g / GG) * 0.72 : 0, b = Math.min(1, a + (GG > 1 ? 0.42 : 1)), on = hl != null && p.k === hl, s = p.st;
          ctx.globalAlpha = a0 * vis * (s.op == null ? 1 : s.op) * (hl != null && p.k != null && !on && def.dimOthers ? 0.4 : 1);
          if (p.kind === 'text') { if (s.bg) { const pp = U.win(n.st.p, a, b); if (pp > 0) { const q = p.box, al = ctx.globalAlpha; ctx.globalAlpha = al * Math.min(1, pp * 2) * 0.88; ctx.fillStyle = pen.T.bg; const rr = G.rect(q[0] - 3, q[1] - 1, q[2] - q[0] + 6, q[3] - q[1] + 2, 4); ctx.fill(rr.p2d); ctx.globalAlpha = al; } } pen.text(p.tb, p.x, p.y, { ax: p.ax, ay: p.ay, color: on ? 'accent' : (s.c || 'ink') }, a, b); continue; }
          const sc0 = s.c === null ? null : (s.c || (s.f ? null : n.st.color || 'ink')), style = { stroke: sc0 && on ? 'accent' : sc0, fill: s.f ? (on ? 'accent' : s.f) : null, fa: s.fa == null ? 0.22 : s.fa, lw: (s.lw || 2) * (on ? 1.5 : 1), dash: s.dash || null, glow: s.glow === undefined ? undefined : s.glow };
          if (p.kind === 'arrow') { pen.arrow(p.a[0], p.a[1], p.a[2], p.a[3], { stroke: style.stroke || 'ink', lw: style.lw, head: s.head || 10, dash: style.dash }, a, b); continue; }
          pen.part(p.sh, style, a, b);
        }
        ctx.globalAlpha = a0;
        if (def.paint) { ctx.save(); ctx.globalAlpha = a0 * U.clamp(n.st.p * 1.3, 0, 1); def.paint(n, pen, n.D); ctx.restore(); }
        if (def.live && n.st.p >= 1) { ctx.save(); def.live(n, pen, n.st.time * (n.spec.speed == null ? 1 : +n.spec.speed), n.D); ctx.restore(); }
        ctx.restore(); ctx.globalAlpha = a0;
      }
    }));
  };

  /* ---------------- 小工具（給各學科包用） ---------------- */
  K.pk = {
    arr: v => (v == null ? [] : Array.isArray(v) ? v : [v]),
    num: (v, d) => { const x = parseFloat(v); return isFinite(x) ? x : d; },
    str: (v, d) => (v == null || v === '' ? (d == null ? '' : d) : String(v)),
    clamp: U.clamp, lerp: U.lerp,
    /* 小數格式：最多 digits 位、去掉尾巴的 0 */
    fmt(v, digits) { if (!isFinite(v)) return '—'; const s = (+v).toFixed(digits == null ? 2 : digits); return s.indexOf('.') >= 0 ? s.replace(/0+$/, '').replace(/\.$/, '') : s; },
    /* 工程記號：1500 → 1.5k */
    eng(v, unit) { if (!isFinite(v)) return '—'; const a = Math.abs(v), P = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'μ'], [1e-9, 'n'], [1e-12, 'p']]; for (const [m, s] of P) if (a >= m * 0.9999 || m === 1e-12) return K.pk.fmt(v / m, 3 - Math.floor(Math.log10(Math.max(1, Math.abs(v / m))))) + ' ' + s + (unit || ''); return String(v); },
    pal: i => K.palette[i % K.palette.length],
    cols: ['blue', 'yellow', 'green', 'red', 'teal', 'gold', 'purple']
  };
  K.pk.col = i => K.pk.cols[((i % 7) + 7) % 7];
})(Kinema);

/* Kinema — 原本就有的學科也登記成學科包（關鍵字給 K.pickPacks 用） */
(function (K) {
  'use strict';
  const P = K.defPack;
  P('calculus', { name: '微積分', keys: ['微積分', '微分', '導數', '導函數', '積分', '極限', '切線', '割線', '黎曼', '羅必達', '泰勒', '級數', '連鎖律', '極值', '反導數', 'calculus', 'derivative', 'integral', 'limit', 'tangent', 'riemann', 'taylor', 'chain rule', '函數圖', '曲線下面積'] });
  P('physics', { name: '物理（力學）', keys: ['物理', '力學', '運動', '牛頓', '碰撞', '拋體', '速度', '加速度', '動量', '能量', '彈簧', '單擺', '摩擦', '斜面', '位移', '自由落體', '簡諧', '功', '轉動', '角位移', '角速度', '角加速度', '圓周運動', '等速圓周', '向心', '轉動慣量', '弧長', 'rotation', 'angular', 'circular motion', 'physics', 'force', 'momentum', 'velocity', 'acceleration', 'collision', 'pendulum', 'spring', 'projectile'], tip: '轉動、角位移、角速度、圓周運動一律用 rotation（給 dtheta、omega，角弧與 Δθ 由程式畫）；任何夾角用 angle 演員。' });
  P('logic', { name: '數位邏輯', keys: ['數位邏輯', '邏輯閘', '邏輯電路', '布林', '卡諾圖', 'k-map', 'k map', '卡諾', '真值表', '正反器', '多工器', '解碼器', '加法器', '時序', 'and閘', 'or閘', 'nand', 'nor', 'xor', 'flip-flop', 'boolean', 'karnaugh', 'kmap', 'logic gate', 'digital logic'], neg: ['卡諾循環', '卡諾熱機', '卡諾引擎'] });
  P('cs', { name: '計概／程式', keys: ['程式', '演算法', '資料結構', '排序', '堆疊', '佇列', '二元樹', '陣列', '遞迴', '計概', '計算機概論', '搜尋', '鏈結', '堆積', '雜湊', '二進位', 'stack', 'queue', 'array', 'sort', 'algorithm', 'binary', 'heap', 'tree', 'bst', 'recursion', 'python', 'c++', 'java', '迴圈'] });
  P('linalg', { name: '線性代數', keys: ['線性代數', '矩陣', '向量', '行列式', '特徵值', '特徵向量', '線性變換', '基底', '秩', '內積', 'linear algebra', 'matrix', 'vector', 'eigen', 'determinant', 'span'] });
  P('3d', { name: '立體（3D）', keys: ['3d', '立體', '三維', '空間圖形', '旋轉體', '曲面', '球體', '圓錐', '圓柱', '多面體', '可以轉', '3維'] });
})(Kinema);

/* Kinema — 通用概念圖包（每一科都能用；遇到沒有專屬元件包的學科就靠它）
   mindmap 心智圖、venn 文氏圖、cycle 循環圖、timeline 時間軸、pyramid 金字塔、process 流程步驟、
   hierarchy 階層樹、relation 關係圖、quadrant 四象限、cards 卡片牆 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, col = pk.col;
  K.defPack('concept', { name: '通用概念圖', always: true, tip: '任何科目都能用。沒有專屬元件時，用這些圖把概念、分類、順序、因果、比較畫出來。文字要短（一格 2～10 字）。' });

  /* 有底色的卡片（文字置中），回傳 [x0,y0,x1,y1] */
  function cardSize(D, text, o) { o = o || {}; const [w, h] = D.measure(text, { size: o.size || 1, maxW: o.maxW || D.S * 9, weight: o.weight }); return [Math.max(w + D.S * 1.1, o.minW || 0), Math.max(h + D.S * 0.7, o.minH || 0)]; }
  function card(D, cx, cy, text, o) {
    o = o || {}; const [w, h] = o.w ? [o.w, o.h] : cardSize(D, text, o), x = cx - w / 2, y = cy - h / 2;
    D.rect(x, y, w, h, Math.min(h / 2, D.S * (o.round == null ? 0.5 : o.round)), { c: o.c || 'blue', f: o.f === false ? null : (o.c || 'blue'), fa: o.fa == null ? 0.14 : o.fa, lw: o.lw || 2 });
    D.text(text, cx, cy, { size: o.size || 1, maxW: w - D.S * 0.8, weight: o.weight, c: o.tc || 'ink', align: 'center' });
    return [x, y, x + w, y + h];
  }
  K.pk.card = card; K.pk.cardSize = cardSize;
  const toItem = v => (v && typeof v === 'object' ? { text: pk.str(v.text != null ? v.text : v.name), items: arr(v.items || v.children).map(String), note: v.note } : { text: pk.str(v), items: [] });

  /* ---------- mindmap ---------- */
  D_('mindmap', {
    subject: 'concept', doc: '心智圖：中心主題＋分支（每個分支可再帶幾個小項）。左右兩邊自動排開、不重疊',
    props: { center: '中心主題', branches: "['分支', {text:'分支', items:['小項','小項']}, …]（最多 8 個分支、每支最多 5 小項）" },
    keys: '分支文字',
    build(n, D, s) {
      const S = D.S, br = arr(s.branches).slice(0, 8).map(toItem), nR = Math.ceil(br.length / 2);
      const csz = cardSize(D, pk.str(s.center, '主題'), { size: 1.25, weight: 700 }), gx = S * 3.2;
      const side = (list, dir) => {
        const blocks = list.map((b, i) => { const bs = cardSize(D, b.text, { maxW: S * 7 }), it = b.items.slice(0, 5).map(t => D.measure(t, { size: 0.86, maxW: S * 9 })); const ih = it.reduce((a, v) => a + v[1] + S * 0.25, 0); return { b, bs, it, h: Math.max(bs[1], ih) }; });
        const tot = blocks.reduce((a, v) => a + v.h, 0) + S * 0.9 * Math.max(0, blocks.length - 1); let y = -tot / 2;
        blocks.forEach(bl => { bl.cy = y + bl.h / 2; y += bl.h + S * 0.9; });
        return blocks.map(bl => Object.assign(bl, { dir }));
      };
      const R = side(br.slice(0, nR), 1), L = side(br.slice(nR), -1);
      D.key('center'); card(D, 0, 0, pk.str(s.center, '主題'), { size: 1.25, weight: 700, c: 'gold', fa: 0.2, lw: 2.5 }); D.key(null);
      D.stage();
      R.concat(L).forEach((bl, i) => {
        const c = col(i), d = bl.dir, bx = d * (csz[0] / 2 + gx + bl.bs[0] / 2);
        D.key(bl.b.text);
        D.curve([[d * csz[0] / 2, 0], [d * (csz[0] / 2 + gx * 0.5), bl.cy * 0.55], [d * (csz[0] / 2 + gx), bl.cy]], { c, lw: 2.5 });
        card(D, bx, bl.cy, bl.b.text, { c, maxW: S * 7 });
        let iy = bl.cy - (bl.it.reduce((a, v) => a + v[1] + S * 0.25, 0) - S * 0.25) / 2, ix = bx + d * (bl.bs[0] / 2 + S * 1.4);
        bl.b.items.slice(0, 5).forEach((t, j) => { const h = bl.it[j][1], my = iy + h / 2; D.line(bx + d * bl.bs[0] / 2, bl.cy, ix - d * S * 0.3, my, { c, lw: 1.4, op: 0.7 }); D.text(t, ix, my, { size: 0.86, maxW: S * 9, ax: d > 0 ? 0 : 1 }); iy += h + S * 0.25; });
        D.key(null);
      });
    }
  });

  /* ---------- venn ---------- */
  D_('venn', {
    subject: 'concept', doc: '文氏圖（2 或 3 個集合）。各區的元素寫在 items，引擎把字放進正確的區域',
    props: { sets: "['A','B'] 或 ['A','B','C']（集合名稱）", items: "{A:['只屬於A'], B:[…], AB:['A和B都有'], ABC:[…], AC:[…], BC:[…]}（鍵用 A B C 的組合）", universe: '宇集名稱（選用，畫外框）' },
    keys: "集合字母 'A'、'B'、'AB'…",
    build(n, D, s) {
      const S = D.S, sets = arr(s.sets).slice(0, 3).map(String), m = Math.max(2, sets.length), it = s.items || {};
      const L = 'ABC'.slice(0, m), get = k => arr(it[k] || it[k.split('').reverse().join('')]).map(String).slice(0, 5);
      const regionH = k => get(k).reduce((a, t) => a + D.measure(t, { size: 0.82, maxW: S * 5 })[1] + 2, 0), maxW = Math.max(S * 3, ...Object.keys(it).map(k => Math.max(0, ...get(k).map(t => D.measure(t, { size: 0.82, maxW: S * 5 })[0]))));
      const r = Math.max(S * 4.6, maxW * 1.35, Math.max(...L.split('').map(regionH), 0) * 1.25 + S);
      const C = m === 2 ? [[-r * 0.58, 0], [r * 0.58, 0]] : [[-r * 0.55, -r * 0.32], [r * 0.55, -r * 0.32], [0, r * 0.62]];
      if (s.universe) { D.rect(-r * 1.95, -r * (m === 2 ? 1.35 : 1.7), r * 3.9, r * (m === 2 ? 2.7 : 3.3), S * 0.4, { c: 'grey', lw: 1.5 }); D.text(String(s.universe), -r * 1.95 + S * 0.4, -r * (m === 2 ? 1.35 : 1.7) + S * 0.3, { ax: 0, ay: 0, size: 0.85, c: 'grey' }); }
      L.split('').forEach((k, i) => { D.key(k); D.circle(C[i][0], C[i][1], r, { c: col(i), f: col(i), fa: 0.1, lw: 2.5 }); const ny = m === 3 && i === 2 ? C[i][1] + r + S * 0.8 : C[i][1] - r - S * 0.8; D.text(sets[i] || k, C[i][0] + (m === 3 && i < 2 ? (i ? 1 : -1) * r * 0.5 : 0), ny, { weight: 700, c: col(i) }); D.key(null); });
      D.stage();
      const cen = k => { const ix = k.split('').map(ch => 'ABC'.indexOf(ch)); if (ix.length === 1) { const c = C[ix[0]], o = C.filter((_, j) => j !== ix[0]); const mx = o.reduce((a, q) => a + q[0], 0) / o.length, my = o.reduce((a, q) => a + q[1], 0) / o.length; const dx = c[0] - mx, dy = c[1] - my, d = Math.hypot(dx, dy) || 1; return [c[0] + dx / d * r * 0.42, c[1] + dy / d * r * 0.42]; } if (ix.length === m) return [0, m === 3 ? 0 : 0]; const a = C[ix[0]], b = C[ix[1]], third = C.find((_, j) => !ix.includes(j)); let x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (third) { const dx = x - third[0], dy = y - third[1], d = Math.hypot(dx, dy) || 1; x += dx / d * r * 0.28; y += dy / d * r * 0.28; } return [x, y]; };
      const keys = []; for (let mask = 1; mask < 1 << m; mask++) keys.push(L.split('').filter((_, j) => mask & (1 << j)).join(''));
      keys.forEach(k => { const list = get(k); if (!list.length) return; const [x, y] = cen(k), wmax = k.length === 1 ? S * 5 : S * 3.6; const hs = list.map(t => D.measure(t, { size: 0.82, maxW: wmax })[1]); let yy = y - (hs.reduce((a, b) => a + b + 2, 0) - 2) / 2; D.key(k); list.forEach((t, j) => { D.text(t, x, yy + hs[j] / 2, { size: 0.82, maxW: wmax }); yy += hs[j] + 2; }); D.key(null); });
    }
  });

  /* ---------- cycle ---------- */
  D_('cycle', {
    subject: 'concept', doc: '循環圖：幾個階段繞一圈、箭頭首尾相接（水循環、細胞週期、PDCA…）',
    props: { items: "['階段1','階段2',…]（3～8 個）", center: '中間的字（選用）' },
    keys: '階段文字或序號 0,1,2…',
    build(n, D, s) {
      const S = D.S, items = arr(s.items).slice(0, 8).map(String), N = Math.max(2, items.length), sz = items.map(t => cardSize(D, t, { maxW: S * 6 }));
      const big = Math.max(...sz.map(v => Math.hypot(v[0], v[1]))), r = Math.max(S * 4, big * 0.62 / Math.sin(Math.PI / N) + S * 0.6);
      const P = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [r * Math.cos(a), r * Math.sin(a)]; };
      if (s.center) card(D, 0, 0, String(s.center), { c: 'gold', size: 1.1, weight: 700, maxW: r * 0.9 });
      items.forEach((t, i) => { const [x, y] = P(i); D.key(t); card(D, x, y, t, { c: col(i), maxW: S * 6 }); D.key(null); });
      D.stage();
      /* 箭頭沿著圓弧，從這一格的邊緣走到下一格的邊緣 */
      const edgeAng = (i, sgn) => { const [w, h] = sz[i], rr = Math.hypot(w, h) / 2 * 0.92; return sgn * Math.asin(Math.min(0.95, rr / r)) * 1.08; };
      items.forEach((_, i) => { const j = (i + 1) % N, a0 = -Math.PI / 2 + i * 2 * Math.PI / N + edgeAng(i, 1), a1 = -Math.PI / 2 + (i + 1) * 2 * Math.PI / N + edgeAng(j, -1); if (a1 <= a0) return; const pts = []; for (let k = 0; k <= 12; k++) { const a = a0 + (a1 - a0) * k / 12; pts.push([r * Math.cos(a), r * Math.sin(a)]); } D.key(String(i)); D.curve(pts.slice(0, -1), { c: 'grey', lw: 2 }); const q = pts[pts.length - 2], e = pts[pts.length - 1]; D.arrow(q[0], q[1], e[0], e[1], { c: 'grey', lw: 2 }); D.key(null); });
    }
  });

  /* ---------- timeline ---------- */
  D_('timeline', {
    subject: 'concept', doc: '時間軸：事件上下交錯排開（字不會互撞），可加時期色帶。歷史、文學史、科學史、生涯規劃都能用',
    props: { events: "[{t:'1911', text:'辛亥革命'}, …]（t 可以是年份或任何短字）", eras: "[{from:'1912', to:'1949', text:'民國時期'}]（選用）", scale: "true＝依年份比例排（t 要是數字）" },
    keys: '事件的 t',
    build(n, D, s) {
      const S = D.S, ev = arr(s.events).slice(0, 12).map(e => (typeof e === 'object' ? { t: pk.str(e.t != null ? e.t : e.year), text: pk.str(e.text) } : { t: '', text: String(e) }));
      const W = ev.map(e => Math.max(D.measure(e.text, { size: 0.88, maxW: S * 6.5 })[0], D.measure(e.t, { weight: 700 })[0]));
      const gap = Math.max(S * 3.2, ...W.map(w => w * 0.55 + S * 0.6));
      let xs = ev.map((_, i) => i * gap);
      const nums = ev.map(e => parseFloat(e.t)), canScale = s.scale && nums.every(isFinite) && ev.length > 1;
      if (canScale) { const a = Math.min(...nums), b = Math.max(...nums), L = gap * (ev.length - 1); xs = nums.map(v => (b > a ? (v - a) / (b - a) * L : 0)); for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap * 0.85); }
      const x0 = -S, x1 = xs[xs.length - 1] + S * 1.5;
      const tx = v => { const f = parseFloat(v); if (!isFinite(f) || !canScale) { const i = ev.findIndex(e => e.t === String(v)); return i >= 0 ? xs[i] : null; } const j = nums.findIndex((q, k) => k < nums.length - 1 && f >= q && f <= nums[k + 1]); if (j < 0) return f <= nums[0] ? xs[0] : xs[xs.length - 1]; return xs[j] + (xs[j + 1] - xs[j]) * (f - nums[j]) / ((nums[j + 1] - nums[j]) || 1); };
      D.arrow(x0, 0, x1, 0, { c: 'grey', lw: 2.5 });
      D.stage();
      /* 上下交錯；同一邊相鄰兩個若還是太擠就推到第二層 */
      const lastEnd = { '-1': [-1e9, -1e9], '1': [-1e9, -1e9] }; let maxBelow = S;
      ev.forEach((e, i) => {
        const up = i % 2 === 0 ? -1 : 1, x = xs[i], w = W[i], half = w / 2 + S * 0.4; let lv = 0;
        if (x - half < lastEnd[up][0]) lv = 1; if (lv === 1 && x - half < lastEnd[up][1]) lv = 0; lastEnd[up][lv] = x + half;
        const [, th] = D.measure(e.text, { size: 0.88, maxW: S * 6.5 }), stem = S * (1.6 + lv * 3.2);
        D.key(e.t || String(i));
        D.dot(x, 0, S * 0.22, col(i));
        D.line(x, up * S * 0.3, x, up * stem, { c: col(i), lw: 1.6 });
        if (up < 0) { D.text(e.text, x, -stem - S * 0.15, { size: 0.88, maxW: S * 6.5, ay: 1 }); if (e.t) D.text(e.t, x, -stem - S * 0.35 - th, { weight: 700, c: col(i), ay: 1 }); }
        else { const yh = e.t ? D.measure(e.t, { weight: 700 })[1] : 0; if (e.t) D.text(e.t, x, stem + S * 0.15, { weight: 700, c: col(i), ay: 0 }); D.text(e.text, x, stem + S * 0.3 + yh, { size: 0.88, maxW: S * 6.5, ay: 0 }); }
        D.key(null); maxBelow = Math.max(maxBelow, up > 0 ? stem + S * 0.3 + (e.t ? D.measure(e.t, { weight: 700 })[1] : 0) + th : 0);
      });
      /* 時期色帶：放在最下面一條獨立的軌道，字寫在色帶裡 */
      const ey = maxBelow + S * 0.8;
      arr(s.eras).slice(0, 5).forEach((e, i) => { const a = tx(e.from), b = tx(e.to); if (a == null || b == null) return; const w = Math.max(Math.abs(b - a), S * 2); D.key('era' + i); D.rect(Math.min(a, b), ey, w, S * 1.2, S * 0.3, { c: col(i + 3), f: col(i + 3), fa: 0.18, lw: 1.2 }); D.text(pk.str(e.text), Math.min(a, b) + w / 2, ey + S * 0.6, { size: 0.8, c: col(i + 3), maxW: w - S * 0.3 }); D.key(null); });
    }
  });

  /* ---------- pyramid ---------- */
  D_('pyramid', {
    subject: 'concept', doc: '金字塔（由上到下：塔尖→底層）：馬斯洛需求、食物鏈能量塔、布魯姆認知層次…',
    props: { levels: "['塔尖',…,'底層']（2～7 層）", notes: "每層右邊的說明（選用，與 levels 對應）" },
    keys: '層的文字',
    build(n, D, s) {
      const S = D.S, lv = arr(s.levels).slice(0, 7).map(String), N = Math.max(1, lv.length), notes = arr(s.notes).map(String);
      const h = S * 2.2, top = 0.26, need = lv.map(t => D.measure(t, { maxW: S * 9 })[0] + S * 1.4), wAt = (b, f) => b * (top + (1 - top) * f), base = Math.max(S * 12, ...need.map((w, i) => w / (top + (1 - top) * (i + 0.5) / N)));
      lv.forEach((t, i) => {
        const y = i * h, wt = wAt(base, i / N), wb = wAt(base, (i + 1) / N);
        D.key(t); D.poly([[-wt / 2, y], [wt / 2, y], [wb / 2, y + h - 3], [-wb / 2, y + h - 3]], true, { c: col(i), f: col(i), fa: 0.2, lw: 2 });
        D.text(t, 0, y + h * 0.5, { maxW: Math.max(S * 3, (wt + wb) / 2 - S * 0.6), weight: 600 });
        if (notes[i]) { D.line(wb / 2 + S * 0.3, y + h / 2, base / 2 + S * 1.2, y + h / 2, { c: 'grey', lw: 1, dash: [3, 4] }); D.text(notes[i], base / 2 + S * 1.5, y + h / 2, { size: 0.85, ax: 0, maxW: S * 9, c: 'grey' }); }
        D.key(null); D.stage();
      });
    }
  });

  /* ---------- process ---------- */
  D_('process', {
    subject: 'concept', doc: '流程步驟：一格一格往右（太多會自動換行成 S 形）。做法、實驗步驟、解題 SOP、歷史因果鏈',
    props: { items: "['步驟1','步驟2',…]（最多 10）", numbered: 'true＝每格前面加 1. 2. 3.' },
    keys: '步驟文字或序號',
    build(n, D, s) {
      const S = D.S, items = arr(s.items).slice(0, 10).map((t, i) => (s.numbered ? (i + 1) + '. ' : '') + String(t)), sz = items.map(t => cardSize(D, t, { maxW: S * 6 }));
      const cw = Math.max(S * 4, ...sz.map(v => v[0])), ch = Math.max(...sz.map(v => v[1]), S * 2), gap = S * 2.2, per = items.length > 5 ? Math.ceil(items.length / 2) : items.length;
      items.forEach((t, i) => {
        const row = Math.floor(i / per), k = i % per, rev = row % 2 === 1, col_ = rev ? per - 1 - k : k, x = col_ * (cw + gap), y = row * (ch + gap * 1.2);
        D.key(String(s.items[i])); card(D, x, y, t, { w: cw, h: ch, c: col(i) }); D.key(null);
        if (i < items.length - 1) { const r2 = Math.floor((i + 1) / per); if (r2 === row) { const d = rev ? -1 : 1; D.arrow(x + d * (cw / 2 + S * 0.25), y, x + d * (cw / 2 + gap - S * 0.25), y, { c: 'grey', lw: 2 }); } else D.arrow(x, y + ch / 2 + S * 0.2, x, y + ch / 2 + gap * 1.2 - S * 0.2, { c: 'grey', lw: 2 }); }
        D.stage();
      });
    }
  });

  /* ---------- hierarchy ---------- */
  D_('hierarchy', {
    subject: 'concept', doc: '階層樹（上到下）：分類、組織、文章結構、生物分類、句子成分。用巢狀 children 寫',
    props: { root: "{text:'根', children:[{text:'子', children:[…]}, '葉子', …]}（最多 4 層、約 20 格）" },
    keys: '格子文字',
    build(n, D, s) {
      const S = D.S, mk = v => (v && typeof v === 'object' ? { text: pk.str(v.text != null ? v.text : v.name), ch: arr(v.children || v.items).map(mk) } : { text: String(v), ch: [] });
      const root = mk(s.root || { text: '主題', children: arr(s.children) }), gapX = S * 0.8, gapY = S * 2.4; let count = 0;
      const prep = (t, d) => { count++; t.d = d; t.sz = cardSize(D, t.text, { maxW: S * 6, size: d ? 0.92 : 1.05 }); if (d >= 3 || count > 24) t.ch = []; t.ch.forEach(c => prep(c, d + 1)); t.wid = Math.max(t.sz[0], t.ch.reduce((a, c) => a + c.wid, 0) + gapX * Math.max(0, t.ch.length - 1)); };
      prep(root, 0);
      const H = [0, 0, 0, 0]; const hh = t => { H[t.d] = Math.max(H[t.d], t.sz[1]); t.ch.forEach(hh); }; hh(root);
      const Y = [0]; for (let i = 1; i < 4; i++) Y[i] = Y[i - 1] + H[i - 1] / 2 + gapY + H[i] / 2;
      let ci = 0;
      const place = (t, x0) => { t.y = Y[t.d]; if (!t.ch.length) { t.x = x0 + t.wid / 2; return; } let x = x0 + (t.wid - (t.ch.reduce((a, c) => a + c.wid, 0) + gapX * (t.ch.length - 1))) / 2; t.ch.forEach(c => { place(c, x); x += c.wid + gapX; }); t.x = (t.ch[0].x + t.ch[t.ch.length - 1].x) / 2; };
      place(root, 0);
      const draw = (t, c) => { D.key(t.text); card(D, t.x, t.y, t.text, { maxW: S * 6, size: t.d ? 0.92 : 1.05, weight: t.d ? 400 : 700, c, w: t.sz[0], h: t.sz[1] }); D.key(null); };
      const walk = (t, c) => { draw(t, c); if (t.ch.length) { D.stage(); const my = t.y + t.sz[1] / 2 + gapY * 0.45; t.ch.forEach((k, i) => { const cc = t.d === 0 ? col(ci++) : c; D.key(k.text); D.poly([[t.x, t.y + t.sz[1] / 2], [t.x, my], [k.x, my], [k.x, k.y - k.sz[1] / 2]], false, { c: cc, lw: 1.6 }); D.key(null); }); t.ch.forEach((k, i) => walk(k, t.d === 0 ? col(i) : c)); } };
      walk(root, 'gold');
    }
  });

  /* ---------- relation ---------- */
  D_('relation', {
    subject: 'concept', doc: '關係圖：人物關係、因果網、概念之間的連結。節點自動排成一圈或兩排，連線上的字自動避開',
    props: { nodes: "['甲','乙',…] 或 [{id:'a', text:'林黛玉'}]（最多 9 個）", links: "[{from:'甲', to:'乙', text:'表兄妹', both:true}]（text 選用）", center: '放在正中間的節點（選用）' },
    keys: '節點名稱',
    build(n, D, s) {
      const S = D.S, ns = arr(s.nodes).slice(0, 9).map(v => (typeof v === 'object' ? { id: pk.str(v.id != null ? v.id : v.text), text: pk.str(v.text != null ? v.text : v.id) } : { id: String(v), text: String(v) }));
      const byId = {}; ns.forEach(v => { byId[v.id] = v; v.sz = cardSize(D, v.text, { maxW: S * 5.5 }); });
      const cen = s.center != null && byId[String(s.center)] ? byId[String(s.center)] : null, ring = ns.filter(v => v !== cen), N = Math.max(1, ring.length);
      const big = Math.max(S * 3, ...ns.map(v => Math.hypot(v.sz[0], v.sz[1])));
      const r = Math.max(S * 6, big * 0.75 / Math.sin(Math.PI / Math.max(3, N)), cen ? big * 1.6 + S * 3 : 0);
      ring.forEach((v, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; v.x = r * 1.25 * Math.cos(a); v.y = r * 0.85 * Math.sin(a); });
      if (cen) { cen.x = 0; cen.y = 0; }
      const taken = ns.map(v => [v.x - v.sz[0] / 2, v.y - v.sz[1] / 2, v.x + v.sz[0] / 2, v.y + v.sz[1] / 2]);
      const clip = (v, dx, dy) => { const w = v.sz[0] / 2 + 4, h = v.sz[1] / 2 + 4, t = Math.min(Math.abs(dx) > 1e-6 ? w / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-6 ? h / Math.abs(dy) : 1e9); return [v.x + dx * t, v.y + dy * t]; };
      ns.forEach((v, i) => { D.key(v.id); card(D, v.x, v.y, v.text, { c: v === cen ? 'gold' : col(i), maxW: S * 5.5, w: v.sz[0], h: v.sz[1] }); D.key(null); });
      D.stage();
      const segs = [], labels = [];
      arr(s.links).slice(0, 16).forEach((l, i) => {
        const a = byId[pk.str(l.from)], b = byId[pk.str(l.to)]; if (!a || !b || a === b) return; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
        const p = clip(a, dx / L, dy / L), q = clip(b, -dx / L, -dy / L);
        D.key(a.id + '-' + b.id);
        if (l.both) D.line(p[0], p[1], q[0], q[1], { c: 'grey', lw: 1.8 }); else D.arrow(p[0], p[1], q[0], q[1], { c: 'grey', lw: 1.8 });
        segs.push({ seg: [p[0], p[1], q[0], q[1]] }); if (l.text) labels.push([l.text, p, q]);
        D.key(null);
      });
      /* 線都畫好之後才擺字：避開所有的線、卡片和已經放好的字 */
      D.stage(); const all = taken.concat(segs);
      labels.forEach(([t, p, q]) => { const c = K.placeText(D, t, K.sideCands(D, t, p[0], p[1], q[0], q[1], { size: 0.8 }), all, { size: 0.8 }); D.text(t, c[0], c[1], { size: 0.8, c: 'teal' }); });
    }
  });

  /* ---------- quadrant ---------- */
  D_('quadrant', {
    subject: 'concept', doc: '四象限（2×2）：SWOT、重要/緊急、兩個條件交叉分類。兩軸可標名稱',
    props: { cells: "['左上','右上','左下','右下'] 或 [{title:'S 優勢', items:['…']}…]", x: "橫軸名稱（選用，例如 '緊急 →'）", y: "縱軸名稱（選用）" },
    keys: '格子序號 0~3',
    build(n, D, s) {
      const S = D.S, cells = arr(s.cells).slice(0, 4).map(v => (typeof v === 'object' ? { t: pk.str(v.title || v.text), it: arr(v.items).map(String).slice(0, 4) } : { t: String(v), it: [] }));
      const need = cells.map(c => { const a = D.measure(c.t, { weight: 700, maxW: S * 8 }), b = c.it.map(t => D.measure('• ' + t, { size: 0.85, maxW: S * 8 })); return [Math.max(a[0], ...b.map(v => v[0])), a[1] + b.reduce((x, v) => x + v[1] + 3, 0)]; });
      const w = Math.max(S * 7, ...need.map(v => v[0] + S * 1.4)), h = Math.max(S * 4.4, ...need.map(v => v[1] + S * 1.4));
      cells.forEach((c, i) => {
        const x = (i % 2) * w, y = Math.floor(i / 2) * h; D.key(String(i));
        D.rect(x + 4, y + 4, w - 8, h - 8, S * 0.4, { c: col(i), f: col(i), fa: 0.12 });
        let yy = y + h / 2 - need[i][1] / 2; D.text(c.t, x + w / 2, yy, { weight: 700, c: col(i), ay: 0, maxW: S * 8 }); yy += D.measure(c.t, { weight: 700, maxW: S * 8 })[1] + 3;
        c.it.forEach(t => { D.text('• ' + t, x + S * 0.8, yy, { size: 0.85, ax: 0, ay: 0, maxW: S * 8 }); yy += D.measure('• ' + t, { size: 0.85, maxW: S * 8 })[1] + 3; });
        D.key(null); D.stage();
      });
      if (s.x) { D.arrow(0, 2 * h + S * 0.6, 2 * w, 2 * h + S * 0.6, { c: 'grey', lw: 1.6 }); D.text(String(s.x), w, 2 * h + S * 1.4, { size: 0.85, c: 'grey' }); }
      if (s.y) { D.arrow(-S * 0.6, 2 * h, -S * 0.6, 0, { c: 'grey', lw: 1.6 }); D.text(String(s.y), -S * 0.9, h, { size: 0.85, c: 'grey', ax: 1, maxW: S * 4 }); }
    }
  });

  /* ---------- cards ---------- */
  D_('cards', {
    subject: 'concept', doc: '卡片牆：幾張並排的卡（標題＋一兩行說明），單字、名詞解釋、比較幾個東西都好用。自動排成整齊的格子',
    props: { items: "[{title:'光合作用', text:'把光能變成化學能'}, …]（最多 9 張；也可以只給字串）", cols: '每列幾張（預設自動）' },
    keys: '卡片標題',
    build(n, D, s) {
      const S = D.S, it = arr(s.items).slice(0, 9).map(v => (typeof v === 'object' ? { t: pk.str(v.title || v.term || v.word), x: pk.str(v.text || v.def || v.meaning) } : { t: String(v), x: '' }));
      const N = it.length || 1, C = Math.max(1, Math.min(N, +s.cols || (N <= 3 ? N : N === 4 ? 2 : 3))), mw = S * 7.5;
      const sz = it.map(c => { const a = D.measure(c.t, { size: 1.1, weight: 700, maxW: mw }), b = c.x ? D.measure(c.x, { size: 0.85, maxW: mw }) : [0, 0]; return [Math.max(a[0], b[0]), a[1] + (c.x ? b[1] + S * 0.35 : 0), a[1]]; });
      const w = Math.max(S * 5, ...sz.map(v => v[0])) + S * 1.2, h = Math.max(...sz.map(v => v[1])) + S * 1.2, g = S * 0.8;
      it.forEach((c, i) => {
        const x = (i % C) * (w + g), y = Math.floor(i / C) * (h + g); D.key(c.t);
        D.rect(x, y, w, h, S * 0.45, { c: col(i), f: col(i), fa: 0.1 });
        D.rect(x, y + S * 0.4, S * 0.18, h - S * 0.8, S * 0.09, { c: null, f: col(i), fa: 0.9 });
        D.text(c.t, x + w / 2, y + S * 0.6, { size: 1.1, weight: 700, ay: 0, c: col(i), maxW: mw });
        if (c.x) D.text(c.x, x + w / 2, y + S * 0.6 + sz[i][2] + S * 0.35, { size: 0.85, ay: 0, maxW: mw, align: 'center' });
        D.key(null); D.stage();
      });
    }
  });
})(Kinema);

/* Kinema — 電路學、電子學元件包
   schematic：串並聯電路圖（只寫元件與串並聯結構，引擎自動排版接線；有數值會自己算出每個電阻的電流電壓）
   opamp：運算放大器常見組態　pnjunction：PN 接面與偏壓　rectifier：整流波形　bands：能帶圖 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr;
  K.defPack('circuits', { name: '電路學', keys: ['電路', '電阻', '電容', '電感', '串聯', '並聯', '歐姆', '克希荷夫', 'kvl', 'kcl', '電流', '電壓', '電源', '戴維寧', '諾頓', '節點', '迴路', 'rc', 'rl', 'rlc', '交流', '阻抗', '相量', '電功率', 'circuit', 'resistor', 'capacitor', 'inductor', 'ohm', 'series', 'parallel', 'voltage', 'current', '電燈', '開關', '基本電學', '電路學', '安培計', '伏特計', '惠斯登'],
    tip: '電路一律用 schematic：只寫元件串並聯結構，不要用 line／box 自己拼電路。數值給了（12V、4Ω）就加 solve:true，引擎自己算電流電壓，不要自己算了寫死。電流流動用 {run:id}。' });
  K.defPack('electronics', { name: '電子學', keys: ['電子學', '二極體', '電晶體', 'bjt', 'mosfet', 'fet', '運算放大器', '運放', 'op amp', 'opamp', '放大器', '整流', '半導體', 'pn接面', 'pn 接面', '空乏區', '能帶', '能隙', '摻雜', '電洞', '濾波', '穩壓', '齊納', 'led', 'diode', 'transistor', 'amplifier', 'rectifier', 'semiconductor', 'band gap', '增益', '偏壓', '比較器'],
    tip: '運算放大器用 opamp（指定 mode），PN 接面用 pnjunction（bias），整流用 rectifier，能帶用 bands；二極體／BJT／MOSFET 特性曲線、負載線與工作點用 ivcurve，RC／RL 充放電用 transient，濾波器頻率響應用 bode（數值都由程式算）；一般電路仍用 schematic（含二極體 D、LED、電晶體 Q、PNP、NMOS、PMOS）。' });

  /* ---------- 數值 ---------- */
  const SI = { p: 1e-12, n: 1e-9, u: 1e-6, μ: 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };
  function val(v) { const m = /(-?\d*\.?\d+)\s*([pnuμmkKMG]?)/.exec(String(v == null ? '' : v)); if (!m) return NaN; return parseFloat(m[1]) * (SI[m[2]] || 1); }
  K.pk.siVal = val;

  /* ---------- 元件符號：沿著 0..L 畫（y=0 是導線，負的是上方），T 把區域座標轉成整張圖的座標 ---------- */
  const KINDS = { R: '電阻', C: '電容', L: '電感', V: '直流電源（電池）', AC: '交流電源', I: '電流源', D: '二極體', LED: '發光二極體', ZD: '齊納二極體', SW: '開關', LAMP: '燈泡', AM: '安培計', VM: '伏特計', Z: '一般元件（方框）', Q: 'NPN 電晶體（中間引腳是基極）', PNP: 'PNP 電晶體', NMOS: 'N 通道 MOSFET（閘極從上方進來）', PMOS: 'P 通道 MOSFET', F: '保險絲', M: '馬達' };
  function symbol(D, kind, L, T, S, c, o) {
    o = o || {}; const ln = (a, b, d, e, st) => { const p = T(a, b), q = T(d, e); D.line(p[0], p[1], q[0], q[1], Object.assign({ c, lw: 2.2 }, st)); }, pl = (pts, st, cl) => D.poly(pts.map(q => T(q[0], q[1])), cl, Object.assign({ c, lw: 2.2 }, st));
    const m = L / 2, b = S * 1.1; /* 元件本體半長 */
    const lead = (h) => { ln(0, 0, m - h, 0); ln(m + h, 0, L, 0); };
    const circ = (r, txt) => { lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); if (txt) D.text(txt, p[0], p[1], { size: 0.9, weight: 700, c, solo: true }); };
    switch (kind) {
      case 'R': { lead(b); const pts = [[m - b, 0]]; for (let i = 0; i < 6; i++) pts.push([m - b + (i + 0.5) * (2 * b / 6), (i % 2 ? 1 : -1) * S * 0.38]); pts.push([m + b, 0]); pl(pts); break; }
      case 'C': { const g = S * 0.22; lead(g); ln(m - g, -S * 0.6, m - g, S * 0.6, { lw: 2.6 }); ln(m + g, -S * 0.6, m + g, S * 0.6, { lw: 2.6 }); break; }
      case 'L': { lead(b); const pts = []; for (let i = 0; i <= 48; i++) { const t = i / 48, ph = t * 4 * Math.PI; void ph; pts.push(T(m - b + t * 2 * b, -Math.abs(Math.sin(t * 4 * Math.PI)) * S * 0.45)); } D.curve(pts, { c, lw: 2.2 }); break; }
      case 'V': { const g = S * 0.2; lead(g); ln(m - g, -S * 0.75, m - g, S * 0.75, { lw: 2.2 }); ln(m + g, -S * 0.4, m + g, S * 0.4, { lw: 4 }); const p = T(m - g - S * 0.45, -S * 0.75); if (!o.noPlus) D.text('+', p[0], p[1], { size: 0.8, c, solo: true }); break; }
      case 'AC': { const r = S * 0.75; lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([p[0] - r * 0.55 + t * r * 1.1, p[1] - Math.sin(t * 2 * Math.PI) * r * 0.35]); } D.curve(pts, { c, lw: 1.8 }); break; }
      case 'I': { const r = S * 0.75; lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); const a = T(m - r * 0.55, 0), z = T(m + r * 0.55, 0); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 2, head: 8 }); break; }
      case 'D': case 'LED': case 'ZD': { const h = S * 0.55; lead(h); pl([[m - h, -h], [m - h, h], [m + h * 0.8, 0]], { f: c, fa: 0.25 }, true); ln(m + h * 0.8, -h, m + h * 0.8, h, { lw: 2.6 }); if (kind === 'ZD') { ln(m + h * 0.8, -h, m + h * 1.15, -h * 1.1, { lw: 2 }); ln(m + h * 0.8, h, m + h * 0.45, h * 1.1, { lw: 2 }); }
        if (kind === 'LED') { [0, 0.45].forEach(dx => { const a = T(m + dx * S, -h * 1.1), z = T(m + dx * S + S * 0.5, -h * 1.9); D.arrow(a[0], a[1], z[0], z[1], { c: 'yellow', lw: 1.6, head: 6 }); }); } break; }
      case 'SW': { const g = S * 0.8; ln(0, 0, m - g, 0); ln(m + g, 0, L, 0); const p = T(m - g, 0), q = T(m + g, 0); D.dot(p[0], p[1], S * 0.16, c); D.dot(q[0], q[1], S * 0.16, c); break; }   /* 開關的刀片在 live 裡畫（會動） */
      case 'LAMP': { const r = S * 0.7; lead(r); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2.2 }); const k = r * 0.68; D.line(p[0] - k, p[1] - k, p[0] + k, p[1] + k, { c, lw: 1.8 }); D.line(p[0] - k, p[1] + k, p[0] + k, p[1] - k, { c, lw: 1.8 }); break; }
      case 'AM': circ(S * 0.75, 'A'); break;
      case 'VM': circ(S * 0.75, 'V'); break;
      case 'M': circ(S * 0.75, 'M'); break;
      case 'F': { const w = S * 0.9; lead(w); pl([[m - w, -S * 0.3], [m + w, -S * 0.3], [m + w, S * 0.3], [m - w, S * 0.3]], {}, true); ln(m - w, 0, m + w, 0, { lw: 1.4 }); break; }
      case 'Q': { /* 基極從上方（垂直方向）進來；集極、射極在左右 */
        const r = S * 0.95; lead(r * 0.6); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2 }); ln(m - r * 0.6, 0, m - r * 0.25, -r * 0.4); ln(m + r * 0.6, 0, m + r * 0.25, -r * 0.4); ln(m - r * 0.35, -r * 0.4, m + r * 0.35, -r * 0.4, { lw: 3 }); ln(m, -r * 0.4, m, -r * 1.6);
        const a = T(m + r * 0.25, -r * 0.4), z = T(m + r * 0.62, 0); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 2, head: 7 }); break; }
      case 'PNP': { const r = S * 0.95; lead(r * 0.6); const p = T(m, 0); D.circle(p[0], p[1], r, { c, lw: 2 }); ln(m - r * 0.6, 0, m - r * 0.25, -r * 0.4); ln(m + r * 0.6, 0, m + r * 0.25, -r * 0.4); ln(m - r * 0.35, -r * 0.4, m + r * 0.35, -r * 0.4, { lw: 3 }); ln(m, -r * 0.4, m, -r * 1.6);
        const a = T(m + r * 0.6, 0), z = T(m + r * 0.28, -r * 0.36); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 2, head: 7 }); break; }   /* PNP：射極箭頭指向內 */
      case 'NMOS': case 'PMOS': { const r = S * 0.95, ch = -r * 0.55, gt = -r * 0.85; lead(r * 0.7); ln(m - r * 0.7, 0, m - r * 0.7, ch); ln(m + r * 0.7, 0, m + r * 0.7, ch);
        [[-0.85, -0.35], [-0.15, 0.15], [0.35, 0.85]].forEach(([a0, a1]) => ln(m + r * a0, ch, m + r * a1, ch, { lw: 3 }));   /* 增強型：通道三段 */
        ln(m - r * 0.8, gt, m + r * 0.8, gt, { lw: 2.4 }); ln(m, gt, m, -r * 1.7);
        const up = kind === 'NMOS', a = T(m, up ? -r * 0.05 : ch - r * 0.02), z = T(m, up ? ch + r * 0.04 : -r * 0.1); ln(m, 0, m, ch); D.arrow(a[0], a[1], z[0], z[1], { c, lw: 1.8, head: 6 }); break; }
      default: { const w = S * 1.1; lead(w); pl([[m - w, -S * 0.5], [m + w, -S * 0.5], [m + w, S * 0.5], [m - w, S * 0.5]], { f: c, fa: 0.12 }, true); }
    }
  }
  const symLen = (kind, S) => S * ({ R: 3.6, L: 3.6, Q: 3.6, PNP: 3.6, NMOS: 3.6, PMOS: 3.6, SW: 3.4, F: 3.4 }[kind] || 3.2);

  /* 元件描述：'R1=4Ω'、'V=12V'、{k:'R', id:'R1', v:'4Ω'}、'SW'… */
  function parseEl(e) {
    if (e && typeof e === 'object' && !Array.isArray(e) && !e.par) { const k = String(e.k || e.kind || e.type || 'Z').toUpperCase(); return { kind: KINDS[k] ? k : 'Z', id: pk.str(e.id, e.name || ''), v: pk.str(e.v != null ? e.v : e.value), open: e.open, label: e.label }; }
    const s = String(e).trim(), m = /^([A-Za-z]+)(\w*)\s*(?:[=:]\s*(.*))?$/.exec(s);
    if (!m) return { kind: 'Z', id: s, v: '' };
    let k = m[1].toUpperCase(), id = m[1] + m[2]; if (!KINDS[k]) { const k2 = Object.keys(KINDS).sort((a, b) => b.length - a.length).find(x => k.startsWith(x)); if (k2) k = k2; else { k = 'Z'; } }
    if (k === 'V' && /^V(OLT)?M/i.test(m[1])) k = 'VM';
    return { kind: k, id, v: pk.str(m[3]) };
  }
  K.pk.parseEl = parseEl;

  /* ---------- 串並聯排版 ---------- */
  function blk(e, D, S, o) {
    o = o || {};
    if (Array.isArray(e)) { const ch = e.map(x => blk(x, D, S, o)); return { t: 'ser', ch, w: ch.reduce((a, c) => a + c.w, 0), ha: Math.max(S, ...ch.map(c => c.ha)), hb: Math.max(S * 0.6, ...ch.map(c => c.hb)) }; }
    if (e && e.par) { const ch = arr(e.par).map(x => blk(x, D, S, o)), g = S * 1.0, pad = S * 0.9; let y = 0; ch.forEach((c, i) => { if (i) y += ch[i - 1].hb + g + c.ha; c.dy = y; }); return { t: 'par', ch, pad, w: Math.max(...ch.map(c => c.w)) + pad * 2, ha: ch[0].ha, hb: y + ch[ch.length - 1].hb }; }
    const el = parseEl(e), L = symLen(el.kind, S), lab = [/^(AM|VM|M)$/.test(el.id) ? '' : el.id === 'LAMP' ? '燈泡' : el.id, el.v].filter(Boolean).join(' '), lw = lab ? D.measure(lab, { size: 0.85 })[0] : 0;
    const sv = o.solve ? D.measure('888 mA，88.8 V', { size: 0.72 })[0] : 0;
    const tr = /^(Q|PNP|NMOS|PMOS)$/.test(el.kind);  /* 電晶體的基極／閘極引線往上伸，標籤要再高一點 */
    return { t: 'el', el, L, lab, tr, w: Math.max(L, lw + S * 0.6, sv + S * 0.4) + S * 0.6, ha: S * (tr ? 2.8 : 2.1), hb: o.solve ? S * 2.1 : S * 1.0 };
  }
  /* 解電路：只處理電阻性元件（R、燈泡、Z、電表理想化）與單一直流電源 */
  function req(b) { if (b.t === 'el') { const k = b.el.kind; if (k === 'R' || k === 'LAMP' || k === 'Z') { const r = val(b.el.v); return isFinite(r) ? r : NaN; } if (k === 'AM' || k === 'F' || k === 'SW' && !b.el.open) return 0; if (k === 'SW' && b.el.open) return Infinity; if (k === 'VM') return Infinity; if (k === 'V' || k === 'AC') return 0; return NaN; }
    if (b.t === 'ser') return b.ch.reduce((a, c) => a + req(c), 0); const g = b.ch.reduce((a, c) => a + 1 / req(c), 0); return g ? 1 / g : Infinity; }
  function dist(b, I) { b.I = I; if (b.t === 'el') { b.V = isFinite(b.r = req(b)) ? I * b.r : NaN; return; } if (b.t === 'ser') b.ch.forEach(c => dist(c, I)); else { const V = I * req(b); b.ch.forEach(c => { const r = req(c); dist(c, r === Infinity ? 0 : r ? V / r : I); }); } }

  D_('schematic', {
    subject: 'circuits',
    doc: "電路圖：只寫元件與串並聯結構，引擎自動排版、接線、轉角。元件寫法 'R1=4Ω'、'V=12V'、'C1=10μF'、'L1'、'SW'、'LAMP'、'AM'（安培計）、'VM'（伏特計）、'D'、'LED'、'Q'（NPN 電晶體）、'PNP'、'NMOS'、'PMOS'、'AC'、'I'（電流源）、'F'（保險絲）、'M'（馬達）。會動：{run:id} 電流流動",
    props: { loop: "整圈依序的元件，第一個通常是電源，例：['V=12V','R1=4Ω',{par:['R2=6Ω','R3=3Ω']},'SW']（par 裡每一項是一條支路，可再用陣列串聯）", solve: 'true＝引擎依歐姆定律算出每個電阻的電流與電壓並標出來（要有電源與電阻數值）', current: "電流方向箭頭：'cw' 順時針（預設）｜'none'", open: '開關斷開：true（開關 SW 畫成打開，solve 時視為斷路）' },
    keys: "元件 id（例如 'R1'）",
    state: n => ({ sw: n.spec.open ? 1 : 0 }),
    build(n, D, s, R) {
      const S = D.S, items = arr(s.loop || s.elements || s.items); if (!items.length) items.push('V=6V', 'R=3Ω');
      if (s.open) items.forEach((e, i) => { if (/^SW/i.test(typeof e === 'string' ? e : (e && e.k) || '')) items[i] = typeof e === 'string' ? { k: 'SW', id: e.replace(/[=:].*$/, ''), open: true } : Object.assign({}, e, { open: true }); });
      let src = null, rest = items; const first = parseEl(items[0]); if (!Array.isArray(items[0]) && !(items[0] && items[0].par) && /^(V|AC|I)$/.test(first.kind)) { src = first; rest = items.slice(1); }
      const top = blk(rest, D, S, { solve: !!s.solve });
      const srcL = src ? symLen(src.kind, S) : 0, left = 0, minW = S * 8, W = Math.max(minW, top.w + S * 1.6), Hh = Math.max(S * 5.5, top.hb + S * 2.4, srcL + S * 2), x0 = left, x1 = left + W, y0 = 0, y1 = Hh;
      n.wires = []; n.sws = []; n.lab = []; const wire = (a, b, c, d) => { if (Math.hypot(c - a, d - b) < 0.5) return; D.line(a, b, c, d, { c: 'ink', lw: 2.2 }); n.wires.push([a, b, c, d]); };
      const taken = [];
      const place = (b, x, y) => {
        if (b.t === 'el') { const c = 'ink', pad = (b.w - b.L) / 2; wire(x, y, x + pad, y); D.key(b.el.id || b.el.kind); symbol(D, b.el.kind, b.L, (a, q) => [x + pad + a, y + q], S, b.el.kind === 'LED' ? 'red' : c); wire(x + pad + b.L, y, x + b.w, y); if (b.lab) { D.text(b.lab, x + b.w / 2, y - S * (b.tr ? 1.95 : 1.25), { size: 0.85, c: 'blue', ay: 1 }); } if (b.el.kind === 'SW') n.sws.push({ x: x + pad + b.L / 2 - S * 0.8, y, len: S * 1.6, open: !!b.el.open }); b.cx = x + b.w / 2; b.cy = y; D.key(null); return; }
        if (b.t === 'ser') { let xx = x; b.ch.forEach(c => { place(c, xx, y); xx += c.w; }); return; }
        const xa = x + b.pad, xb = x + b.w - b.pad, last = b.ch[b.ch.length - 1].dy;
        wire(x, y, xa, y); wire(xb, y, x + b.w, y); wire(xa, y, xa, y + last); wire(xb, y, xb, y + last);
        D.dot(xa, y, S * 0.14, 'ink'); D.dot(xb, y, S * 0.14, 'ink');
        b.ch.forEach(c => { const cw = c.w, off = (xb - xa - cw) / 2; wire(xa, y + c.dy, xa + off, y + c.dy); place(c, xa + off, y + c.dy); wire(xa + off + cw, y + c.dy, xb, y + c.dy); });
      };
      /* 上邊：元件；左邊：電源（直放）；右邊、下邊：導線 */
      const tx = x0 + (W - top.w) / 2;
      wire(x0, y0, tx, y0); place(top, tx, y0); wire(tx + top.w, y0, x1, y0);
      wire(x1, y0, x1, y1); wire(x1, y1, x0, y1);
      if (src) { const sy = (y0 + y1) / 2 - srcL / 2; wire(x0, y1, x0, sy + srcL); D.key(src.id || src.kind); symbol(D, src.kind, srcL, src.kind === 'V' ? (a, q) => [x0 + q, sy + a] : (a, q) => [x0 - q, sy + srcL - a], S, 'red');  /* 電池：長板（＋）在上，順時針電流從＋端流出 */ D.key(null); wire(x0, sy, x0, y0); const lab = [src.id, src.v].filter(Boolean).join(' '); if (lab) D.text(lab, x0 - S * 1.3, (y0 + y1) / 2, { size: 0.85, c: 'red', ax: 1 }); }
      else wire(x0, y1, x0, y0);
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(() => { });
      n.loop = [x0, y0, x1, y1];
      /* 自動解 */
      if (s.solve && src && src.kind === 'V') {
        const Vs = val(src.v), Rt = req(top);
        if (isFinite(Vs) && isFinite(Rt) && Rt > 0) {
          const I = Vs / Rt; dist(top, I); D.stage();
          const walk = b => { if (b.t === 'el') { if (/^(R|LAMP|Z)$/.test(b.el.kind) && isFinite(b.V)) { const t = pk.eng(b.I, 'A') + '，' + pk.eng(b.V, 'V'); D.key((b.el.id || b.el.kind) + '值'); D.text(t, b.cx, b.cy + S * 1.05, { size: 0.72, c: 'teal', ay: 0 }); D.key(null); } return; } b.ch.forEach(walk); };
          walk(top);
          D.key('總和'); D.text('$R_{eq}$ = ' + pk.eng(Rt, 'Ω') + '　$I$ = ' + pk.eng(I, 'A'), (x0 + x1) / 2, y1 + S * 2.0, { size: 0.9, c: 'teal', ay: 0 }); D.key(null);
        } else if (isFinite(Vs) && Rt === Infinity) { D.stage(); D.text('斷路：I = 0', (x0 + x1) / 2, y1 + S * 2.0, { size: 0.9, c: 'red', ay: 0 }); }
      }
      /* 電流方向箭頭（下邊導線中間） */
      if (s.current !== 'none' && src) { const mx = (x0 + x1) / 2, ay = y1; D.key('I'); D.arrow(mx + S * 0.6, ay, mx - S * 0.6, ay, { c: 'gold', lw: 2.6, head: 11 }); D.text('$I$', mx, ay + S * 0.75, { size: 0.9, c: 'gold' }); D.key(null); }
      n.flowOk = !!src && !(s.open);
    },
    live(n, pen, t) {
      const ctx = pen.ctx, S = n.R.S;
      /* 開關刀片 */
      n.sws.forEach(w => { const open = n.st.sw > 0.5 || w.open ? 1 : 0, ang = -open * 0.55; ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + Math.cos(ang) * w.len, w.y + Math.sin(ang) * w.len); ctx.stroke(); });
      if (!n.flowOk || n.st.sw > 0.5 || !t) return;
      /* 電流：沿著導線跑的小點（順時針：上邊往右、右邊往下、下邊往左、左邊往上） */
      ctx.fillStyle = pen.col('gold'); const sp = S * 2.2, gap = S * 1.4;
      n.wires.forEach(w => { const [a, b, c, d] = w, L = Math.hypot(c - a, d - b); if (L < gap * 0.5) return; let sx = a, sy = b, ex = c, ey = d; const [x0, y0, x1, y1] = n.loop;
        const onLeft = Math.abs(a - x0) < 0.5 && Math.abs(c - x0) < 0.5, onBottom = Math.abs(b - y1) < 0.5 && Math.abs(d - y1) < 0.5, onRight = Math.abs(a - x1) < 0.5 && Math.abs(c - x1) < 0.5;
        const want = onLeft ? [0, -1] : onBottom ? [-1, 0] : onRight ? [0, 1] : (Math.abs(d - b) > 0.5 ? [0, (b < d ? 1 : -1) * (a < (x0 + x1) / 2 ? 1 : -1)] : [1, 0]);
        if ((c - a) * want[0] + (d - b) * want[1] < 0) { sx = c; sy = d; ex = a; ey = b; }
        const ph = ((t * sp) % gap + gap) % gap; for (let s = ph; s < L; s += gap) { const k = s / L; ctx.beginPath(); ctx.arc(sx + (ex - sx) * k, sy + (ey - sy) * k, S * 0.13, 0, 6.283); ctx.fill(); } });
    }
  });

  /* ---------- opamp ---------- */
  const OPF = { inverting: 'V_{out}=-\\frac{R_f}{R_{in}}V_{in}', noninverting: 'V_{out}=\\left(1+\\frac{R_f}{R_{in}}\\right)V_{in}', follower: 'V_{out}=V_{in}', integrator: 'V_{out}=-\\frac{1}{RC}\\int V_{in}\\,dt', differentiator: 'V_{out}=-RC\\frac{dV_{in}}{dt}', summing: 'V_{out}=-R_f\\left(\\frac{V_1}{R_1}+\\frac{V_2}{R_2}\\right)', comparator: 'V_{out}=+V_{sat}\\ \\text{若}\\ V_+>V_-' };
  D_('opamp', {
    subject: 'electronics', doc: '運算放大器電路（自動畫好輸入電阻、回授、接地與公式；有數值時算出增益）',
    props: { mode: "'inverting' 反相｜'noninverting' 非反相｜'follower' 電壓隨耦｜'integrator' 積分器｜'differentiator' 微分器｜'summing' 加法器｜'comparator' 比較器", rin: "輸入電阻，例 '10k'", rf: "回授電阻，例 '100k'", vin: '輸入電壓（選用，數字）', formula: 'false＝不顯示公式',
      ladder: "反相放大器前加 RC 梯形網路，並從輸出接回網路起點（RC 相移振盪器、RC 濾波串）：{stages:3, series:'C', c:'10nF', r:'10k'}（series 'C'＝串聯電容、並聯電阻接地；'R' 反過來）。只用在 mode 'inverting'" },
    keys: "'in' 輸入、'fb' 回授、'out' 輸出、'amp' 放大器、'ladder' RC 梯形網路（也可 'ladder1'～'ladder4' 單節）",
    build(n, D, s) {
      const S = D.S, mode = String(s.mode || 'inverting').toLowerCase(), c = 'ink', inv = !/^(noninverting|follower|comparator)$/.test(mode) || mode === 'comparator';
      const lad = s.ladder && mode === 'inverting' ? (L0 => { const sk = String(L0.series || 'C').toUpperCase() === 'R' ? 'R' : 'C'; return Object.assign({}, L0, { n: Math.max(1, Math.min(4, Math.round(+L0.stages || 3))), sk, hk: sk === 'C' ? 'R' : 'C', seg: S * 4.6 }); })(typeof s.ladder === 'object' ? s.ladder : {}) : null;
      const ax = S * 9, ay = 0, aw = S * 4.2, ah = S * 4.6; /* 三角形：左邊 x=ax，尖端 x=ax+aw */
      const minus = [ax, ay - ah * 0.25], plus = [ax, ay + ah * 0.25], out = [ax + aw, ay];
      D.key('amp'); D.poly([[ax, ay - ah / 2], [ax, ay + ah / 2], [ax + aw, ay]], true, { c: 'blue', f: 'blue', fa: 0.08, lw: 2.4 }); D.text('−', ax + S * 0.6, minus[1], { weight: 700 }); D.text('+', ax + S * 0.6, plus[1], { weight: 700 }); D.key(null);
      const W = (a, b, cc, d) => D.line(a, b, cc, d, { c, lw: 2.2 }), gnd = (x, y) => { W(x, y, x, y + S * 0.6); D.line(x - S * 0.6, y + S * 0.6, x + S * 0.6, y + S * 0.6, { c, lw: 2.2 }); D.line(x - S * 0.38, y + S * 0.85, x + S * 0.38, y + S * 0.85, { c, lw: 2 }); D.line(x - S * 0.16, y + S * 1.1, x + S * 0.16, y + S * 1.1, { c, lw: 1.8 }); };
      const R_ = (x1, y, x2, lab, key, kind) => { D.key(key); symbol(D, kind || 'R', x2 - x1, (a, q) => [x1 + a, y + q], S, c); if (lab) D.text(lab, (x1 + x2) / 2, y - S * 0.95, { size: 0.82, c: 'blue', ay: 1 }); D.key(null); };
      const ox = out[0] + S * 2.5; W(out[0], out[1], ox, out[1]); D.dot(ox, out[1], S * 0.15, 'ink'); D.key('out'); D.text('$V_{out}$', ox + S * 0.4, out[1], { ax: 0, c: 'gold' }); D.key(null);
      const inX = S * 0.5, rinTxt = s.rin ? '$R_{in}$ ' + s.rin : '$R_{in}$', rfTxt = s.rf ? '$R_f$ ' + s.rf : '$R_f$';
      const fbY = ay - ah / 2 - S * 2.2, nodeX = ax - S * 1.6;
      if (mode === 'follower') { W(ax - S * 1, minus[1], ax, minus[1]); W(ax - S * 1, minus[1], ax - S * 1, fbY); W(ax - S * 1, fbY, ox - S * 0.8, fbY); W(ox - S * 0.8, fbY, ox - S * 0.8, out[1]); D.dot(ox - S * 0.8, out[1], S * 0.14, 'ink'); W(inX, plus[1], ax, plus[1]); D.key('in'); D.text('$V_{in}$', inX - S * 0.3, plus[1], { ax: 1, c: 'gold' }); D.key(null); }
      else if (mode === 'comparator') { W(inX, plus[1], ax, plus[1]); W(inX, minus[1], ax, minus[1]); D.key('in'); D.text('$V_{in}$', inX - S * 0.3, plus[1], { ax: 1, c: 'gold' }); D.text('$V_{ref}$', inX - S * 0.3, minus[1], { ax: 1, c: 'teal' }); D.key(null); }
      else {
        const sig = mode === 'noninverting' ? plus : minus, other = mode === 'noninverting' ? minus : plus;
        /* 回授：從輸出拉到反相端上方 */
        W(nodeX, minus[1], ax, minus[1]); W(nodeX, minus[1], nodeX, fbY); D.dot(nodeX, minus[1], S * 0.14, 'ink');
        const fk = mode === 'integrator' ? 'C' : 'R', fx1 = nodeX + S * 1.2, fx2 = ox - S * 2.0;
        W(nodeX, fbY, fx1, fbY); R_(fx1, fbY, fx2, fk === 'C' ? '$C$' : rfTxt, 'fb', fk); W(fx2, fbY, ox - S * 0.8, fbY); W(ox - S * 0.8, fbY, ox - S * 0.8, out[1]); D.dot(ox - S * 0.8, out[1], S * 0.14, 'ink');
        if (mode === 'noninverting') { /* R_in 從反相端接地，訊號進 + 端 */ W(nodeX, minus[1], nodeX - S * 1.2, minus[1]); const gx = nodeX - S * 1.2; R_(gx - S * 3.6, minus[1], gx, rinTxt, 'rin'); gnd(gx - S * 3.6 - S * 0.0, minus[1]); W(inX, plus[1], ax, plus[1]); D.key('in'); D.text('$V_{in}$', inX - S * 0.3, plus[1], { ax: 1, c: 'gold' }); D.key(null); }
        else {
          const ik = mode === 'differentiator' ? 'C' : 'R';
          if (mode === 'summing') { [0, 1].forEach(i => { const yy = minus[1] - S * 1.6 + i * S * 3.2; R_(inX + S * 1.2, yy, nodeX - S * 0.8, '$R_' + (i + 1) + '$', 'in' + (i + 1)); W(inX, yy, inX + S * 1.2, yy); W(nodeX - S * 0.8, yy, nodeX, yy); D.text('$V_' + (i + 1) + '$', inX - S * 0.3, yy, { ax: 1, c: 'gold' }); }); W(nodeX, minus[1] - S * 1.6, nodeX, minus[1] + S * 1.6); }
          else { R_(inX + S * 1.2, minus[1], nodeX - S * 0.6, ik === 'C' ? '$C$' : rinTxt, 'rin', ik); W(inX, minus[1], inX + S * 1.2, minus[1]); W(nodeX - S * 0.6, minus[1], nodeX, minus[1]);
            if (lad) { /* RC 梯形網路：串聯元件一路往右接到 R_in，每節後面一個並聯元件接地；輸出從下方繞回網路起點 */
              const y = minus[1], x0 = inX - lad.n * lad.seg, yG = y + S * 3.8, yB = y + S * 6.4, lk = k => (lad[k.toLowerCase()] ? ' ' + lad[k.toLowerCase()] : '');
              for (let i = 0; i < lad.n; i++) { const xa = x0 + i * lad.seg, xb = xa + S * 3.4, nx = xa + lad.seg - (lad.seg - S * 3.4) / 2;
                D.key('ladder' + (i + 1)); symbol(D, lad.sk, xb - xa, (a, q) => [xa + a, y + q], S, c); D.text('$' + lad.sk + '_' + (i + 1) + '$' + lk(lad.sk), (xa + xb) / 2, y - S * 0.95, { size: 0.82, c: 'blue', ay: 1 });
                W(xb, y, xa + lad.seg, y); symbol(D, lad.hk, yG - y, (a, q) => [nx - q, y + a], S, c); D.text('$' + lad.hk + '_' + (i + 1) + '$' + lk(lad.hk), nx + S * 0.9, (y + yG) / 2, { size: 0.82, c: 'blue', ax: 0 }); D.key(null);
                D.dot(nx, y, S * 0.14, 'ink'); gnd(nx, yG); }
              D.key('fb'); W(ox, out[1], ox, yB); W(ox, yB, x0 - S * 0.8, yB); W(x0 - S * 0.8, yB, x0 - S * 0.8, y); W(x0 - S * 0.8, y, x0, y); D.key(null); D.dot(ox, out[1], S * 0.15, 'ink'); }
            else { D.key('in'); D.text('$V_{in}$', inX - S * 0.3, minus[1], { ax: 1, c: 'gold' }); D.key(null); } }
          W(ax - S * 0.8, plus[1], ax, plus[1]); gnd(ax - S * 0.8, plus[1]);
        }
        void other;
      }
      if (s.formula !== false && OPF[mode]) {
        D.stage(); let t = '$' + OPF[mode] + '$';
        if (lad) t = lad.n === 3 ? (lad.sk === 'C' ? '$f=\\frac{1}{2\\pi RC\\sqrt{6}}$' : '$f=\\frac{\\sqrt{6}}{2\\pi RC}$') + '\n起振：$R_f/R_{in}\\ge 29$' : '迴路相移 360°、增益 ≥ 1 才會起振'; const ri = val(s.rin), rf = val(s.rf);
        if (isFinite(ri) && isFinite(rf) && ri > 0 && (mode === 'inverting' || mode === 'noninverting')) { const g = mode === 'inverting' ? -rf / ri : 1 + rf / ri; t += '\n增益 = ' + pk.fmt(g, 2); const vi = val(s.vin); if (isFinite(vi)) t += '，$V_{out}$ = ' + pk.fmt(g * vi, 2) + ' V'; }
        D.key('formula'); D.text(t, ax + aw / 2, ay + ah / 2 + S * (lad ? 5.4 : 2.0), { ay: 0, c: 'teal', align: 'center' }); D.key(null);
      }
      void inv;
    }
  });

  /* ---------- pnjunction ---------- */
  D_('pnjunction', {
    subject: 'electronics', doc: 'PN 接面：P 區電洞、N 區電子、中間空乏區（偏壓改變寬度）。會動：{run:id} 載子移動（順偏時電流流過）',
    props: { bias: "'none' 無偏壓｜'forward' 順偏｜'reverse' 逆偏", battery: 'true 畫出外接電池' },
    keys: "'p'、'n'、'depletion'",
    build(n, D, s) {
      const S = D.S, bias = String(s.bias || 'none'), W = S * 18, H = S * 6, dw = bias === 'forward' ? S * 1.2 : bias === 'reverse' ? S * 5 : S * 2.8, mx = W / 2;
      n.pj = { W, H, dw, mx, bias };
      D.key('p'); D.rect(0, 0, mx, H, S * 0.3, { c: 'red', f: 'red', fa: 0.08 }); D.text('P 型', S * 0.4, -S * 0.5, { ax: 0, ay: 1, weight: 700, c: 'red' }); D.key(null);
      D.key('n'); D.rect(mx, 0, mx, H, S * 0.3, { c: 'blue', f: 'blue', fa: 0.08 }); D.text('N 型', W - S * 0.4, -S * 0.5, { ax: 1, ay: 1, weight: 700, c: 'blue' }); D.key(null);
      D.stage(); D.key('depletion'); D.rect(mx - dw / 2, 0, dw, H, 0, { c: 'grey', f: 'grey', fa: 0.25, dash: [5, 4], lw: 1.4 });
      const rows = 4; for (let r = 0; r < rows; r++) { const y = H * (r + 0.5) / rows; for (let k = 0; k < Math.max(1, Math.floor(dw / 2 / (S * 0.9))); k++) { D.text('−', mx - dw / 2 + S * 0.45 + k * S * 0.9, y, { size: 0.9, c: 'red', weight: 700, solo: true }); D.text('+', mx + dw / 2 - S * 0.45 - k * S * 0.9, y, { size: 0.9, c: 'blue', weight: 700, solo: true }); } }
      D.text('空乏區', mx, H + S * 0.5, { size: 0.85, ay: 0, c: 'grey' }); D.key(null);
      if (s.battery !== false && bias !== 'none') { D.stage(); const by = H + S * 2.6, fw = bias === 'forward'; D.line(0, H / 2, -S * 1.2, H / 2, { c: 'ink' }); D.line(-S * 1.2, H / 2, -S * 1.2, by, { c: 'ink' }); D.line(W, H / 2, W + S * 1.2, H / 2, { c: 'ink' }); D.line(W + S * 1.2, H / 2, W + S * 1.2, by, { c: 'ink' });
        const bx = mx - S * 1.6; D.line(-S * 1.2, by, bx, by, { c: 'ink' }); D.line(bx + S * 3.2, by, W + S * 1.2, by, { c: 'ink' }); symbol(D, 'V', S * 3.2, (a, q) => fw ? [bx + a, by + q] : [bx + S * 3.2 - a, by + q], S, 'gold', { noPlus: true });
        D.text(fw ? '順向偏壓：P 接 +' : '逆向偏壓：P 接 −', mx, by + S * 1.2, { size: 0.85, ay: 0, c: 'gold' }); D.text('+', fw ? bx - S * 0.5 : bx + S * 3.7, by - S * 0.6, { size: 0.85, c: 'gold', solo: true }); }
      /* 載子固定的「家」位置（用簡單的亂數表，不用 Math.random，重畫一樣） */
      const hs = [], es = []; let q = 7; const rnd = () => (q = (q * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 26; i++) { hs.push([rnd() * (mx - dw / 2 - S * 0.6) + S * 0.3, rnd() * (H - S * 0.6) + S * 0.3]); es.push([mx + dw / 2 + S * 0.3 + rnd() * (mx - dw / 2 - S * 0.6), rnd() * (H - S * 0.6) + S * 0.3]); }
      n.pj.hs = hs; n.pj.es = es;
    },
    live(n, pen, t) {
      const ctx = pen.ctx, S = n.R.S, P = n.pj, flow = P.bias === 'forward' ? 1 : 0, sp = S * 1.6;
      ctx.lineWidth = 1.6;
      P.hs.forEach((h, i) => { let x = h[0]; if (flow) x = ((h[0] + t * sp + i * 3) % P.W); else x = h[0] + Math.sin(t * 2 + i) * S * 0.12; if (!flow && x > P.mx - P.dw / 2 - S * 0.2) return; ctx.strokeStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, h[1], S * 0.2, 0, 6.283); ctx.stroke(); });
      P.es.forEach((e, i) => { let x = e[0]; if (flow) x = (((e[0] - t * sp - i * 3) % P.W) + P.W) % P.W; else x = e[0] + Math.cos(t * 2 + i) * S * 0.12; if (!flow && x < P.mx + P.dw / 2 + S * 0.2) return; ctx.fillStyle = pen.col('blue'); ctx.beginPath(); ctx.arc(x, e[1], S * 0.18, 0, 6.283); ctx.fill(); });
    }
  });

  /* ---------- rectifier ---------- */
  D_('rectifier', {
    subject: 'electronics', doc: '整流波形：上面輸入正弦波、下面輸出（半波／全波，可加電容濾波看漣波）。會動：{run:id} 掃描線',
    props: { mode: "'half' 半波｜'full' 全波（橋式）", filter: 'true＝加電容濾波（畫出漣波）', cycles: '畫幾個週期（預設 3）' },
    keys: "'in'、'out'",
    build(n, D, s) {
      const S = D.S, W = S * 20, H = S * 3.2, cyc = pk.num(s.cycles, 3), full = /full|bridge/.test(String(s.mode || 'half'));
      const F = t => Math.sin(t * cyc * 2 * Math.PI), out = t => { const v = F(t); return full ? Math.abs(v) : Math.max(0, v); };
      const plot = (y0, f, col, lab, key) => { D.key(key); D.line(0, y0, W, y0, { c: 'grey', lw: 1.2 }); D.line(0, y0 - H, 0, y0 + H, { c: 'grey', lw: 1.2 }); const pts = []; for (let i = 0; i <= 240; i++) { const t = i / 240; pts.push([t * W, y0 - f(t) * H * 0.85]); } D.poly(pts, false, { c: col, lw: 2.6 }); D.text(lab, -S * 0.4, y0 - H * 0.85, { ax: 1, c: col, size: 0.9 }); D.key(null); };
      plot(0, F, 'blue', '$V_{in}$', 'in'); D.stage();
      const y1 = H * 2 + S * 2.5;
      let g = out;
      if (s.filter) { const tau = full ? 7 : 7, per = 1 / cyc / (full ? 2 : 1); const vals = []; let v = 0; for (let i = 0; i <= 2400; i++) { const t = i / 2400, o = out(t); v = Math.max(o, v * Math.exp(-(1 / 2400) / (per * tau))); vals.push(v); } g = t => vals[Math.round(t * 2400)]; plot(y1, out, 'grey', '', 'raw'); }
      plot(y1, g, 'gold', '$V_{out}$', 'out');
      D.text(full ? '全波整流：負半週翻上來' : '半波整流：負半週被擋掉', W / 2, y1 + S * 1.0, { size: 0.85, ay: 0, c: 'teal' });
      n.rc = { W, H, y1 };
    },
    live(n, pen, t) { const ctx = pen.ctx, r = n.rc; if (!t) return; const x = ((t * 0.25) % 1) * r.W; ctx.strokeStyle = pen.col('accent'); ctx.globalAlpha *= 0.6; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x, -r.H); ctx.lineTo(x, r.y1 + r.H); ctx.stroke(); ctx.setLineDash([]); }
  });

  /* ---------- bands ---------- */
  D_('bands', {
    subject: 'electronics', doc: '能帶圖：導體／半導體／絕緣體並排比較能隙；會動：{run:id} 電子被激發跳到導帶',
    props: { show: "要畫哪幾個：['conductor','semiconductor','insulator']（預設三個）", gap: "半導體能隙文字，例 '1.1 eV'" },
    keys: "'conductor'、'semiconductor'、'insulator'",
    build(n, D, s) {
      const S = D.S, list = arr(s.show && Array.isArray(s.show) ? s.show : ['conductor', 'semiconductor', 'insulator']), NAME = { conductor: '導體', semiconductor: '半導體', insulator: '絕緣體' }, GAP = { conductor: -0.4, semiconductor: 1.6, insulator: 4.2 };
      const w = S * 5, bh = S * 2.4, top0 = 0; n.bd = [];
      list.forEach((k, i) => {
        const x = i * (w + S * 2.4), g = GAP[k] == null ? 1.6 : GAP[k], cbTop = top0, cbBot = cbTop + bh, vbTop = cbBot + g * S, vbBot = vbTop + bh;
        D.key(k); D.rect(x, cbTop, w, bh, S * 0.2, { c: 'blue', f: 'blue', fa: 0.12 }); D.rect(x, vbTop, w, bh, S * 0.2, { c: 'red', f: 'red', fa: 0.28 });
        D.text('導帶', x + w / 2, cbTop + bh / 2, { size: 0.8, c: 'blue' }); D.text('價帶', x + w / 2, vbTop + bh / 2, { size: 0.8, c: 'red' });
        if (g > 0.5) { D.arrow(x + w + S * 0.5, cbBot + 2, x + w + S * 0.5, vbTop - 2, { c: 'grey', lw: 1.4, head: 7 }); D.arrow(x + w + S * 0.5, vbTop - 2, x + w + S * 0.5, cbBot + 2, { c: 'grey', lw: 1.4, head: 7 }); D.text(k === 'semiconductor' && s.gap ? String(s.gap) : '$E_g$', x + w / 2, (cbBot + vbTop) / 2, { size: 0.8, c: 'grey' }); }
        else D.text('重疊', x + w + S * 0.3, (cbBot + vbTop) / 2, { size: 0.75, ax: 0, c: 'grey' });
        D.text(NAME[k] || k, x + w / 2, Math.max(vbBot, cbBot) + S * 0.8, { weight: 700, ay: 0 }); D.key(null); D.stage();
        n.bd.push({ x, w, cbTop, cbBot, vbTop, g });
      });
    },
    live(n, pen, t) { const ctx = pen.ctx, S = n.R.S; n.bd.forEach((b, i) => { const rate = b.g < 0.5 ? 1 : b.g < 3 ? 0.55 : 0; for (let k = 0; k < 5; k++) { const ph = (t * 0.6 + k * 0.2 + i * 0.13) % 1, x = b.x + b.w * (k + 0.5) / 5; let y = b.vbTop + S * 0.3; if (k / 5 < rate) { const u = Math.min(1, ph * 2); y = b.vbTop + S * 0.3 + (b.cbBot - S * 0.3 - (b.vbTop + S * 0.3)) * (u < 1 ? u * u * (3 - 2 * u) : 1); } ctx.fillStyle = pen.col('gold'); ctx.beginPath(); ctx.arc(x, y, S * 0.17, 0, 6.283); ctx.fill(); } }); }
  });

  /* ---------- 共用：數值座標圖（軸、刻度、曲線），座標由程式算 ---------- */
  function nice(x) { const e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e; }
  function frame(D, o) { /* o: {xmax, ymax, xlab, ylab, W, H, xlog:[a,b], ymin} → 回傳 X(), Y() */
    const S = D.S, W = o.W || S * 15, H = o.H || S * 8.5, ymin = o.ymin || 0;
    const X = o.xlog ? v => (Math.log10(v) - Math.log10(o.xlog[0])) / (Math.log10(o.xlog[1]) - Math.log10(o.xlog[0])) * W : v => v / o.xmax * W;
    const Y = v => H - (v - ymin) / (o.ymax - ymin) * H;
    D.key('axes');
    D.arrow(0, H, W + S * 0.8, H, { c: 'grey', lw: 1.4, head: 8 }); D.arrow(0, Math.max(H, Y(0)) , 0, -S * 0.8, { c: 'grey', lw: 1.4, head: 8 });
    if (ymin < 0) D.line(0, Y(0), W, Y(0), { c: 'grey', lw: 1, dash: [3, 4] });
    if (o.xlog) { for (let d = Math.ceil(Math.log10(o.xlog[0])); d <= Math.floor(Math.log10(o.xlog[1])); d++) { const v = Math.pow(10, d), x = X(v); D.line(x, H, x, H + S * 0.25, { c: 'grey', lw: 1 }); D.text(pk.eng(v, o.xu || ''), x, H + S * 0.45, { size: 0.62, c: 'grey', ay: 0 }); } }
    else { const st = nice(o.xmax / 5); for (let v = st; v <= o.xmax * 1.0001; v += st) { const x = X(v); D.line(x, H, x, H + S * 0.25, { c: 'grey', lw: 1 }); D.text(pk.fmt(v, 3), x, H + S * 0.45, { size: 0.62, c: 'grey', ay: 0 }); } }
    { const st = nice((o.ymax - ymin) / 5); for (let v = Math.ceil(ymin / st) * st; v <= o.ymax * 1.0001; v += st) { if (Math.abs(v) < st * 1e-6) continue; const y = Y(v); D.line(-S * 0.25, y, 0, y, { c: 'grey', lw: 1 }); D.text(pk.fmt(v, 3), -S * 0.4, y, { size: 0.62, c: 'grey', ax: 1 }); } }
    D.text(o.xlab || '', W + S * 1.0, H, { size: 0.8, ax: 0, c: 'ink' }); D.text(o.ylab || '', 0, -S * 1.3, { size: 0.8, ay: 1, c: 'ink' });
    D.key(null); D.stage(); return { X, Y, W, H };
  }
  const path = (D, fr, f, x0, x1, st, n) => { const pts = []; n = n || 160; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = f(x); if (isFinite(y)) pts.push([fr.X(x), fr.Y(y)]); } if (pts.length > 1) D.poly(pts, false, st); return pts; };

  /* ---------- ivcurve：二極體／齊納／BJT／MOSFET 特性曲線＋負載線＋工作點（全部由程式算） ---------- */
  D_('ivcurve', {
    subject: 'electronics',
    doc: "元件特性曲線（I-V），曲線、負載線、工作點 Q 都由程式算：二極體 mode:'diode'（vt 導通電壓）、齊納 'zener'（vz 崩潰電壓）、BJT 輸出特性 'bjt'（beta、ib 一組基極電流 μA、vcc＋rc 畫負載線、q 指定哪個 ib 是工作點）、MOSFET 輸出特性 'nmos'（vt 臨界電壓、k 單位 mA/V²、vgs 一組閘極電壓、vdd＋rd 畫負載線、q 指定哪個 vgs）。會動：{run:id} 工作點沿負載線移動",
    props: { mode: "'diode'｜'zener'｜'bjt'｜'nmos'", vt: '二極體導通電壓（預設 0.7）或 MOSFET 臨界電壓 Vt（預設 1）', vz: '齊納崩潰電壓（預設 5.1）', beta: 'BJT 的 β（預設 100）', ib: 'BJT 基極電流（μA）陣列，例 [10,20,30,40]', k: "MOSFET 的 k（mA/V²，I_D = k(V_GS−V_t)²，預設 0.5）", vgs: 'MOSFET 閘極電壓陣列，例 [2,3,4]', vcc: 'BJT 電源電壓（畫負載線）', rc: "BJT 集極電阻，例 '2kΩ'", vdd: 'MOSFET 電源電壓', rd: "MOSFET 汲極電阻，例 '1kΩ'", q: '工作點用哪一條（ib 或 vgs 的值）' },
    keys: "'axes'、'curves'、'c0'～'c5'（各條曲線）、'region'（飽和／三極區分界）、'load'、'q'",
    build(n, D, s) {
      const S = D.S, mode = String(s.mode || 'diode').toLowerCase(); n.q = null;
      if (mode === 'diode' || mode === 'zener') {
        const vt = pk.num(s.vt, 0.7), vz = pk.num(s.vz, 5.1), zen = mode === 'zener', Imax = 20;
        const xmin = zen ? -(vz + 1.5) : -1.5, xmax = Math.max(1.2, vt + 0.5);
        /* 用 Shockley 模型，讓 I 在 vt 附近約 1 mA 起飛 */
        const nVT = 0.026 * 1.8, Is = 1 / Math.exp(vt / nVT), I = v => v >= 0 ? Is * (Math.exp(v / nVT) - 1) : zen && v < -vz ? -(Math.exp((-v - vz) / 0.04) - 1) - Is : -Is * 0;
        const W = S * 15, H = S * 8.5, ox = -xmin / (xmax - xmin) * W, oy = H * 0.55;
        const X = v => ox + v / (xmax - xmin) * W, Y = i => oy - i / Imax * oy;
        D.key('axes'); D.arrow(0, oy, W + S * 0.6, oy, { c: 'grey', lw: 1.4, head: 8 }); D.arrow(ox, H, ox, -S * 0.6, { c: 'grey', lw: 1.4, head: 8 });
        D.text('$V_D$ (V)', W + S * 0.9, oy, { size: 0.8, ax: 0 }); D.text('$I_D$ (mA)', ox, -S * 1.1, { size: 0.8, ay: 1 });
        [vt].concat(zen ? [-vz] : []).forEach(v => { D.line(X(v), oy - S * 0.2, X(v), oy + S * 0.2, { c: 'grey', lw: 1 }); });
        D.key(null); D.stage(); D.key('curves');
        const pts = []; for (let k = 0; k <= 400; k++) { const v = xmin + (xmax - xmin) * k / 400, i = I(v); if (i > Imax * 1.05 || i < -Imax * 0.75) continue; pts.push([X(v), Y(i)]); } D.poly(pts, false, { c: 'blue', lw: 2.8 }); D.key(null); D.stage();
        D.key('region'); D.line(X(vt), Y(0), X(vt), Y(Imax), { c: 'gold', lw: 1.4, dash: [5, 4] }); const vAt = i => nVT * Math.log(i / Is + 1);   /* 曲線上電流 i 的位置，標籤放曲線右邊，不壓到陡升段 */
        D.label('導通 ' + pk.fmt(vt, 2) + ' V', X(vt), Y(Imax * 0.6), { size: 0.75, c: 'gold', cands: [[X(vAt(Imax * 0.6)) + S * 0.35, Y(Imax * 0.6), 0, 0.5], [X(vAt(Imax * 0.9)) + S * 0.35, Y(Imax * 0.9), 0, 0.5], [X(vt) - S * 0.3, Y(Imax * 0.85), 1, 0.5], [X(vt) - S * 0.3, Y(Imax * 0.5), 1, 0.5]] });
        D.text('順偏', X(xmax * 0.55), oy + S * 0.9, { size: 0.72, c: 'grey', ay: 0 }); D.text(zen ? '逆偏（幾乎沒電流）' : '逆偏：只有極小的漏電流', X(xmin * (zen ? 0.4 : 0.55)), oy - S * 0.8, { size: 0.72, c: 'grey' });
        if (zen) { D.line(X(-vz), oy, X(-vz), Y(-Imax * 0.7), { c: 'red', lw: 1.4, dash: [5, 4] }); D.text('崩潰 −' + pk.fmt(vz, 2) + ' V：電壓幾乎固定', X(-vz) + S * 0.3, Y(-Imax * 0.55), { size: 0.75, c: 'red', ax: 0 }); }
        D.key(null); n.iv = { X, Y, kind: 'diode' }; return;
      }
      const bjt = mode !== 'nmos';
      const list = arr(bjt ? (s.ib || [10, 20, 30, 40]) : (s.vgs || [2, 3, 4])).map(Number).filter(isFinite);
      const beta = pk.num(s.beta, 100), vt = pk.num(s.vt, 1), k = pk.num(s.k, 0.5);
      const sup = pk.num(bjt ? s.vcc : s.vdd, NaN), rl = K.pk.siVal(bjt ? s.rc : s.rd);
      const iOut = (p, v) => { if (bjt) { const ic = beta * p / 1000, sat = 0.2; return v <= 0 ? 0 : v < sat ? ic * v / sat : ic * (1 + (v - sat) / 100); }
        const ov = p - vt; if (ov <= 0) return 0; return v < ov ? k * (2 * ov * v - v * v) : k * ov * ov * (1 + (v - ov) * 0.02); };
      const xmax = isFinite(sup) ? sup * 1.15 : bjt ? 10 : 8, ymax0 = Math.max(...list.map(p => iOut(p, xmax))), ymax = isFinite(sup) && isFinite(rl) && rl > 0 ? Math.max(ymax0, sup / rl * 1000) * 1.12 : ymax0 * 1.15;
      const fr = frame(D, { xmax, ymax, xlab: bjt ? '$V_{CE}$ (V)' : '$V_{DS}$ (V)', ylab: bjt ? '$I_C$ (mA)' : '$I_D$ (mA)' });
      /* 負載線、工作點先算好：之後才畫，但標籤要先讓開 */
      const hasLoad = isFinite(sup) && isFinite(rl) && rl > 0, iMax = hasLoad ? sup / rl * 1000 : 0, qp = s.q != null ? Number(s.q) : list[Math.floor(list.length / 2)];
      let vq = NaN, iq = NaN; if (hasLoad) { let a = 0, b = sup; const g = v => iOut(qp, v) - (sup - v) / rl * 1000; for (let it = 0; it < 60; it++) { const m = (a + b) / 2; if (g(a) * g(m) <= 0) b = m; else a = m; } vq = (a + b) / 2; iq = (sup - vq) / rl * 1000; }
      const loadSeg = hasLoad ? [{ seg: [fr.X(0), fr.Y(iMax), fr.X(sup), fr.Y(0)] }, { seg: [fr.X(vq), fr.Y(iq), fr.X(vq), fr.Y(0)] }, { seg: [fr.X(vq), fr.Y(iq), fr.X(0), fr.Y(iq)] }] : [];
      D.key('curves');
      list.forEach((p, i) => { D.key('c' + i); const pts = path(D, fr, v => iOut(p, v), 0, xmax, { c: 'blue', lw: 2.4 }); const e = pts[pts.length - 1], tx = e[0] + S * 0.2;
        D.label((bjt ? '$I_B$=' + pk.fmt(p, 2) + 'μA' : '$V_{GS}$=' + pk.fmt(p, 2) + 'V'), e[0], e[1], { size: 0.66, c: 'blue', avoid: loadSeg, cands: [[tx, e[1], 0, 0.5], [tx, e[1] - S * 0.45, 0, 0.5], [tx, e[1] - S * 0.9, 0, 0.5], [e[0] - S * 0.2, e[1] - S * 0.3, 1, 1]] }); D.key(null); });
      D.stage(); D.key('region');
      const ic0 = Math.min(...list.map(p => iOut(p, xmax * 0.3)));   /* 最低那條曲線和橫軸之間的空隙 */
      if (bjt) { D.line(fr.X(0.2), fr.Y(0), fr.X(0.2), fr.Y(ymax * 0.95), { c: 'gold', lw: 1.3, dash: [5, 4] });
        D.label('飽和區', fr.X(0.2), fr.Y(ic0 / 2), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(0.2) + S * 0.25, fr.Y(ic0 / 2), 0, 0.5], [fr.X(0.2) + S * 0.25, fr.Y(ymax * 0.97), 0, 0], [fr.X(0.2) + S * 0.25, fr.Y(ymax * 0.6), 0, 0.5]] });
        D.label('主動區', fr.X(xmax * 0.6), fr.Y(ymax * 0.97), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(xmax * 0.6), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.75), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.6), fr.Y((ic0 + Math.max(...list.map(p => iOut(p, xmax * 0.6)))) / 2), 0.5, 0.5]] }); }
      else { const pts = []; for (let i = 0; i <= 60; i++) { const ov = (Math.max(...list) - vt) * 1.08 * i / 60; const y = k * ov * ov; if (y > ymax * 0.96) break; pts.push([fr.X(ov), fr.Y(y)]); } if (pts.length > 1) D.poly(pts, false, { c: 'gold', lw: 1.3, dash: [5, 4] });
        D.label('三極區', fr.X(0.15), fr.Y(ymax * 0.95), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(0.15), fr.Y(ymax * 0.97), 0, 0], [fr.X(0), fr.Y(ymax * 1.0) - S * 0.15, 0, 1], [fr.X(0.15), fr.Y(ymax * 0.75), 0, 0.5]] });
        D.label("Saturation (constant current)", fr.X(xmax * 0.62), fr.Y(ymax * 0.97), { size: 0.7, c: 'gold', avoid: loadSeg, cands: [[fr.X(xmax * 0.62), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.75), fr.Y(ymax * 0.97), 0.5, 0], [fr.X(xmax * 0.7), fr.Y(ymax * 1.0) - S * 0.15, 0.5, 1]] }); }
      D.key(null);
      if (hasLoad) {
        D.stage(); D.key('load'); D.line(fr.X(0), fr.Y(iMax), fr.X(sup), fr.Y(0), { c: 'red', lw: 2.2 });
        D.label('負載線', fr.X(sup * 0.25), fr.Y(iMax * 0.75), { size: 0.72, c: 'red', avoid: loadSeg.slice(1), cands: K.sideCands(D, '負載線', fr.X(0), fr.Y(iMax), fr.X(sup), fr.Y(0), { size: 0.72 }).filter(c => Math.hypot(c[0] - fr.X(vq), c[1] - fr.Y(iq)) > S * 3) });   /* 離工作點遠一點，留位置給 Q 的標籤 */ D.key(null);
        n.q = { vq, iq, sup, iMax, fr };
        D.stage(); D.key('q'); D.line(fr.X(vq), fr.Y(iq), fr.X(vq), fr.Y(0), { c: 'red', lw: 1, dash: [3, 4] }); D.line(fr.X(vq), fr.Y(iq), fr.X(0), fr.Y(iq), { c: 'red', lw: 1, dash: [3, 4] }); D.dot(fr.X(vq), fr.Y(iq), S * 0.22, 'red');
        D.label('Q（' + pk.fmt(vq, 2) + ' V, ' + pk.fmt(iq, 3) + ' mA）', fr.X(vq), fr.Y(iq), { size: 0.72, c: 'red', r: S * 0.35 }); D.key(null);
      }
    },
    live(n, pen, t) { const q = n.q; if (!q || !t) return; const ctx = pen.ctx, S = n.R.S, u = 0.5 + 0.42 * Math.sin(t * 1.2), v = q.sup * u, i = q.iMax * (1 - u);
      ctx.fillStyle = pen.col('accent'); ctx.globalAlpha *= 0.75; ctx.beginPath(); ctx.arc(q.fr.X(v), q.fr.Y(i), S * 0.18, 0, 6.283); ctx.fill(); }
  });

  /* ---------- transient：RC／RL 充放電（τ、63.2%、5τ 都由程式算） ---------- */
  D_('transient', {
    subject: 'electronics',
    doc: "RC／RL 暫態：充電或放電曲線，時間常數 τ、1τ 時的 63.2%（或 36.8%）、5τ 幾乎完成，都由程式算並標出。會動：{run:id} 點沿曲線走",
    props: { mode: "'rc'｜'rl'", action: "'charge' 充電（預設）｜'discharge' 放電", r: "電阻，例 '1kΩ'", c: "電容，例 '10μF'（rc）", l: "電感，例 '10mH'（rl）", v: "電源電壓，例 '5V'", show: "rc 時畫 'vc' 電容電壓（預設）或 'i' 電流" },
    keys: "'axes'、'curve'、'tau'、'five'、'formula'",
    build(n, D, s) {
      const S = D.S, rl = /rl/i.test(String(s.mode || 'rc')), dis = /dis|放/.test(String(s.action || '')), R = K.pk.siVal(s.r || '1k'), C = K.pk.siVal(s.c || '10u'), L = K.pk.siVal(s.l || '10m'), V = pk.num(K.pk.siVal(s.v || '5'), 5);
      const tau = rl ? L / R : R * C, showI = rl || /^i/.test(String(s.show || '')), tmax = tau * 6;
      const peak = showI ? V / R : V, unit = showI ? 'A' : 'V';
      const f = t => { const e = Math.exp(-t / tau); if (showI) return rl ? (dis ? peak * e : peak * (1 - e)) : peak * e * (dis ? -1 : 1); return dis ? V * e : V * (1 - e); };
      const neg = showI && !rl && dis;
      /* 時間用 τ 的工程單位 */
      const tu = tau >= 1 ? [1, 's'] : tau >= 1e-3 ? [1e-3, 'ms'] : tau >= 1e-6 ? [1e-6, 'μs'] : [1e-9, 'ns'];
      const ysc = Math.abs(peak) >= 1 ? [1, unit] : Math.abs(peak) >= 1e-3 ? [1e-3, 'm' + unit] : [1e-6, 'μ' + unit];
      const fr = frame(D, { xmax: tmax / tu[0], ymax: neg ? 0 : Math.abs(peak) / ysc[0] * 1.15, ymin: neg ? -Math.abs(peak) / ysc[0] * 1.15 : 0, xlab: '$t$ (' + tu[1] + ')', ylab: (showI ? '$i$' : '$v_C$') + ' (' + ysc[1] + ')' });
      const g = x => f(x * tu[0]) / ysc[0];
      D.key('curve'); path(D, fr, g, 0, tmax / tu[0], { c: 'blue', lw: 2.8 }); D.key(null); D.stage();
      const t1 = tau / tu[0], y1 = g(t1), y5 = g(5 * t1);
      D.key('tau'); D.line(fr.X(t1), fr.Y(0), fr.X(t1), fr.Y(y1), { c: 'gold', lw: 1.3, dash: [5, 4] }); D.line(fr.X(0), fr.Y(y1), fr.X(t1), fr.Y(y1), { c: 'gold', lw: 1.3, dash: [5, 4] }); D.dot(fr.X(t1), fr.Y(y1), S * 0.18, 'gold');
      const pct = (dis !== (showI && !rl && !dis) ? (dis ? 36.8 : 63.2) : 63.2);
      const t1lab = '1τ：' + pk.fmt(Math.abs(y1), 3) + ' ' + ysc[1] + '（' + (dis || (showI && !rl) ? '剩 36.8%' : pct + '%') + '）', rising = neg || !(dis || (showI && !rl));   /* 上升曲線：字放點的右下；下降曲線：放右上（曲線不在那邊） */
      { const bl = [fr.X(t1) + S * 0.35, fr.Y(y1) + S * 0.35, 0, 0], ab = [fr.X(t1) + S * 0.35, fr.Y(y1) - S * 0.35, 0, 1], lf = [fr.X(t1) - S * 0.35, fr.Y(y1) - S * 0.35, 1, 1]; D.label(t1lab, fr.X(t1), fr.Y(y1), { size: 0.72, c: 'gold', cands: rising ? [bl, lf, ab] : [ab, bl, lf] }); } D.key(null); D.stage();
      D.key('five'); D.dot(fr.X(5 * t1), fr.Y(y5), S * 0.15, 'teal'); D.label('5τ ≈ 完成', fr.X(5 * t1), fr.Y(y5), { size: 0.7, c: 'teal', cands: [[fr.X(5 * t1), fr.Y(y5) + (neg ? S * 0.45 : -S * 0.45), 0.5, neg ? 0 : 1], [fr.X(5 * t1), fr.Y(y5) + (neg ? -S * 0.45 : S * 0.45), 0.5, neg ? 1 : 0], [fr.X(5 * t1) - S * 0.3, fr.Y(y5) + (neg ? S * 0.45 : -S * 0.45), 1, neg ? 0 : 1]] }); D.key(null); D.stage();
      D.key('formula'); { const fl = 'τ = ' + (rl ? 'L/R' : 'RC') + ' = ' + pk.eng(tau, 's'), yA = Math.abs(peak) / ysc[0]; D.label(fl, fr.W * 0.62, fr.H / 2, { size: 0.85, c: 'teal', cands: [[fr.W * 0.62, fr.Y(neg ? -yA * 0.25 : yA * 0.3), 0.5, 0.5], [fr.W * 0.62, fr.Y(neg ? -yA * 0.75 : yA * 0.75), 0.5, 0.5], [fr.W * 0.62, fr.Y(neg ? -yA * 0.5 : yA * 0.5), 0.5, 0.5], [fr.W * 0.85, fr.Y(neg ? -yA * 0.5 : yA * 0.5), 0.5, 0.5]] }); } D.key(null);
      n.tr = { fr, g, tmax: tmax / tu[0] };
    },
    live(n, pen, t) { const r = n.tr; if (!r || !t) return; const ctx = pen.ctx, S = n.R.S, x = ((t * 0.18) % 1) * r.tmax; ctx.fillStyle = pen.col('accent'); ctx.beginPath(); ctx.arc(r.fr.X(x), r.fr.Y(r.g(x)), S * 0.2, 0, 6.283); ctx.fill(); }
  });

  /* ---------- bode：一階 RC 低通／高通的波德圖（f_c、−3 dB、−20 dB/dec 由程式算） ---------- */
  D_('bode', {
    subject: 'electronics',
    doc: "波德圖：一階 RC 低通或高通濾波器的增益（dB）與相位，截止頻率 f_c = 1/(2πRC)、−3 dB 點、每十倍頻 −20 dB 的斜率都由程式算並標出",
    props: { filter: "'lowpass'（預設）｜'highpass'", r: "電阻，例 '1kΩ'", c: "電容，例 '100nF'", phase: 'true＝下面再畫相位圖' },
    keys: "'axes'、'mag'、'asym'、'fc'、'phase'",
    build(n, D, s) {
      const S = D.S, hp = /high|高/.test(String(s.filter || '')), R = K.pk.siVal(s.r || '1k'), C = K.pk.siVal(s.c || '100n'), fc = 1 / (2 * Math.PI * R * C);
      const f0 = fc / 100, f1 = fc * 100, H = (f) => { const x = f / fc; return hp ? 20 * Math.log10(x / Math.sqrt(1 + x * x)) : -20 * Math.log10(Math.sqrt(1 + x * x)); };
      const ph = f => { const x = f / fc; return hp ? 90 - Math.atan(x) * 180 / Math.PI : -Math.atan(x) * 180 / Math.PI; };
      const Hh = s.phase ? S * 6 : S * 8.5;
      const fr = frame(D, { xlog: [f0, f1], xu: 'Hz', ymax: 5, ymin: -45, H: Hh, xlab: '$f$', ylab: '增益 (dB)' });
      D.key('mag'); path(D, fr, H, f0, f1, { c: 'blue', lw: 2.8 }, 200); D.key(null); D.stage();
      const fcSeg = [{ seg: [fr.X(fc), fr.Y(5), fr.X(fc), fr.Y(-45)] }];
      D.key('asym'); if (hp) { D.line(fr.X(f0), fr.Y(-40), fr.X(fc), fr.Y(0), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.line(fr.X(fc), fr.Y(0), fr.X(f1), fr.Y(0), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.label('+20 dB/十倍頻', fr.X(fc / 10), fr.Y(-20), { size: 0.68, c: 'grey', avoid: fcSeg, cands: K.sideCands(D, '+20 dB/十倍頻', fr.X(f0), fr.Y(-40), fr.X(fc), fr.Y(0), { size: 0.68 }) }); }
      else { D.line(fr.X(f0), fr.Y(0), fr.X(fc), fr.Y(0), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.line(fr.X(fc), fr.Y(0), fr.X(f1), fr.Y(-40), { c: 'grey', lw: 1.2, dash: [4, 4] }); D.label('−20 dB/十倍頻', fr.X(fc * 10), fr.Y(-20), { size: 0.68, c: 'grey', avoid: fcSeg, cands: K.sideCands(D, '−20 dB/十倍頻', fr.X(fc), fr.Y(0), fr.X(f1), fr.Y(-40), { size: 0.68 }) }); }
      D.key(null); D.stage();
      D.key('fc'); D.line(fr.X(fc), fr.Y(5), fr.X(fc), fr.Y(-45), { c: 'gold', lw: 1.3, dash: [5, 4] }); D.dot(fr.X(fc), fr.Y(H(fc)), S * 0.2, 'gold');
      { const xq = fr.X(fc), yq = fr.Y(H(fc)); D.label('$f_c$ = ' + pk.eng(fc, 'Hz') + '，−3 dB', xq, yq, { size: 0.74, c: 'gold', cands: hp ? [[xq + S * 0.35, yq + S * 0.5, 0, 0], [xq + S * 0.35, yq + S * 1.6, 0, 0], [xq - S * 0.35, yq - S * 0.5, 1, 1]] : [[xq - S * 0.35, yq + S * 0.5, 1, 0], [xq - S * 0.35, yq + S * 1.6, 1, 0], [xq + S * 0.35, yq - S * 0.5, 0, 1]] }); }
      D.label('$f_c=\\frac{1}{2\\pi RC}$', fr.X(hp ? f1 / 4 : f0 * 3), fr.Y(-30), { size: 0.8, c: 'teal', cands: [[fr.X(hp ? f1 / 4 : f0 * 3), fr.Y(-30)], [fr.X(hp ? f1 / 4 : f0 * 3), fr.Y(-20)], [fr.X(hp ? f1 / 8 : f0 * 6), fr.Y(-38)]] }); D.key(null);
      if (s.phase) { D.stage(); const y0 = Hh + S * 3; D.key('phase');
        const Yp = v => y0 + (hp ? (90 - v) : -v) / 90 * S * 4.5, X = fr.X; D.line(0, y0, fr.W, y0, { c: 'grey', lw: 1 }); D.line(0, y0, 0, y0 + S * 4.8, { c: 'grey', lw: 1 });
        const pts = []; for (let i = 0; i <= 200; i++) { const f = f0 * Math.pow(f1 / f0, i / 200); pts.push([X(f), Yp(ph(f))]); } D.poly(pts, false, { c: 'purple', lw: 2.6 });
        D.text(hp ? '+90°' : '0°', -S * 0.4, y0, { size: 0.62, c: 'grey', ax: 1 }); D.text(hp ? '0°' : '−90°', -S * 0.4, y0 + S * 4.5, { size: 0.62, c: 'grey', ax: 1 }); D.text('相位', -S * 0.4, y0 + S * 2.25, { size: 0.7, ax: 1, c: 'purple' });
        D.dot(X(fc), Yp(ph(fc)), S * 0.16, 'gold'); D.text((hp ? '+45°' : '−45°'), X(fc) + S * 0.3, Yp(ph(fc)), { size: 0.66, c: 'gold', ax: 0, bg: true }); D.key(null); }
    }
  });
})(Kinema);

/* Kinema — 圖表小工具（給數學、統計、工程、經濟、地理等包共用）：座標軸、刻度、函數曲線 */
(function (K) {
  'use strict';
  const pk = K.pk;
  /* 好看的刻度：回傳 [起, 終, 間距] 內的刻度值 */
  function ticks(a, b, n) {
    if (!(b > a)) { b = a + 1; } const raw = (b - a) / (n || 5), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p, st = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p, out = [];
    for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-6; v += st) out.push(+v.toFixed(10));
    return out;
  }
  /* 座標軸：o = {x:[x0,x1], y:[y0,y1], w, h, xl, yl, nx, ny, grid, xt, yt（自訂刻度 [[值,'字'],…]）, origin:true＝軸線穿過 0, noY} 回傳 {X, Y, x0,x1,y0,y1, w,h} */
  function axes(D, o) {
    const S = D.S, w = o.w || S * 16, h = o.h || S * 10, [x0, x1] = o.x || [0, 10], [y0, y1] = o.y || [0, 10];
    const X = v => (v - x0) / (x1 - x0) * w, Y = v => -(v - y0) / (y1 - y0) * h;
    const ax = o.origin && y0 < 0 && y1 > 0 ? Y(0) : 0, ay = o.origin && x0 < 0 && x1 > 0 ? X(0) : 0;
    const xt = o.xt || (o.nx === 0 ? [] : ticks(x0, x1, o.nx || 6).map(v => [v, pk.fmt(v, 3)])), yt = o.yt || (o.ny === 0 || o.noY ? [] : ticks(y0, y1, o.ny || 5).map(v => [v, pk.fmt(v, 3)]));
    if (o.grid) { xt.forEach(([v]) => D.line(X(v), 0, X(v), -h, { c: 'grey', lw: 0.6, op: 0.35 })); yt.forEach(([v]) => D.line(0, Y(v), w, Y(v), { c: 'grey', lw: 0.6, op: 0.35 })); }
    D.key('axes');
    D.arrow(0, ax, w + S * 0.8, ax, { c: 'ink', lw: 1.6, head: 8 }); if (!o.noY) D.arrow(ay, 0, ay, -h - S * 0.8, { c: 'ink', lw: 1.6, head: 8 });
    xt.forEach(([v, t]) => { if (o.origin && Math.abs(v) < 1e-9 && ay) return; D.line(X(v), ax, X(v), ax + S * 0.25, { c: 'ink', lw: 1.2 }); if (t !== '') D.text(t, X(v), ax + S * 0.4, { size: 0.68, ay: 0, c: 'grey', bg: !!o.origin }); });
    yt.forEach(([v, t]) => { if (o.origin && Math.abs(v) < 1e-9 && ax) return; D.line(ay, Y(v), ay - S * 0.25, Y(v), { c: 'ink', lw: 1.2 }); if (t !== '') D.text(t, ay - S * 0.4, Y(v), { size: 0.68, ax: 1, c: 'grey', bg: !!o.origin }); });
    if (o.xl) D.text(o.xl, w + S * 1.0, ax, { size: 0.8, ax: 0, c: 'ink' });
    if (o.yl && !o.noY) D.text(o.yl, ay, -h - S * 1.1, { size: 0.8, ay: 1, c: 'ink' });
    D.key(null);
    return { X, Y, x0, x1, y0, y1, w, h };
  }
  /* 函數曲線（自動切掉超出範圍的部分） */
  function plot(D, A, f, st, a, b, n) {
    a = a == null ? A.x0 : a; b = b == null ? A.x1 : b; n = n || 120; let seg = [];
    const out = [], flush = () => { if (seg.length > 1) out.push(D.poly(seg, false, st)); seg = []; };
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, y = f(x); if (!isFinite(y) || y < A.y0 - (A.y1 - A.y0) * 0.02 || y > A.y1 + (A.y1 - A.y0) * 0.02) { flush(); continue; } seg.push([A.X(x), A.Y(y)]); }
    flush(); return out;
  }
  /* 填色區域（a 到 b 之間、曲線下方） */
  function area(D, A, f, a, b, st, base) { const pts = [[A.X(a), A.Y(base || Math.max(A.y0, 0))]]; for (let i = 0; i <= 60; i++) { const x = a + (b - a) * i / 60; pts.push([A.X(x), A.Y(Math.min(A.y1, Math.max(A.y0, f(x))))]); } pts.push([A.X(b), A.Y(base || Math.max(A.y0, 0))]); return D.poly(pts, true, Object.assign({ c: null, f: 'blue', fa: 0.22 }, st)); }
  /* 範圍：資料的最小、最大，加一點邊 */
  function range(vals, pad, zero) { let a = Math.min(...vals), b = Math.max(...vals); if (zero) { a = Math.min(a, 0); b = Math.max(b, 0); } if (a === b) { a -= 1; b += 1; } const p = (b - a) * (pad == null ? 0.08 : pad); return [zero && a >= 0 ? a : a - p, b + p]; }
  /* 數字解析：'1/2'、'√2'、'pi/3'、'30°' */
  function val(v, d) { if (typeof v === 'number') return v; if (v == null) return d; let s = String(v).trim().replace(/π|pi/gi, 'P').replace(/°/g, ''); try { s = s.replace(/√\(?([0-9.]+)\)?/g, 'Math.sqrt($1)').replace(/(\d)P/g, '$1*P').replace(/P/g, 'Math.PI'); if (!/^[0-9+\-*/(). ]*$/.test(s.replace(/Math\.(sqrt|PI)/g, ''))) return d; const r = Function('"use strict";return (' + s + ')')(); return isFinite(r) ? r : d; } catch (e) { return d; } }
  /* 誤差函數（常態分配用） */
  function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
  Object.assign(pk, { ticks, axes, plot, area, range, val, erf, Phi: z => 0.5 * (1 + erf(z / Math.SQRT2)) });
})(Kinema);

/* Kinema — 電磁學、光學、熱學、近代物理（相對論、原子、量子）元件包
   場線、光線、循環路徑都是程式依物理公式算出來的，不靠模型手畫，所以一定正確 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num;
  K.defPack('em', { name: '電磁學', keys: ['電磁', '電場', '磁場', '電力線', '磁力線', '庫侖', '高斯', '電位', '等位', '電荷', '磁鐵', '螺線管', '線圈', '電磁感應', '法拉第', '冷次', '安培定律', '必歐沙伐', '勞倫茲', '右手定則', '電磁波', '電容器', '平行板', '外積', '力矩', 'electric field', 'magnetic field', 'coulomb', 'gauss', 'faraday', 'lenz', 'solenoid', 'lorentz', 'flux', 'induction', 'electromagnetic', 'cross product'],
    tip: '電場用 efield（給電荷位置與電量，場線程式自己算），磁場用 bfield，電磁感應用 induction，電磁波用 emwave，平行板電容用 platecap，右手定則／外積／勞倫茲力用 cross3。' });
  K.defPack('optics', { name: '光學', keys: ['光學', '透鏡', '凸透鏡', '凹透鏡', '面鏡', '凹面鏡', '凸面鏡', '焦距', '焦點', '成像', '實像', '虛像', '折射', '反射', '司乃耳', '全反射', '臨界角', '雙狹縫', '干涉', '繞射', '色散', '稜鏡', 'lens', 'mirror', 'refraction', 'snell', 'interference', 'diffraction', 'focal', 'optics', '光路'],
    tip: '透鏡與面鏡成像一律用 lens（給 f 與物距 u，像的位置、大小、虛實由程式算），折射用 refraction，雙狹縫用 doubleslit。' });
  K.defPack('thermo', { name: '熱學', keys: ['熱學', '熱力學', '理想氣體', '等溫', '絕熱', '等壓', '等容', '卡諾循環', '卡諾熱機', '卡諾', '奧圖', '狄塞爾', '熱機', '效率', '熵', 'pv圖', 'p-v', '氣體分子', '動力論', '內能', '比熱', 'thermodynamics', 'carnot', 'otto', 'diesel', 'isothermal', 'adiabatic', 'ideal gas', 'entropy', 'heat engine'],
    tip: 'P-V 圖與熱機循環用 pvcycle（process 指定），氣體分子運動用 gasbox（T 可用 set 改）。' });
  K.defPack('modern', { name: '近代物理（相對論、原子、量子）', keys: ['相對論', '狹義相對論', '廣義相對論', '時間膨脹', '長度收縮', '光錐', '時空圖', '閔可夫斯基', '勞侖茲因子', '同時性', '波耳', '能階', '光譜', '巴耳末', '氫原子', '半衰期', '放射性', '衰變', '量子', '波函數', '無限位能井', '薛丁格', '光電效應', 'relativity', 'time dilation', 'spacetime', 'minkowski', 'lorentz factor', 'bohr', 'spectrum', 'half-life', 'decay', 'quantum', 'wavefunction', 'photon'],
    tip: '相對論用 spacetime（時空圖）、lightclock（光鐘時間膨脹）；原子能階與光譜用 bohr；衰變用 halflife；量子井用 boxwave。數值都由程式算。' });

  /* ---------- 共用：數值積分畫場線 ---------- */
  function streamline(F, p0, o) {
    const h = o.h || 0.04, pts = [p0.slice()], b = o.box; let p = p0.slice();
    for (let i = 0; i < (o.max || 700); i++) {
      const f1 = F(p), m1 = Math.hypot(f1[0], f1[1]) || 1e-9, d1 = [f1[0] / m1 * o.dir, f1[1] / m1 * o.dir], mid = [p[0] + d1[0] * h / 2, p[1] + d1[1] * h / 2], f2 = F(mid), m2 = Math.hypot(f2[0], f2[1]) || 1e-9;
      p = [p[0] + f2[0] / m2 * o.dir * h, p[1] + f2[1] / m2 * o.dir * h];
      if (b && (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3])) { pts.push(p); break; }
      if (o.stop && o.stop(p)) { pts.push(p); break; }
      if (i % 3 === 2) pts.push(p);
    }
    return pts;
  }
  K.pk.streamline = streamline;
  /* 一條線（世界座標→px）畫成曲線，中間加箭頭 */
  function fieldLine(D, pts, T, c, lw) { if (pts.length < 3) return; const P = pts.map(T); D.poly(P, false, { c, lw: lw || 1.6 }); let L = 0; const acc = [0]; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); acc.push(L); } if (L < 40) return; const j = acc.findIndex(v => v >= L * 0.5); if (j > 0) D.arrow(P[j - 1][0], P[j - 1][1], P[j][0], P[j][1], { c, lw: lw || 1.6, head: 8 }); }

  /* ---------- efield ---------- */
  D_('efield', {
    subject: 'em', doc: '電場線：給點電荷的位置與電量，程式算出場線（從正電荷出發、到負電荷結束），線的疏密代表場強',
    props: { charges: "[{q:1, at:[-2,0], label:'q₁'}, {q:-1, at:[2,0]}]（at 用格子單位，約 -4～4）", lines: '每單位電量幾條線（預設 8）' },
    keys: "電荷的 label 或 'q0','q1'…",
    build(n, D, s) {
      const S = D.S, U = S * 2.1, Q = arr(s.charges).slice(0, 6).map((c, i) => ({ q: num(c.q, i ? -1 : 1), x: num((c.at || [])[0], i * 2 - 1), y: num((c.at || [])[1], 0), label: c.label, i }));
      if (!Q.length) Q.push({ q: 1, x: 0, y: 0, i: 0 });
      const xs = Q.map(c => c.x), ys = Q.map(c => c.y), box = [Math.min(...xs) - 2.6, Math.min(...ys) - 2.2, Math.max(...xs) + 2.6, Math.max(...ys) + 2.2];
      const T = p => [p[0] * U, -p[1] * U], F = p => { let ex = 0, ey = 0; Q.forEach(c => { const dx = p[0] - c.x, dy = p[1] - c.y, r2 = dx * dx + dy * dy + 1e-6, r3 = r2 * Math.sqrt(r2); ex += c.q * dx / r3; ey += c.q * dy / r3; }); return [ex, ey]; };
      const near = (p, sign) => Q.some(c => Math.sign(c.q) === sign && Math.hypot(p[0] - c.x, p[1] - c.y) < 0.28);
      const pos = Q.filter(c => c.q > 0), negs = Q.filter(c => c.q < 0), per = num(s.lines, 8), segs = [];
      const from = (pos.length ? pos : negs), dir = pos.length ? 1 : -1;
      D.stage();
      from.forEach(c => { const m = Math.max(4, Math.min(16, Math.round(per * Math.abs(c.q)))); for (let k = 0; k < m; k++) { const a = (k + 0.5) / m * 2 * Math.PI, p0 = [c.x + 0.3 * Math.cos(a), c.y + 0.3 * Math.sin(a)]; const pts = streamline(F, p0, { dir, box, stop: p => near(p, -dir) }); D.key('lines'); fieldLine(D, dir > 0 ? pts : pts.slice().reverse(), T, 'teal', 1.5); D.key(null); for (let i = 1; i < pts.length; i++) segs.push({ seg: T(pts[i - 1]).concat(T(pts[i])) }); } });
      D.stage();
      const taken = segs.slice();
      Q.forEach(c => { const [x, y] = T([c.x, c.y]), col = c.q > 0 ? 'red' : 'blue', r = S * (0.55 + 0.12 * Math.min(3, Math.abs(c.q))); D.key(c.label || 'q' + c.i); D.circle(x, y, r, { c: col, f: col, fa: 0.85 }); D.text(c.q > 0 ? '+' : '−', x, y, { weight: 700, c: 'white', solo: true }); taken.push([x - r, y - r, x + r, y + r]);
        D.key(null); });
      Q.forEach(c => { const [x, y] = T([c.x, c.y]), col = c.q > 0 ? 'red' : 'blue', r = S * (0.55 + 0.12 * Math.min(3, Math.abs(c.q))), lab = c.label || ((c.q > 0 ? '+' : '−') + (Math.abs(c.q) === 1 ? '' : Math.abs(c.q)) + 'q'); D.key(c.label || 'q' + c.i); D.label(lab, x, y, { r: r + S * 0.15, size: 0.85, c: col, weight: 700 }); D.key(null); });
    }
  });

  /* ---------- bfield ---------- */
  D_('bfield', {
    subject: 'em', doc: "磁場線：bar 條形磁鐵、wire 長直導線（電流進出紙面）、solenoid 螺線管、horseshoe 馬蹄形磁鐵。線的方向由程式依物理決定",
    props: { kind: "'bar'｜'wire'｜'solenoid'｜'horseshoe'", current: "wire：'out' 出紙面（⊙）｜'in' 入紙面（⊗）；solenoid：'right'｜'left'（N 極那一邊）" },
    keys: "'magnet'、'lines'",
    build(n, D, s) {
      const S = D.S, U = S * 2.1, kind = String(s.kind || 'bar'), T = p => [p[0] * U, -p[1] * U];
      if (kind === 'wire') {
        const out = String(s.current || 'out') !== 'in';
        D.key('lines'); [0.9, 1.6, 2.4, 3.2].forEach((r, i) => { D.circle(0, 0, r * U, { c: 'teal', lw: 1.6 }); [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2 + i * 0.4, x = r * U * Math.cos(a), y = r * U * Math.sin(a), d = out ? 1 : -1, tx = -Math.sin(a) * d, ty = Math.cos(a) * d; D.arrow(x - tx * 6, y - ty * 6, x + tx * 6, y + ty * 6, { c: 'teal', lw: 1.6, head: 8 }); }); }); D.key(null);
        D.key('wire'); D.circle(0, 0, S * 0.7, { c: 'gold', f: 'gold', fa: 0.25, lw: 2.4 }); if (out) D.dot(0, 0, S * 0.18, 'gold'); else { D.line(-S * 0.4, -S * 0.4, S * 0.4, S * 0.4, { c: 'gold', lw: 2.4 }); D.line(-S * 0.4, S * 0.4, S * 0.4, -S * 0.4, { c: 'gold', lw: 2.4 }); }
        D.text(out ? '電流流出紙面' : '電流流入紙面', 0, 3.6 * U, { size: 0.85, c: 'gold', ay: 0 }); D.key(null); return;
      }
      if (kind === 'solenoid') {
        const L = 3.2, R = 0.9, right = String(s.current || 'right') !== 'left';
        D.key('lines'); for (let k = -2; k <= 2; k++) { const y = k * 0.32; D.arrow(T([-L / 2 - 0.3, y])[0], T([0, y])[1], T([L / 2 + 0.3, y])[0], T([0, y])[1], { c: 'teal', lw: 1.5, head: 8 }); }
        [1.4, 2.0, 2.7].forEach(h => { const pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40; pts.push(T([(L / 2 + 0.3) * Math.cos(a) * (1 + h * 0.25), 0.6 + h * Math.sin(a)])); } D.curve(pts, { c: 'teal', lw: 1.5 }); const q = pts.map(p => [p[0], -p[1]]); D.curve(q, { c: 'teal', lw: 1.5 }); const m = pts[20], m2 = q[20]; D.arrow(m[0] + 6, m[1], m[0] - 6, m[1], { c: 'teal', lw: 1.5, head: 8 }); D.arrow(m2[0] + 6, m2[1], m2[0] - 6, m2[1], { c: 'teal', lw: 1.5, head: 8 }); }); D.key(null);
        D.key('magnet'); for (let i = 0; i < 9; i++) { const x = -L / 2 + i * L / 8; D.ellipse(x * U, 0, S * 0.35, R * U, { c: 'gold', lw: 2 }); } D.text(right ? 'N' : 'S', T([L / 2 + 0.55, 0])[0], 0, { weight: 700, c: 'red', ax: 0, solo: true }); D.text(right ? 'S' : 'N', T([-L / 2 - 0.55, 0])[0], 0, { weight: 700, c: 'blue', ax: 1, solo: true }); D.key(null);
        if (!right) n.D.L.forEach(p => { if (p.kind === 'arrow' && p.k === 'lines') { const a = p.a; p.a = [a[2], a[3], a[0], a[1]]; } });
        return;
      }
      /* 條形／馬蹄：用磁單極近似，N 出發到 S */
      const horse = kind === 'horseshoe', N0 = horse ? [-0.9, 0.9] : [1.15, 0], S0 = horse ? [0.9, 0.9] : [-1.15, 0];
      const F = p => { let bx = 0, by = 0; [[N0, 1], [S0, -1]].forEach(([c, q]) => { const dx = p[0] - c[0], dy = p[1] - c[1], r2 = dx * dx + dy * dy + 1e-6, r3 = r2 * Math.sqrt(r2); bx += q * dx / r3; by += q * dy / r3; }); return [bx, by]; };
      const inMag = p => horse ? false : Math.abs(p[0]) < 1.45 && Math.abs(p[1]) < 0.42, box = [-6, -4.2, 6, 4.2];
      D.key('lines'); const starts = []; if (horse) for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * 2 * Math.PI; starts.push([N0[0] + 0.25 * Math.cos(a), N0[1] + 0.25 * Math.sin(a)]); } else { [-0.3, -0.12, 0.12, 0.3].forEach(y => starts.push([1.5, y])); [0.75, 1.05, 1.35].forEach(x => { starts.push([x, 0.47]); starts.push([x, -0.47]); }); }
      for (const p0 of starts) { const pts = streamline(F, p0, { dir: 1, box, max: 1400, stop: p => Math.hypot(p[0] - S0[0], p[1] - S0[1]) < 0.25 || inMag(p) }); fieldLine(D, pts, T, 'teal', 1.5); } D.key(null);
      D.stage(); D.key('magnet');
      if (horse) { const P = [[-1.2, 1.1], [-1.2, -0.6], [-0.2, -1.4], [0.2, -1.4], [1.2, -0.6], [1.2, 1.1], [0.6, 1.1], [0.6, -0.4], [0, -0.8], [-0.6, -0.4], [-0.6, 1.1]].map(T); D.poly(P, true, { c: 'grey', f: 'grey', fa: 0.25, lw: 2 }); D.rect(T([-1.2, 1.1])[0], T([0, 1.1])[1], 0.6 * U, 0.45 * U, 2, { c: 'red', f: 'red', fa: 0.8 }); D.rect(T([0.6, 1.1])[0], T([0, 1.1])[1], 0.6 * U, 0.45 * U, 2, { c: 'blue', f: 'blue', fa: 0.8 }); D.text('N', T([-0.9, 1.33])[0], T([0, 1.33])[1], { weight: 700, c: 'white', solo: true }); D.text('S', T([0.9, 1.33])[0], T([0, 1.33])[1], { weight: 700, c: 'white', solo: true }); }
      else { D.rect(-1.45 * U, -0.42 * U, 1.45 * U, 0.84 * U, 3, { c: 'blue', f: 'blue', fa: 0.85 }); D.rect(0, -0.42 * U, 1.45 * U, 0.84 * U, 3, { c: 'red', f: 'red', fa: 0.85 }); D.text('S', -0.72 * U, 0, { weight: 700, c: 'white', solo: true }); D.text('N', 0.72 * U, 0, { weight: 700, c: 'white', solo: true }); }
      D.key(null);
    }
  });

  /* ---------- induction ---------- */
  D_('induction', {
    subject: 'em', doc: '電磁感應：磁鐵在線圈中進出，檢流計指針跟著磁通量變化率擺動（法拉第、冷次定律）。會動：{run:id}',
    props: { turns: '線圈匝數（畫的圈數，預設 6）' },
    keys: "'coil'、'meter'、'magnet'",
    build(n, D, s) {
      const S = D.S, nt = Math.max(3, Math.min(10, num(s.turns, 6))), cx = 0, cw = S * 6, ch = S * 4;
      D.key('coil'); for (let i = 0; i < nt; i++) { const x = cx - cw / 2 + i * cw / (nt - 1); D.ellipse(x, 0, S * 0.5, ch / 2, { c: 'gold', lw: 2.2 }); } D.key(null);
      const mx = S * 2, my = ch / 2 + S * 3.4, R = S * 1.8;
      D.line(cx - cw / 2, ch / 2, cx - cw / 2, my, { c: 'ink' }); D.line(cx - cw / 2, my, mx - R, my, { c: 'ink' }); D.line(cx + cw / 2, ch / 2, cx + cw / 2, my, { c: 'ink' }); D.line(cx + cw / 2, my, mx + R, my, { c: 'ink' });
      D.key('meter'); D.circle(mx, my, R, { c: 'ink', lw: 2.2 }); D.arc(mx, my + R * 0.35, R * 0.8, -Math.PI * 0.8, -Math.PI * 0.2, { c: 'grey', lw: 1.4 }); D.text('G', mx, my + R * 0.55, { size: 0.9, weight: 700, solo: true }); D.key(null);
      D.text('檢流計', mx, my + R + S * 0.4, { size: 0.8, c: 'grey', ay: 0 });
      n.ind = { cw, ch, mx, my, R, x0: -cw / 2 - S * 7 };
      D.line(n.ind.x0 - S * 3, -ch / 2 - S * 1.2, n.ind.x0 - S * 3, -ch / 2 - S * 1.2, { c: null });   /* 預留磁鐵移動範圍 */
      D.line(cw / 2 + S, ch / 2, cw / 2 + S, ch / 2, { c: null });
    },
    live(n, pen, t) {
      const ctx = pen.ctx, S = n.R.S, I = n.ind, w = 1.3, xc = I.x0 + S * 1.5 + (Math.sin(t * w - Math.PI / 2) + 1) / 2 * S * 6.5, v = Math.cos(t * w - Math.PI / 2) * 0, vel = Math.cos(t * w - Math.PI / 2);
      void v; const mw = S * 3.6, mh = S * 1.3;
      ctx.fillStyle = pen.col('blue'); ctx.fillRect(xc - mw / 2, -mh / 2, mw / 2, mh); ctx.fillStyle = pen.col('red'); ctx.fillRect(xc, -mh / 2, mw / 2, mh);
      ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.round(S * 0.9) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('S', xc - mw / 4, 0); ctx.fillText('N', xc + mw / 4, 0);
      const ang = -Math.PI / 2 + (t ? vel * 0.6 : 0); ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(I.mx, I.my + I.R * 0.35); ctx.lineTo(I.mx + Math.cos(ang) * I.R * 0.75, I.my + I.R * 0.35 + Math.sin(ang) * I.R * 0.75); ctx.stroke();
    }
  });

  /* ---------- emwave ---------- */
  D_('emwave', {
    subject: 'em', doc: '電磁波：電場 E（上下）與磁場 B（前後，斜畫表示垂直紙面）同相位一起往前傳。會動：{run:id}',
    props: { cycles: '畫幾個波長（預設 2）' },
    keys: "'E'、'B'",
    build(n, D, s) { const S = D.S, L = S * 18, A = S * 3; n.ew = { L, A, cyc: num(s.cycles, 2) }; D.arrow(0, 0, L + S, 0, { c: 'grey', lw: 1.6 }); D.text('傳播方向', L + S * 1.3, 0, { size: 0.8, c: 'grey', ax: 0 }); D.line(0, -A * 1.1, 0, A * 1.1, { c: null }); D.line(0, A * 1.15, A, A * 1.15, { c: null });
      D.key('E'); D.text('$\\vec E$', -S * 0.6, -A, { c: 'blue', ax: 1 }); D.key(null); D.key('B'); D.text('$\\vec B$', -S * 0.6 - A * 0.5, A * 0.45, { c: 'red', ax: 1 }); D.key(null); },
    live(n, pen, t) { const ctx = pen.ctx, W = n.ew, k = W.cyc * 2 * Math.PI / W.L; const wv = (col, f) => { ctx.strokeStyle = pen.col(col); ctx.lineWidth = 2.4; ctx.beginPath(); for (let i = 0; i <= 160; i++) { const x = W.L * i / 160, a = Math.sin(k * x - t * 3) * W.A, p = f(x, a); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); ctx.globalAlpha *= 0.35; ctx.lineWidth = 1; for (let i = 0; i <= 24; i++) { const x = W.L * i / 24, a = Math.sin(k * x - t * 3) * W.A, p = f(x, a); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(p[0], p[1]); ctx.stroke(); } ctx.globalAlpha /= 0.35; };
      wv('blue', (x, a) => [x, -a]); wv('red', (x, a) => [x - a * 0.5, a * 0.45]); }
  });

  /* ---------- platecap ---------- */
  D_('platecap', {
    subject: 'em', doc: '平行板電容器：兩板電荷、板間均勻電場、可插介電質；公式 C=εA/d',
    props: { dielectric: 'true＝板間插介電質', v: "電壓文字，例 '12 V'", formula: 'false＝不顯示公式' },
    keys: "'plus'、'minus'、'field'、'dielectric'",
    build(n, D, s) { const S = D.S, W = S * 12, d = S * 6;
      D.key('plus'); D.rect(0, 0, W, S * 0.5, 2, { c: 'red', f: 'red', fa: 0.8 }); for (let i = 0; i < 8; i++) D.text('+', S * 0.8 + i * (W - S * 1.6) / 7, -S * 0.6, { c: 'red', weight: 700, solo: true }); D.key(null);
      D.key('minus'); D.rect(0, d, W, S * 0.5, 2, { c: 'blue', f: 'blue', fa: 0.8 }); for (let i = 0; i < 8; i++) D.text('−', S * 0.8 + i * (W - S * 1.6) / 7, d + S * 1.1, { c: 'blue', weight: 700, solo: true }); D.key(null);
      if (s.dielectric) { D.key('dielectric'); D.rect(S * 0.6, S * 1.0, W - S * 1.2, d - S * 1.5, S * 0.3, { c: 'purple', f: 'purple', fa: 0.12, dash: [5, 4] }); D.key(null); }
      D.stage(); D.key('field'); for (let i = 0; i < 6; i++) { const x = S * 1.3 + i * (W - S * 2.6) / 5; D.arrow(x, S * 0.8, x, d - S * 0.3, { c: 'teal', lw: 1.8 }); } D.text('$\\vec E$', W + S * 0.6, d / 2, { c: 'teal', ax: 0 }); D.key(null);
      D.line(-S * 1.2, S * 0.25, -S * 1.2, d + S * 0.25, { c: 'grey', lw: 1.2 }); D.text('$d$', -S * 1.6, d / 2, { ax: 1, c: 'grey' }); if (s.v) D.text(String(s.v), W / 2, -S * 1.9, { c: 'gold', size: 0.9 });
      if (s.formula !== false) { D.stage(); D.text('$C=\\frac{\\varepsilon A}{d}$　$E=\\frac{V}{d}$', W / 2, d + S * 2.3, { c: 'teal', ay: 0 }); } }
  });

  /* ---------- cross3：外積／右手定則 ---------- */
  D_('cross3', {
    subject: 'em', also: ['linalg', 'physics'], doc: '外積（右手定則）：給 a、b 兩個 3D 向量，程式算出 a×b 並用斜視 3D 畫出三軸、三個向量與平行四邊形面積。勞倫茲力 F=qv×B、力矩 τ=r×F 都用它',
    props: { a: '[x,y,z]', b: '[x,y,z]', labels: "三個向量的名稱，例 ['\\\\vec v','\\\\vec B','\\\\vec F']", area: 'false＝不畫平行四邊形' },
    keys: "'a'、'b'、'c'",
    build(n, D, s) {
      const S = D.S, a = arr(s.a).map(Number), b = arr(s.b).map(Number); while (a.length < 3) a.push(0); while (b.length < 3) b.push(0); if (!s.a) { a[0] = 2; } if (!s.b) { b[1] = 2; }
      const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], M = Math.max(1e-6, ...a.concat(b, c).map(Math.abs)), U = S * 4.2 / M;
      const P = v => [(v[1] - v[0] * 0.55) * U, -(v[2] - v[0] * 0.4) * U]; /* 斜投影（右手系）：x 軸朝外（畫在左下）、y 軸向右、z 軸向上 */
      const L = M * 1.25, ax = [[[L, 0, 0], 'x'], [[0, L, 0], 'y'], [[0, 0, L], 'z']];
      ax.forEach(([v, t]) => { const p = P(v), q = P(v.map(x => -x * 0.35)); D.line(q[0], q[1], p[0], p[1], { c: 'grey', lw: 1.2, dash: [4, 4] }); D.text(t, p[0] + (p[0] >= 0 ? S * 0.5 : -S * 0.5), p[1] - S * 0.2, { c: 'grey', size: 0.85 }); });
      const lab = arr(s.labels), O = P([0, 0, 0]);
      if (s.area !== false) { const q = [a, a.map((x, i) => x + b[i]), b].map(P); D.key('area'); D.poly([O, q[0], q[1], q[2]], true, { c: null, f: 'gold', fa: 0.18 }); D.key(null); }
      D.stage(); const taken = [];
      [[a, 'blue', lab[0] || '$\\vec a$', 'a'], [b, 'red', lab[1] || '$\\vec b$', 'b'], [c, 'green', lab[2] || '$\\vec a\\times\\vec b$', 'c']].forEach(([v, col, t, k], i) => { if (Math.hypot(...v) < 1e-9) return; const p = P(v); D.key(k); D.arrow(O[0], O[1], p[0], p[1], { c: col, lw: 3, head: 12 }); D.key(null); D.stage(); });
      [[a, 'blue', lab[0] || '$\\vec a$', 'a'], [b, 'red', lab[1] || '$\\vec b$', 'b'], [c, 'green', lab[2] || '$\\vec a\\times\\vec b$', 'c']].forEach(([v, col, t, k]) => { if (Math.hypot(...v) < 1e-9) return; const p = P(v), L2 = Math.hypot(p[0], p[1]) || 1, lt = /\$/.test(t) ? t : '$' + t + '$'; D.key(k); D.label(lt, p[0], p[1], { c: col, dirs: [[p[0] / L2, p[1] / L2], [-p[1] / L2, p[0] / L2], [p[1] / L2, -p[0] / L2], [0, -1], [0, 1]] }); D.key(null); });
      D.text('$\\vec a\\times\\vec b$ = (' + c.map(x => pk.fmt(x, 2)).join(', ') + ')', 0, S * 5.2, { size: 0.85, c: 'green', ay: 0 });
    }
  });

  /* ---------- lens：透鏡與面鏡成像 ---------- */
  D_('lens', {
    subject: 'optics', doc: '透鏡／面鏡成像光路圖：給焦距 f 與物距 u，程式算出像距、放大率、虛實與正倒，畫出兩條主光線（虛像畫虛線延長）',
    props: { kind: "'convex' 凸透鏡｜'concave' 凹透鏡｜'concave-mirror' 凹面鏡｜'convex-mirror' 凸面鏡", f: '焦距（正數，例 2）', u: '物距（例 3）', h: '物高（預設 1）', info: 'false＝不顯示像的性質文字' },
    keys: "'object'、'image'、'ray1'、'ray2'",
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'convex'), mirror = /mirror/.test(kind), conv = kind === 'convex' || kind === 'concave-mirror';
      const f = Math.abs(num(s.f, 2)) * (conv ? 1 : -1), u = Math.max(0.2, num(s.u, 3)), h = num(s.h, 1);
      const inf = Math.abs(u - f) < 1e-3, v = inf ? Infinity : 1 / (1 / f - 1 / u), m = inf ? Infinity : -v / u, hi = m * h;
      const xi = mirror ? -v : v, real = v > 0;
      const span = Math.max(u, Math.abs(f) * 2.2, isFinite(v) ? Math.min(Math.abs(v), u * 4 + 6) : 0) + 1, U = S * 15 / (Math.max(u, Math.abs(f) * 2) + (isFinite(v) && (!mirror || !real) ? Math.min(Math.abs(xi), u * 3) : 0) + 2);
      const X = x => x * U, Y = y => -y * U, Hm = Math.max(Math.abs(h), isFinite(hi) ? Math.min(Math.abs(hi), Math.abs(h) * 4) : 0) * 1.3 + 0.4;
      const xmin = mirror ? -Math.max(u, Math.abs(f) * 2, real && isFinite(v) ? Math.min(v, u * 4) : 0) - 1 : -Math.max(u, Math.abs(f) * 2) - 1, xmax = mirror ? (real || !isFinite(v) ? 1 : Math.min(-xi + 0, 0) + Math.min(Math.abs(xi), u * 4) + 1) : Math.max(Math.abs(f) * 2, isFinite(v) ? Math.min(Math.abs(v), u * 4) : 0) + 1;
      void span;
      D.line(X(xmin), 0, X(Math.max(xmax, 1)), 0, { c: 'grey', lw: 1.2 });
      /* 鏡片／鏡面 */
      D.key('lens');
      if (!mirror) { const H = Hm * U; if (conv) D.ellipse(0, 0, S * 0.35, H, { c: 'blue', f: 'blue', fa: 0.15 }); else { D.poly([[-S * 0.5, -H], [S * 0.5, -H], [S * 0.15, 0], [S * 0.5, H], [-S * 0.5, H], [-S * 0.15, 0]], true, { c: 'blue', f: 'blue', fa: 0.15 }); } }
      else { const H = Hm * U, pts = []; for (let i = -10; i <= 10; i++) { const y = H * i / 10, x = (conv ? 1 : -1) * y * y / (H * 8); pts.push([x, y]); } D.curve(pts, { c: 'blue', lw: 3 }); for (let i = -9; i <= 9; i += 2) { const y = H * i / 10, x = (conv ? 1 : -1) * y * y / (H * 8); D.line(x, y, x + S * 0.4, y + S * 0.3, { c: 'blue', lw: 1 }); } }
      D.key(null);
      /* 焦點 F、2F */
      const fx = [[-Math.abs(f), 'F'], [-2 * Math.abs(f), '2F']].concat(mirror ? [] : [[Math.abs(f), "F'"], [2 * Math.abs(f), "2F'"]]);
      if (mirror && !conv) fx.splice(0, 2, [Math.abs(f), 'F']);
      fx.forEach(([x]) => { D.dot(X(x), 0, S * 0.14, 'grey'); });
      /* 物體 */
      D.stage(); D.key('object'); D.arrow(X(-u), 0, X(-u), Y(h), { c: 'green', lw: 3, head: 12 }); D.key(null);
      /* 光線：打到鏡面後，實像就射向像點，虛像就從像點「好像」射出來 */
      const O = [X(-u), Y(h)], I = isFinite(v) ? [X(xi), Y(hi)] : null, far = X(mirror ? xmin : xmax);
      const ray = (P, key, col) => { D.key(key); D.line(O[0], O[1], P[0], P[1], { c: col, lw: 1.8 });
        let dx, dy; if (!I) { /* 平行出射 */ const dir = mirror ? -1 : 1; if (key === 'ray1') { const Fp = mirror ? [X(-f), 0] : [X(f), 0]; dx = (Fp[0] - P[0]) * (mirror ? 1 : 1); dy = Fp[1] - P[1]; } else { dx = dir; dy = (P[1] - O[1]) / (P[0] - O[0] || 1) * (mirror ? -1 : 1) * dir; } }
        else if (real) { dx = I[0] - P[0]; dy = I[1] - P[1]; } else { dx = P[0] - I[0]; dy = P[1] - I[1]; D.line(I[0], I[1], P[0], P[1], { c: col, lw: 1.4, dash: [5, 5] }); }
        const t = (far - P[0]) / (dx || 1e-9); const end = t > 0 ? [P[0] + dx * t, P[1] + dy * t] : [P[0] + dx * 3, P[1] + dy * 3]; const lim = Hm * U * 1.6; let k = 1; if (Math.abs(end[1]) > lim) k = (lim * Math.sign(end[1]) - P[1]) / ((end[1] - P[1]) || 1e-9); const E = [P[0] + (end[0] - P[0]) * k, P[1] + (end[1] - P[1]) * k]; D.line(P[0], P[1], E[0], E[1], { c: col, lw: 1.8 }); const mx = (P[0] + E[0]) / 2, my = (P[1] + E[1]) / 2, L = Math.hypot(E[0] - P[0], E[1] - P[1]) || 1; D.arrow(mx - (E[0] - P[0]) / L * 5, my - (E[1] - P[1]) / L * 5, mx + (E[0] - P[0]) / L * 5, my + (E[1] - P[1]) / L * 5, { c: col, lw: 1.8, head: 9 }); D.key(null); };
      D.stage(); ray([0, Y(h)], 'ray1', 'gold'); ray([0, 0], 'ray2', 'teal');
      if (I) { D.stage(); D.key('image'); D.arrow(I[0], 0, I[0], I[1], { c: 'purple', lw: 3, head: 12, dash: real ? null : [6, 4] }); D.key(null); }
      D.stage(); fx.forEach(([x, t]) => D.label(t, X(x), 0, { size: 0.78, c: 'grey', dirs: [[0, 1], [0, -1], [1, 1], [-1, 1]] })); D.key('object'); D.label('物', X(-u), Y(h / 2), { size: 0.85, c: 'green', dirs: [[-1, 0], [1, 0], [-1, -1], [-1, 1]] }); D.key(null); if (I) { D.key('image'); D.label('像', I[0], I[1] / 2, { size: 0.85, c: 'purple', dirs: [[1, 0], [-1, 0], [1, 1], [-1, -1]] }); D.key(null); }
      if (s.info !== false) { D.stage(); const lab = !isFinite(v) ? '物在焦點上：不成像（光線平行）' : (real ? '實像' : '虛像') + '・' + (hi * h < 0 ? '倒立' : '正立') + '・' + (Math.abs(m) > 1.001 ? '放大' : Math.abs(m) < 0.999 ? '縮小' : '等大') + '　像距 ' + pk.fmt(Math.abs(v), 2) + '，放大率 ' + pk.fmt(Math.abs(m), 2);
        D.text(lab, X((xmin + Math.max(xmax, 1)) / 2), Hm * U * 1.6 + S * 0.9, { size: 0.9, c: 'purple', ay: 0 }); }
    }
  });

  /* ---------- refraction ---------- */
  D_('refraction', {
    subject: 'optics', doc: '折射（司乃耳定律）：給兩介質折射率與入射角，程式算出折射角；超過臨界角自動變成全反射',
    props: { n1: '上方介質折射率（預設 1.0 空氣）', n2: '下方介質折射率（預設 1.5 玻璃）', angle: '入射角（度，預設 40）', names: "介質名稱 ['空氣','玻璃']" },
    keys: "'incident'、'refracted'、'reflected'",
    build(n, D, s) {
      const S = D.S, n1 = num(s.n1, 1), n2 = num(s.n2, 1.5), th = num(s.angle, 40) * Math.PI / 180, R = S * 7, nm = arr(s.names);
      const sin2 = n1 * Math.sin(th) / n2, tir = sin2 > 1, th2 = tir ? 0 : Math.asin(sin2);
      D.rect(-R * 1.1, -R, R * 2.2, R, 0, { c: null, f: 'blue', fa: 0.04 }); D.rect(-R * 1.1, 0, R * 2.2, R, 0, { c: null, f: 'blue', fa: 0.2 });
      D.line(-R * 1.1, 0, R * 1.1, 0, { c: 'grey', lw: 1.6 }); D.line(0, -R, 0, R, { c: 'grey', lw: 1.2, dash: [5, 5] });
      D.text((nm[0] || '介質 1') + '　$n_1$=' + n1, -R * 1.05, -R + S * 0.3, { ax: 0, ay: 0, size: 0.85 }); D.text((nm[1] || '介質 2') + '　$n_2$=' + n2, -R * 1.05, R - S * 0.3, { ax: 0, ay: 1, size: 0.85 });
      const A = [-R * Math.sin(th), -R * Math.cos(th)];
      D.key('incident'); D.line(A[0], A[1], 0, 0, { c: 'gold', lw: 2.6 }); D.arrow(A[0] * 0.56, A[1] * 0.56, A[0] * 0.44, A[1] * 0.44, { c: 'gold', lw: 2.6, head: 10 }); D.arc(0, 0, S * 2, -Math.PI / 2 - th, -Math.PI / 2, { c: 'gold', lw: 1.4 }); D.key(null); n.th1 = th;
      D.stage();
      const rf = [R * Math.sin(th), -R * Math.cos(th)];
      D.key('reflected'); D.line(0, 0, rf[0], rf[1], { c: 'gold', lw: tir ? 2.6 : 1.2, op: tir ? 1 : 0.5 }); D.key(null);
      if (!tir) { const B = [R * Math.sin(th2), R * Math.cos(th2)]; D.key('refracted'); D.line(0, 0, B[0], B[1], { c: 'teal', lw: 2.6 }); D.arrow(B[0] * 0.45, B[1] * 0.45, B[0] * 0.55, B[1] * 0.55, { c: 'teal', lw: 2.6, head: 10 }); D.arc(0, 0, S * 2, Math.PI / 2 - th2, Math.PI / 2, { c: 'teal', lw: 1.4 }); D.key(null); D.key('refracted'); const m2 = Math.PI / 2 - th2 / 2; D.label('$\\theta_2$=' + pk.fmt(th2 * 180 / Math.PI, 1) + '°', S * 2.4 * Math.cos(m2), S * 2.4 * Math.sin(m2), { size: 0.82, c: 'teal' }); D.key(null); }
      { const m1 = -Math.PI / 2 - th / 2; D.key('incident'); D.label('$\\theta_1$=' + pk.fmt(th * 180 / Math.PI, 1) + '°', S * 2.4 * Math.cos(m1), S * 2.4 * Math.sin(m1), { size: 0.82, c: 'gold' }); D.key(null); }
      D.stage(); const crit = n1 > n2 ? Math.asin(n2 / n1) * 180 / Math.PI : null;
      D.text(tir ? '全反射（入射角大於臨界角 ' + pk.fmt(crit, 1) + '°）' : '$n_1\\sin\\theta_1=n_2\\sin\\theta_2$' + (crit ? '　臨界角 ' + pk.fmt(crit, 1) + '°' : ''), 0, R + S * 0.9, { c: tir ? 'red' : 'teal', ay: 0, size: 0.9 });
    }
  });

  /* ---------- doubleslit ---------- */
  D_('doubleslit', {
    subject: 'optics', doc: '雙狹縫干涉：左邊光源、中間雙狹縫、右邊屏幕上的亮暗條紋與強度圖；會動：{run:id} 波前擴散',
    props: { d: '狹縫間距（相對值，預設 1）', wavelength: '波長（相對值，預設 1）', single: 'true＝改成單狹縫繞射' },
    keys: "'slits'、'screen'、'pattern'",
    build(n, D, s) {
      const S = D.S, H = S * 10, bx = S * 4, sx = S * 16, d = num(s.d, 1), lam = num(s.wavelength, 1), single = !!s.single, gap = S * 0.9 * d;
      D.key('slits'); const sl = single ? [[0, S * 0.5 * d]] : [[-gap, S * 0.25], [gap, S * 0.25]]; let y = -H / 2; sl.concat([[H, 0]]).forEach(([c, w], i) => { const top = i < sl.length ? c - w : H / 2; if (top > y) D.line(bx, y, bx, top, { c: 'ink', lw: 4 }); y = i < sl.length ? c + w : y; }); D.key(null);
      D.key('screen'); D.line(sx, -H / 2, sx, H / 2, { c: 'grey', lw: 3 }); D.key(null);
      const I = yy => { const k = yy / (H / 2) * 9 / lam; const env = single ? 1 : Math.pow(Math.sin(k * 0.35 * d * 0.5) / (k * 0.35 * d * 0.5 || 1), 2) * 0 + 1; void env; if (single) { const b = k * d * 0.7; return Math.pow(b ? Math.sin(b) / b : 1, 2); } const c = Math.cos(k * d * 0.6); const e = k * 0.25; return c * c * Math.pow(e ? Math.sin(e) / e : 1, 2); };
      D.stage(); D.key('pattern'); const pts = []; for (let i = 0; i <= 160; i++) { const yy = -H / 2 + H * i / 160; pts.push([sx + S * 0.4 + I(yy) * S * 4, yy]); } D.poly(pts, false, { c: 'gold', lw: 2 });
      for (let i = 0; i < 80; i++) { const yy = -H / 2 + H * (i + 0.5) / 80, v = I(yy); if (v > 0.08) D.rect(sx - S * 0.5, yy - H / 160, S * 0.5, H / 80, 0, { c: null, f: 'gold', fa: Math.min(0.95, v) }); } D.key(null);
      D.text('屏幕', sx, H / 2 + S * 0.5, { size: 0.8, c: 'grey', ay: 0 }); D.text(single ? '單狹縫' : '雙狹縫', bx, H / 2 + S * 0.5, { size: 0.8, c: 'grey', ay: 0 }); D.text('強度', sx + S * 2.6, -H / 2 - S * 0.5, { size: 0.8, c: 'gold', ay: 1 });
      n.ds = { bx, sx, sl, H };
    },
    live(n, pen, t) { const ctx = pen.ctx, S = n.R.S, Z = n.ds, lw = S * 1.1; ctx.strokeStyle = pen.col('blue'); ctx.lineWidth = 1.2; ctx.save(); ctx.beginPath(); ctx.rect(-S * 2, -Z.H / 2, Z.sx + S * 2, Z.H); ctx.clip();
      for (let r = ((t * S * 2) % lw); r < Z.bx + S * 2; r += lw) { const x = r - S; if (x > Z.bx) break; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(x, -Z.H / 2); ctx.lineTo(x, Z.H / 2); ctx.stroke(); }
      Z.sl.forEach(([c]) => { for (let r = ((t * S * 2) % lw); r < Z.sx - Z.bx; r += lw) { ctx.globalAlpha = 0.45 * (1 - r / (Z.sx - Z.bx)); ctx.beginPath(); ctx.arc(Z.bx, c, r, -Math.PI / 2, Math.PI / 2); ctx.stroke(); } }); ctx.restore(); }
  });

  /* ---------- pvcycle ---------- */
  D_('pvcycle', {
    subject: 'thermo', doc: 'P-V 圖：理想氣體的單一過程或熱機循環（曲線用 PV=nRT、PV^γ 算），標出狀態點、方向、淨功面積。會動：{run:id} 狀態點沿循環跑',
    props: { process: "'carnot'｜'otto'｜'diesel'｜'stirling'｜'isothermal'｜'adiabatic'｜'isobaric'｜'isochoric'", labels: 'true（預設）標出吸放熱與功' },
    keys: "'path'、'area'、狀態點 '1' '2' '3' '4'",
    build(n, D, s) {
      const S = D.S, g = 1.4, p = String(s.process || 'carnot').toLowerCase(), segs = [];
      const iso = (V1, V2, C) => V => C / V, adi = (V1, C) => V => C / Math.pow(V, g);
      const add = (V1, V2, f, kind) => { const pts = []; for (let i = 0; i <= 40; i++) { const V = V1 + (V2 - V1) * i / 40; pts.push([V, f(V)]); } segs.push({ pts, kind }); };
      const addV = (V, P1, P2, kind) => segs.push({ pts: [[V, P1], [V, P2]], kind });
      let st = [];
      if (p === 'carnot') { const g = 1.8, adi = (V1, C) => V => C / Math.pow(V, g), Th = 4, Tc = 2.2, V1 = 1, V2 = 3.2, V3 = V2 * Math.pow(Th / Tc, 1 / (g - 1)), V4 = V1 * Math.pow(Th / Tc, 1 / (g - 1)); add(V1, V2, iso(0, 0, Th), '等溫膨脹（吸熱）'); add(V2, V3, adi(V2, Th * Math.pow(V2, g - 1)), '絕熱膨脹'); add(V3, V4, iso(0, 0, Tc), '等溫壓縮（放熱）'); add(V4, V1, adi(V4, Tc * Math.pow(V4, g - 1)), '絕熱壓縮'); st = [V1, V2, V3, V4]; }
      else if (p === 'otto') { const V1 = 1, V2 = 4, P1 = 4.5; const C1 = P1 * Math.pow(V1, g), P2 = C1 / Math.pow(V2, g), P3 = P2 * 0.45, C2 = P3 * Math.pow(V2, g), P4 = C2 / Math.pow(V1, g); addV(V1, P4, P1, '等容加熱（吸熱）'); add(V1, V2, V => C1 / Math.pow(V, g), "Adiabatic expansion (does work)"); addV(V2, P2, P3, '等容放熱'); add(V2, V1, V => C2 / Math.pow(V, g), '絕熱壓縮'); }
      else if (p === 'diesel') { const V1 = 1, V2 = 1.8, V3 = 4, P = 4.5, C1 = P * Math.pow(V2, g), P3 = C1 / Math.pow(V3, g), P4 = P3 * 0.4, C2 = P4 * Math.pow(V3, g); add(V1, V2, () => P, '等壓加熱（吸熱）'); add(V2, V3, V => C1 / Math.pow(V, g), '絕熱膨脹'); addV(V3, P3, P4, '等容放熱'); add(V3, V1, V => C2 / Math.pow(V, g), '絕熱壓縮'); }
      else if (p === 'stirling') { const V1 = 1, V2 = 3, Th = 4, Tc = 2; add(V1, V2, V => Th / V, '等溫膨脹（吸熱）'); addV(V2, Th / V2, Tc / V2, '等容放熱'); add(V2, V1, V => Tc / V, '等溫壓縮（放熱）'); addV(V1, Tc / V1, Th / V1, '等容吸熱'); }
      else if (p === 'isothermal') add(1, 4, V => 4 / V, '等溫：PV = 定值'); else if (p === 'adiabatic') { add(1, 4, V => 4 / Math.pow(V, g), '絕熱：$PV^\\gamma$ = 定值'); add(1, 4, V => 4 / V, ''); segs[1].ghost = true; }
      else if (p === 'isobaric') add(1, 4, () => 2.5, '等壓：W = PΔV'); else if (p === 'isochoric') addV(2.5, 1, 4, '等容：W = 0'); else add(1, 4, V => 4 / V, '');
      const allP = [].concat(...segs.map(q => q.pts)), Vmax = Math.max(...allP.map(q => q[0])) * 1.15, Pmax = Math.max(...allP.map(q => q[1])) * 1.15, W = S * 14, H = S * 9, X = V => V / Vmax * W, Y = P => -P / Pmax * H;
      D.arrow(0, 0, W + S, 0, { c: 'grey', lw: 1.6 }); D.arrow(0, 0, 0, -H - S, { c: 'grey', lw: 1.6 }); D.text('$V$', W + S * 1.5, 0, { ax: 0, c: 'grey' }); D.text('$P$', 0, -H - S * 1.6, { c: 'grey' });
      const cyc = segs.length >= 3 && !segs.some(q => q.ghost);
      if (cyc) { D.key('area'); D.poly([].concat(...segs.map(q => q.pts)).map(q => [X(q[0]), Y(q[1])]), true, { c: null, f: 'gold', fa: 0.18 }); D.key(null); }
      D.stage(); n.pvPath = [];
      const taken = [];
      segs.forEach((q, i) => { const P = q.pts.map(v => [X(v[0]), Y(v[1])]); n.pvPath.push(...P); D.key('path'); D.poly(P, false, { c: q.ghost ? 'grey' : pk.col(i), lw: q.ghost ? 1.4 : 2.6, dash: q.ghost ? [5, 5] : null }); const m = Math.floor(P.length / 2), a = P[Math.max(0, m - 1)], b = P[Math.min(P.length - 1, m + 1)]; if (!q.ghost) D.arrow(a[0], a[1], b[0], b[1], { c: pk.col(i), lw: 2.6, head: 11 }); D.key(null);
        q.P = P; q.mid = m; q.i = i; });
      if (cyc) { D.stage(); segs.forEach((q, i) => { const v = q.pts[0]; D.key(String(i + 1)); D.dot(X(v[0]), Y(v[1]), S * 0.2, 'ink'); D.text(String(i + 1), X(v[0]) - S * 0.5, Y(v[1]) - S * 0.5, { size: 0.8, weight: 700, solo: true }); D.key(null); }); }
      if (s.labels !== false) { D.stage(); const cx = cyc ? n.pvPath.reduce((a, q) => a + q[0], 0) / n.pvPath.length : 0, cy = cyc ? n.pvPath.reduce((a, q) => a + q[1], 0) / n.pvPath.length : 0;
        segs.forEach(q => { if (!q.kind) return; const P = q.P, mm = P[q.mid], a = P[Math.max(0, q.mid - 1)], b = P[Math.min(P.length - 1, q.mid + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let nx = dy / L, ny = -dx / L; if (cyc && (mm[0] - cx) * nx + (mm[1] - cy) * ny < 0) { nx = -nx; ny = -ny; } if (!cyc && ny > 0) { nx = -nx; ny = -ny; } D.label(q.kind, mm[0], mm[1], { size: 0.8, c: pk.col(q.i), r: S * 0.3, dirs: [[nx, ny], [nx + dx / L * 0.7, ny + dy / L * 0.7], [nx - dx / L * 0.7, ny - dy / L * 0.7], [-nx, -ny]] }); });
        if (cyc) D.label('面積 = 淨功 W', cx, cy, { size: 0.85, c: 'gold', r: 0, dirs: [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0]] }); }
      void st;
    },
    live(n, pen, t) { if (!t || !n.pvPath.length) return; const P = n.pvPath, i = Math.floor((t * 30) % P.length), q = P[i], ctx = pen.ctx; ctx.fillStyle = pen.col('accent'); ctx.beginPath(); ctx.arc(q[0], q[1], n.R.S * 0.3, 0, 6.283); ctx.fill(); }
  });

  /* ---------- gasbox ---------- */
  D_('gasbox', {
    subject: 'thermo', doc: '氣體分子運動：盒子裡的分子亂跑，溫度越高跑越快（{set:id, T:2} 改溫度）；piston:true 時活塞高度跟著溫度變（等壓）。會動：{run:id}',
    props: { n: '分子數（預設 24）', T: '溫度（相對值，預設 1）', piston: 'true＝上面是可動活塞' },
    keys: "'box'、'piston'",
    state: n => ({ T: num(n.spec.T, 1) }),
    build(n, D, s) { const S = D.S, W = S * 10, H = S * 8; n.gb = { W, H, N: Math.max(6, Math.min(60, num(s.n, 24))), piston: !!s.piston }; D.key('box'); D.poly([[0, -H * 0.6], [0, H], [W, H], [W, -H * 0.6]], false, { c: 'ink', lw: 3 }); D.key(null); D.text('溫度高 → 分子平均速率大 → 壓力（或體積）變大', W / 2, H + S * 0.8, { size: 0.8, c: 'grey', ay: 0 }); },
    live(n, pen, t) { const G = n.gb, S = n.R.S, ctx = pen.ctx, T = Math.max(0.1, n.st.T), top = G.piston ? G.H - G.H * 0.55 * Math.min(1.6, T) : 0, sp = Math.sqrt(T) * S * 3.5;
      if (G.piston) { ctx.fillStyle = pen.col('grey'); ctx.globalAlpha *= 0.6; ctx.fillRect(2, top - S * 0.7, G.W - 4, S * 0.7); ctx.globalAlpha /= 0.6; }
      const fold = (v, L) => { const m = ((v % (2 * L)) + 2 * L) % (2 * L); return m < L ? m : 2 * L - m; };
      for (let i = 0; i < G.N; i++) { const a = i * 2.399, vx = Math.cos(a) * (0.6 + (i % 5) * 0.2), vy = Math.sin(a) * (0.6 + (i % 7) * 0.13); const x = S * 0.4 + fold(i * 37.3 + vx * sp * t, G.W - S * 0.8), y = top + S * 0.4 + fold(i * 53.1 + vy * sp * t, G.H - top - S * 0.8);
        ctx.fillStyle = pen.col(T > 1.3 ? 'red' : T < 0.7 ? 'blue' : 'gold'); ctx.beginPath(); ctx.arc(x, y, S * 0.22, 0, 6.283); ctx.fill(); } }
  });

  /* ---------- spacetime：閔可夫斯基時空圖 ---------- */
  D_('spacetime', {
    subject: 'modern', doc: '時空圖（ct 對 x）：45° 光錐、各種速度的世界線、另一個慣性座標系的斜軸（x′、ct′）與同時線。速度用光速的倍數',
    props: { lines: "世界線 [{v:0.5, label:'太空船'}]（v 在 -0.99～0.99）", frame: "畫出以速度 v 運動的座標系斜軸，例 0.5（選用）", events: "事件 [{x:1, ct:2, label:'A'}]（選用）" },
    keys: "'cone'、'frame'、世界線 label",
    build(n, D, s) {
      const S = D.S, L = 4, U = S * 2.2, X = x => x * U, Y = t => -t * U;
      D.arrow(X(-L), 0, X(L), 0, { c: 'grey', lw: 1.6 }); D.arrow(0, Y(-0.4), 0, Y(L), { c: 'grey', lw: 1.6 }); D.text('$x$', X(L) + S * 0.5, 0, { ax: 0, c: 'grey' }); D.text('$ct$', 0, Y(L) - S * 0.6, { c: 'grey' });
      D.key('cone'); D.poly([[X(-L * 0.95), Y(L * 0.95)], [0, 0], [X(L * 0.95), Y(L * 0.95)]], true, { c: null, f: 'gold', fa: 0.1 }); D.poly([[X(-L * 0.95), Y(L * 0.95)], [0, 0], [X(L * 0.95), Y(L * 0.95)]], false, { c: 'gold', lw: 1.6, dash: [6, 4] }); D.key(null);
      const taken = [];
      const fv = s.frame != null ? pk.clamp(num(s.frame, 0.5), -0.95, 0.95) : null;
      if (fv != null) { D.stage(); D.key('frame'); D.line(0, 0, X(L * 0.9 * fv), Y(L * 0.9), { c: 'purple', lw: 2.2 }); D.line(0, 0, X(L * 0.9), Y(L * 0.9 * fv), { c: 'purple', lw: 2.2 }); 
        [1, 2].forEach(k => { const t0 = k * 1.0; D.line(X(-1.2 * 0) , Y(t0), X(1.6), Y(t0 + 1.6 * fv), { c: 'purple', lw: 1, dash: [3, 4], op: 0.7 }); }); D.key(null); }
      D.stage();
      arr(s.lines).slice(0, 4).forEach((w, i) => { const v = pk.clamp(num(w.v, 0), -0.99, 0.99), c = pk.col(i + 2), tt = L * 0.9; D.key(w.label || 'v' + i); D.line(0, 0, X(v * tt), Y(tt), { c, lw: 2.6 }); D.key(null); });
      arr(s.events).slice(0, 5).forEach((e, i) => { const x = X(num(e.x, 0)), y = Y(num(e.ct, 1)); D.key(e.label || 'e' + i); D.dot(x, y, S * 0.2, 'red'); D.key(null); });
      D.stage(); D.label('光', X(L * 0.95), Y(L * 0.95), { size: 0.8, c: 'gold' });
      if (fv != null) { D.key('frame'); D.label("$ct'$", X(L * 0.9 * fv), Y(L * 0.9), { c: 'purple' }); D.label("$x'$", X(L * 0.9), Y(L * 0.9 * fv), { c: 'purple' }); D.label('同時線', X(1.6), Y(2 + 1.6 * fv), { size: 0.72, c: 'purple' }); D.key(null); }
      arr(s.lines).slice(0, 4).forEach((w, i) => { const v = pk.clamp(num(w.v, 0), -0.99, 0.99), tt = L * 0.9; D.key(w.label || 'v' + i); D.label((w.label ? w.label + ' ' : '') + 'v=' + pk.fmt(v, 2) + 'c', X(v * tt), Y(tt), { size: 0.8, c: pk.col(i + 2) }); D.key(null); });
      arr(s.events).slice(0, 5).forEach((e, i) => { D.key(e.label || 'e' + i); D.label(pk.str(e.label, 'E' + (i + 1)), X(num(e.x, 0)), Y(num(e.ct, 1)), { size: 0.85, c: 'red', weight: 700, r: S * 0.25 }); D.key(null); });
    }
  });

  /* ---------- lightclock ---------- */
  D_('lightclock', {
    subject: 'modern', doc: '光鐘與時間膨脹：左邊靜止的光鐘（光上下跳）、右邊以速度 v 運動的光鐘（光走斜線、走比較久），程式算 γ。會動：{run:id}',
    props: { v: '速度（光速的倍數，預設 0.6）' },
    keys: "'rest'、'moving'",
    build(n, D, s) { const S = D.S, v = pk.clamp(num(s.v, 0.6), 0, 0.99), g = 1 / Math.sqrt(1 - v * v), H = S * 6, gap = S * 3, W2 = S * 13; n.lc = { v, g, H, x2: S * 4 + gap, W2 };
      D.key('rest'); D.line(0, 0, S * 3, 0, { c: 'ink', lw: 3 }); D.line(0, H, S * 3, H, { c: 'ink', lw: 3 }); D.text('靜止的光鐘', S * 1.5, H + S * 0.7, { size: 0.85, ay: 0 }); D.text('$\\Delta t_0$', S * 1.5, H + S * 2.0, { size: 0.85, ay: 0, c: 'teal' }); D.key(null);
      D.key('moving'); D.line(n.lc.x2, -S * 0.0, n.lc.x2 + W2, 0, { c: 'grey', lw: 1, dash: [3, 5] }); D.line(n.lc.x2, H, n.lc.x2 + W2, H, { c: 'grey', lw: 1, dash: [3, 5] }); D.text('以 v = ' + pk.fmt(v, 2) + 'c 移動的光鐘', n.lc.x2 + W2 / 2, H + S * 0.7, { size: 0.85, ay: 0 }); D.text('$\\Delta t=\\gamma\\Delta t_0$，$\\gamma$ = ' + pk.fmt(g, 3), n.lc.x2 + W2 / 2, H + S * 2.0, { size: 0.85, ay: 0, c: 'red' }); D.key(null); },
    live(n, pen, t) { const C = n.lc, S = n.R.S, ctx = pen.ctx, per = 2.2, ph = (t % (per * C.g)) ; const bounce = u => { const k = u % 2; return k < 1 ? k : 2 - k; };
      const y1 = C.H - bounce(t / per * 2) * C.H; ctx.fillStyle = pen.col('gold'); ctx.beginPath(); ctx.arc(S * 1.5, Math.max(S * 0.3, Math.min(C.H - S * 0.3, y1)), S * 0.25, 0, 6.283); ctx.fill();
      const tm = t / C.g, dx = ((t * C.v * C.W2 / (per * 2 * 1.0)) % C.W2), y2 = C.H - bounce(tm / per * 2) * C.H, x = C.x2 + dx; void ph;
      ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - S * 1.5, 0); ctx.lineTo(x + S * 1.5, 0); ctx.moveTo(x - S * 1.5, C.H); ctx.lineTo(x + S * 1.5, C.H); ctx.stroke();
      ctx.fillStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, Math.max(S * 0.3, Math.min(C.H - S * 0.3, y2)), S * 0.25, 0, 6.283); ctx.fill(); }
  });

  /* ---------- bohr：氫原子能階與光譜 ---------- */
  const nm2rgb = l => { let r = 0, g = 0, b = 0; if (l < 440) { r = -(l - 440) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = -(l - 510) / 20; } else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = -(l - 645) / 65; } else { r = 1; } const h = x => Math.round(255 * Math.max(0, Math.min(1, x))).toString(16).padStart(2, '0'); return '#' + h(r) + h(g) + h(b); };
  K.pk.nm2rgb = nm2rgb;
  D_('bohr', {
    subject: 'modern', doc: '氫原子能階圖：E_n = −13.6/n² eV，標出躍遷箭頭與放出光子的波長（可見光用真實顏色），下面畫光譜線',
    props: { levels: '畫到第幾能階（預設 6）', transitions: '躍遷 [[3,2],[4,2]]（從高到低＝放光；從低到高＝吸收）', spectrum: 'false＝不畫光譜' },
    keys: "'n1'…'n6'、躍遷 '3-2'",
    build(n, D, s) {
      const S = D.S, N = Math.max(2, Math.min(7, num(s.levels, 6))), W = S * 12, H = S * 13, E = k => -13.6 / (k * k), Y = e => (e / 13.6) * H; /* 0 eV 在 y=0，−13.6 在 y=−H… 往下 */
      const yOf = k => -Y(E(k)) * -1;
      for (let k = 1; k <= N; k++) { const y = -Y(E(k)) ; void y; }
      const lv = k => H / Math.pow(k, 1.1); /* 示意比例（不是線性能量）：n=1 在最下面，高能階才不會擠成一團 */
      for (let k = 1; k <= N; k++) { const y = H - (H - lv(k)) ; D.key('n' + k); D.line(0, lv(k), W, lv(k), { c: 'ink', lw: k === 1 ? 2.6 : 1.6 }); if (k === 1 || lv(k - 1) - lv(k) > S * 0.95) D.text('n=' + k, -S * 0.4, lv(k), { size: 0.8, ax: 1 }); else if (k === N) { const j0 = [...Array(N).keys()].map(i => i + 1).find(j => j > 1 && lv(j - 1) - lv(j) <= S * 0.95); D.text('n=' + j0 + '…' + N, -S * 0.4, lv(N) - S * 0.15, { size: 0.72, ax: 1, ay: 1, c: 'grey' }); } if (k === 1 || lv(k - 1) - lv(k) > S * 1.05) D.text(pk.fmt(E(k), 2) + ' eV', W + S * 0.4, lv(k), { size: 0.75, ax: 0, c: 'grey' }); D.key(null); void y; }
      D.line(0, 0, W, 0, { c: 'grey', lw: 1, dash: [4, 4] }); D.text('0 eV（游離）', W + S * 0.4, -S * 0.5, { size: 0.75, ax: 0, c: 'grey' });
      const tr = arr(s.transitions).length ? arr(s.transitions) : [[3, 2], [4, 2], [5, 2], [2, 1]]; const lines = [];
      D.stage(); tr.slice(0, 8).forEach((q, i) => { const a = Math.round(num(q[0], 3)), b = Math.round(num(q[1], 2)); if (a === b || a > N || b > N || a < 1 || b < 1) return; const dE = Math.abs(E(a) - E(b)), lam = 1240 / dE, vis = lam >= 380 && lam <= 750, col = vis ? nm2rgb(lam) : lam < 380 ? 'purple' : 'red', x = W * (0.12 + i * 0.11);
        D.key(a + '-' + b); D.arrow(x, lv(a), x, lv(b), { c: col, lw: 2.6, head: 10 }); lines.push({ lam, col, a, b }); D.key(null); });
      const tk = []; lines.forEach((l, i) => { const x = W * (0.12 + i * 0.11); void x; });
      if (s.spectrum !== false && lines.length) { D.stage(); const sy = H + S * 1.4, sw = W, toX = l => (l - 380) / (750 - 380) * sw; D.rect(0, sy, sw, S * 1.4, 3, { c: 'grey', f: 'grey', fa: 0.1, lw: 1 }); D.text('可見光 380～750 nm（能階間距為示意）', sw / 2, sy + S * 3.0, { size: 0.75, c: 'grey', ay: 0 });
        const taken = []; lines.forEach(l => { if (l.lam < 380 || l.lam > 750) return; const x = toX(l.lam); D.key(l.a + '-' + l.b); D.line(x, sy, x, sy + S * 1.4, { c: l.col, lw: 3.5 }); D.label(Math.round(l.lam) + '', x, sy + S * 1.4, { size: 0.72, c: l.col, r: S * 0.1, dirs: [[0, 1], [-0.6, 1], [0.6, 1]] }); D.key(null); });
        const inv = lines.filter(l => l.lam < 380 || l.lam > 750); if (inv.length) D.text('看不見：' + inv.map(l => l.a + '→' + l.b + ' ' + Math.round(l.lam) + ' nm').join('、'), sw / 2, sy + S * 4.1, { size: 0.72, c: 'grey', ay: 0, maxW: S * 16 }); }
      void tk; void yOf;
    }
  });

  /* ---------- halflife ---------- */
  D_('halflife', {
    subject: 'modern', doc: '放射性衰變：左邊原子方格（衰變的變灰），右邊 N(t)=N₀(1/2)^{t/T} 曲線與目前時間點；{set:id, t:3} 把時間推到第 3 個半衰期',
    props: { t: '目前經過幾個半衰期（預設 0；用 set 改，平滑過渡）', grid: '方格邊長（預設 10，共 100 顆）' },
    keys: "'atoms'、'curve'",
    state: n => ({ t: num(n.spec.t, 0) }),
    build(n, D, s) { const S = D.S, g = Math.max(5, Math.min(14, num(s.grid, 10))), c = S * 0.85, W = S * 11, H = S * 7, ox = g * c + S * 3; n.hl = { g, c, ox, W, H };
      D.key('curve'); D.arrow(ox, H, ox + W + S, H, { c: 'grey', lw: 1.5 }); D.arrow(ox, H, ox, -S, { c: 'grey', lw: 1.5 }); const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80 * 4; pts.push([ox + t / 4 * W, H - H * Math.pow(0.5, t)]); } D.poly(pts, false, { c: 'teal', lw: 2.4 });
      for (let k = 1; k <= 4; k++) { D.line(ox + k / 4 * W, H, ox + k / 4 * W, H + S * 0.3, { c: 'grey', lw: 1 }); D.text(k + 'T', ox + k / 4 * W, H + S * 0.8, { size: 0.75, c: 'grey' }); D.line(ox + k / 4 * W, H - H * Math.pow(0.5, k), ox + k / 4 * W, H, { c: 'teal', lw: 1, dash: [3, 4], op: 0.6 }); }
      D.text('$N$', ox - S * 0.5, -S * 0.6, { ax: 1, c: 'grey' }); D.text('$t$', ox + W + S * 1.4, H, { ax: 0, c: 'grey' }); D.text('$N=N_0(\\frac12)^{t/T}$', ox + W * 0.62, H * 0.25, { c: 'teal', size: 0.9 }); D.key(null);
      D.line(0, 0, g * c, g * c, { c: null }); },
    live(n, pen) { const Z = n.hl, ctx = pen.ctx, t = Math.max(0, n.st.t), N = Z.g * Z.g, alive = Math.round(N * Math.pow(0.5, t)); const ord = []; for (let i = 0; i < N; i++) ord.push([(i * 7919 % 1000) / 1000, i]); ord.sort((a, b) => a[0] - b[0]); const dead = new Set(ord.slice(0, N - alive).map(q => q[1]));
      for (let i = 0; i < N; i++) { const x = (i % Z.g + 0.5) * Z.c, y = (Math.floor(i / Z.g) + 0.5) * Z.c; ctx.fillStyle = pen.col(dead.has(i) ? 'grey' : 'gold'); ctx.globalAlpha = dead.has(i) ? 0.35 : 1; ctx.beginPath(); ctx.arc(x, y, Z.c * 0.32, 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1;
      const x = Z.ox + Math.min(4, t) / 4 * Z.W, y = Z.H - Z.H * Math.pow(0.5, Math.min(4, t)); ctx.fillStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, y, n.R.S * 0.25, 0, 6.283); ctx.fill(); ctx.font = Math.round(n.R.S * 0.8) + 'px sans-serif'; ctx.fillStyle = pen.col('red'); ctx.textAlign = 'left'; ctx.fillText('剩 ' + alive + ' 顆', Z.ox + Z.W * 0.55, Z.H * 0.5); }
  });

  /* ---------- boxwave：一維無限位能井 ---------- */
  D_('boxwave', {
    subject: 'modern', doc: '一維無限位能井：能階 E_n ∝ n²，每一階上畫出波函數 ψ_n（或機率 |ψ|²）。會動：{run:id} 駐波隨時間振盪',
    props: { levels: '畫幾個能階（預設 3）', prob: 'true＝畫 |ψ|²（機率密度）' },
    keys: "'n1'、'n2'…",
    build(n, D, s) { const S = D.S, N = Math.max(1, Math.min(5, num(s.levels, 3))), W = S * 10, H = S * 10, Emax = N * N; n.bw = { N, W, H, Emax, prob: !!s.prob };
      D.line(0, -S, 0, H, { c: 'ink', lw: 3.5 }); D.line(W, -S, W, H, { c: 'ink', lw: 3.5 }); D.line(0, H, W, H, { c: 'ink', lw: 2 }); D.text('$0$', 0, H + S * 0.6, { size: 0.8, c: 'grey' }); D.text('$L$', W, H + S * 0.6, { size: 0.8, c: 'grey' });
      for (let k = 1; k <= N; k++) { const y = H - (k * k) / Emax * H * 0.88; D.key('n' + k); D.line(0, y, W, y, { c: 'grey', lw: 1, dash: [4, 4] }); D.text('$n=' + k + '$　$E_' + k + '=' + (k * k) + 'E_1$', W + S * 0.5, y, { size: 0.8, ax: 0, c: pk.col(k - 1) }); D.key(null); } },
    live(n, pen, t) { const B = n.bw, ctx = pen.ctx, S = n.R.S; for (let k = 1; k <= B.N; k++) { const y0 = B.H - (k * k) / B.Emax * B.H * 0.88, A = Math.min(S * 1.6, B.H * 0.88 / B.N * 0.42), ph = B.prob ? 1 : Math.cos(t * k * k * 0.8); ctx.strokeStyle = pen.col(pk.col(k - 1)); ctx.lineWidth = 2.2; ctx.beginPath(); for (let i = 0; i <= 80; i++) { const x = B.W * i / 80, ps = Math.sin(k * Math.PI * i / 80), v = B.prob ? ps * ps : ps * ph; i ? ctx.lineTo(x, y0 - v * A) : ctx.moveTo(x, y0 - v * A); } ctx.stroke(); } }
  });
  /* ---------- rotation：轉動（角位移、角速度、弧長）。12/15 Richard 截圖：角度用箭頭拼成弦、θ 浮空 → 改由程式畫 ---------- */
  D_('rotation', {
    subject: 'physics', doc: '轉動／圓周運動：圓心 O、半徑從起始位置轉到終點位置，程式畫角弧與 Δθ（標在角平分線上）、點 P、可選弧長 s=rΔθ 與角速度 ω 弧形箭頭。{run:id} 讓半徑實際轉過去。角位移、角速度、角加速度、圓周運動、弧長都用它',
    props: { dtheta: '轉過的角度（弧度，例 4；或寫 "pi/2"）', deg: '改用度數給轉過的角度（例 90）', theta0: '起始位置的角度（度，預設 0＝正右方）', r: '半徑數值（例 2，只用來標字）', unit: "半徑單位（預設 'm'）", omega: '角速度數值（rad/s，選用，會畫 ω 弧形箭頭）', t: '經過時間（秒，選用）', arc: 'true＝把走過的弧長標成 s＝rΔθ', point: "點的名稱（預設 'P'）" },
    keys: "'start'、'end'、'angle'、'arc'、'omega'、'P'",
    build(n, D, s) {
      const S = D.S, R = S * 5, rad = v => { if (typeof v === 'string' && /pi|π/.test(v)) { const m = v.replace(/π/g, 'pi').match(/^\s*(-?[\d.]*)\s*\*?\s*pi\s*(?:\/\s*([\d.]+))?\s*$/); if (m) return (m[1] === '' || m[1] === '-' ? (m[1] === '-' ? -1 : 1) : +m[1]) * Math.PI / (m[2] ? +m[2] : 1); } return num(v, NaN); };
      let dth = s.deg != null ? num(s.deg, 90) * Math.PI / 180 : rad(s.dtheta); if (!isFinite(dth)) dth = Math.PI / 2;
      const a0 = num(s.theta0, 0) * Math.PI / 180, turns = Math.floor(Math.abs(dth) / (2 * Math.PI) + 1e-9), shown = Math.abs(dth) % (2 * Math.PI) < 1e-6 && dth !== 0 ? Math.sign(dth) * 2 * Math.PI * 0.999 : Math.sign(dth) * (Math.abs(dth) % (2 * Math.PI)), a1 = a0 + shown;
      const P = a => [R * Math.cos(a), -R * Math.sin(a)], p0 = P(a0), p1 = P(a1), mid = a0 + shown / 2, unit = s.unit == null ? 'm' : String(s.unit), nm = s.point == null ? 'P' : String(s.point);
      n.rot = { R, a0, shown };
      D.circle(0, 0, R, { c: 'grey', lw: 1.6 });
      D.dot(0, 0, S * 0.14, 'ink');
      D.stage(); D.key('start'); D.line(0, 0, p0[0], p0[1], { c: 'grey', lw: 2, dash: [6, 5] }); D.dot(p0[0], p0[1], S * 0.14, 'grey'); D.key(null);
      D.stage(); D.key('end'); D.line(0, 0, p1[0], p1[1], { c: 'ink', lw: 2.6 }); D.key(null);
      D.key('angle'); const ra = S * 1.5; D.arc(0, 0, ra, -a0, -a1, { c: 'gold', lw: 2.4 });
      { const e = -a1, sg = shown > 0 ? -1 : 1, tx = -Math.sin(e) * sg, ty = Math.cos(e) * sg, ex = ra * Math.cos(e), ey = ra * Math.sin(e); D.arrow(ex - tx * S * 0.5, ey - ty * S * 0.5, ex + tx * S * 0.15, ey + ty * S * 0.15, { c: 'gold', lw: 2.4, head: 11 }); }
      const val = s.dtheta != null || s.deg != null ? (s.deg != null ? pk.fmt(num(s.deg, 90), 3) + '°' : (typeof s.dtheta === 'string' && /pi|π/.test(s.dtheta) ? String(s.dtheta).replace(/pi/g, 'π') : pk.fmt(dth, 3)) + ' rad') + (turns ? '（' + turns + ' 圈多）' : '') : '';
      /* 角弧旁只標短的「Δθ」（緊貼角弧，不會被推到圓外）；數值寫在圖下方 */
      const [lw0, lh0] = D.measure('Δθ', { size: 0.9 }), hd = Math.hypot(lw0, lh0) / 2, cands = []; [ra + hd + S * 0.1, ra + hd + S * 0.5, ra + hd + S * 1.0].forEach(k => [0, 0.2, -0.2, 0.4, -0.4].forEach(da => cands.push([k * Math.cos(mid + da), -k * Math.sin(mid + da)])));
      D.label('Δθ', 0, 0, { size: 0.9, c: 'gold', cands }); D.key(null);
      D.label('O', 0, 0, { size: 0.85, c: 'ink', dirs: [[-Math.cos(mid), Math.sin(mid)], [-Math.cos(mid + 0.6), Math.sin(mid + 0.6)], [-Math.cos(mid - 0.6), Math.sin(mid - 0.6)]], r: S * 0.25 });
      if (s.r != null) { const m = [p1[0] / 2, p1[1] / 2]; D.label('r = ' + pk.fmt(num(s.r, 1), 3) + ' ' + unit, m[0], m[1], { size: 0.75, c: 'ink', dirs: [[-Math.sin(a1), -Math.cos(a1)], [Math.sin(a1), Math.cos(a1)]], r: S * 0.2 }); }
      if (s.arc) { D.stage(); D.key('arc'); D.arc(0, 0, R, -a0, -a1, { c: 'blue', lw: 4.5 }); const am = P(mid); const sv = s.r != null ? ' = ' + pk.fmt(num(s.r, 1) * dth, 3) + ' ' + unit : ''; D.label('s = rΔθ' + sv, am[0], am[1], { size: 0.78, c: 'blue', dirs: [[Math.cos(mid), -Math.sin(mid)]], r: S * 0.35 }); D.key(null); }
      if (s.omega != null) { D.stage(); D.key('omega'); const ro = R + S * 1.1, sg = shown >= 0 ? 1 : -1, b0 = mid + Math.PI - 0.55 * sg, b1 = mid + Math.PI + 0.55 * sg; D.arc(0, 0, ro, -b0, -b1, { c: 'teal', lw: 2.4 }); { const e = -b1, k = sg > 0 ? -1 : 1, tx = -Math.sin(e) * k, ty = Math.cos(e) * k, ex = ro * Math.cos(e), ey = ro * Math.sin(e); D.arrow(ex - tx * S * 0.5, ey - ty * S * 0.5, ex + tx * S * 0.15, ey + ty * S * 0.15, { c: 'teal', lw: 2.4, head: 11 }); }
        const om = mid + Math.PI; D.label('ω = ' + pk.fmt(num(s.omega, 1), 3) + ' rad/s', ro * Math.cos(om), -ro * Math.sin(om), { size: 0.8, c: 'teal', dirs: [[Math.cos(om), -Math.sin(om)]], r: S * 0.3 }); D.key(null); }
      D.key('P'); D.dot(p1[0], p1[1], S * 0.24, 'red'); D.label(nm, p1[0], p1[1], { size: 0.9, c: 'red', dirs: [[Math.cos(a1), -Math.sin(a1)], [Math.cos(a1 + 0.5), -Math.sin(a1 + 0.5)], [Math.cos(a1 - 0.5), -Math.sin(a1 - 0.5)]] }); D.key(null);
      { const ft = [val ? 'Δθ = ' + val : '', s.t != null ? 't = ' + pk.fmt(num(s.t, 1), 3) + ' s' : ''].filter(Boolean).join('　'); if (ft) { D.stage(); D.key('angle'); D.foot(ft, { size: 0.82, c: 'gold' }); D.key(null); } }
    },
    /* {run:id}：半徑實際從起始位置轉到終點，重複播放 */
    live(n, pen, t) { if (!t) return; const q = n.rot, per = 2.6, f = Math.min(1, (t % (per + 0.8)) / per), e = 1 - Math.pow(1 - f, 2), a = q.a0 + q.shown * e, x = q.R * Math.cos(a), y = -q.R * Math.sin(a), ctx = pen.ctx;
      ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 2.4; ctx.globalAlpha *= 0.85; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = pen.col('red'); ctx.beginPath(); ctx.arc(x, y, n.R.S * 0.2, 0, 6.2832); ctx.fill(); }
  });
})(Kinema);

/* Kinema — 化學元件包：原子模型、電子組態、週期表、分子結構、反應式自動平衡、滴定曲線、反應能量圖、pH
   元素資料、電子組態、平衡係數、pH 都由程式算，不靠模型背 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num;
  K.defPack('chem', { name: '化學', keys: ['化學', '原子', '分子', '元素', '週期表', '電子組態', '軌域', '價電子', '路易斯', '化學式', '反應式', '平衡係數', '莫耳', '酸鹼', '滴定', 'ph', '氧化', '還原', '活化能', '催化劑', '反應熱', '焓', '鍵結', '共價', '離子鍵', '有機', '烷', '烯', '炔', '苯', '水分子', 'chemistry', 'atom', 'molecule', 'periodic', 'electron configuration', 'orbital', 'titration', 'reaction', 'mole', 'acid', 'base', 'enthalpy', 'activation energy'],
    tip: '反應式用 reaction（只寫未平衡的式子，程式自動平衡），分子用 molecule（常見分子直接寫化學式），原子用 atom、電子組態用 orbitals、週期表用 ptable、滴定用 titration、能量圖用 energyprofile、pH 用 phscale。' });

  /* ---------- 元素資料 ---------- */
  const SYM = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
  const ZH = '氫 氦 鋰 鈹 硼 碳 氮 氧 氟 氖 鈉 鎂 鋁 矽 磷 硫 氯 氬 鉀 鈣 鈧 鈦 釩 鉻 錳 鐵 鈷 鎳 銅 鋅 鎵 鍺 砷 硒 溴 氪'.split(' ');
  const ZH2 = { Rb: '銣', Sr: '鍶', Ag: '銀', Sn: '錫', I: '碘', Xe: '氙', Cs: '銫', Ba: '鋇', Pt: '鉑', Au: '金', Hg: '汞', Pb: '鉛', U: '鈾', Ra: '鐳', Rn: '氡' };
  const MASS = [1.008, 4.003, 6.94, 9.012, 10.81, 12.01, 14.01, 16.00, 19.00, 20.18, 22.99, 24.31, 26.98, 28.09, 30.97, 32.06, 35.45, 39.95, 39.10, 40.08, 44.96, 47.87, 50.94, 52.00, 54.94, 55.85, 58.93, 58.69, 63.55, 65.38, 69.72, 72.63, 74.92, 78.97, 79.90, 83.80];
  const zOf = v => { if (typeof v === 'number' || /^\d+$/.test(String(v))) return Math.max(1, Math.min(118, +v)); const i = SYM.indexOf(String(v).trim()); return i >= 0 ? i + 1 : 0; };
  const nameOf = z => ZH[z - 1] || ZH2[SYM[z - 1]] || '';
  K.chem = { SYM, zOf, nameOf, MASS };
  /* 電子組態（構築原理＋常見例外） */
  const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p'], CAP = { s: 2, p: 6, d: 10, f: 14 };
  function config(z) {
    const out = []; let e = z; for (const o of ORDER) { if (e <= 0) break; const k = Math.min(e, CAP[o[1]]); out.push([o, k]); e -= k; }
    const fix = { 24: ['3d', 5, '4s', 1], 29: ['3d', 10, '4s', 1], 42: ['4d', 5, '5s', 1], 47: ['4d', 10, '5s', 1], 79: ['5d', 10, '6s', 1] }[z];
    if (fix) out.forEach(q => { if (q[0] === fix[0]) q[1] = fix[1]; if (q[0] === fix[2]) q[1] = fix[3]; });
    if (z === 46) { out.forEach(q => { if (q[0] === '4d') q[1] = 10; }); return out.filter(q => q[0] !== '5s'); }
    return out.filter(q => q[1] > 0).sort((a, b) => +a[0][0] - +b[0][0] || 'spdf'.indexOf(a[0][1]) - 'spdf'.indexOf(b[0][1]));
  }
  K.chem.config = config;
  const sup = n => String(n).split('').map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('');
  const cfgText = z => config(z).map(q => q[0] + sup(q[1])).join(' ');
  /* 週期表位置 */
  function pos(z) {
    if (z >= 57 && z <= 71) return [z - 57 + 3, 9]; if (z >= 89 && z <= 103) return [z - 89 + 3, 10];
    const P = [[1, 2], [3, 10], [11, 18], [19, 36], [37, 54], [55, 86], [87, 118]]; for (let i = 0; i < P.length; i++) { const [a, b] = P[i]; if (z < a || z > b) continue; const k = z - a; if (i === 0) return [z === 1 ? 1 : 18, 1]; if (i < 3) return [k < 2 ? k + 1 : k + 11, i + 1]; if (i < 5) return [k + 1, i + 1]; if (k < 2) return [k + 1, i + 1]; return [k - 14 + 1 + 0 + (k >= 17 ? 0 : 0), i + 1].map((v, j) => (j ? v : Math.max(4, k - 13))); }
    return [1, 1];
  }
  const CAT = z => { const [g, p] = pos(z); if (p >= 9) return 'f'; if (z === 1) return 'nonmetal'; if (g === 1) return 'alkali'; if (g === 2) return 'alkaline'; if (g >= 3 && g <= 12) return 'transition'; if (g === 17) return 'halogen'; if (g === 18) return 'noble'; if ([5, 14, 32, 33, 51, 52, 84].includes(z)) return 'metalloid'; if ([6, 7, 8, 15, 16, 34].includes(z)) return 'nonmetal'; return 'post'; };
  const CATC = { alkali: 'red', alkaline: 'gold', transition: 'blue', post: 'teal', metalloid: 'green', nonmetal: 'yellow', halogen: 'purple', noble: 'grey', f: 'blue' };
  const CATN = { alkali: '鹼金屬', alkaline: '鹼土金屬', transition: '過渡金屬', post: '其他金屬', metalloid: '類金屬', nonmetal: '非金屬', halogen: '鹵素', noble: '惰性氣體', f: '鑭系／錒系' };

  /* ---------- atom：波耳模型 ---------- */
  D_('atom', {
    subject: 'chem', doc: '原子（波耳模型）：給元素符號或原子序，程式算出質子、中子、各層電子數與電子組態。會動：{run:id} 電子繞行',
    props: { element: "元素符號或原子序，例 'Na'、11", mass: '質量數（選用；預設取最接近的整數原子量）', ion: '離子電荷，例 1 或 -2（選用）', config: 'false＝不顯示電子組態文字' },
    keys: "'nucleus'、殼層 'n1' 'n2'…",
    build(n, D, s) {
      const S = D.S, z = zOf(s.element != null ? s.element : 6) || 6, ion = Math.round(num(s.ion, 0)), e = Math.max(0, z - ion), A = s.mass != null ? Math.round(num(s.mass, 0)) : MASS[z - 1] ? Math.round(MASS[z - 1]) : Math.round(z * 2.4), nn = Math.max(0, A - z);
      const shells = []; config(e).forEach(q => { const k = +q[0][0]; shells[k - 1] = (shells[k - 1] || 0) + q[1]; }); for (let i = 0; i < shells.length; i++) shells[i] = shells[i] || 0;
      const r0 = S * 1.5, dr = S * 1.25; n.at = { shells, r0, dr };
      D.key('nucleus'); D.circle(0, 0, S * 1.05, { c: 'red', f: 'red', fa: 0.25, lw: 2 }); D.text(SYM[z - 1], 0, -S * 0.2, { weight: 700, solo: true }); D.text(z + 'p ' + nn + 'n', 0, S * 0.45, { size: 0.55, solo: true, c: 'grey' }); D.key(null);
      shells.forEach((c, i) => { D.key('n' + (i + 1)); D.circle(0, 0, r0 + dr * (i + 1) - dr * 0.4, { c: 'grey', lw: 1.2, dash: [4, 5] }); D.key(null); });
      const R = r0 + dr * shells.length - dr * 0.4; D.line(-R, -R, R, R, { c: null });
      D.stage(); const nm = nameOf(z);
      let yy = R + S * 0.9; const put = (t, o) => { const b = D.text(t, 0, yy, Object.assign({ ay: 0 }, o)); yy = b[3] + S * 0.2; };
      put((nm ? nm + ' ' : '') + SYM[z - 1] + (ion ? sup(Math.abs(ion)).replace(/^¹$/, '') + (ion > 0 ? '⁺' : '⁻') : '') + '　原子序 ' + z, { weight: 700 });
      put('電子分布 ' + shells.join('、'), { size: 0.85, c: 'blue' });
      if (s.config !== false) put(cfgText(e), { size: 0.85, c: 'teal', maxW: S * 16 });
    },
    live(n, pen, t) { const A = n.at, ctx = pen.ctx, S = n.R.S; ctx.fillStyle = pen.col('blue'); A.shells.forEach((c, i) => { const r = A.r0 + A.dr * (i + 1) - A.dr * 0.4, w = 0.9 / (i + 1); for (let k = 0; k < c; k++) { const a = k / c * 6.2832 + t * w - Math.PI / 2; ctx.beginPath(); ctx.arc(r * Math.cos(a), r * Math.sin(a), S * 0.2, 0, 6.2832); ctx.fill(); } }); }
  });

  /* ---------- orbitals：軌域箱形圖 ---------- */
  D_('orbitals', {
    subject: 'chem', doc: '電子組態軌域圖：每個軌域一格、箭頭上下代表自旋，照構築原理與洪德定則填（程式算）',
    props: { element: "元素符號或原子序", ion: '離子電荷（選用）' },
    keys: "軌域名稱 '1s' '2p'…",
    build(n, D, s) {
      const S = D.S, z = zOf(s.element != null ? s.element : 8) || 8, e = Math.max(0, z - Math.round(num(s.ion, 0))), cfg = config(e), bw = S * 1.5, bh = S * 1.7;
      const fill = ORDER.filter(o => cfg.some(q => q[0] === o)), Ey = o => -(({ s: 0, p: 0.55, d: 0.95, f: 1.25 })[o[1]] + (+o[0]) * 1.4) * S * 1.45;
      let x = 0; const placed = [];
      fill.forEach(o => { const q = cfg.find(c => c[0] === o), m = CAP[o[1]] / 2, y = Ey(o), k = q[1]; placed.push({ o, y, x, m });
        D.key(o); for (let j = 0; j < m; j++) { D.rect(x + j * bw, y - bh / 2, bw, bh, 2, { c: 'ink', lw: 1.6 }); const up = j < k, dn = j + m < k; if (up) D.arrow(x + j * bw + bw * (dn ? 0.32 : 0.5), y + bh * 0.32, x + j * bw + bw * (dn ? 0.32 : 0.5), y - bh * 0.32, { c: 'blue', lw: 2, head: 7 }); if (dn) D.arrow(x + j * bw + bw * 0.68, y - bh * 0.32, x + j * bw + bw * 0.68, y + bh * 0.32, { c: 'red', lw: 2, head: 7 }); }
        D.text(o, x + m * bw / 2, y + bh / 2 + S * 0.35, { size: 0.85, ay: 0, c: 'grey' }); D.key(null); D.stage(); x += m * bw + S * 1.2; });
      D.arrow(-S * 1.2, 0, -S * 1.2, Math.min(...placed.map(p => p.y)) - S * 1.5, { c: 'grey', lw: 1.4 }); D.text('能量', -S * 1.6, Math.min(...placed.map(p => p.y)) - S * 0.8, { size: 0.8, c: 'grey', ax: 1 });
      D.text(SYM[z - 1] + '：' + cfgText(e), x / 2, S * 1.6, { ay: 0, c: 'teal' });
    }
  });

  /* ---------- ptable：週期表 ---------- */
  D_('ptable', {
    subject: 'chem', doc: '週期表（118 個元素，位置由程式排）。可強調元素、族、週期或類別',
    props: { hl: "強調：元素符號陣列 ['Na','K']、'group1'～'group18'、'period3'、或類別 'alkali' 'alkaline' 'transition' 'halogen' 'noble' 'metalloid' 'nonmetal'", color: "'category'＝依類別上色（預設）｜'none'", upto: '只畫到第幾號元素（預設 118；高中常用 36 或 54）' },
    keys: '元素符號',
    build(n, D, s) {
      const S = D.S, c = S * 2.05, up = Math.max(2, Math.min(118, num(s.upto, 118))), H = arr(s.hl).map(String), byCat = s.color !== 'none';
      const want = z => H.some(h => h === SYM[z - 1] || h === 'group' + pos(z)[0] && pos(z)[1] < 9 || h === 'period' + pos(z)[1] || h === CAT(z));
      for (let z = 1; z <= up; z++) { const [g, p] = pos(z), x = (g - 1) * c, y = (p - 1) * c + (p >= 9 ? -c * 0.6 : 0), cat = CAT(z), col = byCat ? CATC[cat] : 'grey', hot = want(z);
        D.key(SYM[z - 1]); D.rect(x + 1, y + 1, c - 2, c - 2, 3, { c: hot ? 'accent' : col, f: hot ? 'accent' : col, fa: hot ? 0.45 : 0.14, lw: hot ? 2.4 : 1 }); D.text(SYM[z - 1], x + c / 2, y + c * 0.56, { size: 0.82, weight: 700, solo: true }); D.text(String(z), x + c * 0.12, y + c * 0.1, { size: 0.42, ax: 0, ay: 0, c: 'grey', solo: true }); D.key(null); }
      for (let g = 1; g <= 18; g++) D.text(String(g), (g - 1) * c + c / 2, -S * 0.5, { size: 0.6, c: 'grey' });
      if (byCat) { D.stage(); const cats = Object.keys(CATN).filter(k => k !== 'f'), x0 = 2.3 * c, y0 = c * 0.15; cats.forEach((k, i) => { const x = x0 + (i % 4) * c * 2.5, y = y0 + Math.floor(i / 4) * S * 1.2; D.rect(x, y, S * 0.8, S * 0.8, 2, { c: CATC[k], f: CATC[k], fa: 0.35, lw: 1 }); D.text(CATN[k], x + S * 1.1, y + S * 0.4, { size: 0.65, ax: 0 }); }); }
    }
  });

  /* ---------- molecule ---------- */
  const LIB = {
    H2: [[['H', -0.5, 0], ['H', 0.5, 0]], [[0, 1, 1]]], O2: [[['O', -0.55, 0], ['O', 0.55, 0]], [[0, 1, 2]]], N2: [[['N', -0.55, 0], ['N', 0.55, 0]], [[0, 1, 3]]], Cl2: [[['Cl', -0.6, 0], ['Cl', 0.6, 0]], [[0, 1, 1]]], HCl: [[['H', -0.5, 0], ['Cl', 0.6, 0]], [[0, 1, 1]]], HF: [[['H', -0.5, 0], ['F', 0.5, 0]], [[0, 1, 1]]],
    H2O: [[['O', 0, 0], ['H', -0.8, -0.6], ['H', 0.8, -0.6]], [[0, 1, 1], [0, 2, 1]]], CO2: [[['C', 0, 0], ['O', -1.1, 0], ['O', 1.1, 0]], [[0, 1, 2], [0, 2, 2]]],
    CH4: [[['C', 0, 0], ['H', 0, 1], ['H', 0, -1], ['H', -1, 0], ['H', 1, 0]], [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]]], NH3: [[['N', 0, 0], ['H', -1, 0], ['H', 1, 0], ['H', 0, -1]], [[0, 1, 1], [0, 2, 1], [0, 3, 1]]],
    HCN: [[['H', -1, 0], ['C', 0, 0], ['N', 1.1, 0]], [[0, 1, 1], [1, 2, 3]]], H2O2: [[['O', -0.6, 0], ['O', 0.6, 0], ['H', -1.2, 0.8], ['H', 1.2, -0.8]], [[0, 1, 1], [0, 2, 1], [1, 3, 1]]],
    C2H6: [[['C', -0.6, 0], ['C', 0.6, 0], ['H', -0.6, 1], ['H', -0.6, -1], ['H', -1.6, 0], ['H', 0.6, 1], ['H', 0.6, -1], ['H', 1.6, 0]], [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1], [1, 5, 1], [1, 6, 1], [1, 7, 1]]],
    C2H4: [[['C', -0.6, 0], ['C', 0.6, 0], ['H', -1.2, 0.85], ['H', -1.2, -0.85], ['H', 1.2, 0.85], ['H', 1.2, -0.85]], [[0, 1, 2], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1]]],
    C2H2: [[['C', -0.6, 0], ['C', 0.6, 0], ['H', -1.6, 0], ['H', 1.6, 0]], [[0, 1, 3], [0, 2, 1], [1, 3, 1]]],
    CH3OH: [[['C', 0, 0], ['O', 1.1, 0], ['H', 0, 1], ['H', 0, -1], ['H', -1, 0], ['H', 1.9, 0.6]], [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1], [1, 5, 1]]],
    C2H5OH: [[['C', -0.6, 0], ['C', 0.6, 0], ['O', 1.7, 0], ['H', -0.6, 1], ['H', -0.6, -1], ['H', -1.6, 0], ['H', 0.6, 1], ['H', 0.6, -1], ['H', 2.5, 0.6]], [[0, 1, 1], [1, 2, 1], [0, 3, 1], [0, 4, 1], [0, 5, 1], [1, 6, 1], [1, 7, 1], [2, 8, 1]]],
    CH3COOH: [[['C', -0.6, 0], ['C', 0.6, 0], ['O', 1.2, 0.9], ['O', 1.4, -0.7], ['H', -0.6, 1], ['H', -0.6, -1], ['H', -1.6, 0], ['H', 2.3, -0.6]], [[0, 1, 1], [1, 2, 2], [1, 3, 1], [0, 4, 1], [0, 5, 1], [0, 6, 1], [3, 7, 1]]],
    HCHO: [[['C', 0, 0], ['O', 0, 1.1], ['H', -0.9, -0.6], ['H', 0.9, -0.6]], [[0, 1, 2], [0, 2, 1], [0, 3, 1]]],
    SO2: [[['S', 0, 0], ['O', -1, -0.6], ['O', 1, -0.6]], [[0, 1, 2], [0, 2, 2]]], BF3: [[['B', 0, 0], ['F', 0, 1.1], ['F', -0.95, -0.55], ['F', 0.95, -0.55]], [[0, 1, 1], [0, 2, 1], [0, 3, 1]]],
    C6H6: (() => { const A = [], B = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + i * Math.PI / 3; A.push(['C', Math.cos(a), Math.sin(a)]); } for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + i * Math.PI / 3; A.push(['H', 1.9 * Math.cos(a), 1.9 * Math.sin(a)]); B.push([i, (i + 1) % 6, i % 2 ? 1 : 2]); B.push([i, i + 6, 1]); } return [A, B]; })()
  };
  LIB.CH3CH2OH = LIB.C2H5OH; LIB.CH3CHO = null; LIB['乙醇'] = LIB.C2H5OH; LIB['甲烷'] = LIB.CH4; LIB['水'] = LIB.H2O; LIB['苯'] = LIB.C6H6; LIB['氨'] = LIB.NH3; LIB['乙烯'] = LIB.C2H4; LIB['乙炔'] = LIB.C2H2; LIB['乙酸'] = LIB.CH3COOH; LIB['甲醇'] = LIB.CH3OH; LIB['二氧化碳'] = LIB.CO2; LIB['乙烷'] = LIB.C2H6;
  const VAL = { H: 1, B: 3, C: 4, N: 5, O: 6, F: 7, P: 5, S: 6, Cl: 7, Br: 7, I: 7, Si: 4 }, ACOL = { C: 'ink', H: 'grey', O: 'red', N: 'blue', Cl: 'green', F: 'green', S: 'gold', P: 'gold', Br: 'red', I: 'purple', B: 'gold', Si: 'gold' };
  D_('molecule', {
    subject: 'chem', doc: '分子結構式（路易斯結構）：常見分子直接寫化學式（H2O CO2 CH4 NH3 C2H4 C2H5OH C6H6…），程式排好位置並算出孤對電子；其他分子給 atoms＋bonds 自動排版',
    props: { formula: "例 'H2O'、'C2H5OH'、'C6H6'", atoms: "自訂：['C','O','H',…]", bonds: '自訂：[[0,1,2],[0,2,1]]（第幾個原子、第幾個原子、鍵級）', lone: 'false＝不畫孤對電子', name: '下方顯示的名稱（選用）' },
    keys: "原子序號 'a0' 'a1'…或元素符號",
    build(n, D, s) {
      const S = D.S, L = S * 2.6; let A, B; const lib = s.formula && LIB[String(s.formula).replace(/\s/g, '')];
      if (lib) { A = lib[0].map(q => ({ e: q[0], x: q[1], y: q[2] })); B = lib[1]; }
      else { const at = arr(s.atoms).map(String); B = arr(s.bonds).map(b => [num(b[0], 0), num(b[1], 1), num(b[2], 1)]); if (!at.length) { at.push('C', 'O'); B = [[0, 1, 2]]; }
        A = at.map((e, i) => ({ e, x: Math.cos(i * 2.4) * 1.5, y: Math.sin(i * 2.4) * 1.5 }));
        for (let it = 0; it < 400; it++) { const F = A.map(() => [0, 0]); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const dx = A[j].x - A[i].x, dy = A[j].y - A[i].y, d = Math.hypot(dx, dy) || 0.01, f = 0.6 / (d * d); F[i][0] -= dx / d * f; F[i][1] -= dy / d * f; F[j][0] += dx / d * f; F[j][1] += dy / d * f; } B.forEach(([i, j]) => { if (!A[i] || !A[j]) return; const dx = A[j].x - A[i].x, dy = A[j].y - A[i].y, d = Math.hypot(dx, dy) || 0.01, f = (d - 1.05) * 0.8; F[i][0] += dx / d * f; F[i][1] += dy / d * f; F[j][0] -= dx / d * f; F[j][1] -= dy / d * f; }); A.forEach((a, i) => { a.x += U_(F[i][0]); a.y += U_(F[i][1]); }); } }
      function U_(v) { return Math.max(-0.2, Math.min(0.2, v * 0.3)); }
      const P = a => [a.x * L, -a.y * L], rad = S * 0.62;
      D.key('bonds'); B.forEach(([i, j, o]) => { if (!A[i] || !A[j]) return; const p = P(A[i]), q = P(A[j]), dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, nx = -uy, ny = ux, a0 = [p[0] + ux * rad, p[1] + uy * rad], a1 = [q[0] - ux * rad, q[1] - uy * rad], gap = S * 0.22;
        for (let k = 0; k < o; k++) { const off = (k - (o - 1) / 2) * gap; D.line(a0[0] + nx * off, a0[1] + ny * off, a1[0] + nx * off, a1[1] + ny * off, { c: 'ink', lw: 2.2 }); } }); D.key(null);
      A.forEach((a, i) => { const [x, y] = P(a); D.key('a' + i); D.circle(x, y, rad * 0.95, { c: ACOL[a.e] || 'teal', f: ACOL[a.e] || 'teal', fa: 0.16, lw: 1.6 }); D.text(a.e, x, y, { weight: 700, solo: true, c: ACOL[a.e] === 'grey' ? 'ink' : ACOL[a.e] || 'ink' }); D.key(null); });
      if (s.lone !== false) { D.stage(); A.forEach((a, i) => { const v = VAL[a.e]; if (v == null || a.e === 'H') return; let bs = 0; const dirs = []; B.forEach(([p, q, o]) => { if (p === i || q === i) { bs += o; const b = A[p === i ? q : p]; dirs.push(Math.atan2(-(b.y - a.y), b.x - a.x)); } }); let lp = Math.max(0, Math.floor((v - bs) / 2)); if (v - bs > 8) lp = 0; const used = dirs.slice();
          for (let k = 0; k < lp; k++) { let best = 0, bd = -1; for (let c = 0; c < 16; c++) { const an = c * Math.PI / 8, dmin = used.length ? Math.min(...used.map(u => Math.abs(Math.atan2(Math.sin(an - u), Math.cos(an - u))))) : 9; if (dmin > bd) { bd = dmin; best = an; } } used.push(best); const [x, y] = P(a), r = rad * 1.35, cx = x + Math.cos(best) * r, cy = y + Math.sin(best) * r, nx = -Math.sin(best) * S * 0.18, ny = Math.cos(best) * S * 0.18; D.dot(cx + nx, cy + ny, S * 0.09, 'gold'); D.dot(cx - nx, cy - ny, S * 0.09, 'gold'); } }); }
      const ys = A.map(a => P(a)[1]), bot = Math.max(...ys) + rad * 2;
      const nm = s.name ? String(s.name) : s.formula ? tex(s.formula) : ''; if (nm) D.text(nm, 0, bot + S * 0.6, { ay: 0, c: 'teal' });
    }
  });

  /* ---------- reaction：反應式自動平衡 ---------- */
  function parseFormula(f) {
    let i = 0; const s = String(f).replace(/\s/g, '').replace(/[·•*]/g, '.');
    function group() { const out = {}; while (i < s.length && s[i] !== ')' && s[i] !== ']' && s[i] !== '.') { let part; if (s[i] === '(' || s[i] === '[') { i++; part = group(); i++; } else { const m = /^[A-Z][a-z]?/.exec(s.slice(i)); if (!m) { i++; continue; } i += m[0].length; part = { [m[0]]: 1 }; } const d = /^\d+/.exec(s.slice(i)); const k = d ? (i += d[0].length, +d[0]) : 1; for (const e in part) out[e] = (out[e] || 0) + part[e] * k; } return out; }
    let tot = {}, mult = 1; const lead = /^\d+/.exec(s); if (lead) { mult = +lead[0]; i = lead[0].length; }
    while (i < s.length) { const g = group(); for (const e in g) tot[e] = (tot[e] || 0) + g[e] * mult; if (s[i] === '.') { i++; const d = /^\d+/.exec(s.slice(i)); mult = d ? (i += d[0].length, +d[0]) : 1; } else break; }
    return tot;
  }
  function balance(L, R) {
    const sp = L.concat(R), els = [...new Set(sp.flatMap(f => Object.keys(parseFormula(f))))], m = els.map(e => sp.map((f, j) => (parseFormula(f)[e] || 0) * (j < L.length ? 1 : -1)));
    const cols = sp.length, M = m.map(r => r.slice()); let piv = [], r = 0;
    for (let c = 0; c < cols && r < M.length; c++) { let p = -1; for (let k = r; k < M.length; k++) if (Math.abs(M[k][c]) > 1e-9) { p = k; break; } if (p < 0) continue; [M[r], M[p]] = [M[p], M[r]]; const v = M[r][c]; M[r] = M[r].map(x => x / v); for (let k = 0; k < M.length; k++) if (k !== r && Math.abs(M[k][c]) > 1e-12) { const f = M[k][c]; M[k] = M[k].map((x, j) => x - f * M[r][j]); } piv.push(c); r++; }
    const free = []; for (let c = 0; c < cols; c++) if (!piv.includes(c)) free.push(c); if (free.length !== 1) return null;
    const x = new Array(cols).fill(0); x[free[0]] = 1; piv.forEach((c, k) => { x[c] = -M[k][free[0]]; });
    for (let k = 1; k <= 120; k++) { const y = x.map(v => v * k); if (y.every(v => Math.abs(v - Math.round(v)) < 1e-6) && y.every(v => Math.round(v) > 0)) return y.map(Math.round); }
    return null;
  }
  K.chem.balance = balance; K.chem.parseFormula = parseFormula;
  const SUB = '₀₁₂₃₄₅₆₇₈₉', tex = f => String(f).replace(/\s/g, '').replace(/\d/g, d => SUB[+d]);
  K.chem.sub = tex;
  D_('reaction', {
    subject: 'chem', doc: '化學反應式：只要寫未平衡的式子，程式自動算出平衡係數，並列出兩邊每種原子的數量（質量守恆）；particles:true 畫粒子圖',
    props: { equation: "例 'Fe + O2 -> Fe2O3'、'C3H8 + O2 -> CO2 + H2O'", counts: 'false＝不列原子數', particles: 'true＝畫出每個分子的粒子圖（係數小時用）', note: '反應條件，寫在箭頭上（例 "點燃"、"△"）' },
    keys: "'equation'、'counts'、元素符號",
    build(n, D, s) {
      const S = D.S, eq = String(s.equation || 'H2 + O2 -> H2O'), parts = eq.split(/->|→|=+>|⟶|=/), L = parts[0].split('+').map(x => x.trim()).filter(Boolean), R = (parts[1] || '').split('+').map(x => x.trim()).filter(Boolean).map(x => x.replace(/\(([gls]|aq)\)$/i, '')).map(x => x);
      const strip = x => x.replace(/^\d+\s*/, '').replace(/\((g|l|s|aq)\)$/i, ''), Ls = L.map(strip), Rs = R.map(strip), co = balance(Ls, Rs) || Ls.concat(Rs).map(() => 1), ok = !!balance(Ls, Rs);
      const term = (f, c) => (c > 1 ? '**' + c + '** ' : '') + tex(f), tx = Ls.map((f, i) => term(f, co[i])).join(' + ') + '  →  ' + Rs.map((f, i) => term(f, co[Ls.length + i])).join(' + ');
      D.key('equation'); D.text(tx, 0, 0, { size: 1.35 }); D.key(null); if (s.note) D.text('反應條件：' + s.note, 0, -S * 1.9, { size: 0.8, c: 'grey', ay: 1 });
      if (!ok) { D.text('（這個式子無法用單一組係數平衡，請檢查化學式）', 0, S * 1.6, { size: 0.8, c: 'red', ay: 0 }); return; }
      let y = S * 1.8;
      if (s.particles) { D.stage(); const all = Ls.concat(Rs), xs = []; const [w0] = D.measure(tx, { size: 1.35 }); let x = -w0 / 2; all.forEach((f, i) => { const k = co[i], at = parseFormula(f), list = []; Object.keys(at).forEach(e => { for (let j = 0; j < at[e]; j++) list.push(e); }); const cw = Math.max(S * 1.2, list.length * S * 0.45), gw = cw * Math.min(k, 4); xs.push([x, gw, k, list]); x += gw + S * (i === Ls.length - 1 ? 2.4 : 1); });
        const tot = x + w0 / 2; const sh = -tot / 2 + w0 / 2; xs.forEach(([x0, gw, k, list]) => { for (let m = 0; m < k; m++) { const row = Math.floor(m / 4), colI = m % 4, cw = gw / Math.min(k, 4); list.forEach((e, j) => { const cx = x0 + sh - w0 / 2 + 0 + colI * cw + cw / 2 + (j - (list.length - 1) / 2) * S * 0.42, cy = y + S * 0.6 + row * S * 1.3; D.circle(cx + w0 / 2, cy, S * 0.28, { c: ACOL[e] || 'teal', f: ACOL[e] || 'teal', fa: 0.6, lw: 1 }); }); } });
        y += S * (1.6 + 1.3 * Math.floor((Math.max(...co) - 1) / 4)); }
      if (s.counts !== false) { D.stage(); const els = [...new Set(Ls.concat(Rs).flatMap(f => Object.keys(parseFormula(f))))], cnt = (list, off) => e => list.reduce((a, f, i) => a + (parseFormula(f)[e] || 0) * co[off + i], 0), cl = cnt(Ls, 0), cr = cnt(Rs, Ls.length), cw = S * 3.2, x0 = -cw * 1.5;
        D.text('原子', x0 + cw / 2, y + S * 0.6, { size: 0.85, c: 'grey' }); D.text('左邊', x0 + cw * 1.5, y + S * 0.6, { size: 0.85, c: 'grey' }); D.text('右邊', x0 + cw * 2.5, y + S * 0.6, { size: 0.85, c: 'grey' }); D.line(x0, y + S * 1.25, x0 + cw * 3, y + S * 1.25, { c: 'grey', lw: 1 });
        els.forEach((e, i) => { const yy = y + S * 2.1 + i * S * 1.5; D.key(e); D.text(e, x0 + cw / 2, yy, { weight: 700, c: ACOL[e] === 'grey' ? 'ink' : ACOL[e] || 'ink' }); D.text(String(cl(e)), x0 + cw * 1.5, yy, {}); D.text(String(cr(e)), x0 + cw * 2.5, yy, { c: cl(e) === cr(e) ? 'green' : 'red' }); D.key(null); }); }
    }
  });

  /* ---------- titration ---------- */
  D_('titration', {
    subject: 'chem', doc: '酸鹼滴定曲線：pH 對加入鹼的體積，程式用電荷平衡精確算出曲線、當量點（弱酸另標半當量點 pH=pKa）',
    props: { acid: "'strong'（預設，如 HCl）｜'weak'（如醋酸）", ka: '弱酸 Ka（預設 1.8e-5）', ca: '酸濃度 M（預設 0.1）', va: '酸體積 mL（預設 25）', cb: '鹼濃度 M（預設 0.1）', indicator: "'phenolphthalein' 酚酞｜'methyl orange' 甲基橙（畫變色範圍，選用）" },
    keys: "'curve'、'eq'",
    build(n, D, s) {
      const S = D.S, weak = String(s.acid || 'strong') === 'weak', Ka = weak ? num(s.ka, 1.8e-5) : 1e8, Ca = num(s.ca, 0.1), Va = num(s.va, 25), Cb = num(s.cb, 0.1), Veq = Ca * Va / Cb, Vmax = Veq * 2, Kw = 1e-14;
      const pH = Vb => { const V = (Va + Vb) / 1000, CA = Ca * Va / 1000 / V, Na = Cb * Vb / 1000 / V; let lo = -1, hi = 15; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2, h = Math.pow(10, -m), f = h + Na - Kw / h - CA * Ka / (Ka + h); if (f > 0) lo = m; else hi = m; } return (lo + hi) / 2; };
      const W = S * 15, H = S * 9, X = v => v / Vmax * W, Y = p => -p / 14 * H;
      D.arrow(0, 0, W + S, 0, { c: 'grey', lw: 1.5 }); D.arrow(0, 0, 0, -H - S, { c: 'grey', lw: 1.5 }); D.text('pH', 0, -H - S * 1.3, { c: 'grey', ay: 1 }); D.text('加入鹼 (mL)', W + S * 1.2, 0, { ax: 0, c: 'grey', size: 0.85 });
      [0, 7, 14].forEach(p => { D.line(-S * 0.25, Y(p), 0, Y(p), { c: 'grey', lw: 1 }); D.text(String(p), -S * 0.5, Y(p), { size: 0.75, ax: 1, c: 'grey' }); });
      D.line(0, Y(7), W, Y(7), { c: 'grey', lw: 1, dash: [3, 5] });
      const ind = { phenolphthalein: [8.2, 10, '酚酞'], 'methyl orange': [3.1, 4.4, '甲基橙'] }[String(s.indicator || '')];
      if (ind) { D.rect(0, Y(ind[1]), W, Y(ind[0]) - Y(ind[1]), 0, { c: null, f: 'purple', fa: 0.16 }); D.text(ind[2] + '變色範圍', W - S * 0.3, Y(ind[1]) - S * 0.15, { size: 0.72, c: 'purple', ax: 1, ay: 1 }); }
      D.stage(); const pts = []; for (let i = 0; i <= 200; i++) { const v = Vmax * i / 200; pts.push([X(v), Y(pH(v))]); } D.key('curve'); D.poly(pts, false, { c: 'blue', lw: 2.6 }); D.key(null);
      D.stage(); const pe = pH(Veq); D.key('eq'); D.dot(X(Veq), Y(pe), S * 0.22, 'red'); D.line(X(Veq), 0, X(Veq), Y(pe), { c: 'red', lw: 1, dash: [3, 4] }); D.label('當量點 pH ' + pk.fmt(pe, 1) + '（' + pk.fmt(Veq, 1) + ' mL）', X(Veq), Y(pe), { size: 0.8, c: 'red', dirs: [[1, 0.3], [1, -0.5], [-1, 0.3]] }); D.key(null);
      if (weak) { const ph2 = pH(Veq / 2); D.dot(X(Veq / 2), Y(ph2), S * 0.18, 'teal'); D.label('半當量點 pH = pKa = ' + pk.fmt(ph2, 2), X(Veq / 2), Y(ph2), { size: 0.78, c: 'teal', dirs: [[0, -1], [-0.3, -1], [0.5, 1]] }); }
    }
  });

  /* ---------- energyprofile ---------- */
  D_('energyprofile', {
    subject: 'chem', doc: '反應能量圖（位能對反應進程）：反應物、過渡態、生成物，標出活化能 Ea 與反應熱 ΔH；catalyst:true 加上催化劑路徑（虛線，活化能較低）',
    props: { reactants: '反應物能量（相對值，預設 3）', products: '生成物能量（預設 1：放熱；比反應物大＝吸熱）', ea: '活化能（預設 4）', catalyst: 'true＝畫出催化劑路徑', names: "['反應物','生成物']（選用）" },
    keys: "'path'、'catalyst'、'Ea'、'dH'",
    build(n, D, s) {
      const S = D.S, r = num(s.reactants, 3), p = num(s.products, 1), ea = num(s.ea, 4), top = r + ea, W = S * 15, Hm = Math.max(top, r, p) + 1, H = S * 9, X = t => t * W, Y = e => -e / Hm * H, nm = arr(s.names);
      D.arrow(0, 0, W + S, 0, { c: 'grey', lw: 1.5 }); D.arrow(0, 0, 0, -H - S, { c: 'grey', lw: 1.5 }); D.text('位能', 0, -H - S * 1.5, { c: 'grey', size: 0.85 }); D.text('反應進程', W + S * 1.2, 0, { ax: 0, c: 'grey', size: 0.85 });
      const curve = (pk_, c, dash, key) => { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, e = t < 0.2 ? r : t > 0.8 ? p : (() => { const u = (t - 0.2) / 0.6, b = r + (p - r) * u; return b + (pk_ - Math.max(r, p) * 0 - (r + (p - r) * 0.5)) * Math.pow(Math.sin(Math.PI * u), 2) * 1.0 + 0; })(); pts.push([X(0.05 + t * 0.9), Y(e)]); } D.key(key); D.curve(pts.filter((_, i) => i % 3 === 0 || i === 60), { c, lw: 2.6, dash }); D.key(null); };
      curve(top, 'blue', null, 'path');
      if (s.catalyst) curve(r + ea * 0.55, 'green', [6, 5], 'catalyst');
      D.stage(); const xr = X(0.12), xp = X(0.9);
      D.key('Ea'); D.line(X(0.05), Y(r), X(0.5), Y(r), { c: 'grey', lw: 1, dash: [3, 4] }); D.arrow(X(0.43), Y(r), X(0.43), Y(top) + 3, { c: 'red', lw: 2, head: 8 }); D.key(null);
      D.key('dH'); D.line(X(0.62), Y(p), X(0.95), Y(p), { c: 'grey', lw: 1, dash: [3, 4] }); D.arrow(X(0.8), Y(r), X(0.8), Y(p), { c: 'gold', lw: 2, head: 8 }); D.line(X(0.62), Y(r), X(0.86), Y(r), { c: 'grey', lw: 1, dash: [3, 4] }); D.key(null);
      D.stage(); D.label('$E_a$', X(0.43), Y((r + top) / 2), { c: 'red', dirs: [[-1, 0], [1, 0]] }); D.label('ΔH' + (p < r ? ' < 0 放熱' : ' > 0 吸熱'), X(0.8), Y((r + p) / 2), { size: 0.85, c: 'gold', dirs: [[1, 0], [-1, 0]] });
      D.label(nm[0] || '反應物', xr, Y(r), { size: 0.85, dirs: [[0, -1], [0, 1]] }); D.label(nm[1] || '生成物', xp, Y(p), { size: 0.85, dirs: [[0, -1], [0, 1]] }); if (s.catalyst) D.label('有催化劑', X(0.5), Y(r + ea * 0.55), { size: 0.78, c: 'green', dirs: [[0, 1], [0.5, 1]] });
    }
  });

  /* ---------- phscale ---------- */
  const PHC = ['#e8302a', '#ee5a24', '#f48a1f', '#f7b31c', '#f2d21a', '#c4d82a', '#7cc443', '#3aae4a', '#20a38a', '#1e8bc3', '#2b6cb8', '#3a4fa4', '#4a3a96', '#5a2a86', '#5a1f70'];
  D_('phscale', {
    subject: 'chem', doc: 'pH 酸鹼度色條（0～14），標出常見物質的位置',
    props: { items: "[{ph:2, text:'檸檬汁'}, {ph:7, text:'純水'}]（預設會放幾個常見的）", mark: '標出某個 pH 值（選用）' },
    keys: "'acid'、'base'、物質名稱",
    build(n, D, s) { const S = D.S, W = S * 20, H = S * 1.6, X = p => p / 14 * W; n.ph = { W, H };
      D.rect(0, 0, W, H, S * 0.3, { c: 'grey', lw: 1 }); for (let p = 0; p <= 14; p++) D.text(String(p), X(p), H + S * 0.6, { size: 0.75, c: 'grey' });
      D.key('acid'); D.text('← 酸性', X(3), -S * 0.6, { size: 0.85, c: 'red', ay: 1 }); D.key(null); D.text('中性', X(7), -S * 0.6, { size: 0.85, c: 'green', ay: 1 }); D.key('base'); D.text('鹼性 →', X(11), -S * 0.6, { size: 0.85, c: 'blue', ay: 1 }); D.key(null);
      const it = arr(s.items).length ? arr(s.items) : [{ ph: 1, text: '胃酸' }, { ph: 2.2, text: '檸檬汁' }, { ph: 4.5, text: '番茄' }, { ph: 7, text: '純水' }, { ph: 8.3, text: '小蘇打' }, { ph: 11.5, text: '氨水' }, { ph: 13.5, text: '通樂' }];
      D.stage(); let lastX = [-1e9, -1e9]; it.slice(0, 10).forEach((q, i) => { const x = X(pk.clamp(num(q.ph, 7), 0, 14)), w = D.measure(q.text, { size: 0.8 })[0]; let lv = x - w / 2 > lastX[0] + S * 0.3 ? 0 : 1; if (lv === 1 && x - w / 2 <= lastX[1] + S * 0.3) lv = 0; lastX[lv] = x + w / 2; const y = H + S * (1.9 + lv * 1.25); D.key(q.text); D.line(x, H + S * 1.25, x, y - S * 0.1, { c: 'ink', lw: 1 }); D.text(q.text, x, y, { size: 0.8, ay: 0 }); D.key(null); });
      if (s.mark != null) { const x = X(pk.clamp(num(s.mark, 7), 0, 14)); D.arrow(x, -S * 1.9, x, -S * 0.15, { c: 'accent', lw: 2.4 }); D.label('pH ' + pk.fmt(num(s.mark, 7), 1), x, -S * 1.9, { dirs: [[0, -1]], c: 'accent' }); } },
    live(n, pen) { const ctx = pen.ctx, P = n.ph, w = P.W / 15; PHC.forEach((c, i) => { ctx.fillStyle = c; ctx.globalAlpha = 0.9; ctx.fillRect(i * w + 1, 1, w + 0.5, P.H - 2); }); ctx.globalAlpha = 1; }
  });
})(Kinema);

/* Kinema — 生物元件包：細胞構造、DNA（互補、轉錄、轉譯由程式算）、棋盤方格（遺傳比例由程式算）、細胞分裂、神經元 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num;
  K.defPack('bio', { name: '生物', keys: ['生物', '細胞', '胞器', '粒線體', '葉綠體', '細胞核', '細胞膜', '細胞壁', 'dna', 'rna', '鹼基', '轉錄', '轉譯', '密碼子', '胺基酸', '基因', '遺傳', '孟德爾', '顯性', '隱性', '基因型', '表現型', '棋盤方格', '有絲分裂', '減數分裂', '染色體', '神經', '神經元', '動作電位', '突觸', '演化', '生態', '光合作用', '呼吸作用', 'biology', 'cell', 'mitochondria', 'chloroplast', 'gene', 'genotype', 'punnett', 'mitosis', 'meiosis', 'neuron', 'codon', 'protein'],
    tip: '細胞用 cell，DNA／RNA／轉錄轉譯用 dna（只給序列，互補股與胺基酸由程式算），遺傳用 punnett（只給親代基因型，比例由程式算），細胞分裂用 mitosis，神經用 neuron。生態、循環、分類用通用概念圖。' });

  /* 有引線的標籤：依 y 排好，左右兩欄不重疊 */
  function leaderLabels(D, items, left, right, o) {
    o = o || {}; const S = D.S, gap = S * 1.15;
    const L = items.filter(q => q.side === 'L' || (q.side == null && q.x < (left + right) / 2)), Rr = items.filter(q => !L.includes(q));
    [[L, left - S * 1.2, 1], [Rr, right + S * 1.2, 0]].forEach(([list, x, ax]) => {
      list.sort((a, b) => a.y - b.y); const ys = list.map(q => q.y); for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap); const sh = ys.length ? (ys.reduce((a, b) => a + b, 0) - list.reduce((a, q) => a + q.y, 0)) / ys.length : 0; for (let i = 0; i < ys.length; i++) ys[i] -= sh * 0.5; for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
      list.forEach((q, i) => { D.key(q.key || q.text); D.line(q.x, q.y, x + (ax ? S * 0.2 : -S * 0.2), ys[i], { c: 'grey', lw: 1 }); D.dot(q.x, q.y, S * 0.1, 'grey'); D.text(q.text, x, ys[i], { size: o.size || 0.85, ax, c: q.c || 'ink' }); D.key(null); });
    });
  }
  K.pk.leaderLabels = leaderLabels;

  /* ---------- cell ---------- */
  D_('cell', {
    subject: 'bio', doc: '細胞構造圖：動物、植物或細菌細胞，胞器由程式擺好、標籤自動排在兩側不重疊',
    props: { kind: "'animal' 動物｜'plant' 植物｜'bacteria' 細菌", labels: 'false＝不標名稱', only: "只標這幾個：['粒線體','細胞核']（選用）" },
    keys: '胞器名稱（細胞核、粒線體、葉綠體、液胞、細胞膜、細胞壁、核糖體、內質網、高基氏體、中心體、溶體、細胞質）',
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'animal'), W = S * 14, H = S * 10, cx = 0, cy = 0, L = [];
      const add = (text, x, y, c) => L.push({ text, x, y, c });
      if (kind === 'bacteria') {
        D.key('細胞壁'); D.rect(-W / 2, -H / 4, W, H / 2, H / 4, { c: 'green', lw: 3 }); D.key(null); D.key('細胞膜'); D.rect(-W / 2 + S * 0.4, -H / 4 + S * 0.4, W - S * 0.8, H / 2 - S * 0.8, H / 4 - S * 0.4, { c: 'teal', lw: 1.6, f: 'teal', fa: 0.06 }); D.key(null);
        D.key('擬核（DNA）'); const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283; pts.push([Math.cos(a) * S * 2.2 + Math.sin(a * 5) * S * 0.4, Math.sin(a) * S * 1.1 + Math.cos(a * 4) * S * 0.3]); } D.curve(pts, { c: 'purple', lw: 2 }); D.key(null);
        D.key('鞭毛'); D.curve([[W / 2, 0], [W / 2 + S * 1.5, -S], [W / 2 + S * 3, S * 0.6], [W / 2 + S * 4.5, -S * 0.5]], { c: 'gold', lw: 2 }); D.key(null);
        D.key('質體'); D.circle(-W * 0.3, S * 0.5, S * 0.5, { c: 'red', lw: 1.6 }); D.key(null); D.key('核糖體'); for (let i = 0; i < 9; i++) D.dot(W * (0.15 + (i % 3) * 0.08), -S * 0.8 + Math.floor(i / 3) * S * 0.8, S * 0.12, 'blue'); D.key(null);
        add('細胞壁', -W * 0.35, -H / 4 + 1, 'green'); add('細胞膜', W * 0.35, -H / 4 + S * 0.4, 'teal'); add('擬核（DNA）', -S * 1.5, S * 0.9, 'purple'); add('鞭毛', W / 2 + S * 3, S * 0.6, 'gold'); add('質體', -W * 0.3, S * 0.5, 'red'); add('核糖體', W * 0.31, S * 0.8, 'blue');
      } else {
        const plant = kind === 'plant';
        if (plant) { D.key('細胞壁'); D.rect(-W / 2, -H / 2, W, H, S * 0.4, { c: 'green', lw: 4 }); D.key(null); D.key('細胞膜'); D.rect(-W / 2 + S * 0.45, -H / 2 + S * 0.45, W - S * 0.9, H - S * 0.9, S * 0.3, { c: 'teal', lw: 1.6, f: 'teal', fa: 0.05 }); D.key(null); }
        else { D.key('細胞膜'); const pts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; pts.push([Math.cos(a) * W / 2 * (1 + 0.04 * Math.sin(a * 3)), Math.sin(a) * H / 2 * (1 + 0.05 * Math.cos(a * 2))]); } D.curve(pts, { c: 'teal', lw: 2.4 }, true); D.key(null); }
        if (plant) { D.key('液胞'); D.rect(-S * 1.2, -H / 2 + S * 1.2, W / 2 + S * 0.4, H - S * 2.6, S * 1.5, { c: 'blue', f: 'blue', fa: 0.12, lw: 1.8 }); D.key(null); add('液胞', S * 3, -S * 1, 'blue'); }
        const nx = plant ? -W * 0.27 : -S * 0.6, ny = plant ? S * 1.4 : 0;
        D.key('細胞核'); D.circle(nx, ny, S * 1.7, { c: 'purple', f: 'purple', fa: 0.16, lw: 2.2 }); D.circle(nx + S * 0.4, ny - S * 0.3, S * 0.55, { c: 'purple', f: 'purple', fa: 0.4, lw: 1 }); D.key(null); add('細胞核', nx - S * 1.2, ny - S * 1.1, 'purple'); add('核仁', nx + S * 0.4, ny - S * 0.3, 'purple');
        const mito = (x, y, a) => { D.key('粒線體'); D.ellipse(x, y, S * 1.0, S * 0.5, { c: 'red', f: 'red', fa: 0.18, lw: 1.8 }); const pts = []; for (let i = 0; i <= 12; i++) pts.push([x - S * 0.75 + i * S * 0.125, y + (i % 2 ? -1 : 1) * S * 0.25]); D.poly(pts, false, { c: 'red', lw: 1 }); D.key(null); void a; };
        if (plant) { mito(-W * 0.32, -H * 0.3); mito(W * 0.33, H * 0.32); add('粒線體', W * 0.33 + S * 0.9, H * 0.32, 'red');
          const chl = (x, y) => { D.key('葉綠體'); D.ellipse(x, y, S * 1.1, S * 0.6, { c: 'green', f: 'green', fa: 0.25, lw: 1.8 }); for (let k = -1; k <= 1; k++) D.line(x + k * S * 0.45 - S * 0.2, y - S * 0.25, x + k * S * 0.45 - S * 0.2, y + S * 0.25, { c: 'green', lw: 2.4 }); D.key(null); };
          chl(-W * 0.3, -H * 0.05 - S * 0.4 - S); chl(W * 0.36, -H * 0.36); chl(-W * 0.1, H * 0.36); add('葉綠體', W * 0.36 + S * 1.0, -H * 0.36, 'green'); }
        else { mito(W * 0.25, -H * 0.22); mito(-W * 0.3, H * 0.25); mito(W * 0.12, H * 0.3); add('粒線體', W * 0.25 + S * 0.9, -H * 0.22, 'red');
          D.key('內質網'); [0, 1, 2].forEach(k => { const pts = []; for (let i = 0; i <= 10; i++) pts.push([nx + S * 2.1 + k * S * 0.45 + Math.sin(i / 10 * 3.14 * 2) * S * 0.2, ny - S * 1.5 + i * S * 0.3]); D.curve(pts, { c: 'gold', lw: 1.6 }); }); D.key(null); add('內質網', nx + S * 2.9, ny + S * 0.6, 'gold');
          D.key('高基氏體'); [0, 1, 2, 3].forEach(k => D.arc(W * 0.28, H * 0.08 + k * S * 0.32, S * 1.1 - k * S * 0.1, Math.PI * 1.15, Math.PI * 1.85, { c: 'yellow', lw: 2.2 })); D.key(null); add('高基氏體', W * 0.28, H * 0.08 - S * 1.05, 'yellow');
          D.key('中心體'); D.rect(-W * 0.06, -H * 0.38, S * 0.3, S * 0.9, 2, { c: 'grey', lw: 1.4 }); D.rect(-W * 0.06 + S * 0.5, -H * 0.38 + S * 0.3, S * 0.9, S * 0.3, 2, { c: 'grey', lw: 1.4 }); D.key(null); add('中心體', -W * 0.06 + S * 0.15, -H * 0.38, 'grey');
          D.key('溶體'); D.circle(-W * 0.34, -H * 0.18, S * 0.45, { c: 'purple', f: 'purple', fa: 0.3, lw: 1.4 }); D.key(null); add('溶體', -W * 0.34, -H * 0.18, 'purple'); }
        D.key('核糖體'); for (let i = 0; i < 10; i++) D.dot(nx + S * 2.0 + (i % 5) * S * 0.5 - (plant ? 0 : S * 0.5) + (plant ? S * 3.2 : 0), ny + S * (plant ? -3.2 : 2.4) + Math.floor(i / 5) * S * 0.45, S * 0.1, 'blue'); D.key(null); add('核糖體', nx + S * 2.0 + (plant ? S * 3.2 : -S * 0.5), ny + S * (plant ? -3.2 : 2.4), 'blue');
        add('細胞膜', plant ? -W / 2 + S * 0.45 : -W / 2 * 0.98, plant ? H * 0.42 : S * 0.3, 'teal'); if (plant) add('細胞壁', W / 2, -H * 0.42, 'green');
      }
      if (s.labels !== false) { D.stage(); const only = arr(s.only).map(String); const list = L.filter(q => !only.length || only.includes(q.text)); leaderLabels(D, list, -W / 2 - (kind === 'bacteria' ? 0 : 0), W / 2 + (kind === 'bacteria' ? S * 4.5 : 0)); }
    }
  });

  /* ---------- dna ---------- */
  const CODON = (() => { const b = 'UCAG', aa = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', m = {}; let k = 0; for (const x of b) for (const y of b) for (const z of b) m[x + y + z] = aa[k++]; return m; })();
  const AA = { F: '苯丙', L: '白', S: '絲', Y: '酪', C: '半胱', W: '色', P: '脯', H: '組', Q: '麩醯', R: '精', I: '異白', M: '甲硫', T: '蘇', N: '天冬醯', K: '離', V: '纈', A: '丙', D: '天冬', E: '麩', G: '甘', '*': '終止' };
  K.bio = { CODON, AA };
  const BC = { A: 'red', T: 'blue', U: 'teal', G: 'green', C: 'gold' }, COMP = { A: 'T', T: 'A', G: 'C', C: 'G', U: 'A' };
  D_('dna', {
    subject: 'bio', doc: 'DNA 雙股（互補股由程式配對 A-T、C-G）；transcribe:true 加上 mRNA（T→U）；translate:true 每 3 個鹼基一組密碼子並寫出胺基酸（由程式查密碼表）',
    props: { seq: "模板股或編碼股序列，例 'ATGGCTTAA'（最多 24 個）", transcribe: 'true＝畫出轉錄的 mRNA', translate: 'true＝畫出密碼子與胺基酸', helix: 'true＝畫成螺旋（預設梯子）' },
    keys: "'top'、'bottom'、'mrna'、'protein'",
    build(n, D, s) {
      const S = D.S, seq = String(s.seq || 'ATGCGTACGTTA').toUpperCase().replace(/[^ATCG]/g, '').slice(0, 24), N = seq.length, dx = S * 1.6, hel = !!s.helix, gap = S * 4.2;
      const yT = i => hel ? -Math.cos(i * 0.6) * gap / 2 : -gap / 2, yB = i => hel ? Math.cos(i * 0.6) * gap / 2 : gap / 2;
      const bb = f => { const pts = []; for (let i = 0; i <= (N - 1) * 4; i++) { const t = i / 4; pts.push([t * dx, f(t)]); } return pts; };
      D.key('top'); D.curve(bb(yT), { c: 'grey', lw: 3 }); D.key(null); D.key('bottom'); D.curve(bb(yB), { c: 'grey', lw: 3 }); D.key(null);
      D.text("5'", -S * 0.8, yT(0), { size: 0.8, c: 'grey', ax: 1 }); D.text("3'", (N - 1) * dx + S * 0.8, yT(N - 1), { size: 0.8, c: 'grey', ax: 0 }); D.text("3'", -S * 0.8, yB(0), { size: 0.8, c: 'grey', ax: 1 }); D.text("5'", (N - 1) * dx + S * 0.8, yB(N - 1), { size: 0.8, c: 'grey', ax: 0 });
      D.stage();
      for (let i = 0; i < N; i++) { const b = seq[i], c = COMP[b], x = i * dx, y1 = yT(i), y2 = yB(i), mid = (y1 + y2) / 2, front = !hel || Math.sin(i * 0.6) >= 0, sg = Math.sign(y2 - y1) || 1, hw = S * 0.5, op = front ? 1 : 0.4;
        const half = Math.abs(mid - y1) - S * 0.08;
        if (half > S * 0.2) { D.rect(x - hw, sg > 0 ? y1 : mid + S * 0.08, hw * 2, half, 2, { c: BC[b], f: BC[b], fa: 0.3 * op, lw: 1.2, op }); D.rect(x - hw, sg > 0 ? mid + S * 0.08 : y2, hw * 2, half, 2, { c: BC[c], f: BC[c], fa: 0.3 * op, lw: 1.2, op }); }
        if (half > S * 1.0) { D.text(b, x, (y1 + mid) / 2, { size: 0.72, weight: 700, c: 'ink', solo: true }); D.text(c, x, (y2 + mid) / 2, { size: 0.72, weight: 700, c: 'ink', solo: true }); } }
      let y = gap / 2 + S * 1.6;
      if (s.transcribe || s.translate) { D.stage(); const m = seq.replace(/T/g, 'U'); D.key('mrna'); D.text('mRNA', -S * 0.8, y + S * 0.6, { size: 0.8, ax: 1, c: 'teal' }); for (let i = 0; i < N; i++) { D.rect(i * dx - S * 0.6, y, S * 1.2, S * 1.2, 3, { c: BC[m[i]], f: BC[m[i]], fa: 0.2, lw: 1.2 }); D.text(m[i], i * dx, y + S * 0.6, { size: 0.8, weight: 700, solo: true }); } D.key(null); y += S * 2.0;
        D.text('（mRNA 與編碼股相同，只是 T 換成 U）', (N - 1) * dx / 2, y - S * 0.25, { size: 0.7, c: 'grey', ay: 0 }); y += S * 1.2;
        if (s.translate) { D.stage(); D.key('protein'); for (let k = 0; k + 2 < N; k += 3) { const cod = m.slice(k, k + 3), a = CODON[cod], x0 = k * dx - S * 0.7, w = dx * 2 + S * 1.4; D.rect(x0, y, w, S * 2.5, S * 0.6, { c: a === '*' ? 'red' : 'purple', f: a === '*' ? 'red' : 'purple', fa: 0.15, lw: 1.6 }); D.text(cod, x0 + w / 2, y + S * 0.7, { size: 0.72, weight: 700, solo: true }); D.text((AA[a] || a) + (a === '*' ? '' : '胺酸'), x0 + w / 2, y + S * 1.75, { size: 0.68, maxW: w - 6, solo: true }); if (a === '*') break; } D.key(null); }
      }
    }
  });

  /* ---------- punnett ---------- */
  D_('punnett', {
    subject: 'bio', doc: '棋盤方格（龐內特方格）：給兩個親代基因型，程式列出配子、填好每格，並算出基因型與表現型比例（大寫為顯性）',
    props: { p1: "親代 1，例 'Aa' 或 'AaBb'", p2: "親代 2", traits: "表現型名稱 {A:['高莖','矮莖'], B:['黃色','綠色']}（選用）" },
    keys: "格子的基因型，例 'Aa'",
    build(n, D, s) {
      const S = D.S, p1 = String(s.p1 || 'Aa'), p2 = String(s.p2 || 'Aa'), genes = p1.match(/([A-Za-z])\1?|[A-Za-z]{2}/g) || ['Aa'];
      const pairs = g => { const o = []; for (let i = 0; i + 1 < g.length; i += 2) o.push([g[i], g[i + 1]]); return o; }, P1 = pairs(p1), P2 = pairs(p2);
      const gam = P => P.reduce((acc, pr) => { const out = []; acc.forEach(a => pr.forEach(x => out.push(a + x))); return out; }, ['']);
      const G1 = [...new Set(gam(P1))].length === gam(P1).length ? gam(P1) : gam(P1), G2 = gam(P2), c = Math.max(S * 2.8, S * 1.2 * P1.length * 1.2 + S), tr = s.traits || {};
      const norm = g => { let o = ''; for (let i = 0; i < g.length / 2; i++) { const a = g[i * 2], b = g[i * 2 + 1]; o += a <= b ? a + b : b + a; } return o.split('').map((ch, i, arr2) => ch).join(''); };
      const sortPair = (a, b) => (a === a.toUpperCase() && b !== b.toUpperCase() ? a + b : b === b.toUpperCase() && a !== a.toUpperCase() ? b + a : a <= b ? a + b : b + a);
      const cell = (a, b) => { let o = ''; for (let i = 0; i < a.length; i++) o += sortPair(a[i], b[i]); return o; };
      const pheno = g => { let o = []; for (let i = 0; i < g.length; i += 2) { const L = g[i].toUpperCase(), dom = g[i] === L || g[i + 1] === L, t = tr[L]; o.push(t ? (dom ? t[0] : t[1]) : (dom ? L + '_' : g[i].toLowerCase() + g[i].toLowerCase())); } return o.join('、'); };
      D.text(p1 + ' × ' + p2, (G2.length * c) / 2 + c / 2, -S * 1.6, { weight: 700, size: 1.1 });
      G2.forEach((g, j) => D.text(g, c + j * c + c / 2, c / 2, { weight: 700, c: 'blue' })); G1.forEach((g, i) => D.text(g, c / 2, c + i * c + c / 2, { weight: 700, c: 'red' }));
      D.stage(); const cnt = {}, ph = {};
      G1.forEach((a, i) => G2.forEach((b, j) => { const g = cell(a, b); cnt[g] = (cnt[g] || 0) + 1; const p = pheno(g); ph[p] = (ph[p] || 0) + 1; D.key(g); D.rect(c + j * c + 2, c + i * c + 2, c - 4, c - 4, 4, { c: 'green', f: 'green', fa: /[A-Z]/.test(g) ? 0.16 : 0.04, lw: 1.4 }); D.text(g, c + j * c + c / 2, c + i * c + c / 2, { size: g.length > 2 ? 0.8 : 1 }); D.key(null); }));
      void norm; D.stage(); const tot = G1.length * G2.length, gcd = (a, b) => (b ? gcd(b, a % b) : a), ratio = o => { const v = Object.values(o), g = v.reduce(gcd); return Object.keys(o).map((k, i) => k + ' ' + v[i] / g).join(' : '); };
      const y0 = c + G1.length * c + S * 0.9; D.text('基因型　' + ratio(cnt), c + G2.length * c / 2, y0, { size: 0.85, ay: 0, c: 'teal', maxW: S * 18 }); D.text('表現型　' + ratio(ph), c + G2.length * c / 2, y0 + S * 1.4 * (Object.keys(cnt).length > 6 ? 2 : 1), { size: 0.85, ay: 0, c: 'purple', maxW: S * 18 }); void tot;
    }
  });

  /* ---------- mitosis ---------- */
  const STG = { mitosis: ['間期', '前期', '中期', '後期', '末期'], meiosis: ['減一前期', '減一中期', '減一後期', '減二中期', '減二後期', '四個子細胞'] };
  D_('mitosis', {
    subject: 'bio', doc: '細胞分裂各時期（有絲分裂 5 期或減數分裂 6 格），染色體位置由程式畫；step 可一期一期出現',
    props: { kind: "'mitosis' 有絲分裂（預設）｜'meiosis' 減數分裂", n: '染色體對數（預設 2）' },
    keys: '時期名稱',
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'mitosis'), st = STG[kind] || STG.mitosis, r = S * 2.4, gx = S * 6.2, np = Math.max(1, Math.min(3, num(s.n, 2)));
      const chrom = (x, y, ang, col, dbl, len) => { len = len || S * 0.75; const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len; if (dbl) { const ox = -Math.sin(ang) * S * 0.14, oy = Math.cos(ang) * S * 0.14; D.line(x - dx + ox, y - dy + oy, x + dx + ox, y + dy + oy, { c: col, lw: 3.2 }); D.line(x - dx - ox, y - dy - oy, x + dx - ox, y + dy - oy, { c: col, lw: 3.2 }); D.dot(x, y, S * 0.12, 'ink'); } else D.line(x - dx, y - dy, x + dx, y + dy, { c: col, lw: 3.2 }); };
      const cols = ['red', 'blue', 'green'];
      st.forEach((name, i) => { const x = i * gx, y = 0; D.step(i + 1); D.key(name);
        const two = /末期|後期/.test(name) && kind === 'mitosis' || /減一後期|減二後期/.test(name), four = name === '四個子細胞';
        if (four) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], k) => { D.circle(x + a * r * 0.5, y + b * r * 0.5, r * 0.45, { c: 'teal', lw: 1.6 }); for (let p = 0; p < np; p++) chrom(x + a * r * 0.5 + (p - (np - 1) / 2) * S * 0.4, y + b * r * 0.5, Math.PI / 2, cols[p], false, S * 0.35); }); }
        else if (name === '末期') { D.ellipse(x, y, r * 1.1, r * 0.8, { c: 'teal', lw: 1.6 }); D.line(x, y - r * 0.8, x, y + r * 0.8, { c: 'teal', lw: 1.6, dash: [4, 3] }); [-1, 1].forEach(sd => { D.circle(x + sd * r * 0.55, y, r * 0.35, { c: 'purple', lw: 1.2, dash: [3, 3] }); for (let p = 0; p < np * 2; p++) chrom(x + sd * r * 0.55 + (p - np + 0.5) * S * 0.25, y, Math.PI / 2, cols[p % np], false, S * 0.35); }); }
        else { D.circle(x, y, r, { c: 'teal', lw: 1.8 });
          if (name === '間期') { D.circle(x, y, r * 0.5, { c: 'purple', f: 'purple', fa: 0.12, lw: 1.4 }); for (let k = 0; k < 6; k++) { const pts = []; for (let i2 = 0; i2 <= 6; i2++) pts.push([x - r * 0.3 + i2 * r * 0.1, y - r * 0.3 + k * r * 0.12 + Math.sin(i2 + k) * S * 0.12]); D.curve(pts, { c: cols[k % np], lw: 1.2 }); } }
          else if (/前期/.test(name)) { D.circle(x, y, r * 0.6, { c: 'purple', lw: 1.2, dash: [3, 4] }); for (let p = 0; p < np; p++) { chrom(x - S * 0.5 + p * S * 0.9, y - S * 0.4, 0.5 + p, cols[p], true); chrom(x - S * 0.3 + p * S * 0.9, y + S * 0.6, -0.6 + p, cols[p], true); } }
          else if (/中期/.test(name)) { D.line(x, y - r * 0.9, x, y + r * 0.9, { c: 'grey', lw: 1, dash: [3, 3] }); const pairsIn = /減一/.test(name); for (let p = 0; p < np; p++) { const yy = y + (p - (np - 1) / 2) * S * 1.0; if (pairsIn) { chrom(x - S * 0.35, yy, 0, cols[p], true, S * 0.4); chrom(x + S * 0.35, yy, 0, cols[p], true, S * 0.4); } else chrom(x, yy, Math.PI / 2, cols[p], true, S * 0.45); [-1, 1].forEach(sd => D.line(x + sd * r * 0.85, y, x + sd * S * 0.3, yy, { c: 'grey', lw: 0.8, op: 0.6 })); } }
          else if (two) { D.line(x - r * 0.85, y, x + r * 0.85, y, { c: 'grey', lw: 0.8, dash: [3, 3] }); for (let p = 0; p < np; p++) { const yy = y + (p - (np - 1) / 2) * S * 1.0; [-1, 1].forEach(sd => chrom(x + sd * r * 0.5, yy, Math.PI / 2, cols[p], /減一/.test(name), S * 0.4)); } }
        }
        D.text(name, x, r + S * 0.9, { weight: 700, size: 0.9, ay: 0 }); D.key(null);
        if (i < st.length - 1) D.arrow(x + r + S * 0.3, 0, x + gx - r - S * 0.3, 0, { c: 'grey', lw: 1.4, head: 8 }); });
    }
  });

  /* ---------- neuron ---------- */
  D_('neuron', {
    subject: 'bio', doc: '神經元構造（樹突、細胞本體、軸突、髓鞘、蘭氏結、軸突末梢），標籤自動排開。會動：{run:id} 動作電位沿軸突傳導',
    props: { labels: 'false＝不標名稱' },
    keys: "'樹突'、'細胞本體'、'軸突'、'髓鞘'、'軸突末梢'",
    build(n, D, s) {
      const S = D.S, L = [], add = (t, x, y, c, side) => L.push({ text: t, x, y, c, side });
      D.key('細胞本體'); D.circle(0, 0, S * 1.6, { c: 'purple', f: 'purple', fa: 0.18, lw: 2 }); D.circle(-S * 0.2, -S * 0.1, S * 0.6, { c: 'purple', f: 'purple', fa: 0.4, lw: 1 }); D.key(null);
      D.key('樹突'); for (let k = 0; k < 6; k++) { const a = Math.PI * (0.62 + k * 0.15), x1 = Math.cos(a) * S * 1.6, y1 = Math.sin(a) * S * 1.6, x2 = Math.cos(a) * S * 3.6, y2 = Math.sin(a) * S * 3.6; D.line(x1, y1, x2, y2, { c: 'purple', lw: 2 }); D.line(x2, y2, x2 + Math.cos(a + 0.5) * S, y2 + Math.sin(a + 0.5) * S, { c: 'purple', lw: 1.5 }); D.line(x2, y2, x2 + Math.cos(a - 0.5) * S, y2 + Math.sin(a - 0.5) * S, { c: 'purple', lw: 1.5 }); } D.key(null);
      const ax0 = S * 1.6, ax1 = S * 20; n.nr = { ax0, ax1 };
      D.key('軸突'); D.line(ax0, 0, ax1, 0, { c: 'purple', lw: 2.4 }); D.key(null);
      D.key('髓鞘'); for (let k = 0; k < 5; k++) { const x = ax0 + S * 1.2 + k * S * 3.4; D.rect(x, -S * 0.55, S * 2.8, S * 1.1, S * 0.5, { c: 'gold', f: 'gold', fa: 0.3, lw: 1.6 }); } D.key(null);
      D.key('軸突末梢'); for (let k = -2; k <= 2; k++) { const y2 = k * S * 0.9; D.line(ax1, 0, ax1 + S * 1.6, y2, { c: 'purple', lw: 1.6 }); D.dot(ax1 + S * 1.7, y2, S * 0.28, 'purple'); } D.key(null);
      add('樹突', Math.cos(Math.PI * 1.25) * S * 3.6, Math.sin(Math.PI * 1.25) * S * 3.6, 'purple', 'L'); add('細胞本體', -S * 0.5, S * 1.4, 'purple', 'L'); add('細胞核', -S * 0.2, -S * 0.1, 'purple', 'L');
      add('髓鞘', ax0 + S * 2.6, -S * 0.55, 'gold', 'R'); add('蘭氏結', ax0 + S * 4.3, 0, 'grey', 'R'); add('軸突', ax0 + S * 7.6, 0, 'purple', 'R'); add('軸突末梢', ax1 + S * 1.7, S * 1.8, 'purple', 'R');
      if (s.labels !== false) { D.stage(); const top = L.filter(q => q.side === 'R'); top.forEach((q, i) => { D.key(q.text); const ly = -S * 2.6 - (i % 2) * S * 1.2; D.line(q.x, q.y, q.x, ly + S * 0.5, { c: 'grey', lw: 1 }); D.text(q.text, q.x, ly, { size: 0.85, c: q.c }); D.key(null); }); leaderLabels(D, L.filter(q => q.side === 'L'), -S * 4.2, S * 1.6); }
    },
    live(n, pen, t) { if (!t) return; const N = n.nr, ctx = pen.ctx, S = n.R.S, x = N.ax0 + ((t * S * 6) % (N.ax1 - N.ax0)); const g = ctx.createRadialGradient(x, 0, 0, x, 0, S * 1.2); g.addColorStop(0, pen.col('yellow')); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, 0, S * 1.2, 0, 6.283); ctx.fill(); }
  });
})(Kinema);

/* Kinema — 高中數學元件包：數線、單位圓、三角形（給三個條件，其餘由程式解）、圓錐曲線、分數、機率樹、數列、排列組合 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('math', { name: '高中數學', keys: ['數學', '學測', '指考', '分科', '數線', '不等式', '區間', '絕對值', '三角函數', '單位圓', '弧度', '正弦', '餘弦', '正切', '三角形', '正弦定理', '餘弦定理', '海龍', '面積', '外接圓', '內切圓', '重心', '圓錐曲線', '拋物線', '橢圓', '雙曲線', '焦點', '準線', '漸近線', '分數', '通分', '約分', '機率', '條件機率', '樹狀圖', '排列', '組合', '數列', '等差', '等比', '級數', '指數', '對數', 'math', 'trigonometry', 'unit circle', 'triangle', 'law of sines', 'law of cosines', 'parabola', 'ellipse', 'hyperbola', 'conic', 'fraction', 'probability', 'sequence', 'permutation', 'combination', 'inequality', 'number line'],
    tip: '數線／不等式用 numberline，三角函數用 unitcircle，解三角形用 triangle（只給已知的三個邊角，其餘程式算），圓錐曲線用 conic，分數用 fraction，機率用 probtree，數列用 sequence，排列組合用 combo。函數圖形用 axes＋plot。' });

  /* ---------- numberline ---------- */
  function parseIv(t) { /* '(-2,3]'、'x>=1'、'x<4'、'[0,∞)' → {a,b,ca,cb} */
    t = String(t).replace(/\s/g, '').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/∞|inf/gi, 'I');
    let m = t.match(/^([([])(-?I|-?[\d.\/]+),(-?I|-?[\d.\/]+)([)\]])$/); if (m) { const v = x => x === 'I' ? Infinity : x === '-I' ? -Infinity : pk.val(x, 0); return { a: v(m[2]), b: v(m[3]), ca: m[1] === '[', cb: m[4] === ']' }; }
    m = t.match(/^(-?[\d.\/]+)(<=|<)x(<=|<)(-?[\d.\/]+)$/); if (m) return { a: pk.val(m[1], 0), b: pk.val(m[4], 0), ca: m[2] === '<=', cb: m[3] === '<=' };
    m = t.match(/^x(>=|>|<=|<)(-?[\d.\/]+)$/); if (m) { const v = pk.val(m[2], 0); return m[1][0] === '>' ? { a: v, b: Infinity, ca: m[1] === '>=' } : { a: -Infinity, b: v, cb: m[1] === '<=' }; }
    return null;
  }
  D_('numberline', {
    subject: 'math', doc: '數線：標點、畫區間或不等式的解（實心＝包含、空心＝不包含），範圍自動',
    props: { points: "要標的點 [-2, 0.5, '√2', {x:3, label:'A'}]", intervals: "區間或不等式 ['(-2,3]', 'x>=1', '-1<x<=4']，多個會分層畫", range: '[最小, 最大]（選用，預設自動）' },
    keys: "'iv0'、'iv1'（第幾個區間）、點的 label",
    build(n, D, s) {
      const S = D.S, P = arr(s.points).map(p => typeof p === 'object' && p ? { x: pk.val(p.x, 0), label: p.label != null ? String(p.label) : fmt(pk.val(p.x, 0), 2) } : { x: pk.val(p, 0), label: String(p) });
      const I = arr(s.intervals).map(parseIv).filter(Boolean), fin = [0].concat(P.map(p => p.x), ...I.map(i => [i.a, i.b].filter(isFinite)));
      let [a, b] = s.range ? s.range.map(v => pk.val(v, 0)) : [Math.min(...fin), Math.max(...fin)]; if (!s.range) { const sp = Math.max(2, b - a); a = Math.floor(a - sp * 0.2); b = Math.ceil(b + sp * 0.2); }
      const W = S * 18, X = v => (v - a) / (b - a) * W;
      D.arrow(-S * 0.5, 0, W + S * 0.8, 0, { c: 'ink', lw: 2, head: 9 });
      const tk = pk.ticks(a, b, 10); tk.forEach(v => { D.line(X(v), -S * 0.2, X(v), S * 0.2, { c: 'ink', lw: 1.2 }); D.text(fmt(v, 2), X(v), S * 0.45, { size: 0.68, ay: 0, c: 'grey' }); });
      D.stage();
      I.forEach((iv, k) => { const y = -S * (0.9 + k * 0.9), c = pk.col(k), xa = isFinite(iv.a) ? X(iv.a) : -S * 0.3, xb = isFinite(iv.b) ? X(iv.b) : W + S * 0.6; D.key('iv' + k);
        D.line(xa, y, xb, y, { c, lw: 4 }); if (!isFinite(iv.b)) D.arrow(xb - S * 0.4, y, xb + S * 0.2, y, { c, lw: 4, head: 10 }); if (!isFinite(iv.a)) D.arrow(xa + S * 0.4, y, xa - S * 0.2, y, { c, lw: 4, head: 10 });
        [[iv.a, iv.ca], [iv.b, iv.cb]].forEach(([v, cl]) => { if (!isFinite(v)) return; D.line(X(v), y, X(v), 0, { c, lw: 1, dash: [3, 3] }); D.circle(X(v), y, S * 0.24, { c, lw: 2.2, f: cl ? c : 'bg', fa: 1 }); });
        D.key(null); });
      D.stage(); P.forEach(p => { D.key(p.label); D.dot(X(p.x), 0, S * 0.18, 'red'); D.label(p.label, X(p.x), 0, { size: 0.8, c: 'red', dirs: [[0, -1], [1, -1], [-1, -1]], r: S * 0.35 + I.length * S * 0.9 }); D.key(null); });
    }
  });

  /* ---------- unitcircle ---------- */
  const SPECIAL = { 0: ['0', '1', '0'], 30: ['π/6', '√3/2', '1/2'], 45: ['π/4', '√2/2', '√2/2'], 60: ['π/3', '1/2', '√3/2'], 90: ['π/2', '0', '1'], 120: ['2π/3', '-1/2', '√3/2'], 135: ['3π/4', '-√2/2', '√2/2'], 150: ['5π/6', '-√3/2', '1/2'], 180: ['π', '-1', '0'], 210: ['7π/6', '-√3/2', '-1/2'], 225: ['5π/4', '-√2/2', '-√2/2'], 240: ['4π/3', '-1/2', '-√3/2'], 270: ['3π/2', '0', '-1'], 300: ['5π/3', '1/2', '-√3/2'], 315: ['7π/4', '√2/2', '-√2/2'], 330: ['11π/6', '√3/2', '-1/2'] };
  D_('unitcircle', {
    subject: 'math', doc: '單位圓：角度 θ 的終邊、cos θ（x 座標）與 sin θ（y 座標）投影、特別角的值由程式算；可標出所有特別角。會動：{run:id} 角度繞一圈，sin、cos 跟著變',
    props: { angle: '角度（度），例 60', tan: 'true＝也畫 tan θ', special: 'true＝標出所有特別角', radian: 'true＝角度用弧度表示' },
    keys: "'sin'、'cos'、'tan'、'angle'",
    build(n, D, s) {
      const S = D.S, R = S * 6, th = num(s.angle, 60), t = th * Math.PI / 180, cx = Math.cos(t), sy = Math.sin(t), sp = SPECIAL[((Math.round(th) % 360) + 360) % 360];
      const ex = s.special ? S * 0.35 : S; D.line(-R - ex, 0, R + ex, 0, { c: 'grey', lw: 1.2 }); D.line(0, R + ex, 0, -R - ex, { c: 'grey', lw: 1.2 }); D.circle(0, 0, R, { c: 'ink', lw: 2 });
      if (!s.special) { D.text('1', R + S * 0.2, S * 0.5, { size: 0.7, ax: 0, c: 'grey' }); D.text('-1', -R - S * 0.2, S * 0.5, { size: 0.7, ax: 1, c: 'grey' }); D.text('1', S * 0.3, -R - S * 0.2, { size: 0.7, ax: 0, ay: 1, c: 'grey' }); }
      n.uc = { R };
      if (s.special) Object.keys(SPECIAL).forEach(k => { const a = k * Math.PI / 180; D.dot(R * Math.cos(a), -R * Math.sin(a), S * 0.1, 'grey'); });
      D.stage();
      const px = R * cx, py = -R * sy; n.uc.static = true;
      D.key('angle'); D.line(0, 0, px, py, { c: 'ink', lw: 2.4 }); D.arc(0, 0, S * 1.0, 0, -t, { c: 'gold', lw: 2 }); D.key(null);
      D.stage();
      D.key('cos'); D.line(0, 0, px, 0, { c: 'blue', lw: 4 }); D.key(null); D.key('sin'); D.line(px, 0, px, py, { c: 'red', lw: 4 }); D.key(null);
      D.dot(px, py, S * 0.2, 'ink');
      if (s.tan && Math.abs(cx) > 0.05) { D.key('tan'); const ty = -R * Math.tan(t); if (Math.abs(ty) < R * 2.2) { D.line(R, 0, R, ty, { c: 'green', lw: 3 }); D.line(0, 0, R, ty, { c: 'green', lw: 1, dash: [4, 4] }); D.label('tan θ = ' + fmt(Math.tan(t), 3), R, ty / 2, { size: 0.78, c: 'green', dirs: [[1, 0]] }); } D.key(null); }
      D.stage();
      if (s.special) Object.keys(SPECIAL).forEach(k => { const a = k * Math.PI / 180, q = SPECIAL[k], str = s.radian ? q[0] : k + '°', [w, h] = D.measure(str, { size: 0.62 }); D.text(str, (R + S * 0.35 + w / 2 + 2) * Math.cos(a), -(R + S * 0.3 + h / 2 + 2) * Math.sin(a), { size: 0.62, c: 'grey', bg: true }); });
      { const str = 'θ=' + (s.radian && sp ? sp[0] : th + '°'), cands = []; [1.9, 2.5, 3.2].forEach(r => [-t / 2, -t / 2 + 0.25, -t / 2 - 0.25].forEach(a => cands.push([S * r * Math.cos(a), S * r * Math.sin(a)]))); D.key('angle'); D.label(str, 0, 0, { size: 0.8, c: 'gold', cands }); D.key(null); }
      const cv = sp ? sp[1] : fmt(cx, 3), sv = sp ? sp[2] : fmt(sy, 3);
      D.label('(' + cv + ', ' + sv + ')', px, py, { size: 0.82, c: 'ink', dirs: [[Math.sign(cx) || 1, -Math.sign(sy) || -1], [Math.sign(cx) || 1, 0]] });
      D.label('cos θ = ' + cv, px / 2, 0, { size: 0.8, c: 'blue', dirs: [[0, sy >= 0 ? 1 : -1]] }); D.label('sin θ = ' + sv, px, py / 2, { size: 0.8, c: 'red', dirs: [[cx >= 0 ? 1 : -1, 0], [cx >= 0 ? -1 : 1, 0]] });
    },
    live(n, pen, t) { if (!t) return; const R = n.uc.R, a = t * 0.9, x = R * Math.cos(a), y = -R * Math.sin(a), ctx = pen.ctx; ctx.lineWidth = 3; ctx.strokeStyle = pen.col('blue'); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, 0); ctx.stroke(); ctx.strokeStyle = pen.col('red'); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y); ctx.stroke(); ctx.strokeStyle = pen.col('ink'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = pen.col('yellow'); ctx.beginPath(); ctx.arc(x, y, R * 0.04, 0, 6.283); ctx.fill(); }
  });

  /* ---------- triangle ---------- */
  function solveTri(g) { /* g: {a,b,c,A,B,C}（角度用度）→ 補齊；回傳 null 表示條件不夠或不可能 */
    const d = Math.PI / 180, o = Object.assign({}, g), has = k => o[k] != null && isFinite(o[k]);
    for (let it = 0; it < 6; it++) {
      const angs = ['A', 'B', 'C'].filter(has); if (angs.length === 2) { const m = ['A', 'B', 'C'].find(k => !has(k)); o[m] = 180 - o[angs[0]] - o[angs[1]]; }
      const sides = ['a', 'b', 'c'].filter(has);
      if (sides.length === 3 && ['A', 'B', 'C'].some(k => !has(k))) { const { a, b, c } = o; o.A = Math.acos((b * b + c * c - a * a) / (2 * b * c)) / d; o.B = Math.acos((a * a + c * c - b * b) / (2 * a * c)) / d; o.C = 180 - o.A - o.B; }
      ['a', 'b', 'c'].forEach(x => { const X = x.toUpperCase(), others = ['a', 'b', 'c'].filter(y => y !== x); if (!has(x) && has(X) && others.every(has)) { const [p, q] = others; o[x] = Math.sqrt(o[p] * o[p] + o[q] * o[q] - 2 * o[p] * o[q] * Math.cos(o[X] * d)); } });
      const pair = ['a', 'b', 'c'].find(x => has(x) && has(x.toUpperCase())); if (pair) { const k = o[pair] / Math.sin(o[pair.toUpperCase()] * d); ['a', 'b', 'c'].forEach(x => { const X = x.toUpperCase(); if (!has(x) && has(X)) o[x] = k * Math.sin(o[X] * d); if (has(x) && !has(X)) { const v = Math.asin(Math.min(1, o[x] / k)) / d; o[X] = v; } }); }
    }
    if (!['a', 'b', 'c', 'A', 'B', 'C'].every(has) || o.A <= 0 || o.B <= 0 || o.C <= 0) return null; return o;
  }
  K.pk.solveTri = solveTri;
  D_('triangle', {
    subject: 'math', doc: '三角形：只給已知的三個條件（邊 a,b,c、角 A,B,C 度），其餘邊角、面積、外接圓半徑由程式用正弦／餘弦定理算出並標好。可加高、中線、外接圓、內切圓、重心',
    props: { a: '邊 a（對角 A）', b: '邊 b', c: '邊 c', A: '角 A（度）', B: '角 B', C: '角 C', show: "要畫的 ['height','median','circumcircle','incircle','centroid']", given: "標成已知的 ['a','B','c']（其他標成算出來的；預設照給的）", info: 'false＝不列算出來的數值' },
    keys: "'a'、'b'、'c'、'A'、'B'、'C'、'height'、'circumcircle'、'incircle'",
    build(n, D, s) {
      const S = D.S, g = {}; ['a', 'b', 'c', 'A', 'B', 'C'].forEach(k => { if (s[k] != null) { const v = pk.val(s[k], null); if (v != null && v > 0) g[k] = v; } });   /* 0 或負數＝未知（模型常把要算的角寫成 0） */
      if (Object.keys(g).length < 3) { g.a = g.a || 5; g.b = g.b || 6; g.c = g.c || 7; }
      const o = solveTri(g); if (!o) { D.text('這三個條件組不成三角形', 0, 0, { size: 1, c: 'red' }); return; }
      const k = S * 12 / Math.max(o.a, o.b, o.c), d = Math.PI / 180;
      const Bp = [0, 0], Cp = [o.a * k, 0], Ap = [o.c * k * Math.cos(o.B * d), -o.c * k * Math.sin(o.B * d)];
      const given = arr(s.given).length ? arr(s.given) : Object.keys(g), show = arr(s.show);
      D.poly([Ap, Bp, Cp], true, { c: 'ink', lw: 2.4, f: 'blue', fa: 0.06 });
      const cen = [(Ap[0] + Bp[0] + Cp[0]) / 3, (Ap[1] + Bp[1] + Cp[1]) / 3];
      [['A', Ap], ['B', Bp], ['C', Cp]].forEach(([nm, p]) => { const dx = p[0] - cen[0], dy = p[1] - cen[1], L = Math.hypot(dx, dy); D.text(nm, p[0] + dx / L * S * 0.9, p[1] + dy / L * S * 0.9, { size: 0.95, weight: 700 }); });
      D.stage();
      const angL = [], V = { A: [Ap, Bp, Cp], B: [Bp, Cp, Ap], C: [Cp, Ap, Bp] };
      ['A', 'B', 'C'].forEach(nm => { const [p, q, r] = V[nm], a1 = Math.atan2(q[1] - p[1], q[0] - p[0]), a2 = Math.atan2(r[1] - p[1], r[0] - p[0]); let s0 = a1, s1 = a2; let dd = s1 - s0; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI; const gv = given.includes(nm); D.key(nm); D.arc(p[0], p[1], S * 1.1, s0, s0 + dd, { c: gv ? 'gold' : 'teal', lw: 2 }); const mid = s0 + dd / 2; angL.push([nm, fmt(o[nm], 1) + '°', p[0] + Math.cos(mid) * S * 1.15, p[1] + Math.sin(mid) * S * 1.15, mid, gv]); D.key(null); });
      D.stage();
      const area = 0.5 * o.a * o.c * Math.sin(o.B * d), Rc = o.a / (2 * Math.sin(o.A * d)), r = 2 * area / (o.a + o.b + o.c);
      if (show.includes('height')) { D.key('height'); D.line(Ap[0], Ap[1], Ap[0], 0, { c: 'purple', lw: 1.6, dash: [5, 4] }); if (Ap[0] < 0 || Ap[0] > Cp[0]) D.line(Math.min(0, Ap[0]), 0, Math.max(Cp[0], Ap[0]), 0, { c: 'grey', lw: 1, dash: [3, 3] }); D.rect(Ap[0] - (Ap[0] > Cp[0] / 2 ? S * 0.45 : 0), -S * 0.45, S * 0.45, S * 0.45, 0, { c: 'purple', lw: 1 }); D.label('h = ' + fmt(-Ap[1] / k, 2), Ap[0], Ap[1] / 2, { size: 0.75, c: 'purple', dirs: [[1, 0], [-1, 0]] }); D.key(null); }
      if (show.includes('median')) { D.key('median'); D.line(Ap[0], Ap[1], Cp[0] / 2, 0, { c: 'green', lw: 1.5, dash: [6, 4] }); D.line(Bp[0], Bp[1], (Ap[0] + Cp[0]) / 2, (Ap[1] + Cp[1]) / 2, { c: 'green', lw: 1.5, dash: [6, 4] }); D.line(Cp[0], Cp[1], Ap[0] / 2, Ap[1] / 2, { c: 'green', lw: 1.5, dash: [6, 4] }); D.key(null); }
      if (show.includes('centroid') || show.includes('median')) { D.dot(cen[0], cen[1], S * 0.16, 'green'); D.label('G', cen[0], cen[1], { size: 0.75, c: 'green' }); }
      if (show.includes('circumcircle')) { D.key('circumcircle'); const ax = Ap[0], ay = Ap[1], ux = Cp[0] / 2, uy = (ax * ax + ay * ay - 2 * ux * ax) / (2 * ay); D.circle(ux, uy, Rc * k, { c: 'red', lw: 1.5, dash: [6, 4] }); D.dot(ux, uy, S * 0.14, 'red'); D.key(null); }
      if (show.includes('incircle')) { D.key('incircle'); const P = o.a + o.b + o.c, ix = (o.a * Ap[0] + o.b * Bp[0] + o.c * Cp[0]) / P, iy = (o.a * Ap[1] + o.b * Bp[1] + o.c * Cp[1]) / P; D.circle(ix, iy, r * k, { c: 'blue', lw: 1.5 }); D.dot(ix, iy, S * 0.14, 'blue'); D.key(null); }
      D.stage();
      [['a', Bp, Cp], ['b', Cp, Ap], ['c', Ap, Bp]].forEach(([nm, p, q]) => { const gv = given.includes(nm), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = mx - cen[0], dy = my - cen[1], L = Math.hypot(dx, dy) || 1, str = nm + ' = ' + fmt(o[nm], 2), [w, h] = D.measure(str, { size: 0.8 }); D.key(nm); const off = S * 0.5 + Math.abs(dx / L) * w / 2 + Math.abs(dy / L) * h / 2; D.label(str, mx, my, { size: 0.8, c: gv ? 'gold' : 'teal', weight: gv ? 700 : 400, cands: [0, 0.15, -0.15, 0.3, -0.3].map(t => [mx + (q[0] - p[0]) * t + dx / L * off, my + (q[1] - p[1]) * t + dy / L * off]).concat([[mx + dx / L * (off + S), my + dy / L * (off + S)]]) }); D.key(null); });
      D.stage(); angL.forEach(([nm, str, x, y, mid, gv]) => { const P = V[nm][0], cands = []; [1.9, 2.4, 3.0, 3.6, 4.3].forEach(r => [0, 0.18, -0.18].forEach(da => cands.push([P[0] + Math.cos(mid + da) * S * r, P[1] + Math.sin(mid + da) * S * r]))); D.key(nm); D.label(str, x, y, { size: 0.72, c: gv ? 'gold' : 'teal', weight: gv ? 700 : 400, cands }); D.key(null); });
      if (s.info !== false) { D.stage(); const lines = ['面積 = ½·a·c·sin B = ' + fmt(area, 2), '外接圓半徑 R = a / (2 sin A) = ' + fmt(Rc, 2)]; if (show.includes('incircle')) lines.push('內切圓半徑 r = ' + fmt(r, 2)); lines.forEach((t, i) => D.foot(t, { x: Cp[0] / 2, size: 0.75, c: 'grey', gap: i ? 0.2 : 0.7 })); }
    }
  });

  /* ---------- conic ---------- */
  D_('conic', {
    subject: 'math', doc: '圓錐曲線：拋物線、橢圓、雙曲線、圓，焦點、準線、漸近線、頂點與方程式由程式算出並標好。會動：{run:id} 一點沿曲線走，顯示到焦點（與準線）距離的關係',
    props: { kind: "'parabola'｜'ellipse'｜'hyperbola'｜'circle'", eq: "直接給方程式最準：'y^2=8x'、'x^2=-12y'、'x^2/25+y^2/9=1'、'x^2/16-y^2/9=1'", a: '橢圓／雙曲線的 a（拋物線用 p：y²=4px）', b: 'b', p: '拋物線焦距 p（y²=8x 的 p 是 2）', r: '圓的半徑', vertical: 'true＝開口向上（拋物線）或焦點在 y 軸' },
    keys: "'curve'、'focus'、'directrix'、'asymptote'",
    build(n, D, s) {
      let S = D.S, kind = String(s.kind || (/y\^2\s*=|x\^2\s*=|[²]\s*=/.test(String(s.eq || '')) ? 'parabola' : /-/.test(String(s.eq || '')) ? 'hyperbola' : 'ellipse')), vt = !!s.vertical; let a = num(s.a, kind === 'hyperbola' ? 2 : 4), b = num(s.b, kind === 'hyperbola' ? 1.5 : 2.5); let p = num(s.p, 1.5); const r = num(s.r, 3);
      /* eq：直接給方程式（'y^2=8x'、'x^2=-12y'、'x^2/25+y^2/9=1'、'x^2/16-y^2/9=1'），係數由程式換算，模型不用自己算 p、a、b */
      const EQ = String(s.eq || s.equation || '').replace(/\s|²/g, m => m === '²' ? '^2' : '').toLowerCase();
      if (EQ) { let m;
        if ((m = EQ.match(/^y\^2=([+-]?[\d.]*)x$/))) { const c = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : +m[1]; p = c / 4; }
        else if ((m = EQ.match(/^x\^2=([+-]?[\d.]*)y$/))) { const c = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : +m[1]; p = c / 4; vt = true; }
        else if ((m = EQ.match(/^x\^2\/([\d.]+)([+-])y\^2\/([\d.]+)=1$/))) { a = Math.sqrt(+m[1]); b = Math.sqrt(+m[3]); if (m[2] === '+' && b > a) { const t = a; a = b; b = t; vt = true; } }
      }
      const flip = kind === 'parabola' && p < 0; if (flip) p = -p;   /* 開口向左／向下 */
      if (kind === 'ellipse' && b > a && !vt) { const t = a; a = b; b = t; }
      const ext = kind === 'parabola' ? p * 4 : kind === 'circle' ? r * 1.4 : kind === 'hyperbola' ? Math.max(a, b) * 2.6 : Math.max(a, b) * 1.35;
      const k = S * 7 / ext, T = (x, y) => { if (flip) x = -x; return vt ? [y * k, -x * k] : [x * k, -y * k]; }, E = S * 7.6;
      D.line(-E, 0, E, 0, { c: 'grey', lw: 1 }); D.line(0, E * (kind === 'parabola' ? 0.95 : 0.8), 0, -E * (kind === 'parabola' ? 0.95 : 0.8), { c: 'grey', lw: 1 });
      D.text(vt ? 'x' : 'x', E + S * 0.2, 0, { size: 0.7, ax: 0, c: 'grey' }); D.text('y', 0, -E * (kind === 'parabola' ? 0.95 : 0.8) - S * 0.2, { size: 0.7, ay: 1, c: 'grey' });
      D.stage(); const pts = [], F = []; let eq = '', dir = null, asy = null;
      D.key('curve');
      if (kind === 'parabola') { for (let i = -40; i <= 40; i++) { const y = i / 40 * Math.sqrt(4 * p * ext); pts.push(T(y * y / (4 * p), y)); } D.curve(pts, { c: 'blue', lw: 3 }); F.push([p, 0]); dir = p; eq = vt ? 'x² = ' + fmt((flip ? -4 : 4) * p) + 'y' : 'y² = ' + fmt((flip ? -4 : 4) * p) + 'x'; n.cn = { kind, p, T }; }
      else if (kind === 'circle') { D.circle(0, 0, r * k, { c: 'blue', lw: 3 }); eq = 'x² + y² = ' + fmt(r * r); F.push([0, 0]); }
      else if (kind === 'ellipse') { for (let i = 0; i <= 72; i++) { const t = i / 72 * 6.2832; pts.push(T(a * Math.cos(t), b * Math.sin(t))); } D.curve(pts, { c: 'blue', lw: 3 }); const c = Math.sqrt(Math.max(0, a * a - b * b)); F.push([c, 0], [-c, 0]); eq = vt ? 'x²/' + fmt(b * b) + ' + y²/' + fmt(a * a) + ' = 1' : 'x²/' + fmt(a * a) + ' + y²/' + fmt(b * b) + ' = 1'; n.cn = { kind, a, b, T, c }; }
      else { [1, -1].forEach(sg => { const P = []; for (let i = -30; i <= 30; i++) { const t = i / 30 * Math.acosh(ext / a); P.push(T(sg * a * Math.cosh(t), b * Math.sinh(t))); } D.curve(P, { c: 'blue', lw: 3 }); }); const c = Math.sqrt(a * a + b * b); F.push([c, 0], [-c, 0]); asy = b / a; eq = vt ? 'y²/' + fmt(a * a) + ' − x²/' + fmt(b * b) + ' = 1' : 'x²/' + fmt(a * a) + ' − y²/' + fmt(b * b) + ' = 1'; n.cn = { kind, a, b, T, c }; }
      D.key(null); D.stage();
      if (asy) { D.key('asymptote'); [1, -1].forEach(sg => { const p1 = T(-ext, -sg * asy * ext), p2 = T(ext, sg * asy * ext); D.line(p1[0], p1[1], p2[0], p2[1], { c: 'grey', lw: 1.2, dash: [6, 5] }); }); D.key(null); }
      if (dir != null) { D.key('directrix'); const p1 = T(-dir, -ext * 0.9), p2 = T(-dir, ext * 0.9); D.line(p1[0], p1[1], p2[0], p2[1], { c: 'red', lw: 1.6, dash: [6, 5] }); D.label('準線 ' + (vt ? 'y' : 'x') + ' = ' + fmt(flip ? dir : -dir), p2[0], p2[1], { size: 0.72, c: 'red' }); D.key(null); }
      D.key('focus'); F.forEach(f => { const q = T(f[0], f[1]); D.dot(q[0], q[1], S * 0.18, 'red'); }); D.key(null);
      D.stage(); if (kind !== 'circle') F.forEach((f, i) => { const q = T(f[0], f[1]); D.label((kind === 'parabola' ? 'F' : 'F' + (i + 1)) + '(' + fmt(vt ? f[1] : (flip ? -f[0] : f[0])) + ', ' + fmt(vt ? (flip ? -f[0] : f[0]) : f[1]) + ')', q[0], q[1], { size: 0.72, c: 'red' }); });
      if (kind === 'ellipse' || kind === 'hyperbola') { const q = T(a, 0); D.dot(q[0], q[1], S * 0.12, 'ink'); D.label('頂點 (' + (vt ? '0, ' + fmt(a) : fmt(a) + ', 0') + ')', q[0], q[1], { size: 0.68, c: 'grey' }); }
      D.foot(eq, { size: 1, weight: 700, c: 'blue', gap: 0.6 });
      if (kind === 'ellipse') D.foot('到兩焦點距離和 = 2a = ' + fmt(2 * a), { size: 0.75, c: 'grey', gap: 0.3 });
      if (kind === 'hyperbola') D.foot('到兩焦點距離差 = 2a = ' + fmt(2 * a) + '，漸近線 y = ±' + fmt(vt ? a / b : b / a, 3) + 'x', { size: 0.75, c: 'grey', gap: 0.3 });
      if (kind === 'parabola') D.foot('到焦點距離 = 到準線距離', { size: 0.75, c: 'grey', gap: 0.3 });
    },
    live(n, pen, t) {
      const c = n.cn; if (!c || !t) return; const ctx = pen.ctx; let P, foc = [];
      if (c.kind === 'parabola') { const y = Math.sin(t * 0.8) * Math.sqrt(4 * c.p * c.p * 9); P = c.T(y * y / (4 * c.p), y); foc = [c.T(c.p, 0), c.T(-c.p, y)]; }
      else if (c.kind === 'ellipse') { const a = t * 0.8; P = c.T(c.a * Math.cos(a), c.b * Math.sin(a)); foc = [c.T(c.c, 0), c.T(-c.c, 0)]; }
      else if (c.kind === 'hyperbola') { const u = Math.sin(t * 0.8) * 1.4; P = c.T(c.a * Math.cosh(u), c.b * Math.sinh(u)); foc = [c.T(c.c, 0), c.T(-c.c, 0)]; }
      if (!P) return; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ['gold', 'green'].forEach((col, i) => { if (!foc[i]) return; ctx.strokeStyle = pen.col(col); ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.lineTo(foc[i][0], foc[i][1]); ctx.stroke(); }); ctx.setLineDash([]); ctx.fillStyle = pen.col('yellow'); ctx.beginPath(); ctx.arc(P[0], P[1], 6, 0, 6.283); ctx.fill();
    }
  });

  /* ---------- fraction ---------- */
  D_('fraction', {
    subject: 'math', doc: '分數圖：圓餅或長條，一次可放幾個分數比較大小或相加（通分後的格子由程式切好）',
    props: { values: "分數 ['3/4', '2/3']", kind: "'pie' 圓餅（預設）｜'bar' 長條", op: "'add' 相加｜'compare' 比大小（選用，會寫出通分過程）" },
    keys: '第幾個分數：f0、f1',
    build(n, D, s) {
      const S = D.S, V = arr(s.values || ['3/4']).slice(0, 4).map(v => { const m = String(v).match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/); return m ? [+m[1], Math.max(1, +m[2])] : [1, 2]; });
      const gcd = (a, b) => b ? gcd(b, a % b) : a, lcm = V.reduce((l, [, d]) => l * d / gcd(l, d), 1), op = s.op, bar = s.kind === 'bar';
      const cell = bar ? S * 14 : S * 2.6, gap = bar ? S * 2.6 : S * 6.8;
      V.forEach(([nu, de], i) => { D.key('f' + i); const c = pk.col(i), whole = Math.max(1, Math.ceil(nu / de));
        for (let w = 0; w < whole; w++) {
          if (bar) { const y = i * gap + w * S * 1.4, sub = op ? lcm : de, mul = sub / de; for (let k = 0; k < sub; k++) { const on = w * de + Math.floor(k / mul) < nu; D.rect(k * cell / sub, y, cell / sub, S * 1.2, 0, { c, lw: 1.2, f: on ? c : null, fa: 0.45 }); } }
          else { const cx = i * gap + w * cell * 2.3, sub = op ? lcm : de, mul = sub / de; for (let k = 0; k < sub; k++) { const a0 = -Math.PI / 2 + k / sub * 6.2832, a1 = a0 + 6.2832 / sub, on = w * de + Math.floor(k / mul) < nu, pts = [[cx, 0]]; for (let j = 0; j <= 8; j++) { const a = a0 + (a1 - a0) * j / 8; pts.push([cx + cell * Math.cos(a), cell * Math.sin(a)]); } D.poly(pts, true, { c, lw: 1.2, f: on ? c : null, fa: 0.45 }); } }
        }
        const lab = nu + '/' + de + (op ? ' = ' + (nu * lcm / de) + '/' + lcm : '');
        if (bar) D.text(lab, -S * 0.6, i * gap + S * 0.6, { size: 0.95, ax: 1, weight: 700, c }); else D.text(lab, i * gap + (whole - 1) * cell * 1.15, cell + S * 0.8, { size: 0.95, ay: 0, weight: 700, c });
        D.key(null); });
      if (op) { D.stage(); const tot = V.reduce((a, [nu, de]) => a + nu * lcm / de, 0), g = gcd(tot, lcm), bb = D.bounds(); let t;
        if (op === 'add') t = V.map(([nu, de]) => (nu * lcm / de) + '/' + lcm).join(' + ') + ' = ' + tot + '/' + lcm + (g > 1 ? ' = ' + tot / g + '/' + lcm / g : '');
        else { const vs = V.map(([nu, de]) => nu / de); const ord = vs.map((v, i) => i).sort((x, y) => vs[y] - vs[x]); t = '通分到 ' + lcm + '：' + ord.map(i => V[i][0] + '/' + V[i][1]).join(' > '); }
        D.text(t, (bb[0] + bb[2]) / 2, bb[3] + S * 0.9, { size: 0.95, ay: 0, c: 'ink' }); }
    }
  });

  /* ---------- probtree ---------- */
  D_('probtree', {
    subject: 'math', doc: '機率樹狀圖：每一層給事件與機率（可依前一層不同），每條路徑的乘積機率由程式算好列在最右邊',
    props: { levels: "每層的分支：[{'晴':0.6,'雨':0.4}, {'準時':0.9,'遲到':0.1}]；條件不同時第二層寫成 {'晴':{'準時':0.9,'遲到':0.1},'雨':{'準時':0.6,'遲到':0.4}}", target: "要加總的路徑結尾名稱，例 '遲到'（會算總機率）" },
    keys: '路徑名稱，例 "晴→遲到"',
    build(n, D, s) {
      const S = D.S, L = arr(s.levels).slice(0, 3); if (!L.length) L.push({ 正面: 0.5, 反面: 0.5 });
      const paths = []; const walk = (lv, pre, pr) => { if (lv >= L.length) { paths.push({ pre, pr }); return; } let br = L[lv]; if (pre.length && br[pre[pre.length - 1]] && typeof br[pre[pre.length - 1]] === 'object') br = br[pre[pre.length - 1]]; Object.keys(br).forEach(k => { if (typeof br[k] === 'object') return; walk(lv + 1, pre.concat(k), pr * pk.val(br[k], 0)); }); };
      walk(0, [], 1);
      const dx = S * 6.2, dy = S * 1.6, NL = paths.length; const Y = {}; paths.forEach((p, i) => { Y[p.pre.join('→')] = (i - (NL - 1) / 2) * dy; });
      const yOf = pre => { if (!pre.length) return 0; const keys = paths.filter(p => p.pre.slice(0, pre.length).join('→') === pre.join('→')).map(p => Y[p.pre.join('→')]); return keys.reduce((a, b) => a + b, 0) / keys.length; };
      const seen = {}, PL = []; D.dot(0, 0, S * 0.18, 'ink');
      paths.forEach(p => { for (let l = 0; l < p.pre.length; l++) { const pre = p.pre.slice(0, l + 1), key = pre.join('→'); if (seen[key]) continue; seen[key] = 1; const x0 = l * dx, y0 = yOf(pre.slice(0, l)), x1 = (l + 1) * dx - S * 1.6, y1 = yOf(pre); D.step(0); D.stage(); D.key(key);
        let br = L[l]; if (l && br[pre[l - 1]] && typeof br[pre[l - 1]] === 'object') br = br[pre[l - 1]]; const pv = br[pre[l]];
        D.line(x0, y0, x1, y1, { c: 'grey', lw: 1.6 }); D.text(pre[l], x1 + S * 0.2, y1, { size: 0.85, ax: 0, weight: 700, c: pk.col(l) }); PL.push([String(pv), x0, y0, x1, y1, key]); D.key(null);
        if (l < p.pre.length - 1) { } } });
      D.stage(); PL.forEach(([str, x0, y0, x1, y1, key]) => { D.key(key); const c = K.sideCands(D, str, x0, y0, x1, y1, { size: 0.72 }); D.label(str, (x0 + x1) / 2, (y0 + y1) / 2, { size: 0.72, c: 'grey', cands: y1 < y0 ? c.filter((_, i) => i % 2 === 0).concat(c) : c.filter((_, i) => i % 2 === 1).concat(c) }); D.key(null); });
      const xr = D.bounds()[2] + S * 0.7; let tot = 0; const tg = s.target != null ? String(s.target) : null;
      paths.forEach(p => { const y = Y[p.pre.join('→')], on = tg && p.pre.includes(tg); if (on) tot += p.pr; D.key(p.pre.join('→')); D.text('P = ' + fmt(p.pr, 4), xr, y, { size: 0.78, ax: 0, c: on ? 'red' : 'ink', weight: on ? 700 : 400 }); D.key(null); });
      if (tg) { const bb = D.bounds(); D.text('P(' + tg + ') = ' + paths.filter(p => p.pre.includes(tg)).map(p => fmt(p.pr, 4)).join(' + ') + ' = ' + fmt(tot, 4), (bb[0] + bb[2]) / 2, bb[3] + S * 0.8, { size: 0.9, ay: 0, c: 'red', weight: 700 }); }
    }
  });

  /* ---------- sequence ---------- */
  D_('sequence', {
    subject: 'math', doc: '數列長條圖：等差或等比（或直接給數字），每一項的值、公差／公比、前 n 項和由程式算好',
    props: { kind: "'arith' 等差｜'geo' 等比｜'list' 直接給", a1: '首項', d: '公差', r: '公比', n: '項數（≤12）', list: '直接給的數列 [1,1,2,3,5,8]', sum: 'true＝寫出前 n 項和' },
    keys: "'a1'…'an'、'sum'",
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'arith'), N = Math.min(12, Math.max(2, num(s.n, 6))), a1 = num(s.a1, kind === 'geo' ? 1 : 2), d = num(s.d, 3), r = num(s.r, 2);
      const v = kind === 'list' ? arr(s.list).slice(0, 12).map(x => num(x, 0)) : Array.from({ length: N }, (_, i) => kind === 'geo' ? a1 * Math.pow(r, i) : a1 + d * i);
      const mx = Math.max(...v.map(Math.abs), 1e-9), H = S * 9, w = Math.min(S * 1.8, S * 18 / v.length), gap = w * 0.35;
      D.line(-gap, 0, v.length * (w + gap), 0, { c: 'ink', lw: 1.6 });
      v.forEach((x, i) => { const h = x / mx * H, X = i * (w + gap); D.step(0); D.key('a' + (i + 1)); D.rect(X, Math.min(0, -h), w, Math.abs(h), 3, { c: pk.col(0), f: pk.col(0), fa: 0.35, lw: 1.4 }); D.text(fmt(x, 3), X + w / 2, (h >= 0 ? -h : -h) - (h >= 0 ? S * 0.25 : -S * 0.25), { size: Math.min(0.72, w / S * 0.42), ay: h >= 0 ? 1 : 0, c: 'ink' }); D.text('a' + (i + 1), X + w / 2, (h >= 0 ? S * 0.3 : -S * 0.3), { size: 0.62, ay: h >= 0 ? 0 : 1, c: 'grey' }); D.key(null); });
      if (kind !== 'list' && v.length > 1) { D.stage(); const i = 1, X0 = (w + gap) * 0 + w / 2, X1 = (w + gap) * 1 + w / 2, y0 = -v[0] / mx * H, y1 = -v[1] / mx * H; const lab = kind === 'geo' ? '×' + fmt(r, 3) : (d >= 0 ? '+' : '') + fmt(d, 3); D.curve([[X0, Math.min(y0, y1) - S * 1.6], [(X0 + X1) / 2, Math.min(y0, y1) - S * 2.4], [X1, Math.min(y0, y1) - S * 1.6]], { c: 'red', lw: 1.6 }); D.text(lab, (X0 + X1) / 2, Math.min(y0, y1) - S * 2.6, { size: 0.8, ay: 1, c: 'red', weight: 700 }); void i; }
      if (s.sum !== false) { D.stage(); D.key('sum'); const Sn = v.reduce((a, b) => a + b, 0), bb = D.bounds(); const f = kind === 'arith' ? 'Sₙ = n(a₁ + aₙ)/2 = ' + v.length + '×(' + fmt(v[0], 3) + ' + ' + fmt(v[v.length - 1], 3) + ')/2 = ' + fmt(Sn, 4) : kind === 'geo' ? 'Sₙ = a₁(rⁿ − 1)/(r − 1) = ' + fmt(Sn, 4) : '總和 = ' + fmt(Sn, 4); D.text(f, (bb[0] + bb[2]) / 2, bb[3] + S * 0.7, { size: 0.85, ay: 0, c: 'teal' }); D.text(kind === 'arith' ? 'aₙ = a₁ + (n − 1)d' : kind === 'geo' ? 'aₙ = a₁·rⁿ⁻¹' : '', (bb[0] + bb[2]) / 2, bb[3] + S * 1.9, { size: 0.75, ay: 0, c: 'grey' }); D.key(null); }
    }
  });

  /* ---------- combo ---------- */
  D_('combo', {
    subject: 'math', doc: '排列組合：n 個東西選 r 個，畫出格子／球，算出 P(n,r)、C(n,r) 與公式；small 時列出全部情況',
    props: { n: '總數（≤10）', r: '選幾個', order: 'true＝排列（有順序），false＝組合', items: "東西的名字 ['甲','乙','丙','丁']（選用）", list: 'true＝列出所有情況（≤20 種時）' },
    keys: "'slots'、'formula'、'list'",
    build(n, D, s) {
      const S = D.S, N = Math.min(10, Math.max(1, num(s.n, 4))), R = Math.min(N, Math.max(0, num(s.r, 2))), ord = !!s.order, it = arr(s.items).length ? arr(s.items).map(String).slice(0, N) : 'ABCDEFGHIJ'.slice(0, N).split('');
      const f = x => { let p = 1; for (let i = 2; i <= x; i++) p *= i; return p; }, P = f(N) / f(N - R), C = P / f(R);
      it.forEach((t, i) => { D.circle(i * S * 1.8, 0, S * 0.7, { c: pk.col(i), f: pk.col(i), fa: 0.25, lw: 1.6 }); D.text(t, i * S * 1.8, 0, { size: 0.8, weight: 700, solo: true }); });
      D.stage(); D.key('slots'); const sx = (N - 1) * S * 0.9 - (R - 1) * S * 1.3; for (let k = 0; k < R; k++) { D.rect(sx + k * S * 2.6 - S * 0.9, S * 2, S * 1.8, S * 1.8, 4, { c: 'ink', lw: 1.6 }); D.text(String(N - k), sx + k * S * 2.6, S * 2.9, { size: 0.9, weight: 700, c: 'blue' }); if (k < R - 1) D.text('×', sx + k * S * 2.6 + S * 1.3, S * 2.9, { size: 0.9, c: 'grey' }); } D.key(null);
      D.stage(); D.key('formula'); const cx = (N - 1) * S * 0.9;
      D.foot(ord ? 'P(' + N + ',' + R + ') = ' + N + '!/(' + (N - R) + ')! = ' + P : 'C(' + N + ',' + R + ') = ' + N + '!/(' + R + '!·' + (N - R) + '!) = ' + C, { x: cx, size: 1, weight: 700, c: 'teal', gap: 0.8 });
      if (!ord) D.foot('先排列 ' + P + ' 種，每組被重複算了 ' + R + '! = ' + f(R) + ' 次', { x: cx, size: 0.75, c: 'grey', gap: 0.3 }); D.key(null);
      const tot = ord ? P : C; if (s.list && tot <= 20 && R > 0) { D.stage(); D.key('list'); const out = []; const rec = (pre, rest) => { if (pre.length === R) { out.push(pre); return; } rest.forEach((x, i) => rec(pre.concat(x), ord ? rest.filter((_, j) => j !== i) : rest.slice(i + 1))); }; rec([], it); const cols = Math.min(6, out.length), y0 = D.bounds()[3] + S * 0.7; out.forEach((o, i) => D.text(o.join(''), cx + (i % cols - (cols - 1) / 2) * S * 2.6, y0 + Math.floor(i / cols) * S * 1.1, { size: 0.8, ay: 0, c: 'ink' })); D.key(null); }
    }
  });
})(Kinema);

/* Kinema — 統計與圖表元件包：長條圖、圓餅圖、折線圖、直方圖、常態分配、散布圖＋迴歸、盒狀圖、骰子分配（統計量全部由程式算） */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('stats', { name: '統計與圖表', neg: ['資料結構'], keys: ['統計', '圖表', '長條圖', '圓餅圖', '折線圖', '直方圖', '次數分配', '平均', '平均數', '中位數', '眾數', '四分位', '標準差', '變異數', '常態分配', '鐘形', 'z 分數', '信賴區間', '散布圖', '迴歸', '相關係數', '盒狀圖', '盒鬚圖', '骰子', '期望值', '百分比', '比例', '資料', '數據', '趨勢', '調查', 'statistics', 'chart', 'bar chart', 'pie chart', 'histogram', 'mean', 'median', 'standard deviation', 'normal distribution', 'regression', 'correlation', 'scatter', 'boxplot', 'data'],
    tip: '資料比較用 barchart、占比用 piechart、隨時間變化用 linechart；統計量（平均、中位數、標準差、迴歸線、機率）都由程式算，只要給原始數字。' });

  const mean = v => v.reduce((a, b) => a + b, 0) / v.length, sd = v => { const m = mean(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length); };
  const quant = (v, q) => { const s = v.slice().sort((a, b) => a - b), p = (s.length - 1) * q, i = Math.floor(p); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i); };
  Object.assign(pk, { mean, sd, quant });
  /* 資料：{名稱: 值} 或 [['名稱', 值]] 或 [值] */
  const pairs = d => Array.isArray(d) ? d.map((x, i) => Array.isArray(x) ? [String(x[0]), num(x[1], 0)] : (x && typeof x === 'object') ? [String(x.label || x.name || i + 1), num(x.value, 0)] : [String(i + 1), num(x, 0)]) : Object.keys(d || {}).map(k => [k, num(d[k], 0)]);

  /* ---------- barchart ---------- */
  D_('barchart', {
    subject: 'stats', doc: '長條圖：一組或多組資料（分組並排），數值標在柱子上，座標刻度自動',
    props: { data: "{蘋果:30, 香蕉:18} 或 [['一月',12],['二月',18]]", series: "多組時：{'2023':{北:3,南:5}, '2024':{北:4,南:6}}（取代 data）", unit: "單位（選用）'人'", horizontal: 'true＝橫的' },
    keys: '類別名稱',
    build(n, D, s) {
      const S = D.S; let ser; if (s.series) ser = Object.keys(s.series).slice(0, 4).map(k => [k, pairs(s.series[k])]); else ser = [['', pairs(s.data || { A: 3, B: 5, C: 2 })]];
      const cats = ser[0][1].map(p => p[0]).slice(0, 12), vals = ser.flatMap(x => x[1].map(p => p[1])), [lo, hi] = pk.range(vals.concat([0]), 0.12, true);
      const hz = !!s.horizontal, gw = S * Math.min(3, 18 / cats.length), bw = gw * 0.72 / ser.length, W = cats.length * gw;
      if (!hz) { const A = pk.axes(D, { x: [0, cats.length], y: [lo, hi], w: W, h: S * 9, nx: 0, yl: s.unit || '' });
        cats.forEach((c, i) => { D.text(c, (i + 0.5) * gw, S * 0.35, { size: Math.min(0.75, gw / S * 0.36), ay: 0, maxW: gw * 1.05 }); });
        D.stage(); ser.forEach(([nm, ps], j) => ps.slice(0, 12).forEach(([c, v], i) => { const x = i * gw + gw * 0.14 + j * bw, y = A.Y(v); D.key(c); D.rect(x, Math.min(y, A.Y(0)), bw * 0.92, Math.abs(A.Y(0) - y), 3, { c: pk.col(j), f: pk.col(j), fa: 0.45, lw: 1.4 }); D.text(fmt(v, 2), x + bw * 0.46, Math.min(y, A.Y(0)) - S * 0.15, { size: Math.min(0.66, bw / S * 0.5), ay: 1, c: 'ink' }); D.key(null); }));
      } else { const H = cats.length * gw; const A = { X: v => (v - lo) / (hi - lo) * S * 14 };
        D.line(0, 0, 0, H, { c: 'ink', lw: 1.6 }); cats.forEach((c, i) => D.text(c, -S * 0.3, (i + 0.5) * gw, { size: Math.min(0.75, gw / S * 0.4), ax: 1 }));
        D.stage(); ser.forEach(([nm, ps], j) => ps.slice(0, 12).forEach(([c, v], i) => { const y = i * gw + gw * 0.14 + j * bw; D.key(c); D.rect(0, y, A.X(v) - A.X(0), bw * 0.92, 3, { c: pk.col(j), f: pk.col(j), fa: 0.45, lw: 1.4 }); D.text(fmt(v, 2) + (s.unit ? ' ' + s.unit : ''), A.X(v) + S * 0.2, y + bw * 0.46, { size: Math.min(0.66, bw / S * 0.55), ax: 0 }); D.key(null); })); }
      if (ser.length > 1) { D.stage(); const bb = D.bounds(); let x = bb[0]; ser.forEach(([nm], j) => { D.rect(x, bb[3] + S * 0.5, S * 0.7, S * 0.7, 2, { c: pk.col(j), f: pk.col(j), fa: 0.45, lw: 1 }); const b = D.text(nm, x + S * 0.9, bb[3] + S * 0.85, { size: 0.75, ax: 0 }); x = b[2] + S * 0.8; }); }
    }
  });

  /* ---------- piechart ---------- */
  D_('piechart', {
    subject: 'stats', doc: '圓餅圖：各部分的百分比由程式算好，標籤用引線排在兩側不重疊；donut:true 變甜甜圈',
    props: { data: "{住宿:40, 飲食:25, 交通:15, 其他:20}", donut: 'true＝中空', center: '中間的字（donut 時）' },
    keys: '類別名稱',
    build(n, D, s) {
      const S = D.S, P = pairs(s.data || { A: 1, B: 2, C: 3 }).slice(0, 10), tot = P.reduce((a, p) => a + Math.max(0, p[1]), 0) || 1, R = S * 5, r0 = s.donut ? R * 0.55 : 0; let a = -Math.PI / 2; const L = [];
      P.forEach(([nm, v], i) => { const da = Math.max(0, v) / tot * 6.2832, c = pk.col(i), pts = []; for (let k = 0; k <= 24; k++) { const t = a + da * k / 24; pts.push([R * Math.cos(t), R * Math.sin(t)]); } for (let k = 24; k >= 0; k--) { const t = a + da * k / 24; pts.push([r0 * Math.cos(t), r0 * Math.sin(t)]); }
        D.key(nm); D.poly(pts, true, { c: 'bg', lw: 2, f: c, fa: 0.6 }); D.key(null); const m = a + da / 2, pct = fmt(v / tot * 100, 1) + '%';
        if (da > 0.45) D.text(pct, (R + r0) / 2 * Math.cos(m) * (r0 ? 1 : 1.25), (R + r0) / 2 * Math.sin(m) * (r0 ? 1 : 1.25), { size: 0.72, weight: 700, solo: true });
        L.push({ text: nm + (da > 0.45 ? '' : ' ' + pct), x: R * Math.cos(m), y: R * Math.sin(m), c, side: Math.cos(m) < 0 ? 'L' : 'R', key: nm }); a += da; });
      if (s.donut && s.center) D.text(String(s.center), 0, 0, { size: 1, weight: 700, maxW: r0 * 1.7 });
      D.stage(); pk.leaderLabels(D, L, -R - S * 0.4, R + S * 0.4, { size: 0.82 });
    }
  });

  /* ---------- linechart ---------- */
  D_('linechart', {
    subject: 'stats', doc: '折線圖：一條或多條隨時間變化的資料，最高點、最低點自動標出，線尾標名稱',
    props: { x: "橫軸標籤 ['2019','2020','2021']", series: "{'台北':[1,3,2], '高雄':[2,2,4]}（或 data:[1,3,2] 只有一條）", unit: '單位', marks: 'true＝標最高最低' },
    keys: '線的名稱',
    build(n, D, s) {
      const S = D.S, ser = s.series ? Object.keys(s.series).slice(0, 5).map(k => [k, arr(s.series[k]).map(v => num(v, 0))]) : [['', arr(s.data || [3, 5, 4, 7, 6]).map(v => num(v, 0))]];
      const N = Math.max(...ser.map(x => x[1].length)), xs = arr(s.x).length ? arr(s.x).map(String) : Array.from({ length: N }, (_, i) => String(i + 1)), vals = ser.flatMap(x => x[1]);
      const [lo, hi] = pk.range(vals, 0.15), every = Math.ceil(N / 10);
      const A = pk.axes(D, { x: [0, Math.max(1, N - 1)], y: [lo, hi], w: S * 16, h: S * 9, xt: xs.map((t, i) => [i, i % every ? '' : t]), yl: s.unit || '', grid: true });
      D.stage(); const ends = [];
      ser.forEach(([nm, v], j) => { const c = pk.col(j); D.key(nm || 'line'); D.poly(v.map((y, i) => [A.X(i), A.Y(y)]), false, { c, lw: 2.6 }); v.forEach((y, i) => D.dot(A.X(i), A.Y(y), S * 0.13, c)); D.key(null); if (nm) ends.push({ text: nm, x: A.X(v.length - 1), y: A.Y(v[v.length - 1]), c, side: 'R' }); });
      D.stage(); if (s.marks !== false && ser.length === 1) { const v = ser[0][1], iM = v.indexOf(Math.max(...v)), im = v.indexOf(Math.min(...v)); D.label('最高 ' + fmt(v[iM], 2), A.X(iM), A.Y(v[iM]), { size: 0.72, c: 'red', dirs: [[0, -1], [1, -1], [-1, -1]] }); D.label('最低 ' + fmt(v[im], 2), A.X(im), A.Y(v[im]), { size: 0.72, c: 'blue', dirs: [[0, 1], [1, 1], [-1, 1]] }); }
      if (ends.length) pk.leaderLabels(D, ends, -1e4, A.w + S * 0.2, { size: 0.8 });
    }
  });

  /* ---------- histogram ---------- */
  D_('histogram', {
    subject: 'stats', doc: '直方圖：給原始資料（程式自動分組）或分好的次數；平均數、中位數、標準差由程式算並畫出位置',
    props: { data: '原始資料 [62,75,81,…]', bins: '組數（選用）或組界 [50,60,70,80,90,100]', counts: '已分好的次數 [2,5,9,4]（搭配 bins 組界）', stats: 'false＝不標平均與中位數', unit: "單位 '分'" },
    keys: "'mean'、'median'",
    build(n, D, s) {
      const S = D.S, data = arr(s.data).map(v => num(v, NaN)).filter(isFinite); let edges, counts;
      if (arr(s.counts).length && Array.isArray(s.bins)) { edges = s.bins.map(v => num(v, 0)); counts = arr(s.counts).map(v => num(v, 0)); }
      else { const v = data.length ? data : [1, 2, 2, 3, 3, 3, 4, 4, 5]; const k = Array.isArray(s.bins) ? null : Math.max(3, Math.min(12, num(s.bins, Math.ceil(Math.log2(v.length) + 1)))); if (Array.isArray(s.bins)) edges = s.bins.map(x => num(x, 0)); else { const t = pk.ticks(Math.min(...v), Math.max(...v), k); const st = t[1] - t[0]; edges = [t[0] > Math.min(...v) ? t[0] - st : t[0]]; while (edges[edges.length - 1] <= Math.max(...v)) edges.push(+(edges[edges.length - 1] + st).toFixed(10)); }
        counts = edges.slice(0, -1).map((e, i) => v.filter(x => x >= e && (i === edges.length - 2 ? x <= edges[i + 1] : x < edges[i + 1])).length); }
      const A = pk.axes(D, { x: [edges[0], edges[edges.length - 1]], y: [0, Math.max(...counts) * 1.15 || 1], w: S * 16, h: S * 8.5, xt: edges.map(e => [e, fmt(e, 2)]), yl: '次數', xl: s.unit || '' });
      D.stage(); counts.forEach((c, i) => { D.rect(A.X(edges[i]), A.Y(c), A.X(edges[i + 1]) - A.X(edges[i]), A.Y(0) - A.Y(c), 0, { c: 'blue', f: 'blue', fa: 0.35, lw: 1.4 }); if (c) D.text(String(c), (A.X(edges[i]) + A.X(edges[i + 1])) / 2, A.Y(c) - S * 0.15, { size: 0.68, ay: 1, bg: true }); });
      if (s.stats !== false && data.length) { D.stage(); const m = mean(data), md = quant(data, 0.5), sg = sd(data);
        D.key('mean'); D.line(A.X(m), 0, A.X(m), -A.h - S * 0.3, { c: 'red', lw: 2, dash: [6, 4] }); D.key(null); D.key('median'); D.line(A.X(md), 0, A.X(md), -A.h - S * 0.3, { c: 'green', lw: 2, dash: [2, 4] }); D.key(null);
        D.foot('平均 ' + fmt(m, 2) + '（紅）　中位數 ' + fmt(md, 2) + '（綠）　標準差 ' + fmt(sg, 2) + '　n = ' + data.length, { size: 0.78, c: 'ink', gap: 0.7 }); }
    }
  });

  /* ---------- normal ---------- */
  D_('normal', {
    subject: 'stats', doc: '常態分配：平均 μ、標準差 σ，塗出某個範圍並由程式算出機率（面積）；可標 68-95-99.7 規則',
    props: { mean: 'μ（預設 0）', sd: 'σ（預設 1）', from: '塗色範圍起點（可省略＝負無限）', to: '終點（可省略＝正無限）', rule: 'true＝標 68-95-99.7', compare: "再畫一條 {mean, sd}（選用）" },
    keys: "'area'、'curve'",
    build(n, D, s) {
      const S = D.S, mu = num(s.mean, 0), sg = Math.max(1e-6, num(s.sd, 1)), f = x => Math.exp(-0.5 * ((x - mu) / sg) ** 2) / (sg * Math.sqrt(2 * Math.PI));
      const cmpPk = s.compare ? 1 / (Math.max(1e-6, num(s.compare.sd, sg)) * Math.sqrt(2 * Math.PI)) : 0; const A = pk.axes(D, { x: [mu - 4 * sg, mu + 4 * sg], y: [0, Math.max(f(mu), cmpPk) * 1.18], w: S * 17, h: S * 8, noY: true, xt: [-3, -2, -1, 0, 1, 2, 3].map(k => [mu + k * sg, k ? (Math.abs(mu) < 1e-9 && sg === 1 ? String(k) : fmt(mu + k * sg, 2)) : (Math.abs(mu) < 1e-9 && sg === 1 ? '0' : 'μ=' + fmt(mu, 2))]) });
      if (s.compare) { const m2 = num(s.compare.mean, mu), s2 = Math.max(1e-6, num(s.compare.sd, sg)); pk.plot(D, A, x => Math.exp(-0.5 * ((x - m2) / s2) ** 2) / (s2 * Math.sqrt(2 * Math.PI)), { c: 'gold', lw: 2, dash: [6, 4] }); }
      D.stage(); const hasR = s.from != null || s.to != null;
      if (hasR) { const a = s.from == null ? mu - 4 * sg : num(s.from, mu), b = s.to == null ? mu + 4 * sg : num(s.to, mu), P = pk.Phi((b - mu) / sg) - pk.Phi((a - mu) / sg); D.key('area'); pk.area(D, A, f, a, b, { f: 'blue', fa: 0.35 }); D.key(null);
        D.stage(); [a, b].forEach(v => { if (v > mu - 3.9 * sg && v < mu + 3.9 * sg) D.line(A.X(v), 0, A.X(v), A.Y(f(v)), { c: 'blue', lw: 1.6 }); });
        { const xm = (Math.max(a, mu - 3 * sg) + Math.min(b, mu + 3 * sg)) / 2, hgt = A.Y(0) - A.Y(f(xm)), str = 'P = ' + fmt(P * 100, 2) + '%'; if (hgt > S * 3) D.text(str, A.X(xm), A.Y(f(xm) * 0.4), { size: 0.85, weight: 700, c: 'ink', bg: true }); else D.label(str, A.X(xm), A.Y(f(xm)), { size: 0.85, weight: 700, c: 'ink', dirs: [[0, -1], [1, -1], [-1, -1]], r: S * 0.8 }); }
        const za = s.from == null ? '−∞' : fmt((a - mu) / sg, 2), zb = s.to == null ? '∞' : fmt((b - mu) / sg, 2); D.foot('z 從 ' + za + ' 到 ' + zb + '，面積 = ' + fmt(P, 4), { size: 0.78, c: 'grey', gap: 0.9 }); }
      D.key('curve'); pk.plot(D, A, f, { c: 'blue', lw: 3 }); D.key(null);
      if (s.rule) { D.stage(); [[1, '68%'], [2, '95%'], [3, '99.7%']].forEach(([k, t], i) => { const y = -A.h - S * (0.4 + i * 1.0); D.line(A.X(mu - k * sg), y, A.X(mu + k * sg), y, { c: pk.col(i + 2), lw: 1.6 }); [mu - k * sg, mu + k * sg].forEach(x => D.line(A.X(x), y - S * 0.2, A.X(x), y + S * 0.2, { c: pk.col(i + 2), lw: 1.6 })); D.text(t, A.X(mu), y - S * 0.1, { size: 0.7, ay: 1, c: pk.col(i + 2), bg: true }); }); }
    }
  });

  /* ---------- scatter ---------- */
  D_('scatter', {
    subject: 'stats', doc: '散布圖：點、最小平方迴歸線、相關係數 r 與方程式由程式算出；residuals:true 畫殘差',
    props: { points: '[[1,2],[2,3.1],[3,4.5],…]', fit: "'linear' 迴歸線（預設）｜false", xl: '橫軸名稱', yl: '縱軸名稱', residuals: 'true＝畫殘差' },
    keys: "'fit'、'points'",
    build(n, D, s) {
      const S = D.S, P = arr(s.points).map(p => [num(p[0], 0), num(p[1], 0)]).slice(0, 80); if (P.length < 2) P.push([1, 1], [2, 2], [3, 2.5], [4, 4]);
      const xs = P.map(p => p[0]), ys = P.map(p => p[1]), mx = mean(xs), my = mean(ys), sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), sxy = P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), syy = ys.reduce((a, y) => a + (y - my) ** 2, 0), b = sxy / (sxx || 1), a0 = my - b * mx, r = sxy / Math.sqrt((sxx * syy) || 1);
      const A = pk.axes(D, { x: pk.range(xs, 0.1), y: pk.range(ys, 0.15), w: S * 15, h: S * 9.5, xl: s.xl || 'x', yl: s.yl || 'y', grid: true });
      D.stage(); D.key('points'); P.forEach(p => D.dot(A.X(p[0]), A.Y(p[1]), S * 0.17, 'blue')); D.key(null);
      if (s.fit !== false) { D.stage(); if (s.residuals) P.forEach(p => D.line(A.X(p[0]), A.Y(p[1]), A.X(p[0]), A.Y(a0 + b * p[0]), { c: 'red', lw: 1.2, dash: [3, 3] })); D.key('fit'); pk.plot(D, A, x => a0 + b * x, { c: 'red', lw: 2.4 }, null, null, 2); D.key(null);
        D.foot('ŷ = ' + fmt(a0, 3) + (b >= 0 ? ' + ' : ' − ') + fmt(Math.abs(b), 3) + 'x　　r = ' + fmt(r, 3) + '（' + (Math.abs(r) > 0.7 ? '強' : Math.abs(r) > 0.3 ? '中度' : '弱') + (r >= 0 ? '正' : '負') + '相關）', { size: 0.85, c: 'red', gap: 0.9 }); }
    }
  });

  /* ---------- boxplot ---------- */
  D_('boxplot', {
    subject: 'stats', doc: '盒狀圖：最小、Q1、中位數、Q3、最大與離群值由程式從原始資料算出；可放多組比較',
    props: { data: '[12,15,18,…] 或 {甲班:[…], 乙班:[…]}', unit: '單位' },
    keys: '組名',
    build(n, D, s) {
      const S = D.S, G = Array.isArray(s.data) ? [['', s.data]] : Object.keys(s.data || { A: [1, 2, 3, 4, 5, 6, 9] }).slice(0, 5).map(k => [k, s.data[k]]);
      const groups = G.map(([k, v]) => [k, arr(v).map(x => num(x, NaN)).filter(isFinite)]), all = groups.flatMap(g => g[1]); if (!all.length) return;
      const A = pk.axes(D, { x: pk.range(all, 0.08), y: [0, groups.length], w: S * 16, h: groups.length * S * 2.6, noY: true, xl: s.unit || '' });
      groups.forEach(([k, v], i) => { const y = A.Y(i + 0.5), q1 = quant(v, 0.25), q2 = quant(v, 0.5), q3 = quant(v, 0.75), iqr = q3 - q1, lo = Math.min(...v.filter(x => x >= q1 - 1.5 * iqr)), hi = Math.max(...v.filter(x => x <= q3 + 1.5 * iqr)), c = pk.col(i), h = S * 0.8;
        D.stage(); D.key(k || 'box'); D.line(A.X(lo), y, A.X(q1), y, { c, lw: 1.6 }); D.line(A.X(q3), y, A.X(hi), y, { c, lw: 1.6 }); [lo, hi].forEach(x => D.line(A.X(x), y - h * 0.5, A.X(x), y + h * 0.5, { c, lw: 1.6 })); D.rect(A.X(q1), y - h, A.X(q3) - A.X(q1), h * 2, 2, { c, f: c, fa: 0.25, lw: 2 }); D.line(A.X(q2), y - h, A.X(q2), y + h, { c, lw: 3 });
        v.filter(x => x < lo || x > hi).forEach(x => D.circle(A.X(x), y, S * 0.16, { c: 'red', lw: 1.6 })); D.key(null);
        if (k) D.text(k, -S * 0.3, y, { size: 0.82, ax: 1, weight: 700, c });
        if (groups.length === 1) { [[lo, '最小'], [q1, 'Q1'], [q2, '中位數'], [q3, 'Q3'], [hi, '最大']].forEach(([x, t], j) => D.text(t + ' ' + fmt(x, 2), A.X(x), y - h - S * (0.3 + (j % 2) * 0.9), { size: 0.66, ay: 1, c: 'grey' })); }
        else D.text('中位數 ' + fmt(q2, 2), A.X(hi) + S * 0.4, y, { size: 0.66, ax: 0, c: 'grey' }); });
    }
  });

  /* ---------- dice ---------- */
  D_('dice', {
    subject: 'stats', doc: '骰子點數和的機率分配：n 顆骰子，每種點數和的機率與期望值由程式算（大數法則、中央極限的直觀）',
    props: { n: '骰子數（1–5，預設 2）', faces: '面數（預設 6）', hl: '要強調的點數和（例 7）' },
    keys: '點數和（例 "7"）',
    build(n, D, s) {
      const S = D.S, N = Math.max(1, Math.min(5, num(s.n, 2))), F = Math.max(2, Math.min(20, num(s.faces, 6))); let dist = [1]; for (let k = 0; k < N; k++) { const nd = Array(dist.length + F - 1).fill(0); dist.forEach((p, i) => { for (let f = 0; f < F; f++) nd[i + f] += p / F; }); dist = nd; }
      const sums = dist.map((p, i) => i + N), mx = Math.max(...dist), A = pk.axes(D, { x: [N - 0.5, N * F + 0.5], y: [0, mx * 1.2], w: S * 17, h: S * 8, xt: sums.filter((_, i) => i % Math.ceil(sums.length / 14) === 0).map(v => [v, String(v)]), yt: pk.ticks(0, mx * 1.2, 4).map(v => [v, fmt(v * 100, 1) + '%']), xl: '點數和' });
      D.stage(); const bw = A.X(1) - A.X(0); dist.forEach((p, i) => { const on = s.hl != null && +s.hl === sums[i]; D.key(String(sums[i])); D.rect(A.X(sums[i]) - bw * 0.42, A.Y(p), bw * 0.84, A.Y(0) - A.Y(p), 2, { c: on ? 'red' : 'teal', f: on ? 'red' : 'teal', fa: 0.4, lw: 1.2 }); D.key(null); });
      D.stage(); const E = N * (F + 1) / 2; D.line(A.X(E), 0, A.X(E), -A.h - S * 0.2, { c: 'red', lw: 1.6, dash: [6, 4] });
      D.foot(N + ' 顆 ' + F + ' 面骰，期望值 E = ' + fmt(E, 2) + (s.hl != null && sums.includes(+s.hl) ? '，P(和 = ' + s.hl + ') = ' + Math.round(dist[+s.hl - N] * Math.pow(F, N)) + '/' + Math.pow(F, N) + ' = ' + fmt(dist[+s.hl - N] * 100, 2) + '%' : ''), { size: 0.82, c: 'ink', gap: 0.9 });
    }
  });
})(Kinema);

/* Kinema — 流體力學與航空元件包：管流（白努利／連續方程式）、浮力、托里切利、靜水壓、流速剖面（雷諾數）、翼型流線（儒科夫斯基）、飛機四力 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('fluids', { name: '流體力學', keys: ['流體', '流體力學', '白努利', '伯努利', '連續方程式', '文氏管', '管流', '流量', '流速', '壓力', '靜水壓', '水壓', '浮力', '阿基米德', '密度', '托里切利', '黏滯', '雷諾數', '層流', '紊流', '亂流', '邊界層', 'fluid', 'bernoulli', 'venturi', 'buoyancy', 'archimedes', 'reynolds', 'laminar', 'turbulent', 'viscosity', 'hydrostatic', 'torricelli'],
    tip: '管子粗細變化與白努利用 pipeflow（給各段直徑，流速、壓力由程式算），浮沉用 buoyancy（給密度），小孔流出用 tank，水深壓力用 pressure，層流紊流用 flowprofile。' });
  K.defPack('aero', { name: '航空與空氣動力', keys: ['飛機', '航空', '空氣動力', '升力', '阻力', '推力', '翼型', '機翼', '攻角', '失速', '環量', '庫塔', '儒科夫斯基', '俯仰', '滾轉', '偏航', 'airfoil', 'wing', 'lift', 'drag', 'thrust', 'angle of attack', 'stall', 'aircraft', 'airplane', 'aerodynamics', 'pitch', 'roll', 'yaw'],
    tip: '機翼與升力用 airfoil（給攻角，流線、上下流速由程式算，會動），飛機受力與三軸用 aircraft。' });

  /* ---------- pipeflow ---------- */
  D_('pipeflow', {
    subject: 'fluids', doc: '管流：每段管徑不同，連續方程式算流速（A₁v₁ = A₂v₂）、白努利算壓力，壓力計水柱高度與箭頭長度都由程式算。會動：{run:id} 流體粒子在細的地方跑得快',
    props: { d: '各段直徑 [2, 1, 2]（相對值，2–5 段）', v1: '第一段流速 m/s（預設 1）', rho: '密度 kg/m³（預設 1000）', gauges: 'false＝不畫壓力計水柱', labels: 'true（預設）寫出 v、P 數值' },
    keys: "'pipe'、'v1'、'v2'…、'p1'…",
    build(n, D, s) {
      const S = D.S, d = arr(s.d || [2, 1, 2]).map(x => Math.max(0.2, num(x, 1))).slice(0, 5), v1 = num(s.v1, 1), rho = num(s.rho, 1000), m = d.length;
      const v = d.map(x => v1 * (d[0] / x) ** 2), P = v.map(x => 0.5 * rho * (v[0] * v[0] - x * x)), segW = S * 5, tr = S * 1.6, k = S * 1.4, W = m * segW + (m - 1) * tr;
      const xs = []; let x = 0; const top = [], bot = []; d.forEach((di, i) => { const x0 = x, x1 = x + segW; xs.push([x0, x1]); top.push([x0, -di * k / 2], [x1, -di * k / 2]); bot.push([x0, di * k / 2], [x1, di * k / 2]); x = x1 + tr; });
      D.key('pipe'); D.poly(top, false, { c: 'ink', lw: 2.6 }); D.poly(bot, false, { c: 'ink', lw: 2.6 }); D.poly(top.concat(bot.slice().reverse()), true, { c: null, f: 'blue', fa: 0.12 }); D.key(null);
      n.pf = { xs, d, v, k, W, tr, segW };
      D.stage(); const Pmin = Math.min(...P), Pmax = Math.max(...P), span = (Pmax - Pmin) || 1, hmax = S * 5;
      d.forEach((di, i) => { const cx = (xs[i][0] + xs[i][1]) / 2, L = Math.min(segW * 0.8, S * 1.2 + v[i] / Math.max(...v) * S * 2.8); D.key('v' + (i + 1)); D.arrow(cx - L / 2, 0, cx + L / 2, 0, { c: 'red', lw: 2.4, head: 9 }); D.key(null);
        if (s.gauges !== false) { const h = S * 1.2 + (P[i] - Pmin) / span * hmax, y0 = -di * k / 2, gx = cx - S * 1.3; D.key('p' + (i + 1)); D.rect(gx - S * 0.3, y0 - h - S * 0.6, S * 0.6, h + S * 0.6, 0, { c: 'grey', lw: 1.4 }); D.rect(gx - S * 0.3, y0 - h, S * 0.6, h, 0, { c: null, f: 'blue', fa: 0.45 }); D.key(null); } });
      if (s.labels !== false) { D.stage(); d.forEach((di, i) => { const cx = (xs[i][0] + xs[i][1]) / 2; D.text('v' + (i + 1) + ' = ' + fmt(v[i], 2) + ' m/s', cx, di * k / 2 + S * 0.5, { size: 0.72, ay: 0, c: 'red' }); D.text('ΔP = ' + (i ? fmt(P[i] / 1000, 2) + ' kPa' : '0（基準）'), cx, di * k / 2 + S * 1.5, { size: 0.68, ay: 0, c: 'blue' }); }); }
      D.stage(); D.foot('A₁v₁ = A₂v₂　　P + ½ρv² = 定值（細處流速快、壓力小）', { size: 0.8, c: 'ink', gap: 0.8 });
    },
    live(n, pen, t) { const F = n.pf; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; ctx.fillStyle = pen.col('blue'); for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) { let u = ((t * 0.12 + q / 6 + r * 0.037) % 1) * F.d.length, i = Math.min(F.d.length - 1, Math.floor(u)), f = u - i; /* 每段時間依流速縮放 */ const x = F.xs[i][0] + f * F.segW, y = (r - 2) / 2.4 * F.d[i] * F.k / 2; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(x, y, S * 0.13, 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1; }
  });

  /* ---------- buoyancy ---------- */
  D_('buoyancy', {
    subject: 'fluids', doc: '浮力：物體與液體密度決定浮、懸、沉，浸入比例、重力與浮力箭頭由程式算（阿基米德原理）',
    props: { objects: "[{name:'木塊', rho:600}, {name:'冰', rho:917}, {name:'鐵', rho:7870}]（最多 4 個）", fluid: "液體密度（預設 1000 水）", fluidName: "'水'" },
    keys: '物體名稱',
    build(n, D, s) {
      const S = D.S, rf = num(s.fluid, 1000), O = arr(s.objects || [{ name: '木塊', rho: 600 }, { name: '鐵塊', rho: 7870 }]).slice(0, 4), W = O.length * S * 6 + S * 2, H = S * 10, wl = -H * 0.65;
      D.rect(0, -H, W, H, 0, { c: 'ink', lw: 2.4 }); D.rect(0, wl, W, -wl, 0, { c: null, f: 'blue', fa: 0.18 }); D.line(0, wl, W, wl, { c: 'blue', lw: 1.6 });
      D.text((s.fluidName || '液體') + ' ρ = ' + rf, 0, -H - S * 0.3, { size: 0.72, ax: 0, ay: 1, c: 'blue' });
      O.forEach((o, i) => { const r = num(o.rho, 500), a = S * 2.4, cx = S * 1 + i * S * 6 + S * 3, f = Math.min(1, r / rf); let y0; const st = r < rf * 0.999 ? '浮' : r > rf * 1.001 ? '沉' : '懸浮';
        if (st === '浮') y0 = wl - a * (1 - f); else y0 = wl * 0.45 - a / 2;
        D.stage(); D.key(o.name || '物體'); D.rect(cx - a / 2, y0, a, a, 3, { c: pk.col(i + 2), f: pk.col(i + 2), fa: 0.5, lw: 2 }); D.key(null);
        D.stage(); const Lb0 = S * 1.5, Lw = Lb0 * Math.min(r / rf, 1.8), Lb = st === '浮' ? Lw : Lb0;
        D.arrow(cx + S * 0.4, y0 + a / 2, cx + S * 0.4, y0 + a / 2 + Lw, { c: 'red', lw: 2.4, head: 9 }); D.arrow(cx - S * 0.4, y0 + a / 2, cx - S * 0.4, y0 + a / 2 - Lb, { c: 'green', lw: 2.4, head: 9 });
        D.text((o.name || '物體') + '（ρ = ' + r + '）', cx, S * 0.45, { size: 0.72, ay: 0, c: 'ink', weight: 700 }); D.text(st === '浮' ? '浮，浸入 ' + fmt(f * 100, 1) + '%' : st === '沉' ? "Weight > buoyancy, sinks" : '懸浮', cx, S * 1.45, { size: 0.68, ay: 0, c: st === '沉' ? 'red' : 'green' }); });
      D.stage(); D.foot('綠＝浮力 B = ρ液·g·V排　紅＝重力 W = ρ物·g·V', { size: 0.75, c: 'grey', gap: 0.5 });
    }
  });

  /* ---------- tank ---------- */
  D_('tank', {
    subject: 'fluids', doc: '托里切利定律：水箱側邊小孔流出，流速 v = √(2gh) 與水柱落地距離由程式算；可放多個孔比較射程',
    props: { H: '水深 m（預設 4）', holes: '小孔離地高度 [1, 2, 3]（m）', g: '重力加速度（預設 9.8）' },
    keys: "'water'、'h1'…",
    build(n, D, s) {
      const S = D.S, Hh = num(s.H, 4), g = num(s.g, 9.8), holes = arr(s.holes || [1, 2, 3]).map(x => num(x, 1)).filter(x => x > 0 && x < Hh).slice(0, 4), k = S * 2, tw = S * 4.5;
      const ranges = holes.map(y => 2 * Math.sqrt((Hh - y) * y)), Rx = Math.max(1, ...ranges);
      D.line(-S, 0, tw + Rx * k + S * 2, 0, { c: 'ink', lw: 2 }); D.poly([[0, -Hh * k - S], [0, 0], [tw, 0], [tw, -Hh * k - S]], false, { c: 'ink', lw: 2.6 }); D.key('water'); D.rect(0, -Hh * k, tw, Hh * k, 0, { c: null, f: 'blue', fa: 0.2 }); D.line(0, -Hh * k, tw, -Hh * k, { c: 'blue', lw: 1.6 }); D.key(null);
      D.stage(); holes.forEach((y, i) => { const c = pk.col(i + 2), v = Math.sqrt(2 * g * (Hh - y)), pts = []; for (let j = 0; j <= 30; j++) { const tt = j / 30 * Math.sqrt(2 * y / g); pts.push([tw + v * tt * k, -(y - 0.5 * g * tt * tt) * k]); } D.key('h' + (i + 1)); D.curve(pts, { c, lw: 2.4 }); D.dot(tw + ranges[i] * k, 0, S * 0.15, c); D.key(null);
        D.text('h = ' + fmt(Hh - y, 2) + ' m　v = ' + fmt(v, 2) + ' m/s　射程 ' + fmt(ranges[i], 2) + ' m', -S * 0.4, -y * k, { size: 0.68, ax: 1, c }); });
      D.stage(); D.foot('v = √(2gh)（h 是孔到水面的深度）；射程 x = 2√(h·y)，孔在一半高度時最遠', { size: 0.75, c: 'grey', gap: 0.7 });
    }
  });

  /* ---------- pressure ---------- */
  D_('pressure', {
    subject: 'fluids', doc: '靜水壓：P = P₀ + ρgh，壁面壓力箭頭隨深度變長、幾個深度的壓力值由程式算；也可畫連通管（不同形狀容器同深度同壓力）',
    props: { depth: '水深 m（預設 10）', rho: '密度（預設 1000）', points: '要標的深度 [2, 5, 10]', vessels: 'true＝畫不同形狀容器同水深（壓力相同）', atm: 'true＝加上大氣壓 101.3 kPa' },
    keys: "'arrows'、'water'",
    build(n, D, s) {
      const S = D.S, Hd = num(s.depth, 10), rho = num(s.rho, 1000), k = S * 9 / Hd, g = 9.8, P0 = s.atm ? 101.3 : 0;
      if (s.vessels) { const shapes = [[[0, 0], [S * 3, 0], [S * 3, -Hd * k], [0, -Hd * k]], [[S * 5, 0], [S * 7, 0], [S * 9, -Hd * k], [S * 3.8, -Hd * k]], [[S * 11, 0], [S * 14, 0], [S * 13, -Hd * k], [S * 12, -Hd * k]]];
        D.rect(0, 0, S * 14, S * 0.8, 0, { c: 'ink', lw: 2, f: 'blue', fa: 0.2 }); shapes.forEach((p, i) => { D.poly(p, true, { c: 'ink', lw: 2, f: 'blue', fa: 0.2 }); }); D.line(-S * 0.5, -Hd * k, S * 14.5, -Hd * k, { c: 'blue', lw: 1, dash: [5, 4] });
        D.stage(); D.foot('底部同深度壓力都一樣：P = ρgh = ' + fmt(rho * g * Hd / 1000, 1) + ' kPa（跟容器形狀、水量無關）', { size: 0.8, gap: 0.6 }); return; }
      D.key('water'); D.rect(0, -Hd * k, S * 6, Hd * k, 0, { c: null, f: 'blue', fa: 0.2 }); D.key(null); D.poly([[0, -Hd * k - S * 0.8], [0, 0], [S * 6, 0]], false, { c: 'ink', lw: 2.6 }); D.line(0, -Hd * k, S * 6, -Hd * k, { c: 'blue', lw: 1.6 });
      D.stage(); D.key('arrows'); for (let i = 1; i <= 8; i++) { const h = Hd * i / 8, L = S * 0.6 + h / Hd * S * 4; D.arrow(L + S * 0.2, -Hd * k + h * k, S * 0.2, -Hd * k + h * k, { c: 'red', lw: 1.8, head: 7 }); } D.key(null);
      D.stage(); arr(s.points || [Hd / 4, Hd / 2, Hd]).forEach(h => { h = Math.min(Hd, num(h, 0)); const y = -Hd * k + h * k; D.dot(S * 6, y, S * 0.12, 'ink'); D.text('h = ' + fmt(h, 2) + ' m：P = ' + fmt(P0 + rho * g * h / 1000, 1) + ' kPa', S * 6.4, y, { size: 0.72, ax: 0 }); });
      D.foot('P = ' + (P0 ? 'P₀ + ' : '') + 'ρgh　壓力只看深度', { size: 0.8, gap: 0.6, c: 'grey' });
    }
  });

  /* ---------- flowprofile ---------- */
  D_('flowprofile', {
    subject: 'fluids', doc: '管內流速剖面：由密度、流速、管徑、黏滯係數算雷諾數 Re，自動判斷層流（拋物線剖面）或紊流（扁平剖面）。會動：{run:id}',
    props: { rho: '密度（預設 1000）', v: '平均流速 m/s（預設 0.05）', D: '管徑 m（預設 0.02）', mu: '黏滯係數 Pa·s（預設 0.001）', compare: 'true＝層流與紊流並排' },
    keys: "'laminar'、'turbulent'",
    build(n, D, s) {
      const S = D.S, rho = num(s.rho, 1000), v = num(s.v, 0.05), Dm = num(s.D, 0.02), mu = num(s.mu, 0.001), Re = rho * v * Dm / mu, lam = Re < 2300;
      const kinds = s.compare ? ['laminar', 'turbulent'] : [lam ? 'laminar' : 'turbulent'], R = S * 3, L = S * 10; n.fp = { kinds, R, L };
      kinds.forEach((kd, j) => { const y0 = j * (R * 2 + S * 3.6); D.key(kd); D.line(0, y0 - R, L, y0 - R, { c: 'ink', lw: 2.6 }); D.line(0, y0 + R, L, y0 + R, { c: 'ink', lw: 2.6 }); D.rect(0, y0 - R, L, 2 * R, 0, { c: null, f: 'blue', fa: 0.08 });
        const prof = y => kd === 'laminar' ? 1 - y * y : Math.pow(Math.max(0, 1 - Math.abs(y)), 1 / 7), x0 = S * 2, pts = []; for (let i = 0; i <= 30; i++) { const yy = -1 + i / 15; pts.push([x0 + prof(yy) * S * 5, y0 + yy * R]); } D.line(x0, y0 - R, x0, y0 + R, { c: 'grey', lw: 1 }); D.curve(pts, { c: 'red', lw: 2.4 });
        for (let i = -4; i <= 4; i++) { const yy = i / 4.4, l = prof(yy) * S * 5; if (l > S * 0.3) D.arrow(x0, y0 + yy * R, x0 + l, y0 + yy * R, { c: 'red', lw: 1.2, head: 6 }); }
        D.text(kd === 'laminar' ? "Laminar: parabolic profile, center speed = 2 × average" : "Turbulent: flat profile, steep near the wall", L / 2, y0 + R + S * 0.5, { size: 0.75, ay: 0, c: kd === 'laminar' ? 'blue' : 'purple' }); D.key(null); });
      D.stage(); D.foot('Re = ρvD/μ = ' + fmt(Re, 0) + (Re < 2300 ? '（< 2300，層流）' : Re < 4000 ? '（2300–4000，過渡區）' : '（> 4000，紊流）'), { size: 0.85, weight: 700, c: lam ? 'blue' : 'purple', gap: 0.7 });
    },
    live(n, pen, t) { const F = n.fp; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; F.kinds.forEach((kd, j) => { const y0 = j * (F.R * 2 + S * 3.6); for (let i = -5; i <= 5; i++) { const yy = i / 5.6, sp = kd === 'laminar' ? 1 - yy * yy : Math.pow(1 - Math.abs(yy), 1 / 7), x = (((t * sp * S * 4 + (((i * 37) % 11) + 11) * S) % F.L) + F.L) % F.L, jit = kd === 'laminar' ? 0 : Math.sin(t * 7 + i * 3) * F.R * 0.06; ctx.fillStyle = pen.col('blue'); ctx.beginPath(); ctx.arc(x, y0 + yy * F.R + jit, S * 0.13, 0, 6.283); ctx.fill(); } }); }
  });

  /* ---------- airfoil（儒科夫斯基翼型＋庫塔條件） ---------- */
  const C = { add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]], mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, exp: t => [Math.cos(t), Math.sin(t)], abs: a => Math.hypot(a[0], a[1]) };
  K.pk.cx = C;
  D_('airfoil', {
    subject: 'aero', doc: '機翼（翼型）流線：給攻角與彎度，程式用儒科夫斯基變換＋庫塔條件算出真實的流線、上下表面流速與升力方向；超過失速角會標示失速。會動：{run:id} 空氣粒子流過，上方明顯比較快',
    props: { aoa: '攻角（度，預設 6）', camber: '彎度 0–0.2（預設 0.08）', thick: '厚度 0.04–0.2（預設 0.1）', lift: 'false＝不畫升力箭頭', lines: '流線數（預設 13）' },
    keys: "'wing'、'lift'、'upper'、'lower'",
    build(n, D, s) {
      const S = D.S, aoa = num(s.aoa, 6), al = aoa * Math.PI / 180, cam = pk.clamp(num(s.camber, 0.08), 0, 0.25), th = pk.clamp(num(s.thick, 0.1), 0.02, 0.25), z0 = [-th, cam], R = C.abs(C.sub([1, 0], z0)), U = 1;
      const one = C.sub([1, 0], z0), base = C.sub(C.exp(-al), C.div(C.mul([R * R, 0], C.exp(al)), C.mul(one, one))), Gam = -2 * Math.PI * C.div(C.mul(base, one), [0, 1])[0];
      const wz = z => { const d = C.sub(z, z0); return C.add(C.sub(C.exp(-al), C.div(C.mul([R * R, 0], C.exp(al)), C.mul(d, d))), C.div([0, Gam / (2 * Math.PI)], d)); };
      const ro = C.exp(-al), J = z => C.mul(C.add(z, C.div([1, 0], z)), ro), k = S * 4.2, T = z => { const w = J(z); return [w[0] * k, -w[1] * k]; };
      const wing = []; for (let i = 0; i <= 120; i++) wing.push(T(C.add(z0, [R * Math.cos(i / 120 * 6.2832), R * Math.sin(i / 120 * 6.2832)])));
      const NL = Math.max(5, Math.min(21, num(s.lines, 13))), lines = [], vel = (z) => { const w = wz(z); return [w[0], -w[1]]; };
      for (let j = 0; j < NL; j++) { let z = C.mul([-3.2, -1.5 + 3 * j / (NL - 1)], C.exp(al)); const pts = [], sps = [];
        for (let st = 0; st < 1200; st++) { const v = vel(z), sp = Math.hypot(v[0], v[1]); if (sp < 1e-3) break; const h = 0.02, z2 = [z[0] + v[0] / sp * h, z[1] + v[1] / sp * h], v2 = vel(z2), sp2 = Math.hypot(v2[0], v2[1]) || 1e-3, zn = [z[0] + (v[0] / sp + v2[0] / sp2) / 2 * h, z[1] + (v[1] / sp + v2[1] / sp2) / 2 * h]; if (C.abs(C.sub(zn, z0)) < R * 1.002) break; z = zn;
          const Z = J(z); if (st % 3 === 0) { pts.push([Z[0] * k, -Z[1] * k]); sps.push(Math.min(3, C.abs(C.div(wz(z), C.sub([1, 0], C.div([1, 0], C.mul(z, z))))))); } if (Z[0] > 3.0) break; }
        if (pts.length > 4) { const tm = [0]; for (let q = 1; q < pts.length; q++) tm.push(tm[q - 1] + Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]) / Math.max(0.15, (sps[q] + sps[q - 1]) / 2)); lines.push({ pts, sp: sps, tm }); } }
      n.af = { lines };
      lines.forEach(L => D.curve(L.pts, { c: 'teal', lw: 1.3, op: 0.75 }));
      D.stage(); D.key('wing'); D.poly(wing, true, { c: 'ink', lw: 2.4, f: 'grey', fa: 0.35 }); D.key(null);
      const stall = Math.abs(aoa) > 15; D.stage();
      const CL = 2 * Math.PI * Math.sin(al + Math.atan2(cam, 1 + th)) ; 
      if (s.lift !== false) { D.key('lift'); const L = pk.clamp(CL, -1.5, 2.2) * S * 2.4; D.arrow(0, 0, 0, -L, { c: stall ? 'grey' : 'green', lw: 3.4, head: 12 }); D.label('升力', 0, -L, { size: 0.82, c: stall ? 'red' : 'green', dirs: [[0, -1], [1, -1]], bg: true }); if (stall) D.foot('攻角超過約 15°：氣流從上表面分離（失速），實際升力會驟降，這裡的理想流不成立', { size: 0.72, c: 'red', gap: 0.3 }); D.key(null); }
      const up = n.af.lines.filter(L => L.pts.some(p => Math.abs(p[0]) < S * 2 && p[1] < 0)).map(L => Math.max(...L.sp)), lo = n.af.lines.filter(L => L.pts.some(p => Math.abs(p[0]) < S * 2 && p[1] > 0)).map(L => Math.max(...L.sp));
      
      D.foot('空氣從左邊水平吹來，機翼抬頭 ' + aoa + '°（攻角）', { size: 0.75, c: 'grey', gap: 0.5 }); D.foot('上表面流速約 ' + fmt(Math.max(...up, 1), 2) + ' 倍、下表面約 ' + fmt(Math.min(...lo, 1), 2) + ' 倍來流 → 上方壓力低，產生升力　C_L ≈ 2π sin(α+…) = ' + fmt(CL, 2), { size: 0.72, c: 'ink', gap: 0.25 });
    },
    live(n, pen, t) { const F = n.af; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; ctx.fillStyle = pen.col('blue');
      F.lines.forEach((L, j) => { const T = L.tm[L.tm.length - 1]; for (let q = 0; q < 3; q++) { const tt = ((t * S * 2.2 + q * T / 3 + j * 7) % T); let i = 1; while (i < L.tm.length - 1 && L.tm[i] < tt) i++; const f = (tt - L.tm[i - 1]) / ((L.tm[i] - L.tm[i - 1]) || 1), p = L.pts[i - 1], p2 = L.pts[i]; ctx.beginPath(); ctx.arc(p[0] + (p2[0] - p[0]) * f, p[1] + (p2[1] - p[1]) * f, S * 0.14, 0, 6.283); ctx.fill(); } }); }
  });

  /* ---------- aircraft ---------- */
  D_('aircraft', {
    subject: 'aero', doc: '飛機受力（升力、重力、推力、阻力）與三軸（俯仰、滾轉、偏航）；給數值時合力與運動狀態（等速、加速、爬升）由程式判斷',
    props: { forces: "{lift:10, weight:10, thrust:4, drag:4}（相對大小，選用）", axes: 'true＝畫三個旋轉軸', view: "'side' 側視（預設）｜'top' 俯視" },
    keys: "'lift'、'weight'、'thrust'、'drag'、'pitch'、'roll'、'yaw'",
    build(n, D, s) {
      const S = D.S, F = Object.assign({ lift: 10, weight: 10, thrust: 4, drag: 4 }, s.forces || {}), k = S * 0.42;
      const body = 'M0 0 C 2 -1.2 6 -1.3 16 -1.1 L 19 -4.2 L 20.2 -4.2 L 19.6 -1 C 20.5 -0.8 20.8 0.6 19.6 0.9 L 3 1.2 C 1 1.1 -0.6 0.6 0 0 Z';
      D.path(body, -S * 4.2, -S * 0.2, S * 0.42, { c: 'ink', lw: 2, f: 'grey', fa: 0.25 }); D.path('M6 0.4 L 10 0.4 L 14.5 3.6 L 12.6 3.6 Z', -S * 4.2, -S * 0.2, S * 0.42, { c: 'ink', lw: 1.6, f: 'blue', fa: 0.25 });
      const cx = 0, cy = 0, sc = v => S * 1.2 + num(v, 0) * S * 0.38; void k;
      D.stage(); [['lift', 0, -1, 'green', '升力 L', 0], ['weight', 0, 1, 'red', '重力 W', 0], ['thrust', -1, 0, 'blue', '推力 T', S * 4.5], ['drag', 1, 0, 'gold', '阻力 D', S * 4.6]].forEach(([key, dx, dy, c, lab, o0]) => { const L = sc(F[key]), bx = cx + dx * o0; D.key(key); D.arrow(bx, cy, bx + dx * L, cy + dy * L, { c, lw: 3.2, head: 11 }); D.label(lab + (s.forces ? ' = ' + F[key] : ''), bx + dx * L, cy + dy * L, { size: 0.82, c, dirs: [[dx, dy], [dx || 1, dy || -1]] }); D.key(null); });
      D.dot(cx, cy, S * 0.18, 'ink');
      if (s.axes) { D.stage(); [['pitch', '俯仰（繞翼展軸）', [0, 0], 'purple'], ['roll', '滾轉（繞機身軸）', [1, 0], 'teal'], ['yaw', '偏航（繞垂直軸）', [0, 1], 'gold']].forEach(([key, lab, d, c], i) => { D.key(key); const y = D.bounds()[3] + S * 0.9; D.arc(-S * 4 + S * 0.5, y, S * 0.4, -2.5, 2.2, { c, lw: 2 }); D.text(lab, -S * 3, y, { size: 0.75, ax: 0, c }); D.key(null); void d; }); }
      const ny = num(F.lift, 0) - num(F.weight, 0), nx = num(F.thrust, 0) - num(F.drag, 0);
      if (s.forces) { D.stage(); D.foot((Math.abs(ny) < 1e-9 ? '升力 = 重力（高度不變）' : ny > 0 ? '升力 > 重力 → 向上加速（爬升）' : '升力 < 重力 → 下降') + '；' + (Math.abs(nx) < 1e-9 ? '推力 = 阻力 → 等速' : nx > 0 ? '推力 > 阻力 → 加速' : '推力 < 阻力 → 減速'), { size: 0.8, gap: 0.8 }); }
    }
  });
})(Kinema);

/* Kinema — 工程數學與工程元件包：相量、傅立葉級數、斜率場、複數平面、摺積；樑的剪力彎矩圖、控制方塊圖、齒輪系、應力應變曲線 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt, C = pk.cx;
  K.defPack('engmath', { name: '工程數學', keys: ['工程數學', '工數', '微分方程', '常微分', 'ode', '斜率場', '方向場', '傅立葉', '傅利葉', '級數', '諧波', '相量', '複數', '複數平面', '尤拉公式', '極座標', '摺積', '卷積', '拉普拉斯', '訊號與系統', '頻譜', '特徵值', 'fourier', 'phasor', 'complex', 'euler', 'slope field', 'differential equation', 'convolution', 'laplace', 'signal'],
    tip: '相量與交流用 phasor，傅立葉級數用 fourier（給波形與項數，程式算係數），一階微分方程用 slopefield（給 dy/dx 式子，解曲線由程式算），複數運算用 complexplane，摺積用 convolution（會動）。' });
  K.defPack('mech', { name: '工程（力學與控制）', keys: ['工程', '材料力學', '靜力學', '結構', '樑', '梁', '剪力', '彎矩', '簡支', '懸臂', '支承', '反力', '均布', '控制', '控制系統', '方塊圖', '回授', '轉移函數', '閉迴路', '開迴路', '齒輪', '齒數', '齒輪比', '轉速', '扭矩', '應力', '應變', '楊氏係數', '降伏', '抗拉強度', '機械', 'beam', 'shear', 'moment', 'cantilever', 'block diagram', 'feedback', 'transfer function', 'gear', 'stress', 'strain', 'yield', 'mechanics of materials', 'statics'],
    tip: '樑受力用 beam（給支承與負載，反力、剪力圖、彎矩圖由程式算），控制系統用 blockdiagram（閉迴路轉移函數由程式寫），齒輪用 gears（轉速比由程式算，會轉），材料試驗用 stressstrain。' });

  /* ---------- phasor ---------- */
  D_('phasor', {
    subject: 'engmath', doc: '相量圖：每個相量是旋轉的箭頭（大小、相位），右邊是它們在時間軸上的正弦波；sum:true 首尾相接畫出合成相量。會動：{run:id} 一起旋轉，波形跟著畫',
    props: { phasors: "[{mag:1, phase:0, label:'V'}, {mag:0.7, phase:-60, label:'I'}]（相位用度）", sum: 'true＝畫合成（頭尾相接）', wave: 'false＝不畫右邊波形' },
    keys: '相量 label、"sum"',
    also: ['circuits'],
    build(n, D, s) {
      const S = D.S, P = arr(s.phasors || [{ mag: 1, phase: 0, label: 'V' }, { mag: 0.7, phase: -60, label: 'I' }]).slice(0, 4).map((p, i) => ({ m: num(p.mag, 1), ph: num(p.phase, 0) * Math.PI / 180, label: String(p.label || 'A' + (i + 1)), c: pk.col(i) }));
      const tot = P.reduce((a, p) => [a[0] + p.m * Math.cos(p.ph), a[1] + p.m * Math.sin(p.ph)], [0, 0]), Mx = Math.max(...P.map(p => p.m), s.sum ? Math.hypot(tot[0], tot[1]) : 0, s.sum ? P.reduce((a, p) => a + p.m, 0) * 0.7 : 0), R = S * 4.5 / Mx;
      D.line(-Mx * R - S * 0.6, 0, Mx * R + S * 0.6, 0, { c: 'grey', lw: 1 }); D.line(0, Mx * R + S * 0.6, 0, -Mx * R - S * 0.6, { c: 'grey', lw: 1 }); D.text('Re', Mx * R + S * 0.7, 0, { size: 0.65, ax: 0, c: 'grey' }); D.text('Im', 0, -Mx * R - S * 0.7, { size: 0.65, ay: 1, c: 'grey' });
      n.ph = { P, R, sum: !!s.sum, wx: Mx * R + S * 2.4, wave: s.wave !== false };
      D.stage(); let at = [0, 0];
      P.forEach(p => { const b = s.sum ? at : [0, 0], e = [b[0] + p.m * Math.cos(p.ph), b[1] + p.m * Math.sin(p.ph)]; D.key(p.label); D.arrow(b[0] * R, -b[1] * R, e[0] * R, -e[1] * R, { c: p.c, lw: 2.8, head: 10 }); D.key(null); if (s.sum) at = e; p.e = e; p.b = b; });
      if (s.sum) { D.key('sum'); D.arrow(0, 0, tot[0] * R, -tot[1] * R, { c: 'ink', lw: 3.2, head: 12 }); D.key(null); }
      if (s.wave !== false) { const wx = n.ph.wx, Wd = S * 11; D.arrow(wx, 0, wx + Wd + S * 0.6, 0, { c: 'grey', lw: 1.2, head: 7 }); D.text('t', wx + Wd + S * 0.8, 0, { size: 0.65, ax: 0, c: 'grey' });
        P.concat(s.sum ? [{ m: Math.hypot(tot[0], tot[1]), ph: Math.atan2(tot[1], tot[0]), c: 'ink', label: 'sum' }] : []).forEach(p => { const pts = []; for (let i = 0; i <= 80; i++) { const th = i / 80 * 4 * Math.PI; pts.push([wx + i / 80 * Wd, -p.m * Math.sin(th + p.ph) * R]); } D.poly(pts, false, { c: p.c, lw: p.label === 'sum' ? 2.6 : 1.8, op: 0.9 }); }); }
      D.stage(); P.forEach(p => { const e = p.e; D.label(p.label + ' = ' + fmt(p.m, 2) + '∠' + fmt(p.ph * 180 / Math.PI, 1) + '°', e[0] * R, -e[1] * R, { size: 0.75, c: p.c }); });
      if (s.sum) D.label('合成 = ' + fmt(Math.hypot(tot[0], tot[1]), 3) + '∠' + fmt(Math.atan2(tot[1], tot[0]) * 180 / Math.PI, 1) + '°', tot[0] * R, -tot[1] * R, { size: 0.78, c: 'ink', weight: 700 });
      if (P.length === 2 && !s.sum) D.foot(P[1].label + ' 比 ' + P[0].label + (P[1].ph < P[0].ph ? ' 落後 ' : ' 超前 ') + fmt(Math.abs(P[1].ph - P[0].ph) * 180 / Math.PI, 1) + '°', { size: 0.8, gap: 0.8 });
    },
    live(n, pen, t) { const F = n.ph; if (!F || !t) return; const ctx = pen.ctx, w = t * 1.6; let at = [0, 0];
      F.P.forEach(p => { const b = F.sum ? at : [0, 0], e = [b[0] + p.m * Math.cos(p.ph + w), b[1] + p.m * Math.sin(p.ph + w)]; ctx.strokeStyle = pen.col(p.c); ctx.lineWidth = 3; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(b[0] * F.R, -b[1] * F.R); ctx.lineTo(e[0] * F.R, -e[1] * F.R); ctx.stroke(); ctx.fillStyle = pen.col(p.c); ctx.beginPath(); ctx.arc(e[0] * F.R, -e[1] * F.R, 5, 0, 6.283); ctx.fill();
        if (F.wave) { ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(e[0] * F.R, -e[1] * F.R); ctx.lineTo(F.wx, -e[1] * F.R); ctx.stroke(); ctx.setLineDash([]); } if (F.sum) at = e; }); ctx.globalAlpha = 1; }
  });

  /* ---------- fourier ---------- */
  const FS = { square: [k => k % 2 ? 4 / (Math.PI * k) : 0, 'sin', x => Math.sign(Math.sin(x)) || 1, '方波 = (4/π)[sin x + sin 3x/3 + sin 5x/5 + …]'], saw: [k => 2 * Math.pow(-1, k + 1) / (Math.PI * k), 'sin', x => { const y = ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return y / Math.PI; }, '鋸齒波 = (2/π)[sin x − sin 2x/2 + sin 3x/3 − …]'], triangle: [k => k % 2 ? 8 / (Math.PI * Math.PI * k * k) * Math.pow(-1, (k - 1) / 2) : 0, 'sin', x => (2 / Math.PI) * Math.asin(Math.sin(x)), '三角波 = (8/π²)[sin x − sin 3x/9 + sin 5x/25 − …]'] };
  D_('fourier', {
    subject: 'engmath', doc: '傅立葉級數：方波、鋸齒波、三角波用前 N 項正弦相加逼近（係數由程式算），可畫出每一項與頻譜；step 逐項加上去',
    props: { wave: "'square'｜'saw'｜'triangle'", terms: '用到第幾個諧波（預設 7）', parts: 'true＝也畫出各項', spectrum: 'true＝下方畫振幅頻譜' },
    keys: "'target'、'sum'、'spectrum'",
    build(n, D, s) {
      const S = D.S, w = FS[s.wave] ? String(s.wave) : 'square', [cf, , tgt, formula] = FS[w], N = Math.max(1, Math.min(25, num(s.terms, 7)));
      const A = pk.axes(D, { x: [-Math.PI, 3 * Math.PI], y: [-1.5, 1.5], w: S * 17, h: S * 6, origin: true, xt: [[-Math.PI, '−π'], [0, '0'], [Math.PI, 'π'], [2 * Math.PI, '2π'], [3 * Math.PI, '3π']], yt: [[1, '1'], [-1, '−1']] });
      D.key('target'); pk.plot(D, A, tgt, { c: 'grey', lw: 1.6, dash: [5, 4] }, null, null, 300); D.key(null);
      const ks = []; for (let k = 1; k <= N; k++) if (Math.abs(cf(k)) > 1e-12) ks.push(k);
      if (s.parts) { D.stage(); ks.slice(0, 5).forEach((k, i) => pk.plot(D, A, x => cf(k) * Math.sin(k * x), { c: pk.col(i + 1), lw: 1, op: 0.6 }, null, null, 200)); }
      D.stage(); ks.forEach((k, i) => { D.step(i + 1 === ks.length ? 0 : 0); }); D.key('sum'); pk.plot(D, A, x => ks.reduce((a, k) => a + cf(k) * Math.sin(k * x), 0), { c: 'blue', lw: 2.6 }, null, null, 400); D.key(null);
      D.stage(); D.foot(formula, { size: 0.78, c: 'ink', gap: 0.8 }); D.foot('目前用到第 ' + N + ' 個諧波（' + ks.length + ' 項）；跳躍處的尖角不會消失（吉布斯現象）', { size: 0.7, c: 'grey', gap: 0.2 });
      if (s.spectrum) { D.stage(); D.key('spectrum'); const y0 = D.bounds()[3] + S * 3.4, bw = S * 17 / (N + 1); D.line(0, y0, S * 17, y0, { c: 'ink', lw: 1.2 }); for (let k = 1; k <= N; k++) { const a = Math.abs(cf(k)), h = a / Math.abs(cf(1)) * S * 2.4; if (h > 0.5) D.line(k * bw, y0, k * bw, y0 - h, { c: 'red', lw: 3 }); D.text(String(k), k * bw, y0 + S * 0.25, { size: 0.55, ay: 0, c: 'grey' }); } D.text('振幅頻譜', -S * 0.4, y0 - S * 1.2, { size: 0.7, ax: 1, c: 'red' }); D.key(null); }
    }
  });

  /* ---------- slopefield ---------- */
  D_('slopefield', {
    subject: 'engmath', doc: "一階微分方程 dy/dx = f(x, y) 的斜率場，給初始值時解曲線由程式用 RK4 算出（例 'x - y'、'y*(1-y)'、'-2*x*y'）",
    props: { f: "dy/dx 的式子，例 'x - y'", x: '[最小, 最大]（預設 [-3,3]）', y: '[最小, 最大]（預設 [-3,3]）', init: '初始點 [[0,1],[0,-1]]（每個點一條解曲線）', grid: '格子密度（預設 17）' },
    keys: "'field'、'sol0'、'sol1'…",
    build(n, D, s) {
      const S = D.S; let f; try { const g = K.parseFn(String(s.f || 'x - y')); f = (x, y) => g({ x, y }); } catch (e) { f = (x, y) => x - y; }
      const xr = arr(s.x).length === 2 ? s.x.map(Number) : [-3, 3], yr = arr(s.y).length === 2 ? s.y.map(Number) : [-3, 3], A = pk.axes(D, { x: xr, y: yr, w: S * 13, h: pk.clamp(S * 13 * (yr[1] - yr[0]) / (xr[1] - xr[0]), S * 7, S * 11), origin: true, xl: 'x', yl: 'y' });
      const G = Math.max(7, Math.min(25, num(s.grid, 17))), L = Math.min(A.w, A.h) / G * 0.36;
      D.stage(); D.key('field'); for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const x = xr[0] + (i + 0.5) / G * (xr[1] - xr[0]), y = yr[0] + (j + 0.5) / G * (yr[1] - yr[0]), m = f(x, y); if (!isFinite(m)) continue; const dx = 1, dy = m * (A.h / (yr[1] - yr[0])) / (A.w / (xr[1] - xr[0])), l = Math.hypot(dx, dy), X = A.X(x), Y = A.Y(y); D.line(X - dx / l * L, Y + dy / l * L, X + dx / l * L, Y - dy / l * L, { c: 'grey', lw: 1.2 }); } D.key(null);
      D.stage(); arr(s.init || [[0, 1]]).slice(0, 5).forEach((p, k) => { const x0 = num(p[0], 0), y0 = num(p[1], 0), h = (xr[1] - xr[0]) / 400; const run = dir => { const pts = []; let x = x0, y = y0; for (let i = 0; i < 400; i++) { pts.push([A.X(x), A.Y(y)]); const k1 = f(x, y), k2 = f(x + dir * h / 2, y + dir * h / 2 * k1), k3 = f(x + dir * h / 2, y + dir * h / 2 * k2), k4 = f(x + dir * h, y + dir * h * k3); y += dir * h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); x += dir * h; if (!isFinite(y) || x < xr[0] || x > xr[1] || y < yr[0] - 0.3 || y > yr[1] + 0.3) break; } return pts; };
        const pts = run(-1).reverse().concat(run(1).slice(1)), c = pk.col(k + 1); D.key('sol' + k); if (pts.length > 1) D.poly(pts, false, { c, lw: 2.6 }); D.dot(A.X(x0), A.Y(y0), S * 0.18, c); D.key(null); D.label('(' + fmt(x0) + ', ' + fmt(y0) + ')', A.X(x0), A.Y(y0), { size: 0.7, c }); });
      D.foot('dy/dx = ' + String(s.f || 'x - y'), { size: 0.95, weight: 700, c: 'ink', gap: 0.8 });
    }
  });

  /* ---------- complexplane ---------- */
  const parseZ = t => { if (Array.isArray(t)) return [num(t[0], 0), num(t[1], 0)]; if (typeof t === 'number') return [t, 0]; let q = String(t).replace(/\s/g, '').replace(/j/g, 'i'); const pol = q.match(/^([\d.]+)∠(-?[\d.]+)°?$/); if (pol) { const r = +pol[1], a = +pol[2] * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; } const m = q.match(/^([+-]?[\d.]+)?([+-][\d.]*)i$/); if (m) return [m[1] ? +m[1] : 0, m[2] === '+' ? 1 : m[2] === '-' ? -1 : +m[2]]; const im = q.match(/^([+-]?[\d.]*)i$/); if (im) return [0, im[1] === '' || im[1] === '+' ? 1 : im[1] === '-' ? -1 : +im[1]]; return [num(q, 0), 0]; };
  D_('complexplane', {
    subject: 'engmath', doc: "複數平面：點或向量 z = a+bi，程式算出模 |z|、幅角、極式；op 'add'／'mul'／'conj'／'powers' 把運算畫出來（乘法＝長度相乘、角度相加）",
    props: { z: "['3+4i', '1-2i'] 或 ['2∠30°']", op: "'add'｜'mul'｜'conj'｜'powers'（z 的 1~6 次方）｜'roots'（zⁿ=1 的 n 個根，配 n）", n: 'roots 用的 n' },
    keys: "'z1'、'z2'、'result'",
    build(n, D, s) {
      const S = D.S, Z = arr(s.z || ['3+4i']).slice(0, 3).map(parseZ), op = s.op, pts = Z.map((z, i) => ({ z, label: 'z' + (Z.length > 1 ? i + 1 : ''), c: pk.col(i) }));
      let res = null; if (op === 'add' && Z.length > 1) res = [Z[0][0] + Z[1][0], Z[0][1] + Z[1][1]]; if (op === 'mul' && Z.length > 1) res = C.mul(Z[0], Z[1]); if (op === 'conj') res = [Z[0][0], -Z[0][1]];
      let extra = []; if (op === 'powers') { let p = Z[0]; for (let k = 2; k <= 6; k++) { p = C.mul(p, Z[0]); extra.push({ z: p, label: 'z' + '²³⁴⁵⁶'[k - 2] }); } } if (op === 'roots') { const N = Math.max(2, Math.min(12, num(s.n, 6))); extra = Array.from({ length: N }, (_, k) => ({ z: C.exp(2 * Math.PI * k / N), label: 'ω' + k })); pts.length = 0; }
      const all = pts.map(p => p.z).concat(res ? [res] : [], extra.map(e => e.z)), M = Math.max(1, ...all.map(z => Math.max(Math.abs(z[0]), Math.abs(z[1])))) * 1.25, A = pk.axes(D, { x: [-M, M], y: [-M, M], w: S * 11, h: S * 11, origin: true, xl: 'Re', yl: 'Im', grid: true, nx: 6, ny: 6 });
      if (op === 'roots' || (op === 'powers' && Math.abs(C.abs(Z[0]) - 1) < 0.05)) D.circle(A.X(0), A.Y(0), A.X(1) - A.X(0), { c: 'grey', lw: 1, dash: [4, 4] });
      D.stage(); const lab = []; pts.forEach((p, i) => { D.key('z' + (i + 1)); D.arrow(A.X(0), A.Y(0), A.X(p.z[0]), A.Y(p.z[1]), { c: p.c, lw: 2.6, head: 10 }); D.key(null); lab.push([p.label + ' = ' + fmt(p.z[0], 2) + (p.z[1] < 0 ? ' − ' : ' + ') + fmt(Math.abs(p.z[1]), 2) + 'i', p.z, p.c]); });
      if (op === 'add' && res) { D.line(A.X(Z[0][0]), A.Y(Z[0][1]), A.X(res[0]), A.Y(res[1]), { c: 'grey', lw: 1, dash: [4, 4] }); D.line(A.X(Z[1][0]), A.Y(Z[1][1]), A.X(res[0]), A.Y(res[1]), { c: 'grey', lw: 1, dash: [4, 4] }); }
      if (op === 'mul' && res) [Z[0], Z[1], res].forEach((z, i) => { const a = Math.atan2(z[1], z[0]), r = S * (1 + i * 0.55); D.arc(A.X(0), A.Y(0), r, 0, -a, { c: i < 2 ? pk.col(i) : 'red', lw: 1.6 }); });
      if (res) { D.stage(); D.key('result'); D.arrow(A.X(0), A.Y(0), A.X(res[0]), A.Y(res[1]), { c: 'red', lw: 3, head: 11 }); D.key(null); lab.push([(op === 'add' ? 'z1 + z2' : op === 'mul' ? 'z1·z2' : 'z̄') + ' = ' + fmt(res[0], 2) + (res[1] < 0 ? ' − ' : ' + ') + fmt(Math.abs(res[1]), 2) + 'i', res, 'red']); }
      if (extra.length) { D.stage(); if (op === 'powers') D.poly([Z[0]].concat(extra.map(e => e.z)).map(z => [A.X(z[0]), A.Y(z[1])]), false, { c: 'purple', lw: 1.2, dash: [4, 3] }); extra.forEach(e => { D.dot(A.X(e.z[0]), A.Y(e.z[1]), S * 0.15, 'purple'); lab.push([e.label, e.z, 'purple']); }); if (op === 'roots') D.poly(extra.map(e => [A.X(e.z[0]), A.Y(e.z[1])]), true, { c: 'purple', lw: 1.4 }); }
      D.stage(); lab.forEach(([t, z, c]) => D.label(t, A.X(z[0]), A.Y(z[1]), { size: 0.72, c, dirs: [[Math.sign(z[0]) || 1, -(Math.sign(z[1]) || 1)], [Math.sign(z[0]) || 1, 0], [0, -(Math.sign(z[1]) || 1)]] }));
      const z0 = Z[0]; const pol = z => fmt(C.abs(z), 3) + '∠' + fmt(Math.atan2(z[1], z[0]) * 180 / Math.PI, 1) + '°';
      if (op === 'roots') D.foot('zⁿ = 1 的 ' + extra.length + ' 個根平分單位圓：ωₖ = e^{i2πk/' + extra.length + '}', { size: 0.8, gap: 0.8 });
      else if (op === 'mul' && res) D.foot('|z1·z2| = ' + fmt(C.abs(Z[0]), 2) + ' × ' + fmt(C.abs(Z[1]), 2) + ' = ' + fmt(C.abs(res), 2) + '，角度相加：' + fmt(Math.atan2(Z[0][1], Z[0][0]) * 180 / Math.PI, 1) + '° + ' + fmt(Math.atan2(Z[1][1], Z[1][0]) * 180 / Math.PI, 1) + '° = ' + fmt(Math.atan2(res[1], res[0]) * 180 / Math.PI, 1) + '°', { size: 0.75, gap: 0.8 });
      else D.foot('極式：z = ' + pol(z0) + ' = ' + fmt(C.abs(z0), 3) + '(cos θ + i sin θ)', { size: 0.78, gap: 0.8 });
    }
  });

  /* ---------- convolution ---------- */
  const SIG = { rect: t => (t >= 0 && t <= 1 ? 1 : 0), tri: t => (t >= 0 && t <= 1 ? 1 - t : 0), exp: t => (t >= 0 ? Math.exp(-2 * t) : 0), step: t => (t >= 0 ? 1 : 0) };
  D_('convolution', {
    subject: 'engmath', doc: '摺積 y(t) = ∫ f(τ) g(t−τ) dτ：g 翻轉後滑過 f，重疊部分的面積就是 y(t)，下方曲線由程式數值積分畫出。會動：{run:id} 滑動',
    props: { f: "'rect'｜'tri'｜'exp'｜'step'", g: "同上", t: '靜態圖顯示的 t（預設 0.6）' },
    keys: "'f'、'g'、'product'、'y'",
    build(n, D, s) {
      const S = D.S, f = SIG[s.f] || SIG.rect, g = SIG[s.g] || SIG.rect, T0 = num(s.t, 0.6), x0 = -1.5, x1 = 3.5;
      const yv = t => { let a = 0; const N = 300; for (let i = 0; i < N; i++) { const u = x0 + (x1 - x0) * (i + 0.5) / N; a += f(u) * g(t - u); } return a * (x1 - x0) / N; };
      const ys = []; for (let i = 0; i <= 200; i++) ys.push(yv(x0 + (x1 - x0) * i / 200)); const ym = Math.max(...ys, 0.2);
      const A = pk.axes(D, { x: [x0, x1], y: [-0.2, 1.3], w: S * 17, h: S * 5, origin: true, xl: 'τ', nx: 5, ny: 0 });
      n.cv = { A, f, g, yv, ym };
      D.key('f'); pk.plot(D, A, f, { c: 'blue', lw: 2.6 }, null, null, 400); D.key(null); 
      D.stage(); D.key('g'); pk.plot(D, A, u => g(T0 - u), { c: 'red', lw: 2, dash: [6, 4] }, null, null, 400); D.key(null); D.key('product'); pk.area(D, A, u => f(u) * g(T0 - u), x0, x1, { f: 'purple', fa: 0.35 }, 0); D.key(null); D.label('f(τ)', A.X(0.5), A.Y(f(0.5)), { size: 0.75, c: 'blue', dirs: [[0, -1], [1, -1], [-1, -1]] }); D.label('g(t−τ)，t = ' + fmt(T0, 2), A.X(T0 - 0.5), A.Y(g(0.5)), { size: 0.75, c: 'red', dirs: [[0, -1], [-1, -1], [1, -1], [-1, 0]] });
      D.stage(); const oy = S * 2.4, B = { X: A.X, Y: v => oy + S * 4 - v / ym * S * 4 }; D.arrow(A.X(x0), B.Y(0), A.X(x1) + S * 0.6, B.Y(0), { c: 'ink', lw: 1.4, head: 7 }); D.text('t', A.X(x1) + S * 0.8, B.Y(0), { size: 0.7, ax: 0 });
      D.key('y'); const pts = []; for (let i = 0; i <= 200; i++) pts.push([A.X(x0 + (x1 - x0) * i / 200), B.Y(ys[i])]); D.poly(pts, false, { c: 'purple', lw: 2.6 }); D.dot(A.X(T0), B.Y(yv(T0)), S * 0.18, 'purple'); D.key(null); D.text('y(t) = (f * g)(t)', A.X(x0) + S * 0.2, B.Y(ym) - S * 0.2, { size: 0.78, c: 'purple', ax: 0, ay: 1 });
      n.cv.B = B; D.foot('紫色面積 = y(t) 在這個 t 的值', { size: 0.72, c: 'grey', gap: 0.5 });
    },
    live(n, pen, t) { const F = n.cv; if (!F || !t) return; const ctx = pen.ctx, A = F.A, tt = -1 + ((t * 0.7) % 4.2); ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 2.4; ctx.beginPath(); for (let i = 0; i <= 200; i++) { const u = -1.5 + 5 * i / 200, X = A.X(u), Y = A.Y(F.g(tt - u)); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); ctx.fillStyle = pen.col('yellow'); ctx.beginPath(); ctx.arc(A.X(tt), F.B.Y(F.yv(tt)), 6, 0, 6.283); ctx.fill(); }
  });

  /* ---------- beam ---------- */
  D_('beam', {
    subject: 'mech', doc: '樑：簡支或懸臂，集中力、均布力、力矩；支承反力、剪力圖 V(x)、彎矩圖 M(x)、最大值位置全部由程式算並畫在樑下方',
    props: { L: '樑長 m（預設 6）', support: "'simple' 簡支（預設，兩端）｜'cantilever' 懸臂（左端固定）｜[a, b] 兩個支承位置", loads: "[{P:10, at:2}（向下 kN）, {w:2, from:0, to:6}（kN/m）, {M:5, at:3}（逆時針 kN·m）]", diagrams: 'false＝只畫樑' },
    keys: "'beam'、'shear'、'moment'、'reactions'",
    build(n, D, s) {
      const S = D.S, L = Math.max(1, num(s.L, 6)), cant = s.support === 'cantilever', sup = Array.isArray(s.support) ? s.support.map(x => num(x, 0)) : [0, L], loads = arr(s.loads || [{ P: 10, at: L / 3 }]).slice(0, 6);
      const W = S * 16, X = x => x / L * W; let RA = 0, RB = 0, MA = 0; const [a, b] = sup;
      const Fy = [], Mo = []; loads.forEach(l => { if (l.P != null) { Fy.push([-num(l.P, 0), num(l.at, 0)]); } if (l.w != null) { const w = num(l.w, 0), f0 = num(l.from, 0), t0 = num(l.to, L); Fy.push([-w * (t0 - f0), (f0 + t0) / 2]); } if (l.M != null) Mo.push([num(l.M, 0), num(l.at, 0)]); });
      const sumF = Fy.reduce((q, f) => q + f[0], 0);
      if (cant) { RA = -sumF; MA = -(Fy.reduce((q, f) => q + f[0] * f[1], 0) + Mo.reduce((q, m) => q + m[0], 0)); }
      else { RB = -(Fy.reduce((q, f) => q + f[0] * (f[1] - a), 0) + Mo.reduce((q, m) => q + m[0], 0)) / (b - a); RA = -sumF - RB; }
      const V = x => { let v = 0; if (x >= (cant ? 0 : a)) v += RA; if (!cant && x >= b) v += RB; loads.forEach(l => { if (l.P != null && x >= num(l.at, 0)) v -= num(l.P, 0); if (l.w != null) { const f0 = num(l.from, 0), t0 = num(l.to, L); v -= num(l.w, 0) * Math.max(0, Math.min(x, t0) - f0); } }); return v; };
      const N = 400, xs = Array.from({ length: N + 1 }, (_, i) => i / N * L), Ms = [0]; let Mc = cant ? -MA : 0; Ms[0] = Mc; for (let i = 1; i <= N; i++) { Mc += (V(xs[i - 1] + 1e-9) + V(xs[i] - 1e-9)) / 2 * (L / N); Mo.forEach(m => { if (xs[i - 1] < m[1] && xs[i] >= m[1]) Mc -= m[0]; }); Ms.push(Mc); }
      if (cant) { Mc = MA; }
      /* 樑 */
      D.key('beam'); D.rect(0, -S * 0.35, W, S * 0.7, 2, { c: 'ink', lw: 2, f: 'grey', fa: 0.3 }); D.key(null);
      if (cant) { D.line(0, -S * 2, 0, S * 2, { c: 'ink', lw: 3 }); for (let i = 0; i < 6; i++) D.line(0, -S * 2 + i * S * 0.8, -S * 0.6, -S * 1.5 + i * S * 0.8, { c: 'ink', lw: 1.2 }); }
      else [a, b].forEach((p, i) => { const x = X(p); D.poly([[x, S * 0.35], [x - S * 0.6, S * 1.35], [x + S * 0.6, S * 1.35]], true, { c: 'ink', lw: 1.8 }); if (i) [-0.4, 0, 0.4].forEach(d => D.circle(x + d * S, S * 1.55, S * 0.18, { c: 'ink', lw: 1.2 })); else D.line(x - S * 0.8, S * 1.4, x + S * 0.8, S * 1.4, { c: 'ink', lw: 1.8 }); });
      D.stage(); const fmax = Math.max(1, ...loads.map(l => Math.abs(num(l.P, 0))), ...loads.map(l => Math.abs(num(l.w, 0)) * 2));
      loads.forEach(l => { if (l.P != null) { const x = X(num(l.at, 0)), h = S * (1.4 + Math.abs(num(l.P, 0)) / fmax * 1.6); D.arrow(x, -S * 0.35 - h, x, -S * 0.4, { c: 'red', lw: 2.6, head: 10 }); D.text(fmt(num(l.P, 0)) + ' kN', x, -S * 0.5 - h, { size: 0.75, ay: 1, c: 'red' }); }
        if (l.w != null) { const x0 = X(num(l.from, 0)), x1 = X(num(l.to, L)), h = S * 1.3; D.rect(x0, -S * 0.35 - h, x1 - x0, h, 0, { c: 'blue', lw: 1, f: 'blue', fa: 0.12 }); const k = Math.max(2, Math.round((x1 - x0) / (S * 1.2))); for (let i = 0; i <= k; i++) D.arrow(x0 + (x1 - x0) * i / k, -S * 0.35 - h, x0 + (x1 - x0) * i / k, -S * 0.4, { c: 'blue', lw: 1.4, head: 6 }); D.text(fmt(num(l.w, 0)) + ' kN/m', (x0 + x1) / 2, -S * 0.5 - h, { size: 0.72, ay: 1, c: 'blue', bg: true }); }
        if (l.M != null) { const x = X(num(l.at, 0)); D.arc(x, 0, S * 1.1, -2.6, 2.6, { c: 'purple', lw: 2 }); D.text(fmt(num(l.M, 0)) + ' kN·m', x, -S * 1.5, { size: 0.72, ay: 1, c: 'purple' }); } });
      D.stage(); D.key('reactions'); const rx = cant ? [[0, RA]] : [[a, RA], [b, RB]]; rx.forEach(([p, R]) => { const x = X(p) + (cant ? S * 0.9 : 0), y1 = S * (cant ? 0.4 : 1.8); D.arrow(x, y1 + S * 2, x, y1 + S * 0.1, { c: 'green', lw: 2.6, head: 10 }); D.text((cant ? 'R = ' : 'R = ') + fmt(R, 2) + ' kN', x + S * 0.3, y1 + S * 1.4, { size: 0.72, ax: 0, c: 'green', weight: 700 }); }); if (cant) D.text('M = ' + fmt(MA, 2) + ' kN·m', -S * 0.9, 0, { size: 0.72, ax: 1, c: 'green', weight: 700 }); D.key(null);
      if (s.diagrams !== false) { const dg = (vals, name, key, c, y0, unit) => { const m = Math.max(1e-9, ...vals.map(Math.abs)), H = S * 2.6, Y = v => y0 - v / m * H; D.stage(); D.key(key); D.line(0, y0, W, y0, { c: 'ink', lw: 1.2 }); D.poly([[0, y0]].concat(vals.map((v, i) => [X(xs[i]), Y(v)]), [[W, y0]]), true, { c, lw: 2, f: c, fa: 0.18 }); D.text(name, -S * 0.4, y0, { size: 0.8, ax: 1, c, weight: 700 }); let im = 0; vals.forEach((v, i) => { if (Math.abs(v) > Math.abs(vals[im])) im = i; }); D.dot(X(xs[im]), Y(vals[im]), S * 0.13, c); D.text('最大 ' + fmt(vals[im], 2) + ' ' + unit + '（x = ' + fmt(xs[im], 2) + ' m）', X(xs[im]) + (X(xs[im]) > W * 0.6 ? -S * 0.3 : S * 0.3), Y(vals[im]) + (vals[im] >= 0 ? -S * 0.25 : S * 0.25), { size: 0.68, ax: X(xs[im]) > W * 0.6 ? 1 : 0, ay: vals[im] >= 0 ? 1 : 0, c, bg: true }); D.key(null); };
        const Vs = xs.map(x => V(x)), base = D.bounds()[3]; dg(Vs, 'V', 'shear', 'blue', base + S * 3.6, 'kN'); dg(Ms, 'M', 'moment', 'purple', D.bounds()[3] + S * 3.6, 'kN·m'); }
    }
  });

  /* ---------- blockdiagram ---------- */
  D_('blockdiagram', {
    subject: 'mech', doc: '控制系統方塊圖：前向路徑的方塊、加總點、回授方塊，自動接線排版，閉迴路轉移函數 T(s) = G/(1+GH) 由程式寫出',
    props: { forward: "前向方塊 ['K', 'G(s)'] 或 ['控制器','受控體']", feedback: "回授方塊 'H(s)'（省略＝單位回授 1，false＝開迴路）", input: "'R(s)'", output: "'C(s)'", disturbance: "干擾 'D(s)'（選用，加在最後一個方塊前）", sign: "'-'（負回授，預設）｜'+'" },
    keys: '方塊名稱、"feedback"',
    build(n, D, s) {
      const S = D.S, F = arr(s.forward || ['G(s)']).slice(0, 4).map(String), H = s.feedback === false ? null : String(s.feedback == null ? '1' : s.feedback), inp = String(s.input || 'R(s)'), out = String(s.output || 'C(s)'), neg = s.sign !== '+', r = S * 0.6;
      let x = 0; D.text(inp, x, 0, { size: 0.85, ax: 1, c: 'ink' }); x += S * 0.3; const sx = x + S * 2.2; D.arrow(x, 0, sx - r, 0, { c: 'ink', lw: 1.8, head: 8 }); D.circle(sx, 0, r, { c: 'ink', lw: 1.8 }); D.text('+', sx - r - S * 0.15, -S * 0.5, { size: 0.65, ax: 1, ay: 1 });
      x = sx + r; const boxes = [];
      F.forEach((t, i) => { const [w, h] = D.measure(t, { size: 0.9 }), bw = Math.max(S * 2.6, w + S * 1.2), bh = S * 1.8, bx = x + S * 1.6; if (s.disturbance && i === F.length - 1 && F.length > 1) { const dx = x + S * 1.2; D.circle(dx, 0, r, { c: 'ink', lw: 1.8 }); D.arrow(dx, -S * 2.4, dx, -r, { c: 'red', lw: 1.6, head: 7 }); D.text(String(s.disturbance), dx, -S * 2.6, { size: 0.8, ay: 1, c: 'red' }); D.arrow(x, 0, dx - r, 0, { c: 'ink', lw: 1.8, head: 8 }); x = dx + r; }
        const bx2 = x + S * 1.6; D.arrow(x, 0, bx2, 0, { c: 'ink', lw: 1.8, head: 8 }); D.key(t); D.rect(bx2, -bh / 2, bw, bh, 4, { c: pk.col(i), lw: 2, f: pk.col(i), fa: 0.15 }); D.text(t, bx2 + bw / 2, 0, { size: 0.9, solo: true }); D.key(null); boxes.push([bx2, bw]); x = bx2 + bw; void bx; void h; });
      const ox = x + S * 2.4; D.arrow(x, 0, ox + S * 1.2, 0, { c: 'ink', lw: 1.8, head: 8 }); D.text(out, ox + S * 1.4, 0, { size: 0.85, ax: 0 });
      if (H) { D.stage(); D.key('feedback'); const [w] = D.measure(H, { size: 0.9 }), bw = Math.max(S * 2.6, w + S * 1.2), fy = S * 3.2, mid = (sx + ox) / 2; D.dot(ox, 0, S * 0.14, 'ink'); D.poly([[ox, 0], [ox, fy], [mid + bw / 2, fy]], false, { c: 'ink', lw: 1.8 }); D.arrow(ox, fy, mid + bw / 2 + 1, fy, { c: 'ink', lw: 1.8, head: 8 }); D.rect(mid - bw / 2, fy - S * 0.9, bw, S * 1.8, 4, { c: 'purple', lw: 2, f: 'purple', fa: 0.15 }); D.text(H, mid, fy, { size: 0.9, solo: true }); D.poly([[mid - bw / 2, fy], [sx, fy]], false, { c: 'ink', lw: 1.8 }); D.arrow(sx, fy, sx, r, { c: 'ink', lw: 1.8, head: 8 }); D.text(neg ? '−' : '+', sx - S * 0.35, r + S * 0.35, { size: 0.8, ax: 1, ay: 0, weight: 700 }); D.key(null); }
      D.stage(); const G = F.length > 1 ? F.map(t => /^[A-Za-z0-9]+(\(s\))?$/.test(t) ? t : '(' + t + ')').join('·') : F[0]; const T = !H ? 'T(s) = ' + G : 'T(s) = ' + out.replace(/\(s\)/, '') + '/' + inp.replace(/\(s\)/, '') + ' = ' + G + ' / (1 ' + (neg ? '+' : '−') + ' ' + G + (H === '1' ? '' : '·' + H) + ')';
      D.foot(T, { size: 0.9, weight: 700, c: 'teal', gap: 0.9 }); if (H) D.foot((neg ? '負' : '正') + '回授' + (H === '1' ? '（單位回授）' : '') + '：誤差 E = ' + inp.replace(/\(s\)/, '') + (neg ? ' − ' : ' + ') + (H === '1' ? out.replace(/\(s\)/, '') : H + '·' + out.replace(/\(s\)/, '')), { size: 0.72, c: 'grey', gap: 0.25 });
    }
  });

  /* ---------- gears ---------- */
  D_('gears', {
    subject: 'mech', doc: '齒輪系：一串互相咬合的齒輪（給齒數），每個的轉速、轉向、齒輪比由程式算（ω₁N₁ = ω₂N₂，相鄰反向）。會動：{run:id} 齒輪轉起來',
    props: { teeth: '各齒輪齒數 [12, 24, 18]（2–4 個）', rpm: '第一個的轉速 rpm（預設 60）', torque: '第一個的輸入扭矩 N·m（選用，算輸出扭矩）' },
    keys: "'g1'、'g2'…",
    build(n, D, s) {
      const S = D.S, T = arr(s.teeth || [12, 24]).map(x => Math.max(6, Math.min(60, Math.round(num(x, 12))))).slice(0, 4), m = S * 0.32, rpm = num(s.rpm, 60), R = T.map(t => t * m / 2);
      const G = []; let x = 0; T.forEach((t, i) => { if (i) x += R[i - 1] + R[i]; const w = rpm * T[0] / t * (i % 2 ? -1 : 1); G.push({ x, y: 0, r: R[i], t, w, ph: i % 2 ? Math.PI / t : 0 }); });
      n.gr = G;
      G.forEach((g, i) => { D.key('g' + (i + 1)); D.circle(g.x, g.y, g.r + m * 0.5, { c: null }); D.circle(g.x, g.y, S * 0.3, { c: 'ink', lw: 1.6 }); D.key(null); });
      D.stage(); G.forEach((g, i) => { D.text('N = ' + g.t, g.x, g.r + m + S * 0.5, { size: 0.75, ay: 0, c: pk.col(i), weight: 700 }); D.text(fmt(Math.abs(g.w), 2) + ' rpm ' + (g.w > 0 ? '順時針' : '逆時針'), g.x, g.r + m + S * 1.5, { size: 0.68, ay: 0, c: 'ink' }); });
      const last = G[G.length - 1]; D.foot('齒輪比 ' + T[0] + ' : ' + last.t + ' → 輸出轉速 = ' + fmt(rpm, 2) + ' × ' + T[0] + '/' + last.t + ' = ' + fmt(Math.abs(last.w), 2) + ' rpm' + (s.torque != null ? '，輸出扭矩 = ' + fmt(num(s.torque, 0) * last.t / T[0], 2) + ' N·m（忽略損失）' : ''), { size: 0.78, gap: 0.8 });
      D.foot('相鄰齒輪轉向相反；中間的惰輪不改變齒輪比', { size: 0.7, c: 'grey', gap: 0.2 });
    },
    live(n, pen, t) { /* 靜態時也要畫齒：t = 0 */ },
    after(n) { n.gearDraw = true; }
  });
  /* 齒輪要在靜態時也畫出來：包一層 draw */
  (function () { const A = K.actors.gears, d0 = A.draw; A.draw = function (n, pen) { d0.call(this, n, pen); const G = n.gr; if (!G) return; const ctx = pen.ctx, a0 = ctx.globalAlpha, t = n.st.time * (n.spec.speed == null ? 1 : +n.spec.speed), m = n.R.S * 0.32, p = Math.min(1, n.st.p * 1.4);
    ctx.save(); ctx.translate(-n.ox, -n.oy); G.forEach((g, i) => { const rot = g.ph + g.w / 60 * 2 * Math.PI * t * 0.25 * (n.st.p >= 1 ? 1 : 0), N = g.t, ro = g.r + m * 0.5, ri = g.r - m * 0.65; ctx.beginPath(); for (let k = 0; k < N; k++) { const a = rot + k / N * 2 * Math.PI, da = Math.PI / N; [[a - da * 0.55, ri], [a - da * 0.3, ro], [a + da * 0.3, ro], [a + da * 0.55, ri], [a + da * 1.45, ri]].forEach(([q, r], j) => { const X = g.x + r * Math.cos(q), Y = g.y + r * Math.sin(q); (k || j) ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); } ctx.closePath(); ctx.globalAlpha = a0 * p * 0.25; ctx.fillStyle = pen.col(K.pk.col(i)); ctx.fill(); ctx.globalAlpha = a0 * p; ctx.lineWidth = 2; ctx.strokeStyle = pen.col(K.pk.col(i)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + ri * 0.8 * Math.cos(rot), g.y + ri * 0.8 * Math.sin(rot)); ctx.stroke(); }); ctx.restore(); ctx.globalAlpha = a0; }; })();

  /* ---------- stressstrain ---------- */
  const MAT = { steel: { E: 200, sy: 250, su: 400, ef: 0.25, n: '低碳鋼' }, aluminum: { E: 70, sy: 270, su: 310, ef: 0.12, n: '鋁合金', noYieldPt: true }, brittle: { E: 100, sy: null, su: 300, ef: 0.004, n: '鑄鐵（脆性）' }, rubber: { E: 0.05, sy: null, su: 20, ef: 5, n: '橡膠' } };
  D_('stressstrain', {
    subject: 'mech', doc: '應力–應變曲線：低碳鋼、鋁、脆性材料；彈性區、降伏點、應變硬化、頸縮、極限強度、斷裂點與楊氏係數 E 由程式標出；可比較多種材料',
    props: { material: "'steel'｜'aluminum'｜'brittle'（或陣列比較）", mark: 'false＝不標各點' },
    keys: "'elastic'、'yield'、'uts'、'fracture'",
    build(n, D, s) {
      const S = D.S, mats = arr(s.material || 'steel').map(m => MAT[m] ? m : 'steel').slice(0, 3), W = S * 15, H = S * 9;
      const curve = m => { const M = MAT[m], pts = []; if (!M.sy) { for (let i = 0; i <= 40; i++) { const e = M.ef * i / 40; pts.push([e, Math.min(M.su, M.E * 1000 * e * (1 - 0.25 * i / 40))]); } return pts; } const ey = M.sy / (M.E * 1000); pts.push([0, 0], [ey, M.sy]); if (!M.noYieldPt) { pts.push([ey * 1.3, M.sy * 0.93], [ey * 8, M.sy * 0.95]); } const e0 = M.noYieldPt ? ey : ey * 8; for (let i = 1; i <= 30; i++) { const e = e0 + (M.ef * 0.6 - e0) * i / 30; pts.push([e, M.sy + (M.su - M.sy) * Math.sin(i / 30 * Math.PI / 2)]); } for (let i = 1; i <= 12; i++) { const e = M.ef * 0.6 + M.ef * 0.4 * i / 12; pts.push([e, M.su - (M.su * 0.18) * Math.pow(i / 12, 1.6)]); } return pts; };
      const C2 = mats.map(curve), emax = Math.max(...mats.map(m => MAT[m].ef)) * 1.05, smax = Math.max(...mats.map(m => MAT[m].su)) * 1.15;
      const A = pk.axes(D, { x: [0, emax], y: [0, smax], w: W, h: H, xl: '應變 ε', yl: '應力 σ (MPa)', nx: 5, ny: 5 });
      D.stage(); C2.forEach((pts, i) => { D.key(mats[i]); D.poly(pts.map(p => [A.X(p[0]), A.Y(p[1])]), false, { c: pk.col(i), lw: 2.8 }); D.key(null); D.dot(A.X(pts[pts.length - 1][0]), A.Y(pts[pts.length - 1][1]), S * 0.16, pk.col(i)); });
      if (s.mark !== false && mats.length === 1) { D.stage(); const M = MAT[mats[0]], pts = C2[0], L = [];
        if (M.sy) { const ey = M.sy / (M.E * 1000); D.key('elastic'); D.line(A.X(0), A.Y(0), A.X(ey), A.Y(M.sy), { c: 'red', lw: 3.4 }); D.key(null); L.push(['降伏強度 σy = ' + M.sy + ' MPa', ey, M.sy, 'yield']); L.push(['彈性區：σ = Eε，E = ' + M.E + ' GPa', ey * 0.5, M.sy * 0.5, 'elastic']); }
        let iu = 0; pts.forEach((p, i) => { if (p[1] > pts[iu][1]) iu = i; }); L.push(['極限強度 σu = ' + M.su + ' MPa', pts[iu][0], pts[iu][1], 'uts']); if (M.sy) L.push(['頸縮', pts[pts.length - 6][0], pts[pts.length - 6][1], 'neck']); L.push(['斷裂', pts[pts.length - 1][0], pts[pts.length - 1][1], 'fracture']);
        L.forEach(([t, e, sg, k]) => { D.key(k); D.dot(A.X(e), A.Y(sg), S * 0.12, 'ink'); D.label(t, A.X(e), A.Y(sg), { size: 0.72, c: 'ink', dirs: [[1, 1], [1, -1], [-1, -1], [0, -1], [1, 0]] }); D.key(null); }); }
      if (mats.length > 1) pk.leaderLabels(D, C2.map((pts, i) => ({ text: MAT[mats[i]].n, x: A.X(pts[pts.length - 1][0]), y: A.Y(pts[pts.length - 1][1]), c: pk.col(i), side: 'R' })), -1e4, A.w + S * 0.3, { size: 0.8 });
      else D.foot(MAT[mats[0]].n + '（示意數值）', { size: 0.75, c: 'grey', gap: 0.7 });
    }
  });
})(Kinema);

/* Kinema — 地球科學與天文元件包：地球內部、大氣分層、板塊邊界、月相、四季、太陽系、克卜勒定律、恆星演化 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('earth', { name: '地球科學', keys: ['地科', '地球科學', '地球', '地殼', '地函', '地核', '岩石圈', '軟流圈', '板塊', '隱沒', '張裂', '轉形斷層', '地震', '火山', '中洋脊', '海溝', '大氣', '對流層', '平流層', '臭氧', '溫度垂直', '岩石循環', '水循環', '風化', '侵蝕', '氣候', '季風', '鋒面', 'earth science', 'crust', 'mantle', 'core', 'plate tectonics', 'subduction', 'atmosphere', 'troposphere', 'stratosphere', 'earthquake', 'volcano'],
    tip: '地球內部用 earthlayers，大氣分層用 atmosphere，板塊用 plates（給邊界類型），循環類（岩石、水）用通用 cycle。' });
  K.defPack('astro', { name: '天文', keys: ['天文', '月相', '月亮', '盈虧', '朔', '望', '上弦', '下弦', '四季', '季節', '地軸', '傾斜', '夏至', '冬至', '春分', '秋分', '太陽系', '行星', '軌道', '克卜勒', '橢圓軌道', '恆星', '赫羅圖', '紅巨星', '白矮星', '超新星', '黑洞', '日食', '月食', '潮汐', '星系', 'astronomy', 'moon phase', 'season', 'solar system', 'planet', 'orbit', 'kepler', 'star', 'eclipse', 'tide', 'galaxy', 'hr diagram'],
    tip: '月相用 moonphase，四季用 seasons，太陽系用 solarsystem，克卜勒第二定律用 kepler，恆星一生用 stellar（會動的都可用 run）。' });

  /* ---------- earthlayers ---------- */
  D_('earthlayers', {
    subject: 'earth', doc: '地球內部剖面：地殼、地函、外核、內核（比例照真實厚度），深度、狀態（固／液）、溫度由程式標好；waves:true 加 P 波、S 波與陰影區',
    props: { waves: 'true＝畫地震波路徑與陰影區', detail: 'true＝加岩石圈、軟流圈' },
    keys: "'地殼'、'地函'、'外核'、'內核'",
    build(n, D, s) {
      const S = D.S, R = S * 7, k = R / 6371, L = [['地殼', 6371, 'gold', '固態，厚 5–70 km'], ['地函', 6336, 'red', '固態（可緩慢流動），到 2900 km'], ['外核', 3480, 'yellow', '液態鐵鎳，2900–5150 km'], ['內核', 1220, 'gold', '固態鐵鎳，約 5000°C 以上']];
      L.forEach(([nm, r, c], i) => { D.key(nm); D.circle(0, 0, r * k, { c: i ? c : 'ink', lw: i ? 1.4 : 2.4, f: c, fa: [0.25, 0.22, 0.3, 0.55][i] }); D.key(null); });
      D.stage(); const items = L.map(([nm, r, c, d], i) => ({ text: nm + '：' + d, x: 0, y: -(i < 3 ? (r + (L[i + 1] ? L[i + 1][1] : 0)) / 2 : 0) * k, c: c === 'yellow' ? 'gold' : c, side: 'R' }));
      items.forEach(q => { D.dot(q.x, q.y, S * 0.1, 'ink'); }); items[0].y = -R + S * 0.05;
      pk.leaderLabels(D, items, -1e4, R + S * 0.6, { size: 0.78 });
      if (s.detail) { D.text('岩石圈（地殼＋上部地函，約 100 km）', -R - S * 0.4, -S * 1.2, { size: 0.68, ax: 1, c: 'grey' }); D.text('軟流圈（100–350 km，部分熔融）', -R - S * 0.4, 0, { size: 0.68, ax: 1, c: 'grey' }); }
      if (s.waves) { D.stage(); const src = [0, -R]; for (let a = -1.1; a <= 1.1; a += 0.37) { const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20, ang = -Math.PI / 2 + a * 1.25 * t * 2, rr = R * (1 - 0.45 * Math.sin(Math.PI * t) * (Math.abs(a) > 0.6 ? 0.5 : 0.9)); pts.push([rr * Math.cos(ang) * (1 - 0.0) , rr * Math.sin(ang)]); } void src; }
        [103, 142].forEach(d => [-1, 1].forEach(sg => { const a = -Math.PI / 2 + sg * d * Math.PI / 180; D.line(0, 0, R * 1.05 * Math.cos(a), R * 1.05 * Math.sin(a), { c: 'grey', lw: 1, dash: [3, 4] }); }));
        const sh = []; for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + (103 + 39 * i / 20) * Math.PI / 180; sh.push([R * Math.cos(a), R * Math.sin(a)]); } D.poly(sh, false, { c: 'purple', lw: 5, op: 0.6 }); D.text('P 波陰影區 103°–142°', R * Math.cos(-Math.PI / 2 + 2.15) + S * 0.4, R * Math.sin(-Math.PI / 2 + 2.15) + S * 0.4, { size: 0.68, ax: 0, ay: 0, c: 'purple' });
        D.dot(0, -R, S * 0.22, 'red'); D.text('震源', 0, -R - S * 0.35, { size: 0.72, ay: 1, c: 'red' }); D.foot('S 波（橫波）無法通過液態外核 → 103° 以外收不到 S 波，證明外核是液體', { size: 0.72, c: 'grey', gap: 0.7 }); }
    }
  });

  /* ---------- atmosphere ---------- */
  D_('atmosphere', {
    subject: 'earth', doc: '大氣分層：對流層、平流層、中氣層、增溫層，溫度隨高度的曲線（依標準大氣）、臭氧層、各層特徵由程式畫好',
    props: { features: 'false＝不列特徵' },
    keys: "'對流層'、'平流層'、'中氣層'、'增溫層'、'臭氧層'",
    build(n, D, s) {
      const S = D.S, H = S * 11, W = S * 9, Z = 120, Y = z => -Math.sqrt(z / Z) * H, T0 = -100, T1 = 60, X = t => (t - T0) / (T1 - T0) * W;
      const Ls = [['對流層', 0, 12, 'blue', '天氣現象、溫度隨高度下降（約 6.5°C/km）'], ['平流層', 12, 50, 'teal', '臭氧吸收紫外線、溫度上升、氣流平穩（飛機巡航）'], ['中氣層', 50, 85, 'purple', '溫度再下降，最冷約 −90°C，流星燃燒'], ['增溫層', 85, 120, 'red', '溫度極高、極光、電離層']];
      Ls.forEach(([nm, a, b, c], i) => { D.key(nm); D.rect(0, Y(b), W, Y(a) - Y(b), 0, { c: null, f: c, fa: 0.1 + (i % 2) * 0.05 }); D.line(0, Y(b), W, Y(b), { c: 'grey', lw: 1, dash: [4, 4] }); D.key(null); });
      D.arrow(0, 0, 0, -H - S * 0.6, { c: 'ink', lw: 1.6, head: 8 }); D.arrow(0, 0, W + S * 0.6, 0, { c: 'ink', lw: 1.6, head: 8 }); D.text('高度 km', 0, -H - S * 0.8, { size: 0.7, ay: 1 }); D.text('溫度 °C', W / 2, S * 1.2, { size: 0.7, ay: 0 });
      [0, 12, 50, 85, 120].forEach(z => D.text(String(z), -S * 0.3, Y(z), { size: 0.62, ax: 1, c: 'grey' })); [-80, -40, 0, 40].forEach(t => D.text(String(t), X(t), S * 0.35, { size: 0.62, ay: 0, c: 'grey' }));
      D.key('臭氧層'); D.rect(0, Y(35), W, Y(15) - Y(35), 0, { c: null, f: 'green', fa: 0.12 }); D.text('臭氧層', W - S * 0.3, Y(25), { size: 0.66, ax: 1, c: 'green' }); D.key(null);
      D.stage(); const prof = [[0, 15], [3, -4.5], [6, -24], [9, -43], [12, -56], [20, -56], [30, -46], [40, -22], [50, -2], [60, -27], [70, -55], [85, -90], [100, -70], [110, -20], [120, 50]]; D.curve(prof.map(([z, t]) => [X(t), Y(z)]), { c: 'red', lw: 3 });
      D.stage(); { const F = s.features !== false, bl = Ls.slice().reverse().map(([nm, a, b, c, d]) => { const h1 = D.measure(nm, { size: 0.85, weight: 700 })[1], h2 = F ? D.measure(d, { size: 0.64, maxW: S * 11 })[1] : 0; return { nm, c, d, h1, h: h1 + h2 + S * 0.1, y: (Y(a) + Y(b)) / 2 }; });
        for (let k = 1; k < bl.length; k++) bl[k].y = Math.max(bl[k].y, bl[k - 1].y + (bl[k - 1].h + bl[k].h) / 2 + S * 0.3); const over = bl[bl.length - 1].y + bl[bl.length - 1].h / 2 + S * 0.2; if (over > 0) bl.forEach(q => q.y -= over);
        bl.forEach(q => { const top = q.y - q.h / 2; D.text(q.nm, W + S * 0.5, top, { size: 0.85, ax: 0, ay: 0, weight: 700, c: q.c }); if (F) D.text(q.d, W + S * 0.5, top + q.h1 + S * 0.1, { size: 0.64, ax: 0, ay: 0, c: 'grey', maxW: S * 11 }); }); }
    }
  });

  /* ---------- plates ---------- */
  D_('plates', {
    subject: 'earth', doc: '板塊邊界剖面：張裂（中洋脊）、聚合（海洋隱沒到大陸下、形成海溝與火山）、錯動（轉形斷層，俯視），箭頭、地函對流、地名特徵由程式畫',
    props: { kind: "'divergent' 張裂｜'convergent' 聚合（預設）｜'continental' 陸陸碰撞｜'transform' 錯動", examples: 'true（預設）＝附上實例' },
    keys: "'plateA'、'plateB'、'magma'",
    build(n, D, s) {
      const S = D.S, kind = String(s.kind || 'convergent'), W = S * 18, ex = s.examples !== false;
      const ar = (x, y, d, c) => D.arrow(x - d * S * 0.9, y, x + d * S * 0.9, y, { c: c || 'red', lw: 3, head: 10 });
      if (kind === 'transform') { D.key('plateA'); D.rect(0, -S * 4, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'gold', fa: 0.25 }); D.rect(W / 2, -S * 4, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'gold', fa: 0.25 }); D.key(null); D.key('plateB'); D.rect(0, 0, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'teal', fa: 0.25 }); D.rect(W / 2, 0, W / 2, S * 4, 0, { c: 'ink', lw: 2, f: 'teal', fa: 0.25 }); D.key(null); D.line(0, 0, W, 0, { c: 'red', lw: 3 });
        D.stage(); ar(W * 0.3, -S * 2, 1); ar(W * 0.7, S * 2, -1); D.text('轉形斷層：兩板塊水平錯動，不生成也不消滅地殼，常有淺源地震', W / 2, S * 4.6, { size: 0.75, ay: 0 }); if (ex) D.foot('例：美國聖安德烈斯斷層', { size: 0.72, c: 'grey' }); return; }
      const sea = -S * 0.8; D.rect(0, sea, W, -sea, 0, { c: null, f: 'blue', fa: 0.15 });
      if (kind === 'divergent') { D.key('plateA'); D.poly([[0, 0], [W / 2 - S * 0.5, -S * 0.3], [W / 2 - S * 0.4, S * 1.6], [0, S * 2.2]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null); D.key('plateB'); D.poly([[W, 0], [W / 2 + S * 0.5, -S * 0.3], [W / 2 + S * 0.4, S * 1.6], [W, S * 2.2]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null);
        D.key('magma'); D.poly([[W / 2 - S * 0.5, -S * 0.3], [W / 2, -S * 0.6], [W / 2 + S * 0.5, -S * 0.3], [W / 2 + S * 2, S * 5], [W / 2 - S * 2, S * 5]], true, { c: 'red', lw: 1.6, f: 'red', fa: 0.3 }); D.key(null); [[-1, W / 2 - S * 4.5], [1, W / 2 + S * 4.5]].forEach(([d, x]) => { D.curve([[W / 2, S * 4.6], [x, S * 3.6], [x + d * S * 2, S * 3.2]], { c: 'red', lw: 1.6, dash: [5, 4] }); });
        D.stage(); ar(W * 0.25, S * 1, -1); ar(W * 0.75, S * 1, 1); D.label('中洋脊', W / 2, -S * 0.6, { size: 0.82, c: 'red', dirs: [[0, -1]] }); D.text('地函對流上升，岩漿冷卻生成新的海洋地殼', W / 2, S * 5.5, { size: 0.75, ay: 0 }); if (ex) D.foot('例：大西洋中洋脊、東非大裂谷（陸上）', { size: 0.72, c: 'grey' }); return; }
      if (kind === 'continental') { D.key('plateA'); D.poly([[0, 0], [W / 2, 0], [W / 2 + S * 1.2, -S * 3.5], [W / 2 + S * 2.5, 0], [W / 2 + S * 1.5, S * 3], [0, S * 2.4]], true, { c: 'ink', lw: 2, f: 'gold', fa: 0.3 }); D.key(null); D.key('plateB'); D.poly([[W, 0], [W / 2 + S * 2.5, 0], [W / 2 + S * 1.5, S * 3], [W / 2 + S * 3.5, S * 3.6], [W, S * 2.4]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null);
        D.stage(); ar(W * 0.2, S * 1.2, 1); ar(W * 0.85, S * 1.2, -1); D.label("Mountains (folding, uplift)", W / 2 + S * 1.2, -S * 3.5, { size: 0.82, c: 'red', dirs: [[0, -1]] }); D.text('陸地板塊密度相近，都不易隱沒，互相擠壓隆起成高山', W / 2, S * 4.4, { size: 0.75, ay: 0 }); if (ex) D.foot('例：喜馬拉雅山（印度板塊撞歐亞板塊）', { size: 0.72, c: 'grey' }); return; }
      /* 海洋隱沒到大陸下 */
      D.key('plateA'); D.poly([[0, 0], [W * 0.55, 0], [W * 0.78, S * 5.5], [W * 0.7, S * 6], [W * 0.5, S * 1.5], [0, S * 1.5]], true, { c: 'ink', lw: 2, f: 'teal', fa: 0.3 }); D.key(null);
      D.key('plateB'); D.poly([[W * 0.58, sea], [W * 0.68, -S * 2.6], [W * 0.75, -S * 1.5], [W, -S * 1.4], [W, S * 2.6], [W * 0.75, S * 2.6]], true, { c: 'ink', lw: 2, f: 'gold', fa: 0.3 }); D.key(null);
      D.key('magma'); D.poly([[W * 0.7, S * 4.4], [W * 0.68, S * 1], [W * 0.685, -S * 2.6], [W * 0.66, S * 1]], true, { c: 'red', lw: 1.6, f: 'red', fa: 0.4 }); D.key(null);
      D.stage(); ar(W * 0.25, S * 0.75, 1); ar(W * 0.9, S * 0.6, -1); D.label('海溝', W * 0.56, S * 0.1, { size: 0.8, c: 'blue', dirs: [[-1, -1], [0, -1]] }); D.label('火山', W * 0.685, -S * 2.6, { size: 0.8, c: 'red', dirs: [[0, -1]] }); D.text('海洋板塊', W * 0.2, S * 2.2, { size: 0.75, ay: 0, c: 'teal' }); D.text('大陸板塊', W * 0.88, -S * 2.2, { size: 0.75, ay: 1, c: 'gold' });
      D.text('密度大的海洋板塊隱沒到大陸板塊下方 → 海溝、火山弧、深源地震', W / 2, S * 6.6, { size: 0.75, ay: 0 }); if (ex) D.foot('例：日本、安地斯山脈、台灣東部（菲律賓海板塊）', { size: 0.72, c: 'grey' });
    }
  });

  /* ---------- moonphase ---------- */
  D_('moonphase', {
    subject: 'astro', doc: '月相：太陽光從右邊照來，月球繞地球 8 個位置（一半被照亮），外圈畫出從地球看到的樣子與名稱（新月、上弦、滿月、下弦…）。會動：{run:id} 月球繞一圈，右下角顯示當下月相',
    props: { highlight: "強調某個月相 '上弦月'", view: 'false＝不畫外圈的地球視角' },
    keys: "月相名稱，例 '滿月'",
    build(n, D, s) {
      const S = D.S, R = S * 5.2, r = S * 0.7, NM = ['新月（朔）', '眉月', '上弦月', '盈凸月', '滿月（望）', '虧凸月', '下弦月', '殘月'];
      [-2, 0, 2].forEach(k => D.arrow(R + S * 9, k * S, R + S * 6.6, k * S, { c: 'gold', lw: 2.2, head: 9 })); D.text('陽光', R + S * 7.8, -S * 2.5, { size: 0.75, ay: 1, c: 'gold' });
      D.circle(0, 0, R, { c: 'grey', lw: 1, dash: [4, 4] }); D.circle(0, 0, S * 1.2, { c: 'blue', lw: 2, f: 'blue', fa: 0.35 }); D.text('地球', 0, 0, { size: 0.7, solo: true });
      n.mp = { R, r, NM };
      D.stage(); NM.forEach((nm, i) => { const a = i / 8 * 2 * Math.PI, x = R * Math.cos(a), y = -R * Math.sin(a), on = s.highlight && String(s.highlight).replace(/（.*）/, '') === nm.replace(/（.*）/, '');
        D.key(nm.replace(/（.*）/, '')); D.circle(x, y, r, { c: on ? 'red' : 'ink', lw: on ? 2.4 : 1.4, f: 'ink', fa: 0.55 }); const pts = []; for (let k = 0; k <= 16; k++) { const t = -Math.PI / 2 + k / 16 * Math.PI; pts.push([x + r * Math.cos(t), y + r * Math.sin(t)]); } D.poly(pts, true, { c: null, f: 'yellow', fa: 0.95 }); D.key(null);
        if (s.view !== false) { const vx = (R + S * 2.4) * Math.cos(a), vy = -(R + S * 2.4) * Math.sin(a), ph = i / 8; n.mp.v = n.mp.v || []; moonIcon(D, vx, vy, r * 0.95, ph, on); D.label(nm, vx, vy, { size: 0.68, c: on ? 'red' : 'ink', weight: on ? 700 : 400, dirs: [[Math.cos(a), -Math.sin(a)], [Math.cos(a + 0.5), -Math.sin(a + 0.5)], [Math.cos(a - 0.5), -Math.sin(a - 0.5)]], r: r * 0.95 + S * 0.15 }); } });
      D.foot('內圈：從太空看（永遠一半亮）；外圈：從地球看到的樣子（北半球）', { size: 0.72, c: 'grey', gap: 0.6 });
    },
    live(n, pen, t) { const F = n.mp; if (!F || !t) return; const ctx = pen.ctx, a = t * 0.6, x = F.R * Math.cos(a), y = -F.R * Math.sin(a); ctx.strokeStyle = pen.col('red'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, F.r * 1.25, 0, 6.283); ctx.stroke(); }
  });
  /* 從地球看到的月亮：ph 0 新月 → 0.5 滿月；北半球右邊先亮 */
  function moonIcon(D, x, y, r, ph, on) {
    D.circle(x, y, r, { c: on ? 'red' : 'grey', lw: on ? 2.2 : 1, f: 'ink', fa: 0.6 });
    const k = Math.cos(ph * 2 * Math.PI), pts = [], right = ph <= 0.5;
    for (let i = 0; i <= 20; i++) { const t = -Math.PI / 2 + i / 20 * Math.PI; pts.push([x + (right ? 1 : -1) * r * Math.cos(t), y + r * Math.sin(t)]); }
    for (let i = 20; i >= 0; i--) { const t = -Math.PI / 2 + i / 20 * Math.PI; pts.push([x + (right ? 1 : -1) * r * Math.cos(t) * k, y + r * Math.sin(t)]); }
    if (ph > 0.01 && ph < 0.99) D.poly(pts, true, { c: null, f: 'yellow', fa: 0.95 });
  }

  /* ---------- seasons ---------- */
  D_('seasons', {
    subject: 'astro', doc: '四季成因：地球繞太陽公轉時地軸傾斜 23.5° 且方向不變，四個位置標夏至、秋分、冬至、春分，北半球受陽光直射的緯度與晝夜長短由程式標出',
    props: { focus: "'summer'｜'winter'（另畫一張放大的光照圖）", hemisphere: "'north'（預設）｜'south'" },
    keys: "'夏至'、'秋分'、'冬至'、'春分'",
    build(n, D, s) {
      const S = D.S, Rx = S * 8, Ry = S * 3.2, r = S * 1.1, tilt = 23.5 * Math.PI / 180, south = s.hemisphere === 'south';
      D.circle(0, 0, S * 1.5, { c: 'gold', lw: 2, f: 'yellow', fa: 0.8 }); D.text('太陽', 0, 0, { size: 0.75, solo: true, weight: 700 }); D.ellipse(0, 0, Rx, Ry, { c: 'grey', lw: 1, dash: [5, 4] });
      const P = [[Rx, 0, '冬至', '12/22', '直射南回歸線 23.5°S'], [0, Ry, '春分', '3/21', '直射赤道、晝夜等長'], [-Rx, 0, '夏至', '6/21', '直射北回歸線 23.5°N'], [0, -Ry, '秋分', '9/23', '直射赤道、晝夜等長']];
      D.stage(); P.forEach(([x, y, nm, dt, note]) => { const nmS = south ? { 冬至: '夏至', 夏至: '冬至', 春分: '秋分', 秋分: '春分' }[nm] : nm; D.key(nm); D.circle(x, y, r, { c: 'blue', lw: 1.6, f: 'blue', fa: 0.3 });
        const ua = Math.atan2(-y, -x), sh = []; for (let k = 0; k <= 16; k++) { const t = ua + Math.PI / 2 + k / 16 * Math.PI; sh.push([x + r * Math.cos(t), y + r * Math.sin(t)]); } D.poly(sh, true, { c: null, f: 'ink', fa: 0.45 });
        const dx = Math.sin(tilt) * r * 1.6, dy = Math.cos(tilt) * r * 1.6; D.line(x - dx, y + dy, x + dx, y - dy, { c: 'ink', lw: 1.8 }); D.text('N', x + dx * 1.2, y - dy * 1.2, { size: 0.55, c: 'ink', bg: true }); D.key(null);
        const up = y < 0, ty = up ? y - r * 2.1 - S * 0.3 : y + r * 1.75 + S * 0.2; D.text(nmS + '（' + dt + '）', x, ty, { size: 0.82, weight: 700, ay: up ? 1 : 0, bg: true, c: nmS === '夏至' ? 'red' : nmS === '冬至' ? 'blue' : 'green' }); const h = D.measure('夏', { size: 0.82 })[1]; D.text(note, x, ty + (up ? -h - S * 0.15 : h + S * 0.15), { size: 0.64, ay: up ? 1 : 0, c: 'grey', bg: true }); });
      D.foot('季節來自地軸傾斜 23.5°（不是離太陽遠近）：陽光直射角度大、白天長 → 熱', { size: 0.75, c: 'ink', gap: 0.8 });
    }
  });

  /* ---------- solarsystem ---------- */
  const PL = [['水星', 0.39, 0.38, 'grey', 0.24], ['金星', 0.72, 0.95, 'gold', 0.62], ['地球', 1, 1, 'blue', 1], ['火星', 1.52, 0.53, 'red', 1.88], ['木星', 5.2, 11.2, 'gold', 11.9], ['土星', 9.54, 9.45, 'yellow', 29.5], ['天王星', 19.2, 4, 'teal', 84], ['海王星', 30.1, 3.9, 'blue', 165]];
  D_('solarsystem', {
    subject: 'astro', doc: '太陽系：八大行星依序排列，大小與距離用壓縮比例（程式自動調整，標出實際距離 AU 與公轉週期）；orbits:true 畫成軌道俯視圖，會動',
    props: { orbits: 'true＝軌道俯視圖（會動）', only: "只畫前幾個 'inner'（內行星）", info: 'false＝不標數據' },
    keys: '行星名稱',
    build(n, D, s) {
      const S = D.S, list = s.only === 'inner' ? PL.slice(0, 4) : PL;
      if (s.orbits) { const R = d => S * (1.6 + Math.sqrt(d) * (s.only === 'inner' ? 4.2 : 1.55)); D.circle(0, 0, S * 0.8, { c: 'gold', lw: 1.6, f: 'yellow', fa: 0.9 }); list.forEach(([nm, d, sz, c]) => { D.circle(0, 0, R(d), { c: 'grey', lw: 0.8, op: 0.6 }); }); n.ss = { list, R };
        D.stage(); list.forEach(([nm, d, sz, c], i) => { const a = -0.6 - i * 0.7, x = R(d) * Math.cos(a), y = R(d) * Math.sin(a); D.key(nm); D.circle(x, y, S * (0.18 + Math.sqrt(sz) * 0.09), { c, lw: 1.2, f: c, fa: 0.8 }); D.key(null); D.label(nm, x, y, { size: 0.68, c: 'ink' }); }); return; }
      D.circle(-S * 3, 0, S * 3.2, { c: 'gold', lw: 1.6, f: 'yellow', fa: 0.85 }); D.text('太陽', -S * 2.0, 0, { size: 0.85, weight: 700, solo: true });
      let x = S * 1.4; list.forEach(([nm, d, sz, c, T], i) => { const r = S * (0.22 + Math.sqrt(sz) * 0.36); x += r; D.key(nm); D.circle(x, 0, r, { c, lw: 1.4, f: c, fa: 0.75 }); if (nm === '土星') D.ellipse(x, 0, r * 1.8, r * 0.45, { c: 'gold', lw: 2 }); D.key(null); D.text(nm, x, (i % 2 ? 1 : -1) * (S * 2.4) , { size: 0.72, weight: 700, ay: i % 2 ? 0 : 1 }); if (s.info !== false) D.text(d + ' AU・' + (T < 2 ? fmt(T * 365, 0) + ' 天' : fmt(T, 1) + ' 年'), x, (i % 2 ? 1 : -1) * (S * 3.4), { size: 0.58, ay: i % 2 ? 0 : 1, c: 'grey' }); x += r; const nr = list[i + 1] ? S * (0.22 + Math.sqrt(list[i + 1][2]) * 0.36) : 0; x += Math.max(S * 0.7, S * 3.4 - r - nr); });
      D.foot('大小、距離都不是真實比例（太陽系實際上非常空曠）；AU = 日地平均距離', { size: 0.7, c: 'grey', gap: 0.8 });
    },
    live(n, pen, t) { const F = n.ss; if (!F || !t) return; const ctx = pen.ctx, S = n.R.S; F.list.forEach(([nm, d, sz, c, T], i) => { const a = -0.6 - i * 0.7 - t * 2 / Math.sqrt(T) * 0.6, R = F.R(d); ctx.fillStyle = pen.col(c); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(R * Math.cos(a), R * Math.sin(a), S * (0.18 + Math.sqrt(sz) * 0.09) * 1.15, 0, 6.283); ctx.fill(); }); ctx.globalAlpha = 1; }
  });

  /* ---------- kepler ---------- */
  D_('kepler', {
    subject: 'astro', doc: '克卜勒定律：橢圓軌道（太陽在焦點）、相同時間掃過相同面積（近日點快、遠日點慢），位置用克卜勒方程式算。會動：{run:id} 行星依真實速度變化繞行',
    props: { e: '離心率 0–0.9（預設 0.6）', sectors: '畫幾塊等時間面積（預設 2）' },
    keys: "'orbit'、'sun'、'sector'",
    build(n, D, s) {
      const S = D.S, e = pk.clamp(num(s.e, 0.6), 0, 0.9), a = S * 7, b = a * Math.sqrt(1 - e * e), c = a * e, pos = M => { let E = M; for (let i = 0; i < 30; i++) E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return [a * Math.cos(E) + 0, -b * Math.sin(E)]; };
      n.kp = { pos };
      D.key('orbit'); D.ellipse(0, 0, a, b, { c: 'grey', lw: 1.6 }); D.key(null); D.key('sun'); D.circle(c, 0, S * 0.6, { c: 'gold', lw: 1.6, f: 'yellow', fa: 0.9 }); D.key(null); D.dot(-c, 0, S * 0.08, 'grey');
      D.stage(); const NS = Math.max(1, Math.min(3, num(s.sectors, 2))), dM = 2 * Math.PI / 12; [0, Math.PI - dM / 2, Math.PI / 2].slice(0, NS).forEach((M0, i) => { const pts = [[c, 0]]; for (let k = 0; k <= 16; k++) pts.push(pos(M0 - (i === 0 ? dM / 2 : 0) + dM * k / 16)); D.key('sector'); D.poly(pts, true, { c: pk.col(i), lw: 1.4, f: pk.col(i), fa: 0.35 }); D.key(null); });
      D.stage(); D.label("Perihelion: fastest", a, 0, { size: 0.75, c: 'red', dirs: [[1, 0], [1, -1]] }); D.label("Aphelion: slowest", -a, 0, { size: 0.75, c: 'blue', dirs: [[-1, 0], [-1, -1]] }); D.label('太陽（焦點）', c, 0, { size: 0.72, c: 'gold', dirs: [[0, 1], [0, -1]], r: S * 0.8 });
      D.foot('第一定律：軌道是橢圓，太陽在焦點　第二定律：相同時間掃過的面積相同　第三定律：T² ∝ a³', { size: 0.7, c: 'ink', gap: 0.7 });
    },
    live(n, pen, t) { const F = n.kp; if (!F || !t) return; const p = F.pos(t * 0.8), ctx = pen.ctx; ctx.fillStyle = pen.col('blue'); ctx.beginPath(); ctx.arc(p[0], p[1], n.R.S * 0.4, 0, 6.283); ctx.fill(); }
  });

  /* ---------- stellar ---------- */
  D_('stellar', {
    subject: 'astro', doc: '恆星的一生：依初始質量分兩條路線（類太陽：紅巨星→行星狀星雲→白矮星；大質量：紅超巨星→超新星→中子星或黑洞），大小顏色由程式畫；hr:true 改畫赫羅圖（主序帶、巨星、白矮星區）',
    props: { hr: 'true＝赫羅圖', mark: "赫羅圖上要標的星 [{name:'太陽', T:5800, L:1}]" },
    keys: "'low'、'high'、各階段名稱",
    build(n, D, s) {
      const S = D.S;
      if (s.hr) { const W = S * 15, H = S * 10, X = T => (Math.log10(40000) - Math.log10(T)) / (Math.log10(40000) - Math.log10(2500)) * W, Y = L => -(Math.log10(L) + 5) / 11 * H;
        D.arrow(0, 0, W + S * 0.6, 0, { c: 'ink', lw: 1.6, head: 8 }); D.arrow(0, 0, 0, -H - S * 0.6, { c: 'ink', lw: 1.6, head: 8 }); D.text('表面溫度（K，左熱右冷）', W / 2, S * 1.2, { size: 0.72, ay: 0 }); D.text('光度（太陽 = 1）', 0, -H - S * 0.8, { size: 0.72, ay: 1 });
        [30000, 10000, 6000, 3000].forEach(T => D.text(String(T), X(T), S * 0.3, { size: 0.6, ay: 0, c: 'grey' })); [1e-4, 1e-2, 1, 1e2, 1e4, 1e6].forEach(L => D.text(L >= 1 ? String(L) : L === 1e-2 ? '0.01' : '0.0001', -S * 0.3, Y(L), { size: 0.6, ax: 1, c: 'grey' }));
        D.stage(); const ms = []; for (let i = 0; i <= 20; i++) { const T = 35000 * Math.pow(3000 / 35000, i / 20); ms.push([X(T), Y(Math.pow(T / 5800, 6.5))]); } D.poly(ms, false, { c: 'blue', lw: 14, op: 0.25 }); D.label('主序帶', X(15000), Y(Math.pow(15000 / 5800, 6.5)), { size: 0.8, c: 'blue', dirs: [[-1, 1], [1, 1]] });
        const REG = [['紅巨星', 4200, 150, 1.1, 'red'], ['超巨星', 3800, 1e5, 0.8, 'red'], ['白矮星', 15000, 1e-3, 0.8, 'grey']]; REG.forEach(([t, T, L, h, c]) => D.ellipse(X(T), Y(L), S * 1.8, S * h, { c: null, f: c, fa: 0.25 }));
        D.stage(); arr(s.mark || [{ name: '太陽', T: 5800, L: 1 }]).forEach(m => { const x = X(num(m.T, 5800)), y = Y(num(m.L, 1)); D.dot(x, y, S * 0.22, 'gold'); D.label(String(m.name || ''), x, y, { size: 0.75, c: 'gold' }); }); REG.forEach(([t, T, L, h, c]) => D.label(t, X(T), Y(L), { size: 0.75, c, cands: [[X(T), Y(L)], [X(T), Y(L) + S * 0.6], [X(T), Y(L) - S * 0.6], [X(T) - S * 1.2, Y(L)], [X(T) + S * 1.2, Y(L)]] })); return; }
      const row = (y, list, key) => { let x = 0; list.forEach(([nm, r, c], i) => { const R = S * r; x += R; D.key(nm); D.circle(x, y, R, { c, lw: 1.4, f: c, fa: 0.6 }); D.key(null); D.text(nm, x, y + Math.max(R, S * 1.4) + S * 0.4, { size: 0.68, ay: 0, maxW: S * 3.6 }); if (i < list.length - 1) D.arrow(x + R + S * 0.25, y, x + R + S * 1.15, y, { c: 'grey', lw: 1.6, head: 7 }); x += R + S * 1.4; }); void key; };
      D.text('類似太陽（< 8 倍太陽質量）', 0, -S * 2.6, { size: 0.8, ax: 0, weight: 700, c: 'gold' }); row(0, [['星雲', 1.3, 'purple'], ['原恆星', 0.7, 'red'], ['主序星', 0.8, 'yellow'], ['紅巨星', 1.6, 'red'], ['行星狀星雲', 1.3, 'teal'], ['白矮星', 0.35, 'grey']], 'low');
      D.stage(); D.text('大質量（> 8 倍）', 0, S * 4.6, { size: 0.8, ax: 0, weight: 700, c: 'blue' }); row(S * 7.4, [['星雲', 1.3, 'purple'], ["Massive main-sequence star", 1.0, 'blue'], ['紅超巨星', 2.0, 'red'], ['超新星', 1.6, 'gold'], ["Neutron star or black hole", 0.4, 'ink']], 'high');
    }
  });
})(Kinema);

/* Kinema — 語文元件包：國文（詩詞直排、文言注釋）、英文（句子成分、字根字首、時態時間軸）、語言學（句法樹、母音圖）、外語（動詞變化表、五十音、韓文拼音） */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num;
  K.defPack('chinese', { name: '國文', keys: ['國文', '國語', '文言', '文言文', '白話', '古文', '詩詞', '新詩', '古詩', '填詞', '唐詩', '宋詞', '絕句', '律詩', '押韻', '韻腳', '對仗', '平仄', '注釋', '翻譯', '修辭', '譬喻', '轉化', '借代', '論語', '孟子', '莊子', '史記', '作者', '課文', '成語', '字義', '虛字', 'chinese', 'poem', 'poetry', 'classical chinese'],
    tip: '詩詞用 poem（直排、韻腳由程式標出），文言文逐字注釋用 gloss，文章結構用通用 hierarchy／mindmap，修辭比較用 cards。' });
  K.defPack('english', { name: '英文', keys: ['英文', '英語', '文法', '句型', '主詞', '動詞', '受詞', '補語', '修飾', '子句', '關係代名詞', '分詞', '不定詞', '時態', '現在完成', '過去完成', '進行式', '被動', '假設語氣', '單字', '字根', '字首', '字尾', '詞性', '學測英文', '多益', '托福', '雅思', 'english', 'grammar', 'tense', 'present perfect', 'subject', 'verb', 'object', 'clause', 'prefix', 'suffix', 'root', 'vocabulary'],
    tip: '句子結構用 sentence（標 S/V/O/C/M 成分），單字拆解用 wordparts，時態用 tenses（時間軸由程式畫）。其他外語也可用這些。' });
  K.defPack('linguistics', { name: '語言學', keys: ['語言學', '句法', '句法樹', '樹狀圖', '詞組', '名詞片語', '動詞片語', '音韻', '音標', '國際音標', '母音', '子音', '發音部位', '構詞', '語意', '語用', 'linguistics', 'syntax', 'syntax tree', 'phrase structure', 'phonetics', 'phonology', 'ipa', 'vowel', 'consonant', 'morphology'],
    tip: '句法結構用 syntaxtree（括號表示法，程式排版），母音位置用 vowelchart，構詞用 wordparts。' });
  K.defPack('foreign', { name: '外語（日、韓、西、法、德…）', keys: ['日文', '日語', '五十音', '平假名', '片假名', '韓文', '韓語', '諺文', '西班牙文', '西文', '法文', '法語', '德文', '德語', '義大利文', '葡萄牙文', '俄文', '動詞變化', '變位', '陰性', '陽性', '冠詞', '敬語', 'japanese', 'hiragana', 'katakana', 'korean', 'hangul', 'spanish', 'french', 'german', 'italian', 'conjugation', 'gender', 'article'],
    tip: '動詞變化用 conjugation（給各人稱的形式，詞尾由程式自動找出並上色），日文假名用 kana，韓文拼字用 hangul（字母組合由程式算），句子成分與單字拆解可用英文包的 sentence、wordparts。' });

  /* ---------- poem ---------- */
  const PUNC = /[，。、；：？！,.;:?!]/;
  D_('poem', {
    subject: 'chinese', doc: '詩詞：直排（由右到左）或橫排，每句一行，偶數句句尾的韻腳由程式標色；可在某些字旁加注解',
    props: { text: "全文，用，。分句：'床前明月光，疑是地上霜。舉頭望明月，低頭思故鄉。'", title: '題目', author: '作者', vertical: 'false＝橫排（預設直排）', notes: "{'疑':'懷疑、好像', '霜':'白色的霜'}（字或詞旁的小注）", rhyme: 'false＝不標韻腳' },
    keys: "'line1'…、'rhyme'、注解的字",
    build(n, D, s) {
      const S = D.S, lines = String(s.text || '床前明月光，疑是地上霜。舉頭望明月，低頭思故鄉。').split(PUNC).map(t => t.trim()).filter(Boolean).slice(0, 16), vt = s.vertical !== false, notes = s.notes || {}, cs = S * 1.6, col = S * 2.6;
      const maxL = Math.max(...lines.map(l => [...l].length)), NL = lines.length;
      const pos = (li, ci) => vt ? [-(li) * col, ci * cs] : [ci * cs, li * col * 0.9];
      if (s.title || s.author) { const t = (s.title ? String(s.title) : '') + (s.author ? '　' + s.author : ''); if (vt) { [...t].forEach((ch, i) => D.text(ch, col * 1.1, i * cs * 0.8, { size: 0.9, c: 'grey', weight: i < String(s.title || '').length ? 700 : 400, solo: true })); } else D.text(t, 0, -col * 0.8, { size: 0.95, ax: 0, c: 'grey', weight: 700 }); }
      const rhymeCh = []; lines.forEach((l, li) => { D.stage(); D.key('line' + (li + 1)); [...l].forEach((ch, ci) => { const [x, y] = pos(li, ci), last = ci === [...l].length - 1, rh = s.rhyme !== false && last && (li % 2 === 1 || (li === 0 && NL >= 4 && /[ā-ǜ]/.test('') )); if (rh) { D.key('rhyme'); D.circle(x, y, cs * 0.52, { c: 'red', lw: 2, f: 'red', fa: 0.12 }); D.key('line' + (li + 1)); rhymeCh.push(ch); } D.text(ch, x, y, { size: 1.15, weight: 500, solo: true }); }); D.key(null); });
      D.stage(); const flat = lines.join(''); Object.keys(notes).slice(0, 8).forEach((w, k) => { let li = -1, ci = -1; lines.forEach((l, i) => { const j = l.indexOf(w); if (j >= 0 && li < 0) { li = i; ci = [...l.slice(0, j)].length; } }); if (li < 0) return; const len = [...w].length, [x0, y0] = pos(li, ci), [x1, y1] = pos(li, ci + len - 1); D.key(w);
        if (vt) { D.line(x0 + cs * 0.62, y0 - cs * 0.45, x1 + cs * 0.62, y1 + cs * 0.45, { c: 'blue', lw: 2 }); const nt = String(notes[w]); [...nt].slice(0, 12).forEach((ch, i) => D.text(ch, x0 + cs * 0.62 + S * 0.55, y0 - cs * 0.3 + i * S * 0.72, { size: 0.62, c: 'blue', solo: true })); }
        else { D.line(x0 - cs * 0.45, y0 + cs * 0.55, x1 + cs * 0.45, y1 + cs * 0.55, { c: 'blue', lw: 2 }); D.text(String(notes[w]), (x0 + x1) / 2, y0 + cs * 0.62, { size: 0.62, ay: 0, c: 'blue' }); } D.key(null); void k; }); void flat;
      if (rhymeCh.length && s.rhyme !== false) D.foot('韻腳：' + rhymeCh.join('、') + (NL === 4 ? '（絕句）' : NL === 8 ? '（律詩）' : ''), { size: 0.78, c: 'red', gap: 0.7 });
      void maxL;
    }
  });

  /* ---------- gloss ---------- */
  D_('gloss', {
    subject: 'chinese', doc: '文言文逐字注釋：原文橫排，指定的字詞底下畫線並用引線把解釋排在下方（自動錯開不重疊），最後可附白話翻譯',
    props: { text: "原文 '學而時習之，不亦說乎'", notes: "{'時':'按時', '習':'複習', '說':'同「悅」，高興'}", translation: '白話翻譯（選用）' },
    keys: '注釋的字詞、"translation"',
    build(n, D, s) {
      const S = D.S, t = String(s.text || '學而時習之，不亦說乎'), notes = s.notes || {}, chars = [...t], cw = S * 1.5, rowN = Math.min(18, chars.length), rows = Math.ceil(chars.length / rowN);
      const P = i => [(i % rowN) * cw, Math.floor(i / rowN) * S * 7]; chars.forEach((ch, i) => { const [x, y] = P(i); D.text(ch, x, y, { size: 1.2, solo: true }); });
      D.stage(); const used = new Set(), items = [];
      Object.keys(notes).slice(0, 10).forEach((w, k) => { let j = -1, from = 0; while ((j = t.indexOf(w, from)) >= 0) { const st = [...t.slice(0, j)].length; if (![...Array([...w].length).keys()].some(q => used.has(st + q))) break; from = j + 1; } if (j < 0) return; const st = [...t.slice(0, j)].length, len = [...w].length; for (let q = 0; q < len; q++) used.add(st + q); const [x0, y0] = P(st), [x1] = P(st + len - 1); const c = pk.col(k); D.key(w); D.line(x0 - cw * 0.45, y0 + S * 0.85, x1 + cw * 0.45, y0 + S * 0.85, { c, lw: 2.2 }); D.key(null); items.push({ w, x: (x0 + x1) / 2, y: y0 + S * 0.9, c, note: String(notes[w]) }); });
      D.stage(); const lanes = []; items.sort((a, b) => a.x - b.x).forEach(q => { const str = q.w + '：' + q.note, [w] = D.measure(str, { size: 0.72 }); let lane = 0; while ((lanes[lane] || []).some(([a, b]) => q.x - w / 2 < b + S * 0.4 && q.x + w / 2 > a - S * 0.4)) lane++; (lanes[lane] = lanes[lane] || []).push([q.x - w / 2, q.x + w / 2]); const ly = q.y + S * 0.9 + lane * S * 1.25; D.key(q.w); D.line(q.x, q.y, q.x, ly - S * 0.1, { c: q.c, lw: 1 }); D.text(str, q.x, ly, { size: 0.72, ay: 0, c: q.c }); D.key(null); });
      if (s.translation) { D.stage(); D.key('translation'); D.foot('譯：' + String(s.translation), { size: 0.8, maxW: Math.max(S * 16, rowN * cw), c: 'ink', gap: 1 }); D.key(null); } void rows;
    }
  });

  /* ---------- sentence ---------- */
  const ROLE = { S: ['主詞', 'blue'], V: ['動詞', 'red'], O: ['受詞', 'green'], IO: ['間接受詞', 'teal'], DO: ['直接受詞', 'green'], C: ['補語', 'purple'], M: ['修飾語', 'gold'], A: ['副詞', 'gold'], CONJ: ['連接詞', 'grey'], X: ['', 'grey'] };
  D_('sentence', {
    subject: 'english', doc: '句子成分分析：每個詞組底下標上主詞 S、動詞 V、受詞 O、補語 C、修飾 M（顏色區分），修飾語可畫箭頭指向被修飾的詞；可放句型名稱。任何語言都適用',
    props: { parts: "[['The tall boy','S'], ['gave','V'], ['me','IO'], ['a book','DO'], ['yesterday','M']]", pattern: "句型名稱（選用）'S + V + IO + DO'", mods: "修飾關係 [[修飾語序號, 被修飾序號]]（從 0 開始）", translation: '翻譯（選用）' },
    keys: '詞組文字',
    also: ['foreign', 'linguistics'],
    build(n, D, s) {
      const S = D.S, P = arr(s.parts || [['I', 'S'], ['love', 'V'], ['music', 'O']]).slice(0, 12).map(p => Array.isArray(p) ? [String(p[0]), String(p[1] || 'X').toUpperCase()] : [String(p), 'X']); let x = 0; const box = [];
      P.forEach(([w, r], i) => { const R = ROLE[r] || ROLE.X, c = R[1], tag = r + (R[0] ? ' ' + R[0] : ''), [ww] = D.measure(w, { size: 1.15 }), [wt] = D.measure(tag, { size: 0.66, weight: 700 }), tw = Math.max(ww, wt), cx = x + tw / 2; D.key(w); D.text(w, cx, 0, { size: 1.15, c: 'ink', weight: 500 }); D.line(cx - ww / 2, S * 0.95, cx + ww / 2, S * 0.95, { c, lw: 3 }); D.text(tag, cx, S * 1.25, { size: 0.66, ay: 0, c, weight: 700 }); D.key(null); box.push([cx - ww / 2, cx + ww / 2]); x += tw + S * 0.75; });
      const mods = arr(s.mods); if (mods.length) { D.stage(); mods.slice(0, 6).forEach(([a, b], k) => { if (!box[a] || !box[b]) return; const xa = (box[a][0] + box[a][1]) / 2, xb = (box[b][0] + box[b][1]) / 2, h = S * (1.6 + k * 0.6 + Math.abs(a - b) * 0.25); D.curve([[xa, -S * 0.8], [(xa + xb) / 2, -S * 0.8 - h], [xb, -S * 0.8]], { c: 'gold', lw: 1.6 }); D.arrow(xb + (xa - xb) * 0.04, -S * 0.8 - h * 0.18, xb, -S * 0.75, { c: 'gold', lw: 1.6, head: 7 }); }); }
      if (s.pattern) D.foot('句型：' + String(s.pattern), { size: 0.85, weight: 700, c: 'teal', gap: 0.9 });
      if (s.translation) D.foot(String(s.translation), { size: 0.78, c: 'grey', gap: s.pattern ? 0.3 : 0.9 });
    }
  });

  /* ---------- wordparts ---------- */
  D_('wordparts', {
    subject: 'english', doc: '單字拆解：字首、字根、字尾分色方塊，各自的意思寫在下方，合起來的意思寫在最下面；可附同字根的其他單字',
    props: { word: "'unbelievable'", parts: "[['un','不','prefix'], ['believ','相信','root'], ['able','能夠…的','suffix']]", meaning: "整個字的意思 '難以置信的'", related: "同字根單字 ['believer','disbelief']" },
    keys: "'prefix'、'root'、'suffix'",
    also: ['foreign', 'linguistics'],
    build(n, D, s) {
      const S = D.S, P = arr(s.parts || [['un', '不', 'prefix'], ['believ', '相信', 'root'], ['able', '能夠…的', 'suffix']]).slice(0, 6), CC = { prefix: 'blue', root: 'red', suffix: 'green' }, NM = { prefix: '字首', root: '字根', suffix: '字尾' }; let x = 0;
      P.forEach(([pt, mean, kind], i) => { const k = String(kind || (i === 0 && P.length > 1 ? 'prefix' : i === P.length - 1 && P.length > 1 ? 'suffix' : 'root')), c = CC[k] || 'purple', [w] = D.measure(String(pt), { size: 1.5, weight: 700 }), bw = Math.max(w + S * 1, D.measure(String(mean), { size: 0.75 })[0] + S * 0.6); D.stage(); D.key(k); D.rect(x, -S * 1.2, bw, S * 2.4, 6, { c, lw: 2, f: c, fa: 0.15 }); D.text(String(pt), x + bw / 2, 0, { size: 1.5, weight: 700, c, solo: true }); D.text(NM[k] || '', x + bw / 2, -S * 1.5, { size: 0.62, ay: 1, c: 'grey' }); D.text(String(mean), x + bw / 2, S * 1.6, { size: 0.75, ay: 0, c }); D.key(null); x += bw + (i < P.length - 1 ? S * 0.9 : 0); if (i < P.length - 1) D.text('+', x - S * 0.45, 0, { size: 1, c: 'grey' }); });
      D.stage(); D.foot((s.word ? String(s.word) + ' = ' : '') + String(s.meaning || ''), { size: 1.05, weight: 700, c: 'ink', gap: 1 }); if (arr(s.related).length) D.foot('同字根：' + arr(s.related).slice(0, 6).join('、'), { size: 0.75, c: 'grey', gap: 0.3 });
    }
  });

  /* ---------- tenses ---------- */
  const TN = { 'simple present': ['現在簡單式', 'now', 'habit'], 'present continuous': ['現在進行式', 'now', 'span'], 'present perfect': ['現在完成式', 'past-now', 'arrow'], 'present perfect continuous': ['現在完成進行式', 'past-now', 'wave'], 'simple past': ['過去簡單式', 'past', 'point'], 'past continuous': ['過去進行式', 'past', 'span'], 'past perfect': ['過去完成式', 'pastpast', 'arrow'], 'simple future': ['未來簡單式', 'future', 'point'], 'future continuous': ['未來進行式', 'future', 'span'], 'future perfect': ['未來完成式', 'now-future', 'arrow'] };
  D_('tenses', {
    subject: 'english', doc: '時態時間軸：過去、現在、未來一條線，每個時態的動作範圍（一點、持續、從過去到現在）由程式畫在軸上並附例句；可同時比較幾個時態',
    props: { tenses: "['simple past', 'present perfect']（英文名稱）", examples: "例句 {'present perfect':'I have lived here for 3 years.'}" },
    keys: '時態名稱',
    build(n, D, s) {
      const S = D.S, L = arr(s.tenses || ['simple past', 'present perfect']).map(t => String(t).toLowerCase()).filter(t => TN[t]).slice(0, 4), W = S * 16, X = { pastpast: W * 0.12, past: W * 0.3, now: W * 0.55, future: W * 0.82 }, ex = s.examples || {};
      L.forEach((t, i) => { const y = i * S * 3.6, [zh, where, shape] = TN[t], c = pk.col(i); D.arrow(0, y, W + S * 0.6, y, { c: 'grey', lw: 1.6, head: 8 }); D.line(X.now, y - S * 0.5, X.now, y + S * 0.5, { c: 'ink', lw: 2 }); if (i === 0) { D.text('過去', X.past, y - S * 2.2, { size: 0.68, ay: 1, c: 'grey' }); D.text('現在', X.now, y - S * 2.2, { size: 0.68, ay: 1, c: 'grey' }); D.text('未來', X.future, y - S * 2.2, { size: 0.68, ay: 1, c: 'grey' }); }
        D.stage(); D.key(t); const seg = (a, b) => { D.line(a, y, b, y, { c, lw: 6, op: 0.7 }); }; const xa = where === 'past-now' ? X.past - W * 0.12 : where === 'now-future' ? X.now : X[where] || X.now;
        if (shape === 'point') D.dot(X[where], y, S * 0.35, c); else if (shape === 'span') seg(X[where] - W * 0.08, X[where] + W * 0.08); else if (shape === 'habit') [-2, -1, 0, 1, 2].forEach(k => D.dot(X.now + k * W * 0.06, y, S * 0.2, c)); else if (shape === 'arrow') { const xb = where === 'pastpast' ? X.past : where === 'now-future' ? X.future : X.now; if (where === 'pastpast') { D.dot(X.pastpast, y, S * 0.3, c); D.line(X.past, y - S * 0.5, X.past, y + S * 0.5, { c: 'ink', lw: 1.4, dash: [3, 3] }); } D.arrow(where === 'pastpast' ? X.pastpast : xa, y, xb, y, { c, lw: 4, head: 11 }); } else { const pts = []; for (let k = 0; k <= 30; k++) { const xx = xa + (X.now - xa) * k / 30; pts.push([xx, y + Math.sin(k * 1.3) * S * 0.25]); } D.poly(pts, false, { c, lw: 3 }); }
        D.text(zh + '　' + t, 0, y - S * 0.7, { size: 0.75, ax: 0, ay: 1, weight: 700, c }); if (ex[t]) D.text(String(ex[t]), W, y + S * 0.7, { size: 0.7, ax: 1, ay: 0, c: 'ink' }); D.key(null); });
    }
  });

  /* ---------- syntaxtree ---------- */
  function parseBr(t) { let i = 0; const s = String(t).trim(); function node() { while (s[i] === ' ') i++; if (s[i] === '[') { i++; let lab = ''; while (i < s.length && !/[\s\[\]]/.test(s[i])) lab += s[i++]; const kids = []; for (;;) { while (s[i] === ' ') i++; if (s[i] === ']') { i++; break; } if (i >= s.length) break; if (s[i] === '[') kids.push(node()); else { let w = ''; while (i < s.length && !/[\[\]]/.test(s[i])) w += s[i++]; w = w.trim(); if (w) kids.push({ lab: w, leaf: true, kids: [] }); } } return { lab, kids }; } let w = ''; while (i < s.length && !/[\[\]]/.test(s[i])) w += s[i++]; return { lab: w.trim(), leaf: true, kids: [] }; } return node(); }
  D_('syntaxtree', {
    subject: 'linguistics', doc: "句法樹：用括號表示法 '[S [NP the cat] [VP sat [PP on [NP the mat]]]]'，程式排版（字都在最底下一排、節點在子節點正上方）",
    props: { tree: '括號表示法字串', triangle: 'true＝最底層的詞組用三角形省略' },
    keys: '節點標籤，例 "VP"',
    also: ['english', 'foreign'],
    build(n, D, s) {
      const S = D.S, T = parseBr(s.tree || '[S [NP the cat] [VP sat [PP on [NP the mat]]]]'); let lx = 0, depth = 0;
      const lay = (nd, d) => { depth = Math.max(depth, d); if (nd.leaf) { const [w] = D.measure(nd.lab, { size: 0.95 }); nd.x = lx + w / 2; lx += w + S * 0.9; nd.d = d; return; } nd.kids.forEach(k => lay(k, d + 1)); if (!nd.kids.length) { nd.x = lx; lx += S * 1.5; } else nd.x = (nd.kids[0].x + nd.kids[nd.kids.length - 1].x) / 2; nd.d = d; };
      lay(T, 0); const dy = S * 2.2, leafY = depth * dy;
      const hh = D.measure('Ag', { size: 0.95 })[1] / 2 + 3, draw = (nd, st) => { const y = nd.leaf ? leafY : nd.d * dy; if (!nd.leaf) { D.key(nd.lab); D.text(nd.lab, nd.x, y, { size: 0.95, weight: 700, c: 'blue' }); D.key(null); nd.kids.forEach(k => { const ky = k.leaf ? leafY : k.d * dy; D.line(nd.x, y + hh, k.x, ky - hh, { c: 'grey', lw: 1.4 }); draw(k, st + 1); }); } else D.text(nd.lab, nd.x, y, { size: 0.95, c: 'ink', solo: true }); };
      draw(T, 0);
    }
  });

  /* ---------- vowelchart ---------- */
  const VW = { i: [0, 0, 0], y: [0, 0, 1], 'ɨ': [0.5, 0, 0], 'ʉ': [0.5, 0, 1], 'ɯ': [1, 0, 0], u: [1, 0, 1], 'ɪ': [0.2, 0.18, 0], 'ʏ': [0.26, 0.18, 1], 'ʊ': [0.82, 0.18, 1], e: [0, 1 / 3, 0], 'ø': [0, 1 / 3, 1], 'ɘ': [0.5, 1 / 3, 0], 'ɤ': [1, 1 / 3, 0], o: [1, 1 / 3, 1], 'ə': [0.5, 0.5, 0], 'ɛ': [0, 2 / 3, 0], 'œ': [0, 2 / 3, 1], 'ɜ': [0.5, 2 / 3, 0], 'ʌ': [1, 2 / 3, 0], 'ɔ': [1, 2 / 3, 1], 'æ': [0, 0.85, 0], 'ɐ': [0.5, 0.83, 0], a: [0, 1, 0], 'ɑ': [1, 1, 0], 'ɒ': [1, 1, 1] };
  D_('vowelchart', {
    subject: 'linguistics', doc: '國際音標母音圖（梯形）：前／央／後、高／中／低，圓唇在右；給要標的母音（或語言 english 預設一組），位置由程式查表放好',
    props: { vowels: "['i','ɪ','e','æ','ʌ','ɑ','ɔ','u']（不給＝全部）", hl: '要強調的母音', lang: "'english'＝標出英語母音" },
    keys: '母音符號',
    build(n, D, s) {
      const S = D.S, W = S * 13, H = S * 10, P = (bx, hy) => { const left = hy * W * 0.4; return [left + bx * (W - left), hy * H]; };
      const corners = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)]; D.poly(corners, true, { c: 'ink', lw: 2 }); [1 / 3, 2 / 3].forEach(h => { const a = P(0, h), b = P(1, h); D.line(a[0], a[1], b[0], b[1], { c: 'grey', lw: 1 }); }); const m0 = P(0.5, 0), m1 = P(0.5, 1); D.line(m0[0], m0[1], m1[0], m1[1], { c: 'grey', lw: 1 });
      [['前', 0], ['央', 0.5], ['後', 1]].forEach(([t, b]) => { const p = P(b, 0); D.text(t, p[0], -S * 1.3, { size: 0.75, ay: 1, c: 'grey' }); }); [['高（閉）', 0], ['中高', 1 / 3], ['中低', 2 / 3], ['低（開）', 1]].forEach(([t, h]) => { const p = P(0, h); D.text(t, p[0] - S * 1.8, p[1], { size: 0.7, ax: 1, c: 'grey' }); });
      const EN = ['i', 'ɪ', 'e', 'ɛ', 'æ', 'ə', 'ʌ', 'ɑ', 'ɔ', 'o', 'ʊ', 'u', 'ɜ'], list = arr(s.vowels).length ? arr(s.vowels) : s.lang === 'english' ? EN : Object.keys(VW), hl = arr(s.hl).map(String);
      D.stage(); list.forEach(v => { const q = VW[v]; if (!q) return; const p = P(q[0], q[1]), x = p[0] + (q[2] ? S * 0.6 : -S * 0.6), on = hl.includes(v); D.key(v); D.dot(p[0], p[1], S * 0.1, 'ink'); D.text(v, x, p[1], { size: 1.0, c: on ? 'red' : q[2] ? 'purple' : 'blue', weight: on ? 700 : 500, bg: true }); D.key(null); });
      D.foot('藍＝不圓唇　紫＝圓唇（同位置成對時，左不圓、右圓）', { size: 0.7, c: 'grey', gap: 0.7 });
    }
  });

  /* ---------- conjugation ---------- */
  D_('conjugation', {
    subject: 'foreign', doc: '動詞變化表：給動詞與各人稱（可多個時態欄）的形式，程式自動找出共同詞幹，把變化的詞尾上色，一眼看出規則',
    props: { verb: "'hablar'", lang: "'西班牙文'", persons: "['yo','tú','él/ella','nosotros','vosotros','ellos']", forms: "{'現在式':['hablo','hablas','habla','hablamos','habláis','hablan'], '過去式':[…]}", meaning: "'說'" },
    keys: '時態名稱',
    build(n, D, s) {
      const S = D.S, P = arr(s.persons || ['yo', 'tú', 'él/ella', 'nosotros', 'vosotros', 'ellos']).map(String), F = s.forms || { 現在式: ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan'] }, T = Object.keys(F).slice(0, 4);
      const pw = Math.max(...P.map(p => D.measure(p, { size: 0.85 })[0])) + S * 1, cws = T.map(t => Math.max(D.measure(t, { size: 0.85, weight: 700 })[0], ...arr(F[t]).map(f => D.measure(String(f), { size: 1 })[0])) + S * 1.4), rh = S * 1.5, W = pw + cws.reduce((a, b) => a + b, 0);
      D.text(String(s.verb || 'hablar') + (s.meaning ? '（' + s.meaning + '）' : '') + (s.lang ? '　' + s.lang : ''), 0, -rh * 1.2, { size: 1.1, ax: 0, weight: 700 });
      D.rect(0, -rh * 0.5, W, rh * (P.length + 1), 4, { c: 'grey', lw: 1.4 }); D.line(0, rh * 0.5, W, rh * 0.5, { c: 'grey', lw: 1.4 });
      P.forEach((p, i) => D.text(p, S * 0.5, rh * (i + 1), { size: 0.85, ax: 0, c: 'grey' }));
      let x = pw; T.forEach((t, j) => { const forms = arr(F[t]).map(String); let pre = forms[0] || ''; forms.forEach(f => { let k = 0; while (k < pre.length && k < f.length && pre[k] === f[k]) k++; pre = pre.slice(0, k); }); D.stage(); D.key(t); D.text(t, x + cws[j] / 2, 0, { size: 0.85, weight: 700, c: pk.col(j) }); forms.slice(0, P.length).forEach((f, i) => { const stem = f.slice(0, pre.length), end = f.slice(pre.length), [w1] = D.measure(stem, { size: 1 }), [w2] = D.measure(end, { size: 1, weight: 700 }), x0 = x + cws[j] / 2 - (w1 + w2) / 2; D.text(stem, x0, rh * (i + 1), { size: 1, ax: 0, c: 'ink', solo: true }); D.text(end, x0 + w1, rh * (i + 1), { size: 1, ax: 0, weight: 700, c: 'red', solo: true }); }); D.key(null); D.line(x, -rh * 0.5, x, rh * (P.length + 0.5), { c: 'grey', lw: 1 }); x += cws[j]; });
      D.foot('紅色＝隨人稱變化的詞尾（共同詞幹由程式找出）', { size: 0.7, c: 'grey', gap: 0.6 });
    }
  });

  /* ---------- kana ---------- */
  const KR = ['', 'k', 's', 't', 'n', 'h', 'm', 'y', 'r', 'w'], KV = ['a', 'i', 'u', 'e', 'o'];
  const HIRA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもや　ゆ　よらりるれろわ　　　を', KATA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤ　ユ　ヨラリルレロワ　　　ヲ';
  const ROMA = { si: 'shi', ti: 'chi', tu: 'tsu', hu: 'fu' };
  D_('kana', {
    subject: 'foreign', doc: '日文五十音表（平假名或片假名），羅馬拼音由程式產生；可強調某幾行（例 か行）或某些字',
    props: { kind: "'hira' 平假名（預設）｜'kata' 片假名｜'both'", rows: "只顯示某幾行 ['a','k','s']（選用）", hl: "強調的字 ['し','つ']", romaji: 'false＝不標拼音' },
    keys: "行名，例 'k'（か行）",
    build(n, D, s) {
      const S = D.S, kind = s.kind || 'hira', rows = arr(s.rows).length ? arr(s.rows).map(r => { r = String(r).toLowerCase().replace(/行$/, ''); const J = { 'あ': 'a', 'か': 'k', 'さ': 's', 'た': 't', 'な': 'n', 'は': 'h', 'ま': 'm', 'や': 'y', 'ら': 'r', 'わ': 'w' }; if (J[r[0]]) r = J[r[0]]; if (r.length > 1 && r !== 'a') r = r[0]; return r === 'a' ? '' : r; }) : KR,   /* 'ka'、'か行' 都當成 k 行 */ hl = arr(s.hl).map(String), cw = S * (kind === 'both' ? 3.2 : 2.4), rh = S * 2.4;
      KV.forEach((v, j) => D.text(v, (j + 0.5) * cw + S * 1.6, -S * 0.2, { size: 0.75, ay: 1, c: 'grey' }));
      rows.forEach((r, i) => { const ri = KR.indexOf(r); if (ri < 0) return; D.stage(); D.key(r || 'a'); D.text((r || '—') + (r ? '' : ''), S * 0.8, (i + 0.5) * rh, { size: 0.75, c: 'grey' });
        KV.forEach((v, j) => { const h = HIRA[ri * 5 + j], k = KATA[ri * 5 + j]; if (!h || h === '　') return; const x = (j + 0.5) * cw + S * 1.6, y = (i + 0.5) * rh, on = hl.includes(h) || hl.includes(k), rm = ROMA[r + v] || (r === '' ? v : r + v);
          D.rect(x - cw / 2 + 2, y - rh / 2 + 2, cw - 4, rh - 4, 4, { c: on ? 'red' : 'grey', lw: on ? 2 : 0.8, f: on ? 'red' : null, fa: 0.12 });
          D.text(kind === 'kata' ? k : kind === 'both' ? h + ' ' + k : h, x, y - (s.romaji === false ? 0 : S * 0.3), { size: 1.15, solo: true, c: on ? 'red' : 'ink' }); if (s.romaji !== false) D.text(rm, x, y + S * 0.7, { size: 0.6, c: 'grey', solo: true }); }); D.key(null); });
      if (!arr(s.rows).length) { D.stage(); const y = (rows.length + 0.5) * rh, x = 0.5 * cw + S * 1.6; D.rect(x - cw / 2 + 2, y - rh / 2 + 2, cw - 4, rh - 4, 4, { c: 'grey', lw: 0.8 }); D.text(kind === 'kata' ? 'ン' : kind === 'both' ? 'ん ン' : 'ん', x, y - S * 0.3, { size: 1.15, solo: true }); D.text('n', x, y + S * 0.7, { size: 0.6, c: 'grey', solo: true }); }
    }
  });

  /* ---------- hangul ---------- */
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const RM = { CHO: ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'], JUNG: ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'], JONG: ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'] };
  D_('hangul', {
    subject: 'foreign', doc: '韓文拼字：每個字拆成初聲＋中聲（＋終聲）字母，或把字母組成字（用 Unicode 規則由程式算），附羅馬拼音',
    props: { word: "要拆解的韓文 '한국어'", build: "要組合的字母 [['ㅎ','ㅏ','ㄴ']]（選用）" },
    keys: '每個字',
    build(n, D, s) {
      const S = D.S; let syl = [];
      if (arr(s.build).length) syl = arr(s.build).slice(0, 6).map(b => { const c = CHO.indexOf(b[0]), j = JUNG.indexOf(b[1]), f = b[2] ? JONG.indexOf(b[2]) : 0; return c >= 0 && j >= 0 ? String.fromCharCode(0xAC00 + (c * 21 + j) * 28 + Math.max(0, f)) : '?'; });
      else syl = [...String(s.word || '한국어')].filter(ch => ch >= '가' && ch <= '힣').slice(0, 6);
      let x = 0; const rom = [];
      syl.forEach((ch, i) => { const k = ch.charCodeAt(0) - 0xAC00, c = Math.floor(k / 588), j = Math.floor((k % 588) / 28), f = k % 28, parts = [[CHO[c], '初聲', 'blue', RM.CHO[c]], [JUNG[j], '中聲', 'red', RM.JUNG[j]]].concat(f ? [[JONG[f], '終聲', 'green', RM.JONG[f]]] : []); rom.push(RM.CHO[c] + RM.JUNG[j] + RM.JONG[f]);
        D.key(ch); const w = S * 2.2 * parts.length; D.text(ch, x + w / 2, 0, { size: 2.4, weight: 700, solo: true }); D.text(rom[i], x + w / 2, -S * 2.1, { size: 0.7, ay: 1, c: 'grey' }); D.stage(); parts.forEach(([jm, nm, cc, r], q) => { const px = x + S * 1.1 + q * S * 2.2; D.line(x + w / 2, S * 1.5, px, S * 2.6, { c: 'grey', lw: 1 }); D.rect(px - S * 0.9, S * 2.7, S * 1.8, S * 1.8, 4, { c: cc, lw: 1.6, f: cc, fa: 0.12 }); D.text(jm, px, S * 3.6, { size: 1.2, solo: true, c: cc }); D.text(nm, px, S * 4.8, { size: 0.58, ay: 0, c: cc }); D.text(r || '（不發音）', px, S * 5.6, { size: 0.55, ay: 0, c: 'grey' }); }); D.key(null); x += w + S * 1.2; });
      D.foot('拼音：' + rom.join('-'), { size: 0.85, gap: 0.6, c: 'ink' });
    }
  });
})(Kinema);

/* Kinema — 社會科元件包：歷史（朝代長條，依年份比例）、地理（氣候圖、人口金字塔、等高線與剖面、經緯度地球）、經濟（供需、生產可能曲線、成本曲線） */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('history', { name: '歷史', keys: ['歷史', '朝代', '年代', '世紀', '王朝', '戰爭', '革命', '帝國', '文明', '史前', '中國史', '台灣史', '世界史', '西洋史', '古代', '中世紀', '文藝復興', '工業革命', '清朝', '唐朝', '宋朝', '明朝', '漢朝', '秦朝', '日治', 'history', 'dynasty', 'century', 'empire', 'revolution', 'war', 'civilization'],
    tip: '朝代或時期長短用 dynasty（依年份比例畫，可用內建 preset），事件順序用通用 timeline，因果用 relation／process，比較用 cards。' });
  K.defPack('geo', { name: '地理', keys: ['地理', '氣候', '氣溫', '雨量', '降水', '氣候圖', '人口', '人口金字塔', '高齡化', '少子化', '等高線', '地形', '剖面', '經緯度', '緯度', '經度', '赤道', '時區', '地圖', '比例尺', 'geography', 'climate', 'climograph', 'population pyramid', 'contour', 'latitude', 'longitude', 'topographic', 'time zone'],
    tip: '氣候用 climograph（月均溫折線＋雨量長條），人口結構用 poppyramid，地形用 contour（等高線與剖面由程式算），經緯度與位置用 globe。' });
  K.defPack('econ', { name: '經濟', neg: ['需求層次', '馬斯洛'], keys: ['經濟', '經濟學', '供給', '需求', '供需', '均衡', '價格', '數量', '彈性', '價格上限', '價格下限', '剩餘', '消費者剩餘', '生產者剩餘', '機會成本', '生產可能', '邊際', '成本', '平均成本', '邊際成本', '利潤', '獨占', '完全競爭', 'gdp', '通膨', 'economics', 'supply', 'demand', 'equilibrium', 'elasticity', 'surplus', 'opportunity cost', 'ppf', 'marginal cost', 'price ceiling', 'price floor'],
    tip: '供需與均衡用 supplydemand（給直線參數，均衡點、剩餘、價格管制的短缺過剩由程式算），機會成本用 ppf，廠商成本用 costcurves。' });

  /* ---------- dynasty ---------- */
  const PRE = { china: [['夏', -2070, -1600], ['商', -1600, -1046], ['周', -1046, -256], ['秦', -221, -207], ['漢', -202, 220], ['三國', 220, 280], ['晉', 266, 420], ['南北朝', 420, 589], ['隋', 581, 618], ['唐', 618, 907], ['五代十國', 907, 979], ['宋', 960, 1279], ['元', 1271, 1368], ['明', 1368, 1644], ['清', 1644, 1912], ['民國', 1912, 2030]], taiwan: [['史前', -3000, 1624], ['荷西', 1624, 1662], ['明鄭', 1662, 1683], ['清治', 1683, 1895], ['日治', 1895, 1945], ['戰後', 1945, 2030]], europe: [['古希臘', -800, -146], ['羅馬', -509, 476], ['中世紀', 476, 1453], ['文藝復興', 1300, 1600], ['啟蒙', 1650, 1800], ['工業革命', 1760, 1900], ['現代', 1900, 2030]], japan: [['繩文', -14000, -300], ['彌生', -300, 250], ['古墳', 250, 538], ['飛鳥', 538, 710], ['奈良', 710, 794], ['平安', 794, 1185], ['鎌倉', 1185, 1333], ['室町', 1336, 1573], ['安土桃山', 1573, 1603], ['江戶', 1603, 1868], ['明治後', 1868, 2030]] };
  D_('dynasty', {
    subject: 'history', doc: '朝代／時期長條：寬度依實際年數比例，重疊的時期自動分到上下層；可用 preset（china 中國、taiwan 台灣、europe 歐洲、japan 日本）或自己給，events 標事件年份',
    props: { preset: "'china'｜'taiwan'｜'europe'｜'japan'", periods: "[['唐',618,907], ['宋',960,1279]]（年份，西元前用負數）", from: '只畫這年以後', to: '只畫這年以前', events: "[[1911,'辛亥革命']]", hl: '要強調的時期' },
    keys: '時期名稱',
    build(n, D, s) {
      const S = D.S; let P = (arr(s.periods).length ? arr(s.periods) : PRE[s.preset] || PRE.china).map(p => [String(p[0]), num(p[1], 0), num(p[2], 0)]);
      const f = s.from != null ? num(s.from, -1e9) : -1e9, t = s.to != null ? num(s.to, 1e9) : 1e9; P = P.filter(p => p[2] > f && p[1] < t).map(p => [p[0], Math.max(p[1], f), Math.min(p[2], t, new Date().getFullYear())]);
      if (!P.length) return; const a = Math.min(...P.map(p => p[1])), b = Math.max(...P.map(p => p[2])), W = S * 20, X = y => (y - a) / (b - a) * W, lanes = [];
      D.arrow(0, 0, W + S * 0.8, 0, { c: 'ink', lw: 1.6, head: 8 }); pk.ticks(a, b, 7).forEach(y => { if (y < a || y > b) return; D.line(X(y), -S * 0.2, X(y), S * 0.2, { c: 'ink', lw: 1 }); D.text(y < 0 ? '前' + (-y) : String(y), X(y), S * 0.4, { size: 0.6, ay: 0, c: 'grey' }); });
      D.stage(); const hl = arr(s.hl).map(String);
      P.forEach((p, i) => { let L = 0; while ((lanes[L] || []).some(q => p[1] < q[1] && p[2] > q[0])) L++; (lanes[L] = lanes[L] || []).push([p[1], p[2]]); const x0 = X(p[1]), x1 = X(p[2]), y = -S * 1.0 - L * S * 1.6, c = hl.includes(p[0]) ? 'red' : pk.col(i), w = x1 - x0, [tw] = D.measure(p[0], { size: 0.72 });
        D.key(p[0]); D.rect(x0, y - S * 1.2, Math.max(2, w), S * 1.2, 2, { c, lw: 1.2, f: c, fa: hl.includes(p[0]) ? 0.55 : 0.3 }); if (tw + 4 < w) D.text(p[0], (x0 + x1) / 2, y - S * 0.6, { size: 0.72, solo: true, weight: hl.includes(p[0]) ? 700 : 400 }); else { p.small = [x0 + w / 2, y - S * 1.2]; } D.key(null); });
      D.stage(); P.filter(p => p.small).forEach(p => D.label(p[0], p.small[0], p.small[1], { size: 0.62, c: 'ink', dirs: [[0, -1], [1, -1], [-1, -1]] }));
      arr(s.events).slice(0, 8).forEach(e => { const y = num(e[0], 0); if (y < a || y > b) return; D.dot(X(y), 0, S * 0.14, 'red'); D.label(String(e[1]) + '（' + (y < 0 ? '前' + -y : y) + '）', X(y), S * 1.2, { size: 0.66, c: 'red', dirs: [[0, 1], [1, 1], [-1, 1]], r: S * 0.6 }); });
    }
  });

  /* ---------- climograph ---------- */
  D_('climograph', {
    subject: 'geo', doc: '氣候圖：12 個月的平均氣溫（折線，左軸）與降水量（長條，右軸），年均溫、年雨量、溫差由程式算，並大略判斷氣候類型',
    props: { temp: '月均溫 12 個 °C', rain: '月雨量 12 個 mm', place: '地名', south: 'true＝南半球' },
    keys: "'temp'、'rain'",
    build(n, D, s) {
      const S = D.S, T = arr(s.temp || [16, 16, 18, 22, 25, 28, 30, 29, 27, 24, 21, 18]).map(v => num(v, 0)).slice(0, 12), R = arr(s.rain || [83, 170, 180, 178, 231, 325, 245, 322, 361, 148, 83, 73]).map(v => num(v, 0)).slice(0, 12);
      const W = S * 15, H = S * 8.5, tmin = Math.min(-10, Math.floor(Math.min(...T) / 10) * 10), tmax = Math.max(40, Math.ceil(Math.max(...T) / 10) * 10), rmax = Math.max(400, Math.ceil(Math.max(...R) / 100) * 100), X = i => (i + 0.5) / 12 * W, YT = v => -(v - tmin) / (tmax - tmin) * H, YR = v => -v / rmax * H;
      D.line(0, 0, W, 0, { c: 'ink', lw: 1.4 }); D.line(0, 0, 0, -H, { c: 'red', lw: 1.4 }); D.line(W, 0, W, -H, { c: 'blue', lw: 1.4 });
      pk.ticks(tmin, tmax, 5).forEach(v => D.text(String(v), -S * 0.3, YT(v), { size: 0.6, ax: 1, c: 'red' })); pk.ticks(0, rmax, 4).forEach(v => D.text(String(v), W + S * 0.3, YR(v), { size: 0.6, ax: 0, c: 'blue' }));
      D.text('°C', 0, -H - S * 0.4, { size: 0.68, ay: 1, c: 'red' }); D.text('mm', W, -H - S * 0.4, { size: 0.68, ay: 1, c: 'blue' }); for (let i = 0; i < 12; i++) D.text(String(i + 1), X(i), S * 0.3, { size: 0.6, ay: 0, c: 'grey' });
      D.stage(); D.key('rain'); R.forEach((v, i) => D.rect(X(i) - W / 30, YR(v), W / 15, -YR(v), 1, { c: 'blue', lw: 1, f: 'blue', fa: 0.35 })); D.key(null);
      D.stage(); D.key('temp'); D.poly(T.map((v, i) => [X(i), YT(v)]), false, { c: 'red', lw: 2.6 }); T.forEach((v, i) => D.dot(X(i), YT(v), S * 0.12, 'red')); D.key(null);
      const avg = T.reduce((a, b) => a + b, 0) / 12, tot = R.reduce((a, b) => a + b, 0), rng = Math.max(...T) - Math.min(...T), dryM = R.filter(v => v < 30).length;
      const mn = Math.min(...T), mxT = Math.max(...T), sw = s.south ? [9, 10, 11, 0, 1, 2] : [3, 4, 5, 6, 7, 8], sumR = sw.reduce((q, i) => q + R[i], 0) / Math.max(1, tot), type = mxT < 10 ? '寒帶' : tot < 250 ? '沙漠（乾燥）' : tot < 500 ? '草原（半乾燥）' : mn >= 18 ? (dryM >= 3 ? '熱帶莽原（乾濕季分明）' : '熱帶雨林／熱帶季風') : mn >= 10 ? (sumR > 0.7 ? '副熱帶季風（夏雨）' : sumR < 0.3 ? '地中海型（冬雨）' : '副熱帶濕潤') : mn < -3 ? '溫帶大陸性' : (sumR > 0.7 ? '溫帶季風' : sumR < 0.3 ? '地中海型（冬雨）' : '溫帶海洋性');
      D.foot((s.place ? s.place + '：' : '') + '年均溫 ' + fmt(avg, 1) + '°C、年雨量 ' + fmt(tot, 0) + ' mm、年溫差 ' + fmt(rng, 1) + '°C', { size: 0.78, gap: 0.8 }); D.foot('大略判斷：' + type, { size: 0.72, c: 'grey', gap: 0.25 });
    }
  });

  /* ---------- poppyramid ---------- */
  D_('poppyramid', {
    subject: 'geo', doc: '人口金字塔：各年齡層男（左）女（右）人口比例，扶養比、老化指數、類型（擴張型、穩定型、收縮型）由程式算',
    props: { male: '各年齡層男性比例或人數（由年輕到老，每 5 或 10 歲一組）', female: '女性', groups: "年齡標籤 ['0-9','10-19',…]（選用）", title: '地區與年份' },
    keys: "'male'、'female'",
    build(n, D, s) {
      const S = D.S, M = arr(s.male || [4, 4.5, 6, 7.5, 8, 7.5, 6, 3.5, 1.5]).map(v => num(v, 0)), F = arr(s.female || [3.8, 4.3, 5.8, 7.4, 8.1, 7.9, 6.8, 4.4, 2.4]).map(v => num(v, 0)), N = Math.min(M.length, F.length, 21), step = N > 12 ? 5 : 10;
      const G = arr(s.groups).length ? arr(s.groups).map(String) : Array.from({ length: N }, (_, i) => i === N - 1 ? i * step + '+' : i * step + '-' + (i * step + step - 1)), mx = Math.max(...M, ...F), W = S * 8, bh = Math.min(S * 1.1, S * 11 / N), mid = S * 1.8;
      for (let i = 0; i < N; i++) { const y = -(i + 1) * bh; D.text(G[i], 0, y + bh / 2, { size: Math.min(0.62, bh / S * 0.6), c: 'grey' }); D.key('male'); D.rect(-mid - M[i] / mx * W, y + 1, M[i] / mx * W, bh - 2, 1, { c: 'blue', lw: 1, f: 'blue', fa: 0.4 }); D.key(null); D.key('female'); D.rect(mid, y + 1, F[i] / mx * W, bh - 2, 1, { c: 'red', lw: 1, f: 'red', fa: 0.4 }); D.key(null); }
      D.text('男', -mid - W / 2, -N * bh - S * 0.5, { size: 0.85, ay: 1, c: 'blue', weight: 700 }); D.text('女', mid + W / 2, -N * bh - S * 0.5, { size: 0.85, ay: 1, c: 'red', weight: 700 });
      const tot = i => M[i] + F[i], sum = (a, b) => { let t = 0; for (let i = a; i < b; i++) t += tot(i); return t; }, k15 = Math.round(15 / step), k65 = Math.round(65 / step), young = sum(0, Math.min(N, k15)), work = sum(Math.min(N, k15), Math.min(N, k65)), old = sum(Math.min(N, k65), N);
      const shape = tot(0) > tot(Math.floor(N / 2)) * 1.1 ? '擴張型（年輕人多）' : tot(0) < tot(Math.floor(N / 2)) * 0.8 ? '收縮型（少子化、高齡化）' : '穩定型';
      D.stage(); D.foot((s.title ? s.title + '：' : '') + shape, { size: 0.82, weight: 700, gap: 0.8 }); D.foot('扶養比 ' + fmt((young + old) / work * 100, 1) + '%　老化指數 ' + fmt(old / Math.max(1e-9, young) * 100, 1) + '%（' + (step === 5 ? '' : '約略，') + '0–14／15–64／65+）', { size: 0.7, c: 'grey', gap: 0.25 });
    }
  });

  /* ---------- contour ---------- */
  D_('contour', {
    subject: 'geo', doc: '等高線地形圖：給幾座山（位置、高度、寬度），程式算出等高線（線越密坡越陡），並沿一條線畫出地形剖面圖',
    props: { hills: '[{x:0.3,y:0.4,h:800,r:0.2}, …]（x、y 在 0–1）', interval: '等高距 m（預設 100）', section: '剖面線 [[0,0.4],[1,0.4]]（預設水平穿過第一座山）' },
    keys: "'map'、'section'",
    build(n, D, s) {
      const S = D.S, Hs = arr(s.hills || [{ x: 0.32, y: 0.45, h: 900, r: 0.18 }, { x: 0.7, y: 0.55, h: 600, r: 0.12 }]).slice(0, 5).map(h => ({ x: num(h.x, 0.5), y: num(h.y, 0.5), h: num(h.h, 500), r: Math.max(0.03, num(h.r, 0.15)) }));
      const z = (x, y) => Hs.reduce((a, h) => a + h.h * Math.exp(-((x - h.x) ** 2 + (y - h.y) ** 2) / (2 * h.r * h.r)), 0), W = S * 14, H = S * 10, Nx = 70, Ny = 50, iv = num(s.interval, 100), zmax = Math.max(...Hs.map(h => z(h.x, h.y)));
      D.rect(0, 0, W, H, 0, { c: 'ink', lw: 1.6 }); D.stage(); D.key('map');
      const V = []; for (let j = 0; j <= Ny; j++) { V.push([]); for (let i = 0; i <= Nx; i++) V[j].push(z(i / Nx, j / Ny)); }
      for (let lev = iv, li = 0; lev < zmax; lev += iv, li++) { const segs = []; for (let j = 0; j < Ny; j++) for (let i = 0; i < Nx; i++) { const a = V[j][i], b = V[j][i + 1], c = V[j + 1][i + 1], d = V[j + 1][i], P = []; const e = (v1, v2, x1, y1, x2, y2) => { if ((v1 - lev) * (v2 - lev) < 0) { const t = (lev - v1) / (v2 - v1); P.push([(x1 + (x2 - x1) * t) / Nx * W, (y1 + (y2 - y1) * t) / Ny * H]); } }; e(a, b, i, j, i + 1, j); e(b, c, i + 1, j, i + 1, j + 1); e(c, d, i + 1, j + 1, i, j + 1); e(d, a, i, j + 1, i, j); if (P.length >= 2) segs.push([P[0], P[1]]); if (P.length === 4) segs.push([P[2], P[3]]); }
        const bold = (li + 1) % 5 === 0; segs.forEach(([p, q]) => D.line(p[0], p[1], q[0], q[1], { c: 'gold', lw: bold ? 2 : 1.1 })); }
      D.key(null); Hs.forEach(h => { D.dot(h.x * W, h.y * H, S * 0.12, 'red'); D.text('▲' + fmt(z(h.x, h.y), 0), h.x * W, h.y * H - S * 0.3, { size: 0.62, ay: 1, c: 'red', bg: true }); });
      const sec = Array.isArray(s.section) ? s.section : [[0, Hs[0].y], [1, Hs[0].y]], [p0, p1] = sec; D.stage(); D.key('section'); D.line(p0[0] * W, p0[1] * H, p1[0] * W, p1[1] * H, { c: 'blue', lw: 2, dash: [6, 4] }); D.text('A', p0[0] * W - S * 0.3, p0[1] * H, { size: 0.75, ax: 1, c: 'blue', weight: 700 }); D.text('B', p1[0] * W + S * 0.3, p1[1] * H, { size: 0.75, ax: 0, c: 'blue', weight: 700 });
      const y0 = H + S * 5.5, ph = S * 3.6, pts = []; for (let i = 0; i <= 100; i++) { const t = i / 100, x = p0[0] + (p1[0] - p0[0]) * t, y = p0[1] + (p1[1] - p0[1]) * t; pts.push([t * W, y0 - z(x, y) / zmax * ph]); }
      D.line(0, y0, W, y0, { c: 'ink', lw: 1.2 }); D.poly([[0, y0]].concat(pts, [[W, y0]]), true, { c: 'gold', lw: 2, f: 'gold', fa: 0.25 }); D.text('A', 0, y0 + S * 0.3, { size: 0.7, ay: 0, c: 'blue' }); D.text('B', W, y0 + S * 0.3, { size: 0.7, ay: 0, c: 'blue' }); D.text('剖面（高度誇大）', W / 2, y0 + S * 0.3, { size: 0.68, ay: 0, c: 'grey' }); D.key(null);
      D.text('等高距 ' + iv + ' m，每 5 條加粗；線越密坡越陡', W / 2, H + S * 0.4, { size: 0.68, ay: 0, c: 'grey' });
    }
  });

  /* ---------- globe ---------- */
  D_('globe', {
    subject: 'geo', doc: '地球儀：經緯線（正射投影，可轉角度），赤道、回歸線、極圈，標出指定的地點（緯度、經度）；可顯示兩地的經度差＝時差',
    props: { places: "[{name:'台北', lat:25, lon:121.5}, {name:'倫敦', lat:51.5, lon:0}]", center: '面向的經度（預設第一個地點）', tilt: '往北傾斜的角度（預設 20）', lines: 'false＝不標特殊緯線' },
    keys: '地名',
    build(n, D, s) {
      const S = D.S, R = S * 6, Pl = arr(s.places || [{ name: '台北', lat: 25, lon: 121.5 }]).slice(0, 5).map(p => ({ name: String(p.name || ''), lat: num(p.lat, 0), lon: num(p.lon, 0) })), l0 = (s.center != null ? num(s.center, 0) : (Pl[0] ? Pl[0].lon : 0)) * Math.PI / 180, tl = num(s.tilt, 20) * Math.PI / 180;
      const pr = (lat, lon) => { const la = lat * Math.PI / 180, lo = lon * Math.PI / 180 - l0, x = Math.cos(la) * Math.sin(lo), y = Math.sin(la), zz = Math.cos(la) * Math.cos(lo), y2 = y * Math.cos(tl) - zz * Math.sin(tl), z2 = y * Math.sin(tl) + zz * Math.cos(tl); return [x * R, -y2 * R, z2]; };
      D.circle(0, 0, R, { c: 'ink', lw: 2, f: 'blue', fa: 0.12 });
      const curve = (fn, st) => { let seg = []; const out = () => { if (seg.length > 1) D.poly(seg, false, st); seg = []; }; for (let i = 0; i <= 90; i++) { const p = fn(i / 90); if (p[2] < 0) { out(); continue; } seg.push([p[0], p[1]]); } out(); };
      for (let la = -60; la <= 60; la += 30) curve(t => pr(la, -180 + 360 * t), { c: 'grey', lw: la === 0 ? 2 : 0.8, op: 0.8 }); for (let lo = -180; lo < 180; lo += 30) curve(t => pr(-90 + 180 * t, lo), { c: 'grey', lw: 0.8, op: 0.8 });
      if (s.lines !== false) { D.stage(); [[23.5, '北回歸線', 'red'], [-23.5, '南回歸線', 'red'], [66.5, '北極圈', 'teal'], [0, '赤道', 'gold']].forEach(([la, nm, c]) => { curve(t => pr(la, -180 + 360 * t), { c, lw: 1.6, dash: la ? [5, 4] : null }); }); }
      D.stage(); const labs = []; Pl.forEach((p, i) => { const q = pr(p.lat, p.lon); if (q[2] < 0) return; D.key(p.name); D.dot(q[0], q[1], S * 0.2, pk.col(i)); D.key(null); labs.push([p, q, i]); });
      if (s.lines !== false) [[23.5, '北回歸線', 'red'], [0, '赤道', 'gold'], [66.5, '北極圈', 'teal']].forEach(([la, nm, c]) => { const q = pr(la, l0 * 180 / Math.PI + 55); if (q[2] > 0) D.label(nm, q[0], q[1], { size: 0.62, c, bg: true }); });
      labs.forEach(([p, q, i]) => D.label(p.name + '（' + Math.abs(p.lat) + '°' + (p.lat >= 0 ? 'N' : 'S') + '，' + Math.abs(p.lon) + '°' + (p.lon >= 0 ? 'E' : 'W') + '）', q[0], q[1], { size: 0.72, c: pk.col(i), weight: 700 }));
      if (Pl.length >= 2) { const d = Pl[0].lon - Pl[1].lon; D.foot(Pl[0].name + ' 與 ' + Pl[1].name + ' 經度差 ' + fmt(Math.abs(d), 1) + '° → 時差約 ' + fmt(Math.abs(d) / 15, 1) + ' 小時（' + (d > 0 ? Pl[0].name : Pl[1].name) + '較早）', { size: 0.75, gap: 0.7 }); }
    }
  });

  /* ---------- supplydemand ---------- */
  D_('supplydemand', {
    subject: 'econ', doc: '供需圖：需求 P = a − bQ、供給 P = c + dQ，均衡價量、消費者剩餘、生產者剩餘由程式算並塗色；可畫需求或供給移動、價格上限／下限造成的短缺或過剩',
    props: { demand: '[a, b]（預設 [10, 1]）', supply: '[c, d]（預設 [2, 1]）', shift: "{supply: 2} 供給增加（右移）、{demand: -2} 需求減少（左移）：正數＝增加，畫新線與新均衡", ceiling: '價格上限', floor: '價格下限', surplus: 'false＝不塗剩餘', labels: "{x:'數量', y:'價格'}" },
    keys: "'demand'、'supply'、'cs'、'ps'、'eq'",
    build(n, D, s) {
      const S = D.S, [a, b] = arr(s.demand || [10, 1]).map(Number), [c, d] = arr(s.supply || [2, 1]).map(Number), Qe = (a - c) / (b + d), Pe = a - b * Qe, Qm = Math.max(a / b, Qe * 2) * 1.05, Pm = Math.max(a, c + d * Qm) * 1.05;
      const A = pk.axes(D, { x: [0, Qm], y: [0, Math.min(Pm, a * 1.15)], w: S * 13, h: S * 10, xl: (s.labels && s.labels.x) || '數量 Q', yl: (s.labels && s.labels.y) || '價格 P', nx: 0, ny: 0 });
      if (s.surplus !== false && !s.ceiling && !s.floor) { D.key('cs'); D.poly([[A.X(0), A.Y(a)], [A.X(Qe), A.Y(Pe)], [A.X(0), A.Y(Pe)]], true, { c: null, f: 'blue', fa: 0.25 }); D.key(null); D.key('ps'); D.poly([[A.X(0), A.Y(Pe)], [A.X(Qe), A.Y(Pe)], [A.X(0), A.Y(Math.max(0, c))]], true, { c: null, f: 'green', fa: 0.25 }); D.key(null); }
      D.stage(); D.key('demand'); pk.plot(D, A, q => a - b * q, { c: 'blue', lw: 2.8 }, 0, Math.min(Qm, a / b)); D.key(null); D.key('supply'); pk.plot(D, A, q => c + d * q, { c: 'red', lw: 2.8 }); D.key(null);
      D.stage(); D.key('eq'); D.line(A.X(Qe), A.Y(Pe), A.X(Qe), 0, { c: 'grey', lw: 1, dash: [4, 4] }); D.line(A.X(Qe), A.Y(Pe), 0, A.Y(Pe), { c: 'grey', lw: 1, dash: [4, 4] }); D.dot(A.X(Qe), A.Y(Pe), S * 0.2, 'ink'); D.text('Q* = ' + fmt(Qe, 2), A.X(Qe), S * 0.4, { size: 0.68, ay: 0 }); D.text('P* = ' + fmt(Pe, 2), -S * 0.3, A.Y(Pe), { size: 0.68, ax: 1 }); D.key(null);
      const notes = [];
      if (s.shift) { D.stage(); const sd = num(s.shift.demand, 0), ss = num(s.shift.supply, 0), a2 = a + sd, c2 = c - ss, Q2 = (a2 - c2) / (b + d), P2 = a2 - b * Q2; if (sd) { pk.plot(D, A, q => a2 - b * q, { c: 'blue', lw: 2, dash: [6, 4] }, 0, Math.min(Qm, a2 / b)); D.label("D'", A.X(Math.min(Qm, a2 / b) * 0.9), A.Y(a2 - b * Math.min(Qm, a2 / b) * 0.9), { size: 0.8, c: 'blue' }); } if (ss) { pk.plot(D, A, q => c2 + d * q, { c: 'red', lw: 2, dash: [6, 4] }); D.label("S'", A.X(Qm * 0.92), A.Y(c2 + d * Qm * 0.92), { size: 0.8, c: 'red' }); } D.dot(A.X(Q2), A.Y(P2), S * 0.2, 'purple'); D.line(A.X(Q2), A.Y(P2), A.X(Q2), 0, { c: 'purple', lw: 1, dash: [3, 4] }); notes.push('新均衡：Q = ' + fmt(Q2, 2) + '、P = ' + fmt(P2, 2) + '（價格' + (P2 > Pe ? '上升' : '下降') + '、數量' + (Q2 > Qe ? '增加' : '減少') + '）'); }
      [['ceiling', '價格上限', '短缺'], ['floor', '價格下限', '過剩']].forEach(([k, nm, eff]) => { if (s[k] == null) return; const p = num(s[k], Pe), qd = (a - p) / b, qs = (p - c) / d; D.stage(); D.line(0, A.Y(p), A.X(Qm), A.Y(p), { c: 'purple', lw: 2 }); D.text(nm + ' ' + p, A.X(Qm), A.Y(p) - S * 0.2, { size: 0.7, ax: 1, ay: 1, c: 'purple' }); const binding = k === 'ceiling' ? p < Pe : p > Pe; if (binding) { D.line(A.X(Math.min(qd, qs)), A.Y(p), A.X(Math.max(qd, qs)), A.Y(p), { c: 'red', lw: 5, op: 0.6 }); notes.push(nm + '有效：Qd = ' + fmt(qd, 2) + '，Qs = ' + fmt(qs, 2) + ' → ' + eff + ' ' + fmt(Math.abs(qd - qs), 2)); } else notes.push(nm + '沒有約束力（' + (k === 'ceiling' ? '高於' : '低於') + '均衡價格）'); });
      D.stage(); D.label('D', A.X(Math.min(Qm, a / b) * 0.85), A.Y(a - b * Math.min(Qm, a / b) * 0.85), { size: 0.9, c: 'blue', weight: 700 }); D.label('S', A.X(Qm * 0.85), A.Y(c + d * Qm * 0.85), { size: 0.9, c: 'red', weight: 700 });
      if (s.surplus !== false && !s.ceiling && !s.floor) { D.text('消費者剩餘 ' + fmt(0.5 * Qe * (a - Pe), 2), A.X(Qe * 0.3), A.Y((a + 2 * Pe) / 3), { size: 0.62, c: 'blue', bg: true }); D.text('生產者剩餘 ' + fmt(0.5 * Qe * (Pe - Math.max(0, c)), 2), A.X(Qe * 0.3), A.Y((2 * Pe + Math.max(0, c)) / 3), { size: 0.62, c: 'green', bg: true }); }
      notes.forEach((t, i) => D.foot(t, { size: 0.75, gap: i ? 0.25 : 0.9 }));
    }
  });

  /* ---------- ppf ---------- */
  D_('ppf', {
    subject: 'econ', doc: '生產可能曲線：凹向原點的曲線，標出有效率（曲線上）、無效率（內部）、無法達成（外部）的點，兩點間的機會成本由程式算；grow:true 畫經濟成長外移',
    props: { goods: "['A 產品','B 產品']", max: '[A 最多, B 最多]（預設 [100, 80]）', points: "[{a:60, b:50, label:'P'}]", grow: 'true＝曲線外移' },
    keys: "'curve'、點的 label",
    build(n, D, s) {
      const S = D.S, [ga, gb] = arr(s.goods || ['手機', '電腦']).map(String), [ma, mb] = arr(s.max || [100, 80]).map(Number), f = x => mb * Math.sqrt(Math.max(0, 1 - (x / ma) ** 2));
      const A = pk.axes(D, { x: [0, ma * (s.grow ? 1.35 : 1.15)], y: [0, mb * (s.grow ? 1.35 : 1.15)], w: S * 12, h: S * 10, xl: ga, yl: gb });
      D.stage(); D.key('curve'); D.poly([[0, A.Y(0)]].concat(Array.from({ length: 61 }, (_, i) => { const x = ma * i / 60; return [A.X(x), A.Y(f(x))]; })).slice(1), false, { c: 'blue', lw: 3 }); D.key(null);
      if (s.grow) { pk.plot(D, A, x => mb * 1.25 * Math.sqrt(Math.max(0, 1 - (x / (ma * 1.25)) ** 2)), { c: 'green', lw: 2, dash: [6, 4] }, 0, ma * 1.25 - 1e-6); D.label('經濟成長', A.X(ma * 0.88), A.Y(mb * 1.25 * Math.sqrt(1 - (0.88 / 1.25) ** 2)), { size: 0.75, c: 'green' }); }
      D.stage(); const P = arr(s.points || [{ a: 40, b: f(40), label: 'A' }, { a: 80, b: f(80), label: 'B' }, { a: 40, b: 40, label: 'C' }, { a: 90, b: 70, label: 'D' }]).slice(0, 5).map(p => ({ a: num(p.a, 0), b: num(p.b, 0), label: String(p.label || '') }));
      P.forEach(p => { const fb = f(p.a), st = Math.abs(p.b - fb) < mb * 0.02 ? ['有效率', 'blue'] : p.b < fb ? ["Inefficient (idle resources)", 'gold'] : ['目前達不到', 'red']; D.key(p.label); D.dot(A.X(p.a), A.Y(p.b), S * 0.2, st[1]); D.label(p.label + '：' + st[0], A.X(p.a), A.Y(p.b), { size: 0.7, c: st[1] }); D.key(null); });
      const on = P.filter(p => Math.abs(p.b - f(p.a)) < mb * 0.02); if (on.length >= 2) { const [p, q] = on; D.foot('從 ' + p.label + ' 到 ' + q.label + '：多生產 ' + fmt(q.a - p.a, 1) + ' 個' + ga + '，要放棄 ' + fmt(p.b - q.b, 1) + ' 個' + gb + ' → 機會成本 ' + fmt((p.b - q.b) / (q.a - p.a), 2) + '（遞增）', { size: 0.72, gap: 0.8 }); }
    }
  });

  /* ---------- costcurves ---------- */
  D_('costcurves', {
    subject: 'econ', doc: '廠商成本曲線：邊際成本 MC、平均總成本 ATC、平均變動成本 AVC（由總成本函數算），MC 穿過 ATC 與 AVC 的最低點自動標出；給價格時標出利潤最大產量與利潤／虧損',
    props: { fc: '固定成本（預設 100）', vc: '變動成本 [a, b, c]：VC = aQ − bQ² + cQ³（預設 [20, 2, 0.1]）', price: '市場價格（選用，完全競爭）' },
    keys: "'MC'、'ATC'、'AVC'、'profit'",
    build(n, D, s) {
      const S = D.S, FC = num(s.fc, 100), [a, b, c] = arr(s.vc || [20, 2, 0.1]).map(Number), VC = q => a * q - b * q * q + c * q ** 3, MC = q => a - 2 * b * q + 3 * c * q * q, ATC = q => (FC + VC(q)) / q, AVC = q => VC(q) / q;
      let qm = 1, qv = 1; for (let q = 0.5; q < 40; q += 0.01) { if (ATC(q) < ATC(qm)) qm = q; if (AVC(q) < AVC(qv)) qv = q; } const Qmax = qm * 1.9, Pmax = Math.max(MC(Qmax), ATC(qm) * 2.2);
      const A = pk.axes(D, { x: [0, Qmax], y: [0, Pmax], w: S * 13, h: S * 10, xl: '產量 Q', yl: '成本／價格', nx: 0, ny: 0 });
      D.stage(); [['MC', MC, 'red'], ['ATC', ATC, 'blue'], ['AVC', AVC, 'green']].forEach(([k, fn, col]) => { D.key(k); pk.plot(D, A, fn, { c: col, lw: 2.6 }, Qmax * 0.06, Qmax); D.key(null); });
      D.stage(); D.dot(A.X(qm), A.Y(ATC(qm)), S * 0.18, 'blue'); D.dot(A.X(qv), A.Y(AVC(qv)), S * 0.18, 'green');
      const notes = [];
      if (s.price != null) { const P = num(s.price, 0); let q = qv; for (let x = qv; x < Qmax; x += 0.01) if (MC(x) <= P) q = x; D.stage(); D.line(0, A.Y(P), A.X(Qmax), A.Y(P), { c: 'purple', lw: 2 }); D.text('P = MR = ' + P, -S * 0.3, A.Y(P), { size: 0.7, ax: 1, c: 'purple' }); const pr = (P - ATC(q)) * q; D.key('profit'); D.rect(0, Math.min(A.Y(P), A.Y(ATC(q))), A.X(q), Math.abs(A.Y(P) - A.Y(ATC(q))), 0, { c: null, f: pr >= 0 ? 'green' : 'red', fa: 0.25 }); D.key(null); D.line(A.X(q), A.Y(P), A.X(q), 0, { c: 'grey', lw: 1, dash: [4, 4] }); notes.push('P = MC 時利潤最大：Q ≈ ' + fmt(q, 1) + '，' + (pr >= 0 ? '利潤 ' : '虧損 ') + fmt(Math.abs(pr), 1) + (P < AVC(qv) ? "(below minimum AVC → shut down)" : '')); }
      D.stage(); [['MC', MC, 'red'], ['ATC', ATC, 'blue'], ['AVC', AVC, 'green']].forEach(([k, fn, col]) => D.label(k, A.X(Qmax * 0.97), A.Y(fn(Qmax * 0.97)), { size: 0.85, c: col, weight: 700, dirs: [[1, 0], [1, -1], [1, 1]] }));
      D.foot('MC 穿過 ATC、AVC 的最低點（ATC 最低在 Q ≈ ' + fmt(qm, 1) + '）', { size: 0.72, c: 'grey', gap: 0.8 }); notes.forEach(t => D.foot(t, { size: 0.75, gap: 0.25 }));
    }
  });
})(Kinema);

/* Kinema — 藝術與音樂元件包：色相環（真實顏色、配色法由程式算）、透視、光影、臉部比例、構圖；五線譜、鋼琴鍵盤（和弦音階由程式算）、五度圈、節奏 */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num, fmt = pk.fmt;
  K.defPack('art', { name: '美術與繪畫', keys: ['美術', '繪畫', '畫畫', '素描', '學畫', '色彩', '色相', '色相環', '互補色', '對比色', '類似色', '三原色', '明度', '彩度', '配色', '透視', '一點透視', '兩點透視', '消失點', '地平線', '光影', '明暗', '陰影', '高光', '投影', '臉部比例', '人像', '五官', '構圖', '三分法', '黃金比例', '設計', 'art', 'drawing', 'painting', 'sketch', 'color wheel', 'complementary', 'perspective', 'vanishing point', 'shading', 'light and shadow', 'portrait', 'composition', 'rule of thirds', 'design'],
    tip: '配色用 colorwheel（真實顏色，給主色與配色法），透視用 perspective，光影用 shading，人臉比例用 face，構圖用 composition。都附畫法步驟（step 可分段出現）。' });
  K.defPack('music', { name: '音樂', keys: ['音樂', '樂理', '五線譜', '音符', '譜號', '高音譜號', '低音譜號', '音階', '大調', '小調', '和弦', '和聲', '三和弦', '七和弦', '音程', '升記號', '降記號', '調號', '五度圈', '節奏', '拍號', '拍子', '全音符', '四分音符', '八分音符', '鋼琴', '鍵盤', '吉他', 'music', 'music theory', 'staff', 'note', 'scale', 'major', 'minor', 'chord', 'interval', 'key signature', 'circle of fifths', 'rhythm', 'time signature', 'piano'],
    tip: '音符位置用 staff（給音名，位置、加線、升降記號由程式算），和弦音階用 keyboard（給 chord 或 scale 名稱，組成音由程式算），調性關係用 fifths，節奏用 rhythm。' });

  /* ---------- colorwheel ---------- */
  const HN = ['紅', '紅橙', '橙', '黃橙', '黃', '黃綠', '綠', '藍綠', '藍', '藍紫', '紫', '紅紫'], HU = [0, 20, 32, 45, 58, 85, 125, 170, 215, 250, 275, 320];
  D_('colorwheel', {
    subject: 'art', doc: '色相環（12 色，真實顏色）：給主色與配色法，程式算出互補、類似、三角、分裂互補、四角配色的位置並連線；也可顯示明度／彩度變化',
    props: { base: '主色序號 0–11 或名稱（紅、橙、黃…）', scheme: "'complementary' 互補｜'analogous' 類似｜'triadic' 三角｜'split' 分裂互補｜'tetradic' 四角｜'none'", tints: 'true＝下方畫主色的明度、彩度變化' },
    keys: "'wheel'、'scheme'",
    build(n, D, s) {
      const S = D.S, R = S * 5, r0 = S * 2.4; let b = typeof s.base === 'number' ? s.base : HN.indexOf(String(s.base || '紅')); if (b < 0) b = 0; const sch = String(s.scheme || 'complementary');
      const offs = { complementary: [0, 6], analogous: [-1, 0, 1], triadic: [0, 4, 8], split: [0, 5, 7], tetradic: [0, 3, 6, 9], none: [0] }[sch] || [0, 6], picks = offs.map(o => ((b + o) % 12 + 12) % 12);
      n.cw = { R, r0, picks, tints: !!s.tints };
      D.key('wheel'); D.circle(0, 0, R + S * 0.1, { c: null }); D.key(null);
      D.stage(); D.key('scheme'); const P = picks.map(i => { const a = (i / 12) * 2 * Math.PI - Math.PI / 2; return [(R - S * 1.3) * Math.cos(a), (R - S * 1.3) * Math.sin(a)]; }); if (P.length > 1) D.poly(P, P.length > 2, { c: 'ink', lw: 2.4 }); D.key(null);
      D.stage(); picks.forEach(i => { const a = (i / 12) * 2 * Math.PI - Math.PI / 2; D.text(HN[i], (R + S * 1.0) * Math.cos(a), (R + S * 0.8) * Math.sin(a), { size: 0.8, weight: 700 }); });
      const NM = { complementary: '互補色：對比最強、最搶眼', analogous: '類似色：和諧、柔和', triadic: '三角配色：活潑又平衡', split: '分裂互補：有對比但比互補溫和', tetradic: '四角配色：豐富，需選一主色', none: '' };
      if (s.tints) { const y = R + S * 2.4; D.text('明度（加白→加黑）', -R - S * 0.5, y + S * 0.7, { size: 0.68, ax: 1, c: 'grey' }); D.text('彩度（鮮→灰）', -R - S * 0.5, y + S * 2.3, { size: 0.68, ax: 1, c: 'grey' }); D.rect(-R, y, R * 2, S * 1.4, 0, { c: null }); D.rect(-R, y + S * 1.6, R * 2, S * 1.4, 0, { c: null }); n.cw.ty = y; }
      D.foot(NM[sch] || '', { size: 0.8, gap: s.tints ? 0.4 : 0.8 });
    },
    paint(n, pen) { const F = n.cw, ctx = pen.ctx, S = n.R.S; for (let i = 0; i < 12; i++) { const a0 = (i - 0.5) / 12 * 2 * Math.PI - Math.PI / 2, a1 = (i + 0.5) / 12 * 2 * Math.PI - Math.PI / 2, on = F.picks.includes(i); ctx.beginPath(); ctx.arc(0, 0, F.R + (on ? S * 0.35 : 0), a0, a1); ctx.arc(0, 0, F.r0, a1, a0, true); ctx.closePath(); ctx.fillStyle = 'hsl(' + HU[i] + ',85%,52%)'; ctx.fill(); ctx.lineWidth = on ? 3 : 1.5; ctx.strokeStyle = on ? pen.col('ink') : 'rgba(255,255,255,0.8)'; ctx.stroke(); }
      if (F.tints) { const h = HU[F.picks[0]], y = F.ty, W = F.R * 2; for (let k = 0; k < 9; k++) { ctx.fillStyle = 'hsl(' + h + ',85%,' + (92 - k * 10) + '%)'; ctx.fillRect(-F.R + k * W / 9, y, W / 9 + 0.5, S * 1.4); ctx.fillStyle = 'hsl(' + h + ',' + (90 - k * 11) + '%,50%)'; ctx.fillRect(-F.R + k * W / 9, y + S * 1.6, W / 9 + 0.5, S * 1.4); } } }
  });

  /* ---------- perspective ---------- */
  D_('perspective', {
    subject: 'art', doc: '透視畫法：一點或兩點透視的箱子，地平線、消失點、輔助線由程式算好；step 分段：1 地平線與消失點 → 2 前緣 → 3 拉到消失點的線 → 4 完成的形體',
    props: { kind: "'one' 一點透視｜'two' 兩點透視（預設）", boxes: '箱子數（1–3）', horizon: "'high'｜'mid'｜'low'（視角高低）" },
    keys: "'horizon'、'vp'、'guides'、'box'",
    build(n, D, s) {
      const S = D.S, two = s.kind !== 'one', W = S * 18, hy = { high: S * 1.5, mid: S * 4.5, low: S * 8 }[s.horizon] || S * 4.5, NB = Math.max(1, Math.min(3, num(s.boxes, 1)));
      D.step(1); D.key('horizon'); D.line(0, hy, W, hy, { c: 'blue', lw: 1.6 }); D.text('地平線（視線高度）', W, hy - S * 0.3, { size: 0.66, ax: 1, ay: 1, c: 'blue' }); D.key(null);
      const V1 = two ? [0, hy] : [W / 2, hy], V2 = [W, hy]; D.key('vp'); D.dot(V1[0], V1[1], S * 0.2, 'red'); if (two) D.dot(V2[0], V2[1], S * 0.2, 'red'); D.key(null);
      const isect = (p1, p2, p3, p4) => { const d = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]); const t = ((p1[0] - p3[0]) * (p3[1] - p4[1]) - (p1[1] - p3[1]) * (p3[0] - p4[0])) / d; return [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])]; };
      for (let k = 0; k < NB; k++) { const cx = two ? W * (0.5 + (k - (NB - 1) / 2) * 0.28) : W * (0.25 + k * 0.25), top = S * (6 + (k % 2) * 1.5), h = S * (3 + (k % 2) * 1.2), A = [cx, top], B = [cx, top + h];
        if (two) { D.step(2); D.key('box'); D.line(A[0], A[1], B[0], B[1], { c: 'ink', lw: 2.6 }); D.key(null); D.step(3); D.key('guides'); [A, B].forEach(p => { D.line(p[0], p[1], V1[0], V1[1], { c: 'grey', lw: 0.9, dash: [4, 4] }); D.line(p[0], p[1], V2[0], V2[1], { c: 'grey', lw: 0.9, dash: [4, 4] }); }); D.key(null);
          const L = cx - S * 2.6, Rr = cx + S * 3.2, Atl = isect(A, V1, [L, 0], [L, 10]), Abl = isect(B, V1, [L, 0], [L, 10]), Atr = isect(A, V2, [Rr, 0], [Rr, 10]), Abr = isect(B, V2, [Rr, 0], [Rr, 10]);
          D.step(4); D.key('box'); D.poly([A, Atl, Abl, B], true, { c: 'ink', lw: 2.2, f: 'blue', fa: 0.18 }); D.poly([A, Atr, Abr, B], true, { c: 'ink', lw: 2.2, f: 'blue', fa: 0.32 }); if (top + 0 > hy) { const T = isect(Atl, V2, Atr, V1); D.poly([A, Atl, T, Atr], true, { c: 'ink', lw: 2.2, f: 'blue', fa: 0.08 }); } else { const T = isect(Abl, V2, Abr, V1); D.poly([B, Abl, T, Abr], true, { c: 'ink', lw: 1.2, dash: [3, 3] }); } D.key(null); }
        else { const w = S * 3.4, F = [[cx - w / 2, top], [cx + w / 2, top], [cx + w / 2, top + h], [cx - w / 2, top + h]]; D.step(2); D.key('box'); D.poly(F, true, { c: 'ink', lw: 2.4, f: 'blue', fa: 0.25 }); D.key(null); D.step(3); D.key('guides'); F.forEach(p => D.line(p[0], p[1], V1[0], V1[1], { c: 'grey', lw: 0.9, dash: [4, 4] })); D.key(null); const k2 = 0.35, Bk = F.map(p => [p[0] + (V1[0] - p[0]) * k2, p[1] + (V1[1] - p[1]) * k2]);
          D.step(4); D.key('box'); [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([i, j]) => { const face = [F[i], F[j], Bk[j], Bk[i]], vis = (i === 0 && top > hy) || (i === 2 && top + h < hy) || (i === 1 && cx < W / 2) || (i === 3 && cx > W / 2); if (vis) D.poly(face, true, { c: 'ink', lw: 2, f: 'blue', fa: 0.12 }); }); D.key(null); } }
      D.step(1); D.key('vp'); D.label(two ? 'VP1' : 'VP', V1[0], V1[1], { size: 0.66, c: 'red', dirs: [[0, -1], [1, -1], [-1, -1], [0, 1]], bg: true }); if (two) D.label('VP2', V2[0], V2[1], { size: 0.66, c: 'red', dirs: [[0, -1], [-1, -1], [0, 1]], bg: true }); D.key(null);
      D.step(0); D.foot(two ? '兩點透視：垂直線保持垂直，兩組水平邊分別消失到左右兩個消失點' : '一點透視：正面是正方形，深度方向的線全部集中到一個消失點', { size: 0.75, gap: 0.8 });
    }
  });

  /* ---------- shading ---------- */
  D_('shading', {
    subject: 'art', doc: '光影（素描五大調子）：給光源方向，球體或方塊的亮面、高光、中間調、明暗交界線、反光、投影位置由程式算出並用真實漸層畫出、逐項標示',
    props: { light: '光源方向角度（度，0＝右、90＝上；預設 135 左上）', form: "'sphere' 球（預設）｜'cube' 方塊", labels: 'false＝不標' },
    keys: "'高光'、'亮面'、'明暗交界線'、'反光'、'投影'",
    build(n, D, s) {
      const S = D.S, R = S * 4, la = num(s.light, 135) * Math.PI / 180, lx = Math.cos(la), ly = -Math.sin(la); n.sh = { R, lx, ly, cube: s.form === 'cube' };
      D.line(-R * 2.2, R, R * 2.6, R, { c: 'grey', lw: 1 }); D.circle(0, 0, R, { c: null }); D.arrow(lx * R * 2.1, ly * R * 2.1, lx * R * 1.35, ly * R * 1.35, { c: 'gold', lw: 2.4, head: 10 }); D.text('光源', lx * R * 2.3, ly * R * 2.3, { size: 0.75, c: 'gold' });
      if (s.labels !== false) { D.stage(); const L = [['高光', lx * R * 0.55, ly * R * 0.55], ['亮面', lx * R * 0.2, ly * R * 0.2 + R * 0.1], ['明暗交界線', -lx * R * 0.5, -ly * R * 0.5], ['反光', -lx * R * 0.8, -ly * R * 0.8], ['投影', -lx * R * 1.6, R * 1.05]];
        pk.leaderLabels(D, L.map(([t, x, y]) => ({ text: t, x, y, c: 'ink', key: t, side: x < 0 ? 'L' : 'R' })), -R * 2.3, R * 2.4, { size: 0.8 }); }
    },
    paint(n, pen) { const F = n.sh, ctx = pen.ctx, R = F.R; ctx.save(); ctx.translate(-F.lx * R * 1.6, R * 1.02); ctx.scale(1.4, 0.22); const g0 = ctx.createRadialGradient(0, 0, 0, 0, 0, R); g0.addColorStop(0, 'rgba(0,0,0,0.55)'); g0.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.fill(); ctx.restore();
      if (F.cube) { const s2 = R * 0.8; [[[-s2, -s2 * 0.4], [0, -s2], [s2, -s2 * 0.4], [0, s2 * 0.2]], [[-s2, -s2 * 0.4], [0, s2 * 0.2], [0, s2 * 1.2], [-s2, s2 * 0.6]], [[0, s2 * 0.2], [s2, -s2 * 0.4], [s2, s2 * 0.6], [0, s2 * 1.2]]].forEach((f, i) => { const nx = [0, -1, 1][i], ny = [-1, 0, 0][i], b = Math.max(0.12, (nx * F.lx + ny * F.ly) * 0.85 + 0.1); ctx.fillStyle = 'hsl(30,10%,' + (20 + b * 70) + '%)'; ctx.beginPath(); f.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }); return; }
      const g = ctx.createRadialGradient(F.lx * R * 0.5, F.ly * R * 0.5, R * 0.05, -F.lx * R * 0.15, -F.ly * R * 0.15, R * 1.25); g.addColorStop(0, '#fbfaf7'); g.addColorStop(0.18, '#d9d5cc'); g.addColorStop(0.55, '#8d877c'); g.addColorStop(0.72, '#3d3a35'); g.addColorStop(0.86, '#57534c'); g.addColorStop(1, '#6e6a62'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.fill(); }
  });

  /* ---------- face ---------- */
  D_('face', {
    subject: 'art', doc: '人臉比例輔助線：正面（或側面）的眼睛在一半高度、眼距＝一個眼寬、鼻底與耳朵、嘴角對齊瞳孔等比例線由程式畫好；step 分段：1 外形 → 2 比例線 → 3 五官',
    props: { view: "'front' 正面（預設）｜'side' 側面", notes: 'false＝不寫比例說明' },
    keys: "'guides'、'eyes'、'nose'、'mouth'、'ears'",
    build(n, D, s) {
      const S = D.S, W = S * 7, H = S * 9.6, cx = 0, top = 0, eye = top + H / 2, nose = eye + H * 0.23, mouth = nose + H * 0.11, brow = eye - H * 0.07, hair = top + H * 0.12;
      D.step(1); D.key('head'); D.curve([[cx, top], [cx + W * 0.42, top + H * 0.08], [cx + W / 2, eye], [cx + W * 0.4, nose + H * 0.06], [cx + W * 0.18, top + H * 0.96], [cx, top + H], [cx - W * 0.18, top + H * 0.96], [cx - W * 0.4, nose + H * 0.06], [cx - W / 2, eye], [cx - W * 0.42, top + H * 0.08]], { c: 'ink', lw: 2.4 }, true); D.key(null);
      D.step(2); D.key('guides'); [[hair, '髮際線'], [brow, '眉毛'], [eye, '眼睛：在頭的一半'], [nose, '鼻底'], [mouth, '嘴']].forEach(([y, t], i) => { D.line(cx - W * 0.62, y, cx + W * 0.62, y, { c: i === 2 ? 'red' : 'blue', lw: 1, dash: [5, 4] }); if (s.notes !== false) D.text(t, i === 1 ? cx - W * 0.66 : cx + W * 0.66, y, { size: 0.66, ax: i === 1 ? 1 : 0, c: i === 2 ? 'red' : 'blue' }); }); D.line(cx, top - S * 0.3, cx, top + H + S * 0.3, { c: 'blue', lw: 1, dash: [5, 4] }); for (let k = -2; k <= 3; k++) { const x = cx - W / 2 + (k + 2) * W / 5; if (k > -2 && k < 3) D.line(x, eye - S * 0.5, x, eye + S * 0.5, { c: 'grey', lw: 0.8 }); } D.key(null);
      D.step(3); const ew = W / 5; D.key('eyes'); [-1, 1].forEach(sg => { const ex = cx + sg * ew; D.curve([[ex - ew * 0.48, eye], [ex, eye - ew * 0.28], [ex + ew * 0.48, eye], [ex, eye + ew * 0.2]], { c: 'ink', lw: 1.8 }, true); D.circle(ex, eye, ew * 0.16, { c: 'ink', lw: 1.2, f: 'ink', fa: 0.8 }); D.curve([[ex - ew * 0.55, brow + S * 0.1], [ex, brow - S * 0.25], [ex + ew * 0.55, brow]], { c: 'ink', lw: 2.4 }); }); D.key(null);
      D.key('nose'); D.curve([[cx - ew * 0.15, eye + S * 0.3], [cx - ew * 0.25, nose - S * 0.6], [cx - ew * 0.5, nose], [cx, nose + S * 0.15], [cx + ew * 0.5, nose]], { c: 'ink', lw: 1.6 }); D.key(null);
      D.key('mouth'); D.curve([[cx - ew, mouth], [cx, mouth + S * 0.25], [cx + ew, mouth]], { c: 'red', lw: 2.2 }); D.line(cx - ew, mouth - S * 1.2, cx - ew, mouth + S * 0.4, { c: 'grey', lw: 0.8, dash: [2, 3] }); D.key(null);
      D.key('ears'); [-1, 1].forEach(sg => D.curve([[cx + sg * W / 2, brow], [cx + sg * (W / 2 + ew * 0.45), (brow + nose) / 2], [cx + sg * W / 2 * 0.98, nose]], { c: 'ink', lw: 1.8 })); D.key(null);
      D.step(0); if (s.notes !== false) D.foot('眼距＝一個眼睛寬（臉寬約五個眼寬）；耳朵在眉毛到鼻底之間；嘴角對齊瞳孔', { size: 0.72, c: 'grey', gap: 0.7 });
    }
  });

  /* ---------- composition ---------- */
  D_('composition', {
    subject: 'art', doc: '構圖：三分法格線與四個交點、黃金螺旋、對角線、中心構圖；給主體位置時程式判斷是否落在強點附近',
    props: { kind: "'thirds' 三分法（預設）｜'golden' 黃金螺旋｜'diagonal' 對角線｜'center' 中心", subject: '主體位置 [x, y]（0–1）', ratio: '畫面比例（預設 1.5）' },
    keys: "'grid'、'subject'",
    build(n, D, s) {
      const S = D.S, rt = num(s.ratio, 1.5), W = S * 15, H = W / rt, kind = String(s.kind || 'thirds'); D.rect(0, 0, W, H, 0, { c: 'ink', lw: 2.4 });
      D.stage(); D.key('grid'); const pts = [];
      if (kind === 'thirds') { [1, 2].forEach(k => { D.line(W * k / 3, 0, W * k / 3, H, { c: 'blue', lw: 1.4 }); D.line(0, H * k / 3, W, H * k / 3, { c: 'blue', lw: 1.4 }); }); [1, 2].forEach(i => [1, 2].forEach(j => { pts.push([W * i / 3, H * j / 3]); D.circle(W * i / 3, H * j / 3, S * 0.3, { c: 'red', lw: 2 }); })); }
      if (kind === 'golden') { const phi = 1.618; let x = 0, y = 0, w = W, h = H; const sp = []; for (let k = 0; k < 7; k++) { const d = k % 4; let sq; if (d === 0) { sq = [x, y, h, h]; x += h; w -= h; } else if (d === 1) { sq = [x, y, w, w]; y += w; h -= w; } else if (d === 2) { sq = [x + w - h, y, h, h]; w -= h; } else { sq = [x, y + h - w, w, w]; h -= w; } if (sq[2] <= 1) break; D.rect(sq[0], sq[1], sq[2], sq[3], 0, { c: 'blue', lw: 1 }); const cx0 = [sq[0] + sq[2], sq[0], sq[0], sq[0] + sq[2]][d], cy0 = [sq[1] + sq[3], sq[1] + sq[3], sq[1], sq[1]][d], a0 = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][d]; for (let i = 0; i <= 12; i++) { const a = a0 + i / 12 * Math.PI / 2; sp.push([cx0 + sq[2] * Math.cos(a), cy0 + sq[3] * Math.sin(a)]); } } D.poly(sp, false, { c: 'gold', lw: 2.6 }); pts.push(sp[sp.length - 1]); void phi; }
      if (kind === 'diagonal') { D.line(0, 0, W, H, { c: 'blue', lw: 1.4 }); D.line(0, H, W, 0, { c: 'blue', lw: 1.4 }); D.line(0, 0, W * 0.5, H, { c: 'grey', lw: 0.8, dash: [4, 4] }); D.line(W, 0, W * 0.5, H, { c: 'grey', lw: 0.8, dash: [4, 4] }); pts.push([W / 2, H / 2]); }
      if (kind === 'center') { D.line(W / 2, 0, W / 2, H, { c: 'blue', lw: 1.2, dash: [5, 4] }); D.line(0, H / 2, W, H / 2, { c: 'blue', lw: 1.2, dash: [5, 4] }); D.circle(W / 2, H / 2, H * 0.25, { c: 'red', lw: 1.6 }); pts.push([W / 2, H / 2]); }
      D.key(null);
      if (Array.isArray(s.subject)) { D.stage(); D.key('subject'); const p = [num(s.subject[0], 0.5) * W, num(s.subject[1], 0.5) * H]; D.circle(p[0], p[1], S * 0.6, { c: 'green', lw: 2.4, f: 'green', fa: 0.4 }); D.key(null); const dmin = Math.min(...pts.map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))) / W; D.foot(dmin < 0.06 ? '主體落在強點上 → 畫面有重心又不呆板' : '主體離強點有點遠，試著移到紅圈附近', { size: 0.78, c: dmin < 0.06 ? 'green' : 'red', gap: 0.7 }); }
      D.foot({ thirds: '三分法：主體放在線上或四個交點（強點），地平線放上或下三分之一', golden: '黃金螺旋：視線沿螺旋收到中心，主體放在螺旋收束處', diagonal: '對角線構圖：有動感與延伸感', center: '中心構圖：穩定、對稱、有儀式感' }[kind] || '', { size: 0.75, c: 'grey', gap: Array.isArray(s.subject) ? 0.25 : 0.7 });
    }
  });

  /* ---------- 音樂：音名工具 ---------- */
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, LET = 'CDEFGAB';
  const parseN = t => { const m = String(t).trim().match(/^([A-Ga-g])([#b♯♭x]*)(-?\d)?$/); if (!m) return null; const L = m[1].toUpperCase(), acc = m[2].replace(/♯/g, '#').replace(/♭/g, 'b'), oct = m[3] != null ? +m[3] : 4; const sh = [...acc].reduce((a, c) => a + (c === '#' ? 1 : c === 'b' ? -1 : c === 'x' ? 2 : 0), 0); return { L, acc, oct, midi: 12 * (oct + 1) + STEP[L] + sh, dia: oct * 7 + LET.indexOf(L) }; };
  const CHORD = { major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus4: [0, 5, 7], sus2: [0, 2, 7] }, SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], pentatonic: [0, 2, 4, 7, 9], blues: [0, 3, 5, 6, 7, 10], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
  const CZ = { major: '大三和弦', minor: '小三和弦', dim: '減三和弦', aug: '增三和弦', '7': '屬七和弦', maj7: '大七和弦', m7: '小七和弦', sus4: '掛四和弦', sus2: '掛二和弦' }, SZ = { major: '大調音階', minor: '自然小調音階', harmonic: '和聲小調音階', pentatonic: '五聲音階', blues: '藍調音階', chromatic: '半音階' };
  const IV = ['完全一度', '小二度', '大二度', '小三度', '大三度', '完全四度', '增四／減五度', '完全五度', '小六度', '大六度', '小七度', '大七度', '完全八度'];
  /* 依音程推出正確拼法（字母依級數前進） */
  function spell(root, semis, degs) { const r = parseN(root) || parseN('C4'); return semis.map((sm, i) => { const d = degs ? degs[i] : i * 2; const li = (LET.indexOf(r.L) + d) % 7, L = LET[li], oct = r.oct + Math.floor((LET.indexOf(r.L) + d) / 7), base = 12 * (oct + 1) + STEP[L], want = r.midi + sm, diff = want - base; const acc = diff === 0 ? '' : diff === 1 ? '#' : diff === -1 ? 'b' : diff === 2 ? 'x' : diff === -2 ? 'bb' : ''; return L + acc + oct; }); }
  const chordOf = (name) => { const m = String(name).trim().match(/^([A-Ga-g][#b♯♭]?)\s*(major|minor|maj7|m7|dim|aug|sus4|sus2|7|m|大|小)?/i); if (!m) return null; let q = (m[2] || 'major').toLowerCase(); if (q === 'm' || q === '小') q = 'minor'; if (q === '大') q = 'major'; const root = m[1][0].toUpperCase() + m[1].slice(1).replace('♯', '#').replace('♭', 'b') + '4', degs = { major: [0, 2, 4], minor: [0, 2, 4], dim: [0, 2, 4], aug: [0, 2, 4], '7': [0, 2, 4, 6], maj7: [0, 2, 4, 6], m7: [0, 2, 4, 6], sus4: [0, 3, 4], sus2: [0, 1, 4] }[q]; return { notes: spell(root, CHORD[q], degs), q, root: m[1] }; };
  const scaleOf = (name) => { const m = String(name).trim().match(/^([A-Ga-g][#b♯♭]?)\s*(major|minor|harmonic|pentatonic|blues|chromatic|大調|小調)?/i); if (!m) return null; let q = (m[2] || 'major').toLowerCase(); if (q === '大調') q = 'major'; if (q === '小調') q = 'minor'; const root = m[1][0].toUpperCase() + m[1].slice(1) + '4', sm = SCALE[q].concat([12]), degs = q === 'major' || q === 'minor' || q === 'harmonic' ? [0, 1, 2, 3, 4, 5, 6, 7] : q === 'pentatonic' ? [0, 1, 2, 4, 5, 7] : null; return { notes: degs ? spell(root, sm, degs) : sm.map(x => { const mm = parseN(root).midi + x, nn = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][mm % 12]; return nn + (Math.floor(mm / 12) - 1); }), q, root: m[1] }; };
  K.pk.music = { parseN, chordOf, scaleOf, spell };

  /* ---------- staff ---------- */
  D_('staff', {
    subject: 'music', doc: '五線譜：給音名（C4、F#5、Bb3…）或和弦／音階名稱，音符位置、加線、升降記號由程式算；chord:true 疊成和弦；可標音名與唱名',
    props: { notes: "['C4','E4','G4'] 或 chord:'C major' 或 scale:'G major'", clef: "'treble' 高音譜號（預設）｜'bass' 低音", stack: 'true＝疊成和弦（同時發聲）', names: "'letter' 音名（預設）｜'solfege' 唱名｜false" },
    keys: '音名',
    build(n, D, s) {
      const S = D.S, gap = S * 0.85, bass = s.clef === 'bass'; let notes = arr(s.notes).map(String), title = '';
      if (s.chord) { const c = chordOf(s.chord); if (c) { notes = c.notes; title = c.root + ' ' + CZ[c.q]; } } if (s.scale) { const c = scaleOf(s.scale); if (c) { notes = c.notes; title = c.root + ' ' + SZ[c.q]; } }
      if (!notes.length) notes = ['C4', 'D4', 'E4', 'F4', 'G4']; const P = notes.map(parseN).filter(Boolean).slice(0, 16), ref = bass ? parseN('G2').dia : parseN('E4').dia, stack = !!(s.stack || s.chord);
      const Wd = stack ? S * 6 : S * (3 + P.length * 2.2); for (let i = 0; i < 5; i++) D.line(0, -i * gap, Wd, -i * gap, { c: 'ink', lw: 1.2 });
      D.text(bass ? '𝄢' : '𝄞', S * 0.9, -gap * (bass ? 3 : 1.6), { size: bass ? 2.8 : 4.2, c: 'ink', solo: true }); D.text(bass ? '低音譜號' : '高音譜號', S * 0.9, -gap * 4 - S * 1.2, { size: 0.58, ay: 1, c: 'grey' });
      D.stage(); const SOL = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
      P.forEach((p, i) => { const pos = p.dia - ref, y = -pos * gap / 2, x = stack ? S * 3.6 + (i > 0 && P[i].dia - P[i - 1].dia === 1 && i % 2 ? S * 1.0 : 0) : S * 3.4 + i * S * 2.2; D.key(p.L + p.acc + p.oct);
        for (let l = (pos < 0 ? -2 : 10); pos < 0 ? l >= pos : l <= pos; l += pos < 0 ? -2 : 2) D.line(x - S * 0.75, -l * gap / 2, x + S * 0.75, -l * gap / 2, { c: 'ink', lw: 1.2 });
        D.ellipse(x, y, gap * 0.62, gap * 0.45, { c: 'ink', lw: 1.6, f: 'ink', fa: 0.9 }); if (!stack) D.line(x + (pos < 4 ? gap * 0.58 : -gap * 0.58), y, x + (pos < 4 ? gap * 0.58 : -gap * 0.58), y + (pos < 4 ? -1 : 1) * gap * 3.2, { c: 'ink', lw: 1.4 });
        if (p.acc) D.text(p.acc.replace(/#/g, '♯').replace(/bb/, '𝄫').replace(/b/g, '♭').replace('x', '𝄪'), x - gap * 1.3, y, { size: 1.2, c: 'red', solo: true });
        if (s.names !== false && !stack) D.text(s.names === 'solfege' ? SOL[p.L] + (p.acc ? p.acc.replace('#', '♯').replace('b', '♭') : '') : p.L + p.acc.replace('#', '♯').replace('b', '♭') + p.oct, x, gap * 2.0, { size: 0.68, ay: 0, c: 'blue' }); D.key(null); });
      if (stack && s.names !== false) D.text(P.map(p => p.L + p.acc.replace('#', '♯').replace('b', '♭')).join(' – '), S * 3.6, gap * 2.0, { size: 0.75, ay: 0, c: 'blue' });
      if (title) D.foot(title + (stack ? '：' + P.map((p, i) => i ? IV[(p.midi - P[0].midi) % 12] : '根音').join('、') : ''), { size: 0.78, gap: 0.6 });
    }
  });

  /* ---------- keyboard ---------- */
  D_('keyboard', {
    subject: 'music', doc: '鋼琴鍵盤：給和弦（C major、Am7、G7…）或音階（D minor、A pentatonic…）或直接給音，組成音由程式算出並在琴鍵上標色、寫出音名與音程（全音／半音）',
    props: { chord: "'C major'、'Am'、'G7'", scale: "'D major'、'A minor'", notes: "['C4','E4','G4']", octaves: '顯示幾個八度（預設 2）', from: "起始音 'C4'" },
    keys: '音名',
    build(n, D, s) {
      const S = D.S; let notes = arr(s.notes).map(String), title = ''; if (s.chord) { const c = chordOf(s.chord); if (c) { notes = c.notes; title = c.root + ' ' + CZ[c.q]; } } if (s.scale) { const c = scaleOf(s.scale); if (c) { notes = c.notes; title = c.root + ' ' + SZ[c.q]; } }
      const P = notes.map(parseN).filter(Boolean), lo = parseN(s.from || 'C4'), start = lo.midi - (lo.midi % 12); if (P.length) { let sh = 0; while (P[0].midi + sh >= start + 12) sh -= 12; while (P[0].midi + sh < start) sh += 12; P.forEach(p => { p.midi += sh; p.oct += sh / 12; }); } const need = P.length ? Math.ceil((Math.max(...P.map(p => p.midi)) - start + 1) / 12) : 1, oc = Math.max(need, Math.min(3, num(s.octaves, Math.max(2, need)))), on = new Set(P.map(p => p.midi)), ww = S * 1.3, wh = S * 6, bw = ww * 0.62, bh = wh * 0.62;
      const white = [0, 2, 4, 5, 7, 9, 11], xs = {}; let x = 0; for (let o = 0; o < oc; o++) white.forEach(w => { xs[start + o * 12 + w] = x; x += ww; }); xs[start + oc * 12] = x; x += ww;
      Object.keys(xs).forEach(m => { const hit = on.has(+m); D.key(String(m)); D.rect(xs[m], 0, ww, wh, 3, { c: 'ink', lw: 1.2, f: hit ? 'blue' : null, fa: 0.55 }); D.key(null); });
      for (let o = 0; o < oc; o++) [1, 3, 6, 8, 10].forEach(b => { const m = start + o * 12 + b, xw = xs[m - 1] + ww - bw / 2, hit = on.has(m); D.rect(xw, 0, bw, bh, 2, { c: 'ink', lw: 1.2, f: hit ? 'red' : 'ink', fa: hit ? 0.9 : 0.85 }); });
      D.stage(); const NN = m => { const p = P.find(q => q.midi === m); return p ? p.L + p.acc.replace('#', '♯').replace('b', '♭') : ''; };
      P.forEach((p, i) => { const isB = [1, 3, 6, 8, 10].includes(p.midi % 12), xx = isB ? xs[p.midi - 1] + ww : (xs[p.midi] == null ? null : xs[p.midi] + ww / 2); if (xx == null) return; D.text(NN(p.midi), xx, isB ? bh + S * 0.5 : wh - S * 0.9, { size: 0.7, weight: 700, c: isB ? 'red' : 'blue', bg: isB }); if (i) { const d = p.midi - P[i - 1].midi; if (s.scale) D.text(d === 1 ? '半' : d === 2 ? '全' : d === 3 ? '一全半' : String(d), (xx + (P[i - 1].midi % 12 === 1 || [1, 3, 6, 8, 10].includes(P[i - 1].midi % 12) ? xs[P[i - 1].midi - 1] + ww : xs[P[i - 1].midi] + ww / 2)) / 2, wh + S * 0.5, { size: 0.62, ay: 0, c: d === 1 ? 'red' : 'grey' }); } });
      if (title) D.foot(title + '：' + P.map(p => NN(p.midi)).join(' ') + (s.chord ? '（' + P.map((p, i) => i ? IV[(p.midi - P[0].midi) % 12] : '根音').join('、') + '）' : s.scale && /major|大調/.test(s.scale) ? '（全全半全全全半）' : s.scale && /minor|小調/.test(s.scale) && !/harmonic/.test(s.scale) ? '（全半全全半全全）' : ''), { size: 0.78, gap: s.scale ? 1.4 : 0.7 });
    }
  });

  /* ---------- fifths ---------- */
  const MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯/G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], MIN = ['a', 'e', 'b', 'f♯', 'c♯', 'g♯', 'd♯/e♭', 'b♭', 'f', 'c', 'g', 'd'], SIG = ['無', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯/6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
  D_('fifths', {
    subject: 'music', doc: '五度圈：12 個大調（外圈）與關係小調（內圈）、調號的升降記號數；給一個調時程式標出它的屬調、下屬調、關係小調',
    props: { key: "要強調的調 'G'", signatures: 'false＝不寫調號' },
    keys: '調名',
    build(n, D, s) {
      const S = D.S, R = S * 6, r = S * 3.9, k = s.key != null ? MAJ.findIndex(m => m.split('/')[0].replace('♯', '#').replace('♭', 'b') === String(s.key).replace('♯', '#').replace('♭', 'b')) : -1;
      D.circle(0, 0, R + S * 1.0, { c: 'grey', lw: 1.2 }); D.circle(0, 0, (R + r) / 2 - S * 0.25, { c: 'grey', lw: 0.8 }); D.circle(0, 0, r - S * 1.0, { c: 'grey', lw: 0.8 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI - Math.PI / 2, a2 = a + Math.PI / 12; D.line(Math.cos(a2) * (r - S * 1.0), Math.sin(a2) * (r - S * 1.0), Math.cos(a2) * (R + S * 1.0), Math.sin(a2) * (R + S * 1.0), { c: 'grey', lw: 0.8 }); }
      D.stage(); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI - Math.PI / 2, rel = k >= 0 && (i === k || i === (k + 1) % 12 || i === (k + 11) % 12), main = i === k; D.key(MAJ[i]); D.text(MAJ[i], R * Math.cos(a), R * Math.sin(a), { size: MAJ[i].length > 2 ? 0.75 : 1.1, weight: 700, c: main ? 'red' : rel ? 'blue' : 'ink', solo: true }); D.text(MIN[i], r * Math.cos(a), r * Math.sin(a), { size: 0.8, c: main ? 'red' : 'grey', solo: true }); if (s.signatures !== false) D.text(SIG[i], (R + S * 1.7) * Math.cos(a), (R + S * 1.5) * Math.sin(a), { size: 0.62, c: 'grey', solo: true }); D.key(null); }
      if (k >= 0) D.foot(MAJ[k] + ' 大調：屬調 ' + MAJ[(k + 1) % 12] + '（順時針）、下屬調 ' + MAJ[(k + 11) % 12] + '（逆時針）、關係小調 ' + MIN[k] + ' 小調；調號 ' + SIG[k], { size: 0.75, gap: 0.8 }); else D.foot('順時針每次升五度、多一個升記號；內圈是共用調號的關係小調', { size: 0.75, gap: 0.8 });
    }
  });

  /* ---------- rhythm ---------- */
  const DUR = { w: [4, '全音符'], h: [2, '二分音符'], q: [1, '四分音符'], e: [0.5, '八分音符'], s: [0.25, '十六分音符'], 'h.': [3, '附點二分'], 'q.': [1.5, '附點四分'], r: [1, '四分休止符'] };
  D_('rhythm', {
    subject: 'music', doc: '節奏：給一串音符時值（w 全、h 二分、q 四分、e 八分、s 十六分、加 . 附點、r 休止），程式依拍號分小節、畫出比例長度的格子與數拍（1 & 2 &），檢查每小節拍數',
    props: { notes: "['q','q','e','e','q', 'h','h']", time: "拍號 '4/4'（預設）", count: 'false＝不寫數拍' },
    keys: "'bar1'…",
    build(n, D, s) {
      const S = D.S, [tb, tu] = String(s.time || '4/4').split('/').map(Number), beats = tb * (4 / (tu || 4)), N = arr(s.notes || ['q', 'q', 'e', 'e', 'q', 'h', 'q', 'q']).map(String).filter(x => DUR[x]).slice(0, 32), bw = S * 2.2, rowH = S * 3.4, perRow = 2;
      let t = 0, bar = 0; const bars = [[]]; N.forEach(x => { const d = DUR[x][0]; if (t + d > beats + 1e-9) { bars.push([]); bar++; t = 0; } bars[bar].push([x, t, d]); t += d; if (Math.abs(t - beats) < 1e-9 && x !== N[N.length - 1]) { } });
      D.text(tb + '/' + tu, -S * 1.2, rowH * 0.3, { size: 1.1, weight: 700, c: 'ink' });
      bars.forEach((B, bi) => { const row = Math.floor(bi / perRow), col = bi % perRow, x0 = col * (beats * bw + S * 0.8), y0 = row * rowH, sum = B.reduce((a, q) => a + q[2], 0); D.stage(); D.key('bar' + (bi + 1)); D.rect(x0, y0, beats * bw, S * 1.2, 0, { c: Math.abs(sum - beats) < 1e-9 ? 'grey' : 'red', lw: 1.2 });
        B.forEach(([x, st, d], i) => { const rest = x === 'r', c = rest ? 'grey' : pk.col(['w', 'h', 'q', 'e', 's', 'h.', 'q.'].indexOf(x) + 1); D.rect(x0 + st * bw + 1.5, y0 + 1.5, d * bw - 3, S * 1.2 - 3, 3, { c, lw: 1.2, f: rest ? null : c, fa: 0.4, dash: rest ? [3, 3] : null }); if (d * bw > S * 1.2) D.text(rest ? '休' : DUR[x][1].replace('音符', ''), x0 + (st + d / 2) * bw, y0 + S * 0.6, { size: 0.55, solo: true }); });
        if (s.count !== false) for (let b = 0; b < beats; b += 0.5) D.text(b % 1 ? '&' : String(b + 1), x0 + (b + 0.25) * bw, y0 + S * 1.5, { size: 0.6, ay: 0, c: b % 1 ? 'grey' : 'ink', weight: b % 1 ? 400 : 700 });
        if (Math.abs(sum - beats) > 1e-9) D.text('只有 ' + fmt(sum, 2) + ' 拍', x0 + beats * bw / 2, y0 - S * 0.2, { size: 0.6, ay: 1, c: 'red' }); D.key(null); });
      D.foot('每格寬度＝拍數；四分音符＝1 拍、八分音符＝半拍', { size: 0.7, c: 'grey', gap: 0.6 });
    }
  });
})(Kinema);

/* Kinema — 程式設計補充包：圖（自動排版，BFS／DFS 走訪順序、Dijkstra 最短路徑由程式算）、程式碼面板（語法上色、執行到第幾行、變數表） */
(function (K) {
  'use strict';
  const D_ = K.defDiagram, pk = K.pk, arr = pk.arr, num = pk.num;
  K.defPack('cs2', { name: '程式設計（圖論、程式追蹤）', keys: ['程式', '程式設計', '寫程式', '學程式', '演算法', '資料結構', '圖論', '節點', '最短路徑', 'dijkstra', 'bfs', 'dfs', '廣度優先', '深度優先', '拓撲', '最小生成樹', '程式碼', '程式追蹤', '追蹤程式', '變數', '迴圈', '遞迴', '函式', 'python', 'javascript', 'c++', 'java', 'code', 'graph', 'shortest path', 'breadth first', 'depth first', 'variable', 'loop', 'recursion', 'function', 'programming', 'algorithm'],
    tip: '圖與網路用 graph（只給邊，排版、BFS／DFS 順序、最短路徑由程式算；step 逐步走訪），程式執行過程用 code（語法上色、目前行、變數表）。陣列、堆疊、佇列、樹用 cs 包的元件。' });

  /* ---------- graph ---------- */
  D_('graph', {
    subject: 'cs2', doc: '圖：給邊（可加權重、有向），節點位置由程式排（圓形或力導向），algo 可算 BFS、DFS 走訪順序或 Dijkstra／最短路徑，並用 step 一步一步亮起來',
    props: { edges: "[['A','B',4], ['A','C',2], ['B','D',5]]（第三個數字＝權重，可省略）", directed: 'true＝有向圖', algo: "'bfs'｜'dfs'｜'dijkstra'｜'mst'（最小生成樹）", start: "起點 'A'", end: "終點（dijkstra 用）", layout: "'circle'｜'force'（預設自動）" },
    keys: "節點名稱、'path'",
    build(n, D, s) {
      const S = D.S, E = arr(s.edges || [['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 5], ['C', 'D', 8], ['C', 'E', 10], ['D', 'E', 2], ['D', 'F', 6], ['E', 'F', 3]]).slice(0, 30).map(e => [String(e[0]), String(e[1]), e[2] == null ? null : num(e[2], 1)]), V = [...new Set(E.flatMap(e => [e[0], e[1]]))].slice(0, 16), N = V.length, dir = !!s.directed, wt = E.some(e => e[2] != null);
      const adj = {}; V.forEach(v => adj[v] = []); E.forEach(([a, b, w]) => { adj[a].push([b, w == null ? 1 : w]); if (!dir) adj[b].push([a, w == null ? 1 : w]); }); V.forEach(v => adj[v].sort((x, y) => x[0] < y[0] ? -1 : 1));
      /* 力導向排版 */
      const P = {}; V.forEach((v, i) => { const a = i / N * 2 * Math.PI - Math.PI / 2; P[v] = [Math.cos(a), Math.sin(a)]; });
      if (s.layout !== 'circle' && N > 3) { for (let it = 0; it < 300; it++) { const F = {}; V.forEach(v => F[v] = [0, 0]); V.forEach((a, i) => V.forEach((b, j) => { if (j <= i) return; const dx = P[a][0] - P[b][0], dy = P[a][1] - P[b][1], d2 = dx * dx + dy * dy + 0.01, f = 0.05 / d2; F[a][0] += dx * f; F[a][1] += dy * f; F[b][0] -= dx * f; F[b][1] -= dy * f; })); E.forEach(([a, b]) => { const dx = P[b][0] - P[a][0], dy = P[b][1] - P[a][1], d = Math.hypot(dx, dy) || 0.01, f = (d - 0.9) * 0.08; F[a][0] += dx / d * f; F[a][1] += dy / d * f; F[b][0] -= dx / d * f; F[b][1] -= dy / d * f; }); V.forEach(v => { P[v][0] += F[v][0]; P[v][1] += F[v][1]; }); } }
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; V.forEach(v => { x0 = Math.min(x0, P[v][0]); x1 = Math.max(x1, P[v][0]); y0 = Math.min(y0, P[v][1]); y1 = Math.max(y1, P[v][1]); }); const sc = Math.min(S * 14 / (x1 - x0 || 1), S * 9 / (y1 - y0 || 1)); V.forEach(v => { P[v] = [(P[v][0] - (x0 + x1) / 2) * sc, (P[v][1] - (y0 + y1) / 2) * sc]; });
      const r = Math.max(S * 0.85, ...V.map(v => D.measure(v, { size: 0.95, weight: 700 })[0] / 2 + S * 0.35)), algo = s.algo ? String(s.algo).toLowerCase() : null, st = s.start != null ? String(s.start) : V[0];
      let order = [], tree = [], dist = {}, path = [];
      if (algo === 'bfs') { const seen = new Set([st]), q = [st]; while (q.length) { const u = q.shift(); order.push(u); adj[u].forEach(([w]) => { if (!seen.has(w)) { seen.add(w); q.push(w); tree.push([u, w]); } }); } }
      if (algo === 'dfs') { const seen = new Set(); const go = u => { seen.add(u); order.push(u); adj[u].forEach(([w]) => { if (!seen.has(w)) { tree.push([u, w]); go(w); } }); }; if (adj[st]) go(st); }
      if (algo === 'dijkstra') { V.forEach(v => dist[v] = Infinity); dist[st] = 0; const prev = {}, done = new Set(); while (done.size < N) { let u = null; V.forEach(v => { if (!done.has(v) && (u === null || dist[v] < dist[u])) u = v; }); if (u === null || dist[u] === Infinity) break; done.add(u); order.push(u); adj[u].forEach(([w, c]) => { if (dist[u] + c < dist[w]) { dist[w] = dist[u] + c; prev[w] = u; } }); } V.forEach(v => { if (prev[v]) tree.push([prev[v], v]); }); const en = s.end != null ? String(s.end) : V[N - 1]; let c = en; while (c && c !== st && prev[c]) { path.unshift([prev[c], c]); c = prev[c]; } n.gEnd = en; }
      if (algo === 'mst') { const par = {}; V.forEach(v => par[v] = v); const f = x => par[x] === x ? x : (par[x] = f(par[x])); E.slice().sort((a, b) => (a[2] || 1) - (b[2] || 1)).forEach(([a, b, w]) => { if (f(a) !== f(b)) { par[f(a)] = f(b); tree.push([a, b]); order.push(a + '-' + b); } }); }
      const inT = (a, b) => tree.some(([p, q]) => (p === a && q === b) || (!dir && p === b && q === a)), inP = (a, b) => path.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
      const stepOf = v => { const i = order.indexOf(v); return i < 0 ? 0 : i + 1; };
      E.forEach(([a, b, w]) => { const pa = P[a], pb = P[b], d = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1, ux = (pb[0] - pa[0]) / d, uy = (pb[1] - pa[1]) / d, sx = pa[0] + ux * r, sy = pa[1] + uy * r, ex = pb[0] - ux * r, ey = pb[1] - uy * r; const hot = algo === 'mst' ? inT(a, b) : inT(a, b); const stp = algo === 'mst' ? (order.indexOf(a + '-' + b) + 1 || order.indexOf(b + '-' + a) + 1) : hot ? Math.max(stepOf(a), stepOf(b)) : 0;
        D.step(0); if (dir) D.arrow(sx, sy, ex, ey, { c: 'grey', lw: 1.6, head: 9 }); else D.line(sx, sy, ex, ey, { c: 'grey', lw: 1.6 });
        if (hot) { D.step(stp); D.key('tree'); D.line(sx, sy, ex, ey, { c: inP(a, b) ? 'red' : 'blue', lw: 4, op: 0.85 }); D.key(null); } D.step(0); });
      V.forEach(v => { D.step(0); D.key(v); D.circle(P[v][0], P[v][1], r, { c: 'ink', lw: 2, f: 'grey', fa: 0.12 }); D.key(null); const k = stepOf(v); if (algo && algo !== 'mst' && k) { D.step(k); D.circle(P[v][0], P[v][1], r, { c: v === st ? 'red' : 'blue', lw: 3, f: v === st ? 'red' : 'blue', fa: 0.3 }); D.step(0); } D.text(v, P[v][0], P[v][1], { size: 0.95, weight: 700, solo: true }); });
      D.stage(); D.step(0);
      if (wt) E.forEach(([a, b, w]) => { if (w == null) return; const pa = P[a], pb = P[b]; D.label(String(w), (pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, { size: 0.72, c: 'grey', cands: K.sideCands(D, String(w), pa[0], pa[1], pb[0], pb[1], { size: 0.72 }).slice(0, 4).concat([[(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]]) }); });
      if (algo === 'bfs' || algo === 'dfs') { order.forEach((v, i) => { D.step(i + 1); D.label(String(i + 1), P[v][0] + r * 0.75, P[v][1] - r * 0.75, { size: 0.62, c: 'red', weight: 700, cands: [[P[v][0] + r * 1.05, P[v][1] - r * 0.95], [P[v][0] - r * 1.05, P[v][1] - r * 0.95], [P[v][0] + r * 1.05, P[v][1] + r * 0.95]] }); }); D.step(0); D.foot((algo === 'bfs' ? 'BFS（廣度優先，用佇列）' : 'DFS（深度優先，用堆疊／遞迴）') + '：' + order.join(' → '), { size: 0.8, gap: 0.8 }); }
      if (algo === 'dijkstra') { V.forEach(v => { if (!isFinite(dist[v])) return; D.step(stepOf(v)); D.label('d=' + dist[v], P[v][0], P[v][1] + r, { size: 0.6, c: 'red', dirs: [[0, 1], [1, 1], [-1, 1]], r: S * 0.1 }); }); D.step(0); D.foot('Dijkstra 從 ' + st + ' 出發：' + st + ' 到 ' + n.gEnd + ' 最短距離 ' + dist[n.gEnd] + '，路徑 ' + (path.length ? [st].concat(path.map(p => p[1])).join(' → ') : '無'), { size: 0.78, gap: 0.8 }); }
      if (algo === 'mst') D.foot('最小生成樹（Kruskal，從最輕的邊開始、不成環）：總權重 ' + tree.reduce((a, [p, q]) => a + (E.find(e => (e[0] === p && e[1] === q) || (e[0] === q && e[1] === p))[2] || 1), 0), { size: 0.78, gap: 0.8 });
    }
  });

  /* ---------- code ---------- */
  const KW = /\b(def|return|if|elif|else|for|while|in|range|print|import|from|class|function|const|let|var|int|float|double|char|void|bool|true|false|True|False|None|null|new|public|static|private|and|or|not|break|continue|struct|include|using|namespace|std|cout|cin|endl|lambda|yield|try|except|catch|finally|switch|case)\b/;
  D_('code', {
    subject: 'cs2', doc: '程式碼面板：等寬字、行號、關鍵字上色，箭頭指出正在執行的行，右邊變數表顯示目前的值（輸出也可以放）。要逐步執行時用多個 step 的 set 改 line 與 vars',
    props: { code: '程式碼（\\n 換行，最多 24 行）', line: '目前執行到第幾行（從 1 開始）', vars: "{i: 2, total: 3}", output: '輸出（選用）', lang: "'python'（只影響標題）" },
    keys: "'L3'（第 3 行）、'vars'、'output'",
    build(n, D, s) {
      const S = D.S, lines = String(s.code || 'total = 0\nfor i in range(3):\n    total += i\nprint(total)').split('\n').slice(0, 24), ln = num(s.line, 0), lh = S * 1.25, cw = D.measure('0', { size: 0.82 })[0], sp = Math.max(cw * 0.45, D.measure('a a', { size: 0.82 })[0] - D.measure('aa', { size: 0.82 })[0]);
      const W = Math.max(S * 12, Math.max(...lines.map(l => l.length)) * cw * 1.02 + S * 3.2), H = lines.length * lh + S * 1.4;
      D.rect(0, 0, W, H, 6, { c: 'grey', lw: 1.4, f: 'grey', fa: 0.08 }); if (s.lang) D.text(String(s.lang), W - S * 0.4, -S * 0.25, { size: 0.62, ax: 1, ay: 1, c: 'grey' });
      lines.forEach((l, i) => { const y = S * 0.7 + (i + 0.5) * lh; D.key('L' + (i + 1)); if (i + 1 === ln) D.rect(S * 0.2, y - lh / 2, W - S * 0.4, lh, 3, { c: null, f: 'yellow', fa: 0.3 }); D.text(String(i + 1), S * 1.4, y, { size: 0.66, ax: 1, c: 'grey', solo: true });
        const toks = l.split(/(\s+|[()\[\]{}:,=+\-*/<>;."']|#.*$|\/\/.*$)/).filter(t => t !== ''); let x = S * 2, ind = l.match(/^\s*/)[0].length; x += ind * cw * 0.98;
        toks.forEach(t => { if (/^\s+$/.test(t)) { if (x > S * 2 + ind * cw * 0.98 + 0.5) x += t.length * sp; return; } const c = /^(#|\/\/)/.test(t) ? 'grey' : KW.test(t) ? 'purple' : /^\d+(\.\d+)?$/.test(t) ? 'gold' : /^["']/.test(t) ? 'green' : 'ink'; D.text(t, x, y, { size: 0.82, ax: 0, c, solo: true, weight: c === 'purple' ? 700 : 400 }); x += D.measure(t, { size: 0.82, weight: c === 'purple' ? 700 : 400 })[0]; }); D.key(null); });
      if (ln >= 1 && ln <= lines.length) { const y = S * 0.7 + (ln - 0.5) * lh; D.arrow(-S * 1.4, y, -S * 0.25, y, { c: 'red', lw: 2.6, head: 9 }); }
      const vars = s.vars && typeof s.vars === 'object' ? Object.keys(s.vars).slice(0, 10) : []; if (vars.length) { D.stage(); D.key('vars'); const vx = W + S * 1.2, kw = Math.max(...vars.map(k => D.measure(k, { size: 0.8 })[0])) + S * 0.8, vw = Math.max(S * 3, ...vars.map(k => D.measure(JSON.stringify(s.vars[k]), { size: 0.8 })[0] + S * 0.8)); D.text('變數', vx, -S * 0.25, { size: 0.68, ax: 0, ay: 1, c: 'grey' }); vars.forEach((k, i) => { const y = i * lh * 1.1; D.rect(vx, y, kw, lh * 1.1, 0, { c: 'grey', lw: 1 }); D.rect(vx + kw, y, vw, lh * 1.1, 0, { c: 'blue', lw: 1.2, f: 'blue', fa: 0.08 }); D.text(k, vx + kw / 2, y + lh * 0.55, { size: 0.8, solo: true }); D.text(JSON.stringify(s.vars[k]), vx + kw + vw / 2, y + lh * 0.55, { size: 0.8, weight: 700, c: 'blue', solo: true }); }); D.key(null); }
      if (s.output != null) { D.stage(); D.key('output'); D.foot('輸出：' + String(s.output), { x: W / 2, size: 0.8, c: 'green', gap: 0.6 }); D.key(null); }
    }
  });
})(Kinema);
