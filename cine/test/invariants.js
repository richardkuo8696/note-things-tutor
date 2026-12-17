/* 引擎通用規則的自動驗收（不花錢、不看截圖）。每一項是「對任何物件都要成立」的規則，用固定小場景驗：
   1 咬合齒輪轉 5 秒，任何時刻齒都不互相穿過；咬合的中心距＝兩個節圓半徑和
   2 物件被 move 推向牆：停在牆前，不會一步跳過去
   3 兩個程式畫的齒輪疊在一起（沒寫關係）：擺放時推開
   4 電橋四個電阻相等：檢流計那兩段導線電流＝0；電池電流＝V/R
   5 接錯的電路（電阻兩腳接一起、LED 一腳懸空、電源沒回路）：引擎回報短路、斷路
   6 重播結束時，任兩個沒寫關係的實心物件都不相交
   node cine/test/invariants.js；任何一項失敗結束碼 1。 */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const URL0 = process.env.CINE_URL || 'http://127.0.0.1:8800', D = path.join(__dirname, 'scenes');
async function scene(b, file, fn, sec = 4) { const spec = JSON.parse(fs.readFileSync(path.join(D, file), 'utf8'));
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 800, height: 500 } }); await ctx.addInitScript(() => { localStorage.setItem('ntut_claude_key', 'x'); localStorage.setItem('cine_mute', '1'); localStorage.setItem('cine_look_check', '0'); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL0 + '/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  await p.evaluate((spec) => { const c = window.cine; c.gate = () => true; c.onBeat = () => null; cancelAnimationFrame(c._raf); c.running = false; c.opts.manual = true; c.load(spec, { patch: false, partial: false }); c.markFinal(); }, spec);
  await p.waitForTimeout(2500); await p.evaluate(s => cine.advance(s, 20), sec); await p.evaluate('window.overlapAll = ' + overlapAll.toString());
  const r = await p.evaluate(fn); await ctx.close(); if (errs.length) r.push('頁面錯誤：' + errs[0]); return r; }
function overlapAll() { return (() => { const c = cine, S = [...c.objs.values()].filter(o => o.root.visible && o.opacity > 0.3 && !o.board && ['asset', 'box', 'ball', 'cyl', 'cone', 'ramp', 'lathe', 'extrude', 'glb', 'code', 'plank', 'torus'].includes(o.kind)), out = [];
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], o = S[j]; if (a.zone !== o.zone || c._related(a, o)) continue; const bo = c._box(o).expandByScalar(-0.002); if (c._box(a).intersectsBox(bo) && c._solidHit(a, o, bo)) out.push('相交：' + a.id + '×' + o.id); } return out; })(); }
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] }); const fails = [];
  const T = async (name, file, fn, sec) => { const r = await scene(b, file, fn, sec); console.log((r.length ? '✗ ' : '✓ ') + name + (r.length ? '：' + r.join('；') : '')); if (r.length) fails.push(name); };
  await T('齒輪咬合不穿插', 'gear-mesh.json', () => { const a = cine._get('big'), s = cine._get('small'), out = []; if (!a._gearG || !s._gearG) return ['齒輪沒建好'];
    const d = a._gearG.getWorldPosition(a.root.position.clone()).distanceTo(s._gearG.getWorldPosition(a.root.position.clone())), want = a._gearG.userData.gear.r + s._gearG.userData.gear.r; if (Math.abs(d - want) > 1e-4) out.push('中心距 ' + d.toFixed(4) + '，應為 ' + want.toFixed(4));
    let bad = 0; for (let i = 0; i < 40; i++) { cine.advance(0.13, 20); const bb = cine._box(s).expandByScalar(-0.0005); if (cine._solidHit(a, s, bb)) bad++; } if (bad) out.push(bad + '/40 格齒互相穿過');
    if (!(Math.abs(a._gang) > 1)) out.push('大齒輪沒有轉'); if (Math.sign(a._gang) === Math.sign(s._gang)) out.push('兩個齒輪同方向轉'); return out.concat(overlapAll()); }, 1);
  await T('行星齒輪：公轉＋咬合不穿插', 'planetary.json', () => { const g = (i) => cine._get(i), S = g('sun'), R = g('ring'), out = [], P = ['p1', 'p2', 'p3'].map(g); if (!S._gearG || !R._gearG || P.some(p => !p._gearG)) return ['齒輪沒建好'];
    P.forEach(p => { if (![].concat(p.spec.mesh || []).includes('sun')) out.push(p.id + ' 沒有自動咬合太陽輪'); });
    const c0 = P[0]._gearG.getWorldPosition(S.root.position.clone()), s0 = S._gang; let bad = 0;
    for (let i = 0; i < 40; i++) { cine.advance(0.13, 20); for (const p of P) { const bb = cine._box(p).expandByScalar(-0.0005); if (cine._solidHit(S, p, bb) || cine._solidHit(R, p, bb)) bad++; } }
    if (bad) out.push(bad + ' 次行星輪穿過太陽輪或齒圈');
    const c1 = P[0]._gearG.getWorldPosition(S.root.position.clone()), sp = S._gearG.getWorldPosition(S.root.position.clone()), a0 = Math.atan2(-(c0.z - sp.z), c0.x - sp.x), a1 = Math.atan2(-(c1.z - sp.z), c1.x - sp.x);
    let da = a1 - a0; while (da < -Math.PI) da += 2 * Math.PI; while (da > Math.PI) da -= 2 * Math.PI; const want = (S._gang - s0) * 12 / 48; let w = want % (2 * Math.PI); if (w > Math.PI) w -= 2 * Math.PI;
    if (Math.abs(da - w) > 0.02) out.push('行星架轉了 ' + da.toFixed(3) + ' rad，應為 ' + w.toFixed(3) + '（太陽轉角的 1/4）');
    if (Math.abs(R._gang || 0) > 1e-9) out.push('齒圈不該轉'); return out.concat(overlapAll()); }, 1);
  await T('曲柄滑塊：連桿長度不變、滑塊只沿 x 動', 'crank-slider.json', () => { const g = (i) => cine._get(i), S = g('slider'), P = g('pin'), out = []; const y0 = S.root.position.y, z0 = S.root.position.z; let L0 = null, xs = [];
    for (let i = 0; i < 40; i++) { cine.advance(0.1, 20); const a = cine._resolveLook('pin'), b = cine._resolveLook('slider'); const L = a.distanceTo(b); if (L0 == null) L0 = L; if (Math.abs(L - L0) > 1e-3) { out.push('連桿長度變了 ' + L0.toFixed(4) + '→' + L.toFixed(4)); break; } xs.push(S.root.position.x); }
    if (Math.abs(S.root.position.y - y0) > 1e-4 || Math.abs(S.root.position.z - z0) > 1e-4) out.push('滑塊離開了滑軌方向');
    const span = Math.max(...xs) - Math.min(...xs); if (Math.abs(span - 0.3) > 0.01) out.push('滑塊行程 ' + span.toFixed(3) + '，應為 2r＝0.300'); return out; }, 1);
  await T('移動不穿牆', 'move-block.json', () => { const a = cine._get('a'), w = cine._get('wall'), out = []; if (cine._box(a).min.x > cine._box(w).min.x) out.push('a 穿過了牆（x=' + a.root.position.x.toFixed(3) + '）'); if (!cine.issues.some(x => /會穿過/.test(x))) out.push('沒有回報模型'); return out.concat(overlapAll()); });
  await T('擺放時推開', 'code-gears-overlap.json', () => overlapAll(), 3);
  await T('電橋平衡檢流計無電流', 'bridge.json', () => { const C = cine._csol, out = []; if (!C) return ['電路沒解出來'];
    for (const [g, I] of C.cur) { const w = g.w.id; if (/^ckt_(2_2|3_2)$/.test(w) && Math.abs(I) > 1e-9) out.push(w + ' 有電流 ' + I); }
    const Ib = Math.abs(C.sol.I.get('bat')); if (Math.abs(Ib - 0.015) > 1e-6) out.push('電池電流 ' + Ib + '，應為 0.015'); return out.concat(overlapAll()); }, 14);
  await T('接錯的電路要回報', 'circuit-faults.json', () => { const iss = cine.issues.join('\n'), out = []; if (!/短路：「r1」/.test(iss)) out.push('沒抓到 r1 短路'); if (!/斷路：「led」/.test(iss)) out.push('沒抓到 LED 懸空'); return out; }, 3);
  await T('邏輯閘漏接要回報、單獨的符號不算', 'logic-faults.json', () => { const iss = cine.issues.join('\n'), out = []; if (!/「A1」的輸入 b 沒有接線/.test(iss)) out.push('沒抓到 A1.b 漏接'); if (/legend/.test(iss)) out.push('單獨展示的符號被誤判'); if (/「X1」|「O1」/.test(iss)) out.push('接好的閘被誤判'); return out; }, 3);
  await b.close(); console.log(fails.length ? fails.length + ' 項失敗' : '全部通過'); process.exit(fails.length ? 1 : 0); })();
