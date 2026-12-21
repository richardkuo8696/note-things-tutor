/* MIX A 標註層 marks.js（12/21 Richard：「每個節點左邊點一個點，拿筆沿樹外圍描一圈」講了三次都畫不出來）
   根因：元件（tree、ds、circuit…）是封閉的，只收自己的參數，沒有地方放「在圖上點點、圈起來、標號、沿外圍描一圈」
   → 要求被默默丟掉。這一層加在所有面板上面：用圖上的字（或零件名 data-k）指出位置，形狀由程式算，不是模型手算座標。

   一格分鏡可以加：
     "mark":[ {"on":"面板id","type":"dot","at":["50","30"],"side":"left","color":"紅"},
              {"on":"t","type":"ring","at":"40"},
              {"on":"t","type":"num","at":"20","text":"1"},
              {"on":"t","type":"arrow","at":"50","to":"30","text":"先走左邊"},
              {"on":"t","type":"path","at":["50","30","20"],"color":"綠"},          ← 依序穿過幾個東西（電流路徑、走訪路線）
              {"on":"t","type":"trace","from":"50","side":"left","ticks":"left","seq":"前序"} ]   ← 拿筆沿外圍描一圈
     "unmark":["t"]   收掉這塊面板上的標註
   標註會留到後面幾格（像 show 一樣累積），面板換成別的內容或 hide 就跟著消失。
   trace：在選到的東西（around，省略＝整張圖的節點和連線）外面算出一條等距外框，從 from 的 side 那一側出發、逆時針（dir:"cw" 順時針）一筆描完，
   筆尖是一個點；ticks:"left|below|right" 在每個節點那一側先點一個小點，筆經過時點亮、節點閃一下、seq 依經過順序把節點名字串起來
   （二元樹：left＝前序、below＝中序、right＝後序；也可以用在任何「繞一圈依序碰到」的圖）。 */
(function () {
  if (!window.SB || window.__mkOn) return; window.__mkOn = 1;
  const NS = 'http://www.w3.org/2000/svg';
  const CN = { '紅': '#d1453b', '橘': '#e0662b', '橙': '#e0662b', '黃': '#d9a400', '綠': '#2e9d55', '青': '#1aa3a3', '藍': '#2f6fd6', '紫': '#8b4fc9', '灰': '#8a8a8a', '黑': '#111111' };
  const EN = { red: '#d1453b', orange: '#e0662b', yellow: '#d9a400', green: '#2e9d55', teal: '#1aa3a3', cyan: '#1aa3a3', blue: '#2f6fd6', purple: '#8b4fc9', gray: '#8a8a8a', grey: '#8a8a8a', black: '#111111' };
  const DEF = { dot: '#d1453b', ring: '#e0662b', num: '#2f6fd6', arrow: '#e0662b', path: '#2e9d55', trace: '#2f6fd6' };
  const col = (c, t) => { if (!c) return DEF[t] || '#d1453b'; const s = String(c).trim().replace(/色$/, ''); return CN[s] || EN[s.toLowerCase()] || s; };
  const el = (tag, at, par) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (par) par.appendChild(e); return e; };
  const arr = v => v == null ? [] : Array.isArray(v) ? v : [v];
  const issue = (m, id) => { try { SB.issues.push({ kind: 'mark', panel: id, msg: m }); } catch (e) { } };
  const norm = t => String(t == null ? '' : t).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉⁺⁻₊₋]/g, c => '0123456789012345678901+-+-'['⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉⁺⁻₊₋'.indexOf(c)]).replace(/\*\*|[\s（）()^_{}$\\]|−/g, m => m === '−' ? '-' : '');

  /* ---------- 每一格「這時候畫面上該有的標註」：照分鏡累積 ---------- */
  function plan(frames) {
    const cur = new Map(), kind = new Map(), out = []; let n = 0;
    frames.forEach((f, fi) => {
      f = f || {};
      arr(f.hide).forEach(id => cur.delete(String(id)));
      arr(f.unmark).forEach(id => cur.delete(String(id)));
      Object.entries(f.show && typeof f.show === 'object' ? f.show : {}).forEach(([id, p]) => { const k = p && p.kind; if (kind.has(id) && kind.get(id) !== k) cur.delete(id); kind.set(id, k); });
      arr(f.mark || f.marks).forEach(m => { if (!m || typeof m !== 'object') return; const on = String(m.on || m.panel || Object.keys(f.show || {})[0] || ''); if (!on) { issue('標註沒說在哪塊面板（on）'); return; }
        if (!cur.has(on)) cur.set(on, []); cur.get(on).push({ ...m, on, _n: ++n, _f: fi }); });
      const snap = {}; for (const [id, L] of cur) snap[id] = L.slice(); out.push(snap);
    });
    return out;
  }

  /* ---------- 在面板裡找東西：圖上的字（或 data-k 零件名）→ 外框（面板座標） ---------- */
  function finder(node) {
    const inv = (() => { const m = node.getScreenCTM && node.getScreenCTM(); return m ? m.inverse() : null; })();
    const pt = (x, y) => { if (!inv) return { x, y }; const p = node.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(inv); return { x: q.x, y: q.y }; };
    const box = e => { const r = e.getBoundingClientRect(); const a = pt(r.left, r.top), b = pt(r.right, r.bottom); return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), e }; };
    const own = e => !e.closest('defs,marker,[data-mk]');
    const vb = node.viewBox && node.viewBox.baseVal && node.viewBox.baseVal.width ? node.viewBox.baseVal : null; const NB = vb ? { w: vb.width, h: vb.height } : (() => { const b = box(node); return { w: b.w, h: b.h }; })(); const NA = NB.w * NB.h || 1;
    const shapes = [...node.querySelectorAll('circle,ellipse,rect,polygon,path')].filter(own).map(box).filter(b => b.w > 6 && b.h > 6 && b.w * b.h < .25 * NA && (b.e.tagName !== 'path' || /z\s*$/i.test(b.e.getAttribute('d') || '')));
    const texts = [...node.querySelectorAll('text,.texl')].filter(own).filter(t => norm(t.textContent));
    /* 一個節點＝一個小框（圓、方框）裡面有字；沒有框的字就用字本身 */
    const hostOf = t => { const b = box(t), cx = b.x + b.w / 2, cy = b.y + b.h / 2; let best = null;
      shapes.forEach(s => { if (cx > s.x && cx < s.x + s.w && cy > s.y && cy < s.y + s.h && s.w >= b.w * .8 && (!best || s.w * s.h < best.w * best.h)) best = s; }); return best || b; };
    const nodes = () => { const seen = new Set(), L = []; texts.forEach(t => { const h = hostOf(t); if (h.e === t || seen.has(h.e)) return; seen.add(h.e); L.push({ ...h, label: t.textContent.trim(), t }); }); return L; };
    const find = q => { const s = norm(q); if (!s) return null;
      const byK = node.querySelector('[data-k="' + CSS.escape(String(q)) + '"]'); if (byK && own(byK)) { const b = box(byK); return { ...b, label: String(q) }; }
      let c = texts.filter(t => norm(t.textContent) === s); if (!c.length) c = texts.filter(t => norm(t.textContent).includes(s)).sort((a, b) => a.textContent.length - b.textContent.length);
      if (!c.length) return null; const h = hostOf(c[0]); return { ...h, label: c[0].textContent.trim(), t: c[0] }; };
    /* 連線：有描邊的線（不是框、不是字），兩端點 */
    const edges = () => [...node.querySelectorAll('path,line,polyline')].filter(own).filter(e => { const f = (e.getAttribute('fill') || '').toLowerCase(), st = e.getAttribute('stroke') || getComputedStyle(e).stroke; return (e.tagName !== 'path' || f === 'none' || f === '' || !/z\s*$/i.test(e.getAttribute('d') || '')) && st && st !== 'none'; })
      .map(e => { try { const L = e.getTotalLength(); if (L < 8) return null; const m = e.getScreenCTM(); const P = []; const n = Math.max(2, Math.min(40, Math.ceil(L / 12))); for (let i = 0; i <= n; i++) { const p = e.getPointAtLength(L * i / n); const s = m ? { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f } : p; P.push(pt(s.x, s.y)); } return P; } catch (_) { return null; } }).filter(Boolean);
    const sc = (() => { const m = node.getScreenCTM && node.getScreenCTM(); return m ? Math.hypot(m.a, m.b) || 1 : 1; })();
    return { find, nodes, edges, NB, u: 1.4 / sc };
  }
  const side = (b, s, gap) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = b.w / 2 + gap, ry = b.h / 2 + gap; s = String(s || 'left').toLowerCase();
    if (/^l|左/.test(s)) return { x: cx - rx, y: cy }; if (/^r|右/.test(s)) return { x: cx + rx, y: cy }; if (/^(b|d)|下/.test(s)) return { x: cx, y: cy + ry }; if (/^(t|a|u)|上/.test(s)) return { x: cx, y: cy - ry }; return { x: cx, y: cy }; };

  /* ---------- 等距外框：把節點和連線畫成粗一點的形狀 → 沿外圍走一圈（Moore 邊界追蹤）→ 平滑 ---------- */
  function outline(nodes, edges, d) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    nodes.forEach(b => { grow(b.x, b.y); grow(b.x + b.w, b.y + b.h); }); edges.forEach(P => P.forEach(p => grow(p.x, p.y)));
    if (x1 <= x0) return null; const pad = d + 6; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const k = Math.min(4, 900 / Math.max(x1 - x0, y1 - y0)), W = Math.ceil((x1 - x0) * k) + 2, H = Math.ceil((y1 - y0) * k) + 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
    const X = x => (x - x0) * k + 1, Y = y => (y - y0) * k + 1;
    nodes.forEach(b => { g.beginPath(); g.ellipse(X(b.x + b.w / 2), Y(b.y + b.h / 2), (b.w / 2 + d) * k, (b.h / 2 + d) * k, 0, 0, 7); g.fill(); });
    g.lineWidth = Math.max(2, d * 1.6 * k); edges.forEach(P => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))); g.stroke(); });
    const D = g.getImageData(0, 0, W, H).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && D[(y * W + x) * 4 + 3] > 100;
    let sx = -1, sy = -1; outer: for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { sx = x; sy = y; break outer; }
    if (sx < 0) return null;
    /* Moore 鄰居追蹤 */ const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; const P = [[sx, sy]]; let cx = sx, cy = sy, bd = 6;
    for (let it = 0; it < W * H; it++) { let found = false; for (let j = 0; j < 8; j++) { const di = (bd + 1 + j) % 8, nx = cx + dirs[di][0], ny = cy + dirs[di][1]; if (on(nx, ny)) { cx = nx; cy = ny; bd = (di + 4) % 8; found = true; break; } } if (!found || (cx === sx && cy === sy)) break; P.push([cx, cy]); }
    /* 像素邊界是鋸齒：先做環狀移動平均（約 9 格）、再每隔約 7 單位取一點，最後 Chaikin 圓角 → 像手拿筆畫的平順曲線 */
    const n = P.length, w = Math.max(2, Math.round(d * .45 * k)); let sm = P.map((_, i) => { let sx = 0, sy = 0; for (let j = -w; j <= w; j++) { const q = P[(i + j + n) % n]; sx += q[0]; sy += q[1]; } return { x: (sx / (2 * w + 1) - 1) / k + x0, y: (sy / (2 * w + 1) - 1) / k + y0 }; });
    let pts = [sm[0]]; sm.forEach(p => { const l = pts[pts.length - 1]; if (Math.hypot(p.x - l.x, p.y - l.y) >= Math.max(1.5, d * .5)) pts.push(p); });
    for (let r = 0; r < 2; r++) { const q = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; q.push({ x: .75 * a.x + .25 * b.x, y: .75 * a.y + .25 * b.y }, { x: .25 * a.x + .75 * b.x, y: .25 * a.y + .75 * b.y }); } pts = q; }
    return pts;
  }
  const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;   /* 螢幕座標（y 向下）：正＝順時針 */
  const nearest = (P, q) => { let bi = 0, bd = 1e18; P.forEach((p, i) => { const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
  const dStr = (P, close) => 'M' + P.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' L') + (close ? ' Z' : '');
  const smoothThrough = P => { if (P.length < 3) return dStr(P); let d = 'M' + P[0].x.toFixed(1) + ',' + P[0].y.toFixed(1); for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)];
      d += ` C${(b.x + (c.x - a.x) / 6).toFixed(1)},${(b.y + (c.y - a.y) / 6).toFixed(1)} ${(c.x - (e.x - b.x) / 6).toFixed(1)},${(c.y - (e.y - b.y) / 6).toFixed(1)} ${c.x.toFixed(1)},${c.y.toFixed(1)}`; } return d; };

  /* ---------- 時間：跟分鏡同一個時鐘（暫停、重播、做成影片都對得上） ---------- */
  const later = (delay, dur, fn) => { SB.tweens.push({ t0: SB.time + delay, dur, fn }); fn(0); };
  const outE = t => 1 - Math.pow(1 - t, 3);

  function arrowHead(g, x, y, ang, c, s) { el('path', { d: `M${-s},${-s * .6} L0,0 L${-s},${s * .6} Z`, fill: c, transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(ang * 180 / Math.PI).toFixed(1)})` }, g); }
  function strokeIn(p, dur, delay, after) { let L = 0; try { L = p.getTotalLength(); } catch (e) { } if (!L) { if (after) after(1, 0); return; } p.setAttribute('stroke-dasharray', L + ' ' + L); const op = p.getAttribute('opacity') || '1';
    /* 圓頭線在還沒開始畫時會露出一個小點：開始前整條藏起來 */
    later(delay, dur, t => { const e = t; p.setAttribute('opacity', t > 0 ? op : 0); p.setAttribute('stroke-dashoffset', (L * (1 - e)).toFixed(1)); if (after) after(e, L); if (t >= 1) { p.removeAttribute('stroke-dasharray'); p.removeAttribute('stroke-dashoffset'); } }); }
  function fadeIn(e, delay, dur) { e.setAttribute('opacity', 0); later(delay, dur || .35, t => e.setAttribute('opacity', outE(t).toFixed(3))); }
  function pop(e, cx, cy, delay) { e.setAttribute('opacity', 0); later(delay, .35, t => { const s = .4 + .6 * outE(t) + .25 * Math.sin(Math.PI * t); e.setAttribute('opacity', Math.min(1, t * 2).toFixed(2)); e.setAttribute('transform', `translate(${cx},${cy}) scale(${s.toFixed(3)}) translate(${-cx},${-cy})`); if (t >= 1) e.removeAttribute('transform'); }); }

  /* ---------- 畫一個標註。anim＝這格新加的（要演出來）；否則直接畫成最後的樣子 ---------- */
  function draw(m, F, g, P, anim, t0) {
    const u = F.u;   /* 線寬、點、字都以「畫面上的像素」為準：面板放大縮小時看起來一樣粗 */
    const type = String(m.type || m.kind || 'dot').toLowerCase(), c = col(m.color, type), sw = (+m.width || 3.2) * u;
    const need = q => { const r = F.find(q); if (!r) issue('找不到「' + q + '」（' + type + '）', m.on); return r; };
    let used = 0;
    if (type === 'dot' || type === 'num' || type === 'ring') {
      arr(m.at).forEach((q, i) => { const b = need(q); if (!b) return; const dl = anim ? t0 + i * .25 : 0;
        if (type === 'ring') { const e = el('ellipse', { cx: b.x + b.w / 2, cy: b.y + b.h / 2, rx: b.w / 2 + 8 * u, ry: b.h / 2 + 8 * u, fill: 'none', stroke: c, 'stroke-width': sw }, g); if (anim) strokeIn(e, .5, dl); }
        else { const s = side(b, m.side || (type === 'num' ? 'tr' : 'left'), type === 'num' ? -2 * u : 9 * u); let x = s.x, y = s.y; if (type === 'num' && !m.side) { x = b.x + b.w + 2; y = b.y + 2; }
          const r = (type === 'num' ? 13 : (+m.r || 7)) * u; const gg = el('g', {}, g); el('circle', { cx: x, cy: y, r, fill: c, stroke: '#fff', 'stroke-width': 2 * u }, gg);
          if (type === 'num') { const t = el('text', { x, y: y + 5 * u, 'text-anchor': 'middle', 'font-size': 15 * u, 'font-weight': 700, fill: '#fff' }, gg); t.textContent = String(arr(m.text)[i] != null ? arr(m.text)[i] : i + 1); }
          if (anim) pop(gg, x, y, dl); }
        used = Math.max(used, dl + .5); });
    } else if (type === 'arrow') {
      const a = need(arr(m.at)[0]), b = need(m.to); if (!a || !b) return 0; const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, ang = Math.atan2(cb.y - ca.y, cb.x - ca.x);
      const ea = { x: ca.x + Math.cos(ang) * (a.w / 2 + 10 * u), y: ca.y + Math.sin(ang) * (a.h / 2 + 10 * u) }, eb = { x: cb.x - Math.cos(ang) * (b.w / 2 + 12 * u), y: cb.y - Math.sin(ang) * (b.h / 2 + 12 * u) };
      const bend = m.curve === false ? 0 : 26 * u, mx = (ea.x + eb.x) / 2 - Math.sin(ang) * bend, my = (ea.y + eb.y) / 2 + Math.cos(ang) * bend;
      const p = el('path', { d: `M${ea.x.toFixed(1)},${ea.y.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${eb.x.toFixed(1)},${eb.y.toFixed(1)}`, fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round' }, g);
      const hg = el('g', {}, g); arrowHead(hg, eb.x, eb.y, Math.atan2(eb.y - my, eb.x - mx), c, 12 * u);
      if (m.text) { const t = el('text', { x: mx - Math.sin(ang) * 14 * u, y: my + Math.cos(ang) * 14 * u + 6 * u, 'text-anchor': 'middle', 'font-size': 17 * u, 'font-weight': 700, fill: c, 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 5 * u }, g); t.textContent = String(m.text); if (anim) fadeIn(t, t0 + .6); }
      if (anim) { strokeIn(p, .7, t0); fadeIn(hg, t0 + .6, .2); } used = t0 + 1;
    } else if (type === 'path') {
      const B = arr(m.at).map(need).filter(Boolean); if (B.length < 2) return 0; const P = B.map(b => side(b, m.side || 'center', m.side ? 9 * u : 0));
      const p = el('path', { d: smoothThrough(P), fill: 'none', stroke: c, 'stroke-width': sw + .6 * u, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .9 }, g);
      const hg = el('g', {}, g); const a = P[P.length - 2], b = P[P.length - 1]; arrowHead(hg, b.x, b.y, Math.atan2(b.y - a.y, b.x - a.x), c, 12 * u);
      if (anim) { const dur = +m.dur || Math.min(5, .6 + .5 * P.length); const pen = el('circle', { r: 7 * u, fill: c, stroke: '#fff', 'stroke-width': 2 * u, opacity: 0 }, g);
        strokeIn(p, dur, t0, (e, L) => { if (!L) return; const q = p.getPointAtLength(L * e); pen.setAttribute('cx', q.x); pen.setAttribute('cy', q.y); pen.setAttribute('opacity', e >= 1 ? 0 : 1); }); fadeIn(hg, t0 + dur, .2); used = t0 + dur + .3; }
    } else if (type === 'trace' || type === 'outline' || type === 'contour') {
      let N = F.nodes(); const ar = arr(m.around); if (ar.length) { const keep = ar.map(need).filter(Boolean).map(b => b.e); N = N.filter(n => keep.includes(n.e)); }
      if (!N.length) { issue('描邊找不到可以繞的東西', m.on); return 0; }
      const near = p => N.some(n => Math.hypot(p.x - (n.x + n.w / 2), p.y - (n.y + n.h / 2)) < Math.max(n.w, n.h) / 2 + 14 * u);
      const E = F.edges().filter(P => ar.length ? near(P[0]) && near(P[P.length - 1]) : near(P[0]) || near(P[P.length - 1]));
      /* 外框離節點多遠：預設約 10px；兩個節點靠太近時要縮小，不然外框黏在一起、筆走不進兩個孩子中間（12/21 測：D、E 黏住 → 中序算成 D E B） */
      let clr = 1e9; for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i], b = N[j]; clr = Math.min(clr, Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) - Math.max(a.w, a.h) / 2 - Math.max(b.w, b.h) / 2); }
      const gap = +m.gap || Math.max(3 * u, Math.min(12 * u, clr * .4)); let C = outline(N, E, gap); if (!C || C.length < 8) { issue('描邊算不出外框', m.on); return 0; }
      const cw = /^c?w$|順/.test(String(m.dir || '').toLowerCase()) && !/ccw/.test(String(m.dir).toLowerCase()); if ((area(C) > 0) === !cw) C = C.reverse();   /* 預設逆時針：從根的左邊往下走 */
      const fb = m.from != null ? need(m.from) : N.slice().sort((a, b) => a.y - b.y)[0]; const st = side(fb || N[0], m.side || 'left', gap); const i0 = nearest(C, st); C = C.slice(i0).concat(C.slice(0, i0)); C.push(C[0]);
      const p = el('path', { d: dStr(C), fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .85 }, g);
      /* 每段長度 → 筆經過每個小點的時間 */ const cum = [0]; for (let i = 1; i < C.length; i++) cum.push(cum[i - 1] + Math.hypot(C[i].x - C[i - 1].x, C[i].y - C[i - 1].y)); const TL = cum[cum.length - 1] || 1;
      const ticks = m.ticks ? N.map(n => { const s = side(n, m.ticks, 9 * u); let j = nearest(C.slice(0, -1), s); /* 跟起點同一個位置（根的左邊）算在最前面，不是最後 */ return { n, s, at: cum[j] / TL }; }).sort((a, b) => a.at - b.at) : [];
      const dur = +m.dur || Math.min(5.4, Math.max(3, TL / 200)); const seqEl = m.seq ? seqChip(P, m, c) : null; const done = new Set();
      ticks.forEach(tk => { const gg = el('g', {}, g); el('circle', { cx: tk.s.x, cy: tk.s.y, r: 6.5 * u, fill: '#fff', stroke: col(m.tickColor || '紅'), 'stroke-width': 2.4 * u }, gg); tk.dot = el('circle', { cx: tk.s.x, cy: tk.s.y, r: 4 * u, fill: col(m.tickColor || '紅'), opacity: anim ? 0 : 1 }, gg); if (anim) fadeIn(gg, t0 + .1); });
      const visit = (tk, flash) => { if (done.has(tk)) return; done.add(tk); tk.dot.setAttribute('opacity', 1); if (seqEl) seqEl.add(tk.n.label); if (flash) { const ring = el('ellipse', { cx: tk.n.x + tk.n.w / 2, cy: tk.n.y + tk.n.h / 2, rx: tk.n.w / 2 + 4 * u, ry: tk.n.h / 2 + 4 * u, fill: 'none', stroke: c, 'stroke-width': 3 * u }, g); later(0, .7, t => { ring.setAttribute('opacity', (1 - t).toFixed(2)); ring.setAttribute('rx', tk.n.w / 2 + (4 + 10 * t) * u); ring.setAttribute('ry', tk.n.h / 2 + (4 + 10 * t) * u); if (t >= 1) ring.remove(); }); } };
      if (anim) { const pen = el('circle', { r: 8 * u, fill: c, stroke: '#fff', 'stroke-width': 2.4 * u, opacity: 0 }, g); const T0 = t0 + (ticks.length ? .6 : 0);
        strokeIn(p, dur, T0, (e, L) => { if (!L) return; const q = p.getPointAtLength(L * e); pen.setAttribute('cx', q.x.toFixed(1)); pen.setAttribute('cy', q.y.toFixed(1)); pen.setAttribute('opacity', e > 0 && e < 1 ? 1 : 0); ticks.forEach(tk => { if (e >= tk.at - .004) visit(tk, true); }); });
        used = T0 + dur + .3; }
      else ticks.forEach(tk => visit(tk, false));
    } else issue('不認得的標註 ' + type, m.on);
    return used;
  }
  /* 走訪順序：面板左上角一條小字（樹、流程的左上角通常是空的）（HTML，不跟著圖縮放；面板收掉就一起收掉） */
  function seqChip(P, m, c) {
    const id = 'mkseq' + m._n; let d = P.el.querySelector('[data-mkseq="' + id + '"]'); if (d) d.remove();
    d = document.createElement('div'); d.dataset.mkseq = id; d.className = 'mkSeq';
    d.style.cssText = 'position:absolute;left:12px;top:12px;z-index:3;max-width:calc(100% - 24px);padding:4px 12px;border-radius:10px;background:rgba(255,255,255,.94);border:1.5px solid ' + c + ';color:#111;font:700 17px/1.5 -apple-system,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none';
    const head = String(m.seq === true ? '順序' : m.seq) + '：'; d.textContent = head; P.el.appendChild(d); const L = [];
    return { add: t => { L.push(t); d.textContent = head + L.join(' → '); } };
  }

  /* ---------- 每換一格：把該有的標註放上去（新的演出來、舊的直接畫好） ---------- */
  let PLAN = [];
  function apply(F, fi) {
    const want = PLAN[fi] || {};
    for (const [id, P] of SB.panels) {
      if (P.dead || !P.node || !P.node.querySelector) continue;
      const L = want[id] || []; const sig = L.map(m => m._n).join(',');
      let g = P.node.querySelector(':scope > g[data-mk]'); const had = g ? (g.getAttribute('data-mk') || '') : '';
      if (had === sig && g) continue;
      /* 演過的記在面板上（不是記在圖上）：同一塊面板換了內容（例如改了一個數值）時，舊標註直接畫好，不再重演一次 */
      const old = P._mk || (P._mk = new Set());
      if (g) g.remove(); P.el.querySelectorAll('[data-mkseq]').forEach(d => { if (!L.some(m => 'mkseq' + m._n === d.dataset.mkseq)) d.remove(); });
      if (!L.length || !(P.node instanceof SVGSVGElement)) { if (L.length) issue('這塊面板不是圖，沒辦法加標註', id); continue; }
      P.node.style.overflow = 'visible';
      g = el('g', { 'data-mk': sig, 'pointer-events': 'none' }, P.node); const F2 = finder(P.node); let t = .15;
      /* 同一格裡：點、圈、標號、箭頭先快快出現，描邊、路徑這種要筆慢慢走的放最後 */
      const slow = m => /^(trace|outline|contour|path)$/.test(String(m.type || m.kind || '').toLowerCase());
      L.filter(m => !slow(m)).concat(L.filter(slow)).forEach(m => { const anim = !old.has(m._n); old.add(m._n); try { const u = draw(m, F2, g, P, anim, anim ? t : 0); if (anim) t = Math.max(t, u + .15); } catch (e) { console.warn('mark', e); issue('標註出錯：' + (e.message || e), id); } });
    }
  }
  /* 換格後先等面板滑到定位、新零件畫出來（約 0.8 秒）才量位置：量太早會量到滑動中的舊位置 */
  SB.onFrame = (F, fi) => { const my = ++SB._mkGen; SB.tweens.push({ t0: SB.time + .85, dur: .01, fn: p => { if (p >= 1 && SB._mkGen === my && SB.frames[SB.fi] === F) apply(F, fi); } }); };
  SB._mkGen = 0;
  /* 自己計時（重播、做成影片、沒有語音）時，一格的長度是照旁白字數算的；有描邊、路徑的那格要留夠時間讓筆走完 */
  const NEED = { trace: 7.6, outline: 7.6, contour: 7.6, path: 4.6, arrow: 2.6 };
  const load0 = SB.load; SB.load = async function (spec) { PLAN = plan(spec && Array.isArray(spec.frames) ? spec.frames : []); const r = await load0.apply(this, arguments);
    try { if (!SB.cueOn && SB.frames && SB.frames.length) { let ch = false; const fr = spec.frames || [];
        SB.frames.forEach((F, i) => { const need = arr(fr[i] && (fr[i].mark || fr[i].marks)).reduce((t, m) => Math.max(t, m && typeof m === 'object' ? (+m.dur ? +m.dur + 2.2 : NEED[String(m.type || m.kind || 'dot').toLowerCase()] || 2.4) : 0), 0); if (need > F.dur) { F.dur = need; ch = true; } });
        if (ch) { let t = 0; SB.frames.forEach(F => { F._start = t; t += F.dur; F._end = t; }); SB.total = t; } } } catch (e) { console.warn('marks dur', e); }
    return r; };
  SB.marksPlan = () => PLAN;
})();
