// 12/28 用 iPad 測出來的問題，每個一項：跨頁圈選移動、貼上位置、文字方塊、圖片選取時兩指縮放、檔案頁蓋著時按刪除鍵、膠帶色盤、窄分割。
// node app/test/ipadbugs.js（約 60 秒；APP_ROOT=資料夾 測別的版本）
const { open, sleep } = require('./h');
let bad = 0; const ok = (n, v, x) => { v || bad++; console.log(v ? '過' : '不過', n, v ? '' : JSON.stringify(x)); };
async function start(w = 1180, h = 820) {
  const a = await open({ w, h, touch: true }), T = {}; await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500);
  const N = T.N = a.N(); T.a = a; T.c = await a.pg.context().newCDPSession(a.pg);
  T.f = () => a.pg.mainFrame().evaluate(() => { const r = [...document.querySelectorAll('iframe')].find(f => /app-notes/.test(f.src)).getBoundingClientRect(); return [r.left, r.top]; });
  T.put = L => N.evaluate(L => { const e = __hnqEditor(); e.clearSelection(); e.doc.commit({ kind: 'strokes', removed: e.doc.pages.flatMap(p => p.strokes), added: L.map(([i, x0, y0, x1, y1], n) => ({ id: 's' + n + Math.random(), pageId: e.doc.pages[i].id, kind: 'pen', createdAt: 0, style: { width: 5, opacity: 1, thinning: .6, smoothing: .55, streamline: .4, color: '#1d1d1f', brush: 'fountain' }, points: Array.from({ length: 30 }, (_, k) => ({ x: x0 + (x1 - x0) * k / 29, y: y0 + (y1 - y0) * k / 29, p: .5 })) })) }); }, L);
  T.xy = () => N.evaluate(() => __hnqEditor().doc.pages.map(p => p.strokes.map(s => [Math.round(s.points[0].x), Math.round(s.points[0].y)])));
  T.press = async re => { const p = await N.evaluate(s => { const re = new RegExp(s); for (const b of document.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (r.width < 4 || r.right < 0 || r.left > innerWidth) continue; if (![b.getAttribute('aria-label'), b.textContent.trim()].some(t => t && re.test(t))) continue; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (h && b.contains(h)) return [r.left + r.width / 2, r.top + r.height / 2]; } }, re); if (!p) throw Error('找不到按鍵 ' + re); const f = await T.f(); await a.pg.touchscreen.tap(p[0] + f[0], p[1] + f[1]); await sleep(700); };
  T.pinch = async (x, y, from, to) => { const t = (type, d) => T.c.send('Input.dispatchTouchEvent', { type, touchPoints: d == null ? [] : [{ x, y: y - d, id: 1 }, { x: x + 20, y: y + d, id: 2 }] }); await t('touchStart', from); for (let i = 1; i <= 12; i++) { await t('touchMove', from + (to - from) * i / 12); await sleep(12); } await t('touchEnd'); await sleep(900); };
  T.drag = async (x0, y0, x1, y1) => { const m = a.pg.mouse; await m.move(x0, y0); await m.down(); await m.move(x1, y1, { steps: 8 }); await m.up(); await sleep(400); };
  T.scale = () => N.evaluate(() => __hnqEditor().cam.scale); T.blocks = () => N.evaluate(() => (__hnqEditor().doc.pages[0].paper.template?.blocks || []).map(b => [b.kind, b.text, +b.x.toFixed(3), +b.y.toFixed(3)]));
  return T;
}
(async () => {
  let T = await start(), f = await T.f();
  await T.N.evaluate(() => { const e = __hnqEditor(); if (e.doc.pages.length < 2) e.addPage(); }); await sleep(1500);
  /* 1 跨兩頁圈選後移動：各自留在原本那一頁 */
  const H = await T.N.evaluate(() => __hnqEditor().r.slots[0].h); await T.put([[0, 200, H - 80, 320, H - 60], [1, 200, 60, 320, 80]]);
  await T.N.evaluate(() => { __hnqUI.set(s => ({ ...s, tool: 'lasso', panel: null })); const e = __hnqEditor(), g = e.r.slots[1]; e.cam = { ...e.cam, y: 400 - g.y * e.cam.scale }; e.cameraChanged(); e.select(e.doc.pages.flatMap(p => p.strokes)); }); await sleep(400);
  { const b = await T.N.evaluate(() => { const e = __hnqEditor(), r = e.host.getBoundingClientRect(), c = e.cam, b = e.sel.bounds; return [r.left + (b.x + b.w / 2) * c.scale + c.x, r.top + (b.y + b.h / 2) * c.scale + c.y]; }); await T.drag(b[0] + f[0], b[1] + f[1], b[0] + f[0] + 60, b[1] + f[1]); const v = await T.xy(); ok('跨兩頁圈選移動，各自留在看得到的那一頁', v[0].length === 1 && v[1].length === 1 && v[0][0][0] > 220, v); }
  /* 2、3 貼上：留在紙內、連貼會錯開 */
  await T.put([[0, 200, 200, 320, 230], [0, 200, 300, 320, 300]]);
  { const v = await T.N.evaluate(async () => { const e = __hnqEditor(), H = e.r.slots[0].h; e.select(e.doc.pages[0].strokes.slice()); e.copySelection(); e.clearSelection(); e.cam = { ...e.cam, y: e.r.size.h / 2 - (H - 6) * e.cam.scale }; e.cameraChanged(); e.paste(); const p = e.doc.pages[0], a = p.strokes.slice(2).flatMap(s => s.points.map(q => q.y)); return [Math.max(...a), H]; }); ok('在頁尾貼上，不會超出紙外', v[0] < v[1], v); }
  { const v = await T.N.evaluate(() => { const e = __hnqEditor(); e.goToPage(0); e.cam = { ...e.cam, y: 80 }; e.cameraChanged(); const n = e.doc.pages[0].strokes.length; e.paste(); e.paste(); e.paste(); return e.doc.pages[0].strokes.slice(n).filter((_, i) => !(i % 2)).map(s => Math.round(s.points[0].x)); }); ok('連貼三次會錯開', new Set(v).size === 3, v); }
  /* 4 檔案頁蓋著時按刪除鍵，看不到的筆跡不能動 */
  await T.N.evaluate(() => { const e = __hnqEditor(); __hnqUI.set(s => ({ ...s, tool: 'lasso' })); e.select(e.doc.pages[0].strokes.slice()); }); const n0 = (await T.xy())[0].length; await T.press('^筆記庫'); await T.a.pg.keyboard.press('Backspace'); await sleep(400); { const n1 = (await T.xy())[0].length; ok('檔案頁蓋著時按刪除鍵，筆跡還在', n1 === n0, [n0, n1]); }
  await T.a.close();
  /* 5～7 文字方塊 */
  T = await start(); f = await T.f(); await T.N.evaluate(() => window.__nqTextBox()); await sleep(900); await T.a.pg.keyboard.type('abc'); await sleep(200);
  const off = () => T.N.evaluate(() => { const t = document.getElementById('nqTxEd').getBoundingClientRect(), e = __hnqEditor(), r = e.host.getBoundingClientRect(); return [(t.left + 10 - r.left - e.cam.x) / e.cam.scale, (t.top + 6 - r.top - e.cam.y) / e.cam.scale, parseFloat(getComputedStyle(document.getElementById('nqTxEd')).fontSize) / e.cam.scale]; });
  { const p = await off(), s = await T.scale(); await T.pinch(700 + f[0], 600, 60, 110); const q = await off(), z = await T.scale(); ok('打字中兩指縮放，輸入框跟著紙', z > s * 1.2 && p.every((x, i) => Math.abs(x - q[i]) < 1.5), [p, q, s, z]); }
  await T.press('^完成$'); await T.N.evaluate(() => { const e = __hnqEditor(); e.cam = { x: 590, y: 80, scale: 1.4 }; e.cameraChanged(); }); await sleep(300);
  { await T.N.evaluate(() => { const V = window.__nqImg, p = V.curPid(); V.pick(p, 0); }); await sleep(400); await T.press('^編輯文字$'); await T.press('^復原$'); await sleep(500); const b = await T.blocks(); ok('改文字時按復原，不會變兩份', b.length <= 1, b); }
  await T.N.evaluate(() => { document.activeElement?.blur?.(); const e = __hnqEditor(); window.__nqImg.setBlocks(e.doc.pages[0], [], 'z'); }); await sleep(500); await T.N.evaluate(() => window.__nqTextBox()); await sleep(900); await T.a.pg.setViewportSize({ width: 1180, height: 460 }); await sleep(600);
  for (let i = 0; i < 16; i++) { await T.a.pg.keyboard.type('line' + i); await T.a.pg.keyboard.press('Enter'); } await sleep(500);
  { const v = await T.N.evaluate(() => [document.getElementById('nqTxEd').getBoundingClientRect().bottom, innerHeight]); ok('鍵盤開著打很多行，最後一行看得到', v[0] <= v[1], v); await T.a.pg.keyboard.press('Control+Home'); await T.a.pg.keyboard.type('x'); await sleep(300); }
  await T.a.pg.setViewportSize({ width: 1180, height: 820 }); await sleep(600); await T.press('^完成$');
  /* 8 圖片（這裡用文字方塊，同一種選取框）選取時兩指縮放整張紙 */
  { await T.N.evaluate(() => { const e = __hnqEditor(); e.goToPage(0); window.__nqImg.setBlocks(e.doc.pages[0], [{ kind: 'text', x: .2, y: .1, w: .5, h: .3, text: 'abc', size: 15, dark: true }], 'y'); }); await sleep(900); await T.N.evaluate(() => window.__nqImg.pick(__hnqEditor().doc.pages[0].id, 0)); await sleep(500);
    const b = await T.blocks(), s = await T.scale(), r = await T.N.evaluate(() => { const r = document.getElementById('nqImgBox').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await T.pinch(r[0] + f[0], r[1] + f[1], 40, 90); const b2 = await T.blocks(), z = await T.scale(); ok('選取中兩指放大的是紙，物件不會被拖走', z > s * 1.2 && JSON.stringify(b) === JSON.stringify(b2), [b, b2, s, z]); }
  await T.a.close();
  /* 9 膠帶色盤不蓋住 AI 輸入框 */
  T = await start(); await T.press('^顯示 AI 對話$'); await sleep(800); await T.N.evaluate(() => window.__nqStick.tape ? window.__nqStick.tape(true) : 0); await T.N.evaluate(() => { if (!document.documentElement.classList.contains('nt-tape')) { document.getElementById('nqMore')?.click(); } }); await sleep(600); if (!await T.N.evaluate(() => document.documentElement.classList.contains('nt-tape'))) await T.press('^膠帶$'); await sleep(900);
  { const v = await T.N.evaluate(() => { const a = document.getElementById('ntTape').getBoundingClientRect(), b = document.querySelector('main [class*="_dock_"] form').getBoundingClientRect(); return [a.top, a.bottom, b.top, b.bottom]; }); ok('膠帶色盤不蓋住 AI 輸入框', v[1] <= v[2] && v[0] > 0, v); }
  await T.a.close();
  /* 11～15 第二輪 */
  T = await start(); f = await T.f();
  await T.put([[0, 200, 200, 320, 230], [0, 200, 210, 320, 240], [0, 200, 220, 320, 250]]);
  { const v = await T.N.evaluate(() => { const e = __hnqEditor(), I = () => e.doc.pages[0].strokes.map(s => s.id).join(), a = I(), o = [a]; e.select([e.doc.pages[0].strokes[0]]); e.deleteSelection(); e.undo(); o.push(I()); e.select([e.doc.pages[0].strokes[0]]); e.recolorSelection('#ff0000'); e.undo(); o.push(I()); e.redo(); e.undo(); o.push(I()); return o; }); ok('刪除、改顏色後復原，上下層順序跟原本一樣', new Set(v).size === 1, v); }
  { const box = { kind: 'text', x: .25, y: .3, w: .3, h: .06, text: 'abc', size: 15, dark: true }; const set = async () => { await T.put([[0, 220, 420, 400, 440]]); await T.N.evaluate(b => { const e = __hnqEditor(); window.__nqImg.setBlocks(e.doc.pages[0], [b], 'q' + Math.random()); __hnqUI.set(s => ({ ...s, tool: 'lasso', panel: null })); e.goToPage(0); }, box); await sleep(700); };
    const S = (x, y) => T.N.evaluate(([x, y]) => { const e = __hnqEditor(), r = e.host.getBoundingClientRect(), g = e.r.slots[0]; return [r.left + (g.x + x) * e.cam.scale + e.cam.x, r.top + (g.y + y) * e.cam.scale + e.cam.y]; }, [x, y]);
    const loop = async () => { const P = []; for (const [x, y] of [[170, 310], [470, 310], [470, 470], [170, 470], [170, 312]]) { const q = await S(x, y); P.push([q[0] + f[0], q[1] + f[1]]); } const m = T.a.pg.mouse; await m.move(...P[0]); await m.down(); for (const q of P.slice(1)) await m.move(...q, { steps: 8 }); await m.up(); await sleep(500); };
    const st = () => T.N.evaluate(() => ({ s: __hnqEditor().doc.pages[0].strokes.map(s => Math.round(s.points[0].x)), b: (__hnqEditor().doc.pages[0].paper.template?.blocks || []).map(b => +b.x.toFixed(3)), box: document.getElementById('nqImgBox').classList.contains('on'), sel: __hnqEditor().selectedStrokes.length }));
    await set(); await loop(); let v = await st(); ok('文字方塊和筆跡一起圈到，只有一個選取', v.sel === 1 && !v.box, v);
    const c = await S(320, 380); await T.drag(c[0] + f[0], c[1] + f[1], c[0] + f[0] + 60, c[1] + f[1]); v = await st(); ok('拖曳時一起移動', v.s[0] > 230 && v.b[0] > .26 && Math.abs((v.s[0] - 220) / 794 - (v.b[0] - .25)) < .004 && v.sel === 1, v);
    await T.N.evaluate(() => __hnqEditor().undo()); v = await st(); ok('按一次復原就一起回去', v.s[0] === 220 && v.b[0] === .25, v);
    await loop(); await T.press('^刪除$'); v = await st(); ok('按刪除兩個一起刪掉', !v.s.length && !v.b.length, v); await T.N.evaluate(() => __hnqEditor().undo()); v = await st(); ok('刪除後復原，兩個都回來', v.s.length === 1 && v.b.length === 1, v); }
  { const v = await T.N.evaluate(() => { const e = __hnqEditor(); while (e.doc.pages.length < 2) e.addPage(); return e.r.slots[0].h; }); await T.put([[0, 200, v - 80, 260, v - 60], [1, 200, 60, 260, 80]]);
    const k = await T.N.evaluate(() => { const e = __hnqEditor(); e.select(e.doc.pages.flatMap(p => p.strokes)); const b = e.sel.bounds; e.startScale(b, { x: b.x + b.w, y: b.y + b.h }); const hi = e.__sz.hi; e.mode = 'idle'; e.__sz = null; e.clearSelection(); return hi; }); ok('跨頁圈選可以從角落放大', k > 1.5, k); }
  await T.N.evaluate(() => { const e = __hnqEditor(); e.goToPage(0); window.__nqTextBox(); }); await sleep(900); await T.a.pg.setViewportSize({ width: 1180, height: 460 }); await sleep(600); for (let i = 0; i < 20; i++) { await T.a.pg.keyboard.type('line' + i); await T.a.pg.keyboard.press('Enter'); } await sleep(700);
  { const v = await T.N.evaluate(() => { const r = document.getElementById('nqTxDone').getBoundingClientRect(); return [r.top, r.bottom, r.right, innerHeight, innerWidth]; }); ok('打很多行時「完成」還在鍵盤上面', v[0] >= 0 && v[1] <= v[3] && v[2] <= v[4], v); } await T.press('^完成$'); await T.a.pg.setViewportSize({ width: 1180, height: 820 }); await sleep(500); await T.a.close();
  /* 10 窄分割「更多」沒被切掉 */
  T = await start(375, 820); { const v = await T.N.evaluate(() => { const b = document.getElementById('lnMoN').getBoundingClientRect(), p = document.getElementById('lnMoN').parentElement.getBoundingClientRect(); return [b.right, p.right, b.width]; }); ok('寬 375 時「更多」看得到、按得到', v[0] <= v[1] && v[2] >= 36, v); } ok('沒有程式錯誤', !T.a.errs.length, T.a.errs); await T.a.close();
  console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
