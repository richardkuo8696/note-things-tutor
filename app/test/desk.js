// 打開筆記時，紙張外圍從第一格起就要是目前風格的底色，不可以先黑一下。node app/test/desk.js
// 每一格讀紙的畫布左邊緣中間的顏色；CPU 放慢 6 倍，再換一次視窗大小（換大小會把畫布清成黑的）。
const { open } = require('./h');
(async () => {
  let bad = 0;
  for (const theme of ['light', 'dark']) {
    const a = await open({ w: 1180, h: 820, quiet: 1, wait: 1, dark: theme === 'dark', init: () => {
      if (!(window.frameElement && window.frameElement.id === 'fN')) return;
      window.__px = []; window.__bd = []; const see = () => { try { const b = document.body && getComputedStyle(document.body), k = b && b.backgroundImage.slice(0, 90) + '|' + b.backgroundColor; if (b && window.__bd.at(-1) !== k) window.__bd.push(k); } catch (e) {} try { const E = window.__hnqEditor && window.__hnqEditor(), c = E && E.r.paper; if (c && c.width > 2 && E.desk !== 'transparent') { const d = E.r.pctx.getImageData(1, c.height >> 1, 1, 1).data, k = [d[0], d[1], d[2]].join(); if (window.__px.at(-1) !== k) window.__px.push(k); } } catch (e) {} requestAnimationFrame(see); }; requestAnimationFrame(see);
    } });
    await a.cpu(6); await a.sleep(9000); await a.pg.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await a.sleep(9000);
    await a.pg.setViewportSize({ width: 820, height: 1180 }); await a.sleep(2500);
    const r = await a.pg.evaluate(() => ({ px: document.getElementById('fN').contentWindow.__px, bd: document.getElementById('fN').contentWindow.__bd, bg: window.__v5PalNow().bg }));
    const W = [1, 3, 5].map(i => parseInt(r.bg.slice(i, i + 2), 16)), want = W.join(), off = r.px.filter(k => k.split(',').some((v, i) => Math.abs(v - W[i]) > 4));   // 差一點點是紙的影子
    if (process.env.V) console.log(theme, want, r.px.join(' → '), r.bd);
    if (r.bd.some(k => k.includes('rgb(47, 42, 34)'))) { bad++; console.log('壞', theme, '網頁底色先黑一下'); }
    if (!r.px.length || off.length) { bad++; console.log('壞', theme, '底色', want, '出現過', r.px.join(' → ') || '沒讀到'); }
    await a.close();
  }
  console.log(bad ? '有 ' + bad + ' 個問題' : '全過'); process.exit(bad ? 1 : 0);
})();
