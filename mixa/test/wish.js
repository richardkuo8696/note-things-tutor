/* 一個老師＋照他說的做（12/25 11:47 那堂課的原話）。假 AI，不花錢。node mixa/test/wish.js
   看：講完沒問問題不再請大腦想下一段、會自己接著教；「我知道了」「跳過」「直接教我」有排在大綱前面、會換節；沒說快慢不會被設成慢；兩次都沒過畫面不會空掉 */
const { open, sleep } = require('../../app/test/h');
(async () => { const a = await open({ quiet: 1, ls: { mic_sv: '0', mixa_arch: '1' } }), C = { brain: 0, draw: [], warm: 0 }; let n = 0, to = 0, nofig = false;
  a.st.claude = async (b, k) => { const s = JSON.stringify(b.system || ''), u = JSON.stringify(b.messages);
    if (/家教白板的畫圖員/.test(s)) { if (b.max_tokens === 0) return ''; await sleep(600); if (nofig) return '{"show":{"f9":{"kind":"nope"}}}'; const id = (u.match(/【(f\d+)：(?:新的圖|接著改)/g) || []).map(x => x.match(/f\d+/)[0]); return /接著改/.test(u) ? '{"mark":[],"focus":[]}' : JSON.stringify({ show: Object.fromEntries(id.map(x => [x, { kind: 'steps', items: ['甲', '乙'], hl: 0 }])) }); }
    if (/只記錄，不教課/.test(s)) return JSON.stringify({ got: [1, 2, 3, 4, 5], can: [], sec_done: false });
    if (/這次不用上課/.test(u)) return JSON.stringify({ list: [['分力', ['甲一', '甲二', '甲三']], ['內積', ['乙一', '乙二']], ['切小段', ['丙一', '丙二']], ['參數', ['丁一', '丁二']]].map(x => ({ t: x[0], use: '', can: '會', k: x[1] })) });
    if (!/一對一語音家教，正在用說的上課，旁邊有一塊白板/.test(s)) { if ((b.tools || []).length > 1 && b.max_tokens > 0) { C.brain++; C.why = (C.why || []).concat((b.model || '') + ' ' + u.slice(-160)); } return null; }
    if (k === 'warm' || b.max_tokens === 0) { C.warm++; return ''; } n++; C.draw.push(u); await sleep(1200); const t = { title: '段' + n, pace: 'slow' }, P = { name: '甲', secs: ['分力', '內積', '切小段', '參數'] };
    if (n === 1) return JSON.stringify({ title: '路線', frames: [{ say: '先挑一條路。', see: { fig: '路線圖', want: '路線', have: '甲：一、二' } }], ask: '想走哪一條？', plans: [P, { name: '乙', secs: ['一', '二'] }] });
    const o = Object.assign(t, n === 2 ? { pick: 1 } : {}, to && /他這句是要求/.test(u) ? { to } : {}, { frames: [{ say: '第' + n + '段，我們看這一步怎麼來的，這裡講得完整一點。', see: { fig: '圖' + (n % 2), want: '看到這一步', have: '甲、乙' } }, { say: '接著在同一張圖上，指出現在講的地方。', see: { fig: '圖' + (n % 2), want: '指出乙', have: '乙' } }] }); if (/他這句是要求/.test(u)) to = 0; return JSON.stringify(o); };
  await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000); const out = [], bad = [], want = (x, m) => { if (!x) bad.push(m); };
  const st = () => a.L().evaluate(() => { const o = __mixOutline(); return { cur: o.cur, pts: (o.pts || []).map(p => p.st).join('') }; });
  const turn = async (q, w, t) => { to = t || 0; const c = n, i = C.draw.length; a.say(q); await sleep(w); const s = await st(); out.push(q + '：Sonnet ' + (n - c) + ' 次，現在第 ' + (s.cur + 1) + ' 節 ' + s.pts); return { u: C.draw[i] || '', s }; };
  await turn('我想學向量微積分', 5000); await turn('第一條', 14000); want(n >= 3, '沒問問題時沒有自己接著教（' + n + '）');
  let r = await turn('內積我知道是什麼了', 5000, 3); want(/他這句是要求/.test(r.u), '「我知道了」沒有排前面'); want(r.s.cur === 2, '沒換到第 3 節：' + r.s.cur);
  r = await turn('請直接教我積分了', 5000, 4); want(/他這句是要求/.test(r.u), '「直接教我」沒有排前面'); want(r.s.cur === 3, '沒換到第 4 節：' + r.s.cur);
  r = await turn('這裡我聽不懂', 4500); want(!/他這句是要求/.test(r.u), '「聽不懂」被當成要跳過');
  r = await turn('會了', 5000); want(r.u, '「會了」沒有直接交給老師');
  nofig = true; r = await turn('那換一個例子看看', 7000); const p = await a.L().evaluate(() => { const f = [...document.querySelectorAll('iframe')].map(x => { try { return x.contentWindow.SB ? x.contentDocument.body.innerText.trim() : ''; } catch (e) { return ''; } }).join(''); return f; }); want(p.length > 2, '兩次都沒過，畫面空了');
  const lg = await a.L().evaluate(() => ({ f: __mixFig(), l: __triLog.lines.filter(x => /挑圖|同一個老師|換到第|學生要慢|接著教|不等圖|大腦/.test(x)) })); console.log(out.join('\n')); console.log(lg.l.map(x => x.slice(0, 130)).join('\n')); console.log(JSON.stringify(lg.f), '大腦', C.brain, C.why || '', '暖', C.warm);
  want(C.brain === 0, '還有請大腦 ' + C.brain + ' 次'); want(!lg.l.some(x => /學生要慢/.test(x)), '他沒說慢卻變慢'); want(!lg.f.why.some(x => /沒有 show/.test(x)), '只有 mark 還是被退回'); want(!a.errs.length, a.errs.join());
  console.log(bad.length ? '有問題：\n' + bad.join('\n') : '全部通過'); if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(C.draw)); await a.close(); process.exit(bad.length ? 1 : 0); })();
