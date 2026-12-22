/* 同一張圖只改一個數字：換過去的那 0.1、0.2 秒，圖不可以先消失再從頭畫（12/23：進場淡入、描線被重播，整張空白快一秒）。
   題目用 given.json 的寫法，每題挑一個數字改掉；看得見的東西少於前後兩版較少那版的一半就算錯。
   node mixa/test/stay.js [engine.html]；約 15 秒；有錯結束碼 1 */
const path = require('path'), fs = require('fs'); let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'given.json'))), L = (Array.isArray(G) ? G : Object.values(G)).map(x => x.p || x.spec || x).filter(x => x && x.kind && !/^(dice|factorial|recursion)$/.test(x.kind));   /* 骰子重擲、遞迴一層一層呼叫：本來就要重演 */
const change = s => { const k = Object.keys(s).find(k => typeof s[k] === 'number' && s[k] !== 0); return k ? { ...s, [k]: Number.isInteger(s[k]) ? s[k] + 1 : +(s[k] * 1.2).toPrecision(3) } : null; };
const T = L.map(s => [s, change(s)]).filter(x => x[1]);
(async () => { const b = await pw.chromium.launch(), bad = []; let k = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); await p.goto('file://' + path.resolve(process.argv[2] || path.join(__dirname, '../engine.html')) + '?nosub=1&w=1280&h=800'); await p.waitForFunction(() => window.SB && SB.R && SB.R.solid);
    while (k < T.length) { const [a, c] = T[k++]; const r = await p.evaluate(async ([a, c]) => {
      const seen = () => { const P = SB.panels.get('a'); let n = 0; if (!P) return 0; const op = e => { let o = 1; for (; e && e !== P.el; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none') return 0; o *= +s.opacity; } return o; };
        P.inner.querySelectorAll('text,path,rect,circle,line,polygon,td,.katex-html').forEach(e => { if (e.closest('defs,marker,clipPath,mask,[data-late]') || e.querySelector('animateMotion') /* 電流小點會重新起跑 */ || op(e) < .35) return; const s = getComputedStyle(e), d = parseFloat(s.strokeDashoffset), g = parseFloat(s.strokeDasharray); if (g && d > .5 * g && s.fill === 'none') return; n++; }); return n; };
      const done = () => document.querySelectorAll('svg').forEach(v => { try { v.setCurrentTime(20); } catch (e) { } }), go = s => { for (let i = 0; i < s * 60; i++) SB.advance(1 / 60); };
      await SB.load({ title: '題', frames: [{ say: '先看這張圖。', show: { a } }, { say: '改一個數字看看會怎樣。', show: { a: c } }, { say: '好。', show: { a: c } }] }); let g = 0; while (SB.fi < 0 && g++ < 900) SB.advance(1 / 60); go(.9); done(); const n0 = seen(); g = 0; while (SB.fi < 1 && g++ < 2000) SB.advance(1 / 60);
      const m = []; for (let i = 0; i < 3; i++) { go(.1); await new Promise(r => requestAnimationFrame(r)); m.push(seen()); } go(1.2); done(); const n1 = seen(); return [n0, m, n1]; }, [a, c]).catch(e => ['ERR ' + e.message.slice(0, 120)]);
      const lo = Math.min(...(r[1] || [0])), ref = Math.min(r[0], r[2]); if (typeof r[0] === 'string' || ref > 3 && lo < ref * .5) bad.push(`${JSON.stringify(a).slice(0, 110)}：前 ${r[0]}、換的時候 ${r[1]}、後 ${r[2]}`); } }));
  await b.close(); if (bad.length) console.log(bad.join('\n')); console.log(`只改一個數字：${T.length} 種圖，${bad.length} 種會先消失`); process.exit(bad.length ? 1 : 0); })();
