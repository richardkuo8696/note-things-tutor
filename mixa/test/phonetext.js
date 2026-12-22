/* 手機上圖裡的字夠不夠大：node mixa/test/phonetext.js（約 5 秒）。只看有長說明的常用圖，最小字實際要 ≥ 8.2px（碰撞圖旁邊沒空位的「1 m/s」只能到 8.4），而且不可疊字 */
const { chromium } = require('playwright');
const Q = [{ kind: 'incline', angle: 30, m: 2, mu: .2 }, { kind: 'emwave' }, { kind: 'refraction', n1: 1.5, n2: 1, angles: [15, 30, 40, 50, 65] }, { kind: 'atwood', m1: 2, m2: 3 }, { kind: 'lever', left: [[4, 2]], right: [[2, 4]] }, { kind: 'collision', m1: 2, m2: 1, v1: 3, v2: 0 }];
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 610, height: 1071 } }); await p.goto('file://' + require('path').join(__dirname, '../engine.html') + '?nosub=1&w=610&h=1071'); await p.waitForTimeout(700); let bad = 0;
  for (const q of Q) { const r = await p.evaluate(async q => { await SB.load({ title: '題目', frames: [{ say: '看這裡。', show: { a: q } }] }); for (let i = 0; i < 40; i++) SB.advance(.1);
    const z = [...document.querySelectorAll('.panel svg text')].filter(t => t.textContent.trim() && getComputedStyle(t).visibility !== 'hidden').map(t => { const m = t.getScreenCTM(); return [parseFloat(getComputedStyle(t).fontSize) * Math.hypot(m.a, m.b) * .592, t.textContent.slice(0, 12)]; }).sort((a, b) => a[0] - b[0]); return { z: z[0], ov: SB.check().overlap, err: SB.issues.filter(i => i.kind === 'bigtext-err').length }; }, q);
    const ok = r.z && r.z[0] >= 8.2 && !r.ov.length && !r.err; if (!ok) bad++; console.log(ok ? '過' : '沒過', q.kind, r.z && r.z[0].toFixed(1) + ' ' + r.z[1], JSON.stringify(r.ov)); }
  await b.close(); console.log(bad ? bad + ' 項沒過' : '全部通過'); process.exit(bad ? 1 : 0); })();
