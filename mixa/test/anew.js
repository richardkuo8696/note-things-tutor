/* 說從頭、從零、打地基，就真的從頭教：不能再把「教過的不要重教」「不要重講」交給老師（12/26）。
   node mixa/test/anew.js [情況編號…]。全部是假 AI */
const { open, sleep } = require('../../app/test/h');
const LES = { title: '虛數 i', frames: [{ say: '平方等於負一的數，我們叫它 i。', show: { a: { kind: 'card', title: '虛數 i', text: 'i² = −1' } } }, { say: '橫的放實部，直的放虛部，就是複數平面。', show: { b: { kind: 'card', title: '複數平面', text: '1+i' } } }], ask: '那 2 加 3i 在哪裡？' };
const OLD = /已經講過（|不要重講|教過的不要重教|不要從頭重教|上次在這個標籤上課|畫面上剛才已經畫過/;
const CASES = [
  { n: '重新上課說從打地基開始', stop: true, say: '請你教我複變函數，我要從打地基的方式', anew: true },
  { n: '同一堂說從零開始教', say: '你從零開始教我好不好', anew: true },
  { n: '只說這題從頭算，不算從頭學', say: '這題從頭算一次給我看', anew: false },
];
async function one(c) {
  const a = await open({ quiet: 1, w: 1280, h: 800, ls: Object.assign({ mic_sv: '0' }, process.env.ARCH ? { mixa_arch: '1' } : {}) }), us = [];
  a.st.claude = async (b, k) => { if (k === 'h-topic') return JSON.stringify({ subject: '複變函數', title: '基礎', fixed: '' }); if (k !== 'sbdraw') return null; const t = b.messages.map(m => typeof m.content === 'string' ? m.content : m.content.map(x => x.text || '').join('\n')).join('\n'); if (/這是給老師看的上課台階/.test(t)) return '{}'; us.push(t); return JSON.stringify(us.length === 2 && c.anew ? Object.assign({ plans: [{ name: '從零開始', secs: ['實數是什麼', '不夠用的地方', '虛數 i'] }], pick: 1 }, LES) : LES); };
  const L = a.L(), btn = () => L.evaluate(() => document.querySelector('#vbtn').click()); await btn(); await sleep(2500); a.say('教我複變函數，直接教'); await sleep(12000);
  if (c.stop) { await btn(); await sleep(3000); await btn(); await sleep(3000); }
  const m = us.length; a.say(c.say); await sleep(9000); const u = us[us.length - 1] || '', o = await L.evaluate(() => { const o = window.__mixOutline(); return o.secs; });
  const fr = /【學生要從頭學】/.test(u), old = (u.match(OLD) || [''])[0];
  const ok = us.length > m && (c.anew ? fr && !old && !!o && o.length === 3 : !fr && !!old);
  await a.close(); console.log((ok ? '通過' : '沒過') + '　' + c.n + (ok ? '' : '　請求 ' + (us.length - m) + '，從頭 ' + fr + '，舊進度「' + old + '」，大綱 ' + JSON.stringify(o))); return ok;
}
(async () => { const ids = process.argv.slice(2).map(Number); let bad = 0; for (let i = 0; i < CASES.length; i++) if (!ids.length || ids.includes(i)) if (!await one(CASES[i])) bad++; process.exit(bad ? 1 : 0); })();
