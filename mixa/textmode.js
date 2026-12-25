/* MIX A 文字輸入模式＋靜音鍵（Richard 12/20 14:2x 台灣，手機和平板都要）
   1. 「無語音模式」改名「文字輸入模式」：麥克風關掉，老師照樣出聲念、照樣畫。
      （老師不出聲的根因在 agent.js：手機開安靜模式時 NV() 為真 → 打字改走另一個不連語音的文字老師、play() 直接丟掉老師的聲音、
       還會主動把語音連線關掉。build.py 在 MIX A 把這三處拿掉，手機和平板都走同一個語音老師，只是不開麥克風。）
   2. 不再有右上角的開關：手機按「＋」→「打字」、平板按麥克風旁的小鍵盤，就進入文字輸入模式；按語音鍵就回到語音模式。
      文字輸入模式時，語音鍵（小麥克風）放在輸入處，角上亮一個小鍵盤表示現在是打字。設定裡可選「預設用文字輸入」。
   3. 靜音鍵：右上角一顆小喇叭（平板放在原本開關的位置）。靜音時老師不出聲，說的話改成字幕。
   狀態：文字輸入沿用 ntut_quiet（安靜模式那套），預設 mixa_ti_default，靜音 v15_mute。 */
(() => {
  const B = document.body, $ = id => document.getElementById(id);
  const DEF = 'mixa_ti_default';
  const LSg = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const quiet = () => B.classList.contains('quiet');
  const tog = () => $('qTog');
  const I = (d, w) => '<svg aria-hidden="true" width="' + (w || 18) + '" height="' + (w || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const MIC = I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
  const KB = I('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>', 11);
  const KBL = I('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>', 18);

  const st = document.createElement('style'); st.id = 'mxTextModeCss';
  st.textContent =
    /* 開關不見了，但留在原位（看不見、按不到），其他右上角元件照舊以它排位置 */
    'html body #qTog{visibility:hidden!important;pointer-events:none!important}' +
    'html body:not(.v15m) #qTog{width:36px!important;min-width:0!important;padding:0!important;overflow:hidden}' +
    /* 靜音鍵：手機原本就在右上（用量圓圈左邊），文字輸入模式也要看得到；平板放在原本開關的位置 */
    'body.v15m.agnv #v15mute{all:unset;box-sizing:border-box;position:fixed;z-index:9;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;' +
      'top:calc(var(--v15st,0px) + 14px);right:calc(var(--v15sr,0px) + 12px + 44px + 4px);color:var(--ink);opacity:.45;cursor:pointer;transition:opacity .2s,background .2s,scale .25s cubic-bezier(.2,.9,.3,1.3)}' +
    'body.v15mute.v15m.agnv #v15mute{opacity:.9;background:color-mix(in srgb,var(--ink) 8%,transparent)}' +
    'body:not(.v15m) #v15mute{all:unset;box-sizing:border-box;position:fixed;z-index:30;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;top:16px;right:20px;' +
      'background:var(--pane);color:var(--ink);border:1px solid var(--line);box-shadow:0 2px 10px rgba(0,0,0,.08);cursor:pointer;transition:background-color .2s,color .2s,scale .25s cubic-bezier(.2,.9,.3,1.3)}' +
    'body:not(.v15m) #v15mute:active{scale:.9}body.v15mute:not(.v15m) #v15mute{background:var(--ink);color:var(--pane);border-color:var(--ink)}' +
    /* 靜音字幕：文字輸入模式（手機）也顯示，放在輸入列上方 */
    'body.v15mute.agnv #v15mcap{display:-webkit-box;position:fixed;z-index:8;left:50%;translate:-50% calc(-1 * var(--v15ime,0px));width:min(560px,calc(100% - 48px));' +
      'bottom:calc(var(--v15sb,0px) + 12px + var(--v15kbh,64px) + 10px);text-align:center;font:14px/1.5 var(--ui,system-ui);color:var(--ink);opacity:0;transition:opacity .35s ease;pointer-events:none;' +
      '-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}body.v15mute.agnv #v15mcap.on{opacity:.75}' +
    /* 平板：麥克風左邊的小鍵盤（進入文字輸入模式） */
    '#mxKb{display:none}body:not(.v15m):not(.quiet) #mxKb{all:unset;box-sizing:border-box;position:fixed;z-index:20;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;' +
      'background:var(--pane);color:var(--ink);border:1px solid var(--line);box-shadow:0 2px 10px rgba(0,0,0,.08);cursor:pointer;transition:opacity .2s,scale .25s cubic-bezier(.2,.9,.3,1.3),background-color .2s}' +
    'body:not(.v15m):not(.quiet) #mxKb:active{scale:.9}body.ai #mxKb,body.live #mxKb{opacity:.5}' +
    /* 文字輸入模式的語音鍵：小麥克風，角上一個亮著的小鍵盤 */
    'html body .mxVoice{all:unset;box-sizing:border-box;position:relative;display:grid;place-items:center;flex:none;width:40px!important;height:40px!important;min-width:0!important;padding:0!important;border-radius:50%!important;cursor:pointer;color:var(--pane)!important;' +
      'background:var(--ink)!important;box-shadow:none!important;opacity:1!important;transition:background-color .2s,scale .25s cubic-bezier(.2,.9,.3,1.3),opacity .2s}' +
    'html body .mxVoice svg{width:18px;height:18px}' +
    '.mxVoice:active{scale:.88}.mxVoice i{position:absolute;right:-4px;bottom:-4px;display:grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--pane);color:var(--ink);box-shadow:0 0 0 1.5px var(--ink)}' +
    '.mxVoice i svg{width:11px;height:11px}' +
    /* 手機：輸入框空的時候右邊是語音鍵，有字才換成送出 */
    'body.v15m #v15kb .mxVoice{display:none}body.v15m.agnv #v15kb:not(.has) .mxVoice{display:grid;margin-left:4px}' +
    'body.v15m.agnv #v15kb:not(.has)>button:last-child{display:none!important}' +
    /* 平板：回答列標題那排的最前面 */
    'html body #qHead .mxVoice{width:34px!important;height:34px!important;margin-right:8px}#qHead .mxVoice svg{width:16px;height:16px}#qHead .mxVoice i{width:15px;height:15px;right:-4px;bottom:-4px}#qHead .mxVoice i svg{width:9px;height:9px}' +
    '.mxTiBlk{margin:6px 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.35);border-radius:12px}.mxTiBlk b{display:block;font-size:14px;font-weight:700!important;margin-bottom:4px}' +
    '.mxTiBlk label{display:flex!important;gap:10px;align-items:flex-start;font-size:14px!important;margin:8px 0!important;padding:0!important;cursor:pointer;text-align:left}' +
    '.mxTiBlk input{width:18px!important;height:18px!important;min-height:0!important;margin:2px 0 0!important;padding:0!important;flex:none;accent-color:currentColor;box-shadow:none!important}' +
    '.mxTiBlk small{display:block;font-size:12px;opacity:.65;margin-top:2px}';
  document.head.appendChild(st);

  const hap = () => { try { (window.NativePocket && NativePocket.haptic) ? NativePocket.haptic() : navigator.vibrate && navigator.vibrate(8); } catch (e) {} };
  const toast = t => { try { if (window.__ntNotice) return window.__ntNotice(t); const V = window.V15 || window.__v15; V && V.toast && V.toast(t); } catch (e) {} };
  const focusIn = () => setTimeout(() => { try { const t = document.querySelector('body.v15m #v15kb textarea'); if (t) { t.focus(); return; } const k = $('qKb'); if (k && !k.classList.contains('on')) k.click(); else { const i = document.querySelector('#qPanel input,#qPanel textarea'); i && i.focus(); } } catch (e) {} }, 380);

  /* 進入／離開文字輸入模式（沿用安靜模式的切換，它會處理麥克風、提示詞、畫面變形） */
  function enter(focus) {
    if (!quiet()) { const t = tog(); if (!t) return; t.click(); hap(); toast('文字輸入模式：打字回答，老師照樣出聲'); }
    if (focus) focusIn();
  }
  function leave(talk) {
    if (quiet()) { const t = tog(); if (t) t.click(); hap(); }
    if (talk) setTimeout(() => { try { const L = window.__qlive ? __qlive() : {}; if (!L.want) { const v = $('vbtn'); v && v.click(); } } catch (e) {} }, 420);
  }
  window.__mixText = { enter, leave, on: quiet };

  /* 手機：「＋」選單的「打字」＝進入文字輸入模式（文字輸入模式時選單裡本來就沒有「打字」） */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#agMenu button[data-a="type"]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    B.classList.remove('agmenu'); enter(true);
  }, true);

  /* 語音鍵（小麥克風）：建好後放進輸入處 */
  const mkVoice = () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mxVoice'; b.setAttribute('aria-label', '改用語音'); b.title = '改用語音（現在是文字輸入）';
    b.innerHTML = MIC + '<i aria-hidden="true">' + KB + '</i>'; b.addEventListener('click', e => { e.stopPropagation(); leave(true); }); return b; };
  const wire = () => {
    const kb = $('v15kb'); if (kb && !kb.querySelector('.mxVoice')) { const send = kb.querySelector(':scope>button:last-child'); kb.insertBefore(mkVoice(), send || null); }
    const qh = $('qHead'); if (qh && !qh.querySelector('.mxVoice')) qh.insertBefore(mkVoice(), qh.firstChild);
    if (!$('mxKb') && $('vbtn')) { const k = document.createElement('button'); k.type = 'button'; k.id = 'mxKb'; k.setAttribute('aria-label', '改用打字（文字輸入模式）'); k.title = '改用打字：麥克風關掉，老師照樣出聲';
      k.innerHTML = KBL; k.onclick = e => { e.stopPropagation(); enter(true); }; B.append(k); }
    /* 改名：開關本身看不見了，但讀螢幕的人和提示還會讀到它 */
    const t = tog(); if (t && !t.dataset.mxn) { t.dataset.mxn = '1'; t.title = '文字輸入模式：不開麥克風，用打字或點選回答，老師照樣出聲'; const s = t.querySelector('span'); if (s) s.textContent = '文字輸入模式'; t.setAttribute('tabindex', '-1'); t.setAttribute('aria-hidden', 'true'); }
    const p = $('qPanel'), pl = '文字輸入模式：點選或打字回答'; if (p && p.getAttribute('aria-label') !== pl) p.setAttribute('aria-label', pl);
  };
  /* 平板的小鍵盤跟著麥克風，放在它左邊；靜音鍵放在原本開關的位置 */
  /* 語音鍵的「排版位置」：不含 hover 上浮、按下縮小等 transform，旁邊的鍵照這個放才不會跟著晃（12/20 Richard：滑鼠移到麥克風，旁邊按鈕會晃） */const vbox=v=>{const p=v.offsetParent;if(!p)return v.getBoundingClientRect();const q=p.getBoundingClientRect(),l=q.left+p.clientLeft+v.offsetLeft,t=q.top+p.clientTop+v.offsetTop;return{left:l,top:t,width:v.offsetWidth,height:v.offsetHeight,right:l+v.offsetWidth,bottom:t+v.offsetHeight};};
  const place = () => {
    if (B.classList.contains('v15m')) return;
    const k = $('mxKb'), v = $('vbtn');
    if (k && v && !quiet()) { const r = vbox(v); if (r.width) { const L = Math.round(r.left - 44 - 30 /* 跟 mic-ui.js 的 GAP 一樣：避開語音鍵光環與波紋 */) + 'px', T = Math.round(r.top + r.height / 2 - 22) + 'px'; if (k.style.left !== L) k.style.left = L; if (k.style.top !== T) k.style.top = T; k.style.visibility = ''; } else k.style.visibility = 'hidden'; }
    const m = $('v15mute'), t = tog();
    if (m && t) { const r = t.getBoundingClientRect(); if (r.width && r.top < 120) { const R = Math.round(innerWidth - r.right) + 'px', T = Math.round(r.top + (r.height - 36) / 2) + 'px'; if (m.style.right !== R) m.style.right = R; if (m.style.top !== T) m.style.top = T; } }
  };
  /* 設定：預設用文字輸入 */
  const settings = () => {
    ['settings', 'shSet'].forEach(id => { const host = $(id); if (!host || host.querySelector('.mxTiBlk')) return;
      const d = document.createElement('div'); d.className = 'mxTiBlk';
      d.innerHTML = '<b>輸入方式</b><label><input type="checkbox"><span>預設用文字輸入<small>打開 App 就是文字輸入模式（麥克風關著，打字回答，老師照樣出聲）。在圖書館或人多的地方用</small></span></label>';
      const c = d.querySelector('input'); c.checked = LSg(DEF, '0') === '1';
      c.onchange = () => { try { localStorage.setItem(DEF, c.checked ? '1' : '0'); } catch (e) {} if (c.checked) enter(false); };
      const tb = host.querySelector('.mxTeachBlk'); if (tb) tb.after(d); else { const h = host.querySelector('h2'); h ? h.after(d) : host.prepend(d); } });
  };
  const tick = () => { try { wire(); place(); settings(); } catch (e) { console.warn('[mixa] textmode', e); } };
  const boot = () => { tick(); setInterval(tick, 300);
    /* 預設：打開時照「預設用文字輸入」；沒勾就從語音模式開始（上次留在文字輸入也回到語音，免得以為壞了沒聲音） */
    const go = k => { const t = tog(); if (!t) { if (k < 40) setTimeout(() => go(k + 1), 250); return; }
      const want = LSg(DEF, '0') === '1'; if (want !== quiet()) t.click(); };
    setTimeout(() => go(0), 600); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();

  /* 「大聲一點」「小聲一點」（12/22 夜，bridge volCmd）：在靜音那一級後面再接一級音量，正在講的這句馬上就變。
     放大時多一道限幅，不會破音。存 localStorage v15_gain，沒調過就完全不接。 */
  try {
    const P = window.__player, V = window.__v15, K = 'v15_gain', N = new WeakMap(), get = () => { const v = +LSg(K, '1'); return v >= .3 && v <= 2.6 ? v : 1; };
    const hook = () => { try { const m = V._mg, v = get(); if (!m || (v === 1 && !N.has(m.context))) return; const c = m.context; let n = N.get(c);
      if (!n) { const g = c.createGain(), l = c.createDynamicsCompressor(); l.threshold.value = -3; l.knee.value = 0; l.ratio.value = 20; l.attack.value = .002; l.release.value = .1; g.gain.value = 1; n = { g, l }; N.set(c, n); }
      const out = outNode || c.destination; [m, n.g, n.l].forEach(x => { try { x.disconnect(); } catch (e) {} }); m.connect(n.g); if (v > 1) { n.g.connect(n.l); n.l.connect(out); } else n.g.connect(out);
      n.g.gain.setTargetAtTime(v, c.currentTime, .04); } catch (e) { console.warn('[mixa] 音量', e); } };
    if (P && V) { const i0 = P.init, r0 = P.route; P.init = async function () { const r = await i0.apply(this, arguments); hook(); return r; }; P.route = function () { const r = r0.apply(this, arguments); hook(); return r; };
      /* 0＝已經到底；回傳新的倍數 */
      window.__v15gain = d => { const a = get(); if (!d) return a; const b = +Math.max(.3, Math.min(2.6, d > 0 ? a * 1.5 : a / 1.5)).toFixed(2); if (b === a) return 0; try { localStorage.setItem(K, String(Math.abs(b - 1) < .06 ? 1 : b)); } catch (e) {} hook(); return get(); }; }
  } catch (e) { console.warn('[mixa] 音量', e); }
})();
