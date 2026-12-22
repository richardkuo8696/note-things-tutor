// 插話與雜音回歸：老師正在講的時候咳嗽、附和、插話、暫停、改音量、結束，該接著講的接著講、該回答的馬上回答。不用金鑰。
// node app/test/barge.js [情境…]（全部約 4 分鐘；可以分幾個情境同時開）
const { open, sleep } = require('./h');
const LES = { title: '自由落體', plans: [{ name: '一條路', secs: ['觀察', '公式', '算一題'] }], pick: 1, frames: [
  { say: '我們先看一顆球，從很高的地方放手，它越掉越快。', show: { a: { kind: 'steps', items: ['放手', '變快', '落地'] } } },
  { say: '為什麼會越來越快呢？因為重力一直在拉它，速度每秒都增加，這樣不對的想法是球等速掉下來。', show: { b: { kind: 'bars', items: [{ label: '1 秒', v: 9.8 }, { label: '2 秒', v: 19.6 }] } } },
  { say: '所以掉落的距離跟時間的平方成正比，時間變兩倍，距離就變四倍，這是最重要的一句。', show: { c: { kind: 'formula', tex: 'h=\\frac12 gt^2' } } }], ask: '時間變三倍，距離變幾倍？' };
const st = a => a.L().evaluate(() => { const L = window.__triLive; if (!L) return null; const n = L.playingNar && L.playingNar(L.turn); return { play: L.playEnd - performance.now(), held: !!L.held, cur: n ? n.cur : null }; });
const cut = a => a.L().evaluate(() => { window.__triLive.vadCut(.05, .01); }), log = a => a.L().evaluate(() => window.__triLog.lines.slice()).catch(() => []);
const say = async (a, t) => { a.say(t, false); await sleep(200); a.say(t); }, brk = t => async a => { await cut(a); await sleep(500); await say(a, t); };
const quiet = async a => { for (let i = 0; i < 80; i++) { await sleep(300); const s = await st(a); if (!s || s.play < -800) return; } };
/* 期望：接＝接著講、沒叫 AI；答＝1.5 秒內把這句交給老師；停＝不再出聲；關＝整個結束 */
const T = {
  咳嗽: ['接', cut], 嗯: ['接', brk('嗯')], 大聲一點: ['接', brk('大聲一點')], 連咳三次: ['接', async a => { for (let i = 0; i < 3; i++) { await cut(a); await sleep(2300); } }],
  為什麼: ['答', brk('為什麼')], 不對: ['答', brk('不對')], 看不懂: ['答', brk('看不懂')], 問問題: ['答', brk('那空氣阻力呢')],
  咳完再問: ['答', async a => { await cut(a); await sleep(3000); await brk('平方是什麼意思')(a); }],
  回答音量變大: ['答', async a => { await quiet(a); await say(a, '音量變大'); }], 念到問題時咳嗽: ['答', async a => { for (let i = 0; i < 80; i++) { await sleep(150); const s = await st(a); if (s.play < 1500) break; } await cut(a); await sleep(5000); await say(a, '九倍'); }],
  等一下: ['停', brk('等一下')], 暫停: ['停', brk('暫停')], 停住時結束: ['關', async a => { await cut(a); await sleep(400); await a.L().evaluate(() => window.__qstop()); }]
};
(async () => { const want = process.argv.slice(2); let bad = 0;
  for (const k of Object.keys(T)) { if (want.length && !want.includes(k)) continue; let a, why = '';
    try { let n = 0; a = await open({}); a.st.claude = async (b, kk) => kk === 'sbdraw' && !n++ ? JSON.stringify(LES) : null;
      await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); a.say('我想學自由落體'); for (let i = 0; i < 80; i++) { await sleep(250); const s = await st(a); if (s && s.cur === 1) break; } await sleep(2500);
      const c0 = a.calls.length, L0 = (await log(a)).length; await T[k][1](a); await sleep(1500);
      const draw = a.calls.slice(c0).filter(c => /sbdraw|brain/.test(c.k)).length, stu = (await log(a)).slice(L0).some(x => /\[學生\]/.test(x)), s = await st(a), e = T[k][0];
      if (e === '接') { await sleep(1500); const s2 = await st(a); if (draw) why = '叫了 AI'; else if (!s2 || s2.held || s2.play < 200) why = '沒有接著講 ' + JSON.stringify(s2); }
      else if (e === '答') { if (!stu || !draw) why = '這句被忽略（學生 ' + stu + '、叫老師 ' + draw + '）'; }
      else if (e === '停') { if (draw || !s || s.play > 0) why = '沒有停 ' + JSON.stringify(s); }
      else if (s && s.play > 0) why = '結束後還在講';
      if (a.errs.length) why += ' 錯誤 ' + a.errs[0]; } catch (e) { why = '掛掉 ' + e.message.slice(0, 200); }
    if (a) await a.close(); if (why) bad++; console.log(why ? '不過' : '過', k, why); }
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0); })();
