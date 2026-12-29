/* Haiku 全包版：真的打開 App、真的拍照，AI 的回答由外面的人（訂閱額度的子代理）寫進檔案，不花 API 錢。
   node mixa/test/solo-real.js 題目.json 輸出資料夾　題目＝{id:{sj,secs,k,name,spoken,turns}}
   每個請求寫成 輸出/ask/編號-題-步驟/（system.txt、user.txt、圖），回答放同一個資料夾的 out.txt。做完輸出 題.json 和每段截圖 */
const { open, sleep } = require('../../app/test/h'), fs = require('fs'), path = require('path'); const [, , TF, OUT] = process.argv, T = JSON.parse(fs.readFileSync(TF, 'utf8'));
(async () => {
  fs.mkdirSync(OUT + '/ask', { recursive: true }); const a = await open({ quiet: 1, init: "try{sessionStorage.setItem('mixa_mix2','1');sessionStorage.setItem('mixa_solo','1');sessionStorage.setItem('mixa_save','1');}catch(e){}" }), L = a.L(); let n = 0;
  await a.ctx.exposeBinding('__llm', async (s, id, stage, system, content) => { const d = OUT + '/ask/' + String(++n).padStart(3, '0') + '-' + id + '-' + stage; fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(d + '/system.txt', system.map(x => x.text).join('\n\n')); let u = '', q = 0; (typeof content === 'string' ? [{ type: 'text', text: content }] : content).forEach(x => { if (x.type === 'image') { const f = 'img' + (++q) + '.jpg'; fs.writeFileSync(d + '/' + f, Buffer.from(x.source.data, 'base64')); u += '\n〔圖：' + f + '〕\n'; } else u += '\n' + x.text + '\n'; }); fs.writeFileSync(d + '/user.txt', u); console.log('ASK ' + d);
    for (;;) { await sleep(1500); if (fs.existsSync(d + '/out.txt')) { await sleep(800); return fs.readFileSync(d + '/out.txt', 'utf8'); } } });
  await L.waitForFunction(() => window.__mixSolX && window.__mixLib && window.__sbReady !== 0, null, { timeout: 30000 }); await sleep(1500); await a.pg.waitForTimeout(500);
  await Promise.all(Object.entries(T).map(async ([id, t]) => {
    try {
      const r = await L.evaluate(async ([id, t]) => { const X = window.__mixSolX(), logs = [], st = { on: true, sj: t.sj, secs: t.secs, sec: t.k, name: t.name || '從零慢慢學', plans: null, rules: '', spoken: t.spoken || '', turns: t.turns || '', goal: '' };
        const S = window.__mixSolo(Object.assign(X, { state: () => st, log: (a, b) => { logs.push(b); console.log('SOL', id, b); }, call: async o => ({ text: await window.__llm(id, o.stage, o.system, o.messages[0].content), usage: {} }) })), t0 = Date.now(), j = S.start(t.secs, t.k, st.name), text = await j.p, sh = await S.shoot(text, { secs: t.secs, k: t.k }); return { text, script: j.script, img: sh.img, R: sh.R, logs }; }, [id, t]);
      fs.writeFileSync(OUT + '/' + id + '.json', r.text); fs.writeFileSync(OUT + '/' + id + '.md', r.script || ''); r.img.forEach((x, i) => fs.writeFileSync(OUT + '/' + id + '-' + (i + 1) + '.jpg', Buffer.from(x, 'base64'))); fs.writeFileSync(OUT + '/' + id + '.log', r.logs.concat(r.R).join('\n')); console.log('DONE ' + id + ' ' + r.R.length);
    } catch (e) { console.log('FAIL ' + id + ' ' + String(e.stack || e).slice(0, 500)); } })); console.log('ALL', JSON.stringify(a.errs)); await a.close(); process.exit(0);
})();
