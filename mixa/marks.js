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
      /* 雷射筆：只活在這一格；老師寫 keep:true 的才帶到下一格 */ for (const [id, L] of cur) { const K = L.filter(m => m.keep); if (K.length) cur.set(id, K); else cur.delete(id); }
    });
    return out;
  }

  /* ---------- 在面板裡找東西：圖上的字（或 data-k 零件名）→ 外框（面板座標） ---------- */
  function finder(node) {
    const inv = (() => { const m = node.getScreenCTM && node.getScreenCTM(); return m ? m.inverse() : null; })();
    const pt = (x, y) => { if (!inv) return { x, y }; const p = node.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(inv); return { x: q.x, y: q.y }; };
    const box = e => { const r = e.getBoundingClientRect(); const a = pt(r.left, r.top), b = pt(r.right, r.bottom); return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), e }; };
    const own = e => !e.closest('defs,marker,[data-mk],[data-mkold]');
    const vb = node.viewBox && node.viewBox.baseVal && node.viewBox.baseVal.width ? node.viewBox.baseVal : null; const NB = vb ? { x: vb.x, y: vb.y, w: vb.width, h: vb.height } : (() => { const b = box(node); return { x: b.x, y: b.y, w: b.w, h: b.h }; })();   /* viewBox 不一定從 0,0 開始（樹是 -10,-34） */ const NA = NB.w * NB.h || 1;
    const shapes = [...node.querySelectorAll('circle,ellipse,rect,polygon,path')].filter(own).map(box).filter(b => b.w > 6 && b.h > 6 && b.w * b.h < .25 * NA && (b.e.tagName !== 'path' || /z\s*$/i.test(b.e.getAttribute('d') || '')));
    const texts = [...node.querySelectorAll('text,.texl')].filter(own).filter(t => norm(t.textContent));
    /* 一個節點＝一個小框（圓、方框）裡面有字；沒有框的字就用字本身 */
    /* 一個節點＝一個小框（圓、方框）裡面只有這個字；框裡還有別的字的是「容器」（卡片、表格列、方程式那一排），不是這個字的本體 */
    const ctr = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }); const TB = () => TBc || (TBc = texts.map(t => ({ t, c: ctr(box(t)) }))); let TBc = null;
    const inside = (s, p) => p.x > s.x && p.x < s.x + s.w && p.y > s.y && p.y < s.y + s.h;
    const holdsOther = (s, t) => TB().some(o => o.t !== t && !t.contains(o.t) && !o.t.contains(t) && inside(s, o.c));
    const nIn = s => TB().filter(o => !TB().some(q => q.t !== o.t && q.t.contains(o.t)) && inside(s, o.c)).length;
    const hostOf = t => { const b = box(t), c = ctr(b); let best = null;
      shapes.forEach(s => { if (inside(s, c) && s.w >= b.w * .8 && !holdsOther(s, t) && (!best || s.w * s.h < best.w * best.h)) best = s; }); return best || b; };
    const nodes = () => { const seen = new Set(), L = []; texts.forEach(t => { const h = hostOf(t); if (h.e === t || seen.has(h.e)) return; seen.add(h.e); L.push({ ...h, label: t.textContent.trim(), t }); }); return L; };
    /* 圖形本體：取真正的幾何點（斜的木塊照斜的、曲線上的點就是那個小圓），不是字的外框，也不是水平外框 */
    const geo = e => { try { if (typeof e.getTotalLength !== 'function') throw 0; const L = e.getTotalLength(); if (!(L > 0)) throw 0; const m = e.getScreenCTM(), n = Math.max(8, Math.min(120, Math.ceil(L / 5))), P = [];
        for (let i = 0; i <= n; i++) { const q = e.getPointAtLength(L * i / n); const sx = m ? q.x * m.a + q.y * m.c + m.e : q.x, sy = m ? q.x * m.b + q.y * m.d + m.f : q.y; P.push(pt(sx, sy)); } return P; }
      catch (_) { const b = box(e); return [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }]; } };
    const GEO = 'path,line,polyline,polygon,rect,circle,ellipse';
    const mk = (pts, e, label, t) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, pts, e, label, t }; };
    const big = e => { const b = box(e); return b.w * b.h > .3 * NA || b.w > .8 * NB.w && b.h > .5 * NB.h; };
    const bodyOf = (t, label) => {
      const h = hostOf(t); if (h.e !== t) return mk(geo(h.e), h.e, label, t);   /* ① 字在圓或框裡：就是那個框 */
      const grp = t.closest && t.closest('g[data-k]');   /* ② 同一個零件（電阻 ck:R1、函數圖的點 pt:A、受力圖的箭頭 fa:N）：那一組裡不是字的部分 */
      if (grp && grp !== node && own(grp) && !big(grp)) { const G = [...grp.querySelectorAll(GEO)].filter(e => own(e) && !e.closest('text')); if (G.length) { const GP = G.map(geo); const str = P => { if (P.length < 3) return true; const a = P[0], b = P[P.length - 1], L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1) return false; return P.every(q => Math.abs((b.x - a.x) * (a.y - q.y) - (a.x - q.x) * (b.y - a.y)) / L < 1.5); };
          /* 零件裡的引線（直的導線段）不算本體：電阻＝鋸齒、電池＝圓；整組都是直線（例如力的箭頭）才用直線 */ const keep = GP.filter(P => !str(P)); const P = [].concat(...(keep.length ? keep : GP)); return mk(P, G[GP.indexOf((keep.length ? keep : GP)[0])], label, t); } }
      /* ③ 字旁邊最近、不太大的圖形（標籤寫在東西旁邊） */ const tb = box(t), cx = tb.x + tb.w / 2, cy = tb.y + tb.h / 2, R = Math.max(30, 3 * tb.h); let best = null, bd = 1e9;
      /* 只收「跟字差不多大」的東西：很長的細線（座標軸、格線、底座、整排方程式）不是這個字指的東西 */ const lim = Math.max(6 * tb.h, 2.5 * Math.max(tb.w, tb.h), 40);
      [...node.querySelectorAll(GEO)].filter(e => own(e) && !e.closest('text') && !big(e)).forEach(e => { const b = box(e); if (b.w < 2 && b.h < 2 || Math.max(b.w, b.h) > lim) return; const dx = Math.max(b.x - cx, 0, cx - b.x - b.w), dy = Math.max(b.y - cy, 0, cy - b.y - b.h); const d = Math.hypot(dx, dy) + .02 * Math.hypot(b.w, b.h); if (d < R && d < bd) { bd = d; best = e; } });
      if (best) return mk(geo(best), best, label, t);
      return { ...tb, pts: null, label, t };   /* ④ 找不到：就用字 */ };
    const find = q => { const s = norm(q); if (!s) return null;
      const byK = node.querySelector('[data-k="' + CSS.escape(String(q)) + '"]'); if (byK && own(byK)) { const G = [byK, ...byK.querySelectorAll(GEO)].filter(e => e.matches(GEO)); return G.length ? mk([].concat(...G.map(geo)), G[0], String(q)) : { ...box(byK), label: String(q) }; }
      let c = texts.filter(t => norm(t.textContent) === s); if (!c.length) c = texts.filter(t => norm(t.textContent).includes(s)).sort((a, b) => a.textContent.length - b.textContent.length);
      if (!c.length) return null; return bodyOf(c[0], c[0].textContent.trim()); };
    /* 障礙物（字、實心的東西）與軌道（線：導線、樹枝、曲線、箭頭）：給路線規則用 */
    const scene = () => { const obs = [], trk = []; texts.forEach(t => { const b = box(t); obs.push({ rect: b, e: t }); });
      [...node.querySelectorAll(GEO)].filter(e => own(e) && !e.closest('text') && !big(e)).forEach(e => { const tg = e.tagName, d = e.getAttribute('d') || '', f = (e.getAttribute('fill') || getComputedStyle(e).fill || '').toLowerCase();
        const closed = /^(rect|circle|ellipse|polygon)$/.test(tg) || tg === 'path' && /z\s*$/i.test(d); const filled = f && f !== 'none' && !/rgba\(.*,\s*0\)$/.test(f);
        /* 容器（卡片、底色框）：裡面裝著字的框不是牆，框裡的字才是；框線也不是可以沿著走的路 */ if (closed && nIn(box(e)) >= 2) return;
        if (closed && (filled || tg !== 'path')) obs.push({ poly: geo(e), e }); else trk.push({ line: geo(e), e }); });
      return { obs, trk }; };
    /* 連線：有描邊的線（不是框、不是字），兩端點 */
    const edges = () => [...node.querySelectorAll('path,line,polyline')].filter(own).filter(e => { const f = (e.getAttribute('fill') || '').toLowerCase(), st = e.getAttribute('stroke') || getComputedStyle(e).stroke; return (e.tagName !== 'path' || f === 'none' || f === '' || !/z\s*$/i.test(e.getAttribute('d') || '')) && st && st !== 'none'; })
      .map(e => { try { const L = e.getTotalLength(); if (L < 8) return null; const m = e.getScreenCTM(); const P = []; const n = Math.max(2, Math.min(40, Math.ceil(L / 12))); for (let i = 0; i <= n; i++) { const p = e.getPointAtLength(L * i / n); const s = m ? { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f } : p; P.push(pt(s.x, s.y)); } return P; } catch (_) { return null; } }).filter(Boolean);
    const sc = (() => { const m = node.getScreenCTM && node.getScreenCTM(); return m ? Math.hypot(m.a, m.b) || 1 : 1; })();
    return { find, nodes, edges, scene, NB, u: 1.4 / sc, box, node };
  }
  const DIR = s => { s = String(s || 'left').toLowerCase(); if (/^(tr|ru|右上)/.test(s)) return [.71, -.71]; if (/^(tl|lu|左上)/.test(s)) return [-.71, -.71]; if (/^(br|rd|右下)/.test(s)) return [.71, .71]; if (/^(bl|ld|左下)/.test(s)) return [-.71, .71];
    if (/^l|左/.test(s)) return [-1, 0]; if (/^r|右/.test(s)) return [1, 0]; if (/^(b|d)|下/.test(s)) return [0, 1]; if (/^(t|a|u)|上/.test(s)) return [0, -1]; return null; };
  /* 某一側的點：從本體中心往那個方向，碰到真正邊緣（斜的木塊就是斜邊）再往外 gap */
  const side = (b, s, gap) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, d = DIR(s); if (!d) return { x: cx, y: cy };
    if (b.pts && b.pts.length > 3) { const ext = Math.max(b.w, b.h), tol = Math.max(2.5, ext * .12); let tm = -1e9; b.pts.forEach(p => { const dx = p.x - cx, dy = p.y - cy, t = dx * d[0] + dy * d[1], pp = Math.abs(dx * d[1] - dy * d[0]); if (pp < tol && t > tm) tm = t; });
      if (tm > -1e8) { tm = Math.max(tm, 0); return { x: cx + d[0] * (tm + gap), y: cy + d[1] * (tm + gap) }; } }
    return { x: cx + d[0] * (b.w / 2 + gap), y: cy + d[1] * (b.h / 2 + gap) }; };

  /* ---------- 路線規則：格子上找最便宜的路
     mode 'along'（path：電流、走訪路線）＝沿著圖上本來就有的線走（導線、樹枝、箭頭），沒有線的地方才走空白；
     mode 'free'（arrow）＝走空白、繞開字和實心的東西。兩種都不穿過別的東西（遇到就沿外圍繞），只有起點、終點那兩個東西可以進去。 ---------- */
  function router(F, mode, ends) {
    const { obs, trk } = F.scene(), NB = F.NB, u = F.u, cell = Math.max(2.5, Math.min(NB.w, NB.h) / 110), pad = 30 * u;
    const X0 = NB.x - pad, Y0 = NB.y - pad, W = Math.ceil((NB.w + 2 * pad) / cell), H = Math.ceil((NB.h + 2 * pad) / cell);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.lineCap = g.lineJoin = 'round';
    const X = x => (x - X0) / cell, Y = y => (y - Y0) / cell; const own = new Set(ends.map(b => b && b.e).filter(Boolean)), ownT = new Set(ends.map(b => b && b.t).filter(Boolean));
    const poly = (P, close) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))); if (close) g.closePath(); };
    /* 紅＝障礙（字＋實心東西，多留一圈），綠＝軌道 */ g.fillStyle = g.strokeStyle = 'rgb(255,0,0)'; g.lineWidth = Math.max(1.5, 5 * u / cell);
    obs.forEach(o => { if (own.has(o.e) || ownT.has(o.e)) return; if (o.rect) { const m = 4 * u; g.fillRect(X(o.rect.x - m), Y(o.rect.y - m), (o.rect.w + 2 * m) / cell, (o.rect.h + 2 * m) / cell); } else { poly(o.poly, true); g.fill(); g.stroke(); } });
    const D1 = g.getImageData(0, 0, W, H).data; g.clearRect(0, 0, W, H); g.strokeStyle = 'rgb(0,255,0)'; g.lineWidth = Math.max(2, 2.2);
    /* 只有「連到起點、終點」的線才是路（導線、樹枝一路接過去的那些）；旁邊的邊框、格線、裝飾線不算，不然路線會沿著它們繞遠路 */
    const TK = mode === 'along' ? linked(trk, ends, 6 * u, obs) : trk;
    TK.forEach(t => { poly(t.line, false); g.stroke(); }); const D2 = g.getImageData(0, 0, W, H).data;
    const cost = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const ob = D1[i * 4 + 3] > 60, tr = D2[i * 4 + 3] > 60; cost[i] = mode === 'along' ? (tr ? 1 : ob ? 80 : 7) : (ob ? 80 : tr ? 4 : 1); }
    /* 起點、終點那兩個東西本身可以走 */ ends.forEach(b => { if (!b) return; const m = 6 * u; for (let y = Math.max(0, Math.floor(Y(b.y - m))); y <= Math.min(H - 1, Math.ceil(Y(b.y + b.h + m))); y++) for (let x = Math.max(0, Math.floor(X(b.x - m))); x <= Math.min(W - 1, Math.ceil(X(b.x + b.w + m))); x++) cost[y * W + x] = Math.min(cost[y * W + x], mode === 'along' ? 2 : 1); });
    const used = new Uint8Array(W * H);   /* 走過的格子：下一段不走回頭路（電流繞一圈回電池，要走下面那條導線，不是原路折返） */
    const route = (a, b) => { const s = Math.round(Y(a.y)) * W + Math.round(X(a.x)), t = Math.round(Y(b.y)) * W + Math.round(X(b.x)); if (s < 0 || t < 0 || s >= W * H || t >= W * H) return null;
      const dist = new Float64Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), hp = []; const push = (d, i) => { hp.push([d, i]); let k = hp.length - 1; while (k) { const pk = (k - 1) >> 1; if (hp[pk][0] <= hp[k][0]) break; [hp[pk], hp[k]] = [hp[k], hp[pk]]; k = pk; } };
      const pop = () => { const top = hp[0], last = hp.pop(); if (hp.length) { hp[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < hp.length && hp[l][0] < hp[m][0]) m = l; if (r < hp.length && hp[r][0] < hp[m][0]) m = r; if (m === k) break; [hp[m], hp[k]] = [hp[k], hp[m]]; k = m; } } return top; };
      const tx = t % W, ty = (t / W) | 0; dist[s] = 0; push(0, s); const NB8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
      while (hp.length) { const [d, i] = pop(); if (i === t) break; if (d > dist[i]) continue; const x = i % W, y = (i / W) | 0;
        for (const [dx, dy, w] of NB8) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx, nd = d + w * ((cost[i] + cost[j]) / 2 + (used[j] ? 12 : 0)); if (nd < dist[j]) { dist[j] = nd; prev[j] = i; push(nd + 0 * Math.hypot(nx - tx, ny - ty), j); } } }
      if (prev[t] < 0 && s !== t) return null; const P = []; for (let i = t; i >= 0; i = prev[i]) { const x = i % W, y = (i / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = (y + dy) * W + x + dx; if (q >= 0 && q < W * H) used[q] = 1; } P.push({ x: (i % W) * cell + X0, y: ((i / W) | 0) * cell + Y0 }); if (i === s) break; } return P.reverse(); };
    const hits = P => P.some(p => { const x = Math.round(X(p.x)), y = Math.round(Y(p.y)); return x >= 0 && y >= 0 && x < W && y < H && cost[y * W + x] >= 80; });
    /* 沿線走時把格子路線吸到真正的線上（不然沿著斜線會變成鋸齒） */
    const SEG = []; TK.forEach(t => { for (let i = 1; i < t.line.length; i++) SEG.push([t.line[i - 1], t.line[i]]); });
    const snap = P => P.map(p => { let bd = cell * 2.6, bq = null; SEG.forEach(([a, b]) => { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)), q = { x: a.x + dx * t, y: a.y + dy * t }, d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; bq = q; } }); return bq || p; });
    const hitN = P => P.reduce((n, p) => { const x = Math.round(X(p.x)), y = Math.round(Y(p.y)); return n + (x >= 0 && y >= 0 && x < W && y < H && cost[y * W + x] >= 80 ? 1 : 0); }, 0);
    return { route, hits, hitN, cell, snap };
  }
  function linked(trk, ends, d, obs) { const nearB = (p, b) => p.x > b.x - d && p.x < b.x + b.w + d && p.y > b.y - d && p.y < b.y + b.h + d;
    const bb = t => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; t.line.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
    const B = trk.map(bb), on = trk.map(t => ends.some(b => b && t.line.some(p => nearB(p, b)))); const Q = on.map((v, i) => v ? i : -1).filter(i => i >= 0);
    const touch = (i, j) => { const a = B[i], c = B[j]; if (a.x - d > c.x + c.w || c.x - d > a.x + a.w || a.y - d > c.y + c.h || c.y - d > a.y + a.h) return false; const A = trk[i].line, C = trk[j].line;
      const e2 = P => [P[0], P[P.length - 1]]; return e2(A).some(p => C.some(q => Math.hypot(p.x - q.x, p.y - q.y) < d)) || e2(C).some(p => A.some(q => Math.hypot(p.x - q.x, p.y - q.y) < d)); };
    /* 經過中間的節點（圓、方塊）也算接在一起：兩條線都碰到同一個節點 */ const ND = (obs || []).filter(o => o.poly).map(o => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; o.poly.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; });
    const hitN = trk.map(t => { const e = [t.line[0], t.line[t.line.length - 1]]; return ND.map((b, k) => e.some(p => nearB(p, b)) ? k : -1).filter(k => k >= 0); });
    const touch0 = touch; const touchN = (i, j) => touch0(i, j) || hitN[i].some(k => hitN[j].includes(k));
    while (Q.length) { const i = Q.pop(); for (let j = 0; j < trk.length; j++) if (!on[j] && touchN(i, j)) { on[j] = true; Q.push(j); } }
    return trk.filter((_, i) => on[i]); }
  /* 格子路線 → 少幾個轉折（Douglas–Peucker）→ 轉角做小圓角 */
  function simplify(P, eps) { if (P.length < 3) return P; const f = P[0], z = P[P.length - 1]; if (Math.hypot(f.x - z.x, f.y - z.y) < eps * 2) { /* 頭尾同一點（繞一圈回到電池）：從最遠的點切成兩段各自簡化 */ let mi = 0, md = -1; P.forEach((q, i) => { const d = Math.hypot(q.x - f.x, q.y - f.y); if (d > md) { md = d; mi = i; } }); if (mi > 0 && mi < P.length - 1) return simplify(P.slice(0, mi + 1), eps).concat(simplify(P.slice(mi), eps).slice(1)); } const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let mi = -1, md = eps; for (let i = a + 1; i < b; i++) { const A = P[a], B = P[b], p = P[i], L = Math.hypot(B.x - A.x, B.y - A.y) || 1, d = Math.abs((B.x - A.x) * (A.y - p.y) - (A.x - p.x) * (B.y - A.y)) / L; if (d > md) { md = d; mi = i; } } if (mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
    return P.filter((_, i) => keep[i]); }
  function rounded(P, r) { if (P.length < 3) return dStr(P); let d = 'M' + P[0].x.toFixed(1) + ',' + P[0].y.toFixed(1);
    for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y), rr = Math.min(r, l1 / 2, l2 / 2);
      const p1 = { x: b.x + (a.x - b.x) * rr / (l1 || 1), y: b.y + (a.y - b.y) * rr / (l1 || 1) }, p2 = { x: b.x + (c.x - b.x) * rr / (l2 || 1), y: b.y + (c.y - b.y) * rr / (l2 || 1) }; d += ` L${p1.x.toFixed(1)},${p1.y.toFixed(1)} Q${b.x.toFixed(1)},${b.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`; }
    const z = P[P.length - 1]; return d + ` L${z.x.toFixed(1)},${z.y.toFixed(1)}`; }
  /* 放字：幾個候選位置裡，挑跟圖上的字、實心東西、已經放好的標註重疊最少的 */
  function placer(F) { const occ = []; try { F.scene().obs.forEach(o => { if (o.rect) occ.push(o.rect); else { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; o.poly.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); occ.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); } });
      /* 線（導線、力的箭頭、曲線）也不要被字蓋住：線上每隔一段當一個小方塊 */ const q = 2 * F.u; F.scene().trk.forEach(t => t.line.forEach(p => occ.push({ x: p.x - q, y: p.y - q, w: 2 * q, h: 2 * q }))); } catch (e) { }
    const ov = r => occ.reduce((s, o) => s + Math.max(0, Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x)) * Math.max(0, Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y)), 0);
    const mk = []; const inR = (q, o) => q.x > o.x && q.x < o.x + o.w && q.y > o.y && q.y < o.y + o.h;
    return { add: r => { occ.push(r); mk.push(r); }, hitMk: P => P.reduce((n, q) => n + (mk.some(o => inR(q, o)) ? 1 : 0), 0), best: (cands, w, h) => { let bi = 0, bs = 1e18; cands.forEach((c, i) => { const r = { x: c.x - w / 2, y: c.y - h / 2, w, h }, out = Math.max(0, F.NB.x - r.x) + Math.max(0, F.NB.y - r.y) + Math.max(0, r.x + w - F.NB.x - F.NB.w) + Math.max(0, r.y + h - F.NB.y - F.NB.h), sc = ov(r) + out * h * 2 + i * .5; if (sc < bs) { bs = sc; bi = i; } }); const c = cands[bi]; const R = { x: c.x - w / 2, y: c.y - h / 2, w, h }; occ.push(R); mk.push(R); return c; } }; }
  const textW = (t, fs) => [...String(t)].reduce((s, ch) => s + (/[\u2e80-\uffff]/.test(ch) ? fs : fs * .6), 0);

  /* ---------- 等距外框：把節點和連線畫成粗一點的形狀 → 沿外圍走一圈（Moore 邊界追蹤）→ 平滑 ---------- */
  function outline(nodes, edges, d) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    nodes.forEach(b => { grow(b.x, b.y); grow(b.x + b.w, b.y + b.h); }); edges.forEach(P => P.forEach(p => grow(p.x, p.y)));
    if (x1 <= x0) return null; const pad = d + 6; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const k = Math.min(4, 900 / Math.max(x1 - x0, y1 - y0)), W = Math.ceil((x1 - x0) * k) + 2, H = Math.ceil((y1 - y0) * k) + 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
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
  /* 雷射筆（12/21 Richard：少用、像平板的雷射筆，有光暈、劃過去就淡掉，不要一直留著醜化頁面）
     glow＝柔和光暈；vanish＝停一下再淡掉；comet＝筆走過去後面的尾巴跟著淡掉 */
  const HOLD = 2.5, FADE = .8;
  let GLN = 0; function glow(N, g, u) { let f = g.querySelector('filter[data-glow]'); if (!f) { const d = el('defs', {}, g); /* 直線的外框寬度是 0：濾鏡範圍要用整張圖的座標，不然直的線會整條不見 */ const vb = N.viewBox && N.viewBox.baseVal && N.viewBox.baseVal.width ? N.viewBox.baseVal : { x: 0, y: 0, width: 2000, height: 2000 }, pd = Math.max(vb.width, vb.height) * .5;
      f = el('filter', { id: 'mkGlow' + (++GLN), 'data-glow': 1, filterUnits: 'userSpaceOnUse', x: vb.x - pd, y: vb.y - pd, width: vb.width + 2 * pd, height: vb.height + 2 * pd }, d);
      el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: (2.6 * u).toFixed(2), result: 'b' }, f); const mg = el('feMerge', {}, f); el('feMergeNode', { in: 'b' }, mg); el('feMergeNode', { in: 'b' }, mg); el('feMergeNode', { in: 'SourceGraphic' }, mg); } return 'url(#' + f.id + ')'; }
  function vanish(e, at, dur) { later(at, dur || FADE, t => { e.setAttribute('opacity', (1 - t).toFixed(3)); if (t >= 1) e.style.display = 'none'; }); }
  /* 筆走過去，後面拖一段尾巴，尾巴之後就淡掉；走到底後尾巴收進筆頭 */
  function comet(p, dur, delay, tailF, after) { let L = 0; try { L = p.getTotalLength(); } catch (e) { } if (!L) { if (after) after(1, 0); return 0; } const tail = Math.max(L * tailF, 40), op = +(p.getAttribute('opacity') || 1), drain = dur * tail / L;
    p.setAttribute('stroke-dasharray', tail + ' ' + (L + tail * 2)); p.setAttribute('opacity', 0);
    later(delay, dur + drain, t => { const s = (L + tail) * t, head = Math.min(s, L); p.setAttribute('stroke-dashoffset', (tail - s).toFixed(1)); p.setAttribute('opacity', t > 0 && t < 1 ? op : 0); if (after) after(head / L, L); }); return dur + drain; }
  function fadeIn(e, delay, dur) { e.setAttribute('opacity', 0); later(delay, dur || .35, t => e.setAttribute('opacity', outE(t).toFixed(3))); }
  function pop(e, cx, cy, delay) { e.setAttribute('opacity', 0); later(delay, .35, t => { const s = .4 + .6 * outE(t) + .25 * Math.sin(Math.PI * t); e.setAttribute('opacity', Math.min(1, t * 2).toFixed(2)); e.setAttribute('transform', `translate(${cx},${cy}) scale(${s.toFixed(3)}) translate(${-cx},${-cy})`); if (t >= 1) e.removeAttribute('transform'); }); }

  /* ---------- 畫一個標註。anim＝這格新加的（要演出來）；否則直接畫成最後的樣子 ---------- */
  function draw(m, F, g0, P, anim, t0) {
    const laser = !m.keep; const g = el('g', {}, g0);   /* 每個標註自己一組：雷射筆淡掉時整組一起淡 */
    const u = F.u;   /* 線寬、點、字都以「畫面上的像素」為準：面板放大縮小時看起來一樣粗 */
    const type = String(m.type || m.kind || 'dot').toLowerCase(), c = col(m.color, type), sw = (+m.width || 3.2) * u;
    const need = q => { const r = F.find(q); if (!r) issue('找不到「' + q + '」（' + type + '）', m.on); return r; };
    let used = 0;
    const PL = F.pl || (F.pl = placer(F));
    /* 雷射筆：演過、已經淡掉的（例如面板重畫）不再出現；描邊的紅點和順序留到這格講完 */
    if (laser && !anim && !/^(trace|outline|contour)$/.test(type)) { g.remove(); return 0; }
    const GL = glow(P.node, g0, u);
    if (type === 'dot' || type === 'num' || type === 'ring') {
      arr(m.at).forEach((q, i) => { const b = need(q); if (!b) return; const dl = anim ? t0 + i * .25 : 0, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        if (type === 'ring') { /* 圈貼著形狀：圓的東西用圓，其他用圓角框；碰到旁邊的字就再貼近一點（不用一個大橢圓把旁邊都圈進去） */
          const round = b.e && /^(circle|ellipse)$/.test(b.e.tagName), TX = F.scene().obs.filter(o => o.rect && o.e !== b.t && o.e !== b.e).map(o => o.rect);
          const shape = gp => { const w = Math.max(b.w + 2 * gp, 22 * u), h = Math.max(b.h + 2 * gp, 22 * u), x = cx - w / 2, y = cy - h / 2;
            if (round) { const rx = w / 2, ry = h / 2, P = []; for (let k = 0; k <= 48; k++) { const a = k / 48 * 2 * Math.PI; P.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }); } return { d: `M${(cx + rx).toFixed(1)},${cy.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 1 1 ${(cx - rx).toFixed(1)},${cy.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 1 1 ${(cx + rx).toFixed(1)},${cy.toFixed(1)}`, P, x, y, w, h }; }
            /* 斜的東西（力的箭頭、斜放的木塊）：照它自己的方向轉過去畫，不用水平的大框 */
            if (b.pts && b.pts.length > 2) { let mx = 0, my = 0; b.pts.forEach(p => { mx += p.x; my += p.y; }); mx /= b.pts.length; my /= b.pts.length; let sxx = 0, syy = 0, sxy = 0; b.pts.forEach(p => { const dx = p.x - mx, dy = p.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; });
              const th = .5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(th), sa = Math.sin(th); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; b.pts.forEach(p => { const dx = p.x - mx, dy = p.y - my, A = dx * ca + dy * sa, B2 = -dx * sa + dy * ca; a0 = Math.min(a0, A); a1 = Math.max(a1, A); b0 = Math.min(b0, B2); b1 = Math.max(b1, B2); });
              if (Math.abs(sa) > .17 && Math.abs(ca) > .17) { const W2 = Math.max(a1 - a0 + 2 * gp, 22 * u), H2 = Math.max(b1 - b0 + 2 * gp, 22 * u), oc = { x: mx + ((a0 + a1) / 2) * ca - ((b0 + b1) / 2) * sa, y: my + ((a0 + a1) / 2) * sa + ((b0 + b1) / 2) * ca }, r2 = Math.min(H2 / 2, W2 / 2, 14 * u);
                const L2 = [[-W2 / 2 + r2, -H2 / 2], [W2 / 2 - r2, -H2 / 2], [W2 / 2, -H2 / 2 + r2], [W2 / 2, H2 / 2 - r2], [W2 / 2 - r2, H2 / 2], [-W2 / 2 + r2, H2 / 2], [-W2 / 2, H2 / 2 - r2], [-W2 / 2, -H2 / 2 + r2]], T2 = ([x2, y2]) => ({ x: oc.x + x2 * ca - y2 * sa, y: oc.y + x2 * sa + y2 * ca });
                const Q = L2.map(T2), CR = [[W2 / 2, -H2 / 2], [W2 / 2, H2 / 2], [-W2 / 2, H2 / 2], [-W2 / 2, -H2 / 2]].map(T2), f = q => q.x.toFixed(1) + ',' + q.y.toFixed(1); const P = []; Q.forEach((p, k) => { const q = Q[(k + 1) % 8]; for (let t = 0; t < 1; t += .125) P.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }); });
                let xs = P.map(p => p.x), ys = P.map(p => p.y); return { d: `M${f(Q[0])} L${f(Q[1])} Q${f(CR[0])} ${f(Q[2])} L${f(Q[3])} Q${f(CR[1])} ${f(Q[4])} L${f(Q[5])} Q${f(CR[2])} ${f(Q[6])} L${f(Q[7])} Q${f(CR[3])} ${f(Q[0])} Z`, P, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; } }
            const r = Math.min(h / 2, w / 2, 12 * u), P = []; const per = [[x + r, y], [x + w - r, y], [x + w, y + r], [x + w, y + h - r], [x + w - r, y + h], [x + r, y + h], [x, y + h - r], [x, y + r]]; per.forEach((p, k) => { const q = per[(k + 1) % 8]; for (let t = 0; t < 1; t += .125) P.push({ x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t }); });
            return { d: `M${(x + r).toFixed(1)},${y.toFixed(1)} H${(x + w - r).toFixed(1)} Q${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${(y + r).toFixed(1)} V${(y + h - r).toFixed(1)} Q${(x + w).toFixed(1)},${(y + h).toFixed(1)} ${(x + w - r).toFixed(1)},${(y + h).toFixed(1)} H${(x + r).toFixed(1)} Q${x.toFixed(1)},${(y + h).toFixed(1)} ${x.toFixed(1)},${(y + h - r).toFixed(1)} V${(y + r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} Z`, P, x, y, w, h }; };
          const hits = S => S.P.filter(p => TX.some(o => p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h)).length;
          let S = null; for (const gp of [7, 4.5, 2.5]) { const T = shape(gp * u); T.n = hits(T); if (!S || T.n < S.n) S = T; if (!T.n) break; }
          const e = el('path', { d: S.d, 'data-ring': 1, fill: 'none', stroke: c, 'stroke-width': sw, filter: GL, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); PL.add({ x: S.x, y: S.y, w: S.w, h: S.h }); if (anim) { strokeIn(e, .5, dl); if (laser) vanish(e, dl + .5 + HOLD); } }
        else { const r = (type === 'num' ? 13 : (+m.r || 7)) * u; let x, y;
          if (type === 'num' && !m.side) { /* 標號：本體四周找一個不壓到字的位置 */ const k = r + 3 * u; const c8 = ['tr', 'tl', 'br', 'bl', 'r', 'l', 't', 'b'].map(d => side(b, d, k - (/^(t|b)[rl]$/.test(d) ? r * .7 : 0))); const pp = PL.best(c8, 2 * r, 2 * r); x = pp.x; y = pp.y; }
          else { const s2 = side(b, m.side || (type === 'num' ? 'tr' : 'left'), (type === 'num' ? r : 9 * u)); x = s2.x; y = s2.y; PL.add({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }); }
          const gg = el('g', {}, g); el('circle', { cx: x, cy: y, r, fill: c, stroke: '#fff', 'stroke-width': 2 * u }, gg);
          if (type === 'num') { const t = el('text', { x, y: y + 5 * u, 'text-anchor': 'middle', 'font-size': 15 * u, 'font-weight': 700, fill: '#fff' }, gg); t.textContent = String(arr(m.text)[i] != null ? arr(m.text)[i] : i + 1); }
          if (anim) { pop(gg, x, y, dl); if (laser) vanish(gg, dl + .5 + HOLD); } }
        used = Math.max(used, dl + .5); });
    } else if (type === 'arrow') {
      const a = need(arr(m.at)[0]), b = need(m.to); if (!a || !b) return 0; const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 }; let ang = Math.atan2(cb.y - ca.y, cb.x - ca.x);
      const dirTo = (bb, q) => { /* 本體邊緣上、朝向 q 的那一點 */ const d = Math.atan2(q.y - (bb.y + bb.h / 2), q.x - (bb.x + bb.w / 2)); return { x: bb.x + bb.w / 2 + Math.cos(d) * (bb.w / 2), y: bb.y + bb.h / 2 + Math.sin(d) * (bb.h / 2) }; };
      const inside = (bb, q) => q.x > bb.x - 2 && q.x < bb.x + bb.w + 2 && q.y > bb.y - 2 && q.y < bb.y + bb.h + 2;
      const RT = router(F, 'free', [a, b]); let d, PT; const qd = (sa, mx, my, sb) => { const Q = []; for (let k = 0; k <= 20; k++) { const t = k / 20; Q.push({ x: (1 - t) * (1 - t) * sa.x + 2 * (1 - t) * t * mx + t * t * sb.x, y: (1 - t) * (1 - t) * sa.y + 2 * (1 - t) * t * my + t * t * sb.y }); } return Q; };
      const bad = Q => RT.hitN(Q) * 3 + PL.hitMk(Q);
      if (b.pts && b.pts.some(q => inside(a, q)) && !inside(a, { x: b.x + b.w, y: b.y + b.h }) || b.pts && inside(a, cb)) {
        /* 規則一：兩個東西疊在一起（重力箭頭從木塊中心畫出去）＝在說 b 這條東西本身：沿著它、平行偏一點畫，從 a 的邊走到 b 離 a 最遠的那一端 */
        let far = cb, fd = -1; b.pts.forEach(q => { const dd = Math.hypot(q.x - ca.x, q.y - ca.y); if (dd > fd) { fd = dd; far = q; } });
        ang = Math.atan2(far.y - ca.y, far.x - ca.x); const dx = Math.cos(ang), dy = Math.sin(ang), ra = dirTo(a, far); let best = null;
        [1, -1].forEach(sg => [22, 34].forEach(o => { const nx = -dy * o * u * sg, ny = dx * o * u * sg, s0 = { x: ra.x + dx * 6 * u + nx, y: ra.y + dy * 6 * u + ny }, s1 = { x: far.x - dx * 14 * u + nx, y: far.y - dy * 14 * u + ny };
          const Q = qd(s0, (s0.x + s1.x) / 2, (s0.y + s1.y) / 2, s1), sc = bad(Q) + o * .01; if (!best || sc < best.sc) best = { sc, Q, s0, s1 }; }));
        PT = best.Q; d = `M${best.s0.x.toFixed(1)},${best.s0.y.toFixed(1)} L${best.s1.x.toFixed(1)},${best.s1.y.toFixed(1)}`;
      } else {
        /* 規則二：從 a 的邊彎到 b 的邊；彎的方向和幅度挑一個不穿過別的東西、不壓到已畫標號的；都不行才照格子繞外圍 */
        const BEND = m.curve === false ? [0] : [26, -26, 50, -50, 80, -80]; let best = null; const nx = -Math.sin(ang), ny = Math.cos(ang);
        for (const bd of BEND) { /* 兩端從朝向彎曲那一側的邊出發（不會從標號或字底下鑽出來） */ const k0 = { x: (ca.x + cb.x) / 2 + nx * bd * 1.6 * u, y: (ca.y + cb.y) / 2 + ny * bd * 1.6 * u };
          const ra = dirTo(a, k0), rb = dirTo(b, k0), ua = Math.atan2(k0.y - ra.y, k0.x - ra.x), ub = Math.atan2(k0.y - rb.y, k0.x - rb.x);
          const sa = { x: ra.x + Math.cos(ua) * 8 * u, y: ra.y + Math.sin(ua) * 8 * u }, sb = { x: rb.x + Math.cos(ub) * 10 * u, y: rb.y + Math.sin(ub) * 10 * u };
          const mx = (sa.x + sb.x) / 2 + nx * bd * u, my = (sa.y + sb.y) / 2 + ny * bd * u, Q = qd(sa, mx, my, sb), sc = bad(Q); if (!best || sc < best.sc) best = { sc, Q, mx, my, sa, sb }; if (!sc) break; }
        const { sa, sb } = best;
        if (!RT.hitN(best.Q) || m.curve === false) { PT = best.Q; d = `M${sa.x.toFixed(1)},${sa.y.toFixed(1)} Q${best.mx.toFixed(1)},${best.my.toFixed(1)} ${sb.x.toFixed(1)},${sb.y.toFixed(1)}`; }
        else { const R0 = RT.route(ca, cb); const inA = p => p.x > a.x - 6 * u && p.x < a.x + a.w + 6 * u && p.y > a.y - 6 * u && p.y < a.y + a.h + 6 * u, inB = p => p.x > b.x - 8 * u && p.x < b.x + b.w + 8 * u && p.y > b.y - 8 * u && p.y < b.y + b.h + 8 * u;
          let R1 = R0 ? R0.filter(p => !inA(p) && !inB(p)) : []; if (R1.length >= 3) { PT = simplify(R1, RT.cell * 1.3); d = rounded(PT, 14 * u); } else { PT = best.Q; d = `M${sa.x.toFixed(1)},${sa.y.toFixed(1)} Q${best.mx.toFixed(1)},${best.my.toFixed(1)} ${sb.x.toFixed(1)},${sb.y.toFixed(1)}`; } }
      }
      const p = el('path', { d, fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      const zA = PT[PT.length - 2], zB = PT[PT.length - 1]; const hg = el('g', {}, g); arrowHead(hg, zB.x, zB.y, Math.atan2(zB.y - zA.y, zB.x - zA.x), c, 12 * u);
      PT.forEach(q => PL.add({ x: q.x - 3 * u, y: q.y - 3 * u, w: 6 * u, h: 6 * u }));
      if (m.text) { /* 說明字：沿著箭頭找一個不壓到別的字的位置 */ const fs = 17 * u, tw = textW(m.text, fs) + 8 * u, th = fs * 1.3; const cands = [];
        [.5, .4, .6, .3, .7].forEach(f => { const k = Math.max(1, Math.min(PT.length - 1, Math.round(f * (PT.length - 1)))), A = PT[k - 1], B = PT[k], L = Math.hypot(B.x - A.x, B.y - A.y) || 1, nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L, mxp = (A.x + B.x) / 2, myp = (A.y + B.y) / 2;
          [1, -1].forEach(sg => [th * .5 + tw * .5 * Math.abs(nx) + 6 * u, th + tw * .5 * Math.abs(nx) + 14 * u].forEach(o => cands.push({ x: mxp + sg * nx * o, y: myp + sg * ny * (o * .6 + th * .3) }))); });
        const pp = PL.best(cands, tw, th); const t = el('text', { x: pp.x, y: pp.y + fs * .35, 'text-anchor': 'middle', 'font-size': fs, 'font-weight': 700, fill: c, 'paint-order': 'stroke', stroke: bgCol(), 'stroke-width': 5 * u }, g); t.textContent = String(m.text); if (anim) fadeIn(t, t0 + .6); }
      p.setAttribute('filter', GL); if (anim) { strokeIn(p, .7, t0); fadeIn(hg, t0 + .6, .2); if (laser) vanish(g, t0 + 1 + HOLD); } used = t0 + 1;
    } else if (type === 'path') {
      const B = arr(m.at).map(need).filter(Boolean); if (B.length < 2) return 0;
      /* 規則：圖上本來有線（導線、樹枝、箭頭）就沿著線走；沒有線的地方才走空白，而且繞開其他東西，不斜切過圖 */
      let PT = []; const RT = router(F, m.free ? 'free' : 'along', B);
      for (let k = 0; k + 1 < B.length; k++) { const A = side(B[k], m.side || 'center', m.side ? 9 * u : 0), Z = side(B[k + 1], m.side || 'center', m.side ? 9 * u : 0); let R0 = RT.route(A, Z) || [A, Z]; if (!m.free) R0 = RT.snap(R0); PT = PT.concat(k ? R0.slice(1) : R0); }
      PT = simplify(PT, RT.cell * 1.1); let LP = 0, LS = 0; for (let k = 1; k < PT.length; k++) LP += Math.hypot(PT[k].x - PT[k - 1].x, PT[k].y - PT[k - 1].y); for (let k = 1; k < B.length; k++) LS += Math.hypot(B[k].x + B[k].w / 2 - B[k - 1].x - B[k - 1].w / 2, B[k].y + B[k].h / 2 - B[k - 1].y - B[k - 1].h / 2);
      const p = el('path', { 'data-route': (LP / (LS || 1)).toFixed(2), d: rounded(PT, 12 * u), fill: 'none', stroke: c, 'stroke-width': sw + 1.6 * u, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .8, filter: GL }, g);
      const hg = el('g', {}, g); const a = PT[PT.length - 2], z = PT[PT.length - 1]; arrowHead(hg, z.x, z.y, Math.atan2(z.y - a.y, z.x - a.x), c, 13 * u);
      if (anim) { const dur = +m.dur || Math.min(5.5, 1 + .5 * B.length); const pen = el('circle', { r: 7 * u, fill: c, stroke: '#fff', 'stroke-width': 2 * u, opacity: 0 }, g);
        const mv = (e, L) => { if (!L) return; const q = p.getPointAtLength(L * e); pen.setAttribute('cx', q.x); pen.setAttribute('cy', q.y); pen.setAttribute('opacity', e >= 1 ? 0 : 1); };
        if (laser) { /* 筆走過去尾巴跟著淡掉，箭頭在終點亮一下就走 */ const tot = comet(p, dur, t0, .35, mv); fadeIn(hg, t0 + dur, .2); vanish(hg, t0 + tot + .4, .6); used = t0 + dur + .3; }
        else { strokeIn(p, dur, t0, mv); fadeIn(hg, t0 + dur, .2); used = t0 + dur + .3; } }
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
      const p = el('path', { d: dStr(C), fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .85, filter: GL }, g);
      /* 每段長度 → 筆經過每個小點的時間 */ const cum = [0]; for (let i = 1; i < C.length; i++) cum.push(cum[i - 1] + Math.hypot(C[i].x - C[i - 1].x, C[i].y - C[i - 1].y)); const TL = cum[cum.length - 1] || 1;
      const ticks = m.ticks ? N.map(n => { const s = side(n, m.ticks, 9 * u); let j = nearest(C.slice(0, -1), s); /* 跟起點同一個位置（根的左邊）算在最前面，不是最後 */ return { n, s, at: cum[j] / TL }; }).sort((a, b) => a.at - b.at) : [];
      const dur = +m.dur || Math.min(5.4, Math.max(3, TL / 200)); const seqEl = m.seq ? seqChip(P, m, c, ticks.map(tk => tk.n.label)) : null; const done = new Set();
      ticks.forEach(tk => { const gg = el('g', {}, g); el('circle', { cx: tk.s.x, cy: tk.s.y, r: 6.5 * u, fill: bgCol(), stroke: col(m.tickColor || '紅'), 'stroke-width': 2.4 * u }, gg); tk.dot = el('circle', { cx: tk.s.x, cy: tk.s.y, r: 4 * u, fill: col(m.tickColor || '紅'), opacity: anim ? 0 : 1 }, gg); if (anim) fadeIn(gg, t0 + .1); });
      const visit = (tk, flash) => { if (done.has(tk)) return; done.add(tk); tk.dot.setAttribute('opacity', 1); if (seqEl) seqEl.add(tk.n.label); if (flash) { const ring = el('ellipse', { cx: tk.n.x + tk.n.w / 2, cy: tk.n.y + tk.n.h / 2, rx: tk.n.w / 2 + 4 * u, ry: tk.n.h / 2 + 4 * u, fill: 'none', stroke: c, 'stroke-width': 3 * u }, g); later(0, .7, t => { ring.setAttribute('opacity', (1 - t).toFixed(2)); ring.setAttribute('rx', tk.n.w / 2 + (4 + 10 * t) * u); ring.setAttribute('ry', tk.n.h / 2 + (4 + 10 * t) * u); if (t >= 1) ring.remove(); }); } };
      if (anim) { const pen = el('circle', { r: 8 * u, fill: c, stroke: '#fff', 'stroke-width': 2.4 * u, opacity: 0 }, g); const T0 = t0 + (ticks.length ? .6 : 0);
        const mv = (e, L) => { if (!L) return; const q = p.getPointAtLength(L * e); pen.setAttribute('cx', q.x.toFixed(1)); pen.setAttribute('cy', q.y.toFixed(1)); pen.setAttribute('opacity', e > 0 && e < 1 ? 1 : 0); ticks.forEach(tk => { if (e >= tk.at - .004) visit(tk, true); }); };
        if (laser) comet(p, dur, T0, .35, mv); else strokeIn(p, dur, T0, mv);
        used = T0 + dur + .3; }
      else { ticks.forEach(tk => visit(tk, false)); if (laser) p.style.display = 'none'; }
    } else issue('不認得的標註 ' + type, m.on);
    return used;
  }
  /* 走訪順序：面板左上角一條小字（樹、流程的左上角通常是空的）（HTML，不跟著圖縮放；面板收掉就一起收掉） */
  /* 深色主題時，標註的白底、描字邊改成深色 */
  /* 深色：看面板實際的底色（往上找第一個不透明的背景），不是只看 body（深色模式不一定改 body） */
  let CUR = null; const dark = () => { try { for (let e = CUR || document.body; e && e.nodeType === 1; e = e.parentElement) { const c = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []).map(Number); if (c.length >= 3 && (c.length < 4 || c[3] > .5)) return (c[0] + c[1] + c[2]) / 3 < 90; } return false; } catch (e) { return false; } };
  const bgCol = () => dark() ? '#1e1e20' : '#fff';
  /* 走訪順序條：先用完整順序量好大小，放在面板四個角裡最空、不壓到圖的那一個；太長就換行，不截斷 */
  function seqChip(P, m, c, full) {
    const id = 'mkseq' + m._n; let d = P.el.querySelector('[data-mkseq="' + id + '"]'); if (d) d.remove();
    d = document.createElement('div'); d.dataset.mkseq = id; d.className = 'mkSeq'; const dk = dark();
    d.style.cssText = 'position:absolute;z-index:3;max-width:min(62%,420px);box-sizing:border-box;padding:4px 12px;border-radius:10px;background:' + (dk ? 'rgba(36,36,40,.95)' : 'rgba(255,255,255,.95)') + ';border:1.5px solid ' + c + ';color:' + (dk ? '#eee' : '#111') + ';font:700 17px/1.45 -apple-system,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;pointer-events:none';
    const head = String(m.seq === true ? '順序' : m.seq) + '：'; d.textContent = head + (full || []).join(' → '); d.style.visibility = 'hidden'; P.el.appendChild(d);
    try { const pr = P.el.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight; 
      const occ = [...P.node.querySelectorAll('text,circle,rect,ellipse,polygon,path,line')].filter(e => !e.closest('defs,marker')).map(e => e.getBoundingClientRect()).filter(r => r.width * r.height > 0 && r.width * r.height < .5 * pr.width * pr.height);
      /* 四個角 × 幾種寬度（窄一點、多換幾行）：挑壓到圖最少的；都一樣空就挑最寬、最左上 */ const M = 10; let best = null; d.style.minWidth = '0px';
      [1, .75, .55, .42, .32].forEach((f, wi) => { const ww = Math.max(110, Math.min(w, pr.width * .62) * f); d.style.width = ww + 'px'; const hh = d.offsetHeight; if (hh > pr.height * .5) return;
        [[M, M], [pr.width - ww - M, M], [M, pr.height - hh - M], [pr.width - ww - M, pr.height - hh - M]].forEach(([x, y], i) => { const R = { l: pr.left + x, t: pr.top + y, r: pr.left + x + ww, b: pr.top + y + hh }; const ov = occ.reduce((s, o) => s + Math.max(0, Math.min(R.r, o.right) - Math.max(R.l, o.left)) * Math.max(0, Math.min(R.b, o.bottom) - Math.max(R.t, o.top)), 0); const sc = ov * 10 + wi * 40 + i * 5; if (!best || sc < best.sc) best = { sc, x, y, ww }; }); });
      if (best) { d.style.width = best.ww + 'px'; d.style.left = best.x + 'px'; d.style.top = best.y + 'px'; } else { d.style.width = ''; d.style.left = M + 'px'; d.style.top = M + 'px'; } } catch (e) { d.style.left = '12px'; d.style.top = '12px'; }
    d.textContent = head; d.style.visibility = ''; const L = [];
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
      if (had === sig && g) continue; CUR = P.el || P.node;
      /* 演過的記在面板上（不是記在圖上）：同一塊面板換了內容（例如改了一個數值）時，舊標註直接畫好，不再重演一次 */
      const old = P._mk || (P._mk = new Set());
      /* 換格：上一格的標註（紅點、順序條）慢慢淡掉，不是一下消失 */
      if (g) { const og = g; og.removeAttribute('data-mk'); og.setAttribute('data-mkold', '1'); if (!L.length || had.split(',').some(n => !sig.split(',').includes(n))) later(0, .5, t => { og.setAttribute('opacity', (1 - t).toFixed(3)); if (t >= 1) og.remove(); }); else og.remove(); }
      P.el.querySelectorAll('[data-mkseq]').forEach(d => { if (!L.some(m => 'mkseq' + m._n === d.dataset.mkseq)) { d.style.transition = 'opacity .5s'; d.style.opacity = '0'; d.removeAttribute('data-mkseq'); setTimeout(() => d.remove(), 600); } });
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
