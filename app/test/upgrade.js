// 舊版升級：先用舊版（APP_ROOT 指到舊的一份）存資料，再用新版打開同一份資料，筆記、上課紀錄、設定都要在。
// node app/test/upgrade.js save 狀態檔 ；node app/test/upgrade.js load 狀態檔 截圖資料夾   （兩次都用 APP_PORT=8791，同一個網址才讀得到同一份資料）
const { open, sleep } = require('./h'), S = require('./scenes'), fs = require('fs'); const [mode, file, out] = process.argv.slice(2);
const info = a => a.N().evaluate(() => { const e = window.__hnqEditor(); return { 頁: e.r.slots.length, 筆畫: e.doc.pages.map(p => p.strokes.length) }; });
const btns = a => a.L().evaluate(() => [...document.querySelectorAll('button')].filter(b => b.checkVisibility({ visibilityProperty: true })).map(b => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 26)).join('｜'));
(async () => {
  const a = await open({ state: mode === 'load' ? JSON.parse(fs.readFileSync(file)) : undefined, wait: 6000 });
  if (mode === 'save') {
    await S.lesson.go(a); await sleep(5000); a.say('七公尺'); await sleep(9000); await S.tab(a, '筆記'); await sleep(1500);
    const line = async y => { await a.pg.mouse.move(300, y); await a.pg.mouse.down(); for (let i = 1; i < 25; i++) await a.pg.mouse.move(300 + i * 14, y + Math.sin(i / 2) * 20); await a.pg.mouse.up(); await sleep(300); };
    await line(300); await line(400); await a.N().evaluate(() => window.__hnqEditor().addPage()); await sleep(1200); await line(420); await sleep(4000);
    console.log('舊版', JSON.stringify(await info(a))); fs.writeFileSync(file, JSON.stringify(await a.ctx.storageState({ indexedDB: true })));
  } else {
    fs.mkdirSync(out, { recursive: true }); await a.sh(out + '/up1.png'); console.log('首頁', await btns(a)); await S.tab(a, '筆記'); await sleep(2000); await a.sh(out + '/up2.png'); console.log('新版', JSON.stringify(await info(a)));
    await S.tab(a, '檔案'); await sleep(1500); await a.sh(out + '/up3.png');
  }
  console.log('頁面錯誤', a.errs, a.cons.slice(0, 4), a.dialogs); await a.close(); process.exit();
})();
