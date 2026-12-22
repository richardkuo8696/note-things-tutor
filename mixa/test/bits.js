/* 位元不能讀錯、題目卡的字不能太小（12/23 監督抓到）。用法：先 build，再 node mixa/test/bits.js（約 10 秒）
   1) 時序圖 0011／0101／0110／0001：讀回畫出來的線，每一格的高低要和寫的一樣。
   2) 題目卡放在主圖旁邊時，題目的字至少 20 像素（平板橫拿）。 */
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }), bad = [];
  await p.goto('file://' + path.resolve(process.env.PAGE || path.join(__dirname, '../engine.html')) + '?nosub=1&w=1280&h=800').catch(() => {}); await p.waitForFunction(() => window.SB && SB.R && SB.R.timing && SB._tidy, null, { timeout: 20000 });
  const W = { A: '0011', B: '0101', S: '0110', C: '0001', D: '1100' };
  for (const form of ['list', 'map']) { const r = await p.evaluate(async ([W, form]) => { const q = SB._tidy({ kind: 'timing', id: 't', signals: form === 'map' ? W : Object.entries(W).map(([name, wave]) => ({ name, wave })) }), sv = await SB.R.timing(q); document.body.appendChild(sv); const o = {}; for (const k of Object.keys(W)) { const e = sv.querySelector(`[data-k="tmw:${k}:0"]`); if (!e) { o[k] = '（沒畫）'; continue; } const bb = e.getBBox(), L = e.getTotalLength(), P = Array.from({ length: 400 }, (_, i) => e.getPointAtLength(L * i / 399)); o[k] = [0, 1, 2, 3].map(i => { const x = bb.x + bb.width * (i + .6) / 4, z = P.reduce((a, c) => (Math.abs(c.x - x) < Math.abs(a.x - x) ? c : a)); return z.y < bb.y + bb.height / 2 ? '1' : '0'; }).join(''); } sv.remove(); return o; }, [W, form]); for (const k in W) if (r[k] !== W[k]) bad.push(`時序圖（${form}）${k}：寫 ${W[k]}，畫成 ${r[k]}`); }
  const fs = await p.evaluate(async () => { await SB.load({ title: '半加器', frames: [{ say: 'a', show: { a: { kind: 'gates', expr: 'S = A ⊕ B, C = A·B' }, b: { kind: 'table', head: ['A', 'B', '進位', '和'], rows: [['0', '0', '0', '0'], ['0', '1', '0', '1'], ['1', '0', '0', '1'], ['1', '1', '1', '0']] } } }, { say: 'b', show: { c: { kind: 'tex', src: 'S = A \\oplus B,\\quad C = AB' } } }, { say: 'c', show: { q: { kind: 'ask', q: 'A 和 B 都是 1 的時候，和與進位各是多少？' } } }] }); const F = SB.frames[2], r = F.lay.q, n = F.rendered.q.node; const t = [...n.querySelectorAll('text')].find(e => /A 和 B/.test(e.textContent)); return t ? r.s * parseFloat(t.getAttribute('font-size') || getComputedStyle(t).fontSize) : 0; });
  if (!(fs >= 20)) bad.push('題目卡的字只有 ' + fs.toFixed(1) + ' 像素');
  bad.forEach(x => console.log('✗ ' + x)); console.log(bad.length ? `${bad.length} 個問題` : `0 個問題（題目字 ${fs.toFixed(0)} 像素）`); await b.close(); process.exit(bad.length ? 1 : 0);
})();
