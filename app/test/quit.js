// 寫的字不能掉：寫完在各種時機把 App 弄掉，重開後筆畫數、內容要一樣。
// node app/test/quit.js 情境…（不給就全跑）：reload0 reload100 reload700 kill0 kill50 kill700 mid bg full quota pages newnb erase ghost long
// reload＝頁面突然重載；kill＝整個 App 被系統砍掉（SIGKILL）；mid＝寫到一半（筆還沒離開）；bg＝切到背景再被砍；full＝localStorage 滿；quota＝筆記資料庫滿（只測重載：資料庫滿、又在瀏覽器把 localStorage 寫進磁碟前整個被砍，就救不回來）；pages＝兩頁快速切換；newnb＝新筆記本第一筆；erase＝剛擦掉一筆；long＝連續寫 40 秒不停就被砍
const { serve, sleep } = require('./h'), fs = require('fs'), os = require('os'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const N = pg => pg.frames().find(f => /app-notes/.test(f.url()));
const sig = pg => N(pg).evaluate(() => { const e = __hnqEditor(), L = __hnqLib().get(); return JSON.stringify([L.currentId, L.index.notebooks.length, e.doc.pages.map(p => p.strokes.map(s => s.points.length + ':' + Math.round(s.points[0].x * 8) + ':' + Math.round(s.points[0].y * 8)))]); });
const show = s => { const j = JSON.parse(s); return j[1] + ' 本，' + j[2].map(p => p.length).join('+') + ' 筆'; };
async function start(dir, port) {
  const c = await chromium.launchPersistentContext(dir, { viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block' }); await c.route(u => u.hostname !== '127.0.0.1' && /^http/.test(u.protocol), r => r.abort());
  await c.addInitScript(() => { try { localStorage.setItem('nt_srv_sess', JSON.stringify({ token: 'x', exp: Date.now() + 9e9 })); localStorage.setItem('v5_mode', 'N'); } catch (e) {} });
  const pg = c.pages()[0] || await c.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message.slice(0, 120))); await pg.goto('http://127.0.0.1:' + port + '/app.html'); await ready(pg); return { c, pg, errs };
}
const ready = async pg => { for (let k = 0; k < 80; k++) { await sleep(150); if (await pg.evaluate(() => { const w = [...document.querySelectorAll('iframe')].map(f => f.contentWindow).find(w => w && w.__hnqEditor); return !!(w && w.__hnqEditor() && w.__hnqLib && w.__hnqLib().get().currentId && w.__hnqLib().get().ready); }).catch(() => 0)) break; } await pg.evaluate(() => { const b = document.querySelector('#seg button[data-m=N]'); if (b) b.click(); }); for (let k = 0; k < 40; k++) { await sleep(150); if (await pg.evaluate(() => { const c = document.getElementById('cover'), f = [...document.querySelectorAll('iframe')].find(f => f.contentWindow.__hnqEditor); return (!c || c.classList.contains('off')) && f.getBoundingClientRect().width > 800; })) break; } await sleep(1500);
  /* 第一次開會先停在檔案頁：還在的話再切一次筆記 */ for (let k = 0; k < 5 && await N(pg).evaluate(() => !!(window.__ntFiles && window.__ntFiles.shown())).catch(() => 0); k++) { await pg.evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(900); } };
let ys = 0; const stroke = async (pg, up = true) => { const y = 200 + (ys++ % 9) * 55, x = 380 + (ys % 5) * 30; await pg.mouse.move(x, y); await pg.mouse.down(); for (let i = 0; i < 14; i++) { await pg.mouse.move(x + i * 9, y + Math.sin(i / 2) * 14); await sleep(6); } if (up) { await pg.mouse.up(); await sleep(30); } };
/* 直接砍掉整個瀏覽器（所有子程序），不給任何收尾機會 */
const kill = dir => { for (const p of fs.readdirSync('/proc')) if (/^\d+$/.test(p)) try { if (fs.readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(dir)) process.kill(+p, 'SIGKILL'); } catch (e) {} };
const R = {
  reload: ms => async o => { await stroke(o.pg); await stroke(o.pg); const s = await sig(o.pg); if (ms) await sleep(ms); return [s, 'reload']; },
  kill: ms => async o => { await stroke(o.pg); await stroke(o.pg); const s = await sig(o.pg); if (ms) await sleep(ms); return [s, 'kill']; },
  mid: async o => { await stroke(o.pg); const s = await sig(o.pg); await stroke(o.pg, false); return [s, 'kill']; },
  bg: async o => { await stroke(o.pg); const s = await sig(o.pg); await N(o.pg).evaluate(() => { Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(60); return [s, 'kill']; },
  full: async o => { await N(o.pg).evaluate(() => { try { let k = 0, b = 'x'.repeat(2e5); for (;;) localStorage.setItem('__fill' + k++, b); } catch (e) {} try { let k = 0, b = 'x'.repeat(200); for (;;) localStorage.setItem('__fil2' + k++, b); } catch (e) {} }); await stroke(o.pg); await stroke(o.pg); const s = await sig(o.pg); await sleep(120); return [s, 'kill']; },
  quota: async o => { await N(o.pg).evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('滿了', 'QuotaExceededError'); }; }); await stroke(o.pg); await stroke(o.pg); await sleep(2500); console.log('  空間滿時的狀態：', await N(o.pg).evaluate(() => __hnqLib().get().status + '｜' + [...document.querySelectorAll('body *')].filter(e => !e.children.length && /空間已滿|儲存失敗/.test(e.textContent)).map(e => e.textContent)[0])); return [await sig(o.pg), 'reload']; },
  pages: async o => { await N(o.pg).evaluate(() => { const e = __hnqEditor(); if (e.doc.pages.length < 2) e.addPage(); e.goToPage(0); }); await sleep(500); await stroke(o.pg); for (let k = 0; k < 4; k++) { await N(o.pg).evaluate(k => __hnqEditor().goToPage(k % 2 ? 0 : 1), k); await sleep(260); await stroke(o.pg); } return [await sig(o.pg), 'kill']; },
  newnb: async o => { await N(o.pg).evaluate(() => { window.__hnqNewNb({ title: '新的', subjectId: null }); }); await sleep(400); await stroke(o.pg); return [await sig(o.pg), 'kill']; },
  erase: async o => { await stroke(o.pg); await stroke(o.pg); await sleep(2500); await N(o.pg).evaluate(() => window.__nqAct('undo')); await sleep(30); return [await sig(o.pg), 'kill']; },
  /* 擦掉、存好、再被砍：擦掉的不能跑回來 */
  ghost: async o => { await stroke(o.pg); await stroke(o.pg); await sleep(300); await N(o.pg).evaluate(() => window.__nqAct('undo')); await sleep(2300); return [await sig(o.pg), 'kill']; },
  long: async o => { const t = Date.now(); while (Date.now() - t < 40000) await stroke(o.pg); return [await sig(o.pg), 'kill']; }
};
(async () => {
  const all = ['reload0', 'reload100', 'reload700', 'kill0', 'kill50', 'kill700', 'mid', 'bg', 'full', 'quota', 'pages', 'newnb', 'erase'], port = await serve(); let bad = 0; const T = +process.env.TIMES || 2;
  for (const n of process.argv.length > 2 ? process.argv.slice(2) : all) {
    const m = /^(reload|kill)(\d+)$/.exec(n), f = m ? R[m[1]](+m[2]) : R[n], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ntq-')); let o = await start(dir, port); const out = [];
    for (let k = 0; k < T; k++) {
      const [want, how] = await f(o); if (how === 'reload') { await o.pg.reload(); await ready(o.pg); } else { kill(dir); await sleep(400); for (const x of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) try { fs.unlinkSync(path.join(dir, x)); } catch (e) {} o = await start(dir, port); }
      const got = await sig(o.pg), ok = got === want && JSON.parse(want)[2].some(p => p.length); if (!ok) bad++; out.push((ok ? '過 ' : '掉字 ') + show(want) + (ok ? '' : ' → ' + show(got) + (process.env.V ? '\n' + want + '\n' + got + '\n' : '')));
      /* 補回來之後要真的存進筆記，不能一直靠流水帳 */
      await sleep(2200); const left = await N(o.pg).evaluate(() => Object.keys(localStorage).filter(k => /^nqwal/.test(k)).length); if (left) { bad++; out.push('流水帳沒清 ' + left); }
    }
    console.log(n, out.join('；'), o.errs.length ? o.errs : ''); await o.c.close().catch(() => {}); fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(bad ? bad + ' 個有問題' : '全部通過'); process.exit(bad ? 1 : 0);
})();
