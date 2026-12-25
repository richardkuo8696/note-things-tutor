/* 按鍵和聲音線的連貫動畫（12/22 Richard：按麥克風只有它在轉，旁邊的鍵直接瞬移；要有連貫動畫感）
   根因（逐格錄出來的）：
   1. 語音鍵的寬度過渡被 ux.js 後來整組改寫的 transition 蓋掉 → 圓變膠囊只用一格。
   2. 旁邊的鍵靠 0.3 秒、0.5 秒輪詢才重排 → 先被膠囊壓住，再跳過去；首頁的線也要等 0.4 秒輪詢才開始動。
   3. 連線那段只有光圈在轉，要等連上才一次換完版面。
   做法：html.lnGo＝「按下去到結束」這整段。按下的當下就換版面，語音鍵用寬度過渡，旁邊的鍵每一格跟著它；換位置的鍵從舊位置滑到新位置。
   只管外觀，不碰語音連線；連線失敗 0.9 秒內沒進入連線狀態就自己回到首頁。nt_line=0 時整支不跑。 */
(() => {
  const LN = window.__ntLine; if (!LN) return;
  const H = document.documentElement, B = document.body, $ = i => document.getElementById(i), RM = matchMedia('(prefers-reduced-motion:reduce)');
  const EZ = 'cubic-bezier(.3,.75,.2,1)', T = 480, st = document.createElement('style'); st.id = 'lnFlowCss';
  const mic = 'width .48s ' + EZ + ',height .48s ' + EZ + ',background-color .2s ease,box-shadow .25s ease,scale .18s cubic-bezier(.3,1.5,.5,1)';
  st.textContent = `
  html.ln body.ux #vbtn#vbtn#vbtn#vbtn{transition:${mic}!important}
  html.ln.lnGo body:not(.v15m) #vbtn#vbtn{width:184px!important}
  html.lnGo #vbtn#vbtn svg{opacity:0!important;transform:scale(.5)!important}html.lnGo #vbtn#vbtn .v15wv{opacity:1!important}
  html.ln:not(.lnGo) #vbtn .v15wv{opacity:0!important;transition:opacity .12s!important}
  html.lnGo body[data-ux=conn] #vbtn .v15wv i{animation:lnConn 1.1s ease-in-out infinite}
  ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `html.lnGo body[data-ux=conn] #vbtn .v15wv i:nth-child(${i}){animation-delay:${(i * .09).toFixed(2)}s}`).join('')}
  @keyframes lnConn{0%,60%,100%{transform:scaleY(.14)}30%{transform:scaleY(.5)}}
  html.ln body :is(#mxKb,#mxMicP){transition:opacity .28s ease,visibility .28s,translate .42s ${EZ},scale .42s ${EZ},background-color .25s,color .25s!important}
  html.ln body.u2home:not(.v15m) #mxMicP{translate:-62px 0;scale:.5}
  html.ln body #cvBar{transition:opacity .35s ease,visibility .35s,translate .42s ${EZ}}
  html.ln body.u2home:not(.v15m) #cvBar{translate:18px 0}
  html.ln body #nttBtn#nttBtn{interpolate-size:allow-keywords;overflow:hidden;transition:top .42s ${EZ},width .48s ${EZ},padding .48s ${EZ},opacity .3s ease,visibility .3s,scale .15s,background-color .2s,color .2s!important}
  html.ln body #nttBtn svg{flex:none}html.ln body #nttBtn span{transition:opacity .22s ease}html.ln body:not(.v15m):not(.u2home) #nttBtn span{opacity:0}
  html.ln body.v15m #v15kb #agPlus#agPlus{max-width:52px;max-height:52px;transition:width .48s ${EZ},height .48s ${EZ},max-width .48s ${EZ},max-height .48s ${EZ},opacity .22s ease,background .2s,rotate .4s!important}
  html.ln body.v15m #v15kb{transition:width .45s ${EZ},left .45s ${EZ},right .45s ${EZ},padding .45s ${EZ},gap .48s ${EZ}}
  /* 手機上課中「＋」留著：打字、拍照都在裡面，以前一開始上課就收掉，要先結束才能拍題目 */
  html.ln body.v15m:is(.live,.v15m):not(.agnv):not(.agtype) #v15kb#v15kb#v15kb{gap:8px!important}
  html.ln body.v15m:not(.agnv):not(.agtype) #v15kb#v15kb#v15kb #agPlus#agPlus#agPlus{width:52px!important;height:52px!important;max-width:52px!important;max-height:52px!important;opacity:1;pointer-events:auto}
  html.ln body.v15m.v15land:not(.agnv):not(.agtype) #agMenu#agMenu{top:66px;bottom:auto!important;max-height:calc(100vh - 82px)!important}   /* 橫拿時膠囊是直的，用它的高度當底邊會把選單切掉一半 */
  html.ln.lnS body.v15m #v15kb#v15kb #agPlus#agPlus#agPlus{pointer-events:none}
  html.ln.lnGo body.v15m:not(.agnv):not(.agtype):not(.v15land) #v15kb#v15kb #vbtn#vbtn#vbtn{flex:none!important;width:148px!important;height:52px!important;border-radius:26px!important}
  html.ln.lnGo body.v15m.v15land:not(.agnv):not(.agtype) #v15kb#v15kb #vbtn#vbtn#vbtn{flex:none!important;width:52px!important;height:96px!important;border-radius:26px!important}
  @media(prefers-reduced-motion:reduce){html.ln body :is(#vbtn#vbtn#vbtn#vbtn,#mxKb,#mxMicP,#cvBar,#nttBtn#nttBtn,#v15kb,#agPlus){transition:none!important}}`;
  document.head.append(st);

  const phone = () => B.classList.contains('v15m'), quiet = () => B.classList.contains('quiet'), box = e => { const r = e && e.getBoundingClientRect(); return r && r.width && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
  const run = (e, k, o) => { if (!e || RM.matches || !e.animate) return null; return e.animate(k, Object.assign({ duration: T, easing: EZ }, o)); };

  /* ---------- 旁邊的鍵每一格跟著語音鍵（量排版位置，不含按下縮小） ---------- */
  let ro = null;
  const follow = () => { const v = $('vbtn'), k = $('mxKb'), p = v && v.offsetParent; if (!p || !k || phone() || quiet() || !v.offsetWidth) return; const q = p.getBoundingClientRect(), x = Math.round(q.left + p.clientLeft + v.offsetLeft - 74) + 'px'; if (k.style.left !== x) k.style.left = x; };
  const watch = () => { const v = $('vbtn'); if (!v || !window.ResizeObserver || (ro && ro.v === v)) return; ro && ro.disconnect(); ro = new ResizeObserver(follow); ro.v = v; ro.observe(v); };

  /* ---------- 首頁的「＋」和上課的工具列是同一個東西：開始時飛過去再展開 ---------- */
  const plus = () => box(document.querySelector('#inkBar button[data-t=add]'));
  function fly(old) {
    const bar = $('inkBar'); bar && bar.getAnimations().forEach(a => { if (a.id === 'lnFly') a.cancel(); });   /* 還在飛的先停，不然會把飛到一半的位置算成終點 */
    const p = plus(); if (!old || !bar || !p || phone()) return; const r = bar.getBoundingClientRect(), dx = old.left + old.width / 2 - p.left - p.width / 2, dy = old.top + old.height / 2 - p.top - p.height / 2; if (Math.hypot(dx, dy) < 3) return;
    const k = [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], big = r.height > p.height * 1.6; if (big) { k[0].clipPath = `inset(${p.top - r.top}px ${r.right - p.right}px ${r.bottom - p.bottom}px ${p.left - r.left}px round 22px)`; k.splice(1, 0, { translate: '0 0', clipPath: k[0].clipPath, offset: .68, easing: EZ }); k[2].clipPath = 'inset(-30px -30px -30px -30px round 40px)'; }
    const a = run(bar, k, { duration: big ? 720 : 560 }); if (a) a.id = 'lnFly';
  }

  /* ---------- 開始／結束 ---------- */
  let hold = 0, bye = 0, tm = 0;
  const want = () => { const n = performance.now(); if (n < bye) return false; return B.classList.contains('live') || (!quiet() && (B.dataset.ux === 'conn' || n < hold)); };
  /* 回到首頁時，直的工具列原本一格就不見 → 留一份影子往右淡出（外觀照抄，因為換成首頁後它的樣式就變了） */
  const KEEP = ['display', 'placeItems', 'width', 'height', 'margin', 'padding', 'border', 'borderRadius', 'background', 'color', 'opacity', 'fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'boxShadow', 'boxSizing'];
  function ghost(e) {
    const r = e && e.getBoundingClientRect(), c = r && getComputedStyle(e); if (!r || r.height < 90 || +c.opacity < .4 || RM.matches) return null;
    const g = e.cloneNode(true), a = e.querySelectorAll('*'); g.querySelectorAll('*').forEach((n, i) => { const q = getComputedStyle(a[i]); KEEP.forEach(k => { n.style[k] = q[k]; }); });
    g.removeAttribute('id'); g.inert = true; g.style.cssText = `position:fixed;z-index:19;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:${c.gap};padding:${c.padding};border-radius:${c.borderRadius};background:${c.background};box-shadow:${c.boxShadow};pointer-events:none`; return g;
  }
  function sync() {
    watch(); const on = want(); if (H.classList.contains('lnGo') === on) return; const old = plus(), gh = on || phone() ? null : ghost($('inkBar'));
    H.classList.toggle('lnGo', on); try { window.__u2home && window.__u2home(); } catch (e) {} LN.tick(); follow(); if (gh && B.classList.contains('u2home')) { B.append(gh); const a = run(gh, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '18px 0' }], { duration: 260, fill: 'forwards' }); if (a) a.onfinish = () => gh.remove(); else gh.remove(); }
    if (on) fly(old); else if (!phone()) run(document.querySelector('#inkBar button[data-t=add]'), [{ scale: .3, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 340, delay: 150, fill: 'backwards' });   /* 等語音鍵縮回圓形才冒出來，不然會壓在膠囊上 */
  }
  const later = ms => { clearTimeout(tm); tm = setTimeout(sync, ms); };
  addEventListener('click', e => { const v = e.target.closest && e.target.closest('#vbtn'); if (!v || quiet()) return; const n = performance.now(); if (want()) { bye = n + 700; hold = 0; later(720); } else { bye = 0; hold = n + 900; later(920); } sync(); }, true);

  /* ---------- 切打字／切回語音（平板）：打字鍵滑到中間接住語音鍵的位置，再從那裡展開成輸入列；切回來反過來 ---------- */
  const mid = (e, x) => { const r = box(e); return r ? x - r.left - r.width / 2 : 0; }, cap = p => `inset(0 ${Math.max(0, (p.offsetWidth - 90) / 2)}px round 30px)`, open = 'inset(-40px -40px -40px -40px round 40px)';
  const inBar = () => [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth);
  let away = []; const back = () => { away.forEach(a => a && a.cancel()); away = []; };
  const gather = () => { const v = box($('vbtn')); if (!v || phone()) return; const x = v.left + v.width / 2; back(); away = [run($('mxKb'), [{}, { translate: mid($('mxKb'), x) + 'px 0', scale: 1.15 }], { duration: 230, fill: 'forwards' }), box($('mxMicP')) && run($('mxMicP'), [{}, { translate: mid($('mxMicP'), x) * .8 + 'px 0', scale: .5, opacity: 0 }], { duration: 230, fill: 'forwards' })]; setTimeout(back, 900); };
  /* 晚一拍才放，蓋過原本 0.19 秒就淡光的退場：收成小圓以前都看得見，中間不會空一塊 */
  const shut = () => setTimeout(() => { const p = inBar(); if (!p || phone()) return; back(); away = [run(p, [{ clipPath: open, opacity: 1, scale: 1, translate: '0 0' }, { clipPath: cap(p), opacity: 1, scale: 1, translate: '0 0' }], { duration: 230, fill: 'forwards' })]; setTimeout(back, 900); }, 0);
  addEventListener('click', e => { if (!e.target.closest) return; if (e.target.closest('#mxKb')) gather(); else if (e.target.closest('.mxVoice') && quiet()) shut(); }, true);
  let q0 = quiet();
  const mode = () => { const q = quiet(); if (q === q0) return; q0 = q; const old = plus(); back(); LN.tick(); if (phone()) return; run($('cvBar'), [{ opacity: 0, translate: q ? '0 -8px' : '0 8px' }, { opacity: 0, translate: q ? '0 -8px' : '0 8px', offset: .3 }, {}], { duration: 420 }); fly(old);
    if (q) { const p = inBar(); p && run(p, [{ clipPath: cap(p) }, { clipPath: open }], { duration: 420 }); }
    else { follow(); const v = $('vbtn'), o = v && v.offsetParent, x = o ? o.getBoundingClientRect().left + v.offsetLeft + v.offsetWidth / 2 : innerWidth / 2; [$('mxKb'), $('mxMicP')].filter(box).forEach(e => run(e, [{ translate: mid(e, x) * .8 + 'px 0', scale: .6, opacity: 0 }, { opacity: 1, offset: .4 }, {}], { duration: 380 })); } };

  /* 暫停收音：圖示換掉時整顆鍵輕輕彈一下，顏色一起過渡 */
  let p0 = B.classList.contains('mxMicPaused');
  const pause = () => { const p = B.classList.contains('mxMicPaused'); if (p === p0) return; p0 = p; const b = $('mxMicP'); if (box(b)) run(b, [{ scale: 1 }, { scale: 1.14, offset: .35 }, { scale: 1 }], { duration: 320 }); };

  /* 上課、下課換畫面：家教模式那顆從原本的高度走到新的位置（定位方式從 top 換成 bottom，transition 接不起來，所以量兩次補上） */
  let tb = null, uh = B.classList.contains('u2home'); addEventListener('pointerdown', () => { const b = $('nttBtn'); tb = b && +getComputedStyle(b).opacity > .5 ? b.getBoundingClientRect() : null; }, { capture: true, passive: true });
  const move = () => { const u = B.classList.contains('u2home'); if (u === uh) return; uh = u; const b = $('nttBtn'), a = tb; if (!b || !a) return; const r = b.getBoundingClientRect(), y = a.top - r.top, x = a.left - r.left; if (Math.abs(x) + Math.abs(y) > 3) run(b, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }]); };

  new MutationObserver(() => { mode(); pause(); move(); sync(); }).observe(B, { attributes: true, attributeFilter: ['class', 'data-ux'] });
  watch(); sync();
})();
