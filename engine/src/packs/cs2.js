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
