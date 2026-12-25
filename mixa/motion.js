/* MIX A 過渡動畫層（12/20 Richard：「很多 UI 都沒有過渡動畫，非常怪」）
   根因：App 的彈出物（面板、遮罩、提示卡、清單、小通知）是十幾個人在不同時間各自加的，
   多數用 display:none ↔ 顯示、或直接 appendChild／remove 來開關。CSS 的 transition 對「從 display:none 變出來」
   和「整個被移除」都不會動，所以就算寫了 transition 也是「啪」一下出現、「啪」一下消失。逐個補只會越補越多（每多一個新面板又要補）。
   改法（一層通用的，不動任何面板的程式、位置或流程）：
   1. 進場：盯著畫面上「浮在上面」的東西（position fixed／absolute、或 role=dialog），一變成看得見、而且它自己沒有在動，
      就幫它淡入＋輕微放大／上移（遮罩只淡入，裡面的卡片放大）。本來就有自己動畫的不碰。
   2. 退場：被移除或被藏起來的浮動物，留一個「影子」（外觀快照，不能按、沒有 id／class，程式找不到它）淡出 0.16 秒。
      真正的元素照原本時間移除，程式行為完全不變。
   3. 狀態變化：沒寫 transition 的按鈕，顏色／框線／陰影的改變補上 0.2 秒漸變（零優先權，任何原本的設定都蓋得過它）。
   不碰：畫板、動畫舞台（分鏡 iframe、Kinema）、字幕這種一秒變好幾次的東西。系統設定「減少動態」時只淡入淡出。
   localStorage mixa_motion=0 關掉。 */
(() => {
  try { if (localStorage.getItem('mixa_motion') === '0') return; } catch (e) {}
  if (!window.MutationObserver || !Element.prototype.animate) return;
  const RM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  /* 不幫它們做進退場：畫板、待機畫面、光暈、動畫舞台、字幕、手勢提示、拖放區（自己有動畫）、計時標籤 */
  const SKIP_ID = /^(board|idle|glow|glx|grid|gst|uxHand|v15glow|sbOv|cap|label|drop|cmpHud|triThink|v15ph)$/;
  const SKIP_IN = '#board,#idle,#sbOv,iframe,canvas,svg,video,[data-kin],#cap,#label';

  const st = document.createElement('style'); st.id = 'mixaMotion';
  /* 3. 按鈕狀態漸變：:where() 是零優先權，有寫 transition 的元件維持自己的 */
  st.textContent = ':where(button,[role=button],[role=switch],[role=tab],.pill,.chip){transition:background-color .2s ease,color .2s ease,border-color .2s ease,box-shadow .2s ease,opacity .2s ease,scale .08s ease}' +
    ':where(input,select,textarea){transition:border-color .2s ease,box-shadow .2s ease,background-color .2s ease}' +
    /* 看不見（已經淡出）的思考點、狀態點、語音波紋先停住，不要在背後一直動、耗電 */
    '#triThink:not(.on) i,#gst:not(.show) i,html.lnS #vbtn .v15wv i,html.lnS #vbtn .uxR::before,html.lnS #vbtn .uxR::after{animation-play-state:paused!important}' +
    /* 語音鍵淡出後，裡面九根音條只剩「給聲音線讀音量」的用途：不用再補間，不然每一格都要重算 */
    'html.lnS #vbtn .v15wv i{transition:none!important}';
  (document.head || document.documentElement).appendChild(st);

  const vis = e => { if (!e.isConnected) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length > 0; };
  const floating = e => { if (!(e instanceof HTMLElement)) return false; if (e.getAttribute('role') === 'dialog' || e.tagName === 'DIALOG') return true;
    const p = getComputedStyle(e).position; return p === 'fixed' || p === 'absolute'; };
  const skip = e => SKIP_ID.test(e.id || '') || !!(e.closest && e.closest(SKIP_IN)) || e.dataset.moGhost === '1' || e.classList.contains('ntSoft') || !!(window.__ntFluid && window.__ntFluid.has(e));   /* app/fluid.js 在管進出的面板：這裡再做一次會在流回去之後又閃出一塊 */
  const area = e => { const r = e.getBoundingClientRect(); return r.width * r.height; };
  const bigScrim = e => { const r = e.getBoundingClientRect(); return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9; };
  /* 正在動（自己的 transition／animation，或我們剛幫它做的）就不另外加 */
  const moving = e => { try { return e.getAnimations().some(a => a.playState === 'running' || a.playState === 'pending'); } catch (x) { return false; } };
  const shown = new WeakSet();   // 目前看得見、已經處理過進場的浮動物
  const at = new WeakMap();      // 最後一次進場的時間（避免同一個東西一秒內反覆開關時一直抖）

  /* 手機切換模式的 View Transition 進行中，App 會讓輸入列裡的 animate() 丟錯（故意擋住，免得疊兩層動畫）→ 這裡接住，不要讓觀察器整批中斷 */
  /* 從手指剛按的地方來，關掉時回那裡去（12/25 Richard：每個東西都要跟另一個有關聯）。app/tap.js 記下最後按的位置 */
  const from = new WeakMap();
  const origin = (c, r) => { const t = window.__ntTap; if (!t || performance.now() - t.n > 900 || c.contains(t.t)) return null; const x = (t.x - r.left - r.width / 2) * .16, y = (t.y - r.top - r.height / 2) * .16, k = Math.min(1, 64 / (Math.hypot(x, y) || 1)); return { x: Math.round(x * k), y: Math.round(y * k) }; };
  const flow = (c, o) => { from.set(c, o); return [{ opacity: 0, translate: `${o.x}px ${o.y}px`, scale: '.86 .8' }, { opacity: 1, offset: .35 }, { translate: `${-o.x * .04}px ${-o.y * .04}px`, scale: '1.008 1.014', offset: .66 }, { opacity: 1, translate: '0 0', scale: '1 1' }]; };
  const plain = c => { const s = getComputedStyle(c); return s.scale === 'none' && (s.translate === 'none' || s.translate === '0px'); };
  function enter(e) { try { enter0(e); } catch (x) {} }
  function enter0(e) {
    if (moving(e)) return;
    const now = performance.now(); if (now - (at.get(e) || -1e9) < 120) return; at.set(e, now);
    const rm = RM(), cs = getComputedStyle(e);
    if (bigScrim(e)) {
      /* 遮罩：只淡入；裡面最大的那張卡片放大進來 */
      e.animate([{ opacity: 0 }, { opacity: cs.opacity }], { duration: 180, easing: 'ease-out' });
      let card = null, best = 0;
      for (const c of e.children) { if (!(c instanceof HTMLElement) || !vis(c)) continue; const a = area(c); if (a > best && a < innerWidth * innerHeight * 0.85) { best = a; card = c; } }
      if (card && !rm && !moving(card)) { const o = plain(card) && origin(card, card.getBoundingClientRect()); o ? card.animate(flow(card, o), { duration: 420, easing: 'cubic-bezier(.25,.7,.35,1)' }) : card.animate(lift(card, 0.94, 12), { duration: 260, easing: EASE }); }
      return;
    }
    if (rm) { e.animate([{ opacity: 0 }, { opacity: cs.opacity }], { duration: 160, easing: 'ease-out' }); return; }
    const r = e.getBoundingClientRect(), dy = r.top > innerHeight * 0.6 ? 10 : r.bottom < innerHeight * 0.3 ? -8 : 6;
    e.animate(lift(e, 0.97, dy), { duration: 220, easing: EASE });
  }
  /* 用獨立的 scale／translate 屬性（不動元素原本的 transform，例如置中的 translateX(-50%)）；元素自己有用到就只淡入 */
  function lift(e, s, dy) {
    const cs = getComputedStyle(e), op = cs.opacity, k0 = { opacity: 0 }, k1 = { opacity: op };
    if (cs.scale === 'none') { k0.scale = String(s); k1.scale = '1'; }
    if (cs.translate === 'none' || cs.translate === '0px') { k0.translate = '0 ' + dy + 'px'; k1.translate = '0 0'; }
    /* 不透明度先到（前 40%），放大／位移慢慢停：卡片半透明的時間短，看不到後面的東西透上來 */
    const mid = { opacity: op, offset: 0.4 }; if (k0.scale) mid.scale = String(s + (1 - s) * 0.75); if (k0.translate) mid.translate = '0 ' + (dy * 0.25).toFixed(1) + 'px';
    return [k0, mid, k1];
  }

  /* 2. 退場影子：外觀快照（每個元素的計算後樣式寫成行內樣式），不能按、沒有 id／class；太大的面板不做（快照要時間） */
  const PROPS = ['position', 'display', 'box-sizing', 'top', 'left', 'width', 'height', 'margin', 'padding', 'border', 'border-radius', 'background', 'background-color', 'background-image', 'color',
    'font', 'letter-spacing', 'line-height', 'text-align', 'white-space', 'box-shadow', 'opacity', 'transform', 'translate', 'scale', 'flex-direction', 'align-items', 'justify-content', 'gap',
    'flex', 'grid-template-columns', 'grid-template-rows', 'place-items', 'overflow', 'z-index', 'fill', 'stroke', 'stroke-width', 'object-fit', 'vertical-align', 'text-overflow', 'backdrop-filter', 'outline'];
  function ghost(e, parent, next) {
    if (RM() || !parent || !parent.isConnected || (e.classList && e.classList.contains('lnG'))) return;   /* 首頁題目自己會排，不留影子（並排切換時會疊在新的線上） */
    if (e.querySelector && e.querySelector('iframe,video,audio,canvas')) return;
    const all = [e, ...e.querySelectorAll('*')]; if (all.length > 160) return;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
    const g = e.cloneNode(true), gl = [g, ...g.querySelectorAll('*')];
    for (let i = 0; i < all.length; i++) { const s = getComputedStyle(all[i]), d = gl[i]; if (!d || !d.style) continue;
      let t = ''; for (const p of PROPS) { const v = s.getPropertyValue(p); if (v) t += p + ':' + v + ';'; }
      if (s.display === 'none') t += 'display:none;';
      d.removeAttribute('id'); d.removeAttribute('class'); d.removeAttribute('name'); d.removeAttribute('for');
      d.setAttribute('style', t + 'transition:none;animation:none;pointer-events:none'); }
    /* 外層：固定在原本的位置（不管原本在哪一層），保持原本的疊放高度 */
    const z = getComputedStyle(e).zIndex;
    const ecs = getComputedStyle(e), own = ecs.transform !== 'none' || (ecs.scale && ecs.scale !== 'none');
    g.style.boxSizing = 'border-box'; g.style.position = 'fixed'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px';
    g.style.width = (own ? e.offsetWidth : r.width) + 'px'; g.style.height = (own ? e.offsetHeight : r.height) + 'px';
    g.style.margin = '0'; g.style.right = 'auto'; g.style.bottom = 'auto'; g.style.transform = getComputedStyle(e).transform; g.style.translate = 'none';
    if (/(-?\d+)/.test(z)) g.style.zIndex = z;
    g.dataset.moGhost = '1'; g.setAttribute('aria-hidden', 'true'); g.inert = true;
    document.body.appendChild(g);
    /* r 已經算進元素自己的 transform，影子又保留同一個 transform → 用 translateX(-50%) 置中的卡片，影子會再往左偏半張卡
       （12/22 Richard 錄影：做成影片時小卡一直左右跳）。放好之後量一次，把差的補回來 */
    const gr = g.getBoundingClientRect();
    g.style.left = (r.left * 2 - gr.left) + 'px'; g.style.top = (r.top * 2 - gr.top) + 'px';
    const sc = bigScrim(e);
    const a = g.animate(sc ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.94 .91', translate: from.has(e) ? `${from.get(e).x * .5}px ${from.get(e).y * .5}px` : '0 0' }], { duration: sc ? 180 : 150, easing: 'ease-in', fill: 'forwards' });
    const done = () => { try { g.remove(); } catch (x) {} }; a.onfinish = done; setTimeout(done, 400);
  }

  /* 觀察：新加進來的、或改了 class／style／hidden 之後變得看得見／看不見的浮動物 */
  let busy = false;
  function look(e) {
    if (!(e instanceof HTMLElement) || skip(e)) return;
    if (!floating(e)) return;
    if (vis(e)) { if (shown.has(e)) return; if (area(e) < 900) return;
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (shown.has(a) && performance.now() - (at.get(a) || 0) < 60) { shown.add(e); return; }
      shown.add(e); enter(e); }
  }
  /* 藏起來的：用 attributeOldValue 把舊的 class／style 放回去；被移除的：放回原位。拍完快照再改回新的
     （同一個微任務內，畫面不會閃、程式看到的結果不變）。
     整批一起放回去、一起量、再一起復原：以前一個一個來，每個都要重算整頁樣式一次，按麥克風時十幾個東西一起退場就卡住 */
  const forget = e => { shown.delete(e); e.querySelectorAll('*').forEach(c => shown.delete(c)); };
  function leave(hidden, removed) {
    const H = [], G = [];
    for (const [e, attr, old] of hidden) { if (!shown.has(e)) continue; forget(e); if (!skip(e) && e.isConnected) H.push({ e, attr, old, cur: e.getAttribute(attr) }); }
    for (const [n, parent, next] of removed) { if (!(n instanceof HTMLElement) || !shown.has(n)) continue; forget(n);
      if (parent && parent.isConnected && !n.isConnected && !n.querySelector('iframe,video,audio,canvas')) G.push({ n, parent, next }); }
    if (!H.length && !G.length) return;
    const put = (e, attr, v) => v === null ? e.removeAttribute(attr) : e.setAttribute(attr, v);
    busy = true;
    try {
      for (const x of H) put(x.e, x.attr, x.old);
      for (const x of G.slice().reverse()) if (!x.n.isConnected) x.parent.insertBefore(x.n, x.next && x.next.parentNode === x.parent ? x.next : null);
      const L = [...H.map(x => [x.e, x.e.parentNode, x.e.nextSibling]), ...G.map(x => [x.n, x.parent, x.next])].filter(x => !skip(x[0]) && vis(x[0]) && area(x[0]) >= 900);
      for (const x of L) try { ghost(...x); } catch (e) {}
    } catch (e) {} finally {
      for (const x of G) try { x.n.remove(); } catch (e) {}
      for (const x of H) put(x.e, x.attr, x.cur);
      busy = false;
    }
  }
  /* 改大小（並排進出、轉向）時十幾個元件一起換位置，每一批都強迫重算整頁樣式，並排動畫就卡住。
     這段時間不做進退場（外框自己有整頁的過渡），停下來再一次補記「誰現在看得見」 */
  let quietTo = 0, late = new Set(), lateT = 0;
  addEventListener('resize', () => { quietTo = performance.now() + 900; }, true);
  function catchUp() { lateT = 0; const L = late; late = new Set(); L.forEach(e => { if (!(e instanceof HTMLElement) || !e.isConnected || skip(e)) return; if (floating(e)) vis(e) ? shown.add(e) : shown.delete(e); for (const c of e.children) if (floating(c) && !skip(c) && vis(c)) shown.add(c); }); }
  /* 進場檢查集中到下一格畫出來之前做一次。以前每一批變動都當場量一次整頁樣式，
     老師換圖時一格裡重算好幾次（慢 4 倍時單次卡 0.14 秒）；晚到同一格內做，畫面看到的一樣 */
  let soon = new Set(), opened = new Set(), soonT = 0;
  function settle() {
    soonT = 0; const A = soon, O = opened; soon = new Set(); opened = new Set();
    if (performance.now() < quietTo) { A.forEach(n => late.add(n)); O.forEach(n => late.add(n)); if (!lateT) lateT = setTimeout(catchUp, 1000); return; }
    A.forEach(n => { if (n.isConnected) look(n); });
    O.forEach(e => { if (!e.isConnected) return; look(e);
      /* 父層一打開，裡面浮著的子元件（例如遮罩裡的卡片）也算進來 */
      if (vis(e)) for (const c of e.children) if (c instanceof HTMLElement && !shown.has(c) && floating(c) && vis(c)) shown.add(c); });
  }
  const mo = new MutationObserver(ms => {
    if (busy) return;
    if (performance.now() < quietTo) { for (const m of ms) { late.add(m.target); m.addedNodes.forEach(n => late.add(n)); } if (!lateT) lateT = setTimeout(catchUp, 1000); return; }
    const seen = new Map(), removed = [];
    for (const m of ms) {
      if (m.type === 'childList') {
        m.removedNodes.forEach(n => { if (n instanceof HTMLElement) removed.push([n, m.target, m.nextSibling]); });
        m.addedNodes.forEach(n => { if (n instanceof HTMLElement && n.dataset.moGhost !== '1') soon.add(n); });
      } else if (!seen.has(m.target)) seen.set(m.target, m);
    }
    const hidden = [];
    for (const [e, m] of seen) {
      if (!(e instanceof HTMLElement) || e.dataset.moGhost === '1') continue;
      if (shown.has(e) && !vis(e)) hidden.push([e, m.attributeName, m.oldValue]);
      else if (!(e.closest && e.closest(SKIP_IN))) opened.add(e);
    }
    leave(hidden, removed);
    if ((soon.size || opened.size) && !soonT) soonT = document.hidden ? setTimeout(settle, 30) : requestAnimationFrame(settle);
    mo.takeRecords();   // 我們自己放回去又拿掉造成的紀錄丟掉
  });
  function boot() {
    /* 一開始就在畫面上的先記起來（不幫它們做進場，免得一打開頁面全部在飄） */
    document.querySelectorAll('body *').forEach(e => { if (e instanceof HTMLElement && floating(e) && vis(e)) shown.add(e); });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
  }
  /* 開啟時整頁還蓋著（html.ntBoot），十幾支程式輪流加元件，每一批都要重算整頁樣式才知道有沒有浮出來 → 平板開啟多花約 0.7 秒，卻沒人看得到。
     等開啟畫面淡入後才開始盯。 */
  const wait = () => document.documentElement.classList.contains('ntBoot') && performance.now() < 9000 ? setTimeout(wait, 120) : boot();
  if (document.body) setTimeout(wait, 0); else document.addEventListener('DOMContentLoaded', () => setTimeout(wait, 0));
})();
