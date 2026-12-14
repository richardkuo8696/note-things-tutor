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
