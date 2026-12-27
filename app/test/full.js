// 滿版檢查：畫面底色鋪到四邊、有鏡頭缺口時按鍵不被擋。node app/test/full.js [圖存放資料夾]
// 缺口用外殼同一個入口 __ntSafe(上,右,下,左) 模擬；尺寸包含三星 Ultra（上方中間有缺口）、一般 16:10、iPad 4:3、直拿。
const { open } = require('./h'); const dir = process.argv[2];
const SZ = [['ultra', 1480, 924, 36], ['ultra-p', 924, 1480, 0, 36], ['tab', 1280, 800, 0], ['tab-p', 800, 1280, 0], ['ipad', 1180, 820, 0]];
const only = process.argv[3];
(async () => {
  let bad = 0;
  for (const [n, w, h, top, right = 0] of SZ) { if (only && n !== only) continue;
    const a = await open({ w, h, quiet: 1 });
    if (top || right) await a.pg.evaluate(v => __ntSafe(...v), [top, right, 0, 0]);
    for (const m of ['L', 'N', 'F', 'S', 'live']) {
      if (m === 'N') await a.pg.evaluate(() => document.querySelector('#seg button[data-m=N]').click());
      if (m === 'F') await a.pg.evaluate(() => document.querySelector('#bFolder').click());
      if (m === 'S') await a.pg.evaluate(() => { document.querySelector('#seg button[data-m=L]').click(); setTimeout(() => document.querySelector('#bSplit').click(), 900); });
      if (m === 'live') { await a.pg.evaluate(() => document.querySelector('#seg button[data-m=L]').click()); await a.sleep(1500); await a.L().evaluate(() => document.querySelector('#vbtn').click()); await a.sleep(2500); a.say('教我導數'); await a.sleep(6000); }
      await a.sleep(m === 'S' ? 4000 : 2500);
      const r = await a.pg.evaluate(([W, H, T, R, m]) => {
        const out = [], box = T ? [W / 2 - 75, 0, W / 2 + 75, T] : R ? [W - R, H / 2 - 75, W, H / 2 + 75] : null;
        const docs = [[document, 0, 0]]; for (const f of document.querySelectorAll('iframe.fr')) { const b = f.getBoundingClientRect(), s = getComputedStyle(f); if (s.visibility !== 'hidden' && +s.opacity > .5 && b.width > 50) { docs.push([f.contentDocument, b.left, b.top]);
          if (b.left > 0 && b.right < W && b.width > W - 40) out.push('內頁沒貼邊 ' + f.id); if (!(m === 'S' && H > W) && (b.top > .5 || b.bottom < H - .5)) out.push('內頁上下沒貼邊 ' + f.id + ' ' + b.top + '~' + b.bottom); } }
        if (box) for (const [d, x, y] of docs) for (const e of d.querySelectorAll('button,input,a,[role=button]')) { const b = e.getBoundingClientRect(), s = d.defaultView.getComputedStyle(e); if (!b.width || s.visibility === 'hidden' || !e.checkVisibility({ opacityProperty: true, checkOpacity: true })) continue;
          if (b.left + x < box[2] && b.right + x > box[0] && b.top + y < box[3] && b.bottom + y > box[1]) out.push('在缺口下 ' + (e.id || e.getAttribute('aria-label') || e.className).slice(0, 40)); }
        return out; }, [w, h, top, right, m]);
      if (r.length) { bad += r.length; console.log(n, m, [...new Set(r)].join('｜')); }
      if (dir) { if (top || right) await a.pg.evaluate(([W, H, T, R]) => { let e = document.getElementById('zzCut') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'zzCut' })); e.style.cssText = 'position:fixed;z-index:2147483647;background:#000;' + (T ? `left:${W / 2 - 75}px;top:0;width:150px;height:${T}px` : `right:0;top:${H / 2 - 75}px;width:${R}px;height:150px`); }, [w, h, top, right]); await a.sh(dir + '/' + n + '-' + m + '.png'); }
    }
    if (a.errs.length) { bad++; console.log(n, '錯誤', a.errs[0]); }
    await a.close();
  }
  console.log(bad ? '有 ' + bad + ' 個問題' : '全過'); process.exit(bad ? 1 : 0);
})();
