// 60 分鐘等級的長課（加速）：連續 N 題，每 10 題印記憶體、節點、計時器、每題的主執行緒時間，看有沒有越跑越多。
// N=60 node app/test/hour.js（約 5 分鐘，不用金鑰）
const { open, sleep } = require('./h'), S = require('./scenes'), L = require('./long');
(async () => {
  const N = +process.env.N || 60; let i = -1;
  const a = await open({ ...S.DEV.tl, ls: {}, init: () => {
    /* 算每一頁還活著的計時器、還沒結束的 rAF、開著的音訊 */
    const T = window.__TM = { iv: new Set(), to: new Set(), ac: 0, ls: 0 }, si = setInterval, ci = clearInterval, st = setTimeout, ct = clearTimeout;
    window.setInterval = (f, ...r) => { const id = si(f, ...r); T.iv.add(id); return id; }; window.clearInterval = id => { T.iv.delete(id); ci(id); };
    window.setTimeout = (f, ms, ...r) => { const id = st((...x) => { T.to.delete(id); typeof f === 'function' ? f(...x) : 0; }, ms, ...r); T.to.add(id); return id; }; window.clearTimeout = id => { T.to.delete(id); ct(id); };
    const al = EventTarget.prototype.addEventListener, rl = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (...x) { if (this === window || this === document) T.ls++; return al.apply(this, x); }; EventTarget.prototype.removeEventListener = function (...x) { if (this === window || this === document) T.ls--; return rl.apply(this, x); };
  } });
  a.st.claude = async (bd, k) => { const t = L[Math.max(0, i) % L.length]; if (k === 'brain') { const m = bd.messages[bd.messages.length - 1]; if (/tool_result/.test(JSON.stringify(m.content))) return ' '; return { show: t[1] + '：學生說「' + t[0] + '」' }; } if (k !== 'sbdraw') return null;
    return JSON.stringify({ title: t[1] + ' ' + i, pick: 1, frames: t[2].map(f => ({ say: f[0].slice(0, 8), show: f[1] })), ask: '好嗎？' }); };
  const c = await a.ctx.newCDPSession(a.pg); await c.send('Performance.enable'); await c.send('HeapProfiler.enable');
  await a.L().evaluate(() => { window.__fr = []; let l = performance.now(); (function f(t) { __fr.push(t - l); l = t; requestAnimationFrame(f); })(l); document.querySelector('#vbtn').click(); }); await sleep(2500);
  const M = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); let m0 = await M(), t0 = Date.now(), got = 0;
  for (i = 0; i < N; i++) {
    const n = a.calls.filter(x => x.k === 'sbdraw').length; a.say(L[i % L.length][0] + (i >= L.length ? '，再講一次' : ''));
    for (let k = 0; k < 24 && a.calls.filter(x => x.k === 'sbdraw').length === n; k++) await sleep(250); if (a.calls.filter(x => x.k === 'sbdraw').length > n) got++;
    for (let k = 0; k < 16; k++) { await sleep(250); if (k > 6 && await a.L().evaluate(() => { const q = window.__triLive; return !!q && !q.playing(); })) break; }
    if (i % 10 === 9) {
      const m1 = await M(), w = (Date.now() - t0) / 1e3; await c.send('HeapProfiler.collectGarbage'); const g = await M();
      const fr = await a.L().evaluate(() => { const s = __fr.splice(0).sort((x, y) => x - y); return [Math.round(s[s.length >> 1]), Math.round(s[Math.floor(s.length * .99)]), Math.round(s[s.length - 1])]; });
      const tm = []; for (const f of a.pg.frames()) tm.push(await f.evaluate(() => (location.pathname.split('/').pop().slice(0, 9)) + ' ' + __TM.iv.size + '/' + __TM.to.size + '/' + __TM.ls).catch(() => ''));
      console.log(i + 1, '題 出圖', got, '｜記憶體', (g.JSHeapUsedSize / 1e6).toFixed(1) + 'MB 節點', g.Nodes, '監聽', g.JSEventListeners, '｜每秒主執行緒', Math.round((m1.TaskDuration - m0.TaskDuration) * 1e3 / w), 'ms 樣式', Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1e3 / w), '程式', Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1e3 / w), '｜每格 中位/99%/最長', fr.join('/'), '｜重複計時/單次計時/全域監聽', tm.filter(Boolean).join('、'));
      m0 = await M(); t0 = Date.now(); }
  }
  if (a.errs.length) console.log('錯誤', a.errs.slice(0, 5)); await a.close(); process.exit();
})();
