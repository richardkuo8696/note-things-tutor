/* 引擎通用規則的自動驗收（不花錢、不看截圖）。每一項是「對任何物件都要成立」的規則，用固定小場景驗：
   1 咬合齒輪轉 5 秒，任何時刻齒都不互相穿過；咬合的中心距＝兩個節圓半徑和
   2 物件被 move 推向牆：直線被擋就繞過去，任何一格都不穿牆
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
  const T = async (name, file, fn, sec) => { if (process.env.ONLY && !process.env.ONLY.split('|').some(k => name.includes(k))) return; const r = await scene(b, file, fn, sec); console.log((r.length ? '✗ ' : '✓ ') + name + (r.length ? '：' + r.join('；') : '')); if (r.length) fails.push(name); };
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
  await T('移動不穿牆：直線被擋就繞過去、每一格都不相交', 'move-block.json', () => { const a = cine._get('a'), w = cine._get('wall'), out = []; let bad = 0;
    for (let i = 0; i < 30; i++) { cine.advance(0.1, 5); const bb = cine._box(a).expandByScalar(-0.002); if (cine._box(w).intersectsBox(bb) && cine._solidHit(w, a, bb)) bad++; }
    if (bad) out.push(bad + ' 格 a 跟牆相交'); if (!(a.root.position.x > 0.1)) out.push('a 沒有繞過牆到目的地（x=' + a.root.position.x.toFixed(3) + '）'); return out.concat(overlapAll()); }, 0.3);
  await T('指定路線硬穿牆：快速移動也停在牆前並回報', 'move-via-wall.json', () => { const a = cine._get('a'), w = cine._get('wall'), out = []; if (cine._box(a).min.x > cine._box(w).min.x) out.push('a 穿過了牆（x=' + a.root.position.x.toFixed(3) + '）'); if (!cine.issues.some(x => /會穿過/.test(x))) out.push('沒有回報模型'); return out.concat(overlapAll()); });
  await T('擺放時推開', 'code-gears-overlap.json', () => overlapAll(), 3);
  await T('電橋平衡檢流計無電流', 'bridge.json', () => { const C = cine._csol, out = []; if (!C) return ['電路沒解出來'];
    for (const [g, I] of C.cur) { const w = g.w.id; if (/^ckt_(2_2|3_2)$/.test(w) && Math.abs(I) > 1e-9) out.push(w + ' 有電流 ' + I); }
    const Ib = Math.abs(C.sol.I.get('bat')); if (Math.abs(Ib - 0.015) > 1e-6) out.push('電池電流 ' + Ib + '，應為 0.015'); return out.concat(overlapAll()); }, 14);
  await T('接錯的電路要回報', 'circuit-faults.json', () => { const iss = cine.issues.join('\n'), out = []; if (!/短路：「r1」/.test(iss)) out.push('沒抓到 r1 短路'); if (!/斷路：「led」/.test(iss)) out.push('沒抓到 LED 懸空'); return out; }, 3);
  await T('邏輯閘漏接要回報、單獨的符號不算', 'logic-faults.json', () => { const iss = cine.issues.join('\n'), out = []; if (!/「A1」的輸入 b 沒有接線/.test(iss)) out.push('沒抓到 A1.b 漏接'); if (/legend/.test(iss)) out.push('單獨展示的符號被誤判'); if (/「X1」|「O1」/.test(iss)) out.push('接好的閘被誤判'); return out; }, 3);
  await T('RC 充電：開關打開不算斷路、閉合後電流由大變小、電容電壓升到電源電壓', 'rc-charge.json', async () => { const out = [], iss = cine.issues.join('\n'); if (/回路|斷路/.test(iss)) out.push('開關打開被當成沒有回路：' + iss.slice(0, 80));
    const I = () => { const C = cine._csol; return C ? Math.abs(C.sol.I.get('r1') || 0) : null; }; if (I() > 1e-9) out.push('開關打開還有電流 ' + I());
    const go = async (sec) => { for (let k = 0; k < sec * 4; k++) { cine.advance(0.25, 3); await new Promise(r => setTimeout(r, 15)); } };   // 換參數重建的元件在真實時間載入：每步讓出一下
    while (cine.bi < 1 && cine.time < 60) await go(0.25); let i0 = 0; for (let k = 0; k < 8 && !(i0 > 1e-6); k++) { await go(0.25); i0 = I(); } await go(3); const i1 = I(); await go(25); const i2 = I(), vc = cine._cst && cine._cst.vc.get('c1');
    if (!(i0 > 0.004 && i0 <= 0.0091)) out.push('閉合後一開始的電流 ' + i0 + '，應接近 V/R＝0.009');
    if (!(i1 < i0 * 0.8 && i1 > i0 * 0.1)) out.push('3 秒後電流 ' + i1 + '，應比一開始小但還沒停（看得見的充電過程）');
    if (!(i2 < i0 * 0.02)) out.push('充飽後電流 ' + i2 + '，應接近 0'); if (!(Math.abs(vc - 9) < 0.2)) out.push('充飽後電容電壓 ' + vc + '，應接近 9 V');
    if (/沒有電流/.test(cine.issues.join('\n'))) out.push('充飽後把「沒有電流」當成錯誤回報'); return out.concat(overlapAll()); }, 3);
  await T('看板排版：沒座標的字由引擎排、字跟字不相疊、不出板子；標籤不壓線', 'board-autoflow.json', () => { const B = cine._get('b').board, out = [], bx = [];
    B.items.forEach((it, i) => { const f = B.fit[i]; if (!it || !f || !f.b || f.box || (it.t !== 'text' && it.t !== 'math')) return; const [x0, y0, x1, y1] = f.b; if (x0 < 1 || x1 > 99 || y0 < 1 || y1 > B.hu - 1) out.push('「' + (it.text || it.tex) + '」出板子'); bx.push([f.b, it.text || it.tex]); });
    for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i][0], b = bx[j][0]; if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.2) out.push('「' + bx[i][1] + '」和「' + bx[j][1] + '」相疊'); }
    if (bx.length < 9) out.push('字少了：' + bx.length); const r = B.w / B.h; if (r < 1.3) out.push('看板沒有排成橫的（寬高比 ' + r.toFixed(2) + '）'); return out; }, 1);
  await T('函數圖資料座標：點在曲線上、割線過兩點、切線斜率對、疊加曲線沿用框；新 id 寫 append 的看板要出現並疊成圖層', 'board-plot-data.json', () => { const out = [], B = cine._get('b').board, f = B.items.find(x => x.t === 'plot'), [bx, by, bw, bh] = f.box, D = (q) => [0 + (q[0] - bx) / bw * 3, 0 + (by + bh - q[1]) / bh * 9];
    const P = B.items.find(x => x.id === 'P'), p = D([P.x, P.y]); if (Math.abs(p[0] - 1) > 1e-6 || Math.abs(p[1] - 1) > 1e-6) out.push('P 不在曲線上 ' + p);
    const sc = B.items.find(x => x.id === 'sec').pts.map(D); if (Math.abs(sc[0][1] - 1) > 1e-6 || Math.abs(sc[1][1] - 6.25) > 1e-6) out.push('割線沒過曲線上兩點 ' + JSON.stringify(sc));
    const tg = B.items.find(x => x.id === 'tan').pts.map(D), m = (tg[1][1] - tg[0][1]) / (tg[1][0] - tg[0][0]), yAt1 = tg[0][1] + m * (1 - tg[0][0]); if (Math.abs(m - 2) > 1e-3 || Math.abs(yAt1 - 1) > 1e-3) out.push('切線斜率 ' + m.toFixed(3) + '、在 x=1 的 y ' + yAt1.toFixed(3));
    const G = B.items.find(x => x.id === 'g'); if (!G || JSON.stringify(G.box) !== JSON.stringify(f.box) || !G.noAxes) out.push('疊上去的曲線沒沿用原圖的框');
    { const R = B.items.find(x => x.id === 'R'), r = D([R.x, R.y]); if (Math.abs(r[1] - 4) > 1e-6) out.push('疊上去曲線上的點不在那條曲線上 ' + r); }
    const o2 = cine._get('b2'); if (!o2 || o2.opacity < 0.5) out.push('b2 沒出現 ' + (o2 && o2.opacity)); else if (o2.layerOf !== 'b') out.push('b2 沒疊成 b 的圖層');
    else { const Q = o2.board.items.find(x => x.id === 'Q'), q = D([Q.x, Q.y]); if (Math.abs(q[1] - 4) > 1e-6) out.push('圖層上的 Q 不在曲線上 ' + q); } return out; }, 12);
  await T('字標在符號接腳旁要在那一腳那側；長流程換行、節點不相疊', 'board-pinlabel.json', () => { const out = [], B = cine._get('b').board, si = B.items.findIndex(x => x.t === 'sym'), sf = B.fit[si];
    for (const [txt, side] of [['V+', 1], ['V−', -1]]) { const i = B.items.findIndex(x => x.text === txt), f = B.fit[i]; if (!f) { out.push(txt + ' 沒排'); continue; } const cy = (f.b[1] + f.b[3]) / 2, cx = (f.b[0] + f.b[2]) / 2; if ((cy - sf.y) * side <= 0) out.push(txt + ' 標在錯的那一腳'); if (cx > sf.x) out.push(txt + ' 不在輸入那一側'); }
    { const i = B.items.findIndex(x => x.text === 'Vo'), f = B.fit[i]; if (!f || (f.b[0] + f.b[2]) / 2 < sf.x) out.push('Vo 不在輸出那一側'); }
    const BG = cine._get('g').board, gi = BG.items.findIndex(x => x.t === 'graph'), G = BG.fit[gi]; if (!G) return out.concat(['流程圖沒排']); const N = G.GL.N, sc = G.sc; if (G.GL.h * sc < 8) out.push('六個節點還排成一長條');
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i], b = N[j]; if (Math.abs(a.x - b.x) * 2 < (a.w + b.w) && Math.abs(a.y - b.y) * 2 < (a.h + b.h)) out.push('節點相疊 ' + a.id + b.id); } return out; }, 1);
  await T('表格長格子要折行、標題欄窄、字不被一格撐小', 'board-table.json', () => { const out = [], B = cine._get('b').board, i = B.items.findIndex(x => x.t === 'table'), f = B.fit[i]; if (!f) return ['表格沒排'];
    if (!f.L || !f.L[1] || f.L[1][1].length < 2) out.push('長格子沒折行'); if (!f.cws || f.cws[0] >= f.cws[1]) out.push('標題欄沒比內容欄窄 ' + JSON.stringify(f.cws)); if (f.fs < 2.2) out.push('表格字太小（舊版 1.36）' + f.fs.toFixed(2));
    const W = 100; if (f.b[2] > W + 0.01 || f.b[0] < -0.01) out.push('表格出界'); return out; }, 1);
  await T('式子解析：矩陣、mod、沒括號的下標接下一個變數、看板項目直接寫 id', 'board-table.json', () => { const out = [], P = globalThis.__cineParseMath; if (!P) return ['沒有 parseMath'];
    const flat = (L) => JSON.stringify(L); const m = P('A=\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}'); const mat = m.find(n => n.t === 'mat'); if (!mat || mat.rows.length !== 2 || mat.rows[0].length !== 2) out.push('矩陣沒解析成 2x2 ' + flat(m).slice(0, 120)); if (/"c":"(begin|end|pmatrix)/.test(flat(m))) out.push('矩陣指令變成字');
    if (/bmod/.test(flat(P('k \\bmod 7')))) out.push('bmod 變成字'); const d = P('D_2S_1'); if (!(d[0] && d[0].t === 'sub' && flat(d[0].sub) === flat([{ t: 'ch', c: '2' }]))) out.push('D_2S_1 下標錯 ' + flat(d).slice(0, 120));
    if (cine._itemRef('nope') !== 'nope') out.push('沒有的 id 不該被改寫'); return out; }, 1);
  await T('看板換一張、鏡頭還寫舊 id：新看板不能被淡掉；新看板內容都要等 step 時先帶到第一步', 'board-swap.json', () => { const b2 = cine._get('b2'), m = cine._get('m'), out = []; if (!b2 || !(b2.opacity > 0.5) || (b2.camFade != null && b2.camFade < 0.9)) out.push('換上的新看板被淡掉（opacity ' + (b2 && b2.opacity) + '，camFade ' + (b2 && b2.camFade) + '）'); if (!m || !(m.board.stepTo >= 1)) out.push('新看板整張空白（stepTo ' + (m && m.board.stepTo) + '）'); return out; }, 40);
  await T('看板導線接到不存在的符號：回報錯誤、不能讓頁面當掉', 'board-badwire.json', () => { const B = cine._get('b').board, out = []; if (!B.err || !/zz/.test(B.err)) out.push('沒有回報導線接不到（err：' + B.err + '）'); if (cine.bi < 1) out.push('第二段沒有播（頁面卡住）'); return out; }, 20);
  await T('看板寫在地面以下要抬上來；曲面值域爆掉要裁切；只看曲面時取景不改去推近旁邊的小球', 'board-ground.json', () => { const out = [], gy = cine.set.ground == null ? 0 : cine.set.ground, bb = cine._box(cine._get('b')), sb = cine._box(cine._get('s'));
    if (bb.min.y < gy - 1e-3) out.push('看板埋進地下 ' + bb.min.y.toFixed(2)); const h = sb.max.y - sb.min.y; if (!(h < 7)) out.push('曲面高 ' + h.toFixed(1) + ' 公尺，沒有裁切'); if (!cine._fit || !cine._fit.ids.includes('s')) out.push('取景沒有對準曲面：' + JSON.stringify(cine._fit && cine._fit.ids)); return out; }, 1);
  await T('兩個元件的迴路（LC）沒寫座標：引擎要排開成一個框、不疊在一起', 'board-lc.json', () => { const B = cine._get('b').board; if (!B._sch) return ['沒有自動排版']; const a = B._sch.sym.get('C1'), c = B._sch.sym.get('L1'); if (!a || !c) return ['符號沒排']; return Math.hypot(a.x - c.x, a.y - c.y) < 20 ? ['兩個符號疊在一起'] : []; }, 1);
  await T('修正回合拿掉又重建同名物件：新物件要留著', 'patch-redefine.json', () => { cine.load({ remove: ['cyl'], objs: [{ id: 'cyl', shape: 'cyl', r: 0.1, h: 0.2, at: [0, 0, 0] }], beats: [] }, { patch: true }); cine.advance(2, 20); const o = cine._get('cyl'); return !o ? ['圓柱不見了'] : o.opacity < 0.5 ? ['圓柱淡掉了 ' + o.opacity] : []; }, 1);
  await T('從畫出來的圖反推電路：模型畫得交叉、壓到接腳要回報', 'board-drawcheck.json', () => { const iss = cine.issues.join('\n'); return /電路圖：/.test(iss) ? [] : ['沒有回報：' + iss.slice(0, 200)]; }, 1);
  await T('看板電路圖：引擎依接法排版，不同接點的導線不交叉不重疊、平衡電橋檢流計不流', 'board-bridge.json', () => { const o = cine._get('cb'), B = o && o.board, out = []; if (!B) return ['看板沒建好'];
    if (!B._sch) return ['沒有自動排版']; const W = B.items.map((it, i) => it && it.t === 'wire' ? { it, q: B._sch.wire.get(i) } : null).filter(Boolean);
    /* 接點組：同一組的線可以重疊 */ const net = new Map(), F = (x) => { while (net.get(x) && net.get(x) !== x) x = net.get(x); return x; }; for (const w of W) { for (const r of [w.it.from, w.it.to]) if (!net.has(r)) net.set(r, r); net.set(F(w.it.from), F(w.it.to)); }
    const segs = W.flatMap(w => w.q.slice(1).map((v, k) => ({ a: w.q[k], b: v, n: F(w.it.from) })));
    const hit = (s, t) => { const o2 = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); const on = (p, a, b) => Math.abs(o2(a, b, p)) === 0 && p[0] >= Math.min(a[0], b[0]) - 1e-6 && p[0] <= Math.max(a[0], b[0]) + 1e-6 && p[1] >= Math.min(a[1], b[1]) - 1e-6 && p[1] <= Math.max(a[1], b[1]) + 1e-6;
      if (o2(s.a, s.b, t.a) * o2(s.a, s.b, t.b) < 0 && o2(t.a, t.b, s.a) * o2(t.a, t.b, s.b) < 0) return true; return on(t.a, s.a, s.b) || on(t.b, s.a, s.b) || on(s.a, t.a, t.b) || on(s.b, t.a, t.b); };
    let bad = 0; for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (segs[i].n !== segs[j].n && hit(segs[i], segs[j])) bad++; if (bad) out.push(bad + ' 處不同接點的導線交叉或碰在一起');
    if (!B.wcur) out.push('看板電路沒有解出電流'); else for (const [it, c] of B.wcur) if (/^G\./.test(it.from) || /^G\./.test(it.to)) { if (c.I !== 0) out.push('平衡電橋的檢流計導線有電流 ' + c.I); }
    return out; }, 2);
  await T('鏡頭看著看板又寫 layout:text 時，式子不能蓋在看板上', 'eq-text-board.json', () => { const c = cine, out = []; if (c.layout !== 'center') out.push('版面還是 ' + c.layout); const tr = c.textRect(), cam = c.camera; cam.updateMatrixWorld(); const bx = c._box(c._get('tb')); let top = 1;
    for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) { const v = new cam.position.constructor(x, y, z).project(cam); top = Math.min(top, (1 - v.y) / 2); }
    const sr = c.safeRect(); if (!c.overlay.eq) out.push('式子沒出現'); if (top < sr.y0 - 0.02) out.push('看板頂端 ' + top.toFixed(2) + ' 跑進式子讓出的區域（' + sr.y0.toFixed(2) + ' 以上）'); return out; }, 4);
  await b.close(); console.log(fails.length ? fails.length + ' 項失敗' : '全部通過'); process.exit(fails.length ? 1 : 0); })();
