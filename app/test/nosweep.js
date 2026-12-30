// 點任何東西都不可以有一道光掃過去（12/28 Richard）：LOOK=light|dark|midnight|chalk|paper node app/test/nosweep.js
// 逐顆按下，抓當下所有裝飾（data-mo-ghost）的動畫：裁在按鍵裡的裝飾不可以平移、斜切；任何東西都不可以用 clip-path 由一邊揭開。
const { open, sleep } = require('./h'), K = process.env.LOOK || 'light';
(async () => {
  const a = await open({ page: 'app.html', w: 1280, h: 800, dark: K === 'dark', ls: { 'nq:look': JSON.stringify({ style: K, auto: 'off' }) } }), pg = a.pg;
  await sleep(3000);
  const bad = [], cnt = []; let n = 0;
  const look = f => f.evaluate(() => document.getAnimations().map(x => {
    const e = x.effect && x.effect.target; if (!e || !e.closest) return '';
    const k = x.effect.getKeyframes(), clip = k.some(q => q.clipPath && q.clipPath !== 'none'), g = e.parentElement && e.parentElement.closest('[data-mo-ghost]');
    const t = k.map(q => q.transform || 'none'), move = g && (/skew/.test(t.join()) || (!/scale/.test(t.join()) && new Set(t).size > 1) || /scaleX/.test(t.join()));
    return clip || move ? (e.id || e.style.cssText.slice(0, 50)) + '：' + k.map(q => q.clipPath || q.transform).join(' → ') : '';
  }).filter(Boolean)).catch(() => []);
  const all = async name => { for (const f of pg.frames()) for (const m of await look(f)) bad.push(name + ' ' + m); };
  const go = async (f, name) => {
    const n0 = n; for (let i = 0; ; i++) {
      const h = (await f.$$('button,[role=button],[role=tab]'))[i]; if (!h) break;   /* 每次重找：按一下工具列會重畫，舊的那顆就不在了 */
      const b = await h.boundingBox().catch(() => null); if (!b || b.width < 20 || !(await h.isVisible())) continue;
      const hit = await h.evaluate(e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && e.contains(t); }).catch(() => false); if (!hit) continue;
      const tx = await h.evaluate(e => (e.ariaLabel || e.textContent).trim().slice(0, 14));
      await pg.mouse.move(b.x + b.width * .3, b.y + b.height / 2); await pg.mouse.down(); await sleep(50); await all(name + '「' + tx + '」'); n++;
      await pg.mouse.move(640, 799); await pg.mouse.up(); await sleep(60);   /* 移開才放，不真的觸發 */
    }
    cnt.push(name + ' ' + (n - n0));
  };
  const seg = async i => {
    const b = await pg.evaluate(i => { const r = document.querySelectorAll('#nav button')[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, i);
    await pg.mouse.click(b.x, b.y); await sleep(60); await all('切換列'); await sleep(1800);
  };
  const L = pg.frames().find(f => /app-learn/.test(f.url()) && !/engine/.test(f.url()));
  await go(pg.mainFrame(), '外框'); await go(L, '學習'); await seg(2);
  await a.N().evaluate(() => { const s = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '跳過'); s && s.click(); }); await sleep(800); await go(a.N(), '筆記');
  for (const t of ['筆', '螢光筆', '橡皮擦']) for (let i = 0; i < 2; i++) { await a.N().evaluate(t => [...document.querySelectorAll('nav button')].find(b => b.getAttribute('aria-label') === t).click(), t); for (let j = 0; j < 8; j++) { await sleep(90); await all('開面板 ' + t); } }
  await seg(0); await go(a.N(), '檔案'); await seg(1);
  console.log(K, '按了', n, '顆（' + cnt.join('、') + '）；', bad.length ? '有掃過的 ' + bad.length + ' 次\n' + [...new Set(bad)].slice(0, 12).join('\n') : '沒有任何掃過的效果', a.errs.length ? '錯誤 ' + a.errs.join() : '');
  process.exit(bad.length || !n ? 1 : 0);
})();
