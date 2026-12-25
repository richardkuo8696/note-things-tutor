// 網頁卡住時寫字：移動還在排隊，不可以被當成「筆停住」（變橡皮擦擦掉筆跡、或變成形狀少一段）。真的停住 0.6 秒照樣要變橡皮擦。
// node app/test/stall.js [spen|apple …]（約 40 秒；OLD=資料夾 可以改測別的版本，看改之前會不會失敗）
// 卡住＝下筆之後頁面忙 0.7／1／2 秒，畫面先走了一格，排隊的移動才一次送到（iPad 和瀏覽器忙的時候的順序）。事件的 timeStamp 是筆真正移動的時間。
const { open, sleep } = require('./h'), fs = require('fs'), path = require('path');
const APPLE = ['shell.js', 'pencil.js'].map(f => path.join(__dirname, '../../ios/App', f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
const KIND = { spen: { every: 8, batch: 2, p: .35 }, apple: { every: 4, batch: 4, p: 0 } };   // S Pen 約 120 Hz 有壓力；Apple Pencil USB-C 240 Hz、沒有壓力
async function one(kind) {
  const a = await open({ w: 1180, h: 820, init: kind === 'apple' ? 'window.webkit={messageHandlers:{shell:{postMessage(){}}}};' + APPLE : null }), out = []; let bad = 0;
  await a.pg.mainFrame().evaluate(() => document.querySelector('#seg button[data-m=N]').click()); await sleep(3500); const N = a.N();
  await N.evaluate(o => {
    const E = __hnqEditor(), c = document.elementFromPoint(innerWidth / 2, innerHeight / 2); c.setPointerCapture = () => {};
    const make = (t, x, y, ts, b) => { const e = new PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 7, isPrimary: true, clientX: x, clientY: y, pressure: b ? o.p : 0, buttons: b }); Object.defineProperty(e, 'timeStamp', { value: ts }); return e; };
    const frame = () => new Promise(requestAnimationFrame), wait = ms => new Promise(r => setTimeout(r, ms)), busy = ms => { const t = performance.now(); while (performance.now() - t < ms); };
    /* P＝[毫秒, x, y]；at＝第幾個點之後卡住；stall＝卡多久；still＝真的停住多久 */
    window.__pen = async (P, { at = -1, stall = 0, still = 0, gap = 0 } = {}) => {
      const T = performance.now(); c.dispatchEvent(make('pointerdown', P[0][1], P[0][2], T, 1)); let late = 0;
      const pause = async () => { if (stall) { await frame(); busy(stall); await frame(); await frame(); if (gap) await wait(gap); } if (still) { await wait(still); late += still; } };
      if (at === 0) await pause();
      for (let i = 1; i < P.length; i += o.batch) {
        const L = P.slice(i, i + o.batch).map(q => make('pointermove', q[1], q[2], T + late + q[0], 1)), e = L[L.length - 1]; if (!('getCoalescedEvents' in e)) return 'no coalesced';
        Object.defineProperty(e, 'getCoalescedEvents', { value: () => L }); c.dispatchEvent(e); if (!stall) await wait(o.every * o.batch); if (at > 0 && i <= at && i + o.batch > at) await pause();
      }
      const z = P[P.length - 1]; c.dispatchEvent(make('pointerup', z[1], z[2], T + late + z[0] + 4, 0)); await wait(120);
    };
    window.__line = (x, y, n = 24, w = 6) => Array.from({ length: n }, (_, i) => [i * o.every, x + i * w, y + (i % 2)]);
    window.__wave = (x, y) => Array.from({ length: 40 }, (_, i) => [i * o.every, x + i * 5, y + Math.sin(i / 3) * 22]);
    window.__ink = () => E.doc.pages.flatMap(p => p.strokes).map(s => { const X = s.points.map(p => p.x); return Math.round((Math.max(...X) - Math.min(...X)) * E.cam.scale); });
    window.__clean = () => { const L = E.doc.pages.flatMap(p => p.strokes); if (L.length) E.doc.commit({ kind: 'strokes', removed: L, added: [] }); };
  }, KIND[kind]);
  const ok = (v, t, x) => { if (!v) bad++; out.push((v ? '  過 ' : '  沒過 ') + t + (v ? '' : '：' + JSON.stringify(x))); };
  const draw = (f, o) => N.evaluate(async ([f, o]) => { __clean(); await __pen(__line(330, 420)); await __pen(eval(f), o); return { ink: __ink(), hold: __hnqUI.get().holdErasing, mode: __hnqEditor().mode }; }, [f, o || {}]);
  let r = await draw('__line(330, 480)'); ok(r.ink.length === 2 && r.ink[1] > 125, '正常寫', r);
  for (const s of [700, 1000, 2000]) {
    r = await draw('__line(400, 400).map(q => [q[0], 400, 400 + q[1] - 400])', { at: 0, stall: s }); ok(r.ink.length === 2 && r.ink[0] > 125 && !r.hold, `下筆就卡 ${s / 1000} 秒：那筆要在，經過的字不可以被擦掉`, r);
    r = await draw('__wave(330, 520)', { at: 20, stall: s }); ok(r.ink.length === 2 && r.ink[1] > 180, `寫到一半卡 ${s / 1000} 秒：後半段要在`, r);
    r = await draw('__line(330, 560, 48, 5)', { at: 20, stall: s }); ok(r.ink.length === 2 && r.ink[1] > 220, `直線畫到一半卡 ${s / 1000} 秒：不可以提早變形狀、少掉後半段`, r);
    r = await draw('__line(400, 400).map(q => [q[0], 400, 400 + q[1] - 400])', { at: 0, stall: s, gap: 200 }); ok(r.ink.length === 2 && r.ink[0] > 125 && !r.hold, `卡 ${s / 1000} 秒，移動又晚 0.2 秒才到（已經先變橡皮擦）：要換回寫字`, r);
    r = await draw('[[0, 400, 520], [60, 520, 520]]', { at: 0, stall: s }); ok(r.ink.length === 2 && r.ink[1] > 105, `卡 ${s / 1000} 秒，只剩一次移動`, r);
  }
  r = await N.evaluate(async () => { __clean(); await __pen(__line(330, 420)); const p = __pen(__line(400, 420, 24, 4), { at: 0, still: 800 }); await new Promise(r => setTimeout(r, 720)); const hold = __hnqUI.get().holdErasing; await p; return { ink: __ink(), hold }; });
  ok(r.hold && r.ink.length <= 2 && Math.max(...r.ink) < 90, '真的停住 0.6 秒：要變橡皮擦', r);
  r = await N.evaluate(async () => { __clean(); const p = __pen(__line(400, 420, 24, 4), { at: 0, still: 480 }); await p; return { ink: __ink() }; }); ok(r.ink.length === 1 && r.ink[0] > 80, '停 0.48 秒還是寫字', r);
  r = await N.evaluate(async () => { __clean(); await __pen(__line(330, 420, 24, 6), { at: 23, still: 900 }); return { ink: __ink(), n: __hnqEditor().doc.pages.flatMap(p => p.strokes)[0].points.length, on: __hnqSet.get().snapShapes }; }); ok(!r.on || r.n !== 24, '畫完真的停住：要變直線', r);
  if (a.errs.length) ok(false, '程式錯誤', a.errs.slice(0, 2)); await a.close(); console.log((bad ? '沒過 ' : '過 ') + kind + '\n' + out.join('\n')); return bad;
}
(async () => { const q = process.argv.slice(2); const n = (await Promise.all((q.length ? q : Object.keys(KIND)).map(one))).reduce((x, y) => x + y, 0); console.log(n ? n + ' 項沒過' : '全部通過'); process.exit(n ? 1 : 0); })();
