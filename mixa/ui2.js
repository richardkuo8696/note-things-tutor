/* MIX A 介面 2（12/20 Richard 16:30 台灣：全面 UI 優化；保留現有風格，加特色視覺、所有互動都有動畫、0.3 秒看懂、不識字也能用、少說明文字；功能一個都不少）
   只加樣式和小段動畫程式，不改任何按鈕的功能或流程：
   1. 點擊光圈與語音鍵光點在 app/tap.js（外框、學習、筆記共用）。
   2. 首頁：背景一層慢慢流動的柔光（淺色多彩、深色金色；只用 transform 動，上課時停掉）、標題浮上來、建議按鈕依序彈出並顯示圖示。
   3. 左側欄圖示改黑白（功能色只留右側工具列）；右側工具列沒筆跡時收起橡皮擦和清除（有筆跡才滑出來）。
   4. 設定：說明小字收起來，點到那一項才展開；拿掉舊版本字樣；每一區塊依序浮上來。
   5. 換深色／淺色：從按的位置畫一個圓擴散過去（借 App 原本換主題的 View Transition）。
   localStorage nt_ui2=0 關掉（回到原本外觀），設定最下面有開關。 */
(() => {
  const LS = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const off = LS.get('nt_ui2') === '0';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const B = document.body;
  /* 設定裡的開關（關掉時也要能開回來，所以先放） */
  const addToggle = () => {
    const s = document.getElementById('settings');
    if (!s || s.querySelector('#u2Tog')) return;
    const l = document.createElement('label');
    l.id = 'u2Tog';
    l.style.cssText = 'display:flex;align-items:center;gap:10px;margin:14px 0 4px;font-size:14px;cursor:pointer';
    l.innerHTML = '<input type="checkbox" style="width:auto;height:auto;margin:0;flex:none"' + (off ? '' : ' checked') + '><span style="flex:1">新版介面動畫</span>';
    l.querySelector('input').onchange = e => { LS.set('nt_ui2', e.target.checked ? '1' : '0'); location.reload(); };
    const end = s.querySelector('#sclose');
    if (end && end.parentElement && end.parentElement !== s) end.parentElement.before(l); else s.appendChild(l);
  };
  setTimeout(addToggle, 1200);
  /* 關掉時深淺色還是要跟外框一致（不然外框是淺色、學習頁停在深色） */
  if (off) { window.__ntLook = P => { try { P && window.__ntTheme && window.__ntTheme(P.dark ? 'dark' : 'light'); } catch (e) {} }; try { const P = parent !== window && parent.__v5PalNow && parent.__v5PalNow(); if (P) window.__ntLook(P); } catch (e) {} return; }
  B.classList.add('ui2');
  /* 設定簡化（12/20 夜）：登入以下全是少用的進階項目（中轉網址、回音消除、對話記錄、安裝成 App、模型、效能記錄、清除記錄…），
     一大串攤開看不懂 → 收進一個「進階」摺疊，元素原封不動搬進去（id 不變，儲存照常） */
  const adv = () => {
    const s = document.getElementById('settings');
    if (!s || s.querySelector('#u2Adv')) return;
    const srv = s.querySelector('.ntSrvInfo'), sv = s.querySelector('#sclose');
    const last = sv && sv.closest('#settings > *');
    if (!srv || !last || srv.parentElement !== s) return;
    const d = document.createElement('details');
    d.id = 'u2Adv';
    d.innerHTML = '<summary>進階</summary>';
    srv.after(d);
    let n = d.nextSibling;
    while (n && n !== last) { const x = n.nextSibling; d.appendChild(n); n = x; }
  };
  setTimeout(adv, 1300);
  setTimeout(adv, 4000);
  const SP = 'cubic-bezier(.34,1.56,.64,1)';   /* 彈一下 */
  const EZ = 'cubic-bezier(.2,.8,.2,1)';
  const css = [
    /* ---------- 首頁柔光 ---------- */
    '#u2Aur{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;opacity:0;transition:opacity 1.2s ease}',
    'body.ui2 #idle:not(.off) #u2Aur{opacity:1}',
    '#u2Aur i{position:absolute;width:62%;aspect-ratio:1;border-radius:50%;will-change:transform;animation:u2Drift 18s ease-in-out infinite alternate}',
    '#u2Aur i:nth-child(1){left:2%;top:4%;background:radial-gradient(closest-side,rgba(125,170,255,.20),transparent)}',
    '#u2Aur i:nth-child(2){right:0;top:18%;background:radial-gradient(closest-side,rgba(255,160,120,.17),transparent);animation-duration:22s;animation-delay:-6s}',
    '#u2Aur i:nth-child(3){left:24%;bottom:-6%;background:radial-gradient(closest-side,rgba(170,130,255,.15),transparent);animation-duration:26s;animation-delay:-12s}',
    '[data-theme=ntd] #u2Aur i:nth-child(1){background:radial-gradient(closest-side,rgba(227,196,141,.14),transparent)}',
    '[data-theme=ntd] #u2Aur i:nth-child(2){background:radial-gradient(closest-side,rgba(200,150,90,.11),transparent)}',
    '[data-theme=ntd] #u2Aur i:nth-child(3){background:radial-gradient(closest-side,rgba(255,230,180,.08),transparent)}',
    '@keyframes u2Drift{0%{transform:translate(0,0) scale(1)}50%{transform:translate(8%,-6%) scale(1.12)}100%{transform:translate(-6%,7%) scale(.94)}}',
    '#idle.off #u2Aur i,body.live #u2Aur i,body.ai #u2Aur i{animation-play-state:paused}',
    /* 標題浮上來、建議按鈕依序彈出 */
    `body.ui2 #idle:not(.off) :is(#idleSvg,#v15hello){animation:u2Rise .7s ${EZ} both}`,
    `body.ui2 #idle:not(.off) #agModes button{animation:u2Pop .5s ${SP} both}`,
    'body.ui2 #agModes button:nth-child(2){animation-delay:.08s!important}body.ui2 #agModes button:nth-child(3){animation-delay:.16s!important}body.ui2 #agModes button:nth-child(4){animation-delay:.24s!important}',
    `body.ui2 #idle:not(.off) #chips button{animation:u2Pop .5s ${SP} both}`,
    'body.ui2 #chips button:nth-child(2){animation-delay:.06s}body.ui2 #chips button:nth-child(3){animation-delay:.12s}body.ui2 #chips button:nth-child(4){animation-delay:.18s}body.ui2 #chips button:nth-child(5){animation-delay:.24s}',
    '@keyframes u2Rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}',
    '@keyframes u2Pop{from{opacity:0;transform:translateY(10px) scale(.86)}to{opacity:1;transform:none}}',
    /* 建議按鈕顯示圖示（看圖就懂） */
    'body.ui2 #agModes .agi{display:inline-block!important;width:18px!important;height:18px!important;margin-right:6px;vertical-align:-3px;flex:none}',
    'body.ui2 #agModes button{display:inline-flex!important;align-items:center}',
    /* 語音鍵與所有按鈕：按下有彈性 */
    `body.ui2 button,body.ui2 [role=button]{transition-timing-function:${EZ}}`,
    /* ＋選單、側欄展開：一項一項彈出；建議按鈕滑鼠移上去浮起 */
    /* 12/21 他：手機＋很卡。根因之一：選項同時有兩套進場（engine 的 opacity/translate 過渡＋這裡的 u2Pop），兩個位移疊在一起會抖；只留 engine 那套，提早開始 */
    'body.ui2 #agMenu .gr button{transition-delay:calc(.06s + var(--i,0) * 30ms),calc(.06s + var(--i,0) * 30ms),0s}',
    'body.ui2:not(.agmenu) #agMenu .gr button{transition-delay:0s!important;transition-duration:.2s!important}',
    `@media (hover:hover){body.ui2 :is(#agModes,#chips) button{transition:translate .25s ${SP},box-shadow .25s ease!important}body.ui2 :is(#agModes,#chips) button:hover{translate:0 -2px;box-shadow:0 6px 16px rgba(0,0,0,.08)}}`,
    /* ---------- 左側欄：黑白圖示 ---------- */
    'html body.ux.ui2 #rail button[title] .ic{color:var(--ink,#111)!important;background:transparent!important}',
    'html body.ux.ui2 #rail button[title] .ic svg{stroke:var(--ink,#111)!important}',
    'html body.ux.ui2 #rail button[title] .ic .dots i{background:var(--ink,#111)!important}html body.ux.ui2 #rail .dots i:nth-child(2),html body.ux.ui2 #rail .dots i:nth-child(3){opacity:.45}',
    'html body.ui2 #rail button:hover .ic{transform:scale(1.12);transition:transform .25s ' + SP + '}',
    /* ---------- 右側工具列：沒筆跡時收起橡皮擦和清除 ---------- */
    `html body.ui2 #inkBar button:is([data-t=eraser],[data-t=clear]){transition:max-height .35s ${EZ},margin .35s ${EZ},opacity .25s ease,transform .35s ${SP}!important;max-height:52px;overflow:hidden}`,
    'html body.ui2 #inkBar:has(button[data-t=clear]:disabled):not(:has(button[data-t=eraser].act)) button[data-t=eraser],html body.ui2 #inkBar:has(button[data-t=clear]:disabled):not(:has(button[data-t=eraser].act)) button[data-t=clear]{max-height:0!important;margin:0!important;opacity:0!important;transform:scale(.4)!important;pointer-events:none}',
    /* ---------- 設定：說明小字收起來，點到那一項才展開 ---------- */
    'html body.ui2 #settings #buildV{display:none!important}',
    /* 說明小字展開：高度目標貼近實際字高（以前 120px，大半時間花在看不到的高度上 → 一下就彈出來），變慢、透明度晚一點才淡入，滑鼠掃過不會閃 */
    'html body.ui2 #settings small:not([class]):not([id]){display:block;max-height:0;overflow:hidden;opacity:0;transform:translateY(-3px);margin:0!important;transition:max-height .45s cubic-bezier(.4,0,.2,1),opacity .3s ease,transform .45s cubic-bezier(.4,0,.2,1),margin .45s cubic-bezier(.4,0,.2,1)}',
    'html body.ui2 #settings :is(label,div):is(:hover,:focus-within)>small:not([class]):not([id]),html body.ui2 #settings label:is(:hover,:focus-within) small:not([class]):not([id]){max-height:4.6em;opacity:1;transform:none;margin-top:3px!important;transition:max-height .6s cubic-bezier(.22,.8,.3,1) .12s,opacity .55s ease .25s,transform .6s cubic-bezier(.22,.8,.3,1) .12s,margin .6s cubic-bezier(.22,.8,.3,1) .12s}',
    `html body.ui2 #settings.show>*{animation:u2Rise .45s ${EZ} both}`,
    ...[2, 3, 4, 5, 6, 7, 8].map(n => `html body.ui2 #settings.show>*:nth-child(${n}){animation-delay:${(n - 1) * 0.035}s}`),
    /* 設定底下一排按鈕字不折行 */
    /* 設定、筆記面板開著時，底下的語音鍵、打字鍵、小麥克風、手勢提示整組淡出（以前打字鍵／小麥克風層級比面板高，浮在面板上面） */
    'body.ui2:has(:is(#settings,#clov).show) :is(#dock,#mxKb,#mxMicP,.mxVoice,#uxHand,#v15kb,#cvBtn,#cvBar,#cmpHud,#btPill){opacity:0!important;pointer-events:none!important;transition:opacity .25s ease!important}',
    'html body.ui2 #settings .mxLpBlk div:not(.mxSk):has(>button){display:flex!important;flex-wrap:wrap;gap:6px}html body.ui2 #settings .mxLpBlk div>button:not(.mxSkPv){white-space:nowrap;flex:1 0 auto;width:auto!important}',
    /* 勾選框、單選：黑白（深色金）＋勾下去彈一下 */
    'body.ui2 :is(#settings,.pop) input:is([type=checkbox],[type=radio]){accent-color:var(--ink,#111)}[data-theme=ntd] :is(#settings,.pop) input:is([type=checkbox],[type=radio]){accent-color:#e3c48d}',
    `body.ui2 :is(#settings,.pop) input:is([type=checkbox],[type=radio]):checked{animation:u2Tick .35s ${SP}}`,
    '@keyframes u2Tick{0%{transform:scale(.6)}100%{transform:none}}',
    /* AI 用量：說明長句收掉，只看數字 */
    'body.ui2 .ntq-note{display:none!important}',
    /* 手機「科目與設定」抽屜：原本從頂端拉到語音鍵上方（566px 高只放三個鍵，大片空白）→ 依內容高度、貼在＋鍵上方，從下往上長 */
    'html body.ui2.v15m.v15rail #rail{top:auto!important;height:auto!important;max-height:calc(100% - 110px)!important;overflow:auto;transform-origin:left bottom;animation:u2Drawer .32s cubic-bezier(.2,.8,.2,1) both}',
    /* 12/21：按「打字」時別的程式直接拿掉 .agmenu（不經過收起動畫）→ 選項淡掉、空白框還留 0.4 秒。收起改由 CSS 自己縮回＋，任何路徑關都一樣 */
    'body.ui2 #agMenu{transform-origin:50% 100%;transition:display .3s allow-discrete,opacity .2s ease,scale .24s cubic-bezier(.4,0,.9,.6),translate .24s cubic-bezier(.4,0,.9,.6)}',
    'body.ui2:not(.agmenu) #agMenu{opacity:0;scale:.9}',
    /* ＋選單打開時首頁不整片消失（原本 opacity:0，關掉時標題又重新浮上來一次），改成淡到背景，前後連貫 */
    'body.ui2.agmenu #idle{opacity:.28!important;translate:0 -6px!important}',
    /* 12/21 他截圖：關抽屜時先跳成整面高的灰框再往左滑走。根因：精簡高度（依內容、貼在＋上方）只寫在 .v15rail 開著的時候，
       一關掉就變回引擎的全高側欄（top:10px、高 746px）再 translateX(-276px) 滑出。精簡高度改成一直套用，關起來反向縮回＋鍵那個角落 */
    'html body.ui2.v15m #rail{top:auto!important;height:auto!important;max-height:calc(100% - 110px)!important;transform-origin:left bottom}',
    'html body.ui2.v15m:not(.v15rail) #rail{transform:none!important;translate:0 16px;scale:.9;opacity:0!important;visibility:hidden;pointer-events:none;transition:translate .22s cubic-bezier(.4,0,.9,.6),scale .22s cubic-bezier(.4,0,.9,.6),opacity .18s ease,visibility 0s linear .22s!important}',
    'html body.ui2.v15m.v15rail #rail{visibility:visible}',
    /* 12/21：抽屜原本完全沒動畫——引擎的 body.v15m.v15rail #rail{transform:none!important;opacity:1!important} 會蓋掉動畫裡的 transform／opacity。
       改動不受它影響的 translate／scale／filter，從＋鍵那個角落長出來 */
    '@keyframes u2Drawer{from{filter:opacity(0);translate:0 16px;scale:.9}60%{filter:opacity(1)}to{filter:none;translate:0 0;scale:1}}',
    /* App 外框裡：風格統一在筆記設定調，學習頁左欄的主題鍵收掉；自訂風格的底色、首頁光暈、強調色 */
    'html.u2shell body.ui2 #rail button[title=主題]{display:none!important}',
    /* 自訂顏色沒有 skin.js 那份風格表：選單、設定、麥克風要跟著他選的紙色和重點色，不要灰黑或死白 */
    'html[data-u2look=custom] body.ui2[data-theme]{--pane:var(--u2s1)!important;--surf:var(--u2s1)!important;--railbg:var(--u2s1)!important;--ctl-bg:var(--u2s2)!important;--ctl-bg-h:var(--u2s1)!important;--line:var(--u2hair)!important;--ink:var(--u2ink)!important;--c-ink:var(--u2ink)!important;--mut:color-mix(in srgb,var(--u2ink) 72%,var(--u2s1))!important;--accent:var(--u2acc)!important;--on-accent:var(--u2on)!important}' +
    'html[data-u2look] body.ui2{background:var(--u2bg)!important}html[data-u2look] body.ui2 #idle{background:transparent!important}',
    'html[data-u2look] #u2Aur i:nth-child(1){background:radial-gradient(closest-side,var(--u2c1),transparent)!important}html[data-u2look] #u2Aur i:nth-child(2){background:radial-gradient(closest-side,var(--u2c2),transparent)!important}html[data-u2look] #u2Aur i:nth-child(3){background:radial-gradient(closest-side,var(--u2c3),transparent)!important}',
    'html[data-u2look] body.ui2 #idle h1::after,html[data-u2look] body.ui2 .ntTitle::after{background:var(--u2acc)!important}',
    /* 深色時設定裡的勾選框、單選、下拉、捲軸用深色原生樣式（原本白方塊很刺眼）；只套面板，不套整頁以免 iframe 底色變不透明 */
    'body[data-theme=ntd] :is(#settings,#clov,#mxSkEd,#shSet){color-scheme:dark}',
    /* 對話鍵原本青綠色：跟右上角開關一樣黑白（淺色黑字白底、深色亮字灰底） */
    'html body.ui2 #cvBtn{color:var(--ink)!important;background:var(--pane,#fff)!important;border:1px solid rgba(127,127,127,.22)!important;box-shadow:0 4px 14px rgba(0,0,0,.08)!important;transition:transform .2s,box-shadow .2s!important}html body.ui2 #cvBtn:hover{transform:translateY(-1px);box-shadow:0 8px 20px rgba(0,0,0,.12)!important}html body.ui2 #cvBtn svg,html body.ui2 #cvBtn svg *{stroke:currentColor!important}html body.ui2 #cvAll{color:var(--ink)!important;opacity:.65;transition:opacity .2s}html body.ui2 #cvAll:hover{opacity:1}',
    /* 語音鍵狀態（連線／聽／想／說）原本橘、綠、紫、藍：改成跟主題同色（淺色黑、深色金），狀態靠光圈動態分辨，不靠顏色 */
    ...['conn', 'listen', 'think', 'speak'].map(k => `html body.ux.ui2[data-ux=${k}] #vbtn#vbtn#vbtn{background:var(--accent)!important;border-color:var(--accent)!important;box-shadow:0 6px 18px color-mix(in srgb,var(--accent) 35%,transparent)!important}` +
      `html body.ux.ui2[data-ux=${k}] #vbtn#vbtn#vbtn svg{stroke:var(--on-accent,#fff)!important}html body.ux.ui2[data-ux=${k}] #vbtn#vbtn#vbtn :is(.bar,.v15wv i){background:var(--on-accent,#fff)!important}` +
      `html body.ux.ui2[data-ux=${k}] #vbtn#vbtn#vbtn .uxR,html body.ux.ui2[data-ux=${k}] #vbtn#vbtn#vbtn .uxR::before,html body.ux.ui2[data-ux=${k}] #vbtn#vbtn#vbtn .uxR::after{border-color:color-mix(in srgb,var(--accent) 55%,transparent)}`),
    'html body.ux.ui2:is([data-ux=conn],[data-ux=listen],[data-ux=think],[data-ux=speak]) #vbtn#vbtn#vbtn.uxHov{box-shadow:0 0 0 7px color-mix(in srgb,var(--accent) 16%,transparent),0 10px 26px color-mix(in srgb,var(--accent) 40%,transparent)!important}',
    'html body.ux.ui2[data-ux=conn] #vbtn#vbtn#vbtn .uxR{background:conic-gradient(from var(--uxA),var(--accent) 0 22%,transparent 30% 50%,var(--accent) 50% 72%,transparent 80%)}',
    /* 外框把學習頁藏起來（在寫筆記、看檔案）時暫停所有常駐動畫；上課中不停，免得回來時狀態不同步 */
    'html.u2pz *,html.u2pz *::before,html.u2pz *::after{animation-play-state:paused!important}',
    /* 設定「雲端空間」的勾選框被設定頁通用 input 規則撐成 364×44 的大黑框、字掉到下一行：改回跟其他勾選一樣 18px、同一行 */
    'html :is(#settings,#shSet) .mxCloudBlk label{display:flex!important;align-items:center;gap:8px;margin:8px 0!important;font-size:14px}',
    'html :is(#settings,#shSet) .mxCloudBlk input[type=checkbox]{width:18px!important;height:18px!important;min-width:0!important;flex:none;margin:0 2px 0 0!important;padding:0!important;accent-color:var(--ink,#111)}',
    /* 設定底部「關閉／儲存」黏在底部，但設定框有 20px 下內距，捲動時內容從按鈕下面露出來：黏到最底並把底色延伸下去 */
    'html body.ui2 #settings>.row:has(#sclose){bottom:-24px!important;padding-bottom:36px!important;margin-bottom:-24px!important}',
    /* 手機橫向：＋選單原本靠右下 12px，正好蓋住右側直立的語音膠囊 → 改放在膠囊左邊、垂直置中 */
    'body.ui2.v15m.v15land #agMenu{right:92px!important;left:auto!important;top:50%!important;bottom:auto!important;translate:0 -50%;transform-origin:right center!important}',
    /* 12/21 第二輪：橫向時「科目與設定」抽屜還貼在左下角、主題選單整條橫跨畫面壓住右側語音膠囊。
       根因：直向的「貼在＋上方、從下往上長」只寫了 left／bottom，橫向的＋在右側中間。改成跟＋選單一樣放在膠囊左邊、底對齊膠囊，從＋那側長出來 */
    'html body.ui2.v15m.v15land #rail{left:auto!important;right:92px!important;bottom:calc(50% - 64px)!important;max-height:calc(100% - 24px)!important;transform-origin:right bottom}',
    'html body.ui2.v15m.v15land:not(.v15rail) #rail{translate:16px 0}',
    'html body.ui2.v15m.v15land.v15rail #rail{animation-name:u2DrawerR}',
    '@keyframes u2DrawerR{from{filter:opacity(0);translate:16px 0;scale:.9}60%{filter:opacity(1)}to{filter:none;translate:0 0;scale:1}}',
    'html body.ui2.v15m.v15land #themes{left:auto!important;right:92px!important;width:min(320px,calc(100% - 110px))!important;top:auto!important;bottom:calc(50% - 64px)!important;transform-origin:right bottom}',
    /* 12/21 第二輪：手機按「打字」時，中間的大麥克風在原地淡掉、右邊另冒出一顆被壓扁的小麥克風再撐開。
       根因：切換用 View Transition，大麥克風 #vbtn 有名字 v15mic，打字列裡的小麥克風 .mxVoice 沒有名字 → 兩個被當成不相干的東西各自淡出淡入，小的還跟著整條輸入列的快照一起被拉伸。
       給小麥克風同一個名字（只在打字列看得到它、大麥克風藏起來時），大麥克風就會一路縮小滑到右邊變成它；切回語音時反過來 */
    'html body.ui2.v15m.agnv #v15kb:not(.has) .mxVoice{view-transition-name:v15mic}',
    /* 12/21 第二輪：深色模式點右上角用量圓圈，跳出來的「AI 用量」卡是整張白的。根因：用量卡的深色變數只認 html[data-theme]，MIX A 的主題寫在 body[data-theme=ntd] */
    'body[data-theme=ntd] .ntq-root{--ntq-bg:#26262a;--ntq-ink:#eeede9;--ntq-mute:#a5a4a0;--ntq-line:#3a3a3f;--ntq-soft:#2f2f34;--ntq-acc:#c9a862;--ntq-warn:#f08a80}',
    /* 手機開主題選單時原本整個首頁（標題、建議鍵、光暈）直接消失，只剩兩個選項浮在空白畫面上。主題選單在下方、不會跟首頁重疊 → 跟＋選單一樣淡到背景 */
    'html body.ui2.v15m:has(#themes.show) #idle{opacity:.28!important;translate:0 -6px!important;pointer-events:none}',
    '#u2Adv{margin:14px 0 6px;border:1px solid rgba(127,127,127,.28);border-radius:14px;padding:0 12px}',
    '#u2Adv>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;padding:12px 0;font-weight:600;font-size:14px}',
    '#u2Adv>summary::-webkit-details-marker{display:none}',
    '#u2Adv>summary::after{content:"";margin-left:auto;width:8px;height:8px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:rotate(45deg);transition:transform .3s ' + EZ + ';opacity:.6}',
    '#u2Adv[open]>summary::after{transform:rotate(225deg)}',
    '#u2Adv[open]>:not(summary){animation:u2AdvIn .32s ' + EZ + ' both}',
    '#u2Adv>:last-child{margin-bottom:12px}',
    '@keyframes u2AdvIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}',
    /* ---------- 換主題：圓形擴散 ---------- */
    'html.u2wipe::view-transition-old(root),html.u2wipe::view-transition-new(root){animation:none;mix-blend-mode:normal}',
    'html.u2wipe::view-transition-new(root){animation:u2Wipe .6s ' + EZ + ' both}',
    '@keyframes u2Wipe{from{clip-path:circle(0 at var(--u2x,50%) var(--u2y,50%))}to{clip-path:circle(var(--u2r,150vmax) at var(--u2x,50%) var(--u2y,50%))}}',
    '@media (prefers-reduced-motion:reduce){#u2Aur i,body.ui2 *{animation:none!important}}'
  ].join('\n');
  const st = document.createElement('style');
  st.id = 'ui2Css';
  st.textContent = css;
  document.head.appendChild(st);

  /* 首頁柔光 */
  const aur = () => {
    const idle = document.getElementById('idle');
    if (!idle || idle.querySelector('#u2Aur')) return;
    const a = document.createElement('div');
    a.id = 'u2Aur';
    a.setAttribute('aria-hidden', 'true');
    a.innerHTML = '<i></i><i></i><i></i>';
    idle.prepend(a);
  };
  aur();
  setTimeout(aur, 1500);

  /* 風格跟筆記同步（12/20 Richard）：在 App 外框裡，風格只在筆記頁的設定（外觀）調；學習頁拿掉自己的主題鍵，
     外框把整個 App 的配色 P 交給 __ntLook：深淺色照 P.dark；自訂風格再換底色、首頁光暈與強調色，每種風格看起來不一樣。 */
  let inShell = false;
  try { inShell = parent !== window && !!parent.__v5Look; } catch (e) {}
  if (inShell) document.documentElement.classList.add('u2shell');
  const hex = (c, a) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return 'rgba(220,192,138,' + a + ')'; const n = parseInt(m[1], 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
  window.__ntLook = P => {
    if (!P) return;
    try { window.__ntTheme && window.__ntTheme(P.dark ? 'dark' : 'light'); } catch (e) {}
    const H = document.documentElement, R = H.style, base = ['system', 'light', 'dark'].includes(P.id);
    if (base) { delete H.dataset.u2look; ['--u2bg', '--u2acc', '--u2c1', '--u2c2', '--u2c3'].forEach(k => R.removeProperty(k)); return; }
    H.dataset.u2look = P.id;
    R.setProperty('--u2bg', P.bg); R.setProperty('--u2acc', P.g2);
    ['s1', 's2', 'ink', 'mut', 'on'].forEach(k => R.setProperty('--u2' + k, P[k])); R.setProperty('--u2hair', P.dark ? 'rgba(255,255,255,.1)' : hex(P.ink, .12));   /* 自訂風格用，見下面 u2look=custom */
    R.setProperty('--u2c1', hex(P.g1, P.dark ? .2 : .24)); R.setProperty('--u2c2', hex(P.g2, P.dark ? .16 : .2)); R.setProperty('--u2c3', hex(P.ink, P.dark ? .07 : .06));
  };
  /* 分鏡舞台跟著風格（12/20 Richard 截圖：米色風格上課時舞台還是一大塊白）。
     根因：分鏡畫面是另一頁（mixa/engine.html，在 #sbOv 的 iframe 裡），它的 html、body、#stage 寫死 background:#fff，
     只有深色時才會被反相調暗；外面 #sbOv 底色其實已經跟著 App 變米色，只是被這塊白底整個蓋住。
     做法：有自訂風格（html[data-u2look]）時，讓舞台本身透明，露出 #sbOv 的風格底色；面板（白卡片）照舊，在米色上像一張張卡片。
     不改 sb.js／gen.js；換風格時 body 換一下 class，讓 mix-voice 原本的主題同步重新讀底色。 */
  /* 外層大白卡（.panel）也跟著風格（他 12/20 20:27 截圖）：淺色＝半透明白（米色上變成略淺的米色），深色＝反相前的淡黑（顯示成略亮的風格色）；
     小標題 .cap 原本用白底蓋住邊框線，半透明後蓋不住 → 改放在卡片上緣外面。 */
  const STG = 'html.u2t,html.u2t body,html.u2t #stage{background:transparent!important}' +
    'html.u2t .panel{background:rgba(255,255,255,.42)!important;border-color:rgba(70,55,30,.13)!important;box-shadow:0 1px 2px rgba(40,30,10,.04),0 10px 28px rgba(40,30,10,.05)!important}' +
    'html.u2t.dk .panel{background:rgba(0,0,0,.06)!important}' +
    'html.u2t .panel .cap{background:transparent!important;top:-25px!important;left:6px!important;padding:0!important}html.u2t #title{right:32px!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis}html.u2t #title:has(~.panel:not([data-dead])>.cap:not(:empty)):after{opacity:0!important}';
  const stg = () => {
    const on = !!document.documentElement.dataset.u2look;
    document.querySelectorAll('iframe[src*="engine.html"]').forEach(f => {
      try {
        const d = f.contentDocument; if (!d || !d.documentElement) return;
        if (!d.getElementById('u2stg')) { const st = d.createElement('style'); st.id = 'u2stg'; st.textContent = STG; (d.head || d.documentElement).appendChild(st); }
        d.documentElement.classList.toggle('u2t', on);
      } catch (e) {}
    });
  };
  const look0 = window.__ntLook;
  window.__ntLook = P => { look0(P); stg(); try { document.body.classList.toggle('u2lkT'); } catch (e) {} };
  setInterval(stg, 1000);

  /* 麥克風有時候整排不見（12/20 Richard 平板截圖）：
     根因：畫面變矮（平板跳出鍵盤、分割畫面、轉向）高度 <560px 時切成手機排版 v15m，語音鍵 #vbtn 被搬進手機的輸入列 #v15kb；
     變回平板排版時，原本只在「#vbtn 剛好在 #v15bar 底下」才搬回 #dock，但它其實在 #v15kb 裡（#v15bar 的子層）→ 留在已隱藏的手機列裡，
     平板上整個語音鍵消失，旁邊靠它定位的小鍵盤、麥克風選單也跟著跑掉。
     做法：只要不是手機排版、#vbtn 不在 #dock，就放回 #dock 最前面（原本的位置）。 */
  const vbHome = () => {
    const v = document.getElementById('vbtn'), d = document.getElementById('dock');
    if (!v || !d || document.body.classList.contains('v15m') || v.parentNode === d) return;
    d.prepend(v); try { dispatchEvent(new Event('resize')); } catch (e) {}
  };
  new MutationObserver(vbHome).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => setTimeout(vbHome, 60));
  setInterval(vbHome, 1500);

  /* 主題選單貼在左欄「主題」鍵旁邊：原本用 bottom 固定在畫面下半（是給一長串舊主題排的），現在只剩深色／淺色，會離按鈕很遠 */
  const thPos = () => {
    const th = document.getElementById('themes');
    if (!th || th.__u2) return;
    th.__u2 = 1;
    new MutationObserver(() => {
      if (!document.body.classList.contains('ui2') || !th.classList.contains('show')) return;
      const t = [...document.querySelectorAll('#rail button')].find(b => b.title === '主題');
      const r = t && t.getBoundingClientRect();
      if (!r || !r.width) return;
      const h = th.offsetHeight || 120;
      th.style.setProperty('bottom', 'auto', 'important');
      th.style.setProperty('top', Math.round(Math.max(12, Math.min(innerHeight - h - 12, r.top - 6))) + 'px', 'important');
    }).observe(th, { attributes: true, attributeFilter: ['class'] });
  };
  thPos();
  setTimeout(thPos, 1500);

  /* 首頁（還沒開始上課）只留用得到的：「做成影片」與筆色在首頁沒有東西可用 → 收起，開始上課才淡入 */
  const homeCss = document.createElement('style');
  homeCss.id = 'ui2Home';
  homeCss.textContent = [
    'body.ui2 #mxVidBtn{transition:opacity .28s ' + EZ + ',transform .28s ' + EZ + '}',
    /* 手機「科目與設定」遮罩：淺色時 28% 黑太髒，減到 16% */
    'body.ui2[data-theme=ntl] #v15scrim{background:rgba(0,0,0,.16)!important}',
    'body.ui2.u2home #mxVidBtn{opacity:0!important;transform:scale(.88)!important;pointer-events:none!important}',
    'body.ui2 #inkBar button[data-t=col]{transition:height .3s ' + EZ + ',opacity .2s,margin .3s ' + EZ + '}',
    'html body.ui2.u2home #inkBar button[data-t=col]{height:0!important;padding:0!important;border:0!important;opacity:0!important;margin-top:-6px!important;pointer-events:none!important;overflow:hidden}'
  ].join('\n');
  document.head.appendChild(homeCss);
  const home = () => {
    const i = document.getElementById('idle');
    const B = document.body.classList;
    const on = !!(i && !i.classList.contains('off') && i.getClientRects().length && !B.contains('live') && !B.contains('cvfree') && !document.documentElement.classList.contains('lnGo'));   /* lnGo＝一條線介面按下麥克風的那一刻（app/flow.js） */
    if (document.body.classList.contains('u2home') !== on) document.body.classList.toggle('u2home', on);
  };
  home(); window.__u2home = home;
  setInterval(home, 700);
  new MutationObserver(home).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* 畫板大小變了（例如直向平板進並排，學習頁從 1280 高變 640 高）時，分鏡畫面（#sbOv）是照 resize 當下的 #board 量的，
     畫板晚一步才縮 → 分鏡停在舊高度、蓋到語音鍵。畫板尺寸一變就再發一次 resize，讓分鏡照新的畫板重新擺 */
  const bdWatch = () => {
    const bd = document.getElementById('board');
    if (!bd || bd.__u2ro || !window.ResizeObserver) return;
    bd.__u2ro = 1;
    let lk = '', t = 0;
    new ResizeObserver(() => {
      const r = bd.getBoundingClientRect(), k = Math.round(r.width) + 'x' + Math.round(r.height);
      if (k === lk) return;
      lk = k; clearTimeout(t);
      t = setTimeout(() => { try { dispatchEvent(new Event('resize')); } catch (e) {} }, 120);
    }).observe(bd);
  };
  bdWatch();
  setTimeout(bdWatch, 2000);

  /* 12/21 他：手機＋選單「非常卡」。根因：V15.morph 用一個影子殼動 left/top/width/height/border-radius（每一格都重排版＋重畫 40px 陰影，
     全在主執行緒），內容又等到 45% 才淡入 → 手機上掉格、先看到空殼再跳出字。改成只動 transform＋opacity（交給顯示卡合成，主執行緒忙也不掉格）：
     面板本身從按鈕的位置縮放長出來，收起反過來縮回按鈕。收起時面板已經被藏起（display:none）就沿用舊的影子殼。 */
  const fastMorph = () => {
    const V = window.__v15;
    if (!V || !V.morph || V.morph.__u2) return !!(V && V.morph && V.morph.__u2);
    const orig = V.morph;
    const fm = (el, src, open) => {
      try {
        if (window.__ntFluid && el && el.id === 'agMenu') return;   /* 正式版：＋選單和其他選單一樣交給 app/fluid.js，兩套一起動會互搶 */
        if (RM) return orig(el, src, open);
        if (!V.mob || !el || !src || document.documentElement.classList.contains('v15vt') || performance.now() < (V._vtHold || 0)) return;
        if (!open && getComputedStyle(el).display === 'none') return orig(el, src, open);
        (el.__v15m || []).forEach(x => { try { x.cancel(); } catch (e) {} });
        if (el.__v15g) { el.__v15g.remove(); el.__v15g = null; }
        const a = el.getBoundingClientRect(), b = src.getBoundingClientRect();
        if (a.width < 8 || b.width < 4) return;
        const ox = b.left + b.width / 2 - a.left, oy = b.top + b.height / 2 - a.top;
        const cx = Math.max(0, Math.min(a.width, ox)), cy = Math.max(0, Math.min(a.height, oy));
        const dx = (ox - cx) * 0.6, dy = (oy - cy) * 0.6, o = cx + 'px ' + cy + 'px';
        const shut = { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5)', opacity: 0, transformOrigin: o };
        const full = { transform: 'none', opacity: 1, transformOrigin: o };
        const an = open
          ? el.animate([shut, { opacity: 1, offset: 0.3 }, full], { duration: 340, easing: 'cubic-bezier(.2,1.08,.36,1)' })
          : el.animate([full, shut], { duration: 200, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
        el.__v15m = [an];
        if (!open) setTimeout(() => { if ((el.__v15m || [])[0] === an && getComputedStyle(el).display === 'none') { try { an.cancel(); } catch (e) {} } }, 700);
      } catch (e) {}
    };
    fm.__u2 = 1; V.morph = fm;
    return true;
  };
  if (!fastMorph()) { let n = 0; const iv = setInterval(() => { if (fastMorph() || ++n > 40) clearInterval(iv); }, 250); }

  if (RM) return;
  /* 換深色／淺色：App 本來就用 View Transition 換主題，這裡只告訴它從按的位置畫圓擴散 */
  addEventListener('pointerdown', e => {
    const t = e.target.closest && e.target.closest('button');
    const tx = t && (t.textContent || '').trim();
    if (tx !== '深色' && tx !== '淺色') return;
    const H = document.documentElement, R = H.style;
    R.setProperty('--u2x', e.clientX + 'px');
    R.setProperty('--u2y', e.clientY + 'px');
    R.setProperty('--u2r', Math.hypot(Math.max(e.clientX, innerWidth - e.clientX), Math.max(e.clientY, innerHeight - e.clientY)) + 'px');
    H.classList.add('u2wipe');
    clearTimeout(H.__u2w);
    H.__u2w = setTimeout(() => H.classList.remove('u2wipe'), 1500);
  }, true);
})();
