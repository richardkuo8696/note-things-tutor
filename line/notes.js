/* 「一條線」：平板筆記（12/22 Richard：筆記介面也大幅優化、更美觀、加自己的設計風格、不必要的拿掉）
   1. 沒有浮在紙上的膠囊：最上面一條和桌面同色的平面，左邊是外框的切換，右邊是筆具；下緣就是那條線，線以下是紙。
   2. 線會告訴你手上拿什麼：在選到的工具下面，用這支筆的顏色和粗細畫一小段——鋼筆是一筆起伏、螢光筆是一段粗的、
      橡皮擦是線被擦掉一段、套索是一個圈、AI 筆是圈加一顆點。換工具時線滑過去變形。
   3. 左下只留本子名稱、頁碼、加頁；符合寬度、刪頁、匯出收進「更多」；點頁碼就是頁面總覽。
   4. 右邊捲動條也是一條線，每一頁一個節點。
   5. 筆在寫的時候，紙上的按鈕全部退開，停筆就回來。
   只加一層：讀 __hnqUI（工具）、__hnqSet（筆）、__hnqEditor（頁面、相機），不改筆記程式和資料。 */
(() => {
  'use strict';
  if (window.__ntLineN) return;
  const D = document, H = D.documentElement, el = (t, id, h) => { const e = D.createElement(t); if (id) e.id = id; if (h) e.innerHTML = h; return e; };
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const TB = 'main > nav[aria-label="工具列"]:not([data-side=left]):not([data-side=right])', PB = 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])';
  const css = el('style', 'ntLineCss');
  css.textContent = `
  html.lnN{--lnH:60px;--lnT:5px;--lnI:var(--v5ink,#1b1b1b);--lnA:var(--v5g2,#e5533d)}html.lnN.lnR2{--lnH:110px;--lnT:52px}
  #lnTop{position:absolute;left:0;right:0;top:0;height:var(--lnH);background:var(--v5bg,#d5d4d0);z-index:18}
  #lnInk{position:absolute;left:0;top:calc(var(--lnH) - 6px);width:100%;height:32px;z-index:21;pointer-events:none}
  html.lnN ${TB}{background:none!important;border-color:transparent!important;box-shadow:none!important;top:var(--lnT)!important;bottom:auto!important;height:56px!important;min-height:0!important;margin:0!important;left:auto!important;right:10px!important;transform:none!important;border-radius:0!important;clip-path:none!important;animation:none!important;transition:none!important}
  html.lnN.lnR2 ${TB}{left:50%!important;right:auto!important;transform:translateX(-50%)!important}
  html.lnN ${TB}::before,html.lnN ${TB}::after{display:none!important}
  html.lnN ${TB} [class*="_active_"]{opacity:0!important;visibility:hidden}
  html.lnN ${TB} [class*="_dot_"]{display:none!important}
  html.lnN ${TB} [class*="_sep_"]{background:transparent!important}
  html.lnN ${TB} .ib{background:none!important;box-shadow:none!important;color:var(--lnI)!important;opacity:.62;transition:opacity .2s,scale .15s}
  html.lnN ${TB} .ib:hover,html.lnN ${TB} .ib[aria-pressed=true]{opacity:1}html.lnN ${TB} .ib:disabled{opacity:.22}
  html.lnN ${TB} .ib:active{scale:.9}
  html.lnN ${PB}{background:var(--v5bg,#d5d4d0)!important;border:0!important;box-shadow:none!important;border-radius:14px!important;left:max(var(--safe-l,0px),14px)!important;bottom:max(var(--safe-b,0px),14px)!important;color:var(--lnI)!important;transition:opacity .25s ease,translate .25s ease}
  html.lnN ${PB} .ib{color:var(--lnI)!important;opacity:.7}html.lnN ${PB} .ib:hover{opacity:1}
  html.lnN ${PB} [class*="_sep_"]{display:none!important}
  html.lnN ${PB} [class*="_count_"]{cursor:pointer;padding:0 10px!important;line-height:40px!important;height:40px;box-sizing:content-box;font-size:14px!important;font-variant-numeric:tabular-nums}
  html.lnN:not(.lnO) ${PB} > :is([aria-label="符合寬度"],[aria-label="刪除這一頁"],[aria-label="頁面總覽"],[aria-label="匯出 PDF"]){display:none!important}
  #lnMoN{all:unset;box-sizing:border-box;width:40px;height:40px;display:grid;place-items:center;border-radius:12px;cursor:pointer;color:var(--lnI);opacity:.7;-webkit-tap-highlight-color:transparent}#lnMoN:hover{opacity:1}#lnMoN svg{transition:rotate .3s cubic-bezier(.2,.8,.2,1)}html.lnO #lnMoN svg{rotate:90deg}
  #lnMoN:focus-visible{outline:2px solid var(--lnA);outline-offset:-2px}
  html.lnN #nqAI{background:#1b1b1b!important;color:#fff!important;border:0!important;box-shadow:0 0 0 1.5px rgba(255,255,255,.28)!important;transition:opacity .25s ease,scale .2s!important}html.lnN #nqAI svg{color:inherit!important;stroke:currentColor!important}
  html.lnN #nqBar{top:calc(var(--lnH) + 26px)!important}
  html.lnN #nqBar #nqThumb{width:4px!important;right:8px!important;border-radius:4px!important;background:var(--lnP,#1b1b1b)!important;box-shadow:none!important;opacity:.9!important}html.lnN #nqBar #nqThumb::after{display:none}
  html.lnN #nqBar.drag #nqThumb{width:6px!important;right:7px!important}
  html.lnN #nqBar #nqTrack{display:none}
  #lnPg{position:absolute;inset:0;pointer-events:none}#lnPg::before{content:"";position:absolute;right:9.25px;top:0;bottom:0;width:1.5px;background:var(--lnP,#1b1b1b);opacity:.22}
  #lnPg i{position:absolute;right:5.5px;width:9px;height:9px;margin-top:-4.5px;box-sizing:border-box;border-radius:50%;background:var(--lnF,#f3f3f1);border:2px solid var(--lnP,#1b1b1b);transition:scale .25s cubic-bezier(.34,1.4,.64,1),background .2s,border-color .2s}
  #lnPg i.on{background:var(--lnA);border-color:var(--lnA);scale:1.35;z-index:1}
  html.lnW ${PB},html.lnW #nqAI,html.lnW #nqBar{opacity:0!important;pointer-events:none!important}
  html.lnN #nqToast{box-shadow:none!important}
  html.lnN aside[class*="_sheet_"]:not([data-side=left]):not([data-side=right]){top:calc(var(--lnH) + 26px)!important;max-height:calc(100dvh - var(--lnH) - 40px)!important;border:0!important;border-radius:20px!important;background:var(--v5bg,#d5d4d0)!important}
  html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM){border:0!important;border-radius:18px!important;background:var(--v5bg,#d5d4d0)!important}
  /* 整頁只留一個強調色（跟著風格），面板、對話框全部是平面，不要漸層和陰影堆疊 */
  html.lnN,html.lnN body{--acc:var(--lnA)!important}
  html.lnN #nqSw{translate:0 20px;background:var(--v5bg,#d5d4d0)!important;border:0!important;box-shadow:none!important;color:var(--lnI)!important}
  html.lnN #nqWelcome,html.lnN main form.glass.solid{background:var(--v5bg,#d5d4d0)!important;border:0!important;box-shadow:none!important;color:var(--lnI)!important}
  html.lnN aside[class*="_sheet_"],html.lnN :is(#nqMoreM,#nqImgMenu,#nqPBM){box-shadow:0 10px 30px rgba(0,0,0,.14)!important}`;
  D.head.appendChild(css);

  const top = el('div', 'lnTop'), cv = el('canvas', 'lnInk'); top.setAttribute('aria-hidden', 'true'); cv.setAttribute('aria-hidden', 'true'); const cx = cv.getContext('2d');
  const bar = () => D.querySelector(TB), pbar = () => D.querySelector(PB);
  const ed = () => { try { return window.__hnqEditor && window.__hnqEditor(); } catch (e) { return null; } };

  /* ---------- 排版：跟外框左上的切換同一排放得下就一排，放不下兩排 ---------- */
  let navR = 0, lk = '';
  function navSpan() { try { if (parent === window) return 0; const n = parent.document.getElementById('nav').getBoundingClientRect(), f = window.frameElement.getBoundingClientRect(); if (!n.width || n.left > f.right - 40 || n.right < f.left + 4 || n.top > f.top + 60 || n.bottom < f.top) return 0; return n.right - f.left; } catch (e) { return 0; } }
  function layout() {
    const n = bar(), ok = !!n; H.classList.toggle('lnN', ok); if (!ok) { top.style.display = cv.style.display = 'none'; return; } top.style.display = cv.style.display = '';
    const m = n.parentElement; if (top.parentElement !== m) m.append(top, cv);
    navR = navSpan(); const two = navR > 0 && navR + 8 + n.offsetWidth + 10 > innerWidth; H.classList.toggle('lnR2', two);
    const k = [innerWidth, innerHeight, two].join(); if (k !== lk) { const first = !lk; lk = k; size(); const e = ed(); if (e && !first) try { e.fitWidth(); } catch (x) {} kick(); }
  }
  const barH = () => H.classList.contains('lnR2') ? 110 : 60;
  window.__nqTopY = () => H.classList.contains('lnN') ? barH() + 20 : 28;   /* 頁面從線的下面開始 */

  /* ---------- 那條線 ---------- */
  let W = 0, dpr = 1, raf = 0, cur = null, from = null, to = null, t0 = 0, key = '';
  function size() { W = innerWidth; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(32 * dpr); }
  const seen = (hex, bg) => { const f = h => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return isNaN(n) ? 128 : ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000; }; return Math.abs(f(hex) - f(bg)) < 38; };
  function read() {
    let U, S; try { U = window.__hnqUI.get(); S = window.__hnqSet.get(); } catch (e) { return null; } const n = bar(); if (!n) return null;
    const b = n.querySelector('button[class*="_tool_"][aria-pressed=true]') || [...n.querySelectorAll('button[class*="_tool_"]')].find(b => ({ pen: '筆', highlighter: '螢光筆', eraser: '橡皮擦', lasso: '套索', ai: 'AI 筆' })[U.tool] === b.getAttribute('aria-label')); if (!b) return { k: 'none', x: -100, c: '', w: 2 };
    const r = b.getBoundingClientRect(), s = getComputedStyle(H), ink = s.getPropertyValue('--lnI').trim() || '#1b1b1b', p = S.pens.find(p => p.id === S.activePenId) || S.pens[0], h = S.highlighters.find(p => p.id === S.activeHighlighterId) || S.highlighters[0];
    const k = U.tool === 'highlighter' ? 'hl' : U.tool === 'eraser' ? 'er' : U.tool === 'lasso' ? 'la' : U.tool === 'ai' ? 'ai' : 'pen', col = k === 'hl' ? h.style.color : k === 'pen' ? p.style.color : k === 'ai' ? s.getPropertyValue('--lnA').trim() : ink;
    return { k, x: r.left + r.width / 2, c: col, w: k === 'hl' ? 11 : k === 'pen' ? clamp(p.style.width * 1.15, 2, 7) : 2.5, ink };
  }
  /* 各工具在線下畫的樣子：回傳一串點 [相對 x, 線下 y] */
  const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), TAU = Math.PI * 2;
  const SH = {
    pen: seq(48, t => { const e = Math.sin(Math.PI * t); return [(t - .5) * 62, e * 7 * (1 - Math.cos(t * TAU * 2.5)) * .62]; }),
    hl: seq(48, t => [(t - .5) * 46, 6]),
    er: seq(48, t => [(t - .5) * 40, 0]),
    la: seq(48, t => { const a = -Math.PI / 2 + t * TAU; return [Math.cos(a) * 15 * Math.sin(Math.PI * Math.min(1, t * 6 + .01)) ** 0 , 9 + Math.sin(a) * 9]; }),
    ai: seq(48, t => { const a = -Math.PI / 2 + t * TAU; return [Math.cos(a) * 15, 9 + Math.sin(a) * 9]; }),
    none: seq(48, t => [0, 0])
  };
  function draw(now) {
    raf = 0; if (!to) return; const u = RM ? 1 : clamp((now - t0) / 420, 0, 1), e = 1 - Math.pow(1 - u, 3), a = from || to, x = mix(a.x, to.x, e), P = SH[to.k].map((p, i) => [mix(SH[a.k][i][0], p[0], e), mix(SH[a.k][i][1], p[1], e)]); cur = { ...to, x };
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, 32); cx.lineCap = cx.lineJoin = 'round'; const Y = 6, ink = to.ink || '#1b1b1b';
    const gap = mix(a.k === 'er' ? 22 : 0, to.k === 'er' ? 22 : 0, e); cx.strokeStyle = ink; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(-4, Y); if (gap > .5) { cx.lineTo(x - gap, Y); cx.moveTo(x + gap, Y); } cx.lineTo(W + 4, Y); cx.stroke();
    if (to.k === 'er') { cx.globalAlpha = .28 * e; cx.lineWidth = 2; [[-13, 5, -9, 9], [-1, 6, 2, 11], [11, 5, 14, 8]].forEach(q => { cx.beginPath(); cx.moveTo(x + q[0], Y + q[1]); cx.lineTo(x + q[2], Y + q[3]); cx.stroke(); }); cx.globalAlpha = 1; }
    else if (to.k !== 'none') { const st = () => { cx.beginPath(); P.forEach((p, i) => i ? cx.lineTo(x + p[0], Y + p[1]) : cx.moveTo(x + p[0], Y + p[1])); cx.stroke(); }; const w = mix(a.w, to.w, e);
      if (to.k === 'pen' && seen(to.c, bg())) { cx.strokeStyle = ink; cx.lineWidth = w + 2.5; st(); }   /* 筆色跟桌面太像：外面多描一圈才看得到 */
      cx.strokeStyle = to.c || ink; cx.lineWidth = w; cx.globalAlpha = to.k === 'hl' ? .85 : 1; st(); cx.globalAlpha = 1;
      if (to.k === 'ai') { cx.fillStyle = to.c; cx.beginPath(); cx.arc(x, Y + 9, 3.2 * e, 0, 7); cx.fill(); } }
    if (u < 1) kick();
  }
  const bg = () => getComputedStyle(H).getPropertyValue('--v5bg').trim() || '#d5d4d0';
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function follow() { const r = read(); if (!r) return; const k = [r.k, Math.round(r.x), r.c, r.w, r.ink, bg()].join(); if (k === key) return; const jump = !key; key = k; from = jump ? r : cur || r; to = r; t0 = performance.now() - (jump ? 1e4 : 0); if (from.k !== undefined) from = { ...from }; kick(); }

  /* ---------- 左下：更多、頁碼＝總覽 ---------- */
  const mo = el('button', 'lnMoN', '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>'); mo.type = 'button';
  const openMore = on => { H.classList.toggle('lnO', on); mo.setAttribute('aria-expanded', on); mo.setAttribute('aria-label', on ? '收起' : '更多：符合寬度、刪除這一頁、頁面總覽、匯出 PDF'); }; openMore(false);
  mo.onclick = () => openMore(!H.classList.contains('lnO'));
  addEventListener('pointerdown', e => { if (H.classList.contains('lnO') && !(e.target.closest && e.target.closest(PB))) openMore(false); }, true);
  addEventListener('click', e => { const c = e.target.closest && e.target.closest(PB + ' [class*="_count_"]'); if (c) try { window.__nqPages(); } catch (x) {} });
  function pages() { const p = pbar(); if (p && mo.parentElement !== p) p.appendChild(mo); const c = p && p.querySelector('[class*="_count_"]'); if (c && !c.title) { c.title = '頁面總覽'; } }

  /* ---------- 右邊捲動條的節點 ---------- */
  const pg = el('div', 'lnPg'); let pk = '';
  function nodes() {
    const b = D.getElementById('nqBar'), th = D.getElementById('nqThumb'), e = ed(); if (!b || !e || !e.r) return; if (pg.parentElement !== b) b.prepend(pg);
    const sl = e.r.slots, s = e.cam.scale, Hh = e.r.size.h; if (!sl.length) return; const last = sl[sl.length - 1], yM = Hh * .5, yN = Hh * .4 - (last.y + last.h) * s, sp = Math.max(1, yM - yN), T = b.clientHeight, t = th.offsetHeight;
    const step = Math.max(1, Math.ceil(sl.length / Math.max(2, T / 16))), k = [sl.length, s.toFixed(3), T, t, e.pageIndex].join(); if (k === pk) return; pk = k;
    const L = sl.length < 2 ? [] : sl.map((q, i) => i).filter(i => i % step === 0 || i === e.pageIndex); while (pg.children.length < L.length) pg.append(el('i')); while (pg.children.length > L.length) pg.lastChild.remove();
    L.forEach((i, j) => { const f = clamp((yM - (window.__nqTopY() - sl[i].y * s)) / sp, 0, 1), c = pg.children[j]; c.style.top = (f * (T - t) + t / 2).toFixed(1) + 'px'; c.classList.toggle('on', i === e.pageIndex); });
  }

  /* ---------- 桌面顏色＝整個 App 的底色；線在紙上時用看得清楚的顏色 ---------- */
  let dk = '', dkE = null;
  function desk() { const e = ed(), c = bg(); if (!e) return; try { const a = parent.document.documentElement.style.getPropertyValue('--lnA'); if (a) H.style.setProperty('--lnA', a); } catch (x) {} if (/^#[0-9a-f]{6}$/i.test(c) && (e !== dkE || c !== dk || e.desk !== c)) { dkE = e; dk = c; try { e.setDesk(c); } catch (x) {} H.style.setProperty('--desk', c, 'important'); if (e.fitted !== false) try { e.fitWidth(); } catch (x) {} }
    let p = '#f3f3f1'; try { p = window.__hnqUI && e.doc.pages[e.pageIndex].paper.color || p; } catch (x) {} let q = c; try { const z = e.r.slots[e.pageIndex]; if (z && e.cam.x + (z.x + z.w) * e.cam.scale > e.r.size.w - 14) q = p; } catch (x) {} p = q; H.style.setProperty('--lnF', p); const n = parseInt(p.slice(1, 7), 16), l = ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000; H.style.setProperty('--lnP', l > 110 ? '#1b1b1b' : '#f0eee9'); }

  /* ---------- 寫字時退開 ---------- */
  let wr = 0, wT = 0; const ink = () => { try { return /pen|highlighter|eraser/.test(window.__hnqUI.get().tool); } catch (e) { return false; } };
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button || !(e.target.tagName === 'CANVAS') || !ink()) return; clearTimeout(wT); wr = setTimeout(() => H.classList.add('lnW'), 220); }, true);
  const up = () => { clearTimeout(wr); clearTimeout(wT); wT = setTimeout(() => H.classList.remove('lnW'), 700); }; addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);

  const f0 = window.__v5Fuse; window.__v5Fuse = g => { try { f0 && f0(Object.assign({}, g, { enter: false })); } catch (e) {} setTimeout(slow, 30); };
  function slow() { if (D.hidden || !innerWidth) return; layout(); pages(); desk(); follow(); nodes(); }
  try { window.__hnqUI.subscribe && window.__hnqUI.subscribe(() => requestAnimationFrame(follow)); } catch (e) {}
  setInterval(slow, 500); setInterval(() => { if (!D.hidden) { follow(); nodes(); } }, 120); addEventListener('resize', () => setTimeout(slow, 40)); slow();
  window.__ntLineN = { slow, st: () => ({ navR, two: H.classList.contains('lnR2'), key, desk: dk }) };
})();
