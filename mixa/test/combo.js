/* 圖的組合（12/26）：老師把兩三張圖寫在同一塊裡，每張都要真的畫出來、同類的一樣大、不互相蓋到，下一格指到這一塊時還認得；
   外加：上千個點要真的畫滿、供需的算式要讀得懂、溶解要有圖。
   node mixa/test/combo.js [engine.html] */
const path = require('path'), { chromium } = require('playwright');
const P = (f, l) => ({ kind: 'plot', fns: [{ f, label: l }], x: [-3, 3], y: [-5, 9] }), C1 = { kind: 'circuit', src: 'V1 a 0 5\nR1 a 0 1k' }, C2 = { kind: 'circuit', src: 'V1 a 0 5\nR1 a 0 1k\nR2 a 0 1k' }, M = f => ({ kind: 'molecule', formula: f }), T = { kind: 'table', head: ['V', 'I'], rows: [[5, 5], [10, 10]] };
/* [名稱, 這一塊怎麼寫, 要有幾張卡, 要不要一樣大, 圖上要看到的字] */
const S = [
  ['比較：左右各一張圖', { kind: 'compare', left: { title: '一個電阻', ...C1 }, right: { title: '兩個並聯', ...C2 } }, 2, 1, '一個電阻 兩個並聯 R1 R2'],
  ['比較：欄位裡放圖', { kind: 'compare', cols: [{ title: '平移前', figure: P('x^2', 'y=x²') }, { title: '平移後', figure: P('(x-1)^2', 'y=(x−1)²') }] }, 2, 1, '平移前 平移後 y=x²'],
  ['改變前後', { kind: 'before_after', before: P('x^2', 'y=x²'), after: P('x^2+2', 'y=x²+2') }, 2, 1, 'y=x²+2'],
  ['前後各一個分子', { kind: 'compare', before: M('H2O'), after: M('CO2') }, 2, 0, 'H₂O CO₂'],
  ['圖配算式', { kind: 'group', items: [C1, { kind: 'formula', tex: 'I=V/R' }] }, 2, 0, 'R1'],
  ['圖配表', { kind: 'split', left: C1, right: T }, 2, 0, 'R1 10'],
  ['三張一排', { kind: 'row', items: [M('H2O'), M('CO2'), M('CH4')] }, 3, 0, 'H₂O CO₂ CH₄'],
];
const ONE = [
  ['一千個點', { kind: 'dots', total: 1000, part: 10, label: '有病' }, r => r.dots >= 1000 ? '' : `只畫了 ${r.dots} 個點`],
  ['供需的算式', { kind: 'supply_demand', demand: '100-x', supply: 'x' }, r => /D/.test(r.t) && /S/.test(r.t) && r.lines >= 2 ? '' : '沒有供需兩條線'],
  ['食鹽溶解', { kind: 'dissolve', solute: 'NaCl', solvent: '水' }, r => /Na⁺/.test(r.t) && /Cl⁻/.test(r.t) ? '' : '沒有離子'],
  ['糖溶解', { kind: 'dissolve', solute: '糖' }, r => /不變離子/.test(r.t) && !/Na/.test(r.t) ? '' : '糖不會變離子'],
];
(async () => {
  const b = await chromium.launch(), z = s => String(s).replace(/[\s\u200b]/g, '').replace(/−/g, '-'); let bad = 0, n = 0; const no = (w, m) => { bad++; console.log('✗', w, m); };
  for (const [w, h] of [[1280, 800], [800, 1180], [560, 1090]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto('file://' + path.resolve(process.argv[2] || 'mixa/engine.html')); await p.waitForFunction(() => window.SB && SB.R && SB.R.plot && document.fonts.status === 'loaded');
    const go = (show, two) => p.evaluate(async ([show, two]) => { SB.issues.length = 0; SB.dropped.length = 0; try { await SB.load({ title: 't', frames: two ? [{ say: 'x', show: { a: show } }, { say: 'y', keep: ['a'], show: { f: { kind: 'formula', tex: 'V=IR' } } }] : [{ say: 'x', show: { a: show } }] }); } catch (e) { return { e: [e.message] }; }
      if (two) for (let g = 0; SB.fi < 1 && g < 3000; g++) SB.advance(1 / 60); SB.advance(3); const q = [...document.querySelectorAll('.panel')].filter(x => { const r = x.getBoundingClientRect(); return r.width > 20 && +getComputedStyle(x).opacity > .3; });
      const box = q.map(x => { const r = x.getBoundingClientRect(), s = x.querySelector('.inner svg, .inner > *'), k = s && s.getBoundingClientRect(), v = x.querySelector('.inner svg'), m = v && v.getScreenCTM && v.getScreenCTM(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, iw: k ? k.width : 0, ih: k ? k.height : 0, sc: m ? m.a : 0 }; });
      const c = q.map(x => { const d = x.cloneNode(true); d.querySelectorAll('.katex-mathml,defs').forEach(y => y.remove()); return d.textContent; }).join(' ');
      return { e: SB.issues.filter(x => /render|unknown|sample|auto-hide/.test(x.kind)).map(x => x.kind + ':' + x.msg), box, t: c, dots: q.reduce((s, x) => s + x.querySelectorAll('circle').length, 0), lines: q.reduce((s, x) => s + x.querySelectorAll('path,line').length, 0) }; }, [show, two]);
    for (const [nm, show, cnt, same, need] of S) { n++; const W = `${w}×${h} ${nm}：`, r = await go(show); if (r.e.length) no(W, r.e.join('｜')); if (!r.box) continue; if (r.box.length !== cnt) no(W, `要 ${cnt} 張卡，出現 ${r.box.length} 張`);
      if (r.box.some(q => q.iw < 30 || q.ih < 12)) no(W, '有一張是空的'); const L = need.split(' ').filter(x => !z(r.t).includes(z(x))); if (L.length) no(W, '看不到 ' + L.join('、'));
      if (same && r.box.length === cnt) { const s = r.box.map(q => q.sc); if (Math.max(...s) / Math.min(...s) > 1.04) no(W, '兩張比例不同 ' + s.map(x => x.toFixed(2))); }
      for (let i = 0; i < r.box.length; i++) for (let j = i + 1; j < r.box.length; j++) { const A = r.box[i], B = r.box[j], ox = Math.min(A.r, B.r) - Math.max(A.l, B.l), oy = Math.min(A.b, B.b) - Math.max(A.t, B.t); if (ox > 2 && oy > 2) no(W, `卡片互蓋 ${Math.round(ox)}×${Math.round(oy)}`); } }
    /* 下一格說「a 留著」再加一條算式：整組都要還在 */ for (const [nm, show, cnt] of S) { n++; const r = await go(show, true); if (!r.box || r.box.length !== cnt + 1) no(`${w}×${h} ${nm}，下一格：`, `要 ${cnt + 1} 張卡，剩 ${r.box ? r.box.length : r.e}`); }
    for (const [nm, show, f] of ONE) { n++; const r = await go(show), W = `${w}×${h} ${nm}：`; if (r.e.length) no(W, r.e.join('｜')); const m = r.t != null && f(r); if (m) no(W, m); }
    await p.close();
  }
  await b.close(); console.log(`combo：${n} 項，${bad} 個問題`); process.exit(bad ? 1 : 0);
})();
