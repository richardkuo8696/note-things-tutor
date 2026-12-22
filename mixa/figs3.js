/* MIX A 會動的過程圖（12/22 整夜打磨）：光看靜止的圖很難懂、一定要看它「怎麼發生」的題目。
   載入順序：figs2.js 之後、move.js 之前。 */
(function () {
  const G = window.__GEN, G2 = window.__G2, G3 = window.__G3; if (!G || !G2 || !G3 || !window.SB) return;
  const R = SB.R, { el, txt, INK, SUB, AW } = G, { T, fin, noteAt, soft, W } = G2, { al } = G3, GRN = '#2e9d55', ORG = '#e0662b', PUR = '#8b4fc9', BLUE = '#2f6fd6';

  /* ---------- DNA 複製叉：解旋酶把雙股拉開；前導股跟著叉口一路接，延遲股反方向、一段一段接（岡崎片段） ---------- */
  R.dna_replication = async p => { const sv = el('svg', {}), sm = AW() < 760, n = 18, dx = sm ? 25 : 37, x0 = 44, c = 158, K = 24, f0 = 3, f1 = 14, F = k => f0 + (f1 - f0) * k / K, X = i => x0 + i * dx, sg = u => 1 / (1 + Math.exp(-2.2 * u)), H = (i, f) => 34 + 68 * sg(f - i), ks = Array.from({ length: K + 1 }, (_, k) => k), dur = '11s', kt = ks.map(k => (k / K * .72).toFixed(4)).concat('1').join(';');
    const an = (e, at, f) => { const v = ks.map(f); el('animate', { attributeName: at, values: v.concat(v[K]).join(';'), keyTimes: kt, dur, begin: '.6s', repeatCount: 'indefinite' }, e); }, clamp = v => Math.max(0, Math.min(1, v)), N = (n - 1) * 2;
    const col = ['#3f7fe0', '#e8893a', '#36a566', '#c95fb0'], seq = 'ATGCCATGACGTTACGGA', cp = { A: 'T', T: 'A', G: 'C', C: 'G' }, cl = s => col['ATGC'.indexOf(s)];
    const line = (f, s, cc, k, w) => { const e = el('path', { d: f(0), fill: 'none', stroke: cc, 'stroke-width': w || 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-k': k }, sv); an(e, 'd', f); return e; };
    const tmpl = s => k => 'M' + Array.from({ length: N + 1 }, (_, j) => `${X(j / 2).toFixed(1)},${(c + s * H(j / 2, F(k))).toFixed(1)}`).join(' L');
    /* 新股：從 a 接到 b（可反向），貼著樣板內側 64 的位置 */
    const strand = (s, a, b) => k => { const [u, v] = [a(k), b(k)]; return 'M' + Array.from({ length: 17 }, (_, j) => { const i = u + (v - u) * j / 16; return `${X(i).toFixed(1)},${(c + s * (H(i, F(k)) - 64)).toFixed(1)}`; }).join(' L'); };
    const gB = el('g', { 'data-k': 'dr:b' }, sv), stick = (i, s, nw, vis) => { const b = seq[i], cc = cl((s < 0) !== !!nw ? b : cp[b]), y = k => c + s * (H(i, F(k)) - (nw ? 64 : 0)), d = nw ? s : -s, e = el('line', { x1: X(i), x2: X(i), y1: y(0), y2: y(0) + d * 31, stroke: cc, 'stroke-width': Math.min(12, dx * .4), opacity: vis ? vis(0) : 1 }, gB); an(e, 'y1', k => y(k).toFixed(1)); an(e, 'y2', k => (y(k) + d * 31).toFixed(1)); if (vis) an(e, 'opacity', vis); };
    const tip = k => F(k) - 1.4, FR = [[0, 3], [4, 7], [8, 11]], pr = (q, k) => clamp((F(k) - q[1] - 1.4) / 2.6);
    for (let i = 0; i < n; i++) { stick(i, -1); stick(i, 1); if (i <= f1 - 1.4) stick(i, -1, 1, k => clamp((tip(k) - i) * 3 + 1)); const q = FR.find(q => i >= q[0] && i <= q[1]); if (q) stick(i, 1, 1, k => pr(q, k) <= 0 ? 0 : clamp((i - (q[1] - pr(q, k) * 3.3)) * 3 + 1)); }
    line(tmpl(-1), 0, '#4b5568', 'dr:t'); line(tmpl(1), 0, '#4b5568', 'dr:u'); line(strand(-1, () => -.3, tip), 0, GRN, 'dr:l', 7);
    FR.forEach((q, j) => { const e = line(strand(1, () => q[1] + .3, k => q[1] + .3 - pr(q, k) * 3.6), 0, ORG, 'dr:o' + j, 7); e.setAttribute('opacity', 0); an(e, 'opacity', k => pr(q, k) > 0 ? 1 : 0); });
    const pol = el('circle', { cx: X(tip(0)), cy: c - H(tip(0), F(0)) + 64, r: 13, fill: soft(GRN, .45), stroke: GRN, 'stroke-width': 3, 'data-k': 'dr:p' }, sv); an(pol, 'cx', k => X(tip(k)).toFixed(1)); an(pol, 'cy', k => (c - H(tip(k), F(k)) + 64).toFixed(1));
    const hx = k => X(F(k) + .7), he = el('ellipse', { cx: hx(0), cy: c, rx: 19, ry: 27, fill: PUR, 'fill-opacity': .88, stroke: '#fff', 'stroke-width': 2.5, 'data-k': 'dr:h' }, sv); an(he, 'cx', k => hx(k).toFixed(1));
    [['3′', x0 - 26, c - 96], ['5′', x0 - 26, c + 108], ['5′', X(n - 1) + 24, c - 28], ['3′', X(n - 1) + 24, c + 42]].forEach(([s, x, y], i) => txt(sv, s, x, y, { size: 19, weight: 800, fill: SUB, k: 'dr:e' + i })); txt(sv, '5′', x0 - 34, c - 32, { size: 19, weight: 800, fill: GRN, k: 'dr:e5' });
    let y = c + 150; [[PUR, '解旋酶：把兩股拉開'], [GRN, '前導股：跟著叉口，一路接下去'], [ORG, '延遲股：方向相反，只能一段一段接（岡崎片段）']].forEach(([q, s], i) => { el('rect', { x: 14, y: y - 15, width: 18, height: 18, rx: 5, fill: q, 'data-k': 'dr:c' + i }, sv); T(sv, s, 42, y, { size: 21, weight: 700, anchor: 'start', fill: INK, k: 'dr:n' + i }); y += 34; });
    const wd = X(n - 1) + 44; if (p.note) y = noteAt(sv, p.note, 14, y + 4, wd - 20, 'dr:x') + 6; void BLUE; void W; return fin(sv, wd + 10, y - 8, 0, 34); };
  al('dna_replication', ['replication_fork', 'replication', 'semiconservative_replication', 'okazaki', 'okazaki_fragments', 'dna_copy']);
})();
