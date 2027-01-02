/* 設定（12/22 Richard：一使用就知道怎麼用）：以前所有項目排成一條很長的捲動清單，要的東西很難找。
   現在左邊（手機在上面）是有圖示的分類，一次只看一類；每個開關下面一行說明直接看得到。
   只加分類，項目還是各功能自己放進 #settings 的原本那幾塊（id、儲存方式都沒變）；晚一點才放進來的也會自動歸類。 */
(() => {
  const s = document.getElementById('settings'); if (!s || !window.__ntLine) return;
  const I = d => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const SEC = [
    ['teach', '教學', '.mxTeachBlk,.mxTiBlk', '<path d="M3 8.5 12 4l9 4.5-9 4.5z"/><path d="M7 11v5c2.8 2 7.2 2 10 0v-5M21 8.5V14"/>'],
    ['mic', '麥克風', '.mxMicBlk', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'],
    ['gest', '筆記操作', '.ntGestBlk', '<path d="M8 13V6.5a1.8 1.8 0 0 1 3.6 0V11M11.600 10.500V5a1.800 1.800 0 0 1 3.600 0v6M15.200 11V7a1.800 1.800 0 0 1 3.600 0v7a6.500 6.500 0 0 1-12 3.500L4 13.200a1.700 1.700 0 0 1 2.800-1.900L8 13"/>'],
    ['me', '學習檔案', '.mxLpBlk', '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5"/>'],
    ['rec', '紀錄與雲端', '.mxRecBlk,.mxCloudBlk', '<path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10.2 4 4 0 0 1 17.5 18z"/>'],
    ['acc', '帳號', '.ntSrvInfo', '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>'],
    ['adv', '進階', '#u2Adv', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>']
  ];
  const css = document.createElement('style'); css.id = 'lnSetCss'; if (parent !== window) document.documentElement.classList.add('lnFr'); const S = 'html.ln body.ui2.ui2 #settings.lnSec';
  css.textContent = `
  ${S}{box-sizing:border-box!important;--snW:min(820px,calc(100vw - 32px));width:var(--snW)!important;max-width:none!important;--snH:min(640px,calc(100dvh - 48px));--snP:22px;--snX:26px;height:var(--snH)!important;max-height:none!important;padding:var(--snP) var(--snX) 0!important;overflow-y:auto;scrollbar-width:none}
  ${S}:is(.show,.lnBye){display:grid!important;grid-template-columns:184px minmax(0,1fr);grid-template-rows:repeat(29,auto) 1fr auto;column-gap:28px}
  /* 標題和分類整個不動，只有內容在捲。sticky 的 top 要等於它原本離頂端的距離（不含 padding），寫 0 的話選單會先往上滑、疊到標題上。
     內容捲到頂端時由 .lnSnC 蓋住：兩張和面板一樣大、一樣底的布，只露出最上面 --snC 高、下緣柔掉；第一張是實色，第二張照抄面板的底、細框和特色（inherit），所以每種外觀都接得起來 */
  ${S}>*{grid-column:2;animation:none!important}${S}>h2{grid-column:1;grid-row:1;align-self:start;position:sticky;top:4px;z-index:2;margin:4px 0 14px 12px!important;font-size:22px!important}
  ${S}>.lnSnC{--snC:14px;grid-column:1!important;grid-row:1/span 30;align-self:start;justify-self:start;width:var(--snW)!important;max-width:none!important;flex:none;box-sizing:border-box;position:sticky;top:calc(-1*var(--snP));z-index:1;height:var(--snH);margin:calc(-1*var(--snP)) calc(-1*var(--snX)) calc(var(--snP) - var(--snH))!important;padding:0!important;border:0!important;border-radius:inherit;pointer-events:none;-webkit-mask:linear-gradient(#000 var(--snC),transparent calc(var(--snC) + 12px));mask:linear-gradient(#000 var(--snC),transparent calc(var(--snC) + 12px));background:var(--gdPanF,var(--pane))}
  ${S}>.lnSnC+.lnSnC{background:inherit;box-shadow:inherit;corner-shape:inherit}
  ${S}>[data-off]{display:none!important}
  ${S}>:is(.mxTeachBlk,.mxTiBlk,.mxLpBlk,.mxRecBlk,.mxCloudBlk,.mxMicBlk,.ntSrvInfo,.ntGestBlk,#u2Adv){border:0!important;padding:0!important;margin:0 0 26px!important;font-size:15px!important}
  ${S}>:is(.mxTeachBlk,.mxLpBlk,.mxRecBlk,.mxMicBlk,.ntSrvInfo,.ntGestBlk,#u2Adv){margin-top:8px!important}
  ${S}>div>b{font-size:17px!important;margin-bottom:10px!important}
  ${S} :is(.mxTeachBlk,.mxTiBlk,.mxMicBlk,.mxRecBlk,.mxCloudBlk,.mxLpBlk,#lnOut) label{gap:14px!important;font-size:15px!important;margin:0!important;padding:11px 0!important;align-items:center!important;min-height:52px;box-sizing:border-box;color:inherit!important}
  ${S} label:has(>input[type=checkbox]){flex-direction:row-reverse;justify-content:space-between}
  ${S} label>span{flex:1}${S} label small:not([class]):not([id]){max-height:none!important;opacity:.74!important;color:var(--gdInk,var(--ink))!important;transform:none!important;margin-top:3px!important;font-size:13px!important;line-height:1.5}
  ${S} .mxTeachBlk .mxFast{border-top:1px solid var(--gdFl,rgba(127,127,127,.25))!important}
  ${S} #lnOut button{min-height:44px!important;padding:0 18px!important;border-radius:22px!important;font-size:15px!important}${S} #u2Adv>summary{display:none!important}${S} #u2Adv>label:not(:has(input)){display:block;margin:18px 0 6px!important;font-size:15px;font-weight:600}
  ${S} :is(.mxLpBlk,.mxRecBlk,.mxCloudBlk,.ntSrvInfo) button,${S} .mxMicRow button{min-height:44px!important;padding:0 18px!important;border-radius:22px!important;font-size:15px!important;margin-top:8px!important;display:inline-flex!important;align-items:center;justify-content:center}
  ${S} .mxLpBlk>span{display:block;margin-top:14px;font-size:13px;font-weight:600}
  /* 還沒上過課：學習檔案是空的，不攤開一排空白輸入框 */
  ${S} .mxLpBlk.lpNew>:is(textarea,select,span,[data-k=skills]),${S} .mxLpBlk.lpNew>.row>button:not([data-a=imp],.lpMe),${S} .mxLpBlk:not(.lpNew)>.row>.lpMe,${S} .mxLpBlk:not(.lpNew)>.lpHi{display:none!important}
  ${S} .lpHi{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:22px 12px 14px}${S} .lpHi svg{width:132px;height:84px}${S} .lpHi .g{stroke:var(--gdLn,currentColor)}${S} .lpHi p{margin:0;max-width:22em;font-size:15px;line-height:1.6;text-wrap:balance}${S} .mxLpBlk.lpNew>.row{justify-content:center;gap:10px;margin:0 0 22px}${S} .mxLpBlk>span:has(+[data-k=skills]:empty){display:none}${S} .mxLpBlk.lpNew>.row>button{flex:0 0 auto!important}
  ${S} .ntSrvInfo span{display:block;margin-bottom:6px;line-height:1.6}${S} .ntSrvInfo button{margin:0 10px 0 0!important}
  ${S} .ntSrvInfo .who{display:flex;align-items:center;gap:16px;margin:6px 0 22px}${S} .ntSrvInfo .who i{flex:none;width:56px;height:56px;border-radius:28px;display:grid;place-items:center;font-weight:600;font-size:22px;line-height:1;font-style:normal;text-transform:uppercase;background:var(--gdM,var(--ink));color:var(--gdOn,var(--pane));box-shadow:var(--gdMs,none)}${S} .ntSrvInfo .who span{margin:0;font-size:13px;opacity:.72}${S} .ntSrvInfo .who b{display:block;font-size:17px;font-weight:600;margin:0 0 2px;overflow-wrap:anywhere}${S} .ntSrvInfo>span{display:none}
  ${S} #lnOut label{display:flex!important}
  ${S}>.row:has(#sclose){position:sticky!important;bottom:0!important;grid-row:31;grid-column:1/-1!important;box-shadow:none!important;margin:0 -26px!important;padding:36px 26px 20px!important;justify-content:flex-end;gap:10px;background:linear-gradient(180deg,transparent,var(--gdPanF,rgb(252,251,248)) 34%)!important;z-index:2}
  html.gdK.ln body.ui2.ui2 #settings.lnSec>.row:has(#sclose){background:linear-gradient(180deg,transparent,var(--gdPanF) 34%)!important}html.ln:not(.gd) body.ui2.ui2 #settings.lnSec>.row:has(#sclose){background:var(--pane)!important}
  ${S}>.row>:is(#sclose,#ssave){flex:0 0 auto!important;min-width:112px;min-height:46px;border-radius:23px!important}
  ${S}:not(.dirty):not([data-sec=adv]) #ssave{display:none!important}
  #lnSetNav{grid-column:1!important;grid-row:1/span 30;align-self:start;position:sticky;top:58px;z-index:2;margin-top:58px;display:flex;flex-direction:column;gap:4px}
  html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{all:unset;box-sizing:border-box;display:flex!important;align-items:center;gap:12px;height:46px;padding:0 14px!important;border-radius:16px!important;font-size:15px;font-weight:500;white-space:nowrap;cursor:pointer;background:none!important;box-shadow:none!important;color:inherit!important;opacity:.7;-webkit-tap-highlight-color:transparent;transition:opacity .2s,background-color .2s,scale .15s}
html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button.on{opacity:1;font-weight:600;background:var(--gdF,rgba(127,127,127,.14))!important;box-shadow:none!important}#lnSetNav button.on svg{color:var(--gdLn,currentColor)}
  html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:-2px}
  /* 矮的畫面（手機橫拿、視窗拉矮）：每一類都要看得到；選單在頁尾那條的上面，兩顆鍵在右邊不會碰到 */
  @media(min-width:701px) and (max-height:560px){${S}{--snH:calc(100dvh - 16px);--snP:14px;top:8px!important;bottom:auto!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important}${S.replace('html.ln', 'html.ln.lnFr')}{--snH:calc(100dvh - 72px);top:64px!important}#lnSetNav{margin-top:44px;top:44px;gap:0;z-index:3}html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{height:min(44px,calc((100dvh - 84px)/7))}html.ln.lnFr body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{height:min(44px,calc((100dvh - 144px)/7))}}
  html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR{position:relative;display:flex;align-items:center;gap:6px;min-height:64px;box-sizing:border-box;padding:10px 6px 10px 12px;border-radius:18px}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .t{flex:1;min-width:0}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .t b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .op{position:absolute!important;inset:0;width:auto!important;height:auto!important;max-width:none!important;margin:0!important;padding:0!important;border-radius:18px!important;background:none!important;box-shadow:none!important}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .op:active{background:var(--gdF,rgba(127,127,127,.12))!important}
  html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .ic{position:relative;z-index:1;flex:none;display:grid;place-items:center;min-width:44px!important;width:44px;height:44px;padding:0!important;border-radius:22px!important}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .ic:not(.sure){background:none!important;box-shadow:none!important;opacity:.72}html.ln body.ui2.ui2 #clov#clov #clovB .it.lnR .ic.sure{width:auto;padding:0 14px!important;color:#fff!important;background:#b4432f!important;font-size:13px}
  @media(max-width:700px){${S.replace('html.ln', 'html.ln.lnFr')}:is(.show,.lnBye){top:70px!important;bottom:auto!important;--snH:min(720px,calc(100dvh - 82px));margin:0!important;translate:none!important}}   /* 有左上切換列時（平板分割畫面），標題要讓開 */
  @media(min-width:701px) and (min-height:561px) and (max-height:780px){${S.replace('html.ln', 'html.ln.lnFr')}{--snH:min(640px,calc(100dvh - 82px));top:calc(50% + 29px)!important;left:50%!important;transform:translate(-50%,-50%)!important}}   /* 直拿並排：畫面寬但矮，一樣要讓開 */
  html.ln body:has(#settings.show,#clov.show) :is(#lnSay#lnSay,#lnMo#lnMo,#lnRc#lnRc){opacity:0!important;visibility:hidden!important;pointer-events:none!important}   /* 設定、課堂重點開著時，上課的小按鍵不要浮在上面 */
  @media(max-width:700px){${S}{--snH:min(720px,calc(100dvh - 40px));--snP:18px;--snX:18px}${S}>.lnSnC{--snC:100px;width:calc(100% + 36px)!important}${S}{left:8px!important;right:8px!important;width:auto!important}${S}:is(.show,.lnBye){display:flex!important;flex-direction:column;align-items:stretch}${S}>*{flex:none}${S}>h2{margin:0 0 10px!important;font-size:22px!important}${S}>.row:has(#sclose){margin:auto -18px 0!important;padding:36px 18px 20px!important}
    #lnSetNav{position:sticky;top:45px;flex-direction:row;overflow-x:auto;scrollbar-width:none;margin:0 -18px 14px;padding:4px 18px;box-sizing:border-box;width:calc(100% + 36px)!important;max-width:none!important;min-width:0;align-self:flex-start;-webkit-mask:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 34px),transparent);mask:linear-gradient(90deg,transparent,#000 18px,#000 calc(100% - 34px),transparent)}${S}>h2{top:0}html.ln body.ui2.ui2 #settings.lnSec #lnSetNav#lnSetNav button{flex:none;height:42px;gap:8px;padding:0 14px!important}}`;
  document.head.append(css);
  const nav = document.createElement('div'); nav.id = 'lnSetNav'; nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', '設定分類'); let cur = 'teach';
  SEC.forEach(([k, n, , d]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'tab'); b.innerHTML = I(d) + '<span>' + n + '</span>'; b.onclick = e => { e.stopPropagation(); go(k, true); }; nav.append(b); });
  /* 外框左上角原本的「⋯」（老師聲音走哪個音量）搬到這裡，左上就只剩切換；按的還是外框那幾顆 */
  const outer = () => { let d = null; try { d = parent !== window && parent.document.getElementById('bAudio') && parent.document; } catch (e) {} const a = s.querySelector('#u2Adv'); if (!d || !a || a.querySelector('#lnOut')) return;
    const w = document.createElement('div'); w.id = 'lnOut'; w.innerHTML = '<label><input type="checkbox"><span>老師聲音走媒體音量<small>像看影片一樣用一般音量；外放時老師被自己的聲音打斷，就關掉改走通話音量</small></span></label>';
    const on = () => { try { return localStorage.getItem('nt_media_audio') !== '0'; } catch (e) { return true; } }, i = w.querySelector('input'); i.checked = on(); i.onchange = () => d.getElementById('bAudio').click(); a.querySelector('summary').after(w); };
  /* 帳號：一眼看到是誰登入；「金鑰放在伺服器」這種話學生用不到，不顯示 */
  const who = () => { const a = s.querySelector('.ntSrvInfo'), t = a && a.querySelector(':scope > span'); if (!t || a.querySelector('.who')) return; const m = (t.textContent.match(/已登入：([^。]*)/) || [])[1]; if (m == null) return; const w = document.createElement('div'), i = document.createElement('i'), d = document.createElement('div'), b = document.createElement('b'), n = document.createElement('span'); w.className = 'who'; i.textContent = (m || 'N')[0]; b.textContent = m || '已登入'; n.textContent = m ? '已登入' : '這台裝置'; d.append(b, n); w.append(i, d); a.prepend(w); };
  /* 學習檔案還是空的（沒寫過、沒有科目、沒有 skill）：放一張圖一句話；想自己寫的按一下，原本的欄位全部出來 */
  const lp = () => { const b = s.querySelector('.mxLpBlk'); if (!b) return; const q = k => b.querySelector('[data-k=' + k + ']'), p = q('profile'), t = q('stext'), j = q('subj'), k = q('skills'); if (!p || !j || !k) return;
    if (!b.querySelector('.lpHi')) { const h = document.createElement('div'); h.className = 'lpHi'; h.innerHTML = '<svg aria-hidden="true" viewBox="0 0 132 84" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="36" cy="28" r="12"/><path d="M14 68c2-15 11-22 22-22s20 7 22 22"/><path class="g" d="M70 60c8 0 8-14 16-14s8-14 16-14 8-14 16-14"/><circle class="g" cx="118" cy="18" r="3.5"/></svg><p>上完第一堂，老師就會記住你會什麼、常錯在哪。</p>'; const me = document.createElement('button'), rw = b.querySelector(':scope>.row'); me.type = 'button'; me.className = 'lpMe'; me.textContent = '我先自己寫'; (rw || h).prepend(me); if (!rw) h.append(me); me.onclick = e => { e.stopPropagation(); b.dataset.lpOpen = 1; lp(); p.focus({ preventScroll: true }); }; p.previousElementSibling.before(h); }
    b.classList.toggle('lpNew', !b.dataset.lpOpen && !p.value.trim() && !(t && t.value.trim()) && none()); };
  const none = () => { try { const d = window.__mixLearner.data(); return !String(d.profile || '').trim() && !Object.keys(d.subjects || {}).length && !(d.skills || []).length; } catch (e) { return false; } };   /* 讀不到就照原本全部顯示 */
  /* 截圖就看得出這台跑哪一版、玻璃有沒有被換成靜態的。版本只有 App 有（webver.json 是打包時放的），網頁版一律是最新的 */
  let ver = ''; if (/NotesApp|NoteThings/.test(navigator.userAgent)) fetch('webver.json').then(r => r.json()).then(j => { const d = new Date(j.t * 1000), p = v => String(v).padStart(2, '0'); if (j.t) ver = d.getMonth() + 1 + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }).catch(() => {});
  const glass = () => { let q = null, off = false; try { q = localStorage.getItem('nt_lqS'); off = localStorage.getItem('nt_glass') === '0'; } catch (e) {} return '玻璃' + (off ? '關閉' : window.__ntPace.cheap || +(q || 0) > Date.now() ? '靜態' : '完整'); };
  /* 量順暢度：玻璃在動的時候每秒幾格，是平常用的時候記下來的（glass.js） */
  const pace = a => { if (!window.__ntPace) return; let w = a.querySelector('#lnPace'); if (!w) { w = document.createElement('div'); w.id = 'lnPace'; w.style.cssText = 'display:flex;align-items:center;gap:14px;min-height:52px;font-size:15px'; w.innerHTML = '<span style="flex:1">順暢度<em style="display:block;font-style:normal;margin-top:3px;font-size:13px;line-height:1.5;opacity:.74;white-space:pre-line"></em></span><button type="button" style="min-height:44px;padding:0 18px;border-radius:22px;font-size:15px">重新量</button>'; a.append(w);
      w.querySelector('button').onclick = e => { e.stopPropagation(); try { ['nt_pace_learn', 'nt_pace_notes2', 'nt_lqS'].forEach(k => localStorage.removeItem(k)); } catch (e) {} pace(a); }; }
    const g = k => { try { const v = localStorage.getItem('nt_pace_' + k); return v && v.split(','); } catch (e) { return null; } }, t = [['learn', '學習'], ['notes2', '筆記']].map(([k, n]) => { const v = g(k); return v ? n + '每秒 ' + v[0] + ' 格' : ''; }).filter(Boolean).join('，'), m = w.querySelector('em'), x = (t || '捲一捲筆記、按幾次麥克風，再回來看') + '\n' + glass() + (ver ? '，版本 ' + ver : '') + (window.__ntHS ? '，Haiku 測試版' : ''); if (m.textContent !== x) m.textContent = x; };
  const of = e => (SEC.find(x => e.matches(x[2])) || [])[0];
  const set = (e, off) => { if (e.hasAttribute('data-off') !== off) e.toggleAttribute('data-off', off); };
  function sort() {
    if (!s.querySelector('#u2Adv')) return;   /* 「進階」還沒收好以前先不分類，不然會有項目找不到家 */
    if (!nav.parentElement) { s.querySelector('h2').after(nav); s.classList.add('lnSec'); s.prepend(...[0, 1].map(() => { const c = document.createElement('div'); c.className = 'lnSnC'; c.setAttribute('aria-hidden', 'true'); return c; })); }
    /* 頁面載入慢的時候，ui2.js 收「進階」會早於別的功能放進來，把它們一起收走：這裡搬回最外層 */
    const a = s.querySelector('#u2Adv'); SEC.forEach(x => x[0] !== 'adv' && a.querySelectorAll(x[2]).forEach(e => a.before(e)));
    [...s.children].forEach(e => { if (e === nav || e.tagName === 'H2' || e.className === 'lnSnC' || e.querySelector('#sclose')) return; const k = of(e) || 'adv'; set(e, k !== cur); });
    outer(); who(); lp(); pace(a); if (!a.open) a.open = true;
    [...nav.children].forEach(b => { const k = b.dataset.k, on = k === cur, has = [...s.children].some(e => e !== nav && of(e) === k); b.style.display = has ? '' : 'none'; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); s.dataset.sec = cur;
  }
  /* 換分類：舊的先淡掉再換新的進來，不是一格就整頁換掉 */
  let tg = 0; function go(k, move) {
    if (move && k === cur) return; const old = move && !matchMedia('(prefers-reduced-motion:reduce)').matches ? [...s.children].filter(e => e !== nav && !e.hasAttribute('data-off') && of(e)) : []; if (!old.length) return turn(k, move);
    const n = ++tg; [...nav.children].forEach(b => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    const L = old.map(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' })); setTimeout(() => { if (n === tg) turn(k, move); L.forEach(a => a.cancel()); }, 115);
  }
  function turn(k, move) { const sv = s.querySelector('#ssave'), h0 = sv && sv.offsetWidth; cur = k; sort(); if (move && sv && !h0 && sv.offsetWidth) sv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }); s.scrollTop = 0; if (move && !matchMedia('(prefers-reduced-motion:reduce)').matches) [...s.children].filter(e => e !== nav && !e.hasAttribute('data-off') && of(e)).forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })); const b = nav.querySelector('.on'); if (b && move) nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }
  s.addEventListener('change', e => { if (e.target.closest('#u2Adv') && e.target.id) s.classList.add('dirty'); });
  let show = false; new MutationObserver(m => { const o = s.classList.contains('show'); if (o !== show) { show = o; if (o) { tg++; cur = 'teach'; s.classList.remove('dirty'); sort(); s.scrollTop = 0; } } else if (m.some(x => x.type === 'childList')) sort(); }).observe(s, { attributes: true, attributeFilter: ['class'], childList: true });
  setTimeout(sort, 1600); setTimeout(sort, 4300);

  /* 課堂重點清單（12/25：手機一列塞三顆字鍵太擠，標題被擠成好幾行）：點整列就打開，下載和刪除改成小圖示；刪除要再按一次確認，圖示小容易誤按 */
  const SVG = d => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const list = document.getElementById('clovB');
  const tidy = () => list.querySelectorAll('.it:not(.lnR)').forEach(it => {
    const [o, d, x] = it.querySelectorAll('button'); if (!x) return; it.classList.add('lnR'); const t = it.querySelector('b').textContent;
    o.className = 'op'; o.textContent = ''; o.setAttribute('aria-label', '開啟：' + t); d.className = x.className = 'ic'; d.innerHTML = SVG('<path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19.5h14"/>'); d.setAttribute('aria-label', '下載：' + t);
    x.innerHTML = SVG('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 11v5M13.5 11v5"/>'); x.setAttribute('aria-label', '刪除：' + t); const del = x.onclick; let tm = 0;
    x.onclick = e => { e.stopPropagation(); if (x.classList.contains('sure')) return clearTimeout(tm), del.call(x, e); const h = x.innerHTML; x.classList.add('sure'); x.textContent = '確定刪除'; tm = setTimeout(() => { x.classList.remove('sure'); x.innerHTML = h; }, 3000); };
  });
  if (list) { new MutationObserver(tidy).observe(list, { childList: true }); tidy(); }
})();
