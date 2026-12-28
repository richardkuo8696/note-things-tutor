// 上課中過一陣子才開並排，題目卡要還在。node app/test/askcard.js（約 70 秒；APP_ROOT=資料夾 測別的版本）
// 根因：同一格放很久會進省電（圖停住），並排把圖重畫一次時沿用舊的時間，新的題目卡一畫好就停在淡入的第一格（全透明）。
const { open, sleep } = require('./h');
let bad = 0; const ok = (n, v, x) => { v || bad++; console.log(v ? '過' : '不過', n, v ? '' : JSON.stringify(x)); };
(async () => {
  const a = await open({ w: 1180, h: 820, touch: true }), M = a.pg.mainFrame(), L = () => a.pg.frames().find(f => /app-learn/.test(f.url())), G = () => a.pg.frames().find(f => /engine\.html/.test(f.url()));
  await sleep(4000); await L().evaluate(() => document.querySelector('#vbtn').click()); let said = false; for (let i = 0; i < 80 && !(said = a.say('我想學導數')); i++) await sleep(250); ok('開始上課', said);
  const card = () => G().evaluate(() => { const e = document.querySelector('.panel:not([data-dead]) [data-k="ask:b"]'); return e ? +getComputedStyle(e).opacity : null; });
  for (let i = 0; i < 80 && await card().catch(() => null) !== 1; i++) await sleep(500); ok('題目卡出來了', await card() === 1, await card());
  const split = () => M.evaluate(() => document.querySelector('#bSplit').click());
  await sleep(27000); ok('放很久，進省電', await G().evaluate(() => document.getElementById('stage').classList.contains('rest'))); await split(); await sleep(6000); ok('開並排，題目卡還在', await card() === 1, await card());
  await split(); await sleep(4000); ok('關並排，題目卡還在', await card() === 1, await card()); ok('沒有程式錯誤', !a.errs.length, a.errs); await a.close();
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
