/* 四類圖錯的檢查（12/29）：空白節點、符號旁邊多一顆黑點、說明提到的離子沒畫、小塊塗色看不清。node mixa/test/figcheck.js */
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const path = require('path'), fs = require('fs'), eng = path.join(__dirname, '..', 'engine.html');
const tree = { kind: 'tree', root: { label: '50', children: [{ label: '40', children: [{ label: '20' }, null] }, { label: '70', children: [null, { label: '80' }] }] } };
const geo = m => ({ kind: 'geo', points: { A: { at: [0, 0], label: m }, B: { at: [3, 0], label: m + ' 磁場' }, C: { at: [0, 3], label: 'C' } }, segments: ['A-C'] });
const plot = { kind: 'plot', x: [0, 60], y: [0, 100], curves: [{ id: 'd', f: '100-x', color: '藍' }, { id: 's', f: '20+x', color: '橘' }, { id: 't', f: '30+x', color: '紅' }], shade: [{ under: 'd', lower: 's', from: 35, to: 40, label: '無謂損失' }], points: [{ at: [35, 65] }, { at: [35, 55] }, { at: [40, 60] }] };
const big = { kind: 'plot', x: [0, 4], y: [0, 16], curves: [{ id: 'f', f: 'x^2' }], shade: [{ under: 'f', from: 0, to: 4, label: '面積' }] };
(async () => { const b = await pw.chromium.launch(), bad = []; let n = 0; const ok = (c, t) => { n++; if (!c) bad.push(t); };
  for (const [w, h] of [[1280, 800], [390, 640]]) { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.route(u => /^http/.test(u.protocol), r => r.abort());
    await p.goto('file://' + eng + '?nosub=1&w=' + w + '&h=' + h); await p.waitForFunction(() => window.SB && SB.R && SB.R.galvanic && SB.R.geo);
    const go = (spec, f) => p.evaluate(async ([q, fs]) => { await SB.load({ title: '題', frames: [{ say: '看這張圖，慢慢看清楚每一個地方。', show: { a: q } }] }); SB.cueOn = false; const e = SB.frames[0]._end - .05; while (SB.time < e - 1e-6) SB.advance(Math.min(.1, e - SB.time)); const P = [...document.querySelectorAll('.panel')].find(x => x.getBoundingClientRect().width > 4); return (0, eval)(fs)(P); }, [spec, '(' + f + ')']);
    const T = await go(tree, P => [...P.querySelectorAll('g[data-k^="tn:"]')].map(g => g.textContent.trim())); ok(T.length === 5 && T.every(Boolean), w + ' 樹有空白節點 ' + JSON.stringify(T));
    for (const m of ['⊗', '⊙', '✕', '✓']) { const G = await go(geo(m), P => ({ s: P.querySelectorAll('[data-sym]').length, t: [...P.querySelectorAll('text')].map(x => x.textContent.trim()) })); ok(G.s === 2, w + ' ' + m + ' 沒畫成符號 ' + JSON.stringify(G)); ok(!G.t.some(x => /[⊗⊙✕✓]/.test(x)), w + ' ' + m + ' 又寫成字'); ok(G.t.some(x => x.includes('磁場')) && G.t.includes('C'), w + ' ' + m + ' 名字不見 ' + G.t); }
    const V = await go({ kind: 'galvanic', anode: 'Zn', cathode: 'Cu' }, P => ({ i: P.querySelectorAll('[data-k^="gv:i"]').length, t: P.textContent })); ok(V.i === 4 && /陰離子/.test(V.t) && /陽離子/.test(V.t), w + ' 鹽橋沒有離子');
    const q = P => { const s = [...P.querySelectorAll('[data-k^="shade:"] path')][0], c = getComputedStyle(s); return { a: +c.fillOpacity, f: c.fill, all: [...P.querySelectorAll('[data-k^="curve"] path,circle')].map(x => [getComputedStyle(x).stroke, getComputedStyle(x).fill]).flat(), halo: [...P.querySelectorAll('circle')].filter(x => x.getAttribute('r') === '15').length }; };
    const S = await go(plot, q); ok(S.a >= .45 && !S.all.includes(S.f) && !S.halo, w + ' 小塊塗色看不清 ' + S.a + ' ' + S.f + ' ' + S.halo);
    const B = await go(big, q); ok(B.a < .3, w + ' 大塊塗色不該加深 ' + B.a); await p.close(); }
  await b.close(); void fs; bad.forEach(x => console.log('✗', x)); console.log('figcheck：' + (n - bad.length) + '/' + n + ' 通過'); process.exit(bad.length ? 1 : 0); })();
