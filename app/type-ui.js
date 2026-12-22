/* 平板打字回答列（12/22）：跟白金／黑金同一套，鍵加大到手指好按；提示文字講現在該做什麼。
   根因：原本提示寫「點左側同樣的書籤」「按『打字』」，但書籤已經收起來、而且人已經在打字了；列上的鍵只有 24～30px。
   只改外觀和提示字，送話、選項、拖動都是原本 #qPanel 的。 */
(() => {
  if (!window.__ntLine) return; const P = 'html.ln body.ui2.ui2.quiet #qPanel#qPanel', $ = i => document.getElementById(i);
  const css = document.createElement('style'); css.id = 'lnTypeCss'; css.textContent = `
  ${P}{gap:8px;padding:8px 12px 12px;border-radius:28px;width:min(720px,calc(100vw - 32px))}html.gd body.ui2.ui2.quiet #qPanel#qPanel{background:var(--gdPan)!important;border:0!important;box-shadow:var(--gdPanS)!important;contain:layout}
  ${P} #qHead{height:44px;gap:4px;font-size:14px;letter-spacing:0}${P} #qT{padding-left:6px;color:var(--gdInk,var(--ink));font-weight:550}
  ${P} #qHead button:not(.mxVoice){height:40px;min-width:40px;border-radius:20px;font-size:14px;padding:0 12px}${P} #qHead button.ic{width:40px;padding:0}${P} #qHead #qGrip{width:36px;min-width:36px;margin:0;opacity:.5}
  ${P}.typing #qKb{display:none}
  ${P} #qOpts{min-height:46px;gap:8px}${P}:not([data-st=live]) #qOpts{max-height:104px}${P} #qOpts button{height:44px;padding:0 18px;border-radius:22px;font-size:15px}
  ${P} #qRow{gap:8px}${P} #qRow button{min-width:44px;height:48px}${P} #qIn{height:48px;border-radius:24px;padding:0 20px;font-size:16px}${P} #qSend{height:48px;border-radius:24px;padding:0 24px}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qOpts button{background:var(--gdP);border:0;color:var(--gdInk);box-shadow:var(--gdPs)}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qIn{background:var(--gdF);border:1px solid var(--gdFl);color:var(--gdInk)}html.gd body.ui2.ui2.quiet #qPanel#qPanel #qIn:focus{border-color:var(--gdLn);box-shadow:0 0 0 3px rgba(190,148,66,.2)}
  html.gd body.ui2.ui2.quiet #qPanel#qPanel #qSend{background:var(--gdM)!important;color:var(--gdOn)!important;border:0!important;box-shadow:var(--gdMs)!important}
  ${P} #qHead .mxVoice{width:40px!important;height:40px!important;margin:0!important;padding:0!important;display:grid!important;place-items:center!important;border-radius:50%!important}${P} #qHead .mxVoice>svg{width:20px;height:20px;margin:0}${P} #qHead .mxVoice i{display:none!important}
  html.gd body.ui2.ui2.quiet #qMini#qMini{height:48px;border-radius:24px;padding:0 20px;background:var(--gdP);color:var(--gdInk);border:0;box-shadow:var(--gdPs)}`;
  document.head.append(css);
  /* 提示文字：換成現在真的能做的事 */
  const fix = () => { const t = $('qT'), p = $('qPanel'); if (!t || !p) return; const live = (() => { try { return !!(window.__qlive() || {}).want; } catch (e) { return false; } })(), ty = p.classList.contains('typing'); let s = t.dataset.raw || t.textContent;
    if (t.textContent !== t.dataset.now) s = t.dataset.raw = t.textContent;
    const n = ty ? (live ? '打字告訴老師' : '今天想學什麼？') : s.replace(/點左側同樣的書籤，或打字/, '').replace(/今天想學什麼？按「打字」告訴老師，或點下面/, '今天想學什麼？').replace(live ? /^今天想學.*/ : /$^/, '想問什麼？'); if (t.textContent !== n) t.textContent = n; t.dataset.now = n; };
  /* 輸入框裡的字：還沒開始上課時沒有「回答」可言 */
  const ph = () => { const i = $('qIn'); if (i) i.placeholder = B.classList.contains('u2home') ? '想學什麼都可以打在這裡' : '打字告訴老師，Enter 送出'; };
  const go = () => { const t = $('qT'), p = $('qPanel'); if (!t || !p) return setTimeout(go, 600); const o = new MutationObserver(fix); o.observe(t, { childList: true }); o.observe(p, { attributes: true, attributeFilter: ['class'] }); fix(); }; go();
})();
