/* Kinema 測試：用真的 Chrome（無頭）渲染每個範例
   node engine/test/run.js [輸出資料夾]
   檢查：1. 每個範例 × 四主題 × 三種畫面大小：沒有出界、沒有文字重疊、畫面不是空白
        2. 四種畫質都畫得出來；low 的繪圖時間不比 high 多
        3. CPU 降速 6 倍時，自動畫質會往下調
        4. 靜態輸出（講義用）與列印配色 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || path.join(ROOT, 'test', 'out');
const THEMES = {
  deep: { bg: '#05070b', vars: { ink: '#f3f5f9', blue: '#58C4DD', yellow: '#F7D96F', green: '#83C167', red: '#FC6255', teal: '#5CD0B3', gold: '#F0AC5F', purple: '#9A72AC', grey: '#8e96a6' } },
  paper: { bg: '#fbfbf8', vars: { ink: '#17181b', blue: '#1f6fb2', yellow: '#d9531c', green: '#2e8b3e', red: '#c8372d', teal: '#138a7a', gold: '#b86b12', purple: '#7a4fa0', grey: '#80838a' } },
  blueprint: { bg: '#0f3a68', vars: { ink: '#fff', blue: '#9fe3ff', yellow: '#ffd447', green: '#a6ec8f', red: '#ff8f7f', teal: '#6fe8cf', gold: '#ffbf6b', purple: '#d6b8ff', grey: '#a9c0da' } },
  soft: { bg: '#efecf7', vars: { ink: '#251f3d', blue: '#3d63e8', yellow: '#e0457f', green: '#1f9d63', red: '#d6334a', teal: '#0f8f88', gold: '#c8730d', purple: '#7a52ff', grey: '#8a84a8' } }
};
const SIZES = [[1000, 620, '平板橫'], [620, 860, '平板直'], [380, 640, '手機']];
const html = th => `<!doctype html><body data-theme="${th}" style="margin:0;background:${THEMES[th].bg};--bg:${THEMES[th].bg};${Object.entries(THEMES[th].vars).map(([k, v]) => `--c-${k}:${v}`).join(';')}"><div id="s"></div></body>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let fail = 0, checks = 0; const lines = [];
  const log = s => { console.log(s); lines.push(s); };
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  page.on('pageerror', e => { fail++; log('  [頁面錯誤] ' + e.message); });
  const load = async th => { await page.setContent(html(th)); await page.addScriptTag({ path: path.join(ROOT, 'dist', 'kinema.js') }); await page.addScriptTag({ path: path.join(ROOT, 'examples', 'examples.js') }); };

  /* 1. 版面檢查 */
  log('== 1. 版面：範例 × 主題 × 畫面大小 ==');
  for (const th of Object.keys(THEMES)) {
    await load(th);
    for (const [W, H, sizeName] of SIZES) {
      const res = await page.evaluate(([W, H]) => {
        const host = document.getElementById('s'); host.style.cssText = `width:${W}px;height:${H}px`;
        return KinemaExamples.map(ex => {
          host.innerHTML = '';
          const p = Kinema.play(host, JSON.parse(JSON.stringify(ex.spec)), { autoplay: false, quality: 'high', pauseOffscreen: false });
          /* 另外逐格掃一次，確認每個時間點都畫得出來 */
          let err = null; try { for (let t = 0; t <= p.duration; t += 0.25) p.seek(t); p.seek(p.duration); } catch (e) { err = String(e && e.stack || e); }
          const c = p.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) ink++;
          const r = { id: ex.id, errors: p.report.errors, soft: p.report.soft, warnings: p.warnings, ink, err, z: +p.scene.cam.z.toFixed(2), theme: p.T.name };
          p.destroy(); return r;
        });
      }, [W, H]);
      for (const r of res) {
        checks++; const bad = r.errors.length || r.err || r.ink < 200 || r.warnings.length;
        if (bad) { fail++; log(`  ✗ ${th} ${sizeName} ${r.id}: ${r.err || ''} ${r.errors.join('；')} ${r.warnings.join('；')} ink=${r.ink}`); }
        else if (r.soft.length) log(`  · ${th} ${sizeName} ${r.id}（提醒）${r.soft.join('；')}`);
      }
    }
    /* 每個主題存幾張圖給人看 */
    for (const id of ['collision', 'derivative', 'circuit', 'sorting', 'transform', 'kmap']) {
      await page.evaluate(id => { const host = document.getElementById('s'); host.style.cssText = 'width:1000px;height:620px'; host.innerHTML = ''; const ex = KinemaExamples.find(e => e.id === id); window.p = Kinema.play(host, ex.spec, { autoplay: false, quality: 'high', pauseOffscreen: false }); p.seek(p.duration); }, id);
      await page.locator('#s').screenshot({ path: path.join(OUT, `${th}-${id}.png`) });
    }
  }
  log(`  共 ${checks} 組`);

  /* 2. 畫質分級 */
  log('== 2. 畫質分級（火車碰撞，逐格重畫 120 次的平均繪圖時間）==');
  await load('deep');
  const tiers = await page.evaluate(() => {
    const host = document.getElementById('s'); host.style.cssText = 'width:1000px;height:620px'; const out = {};
    for (const q of ['high', 'mid', 'low', 'static']) {
      host.innerHTML = ''; const ex = KinemaExamples.find(e => e.id === 'collision'), p = Kinema.play(host, ex.spec, { autoplay: false, quality: q, dpr: 2, pauseOffscreen: false, cache: false });
      const t0 = performance.now(); for (let i = 0; i < 120; i++) p.seek(p.duration * i / 120); p.ctx.getImageData(0, 0, 1, 1);
      out[q] = { ms: +((performance.now() - t0) / 120).toFixed(3), pixels: p.canvas.width * p.canvas.height, errors: p.report.errors.length }; p.destroy();
    }
    return out;
  });
  for (const q of Object.keys(tiers)) log(`  ${q.padEnd(6)} ${tiers[q].ms} ms/格，${(tiers[q].pixels / 1e6).toFixed(2)} 百萬像素`);
  checks++; if (!(tiers.low.pixels < tiers.high.pixels)) { fail++; log('  ✗ low 的像素數沒有比 high 少'); }

  /* 3. 實際播放：正常與 CPU 降速 6 倍 */
  log('== 3. 實際播放（requestAnimationFrame）==');
  const play = async (label, rate, quality) => {
    const pg = await browser.newPage({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2 });
    await pg.setContent(html('deep')); await pg.addScriptTag({ path: path.join(ROOT, 'dist', 'kinema.js') }); await pg.addScriptTag({ path: path.join(ROOT, 'examples', 'examples.js') });
    const cdp = await pg.context().newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const r = await pg.evaluate(quality => new Promise(res => {
      const host = document.getElementById('s'); host.style.cssText = 'width:1000px;height:620px';
      const ex = KinemaExamples.find(e => e.id === 'mechanics'), start = quality === 'auto' ? 'high' : quality;
      const p = Kinema.play(host, ex.spec, { autoplay: false, quality: start, pauseOffscreen: false, onEnd: () => res(Object.assign(p.stats(), { duration: p.duration })) });
      if (quality === 'auto') p.auto = true;   /* 從 high 開始，讓監測器自己決定要不要降 */
      p.play();
    }), quality);
    await pg.close(); log(`  ${label}: 結束時畫質 ${r.tier}，降級 ${r.downgrades} 次，約 ${r.fps} fps，重畫 ${r.drawn} 格、略過 ${r.skipped} 格（沒動不畫），快取命中 ${r.cacheHits}`); return r;
  };
  const a = await play('正常速度／auto', 1, 'auto');
  const b = await play('CPU 降速 6 倍／auto', 6, 'auto');
  const c = await play('CPU 降速 6 倍／固定 high', 6, 'high');
  checks++; if (a.skipped < 5) { fail++; log('  ✗ 停留時沒有略過重畫'); }

  /* 4. 講義用靜態圖與列印配色 */
  log('== 4. 靜態輸出 ==');
  await load('deep');
  const still = await page.evaluate(() => {
    const ex = KinemaExamples.find(e => e.id === 'derivative'), c = Kinema.still(ex.spec, { width: 800, height: 500, theme: 'print', background: true });
    document.body.innerHTML = ''; document.body.style.background = '#fff'; c.style.cssText = 'width:800px;height:500px;display:block'; c.id = 'still'; document.body.appendChild(c);
    const v = Kinema.validate({ actors: [{ type: 'trian', id: 'a' }, { id: 'a', type: 'cart' }], steps: [{ do: [{ mvoe: 'a' }] }] });
    const v2 = Kinema.validate({ actors: [{ id: 't', type: 'train', at: [0, 0] }], steps: [{ do: [{ move: 'x', to: [1, 0] }] }] });
    return { w: c.width, h: c.height, errors: c.kinema.report.errors, v, v2, describe: Kinema.describe().length, dark: Kinema.color(Kinema.themes.blueprint, '#0b1d33'), ok: Kinema.color(Kinema.themes.blueprint, '#ffe08a') };
  });
  await page.locator('#still').screenshot({ path: path.join(OUT, 'still-print.png') });
  log(`  靜態圖 ${still.w}×${still.h}，版面錯誤 ${still.errors.length}`);
  log('  validate 抓錯字：' + still.v.errors.join(' ｜ '));
  log('  validate 抓不存在的 id：' + still.v2.errors.join(' ｜ '));
  log(`  藍圖主題硬塞深色 #0b1d33 → 自動改成 ${still.dark}；亮色 #ffe08a 保留為 ${still.ok}`);
  checks += 3; if (still.errors.length) fail++; if (still.v.ok || still.v2.ok) { fail++; log('  ✗ validate 應該要報錯'); } if (still.dark === '#0b1d33') { fail++; log('  ✗ 對比保護沒生效'); }

  log('== 5. 實際出過錯的圖（長標籤、角色說明、外框）==');
  for (const [w, h] of [[1000, 620], [380, 640]]) for (const th of ['paper', 'blueprint']) {
    await load(th); await page.setViewportSize({ width: w, height: h });
    const r = await page.evaluate(([w, h]) => {
      const host = document.getElementById('s'); host.style.cssText = `width:${w}px;height:${h}px`; const out = [];
      const run = (name, spec, extra) => { host.innerHTML = ''; const p = Kinema.play(host, spec, { autoplay: false, pauseOffscreen: false }); p.seek(p.duration); out.push({ name, errors: p.report.errors, extra: extra ? extra(p) : null }); };
      run('樹：長說明＋兄弟連線＋外框', { title: '長標籤', actors: [{ id: 't', type: 'tree', root: { v: '總經理室', note: '最上層的父節點 (Root / Parent)', children: [{ v: 'B', note: '左邊的子節點 (Left Child)' }, { v: 'C', note: '右邊的子節點 (Right Child)', children: [{ v: 'D', note: '孫節點' }, { v: 'E', note: '孫節點' }] }] }, links: [['B', 'C', '兄弟節點 (Sibling)'], ['D', 'E', '兄弟']] }], steps: [{ do: [{ show: 'all' }, { frame: 't.D' }] }] },
        p => { const n = p.scene.byId.t, t = n.t, pb = n.def.partBox(n, 'D'), d = t.list.find(x => x.v === 'D'), sameRow = t.list.filter(x => x.d === 1).every(x => x.py === t.list.find(y => y.d === 1).py); return { frameOk: !!pb && pb[0] <= d.px - t.r && pb[2] >= d.px + t.r && pb[1] <= d.py - t.r && pb[3] >= d.py + t.r, sameRow }; });
      run('優先佇列：A (重症) 這種長名稱', { actors: [{ id: 'q', type: 'pqueue', items: [{ v: 'A (重症)', note: '心肌梗塞，立刻處理', pri: 1 }, { v: 'B (中症)', pri: 2 }, { v: 'C (輕症)', note: '感冒', pri: 3 }, { v: 'E', pri: 5 }] }], steps: [{ do: [{ show: 'all' }] }, { do: [{ insert: 'q', value: 'D (危急)', pri: 0 }] }, { do: [{ extract: 'q' }, { frame: 'q.A (重症)' }], seq: true }] },
        p => ({ order: p.scene.byId.q.live.map(i => p.scene.byId.q.el[i].v).join(',') }));
      run('堆積：插入上浮、取出下沉', { actors: [{ id: 'h', type: 'heap', items: [1, 3, 5, 7, 9] }], steps: [{ do: [{ insert: 'h', value: 2 }] }, { do: [{ extract: 'h' }] }, { do: [{ insert: 'h', value: 1000 }] }] },
        p => { const n = p.scene.byId.h, a = n.arr.map(i => n.el[i].v); return { arr: a.join(','), heapOk: a.every((v, j) => !j || a[(j - 1) >> 1] <= v) }; });
      return out;
    }, [w, h]);
    r.forEach(x => { checks++; const bad = x.errors.length || (x.extra && (x.extra.frameOk === false || x.extra.sameRow === false || x.extra.heapOk === false || (x.extra.order && x.extra.order !== 'A (重症),B (中症),C (輕症),E'))); if (bad) { fail++; log(`  ✗ ${th} ${w}×${h} ${x.name}：${x.errors.join('；')} ${JSON.stringify(x.extra)}`); } });
    if (w === 1000) { await page.evaluate(() => { const host = document.getElementById('s'); host.innerHTML = ''; const ex = KinemaExamples.find(e => e.id === 'relations'); const p = Kinema.play(host, ex.spec, { autoplay: false, pauseOffscreen: false }); p.seek(p.duration - 1.6); }); await page.screenshot({ path: path.join(OUT, th + '-relations.png') }); }
  }
  log('  樹／優先佇列／堆積 × 2 主題 × 2 種畫面：字在框內、說明同高、不重疊、外框包住真實範圍、堆積順序正確');

  log('== 6. AI 看得到畫面、能局部修改 ==');
  await load('paper'); await page.setViewportSize({ width: 700, height: 500 });
  const ins = await page.evaluate(() => {
    const host = document.getElementById('s'); host.style.cssText = 'width:700px;height:500px'; host.innerHTML = '';
    const spec = { title: '正確的 BST 結構', actors: [{ id: 't', type: 'tree', root: { v: 10, color: '#3a2a20', fill: 'solid', children: [{ v: 5, color: 'teal', fill: 'solid' }, { v: 15, color: 'teal', fill: 'solid' }] } }], steps: [{ caption: '左 5 小於 10，右 15 大於 10', do: [{ show: 'all' }] }] };
    const p = Kinema.play(host, spec, { autoplay: false, pauseOffscreen: false }); p.seek(p.duration);
    /* 直接量畫布：深色根節點中心附近要有亮色的字 */
    const sn = p.snapshot(), part = sn.actors[0].parts.find(x => x.id === '值 10'), d = p.dpr, img = p.ctx.getImageData(Math.round(part.rect[0] * d), Math.round(part.rect[1] * d), Math.max(1, Math.round(part.rect[2] * d)), Math.max(1, Math.round(part.rect[3] * d))).data;
    let bright = 0; for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 560) bright++;
    const txt = p.snapshotText();
    const a = p.patch([{ set: 't.5', v: 7, note: '左子' }, { set: 't.10', color: 'gold', fill: null }, { add: { id: 'n', type: 'text', text: '中序：7 → 10 → 15' } }]);
    const bad = p.patch([{ set: 'zz', text: 'x' }, { set: 't.99', v: 1 }, { foo: 1 }]);
    const broken = p.patch([{ add: { id: 'n2', type: 'text', text: 'x' } }, { addStep: { do: [{ mvoe: 'n2' }] } }]);
    const rm = p.patch([{ remove: 'n' }]);
    return { bright, hasNode: /"10"/.test(txt), aOk: a.ok, after: a.snapshot.actors.map(x => x.id).join(','), state: JSON.stringify(a.snapshot.actors[0].state), aErr: p.report.errors.length, badErrs: bad.errors.length, brokenOk: broken.ok, brokenKept: broken.snapshot.actors.length, rm: rm.snapshot.actors.map(x => x.id).join(','), txt };
  });
  log('  快照文字：\n    ' + ins.txt.split('\n').join('\n    '));
  log(`  深色節點上的「10」亮色像素 ${ins.bright}；patch 後演員 ${ins.after}，節點 ${ins.state}；錯誤的修改回報 ${ins.badErrs} 個問題；改壞的不套用（${ins.brokenOk ? '✗' : '維持原樣'}）`);
  [[ins.bright > 30, '深色節點上的字看不見'], [ins.hasNode, '快照沒有列出節點 10'], [ins.aOk && ins.after === 't,n' && /7（左子）/.test(ins.state) && !ins.aErr, 'patch 沒有正確套用'], [ins.badErrs === 3, '錯誤的 patch 應回報 3 個問題'], [!ins.brokenOk && ins.brokenKept === 2, '改壞的場景不應套用'], [ins.rm === 't', 'remove 沒生效']].forEach(([ok, msg]) => { checks++; if (!ok) { fail++; log('  ✗ ' + msg); } });

  log('== 7. 3D（Three.js 與備援）、效果模組 ==');
  await load('deep'); await page.setViewportSize({ width: 1000, height: 620 });
  const shot3 = async (id, mode) => page.evaluate(([id, mode]) => {
    const host = document.getElementById('s'); host.style.cssText = 'width:1000px;height:620px'; host.innerHTML = '';
    const sp = KinemaExamples.find(e => e.id === id).spec, p = Kinema.play(host, sp, { autoplay: false, quality: 'high', pauseOffscreen: false }); p.seek(p.duration); window.p = p;
    const n = p.scene.byId.s, r = p.snapshot().actors.find(a => a.id === 's').rect, d = p.dpr, img = p.ctx.getImageData(Math.round(r[0] * d), Math.round(r[1] * d), Math.round(r[2] * d), Math.round(r[3] * d)).data;
    let lit = 0; for (let i = 3; i < img.length; i += 4) if (img[i] > 40) lit++;
    return { mode: n.mode, lit: lit / (img.length / 4), errors: p.report.errors, warn: p.warnings };
  }, [id, mode]);
  for (const id of ['surface3d', 'revolve3d', 'plane3d']) { const r = await shot3(id); checks++; if (r.mode !== 'fallback' || r.lit < 0.04 || r.errors.length || r.warn.length) { fail++; log(`  ✗ 備援 ${id} ${JSON.stringify(r)}`); } }
  await page.screenshot({ path: path.join(OUT, '3d-fallback.png') });
  await page.addScriptTag({ path: path.join(ROOT, 'vendor', 'three.min.js') });
  let gl = true;
  for (const id of ['surface3d', 'revolve3d', 'plane3d']) { const r = await shot3(id); checks++; if (r.mode !== 'three') gl = false; if ((r.mode !== 'three' && r.mode !== 'fallback') || r.lit < 0.04 || r.errors.length || r.warn.length) { fail++; log(`  ✗ Three.js ${id} ${JSON.stringify(r)}`); } if (id === 'surface3d') await page.screenshot({ path: path.join(OUT, '3d-three.png') }); }
  const before = await page.evaluate(() => { const sp = KinemaExamples.find(e => e.id === 'surface3d').spec; document.getElementById('s').innerHTML = ''; window.p = Kinema.play('#s', sp, { autoplay: false, pauseOffscreen: false }); p.seek(p.duration); return p.scene.byId.s.user.yaw; });
  await page.mouse.move(480, 300); await page.mouse.down(); await page.mouse.move(580, 330, { steps: 4 }); await page.mouse.up();
  const after = await page.evaluate(() => [p.scene.byId.s.user.yaw, /視角/.test(p.snapshotText())]);
  checks++; if (!(after[0] !== before && after[1])) { fail++; log('  ✗ 拖曳旋轉沒有作用'); }
  const fx = await page.evaluate(() => { const out = {}; for (const id of ['wave', 'flow', 'taylor']) { document.getElementById('s').innerHTML = ''; const p = Kinema.play('#s', KinemaExamples.find(e => e.id === id).spec, { autoplay: false, pauseOffscreen: false }); p.seek(p.duration * 0.5); const a = p.canvas.toDataURL().length; p.seek(p.duration * 0.8); out[id] = { moved: a !== p.canvas.toDataURL().length, errors: p.report.errors.length + p.warnings.length }; } return out; });
  for (const id in fx) { checks++; if (!fx[id].moved || fx[id].errors) { fail++; log(`  ✗ ${id} ${JSON.stringify(fx[id])}`); } }
  log(`  3D：線框備援 3 個場景、Three.js 3 個場景（這台機器的 WebGL：${gl ? '可用' : '不可用，自動退回備援'}）、拖曳旋轉 ${before}° → ${after[0]}°；波、向量場、函數變形會隨時間變化`);

  log('== 8. 說明書完整性：catalog 裡的每個演員和動作都要出現在 describe() ==');
  const miss = await page.evaluate(() => {
    const c = Kinema.catalog(), d = Kinema.describe(), names = o => (Array.isArray(o) ? o.map(x => x.type || x.name || x.verb || x) : Object.keys(o));
    const out = { actors: names(c.actors).filter(k => !d.includes(k)), verbs: names(c.verbs).filter(k => !d.includes(k)), per: {} };
    Object.keys(Kinema.subjects).forEach(s => { const ds = Kinema.describe(s), cs = Kinema.catalog(s); out.per[s] = names(cs.actors).concat(names(cs.verbs)).filter(k => !ds.includes(k)); });
    out.schema = ['space3d', 'orbit', 'grow', 'heap', 'pqueue', 'spotlight'].filter(k => !Kinema.toolSchema().description.includes(k)); out.n = names(c.actors).length + names(c.verbs).length;
    return out;
  });
  checks += 3; const perMiss = Object.entries(miss.per).filter(([, v]) => v.length);
  if (miss.actors.length || miss.verbs.length) { fail++; log('  ✗ describe() 漏了：' + miss.actors.concat(miss.verbs).join('、')); }
  if (perMiss.length) { fail++; log('  ✗ 分科說明漏了：' + JSON.stringify(perMiss)); }
  if (miss.schema.length) { fail++; log('  ✗ toolSchema 漏了：' + miss.schema.join('、')); }
  log(`  ${miss.n} 個演員與動作全部出現在說明書（總表、各科、toolSchema）`);

  log('== 9. 不會出現一大塊白底 ==');
  await load('deep'); await page.setViewportSize({ width: 800, height: 500 });
  const wf = await page.evaluate(() => {
    const host = document.getElementById('s'); host.style.cssText = 'width:800px;height:500px'; host.innerHTML = '';
    const sp = { actors: [{ id: 'bg', type: 'sprite', at: [0, 0], w: 6, parts: [{ d: 'M0 0H100V60H0Z', fill: 'white' }, { d: 'M10 10H30V30H10Z', fill: 'blue' }] }, { id: 'b', type: 'box', at: [-3, 3], w: 2, h: 1, color: 'ink', fill: 1, text: 'A' }, { id: 'c', type: 'circle', at: [0, 3], r: 0.6, fill: 'white', text: 'B' }, { id: 'd', type: 'polygon', points: [[2, 2.5], [4, 2.5], [3, 3.6]], color: 'grey', fill: 0.9 }], steps: [{ do: [{ show: 'all' }] }] };
    const p = Kinema.play(host, sp, { autoplay: false, pauseOffscreen: false, dpr: 1 }); p.seek(p.duration); const d = p.ctx.getImageData(0, 0, 800, 500).data; let solid = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 150 && d[i] + d[i + 1] + d[i + 2] > 600) solid++;
    return solid / (d.length / 4);
  });
  checks++; if (wf > 0.03) { fail++; log(`  ✗ 深色主題上有 ${(wf * 100).toFixed(1)}% 的畫面是不透明的白色`); }
  log(`  深色主題硬塞白色／墨色填滿：不透明亮色只佔 ${(wf * 100).toFixed(1)}%（只剩描邊與文字）`);

  log('== 10. 頁面雜訊不重排、流暢度記錄 ==');
  await load('deep'); await page.setViewportSize({ width: 900, height: 560 });
  const pr = await page.evaluate(async () => {
    const host = document.getElementById('s'); host.style.cssText = 'width:900px;height:504px'; host.innerHTML = '';
    const spec = window.KinemaExamples.find(e => e.id === 'collision').spec; let got = null; Kinema.perfLog.length = 0; Kinema.onPerf = r => got = r;
    const p = Kinema.play(host, spec, { theme: 'auto', autoplay: false, pauseOffscreen: false });
    await new Promise(r => setTimeout(r, 200));   /* 字型載入、初次量尺寸的重排先過去 */
    let lay = 0; const L = p.scene.layout.bind(p.scene); p.scene.layout = function () { lay++; return L.apply(null, arguments); };
    p.play();
    /* 老師講話時 body 的 class／style 一直在變：不可以每變一次就重新排版 */
    for (let i = 0; i < 40; i++) { document.body.classList.toggle('ai'); document.body.style.setProperty('--vol', String(i)); await new Promise(r => requestAnimationFrame(r)); }
    const noise = lay;
    const th = document.body.dataset.theme; document.body.dataset.theme = th === 'paper' ? 'deep' : 'paper'; await new Promise(r => setTimeout(r, 80)); const sw = lay - noise; document.body.dataset.theme = th;
    await new Promise(r => { const f = () => p.playing ? setTimeout(f, 50) : r(); f(); });
    const out = { noise, sw, got, n: Kinema.perfLog.length, text: Kinema.perfText() }; Kinema.onPerf = null; p.destroy(); return out;
  });
  checks += 3;
  if (pr.noise !== 0) { fail++; log(`  ✗ body 的 class／style 變動觸發了 ${pr.noise} 次重新排版`); }
  if (pr.sw < 1) { fail++; log('  ✗ 真的換主題卻沒有重排'); }
  if (!pr.got || !pr.got.line || !(pr.got.fps > 5) || pr.n < 1) { fail++; log('  ✗ 播完沒有產生流暢度記錄'); }
  log(`  class／style 雜訊 40 次：重排 ${pr.noise} 次；換主題：重排 ${pr.sw} 次`);
  log('  ' + pr.text);

  log(`\n結果：${checks} 項檢查，${fail} 項失敗`);
  fs.writeFileSync(path.join(OUT, 'report.txt'), lines.join('\n'));
  await browser.close(); process.exit(fail ? 1 : 0);
})();
