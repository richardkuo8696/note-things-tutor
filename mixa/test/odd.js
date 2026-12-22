/* 怪寫法：每種圖的每個欄位逐一換成「?」、1000、1e-9，文字欄位換成 true。不能卡死、不能把程式字樣（true、NaN、undefined）印在圖上。
   老師是即時寫的，寫錯一個數值不可以讓整個 App 凍住（12/23：槓桿距離 200、滴定濃度 10、RLC 的 L 寫「?」都會無限畫刻度）。
   node mixa/test/odd.js；約 1.5 分鐘；有錯結束碼 1 */
const path = require('path'), fs = require('fs'); let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const seen = {}, Q = [], add = q => { if (q && q.kind && JSON.stringify(q).length < 3000 && (seen[q.kind] = (seen[q.kind] || 0) + 1) <= 2) Q.push(q); };
JSON.parse(fs.readFileSync(__dirname + '/given.json')).forEach(add); fs.readdirSync(__dirname + '/specs').sort().forEach(f => (JSON.parse(fs.readFileSync(__dirname + '/specs/' + f)).frames || []).forEach(r => Object.values(r.show || {}).forEach(add)));
const TEXT = ['title', 'note', 'label', 'unit', 'formula', 'net'], OK = /^payoff_matrix (rows|cols)$/;   /* 整個清單寫成「?」：不管 */
const J = []; Q.forEach(q => { Object.keys(q).forEach(k => { if (k !== 'kind' && k !== 'id' && typeof q[k] === 'number') ['?', 1000, 1e-9].forEach(v => J.push([k, { ...q, [k]: v }])); }); TEXT.forEach(k => J.push([k, { ...q, [k]: true }])); });
(async () => { const b = await pw.chromium.launch(), bad = [], total = J.length;
  const fresh = async old => { if (old) old.close().catch(() => {}); const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto('file://' + path.resolve(__dirname, '../engine.html') + '?nosub=1&w=1280&h=800'); await p.waitForFunction(() => window.SB && SB.R && SB.R.solid); return p; };
  const draw = (p, L, ms) => Promise.race([p.evaluate(async L => { const out = []; for (const [k, q] of L) { let s = ''; try { const e = await SB._render(q), n = e && (e.node || e); s = n && n.querySelectorAll ? [...n.querySelectorAll('text,div,span,td,li,p,b')].filter(x => !x.children.length || x.tagName === 'text').map(x => x.textContent).join('|') : ''; } catch (e) { s = ''; /* 丟錯誤會由外面改成字卡，不算 */ } const m = s.match(/(?<![A-Za-z])(true|undefined|NaN|\[object)(?![a-z])/); if (m) out.push([k, m[1], q]); } return out; }, L).catch(() => []), new Promise(r => setTimeout(() => r(null), ms))]);
  await Promise.all([0, 1, 2].map(async () => { let p = await fresh();
    while (J.length) { const L = J.splice(0, 25), r = await draw(p, L, 9000); if (r) { r.forEach(([k, w, q]) => { if (!OK.test(q.kind + ' ' + k) && !JSON.stringify({ ...q, [k]: 0 }).includes(w)) bad.push(`印出 ${w}：${k} ${JSON.stringify(q).slice(0, 160)}`); }); continue; }
      p = await fresh(p); for (const z of L) if (!await draw(p, [z], 2500)) { bad.push(`卡死：${z[0]} ${JSON.stringify(z[1]).slice(0, 160)}`); p = await fresh(p); } } }));
  await b.close(); if (bad.length) console.log(bad.join('\n')); console.log(`怪寫法：${total} 種，${bad.length} 種不對`); process.exit(bad.length ? 1 : 0); })();
