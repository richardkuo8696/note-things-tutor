/* 函數類的圖：極座標、向量場、參數式、曲面、級數、數列、旋轉體、二重積分……老師會寫的各種寫法，算出來的數字和結論要對（12/22 夜，B95）。
   以前讀不懂就默默換成預設題目：r = 2cos2θ 畫成心臟線、Σ1/n² 畫成幾何級數、向量場畫成點電荷。
   node mixa/test/func.js */
const { chromium } = require('playwright'); const path = require('path');
const T = [
  ['polar', { r: '2\\sin 3\\theta' }, 'r ＝ 2 sin 3 θ'], ['polar', { r: 'r^2=4cos(2θ)' }, 'r² ＝ 4cos(2θ)'], ['polar', { eq: 'r = 1 - \\sin\\theta' }, '1 − sin θ'],
  ['vector_field', { F: '(-y, x)' }, '旋度 2（逆時針轉）'], ['vector_field', { F: ['x', 'y'] }, '散度 2（往外散）'], ['vector_field', { F: 'x i + (y-1) j' }, '(x, y−1)'], ['vector_field', { P: 'y', Q: '-x' }, '順時針轉'],
  ['parametric', { x: 't - sin t', y: '1 - cos t', t: [0, '4π'] }, 't 從 0 到 4π'], ['parametric', { x: '2\\cos t', y: '3\\sin t' }, '繞一圈回到起點'],
  ['surface', { f: 'xy' }, '像馬鞍'], ['surface', { f: 'x^2+y^2' }, '像一個碗'], ['surface', { f: '\\sqrt{1-x^2-y^2}' }, '√(1−x²−y²)'],
  /* 級數：以前交錯級數每一項都畫成 0 */ ['series', { an: '\\frac{(-1)^n}{n}' }, 'S₂₀ = -0.6688'], ['series', { an: '\\frac{1}{n^2}' }, 'π²/6'], ['series', { an: '1/n' }, '調和級數'], ['series', { an: '\\frac{1}{n!}' }, '1.7183'], ['series', { an: '\\frac{1}{n(n+1)}' }, 'S₂₀ = 0.9524'], ['series', { a: 1, r: .5 }, '= 2'], ['series', { an: '\\frac{x^n}{n!}' }, 'xⁿ/(n!)'],
  /* 數列：收斂、發散不能說錯；看不出來就不下結論 */ ['sequence', { a: '(-1)^n' }, '數列發散'], ['sequence', { an: '(-1)^n/n' }, '極限 0'], ['sequence', { an: '1/sqrt(n)' }, '極限 0'], ['sequence', { an: '1/ln(n+1)' }, '還不能下結論'], ['sequence', { an: 'ln n' }, '沒有上限：數列發散'], ['sequence', { an: '5-n' }, '沒有下限：數列發散'], ['sequence', { an: '\\left(1+\\frac{1}{n}\\right)^n' }, '極限 2.7183'], ['sequence', { an: '\\frac{2n+1}{n+3}' }, '極限 2'], ['sequence', { an: 'n!/n^n' }, '極限 0'], ['sequence', { an: '2^n' }, '沒有上限：數列發散'], ['sequence', { items: [2, 4, 6, 8] }, '每次加 2'],
  ['volume_revolution', { f: '\\sin x', range: [0, 'π'] }, '= 4.9348'], ['volume_revolution', { f: 'x', g: 'x^2', a: 0, b: 1 }, '= 0.4189'], ['volume_revolution', { f: 'x', g: 'x^2', a: 0, b: 1, axis: 'y 軸' }, '0.1667π'],
  ['partial_derivative', { f: 'x^2y', at: [1, 2] }, '(4, 1)'], ['mvt', { f: 'x^2', range: [0, 2] }, 'c = 1'], ['double_integral', { f: 'xy', x: [0, 1], y: ['x^2', 'x'] }, '= 0.042'], ['newton', { f: 'x^2-2', x0: 1 }, '= 1.414214'], ['taylor', { f: '\\frac{1}{1-x}' }, 'x⁴ + x⁵'],
  ['fourier', { f: '|x|', n: 3 }, '前 3 項加起來'], ['laplace', { f: 'e^{-2t}', F: '\\frac{1}{s+2}' }, 's+2'],
  ['heatx', { Th1: 150, Th2: 90, Tc1: 0, Tc2: 60 }, '90 °C'], ['heatx', { Thi: 100, Tho: 100, Tci: 20, Tco: 60 }, '一樣大'],
];
/* 黎曼和：√x 在 0～4 切 4 條，最後一條和前一條的高度比 */
const N = [['left', Math.sqrt(3 / 2)], ['right', Math.sqrt(4 / 3)], ['midpoint', Math.sqrt(3.5 / 2.5)]];
(async () => { const b = await chromium.launch(), bad = []; let i = 0; const go = async () => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => bad.push('頁面錯誤 ' + e.message)); await p.goto('file://' + path.resolve(__dirname, '..', 'engine.html') + '?nosub=1&w=1280&h=800'); await p.waitForTimeout(700);
  const load = q => p.evaluate(async q => { await SB.load({ title: '題', frames: [{ say: '看這裡，這是今天要看的內容。', show: { a: q } }] }); for (let i = 0; i < 100; i++) SB.advance(1 / 30); }, q);
  while (i < T.length + N.length) { const n = i++; if (n < T.length) { const [kind, q, want] = T[n]; await load({ kind, ...q }); const g = await p.evaluate(() => [...document.querySelectorAll('.panel')].pop().textContent.replace(/\s+/g, '')); const flat = s => s.replace(/[\s（）]+/g, ''); if (!flat(g).includes(flat(want))) bad.push(kind + ' ' + JSON.stringify(q) + ' 沒有「' + want + '」：' + g.slice(0, 160)); }
    else { const [t, want] = N[n - T.length]; await load({ kind: 'riemann_sum', f: '\\sqrt{x}', from: 0, to: 4, rects: 4, method: t }); const h = await p.evaluate(() => [...[...document.querySelectorAll('.panel')].pop().querySelectorAll('rect')].map(r => +r.getAttribute('height')).filter(v => v > 5).slice(-2));
      if (Math.abs(h[1] / h[0] - want) > .01) bad.push('黎曼和 ' + t + ' 高度比 ' + (h[1] / h[0]).toFixed(3) + '，應該 ' + want.toFixed(3)); } } };
  await Promise.all([go(), go()]); await b.close(); console.log(bad.length ? bad.join('\n') + '\n共 ' + bad.length + ' 項不對' : '全部通過（' + (T.length + N.length) + ' 項）'); process.exit(bad.length ? 1 : 0); })();
