// 圈選後按操作列（刪除、剪下、再製、改顏色）或復原、貼上、全選，畫面要馬上跟上，不用再滑一下。
// 被圈起來的筆跡畫在最上層的畫布；按鍵用手指點，沒有筆在紙上懸停（iPad 就是這樣），所以不會有別的事順便叫它重畫。
// node app/test/lassolive.js（APP_ROOT=資料夾 測別的版本；HOVER=1 點完讓滑鼠在紙上移一下，像 S Pen 懸停；OUT=資料夾 存截圖）
const { open, sleep } = require('./h');
(async () => {
  const O = process.env.OUT, a = await open({ touch: true }), m = a.pg.mouse;
  await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N();
  await N.evaluate(() => __hnqUI.set(s => ({ ...s, tool: 'lasso', panel: null })));
  const fr = await a.pg.mainFrame().evaluate(() => { const f = [...document.querySelectorAll('iframe')].find(f => /app-notes/.test(f.src)).getBoundingClientRect(); return [f.left, f.top]; });
  let bad = 0; const ok = (n, c, x) => { c || bad++; console.log(c ? '過' : '不過', n, x ?? ''); };
  const reset = () => N.evaluate(() => {
    const e = __hnqEditor(), p = e.doc.pages[0], S = []; e.clearSelection();
    const mk = (id, f) => { const pts = []; for (let k = 0; k < 40; k++) pts.push({ ...f(k / 39), p: .5 }); S.push({ id: id + Math.random(), pageId: p.id, kind: 'pen', createdAt: 0, style: { width: 5, opacity: 1, thinning: .6, smoothing: .55, streamline: .4, color: '#1d1d1f', brush: 'fountain' }, points: pts }); };
    mk('a', t => ({ x: 300 + t * 120, y: 300 + Math.sin(t * 9) * 30 })); mk('b', t => ({ x: 300 + t * 120, y: 400 })); mk('far', t => ({ x: 300 + t * 200, y: 650 }));
    e.doc.commit({ kind: 'strokes', removed: p.strokes, added: S }); e.goToPage(0); e.cam = { scale: 1.1, x: 640, y: 0 }; e.cameraChanged(); e.markDirty('live');
  });
  const lasso = async () => {
    const P = await N.evaluate(() => { const e = __hnqEditor(), r = e.host.getBoundingClientRect(), c = e.cam, g = e.r.slots[0]; return [[270, 240], [460, 240], [460, 430], [270, 430], [270, 240]].map(([x, y]) => [r.left + (x + g.x) * c.scale + c.x, r.top + (y + g.y) * c.scale + c.y]); });
    await m.move(P[0][0] + fr[0], P[0][1] + fr[1]); await m.down(); for (const p of P.slice(1)) await m.move(p[0] + fr[0], p[1] + fr[1], { steps: 6 }); await m.up(); await m.move(3, 3); await sleep(500);
    return N.evaluate(() => __hnqEditor().selectedStrokes.length);
  };
  const tap = async name => { const p = await N.evaluate(n => { const b = [...document.querySelectorAll('[role=toolbar][aria-label^="已選取"] button,[class*=_colors_] button')].find(b => n === '色' ? /^#/.test(b.getAttribute('aria-label') || '') && b.getAttribute('aria-label') !== '#1d1d1f' : (b.getAttribute('aria-label') || b.textContent).trim() === n); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, name); if (!p) throw Error('找不到按鍵 ' + name); await a.pg.touchscreen.tap(p[0] + fr[0], p[1] + fr[1]); };
  /* 現在最上層畫布的樣子，和重新畫一次的樣子要一樣 */
  const stale = async () => { await sleep(350); if (process.env.HOVER) { await m.move(fr[0] + 700, fr[1] + 700); await sleep(80); }
    return N.evaluate(async () => { const e = __hnqEditor(), L = e.r.live, X = e.r.lctx, get = () => X.getImageData(0, 0, L.width, L.height).data, A = get(); e.r.__lb = 'F'; e.markDirty('live'); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const B = get(); let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) + Math.abs(A[i + 3] - B[i + 3]) > 60) n++; return n; }); };
  const st = () => N.evaluate(() => { const e = __hnqEditor(); return { n: e.doc.pages[0].strokes.length, sel: e.selectedStrokes.length }; });
  const run = async (name, act, want) => { await reset(); await sleep(250); if (await lasso() !== 2) return ok(name + '（圈選）', false); await act(); await sleep(300); if (O) await a.pg.screenshot({ path: O + '/' + name + '.png' }); const n = await stale(), s = await st(); ok(name, !n && s.n === want[0] && s.sel === want[1], `沒跟上的點 ${n}，筆數 ${s.n}，圈著 ${s.sel}`); };
  await run('刪除', () => tap('刪除'), [1, 0]);
  await run('剪下', () => tap('剪下'), [1, 0]);
  await run('再製', () => tap('再製'), [5, 2]);
  await run('改顏色', async () => { await tap('改顏色'); await sleep(250); await tap('色'); }, [3, 2]);
  await run('刪除鍵', () => N.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))), [1, 0]);
  await run('刪除後復原', async () => { await tap('刪除'); await sleep(200); await N.evaluate(() => __hnqEditor().undo()); }, [3, 0]);
  await run('圈著時按復原、重做', async () => { await tap('改顏色'); await sleep(250); await tap('色'); await sleep(200); await N.evaluate(() => { __hnqEditor().undo(); __hnqEditor().redo(); }); }, [3, 0]);
  await run('複製後貼上', async () => { await tap('複製'); await sleep(150); await N.evaluate(() => __hnqEditor().paste()); }, [5, 2]);
  await run('全選', () => N.evaluate(() => { const e = __hnqEditor(); e.select(e.doc.pages[0].strokes.slice()); }), [3, 3]);
  const drag = dst => async () => { const b = await N.evaluate(() => { const e = __hnqEditor(), r = e.host.getBoundingClientRect(), c = e.cam, b = e.sel.bounds; return [r.left + b.x * c.scale + c.x, r.top + b.y * c.scale + c.y, b.w * c.scale, b.h * c.scale]; }); const x = b[0] + fr[0] + b[2] * dst, y = b[1] + fr[1] + b[3] * dst; await m.move(x, y); await m.down(); await m.move(x + 60, y + 50, { steps: 8 }); await m.up(); };
  await run('移動', drag(.5), [3, 2]); await run('縮放', drag(1), [3, 2]);
  console.log(a.errs); await a.close(); console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0);
})();
