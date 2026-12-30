/* 出場要連貫，不可以跳格（12/30 Richard：「先畫了線，箭頭晚一下下才出現」「很多地方都有那種跳幀的感覺」）
   node mixa/test/pop.js [engine.html] [圖的清單.json]　清單不給就用 mixa/test/specs 裡全部的圖，每種一張
   每秒 30 格逐格看畫面上真正的樣子（不看引擎的標記），抓四種：
     1 線一格就畫完：超過 90 像素的線，一格之間從看不到四成變成幾乎整條
     2 箭頭晚到：帶箭頭的線畫到一半以上，尖端那裡沒有箭頭
     3 虛線先是實線：畫的途中不是一段一段的
     4 閃一下：已經完全出現的東西又淡掉、再出現
   沒過結束碼 1 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), eng = path.resolve(process.argv[2] || path.join(__dirname, '../engine.html'));
const pt = (x, y) => [x, y], must = [
  { kind: 'geo', points: { O: pt(0, 0), A: pt(4, 1), B: pt(1, 3) }, vecs: [{ from: 'O', to: 'A', label: 'u' }, { from: 'O', to: 'B', label: 'v' }], segs: [{ from: 'A', to: 'B', dash: true }] },
  { kind: 'geo', points: { A: pt(0, 0), B: pt(5, 0), C: pt(5, 3) }, segs: [{ from: 'A', to: 'B', arrow: true }, { from: 'B', to: 'C', arrow: true }, { from: 'A', to: 'C', dash: true, arrow: true }] },
  { kind: 'live', x: [0, 5], y: [0, 5], segs: [{ from: [0, 0], to: [4, 3], arrow: true }], read: [{ t: '長度', v: '5', d: 1 }] }];
const D = path.join(__dirname, 'specs'), M = {}; const go = v => { if (!v || typeof v !== 'object') return; if (typeof v.kind === 'string' && !Array.isArray(v)) { if (!/^(kin|ask|image|html|dice)$/.test(v.kind)) /* 骰子翻面本來就是一面換一面 */ (M[v.kind] = M[v.kind] || []).push(v); return; } Object.values(v).forEach(go); };
(process.argv[3] ? [process.argv[3]] : fs.readdirSync(D).filter(f => /\.json$/.test(f)).sort().map(f => path.join(D, f))).forEach(f => { try { go(JSON.parse(fs.readFileSync(f))); } catch (e) { } });
const Q = [...must, ...Object.keys(M).sort().map(k => M[k].sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0])], bad = []; let k = 0, n = 0, arrows = 0;
const run = async s => { document.querySelectorAll('.panel').forEach(e => e.remove()); SB.panels.clear(); SB.tweens.length = 0; SB.cueT = []; await SB.load({ title: '', cue: true, frames: [{ say: '看圖', show: { a: s } }] });
  const born = new Map(), R = new Set(), seen = new Map(); let t = 0, ar = 0; const step = () => { SB.advance(1 / 30); t += 1 / 30; document.querySelectorAll('#stage svg').forEach(v => { if (v.ownerSVGElement) return; if (!born.has(v)) { born.set(v, t); v.pauseAnimations(); } v.setCurrentTime(t - born.get(v)); }); };
  const nm = e => (e.getAttribute('data-k') || e.getAttribute('data-q') || (e.closest('[data-k]') || e).getAttribute('data-k') || e.tagName), op = e => { let o = 1; for (let q = e; q && !(q.classList && q.classList.contains('panel')); q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' || c.display === 'none') return 0; o *= +c.opacity; const m = /inset\(-30% ([\d.]+)%/.exec(q.style.clipPath || ''); if (m) o *= 1 - m[1] / 100; } return o; };
  for (let i = 0; i < 100; i++) { step(); const P = [...SB.panels.values()][0]; if (!P || !P.node) continue;
    for (const e of P.node.querySelectorAll('line,path,polyline,polygon,rect,circle,ellipse,text')) { if (e.closest('defs,marker,[data-late],[data-loop],[data-own],[data-live]') && !e.closest('[data-live]')) continue; if (/^lv:/.test((e.closest('[data-k]') || e).getAttribute('data-k') || '')) continue; if (e.querySelector('animateMotion,animate[repeatCount],animate[values]') || e.parentNode.querySelector(':scope>animate,:scope>animateMotion')) continue;
      const W = seen.get(e) || { v: 0, top: 0, L: null }; const c = getComputedStyle(e), o = op(e); let v = 1, px = 0, m = null; const isT = e.tagName === 'text';
      if (!isT) { if (W.L == null) { try { W.L = e.getTotalLength(); } catch (_) { W.L = 0; } } m = e.getScreenCTM(); px = W.L * (m ? Math.hypot(m.a, m.b) : 1); const PL = parseFloat(e.getAttribute('pathLength')) || W.L, d = (c.strokeDasharray || '').split(/[\s,]+/).map(parseFloat), off = parseFloat(c.strokeDashoffset) || 0;
        const orig = e.getAttribute('stroke-dasharray'), real = orig && orig !== 'none' && !e.hasAttribute('pathLength') && parseFloat(orig) < W.L * .5; if (real && e.style.strokeDasharray) { v = Math.min(1, d.slice(0, -1).reduce((a, b) => a + b, 0) / PL); if (d[0] > parseFloat(orig) * 1.2 + 1) R.add('虛線先是實線 ' + nm(e)); } else if (d[0] >= PL * .95) v = Math.max(0, Math.min(1, 1 - off / PL)); else if (d[0] === 0 && d.length <= 2) v = 0;
        const none = c.stroke === 'none', vv = v * o; if (!none && px > 90 && i > 1 && W.n && vv - W.v > .6) R.add('線一格就冒出來 ' + nm(e) + ' ' + Math.round(px) + 'px');
        const mk = e.__mk && e.__mk.find(q => q[0] === 'marker-end'); if (mk && px > 60 && v > .5 && v < .99 && o > .5) { ar++; const q = e.getPointAtLength(W.L * v), X = m.a * q.x + m.c * q.y + m.e, Y = m.b * q.x + m.d * q.y + m.f; const H = [...P.node.querySelectorAll('[data-ride]')].some(g => { const r = g.getBoundingClientRect(); return r.width > 1 && getComputedStyle(g).visibility !== 'hidden' && X > r.left - 6 && X < r.right + 6 && Y > r.top - 6 && Y < r.bottom + 6; }); if (!H) R.add('箭頭沒跟著 ' + nm(e)); } W.v = vv; }
      /* 閃：出現過又淡掉 */ const z = isT ? o : W.v; if (W.top > .97 && z < .5 && i < 95) W.low = 1; if (W.low && z > .9 && !W.f) { W.f = 1; R.add('閃一下 ' + nm(e)); } W.top = Math.max(W.top, z); W.n = 1; seen.set(e, W); } }
  return [[...R], ar]; };
(async () => { const b = await chromium.launch(); await Promise.all([1, 2, 3, 4].map(async () => { const open = async () => { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.route(u => /^http/.test(u.protocol), r => r.abort()); await p.goto('file://' + eng + '?nosub=1&w=1280&h=720'); await p.waitForFunction(() => window.SB && SB.R && SB.R.solid); return p; }; let p = await open();
  while (k < Q.length) { const i = k++; try { const [r, a] = await p.evaluate(run, Q[i]); n++; arrows += a; if (r.length) bad.push(`${i} ${Q[i].kind}：${r.slice(0, 4).join('、')}${r.length > 4 ? ' …共 ' + r.length : ''}`); } catch (e) { bad.push(`${i} ${Q[i].kind}：畫不出來 ${String(e).slice(0, 120)}`); await p.close().catch(() => { }); p = await open(); } } })); await b.close();
  bad.sort((a, b) => parseInt(a) - parseInt(b)).forEach(x => console.log('✗', x)); console.log(`看了 ${n} 張圖，箭頭核對 ${arrows} 格，有問題 ${bad.length} 張`); process.exit(bad.length || !arrows ? 1 : 0); })();
