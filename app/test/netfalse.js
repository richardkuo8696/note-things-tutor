// 網路是好的就不可以說「網路斷了」；真的斷線要說，接回來要自己收掉。node app/test/netfalse.js [情境…]（約 3 分鐘；DEV=ph 測手機）
const { open, sleep } = require('./h'), S = require('./scenes');
const NET = /網路|連線|接回來/;
/* 記下畫面上真的出現過的提示：學習頁的卡、語音鍵上方的小字、筆記頁的橫條 */
const WATCH = `(() => { window.__seen = []; let last = {}; setInterval(() => { for (const q of ['#lnTell.on', '#ntTell.on', '#triThink.on']) { const e = document.querySelector(q), t = e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; if (t && t !== last[q]) window.__seen.push(t); last[q] = t; } }, 60); })()`;
const seen = async a => (await Promise.all(a.pg.frames().map(f => f.evaluate(() => window.__seen || []).catch(() => [])))).flat().filter(t => NET.test(t));
const flap = (a, on) => Promise.all(a.pg.frames().map(f => f.evaluate(on => { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => on }); dispatchEvent(new Event(on ? 'online' : 'offline')); }, on).catch(() => {})));
const ask = '為什麼是七公尺';
const C = {
  /* 網路是好的 */
  reset: { t: '一個請求的連線被重設', f: async a => { a.st.cut = 1; a.say(ask); await sleep(6000); } },
  tts: { t: '念稿服務退回一句', f: async a => { a.st.ttsFail = 1; a.say(ask); await sleep(7000); } },
  asr: { t: '聽寫連線被伺服器關掉，1.5 秒接回', f: async a => { a.st.slowWs = 1500; await a.dropAsr(1011); await sleep(6000); } },
  cancel: { t: '老師正在想時又開口，取消前一個請求', f: async a => { for (const t of ['為什麼', '為什麼是七', '為什麼是七公尺']) { a.say(t, false); await sleep(700); } a.say(ask); await sleep(300); a.say('等一下，換一題'); await sleep(6000); } },
  slow: { t: '伺服器回得很慢', f: async a => { a.st.delay = 8; a.say(ask); await sleep(9000); } },
  flap: { t: '裝置誤報沒有網路（課中）', f: async a => { await flap(a, false); await sleep(5000); await flap(a, true); await sleep(500); } },
  flapHome: { t: '裝置一直誤報沒有網路，照樣能按語音鍵', home: 1, f: async a => { await flap(a, false); await sleep(2500); await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(3000); if (!a.say('你好')) throw Error('按了語音鍵沒有開始聽'); } },
  /* 真的斷線 */
  off: { t: '真的斷線再接回', real: 1, f: async a => { await a.online(false); a.say(ask); await sleep(4000); if (!(await seen(a)).length) throw Error('斷線四秒了還沒說'); await a.online(true); await sleep(6000); const on = await a.L().evaluate(() => (document.querySelector('#lnTell.on') || {}).innerText || ''); if (NET.test(on)) throw Error('接回來了提示還在：' + on); } },
  lost: { t: '網卡說有網路，其實不通', real: 1, f: async a => { a.st.offline = true; a.say(ask); await sleep(5000); a.st.offline = false; await sleep(5000); } }
};
(async () => { const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(C); let bad = 0;
  for (const k of ids) { const c = C[k]; let a; try { a = await open({ init: WATCH, ...(process.env.DEV ? S.DEV[process.env.DEV] : {}) }); if (!c.home) await S.lesson.go(a); await c.f(a); const s = await seen(a); if (c.real ? !s.length : s.length) throw Error(c.real ? '沒有提示' : '誤報：' + JSON.stringify(s)); if (a.errs.length) throw Error('頁面錯誤 ' + a.errs[0]); console.log('過', k, c.t, s.join('｜')); } catch (e) { bad++; console.log('不過', k, c.t, e.message.slice(0, 300)); }
    if (a && process.env.OUT) await a.sh(process.env.OUT + '/' + k + '.png'); if (a) await a.close(); }
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0); })();
