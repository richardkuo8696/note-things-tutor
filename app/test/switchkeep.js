// 切換（學習／筆記／檔案）少做事之後，狀態還是要對：離開的頁晚點才通知、連按只留最後、語音上課離開要馬上停、玻璃要在。用法 node app/test/switchkeep.js
const { open, sleep } = require('./h.js');
(async () => {
  const a = await open({ quiet: 1, w: 1400, h: 836, dpr: 1, touch: true, ls: { nt_lqS: '0' }, ua: 'Mozilla/5.0 (Linux; Android 16; SM-X810) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Safari/537.36 NotesApp/1 NoteThings/2' }), T = a.pg.mainFrame(); await sleep(5000); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? '通過' : '不過', n, x); };
  const K = { L: '#seg button[data-m=L]', N: '#seg button[data-m=N]', F: '#bFolder' }, hit = k => T.evaluate(k => document.querySelector(k).click(), K[k]);
  const st = () => T.evaluate(() => { const q = id => document.getElementById(id), w = id => q(id).contentWindow, v = id => { const c = getComputedStyle(q(id)); return c.visibility + c.opacity; }; return { T: v('fT'), N: v('fN'), t: w('fT').document.documentElement.dataset.ntMode, n: w('fN').document.documentElement.dataset.ntMode, f: w('fN').__ntFiles.shown(), w: [w('fT').innerWidth, w('fN').innerWidth].join() }; });
  await hit('N'); await sleep(550); let s = await st(); ok('到筆記 0.55 秒已經全部顯示', s.N === 'visible1' && s.T === 'hidden0', JSON.stringify(s)); await sleep(2600); s = await st(); ok('離開的學習頁後來有收到', s.t === 'notes' && s.n === 'notes', s.t + ' ' + s.n);
  ok('筆記的玻璃有畫', await a.N().evaluate(() => document.documentElement.classList.contains('lqN')));
  await hit('F'); await sleep(1200); s = await st(); ok('檔案頁', s.f && s.N === 'visible1');
  await hit('L'); await sleep(3000); s = await st(); ok('回學習', s.T === 'visible1' && s.N === 'hidden0' && s.t === 'tutor' && s.n === 'tutor', s.t + ' ' + s.n);
  for (const k of 'NFLNFLNLFN') { await hit(k); await sleep(90); } await sleep(3000); s = await st(); ok('連按十次停在筆記', s.N === 'visible1' && s.T === 'hidden0' && !s.f && s.n === 'notes' && s.t === 'notes', JSON.stringify(s));
  await hit('L'); await sleep(1500); ok('語音上課時離開馬上通知', await T.evaluate(async () => { const w = document.getElementById('fT').contentWindow, o = w.__voiceOn; w.__voiceOn = () => true; let t = 0; const t0 = performance.now(); w.document.addEventListener('nt-mode', e => { if (e.detail === 'notes' && !t) t = performance.now() - t0; }); document.querySelector('#seg button[data-m=N]').click(); await new Promise(r => setTimeout(r, 350)); w.__voiceOn = o; return t > 0 && t < 300; }));
  await sleep(800); await T.evaluate(() => document.querySelector('#bSplit').click()); await sleep(2200); s = await st(); ok('並排兩頁都收到、寬度對', s.t === 'split' && s.n === 'split' && s.T === 'visible1' && s.N === 'visible1', JSON.stringify(s));
  await T.evaluate(() => document.querySelector('#bSplit').click()); await sleep(3000); s = await st(); ok('收起並排', s.T === 'visible1' && s.N === 'hidden0' && s.t === 'tutor', JSON.stringify(s));
  ok('沒有錯誤', !a.errs.length, a.errs.slice(0, 3).join(' | ')); await a.close(); console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
