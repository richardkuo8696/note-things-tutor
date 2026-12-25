/* 話和圖對得上（12/25 12:20 那堂課的原題）。假 AI，不花錢。node mixa/test/sync.js [截圖資料夾]
   看：老師要指的 dt、2t dt 這種圖上沒位置的式子，會出現在旁邊、跟著講到哪多一行；不白重挑；{=算式} 不誤判；老師先教到後面時進度跟上；收圖時旁邊也收 */
const { open, sleep } = require('../../app/test/h');
const LI = { kind: 'line_integral', F: ['1', '1'], r: ['t', 't^2'], t: [0, 1] };
(async () => { const a = await open({ quiet: 1, w: 1440, h: 860, ls: { mic_sv: '0', mixa_arch: '1' } }), bad = [], want = (x, m) => { if (!x) bad.push(m); }; let n = 0;
  a.st.claude = async (b, k) => { const s = JSON.stringify(b.system || ''), u = JSON.stringify(b.messages);
    if (/家教白板的畫圖員/.test(s)) { if (b.max_tokens === 0) return ''; await sleep(500); const id = (u.match(/【(f\d+)：(?:新的圖|接著改)/g) || []).map(x => x.match(/f\d+/)[0]), p = /平方表/.test(u.slice(-600)) ? { kind: 'table', head: ['x', 'x²'], rows: [['1.4', '{=1.4^2|2}'], ['1.41', '{=1.41^2|4}']] } : /逼近/.test(u.slice(-600)) ? { kind: 'numline', range: [1, 2], points: [{ at: 1.4, label: '1.4' }, { at: 1.41, label: '1.41' }] } : LI; return JSON.stringify({ show: Object.fromEntries(id.map(x => [x, p])), at: { 1: '-', 2: '+2t dt', 3: '-' } }); }
    if (/只記錄，不教課/.test(s)) return JSON.stringify(n >= 3 ? { got: [], can: [], sec_done: false, at: 3 } : { got: [1], can: [], sec_done: false, at: 1 });
    if (/這次不用上課/.test(u)) return JSON.stringify({ list: ['分力', '內積', '切小段', '參數'].map(x => ({ t: x, use: '', can: '會', k: [x + '一', x + '二'] })) });
    if (!/一對一語音家教，正在用說的上課，旁邊有一塊白板/.test(s) || k === 'warm' || b.max_tokens === 0) return null; n++; await sleep(500);
    if (n === 1) return JSON.stringify({ title: '線積分', plans: [{ name: '甲', secs: ['分力', '內積', '切小段', '參數'] }], pick: 1, frames: [{ say: '我們從分力開始看。', see: { fig: '路', want: '線積分', have: 'F=(1,1)、r=(t,t^2)、t 從 0 到 1' } }] });
    if (n === 2) return JSON.stringify({ title: '算一次', frames: [{ say: '好，直接算。每一小步往右走 dt，往上走二 t dt。', see: { fig: '曲線', want: '線積分：曲線上的一小步', have: 'F=(1,1)、r=(t,t^2)、t 從 0 到 1', must: ['dt', '2t dt'] } }, { say: '跟力做內積，就是一加二 t，再乘 dt。', see: { fig: '曲線', want: '線積分：內積', have: 'F=(1,1)、r=(t,t^2)、t 從 0 到 1', must: ['(1+2t) dt'] } }, { say: '從零積到一，t 加 t 平方，答案是二。', see: { fig: '曲線', want: '線積分：加總', have: 'F=(1,1)、r=(t,t^2)、t 從 0 到 1', must: ['∫₀¹ (1+2t) dt', 't + t² = 2'] } }], ask: '換成直線會一樣嗎？', key: '一樣' });
    return JSON.stringify({ title: '根號二', frames: [{ say: '我們看怎麼逼近根號二。', see: { fig: '逼近數線', want: '數列逼近', have: '1.4、1.41', must: ['1.4', 'x^2 = 2', '√2'] } }, { say: '一點四平方是一點九六。', see: { fig: '平方表', want: '平方表', have: '1.4、1.41 的平方', must: ['1.96', '1.9881'] } }], ask: '下一個是多少？', key: '1.414' }); };
  await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000);
  const snap = async (t) => { if (process.argv[2]) await a.sh(process.argv[2] + '/' + t + '.png'); }, txt = () => a.L().evaluate(() => [...document.querySelectorAll('iframe')].map(x => { try { return x.contentWindow.SB ? x.contentDocument.body.textContent.replace(/\s+/g, '') : ''; } catch (e) { return ''; } }).join(''));
  a.say('我想學線積分'); for (let i = 0; i < 16; i++) { await sleep(1000); if (i > 4 && i % 2) await snap('a' + String(i).padStart(2, '0')); }
  a.say('教我用數列逼近根號二'); await sleep(5200); await snap('b1'); await sleep(5000); await snap('b2');
  const r = await a.L().evaluate(() => ({ f: __mixFig(), cur: __mixOutline().cur, l: __triLog.lines.filter(x => /挑圖|進度|大綱|話圖|旁邊/.test(x)) })); console.log(r.l.map(x => x.slice(0, 150)).join('\n')); console.log(JSON.stringify(r.f), '第', r.cur + 1, '節');
  want(r.f.re === 0, '還在重挑 ' + r.f.re); want(r.l.some(x => /放在旁邊：.*2t dt/.test(x)), '2t dt 沒放上去'); want(!r.l.some(x => /放在旁邊：.*1\.96/.test(x)), '{=} 被誤判'); want(r.cur === 2, '進度沒跟到第 3 節：' + (r.cur + 1)); want(!a.errs.length, a.errs.join());
  console.log(bad.length ? '有問題：\n' + bad.join('\n') : '全部通過'); await a.close(); process.exit(bad.length ? 1 : 0); })();
