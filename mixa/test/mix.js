/* 混合測試版（mix.html）：Sonnet 只在背後備課和排步驟，用短說明；講課都是 Haiku、不先想，要算的由 Sonnet 背後算；換科目不替舊大綱備課。node mix.js */
const { open, sleep } = require('../../app/test/h');
(async () => {
  const a = await open({ quiet: 1, ls: { mic_sv: '0' }, init: "try{sessionStorage.setItem('mixa_save','1');sessionStorage.setItem('mixa_haiku','1');sessionStorage.setItem('mixa_hmix','1');}catch(e){}" });
  let bad = 0; const R = [], ok = (n, v, x) => { if (!v) bad++; console.log(v ? '過' : '錯', n, v ? '' : x ?? ''); };
  const SEC = ['串聯 RLC 接線', '三種阻尼', '改 R 會怎樣'], seg = (say, x) => JSON.stringify(Object.assign({ title: 'RLC', frames: [{ say, show: { b: { kind: 'card', term: '阻尼', def: say } } }] }, x));
  const STEPS = { list: SEC.map(t => ({ fig: 'circuit', why: '為什麼會這樣？', k: [{ t: t + '甲', new: [t], from: '', gap: '' }, { t: t + '乙', new: [], from: '', gap: '' }] })), got: [] };
  const NOTE = { must: ['電流只有一條路'], ex: 'R=10、L=10m、C=1µ → 阻尼比 0.05 → 峰值 18.5 伏特', figs: [{ for: '接線', panel: { kind: 'circuit', src: 'V1 in 0 10V\nR1 in a 10\nL1 a out 10mH\nC1 out 0 1uF' } }], qs: [{ q: '為什麼電壓會衝過 10 伏特？', a: '電感不讓電流馬上停' }], trap: ['以為停在 10'], deep: '能量來回' };
  const Q = [seg('先選路線。', { ask: '走哪一條？', plans: [{ name: '先看接線', secs: SEC }, { name: '總覽', secs: SEC.slice(0, 2) }] }), seg('接成一圈。', { pick: 1, qt: 'why', ask: '為什麼電流一樣大？' }), seg('對，只有一條路。', { qt: 'if', ask: '剪斷會怎樣？' }), seg('峰值是 18.5。', { qt: 'why', ask: '為什麼會衝過頭？' }), seg('電阻越大，衝得越少。', { qt: 'do', ask: '要看數字嗎？' }), seg('峰值約 11.6。', { qt: 'why', ask: '為什麼變小？' }), seg('好，換經濟學。', { ask: '想從哪裡開始？' })]; let i = 0;
  a.st.claude = async (b, k) => { const u = b.messages.map(m => typeof m.content === 'string' ? m.content : m.content.map(x => x.text || '').join('')).join('\n'), sys = (Array.isArray(b.system) ? b.system.map(x => x.text) : [String(b.system || '')]).join('\n'); R.push({ k, u, sys, b, i });
    if (k === 'h-topic') return JSON.stringify(/經濟/.test(u) ? { subject: '經濟學', title: '供需', fixed: '' } : { subject: '電路學', title: 'RLC', fixed: '' });
    if (/只輸出一個 JSON 物件：\{"list"/.test(u)) return JSON.stringify(STEPS); if (/你在背後替一位/.test(sys)) return '阻尼比 0.5 → 峰值約 11.6 伏特'; if (/課前備課/.test(u)) return JSON.stringify(NOTE); if (k === 'sbdraw') return Q[Math.min(i++, Q.length - 1)]; return null; };
  const teach = () => R.filter(x => x.k === 'sbdraw' && !/只輸出一個 JSON 物件/.test(x.u)), big = () => R.filter(x => /sonnet/.test(x.b.model));
  await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000); let nEco = 0;
  for (const t of ['我想學電路學', '第一條', '因為只有一條路可以走', '為什麼是 18.5 伏特', '電阻改成 100 歐姆，峰值是多少', '好', '換教我經濟學']) { if (/經濟/.test(t)) nEco = R.length; const n = teach().length, t0 = Date.now(); a.say(t, true); while (teach().length === n && Date.now() - t0 < 9000) await sleep(80); await sleep(5200); }
  const C = R.filter(x => /你在背後替一位/.test(x.sys)), D = teach(), log = await a.L().evaluate(() => window.__triLog.lines.join('\n')), off = x => (x.b.thinking || {}).type === 'disabled';
  ok('講課都是 Haiku', D.length >= 5 && D.every(x => x.b.model === 'claude-haiku-5-5'), D.map(x => x.b.model));
  ok('講課不先想', off(D[1]) && off(D[2]), JSON.stringify(D.map(x => x.b.thinking))); ok('每一段都不先想', D.every(off), D.map(off)); ok('筆記有的數字不另外算', C.length === 1 && /100 歐姆/.test(C[0].u), C.map(x => x.u.slice(-60))); ok('算好的下一段有給', /剛在背後算好的】[\s\S]*11\.6/.test(D[5].u), D[5].u.slice(-500));
  ok('有請 Sonnet 備課和排步驟', big().some(x => /課前備課/.test(x.u)) && big().some(x => /"list"/.test(x.u)), big().length); ok('Sonnet 只備課、排步驟、算數字', big().every(x => /課前備課|"list"|學生問：/.test(x.u)), big().map(x => x.u.slice(0, 80)).join('|'));
  ok('Sonnet 用短說明', big().every(x => x.sys.length < 9000), big().map(x => x.sys.length).join('、')); ok('Sonnet 同一節不重備', new Set(big().filter(x => /課前備課/.test(x.u)).map(x => x.u.match(/現在替第 \d+ 節/)[0])).size === big().filter(x => /課前備課/.test(x.u)).length, big().map(x => (x.u.match(/現在替第 \d+ 節/) || [''])[0]).join());
  ok('換科目後不再替舊大綱備課', !R.slice(nEco).some(x => /課前備課/.test(x.u) && SEC.some(s => x.u.includes('節「' + s + '」備課')) && x.i >= 7), R.slice(nEco).filter(x => /課前備課/.test(x.u)).length);
  ok('備課筆記和題目有給 Haiku', /峰值 18\.5 伏特/.test(D[2].u) && /為什麼電壓會衝過 10 伏特/.test(D[2].u), D[2].u.slice(-600));
  console.log('Sonnet 次數', big().length, '說明＋內容字數', big().map(x => x.sys.length + x.u.length).join('、')); ok('沒有出錯', !/出錯|載入失敗|沒備好|沒排成/.test(log), log.split('\n').filter(x => /出錯|沒備好|沒排成/.test(x)).join('\n')); ok('頁面沒有錯', !a.errs.length, a.errs.join(';').slice(0, 300));
  await a.b.close(); console.log(bad ? bad + ' 項錯' : '全過'); process.exit(bad ? 1 : 0);
})();
