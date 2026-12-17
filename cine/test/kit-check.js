/* 內建物件（cine-kit.js）自動檢查：每個物件、幾組參數，都要通過同一套通用規則，不看是哪個物件。
   1 零件相連：所有網格的外框連成一塊（本體沒接到腳、零件飄在旁邊就失敗）
   2 封閉表面：每個網格的每條邊都被兩個三角形共用（半圓柱少一面、看起來是空的就失敗）；本來就是片狀的（open:true 標記的網格，例如紙、膜）不算
   3 部位在物件上：說明書寫的部位點要落在物件外框裡（容許 2 毫米）
   用法：開本機伺服器（repo 根目錄 python3 -m http.server 8800）後 node cine/test/kit-check.js；SHEET=檔名 另外輸出所有物件縮圖。失敗時結束碼 1。 */
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] }); const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1400, height: 1000 } });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto((process.env.CINE_URL || 'http://127.0.0.1:8800') + '/cine/index.html'); await p.waitForFunction(() => window.__cineReady === true, null, { timeout: 60000 });
  const res = await p.evaluate(async () => {
    const T = await import('./vendor/three-cine.min.js'), { KIT } = await import('./cine-kit.js');
    const VAR = { gear: [{ teeth: 8 }, { teeth: 13 }, { teeth: 40, module: 0.002 }, { teeth: 36, internal: true }], planet: [{ tilt: 23.5 }, { kind: 'saturn' }], molecule: [{ formula: 'co2' }, { formula: 'nacl' }], resistor: [{ ohms: 4700 }], switch: [{ open: true }] };
    const mat = (n) => { const m = new T.MeshStandardMaterial(); m.userData.kind = n; return m; };
    const out = [];
    for (const [name, K] of Object.entries(KIT)) for (const opt of [{}].concat(VAR[name] || [])) {
      const errs = []; let g; try { g = K.b(T, mat, Object.assign({}, opt)); } catch (e) { out.push({ name, opt, errs: ['做不出來：' + e.message] }); continue; }
      g.updateMatrixWorld(true); const ms = []; g.traverse(x => { if (x.isMesh && x.geometry && x.visible !== false) ms.push(x); });
      const boxes = ms.map(m => new T.Box3().setFromObject(m)), all = new T.Box3(); boxes.forEach(x => all.union(x));
      /* 1 相連（容許 0.3 毫米） */
      const par = ms.map((_, i) => i), f = (i) => par[i] === i ? i : (par[i] = f(par[i]));
      for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) if (boxes[i].clone().expandByScalar(0.0003).intersectsBox(boxes[j])) par[f(i)] = f(j);
      const comp = new Set(ms.map((_, i) => f(i))); if (comp.size > 1 && !K.loose) errs.push('零件沒接在一起（分成 ' + comp.size + ' 塊）');
      /* 2 封閉表面：片狀的貼面（螢幕、錶面、土星環，最薄的一邊不到 0.6 毫米）不算；
         開口藏在別的零件裡（磁鐵弧頂接在腳裡）或只是很小的管口（導線、DNA 鏈的末端，小於 4 毫米）也不算 */
      const V = new T.Vector3();
      for (const m of ms) { const bb = new T.Box3().setFromObject(m), sz = bb.getSize(new T.Vector3()); if (Math.min(sz.x, sz.y, sz.z) < 0.0006) continue;
        const geo = m.geometry, pos = geo.attributes.position, idx = geo.index ? geo.index.array : null, n = idx ? idx.length : pos.count, key = (i) => { const v = idx ? idx[i] : i; return [pos.getX(v), pos.getY(v), pos.getZ(v)].map(x => Math.round(x * 1e5)).join(','); };
        const E = new Map(); for (let t = 0; t < n; t += 3) { const k = [key(t), key(t + 1), key(t + 2)]; if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue; for (const [a, c] of [[k[0], k[1]], [k[1], k[2]], [k[2], k[0]]]) { const e = a < c ? a + '|' + c : c + '|' + a; E.set(e, (E.get(e) || 0) + 1); } }
        /* 開口的邊依共用頂點分群（一個洞一群），每個洞看大小、是否藏在別的零件裡 */
        const par2 = new Map(), F = (x) => { while (par2.get(x) !== x) x = par2.get(x); return x; }; const open = [];
        for (const [e, v] of E) if (v === 1) { const [a, c] = e.split('|'); for (const x of [a, c]) if (!par2.has(x)) par2.set(x, x); par2.set(F(a), F(c)); open.push(a, c); }
        const holes = new Map(); for (const x of open) { const r = F(x); if (!holes.has(r)) holes.set(r, new T.Box3()); holes.get(r).expandByPoint(V.set(...x.split(',').map(v => +v / 1e5)).applyMatrix4(m.matrixWorld)); }
        let bad = 0; for (const hb of holes.values()) { if (hb.getSize(new T.Vector3()).length() < 0.004) continue; const c = hb.getCenter(new T.Vector3()); if (ms.some((o, k) => o !== m && boxes[k].clone().expandByScalar(0.0003).containsPoint(c))) continue; bad++; }
        if (bad) errs.push('網格「' + (m.name || geo.type) + '」有 ' + bad + ' 個看得到的破洞（表面不是封閉的）'); }
      /* 3 部位 */
      for (const [k, v] of Object.entries(K.a || {})) if (!all.clone().expandByScalar(0.002).containsPoint(new T.Vector3(...v))) errs.push('部位「' + k + '」不在物件上');
      out.push({ name, opt, errs });
    }
    return out; });
  let bad = 0; for (const r of res) if (r.errs.length) { bad++; console.log('✗', r.name, JSON.stringify(r.opt), r.errs.join('；')); }
  console.log(res.length + ' 組，' + bad + ' 組沒過');
  if (process.env.SHEET) { const imgs = await p.evaluate(async () => { const { KIT } = await import('./cine-kit.js'); const o = []; for (const n of Object.keys(KIT)) { try { const s = await cine.inspect('kt.' + n, {}); o.push([n, s.img]); } catch (e) { o.push([n, null]); } } return o; });
    await p.setContent('<body style="margin:0;background:#fff;display:flex;flex-wrap:wrap;font:12px sans-serif">' + imgs.map(([n, s]) => `<div style="width:175px;text-align:center"><img style="width:170px;height:130px;object-fit:contain;background:#eee" src="${s || ''}"><div>${n}</div></div>`).join('') + '</body>');
    await p.screenshot({ path: process.env.SHEET, fullPage: true }); }
  await b.close(); process.exit(bad ? 1 : 0); })();
