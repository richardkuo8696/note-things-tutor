// 視角：停在第 3 頁下方寫字，做各種操作，畫面都要留在原本的地方（app/view-keep.js）。node app/test/viewkeep.js（分三組同時跑，約 1 分鐘；SHOT=檔名前綴 會存圖）
const { open, sleep } = require('./h'), S = process.env.SHOT, G = process.env.VK_G;
if (G === undefined) { let bad = 0, n = 3; for (let g = 0; g < 3; g++) { const c = require('child_process').spawn(process.execPath, [__filename], { env: { ...process.env, VK_G: g } }); let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', k => { bad += k ? 1 : 0; process.stdout.write('— 第 ' + (g + 1) + ' 組\n' + o); if (!--n) { console.log(bad ? '有沒過的' : '三組全部通過'); process.exit(bad ? 1 : 0); } }); } }
else (async () => {
  let bad = 0; const ok = (t, v, x) => { v || bad++; console.log(v ? '過' : '沒過', t, x === undefined ? '' : JSON.stringify(x)); };
  const a = await open({ w: 1280, h: 800, touch: true, dpr: 1 }), pg = a.pg, top = pg.mainFrame();
  const mode = async m => { await top.evaluate(m => { const b = document.getElementById('bSplit'); m === 'S' ? b.classList.contains('on') || b.click() : document.querySelector('#seg button[data-m=' + m + ']').click(); }, m); await sleep(2600); };
  await mode('N'); await sleep(1500); const N = () => a.N(), run = (f, ...x) => N().evaluate(f, ...x);
  await run(() => { const E = __hnqEditor(); while (E.doc.pages.length < 5) E.doc.addPage(); const p = E.doc.pages[2], pts = []; for (let k = 0; k < 40; k++) pts.push({ x: 200 + k * 6, y: 980 + Math.sin(k / 3) * 14, p: .5 }); E.doc.commit({ kind: 'strokes', removed: [], added: [{ id: 'mk', pageId: p.id, kind: 'pen', createdAt: 0, style: { width: 4, opacity: 1, thinning: .6, smoothing: .55, streamline: .4, color: '#1d1d1f', brush: 'fountain' }, points: pts }] }); });
  await sleep(900);
  /* 記號（第 3 頁 y=980）放在畫面 62% 高的地方，像寫到一半 */
  const park = async () => { await run(() => { const E = __hnqEditor(), i = E.doc.pages.findIndex(p => p.strokes.some(s => s.id === 'mk')), z = E.r.slots[i]; Object.getPrototypeOf(E).fitWidth.call(E); E.cam = { ...E.cam, y: E.r.size.h * .62 - (z.y + 980) * E.cam.scale }; E.cameraChanged(); }); await sleep(700); };
  const at = () => run(() => { const E = __hnqEditor(), i = E.doc.pages.findIndex(p => p.strokes.some(s => s.id === 'mk')), z = E.r.slots[i], c = E.cam; return i < 0 ? null : { y: Math.round(c.y + (z.y + 980) * c.scale), x: Math.round(c.x + (z.x + 320) * c.scale), s: +c.scale.toFixed(3), w: E.r.size.w, h: E.r.size.h, sc: document.scrollingElement.scrollTop + document.body.scrollTop }; });
  const same = (p, q, e = 2) => !!p && !!q && Math.abs(p.y - q.y) <= e && Math.abs(p.x - q.x) <= e && Math.abs(p.s - q.s) < .01 && !q.sc;
  const seen = q => !!q && q.y > 90 && q.y < q.h - 10 && q.x > 0 && q.x < q.w && !q.sc;
  let no = 0; const step = async (name, f, back, wait = 2300) => { if (no++ % 3 !== +G) return; await park(); const p = await at(); await f(); await sleep(wait); let q = await at(); if (back) { ok(name + '：寫的地方還在畫面裡', seen(q), q); if (S) await pg.screenshot({ path: S + '-' + name + '.png' }); await back(); await sleep(wait); q = await at(); ok(name + '，再回來：一模一樣', same(p, q), [p, q]); } else ok(name, same(p, q), [p, q]); };
  const btn = l => run(l => { const b = document.querySelector('button[aria-label="' + l + '"]'); if (!b) throw Error('沒有 ' + l); b.click(); }, l);
  const size = (w, h) => pg.setViewportSize({ width: w, height: h }), set = o => run(o => __hnqSet.set(s => ({ ...s, ...o, toolbar: { ...s.toolbar, ...(o.toolbar || {}) } })), o);
  await step('去學習頁再回來', async () => { await mode('L'); await mode('N'); });
  await step('並排', () => mode('S'), () => mode('N'));
  await step('轉直向', () => size(800, 1280), () => size(1280, 800));
  await step('鍵盤彈出又收起', async () => { const p = await at(); await size(1280, 430); await sleep(2300); const q = await at(); ok('鍵盤彈出時紙不動', same(p, q), [p, q]); await size(1280, 800); });
  await step('快速進出並排', async () => { for (const m of ['S', 'N', 'S', 'N']) { await top.evaluate(m => { const b = document.getElementById('bSplit'); m === 'S' ? b.classList.contains('on') || b.click() : document.querySelector('#seg button[data-m=' + m + ']').click(); }, m); await sleep(180); } });
  await step('收起工具列', () => run(() => __hnqUI.set(s => ({ ...s, toolbarOpen: false }))), () => run(() => __hnqUI.set(s => ({ ...s, toolbarOpen: true }))));
  const side0 = await run(() => JSON.stringify(__hnqSet.get().toolbar)); console.log('工具列設定', side0);
  await step('換慣用手', () => set({ hand: 'left' }), () => set({ hand: 'right' }));
  await step('復原再重做', async () => { await run(() => { const E = __hnqEditor(), p = E.doc.pages[0]; E.doc.commit({ kind: 'strokes', removed: [], added: [{ ...E.doc.pages[2].strokes[0], id: 'tmp', pageId: p.id }] }); E.undo(); E.redo(); E.undo(); }); });
  await step('前面插入一頁', () => run(() => { const E = __hnqEditor(), P = E.doc.pages, b = E.doc.blankPage(P[0].paper); E.doc.commit({ kind: 'pages', before: P, after: [P[0], b, ...P.slice(1)] }); }), () => run(() => __hnqEditor().undo()));
  await step('刪掉這頁再復原', async () => { await run(() => { const E = __hnqEditor(); E.doc.removePage(E.currentPageId); }); await sleep(500); await run(() => __hnqEditor().undo()); });
  await step('加書籤', () => run(() => { const E = __hnqEditor(), P = E.doc.pages; E.doc.commit({ kind: 'pages', before: P, after: P.map((p, i) => i === 2 ? { ...p, title: '重點' } : p) }); }));
  await step('換深色外觀再換回來', async () => { await pg.emulateMedia({ colorScheme: 'dark' }); await sleep(2000); const q = await at(); ok('換成深色時不動', q.y === 496, q); await pg.emulateMedia({ colorScheme: 'light' }); });
  const id = await run(() => __hnqLib().get().currentId);
  await step('重新打開同一本', () => run(id => __hnqOpen(id), id));
  await step('換另一本再回來', async () => { await run(() => __hnqNewNb({ title: '另一本', subjectId: null })); await sleep(1500); await run(id => __hnqOpen(id), id); });
  if (G === '0') { const o = await run(async () => { await __hnqNewNb({ title: '新的一本', subjectId: null }); await new Promise(r => setTimeout(r, 1800)); const E = __hnqEditor(); return [E.cam.y, __nqTopY(), E.pageIndex]; }); ok('全新的一本從第一頁最上面開始', Math.abs(o[0] - o[1]) < 2 && !o[2], o); await run(id => __hnqOpen(id), id); await sleep(1500); }
  await step('把 App 關掉重開', async () => { await sleep(2500); await pg.reload(); await sleep(4500); await mode('N'); await sleep(1500); });
  await step('關掉前在並排，重開後單頁', async () => { await mode('S'); await sleep(1500); await pg.reload(); await sleep(4500); await mode('N'); await sleep(1500); });
  /* 真的用筆寫：寫完、換工具、打開面板再關 */
  await step('每一顆工具按鈕按過一輪', async () => { const L = await run(() => [...document.querySelectorAll('nav[aria-label="工具列"] button')].map(b => b.getAttribute('aria-label')).filter(l => l && !/全螢幕|離開|語音|上課/.test(l))); console.log('工具', L.join('、')); for (const l of L) { await run(l => document.querySelector('nav[aria-label="工具列"] button[aria-label="' + l + '"]')?.click(), l); await sleep(260); await pg.keyboard.press('Escape'); await sleep(120); } await run(() => __hnqUI.set(s => ({ ...s, panel: null, tool: 'pen' }))); });
  /* 放大來看的時候也一樣 */
  if (G === '1') {
  await run(() => { const E = __hnqEditor(), i = E.doc.pages.findIndex(p => p.strokes.some(s => s.id === 'mk')), z = E.r.slots[i]; E.cam = { scale: 2.6, x: 500 - (z.x + 320) * 2.6, y: 500 - (z.y + 980) * 2.6 }; E.cameraChanged(); }); await sleep(500);
  { const p = await at(); await mode('S'); const q = await at(); ok('放大時並排：寫的地方還在畫面裡', seen(q), q); await mode('N'); const r = await at(); ok('放大時並排再回來：一模一樣', same(p, r), [p, r]); await mode('L'); await mode('N'); ok('放大時去學習頁再回來', same(p, await at())); await sleep(600); await run(id => __hnqOpen(id), id); await sleep(1500); ok('放大時重新打開', same(p, await at())); }
  }
  if (G === '2') {
  /* 文字方塊在畫面下半部，鍵盤跳出來 */
  await park(); { const p = await at(); await run(() => window.__nqTextBox()); await sleep(700); const g = () => run(() => { const r = document.getElementById('nqTxEd').getBoundingClientRect(), E = __hnqEditor(); return [r.top - E.cam.y, r.bottom, innerHeight, E.cam.y].map(Math.round); });
    const u = await g(); await size(1280, 330); await sleep(1200); const v = await g(); ok('打字時輸入框沒被鍵盤蓋住、還貼在紙上原位', v[1] <= v[2] && Math.abs(u[0] - v[0]) <= 1, [u, v]); if (S) await pg.screenshot({ path: S + '-鍵盤打字.png' });
    await size(1280, 800); await sleep(1200); const w = await g(); ok('鍵盤收起，紙回到打字前的位置', Math.abs(w[3] - u[3]) <= 1 && Math.abs(w[0] - u[0]) <= 1, [u, w]); await run(() => document.getElementById('nqTxDone').click()); await sleep(600); }
  /* 停在最上面的，換大小後還是對齊工具列下緣 */
  await run(() => __hnqEditor().goToPage(0)); await sleep(1200); await mode('S'); { const o = await run(() => [__hnqEditor().cam.y, __nqTopY()]); ok('在第一頁最上面時，並排後沒被工具列蓋住', Math.abs(o[0] - o[1]) < 3, o); } await mode('N'); { const o = await run(() => [__hnqEditor().cam.y, __nqTopY()]); ok('再回來也對齊', Math.abs(o[0] - o[1]) < 3, o); }
  /* 他自己要去的地方還是會去 */
  await park(); await run(() => __hnqEditor().addPage()); await sleep(1500); { const o = await run(() => [__hnqEditor().pageIndex, __hnqEditor().doc.pages.length]); ok('按新增頁面會到新的那頁', o[0] === 3, o); }
  await run(() => __hnqEditor().goToPage(1)); await sleep(1300); ok('跳頁照樣有用', await run(() => __hnqEditor().pageIndex) === 1);
  }
  ok('沒有錯誤', !a.errs.length, a.errs); await a.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
