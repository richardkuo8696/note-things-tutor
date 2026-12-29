/* 把 Word／PPT 排成一頁一頁的圖（12/27，說明在 app/office.md）。
   這支跑在「關起來」的 iframe 裡（sandbox 沒有 allow-same-origin）：檔案是別人給的，讀檔的程式碰不到筆記、登入和網路。
   進：{ buf, kind, scale }　出：{ t:'total', n }、{ t:'page', blob, w, h }、{ t:'end', warn }、{ t:'err', code } */
import * as docx from 'docx-preview';
import JSZip from 'jszip';
import { parseZip, buildPresentation, renderSlide, RECOMMENDED_ZIP_LIMITS } from '@aiden0z/pptx-renderer';
import { renderToSvg } from 'wmf-emf-renderer';

const D = document, GAP = 400, send = (m, t) => parent.postMessage(m, '*', t), px = e => parseFloat(e) || 0;
const el = (t, css, ...k) => { const e = D.createElement(t); if (css) e.style.cssText = css; e.append(...k); return e; };
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('img')); i.src = src; });
const toUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
const canvas = (w, h) => { const c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const blobOf = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blob')), type, q));
const apple = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Android/.test(navigator.userAgent), rest = ms => new Promise(r => setTimeout(r, ms));
const warn = {}, miss = k => { warn[k] = (warn[k] || 0) + 1; };

/* ---------- 開檔前先整理 ---------- */
/* MathType 舊公式、Visio 貼上的圖都是 WMF／EMF，瀏覽器不會畫 → 先轉成 PNG，關聯改指過去 */
async function metafiles(zip, dir) {
  const L = Object.keys(zip.files).filter(n => n.startsWith(dir + '/media/') && /\.(wmf|emf)$/i.test(n)), done = {};
  for (const n of L) try {
    const svg = renderToSvg(await zip.file(n).async('uint8array')), i = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)), w = i.naturalWidth || 600, h = i.naturalHeight || 400, k = Math.min(4, 1600 / Math.max(w, h));
    const c = canvas(w * k, h * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); zip.file(n + '.png', await blobOf(c, 'image/png')); done[n.split('/').pop()] = 1;
  } catch (e) { miss('圖片'); }
  if (Object.keys(done).length) for (const n of Object.keys(zip.files).filter(n => /\.rels$/.test(n))) {
    const x = await zip.file(n).async('string'), y = x.replace(/(Target="[^"]*\/)([^"\/]+\.(?:wmf|emf))"/gi, (m, a, b) => done[b] ? a + b + '.png"' : m); if (y !== x) zip.file(n, y);
  }
}
const edit = async (zip, re, f) => { for (const n of Object.keys(zip.files)) if (re.test(n)) { const x = await zip.file(n).async('string'), y = f(x, n); if (y !== x) zip.file(n, y); } };
/* 頁首頁尾的頁碼：存檔時只記了某一頁的數字，換成記號，排好頁再填真的 */
const NOW = '\uE0A1', ALL = '\uE0A2';
function pageFields(x) {
  const d = new DOMParser().parseFromString(x, 'application/xml'); if (d.querySelector('parsererror')) return x;
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', $ = (n, t) => [...n.getElementsByTagNameNS(W, t)], code = s => /^\s*PAGE\b/i.test(s) ? NOW : /^\s*(NUMPAGES|SECTIONPAGES)\b/i.test(s) ? ALL : '';
  const put = (run, c) => { $(run, 't').forEach(t => t.remove()); const t = d.createElementNS(W, 'w:t'); t.textContent = c; run.append(t); }; let hit = 0;
  for (const f of $(d, 'fldSimple')) { const c = code(f.getAttributeNS(W, 'instr') || ''), r = $(f, 'r'); if (c && r.length) { put(r[0], c); r.slice(1).forEach(q => q.remove()); hit++; } }
  for (const p of $(d, 'p')) { let on = 0, ins = '', done = 0; for (const r of $(p, 'r')) { const c = $(r, 'fldChar')[0], ty = c && c.getAttributeNS(W, 'fldCharType');
    if (ty === 'begin') { on = 1; ins = ''; done = 0; } else if (ty === 'separate') on = 2; else if (ty === 'end') { if (on && !done && code(ins)) { const q = d.createElementNS(W, 'w:r'), rp = $(r, 'rPr')[0]; if (rp) q.append(rp.cloneNode(true)); r.after(q); put(q, code(ins)); hit++; } on = 0; }
    else if (on === 1) ins += $(r, 'instrText').map(t => t.textContent).join(''); else if (on === 2 && code(ins)) { if (done) $(r, 't').forEach(t => t.remove()); else { put(r, code(ins)); done = 1; hit++; } } } }
  return hit ? new XMLSerializer().serializeToString(d) : x;
}

/* 套件看不懂、或跟 Word 不一樣的寫法，先在 XML 裡改成一樣意思的 */
const WN = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', at = (e, n) => e && e.getAttributeNS(WN, n), kid = (e, n) => e && [...e.children].find(c => c.localName === n && c.namespaceURI === WN);
const dom = (x, f) => { const d = new DOMParser().parseFromString(x, 'application/xml'); if (d.querySelector('parsererror')) return x; f(d); return new XMLSerializer().serializeToString(d); };
/* Symbol、Wingdings 是用私人區的碼，平板沒有這兩種字型 → 換成一般的字 */
const SYM = {}, WING = {}, pairs = (o, s, c) => [...s].forEach((x, i) => { if (x !== ' ') o[c + i] = x; });
pairs(SYM, 'ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ[∴]⊥_', 0x41); pairs(SYM, 'αβχδεφγηιϕκλμνοπθρστυϖωξψζ{|}∼', 0x61); pairs(SYM, 'ϒ′≤⁄∞ƒ♣♦♥♠↔←↑→↓°±″≥×∝∂•÷≠≡≈…│─↵ℵℑℜ℘⊗⊕∅∩∪⊃⊇⊄⊂⊆∈∉∠∇®©™∏√⋅¬∧∨⇔⇐⇑⇒⇓◊〈®©™∑⎛⎜⎝⎡⎢⎣⎧⎨⎩⎪ 〉∫⌠⎮⌡⎞⎟⎠⎤⎥⎦⎫⎬⎭', 0xa1); Object.assign(SYM, { 0x22: '∀', 0x24: '∃', 0x27: '∋', 0x2a: '∗', 0x2d: '−', 0x40: '≅' });
Object.assign(WING, { 0x6c: '●', 0x6d: '❍', 0x6e: '■', 0x6f: '□', 0x70: '❐', 0x71: '❑', 0x72: '❒', 0x73: '⬧', 0x74: '⧫', 0x75: '◆', 0x76: '❖', 0x77: '⬥', 0x9f: '•', 0xa1: '○', 0xa7: '▪', 0xa8: '◻', 0xb2: '✧', 0xd8: '➢', 0xdf: '←', 0xe0: '→', 0xe1: '↑', 0xe2: '↓', 0xe8: '➔', 0xf0: '⇨', 0xfb: '✗', 0xfc: '✓', 0xfd: '☒', 0xfe: '☑', 0x46: '☞', 0x4a: '☺', 0x21: '✏', 0x22: '✂', 0x28: '☎', 0x2a: '✉', 0xab: '★' });
for (let i = 0; i < 10; i++) { WING[0x80 + i] = i ? String.fromCharCode(0x245f + i) : '⓪'; WING[0x8b + i] = i ? String.fromCharCode(0x2775 + i) : '⓿'; } WING[0x8a] = '⑩'; WING[0x95] = '❿';
const plain = (t, font) => { const w = /wingdings/i.test(font || ''), s = /symbol/i.test(font || '') && !/segoe|openSymbol/i.test(font); return [...t].map(c => { const u = c.codePointAt(0), pua = u >= 0xf020 && u <= 0xf0ff, k = pua ? u - 0xf000 : u; if (!pua && !((w || s) && u > 0x20 && u < 0x100)) return c; return (w ? WING : SYM)[k] || (w || s ? (w ? '•' : k < 0x80 ? String.fromCharCode(k) : '•') : k === 0xa7 ? '▪' : k === 0xd8 ? '➢' : SYM[k] || '•'); }).join(''); };
const fontOf = rp => { const f = kid(rp, 'rFonts'); return (at(f, 'ascii') || '') + ' ' + (at(f, 'hAnsi') || ''); };
function symbols(d) {
  for (const e of [...d.getElementsByTagNameNS(WN, 'sym')]) { const t = d.createElementNS(WN, 'w:t'); t.textContent = plain(String.fromCharCode(parseInt(at(e, 'char') || '2022', 16)), at(e, 'font')); e.replaceWith(t); }
  for (const t of [...d.getElementsByTagNameNS(WN, 't')]) { const rp = kid(t.parentNode, 'rPr'), f = fontOf(rp); if (/[\uf020-\uf0ff]/.test(t.textContent) || /^(symbol|wingdings)/i.test(f)) { t.textContent = plain(t.textContent, f); const q = kid(rp, 'rFonts'); if (q && /symbol|wingdings/i.test(f)) q.remove(); } }
  for (const l of [...d.getElementsByTagNameNS(WN, 'lvl')]) { const t = kid(l, 'lvlText'), rp = kid(l, 'rPr'), v = at(t, 'val'), f = fontOf(rp); if (!v) continue; const o = at(kid(l, 'numFmt'), 'val') === 'bullet' && v === 'o' ? '○' : plain(v, at(kid(l, 'numFmt'), 'val') === 'bullet' ? f : ''); if (o !== v) { t.setAttributeNS(WN, 'w:val', o); const q = kid(rp, 'rFonts'); if (q) q.remove(); } }
}
/* 後面的節沒寫頁首頁尾＝沿用前一節 */
/* 「相同樣式的段落之間不要加間距」 */
const chain = (st, id, f) => { for (let i = 0; id && i < 12; i++) { const s = st.get(id); if (!s) return null; const v = f(s); if (v) return v; id = at(kid(s, 'basedOn'), 'val'); } return null; }, yes = e => e && !/^(0|false|off)$/.test(at(e, 'val') || '');
function snug(d, st) {
  const id = p => at(kid(kid(p, 'pPr'), 'pStyle'), 'val') || '', on = p => { const e = kid(kid(p, 'pPr'), 'contextualSpacing'); return e ? yes(e) : yes(chain(st, id(p), s => kid(kid(s, 'pPr'), 'contextualSpacing'))); };
  for (const p of [...d.getElementsByTagNameNS(WN, 'p')]) { const n = p.nextElementSibling; if (!n || n.localName !== 'p' || id(n) !== id(p)) continue; for (const [q, k] of [[p, 'after'], [n, 'before']]) if (on(q)) { let pp = kid(q, 'pPr'); if (!pp) { pp = d.createElementNS(WN, 'w:pPr'); q.prepend(pp); } let sp = kid(pp, 'spacing'); if (!sp) { sp = d.createElementNS(WN, 'w:spacing'); pp.append(sp); } sp.setAttributeNS(WN, 'w:' + k, '0'); } }
}
/* 沒寫樣式的段落＝預設樣式（內文），套件會漏掉 */
function normal(d, st) { let id = ''; for (const [k, s] of st) if (at(s, 'type') === 'paragraph' && yes(s.hasAttributeNS(WN, 'default') && { getAttributeNS: () => at(s, 'default') })) id = k; if (!id) return;
  for (const p of [...d.getElementsByTagNameNS(WN, 'p')]) { let pp = kid(p, 'pPr'); if (kid(pp, 'pStyle')) continue; if (!pp) { pp = d.createElementNS(WN, 'w:pPr'); p.prepend(pp); } const e = d.createElementNS(WN, 'w:pStyle'); e.setAttributeNS(WN, 'w:val', id); pp.prepend(e); } }
function heads(d) { const have = {}; for (const s of [...d.getElementsByTagNameNS(WN, 'sectPr')]) { for (const n of ['footerReference', 'headerReference']) for (const ty of ['default', 'first', 'even']) { const k = n + ty, e = [...s.children].find(c => c.localName === n && (at(c, 'type') || 'default') === ty); if (e) have[k] = e; else if (have[k]) s.prepend(have[k].cloneNode(true)); } } }
/* 換頁：開頭就換頁的段落改成「段落前分頁」；Word 記的「上次停在這裡」如果剛好就在別種換頁後面，算同一次 */
function breaks(d, before) {
  const body = d.getElementsByTagNameNS(WN, 'body')[0]; if (!body) return; let fresh = true;
  for (const p of [...body.children]) {
    if (p.localName !== 'p') { if (p.localName !== 'sectPr') { [...p.getElementsByTagNameNS(WN, 'lastRenderedPageBreak')].forEach(e => e.remove()); fresh = false; } continue; }
    let pp = kid(p, 'pPr'); const pb = kid(pp, 'pageBreakBefore'); if ((pb && !/^(0|false|off)$/.test(at(pb, 'val') || '')) || (!pb && before.has(at(kid(pp, 'pStyle'), 'val')))) fresh = true; let any = false;
    for (const e of [...p.getElementsByTagName('*')]) { const n = e.localName; if (!e.isConnected && !p.contains(e)) continue;
      if ((n === 't' && e.textContent) || /^(drawing|pict|object|tab|sym)$/.test(n)) { if (!pp || !pp.contains(e)) { any = true; fresh = false; } }
      else if (n === 'lastRenderedPageBreak' || (n === 'br' && at(e, 'type') === 'page')) { const hard = n === 'br'; if (!hard && fresh) { e.remove(); continue; }
        if (!any && [...p.getElementsByTagNameNS(WN, 't')].some(t => t.textContent)) { e.remove(); if (!pp) { pp = d.createElementNS(WN, 'w:pPr'); p.prepend(pp); } const old = kid(pp, 'pageBreakBefore'); if (old) old.remove(); const x = d.createElementNS(WN, 'w:pageBreakBefore'), ps = kid(pp, 'pStyle'); ps ? ps.after(x) : pp.prepend(x); }
        fresh = true; } }
    const sp = kid(pp, 'sectPr'); if (sp) { const nx = [...d.getElementsByTagNameNS(WN, 'sectPr')], i = nx.indexOf(sp); if (nx[i + 1] && at(kid(nx[i + 1], 'type'), 'val') !== 'continuous') fresh = true; }
  }
}

/* ---------- 一塊畫面 → 一張圖 ---------- */
const inl = new Map();
async function inline(url, max) {   /* blob: 的圖放進 SVG 讀不到，換成 data:；太大的照片先縮，不然一頁就好幾十 MB */
  if (!inl.has(url)) inl.set(url, (async () => { const b = await (await fetch(url)).blob(); if (/svg/.test(b.type)) return toUrl(b); let i; try { i = await loadImg(url); } catch (e) { miss('圖片'); return 'data:,'; }
    const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)); if (k === 1 && b.size < 6e5) return toUrl(b); const c = canvas(i.naturalWidth * k, i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return toUrl(/jpe?g/.test(b.type) ? await blobOf(c, 'image/jpeg', .9) : await blobOf(c, 'image/png')); })());
  return inl.get(url);
}
async function selfContain(live, copy) {
  const a = [live, ...live.querySelectorAll('*')], b = [copy, ...copy.querySelectorAll('*')];
  for (let i = 0; i < b.length; i++) { const e = b[i], n = e.localName;
    if (n === 'canvas') { const g = a[i], im = D.createElement('img'); im.style.cssText = e.style.cssText; im.width = g.clientWidth || g.width; im.height = g.clientHeight || g.height; try { im.src = g.toDataURL(); } catch (x) {} e.replaceWith(im); continue; }
    if (n === 'video' || n === 'audio' || n === 'iframe' || n === 'script') { const p = e.getAttribute('poster'); if (p) { const im = D.createElement('img'); im.style.cssText = e.style.cssText; im.src = /^blob:/.test(p) ? await inline(p, 1800) : p; e.replaceWith(im); } else e.remove(); continue; }
    for (const k of ['src', 'href', 'xlink:href']) { const v = e.getAttribute(k); if (v && /^blob:/.test(v)) e.setAttribute(k, await inline(v, 1800)); else if (v && /^https?:/.test(v) && n !== 'a') e.removeAttribute(k); }
    const s = e.getAttribute('style'); if (s && s.includes('blob:')) { let o = s; for (const m of s.match(/blob:[^"')\s]+/g)) o = o.replace(m, await inline(m, 1800)); e.setAttribute('style', o); } }
}
async function paint(copy, css, w, h, scale, type) {
  const x = new XMLSerializer().serializeToString(copy).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&#x?(?:0?[0-8bcef]|1[0-9a-f]);/gi, '');
  const s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w * scale + '" height="' + h * scale + '" viewBox="0 0 ' + w + ' ' + h + '"><foreignObject x="0" y="0" width="' + w + '" height="' + h + '"><div xmlns="http://www.w3.org/1999/xhtml"><style>' + css.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</style>' + x + '</div></foreignObject></svg>';
  const i = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)), c = canvas(w * scale, h * scale), g = c.getContext('2d'), jpg = type !== 'image/png';
  for (let k = 0; k < (apple ? 3 : 1); k++) { if (k) await rest(60 * k); if (jpg) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } else g.clearRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); }   /* Safari 第一次畫常常還沒有裡面的圖 */
  const b = await blobOf(c, type || 'image/jpeg', .92); b.pw = c.width; b.ph = c.height; c.width = c.height = 1; return b;
}
const shoot = async (copy, css, w, h, scale) => { const b = await paint(copy, css, w, h, scale); send({ t: 'page', blob: b, w, h, pw: b.pw, ph: b.ph }); };

/* ---------- Word 裡用形狀畫的圖、圖表、SmartArt ----------
   套件不會畫；但它們的寫法跟 PPT 一模一樣 → 包成只有一頁的 PPT 給畫投影片的程式畫，再當成圖片放回原位 */
const NA = 'http://schemas.openxmlformats.org/drawingml/2006/main', NR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', NP = 'http://schemas.openxmlformats.org/presentationml/2006/main', NWP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', RT = NR, PAD = 38100;
const NSS = 'xmlns:a="' + NA + '" xmlns:r="' + NR + '" xmlns:p="' + NP + '"', esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), XH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const inner = e => e ? [...e.childNodes].map(c => new XMLSerializer().serializeToString(c)).join('') : '', any = (e, n) => [...e.getElementsByTagName('*')].filter(x => x.localName === n), child = (e, n) => e && [...e.children].find(x => x.localName === n);
const relList = L => XH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + L.map(([i, t, g]) => '<Relationship Id="' + i + '" Type="' + RT + '/' + t + '" Target="' + g + '"/>').join('') + '</Relationships>';
function words(tx, white) {   /* 形狀裡的字：Word 的段落改寫成 PPT 的段落 */
  const P = any(tx, 'p').filter(p => p.namespaceURI === WN); return P.map(p => { const jc = at(kid(kid(p, 'pPr'), 'jc'), 'val'), al = { center: 'ctr', right: 'r', end: 'r', both: 'just' }[jc] || 'l';
    return '<a:p><a:pPr algn="' + al + '"/>' + any(p, 'r').filter(r => r.namespaceURI === WN || /officeDocument\/2006\/math/.test(r.namespaceURI)).map(r => { const t = any(r, 't').map(x => x.textContent).join(''), rp = kid(r, 'rPr'), z = at(kid(rp, 'sz'), 'val') || 24, c = at(kid(rp, 'color'), 'val'), va = at(kid(rp, 'vertAlign'), 'val'); return t ? '<a:r><a:rPr sz="' + z * 50 + '"' + (yes(kid(rp, 'b')) ? ' b="1"' : '') + (yes(kid(rp, 'i')) ? ' i="1"' : '') + (va === 'subscript' ? ' baseline="-25000"' : va === 'superscript' ? ' baseline="30000"' : '') + '>' + (/^[0-9a-f]{6}$/i.test(c || '') ? '<a:solidFill><a:srgbClr val="' + c + '"/></a:solidFill>' : white ? '' : '<a:solidFill><a:srgbClr val="000000"/></a:solidFill>') + '</a:rPr><a:t>' + esc(t) + '</a:t></a:r>' : ''; }).join('') + '</a:p>'; }).join('');
}
let sid = 10; const nv = k => '<p:nv' + k + 'Pr><p:cNvPr id="' + ++sid + '" name="s"/><p:cNv' + k + 'Pr/><p:nvPr/></p:nv' + k + 'Pr>';
function shape(e) {
  const n = e.localName;
  if (n === 'wsp') { const st = child(e, 'style'), tx = child(e, 'txbx'), bp = child(e, 'bodyPr'), w = tx ? words(tx, !!st) : ''; return '<p:sp>' + nv('Sp') + '<p:spPr>' + inner(child(e, 'spPr')) + '</p:spPr>' + (st ? '<p:style>' + inner(st) + '</p:style>' : '') + '<p:txBody><a:bodyPr' + (bp ? [...bp.attributes].filter(a => !/:/.test(a.name)).map(a => ' ' + a.name + '="' + esc(a.value) + '"').join('') : '') + '/><a:lstStyle/>' + (w || '<a:p/>') + '</p:txBody></p:sp>'; }
  if (n === 'pic') return '<p:pic>' + nv('Pic') + '<p:blipFill>' + inner(child(e, 'blipFill')) + '</p:blipFill><p:spPr>' + inner(child(e, 'spPr')) + '</p:spPr></p:pic>';
  if (n === 'wgp' || n === 'grpSp') return '<p:grpSp>' + nv('GrpSp') + '<p:grpSpPr>' + inner(child(e, 'grpSpPr')) + '</p:grpSpPr>' + [...e.children].map(shape).join('') + '</p:grpSp>';
  if (n === 'wpc') return [...e.children].map(shape).join('');
  return '';
}
async function drawings(zip) {
  let no = 0; const theme = zip.file('word/theme/theme1.xml'), thx = theme ? await theme.async('string') : null;
  for (const part of Object.keys(zip.files).filter(n => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n))) {
    const src = await zip.file(part).async('string'); if (!/drawingml\/2006\/(chart|diagram)"|wordprocessing(Shape|Group|Canvas)"/.test(src)) continue;
    const d = new DOMParser().parseFromString(src, 'application/xml'), rp = 'word/_rels/' + part.slice(5) + '.rels', rf = zip.file(rp), rd = new DOMParser().parseFromString(rf ? await rf.async('string') : relList([]), 'application/xml'), rel = id => [...rd.getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === id); let hit = 0;
    for (const dr of [...d.getElementsByTagNameNS(WN, 'drawing')]) {
      if (!d.documentElement.contains(dr) || dr.closest('txbxContent')) continue; const wrap = dr.firstElementChild, gd = any(dr, 'graphicData')[0], what = gd && gd.firstElementChild, ac = dr.parentNode.localName === 'Choice' ? dr.parentNode.parentNode : null; if (!what || what.localName === 'pic') continue;
      const box = what.localName === 'wsp' && child(what, 'txbx'), geo = box && any(child(what, 'spPr'), 'prstGeom')[0]; if (box && ac && child(ac, 'Fallback') && geo && geo.getAttribute('prst') === 'rect' && any(box, 'p').length && (any(box, 'drawing').length || any(box, 'tbl').length || any(box, 'oMath').length || !child(what, 'style'))) continue;   /* 純文字方塊：走原本的路，表格、公式都在 */
      const ex = child(wrap, 'extent'), cx = +ex.getAttribute('cx'), cy = +ex.getAttribute('cy'), chart = what.localName === 'chart', dgm = what.localName === 'relIds'; if (!cx && !cy) continue;
      try {
        const z = new JSZip(), rels = [['rIdL', 'slideLayout', '../slideLayouts/slideLayout1.xml']], W = cx + 2 * PAD, H = cy + 2 * PAD, xf = '<a:off x="' + PAD + '" y="' + PAD + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/>'; let body;
        for (const f of Object.keys(zip.files)) if (/^word\/(media|charts|embeddings|diagrams)\//.test(f) && !zip.files[f].dir && (chart ? /charts|embed/.test(f) : dgm ? /diagrams|media/.test(f) : /media/.test(f))) z.file(f.replace(/^word/, 'ppt'), await zip.file(f).async('uint8array'));
        const use = id => { const r = rel(id); if (r) rels.push([id, r.getAttribute('Type').split('/').pop(), '../' + r.getAttribute('Target').replace(/^\/?word\//, '')]); };
        if (chart || dgm) { for (const a of what.attributes) if (a.namespaceURI === NR) use(a.value); if (dgm) { const m = Object.keys(z.files).filter(f => /diagrams\/drawing\d*\.xml$/.test(f)); for (const r of rd.getElementsByTagName('Relationship')) if (/diagramDrawing/.test(r.getAttribute('Type')) && m.length) rels.push([r.getAttribute('Id'), 'X', '../' + r.getAttribute('Target')]); }
          body = '<p:graphicFrame>' + nv('GraphicFrame') + '<p:xfrm>' + xf + '</p:xfrm><a:graphic>' + new XMLSerializer().serializeToString(gd) + '</a:graphic></p:graphicFrame>'; }
        else { for (const b of any(what, 'blip')) use(b.getAttributeNS(NR, 'embed')); body = '<p:grpSp>' + nv('GrpSp') + '<p:grpSpPr><a:xfrm>' + xf + '<a:chOff x="0" y="0"/><a:chExt cx="' + cx + '" cy="' + cy + '"/></a:xfrm></p:grpSpPr>' + shape(what) + '</p:grpSp>'; }
        const tree = b => '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' + b + '</p:spTree></p:cSld>', map = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
        const OV = [['presentation.xml', 'presentation.main'], ['slides/slide1.xml', 'slide'], ['slideLayouts/slideLayout1.xml', 'slideLayout'], ['slideMasters/slideMaster1.xml', 'slideMaster']], CT = 'application/vnd.openxmlformats-officedocument.';
        z.file('[Content_Types].xml', XH + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' + OV.map(o => '<Override PartName="/ppt/' + o[0] + '" ContentType="' + CT + 'presentationml.' + o[1] + '+xml"/>').join('') + '</Types>');
        z.file('_rels/.rels', relList([['rId1', 'officeDocument', 'ppt/presentation.xml']])); z.file('ppt/presentation.xml', XH + '<p:presentation ' + NSS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="' + W + '" cy="' + H + '"/></p:presentation>');
        z.file('ppt/_rels/presentation.xml.rels', relList([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ['rId2', 'slide', 'slides/slide1.xml'], ['rId3', 'theme', 'theme/theme1.xml']])); z.file('ppt/slides/slide1.xml', XH + '<p:sld ' + NSS + '>' + tree(body) + '</p:sld>'); z.file('ppt/slides/_rels/slide1.xml.rels', relList(rels).replace(/Type="[^"]*\/X"/g, 'Type="http://schemas.microsoft.com/office/2007/relationships/diagramDrawing"'));
        z.file('ppt/slideLayouts/slideLayout1.xml', XH + '<p:sldLayout ' + NSS + '>' + tree('') + '</p:sldLayout>'); z.file('ppt/slideLayouts/_rels/slideLayout1.xml.rels', relList([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]));
        z.file('ppt/slideMasters/slideMaster1.xml', XH + '<p:sldMaster ' + NSS + '>' + tree('') + map + '</p:sldMaster>'); z.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', relList([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']])); if (thx) z.file('ppt/theme/theme1.xml', thx);
        let png = null; await deck(await z.generateAsync({ type: 'arraybuffer' }), async (copy, css, w, h) => { png = await paint(copy, css, w, h, Math.min(3, 2400 / Math.max(w, h)), 'image/png'); }); if (!png) throw new Error('空的');
        const id = 'rIdOf' + ++no; zip.file('word/media/of' + no + '.png', png); const r = rd.createElementNS('http://schemas.openxmlformats.org/package/2006/relationships', 'Relationship'); r.setAttribute('Id', id); r.setAttribute('Type', RT + '/image'); r.setAttribute('Target', 'media/of' + no + '.png'); rd.documentElement.append(r);
        ex.setAttribute('cx', W); ex.setAttribute('cy', H); for (const o of any(wrap, 'posOffset')) o.textContent = +o.textContent - PAD; gd.setAttribute('uri', 'http://schemas.openxmlformats.org/drawingml/2006/picture');
        const pic = new DOMParser().parseFromString('<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" ' + NSS + '><pic:nvPicPr><pic:cNvPr id="0" name="x"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + W + '" cy="' + H + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>', 'application/xml');
        what.replaceWith(d.importNode(pic.documentElement, true)); if (ac) ac.replaceWith(dr); hit++;
      } catch (e) { console.warn(e); miss(chart ? '圖表' : dgm ? 'SmartArt' : '圖形'); }
    }
    if (hit) { zip.file(part, new XMLSerializer().serializeToString(d)); zip.file(rp, new XMLSerializer().serializeToString(rd)); }
  }
}
/* 文字方塊的底色、框線寫在屬性裡，套件沒看 → 併進樣式 */
function boxes(d) { for (const e of [...d.getElementsByTagNameNS('urn:schemas-microsoft-com:vml', '*')]) { if (!/^(shape|rect|roundrect)$/.test(e.localName) || !child(e, 'textbox')) continue; const g = n => (e.getAttribute(n) || '').split(' ')[0], off = v => /^(f|false|0)$/i.test(v), f = child(e, 'fill'), l = child(e, 'stroke'); let c = e.getAttribute('style') || '';
    if (!off(g('filled')) && !(f && f.getAttribute('opacity') === '0')) c += ';background:' + (g('fillcolor') || '#fff'); if (!off(g('stroked'))) c += ';border:' + (g('strokeweight') || '.75pt') + ' ' + (l && /dash|dot/i.test(l.getAttribute('dashstyle') || '') ? 'dashed' : 'solid') + ' ' + (g('strokecolor') || '#000') + ';box-sizing:border-box'; e.setAttribute('style', c); if (e.localName !== 'shape') { const n = d.createElementNS(e.namespaceURI, 'v:shape'); n.setAttribute('style', c); n.append(...e.childNodes); e.replaceWith(n); } } }

/* ---------- Word ---------- */
/* 排好字以後再補的：行高（中文字型比英文高；有版面格線就對齊格線）、項目符號後面的空格、表格隔行上色 */
const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
function tidy(root) {
  const todo = []; for (const p of root.querySelectorAll('p')) { const c = getComputedStyle(p), fs = px(c.fontSize), lh = px(c.lineHeight), art = p.closest('article'), grid = art ? +art.dataset.grid : 0, zh = CJK.test(p.textContent), ti = px(c.textIndent); let big = fs; for (const s of p.querySelectorAll('span')) if (s.firstChild && s.firstChild.nodeType === 3) big = Math.max(big, px(getComputedStyle(s).fontSize)); if (!p.textContent.trim()) big = fs;
    const hard = lh && Math.abs(px(c.minHeight) - lh) < .1 && lh !== fs, k = lh ? lh / fs / 1.2 : 1; let h = 0; if (!hard) h = grid > 4 && !p.closest('table') && k < 4 ? Math.ceil(big * 1.25 / grid - .01) * grid * k : big * (zh ? 1.3 : 1.2) * k; todo.push([p, h, ti < -1 && /docx-num-/.test(p.className) ? -ti : 0]); }
  for (const [p, h, hang] of todo) { if (h) p.style.lineHeight = h.toFixed(2) + 'px'; if (hang) { p.classList.add('ofH'); p.style.setProperty('--hang', hang + 'px'); } }
  for (const v of root.querySelectorAll('span>div>svg')) { const p = v.closest('p'); if (v.style.position === 'absolute') { if (p) p.style.position = 'relative'; v.style.left = v.style.top = '0'; v.style.zIndex = Math.sign(px(v.style.zIndex)) || 0; } else { v.parentNode.style.display = 'inline-block'; v.parentNode.style.verticalAlign = 'middle'; v.style.display = 'block'; } }
  for (const t of root.querySelectorAll('table')) { const R = [...t.rows], f = t.classList.contains('first-row'), l = t.classList.contains('last-row'), fc = t.classList.contains('first-col'), lc = t.classList.contains('last-col'); R.forEach((r, i) => { const top = f && !i, end = l && i === R.length - 1; if (top) r.classList.add('first-row'); else if (end) r.classList.add('last-row'); else if (!/(odd|even)-row/.test(r.className)) r.classList.add((i - (f ? 1 : 0)) % 2 ? 'even-row' : 'odd-row');
      const C = [...r.cells]; let k = 0; C.forEach((c, j) => { if (fc && !j) c.classList.add('first-col'); else if (lc && j === C.length - 1) c.classList.add('last-col'); else if (!top && !/(odd|even)-col/.test(c.className)) c.classList.add(k++ % 2 ? 'even-col' : 'odd-col'); }); }); }
}
async function word(zip, scale) {
  let saved = false;
  await metafiles(zip, 'word'); await drawings(zip);
  await edit(zip, /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/, x => { if (/<w:lastRenderedPageBreak/.test(x)) saved = true; return x.replace(/<(\/?)w:object\b/g, '<$1w:pict'); });
  const sty = new Map(), before = new Set(); await edit(zip, /^word\/styles\.xml$/, x => { dom(x, d => { for (const s of d.getElementsByTagNameNS(WN, 'style')) sty.set(at(s, 'styleId'), s); }); return x; }); for (const id of sty.keys()) if (yes(chain(sty, id, s => kid(kid(s, 'pPr'), 'pageBreakBefore')))) before.add(id);
  await edit(zip, /^word\/(document|header\d*|footer\d*|footnotes|endnotes|numbering)\.xml$/, (x, n) => dom(x, d => { symbols(d); boxes(d); normal(d, sty); snug(d, sty); if (/document/.test(n)) { heads(d); breaks(d, before); } }));
  await edit(zip, /^word\/(header|footer)\d*\.xml$/, pageFields);
  const opt = { ignoreLastRenderedPageBreak: false, useBase64URL: false, renderAltChunks: false, inWrapper: true, experimental: false };
  const doc = await docx.parseAsync(await zip.generateAsync({ type: 'arraybuffer' }), opt), nodes = await docx.renderDocument(doc, opt), st = el('div'), root = el('div', 'position:absolute;left:0;top:0'); D.body.append(st, root);
  for (const n of nodes) (n.nodeName === 'STYLE' ? st : root).append(n);
  st.append(el('style', '', '.docx-wrapper{background:none!important;padding:0!important;display:block!important}.docx-wrapper>section.docx{box-shadow:none!important;margin:0!important}'
    + '.ofF{column-fill:auto;height:100%}.ofF>article{margin:0!important}.docx img,.docx svg{max-width:100%}.docx tr{break-inside:avoid}.docx p.ofC{text-indent:0!important;margin-top:0!important}.docx p.ofC::before{content:none!important;counter-increment:none!important}.docx p.ofH::before{display:inline-block;min-width:var(--hang);text-indent:0;white-space:nowrap}.docx span>math{display:block math;math-style:normal;margin:0 auto}' + [...sty.keys()].filter(id => yes(chain(sty, id, s => kid(kid(s, 'pPr'), 'keepNext')))).map(id => '.docx_' + CSS.escape(id.replace(/[ .]+/g, '-').replace(/[&]+/g, 'and').toLowerCase()) + '{break-after:avoid}').join('') + '.docx foreignObject>p{padding-left:5pt;padding-right:5pt}.docx footer{display:flex;flex-direction:column;justify-content:flex-end}.ofS{position:absolute;visibility:hidden;width:0;height:0;overflow:hidden}'));
  await Promise.all([...root.querySelectorAll('img')].map(i => i.decode ? i.decode().catch(() => {}) : 0)); if (D.fonts) await D.fonts.ready;
  const wrap = root.querySelector('.docx-wrapper'), jobs = [], numbered = e => (e.matches('[class*="docx-num-"]') ? [e] : []).concat([...e.querySelectorAll('[class*="docx-num-"]')]), prior = [];
  tidy(wrap);
  const secs = [...wrap.children].filter(e => e.localName === 'section');
  for (const s of secs) {
    const W = px(s.style.width) ? s.getBoundingClientRect().width : 794, cs = getComputedStyle(s), H = px(cs.minHeight) || W * 1.414, arts = [...s.children].filter(e => /^(article|ol)$/.test(e.localName)), hd = s.querySelector(':scope>header'), ft = s.querySelector(':scope>footer');
    const mid = el('div', 'flex:1 1 0;min-height:0;position:relative'), F = el('div'); F.className = 'ofF'; s.style.height = H + 'px'; s.style.minHeight = '0'; s.insertBefore(mid, arts[0] || ft); const w = W - px(cs.paddingLeft) - px(cs.paddingRight);
    F.append(...arts); mid.append(F); F.style.columnWidth = w + 'px'; F.style.columnGap = GAP + 'px'; F.style.width = w + 'px';
    const h = mid.clientHeight, step = w + GAP; F.style.height = h + 'px'; for (const i of F.querySelectorAll('img,svg')) i.style.maxHeight = h + 'px';
    arts.forEach((a, i) => { if (a.style.columnCount > 1 && i === arts.length - 1) a.style.columnFill = 'auto'; });
    const count = () => Math.max(1, Math.round((F.scrollWidth + GAP) / step)), blocks = () => arts.flatMap(a => a.localName === 'ol' || a.style.columnCount > 1 ? [a] : [...a.children]), fx = () => F.getBoundingClientRect();
    /* Word 存檔時記了每一頁停在哪裡。字型不一樣會多出一兩行掉到下一頁 → 縮一點點放回同一頁，頁數才會跟原本一樣 */
    let n = count(); F.dataset.z = 1;
    if (saved && n > 1) { const B = blocks(), R = [...B[B.length - 1].getClientRects()].pop(); if (R && R.bottom - fx().top < h * .3) for (const z of [.98, .95, .92, .88]) { F.style.zoom = z; F.style.width = w / z + 'px'; F.style.columnWidth = w / z + 'px'; F.style.columnGap = GAP / z + 'px'; F.style.height = h / z + 'px'; const m = Math.max(1, Math.round((F.scrollWidth + GAP / z) / (step / z))); if (m < n) { n = m; F.dataset.z = z; break; } }
      if (F.dataset.z === '1') { F.style.zoom = ''; F.style.width = F.style.columnWidth = w + 'px'; F.style.columnGap = GAP + 'px'; F.style.height = h + 'px'; } }
    const z = +F.dataset.z, x0 = fx(), B = blocks().map(b => { const r = [...b.getClientRects()].filter(q => q.width || q.height); return r.length ? { b, c0: Math.round((r[0].left - x0.left - 0) / step - .3), c1: Math.max(...r.map(q => Math.round((q.left - x0.left) / step - .3))), y: r[0].top - x0.top } : { b, c0: -1, c1: -1, y: 0 }; });
    let last = 0; for (const q of B) { if (q.c0 < 0) q.c0 = q.c1 = last; last = Math.max(last, q.c1); }
    if (!s.textContent.trim() && !s.querySelector('img,svg,table') && secs.length > 1 && s === secs[secs.length - 1]) continue;
    for (let p = 0; p < n; p++) jobs.push({ s, F, arts, B, p, W, H, h, step, z, hd, ft, stubs: prior.length }); for (const q of B) { q.at = prior.length; prior.push(...numbered(q.b)); }
  }
  send({ t: 'total', n: jobs.length }); const css = [...st.querySelectorAll('style')].map(x => x.textContent).join('\n');
  for (let i = 0; i < jobs.length; i++) {
    const { s, F, B, p, W, H, step, z } = jobs[i], a = B.findIndex(q => q.c1 >= p), to = Math.min(B.length, B.findLastIndex(q => q.c0 <= p) + 3), pick = a < 0 ? [] : B.slice(a, to), box = F.cloneNode(false), stub = el('div'); stub.className = 'ofS';
    for (const q of prior.slice(0, pick.length ? pick[0].at : 0)) stub.append(q.cloneNode(false));
    let host = null, from = null; pick.forEach((q, k) => { const par = q.b.parentNode, whole = par === F, c = q.b.cloneNode(true); if (!k) { const sp = el('div', 'height:' + Math.max(0, q.y / z) + 'px;margin:0;display:flow-root'); c.style.marginTop = '0'; if (whole) box.append(sp); else { host = par.cloneNode(false); from = par; box.append(host); host.append(sp); } }
      if (whole) return box.append(c); if (from !== par) { host = par.cloneNode(false); from = par; box.append(host); } host.append(c); });
    const live = s.cloneNode(false), mid = el('div', 'flex:1 1 0;min-height:0;position:relative', box); box.style.transform = 'translateX(' + -(p - (pick.length ? pick[0].c0 : p)) * step / z + 'px)'; live.style.margin = '0';
    if (jobs[i].hd) live.append(jobs[i].hd.cloneNode(true)); live.append(mid); if (jobs[i].ft) live.append(jobs[i].ft.cloneNode(true));
    const tw = D.createTreeWalker(live, 4); for (let t; (t = tw.nextNode());) if (/[\uE0A1\uE0A2]/.test(t.data)) t.data = t.data.replace(/\uE0A1/g, i + 1).replace(/\uE0A2/g, jobs.length);
    const out = wrap.cloneNode(false); out.append(stub, live); await selfContain(out, out); await shoot(out, css, W, H, scale);
  }
}

/* ---------- PPT ---------- */
async function deck(buf, each, total) {
  const P = buildPresentation(await parseZip(buf, RECOMMENDED_ZIP_LIMITS)), cache = new Map(), S = P.slides, css = [...D.head.querySelectorAll('style')].map(x => x.textContent).join('\n'); if (total) total(S.length);
  for (const s of S) {
    const ch = new Set(), h = renderSlide(P, s, { externalMedia: 'block', mediaUrlCache: cache, pdfjs: false, chartInstances: ch, onNodeError: (id, e) => { console.warn(e); miss('圖形'); } }), e = h.element; e.style.margin = '0'; const box = el('div', 'position:absolute;left:0;top:0', e); D.body.append(box);
    await h.ready.catch(() => {}); await Promise.all([...e.querySelectorAll('img')].map(i => i.decode().catch(() => {}))); if (D.fonts) await D.fonts.ready;
    for (const c of ch) { c.setOption({ animation: false }); c.resize({ animation: { duration: 0 } }); try { c.getZr().flush(); } catch (x) {} }
    const copy = e.cloneNode(true); await selfContain(e, copy); await each(copy, css, P.width || e.offsetWidth, P.height || e.offsetHeight); h.dispose(); box.remove();
  }
  for (const u of cache.values()) URL.revokeObjectURL(u); inl.clear();
}
async function slides(zip, scale) {
  await metafiles(zip, 'ppt'); await deck(await zip.generateAsync({ type: 'arraybuffer' }), (copy, css, w, h) => shoot(copy, css, w, h, scale * 794 / w * Math.max(1, Math.min(1.42, w / h))), n => send({ t: 'total', n }));
}

addEventListener('message', async m => {
  if (m.source !== parent || !m.data || !m.data.buf) return; const { buf, kind, scale } = m.data;
  try {
    let zip; try { zip = await JSZip.loadAsync(buf); } catch (e) { const u = new Uint8Array(buf, 0, 4); return send({ t: 'err', code: u[0] === 0xd0 && u[1] === 0xcf ? 'lock' : 'bad' }); }   /* 有密碼的 docx 外面包的是舊格式 */
    if (!zip.file(kind === 'word' ? 'word/document.xml' : 'ppt/presentation.xml')) return send({ t: 'err', code: 'bad' });
    let big = 0; for (const n in zip.files) big += (zip.files[n]._data && zip.files[n]._data.uncompressedSize) || 0; if (big > 8e8) return send({ t: 'err', code: 'big' });
    await (kind === 'word' ? word : slides)(zip, scale || 2); send({ t: 'end', warn });
  } catch (e) { console.error(e); send({ t: 'err', code: 'fail', msg: String(e && e.stack || e).slice(0, 600) }); }
});
send({ t: 'ready' });
