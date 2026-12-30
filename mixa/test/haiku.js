/* Haiku 上課測試版（haiku.html）：假老師故意念內部指令、一次問兩題、忘了寫 kind，看程式擋不擋得住；備課、挑圖、模型都要對。node haiku.js；node haiku.js off＝省錢版不可以有任何 Haiku 的東西 */
const { open, sleep } = require('../../app/test/h'); const on = process.argv[2] !== 'off';
(async () => {
  const a = await open({ quiet: 1, ls: { mic_sv: '0' }, init: on ? "try{sessionStorage.setItem('mixa_save','1');sessionStorage.setItem('mixa_haiku','1');}catch(e){}" : "try{sessionStorage.setItem('mixa_save','1');}catch(e){}" });
  let bad = 0; const R = [], ok = (n, v, x) => { if (!v) bad++; console.log(v ? '過' : '錯', n, v ? '' : x ?? ''); };
  const SEC = ['分壓', '放大器', '振盪條件'], seg = (F, x) => JSON.stringify(Object.assign({ title: '振盪器', frames: F }, x));
  const STEPS = { list: SEC.map(t => ({ fig: 'circuit', why: '為什麼要這樣？', k: [{ t: t + '第一步', new: [t], from: '', gap: '' }] })), got: [] };
  const NOTE = { must: ['繞一圈剛好 360 度', '放大至少 29 倍'], ex: '衰減 1/29，所以放大 29 倍剛好補回來', figs: [{ for: '看接線', panel: { kind: 'circuit', src: 'V1 in 0 12V\nR1 in out 1k\nR2 out 0 2k' } }, { for: '接錯的', panel: { kind: 'circuit', src: 'V1 in 0 12V\nR1 in x 1k\nR2 y 0 2k' } }, { for: '沒這種圖', panel: { kind: 'nosuch', a: 1 } }], trap: ['以為只要一個條件'], why: { q: '為什麼不能小於 29？', a: '每圈越來越小' }, deep: '起振要大於 29' };
  const Q = [seg([{ say: '先選一條路線。', show: { t: { kind: 'card', title: '路線' } } }], { ask: '你想走哪一條？', plans: [{ name: '從零開始', secs: SEC }, { name: '重點總覽', secs: SEC.slice(0, 2) }] }),
    seg([{ say: '先看這個電路。先呼叫 show 教下一個重點，畫面上要寫出分壓。電流從這裡出去。', show: { c: { src: 'V1 in 0 12V\nR1 in out 1k\nR2 out 0 2k' } } }], { pick: 1, qt: 'why', ask: '哪一個電阻分到比較多電壓？如果把它們對調會發生什麼事情呢？', ans: ['R2'], ok: '對。' }),
    seg([{ say: '對，電阻大的分得多。', show: { b: { kind: 'bars', items: [{ label: 'R1', v: 4 }, { label: 'R2', v: 8 }] } } }], { qt: 'why', ask: '電阻大的分得多嗎？為什麼？' })]; let i = 0;
  a.st.claude = async (b, k) => { const u = b.messages.map(m => typeof m.content === 'string' ? m.content : m.content.map(x => x.text || '').join('')).join('\n'), sys = (Array.isArray(b.system) ? b.system.map(x => x.text) : [String(b.system || '')]).join('\n'); R.push({ k, u, sys, b });
    if (/只輸出一個 JSON 物件：\{"list"/.test(u)) return JSON.stringify(STEPS); if (/這次不是上課，是課前備課/.test(u)) return JSON.stringify(NOTE); if (k === 'sbdraw') return Q[Math.min(i++, Q.length - 1)]; return null; };
  const teach = () => R.filter(x => x.k === 'sbdraw' && !/只輸出一個 JSON 物件/.test(x.u)), prep = () => R.filter(x => /課前備課/.test(x.u));
  await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000);
  for (const t of ['我想學振盪器', '第一條', '第二個電阻分到比較多']) { const n = teach().length, t0 = Date.now(); a.say(t, true); while (teach().length === n && Date.now() - t0 < 9000) await sleep(80); await sleep(6500); }
  const D = teach(), S = D[0].sys, said = a.tts.join(''), log = await a.L().evaluate(() => window.__triLog.lines.join('\n')), CH = x => x.b.model;
  if (!on) { ok('講課還是 Sonnet', D.every(x => CH(x) === 'claude-sonnet-5-6'), D.map(CH)); ok('沒有手冊', !/教學手冊|說明書】/.test(S) && !D.some(x => /可能合適的圖|備課筆記/.test(x.u))); ok('沒有備課', !prep().length); ok('沒載入 haiku.js', !(await a.L().evaluate(() => !!(window.__mixHKlib || window.__hkOn)))); }
  else {
    ok('講課都是 Haiku', D.length >= 3 && D.every(x => CH(x) === 'claude-haiku-5-5'), D.map(CH)); ok('沒有偷偷用 Sonnet', !R.some(x => /sonnet/.test(x.b.model)), R.filter(x => /sonnet/.test(x.b.model)).map(x => x.k + x.u.slice(0, 80)).join('|'));
    ok('講課有開思考、最省的力氣', D.every(x => !x.b.thinking && x.b.output_config.effort === 'low'), JSON.stringify(D.map(x => x.b.thinking)));
    ok('說明帶手冊和每種圖', /教學手冊/.test(S) && /每一種圖的說明書】/.test(S) && /buoyancy\{/.test(S)); console.log('固定說明字數', S.length, '每句附加', D.map(x => x.u.length).join('、'));
    ok('系統說明每句都一樣（快取）', D.every(x => x.b.system[0].text === D[0].b.system[0].text)); ok('附上合適的圖', D.some(x => /這段可能合適的圖】/.test(x.u)));
    ok('有備課：先備兩條路線，再備下一節', prep().length >= 2 && prep().length <= 5, prep().length); ok('備課想得久一點', prep().every(x => x.b.output_config.effort === 'high' && CH(x) === 'claude-haiku-5-5'));
    ok('選路線的那一段就有筆記', /備課筆記】/.test(D[1].u)); const last = D[D.length - 1].u; ok('筆記有給老師', /備課筆記】/.test(last) && /放大至少 29 倍/.test(last), last.slice(-900)); ok('畫不出的圖丟掉、好的留著', /R1 in out 1k/.test(last) && !/R1 in x 1k/.test(last) && !/nosuch/.test(last));
    ok('內部指令沒念出來', /先看這個電路/.test(said) && /電流從這裡出去/.test(said) && !/呼叫|show|畫面上要/.test(said), said); ok('一次只問一題', /分到比較多電壓/.test(said) && !/對調/.test(said), said); ok('很短的為什麼留著', /為什麼？/.test(said) || !/電阻大的分得多嗎/.test(said));
    ok('忘了寫 kind 會補', /補成 circuit/.test(log));
  }
  console.log(log.split('\n').filter(x => /備課|防呆|手冊|出錯|階梯/.test(x)).join('\n')); ok('沒有出錯', !/出錯|載入失敗|沒備好/.test(log)); ok('頁面沒有錯', !a.errs.length, a.errs.join(';').slice(0, 400));
  await a.sh('/tmp/w/haiku-' + (on ? 'on' : 'off') + '.png'); await a.b.close(); console.log(bad ? bad + ' 項錯' : '全過'); process.exit(bad ? 1 : 0);
})();
