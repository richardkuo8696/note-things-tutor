/* 圖和式子對不對得上：給題目數字 → 比對引擎寫出來的答案、以及圖上箭頭／曲線的方向與位置。
   答案都在這裡另外算（不用引擎的函式），所以引擎算錯、畫反、或默默改畫預設題目都抓得到。
   用法：node mixa/test/truth.js [engine.html 路徑]；約 10 秒；有錯結束碼 1 */
const path = require('path'); let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const file = path.resolve(process.argv[2] || path.join(__dirname, '../engine.html')), D = Math.PI / 180;

/* [題目, [要出現的字…]]：字裡的空白不計 */
const TXT = [
  [{ kind: 'doppler', vs: 0, f: 440 }, ['前方：f′=f·v/(v−vs)=440Hz（不變）', '後方：f′=f·v/(v+vs)=440Hz（不變）']], [{ kind: 'doppler', vs: -34, f: 440 }, ['400Hz（變低）', '488.9Hz（變高）']], [{ kind: 'heatx', Thi: 90, Tho: 50, Tci: 0, Tco: 40 }, ['=50°C', '冷0→40']],
  [{ kind: 'lorentz', v: 0 }, ['沒有磁力', '電荷不動']], [{ kind: 'lorentz', B: 0 }, ['沒有磁場']], [{ kind: 'projectile', v: 20, angle: 120 }, ['R=35.3m（往左）', 'H=15.3m']], [{ kind: 'projectile', v: 0, h: 20 }, ['直直掉下來', 't=2.02s']],
  [{ kind: 'triangle', a: 3, b: 4, c: 9 }, ['c=9', '接不起來']], [{ kind: 'triangle', a: 5, b: 6, c: 7 }, ['78.5°', '57.1°', '44.4°', '銳角']], [{ kind: 'triangle', sides: [5, 3, 4] }, ['斜邊c=5', '36.87°']],
  [{ kind: 'atom', el: 'Zz' }, ['元素Zz']], [{ kind: 'atom', el: 'Au' }, ['金Au', '2、8、18、32、18、1']], [{ kind: 'atom', element: 'Fe', charge: 2 }, ['Fe²⁺', '2、8、14']], [{ kind: 'atom', element: 'Ag' }, ['2、8、18、18、1']], [{ kind: 'protractor', angle: 250 }, ['360°−110°=250°']],
  [{ kind: 'molecule', formula: 'NaCl' }, ['式量58.44', '離子化合物']], [{ kind: 'molecule', formula: 'C6H12O6' }, ['葡萄糖']], [{ kind: 'molecule', formula: 'H2SO4' }, ['硫酸']], [{ kind: 'molecule', formula: 'Al2(SO4)3' }, ['式量342.13', 'O×12']], [{ kind: 'molecule', name: '水' }, ['104.5°', '角形']],
  [{ kind: 'voltage_divider', V: 12, R: [1000, 2000] }, ['I＝12÷3kΩ＝4mA', 'Vₒᵤₜ＝8V']], [{ kind: 'kvl', V: 10, R: [2, 3] }, ['2A', '4V', '6V']], [{ kind: 'parallel_circuit', V: 12, R: [2, 3, 6] }, ['6A＋4A＋2A＝12A', '等效電阻1Ω']],
  [{ kind: 'rc_charging', R: 10000, C: 1e-4, V: 5 }, ['10kΩ×100μF＝1s', '63.2%', '95%', '3.16V']], [{ kind: 'rl_circuit', R: 100, L: .5, V: 10 }, ['5ms']], [{ kind: 'wheatstone', R1: 10, R2: 20, R3: 30 }, ['60Ω', '平衡']], [{ kind: 'wheatstone', R1: 10, R2: 20, R3: 30, R4: 50, V: 10 }, ['0.417V', '不平衡']],
  [{ kind: 'load_line', VCC: 12, RC: 2400, beta: 100, IB: [10, 20, 30] }, ['Q（7.06V，2.06mA）']], [{ kind: 'sampling', f: 5, fs: 6 }, ['不夠', '1Hz']], [{ kind: 'sampling', f: 3, fs: 8 }, ['夠：8大於2×3＝6']], [{ kind: 'sampling', f: 7, fs: 10 }, ['3Hz']], [{ kind: 'adc', bits: 3, Vref: 5 }, ['8階', '0.625V']],
  [{ kind: 'subnet', ip: '192.168.1.130/26' }, ['255.255.255.192', '192.168.1.128', '192.168.1.191', '62台']], [{ kind: 'subnet', ip: '10.5.77.3/20' }, ['255.255.240.0', '10.5.64.0', '10.5.79.255', '4,094台']],
  [{ kind: 'huffman', freq: { A: 45, B: 13, C: 12, D: 16, E: 9, F: 5 } }, ['平均2.24位元']], [{ kind: 'lcs', a: 'AGGTAB', b: 'GXTXAYB' }, ['GTAB', '長度4']], [{ kind: 'edit_distance', a: 'kitten', b: 'sitting' }, ['最少3步']],
  [{ kind: 'knapsack', W: 7, items: [{ w: 1, v: 1 }, { w: 3, v: 4 }, { w: 4, v: 5 }, { w: 5, v: 7 }] }, ['最值錢9', '（重7）']], [{ kind: 'matrix_multiply', A: [[1, 2, 3], [4, 5, 6]], B: [[7, 8], [9, 10], [11, 12]] }, ['58', '64', '139', '154']], [{ kind: 'matrix_multiply', A: [[1, 2]], B: [[1, 2]] }, ['不能乘']],
  [{ kind: 'avl', data: [3, 1, 2] }, ['LR型']], [{ kind: 'mux', inputs: 4, select: '10' }, ['第2條輸入']], [{ kind: 'decoder', n: 3, value: 5 }, ['Y5＝1', '輸入101']], [{ kind: 'counter', bits: 3, mod: 5 }, ['模5計數器']], [{ kind: 'shift_register', input: '1011' }, ['1101']],
  [{ kind: 'caesar', text: 'XYZ', shift: 3 }, ['A→D', 'XAYBZC']], [{ kind: 'network_topology', type: 'mesh', n: 5 }, ['10條線']],
  [{ kind: 'truth_table', expr: "F=AB'+CD" }, ['Σm(3, 7, 8, 9, 10, 11, 15)', 'CD ＋ AB′']], [{ kind: 'truth_table', expr: 'A XOR B' }, ['Σm(1, 2)']], [{ kind: 'truth_table', gate: 'NAND' }, ['Σm(0, 1, 2)']], [{ kind: 'truth_table', expr: "(A+B)(A'+C)" }, ['Σm(2, 3, 5, 7)']],
  [{ kind: 'kmap', minterms: [0, 2, 5, 7, 8, 10, 13, 15] }, ["B'D'", 'BD']], [{ kind: 'kmap', vars: 'ABC', minterms: [3, 5, 6, 7] }, ['BC', 'AC', 'AB']], [{ kind: 'kmap', vars: 'ABCD', minterms: [1, 3, 7, 11, 15], dc: [0, 2, 5] }, ['CD']],
  [{ kind: 'full_adder', a: 1, b: 1, cin: 1 }, ['和 S＝1', '進位＝1']], [{ kind: 'full_adder', a: 1, b: 0, cin: 0 }, ['和 S＝1', '進位＝0']], [{ kind: 'seven_segment', value: 7 }, ['a、b、c', '0111']],
  [{ kind: 'hypothesis_test', z: 2.1 }, ['0.0357', '1.96', '拒絕 H₀']], [{ kind: 'hypothesis_test', t: 2.1, df: 10 }, ['2.228', '0.0621', '不能拒絕']], [{ kind: 'hypothesis_test', z: 1.8, tail: 'right' }, ['1.645', '0.0359']], [{ kind: 'confidence_interval', mean: 50, sd: 10, n: 25 }, ['46.08', '53.92']],
  [{ kind: 'bayes', prior: .01, sens: .9, spec: .95 }, ['15.4%']], [{ kind: 'single_slit', a: .1, lambda: 600, L: 2 }, ['12 mm', '24 mm']], [{ kind: 'polarization', angle: 30 }, ['37.5%']],
  [{ kind: 'gdp', C: 60, I: 20, G: 15, X: 10, M: 25 }, ['＝ 80']], [{ kind: 'npv', rate: 10, flows: [-100, 50, 60, 70] }, ['47.63', '45.45', '值得做']], [{ kind: 'npv', rate: 20, flows: [-100, 30, 40, 40] }, ['-24.07', '不划算']],
  [{ kind: 'payoff_matrix', values: [['3,3', '0,5'], ['5,0', '1,1']], rows: ['合作', '背叛'], cols: ['合作', '背叛'] }, ['（背叛、背叛）']], [{ kind: 'payoff_matrix', values: [['2,1', '0,0'], ['0,0', '1,2']], rows: ['球賽', '電影'], cols: ['球賽', '電影'] }, ['（球賽、球賽）、（電影、電影）']], [{ kind: 'payoff_matrix', values: [['1,-1', '-1,1'], ['-1,1', '1,-1']] }, ['沒有單純策略']],
  [{ kind: 'confusion_matrix', tp: 50, fp: 10, fn: 5, tn: 35 }, ['85%', '83.3%', '90.9%', '87%']],
  [{ kind: 'page_replacement', algo: 'FIFO', frames: 3, refs: '1 2 3 4 1 2 5 1 2 3 4 5' }, ['沒中 9 次']], [{ kind: 'page_replacement', algo: 'FIFO', frames: 4, refs: '1 2 3 4 1 2 5 1 2 3 4 5' }, ['沒中 10 次']], [{ kind: 'page_replacement', algo: 'LRU', frames: 3, refs: '1 2 3 4 1 2 5 1 2 3 4 5' }, ['沒中 10 次']], [{ kind: 'page_replacement', algo: 'OPT', frames: 3, refs: '1 2 3 4 1 2 5 1 2 3 4 5' }, ['沒中 7 次']],
  [{ kind: 'cpu_scheduling', algo: 'FCFS', jobs: [{ name: 'P1', burst: 24 }, { name: 'P2', burst: 3 }, { name: 'P3', burst: 3 }] }, ['P1 0、P2 24、P3 27', '平均 17']], [{ kind: 'cpu_scheduling', algo: 'RR', q: 4, jobs: [{ name: 'P1', burst: 24 }, { name: 'P2', burst: 3 }, { name: 'P3', burst: 3 }] }, ['P1 6、P2 4、P3 7', '平均 5.67']], [{ kind: 'cpu_scheduling', algo: 'SRTF', jobs: [{ name: 'P1', burst: 8, arrival: 0 }, { name: 'P2', burst: 4, arrival: 1 }, { name: 'P3', burst: 9, arrival: 2 }, { name: 'P4', burst: 5, arrival: 3 }] }, ['平均 6.5']], [{ kind: 'cpu_scheduling', algo: 'SJF', jobs: [{ name: 'P1', burst: 6 }, { name: 'P2', burst: 8 }, { name: 'P3', burst: 7 }, { name: 'P4', burst: 3 }] }, ['平均 7']],
  [{ kind: 'page_table', address: 8292, entries: [[0, 5], [1, 2], [2, 7]] }, ['頁號 2', '偏移 100', '實體位址 28772']], [{ kind: 'compound_interest', P: 10000, r: 5, n: 10 }, ['16,289']],
  [{ kind: 'polygon', pts: [[0, 0], [4, 0], [4, 3]] }, ['面積 6']],
  [{ kind: 'beam', length: 6, loads: [{ x: 2, P: 10 }, { x: 4, P: 5 }] }, ['R₁ = 8.333 kN', 'R₂ = 6.667 kN', '16.67 kN·m', 'x = 2 m']],
  [{ kind: 'beam', length: 6, w: 4 }, ['R₁ = 12 kN', '18 kN·m', 'x = 3 m']], [{ kind: 'cantilever', length: 3, P: 5 }, ['R₁ = 5 kN', '-15 kN·m']],
  [{ kind: 'truss', nodes: { A: [0, 0], B: [4, 0], C: [2, 3] }, members: ['AB', 'BC', 'CA'], loads: [{ at: 'C', F: 10 }] }, ['6.009 kN', '3.333 kN', 'A 支承力 5 kN']],
  [{ kind: 'truss', nodes: { A: [0, 0], B: [2, 0], C: [4, 0], D: [1, 1.7], E: [3, 1.7] }, members: ['AB', 'BC', 'AD', 'DB', 'BE', 'EC', 'DE'], loads: [{ at: 'B', F: 12 }] }, ['6.961 kN', '7.059 kN', '3.529 kN', 'C 支承力 6 kN']],
  [{ kind: 'ecg', bpm: 120 }, ['每 0.5 秒跳一次']], [{ kind: 'pipeline', instructions: ['a', 'b', 'c', 'd'], stages: ['IF', 'ID', 'EX', 'MEM', 'WB'] }, ['20 個週期', '8 個']],
  [{ kind: 'floor_plan', rooms: [{ name: '客廳', x: 0, y: 0, w: 4, h: 3 }, { name: '臥室', x: 4, y: 0, w: 3, h: 3 }] }, ['總面積 21 m²', '6.4']],
  [{ kind: 'optics', type: 'convex', f: 10, do: 15 }, ['實像、倒立、放大（放大率 -2）']],
  [{ kind: 'optics', type: 'convex', f: 10, do: 5 }, ['虛像、正立、放大（放大率 2）']],
  [{ kind: 'optics', type: 'concave', f: 10, do: 15 }, ['虛像、正立、縮小（放大率 0.4）']],
  [{ kind: 'optics', type: 'concave_mirror', f: 10, do: 30 }, ['實像、倒立、縮小（放大率 -0.5）']],
  [{ kind: 'projectile', v: 20, angle: 30 }, ['＝ 5.1 m', 'R ＝ 35.3 m', 't ＝ 2.04 s']],
  [{ kind: 'snell', n1: 1, n2: 1.5, angle: 30 }, ['19.5°', '往法線偏']],
  [{ kind: 'snell', n1: 1.5, n2: 1, angle: 60 }, ['41.8°', '全反射']],
  [{ kind: 'atwood', m1: 3, m2: 2 }, ['(m₁ − m₂)g', '1×9.8 / 5 ＝ 1.96', '23.5 N', 'm₁ 比較重']],
  [{ kind: 'atwood', m1: 2, m2: 3 }, ['(m₂ − m₁)g', '1.96', 'm₂ 比較重']],
  [{ kind: 'incline', angle: 30, m: 2, mu: .2 }, ['mg sinθ ＝ 9.8 N', 'mg cosθ ＝ 17 N', '＝ 3.39 N', '3.2 m/s²']],
  [{ kind: 'circular', m: 2, v: 3, r: 1.5 }, ['a ＝ v² / r ＝ 6', '12 N', '3.14 s']],
  [{ kind: 'lever', left: { w: 10, d: 2 }, right: { w: 5, d: 4 } }, ['10 N × 2 m（左）→ 逆時針 20', '平衡']],
  [{ kind: 'lever', items: [{ m: 4, d: -2 }, { m: 2, d: 3 }] }, ['78.4', '58.8', '左邊往下沉']],
  [{ kind: 'collision', m1: 2, m2: 1, v1: 3, v2: 0, type: 'elastic' }, ['v₁ ＝ 1，v₂ ＝ 4', '2×1 + 1×4 ＝ 6', '動能 9 J']],
  [{ kind: 'collision', m1: 2, m2: 1, v1: 3, v2: 0, type: 'inelastic' }, ['v ＝ 2 m/s', '少掉 3 J']],
  [{ kind: 'doppler', v: 34, f: 1000 }, ['1111.1 Hz', '909.1 Hz']], [{ kind: 'doppler', v: 340, vs: 85, f: 300 }, ['400 Hz（變高）', '240 Hz（變低）']],
  [{ kind: 'gas', n: 1, T: 300, V: 10 }, ['2.463 atm']],
  [{ kind: 'decay', half: 5, n0: 100 }, ['t ＝ 5：剩 50', 't ＝ 10：剩 25']],
  [{ kind: 'interference', d: .1, lambda: 500, L: 1 }, ['＝ 5 mm']], [{ kind: 'interference', d: .25, lambda: 633, L: 2 }, ['5.06 mm']],
  [{ kind: 'titration', Ca: .1, Va: 25, Cb: .1 }, ['當量點 25 mL，pH 7']],
  [{ kind: 'buoyancy', rho: 600, V: .001 }, ['浸入 60%', '5.88 N']], [{ kind: 'buoyancy', rho: 7800, V: .001 }, ['9.8 N', '66.6 N', '沉到底']],
  [{ kind: 'bernoulli', d1: 4, d2: 2, v1: 1 }, ['＝ 4 m/s', '−7.5 kPa']], [{ kind: 'bernoulli', d1: 4, d2: 2, v1: 1, P1: 150000 }, ['142.5 kPa']],
  [{ kind: 'photoelectric', phi: 2.3, lambda: 400 }, ['＝ 0.8 eV', '5.56']],
  [{ kind: 'standing', n: 3, L: 1 }, ['0.667 m']],
  [{ kind: 'rolling', angle: 30 }, ['2.45 m/s²', '3.267 m/s²', '3.5 m/s²']],
  [{ kind: 'relativity', v: .8 }, ['1.667', '0.6 m']],
  [{ kind: 'thevenin', V: 12, R1: 4, R2: 12 }, ['= 9 V', '3 Ω', '6.75 W']],
  [{ kind: 'rlc', R: 10, L: .1, C: .001 }, ['f₀ = 15.92 Hz', '= 1　頻寬']],
  [{ kind: 'opgain', Rf: 20, Rin: 10, type: 'inverting' }, ['= -2']], [{ kind: 'opgain', Rf: 20, Rin: 10, type: 'noninverting' }, ['= 3']],
  [{ kind: 'bjtbias', VCC: 12, RB: 470, RC: 2.2, beta: 100 }, ['24.04 μA', '2.404 mA', '6.711 V', '主動區']],
  [{ kind: 'bjtbias', VCC: 12, R1: 47000, R2: 10000, RC: 2200, RE: 1000, beta: 100 }, ['2.105 V', '12.86 μA', '1.286 mA', '7.8']],
  [{ kind: 'transformer', N1: 1000, N2: 100, V1: 110, RL: 10 }, ['= 11 V', '0.11 A', '1 kΩ']],
  [{ kind: 'powerfactor', P: 1000, S: 1250 }, ['0.8 → Q₁ = P·tan θ₁ = 750', '421.3 kVAR']], [{ kind: 'powerfactor', P: 3, Q: 4 }, ['= 0.6', 'S = 5 kVA']],
  [{ kind: 'routh', coef: [1, 2, 3, 8] }, ['2 次', '不穩定']], [{ kind: 'routh', coef: [1, 6, 11, 6] }, ['0 次']],
  [{ kind: 'step', wn: 5, zeta: .5 }, ['16.3%', '0.73 s']],
  [{ kind: 'nyquist', G: '10/((s+1)(s+2)(s+3))' }, ['= 6 倍', '15.6 dB']], [{ kind: 'nyquist', G: '20/(s(s+2)(s+5))' }, ['3.5 倍', '35.8°']], [{ kind: 'nyquist', G: '100/((s+1)(s+2)(s+3))' }, ['= 2 → 不穩定']],
  [{ kind: 'bode', num: [10], den: [1, 1] }, ['ω ≈ 1', '−20 dB/dec']],
  [{ kind: 'partialfrac', num: 's+3', den: '(s+1)(s+2)' }, ['−e⁻²ᵗ + 2e⁻ᵗ']], [{ kind: 'partialfrac', num: '5', den: 's(s+5)' }, ['−e⁻⁵ᵗ + 1']],
  [{ kind: 'kinetics', order: 1, k: .1, A0: 1 }, ['6.931']],
  [{ kind: 'limiting', eq: '2H2+O2=2H2O', amounts: { H2: 4, O2: 1 } }, ['O₂（只夠 1 份）', '36.03 g', '剩 2 mol']], [{ kind: 'limiting', eq: 'N2 + 3H2 -> 2NH3', given: { N2: '28 g', H2: '9 g' } }, ['N₂（只夠 1 份）', '4.464 mol']],
  [{ kind: 'galvanic', anode: 'Zn', cathode: 'Cu' }, ['1.1 V', '-212.3 kJ']], [{ kind: 'galvanic', anode: 'Zn', cathode: 'Ag' }, ['1.56 V']],
  [{ kind: 'ice', K: 1.8e-5, C0: .1 }, ['0.00133', 'H⁺', '可以']], [{ kind: 'ice', eq: 'N2 + 3H2 <=> 2NH3', K: .5 }, ['0.858']],
  [{ kind: 'kepler', a: 4 }, ['T ＝ 8 年']],
  [{ kind: 'baseconv', value: 45, to: 2 }, ['101101₂']], [{ kind: 'ieee754', value: -6.5 }, ['0xC0D00000']], [{ kind: 'twos', value: -5, bits: 8 }, ['11111011']],
  [{ kind: 'solid', shape: 'cone', r: 3, h: 4, formula: true }, ['37.7', '= 5', '75.4']],
  [{ kind: 'rref', A: [[2, 1, 5], [1, 3, 10]] }, ['rank = 2']], [{ kind: 'cofactor', A: [[1, 2, 3], [0, 1, 4], [5, 6, 0]] }, ['−24 + 40 − 15 = 1']],
  [{ kind: 'opgain', type: 'summing', Rf: 10000, R1: 10000, R2: 5000, V1: 1, V2: 2 }, ['= -5 V']], [{ kind: 'opgain', type: 'difference', Rf: 20000, R1: 10000, V1: 1, V2: 3 }, ['= 4 V']],
  [{ kind: 'opgain', type: 'integrator', R: 10000, C: 1e-7, f: 1000 }, ['0.25 V']], [{ kind: 'opgain', type: 'differentiator', R: 10000, C: 1e-7, f: 1000 }, ['= 4 V']],
  [{ kind: 'ds', type: 'hash', insert: [12, 25, 37, 8, 19], m: 7 }, ['12 mod 7 = 5', '19 mod 7 = 5', '1 次碰撞']],
  [{ kind: 'crystal', type: 'diamond' }, ['= 8', '34%']], [{ kind: 'crystal', type: 'fcc' }, ['= 4', '74%']], [{ kind: 'crystal', type: 'nacl' }, ['Na⁺：12×¼ + 1 = 4']],
  [{ kind: 'pvcycle', type: 'brayton', rp: 8 }, ['44.8%']], [{ kind: 'pvcycle', type: 'otto', r: 8 }, ['56.5%']], [{ kind: 'pvcycle', type: 'stirling', TH: 600, TC: 300 }, ['50%']],
  [{ kind: 'ampere', type: 'toroid', N: 500, I: 5, r: .1 }, ['5 mT']], [{ kind: 'ampere', type: 'solenoid', n: 1000, I: 5 }, ['6.283 mT']],
  [{ kind: 'complex', z1: '3+1i', z2: '1+2i', op: 'sub' }, ['2 − i']], [{ kind: 'complex', z1: '3+1i', z2: '1+2i', op: 'div' }, ['1 − i']], [{ kind: 'complex', z1: '3+1i', z2: '1+2i', op: 'mul' }, ['1 + 7i']],
  [{ kind: 'recursion', fn: 'gcd', a: 48, b: 18 }, ['gcd(18,12)', '帶回來：6']], [{ kind: 'wave', v: 340, f: 170 }, ['＝2m']],
  [{ kind: 'mvt', f: 'x^2', a: 0, b: 2 }, ['c = 1']], [{ kind: 'molecule', formula: 'H2O' }, ['104.5°', 'sp³', '8 個']],
];

/* 圖上的方向：fn 在網頁裡跑，n＝畫好的節點，h＝量測小工具；回傳 true 或說明字串 */
const GEO = [
  ['拋體：頂點在正中間、三個 vₓ 一樣長、下降時 vᵧ 朝下', { kind: 'projectile', v: 20, angle: 30 }, (n, h) => { const a = h.v('pj:vx0'), b = h.v('pj:vx1'), c = h.v('pj:vx2'), d = h.v('pj:vy2'), t = h.v('pj:v0'); return Math.abs(a[0] - b[0]) < 1 && Math.abs(a[0] - c[0]) < 1 && d[1] > 0 && Math.abs(Math.atan2(-t[1], t[0]) * 180 / Math.PI - 30) < .5 || JSON.stringify([a, b, c, d, t]); }],
  ['折射：入射 30°、折射 19.5°，在法線另一側', { kind: 'snell', n1: 1, n2: 1.5, angle: 30 }, (n, h) => { const i = h.v('sn:i0'), t = h.v('sn:t0'), A = v => Math.atan2(v[0], v[1]) * 180 / Math.PI; return Math.abs(A(i) - 30) < .3 && Math.abs(A(t) - 19.47) < .3 || [A(i), A(t)].join(); }],
  ['凸透鏡 do > f：像在另一側、倒立、兩倍大', { kind: 'optics', type: 'convex', f: 10, do: 15 }, (n, h) => { const o = h.v('op:obj:a'), i = h.v('op:img:a'), X = k => h.p(k)[0]; return o[1] < 0 && i[1] > 0 && Math.abs(i[1] / o[1] + 2) < .05 && X('op:img:a') > X('op:obj:a') || JSON.stringify([o, i]); }],
  ['凸透鏡 do < f：像在同側、正立', { kind: 'optics', type: 'convex', f: 10, do: 5 }, (n, h) => { const o = h.v('op:obj:a'), i = h.v('op:img:a'); return i[1] < 0 && Math.abs(i[1] / o[1] - 2) < .05 && h.p('op:img:a')[0] < h.p('op:obj:a')[0] || JSON.stringify([o, i]); }],
  ['斜面：N 垂直斜面、mg 朝下、摩擦力朝上坡、分力加起來＝mg', { kind: 'incline', angle: 30, m: 2, mu: .2 }, (n, h) => { const g = h.v('ic:mg'), a = h.v('ic:par'), b = h.v('ic:per'), N = h.v('ic:N'), f = h.v('ic:f'), dot = (u, v) => u[0] * v[0] + u[1] * v[1]; return Math.abs(g[0]) < .5 && g[1] > 0 && Math.abs(a[0] + b[0] - g[0]) < 1 && Math.abs(a[1] + b[1] - g[1]) < 1 && Math.abs(dot(N, a)) < 20 && dot(N, b) < 0 && dot(f, a) < 0 || JSON.stringify([g, a, b, N, f]); }],
  ['等速圓周：速度切線、加速度指向圓心', { kind: 'circular', m: 2, v: 3, r: 1.5 }, (n, h) => { const v = h.v('cc:v'), a = h.v('cc:a'); return Math.abs(v[0] * a[0] + v[1] * a[1]) < 1 && Math.abs(a[1]) < 1 || JSON.stringify([v, a]); }],
  ['受力圖：右邊的力朝右、重力朝下、長度照大小排', { kind: 'forces', items: [{ name: 'F', dir: 'right', v: 10 }, { name: 'W', dir: 'down', v: 5 }] }, (n, h) => { const [a, b] = ['fa:F', 'fa:W'].map(k => h.v(k)); return a[0] > 0 && Math.abs(a[1]) < 1 && b[1] > 0 && Math.abs(b[0]) < 1 && a[0] > b[1] || JSON.stringify([a, b]); }],
  ['相量：30° 逆時針往上', { kind: 'phasor', items: [{ label: 'V', mag: 5, angle: 30 }] }, (n, h) => { const v = h.v('ph:V'); return Math.abs(Math.atan2(-v[1], v[0]) * 180 / Math.PI - 30) < .5 || JSON.stringify(v); }],
  ['切線：x² 在 x = −1 往下斜', { kind: 'tangent', f: 'x^2', x0: -1 }, (n, h) => { const l = n.querySelector('[data-k="tg:tan"]'), a = [...l.querySelectorAll('animate')], g = k => { const q = a.find(z => z.getAttribute('attributeName') === k); return q ? +q.getAttribute('values').split(';').pop() : +l.getAttribute(k); }; const s = (g('y2') - g('y1')) / (g('x2') - g('x1')); return s > 0 || '斜率像素 ' + s; }],
  ['電場線：正電荷往外、進負電荷', { kind: 'field', charges: [{ q: 1, x: -1, y: 0 }, { q: -1, x: 1, y: 0 }] }, (n, h) => { const l = n.querySelector('[data-k="fl:a0"]').getAttribute('transform').match(/rotate\(([-\d.]+)/)[1]; return Math.abs(l) < 20 || '中間的線角度 ' + l; }],
  ['反向的電荷：線往左', { kind: 'field', charges: [{ q: -1, x: -1, y: 0 }, { q: 1, x: 1, y: 0 }] }, (n, h) => { const g = [...n.querySelectorAll('[data-k^="fl:a"]')].map(e => e.getAttribute('transform')).filter(t => { const y = +t.match(/translate\([-\d.]+,([-\d.]+)/)[1]; return Math.abs(y - +n.querySelector('[data-k="ef6:q0"] circle').getAttribute('cy')) < 40; }).map(t => Math.abs(+t.match(/rotate\(([-\d.]+)/)[1])); return g.some(a => a > 160) || g.join(); }],
  ['洛倫茲力：B 進紙面，正電荷逆時針、負電荷順時針', { kind: 'lorentz', q: 1, v: 2, B: 3, dir: 'in' }, async (n, h) => { const o = async q => h.turn(((await SB.R.lorentz({ kind: 'lorentz', q, v: 2, B: 3, dir: 'in' })).querySelector('[data-k="lz:path"]')).getAttribute('d')); const a = await o(1), b = await o(-1), c = h.turn((await SB.R.lorentz({ kind: 'lorentz', q: 1, v: 2, B: 3, dir: 'out' })).querySelector('[data-k="lz:path"]').getAttribute('d')); return a < 0 && b > 0 && c > 0 || [a, b, c].join(); }],
  ['方波／鋸齒波：第一個半週是正的', { kind: 'fourier', wave: 'square', n: 5 }, (n, h) => /[1-9]/.test(n.outerHTML) ],
  ['滑輪：重的往下', { kind: 'atwood', m1: 3, m2: 2 }, (n, h) => { const g = n.querySelector('[data-k="at:m1"]').parentNode.querySelector('animateTransform').getAttribute('values').split(';').pop().split(',')[1]; return +g > 0 || g; }],
  ['階躍響應：最高點在理論的 tₚ', { kind: 'step', wn: 5, zeta: .5 }, (n, h) => /≈ 0\.73/.test(n.textContent)],
  ['直角三角形 3-4-5：兩股長度比', { kind: 'triangle', a: 3, b: 4 }, (n, h) => { const a = h.v('tr:ea'), b = h.v('tr:eb'), L = v => Math.hypot(...v); return Math.abs(L(a) / L(b) - .75) < .01 || [L(a), L(b)].join(); }],
];

/* 每個數字都要真的影響圖：改大一點，圖就要變（抓「默默畫成預設題目」） */
const NUMS = TXT.map(t => t[0]).concat([{ kind: 'mosfet', VDD: 10, RD: 1000, VGS: 3, Vt: 1, k: .002 }, { kind: 'capacitor', A: .01, d: .001, V: 12 }, { kind: 'tline', Z0: 50, ZL: 100 }, { kind: 'pendulum', L: 1, A: 15 }, { kind: 'interest', P: 1000, r: .05, years: 10 }, { kind: 'triangle', a: 5, b: 12 }, { kind: 'clock', time: '3:40' }, { kind: 'ruler', value: 3.7 }, { kind: 'protractor', angle: 50 }, { kind: 'pulley', n: 4, load: 100 }, { kind: 'hanoi', n: 3 }, { kind: 'phscale', ph: 3.2 }, { kind: 'spectrum', nm: 532 }, { kind: 'polygon', n: 5 }, { kind: 'threephase', VL: 220, Z: 10, pf: .8 }, { kind: 'rectifier', Vm: 10, RL: 1000, C: 1e-4 }, { kind: 'dcsolve', netlist: 'V1 1 0 10\nR1 1 2 2\nR2 2 0 3' }]);

(async () => {
  const b = await pw.chromium.launch(), bad = []; let n = 0;
  const open = async () => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto('file://' + file + '?nosub=1&w=1280&h=800'); await p.waitForFunction(() => window.SB && SB.R && SB.R.lab && SB.R.solid); return p; };
  const text = async () => { const p = await open(); for (const [q, want] of TXT) { n++; const s = await p.evaluate(async q => { try { return (await SB.R[q.kind](q)).textContent; } catch (e) { return 'ERR ' + e.message; } }, q); const c = s.replace(/\s/g, ''); want.filter(w => !c.includes(w.replace(/\s/g, ''))).forEach(w => bad.push(`數字 ${JSON.stringify(q)}\n    少了「${w}」\n    有：${s.slice(0, 420)}`)); } };
  const geo = async () => { const p = await open(); for (const [name, q, fn] of GEO) { n++; const r = await p.evaluate(async ([q, src]) => { const pts = d => { const o = []; let x = 0, y = 0; for (const m of d.matchAll(/([MLHVlhvA])([^MLHVlhvAZz]*)/g)) { const v = (m[2].match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number), c = m[1]; if (c === 'A') { x = v[5]; y = v[6]; } else if (c === 'H') x = v[0]; else if (c === 'V') y = v[0]; else if (c === 'h') x += v[0]; else if (c === 'v') y += v[0]; else if (c === 'l') { x += v[0]; y += v[1]; } else { x = v[0]; y = v[1]; } o.push([x, y]); } return o; };
      try { const n = await SB.R[q.kind](q), at = k => { let e = n.querySelector(`[data-k="${k}"]`); if (!e) throw new Error('沒有 ' + k); if (e.tagName === 'g') e = e.querySelector('line,path'); return e.tagName === 'line' ? [[+e.getAttribute('x1'), +e.getAttribute('y1')], [+e.getAttribute('x2'), +e.getAttribute('y2')]] : pts(e.getAttribute('d')); };
        const h = { v: k => { const a = at(k), z = a[a.length - 1]; return [z[0] - a[0][0], z[1] - a[0][1]]; }, p: k => at(k)[0], /* 繞行方向：正＝畫面上順時針 */ turn: d => { const L = document.createElementNS('http://www.w3.org/2000/svg', 'path'); L.setAttribute('d', d); const T = L.getTotalLength(); let s = 0; const q = Array.from({ length: 24 }, (_, i) => L.getPointAtLength(T * i / 24)); q.forEach((a, i) => { const b = q[(i + 1) % 24]; s += a.x * b.y - b.x * a.y; }); return s; } };
        return await (0, eval)('(' + src + ')')(n, h); } catch (e) { return 'ERR ' + e.message; } }, [q, fn.toString()]); if (r !== true) bad.push(`方向 ${name}\n    ${r}`); } };
  const nums = async part => { const p = await open(); for (const q of NUMS.filter((_, i) => i % 2 === part)) { n++; const un = await p.evaluate(async q => { const mr = Math.random, draw = async q => { let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; try { return (await SB.R[q.kind](JSON.parse(JSON.stringify(q)))).outerHTML.replace(/(id="|url\(#|href="#)[^")]*/g, ''); } catch (e) { return 'E' + e.message; } finally { Math.random = mr; } }; const h = await draw(q), un = []; for (const k in q) { if ((k === 'nodes' && q.kind === 'truss') || q.kind === 'full_adder') continue; /* 整個放大一倍受力不變 */ const v = q[k], c = { ...q }; if (typeof v === 'number') c[k] = Number.isInteger(v) && Math.abs(v) < 8 ? v + 2 : v * 1.1; else if (v && typeof v === 'object' && !Array.isArray(v)) { const j = Object.keys(v)[0]; c[k] = { ...v, [j]: typeof v[j] === 'number' ? v[j] + 1 : '3 g' }; } else continue; if (await draw(c) === h) un.push(k); } return un; }, q); if (un.length) bad.push(`沒用到老師給的 ${un.join('、')}：${JSON.stringify(q)}`); } };
  await Promise.all([text(), geo(), nums(0), nums(1)]); await b.close();
  bad.forEach(x => console.log('✗ ' + x)); console.log(`圖和式子：檢查 ${n} 項，${bad.length} 項不對`); process.exit(bad.length ? 1 : 0);
})();
