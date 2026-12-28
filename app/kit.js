/* 每種外觀自己的元件樣子（12/26 Richard：每個元件在不同的背景風格與主題，都要有自己的特色）。
   白金＝珠寶盒：珍珠面，外細線加內圈一道金色細線。
   黑金＝腕錶面盤：上緣一道香檳金光，面板頂端有錶圈的短刻度。
   深夜藍＝全息儀表：切角，另外兩角有青色角框；選到是左邊亮條加往右淡掉的光。
   黑板＝粉筆：邊線是粉筆畫的（兩筆、有斷點），主要按鍵是斜斜塗滿的粉筆，選到是底下畫一道。
   紙本＝文具：卡片右上摺角，選到是螢光筆畫過，分隔是打孔線，主要按鍵是雙線標籤。
   教學元件的那一份在 mixa/look.js，方向相同。
   規則：
   1. 全部是靜態的：背景圖層、內陰影、圓角。不用動畫、即時模糊、SVG filter，也不加新的 DOM（這三種外觀最怕每一格重算）。
   2. 顏色取自 gold.js 的 --gd* 和 looks.js 的 LK，這裡不另外定主色。
   3. 只改樣子，不改大小和位置，不然各頁排版要重測。
   4. 切角、摺角用 corner-shape；不支援的瀏覽器（iPad）會退回圓角，仍然好看。
   nt_kit=0 關掉。 */
(() => {
  'use strict';
  try { if (localStorage.getItem('nt_kit') === '0') return; } catch (e) {}
  const url = s => 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
  /* 一組選擇器攤開成一條一條，優先權加在 html 上（:not(#_…)）。不要寫成 :is(整組)：瀏覽器沒辦法先用 id／class 篩，每個元件都要比對一百多條，切頁多約 80 ms（慢 4 倍時） */
  const cut1 = l => { const o = []; let d = 0, b = ''; for (const c of l) { if (c === '(') d++; else if (c === ')') d--; if (c === ',' && !d) { o.push(b); b = ''; } else b += c; } return o.concat(b); };
  /* 每一頁只放自己有的元件：[class*=…]、:has() 寫在學習頁，會讓那頁每次換 class 都多檢查一輪 */
  const PAGE = window.LINE_PAGE, NOTE = /lnBead|_sheet_|aside|^main|#ntFiles|#nf|#nq|#ntHo|#v5|lnStart|mgCup|aria-label|lnPgM|_(preset|brushBtn|swatch|slider|primary)_/, SHELL = /^#(nav|seg|setp|set\b(?!tings)|dnT|pgT)/;
  const here = q => (SHELL.test(q.trim()) ? 'shell' : NOTE.test(q) ? 'notes' : 'learn') === (PAGE === 'phone' ? 'learn' : PAGE);
  const up = (P, l, x = '') => cut1(l).filter(here).map(q => `${P}:not(#_#_#_#_#_) ${q}${x}`).join();
  const NAV = 'main > nav[aria-label="工具列"]', PG = 'main > div.glass.solid:has(> button[aria-label="頁面總覽"])';
  const G = {
    panel: '#settings,#clov,#cvPanel,#catDel,#ntAgentPanel,.ntq-card,#lnMenu,#agMenu,#v5Pop,#ntHo .hoSheet,#nfDlg .nfSheet,section[aria-label="AI 整理"],aside[class*="_sheet_"],#nqPg .sh,#nqPg .menu,#nqMoreM,#nqImgMenu,#nttEnd,.mxCard,#ntGate .bx,#setp',
    bar: `#nav,${NAV},${PG},#nqImgBar,#nqSnap .bar`,
    card: '.lnStart button,.mgCup,#mxRec .it,#lnMenu .tl button',
    pane: '#nfFolders,#ntFiles main',
    key: '#ntFiles .nfBtn,#ntFiles .nfMini:not(.ico),#v5Add,#v5Gear,#settings button:not(#lnSetNav button,.x),#ntAgentPanel button,.ntq-btns button,#ntt button:not(.t,.x),#ntGate form button,.mxBtn,.lnPill,#nttBtn,#lnEnd,#nttEnd button,#catDel button,section[aria-label="AI 整理"] [class*="_primary_"]',
    dot: '#mxKb,#mxMicP,#lnMo,#lnRc,#inkBar button[data-t=add]',
    main: '#ntFiles .nfBtn.pri,#hoGo,#hoSave,#v5Add,#settings button:is(.pri,.go,#ssave),#ntAgentPanel button:is(.pri,.go),.ntq-btns button.pri,#ntt button:is(.p,.sel):not(.t,.x),#ntGate form button,.mxBtn.pri,.lnPill:not(.w),#nttBtn.on,#nttEnd button.p,section[aria-label="AI 整理"] [class*="_primary_"]',
    tool: '#lnBead',
    row: '#nfFolders button.on,#lnSetNav button.on,#ntFiles #nfList .nfItem.cur,#segi',
    opt: 'aside[class*="_sheet_"] :is([class*="_preset_"],[class*="_brushBtn_"])[aria-pressed=true],#lnMenu .tl .on,#ntHo .hoChips button.on,#ntHo .hoCont.on,#nfDlg .nfOpts button.on',
    chip: 'aside[class*="_sheet_"] :is([class*="_preset_"],[class*="_brushBtn_"],[class*="_preview_"])',
    sw: 'aside[class*="_sheet_"] [class*="_swatch_"]',
    /* 輸入框、小方塊：只跟著換圓角 */
    fld: '#settings :is(select,textarea,input[type=text],input[type=url],input[type=password]),#ntAgentPanel textarea,#ntHo input[type=text],#ntHo textarea,#nfDlg input,#ntt input,.ntq-two>*,#ntHo .hoChips button,#ntHo .hoCont,#nqPg .sq,#nqPg .sq .ix,#nqPg .seg,#nqPg .seg button,#lnMenu .sg,#lnMenu .sg button',
    hr: '#lnMenu hr,#nfDlg hr,#nqMoreM hr,#nqPg .menu hr,.lnPgM hr,#lnPgM hr',
    book: '#ntFiles #nfList .nfItem>i',
    chk: '#settings input[type=checkbox],#dnT i,#pgT i'
  };
  const LINE = '#ntFiles #nfList .nfItem:not(:last-child)::after', THUMB = 'aside[class*="_sheet_"] [class*="_slider_"] input::-webkit-slider-thumb', TRACK = 'aside[class*="_sheet_"] [class*="_slider_"] input::-webkit-slider-runnable-track';
  const css = [];
  /* o：{組名: 樣式}；on＝開關打開時；knob、knobOn＝開關的圓鈕 */
  const look = (P, o) => { for (const k in o) {
    if (k === 'vars') css.push(`${P}{${o[k]}}`);
    else if (/^(line|thumb|track)$/.test(k) && PAGE !== 'notes') continue;
    else if (k === 'line') css.push(`${P} ${LINE}{${o[k]}}`);
    else if (k === 'thumb') css.push(`${P} ${THUMB}{${o[k]}}`);
    else if (k === 'track') css.push(`${P} ${TRACK}{${o[k]}}`);
    else if (k === 'on') css.push(`${up(P, '#settings input[type=checkbox]:checked,#set.dn #dnT i,#set.pg #pgT i')}{${o[k]}}`);
    else if (k === 'knob') css.push(`${[up(P, '#settings input[type=checkbox]', '::before'), up(P, '#dnT i,#pgT i', '::after')].filter(Boolean).join()}{${o[k]}}`);
    else if (k === 'knobOn') css.push(`${[up(P, '#settings input[type=checkbox]:checked', '::before'), up(P, '#set.dn #dnT i,#set.pg #pgT i', '::after')].filter(Boolean).join()}{${o[k]}}`);
    else if (k === 'segi') css.push(`${up(P, '#segi')}{${o[k]}}`);
    else css.push(`${up(P, G[k])}{${o[k]}}`);
  } };
  const L = k => `html.gd[data-lk=${k}][data-lk][data-lk][data-lk]`, I = ';', imp = s => s.replace(/;/g, '!important;') + '!important';
  const lg = (d, ...s) => `linear-gradient(${d},${s.join()})`;

  /* ---------- 白金：珠寶盒 ---------- */
  { const P = 'html.gd:not(.gdK):not([data-lk])', ring = (d, c, a) => `inset 0 0 0 ${d}px ${c},inset 0 0 0 ${d + 1}px rgba(176,138,66,${a})`;
    look(P, {
      vars: `--ktB:${lg('0deg', 'rgba(176,138,66,.34)', 'rgba(176,138,66,.34)')} 50% calc(100% - 5px)/calc(100% - 52px) 1px no-repeat;--gdPs:0 0 0 1px rgba(32,26,14,.105),${ring(2.5, '#fdfcfa', .3)};--gdMs:0 0 0 1px #1a1815,${ring(2.5, '#211e19', .75)}`,
      panel: imp(`box-shadow:${ring(5, '#fdfcfa', .34)},var(--gdPanS)`),
      card: imp(`box-shadow:0 0 0 1px rgba(32,26,14,.105),${ring(5, '#fdfcfa', .32)}`),
      opt: imp(`box-shadow:inset 0 0 0 1.5px #b08a42,${ring(4, '#fffdf8', .5)}`),
      row: imp(`background:var(--gdA);box-shadow:inset 0 0 0 1px rgba(176,138,66,.5)`),
      tool: imp(`background:#fffdf8;box-shadow:inset 0 0 0 1.25px #b08a42,${ring(3.5, '#fffdf8', .4)}`),
      segi: imp(`background:var(--gdA);box-shadow:inset 0 0 0 1px rgba(176,138,66,.55)`),
      hr: imp(`opacity:1;background:${lg('90deg', 'transparent', 'rgba(176,138,66,.55) 50%', 'transparent')}`),
      line: imp(`background:${lg('90deg', 'rgba(176,138,66,.34)', 'rgba(176,138,66,.06)')}`),
      thumb: imp(`background:radial-gradient(circle,#b08a42 0 2.5px,#fffdf8 3px);box-shadow:inset 0 0 0 1.5px #b08a42,0 1px 4px rgba(60,42,10,.24)`),
      knob: imp(`background:#fffdf8;box-shadow:inset 0 0 0 1px rgba(176,138,66,.6),0 1px 2px rgba(20,16,8,.2)`),
      knobOn: imp(`background:radial-gradient(circle,#b08a42 0 2.5px,#fffdf8 3px);box-shadow:inset 0 0 0 1.5px #c9a55c`)
    }); }

  /* ---------- 黑金：腕錶面盤 ---------- */
  { const P = 'html.gd.gdK:not([data-lk])', tick = (h, a, s) => `repeating-linear-gradient(90deg,rgba(236,214,166,${a}) 0 1px,transparent 1px ${s}px) 50% 0/${h[0]} ${h[1]}px no-repeat`;
    const bezel = w => `${tick([w, 6], .62, 40)},${tick([w, 3], .34, 8)}`, glint = (w, a) => `radial-gradient(50% 100% at 50% 0,rgba(240,218,168,${a}),transparent) 50% 0/${w} 1.5px no-repeat`;
    look(P, {
      vars: `--gdPs:0 0 0 1px rgba(255,248,232,.115),inset 0 1px 0 rgba(240,218,168,.22);--gdA:${lg('180deg', 'rgba(224,194,130,.26)', 'rgba(224,194,130,.05) 62%')},#1f1e1b;--gdAs:inset 0 1.5px 0 #ecd6a6,0 0 0 1px rgba(224,194,130,.34)`,
      panel: imp(`background:${bezel('min(241px,62%)')},var(--gdPan)`),
      card: imp(`background:${bezel('81px')},var(--gdP);box-shadow:var(--gdPs)`),
      opt: imp(`background:var(--gdA);box-shadow:var(--gdAs)`),
      bar: imp(`box-shadow:inset 0 1px 0 rgba(240,218,168,.24),var(--gdGs)`),
      main: imp(`background:repeating-linear-gradient(90deg,rgba(255,250,235,.16) 0 1px,transparent 1px 3px),${lg('180deg', '#f1ddb0', '#d9bd82')};box-shadow:inset 0 0 0 1px rgba(255,244,214,.5)`),
      tool: imp(`background:${glint('90%', 1)},${lg('180deg', 'rgba(224,194,130,.24)', 'rgba(224,194,130,.04)')};box-shadow:inset 0 0 0 1px rgba(224,194,130,.24)`),
      row: imp(`background:${glint('86%', .95)},${lg('180deg', 'rgba(224,194,130,.1)', 'rgba(224,194,130,.03)')}`),
      hr: imp(`opacity:1;background:${lg('90deg', 'transparent', 'rgba(236,214,166,.4) 50%', 'transparent')}`),
      line: imp(`background:${lg('90deg', 'rgba(236,214,166,.26)', 'rgba(236,214,166,.04)')}`),
      track: imp(`height:12px;border-radius:2px;background:repeating-linear-gradient(90deg,rgba(236,214,166,.42) 0 1px,transparent 1px 5%) 0 100%/100% 5px no-repeat,${lg('90deg', '#dcc08a 0 var(--pct)', 'rgba(255,248,232,.16) var(--pct) 100%')} 0 0/100% 3px no-repeat`),
      thumb: imp(`width:10px;height:26px;margin-top:-10px;border-radius:5px;background:${lg('90deg', '#c9a865', '#f6e6c0 45%', '#b9944e')};box-shadow:0 2px 6px rgba(0,0,0,.6)`),
      knob: imp(`background:radial-gradient(circle,#8d816a 0 2px,#2b2a27 2.5px);box-shadow:inset 0 0 0 1.5px #8d816a`),
      knobOn: imp(`background:radial-gradient(circle,#ecd6a6 0 2px,#1b1a18 2.5px);box-shadow:inset 0 0 0 1.5px #1b1a18`)
    }); }

  /* ---------- 深夜藍：全息儀表 ---------- */
  { const C = '#62cfff', c = a => `rgba(120,205,255,${a})`, P = L('midnight'), b = (x, y, w, h) => `${lg('0deg', C, C)} ${x} ${y}/${w}px ${h}px no-repeat`;
    /* 右上、左下各一個角框；左上、右下是切角 */
    const frame = (i, n) => { const r = `calc(100% - ${i}px)`; return [b(r, i + 'px', n, 1.5), b(r, i + 'px', 1.5, n), b(i + 'px', r, n, 1.5), b(i + 'px', r, 1.5, n)].join(); };
    const cut = (r, s) => `border-radius:${r}px;border-top-left-radius:${s}px;border-bottom-right-radius:${s}px;corner-top-left-shape:bevel;corner-bottom-right-shape:bevel`;
    const beam = `${lg('0deg', C, C)} 0 50%/2.5px 56% no-repeat,${lg('90deg', c(.26), c(.03))}`;
    look(P, {
      vars: `--gdAs:inset 0 0 0 1px ${c(.55)},inset 0 -2px 0 ${C};--gdA:${lg('0deg', c(.24), c(.05))},#121c39`,
      panel: imp(`${cut(10, 22)};background:${frame(6, 14)},var(--gdPan)`),
      bar: imp(cut(10, 16)),
      card: imp(`${cut(8, 18)};background:${frame(6, 10)},var(--gdP)`),
      pane: imp(cut(10, 22)),
      key: imp(cut(8, 12)),
      dot: imp(cut(10, 13)),
      main: imp(`background:${lg('180deg', 'rgba(255,255,255,.34) 0 1.5px', 'transparent 1.5px')},linear-gradient(135deg,#7fd8ff,#57a8ff)`),
      row: imp(`border-radius:6px;background:${beam};box-shadow:none`),
      tool: imp(`${cut(5, 11)};background:${lg('0deg', C + ' 0 2px', c(.3) + ' 2px', c(.06))};box-shadow:inset 0 0 0 1px ${c(.4)}`),
      chip: imp('border-radius:6px'),
      fld: imp('border-radius:7px'),
      opt: imp(`${cut(6, 12)};background:var(--gdA);box-shadow:var(--gdAs)`),
      sw: imp('border-radius:7px'),
      hr: imp(`opacity:1;background:${lg('90deg', `${C} 0 14px`, c(.2) + ' 14px calc(100% - 14px)', `${C} calc(100% - 14px)`)}`),
      line: imp(`background:${lg('90deg', C + ' 0 10px', c(.14) + ' 10px')}`),
      book: imp(`border-radius:4px;border-top-right-radius:12px;corner-top-right-shape:bevel`),
      /* 分段格：一格一格亮起來 */
      track: imp(`height:8px;border-radius:0;background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 2px),#0f1833 calc(5% - 2px) 5%),${lg('90deg', `${C} 0 var(--pct)`, c(.2) + ' var(--pct) 100%')}`),
      thumb: imp(`width:12px;height:26px;margin-top:-9px;border-radius:3px;background:#e3f8ff;box-shadow:0 0 0 1px ${C},0 0 10px rgba(74,176,255,.8)`),
      chk: imp('border-radius:7px'),
      on: imp(`background:${c(.26)};box-shadow:inset 0 0 0 1.5px ${C}`),
      knob: imp(`border-radius:4px;background:#7e94bd;box-shadow:none`),
      knobOn: imp(`background:${C};box-shadow:0 0 10px rgba(74,176,255,.7)`)
    }); }

  /* ---------- 黑板：粉筆 ---------- */
  { const P = L('chalk'), W = '#f1f5ec', K = '#f6b1a6';
    /* 粉筆框：兩筆，第二筆淡一點、位置差一點，線上有斷點 */
    const box = (rx, o, c = W) => { const r = (d, x, w, a, da) => `<rect x='${d}' y='${d}' rx='${x}' style='width:calc(100% - ${2 * d}px);height:calc(100% - ${2 * d}px)' stroke-width='${w}' stroke-opacity='${(a * o).toFixed(2)}' stroke-dasharray='${da}'/>`;
      return url(`<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' fill='none' stroke='${c}'>${r(1.4, rx, .9, .95, '7 .7 13 .5 4 1.1 21 .6 9 .9')}${r(2, rx - .6, .8, .8, '3 1.2 11 .8 6 .5 2 1.4 17 1')}${r(2.6, Math.max(2, rx - 1.2), .6, .6, '5 2.500 9 4 2 1.500 13 3')}</svg>`); };
    const flat = 'box-shadow:none', drop = 'box-shadow:0 40px 72px -30px rgba(0,0,0,.8)';
    const scr = (c, w) => url(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 8' preserveAspectRatio='none' fill='none' stroke='${c}' stroke-linecap='round'><path d='M2 4.500C22 2.200 46 5.800 66 3.600S92 3 98 4.200' stroke-width='${w}' vector-effect='non-scaling-stroke'/><path d='M9 6.400C34 4.800 58 7 86 5.600' stroke-width='${w * .6}' stroke-opacity='.6' vector-effect='non-scaling-stroke'/></svg>`);
    const hatch = url("<svg xmlns='http://www.w3.org/2000/svg' width='46' height='46' stroke='#fff' stroke-linecap='round'><path d='M-4 14L14-4M-4 27L27-4M-4 38L38-4M-2 50L50-2M10 50L50 10M22 50L50 22M35 50L50 35' stroke-width='2.200' stroke-opacity='.2'/><path d='M-4 20L20-4M4 50L50 4M28 50L50 28' stroke='#8d3d30' stroke-width='1.200' stroke-opacity='.18'/></svg>");
    look(P, {
      vars: `--gdPs:none;--gdP:${box(21, .5)},#2b4236;--gdA:${box(15, .95, K)},#31493c;--gdAs:none;--ktB:${lg('0deg', 'rgba(241,245,236,.3)', 'rgba(241,245,236,.3)')} 50% calc(100% - 1.5px)/calc(100% - 52px) 1.2px no-repeat`,
      panel: imp(`background:${box(25, .46)},var(--gdPan);${drop}`),
      bar: imp(`background:var(--gdG);box-shadow:0 14px 30px -18px rgba(0,0,0,.75),inset 0 0 0 1px rgba(241,245,236,.07)`),
      tool: imp(`background:${box(17, .8, K)},${hatch},rgba(246,177,166,.13);${flat}`),
      card: imp(`background:${box(20, .5)},#2b4236;${flat}`),
      pane: imp(`background:rgba(13,24,18,.26);${flat}`),
      main: imp(`background:${hatch},#f4b3a8;${flat}`),
      row: imp(`background:${scr(K, 2)} 50% 100%/calc(100% - 28px) 9px no-repeat;${flat}`),
      segi: imp(`background:${scr(K, 2)} 50% calc(100% - 1px)/calc(100% - 22px) 8px no-repeat;${flat}`),
      opt: imp(`background:var(--gdA);${flat}`),
      sw: imp('border-radius:46% 54% 52% 48%/54% 47% 53% 46%'),
      hr: imp(`opacity:1;height:3px;background:${scr(W, 1.2)} 0 0/100% 3px no-repeat`),
      line: imp(`height:2px;background:repeating-linear-gradient(90deg,rgba(241,245,236,.3) 0 9px,transparent 9px 15px)`),
      book: imp(`background:${box(7, .5)},#2b4236;box-shadow:inset 4px 0 0 var(--c0,var(--gdLn))`),
      track: imp(`height:8px;border-radius:4px;background:repeating-linear-gradient(115deg,rgba(27,42,34,.34) 0 1px,transparent 1px 5px),${lg('90deg', `${K} 0 var(--pct)`, 'rgba(241,245,236,.22) var(--pct) 100%')}`),
      thumb: imp(`width:14px;height:28px;margin-top:-10px;border-radius:4px 5px 4px 6px;rotate:9deg;background:${lg('180deg', '#fff6f3 0 5px', '#f0a99d 5px')};box-shadow:0 2px 5px rgba(0,0,0,.4)`),
      chk: imp(`background:${box(12, .7)};${flat}`),
      on: imp(`background:${box(12, .95, K)},rgba(246,177,166,.22);${flat}`),
      knob: imp(`background:none;box-shadow:inset 0 0 0 1.75px rgba(241,245,236,.8);scale:.82;border-radius:47% 53% 51% 49%/53% 48% 52% 47%`),
      knobOn: imp(`background:${hatch},${K};box-shadow:none`)
    }); }

  /* ---------- 紙本：文具 ---------- */
  { const P = L('paper'), BR = a => `rgba(112,82,38,${a})`;
    const fold = n => `${lg('225deg', 'transparent 50%', '#e2cfa2 50%', '#f3e7c8 78%', BR(.16))} 100% 0/${n}px ${n}px no-repeat`, ear = (r, n) => `border-radius:${r}px;border-top-right-radius:${n}px;corner-top-right-shape:bevel`;
    /* 螢光筆畫過：兩端不齊 */
    const mark = url("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 40' preserveAspectRatio='none'><path d='M3 8C40 4 120 7 197 3L199 33C140 37 60 34 2 38Z' fill='#f7d34f' fill-opacity='.5'/><path d='M1 14L6 9V34L0 30Z' fill='#e9bb2c' fill-opacity='.28'/></svg>");
    const holes = `radial-gradient(circle,${BR(.5)} 1.1px,transparent 1.5px) 0 50%/7px 3px repeat-x`;
    look(P, {
      vars: `--gdPs:0 0 0 1px ${BR(.26)},0 1.5px 0 1px ${BR(.13)};--gdMs:inset 0 0 0 2.5px #2b5490,inset 0 0 0 3.5px rgba(253,247,232,.6)`,
      panel: imp(`${ear(8, 24)};background:${fold(24)},var(--gdPan)`),
      bar: imp('border-radius:12px'),
      card: imp(`${ear(5, 20)};background:${fold(20)},var(--gdP)`),
      pane: imp('border-radius:6px'),
      key: imp('border-radius:9px'),
      dot: imp('border-radius:13px'),
      main: imp('border-radius:9px;box-shadow:var(--gdMs)'),
      row: imp(`border-radius:4px;background:${mark} 50% 50%/calc(100% - 8px) 78% no-repeat;box-shadow:none`),
      tool: imp(`border-radius:5px;background:${mark} 50% 50%/100% 96% no-repeat;box-shadow:none`),
      chip: imp('border-radius:6px'),
      fld: imp('border-radius:5px'),
      opt: imp(`border-radius:5px;background:${mark} 50% 50%/100% 100% no-repeat,#fbf5e5;box-shadow:inset 0 0 0 1.5px #2b5490`),
      hr: imp(`opacity:1;height:3px;background:${holes}`),
      line: imp(`height:3px;background:${holes}`),
      book: imp(`${ear(3, 13)};background:${fold(13)},var(--gdP)`),
      /* 尺 */
      track: imp(`height:12px;border-radius:2px;background:repeating-linear-gradient(90deg,${BR(.55)} 0 1px,transparent 1px 10%) 0 100%/100% 7px no-repeat,repeating-linear-gradient(90deg,${BR(.38)} 0 1px,transparent 1px 2%) 0 100%/100% 4px no-repeat,${lg('90deg', '#2b5490 0 var(--pct)', BR(.24) + ' var(--pct) 100%')} 0 0/100% 3px no-repeat`),
      thumb: imp(`width:16px;height:26px;margin-top:-13px;border-radius:3px 3px 8px 8px;background:${lg('180deg', '#fdf7e8 0 5px', '#2b5490 5px')};box-shadow:0 0 0 1px #1f4176,0 3px 6px -2px rgba(84,58,20,.5)`),
      chk: imp('border-radius:6px'),
      on: imp(`background:#2b5490;box-shadow:inset 0 0 0 2px #2b5490,inset 0 0 0 3px rgba(253,247,232,.5)`),
      knob: imp(`border-radius:4px;background:#fdf7e8;box-shadow:0 0 0 1px ${BR(.4)}`),
      knobOn: imp('box-shadow:none')
    }); }

  /* 選到的那一列自己有樣子，底下不要再墊一塊灰、也不要再畫分隔線 */
  css.push(`${up('html.gd', '#ntFiles #nfSel')}{background:none!important}\n${up('html.gd', '#ntFiles #nfList .nfItem.cur', '::after')}{display:none!important}`);
  css.push(`${up('html.gd', '#ntAgentPanel .row button.x')}{background:var(--gdP)!important;color:var(--gdInk)!important;box-shadow:var(--gdPs)!important}\n${up('html.gd[data-lk]', '#nqPg')}{--nqA:var(--gdLn)}${up('html.gd[data-lk]', '#nqPg .sq .ix')}{background:var(--gdF)!important;color:var(--gdLn)!important}\n${up('html.gd[data-lk]', '#nqPg .tc.cur .im')}{box-shadow:0 0 0 2.5px var(--gdLn)!important}`);
  /* 設定底部那排鍵是黏住的，底色要蓋到最底，不然往下捲時最後 9px 會露出後面的字（12/28）。面板底邊的裝飾線由 --ktB 補回來，最底下左右各讓 26px 給圓角和角框 */
  css.push(`${up('html.gd', '#settings.lnSec>.row:has(#sclose),#ntHo .hoMini .hoTiny')}{background:var(--ktB,linear-gradient(transparent,transparent) 0 0/0 0),linear-gradient(180deg,transparent,var(--gdPanF) 34%) 50% 0/calc(100% - 52px) calc(100% - 1.5px) no-repeat,linear-gradient(180deg,transparent,var(--gdPanF) 34%) 50% 0/calc(100% - 36px) calc(100% - 9px) no-repeat!important}`);

  css.push(`${up(L('paper'), '#ntFiles #nfList .nfItem.cur')}{background-size:calc(100% - 4px) 96%!important}`);   /* 兩行字都要在螢光筆裡面 */
  /* 黑板的檔案列：選到的那列左邊一道粉筆、底下抹開一層粉，不要一條線壓在下一排卡片上 */
  css.push(`${up(L('chalk'), '#ntFiles #nfList .nfItem.cur')}{background:linear-gradient(${'90deg'},#f6b1a6 0 2.5px,rgba(241,245,236,.13) 2.5px,rgba(241,245,236,.03) 88%)!important;border-radius:3px 16px 16px 3px!important}`);

  window.__ntKit = { css: css.join('\n').split('\n').filter(l => !/^\s*\{/.test(l)).join('\n') };
})();
