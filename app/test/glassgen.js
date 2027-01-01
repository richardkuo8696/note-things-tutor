// 平板曾經被判定跟不上、換成靜態玻璃：玻璃程式更新後要自動恢復；同一版再判定的要留著；設定看得到版本和玻璃狀態。node app/test/glassgen.js（約 40 秒）。SHOT=檔案 存設定的圖
const { open, sleep } = require('./h');
(async () => { let bad = 0; const ok = (n, v, x) => { v || bad++; console.log(v ? '過' : '不過', n, v ? '' : JSON.stringify(x)); };
  const ua = 'Mozilla/5.0 (Linux; Android 16; SM-X810) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Safari/537.36 NotesApp/1 NoteThings/2', far = String(Date.now() + 8e7);
  const go = async (ls, v) => { const a = await open({ w: 1400, h: 836, dpr: 2, touch: true, quiet: 1, ua, ls }); await a.ctx.route('**/webver.json', r => r.fulfill({ contentType: 'application/json', body: '{"t":1798793126}' })); await a.pg.reload(); await sleep(4500); const q = () => a.L().evaluate(() => [localStorage.getItem('nt_lqS'), __ntPace.cheap, document.documentElement.classList.contains('lqS'), localStorage.getItem('nt_lqV')]); return [a, await q()]; };
  let [a, r] = await go({ nt_lqS: far }); ok('舊版留下的判定作廢，玻璃恢復', r[0] === null && !r[1] && r[2], r); const gen = r[3];
  await a.L().evaluate(() => document.querySelector('#lnMo').click()); await sleep(700);
  const tx = async a => { await a.L().evaluate(() => { const s = document.getElementById('settings'); s.classList.add('show'); const b = [...document.querySelectorAll('#lnSetNav button')].pop(); b && b.click(); const d = document.querySelector('#u2Adv'); if (d) d.open = true; }); await sleep(1800); return a.L().evaluate(() => { const e = document.querySelector('#lnPace em'); e && e.scrollIntoView({ block: 'center' }); return e && e.textContent; }); };
  let t = await tx(a); ok('設定寫得出完整和版本', /玻璃完整，版本 1\/1 16:45/.test(t), t); if (process.env.SHOT) { await sleep(500); await a.pg.screenshot({ path: process.env.SHOT }); } ok('沒有錯誤', !a.errs.length, a.errs); await a.close();
  [a, r] = await go({ nt_lqS: far, nt_lqV: gen }); ok('這一版自己的判定留著', r[0] === far && r[1], r); t = await tx(a); ok('設定寫靜態', /玻璃靜態/.test(t), t); await a.close();
  [a, r] = await go({ nt_lqS: '0' }); ok('手動關掉自動切換的不動', r[0] === '0', r); await a.close();
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0); })();
