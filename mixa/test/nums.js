/* 老師寫的數值有沒有讀對（12/22 夜：「2×10^3」讀成 2、「約 20」讀成 0，長條和圓餅整個畫錯）。
   node mixa/test/nums.js：各種寫法放進長條圖，檢查畫面上的數字。不花 API。有錯就結束碼 1。 */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const path = require('path');
const V = [['1,200', '1,200'], ['−3', '-3'], ['5 V', '5 V'], ['5 mA', '5 mA'], ['50%', '50%'], ['20 公尺', '20公尺'], ['1/2', '0.5'], ['2e3', '2,000'], ['2×10^3', '2,000'], ['6.02×10²³', '6.02×10²³'], ['1.6x10^-19', '1.6×10⁻¹⁹'], [1.005, '1.005'], [273.15, '273.15'], [0.1 + 0.2, '0.3'], [1 / 3, '0.333'],
  ['約 20', '20'], ['NT$50', '50'], ['$1,200', '1,200'], ['≈3.5', '3.5'], ['1.6k', '1,600'], ['10kΩ', '10 kΩ'], ['3 萬', '30,000'], ['1.5億', '150,000,000'], ['三成', '30'], ['百分之五十', '50'], ['三分之一', '0.333'], ['一百二十', '120'], ['十二', '12'], ['2pi', '6.28'], ['√2', '1.41'], ['3.0', '3'], [0, '0']];
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto('file://' + path.resolve(__dirname, '..', 'engine.html') + '?nosub=1&w=1280&h=800'); await p.waitForTimeout(700); let bad = 0;
  for (const [v, want] of V) { await p.evaluate(s => SB.load(s), { title: '題', frames: [{ say: '看這裡，這是今天要看的內容。', show: { a: { kind: 'bars', items: [{ label: '甲', v }] } } }] });
    const got = await p.evaluate(() => { for (let i = 0; i < 200; i++) SB.advance(1 / 30); return [...document.querySelectorAll('.panel text')].map(e => e.textContent).filter(t => t !== '甲').join(' '); }); if (got.replace(/\s/g, '') !== want.replace(/\s/g, '')) { bad++; console.log(JSON.stringify(v) + ' 應該是 ' + want + '，畫成 ' + got); } }
  await b.close(); console.log(bad ? '共 ' + bad + ' 個錯' : '全部通過（' + V.length + ' 種寫法）'); process.exit(bad ? 1 : 0); })();
