/* 從樣式找「直接顯示、隱藏，沒有寫過渡」的地方（12/25 Richard：請用程式檢查哪些片段沒寫過渡、全部都是跳切）。
   node app/test/cuts-src.js：打開三頁，逐條看樣式；凡是某個狀態（class、屬性、hidden）會切 display 的，去看同一個元件有沒有寫進場動畫；
   切 opacity／visibility 的，看有沒有 transition。兩樣都沒有的列出來。跟 cuts.js 逐格量到的對照著看。 */
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs'), ROOT = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(b || ''); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const B = await chromium.launch(), all = [];
  for (const pg of ['app.html', 'app-learn.html', 'app-notes.html']) {
    const c = await B.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); await p.goto(`http://localhost:${srv.address().port}/${pg}`, { waitUntil: 'load' }).catch(() => {}); await p.waitForTimeout(6000);
    const L = await p.evaluate(() => {
      const STATE = /(:not\((?:\.[\w-]+|\[[^\]]+\])\)|\.(?:on|show|open|act|in|off|hide|hid|busy|done|ok|err|quiet|live|sel|bye|play|ready|has|new|mini|full|closed|collapsed)\b|\[(?:hidden|open|data-[\w-]+(?:=[^\]]*)?|aria-(?:hidden|expanded|pressed)(?:=[^\]]*)?)\])/;
      const R = [], walk = (rs, f) => { for (const r of rs) { if (r.type === 1) f(r); else if (r.cssRules && r.type !== 7 && !(r.media && /reduce/.test(r.conditionText)) && (!r.media || matchMedia(r.conditionText).matches)) walk(r.cssRules, f); } };
      for (const s of document.styleSheets) { try { walk(s.cssRules, r => R.push(r)); } catch (e) {} }
      const last = q => q.replace(/::?(before|after|hover|active|focus[\w-]*|first-child|last-child)/g, '').trim().split(/[\s>+~]+(?![^([]*[)\]])/).pop().replace(new RegExp(STATE.source, 'g'), '');
      const M = new Map(), split = t => { const o = []; let d = 0, b = ''; for (const c of t) { if ('(['.includes(c)) d++; if (')]'.includes(c)) d--; if (c === ',' && !d) { o.push(b); b = ''; } else b += c; } return o.concat(b); };
      for (const r of R) { const d = r.style.display, v = r.style.visibility, o = r.style.opacity; if (!d && !v && o === '') continue; if (r.style.transitionProperty || /::(before|after)|:hover|:active|:focus/.test(r.selectorText)) continue;
        for (const q of split(r.selectorText)) if (STATE.test(q) || /^(html|body)[.[:]/.test(q.trim())) { const k = last(q); if (!k || /^(html|body|\*)/.test(k)) continue; if (!M.has(k)) M.set(k, []); M.get(k).push({ q: q.trim().slice(0, 110), d, v, o }); } }
      const out = [];
      for (const [k, S] of M) {
        let E; try { E = [...document.querySelectorAll(k)]; } catch (e) { continue; } if (!E.length) continue; const e = E.sort((a, b) => b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight)[0], cs = getComputedStyle(e);
        const tr = cs.transitionProperty + ' ' + cs.transitionDuration, eased = /all|opacity|visibility/.test(cs.transitionProperty) && /[1-9]/.test(cs.transitionDuration), disp = S.some(s => s.d), fade = S.some(s => s.v || s.o !== '');
        let an = cs.animationName !== 'none'; for (const r of R) if (!an && /[a-z]/i.test(r.style.animationName || '') && r.style.animationName !== 'none') for (const q of split(r.selectorText)) if (last(q) === k) { an = true; break; }
        if ((disp && !an) || (fade && !eased && !an)) out.push({ k, n: E.length, w: e.offsetWidth, h: e.offsetHeight, pos: cs.position, kind: disp ? 'display' : '透明度', kids: e.childElementCount, tr, eg: S[0].q });
      }
      return out;
    });
    console.log(`\n== ${pg}：${L.length} 個`); L.forEach(x => console.log([x.kind, x.k, x.n + '個', x.w + 'x' + x.h, x.pos, '例 ' + x.eg].join(' | '))); all.push(...L.map(x => ({ pg, ...x }))); await c.close();
  }
  await B.close(); srv.close();
})();
