/* 選好的路線不能因為科目自動改名就不見；選的那句聽錯了要再問，不要猜（12/26）。
   node mixa/test/route.js [情況編號…]，不給就全部跑。全部是假 AI */
const { open, sleep } = require('../../app/test/h');
const card = (t, x) => ({ a: { kind: 'card', title: t, text: x } });
const PLANS = { title: '路線', frames: [{ say: '有三條路。', show: card('路線', '三條') }], ask: '你想走打地基、重點總覽，還是直攻難題？', plans: [{ name: '打地基', secs: ['實數', '虛數', '平面'] }, { name: '重點總覽', secs: ['甲段', '乙段', '丙段'] }, { name: '直攻難題', secs: ['丁段', '戊段', '己段'] }] };
const TEACH = { title: '實數', frames: [{ say: '好，我們從實數開始。', show: card('實數', '數線') }] };
const CASES = [
  /* 名稱、選之前等幾秒、學生說什麼、第二次判斷的科目、要不要留著路線 */
  { n: '等很久才選，科目同時改名', wait: 22, say: '打地基', sj: '複變函數', keep: true },
  { n: '選完之後科目才改名', wait: 1, say: '我想走打地基那條', sj: '複變函數', keep: true },
  { n: '真的換主題，路線要作廢', wait: 22, say: '我想學線性代數', sj: '線性代數', keep: false },
  { n: '那句聽錯了，老師要再問', wait: 1, say: '記好了', sj: '複變函數', heard: true },
];
async function one(c) {
  const a = await open({ quiet: 1, w: 1280, h: 800, ls: Object.assign({ mic_sv: '0' }, process.env.ARCH ? { mixa_arch: '1' } : {}) }), us = []; let tp = 0;
  a.st.claude = async (b, k) => {
    if (k === 'h-topic') return JSON.stringify({ subject: tp++ ? c.sj : '微積分', title: '入門', fixed: '' });
    if (k !== 'sbdraw') return null; us.push(JSON.stringify(b.messages));
    if (us.length > 1) await sleep(c.wait > 5 ? 4000 : 500);
    return JSON.stringify(us.length === 1 ? PLANS : c.keep ? Object.assign({ pick: 1 }, TEACH) : TEACH);
  };
  const L = a.L(); await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); a.say('請你教我複變'); await sleep(6000);
  await sleep(c.wait * 1000); const m = us.length; a.say(c.say); await sleep(9000);
  const o = await L.evaluate(() => { const o = window.__mixOutline(); return { sj: o.sj, secs: o.secs, plans: o.plans && o.plans.length }; }), u = us.slice(m).join('\n');
  const ok = c.heard ? /這句可能聽錯/.test(u) && !!o.plans : c.keep ? !!o.secs && o.secs[0] === '實數' && !/這句可能聽錯/.test(u) : !o.secs && !o.plans;
  await a.close(); console.log((ok ? '通過' : '沒過') + '　' + c.n + (ok ? '' : '　' + JSON.stringify(o) + ' 聽錯提醒 ' + /這句可能聽錯/.test(u))); return ok;
}
(async () => { const ids = process.argv.slice(2).map(Number); let bad = 0; for (let i = 0; i < CASES.length; i++) if (!ids.length || ids.includes(i)) if (!await one(CASES[i])) bad++; process.exit(bad ? 1 : 0); })();
