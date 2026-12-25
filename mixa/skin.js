/* MIX A 學習頁：每個風格自己的背景、質感、卡片（Richard 12/20 22:50 台灣）
   他說：「每個風格都要有自己的特色與質感，不要每次都通用同樣的半透明」；平板學習頁的外框不要是白色、透明白，要符合各風格的顏色。
   以前（PR 429/430）：自訂風格只換底色，分鏡卡片一律半透明白 → 每個風格看起來都一樣。
   現在：
   - 背景：每個風格一層自己的紋路（紙纖維、報紙網點、和紙、波紋、花點、菱格、亞麻、星空、粉筆灰、等高線、藍圖格線、極光絲流、木紋、晚霞、霓虹格線、像素點），
     少數幾個有很慢的動態（極光流動、星星閃、霓虹呼吸），上課中自動暫停，不搶畫面也不吃效能。
   - 分鏡卡片（.panel）：各風格自己的底色、邊框（實線、虛線、粗線、發光）、圓角、陰影。
     深色時分鏡頁整頁是「反相＋色相轉 180 度＋降對比」畫出來的（gen.js），直接給深色會被反成淺色 → 先算出反相前要給的顏色，畫出來才是想要的顏色。
   - 學習頁自己的面板、左欄、按鈕底色（--pane/--surf/--line…）跟著風格的表面色。
   只在 App 外框把風格交下來（__ntLook）、而且不是基本的跟隨系統／明亮／深色時才套；手機只有深淺兩種，不受影響。關掉：localStorage nt_skin=0。 */
(() => {
  try { if (localStorage.getItem('nt_skin') === '0') return; } catch (e) {}
  const H = document.documentElement, B = document.body;
  const rgb = h => { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const ra = (h, a) => 'rgba(' + rgb(h).join(',') + ',' + a + ')';
  const svg = (w, h, body) => 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='" + h + "'>" + body + '</svg>') + '")';
  const noise = (c, k, fx, fy, oct, sz) => { const [r, g, b] = rgb(c).map(v => (v / 255).toFixed(3));
    return svg(sz, sz, "<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='" + fx + ' ' + fy + "' numOctaves='" + oct + "' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 " + r + ' 0 0 0 0 ' + g + ' 0 0 0 0 ' + b + ' ' + k + ' 0 0 0 ' + (-k * 0.5).toFixed(3) + "'/></filter><rect width='100%' height='100%' filter='url(#n)'/>"); };
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = (c, n, sz, rmax) => { seed = 11; let s = ''; for (let i = 0; i < n; i++) s += "<circle cx='" + (rnd() * sz).toFixed(1) + "' cy='" + (rnd() * sz).toFixed(1) + "' r='" + (0.4 + rnd() * rmax).toFixed(2) + "' fill='" + c + "' opacity='" + (0.25 + rnd() * 0.6).toFixed(2) + "'/>"; return svg(sz, sz, s); };

  /* 每個風格：bg＝背景紋路（疊在風格底色上）；fx＝會動的那一層（選用）；card＝分鏡卡片；sf＝學習頁自己的面板、左欄 */
  const SK = {
    paper: { bg: () => noise('#6b4a1e', .42, .0136, .55, 3, 220) + ',' + noise('#6b4a1e', .4, .9, .9, 1, 160) + ',radial-gradient(120% 90% at 50% 40%,rgba(255,250,238,.55),transparent 70%)',
      card: { bg: '#fbf7ee', bd: '1px solid #dccfb4', r: 10, sh: '0 1px 0 #fff inset,0 2px 0 rgba(120,90,40,.06),0 14px 30px -12px rgba(90,64,24,.28)', tex: noise('#6b4a1e', .45, .9, .9, 1, 160) } },
    sepia: { bg: () => 'radial-gradient(rgba(60,40,10,.16) 1px,transparent 1.7px) 0 0/7px 7px,' + noise('#3a2e1d', .6, .85, .85, 1, 160) + ',linear-gradient(180deg,rgba(255,240,210,.25),rgba(120,90,40,.12))',
      card: { bg: '#f2e9d6', bd: '1.5px solid rgba(58,46,29,.55)', r: 3, sh: '4px 4px 0 rgba(58,46,29,.18)', tex: noise('#3a2e1d', .35, .85, .85, 1, 160) } },
    mint: { bg: () => 'repeating-linear-gradient(45deg,rgba(20,90,70,.06) 0 1.5px,transparent 1.5px 14px),radial-gradient(80% 60% at 15% 10%,rgba(120,220,190,.35),transparent 70%)',
      card: { bg: '#f5fbf8', bd: '1px solid #b9dccd', r: 20, sh: '0 10px 28px -10px rgba(30,120,95,.35)' } },
    matcha: { bg: () => noise('#4a5a1e', .45, .00833, .35, 3, 240) + ',' + noise('#4a5a1e', .4, .8, .8, 1, 160) + ',radial-gradient(90% 70% at 80% 20%,rgba(190,210,140,.35),transparent 70%)',
      card: { bg: '#f8faf1', bd: '1px solid #cdd7b3', r: 14, sh: '0 12px 28px -12px rgba(80,100,40,.35)', tex: noise('#4a5a1e', .35, .8, .8, 1, 160) } },
    ocean: { bg: () => svg(120, 36, "<path d='M0 18 Q15 8 30 18 T60 18 T90 18 T120 18' fill='none' stroke='rgba(20,100,160,.13)' stroke-width='1.4'/>") + ',linear-gradient(180deg,#e3f0f8,#c9dfee)',
      fx: 'ocean', card: { bg: '#f4f9fd', bd: '1px solid #b7d3e7', r: 22, sh: '0 16px 34px -14px rgba(20,90,150,.4)' } },
    sakura: { bg: () => 'radial-gradient(rgba(217,79,127,.16) 1.2px,transparent 1.8px) 0 0/22px 22px,radial-gradient(rgba(217,79,127,.1) 1.2px,transparent 1.8px) 11px 11px/22px 22px,radial-gradient(70% 60% at 85% 15%,rgba(255,190,210,.45),transparent 70%)',
      fx: 'petal', card: { bg: '#fff8fa', bd: '1px solid #efc6d3', r: 24, sh: '0 14px 32px -14px rgba(200,70,120,.35)' } },
    lavender: { bg: () => svg(28, 28, "<path d='M14 0 L28 14 L14 28 L0 14 Z' fill='none' stroke='rgba(110,90,170,.12)' stroke-width='1'/>") + ',radial-gradient(80% 60% at 20% 15%,rgba(200,180,255,.4),transparent 70%)',
      card: { bg: '#faf8ff', bd: '1px solid #d5cbef', r: 18, sh: '0 14px 30px -14px rgba(100,70,180,.32)' } },
    nordic: { bg: () => 'repeating-linear-gradient(0deg,rgba(0,0,0,.04) 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,rgba(0,0,0,.035) 0 1px,transparent 1px 5px)',
      card: { bg: '#f7f6f3', bd: '1px solid #d4d1ca', r: 6, sh: '0 1px 2px rgba(0,0,0,.05),0 8px 20px -12px rgba(0,0,0,.2)' } },
    contrast: { bg: () => 'none', card: { bg: '#ffffff', bd: '2px solid #000', r: 8, sh: '5px 5px 0 #000' } },
    midnight: { bg: () => 'radial-gradient(90% 70% at 70% 0%,rgba(90,110,220,.28),transparent 70%),radial-gradient(70% 50% at 10% 100%,rgba(60,40,140,.25),transparent 70%)',
      fx: 'twinkle', card: { bg: '#141b33', bd: '1px solid rgba(150,170,255,.28)', r: 16, sh: '0 0 0 1px rgba(150,170,255,.06),0 0 26px rgba(110,130,255,.22)' } },
    chalk: { bg: () => noise('#ffffff', .5, .6, .6, 2, 180) + ',radial-gradient(60% 40% at 20% 30%,rgba(255,255,255,.05),transparent 70%),radial-gradient(50% 35% at 75% 70%,rgba(255,255,255,.04),transparent 70%)',
      card: { bg: '#24372d', bd: '2px dashed rgba(238,244,236,.38)', r: 6, sh: 'none', tex: noise('#ffffff', .5, .6, .6, 2, 180) } },
    forest: { bg: () => svg(200, 200, "<g fill='none' stroke='rgba(160,220,170,.09)' stroke-width='1'><path d='M-10 60 C40 20 90 100 140 50 S220 40 230 60'/><path d='M-10 100 C40 60 90 140 140 90 S220 80 230 100'/><path d='M-10 140 C40 100 90 180 140 130 S220 120 230 140'/><path d='M-10 180 C40 140 90 220 140 170 S220 160 230 180'/><path d='M-10 20 C40 -20 90 60 140 10 S220 0 230 20'/></g>") + ',radial-gradient(80% 60% at 50% 0%,rgba(80,140,90,.18),transparent 70%)',
      card: { bg: '#172519', bd: '1px solid #2e4a36', r: 14, sh: '0 16px 32px -16px rgba(0,0,0,.6)' } },
    blueprint: { bg: () => 'linear-gradient(rgba(160,210,255,.16) 1px,transparent 1px) 0 0/96px 96px,linear-gradient(90deg,rgba(160,210,255,.16) 1px,transparent 1px) 0 0/96px 96px,linear-gradient(rgba(160,210,255,.07) 1px,transparent 1px) 0 0/16px 16px,linear-gradient(90deg,rgba(160,210,255,.07) 1px,transparent 1px) 0 0/16px 16px',
      card: { bg: '#12396a', bd: '1.5px dashed rgba(170,215,255,.6)', r: 2, sh: 'none' } },
    aurora: { bg: () => 'radial-gradient(70% 50% at 50% 110%,rgba(20,90,110,.4),transparent 70%)', fx: 'aurora',
      card: { bg: '#0e2830', bd: '1px solid rgba(120,255,225,.26)', r: 18, sh: '0 0 30px rgba(60,220,200,.16)' } },
    coffee: { bg: () => noise('#ffdcb4', .3, .00333, .09, 3, 300) + ',' + noise('#ffdcb4', .25, .8, .8, 1, 160) + ',radial-gradient(80% 60% at 30% 0%,rgba(200,140,80,.14),transparent 70%)',
      card: { bg: '#2a201a', bd: '1px solid #4b392c', r: 12, sh: '0 14px 30px -14px rgba(0,0,0,.7),0 1px 0 rgba(255,220,180,.06) inset' } },
    sunset: { bg: () => 'radial-gradient(90% 60% at 50% 110%,rgba(255,130,80,.32),transparent 70%),radial-gradient(60% 40% at 85% 10%,rgba(255,90,140,.18),transparent 70%),linear-gradient(180deg,#24131a,#3a1a26)',
      fx: 'glow', card: { bg: '#311a23', bd: '1px solid rgba(255,160,130,.3)', r: 18, sh: '0 0 28px rgba(255,120,90,.14)' } },
    neon: { bg: () => 'linear-gradient(rgba(180,110,255,.14) 1px,transparent 1px) 0 0/40px 40px,linear-gradient(90deg,rgba(180,110,255,.14) 1px,transparent 1px) 0 0/40px 40px,radial-gradient(120% 60% at 50% 100%,rgba(190,90,255,.28),transparent 70%)',
      fx: 'pulse', card: { bg: '#15112b', bd: '1.5px solid #b06cff', r: 12, sh: '0 0 0 1px rgba(255,90,220,.25),0 0 22px rgba(176,108,255,.45)' } },
    oled: { bg: () => svg(6, 6, "<rect x='0' y='0' width='1' height='1' fill='rgba(255,255,255,.05)'/>"),
      card: { bg: '#0b0b0d', bd: '1px solid #26262a', r: 14, sh: 'none' } }
  };

  /* 深色：分鏡頁整個 #stage 套 invert(1) hue-rotate(180deg) contrast(c) saturate(.92)（gen.js），反推要給的顏色 */
  const mul = (M, v) => [0, 1, 2].map(i => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);
  const inv3 = m => { const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2]; const A = e * i - f * h, Bq = -(d * i - f * g), C = d * h - e * g, det = a * A + b * Bq + c * C;
    return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [Bq / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]]; };
  const HR = [[-0.574, 1.43, 0.144], [0.426, 0.43, 0.144], [0.426, 1.43, -0.856]], HRi = inv3(HR);
  const sat = s => [[.213 + .787 * s, .715 - .715 * s, .072 - .072 * s], [.213 - .213 * s, .715 + .285 * s, .072 - .072 * s], [.213 - .213 * s, .715 - .715 * s, .072 + .928 * s]];
  const SATi = inv3(sat(.92));
  const cl = v => Math.max(0, Math.min(1, v));
  const pre = (col, c) => { /* col: '#rrggbb' 或 'rgba(r,g,b,a)' */
    let a = 1, v; const m = /rgba?\(([^)]+)\)/.exec(col);
    if (m) { const p = m[1].split(',').map(Number); v = p.slice(0, 3).map(x => x / 255); a = p.length > 3 ? p[3] : 1; } else v = rgb(col).map(x => x / 255);
    let y = mul(SATi, v); y = y.map(x => (x - .5) / c + .5); y = mul(HRi, y); y = y.map(x => cl(1 - x));
    const o = y.map(x => Math.round(x * 255)); return a < 1 ? 'rgba(' + o.join(',') + ',' + a + ')' : 'rgb(' + o.join(',') + ')'; };
  const preAll = (s, c) => String(s).replace(/#[0-9a-f]{6}\b|rgba?\([^)]+\)/gi, x => pre(x, c));

  /* 會動的那一層：一個固定在最底的 div，只動 transform／opacity（GPU 合成，不重排）；上課中、畫圖中暫停 */
  const FX = {
    aurora: '<i style="position:absolute;left:-20%;top:-30%;width:90%;height:90%;border-radius:50%;background:radial-gradient(closest-side,rgba(60,230,190,.30),transparent);animation:skA 26s ease-in-out infinite alternate"></i>' +
      '<i style="position:absolute;right:-25%;top:-10%;width:85%;height:80%;border-radius:50%;background:radial-gradient(closest-side,rgba(140,90,255,.26),transparent);animation:skA 32s ease-in-out -9s infinite alternate-reverse"></i>' +
      '<i style="position:absolute;left:20%;bottom:-40%;width:80%;height:80%;border-radius:50%;background:radial-gradient(closest-side,rgba(40,170,255,.18),transparent);animation:skA 38s ease-in-out -17s infinite alternate"></i>',
    twinkle: '<i style="position:absolute;inset:0;background:' + stars('#dfe6ff', 26, 260, 1.1).replace(/"/g, '&quot;') + '"></i>' +
      '<i style="position:absolute;inset:0;background:' + stars('#ffffff', 14, 340, 1.4).replace(/"/g, '&quot;') + ';animation:skT 5.5s ease-in-out infinite alternate"></i>',
    pulse: '<i style="position:absolute;left:10%;right:10%;bottom:-30%;height:70%;border-radius:50%;background:radial-gradient(closest-side,rgba(200,90,255,.32),transparent);animation:skP 7s ease-in-out infinite alternate"></i>',
    glow: '<i style="position:absolute;left:15%;right:15%;bottom:-35%;height:75%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,140,90,.28),transparent);animation:skP 9s ease-in-out infinite alternate"></i>',
    ocean: '<i style="position:absolute;left:-10%;right:-10%;bottom:-20%;height:60%;background:radial-gradient(60% 50% at 50% 100%,rgba(70,160,220,.22),transparent 70%);animation:skP 11s ease-in-out infinite alternate"></i>',
    petal: '<i style="position:absolute;right:-10%;top:-15%;width:60%;height:60%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,170,200,.35),transparent);animation:skA 24s ease-in-out infinite alternate"></i>'
  };
  const css = document.createElement('style'); css.id = 'ntSkinCss';
  css.textContent = [
    '#ntSkin{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;opacity:0;transition:opacity .8s ease}',
    'html[data-ntskin] #ntSkin{opacity:1}',
    '#ntSkin>b{position:absolute;inset:0;background:var(--skbg);transition:opacity .6s ease}',
    '#ntSkin>i{position:absolute;inset:0;transition:opacity .6s ease}',
    /* 上課時收掉星點：會透到圖卡上，在座標圖裡看起來像資料點 */
    'html[data-ntskin=midnight] body.ui2:not(.u2home) #ntSkin>i{opacity:0}',
    '@keyframes skA{from{transform:translate3d(0,0,0) scale(1)}to{transform:translate3d(8%,6%,0) scale(1.12)}}',
    '@keyframes skT{from{opacity:.25}to{opacity:1}}',
    '@keyframes skP{from{opacity:.55;transform:scale(1)}to{opacity:1;transform:scale(1.08)}}',
    /* 用變數往下傳，不寫「body.ai … *」：那樣老師每次開口、停下來都會讓整頁每個元素重算一次 */
    '#ntSkin *{animation-play-state:var(--skPs,running)!important}body.live #ntSkin,body.ai #ntSkin,html.ntSkinStill #ntSkin{--skPs:paused}',
    '@media (prefers-reduced-motion:reduce){#ntSkin *{animation:none!important}}',
    /* 背景要透出來：底色交給 #ntSkin，畫板、分鏡外層、首頁不再蓋一層實色 */
    'html[data-ntskin] body.ui2{background:var(--u2bg)!important}',
    'html[data-ntskin] #sbOv{background:transparent!important}',
    'html[data-ntskin] #board{background:transparent!important}',
    /* 學習頁自己的面板、左欄、膠囊：用風格的表面色、邊線與陰影 */
    'html[data-ntskin] body[data-theme]{--pane:var(--sks1)!important;--surf:var(--sks1)!important;--railbg:var(--sks1)!important;--ctl-bg:var(--sks2)!important;--ctl-bg-h:var(--sks1)!important;--line:var(--skln)!important;--surf-bd:1px solid var(--skln)!important;--ctl-bd:1px solid var(--skln)!important;--ink:var(--skink)!important;--c-ink:var(--skink)!important;--mut:var(--skmut)!important}',
    'html[data-ntskin] body.ui2 :is(#rail,#inkBar,#cvBtn,#v15depth,#ntq,#v15mute,#mxKb,#mxMicP,.pop,#settings){border-radius:var(--skr2,16px)}'
  ].join('\n');
  document.head.appendChild(css);

  let layer = null, cur = null, P0 = null;
  const ensureLayer = () => { if (layer && layer.isConnected) return layer; layer = document.createElement('div'); layer.id = 'ntSkin'; layer.setAttribute('aria-hidden', 'true'); layer.innerHTML = '<b></b><i></i>'; B.prepend(layer); return layer; };

  function apply(P) {
    P0 = P; const X = window.__ntLooks, lk = P && X && X.has(P.id) ? X.LK[P.id] : null; if (lk && !SK[P.id].lk) SK[P.id] = { bg: () => X.back(P.id), lk: 1, ln: lk.ln, card: Object.assign({}, lk.card, { tex: lk.card.tex && SK[P.id].card.tex }) };   /* 深夜藍、黑板、紙本：外觀在 app/looks.js */ const sk = P && SK[P.id];
    if (!sk) { delete H.dataset.ntskin; cur = null; stage(); return; }
    cur = P.id; H.dataset.ntskin = P.id;
    const L = ensureLayer(), R = H.style;
    R.setProperty('--skbg', sk.bg());
    R.setProperty('--sks1', sk.card.bg);
    R.setProperty('--sks2', P.s2 || sk.card.bg);
    R.setProperty('--skln', P.dark ? 'rgba(255,255,255,.1)' : ra(P.ink || '#000', .12));
    R.setProperty('--skink', P.ink || (P.dark ? '#eee' : '#222'));
    R.setProperty('--skmut', P.mut || (P.dark ? '#aaa' : '#666'));
    R.setProperty('--skr2', Math.max(4, Math.min(22, sk.card.r + 4)) + 'px');
    const fx = L.querySelector('i'); const want = sk.fx || ''; if (sk.lk) { if (fx.dataset.k !== 'lk' + cur) { fx.dataset.k = 'lk' + cur; fx.replaceChildren(X.flow(cur)); } } else if (fx.dataset.k !== want) { fx.dataset.k = want; fx.innerHTML = FX[want] || ''; }
    stage();
  }

  /* 分鏡卡片：注入到每個分鏡 iframe（上課、精華重播都用 engine.html） */
  const cardCss = (sk, dk, c) => {
    const k = sk.card, f = s => dk ? preAll(s, c) : s;
    const tex = k.tex && !dk ? ',' + k.tex : '';
    return 'html.u2t .panel{background:' + f(k.bg) + tex + '!important;border:' + f(k.bd) + '!important;border-radius:' + k.r + 'px!important;box-shadow:' + (k.sh === 'none' ? 'none' : f(k.sh)) + '!important}' +
      'html.u2t .panel .cap{background:transparent!important;top:-25px!important;left:6px!important;padding:0!important}html.u2t #title{right:32px!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis}html.u2t #title:has(~.panel:not([data-dead])>.cap:not(:empty)):after{opacity:0!important}' + (sk.lk ? 'html.u2t.u2t #title:after{background:' + f(sk.ln) + '!important}' : '');
  };
  function stage() {
    const sk = cur && SK[cur];
    document.querySelectorAll('iframe[src*="engine.html"]').forEach(fr => {
      try {
        const d = fr.contentDocument; if (!d || !d.documentElement) return;
        let st = d.getElementById('ntSkc'); if (!sk) { if (st) st.textContent = ''; return; }
        const dk = d.documentElement.classList.contains('dk'), c = parseFloat(getComputedStyle(d.documentElement).getPropertyValue('--dkc')) || .78;
        const key = cur + dk + c.toFixed(3); if (st && st.dataset.k === key) return;
        if (!st) { st = d.createElement('style'); st.id = 'ntSkc'; (d.head || d.documentElement).appendChild(st); }
        st.dataset.k = key; st.textContent = cardCss(sk, dk, c);
      } catch (e) {}
    });
  }
  setInterval(stage, 1000);

  const prev = window.__ntLook;
  window.__ntLook = P => { if (prev) prev(P); try { apply(P); } catch (e) { console.warn('[skin]', e); } };
  window.__ntSkin = { apply, now: () => cur, pre };
})();
