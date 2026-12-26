/* 聽寫提示（12/26）：開口第一句之前，千問就要拿到情境；會直接動作的指令不可以放進提示；老師問完題目，題目要送過去；每一輪不可超過 400 字。
   node mixa/test/asrhint.js（全部是假 AI） */
const { open, sleep } = require('../../app/test/h');
const card = (t, x) => ({ a: { kind: 'card', title: t, text: x } });
const PLANS = { title: '路線', frames: [{ say: '有三條路。', show: card('路線', '三條') }], ask: '你想走打地基、重點總覽，還是直攻難題？', plans: [{ name: '打地基', secs: ['實數', '虛數', '平面'] }, { name: '重點總覽', secs: ['甲段', '乙段', '丙段'] }, { name: '直攻難題', secs: ['丁段', '戊段', '己段'] }] };
(async () => {
  const a = await open({ quiet: 1, w: 1280, h: 800, ls: { mic_sv: '0' } }); let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? '過 ' : '錯 ') + n, x || ''); };
  a.st.claude = async (b, k) => k === 'sbdraw' ? JSON.stringify(PLANS) : k === 'h-topic' ? JSON.stringify({ subject: '複變函數', title: '入門', fixed: '' }) : null;
  const L = a.L(), sent = [];
  await L.evaluate(() => { window.__asrSent = []; const o = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { try { if (typeof d === 'string') { const j = JSON.parse(d), p = j.payload || {}; if (p.task === 'asr' || (p.input && p.input.context)) window.__asrSent.push({ act: j.header.action, voc: p.parameters && p.parameters.vocabulary, ctx: p.input.context || [] }); } } catch (e) {} return o.call(this, d); }; });
  await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); a.say('請你教我複變'); await sleep(9000);
  const S = await L.evaluate(() => window.__asrSent), txt = m => m.ctx.map(x => x.content[0].text).join('\n'), f = S[0] || { ctx: [] }, z = S[S.length - 1] || { ctx: [] };
  ok('第一句之前就有提示', f.act === 'run-task' && /家教課/.test(txt(f)));
  ok('提示和熱詞沒有動作指令', S.every(m => !/跳過|暫停|下一題|從頭|繼續/.test(m.ctx.filter(x => x.role === 'user').map(x => x.content[0].text).join('') + Object.keys(m.voc || {}).join(''))));
  ok('老師問的題目送過去了', z.act === 'continue-task' && z.ctx.length === 2 && z.ctx[1].role === 'assistant' && /還是直攻難題/.test(z.ctx[1].content[0].text), txt(z).slice(0, 160));
  ok('每輪 400 字以內', S.every(m => m.ctx.reduce((n, x) => n + x.content[0].text.length, 0) <= 400), S.length + ' 次');
  await a.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
