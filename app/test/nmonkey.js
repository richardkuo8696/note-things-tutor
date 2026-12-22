// 筆記亂按測試：寫字、換工具、換頁、翻筆記本、進檔案、並排、旋轉、切背景；確認字不會無故不見，最後還寫得進去、重開後一筆不少。
// node app/test/nmonkey.js [種子數] [每輪步數] [tl|td|tp] [從第幾個種子]；PAR=3
const fs = require('fs'), path = require('path'); const { open, sleep } = require('./h'), lint = require('./lint'), S = require('./scenes');
const N = +(process.argv[2] || 8), STEPS = +(process.argv[3] || 24), DEV = process.argv[4] || 'tl', FROM = +(process.argv[5] || 1), PAR = +(process.env.PAR || 3), OUT = process.env.OUT || '/tmp/monkey'; fs.mkdirSync(OUT, { recursive: true });
const SKIP = /登出|清除所有|刪除全部|重新載入|恢復備份|永久刪除|清空垃圾桶/, rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const frames = a => a.pg.frames().filter(f => /\.html/.test(f.url()) && !/engine/.test(f.url()));
const shown = f => f.evaluate(() => { let w = window; try { while (w !== w.top) { const e = w.frameElement; if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; w = w.parent; } } catch (e) {} return true; }).catch(() => false);
async function items(a, re) { const o = []; for (const f of frames(a)) if (await shown(f)) { const r = await f.evaluate(lint, { min: 30 }).catch(() => null); if (r) r.items.forEach(i => { if (i.on && !i.clip && i.hit && !i.dis && !SKIP.test(i.n || '') && (!re || re.test(i.n || ''))) o.push({ f, i }); }); } return o; }
async function tapItem(a, x) { const h = await x.f.$(x.i.s), b = h && await h.boundingBox(); if (!b) return '（不見了）'; await a.pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); return ''; }
const snap = a => a.N().evaluate(() => { const L = window.__hnqLib().get(), e = window.__hnqEditor(), n = L.index.notebooks.find(x => x.id === L.currentId); return { cur: L.currentId, trashed: !!(n && n.trashedAt), pages: e.doc.pages.length, ink: e.doc.pages.reduce((s, p) => s + p.strokes.length, 0), tool: e.tool && (e.tool.kind || e.tool.type || e.tool.name || e.tool.id) }; }).catch(() => null);
const draw = async (a, R, spot) => { const v = a.pg.viewportSize(), x = spot ? v.width * .4 : v.width * (.2 + R() * .55), y = v.height * (.3 + R() * .35), m = a.pg.mouse; await m.move(x, y); await m.down(); await m.move(x + 90, y + 30, { steps: 8 }); await m.up(); };
const ACT = [[9, async (a, R) => { const L = await items(a); if (!L.length) return '沒有按鍵'; const x = L[Math.floor(R() * L.length)]; return '點「' + (x.i.n || x.i.s) + '」' + await tapItem(a, x); }],
  [6, async (a, R) => { await draw(a, R); return '畫一筆'; }], [2.5, async a => { await S.tab(a, '筆記').catch(() => {}); return '到筆記'; }], [1.5, async a => { await S.tab(a, '檔案').catch(() => {}); return '到檔案'; }], [1, async a => { await S.tab(a, '並排筆記').catch(() => {}); return '並排'; }], [.6, async a => { await S.tab(a, '學習').catch(() => {}); return '到學習'; }],
  [1.2, async a => { const v = a.pg.viewportSize(); await a.pg.setViewportSize({ width: v.height, height: v.width }); return '旋轉'; }], [1, async a => { await a.hide(true); await sleep(1500); await a.hide(false); return '切到背景再回來'; }], [1.2, async a => { await a.pg.keyboard.press('Escape'); return 'Esc'; }],
  [1.5, async (a, R) => { const v = a.pg.viewportSize(); await a.pg.mouse.move(v.width * .5, v.height * .5); await a.pg.mouse.wheel(0, R() < .5 ? 400 : -400); return '捲動'; }]];
const W = ACT.reduce((s, x) => s + x[0], 0), pick = R => { let r = R() * W; for (const x of ACT) if ((r -= x[0]) < 0) return x[1]; return ACT[0][1]; };
const LESS = /橡皮|復原|重做|刪|垃圾|剪|清|移除|套索|還原|轉文字/;
async function run(seed) { const R = rnd(seed * 104729), log = [], why = []; let a;
  try { a = await open({ ...S.DEV[DEV] }); await S.notes.go(a); await draw(a, R, 1); await sleep(600); const v0 = a.pg.viewportSize(); let p = await snap(a), er = '';
    for (let i = 0; i < STEPS; i++) { const e0 = a.errs.length; let m = ''; try { m = await pick(R)(a, R); } catch (e) { m = '（這一步沒做成：' + e.message.slice(0, 60) + '）'; } log.push(m); await sleep(500 + R() * 900); if (a.errs.length > e0) why.push('第 ' + (i + 1) + ' 步 ' + m + ' 出錯 ' + a.errs[e0]);
      if (/點「/.test(m)) er = LESS.test(m) ? m : /筆/.test(m) ? '' : er; const s = await snap(a); if (s && p && s.cur === p.cur && s.ink < p.ink && !er && !/橡皮|eraser|lasso/i.test(String(s.tool))) why.push(`第 ${i + 1} 步 ${m} 後字從 ${p.ink} 筆變 ${s.ink} 筆`); if (s && s.trashed) why.push('還開著垃圾桶裡的筆記本'); p = s || p; }
    await a.sh(path.join(OUT, 'n' + DEV + seed + 'a.png'));
    /* 收尾：回到筆記頁，選筆，再寫一筆 */
    await a.pg.setViewportSize(v0); for (let i = 0; i < 4; i++) { await a.pg.keyboard.press('Escape'); await sleep(250); } await S.tab(a, '筆記').catch(() => {}); await sleep(800); for (let i = 0; i < 3; i++) { await a.pg.keyboard.press('Escape'); await sleep(250); }
    const pen = (await items(a, /^(筆|鋼筆|.*鋼筆)$/))[0]; if (!pen) why.push('回到筆記頁找不到筆'); else { await tapItem(a, pen); await sleep(700); await a.pg.keyboard.press('Escape'); await sleep(500); }
    const s1 = await snap(a); await draw(a, () => .5, 1); await sleep(900); const s2 = await snap(a); if (!s1 || !s2 || s2.ink !== s1.ink + 1) why.push('最後寫不進去 ' + JSON.stringify([s1, s2])); await a.sh(path.join(OUT, 'n' + DEV + seed + 'b.png'));
    for (const f of frames(a)) if (await shown(f)) { const r = await f.evaluate(lint, { min: 30 }).catch(() => null); if (r) r.bad.filter(b => !/#lnRt|#lnTr|#nqSw/.test(b.join(' '))).forEach(b => why.push('外觀 ' + b.slice(0, 4).join(' '))); }
    await sleep(3500); await a.pg.reload(); await sleep(5000); await S.notes.go(a); await sleep(1500); const s3 = await snap(a); if (!s3 || s3.cur !== s2.cur || s3.ink !== s2.ink || s3.pages !== s2.pages) why.push('重開後不一樣 ' + JSON.stringify([s2, s3]));
    a.dialogs.length && why.push('跳出瀏覽器視窗 ' + a.dialogs[0]); a.cons.length && why.push('主控台 ' + a.cons[0]); a.errs.length && !why.length && why.push('錯誤 ' + a.errs[0]);
  } catch (e) { why.push('掛掉 ' + e.message.slice(0, 200)); } finally { if (a) await a.close().catch(() => {}); }
  console.log((why.length ? '不過 ' : '過 ') + DEV + seed + (why.length ? '\n   ' + [...new Set(why)].join('\n   ') + '\n   步驟：' + log.join(' → ') : '')); return why.length; }
(async () => { let k = FROM, bad = 0; await Promise.all(Array.from({ length: PAR }, async () => { while (k < FROM + N) if (await run(k++)) bad++; })); console.log(bad ? bad + '／' + N + ' 輪有問題' : N + ' 輪全過'); process.exit(bad ? 1 : 0); })();
