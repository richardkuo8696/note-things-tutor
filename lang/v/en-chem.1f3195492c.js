/* 化學計算題的表：分子量、重量百分比、實驗式與分子式、氧化數、氧化還原、平均原子量、產率（12/23）。
   根因：這些圖名以前沒有對應的元件，只會把化學式原樣印出來，重量百分比甚至畫成「0%」的儀表。
   數字全部由這裡算，老師只要給化學式或量到的數字。算不出來（元素不認得、氧化數不只一種可能）就不硬寫，退回顯示原式。
   載入順序：gen2.js（化學式解析、原子量）之後、asked.js 之前。檢查：node mixa/test/asked.js */
(function () {
  const G = window.__GEN, C = G && G.chem; if (!C || !window.SB) return;
  const R = SB.R, { arr, num } = G, has = v => v != null && v !== '', f2 = (v, d = 2) => String(+(+v).toFixed(d)).replace('-', '−'), gcd = (a, b) => (b ? gcd(b, a % b) : a);
  /* 老師只叫了圖名、什麼都沒給：畫一個課本上的標準例子，並寫明是例子，不要留一塊「資料不夠」 */
  const EX = { formula_mass: { formula: 'H2O' }, percent_composition: { formula: 'H2O' }, empirical_formula: { percent: { C: 40, H: 6.7, O: 53.3 }, M: 180 }, oxidation_number: { formula: 'KMnO4' }, redox: { equation: 'Zn + Cu2+ -> Zn2+ + Cu' }, balance_equation: { equation: 'H2 + O2 -> H2O' } };
  const blank = p => Object.entries(p || {}).every(([k, v]) => /^(?:kind|id|title|label|text|name|note|hl|style|at|w|h|x|y|size|color)$/.test(k) && !(typeof v === 'string' && (/->|→|⟶|=>|=/.test(v) || parse(v))) || !has(v));
  const reg = (names, f0) => names.split(' ').forEach((k, i, L) => { const ex = EX[L[0]], f = ex ? p => (blank(p) ? f0({ id: p && p.id, kind: k, ...ex, note: "This is a sample" }) : f0(p)) : f0; if (!R[k]) R[k] = f; if (SB.pname) SB.pname(k, 'formula substance compound molecule name src eq equation reaction mass given percent percentages masses elements items M molar_mass empirical isotopes actual theoretical'.split(' ')); });
  const NAME = { 水: 'H2O', 二氧化碳: 'CO2', 氨: 'NH3', 甲烷: 'CH4', 食鹽: 'NaCl', 氯化鈉: 'NaCl', 葡萄糖: 'C6H12O6', 蔗糖: 'C12H22O11', 硫酸: 'H2SO4', 硝酸: 'HNO3', 鹽酸: 'HCl', 氫氧化鈉: 'NaOH', 氫氧化鈣: 'Ca(OH)2', 碳酸鈣: 'CaCO3', 硫酸銅: 'CuSO4', 過錳酸鉀: 'KMnO4', 乙醇: 'C2H5OH', 醋酸: 'CH3COOH' };
  /* 化學式＋電荷：MnO4-、Cr2O7^2-、Cr2O72-、SO4 2-、Fe3+ */
  const parse = f => { let s = String(f ?? '').trim(); s = NAME[s] || s; s = s.replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).replace(/⁰|¹|²|³|⁴|⁵|⁶|⁷/g, c => '^' + '⁰¹²³⁴⁵⁶⁷'.indexOf(c)).replace(/⁺/g, '+').replace(/[⁻−]/g, '-').replace(/\((?:s|l|g|aq)\)\s*$/i, '').replace(/[{}$]/g, '').trim(); let q = 0, m;
    if ((m = s.match(/^([A-Z][a-z]?)\^?(\d?)([+-])$/))) { q = (m[3] === '-' ? -1 : 1) * (+m[2] || 1); s = m[1]; }
    else if ((m = s.match(/(?:\^|\s|\])\s*\(?(\d*)([+-])(\d*)\)?$/))) { q = (m[2] === '-' ? -1 : 1) * (+(m[1] || m[3]) || 1); s = s.slice(0, m.index); }
    else if ((m = s.match(/\d(\d)([+-])$/))) { q = (m[2] === '-' ? -1 : 1) * +m[1]; s = s.slice(0, m.index + 1); } else if ((m = s.match(/([+-])$/))) { q = m[1] === '-' ? -1 : 1; s = s.slice(0, m.index); }
    s = s.replace(/[\[\]\s]/g, ''); if (!/^(?:[A-Z][a-z]?|[()\d·*.])+$/.test(s)) return null; const a = C.parseF(s), L = Object.keys(a); if (!L.length || L.some(e => !C.AM[e] || !(a[e] > 0))) return null; return { s, q, a, L }; };
  const SUP = n => (!n ? '' : (Math.abs(n) > 1 ? '⁰¹²³⁴⁵⁶⁷⁸⁹'[Math.abs(n)] : '') + (n > 0 ? '⁺' : '⁻')), pretty = m => C.prettyF(m.s) + SUP(m.q);
  const fOf = p => { for (const k of ['formula', 'substance', 'compound', 'molecule', 'name', 'src', 'label', 'text', 'title']) { const v = p[k]; if (typeof v === 'string' && v.trim()) { const m = parse(v); if (m) return m; } } return null; };
  const plain = p => { const s = ['equation', 'eq', 'reaction', 'formula', 'substance', 'compound', 'name', 'src', 'text', 'title', 'label'].map(k => p[k]).find(v => typeof v === 'string' && v.trim()); return R.text({ kind: 'text', id: p.id, text: s ? C.prettyF(s) : '資料不夠，還算不出來' }); };
  /* 表＋上下各一行字 */
  const sheet = async (p, title, head, rows, foot, hl) => { const d = await R.table({ kind: 'table', id: p.id, head, rows, hl, style: 'plain' }), ln = (t, css, k) => { const e = document.createElement('div'); e.textContent = t; e.style.cssText = css; e.dataset.k = k; return e; }; d.style.maxWidth = Math.max(300, G.AW() - 40) + 'px';
    if (title) d.prepend(ln(title, 'font-size:26px;font-weight:800;margin:0 4px 12px', 'chT')); arr(foot).filter(Boolean).forEach((t, i) => d.appendChild(ln(t, `font-size:${i ? 18 : 21}px;font-weight:${i ? 600 : 800};margin:${i ? 6 : 14}px 4px 0;line-height:1.5;color:${i ? '#5d5d66' : '#c8551b'}`, 'chF' + i))); if (p.note) d.appendChild(ln(String(p.note), 'font-size:18px;margin:6px 4px 0;color:#5d5d66', 'chN')); return d; };

  /* ---------- 分子量、重量百分比 ---------- */
  const massOf = async (p, pct) => { const m = fOf(p); if (!m) return plain(p); const M = C.molar(m.s), rows = m.L.map(e => { const w = C.AM[e] * m.a[e]; return pct ? [e, `${m.a[e]} × ${f2(C.AM[e])}`, f2(w), f2(w / M * 100, 1) + '%'] : [e, f2(C.AM[e]), String(m.a[e]), f2(w)]; }), g = typeof p.mass === 'string' && /kg/i.test(p.mass) ? num(p.mass) * 1000 : num(p.mass);
    return sheet(p, pretty(m), pct ? ['元素', '個數 × 原子量', '質量', '占比'] : ['元素', '原子量', '個數', '小計'], rows, [`Adds up to ${f2(M)} g/mol`, pct ? '占比＝這個元素的質量 ÷ 全部' : g > 0 ? `${f2(g, 3)} g ÷ ${f2(M)} ＝ ${f2(g / M, 3)} mol` : '']); };
  reg('formula_mass formula_weight molecular_weight molecular_mass gram_formula_mass', p => massOf(p, false)); reg('percent_composition mass_percent percentage_composition mass_composition elemental_composition weight_percent', p => massOf(p, true));
  if (R.molar_mass) { const o = R.molar_mass; R.molar_mass = p => (p && fOf(p) ? massOf(p, false) : o(p)); }
  /* 莫耳數題只給化學式：分子量自己查，不要叫學生猜 */
  ['moles', 'mole', 'stoichiometry'].forEach(k => { const o = R[k]; if (o) R[k] = p => { p = p || {}; if (has(p.eq) || has(p.reaction) || ['M', 'molar_mass', 'MW', 'Mw'].some(q => has(p[q]))) return o(p); const m = fOf(p); return o(m ? { ...p, M: +C.molar(m.s).toFixed(2) } : p); }; });

  /* ---------- 實驗式、分子式 ---------- */
  const amounts = p => { const o = {}, put = (e, v) => { e = String(e).trim(); const n = num(v); if (C.AM[e] && n > 0) o[e] = n; }, src = p.percent ?? p.percentages ?? p.masses ?? p.composition ?? p.elements ?? p.items; if (Array.isArray(src)) src.forEach(q => q && typeof q === 'object' && put(q.element ?? q.el ?? q.symbol ?? q.label ?? q.name, q.percent ?? q.pct ?? q.mass ?? q.value ?? q.v ?? q.g)); else if (src && typeof src === 'object') Object.entries(src).forEach(([e, v]) => put(e, v));
    if (!Object.keys(o).length) Object.entries(p).forEach(([e, v]) => { if (C.AM[e] && e !== 'M') put(e, v); }); return Object.keys(o).length > 1 ? o : null; };
  const join = L => L.map(([e, n]) => e + (n > 1 ? n : '')).join('');
  const empirical = async p => { const MM = num(p.M ?? p.molar_mass ?? p.MW ?? p.molecular_mass ?? p.molecular_weight), A = amounts(p), up = (ef, rows) => { const E = C.molar(ef), k = MM > 0 ? MM / E : 0, n = Math.round(k); if (!(n > 0 && Math.abs(k - n) < .06 * n)) return ''; const a = C.parseF(ef); return `Molar mass ${f2(MM)} ÷ empirical mass ${f2(E)} ≈ ${n}, formula ${C.prettyF(join(Object.entries(a).map(([e, c]) => [e, c * n])))}`; };
    if (!A) { const e0 = typeof p.empirical === 'string' && parse(p.empirical); if (e0 && MM > 0) { const t = up(e0.s); if (t) return sheet(p, '', ['', '式子', '式量'], [['實驗式', C.prettyF(e0.s), f2(C.molar(e0.s))], ['分子式', t.split('分子式 ')[1], f2(C.molar(e0.s) * Math.round(MM / C.molar(e0.s)))]], [t]); }
      const m = fOf(p); if (!m) return plain(p); const g = m.L.reduce((q, e) => gcd(q, m.a[e]), 0), ef = join(m.L.map(e => [e, m.a[e] / g])); return sheet(p, '', ['元素', '分子式', '實驗式'], m.L.map(e => [e, String(m.a[e]), String(m.a[e] / g)]), [`${C.prettyF(m.s)} 的實驗式是 ${C.prettyF(ef)}`, g > 1 ? `每個數字同除以 ${g}` : '已經是最簡單的整數比']); }
    const E = Object.keys(A), mol = E.map(e => A[e] / C.AM[e]), mn = Math.min(...mol), r = mol.map(v => v / mn); let k = 0; for (let q = 1; q <= 8 && !k; q++) if (r.every(v => Math.abs(v * q - Math.round(v * q)) < .055 + .012 * q)) k = q;
    const I = r.map(v => Math.round(v * k)), pc = Object.values(A).reduce((a, b) => a + b, 0), isP = Math.abs(pc - 100) < 2, ef = join(E.map((e, i) => [e, I[i]]));
    return sheet(p, '', ['元素', isP ? '100 g 裡有' : '質量', '莫耳數', '÷ 最小的'].concat(k > 1 ? [`× ${k}`] : []), E.map((e, i) => [e, f2(A[e]) + ' g', f2(mol[i], 3), f2(r[i])].concat(k > 1 ? [String(I[i])] : [])), k ? [`實驗式 ${C.prettyF(ef)}`, up(ef)] : ['湊不出簡單的整數比', '檢查一下量到的數字']); };
  reg('empirical_formula molecular_formula empirical simplest_formula', empirical);

  /* ---------- 氧化數 ---------- */
  const G1 = ['Li', 'Na', 'K', 'Rb', 'Cs'], G2 = ['Be', 'Mg', 'Ca', 'Sr', 'Ba'], FIX = { ...Object.fromEntries(G1.map(e => [e, 1])), ...Object.fromEntries(G2.map(e => [e, 2])), Al: 3, Zn: 2, Ag: 1 }, METAL = new Set([...G1, ...G2, 'Al']);
  const why = { H: 'H 通常是 +1', O: 'O 通常是 −2' };
  /* 回傳 {元素: [氧化數, 依據]}；不只一種可能就回 null */
  const oxOf = m => { const { a, L, q } = m, o = {}, left = new Set(L), set = (e, v, w) => { o[e] = [v, w]; left.delete(e); }; if (L.length === 1) { const v = q / a[L[0]]; return { [L[0]]: [v, q ? (a[L[0]] > 1 ? '離子帶的電荷平分給每個原子' : '單一原子的離子，就是它帶的電荷') : '單獨的元素是 0'] }; }
    /* 同一個元素在兩種離子裡（NH4NO3）：平均值會教錯，不寫 */ if (/NH4/.test(m.s) && (a.N > (m.s.match(/NH4\)?(\d*)/)[1] || 1) * 1)) return null; if (/SCN|S2O3|CN\)?\d*$/.test(m.s) || (a.C && a.H && !(a.C === 1 && a.H <= 1))) { if (!(a.C && a.H && !a.N && !a.S)) return null; }
    if (/^FeS2$/.test(m.s)) set('S', -1, '黃鐵礦的 S 是兩個一組，各 −1'); if (a.F) set('F', -1, 'F 永遠是 −1'); L.forEach(e => { if (left.has(e) && FIX[e] && L.length > 1) set(e, FIX[e], G1.includes(e) ? '第一族金屬 +1' : G2.includes(e) ? '第二族金屬 +2' : `${e} 通常是 +${FIX[e]}`); });
    if (a.H && left.has('H')) { if (L.every(e => e === 'H' || METAL.has(e) || e === 'B')) { if (a.B) set('B', 3, 'B 通常是 +3'); set('H', -1, '和金屬結合的 H 是 −1'); } else set('H', 1, why.H); }
    if (a.O && left.has('O')) { const per = a.O === 2 && L.length === 2 && ((a.H === 2) || (G1.some(e => a[e] === 2)) || G2.some(e => a[e] === 1)); if (per) set('O', -1, '過氧化物的 O 是 −1'); else if (a.F) { /* OF2：由 F 決定 */ } else set('O', -2, why.O); }
    if (left.size > 1) ['Cl', 'Br', 'I', 'S', 'N'].forEach(e => { if (left.size > 1 && left.has(e)) { if (a.O && e !== 'S') { if (e === 'N' && /NO3/.test(m.s)) set('N', 5, '硝酸根裡的 N 是 +5'); return; } if (a.O && e === 'S') { if (/SO4/.test(m.s)) set('S', 6, '硫酸根裡的 S 是 +6'); return; } set(e, { Cl: -1, Br: -1, I: -1, S: -2, N: -3 }[e], `${e} 沒和 O 結合時，通常是 ${{ Cl: '−1', Br: '−1', I: '−1', S: '−2', N: '−3' }[e]}`); } });
    if (left.size > 1 && a.C && /CO3/.test(m.s) && left.has('C')) set('C', 4, '碳酸根裡的 C 是 +4'); if (left.size > 1 && a.P && /PO4/.test(m.s) && left.has('P')) set('P', 5, '磷酸根裡的 P 是 +5');
    const sum = Object.entries(o).reduce((s, [e, [v]]) => s + v * a[e], 0); if (left.size > 1) return null; if (!left.size) return Math.abs(sum - q) < 1e-9 ? o : null; const e = [...left][0], v = (q - sum) / a[e]; if (Math.abs(v) > 8) return null; o[e] = [v, `全部加起來要等於 ${q ? sg(q) : 0}`]; return Object.fromEntries(L.map(k => [k, o[k]])); };
  const sg = v => { if (Math.abs(v - Math.round(v)) < 1e-9) { v = Math.round(v); return v > 0 ? '+' + v : v < 0 ? '−' + -v : '0'; } for (let d = 2; d < 9; d++) if (Math.abs(v * d - Math.round(v * d)) < 1e-9) return (v > 0 ? '+' : '−') + Math.abs(Math.round(v * d)) + '/' + d; return f2(v); };
  const eqOf = p => { let s = [p.equation, p.eq, p.reaction, p.src, p.formula, p.text, p.title].find(v => typeof v === 'string' && /->|→|⟶|=>|=/.test(v)); if (!s && p.reactants && p.products) s = [p.reactants, p.products].map(L => arr(L).map(q => (q && typeof q === 'object' ? q.formula ?? q.f ?? q.label ?? q.name : q)).join(' + ')).join(' -> '); return s || ''; };
  const redox = async p => { const s = eqOf(p), H = s.split(/->|→|⟶|=>|=/); if (H.length !== 2) return null; const side = t => t.split(/\s+\+\s+|\+(?=\s*\d*\s*[A-Z(])/).map(x => x.trim().replace(/^\d+\s*(?=[A-Z(\[])/, '')).filter(Boolean).filter(x => !/^\d*\s*e[-−⁻]?$/.test(x)).map(parse), S = H.map(side); if (S.flat().some(m => !m) || !S[0].length || !S[1].length) return null;
    const O = S.map(L => L.map(oxOf)); if (O.flat().some(o => !o)) return null; const val = O.map(L => { const v = {}; L.forEach(o => Object.entries(o).forEach(([e, [n]]) => (v[e] = v[e] || new Set()).add(+n.toFixed(4)))); return v; }), rows = [], up = [], dn = [];
    Object.keys(val[0]).forEach(e => { if (!val[1][e]) return; const A = [...val[0][e]], B = [...val[1][e]], add = (x, y) => { rows.push([e, sg(x), sg(y), y > x ? "Oxidation, loses electrons" : "Reduction, gains electrons"]); (y > x ? up : dn).push(e); }; const nb = B.filter(v => !A.includes(v)), na = A.filter(v => !B.includes(v)); if (nb.length) nb.forEach(y => (na.length ? na : A).forEach(x => add(x, y))); else na.forEach(x => B.forEach(y => add(x, y))); });
    const show = H.map((t, i) => S[i].map(pretty).join(' + ')).join(' → '); if (!rows.length) return sheet(p, show, ['元素', '氧化數'], Object.keys(val[0]).map(e => [e, [...val[0][e]].map(sg).join('、')]), ['氧化數都沒變，不是氧化還原反應']);
    const ag = el => S[0].filter((m, i) => m.a[el] && rows.some(r => r[0] === el && O[0][i][el] && sg(O[0][i][el][0]) === r[1])).map(pretty), red = [...new Set(up.flatMap(ag))], ox = [...new Set(dn.flatMap(ag))]; return sheet(p, show, ['元素', '反應前', '反應後', '變化'], rows, [red.length && ox.length ? `還原劑 ${red.join('、')}，氧化劑 ${ox.join('、')}` : '', '氧化數變大＝氧化，變小＝還原']); };
  const oxNum = async p => { if (/->|→|⟶|=>/.test(eqOf(p))) { const d = await redox(p); if (d) return d; } const m = fOf(p), o = m && oxOf(m); if (!o) return plain(p); return sheet(p, pretty(m), ['元素', '氧化數', '怎麼知道'], m.L.map(e => [e, sg(o[e][0]), o[e][1]]), [m.L.length > 1 ? `${m.L.map(e => (m.a[e] > 1 ? m.a[e] + ' × ' : '') + `(${sg(o[e][0])})`).join(' + ')} ＝ ${m.q ? sg(m.q) : 0}` : '']); };
  reg('oxidation_number oxidation_numbers oxidation_state oxidation_states', oxNum);
  reg('redox redox_reaction oxidation_reduction', async p => (await redox(p)) || (eqOf(p) && R.rxn && !/[+-]\s*(?:$|->|→|\+)|e[-−⁻]/.test(eqOf(p)) ? R.rxn({ ...p, kind: 'rxn', eq: eqOf(p) }) : oxNum(p)));

  /* ---------- 配平：圖名不一樣，其實是同一張 ---------- */
  reg('balance_equation balancing balancing_equation balancing_equations equation_balancing balanced_equation chemical_equation chemical_reaction', p => { const s = eqOf(p); return s ? R.rxn({ ...p, kind: 'rxn', eq: s }) : plain(p); });
  if (R.limiting) reg('limiting_reagent limiting_reactant', p => R.limiting({ ...p, kind: 'limiting' }));

  /* ---------- 平均原子量 ---------- */
  reg('average_atomic_mass atomic_mass_average isotope_abundance', p => { const L = arr(p.isotopes || p.items || p.rows).map(q => (Array.isArray(q) ? { n: q[0], m: q[1], a: q[2] } : { n: q.name ?? q.label ?? q.isotope ?? q.symbol, m: q.mass ?? q.m ?? q.amu, a: q.abundance ?? q.percent ?? q.pct ?? q.a ?? q.fraction })).map(q => ({ n: q.n, m: num(q.m), a: num(q.a) })); if (L.length < 2 || L.some(q => !(q.m > 0) || !(q.a >= 0))) return plain(p); const sum = L.reduce((s, q) => s + q.a, 0), av = L.reduce((s, q) => s + q.m * q.a, 0) / sum;
    return sheet(p, String(p.element || ''), ['同位素', '質量', '占比', '質量 × 占比'], L.map((q, i) => [String(q.n ?? '第 ' + (i + 1) + ' 種'), f2(q.m, 4), f2(q.a / sum * 100) + '%', f2(q.m * q.a / sum, 3)]), [`平均原子量 ${f2(av, 3)}`, '多的那種，平均會靠近它']); });
})();
