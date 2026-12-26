/* 擋「還沒教的東西」的判斷本身（不跑一整堂課）：該擋的擋、不該擋的不擋。node mixa/test/stepcut.js */
const { open } = require('../../app/test/h');
const C = [ // [說明, 還沒教的詞, 每格的話, 題目, 該留下的格數, 題目要不要換]
  ['第二格用到', ['複數平面'], ['先畫一條線。', '放上去就是複數平面。', '懂了。'], '一加一？', 1, true],
  ['第二格後半用到，前半留著', ['虛數軸'], ['先畫一條線。', '往右是正的。往上是虛數軸。'], '哪邊是正的？', 2, true],
  ['都沒用到', ['虛數軸', 'i'], ['先畫一條線。', '往右是正的，this is it。'], '哪邊是正的？', 2, false],
  ['字母夾在英文字裡不算', ['i'], ['sin 會上下擺動。', '看 pi 這一點。'], 'sin 90 度多少？', 2, false],
  ['單獨的 i 要擋', ['i'], ['先看平方。', '所以 i 的平方是負一。'], 'i 是什麼？', 1, true],
  ['預告不算', ['積分'], ['先切成小塊。', '等一下我們會把它叫做積分。'], '切幾塊？', 2, false],
  ['希臘字母念法也要擋', ['τ'], ['先看充電。', '這個時間叫 tau。'], '多快？', 1, true],
  ['只有題目用到', ['動量'], ['先看速度。', '再看質量。'], '動量是多少？', 2, true],
  ['第一句就用到：留第一句', ['熵'], ['熵先放一邊。來看冰塊。'], '冰塊會怎樣？', 1, false],
  ['沒有清單就不管', [], ['直接講積分。', '算完了。'], '答案？', 2, false],
];
(async () => { const a = await open({ quiet: 1, ls: { mic_sv: '0', mixa_arch: '1' } }); let bad = 0;
  for (const [n, ban, f, q, keep, chg] of C) { const r = await a.L().evaluate(([b, f, q]) => window.__mixStep(b, f, q), [ban, f, q]); const ok = r.out.length === keep && (r.ask !== q) === chg; if (!ok) { bad++; console.log('沒過　' + n + '　' + JSON.stringify(r)); } }
  console.log(bad ? bad + ' 題沒過' : '全部通過（' + C.length + ' 題）'); await a.close(); process.exit(bad ? 1 : 0); })();
