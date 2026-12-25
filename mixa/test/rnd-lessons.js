/* 亂數課：圖＋文字類元件的各種組合（固定亂數種子） */
const fs = require('fs'), D = __dirname + '/'; const seen = new Set(), FIG = [];
const add = q => { if (!q || !q.kind) return; if (/^(ask|card|callout|text|quote|gloss|formula|tex|matrix|derive|example|annotate|annotation|equation|latex|math|eq|definition|concept|keyword|note|list|bullets|points|steps|flow|compare|table|timeline|check|stat|stats)$/.test(q.kind)) return; const k = q.kind; if (!seen.has(k) && JSON.stringify(q).length < 1500) { seen.add(k); FIG.push(q); } };
JSON.parse(fs.readFileSync(D + 'given.json')).forEach(add); fs.readdirSync(D + 'specs').sort().forEach(f => (JSON.parse(fs.readFileSync(D + 'specs/' + f)).frames || []).forEach(r => Object.values(r.show || {}).forEach(add)));
let s = +process.env.SEED || 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pk = a => a[Math.floor(r() * a.length)];
const TX = [() => ({ kind: 'formula', tex: pk(['F=ma', 'v^2=u^2+2as', '\\frac{V_o}{V_i}=-\\frac{R_f}{R_1}', 'E=\\frac{1}{4\\pi\\varepsilon_0}\\frac{Q}{r^2}', '\\int_0^1 x^2\\,dx=\\frac13']) }), () => ({ kind: 'derive', lines: ['P=IV', 'P=I\\cdot IR', 'P=I^2R'] }), () => ({ kind: 'card', title: pk(['慣性', '折射率', '供給彈性']), text: '物體會維持原來的運動狀態，除非有外力改變它' }), () => ({ kind: 'steps', items: ['先看已知', '列出關係', '代入數字', '檢查單位'].slice(0, 3 + Math.floor(r() * 2)) }), () => ({ kind: 'table', head: ['x', 'f(x)', '變化'], rows: [['1', '2', '少'], ['2', '5', '中'], ['3', '10', '多']] }), () => ({ kind: 'compare', left: { title: '串聯', items: ['電流相同', '電壓相加'] }, right: { title: '並聯', items: ['電壓相同', '電流相加'] } }), () => ({ kind: 'bars', items: [{ label: '甲', value: 3 }, { label: '乙', value: 7 }, { label: '丙', value: 5 }] }), () => ({ kind: 'list', items: ['先找出力的方向', '再分成水平和垂直', '最後各自相加'] })];
const say = '我們來看這張圖，先注意這裡，再看它跟旁邊的關係。', N = +process.env.N || 60;
module.exports = Array.from({ length: N }, (_, i) => { const f = () => pk(FIG), t = () => pk(TX)(), L = [];
  L.push({ say, show: { a: f() } }); L.push({ say, show: { b: t() } }); const z = r();
  L.push(z < .3 ? { say, show: { b: t() } } : z < .55 ? { say, show: { c: t() } } : z < .8 ? { say, hide: ['a'], show: { d: f() } } : { say, show: { a: f() } });
  L.push(r() < .5 ? { say, hide: ['b'], show: { e: t() } } : { say, show: { g: t() }, hide: ['c'] }); if (r() < .5) L.push({ say, show: { q: { kind: 'ask', q: '如果這裡變成兩倍，另一邊會怎麼變？', options: ['變兩倍', '變一半', '不變'] } } });
  return { title: '亂數 ' + i, frames: L }; });
module.exports.FIG = FIG;
