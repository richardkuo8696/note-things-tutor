/* MIX A 文字辨識（OCR，Richard 12/20）：雲端空間裡的照片、掃描版 PDF 只辨識一次，存成文字，老師之後只讀文字。
   - 上傳（或從雲端硬碟加入）後背景自動跑：每頁文字（PDF 有文字層的頁直接用，不花錢；沒有的頁才送伺服器 /ocr，千問 qwen-vl-ocr）
     → 整份送 /ocr/sum（qwen-flash）拿「整份一句話＋每頁一句摘要＋目錄」。
   - 存回雲端：study/ocr/<科目>/<檔名>.json（每頁文字、摘要、哪幾頁有圖）＋ study/ocr/index.json（整份目錄：每份檔案的摘要、頁數、目錄）。
     別台裝置先讀 index.json，有做過的不再辨識。原檔刪了，辨識結果也一起刪。
   - 老師：提示詞清單每個檔案後面帶一句摘要；cloud_read 讀文字；只有電路圖、函數圖這類文字講不清楚的頁，才用 cloud_look 看那一頁的圖
     （圖 90 秒後在對話紀錄裡收起來，不會每回合重複付錢）。
   - 金鑰只在伺服器（mixa/server.js 的通行證）；花費算進伺服器每日上限。localStorage mixa_ocr=0 關掉自動辨識。 */
(() => {
  'use strict';
  if (window.__mixOcr) return;
  const LSG = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const LSS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const log = (m, err) => { try { const B = window.__mixBr; B && B.log ? B.log('文字辨識', m) : console[err ? 'warn' : 'log']('[文字辨識]', m); } catch (e) {} };
  const C = () => window.__mixCloud;
  const on = () => LSG('mixa_ocr') !== '0';
  const base = () => { const S = window.__ntSrv; return ((S && S.base) || LSG('nt_srv') || 'https://qwen-relay.richardkuo8696.workers.dev').trim().replace(/\/+$/, ''); };
  const token = () => { const S = window.__ntSrv; if (S && S.token) return S.token() || '';
    try { const o = JSON.parse(LSG('nt_srv_sess') || 'null'); return o && o.token && o.exp > Date.now() ? o.token : ''; } catch (e) { return ''; } };
  const MAX_PAGES = 120, TL_MIN = 40, CONC = 3, IDX = 'study/ocr/index.json', IKEY = 'mixa_ocr_idx';
  const isImg = p => /\.(png|jpe?g|webp|gif|bmp)$/i.test(p), isPdf = p => /\.pdf$/i.test(p);
  const want = p => /^up\//.test(p) && (isImg(p) || isPdf(p));
  const side = p => 'study/ocr/' + p.replace(/^up\//, '') + '.json';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const SIDE = {};   /* 辨識結果（每頁文字）快取 */
  const emit = () => { try { window.dispatchEvent(new Event('mixocr')); } catch (e) {} };

  /* ---------- 目錄（index.json）：本機一份，雲端一份 ---------- */
  let idx = (() => { try { const o = JSON.parse(LSG(IKEY) || 'null'); return o && o.docs ? o : { v: 1, docs: {} }; } catch (e) { return { v: 1, docs: {} }; } })();
  const saveLocal = () => LSS(IKEY, JSON.stringify(idx));
  let idxT = 0, idxPulled = false;
  function pushIdx() { clearTimeout(idxT); idxT = setTimeout(async () => { try { await C().upload(IDX, new Blob([JSON.stringify(idx)], { type: 'application/json' }), 'application/json'); } catch (e) { log('目錄存雲端失敗：' + e.message, 1); } }, 3000); }
  const entry = r => ({ name: r.name, size: r.size, n: r.pages.length, summary: r.summary, toc: r.toc, vis: r.pages.filter(p => p.vis).map(p => p.p), ocr: r.pages.filter(p => p.src === 'ocr').length, at: r.at });

  /* ---------- 伺服器 ---------- */
  async function srv(path, body) {
    for (let k = 0; ; k++) {
      const t = token(); if (!t) throw Object.assign(new Error('還沒登入'), { login: 1 });
      const r = await fetch(base() + path, { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({ ok: false, error: '伺服器回 ' + r.status }));
      if (r.ok && j.ok !== false) return j;
      if (r.status === 429 && j.retry && k < 3) { await sleep(20000); continue; }
      throw Object.assign(new Error(j.error || ('伺服器回 ' + r.status)), { status: r.status, cap: !!j.cap, login: r.status === 401 });
    }
  }

  /* ---------- 頁面 → 圖 ---------- */
  function jpeg(src, w, h, max) { const s = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85); }
  async function imgData(blob, max) { const b = await createImageBitmap(blob); try { return jpeg(b, b.width, b.height, max); } finally { try { b.close(); } catch (e) {} } }
  async function pdfOpen(blob) { const U = window.__Up; if (!U || !U.pdfLib) throw new Error('這一頁讀不了 PDF'); const L = await U.pdfLib(); return L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise; }
  async function pdfImg(doc, i, max) { const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), s = Math.min(3, max / Math.max(v1.width, v1.height)), vp = pg.getViewport({ scale: s });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: x, viewport: vp }).promise; const d = c.toDataURL('image/jpeg', 0.85); try { pg.cleanup(); } catch (e) {} return d; }
  async function pdfText(doc, i) { const tc = await (await doc.getPage(i)).getTextContent(); return tc.items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('').replace(/[ \t]+/g, ' ').trim(); }

  /* ---------- 辨識一份檔案 ---------- */
  const jobs = {}, status = {};
  async function build(path) {
    const f = ((await C().list()).files || []).find(x => x.path === path); if (!f) throw new Error('雲端找不到這個檔案');
    const blob = await (await C().api('GET', path)).blob(), name = path.split('/').pop();
    let pages = [], usd = 0;
    const setSt = s => { status[path] = s; emit(); };
    if (isImg(path)) {
      setSt('辨識文字中…'); const j = await srv('/ocr', { image: await imgData(blob, 2200) }); usd += j.usd || 0; pages = [{ p: 1, text: j.text || '', src: 'ocr' }];
    } else {
      const doc = await pdfOpen(blob), N = Math.min(doc.numPages, MAX_PAGES), need = [];
      for (let i = 1; i <= N; i++) { const t = await pdfText(doc, i).catch(() => ''); pages.push({ p: i, text: t, src: 'pdf' }); if (t.replace(/\s/g, '').length < TL_MIN) need.push(i); }
      let done = 0; setSt(need.length ? '辨識文字中 0/' + need.length + ' 頁' : '整理摘要中…');
      const work = async () => { while (need.length) { const i = need.shift(); const j = await srv('/ocr', { image: await pdfImg(doc, i, 2200) }); usd += j.usd || 0;
        const pg = pages[i - 1]; pg.text = j.text || pg.text; pg.src = 'ocr'; setSt('辨識文字中 ' + (++done) + '/' + (done + need.length) + ' 頁'); } };
      await Promise.all(Array.from({ length: Math.min(CONC, need.length) }, work));
      try { doc.destroy(); } catch (e) {}
      if (doc.numPages > N) pages.push({ p: N + 1, text: '（後面還有 ' + (doc.numPages - N) + ' 頁沒有辨識：一份最多 ' + MAX_PAGES + ' 頁）', src: 'skip' });
    }
    pages.forEach(p => { p.vis = /\[圖[:：]/.test(p.text); });
    setSt('整理摘要中…');
    let sum = { summary: '', pages: [], toc: [] };
    try { sum = await srv('/ocr/sum', { name, pages: pages.map(p => p.text) }); usd += sum.usd || 0; } catch (e) { if (e.cap || e.login) throw e; log(name + ' 摘要失敗（文字照樣存）：' + e.message, 1); }
    pages.forEach((p, i) => { p.sum = (sum.pages || [])[i] || ''; });
    const rec = { v: 1, path, name, size: f.size, t: f.t, at: Date.now(), summary: sum.summary || '', toc: sum.toc || [], pages, usd: +usd.toFixed(5) };
    await C().upload(side(path), new Blob([JSON.stringify(rec)], { type: 'application/json' }), 'application/json');
    SIDE[path] = rec; idx.docs[path] = entry(rec); saveLocal(); pushIdx();
    log(name + '：' + pages.length + ' 頁，其中 ' + rec.pages.filter(p => p.src === 'ocr').length + ' 頁用 OCR，約 US$' + rec.usd);
    return rec;
  }
  function ensure(path) {
    if (jobs[path]) return jobs[path];
    return jobs[path] = build(path).finally(() => { delete jobs[path]; delete status[path]; emit(); });
  }

  /* ---------- 背景：雲端清單一更新就檢查哪些還沒辨識 ---------- */
  const queue = []; let pumping = false, stopUntil = 0, scanT = 0, lastFiles = null;
  function scan(files) { lastFiles = files; clearTimeout(scanT); scanT = setTimeout(() => doScan(lastFiles).catch(e => log('檢查失敗：' + e.message, 1)), 1500); }
  async function doScan(files) {
    if (!files || !token() || !C()) return;
    const have = {}; files.forEach(f => { have[f.path] = f; });
    if (!idxPulled && have[IDX]) { idxPulled = true; try { const o = JSON.parse(await (await C().api('GET', IDX)).text()); Object.entries((o && o.docs) || {}).forEach(([p, d]) => { const m = idx.docs[p]; if (!m || (d.at || 0) > (m.at || 0)) idx.docs[p] = d; }); saveLocal(); emit(); } catch (e) {} }
    let ch = false;
    for (const p of Object.keys(idx.docs)) if (!have[p]) { delete idx.docs[p]; delete SIDE[p]; ch = true; if (have[side(p)]) C().api('DELETE', side(p)).catch(() => {}); }
    for (const f of files) { if (!/^study\/ocr\/.+\.json$/.test(f.path) || f.path === IDX) continue; const s = 'up/' + f.path.slice(10, -5); if (!have[s]) C().api('DELETE', f.path).catch(() => {}); }   /* 原檔不在了 */
    if (ch) { saveLocal(); pushIdx(); emit(); }
    if (!on()) return;
    for (const f of files) { if (!want(f.path)) continue; const d = idx.docs[f.path];
      if ((!d || d.size !== f.size) && !queue.includes(f.path) && !jobs[f.path]) queue.push(f.path); }
    pump();
  }
  async function pump() {
    if (pumping) return; pumping = true;
    try {
      while (queue.length && Date.now() > stopUntil && on()) {
        const p = queue.shift(), s = side(p);
        try {
          /* 別台做過（雲端有結果檔、只是目錄沒寫到）：直接讀，不再花錢 */
          const f = (lastFiles || []).find(x => x.path === p), sf = (lastFiles || []).find(x => x.path === s);
          if (sf && f) { try { const r = JSON.parse(await (await C().api('GET', s)).text()); if (r && r.size === f.size) { SIDE[p] = r; idx.docs[p] = entry(r); saveLocal(); pushIdx(); emit(); continue; } } catch (e) {} }
          await ensure(p);
        } catch (e) {
          log(p.split('/').pop() + ' 辨識失敗：' + e.message, 1);
          if (e.cap || e.login) { stopUntil = Date.now() + 30 * 60e3; break; }
          if (e.status === 502 || e.status === 500) { stopUntil = Date.now() + 10 * 60e3; break; }   /* 伺服器／金鑰的問題：先停，不要每份都失敗一次 */
        }
      }
    } finally { pumping = false; }
  }

  /* ---------- 給老師 ---------- */
  async function rec(path, build) {
    if (SIDE[path]) return SIDE[path];
    const d = idx.docs[path];
    if (d) { try { const r = JSON.parse(await (await C().api('GET', side(path))).text()); if (r && r.pages) return SIDE[path] = r; } catch (e) {} }
    return build ? ensure(path) : null;
  }
  function brief(path) { const d = idx.docs[path]; if (!d) return status[path] ? '（' + status[path] + '）' : '';
    return (d.summary ? d.summary.slice(0, 70) : '') + '（' + d.n + ' 頁' + (d.vis && d.vis.length ? '，第 ' + d.vis.slice(0, 8).join('、') + ' 頁有圖' : '') + '）'; }
  function label(path) { if (status[path]) return status[path]; const d = idx.docs[path]; return d ? '已辨識文字 ' + d.n + ' 頁' : (want(path) && on() ? '等待辨識文字' : ''); }
  function fmt(r) {
    const head = (r.pages.some(p => p.src === 'ocr') ? '（照片／掃描的頁是用文字辨識讀出來的，可能有錯字；[?] 是看不清楚的字，[圖：…] 是那裡有一張圖，看不懂再用 cloud_look 看那一頁）\n' : '') +
      (r.summary ? '整份摘要：' + r.summary + '\n' : '') + (r.toc && r.toc.length ? '目錄：' + r.toc.map(x => x.t + '（p.' + x.p + '）').join('；') + '\n' : '');
    return head + r.pages.map(p => '【第 ' + p.p + ' 頁】' + (p.sum ? '（' + p.sum + '）' : '') + (p.vis ? '［有圖］' : '') + '\n' + (p.text || '（空白）')).join('\n\n');
  }
  /* cloud_read 用：有辨識結果就給；圖片或掃描檔還沒辨識就當場辨識（等一下）；有文字層的 PDF 還沒辨識就回 null（cloud.js 照舊讀文字層，背景再補） */
  async function text(path, opt) {
    if (!want(path)) return null;
    let r = await rec(path, false);
    if (!r && opt && opt.now) r = await ensure(path);
    else if (!r && !queue.includes(path) && !jobs[path]) { queue.push(path); pump(); }
    return r ? fmt(r) : null;
  }
  /* cloud_look：把那一頁的圖給老師看（回傳 Claude 的 tool_result 內容陣列）；90 秒後從對話紀錄收起來 */
  async function look(path, page) {
    const blob = await (await C().api('GET', path)).blob(); let data, n = 1;
    if (isImg(path)) data = await imgData(blob, 1400);
    else if (isPdf(path)) { const doc = await pdfOpen(blob); n = doc.numPages; const p = Math.max(1, Math.min(n, +page || 1)); page = p; data = await pdfImg(doc, p, 1400); try { doc.destroy(); } catch (e) {} }
    else return '（這個檔案不是圖片或 PDF，沒有圖可以看，用 cloud_read 讀文字）';
    const r = SIDE[path], pg = r && r.pages[(+page || 1) - 1];
    const out = [{ type: 'text', text: '《' + path + '》' + (isPdf(path) ? '第 ' + page + '／' + n + ' 頁' : '') + '的圖' + (pg && pg.sum ? '（' + pg.sum + '）' : '') + '。看完照內容講解，不要描述你正在看圖。' },
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: data.slice(data.indexOf(',') + 1) } }];
    setTimeout(() => { out.splice(1, 1); out[0] = { type: 'text', text: '（剛才看過《' + path + '》' + (isPdf(path) ? '第 ' + page + ' 頁' : '') + '的圖，已收起來；要再看就再呼叫 cloud_look）' }; }, 90000);
    return out;
  }

  window.__mixOcr = { scan, ensure, text, look, brief, label, want, index: () => idx, status: () => status };
})();
