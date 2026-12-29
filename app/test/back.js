// 返回鍵：一層一層退回上一個畫面。node app/test/back.js [情境…]（不給就全跑，約 1 分鐘）
// 用 App 外殼叫的 __ntBack()；情境 web 用瀏覽器自己的上一頁
const { open, sleep } = require('./h');
const T = ['微積分 期中複習', '電路學', '數位邏輯', '國文 赤壁賦', '普物 Ch.7', '單字 Unit 3', '線性代數', '電子學 BJT', '英文作文', '計概 二進位', '自控', '電磁學', '工程倫理', '物理實驗', '程式設計', '化學', '歷史', '地理', '素描', '公民'];
async function start(o = {}) {
  const a = await open({ page: 'app.html', w: 1280, h: 800, wait: 5000, ...o }), pg = a.pg;
  for (let i = 0; i < 80 && !(a.N() && await a.N().evaluate(() => !!(window.__hnqLib && __hnqLib().get().ready && window.__ntFiles)).catch(() => 0)); i++) await sleep(250);
  await a.N().evaluate(async T => { for (let i = 0; i < T.length; i++) await __hnqNewNb({ title: T[i], subjectId: null }); }, T); await sleep(1500);
  a.at = () => pg.evaluate(() => { const c = document.body.classList, w = document.getElementById('fN').contentWindow, s = w.__hnqLib().get(), n = s.index.notebooks.find(x => x.id === s.currentId), at = c.contains('S') ? '並排' : c.contains('L') ? '學習' : '筆記';
    return at === '學習' ? at : at + (w.__ntFiles.shown() ? '/檔案/' + w.__ntFilesApi.sel() : '/' + (n && n.title)); });
  a.y = () => a.N().evaluate(() => Math.round(document.getElementById('nfList').scrollTop));
  a.tapEl = async (f, sel, txt) => { const h = await f.evaluateHandle(([sel, txt]) => [...document.querySelectorAll(sel)].find(e => e.offsetWidth && (!txt || (e.ariaLabel || '').startsWith(txt) || e.textContent.trim().startsWith(txt))), [sel, txt]); const e = h.asElement(); if (!e) throw Error('找不到 ' + sel + ' ' + (txt || '')); const b = await e.boundingBox(); await pg.mouse.click(b.x + Math.min(b.width / 2, 60), b.y + b.height / 2); await sleep(1500); };
  a.files = () => a.tapEl(pg, '#bFolder'); a.seg = m => a.tapEl(pg, '#seg button[data-m=' + m + ']'); a.nb = t => a.tapEl(a.N(), '#nfList .nfItem', t); a.dir = t => a.tapEl(a.N(), '#nfFolders button', t);
  a.back = async () => { const r = await pg.evaluate(() => window.__ntBack()); await sleep(1500); return r; };
  a.is = async (want, why) => { const g = await a.at(), ok = g === want; if (!ok) a.bad++; console.log((ok ? '  過 ' : '  錯 ') + why + '：' + g + (ok ? '' : '（應該是 ' + want + '）')); return ok; };
  a.ok = (v, why) => { if (!v) a.bad++; console.log((v ? '  過 ' : '  錯 ') + why); }; a.bad = 0; return a;
}
const C = {
  /* 他說的那個情境：檔案頁 → 點一個檔案 → 返回 */
  file: async a => { await a.files(); await a.dir('筆記'); await a.is('筆記/檔案/note', '檔案頁的筆記資料夾');
    await a.N().evaluate(() => { document.getElementById('nfList').scrollTop = 1e6; }); await sleep(300); const y = await a.y(); await a.nb('電路學'); await a.is('筆記/電路學', '點進檔案');
    a.ok(await a.back() === 1, '返回有處理'); await a.is('筆記/檔案/note', '返回檔案頁、同一個資料夾'); const y2 = await a.y(); a.ok(y > 50 && Math.abs(y - y2) < 3, '捲到的位置一樣 ' + y + ' → ' + y2);
    await a.back(); await a.is('筆記/檔案/all', '再返回'); await a.back(); await a.is('學習', '再返回');
    a.ok(await a.back() === 1, '沒有上一個了：先提示'); await a.is('學習', '還在'); await sleep(1200); a.ok(await a.pg.evaluate(() => '' + window.__ntBack() + window.__ntBack()) === '10', '隔太久要重新提示，連按兩次才離開'); },
  two: async a => { await a.files(); await a.nb('公民'); await a.files(); await a.nb('素描'); await a.is('筆記/素描', '開第二本'); await a.back(); await a.is('筆記/檔案/all', '返回'); await a.back(); await a.is('學習', '再返回：回檔案頁挑第二本算走回去，不繞回第一本'); },
  split: async a => { await a.files(); await a.nb('公民'); await a.tapEl(a.pg, '#bSplit'); await a.is('並排/公民', '並排'); await a.back(); await a.is('筆記/公民', '返回'); await a.tapEl(a.pg, '#bSplit'); await a.seg('L'); await a.is('學習', '並排後按學習'); await a.back(); await a.is('並排/公民', '返回並排'); },
  splitfiles: async a => { await a.tapEl(a.pg, '#bSplit'); await a.N().evaluate(() => __ntFiles.show()); await sleep(900); await a.nb('素描'); await a.is('並排/素描', '並排時開檔案'); await a.back(); await a.is('並排/檔案/all', '返回並排的檔案頁'); },
  toggle: async a => { for (let i = 0; i < 3; i++) { await a.seg('N'); await a.seg('L'); } await a.seg('N'); await a.back(); await a.is('學習', '來回切很多次，返回一次'); a.ok(await a.back() === 1 && await a.pg.evaluate(() => window.__ntBack()) === 0, '不用一直按才離得開'); },
  trash: async a => { await a.files(); await a.nb('公民'); await a.files(); await a.N().evaluate(() => { const L = __hnqLib(), id = L.get().index.notebooks.find(n => n.title === '公民').id; __hnqLibApi.update(ix => ({ ...ix, notebooks: ix.notebooks.map(n => n.id === id ? { ...n, trashedAt: new Date() } : n) })); }); await sleep(400); await a.nb('素描'); await a.back(); await a.is('筆記/檔案/all', '返回'); await a.back(); const g = await a.at(); a.ok(!/公民/.test(g), '丟掉的筆記不會再打開：' + g); },
  sub: async a => { await a.files(); await a.dir('備份與同步'); await a.is('筆記/檔案/sync', '備份與同步'); await a.dir('上課紀錄'); await a.back(); await a.is('筆記/檔案/sync', '返回'); await a.back(); await a.is('筆記/檔案/all', '再返回'); },
  /* 視窗、選單開著：先收它，畫面不動 */
  layers: async a => { await a.files(); const vis = () => a.N().evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return /fixed|absolute/.test(s.position) && b.width > 120 && b.height > 60 && s.visibility !== 'hidden' && +s.opacity > .5 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }).length);
    const one = async (n, f, at) => { const v0 = await vis(), p0 = await a.at(); try { await f(); } catch (e) { return a.ok(false, n + '：' + e.message); } const v1 = await vis(); await a.back(); const v2 = await vis(), p2 = await a.at(); a.ok(v1 !== v0 && v2 === v0 && p2 === p0, n + '：' + [v0, v1, v2].join('/') + ' ' + p2); };
    for (const t of ['更多', '一鍵生成講義', 'AI 整理']) await one('檔案頁 ' + t, () => a.tapEl(a.N(), '#ntFiles>header button', t));
    await one('檔案選單', () => a.tapEl(a.N(), '[data-menu]'));
    await a.nb('公民'); const N = a.N(), L = await N.evaluate(() => [...document.querySelectorAll('nav[aria-label="工具列"] button')].filter(b => b.offsetWidth && b.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(b => b.ariaLabel)); console.log('  工具列：' + L.join('、'));
    for (const t of ['更多', '頁面總覽', '外觀', '插入圖片', '設定']) if (L.some(x => (x || '').startsWith(t))) await one('筆記 ' + t, () => a.tapEl(N, 'nav[aria-label="工具列"] button', t));
    const gone = async (n, open) => { const p0 = await a.at(); await open(); await a.back(); const p = await a.at(); a.ok(p === p0, n + ' 畫面沒動：' + p); };
    await gone('外框設定', async () => { await a.pg.evaluate(() => window.__v5Settings()); await sleep(900); }); a.ok(await a.pg.evaluate(() => !document.getElementById('set').classList.contains('open')), '外框設定收起來');
    for (const t of ['筆', '螢光筆', '橡皮擦']) await one('筆記 ' + t + '（點兩下的面板）', async () => { await a.tapEl(N, 'nav[aria-label="工具列"] button', t); if (await vis() === 9) await a.tapEl(N, 'nav[aria-label="工具列"] button', t); });
  },
  /* 學習頁的視窗 */
  learn: async a => { const L = a.L();
    const n = () => L.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return /fixed|absolute/.test(s.position) && b.width > 120 && b.height > 60 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }).length);
    for (const t of ['更多', '加入檔案', '家教模式']) { const n0 = await n(); await a.tapEl(L, 'button', t); const n1 = await n(); await a.pg.screenshot({ path: '/tmp/back-l' + t + '.png' }); await a.back(); const n2 = await n(); await a.pg.screenshot({ path: '/tmp/back-l' + t + '2.png' }); a.ok(n1 > n0 && n2 <= n0 && await a.at() === '學習', t + ' 先收起來：' + [n0, n1, n2].join('/')); } },
  /* 一打開就在筆記：返回到檔案頁 */
  resume: async a => { await a.files(); await a.nb('公民'); await a.pg.reload(); await sleep(6500); for (let i = 0; i < 5 && /檔案/.test(await a.at()); i++) { await a.pg.evaluate(() => document.getElementById('fN').contentWindow.__ntFiles.hide()); await sleep(1200); } console.log('  重開後：' + await a.at()); await a.back(); a.ok(/^筆記\/檔案/.test(await a.at()), '返回檔案頁：' + await a.at()); },
  web: async a => { await a.files(); await a.nb('公民'); await a.pg.goBack({ waitUntil: 'commit', timeout: 3000 }).catch(() => {}); await sleep(1500); await a.is('筆記/檔案/all', '瀏覽器上一頁'); }
};
(async () => { const L = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(C), out = []; let bad = 0;
  const run = async () => { for (let n; (n = L.shift());) { const log = console.log, a = await start(n === 'split' ? { w: 800, h: 1280 } : {}); console.log('[' + n + ']'); try { await C[n](a); } catch (e) { a.bad++; console.log('  當掉 ' + n + ' ' + e.message.slice(0, 200)); } if (a.errs.length) { a.bad++; console.log('  程式錯 ', a.errs.slice(0, 3)); } bad += a.bad; await a.close(); } };
  await run(); console.log(bad ? bad + ' 個有問題' : '全部通過'); process.exit(bad ? 1 : 0); })();
