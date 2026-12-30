/* 平板的「返回」（手勢或返回鍵）：以前按下去整個 App 就退出，正在上的課也斷了。
   改成先收起最上面那一層（視窗、選單、放大的圖、檔案頁），沒有東西可收時才問「再按一次離開」。
   做法：碰過畫面後放一格假的瀏覽紀錄，返回時先吃掉那一格。外框和手機版共用，localStorage nt_back=0 關掉。
   12/29：沒有東西可收時，回到上一個畫面（檔案頁的哪個資料夾、捲到哪裡、哪一本筆記、學習、並排），都退完才問「再按一次離開」。
   平板 App 的返回鍵不會動到網頁的瀏覽紀錄，外殼直接叫 window.__ntBack()：1＝處理好了，0＝可以離開。 */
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
  /* 走過的畫面。不輪詢：每次手指按下去的那一刻記「現在在哪」，跟上次不同就是換過畫面。
     自己走回上一個畫面（例如學習、筆記來回切）就把那一格拿掉，不會越疊越長。 */
  const past = []; let now = null, busy = 0;
  const $ = id => document.getElementById(id), nw = () => { const e = $('fN'); return e && e.contentWindow; };
  const key = p => p.at + '|' + (p.files ? 'f:' + p.sel : p.nb || '');
  const where = () => { try { const c = document.body.classList; if (document.documentElement.classList.contains('ntFirst')) return null;
    const p = { at: c.contains('S') ? 'split' : c.contains('L') ? 'tutor' : 'notes' }; if (p.at === 'tutor') return p;
    const w = nw(), s = w.__hnqLib().get(); if (!s.ready) return null;
    if (w.__ntFiles.shown()) { p.files = 1; p.sel = w.__ntFilesApi.sel(); const l = w.document.getElementById('nfList'); p.y = l ? l.scrollTop : 0; }
    else { p.nb = s.currentId; p.lib = w.__nqMode ? w.__nqMode() : ''; } return p; } catch (e) { return null; } };
  const mark = () => { if (busy > Date.now()) return; const p = where(); if (!p) return;
    if (now && key(p) !== key(now)) { const t = past[past.length - 1]; if (t && key(t) === key(p)) past.pop(); else { past.push(now); if (past.length > 40) past.shift(); } }
    now = p; };
  /* 筆記本已經丟掉就不能回去了 */
  const alive = p => { if (!p.nb) return true; try { const w = nw(), m = w.__nqMode ? w.__nqMode() : ''; if (m !== p.lib) return true; const n = w.__hnqLib().get().index.notebooks.find(x => x.id === p.nb); return !!n && !n.trashedAt; } catch (e) { return false; } };
  const go = async p => { const w = nw(), at = () => (where() || {}).at, br = window.__v5Bridge(window);
    if (p.at === 'tutor') { br.go('tutor'); return; }
    const F = w.__ntFiles, A = w.__ntFilesApi;
    if (p.files) {
      if (at() !== p.at) { if (p.at === 'split') $('bSplit').click(); else if (!F.shown() || at() === 'split') { $('bFolder').click(); } }
      if (p.at === 'split' ? !F.shown() : at() === 'notes' && !F.shown()) { if (p.at === 'split') F.show(); else $('bFolder').click(); }
      for (let i = 0; i < 20 && !F.shown(); i++) await new Promise(r => setTimeout(r, 30));
      if (A.sel() !== p.sel) A.go(p.sel); const l = w.document.getElementById('nfList'); if (l && p.y) l.scrollTop = p.y; return; }
    /* 先把那一本換好再收檔案頁，不會先閃過另一本 */
    if (w.__nqMode && w.__nqMode() !== p.lib) await A.switchTo(p.lib);
    if (w.__hnqLib().get().currentId !== p.nb) await w.__hnqOpen(p.nb);
    if (at() !== p.at) { if (p.at === 'split') $('bSplit').click(); else br.go('notes'); }
    else if (F.shown()) { if (p.at === 'split') F.hide(); else $('bFolder').click(); } };
  const nav = () => { if (!fr().length) return false; if (busy > Date.now()) return true; mark(); if (!now) return false;
    let p; do p = past.pop(); while (p && (!alive(p) || key(p) === key(now)));
    /* 一打開就在某一本筆記裡（上次停在那裡）：上一層是檔案頁 */
    if (!p && now.at === 'notes' && !now.files) p = { at: 'notes', files: 1, sel: nw().__ntFilesApi.sel() };
    if (!p) return false;
    busy = Date.now() + 5000; const end = () => { now = p; busy = Date.now() + 250; }; go(p).then(end, end); return true; };
  const back = () => { let done = shut(window); for (const w of live()) if (!done) done = shut(w); return done || nav(); };
  addEventListener('popstate', () => { if (me()) return; if (back()) arm(); else { toast(); last = Date.now(); } });
  window.__ntBack = () => { if (back()) { last = 0; return 1; } if (Date.now() - last < 2200) { last = 0; return 0; } last = Date.now(); toast(); return 1; };
  /* 手機 APK 的返回鍵走 __pkBack：原本只認得設定和打字列，補上其他視窗 */
  if (!fr().length) { const p = window.__pkBack; window.__pkBack = () => !!(p && p()) || shut(window); }
  const hook = w => { esc(w); try { w.addEventListener('pointerdown', () => { arm(); if (fr().length) mark(); }, { capture: true, passive: true }); } catch (e) {} };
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
