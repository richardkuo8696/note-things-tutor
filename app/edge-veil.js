/* 紙的上下緣：Vision Pro 那種化開（12/28 Richard：「模糊是希望有 vision pro 效果」「漸層與元件交互質感作用」「不要過於凸顯」「我說的漸層是黑或是白的那種上下的」）
   他附的圖：內容越靠邊越糊、顏色自己暈開、慢慢融進背景，看不出從哪裡開始。
   以前用 backdrop-filter，每一格都要重算，所以寫字時要關、停下來再開，提筆就一閃一閃。
   現在不用即時模糊：把畫面上下兩段縮成小畫布，縮小再放大幾次就糊了（很便宜），所以可以一直開著，捲動時跟著動。
   兩張（都在 #lnEd 裡，多了平板每格要多疊一次整個畫面）：
     b 上下緣，由 s、m、d 三種糊法疊成，越靠邊換越糊的。每一種都要很快變成全蓋住：半透明地疊在清楚的字上會變成兩個影子，不像化開。
     h 按鍵周圍那一圈，用同一份糊開的內容，形狀跟著按鍵走，和上下緣連成一片。
   寫字：按鍵和這兩張都維持原樣，不重畫、不變淡（12/28 10:11 Richard：「寫的時候上下左右工具列不要隱藏、也不要模糊化，上下邊一樣有那種模糊的漸層」）。
   只有筆真的寫在被蓋住的那一條裡，兩張才先柔和退掉（只動 opacity），不然剛寫的字會被糊住；離開那一帶 4 秒才慢慢回來，重畫都在看不見的時候做，字不會突然變糊。黑或白的漸層一直都在。
   黑或白的漸層本身在 notes-ui.js #lnEd。關掉：localStorage nt_glass=0。測試 node app/test/edgeveil.js */
(() => {
  'use strict';
  const D = document, H = D.documentElement, edg = window.__lnEdge; if (!edg) return; try { if (localStorage.getItem('nt_glass') === '0') return; } catch (e) {}
  const TOP = 98, BOT = 80, MORE = 56, Q = 4, S = 8;   /* 上下各多高；多抓一段才糊得到邊；淺的縮 4 倍、深的縮 8 倍。畫布都用整個畫面的大小：太小瀏覽器會改用 CPU 畫，讀紙的畫布就會卡 */
  const cv = () => { const c = D.createElement('canvas'); return { c, x: c.getContext('2d') }; }, L = { b: cv(), h: cv() }, A = cv(), B = cv(), C = cv(), Z = cv(), T = cv(), M = { s: cv(), m: cv(), d: cv(), h: cv(), t: cv() };
  for (const k in L) { L[k].c.className = 'v' + k; L[k].c.dataset.nqGhost = L[k].c.dataset.moGhost = '1'; edg.appendChild(L[k].c); }
  const ed = () => { try { return window.__hnqEditor(); } catch (e) { return null; } }, now = () => performance.now();
  let W = 0, V = 0, E = null, pills = [], aim = [], hT = 0, hB = 0, stale = true, penT = -1e9, tm = 0, mv = 0;

  const size = () => { const w = innerWidth, h = innerHeight; if (w === W && h === V) return false; W = w; V = h; const set = (o, k) => { o.c.width = Math.ceil(w / k); o.c.height = Math.ceil(h / k); }; [L.b, A, T, M.s].forEach(o => set(o, Q)); [L.h, B, C, Z, M.m, M.d, M.h, M.t].forEach(o => set(o, S)); return true; };

  /* 浮在紙上的按鍵在哪裡（左上切換列在外框） */
  const PILL = ['main > nav[aria-label="工具列"]', 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])', '#nqAI', '[class*="_dock_"] form'];
  function find() {
    const out = [], add = (e, fx, fy) => { if (!e) return; const r = e.getBoundingClientRect(), c = e.ownerDocument.defaultView.getComputedStyle(e); if (r.width < 8 || c.visibility === 'hidden') return; for (let q = e; q && q !== e.ownerDocument.body; q = q.parentElement) if (+q.ownerDocument.defaultView.getComputedStyle(q).opacity < .3) return; const x = r.left - fx, y = r.top - fy; if (x > W || y > V || x + r.width < 0 || y + r.height < 0) return; out.push([x, y, r.width, r.height, Math.min(r.height / 2, parseFloat(c.borderTopLeftRadius) || 0)].map(Math.round)); };
    for (const s of PILL) add(D.querySelector(s), 0, 0); try { if (parent !== window) { const f = frameElement.getBoundingClientRect(); add(parent.document.getElementById('nav'), f.left, f.top); } } catch (e) {}
    return out;
  }
  /* 濃淡的形狀。s、m、d 是上下兩條，a～b 是從哪裡（離裡面那端）開始、到哪裡全滿；h 把每顆按鍵往外擴一圈再糊開，靠在一起的會自己連起來 */
  const ramp = (x, h, w, y0, dir, a, b) => { const g = x.createLinearGradient(0, y0, 0, y0 + dir * h); for (let i = 0; i <= 16; i++) { const v = Math.max(0, Math.min(1, (a - i / 16) / (a - b))); g.addColorStop(i / 16, `rgba(0,0,0,${(v * v * (3 - 2 * v)).toFixed(3)})`); } x.fillStyle = g; x.fillRect(0, dir > 0 ? y0 : y0 - h, w, h); };
  function edges() { const st = safe(); for (const [o, k, a, b] of [[M.s, Q, 1, .62], [M.m, S, .74, .36], [M.d, S, .5, .06]]) { const c = o.c; o.x.clearRect(0, 0, c.width, c.height); ramp(o.x, (TOP + st) / k, c.width, 0, 1, a, b); ramp(o.x, BOT / k, c.width, V / k, -1, a, b); } }
  const safe = () => parseFloat(getComputedStyle(H).getPropertyValue('--lnS')) || 0;
  function halo() {
    const { c, x } = M.t; x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.globalAlpha = .62;
    for (const [l, t, w, h, r] of pills) { const m = 11; x.beginPath(); x.roundRect((l - m) / S, (t - m) / S, (w + m * 2) / S, (h + m * 2) / S, (r + m) / S); x.fill(); } x.globalAlpha = 1;
    M.h.x.clearRect(0, 0, c.width, c.height); M.h.x.drawImage(c, 0, 0); soft(M.h, 2);
    const mid = V / 2; hT = TOP + safe(); hB = BOT; for (const [, t, , h] of pills) { if (t + h / 2 < mid) hT = Math.max(hT, t + h + 24); else hB = Math.max(hB, V - t + 24); }
  }
  /* 縮成一半再放回來，n 次越縮越小：等於糊開。W0＝暫存 */
  function soft(o, n) {
    const c = o.c, w = c.width, h = c.height, t = w === A.c.width && h === A.c.height ? T : tmp(w, h), x = t.x;
    for (let i = 0; i < n; i++) { const k = 2 << i; x.clearRect(0, 0, w / k + 1, h / k + 1); x.drawImage(c, 0, 0, w, h, 0, 0, w / k, h / k); o.x.clearRect(0, 0, w, h); o.x.drawImage(t.c, 0, 0, w / k, h / k, 0, 0, w, h); }
  }
  let tp = null; const tmp = (w, h) => { tp = tp || cv(); if (tp.c.width !== w || tp.c.height !== h) { tp.c.width = w; tp.c.height = h; } return tp; };

  /* 把紙的上下兩段照現在畫面上的樣子縮小畫下來（紙、筆跡、捲動時用的整頁圖） */
  function paint() {
    const e = E; if (!e || !W || D.hidden) return; stale = false; const b = e.r.paper.parentElement, x = A.x, w = A.c.width, h = A.c.height, a = (hT + MORE) / Q, z = h - (hB + MORE) / Q;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = getComputedStyle(H).getPropertyValue('--v5bg').trim() || '#eee'; x.fillRect(0, 0, w, h); x.save(); x.beginPath(); x.rect(0, 0, w, a); x.rect(0, z, w, h - z); x.clip(); x.imageSmoothingQuality = 'low';
    const o = b.getBoundingClientRect(); for (const c of b.querySelectorAll('canvas')) { if (!c.width || c === e.r.live) continue; const r = c.getBoundingClientRect(); if (r.width < 2 || r.bottom < o.top || r.top > o.bottom || r.right < o.left || r.left > o.right) continue; try { x.drawImage(c, r.left / Q, r.top / Q, r.width / Q, r.height / Q); } catch (q) {} } x.restore();
    /* 只算上下兩段，中間不碰 */
    const cut = (o, f) => { const y = o.x, W1 = o.c.width, H1 = o.c.height, u = H1 / h; y.save(); y.beginPath(); y.rect(0, 0, W1, Math.ceil(a * u)); y.rect(0, Math.floor(z * u), W1, H1); y.clip(); f(y, W1, H1); y.restore(); };
    const put = src => (y, p, q) => { y.clearRect(0, 0, p, q); y.drawImage(src.c, 0, 0, p, q); }, mask = (src, m) => (y, p, q) => { put(src)(y, p, q); y.globalCompositeOperation = 'destination-in'; y.drawImage(m.c, 0, 0); };
    cut(B, put(A)); cut(C, put(B)); cut(A, () => soft(A, 1)); cut(C, () => soft(C, 1)); cut(B, () => soft(B, 3));
    /* 只在紙面上化開：紙的亮度漏到旁邊的深色桌面，會變成一團白光（12/27 他說過深色時不要亮成白色） */
    const sl = e.r.slots.map(q => [e.cam.x + q.x * e.cam.scale, e.cam.y + q.y * e.cam.scale, q.w * e.cam.scale, q.h * e.cam.scale]).filter(q => q[1] < V && q[1] + q[3] > 0), page = (o, f) => cut(o, (y, p, q) => { y.clearRect(0, 0, p, q); y.beginPath(); for (const [l, t, w1, h1] of sl) y.rect(l * p / W + .5, t * q / V + .5, w1 * p / W - 1, h1 * q / V - 1); y.clip(); f(y, p, q); });
    cut(T, mask(A, M.s)); cut(Z, mask(C, M.m)); cut(C, mask(B, M.d)); page(L.b, (y, p, q) => { for (const o of [T, Z, C]) y.drawImage(o.c, 0, 0, p, q); }); cut(Z, mask(B, M.h)); page(L.h, (y, p, q) => y.drawImage(Z.c, 0, 0));
  }

  /* 按鍵收合、展開、換位置：那一圈慢慢變成新的形狀，不要跳 */
  const same = (a, b) => a.length === b.length && a.every((p, i) => p.every((v, j) => Math.abs(v - b[i][j]) < 1));
  function shape(force) {
    const n = find(); if (!force && same(n, aim)) return; aim = n; cancelAnimationFrame(mv);
    if (force || n.length !== pills.length || matchMedia('(prefers-reduced-motion:reduce)').matches) { pills = n; halo(); paint(); return; }
    const a = pills, t0 = now(), go = () => { const t = Math.min(1, (now() - t0) / 320), k = 1 - (1 - t) ** 3; pills = a.map((p, i) => p.map((v, j) => v + (n[i][j] - v) * k)); halo(); paint(); if (t < 1) mv = requestAnimationFrame(go); }; mv = requestAnimationFrame(go);
  }
  const busy = () => now() - penT < 700, later = ms => { clearTimeout(tm); tm = setTimeout(() => { if (busy()) return later(400); if (stale) paint(); }, ms); };
  function hook() {
    const e = ed(); if (!e || e === E) return; E = e; if (e.__veil) return; e.__veil = 1; let cam = '', odd = false; const f = e.frame;
    /* 跟在引擎畫完的同一格後面：鏡頭動了就跟著畫（隔一格畫一次，糊的東西看不出來）；只是多了筆跡，等手停下來再畫 */
    e.frame = function (t) { const ink = this.dirty.paper || this.dirty.ink || this.pendingAppend, r = f.call(this, t), c = this.cam, k = c.x + ',' + c.y + ',' + c.scale; if (this !== E) return r; if (k !== cam) { cam = k; if (odd = !odd) paint(); stale = true; later(260); } else if (ink) { stale = true; later(260); } return r; };
    stale = true; later(60);
  }
  /* 筆寫進被蓋住的那一條：先退掉，離開 4 秒再回來（中間提筆、在邊界來回寫都不會閃） */
  let off = false, oT = 0; const veil = v => { off = v; for (const k in L) { const c = L[k].c.style; c.transition = `opacity ${v ? .24 : .7}s ease-in-out`; c.opacity = v ? '0' : ''; } };
  const under = e => { if (e.pointerType === 'touch' || !e.target || e.target.localName !== 'canvas' || !(e.clientY < hT || e.clientY > V - hB)) return; if (!off) { if (!e.buttons) return; veil(true); } clearTimeout(oT); oT = setTimeout(() => { if (stale) paint(); veil(false); }, 4000); };
  for (const k of ['pointerdown', 'pointermove']) addEventListener(k, under, { capture: true, passive: true });
  for (const k of ['pointerdown', 'pointerup']) addEventListener(k, e => { if (e.target && e.target.localName === 'canvas' && e.pointerType !== 'touch') { penT = now(); stale = true; later(720); } }, { capture: true, passive: true });
  const all = () => { if (size()) { edges(); shape(true); } };
  let sf = -1, bg = ''; const tick = () => { if (D.hidden || !innerWidth) return; hook(); all(); if (busy()) return; const s = safe(), b = getComputedStyle(H).getPropertyValue('--v5bg'); if (s !== sf) { sf = s; edges(); shape(true); } else shape(); if (b !== bg) { bg = b; stale = true; later(120); } };
  addEventListener('resize', () => setTimeout(tick, 60)); setInterval(tick, 400); tick();
  window.__ntVeil = { paint, L, get pills() { return pills; } };
})();
