
/* 筆記重複功能合併（12/25 Richard：「把重複部分刪掉、能合併的合併」「更簡單的操作方式」）。說明在 app/merge.md。
   這一段在筆記頁最前面跑（files.js、handout.js 看得到 window.__ntMerge 才走合併後的介面），上一版 v5 沒有這一段，維持原樣。 */
(function () {
  'use strict';
  const D = document, wait = ms => new Promise(r => setTimeout(r, ms));
  const T = () => { try { const f = parent !== window && parent.document.getElementById('fT'); return f && f.contentWindow; } catch (e) { return null; } };
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn('[合併] 存不進去', k, e); return false; } };
  const FA = () => window.__ntFilesApi, FP = () => window.__ntFiles, OP = () => window.__ntInbox && window.__ntInbox.op;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lib = () => window.__hnqLib && window.__hnqLib().get();
  const svg = p => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  /* 全畫面在學習頁時，檔案頁雖然沒關但看不到：那時不匯入（上課會卡），要先切過去 */
  const away = () => { try { const c = parent.document.body.classList; return parent !== window && c.contains('L') && !c.contains('S'); } catch (e) { return false; } };
  const shown = () => !!(FP() && FP().shown()) && !away();
  const showFiles = async () => { if (shown()) return true; const b = (() => { try { return parent !== window && parent.document.getElementById('bFolder'); } catch (e) { return null; } })(); if (b) b.click(); else FP().show(); for (let i = 0; i < 40 && !shown(); i++) await wait(100); return shown(); };
  const toLearn = f => { const w = T(); if (!w || !w.__mixCloud) return FA().toast('學習頁還沒準備好，等一下再試'); try { parent.document.querySelector('#seg button[data-m="L"]').click(); } catch (e) {} setTimeout(() => { try { f(w); } catch (e) { FA().toast(e.message || String(e)); } }, 260); };
  /* 會切換筆記本的工作一次只做一件，而且只在檔案頁開著、沒有在生成講義時做（跟收件匣同一把鎖） */
  const locked = f => navigator.locks ? navigator.locks.request('nt-inbox', f) : f();
  const canDraw = () => { const w = T(), l = lib(), H = window.__ntHandout; return D.visibilityState === 'visible' && shown() && l && l.ready && l.index && l.status !== 'loading' && OP() && H && !H.running() && w && w.MathJax && w.MathJax.tex2svg; };

  /* ---------- 1 課堂重點直接進筆記：每科一本「課堂重點」，新的一直往後加 ---------- */
  const DONE = 'nt_sum_done', NBS = 'nt_sum_nb', tries = {};
  /* 講義整理出來的逐頁索引也存在同一個清單，那份原檔自己就會在筆記裡，不重複放 */
  const sums = () => get('ntut_notes', []).filter(n => n && n.id && n.md && !/^## 第 \d+ 頁/m.test(n.md));
  const subjOf = n => { const s = String(n.subject || '').trim().slice(0, 20); return !s || /^(未分類|筆記|_)$/.test(s) ? '課堂重點' : s; };
  const day = t => { const d = new Date(t); return isNaN(d) ? '' : (d.getMonth() + 1) + '/' + d.getDate(); };
  /* 一份重點 → 講義標記：原本的 # 標題降成一節，加上日期 */
  const mark = n => { const L = String(n.md).replace(/\r/g, '').split('\n'), i = L.findIndex(l => /^#\s/.test(l)), h = i >= 0 ? L[i].replace(/^#\s+/, '').trim() : n.subject || '重點'; if (i >= 0) L.splice(i, 1); return '## ' + h + (day(n.t) ? '（' + day(n.t) + '）' : '') + '\n' + L.map(l => l.replace(/^#{2,}\s/, '### ')).join('\n').trim() + '\n'; };
  const alive = id => { const l = lib(); return !!(l && l.index && l.index.notebooks.some(n => n.id === id && !n.trashedAt)); };
  const addSums = async (sj, list) => {
    const nbs = get(NBS, {}), md = list.map(mark).join('\n'), title = '課堂重點' + (sj === '課堂重點' ? '' : '・' + sj); let id = nbs[sj], at = 1;
    /* 空間滿了記不住「放過了」，每次打開都會再加一份一樣的：先確定記得住才放 */
    { const dn = get(DONE, {}), big = { ...dn }; for (const n of list) big[n.id] = { nb: '-'.repeat(40), p: 9999 }; const ok = put(DONE, big); if (ok) put(DONE, dn); if (!ok) { list.forEach(n => tries[n.id]--); throw new Error('空間滿了'); } }
    if (!(await FA().switchTo('note'))) throw new Error('切換到筆記失敗');
    if (id && alive(id)) at = (await OP().add_pages({ notebook: id, content: md })).at;
    else {
      const H = window.__ntHandout, had = new Set(lib().index.notebooks.map(n => n.id)), out = await H._layout(H._mark('# ' + title + '\n' + md), title, null, null, { lay: get('nt_ho_set', {}).lay || 'book' });
      if (!shown()) throw new Error('已離開檔案頁');
      await FA().importToNotes([new File([out.pdf], title + '.pdf', { type: 'application/pdf' })], sj, true);
      const nb = lib().index.notebooks.find(n => !had.has(n.id)); if (!nb) throw new Error('沒有建立筆記本'); id = nb.id;
      window.__hnqLibApi.update(ix => ({ ...ix, notebooks: ix.notebooks.map(n => n.id === id ? { ...n, title } : n) })); nbs[sj] = id; put(NBS, nbs);
    }
    const dn = get(DONE, {}); for (const n of list) dn[n.id] = { nb: id, p: at }; put(DONE, dn);
  };
  const todo = () => { const dn = get(DONE, {}); return sums().filter(n => !dn[n.id] && (tries[n.id] || 0) < 3).sort((a, b) => a.t - b.t); };
  const reopen = async id => { try { if (id && alive(id) && lib().currentId !== id && shown()) await window.__hnqOpen(id); } catch (e) {} };
  let busy = false;
  const run = async only => {
    if (busy || !canDraw()) return false; let L = todo(); if (only) L = L.filter(n => subjOf(n) === only); if (!L.length && !only) return shareIn(); if (!L.length) return true; busy = true; let ok = 0;
    try { await locked(async () => { const cur = lib().currentId, key = window.__hnqLibApi.key(), G = {}; L.forEach(n => (G[subjOf(n)] = G[subjOf(n)] || []).push(n));
      for (const sj in G) while (G[sj].length) { if (!canDraw()) return; const part = G[sj].splice(0, 6); part.forEach(n => tries[n.id] = (tries[n.id] || 0) + 1); await addSums(sj, part); ok += part.length; }
      if (key === 'library') await reopen(cur); }); } catch (e) { console.warn('[課堂重點]', e); }
    busy = false; if (ok && !only) FA().toast(ok === 1 ? '這堂課的重點已放進筆記' : '已把 ' + ok + ' 份課堂重點放進筆記'); return true;
  };
  /* 學習頁按「到筆記看」：沒放進來的先放，再翻到那一頁 */
  const openSum = async id => {
    const n = sums().find(x => x.id === id); if (!n) return; if (!(await showFiles())) return; const at = () => { const d = get(DONE, {})[id]; return d && alive(d.nb) ? d : null; };
    if (!at()) { FA().toast('正在放進筆記…'); const dn = get(DONE, {}); delete dn[id]; put(DONE, dn); tries[id] = 0; for (let i = 0; i < 60 && !at(); i++) { if (!shown()) return; await run(subjOf(n)); if (!at()) await wait(500); } }
    const d = at(); if (!d) return FA().toast('還沒放進去，等一下再按一次'); await OP().open_notebook({ notebook: d.nb, page: d.p });
  };

  /* ---------- 3 匯入一次，兩邊都有 ---------- */
  const sig = f => (f.name || '') + ':' + f.size, SEEN = 'nt_share_seen', saw = f => { const L = get(SEEN, []); L.push(sig(f)); put(SEEN, L.slice(-300)); };
  /* 筆記 → 老師：拆頁、抽文字存進老師查得到的講義庫。不叫 AI、不花點數，也不打斷正在上的課 */
  /* 讀 PDF 的程式要連網才載得到。以前只在記憶體裡試 4 次：沒網路或先關掉 App，老師就永遠看不到那份（已經記成放過了）。現在先存進佇列，讀成功才拿掉，下次打開接著試 */
  const share = async (files, folder) => { for (const f of files) { if (get(SEEN, []).includes(sig(f))) continue; saw(f); try { await tx('readwrite', s => s.add({ name: f.name, type: f.type, blob: f, folder: folder || '', n: 0 }), 'nt_teach'); } catch (e) { console.warn('[給老師看]', e); } } setTimeout(teach, 4000); };
  let teaching = false; const teach = async () => { const w = T(); if (teaching || navigator.onLine === false || !w || !w.Handout || !w.Handout.quiet) return; teaching = true;
    try { for (const k of await tx('readonly', s => s.getAllKeys(), 'nt_teach')) { const x = await tx('readonly', s => s.get(k), 'nt_teach'); if (!x) continue;
      try { await w.Handout.quiet(new w.File([await x.blob.arrayBuffer()], x.name, { type: x.type }), x.folder); await tx('readwrite', s => s.delete(k), 'nt_teach'); }
      catch (e) { console.warn('[給老師看]', x.name, e); if (navigator.onLine === false) break; await tx('readwrite', s => x.n >= 7 ? s.delete(k) : s.put({ ...x, n: x.n + 1 }, k), 'nt_teach'); } } } catch (e) { console.warn('[給老師看]', e); }
    teaching = false; };
  setTimeout(teach, 20000); setInterval(teach, 120000); addEventListener('online', () => setTimeout(teach, 3000));
  /* 老師 → 筆記：在學習頁加入的 PDF（merge-learn.js 放進 nt_share）變成筆記本 */
  const db = nm => new Promise((res, rej) => { const r = indexedDB.open(nm || 'nt_share', 1); r.onupgradeneeded = () => r.result.createObjectStore('f', { autoIncrement: true }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, f, nm) => { const d = await db(nm); try { return await new Promise((res, rej) => { const t = d.transaction('f', mode), q = f(t.objectStore('f')); t.oncomplete = () => res(q.result); t.onerror = () => rej(t.error); }); } finally { d.close(); } };
  const shareIn = async () => {
    let ks; try { ks = await tx('readonly', s => s.getAllKeys()); } catch (e) { return false; } if (!ks.length) return false; busy = true;
    try { await locked(async () => { const cur = lib().currentId, key = window.__hnqLibApi.key(); for (const k of ks) { if (!canDraw()) return; const x = await tx('readonly', s => s.get(k)), n = ((x && x.n) || 0) + 1; if (!x) continue; if (n > 3) { await tx('readwrite', s => s.delete(k)); continue; } await tx('readwrite', s => s.put({ ...x, n }, k));   /* 放進去了才拿掉：做到一半被關掉，下次還在 */
      try { await FA().importToNotes([new File([x.blob], x.name, { type: /\.(docx|pptx)$/i.test(x.name) ? '' : 'application/pdf' })], x.subj || '講義', true); await tx('readwrite', s => s.delete(k)); FA().toast('「' + x.name.replace(/\.(pdf|docx|pptx)$/i, '') + '」也放進筆記了'); } catch (e) { console.warn('[加入筆記]', x.name, e); } }
      if (key === 'library') await reopen(cur); }); } catch (e) { console.warn('[加入筆記]', e); }
    busy = false; return true;
  };
  setInterval(() => { if (!busy && canDraw()) run(); }, 3000);

  /* ---------- 2 一個生成入口：手寫筆記、錯題本、公式庫都能當資料 ---------- */
  const books = async () => { const A = window.__hnqLibApi, l = lib(); if (!A || !l || !l.index) return []; const ix = A.key() === 'library' ? l.index : await A.peek('library'); if (!ix) return [];
    const nm = {}; ix.subjects.forEach(s => nm[s.id] = s.name); return ix.notebooks.filter(n => !n.trashedAt && n.pageCount).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 40).map(n => ({ id: n.id, title: n.title || '未命名', subj: nm[n.subjectId] || '', pages: n.pageCount })); };
  const extras = () => { const out = [], M = ((window.__hnqMistakes && window.__hnqMistakes().get()) || []).filter(x => !x.mastered), F = window.__ntFormulas ? window.__ntFormulas().split('\n').filter(Boolean) : [];
    if (M.length) out.push({ label: '錯題本', n: M.length + ' 題', text: M.map(x => '- ' + (x.topic || '錯題') + (x.note ? '：' + x.note : '')).join('\n') }); if (F.length) out.push({ label: '公式庫', n: F.length + ' 個', text: F.join('\n') }); return out; };
  /* 有手寫的頁優先，每本平均分；整頁（底圖＋筆跡）畫成圖 */
  const pageImgs = async (nbs, max, onp) => { const per = [], imgs = []; for (const n of nbs) { let ps = []; try { ps = (await window.__hnqLoadNb(n.id)) || []; } catch (e) {} const w = ps.filter(p => (p.strokes || []).length); per.push(w.length ? w : ps); }
    const all = []; for (let i = 0; all.length < max && per.some(p => p.length > i); i++) per.forEach((p, k) => { if (p[i] && all.length < max) all.push([k, i, p[i]]); }); all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const x of all) { onp && onp('看手寫筆記 ' + (imgs.length + 1) + '／' + all.length + ' 頁…'); const b = await window.__hnqPageImg(x[2], 1400, 'image/jpeg', .8); if (b) imgs.push(b); } return { imgs }; };
  const gen = async () => { const l = lib(), n = l && l.index && l.index.notebooks.find(x => x.id === l.currentId), quiz = window.__hnqLibApi.key() !== 'library', s = n && l.index.subjects.find(x => x.id === n.subjectId); if (await showFiles()) window.__ntHandout.open({ topic: s && !/^(學習講義|講義|複習)$/.test(s.name) ? s.name : (n && !quiz && n.title) || '', nb: n && !quiz ? [n.id] : [] }); };

  /* ---------- 4 備份與同步：裝置資料夾、雲端硬碟、匯出、還原放一頁 ---------- */
  const I = { dev: svg('<path d="M3.500 7.500a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'), cloud: svg('<path d="M7 18.500h10.500a4 4 0 0 0 .6-7.950A6 6 0 0 0 6.400 9.300 4.600 4.600 0 0 0 7 18.500z"/>'), out: svg('<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14"/>'), back: svg('<path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400L4.500 9M4.500 4.500V9H9"/>'), move: svg('<path d="M12.500 5.500h5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-5M3.500 12h11M10.500 8l4 4-4 4"/>'), go: svg('<path d="M9 5l7 7-7 7"/>') };
  const driveOn = () => { const w = T(); try { return !!(w && w.__mixDrive && w.__mixDrive.on()); } catch (e) { return false; } };
  const lastBak = () => Math.max(0, ...['nt_dev_bak', 'nt_cloud_bak', 'nt_file_bak'].map(k => +localStorage.getItem(k) || 0));
  /* 12/25 Richard：連資料夾、雲端硬碟要「毫無壓力與門檻」。以前是一列一列的設定加說明句，按了還會跳到另一頁。
     現在是兩個杯子：按一下就連，連的時候水慢慢漲，滿了就是好了，人一直留在這一頁。這台裝置做不到的杯子不出現。 */
  let act = '', fail = '', why = '', actAt = 0, paint = null;
  const linked = () => !!((window.__ntDev && window.__ntDev.has()) || driveOn());
  const canDrive = () => { try { const d = T().__mixDrive; return !!d && d.ok() && !d.inApp; } catch (e) { return false; } };
  /* 分支測試網址沒有登記在 Google 那邊，按了一定失敗：先說清楚，不要讓人一直重按 */
  const TRY = /\.note-things-tutor\.pages\.dev$/.test(location.hostname);
  /* 舊安裝檔（2.0.5004 以前）一定要自己選資料夾；系統只告訴我們「沒選」，分不出是按返回還是那個資料夾不准選 */
  const oldShell = () => { try { const n = window.NTFolder || top.NTFolder; return !!n && typeof n.auto !== 'function'; } catch (e) { return false; } };
  const link = async (k, again) => {
    /* 系統畫面有時不會回話（被系統收掉）：等超過 3 秒再按一次就重來，不會卡在「連接中」怎麼按都沒反應 */
    if (act && Date.now() - actAt < 3000) return; const me = actAt = Date.now(), B = window.__ntBak; act = k; fail = why = ''; if (B) B.why = ''; again(); let ok = false, e0 = '';
    try { if (k === 'dev') { await window.__ntDev.ask(); window.__ntDev.reset(); ok = true; window.__ntDev.backup(false); } else { ok = await window.__ntCloudView.connect(); e0 = (B && B.why) || ''; } } catch (e) { e0 = (e && e.message) || ''; if ((e && e.name === 'AbortError') || /沒有選|取消/.test(e0)) ok = 0; else console.warn('[連接]', e); }
    if (me !== actAt) return;
    /* 12/27 Richard：沒連上卻什麼都不說，看起來就是「一直按都沒效果」。沒選到、沒同意也要講，並說下一步 */
    act = ''; fail = ok ? '' : k; why = k === 'dev' ? (/打不開|不能選/.test(e0) ? '這一版打不開選資料夾的畫面' + (oldShell() ? '。裝新版 App，按一下就能備份' : '') : ok === 0 ? (oldShell() ? '還沒選資料夾。裝新版 App，按一下就能備份' : '還沒選資料夾，按一下再選') : '沒連上，再按一次') : ok === 0 ? '還沒同意，再按一次' : /網路|network|（7）/i.test(e0) ? '沒有網路，再按一次' : /（(.+)）/.test(e0) ? '沒連上（' + /（(.+)）/.exec(e0)[1] + '），再按一次' : '沒連上，再按一次'; again();
  };
  /* 這一頁不重建（12/25 Richard：狀態一換就突然跳切，因為以前每次都把整頁換掉，水位、字都從頭開始）：
     杯子從頭到尾是同一個，水位從現在的高度接著漲或退，字疊著淡過去，多出來的一列把下面的推開。 */
  const RM = matchMedia('(prefers-reduced-motion:reduce)'), mv = (e, kf, o) => RM.matches ? null : FA().move(e, kf, o);
  const swap = (e, t) => { if (!e || e.__t === t) return; const first = e.__t === undefined; e.__t = t; if (first && e.textContent === t) return; const set = () => { e.textContent = e.__t; mv(e, [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: getComputedStyle(e).opacity, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.28,.4,.1,1)' }); };
    const a = mv(e, [{ opacity: getComputedStyle(e).opacity, transform: 'none' }, { opacity: 0, transform: 'translateY(-5px)' }], { duration: 130, easing: 'ease-in', fill: 'forwards' }); if (!a) { e.textContent = t; return; } a.onfinish = () => { a.cancel(); set(); }; };
  /* 水面的波：速度慢慢加上去、慢慢停下來，停在原地不彈回去 */
  const flow = (c, on) => { if (RM.matches) return; const w = c.querySelector('em svg'); if (!w.__a) { if (!on) return; w.__a = FA().move(w, [{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], { duration: 1700, iterations: Infinity }); if (!w.__a) return; w.__a.playbackRate = .05; }
    const to = on ? 1 : 0; if (w.__to === to) return; w.__to = to; const a = w.__a, r0 = a.playbackRate, D0 = on ? 350 : 1300; let t0 = 0; if (on) a.play(); const go = t => { if (w.__to !== to || !w.isConnected) return; t0 = t0 || t; const k = Math.min(1, (t - t0) / D0); a.playbackRate = r0 + (to - r0) * k; k < 1 ? requestAnimationFrame(go) : !on && a.pause(); }; requestAnimationFrame(go); };
  const row = (k, ic, b, s) => '<div class="nfItem mgRow" role="button" tabindex="0" data-s="' + k + '"><i>' + ic + '</i><b>' + b + '</b><span>' + s + '</span><em class="mgGo">' + I.go + '</em></div>';
  const cup = (k, ic, b) => '<button type="button" class="mgCup" data-s="' + k + '"><em aria-hidden="true"><svg viewBox="0 0 400 264" preserveAspectRatio="none"><defs><linearGradient id="mgG' + k + '" x1="0" y1="0" x2="0" y2="1"><stop class="g1" offset="0"/><stop class="g2" offset="1"/></linearGradient></defs><path fill="url(#mgG' + k + ')" d="M0 8C33 0 67 0 100 8S167 16 200 8 267 0 300 8 367 16 400 8V264H0z"/></svg></em>' + ic + '<u aria-hidden="true">' + svg('<path d="M5.500 12.500l4.200 4.200L18.500 8"/>') + '</u><b>' + b + '</b><span></span><small></small></button>';
  const when = t => { const d = new Date(t), n = new Date(), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); return n - d < 60000 ? '剛剛' : d.toDateString() === n.toDateString() ? '今天 ' + hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm; };
  const drawSync = (head, list) => {
    paint = () => { if (FA().sel() === 'sync' && list.isConnected) drawSync(head, list); };
    const Dv = window.__ntDev, dv = !!(Dv && Dv.has()), dr = driveOn(), old1 = dr && window.__ntCloudView.stale(), t = lastBak(), fn = (() => { try { return T().__mixDrive.fname(); } catch (e) { return ''; } })(), dvk = Dv && Dv.kind() !== 'none', cd = canDrive() || dr;
    if (cd && !dr && !TRY) try { T().__mixDrive.warm(); } catch (e) {}   /* Google 登入程式先載好，按下去馬上就開 */
    const st = t ? '上次備份 ' + when(t) : '還沒備份過', kind = 'S' + !!dvk + cd, old = list.__mg === kind && !!list.querySelector(':scope>.mgRow');
    if (!head.querySelector('.mgSt')) { head.innerHTML = '<b>備份與同步</b><span class="mgSt"></span>'; const e = head.lastChild; e.textContent = e.__t = st; } else swap(head.querySelector('.mgSt'), st);
    if (!old) { list.innerHTML = (dvk || cd ? '<div class="mgCups">' + (dvk ? cup('dev', I.dev, /Android|iPad/.test(navigator.userAgent) ? '平板資料夾' : '電腦資料夾') : '') + (cd ? cup('cloud', I.cloud, 'Google 雲端硬碟') : '') + '</div>' : '') + row('file', I.out, '存成一個備份檔', '含講義圖片，換平板時用這個') + row('back', I.back, '從備份檔還原', '現有的筆記不會不見') + (window.__ntMove ? row('move', I.move, '一鍵匯入專案', '以前的筆記全部搬進來') : ''); list.__mg = kind; }
    for (const c of list.querySelectorAll('.mgCup')) { const k = c.dataset.s, B = window.__ntBak.get(k), on = k === 'dev' ? dv : dr && !old1, go = act === k, was = c.classList.contains('on'), sp = c.querySelector('span'), sm = c.querySelector('small'), bad = on && !B.run && !!B.err, s = on ? '已連接・' + String(k === 'dev' ? Dv.name() : fn || 'Note Things') : go ? '連接中' : fail === k ? why : TRY && k === 'cloud' ? '正式版才能連' : k === 'cloud' && old1 ? '連線過期，按一下重連' : '未連接，按一下連接',
      s2 = !on ? '' : B.run ? '備份中' : bad ? '備份失敗，按一下再試' : B.t ? '已備份 ' + when(B.t) : '還沒備份'; c.classList.toggle('bad', bad || (!on && !go && fail === k)); if (old) swap(sm, s2); else sm.textContent = sm.__t = s2;
      /* 裝滿以後字的顏色照水的深淺決定：以前沿用按鍵的字色，白金外觀是淺金字疊在金色上，連好了也看不出來（12/27） */
      { const g = (getComputedStyle(c.querySelector('.g2')).stopColor.match(/[\d.]+/g) || [200, 160, 80]).map(Number), srgb = /^color/.test(getComputedStyle(c.querySelector('.g2')).stopColor) ? 1 : 255, L = g.slice(0, 3).map(v => (v / srgb) ** 2.2); c.style.setProperty('--cT', .2126 * L[0] + .7152 * L[1] + .0722 * L[2] > .18 ? '#1a1408' : '#fff'); }
      c.classList.toggle('on', on); c.classList.toggle('go', go && !on); c.setAttribute('aria-label', c.querySelector('b').textContent + '，' + s + (s2 ? '，' + s2 : '')); if (old) swap(sp, s); else sp.textContent = sp.__t = s;
      if (go) flow(c, true); else if (old && on && !was) { flow(c, true); setTimeout(() => act !== k && flow(c, false), 700); } else flow(c, false); }
    /* 立即備份：連好了才有。出現時下面兩列順著讓開 */
    const now = list.querySelector(':scope>[data-s=now]'); if ((dv || dr) !== !!now) { const R = [...list.querySelectorAll(':scope>.mgRow')], y = R.map(e => e.getBoundingClientRect().top); if (now) now.remove(); else list.querySelector(':scope>[data-s=file]').insertAdjacentHTML('beforebegin', row('now', I.out, '立即備份', '平常會自動備份'));
      if (old) { R.forEach((e, i) => { const v = e.isConnected ? y[i] - e.getBoundingClientRect().top : 0; if (v) mv(e, [{ transform: 'translateY(' + v + 'px)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.28,.4,.1,1)' }); }); const e = list.querySelector(':scope>[data-s=now]'); if (e) mv(e, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120, easing: 'cubic-bezier(.28,.4,.1,1)', fill: 'backwards' }); } }
    const again = paint, broke = k => { const x = window.__ntBak.get(k); return !!x.err && !x.run; };
    list.onclick = async e => { const b = e.target.closest('[data-s]'); if (!b) return; const k = b.dataset.s;
      if (k === 'dev') { if (dv && broke('dev')) Dv.backup(true); else if (dv) FA().go('dev'); else link('dev', again); } else if (k === 'cloud') { if (dr && !window.__ntCloudView.stale() && broke('cloud')) (T().__mixDrive.native ? T().__mixDrive.token(true).catch(() => {}) : Promise.resolve()).then(() => window.__ntCloudView.backup(true)); else if (dr && !window.__ntCloudView.stale()) FA().go('cloud'); else if (TRY) { flow(b, true); setTimeout(() => flow(b, false), 500); } else link('cloud', again); } else if (k === 'move') FA().go('move'); else if (k === 'back') D.getElementById('nfBak').click();
      else if (k === 'file') { if (await FA().backupFile()) localStorage.setItem('nt_file_bak', String(Date.now())); again(); } else { await Promise.all([dv && Dv.backup(true), dr && window.__ntCloudView.backup(true)]); again(); } };
    list.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.mgRow')) { e.preventDefault(); e.target.click(); } };
  };
  D.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#nfList [data-e=sync]'); if (b) FA().go('sync', b.getBoundingClientRect()); });
  const css = D.createElement('style'); css.textContent = `#ntFiles#ntFiles .mgCups{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;padding:8px 14px 22px;max-width:760px}
  #ntFiles#ntFiles .mgCup{all:unset;box-sizing:border-box;position:relative;isolation:isolate;overflow:hidden;height:212px;padding:22px 24px 36px;border-radius:32px;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;gap:4px;color:var(--gdInk,var(--ink));background:var(--gdP,var(--gdF,rgba(127,127,127,.08)));box-shadow:var(--gdPs,inset 0 0 0 1px var(--line,rgba(127,127,127,.25)));-webkit-tap-highlight-color:transparent;transition:scale .28s cubic-bezier(.28,.4,.1,1),color .3s .25s}
  #ntFiles#ntFiles .mgCup:active{scale:.97}#ntFiles#ntFiles .mgCup:focus-visible{outline:2px solid var(--gdLn,var(--accent));outline-offset:3px}
  #ntFiles#ntFiles .mgCup>svg{width:44px;height:44px;margin-bottom:auto;stroke-width:1.5}#ntFiles#ntFiles .mgCup b{font-size:18px;font-weight:650}#ntFiles#ntFiles .mgCup span{font-size:15px;opacity:.78;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #ntFiles#ntFiles .mgCup span{white-space:normal}#ntFiles#ntFiles .mgCup small{font-size:14px;line-height:20px;min-height:20px;opacity:.86}#ntFiles#ntFiles .mgCup small:empty{display:none}#ntFiles#ntFiles .mgCup u{position:absolute;right:20px;top:20px;width:32px;height:32px;border-radius:16px;display:grid;place-items:center;text-decoration:none;background:currentColor;opacity:0;scale:.4;transition:scale .55s cubic-bezier(.28,.4,.1,1) .3s,opacity .2s .3s}#ntFiles#ntFiles .mgCup u svg{width:20px;height:20px;stroke-width:2.4;color:var(--cA)}#ntFiles#ntFiles .mgCup.on u{opacity:1;scale:1}#ntFiles#ntFiles .mgCup.bad u svg{display:none}#ntFiles#ntFiles .mgCup.on.bad u::after{content:"!";font:700 19px/1 system-ui;color:var(--cA)}
  #ntFiles#ntFiles .mgCup em{position:absolute;z-index:-1;inset:24px 0 -60px;transform:translateY(calc(100% - 74px));transition:transform .9s cubic-bezier(.28,.4,.1,1)}
  #ntFiles#ntFiles .mgCup em svg{position:absolute;left:0;top:-16px;width:200%;height:calc(100% + 16px)}#ntFiles#ntFiles .mgCup{--cA:var(--v5g2,#ecd6a2);--cB:color-mix(in srgb,var(--cA) 86%,#000)}html.gd #ntFiles#ntFiles .mgCup{--cA:#e6c987;--cB:#c79b4a}#ntFiles#ntFiles .mgCup .g1{stop-color:var(--cA)}#ntFiles#ntFiles .mgCup .g2{stop-color:var(--cB)}
  #ntFiles#ntFiles .mgCup.go em{transform:translateY(34%);transition:transform 2.6s cubic-bezier(.28,.4,.1,1)}#ntFiles#ntFiles .mgCup span{transition:opacity .3s}
  #ntFiles#ntFiles .mgCup.on{color:var(--cT,#1a1408)!important}#ntFiles#ntFiles .mgCup.on em{transform:translateY(-40px)}#ntFiles#ntFiles .mgCup:is(.on,.go) span{opacity:1}
  @media(prefers-reduced-motion:reduce){#ntFiles#ntFiles .mgCup em,#ntFiles#ntFiles .mgCup em svg{animation:none!important;transition:none}}#ntFiles#ntFiles .mgRow .mgGo{display:grid;place-items:center;opacity:.5;margin-left:auto}#ntFiles#ntFiles #nfHead .mgBack{all:unset;box-sizing:border-box;cursor:pointer;display:inline-grid;place-items:center;width:44px;height:44px;margin:-8px 4px -8px -10px;border-radius:22px;vertical-align:middle;color:var(--ink)}#ntFiles#ntFiles #nfHead .mgBack:focus-visible{outline:2px solid var(--accent)}.mgGen{all:unset;box-sizing:border-box;cursor:pointer;width:100%;height:48px;margin:0 0 14px;border-radius:24px;text-align:center;font-size:16px;font-weight:650;background:var(--gdM,var(--v5g2,var(--acc)));color:var(--gdOn,var(--v5on,#fff));box-shadow:var(--gdMs,none);transition:scale .16s;-webkit-tap-highlight-color:transparent}.mgGen:active{scale:.98}.mgGen:focus-visible{outline:2px solid currentColor;outline-offset:3px}`; D.head.append(css);

  /* 考試日期只有一處：家教模式填的那個（以前寫死學校行事曆） */
  const exam = () => { const t = get('nt_tutor', {}), now = new Date(); now.setHours(0, 0, 0, 0); return (Array.isArray(t.exams) ? t.exams : [t]).filter(e => e && !e.noExam && /^\d{4}-\d\d-\d\d$/.test(e.exam || '')).map(e => ({ label: (e.subject || '') + '考試', from: new Date(e.exam + 'T00:00:00') })).filter(e => e.from >= now).sort((a, b) => a.from - b.from).map(e => ({ label: e.label, from: e.from, to: e.from })); };
  window.__ntMerge = { share, drawSync, paint: () => paint && paint(), linked, books, extras, pageImgs, gen, exam, openSum, toLearn, run, back: '<button type="button" class="mgBack" data-back aria-label="回備份與同步">' + svg('<path d="M15 5l-7 7 7 7"/>') + '</button>' };
})();

