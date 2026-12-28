/* 點擊回饋（12/20 Richard：所有互動都有動畫、按下去就感覺得到）：外框、學習（MIX A）、筆記三頁共用。
   點任何按鈕，從手指位置擴散一圈淡光；語音鍵按下再往外噴一圈小光點。
   只用 Web Animations，不加樣式表（筆記頁會改寫樣式表）、不碰畫布與畫板。
   localStorage nt_dev_ui2=0 或系統「減少動態效果」時不做。 */
(() => {
  /* 12/21 他手機截圖：按＋之後，＋鍵上蓋一塊淡藍色菱形。根因：Android WebView 預設的點擊藍框（tap highlight）；
     全域只對 button 設了透明，但＋鍵等自訂鍵用 all:unset（id 優先權更高）把它還原成「繼承」→ 一路繼承到預設藍色，
     ＋又轉 45 度變×，藍框跟著轉成菱形。改在最上層 html 設透明，所有元素繼承到的都是透明（點擊回饋由下面的光圈負責） */
  try { document.documentElement.style.setProperty('-webkit-tap-highlight-color', 'transparent'); } catch (e) {}
  try { if (localStorage.getItem('nt_dev_ui2') === '0') return; } catch (e) {}
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const EZ = 'cubic-bezier(.2,.8,.2,1)';
  const FIX = 'position:fixed;left:0;top:0;border-radius:50%;pointer-events:none;z-index:2147483000;';
  const play = (e, k, o) => { const a = new Animation(new KeyframeEffect(e, k, o)); a.play(); return a; };   /* 筆記頁的 animate() 會把時間乘 1.6：滑動和光圈要三頁一樣快，直接用原生的 */
  const dot = (x0, y0, x1, y1, c) => {
    const s = document.createElement('i');
    s.style.cssText = FIX + 'width:6px;height:6px;margin:-3px 0 0 -3px;background:' + c;
    document.body.appendChild(s);
    s.animate([{ transform: `translate(${x0}px,${y0}px)`, opacity: .85 }, { transform: `translate(${x1}px,${y1}px) scale(.2)`, opacity: 0 }],
      { duration: 520 + Math.random() * 160, easing: EZ }).onfinish = () => s.remove();
  };

  /* 12/25 Richard：「任何一個按鈕的動畫能不能更多、更順」。
     根因（app/test/press.js 逐顆量，手指點 60 毫秒）：按下去縮一下全靠 CSS 的 :active，手指快點時它只存在一兩格，
     七成的鍵看起來完全沒動；而且各檔案各寫各的，外框和筆記有些鍵根本沒寫。
     做法：按下那一刻就把「壓下去→彈回來」整段交給瀏覽器的合成層跑，手指多快放開都看得完整，
     後面換頁、開面板把主執行緒卡住時也不會跟著停。按住不放就停在壓下去的樣子，放開才彈回。
     全部只動 scale、rotate、translate、opacity，不改大小、陰影、模糊，不換 html／body 的 class。 */
  const DN0 = 80, UP0 = 440, DN = DN0, UP = UP0;   /* 壓下、彈回各幾毫秒 */
  const spring = t => Math.exp(-6.2 * t) * Math.cos(9.4 * t);   /* 1 → 0，中間越過一次再停 */
  const N = 16, SP = Array.from({ length: N + 1 }, (_, i) => i === N ? 0 : spring(i / N));
  const seq = (f, F) => { const DN = F ? F.dn : DN0, UP = F ? F.up : UP0, z = F ? F.z : 1; return [{ v: 0, offset: 0 }, ...SP.map((v, i) => ({ v: z === 1 ? v : v * z + (1 - i / N) ** 3 * (1 - z), offset: (DN + UP * i / N) / (DN + UP) }))].map((k, i) => Object.assign(f(k.v), { offset: k.offset, easing: i ? 'linear' : 'cubic-bezier(.3,0,.3,1)' })); };
  const num = v => v === 'none' ? 1 : parseFloat(v);

  /* 圖示照它的意思動：加號、叉叉轉一圈，復原往回擺，下一個往前推，筆晃一下像在寫，其他的彈一下 */
  const ACT = [
    [/復原|上一步$/, v => ({ rotate: -38 * v + 'deg' })], [/重做/, v => ({ rotate: 38 * v + 'deg' })],
    [/刪除|垃圾|清除|清空/, 'shake'], [/上一|返回|收起|往前/, v => ({ translate: -5 * v + 'px 0' })], [/下一|送出|展開|繼續|開始/, v => ({ translate: 5 * v + 'px 0' })],
    [/下載|匯入|儲存|存成/, v => ({ translate: '0 ' + 5 * v + 'px' })], [/上傳|匯出|分享|傳給/, v => ({ translate: '0 ' + -5 * v + 'px' })],
    [/筆$|^筆|橡皮擦|套索|尺|改/, v => ({ rotate: -16 * v + 'deg' })], [/設定|外觀|重新|換/, v => ({ rotate: 34 * v + 'deg' })]
  ];
  const POP = v => ({ scale: String(1 - .24 * v) });
  const OWN = '#vbtn,#agPlus,#nqAI,#lnMo';   /* 這幾顆的圖示本來就有自己的變化 */
  const cross = g => { const q = g.querySelectorAll('path,line,rect,circle,polyline,polygon'), d = [...q].map(e => e.getAttribute('d') || '').join(''); return q.length && q.length < 3 && d.length < 44 && !g.querySelector('rect,circle,polygon'); };
  function icon(t) {
    if (t.matches(OWN)) return null; const g = t.querySelector('svg'); if (!g || g.clientWidth > 40) return null;
    const c = getComputedStyle(g), nm = (t.getAttribute('aria-label') || t.title || t.textContent || '').trim(), o = { duration: DN + UP };
    if (/^(關閉|取消|新增|加入|放一)/.test(nm) && c.rotate === 'none' && cross(g)) return g.animate([{ rotate: '0deg' }, { rotate: '96deg', offset: .7 }, { rotate: '90deg' }], { duration: 420, easing: EZ });   /* 轉 90 度長得一樣，停下來不會跳 */
    const f = (ACT.find(a => a[0].test(nm)) || [0, POP])[1];
    if (f === 'shake') return c.rotate === 'none' ? g.animate([0, -11, 9, -6, 3, 0].map(r => ({ rotate: r + 'deg' })), { duration: 420, easing: 'ease-in-out' }) : null;
    const k = Object.keys(f(0))[0]; if (c[k] !== 'none') return null; return g.animate(seq(f), o);
  }

  const run = new WeakMap(); let cur = null;
  const free = () => { if (!cur) return; clearTimeout(cur.tm); const L = cur.L; cur = null; L.forEach(a => { if (a.playState === 'paused') a.play(); }); };
  function press(t, r, cs, e) {
    free(); const old = run.get(t); old && old.cancel();
    let b = num(cs.scale); if (!(b > 0) || cs.scale.includes(' ')) return null; if (b > .84 && b < 1) b = 1;   /* 上一次還沒彈完，回到原本大小算起 */
    const F = window.__ntFeel && window.__ntFeel.press(), dn = F ? F.dn : DN, M = Math.max(r.width, r.height), S = 1 - (1 - Math.max(.88, 1 - (4 + M * .012) / M)) * (F ? F.s : 1), add = F && F.add, m = Math.min(e.clientX - r.left, r.right - e.clientX, e.clientY - r.top, r.bottom - e.clientY);
    /* transform 固定住：筆記的鍵自己也寫了按下縮小，兩個疊在一起會縮太多 */
    const L = []; if (m > 3 || e.pointerType === 'touch') { const tf = /^matrix\([\d.]+, 0, 0, [\d.]+, 0, 0\)$/.test(cs.transform) ? 'none' : cs.transform, ex = add && Object.keys(add(0, M)).every(k => cs[k] === 'none'), a = t.animate(seq(v => Object.assign({ scale: String(b * (1 - (1 - S) * v)), transform: tf }, ex ? add(v, M) : null), F), { duration: F ? F.dn + F.up : DN + UP }); a.hold = 1; L.push(a); run.set(t, a); }   /* 滑鼠或筆按在最邊上就不縮，不然放開時已經在鍵外面，會變成沒按到 */
    const g = icon(t); g && L.push(g);
    cur = { L, tm: setTimeout(() => L.forEach(a => { if (a.hold) { a.pause(); a.currentTime = dn; } }), dn - 6) }; return g;
  }
  addEventListener('pointerup', free, { capture: true, passive: true }); addEventListener('pointercancel', free, { capture: true, passive: true }); addEventListener('blur', free);

  /* 同一排裡換選另一個：底色從舊的滑到新的，不是一個滅一個亮 */
  const isOn = e => e.classList.contains('on') || e.classList.contains('sel') || ['aria-pressed', 'aria-selected', 'aria-checked'].some(k => e.getAttribute(k) === 'true') || (e.hasAttribute('aria-current') && e.getAttribute('aria-current') !== 'false');
  const clear = c => /^(transparent|rgba\(0, 0, 0, 0\))$/.test(c.backgroundColor) && c.backgroundImage === 'none';
  /* 滑動時全程只有一塊底：這顆自己的底先收起來，舊的那顆立刻清掉，滑到了才換回來。
     12/25 他截圖：兩塊底疊在一起。根因：分頁的底色樣式標了 !important，會壓過動畫，用動畫藏不掉；要寫在元素上並同樣標 !important。 */
  const pills = new WeakMap(), look = c => [c.background, c.boxShadow];
  function slide(t) {
    const p = t.parentElement; if (!p || p.children.length > 14 || isOn(t)) return; const K = [...p.children], o = K.find(e => e !== t && e.tagName === t.tagName && isOn(e)); if (!o) return; const b0 = look(getComputedStyle(t));
    const go = () => {
      const was = pills.get(o), a = (was ? was.s : o).getBoundingClientRect();   /* 還在滑就又點別顆：從滑到一半的地方接著走 */
      requestAnimationFrame(() => {
        if (!t.isConnected || !isOn(t) || isOn(o)) return; const z = t.getBoundingClientRect(), x = getComputedStyle(t); if (!z.width || !a.width) return;
        const w = t.offsetWidth, h = t.offsetHeight, dx = a.left + a.width / 2 - z.left - z.width / 2, dy = a.top + a.height / 2 - z.top - z.height / 2;
        [t, o].forEach(e => e.getAnimations().forEach(q => q.transitionProperty && /background|shadow/.test(q.transitionProperty) && q.finish()));   /* 顏色漸變直接走完，才拿得到新的底色，舊的也不會留著慢慢淡 */
        was && was.end(); const b1 = look(x); if (clear(x) || b1[0] === b0[0]) return;   /* 選到前後底一樣（例如色票）：那不是選取底，不能滑走 */
        const s = document.createElement('i'); s.setAttribute('aria-hidden', 'true');
        const under = K.every(e => e === t || clear(getComputedStyle(e))), keep = [], put = (e, k, v) => { keep.push([e, k, e.style.getPropertyValue(k), e.style.getPropertyPriority(k)]); e.style.setProperty(k, v, 'important'); };
        if (x.position === 'static') put(t, 'position', 'relative');
        if (under) { put(p, 'isolation', 'isolate'); put(t, 'z-index', '-1'); }   /* 路過別顆時從字的下面過去，不蓋住字 */
        s.style.cssText = `position:absolute;left:${-t.clientLeft}px;top:${-t.clientTop}px;width:${w}px;height:${h}px;z-index:-1;pointer-events:none;border-radius:${x.borderRadius};background:${b1[0]};box-shadow:${b1[1]}`;
        put(t, 'transition', 'none'); put(t, 'background', b0[0]); put(t, 'box-shadow', b0[1]); put(t, 'isolation', 'isolate');   /* 還沒滑到：先維持沒選到的樣子 */
        t.append(s);
        const m = { s, end: () => { if (pills.get(t) !== m) return; pills.delete(t); s.remove(); const tr = keep.filter(q => q[1] === 'transition')[0]; keep.forEach(q => q !== tr && (q[2] ? q[0].style.setProperty(q[1], q[2], q[3]) : q[0].style.removeProperty(q[1]))); getComputedStyle(t).backgroundColor; tr[2] ? t.style.setProperty('transition', tr[2], tr[3]) : t.style.removeProperty('transition'); } };
        pills.set(t, m); const f = window.__ntFeel && window.__ntFeel.mark(s) || play(s, [{ transform: `translate(${dx}px,${dy}px) scale(${a.width / w},${a.height / h})` }, { transform: 'none' }], (window.__ntFluid && window.__ntFluid.ease) || { duration: 300, easing: 'cubic-bezier(.3,.1,.2,1)' }); f.onfinish = f.oncancel = m.end;
      });
    };
    t.addEventListener('click', go, { once: true }); setTimeout(() => t.removeEventListener('click', go), 900); return true;
  }

  /* 輕輕彈一下（引導在用）；手機切換打字／語音時整塊已經在動，再疊動畫會被擋下並丟錯 */
  window.__ntBump = (e, delay) => { if (!e || !e.isConnected || !e.offsetWidth || document.documentElement.classList.contains('v15vt')) return; if (num(getComputedStyle(e).scale) !== 1) return; e.animate([{ scale: '1' }, { scale: '1.07', offset: .35 }, { scale: '1' }], { duration: 320, delay: delay || 0, easing: 'ease-in-out' }); };

  /* 選單、設定、課堂重點的進出：全部交給 app/fluid.js 那一種（淡入加一點點移動，收起倒著放） */
  const H = document.documentElement, on = e => e.classList.contains('on');
  const MENU = { lnMenu: () => H.classList.contains('lnM'), lnPgM: () => H.classList.contains('lnO'), agMenu: () => document.body.classList.contains('agmenu'), nqMoreM: on, nqImgMenu: on, v5Pop: e => e.classList.contains('open'), settings: e => e.classList.contains('show'), clov: e => e.classList.contains('show'), ntAgentPanel: on }, open = {}, src = {}, watch = new WeakSet();
  function flowIn(m, id) {
    const F = window.__ntFluid; if (m.__fl && m.__fl.end && F && F.busy(m)) { m.classList.remove('lnBye'); ['visibility', 'pointer-events', 'z-index'].forEach(k => m.style.removeProperty(k)); m.__fl = F.open(m) && { cancel: () => F.stop(m) }; return; }   /* 收到一半又打開：從現在的位置和速度走回去，不要先藏起來再重來 */
    m.__fl && m.__fl.end && m.__fl.end(); if (!m.offsetWidth) return; const s = at && performance.now() - at.n < 1200 && !m.contains(at.t) ? at.t : null; src[id] = s;
    if (window.__ntFluid && window.__ntFluid.open(m, { src: s })) m.__fl = { cancel: () => window.__ntFluid.stop(m) };
  }
  function flowOut(m, id) {
    m.classList.add('lnBye');   /* lnBye＝正在收：先留著打開時的排版，收完才真的藏 */
    const v = { visibility: 'visible', 'pointer-events': 'none', 'z-index': id === 'settings' ? '60' : '' }; for (const k in v) v[k] && m.style.setProperty(k, v[k], 'important');
    const w = window.__ntFluid && window.__ntFluid.close(m, { src: src[id] }), o = m.__fl = {}; src[id] = null;
    o.end = () => { if (m.__fl !== o) return; m.__fl = null; window.__ntFluid && window.__ntFluid.stop(m); m.style.setProperty('transition', 'none', 'important'); m.classList.remove('lnBye'); for (const k in v) m.style.removeProperty(k); requestAnimationFrame(() => requestAnimationFrame(() => { if (!window.__ntFluid || !window.__ntFluid.busy(m)) m.style.removeProperty('transition'); })); };
    w ? w.finished.then(o.end) : o.end();
  }
  function check() { for (const id in MENU) { const m = document.getElementById(id); if (!m) continue; if (!watch.has(m)) { watch.add(m); mo.observe(m, { attributes: true, attributeFilter: ['class'] }); } const o = MENU[id](m); if (o === !!open[id]) continue; open[id] = o; if (o) requestAnimationFrame(() => open[id] && flowIn(m, id)); else flowOut(m, id); } }
  const mo = new MutationObserver(check); const eye = () => { mo.observe(H, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] }); }; document.body ? eye() : addEventListener('DOMContentLoaded', eye);
  const menus = () => addEventListener('click', () => requestAnimationFrame(check), { once: true, capture: true });

  /* 選單收起時會往鍵縮回去，光圈是固定在畫面上的，不先收掉會在原地留下一條灰的 */
  window.__ntRipOff = el => rips.forEach(n => { if (n.__t && el.contains(n.__t) && !n.__off) n.__off = n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 70, fill: 'forwards' }); });
  const RIP = 100; let rips = [], ri = 0;
  let at = null;
  addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const t = e.target.closest && e.target.closest('button,[role=button],[role=menuitem],[role=switch],[role=tab],a[href],summary,select');
    if (!t || t.disabled || t.closest('canvas,#sbOv')) return;
    /* 先一次量完，再一次動：同一個點擊裡寫完樣式又量位置，整頁會多算一次 */
    const r = t.getBoundingClientRect(), cs = getComputedStyle(t), c = cs.color, rad = cs.borderRadius; let ic = null; at = { t, x: r.left + r.width / 2, y: r.top + r.height / 2, n: performance.now() }; window.__ntTap = at;
    const sl = slide(t); menus();
    if (t.tagName !== 'SELECT') try { ic = press(t, r, cs, e); } catch (x) {}
    if (rips.length < 2) { const n = document.createElement('div'), b = document.createElement('div'); n.style.cssText = FIX + 'overflow:hidden;contain:strict'; b.style.cssText = `position:absolute;left:0;top:0;border-radius:50%;width:${RIP}px;height:${RIP}px;opacity:0`; n.dataset.moGhost = n.dataset.nqGhost = '1'; n.append(b); document.body.appendChild(n); rips.push(n);   /* 標記起來，不要被當成新視窗再做一次進場（第一次點會歪掉 5 px，還多算一次） */
    }
    const rd0 = /^0(px|%)?$/.test(rad) ? '12px' : rad, own = window.__ntFeel && window.__ntFeel.tap(r, rd0, e.clientX, e.clientY, !!sl);   /* 每種外觀自己的反應（feel.js）；沒有的才用這圈光 */
    if (!own) {const rip = rips[ri++ % rips.length], k = Math.min(3.4, Math.max(.48, Math.hypot(r.width, r.height) * 1.3 / RIP)), tr = `translate(${e.clientX - r.left - RIP / 2}px,${e.clientY - r.top - RIP / 2}px) scale(`, dot1 = (rip.__t = t, rip.__off && rip.__off.cancel(), rip.__off = null, rip.firstChild), op = sl ? .08 : .22;   /* 有底會滑過來的分頁，光圈很淡就好，不然填滿按鍵又像第二塊底 */
    /* 光圈只在這顆鍵裡面：外面包一層和鍵一樣大、一樣圓角的框 */
    Object.assign(rip.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: /^0(px|%)?$/.test(rad) ? '12px' : rad }); dot1.style.background = c;
    rip.__a && rip.__a.cancel(); rip.__a = play(dot1, [{ transform: tr + k * .15 + ')', opacity: op }, { transform: tr + k + ')', opacity: 0 }], { duration: 480, easing: EZ }); }
    if (t.id === 'vbtn') {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = Math.max(r.width, r.height) / 2;
      const dark = (document.body.dataset.theme || document.documentElement.dataset.theme) === 'ntd';
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + Math.random() * .3, d1 = R + 22 + Math.random() * 14;
        dot(cx + Math.cos(a) * (R + 2), cy + Math.sin(a) * (R + 2), cx + Math.cos(a) * d1, cy + Math.sin(a) * d1, dark ? '#e3c48d' : 'currentColor');
      }
    }
    /* 開關鍵換圖示（靜音、播放／暫停…）原本是瞬間換：按下後 0.8 秒內圖示被換掉，就讓新圖示從小彈出 */
    if (window.MutationObserver && !t.closest('canvas')) {
      const mo = new MutationObserver(ms => {
        if (!ms.some(m => m.type === 'childList' ? [...m.addedNodes].some(n => n.nodeName === 'svg' || (n.querySelector && n.querySelector('svg'))) : m.target.nodeName !== 'BUTTON')) return;
        mo.disconnect(); ic && ic.cancel();
        const g = t.querySelector('svg');
        g && g.animate([{ transform: 'scale(.5) rotate(-12deg)', opacity: .2 }, { transform: 'scale(1.08)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: EZ });
      });
      mo.observe(t, { childList: true, subtree: true, attributes: true, attributeFilter: ['d', 'href'] });
      setTimeout(() => mo.disconnect(), 800);
    }
  }, { capture: true, passive: true });
})();
