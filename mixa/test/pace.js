// 講慢用指示、不調速度；講快不把聲音念趕：node mixa/test/pace.js（假連線，不用金鑰，約半分鐘）
const { open, sleep } = require('../../app/test/h'); let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? '過' : '錯', t, v ? '' : JSON.stringify(x)); };
const SB = JSON.stringify({ title: '邏輯閘', frames: [{ say: '這是 AND 閘，兩個都打開燈才會亮。', show: { a: { kind: 'card', term: '甲', def: '乙' } } }], ask: '你懂了嗎？' });
const SPY = `(()=>{window.__rt=[];const W=WebSocket.prototype.send;WebSocket.prototype.send=function(d){try{const j=JSON.parse(d);if(j.header.action==='run-task'&&j.payload.task==='tts')__rt.push([j.payload.parameters.rate,j.payload.parameters.instruction||''])}catch(e){}return W.apply(this,arguments)}})()`;
const go = async (speed, more = {}) => { const a = await open({ quiet: 1, init: SPY, ls: { mic_sv: '0', mixa_save: '1', nt_dev_mix: '0', tri_speed: String(speed), ...more } }), L = a.L(); a.st.claude = async (b, k) => k === 'sbdraw' ? SB : null;
  await L.evaluate(SPY); await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000); await a.say('教我邏輯閘是什麼', true); for (let i = 0; i < 60 && !a.tts.join('').includes('懂了嗎'); i++) await sleep(200);
  const r = { rt: await L.evaluate(() => __rt), t: a.tts.join(''), e: a.errs.slice() }; await a.close(); return r; };
(async () => { const W = [['平常', 0.9, {}, (r, i) => r === .9 && !i], ['慢一級', 0.78, {}, (r, i) => r === 1 && /放慢/.test(i)], ['慢兩級', 0.66, {}, (r, i) => r === 1 && /第一次學/.test(i)], ['快', 1.15, {}, (r, i) => r === 1 && !i], ['關掉就照以前', 0.78, { nt_slow: '0' }, (r, i) => r === .78 && !i]];
  const one = async () => { while (W.length) { const [n, v, ls, f] = W.shift(), x = await go(v, ls); ok(n + '：參數對', x.rt.length && x.rt.every(q => f(q[0], q[1])), x.rt); ok(n + '：念完、沒有錯', x.t.includes('懂了嗎') && !x.e.length, x); } };
  await Promise.all([one(), one(), one()]);
  /* 指示最多 100 字元，中文算 2 */ const s = require('fs').readFileSync(__dirname + '/../../beta/bridge.js', 'utf8').match(/const SLOWSAY = (\[[^\]]+\])/)[1]; for (const t of (0, eval)(s)) ok('指示長度', [...t].reduce((n, c) => n + (c > '\xff' ? 2 : 1), 0) <= 100, t);
  console.log(bad ? '沒過 ' + bad : '全部通過'); process.exit(bad ? 1 : 0); })();
