// 故意弄壞環境，看資料會不會不見：備份檔分段與還原、雲端硬碟資料夾被丟掉、授權過期、空間滿、沒網路。不連任何外部服務。
// node app/test/faults.js [bak|drive|share|full]
const { open, sleep } = require('./h.js'), only = process.argv[2], out = [];
const ok = (t, c, v) => { out.push(!!c); console.log((c ? '過 ' : '壞 ') + t + (v === undefined ? '' : ' ' + JSON.stringify(v))); };
const until = async (f, ms = 20000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await f().catch(() => 0); if (v) return v; await sleep(200); } return v; };
const files = async a => { await a.pg.mainFrame().click('#bFolder'); await until(() => a.N().evaluate(() => window.__ntFiles && window.__ntFiles.shown() && !!window.__ntFilesApi)); await sleep(800); };
const PIC = `(async (t, w) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), d = g.createImageData(w, w); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 255; g.putImageData(d, 0, 0); return new File([await new Promise(r => c.toBlob(r, 'image/png'))], t + '.png', { type: 'image/png' }); })`;
const T = {
  /* 備份：App 外殼裡分成幾個檔；換一台（清空）全選還原，每張講義都要讀得到 */
  async bak() {
    const init = `window.NativeDL={save(b,n){(top.__dl=top.__dl||[]).push([n,b]);return true}}`;
    const a = await open({ init, wait: 6000 }); await files(a);
    const src = await a.N().evaluate(async pic => { const P = eval(pic), F = window.__ntFilesApi; for (let i = 0; i < 18; i++) await F.importToNotes([await P('圖' + i, 1700)], '測試', true); const j = JSON.parse(await window.__hnqBackup()); return j.notebooks.map(n => n.pages.map(p => p.background && p.background.src)).flat().filter(Boolean); }, PIC);
    ok('建了 18 份講義', src.length >= 18, src.length);
    const r = await a.N().evaluate(() => window.__ntFilesApi.backupFile()); const L = await a.pg.evaluate(() => (top.__dl || []).map(x => [x[0], x[1].length]));
    ok('備份成功，太大就分檔，每檔不超過上限', r && L.length > 1 && L.every(x => x[1] < 60e6), L);
    ok('檔案都是正常的 JSON', await a.pg.evaluate(() => top.__dl.every(x => { try { JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x[1]), c => c.charCodeAt(0)))); return true; } catch (e) { return false; } })));
    const fs = require('fs'), dir = fs.mkdtempSync(require('os').tmpdir() + '/bak'); const P = []; for (let i = 0; i < L.length; i++) { const p = dir + '/p' + i + '.json'; fs.writeFileSync(p, Buffer.from(await a.pg.evaluate(i => top.__dl[i][1], i), 'base64')); P.push(p); } await a.close();
    const back = async P => { const b = await open({ wait: 6000 }); await files(b); await b.N().setInputFiles('#nfBak', P); let v = await until(() => b.N().evaluate(async () => { const d = document.querySelector('#nfDlg'), j = JSON.parse(await window.__hnqBackup()), s = j.notebooks.map(n => n.pages.map(p => p.background && p.background.src)).flat().filter(Boolean); if (s.length < 18) return 0; let good = 0; for (const x of s) try { if ((await window.__hnqImg(x)).size > 1e6) good++; } catch (e) {} return { good, dlg: d.innerText.slice(0, 60), n: s.length }; }), 60000); const ask = await until(() => b.N().evaluate(() => { const d = document.querySelector('#nfDlg [data-x="1"]'); if (d && /設定/.test(d.closest('#nfDlg').innerText)) { d.click(); return 1; } }), 8000); ok('看得到「也要套用設定嗎」', ask); await sleep(2500); if (!v) v = await b.N().evaluate(() => document.querySelector('#nfToast').textContent); const t = await b.N().evaluate(() => document.querySelector('#nfDlg').innerText.slice(0, 40)); await b.close(); return [v, t, b.errs]; };
    let v = await back(P); ok('全部一起選：講義都回來', v[0] && v[0].good >= 18 && !v[1], v); v = await back(P.slice(0, 1)); ok('只選第一個：筆記回來，並說少了幾份', v[0] && v[0].good < 18 && /沒有跟著/.test(v[1]), v);
    /* 舊格式：images 不在最後 */
    const all = P.map(p => JSON.parse(fs.readFileSync(p, 'utf8'))), old = Object.assign({ images: Object.assign({}, ...all.map(x => x.images)) }, all[0], { images: Object.assign({}, ...all.map(x => x.images)) }); fs.writeFileSync(dir + '/old.json', JSON.stringify(old, null, 1)); v = await back([dir + '/old.json']); ok('別種排法的備份檔也讀得到', v[0] && v[0].good >= 18 && !v[1], v); fs.rmSync(dir, { recursive: true });
  },
  async drive() {
    const D = { n: 0, f: {}, exp: 3600 }, mk = (name, parents, mt, x) => { const id = 'id' + (++D.n); D.f[id] = Object.assign({ id, name, parents: parents || [], mimeType: mt, trashed: false }, x); return id; }, dead = id => { const f = D.f[id]; return !f || f.trashed || f.parents.some(p => D.f[p] && dead(p)); };
    const a = await open({ wait: 6000, ls: { mixa_gdrive: '1', mixa_gdrive_folder: 'GONE', mixa_gdrive_fname: 'Note Things' } });
    await a.ctx.route(/accounts\.google\.com\/gsi/, r => { D.gis = (D.gis || 0) + 1; return r.fulfill({ contentType: 'text/javascript', body: "window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>{top.__pop=(top.__pop||0)+1;setTimeout(()=>o.callback({access_token:'t',expires_in:3600}),60)}}),revoke(){}}}}" }); });
    await a.ctx.route(/www\.googleapis\.com/, r => { const q = r.request(), u = new URL(q.url()), m = q.method(), id = (/files\/([^/?]+)/.exec(u.pathname) || [])[1], J = (o, s) => r.fulfill({ status: s || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
      if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      if (id) { const f = D.f[id]; if (!f) return J({}, 404); if (m === 'GET') return u.searchParams.get('alt') ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: f.body || '' }) : J({ id, trashed: dead(id) }); f.body = 'x'; return J({ id }); }
      if (m === 'GET') { const s = u.searchParams.get('q'), nm = (/name='([^']*)'/.exec(s) || [])[1], pa = (/'([^']+)' in parents/.exec(s) || [])[1], ap = (/value='([^']+)'/.exec(s) || [])[1]; return J({ files: Object.values(D.f).filter(f => !dead(f.id) && (!nm || f.name === nm) && (!pa || f.parents.includes(pa)) && (!ap || (f.appProperties || {}).r === ap)) }); }
      const b = q.postDataBuffer().toString(), j = /upload/.test(u.pathname) ? JSON.parse(/\r\n\r\n(\{.*?\})\r\n--/s.exec(b)[1]) : JSON.parse(b); if ((j.parents || []).some(p => !D.f[p])) return J({}, 404); return J({ id: mk(j.name, j.parents, j.mimeType, { appProperties: j.appProperties, description: j.description, size: '9', modifiedTime: new Date().toISOString() }) }); });
    const live = () => Object.values(D.f).filter(f => !dead(f.id)).map(f => f.name);
    await files(a); const N = () => a.N(); await N().evaluate(() => window.__ntFilesApi.go('sync')); await sleep(900); const cup = () => N().evaluate(() => { const c = document.querySelector('.mgCup[data-s=cloud]'); return c && [c.classList.contains('on'), c.querySelector('span').textContent]; });
    let c = await cup(); ok('授權過期：杯子不裝滿，說要再連一次', c && !c[0] && /過期/.test(c[1]), c);
    await N().click('.mgCup[data-s=cloud]'); await until(async () => (await cup())[0]); await sleep(2500); c = await cup(); ok('按一下就連回來', c && c[0], c);
    ok('記著的資料夾不在了：自己換成新的，備份真的寫進去', live().includes('Note Things') && live().includes('筆記備份.json') && live().includes('學習檔案.json'), live());
    const root = Object.values(D.f).find(f => f.name === 'Note Things'); root.trashed = true; const st = await a.L().evaluate(() => ({ s: { ...sessionStorage }, l: { ...localStorage } }));
    ok('Google 登入程式只載一次', D.gis === 1, D.gis);
    await a.pg.reload(); await sleep(6000); await a.pg.mainFrame().click('#bFolder'); await until(() => a.N().evaluate(() => window.__ntFiles.shown())); await sleep(500); await N().evaluate(() => window.__ntCloudView.backup(true)); await sleep(1500);
    ok('資料夾被丟到垃圾桶：換一個新的，不寫進垃圾桶', live().includes('Note Things') && live().includes('筆記備份.json'), live());
    const sub = Object.values(D.f).filter(f => f.name === '學習資料' && !dead(f.id))[0]; if (sub) sub.trashed = true; await a.pg.reload(); await sleep(6000); await a.pg.mainFrame().click('#bFolder'); await until(() => a.N().evaluate(() => window.__ntFiles.shown())); await N().evaluate(() => window.__ntCloudView.backup(true)); await sleep(1500);
    ok('子資料夾被丟掉：重建', live().includes('筆記備份.json') && live().filter(x => x === 'Note Things').length === 1, live()); ok('沒有錯誤', !a.errs.length, a.errs); await a.close();
  },
  /* 筆記匯入的 PDF 給老師看：沒網路先排著，重開後有網路要補上 */
  async share() {
    const a = await open({ wait: 6000 }); await files(a); const N = () => a.N(), fake = bad => a.L().evaluate(b => { window.Handout = window.Handout || {}; window.__got = window.__got || []; window.Handout.quiet = async f => { if (b) throw new Error('沒網路'); window.__got.push(f.name + ':' + f.size); }; }, bad);
    await fake(true); await N().evaluate(() => window.__ntMerge.share([new File(['hello'], '講義A.pdf', { type: 'application/pdf' })], '微積分')); await sleep(6000);
    await a.pg.reload(); await sleep(6000); await a.pg.mainFrame().click('#bFolder'); await until(() => a.N().evaluate(() => !!window.__ntMerge)); await fake(false); const g = await until(() => a.L().evaluate(() => window.__got.length && window.__got), 40000); ok('重開後補給老師', g && g[0] === '講義A.pdf:5', g);
    await N().evaluate(() => window.__ntMerge.share([new File(['hello'], '講義A.pdf', { type: 'application/pdf' })], '微積分')); await sleep(5000); ok('同一份不重複給', (await a.L().evaluate(() => window.__got.length)) === 1); await a.close();
  },
  /* 空間滿了：課堂重點不可以每次打開都再加一份 */
  async full() {
    const a = await open({ wait: 6000, ls: { ntut_notes: JSON.stringify([{ id: 'n1', subject: '微積分', md: '# 導數\n- 斜率', t: Date.now() }]) } });
    await a.N().evaluate(() => { let s = 'x'.repeat(1 << 20); for (;;) { try { localStorage.setItem('fill' + s.length + Math.random(), s); } catch (e) { if (s.length < 20) break; s = s.slice(0, s.length >> 1); } } }); await files(a); await sleep(14000);
    const n = () => a.N().evaluate(() => window.__hnqLib().get().index.notebooks.filter(n => /課堂重點/.test(n.title || '')).length); ok('空間滿：先不放', (await n()) === 0, await n());
    await a.N().evaluate(() => { Object.keys(localStorage).filter(k => /^fill/.test(k)).forEach(k => localStorage.removeItem(k)); }); ok('有空間就放一份', await until(async () => (await n()) === 1, 30000), await a.N().evaluate(() => [window.__ntMerge && Object.keys(localStorage).length, localStorage.nt_sum_done, document.querySelector('#nfToast').textContent])); await a.close();
  }
};
(async () => { for (const k in T) if (!only || only === k) { try { await T[k](); } catch (e) { ok(k + ' 跑不完', false, String(e.stack).slice(0, 300)); } } console.log(out.every(Boolean) ? '全部通過' : '有 ' + out.filter(x => !x).length + ' 項壞'); process.exit(out.every(Boolean) ? 0 : 1); })();
