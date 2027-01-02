// 講快講慢只小幅動語速、不加指示（加了腔調會變）：node mixa/test/pace.js（假連線，不用金鑰，約半分鐘）
const { open, sleep } = require('../../app/test/h'); let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? '過' : '錯', t, v ? '' : JSON.stringify(x)); };
const SB = JSON.stringify({ title: '邏輯閘', frames: [{ say: '這是 AND 閘，兩個都打開燈才會亮。', show: { a: { kind: 'card', term: '甲', def: '乙' } } }], ask: '你懂了嗎？' });
const SPY = () => { window.__rt = []; const W = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { try { const j = JSON.parse(d); if (j.header.action === 'run-task' && j.payload.task === 'tts') window.__rt.push(j.payload.parameters); if (j.header.action === 'continue-task' && /\[/.test(j.payload.input.text || '')) window.__rt.push({ rate: '文字裡有標記' }); } catch (e) {} return W.apply(this, arguments); }; };
const go = async (speed, more = {}) => { const a = await open({ quiet: 1, ls: { mic_sv: '0', mixa_save: '1', nt_dev_mix: '0', tri_speed: String(speed), ...more } }), L = a.L(); a.st.claude = async (b, k) => k === 'sbdraw' ? SB : null;
  await L.evaluate(SPY); await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000); await a.say('教我邏輯閘是什麼', true); for (let i = 0; i < 60 && !a.tts.join('').includes('懂了嗎'); i++) await sleep(200);
  const r = { rt: await L.evaluate(() => __rt), t: a.tts.join(''), e: a.errs.slice() }; await a.close(); return r; };
(async () => { const W = [['平常', .9, .9], ['慢一點點', .94 * .9, .876], ['慢很多', .684, .85], ['快一點', 1.12 * .9, .984], ['關掉就照以前', .78, .78, { nt_slow: '0' }]];
  const one = async () => { while (W.length) { const [n, v, want, ls] = W.shift(), x = await go(v, ls); ok(n + '：語速 ' + want + '、沒有指示', x.rt.length && x.rt.every(q => q.rate === want && !('instruction' in q)), x.rt); ok(n + '：念完、沒有錯', x.t.includes('懂了嗎') && !x.e.length, x); } };
  await Promise.all([one(), one(), one()]); console.log(bad ? '沒過 ' + bad : '全部通過'); process.exit(bad ? 1 : 0); })();
