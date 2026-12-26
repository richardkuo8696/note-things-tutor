/* 白金／黑金（12/22 Richard：白底配金色、黑金；學習和筆記要同一套，不要死白，要有漸層和一點暗的地方）
   外框、學習頁、筆記頁三頁都載入這一份，顏色只在這裡定義一次。
   只取代「跟隨系統／明亮／深色」三個預設風格；使用者自己選的紙本、深夜藍、自訂顏色照舊。 */
(() => {
  'use strict';
  if (window.__ntGold || (() => { try { return localStorage.getItem('nt_line') === '0' || localStorage.getItem('nt_ui2') === '0'; } catch (e) { return false; } })()) return;   /* 關掉「一條線介面」＝原本的配色 */
  /* 觸控平板：毛玻璃（backdrop-filter）每一格都要把底下重新模糊一次，捲動、縮放會掉格 → 拿掉模糊、底色補到幾乎不透明（ntSm）。
     判斷和筆記頁的 nq-smooth 相同；工具列的毛玻璃一律寫 var(--ntBl,blur(…))，不要直接寫 blur */
  { let p = null; try { p = localStorage.getItem('nq:smooth'); } catch (e) {} const m = q => matchMedia(q).matches; if (p === '1' || (p !== '0' && m('(any-pointer: coarse)') && !m('(pointer: fine) and (hover: hover)'))) document.documentElement.classList.add('ntSm'); }
  const L = { id: 'gold', dark: false, bg: '#f7f5f1', s1: '#fdfcfb', s2: '#f3f1ec', ink: '#1c1a16', mut: '#665d50', dim: '#9c968c', hair: 'rgba(32,26,14,.10)', hi: 'rgba(255,255,255,.85)', g1: '#c9a55c', g2: '#a67c33', on: '#ffffff', sh: '0 0 0 1px rgba(32,26,14,.09),0 18px 40px -24px rgba(32,24,8,.32)' };
  const K = { id: 'goldnight', dark: true, bg: '#0f0f10', s1: '#18181a', s2: '#212123', ink: '#f3f0ea', mut: '#a8a298', dim: '#78736b', hair: 'rgba(255,248,232,.11)', hi: 'rgba(255,240,208,.05)', g1: '#ecd6a6', g2: '#dcc08a', on: '#1d170b', sh: '0 0 0 1px rgba(255,248,232,.10),0 18px 40px -20px rgba(0,0,0,.8)' };
  /* 珍珠白：左上有光、右下沉一點；黑金：左上一點暖光 */
  const BG = {
    gold: 'radial-gradient(120% 80% at 24% -12%,#ffffff 0%,rgba(255,255,255,0) 66%),linear-gradient(172deg,#fcfbf9 0%,#f7f5f1 58%,#f0ede6 100%)',
    goldnight: 'radial-gradient(110% 70% at 24% -14%,rgba(255,246,226,.065) 0%,rgba(255,246,226,0) 64%),linear-gradient(172deg,#151516 0%,#0f0f10 58%,#0a0a0b 100%)'
  };
  /* 底色一定要寫：分鏡引擎靠它判斷深淺；漸層固定在螢幕上，疊起來的層才接得起來 */
  const bg = () => 'background-color:var(--gdBc)!important;background-image:var(--gdBi)!important;background-attachment:fixed!important';   /* 顏色在 glass 的 --gdBc／--gdBi；深夜藍、黑板、紙本由 looks.js 換掉 */
  const LKS = window.__ntLooks;
  /* 材質（12/25 夜 Richard：太塑膠、太像玩具，要科技感又有質感）。
     根因：每顆鍵都疊了四層假立體（上亮下暗的漸層、上緣白亮邊、金色粗圈、下方投影），金色鍵再加一塊反光，看起來就是上了亮漆的塑膠。
     規則：
     1. 光只有一種：面是平的，邊是一條 1 px 的細線。鍵不投影；只有真的浮在上面的東西（選單、視窗、工具列）才有影子，而且很淡、很散。
     2. 金色只做細節（圈、線、字、小圖示），不拿來塗滿一大塊。淺色的主要按鍵是墨黑配香檳金字，深色反過來。
     3. AI 的入口（麥克風、AI 圓鍵）是同一個記號：黑色的芯、一圈車削過的金環（--gdMic）。
     4. 選到的東西＝一圈金色細線（--gdA、--gdAs），不是另一塊實心金。 */
  /* 玻璃（12/26 Richard：流體效果要跟 Apple 的介面一樣有質感）。浮在上面、開一下就收的東西（選單、面板、視窗、提示）是同一種薄玻璃：
     半透明底 --gdPan、背後柔化 --gdPanB、邊緣一道左上亮右下暗的細光（在 --gdPanS 裡）、背後變淡 --gdVeil；現成 class 是 .ntGlass。
     內容卡、清單、鍵不用玻璃，用不透明的 --gdPanO 或 --gdP。一直在畫面上的工具列照舊走 --ntBl（觸控平板不模糊，寫字縮放才不會每格重算）。
     深色玻璃要先把背後壓暗（brightness），不然壓在白紙上會變一塊灰。
     觸控平板和手機（ntSm）不用即時模糊，打開時會掉格（12/26 量過）：html.ntNoGl 改用事先調好的 --gdPanO，同樣的細光和影子，看起來是同一種材質；nt_glass=0 也走這裡。--gdPanF 是它底部的單色，給黏在底下的那排鍵墊底。 */
  { let n = 0; try { n = localStorage.getItem('nt_glass') === '0'; } catch (e) {} if (n || document.documentElement.classList.contains('ntSm') || !(CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))) document.documentElement.classList.add('ntNoGl'); }
  const RING = 'conic-gradient(from 215deg,#8d6a2c,#e9cf95 9%,#fff3d2 15%,#d2ac62 24%,#8d6a2c 38%,#d9b873 50%,#fdeec7 60%,#c59c4e 70%,#86632a 84%,#8d6a2c) border-box';
  const vars = `--gdM:linear-gradient(180deg,#28251f,#1a1815);--gdMs:0 0 0 1px #1a1815;--gdOn:#f3dfb0;--gdMic:linear-gradient(180deg,#26231e,#131210) padding-box,${RING};--gdMicS:0 0 0 1px rgba(60,42,10,.22),0 10px 24px -12px rgba(40,28,6,.55);--gdMicOn:#f4e0b2;`;
  const glass = `html.gd{--gdBc:${L.bg};--gdBi:${BG.gold};${vars}--gdP:#fdfcfa;--gdPs:0 0 0 1px rgba(32,26,14,.105);--gdE:transparent;--gdG:rgba(253,252,250,.86);--gdGs:0 0 0 1px rgba(32,26,14,.085),0 12px 32px -20px rgba(32,24,8,.30);--gdInk:#1c1a16;--gdLn:#9c7430;--gdA:#fffdf8;--gdAs:inset 0 0 0 1.5px #b08a42}
  html.ntSm{--ntBl:none}html.gd.ntSm{--gdG:rgba(253,252,250,.97)}
  html.gd.gdK{--gdBc:${K.bg};--gdBi:${BG.goldnight};--gdM:linear-gradient(180deg,#ecd6a6,#dfc48c);--gdMs:0 0 0 1px rgba(255,240,205,.16);--gdOn:#1d170b;--gdMic:linear-gradient(180deg,#1b1a18,#0a0a0a) padding-box,${RING};--gdMicS:0 0 0 1px rgba(0,0,0,.6),0 0 30px -10px rgba(226,192,120,.34);--gdP:#1c1c1d;--gdPs:0 0 0 1px rgba(255,248,232,.115);--gdG:rgba(24,24,25,.97);--gdGs:0 0 0 1px rgba(255,248,232,.10),0 16px 36px -18px rgba(0,0,0,.8);--gdInk:#f3f0ea;--gdLn:#dcc08a;--gdA:#24221d;--gdAs:inset 0 0 0 1.5px #c9a865}
  html.gd{--gdF:rgba(104,84,44,.062);--gdFl:rgba(84,62,24,.17);--gdPanF:#faf9f6;--gdPanO:linear-gradient(170deg,#ffffff,#fcfbf9 34%,#faf9f6 72%);--gdPan:rgba(252,251,247,.8);--gdPanB:blur(26px) saturate(1.7);--gdPanS:inset 1px 1px 0 -.25px rgba(255,255,255,.95),inset -1px -1px 0 -.25px rgba(255,255,255,.5),0 0 0 1px rgba(32,26,14,.085),0 40px 80px -36px rgba(32,24,8,.38),0 8px 24px -16px rgba(32,24,8,.16);--gdVeil:rgba(243,241,236,.66)}
  html.gd.gdK{--gdF:rgba(255,248,232,.06);--gdFl:rgba(255,248,232,.145);--gdPanF:#151516;--gdPanO:linear-gradient(170deg,#1f1f20,#19191a 34%,#151516 72%);--gdPan:rgba(24,24,25,.8);--gdPanB:blur(26px) saturate(1.5) brightness(.3);--gdPanS:inset 1px 1px 0 -.25px rgba(255,244,220,.26),inset -1px -1px 0 -.25px rgba(255,244,220,.09),0 0 0 1px rgba(0,0,0,.5),0 40px 80px -30px rgba(0,0,0,.9);--gdVeil:rgba(6,6,7,.56)}
  /* 字的階梯（12/26）：大標 28～60／600／1.15，頁標題 22／600／1.3，小標題 17／600／1.4，內文和按鍵 15／400～500／1.5，說明 13／400／1.5，圖下小字 12。粗細只用 400、500、600，數字一律等寬。
     學習頁以前寫了 font-synthesis:none：平板的中文字型只有一種粗細，等於全部粗細都失效，只剩大小在分層次。 */
  body{font-synthesis:weight!important;font-synthesis-weight:auto!important;font-variant-numeric:tabular-nums}
  html body #clov#clov>header>#clovT,html body .ntq-card.ntq-card>h3{font-size:17px;font-weight:600;line-height:1.4}html body #settings#settings>div>b,html #ntt#ntt h2,html #ntFiles#ntFiles #nfHead b{font-weight:600}
  html body #settings#settings>.row button{font-size:15px;font-weight:500}html #ntFiles#ntFiles>header .nfBtn{font-size:15px}html aside .nqPenAdv.nqPenAdv{font-size:13px!important}
  html body :is(#clov #clovX,#qHead .mxVoice){position:relative}html body :is(#clov #clovX,#qHead .mxVoice)::after{content:"";position:absolute;inset:-5px}html body #settings .mxMicBlk button{min-height:44px}   /* 看起來一樣，按得到的範圍 46 */
  /* 手機：視窗靠下，拇指按得到；上緣留給標題 */
  @media(max-width:600px) and (orientation:portrait){html body.v15m .ntq-scrim.ntq-scrim{align-items:flex-end;place-items:end center;padding-bottom:calc(150px + env(safe-area-inset-bottom,0px))}}
  /* 還沒有重點：一張圖、一句話 */
  html body.ui2.ui2 #clovB>.empty:only-child::before{content:"";display:block;width:112px;height:84px;margin:0 auto 12px;background:currentColor;-webkit-mask:var(--ntNo) center/contain no-repeat;mask:var(--ntNo) center/contain no-repeat;--ntNo:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 72' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='20' y='8' width='42' height='56' rx='8'/%3E%3Cpath d='M31 24h20M31 36h20M31 48h11M70 34l5 5 9-11'/%3E%3C/svg%3E")}
  html body #settings .mxDrv .mxDrvF{color:inherit!important;opacity:.76!important;font-size:13px}
  .ntGlass{background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB);backdrop-filter:var(--gdPanB);box-shadow:var(--gdPanS);border:0;border-radius:28px}
  html.gd body.nt-split{--gdPan:var(--gdPanO);--gdPanB:none}   /* 並排時兩頁一起合成，省效能的規則會關掉模糊 → 退回實色 */
  html.gd.ntNoGl.ntNoGl.ntNoGl{--gdPan:var(--gdPanO);--gdPanB:none}@media(prefers-reduced-transparency:reduce){html.gd.gd.gd.gd{--gdPan:var(--gdPanO);--gdPanB:none}}`;
  const add = (d, css) => { const s = d.createElement('style'); s.id = 'ntGoldCss'; s.textContent = glass + css + (LKS ? LKS.css : '') + (window.__ntKit ? window.__ntKit.css : ''); d.head.appendChild(s); };
  const mark = P => { const c = document.documentElement.classList; const k = !!LKS && LKS.mark(P); c.toggle('gd', k || !!P && !!BG[P.id]); c.toggle('gdK', k ? !!P.dark : !!P && P.id === 'goldnight'); };
  /* 外框：預設風格換成白金／黑金 */
  const pal = P => { const q = ['system', 'light', 'dark'].includes(P.id) ? Object.assign({}, P.dark ? K : L) : P; mark(q); return q; };
  window.__ntGold = { L, K, BG, add, mark, pal, pics: { light: { d: L.bg, s: L.s1, i: L.ink, sub: L.mut, a: L.g2 }, dark: { d: K.bg, s: K.s1, i: K.ink, sub: K.mut, a: K.g2 } } };

  if (window.LINE_PAGE === 'learn' || window.LINE_PAGE === 'phone') {
    add(document, `
  html.gd body.ui2[data-theme]{--ink:#1c1a16;--pane:#fcfbf9;--line:rgba(32,26,14,.12);--accent:#9c7430;--on-accent:#fff;--mut:#665d50;${bg('gold')}}
  html.gd.gdK body.ui2[data-theme]{--ink:#f3f0ea;--pane:#18181a;--line:rgba(255,248,232,.13);--accent:#dcc08a;--on-accent:#1d170b;--mut:#a8a298;${bg('goldnight')}}
  html.gd body.ui2 #cvPanel .cvi:is(:hover,.on){background:var(--gdF)!important}
  /* 做成影片的進度小卡、上課紀錄和播放器（mixa/lessons.js 自己帶灰底黑鍵） */
  html.gd body .mxCard.mxCard{bottom:min(calc(100dvh - var(--lnLY,100dvh) + 58px),46dvh);padding:20px;border:0;border-radius:28px;background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk);box-shadow:var(--gdPanS);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;font-size:15px;animation:gdCard .42s cubic-bezier(.2,.9,.25,1) both}@keyframes gdCard{from{opacity:0;translate:0 14px;scale:.97}}
  html.gd body .mxCard b{font-size:17px;font-weight:600}html.gd body .mxCard p{opacity:.76;margin-bottom:14px}
  html.gd body .mxBtn.mxBtn{min-height:46px;padding:0 20px;border:0;border-radius:23px;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs);transition:scale .16s}html.gd body .mxBtn.mxBtn:active{scale:.96}html.gd body .mxBtn.mxBtn.pri{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd body .mxBar{background:var(--gdF);box-shadow:inset 0 0 0 1px var(--gdFl)}html.gd body .mxBar i{background:var(--gdLn);border-radius:3px}
  html.gd #mxRec#mxRec{${bg('gold')};color:var(--gdInk);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;font-size:15px}html.gd.gdK #mxRec#mxRec{${bg('goldnight')}}
  html.gd #mxRec#mxRec :is(.hd,.cs){border:0;padding-top:14px}html.gd.u2shell #mxRec#mxRec .hd{padding-left:min(320px,42vw)}html.gd #mxRec#mxRec .hd b{font-size:17px;font-weight:600}
  html.gd #mxRec#mxRec :is(.mxX,.ib){height:44px;border:0;border-radius:22px;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}html.gd #mxRec#mxRec .ib{width:44px}html.gd #mxRec#mxRec .ib.on{color:var(--gdLn)}html.gd #mxRec#mxRec .ib[data-a=play]{width:56px;height:56px;border-radius:28px;background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd #mxRec#mxRec .ls{padding:12px 20px 24px}html.gd #mxRec#mxRec .it{max-width:860px;margin:0 auto 12px;padding:18px 20px;border:0;border-radius:24px;background:var(--gdPanO);box-shadow:var(--gdPs)}html.gd #mxRec#mxRec .it b{font-size:17px}html.gd #mxRec#mxRec small{opacity:.74;font-size:13px}html.gd #mxRec#mxRec .it .tg{border:0;background:var(--gdF);font-size:13px;padding:3px 12px;border-radius:12px;margin-top:8px}
  html.gd #mxRec#mxRec .sub{border:0;font-size:17px}html.gd #mxRec#mxRec .ctl{gap:12px;margin:0 16px 12px;padding:10px 14px;border-radius:36px;background:var(--gdG);box-shadow:var(--gdGs)}html.gd #mxRec#mxRec .prog i{background:var(--gdF);box-shadow:inset 0 0 0 1px var(--gdFl)}html.gd #mxRec#mxRec .prog u{background:var(--gdLn)}html.gd #mxRec#mxRec .prog s{background:var(--gdFl)}
  html.gd #mxRec#mxRec .ch{padding:4px 20px 16px;gap:8px}html.gd #mxRec#mxRec .ch button{min-height:44px;padding:0 18px;border:0;border-radius:22px;font-size:15px;background:var(--gdF)}html.gd #mxRec#mxRec .ch button.on{background:var(--gdP);box-shadow:var(--gdPs);color:var(--gdInk);font-weight:600}
  html.gd #mxRec#mxRec .seg{border:0;border-radius:22px;background:var(--gdF);padding:3px}html.gd #mxRec#mxRec .seg button{min-height:38px;padding:0 16px;border-radius:19px}html.gd #mxRec#mxRec .seg button.on{background:var(--gdP);box-shadow:var(--gdPs);color:var(--gdInk)}
  @media(max-width:640px) and (orientation:portrait){html.u2shell #mxRec#mxRec .hd{padding:70px 14px 6px!important}}   /* 手機直拿：標題放到左上切換列下面，原本被蓋住 */
  html.gd #mxRec#mxRec .stg{background:none!important}html.gd #mxRec .stg iframe{-webkit-mask:linear-gradient(transparent,#000 2%,#000 94%,transparent);mask:linear-gradient(transparent,#000 2%,#000 94%,transparent)}html.gd.gdK #mxRec .stg iframe{mix-blend-mode:lighten}
  html.gd #mxRec#mxRec .cs{width:100%;max-width:900px;box-sizing:border-box;margin:0 auto;padding-inline:20px}html.gd #mxRec#mxRec .it .mxBtn:last-child:not(:only-child):not(.pri){flex:0 0 auto;margin-left:auto;background:none;box-shadow:none;opacity:.74}
  @media(max-width:560px){html.gd #mxRec#mxRec .ctl{border-radius:30px;justify-content:center;gap:10px}html.gd #mxRec#mxRec .prog{order:-2;flex:1 1 60%}html.gd #mxRec#mxRec .tm{order:-1}html.gd #mxRec#mxRec .seg button{padding:0 12px}}
  @media(prefers-reduced-motion:reduce){html.gd body .mxCard.mxCard{animation:none}}
  /* 登入頁：原本是半透明白蓋在首頁上（後面的字透出來像沒載入好），而且深淺只看系統不看 App 的外觀 */
  html.gd #ntGate#ntGate{${bg('gold')};color:var(--gdInk);font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif}html.gd.gdK #ntGate#ntGate{${bg('goldnight')}}
  html.gd #ntGate#ntGate .bx{width:min(400px,calc(100vw - 32px));box-sizing:border-box;padding:40px 32px 28px;border:0;border-radius:32px;background:var(--gdPanO);box-shadow:var(--gdPanS);animation:gdGate .5s cubic-bezier(.2,.9,.25,1) both}@keyframes gdGate{from{opacity:0;translate:0 16px;scale:.97}}
  html.gd #ntGate#ntGate .ntLogo{width:92px;height:92px;margin-bottom:20px;color:var(--gdInk)}html.gd #ntGate#ntGate .ntLs{fill:var(--gdLn)}
  html.gd #ntGate#ntGate h2{font-size:28px;font-weight:600;letter-spacing:.01em;margin-bottom:8px}html.gd #ntGate#ntGate .sub{font-size:15px;color:inherit;opacity:.74;margin-bottom:24px}
  html.gd #ntGate#ntGate .alt{color:inherit;opacity:.8;font-size:15px;min-height:44px;padding:0 16px;margin-top:8px;text-decoration:none}html.gd #ntGate#ntGate:has(form.on) .alt{display:none}html.gd #ntGate#ntGate .gbtn:empty{display:none}
  html.gd #ntGate#ntGate input{min-width:0;height:52px;box-sizing:border-box;padding:0 18px;border-radius:26px;font-size:16px;color:inherit;background:var(--gdF);border:1px solid var(--gdFl);outline:0}html.gd #ntGate#ntGate input:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}
  html.gd #ntGate#ntGate form button{height:52px;padding:0 24px;border-radius:26px;font-size:15px;font-weight:600;background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs);cursor:pointer}
  html.gd #ntGate#ntGate .ntgM{font-size:13px;color:#a33a24}html.gd.gdK #ntGate#ntGate .ntgM{color:#f0a58f}html.gd #ntGate#ntGate .ntgM:empty{display:none}
  @media(prefers-reduced-motion:reduce){html.gd #ntGate#ntGate .bx{animation:none}}
  html.gd #sbOv{${bg('gold')}}html.gd.gdK #sbOv{${bg('goldnight')}}
  html.gd #lnView{${bg('gold')}}html.gd.gdK #lnView{${bg('goldnight')}}
  /* 深色時分鏡是反相出來的，底會留一塊中性黑：取較亮的顏色，黑底就融進黑金底色 */
  html.gd.gdK :is(#sbOv,#lnView) iframe{mix-blend-mode:lighten}
  html[data-u2look]:not(.gd) body.ui2 #ntt#ntt{background:var(--skbg,none),var(--u2bg)!important}body[data-theme=ntd] #ntt input{color-scheme:dark}   /* 家教模式：和首頁同一張底，不要一片素色 */
  html[data-ntskin]:not(.gd) body[data-theme=ntd] :is(#sbOv,#lnView iframe){mix-blend-mode:lighten}   /* 黑板的粉筆底紋、深夜藍的星點要接得起來，舞台不可自成一塊深色方塊 */
  html.gd #u2Aur{display:none!important}
  /* 麥克風＝整個 App 唯一一顆大金鈕 */
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn{box-sizing:border-box!important;background:var(--gdMic)!important;border:2.5px solid transparent!important;box-shadow:var(--gdMicS)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn svg{stroke:var(--gdMicOn)!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn :is(.bar,.v15wv i){background:var(--gdMicOn)!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR{border-color:rgba(184,140,58,.42)!important;border-width:1.5px!important}
  html.gd body.ux[data-ux=idle] #vbtn#vbtn#vbtn#vbtn .uxR::before{color:#c79c4a!important;border-width:1.5px!important}
  html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR{border-width:1px!important}html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR::before,html.gd body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR::after{border-width:1px!important}   /* 聲音往外擴的圈：細線，和金環同一種粗細 */
  /* 語音鍵的光：連線＝外圈一道細光繞、在想＝光沿著金環走、在聽＝外圈跟音量、在說＝細線往外擴。在想那道只轉 transform，外面用遮罩留一圈，不用每格重畫 */
  /* 圖示粗細：不管多大，畫出來都約 1.5px（24 格的圖示：22px→1.64、20px→1.8、19px→1.9、18px→2）；數字等寬 */
  html.ln #lnMenu .bt svg,html.ln #lnMenu .rw svg:not([viewBox="0 0 30 30"]),html.ln #vbtn svg{stroke-width:1.64}html.ln #lnMenu .rw svg[viewBox="0 0 30 30"]{stroke-width:2.05}html.lnN #nqImgBtn svg{stroke-width:1.64!important}
  html.ln body.ui2 #mxKb#mxKb#mxKb,html.ln body.ui2 #mxMicP#mxMicP#mxMicP{border-radius:50%!important}html body #settings .mxCloudBlk .st{opacity:.86!important;color:inherit!important}
  html.gd body{font-variant-numeric:tabular-nums}html.gd .ntq-two b{font-size:32px!important;font-weight:600!important;letter-spacing:-.035em;line-height:1.1}
  body.ux.ui2[data-ux=conn] #vbtn#vbtn#vbtn#vbtn .uxR{padding:1.5px!important;background:conic-gradient(from var(--uxA),transparent 0 8%,var(--gdLn,#c79c4a) 44%,transparent 46% 58%,var(--gdLn,#c79c4a) 94%,transparent 96%)!important;animation-duration:1.5s!important}
  body.ux.ui2[data-ux=think] #vbtn#vbtn#vbtn#vbtn .uxR{inset:-2.5px!important;transform:none!important;border:0!important;padding:2.5px;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:none!important}
  body.ux.ui2[data-ux=think] #vbtn#vbtn#vbtn#vbtn .uxR::after{display:none!important}
  body.ux.ui2[data-ux=think] #vbtn#vbtn#vbtn#vbtn .uxR::before{inset:auto!important;left:50%!important;top:50%!important;width:calc(100% + 24px);aspect-ratio:1;border:0!important;opacity:1!important;translate:-50% -50%;background:conic-gradient(transparent 0 12%,var(--gdMicL,#fffaf0) 44%,transparent 46% 62%,var(--gdMicL,#fffaf0) 94%,transparent 96%);animation:gdOrb 2.4s linear infinite!important;will-change:transform}@keyframes gdOrb{to{transform:rotate(360deg)}}
  @media(prefers-reduced-motion:reduce){body.ux.ui2[data-ux] #vbtn#vbtn#vbtn#vbtn .uxR::before{animation-duration:8s!important}}
  /* 其他圓鈕、膠囊：珍珠白（或墨黑）面，細金邊 */
  html.gd body.ui2 :is(#mxKb,#mxMicP),html.gd body.ux.u2home:not(.v15m) #inkBar button[data-t=add][data-t][data-t],html.gd body #nttBtn#nttBtn:not(.on),html.gd body:not(.v15m) #lnEnd,html.gd #lnMo,html.gd .lnPill.w,html.gd #solveBar#solveBar button:not([data-k=next]),html.gd #lnRc{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}
  html.gd body.ui2.mxMicPaused #mxMicP#mxMicP,html.gd body .mxVoice.mxVoice{background:var(--gdM)!important;color:var(--gdOn)!important;box-shadow:var(--gdMs)!important}html.gd .mxVoice i{background:var(--gdP);color:var(--gdInk);box-shadow:0 0 0 1px var(--gdLn)}
  html.gd .lnPill:not(.w),html.gd #solveBar#solveBar button[data-k=next],html.gd body #nttBtn#nttBtn.on{background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  html.gd body.ui2 :is(#rail,#v15depth,#v15mute,#ntq){color:var(--gdInk)}
  html.gd body.ux.ui2.ui2 #cvBar button{background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}html.gd body.ui2 #cvBadge{background:var(--gdF)!important;color:inherit!important}
  html.gd body.ui2 :is(#settings,#themes,.pop){background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important;-webkit-backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))!important;backdrop-filter:var(--ntBl,blur(20px) saturate(1.5))!important}
  html.gd body:not(.u2home) #inkBar{background:var(--gdG)!important;border:1px solid var(--gdE)!important;box-shadow:var(--gdGs)!important}
  html.gd #lnHome h1{color:var(--gdInk)}
  /* 畫筆選到的那一格：一圈金色細線 */
  html.gd body.ux.ui2.ui2 #inkBar button[data-t][data-t].act{background:var(--gdA)!important;box-shadow:var(--gdAs)!important}html.gd body.ux.ui2.ui2 #inkBar button[data-t][data-t].act svg{stroke:var(--gdLn)!important}
  /* 面板、視窗：全部同一種珍珠白（黑金），欄位凹下去、主要按鈕是金色；遮罩是帶一點暖色的霧，不是死白或灰 */
  body.ui2.ui2:not(:has(#settings.show,#clov.show))::after{transition:opacity .28s ease,visibility 0s .28s}   /* 收的時候霧跟著視窗一起走完 */
  html.gd body.ui2.ui2::after{background-color:var(--gdVeil)!important}
  html[data-u2look]:not(.gd) body.ui2.ui2::after{background-color:color-mix(in srgb,var(--u2bg) 74%,transparent)!important}   /* 黑板、紙本等風格：設定後面的遮罩用該風格的底色，不要一片灰或死白 */html.gd .ntq-scrim.ntq-scrim{background:var(--gdVeil)}
  html:not(.gd) body.ui2.ui2:not(.v15m) :is(#settings,#clov,#cvPanel,#catDel,#ntAgentPanel){border-radius:26px!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#cvPanel,#catDel,#ntAgentPanel),html.gd .ntq-card.ntq-card{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:28px!important;box-shadow:var(--gdPanS)!important;color:var(--gdInk)!important}
  html.gd .ntq-root{--ntq-ink:var(--gdInk);--ntq-soft:var(--gdF);--ntq-line:var(--gdFl);--ntq-acc:var(--gdLn);--ntq-mute:var(--mut)}
  html.gd body.ui2.ui2 :is(#settings,#clov,#cvPanel,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])){background-color:var(--gdF)!important;border:1px solid var(--gdFl)!important;border-radius:14px!important;color:var(--gdInk)!important;color-scheme:light}html.gd.gdK body.ui2.ui2 :is(#settings,#ntAgentPanel) :is(textarea,select,input){color-scheme:dark}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel) :is(textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=range])):focus{outline:0!important;border-color:var(--gdLn)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel,#cvPanel header,#catDel) button:not(.x):not(#agCvX):not(.pri):not(.go):not(.danger){background:var(--gdP)!important;color:var(--gdInk)!important;border:0!important;box-shadow:var(--gdPs)!important}
  html.gd body.ui2.ui2 :is(#settings,#clov,#ntAgentPanel,#cvPanel header) button:is(.pri,.go,#ssave){background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  /* 三個小視窗（交辦、課堂重點、AI 用量）：背後一樣變淡、按鍵一樣、沒東西時縮小不留空白 */
  #ntAgentVeil{position:fixed;inset:0;z-index:68;background:var(--gdVeil,color-mix(in srgb,var(--u2bg,var(--bg)) 74%,transparent));opacity:0;visibility:hidden;pointer-events:none;transition:opacity .28s ease,visibility 0s .28s}#ntAgentPanel.on~#ntAgentVeil{opacity:1;visibility:visible;transition:opacity .3s ease,visibility 0s}
  body.v15m #clov#clov .it .t b{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.4}body.v15m:has(#themes.show) #rail#rail{opacity:0!important;pointer-events:none!important}   /* 長標題兩行；選深淺色時底下的選單先讓開 */
  html body.ui2.ui2.v15m #clov:has(#clovB>.empty:only-child){inset:8px!important;height:fit-content!important;margin:auto!important}   /* 手機版面四邊都釘住，縮窄後要自己置中 */
  html body.ui2.ui2 #clov:has(#clovB>.empty:only-child){width:min(460px,calc(100vw - 32px))!important}html body.ui2.ui2 #clov:has(#clovB>.empty:only-child) :is(#clovF,#clovS){display:none!important}
  html body #agCvX#agCvX{position:relative}html body #agCvX#agCvX::after{content:"";position:absolute;inset:-8px}
  html.gd body.ux.ux #inkBar#inkBar button.uxHov:not(.act):not(:disabled){background:var(--gdF)!important}
  html.gd.gd body #triThink#triThink{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}html.gd.gd body #gst#gst{background:var(--gdP)!important;color:var(--gdInk)!important;border-color:transparent!important;box-shadow:var(--gdPs)!important}html.gd.gd body #triThink#triThink i{background:var(--gdLn)!important}
  html body.ui2.ui2 #clovB>.empty:only-child{padding:26px 22px 34px;font-size:15px;line-height:1.6;color:var(--gdInk,var(--ink));text-wrap:balance}
  html.gd .ntq-btns.ntq-btns button{height:46px;border-radius:23px;border:0;background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs);font-size:15px}html.gd .ntq-btns.ntq-btns button.pri{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd .ntq-card.ntq-card{padding:22px 24px 24px}html.gd .ntq-card.ntq-card h3 button{width:44px;height:44px;margin:-8px -12px -8px 0;border-radius:22px}html.gd .ntq-card.ntq-card summary{min-height:44px;display:flex;align-items:center;gap:8px;cursor:pointer}html.gd .ntq-card.ntq-card summary::before{content:"";width:6px;height:6px;border:solid var(--gdLn);border-width:0 1.6px 1.6px 0;rotate:-45deg;transition:rotate .25s}html.gd .ntq-card.ntq-card details[open]>summary::before{rotate:45deg}
  html.gd.ln body.ui2.u2home:has(:is(#settings,#clov).show) button[data-t=add]{opacity:0!important;pointer-events:none!important;transition:opacity .25s}
  html.gd body.ui2.ui2 #ntAgentPanel{padding:26px!important}html.gd body.ui2.ui2 #ntAgentPanel h3{font-size:17px;margin-bottom:6px}html.gd body.ui2.ui2 #ntAgentPanel p{font-size:13px}html.gd body.ui2.ui2 #ntAgentPanel textarea{min-height:92px;font-size:16px;padding:14px 16px}html.gd body.ui2.ui2 #ntAgentPanel .chips button{font-size:13px;min-height:40px;padding:0 16px}html.gd body.ui2.ui2 #ntAgentPanel .row button{font-size:15px;min-height:44px;padding:0 22px;border-radius:22px}
  html.gd body.ui2.ui2 #cvPanel header button:not(#agCvX){height:36px;padding:0 14px;border-radius:18px;font-size:13px}
  /* 勾選框＝開關 */
  /* 設定的開關：每種外觀都是同一種滑動開關（原本只有白金有，其他外觀的「進階」還會把字擠成一直排） */
  html.gd{--gdSw:#1c1a16}html.gd.gdK{--gdSw:#c9a865}
  html body.ui2.ui2 #settings input[type=checkbox]{-webkit-appearance:none!important;appearance:none!important;flex:none!important;box-sizing:border-box;position:relative;width:46px!important;height:28px!important;min-height:0!important;margin:0!important;border:0!important;border-radius:14px!important;background:var(--gdF,color-mix(in srgb,var(--ink) 12%,transparent))!important;box-shadow:inset 0 0 0 1px var(--gdFl,color-mix(in srgb,var(--ink) 16%,transparent))!important;cursor:pointer;transition:background-color .25s!important}
  html body.ui2.ui2 #settings input[type=checkbox]::before{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(20,16,8,.28);transition:translate .28s cubic-bezier(.3,1.3,.5,1)}
  html body.ui2.ui2 #settings input[type=checkbox]:checked{background:var(--gdSw,var(--u2acc,var(--ink)))!important;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18)!important}html body.ui2.ui2 #settings input[type=checkbox]:checked::before{translate:18px 0}
  html body.ui2.ui2 #settings input[type=radio]{accent-color:var(--gdLn,var(--u2acc,var(--ink)))!important;width:20px!important;height:20px!important}html body.ui2.ui2 #settings input:is([type=checkbox],[type=radio]):focus-visible{outline:2px solid var(--gdLn,var(--u2acc,var(--ink)));outline-offset:2px}
  /* 家教模式 */
  html.gd #ntt#ntt{${bg('gold')};color:var(--gdInk)}html.gd.gdK #ntt#ntt{${bg('goldnight')}}
  html.gd #ntt#ntt button:not(.t):not(.x){background:var(--gdP);color:var(--gdInk);box-shadow:var(--gdPs)}html.gd #ntt#ntt button:is(.p,.sel):not(.t):not(.x),html.gd body #nttEnd#nttEnd button.p{background:var(--gdM);color:var(--gdOn);box-shadow:var(--gdMs)}
  html.gd #ntt#ntt input{background:var(--gdF);border:1px solid var(--gdFl);color-scheme:light}html.gd.gdK #ntt#ntt input{color-scheme:dark}html.gd #ntt#ntt input:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}
  html.gd #ntt#ntt .got button[data-fix]{background:transparent;box-shadow:inset 0 0 0 1px var(--gdFl)}   /* 答過的只是一圈細線，跟現在要選的分得開 */
  html.gd body.ui2.ui2.v15m #v15scrim#v15scrim{background:color-mix(in srgb,var(--gdVeil) 78%,transparent)!important}   /* 手機「科目與設定」：和「＋」選單同一種面板，後面不要一片灰 */
  html.gd body.ui2.ui2.v15m.v15rail #rail#rail{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:26px!important;box-shadow:var(--gdPanS)!important}html.gd body.ui2.ui2.v15m.v15rail #rail#rail :is(button,.nm){color:var(--gdInk)!important;opacity:1}html.gd body.ui2.ui2.v15m.v15rail #rail#rail button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}
  html.gd body.ui2.ui2 #agMenu#agMenu{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;border-radius:26px!important;box-shadow:var(--gdPanS)!important;padding:8px!important}html.gd body.ui2.ui2 #agMenu#agMenu button{color:var(--gdInk)!important;border-radius:18px!important}html.gd body.ui2.ui2 #agMenu#agMenu button svg{color:var(--gdLn)!important;stroke:var(--gdLn)!important}html.gd body.ui2.ui2 #agMenu#agMenu button:active{background:var(--gdF)!important}
  html.gd body.ui2.v15m #v15kb#v15kb #agPlus#agPlus{background:var(--gdF)!important;color:var(--gdInk)!important;box-shadow:none!important;border:0!important}
  html #ntt#ntt .in{width:min(720px,100%);justify-content:safe center}html #ntt#ntt h2{font-size:clamp(28px,4vw,42px);letter-spacing:-.01em}html #ntt#ntt form{margin-top:10px}html #ntt#ntt form input{height:56px;border-radius:28px;font-size:17px;padding:0 22px}html #ntt#ntt form button{height:56px;border-radius:28px;padding:0 24px}html #ntt#ntt form .mic{width:56px;padding:0}
  /* 對話清單：每一則原本是一塊灰底，改成一條細線隔開 */
  html.gd body #cvPanel#cvPanel #cvList .cvi.cvi{background:none!important;border-radius:16px;position:relative}html.gd body #cvPanel#cvPanel #cvList .cvi:is(:hover,:active,.on,.sel){background:var(--gdF)!important}html.gd body #cvPanel#cvPanel #cvList .cvi+.cvi::after{content:"";position:absolute;left:14px;right:14px;top:0;height:1px;background:var(--gdFl);opacity:.6}
  html.gd #nttEnd#nttEnd{background:var(--gdPan);-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;color:var(--gdInk);box-shadow:var(--gdPanS)}
  html.gd #lnRt button.now i{background:var(--gdLn);border:0;box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}`);
    /* 沒有外框（手機）：跟著頁面自己的深淺色 */
    let top = true; try { top = !(parent !== window && parent.__v5Look); } catch (e) {}
    const look0 = window.__ntLook; if (look0) window.__ntLook = P => { mark(P); look0(P); };
    if (top) { const me = window.__ntGold.me = () => { if (window.__ntPL) return; const P = document.body.dataset.theme === 'ntd' ? K : L, H = document.documentElement; mark(P); if (H.dataset.u2look !== P.id) { H.dataset.u2look = P.id; H.style.setProperty('--u2bg', P.bg); H.style.setProperty('--u2acc', P.g2); } }; me(); new MutationObserver(me).observe(document.body, { attributes: true, attributeFilter: ['data-theme'] }); }
    else try { const P = parent.__v5PalNow(); if (P) window.__ntLook(P); } catch (e) {}
    /* 分鏡卡片：珍珠白、細金邊，圖還是主角；深色時整個舞台會反相，所以 .dk 寫的是反相前的顏色（出來是暖黑） */
    setInterval(() => { const on = document.documentElement.classList.contains('gd') && !document.documentElement.dataset.lk; document.querySelectorAll('iframe[src*="engine.html"]').forEach(f => { try { const d = f.contentDocument; if (!d || !d.head) return; let s = d.getElementById('gdStg'); if (!s) { s = d.createElement('style'); s.id = 'gdStg'; s.textContent = 'html.gdS.gdS.gdS .panel{border-radius:16px!important;background:#fefdfa!important;border-color:rgba(32,26,14,.13)!important;box-shadow:0 24px 48px -36px rgba(32,24,8,.30)!important}html.gdS.gdS.gdS.dk .panel{border-radius:16px!important;background:#edecea!important;border-color:rgba(20,14,0,.17)!important;box-shadow:none!important}html.gdS.gdS.gdS .panel text[paint-order][stroke="#fff"]{stroke:#fdfcfa}html.gdS.gdS.gdS.dk .panel text[paint-order][stroke="#fff"]{stroke:#e7e6e4}html.gdS.gdS.gdS:not(.dk) #title:after{background:#b08a42!important}html.gdS.gdS.gdS.dk #title:after{background:#4a3407!important}' +
      /* 老師出的題目：橘紅框改成金色，跟整個畫面同一套 */ 'html.gdS.gdS.gdS [data-k="ask:b"]>rect:nth-of-type(1){fill:#fffcf4;stroke:#bb8d3a}html.gdS.gdS.gdS [data-k="ask:b"]>rect:nth-of-type(2){fill:#a5772a}html.gdS.gdS.gdS [data-k="ask:b"]~rect{stroke:#bb8d3a}html.gdS.gdS.gdS [data-k="ask:b"]>g>rect{stroke:#bb8d3a;stroke-opacity:.55}html.gdS.gdS.gdS [data-k="ask:b"]>g>circle{fill:#bb8d3a;fill-opacity:.2}html.gdS.gdS.gdS [data-k="ask:b"]>g>text:first-of-type{fill:#8a6116}html.gdS.gdS.gdS.dk [data-k="ask:b"]>rect:nth-of-type(1){fill:#efe6d3;stroke:#8f6410}html.gdS.gdS.gdS.dk [data-k="ask:b"]>rect:nth-of-type(2){fill:#83590a}html.gdS.gdS.gdS.dk [data-k="ask:b"]~rect{stroke:#8f6410}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>rect{stroke:#8f6410;stroke-opacity:.55}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>circle{fill:#8f6410;fill-opacity:.2}html.gdS.gdS.gdS.dk [data-k="ask:b"]>g>text:first-of-type{fill:#6f4a00}' +
      /* 「題目」小標籤：淡金底配深金字，外框是細線；原本實心金色一塊加粗框 */ 'html.gdS.gdS.gdS.gdS [data-k="ask:b"]>rect:nth-of-type(1){stroke-width:1.5px}html.gdS.gdS.gdS.gdS [data-k="ask:b"]>rect:nth-of-type(2){fill:#f3e8d0}html.gdS.gdS.gdS.gdS [data-k="ask:b"]>text:first-of-type:not([data-k]){fill:#85601c}html.gdS.gdS.gdS.gdS.dk [data-k="ask:b"]>rect:nth-of-type(1){fill:#edecea}html.gdS.gdS.gdS.gdS.dk [data-k="ask:b"]>rect:nth-of-type(2){fill:#d8cbad}html.gdS.gdS.gdS.gdS.dk [data-k="ask:b"]>text:first-of-type:not([data-k]){fill:#4a3407}' +
      /* 黑板、深夜藍：線和按鍵本來就是金色，題目和標題底線不要另外跳一個橘紅 */ 'html #title#title:empty:after{opacity:0!important}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>rect:nth-of-type(1),html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]~rect,html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>rect{stroke:#8f6410}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>rect:nth-of-type(2){fill:#83590a}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>circle{fill:#8f6410;fill-opacity:.2}html.gdQ.gdQ.gdQ.dk [data-k="ask:b"]>g>text:first-of-type{fill:#6f4a00}html.gdQ.gdQ.gdQ.dk #title:after{background:#4a3407!important}' +
      /* 自訂顏色：題目卡和標題底線跟著他選的重點色 */ 'html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect:nth-of-type(1){fill:color-mix(in srgb,var(--lnQ) 6%,#fff)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect:nth-of-type(1),html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]~rect,html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>rect{stroke:var(--lnQ)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>rect:nth-of-type(2){fill:color-mix(in srgb,var(--lnQ) 88%,#000)}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>circle{fill:var(--lnQ);fill-opacity:.2}html.gdC.gdC.gdC:not(.dk) [data-k="ask:b"]>g>text:first-of-type{fill:color-mix(in srgb,var(--lnQ) 72%,#000)}html.gdC.gdC.gdC:not(.dk) #title:after{background:var(--lnQ)!important}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect:nth-of-type(1){fill:color-mix(in srgb,var(--lnQ) 14%,transparent)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect:nth-of-type(1),html.gdC.gdC.gdC.dk [data-k="ask:b"]~rect,html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>rect{stroke:var(--lnQ)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>rect:nth-of-type(2){fill:color-mix(in srgb,var(--lnQ) 62%,#fff)}html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>circle{fill:var(--lnQ);fill-opacity:.2}html.gdC.gdC.gdC.dk [data-k="ask:b"]>g>text:first-of-type{fill:var(--lnQ)}html.gdC.gdC.gdC.dk #title:after{background:var(--lnQ)!important}'; d.head.appendChild(s); } d.documentElement.classList.toggle('gdS', on); const lk = document.documentElement.dataset.lk, cu = document.documentElement.dataset.u2look === 'custom' || !!lk, ac = cu && document.documentElement.style.getPropertyValue('--u2acc').trim(); d.documentElement.classList.toggle('gdC', !!ac); if (ac && d.documentElement.style.getPropertyValue('--lnQ') !== ac) d.documentElement.style.setProperty('--lnQ', ac); d.documentElement.classList.toggle('gdQ', !on && !lk && document.body.dataset.theme === 'ntd' && !!document.documentElement.dataset.ntskin); } catch (e) {} }); }, 900);
  }
})();
