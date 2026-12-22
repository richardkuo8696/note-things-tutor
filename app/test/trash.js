// 丟垃圾桶回歸：正在用的筆記本被丟進垃圾桶後，筆記頁要換到別本，寫的字不可以跑進垃圾桶。node app/test/trash.js
const { open, sleep } = require('./h'), S = require('./scenes');
(async () => { let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? '過' : '不過', n, c ? '' : JSON.stringify(x)); };
  const a = await open(S.DEV.tl), f = () => a.N(), m = a.pg.mouse;
  const lib = () => f().evaluate(() => { const L = window.__hnqLib().get(), n = L.index.notebooks; return { cur: L.currentId, st: L.status, all: n.map(x => [x.id, x.title, !!x.trashedAt]), ink: window.__hnqEditor().doc.pages.reduce((s, p) => s + p.strokes.length, 0) }; });
  const click = async t => { const r = await f().evaluate(t => { const b = [...document.querySelectorAll('button,[role=button],[role=menuitem]')].filter(b => b.checkVisibility() && b.offsetWidth).find(b => ((b.getAttribute('aria-label') || '') + '|' + b.textContent.trim()).split('|').some(x => x.startsWith(t))); if (!b) return null; const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, t); if (!r) throw Error('找不到 ' + t); await m.click(r[0], r[1]); await sleep(700); };
  const write = async () => { await m.move(400, 300); await m.down(); await m.move(600, 340, { steps: 8 }); await m.up(); await sleep(1200); };
  try { await S.notes.go(a); await write(); const s0 = await lib(); ok('先寫一筆', s0.ink === 1, s0);
    await S.files.go(a); await sleep(800); await click('管理這個檔案'); await click('移到垃圾桶'); await sleep(300); await click('移到垃圾桶'); await sleep(1500);
    const s1 = await lib(), t = s1.all.find(x => x[0] === s0.cur); ok('那本進了垃圾桶', t && t[2], s1); ok('換到別本', s1.cur !== s0.cur && !(s1.all.find(x => x[0] === s1.cur) || [0, 0, 1])[2], s1); ok('只多一本新的', s1.all.length === 2, s1);
    await S.notes.go(a); await sleep(800); await write(); const s2 = await lib(); ok('新的字寫在新的那本', s2.cur === s1.cur && s2.ink === 1, s2); await sleep(2500);
    await S.files.go(a); await sleep(800); await click('垃圾桶'); await click('還原'); await sleep(1000); const s3 = await lib(); ok('還原', !s3.all.find(x => x[0] === s0.cur)[2] && s3.cur === s1.cur, s3);
    await f().evaluate(id => window.__hnqOpen(id), s0.cur); await sleep(1500); const s4 = await lib(); ok('還原的那本只有原來那一筆', s4.ink === 1 && s4.cur === s0.cur, s4);
    /* 有兩本時丟掉正在用的：換到另一本，不再多開 */
    await f().evaluate(id => { const L = window.__hnqLib(); L.set(s => ({ ...s, index: { ...s.index, notebooks: s.index.notebooks.map(n => n.id === id ? { ...n, trashedAt: new Date() } : n) } })); }, s0.cur); await sleep(1500); const s5 = await lib(); ok('兩本時換到另一本', s5.cur === s1.cur && s5.all.length === 2 && s5.ink === 1, s5);
  } catch (e) { bad++; console.log('掛掉', e.message.slice(0, 300)); }
  if (a.errs.length) { bad++; console.log('錯誤', a.errs); } await a.close(); console.log(bad ? bad + ' 項不過' : '全部通過'); process.exit(bad ? 1 : 0); })();
