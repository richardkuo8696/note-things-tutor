/* 語音模式的操作（12/25 夜 Richard：語音線的排布和交互作用要更好、操作手勢更少更短、更直覺）
   根因：老師講話時沒有「按一下就停」；最大那顆語音鍵按下去是直接下課；想說「看不懂」要先碰畫面叫出按鍵、再伸到右上角。
   現在整條線就是操作的地方，不用先叫出按鍵：
     點一下線（或語音鍵）＝停，再點一下＝繼續
     線往左滑＝再講一次、往右滑＝往下（跟線上兩端的字同一個方向）
     按住＝跟點一下一樣先停；麥克風暫停時，按住的這段時間聽得到你
   每個手勢都有看得到的鍵：線上「再講一次、看不懂、慢一點、往下」、語音鍵、右端「下課」。平常只有線，碰一下畫面才出現；
   老師問完、等你回答時，只留「看不懂、給提示」。
   停：借用核心「你開口時先停住」那一套（holdOn），聲音停在原處、畫面不動、不叫 AI；再點一下從停的地方接著播。
   按停當下就關麥克風、繼續才再聽，3 分鐘還沒回來就改成一般的暫停，讓「太久沒動就下課」照常計時。
   iPad：不看 PointerEvent.width；聲音和麥克風在按下語音鍵那一刻就開好了，按住時不用再開。手勢區離左右邊緣 32px、不在畫面最下緣，避開系統手勢。 */
(() => {
  const LN = window.__ntLine; if (!LN || !LN.v) return; const V = LN.v, PL = V.pl, $ = i => document.getElementById(i), B = document.body, H = document.documentElement;
  const el = (t, id, h) => { const e = document.createElement(t); if (id) e.id = id; if (h) e.innerHTML = h; return e; };
  const typing = () => B.classList.contains('quiet') || B.classList.contains('agnv'), land = () => B.classList.contains('v15land'), T = () => window.__triLive || null;
  const css = el('style', 'lnVoiceCss'); css.textContent = `
  html.lnHd body.live #triThink#triThink#triThink,html.ln body.live #triThink.lnOff#triThink{opacity:0!important;transition:none!important}
  #lnHit{position:fixed;z-index:5;left:32px;right:32px;height:48px;display:none;touch-action:none;cursor:pointer;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}#lnHit.on{display:block}
  html.ln body.live #vbtn#vbtn{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  #lnKy{position:fixed;z-index:20;left:0;right:0;height:44px;pointer-events:none;color:var(--ink,#111)}#lnKy>div{position:absolute;top:0;display:flex;align-items:center;gap:6px}
  #lnKy button,#lnEnd{all:unset;box-sizing:border-box;position:relative;isolation:isolate;border-radius:22px;touch-action:none;height:44px;padding:0 14px;display:flex;align-items:center;font-size:15px;font-weight:600;letter-spacing:.02em;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .26s ease,visibility 0s .26s}
  #lnKy.on button.on,#lnEnd.on{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .26s ease,visibility 0s}
  #lnKy button:before,body:not(.v15m) #lnEnd:before{content:'';position:absolute;z-index:-1;inset:6px 0;border-radius:16px;background:color-mix(in srgb,var(--ink,#111) 6%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ink,#111) 9%,transparent)}
  #lnKy.on.mv button.on{opacity:0;pointer-events:none;transition:opacity .12s ease}
  #lnKy button:focus-visible,#lnEnd:focus-visible{outline:2px solid var(--ln);outline-offset:-6px;border-radius:22px}
  #lnKy button#lnK0,#lnKy button#lnK1,#lnKy button#lnK2,#lnKy button#lnK3,body:not(.v15m) #lnEnd#lnEnd{background:none!important;box-shadow:none!important;border:0!important}
  #lnKy button.hit{color:var(--ln)}
  #lnEnd{position:fixed;z-index:20;right:44px;color:var(--ink,#111)}
  body.v15m #lnKy>div{position:static}body.v15m #lnKy{display:flex;justify-content:space-evenly;padding:0 10px}body.v15m #lnKy>div{gap:0;flex:1;justify-content:space-evenly}body.v15m #lnKy{margin-top:-4px}body.v15m #lnKy button{padding:8px 11px 0}body.v15m #lnKy button:before{inset:12px 0 4px}html.lnRc body.v15m #lnKy #lnK0{clip-path:inset(10px 0 0)}   /* 「剛才的圖」小卡在它正上方 */
  body.v15land #lnKy{display:none}
  /* 手機：下課在語音鍵右邊，和左邊的「＋」對稱 */
  body.v15m #v15kb#v15kb #lnEnd#lnEnd{position:static;order:9;flex:none;width:52px;height:52px;padding:0;border-radius:50%;justify-content:center;font-size:14px;display:none;color:var(--ink,#111)!important;transform:none!important;background:color-mix(in srgb,var(--ink,#111) 7%,var(--pane,#fff))}
  html.lnGo body.v15m.live:not(.agnv):not(.agtype) #v15kb#v15kb #lnEnd#lnEnd{display:flex;opacity:1;visibility:visible;pointer-events:auto}html.lnS body.v15m #v15kb#v15kb #lnEnd#lnEnd{pointer-events:none}
  html.ln.lnGo body.v15m.live:not(.agnv):not(.agtype):not(.v15land) #v15kb#v15kb #vbtn#vbtn#vbtn{width:124px!important}
  html.lnGo body.v15m.v15land.live:not(.agnv):not(.agtype) #v15kb#v15kb{bottom:calc(50% - 108px)!important}body.v15m.v15land #v15kb#v15kb #lnEnd#lnEnd{height:44px}   /* 橫拿多了一顆「下課」，整條往下讓出右上角的「⋯」 */
  /* 語音鍵上看得出按下去會怎樣：老師在講＝暫停的兩槓，停住＝繼續 */
  #vbtn>.lnGl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:9px;font-style:normal;font-size:16px;font-weight:650;color:var(--gdMicOn,var(--gdOn,var(--pane,#fff)));pointer-events:none}
  #vbtn>.lnGl :is(path,rect){fill:currentColor!important;stroke:none!important}
  #vbtn#vbtn#vbtn>.lnGl svg{width:18px;height:18px;opacity:1!important;transform:none!important;stroke:none!important;fill:currentColor;flex:none}
  #vbtn>.lnGl>*{transition:opacity .2s ease,scale .3s cubic-bezier(.3,1.3,.6,1)}
  #vbtn>.lnGl .pa{position:absolute;right:20px;display:grid;opacity:0;scale:.6}#vbtn>.lnGl .go{display:flex;align-items:center;gap:9px;opacity:0;scale:.8}
  body.v15m #vbtn>.lnGl .pa{right:14px}body.v15land #vbtn>.lnGl .pa{right:auto;bottom:12px}body.v15land #vbtn>.lnGl .go span{display:none}body.v15m #vbtn#vbtn#vbtn>.lnGl svg{width:16px;height:16px}
  #vbtn[data-g=pause]>.lnGl .pa,#vbtn[data-g=go]>.lnGl .go{opacity:1;scale:1}#vbtn .v15wv{translate:0 0}
  #vbtn[data-g=pause] .v15wv{translate:-13px 0}body.v15m #vbtn[data-g=pause] .v15wv{translate:-11px 0}body.v15land #vbtn#vbtn[data-g=pause] .v15wv{translate:0 -12px}
  html #vbtn#vbtn#vbtn[data-g=go] .v15wv{opacity:0!important}
  /* 聽到的字、手勢的名字：貼在線的上方 */
  #lnWd,#lnCue{position:fixed;z-index:21;pointer-events:none;white-space:nowrap;opacity:0;transition:opacity .2s ease}#lnWd.on,#lnCue.on{opacity:1}
  #lnWd{max-width:min(620px,calc(100vw - 48px));overflow:hidden;direction:rtl;text-overflow:ellipsis;translate:-50% 0;font-size:17px;line-height:26px;font-weight:550;color:var(--ink,#111)}#lnWd bdi{direction:ltr;unicode-bidi:isolate}body.v15m #lnWd{font-size:15px;line-height:22px}
  #lnCue{left:0;top:0;height:30px;padding:0 16px;border-radius:15px;display:flex;align-items:center;font-size:15px;font-weight:650;background:var(--gdP,var(--pane,#fff));color:var(--gdInk,var(--ink,#111));box-shadow:var(--gdPs,0 4px 14px rgba(0,0,0,.14))}body:not(.v15m) #lnCue{height:38px;border-radius:19px;padding:0 20px}#lnCue.go{background:var(--gdM,var(--ink,#111));color:var(--gdOn,var(--pane,#fff));box-shadow:var(--gdMs,none)}
  @media(prefers-reduced-motion:reduce){#lnKy button,#lnEnd,#lnCue,#lnWd,#vbtn>.lnGl>*{transition:none!important}}`;
  document.head.append(css);

  /* ---------- 說的話 ---------- */
  const SAY = {
    again: ['再講一次', '剛才那句再說一次'], lost: ['看不懂', '我看不懂這裡，換更簡單的方式再講一次。'],
    slow: ['慢一點', '請講慢一點。'], hint: ['給提示', '給我一點提示，先不要直接講答案。'], next: ['往下', '這裡我會了，跳過，直接教下一個重點。']
  };
  const hit = el('div', 'lnHit'), ky = el('div', 'lnKy'), end = el('button', 'lnEnd', '下課'), cue = el('div', 'lnCue'), wd = el('div', 'lnWd', '<bdi></bdi>');
  hit.setAttribute('aria-hidden', 'true'); end.type = 'button'; wd.setAttribute('aria-hidden', 'true'); cue.setAttribute('aria-hidden', 'true'); ky.setAttribute('role', 'group'); ky.setAttribute('aria-label', '跟老師說');
  const L = el('div'), R = el('div'), K = ['again', 'lost', 'slow', 'next'].map((k, i) => { const b = el('button', 'lnK' + i); b.type = 'button'; b.dataset.k = k; b.textContent = SAY[k][0]; (i < 2 ? L : R).append(b); return b; }); ky.append(L, R); B.append(hit, ky, end, wd, cue);
  const send = k => { quietHint(); release(); micBack(); V.say(SAY[k][1]); LN.tick(); };
  /* 「已停下，說『繼續』接著上」：語音鍵自己會變成「繼續」，不用再寫一次 */
  const quietHint = () => setTimeout(() => { try { window.__triHint && window.__triHint('', 1); } catch (e) {} }, 0);
  ky.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 500); const r = b.getBoundingClientRect(); ring(r.left + r.width / 2); send(b.dataset.k); });
  end.onclick = e => { e.stopPropagation(); const v = $('vbtn'); if (V.live() && v) v.click(); };   /* 程式按的 click：走原本的「結束」 */

  /* ---------- 停／繼續 ---------- */
  const micP = () => !!(window.__micPaused && window.__micPaused()), micSet = p => { if (micP() !== p) { const b = $('mxMicP'); if (b) b.click(); } };
  const canStop = () => V.live() && !typing() && V.lesson() && !!T();
  let U = null, micAuto = false;   /* U＝按鍵停住的這一次 */
  window.__ntHold = () => { const t = T(); if (U && !(t && t === U.t && t.held && t.vc === U.vc && V.live())) { if (!(t && t.awayQ && V.live())) micBack(); U = null; } return U; };
  const micBack = () => { if (micAuto) { micAuto = false; micSet(false); } };
  const release = () => { const u = window.__ntHold(); if (!u) return false; U = null; u.t.vc = null; return u; };   /* 接下來那句話會自己把停住的聲音丟掉 */
  window.__ntResume = () => { const u = release(); micBack(); if (!u) return false; u.t.holdOff('按了繼續'); return true; };
  function stop() { const t = T(); if (window.__ntHold() || V.held()) return;
    const vc = { at: performance.now(), timer: 0, ext: 1, until: 1e15 }; if (t.vc) clearTimeout(t.vc.timer); let ok = false; try { t.vc = vc; ok = !!t.held || t.holdOn(); } catch (e) { console.warn('[voice] hold', e); }
    if (ok) U = { t, vc, k: 'pause', at: performance.now() }; else { t.vc = null; V.say('暫停'); quietHint(); } stopAt = performance.now(); byKey = true; }
  /* 按停＝當下就不聽了（Richard 12/26：顯示「繼續」時還在辨識是不對的）；按繼續才再聽。停住時想問，就按住說：放開後講完那句再關 */
  const deaf = () => { if (V.held() && !micP()) { micAuto = true; micSet(true); } };
  let stopAt = 0, byKey = false, upAt = 0, hAt = 0, hLast = ''; const rest = () => { const u = window.__ntHold(), h = u || V.held(), hd = window.__triHeard || ''; if (hd !== hLast) { hLast = hd; hAt = performance.now(); } if (!h) { byKey = false; micBack(); return; } const n = performance.now() - Math.max(stopAt, heardAt);
    if (byKey && !g && performance.now() - Math.max(stopAt, upAt, hAt) > (hAt > stopAt ? 5000 : 1500)) deaf(); if (u && n > 180000) { release(); V.say('暫停'); quietHint(); } };
  function toggle() { if (!canStop()) return false; if (window.__ntHold() || V.held()) V.goOn(); else { stop(); deaf(); } H.classList.toggle('lnHd', !!V.held()); words(); LN.tick(); paint(); return true; }

  /* ---------- 線的反應 ---------- */
  const ring = x => { if (land()) return; PL.on = PL.k = 0; if (!PL.live) PL.sx = x; PL.x = PL.x0 = x; PL.vy -= 560; PL.live = 1; V.kick(); };
  /* 滑動時：線上的字先退開，手勢的名字串在線上固定的位置，選離手指遠的那一邊，不會被手指遮住也不會壓到圖和題目 */
  const label = (t, go, x) => { const on = !!t; ky.classList.toggle('mv', on); if (on) { const q = V.geo(), ph = B.classList.contains('v15m'), was = cue.classList.contains('on'); if (cue.textContent !== t) cue.textContent = t;
      const w = cue.offsetWidth, d = ph ? q.W * .28 : Math.min(250, q.W * .32); if (!was) cue._s = g.x > q.cen ? -1 : 1; cue.style.transform = `translate(${Math.round(Math.max(16, Math.min(q.W - w - 16, q.cen + cue._s * d - w / 2)))}px,${Math.round(q.LY - cue.offsetHeight / 2)}px)`; }
    cue.classList.toggle('go', !!go); cue.classList.toggle('on', on); };

  /* ---------- 手勢：線和語音鍵共用 ---------- */
  const FAR = 52, HOLD = 380; let g = null, doneAt = -1e9, upX = 0, upY = 0, upSrc = '', mic0 = false, micT = 0;
  /* 誤觸：筆正在寫（學習頁或並排的筆記）和寫完 1.5 秒內，線讓開給筆，靠上來的手掌也不算；一大片的接觸是手掌，不是手指 */
  const PALM = /NoteThingsIOS/.test(navigator.userAgent) ? 50 : 84;   /* iPad 外殼把接觸面乘過 .38（ios/App/pencil.js），界線要跟著小；兩個數字都是估的，寧可漏擋手掌也不要擋到手指 */
  let penAt = -1e9, penTm = 0; const writing = () => performance.now() - penAt < 1500, palm = e => e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > PALM;
  const penSee = e => { if (e.pointerType !== 'pen' || !e.buttons || (e.target.closest && e.target.closest('#lnHit,#lnKy,button,input,textarea'))) return; if (writing() && performance.now() - penAt < 200) return; penAt = performance.now(); hit.style.pointerEvents = 'none'; clearTimeout(penTm); penTm = setTimeout(penOff, 1500);
    if (g) { const own = g.h && g.own && heardAt <= hs; drop(); if (own && V.held()) V.goOn(); } };   /* 手掌先靠到線、筆才落下：剛才那個按住不算 */
  const penOff = () => { if (writing()) { penTm = setTimeout(penOff, 300); return; } hit.style.pointerEvents = ''; };
  const penOn = w => { try { if (w.__ntPenW === window) return; w.__ntPenW = window; ['pointerdown', 'pointermove'].forEach(t => w.addEventListener(t, penSee, { capture: true, passive: true })); } catch (e) {} };
  const penAll = () => { penOn(window); try { if (parent !== window) parent.document.querySelectorAll('iframe').forEach(f => f.contentWindow && penOn(f.contentWindow)); } catch (e) {} };
  function down(e, src) {
    if (!e.isPrimary || e.button) { if (g) drop(); return; } if (palm(e) || writing() && src !== 'mic') return; if (!canStop()) return; if (g) drop();
    g = { id: e.pointerId, src, x: e.clientX, y: e.clientY, t: performance.now(), m: '' }; if (src !== 'word') try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
    const G = g; g.tm = setTimeout(() => { G.tm = setTimeout(() => { if (g === G && !G.m) hold(); }, 50); }, HOLD - 50);   /* 分兩段：畫面忙的時候讓排隊的滑動先進來，不會被當成按住 */
    if (!PL.live) PL.sx = e.clientX; Object.assign(PL, { on: 1, live: 1, x: e.clientX, x0: e.clientX, y: 3, k: 0 }); V.kick();
  }
  const act = () => !g ? '' : g.m === 'x' ? (g.dx < 0 ? 'again' : 'next') : '';
  function move(e) {
    if (!g || e.pointerId !== g.id) return; const dx = g.dx = e.clientX - g.x, dy = g.dy = e.clientY - g.y;
    if (!g.m && Math.hypot(dx, dy) > 12) { g.m = Math.abs(dx) > Math.abs(dy) && !land() ? 'x' : 'no';   /* 橫拿的線貼著畫面底，滑動會和系統手勢打架，只收點一下和按住 */ clearTimeout(g.tm); if (g.src === 'word') { if (g.m !== 'x') { free(); return; } try { ky.setPointerCapture(g.id); } catch (x) {} } }   /* 從字上面開始滑也算滑，沒滑就是按那個字 */
    if (g.m === 'hold') { if (land() || Math.abs(dx) < 26 || Math.abs(dx) < Math.abs(dy) || heardAt > hs) return; g.m = 'x'; }   /* 慢慢滑：先被當成按住，沒說話又滑開就還是滑動 */
    const far = g.m === 'x' ? Math.abs(dx) : 0, go = far >= FAR; g.go = go;
    PL.x = e.clientX; PL.y = 30 * Math.tanh(dy / 46); PL.k = g.m === 'x' ? Math.min(1, far / FAR) * (go ? 1.25 : 1) : 0; V.kick();   /* 越拉越緊 */
    const a = act(); if (a && far > 14) label(SAY[a][0], go, e.clientX); else label('');
  }
  function free() { if (!g) return; clearTimeout(g.tm); PL.on = 0; label(''); g = null; V.kick(); }
  const drop = () => { const h = g && g.h; free(); if (h) unhold(); };
  function up(e) {
    if (!g || e.pointerId !== g.id) return; const G = g, v = Math.abs(G.dx || 0) / Math.max(1, performance.now() - G.t), a = act(), quick = G.m === 'x' && !G.h && v > .45 && Math.abs(G.dx) > 30; doneAt = performance.now(); upX = e.clientX; upY = e.clientY; upSrc = G.src === 'word' && G.m ? 'line' : G.src; if (G.src === 'word' && !G.m) { PL.vy = 0; free(); return; } if (!G.m) PL.vy -= 520; free();
    if (G.h) { upAt = performance.now(); unhold(); } if (G.m === 'hold') return; if (!G.m) { toggle(); return; } if (!(G.go || quick)) return;
    if (a === 'next' && V.held()) { V.goOn(); LN.tick(); } else if (a) send(a);
  }
  let hs = 0; function hold() { if (!canStop()) return; g.m = 'hold'; g.h = 1; clearTimeout(micT); if (!micAuto && micP()) mic0 = true; micAuto = false; micSet(false); hs = heardAt; if (g.src === 'word') try { ky.setPointerCapture(g.id); } catch (x) {} g.own = !V.held(); if (V.state() !== 'listen' || V.held()) stop();   /* 正在等你說的時候沒有東西要停，只要開麥克風 */
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {} PL.k = 1.2; V.kick(); LN.tick(); }
  /* 放開：最後幾個字還在路上，等老師接到話才把麥克風關回去 */
  function unhold() { const t0 = performance.now(), id = (T() || {}).turn; if (!mic0) return; clearTimeout(micT); (function wait() { const n = performance.now() - t0, t = T(), said = t && t.turn && t.turn !== id; if (g && g.m === 'hold') return; if (V.live() && !said && n < (heardAt > hs ? 5000 : 1500)) { micT = setTimeout(wait, 150); return; } mic0 = false; micSet(true); })(); }
  const wire = (n, src) => { n.addEventListener('pointerdown', e => down(e, src)); n.addEventListener('pointermove', move); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', drop); n.addEventListener('contextmenu', e => { if (V.live()) e.preventDefault(); }); };
  /* 按線會叫出按鍵：放開時瀏覽器補的那下 click 不可以落在剛冒出來的鍵上 */
  hit.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('click', e => { if (e.isTrusted && performance.now() - doneAt < 400 && upSrc === 'line' && Math.hypot(e.clientX - upX, e.clientY - upY) < 14) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  wire(hit, 'line'); wire(ky, 'word'); const vb = $('vbtn'); wire(vb, 'mic');
  /* 語音鍵：上課中手指按的不再是「下課」。程式按的 click（下課鍵、斷線重試、切頁）照舊 */
  addEventListener('click', e => { const v = e.isTrusted && e.target.closest && e.target.closest('#vbtn'); if (!v || !canStop()) return; e.preventDefault(); e.stopImmediatePropagation(); if (performance.now() - doneAt > 700) toggle(); /* 鍵盤 Enter */ }, true);
  /* 外接鍵盤的空白鍵＝停／繼續；焦點可能在外框 */
  const space = e => { if (e.code !== 'Space' || e.repeat || !canStop() || V.busy() || /INPUT|SELECT|TEXTAREA|BUTTON|IFRAME/.test((e.view.document.activeElement || {}).tagName || '')) return; e.preventDefault(); e.stopImmediatePropagation(); toggle(); };
  addEventListener('keydown', space, true); try { if (parent !== window) parent.addEventListener('keydown', space, true); } catch (e) {}

  /* ---------- 聽到的字：你說話時貼在線上，老師接話就收 ---------- */
  let last = '', heardAt = 0; const clean = s => String(s || '').trim().replace(/[。．.]$/, '');
  window.__ntHear = () => V.live() && V.asking() && V.state() === 'listen' && performance.now() - heardAt < 4000 ? clean(last) : '';
  const words = () => { const h = window.__triHeard || '', st = V.state(); if (h !== last) { last = h; if (h && st === 'listen') { heardAt = performance.now(); if (V.asking()) LN.tick(); } } const n = performance.now(), on = !!last && V.live() && V.lesson() && !typing() && st === 'listen' && n - heardAt < 2600 && !V.busy();
    if (on) { const t = clean(last), b = wd.firstChild; if (b.textContent !== t) b.textContent = t; const q = V.geo(); wd.style.left = Math.round(land() ? q.W / 2 : q.cen) + 'px'; wd.style.top = Math.round(land() ? 14 : V.quiet() ? q.LY - (B.classList.contains('v15m') ? 40 : 56) : B.classList.contains('v15m') ? q.LY - 40 : q.LY - 76) + 'px'; } wd.classList.toggle('on', on); const th = $('triThink'); if (th) th.classList.toggle('lnOff', on || !!V.held()); };

  /* ---------- 擺位置：跟著線走 ---------- */
  const gl = el('em', '', '<b class="pa"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2.500" width="3.600" height="11" rx="1.500"/><rect x="9.400" y="2.500" width="3.600" height="11" rx="1.500"/></svg></b><b class="go"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.600v10.800c0 .8.9 1.300 1.600.8l7.800-5.400a1 1 0 0 0 0-1.600L5.600 1.800C4.900 1.300 4 1.800 4 2.600z"/></svg><span>繼續</span></b>'); gl.className = 'lnGl'; vb.append(gl);
  let nu = false;   /* 前三堂課：第一次輪到學生回答時，再讓按鍵出來一次，看得到麥克風在聽 */
  let key = '', lb = '', nm0 = vb.getAttribute('aria-label') || '語音';
  function paint() {
    const q = V.geo(), ph = B.classList.contains('v15m'), live = V.live(), les = V.lesson(), ty = typing(), busy = V.busy(), sv = H.classList.contains('lnSv'), quiet = V.quiet(), t = T(), h = live && !!V.held(), st = V.state();
    const wait = !!(live && les && !h && st === 'listen' && t && t.cont && t.cont.asked && !(t.playing && t.playing())); if (wait && nu) { nu = false; V.wake(); }   /* 老師問完、正在等你 */
    const base = live && les && !ty && !busy, words = base && !land() && !sv && (!quiet || wait) && !(quiet && B.classList.contains('mxMicPaused'));
    const gs = !live || ty ? '' : h ? 'go' : les && (st === 'speak' || st === 'think') ? 'pause' : ''; const nm = gs === 'go' ? '繼續' : gs === 'pause' || live && les ? '暫停' : live ? '結束' : nm0; if (vb.dataset.g !== gs || nm !== lb) { vb.dataset.g = gs; vb.setAttribute('aria-label', lb = nm); gl.querySelector('.go span').textContent = h && V.held().k === 'think' ? '想好了' : '繼續'; }
    const kb = $('v15kb'); if (ph && kb && end.parentNode !== kb) kb.prepend(end); else if (!ph && end.parentNode !== B) B.append(end);
    const k = [Math.round(q.LY), Math.round(q.cen), q.W, ph, words, wait, quiet, base, live && !ty && !busy && !quiet].join(); if (k === key) return; key = k;
    hit.classList.toggle('on', base); hit.style.top = Math.round(q.LY - (land() ? 30 : 24)) + 'px'; hit.style.height = land() ? '44px' : ''; ky.style.top = Math.round(q.LY - 22) + 'px'; ky.classList.toggle('on', words);
    if (words && K[2].dataset.k !== (wait ? 'hint' : 'slow')) { K[2].dataset.k = wait ? 'hint' : 'slow'; K[2].textContent = SAY[K[2].dataset.k][0]; }
    const room = q.W - q.cen - 180 - 120; if (!ph) { L.style.right = q.W - q.cen + 180 + 'px'; R.style.left = q.cen + 180 + 'px'; L.style.left = R.style.right = 'auto'; }
    const few = K[2].dataset.k === 'hint' && quiet, fit = [ph || q.cen - 180 > 185, true, ph || room > 160 || few, ph || room > 160 || !few];   /* 窄的時候（直拿、並排）兩邊各留放得下的 */
    K.forEach((b, i) => { b.classList.toggle('on', words && fit[i] && (!few || i === 1 || i === 2)); b.style.display = fit[i] ? '' : 'none'; });
    end.classList.toggle('on', live && !ty && !busy && !quiet); if (!ph) end.style.top = Math.round(q.LY - 22) + 'px';
  }
  /* 前三堂課：老師第一次開口後，那排鍵自己出現一次，幾秒後照原本的規則退場 */
  let shown = false; const first = () => { if (!V.live()) { shown = nu = false; return; } if (shown || !V.lesson() || V.state() !== 'speak' || typing() || V.busy()) return; shown = true; let n = 3; try { n = +(localStorage.getItem('nt_vkeys') || 0); if (n < 3) localStorage.setItem('nt_vkeys', n + 1); } catch (e) {} if (n < 3) nu = true; if (n < 3) setTimeout(() => { if (V.live() && !V.held()) V.wake(); }, 900); };
  let tm = 0; const run = () => { clearInterval(tm); tm = 0; if (!V.live()) { first(); byKey = false; micBack(); } else penAll(); if (V.live() && !H.classList.contains('u2off')) tm = setInterval(() => { words(); rest(); first(); paint(); }, 150); words(); paint(); };
  let was = ''; new MutationObserver(() => { const k = ['live', 'quiet', 'agnv', 'v15m', 'v15land', 'agmenu', 'mxMicPaused'].map(c => B.classList.contains(c) ? 1 : 0).join('') + B.dataset.ux; if (k === was) return; was = k; run(); }).observe(B, { attributes: true, attributeFilter: ['class', 'data-ux'] });
  new MutationObserver(() => { if (V.live()) { if (!tm) run(); else paint(); } }).observe(H, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', () => setTimeout(paint, 0)); run();
  window.__ntVoice = { toggle, send, st: () => ({ g: vb.dataset.g, held: !!V.held(), hit: hit.classList.contains('on'), words: K.filter(b => b.classList.contains('on') && ky.classList.contains('on')).map(b => b.textContent) }) };
})();
