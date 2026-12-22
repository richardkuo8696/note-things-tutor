// AI 呼叫次數回歸：同一個情境，叫 AI 的次數（依類別）不可以比正式版多。多叫就是多花錢，也常常代表迴圈空轉。
// 建基準：APP_ROOT=versions/official-1222 node app/test/calls.js base ；比對：node app/test/calls.js [情境…]
const { open, sleep } = require('./h'), S = require('./scenes'), fs = require('fs'), path = require('path');
const BASE = path.join(__dirname, 'calls-base.json'), click = (a, s) => a.L().evaluate(s => document.querySelector(s).click(), s);
const idle = async (a, max = 60) => { let n = 0; for (let k = 0; k < max && n < 3; k++) { await sleep(500); n = await a.L().evaluate(() => !!window.__triLive && !__triLive.playing()) ? n + 1 : 0; } };
const T = {
  開課: async a => { await S.lesson.go(a); await idle(a); },
  回答一題: async a => { await S.lesson.go(a); await idle(a); a.say('七公尺'); await sleep(3000); await idle(a); },
  老師只說話不畫圖: async a => { a.st.claude = async (b, k) => k === 'sbdraw' ? '不好意思，這題我用說的。' : k === 'brain' ? '這個我直接用說的就好。' : null; await S.lesson.go(a); await sleep(20000); },
  只說話不畫圖_安靜: a => T.老師只說話不畫圖(a),
  老師用工具畫圖: async a => { a.st.claude = async (b, k) => k === 'brain' ? (/tool_result/.test(JSON.stringify(b.messages.slice(-1))) ? ' ' : { show: '導數的意義' }) : null; await S.lesson.go(a); await idle(a); a.say('有'); await sleep(3000); await idle(a); },
  /* 要等第一格上了畫板才插話：還沒出圖就插話時，隨圖附的大綱跟著作廢，App 會另外問一次大綱（s-other 多 1），那是對的 */
  插話: async a => { await S.lesson.go(a); for (let i = 0; i < 160 && !await a.L().evaluate(() => __triLog.lines.some(x => /第一格上畫板/.test(x))).catch(() => 0); i++) await sleep(250); await sleep(500); a.say('等一下，為什麼是平方'); await sleep(3000); await idle(a); },
  沒人回答二十秒: async a => { await S.lesson.go(a); await idle(a); await sleep(20000); },
  打字上課: async a => { await S.text.go(a); await a.L().evaluate(() => { [...document.querySelectorAll('textarea,input')].find(e => e.checkVisibility() && e.offsetWidth > 80).focus(); }); await a.pg.keyboard.type('我想學導數'); await a.pg.keyboard.press('Enter'); await sleep(4000); await idle(a); await sleep(3000); }
};
/* 已知差異：這個情境在嗶嗶叫的假麥克風下，正式版當成一直有人講話，整段卡住不接著教，基準才只有 1 次大腦。升級版看人聲、會接著教。
   真正的比較看「只說話不畫圖_安靜」（正式版 7 次、升級版 3 次） */
const KNOWN = { 老師只說話不畫圖: { brain: 2 } };
/* 沒過時要看得出多叫的是哪一次：每次呼叫的時間、用途、學生最後一句，加上畫面紀錄最後 20 行和機器忙不忙 */
const lastU = b => { const m = (b.messages || []).filter(x => x.role === 'user').pop(), c = m && m.content; return String(typeof c === 'string' ? c : (c || []).map(x => x.text || (x.type === 'tool_result' ? '（工具結果）' + JSON.stringify(x.content || '').slice(0, 60) : '')).join(' ')).replace(/\s+/g, ' ').slice(-110); };
const detail = async a => { const L = await a.L().evaluate(() => window.__triLog ? window.__triLog.lines.slice(-20).map(x => typeof x === 'string' ? x : JSON.stringify(x)) : []).catch(() => []); return '   呼叫：\n' + a.calls.map(c => `     ${c.t.toFixed(1)} 秒 ${c.k} ${/haiku/.test(c.model) ? 'H' : 'S'} …${lastU(c.bd)}`).join('\n') + '\n   紀錄最後 20 行：\n     ' + L.join('\n     ') + '\n   機器負載 ' + require('os').loadavg()[0].toFixed(1); };
(async () => {
  const mk = process.argv[2] === 'base', want = process.argv.slice(2).filter(x => x !== 'base'), base = mk ? {} : JSON.parse(fs.readFileSync(BASE)); let bad = 0; const fails = [];
  for (const k of Object.keys(T)) { if (want.length && !want.includes(k)) continue; let a, note = ''; const r = {};
    try { a = await open({ quiet: /安靜/.test(k) }); await T[k](a); for (const c of a.calls) r[c.k] = (r[c.k] || 0) + 1; note = await detail(a); } catch (e) { console.log('不過', k, e.message.slice(0, 200)); bad++; }
    const errs = a ? a.errs : []; if (a) await a.close(); if (mk) { base[k] = r; console.log(k, JSON.stringify(r)); continue; }
    const more = Object.keys(r).filter(x => r[x] > Math.max((base[k] || {})[x] || 0, (KNOWN[k] || {})[x] || 0)); if (more.length || errs.length) bad++;
    console.log(more.length || errs.length ? '不過' : '過', k, JSON.stringify(r), '正式版', JSON.stringify(base[k]), more.length ? '變多：' + more.join('、') : Object.keys(r).some(x => r[x] > ((base[k] || {})[x] || 0)) ? '（已知差異，看檔案裡的說明）' : '', errs[0] || ''); if (more.length || errs.length) { console.log(note); fails.push(k + ' 變多：' + more.join('、') + ' ' + (errs[0] || '') + '\n' + note); } }
  if (mk) fs.writeFileSync(BASE, JSON.stringify(base, null, 1)); else { if (fails.length) { const f = path.join(require('os').tmpdir(), 'nt-calls-fail-' + Date.now() + '.txt'); fs.writeFileSync(f, fails.join('\n\n')); console.log('詳細紀錄 ' + f); } console.log(bad ? bad + ' 項不過：' + fails.map(x => x.split('\n')[0]).join('；') : '全部通過'); } process.exit(bad ? 1 : 0); })();
