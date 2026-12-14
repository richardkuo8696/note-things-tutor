/* 學科元件包測試：node engine/test/packs.js [輸出資料夾] [只測某些 id，逗號分隔]
   每個範例 × 主題（deep、paper）× 畫面（平板橫、平板直、手機）：
   - 引擎 audit（出界、文字重疊）、警告、頁面錯誤
   - 精確重疊：每段文字的外框 vs 其他文字、vs 線條（沿線每 2px 取樣）
   - 不是空白
   另外存平板橫的截圖（deep、paper）給人看。 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || path.join(ROOT, 'test', 'packs-out'), ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const THEMES = {
  deep: { bg: '#05070b', vars: { ink: '#f3f5f9', blue: '#58C4DD', yellow: '#F7D96F', green: '#83C167', red: '#FC6255', teal: '#5CD0B3', gold: '#F0AC5F', purple: '#9A72AC', grey: '#8e96a6' } },
  paper: { bg: '#ffffff', vars: { ink: '#17181b', blue: '#1f6fb2', yellow: '#d9531c', green: '#2e8b3e', red: '#c8372d', teal: '#138a7a', gold: '#b86b12', purple: '#7a4fa0', grey: '#80838a' } }
};
const SIZES = [[1000, 620, 'tab'], [620, 860, 'port'], [380, 640, 'phone']];
const html = th => `<!doctype html><body data-theme="${th}" style="margin:0;background:${THEMES[th].bg};--bg:${THEMES[th].bg};${Object.entries(THEMES[th].vars).map(([k, v]) => `--c-${k}:${v}`).join(';')}"><div id="s"></div></body>`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(); let fail = 0, checks = 0; const lines = [];
  const log = s => { console.log(s); lines.push(s); };
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  page.on('pageerror', e => { fail++; log('  [頁面錯誤] ' + e.message); });
  for (const th of Object.keys(THEMES)) {
    await page.setContent(html(th)); await page.addScriptTag({ path: path.join(ROOT, 'dist', 'kinema.js') }); await page.addScriptTag({ path: path.join(ROOT, 'examples', 'packs-examples.js') });
    for (const [W, H, sz] of SIZES) {
      const res = await page.evaluate(([W, H, ONLY]) => {
        const host = document.getElementById('s'); host.style.cssText = `width:${W}px;height:${H}px`;
        return KinemaPackExamples.filter(ex => !ONLY || ONLY.includes(ex.id) || ONLY.includes(ex.pack)).map(ex => {
          host.innerHTML = ''; let p, err = null;
          try { p = Kinema.play(host, JSON.parse(JSON.stringify(ex.spec)), { autoplay: false, quality: 'high', pauseOffscreen: false }); for (let t = 0; t <= p.duration; t += 0.3) p.seek(t); p.seek(p.duration + 5); } catch (e) { return { id: ex.id, err: String(e && e.stack || e) }; }
          const c = p.canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) ink++;
          /* 精確重疊（示意圖內部座標） */
          const over = [];
          p.scene.nodes.forEach(n => { if (!n.D) return; const L = n.D.L, T = L.filter(q => q.kind === 'text' && !q.st.solo && q.tb.w > 0).map(q => ({ q, b: [q.box[0] + 1.5, q.box[1] + 2, q.box[2] - 1.5, q.box[3] - 2] }));
            const name = q => String(q.str || '?').slice(0, 12);
            for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i].b, b = T[j].b; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) over.push(n.id + ' 字疊字「' + name(T[i].q) + '」/「' + name(T[j].q) + '」'); }
            const inside = (x, y) => T.find(t => !t.q.st.bg && x > t.b[0] && x < t.b[2] && y > t.b[1] && y < t.b[3]);
            L.forEach((q, qi) => { if (q.kind === 'text' || q.st.under || (q.st.c === null && q.kind !== 'circle')) return; let pts = q.pts; if (q.circ) { pts = []; for (let k = 0; k <= 48; k++) pts.push([q.circ[0] + q.circ[2] * Math.cos(k / 48 * 6.283), q.circ[1] + q.circ[2] * Math.sin(k / 48 * 6.283)]); } if (!pts) return;
              for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L2 / 2)); for (let s = 0; s <= m; s++) { const x = a[0] + (b[0] - a[0]) * s / m, y = a[1] + (b[1] - a[1]) * s / m, t = inside(x, y); if (t) { over.push(n.id + ' ' + q.kind + '#' + qi + ' 壓到「' + name(t.q) + '」'); return; } } } });
          });
          const r = { id: ex.id, errors: p.report.errors, warnings: p.warnings, ink, over: Array.from(new Set(over)).slice(0, 6), dur: +p.duration.toFixed(1) };
          p.destroy(); return r;
        });
      }, [W, H, ONLY]);
      for (const r of res) {
        checks++; const bad = r.err || r.errors.length || r.warnings.length || r.ink < 200 || r.over.length;
        if (bad) { fail++; log(`  ✗ ${th} ${sz} ${r.id}: ${r.err || ''} ${r.errors.join('；')} ${r.warnings.join('；')} ${r.over.join('；')} ink=${r.ink}`); }
      }
    }
    const ids = await page.evaluate(ONLY => KinemaPackExamples.filter(ex => !ONLY || ONLY.includes(ex.id) || ONLY.includes(ex.pack)).map(e => e.id), ONLY);
    for (const [W, H, sz] of (th === 'paper' ? SIZES : SIZES.slice(0, 1))) for (const id of ids) {
      await page.evaluate(([id, W, H]) => { const host = document.getElementById('s'); host.style.cssText = `width:${W}px;height:${H}px`; host.innerHTML = ''; const ex = KinemaPackExamples.find(e => e.id === id); window.p = Kinema.play(host, JSON.parse(JSON.stringify(ex.spec)), { autoplay: false, quality: 'high', pauseOffscreen: false }); p.seek(p.duration + 5); }, [id, W, H]);
      await page.locator('#s').screenshot({ path: path.join(OUT, `${id}-${th}-${sz}.png`) });
    }
  }
  log(`共 ${checks} 組，${fail} 組有問題`);
  fs.writeFileSync(path.join(OUT, 'report.txt'), lines.join('\n'));
  await browser.close(); process.exit(fail ? 1 : 0);
})();
