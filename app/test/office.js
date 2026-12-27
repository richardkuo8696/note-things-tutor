// 筆記匯入 Word、PPT（app/office.js）：檔案頁選檔、頁數、畫得出來、可以寫、壞檔和舊格式有說、取消、學習頁加的也進筆記。
// node app/test/office.js　測試檔在 app/test/office/（自己做的，不是別人的講義）
const { open, sleep } = require('./h.js'), fs = require('fs'), path = require('path'), out = [], DIR = path.join(__dirname, 'office');
const ok = (t, c, v) => { out.push(!!c); console.log((c ? '過 ' : '壞 ') + t + (v === undefined ? '' : ' ' + JSON.stringify(v))); };
const errs = a => a.errs.filter(e => !/'serviceWorker' property/.test(e));   /* 測試台自己擋 service worker 時，會在關起來的框裡報這一句 */
const until = async (f, ms = 40000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await f().catch(() => 0); if (v) return v; await sleep(150); } return v; };
const books = a => a.N().evaluate(async () => { const o = []; for (const n of window.__hnqLib().get().index.notebooks) { const ps = await window.__hnqLoadNb(n.id); o.push({ id: n.id, t: n.title, p: ps.length, bg: ps.filter(p => p.background).length, wh: ps.map(p => p.width + 'x' + p.height) }); } return o; });
const start = async o => { const a = await open({ wait: 6000, ...o }); await a.pg.mainFrame().click('#bFolder'); await until(() => a.N().evaluate(() => window.__ntFiles && window.__ntFiles.shown() && !!window.__ntFilesApi && window.__hnqLib().get().ready)); await sleep(800);
  await a.N().evaluate(() => { window.__says = []; window.__hnqUI.subscribe(() => { const t = window.__hnqUI.get().toast; if (t && window.__says.at(-1) !== t.text) window.__says.push(t.text); }); }); return a; };
const pick = async (a, files) => { await a.N().evaluate(() => { window.__says.length = 0; }); await a.N().setInputFiles('#nfFile', files.map(([name, buffer]) => ({ name, mimeType: '', buffer }))); };
const idle = a => until(() => a.N().evaluate(() => window.__says.length && window.__says.at(-1)));
const pic = (a, id, i, f) => a.N().evaluate(async ([id, i]) => { const p = (await window.__hnqLoadNb(id))[i], b = await window.__hnqPageImg(p, 1000, 'image/png'), r = new FileReader(); return new Promise(k => { r.onload = () => k(r.result.split(',')[1]); r.readAsDataURL(b); }); }, [id, i]).then(x => { const b = Buffer.from(x, 'base64'); fs.writeFileSync('/tmp/of-' + f + '.png', b); return b.length; });
const F = n => fs.readFileSync(path.join(DIR, n));
const T = {
  async main() {
    const a = await start(); let s; ok('選檔視窗收 Word、PPT', /\.docx.*\.pptx/.test(await a.N().evaluate(() => document.getElementById('nfFile').accept)));
    const t0 = Date.now(); await pick(a, [['lecture.docx', F('lecture.docx')]]); s = await idle(a); const ms = Date.now() - t0; let B = await books(a), w = B.find(b => b.t === 'lecture'); ok('Word 變成筆記本', w && w.p === 11 && w.bg === 11, [s, w && w.p, ms + 'ms']); ok('最後兩頁是橫的', w && w.wh[0] === '794x1123' && /^794x56\d$/.test(w.wh[10]), w && w.wh);
    ok('頁面畫得出來', (await pic(a, w.id, 0, 'word')) > 30000 && (await pic(a, w.id, 10, 'word11')) > 20000); ok('匯完直接打開那本', await a.N().evaluate(id => window.__hnqLib().get().currentId === id && !window.__ntFiles.shown(), w.id)); await sleep(1200); await a.sh('/tmp/of-app.png');
    /* 用筆在第一頁畫一筆 */ await a.pg.mouse.move(420, 640); await a.pg.mouse.down(); for (let j = 0; j < 15; j++) await a.pg.mouse.move(420 + j * 14, 640 + 20 * Math.sin(j)); await a.pg.mouse.up(); await sleep(1500); ok('匯完就能寫', await a.N().evaluate(async id => (await window.__hnqLoadNb(id))[0].strokes.length === 1, w.id)); await a.sh('/tmp/of-ink.png');
    await a.pg.mainFrame().click('#bFolder'); await sleep(1500); await pick(a, [['slides.pptx', F('slides.pptx')], ['hard.docx', F('hard.docx')]]); s = await idle(a); B = await books(a); const p = B.find(b => b.t === 'slides'); ok('PPT 和 Word 一次選兩個', p && p.p === 11, [s, p && p.p]); ok('PPT 是寬的', p && /^794x44\d$/.test(p.wh[0]), p && p.wh.slice(0, 5)); await pic(a, p.id, 2, 'ppt'); ok('沒有漏畫的', !/沒畫出來/.test(s), s);
    await a.pg.reload(); await sleep(6000); await a.pg.mainFrame().click('#bFolder'); await until(() => a.N().evaluate(() => window.__ntFilesApi && window.__hnqLib().get().ready)); ok('重開後還在、寫的字也在', await a.N().evaluate(async id => { const q = await window.__hnqLoadNb(id); return [q && q.length, q && q[0] && q[0].strokes.length].join() === '11,1'; }, w.id), await a.N().evaluate(async id => { const q = await window.__hnqLoadNb(id); return [q.length, q[0] && q[0].strokes.length, window.__hnqLib().get().status]; }, w.id)); ok('轉換用的框有拿掉', await a.N().evaluate(() => !document.querySelector('iframe[sandbox="allow-scripts"]'))); ok('沒有錯誤', !errs(a).length, errs(a)); await a.close();
  },
  async bad() {
    const a = await start(), n0 = (await books(a)).length, say = async (n, b) => { await pick(a, [[n, b]]); return idle(a); }; let s;
    s = await say('old.doc', Buffer.from('x')); ok('舊格式說怎麼辦', /另存成 \.docx/.test(s), s); s = await say('old.ppt', Buffer.from('x')); ok('舊 PPT', /另存成 \.pptx/.test(s), s); s = await say('壞.docx'.replace('壞', 'broken'), Buffer.from('not a zip')); ok('壞檔', /打不開/.test(s), s);
    s = await say('lock.docx', Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0]), Buffer.alloc(600)])); ok('有密碼', /密碼/.test(s), s); s = await say('fake.pptx', F('hard.docx')); ok('副檔名不對', /打不開/.test(s), s); s = await say('a.xyz', Buffer.from('x')); ok('不認得的', /PDF、Word、PPT 或圖片/.test(s), s);
    ok('都沒有多出筆記本', (await books(a)).length === n0); 
    /* 檔案裡夾帶程式：關在框裡，碰不到筆記 */
    ok('框是關起來的', await a.N().evaluate(async b64 => { let got = null; const mo = new MutationObserver(L => L.forEach(m => m.addedNodes.forEach(n => { if (n.localName === 'iframe') got = [n.getAttribute('sandbox'), n.contentDocument === null]; }))); mo.observe(document.body, { childList: true }); const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'slides.pptx'); await window.__ntOffice.toPdf(f); mo.disconnect(); return got && got[0] === 'allow-scripts' && got[1]; }, F('slides.pptx').toString('base64')));
    ok('中途取消', await a.N().evaluate(async b64 => { let stop = false; const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'x.docx'); const r = await window.__ntOffice.toPdf(f, n => { if (n >= 2) stop = true; }, () => stop); return r === null && !document.querySelector('iframe[sandbox="allow-scripts"]'); }, F('lecture.docx').toString('base64')));
    ok('沒有錯誤', !errs(a).length, errs(a)); await a.close();
  },
  async learn() {   /* 學習頁加的 Word 也變成筆記本；檔案頁匯入的 Word 老師查得到 */
    const a = await start(); await until(() => a.L().evaluate(() => !!(window.__mixCloud && window.__mixCloud.handout && window.Handout)), 60000); await sleep(1500);
    await a.L().evaluate(async b64 => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'fromlearn.docx'); try { window.__mixCloud.handout([f], { subjName: '電路學' }); } catch (e) {} }, F('hard.docx').toString('base64')); const B = await until(async () => (await books(a)).find(b => b.t === 'fromlearn'), 60000); ok('學習頁加的 Word 進筆記', B && B.p > 3, B && B.p);
    await pick(a, [['toteacher.docx', F('lecture.docx')]]); await idle(a); ok('老師查得到內容', await until(() => a.L().evaluate(() => { const d = window.Handout.docs().find(d => d.name === 'toteacher.docx'); return d && d.pages.some(p => /RLC/.test(p.text)); }), 60000)); ok('沒有錯誤', !errs(a).length, errs(a)); await a.close();
  }
};
(async () => { const only = process.argv[2]; await Promise.all(Object.keys(T).filter(k => !only || k === only).map(async k => { try { await T[k](); } catch (e) { ok(k + ' 跑不完', false, String(e.stack).slice(0, 500)); } })); console.log(out.every(Boolean) ? '全部通過' : '有 ' + out.filter(x => !x).length + ' 項壞'); process.exit(out.every(Boolean) ? 0 : 1); })();
