
/* 一鍵匯入專案（12/27 Richard：一個連接鈕，找到別的筆記 App 匯出的資料夾、整個搬進來、之後自己同步）。說明在 app/move.md。
   畫面上不出現任何 App 的名字（他 12/27 22:50 說的）：用看得出來的樣子描述，圖自己畫。名字只留在註解和比對檔名的地方。
   只讀不寫：來源那邊的檔案絕對不動。三種來源：自己選的檔案（可多選、可以是壓縮檔）、裝置上的資料夾、Google 雲端硬碟裡 Goodnotes／Notability 自動備份的資料夾。
   PDF 進來跟原本一樣，可以直接在上面寫；三星筆記的 .sdocx 連筆跡都可以再改，
   讀它的程式（window.__ntSdocx）只放在他自己用的版本，上架版用 MOVE_RAW=0 建，只收 PDF。 */
(function () {
  'use strict';
  const D = document, FA = () => window.__ntFilesApi, wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = () => { try { const f = parent !== window && parent.document.getElementById('fT'); return f && f.contentWindow; } catch (e) { return null; } };
  const drv = () => { try { return T().__mixDrive; } catch (e) { return null; } };
  const APPS = {
    gn: { drive: /^good ?notes/i, n: '上方一排工具，有分頁標籤' }, nb: { drive: /^notability/i, n: '一條長長往下捲的紙' }, sn: { n: '平板內建的筆記（安卓）' }, on: { n: '左邊一排分頁，紙沒有邊界' }, an: { n: '平板內建的筆記（iPad）' }, any: { n: '' } };   /* any：一鍵那顆，不知道是哪個 App */
  const BOX = '匯入的筆記', NAME = '一鍵匯入專案', look = a => { try { return window.__ntStyle(ORG[a]).look || APPS[a].n; } catch (e) { return APPS[a].n; } };   /* 描述和手勢設定共用一份（app/opstyle.js） */
  const RAW = { goodnotes: 'gn', note: 'nb', ntb: 'nb', one: 'on', onepkg: 'on' }, raw = !!window.__ntSdocx; if (!raw) RAW.sdocx = 'sn';
  const ORG = { gn: 'goodnotes', nb: 'notability', sn: 'samsung', on: 'onenote', an: 'apple' };   /* 手勢層（app/gest.js）讀 nt_from，照原本那個 App 的習慣 */
  const PIC = /\.(png|jpe?g|webp|gif|heic)$/i, ext = n => (/\.([a-z0-9]+)$/i.exec(n) || ['', ''])[1].toLowerCase(), base = p => p.split('/').pop(), dirOf = p => p.split('/').slice(0, -1).join('/');

  /* ---------- 記帳：哪一份搬過了、變成哪一本 ---------- */
  const store = (mode, f) => new Promise((res, rej) => { const r = indexedDB.open('nt_move', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => rej(r.error);
    r.onsuccess = () => { const d = r.result, t = d.transaction('k', mode), q = f(t.objectStore('k')); t.oncomplete = () => { d.close(); res(q.result); }; t.onabort = t.onerror = () => { d.close(); rej(t.error); }; }; });
  const get = k => store('readonly', s => s.get(k)), put = (k, v) => store('readwrite', s => s.put(v, k));
  let led = null, src = null, old = null;
  const load = async () => { if (led) return; const [a, b, c] = [await get('led'), await get('src'), await get('old')]; if (led) return; src = b || []; old = c || []; led = a || {}; };

  /* ---------- 壓縮檔：只讀目錄，要哪個檔才解哪個，幾 GB 的備份也不會整包讀進記憶體 ---------- */
  const u8 = async b => new Uint8Array(await b.arrayBuffer());
  const text = (b, utf) => { if (utf) return new TextDecoder().decode(b); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('big5').decode(b); } };
  async function zipList(blob) {
    const at = Math.max(0, blob.size - 65557), tail = await u8(blob.slice(at)), v = new DataView(tail.buffer); let i = tail.length - 22; while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) throw new Error('壓縮檔不完整'); let n = v.getUint16(i + 10, true), size = v.getUint32(i + 12, true), off = v.getUint32(i + 16, true);
    if ((n === 0xffff || size === 0xffffffff || off === 0xffffffff) && i >= 20 && v.getUint32(i - 20, true) === 0x07064b50) { const o = Number(v.getBigUint64(i - 12, true)), z = new DataView((await u8(blob.slice(o, o + 56))).buffer); n = Number(z.getBigUint64(32, true)); size = Number(z.getBigUint64(40, true)); off = Number(z.getBigUint64(48, true)); }
    const c = await u8(blob.slice(off, off + size)), d = new DataView(c.buffer), out = [];
    for (let p = 0; p + 46 <= c.length && d.getUint32(p, true) === 0x02014b50;) {
      const flag = d.getUint16(p + 8, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), dt = d.getUint16(p + 14, true), tm = d.getUint16(p + 12, true);
      const e = { name: text(c.subarray(p + 46, p + 46 + nl), flag & 2048).replace(/\\/g, '/').replace(/^\/+/, ''), m: d.getUint16(p + 10, true), crc: d.getUint32(p + 16, true), cs: d.getUint32(p + 20, true), size: d.getUint32(p + 24, true), off: d.getUint32(p + 42, true), lock: flag & 1, t: +new Date(1980 + (dt >> 9), (dt >> 5 & 15) - 1, dt & 31, tm >> 11, tm >> 5 & 63) };
      for (let q = p + 46 + nl, z = q + xl; q + 4 <= z;) { const id = d.getUint16(q, true), l = d.getUint16(q + 2, true); if (id === 1) { let r = q + 4; for (const k of ['size', 'cs', 'off']) if (e[k] === 0xffffffff) { e[k] = Number(d.getBigUint64(r, true)); r += 8; } } q += 4 + l; }
      if (!/\/$/.test(e.name)) out.push(e); p += 46 + nl + xl + d.getUint16(p + 32, true);
    }
    return out;
  }
  async function zipRead(blob, e) {
    if (e.lock) throw new Error('有密碼'); const h = new DataView((await u8(blob.slice(e.off, e.off + 30))).buffer), s = e.off + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = blob.slice(s, s + e.cs);
    if (e.m === 0) return b; if (e.m !== 8) throw new Error('壓縮方式不支援'); return new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  }

  /* ---------- 三星筆記 .sdocx：筆跡變成我們的筆跡（可以再改、再擦），其他的（底圖 PDF、照片、打的字、圖形）畫成那一頁的底 ---------- */
  const W = 794, hex = c => '#' + c.slice(0, 3).map(x => x.toString(16).padStart(2, '0')).join(''), rid = () => 'mv' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const inkOf = (s, k, t) => { const n = s.pressures.length, hi = /Marker|Highlighter/.test(s.pen), flat = hi || s.fixedWidth, pts = []; if (!n) return null;
    for (let i = 0; i < n; i++) { const x = s.points[2 * i] * k, y = s.points[2 * i + 1] * k; if (!isFinite(x + y)) return null; pts.push({ x, y, p: flat ? .5 : Math.min(.7, Math.max(.4, s.pressures[i] || .5)) }); }
    return { id: rid(), kind: hi ? 'highlighter' : 'pen', style: { width: s.size * k * (flat ? 2 : 1), opacity: Math.max(.05, s.color[3] / 255), thinning: flat ? 0 : 1, smoothing: .5, streamline: .2, color: hex(s.color), brush: hi ? 'highlighter' : 'fountain' }, points: pts, createdAt: t }; };
  const paper = c => ({ color: c, pattern: 'blank', spacing: 28, lineColor: '#8e8e99', lineOpacity: .35, template: null, lattice: null });
  const css = c => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + c[3] / 255 + ')';
  /* 三星的一頁可以一直往下長。太長的切成一頁一頁，切在沒有字的地方 */
  const cuts = (h, boxes) => { if (h < W * 2.2) return [0, h]; const A4 = 1123, out = [0]; while (h - out[out.length - 1] > A4 * 1.25) { const a = out[out.length - 1]; let y = a + A4; for (let k = 0; k < 40; k++) { const b = boxes.find(b => b[0] < y && b[1] > y); if (!b) break; y = b[0] - 1; } if (y < a + A4 * .6) y = a + A4; out.push(y); } out.push(h); return out; };
  const old1 = [];   /* 只拿來畫底、畫完就用不到的講義檔 */
  async function sdocx(file) {
    const Z = {}; for (const e of await zipList(file)) Z[e.name] = await u8(await zipRead(file, e));
    const X = window.__ntSdocx, note = X.parseSdocx(Z), g = D.createElement('canvas').getContext('2d'); if (!note.pages.length) throw new Error('裡面沒有頁面');
    const scenes = X.buildScenes({ ...note, pages: note.pages.map(p => ({ ...p, objects: p.objects.filter(o => o.kind !== 'stroke') })) }, (s, f) => { g.font = f; return g.measureText(s).width; }), bm = new Map(), pdf = new Map(), out = [], t0 = note.modified || Date.now();
    const pic = async id => { if (!bm.has(id)) { const m = note.media.get(id); let b = null; if (m && !/\.(spi|pdf|dat)$/i.test(m.name)) try { b = await createImageBitmap(new Blob([m.bytes])); } catch (e) {} bm.set(id, b); } return bm.get(id); };
    const doc = async id => { if (!pdf.has(id)) { const m = note.media.get(id); let ps = null; if (m) try { ps = await pagesOf([new File([m.bytes], 'a.pdf', { type: 'application/pdf' })]); } catch (e) {} pdf.set(id, ps); } return pdf.get(id); };
    let used = new Set();
    for (let i = 0; i < note.pages.length; i++) {
      const p = note.pages[i], sc = scenes[i], k = W / p.width, H = p.height * k, bg = hex(sc.background), ink = p.objects.filter(o => o.kind === 'stroke').map((s, j) => inkOf(s, k, t0 + j)).filter(Boolean), one = sc.items.length === 1 && sc.items[0].kind === 'pdf' && sc.items[0];
      if (one && (one.fit || (Math.abs(one.x) < p.width * .01 && Math.abs(one.y) < p.height * .01 && Math.abs(one.w - p.width) < p.width * .02 && Math.abs(one.h - p.height) < p.height * .02))) {   /* 整頁就是一頁講義：直接用原本的 PDF，放大也清楚 */
        const q = ((await doc(one.mediaId)) || [])[one.pageIndex]; if (q && q.background && Math.abs(q.background.h / q.background.w - H / W) < .03) { used.add(one.mediaId); out.push({ id: rid(), width: W, height: Math.round(H), paper: paper('#ffffff'), strokes: ink, createdAt: new Date(t0), background: q.background }); continue; } }
      const box = ink.map(s => { let a = 1e9, b = -1e9; for (const q of s.points) { a = Math.min(a, q.y); b = Math.max(b, q.y); } return [a, b, s]; }), its = sc.items.filter(x => x.kind !== 'pdf' && x.kind !== 'shape').map(x => x.kind === 'text' ? [(x.y - x.size) * k, (x.y + x.size * .3) * k] : [x.y * k, (x.y + x.h) * k]), cs = cuts(H, box.concat(its));
      for (let c = 0; c + 1 < cs.length; c++) {
        const y0 = cs[c], h = cs[c + 1] - y0, last = c + 2 === cs.length, pg = { id: rid(), width: W, height: Math.round(h), paper: paper(bg), createdAt: new Date(t0), strokes: box.filter(b => { const m = (b[0] + b[1]) / 2; return (c === 0 || m >= y0) && (last || m < y0 + h); }).map(b => y0 ? { ...b[2], points: b[2].points.map(q => ({ ...q, y: q.y - y0 })) } : b[2]) };
        if (sc.items.length) { const cv = D.createElement('canvas'), R = 2; cv.width = W * R; cv.height = Math.round(h * R); const x = cv.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height); x.setTransform(k * R, 0, 0, k * R, 0, -y0 * R);
          for (const it of sc.items) { x.save();
            if (it.kind === 'pdf') { const q = ((await doc(it.mediaId)) || [])[it.pageIndex], b = q && await window.__hnqPageImg(q, 1800, 'image/png'); if (b) { const m = await createImageBitmap(b), r = X.placePdf(it, m.width, m.height); x.drawImage(m, r.x, r.y, r.w, r.h); m.close(); } }
            else if (it.kind === 'image') { const b = await pic(it.mediaId), q = it.crop; if (b) { if (it.angle) { x.translate(it.x + it.w / 2, it.y + it.h / 2); x.rotate(it.angle * Math.PI / 180); x.translate(-it.x - it.w / 2, -it.y - it.h / 2); } q ? x.drawImage(b, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, it.x, it.y, it.w, it.h) : x.drawImage(b, it.x, it.y, it.w, it.h); } }
            else if (it.kind === 'shape') { const q = new Path2D(it.d); if (it.fill) { x.fillStyle = css(it.fill); x.fill(q); } if (it.stroke) { x.strokeStyle = css(it.stroke); x.lineWidth = it.width; x.lineJoin = x.lineCap = 'round'; x.stroke(q); } }
            else if (it.kind === 'text') { if (it.rotate) { const [a, cx, cy] = it.rotate; x.translate(cx, cy); x.rotate(a * Math.PI / 180); x.translate(-cx, -cy); } if (it.background) { x.fillStyle = css(it.background); x.fillRect(it.x, it.y - it.size * .95, it.width, it.size * 1.25); } x.font = X.fontCss(it.size, it.bold, it.italic); x.fillStyle = css(it.color); x.fillText(it.text, it.x, it.y); const lw = Math.max(1, it.size / 14); if (it.underline) x.fillRect(it.x, it.y + it.size * .12, it.width, lw); if (it.strike) x.fillRect(it.x, it.y - it.size * .3, it.width, lw); }
            x.restore(); }
          const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', .92)); if (b) pg.background = { src: await window.__hnqSave(b, 'image/jpeg'), w: cv.width, h: cv.height }; }
        out.push(pg);
      }
    }
    for (const b of bm.values()) if (b) b.close(); for (const [id, ps] of pdf) if (ps && !used.has(id)) old1.push(...blobs(ps));
    return out;
  }

  /* ---------- 放進筆記：同一份不重複，改過的只換那幾頁，自己加寫的不動 ---------- */
  const blobs = ps => [...new Set(ps.map(p => p.background && /^(local|asset):/.test(p.background.src) && p.background.src.split('#')[0]).filter(Boolean))];
  const pagesOf = async fs => { for (let i = 0; ; i++) try { return await window.__hnqFilePages(fs); } catch (e) { if (i > 60 || !/正在匯入/.test(e.message)) throw e; await wait(500); } };
  const index = async () => { const A = window.__hnqLibApi, l = window.__hnqLib().get(); return A.key() === 'library' ? l.index : A.peek('library'); };
  /* 全部放進筆記裡的一個資料夾（12/27 Richard）。以前叫「三星的檔案」「之前的檔案」的照舊用，不改名，原本的子資料夾在裡面照樣分開。認編號不認名字，他改了名字也找得到。
     子資料夾名稱照原本的；好幾層的接起來。最外面那層如果只是「Goodnotes」「Notability」這種 App 名字就拿掉 */
  const split = (p, app) => { const a = p.normalize('NFC').split('/').filter(Boolean); a.pop(); while (a.length && /^(good ?notes( ?\d)?|notability|samsung ?notes|onenote|(auto ?|cloud )?backups?|自動備份|備份)$/i.test(a[0].trim())) a.shift(); return a.map(s => s.trim()).filter(Boolean); };
  let boxes = null;
  const folder = async a => { if (!boxes) boxes = (await get('box')) || {}; const nm = BOX, S = (await index()).subjects, f = S.find(s => s.id === boxes[a]) || S.find(s => s.name === nm); if (f) { if (boxes[a] !== f.id) { boxes[a] = f.id; await put('box', boxes); } return f.id; } const id = boxes[a] = 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), C = FA().colors;
    await window.__hnqIndex('library', ix => ix.subjects.some(s => s.name === nm) ? ix : { ...ix, subjects: ix.subjects.concat([{ id, name: nm, color: C[ix.subjects.length % C.length], paper: null, penId: null, folders: [] }]) }); await put('box', boxes); return id; };
  const hash = async f => f.size > 2e8 ? 's' + f.size : [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  const mine = (ps, L) => ps.some(p => !L.pg.includes(p.id) || (p.strokes || []).some(s => !/^mv/.test(s.id)) || Object.keys(p).some(k => !/^(id|width|height|paper|strokes|createdAt|title|background)$/.test(k) && p[k] != null && !(Array.isArray(p[k]) && !p[k].length)));
  const dates = []; let boxed = '';
  async function one(it, manual) {
    const dir = split(it.path, it.app), key = it.app + '|' + dir.concat(base(it.path)).join('/').normalize('NFC'), ix = await index(), live = id => ix.notebooks.some(n => n.id === id && !n.trashedAt); let L = led[key];
    if (L && !live(L.nb)) { if (!manual) return 'same'; L = null; }   /* 自己丟掉的，同步不會再放回來；自己再選一次檔案才會 */
    if (L && L.s === it.s) return 'same';
    const fs = await it.get(), h = (await Promise.all(fs.map(hash))).join('.');
    if (L && L.h === h) { L.s = it.s; return 'same'; }
    const twin = !L && Object.values(led).find(x => x.h === h && x.nt === it.title && live(x.nb)); if (twin) { led[key] = { ...twin, s: it.s }; await put('led', led); return 'same'; }
    const pages = ext(fs[0].name) === 'sdocx' ? await sdocx(fs[0]) : await pagesOf(fs); if (!pages.length) throw new Error('裡面沒有頁面');
    const rec = nb => ({ s: it.s, h, nb, nt: it.title, pg: pages.map(p => p.id) });
    let how = 'new';
    if (L) {
      const cur = (await window.__hnqLoadNb(L.nb)) || [], my = mine(cur, L);
      /* 自己在上面寫過、那邊的頁數又變了：對不準哪一頁是哪一頁，硬換會讓字跑到別頁 → 另外放一本新的，舊的留著 */
      if (!my || pages.length === L.pg.length) {
        const was = blobs(cur.filter(p => L.pg.includes(p.id))), pg = L.pg.slice();
        await window.__hnqEdit(L.nb, 'library', O => { const by = {}; pages.forEach((p, i) => { if (L.pg[i]) by[L.pg[i]] = p; }); const out = O.map(p => { const n = by[p.id]; return n ? { ...p, width: n.width, height: n.height, paper: n.paper, background: n.background, strokes: n.strokes.concat((p.strokes || []).filter(s => !/^mv/.test(s.id))) } : p; }).filter(p => my || !L.pg.includes(p.id) || by[p.id]);
          if (pages.length > L.pg.length) { const add = pages.slice(L.pg.length), at = out.map(p => L.pg.includes(p.id)).lastIndexOf(true) + 1; out.splice(at || out.length, 0, ...add); add.forEach(p => pg.push(p.id)); } return out; });
        led[key] = { ...rec(L.nb), pg: pg.slice(0, pages.length) }; old.push(...was); dates.push([L.nb, it.t]); how = 'upd';
      } else { L = null; how = 'new'; }
    }
    if (!L) { const box = await folder(it.app), nb = await window.__hnqAdd('library', { title: it.title, subjectId: box, pages }); led[key] = rec(nb); dates.push([nb, it.t, box, dir.join('／').slice(0, 60)]); boxed = box; }
    old.push(...old1.splice(0)); await put('led', led); await put('old', old); return how;
  }
  /* 換下來的舊講義檔：確定沒有任何一本還在用才刪（自動備份每天都會換新的 PDF，不清會一直長大） */
  const wipe = (db, st, ks) => !ks.length ? 0 : new Promise((res, rej) => { const r = indexedDB.open(db); r.onupgradeneeded = () => r.transaction.abort();   /* 沒有這個庫就算了，不可以順手開一個空的 */
    r.onerror = () => rej(r.error); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains(st)) { d.close(); return res(); } const t = d.transaction(st, 'readwrite'), s = t.objectStore(st); ks.forEach(k => s.delete(k.replace(/^\w+:/, ''))); t.oncomplete = () => { d.close(); res(); }; t.onerror = () => { d.close(); rej(t.error); }; }; });
  async function sweep() {
    if (!old.length) return; const L = window.__hnqLib().get(), use = new Set();
    for (const k of ['library', 'quiz']) { let ix = null; try { ix = window.__hnqLibApi.key() === k ? L.index : await window.__hnqLibApi.peek(k); } catch (e) { return; } if (k === 'library' && !ix) return; for (const n of (ix && ix.notebooks) || []) { let ps = null; try { ps = await window.__hnqLoadNb(n.id); } catch (e) { return; } if (!ps) return; blobs(ps).forEach(b => use.add(b)); } }
    const del = old.filter(b => !use.has(b)); await wipe('nqp-store', 'blobs', del.filter(b => b[0] === 'a')); await wipe('handwriting-notes-images', 'images', del.filter(b => b[0] === 'l'));
    old = []; await put('old', old);
  }

  /* ---------- 來源 → 一份一份的清單 ---------- */
  const item = (app, path, s, t, getf) => ({ app, path, s, t: t || Date.now(), title: base(path).replace(/\.[^.]+$/, '').trim() || '未命名', get: getf });
  const typed = (b, name) => new File([b], base(name), { type: ext(name) === 'pdf' ? 'application/pdf' : PIC.test(name) ? 'image/' + ext(name).replace('jpg', 'jpeg') : '' });
  async function unzip(app, f, pre) { const out = []; for (const e of await zipList(f)) { if (/(^|\/)(__MACOSX\/|\.)/.test(e.name)) continue; out.push(item(app, pre + e.name, 'z' + e.crc + ':' + e.size, e.t, async () => [typed(await zipRead(f, e), e.name)])); } return out; }
  /* 整理：看得懂的留下；同名的 PDF 和三星筆記只留三星筆記；同一層的照片合成一本；各家自己的格式記下來告訴他 */
  async function sort(list, pics, bad) {
    const all = []; for (const it of list) if (ext(it.path) === 'zip') { try { const z = await unzip(it.app, (await it.get())[0], dirOf(it.path) ? dirOf(it.path) + '/' : ''); for (const x of z) if (ext(x.path) === 'zip') { try { all.push(...await unzip(it.app, (await x.get())[0], dirOf(x.path) ? dirOf(x.path) + '/' : '')); } catch (e) { bad.push([x.title, e.message]); } } else all.push(x); } catch (e) { bad.push([it.title, e.message]); } } else all.push(it);
    const stem = p => p.replace(/\.[^.]+$/, '').toLowerCase(), has = x => new Set(all.filter(i => ext(i.path) === x).map(i => stem(i.path))), sd = raw ? has('sdocx') : new Set(), pd = has('pdf'), rw = {}, im = {}, out = [];
    for (const it of all) { const x = ext(it.path); if ((raw && x === 'sdocx') || (x === 'pdf' && !sd.has(stem(it.path)))) out.push(it); else if (RAW[x]) { if (!pd.has(stem(it.path))) rw[RAW[x]] = (rw[RAW[x]] || 0) + 1; } else if (pics && PIC.test(it.path)) (im[dirOf(it.path)] = im[dirOf(it.path)] || []).push(it); }
    for (const d in im) { const g = im[d].sort((a, b) => a.path.localeCompare(b.path, 'zh-TW', { numeric: true })), n = g.length > 1 ? (d ? base(d) : '照片') : g[0].title; out.push({ ...item(g[0].app, (d ? d + '/' : '') + n + '.img', g.map(x => x.s).join(), Math.max(...g.map(x => x.t)), async () => (await Promise.all(g.map(x => x.get()))).flat()), title: n }); }
    for (const k in rw) bad.push([rw[k] + ' 份專用檔', '匯出時改選 PDF', k]);
    return out;
  }
  const NM = () => { try { const n = window.NTMove || (top !== window && top.NTMove); return n && typeof n.list === 'function' ? n : null; } catch (e) { return null; } };
  const WANT = /\.(pdf|sdocx|zip|goodnotes|note|ntb|one|onepkg)$/i;
  const canDir = () => !!(NM() || window.showDirectoryPicker);
  async function pickDir(app) {
    const n = NM(); if (n) { const name = await new Promise((ok, no) => { const cb = (g, v) => g ? ok(v) : no(Object.assign(new Error(v), { name: 'AbortError' })); try { window.__ntMoveResult = cb; if (top !== window) top.__ntMoveResult = cb; } catch (e) {} n.pick(); }); return { k: 'native', app, name }; }
    const h = await window.showDirectoryPicker({ id: 'ntmove', mode: 'read', startIn: 'documents' }); return { k: 'dir', app, name: h.name, h };
  }
  async function listDir(s) {
    const out = [];
    if (s.k === 'native') { const n = NM(); if (!n) return null; const l = await n.list(); if (l == null) return null; /* iPad 外殼：資料夾被刪掉或權限沒了 → 要再連一次 */ for (const f of JSON.parse(l || '[]')) out.push(item(s.app, f.path, f.size + ':' + f.t, f.t, async () => { if (n.file) return [typed(await n.file(f.id), f.path)]; const P = []; for (let o = 0; ;) { const b = n.read(f.id, o); if (b == null || b === '!') throw new Error('讀不到'); if (!b) break; const x = atob(b), u = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); P.push(u); o += u.length; await wait(0); } return [typed(new Blob(P), f.path)]; })); return out; }
    if ((await s.h.queryPermission({ mode: 'read' })) !== 'granted') return null;
    const walk = async (d, pre, n) => { for await (const e of d.values()) { if (e.name[0] === '.' || out.length > 5000) continue; if (e.kind === 'directory') { if (n < 8) await walk(e, pre + e.name + '/', n + 1); } else if (WANT.test(e.name)) { const f = await e.getFile(); out.push(item(s.app, pre + e.name, f.size + ':' + f.lastModified, f.lastModified, async () => { const g = await e.getFile(); return [typed(g, e.name)]; })); } } };
    await walk(s.h, '', 0); return out;
  }
  /* 雲端硬碟：自己找到 Goodnotes、Notability 的備份資料夾，一層一層列出來。只讀 */
  async function listDrive(s, ask) {
    const d = drv(), A = 'https://www.googleapis.com/drive/v3/files'; let tok = await d.readToken(!!ask);
    const call = async u => { for (let i = 0; ; i++) { const r = await fetch(u, { headers: { Authorization: 'Bearer ' + tok } }); if (r.ok) return r; if (r.status === 401) { d.readOff(); throw Object.assign(new Error('要再連一次'), { again: 1 }); } if ((r.status === 403 || r.status === 429 || r.status >= 500) && i < 4) { await wait(1000 << i); continue; } throw new Error('雲端硬碟忙線（' + r.status + '）'); } };
    const ls = async q => { const out = []; let pt = ''; do { const j = await (await call(A + '?pageSize=1000&spaces=drive&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType,size,modifiedTime,md5Checksum)') + '&q=' + encodeURIComponent(q + ' and trashed=false') + (pt ? '&pageToken=' + encodeURIComponent(pt) : ''))).json(); out.push(...(j.files || [])); pt = j.nextPageToken || ''; } while (pt); return out; };
    const FOLD = 'application/vnd.google-apps.folder', top = (await ls("mimeType='" + FOLD + "' and (name contains 'Goodnotes' or name contains 'Good Notes' or name contains 'Notability')")).filter(f => APPS[s.app].drive.test(f.name)); if (!top.length) return [];
    const out = [], Q = top.map(f => ({ id: f.id, pre: '', n: 0 })), seen = new Set(Q.map(q => q.id));
    const work = async () => { for (let q; (q = Q.shift());) for (const f of await ls("'" + q.id + "' in parents")) { if (f.mimeType === FOLD) { if (q.n < 8 && !seen.has(f.id)) { seen.add(f.id); Q.push({ id: f.id, pre: q.pre + f.name.replace(/\//g, '-') + '/', n: q.n + 1 }); } } else { const nm = f.name.replace(/\//g, '-'), x = WANT.test(nm) ? nm : f.mimeType === 'application/pdf' ? nm + '.pdf' : ''; if (x && ext(x) !== 'zip') out.push(item(s.app, q.pre + x, f.md5Checksum || f.size + ':' + f.modifiedTime, Date.parse(f.modifiedTime), async () => [typed(await (await call(A + '/' + f.id + '?alt=media')).blob(), x)])); } } };
    while (Q.length) await Promise.all(Array.from({ length: Math.min(5, Q.length) }, work)); return out;
  }

  /* ---------- 一批做完 ---------- */
  let job = null, res = null, app = '', err = '';
  const ready = () => { const l = window.__hnqLib && window.__hnqLib().get(); return !!(l && l.ready && l.index && l.status !== 'loading' && window.__hnqAdd && window.__hnqLibApi && FA()); };
  const locked = f => navigator.locks ? navigator.locks.request('nt-inbox', f) : f();
  async function run(list, manual, pics) {
    if (job) return null; const J = job = { i: 0, n: 0, name: '', stop: false, quiet: !manual }, R = { app: '', neu: 0, upd: 0, same: 0, bad: [] }; paint(); let wl = null;
    try {
      await load(); for (let i = 0; i < 100 && !ready(); i++) await wait(200); const L = await sort(await list(), pics, R.bad); J.n = L.length; L.sort((a, b) => a.t - b.t); if (manual) try { wl = await navigator.wakeLock.request('screen'); } catch (e) {}
      for (const it of L) { if (J.stop) break; if (!manual) while (!calm() && !J.stop) await wait(3000); J.name = it.title; paint();
        try { const r = await locked(() => one(it, manual)); R[r === 'new' ? 'neu' : r]++; } catch (e) { console.warn('[搬過來]', it.path, e); if (e && e.again) throw e; if (/空間|quota/i.test((e && (e.name + e.message)) || '')) { R.bad.push([it.title, '裝置空間不夠']); break; } R.bad.push([it.title, e.message && /[一-龥]/.test(e.message) ? e.message : '讀不到內容']); }
        J.i++; paint(); await wait(manual ? 0 : 300); }
      if (dates.length) { const D1 = dates.splice(0), d = new Map(D1.map(x => [x[0], x])), F = {}; D1.forEach(x => { if (x[3]) (F[x[2]] = F[x[2]] || new Set()).add(x[3]); });
        await window.__hnqIndex('library', ix => ({ ...ix, subjects: ix.subjects.map(s => F[s.id] ? { ...s, folders: [...new Set([...(s.folders || []), ...F[s.id]])] } : s), notebooks: ix.notebooks.map(n => { const x = d.get(n.id); return x ? { ...n, updatedAt: new Date(x[1]), ...(x[3] ? { folder: x[3] } : {}) } : n; }) })); }
      await put('led', led); if (R.upd || old.length > 8) await locked(sweep).catch(e => console.warn('[搬過來] 清舊檔', e));
    } finally { if (wl) wl.release().catch(() => {}); job = null; }
    return R;
  }
  /* 自己同步：檔案頁開著、沒在上課才做；沒有權限就等他自己按，絕對不跳視窗 */
  const calm = () => { try { const c = T() && T().document.body.classList; if (c && c.contains('live')) return false; } catch (e) {} return D.visibilityState === 'visible' && window.__ntFiles && window.__ntFiles.shown(); };
  const lister = (s, ask) => () => s.k === 'drive' ? listDrive(s, ask) : listDir(s);
  async function sync(s, ask) {
    const save = async () => { await put('src', src); paint(); };
    try {
      if (s.k === 'dir' && ask && (await s.h.requestPermission({ mode: 'read' })) !== 'granted') throw Object.assign(new Error('要再連一次'), { again: 1 });
      let none = 0; const R = await run(async () => { const l = await lister(s, ask)(); if (!l) throw Object.assign(new Error('要再連一次'), { again: 1 }); none = !l.length; return l; }, ask, false); if (!R) return null;
      R.none = none; s.t = Date.now(); s.again = 0; await save(); if (!ask && R.neu + R.upd) FA().toast('匯入的筆記同步了 ' + (R.neu + R.upd) + ' 本'); return R;
    } catch (e) { if (e && e.again) { s.again = 1; await save(); } if (ask) throw e; console.warn('[搬過來] 同步', e); return null; }
  }
  let ticking = 0; const tick = async () => { if (ticking || job || !calm()) return; ticking = 1; try { await load(); for (const s of src) { if (Date.now() - (s.t || 0) < 6e5) continue; if (s.k === 'drive') { const d = drv(); if (!d || !d.readOk() || (!d.readLive() && !d.native)) { if (d && d.readOk() && !s.again) { s.again = 1; await put('src', src); paint(); } continue; } } await sync(s, false); } } catch (e) { console.warn('[搬過來]', e); } ticking = 0; };
  setTimeout(tick, 15000); setInterval(tick, 60000);

  /* ---------- 畫面：先問哪一個 App，再給兩三步，最後一顆鍵 ---------- */
  const svg = (p, c) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (c ? ' class="' + c + '"' : '') + '>' + p + '</svg>';
  const P = { gn: '<path d="M6 4h9l4 4v12H6z"/><path d="M9.500 15.500c1.500-4 3-4 3.200-1.500s1.800 1.500 2.800-.5"/>', nb: '<path d="M5 19l1-4L16 5l3 3L9 18z"/><path d="M13.500 7.500l3 3M13 19.500h6"/>', sn: '<rect x="5" y="3.500" width="14" height="17" rx="2.500"/><path d="M9 8h6M9 12h6M9 16h3"/>', on: '<rect x="7" y="4" width="12" height="16" rx="1.500"/><path d="M7 8H4.500M7 12H4.500M7 16H4.500M15 4v16"/>', an: '<rect x="5" y="4" width="14" height="16" rx="2.500"/><path d="M5 8.500h14M8.500 12.500h7M8.500 16h5"/>',
    menu: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>', cloud: '<path d="M7 18.500h10.500a4 4 0 0 0 .6-7.950A6 6 0 0 0 6.400 9.300 4.600 4.600 0 0 0 7 18.500z"/>', all: '<path d="M4 7l2 2 3.500-4M4 16l2 2 3.500-4M13 7.500h7M13 16.500h7"/>', out: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6.500h14V13"/>', dir: '<path d="M3.500 7.500a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>', back: '<path d="M4 12h13M12 7l5 5-5 5"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', go: '<path d="M9 5l7 7-7 7"/>' };
  /* 每個 App：way = 要做的事（圖、字）。auto 是「之後自己同步」，once 是「搬一次」 */
  const HOW = {
    gn: { auto: [['menu', '右上角選單，找到「備份」'], ['cloud', '自動備份到 Google 雲端硬碟，格式選 PDF'], ['back', '回來按「連雲端硬碟」']], once: [['all', '選取全部資料夾'], ['out', '匯出，選 PDF'], ['back', '回來選那個檔']] },
    nb: { auto: [['menu', '設定，找到「自動備份」'], ['cloud', '選 Google 雲端硬碟，格式選 PDF'], ['back', '回來按「連雲端硬碟」']], once: [['out', '分享，選 PDF'], ['back', '回來選那些檔']] },
    sn: { once: [['all', raw ? '長按一則，再按「全部」' : '打開一則，或長按選多則'], ['out', raw ? '另存為檔案，選它自己的格式' : '另存為檔案，選 PDF'], ['dir', '存到一個新資料夾，回來選它']] },
    on: { once: [['menu', '電腦版：檔案，匯出'], ['out', '選筆記本，再選 PDF'], ['back', '回來選那個檔']] },
    an: { once: [['out', '打開一則，分享成 PDF'], ['dir', '存到「檔案」'], ['back', '回來一次選全部']] } };
  let host = null, way = '';
  /* 五種筆記的樣子，自己畫的示意圖：看畫面認得出是哪一種，不寫名字、不用標誌 */
  const ART = {
    gn: '<path d="M4 20h112M4 33h112M8 20V12a3 3 0 0 1 3-3h24a3 3 0 0 1 3 3v8M42 20v-6a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v6"/><g class="f"><circle cx="38" cy="26.500" r="2.500"/><circle cx="49" cy="26.500" r="2.500"/><circle cx="60" cy="26.500" r="2.500"/><circle cx="71" cy="26.500" r="2.500"/><circle cx="82" cy="26.500" r="2.500"/></g><path d="M34 80V41h52v39"/><path class="w" d="M42 52c5-7 8-7 9 0s5 6 9-1 8-4 9 1M42 66h24"/>',
    nb: '<path d="M30 4v76M90 4v76" stroke-dasharray="3 5"/><path class="w" d="M40 16h34M40 27h40M40 38h28M40 49h38M40 60h22"/><path d="M102 24v34M97 52l5 6 5-6"/>',
    sn: '<path d="M20 70h64M20 20h24M54 20h30"/><path class="w" d="M22 48c6-16 12-16 13-2s8 11 13-3 11-8 13 2 7 5 12 0"/><path d="M98 20l6-6 5 5-6 6-1 44-4 6-3-6z" class="p"/><path d="M99 36v10" class="w"/>',
    on: '<path d="M34 4v76M8 16h18M8 28h18M8 52h18M8 64h18"/><rect class="s" x="6" y="35" width="22" height="10" rx="3"/><rect x="46" y="14" width="30" height="20" rx="2" stroke-dasharray="3 4"/><rect x="72" y="44" width="34" height="24" rx="2" stroke-dasharray="3 4"/><path class="w" d="M51 21h18M51 27h12M77 52c5-6 7-6 8 0s5 5 9-1 5-2 7 0M77 61h18"/>',
    an: '<path d="M44 4v76M10 16h26M10 22h16M10 36h26M10 42h20M10 56h26M10 62h14"/><path class="w" d="M54 18h30M54 32h50M54 42h44M54 52h48"/><path d="M54 70h50"/><g class="f"><circle cx="66" cy="70" r="3.500"/><circle cx="79" cy="70" r="3.500"/><circle cx="92" cy="70" r="3.500"/></g>' };
  const art = k => '<svg class="mvArt" viewBox="0 0 120 84" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="116" height="80" rx="9"/>' + ART[k] + '</svg>';
  const PIC1 = '<svg viewBox="0 0 132 72" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g opacity=".5"><rect x="3" y="16" width="30" height="40" rx="5" transform="rotate(-10 18 36)"/></g><g opacity=".75"><rect x="14" y="13" width="30" height="42" rx="5"/></g><path d="M20 25h18M20 33h18M20 41h11"/><path d="M53 36h16M63 29l7 7-7 7"/><path d="M80 24a5 5 0 0 1 5-5h11l5 6h22a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H85a5 5 0 0 1-5-5z"/></svg>';
  const srcN = s => s.k === 'drive' ? 'Google 雲端硬碟' : s.name;
  /* 第一次打開（還沒登入）：整個畫面就是這一頁，外框 app/first.js 決定要不要出現。匯入完或跳過 → 登入 → 開場引導 */
  let first = null; try { const f = parent !== window && parent.__ntFirst; if (f && f.on()) first = f; } catch (e) {}
  const start = () => { const f = first; if (!f) return; first = null; app = way = err = ''; res = null; const b = D.getElementById('mvSkip'); if (b) b.remove(); f.done(); D.documentElement.classList.remove('ntFirst'); if (FA().sel() === 'move') FA().go('all'); };
  if (first) { D.documentElement.classList.add('ntFirst'); const go = () => { const F = window.__ntFiles; if (!first) return; if (!first.on()) { first = null; return D.documentElement.classList.remove('ntFirst'); } if (!F || !FA() || !D.getElementById('nfList')) return setTimeout(go, 60);
    if (!F.shown()) F.show(); FA().go('move'); const b = D.createElement('button'); b.type = 'button'; b.id = 'mvSkip'; b.textContent = '跳過'; b.onclick = start; D.getElementById('ntFiles').append(b); setTimeout(() => first && first.up(), 420); }   /* 等檔案頁自己的進場動畫做完再掀開，不然會透出後面的筆記 */; setTimeout(go, 0); }
  const boxName = () => { const s = FA().subjects('note').find(x => x.id === boxed); return s ? s.name : '筆記'; };
  const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? '剛剛同步' : m < 60 ? m + ' 分鐘前同步' : m < 1440 ? Math.round(m / 60) + ' 小時前同步' : Math.round(m / 1440) + ' 天前同步'; };
  const canDrv = a => { const d = drv(); return !!(APPS[a].drive && d && d.readOk && d.readOk()); };
  const paint = () => { if (host && host.l.isConnected && FA().sel() === 'move') draw(host.h, host.l); };
  function draw(h, l) {
    host = { h, l }; const sk = D.getElementById('mvSkip'); if (sk) sk.classList.toggle('no', !!(app || way || (job && !job.quiet) || (res && res.neu + res.upd + res.same))); if (!led) load().then(paint, () => {}); l.__mg = ''; const back = app || (res && !first) || way ? '<button type="button" class="mgBack" data-m="home" aria-label="上一頁"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>' : !first && window.__ntMerge ? window.__ntMerge.back : '', busy = job && !job.quiet;
    let key, H, title = app && app !== 'any' ? look(app) : way === 'how' && !res && !busy ? '原本的長哪樣' : first ? '' : NAME;
    if (busy) { key = 'job'; H = '<div class="mvBox"><b class="mvN"></b><div class="mvBar"><i></i></div><span class="mvS"></span><button type="button" class="nfBtn" data-m="stop">停止</button></div>'; }
    else if (res) { const n = res.neu + res.upd; key = 'res' + res.id; H = '<div class="mvBox">' + (n || res.same ? svg(P.ok, 'mvOk') : '') + '<b>' + (n ? '搬好了 ' + n + ' 本' : res.none ? '雲端硬碟裡還沒有備份' : res.same ? '都已經搬過了' : '這裡沒有 PDF') + '</b>' + (res.none ? '<span>剛打開的話，等它傳完再按一次</span>' : n ? '<span>放在「' + esc(boxName()) + '」</span>' : res.same ? '' : '<span>先在原本的 App 匯出成 PDF</span>') + '<div class="mvAct">' + (n || res.same ? '<button type="button" class="nfBtn pri" data-m="see">' + (first ? '開始使用' : '去看') + '</button>' : res.none ? '<button type="button" class="nfBtn pri" data-m="home">返回</button>' : '<button type="button" class="nfBtn pri" data-m="how">看怎麼匯出</button>') + '</div></div>' + (res.bad.length ? '<div class="mvBad"><b>' + res.bad.length + ' 項沒有搬</b>' + res.bad.slice(0, 30).map(x => '<p><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></p>').join('') + '</div>' : ''); }
    else if (app) { const Hw = HOW[app], two = Hw.auto && canDrv(app), w = two && way !== 'once' ? 'auto' : 'once', dir = app === 'sn' && canDir() && way !== 'file', b = w === 'auto' ? ['drive', '連雲端硬碟', 'once', '改成只搬一次'] : dir ? ['dir', '選資料夾', 'wfile', '改選檔案'] : ['file', '選檔案', two ? 'auto' : app === 'sn' && canDir() ? 'wdir' : '', two ? '改成自動同步' : '改選資料夾']; key = app + w + way + err;
      H = '<ol class="mvSt">' + Hw[w].map((s, i) => '<li>' + svg(P[s[0]]) + '<em>' + (i + 1) + '</em><span>' + s[1] + '</span></li>').join('') + '</ol><div class="mvAct"><button type="button" class="nfBtn pri" data-m="' + b[0] + '">' + b[1] + '</button>' + (b[2] ? '<button type="button" class="mvLn" data-m="' + b[2] + '">' + b[3] + '</button>' : '') + '</div>' + (err ? '<p class="mvErr" role="alert">' + esc(err) + '</p>' : '') + (first ? '' : '<div data-nt-gest></div>'); }
    else if (way === 'how') { key = 'how'; H = '<div class="mvApps">' + Object.keys(HOW).map(k => '<button type="button" data-m="app" data-a="' + k + '">' + art(k) + '<b>' + look(k) + '</b></button>').join('') + '</div>'; }
    /* 第一頁只有一顆鍵（12/27 Richard：「我就只要按一個鍵」）：選一次資料夾就全部進來。還沒匯出的人才需要看步驟 */
    else { const S = src || []; key = 'home' + JSON.stringify([err, S.map(s => [s.app, s.k, s.name, s.again, s.t && ago(s.t)])]) + (job ? 1 : 0); H = '<button type="button" class="mvBig" data-m="one">' + PIC1 + '<b>' + NAME + '</b><span>' + (canDir() ? '選筆記的資料夾，全部搬進來' : '選筆記的檔案，全部搬進來') + '</span></button>' + (err ? '<p class="mvErr" role="alert">' + esc(err) + '</p>' : '') + S.map((s, i) => '<div class="nfItem mgRow" role="button" tabindex="0" data-m="src" data-i="' + i + '"><i>' + svg(s.k === 'drive' ? P.cloud : P.dir) + '</i><b>' + esc(srcN(s)) + '</b><span>' + (look(s.app) ? look(s.app) + '・' : '') + (job ? '同步中' : s.again ? '按一下，再連一次' : s.t ? ago(s.t) : '還沒同步') + '</span></div>').join('') + '<div class="mvAct"><button type="button" class="mvLn" data-m="how">還沒匯出？看怎麼做</button></div>'; }
    const hk = back + title; if (h.__mv !== hk || !h.querySelector('.mvT')) { h.innerHTML = back + '<b class="mvT">' + title + '</b>'; h.__mv = hk; }
    if (l.__mv !== key || !l.querySelector(':scope>.mvW')) { const was = l.querySelector(':scope>.mvW'); l.innerHTML = '<div class="mvW">' + H + '</div>'; if (was && l.__mv !== key && !key.startsWith('home' + '[') && !matchMedia('(prefers-reduced-motion:reduce)').matches) FA().move(l.firstChild, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.28,.4,.1,1)' }); l.__mv = key; }
    if (busy) { l.querySelector('.mvN').textContent = job.n ? job.i + '／' + job.n : '尋找檔案'; l.querySelector('.mvBar i').style.transform = 'scaleX(' + (job.n ? job.i / job.n : 0) + ')'; l.querySelector('.mvS').textContent = job.stop ? '停止中' : job.name; }
    h.onclick = l.onclick = click; l.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.mgRow')) { e.preventDefault(); e.target.click(); } };
  }
  const done = R => { if (R) { res = R; res.id = Date.now(); } paint(); };
  const oops = e => { if (e && (e.name === 'AbortError' || e.closed)) err = ''; else { console.warn('[搬過來]', e); err = e && e.message && /[一-龥]/.test(e.message) ? e.message : '沒有成功，再按一次'; } paint(); };
  const add = async s => { await load(); if (s.k === 'native') src = src.filter(x => x.k !== 'native'); const j = src.findIndex(x => x.app === s.app && (x.k === 'drive') === (s.k === 'drive')); if (j >= 0) src[j] = s; else src.push(s); await put('src', src); };
  let inp = null; const files = () => new Promise(r => { if (inp) inp.remove(); inp = D.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.id = 'mvFile'; inp.hidden = true; inp.onchange = () => { const f = [...inp.files]; inp.value = ''; r(f); }; (D.getElementById('ntFiles') || D.body).append(inp); inp.click(); });
  async function click(e) {
    const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
    if (m === 'app') { app = b.dataset.a; try { localStorage.setItem('nt_from', ORG[app]); } catch (x) {} dispatchEvent(new CustomEvent('nt-from', { detail: ORG[app] })); way = err = ''; const d = drv(); if (canDrv(app) && !d.native) d.warm(); return paint(); }
    if (m === 'home') { const up = app && !res; app = err = ''; res = null; way = up ? 'how' : ''; return paint(); }
    if (m === 'how') { const k = res && (res.bad.find(x => x[2]) || [])[2], a = k; res = null; err = ''; app = a || ''; way = a ? '' : 'how'; return paint(); }
    if (m === 'wfile' || m === 'wdir') { way = m === 'wfile' ? 'file' : ''; return paint(); }
    if (m === 'auto' || m === 'once') { way = m; err = ''; return paint(); }
    if (m === 'stop') { if (job) job.stop = true; return paint(); }
    if (m === 'see' && first) return start();
    if (m === 'see') { app = way = ''; res = null; return FA().go(boxed && FA().subjects('note').some(x => x.id === boxed) ? 'note:' + boxed : 'note'); }
    if (job) { if (m !== 'src') FA().toast('正在同步，等一下再試'); return; }
    err = '';
    try {
      if (m === 'one') { let a = 'any'; try { a = Object.keys(ORG).find(k => ORG[k] === localStorage.getItem('nt_from')) || 'any'; } catch (x) {}
        if (!canDir()) { const fs = await files(); if (fs.length) done(await run(async () => fs.map(f => item(a, f.name, f.size + ':' + f.lastModified, f.lastModified, async () => [f])), true, true)); return; }
        const s = await pickDir(a); if (a === 'any' && (/samsung|三星/i.test(s.name) || ((await listDir(s)) || []).some(x => ext(x.path) === 'sdocx'))) s.app = 'sn'; await add(s); const R = await sync(s, true); if (R) R.none = 0; done(R); }
      else if (m === 'file') { const fs = await files(), a = app; if (!fs.length) return; done(await run(async () => fs.map(f => item(a, f.webkitRelativePath || f.name, f.size + ':' + f.lastModified, f.lastModified, async () => [f])), true, true)); }
      else if (m === 'dir') { const s = await pickDir(app); await add(s); const R = await sync(s, true); if (R) R.none = 0; done(R); }
      else if (m === 'drive') { await drv().readToken(true); const s = { k: 'drive', app, name: '' }; await add(s); done(await sync(s, true)); }
      else if (m === 'src') { const s = src[+b.dataset.i]; if (!s) return; if (s.again && s.k === 'native') { const n = await pickDir(s.app); s.name = n.name; s.again = 0; s.t = 0; await put('src', src); }   /* 資料夾權限沒了：重選一次才有用 */ const v = s.again || s.t === 0 ? 'now' : await FA().dialog({ title: srcN(s), options: [{ label: '現在同步', value: 'now' }, { label: '停止同步', value: 'off' }] });
        if (v === 'off') { src = src.filter(x => x !== s); if (s.k === 'native' && NM()) NM().clear(); if (s.k === 'drive' && !src.some(x => x.k === 'drive')) { const d = drv(); if (d && d.readOff) d.readOff(); } await put('src', src); paint(); } else if (v === 'now') { const R = await sync(s, true); if (R && s.k !== 'drive') R.none = 0; done(R); } }
    } catch (x) { oops(x); }
  }
  D.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#nfList [data-e=move]'); if (b) FA().go('move', b.getBoundingClientRect()); });
  const st = D.createElement('style'); st.textContent = `#ntFiles#ntFiles .mvW{max-width:760px;padding:8px 14px 28px}#ntFiles#ntFiles .mvW svg{flex:none}
  #ntFiles#ntFiles .mvApps{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;margin-bottom:22px}
  #ntFiles#ntFiles .mvApps button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;min-height:196px;padding:20px;gap:16px;border-radius:28px;display:flex;flex-direction:column;text-wrap:balance;color:var(--gdInk,var(--ink));background:var(--gdP,var(--gdF,rgba(127,127,127,.08)));box-shadow:var(--gdPs,inset 0 0 0 1px var(--line,rgba(127,127,127,.25)));transition:scale .28s cubic-bezier(.28,.4,.1,1)}
  #ntFiles#ntFiles .mvApps button:active{scale:.97}#ntFiles#ntFiles .mvApps button:focus-visible{outline:2px solid var(--gdLn,var(--accent));outline-offset:3px}#ntFiles#ntFiles .mvApps svg{width:100%;max-width:170px;height:auto}#ntFiles#ntFiles .mvArt .f{fill:currentColor;stroke:none}#ntFiles#ntFiles .mvArt .w{stroke:var(--gdLn,var(--accent));stroke-width:2.600}#ntFiles#ntFiles .mvArt .s{fill:currentColor;fill-opacity:.16}#ntFiles#ntFiles .mvApps b{font-size:17px;font-weight:600}
  #ntFiles#ntFiles .mvBig{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;width:100%;min-height:240px;padding:36px 24px;margin-bottom:20px;border-radius:36px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;color:var(--gdOn,var(--on-accent,#fff));background:var(--gdM,var(--accent));transition:scale .28s cubic-bezier(.28,.4,.1,1)}#ntFiles#ntFiles .mvBig:active{scale:.985}#ntFiles#ntFiles .mvBig:focus-visible{outline:2px solid var(--gdLn,var(--accent));outline-offset:4px}#ntFiles#ntFiles .mvBig svg{width:132px;height:72px;margin-bottom:12px}#ntFiles#ntFiles .mvBig b{font-size:28px;font-weight:650}#ntFiles#ntFiles .mvBig span{font-size:16px;opacity:.8}
  #ntFiles#ntFiles .nfGrp{margin:18px 12px 6px;font-size:15px;font-weight:600;color:var(--mut)}
  #ntFiles#ntFiles .mvLn{all:unset;box-sizing:border-box;cursor:pointer;min-height:48px;padding:0 14px;display:inline-flex;align-items:center;font-size:16px;color:var(--mut);border-radius:24px;-webkit-tap-highlight-color:transparent}#ntFiles#ntFiles .mvLn:active{opacity:.6}#ntFiles#ntFiles .mvLn:focus-visible{outline:2px solid var(--gdLn,var(--accent))}
  #ntFiles#ntFiles .mvSt{list-style:none;margin:0 0 24px;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}#ntFiles#ntFiles .mvSt li{position:relative;padding:22px;border-radius:28px;display:flex;flex-direction:column;gap:18px;color:var(--gdInk,var(--ink));background:var(--gdP,var(--gdF,rgba(127,127,127,.08)));box-shadow:var(--gdPs,inset 0 0 0 1px var(--line,rgba(127,127,127,.25)))}#ntFiles#ntFiles .mvSt svg{width:40px;height:40px;stroke-width:1.400}#ntFiles#ntFiles .mvSt em{position:absolute;top:22px;right:24px;font-style:normal;font-size:17px;font-weight:600;opacity:.5}#ntFiles#ntFiles .mvSt span{font-size:16px;line-height:1.500}
  #ntFiles#ntFiles .mvAct{display:flex;flex-wrap:wrap;gap:12px}#ntFiles#ntFiles .mvAct .nfBtn,#ntFiles#ntFiles .mvBox>.nfBtn{min-height:48px;padding:0 26px;font-size:16px}#ntFiles#ntFiles .mvErr{margin:16px 0 0;font-size:15px;color:var(--gdInk,var(--ink))}
  #ntFiles#ntFiles .mvBox{display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding:34px 30px;border-radius:32px;color:var(--gdInk,var(--ink));background:var(--gdP,var(--gdF,rgba(127,127,127,.08)));box-shadow:var(--gdPs,inset 0 0 0 1px var(--line,rgba(127,127,127,.25)))}#ntFiles#ntFiles .mvBox>b{font-size:26px;font-weight:650;font-variant-numeric:tabular-nums}#ntFiles#ntFiles .mvBox>span{font-size:15px;opacity:.78;min-height:1.500em;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ntFiles#ntFiles .mvOk{width:44px;height:44px;color:var(--gdLn,var(--accent))}
  #ntFiles#ntFiles .mvBar{width:100%;height:8px;border-radius:4px;overflow:hidden;background:var(--fill-h,rgba(127,127,127,.18))}#ntFiles#ntFiles .mvBar i{display:block;height:100%;border-radius:4px;background:var(--gdLn,var(--accent));transform-origin:0 50%;transition:transform .55s cubic-bezier(.28,.4,.1,1)}
  #ntFiles#ntFiles .mvBad{padding:22px 8px;color:var(--ink)}#ntFiles#ntFiles .mvBad p{display:flex;gap:16px;justify-content:space-between;margin:12px 0 0;font-size:15px}#ntFiles#ntFiles .mvBad p b{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ntFiles#ntFiles .mvBad p span{flex:none;color:var(--mut)}
  html.ntFirst #ntFiles#ntFiles>header,html.ntFirst #ntFiles#ntFiles #nfFolders,html.ntFirst :is(#nfNew,#v5Add,#v5Gear){display:none!important}html.ntFirst #ntFiles#ntFiles :has(>#nfHead){margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:none!important}html.ntFirst #ntFiles#ntFiles #nfList{display:flex;flex-direction:column}html.ntFirst #ntFiles#ntFiles .mvW{box-sizing:border-box;width:100%;margin:auto}html.ntFirst #ntFiles#ntFiles .mvAct{justify-content:center}html.ntFirst #ntFiles#ntFiles .mvBox{align-items:center;text-align:center}
  html #ntFiles#ntFiles #mvSkip#mvSkip.no{display:none}html #ntFiles#ntFiles #mvSkip#mvSkip:not(.no){all:unset;box-sizing:border-box;position:absolute;z-index:3;top:calc(var(--ntst,env(safe-area-inset-top,0px)) + 14px);right:calc(var(--ntsr,env(safe-area-inset-right,0px)) + 28px);min-height:48px;padding:0 20px;display:flex;align-items:center;font-size:17px;color:var(--mut);cursor:pointer;border-radius:24px;-webkit-tap-highlight-color:transparent}html #ntFiles#ntFiles #mvSkip#mvSkip:focus-visible{outline:2px solid var(--gdLn,var(--accent))}
  @media(max-width:640px){#ntFiles#ntFiles .mvSt li{flex-direction:row;align-items:center;padding:16px 48px 16px 18px}#ntFiles#ntFiles .mvSt{grid-template-columns:1fr;gap:10px}#ntFiles#ntFiles .mvApps{grid-template-columns:1fr 1fr}#ntFiles#ntFiles .mvApps button{min-height:0;padding:14px}#ntFiles#ntFiles .mvSt em{top:calc(50% - .7em)}}`;
  D.head.append(st);
  window.__ntMove = { draw, run: (fs, a) => run(async () => fs.map(f => item(a || 'gn', f.path || f.name, f.size + ':' + f.lastModified, f.lastModified, async () => [f])), true, true), sync: tick, _sync: sync, sources: async () => { await load(); return src; }, _led: () => led, _sdocx: sdocx, _zip: zipList };
})();

