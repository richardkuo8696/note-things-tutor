/* 舊畫板的圖不能從分鏡後面透出來；上課中換外觀，縮圖和回看的舊圖要跟著換色（他 12/26 平板照片）。
   node app/test/oldboard.js：先點有舊圖的科目標籤，再上同一科。APP_ROOT 可指舊版比較。 */
const { open, sleep } = require('./h'), S = require('./scenes'); let bad = 0;
const ok = (n, v) => { console.log((v ? '過　' : '壞　') + n); if (!v) bad++; };
const init = () => { try { if (sessionStorage.__s) return; sessionStorage.__s = 1;
  localStorage.setItem('ntut_cats', JSON.stringify([{ id: 'c1', name: '線性代數', glyph: '線' }]));
  localStorage.setItem('ntut_rec_c1', JSON.stringify({ ops: [['math', { tex: 'A=\\begin{bmatrix}1&2\\\\3&4\\end{bmatrix}' }], ['write', { text: '第 2 欄同理' }]], hist: [{ u: '矩陣', m: '好', t: Date.now() }], road: null })); } catch (e) {} };
const look = (a, k) => a.pg.evaluate(k => { setLook({ style: k }); applyLook(); }, k);
(async () => {
  for (const [k, to] of [['paper', 'midnight'], ['midnight', 'paper'], ['chalk', 'light'], ['light', 'chalk']]) {
    const a = await open({ w: 1280, h: 800, init }), L = a.L(); await look(a, k); await sleep(800);
    a.st.claude = async (b, t) => t === 'h-topic' ? '{"subject":"線性代數","title":"向量入門","fixed":""}' : null;
    await L.evaluate(() => [...document.querySelectorAll('button.cat0')].find(b => b.title === '線性代數').click()); await sleep(1200);
    const see = () => L.evaluate(() => ({ n: document.getElementById('stage').childElementCount, live: +getComputedStyle(document.getElementById('cvLive')).opacity, ov: getComputedStyle(document.getElementById('sbOv')).display !== 'none' }));
    const t = await see(); ok(k + '：還沒上課時看得到那一科的舊圖', t.n > 0 && t.live === 1 && !t.ov);
    await S.lesson.go(a); const s = await see(); ok(k + '：上課時舊圖藏起來', s.ov && s.n > 0 && s.live === 0);
    /* 縮圖的顏色：把快照裡的字和線的亮度平均，深色外觀要亮、淺色外觀要暗 */
    const lum = () => L.evaluate(() => { const f = document.querySelector('#lnRc iframe'); if (!f) return -1; const d = f.contentDocument, V = []; d.querySelectorAll('.panel svg text').forEach(e => { const m = getComputedStyle(e).fill.match(/[\d.]+/g); if (m) V.push((+m[0] * .3 + +m[1] * .59 + +m[2] * .11) / 255); }); return V.length ? V.reduce((x, y) => x + y) / V.length : -1; });
    const dark = x => x === 'midnight' || x === 'chalk'; let p = -1; for (let i = 0; i < 80 && (p = await lum()) < 0; i++) await sleep(250);
    ok(k + '：縮圖顏色對（' + p.toFixed(2) + '）', p >= 0 && (dark(k) ? p > .5 : p < .5));
    await look(a, to); await sleep(2000); const q = await lum(); ok(k + ' 換 ' + to + '：縮圖跟著換色（' + q.toFixed(2) + '）', q >= 0 && (dark(to) ? q > .5 : q < .5));
    ok(k + '：沒有頁面錯誤', !(a.errs && a.errs.length)); await a.close();
  }
  console.log(bad ? '壞 ' + bad : '全部通過'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e); process.exit(2); });
