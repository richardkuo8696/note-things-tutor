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
