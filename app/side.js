/* 並排上課：老師看得到旁邊的筆記頁，也能把題目寫上去（12/27 Richard：左邊開著老師、右邊自己寫或畫，想連貫地一來一往）
   根因：以前筆記頁只有按「給老師看」才交出一張圖，之後 5 分鐘都用那張舊圖；老師出題只會另開一本，把正在寫的那頁換掉。
   這支在筆記頁跑，把 __ntSide 放到學習頁給 mix-voice.js／bridge.js 用：
     on()   並排、正在上課、筆記開著
     get()  停筆後先拍好的最新一張 { d 圖, ink 上次看過之後他又寫了, has 頁面上有沒有東西 }，不用等、不叫 AI
     ready() 剛停筆就問時，等最新那張拍好
     seen() 這張給老師看過了
     put(題目) 寫到開著的那一頁；放不下、或那頁是講義，就在後面加一頁。不換筆記本
   說明與開關見 app/side.md。mixa_side=0 關。 */
(function () {
  if (parent === window) return;
  const off = () => { try { return localStorage.getItem('mixa_side') === '0'; } catch (e) { return false; } };
  const T = () => { try { return parent.document.getElementById('fT').contentWindow; } catch (e) { return null; } };
  const ed = () => window.__hnqEditor && window.__hnqEditor(), lib = () => window.__hnqLib && window.__hnqLib().get();
  const on = () => { try { if (off()) return false; const f = parent.document.getElementById('fT'), w = T(), c = parent.getComputedStyle(f), L = w.__triLive, l = lib();
    return innerWidth > 200 && !document.hidden && f.offsetWidth > 80 && c.visibility !== 'hidden' && c.display !== 'none' && !!L && L.readyState === 1 && !!l && !!l.currentId && l.status !== 'loading' && !!ed() && !(window.__ntFiles && window.__ntFiles.shown()); } catch (e) { return false; } };
  const at = () => { const e = ed(), P = e.doc.pages, k = Math.min(Math.max(0, e.pageIndex || 0), P.length - 1); return { P, k, p: P[k] }; };
  const mine = s => !(s.style && s.style.ai), blk = p => (p.paper && p.paper.template && p.paper.template.blocks) || [];
  const sheet = p => !!(p.background || p.paper && (p.paper.pdf || p.paper.image));   /* 講義、照片：不要寫在上面 */
  const has = p => p.strokes.length > 0 || sheet(p) || blk(p).length > 0 || !!(p.images && p.images.length);

  /* 看過的筆跡：第一次看到這一頁時，頁面上原本就有的不算「新寫的」 */
  const base = new Map(), quiet = ms => !(ed() && ed().draft) && performance.now() - (window.__nqPenT || -1e9) > ms;
  const look = p => base.set(p.id, new Set(p.strokes.map(s => s.id)));
  const fresh = p => { const b = base.get(p.id); return !!b && p.strokes.some(s => mine(s) && !b.has(s.id)); };
  /* 新寫的在這一頁的哪裡：老師評語才說得出位置 */
  const where = p => { const b = base.get(p.id), N = b ? p.strokes.filter(s => mine(s) && !b.has(s.id)) : []; if (!N.length) return ''; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; N.forEach(s => s.points.forEach(q => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }));
    const x = (x0 + x1) / 2 / (p.width || 794), y = (y0 + y1) / 2 / (p.height || 1123), v = y < .34 ? '上' : y > .66 ? '下' : '', h = x < .34 ? '左' : x > .66 ? '右' : ''; return h + v ? h + v + '方' : '中間'; };
  let shot = null, busy = false, tried = null;
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
  async function snap(p) { busy = true; tried = p; const s = p.strokes, q = p.paper; try { const b = await window.__hnqPageImg(p, 1200, 'image/jpeg', .85), d = b && await b64(b); if (d) shot = { id: p.id, s, q, d }; } catch (e) { console.warn('[並排] 拍不到這一頁', e); } busy = false; }
  const same = (x, p) => !!x && x.id === p.id && x.s === p.strokes && x.q === p.paper;
  setInterval(() => { const w = T(); if (w && !w.__ntSide && !off()) { w.__ntSide = api; tablet(w); } if (!on()) { if (base.size) { base.clear(); shot = null; } tried = null; return; }
    const p = at().p; if (!p) return; if (!base.has(p.id)) look(p); if (busy || same(shot, p) || !has(p) || !quiet(450) || tried === p && shot && shot.id !== p.id) return; snap(p); }, 350);

  /* 剛停筆就問：最新的那張還沒拍好就等一下（通常 0.1～0.3 秒），不要拿舊的 */
  async function ready(ms) { const t = performance.now() + ms, n = r => setTimeout(r, 40); while (on() && performance.now() < t) { const p = at().p; if (!p || !has(p) || same(shot, p)) return; if (!busy && !(ed() && ed().draft)) snap(p); await new Promise(n); } }

  /* ---------- 題目寫到頁面上 ---------- */
  const isQ = b => b.kind === 'text' && b.dark && /^\d+\. /.test(b.text || '');   /* 存檔只留引擎認得的欄位，題目靠這個認 */
  const clean = s => String(s || '').replace(/\\n(?![a-z])/g, '\n').replace(/\*\*|__|`/g, '').replace(/^\s*#+\s*/gm, '').trim();
  const cx = document.createElement('canvas').getContext('2d'), SZ = 19, GAP = 26, ROOM = 170, X = 44;
  const high = (t, w) => { cx.font = SZ + 'px sans-serif'; return t.split('\n').reduce((h, l) => { const big = /\\(d?frac|int|sum|prod|lim|begin)/.test(l), n = cx.measureText(l.replace(/\\[a-zA-Z]+/g, 'm').replace(/[{}$]/g, '')).width; return h + Math.max(1, Math.ceil(n * 1.06 / w)) * SZ * (big ? 2.5 : 1.6); }, 0) + 8; };
  const bottom = p => { const H = p.height || 1123; let y = 0; p.strokes.forEach(s => s.points.forEach(q => { if (q.y > y) y = q.y; })); blk(p).forEach(b => { y = Math.max(y, (b.y + (b.h || .03)) * H + (isQ(b) ? ROOM : 0)); }); (p.images || []).forEach(i => { y = Math.max(y, (i.y || 0) + (i.h || i.height || 0)); }); return Math.min(y, H); };
  async function put(items) {
    if (!on()) throw new Error('沒有並排開著的筆記'); const L = (items || []).map(x => clean(x && x.q)).filter(Boolean).slice(0, 6); if (!L.length) throw new Error('沒有題目');
    for (let i = 0; i < 20 && !quiet(500); i++) await new Promise(r => setTimeout(r, 150));   /* 他正在寫就等他停一下，最多 3 秒 */
    let first = null, ids = [];
    await window.__hnqEdit(lib().currentId, window.__hnqLibApi.key(), ps => {
      const cur = at().p, k0 = Math.max(0, ps.findIndex(p => p.id === cur.id)), out = ps.slice(); let k = k0, p = out[k], y, no = blk(p).filter(isQ).length; first = null; ids = [];
      const page = () => { p = window.__hnqBlank(Object.assign({}, p.paper, { template: null, pdf: undefined, image: undefined })); out.splice(++k, 0, p); y = 64; };
      if (sheet(p) || blk(p).length > 30) page(); else y = bottom(p) ? bottom(p) + GAP : 64;
      for (const q of L) { const text = (++no) + '. ' + q; let W = p.width || 794, H = p.height || 1123, h = high(text, W - X * 2); if (y + h + ROOM > H && y > 64) { page(); W = p.width || 794; H = p.height || 1123; h = high(text, W - X * 2); }
        const t = p.paper.template, b = { kind: 'text', x: X / W, y: y / H, w: (W - X * 2) / W, h: Math.min(h, H - y) / H, text, accent: false, size: SZ, dark: true };
        p = out[k] = Object.assign({}, p, { paper: Object.assign({}, p.paper, { template: { name: t && t.name || '練習', blocks: blk(p).concat(b) } }) }); if (!first) first = { id: p.id, y: b.y }; if (!ids.includes(p.id)) ids.push(p.id); y += h + ROOM; }
      return out; });
    show(first); return { n: L.length, ids };
  }
  /* 題目不在看得到的範圍才捲過去；他正在寫就不動畫面 */
  function show(f) { setTimeout(() => { const e = ed(), z = e && e.r && e.r.slots.find(s => s.id === f.id); if (!z || !quiet(900)) return; const y = z.y + f.y * z.h, sy = y * e.cam.scale + e.cam.y; if (sy > 70 && sy < innerHeight * .62) return;
    const to = { x: e.cam.x, y: Math.round(innerHeight * .18 - y * e.cam.scale), scale: e.cam.scale }; if (window.__nqCamTo) window.__nqCamTo(to); else { e.cam = Object.assign({}, e.cam, to); e.cameraChanged(); } }, 260); }

  /* 大腦用 push_question 出題時，並排就寫在這一頁；沒並排、或寫不進去，照舊另開一本 */
  function tablet(w) { const B = w.__tablet; if (!B || B.sd) return; const f = B.push; B.sd = 1; B.push = async a => { if (on()) try { const r = await put(a && a.items); if (w.__mixSide) w.__mixSide.did(a.items, r.ids); return '已把 ' + r.n + ' 題寫在學生旁邊開著的筆記頁上。請他直接寫在題目下面，寫完說一聲，你就會看到。現在先停下來等他。'; } catch (e) { console.warn('[並排] 題目寫不進去', e); } return f(a); }; }
  const api = { on, put, ready, get: () => { if (!on()) return null; const p = at().p; if (!p) return null; const h = has(p), ok = h && shot && shot.id === p.id; return { id: p.id, d: ok && same(shot, p) ? shot.d : '', where: where(p), page: at().k + 1, pages: at().P.length, ink: fresh(p), has: h, sheet: sheet(p) }; }, seen: () => { try { look(at().p); } catch (e) {} } };
  window.__ntSideN = api;
})();
