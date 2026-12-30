/* 即時折射（12/30 晚 Richard：只有學習頁那排鍵像液態玻璃，其他都像毛玻璃）。
   網頁元素沒辦法當貼圖抓下來，glass.js 的畫布折射不到字和圖卡；這裡改用瀏覽器自己的 backdrop-filter 接一段 SVG 位移：
   每一種大小算一張「這一點的光從哪裡來」的圖（和 glass.js 同一條司乃耳公式），底下是什麼就彎什麼，捲動也跟著，不用重抓。
   - 靠邊清楚、彎得多；中間糊一點，字才讀得到。紅綠藍彎的角度差一點（色散）。
   - 只有 Chromium 系（電腦、三星）看得懂；iPad、Firefox 不掛 lqS，退回 glass.js 的靜態玻璃和選單快照。
   - 樣式寫在樣式表、只把濾鏡編號放在 --lqf：fluid.js 會改寫元素上的 backdrop-filter，不能跟它搶。
   - 筆記工具列：電腦用這裡的；觸控平板仍由 edge-veil.js 畫（寫字時不能多一層濾鏡）。
   白底上看得出玻璃靠的是：上緣暖、下緣冷的折射色，一圈亮邊，和比較深的影子。 */
(() => {
  'use strict';
  const H = document.documentElement, P = window.LINE_PAGE, sm = () => H.classList.contains('ntSm'); if (P === 'phone' || !window.__ntOpt || (window.__ntPace && window.__ntPace.cheap)) return; try { if (localStorage.getItem('nt_glass') === '0') return; } catch (e) {}
  if (!/Chrom(e|ium)\//.test(navigator.userAgent) || /iPad|iPhone|Firefox/.test(navigator.userAgent) || !CSS.supports('backdrop-filter', 'url(#a)')) return;
  /* 整個介面的清單（和 kit.js 的分類對得起來；加新元件時兩邊都要加）。
     key 浮著的鍵、bar 橫列、panel 面板與選單：有濾鏡。in 面板裡面的鍵、卡片、選項：玻璃不疊玻璃，只有邊光和透，不掛濾鏡。main 主要鍵：有顏色的玻璃。bead 選取框 */
  const SET = {
    shell: [['bar', '#nav>.lqB'], ['bead', '#segi'], ['panel', '#menu,#set'], ['in', '#set button,#menu button']],
    learn: [['main', '.lnPill:not(.w),#settings button:is(.pri,.go,#ssave),#ntAgentPanel button:is(.pri,.go),.ntq-btns button.pri,#ntt button:is(.p,.sel):not(.t,.x),#ntGate form button,.mxBtn.pri,#nttEnd button.p'],
      ['key', '#lnMo,#lnRc,#lnTip,.lnPill.w,#cvBar button,#solveBar button'], ['bar', '#v15kb,body:not(.u2home) #inkBar'],
      ['panel', '#lnMenu,#settings,#clov,#cvPanel,#catDel,#agMenu,#ntAgentPanel,.ntq-card,#nttEnd,.mxCard,#ntGate .bx,#setp'],
      ['in', '#lnMenu .tl button,#lnMenu .sg button,.lnStart button,.mgCup,#mxRec .it,#settings button,#ntAgentPanel button,.ntq-btns button,#ntt button:not(.t,.x),.mxBtn,#nttEnd button,#catDel button,#clov .it']],
    notes: [['main', '#ntFiles .nfBtn.pri,#hoGo,#hoSave,#v5Add,section[aria-label="AI 整理"] [class*="_primary_"]'], ['key', '#ntFiles .nfBtn,#ntFiles .nfMini:not(.ico),#v5Gear'],
      ['bar', '#nqImgBar,#nqSnap .bar' + (sm() ? '' : ',main > nav[aria-label="工具列"],main > div.glass.solid:has(> button[aria-label="頁面總覽"])')], ...(sm() ? [] : [['main', '#nqAI'], ['panel', '[class*="_dock_"] form']]), ['panel', '#nqMoreM,#nqImgMenu,#nqPBM,#lnPgM,#v5Pop,#nqPg .menu,#nqPg .sh,aside[class*="_sheet_"],#nfDlg .nfSheet,#ntHo .hoSheet,section[aria-label="AI 整理"],#nqWelcome'],
      ['in', '#nfFolders button,#ntHo .hoChips button,#ntHo .hoCont,#nfDlg .nfOpts button,aside[class*="_sheet_"] :is([class*="_preset_"],[class*="_brushBtn_"],[class*="_preview_"]),section[aria-label="AI 整理"] button']]
  }[P] || [];
  /* 選取框底下是半透明的切換列：三色分開再疊回來透明度會算錯（變灰），所以它不分色 */
  /* b 斜面寬、t 厚、f 中間多糊、c 色散、z 放大 */
  const K = { bar: { b: 19, t: 20, f: 1.6, c: .07 }, key: { b: 17, t: 17, f: 1.2, c: .08 }, panel: { b: 30, t: 34, f: 5, c: .06 }, main: { b: 17, t: 17, f: 1.2, c: .08 }, bead: { b: 9, t: 13, f: 0, c: 0 } };
  const NS = 'http://www.w3.org/2000/svg', el = (n, a, ...k) => { const e = document.createElementNS(NS, n); for (const x in a) e.setAttribute(x, a[x]); e.append(...k); return e; };
  let svg = null; const have = new Map(); let no = 0;
  const bend = (u, b, t) => { const y = Math.pow(Math.max(1 - u ** 4, 1e-4), .25), h = Math.atan(Math.min(u ** 3 / y ** 3, 9)); return (y * b * .55 + t) * Math.tan(h - Math.asin(Math.sin(h) / 1.5)); };
  function maps(w, h, r, k) {
    const c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = w; c.height = m.height = h; const x = c.getContext('2d'), y = m.getContext('2d'), D = x.createImageData(w, h), E = y.createImageData(w, h), d = D.data, e = E.data, b = Math.min(k.b, Math.min(w, h) / 2 * .98), top = bend(.985, b, k.t) + (k.z || 0) * w / 2, S = top * 2.04;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4, px = i + .5 - w / 2, py = j + .5 - h / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r; let gx = 0, gy = 0, s;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); s = l - r; gx = qx / l; gy = qy / l; } else if (qx > qy) { s = qx - r; gx = 1; } else { s = qy - r; gy = 1; }
      const u = Math.min(.985, Math.max(0, 1 + s / b)), a = u > 0 ? bend(u, b, k.t) : 0; let vx = -gx * Math.sign(px) * a, vy = -gy * Math.sign(py) * a; if (k.z) { vx -= px * k.z; vy -= py * k.z; }
      d[o] = 127.5 + vx / S * 255; d[o + 1] = 127.5 + vy / S * 255; d[o + 2] = 0; d[o + 3] = 255; const z = Math.min(1, Math.max(0, (u - .12) / .55)); e[o] = e[o + 1] = e[o + 2] = 255; e[o + 3] = 255 * z * z * (3 - 2 * z);
    }
    x.putImageData(D, 0, 0); y.putImageData(E, 0, 0); return [c.toDataURL(), m.toDataURL(), S];
  }
  function filter(w, h, r, kind) {
    const key = [w, h, r, kind].join(); let id = have.get(key); if (id) return id; const k = K[kind], [map, rim, S] = maps(w, h, r, k); id = 'lq' + (++no);
    if (!svg) { svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'; svg.dataset.moGhost = svg.dataset.nqGhost = '1'; H.appendChild(svg); }
    const box = { x: 0, y: 0, width: w, height: h }, im = (u, n) => el('feImage', { ...box, href: u, preserveAspectRatio: 'none', result: n }), mv = (s, n) => el('feDisplacementMap', { in: 'SourceGraphic', in2: 'm', scale: (S * s).toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: n }), only = (a, n, i) => el('feColorMatrix', { in: a, type: 'matrix', values: [0, 1, 2].map(q => [0, 1, 2, 3, 4].map(z => z === i && q === i ? 1 : 0).join(' ')).join(' ') + ' 0 0 0 0 1 0'.slice(2), result: n });
    const f = el('filter', { id, ...box, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, im(map, 'm'), ...!k.c ? [mv(1, 'c')] : [mv(1 - k.c, 'r0'), only('r0', 'r', 0), mv(1, 'g0'), only('g0', 'g', 1), mv(1 + k.c, 'b0'), only('b0', 'b', 2), el('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }), el('feBlend', { in: 'rg', in2: 'b', mode: 'screen', result: 'c' })]);
    if (k.f) f.append(im(rim, 'e'), el('feComposite', { in: 'c', in2: 'e', operator: 'in', result: 'sharp' }), el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: k.f, edgeMode: 'duplicate', result: 'soft' }), el('feMerge', {}, el('feMergeNode', { in: 'soft' }), el('feMergeNode', { in: 'sharp' })));
    svg.append(f); have.set(key, id); if (have.size > 60) { const [a, b] = have.entries().next().value; if (!document.querySelector(`[data-lq-id="${b}"]`)) { have.delete(a); const o = document.getElementById(b); o && o.remove(); } } return id;
  }
  const Z = ':not(#_#_#_#_#_#_#_#_)', X = 'html.gd.lqS' + Z, st = document.createElement('style');
  st.textContent = `${X}{--lqT:var(--gdPanF,#faf9f6);--lqK:linear-gradient(168deg,rgba(255,255,255,.55),rgba(255,255,255,.14) 34%,rgba(255,255,255,.06) 62%,rgba(228,231,238,.34));
      --lqE:inset 0 0 0 .8px rgba(255,255,255,.95),inset 1.6px 1.8px 1.2px -.6px #fff,inset -1.6px -1.8px 1.2px -.6px rgba(255,255,255,.95),inset 0 4px 5px -4px rgba(120,96,52,.30),inset 0 -4px 6px -4px rgba(72,88,122,.34),inset 4px 0 5px -4px rgba(96,86,66,.20),inset -4px 0 5px -4px rgba(72,86,116,.24),0 0 0 .8px rgba(52,42,22,.19);--lqD:0 2px 5px rgba(40,30,12,.09),0 12px 26px -10px rgba(40,30,12,.34);--lqDp:0 3px 8px rgba(40,30,12,.08),0 26px 54px -20px rgba(40,30,12,.42)}
    html.gd.gdK.lqS${Z}{${P === 'notes' ? '--lqBt:64%;' : ''}--lqPt:80%;--lqK:linear-gradient(168deg,rgba(255,255,255,.13),rgba(255,255,255,.035) 40%,rgba(255,255,255,.02) 62%,rgba(200,214,240,.085));
      --lqE:inset 0 0 0 .8px rgba(255,255,255,.16),inset 1.5px 1.7px 1.1px -.6px rgba(255,255,255,.72),inset -1.5px -1.7px 1.1px -.6px rgba(255,255,255,.46),inset 0 5px 7px -5px rgba(255,232,190,.30),inset 0 -5px 8px -5px rgba(190,208,244,.32),0 0 0 .8px rgba(0,0,0,.5);--lqD:0 12px 26px -10px rgba(0,0,0,.8);--lqDp:0 28px 60px -20px rgba(0,0,0,.9)}
    ${X} [data-lq]:not([data-lq=in]){-webkit-backdrop-filter:none!important;backdrop-filter:none!important}${X} [data-lq-v]:not([data-lq=in],[data-lq-n]){-webkit-backdrop-filter:var(--lqf)!important;backdrop-filter:var(--lqf)!important}
    ${X} [data-lq]:not([data-lq=in]){border-color:transparent!important;outline-color:transparent}
    ${X} :is([data-lq=key],[data-lq=bar]){background:var(--lqK),color-mix(in srgb,var(--lqT) var(--lqBt,26%),transparent)!important;box-shadow:var(--lqE),var(--lqD)!important}
    ${X} [data-lq=panel]{background:var(--lqK),color-mix(in srgb,var(--lqT) var(--lqPt,56%),transparent)!important;box-shadow:var(--lqE),var(--lqDp)!important}
    ${X} [data-lq=main]{background:linear-gradient(168deg,rgba(255,255,255,.17),rgba(255,255,255,.03) 40%,rgba(255,255,255,0) 62%,rgba(255,255,255,.09)),color-mix(in srgb,var(--lqM) 82%,transparent)!important;box-shadow:var(--lqE),var(--lqD)!important;color:var(--lqMo)!important}${X} [data-lq=main] :is(svg,span,b){color:inherit!important}
    ${X} [data-lq=in]{background:var(--lqK),color-mix(in srgb,var(--lqT) 20%,transparent)!important;box-shadow:var(--lqE)!important;border-color:transparent!important;outline-color:transparent}
    ${X} [data-lq=in]:is(.on,.cur,[aria-pressed=true],[aria-checked=true]){background:var(--lqK),color-mix(in srgb,var(--lqP) 18%,transparent)!important;box-shadow:inset 0 0 0 1.4px color-mix(in srgb,var(--lqP) 78%,transparent),var(--lqE)!important}
    ${X} #nqAI{--lqM:var(--lqP);--lqMo:var(--lqOn)}
    ${X} :is(#lnSetNav,#nfFolders,.nfOpts,#menu,aside[class*="_sheet_"]) [data-lq=in]:not(.on,[aria-pressed=true],[aria-checked=true]){background:none!important;box-shadow:none!important}
    ${X} #settings>.lnSnC{background:none!important;box-shadow:none!important;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}${X} #settings>.lnSnC+.lnSnC{display:none!important}${X} :is(#settings>.row:has(#sclose),#ntHo .hoMini .hoTiny){background:none!important;box-shadow:none!important;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);-webkit-mask:linear-gradient(transparent,#000 26px);mask:linear-gradient(transparent,#000 26px)}
    ${X} #nav{overflow:visible!important;background:none!important;box-shadow:none!important;border-color:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}${X} #nav>.lqB{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1}${X} #seg{position:relative;overflow:visible!important}${X} #nav #segi[data-lq=bead]{z-index:3;pointer-events:none;background:var(--lqK)!important;box-shadow:var(--lqE),0 4px 12px -4px rgba(20,14,4,.36)!important;border-radius:19px!important}`;
  document.head.appendChild(st); H.classList.add('lqS');
  const fit = e => { const kind = e.dataset.lq, w = e.offsetWidth, h = e.offsetHeight; if (w < 12 || h < 12 || w * h > 9e5) return; const r = Math.min(w / 2, h / 2, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0), id = filter(w, h, Math.round(r), kind); if (e.dataset.lqId === id) return; e.dataset.lqId = id; e.style.setProperty('--lqf', `url(#${id})`); };
  /* 主色：和 glass.js 的 tone() 一樣（紙本是朱紅印章） */
  const hue = () => { const k = H.dataset.lk || '', d = H.classList.contains('gdK'), v = (k === 'paper' ? '#b8452f' : k ? getComputedStyle(H).getPropertyValue('--gdLn').trim() : d ? '#d9b873' : '#b98d3c'), m = /^#(\w{6})/.exec(v), c = m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16)) : [185, 141, 60]; H.style.setProperty('--lqP', `rgb(${c})`); H.style.setProperty('--lqM', k || d ? `rgb(${c})` : '#1d1a15'); H.style.setProperty('--lqMo', k || d ? (c[0] * .3 + c[1] * .59 + c[2] * .11 > 163 ? '#1c1710' : '#ffffff') : '#f3e3bd'); H.style.setProperty('--lqOn', c[0] * .3 + c[1] * .59 + c[2] * .11 > 163 ? '#1c1710' : '#ffffff'); };
  let hk = ''; const re = () => { const k = H.classList.contains('gdK') + (H.dataset.lk || '') + H.classList.contains('gd'); if (k !== hk) { hk = k; hue(); } }; re(); new MutationObserver(re).observe(H, { attributes: true, attributeFilter: ['class', 'data-lk'] });
  const ro = new ResizeObserver(l => l.forEach(q => fit(q.target)));
  const INP = SET.filter(q => q[0] === 'panel').map(q => q[1]).join();   /* 面板裡面的鍵不再掛濾鏡（玻璃不疊玻璃） */
  const scan = () => { for (const [k, s] of SET) document.querySelectorAll(s).forEach(e => { if (e.dataset.lq) return; const n = INP && k !== 'panel' && k !== 'bead' && e.parentElement && e.parentElement.closest(INP); if (n) { if (k === 'main') { e.dataset.lq = k; e.dataset.lqN = '1'; return; } e.dataset.lq = 'in'; return; } e.dataset.lq = k; if (k !== 'in') ro.observe(e, { box: 'border-box' }); }); };
  /* 看不到的（收起來的選單、設定）不掛濾鏡：透明度 0 瀏覽器照樣每格算，上課時會從每秒 60 格掉到 18 格。
     有人點、有東西開始動、換 class 時盯一下子，其他時間一秒看一次 */
  let till = 0, vr = 0, vn = 0; const show = e => { if (!e.offsetWidth) return false; for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' && q === e || +c.opacity < .01) return false; } return true; };
  const eye = () => document.querySelectorAll('[data-lq]:not([data-lq=in],[data-lq-n])').forEach(e => { const v = show(e); if (v !== 'lqV' in e.dataset) v ? e.dataset.lqV = '1' : delete e.dataset.lqV; });
  const step = () => { vr = 0; if (!(vn++ % 2)) eye(); if (performance.now() < till) vr = requestAnimationFrame(step); }, wake = (ms = 700) => { till = Math.max(till, performance.now() + ms); if (!vr && !document.hidden) { vn = 0; vr = requestAnimationFrame(step); } };
  for (const k of ['pointerdown', 'pointerup', 'keydown', 'transitionrun']) addEventListener(k, () => wake(), { capture: true, passive: true });
  setInterval(() => { if (!document.hidden && !vr) eye(); }, 1000);
  let tm = 0; const soon = () => { if (!tm) tm = setTimeout(() => { tm = 0; scan(); wake(300); }, 120); };
  const go = () => { if (P === 'shell') { const n = document.getElementById('nav'), i = document.createElement('i'); if (n) { i.className = 'lqB'; i.setAttribute('aria-hidden', 'true'); n.prepend(i); } } scan(); wake(1500); const cl = new MutationObserver(() => wake()); cl.observe(H, { attributes: true, attributeFilter: ['class'] }); cl.observe(document.body, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); }; document.body ? go() : addEventListener('DOMContentLoaded', go);
  /* 選取框像一滴水：前緣先到、後緣才跟上，中間拉長變扁並微微浮起來，到了就停，不彈。大小用縮放做，濾鏡跟著一起拉，不用每格重算 */
  if (P === 'shell') addEventListener('DOMContentLoaded', () => {
    const g = document.getElementById('segi'); if (!g) return; g.style.setProperty('transition', 'none'); let at = null, an = null; const RM = matchMedia('(prefers-reduced-motion:reduce)'), E = t => { t = Math.min(1, Math.max(0, t)); return 1 - (1 - t) ** 3 * (1 + 3 * t * .35); };
    const pos = () => [new DOMMatrix(g.style.transform || 'none').m41, parseFloat(g.style.width) || g.offsetWidth];
    const live = () => { if (!an || an.playState !== 'running') return at; const p = g.parentElement.getBoundingClientRect(), q = g.getBoundingClientRect(); return [q.left - p.left, q.width]; };
    const run = () => { const b = pos(); if (!b[1] || at && Math.abs(at[0] - b[0]) < .5 && Math.abs(at[1] - b[1]) < .5) return; const a = live(); at = b; if (!a || RM.matches || !g.offsetWidth || document.hidden || Math.abs(a[0] - b[0]) < 2) return; if (an) an.cancel();
      const [x, w] = b, h = g.offsetHeight, R = parseFloat(getComputedStyle(g).borderTopLeftRadius) || 19, d = b[0] > a[0], K = []; for (let i = 0; i <= 30; i++) { const t = i / 30, f = E(t / .72), s = E((t - .16) / .84), l0 = a[0], r0 = a[0] + a[1], l = l0 + (x - l0) * (d ? s : f), r = r0 + (x + w - r0) * (d ? f : s), sx = Math.max(.2, (r - l) / w), up = Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 1.2, sy = 1 + .20 * up - .10 * Math.min(1, Math.max(0, sx - 1)); K.push({ transform: `translateX(${l + (r - l - w) / 2}px) scale(${sx.toFixed(4)},${sy.toFixed(4)})`, borderRadius: `${(R / sx).toFixed(1)}px/${(R / sy).toFixed(1)}px` }); }
      an = g.animate(K, { duration: 620, easing: 'linear' }); };
    at = pos(); new MutationObserver(run).observe(g, { attributes: true, attributeFilter: ['style'] });
  });
  window.__ntLens = { scan, wake: e => { if (e) e.dataset.lqV = '1'; wake(); }, bars: () => P === 'notes' && !sm() && H.classList.contains('lqS'), nav: () => P === 'shell' && !sm() && H.classList.contains('lqS'), off() { H.classList.remove('lqS'); }, get on() { return H.classList.contains('lqS'); } };
})();
