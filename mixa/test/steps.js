/* 一段只教一階，還沒教的東西不能出現在話、圖、題目裡（12/26，測試版新架構）。全部是假 AI。
   node mixa/test/steps.js [科目編號…]。假老師每次都故意跳到後面，看程式有沒有擋住 */
const { open, sleep } = require('../../app/test/h');
const K = (t, nw, from, gap) => ({ t, new: nw, from, gap });
const S = [
  { sj: '複變函數', say: '我要學複變函數', secs: ['實數線', '虛數 i', '複數平面'], k: [[K('數線上每個點代表一個數', ['實數軸'], '用尺量長度', '要把數畫出來'), K('平方不會變成負的', ['平方'], '實數軸上的點', '看它夠不夠用')], [K('平方等於負一的數叫 i', ['虛數 i'], '平方', '實數裡找不到'), K('再開一條直的軸放 i', ['虛數軸'], '虛數 i', '橫的軸上沒位置')], [K('橫走一格再直走一格', ['1+i', '複數平面'], '兩條軸', '要能合起來')]],
    ok: ['我們先拿一把尺，把數字照順序排在一條線上。', '往右一格是一，再一格是二。'], bad: '看到複數平面，這一點就是 1+i。', ask: '那 1+i 在哪裡？' },
  { sj: '電路學', say: '我要學 RC 電路', secs: ['電流是什麼', '電容', '充電曲線'], k: [[K('電荷流過去就是電流', ['電流'], '水管裡的水', '要說流多快'), K('擋住電流的東西', ['電阻'], '電流', '流多少要能控制')], [K('兩片板子存電荷', ['電容'], '電荷', '電阻存不住')], [K('越充越慢', ['時間常數', 'τ'], '電容和電阻', '要說多快充滿')]],
    ok: ['把電線想成水管，裡面有東西在流。', '流得越多，燈就越亮。'], bad: '電容充電的時間常數是 τ。', ask: 'τ 變兩倍會怎樣？' },
  { sj: '國文', say: '我要學赤壁賦', secs: ['作者的處境', '水與月', '變與不變'], k: [[K('他被貶到黃州', ['貶官'], '被調走的心情', '才知道他為什麼難過'), K('夜裡坐船散心', ['泛舟'], '貶官', '故事從這裡開始')], [K('水一直流卻沒有少', ['逝者如斯'], '看河水', '找安慰的道理')], [K('換個角度看', ['變者與不變者'], '水和月', '回答難過')]],
    ok: ['想像你被調到很遠的地方工作，朋友都不在身邊。', '心裡悶，總想找個辦法排解。'], bad: '所以他說逝者如斯，變者與不變者要分開看。', ask: '變者與不變者差在哪？' },
];
async function one(c) {
  const a = await open({ quiet: 1, ls: { mic_sv: '0', mixa_arch: '1', mixa_next: '0' } }), sb = [], fig = []; let list = 0, bk = 0;
  a.st.claude = async (b, k) => { const s = JSON.stringify(b.system || ''), u = b.messages.map(m => typeof m.content === 'string' ? m.content : m.content.map(x => x.text || '').join('\n')).join('\n');
    if (k === 'h-topic') return JSON.stringify({ subject: c.sj, title: '入門', fixed: '' });
    if (/家教白板的畫圖員/.test(s)) { if (b.max_tokens === 0) return ''; fig.push(u); const id = [...u.matchAll(/【(f\d+)：(?:新的圖|接著改)/g)].map(x => x[1]); return JSON.stringify({ show: Object.fromEntries(id.map(i => [i, { kind: 'steps', items: /還沒學到，不要寫在圖上/.test(u) ? ['甲', '乙'] : ['甲', c.k[2][0].new[0]] }])) }); }
    if (/只記錄，不教課/.test(s)) { bk++; const L = [...u.split('這一節的重點：')[1]?.matchAll(/\n(\d+)\. ([^\n]*)/g) || []].filter(x => !/之前教過/.test(x[2])); return JSON.stringify({ got: L.length ? [+L[0][1]] : [], sec_done: L.length <= 1 }); }
    if (/這是給老師看的上課台階/.test(u)) { list++; return JSON.stringify({ list: c.secs.map((t, i) => ({ t, use: '前一節', can: '說得出來', k: c.k[i] })), got: [1] }); }
    if (k !== 'sbdraw') return null; sb.push(u);
    if (sb.length === 1) return JSON.stringify({ title: '路線', frames: [{ say: '有兩條路。', see: [{ fig: '路線', want: '兩條路並排' }] }], ask: '你想走哪一條？', plans: [{ name: '從零慢慢學', secs: c.secs }, { name: '直接做題', secs: ['題一', '題二', '題三'] }] });
    if (sb.length === 2) return JSON.stringify({ title: c.secs[0], pick: 1, frames: [{ say: c.ok[0], see: [{ fig: '圖', want: '一條線' }] }], ask: '這樣可以嗎？' });
    return JSON.stringify({ title: '跳太快', frames: [{ say: c.ok[0], see: [{ fig: '圖', want: '一條線', must: [c.k[2][0].new[0]] }] }, { say: c.ok[1] + c.bad, see: [{ fig: '圖', want: '一條線' }] }, { say: '所以全部都懂了。', see: [{ fig: '圖', want: '結論' }] }], ask: c.ask }); };
  const L = a.L(); await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000); a.say(c.say); await sleep(8000); a.say('從零慢慢學'); await sleep(9000);
  const f0 = fig.length; a.say('可以，我知道了'); await sleep(13000);
  const o = await L.evaluate(() => { const o = window.__mixOutline(); return { cur: o.cur, pts: (o.pts || []).map(p => p.st), log: window.__triLog.lines.filter(x => /台階|大綱|進度/.test(x)).slice(-8) }; });
  const u = sb[2] || '', said = a.tts.map(x => typeof x === 'string' ? x : x.text || JSON.stringify(x)).join(''), W = [];
  const chk = (n, v) => { if (!v) W.push(n); };
  chk('沒排台階', list === 1); chk('沒有只教一階', /這段只教這一階/.test(u) && u.includes(c.k[0][1].t)); chk('沒列還沒教的', u.includes('都不能出現：') && c.k[2][0].new.every(w => u.split('都不能出現：')[1].split('\n')[0].includes(w)));
  chk('念了還沒教的', !said.includes(c.bad.slice(2, 8)) && !said.includes('全部都懂了')); chk('可以講的也沒念', said.includes(c.ok[1].slice(0, 6))); chk('題目沒換', !said.includes(c.ask.slice(0, 5)) && said.includes('用你自己的話'));
  chk('沒告訴畫圖的', fig.slice(f0).some(x => /圖上不能寫、不能標/.test(x))); chk('圖上有還沒教的卻沒退', fig.slice(f0).some(x => /還沒學到，不要寫在圖上/.test(x))); chk('錯誤 ' + a.errs[0], !a.errs.length);
  await a.close(); console.log((W.length ? '沒過' : '通過') + '　' + c.sj + (W.length ? '　' + W.join('、') + '\n' + JSON.stringify({ o, n: sb.length, list, bk, said: said.slice(-300), u: u.slice(-900) }, null, 1) : '')); return !W.length;
}
(async () => { const ids = process.argv.slice(2).map(Number); let bad = 0; for (let i = 0; i < S.length; i++) if (!ids.length || ids.includes(i)) if (!await one(S[i])) bad++; process.exit(bad ? 1 : 0); })();
