/* 點擊回饋（12/20 Richard：所有互動都有動畫、按下去就感覺得到）：外框、學習（MIX A）、筆記三頁共用。
   點任何按鈕，從手指位置擴散一圈淡光；語音鍵按下再往外噴一圈小光點。
   只用一個共用的固定元素＋Web Animations，不改按鈕本身、不加樣式表（筆記頁會改寫樣式表）、不碰畫布與畫板。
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
  let rip = null;
  const dot = (x0, y0, x1, y1, c) => {
    const s = document.createElement('i');
    s.style.cssText = FIX + 'width:6px;height:6px;margin:-3px 0 0 -3px;background:' + c;
    document.body.appendChild(s);
    s.animate([{ transform: `translate(${x0}px,${y0}px)`, opacity: .85 }, { transform: `translate(${x1}px,${y1}px) scale(.2)`, opacity: 0 }],
      { duration: 520 + Math.random() * 160, easing: EZ }).onfinish = () => s.remove();
  };
  addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const t = e.target.closest && e.target.closest('button,[role=button],a[href],summary,select');
    if (!t || t.disabled || t.closest('canvas,#sbOv')) return;
    if (!rip) { rip = document.createElement('div'); rip.style.cssText = FIX + 'opacity:0'; document.body.appendChild(rip); }
    const r = t.getBoundingClientRect(), c = getComputedStyle(t).color;
    const d = Math.min(160, Math.max(48, Math.hypot(r.width, r.height) * 1.1)), x = e.clientX - d / 2, y = e.clientY - d / 2;
    rip.style.width = rip.style.height = d + 'px';
    rip.style.background = c;
    rip.animate([{ transform: `translate(${x}px,${y}px) scale(.15)`, opacity: .22 }, { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 0 }], { duration: 480, easing: EZ });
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
        mo.disconnect();
        const g = t.querySelector('svg');
        g && g.animate([{ transform: 'scale(.5) rotate(-12deg)', opacity: .2 }, { transform: 'scale(1.08)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: EZ });
      });
      mo.observe(t, { childList: true, subtree: true, attributes: true, attributeFilter: ['d', 'href'] });
      setTimeout(() => mo.disconnect(), 800);
    }
  }, { capture: true, passive: true });
})();
