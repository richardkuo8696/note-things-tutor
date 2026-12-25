/* 流體展開、收回：每一格移動多少（12/25 Richard：還是卡卡的，不要移動那麼快）。
   node app/test/pace.js：正常速度開關幾個面板，攔下每一格畫的形狀，算離鍵最遠那頭每格走幾 px、全程多久、有沒有中途停住、換成真面板那一格差多少。
   APP_ROOT 可以指到舊版比較。 */
const { open, sleep } = require('./h'), S = require('./scenes');
const HOOK = `(() => { const P = Path2D.prototype, q = P.quadraticCurveTo, c = P.closePath, m = P.moveTo; let L = null; window.__pc = [];
  P.moveTo = function (x, y) { L = []; return m.call(this, x, y); }; P.quadraticCurveTo = function (a, b, x, y) { L && L.push([a, b]); return q.call(this, a, b, x, y); };
  P.closePath = function () { if (L && L.length === 50) __pc.push([performance.now(), L]); L = null; return c.call(this); }; })()`;
const A = [['筆記', '⋯ 選單', '#nqMore', '@400,500'], ['檔案', '⋯ 選單', '#nfMore', '@20,600'], ['檔案', '一鍵講義', '#nfHo', '#ntHo [data-x]'], ['檔案', 'AI 整理', '#nfAI', 'section[aria-label="AI 整理"] [aria-label="關閉"]']];
(async () => {
  const a = await open({ touch: true, init: HOOK, w: 1280, h: 800 }), F = () => a.pg.frames().find(f => /app-notes/.test(f.url())); let tab = '', bad = 0;
  const hit = async s => { if (s[0] === '@') return a.pg.touchscreen.tap(...s.slice(1).split(',').map(Number)); const b = await (await F().waitForSelector(s, { state: 'visible' })).boundingBox(); await a.pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
  for (const [t, n, o, c] of A) {
    if (t !== tab) { await S.tab(a, t); await sleep(3500); tab = t; await F().evaluate(() => [...document.querySelectorAll('button')].filter(b => /^(跳過|知道了|略過)$/.test(b.textContent.trim()) && b.offsetWidth).forEach(b => b.click())); await sleep(700); }
    for (const [w, s] of [['展開', o], ['收回', c]]) {
      await F().evaluate(() => { __pc.length = 0; }); await hit(s); await sleep(1100); const R = await F().evaluate(() => __pc); if (R.length < 4) { console.log('沒有量到', n, w, R.length); bad++; continue; }
      const mv = R.slice(1).map((r, i) => Math.max(...r[1].map((p, k) => Math.hypot(p[0] - R[i][1][k][0], p[1] - R[i][1][k][1])))), dt = R.slice(1).map((r, i) => r[0] - R[i][0]), v = mv.map((d, i) => d / Math.max(8, dt[i]) * 16.7), mid = v.slice(3, -5);
      console.log(`${t} ${n} ${w}｜${Math.round(R.at(-1)[0] - R[0][0])} 毫秒｜最快一格 ${Math.round(Math.max(...v))} px｜第一格 ${Math.round(v[0])} px｜最後一格 ${Math.round(v.at(-1))} px｜中間最慢 ${Math.round(Math.min(...mid))} px｜${mv.map(d => Math.round(d)).join(' ')}`);
    }
  }
  console.log('頁面錯誤', a.errs ? a.errs.length : 0); await a.close(); process.exit(bad ? 1 : 0);
})();
