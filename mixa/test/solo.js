/* Haiku 全包版（haiku.html）：假 AI 走一堂課，看生產線有沒有照順序跑、備好的教案有沒有真的拿來上課、有沒有偷用別的模型。
   node mixa/test/solo.js */
const { open, sleep } = require('../../app/test/h'), J = JSON.stringify;
const SEC = ['電路接線', '電荷守恆', '電阻發熱', '過阻尼'], card = t => ({ kind: 'card', term: t, def: t + '的意思' });
const pack = (s, tag, x) => J(Object.assign({ facts: [{ n: '主題', v: s }], beats: [0, 1].map(i => ({ goal: s + (i ? '乙' : '甲'), core: [tag + s + (i ? '第二段開頭' : '第一段開頭') + '在這裡。', '接著看它怎麼變。', '所以就是這樣。'], fig: { p: card(s + (i ? '乙' : '甲')) }, move: [null, { p: { def: '變了' } }, { p: { def: '又變了' } }], calc: [], ...(i ? { ask: '為什麼' + s + '會這樣？', qt: 'why', pt: s, key: ['因為' + s], trap: '想反了' } : {}) })) }, x));
(async () => {
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? '過' : '錯', n, v ? '' : String(x ?? '').slice(0, 500)); }, R = [], V = [];
  const a = await open({ page: 'haiku.html', quiet: 1, wait: 6000, ls: { mic_sv: '0', mixa_lead_ms: '0', mixa_cont_ms: '1500' } }); const tp = a.tts.push.bind(a.tts); a.tts.push = x => { V.push(x); return tp(x); };
  let live = 0, judge = 0; const secOf = u => (u.match(/這一節：第 \d+ 節「([^」]+)」/) || [])[1] || '';
  a.st.claude = async (b, k) => { if (!b.messages) return null; const T = m => typeof m.content === 'string' ? m.content : m.content.map(x => x.text || '').join(''), u = b.messages.map(T).join('\n'), sys = (Array.isArray(b.system) ? b.system.map(x => x.text) : [String(b.system || '')]).join('\n'), e = { k, u, sys, b, t: Date.now(), img: b.messages.reduce((n, m) => n + (Array.isArray(m.content) ? m.content.filter(x => x.type === 'image').length : 0), 0) }; R.push(e);
    if (k === 'h-topic') return J({ subject: '電路學', title: '課', fixed: '' });
    const s = secOf(u), is = (n, r) => { e.k = n; e.s = s; return r; };
    if (/你是替老師查資料的助教/.test(sys)) return is('查證', '一、直接回答。\n二、事實'); if (/現在只寫「講稿」/.test(sys)) return is('講稿', '事實：' + s + '\n第 1 段\n' + '格0：這是講稿。\n'.repeat(30)); if (/你是很挑剔的總編輯/.test(sys)) return is('定稿', '要改的：無\n【定稿】\n第 1 段\n' + '格0：這是定稿。\n'.repeat(40));
    if (/把定稿的講稿變成畫面/.test(sys)) return is('畫圖', '分鏡…\n' + (/主圖自己畫/.test(u) ? '```json\n' + pack(s, '乙版') + '\n```' : pack(s, '甲版', { title: 'x' }))); if (/把一節課的畫面修到最好/.test(sys)) return is('修正', '```json\n' + pack(s, '修好') + '\n```');
    if (/改之前、改之後的截圖/.test(sys)) return is('複查', '【用】改之後\n【還要改】沒有'); if (/專門抓錯的觀眾/.test(sys)) return is('抓錯', '【選】乙\n【一定要改】\n1. 第1段第1格：字太小'); if (/你一次把它寫完/.test(sys)) return is('快速', pack(s, '快速'));
    if (/【這次的任務】\n你就是這位老師/.test(sys)) { e.k = 'talk'; const last = T(b.messages.filter(m => m.role === 'user').pop()), m = [...last.matchAll(/第 (\d+) 段「([^」]+)」：還沒教/g)][0]; if (!m) return J({ hear: '', j: 'none', do: 'live', frames: [{ say: '好，我們接著看。' }] }); const S = sys + last, c = (S.match(new RegExp('(修好|快速)' + m[2].slice(0, -1) + (m[2].endsWith('乙') ? '第二段開頭' : '第一段開頭') + '在這裡。')) || [])[0] || '沒有教案。'; e.src = c; return J({ hear: '他說好', j: /因為/.test(last) ? 'yes' : 'none', do: 'teach', n: +m[1], frames: [{ say: c, show: { p: '教案' } }, { say: '接著看它怎麼變。' }, { say: '所以就是這樣。' }], ask: '' }); }
    if (/只輸出一個 JSON 物件：\{"list"/.test(u)) return J({ list: SEC.map(t => ({ fig: 'x', why: '為什麼？', k: [{ t, new: [], from: '', gap: '' }] })), got: [] });
    if (k === 'sbdraw') { e.k = 'live'; live++; return live === 1 ? J({ title: '課', frames: [{ say: '先選一條路。', show: { b: card('路線') } }], ask: '你想走哪一條？', plans: [{ name: '從零開始', secs: SEC }, { name: '總覽', secs: SEC.slice(0, 2) }] }) : J({ title: '課', pick: live === 2 ? 1 : undefined, frames: [{ say: '現寫的第' + live + '段。', show: { b: card('現寫' + live) } }, { say: '再看仔細一點。', show: { c: card('看') } }] }); } return null; };
  const L = a.L(), log = () => L.evaluate(() => window.__triLog.lines.join('\n')), say = async t => { a.say(t, true); await sleep(6000); }, cnt = (k, s) => R.filter(x => x.k === k && (!s || x.s === s)).length, wait = async (f, n = 200) => { for (let i = 0; i < n; i++) { if (await f()) return true; await sleep(200); } return false; };
  ok('開的是全包版', await L.evaluate(() => !!window.__soloOn && !!window.__mixSOL)); await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000);
  await say('我想學電路學'); ok('路線一出來就先備第一節', await wait(() => cnt('快速', SEC[0]) >= 1, 40), R.map(x => x.k).join()); await say('第一條');
  ok('選好路線就往後備三節', await wait(() => SEC.slice(1).every(s => cnt('查證', s) === 1), 60), R.map(x => x.k + x.s).join());
  for (const [k, n] of [['講稿', 2], ['定稿', 1], ['畫圖', 2], ['抓錯', 1], ['修正', 1], ['複查', 1]]) ok('第 2 節走過：' + k + ' ' + n + ' 次', await wait(() => cnt(k, SEC[1]) >= n, 300) && cnt(k, SEC[1]) === n, cnt(k, SEC[1]) + '\n' + (await log()).split('\n').slice(-12).join('\n'));
  ok('看圖抓錯真的有圖（兩版各兩段）', R.find(x => x.k === '抓錯').img === 4, R.find(x => x.k === '抓錯').img); ok('複查有改之前和改之後', R.find(x => x.k === '複查').img === 4);
  ok('三節都備好', await wait(() => L.evaluate(() => window.__mixSOL.stat.done >= 3), 300), J(await L.evaluate(() => window.__mixSOL.jobs())));
  for (let i = 0; i < 9 && !V.join('').includes('修好' + SEC[1]); i++) await say(i % 2 ? '因為' + SEC[0] : '好，繼續');
  const said = V.join(''); ok('第一節用快速版上課', said.includes('快速' + SEC[0]), said); ok('第二節用修好的那份上課', said.includes('修好' + SEC[1]), said);
  const C = a.calls.filter(x => x.bd.messages); ok('全部都是 Haiku', C.every(x => x.model === 'claude-haiku-5-5'), [...new Set(C.map(x => x.model))].join());
  const bg = R.filter(x => /查證|講稿|定稿|畫圖|抓錯|修正|複查|快速/.test(x.k)); ok('背後的都開高思考', bg.every(x => !x.b.thinking && x.b.output_config.effort === 'high' && x.b.stream)); ok('說話不思考', R.filter(x => x.k === 'talk').length && R.filter(x => x.k === 'talk').every(x => x.b.thinking && x.b.thinking.type === 'disabled')); ok('計算科目查證不上網', R.filter(x => x.k === '查證').every(x => !x.b.tools));
  ok('提示裡沒有沒換掉的記號', bg.every(x => !/undefined|__SOLO/.test(x.sys + x.u)), (bg.map(x => x.sys + x.u).join('').match(/.{60}(undefined|__SOLO).{40}/) || [])[0]); console.log('每步的字數', J(Object.fromEntries(bg.map(x => [x.k, x.sys.length + x.u.length]))));
  const n0 = cnt('查證'); console.log(J(await L.evaluate(() => window.__mixSOL.stat))); console.log((await log()).split('\n').filter(x => /備課|教案|失敗|出錯/.test(x)).slice(0, 40).join('\n')); ok('沒有載入失敗', !/載入失敗|沒做成|沒有一步沒成功/.test(await log())); ok('頁面沒有錯', !a.errs.length, a.errs.join(';')); void n0;
  await a.sh('/tmp/solo.png'); await a.close(); console.log(bad ? bad + ' 項錯' : '全過'); process.exit(bad ? 1 : 0);
})();
