
/* 高畫質匯出 PDF（12/29 Richard：匯出的 PDF 畫質不好）。說明在 app/pdf-out.md。
   根因：以前整頁拍成一張 JPEG（長邊 1600 或 2246 點）塞進 PDF，連原本清楚的講義也變成照片。
   現在：講義直接放回原本那一頁 PDF（字和線是向量，字可以選取），筆跡、紙張底紋也是向量，放多大都清楚；
        文字框、數學式、膠帶、便利貼用 384 dpi，貼上的圖片用原圖的解析度。
   引擎的接點在 app/build.py「app 高畫質 PDF」。用到才載 pdf-lib。 */
(function () {
  'use strict';
  const SRC = 'mixa/v/pdflib.185e244f99.js', U = .75, Z = 4;                                  // 1 單位＝.75 pt；點陣部分 96×4＝384 dpi
  let lib = null;
  const load = () => lib || (lib = new Promise((ok, no) => { if (window.PDFLib) return ok(window.PDFLib); const s = document.createElement('script'); s.src = SRC; s.onload = () => window.PDFLib ? ok(window.PDFLib) : no(new Error('PDF 程式載入失敗，請再試一次')); s.onerror = () => { s.remove(); no(new Error('匯出 PDF 的程式還沒下載，請先連上網路再試一次')); }; document.head.append(s); }).catch(e => { lib = null; throw e; }));
  const f = v => { const s = (Math.round(v * 100) / 100).toString(); return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.'); };
  const col = c => { const m = /^rgba?\(([^)]+)\)/.exec(c || ''); if (m) { const v = m[1].split(/[\s,/]+/).map(Number); return [v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]]; }
    let h = String(c || '#000').replace('#', ''); if (h.length < 5) h = h.replace(/./g, '$&$&'); const n = parseInt(h.slice(0, 6), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255, h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1]; };
  const rgb = c => c.slice(0, 3).map(v => (Math.round(v / 255 * 1000) / 1000).toString().replace(/^0\./, '.')).join(' ');
  const deflate = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const blob2 = (cv, q) => new Promise((ok, no) => cv.toBlob(async b => b ? ok(new Uint8Array(await b.arrayBuffer())) : no(new Error('圖片無法轉換')), 'image/jpeg', q));

  /* ── 筆跡外框 → 貝茲曲線。引擎的外框是「點的中點相連的二次曲線」，點很密；照誤差 .08 單位（約 0.02 公釐，1200 dpi 的印表機也看不出來）重新擬合成三次曲線，檔案小很多 ── */
  const TOL = .08 * .08;
  function fit(P, out) {                                                       // Schneider 曲線擬合；P 是折線
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1], nrm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
    const tan = (i, j, s) => { let v = [0, 0]; for (let k = 1; k <= 2 && i + s * k >= 0 && i + s * k < P.length && (s > 0 ? i + k <= j : i - k >= j); k++) { const d = sub(P[i + s * k], P[i]); v = [v[0] + d[0], v[1] + d[1]]; } return nrm(v); };
    const st = [[0, P.length - 1, tan(0, P.length - 1, 1), tan(P.length - 1, 0, -1)]];
    while (st.length) { const [a, b, t1, t2] = st.pop(), A = P[a], B = P[b];
      if (b - a < 2) { const d = Math.hypot(B[0] - A[0], B[1] - A[1]) / 3; out.push([A[0] + t1[0] * d, A[1] + t1[1] * d, B[0] + t2[0] * d, B[1] + t2[1] * d, B[0], B[1]]); continue; }
      const u = [0]; for (let i = a + 1; i <= b; i++) u.push(u[u.length - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = u[u.length - 1] || 1; for (let i = 0; i < u.length; i++) u[i] /= L;
      let c = null, bad = 0, at = a + b >> 1;
      for (let it = 0; it < 3; it++) { let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
        for (let i = 0; i < u.length; i++) { const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * t * s * s, b2 = 3 * t * t * s, b3 = t * t * t, p = P[a + i], r = [p[0] - A[0] * (b0 + b1) - B[0] * (b2 + b3), p[1] - A[1] * (b0 + b1) - B[1] * (b2 + b3)], a1 = [t1[0] * b1, t1[1] * b1], a2 = [t2[0] * b2, t2[1] * b2]; c00 += dot(a1, a1); c01 += dot(a1, a2); c11 += dot(a2, a2); x0 += dot(a1, r); x1 += dot(a2, r); }
        const dt = c00 * c11 - c01 * c01, ch = Math.hypot(B[0] - A[0], B[1] - A[1]); let l1 = dt > 1e-12 ? (x0 * c11 - x1 * c01) / dt : 0, l2 = dt > 1e-12 ? (c00 * x1 - c01 * x0) / dt : 0; if (!(l1 > 1e-4 * ch && l2 > 1e-4 * ch && l1 < L * 2 && l2 < L * 2)) l1 = l2 = ch / 3;
        c = [A, [A[0] + t1[0] * l1, A[1] + t1[1] * l1], [B[0] + t2[0] * l2, B[1] + t2[1] * l2], B]; bad = 0;
        for (let i = 1; i < u.length - 1; i++) { const t = u[i], s = 1 - t, p = P[a + i], x = s * s * s * c[0][0] + 3 * t * s * s * c[1][0] + 3 * t * t * s * c[2][0] + t * t * t * c[3][0], y = s * s * s * c[0][1] + 3 * t * s * s * c[1][1] + 3 * t * t * s * c[2][1] + t * t * t * c[3][1], e = (x - p[0]) ** 2 + (y - p[1]) ** 2; if (e > bad) { bad = e; at = a + i; }
          const d1 = [0, 1].map(k => 3 * (s * s * (c[1][k] - c[0][k]) + 2 * s * t * (c[2][k] - c[1][k]) + t * t * (c[3][k] - c[2][k]))), d2 = [0, 1].map(k => 6 * (s * (c[2][k] - 2 * c[1][k] + c[0][k]) + t * (c[3][k] - 2 * c[2][k] + c[1][k]))), q = [x - p[0], y - p[1]], den = dot(d1, d1) + dot(q, d2); if (Math.abs(den) > 1e-9) u[i] = Math.min(1, Math.max(0, t - dot(q, d1) / den)); }
        if (bad <= TOL || bad > TOL * 40) break; }
      if (bad <= TOL) { out.push([c[1][0], c[1][1], c[2][0], c[2][1], B[0], B[1]]); continue; }
      const m = nrm(sub(P[at - 1], P[at + 1])); st.push([at, b, [-m[0], -m[1]], t2], [a, at, t1, m]); }
  }
  const I = v => Math.round(v * 20);                                          // 筆跡座標以 .05 單位的整數存（外面乘 .05），檔案再小四分之一
  function outline(E) {                                                        // 跟引擎 Zt() 同一條線：中點起、控制點是外框點
    const n = E.length; if (n < 2) return ''; const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], P = [m(E[0], E[1])];
    for (let i = 1; i <= n; i++) { const a = P[P.length - 1], c = E[i % n], b = i === n ? P[0] : m(c, E[(i + 1) % n]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / (l || 1), k = Math.min(6, 1 + Math.ceil(Math.sqrt((h || Math.hypot(c[0] - a[0], c[1] - a[1])) / .06)));
      for (let j = 1; j <= k; j++) { const t = j / k, s = 1 - t, q = [s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]], z = P[P.length - 1]; if (Math.hypot(q[0] - z[0], q[1] - z[1]) > .004) P.push(q); } }
    if (P.length < 3) return ''; const seg = []; let a = 0;                    // 尖角先切開，曲線不會把角磨圓
    for (let i = 1; i < P.length - 1; i++) { const x = P[i][0] - P[i - 1][0], y = P[i][1] - P[i - 1][1], X = P[i + 1][0] - P[i][0], Y = P[i + 1][1] - P[i][1]; if (x * X + y * Y < .55 * Math.hypot(x, y) * Math.hypot(X, Y)) { seg.push([a, i]); a = i; } } seg.push([a, P.length - 1]);
    let s = I(P[0][0]) + ' ' + I(P[0][1]) + ' m\n'; const all = P;
    for (const [i, j] of seg) { const o = []; fit(all.slice(i, j + 1), o); for (const c of o) s += c.map(I).join(' ') + ' c\n'; } return s + 'h\n';
  }
  const K = .5522847;
  const circle = (x, y, r) => { const k = r * K; return `${f(x + r)} ${f(y)} m\n` + [[x + r, y + k, x + k, y + r, x, y + r], [x - k, y + r, x - r, y + k, x - r, y], [x - r, y - k, x - k, y - r, x, y - r], [x + k, y - r, x + r, y - k, x + r, y]].map(c => c.map(f).join(' ') + ' c\n').join('') + 'h\n'; };
  /* 轉得急的地方補的筆身。不透明的筆：圓用「長度是零的圓頭線」，一個圓一行；半透明的筆疊兩次會變深，要和外框合成同一塊來填 */
  const quad = t => t.map((p, i) => I(p[0]) + ' ' + I(p[1]) + (i ? ' l\n' : ' m\n')).join('') + 'h\n';
  const extra = (X, solid) => { if (!X || !X.length) return ''; if (!solid) return X.map(t => t.length === 3 ? circle(t[0] * 20, t[1] * 20, t[2] * 20) : quad(t)).join('').repeat(3) + 'f'; let q = '', c = '', w = -1; for (const t of X) if (t.length === 3) { const k = I(t[2] * 2); if (k !== w) c += (w = k) + ' w '; const a = I(t[0]) + ' ' + I(t[1]); c += a + ' m ' + a + ' l S\n'; } else q += quad(t); return (q ? q + 'f\n' : '') + (c ? '1 J\n' + c : ''); };

  /* ── 紙張底紋：引擎照舊畫，這個假的畫布把它記成 PDF 指令 ── */
  function recorder(gs) {
    let out = '', path = '', dots = '', cur = null, pend = '', S = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1 }; const st = [];
    const al = c => { const a = c[3] * S.globalAlpha; return a < .999 ? gs(a) : ''; }, mv = () => { path += pend; pend = ''; };
    return { get out() { return out; }, save() { st.push({ ...S }); out += 'q\n'; }, restore() { S = st.pop() || S; out += 'Q\n'; },
      set fillStyle(v) { S.fillStyle = v; }, set strokeStyle(v) { S.strokeStyle = v; }, set lineWidth(v) { S.lineWidth = v; }, set globalAlpha(v) { S.globalAlpha = v; }, get globalAlpha() { return S.globalAlpha; },
      beginPath() { path = pend = ''; dots = ''; cur = null; }, moveTo(x, y) { pend = f(x) + ' ' + f(y) + ' m\n'; }, lineTo(x, y) { mv(); path += f(x) + ' ' + f(y) + ' l\n'; }, closePath() { if (path) path += 'h\n'; }, rect(x, y, w, h) { path += [x, y, w, h].map(f).join(' ') + ' re\n'; },
      arc(x, y, r) { pend = ''; cur = r; dots += f(x) + ' ' + f(y) + ' m ' + f(x) + ' ' + f(y) + ' l\n'; }, clip() { out += path + 'W n\n'; path = ''; },
      fillRect(x, y, w, h) { const c = col(S.fillStyle); out += 'q ' + al(c) + rgb(c) + ' rg ' + [x, y, w, h].map(f).join(' ') + ' re f Q\n'; },
      stroke() { if (!path) return; const c = col(S.strokeStyle); out += 'q ' + al(c) + rgb(c) + ' RG ' + f(S.lineWidth) + ' w\n' + path + 'S Q\n'; },
      fill() { const c = col(S.fillStyle); if (dots) out += 'q ' + al(c) + rgb(c) + ' RG 1 J ' + f(cur * 2) + ' w\n' + dots + 'S Q\n'; if (path) out += 'q ' + al(c) + rgb(c) + ' rg\n' + path + 'f Q\n'; } };
  }

  /* 把 pages 做成一個 PDF。pages 的長相跟引擎的一樣；outline：[{title, page}]；on(done)；stop() 回 true 就停（回 null） */
  async function build(pages, { title = '手寫筆記', outline: marks = [], on, stop, white } = {}) {
    const E = window.__ntPdfK, L = await load(), { PDFDocument, PDFName: N, PDFHexString, PDFRef, PDFDict, PDFArray, PDFRawStream } = L, doc = await PDFDocument.create({ updateMetadata: false }), cx = doc.context;
    doc.setTitle(title); doc.setProducer('Note Things'); doc.setCreator('Note Things'); doc.setCreationDate(new Date()); doc.setModificationDate(new Date());
    const raw = (d, b) => cx.register(PDFRawStream.of(cx.obj(d), b));
    const imgs = new Map(), papers = new Map(), pats = new Map(), files = new Map(), stat = { vector: 0, raster: 0 };

    /* 點陣小塊：裁掉透明的邊；只有一種顏色的字只存深淺 */
    async function patch(cv, x0, y0, W, H) {
      const g = cv.getContext('2d', { willReadFrequently: true }), D = g.getImageData(0, 0, W, H).data, u32 = new Uint32Array(D.buffer); let a = W, b = H, c = -1, d = -1;
      for (let y = 0; y < H; y++) for (let x = 0, o = y * W; x < W; x++) if (u32[o + x] >>> 24) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; d = y; }
      if (c < 0) return null; const w = c - a + 1, h = d - b + 1, al = new Uint8Array(w * h), rg = new Uint8Array(w * h * 3); let one = true, solid = true, k0 = null;
      for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) { const i = ((y + b) * W + x + a) * 4, A = al[o] = D[i + 3]; if (A < 255) solid = false; if (A) { rg[o * 3] = D[i]; rg[o * 3 + 1] = D[i + 1]; rg[o * 3 + 2] = D[i + 2]; if (A > 200) { if (!k0) k0 = [D[i], D[i + 1], D[i + 2]]; else if (one && Math.abs(D[i] - k0[0]) + Math.abs(D[i + 1] - k0[1]) + Math.abs(D[i + 2] - k0[2]) > 9) one = false; } } }
      if (!k0) one = false;
      const mask = solid ? null : raw({ Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: 'DeviceGray', BitsPerComponent: 8, Filter: 'FlateDecode' }, await deflate(al));
      const im = { Type: 'XObject', Subtype: 'Image', Width: one ? 1 : w, Height: one ? 1 : h, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'FlateDecode', ...mask ? { SMask: mask } : {} };
      return { ref: raw(im, await deflate(one ? new Uint8Array(k0) : rg)), x: x0 + a / Z, y: y0 + b / Z, w: w / Z, h: h / Z };
    }
    const cv = document.createElement('canvas');
    async function draw(x, y, w, h, fn) {                                      // 一塊最多約 90 萬單位²，太大就切成幾條，記憶體不會爆
      const R = [], step = Math.max(40, Math.floor(260000 / w)); for (let t = y; t < y + h; t += step) { const H = Math.min(step + .5, y + h - t), W = Math.ceil(w * Z), Hh = Math.ceil(H * Z); cv.width = W; cv.height = Hh; const g = cv.getContext('2d', { willReadFrequently: true }); g.setTransform(Z, 0, 0, Z, -x * Z, -t * Z); fn(g); const p = await patch(cv, x, t, W, Hh); if (p) R.push(p); } cv.width = cv.height = 1; return R; }

    const jpegSize = b => { if (b[0] !== 255 || b[1] !== 216) return null; let i = 2, turn = false; while (i < b.length - 9) { if (b[i] !== 255) return null; const m = b[i + 1], n = b[i + 2] << 8 | b[i + 3]; if (m === 0xE1 && b[i + 4] === 69 && b[i + 5] === 120) turn = true; if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: b[i + 5] << 8 | b[i + 6], w: b[i + 7] << 8 | b[i + 8], n: b[i + 9], turn }; if (m === 0xDA) return null; i += 2 + n; } return null; };
    async function picture(src, crop) {                                        // 圖片：JPEG 原檔直接放進去，不再壓一次
      const key = src + (crop ? crop.join() : ''); if (imgs.has(key)) return imgs.get(key); let r = null;
      const bl = await E.Id(src), b = new Uint8Array(await bl.arrayBuffer()), j = crop ? null : jpegSize(b);
      if (j && !j.turn && (j.n === 3 || j.n === 1)) r = raw({ Type: 'XObject', Subtype: 'Image', Width: j.w, Height: j.h, ColorSpace: j.n === 1 ? 'DeviceGray' : 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' }, b);
      else { const bm = await createImageBitmap(bl), [cxx, cy, cw, ch] = crop || [0, 0, 1, 1], sw = Math.max(1, cw * bm.width), sh = Math.max(1, ch * bm.height), k = Math.min(1, 5000 / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k)); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, cxx * bm.width, cy * bm.height, sw, sh, 0, 0, c.width, c.height); bm.close();
        const D = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, al = new Uint8Array(n); let op = true; for (let i = 0; i < n; i++) if ((al[i] = D[i * 4 + 3]) < 255) op = false;
        /* 線條圖用不失真的格式，照片用高畫質 JPEG */
        const rg = new Uint8Array(n * 3); for (let i = 0; i < n; i++) { rg[i * 3] = D[i * 4]; rg[i * 3 + 1] = D[i * 4 + 1]; rg[i * 3 + 2] = D[i * 4 + 2]; }
        const d = { Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8 }; if (!op) d.SMask = raw({ Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, ColorSpace: 'DeviceGray', BitsPerComponent: 8, Filter: 'FlateDecode' }, await deflate(al));
        let z = await deflate(rg); if (z.length > 900000 && op) { const q = await blob2(c, .94); if (q.length < z.length * .6) { z = q; d.Filter = 'DCTDecode'; } } r = raw({ Filter: 'FlateDecode', ...d }, z); c.width = c.height = 1; }
      imgs.set(key, r); return r;
    }

    /* 原本的 PDF：同一個檔案要用到的頁一次放進來，字型和圖片只存一份 */
    async function original(file) {
      if (files.has(file)) return files.get(file); const M = new Map(); files.set(file, M);
      const want = [...new Set(pages.map(p => p.background && E.D1(p.background.src)).filter(t => t && t.file === file).map(t => t.number))];
      try {
        const src = await PDFDocument.load(new Uint8Array(await (await E.Id(file)).arrayBuffer()), { updateMetadata: false }), oc = src.catalog.lookup(N.of('OCProperties')), D = oc instanceof PDFDict && oc.lookup(N.of('D')), off = D instanceof PDFDict && D.lookup(N.of('OFF')), base = D instanceof PDFDict && D.lookup(N.of('BaseState'));
        if (off instanceof PDFArray && off.size() || base && String(base) === '/OFF') return M;                  // 有隱藏的圖層：交給 pdf.js 照規則畫
        const all = src.getPages(), use = [], box = [], rot = [], no = [];
        for (const n of want) { const p = all[n - 1]; if (!p) continue; const an = p.node.lookup(N.of('Annots')); let ink = false;
          if (an instanceof PDFArray) for (let i = 0; i < an.size(); i++) { const a = an.lookup(i); if (a instanceof PDFDict && a.lookup(N.of('AP')) && !/^\/(Link|Popup)$/.test(String(a.lookup(N.of('Subtype'))))) { ink = true; break; } }
          if (ink) continue;                                                     // 頁面上有別的 App 畫的註解：同上
          const m = p.getMediaBox(), c = p.getCropBox(), x0 = Math.max(m.x, c.x), y0 = Math.max(m.y, c.y), x1 = Math.min(m.x + m.width, c.x + c.width), y1 = Math.min(m.y + m.height, c.y + c.height), B = x1 > x0 && y1 > y0 ? { left: x0, bottom: y0, right: x1, top: y1 } : { left: m.x, bottom: m.y, right: m.x + m.width, top: m.y + m.height };
          if (!p.node.Contents()) { M.set(n, 'blank'); continue; } use.push(p); box.push(B); rot.push(((p.getRotation().angle % 360) + 360) % 360); no.push(n); }
        const em = use.length ? await doc.embedPages(use, box, use.map(() => [1, 0, 0, 1, 0, 0])) : [];
        for (let i = 0; i < em.length; i++) { await em[i].embed(); M.set(no[i], { ref: em[i].ref, b: box[i], r: rot[i] }); }
      } catch (e) { console.warn('PDF 原頁無法直接放入，改用高解析度圖片', e); M.clear(); }
      return M;
    }
    async function hires(t) {                                                  // 有密碼限制、註解或壞掉的 PDF：用 pdf.js 重畫，約 380 dpi
      const key = t.file + '#' + t.number; if (imgs.has(key)) return imgs.get(key);
      const { doc: d } = await E.j1(t.file, () => E.Id(t.file)), p = await d.getPage(t.number), v = p.getViewport({ scale: 1 }), w = p.getViewport({ scale: 4400 / Math.max(v.width, v.height) }), c = document.createElement('canvas'); c.width = Math.round(w.width); c.height = Math.round(w.height); await p.render({ canvas: c, viewport: w, background: '#ffffff' }).promise; p.cleanup();
      const r = raw({ Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' }, await blob2(c, .92)); c.width = c.height = 1; imgs.set(key, r); return r;
    }
    const pattern = async (color, H) => {                                      // 鉛筆的顆粒
      const key = color + H; if (pats.has(key)) return pats.get(key); if (!pats.mask) { const n = E.Wt(), D = n.getContext('2d').getImageData(0, 0, n.width, n.height).data, a = new Uint8Array(n.width * n.height); for (let i = 0; i < a.length; i++) a[i] = D[i * 4 + 3]; pats.mask = raw({ Type: 'XObject', Subtype: 'Image', Width: n.width, Height: n.height, ColorSpace: 'DeviceGray', BitsPerComponent: 8, Filter: 'FlateDecode' }, await deflate(a)); }
      const im = raw({ Type: 'XObject', Subtype: 'Image', Width: 1, Height: 1, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, SMask: pats.mask }, new Uint8Array(col(color).slice(0, 3)));
      const r = cx.register(cx.stream('q 48 0 0 -48 0 48 cm /I Do Q', { Type: 'Pattern', PatternType: 1, PaintType: 1, TilingType: 1, BBox: [0, 0, 48, 48], XStep: 48, YStep: 48, Matrix: [U, 0, 0, -U, 0, H * U], Resources: { XObject: { I: im } } })); pats.set(key, r); return r; };

    const PG = [];
    for (let no = 0; no < pages.length; no++) {
      if (stop && stop()) return null; const pg = pages[no], W = pg.width, H = pg.height, X = {}, G = {}, P = {}; let ops = `${U} 0 0 ${-U} 0 ${f(H * U)} cm\n`, nx = 0;
      const gs = (a, bm) => { const k = 'g' + Math.round(a * 1000) + (bm || ''); G[k] = { ca: Math.round(a * 1000) / 1000, CA: Math.round(a * 1000) / 1000, ...bm ? { BM: bm } : {} }; return '/' + k + ' gs '; }, xo = r => { const k = 'x' + nx++; X[k] = r; return '/' + k; };
      const put = r => { ops += `q ${f(r.w)} 0 0 ${f(-r.h)} ${f(r.x)} ${f(r.y + r.h)} cm ${xo(r.ref)} Do Q\n`; };
      const inRaw = fn => { const n = window.__ntPage; if (n) n.raw++; try { return fn(); } finally { if (n) n.raw--; } };
      await E.fn([pg]); const items = inRaw(() => E.nqL(pg));
      /* 1 紙張（同樣的紙整份只存一次） */
      const pk = JSON.stringify([W, H, { ...pg.paper, template: 0 }]); let pr = papers.get(pk);
      if (!pr) { const g2 = {}, rec = recorder(a => { const k = 'g' + Math.round(a * 1000); g2[k] = { ca: Math.round(a * 1000) / 1000, CA: Math.round(a * 1000) / 1000 }; return '/' + k + ' gs '; }); inRaw(() => E.Bn(rec, W, H, pg.paper, { x: 0, y: 0, w: W, h: H }, 2)); pr = cx.register(cx.flateStream(rec.out, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, W, H], Resources: { ExtGState: g2 } })); papers.set(pk, pr); }
      ops += xo(pr) + ' Do\n';
      /* 2 底圖 */
      if (pg.background) { const t = E.D1(pg.background.src), o = t && (await original(t.file)).get(t.number);
        if (o === 'blank') ops += `1 g 0 0 ${f(W)} ${f(H)} re f\n`;
        else if (o) { const { left: l, bottom: b, right: r, top: tp } = o.b, turn = o.r % 180 !== 0, sx = W / (turn ? tp - b : r - l), sy = H / (turn ? r - l : tp - b), m = o.r === 90 ? [0, sy, sx, 0, -b * sx, -l * sy] : o.r === 180 ? [-sx, 0, 0, sy, r * sx, -b * sy] : o.r === 270 ? [0, -sy, -sx, 0, tp * sx, r * sy] : [sx, 0, 0, -sy, -l * sx, tp * sy]; ops += `1 g 0 0 ${f(W)} ${f(H)} re f\nq ${m.map(v => +v.toFixed(5)).join(' ')} cm ${xo(o.ref)} Do Q\n`; stat.vector++; }
        else { try { put({ ref: t ? await hires(t) : await picture(pg.background.src), x: 0, y: 0, w: W, h: H }); stat.raster++; } catch (e) { throw new Error('第 ' + (no + 1) + ' 頁的講義讀不到，先打開這本等講義出現，再匯出一次'); } } }
      /* 3 文字框、表格、數學式、圖片，照原本的前後順序 */
      const T = pg.paper.template, B = T && T.blocks || [], text = async g => { if (!g.length) return; const v = { ...pg.paper, template: { ...T, blocks: g } }; for (const r of await draw(0, 0, W, H, c => inRaw(() => E.Pn(c, W, H, v, Z)))) put(r); }; let grp = [];
      for (const b of B) { if (b.kind === 'image' && b.src) { await text(grp); grp = []; const full = !b.cx && !b.cy && (b.cw || 1) > .999 && (b.ch || 1) > .999; try { put({ ref: await picture(b.src, full ? null : [b.cx || 0, b.cy || 0, b.cw || 1, b.ch || 1]), x: b.x * W, y: b.y * H, w: b.w * W, h: b.h * H }); } catch (e) { console.warn('圖片讀不到', b.src, e); } } else if (b.kind !== 'tape' && b.kind !== 'note') grp.push(b); }
      await text(grp); for (const r of await draw(W * .3, 0, W * .7, 40, c => inRaw(() => E.Un(c, pg)))) put(r);
      /* 4 筆跡 */
      for (const s of items) { if (s.nq) { const b = s.B; for (const r of await draw(b.x - 14, b.y - 12, b.w + 28, b.h + 28, c => E.en(c, s, pg.paper.color))) put(r); continue; }
        const y = s.style, bg = y.nt && E.nqBG.get(y.nt) || pg.paper.color, kind = E.Rt(y, s.kind), O = inRaw(() => E.Xt(s.points, y, s.kind, true)), c = inRaw(() => E.le(y.color, bg)), q = Math.min(1, y.opacity ?? 1), mk = kind === 'marker', solid = !(q < .999 || mk || kind === 'pencil'), a = outline(O), x = extra(O.fx, solid); if (!a && !x) continue;
        let h = ''; if (kind === 'pencil') { const k = 'p' + c.replace('#', ''); P[k] = await pattern(c, H); h = `/Pattern cs /${k} scn `; } else h = rgb(col(c)) + ' rg ' + (solid && x ? rgb(col(c)) + ' RG ' : '');
        ops += 'q .05 0 0 .05 0 0 cm ' + (q < .999 || mk ? gs(q, mk ? E.oe(bg) ? 'Screen' : 'Multiply' : '') : '') + h + '\n' + (solid || !x ? a + 'f\n' + (x || '') : a + x) + ' Q\n'; }
      const page = doc.addPage([W * U, H * U]), d = page.node; d.set(N.of('Resources'), cx.obj({ XObject: X, ExtGState: G, Pattern: P })); d.set(N.of('Contents'), cx.register(cx.flateStream(ops))); PG.push(page.ref);
      on && on(no + 1); await new Promise(r => setTimeout(r, 0));
    }
    const mk = marks.filter(m => PG[m.page]); if (mk.length) { const root = cx.nextRef(), R = mk.map(() => cx.nextRef()); mk.forEach((m, i) => cx.assign(R[i], cx.obj({ Title: PDFHexString.fromText(m.title), Parent: root, Dest: [PG[m.page], 'Fit'], ...i ? { Prev: R[i - 1] } : {}, ...i < R.length - 1 ? { Next: R[i + 1] } : {} }))); cx.assign(root, cx.obj({ Type: 'Outlines', First: R[0], Last: R[R.length - 1], Count: R.length })); doc.catalog.set(N.of('Outlines'), root); doc.catalog.set(N.of('PageMode'), N.of('UseOutlines')); }
    if (stop && stop()) return null; const out = await doc.save({ useObjectStreams: true, addDefaultPage: false }); window.__ntPdf.last = { ...stat, pages: pages.length, bytes: out.length }; return new Blob([out], { type: 'application/pdf' });
  }
  window.__ntPdf = { build, load, fit: outline };
})();

