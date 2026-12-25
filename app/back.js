/* 平板的「返回」（手勢或返回鍵）：以前按下去整個 App 就退出，正在上的課也斷了。
   改成先收起最上面那一層（視窗、選單、放大的圖、檔案頁），沒有東西可收時才問「再按一次離開」。
   做法：碰過畫面後放一格假的瀏覽紀錄，返回時先吃掉那一格。外框和手機版共用，localStorage nt_back=0 關掉。 */
(() => {
  try { if (localStorage.getItem('nt_back') === '0') return; } catch (e) {}
  const fr = () => [...document.querySelectorAll('iframe.fr')], me = () => (history.state || {}).ntBack === 1;
  const live = () => fr().filter(e => getComputedStyle(e).pointerEvents !== 'none').map(e => e.contentWindow);
  const arm = () => { if (!me()) try { history.pushState({ ntBack: 1 }, ''); } catch (e) {} };
  const seen = e => { if (!e) return false; const b = e.getBoundingClientRect(); if (b.width < 4 || b.height < 4) return false; const w = e.ownerDocument.defaultView, x = b.left + b.width / 2, y = b.top + b.height / 2; if (x < 0 || y < 0 || x > w.innerWidth || y > w.innerHeight) return false; const h = e.ownerDocument.elementFromPoint(x, y); return !!h && (e === h || e.contains(h)); };
  const X = '[aria-label^="關閉"],[aria-label^="收起視窗"],[data-a=x],#nfDlg.on [data-x="0"],#setx,#sclose,button.x';
  /* 沒有叉叉的：點外面就收的選單、放大的圖 */
  const tap = w => { w.document.body.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true })); return true; };
  const own = [
    w => w.__ntLine && w.document.documentElement.classList.contains('lnM') && (w.__ntLine.more(false), true),
    w => w.document.documentElement.classList.contains('lnO') && tap(w),
    w => { const p = w.document.body.classList.contains('agmenu') && w.document.getElementById('agPlus'); return p && (p.click(), true); },
    w => { const b = w.document.querySelector('#nfDlg.on.lnAt [data-x="0"]'); return b && (b.click(), true); },
    w => w.document.querySelector('#v5Pop.open') && tap(w),
    w => w.document.querySelector('#nqMoreM.on,#nqImgMenu.on,#nqPBM.on,#nqFind.on') && (w.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), true),
    w => { const L = w.__ntLine, t = L && L.st && L.st(); return t && (t.z ? (L.unzoom(), true) : t.sel >= 0 && (L.hide(), true)); }];
  const shut = w => { let d; try { d = w.document; if (!d.body) return false; } catch (e) { return false; }
    for (const f of own) try { if (f(w)) return true; } catch (e) {}
    const b = [...d.querySelectorAll(X)].filter(seen).pop(); if (b) { b.click(); return true; }
    const ai = d.querySelector('#nqAI[aria-pressed="true"]'); if (ai && !d.documentElement.classList.contains('nt-files')) { ai.click(); return true; }   /* 筆記的對話列 */
    return false; };
  let bye = null, last = 0;
  const toast = () => { if (!bye) { bye = document.createElement('div'); bye.setAttribute('role', 'status'); bye.textContent = '再按一次返回就離開'; bye.style.cssText = 'position:fixed;z-index:2147483600;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 132px);translate:-50% 0;padding:13px 22px;border-radius:24px;background:rgba(38,34,28,.92);color:#fdf6e6;font:600 15px/1.4 "Noto Sans TC","PingFang TC",system-ui,sans-serif;box-shadow:0 12px 30px -10px rgba(40,28,8,.5);pointer-events:none;opacity:0;transition:opacity .25s ease'; document.body.append(bye); bye.offsetWidth; }
    bye.style.opacity = 1; clearTimeout(toast.t); toast.t = setTimeout(() => { bye.style.opacity = 0; }, 2200); };
  addEventListener('popstate', () => { if (me()) return;
    const f = fr(), ws = live(); let done = shut(window);
    for (const w of ws) if (!done) done = shut(w);
    if (!done && f.length) { const b = document.getElementById('bFolder'); if (b && b.classList.contains('on')) { b.click(); done = true; } }
    if (done) arm(); else toast(); });
  /* 手機 APK 的返回鍵走 __pkBack：原本只認得設定和打字列，補上其他視窗 */
  if (!fr().length) { const p = window.__pkBack; window.__pkBack = () => !!(p && p()) || shut(window); }
  const hook = w => { esc(w); try { w.addEventListener('pointerdown', arm, { capture: true, passive: true }); } catch (e) {} };
  /* 接鍵盤的平板：Esc 也收最上面那個視窗。先讓視窗自己的 Esc 處理，還開著才按它的叉叉；正在打字時不管 */
  const top = w => [...w.document.querySelectorAll(X)].filter(seen).pop();
  const esc = w => { try { w.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.isComposing || e.repeat) return; const t = e.target, o = w !== window && top(window);
    if (o) { e.stopImmediatePropagation(); o.click(); return; }   /* 外框的視窗（外觀、設定）蓋在上面，焦點還留在裡面那一頁：先收外框的 */
    let b = top(w);
    if (!b && w === window && fr().length) { for (const q of live()) if (shut(q)) return; return; }   /* 焦點還在外框：直接收裡面那一頁的 */
    if (!b || t && t.matches && t.matches('input,textarea,[contenteditable]') && t.value !== '') return;
    setTimeout(() => { if (b.isConnected && top(w) === b) b.click(); }, 140); }, true); } catch (e) {} };
  hook(window); fr().forEach(e => e.addEventListener('load', () => hook(e.contentWindow)));
})();
