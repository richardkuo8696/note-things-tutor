/* 並排上課：老師看旁邊的筆記頁、把題目寫上去（12/27，app/side.js）。假 AI、假聲音，約一分鐘。
   node mixa/test/side.js [off]；SHOT=資料夾/ 會存截圖。off＝mixa_side=0，送出去的內容不可以多任何東西 */
const { open, sleep } = require('../../app/test/h'), { tab } = require('../../app/test/scenes'), OFF = process.argv.includes('off'), fs = require('fs');
(async () => { const a = await open({ quiet: 1, w: 1280, h: 800, ls: OFF ? { mixa_side: '0' } : {} }); const L = a.L(), N = () => a.N(); let bad = 0, page = null; const ck = (n, ok, x) => { if (!ok) bad++; console.log((ok ? '過 ' : '錯 ') + n + (x == null ? '' : '：' + x)); };
  a.st.claude = async (b, k) => k !== 'sbdraw' ? null : JSON.stringify(Object.assign({ title: '回答', frames: [{ say: '好，我們看這裡。', show: { a: { kind: 'card', title: '重點', text: '看這裡' } } }] }, page ? { page, wait: true } : { ask: '你覺得呢？' }));
  const imgs = c => (JSON.stringify(c.bd.messages || '').match(/"data":"([^"]+)"/g) || []), txt = c => JSON.stringify(c.bd.messages || '');
  const ask = async (t, s = 6500) => { for (let i = 0; i < 40; i++) { const busy = await L.evaluate(() => { const l = window.__triLive; return l && l.playEnd > performance.now(); }); if (!busy) break; await sleep(250); } const i = a.calls.length; a.say(t); await sleep(s); const c = a.calls.slice(i); return { sb: c.filter(x => x.k === 'sbdraw' && !/haiku/.test(x.bd.model)/* 合作上課：接話那個看不到筆記頁 */), brain: c.filter(x => x.k === 'brain').length }; };
  const draw = async (y, x0) => { const f = await a.pg.evaluate(() => { const r = document.getElementById('fN').getBoundingClientRect(); return [r.left, r.width]; }), x = f[0] + (x0 || .3) * f[1]; await a.pg.mouse.move(x, y); await a.pg.mouse.down(); for (let i = 0; i < 16; i++) await a.pg.mouse.move(x + i * 7, y + Math.sin(i) * 10); await a.pg.mouse.up(); await sleep(1700); };
  const st = () => N().evaluate(() => { const e = window.__hnqEditor(), l = window.__hnqLib().get(); return { nb: l.currentId, lib: window.__hnqLibApi.key(), k: e.pageIndex || 0, ps: e.doc.pages.map(p => ({ n: p.strokes.length, b: ((p.paper.template || {}).blocks || []).map(b => ({ t: b.text, y: +b.y.toFixed(3), h: +b.h.toFixed(3) })) })) }; });
  await tab(a, '並排筆記'); await sleep(2500); await L.evaluate(() => document.querySelector('#vbtn').click()); await sleep(2200);
  let r = await ask('我想學素描的明暗'); ck('沒提到筆記、沒寫東西：不附圖', r.sb.length && !imgs(r.sb[0]).length);
  if (OFF) { ck('關掉時沒有並排說明', !/【並排】/.test(txt(r.sb[0]))); await draw(300); r = await ask('你看我畫得好不好'); ck('關掉時不附圖', !imgs(r.sb[0]).length); }
  else {
    ck('有並排說明', /【並排】/.test(txt(r.sb[0])));
    r = await ask('你看我右邊畫得好不好看'); ck('空白頁：照實說空白', r.sb.length && !imgs(r.sb[0]).length && /空白/.test(txt(r.sb[0])));
    await draw(280); r = await ask('我畫好了，你看我右邊畫得好不好看'); const i1 = imgs(r.sb[0])[0]; ck('開口問就附圖，不用按鍵', !!i1 && /挑一兩個最值得改/.test(txt(r.sb[0]))); ck('不再叫大腦接手', !r.brain, r.brain);
    r = await ask('那陰影是什麼'); ck('沒變也沒提到：不重送圖', r.sb.length && !imgs(r.sb[0]).length);
    /* 頁面有舊筆跡、沒寫新的：口頭回答或講老師的圖，不附圖、不說「我看一下」（12/27 核心討論串抓到的） */
    for (const t of ['我算出來是六', '我算是負二', '我們再算一次', '我想改成學電路學', '電流往右邊流嗎', '右邊那條線是什麼']) { const k = a.tts.length; r = await ask(t, 4500); const said = a.tts.slice(k).join(''); ck('不當成看筆記：' + t, r.sb.every(c => !imgs(c).length && !/他提到那一頁/.test(txt(c))) && !/我看一下/.test(said), r.sb.length); }
    const own = await L.evaluate(L => L.map(t => window.__mixSide.own(t)), ['我算出來是六', '右邊那條線是什麼', '給我換個主題，不要練習了', '我現在想練習電路學', '這個問題給我講清楚', '出三題給我練習', '再來一題', '幫我看寫得對不對', '我想練習']); ck('哪些話由這裡做完', own.join() === [0, 0, 0, 0, 0, 1, 1, 1, 1].map(Boolean).join(), own.join());
    await draw(340); r = await ask('你再看一次'); const i2 = imgs(r.sb[0])[0]; ck('改完再問：是新的圖', !!i2 && i2 !== i1); ck('知道第幾頁、寫在哪', /第 1 頁，共 1 頁；剛寫的在/.test(txt(r.sb[0])), (txt(r.sb[0]).match(/剛寫的在[^）]*/) || [])[0]); if (i2 && process.env.SHOT) fs.writeFileSync(process.env.SHOT + 'side-img.jpg', Buffer.from(i2.slice(8, -1), 'base64'));
    await draw(390); r = await ask('應該是左上角'); ck('剛寫了新的：自己附圖', imgs(r.sb[0]).length === 1 && /他剛在上面寫了新東西/.test(txt(r.sb[0])));
    const s0 = await st(); page = [{ q: '畫一個球，光從左上方來，標出最亮和最暗的地方。', a: '左上最亮' }, { q: '求 $\\frac{d}{dx}x^2$ 在 $x=3$ 的值。', a: '$6$' }, { q: '畫一個圓柱，加上明暗交界線。', a: '中間偏右' }];
    r = await ask('出三題到我的筆記讓我練習', 7000); page = null; const s1 = await st(); if (process.env.SHOT) await a.sh(process.env.SHOT + 'side-q.png'); const B = s1.ps.flatMap(p => p.b); ck('題目寫在同一本、手寫都還在', s1.nb === s0.nb && s1.lib === s0.lib && B.length === 3 && s1.ps[0].n === s0.ps[0].n, JSON.stringify(s1.ps)); ck('出題不叫大腦', !r.brain);
    ck('題目不重疊、有地方寫', s1.ps.every(p => p.b.every((b, i) => b.y + b.h <= 1.001 && (!i || b.y > p.b[i - 1].y + p.b[i - 1].h + .1))));
    await draw(560); r = await ask('我寫好了'); ck('寫完：帶圖和參考答案', imgs(r.sb[0]).length === 1 && /參考答案/.test(txt(r.sb[0])));
    /* 大腦自己用 push_question 也寫在這一頁；放不下就加一頁 */
    const p = await L.evaluate(() => window.__tablet.push({ title: '練習', items: [1, 2, 3, 4].map(i => ({ q: '第二組第 ' + i + ' 題：說明光源和陰影的關係。', a: 'x' })) })); await sleep(1500); const s2 = await st(); ck('寫滿就加一頁、還是同一本', s2.nb === s0.nb && s2.ps.length > 1 && s2.ps.flatMap(p => p.b).length === 7 && /旁邊開著的筆記頁/.test(p), s2.ps.map(p => p.b.length)); if (process.env.SHOT) await a.sh(process.env.SHOT + 'side-q2.png');
    /* 純講義頁（沒寫過字）：問得到；題目不蓋在講義上 */
    await N().evaluate(async () => { const c = document.createElement('canvas'); c.width = 600; c.height = 848; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 848); x.fillStyle = '#000'; x.font = '30px sans-serif'; x.fillText('Lecture 5: Light', 60, 90); const b = await new Promise(r => c.toBlob(r, 'image/png')), ps = await window.__hnqFilePages([new File([b], 'l.png', { type: 'image/png' })]); await window.__hnqEdit(window.__hnqLib().get().currentId, window.__hnqLibApi.key(), P => P.concat(ps)); const e = window.__hnqEditor(); setTimeout(() => e.goToPage(e.doc.pages.length - 1), 300); }); await sleep(2500);
    const s3 = await st(); r = await ask('右邊講義這一頁在講什麼'); ck('純講義頁也看得到', imgs(r.sb[0]).length === 1 && s3.k === s3.ps.length - 1, s3.k + 1 + '/' + s3.ps.length); page = [{ q: '光源在左邊時，影子在哪邊？', a: '右邊' }]; r = await ask('依照這頁講義出一題給我寫'); page = null; const s4 = await st(); ck('題目寫在講義後面的新頁', s4.ps.length === s3.ps.length + 1 && s4.ps[s4.ps.length - 1].b.some(b => /影子/.test(b.t))); if (process.env.SHOT) await a.sh(process.env.SHOT + 'side-h.png');
  }
  if (a.errs.length) { bad++; console.log(a.errs.join('\n')); } console.log(bad ? bad + ' 項失敗' : '全部通過'); await a.close(); process.exit(bad ? 1 : 0); })().catch(e => { console.log('ERR', e); process.exit(1); });
