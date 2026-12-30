/* 語音模式的操作（12/25 夜 Richard：語音線的排布和交互作用要更好、操作手勢更少更短、更直覺）
   根因：老師講話時沒有「按一下就停」；最大那顆語音鍵按下去是直接下課；想說「看不懂」要先碰畫面叫出按鍵、再伸到右上角。
   現在整條線就是操作的地方，不用先叫出按鍵：
     點一下線（或語音鍵）＝停，再點一下＝繼續
     線往左滑＝再講一次、往右滑＝往下
   只有兩種狀態（Richard 12/27：中間那顆太複雜，停住後打開麥克風可以講話，按鍵卻還顯示停住）：
     上課中＝老師會講、麥克風在聽，按鍵是聲音的波形加暫停；停住＝老師不講、麥克風關著，按鍵是「繼續」。
     根因：老師停沒停和麥克風開沒開是兩個各自獨立的開關。現在只看 P：停住時不管從哪裡打開麥克風，都等於按繼續；「按住說話」拿掉，按多久都算點一下。
     嘴巴說「暫停」也一樣整個停住；說「等一下」「讓我想一下」是老師在等你，麥克風還在聽，不算停住。
   線上不放字鍵（Richard 12/26 要求拿掉「再講一次、看不懂、慢一點、往下」），那些話用說的。看得到的鍵只有語音鍵和「下課」：
   平板的「下課」是圓鍵，在左下日曆鍵的右邊、一樣大，兩顆對稱排在「幾張」縮圖下面；手機在語音鍵右邊。平常只有線，碰一下畫面才出現。
   停：借用核心「你開口時先停住」那一套（holdOn），聲音停在原處、畫面不動、不叫 AI；再點一下從停的地方接著播。
   3 分鐘還沒回來就改成一般的暫停，讓「太久沒動就下課」照常計時。
   iPad：不看 PointerEvent.width。手勢區離左右邊緣 32px、不在畫面最下緣，避開系統手勢。 */
(() => {
  const LN = window.__ntLine; if (!LN || !LN.v) return; const V = LN.v, PL = V.pl, $ = i => document.getElementById(i), B = document.body, H = document.documentElement;
  const el = (t, id, h) => { const e = document.createElement(t); if (id) e.id = id; if (h) e.innerHTML = h; return e; };
  const typing = () => B.classList.contains('quiet') || B.classList.contains('agnv'), land = () => B.classList.contains('v15land'), T = () => window.__triLive || null;
  const css = el('style', 'lnVoiceCss'); css.textContent = `
  html.lnHd body.live #triThink#triThink#triThink,html.ln body.live #triThink.lnOff#triThink{opacity:0!important;transition:none!important}
  #lnGoB{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  #lnHit{position:fixed;z-index:5;left:32px;right:32px;height:48px;display:none;touch-action:none;cursor:pointer;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}#lnHit.on{display:block}
  html.ln body.live #vbtn#vbtn{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  #lnEnd{all:unset;box-sizing:border-box;position:fixed;z-index:20;left:var(--lnEx,64px);top:calc(var(--lnCy,0px) - var(--lnCo,66px));width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:600;white-space:nowrap;background:var(--pane,#fff);color:var(--ink,#111);touch-action:manipulation;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;opacity:0;visibility:hidden;pointer-events:none;transition:top .42s ease,opacity .5s ease,visibility 0s .5s}
  #lnEnd.on{opacity:1;visibility:visible;pointer-events:auto;transition:top .42s ease,opacity .3s ease .18s,visibility 0s}
  #lnEnd:focus-visible{outline:2px solid var(--ln);outline-offset:2px}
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
  @media(prefers-reduced-motion:reduce){#lnEnd,#lnCue,#lnWd,#vbtn>.lnGl>*{transition:none!important}}`;
  document.head.append(css);

  /* ---------- 說的話 ---------- */
  const SAY = {
    again: ['再講一次', '剛才那句再說一次'], next: ['往下', '這裡我會了，跳過，直接教下一個重點。']
  };
  const hit = el('div', 'lnHit'), end = el('button', 'lnEnd', '下課'), cue = el('div', 'lnCue'), wd = el('div', 'lnWd', '<bdi></bdi>');
  hit.setAttribute('aria-hidden', 'true'); end.type = 'button'; wd.setAttribute('aria-hidden', 'true'); cue.setAttribute('aria-hidden', 'true');
  B.append(hit, end, wd, cue);
  const send = k => { quietHint(); leave(); V.say(SAY[k][1]); LN.tick(); };
  /* 「已停下，說『繼續』接著上」：語音鍵自己會變成「繼續」，不用再寫一次 */
  const quietHint = () => setTimeout(() => { try { window.__triHint && window.__triHint('', 1); } catch (e) {} }, 0);
  /* 手掌靠在旁邊時，瀏覽器會把大面積的觸控吸到最近的鍵上：落點在鍵外面，又是一大片或靠很久，就不是要下課 */
  let nearPalm = false, nearT = 0; end.addEventListener('pointerdown', e => { const r = end.getBoundingClientRect(); nearT = 0; if (e.pointerType === 'touch' && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) nearT = Math.max(e.width, e.height) > 50 ? 1 : performance.now(); }); end.addEventListener('pointerup', () => { nearPalm = nearT === 1 || nearT > 1 && performance.now() - nearT > 500; });
  end.onclick = e => { e.stopPropagation(); if (nearPalm) { nearPalm = false; return; } const v = $('vbtn'); if (V.live() && v) v.click(); };   /* 程式按的 click：走原本的「結束」 */

  /* ---------- 停／繼續 ---------- */
  const micP = () => !!(window.__micPaused && window.__micPaused()), micSet = p => { if (micP() !== p) { const b = $('mxMicP'); if (b) b.click(); } };
  const canStop = () => V.live() && !typing() && V.lesson() && !!T();
  let P = null, micAuto = false, seen = null;   /* P＝停住（vc 有值：聲音凍在半路；沒有：老師本來就沒在講，走核心的「暫停」）；micAuto＝麥克風是停住時由這裡關的；seen＝已經處理過的那次「暫停」 */
  const micBack = () => { if (micAuto) { micAuto = false; micSet(false); } }, mute = () => { if (!micP()) { micAuto = true; micSet(true); } };
  /* 別的地方讓老師又動了（打字問、按了別的鍵、斷線、下課）：這裡跟著回到上課中 */
  window.__ntHold = () => { if (!P) return null; const t = T(), ok = t && t === P.t && V.live() && (P.vc ? t.held && t.vc === P.vc : t.awayQ || performance.now() - P.at < 1200); if (!ok) { P = null; micBack(); } return P; };
  const leave = () => { const p = window.__ntHold(); P = null; if (p) { if (p.vc) p.t.vc = null; seen = p.t.awayQ; } micBack(); return p; };   /* 接下來那句話會自己把停住的聲音丟掉 */
  const sayStop = () => { V.say('暫停'); quietHint(); };
  function stop() { const t = T(); if (window.__ntHold()) return; if (t.awayQ) { P = { t, vc: null, k: 'pause', at: performance.now() }; mute(); return; }
    const vc = { at: performance.now(), timer: 0, ext: 1, until: 1e15 }; if (t.vc) clearTimeout(t.vc.timer); let ok = false; try { t.vc = vc; ok = !!t.held || t.holdOn(); } catch (e) { console.warn('[voice] hold', e); }
    if (!ok) { t.vc = null; sayStop(); } P = { t, vc: ok ? vc : null, k: 'pause', at: performance.now() }; mute(); }
  function goOn() { const p = leave(); if (!p) return; if (p.vc) p.t.holdOff('按了繼續'); else V.say('好了，繼續'); }
  window.__ntResume = () => { goOn(); H.classList.remove('lnHd'); };
  const rest = () => { const t = T(), q = t && t.awayQ; if (!window.__ntHold()) { if (q && q.k === 'pause' && q !== seen && canStop() && !t.playing()) { P = { t, vc: null, k: 'pause', at: performance.now() }; mute(); quietHint(); } return; }
    if (!micP()) { micAuto = false; goOn(); LN.tick(); return; }   /* 停住時打開麥克風＝繼續 */
    if (P.vc && performance.now() - P.at > 180000) { t.vc = null; P.vc = null; P.at = performance.now(); sayStop(); } };
  function toggle() { if (!canStop()) return false; if (window.__ntHold()) goOn(); else stop(); H.classList.toggle('lnHd', !!V.held()); words(); LN.tick(); paint(); return true; }

  /* ---------- 線的反應 ---------- */
  const ring = x => { if (land()) return; PL.on = PL.k = 0; if (!PL.live) PL.sx = x; PL.x = PL.x0 = x; PL.vy -= 560; PL.live = 1; V.kick(); };
  /* 滑動時：手勢的名字串在線上固定的位置，選離手指遠的那一邊，不會被手指遮住也不會壓到圖和題目 */
  const label = (t, go, x) => { const on = !!t; if (on) { const q = V.geo(), ph = B.classList.contains('v15m'), was = cue.classList.contains('on'); if (cue.textContent !== t) cue.textContent = t;
      const w = cue.offsetWidth, d = ph ? q.W * .28 : Math.min(250, q.W * .32); if (!was) cue._s = g.x > q.cen ? -1 : 1; cue.style.transform = `translate(${Math.round(Math.max(16, Math.min(q.W - w - 16, q.cen + cue._s * d - w / 2)))}px,${Math.round(q.LY - cue.offsetHeight / 2)}px)`; }
    cue.classList.toggle('go', !!go); cue.classList.toggle('on', on); };

  /* ---------- 手勢：線和語音鍵共用 ---------- */
  const FAR = 52, LONG = 1200; let g = null, doneAt = -1e9, upX = 0, upY = 0, upSrc = '';
  /* 誤觸：筆正在寫（學習頁或並排的筆記）和寫完 1.5 秒內，線讓開給筆，靠上來的手掌也不算；一大片的接觸是手掌，不是手指 */
  const PALM = /NoteThingsIOS/.test(navigator.userAgent) ? 50 : 84;   /* iPad 外殼把接觸面乘過 .38（ios/App/pencil.js），界線要跟著小；兩個數字都是估的，寧可漏擋手掌也不要擋到手指 */
  let penAt = -1e9, penTm = 0; const writing = () => performance.now() - penAt < 1500, palm = e => e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > PALM;
  const penSee = e => { if (e.pointerType !== 'pen' || !e.buttons || (e.target.closest && e.target.closest('#lnHit,button,input,textarea'))) return; if (writing() && performance.now() - penAt < 200) return; penAt = performance.now(); hit.style.pointerEvents = 'none'; clearTimeout(penTm); penTm = setTimeout(penOff, 1500);
    if (g) drop(); };   /* 手掌先靠到線、筆才落下：不算 */
  const penOff = () => { if (writing()) { penTm = setTimeout(penOff, 300); return; } hit.style.pointerEvents = ''; };
  const penOn = w => { try { if (w.__ntPenW === window) return; w.__ntPenW = window; ['pointerdown', 'pointermove'].forEach(t => w.addEventListener(t, penSee, { capture: true, passive: true })); } catch (e) {} };
  const penAll = () => { penOn(window); try { if (parent !== window) parent.document.querySelectorAll('iframe').forEach(f => f.contentWindow && penOn(f.contentWindow)); } catch (e) {} };
  function down(e, src) {
    if (!e.isPrimary || e.button) { if (g) drop(); return; } if (palm(e) || writing() && src !== 'mic') return; if (!canStop()) return; if (g) drop();
    g = { id: e.pointerId, src, x: e.clientX, y: e.clientY, ts: e.timeStamp, m: '' }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
    if (!PL.live) PL.sx = e.clientX; Object.assign(PL, { on: 1, live: 1, x: e.clientX, x0: e.clientX, y: 3, k: 0 }); V.kick();
  }
  const act = () => !g ? '' : g.m === 'x' ? (g.dx < 0 ? 'again' : 'next') : '';
  function move(e) {
    if (!g || e.pointerId !== g.id) return; const dx = g.dx = e.clientX - g.x, dy = g.dy = e.clientY - g.y;
    if (!g.m && Math.hypot(dx, dy) > 12) { g.m = Math.abs(dx) > Math.abs(dy) && !land() ? 'x' : 'no';   /* 橫拿的線貼著畫面底，滑動會和系統手勢打架，只收點一下 */ }
    const far = g.m === 'x' ? Math.abs(dx) : 0, go = far >= FAR; g.go = go;
    PL.x = e.clientX; PL.y = 30 * Math.tanh(dy / 46); PL.k = g.m === 'x' ? Math.min(1, far / FAR) * (go ? 1.25 : 1) : 0; V.kick();   /* 越拉越緊 */
    const a = act(); if (a && far > 14) label(SAY[a][0], go, e.clientX); else label('');
  }
  function free() { if (!g) return; PL.on = 0; label(''); g = null; V.kick(); }
  const drop = free;
  function up(e) {
    if (!g || e.pointerId !== g.id) return; const G = g, ms = e.timeStamp - G.ts, v = Math.abs(G.dx || 0) / Math.max(1, ms), a = act(), quick = G.m === 'x' && v > .45 && Math.abs(G.dx) > 30; doneAt = performance.now(); upX = e.clientX; upY = e.clientY; upSrc = G.src; if (!G.m) PL.vy -= 520; free();
    if (!G.m) { if (G.src === 'mic' || ms < LONG) toggle(); return; } if (!(G.go || quick)) return;   /* 在線上靠了很久＝手掌，不算點 */
    if (a === 'next' && V.held()) toggle(); else if (a) send(a);
  }
  const wire = (n, src) => { n.addEventListener('pointerdown', e => down(e, src)); n.addEventListener('pointermove', move); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', drop); n.addEventListener('contextmenu', e => { if (V.live()) e.preventDefault(); }); };
  /* 按線會叫出按鍵：放開時瀏覽器補的那下 click 不可以落在剛冒出來的鍵上 */
  hit.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('click', e => { if (e.isTrusted && performance.now() - doneAt < 400 && upSrc === 'line' && Math.hypot(e.clientX - upX, e.clientY - upY) < 14) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  wire(hit, 'line'); wire($('lnGoB'), 'line');   /* 停久了只剩的小顆「繼續」蓋在線上，手勢要跟線一樣 */ const vb = $('vbtn'); wire(vb, 'mic');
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
    const q = V.geo(), ph = B.classList.contains('v15m'), live = V.live(), les = V.lesson(), ty = typing(), busy = V.busy(), quiet = V.quiet(), t = T(), h = live && !!V.held(), st = V.state();
    const wait = !!(live && les && !h && st === 'listen' && t && t.cont && t.cont.asked && !(t.playing && t.playing())); if (wait && nu) { nu = false; V.wake(); }   /* 老師問完、正在等你 */
    const base = live && les && !ty && !busy, two = live && !ty && !ph;
    const gs = !live || ty ? '' : h ? 'go' : les ? 'pause' : ''; const nm = gs === 'go' ? '繼續' : gs === 'pause' ? '暫停' : live ? '結束' : nm0; if (vb.dataset.g !== gs || nm !== lb) { vb.dataset.g = gs; vb.setAttribute('aria-label', lb = nm); }
    const kb = $('v15kb'); if (ph && kb && end.parentNode !== kb) kb.prepend(end); else if (!ph && end.parentNode !== B) B.append(end);
    const k = [Math.round(q.LY), Math.round(q.cen), q.W, ph, two, quiet, base, live && !ty && !busy && !quiet].join(); if (k === key) return; key = k;
    hit.classList.toggle('on', base); hit.style.top = Math.round(q.LY - (land() ? 30 : 24)) + 'px'; hit.style.height = land() ? '44px' : '';
    H.classList.toggle('lnTwo', two); end.classList.toggle('on', live && !ty && !quiet && (two || !busy));   /* 平板：跟旁邊的日曆鍵同進退 */
  }
  /* 前三堂課：老師第一次開口後，按鍵自己出現一次，幾秒後照原本的規則退場 */
  let shown = false; const first = () => { if (!V.live()) { shown = nu = false; return; } if (shown || !V.lesson() || V.state() !== 'speak' || typing() || V.busy()) return; shown = true; let n = 3; try { n = +(localStorage.getItem('nt_vkeys') || 0); if (n < 3) localStorage.setItem('nt_vkeys', n + 1); } catch (e) {} if (n < 3) nu = true; if (n < 3) setTimeout(() => { if (V.live() && !V.held()) V.wake(); }, 900); };
  let tm = 0; const run = () => { clearInterval(tm); tm = 0; if (!V.live()) { first(); P = null; micBack(); } else penAll(); rest(); if (V.live() && !H.classList.contains('u2off')) tm = setInterval(() => { words(); rest(); first(); paint(); }, 150); words(); paint(); };
  let was = ''; new MutationObserver(() => { const k = ['live', 'quiet', 'agnv', 'v15m', 'v15land', 'agmenu', 'mxMicPaused'].map(c => B.classList.contains(c) ? 1 : 0).join('') + B.dataset.ux; if (k === was) return; was = k; run(); }).observe(B, { attributes: true, attributeFilter: ['class', 'data-ux'] });
  new MutationObserver(() => { if (V.live()) { if (!tm) run(); else paint(); } }).observe(H, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', () => setTimeout(paint, 0)); run();
  window.__ntVoice = { toggle, send, st: () => ({ g: vb.dataset.g, held: !!V.held(), hit: hit.classList.contains('on') }) };
})();
