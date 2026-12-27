// 筆跡的樣子：筆畫裡不可以有白色缺口；沒有壓力的 Apple Pencil 頭尾要漸細、快的地方較細；S Pen 存下來的壓力一點都不可以變。
// node app/test/ink.js [apple|spen]（約 20 秒；APP_ROOT=資料夾 可以測別的版本；SHOT=檔名前綴 會存放大圖）
const { open, sleep } = require('./h'), fs = require('fs'), path = require('path');
const APPLE = ['shell.js', 'pencil.js'].map(f => path.join(__dirname, '../../ios/App', f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
const KIND = { spen: { every: 8, batch: 2, p: 0 }, apple: { every: 4, batch: 4, p: 0 } };
async function one(kind) {
  const ios = kind === 'apple', out = []; let bad = 0; const ok = (v, t, x) => { if (!v) bad++; out.push((v ? '  過 ' : '  沒過 ') + t + (v ? '' : '：' + JSON.stringify(x))); };
  const a = await open({ w: 1180, h: 820, init: ios ? `Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPad) AppleWebKit/605 NotesApp/1 NoteThings/2 NoteThingsIOS/1' });window.webkit={messageHandlers:{shell:{postMessage(){}}}};` + APPLE : null });
  await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N();
  await N.evaluate(o => {
    const E = window.__E = __hnqEditor(), c = document.elementFromPoint(innerWidth / 2, innerHeight / 2); c.setPointerCapture = () => {};
    const make = (t, q, ts, b) => { const e = new PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 7, isPrimary: true, clientX: q[1], clientY: q[2], pressure: b ? q[3] : 0, buttons: b }); Object.defineProperty(e, 'timeStamp', { value: ts }); return e; };
    window.__pen = P => { const T = performance.now(); c.dispatchEvent(make('pointerdown', P[0], T, 1)); for (let i = 1; i < P.length; i += o.batch) { const L = P.slice(i, i + o.batch).map(q => make('pointermove', q, T + q[0], 1)), e = L[L.length - 1]; Object.defineProperty(e, 'getCoalescedEvents', { value: () => L }); c.dispatchEvent(e); } const z = P[P.length - 1]; c.dispatchEvent(make('pointerup', z, T + z[0] + 4, 0)); };
    window.__S = () => E.doc.pages.flatMap(p => p.strokes); window.__clean = () => { const L = __S(); if (L.length) E.doc.commit({ kind: 'strokes', removed: L, added: [] }); };
    let sd = 1; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
    /* 往下的長直線：慢慢畫、手會抖，中間頓兩下 */
    window.__down = (seed, x, jit, v) => { sd = seed * 7919 + 1; const P = []; let y = 200, t = 0; for (let i = 0; y < 560; i++, t += o.every) { y += v * o.every; P.push([t, x + (y - 200) * .1 + 5 * Math.sin(y / 70) + g() * jit, y + g() * jit, o.p]); if (i % 61 === 60) for (let k = 0; k < 20; k++) P.push([t += o.every, x + (y - 200) * .1 + 5 * Math.sin(y / 70) + g() * jit * 1.6, y + g() * jit * 1.6 - k * .1, o.p]); } return P; };
    /* 缺口：把筆身中間七成塗出來，看畫面上有沒有沒蓋到的 */
    window.__holes = async () => { await new Promise(requestAnimationFrame); await new Promise(r => setTimeout(r, 400)); await new Promise(requestAnimationFrame); const cv = [...document.querySelectorAll('canvas')].filter(c => c.getBoundingClientRect().width > 500), R = devicePixelRatio, W = innerWidth * R, H = innerHeight * R, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true }); }, A = mk(), B = mk();
      A.fillStyle = '#fff'; A.fillRect(0, 0, W, H); for (const c of cv) { const r = c.getBoundingClientRect(); A.drawImage(c, r.x * R, r.y * R, r.width * R, r.height * R); }
      const hb = E.host.getBoundingClientRect(), sc = E.cam.scale; for (const s of __S()) { const q = E.r.slots.find(z => z.id === s.pageId), P = s.points.map(p => [((p.x + q.x) * sc + E.cam.x + hb.x) * R, ((p.y + q.y) * sc + E.cam.y + hb.y) * R, p.p]); for (let i = 6; i < P.length - 8; i++) { const r = s.style.width * sc * R * (.5 - s.style.thinning * (.5 - Math.min(P[i - 1][2], P[i][2]))) * .7; B.beginPath(); B.arc(P[i][0], P[i][1], r, 0, 7); B.fill(); } }
      const a = A.getImageData(0, 0, W, H).data, b = B.getImageData(0, 0, W, H).data; let n = 0, all = 0; for (let i = 0; i < a.length; i += 4) if (b[i + 3] > 250) { all++; if (a[i] > 140) n++; } return { n, all }; };
    E.cam.scale; window.__zoom = k => { E.zoomAt(innerWidth / 2, innerHeight / 2, k); };
  }, { ...KIND[kind], p: ios ? 0 : .4 });
  for (const z of [1, 3]) {
    await N.evaluate(z => { __clean(); __zoom(z); }, z); await sleep(700); let n = 0, all = 0, cnt = 0;
    for (let k = 0; k < 6; k++) { const r = await N.evaluate(async k => { __clean(); for (let i = 0; i < 8; i++) __pen(__down(k * 8 + i, 300 + i * 70, [.1, .3, .6, .9][i % 4], [.05, .15, .5][k % 3])); return { ...await __holes(), c: __S().length }; }, k); n += r.n; all += r.all; cnt += r.c; if (process.env.SHOT && k === 0) await a.pg.screenshot({ path: process.env.SHOT + '-' + kind + z + '.png', clip: { x: 300, y: 180, width: 620, height: 420 } }); }
    ok(cnt === 48 && all > 5000 && n <= all * 2e-4, `慢慢畫又頓一下的長直線 48 筆（放大 ${z} 倍）：沒有白色缺口（${n}／${all} 點）`, { cnt, n, all });
  }
  const line = (v, len, p) => `Array.from({length:${Math.round(len / v / 4)}},(_,i)=>[i*4,350+i*4*${v},400+3*Math.sin(i/9),${p}])`;
  const P = await N.evaluate(async ([s, f, d]) => { __zoom(1); const get = async q => { __clean(); __pen(eval(q)); return (__S()[0] || { points: [] }).points.map(p => p.p); }; return { slow: await get(s), fast: await get(f), dot: await get(d) }; }, [line(.15, 240, ios ? 0 : '.4+i%3*.05'), line(1.8, 400, ios ? 0 : .4), line(.1, 2, ios ? 0 : .4)]);
  const mid = L => L[L.length >> 1], z = L => [L[0], mid(L), L[L.length - 1]];
  if (ios) { ok(P.slow[0] < .1 && P.slow[P.slow.length - 1] < .15 && mid(P.slow) > .5, '慢慢寫：頭尾漸細、中間飽滿', z(P.slow)); ok(P.fast[0] < .1 && P.fast[P.fast.length - 1] < .15 && mid(P.fast) < mid(P.slow) - .1, '快寫比慢寫細', z(P.fast)); ok(P.dot.length && P.dot.every(p => p === .5), '小點不可以變淡', P.dot); }
  else { const want = P.slow.map((_, i) => .4 + i % 3 * .05); ok(P.slow.length > 50 && P.slow.every(p => want.some(w => Math.abs(w - p) < 1e-3)), 'S Pen 的壓力原樣存下', z(P.slow)); ok(P.fast.every(p => Math.abs(p - .4) < 1e-3), 'S Pen 快寫：壓力沒有被改', z(P.fast)); }
  /* 照片裡的兩個尖角：往下寫、筆尖往回彈一下再往前 */
  const K = await N.evaluate(async p => { __clean(); for (let i = 0; i < 8; i++) { const P = []; let t = 0, y = 250; for (; y < 340; y += 3) P.push([t += 4, 300 + i * 70, y, p]); P.push([t += 4, 300 + i * 70 + (i % 3 - 1) * .8, y - 5 - i % 4, p]); for (y += 2; y < 440; y += 3) P.push([t += 4, 300 + i * 70, y, p]); __pen(P); } __zoom(5); const h = await __holes(); const back = Math.max(...__S().map(s => Math.max(...s.points.slice(1).map((q, i) => s.points[i].y - q.y)))); __zoom(1); __clean(); const Z = []; let t = 0; for (let k = 0; k < 6; k++) for (let i = 0; i < 10; i++) Z.push([t += 4, 400 + k * 6 + i * .6, 300 + (k % 2 ? 12 - i * 1.2 : i * 1.2), p]); __pen(Z); return { ...h, back, zig: __S()[0].points.reduce((n, q, i, L) => n + (i > 1 && (q.y - L[i - 1].y) * (L[i - 1].y - L[i - 2].y) < 0 ? 1 : 0), 0) }; }, ios ? 0 : .4);
  ok(K.all > 2000 && K.n <= K.all * 2e-4, `筆尖往回彈一下再往前：沒有白色缺口（${K.n}／${K.all} 點）`, K); if (ios) ok(K.back < .5, '往回彈的那一點拿掉，不會有凸起', K);
  ok(K.zig >= 5, '真的寫鋸齒，每個折角都還在', K);
  if (a.errs.length) ok(false, '程式錯誤', a.errs.slice(0, 2)); await a.close(); console.log((bad ? '沒過 ' : '過 ') + kind + '\n' + out.join('\n')); return bad;
}
(async () => { const q = process.argv.slice(2); let n = 0; for (const k of q.length ? q : Object.keys(KIND)) n += await one(k); console.log(n ? n + ' 項沒過' : '全部通過'); process.exit(n ? 1 : 0); })();
