/* 破音字接到念稿（12/30）：真的上課頁面送給千問的東西有讀音表、「行」有換成航；畫面和字幕還是原字；關掉（nt_read=0）就跟以前一樣。
   node mixa/test/readpage.js（全部是假 AI） */
const { open, sleep } = require('../../app/test/h');
const card = (t, x) => ({ a: { kind: 'card', term: t, def: x } });
const F = { title: '矩陣', pick: 1, pron: { 葉公: 'ye4 gong1' }, frames: [{ say: '這個矩陣有三行兩列。', show: card('矩陣', '三行兩列') }, { say: '第二行減掉第一行，葉公也懂。', show: { b: { kind: 'card', term: '運算', def: '第二行減第一行' } } }], ask: '那第三行呢？' };
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? '過 ' : '錯 ') + n, v ? '' : x || ''); };
const run = async ls => { const a = await open({ page: 'app.html', quiet: 1, ls });
  a.st.claude = (b, k) => k === 'sbdraw' ? JSON.stringify(F) : null;
  const L = a.L(); await L.evaluate(() => { window.__t = []; const o = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { try { if (typeof d === 'string') { const j = JSON.parse(d), p = j.payload || {}; if (p.task === 'tts') window.__t.push({ hf: p.parameters && p.parameters.hot_fix }); else if (p.input && p.input.text) window.__t.push({ tx: p.input.text }); } } catch (e) {} return o.call(this, d); }; });
  await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); await a.say('我想直接問，矩陣的行和列怎麼分'); let seen = '';
  for (let i = 0; i < 90; i++) { await sleep(250); seen += await L.evaluate(() => { const f = document.querySelector('#sbOv iframe'); return (f && f.contentDocument && f.contentDocument.body && f.contentDocument.body.innerText || '') + '\n' + (window.__ntSubs ? __ntSubs.now() : '') + '\n'; }); }
  const t = await L.evaluate(() => window.__t); const e = a.errs.slice(); await a.close(); return { hf: t.filter(x => 'hf' in x).map(x => x.hf), tx: t.filter(x => x.tx).map(x => x.tx).join(''), seen, e }; };
(async () => { const on = await run({}), off = await run({ nt_read: '0' });
  const n = on.hf.filter(Boolean).map(h => h.pronunciation.length); ok('每次念稿都帶讀音表', on.hf.length && n.length === on.hf.length && Math.min(...n) > 400, JSON.stringify(n));
  ok('教案自己標的讀音有帶到', on.hf.some(h => h && h.pronunciation.some(p => p['葉公'] === 'ye4 gong1')));
  ok('送出去的「行」換成航', /三航兩列/.test(on.tx) && /第二航減掉第一航/.test(on.tx), on.tx.slice(0, 200)); ok('畫面和字幕是原字', /三行兩列/.test(on.seen) && !/航/.test(on.seen), on.seen.slice(-200));
  ok('關掉就跟以前一樣', off.hf.length && off.hf.every(h => !h) && !/航/.test(off.tx), off.tx.slice(0, 200)); ok('頁面沒有錯', !on.e.length && !off.e.length, on.e.concat(off.e).join(' '));
  console.log(bad ? '沒過 ' + bad : '全部通過'); process.exit(bad ? 1 : 0); })();
