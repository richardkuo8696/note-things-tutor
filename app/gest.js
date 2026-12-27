/* 熟悉的手勢（12/27 Richard：第一次打開先問原本用哪個筆記 App，手勢照舊；之後在設定改）。說明與來源在 app/gest.md
   nt_gest = own｜goodnotes｜samsung｜notability｜apple｜onenote（沒有＝own，和以前完全一樣）
   筆記頁：聽手指、套用；學習頁：設定裡的「筆記手勢」。開場畫面放一個空的 <div data-nt-gest>，這裡看 nt_from（選到的 App）自己填。
   不做「塗掉就擦除」「畫圈就選取」：這兩個手勢有專利訴訟（gest.md），沒問過律師前不要加。 */
(() => {
  if (window.__ntGest) return;
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const AND = /Android/.test(navigator.userAgent);
  /* two／three＝幾指點幾下；swipe＝三指左右滑；four＝四指點一下收起工具列；back＝擦完自動換回筆。只放官方說明查得到的 */
  const P = {
    own: { n: 'Note Things' },
    goodnotes: { n: 'Goodnotes', two: 2, three: 2 },
    samsung: { n: 'Samsung Notes', spen: 1 },
    notability: { n: 'Notability', two: 1, three: 1, swipe: 1, four: 1, back: 1 },
    apple: { n: 'Apple 備忘錄', swipe: 1 },
    onenote: { n: 'OneNote' }
  };
  const cur = () => { const k = get('nt_gest', 'own'); return P[k] ? k : 'own'; };
  const set = k => { if (!P[k]) return; put('nt_gest', k); apply(); document.querySelectorAll('.ntGe').forEach(e => e.__draw && e.__draw()); };
  const rows = k => { const p = P[k], L = [], t = n => n > 1 ? '點兩下' : '點一下';
    if (p.two) L.push(['兩指' + t(p.two), '復原']); if (p.three) L.push(['三指' + t(p.three), '重做']); if (k === 'own') L.push(['三指點一下', '重做']);
    if (p.swipe) L.push(['三指往左、往右滑', '復原、重做']); if (p.four) L.push(['四指點一下', '收起工具列']);
    if (AND) L.push(['按住筆側鍵', '橡皮擦']); if (k === 'own') L.push(['筆尖按住不動', '橡皮擦']);
    if (p.back) L.push(['擦完', '自動換回筆']); L.push(['畫完停住', '變成標準形狀']); L.push(['兩指', '縮放、移動']); return L; };

  /* ---------- 套用到筆記引擎 ---------- */
  function apply() {
    const M = window.__hnqSet; if (!M) return; const k = cur(), on = get('nt_gest_on', 'own');
    if (k !== 'own' && on === 'own') { const s = M.get(); put('nt_gest_old', JSON.stringify({ e: s.eraserSwitch, t: s.gestures.threeFingerTap, c: get('nqp:spenClick', ''), h: get('nqp:spenHold', '') })); }
    if (k === 'own') { if (on === 'own') return; let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {}
      M.set(s => ({ ...s, eraserSwitch: o.e || 'hold', gestures: { ...s.gestures, threeFingerTap: o.t || 'redo' } })); put('nqp:spenClick', o.c || null); put('nqp:spenHold', o.h || null); put('nt_gest_old', null); }
    else { const s = M.get(); if (s.eraserSwitch !== 'button' || s.gestures.threeFingerTap !== 'none') M.set(s => ({ ...s, eraserSwitch: 'button', gestures: { ...s.gestures, threeFingerTap: 'none' } }));   /* 三指改由這裡判斷，引擎那個關掉，不然會做兩次 */
      let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {} put('nqp:spenClick', P[k].spen ? 'off' : o.c || null); put('nqp:spenHold', P[k].spen ? 'eraser' : o.h || null); }
    put('nt_gest_on', k);
  }

  /* ---------- 手指：剛寫完、手掌、不是同時落下的都不算 ---------- */
  if (window.LINE_PAGE === 'notes') {
    let G = null, last = null, penT = -1e9, penOn = false, rub = false; const act = a => window.__nqAct && window.__nqAct(a);
    const paper = e => { const E = window.__hnqEditor && window.__hnqEditor(); return !!(E && E.host && e.target && e.target.tagName === 'CANVAS' && E.host.contains(e.target)); };
    const TAP = 350, GAP = 450;
    addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') { if (e.pointerType === 'pen') { penOn = true; penT = performance.now(); if (G) G.ok = false; last = null; } rub = paper(e) && !!P[cur()].back; return; }
      if (cur() === 'own' || !paper(e)) return; const now = performance.now();
      if (!G) G = { t: now, on: new Map(), max: 0, ok: !penOn && now - penT > 700, far: false };
      if (now - G.t > 250 || (e.width || 0) > 38 || (e.height || 0) > 38) G.ok = false;
      G.on.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); G.max = Math.max(G.max, G.on.size);
      if (G.ok && G.max >= 3 && P[cur()].swipe) G.hold = true;
    }, true);
    addEventListener('pointermove', e => {
      if (e.pointerType === 'pen') { penT = performance.now(); return; } if (!G) return; const f = G.on.get(e.pointerId); if (!f) return;
      f.x = e.clientX; f.y = e.clientY; if (Math.hypot(f.x - f.x0, f.y - f.y0) > 12) G.far = true;
      if (G.hold && G.ok) e.stopPropagation();   /* 三指滑動時頁面不要跟著跑 */
    }, true);
    const up = e => {
      if (e.pointerType !== 'touch') {
        if (e.pointerType === 'pen') { penOn = false; penT = performance.now(); }
        if (rub) { rub = false; const U = window.__hnqUI, sw = window.__nqSpenState && window.__nqSpenState().swapped; if (U && U.get().tool === 'eraser' && !sw) setTimeout(() => U.get().tool === 'eraser' && U.set(s => ({ ...s, tool: s.lastInkTool || 'pen' })), 0); }
        return; }
      if (!G) return; const f = G.on.get(e.pointerId); if (!f) return; if (e.type === 'pointercancel') G.ok = false;
      G.all = (G.all || []).concat({ x: f.x - f.x0, y: f.y - f.y0 }); G.on.delete(e.pointerId); if (G.on.size) return;
      const g = G, now = performance.now(), p = P[cur()], dt = now - g.t; G = null; if (!g.ok || g.max < 2) { last = null; return; }
      if (!g.far && dt < TAP) {
        const n = g.max, need = n === 2 ? p.two : n === 3 ? p.three : n === 4 ? p.four : 0, a = n === 2 ? 'undo' : n === 3 ? 'redo' : 'toggleToolbar'; if (!need) { last = null; return; }
        if (need === 1 || (last && last.n === n && g.t - last.t < GAP)) { last = null; act(a); } else last = { n, t: now };
        return; }
      last = null;
      if (g.max === 3 && p.swipe && dt < 700 && g.all.length === 3) { const d = Math.sign(g.all[0].x); if (g.all.every(q => q.x * d > 50 && Math.abs(q.x) > 2 * Math.abs(q.y))) act(d < 0 ? 'undo' : 'redo'); }
    };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    let n = 0; const boot = setInterval(() => { if (window.__hnqSet) { clearInterval(boot); apply(); } else if (++n > 200) clearInterval(boot); }, 150);
  }
  addEventListener('storage', e => { if (e.key === 'nt_gest') { apply(); document.querySelectorAll('.ntGe').forEach(x => x.__draw && x.__draw()); } });

  /* ---------- 畫面：選一個，下面列出會有的手勢 ---------- */
  const css = document.createElement('style'); css.id = 'ntGeCss';
  css.textContent = `.ntGe{text-align:left}.ntGe .ntGeC{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}
  html body .ntGe.ntGe .ntGeC button{all:unset;box-sizing:border-box;min-height:44px;padding:0 18px;border-radius:22px;display:inline-flex;align-items:center;font-size:15px;font-weight:500;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));-webkit-tap-highlight-color:transparent;transition:scale .15s}
  html body .ntGe.ntGe .ntGeC button:active{scale:.96}html body .ntGe.ntGe .ntGeC button[aria-checked=true]:not(#_#_#_#_){font-weight:600;background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important}
  html body .ntGe.ntGe .ntGeC button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}
  .ntGe dl{margin:0;display:grid;grid-template-columns:max-content 1fr;font-size:15px;line-height:1.5}.ntGe dt,.ntGe dd{margin:0;padding:10px 0;border-top:1px solid var(--gdFl,rgba(127,127,127,.22))}.ntGe dt{padding-right:28px;font-weight:600}.ntGe dt:first-of-type,.ntGe dd:first-of-type{border-top:0}
  .ntGe .ntGeT{margin:14px 0 0;font-size:12px;line-height:1.5;opacity:.66}`;
  (document.head || document.documentElement).append(css);
  /* from：開場用，只給「原本的」和「Note Things」兩個選；不給就列出全部（設定） */
  function mount(el, from) {
    if (!el) return; el.classList.add('ntGe'); const keys = from && P[from] && from !== 'own' ? [from, 'own'] : Object.keys(P); if (from && P[from] && get('nt_gest_from') !== from) { put('nt_gest_from', from); set(from); }   /* 重畫時不要蓋掉他剛改選的 */
    el.innerHTML = '<div class="ntGeC" role="radiogroup" aria-label="筆記手勢"></div><dl></dl><p class="ntGeT">各名稱為其所有者的商標，Note Things 與他們沒有合作關係。</p>'; const c = el.firstChild, dl = el.children[1];
    keys.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'radio'); b.textContent = P[k].n; b.onclick = e => { e.stopPropagation(); set(k); }; c.append(b); });
    el.__draw = () => { const k = cur(); [...c.children].forEach(b => b.setAttribute('aria-checked', b.dataset.k === k)); dl.replaceChildren(...rows(k).flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); };
    el.__draw();
  }
  /* 開場、「從其他 App 搬過來」（app/move.js）留的空位：一出現就填。用動畫事件偵測，不必一直盯著整頁 */
  css.textContent += '@keyframes ntGeIn{from{outline-color:transparent}to{outline-color:transparent}}[data-nt-gest]:empty{display:block;min-height:1px;animation:ntGeIn .01s!important}[data-nt-gest]{margin-top:22px}';
  addEventListener('animationstart', e => { if (e.animationName === 'ntGeIn' && get('nt_from')) mount(e.target, get('nt_from')); }, true);
  window.__ntGest = { mount, set, cur, apps: Object.keys(P) };

  /* ---------- 設定：平板的學習頁（筆記頁在旁邊那一頁）；手機沒有筆記頁，不放 ---------- */
  if (window.LINE_PAGE === 'learn' && parent !== window) {
    let n = 0; const go = () => { const s = document.getElementById('settings'), a = s && s.querySelector('#u2Adv'); if (!a) { if (++n < 60) setTimeout(go, 500); return; }
      if (s.querySelector('.ntGestBlk')) return; const d = document.createElement('div'); d.className = 'ntGestBlk'; d.innerHTML = '<b>筆記手勢</b><div></div>'; mount(d.lastChild); a.before(d); };
    setTimeout(go, 1500);
  }
})();
