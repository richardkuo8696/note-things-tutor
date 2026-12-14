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
