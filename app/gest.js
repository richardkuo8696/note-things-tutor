/* 熟悉的手勢（12/27 Richard：第一次打開先問原本用哪個筆記 App，手勢照舊；之後在設定改）。說明與來源在 app/gest.md
   nt_gest = own｜goodnotes｜samsung｜notability｜apple｜onenote（沒有＝own，和以前完全一樣）
   筆記頁：聽手指、套用；學習頁：設定裡的「筆記操作」。開場畫面放一個空的 <div data-nt-gest>，這裡看 nt_from（選到的 App）自己填。
   「塗一塗擦掉」獨立在 app/scratch.js，可以整個拿掉；「畫圈就選取」不做：這兩個手勢有專利訴訟（gest.md）。 */
(() => {
  if (window.__ntGest) return;
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const AND = /Android/.test(navigator.userAgent);
  /* tb＝工具列多放哪幾顆；pp＝紙張面板最前面放哪幾種（都是引擎自己畫的線）。two／three＝幾指點幾下；swipe＝三指左右滑；four＝四指點一下收起工具列；back＝擦完自動換回筆。只放官方說明查得到的。這裡的鍵只是內部代號，畫面上的名稱和小動畫在 app/opstyle.js */
  const P = {
    own: {},
    goodnotes: { two: 2, three: 2, tb: ['tape', 'shape', 'text', 'laser', 'note', 'zoom', 'ruler'], pp: ['blank', 'dots', 'grid', ['lines', 24], ['lines', 36], 'cornell'] },
    samsung: { spen: 1, tb: ['note', 'conv', 'text', 'zoom', 'shape'], pp: ['blank', ['lines', 28], ['lines', 40], 'grid', 'dots', 'staff'] },
    notability: { two: 1, three: 1, swipe: 1, four: 1, back: 1, tb: ['tape', 'text', 'zoom', 'note', 'ruler', 'laser'], pp: ['blank', ['lines', 30], 'grid', 'dots', ['grid', 40], ['dots', 40]] },
    apple: { swipe: 1, tb: ['ruler', 'text', 'conv'], pp: ['blank', ['lines', 24], ['lines', 34], ['lines', 46], ['grid', 22], ['grid', 40]] },
    onenote: { tb: ['shape', 'text', 'ruler', 'laser'], pp: ['blank', ['lines', 24], ['lines', 34], ['grid', 18], ['grid', 28], ['grid', 44]] }
  };
  const I = d => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const TL = { shape: ['形狀'],   /* 引擎本來就有，平常收在「更多」 */
    text: ['文字方塊', I('<path d="M5 7V5h14v2M12 5v14M9.500 19h5"/>'), () => window.__nqTextBox()],
    ruler: ['直尺', I('<path d="M3.500 15.500 15.500 3.500l5 5-12 12z"/><path d="m7 12 2 2M10 9l2.500 2.500M13 6l2 2"/>'), () => window.__nqToolbox('ruler')],
    laser: ['雷射筆', I('<path d="m4 20 8.500-8.500"/><circle cx="15.500" cy="8.500" r="2"/><path d="M15.500 2.800v1.400M21.200 8.500h-1.400M19.500 4.500l-1 1M19.500 12.500l-1-1"/>'), () => window.__nqLaserSet(!H.classList.contains('nq-laser'))],
    conv: ['手寫轉文字', I('<path d="M4 7V5h10v2M9 5v12M6.500 17h5"/><path d="M15 12.500c1.500-1.200 2.600-1.200 3.400 0 .7 1-.3 2.600-1.900 3.500h3"/>'), () => window.__nqToolbox('text')],
    tape: ['膠帶', I('<path d="M3 9h18v6H3z"/><path d="m7 15 4-6M12 15l4-6"/>'), () => window.__nqStick.tape()],
    note: ['便利貼', I('<path d="M4.500 4.500h15v9.500l-5.500 5.500H4.500z"/><path d="M19.500 14H14v5.500M8 9h8"/>'), () => window.__nqStick.note()],
    zoom: ['放大書寫', I('<rect x="3" y="10.500" width="18" height="10" rx="2.500"/><path d="M6.500 16.500c1.300-3.200 2.700-3.200 3.400-.6s2 2.600 3.200-.4M14.500 3.500H21v3.300h-6.500z"/>'), () => window.__nqZoom()],
    table: ['表格', I('<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M3.500 10h17M3.500 14.500h17M9.500 5v14M15 5v14"/>'), () => window.__nqInsert.table()],
    axes: ['座標軸', I('<path d="M5 20V4M5 4 3 6.500M5 4l2 2.500M4 19h17M21 19l-2.500-2M21 19l-2.500 2"/>'), () => window.__nqInsert.axes()] };
  /* 工具列上本來就有、收在「更多」裡的鍵：釘上去時按下＝代按原本那顆 */
  const VIA = { snap: '框選截圖', stamp: '印章', paper: '紙張', calc: '計算機', review: '複習' }; for (const k in VIA) TL[k] = [VIA[k], '', () => press(VIA[k])];
  /* 平常就在上面的；筆、橡皮擦、插入圖片、更多固定，不給拿掉 */
  const STD = { hl: '螢光筆', lasso: '套索', ai: 'AI 筆', undo: '復原', redo: '重做' }, SK = Object.keys(STD);
  const navEl = () => document.querySelector('main > nav[aria-label="工具列"]'), press = l => { const b = navEl() && navEl().querySelector('button[aria-label="' + l + '"]'); if (!b) return; H.classList.add('nq-moreopen'); b.click(); setTimeout(() => H.classList.remove('nq-moreopen'), 400); };
  const H = document.documentElement, PN = { blank: '空白', dots: '點格', grid: '方格', lines: '橫線', cornell: '康乃爾', staff: '五線譜' };
  const cur = () => { const k = get('nt_gest', 'own'); return P[k] ? k : 'own'; };
  /* 釘在上方的：每種操作各記一份 nt_pin_<App>；沒改過＝現在的樣子加上那個 App 才有的（預設版一顆都不多） */
  const def = k => [...SK, ...(P[k].tb || [])], mine = k => { try { const a = JSON.parse(get('nt_pin_' + k, 'null')); return Array.isArray(a) ? a.filter(x => STD[x] || TL[x]) : null; } catch (e) { return null; } }, pinned = k => mine(k) || def(k);
  const pin = x => { const k = cur(), a = x == null ? null : pinned(k).includes(x) ? pinned(k).filter(y => y !== x) : [...pinned(k), x]; put('nt_pin_' + k, a && [...a].sort().join() !== def(k).sort().join() ? JSON.stringify(a) : null); pins(); redraw(); }, redraw = () => document.querySelectorAll('.ntGe').forEach(e => e.__draw && e.__draw());
  const set = k => { if (!P[k]) return; put('nt_gest', k); apply(); document.querySelectorAll('.ntGe').forEach(e => e.__draw && e.__draw()); };
  const rows = k => { const p = P[k], L = [], t = n => n > 1 ? '點兩下' : '點一下';
    if (p.two) L.push(['兩指' + t(p.two), '復原']); if (p.three) L.push(['三指' + t(p.three), '重做']); if (k === 'own') L.push(['三指點一下', '重做']);
    if (p.swipe) L.push(['三指往左、往右滑', '復原、重做']); if (p.four) L.push(['四指點一下', '收起工具列']);
    if (AND) L.push(['按住筆側鍵', '橡皮擦']); if (k === 'own') L.push(['筆尖按住不動', '橡皮擦']);
    if (p.back) L.push(['擦完', '自動換回筆']); const R = window.__ntRub; if (R && R.on(k)) L.push(R.row(k)); L.push(['畫完停住', '變成標準形狀']); L.push(['兩指', '縮放、移動']); if (p.tb) L.unshift(['工具列多了', p.tb.map(k => TL[k][0]).join('、')]); return L; };

  /* ---------- 套用到筆記引擎 ---------- */
  function apply() {
    const M = window.__hnqSet; if (!M) return; const k = cur(), on = get('nt_gest_on', 'own');
    if (k !== 'own' && on === 'own') { const s = M.get(); put('nt_gest_old', JSON.stringify({ e: s.eraserSwitch, t: s.gestures.threeFingerTap, c: get('nqp:spenClick', ''), h: get('nqp:spenHold', '') })); }
    if (k === 'own') { if (on === 'own') return kit(k); let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {}
      M.set(s => ({ ...s, eraserSwitch: o.e || 'hold', gestures: { ...s.gestures, threeFingerTap: o.t || 'redo' } })); put('nqp:spenClick', o.c || null); put('nqp:spenHold', o.h || null); put('nt_gest_old', null); }
    else { const s = M.get(); if (s.eraserSwitch !== 'button' || s.gestures.threeFingerTap !== 'none') M.set(s => ({ ...s, eraserSwitch: 'button', gestures: { ...s.gestures, threeFingerTap: 'none' } }));   /* 三指改由這裡判斷，引擎那個關掉，不然會做兩次 */
      let o = {}; try { o = JSON.parse(get('nt_gest_old', '{}')); } catch (e) {} put('nqp:spenClick', P[k].spen ? 'off' : o.c || null); put('nqp:spenHold', P[k].spen ? 'eraser' : o.h || null); }
    put('nt_gest_on', k); kit(k);
  }

  /* ---------- 工具列和紙張：只多放他原本那個 App 有的，圖示和線都是我們自己的 ---------- */
  function kit(k) {
    const p = P[k], M = window.__hnqSet, n = {};
    const L = (p.pp || []).map(x => { const [t, sp] = Array.isArray(x) ? x : [x, 28]; n[t] = (n[t] || 0) + 1; return [t, sp]; }), many = t => n[t] > 1, seen = {};
    const add = L.map(([t, sp]) => { seen[t] = (seen[t] || 0) + 1; return { id: 'g-' + t + sp, name: PN[t] + (many(t) ? (n[t] === 2 ? ['窄', '寬'] : ['窄', '中', '寬'])[seen[t] - 1] : ''), paper: { color: '#ffffff', pattern: t, spacing: sp, lineColor: '#8e8e99', lineOpacity: .35 } }; });
    const s = M.get(), old = s.paperPresets, want = [...add, ...old.filter(q => !String(q.id).startsWith('g-'))];   /* 他自己存的紙張一張都不動 */
    if (JSON.stringify(old.map(q => q.id)) !== JSON.stringify(want.map(q => q.id))) M.set(x => ({ ...x, paperPresets: want }));
    for (const e of document.querySelectorAll('#nqGest .r')) if (e.firstChild.textContent === '按住筆尖不動') e.style.display = k === 'own' ? '' : 'none';   /* 選了別家就沒有這個手勢，小卡也不要寫 */
    pins();
  }
  /* 放得下幾顆就放幾顆，其他左右滑。左上切換鍵加原本的工具列約 980，一顆 50，筆盒每多一支筆 34；拿下一顆就多一個位置。
     直拿或小平板本來就會排成兩排（notes-ui 的 lnR2），工具列自己一排，扣掉切換鍵約 312 再算 */
  const room = (off, want) => { const nav = navEl(), v = nav && nav.dataset.side && nav.dataset.side !== 'top'; if (v) return 0; const w = innerWidth - 975 + 50 * off - 34 * Math.max(0, document.querySelectorAll('#nqPB .pbt').length - 5), f = x => Math.max(0, Math.floor(x / 50)), a = f(w); return a >= want || innerWidth >= 1100 ? a : f(w + 279); };
  function pins() {
    const nav = navEl(); if (!nav) return; const all = pinned(cur()), off = SK.filter(x => !all.includes(x)), n = room(off.length, all.filter(x => TL[x]).length), x0 = n ? all.filter(x => TL[x] && (x !== 'shape')) : [], shp = all.includes('shape') && (x0.length ? n > 1 : n > 0), w = x0, k = shp ? ['shape', ...x0] : x0, mo = nav.querySelector('#nqMore'); let s = document.getElementById('ntPin'); H.classList.toggle('ntShp', shp); H.dataset.ntTb = k.join(' '); H.dataset.ntOff = off.join(' '); H.classList.toggle('ntOwn', cur() === 'own');
    /* 拿下來的收進「更多」，排最前面 */
    const mx = window.__nqMoreExtra; if (mx) { const key = off.join(); if (mx.k !== key) { mx.k = key; for (let i = mx.length; i--;) if (mx[i][0].startsWith('__s_')) mx.splice(i, 1); mx.unshift(...off.map(x => { const b = nav.querySelector('button[aria-label="' + STD[x] + '"]'); return ['__s_' + x, STD[x], b ? b.innerHTML : '', () => press(STD[x])]; })); } }
    if (!w.length) { if (s) s.remove(); return; } const fit = Math.max(1, n - (shp ? 1 : 0));
    if (!s) { s = document.createElement('span'); s.id = 'ntPin'; }
    if (s.dataset.k !== w.join()) { s.dataset.k = w.join(); w.forEach(x => { if (VIA[x]) { const b = nav.querySelector('button[aria-label="' + VIA[x] + '"]'); if (b) TL[x][1] = b.innerHTML; } }); s.replaceChildren(...w.map(x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ib'; b.dataset.p = x; b.setAttribute('aria-label', TL[x][0] + (VIA[x] ? '（上方）' : '')); b.innerHTML = TL[x][1]; b.onclick = e => { e.stopPropagation(); if (x !== 'laser') window.__nqLaserSet && H.classList.contains('nq-laser') && window.__nqLaserSet(false); TL[x][2](); lit(); setTimeout(lit, 400); }; return b; })); }
    s.style.setProperty('--n', Math.min(fit, w.length)); s.classList.toggle('more', w.length > fit); if (s.parentElement !== nav) nav.insertBefore(s, mo); /* 「更多」還沒長出來也先放，順序看 order，不用等下一輪 */ lit();   /* 釘得比放得下的多：這一段可以左右滑 */
  }
  const lit = () => { const s = document.getElementById('ntPin'); if (!s) return; const R = document.getElementById('nqRuler'), on = { ruler: !!(R && R.classList.contains('on')), laser: H.classList.contains('nq-laser'), tape: !!(window.__nqStick && window.__nqStick.armed), zoom: !!(window.__nqStick && window.__nqStick.zoomed) }; for (const b of s.children) if (b.dataset.p in on) { b.classList.toggle('on', on[b.dataset.p]); b.setAttribute('aria-pressed', on[b.dataset.p]); } };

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
    /* 拿雷射筆時改按別的工具＝收起雷射筆；引擎重畫工具列會把這幾顆拿掉，補回去 */
    addEventListener('click', e => { const b = e.target.closest && e.target.closest('main > nav[aria-label="工具列"] button[class*="_tool_"],main > nav .pbt'); if (b && H.classList.contains('nq-laser') && !H.classList.contains('nq-laserpen')) window.__nqLaserSet(false); setTimeout(lit, 60); }, true);
    setInterval(() => { if (!document.hidden) pins(); }, 1500); addEventListener('resize', () => pins());
    let n = 0; const boot = setInterval(() => { if (window.__hnqSet) { clearInterval(boot); apply(); } else if (++n > 200) clearInterval(boot); }, 150);
  }
  addEventListener('storage', e => { if (e.key && e.key.startsWith('nt_pin_')) { if (window.LINE_PAGE === 'notes') pins(); redraw(); } if (e.key === 'nt_gest') { apply(); document.querySelectorAll('.ntGe').forEach(x => x.__draw && x.__draw()); } });

  /* ---------- 畫面：選一個，下面列出會有的手勢 ---------- */
  const css = document.createElement('style'); css.id = 'ntGeCss';
  css.textContent = `.ntGe{text-align:left}.ntGe .ntGeC{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}
  html body .ntGe.ntGe .ntGeC button{all:unset;box-sizing:border-box;min-height:44px;padding:0 18px;border-radius:22px;display:inline-flex;align-items:center;font-size:15px;font-weight:500;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));-webkit-tap-highlight-color:transparent;transition:scale .15s}
  html body .ntGe.ntGe .ntGeC button:active{scale:.96}.ntGeP{margin:4px 0 18px}.ntGeP>b{display:block;font-size:15px;font-weight:600;margin:0 0 8px}html body .ntGe.ntGe .ntGeR{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;margin:-6px 0 0 -4px;border-radius:22px;font-size:15px;cursor:pointer;text-decoration:underline;text-underline-offset:4px}html body .ntGe.ntGe .ntGeR[hidden]{display:none}html body .ntGe.ntGe .ntGeC button:is([aria-checked=true],[aria-pressed=true]):not(#_#_#_#_){font-weight:600;background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important}
  html body .ntGe.ntGe .ntGeC button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}
  .ntGe dl{margin:0;display:grid;grid-template-columns:max-content 1fr;font-size:15px;line-height:1.5}.ntGe dt,.ntGe dd{margin:0;padding:10px 0;border-top:1px solid var(--gdFl,rgba(127,127,127,.22))}.ntGe dt{padding-right:28px;font-weight:600}.ntGe dt:first-of-type,.ntGe dd:first-of-type{border-top:0}
  .ntGe .ntGeS{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,232px),1fr));gap:10px;margin:6px 0 20px}
  html body .ntGe.ntGe .ntGeS button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;min-height:72px;padding:10px 14px 10px 10px;border-radius:20px;cursor:pointer;color:inherit;background:var(--gdF,rgba(127,127,127,.14));--osBg:var(--gdPanF,#f1f1f3);-webkit-tap-highlight-color:transparent;transition:scale .15s}html body .ntGe.ntGe .ntGeS button:active{scale:.97}
  .ntGeS span{min-width:0;font-size:15px;font-weight:600;line-height:1.35}.ntGeS i{font-style:normal;text-wrap:balance;display:block;margin-top:2px;font-size:13px;font-weight:400;line-height:1.4}
  html body .ntGe.ntGe .ntGeS button[aria-checked=true]:not(#_#_#_#_){background:var(--gdM,#1d1d1f)!important;color:var(--gdOn,#fff)!important;box-shadow:var(--gdMs,none)!important;--osBg:var(--gdM,#1d1d1f)}
  html body .ntGe.ntGe .ntGeS button:focus-visible{outline:2px solid var(--gdLn,currentColor);outline-offset:2px}`;
  if (window.LINE_PAGE === 'notes') { const B = 'main > nav[aria-label="工具列"]', T = 'html.lnN.ntShp ' + B + ':not([data-side=left]):not([data-side=right]):not(#_#_)';
    css.textContent += `#ntPin{order:12;display:flex;flex:none;align-items:center;width:calc(var(--n)*50px);overflow-x:auto;scrollbar-width:none;scroll-snap-type:x proximity}#ntPin::-webkit-scrollbar{display:none}#ntPin.more{-webkit-mask:linear-gradient(90deg,transparent 0,#000 12px calc(100% - 14px),transparent);mask:linear-gradient(90deg,transparent 0,#000 12px calc(100% - 14px),transparent)}html.lnN #ntPin>button{flex:none;width:44px!important;margin:0 3px!important;scroll-snap-align:center}
    ${SK.map(k => 'html[data-nt-off~=' + k + ']:not(.nq-moreopen) ' + B + ':not(#_#_#_) button[aria-label="' + STD[k] + '"]').join()}{display:none!important}
    ${Object.keys(TL).filter(k => k !== 'text').map(k => 'html[data-nt-tb~=' + k + '] #nqMoreM [data-l="' + (VIA[k] || { shape: '形狀', conv: '__text' }[k] || '__' + k) + '"]').join()}{display:none!important}
    html.ntOwn #nqImgMenu :is([data-a=table],[data-a=axes],[data-a=gest]),html:not(.ntOwn) #nqMoreM :is([data-l=__table],[data-l=__axes],[data-l=__gest]){display:none!important}
    @media(min-width:700px){html #nqMoreM.on,html #nqMoreM{display:grid;grid-template-columns:repeat(2,minmax(168px,1fr))}#nqMoreM button.sep{grid-column:1/-1}}html.lnN #ntPin>button.on{background:var(--gdF,rgba(127,127,127,.16))!important;border-radius:14px!important}
    ${T} button[class*="_tool_"][aria-label="形狀"]{width:44px!important;min-width:44px!important;opacity:1!important;visibility:visible;pointer-events:auto}`; }
  (document.head || document.documentElement).append(css);
  /* from：開場用，只給「原本的」和「Note Things」兩個選；不給就列出全部（設定） */
  function mount(el, from) {
    if (!el) return; el.classList.add('ntGe'); const keys = from && P[from] && from !== 'own' ? [from, 'own'] : Object.keys(P); if (from && P[from] && get('nt_gest_from') !== from) { put('nt_gest_from', from); set(from); }   /* 重畫時不要蓋掉他剛改選的 */
    el.innerHTML = '<div class="ntGeS" role="radiogroup" aria-label="筆記操作"></div><dl></dl>'; const c = el.firstChild, dl = el.children[1]; let pb = null, rb = null;
    if (!from) { pb = document.createElement('div'); pb.className = 'ntGeP'; pb.innerHTML = '<b>上方工具列</b><div class="ntGeC" role="group" aria-label="上方工具列"></div>'; const g = pb.lastChild; for (const x of [...SK, ...Object.keys(TL)]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.x = x; b.textContent = STD[x] || TL[x][0]; b.onclick = e => { e.stopPropagation(); pin(x); }; g.append(b); } const r = document.createElement('button'); r.type = 'button'; r.className = 'ntGeR'; r.textContent = '恢復預設'; r.onclick = e => { e.stopPropagation(); pin(null); }; pb.append(r); dl.before(pb);
      if (window.__ntRub) { rb = document.createElement('div'); rb.className = 'ntGeP'; rb.innerHTML = '<b>筆的手勢</b><div class="ntGeC"><button type="button" data-rub></button></div>'; const b = rb.querySelector('button'); b.textContent = window.__ntRub.name; b.onclick = e => { e.stopPropagation(); window.__ntRub.toggle(cur()); redraw(); }; dl.before(rb); } }
    keys.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'radio'); const s = window.__ntStyle(k); b.setAttribute('aria-label', s.n + '：' + s.g + '。' + s.look); b.innerHTML = s.art + '<span>' + s.n + '<i>' + s.look + '</i></span>'; b.onclick = e => { e.stopPropagation(); set(k); const v = b.firstChild; v.replaceWith(v.cloneNode(true)); /* 選了就再示範一次 */ }; c.append(b); });
    el.__draw = () => { const k = cur(); [...c.children].forEach(b => b.setAttribute('aria-checked', b.dataset.k === k)); if (pb) { const a = pinned(k); pb.querySelectorAll('[data-x]').forEach(b => b.setAttribute('aria-pressed', a.includes(b.dataset.x))); pb.lastChild.hidden = !mine(k); } if (rb) rb.querySelector('button').setAttribute('aria-pressed', window.__ntRub.on(k)); dl.replaceChildren(...rows(k).filter(x => !pb || x[0] !== '工具列多了').flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); };
    el.__draw();
  }
  /* 開場、「從其他 App 搬過來」（app/move.js）留的空位：一出現就填。用動畫事件偵測，不必一直盯著整頁 */
  css.textContent += '@keyframes ntGeIn{from{outline-color:transparent}to{outline-color:transparent}}[data-nt-gest]:empty{display:block;min-height:1px;animation:ntGeIn .01s!important}[data-nt-gest]{margin-top:22px}';
  addEventListener('animationstart', e => { if (e.animationName === 'ntGeIn' && get('nt_from')) mount(e.target, get('nt_from')); }, true);
  window.__ntGest = { mount, set, cur, pin, pins, lit: () => lit(), pinned: () => pinned(cur()), apps: Object.keys(P) };

  /* ---------- 設定：平板的學習頁（筆記頁在旁邊那一頁）；手機沒有筆記頁，不放 ---------- */
  if (window.LINE_PAGE === 'learn' && parent !== window) {
    let n = 0; const go = () => { const s = document.getElementById('settings'), a = s && s.querySelector('#u2Adv'); if (!a) { if (++n < 60) setTimeout(go, 500); return; }
      if (s.querySelector('.ntGestBlk')) return; const d = document.createElement('div'); d.className = 'ntGestBlk'; d.innerHTML = '<b>筆記操作</b><div></div>'; mount(d.lastChild); a.before(d); };
    setTimeout(go, 1500);
  }
})();
