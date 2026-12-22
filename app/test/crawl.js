// 逐鍵走訪：從起點一路點開每個看得到的按鍵（最多 DEPTH 層），每一步都重新開 App、真的點下去，記下程式錯誤、沒反應、外觀問題、卡頓。
// node app/test/crawl.js 輸出資料夾 [tl|td|tp|ph|pd|pl] [learn|notes|files|split|lesson|text] [深度]
const fs = require('fs'), path = require('path'); const { open, sleep } = require('./h'), lint = require('./lint'), S = require('./scenes');
const [, , OUT = '/tmp/crawl', DEV = 'tl', SCENE = 'learn', DEPTH = '2'] = process.argv, PAR = +(process.env.PAR || 3), MAX = +(process.env.MAX || 400), SKIP = new RegExp(process.env.SKIP || '登出|^清除所有');
fs.mkdirSync(OUT, { recursive: true }); const D = S.DEV[DEV];
const frames = a => a.pg.frames().filter(f => /\.html/.test(f.url()) && !/engine/.test(f.url()));
const key = (f, i) => f.url().replace(/.*\//, '').replace(/[?#].*/, '') + ' ' + i.s;
async function look(a) { const out = [], bad = []; for (const f of frames(a)) { try { const own = await f.evaluate(() => { let w = window; try { while (w !== w.top) { const e = w.frameElement; if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; w = w.parent; } } catch (e) {} return true; }); if (!own) continue; const r = await f.evaluate(lint, { min: 30 }); r.items.forEach(i => out.push({ ...i, f: f.url().replace(/.*\//, '').replace(/[?#].*/, ''), k: key(f, i) })); r.bad.forEach(b => bad.push([f.url().replace(/.*\//, '').replace(/[?#].*/, ''), ...b])); } catch (e) { bad.push(['', '檢查失敗', '', e.message.slice(0, 80)]); } } return { items: out, bad }; }
async function hit(a, k) { const [pf, ...s] = k.split(' '), sel = s.join(' '); const f = frames(a).find(x => x.url().includes(pf)); if (!f) return 'noframe'; const h = await f.$(sel); if (!h) return 'gone'; await h.evaluate(e => e.scrollIntoViewIfNeeded && e.scrollIntoViewIfNeeded()).catch(() => {}); const b = await h.boundingBox(); if (!b) return 'nobox'; await a.pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); return ''; }
(async () => {
  const seen = new Set(), res = [], bads = new Map(); const q = [[]]; let n = 0, live = 0;
  const work = async () => { for (;;) { const p = q.shift(); if (!p) { if (!live) return; await sleep(300); continue; } if (n >= MAX) return; live++; const id = n++; let a = null;
    try { a = await open({ ...D, ...(S[SCENE].opt || {}) }); if (S[SCENE].go) await S[SCENE].go(a); let st = '', b0 = null, ms = 0;
      for (let i = 0; i < p.length; i++) { if (i === p.length - 1) { b0 = await a.pg.screenshot(); a.errs.length && (st += '(前面已有錯)'); } const r = await hit(a, p[i].k); if (r) { st += r + '@' + i; break; } await sleep(i === p.length - 1 ? 1300 : 1000); }
      const s1 = await a.pg.screenshot({ path: path.join(OUT, id + '.png') }); const lk = await look(a); const same = b0 && Buffer.compare(b0, s1) === 0; const lab = p.map(x => x.n || x.k.split(' ').pop()).join(' > ');
      res.push({ id, lab, k: p.map(x => x.k), st, same, errs: a.errs.slice(0, 4), cons: a.cons.slice(0, 3), dialogs: a.dialogs, n: lk.items.length });
      for (const b of lk.bad) { const kk = b.slice(0, 3).join(' '); if (!bads.has(kk)) bads.set(kk, [...b, id, lab]); }
      if (p.length < +DEPTH && !st.includes('@')) for (const i of lk.items) if (i.on && !i.clip && i.hit && !i.dis && !seen.has(i.k + '|' + i.n) && !SKIP.test(i.n)) { seen.add(i.k + '|' + i.n); q.push([...p, { k: i.k, n: i.n }]); }
    } catch (e) { res.push({ id, lab: p.map(x => x.n).join(' > '), fatal: e.message.slice(0, 200) }); } finally { if (a) await a.close().catch(() => {}); live--; } } };
  await Promise.all(Array.from({ length: PAR }, work)); res.sort((x, y) => x.id - y.id);
  fs.writeFileSync(path.join(OUT, 'res.json'), JSON.stringify({ res, bad: [...bads.values()] }, null, 1));
  console.log('走訪', res.length, '步'); for (const r of res) { r.errs = r.errs || []; r.cons = r.cons || []; r.dialogs = r.dialogs || []; } for (const r of res) if (r.fatal || r.errs.length || r.cons.length || r.same || r.st || r.dialogs.length) console.log(r.id, r.lab, r.fatal || '', r.same ? '【沒反應】' : '', r.st, r.errs.join(' ;; '), r.cons.join(' ;; '), r.dialogs.join());
  console.log('---- 外觀'); for (const b of bads.values()) console.log(b.join(' | '));
  if (res.some(r => r.fatal || r.errs && r.errs.length)) process.exitCode = 1;
})();
