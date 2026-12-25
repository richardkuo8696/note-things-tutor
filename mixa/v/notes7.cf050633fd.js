window.LINE_PAGE="notes";
/* 不說廢話（12/25 Richard：不用有這種解釋性文字，例如「筆盒已收起」）。
   畫面上看得出來的事、教人怎麼操作的句子，一律不跳提示。三頁所有提示都先問這一支，名單只有這一份。
   留著的：錯誤、還在跑的進度、看不到結果的事（備份、匯出、複製）、可以復原的刪除、「再按一次」的確認。
   要看原本的提示：localStorage nt_hush=0 */
(() => {
  'use strict';
  let off = false; try { off = localStorage.getItem('nt_hush') === '0'; } catch (e) {}
  const R = [
    /^筆盒已(收起|展開)/, /^已(移出|放進)筆盒/, /^(雷射筆：|沿著直尺|拖曳移動|拉邊改大小|點一下要調整|點 × 刪除)/, /^標籤：/, /^\d+ 列 × \d+ 欄$/, /^(筆記模式|出題模式)$/, /^已設定$/,
    /^已刪除(文字|表格|座標軸|圖片|空白方塊)?$/, /^已移到最上層$/, /^已放到筆記$/, /^已(加|移除)書籤$/, /^已複製這一頁$/, /^已調整頁面順序$/, /^已(改名|移動|還原|復原|重做)$/, /^已還原(，按復原可以取消|設定)$/, /^已(貼上題目|更新這一題)$/,
    /^講義(會跟著筆記|不跟著)翻/, /^(已開：停筆|已關閉安靜批改|已關閉自動動畫|回答完由 Claude 判斷)/, /^提問時(會附上目前頁面|不附頁面)$/, /^已(儲存講義設定|選資料夾)/, /^已套用/, /^已恢復(預設設定|聲音)$/, /^已取消(匯入|匯出|釘選)/, /^已釘選/, /^已加入常用色$/, /^已建立錯題複習$/,
    /^(這堂課的重點已放進筆記|已把 \d+ 份課堂重點放進筆記)$/, /^已靜音/, /^文字輸入模式：/, /^(深度模式：|回到一般模式)/, /^已(刪除|移出雲端空間)「/, /^已整理好重點$/, /^整理建議好了$/, /^總複習畫好了/, /^(Claude )?畫好了$/, /^看完了$/
  ];
  window.__ntHush = t => !off && R.some(r => r.test(String(t == null ? '' : t).trim()));
})();

/* 深夜藍、黑板、紙本三種外觀的特色（12/25 Richard：不要每種都是金色點綴，背景要有流動的光，但不能吃效能）。
   根因：這三種外觀以前只有底色不同，點綴色都用同一個預設金色，按鍵也沒有自己的樣子。
   做法：和白金／黑金共用同一套元件樣式（html.gd），這裡只換一組顏色與材質變數，所以每個面板、按鍵都一起變。
   外框、學習頁、筆記頁、手機都載入這一份。色票的點綴色在 app/build.py 的 lookpal()。
   流動的光：一張 80×50 的小畫布放大成柔光，一秒畫 12 次；寫字、縮放、上課中、看不到時停住。
   深夜藍不要白色的點、紙本不要一條一條的線（12/25 Richard）。
   nt_flow=0 不要流動。 */
(() => {
  'use strict';
  const D = document, H = D.documentElement;
  const svg = (w, h, b) => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${b}</svg>`) + '")';
  /* 紋路：r,g,b＝顏色 0～1；k＝濃度；fx,fy＝粗細 */
  const grain = (r, g, b, k, fx, fy, oct, sz, cut = .5) => svg(sz, sz, `<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${fx} ${fy}' numOctaves='${oct}' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 ${-k * cut}'/></filter><rect width='100%' height='100%' filter='url(#n)'/>`);
  /* 紙面：細緻均勻的顆粒加一點凹凸，沒有任何方向的線條 */
  const tooth = () => svg(240, 240, "<filter id='t' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' seed='5' stitchTiles='stitch'/><feDiffuseLighting surfaceScale='.9' lighting-color='#fff'><feDistantLight azimuth='235' elevation='58'/></feDiffuseLighting><feColorMatrix values='0 0 0 0 .33 0 0 0 0 .22 0 0 0 0 .07 -1.5 0 0 0 1.35'/></filter><rect width='100%' height='100%' filter='url(#t)'/>");
  /* 板擦擦過的痕跡 */
  const smear = () => svg(900, 640, "<filter id='b' x='-20%' y='-40%' width='140%' height='180%'><feGaussianBlur stdDeviation='16'/></filter><g fill='none' stroke='#f2f7ef' stroke-linecap='round' filter='url(#b)'><path d='M60 150C220 60 420 210 620 110' stroke-width='58' stroke-opacity='.055'/><path d='M260 330C460 250 640 400 860 300' stroke-width='74' stroke-opacity='.045'/><path d='M30 520C200 440 380 580 560 500' stroke-width='50' stroke-opacity='.05'/></g>");

  const LK = {
    midnight: {
      dark: 1, bc: '#070c1a', ink: '#e8f2ff', mut: '#9ab0d6', pane: '#111a34', on: '#04142a', ln: '#62cfff', pic: '#1f7fe0', ring: '98,207,255',
      bi: () => `linear-gradient(rgba(110,190,255,.055) 1px,transparent 1px) 0 0/56px 56px,linear-gradient(90deg,rgba(110,190,255,.055) 1px,transparent 1px) 0 0/56px 56px,radial-gradient(80% 60% at 78% -8%,#17305f 0%,rgba(23,48,95,0) 70%),radial-gradient(70% 55% at 6% 108%,#24195a 0%,rgba(36,25,90,0) 70%),linear-gradient(165deg,#0a1226,#060a16)`,
      M: 'linear-gradient(150deg,#b4efff 0%,#5fcbff 42%,#4a93ff 100%)', Ms: 'inset 0 1px 0 rgba(255,255,255,.38),0 0 0 .75px rgba(140,222,255,.6),0 0 20px -4px rgba(74,176,255,.6),0 8px 18px -10px rgba(0,0,0,.6)',
      P: 'linear-gradient(180deg,#1b2a50,#121d3b)', Ps: 'inset 0 1px 0 rgba(180,230,255,.10),0 0 0 1px rgba(98,207,255,.34),0 0 16px -5px rgba(74,176,255,.42),0 8px 16px -10px rgba(0,0,0,.7)',
      G: 'linear-gradient(180deg,rgba(24,38,74,.96),rgba(13,21,44,.96))', Gs: 'inset 0 1px 0 rgba(180,230,255,.10),0 0 0 .75px rgba(98,207,255,.22),0 0 24px -8px rgba(74,176,255,.35),0 14px 30px -12px rgba(0,0,0,.7)', E: 'rgba(98,207,255,.20)',
      pb: '#0d1530', Pan: 'linear-gradient(180deg,#16224a,#0d1530)', PanS: 'inset 0 1px 0 rgba(180,230,255,.10),0 0 0 1px rgba(98,207,255,.26),0 0 46px -14px rgba(74,176,255,.36),0 34px 70px -24px rgba(0,0,0,.85)',
      F: 'rgba(130,200,255,.085)', Fl: 'rgba(120,205,255,.24)', Veil: 'rgba(5,9,20,.72)', line: 'rgba(120,205,255,.18)', Sw: 'linear-gradient(180deg,#5fcbff,#3f8dff)', gp: 'linear-gradient(180deg,rgba(24,38,74,.96),rgba(13,21,44,.96))',
      card: { bg: '#111b38', bd: '1px solid rgba(98,207,255,.38)', r: 16, sh: '0 0 0 1px rgba(98,207,255,.08),0 0 26px rgba(74,160,255,.22)' },
      flow: [['40,150,255', .34, '-22%', '-46%', 86, 92, 0], ['120,80,255', .30, '46%', '34%', 84, 96, 1], ['50,230,225', .20, '34%', '-52%', 78, 84, 2]]
    },
    chalk: {
      dark: 1, bc: '#1b2a22', ink: '#f1f5ec', mut: '#b2c4b4', pane: '#26392f', on: '#3b1814', ln: '#f6b1a6', pic: '#d9705f', ring: '246,177,166',
      bi: () => `${smear()} 0 0/1200px 853px,${grain(1, 1, 1, .62, .62, .62, 2, 220)},radial-gradient(70% 60% at 50% 30%,#2b4236 0%,rgba(43,66,54,0) 72%),linear-gradient(180deg,#22342a,#182720)`,
      M: 'linear-gradient(180deg,#fac4ba,#f0a397)', Ms: 'inset 0 0 0 1.5px rgba(255,246,240,.42),0 0 0 3px rgba(246,177,166,.13),0 8px 16px -10px rgba(0,0,0,.7)',
      P: 'linear-gradient(180deg,#30473a,#2a3f34)', Ps: 'inset 0 0 0 1.5px rgba(241,245,236,.40),0 0 0 3px rgba(241,245,236,.045),0 8px 14px -10px rgba(0,0,0,.6)',
      G: 'linear-gradient(180deg,rgba(45,67,55,.97),rgba(34,52,43,.97))', Gs: 'inset 0 0 0 1px rgba(241,245,236,.24),0 12px 26px -14px rgba(0,0,0,.7)', E: 'rgba(241,245,236,.10)',
      pb: '#24372d', Pan: 'linear-gradient(180deg,#2e4539,#24372d)', PanS: 'inset 0 0 0 1.5px rgba(241,245,236,.30),0 30px 64px -24px rgba(0,0,0,.8)',
      F: 'rgba(241,245,236,.075)', Fl: 'rgba(241,245,236,.26)', Veil: 'rgba(18,30,24,.74)', line: 'rgba(241,245,236,.18)', Sw: 'linear-gradient(180deg,#f8bcb1,#ec9b8e)', gp: 'linear-gradient(180deg,rgba(45,67,55,.97),rgba(34,52,43,.97))',
      card: { bg: '#24372d', bd: '2px dashed rgba(241,245,236,.42)', r: 8, sh: 'none', tex: 1 },
      flow: [['214,240,220', .10, '-18%', '-30%', 90, 100, 0], ['246,190,176', .07, '40%', '20%', 84, 96, 1]]
    },
    paper: {
      dark: 0, bc: '#e3d5b8', ink: '#2a2520', mut: '#6b5c45', pane: '#faf3e2', on: '#fdf7e8', ln: '#2b5490', ring: '43,84,144',
      bi: () => `${tooth()} 0 0/240px 240px,${grain(.36, .24, .08, .16, .012, .012, 2, 520)},radial-gradient(90% 70% at 22% 0%,rgba(255,248,226,.75),rgba(255,248,226,0) 70%),linear-gradient(170deg,#ecdfc4,#dccba8)`,
      M: 'linear-gradient(180deg,#3a68a8,#27508a)', Ms: 'inset 0 1px 0 rgba(255,255,255,.18),0 2px 0 #1b3a68,0 9px 16px -10px rgba(27,58,104,.8)',
      P: 'linear-gradient(180deg,#fdf7e8,#f6ecd5)', Ps: '0 0 0 1px rgba(112,82,38,.32),0 2px 0 rgba(112,82,38,.26),0 9px 16px -11px rgba(84,58,20,.55)',
      G: 'linear-gradient(180deg,rgba(252,246,231,.98),rgba(245,236,214,.98))', Gs: '0 0 0 1px rgba(112,82,38,.26),0 2px 0 rgba(112,82,38,.16),0 14px 28px -16px rgba(84,58,20,.55)', E: 'rgba(255,250,236,.4)',
      pb: '#f5ebd3', Pan: 'linear-gradient(180deg,#fcf6e7,#f5ebd3)', PanS: '0 0 0 1px rgba(112,82,38,.28),0 3px 0 rgba(112,82,38,.18),0 34px 64px -28px rgba(84,58,20,.65)',
      F: 'rgba(112,82,38,.09)', Fl: 'rgba(112,82,38,.28)', Veil: 'rgba(228,214,186,.80)', line: 'rgba(112,82,38,.24)', Sw: 'linear-gradient(180deg,#3a68a8,#27508a)', gp: 'linear-gradient(180deg,rgba(252,246,231,.98),rgba(245,236,214,.98))',
      card: { bg: '#fcf6e8', bd: '1px solid rgba(112,82,38,.38)', r: 5, sh: '0 2px 0 rgba(112,82,38,.16),0 18px 30px -20px rgba(84,58,20,.55)', tex: 1 },
      flow: [['255,247,218', .55, '-20%', '-40%', 80, 96, 0], ['255,238,196', .40, '44%', '10%', 74, 90, 1]]
    }
  };
  const S = k => `html.gd[data-lk=${k}][data-lk][data-lk]`;
  let css = `
  .lkFlow,.lkFlow canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.lkFlow{overflow:hidden}`;
  for (const [k, t] of Object.entries(LK)) css += `
  ${S(k)}{--gdBc:${t.bc};--gdBi:none;--gdM:${t.M};--gdMs:${t.Ms};--gdOn:${t.on};--gdP:${t.P};--gdPs:${t.Ps};--gdE:${t.E};--gdG:${t.G};--gdGs:${t.Gs};--gdInk:${t.ink};--gdLn:${t.ln};--gdF:${t.F};--gdFl:${t.Fl};--gdPan:${t.Pan};--gdPanS:${t.PanS};--gdVeil:${t.Veil};--gdSw:${t.Sw}}
  ${S(k)} body.ui2[data-theme]{--ink:${t.ink}!important;--pane:${t.pane}!important;--line:${t.line}!important;--accent:${t.ln};--on-accent:${t.on};--mut:${t.mut}!important}
  ${S(k)} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(${t.ring},.45)!important}${S(k)} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:${t.ln}!important}
  ${S(k)} body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])):focus,${S(k)} #ntGate#ntGate input:focus,${S(k)} #ntt#ntt input:focus{box-shadow:0 0 0 3px rgba(${t.ring},.22)!important}
  ${S(k)} #nav #segi::after{background:${t.ln}!important}
  ${S(k)} #lnMenu{background:${t.Pan};box-shadow:${t.PanS};border-color:transparent}
  ${S(k)}.lnN{--gp:${t.gp};--gc:${t.F}}${S(k)}.lnN #nqAI{background:${t.M}!important;color:${t.on}!important;box-shadow:${t.Ms}!important}
  ${S(k)} #ntFiles#ntFiles,${S(k)} #nqOnb{--mut:${t.mut};--accent:${t.ln};--sheet:${t.pane};--gdF1:${t.dark ? 'rgba(255,255,255,.035)' : 'rgba(255,251,240,.5)'};--tint:rgba(${t.ring},.15)}
  ${S(k)} #ntFiles#ntFiles{background:${t.bi()}!important;background-color:${t.bc}!important}
  ${S(k)} #lnSky{background:none!important;z-index:0}
  ${S(k)} :is(#ntt#ntt,#mxRec#mxRec,#ntGate#ntGate,#lnView){background:${t.bi()}!important;background-color:${t.bc}!important;background-attachment:fixed!important}
  ${S(k)}.ln body.ui2.ui2 #settings#settings.lnSec>.row:has(#sclose){background:linear-gradient(180deg,transparent,${t.pb} 34%)!important}
  ${S(k)}.lnN{--lnSq:${t.pane}}${S(k)} #ntFiles#ntFiles #ntHo .hoMini .hoTiny{background:linear-gradient(transparent,${t.pb} 40%)!important}${S(k)} #lnMenu .sw7 u{box-shadow:0 0 0 2px ${t.pane}}
  ${S(k)} #sbOv{background:transparent!important${t.dark ? ';mix-blend-mode:lighten' : ''}}
  ${S(k)} #lnFst path:last-child{stroke:${t.dark ? t.pic : t.ln}}`;
  /* 按鍵自己的樣子 */
  css += `
  ${S('paper')} body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{background:radial-gradient(70% 60% at 36% 24%,rgba(255,214,190,.28),rgba(255,214,190,0)),linear-gradient(180deg,#cf4f37,#b03722)!important;box-shadow:0 0 0 1px #8f2b19,0 2px 0 #7d2414,0 10px 18px -10px rgba(140,40,20,.8)!important}   /* 紙本：麥克風是一顆朱紅印章 */
  ${S('paper')} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(190,68,44,.4)!important}${S('paper')} body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:#be442c!important}
  ${S('chalk')} body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{outline:2px dashed rgba(255,246,240,.5);outline-offset:4px}
  ${S('chalk')} body.ux.ui2[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{opacity:0!important}`;

  let flowOn = true; try { flowOn = localStorage.getItem('nt_flow') !== '0'; } catch (e) {}
  /* 流動的光。原本三團各佔一整層，畫面靜止時也要一直疊三層滿版半透明，筆記頁用電多一倍以上；
     改成先畫在一張 80×50 的小畫布，一秒 12 次，瀏覽器放大時自然糊開，螢幕上永遠只有一層。
     f.still(true) 停住（提筆、縮放時）；上課中、頁面看不到、使用者關掉動態效果時也不畫。 */
  const W = 80, HH = 50, calm = matchMedia('(prefers-reduced-motion:reduce)');
  function blob([c, a]) { const v = D.createElement('canvas'); v.width = v.height = 64; const x = v.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, 1], [.25, .82], [.5, .44], [.75, .13], [1, 0]].forEach(([p, k]) => g.addColorStop(p, `rgba(${c},${a * k})`)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return v; }
  const away = () => { try { const e = window.frameElement; if (!e) return false; const s = parent.getComputedStyle(e); return s.visibility === 'hidden' || +s.opacity < .05; } catch (e) { return false; } };
  const busy = () => H.classList.contains('ntSkinStill') || D.body.classList.contains('live') || D.body.classList.contains('ai');
  function flow(k) {
    const f = D.createElement('div'); f.className = 'lkFlow'; f.setAttribute('aria-hidden', 'true'); f.still = () => {};
    if (!flowOn) return f;
    const v = D.createElement('canvas'), x = v.getContext('2d'); v.width = W; v.height = HH; f.append(v);
    const B = LK[k].flow.map((b, i) => ({ v: blob(b), x: parseFloat(b[2]) / 100, y: parseFloat(b[3]) / 100, w: b[4] / 100, h: b[5] * 1.3 / 100, s: 1 / (3.4 + i * 1.3), p: i * 2.1 }));
    let t = 0, n = 0, hold = false, off = false, was = false;
    const draw = () => { x.clearRect(0, 0, W, HH); for (const b of B) { const a = t * b.s + b.p; x.drawImage(b.v, (b.x + Math.sin(a) * .34) * W, (b.y + Math.cos(a * .8) * .26) * HH, b.w * W, b.h * HH); } };
    draw();
    const id = setInterval(() => {
      if (f.isConnected) was = true; else { if (was) clearInterval(id); return; }
      if (hold || D.hidden || calm.matches || busy()) return;
      if (n++ % 10 === 0) off = away(); if (off) return;
      t += .08; draw();
    }, 80);
    f.still = b => { hold = b; };
    return f;
  }
  const back = k => `${LK[k].bi()}`;
  window.__ntLooks = { LK, css, flow, back, has: k => !!LK[k], mark: P => { const k = P && LK[P.id] ? P.id : ''; if (k) { if (H.dataset.lk !== k) H.dataset.lk = k; } else if (H.dataset.lk) delete H.dataset.lk; return !!k; } };
})();

/* 流體變形（12/25 Richard：按叉叉只是直接縮小，要像水一樣流動、變形，而且每個東西要有關聯）
   根因：筆記頁把所有面板的進出都改成「朝手指點的地方縮放到 2%」。按叉叉時手指在叉叉上，面板就往叉叉縮，
   跟原本打開它的那顆鍵沒有關係；形狀也從頭到尾是同一個長方形，看起來就只是縮小。
   做法：記住面板是哪顆鍵打開的，收起時流回那顆鍵。面板切成一疊薄片，靠近鍵的先走、遠的晚一點跟上，中間自然變細，像水被吸進去；
   打開是同一條路倒著走。水的形狀畫在一張和面板差不多大的小畫布上（一個色塊），面板本身只換透明度和裁切，不重新排版。
   影子和外框也跟著同一個形狀走（12/25 Richard：外框和陰影突然跳過去）：以前路上只畫一圈淡影，到最後一格才換成面板真正的大影子。
   現在讀面板自己的 box-shadow，每一格照水的形狀畫在一張四到六分之一大小的畫布上再放大（影子本來就是糊的，看不出差別，也不必讓整塊面板即時模糊），
   一滴水時影子又小又貼，長大才慢慢散開，最後一格和面板真正的影子一樣。
   收回要像展開倒過來（12/25 Richard：縮回去不連貫，像硬疊一塊東西上去）。根因：內容在前 60 毫秒就淡光，剩下的路只有一塊全白的色塊蓋在已經變亮的頁面上；到了鍵上又是整塊蓋住字再突然不見。
   現在內容跟著水的形狀一起被帶走、一起變小，邊走邊淡；快到鍵的時候水自己淡進鍵裡；背景的霧和形狀同時走完。展開、收回走同一條路。
   只在進出那 0.3 秒跑，跑完畫布就清掉、不佔顯示記憶體；沒有常駐的計時器。
   用法：__ntFluid.open(面板, {src: 鍵})、__ntFluid.close(面板, {src: 鍵}) 回傳 {finished, effect}（跟 animate() 一樣用）；找不到來源鍵或開了「減少動態效果」回傳 null，照舊的走。 */
(() => {
  const RM = matchMedia('(prefers-reduced-motion:reduce)'), D = document;
  const LAG = .5, N = 24, SHOW = [.3, .8];   /* 遠近兩端差多少、切幾片、內容從幾成開始看得見到完全清楚 */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t);
  /* 時間和速度（12/25 Richard：還是卡卡的，不要移動那麼快）。根因不是掉格：以前展開 320 毫秒、一起步就最快，遠端那頭 0.1 秒就衝完全程，
     600 px 的路第一格跳 63 px、最快一格跳 155 px，60 幀再穩看起來也是一格一格跳。現在照距離給 440～600 毫秒，頭尾都是慢慢起步、慢慢停，最快一格約 45 px；展開、收回同一條曲線。 */
  const pace = p => .62 * p + .38 * soft(p), span = G => clamp(400 + .32 * Math.hypot(G.P.near + G.S.sg * G.P.len - G.S.u, G.P.mid - G.S.c), 440, 600);
  const from = new WeakMap(), live = new Map(); let last = null;
  /* 筆記頁把 animate() 包了好幾層（放慢、把淡入改成縮放），這裡直接用原生的 */
  const play = (e, k, o) => { try { const a = new Animation(new KeyframeEffect(e, k, o), D.timeline); a.play(); return a; } catch (x) { return null; } };
  addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button,[role=button]'); if (b) last = { b, t: performance.now() }, hold(b); }, { capture: true, passive: true });

  /* 選單裡的鍵打開視窗：選單自己會收掉，視窗就從打開選單的那顆鍵出來、回去，不會流回一個已經不在的地方 */
  const home = new WeakMap(); function hold(b) { for (let p = b.parentElement; p; p = p.parentElement) if (from.has(p)) return home.set(b, { p, up: from.get(p) }); }
  const real = b => { const h = b && home.get(b); if (!h) return b; const j = live.get(h.p); return !h.p.isConnected || (j && j.out) || !b.isConnected || getComputedStyle(b).visibility === 'hidden' ? real(h.up) : b; };
  const shown = b => { if (!b || !b.isConnected) return null; const r = b.getBoundingClientRect(); return r.width > 8 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight ? r : null; };
  function source(el, given) {
    given = real(given); if (given) return shown(given) ? given : null; const old = real(from.get(el)); if (shown(old)) return old;
    const nm = el.getAttribute('aria-label'), nav = nm && [...D.querySelectorAll('nav button')].find(b => b.getAttribute('aria-label') === nm); if (shown(nav)) return nav;   /* 工具的設定面板和工具鍵同名 */
    return last && performance.now() - last.t < 900 && !el.contains(last.b) && shown(real(last.b)) ? real(last.b) : null;
  }
  /* ---------- 顏色：照面板的底色（漸層就照它的每一段），圓形的來源鍵再混一點鍵的顏色 ---------- */
  const COL = /rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)/g;
  function paint(e) { const c = getComputedStyle(e), g = c.backgroundImage.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/g), s = g && g.at(-1).match(COL); if (s && s.length > 1) return s; const b = c.backgroundColor; return /rgba?\(.*, 0\)|transparent/.test(b) ? null : [b, b]; }
  const edge = c => { const m = c.boxShadow.match(/(rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)) 0px 0px 0px (0\.\d+|1|1\.5)px(?! inset)/); return m ? m[1] : parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== 'none' ? c.borderTopColor : null; };
  const shades = c => c.boxShadow.split(/,(?![^(]*\))/).map(t => { const q = t.match(COL), n = t.replace(COL, '').match(/-?[\d.]+px/g); return q && n && !/inset/.test(t) ? { c: q[0], x: parseFloat(n[0]), y: parseFloat(n[1]), b: parseFloat(n[2] || 0), s: parseFloat(n[3] || 0) } : null; }).filter(q => q && (q.b > 1 || Math.abs(q.y) > 1) && q.b < 200 && q.s < 60);

  /* ---------- 畫布：一塊面板用兩張（影子在下、水在上），最多兩組，輪流用 ---------- */
  const pool = [], FAR = 4000;   /* 影子畫在外面多遠，只留影子 */
  const cv = n => { const c = D.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.dataset.nqGhost = '1'; c.className = n; return c; };
  function canvas(host, z) { let c = pool.find(x => !x.on); if (!c) { c = cv('ntFluid'); c.sh = cv('ntFluidS'); c.tmp = D.createElement('canvas'); pool.push(c); } c.on = 1; for (const e of [c.sh, c]) { e.style.cssText = `position:fixed;left:0;top:0;margin:0;transform-origin:0 0;pointer-events:none;z-index:${z};contain:strict`; if (e.parentNode !== host) host.append(e); } return c; }
  const drop = c => { c.on = 0; for (const e of [c, c.sh, c.tmp]) { e.width = e.height = 0; e.style.display = 'none'; e.style.opacity = ''; } };

  /* ---------- 形狀：k＝1 是整塊面板，0 是縮在鍵裡的一滴 ---------- */
  function outline(k, P, S) {
    const L = [], R = [], v = S.v, sg = S.sg;
    for (let i = 0; i <= N; i++) {
      const s = .5 - .5 * Math.cos(Math.PI * i / N), a = clamp(k * (1 + LAG) - LAG * (1 - s), 0, 1), e = soft(a), w = Math.pow(soft(a), 1.35), neck = S.r * (1 - .5 * Math.sin(Math.PI * Math.min(1, k * 1.4)));   /* 還沒流到的那一段：中途細一點，不會細成一根線 */
      const u = mix(S.u + sg * (2 * s - 1) * S.r, P.near + sg * s * P.len, e), c = mix(S.c, P.mid, soft(Math.min(1, a * 1.25))) + Math.sin(s * 7 + k * 8) * 22 * a * (1 - a), h = mix(neck, P.half, w);
      L.push(v ? [c - h, u] : [u, c - h]); R.push(v ? [c + h, u] : [u, c + h]);
    }
    return cap(L, R, v ? 1 : 0, mix(P.rad, Math.max(P.rad, Math.min(P.half, P.len / 2)), soft(clamp((1 - k) * 1.35, 0, 1))), S.r), L.concat(R.reverse());
  }
  /* 兩頭收圓：照當下真正的長度算。只照最後的長度算，剛流出來那幾格會是切平的 */
  function cap(L, R, a, rad, r) {
    const b = 1 - a, H = L.map((p, i) => (R[i][b] - p[b]) / 2), u0 = L[0][a], u1 = L[N][a], half = Math.abs(u1 - u0) / 2, q0 = Math.min(rad, half, Math.max(H[2], r * .5)), q1 = Math.min(rad, half, Math.max(H[N - 2], r * .5));
    for (let i = 0; i <= N; i++) { const d0 = Math.abs(L[i][a] - u0), d1 = Math.abs(u1 - L[i][a]), q = d0 < d1 ? q0 : q1, d = Math.min(d0, d1); if (d >= q || q < 1) continue; const t = Math.sqrt(q * q - (q - d) * (q - d)), h = Math.min(H[i], Math.max(t * H[i] / q, H[i] - q + t)), m = (L[i][b] + R[i][b]) / 2; L[i][b] = m - h; R[i][b] = m + h; }
  }
  function geo(el, sr) {
    const r = el.getBoundingClientRect(), bx = sr.left + sr.width / 2, by = sr.top + sr.height / 2, gx = Math.max(r.left - bx, bx - r.right, 0), gy = Math.max(r.top - by, by - r.bottom, 0), v = gy >= gx;
    const sg = v ? (by <= r.top + r.height / 2 ? 1 : -1) : (bx <= r.left + r.width / 2 ? 1 : -1), rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
    return { r, S: { v, sg, u: v ? by : bx, c: v ? bx : by, r: Math.min(sr.width, sr.height, 44) * .36 }, P: { near: v ? (sg > 0 ? r.top : r.bottom) : (sg > 0 ? r.left : r.right), len: v ? r.height : r.width, mid: v ? r.left + r.width / 2 : r.top + r.height / 2, half: (v ? r.width : r.height) / 2, rad } };
  }

  const set = (e, k, v) => v == null ? e.style.removeProperty(k) : e.style.setProperty(k, v, 'important');
  const POSE = ['scale', 'translate', 'transform'], pose = new WeakMap();   /* 打開時的位置和大小：收的時候 class 已經拿掉，樣式會先縮回去，要照打開的樣子收 */
  function tidy(J, gone) { const { el, body } = J; ['opacity', 'will-change', ...POSE, 'visibility', 'pointer-events'].forEach(k => set(el, k, null)); J.loose(1); set(body, 'clip-path', null); if (gone && !J.stay) { set(el, 'visibility', 'hidden'); } else if (J.stay) void el.offsetWidth; set(el, 'transition', null); drop(J.c); live.delete(el); }

  function start(el, out, o) {
    if (RM.matches || !el || !el.isConnected || el.dataset.nqGhost || /toast|_tip_/i.test(el.id + ' ' + el.className)) return null;   /* 提示訊息不是從鍵裡出來的 */ const body = o.body || el, was = live.get(el);
    if (was) { if (was.out === out) return was.api; was.out = out; was.v0 = was.k; was.t = 0; was.fresh(); return was.api; }   /* 半路反悔：從現在的形狀接著走 */
    const src = source(el, o.src), sr = shown(src); if (!sr) return null; const cs0 = getComputedStyle(el); if (cs0.display === 'none' || (!o.stay && cs0.visibility === 'hidden') || cs0.display === 'inline') return null;
    const up = getComputedStyle(el.parentElement), box0 = up.zIndex !== 'auto' && up.position !== 'static'; if (!/fixed|absolute/.test(cs0.position) && !box0) return null;   /* 放在遮罩裡置中的視窗也可以，水畫在它和遮罩中間 */
    if (out && pose.has(el)) { set(el, 'transition', 'none'); POSE.forEach((k, i) => set(el, k, pose.get(el)[i])); }
    const w0 = body.offsetWidth, h0 = body.offsetHeight; if (w0 < 90 || h0 < 40 || w0 * h0 > innerWidth * innerHeight * .62) return null;
    const cols = paint(body); if (!cols) return null; from.set(el, src);
    if (!out) { el.getAnimations().forEach(q => q.cancel()); if (!o.stay) set(el, 'animation', 'none'); }   /* 舊的進場動畫（縮放）停掉，不然量到的是縮小時的位置 */
    const z = o.z ?? (box0 && (cs0.zIndex === 'auto' || cs0.position === 'static') ? -1 : (parseInt(cs0.zIndex) || 1) - 1), csb = getComputedStyle(body), shs = shades(csb), thin = cols.some(q => { const m = q.match(/[,/] ?([\d.]+)\)$/); return m && /rgba|\//.test(q) && +m[1] < .97; }), c = canvas(o.host || el.parentElement, z), line = edge(csb), round = getComputedStyle(src).borderRadius === '50%' && paint(src), tint = round && round[Math.min(1, round.length - 1)], x = c.getContext('2d');
    const calm = () => o.stay || el.getAnimations().forEach(q => q.cancel());   /* 開的路上別的程式又補一段進場縮放：停掉，不然記下來的是縮放到一半的大小，收的第一格會跳 */
    const J = { el, body, out, c, k: out ? 1 : 0, v0: out ? 1 : 0, t: 0, stay: o.stay }; live.set(el, J);
    /* 內容跟著形狀：把面板整塊對到水當下的外框（只動 transform，不重新排版）。home0＝沒有任何位移縮放時的左上角 */
    const org = body.style.transformOrigin; let home0 = null;
    const seat = () => { set(body, 'transform-origin', '0 0'); POSE.forEach(k => set(body, k, 'none')); const q = body.getBoundingClientRect(); home0 = { x: q.left, y: q.top, w: q.width || 1, h: q.height || 1 }; };
    const free = J.loose = all => { set(body, 'transform-origin', null); set(body, 'box-shadow', null); if (org) body.style.transformOrigin = org; POSE.forEach((k, i) => set(body, k, !all && J.out && body === el && pose.has(el) ? pose.get(el)[i] : null)); if (!all && o.stay && body === el) set(el, 'scale', '1'); };
    const lay = () => [body.offsetLeft, body.offsetTop, body.offsetWidth, body.offsetHeight, el.offsetLeft, el.offsetTop].join(); let was0 = '';
    let ok, G = geo(body, sr), box = null, prev = 0, hit = 0;
    J.fresh = () => { const p = new Promise(q => { ok = q; }); J.api = { finished: p, effect: { getComputedTiming: () => ({ endTime: J.out ? 1200 : 600 }) } }; hit = 0; set(el, 'pointer-events', J.out ? 'none' : null); }; J.fresh();
    set(el, 'transition', 'none'); set(el, 'will-change', 'opacity, transform'); if (!out) set(el, 'opacity', '0'); if (o.stay) { set(el, 'scale', '1'); set(el, 'visibility', 'visible'); }
    if (!out) live.forEach(q => { if (q.out && q !== J && q.c.parentNode === c.parentNode) for (const e of [q.c, q.c.sh]) e.style.zIndex = Math.min(z - 1, +e.style.zIndex || 0); });   /* 選單正在流回去、視窗正在開：收的那個走在下面，不蓋到新的 */
    const SS = w0 * h0 > 2e5 ? 6 : 4, pd = Math.min(150, 12 + Math.max(0, ...shs.map(q => q.b + Math.max(0, q.s) + Math.max(Math.abs(q.x), Math.abs(q.y))))), y = c.sh.getContext('2d'), tmp = c.tmp, t2 = tmp.getContext('2d');   /* 每組各用各的：選單正在收、視窗正在開，兩個同時跑時大小不一樣 */
    const size = () => { const { r } = G, l = Math.floor(Math.min(r.left, sr.left) - 4), t = Math.floor(Math.min(r.top, sr.top) - 4), w = Math.ceil(Math.max(r.right, sr.right) + 4 - l), h = Math.ceil(Math.max(r.bottom, sr.bottom) + 4 - t); if (box && box.l === l && box.t === t && box.w === w && box.h === h) return; const q = Math.min(devicePixelRatio || 1, 1.5); box = { l, t, w, h, q };
      const fit = (e, l, t, w, h, q) => { e.width = Math.ceil(w * q); e.height = Math.ceil(h * q); e.style.width = e.width / q + 'px'; e.style.height = e.height / q + 'px'; e.style.transform = `translate(${l}px,${t}px)`; }; fit(c, l, t, w, h, q); if (shs.length) { fit(c.sh, l - pd, t - pd, w + pd * 2, h + pd * 2, 1 / SS); tmp.width = c.sh.width; tmp.height = c.sh.height; } };
    const shape = p => { const w = new Path2D(), n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let a = m(p[n - 1], p[0]); w.moveTo(a[0], a[1]); for (let i = 0; i < n; i++) { const b = m(p[i], p[(i + 1) % n]); w.quadraticCurveTo(p[i][0], p[i][1], b[0], b[1]); } w.closePath(); return w; };
    /* 影子：同一個形狀，照面板自己的每一層影子畫；外擴是負的就先把形狀削小 */
    const stamp = (g, w, grow) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, tmp.width, tmp.height); g.setTransform(1 / SS, 0, 0, 1 / SS, (pd - box.l) / SS, (pd - box.t) / SS); g.globalCompositeOperation = 'source-over'; g.fillStyle = g.strokeStyle = '#000'; g.lineJoin = 'round'; g.fill(w); if (grow) { g.lineWidth = Math.abs(grow) * 2; if (grow < 0) g.globalCompositeOperation = 'destination-out'; g.stroke(w); } };
    const shade = (w, k) => { if (!shs.length) return; const f = mix(.28, 1, k), M = c.sh.width; y.setTransform(1, 0, 0, 1, 0, 0); y.globalCompositeOperation = 'source-over'; y.shadowColor = 'transparent'; y.clearRect(0, 0, M, c.sh.height);
      for (const q of shs) { stamp(t2, w, q.s * f); y.shadowColor = q.c; y.shadowBlur = q.b * f / SS; y.shadowOffsetX = q.x * f / SS + FAR; y.shadowOffsetY = q.y * f / SS; y.drawImage(tmp, -FAR, 0); }
      if (thin) { stamp(t2, w, -SS); y.shadowColor = 'transparent'; y.globalCompositeOperation = 'destination-out'; y.drawImage(tmp, 0, 0); } };   /* 半透明的面板底下不能透出影子 */
    const draw = k => {
      if (k >= 1) { free(); x.clearRect(0, 0, 1e5, 1e5); y.clearRect(0, 0, 1e5, 1e5); set(el, 'opacity', '1'); set(body, 'clip-path', null); return; }   /* 整塊面板：用它自己的影子，兩個疊著會變深 */
      const p = outline(k, G.P, G.S); const v = G.S.v, a = v ? 1 : 0, M = p.length - 1; let t = 1e9, b = -1e9, m = 0, hw = 0; for (let i = 0; i <= N; i++) { t = Math.min(t, p[i][1]); b = Math.max(b, p[M - i][1]); const h = (p[M - i][1 - a] - p[i][1 - a]) / 2; if (h > hw) hw = h, m = (p[M - i][1 - a] + p[i][1 - a]) / 2; } x.setTransform(box.q, 0, 0, box.q, -box.l * box.q, -box.t * box.q); x.clearRect(box.l, box.t, box.w, box.h);
      const w = shape(p); shade(w, k);
      const g = x.createLinearGradient(0, t, 0, b); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); x.fillStyle = g; x.fill(w);
      if (tint && k < .6) { x.globalAlpha = soft(1 - k / .6) * .9; x.fillStyle = tint; x.fill(w); x.globalAlpha = 1; } if (line) { x.strokeStyle = line; x.lineWidth = 1; x.stroke(w); }
      const op = soft(clamp((k - SHOW[0]) / (SHOW[1] - SHOW[0]), 0, 1)), melt = String(soft(clamp(k / .14, 0, 1))); set(el, 'opacity', String(op)); c.style.opacity = c.sh.style.opacity = melt;
      if (op > 0) { if (!home0) seat(); /* 內容放在水最胖的那一段（離鍵遠的那頭），只會變小不會被拉大 */
        const ln = Math.abs(p[N][a] - p[0][a]), g = Math.min(ln, G.P.len * mix(.55, 1, k)), z0 = p[N][a] - (G.S.sg > 0 ? g : 0), sx = Math.max(.05, v ? hw * 2 / home0.w : g / home0.w), sy = Math.max(.05, v ? g / home0.h : hw * 2 / home0.h), l = v ? m - hw : z0, t = v ? z0 : m - hw;
        set(body, 'box-shadow', 'none'); set(body, 'transform', `matrix(${sx},0,0,${sy},${l - home0.x},${t - home0.y})`); set(body, 'clip-path', 'polygon(' + p.map(q => `${((q[0] - l) / sx).toFixed(1)}px ${((q[1] - t) / sy).toFixed(1)}px`).join() + ')'); } else set(body, 'clip-path', null);
    };
    const land = () => { const s = src, g = s.querySelector('svg') || s; if (window.__ntBump) return window.__ntBump(s); play(g, [{ scale: '1 1' }, { scale: '1.2 .84', offset: .28 }, { scale: '.93 1.08', offset: .58 }, { scale: '1 1' }], { duration: 440, easing: 'ease-out' }); };
    const end = () => { const done = ok, keep = () => { const c = getComputedStyle(el); pose.set(el, POSE.map(k => c[k])); }; if (!J.out && !J.stay) calm(), keep(); tidy(J, J.out); if (!J.out && J.stay) keep();   /* 還關著 transition 的時候記：放開之後量到的是半路上的大小，收的第一格會跳一下 */
      done(); };
    const step = now => {
      if (live.get(el) !== J) return; if (!el.isConnected) { tidy(J); ok(); return; }
      J.t += prev ? clamp(now - prev, 0, 34) : 0; prev = now;   /* 剛打開那一格常常很長：慢的格子不跳過，照順序走完 */
      const p = clamp(J.t / (span(G) * Math.max(.35, Math.abs(J.v0 - (J.out ? 0 : 1)))), 0, 1); J.k = mix(J.v0, J.out ? 0 : 1, pace(p));
      if (!J.out && J.t < 90) { const s = lay(); if (s !== was0) { was0 = s; calm(); free(); G = geo(body, sr); home0 = null; } }   /* 剛打開時別的程式還會補東西進來：大小或位置真的變了才重量，每一格都量會卡 */
      size(); draw(J.k); if (J.out && J.k < .2 && !hit) { hit = 1; land(); }
      if (p >= 1) end(); else requestAnimationFrame(step);
    };
    size(); draw(J.k); requestAnimationFrame(step); return J.api;
  }
  /* 有背景遮罩的視窗（檔案頁的對話框、一鍵講義、使用說明）：視窗流回鍵裡的同時，背景自己淡掉，兩個都走完才清掉內容 */
  function bye(box, sheet, clear) {
    const a = sheet && box.classList.contains('on') && start(sheet, true, {}); box.classList.remove('on'); const end = () => { box.classList.remove('bye'); if (!box.classList.contains('on')) clear(); };
    if (a) { box.classList.add('bye'); a.finished.then(end); } else setTimeout(end, 260);
  }
  /* 面板裡面換內容（多一列、少一列、換下一步）：以前舊的瞬間不見、下面的瞬間補上、外框瞬間變矮。
     按下去的時候先記住每一塊在哪；內容一換，舊的那塊淡掉、留下來的從原位滑過去、新的淡進來、外框跟著長高或縮矮。只在按了面板裡的東西之後一秒內看著。 */
  const SOFT = 'aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11),#ntTour .tuSheet,#nfDlg>div,#ntHo>div,#clov,#ntAgentPanel'; let mem = null;
  function note(e) {
    const el = e.target.closest && e.target.closest(SOFT); if (!el || RM.matches || live.has(el)) return; if (mem) mem.mo.disconnect();
    const o = el.getBoundingClientRect(), at = new Map(); let n = 0; const go = (p, d) => { for (const k of p.children) { if (n > 90) return; const r = k.getBoundingClientRect(); if (r.width * r.height < 60 || k instanceof SVGElement) continue; n++; at.set(k, r); if (d < 4) go(k, d + 1); } }; go(el, 0);
    const M = mem = { el, o, at, mo: new MutationObserver(L => swap(M, L)) }; M.mo.observe(el, { childList: true, subtree: true }); setTimeout(() => { M.mo.disconnect(); if (mem === M) mem = null; }, 1000);
  }
  function swap(M, L) {
    const { el, o, at } = M; if (!el.isConnected || live.has(el) || el.offsetWidth < 90) return; const gone = new Set(), add = new Set(), host = new Set();
    for (const m of L) { if (m.target.closest('svg,.ntSoft')) continue; for (const k of m.removedNodes) if (at.has(k) && !k.isConnected && !k.dataset.nqGhost) gone.add(k), host.add(m.target); for (const k of m.addedNodes) if (k.nodeType === 1 && k.isConnected && !k.classList.contains('ntSoft') && !k.dataset.nqGhost && !(k instanceof SVGElement) && getComputedStyle(k).position !== 'absolute' && k.offsetHeight > 14) add.add(k), host.add(m.target); }
    if (!host.size) return; const now = el.getBoundingClientRect(), dh = now.height - o.height, big = [...gone].reduce((s, k) => s + at.get(k).width * at.get(k).height, 0) + [...add].reduce((s, k) => s + k.offsetWidth * k.offsetHeight, 0); if (big < 3000 || big > 9e5) return;
    M.mo.disconnect(); const mv = [], T = 260, E = 'cubic-bezier(.3,.7,.2,1)';
    for (let p of host) for (; p && el.contains(p); p = p.parentElement) for (const k of p.children) { const a = at.get(k); if (!a || add.has(k) || mv.some(q => q[0] === k)) continue; const b = k.getBoundingClientRect(), dy = a.top - o.top - (b.top - now.top), dx = a.left - o.left - (b.left - now.left); if (![...host].some(h => h !== k && k.contains(h)) && Math.abs(dy) + Math.abs(dx) > 2) mv.push([k, dx, dy]); }
    if (gone.size && getComputedStyle(el).position === 'static') { el.style.position = 'relative'; setTimeout(() => el.style.removeProperty('position'), 320); } const S = el.scrollTop;
    for (const k of gone) { const a = at.get(k), g = k.cloneNode(true); g.querySelectorAll('svg *').forEach(q => { q.style.strokeDashoffset = '0'; }); g.querySelectorAll('[id]').forEach(q => q.removeAttribute('id')); g.removeAttribute('id'); g.classList.add('ntSoft'); g.dataset.nqGhost = '1'; g.setAttribute('aria-hidden', 'true'); g.inert = true;
      g.style.cssText += `;position:absolute!important;left:${a.left - o.left - el.clientLeft}px!important;top:${a.top - o.top - el.clientTop + S}px!important;width:${a.width}px!important;height:${a.height}px!important;margin:0!important;pointer-events:none!important;animation:none!important;box-sizing:border-box!important`; el.append(g); const f = play(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' }), rm = () => { g.__nqOut = true; g.parentNode && g.parentNode.removeChild(g); };   /* __nqOut：筆記頁不要再幫它做一次退場 */ f ? f.finished.then(rm, rm) : rm(); }
    add.forEach(k => play(k, [{ opacity: 0 }, { opacity: 1 }], { duration: T, delay: gone.size ? 70 : 0, easing: 'ease-out', fill: 'backwards' }));
    mv.forEach(([k, x, y]) => play(k, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: T, easing: E }));
    const dw = now.width - o.width, box = r => ({ width: r.width + 'px', height: r.height + 'px', minHeight: '0px', maxHeight: 'none', overflow: 'hidden' }); if (Math.abs(dh) < 2 && Math.abs(dw) < 2 && Math.abs(now.left - o.left) + Math.abs(now.top - o.top) < 2) return;
    const a = play(el, [box(o), box(now)], { duration: T, easing: E }), r1 = el.getBoundingClientRect(), x = o.left - r1.left, y = o.top - r1.top; if (a && Math.abs(x) + Math.abs(y) > 2 && getComputedStyle(el).translate === 'none') play(el, [{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: T, easing: E });   /* 先套上舊的大小再量差多少：置中的視窗變矮時上緣會自己往下走 */
  }
  addEventListener('pointerdown', note, { capture: true, passive: true });
  window.__ntFluid = { bye, open: (el, o = {}) => start(el, false, o), close: (el, o = {}) => start(el, true, o), has: el => live.has(el) || from.has(el), busy: el => live.has(el), stop: el => { const J = live.get(el); J && tidy(J); } };
})();

/* 白金／黑金（12/22 Richard：白底配金色、黑金；學習和筆記要同一套，不要死白，要有漸層和一點暗的地方）
   外框、學習頁、筆記頁三頁都載入這一份，顏色只在這裡定義一次。
   只取代「跟隨系統／明亮／深色」三個預設風格；使用者自己選的紙本、深夜藍、自訂顏色照舊。 */
(() => {
  'use strict';
  if (window.__ntGold || (() => { try { return localStorage.getItem('nt_line') === '0' || localStorage.getItem('nt_ui2') === '0'; } catch (e) { return false; } })()) return;   /* 關掉「一條線介面」＝原本的配色 */
  /* 觸控平板：毛玻璃（backdrop-filter）每一格都要把底下重新模糊一次，捲動、縮放會掉格 → 拿掉模糊、底色補到幾乎不透明（ntSm）。
     判斷和筆記頁的 nq-smooth 相同；工具列的毛玻璃一律寫 var(--ntBl,blur(…))，不要直接寫 blur */
  { let p = null; try { p = localStorage.getItem('nq:smooth'); } catch (e) {} const m = q => matchMedia(q).matches; if (p === '1' || (p !== '0' && m('(any-pointer: coarse)') && !m('(pointer: fine) and (hover: hover)'))) document.documentElement.classList.add('ntSm'); }
  const L = { id: 'gold', dark: false, bg: '#ece8df', s1: '#fbf9f5', s2: '#efebe2', ink: '#211d17', mut: '#6a6255', dim: '#a39a8b', hair: 'rgba(96,74,32,.14)', hi: 'rgba(255,255,255,.85)', g1: '#d9b566', g2: '#a87b29', on: '#ffffff', sh: '0 1px 0 rgba(255,255,255,.9) inset,0 14px 34px -14px rgba(84,64,26,.28),0 2px 6px rgba(84,64,26,.07)' };
  const K = { id: 'goldnight', dark: true, bg: '#141311', s1: '#211f1b', s2: '#2b2823', ink: '#f3eee4', mut: '#aba290', dim: '#7d7566', hair: 'rgba(226,192,120,.14)', hi: 'rgba(255,240,208,.07)', g1: '#efd595', g2: '#d3a954', on: '#241b09', sh: '0 1px 0 rgba(255,236,196,.08) inset,0 16px 36px -14px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.3)' };
  /* 珍珠白：左上有光、右下沉一點；黑金：左上一點暖光 */
  const BG = {
    gold: 'radial-gradient(95% 85% at 18% -8%,#fffefb 0%,rgba(255,254,251,0) 62%),radial-gradient(80% 75% at 104% 104%,rgba(201,176,124,.30) 0%,rgba(201,176,124,0) 66%),linear-gradient(168deg,#f8f6f1 0%,#f0ece4 55%,#e8e3d8 100%)',
    goldnight: 'radial-gradient(90% 80% at 16% -10%,rgba(196,156,80,.17) 0%,rgba(196,156,80,0) 60%),radial-gradient(80% 70% at 104% 106%,rgba(196,156,80,.10) 0%,rgba(196,156,80,0) 62%),linear-gradient(168deg,#1d1b18 0%,#151412 55%,#0f0e0d 100%)'
  };
  /* 底色一定要寫：分鏡引擎靠它判斷深淺；漸層固定在螢幕上，疊起來的層才接得起來 */
  const bg = () => 'background-color:var(--gdBc)!important;background-image:var(--gdBi)!important;background-attachment:fixed!important';   /* 顏色在 glass 的 --gdBc／--gdBi；深夜藍、黑板、紙本由 looks.js 換掉 */
  const LKS = window.__ntLooks;
  /* 12/25 Richard：反光稍微太強，降一點點。亮邊、高光、內側金光約降三到四成，底色和陰影不動 */
  const METAL = 'radial-gradient(75% 55% at 34% 14%,rgba(255,252,238,.5),rgba(255,252,238,0) 70%),linear-gradient(155deg,#ecd49a 0%,#dab567 34%,#bf9142 68%,#d3ae60 100%)';
  const vars = `--gdM:${METAL};--gdMs:inset 0 1px 0 rgba(255,250,232,.52),inset 0 -1px 1px rgba(104,72,16,.26),0 0 0 .5px rgba(128,92,30,.45),0 10px 22px -8px rgba(150,108,34,.55),0 2px 5px rgba(120,86,28,.22);--gdOn:#2a1f0a;`;
  const glass = `html.gd{--gdBc:${L.bg};--gdBi:${BG.gold};${vars}--gdP:linear-gradient(180deg,#fdfbf8 0%,#f8f5ee 60%,#f2eee5 100%);--gdPs:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -1px 0 rgba(150,118,56,.10),0 0 0 .75px rgba(150,118,56,.26),0 8px 20px -10px rgba(84,64,26,.32),0 1px 3px rgba(84,64,26,.08);--gdE:rgba(255,255,255,.6);--gdG:linear-gradient(180deg,rgba(255,254,251,.80),rgba(250,247,240,.58) 55%,rgba(253,251,246,.72));--gdGs:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -10px 16px -13px rgba(188,150,74,.18),0 0 0 .75px rgba(150,118,56,.22),0 14px 30px -14px rgba(84,64,26,.34);--gdInk:#211d17;--gdLn:#a87b29}
  html.ntSm{--ntBl:none}html.gd.ntSm{--gdG:linear-gradient(180deg,rgba(255,254,251,.98),rgba(249,246,239,.95) 55%,rgba(252,250,245,.97))}
  html.gd.gdK{--gdBc:${K.bg};--gdBi:${BG.goldnight};--gdP:linear-gradient(180deg,#2f2b26 0%,#25221d 60%,#1d1b17 100%);--gdPs:inset 0 1px 0 rgba(255,234,190,.105),0 0 0 .75px rgba(214,172,92,.30),0 10px 22px -10px rgba(0,0,0,.7);--gdE:rgba(230,194,120,.15);--gdG:linear-gradient(180deg,rgba(56,51,43,.96),rgba(33,30,26,.96) 55%,rgba(40,36,30,.96));--gdGs:inset 0 1px 0 rgba(255,234,190,.13),inset 0 -10px 16px -13px rgba(214,172,92,.17),0 0 0 .5px rgba(0,0,0,.5),0 14px 30px -12px rgba(0,0,0,.65);--gdInk:#f3eee4;--gdLn:#d9b260}
  html.gd{--gdF:rgba(122,94,40,.075);--gdFl:rgba(150,118,56,.24);--gdPan:linear-gradient(180deg,#fffefb 0%,#faf7f0 62%,#f5f0e6 100%);--gdPanS:inset 0 1px 0 rgba(255,255,255,.6),0 0 0 .75px rgba(150,118,56,.26),0 34px 70px -26px rgba(84,64,26,.52),0 4px 14px rgba(84,64,26,.08);--gdVeil:rgba(240,234,223,.74)}
  html.gd.gdK{--gdF:rgba(255,232,186,.065);--gdFl:rgba(226,192,120,.22);--gdPan:linear-gradient(180deg,#2c2822 0%,#221f1a 60%,#1c1a16 100%);--gdPanS:inset 0 1px 0 rgba(255,234,190,.105),0 0 0 .75px rgba(214,172,92,.30),0 34px 70px -24px rgba(0,0,0,.85);--gdVeil:rgba(12,11,9,.66)}`;
  const add = (d, css) => { const s = d.createElement('style'); s.id = 'ntGoldCss'; s.textContent = glass + css + (LKS ? LKS.css : ''); d.head.appendChild(s); };
  const mark = P => { const c = document.documentElement.classList; const k = !!LKS && LKS.mark(P); c.toggle('gd', k || !!P && !!BG[P.id]); c.toggle('gdK', k ? !!P.dark : !!P && P.id === 'goldnight'); };
  /* 外框：預設風格換成白金／黑金 */
  const pal = P => { const q = ['system', 'light', 'dark'].includes(P.id) ? Object.assign({}, P.dark ? K : L) : P; mark(q); return q; };
  window.__ntGold = { L, K, BG, add, mark, pal, pics: { light: { d: L.bg, s: L.s1, i: L.ink, sub: L.mut, a: L.g2 }, dark: { d: K.bg, s: K.s1, i: K.ink, sub: K.mut, a: K.g2 } } };

  if (window.LINE_PAGE === 'learn' || window.LINE_PAGE === 'phone') {
    add(document, `
  html.gd body.ui2[data-theme]{--ink:#211d17;--pane:#fbf9f5;--line:rgba(96,74,32,.16);--accent:#a87b29;--on-accent:#fff;--mut:#6a6255;${bg('gold')}}
  html.gd.gdK body.ui2[data-theme]{--ink:#f3eee4;--pane:#24211d;--line:rgba(226,192,120,.18);--accent:#d3a954;--on-accent:#241b09;--mut:#aba290;${bg('goldnight')}}
  html.gd body.ui2 #cvPanel .cvi:is(:hover,.on){background:var(--gdF)!important}
  /* 做成影片的進度小卡、上課紀錄和播放器（mixa/lessons.js 自己帶灰底黑鍵） */
  html.gd body .mxCard.mxCard{bottom:min(calc(100dvh - var(--lnLY,100dvh) + 58px),46dvh);padding:20px;border:0;border-radius:28px;background:var(--gdPan);color:var(--gdInk);box-shadow:var(--gdPanS);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;font-size:15px;animation:gdCard .42s cubic-bezier(.2,.9,.25,1) both}@keyframes gdCard{from{opacity:0;translate:0 14px;scale:.97}}
  html.gd body .mxCard b{font-size:17px;font-weight:650}html.gd body .mxCard p{opacity:.76;margin-bottom:14px}
  html.gd body .mxBtn.mxBtn{min-height:46px;padding:0 20px;border:0;border-radius:23px;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs);transition:scale .16s}html.gd body .mxBtn.mxBtn:active{scale:.96}html.gd body .mxBtn.mxBtn.pri{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd body .mxBar{background:var(--gdF);box-shadow:inset 0 0 0 1px var(--gdFl)}html.gd body .mxBar i{background:var(--gdLn);border-radius:3px}
  html.gd #mxRec#mxRec{${bg('gold')};color:var(--gdInk);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;font-size:15px}html.gd.gdK #mxRec#mxRec{${bg('goldnight')}}
  html.gd #mxRec#mxRec :is(.hd,.cs){border:0;padding-top:14px}html.gd.u2shell #mxRec#mxRec .hd{padding-left:min(320px,42vw)}html.gd #mxRec#mxRec .hd b{font-size:18px;font-weight:650}
  html.gd #mxRec#mxRec :is(.mxX,.ib){height:44px;border:0;border-radius:22px;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}html.gd #mxRec#mxRec .ib{width:44px}html.gd #mxRec#mxRec .ib.on{color:var(--gdLn)}html.gd #mxRec#mxRec .ib[data-a=play]{width:56px;height:56px;border-radius:28px;background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd #mxRec#mxRec .ls{padding:12px 20px 24px}html.gd #mxRec#mxRec .it{max-width:860px;margin:0 auto 12px;padding:18px 20px;border:0;border-radius:24px;background:var(--gdPan);box-shadow:var(--gdPs)}html.gd #mxRec#mxRec .it b{font-size:17px}html.gd #mxRec#mxRec small{opacity:.74;font-size:14px}html.gd #mxRec#mxRec .it .tg{border:0;background:var(--gdF);font-size:13px;padding:3px 12px;border-radius:12px;margin-top:8px}
  html.gd #mxRec#mxRec .sub{border:0;font-size:19px}html.gd #mxRec#mxRec .ctl{gap:12px;margin:0 16px 12px;padding:10px 14px;border-radius:36px;background:var(--gdG);box-shadow:var(--gdGs)}html.gd #mxRec#mxRec .prog i{background:var(--gdF);box-shadow:inset 0 0 0 1px var(--gdFl)}html.gd #mxRec#mxRec .prog u{background:var(--gdLn)}html.gd #mxRec#mxRec .prog s{background:var(--gdFl)}
  html.gd #mxRec#mxRec .ch{padding:4px 20px 16px;gap:8px}html.gd #mxRec#mxRec .ch button{min-height:44px;padding:0 18px;border:0;border-radius:22px;font-size:14px;background:var(--gdF)}html.gd #mxRec#mxRec .ch button.on{background:var(--gdP);box-shadow:var(--gdPs);color:var(--gdInk);font-weight:650}
  html.gd #mxRec#mxRec .seg{border:0;border-radius:22px;background:var(--gdF);padding:3px}html.gd #mxRec#mxRec .seg button{min-height:38px;padding:0 16px;border-radius:19px}html.gd #mxRec#mxRec .seg button.on{background:var(--gdP);box-shadow:var(--gdPs);color:var(--gdInk)}
  @media(max-width:640px) and (orientation:portrait){html.u2shell #mxRec#mxRec .hd{padding:70px 14px 6px!important}}   /* 手機直拿：標題放到左上切換列下面，原本被蓋住 */
  html.gd #mxRec#mxRec .stg{background:none!important}html.gd #mxRec .stg iframe{-webkit-mask:linear-gradient(transparent,#000 2%,#000 94%,transparent);mask:linear-gradient(transparent,#000 2%,#000 94%,transparent)}html.gd.gdK #mxRec .stg iframe{mix-blend-mode:lighten}
  html.gd #mxRec#mxRec .cs{width:100%;max-width:900px;box-sizing:border-box;margin:0 auto;padding-inline:20px}html.gd #mxRec#mxRec .it .mxBtn:last-child:not(:only-child):not(.pri){flex:0 0 auto;margin-left:auto;background:none;box-shadow:none;opacity:.74}
  @media(max-width:560px){html.gd #mxRec#mxRec .ctl{border-radius:30px;justify-content:center;gap:10px}html.gd #mxRec#mxRec .prog{order:-2;flex:1 1 60%}html.gd #mxRec#mxRec .tm{order:-1}html.gd #mxRec#mxRec .seg button{padding:0 12px}}
  @media(prefers-reduced-motion:reduce){html.gd body .mxCard.mxCard{animation:none}}
  /* 登入頁：原本是半透明白蓋在首頁上（後面的字透出來像沒載入好），而且深淺只看系統不看 App 的外觀 */
  html.gd #ntGate#ntGate{${bg('gold')};color:var(--gdInk);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif}html.gd.gdK #ntGate#ntGate{${bg('goldnight')}}
  html.gd #ntGate#ntGate .bx{width:min(400px,calc(100vw - 32px));box-sizing:border-box;padding:40px 32px 28px;border:0;border-radius:32px;background:var(--gdPan);box-shadow:var(--gdPanS);animation:gdGate .5s cubic-bezier(.2,.9,.25,1) both}@keyframes gdGate{from{opacity:0;translate:0 16px;scale:.97}}
  html.gd #ntGate#ntGate .ntLogo{width:92px;height:92px;margin-bottom:20px;color:var(--gdInk)}html.gd #ntGate#ntGate .ntLs{fill:var(--gdLn)}
  html.gd #ntGate#ntGate h2{font-size:26px;font-weight:700;letter-spacing:.01em;margin-bottom:8px}html.gd #ntGate#ntGate .sub{font-size:15px;color:inherit;opacity:.74;margin-bottom:24px}
  html.gd #ntGate#ntGate .alt{color:inherit;opacity:.8;font-size:15px;min-height:44px;padding:0 16px;margin-top:8px;text-decoration:none}html.gd #ntGate#ntGate:has(form.on) .alt{display:none}html.gd #ntGate#ntGate .gbtn:empty{display:none}
  html.gd #ntGate#ntGate input{min-width:0;height:52px;box-sizing:border-box;padding:0 18px;border-radius:26px;font-size:16px;color:inherit;background:var(--gdF);border:1px solid var(--gdFl);outline:0}html.gd #ntGate#ntGate input:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px rgba(190,148,66,.2)}
  html.gd #ntGate#ntGate form button{height:52px;padding:0 24px;border-radius:26px;font-size:16px;font-weight:650;background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs);cursor:pointer}
  html.gd #ntGate#ntGate .ntgM{font-size:14px;color:#a33a24}html.gd.gdK #ntGate#ntGate .ntgM{color:#f0a58f}html.gd #ntGate#ntGate .ntgM:empty{display:none}
  @media(prefers-reduced-motion:reduce){html.gd #ntGate#ntGate .bx{animation:none}}
  html.gd #sbOv{${bg('gold')}}html.gd.gdK #sbOv{${bg('goldnight')}}
  html.gd #lnView{${bg('gold')}}html.gd.gdK #lnView{${bg('goldnight')}}
  /* 深色時分鏡是反相出來的，底會留一塊中性黑：取較亮的顏色，黑底就融進黑金底色 */
  html.gd.gdK :is(#sbOv,#lnView) iframe{mix-blend-mode:lighten}
  html[data-u2look]:not(.gd) body.ui2 #ntt#ntt{background:var(--skbg,none),var(--u2bg)!important}body[data-theme=ntd] #ntt input{color-scheme:dark}   /* 家教模式：和首頁同一張底，不要一片素色 */
  html[data-ntskin]:not(.gd) body[data-theme=ntd] :is(#sbOv,#lnView iframe){mix-blend-mode:lighten}   /* 黑板的粉筆底紋、深夜藍的星點要接得起來，舞台不可自成一塊深色方塊 */
  html.gd #u2Aur{display:none!important}
  /* 麥克風＝整個 App 唯一一顆大金鈕 */
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{background:var(--gdM)!important;border:0!important;box-shadow:var(--gdMs)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn svg{stroke:var(--gdOn)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn :is(.bar,.v15wv i){background:var(--gdOn)!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(184,140,58,.42)!important;border-width:1.5px!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:#c79c4a!important;border-width:1.5px!important}
  /* 其他圓鈕、膠囊：珍珠白（或墨黑）面，細金邊 */
  html.gd body.ui2 :is(#mxKb,#mxMicP),html.gd body.ux.u2home:not(.v15m) #inkBar button[data-t=add][data-t][data-t],html.gd body #nttBtn#nttBtn:not(.on),html.gd #lnMo,html.gd .lnPill.w,html.gd #solveBar#solveBar button:not([data-k=next]),html.gd #lnRc{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}
  html.gd body.ui2.mxMicPaused #mxMicP#mxMicP,html.gd body .mxVoice.mxVoice{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}html.gd .mxVoice i{background:var(--gdP);color:var(--gdInk);box-shadow:0 0 0 1px var(--gdLn)}
  html.gd .lnPill:not(.w),html.gd #solveBar#solveBar button[data-k=next],html.gd body #nttBtn#nttBtn.on{background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  html.gd body.ui2 :is(#rail,#v15depth,#v15mute,#ntq){color:var(--gdInk)}
  html.gd body.ux.ui2.ui2 #cvBar button{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}html.gd body.ui2 #cvBadge{background:var(--gdF)!important;color:inherit!important}
  html.gd body.ui2 :is(#settings,#themes,.pop){background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important;-webkit-backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))!important;backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))!important}
  html.gd body:not(.u2home) #inkBar{background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important}
  html.gd #lnHome h1{color:var(--gdInk)}
  /* 畫筆選到的那一格：金色，不是一塊純黑／純白 */
  html.gd body.ux.ui2.ui2 #inkBar button[data-t][data-t].act{background:var(--gdM)!important;box-shadow:var(--gdMs)!important}html.gd body.ux.ui2.ui2 #inkBar button[data-t][data-t].act svg{stroke:var(--gdOn)!important}
  /* 面板、視窗：全部同一種珍珠白（黑金），欄位凹下去、主要按鈕是金色；遮罩是帶一點暖色的霧，不是死白或灰 */
  body.ui2.ui2:not(:has(#settings.show,#clov.show))::after{transition:opacity .5s cubic-bezier(.45,0,.55,1),visibility 0s .5s}   /* 收的時候霧跟著視窗一起走完 */
  html.gd body.ui2.ui2::after{background-color:var(--gdVeil)!important}
  html[data-u2look]:not(.gd) body.ui2.ui2::after{background-color:color-mix(in srgb,var(--u2bg) 74%,transparent)!important}   /* 黑板、紙本等風格：設定後面的遮罩用該風格的底色，不要一片灰或死白 */html.gd .ntq-scrim.ntq-scrim{background:var(--gdVeil)}
  html:not(.gd) body.ui2.ui2:not(.v15m) :is(#settings,#clov,#cvPanel,#catDel,#ntAgentPanel){border-radius:26px!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#cvPanel,#catDel,#ntAgentPanel),html.gd .ntq-card.ntq-card{background:var(--gdPan)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
  html.gd .ntq-root{--ntq-ink:var(--gdInk);--ntq-soft:var(--gdF);--ntq-line:var(--gdFl);--ntq-acc:var(--gdLn);--ntq-mute:var(--mut)}
  html.gd body.ui2.ui2 :is(#settings,#clov,#cvPanel,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])){background-color:var(--gdF)!important;border:1px solid var(--gdFl)!important;border-radius:14px!important;color:var(--gdInk)!important;color-scheme:light}html.gd.gdK body.ui2.ui2 :is(#settings,#ntAgentPanel) :is(textarea,select,input){color-scheme:dark}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])):focus{outline:0!important;border-color:var(--gdLn)!important;box-shadow:0 0 0 3px rgba(190,148,66,.2)!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel,#cvPanel header,#catDel) button:not(.x):not(#agCvX):not(.pri):not(.go):not(.danger){background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel,#cvPanel header) button:is(.pri,.go,#ssave){background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  /* 三個小視窗（交辦、課堂重點、AI 用量）：背後一樣變淡、按鍵一樣、沒東西時縮小不留空白 */
  #ntAgentVeil{position:fixed;inset:0;z-index:68;background:var(--gdVeil,color-mix(in srgb,var(--u2bg,var(--bg)) 74%,transparent));opacity:0;visibility:hidden;pointer-events:none;transition:opacity .5s cubic-bezier(.45,0,.55,1),visibility 0s .5s}#ntAgentPanel.on~#ntAgentVeil{opacity:1;visibility:visible;transition:opacity .3s ease,visibility 0s}
  body.v15m #clov#clov .it .t b{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.4}body.v15m:is([data-nh-9],#zz.zz) #rail#rail{opacity:0!important;pointer-events:none!important}   /* 長標題兩行；選深淺色時底下的選單先讓開 */
  html.gd body.ui2.ui2.v15m #clov:has(#clovB>.empty:only-child){inset:8px!important;height:fit-content!important;margin:auto!important}   /* 手機版面四邊都釘住，縮窄後要自己置中 */
  html.gd body.ui2.ui2 #clov:has(#clovB>.empty:only-child){width:min(460px,calc(100vw - 32px))!important}html.gd body.ui2.ui2 #clov:has(#clovB>.empty:only-child) :is(#clovF,#clovS){display:none!important}
  html body #agCvX#agCvX{position:relative}html body #agCvX#agCvX::after{content:"";position:absolute;inset:-8px}
  html.gd body.ux.ux #inkBar#inkBar button.uxHov:not(.act):not(:disabled){background:var(--gdF)!important}
  html.gd.gd body #triThink#triThink{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}html.gd.gd body #gst#gst{background:var(--gdP)!important;color:var(--gdInk)!important;border-color:transparent!important;box-shadow:var(--gdPs)!important}html.gd.gd body #triThink#triThink i{background:var(--gdLn)!important}
  html.gd body.ui2.ui2 #clovB>.empty:only-child{padding:26px 22px 34px;font-size:16px;line-height:1.75;color:var(--gdInk);text-wrap:balance}
  html.gd .ntq-btns.ntq-btns button{height:46px;border-radius:23px;border:0;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs);font-size:15px}html.gd .ntq-btns.ntq-btns button.pri{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd .ntq-card.ntq-card{padding:22px 24px 24px}html.gd .ntq-card.ntq-card h3 button{width:44px;height:44px;margin:-8px -12px -8px 0;border-radius:22px}html.gd .ntq-card.ntq-card summary{min-height:44px;display:flex;align-items:center;gap:8px;cursor:pointer}html.gd .ntq-card.ntq-card summary::before{content:"";width:6px;height:6px;border:solid var(--gdLn);border-width:0 1.6px 1.6px 0;rotate:-45deg;transition:rotate .25s}html.gd .ntq-card.ntq-card details[open]>summary::before{rotate:45deg}
  html.gd.ln body.ui2.u2home:has(:is(#settings,#clov).show) button[data-t=add]{opacity:0!important;pointer-events:none!important;transition:opacity .25s}
  html.gd body.ui2.ui2 #ntAgentPanel{padding:26px!important}html.gd body.ui2.ui2 #ntAgentPanel h3{font-size:20px;margin-bottom:6px}html.gd body.ui2.ui2 #ntAgentPanel p{font-size:14px}html.gd body.ui2.ui2 #ntAgentPanel textarea{min-height:92px;font-size:16px;padding:14px 16px}html.gd body.ui2.ui2 #ntAgentPanel .chips button{font-size:14px;min-height:40px;padding:0 16px}html.gd body.ui2.ui2 #ntAgentPanel .row button{font-size:15px;min-height:44px;padding:0 22px;border-radius:22px}
  html.gd body.ui2.ui2 #cvPanel header button:not(#agCvX){height:36px;padding:0 14px;border-radius:18px;font-size:13px}
  /* 勾選框＝開關 */
  /* 設定的開關：每種外觀都是同一種滑動開關（原本只有白金有，其他外觀的「進階」還會把字擠成一直排） */
  html.gd{--gdSw:linear-gradient(180deg,#d9b566,#b98a37)}
  html body.ui2.ui2 #settings input[type=checkbox]{-webkit-appearance:none!important;appearance:none!important;flex:none!important;box-sizing:border-box;position:relative;width:46px!important;height:28px!important;min-height:0!important;margin:0!important;border:0!important;border-radius:14px!important;background:var(--gdF,color-mix(in srgb,var(--ink) 12%,transparent))!important;box-shadow:inset 0 0 0 1px var(--gdFl,color-mix(in srgb,var(--ink) 16%,transparent))!important;cursor:pointer;transition:background-color .25s!important}
  html body.ui2.ui2 #settings input[type=checkbox]::before{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:linear-gradient(180deg,#fff,#f1ebdd);box-shadow:0 1px 4px rgba(60,44,14,.38);transition:translate .28s cubic-bezier(.3,1.3,.5,1)}
  html body.ui2.ui2 #settings input[type=checkbox]:checked{background:var(--gdSw,var(--u2acc,var(--ink)))!important;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18)!important}html body.ui2.ui2 #settings input[type=checkbox]:checked::before{translate:18px 0}
  html body.ui2.ui2 #settings input[type=radio]{accent-color:var(--gdLn,var(--u2acc,var(--ink)))!important;width:20px!important;height:20px!important}html body.ui2.ui2 #settings input:is([type=checkbox],[type=radio]):focus-visible{outline:2px solid var(--gdLn,var(--u2acc,var(--ink)));outline-offset:2px}
  /* 家教模式 */
  html.gd #ntt#ntt{${bg('gold')};color:var(--gdInk)}html.gd.gdK #ntt#ntt{${bg('goldnight')}}
  html.gd #ntt#ntt button:not(.t):not(.x){background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}html.gd #ntt#ntt button:is(.p,.sel):not(.t):not(.x),html.gd body #nttEnd#nttEnd button.p{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd #ntt#ntt input{background:var(--gdF);border:1px solid var(--gdFl);color-scheme:light}html.gd.gdK #ntt#ntt input{color-scheme:dark}html.gd #ntt#ntt input:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px rgba(190,148,66,.2)}
  html.gd #ntt#ntt .got button[data-fix]{background:transparent;box-shadow:inset 0 0 0 1px var(--gdFl)}   /* 答過的只是一圈細線，跟現在要選的分得開 */
  html.gd body.ui2.ui2.v15m #v15scrim#v15scrim{background:color-mix(in srgb,var(--gdVeil) 78%,transparent)!important}   /* 手機「科目與設定」：和「＋」選單同一種面板，後面不要一片灰 */
  html.gd body.ui2.ui2.v15m.v15rail #rail#rail{background:var(--gdPan)!important;border:0!important;border-radius:26px!important;box-shadow:var(--gdPanS)!important}html.gd body.ui2.ui2.v15m.v15rail #rail#rail :is(button,.nm){color:var(--gdInk)!important;opacity:1}html.gd body.ui2.ui2.v15m.v15rail #rail#rail button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}
  html.gd body.ui2.ui2 #agMenu#agMenu{background:var(--gdPan)!important;border:0!important;border-radius:26px!important;box-shadow:var(--gdPanS)!important;padding:8px!important}html.gd body.ui2.ui2 #agMenu#agMenu button{color:var(--gdInk)!important;border-radius:18px!important}html.gd body.ui2.ui2 #agMenu#agMenu button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}html.gd body.ui2.ui2 #agMenu#agMenu button:active{background:var(--gdF)!important}
  html.gd body.ui2.v15m #v15kb#v15kb #agPlus#agPlus{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important;border:0!important}
  html #ntt#ntt .in{width:min(720px,100%);justify-content:safe center}html #ntt#ntt h2{font-size:clamp(28px,4vw,42px);letter-spacing:-.01em}html #ntt#ntt form{margin-top:10px}html #ntt#ntt form input{height:56px;border-radius:28px;font-size:17px;padding:0 22px}html #ntt#ntt form button{height:56px;border-radius:28px;padding:0 24px}html #ntt#ntt form .mic{width:56px;padding:0}
  /* 對話清單：每一則原本是一塊灰底，改成一條細線隔開 */
  html.gd body #cvPanel#cvPanel #cvList .cvi.cvi{background:none!important;border-radius:16px;position:relative}html.gd body #cvPanel#cvPanel #cvList .cvi:is(:hover,:active,.on,.sel){background:var(--gdF)!important}html.gd body #cvPanel#cvPanel #cvList .cvi+.cvi::after{content:"";position:absolute;left:14px;right:14px;top:0;height:1px;background:var(--gdFl);opacity:.6}
  html.gd #nttEnd#nttEnd{background:var(--gdPan);color:var(--gdInk);box-shadow:var(--gdPanS)}
  html.gd #lnRt button.now i{background:var(--gdM);border:0;box-shadow:0 0 0 .5px rgba(128,92,30,.5),0 2px 5px rgba(150,108,34,.45)}`);
    /* 沒有外框（手機）：跟著頁面自己的深淺色 */
    let top = true; try { top = !(parent !== window && parent.__v5Look); } catch (e) {}
    const look0 = window.__ntLook; if (look0) window.__ntLook = P => { mark(P); look0(P); };
    if (top) { const me = window.__ntGold.me = () => { if (window.__ntPL) return; const P = document.body.dataset.theme === 'ntd' ? K : L, H = document.documentElement; mark(P); if (H.dataset.u2look !== P.id) { H.dataset.u2look = P.id; H.style.setProperty('--u2bg', P.bg); H.style.setProperty('--u2acc', P.g2); } }; me(); new MutationObserver(me).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] }); }
    else try { const P = parent.__v5PalNow(); if (P) window.__ntLook(P); } catch (e) {}
    /* 分鏡卡片：珍珠白、細金邊，圖還是主角；深色時整個舞台會反相，所以 .dk 寫的是反相前的顏色（出來是暖黑） */
    setInterval(() => { const on = document.documentElement.classList.contains('gd') && !document.documentElement.dataset.lk; document.querySelectorAll('iframe[src*="engine.html"]').forEach(f => { try { const d = f.contentDocument; if (!d || !d.head) return; let s = d.getElementById('gdStg'); if (!s) { s = d.createElement('style'); s.id = 'gdStg'; s.textContent = 'html.gdS.gdS.gdS .panel{background:linear-gradient(165deg,#fcf8ef,#f6efe2 60%,#efe5d2)!important;border-color:rgba(168,123,41,.42)!important;box-shadow:inset 0 0 0 1.5px rgba(255,252,244,.75),0 1px 2px rgba(84,64,26,.06),0 16px 34px -16px rgba(84,64,26,.30)!important}html.gdS.gdS.gdS.dk .panel{background:linear-gradient(165deg,#e6dfd2,#eee8dd)!important;border-color:rgba(112,72,0,.62)!important;box-shadow:inset 0 0 0 1px rgba(120,84,14,.10)!important}html.gdS.gdS.gdS .panel text[paint-order][stroke="#fff"]{stroke:#f6efe2}html.gdS.gdS.gdS.dk .panel text[paint-order][stroke="#fff"]{stroke:#eae4d8}html.gdS.gdS.gdS:not(.dk) #title:after{background:linear-gradient(90deg,#d9b566,#a87b29)!important}html.gdS.gdS.gdS.dk #title:after{background:linear-gradient(90deg,#8f6410,#6f4a00)!important}' +
      /* 老師出的題目：橘紅框改成金色，跟整個畫面同一套 */ 'html.gdS.gdS.gdS [data-k="ask:b"]>rect:nth-of-type(1){fill:#fffcf4;stroke:#bb8d3a}html.gdS.gdS.gdS [data-k="ask:b"]>rect:nth-of-type(2){fill:#a5772a}html.gdS.gdS.gdS [data-k="ask:b"]~rect{stroke:#bb8d3a}html.gdS.gdS.gdS [data-k="ask:b"]>g>rect{stroke:#bb8d3a;stroke-opacity:.55}html.gdS.gdS.gdS [data-k="ask:b"]>g>circle{fill:#bb8d3a;fill-opacity:.2}html.gdS.gdS.gdS [data-k="ask:b"]>g>text:first-of-type{fill:#8a6116}html.gdS.gdS.gdS.dk [data-k="ask:b"]>rect:nth-of-type(1){fill:#efe6d3;stroke:#8f6410}html.gdS.gdS.gdS.dk [data-k="ask:b"]>rect:nth-of-type(2){fill:#83590a}html.gdS.gdS.gdS.dk [data-k="ask:b"]~rect{stroke:#8f6410}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>rect{stroke:#8f6410;stroke-opacity:.55}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>circle{fill:#8f6410;fill-opacity:.2}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>text:first-of-type{fill:#6f4a00}' +
      /* 黑板、深夜藍：線和按鍵本來就是金色，題目和標題底線不要另外跳一個橘紅 */ 'html #title#title:empty:after{opacity:0!important}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>rect:nth-of-type(1),html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]~rect,html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>rect{stroke:#8f6410}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>rect:nth-of-type(2){fill:#83590a}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>circle{fill:#8f6410;fill-opacity:.2}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>text:first-of-type{fill:#6f4a00}html.gdQ.gdQ.gdQ.dk #title:after{background:linear-gradient(90deg,#8f6410,#6f4a00)!important}' +
      /* 自訂顏色：題目卡和標題底線跟著他選的重點色 */ 'html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect:nth-of-type(1){fill:color-mix(in srgb,var(--lnQ) 6%,#fff)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect:nth-of-type(1),html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]~rect,html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>rect{stroke:var(--lnQ)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect:nth-of-type(2){fill:color-mix(in srgb,var(--lnQ) 88%,#000)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>circle{fill:var(--lnQ);fill-opacity:.2}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>text:first-of-type{fill:color-mix(in srgb,var(--lnQ) 72%,#000)}html.gdC.gdC.gdC:not(.dk) #title:after{background:var(--lnQ)!important}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect:nth-of-type(1){fill:color-mix(in srgb,var(--lnQ) 14%,transparent)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect:nth-of-type(1),html.gdC.gdC.gdC.dk [data-k="ask:b"]~rect,html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>rect{stroke:var(--lnQ)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect:nth-of-type(2){fill:color-mix(in srgb,var(--lnQ) 62%,#fff)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>circle{fill:var(--lnQ);fill-opacity:.2}html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>text:first-of-type{fill:var(--lnQ)}html.gdC.gdC.gdC.dk #title:after{background:var(--lnQ)!important}'; d.head.appendChild(s); } d.documentElement.classList.toggle('gdS', on); const lk = document.documentElement.dataset.lk, cu = document.documentElement.dataset.u2look === 'custom' || !!lk, ac = cu && document.documentElement.style.getPropertyValue('--u2acc').trim(); d.documentElement.classList.toggle('gdC', !!ac); if (ac && d.documentElement.style.getPropertyValue('--lnQ') !== ac) d.documentElement.style.setProperty('--lnQ', ac); d.documentElement.classList.toggle('gdQ', !on && !lk && document.body.dataset.theme === 'ntd' && !!document.documentElement.dataset.ntskin); } catch (e) {} }); }, 900);
  }
})();

