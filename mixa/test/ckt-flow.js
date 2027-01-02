/* 電路不通的時候（二極體反接、電壓不夠、開關開著），電流小點不可以跑；通的時候要跑（1/2）
   node mixa/test/ckt-flow.js [engine.html] */
const { chromium } = require('playwright'), path = require('path');
const T = [['順接', 'V1 a 0 5V\nR1 a b 1k\nD1 b 0 LED', 1], ['電池反接', 'V1 0 a 5V\nR1 a b 1k\nD1 b 0 LED', 0], ['二極體反接', 'V1 a 0 5V\nR1 a b 1k\nD1 0 b LED', 0], ['電壓不夠', 'V1 a 0 0.3V\nR1 a b 1k\nD1 b 0 LED', 0], ['開關開著', 'V1 a 0 5V\nS1 a b open\nR1 b 0 1k', 0], ['開關關上', 'V1 a 0 5V\nS1 a b closed\nR1 b 0 1k', 1], ['電阻很大', 'V1 a 0 5V\nR1 a 0 10M', 1], ['充電', 'V1 a 0 5V\nR1 a b 1k\nC1 b 0 1uF', 1], ['另一條路通', 'V1 a 0 5V\nR1 a 0 1k\nR2 a b 1k\nD1 0 b 1N4148', 1]];
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 900, height: 500 } }); await p.goto('file://' + path.resolve(process.argv[2] || path.join(__dirname, '../engine.html')) + '?nosub=1&w=900&h=500'); await p.waitForFunction(() => window.SB && SB.R && SB.R.solid); const bad = [];
  for (const [n, src, on] of T) { const got = await p.evaluate(async src => { const e = await SB.R.circuit({ kind: 'circuit', src, flow: true }); return !!e.querySelector('[data-k="cflow"] path'); }, src); if (got !== !!on) bad.push(n + (on ? '：該流沒流' : '：不通還在流')); }
  await b.close(); console.log(bad.length ? bad.join('\n') : `全部通過（${T.length}）`); process.exit(bad.length ? 1 : 0); })();
