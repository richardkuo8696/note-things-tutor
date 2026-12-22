/* 「老師指定了內容，圖卻照畫範例」的檢查：每一題都看圖上有沒有指定的東西、有沒有範例的殘影。
   用法：node mixa/test/asked.js（先 python3 mixa/build.py） */
const { chromium } = require('playwright'), path = require('path');
/* [種類, 參數, 一定要有, 一定不能有] */
const Q = [
  ['sql_join', { type: 'left' }, ['LEFT JOIN', '小美', 'NULL'], ['88NULL']], ['sql_join', { type: 'right' }, ['RIGHT JOIN', 'NULL']], ['full_join', {}, ['FULL JOIN', 'NULL']], ['sql_join', { type: 'inner' }, ['INNER JOIN'], ['NULL']],
  ['join', { on: '學號', how: 'left', left: { name: '學生', cols: ['學號', '姓名'], rows: [[1, '甲'], [2, '乙']] }, right: { name: '選課', cols: ['課號', '學號'], rows: [['A', 1], ['B', 1]] } }, ['NULL', '課號']],
  ['ionic_bond', {}, ['Na⁺', 'Cl⁻']], ['ionic_bond', { formula: 'MgO' }, ['Mg²⁺', 'O²⁻', '給出 2 個'], ['Na']], ['ionic_bond', { formula: 'CaCl2' }, ['Ca²⁺', 'CaCl₂'], ['Na']], ['ionic_bond', { name: '氧化鈉' }, ['Na₂O', 'O²⁻']], ['ionic_bond', { formula: 'Al2O3' }, ['Al³⁺', 'Al₂O₃'], ['Na']], ['ionic_bond', { formula: 'NH4Cl' }, ['Cl'], ['Na', 'sp']],
  ['covalent_bond', {}, ['H', '一對']], ['covalent_bond', { molecule: 'N2' }, ['N', '三對'], ['H']], ['covalent_bond', { atoms: ['O', 'O'] }, ['兩對']], ['covalent_bond', { formula: 'H2O' }, ['104.5']], ['covalent_bond', { title: '水分子的共價鍵' }, ['104.5']], ['covalent_bond', { formula: 'NaCl' }, ['Na⁺']], ['chemical_bond', { formula: 'HCl' }, ['共用']],
  ['lewis', { formula: 'NH4Cl' }, ['離子化合物'], ['sp³d']],
  ['supply_demand_shift', { shift: 'supply', direction: 'left' }, ['S₂'], ['D₂']], ['supply_demand_shift', { shift: '供給增加' }, ['S₂'], ['D₂']], ['supply_demand_shift', {}, ['D₂'], ['S₂']], ['market', { shift: '需求減少' }, ['D₂'], ['S₂']], ['market', { shift: { supply: 'left' } }, ['S₂'], ['D₂']], ['market', {}, ['P*'], ['S₂', 'D₂']],
  ['money_multiplier', { ratio: .2 }, ['5 倍', '20%'], ['0.1 ']], ['money_multiplier', { reserve: '20%' }, ['5 倍']], ['money_multiplier', {}, ['10 倍']], ['pomodoro', { work: 50, rest: 10 }, ['專心 50', '休息 10'], ['25']], ['er_diagram', {}, ['外鍵', '多'], ['1 : N']],
  ['stress_pattern', { word: 'banana' }, ['ba', 'NA'], ['pho']], ['stress_pattern', { word: 'photograph' }, ['PHO', 'graph'], ['TO']], ['stress_pattern', { word: 'serendipity' }, ['serendipity'], ['pho', '重音：']], ['stress_pattern', {}, ['TO']],
  ['tone', { word: '老師' }, ['老', '三聲', '師', '一聲'], ['媽']], ['tone', { word: 'nǐ hǎo' }, ['三聲'], ['媽']], ['tone', { word: '蝴蝶' }, ['蝴蝶'], ['媽']], ['tone', { word: '蝴蝶', pinyin: 'hú dié' }, ['二聲'], ['媽']], ['tone', {}, ['媽']],
  ['phonics', { word: 'cake' }, ['e 不發音']], ['phonics', { word: 'ship' }, ['sh'], ['不發音']], ['osmosis', { left: '純水', right: '糖水' }, ['純水', '糖水', '水分子']], ['classical_conditioning', { cs: '燈光', us: '電擊', ur: '害怕' }, ['燈光', '制約前'], ['鈴聲', '食物']]
];
(async () => {
  const b = await chromium.launch(), bad = [];
  await Promise.all([[1280, 800], [645, 1000]].map(async ([w, h]) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.goto('file://' + path.resolve(__dirname, '../engine.html') + `?nosub=1&w=${w}&h=${h}`); await p.waitForTimeout(600);
    for (const [k, o, yes, no] of Q) { const t = await p.evaluate(async q => { await SB.load({ title: '題', frames: [{ say: '看。', show: { a: q } }] }); for (let i = 0; i < 20; i++) SB.advance(.1); return [...document.querySelectorAll('.panel')].map(e => [...e.querySelectorAll('svg text')].map(x => x.textContent).join('|') || e.innerText).join('|'); }, { kind: k, ...o });
      const miss = yes.filter(s => !t.includes(s)), extra = (no || []).filter(s => t.includes(s)); if (miss.length || extra.length) bad.push(`${w} ${k} ${JSON.stringify(o).slice(0, 70)} 缺 ${miss} 多 ${extra}\n     ${t.slice(0, 200)}`); } }));
  await b.close(); bad.forEach(s => console.log('✗', s)); console.log(`asked：${Q.length * 2 - bad.length}/${Q.length * 2} 通過`); process.exit(bad.length ? 1 : 0);
})();
