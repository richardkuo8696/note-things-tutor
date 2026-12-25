/* 點擊回饋（12/20 Richard：所有互動都有動畫、按下去就感覺得到）：外框、學習（MIX A）、筆記三頁共用。
   點任何按鈕，從手指位置擴散一圈淡光；語音鍵按下再往外噴一圈小光點。
   只用 Web Animations，不加樣式表（筆記頁會改寫樣式表）、不碰畫布與畫板。
   localStorage nt_ui2=0 或系統「減少動態效果」時不做。 */
(() => {
  /* 12/21 他手機截圖：按＋之後，＋鍵上蓋一塊淡藍色菱形。根因：Android WebView 預設的點擊藍框（tap highlight）；
     全域只對 button 設了透明，但＋鍵等自訂鍵用 all:unset（id 優先權更高）把它還原成「繼承」→ 一路繼承到預設藍色，
     ＋又轉 45 度變×，藍框跟著轉成菱形。改在最上層 html 設透明，所有元素繼承到的都是透明（點擊回饋由下面的光圈負責） */
  try { document.documentElement.style.setProperty('-webkit-tap-highlight-color', 'transparent'); } catch (e) {}
  try { if (localStorage.getItem('nt_ui2') === '0') return; } catch (e) {}
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const EZ = 'cubic-bezier(.2,.8,.2,1)';
  const FIX = 'position:fixed;left:0;top:0;border-radius:50%;pointer-events:none;z-index:2147483000;';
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
  const DN = 80, UP = 440;   /* 壓下、彈回各幾毫秒 */
  const spring = t => Math.exp(-6.2 * t) * Math.cos(9.4 * t);   /* 1 → 0，中間越過一次再停 */
  const N = 16, SP = Array.from({ length: N + 1 }, (_, i) => i === N ? 0 : spring(i / N));
  const seq = f => [{ v: 0, offset: 0 }, ...SP.map((v, i) => ({ v, offset: (DN + UP * i / N) / (DN + UP) }))].map((k, i) => Object.assign(f(k.v), { offset: k.offset, easing: i ? 'linear' : 'cubic-bezier(.3,0,.3,1)' }));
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
    const M = Math.max(r.width, r.height), S = Math.max(.88, 1 - (4 + M * .012) / M), m = Math.min(e.clientX - r.left, r.right - e.clientX, e.clientY - r.top, r.bottom - e.clientY);
    /* transform 固定住：筆記的鍵自己也寫了按下縮小，兩個疊在一起會縮太多 */
    const L = []; if (m > 3 || e.pointerType === 'touch') { const tf = /^matrix\([\d.]+, 0, 0, [\d.]+, 0, 0\)$/.test(cs.transform) ? 'none' : cs.transform, a = t.animate(seq(v => ({ scale: String(b * (1 - (1 - S) * v)), transform: tf })), { duration: DN + UP }); L.push(a); run.set(t, a); }   /* 滑鼠或筆按在最邊上就不縮，不然放開時已經在鍵外面，會變成沒按到 */
    const g = icon(t); g && L.push(g);
    cur = { L, tm: setTimeout(() => { if (L[0]) { L[0].pause(); L[0].currentTime = DN; } }, DN - 6) }; return g;
  }
  addEventListener('pointerup', free, { capture: true, passive: true }); addEventListener('pointercancel', free, { capture: true, passive: true }); addEventListener('blur', free);

  /* 同一排裡換選另一個：底色從舊的滑到新的，不是一個滅一個亮 */
  const isOn = e => e.classList.contains('on') || e.classList.contains('sel') || ['aria-pressed', 'aria-selected', 'aria-checked'].some(k => e.getAttribute(k) === 'true') || (e.hasAttribute('aria-current') && e.getAttribute('aria-current') !== 'false');
  const clear = c => /^(transparent|rgba\(0, 0, 0, 0\))$/.test(c.backgroundColor) && c.backgroundImage === 'none';
  function slide(t) {
    const p = t.parentElement; if (!p || p.children.length > 14 || isOn(t)) return; const o = [...p.children].find(e => e !== t && e.tagName === t.tagName && isOn(e)); if (!o) return;
    const a = o.getBoundingClientRect();
    const go = () => requestAnimationFrame(() => {
      if (!t.isConnected || !isOn(t) || isOn(o)) return; const z = t.getBoundingClientRect(), x = getComputedStyle(t); if (!z.width || !a.width) return;
      const w = t.offsetWidth, h = t.offsetHeight, dx = a.left + a.width / 2 - z.left - z.width / 2, dy = a.top + a.height / 2 - z.top - z.height / 2;
      setTimeout(() => {   /* 等顏色的漸變走完一點才拿得到新的底色 */
        if (!t.isConnected || !isOn(t)) return; const an = t.getAnimations().filter(q => q.transitionProperty && /background|shadow/.test(q.transitionProperty)); an.forEach(q => q.finish());
        if (clear(x)) return; const s = document.createElement('i'); s.setAttribute('aria-hidden', 'true');
        s.style.cssText = `position:absolute;left:${-t.clientLeft}px;top:${-t.clientTop}px;width:${w}px;height:${h}px;z-index:-1;pointer-events:none;border-radius:${x.borderRadius};background:${x.background};box-shadow:${x.boxShadow}`;
        const ps = x.position === 'static' && t.style.position; if (ps !== false) t.style.position = 'relative';
        t.append(s); const T = 400, hide = t.animate([{ background: 'transparent', boxShadow: 'none', isolation: 'isolate' }, { background: 'transparent', boxShadow: 'none', isolation: 'isolate' }], T);
        s.animate([{ transform: `translate(${dx}px,${dy}px) scale(${a.width / w},${a.height / h})` }, { transform: 'none' }], { duration: T, easing: 'cubic-bezier(.3,1.25,.4,1)' }); hide.onfinish = hide.oncancel = () => { s.remove(); if (ps !== false) t.style.position = ps; };
      }, 0);
    });
    t.addEventListener('click', go, { once: true }); setTimeout(() => t.removeEventListener('click', go), 900);
  }

  /* 選單打開時，裡面一列接一列滑進來（.06：筆記頁會把從 0 淡入改成從 0 放大） */
  const MENU = '#lnMenu,#agMenu,#nqMoreM,#nqImgMenu,#lnPgM,#nfDlg .nfOpts', seen = e => e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : e.offsetWidth > 0;
  function menus() {
    const was = new Set([...document.querySelectorAll(MENU)].filter(seen));
    const look = n => requestAnimationFrame(() => { const m = [...document.querySelectorAll(MENU)].find(e => !was.has(e) && seen(e)); if (!m) return n && look(n - 1);
      [...m.querySelectorAll('button,[role=menuitem]')].filter(b => b.offsetWidth).slice(0, 14).forEach((b, i) => b.animate([{ opacity: .06, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: 20 + i * 22, easing: EZ, fill: 'backwards' })); });
    addEventListener('click', () => look(3), { once: true, capture: true });
  }

  const RIP = 100; let rips = [], ri = 0;
  addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const t = e.target.closest && e.target.closest('button,[role=button],[role=menuitem],[role=switch],[role=tab],a[href],summary,select');
    if (!t || t.disabled || t.closest('canvas,#sbOv')) return;
    /* 先一次量完，再一次動：同一個點擊裡寫完樣式又量位置，整頁會多算一次 */
    const r = t.getBoundingClientRect(), cs = getComputedStyle(t), c = cs.color; let ic = null;
    slide(t); menus();
    if (t.tagName !== 'SELECT') try { ic = press(t, r, cs, e); } catch (x) {}
    if (rips.length < 2) { const n = document.createElement('div'); n.style.cssText = FIX + `width:${RIP}px;height:${RIP}px;opacity:0`; document.body.appendChild(n); rips.push(n); }
    const rip = rips[ri++ % rips.length], k = Math.min(1.6, Math.max(.48, Math.hypot(r.width, r.height) * 1.1 / RIP)), at = `translate(${e.clientX - RIP / 2}px,${e.clientY - RIP / 2}px) scale(`;
    rip.style.background = c;
    rip.animate([{ transform: at + k * .15 + ')', opacity: .22 }, { transform: at + k + ')', opacity: 0 }], { duration: 480, easing: EZ });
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
