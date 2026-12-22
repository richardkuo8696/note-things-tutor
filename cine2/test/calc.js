/* node cine2/test/calc.js：元件算出來的數字，跟這裡用公式獨立算的答案比對（誤差 1% 內，顯示取三位有效數字）*/
const { chromium } = require('playwright'), { serve, args } = require('./shot.js');
const D = Math.PI / 180, g = 9.8, R = 8.314, h = 6.626e-34, c = 2.998e8, q = 1.602e-19, e0 = 8.854e-12, mu0 = 4e-7 * Math.PI, { sin, cos, tan, asin, sqrt, PI, log10, exp, log } = Math;
const fres = (n1, n2, a) => { const i = a * D, t = asin(n1 / n2 * sin(i)), rs = (n1 * cos(i) - n2 * cos(t)) / (n1 * cos(i) + n2 * cos(t)), rp = (n1 * cos(t) - n2 * cos(i)) / (n1 * cos(t) + n2 * cos(i)); return (rs * rs + rp * rp) / 2 * 100; };
const simpson = (f, a, b, n = 2000) => { let s = 0; const w = (b - a) / n; for (let i = 0; i <= n; i++) s += f(a + i * w) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2); return s * w / 3; };
const root = (f, a, b) => { for (let i = 0; i < 200; i++) { const m = (a + b) / 2; (f(a) < 0) === (f(m) < 0) ? a = m : b = m; } return a; };
const weakPH = (Ka, Ca, Va, Cb, Vb) => root(p => { const H = 10 ** -p, OH = 1e-14 / H, V = Va + Vb; return Cb * Vb / V + H - OH - Ca * Va / V * Ka / (Ka + H); }, 0, 14);
const T = [
  [{ kind: 'incline', angle: 37, mu: 0.25, m: 3 }, { N: 3 * g * cos(37 * D), 動摩擦力: 0.25 * 3 * g * cos(37 * D), a: g * (sin(37 * D) - 0.25 * cos(37 * D)) }],
  [{ kind: 'relativity', beta: 0.6, t0: 2, L0: 5 }, { 'γ': 1.25, 時間膨脹: 2.5, 長度收縮: 4 }], [{ kind: 'relativity', v: 0.99 * c }, { 'γ': 1 / sqrt(1 - 0.99 ** 2) }],
  [{ kind: 'incline', angle: 12, mu: 0.4, m: 3 }, { 靜摩擦力: 3 * g * sin(12 * D), a: 0 }],
  [{ kind: 'projectile', v0: 25, angle: 53, h: 10 }, (() => { const vx = 25 * cos(53 * D), vy = 25 * sin(53 * D), t = (vy + sqrt(vy * vy + 2 * g * 10)) / g; return { 飛行時間: t, 射程: vx * t, 最高: 10 + vy * vy / 2 / g }; })()],
  [{ kind: 'fall', h: 45, drag: false }, { 落下: sqrt(90 / g), 落地速率: sqrt(90 * g) }], [{ kind: 'fall', m: 70, vt: 50, h: 300 }, { 落地速率: 50 * sqrt(1 - exp(-2 * g * 300 / 2500)) }],
  [{ kind: 'circular', m: 1200, r: 50, v: 15 }, { F: 1200 * 225 / 50, 週期: 2 * PI * 50 / 15 }],
  [{ kind: 'shm', m: 0.5, k: 80, A: 0.12 }, { 週期: 2 * PI * sqrt(0.5 / 80), 最大速率: 0.12 * sqrt(160), 總能量: 0.5 * 80 * 0.0144 }], [{ kind: 'shm', type: 'pendulum', L: 2.5, A: 5 }, { 週期: 2 * PI * sqrt(2.5 / g) }],
  [{ kind: 'collision', m1: 3, m2: 2, v1: 5, v2: -1, e: 0.4 }, { '碰後 v_1': (13 - 2 * 0.4 * 6) / 5, '碰後 v_2': (13 + 3 * 0.4 * 6) / 5 }],
  [{ kind: 'atwood', m1: 4, m2: 7 }, { 加速度: 3 * g / 11, 張力: 2 * 28 * g / 11 }], [{ kind: 'energycons', heights: [15, 3, 9], m: 2 }, { 最低點速率: sqrt(2 * g * 12), 總能量: 2 * g * 15 }],
  [{ kind: 'rolling', objects: ['ring', 'sphere'], angle: 20, L: 3 }, { '第 1': sqrt(6 / (g * sin(20 * D) / 1.4)), '第 2': sqrt(6 / (g * sin(20 * D) / 2)) }],
  [{ kind: 'buoyancy', rhoObj: 2700, rho: 1000, V: 0.002 }, { 重力: 2700 * 0.002 * g, 浮力: 2 * g }], [{ kind: 'angmom', I1: 5, I2: 2, w1: 3 }, { 收手後: 7.5 }],
  [{ kind: 'bernoulli', A1: 0.03, A2: 0.01, v1: 2, P1: 120000 }, { v_2: 6, P_2: (120000 - 500 * (36 - 4)) / 1000 }], [{ kind: 'hydraulic', F1: 200, A1: 0.004, A2: 0.1 }, { 壓力: 50000, 放大: 25 }],
  [{ kind: 'wave', f: 50, lambda: 6.8 }, { 波速: 340, 週期: 0.02 }], [{ kind: 'doppler', v: 340, vs: 30, f: 1000 }, { 前方聽到: 1000 * 340 / 310, 後方聽到: 1000 * 340 / 370 }],
  [{ kind: 'snell', n1: 1.33, n2: 1.5, angle: 50 }, { 折射角: asin(1.33 / 1.5 * sin(50 * D)) / D, 反射掉: fres(1.33, 1.5, 50) }], [{ kind: 'snell', n1: 1.5, n2: 1.33, angle: 70 }, { 臨界角: asin(1.33 / 1.5) / D }],
  [{ kind: 'optics', type: 'convex', f: 15, d: 20, h: 2 }, { 像距: 60, 放大率: -3 }], [{ kind: 'optics', type: 'concave mirror', f: 10, d: 6, h: 2 }, { 像距: -15, 放大率: 2.5 }], [{ kind: 'optics', type: 'concave', f: 20, d: 20, h: 2 }, { 像距: -10, 放大率: 0.5 }],
  [{ kind: 'emwave', lambda: 1e-10 }, { 頻率: c / 1e-10, 光子能量: h * c / 1e-10 / q }], [{ kind: 'polarization', angles: [0, 30, 60] }, { 最後強度: 0.5 * 0.75 * 0.75 }], [{ kind: 'standing', type: 'closed', L: 0.85, v: 340 }, { 'n=1': 3.4, 'n=3': 3.4 / 3 }],
  [{ kind: 'photoelectric', phi: 2, nm: 300 }, { 電子最大動能: h * c / 300e-9 / q - 2, 截止波長: h * c / 2 / q * 1e9 }],
  [{ kind: 'lorentz', q: 1.6e-19, m: 9.11e-31, v: 3e6, B: 0.02 }, { 半徑: 9.11e-31 * 3e6 / (1.6e-19 * 0.02), 週期: 2 * PI * 9.11e-31 / (1.6e-19 * 0.02), 受力: 1.6e-19 * 3e6 * 0.02 }],
  [{ kind: 'bfield', type: 'wire', I: 10 }, { 離: mu0 * 10 / 2 / PI / 0.05 }], [{ kind: 'bfield', type: 'solenoid', N: 800, L: 0.4, I: 2 }, { 管內磁場: mu0 * 2000 * 2 }], [{ kind: 'bfield', type: 'loop', I: 3, r: 0.05 }, { 中心磁場: mu0 * 3 / 0.1 }],
  [{ kind: 'motor', B: 0.3, I: 4, N: 100, A: 0.02 }, { 最大力矩: 2.4 }], [{ kind: 'generator', B: 0.2, N: 200, A: 0.03, rpm: 3600 }, { 最大電動勢: 0.2 * 200 * 0.03 * 2 * PI * 60, 頻率: 60 }],
  [{ kind: 'capacitor', A: 0.05, d: 0.001, V: 9, k: 4 }, { 電容: 4 * e0 * 50 * 1e12, 電場: 9000, 能量: 0.5 * 4 * e0 * 50 * 81 }],
  [{ kind: 'gauss', shape: 'solid', R: 0.2, Q: 5e-9, r: 0.1 }, { 面內電荷: 5e-9 / 8, E: 5e-9 / 8 / (4 * PI * e0 * 0.01) }], [{ kind: 'gauss', shape: 'conductor', R: 0.2, Q: 5e-9, r: 0.1 }, { E: 0 }],
  [{ kind: 'transformer', N1: 200, N2: 50, V1: 220, RL: 11 }, { V_2: 55, I_2: 5, I_1: 1.25 }], [{ kind: 'current', V: 9, R: 450 }, { I: 0.02, 功率: 0.18, 每秒電子: 0.02 / q }],
  [{ kind: 'crystal', type: 'fcc', r: 144, M: 196.97 }, { '邊長 a': 144 * 2 * sqrt(2), 密度: 4 * 196.97 / 6.022e23 / (144e-10 * 2 * sqrt(2)) ** 3 }], [{ kind: 'gas', temps: [300, 600], M: 32 }, { '300 K': sqrt(3 * R * 300 / 0.032), '600 K': sqrt(3 * R * 600 / 0.032) }],
  [{ kind: 'galvanic', anode: 'Zn', cathode: 'Cu', ca: 0.1, cc: 2 }, { 'E（能斯特）': 1.1 - 0.02569 / 2 * log(0.1 / 2), 'ΔG°': -2 * 96485 * 1.1 / 1000 }], [{ kind: 'electrolysis', I: 5, t: 1930 }, { '產生 H₂': 5 * 1930 / 96485 / 2 }],
  [{ kind: 'titration', acid: 'CH3COOH', Ca: 0.2, Va: 20, Cb: 0.1 }, { 當量點: 40, 'pH@當量點': weakPH(10 ** -4.76, 0.2, 20, 0.1, 40), 'pH@一開始': weakPH(10 ** -4.76, 0.2, 20, 0.1, 0), 'pH@半當量點': 4.76 }],
  [{ kind: 'osmosis', left: 0.2, right: 0.6 }, { 滲透壓差: 0.4 * 0.08206 * 298 }], [{ kind: 'kepler', e: 0.2, a: 4 }, { 速率: 1.5, 週期: 8 }], [{ kind: 'transit', ratio: 0.15 }, { 亮度下降: 2.25 }], [{ kind: 'foehn', T: 28, h: 2500, lcl: 900 }, { 山頂: 28 - 9 - 16 * 0.6, 背風面: 28 - 9 - 9.6 + 25 }],
  [{ kind: 'seasons', lat: 40 }, { 夏至: 73.4, 冬至: 26.6 }], [{ kind: 'revolution', f: 'x^2+1', a: 0, b: 1 }, { V: PI * simpson(x => (x * x + 1) ** 2, 0, 1) }], [{ kind: 'revolution', f: 'x+2', g: 'x^2', a: 0, b: 2 }, { V: PI * simpson(x => (x + 2) ** 2 - x ** 4, 0, 2) }],
  [{ kind: 'surface', f: 'x^3*y+y^2', range: [-2, 2], point: [1, 2] }, { 'f(': 6, f_x: 6, f_y: 5 }], [{ kind: 'surface', f: 'x*y', range: [0, 2], volume: true, n: 4 }, { 真正體積: 4 }], [{ kind: 'vectors3', u: [1, 2, 3], v: [4, 5, 6], op: 'cross' }, { '|u × v|': sqrt(54) }], [{ kind: 'lintrans3', matrix: [[2, 1, 0], [0, 3, 1], [1, 0, 1]] }, { det: 7 }],
  [{ kind: 'solid', shape: 'cone', r: 5, h: 12 }, { 體積: 100 * PI, 表面積: 90 * PI }], [{ kind: 'solid', shape: 'pyramid', a: 10, h: 12 }, { 體積: 400, 表面積: 360 }],
];
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', val = (s) => { const m = /(−|-)?(\d+(?:\.\d+)?)(?:×10(⁻)?([⁰¹²³⁴⁵⁶⁷⁸⁹]+))?/.exec(s); return m ? (m[1] ? -1 : 1) * +m[2] * 10 ** (m[4] ? (m[3] ? -1 : 1) * +[...m[4]].map(x => SUP.indexOf(x)).join('') : 0) : NaN; };
(async () => { const s = await serve(), b = await chromium.launch({ args }), p = await b.newPage(); await p.goto(`http://127.0.0.1:${s.address().port}/cine2/test/lab.html`); await p.waitForFunction(() => window.READY); let n = 0, bad = 0;
  for (const [spec, want] of T) { const F = await p.evaluate(x => buildRig(x, false).facts.map(f => [f.name, f.value]), spec); for (let [k, w] of Object.entries(want)) { n++; let ph = 0; if (k.startsWith('pH@')) { ph = 1; k = k.slice(3); } const f = F.find(x => x[0] === k) || F.find(x => x[0].startsWith(k)) || F.find(x => x[0].includes(k)) || F.find(x => (x[0] + '=' + x[1]).startsWith(k)); let t = f && f[1]; if (ph && t) t = t.slice(t.indexOf('pH') + 2); if (t && /^λ /.test(t)) t = t.slice(2); const v = t ? val(t) : NaN; if (!(Math.abs(v - w) <= Math.max(0.011 * Math.abs(w), 1e-15))) { bad++; console.log('不符', JSON.stringify(spec), k, '畫面：' + (f || '沒有這一項'), '應為 ' + w.toPrecision(5)); } } }
  console.log(`數值比對 ${n} 項，${bad} 項不符`); await b.close(); s.close(); process.exit(bad ? 1 : 0); })();
