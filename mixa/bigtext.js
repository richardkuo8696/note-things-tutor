/* 手機上把圖裡的字放大（只在窄舞台）。
   根因：手機的舞台寬 610，整張再縮成約 0.6 倍；圖原本多半畫成 700–900 寬，先縮進 525 寬，
   16–18px 的字最後只剩 7–9px。圖不能再大，但字旁邊通常還有空位。
   做法：同一種字（同字級、同顏色、都是數字或都不是）一起放大，放大到實際約 10px；
   放大後不壓線、不疊字、不超出原本範圍才算數，放不下就小一級再試。所以圖的長寬、排版都不變。
   另外，圖下面的一長行說明常常比圖還寬，整張圖因此被縮得更小 → 直放時改成兩三行（下面本來就有空位），圖和字都變大。
   關閉：window.__bigText=false */
(function () {
  if (!window.SB) return;
  const W = innerWidth, H = innerHeight, NEED = 17, MAX = 1.5, NUM = /^[-−+±×·\d.,%°/ ⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+$/;
  const boxOf = (t, inv) => { let q; try { q = t.getBBox(); } catch (e) { return null; } const m = q.width && t.getScreenCTM(); if (!m) return null; const M = inv.multiply(m); return Math.abs(M.b) > .01 ? null : { t, k: M.a, x: q.x * M.a + M.e, y: q.y * M.d + M.f, w: q.width * M.a, h: q.height * M.d }; };
  const cv = document.createElement('canvas').getContext('2d');
  /* 斷行：先看標點和空格，都沒有才在中文字之間斷；數字、英文、括號裡不斷 */
  function wrap(str, font, w, again) { cv.font = font; /* 「a = g sinθ」這種式子的空格先黏住，不從等號旁邊斷 */ str = str.replace(/ ([=<>≥≤≈≠+−×·/→⇒-]) (?! )/g, '\u00a0$1\u00a0').replace(/([A-Za-z]) (?=\d)/g, '$1\u00a0');   /* 「BC 2」是一件事，不拆成兩行 */ const seg = str.match(/(?:[^，；。、：,;\s]|\u00a0)+[，；。、：,;]*(?:(?!\u00a0)\s)*|\s+/g) || [str], out = []; let cur = '';
    const push = p => { if (cur && cv.measureText((cur + p).trimEnd()).width > w) { out.push(cur.trimEnd()); cur = p.trimStart(); } else cur += p; };
    seg.forEach(p => { if (cv.measureText(p.trimEnd()).width <= w) return push(p); (p.match(/[\u3400-\u9fff][，；。、：」）]*|[^\u3400-\u9fff]+/g) || [p]).forEach(push); }); if (cur.trim()) out.push(cur.trimEnd());
    if (!again && out.length > 1 && cv.measureText(out[out.length - 1]).width < w * .3) { const b = wrap(str, font, w * .8, true); if (b.length === out.length) return b.map(l => l.replace(/([A-Za-z])\u00a0(?=\d)/g, '$1 ')); }   /* 最後一行只剩一兩個字：收窄一點再排一次，兩行比較平均 */
    return again ? out : out.map(l => l.replace(/([A-Za-z])\u00a0(?=\d)/g, '$1 ')); }
  SB._wrapCaps = function (s) {
    if (window.__bigText === false || W >= 800 || H < W || !SB._textBoxes || s.hasAttribute('data-capwrap')) return; s.setAttribute('data-capwrap', '1');
    const m0 = s.getScreenCTM(); if (!m0) return; const inv = m0.inverse(), ink = SB._fullBBox(s, true), base = ink.y + ink.height;
    const T = [...s.querySelectorAll('text')].filter(t => t.textContent.trim() && !t.closest('defs,marker,clipPath')).map(t => boxOf(t, inv)).filter(Boolean);
    const low = T.filter(b => b.y + b.h * .35 > base).sort((a, b) => a.y - b.y); if (!low.length) return;
    if (low.some(b => b.t.querySelector('animate[attributeName="y"],animate[attributeName="x"],animateTransform') || Math.abs(b.k - 1) > .02 || !isFinite(parseFloat(b.t.getAttribute('y'))) || !isFinite(parseFloat(b.t.getAttribute('x'))))) return;
    const rows = []; low.forEach(b => { const r = rows[rows.length - 1]; if (r && b.y + b.h / 2 < r.y1) { r.L.push(b); r.y1 = Math.max(r.y1, b.y + b.h); } else rows.push({ L: [b], y: b.y, y1: b.y + b.h }); });
    /* 同一排左右並列的（圖例）不拆；輪流出現、疊在同一個位置的各自拆 */
    const full = Math.max(...T.map(b => b.x + b.w), ink.x + ink.width) - Math.min(...T.map(b => b.x), ink.x);
    rows.forEach(r => { r.cap = r.L.some(b => b.w > .4 * full) /* 短的是元件自己的標籤（電阻值、軸名），不能搬到中間 */ && r.L.every(b => !b.t.children.length || ![...b.t.children].some(c => c.tagName === 'tspan')) && r.L.every(b => r.L.every(c => Math.min(b.x + b.w, c.x + c.w) - Math.max(b.x, c.x) > .6 * Math.min(b.w, c.w))); });
    const rest = [...T.filter(b => !low.includes(b)), ...rows.filter(r => !r.cap).flatMap(r => r.L)]; let x0 = ink.x, x1 = ink.x + ink.width; rest.forEach(b => { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.w); });
    if (x1 - x0 < 380) { const c = (x0 + x1) / 2; x0 = c - 190; x1 = c + 190; } const D = x1 - x0, fit = Math.min(1, (W - 85) / (D + 20)), need = NEED / fit; let dy = 0, any = false;
    /* 圖下面一行一行靠左對齊的說明：折行後要留在同一條左邊線上，以前折行的那一句會自己往左凸出去 */
    const X = t => parseFloat(t.getAttribute('x')), col = t => getComputedStyle(t).textAnchor === 'start' && low.filter(b => Math.abs(X(b.t) - X(t)) < 1).length >= 3;
    const plan = rows.map(r => { if (!r.cap) return null; const P = r.L.map(b => { const cs = getComputedStyle(b.t), z = parseFloat(cs.fontSize), f = Math.max(z, Math.min(z * MAX, need)), font = `${cs.fontWeight} ${f}px ${cs.fontFamily}`; if (b.w * f / z <= D + 4 && f - z < .5) return null; return { b, z, f, col: col(b.t), L: wrap(b.t.textContent.trim(), font, col(b.t) ? Math.max(D * .7, x1 - X(b.t)) : D) }; }); return P.some(Boolean) && P.every(p => !p || p.L.length <= 4) ? P : null; });
    if (!plan.some(Boolean)) return;
    rows.forEach((r, i) => { const P = plan[i]; let extra = 0; r.L.forEach((b, j) => { const p = P && P[j], t = b.t, y = parseFloat(t.getAttribute('y')); if (!p) { if (dy) t.setAttribute('y', y + dy); return; } any = true;
        const an = getComputedStyle(t).textAnchor, x = p.L.length > 1 ? (an === 'middle' ? (x0 + x1) / 2 : an === 'end' ? x1 : p.col ? X(t) : x0) : an === 'middle' ? (x0 + x1) / 2 : Math.max(x0, Math.min(parseFloat(t.getAttribute('x')), x1 - b.w * p.f / p.z)), lh = p.f * 1.32;
        const an2 = [...t.children]; t.textContent = ''; t.style.fontSize = ''; t.setAttribute('font-size', p.f.toFixed(2)); t.setAttribute('x', x); t.setAttribute('y', y + dy + (p.f - p.z)); t.removeAttribute('data-label');
        if (p.L.length === 1) t.textContent = p.L[0]; else p.L.forEach((l, q) => { const e = document.createElementNS(s.namespaceURI, 'tspan'); e.setAttribute('x', x); if (q) e.setAttribute('dy', lh.toFixed(2)); e.textContent = l; t.appendChild(e); }); an2.forEach(c => t.appendChild(c));
        extra = Math.max(extra, (p.f - p.z) * 1.25 + (p.L.length - 1) * lh); }); dy += extra; });
    const fx = (s.getAttribute('data-fixed') || '').split(' ').map(Number); if (any && fx.length === 4 && fx.every(isFinite)) s.setAttribute('data-fixed', `${fx[0]} ${fx[1]} ${fx[2]} ${fx[3] + dy}`);
  };
  SB._bigText = async function (s) {
    if (window.__bigText === false || W >= 800 || H < 420 || !SB._textBoxes) return 0;
    const B = SB._textBoxes(s); if (!B.length || B.length > 260) return 0;
    const bb = SB._fullBBox(s), fx = (s.getAttribute('data-fixed') || '').split(' ').map(Number);
    let X0 = bb.x, X1 = bb.x + bb.width, Y0 = bb.y, Y1 = bb.y + bb.height;
    if (fx.length === 4 && fx.every(isFinite)) { X0 = Math.max(X0, fx[0]); Y0 = Math.max(Y0, fx[1]); X1 = Math.min(X1, fx[0] + fx[2]); Y1 = Math.min(Y1, fx[1] + fx[3]); }
    const fit = Math.min(1, (W - 85) / (X1 - X0 + 20)); if (!(fit > 0)) return 0;
    const size = t => parseFloat(getComputedStyle(t).fontSize) || 16, G = new Map();
    B.forEach(b => { const t = b.t, z = size(t), k = z * SB._svgScale(t) * fit; b.k = k; b.z = z;
      if (k >= NEED - .5 || t.closest('[data-nobig]') || t.querySelector('textPath,animate[attributeName="font-size"]') || t.hasAttribute('textLength')) return;
      const key = z.toFixed(1) + (t.getAttribute('fill') || '') + (NUM.test(t.textContent.trim()) ? '#' : ''); (G.get(key) || G.set(key, []).get(key)).push(b); });
    if (!G.size) return 0; const ink = await SB._inkMap(s); if (!ink) return 0;
    const inkOf = b => ink.sum(b.x - 1, b.y + b.h * .12, b.x + b.w + 1, b.y + b.h * .9);
    /* 兩個字框靠得多近（正的＝疊到）；本來就靠很近的可以維持原樣，但不能更近 */
    const ox = (a, c) => Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), oy = (a, c) => Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y), near = (a, c) => oy(a, c) > Math.min(a.h, c.h) * .12 ? ox(a, c) : -99, area = (a, c) => Math.max(0, ox(a, c)) * Math.max(0, oy(a, c));
    const worse = (n, c, b0, c0) => { const v = near(n, c); return v > -4 && (v > near(b0, c0) + .5 || area(n, c) > area(b0, c0) * 1.15 + 2); };
    /* 從錨點往外長、上下置中：放大後的位置用算的，不用每試一次就重排 */
    const grow = (b, f) => { const an = getComputedStyle(b.t).textAnchor, w = b.w * f, h = b.h * f; return { t: b.t, w, h, y: b.y - (h - b.h) / 2, x: an === 'middle' ? b.x - (w - b.w) / 2 : an === 'end' ? b.x - (w - b.w) : b.x }; };
    const ok = (b, n, now) => { if (n.x < Math.min(X0 - 8, b.x) || n.y < Math.min(Y0 - 6, b.y) || n.x + n.w > Math.max(X1 + 8, b.x + b.w) || n.y + n.h > Math.max(Y1 + 6, b.y + b.h)) return (window.__bw && __bw('邊', b), false);
      if (inkOf(n) > inkOf(b) * 1.3 + 3) return (window.__bw && __bw('線', b), false); return !HID.some(c => worse(n, c, b, c)) && !now.some(c => c.t !== b.t && worse(n, c, b, B.find(q => q.t === c.t))); };
    /* 輪流出現、還沒出場的字也要讓位 */
    const seen = new Set(B.map(b => b.t)), m0 = s.getScreenCTM(), inv = m0 && m0.inverse(), HID = [];
    if (inv) s.querySelectorAll('text').forEach(t => { if (seen.has(t) || !t.textContent.trim() || t.closest('defs,marker,clipPath')) return; let q; try { q = t.getBBox(); } catch (e) { return; } const m = q.width && t.getScreenCTM(); if (!m) return; const M = inv.multiply(m); if (Math.abs(M.b) > .01) return; HID.push({ t, x: q.x * M.a + M.e, y: q.y * M.d + M.f, w: q.width * M.a, h: q.height * M.d }); });
    const now = B.map(b => ({ t: b.t, x: b.x, y: b.y, w: b.w, h: b.h })); let done = 0;
    const put = (b, n) => { Object.assign(now.find(c => c.t === b.t), n); b.f = n.w / b.w; done++; };
    /* 量完再一起改字級 */
    for (const g of [...G.values()].sort((a, b) => a[0].k - b[0].k)) { const want = Math.min(MAX, NEED / g[0].k);
      for (const f of [want, 1 + (want - 1) * .75, 1 + (want - 1) * .5, 1 + (want - 1) * .28]) { if (f < 1.04) break; const N = g.map(b => grow(b, f)), gn = now.map(c => N.find(n => n.t === c.t) || c);
        if (g.every((b, i) => ok(b, N[i], gn))) { g.forEach((b, i) => put(b, N[i])); break; } } }
    /* 晚一點才出場的字也照樣放大，不然前後大小不一 */
    HID.forEach(b => { const t = b.t; b.z = size(t); b.k = b.z * SB._svgScale(t) * fit; if (b.k >= NEED - .5 || t.closest('[data-nobig]') || t.querySelector('textPath,animate[attributeName="font-size"]') || t.hasAttribute('textLength')) return; const want = Math.min(MAX, NEED / b.k);
      for (const f of [want, 1 + (want - 1) * .5]) { const n = grow(b, f); if (n.x < X0 - 8 || n.x + n.w > X1 + 8 || n.y < Y0 - 6 || n.y + n.h > Y1 + 6 || inkOf(n) > inkOf(b) * 1.3 + 3 || HID.some(c => c !== b && worse(n, c.f ? grow(c, c.f) : c, b, c)) || now.some((c, i) => worse(n, c, b, B[i]))) continue; b.f = f; done++; break; } });
    /* 字墊著淺色底框的：字變大，底框也跟著變大（淺底不算「線」，以前字會跑出框外） */
    const PL = inv ? [...s.querySelectorAll('rect')].filter(r => !r.closest('defs,clipPath,mask') && !r.querySelector('animate,animateTransform')).map(r => boxOf(r, inv)).filter(r => r && r.k > 0 && r.w < (X1 - X0) * 1.05) : [];
    B.concat(HID).forEach(b => { if (!b.f) return; const n = grow(b, b.f), r = PL.filter(r => r.x <= b.x + 1 && r.y <= b.y + 3 && r.x + r.w >= b.x + b.w - 1 && r.y + r.h >= b.y + b.h - 3).sort((a, c) => a.w * a.h - c.w * c.h)[0]; if (!r) return;
      const x0 = Math.max(Math.min(r.x, n.x - 7), Math.min(r.x, X0 - 9)), x1 = Math.min(Math.max(r.x + r.w, n.x + n.w + 7), Math.max(r.x + r.w, X1 + 9)), y0 = Math.min(r.y, n.y), y1 = Math.max(r.y + r.h, n.y + n.h), e = r.t, A = (k, v) => e.setAttribute(k, +v.toFixed(2)); if (x0 === r.x && x1 === r.x + r.w && y0 === r.y && y1 === r.y + r.h) return;
      A('x', (+e.getAttribute('x') || 0) + (x0 - r.x) / r.k); A('y', (+e.getAttribute('y') || 0) + (y0 - r.y) / r.k); A('width', (x1 - x0) / r.k); A('height', (y1 - y0) / r.k); Object.assign(r, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); });
    B.concat(HID).forEach(b => { if (!b.f) return; const t = b.t, f = b.f, q = (e, a) => { const v = e.getAttribute(a); if (v && isFinite(v)) e.setAttribute(a, +(v * f).toFixed(2)); };
      t.querySelectorAll('tspan').forEach(e => { const z = e.getAttribute('font-size') || e.style.fontSize; if (z && !/em|%/.test(z)) { e.style.fontSize = ''; e.setAttribute('font-size', +(parseFloat(z) * f).toFixed(2)); } q(e, 'dy'); q(e, 'dx'); });
      t.style.fontSize = ''; t.setAttribute('font-size', +(b.z * f).toFixed(2)); if (size(t) < b.z * f - .3) t.style.fontSize = (b.z * f).toFixed(2) + 'px';
      const db = t.getAttribute('dominant-baseline') || ''; if (!/central|middle/.test(db) && !t.querySelector('animate[attributeName="y"]') && t.hasAttribute('y') && isFinite(t.getAttribute('y'))) t.setAttribute('y', +(+t.getAttribute('y') + b.z * (f - 1) * .36).toFixed(2)); });
    return done; };
})();
