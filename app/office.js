/* 筆記匯入 Word、PPT（12/27 Richard）。說明在 app/office.md。
   轉換全在裝置上：把檔案交給關在 iframe 裡的 vendor/office/office.js 排成一頁一頁的圖，再包成 PDF，後面就跟匯入 PDF 走同一條路。
   那個 iframe 沒有 allow-same-origin：別人給的檔案就算有問題，也碰不到筆記和登入。 */
(function () {
  'use strict';
  const SRC = '@@OFFICE@@', D = document, NEW = /\.(docx|docm|dotx|pptx|pptm|ppsx|potx)$/i, OLD = /\.(doc|dot|ppt|pps|pot)$/i, app = location.hostname === 'appassets.androidplatform.net';
  let js = null, warn = {};
  const code = async () => { if (!js) { let r = null; try { r = await fetch(SRC); } catch (e) {} if (!r || !r.ok) throw new Error('讀 Word／PPT 的程式還沒下載，請先連上網路再試一次'); js = await r.text(); } return js; };
  /* 每頁一張 JPEG 包成 PDF，頁面大小照原本的 */
  async function pdf(P) {
    const enc = new TextEncoder(), parts = [], xref = []; let off = 0; const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); off += b.length === undefined ? b.size : b.length; };
    const obj = (id, ...b) => { xref[id] = off; add(id + ' 0 obj\n'); b.forEach(add); add('\nendobj\n'); }, f = v => (v * .75).toFixed(2);
    add('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Count ' + P.length + ' /Kids [' + P.map((_, i) => 3 + i * 3 + ' 0 R').join(' ') + '] >>');
    P.forEach((p, i) => { const id = 3 + i * 3, w = f(p.w), h = f(p.h), cs = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im0 Do Q';
      obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] /Resources << /XObject << /Im0 ' + (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>'); obj(id + 1, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      obj(id + 2, '<< /Type /XObject /Subtype /Image /Width ' + p.pw + ' /Height ' + p.ph + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.blob.size + ' >>\nstream\n', p.blob, '\nendstream'); });
    const at = off, n = 3 + P.length * 3; let x = 'xref\n0 ' + n + '\n0000000000 65535 f \n'; for (let i = 1; i < n; i++) x += String(xref[i]).padStart(10, '0') + ' 00000 n \n'; add(x + 'trailer\n<< /Size ' + n + ' /Root 1 0 R >>\nstartxref\n' + at + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  const SAY = { lock: '有密碼保護，請先解除密碼再匯入', bad: '打不開，可能已損壞', big: '太大了，請分成幾份再匯入', fail: '排版失敗，請在 Word 或 PowerPoint 另存成 PDF 再匯入', slow: '太久沒有反應，請在 Word 或 PowerPoint 另存成 PDF 再匯入' };
  async function toPdf(file, on, stopped) {
    const q = '「' + file.name + '」'; if (OLD.test(file.name)) throw new Error(q + '是舊版格式，請用 Word 或 PowerPoint 另存成 ' + (/\.(doc|dot)$/i.test(file.name) ? '.docx' : '.pptx') + ' 再匯入');
    const src = await code(), buf = await file.arrayBuffer(), kind = /\.(doc|dot)/i.test(file.name) ? 'word' : 'ppt', fr = D.createElement('iframe'), pages = []; let done, total = 0, t = 0;
    fr.setAttribute('sandbox', 'allow-scripts'); fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1; fr.style.cssText = 'position:fixed;left:0;top:0;width:1400px;height:1200px;border:0;opacity:0;pointer-events:none;z-index:-1';   /* 要在畫面範圍內：完全移到外面，瀏覽器會停掉裡面的動作 */
    const end = new Promise((ok, no) => { const bad = c => no(Object.assign(new Error(q + (SAY[c] || SAY.fail)), { code: c })), kick = () => { clearTimeout(t); t = setTimeout(() => bad('slow'), 90000); }, tick = setInterval(() => { if (stopped && stopped()) ok(false); }, 200);
      const h = e => { if (e.source !== fr.contentWindow) return; const m = e.data || {}; if (stopped && stopped()) return ok(false); kick(); if (m.t === 'ready') fr.contentWindow.postMessage({ buf, kind, scale: 2 }, '*', [buf]); else if (m.t === 'total') { total = m.n; on && on(0, total); } else if (m.t === 'page') { pages.push(m); on && on(pages.length, total); } else if (m.t === 'end') { for (const k in m.warn) warn[k] = (warn[k] || 0) + m.warn[k]; ok(true); } else if (m.t === 'err') { if (m.msg) console.warn('[Word／PPT]', m.msg); bad(m.code); } };
      addEventListener('message', h); kick(); done = () => { removeEventListener('message', h); clearInterval(tick); clearTimeout(t); fr.__nqOut = true; fr.remove(); }; });   /* __nqOut：不要讓介面動畫攔下來慢慢淡出，不然框裡的程式會多跑一秒 */
    fr.srcdoc = '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data: blob:; connect-src blob:"><body style="margin:0;background:#fff"><script>' + src + '<\/script>';   /* 不寫 head、html 的標籤：app/build.py 會用它們找插入點 */ D.body.appendChild(fr);
    try { if (!(await end)) return null; } finally { done(); }
    if (!pages.length) throw new Error(q + '裡面沒有頁面'); return new File([await pdf(pages)], file.name.replace(/\.[^.]+$/, '') + '.pdf', { type: 'application/pdf', lastModified: file.lastModified });
  }
  window.__ntOffice = {
    is: f => NEW.test(f.name || '') || OLD.test(f.name || ''), toPdf,
    /* Android 的選檔視窗只認清單裡第一種，其他會變灰 → App 裡不設限，選錯了再說 */
    accept: () => app ? '' : 'application/pdf,.pdf,image/*,.docx,.pptx,.doc,.ppt,.docm,.pptm,.ppsx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation',
    note: () => { const L = Object.keys(warn).map(k => warn[k] + ' 個' + k); warn = {}; return L.length ? '，有 ' + L.join('、') + '沒畫出來' : ''; }
  };
})();
