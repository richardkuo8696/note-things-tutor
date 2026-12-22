// 亂按測試：上課上到一半，隨機點按鈕、換頁、並排、旋轉、切到背景、打字、插話；最後回到上課頁問一句，老師要接得起來。
// node app/test/monkey.js [種子數] [每輪步數] [tl|td|tp|ph|pl] [從第幾個種子]；PAR=3 同時跑幾個；同一個種子每次按的順序一樣。
const fs = require('fs'), path = require('path'); const { open, sleep, SB1, SB2 } = require('./h'), lint = require('./lint'), S = require('./scenes');
const N = +(process.argv[2] || 12), STEPS = +(process.argv[3] || 14), DEV = process.argv[4] || 'tl', FROM = +(process.argv[5] || 1), PAR = +(process.env.PAR || 3), OUT = process.env.OUT || '/tmp/monkey'; fs.mkdirSync(OUT, { recursive: true });
const SKIP = /登出|清除所有|刪除全部|重新載入|恢復備份/, rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LONG = { ...SB2, frames: Array.from({ length: 4 }, (_, i) => ({ say: ['我們把間隔再縮短一點，看看平均速度怎麼變。', '你看，數字越來越接近一個固定的值。', '這個固定的值，就是那一瞬間的速度。', '所以導數就是把間隔縮到很小時的平均變化。'][i], show: { ['m' + i]: { kind: 'steps', items: ['第 ' + (i + 1) + ' 步', '間隔變小', '越來越接近'] } } })) };
const frames = a => a.pg.frames().filter(f => /\.html/.test(f.url()) && !/engine/.test(f.url()));
const shown = f => f.evaluate(() => { let w = window; try { while (w !== w.top) { const e = w.frameElement; if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; w = w.parent; } } catch (e) {} return true; }).catch(() => false);
async function items(a) { const o = []; for (const f of frames(a)) if (await shown(f)) { const r = await f.evaluate(lint, { min: 30 }).catch(() => null); if (r) r.items.forEach(i => { if (i.on && !i.clip && i.hit && !i.dis && !SKIP.test(i.n || '')) o.push({ f, i }); }); } return o; }
async function tapItem(a, x) { const h = await x.f.$(x.i.s); if (!h) return '不見了'; const b = await h.boundingBox(); if (!b) return '沒位置'; await a.pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); return ''; }
const ph = /^p[hdl]$/.test(DEV);
const ACT = [
  [10, async (a, R) => { const L = await items(a); if (!L.length) return '沒有按鍵'; const x = L[Math.floor(R() * L.length)]; return '點「' + (x.i.n || x.i.s) + '」' + await tapItem(a, x); }],
  [2, async a => { await S.tab(a, '學習').catch(() => {}); return '到學習'; }], [ph ? 0 : 2, async a => { await S.tab(a, '筆記').catch(() => {}); return '到筆記'; }], [ph ? 0 : 1, async a => { await S.tab(a, '檔案').catch(() => {}); return '到檔案'; }], [ph ? 0 : 2, async a => { await S.tab(a, '並排筆記').catch(() => {}); return '並排'; }],
  [1.5, async a => { const v = a.pg.viewportSize(); await a.pg.setViewportSize({ width: v.height, height: v.width }); return '旋轉'; }], [1.5, async a => { await a.hide(true); await sleep(2500); await a.hide(false); return '切到背景再回來'; }],
  [2, async a => { a.say('為什麼'); return '說「為什麼」'; }], [1, async a => { a.say('繼續'); return '說「繼續」'; }], [1, async a => { a.say('等一下'); return '說「等一下」'; }], [1, async a => { await a.pg.keyboard.press('Escape'); return 'Esc'; }], [1, async a => { await a.online(false); await sleep(2500); await a.online(true); return '斷網 2.5 秒'; }]];
const W = ACT.reduce((s, x) => s + x[0], 0), pick = R => { let r = R() * W; for (const x of ACT) if ((r -= x[0]) < 0) return x[1]; return ACT[0][1]; };
const st = a => a.L().evaluate(() => { const L = window.__triLive; if (!L) return null; return { play: Math.round(L.playEnd - performance.now()), held: !!L.held, ready: L.ready }; }).catch(e => ({ err: e.message.slice(0, 80) }));
async function run(seed) { const R = rnd(seed * 7919), log = [], why = []; let a;
  try { a = await open({ ...S.DEV[DEV] }); let n = 0; a.st.claude = async (b, k) => k === 'sbdraw' ? JSON.stringify(n++ ? { ...LONG, title: '縮短間隔 ' + n } : SB1) : null;
    await S.lesson.go(a); const v0 = a.pg.viewportSize();
    for (let i = 0; i < STEPS; i++) { const e0 = a.errs.length; let m = ''; try { m = await pick(R)(a, R); } catch (e) { m = '（這一步沒做成：' + e.message.slice(0, 60) + '）'; } log.push(m); await sleep(500 + R() * 1500); if (a.errs.length > e0) why.push('第 ' + (i + 1) + ' 步 ' + m + ' 出錯 ' + a.errs[e0]); }
    await a.sh(path.join(OUT, DEV + seed + 'a.png'));
    /* 收尾：像學生一樣回到上課頁，再問一句 */
    await a.pg.setViewportSize(v0); for (let i = 0; i < 4; i++) { await a.pg.keyboard.press('Escape'); await sleep(250); } if (!ph) await S.tab(a, '學習').catch(() => {}); await sleep(800);
    await a.L().evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /^(關閉|關掉|離開)/.test(b.getAttribute('aria-label') || b.title || '') && b.checkVisibility({ opacityProperty: true, visibilityProperty: true })); if (x) x.click(); }); await sleep(600);
    if (await a.L().evaluate(() => window.__micPaused && window.__micPaused())) { await sleep(5000); const live = await st(a), r = await a.L().evaluate(() => { const p = document.querySelector('#lnMp'), b = [...document.querySelectorAll('#lnMp,#mxMicP')].find(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })); (b || p).click(); return !!b; }); if (live && !r) why.push('暫停收音中，畫面上看不出來'); log.push('（恢復收音）'); await sleep(400); }
    let s = await st(a); if (!s || s.err) { const r = await a.L().evaluate(() => { const v = document.querySelector('#vbtn'), r = v && v.getBoundingClientRect(); if (!v) return '沒有麥克風鍵'; const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!v.contains(e)) return '麥克風鍵被蓋住：' + (e ? e.id || e.className : '無'); v.click(); return ''; }); if (r) why.push(r); await sleep(3500); log.push('（重新開始上課）'); s = await st(a); }
    const c0 = a.calls.length, t0 = a.tts.length; if (!a.say('那斜率跟這個有什麼關係呢')) why.push('沒在聽');
    for (let i = 0; i < 40 && a.tts.length === t0; i++) await sleep(300); const called = a.calls.slice(c0).filter(c => /sbdraw|brain|ack/.test(c.k)).length;
    if (!called) why.push('問了沒叫老師 ' + JSON.stringify(s) + JSON.stringify(await st(a))); else if (a.tts.length === t0) why.push('老師沒出聲'); await sleep(2500);
    for (const f of frames(a)) if (await shown(f)) { const r = await f.evaluate(lint, { min: 30 }).catch(() => null); if (r) r.bad.filter(b => !/#lnRt|#lnTr/.test(b.join(' '))).forEach(b => why.push('外觀 ' + b.slice(0, 4).join(' '))); }
    await a.sh(path.join(OUT, DEV + seed + 'b.png')); a.dialogs.length && why.push('跳出瀏覽器視窗 ' + a.dialogs[0]); a.cons.length && why.push('主控台 ' + a.cons[0]);
  } catch (e) { why.push('掛掉 ' + e.message.slice(0, 200)); } finally { if (a) await a.close().catch(() => {}); }
  console.log((why.length ? '不過 ' : '過 ') + DEV + seed + (why.length ? '\n   ' + [...new Set(why)].join('\n   ') + '\n   步驟：' + log.join(' → ') : '')); return why.length; }
(async () => { let k = FROM, bad = 0; await Promise.all(Array.from({ length: PAR }, async () => { while (k < FROM + N) if (await run(k++)) bad++; })); console.log(bad ? bad + '／' + N + ' 輪有問題' : N + ' 輪全過'); process.exit(bad ? 1 : 0); })();
