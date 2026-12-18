/* 回歸檢查（不花錢）：把題庫裡每一題模型輸出的 JSON 重播一遍，收集引擎回報的問題與主控台錯誤，存成一份結果。
   node cine/test/regress.js 題庫資料夾 輸出.json [網址]；拿主線跟修改版各跑一次再比（cine/test/regress-diff.js）。
   通用檢查：重播結束時，任兩個沒寫關係的實心物件不可相交（_guardSolids 的規則），違反就列出。 */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [dir, out, url = 'http://127.0.0.1:8800'] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json') && !/sheets/.test(f)).sort();
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }); const res = {};
  for (const f of files) { let spec; try { spec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { continue; } if (!spec || !Array.isArray(spec.beats)) continue;
    const ctx = await b.newContext({ viewport: { width: 960, height: 600 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { localStorage.setItem('ntut_claude_key', 'x'); localStorage.setItem('cine_mute', '1'); localStorage.setItem('cine_look_check', '0'); });
    await ctx.route(/hanzi-writer-data|jsdelivr/, r => r.fulfill({ status: 404, body: '' }));
    const p = await ctx.newPage(); const cons = []; p.on('pageerror', e => cons.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) cons.push(m.text().slice(0, 200)); });
    const t0 = Date.now();
    try { await p.goto(url + '/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
      await p.evaluate((spec) => { const c = window.cine; document.body.classList.add('in3d'); c.gate = () => true; c.onBeat = () => null; cancelAnimationFrame(c._raf); c.running = false; c.opts.manual = true; c.descend(9); c.load(spec, { patch: false, partial: false }); c.markFinal(); }, spec);
      await p.waitForTimeout(2500);
      for (let i = 0; i < 90; i++) { const e = await p.evaluate(() => { cine.advance(1, 10); return !!cine._ended; }); if (e) break; }
      await p.evaluate(() => cine.advance(1, 10));
      const r = await p.evaluate(() => { const c = cine, solids = [...c.objs.values()].filter(o => o.root.visible && o.opacity > 0.3 && !o.board && ['asset', 'box', 'ball', 'cyl', 'cone', 'ramp', 'lathe', 'extrude', 'glb', 'code', 'plank', 'torus'].includes(o.kind));
        const over = []; for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const a = solids[i], o = solids[j]; if (a.zone !== o.zone || (c._related && c._related(a, o))) continue; const bo = c._box(o).expandByScalar(-0.002); if (c._box(a).intersectsBox(bo) && c._solidHit(a, o, bo)) over.push(a.id + '×' + o.id); }
        return { issues: c.issues, over, n: c.objs.size }; });
      res[f] = Object.assign(r, { cons, sec: Math.round((Date.now() - t0) / 1000) });
    } catch (e) { res[f] = { err: e.message.slice(0, 200), cons }; }
    process.stdout.write(f + ' ' + JSON.stringify({ over: (res[f].over || []).length, iss: (res[f].issues || []).length, cons: cons.length, err: res[f].err }) + '\n');
    await ctx.close(); }
  fs.writeFileSync(out, JSON.stringify(res, null, 1)); await b.close(); })();
