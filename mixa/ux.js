/* MIX A「看圖就會用」介面層（12/20 Richard：看不懂任何字的人，0.3 秒內就知道每個元件怎麼按、怎麼用；功能與架構不變）
   只加樣式和「看狀態上色」，不改任何按鈕的功能、位置或流程：
   1. 語音鍵＝主角，用顏色＋動態說它現在在幹嘛：
      黑＋呼吸光圈＝按我開始；橘色轉圈＝連線中；綠色＋光圈跟著你的音量跳＝在聽你說；紫色轉圈＝老師在想；藍色水波＝老師在講（直接開口就能插話）。
   2. 每個功能一種顏色（全 App 一致）：新增＝綠、寫字＝藍、橡皮擦＝橘、清除＝紅、科目＝紫、筆記＝黃、設定＝灰、對話紀錄＝青。
      平常是淡色底＋彩色圖示，開著／選中時整顆變實心，一眼分得出開或關。
   3. 第一次打開：一隻手在語音鍵上點一下的動畫（按過一次就不再出現）。
   4. 所有按鈕按下去馬上縮一下（不用等程式回應就看得到「有按到」），手機不會等雙擊縮放的延遲。
   localStorage mixa_ux=0 關掉（回到原本外觀）。 */
(() => {
  const LS = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  if (LS.get('mixa_ux') === '0') return;
  const svg = (p, c) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>') + '")';
  const KEY = '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3M16 7l3 3M14 9l2 2"/>';
  const CLOCK = '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>';
  /* 功能色：同一種事情在哪裡都是同一個顏色 */
  const C = { go: '#16a34a', pen: '#2563eb', er: '#ea580c', del: '#dc2626', cat: '#7c3aed', note: '#d97706', set: '#64748b', chat: '#0d9488', deep: '#4f46e5', think: '#7c3aed', speak: '#2563eb', conn: '#f59e0b' };
  const tile = (sel, c) => `html body.ux ${sel}{color:${c}!important;background:color-mix(in srgb,${c} 13%,var(--pane,#fff))!important}` +  /* 底色要不透明：以前混透明，按鈕後面的東西（畫板、其他圖示）會透出來，看起來像疊在一起（12/20 右上角截圖） */
    `html body.ux ${sel} svg{stroke:${c}!important}`;
  /* 語音鍵寫三次 #vbtn：App 手機版有 body.v15m.live #v15kb #vbtn#vbtn 這種很高的優先權，要蓋得過 */
  const css = [
    /* ---------- 按下去馬上有反應 ---------- */
    'html body.ux button,html body.ux [role=button]{touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    'html body.ux button:active:not(:disabled),html body.ux [role=button]:active{scale:.9}',
    /* ---------- 語音鍵：狀態 = 顏色 + 動態 ---------- */
    'html body.ux #vbtn#vbtn#vbtn{position:relative!important;overflow:visible!important;transition:background-color .2s ease,box-shadow .25s ease,scale .08s ease!important}',
    'html body.ux #vbtn#vbtn#vbtn .uxR{display:block!important;position:absolute;inset:-8px;border-radius:999px;pointer-events:none;border:3px solid transparent;will-change:transform;transition:border-color .2s ease;--sx:1.2;--sy:1.2}',
    'html body.ux #vbtn#vbtn#vbtn .uxR::before,html body.ux #vbtn#vbtn#vbtn .uxR::after{content:"";position:absolute;inset:-3px;border-radius:999px;border:3px solid transparent;opacity:0}',
    /* 待機：黑色＋一圈慢慢擴散的光（「按我」） */
    'html body.ux[data-ux=idle] #vbtn#vbtn#vbtn .uxR::before{border-color:currentColor;color:var(--ink,#111);animation:uxBreath 2.2s ease-out infinite}',
    '@keyframes uxBreath{0%{opacity:.55;transform:scale(1)}100%{opacity:0;transform:scale(var(--sx),var(--sy))}}',
    /* 連線中：橘色轉圈 */
    `html body.ux[data-ux=conn] #vbtn#vbtn#vbtn{background:${C.conn}!important;border-color:${C.conn}!important}`,
    /* 轉圈的光沿著按鈕外框跑，外框本身不轉：以前是把整圈外框 rotate，按鈕一變成橫向長條，轉的就是一個長條框 → 兩段弧線斜斜劃過按鈕（12/20 截圖）。
       現在外框形狀永遠跟按鈕一樣，只有亮的那兩段沿著框繞（conic-gradient 的角度在動），圓鈕、長條都一樣順 */
    `html body.ux[data-ux=conn] #vbtn#vbtn#vbtn .uxR{border:0;padding:3px;background:conic-gradient(from var(--uxA),${C.conn} 0 22%,transparent 30% 50%,${C.conn} 50% 72%,transparent 80%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:uxSpin .9s linear infinite}`,
    '@property --uxA{syntax:"<angle>";inherits:false;initial-value:0deg}',
    '@keyframes uxSpin{to{--uxA:360deg}}',
    /* 在聽你說：綠色，外圈跟著你的音量放大 */
    `html body.ux[data-ux=listen] #vbtn#vbtn#vbtn{background:${C.go}!important;border-color:${C.go}!important;box-shadow:0 0 0 0 transparent,0 6px 18px color-mix(in srgb,${C.go} 45%,transparent)!important}`,
    `html body.ux[data-ux=listen] #vbtn#vbtn#vbtn .uxR{border-color:color-mix(in srgb,${C.go} 70%,transparent)}`,
    /* 老師在想：紫色，兩段弧線轉圈 */
    `html body.ux[data-ux=think] #vbtn#vbtn#vbtn{background:${C.think}!important;border-color:${C.think}!important}`,
    `html body.ux[data-ux=think] #vbtn#vbtn#vbtn .uxR{border-color:color-mix(in srgb,${C.think} 35%,transparent);animation:uxPulse 1s ease-in-out infinite}`,
    `html body.ux[data-ux=think] #vbtn#vbtn#vbtn .uxR::before{border-color:${C.think};animation:uxBreath 1s ease-out infinite}`,
    '@keyframes uxPulse{0%,100%{opacity:.5}50%{opacity:1}}',
    /* 老師在講：藍色，水波一圈一圈往外 */
    `html body.ux[data-ux=speak] #vbtn#vbtn#vbtn{background:${C.speak}!important;border-color:${C.speak}!important}`,
    `html body.ux[data-ux=speak] #vbtn#vbtn#vbtn .uxR::before,html body.ux[data-ux=speak] #vbtn#vbtn#vbtn .uxR::after{border-color:${C.speak};animation:uxWave 1.6s ease-out infinite}`,
    'html body.ux[data-ux=speak] #vbtn#vbtn#vbtn .uxR::after{animation-delay:.8s}',
    '@keyframes uxWave{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(var(--sx),var(--sy))}}',
    'html body.ux[data-ux=conn] #vbtn#vbtn#vbtn svg,html body.ux[data-ux=listen] #vbtn#vbtn#vbtn svg,html body.ux[data-ux=think] #vbtn#vbtn#vbtn svg,html body.ux[data-ux=speak] #vbtn#vbtn#vbtn svg{stroke:#fff!important}',
    'html body.ux[data-ux=conn] #vbtn#vbtn#vbtn :is(.bar,.v15wv i),html body.ux[data-ux=listen] #vbtn#vbtn#vbtn :is(.bar,.v15wv i),html body.ux[data-ux=think] #vbtn#vbtn#vbtn :is(.bar,.v15wv i),html body.ux[data-ux=speak] #vbtn#vbtn#vbtn :is(.bar,.v15wv i){background:#fff!important}',
    ...['conn', 'think', 'speak'].map(k => `html body.ux[data-ux=${k}] #vbtn#vbtn#vbtn{box-shadow:0 6px 18px color-mix(in srgb,${C[k]} 45%,transparent)!important}`),
    /* 「思考中」標籤跟著用紫色 */
    `html body.ux #triThink{color:#fff!important;background:${C.think}!important}`,
    /* ---------- 第一次打開：手在語音鍵上點一下 ---------- */
    '#uxHand{position:fixed;z-index:2147481000;width:46px;height:46px;pointer-events:none;opacity:0;transition:opacity .3s;filter:drop-shadow(0 3px 6px rgba(0,0,0,.3))}',
    '#uxHand.on{opacity:1;animation:uxTap 1.6s ease-in-out infinite}',
    '@keyframes uxTap{0%,100%{transform:translate(10px,14px) scale(1)}45%{transform:translate(0,0) scale(1)}55%{transform:translate(0,0) scale(.86)}70%{transform:translate(2px,3px) scale(1)}}',
    /* ---------- 畫筆工具列：每個工具一種顏色，選中時實心 ---------- */
    tile('#inkBar button[data-t=add]', C.go), tile('#inkBar button[data-t=pen]', C.pen), tile('#inkBar button[data-t=eraser]', C.er), tile('#inkBar button[data-t=clear]', C.del),
    'html body.ux #inkBar button{width:44px!important;height:44px!important;border-radius:14px!important;margin:2px 0}',
    'html body.ux #inkBar button svg{stroke-width:2.1!important}',
    'html body.ux #inkBar button.act{color:#fff!important;box-shadow:none!important}',
    `html body.ux #inkBar button.act[data-t=pen]{background:${C.pen}!important}html body.ux #inkBar button.act[data-t=eraser]{background:${C.er}!important}`,
    'html body.ux #inkBar button.act svg{stroke:#fff!important}',
    'html body.ux #inkBar button[data-t=col]{background:color-mix(in srgb,var(--ink,#111) 8%,transparent)!important}',
    'html body.ux #inkBar button[data-t=col] i{width:24px!important;height:24px!important;border-width:3px!important}',
    'html body.ux #inkBar button:disabled{opacity:.28!important;filter:grayscale(1)}',
    /* ---------- 左邊選單（電腦）／底部選單（手機） ---------- */
    tile('#rail button[title=主題] .ic', C.cat), tile('#rail button[title^=筆記] .ic', C.note), tile('#rail button[title=設定] .ic', C.set),
    'html body.ux #rail button[title=主題] .ic,html body.ux #rail button[title^=筆記] .ic,html body.ux #rail button[title=設定] .ic{border-radius:12px;width:34px!important;height:34px!important;display:grid!important;place-items:center}',
    `html body.ux #rail button[title=主題] .ic .dots *{background:${C.cat}!important}`,
    tile('#v15bar button[aria-label=科目與設定]', C.set), tile('#v15bar button[aria-label=打字問]', C.pen), tile('#v15bar button[aria-label=拍照或上傳]', C.go), tile('#v15bar button[aria-label=對話紀錄]', C.chat),
    tile('#agPlus', C.go),
    /* ---------- 畫布下方：回到現在、對話紀錄、全覽、總整理 ---------- */
    tile('#cvNow', C.pen), tile('#cvBtn', C.chat), tile('#cvAll', C.set),
    `html body.ux #cvSum{background:${C.note}!important;color:#fff!important;border-color:${C.note}!important}html body.ux #cvSum svg{stroke:#fff!important}`,
    /* ---------- 上方開關與用量圓圈：黑白風格（12/20 Richard 截圖：深度模式變紫、用量圓圈跟旁邊不一樣）
       App 規則是淺色＝白底黑按鈕、深色＝灰底亮按鈕；功能色只留在工具列，右上角這排一律黑白：
       關＝白底（深色時灰底）＋細框；開＝整顆實心 var(--ink)（淺色是黑、深色是亮白），開關小圓點反過來。
       用量圓圈跟兩個開關同高、同框、同陰影，排成一整排。 ---------- */
    'html body.ux :is(#v15depth,#qTog){background:var(--pane)!important;color:var(--ink)!important;border:1px solid var(--line)!important;box-shadow:0 2px 10px rgba(0,0,0,.08)!important;transition:background-color .28s ease,color .28s ease,border-color .28s ease,box-shadow .28s ease,scale .08s ease!important}',
    'html body.ux :is(#v15depth,#qTog) svg{stroke:currentColor!important;transition:stroke .28s ease}',
    'html body.ux :is(#v15depth,#qTog) .sw{background:color-mix(in srgb,var(--ink) 18%,transparent)!important;transition:background-color .28s ease!important}',
    'html body.ux :is(#v15depth,#qTog) .sw::after{background:var(--pane)!important;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:translate .32s cubic-bezier(.3,1.4,.5,1),background-color .28s ease!important}',
    'html body.ux:is(.v15deep) #v15depth,html body.ux.quiet #qTog{background:var(--ink)!important;color:var(--pane)!important;border-color:var(--ink)!important;box-shadow:0 4px 14px color-mix(in srgb,var(--ink) 28%,transparent)!important}',
    'html body.ux:is(.v15deep) #v15depth .sw,html body.ux.quiet #qTog .sw{background:color-mix(in srgb,var(--pane) 35%,transparent)!important}',
    'html body.ux:is(.v15deep) #v15depth .sw::after,html body.ux.quiet #qTog .sw::after{background:var(--pane)!important}',
    'html body.ux #v15mute svg{stroke:currentColor!important}',
    'html body.ux #ntq{background:var(--pane)!important;color:var(--ink)!important;border:1px solid var(--line)!important;box-shadow:0 2px 10px rgba(0,0,0,.08)!important;transition:color .28s ease,border-color .28s ease,background-color .28s ease,scale .08s ease!important}',
    'html body.ux #ntq .ntq-n{font-weight:600!important}',
    /* 狀態提示 #upPill（讀檔、畫圖進度…）原本固定 top:18px right:24px，正好在右上角那排（深度模式、用量、靜音）底下，
       被深度模式膠囊蓋住只露出「…鏡」「.0」（12/20 截圖）。電腦／平板改放在那排下面一行，同樣靠右。 */
    'html body.ux:not(.v15m) #upPill{top:calc(var(--v15st,0px) + 62px)!important}',
    'html body.ux.uxDeepL #v15depth{left:calc(var(--v15sl,0px) + 12px)!important;right:auto!important}',
    'html body.ux #ntq.red{color:var(--ntq-warn)!important;border-color:var(--ntq-warn)!important}',
    /* ---------- 懸停（12/20 Richard：滑鼠或 S Pen 移到語音鍵上、還沒按下去，要有動畫）
       不用 CSS 的 :hover：觸控螢幕點一下會讓 :hover 黏住（PR 82 遇過），而平板的 S Pen 懸停在 (hover:hover) 判斷裡又常被當成沒有。
       改用指標事件：只有滑鼠或筆（pointerType mouse／pen）移上來才加 .uxHov，手指點的不加，移開或按下去就拿掉。 ---------- */
    'html body.ux #vbtn#vbtn#vbtn{transition:background-color .2s ease,box-shadow .25s ease,scale .18s cubic-bezier(.3,1.5,.5,1)!important}',
    'html body.ux #vbtn#vbtn#vbtn.uxHov{scale:1.07}',
    'html body.ux #vbtn#vbtn#vbtn.uxHov:active{scale:.92}',
    'html body.ux[data-ux=idle] #vbtn#vbtn#vbtn.uxHov{box-shadow:0 0 0 7px color-mix(in srgb,var(--ink,#111) 10%,transparent),0 10px 26px color-mix(in srgb,var(--ink,#111) 30%,transparent)!important}',
    ...['conn', 'think', 'speak', 'listen'].map(k => `html body.ux[data-ux=${k}] #vbtn#vbtn#vbtn.uxHov{box-shadow:0 0 0 7px color-mix(in srgb,${C[k === 'listen' ? 'go' : k]} 22%,transparent),0 10px 26px color-mix(in srgb,${C[k === 'listen' ? 'go' : k]} 50%,transparent)!important}`),
    /* 待機時那圈呼吸光在懸停時加快，像在說「按我」 */
    'html body.ux[data-ux=idle] #vbtn#vbtn#vbtn.uxHov .uxR::before{animation-duration:1.1s}',
    /* 其他按鈕：浮起 1px＋陰影加深；工具列的彩色底加深一點 */
    'html body.ux .uxHov:not(#vbtn):not(:disabled){translate:0 -1px;box-shadow:0 6px 16px rgba(0,0,0,.14)!important;transition:translate .16s ease,box-shadow .2s ease,background-color .2s ease,color .2s ease,border-color .2s ease,scale .08s ease!important}',
    'html body.ux .uxHov:not(#vbtn):active{translate:0 0}',
    ...[['add', 'go'], ['pen', 'pen'], ['eraser', 'er'], ['clear', 'del']].map(([t, k]) => `html body.ux #inkBar button[data-t=${t}].uxHov:not(.act):not(:disabled){background:color-mix(in srgb,${C[k]} 24%,var(--pane,#fff))!important}`),
    'html body.ux #inkBar button.uxHov,html body.ux #rail button.uxHov{box-shadow:none!important}',
    'html body.ux #rail button.uxHov .ic{box-shadow:0 4px 12px rgba(0,0,0,.14);translate:0 -1px;transition:translate .16s ease,box-shadow .2s ease}',
    'html body.ux:not(.v15deep) #v15depth.uxHov,html body.ux:not(.quiet) #qTog.uxHov,html body.ux #ntq.uxHov{border-color:color-mix(in srgb,var(--ink) 45%,var(--line))!important}',
    '@media (prefers-reduced-motion:reduce){html body.ux .uxHov{translate:none!important}html body.ux #vbtn#vbtn#vbtn.uxHov{scale:1}}',
    /* ---------- 還沒填金鑰：鑰匙圖示＋一閃一閃 ---------- */
    `html body.ux #btPill.need{padding-left:30px!important;background-image:${svg(KEY, '#fff')}!important;background-repeat:no-repeat!important;background-size:16px!important;background-position:9px 50%!important;animation:uxNeed 1.8s ease-in-out infinite}`,
    '@keyframes uxNeed{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.55)}50%{box-shadow:0 0 0 7px rgba(220,38,38,0)}}',
    /* ---------- 計時小標籤：碼錶圖示 ---------- */
    `html body.ux #cmpHud{padding-left:28px!important;background-image:${svg(CLOCK, '#fff')}!important;background-repeat:no-repeat!important;background-size:14px!important;background-position:9px 50%!important}`,
    /* ---------- 減少動態（系統設定要求時） ---------- */
    '@media (prefers-reduced-motion:reduce){html body.ux #vbtn#vbtn#vbtn .uxR,html body.ux #vbtn#vbtn#vbtn .uxR::before,html body.ux #vbtn#vbtn#vbtn .uxR::after,#uxHand.on,html body.ux #btPill.need{animation:none!important}}'
  ].join('\n');

  function boot() {
    const st = document.createElement('style'); st.id = 'mixaUx'; st.textContent = css; document.head.appendChild(st);
    document.body.classList.add('ux');
    let ring = null, lv = 0, shown = -1, state = '';
    const ensureRing = v => { if (ring && ring.parentNode === v) return ring; ring = document.createElement('span'); ring.className = 'uxR'; ring.setAttribute('aria-hidden', 'true'); v.appendChild(ring); return ring; };
    /* 你的音量：App 每一小段音訊會改語音鍵裡音條的 scaleY，直接讀它（不另外開麥克風、不包 App 的函式） */
    /* 手機／平板的長條語音鍵用 .v15wv i（0.14～1），舊樣式用 .bar（0.3～3.5）：取最大的一根 */
    const barLevel = v => { let best = 0; v.querySelectorAll('.v15wv i').forEach(b => { const m = /scaleY\(([\d.]+)\)/.exec(b.style.transform || ''); if (m) best = Math.max(best, (+m[1] - 0.14) / 0.86); });
      if (!best) { const b = v.querySelector('.bar'), m = b && /scaleY\(([\d.]+)\)/.exec(b.style.transform || ''); if (m) best = (+m[1] - 0.3) / 2.2; }
      return Math.min(1, Math.max(0, best)); };
    /* 光圈往外長固定幾 px（圓形和長條形都一樣粗），不是等比例放大 */
    let sz = '';
    const fit = (v, r) => { const w = v.offsetWidth + 16, h = v.offsetHeight + 16, k = w + 'x' + h; if (k === sz || !w) return; sz = k;
      r.style.setProperty('--sx', ((w + 28) / w).toFixed(3)); r.style.setProperty('--sy', ((h + 28) / h).toFixed(3)); r.dataset.w = w; r.dataset.h = h; };
    const stateNow = () => { const c = document.body.classList;
      if (c.contains('v15conn')) return 'conn';
      const L = window.__triLive, T = L && L.turn;
      if (c.contains('ai')) return 'speak';
      try { if (L && L.netDown && c.contains('live') && sessionStorage.getItem('mixa_mix2') === '1') return 'conn'; } catch (e) {}   /* 12/28：聽寫斷線、還沒接回來時不要亮「換你說」 */
      if (T && !T.over && !T.cut && !T.firstAudio) return 'think';
      if (c.contains('live')) return 'listen';
      return 'idle'; };
    /* 無語音模式（電腦／平板）把「對話」鈕搬到右上角，原本固定 right:186px，剛好壓在深度模式開關底下（12/20 截圖）。
       改成排在右上角那排（深度模式、用量圓圈、無語音模式）最左邊再往左 8px，跟它們同一條中線。 */
    let cvSet = false;
    function placeCv() { const cv = document.getElementById('cvBar'); if (!cv) return; const c = document.body.classList;
      if (!c.contains('quiet') || c.contains('v15m')) { if (cvSet) { cv.style.removeProperty('right'); cv.style.removeProperty('top'); cvSet = false; } return; }
      let L = null; ['mxVidBtn', 'v15depth', 'ntq', 'qTog', 'v15mute'].forEach(id => { const e = document.getElementById(id); if (!e) return; const r = e.getBoundingClientRect(); if (!r.width || r.top > 80) return; if (!L || r.left < L.left) L = r; });
      if (!L) return; const h = cv.offsetHeight || 36;
      cv.style.setProperty('right', Math.round(innerWidth - L.left + 8) + 'px'); cv.style.setProperty('top', Math.round(L.top + (L.height - h) / 2) + 'px'); cvSet = true; }
    /* 手機：深度模式圓鈕原本排在「今日」鈕右邊，MIX A 沒有今日鈕 → 退回排在靜音鈕左邊，剛好壓在置中的無語音模式開關上（12/20 截圖）。
       沒有今日鈕時改放左上角（用樣式表 !important，App 每 0.5 秒重排也不會被拉回去而閃動）。 */
    function placeDeep() { const c = document.body.classList, t = document.getElementById('agToday');
      const on = c.contains('v15m') && !(t && t.getClientRects().length && getComputedStyle(t).display !== 'none');
      if (on !== c.contains('uxDeepL')) c.toggle('uxDeepL', on); }
    let hand = null;
    const coachOn = () => !LS.get('mixa_ux_seen');
    function placeHand(v) { if (!coachOn() || state !== 'idle') { if (hand && hand.classList.contains('on')) hand.classList.remove('on'); return; }
      const r = v.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) { if (hand && hand.classList.contains('on')) hand.classList.remove('on'); return; }
      if (!hand) { hand = document.createElement('div'); hand.id = 'uxHand'; hand.setAttribute('aria-hidden', 'true');
        hand.innerHTML = '<svg viewBox="0 0 24 24" width="46" height="46"><path d="M9 11V4.5a1.5 1.5 0 013 0V10l.5-.1a1.5 1.5 0 013 .3l.1.4.4-.1a1.5 1.5 0 013 .6v.4l.3-.1a1.4 1.4 0 012 1.3V16a6 6 0 01-6 6h-1.2a6 6 0 01-4.6-2.2L5.3 15a1.5 1.5 0 012.2-2l1.5 1.4" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
        document.body.appendChild(hand); }
      hand.style.left = (r.left + r.width * 0.55) + 'px'; hand.style.top = (r.top + r.height * 0.5) + 'px'; if (!hand.classList.contains('on')) hand.classList.add('on'); }
    /* 懸停：只認滑鼠和筆 */
    let hov = null;
    const hb = t => t && t.closest ? t.closest('button,[role=button]') : null;
    const unhov = () => { if (hov) { hov.classList.remove('uxHov'); hov = null; } };
    document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const b = hb(e.target); if (b === hov) return; unhov(); if (b && !b.disabled) { hov = b; b.classList.add('uxHov'); } }, true);
    document.addEventListener('pointerout', e => { if (hov && !(e.relatedTarget && hov.contains(e.relatedTarget))) unhov(); }, true);
    document.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') unhov(); }, true);
    addEventListener('blur', unhov);
    document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#vbtn')) { LS.set('mixa_ux_seen', '1'); if (hand) hand.classList.remove('on'); } }, true);
    /* 狀態：每 100 毫秒讀一次（只讀 class 和回合狀態，不碰流程）；只在變了才改屬性 */
    setInterval(() => { try { const v = document.getElementById('vbtn'); if (!v) return; const r = ensureRing(v);
        const s = stateNow(); if (s !== state) { state = s; document.body.dataset.ux = s; if (s !== 'listen') { r.style.transform = ''; shown = -1; } }
        fit(v, r);
        if (s === 'listen') { lv = lv * 0.5 + barLevel(v) * 0.5; const k = Math.round(lv * 20) / 20; if (k !== shown) { shown = k; const g = k * 16, w = +r.dataset.w || 80, h = +r.dataset.h || 80;
          r.style.transform = 'scale(' + ((w + 2 * g) / w).toFixed(3) + ',' + ((h + 2 * g) / h).toFixed(3) + ')'; } }
        placeHand(v); placeCv(); placeDeep(); } catch (e) {} }, 100);
  }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
