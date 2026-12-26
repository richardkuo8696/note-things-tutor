/* 真正的深色配色（12/22 夜）。
   根因：深色以前是整個舞台套 CSS 濾鏡 invert＋hue-rotate＋contrast＋saturate，
   ① 每動一格，瀏覽器就要把整個舞台（1280×800）重算一次濾鏡 → 動畫掉格；② 對比被壓到 .78，顏色又灰又濁。
   做法：元件照舊用淺色的顏色畫，放上舞台那一刻把每個顏色換成深色版（OKLCH：保留色相，亮度對應到深色），畫面上不再有任何濾鏡。
     SB.skin(node)  把一塊圖換成深色（swapContent 比對新舊之前就要換好）
     其他時候才加進舞台的東西（標註、重點框）由 MutationObserver 補換。
     class="realc" 的圖本來就是真實顏色 → 不動。
   外層頁面（gold.js／skin.js／ui2.js）會塞「反相前」的卡片顏色進來 → 這裡用舊濾鏡的算法換算成畫面上原本看到的顏色。 */
(function () {
  if (!window.SB || SB.skin) return;
  const H = document.documentElement, isDk = () => H.classList.contains('dk');
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  /* ---- OKLab ---- */
  const lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), gam = v => v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055;
  const toLab = (r, g, b) => { r = lin(r / 255); g = lin(g / 255); b = lin(b / 255);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const raw = (L, a, b) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; };
  const toRgb = (L, C, h) => { let a = C * Math.cos(h), b = C * Math.sin(h), v = raw(L, a, b); for (let i = 0; i < 12 && v.some(x => x < -.002 || x > 1.002); i++) { a *= .9; b *= .9; v = raw(L, a, b); } return v.map(x => Math.round(cl(gam(cl(x))) * 255)); };
  const pw = (T, x) => { for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [x0, y0] = T[i - 1], [x1, y1] = T[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1); } return T[T.length - 1][1]; };
  let SF = [35, 35, 39], sfL = .255, sfA = 0, sfB = 0;                                        // 卡片底色（跟著 App 底色）
  const parse = s => { s = s.trim(); let m = /^#([0-9a-f]{3,8})$/i.exec(s); if (m) { let h = m[1]; if (h.length < 5) h = h.replace(/./g, '$&$&'); const n = parseInt(h.slice(0, 6), 16); return [n >> 16, n >> 8 & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1]; }
    m = /^rgba?\(([^)]+)\)$/i.exec(s); if (m) { const v = m[1].split(/[\s,/]+/).filter(Boolean).map(x => /%$/.test(x) ? parseFloat(x) / 100 : +x); return v.length >= 3 && v.every(x => x === x) ? [v[0], v[1], v[2], v.length > 3 ? v[3] : 1] : null; }
    m = /^hsla?\(([^)]+)\)$/i.exec(s); if (m) { const v = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat), S = v[1] / 100, L = v[2] / 100, k = n => (n + v[0] / 30) % 12, a = S * Math.min(L, 1 - L), f = n => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255, v.length > 3 ? v[3] : 1]; }
    return NAME[s.toLowerCase()] || null; };
  const NAME = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1], lightgray: [211, 211, 211, 1], lightgrey: [211, 211, 211, 1], darkgray: [169, 169, 169, 1], red: [220, 50, 40, 1], blue: [47, 111, 214, 1], green: [46, 157, 85, 1], orange: [224, 102, 43, 1], purple: [139, 79, 201, 1], yellow: [217, 164, 0, 1], brown: [140, 90, 40, 1], pink: [240, 150, 180, 1], teal: [26, 163, 163, 1], cyan: [26, 163, 163, 1], navy: [30, 50, 120, 1], gold: [217, 170, 40, 1], skyblue: [135, 206, 235, 1], lightblue: [173, 216, 230, 1], steelblue: [70, 130, 180, 1], crimson: [220, 20, 60, 1], tomato: [255, 99, 71, 1], coral: [255, 127, 80, 1] };
  /* 亮度對應：有顏色的主色留在好看的中亮區；粉彩底 → 帶色的深底；墨色 → 亮字 */
  const TC = [[0, .92], [.3, .84], [.5, .74], [.6, .72], [.72, .77], [.8, .74], [.87, .5], [.92, .36], [.96, .305], [1, .27]];
  const TF = [[0, .8], [.3, .66], [.45, .62], [.56, .635], [.64, .665], [.72, .72], [.8, .7], [.87, .48], [.92, .35], [.96, .3], [1, .27]];   // 色塊（上面常有白字）：比線和字深一階，白字才清楚
  const TN = () => [[0, .955], [.25, .93], [.45, .76], [.55, .7], [.7, .55], [.8, .45], [.88, .375], [.94, .32], [.975, .285], [1, sfL]];
  const CA = new Map();
  /* role：'t' 字的顏色（白字留白，因為白字一定在色塊上）、'f' 填色塊、'h' 字的外框（壓成深色）、'' 線條與其他 */
  const conv = (c, role) => { if (!c) return c; const key = role + c; let r = CA.get(key); if (r !== undefined) return r; r = c; const v = parse(c);
    if (v && v[3] > 0) { const [L, a, b] = toLab(v[0], v[1], v[2]), C = Math.hypot(a, b), h = Math.atan2(b, a);
      if (role === 't' && L > .97) r = c;
      else { const k = cl((C - .012) / .03), Ln = pw(TN(), L), Lc = pw(role === 'f' ? TF : TC, L), L2 = role === 'h' ? Math.min(.3, Ln + (Lc - Ln) * k) : Ln + (Lc - Ln) * k; const pastel = cl((L - .82) / .1), C2 = C * (1 + pastel * .55), wn = (1 - k) * cl((1 - L2) * 1.2);
        const A = Math.cos(h) * C2 + sfA * wn, B = Math.sin(h) * C2 + sfB * wn, q = toRgb(L2, Math.hypot(A, B), Math.atan2(B, A)); r = v[3] < 1 ? `rgba(${q.join(',')},${v[3]})` : '#' + q.map(x => x.toString(16).padStart(2, '0')).join(''); } }
    if (CA.size > 6000) CA.clear(); CA.set(key, r); return r; };
  const CRE = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)|\b(?:white|black)\b/gi;
  const convAll = (s, role) => s.replace(CRE, m => conv(m, role));
  const css = s => s.replace(/([a-z-]+)(\s*:\s*)([^;{}]+)/gi, (m, p, c, v) => /url\(/.test(v) ? m : /^(?:background|border|color|fill|stroke|box-shadow|outline|text-decoration|stop-color|-webkit-text)/i.test(p) ? p + c + convAll(v, /^(?:color|-webkit-text-fill)/i.test(p) ? 't' : /^(?:background|fill|stop)/i.test(p) ? 'f' : '') : m);

  const ATTR = ['fill', 'stroke', 'stop-color', 'color', 'flood-color'], TXT = /^(text|tspan)$/i;
  const one = e => { if (e.__sk) return; e.__sk = 1; const tg = e.tagName; if (!e.getAttribute) return; const t = TXT.test(tg);
    for (const a of ATTR) { const v = e.getAttribute(a); if (!v || v === 'none' || v[0] === 'u' || v === 'currentColor' || v === 'inherit' || v === 'transparent') continue; if (t && a === 'stroke' && /^(#fff|#ffffff|white)$/i.test(v)) { if (v !== '#fff') e.setAttribute(a, '#fff'); continue; } const n = conv(v, t && a === 'stroke' ? 'h' : a === 'fill' ? (t ? 't' : 'f') : a === 'stop-color' ? 'f' : ''); if (n !== v) e.setAttribute(a, n); }
    const st = e.getAttribute('style'); if (st && /#|rgb|hsl|white|black/i.test(st)) { const n = css(st); if (n !== st) e.setAttribute('style', n); }
    if (/^(animate|set)$/i.test(tg)) { const an = e.getAttribute('attributeName'); if (/^(fill|stroke|stop-color)$/.test(an)) { const role = an === 'fill' && e.parentNode && TXT.test(e.parentNode.tagName) ? 't' : an === 'fill' ? 'f' : ''; for (const a of ['values', 'from', 'to']) { const v = e.getAttribute(a); if (v) e.setAttribute(a, v.split(';').map(x => conv(x.trim(), role)).join(';')); } } }
    else if (/^style$/i.test(tg)) e.textContent = css(e.textContent); };
  const walk = (e, top) => { if (e.nodeType !== 1) return; const cs = e.classList; if (cs && (cs.contains('realc') || cs.contains('artc') || cs.contains('kinph') || cs.contains('kinhost'))) { if (cs.contains('realc') || cs.contains('artc')) e.querySelectorAll('.onbg').forEach(one); return; }   /* 實景圖保留原色，但寫在卡片底色上的字（標題、圖說）要跟著換，不然深字疊深底 */   /* mask 靠黑白決定透不透，也不能換 */ if (/^(img|image|video|canvas|mask)$/i.test(e.tagName)) return;
    if (e.tagName === 'svg' && !e.__sk && !e.getAttribute('fill') && !e.style.fill && !e.closest('.katex')) e.style.color = conv('#111', '') , e.setAttribute('fill', '#111');
    one(e); for (let c = e.firstElementChild; c; c = c.nextElementSibling) walk(c); };
  SB.skin = n => { if (isDk() && n) walk(n); return n; };

  /* ---- 樣式表：把淺色的規則逐條換成深色版 ---- */
  let sheet = null; const EXT = new Set(['gdStg', 'ntSkc', 'u2stg']);
  const COLP = ['color', 'background-color', 'background-image', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'box-shadow', 'fill', 'stroke'];
  function sheets() { if (!sheet) { sheet = document.createElement('style'); sheet.id = 'dkAuto'; document.head.appendChild(sheet); } if (!isDk()) { sheet.textContent = ''; return; } const out = [];
    for (const s of document.styleSheets) { const o = s.ownerNode; if (!o || o === sheet || EXT.has(o.id)) continue; let R; try { R = s.cssRules; } catch (e) { continue; }
      for (const r of R) { if (!r.style || !r.selectorText || /html\.dk|:root|^html|^body|katex/.test(r.selectorText)) continue; const d = []; for (const p of COLP) { const v = r.style.getPropertyValue(p); if (!v || /inherit|initial|transparent|currentcolor/i.test(v) && !/#|rgb/.test(v)) continue; const n = convAll(v, p === 'color' ? 't' : /^background/.test(p) ? 'f' : ''); if (n !== v) d.push(p + ':' + n + (r.style.getPropertyPriority(p) ? '!important' : '')); }
        if (d.length) out.push(r.selectorText.split(',').map(x => 'html.dk ' + x.trim()).join(',') + '{' + d.join(';') + '}'); } }
    const hx = q => 'rgb(' + q.join(',') + ')', edge = SF.map(v => Math.min(255, v + 20));
    out.push(`html.dk #stage{background:transparent;color:#ececf0}html.dk .panel{background:${hx(SF)};border-color:${hx(edge)};box-shadow:0 1px 0 rgba(255,255,255,.045) inset,0 14px 34px -18px rgba(0,0,0,.7)}html.dk .kinwait{background:rgba(255,255,255,.05)!important}html.dk .panel .cap{background:${hx(SF)}}html.dk .panel text[stroke="#fff"],html.dk .panel text[stroke="#ffffff"]{stroke:${hx(SF)}}html.dk .panel .realc text[stroke="#fff"]{stroke:#fff}`);   /* 實景圖保留真實顏色：字的白邊也留著 */
    sheet.textContent = out.join('\n'); }

  /* ---- 外層頁面塞進來的「反相前」顏色：照舊濾鏡算出畫面上該有的顏色 ---- */
  const HR = [[-.574, 1.43, .144], [.426, .43, .144], [.426, 1.43, -.856]], SA = (s => [[.213 + .787 * s, .715 - .715 * s, .072 - .072 * s], [.213 - .213 * s, .715 + .285 * s, .072 - .072 * s], [.213 - .213 * s, .715 - .715 * s, .072 + .928 * s]])(.92);
  const mul = (M, v) => M.map(r => cl(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]));
  const old = c => { const v = parse(c); if (!v) return c; const k = parseFloat(getComputedStyle(H).getPropertyValue('--dkc')) || .78; let y = mul(HR, [0, 1, 2].map(i => 1 - v[i] / 255)); y = y.map(x => cl((x - .5) * k + .5)); y = mul(SA, y); return `rgba(${y.map(x => Math.round(x * 255)).join(',')},${v[3]})`; };
  const ext = s => { if (!EXT.has(s.id)) return; const t = s.textContent; if (t !== s.__out) s.__src = t; const n = isDk() ? s.__src.replace(CRE, old) : s.__src; if (n !== t) { s.__out = n; s.textContent = n; } else s.__out = n; };
  const extAll = () => document.querySelectorAll('head style').forEach(ext);
  new MutationObserver(L => { let hit = false; for (const m of L) { const o = m.target.nodeType === 1 && m.target.closest ? m.target.closest('style') : m.target.parentNode; if (o && EXT.has(o.id)) hit = true; m.addedNodes.forEach(n => { if (n.id && EXT.has(n.id)) hit = true; }); } if (hit) extAll(); }).observe(document.head, { childList: true, subtree: true, characterData: true });

  /* ---- 後來才加進舞台的東西 ---- */
  const stage = document.getElementById('stage');
  new MutationObserver(L => { if (!isDk()) return; for (const m of L) m.addedNodes.forEach(n => { if (n.nodeType !== 1 || n.__sk) return; const p = n.parentElement; if (!p || p.closest('.realc,.artc,.kinph,.kinhost')) return; if (n.classList && n.classList.contains('panel')) return; walk(n); }); }).observe(stage, { childList: true, subtree: true });

  /* ---- 主題 ---- */
  let last = '';
  function apply() { const dk = isDk(), bg = getComputedStyle(H).getPropertyValue('--dkbg') || '', key = dk + bg + (H.dataset.lk || ''); if (key === last) return; last = key;
    if (dk) { const v = parse(bg) || [28, 28, 31]; const [L, a, b] = toLab(v[0], v[1], v[2]); sfA = Math.max(-.02, Math.min(.02, a)); sfB = Math.max(-.02, Math.min(.02, b)); sfL = Math.max(.2, Math.min(.34, L + .032)); SF = toRgb(sfL, Math.hypot(sfA, sfB), Math.atan2(sfB, sfA)); CA.clear(); }
    sheets(); extAll();
    /* 上課中切深淺色：把畫面上每塊圖從原稿重新上色，不重播 */
    if (SB.panels) for (const [, P] of SB.panels) { const src = P.node && P.node.__src; if (!src || P.node.querySelector('[data-kin]')) continue; const nn = src.cloneNode(true); nn.__src = src; if (dk) walk(nn); if (SB.dress) SB.dress(nn);   /* 外觀的特色（look.js） */ try { P.node.replaceWith(nn); P.node = nn; } catch (e) { } }
  }
  SB.themeApply = apply;
  new MutationObserver(apply).observe(H, { attributes: true, attributeFilter: ['class', 'style'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { last = ''; apply(); }); apply();
  window.__dark = { parse, toLab, toRgb, conv, old, surface: () => SF.slice() };
})();
