/* 出狀況時講清楚（12/22 夜）：一張小卡，寫發生什麼、現在可以怎麼做，下面就是能按的鍵。
   根因：原本的提示寫在 #hint（平板版面整段藏起來）和 #btToast（黑底、五秒就消失、內容是技術字），
   所以麥克風被拒、沒有網路時，按了麥克風只會安靜地回到首頁。
   不改上課核心：只看那兩處的文字變化，換成看得懂的話；鍵都是按原本的麥克風鍵、打字鍵。 */
(() => {
  const LN = window.__ntLine; if (!LN) return; const H = document.documentElement, B = document.body, $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const live = () => { try { return !!(window.__qlive() || {}).want; } catch (e) { return B.classList.contains('live'); } }, quiet = () => B.classList.contains('quiet') || B.classList.contains('agnv');
  /* 網路是不是真的不通，一律問 mixa/server.js 的 __ntNet（真的連一次伺服器），不看 navigator.onLine 也不看錯誤訊息的字 */
  const NET = window.__ntNet || { down: () => navigator.onLine === false, check: async () => navigator.onLine === false }, down = NET.down;
  const app = !!window.NativePocket || /; wv\)/.test(navigator.userAgent);
  const css = document.createElement('style'); css.id = 'lnTellCss'; css.textContent = `
  html.ln #btToast#btToast{display:none!important}
  html.ln body:has(#lnTell.on) :is(#gst,#triThink){opacity:0!important}
  html.ln body:is(.agmenu,.v15rail,:has(#settings.show,#clov.show,#themes.show,#mxSkEd,.pop.show,#cvPanel.show,#ntt.on,#mxRec)) #lnTip{opacity:0!important;pointer-events:none!important}   /* 有視窗或選單開著，提示就先讓開 */
  #lnTell{position:fixed;z-index:60;left:50%;bottom:var(--tlB,150px);width:min(440px,calc(100vw - 32px));box-sizing:border-box;padding:20px;border-radius:28px;display:grid;grid-template-columns:44px 1fr;gap:4px 14px;background:var(--gdPan,var(--pane,#fff));color:var(--gdInk,var(--ink,#111));box-shadow:var(--gdPanS,0 20px 60px -20px rgba(0,0,0,.4));translate:-50% 14px;scale:.97;opacity:0;visibility:hidden;transition:opacity .24s ease,translate .42s cubic-bezier(.2,.9,.25,1),scale .42s cubic-bezier(.2,.9,.25,1),visibility 0s .3s}
  #lnTell.on{translate:-50% 0;scale:1;opacity:1;visibility:visible;transition-delay:0s}
  #lnTell .ic{grid-row:1/3;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--gdF,rgba(0,0,0,.05));color:var(--ln,currentColor)}#lnTell .ic svg{width:22px;height:22px}
  #lnTell b{font-size:17px;font-weight:600;line-height:1.4;align-self:end}#lnTell p{margin:0;font-size:15px;line-height:1.55;opacity:.74}
  #lnTell:not(.has) b:only-of-type{align-self:center}
  #lnTell .bt{grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px;margin-top:14px}#lnTell .bt:empty{display:none}
  #lnTell .bt button{all:unset;box-sizing:border-box;height:46px;padding:0 22px;border-radius:23px;font-size:15px;font-weight:600;cursor:pointer;display:grid;place-items:center;background:var(--gdP,transparent);box-shadow:var(--gdPs,0 0 0 1px var(--line,#ddd));color:inherit;-webkit-tap-highlight-color:transparent;transition:scale .16s}#lnTell .bt button:active{scale:.95}#lnTell .bt button:focus-visible{outline:2px solid var(--ln);outline-offset:2px}
  #lnTell .bt button.go{background:var(--gdM,var(--ink,#111));box-shadow:var(--gdMs,none);color:var(--gdOn,var(--bg,#fff))}
  body.v15m #lnTell .bt button{flex:1;padding:0 10px}
  #lnTip{position:fixed;z-index:21;left:var(--tpX,50%);top:var(--tpY,80%);translate:-50% calc(-100% + 8px);padding:10px 18px;border-radius:20px;font-size:15px;font-weight:600;white-space:nowrap;background:var(--gdP,var(--pane,#fff));color:var(--gdInk,var(--ink));box-shadow:var(--gdPs,0 0 0 1px var(--line));opacity:0;pointer-events:none;transition:opacity .3s,translate .5s cubic-bezier(.2,.9,.25,1)}#lnTip.on{opacity:1;translate:-50% -100%}#lnTip.sd{translate:calc(-100% - 8px) -50%}#lnTip.sd.on{translate:-100% -50%}#lnTip.sd.su{translate:-100% calc(-100% + 8px)}#lnTip.sd.su.on{translate:-100% -100%}
  @media(prefers-reduced-motion:reduce){#lnTell,#lnTip{transition:opacity .2s}}`; document.head.append(css);

  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = { mic: svg('<path d="M9 9.5V6a3 3 0 0 1 6 0v5M6 11.5a6 6 0 0 0 9.5 4.9M18 11.5c0 .8-.1 1.500-.4 2.200M12 17.500V21M4 4l16 16"/>'), net: svg('<path d="M3 9.500a13 13 0 0 1 4.500-2.800M12 6c3.500 0 6.600 1.300 9 3.500M6 13a8.500 8.500 0 0 1 4-2.200M15 11.200c1.100.4 2.100 1 3 1.800M9.200 16.200a4 4 0 0 1 5.600 0M12 19.500h.01M4 4l16 16"/>'), bad: svg('<path d="M12 8v5M12 16.500h.01"/><circle cx="12" cy="12" r="9"/>'), time: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') };

  const box = el('div'); box.id = 'lnTell'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); B.append(box); let kind = '', tm = 0, last = '', lastT = 0;
  function hide() { clearTimeout(tm); if (!kind) return; kind = ''; box.classList.remove('on'); }
  function show(k, ic, title, text, bts, ms) {
    const n = Date.now(); if (k === last && !kind && n - lastT < 6000 && ms) return; last = k; lastT = n; clearTimeout(tm); kind = k;
    const i = el('div', 'ic'); i.innerHTML = IC[ic]; const b = el('div', 'bt'); (bts || []).forEach(([t, f, go]) => { const x = el('button', go ? 'go' : '', t); x.type = 'button'; x.onclick = e => { e.stopPropagation(); hide(); f && f(); }; b.append(x); });
    box.replaceChildren(i, el('b', '', title), el('p', '', text), b);
    const v = quiet() ? ($('qPanel') && $('qPanel').offsetWidth ? $('qPanel') : $('v15kb')) : $('vbtn'), r = v && v.getBoundingClientRect(); box.style.setProperty('--tlB', (r && r.width && r.top > innerHeight * .45 ? innerHeight - r.top + 22 : 28) + 'px');
    requestAnimationFrame(() => kind && box.classList.add('on')); if (ms) tm = setTimeout(hide, ms);
  }
  let ask = ''; let pass = 0; const again = () => { pass = Date.now() + 1200; const v = $('vbtn'); if (v) v.click(); }, type = () => { try { window.__mixText.enter(true); } catch (e) {} }, typeB = go => quiet() ? null : ['改用打字', type, go];
  /* 什麼都還沒教就停下來：回首頁，不留一片空白 */
  const home = () => { const t = LN.st(); if (!live() && !t.past && !t.cur) LN.home(); };
  const S = (...a) => a.filter(Boolean);
  const T = {
    mic: () => show('mic', 'mic', '麥克風沒有打開', app ? '到系統的「設定」，在應用程式裡找到這個 App，把麥克風權限改成允許。' : '點網址左邊的小圖示，把麥克風改成允許。', S(typeB(), ['再試一次', again, 1])),
    busy: () => show('busy', 'mic', '麥克風正在被別的程式用', '關掉正在錄音或通話的程式，再按一次。', S(typeB(), ['再試一次', again, 1])),
    none: () => show('none', 'mic', '找不到麥克風', '這台裝置沒有可以用的麥克風，用打字也能上課。', S(['再試一次', again], typeB(1))),
    net: () => show('net', 'net', '現在沒有網路', B.classList.contains('v15m') && parent === window ? '老師要連上網路才能回答。' : '老師要連上網路才能回答。筆記還是可以照常寫。', [['知道了'], ['再試一次', again, 1]]),
    off: d => show('off', d ? 'net' : 'bad', '連不上老師', d ? '檢查一下網路，再按一次。' : '等幾秒，再按一次。', [['知道了'], ['再試一次', again, 1]]),
    drop: () => show('drop', 'net', '網路斷了', '連上之後老師會接著講。', [], 0),
    slow: () => show('slow', 'net', '連線不太穩', '正在重新連線，等一下就好。', [], 4500),
    cap: () => show('cap', 'time', '今天的語音時間用完了', '還是可以打字問老師，明天就能再用說的。', S(['知道了'], typeB(1))),
    pts: s => { const m = /這個月|本月/.test(s), d = /今天|每日|明天/.test(s); show('pts', 'time', m ? '這個月的額度用完了' : d ? '今天的額度用完了' : '額度用完了', (m ? '下個月會自動補滿。' : d ? '明天會自動補滿。' : '') + (B.classList.contains('v15m') && parent === window ? '課也都還在。' : '筆記照常能寫，課也都還在。'), [window.NTQuota && ['看用量', () => window.NTQuota.open()], ['知道了', home, 1]].filter(Boolean)); },
    again: t => { const q = ask; if (!q) return t ? T.net() : T.full(); show('again', t ? 'net' : 'bad', t || '老師剛才沒接上', '你問的是「' + (q.length > 40 ? q.slice(0, 39) + '…' : q) + '」', [typeB(), ['再送一次', () => { try { window.__qsend(q); } catch (e) {} }, 1]]); },
    login: () => show('login', 'bad', '登入過期了', '重新登入後就能接著上課，學過的內容都還在。', [['知道了'], ['重新登入', () => { try { top.location.reload(); } catch (e) { location.reload(); } }, 1]]),
    full: () => show('full', 'time', '老師現在有點忙', '等幾秒，再說一次剛才那句。', [], 7000),
    voice: () => show('voice', 'bad', '老師的聲音沒有出來', '再說一次剛才那句。', S(typeB()), 7000),
    err: () => show('err', 'bad', '剛才那一步沒有成功', '再說一次，或換個方式問問看。', [], 5000)
  };
  let vN = 0, vT = 0;
  function read(s) {
    s = String(s || ''); if (!s) return;
    if (/這句沒有送出去/.test(s) && live()) return T.again(/網路斷了/.test(s) ? '網路斷了' : ''); if (kind === 'again' && /重新連線/.test(s)) return;   /* 重試到底了：給「再送一次」，別再寫等一下就好 */
    if (/連不上老師/.test(s) && !down()) { T.off(); NET.check().then(d => { if (d && kind === 'off') T.off(1); }); return; } if (kind === 'off' && /重新連線|已結束/.test(s)) return;   /* 一開始就連不上：課已經停了，不會自己接回來 */
    if (/點數(已)?用完|花費已到上限/.test(s)) return T.pts(s);
    if (/麥克風被拒|NotAllowed|Permission/.test(s)) return T.mic(); if (/別的程式占用|NotReadable/.test(s)) return T.busy(); if (/麥克風打不開/.test(s)) return /NotFound/.test(s) ? T.none() : T.busy();
    if (/每日語音上限|額度|用完/.test(s)) return T.cap(); if (/登入|401|金鑰|通行密碼/.test(s)) return T.login();
    if (/429|529|overload|錯誤 ?5\d\d/i.test(s)) return T.full();
    if (down()) return live() ? T.drop() : /重新連線/.test(s) ? T.slow() : T.net();
    /* 聽寫、念稿的服務退回一句（網路是好的）：會自己接回來，偶爾一次不用說；一分鐘內第二次才講 */
    if (/聽寫|念稿/.test(s)) { const n = Date.now(); vN = n - vT < 60000 ? vN + 1 : 1; vT = n; if (vN > 1 && /念稿/.test(s)) T.voice(); return; }
    if (/重新連線/.test(s)) return;
    if (/連不上|連不到|關閉|逾時|網路|timeout|fetch|Network/i.test(s)) { NET.check().then(d => d ? (live() ? T.drop() : T.net()) : T.err()); return; }
    T.err();
  }
  window.__lnTell = read; /* mixa/server.js 斷線重送時用 */
  const see = (id, f) => { const e = $(id); if (!e) return setTimeout(() => see(id, f), 1500); new MutationObserver(() => f(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true }); };
  see('hint', s => { if (/麥克風(被|打不開)|連不上|重新連線/.test(s)) read(s); }); see('btToast', read);
  /* 老師試了兩次都沒接上：那句問題還在，按一下就再送，不用重講 */
  let said = ''; see('cap', s => { if (s === said) return; said = s; if (/^你：/.test(s)) { ask = s.slice(2).trim(); if (kind === 'again') hide(); } else if (/^老師：.{0,6}剛剛連線有點忙/.test(s)) T.again(); });
  /* 額度用完：用量圓圈那支會跳一張只寫「已用完」的小窗，課卻還開著、老師一直請你再說一次。改成這張（什麼時候恢復、現在能做什麼），並停下這堂課 */
  new MutationObserver(() => { const q = $('ntqScrim'), f = q && q.querySelector('.ntq-full'); if (!f) return; const m = (f.querySelector('.ntq-note') || f).textContent; q.remove(); T.pts(m); if (live()) again(); }).observe(B, { childList: true });

  /* 沒網路：按下去之前就講，不要讓他等；「再試一次」一定放行（剛接回來、還沒確認到的那一下） */
  const stop = e => { if (!down() || live() || Date.now() < pass) return; const t = e.target; if (!t.closest) return;
    if (e.type === 'keydown' ? e.key === 'Enter' && !e.isComposing && t.closest('#qIn,#v15kb input,#v15kb textarea') : t.closest('#vbtn,.lnG,#qSend,#qOpts button,.mxVoice')) { e.preventDefault(); e.stopImmediatePropagation(); T.net(); } };
  window.addEventListener('click', stop, true); window.addEventListener('keydown', stop, true);
  const ok = () => { if (kind === 'net' || kind === 'drop' || kind === 'slow') hide(); };
  addEventListener('nt-net', e => { if (e.detail) { if (live()) T.drop(); } else { ok(); if (kind === 'off') hide(); } });
  /* 語音鍵上方的小字：聽寫那條連線斷了，bridge 一律寫「網路斷了，正在接回來」。伺服器自己關掉的，一秒多就接回來、你說的話也先存著，不用說；
     確認真的沒網路才照寫，三秒還沒接回來就只說正在接麥克風 */
  const hintW = f => { let dn = 0, shown = 0; return (t, ms) => { t = String(t || '');
    if (/^網路斷了/.test(t)) { const my = dn = Date.now(); shown = 0; NET.check().then(d => { if (dn === my && d) { shown = 1; f(t, ms); } }); setTimeout(() => { if (dn === my && !shown) { shown = 1; f('正在接回麥克風', ms); } }, 3000); return; }
    const skip = !shown && /^接回來了，請說/.test(t); dn = 0; shown = 0;   /* 沒說過斷，就不用說接回來 */ if (!skip) f(t, ms); }; };
  (function w(n) { const f = window.__triHint; if (f) window.__triHint = hintW(f); else if (n < 40) setTimeout(w, 500, n + 1); })(0);
  document.addEventListener('pointerdown', e => { if (kind && !box.contains(e.target) && kind !== 'drop') hide(); }, true);

  /* 第一次使用：麥克風上面一句話，開始過一次就不再出現 */
  let told = 1; try { told = localStorage.getItem('nt_told') || LN.items(4).some(t => t.note); } catch (e) {}
  const tip = el('div', '', '按一下，直接用說的問'); tip.id = 'lnTip'; B.append(tip);
  const place = () => { if (told && !tip.classList.contains('on')) return; const v = $('vbtn'), r = v && v.getBoundingClientRect(), on = !told && !kind && !quiet() && !live() && B.classList.contains('u2home') && !H.classList.contains('lnGo') && !H.classList.contains('lnM') && r && r.width > 0;
    if (r && r.width) { const sd = r.left > innerWidth * .62 && r.width < 90 && innerWidth > innerHeight; tip.classList.toggle('sd', sd);   /* 手機橫拿：麥克風在右邊，提示放它左邊 */ if (sd) { const k = $('v15kb').getBoundingClientRect(), up = k.top > 122; /* 上面放得下就放上面，放左邊會蓋到圖 */ tip.classList.toggle('su', up); tip.style.setProperty('--tpX', (up ? k.right : k.left - 14) + 'px'); tip.style.setProperty('--tpY', (up ? k.top - 12 : r.top + r.height / 2) + 'px'); } else {
      tip.style.setProperty('--tpX', r.left + r.width / 2 + 'px'); tip.style.setProperty('--tpY', r.top - 16 + 'px'); } } tip.classList.toggle('on', !!on); };
  const done = () => { if (told) return; told = 1; try { localStorage.setItem('nt_told', '1'); } catch (e) {} place(); };
  if (!told) { setTimeout(place, 1900); new MutationObserver(() => { if (live()) done(); else place(); }).observe(B, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(place).observe(H, { attributes: true, attributeFilter: ['class'] }); new MutationObserver(place).observe(box, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', place); }
  window.__ntTell = { place: () => told || place(), read, show: k => T[k] && T[k](), hide, ok };
})();
