/* 面板裡固定在上面或下面的按鍵：內容捲到它們之前就淡掉（1/1 14:32 Richard：設定的「關閉、儲存」和後面的記錄疊在一起，兩邊都看不清楚）。
   玻璃不墊底色之後，原本靠按鍵後面那塊底擋字的地方都會透過來。不加底色回去，改成讓內容自己淡出（Apple 的 scroll edge effect）。
   遮的是捲動的內容，不是面板：遮面板會連玻璃和光邊一起消失。只有碰到邊的那一兩塊才寫樣式。
   沒有液態玻璃的裝置（沒有 html.lqS）照舊用有底色的那條。新面板有固定按鍵時，在 L 加一行。 */
(() => {
  'use strict';
  const H = document.documentElement, D = document, FADE = 34;
  /* 捲動的框、固定在下面的（看按鍵本身的上緣）、固定在上面的、跟著按鍵一起固定的字 */
  const L = { learn: [['#settings.lnSec', ':scope>.row:has(#sclose)', null], ['#ntt .pv', ':scope .pn:not(.out)>.act', null]],
    notes: [['#ntHo .hoSheet', ':scope>.nfRow,:scope .hoGoB', null, '.hoTiny'], ['aside :has(>#nqSetQ)', null, '#nqSetQ']] }[window.LINE_PAGE]; if (!L) return;
  { const s = D.createElement('style'), Z = 'html.gd.lqS:not(#_#_#_#_#_#_#_#_#_)'; s.textContent = `${Z} :is(#settings>.row:has(#sclose),#ntHo .hoTiny,#ntHo .hoSheet>.nfRow,#ntt .pn>.act){background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;-webkit-mask:none!important;mask:none!important}${Z} aside #nqSetQ::before{background:none!important}${Z} #settings>.lnSnC{display:none!important}${window.LINE_PAGE === 'learn' ? 'html.ln body #settings#settings{z-index:45}' : ''}`; D.head.append(s); }   /* 設定疊在字幕、聽到的字、上課按鍵的上面 */
  let live = 0; const on = () => H.classList.contains('lqS'), vis = e => e && e.offsetWidth && getComputedStyle(e).visibility !== 'hidden', set = (e, v) => { if ((e.__tk || '') === v) return; live += !!v - !!e.__tk; e.__tk = v; for (const k of ['-webkit-mask-image', 'mask-image']) v ? e.style.setProperty(k, v, 'important') : e.style.removeProperty(k); };
  const scrollOf = (e, top) => { for (let q = e; q && q !== D.body; q = q.parentElement) if (q.scrollHeight > q.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(q).overflowY)) return q; return top; };
  const PIN = /sticky|fixed|absolute/;
  function run([s, b, t, x0]) { for (const P of D.querySelectorAll(s)) { const old = P.__tks || []; if (!on() || !vis(P)) { old.forEach(e => set(e, '')); P.__tks = []; continue; }
      const S = scrollOf(P, P), R = S.getBoundingClientRect(), k = R.height / S.offsetHeight || 1; let y1 = Infinity, y0 = -Infinity;
      const B = b ? [...P.querySelectorAll(b)].filter(vis) : [], T = t ? [...P.querySelectorAll(t)].filter(vis) : [];
      for (const e of B) { const q = e.matches('button') ? [e] : [...e.querySelectorAll('button')].filter(vis); for (const x of q.length ? q : [e]) y1 = Math.min(y1, x.getBoundingClientRect().top); }
      for (const e of T) y0 = Math.max(y0, e.getBoundingClientRect().bottom); const c = S.querySelector(':scope>.lnSnC'); if (c) y0 = Math.max(y0, R.top + (parseFloat(getComputedStyle(c).getPropertyValue('--snC')) - 6) * k); const n = S.querySelector(':scope>#lnSetNav'), nr = vis(n) && n.getBoundingClientRect(); if (nr && nr.width > R.width * .6) y0 = Math.max(y0, nr.bottom);   /* 窄的版面：分類橫著排在上面 */
      const hit = new Set(), pins = [...B, ...T, ...(x0 ? P.querySelectorAll(x0) : [])], F = Math.min(FADE, S.scrollHeight - S.clientHeight - S.scrollTop) * k, E = Math.min(FADE, S.scrollTop) * k;   /* 捲到頂、捲到底就不淡，第一行和最後一行要完整 */
      const walk = e => { for (const q of e.children) { if (pins.includes(q) || !q.offsetWidth) continue; if (pins.some(p => q.contains(p))) { walk(q); continue; } if (PIN.test(getComputedStyle(q).position)) continue; const r = q.getBoundingClientRect(); if (r.bottom <= y1 - F && r.top >= y0 + E || r.bottom < R.top || r.top > R.bottom) continue;
          const px = v => ((v - r.top) / k).toFixed(1) + 'px', a = []; if (r.top < y0 + E) a.push(`transparent ${px(y0)},#000 ${px(y0 + E)}`); if (r.bottom > y1 - F) a.push(`#000 ${px(y1 - F)},transparent ${px(y1 - 8 * k)}`); hit.add(q); set(q, `linear-gradient(${a.join()})`); } };
      walk(S); old.forEach(e => { if (!hit.has(e)) set(e, ''); }); P.__tks = [...hit]; } }
  const all = () => { for (const r of L) try { run(r); } catch (e) {} };
  let raf = 0, till = 0; const step = () => { raf = 0; all(); if (performance.now() < till) raf = requestAnimationFrame(step); }, wake = ms => { till = Math.max(till, performance.now() + ms); if (!raf) raf = requestAnimationFrame(step); }, sel = L.map(r => r[0]).join();
  /* 捲動當下就算，同一格畫出來；打開、換分類、展開時跟著看一下子 */
  addEventListener('scroll', e => { const t = e.target; if (t.nodeType === 1 && (t.matches(sel) || t.querySelector(sel) || t.closest(sel))) all(); }, { capture: true, passive: true });
  const some = () => { for (const r of L) for (const e of D.querySelectorAll(r[0])) if (e.offsetWidth) return true; return false; };
  for (const k of ['click', 'input', 'transitionend', 'keyup', 'resize']) addEventListener(k, () => setTimeout(() => some() && wake(500), 0), { capture: true, passive: true });
  setInterval(() => { if (!D.hidden && (live || some())) all(); }, 400);
  window.__ntTuck = all;
})();
