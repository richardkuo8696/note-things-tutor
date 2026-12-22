/* 老師寫的字有沒有原封不動出現在圖上（12/22 夜：條列「1.5 公尺」被當成編號，畫成「5 公尺」）。
   node mixa/test/words.js：把容易被誤判的字放進各種常用元件，檢查畫面上找不找得到。不花 API。有缺就結束碼 1。 */
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const path = require('path');
const W = [['1.5 公尺', '2.5 公尺'], ['第一定律', '第二定律'], ['第一點', '第二點'], ['第一次世界大戰', '第二次世界大戰'], ['一次函數', '二次函數'], ['3D 列印', '2D 列印'], ['2 個人搬', '3 個人搬'], ['-5 度', '+5 度'],
  ['1/2 杯', '3/4 杯'], ['50% 以上', '100% 全對'], ['(a) 選項', '(b) 選項'], ['A. 蘋果', 'B. 香蕉'], ['12:30 出發', '13:05 到達'], ['1,000 元', '2,500 元'], ['x > 3', 'x < 3'], ['A & B', 'A | B'], ['C++ 語言', 'C# 語言'], ['a_b 變數', 'a*b 變數'],
  ['NT$50', 'NT$100'], ['问題', '答案'], ['「引號」', '（括號）'], ['H2O', 'CO2'], ['10^3', '10^6'], ['5 + 3 = 8', '5 − 3 = 2'], ['1789 年革命', '1815 年戰役'], ['對：同意', '錯：反對'], ['優點', '缺點'], ['Step 1', 'Step 2'], ['0', '1'], ['7:3', '3:7']];
const K = {
  list: w => ({ kind: 'list', items: w }), steps: w => ({ kind: 'steps', items: w }), text: w => ({ kind: 'text', text: w.join('\n') }), textS: w => ({ kind: 'text', src: w }), textC: w => ({ kind: 'text', src: w, style: 'check' }), textN: w => ({ kind: 'text', src: w, style: 'num' }), textK: w => ({ kind: 'text', src: w, style: 'kv' }), checklist: w => ({ kind: 'checklist', items: w.map((t, i) => ({ label: t, ok: !i })) }),
  card: w => ({ kind: 'card', term: '名詞', def: w[0], points: w }), compare: w => ({ kind: 'compare', cols: [{ title: '甲', items: w }, { title: '乙', items: w.slice().reverse() }] }), compareT: w => ({ kind: 'compare', cols: w.map(t => ({ title: t, items: ['說明'] })) }),
  table: w => ({ kind: 'table', head: ['項目', '內容'], rows: w.map((t, i) => ['第' + i, t]) }), bars: w => ({ kind: 'bars', items: w.map((t, i) => ({ label: t, v: i + 2 })) }), timeline: w => ({ kind: 'timeline', items: w.map((t, i) => ({ t: 1900 + i * 10, label: t })) }),
  flow: w => ({ kind: 'mermaid', src: 'graph LR\nA["' + w[0] + '"]-->B["' + w[1] + '"]' }), tree: w => ({ kind: 'tree', root: { label: '總', children: w.map(t => ({ label: t })) } }), venn: w => ({ kind: 'venn', sets: w.map(t => ({ label: t, items: ['子'] })) }),
  scene: w => ({ kind: 'scene', items: [{ id: 'a', icon: 'ball', label: w[0] }, { id: 'b', icon: 'car', label: w[1] }] }), pie: w => ({ kind: 'pie', items: w.map((t, i) => ({ label: t, v: 30 + i * 40 })) }) };
(async () => { const b = await chromium.launch(), bad = [], only = process.argv.slice(2);
  await Promise.all([0, 1, 2].map(async n => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto('file://' + path.resolve(__dirname, '..', 'engine.html') + '?nosub=1&w=1280&h=800'); await p.waitForTimeout(700);
    for (const [i, k] of Object.keys(K).filter(k => !only.length || only.includes(k)).entries()) { if (i % 3 !== n) continue;
      for (const w of W.concat(W.map(w => w.concat('其他')))) { let got = ''; try { await p.evaluate(s => SB.load(s), { title: '題', frames: [{ say: '看這裡，這是今天要看的內容。', show: { a: K[k](w) } }] });
          got = await p.evaluate(() => { for (let i = 0; i < 240; i++) SB.advance(1 / 30); return [...document.querySelectorAll('.panel')].map(e => { const c = e.cloneNode(true); c.querySelectorAll('style,script,.katex-html').forEach(x => x.remove()); return c.textContent; }).join('|'); }); } catch (e) { got = '壞了：' + String(e.message || e).slice(0, 120); }
        if (/flow|scene/.test(k)) w.length = 2;   /* 這兩種只放前兩個 */
        const N = s => s.normalize('NFKC').replace(/[\s\u200b{}\\,^_]/g, '').replace(/[−–]/g, '-'), g = N(got), miss = w.filter(t => !g.includes(N(t)) && !/^[對錯]：/.test(t));   /* 對／錯、名稱：內容 的冒號會換成記號，是故意的 */
         if (miss.length) bad.push(k + '：' + miss.join('、') + '　畫成　' + got.replace(/\s+/g, ' ').slice(0, 110)); } } }));
  await b.close(); console.log(bad.sort().join('\n') || '全部通過'); console.log('共 ' + bad.length + ' 項'); process.exit(bad.length ? 1 : 0); })();
