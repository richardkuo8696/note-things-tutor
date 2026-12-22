/* MIX A 元件整批渲染檢查（12/20：PR 352 讓所有式子元件只顯示錯誤，一個下午沒人發現 → 合併前跑這支）
   node mixa/test/sweep.js 輸出資料夾 tl,td,pl,pd [spec.json ...]
   沒給 spec 就跑 mixa/test/specs/ 與 /mnt/project-files/mixa-loop/spec*.json（有的話）。
   tl/td＝平板淺／深色 1280×800，pl/pd＝手機淺／深色 645×1000。每格播到結尾檢查：頁面錯誤、render 失敗、
   畫面上出現「看不懂／畫不出來／undefined／NaN」等字、空白面板、出界、KaTeX 錯誤。有問題的格存截圖，結果寫 res.json，有問題結束碼 1。 */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const C = { tl: [1280, 800, 0], td: [1280, 800, 1], pl: [645, 1000, 0], pd: [645, 1000, 1] };
const ERR_RE = /看不懂|畫不出|畫太久|Error|undefined|NaN(?!a)|算式錯|is not defined|Infinity|\[object/;
(async () => { const [,, out, combos, ...sp] = process.argv; fs.mkdirSync(out, { recursive: true });
  const SD = path.join(__dirname, 'specs'), LOOP = '/mnt/project-files/mixa-loop';
  const specs = sp.length ? sp : fs.readdirSync(SD).map(f => path.join(SD, f)).concat(fs.existsSync(LOOP) ? fs.readdirSync(LOOP).filter(f => /^spec\d*\.json$/.test(f)).map(f => path.join(LOOP, f)) : []);
  const ENG = 'file://' + path.resolve(__dirname, '..', 'engine.html');
  const b = await chromium.launch(); const res = [];
  for (const cb of combos.split(',')) { const [w, h, dk] = C[cb];
    for (const s of specs) { const name = path.basename(s, '.json'); const p = await b.newPage({ viewport: { width: w, height: h } }); const errs = [];
      p.on('pageerror', e => errs.push('PE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 200)); });
      const q = `nosub=1&w=${w}&h=${h}` + (dk ? '&dk=1&lum=0.11&bg=rgb(28,28,31)' : '');
      let r = { s: name, cb };
      try {
        await p.goto(ENG + '?' + q); await p.waitForTimeout(700);
        const spec = JSON.parse(fs.readFileSync(s, 'utf8'));
        await p.evaluate(async s => { await SB.load(s); }, spec);
        const nf = await p.evaluate(() => SB.frames.length); const bad = [];
        for (let i = 0; i < nf; i++) {
          const t = await p.evaluate(i => SB.frames[i]._end - 0.05, i);
          await p.evaluate(t => { while (SB.time < t - 1e-6) SB.advance(Math.min(1 / 30, t - SB.time)); }, t); await p.waitForTimeout(80);
          const info = await p.evaluate(re => { const RE = new RegExp(re); const o = { txt: [], empty: [], off: [] };
            const st = document.querySelector('#stage') || document.body; const sr = st.getBoundingClientRect();
            document.querySelectorAll('.panel').forEach(pn => { const cs = getComputedStyle(pn); if (cs.display === 'none' || +cs.opacity < 0.05) return;
              const r = pn.getBoundingClientRect(); if (r.width < 2) return;
              const tx = pn.textContent; const m = tx.match(RE); if (m) o.txt.push(m[0] + '…' + tx.slice(Math.max(0, m.index - 30), m.index + 40));
              { const c = pn.cloneNode(true); c.querySelectorAll('.katex,.cdx,style,title,desc').forEach(e => e.remove()); const m2 = c.textContent.match(/\\(?:frac|infty|sqrt|text|cos|sin|lim|to|ln)\b|\$[^$\s][^$]*[\\^_][^$]*\$|[\^_]\{|[\x91-\x97]/); if (m2) o.txt.push('LaTeX原始碼 ' + c.textContent.slice(Math.max(0, m2.index - 20), m2.index + 40)); }   /* 12/22：格子、標籤露出 $1^\infty$ */
              const vis = [...pn.querySelectorAll('path,rect,circle,line,polyline,polygon,text,ellipse,img,canvas,span,div')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 || b.height > 0; }).length;
              if (vis < 2) o.empty.push(pn.dataset.id || pn.id || '?');
              if (r.right > innerWidth + 4 || r.bottom > innerHeight + 4 || r.left < -4 || r.top < -4) o.off.push([pn.dataset.id||'?', Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)].join(','));
            });
            o.kerr = document.querySelectorAll('.katex-error').length; return o; }, ERR_RE.source);
          if (info.txt.length || info.empty.length || info.off.length || info.kerr) bad.push({ f: i, ...info });
          if (process.env.ALL || i === nf - 1 || bad.length && bad[bad.length - 1].f === i) await p.screenshot({ path: `${out}/${name}-${cb}-${i}.png` });
        }
        r.bad = bad; r.iss = await p.evaluate(() => SB.issues.filter(x => !/label-ink|ov-fix|label-raster|auto-hide|alias|unused/.test(x.kind)).map(x => x.kind + ':' + String(x.msg || x.panel || '').slice(0, 120)));
      } catch (e) { r.fatal = String(e.message || e).slice(0, 300); }
      r.errs = errs.slice(0, 6); await p.close();
      if (r.fatal || r.errs.length || (r.bad && r.bad.length) || (r.iss && r.iss.length)) { res.push(r); }
      process.stdout.write('.');
    } }
  fs.writeFileSync(out + '/res.json', JSON.stringify(res, null, 1)); console.log('\nproblems', res.length); await b.close(); process.exit(res.length ? 1 : 0); })();
