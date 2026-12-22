/* 老師給的內容缺一塊或寫錯格式：圖不可以用 0 或預設值頂替，也不可以空白、露出程式用的字（12/22 夜，B89～B92）。
   node mixa/test/badin.js */
const { chromium } = require('playwright'); const path = require('path');
/* [元件, 參數, 圖上要有的字, 圖上不可以有的字, 額外檢查] */
const neg = [{ label: '一月', v: -3 }, { label: '二月', v: 5 }, { label: '三月', v: -1.5 }];
const T = [
  ['steps', { items: ['一', null, '', {}, '二'] }, ['一', '二'], ['null']], ['derive', { steps: ['x^2=4', 'x=\\pm 2', null] }, ['±2'], ['null']],
  ['table', { rows: '科目,分數\n微積分,90' }, ['微積分', '90'], [','], 'td'], ['table', { rows: ['| 科目 | 分數 |', '|---|---|', '| 物理 | 80 |'] }, ['物理', '80'], ['|', '---'], 'td'],
  ['bars', { items: [{ label: '甲' }, { label: '乙', v: 3 }] }, ['甲', '—', '3'], ['0']], ['bars', { items: [{ label: '甲', v: '很多' }, { label: '乙', v: '很少' }] }, ['很多', '很少'], ['0']], ['bars', { items: [['甲', '三成'], ['乙', '七成']] }, ['30', '70'], []], ['pie', { items: [{ label: '甲', v: '多' }, { label: '乙', v: 3 }] }, ['多', '3'], ['%']],
  ['pie', { items: [{ label: '甲', v: -3 }, { label: '乙', v: 5 }] }, ['-3', '5'], ['100%']], ['pie', { items: [{ label: '甲', v: 0 }, { label: '乙', v: 0 }] }, ['甲', '乙'], ['%']],
  ...['', 'h', 'lollipop', 'rank'].map(s => ['bars', { ...(s === 'h' ? { dir: 'h' } : s ? { style: s } : {}), items: neg }, ['-3', '5', '-1.5'], [], 'neg']),
  ['plot', { curves: [{ f: 'x^2+' }] }, ['y = x²+'], ['_ar', 'ar =', '0.2']], ['integral', { f: 'x', a: 1, b: 1 }, ['dx = 0'], []], ['normal', { mu: 0, sigma: 0 }, ['sigma = 0'], ['σ = 1']],
  ['numline', { from: 5, to: -5 }, ['-5', '0', '5'], []], ['fraction', { n: 5, d: 0 }, ['5/0 沒有意義'], ['5/1']], ['fraction', { n: 7, d: 4 }, ['7/4'], [], 'two'], ['fraction', { n: 3, d: 4 }, ['3/4'], [], 'one'],
  ['graph', { src: 'flowchart LR\n A[開始 --> B[結束]\n B -->|否| C{要不要 --> D(好)' }, ['開始', '結束', '要不要', '好', '否'], []] ];
const BAD = /undefined|NaN|\[object|null|Infinity|畫不出|看不懂/;
(async () => { const b = await chromium.launch(), bad = []; let i = 0; const go = async () => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => bad.push('頁面錯誤 ' + e.message)); await p.goto('file://' + path.resolve(__dirname, '..', 'engine.html') + '?nosub=1&w=1280&h=800'); await p.waitForTimeout(700);
  while (i < T.length) { const [kind, q, has, no, chk] = T[i++], who = kind + ' ' + JSON.stringify(q);
    const g = await p.evaluate(async q => { await SB.load({ title: '題', frames: [{ say: '看這裡，這是今天要看的內容。', show: { a: q } }] }); for (let i = 0; i < 100; i++) SB.advance(1 / 30); const e = [...document.querySelectorAll('.panel')].pop(); if (!e) return null; const c = e.cloneNode(true); c.querySelectorAll('style,script,.katex-mathml').forEach(x => x.remove());
      const r = [...e.querySelectorAll('rect[data-k^="b:"]')].map(x => ['x', 'y', 'width', 'height'].map(a => +x.getAttribute(a))); return { t: c.textContent.replace(/\s+/g, ' '), td: e.querySelectorAll('td,th').length, r, whole: e.querySelectorAll('rect[fill="none"][rx="6"]').length }; }, { kind, ...q });
    if (!g) { bad.push(who + ' 是空的'); continue; } const t = g.t.replace(/\s/g, '');
    has.filter(s => !t.includes(s.replace(/\s/g, ''))).forEach(s => bad.push(who + ' 少了「' + s + '」：' + g.t.slice(0, 120))); no.filter(s => t.includes(s.replace(/\s/g, ''))).forEach(s => bad.push(who + ' 不該有「' + s + '」：' + g.t.slice(0, 120))); if (BAD.test(g.t)) bad.push(who + ' 露出程式的字：' + g.t.slice(0, 120));
    if (chk === 'td' && g.td !== 4) bad.push(who + ' 應該有 4 格，畫出 ' + g.td); if (chk === 'one' && g.whole !== 1 || chk === 'two' && g.whole !== 2) bad.push(who + ' 整條數不對：' + g.whole);
    if (chk === 'neg') { const r = g.r, h = r.length === 3 && Math.abs(r[0][3] - r[1][3]) < 1, k = h ? 0 : 1, L = r.map(v => [v[k], v[k] + v[k + 2]]), pos = L.reduce((a, c) => c[1] - c[0] > a[1] - a[0] ? c : a, [0, 0]), o = L.filter(v => v !== pos); if (r.length !== 3 || !o.every(v => h ? v[1] <= pos[0] + 1 : v[0] >= pos[1] - 1)) bad.push(who + ' 負的沒有往反方向：' + JSON.stringify(r)); } } };
  await Promise.all([go(), go()]); await b.close(); console.log(bad.length ? bad.join('\n') + '\n共 ' + bad.length + ' 項不對' : '全部通過（' + T.length + ' 項）'); process.exit(bad.length ? 1 : 0); })();
