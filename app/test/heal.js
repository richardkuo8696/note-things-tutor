// iPad 的畫布被系統弄丟（紙的四周全黑、整張不見）要自己補回來。node app/test/heal.js（約 25 秒）
const { open, sleep } = require('./h');
let bad = 0; const ok = (n, v, x) => { v || bad++; console.log(v ? '過' : '不過', n, v ? '' : JSON.stringify(x)); };
(async () => {
  const a = await open({ w: 1180, h: 820, ua: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 NoteThingsIOS/1' });
  await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(4000); const N = a.N();
  await N.evaluate(() => { const e = __hnqEditor(); e.doc.commit({ kind: 'strokes', removed: [], added: [{ id: 's1', pageId: e.doc.pages[0].id, kind: 'pen', createdAt: 0, style: { width: 12, opacity: 1, thinning: 0, smoothing: .5, streamline: .4, color: '#0a5bd8', brush: 'ballpoint' }, points: Array.from({ length: 30 }, (_, k) => ({ x: 200 + k * 10, y: 300, p: .5 })) }] }); }); await sleep(2500);
  const px = () => N.evaluate(() => { const e = __hnqEditor(), r = e.r, k = r.dpr * e.cam.scale, s = r.slots[0], g = (c, x, y) => [...c.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data]; const X = r.dpr * e.cam.x + (s.x + 350) * k, Y = r.dpr * e.cam.y + (s.y + 300) * k; return { side: g(r.paper, 2, r.paper.height / 2), page: g(r.paper, X, Y + 40 * k), ink: g(r.ink, X, Y), n: window.__ntHeal.fixed }; });
  const p0 = await px(), same = (p, q) => ['side', 'page', 'ink'].every(k => p[k].every((v, i) => Math.abs(v - q[k][i]) < 3)); ok('一開始是好的，也沒有多畫', p0.side[0] > 200 && p0.ink[3] > 200 && p0.n === 0, p0);
  const hurt = part => N.evaluate(part => { const e = __hnqEditor(), r = e.r, x = r.pctx; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; if (part) { x.fillRect(0, 0, (e.cam.x + r.slots[0].x * e.cam.scale) * r.dpr - 2, r.paper.height); } else { x.fillRect(0, 0, r.paper.width, r.paper.height); r.ictx.setTransform(1, 0, 0, 1, 0, 0); r.ictx.clearRect(0, 0, r.ink.width, r.ink.height); } window.__ntHeal.check(); }, part);
  await hurt(true); await sleep(1500); { const p = await px(); ok('紙的四周變黑：補回來', same(p, p0) && p.n === 1, p); }
  await hurt(false); await sleep(1500); { const p = await px(); ok('整張不見（筆跡也不見）：補回來', same(p, p0) && p.n === 2, p); }
  await sleep(2500); { const p = await px(); ok('補好之後不會一直重畫', p.n === 2, p.n); }
  await N.evaluate(() => { const r = __hnqEditor().r; r.ictx.setTransform(1, 0, 0, 1, 0, 0); r.ictx.clearRect(0, 0, r.ink.width, r.ink.height); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(800); { const p = await px(); ok('回到 App 會重畫一次', same(p, p0), p); }
  await N.evaluate(() => { const e = __hnqEditor(); e.setDesk('#000000'); }); await sleep(2500); { const p = await px(); ok('本來就是黑色的桌面不會誤判', p.n === 2, p.n); }
  ok('沒有程式錯誤', !a.errs.length, a.errs); await a.close(); console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
