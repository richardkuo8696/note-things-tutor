/* 平板打字回答列（12/22）：跟白金／黑金同一套，鍵加大到手指好按；提示文字講現在該做什麼。
   根因：原本提示寫「點左側同樣的書籤」「按『打字』」，但書籤已經收起來、而且人已經在打字了；列上的鍵只有 24～30px。
   只改外觀和提示字，送話、選項、拖動都是原本 #qPanel 的。 */
(() => {
  if (!window.__ntLine) return; const P = 'html.ln body.ui2.ui2.quiet #qPanel#qPanel', $ = i => document.getElementById(i), B = document.body;
  const css = document.createElement('style'); css.id = 'lnTypeCss'; css.textContent = `
  html.ln .mxVoice>i{display:none!important}   /* 麥克風上那顆小鍵盤看不懂，還凸出框外 */
  ${P}{gap:8px;padding:8px 12px 12px;border-radius:28px;width:min(720px,calc(100vw - 32px))}html.gd body.ui2.ui2.quiet #qPanel#qPanel{background:var(--gdPan)!important;-webkit-backdrop-filter:var(--gdPanB)!important;backdrop-filter:var(--gdPanB)!important;border:0!important;box-shadow:var(--gdPanS)!important;contain:layout}
  ${P} #qHead{height:44px;gap:4px;font-size:15px;letter-spacing:0}${P} #qT{padding-left:6px;color:var(--gdInk,var(--ink));font-weight:500}
  ${P} #qHead button:not(.mxVoice){height:40px;min-width:40px;border-radius:20px;font-size:15px;padding:0 12px}${P} #qHead button.ic{width:40px;padding:0}${P} #qHead #qGrip{width:36px;min-width:36px;margin:0;opacity:.5}
  /* 選了打字，輸入框就一直在；老師問完，幾個可以點的回答放在它上面（原本兩個只能看一個，每回合都要再按一次「打字」） */
  ${P} :is(#qKb,#qBack){display:none!important}${P} #qRow{display:flex!important;animation:none}${P}.typing #qOpts:not(:empty){display:flex!important}${P} #qOpts:empty{display:none!important}
  /* 鍵盤彈出、畫面剩一半：打字列收成一排，把高度讓給圖 */
  @media(max-height:560px){${P}{display:grid!important;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:6px 10px;padding:8px 10px}${P} #qOpts{grid-column:1/-1;grid-row:1}${P} #qHead{grid-row:2;cursor:default}${P} #qHead>:not(.mxVoice){display:none!important}${P} #qRow{grid-row:2;margin:0}html.ln body.quiet.quiet.qmin #qPanel#qPanel{display:none!important}}
  /* 靜音時老師的話：完整的句子放在一張小卡上，留到老師講下一段，不再切掉後半、不再五秒就消失 */
  html.ln body.v15mute #v15mcap#v15mcap{display:block!important;-webkit-line-clamp:none;overflow:hidden;box-sizing:border-box;width:max-content;max-width:min(640px,calc(100vw - 32px));bottom:var(--lnCapB,120px)!important;padding:14px 22px;border-radius:24px;text-align:left;font-size:17px;line-height:1.6;background:var(--gdPan,var(--pane));color:var(--gdInk,var(--ink));box-shadow:var(--gdPanS,0 10px 30px -10px rgba(0,0,0,.3));scale:.97;transition:opacity .25s ease,scale .3s cubic-bezier(.2,.9,.25,1),bottom .3s cubic-bezier(.2,.9,.25,1)}
  html.ln body.v15mute #v15mcap#v15mcap.on{opacity:1!important;scale:1}html.ln body.v15mute:has(#v15mcap.on) :is(#lnRc,#nttBtn){opacity:0!important;pointer-events:none!important}
  html.ln body.v15mute.v15m:not(.v15land) #v15mcap#v15mcap{padding:12px 18px;font-size:16px;line-height:1.55}
  /* 手機橫拿很矮：字幕收成最底下一條、最多兩行，不蓋到圖和題目 */
  html.ln body.v15mute.v15m.v15land #v15mcap#v15mcap{left:calc(50% - 38px);max-width:calc(100vw - 112px);padding:3px 14px;border-radius:16px;font-size:15px;line-height:1.4;max-height:48px}html.ln body.v15mute.v15m.v15land:has(#v15mcap.on) #lnRc{opacity:0!important}
  html.ln body.v15mute.lnCapX #v15mcap#v15mcap.on{opacity:0!important}   /* 小手機開著鍵盤：位置只夠放題目，字幕先收起來，鍵盤收掉再出現 */
  html.ln body.v15mute.v15m.v15land:not(.agnv) #v15mcap#v15mcap{bottom:max(4px,env(safe-area-inset-bottom,0px))!important}
  ${P} #qOpts{min-height:46px;gap:8px}${P}:not([data-st=live]) #qOpts{max-height:104px}${P} #qOpts button{height:44px;padding:0 18px;border-radius:22px;font-size:15px}
  ${P} #qRow{gap:8px}${P} #qRow button{min-width:44px;height:48px}${P} #qIn{height:48px;border-radius:24px;padding:0 20px;font-size:16px}${P} #qSend{height:48px;border-radius:24px;padding:0 24px}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qOpts button{background:var(--gdP);border:0;color:var(--gdInk);box-shadow:var(--gdPs)}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qIn{background:var(--gdF);border:1px solid var(--gdFl);color:var(--gdInk)}html.gd body.ui2.ui2.quiet #qPanel#qPanel #qIn:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px color-mix(in srgb,var(--gdLn) 20%,transparent)}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qSend{background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  ${P} #qHead .mxVoice{width:40px!important;height:40px!important;margin:0!important;padding:0!important;display:grid!important;place-items:center!important;border-radius:50%!important}${P} #qHead .mxVoice>svg{width:20px;height:20px;margin:0}${P} #qHead .mxVoice i{display:none!important}
  html.gd body.ui2.ui2.quiet #qMini#qMini{height:48px;border-radius:24px;padding:0 20px;background:var(--gdP);color:var(--gdInk);border:0;box-shadow:var(--gdPs)}`;
  document.head.append(css);
  /* 提示文字：換成現在真的能做的事 */
  const fix = () => { const t = $('qT'), p = $('qPanel'); if (!t || !p) return; const live = (() => { try { return !!(window.__qlive() || {}).want; } catch (e) { return false; } })(), ty = p.classList.contains('typing'); let s = t.dataset.raw || t.textContent;
    if (t.textContent !== t.dataset.now) s = t.dataset.raw = t.textContent;
    /* 老師在講的時候：標題、說明、輸入框以前三行都寫「打字告訴老師」，各說一件事就好 */
    const talk = [...(($('qOpts') || {}).children || [])].find(e => /^(老師)?講完會出現/.test(e.textContent)); if (talk && talk.textContent !== '講完會出現可以點的選項') talk.textContent = '講完會出現可以點的選項';
    const busy = /正在想|換一批|正在出/.test(s); const n = live ? (busy ? '正在想你可能的回答' : $('qOpts') && $('qOpts').querySelector('button') ? '點一個，或自己打' : talk ? '老師在講' : '打字告訴老師') : ty ? '今天想學什麼？' : s.replace(/點左側同樣的書籤，或打字/, '').replace(/今天想學什麼？按「打字」告訴老師，或點下面/, '今天想學什麼？').replace(live ? /^今天想學.*/ : /$^/, '想問什麼？'); if (t.textContent !== n) t.textContent = n; t.dataset.now = n; };
  /* 輸入框裡的字：還沒開始上課時沒有「回答」可言 */
  const want = () => { try { return !!(window.__qlive() || {}).want; } catch (e) { return false; } };
  const ph = () => { const s = document.querySelector('#qMini span'); if (s && /^點這裡(回答老師|打字)$/.test(s.textContent)) { const t = want() ? '點這裡回答老師' : '點這裡打字'; if (s.textContent !== t) s.textContent = t; }   /* 收起來的回答列：下課後沒有老師在等回答 */
    const i = $('qIn'); if (i) i.placeholder = !want() && B.classList.contains('u2home') ? '想學什麼都可以打在這裡' : '打字告訴老師，Enter 送出'; };
  /* 直接開始打字就會進輸入框，不用先點它 */
  addEventListener('keydown', e => { const i = $('qIn'); if (!i || !B.classList.contains('quiet') || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.key.length !== 1 || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName) || !i.getClientRects().length) return; i.focus(); }, true);
  /* 靜音字幕要佔自己的位置（12/25 Richard：手機的回應文字蓋住題目）。
     根因：字幕是浮在畫面上的一張卡，高度跟著字數變，但畫板不知道它在，圖和題目照樣排到底下；鍵盤彈出、橫拿打字時也一樣。
     現在畫板的高度扣掉字幕（和鍵盤）佔的部分，圖和題目自己往上排。同一段只會變高不會變矮，畫面不會一句一跳。 */
  const cap0 = () => { const V15 = window.__v15, c = $('v15mcap'); if (!V15 || !V15.mcap || !V15.botRes || !c || !window.__ntLine) return setTimeout(cap0, 800);
    let t = 0, last = '', mem = 0, res = 0; const has = k => B.classList.contains(k), mob = () => has('v15m'), land = () => has('v15land');
    const ime = () => parseFloat(B.style.getPropertyValue('--v15ime')) || 0, kb = () => { const k = $('v15kb'); return mob() && has('agnv') && k && k.offsetHeight ? k : null; };
    const at = () => { const q = $('qPanel'), k = kb(), r = land() && k ? k.offsetTop - 6 : !mob() && has('quiet') && q && q.offsetWidth ? q.getBoundingClientRect().top - 12 : (window.__ntLine.st().LY || innerHeight - 90) - (mob() ? 14 : has('quiet') ? 18 : 50); document.documentElement.style.setProperty('--lnCapB', Math.round(innerHeight - r) + 'px'); };
    /* 放得下幾個字：手機直拿最多五行，鍵盤開著最多兩行；一律從完整的句子開始 */
    const room = () => land() ? 88 : !mob() ? 110 : Math.floor((innerWidth - 68) / 16) * (ime() ? 2 : 5);
    const fill = () => { const n = room(), a = last.match(/[^。！？!?]+[。！？!?]*/g) || [last]; let o = ''; for (let i = a.length - 1; i >= 0 && (!o || (a[i] + o).length <= n); i--) o = a[i] + o; if (c.textContent !== o) c.textContent = o; at(); };
    V15.mcap = s => { s = String(s || '').trim(); if (!s) return; last = s; fill(); c.classList.add('on'); clearTimeout(t); t = setTimeout(() => c.classList.remove('on'), 9e4); };
    /* 畫板原本的下緣 base → 要讓出多少 */
    const need = base => { const on = has('v15mute') && (has('live') || c.classList.contains('on')), up = ime(), k = kb(); let top = up && k ? k.offsetTop - up : 1e9;
      if (on) { const s = getComputedStyle(c), lh = parseFloat(s.lineHeight) || 26, h = Math.max(c.classList.contains('on') ? c.offsetHeight : 0, (land() ? 2 : up ? 2 : 3) * lh + parseFloat(s.paddingTop) * 2); mem = up || land() ? h : Math.max(mem, h); const ct = innerHeight - (parseFloat(s.bottom) || 0) - up - mem, thin = !!up && ct - 10 - V15.ins.t - V15.topRes() - 6 < 230; B.classList.toggle('lnCapX', thin); if (!thin) top = Math.min(top, ct); } else { mem = 0; B.classList.remove('lnCapX'); const y = window.__ntSubs && window.__ntSubs.top(); if (y != null) return Math.max(0, Math.round(base - Math.min(y, top))); }   /* 上課字幕（subs.js）只有一行 */
      return top > 1e8 ? 0 : Math.max(0, Math.round(base - top + 10)); };
    const b0 = V15.botRes; V15.botRes = function () { const v = b0.apply(this, arguments) || 0; try { const i = V15.ins; return v + need(innerHeight - i.b - (innerWidth > innerHeight * 1.1 ? 12 : 110) - 4 - v); } catch (e) { return v; } };
    const s0 = V15.bs; V15.bs = function () { const v = s0.apply(this, arguments); if (v && v.br && v.H <= 200) { const i = V15.ins; v.H = Math.max(130, Math.round(innerHeight - i.t - i.b - (v.land ? 12 : 110) - 10 - v.tr - v.br)); } return v; };   /* 小手機開鍵盤、橫拿打字：原本最矮 200px，放不下就又疊在一起 */
    window.__v15bs = V15.bs; const w0 = window.__v15bs; window.__v15bs = function () { const v = w0 ? w0.apply(this, arguments) : null; return v || !res ? v : { W: Math.max(320, innerWidth - 170), H: Math.max(200, innerHeight - 234 - res) }; };   /* 平板：畫板原本固定留 170px 給下面 */
    setInterval(() => { const r = mob() ? 0 : need(innerHeight - 170); if (r !== res) { res = r; dispatchEvent(new Event('resize')); } }, 300);
    let up0 = 0; new MutationObserver(() => { if (ime() !== up0) { up0 = ime(); if (last) fill(); } if (c.classList.contains('on')) { if (!has('live') && !has('quiet')) c.classList.remove('on'); else at(); } }).observe(B, { attributes: true, attributeFilter: ['class', 'style'] }); addEventListener('resize', () => { if (last) fill(); at(); }); }; cap0();
  const go = () => { const t = $('qT'), p = $('qPanel'); if (!t || !p) return setTimeout(go, 600); const o = new MutationObserver(() => { fix(); ph(); }); o.observe(t, { childList: true }); if ($('qOpts')) o.observe($('qOpts'), { childList: true }); o.observe(p, { attributes: true, attributeFilter: ['class'] }); let bk = ''; new MutationObserver(() => { const k = B.classList.contains('live') + '' + B.classList.contains('qmin'); if (k !== bk) { bk = k; ph(); } }).observe(B, { attributes: true, attributeFilter: ['class'] }); fix(); ph(); }; go();
})();
