/* 拿筆來回塗、轉圈就擦掉底下的筆跡（12/27 Richard）。說明在 app/scratch.md
   這個動作有專利訴訟（gest.md）。Richard 12/27 22:18 決定上架版也可以帶；律師若有意見：build.py 把 SCRATCH 換成空字串（或刪掉頁面裡 NT_RUB 到 NT_RUB_END 那段註解之間），功能就完全沒有了
   （引擎只留一個空的掛鉤 __ntScratch，設定的開關也是有這支才會出現）。
   nt_rub_<App>＝1 開、0 關；沒改過＝照那個 App 本來有沒有。 */
(() => {
  if (window.__ntRub) return;
  const DEF = { goodnotes: 1, onenote: 1, apple: 2 };   /* 2＝塗完筆要停一下才擦（Apple 的做法）；Note Things、Samsung、Notability 官方說明沒有，預設關 */
  const app = () => { try { return localStorage.getItem('nt_gest') || 'own'; } catch (e) { return 'own'; } };
  const on = k => { let v = null; try { v = localStorage.getItem('nt_rub_' + k); } catch (e) {} return v === null ? !!DEF[k] : v === '1'; };
  const toggle = k => { const v = !on(k); try { v === !!DEF[k] ? localStorage.removeItem('nt_rub_' + k) : localStorage.setItem('nt_rub_' + k, v ? '1' : '0'); } catch (e) {} return v; };
  window.__ntRub = { on, toggle, name: '塗一塗擦掉', row: k => [DEF[k] === 2 ? '筆來回塗，停一下' : '筆快速來回塗、轉圈', '擦掉底下的字'] };
  if (window.LINE_PAGE !== 'notes') return;

  /* ---------- 這一筆花多久、最後停了多久（用筆真正的時間，不受畫面卡住影響） ---------- */
  let T = null;
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') T = { id: e.pointerId, t0: e.timeStamp, x: e.clientX, y: e.clientY, tm: e.timeStamp, len: 0, up: 0 }; }, true);
  const step = e => { if (!T || e.pointerId !== T.id) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const p of L.length ? L : [e]) { const d = Math.hypot(p.clientX - T.x, p.clientY - T.y); if (d > 3) { T.len += d; T.x = p.clientX; T.y = p.clientY; T.tm = p.timeStamp; } } };
  addEventListener('pointermove', step, true); addEventListener('pointerup', e => { if (T && e.pointerId === T.id) T.up = e.timeStamp; }, true);

  /* ---------- 幾何 ---------- */
  const even = (P, n) => { let L = 0; const D = [0]; for (let i = 1; i < P.length; i++) D.push(L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)); if (!L) return { p: [P[0]], L: 0 }; const o = []; let j = 1; for (let i = 0; i <= n; i++) { const d = L * i / n; while (j < P.length - 1 && D[j] < d) j++; const f = (d - D[j - 1]) / (D[j] - D[j - 1] || 1), a = P[j - 1], b = P[j]; o.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); } return { p: o, L }; };
  const hull = P => { const S = [...P].sort((a, b) => a.x - b.x || a.y - b.y), c = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(S), ...half(S.reverse())]; };
  const area = h => Math.abs(h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
  /* 離外框多遠：正的在裡面 */
  const depth = (h, p) => { let m = 1e9; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l) m = Math.min(m, ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / l); } return m; };
  /* 來回幾次：試十二個方向，取來回最多的；每一趟要走過整體寬度的一半以上才算 */
  function sweeps(p) {
    let best = { n: 0, ext: 0, at: [] };
    for (let k = 0; k < 12; k++) {
      const c = Math.cos(k * Math.PI / 12), s = Math.sin(k * Math.PI / 12), v = p.map(q => q.x * c + q.y * s), lo = Math.min(...v), hi = Math.max(...v), H = (hi - lo) * .5; if (!H) continue;
      let d = 0, e = 0, a = 0, b = 0, at = []; for (let i = 1; i < v.length; i++) {
        if (!d) { if (v[i] > v[b]) b = i; if (v[i] < v[a]) a = i; if (v[b] - v[a] > H) { d = b > a ? 1 : -1; e = i; } continue; }
        if ((v[i] - v[e]) * d > 0) e = i; else if ((v[e] - v[i]) * d > H) { at.push(e); d = -d; e = i; } }
      if (at.length > best.n) best = { n: at.length, ext: hi - lo, at };
    }
    return best;
  }
  const cross = (a, b, c, d) => { const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  /* 底下那一筆自己就是塗黑、陰影線：再塗一層是加深，不是要擦 */
  function shade(P) { if (P.length < 12) return false; const { p, L } = even(P, 160), w = sweeps(p); if (w.n < 5) return false; const A = area(hull(p)); if (L / Math.sqrt(A || 1) > 11) return true; let s = 0; for (let i = 1; i < w.at.length; i++) { const a = p[w.at[i - 1]], b = p[w.at[i]]; let l = 0; for (let j = w.at[i - 1]; j < w.at[i]; j++) l += Math.hypot(p[j + 1].x - p[j].x, p[j + 1].y - p[j].y); if (Math.hypot(b.x - a.x, b.y - a.y) > l * .94) s++; } return s >= (w.at.length - 1) * .7; }

  /* 這一筆是不是在擦：回傳要擦掉的筆跡，不是就回傳空的 */
  function find(P, S, t) {
    if (P.length < 12) return []; const { p, L } = even(P, 240), w = sweeps(p); if (w.n < 4 || w.n / t < 5) return [];   /* 至少五趟、一秒五趟以上：慢慢畫的線圈、陰影線不算 */
    let h = hull(p); if (h.length < 3) return []; const A = area(h), xs = p.map(q => q.x), ys = p.map(q => q.y), bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (depth(h, { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length }) < 0) h = h.reverse();
    const mid = { x: (bx[0] + bx[2]) / 2, y: (bx[1] + bx[3]) / 2 }, thin = A / Math.max(bx[2] - bx[0], bx[3] - bx[1], 1), pad = Math.max(1.5, thin * .12), inn = p.filter(q => depth(h, q) > thin * .22).length / p.length;
    if (inn < .12 && w.n < 8) return [];   /* 中間是空的：在圈重點，不是在塗 */
    const hit = [], tiny = []; let X = 0, deep = 0, all = 0;
    for (const s of S) {
      const q = s.points; if (s.kind !== 'pen' || !q || !q.length) continue; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const u of q) { a = Math.min(a, u.x); b = Math.min(b, u.y); c = Math.max(c, u.x); d = Math.max(d, u.y); } if (c < bx[0] - pad || a > bx[2] + pad || d < bx[1] - pad || b > bx[3] + pad) continue;
      const e = even(q, 60), D = e.p.map(u => depth(h, u)), inside = D.filter(v => v > -pad).length / D.length; if (inside < .65) continue;   /* 大部分都在塗的範圍裡才擦；只碰到一角的長線、座標軸不動 */
      let n = 0; for (let i = 1; i < e.p.length; i++) for (let j = 1; j < p.length; j++) if (cross(e.p[i - 1], e.p[i], p[j - 1], p[j])) n++;
      if (!n) { const m = Math.max(3, thin * .22) ** 2; if (inside > .8 && e.p.filter(u => p.some(v => (u.x - v.x) ** 2 + (u.y - v.y) ** 2 < m)).length > e.p.length * .7) tiny.push(s); continue; }   /* 和塗的方向平行，沒有交叉：靠別筆確定是在擦之後，貼著的一起擦 */
      const k = shade(q); hit.push(s); if (k) continue; X += n; all += e.L; deep += e.L * D.filter(v => v > thin * .16).length / D.length;
    }
    if (X < 3 || deep < all * .35) return [];   /* 底下的線都貼著外圍：在幫畫好的框塗黑 */
    return [...hit, ...tiny];
  }

  /* 引擎放開筆時問一聲：true＝這一筆是在擦，不要留下來 */
  window.__ntScratch = (E, d) => { try {
    const k = app(); if (!on(k) || !T || !d || d.tool.tool !== 'pen' || d.from) return false; const hold = DEF[k] === 2; if (d.snapped && !hold) return false; if (hold && (T.up || performance.now()) - T.tm < 260) return false;
    const t = (T.tm - T.t0) / 1000; if (t < .2 || t > 6 || T.len < 90 || T.len / t < 350) return false;
    const g = E.doc.page(d.pageId); if (!g) return false; const R = find(d.points, window.__nqInk.V ? window.__nqInk.V(g) : g.strokes, t); if (!R.length) return false;
    E.doc.commit({ kind: 'strokes', removed: R, added: [] }); return true;
  } catch (e) { return false; } };
  window.__ntRub.find = find;
})();
