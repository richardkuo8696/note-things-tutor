/* 手機桌面小工具＋一鍵快問（12/20 Richard，只在手機 App：tw.richard.v15，app/build.py 注入 app-phone.html）
   一、一鍵快問：桌面按「快問」→ 外殼（MainActivity）直接開相機 → 拍完開語音輸入說問題（不說話＝直接教）→ 回到 App，
       這裡的 window.__quickAsk 接手：照片從全螢幕縮成卡片、顯示讀題中，照片和問題一到就送給老師，老師直接用動畫教。
       送法跟「拍照或上傳」同一條路（feed：照片影格＋一段文字），只是文字改成「直接用動畫教，不要先問要講解還是解題」。
   二、其他小工具的資料：考試倒數、今日課表、單字／公式卡由這頁管理（手打、貼上、拍照讓 AI 讀），本週學習摘要從上課紀錄自動算。
       資料存 localStorage mx_wd，整理好交給外殼 NativeAgent.widgets(json)；天數、今天第幾堂由外殼依日期自己算。
       拍照辨識用 Haiku 看一張圖（一次約一兩毛台幣），只在他按「拍照匯入」時才花。
   頁面：設定裡「桌面小工具」、或從小工具點進來（__agentOpen 的 w_exam／w_class／w_card／w_week）。 */
(() => {
  'use strict';
  if (window.__mxW) return;
  const B = document.body, NA = () => window.NativeAgent || null;
  const KEY = 'mx_wd';
  const LSg = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const p2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const hap = () => { try { window.NativePocket && NativePocket.haptic ? NativePocket.haptic('tap') : navigator.vibrate && navigator.vibrate(8); } catch (e) {} };
  const toast = t => { try { if (window.V15 && V15.toast) { V15.toast(t); return; } } catch (e) {} const d = document.createElement('div'); d.className = 'mxWToast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); };
  const I = (d, s) => '<svg aria-hidden="true" width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const IC = {
    back: '<path d="M15 6l-6 6 6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', cam: '<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/>',
    pic: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', home: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><path d="M16.5 13.5v6M13.5 16.5h6"/>'
  };

  /* ---------- 資料 ---------- */
  const blank = () => ({ v: 1, exams: [], classes: [], cards: [], quickVoice: true });
  let D = (() => { try { const o = JSON.parse(LSg(KEY, 'null')); if (o && o.v === 1) return Object.assign(blank(), o); } catch (e) {} return blank(); })();
  let weekCache = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} push(); };

  /* 本週學習：從上課紀錄（IndexedDB mixa_study 的 lessons/*.json）算，不花錢 */
  const monday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  async function lessons() {
    const FS = window.__mixStudy; if (!FS) return [];
    const ks = (await FS.keys()).filter(k => /^lessons\/[^/]+\.json$/.test(k) && !/\.hl\.json$/.test(k));
    const out = []; for (const k of ks) { try { const l = await FS.get(k); if (l && l.start) out.push(l); } catch (e) {} }
    return out.sort((a, b) => a.start - b.start);
  }
  async function week() {
    const st = monday(), w = { start: st, mins: 0, n: 0, days: [false, false, false, false, false, false, false], subj: '', top: '' };
    try {
      const ls = (await lessons()).filter(l => l.start >= st);
      const sc = {}, tops = [];
      ls.forEach(l => { const m = Math.max(1, Math.min(240, Math.round(((l.end || l.last || l.start) - l.start) / 60000))); w.mins += m; w.n++;
        w.days[(new Date(l.start).getDay() + 6) % 7] = true; if (l.subj) sc[l.subj] = (sc[l.subj] || 0) + m;
        const t = l.title || (l.segs && l.segs[0] && l.segs[0].title) || ''; if (t) tops.push(t); });
      w.subj = Object.keys(sc).sort((a, b) => sc[b] - sc[a]).slice(0, 3).join(' · ') || (w.n ? '還沒分科目' : '');
      w.top = tops.length ? '最近：' + tops.slice(-2).reverse().join('、') : '';
    } catch (e) {}
    weekCache = w; return w;
  }
  let pushT = 0;
  function push() { clearTimeout(pushT); pushT = setTimeout(async () => { const n = NA(); if (!n || !n.widgets) return;
    const w = await week(); try { n.widgets(JSON.stringify({ exams: D.exams, classes: D.classes, cards: D.cards.map(c => ({ f: c.f, b: c.b, t: c.t || '' })), quickVoice: D.quickVoice !== false, week: w })); } catch (e) {} }, 300); }
  /* 上完課、App 退到背景時更新摘要 */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });
  setTimeout(push, 2500); setInterval(push, 5 * 60e3);

  /* ---------- 拍照讓 AI 讀（Haiku 看一張圖） ---------- */
  const fileB64 = (f, max) => new Promise((res, rej) => { const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const s = Math.min(1, (max || 1568) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .85).split(',')[1]); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('讀不到這張圖')); }; im.src = u; });
  const PROMPT = {
    exams: () => '從這張圖讀出考試（考程表、行事曆、公告都可能）。今天是 ' + ymd(new Date()) + '。只輸出 JSON，不要其他字：{"exams":[{"name":"科目＋考試名稱，例如「微積分 期末考」","date":"YYYY-MM-DD","time":"HH:MM，沒寫就空字串"}]}。圖上沒寫年份就推成今天之後最近的那一年。讀不到考試就輸出 {"exams":[]}。',
    classes: () => '從這張課表圖讀出每週固定的課。只輸出 JSON，不要其他字：{"classes":[{"d":星期幾的數字（1＝週一…7＝週日）,"s":"開始 HH:MM","e":"結束 HH:MM","name":"課名","room":"教室，沒寫就空字串"}]}。表上只有節次沒有時間時，照台灣大學常見節次推：第 1 節 08:10–09:00、第 2 節 09:10–10:00，之後每節往後一小時、都是整點 10 分開始、上 50 分鐘；中午沒課的話照樣依序推。連續幾節同一門課合成一筆。讀不到就輸出 {"classes":[]}。',
    cards: () => '從這張圖（講義、課本、筆記、單字表）挑出最值得背的單字、專有名詞或公式，最多 20 張卡片。只輸出 JSON，不要其他字：{"cards":[{"f":"正面：單字、名詞或公式名稱","b":"背面：意思、公式本身或一句說明，40 字內"}]}。英文單字背面寫中文意思（台灣用語）。公式用純文字和 Unicode 符號寫（例如 F = ma、∫ x² dx、√、π、Σ、≤），不要用 LaTeX。'
  };
  async function ai(kind, b64, text) {
    const Br = window.__mixBr; if (!Br || !Br.claude) throw new Error('AI 還沒準備好，等一下再試');
    const content = []; if (b64) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } });
    content.push({ type: 'text', text: (text ? text + '\n\n' : '') + PROMPT[kind]() });
    const r = await Br.claude({ model: Br.HAIKU || 'claude-haiku-5-5', max_tokens: 3000, system: '你把圖片或文字整理成 JSON 資料。一律繁體中文（台灣用語）。只輸出 JSON。', messages: [{ role: 'user', content }] });
    const t = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
    return Array.isArray(j[kind]) ? j[kind] : [];
  }
  const clean = {
    exams: a => a.filter(x => x && x.name && /^\d{4}-\d{2}-\d{2}$/.test(x.date)).map(x => ({ id: uid(), name: String(x.name).slice(0, 40), date: x.date, time: /^\d{1,2}:\d{2}$/.test(x.time || '') ? x.time : '' })),
    classes: a => a.filter(x => x && x.name && x.d >= 1 && x.d <= 7 && /^\d{1,2}:\d{2}$/.test(x.s || '')).map(x => ({ id: uid(), d: +x.d, s: x.s.padStart(5, '0'), e: /^\d{1,2}:\d{2}$/.test(x.e || '') ? x.e.padStart(5, '0') : '', name: String(x.name).slice(0, 30), room: String(x.room || '').slice(0, 20) })),
    cards: a => a.filter(x => x && x.f && x.b).map(x => ({ id: uid(), f: String(x.f).slice(0, 80), b: String(x.b).slice(0, 160) }))
  };
  async function importPhoto(kind, file) {
    const st = W.root && W.root.querySelector('.mxWBusy'); if (st) { st.hidden = false; st.querySelector('span').textContent = kind === 'cards' ? 'AI 正在挑重點做卡片…' : 'AI 正在讀這張圖…'; }
    try { const got = clean[kind](await ai(kind, await fileB64(file))); if (!got.length) { toast('圖上沒讀到可以加入的內容'); return; }
      if (kind === 'classes' && D.classes.length && got.length >= 3) D.classes = []; /* 新課表整張取代舊的 */
      D[kind] = D[kind].concat(got); save(); render(); toast('加入了 ' + got.length + ' 筆，可以再改或刪'); }
    catch (e) { toast('辨識失敗：' + (e.message || e).toString().slice(0, 40)); }
    finally { if (st) st.hidden = true; }
  }
  async function cardsFromLessons() {
    const st = W.root.querySelector('.mxWBusy'); st.hidden = false; st.querySelector('span').textContent = 'AI 正在從最近的課挑重點…';
    try { const ls = (await lessons()).slice(-3); let tx = '';
      ls.forEach(l => (l.segs || []).forEach(s => { tx += (s.title ? '【' + s.title + '】' : '') + (s.said || []).join('') + '\n'; }));
      tx = tx.replace(/\s+/g, ' ').slice(-6000);
      if (tx.length < 40) { toast('還沒有上課紀錄，先上一堂課吧'); return; }
      const got = clean.cards(await ai('cards', null, '以下是學生最近上課時老師講的內容（不是圖）：\n' + tx));
      if (!got.length) { toast('沒挑到適合做卡片的內容'); return; }
      D.cards = D.cards.concat(got); save(); render(); toast('做好 ' + got.length + ' 張卡片'); }
    catch (e) { toast('產生失敗：' + (e.message || e).toString().slice(0, 40)); }
    finally { st.hidden = true; }
  }

  /* ---------- 頁面 ---------- */
  const dark = () => { try { const c = getComputedStyle(B).getPropertyValue('--pane') || getComputedStyle(B).backgroundColor; const el = document.createElement('i'); el.style.color = c.trim() || '#fff'; B.append(el); const m = getComputedStyle(el).color.match(/[\d.]+/g).map(Number); el.remove(); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 < .42; } catch (e) { return false; } };
  const css = document.createElement('style'); css.id = 'mxWCss';
  css.textContent =
    '#mxW{position:fixed;inset:0;z-index:70;display:none;flex-direction:column;background:var(--pane,#fff);color:var(--ink,#111);font:15px/1.5 var(--ui,system-ui,sans-serif);--ac:var(--ink,#111);--on:var(--pane,#fff);' +
      'padding:calc(var(--v15st,0px) + 8px) calc(var(--v15sr,0px) + 16px) calc(var(--v15sb,0px) + 16px) calc(var(--v15sl,0px) + 16px);opacity:0;translate:0 18px;transition:opacity .28s ease,translate .38s cubic-bezier(.2,.9,.2,1)}' +
    '#mxW.dk{--ac:#D9B56B;--on:#1E1E20}#mxW.show{opacity:1;translate:0 0}' +
    '#mxW *{box-sizing:border-box}#mxW button{font:inherit;color:inherit;cursor:pointer}' +
    '#mxW .hd{display:flex;align-items:center;gap:6px;height:48px;flex:none}#mxW .hd b{font-size:18px;font-weight:700}' +
    '#mxW .ib{all:unset;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;cursor:pointer}#mxW .ib:active{background:color-mix(in srgb,var(--ink) 8%,transparent)}' +
    '#mxW .tabs{display:flex;gap:4px;padding:4px;margin:4px 0 12px;border-radius:14px;background:color-mix(in srgb,var(--ink) 6%,transparent);flex:none;overflow-x:auto;scrollbar-width:none}' +
    '#mxW .tabs::-webkit-scrollbar{display:none}#mxW .tabs button{all:unset;flex:1 0 auto;text-align:center;padding:7px 10px;border-radius:10px;font-size:14px;cursor:pointer;white-space:nowrap;transition:background .2s,color .2s}' +
    '#mxW .tabs button.on{background:var(--ac);color:var(--on);font-weight:600}' +
    '#mxW .bd{flex:1;overflow-y:auto;overscroll-behavior:contain;padding-bottom:24px;scrollbar-width:none}#mxW .bd::-webkit-scrollbar{display:none}' +
    '#mxW .sec{animation:mxWin .32s cubic-bezier(.2,.9,.2,1)}@keyframes mxWin{from{opacity:0;translate:0 8px}}' +
    '#mxW h4{margin:18px 0 8px;font-size:13px;font-weight:600;opacity:.6}#mxW p.n{margin:4px 0 10px;font-size:13px;opacity:.65}' +
    '#mxW .row{display:flex;align-items:center;gap:10px;padding:11px 12px;border:1px solid var(--line,rgba(0,0,0,.1));border-radius:14px;margin:6px 0;animation:mxWin .3s both}' +
    '#mxW .row .t{flex:1;min-width:0}#mxW .row .t b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#mxW .row .t small{display:block;font-size:12px;opacity:.6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#mxW .row .d{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}#mxW .row .del{all:unset;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;opacity:.45;cursor:pointer}' +
    '#mxW .add{display:grid;gap:8px;padding:12px;border-radius:16px;background:color-mix(in srgb,var(--ink) 4%,transparent);margin:10px 0}' +
    '#mxW .add .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}#mxW input,#mxW textarea{all:unset;box-sizing:border-box;width:100%;padding:10px 12px;border-radius:12px;background:var(--pane);border:1px solid var(--line,rgba(0,0,0,.12));font-size:15px;min-height:42px}' +
    '#mxW textarea{min-height:84px;white-space:pre-wrap}#mxW input::placeholder,#mxW textarea::placeholder{opacity:.45}' +
    '#mxW .btn{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:8px;height:44px;padding:0 16px;border-radius:22px;background:var(--ac);color:var(--on);font-weight:600;cursor:pointer;transition:scale .2s cubic-bezier(.2,.9,.3,1.3),opacity .2s}' +
    '#mxW .btn.g{background:transparent;color:var(--ink);border:1px solid var(--line,rgba(0,0,0,.15))}#mxW .btn:active{scale:.95}#mxW .btns{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}' +
    '#mxW .days{display:flex;gap:6px;margin:4px 0 8px}#mxW .days button{all:unset;flex:1;text-align:center;height:36px;line-height:36px;border-radius:12px;border:1px solid var(--line,rgba(0,0,0,.12));cursor:pointer;font-size:14px}' +
    '#mxW .days button.on{background:var(--ac);color:var(--on);border-color:var(--ac);font-weight:600}' +
    '#mxW .sw{display:flex;align-items:flex-start;gap:12px;padding:12px;border:1px solid var(--line,rgba(0,0,0,.12));border-radius:14px;margin:8px 0;cursor:pointer}#mxW .sw input{all:revert;width:20px;height:20px;margin:2px 0 0;accent-color:var(--ac);flex:none}' +
    '#mxW .sw small{display:block;font-size:12px;opacity:.6}' +
    '#mxW .demo{display:flex;align-items:center;gap:12px;height:64px;padding:0 18px;border-radius:24px;background:var(--ac);color:var(--on);width:min(100%,260px);margin:8px auto 4px}#mxW .demo b{font-size:18px;display:block}#mxW .demo small{opacity:.7;font-size:12px}' +
    '#mxW .steps{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;margin:14px 0;font-size:14px;align-items:center}#mxW .steps i{font-style:normal;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;border:1.5px solid var(--ac);font-size:12px;font-weight:700}' +
    '#mxW .stat{display:flex;align-items:baseline;gap:6px;margin:8px 0 4px}#mxW .stat b{font-size:40px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1}' +
    '#mxW .dots{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-size:11px;margin:10px 0}#mxW .dots span{display:grid;justify-items:center;gap:4px;opacity:.75}' +
    '#mxW .dots u{display:block;width:12px;height:12px;border-radius:50%;background:color-mix(in srgb,var(--ink) 10%,transparent)}#mxW .dots u.on{background:var(--ac)}#mxW .dots u.td{box-shadow:0 0 0 1.5px var(--ac)}' +
    '#mxW .mxWBusy{position:sticky;bottom:0;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;background:var(--ac);color:var(--on);font-size:14px;margin-top:10px}' +
    '#mxW .mxWBusy[hidden]{display:none}#mxW .mxWBusy i{width:16px;height:16px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:mxWsp 1s linear infinite}@keyframes mxWsp{to{rotate:360deg}}' +
    '#mxW .empty{padding:18px;text-align:center;opacity:.55;font-size:14px}' +
    '.mxWToast{position:fixed;left:50%;bottom:calc(var(--v15sb,0px) + 90px);translate:-50% 0;z-index:90;padding:10px 16px;border-radius:20px;background:var(--ink,#111);color:var(--pane,#fff);font:14px system-ui}' +
    '.mxWBlk{margin:6px 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.35);border-radius:12px}.mxWBlk b{display:block;font-size:14px;font-weight:700!important;margin-bottom:4px}.mxWBlk small{display:block;font-size:12px;opacity:.65;margin-bottom:8px}' +
    /* 快問：照片從全螢幕縮成卡片、讀題中掃描線、送出後縮成角落小圖再淡出 */
    '#mxQk{position:fixed;inset:0;z-index:65;pointer-events:none}' +
    '#mxQk .cd{position:absolute;left:50%;top:calc(var(--v15st,0px) + 64px);width:min(80vw,340px);translate:-50% 0;border-radius:24px;overflow:hidden;background:var(--pane,#fff);color:var(--ink,#111);' +
      'box-shadow:0 20px 60px rgba(0,0,0,.22),0 0 0 1px var(--line,rgba(0,0,0,.08));transition:top .6s cubic-bezier(.2,.9,.2,1),left .6s cubic-bezier(.2,.9,.2,1),width .6s cubic-bezier(.2,.9,.2,1),translate .6s cubic-bezier(.2,.9,.2,1),border-radius .6s,opacity .45s ease,scale .45s ease}' +
    '#mxQk.full .cd{top:0;width:100vw;border-radius:0;box-shadow:none}#mxQk.full .ph{height:100vh}' +
    '#mxQk .ph{position:relative;height:min(42vh,320px);background:color-mix(in srgb,var(--ink,#111) 6%,transparent);transition:height .6s cubic-bezier(.2,.9,.2,1)}' +
    '#mxQk .ph img{width:100%;height:100%;object-fit:contain;display:block;opacity:0;transition:opacity .35s}#mxQk .ph img.ok{opacity:1}' +
    '#mxQk.read .ph::after{content:"";position:absolute;left:0;right:0;height:38%;top:-38%;background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--pane,#fff) 55%,transparent),transparent);animation:mxQs 1.6s cubic-bezier(.4,0,.2,1) infinite}' +
    '@keyframes mxQs{to{top:100%}}' +
    '#mxQk .cp{padding:12px 16px 14px;font:15px/1.45 var(--ui,system-ui);transition:opacity .3s}#mxQk .cp small{display:block;font-size:12px;opacity:.55;margin-bottom:2px}' +
    '#mxQk .cp span{display:block;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
    '#mxQk.full .cp{opacity:0}' +
    '#mxQk.mini .cd{top:calc(var(--v15st,0px) + 58px);left:calc(var(--v15sl,0px) + 14px);width:56px;translate:0 0;border-radius:14px;pointer-events:auto}#mxQk.mini .ph{height:56px}#mxQk.mini .cp{display:none}' +
    '#mxQk.gone .cd{opacity:0;scale:.6}#mxQk.peek{pointer-events:auto;background:rgba(0,0,0,.55)}#mxQk.peek .cd{top:50%;left:50%;width:min(92vw,520px);translate:-50% -50%;border-radius:18px}#mxQk.peek .ph{height:auto;max-height:80vh}#mxQk.peek .ph img{height:auto;max-height:80vh;object-fit:contain}#mxQk.peek .cp{display:none}';
  document.head.appendChild(css);

  const W = { root: null, tab: 'quick', day: 0 };
  const TABS = [['quick', '快問'], ['exams', '考試倒數'], ['classes', '今日課表'], ['cards', '單字公式卡'], ['week', '本週學習']];
  const WIDGET = { quick: 'QuickWidget', exams: 'ExamWidget', classes: 'ClassWidget', cards: 'CardWidget', week: 'WeekWidget' };
  function placed() { try { const n = NA(); return n && n.widgetsPlaced ? JSON.parse(n.widgetsPlaced()) : {}; } catch (e) { return {}; } }
  const pinBtn = tab => { const n = NA(), has = (placed()[WIDGET[tab]] || 0) > 0; if (!n || !n.pinWidget) return '';
    return '<button type="button" class="btn g" data-a="pin">' + I(IC.home, 18) + (has ? '已在桌面，再放一個' : '放到桌面') + '</button>'; };
  const daysTo = s => { const d = new Date(s + 'T12:00:00'), t = new Date(); t.setHours(12, 0, 0, 0); return Math.round((d - t) / 864e5); };
  const WD = ['', '週一', '週二', '週三', '週四', '週五', '週六', '週日'];
  const today = () => ((new Date().getDay() + 6) % 7) + 1;
  const photoBtns = kind => '<div class="btns"><button type="button" class="btn" data-a="shoot" data-k="' + kind + '">' + I(IC.cam, 18) + '拍照匯入</button><button type="button" class="btn g" data-a="album" data-k="' + kind + '">' + I(IC.pic, 18) + '從相簿</button></div>';

  function body() {
    const t = W.tab;
    if (t === 'quick') return '<div class="sec"><div class="demo">' + I(IC.cam, 26) + '<div><b>快問</b><small>拍照就問</small></div></div>' +
      '<div class="steps"><i>1</i><span>按桌面上的「快問」</span><i>2</i><span>直接開相機，拍下題目</span><i>3</i><span>說出你想問什麼（不說話就直接教這題）</span><i>4</i><span>回到 App，老師直接用動畫講解</span></div>' +
      '<div class="btns">' + pinBtn('quick') + '<button type="button" class="btn" data-a="try">' + I(IC.cam, 18) + '現在試試</button></div>' +
      '<label class="sw"><input type="checkbox" data-k="voice"' + (D.quickVoice !== false ? ' checked' : '') + '><span>拍完照後說出問題<small>關掉的話，拍完就直接教這題</small></span></label>' +
      '<p class="n">也可以長按 App 圖示選「快問」。其他小工具在上面的分頁設定，放到桌面後就會自己更新。</p></div>';
    if (t === 'exams') { const a = D.exams.slice().sort((x, y) => x.date.localeCompare(y.date));
      return '<div class="sec">' + photoBtns('exams') + '<p class="n">拍考程表、行事曆或老師的公告，AI 會讀出科目和日期。</p>' +
        (a.length ? a.map(e => { const d = daysTo(e.date); return '<div class="row" data-id="' + e.id + '"><div class="t"><b>' + esc(e.name) + '</b><small>' + esc(e.date.slice(5).replace('-', '/')) + (e.time ? ' ' + esc(e.time) : '') + '</small></div><span class="d">' + (d < 0 ? '已考完' : d === 0 ? '今天' : '還有 ' + d + ' 天') + '</span><button type="button" class="del" data-a="del" aria-label="刪除">' + I(IC.x, 16) + '</button></div>'; }).join('') : '<div class="empty">還沒有考試</div>') +
        '<div class="add"><input data-f="name" placeholder="科目與考試，例如：微積分 期末考"><div class="two"><input data-f="date" type="date"><input data-f="time" type="time"></div><button type="button" class="btn" data-a="addExam">' + I(IC.plus, 18) + '加入</button></div>' + pinBtn('exams') + '</div>'; }
    if (t === 'classes') { const d = W.day || today(), a = D.classes.filter(c => c.d === d).sort((x, y) => x.s.localeCompare(y.s));
      return '<div class="sec">' + photoBtns('classes') + '<p class="n">拍學校的課表（截圖也可以），AI 會讀出每天的課和時間；整張新課表會取代舊的。</p>' +
        '<div class="days">' + [1, 2, 3, 4, 5, 6, 7].map(i => '<button type="button" data-day="' + i + '" class="' + (i === d ? 'on' : '') + '">' + WD[i].slice(1) + '</button>').join('') + '</div>' +
        (a.length ? a.map(c => '<div class="row" data-id="' + c.id + '"><span class="d">' + esc(c.s) + '</span><div class="t"><b>' + esc(c.name) + '</b><small>' + esc((c.e ? c.s + '–' + c.e : c.s) + (c.room ? '　' + c.room : '')) + '</small></div><button type="button" class="del" data-a="del" aria-label="刪除">' + I(IC.x, 16) + '</button></div>').join('') : '<div class="empty">' + WD[d] + '沒有課</div>') +
        '<div class="add"><input data-f="name" placeholder="課名"><div class="two"><input data-f="s" type="time" value="08:10"><input data-f="e" type="time" value="09:00"></div><input data-f="room" placeholder="教室（可不填）"><button type="button" class="btn" data-a="addClass">' + I(IC.plus, 18) + '加到' + WD[d] + '</button></div>' +
        '<div class="btns">' + pinBtn('classes') + (D.classes.length ? '<button type="button" class="btn g" data-a="clearClasses">清空課表</button>' : '') + '</div></div>'; }
    if (t === 'cards') return '<div class="sec">' + photoBtns('cards') + '<div class="btns"><button type="button" class="btn g" data-a="fromLessons">' + I(IC.spark, 18) + '從最近的課產生</button></div>' +
      '<p class="n">拍講義、課本或單字表，AI 挑出值得背的單字和公式。桌面上點卡片翻面，右下換下一張。</p>' +
      '<div class="add"><div class="two"><input data-f="f" placeholder="正面（單字／公式名稱）"><input data-f="b" placeholder="背面（意思／公式）"></div><button type="button" class="btn" data-a="addCard">' + I(IC.plus, 18) + '加一張</button>' +
      '<textarea data-f="bulk" placeholder="一次貼很多張：每行一張，正面和背面用 | 或 Tab 分開&#10;例如：derivative | 導數"></textarea><button type="button" class="btn g" data-a="bulk">全部加入</button></div>' +
      (D.cards.length ? '<h4>' + D.cards.length + ' 張卡片</h4>' + D.cards.map(c => '<div class="row" data-id="' + c.id + '"><div class="t"><b>' + esc(c.f) + '</b><small>' + esc(c.b) + '</small></div><button type="button" class="del" data-a="del" aria-label="刪除">' + I(IC.x, 16) + '</button></div>').join('') : '<div class="empty">還沒有卡片</div>') +
      '<div class="btns">' + pinBtn('cards') + (D.cards.length ? '<button type="button" class="btn g" data-a="clearCards">全部刪除</button>' : '') + '</div></div>';
    if (t === 'week') { const w = weekCache || { mins: 0, n: 0, days: [], subj: '', top: '' }, td = today();
      return '<div class="sec"><div class="stat"><b>' + (w.mins >= 60 ? (w.mins / 60).toFixed(1) : w.mins) + '</b><span>' + (w.mins >= 60 ? '小時' : '分鐘') + '　·　' + w.n + ' 堂課</span></div>' +
        '<div class="dots">' + [1, 2, 3, 4, 5, 6, 7].map(i => '<span><u class="' + (w.days[i - 1] ? 'on' : '') + (i === td ? ' td' : '') + '"></u>' + WD[i].slice(1) + '</span>').join('') + '</div>' +
        '<div class="row"><div class="t"><b>' + esc(w.subj || '這週還沒上課') + '</b><small>' + esc(w.top || '上過的課會自動算進來') + '</small></div></div>' +
        '<p class="n">從這台手機的上課紀錄自動計算，不花 AI 點數。</p><div class="btns">' + pinBtn('week') + '</div></div>'; }
    return '';
  }
  function render() { const R = W.root; if (!R || R.style.display === 'none') return; R.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === W.tab)); R.querySelector('.bd').innerHTML = body(); }

  const fin = (cap) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (cap) i.setAttribute('capture', 'environment'); i.style.display = 'none'; document.body.append(i); return i; };
  function root() {
    if (W.root) return W.root;
    const R = document.createElement('div'); R.id = 'mxW'; R.setAttribute('role', 'dialog'); R.setAttribute('aria-label', '桌面小工具');
    R.innerHTML = '<div class="hd"><button type="button" class="ib" data-a="close" aria-label="返回">' + I(IC.back, 22) + '</button><b>桌面小工具</b></div>' +
      '<div class="tabs" role="tablist">' + TABS.map(t => '<button type="button" role="tab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div><div class="bd"></div>' +
      '<div class="mxWBusy" hidden><i></i><span></span></div>';
    document.body.append(R); W.root = R;
    let pickKind = '';
    const fCam = fin(true), fPic = fin(false);
    [fCam, fPic].forEach(f => f.onchange = () => { const x = f.files && f.files[0]; f.value = ''; if (x && pickKind) importPhoto(pickKind, x); });
    const val = (k) => (R.querySelector('[data-f="' + k + '"]') || {}).value || '';
    R.addEventListener('click', e => {
      const tb = e.target.closest('.tabs button'); if (tb) { hap(); W.tab = tb.dataset.t; if (W.tab === 'week') week().then(render); render(); R.querySelector('.bd').scrollTop = 0; return; }
      const dy = e.target.closest('[data-day]'); if (dy) { W.day = +dy.dataset.day; render(); return; }
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'close') return close();
      if (a === 'pin') { hap(); const ok = NA() && NA().pinWidget(WIDGET[W.tab]); if (!ok) toast('長按桌面空白處 → 小工具 → Note Things'); setTimeout(render, 4000); return; }
      if (a === 'try') { close(); setTimeout(() => quickNow(), 250); return; }
      if (a === 'shoot' || a === 'album') { pickKind = b.dataset.k; (a === 'shoot' ? fCam : fPic).click(); return; }
      if (a === 'del') { const id = b.closest('[data-id]').dataset.id; const k = W.tab; D[k] = D[k].filter(x => x.id !== id); save(); render(); return; }
      if (a === 'addExam') { const n = val('name').trim(), d = val('date'); if (!n || !d) { toast('要填科目和日期'); return; } D.exams.push({ id: uid(), name: n, date: d, time: val('time') }); save(); render(); hap(); return; }
      if (a === 'addClass') { const n = val('name').trim(), s = val('s'); if (!n || !s) { toast('要填課名和開始時間'); return; } D.classes.push({ id: uid(), d: W.day || today(), s, e: val('e'), name: n, room: val('room').trim() }); save(); render(); hap(); return; }
      if (a === 'clearClasses') { D.classes = []; save(); render(); return; }
      if (a === 'addCard') { const f = val('f').trim(), bb = val('b').trim(); if (!f || !bb) { toast('正面和背面都要填'); return; } D.cards.unshift({ id: uid(), f, b: bb }); save(); render(); hap(); return; }
      if (a === 'bulk') { const got = val('bulk').split('\n').map(l => l.split(/\s*[|｜\t]\s*/)).filter(p => p.length >= 2 && p[0].trim() && p[1].trim()).map(p => ({ id: uid(), f: p[0].trim().slice(0, 80), b: p.slice(1).join(' ').trim().slice(0, 160) }));
        if (!got.length) { toast('每行要有「正面 | 背面」'); return; } D.cards = got.concat(D.cards); save(); render(); toast('加入了 ' + got.length + ' 張'); return; }
      if (a === 'fromLessons') { cardsFromLessons(); return; }
      if (a === 'clearCards') { D.cards = []; save(); render(); return; }
    });
    R.addEventListener('change', e => { if (e.target.dataset.k === 'voice') { D.quickVoice = e.target.checked; save(); } });
    return R;
  }
  function open(tab) { const R = root(); R.classList.toggle('dk', dark()); if (tab) W.tab = tab; W.day = W.day || today(); R.style.display = 'flex'; render(); week().then(render);
    requestAnimationFrame(() => requestAnimationFrame(() => R.classList.add('show'))); }
  function close() { const R = W.root; if (!R || R.style.display === 'none') return false; R.classList.remove('show'); setTimeout(() => { R.style.display = 'none'; }, 300); return true; }
  /* 返回鍵先關這頁 */
  (function hookBack(k) { const o = window.__pkBack; if (typeof o !== 'function' && k < 40) { setTimeout(() => hookBack(k + 1), 300); return; }
    window.__pkBack = function () { if (close()) return true; if (Q.el && Q.el.classList.contains('peek')) { Q.el.classList.remove('peek'); return true; } return o ? o.apply(this, arguments) : false; }; })(0);

  /* 設定裡加入口（跟「上課紀錄」同一種樣子） */
  function inject() {
    ['settings', 'shSet'].forEach(id => { const host = document.getElementById(id); if (!host || host.querySelector('.mxWBlk')) return;
      const d = document.createElement('div'); d.className = 'mxWBlk';
      d.innerHTML = '<b>桌面小工具</b><small>一鍵快問、考試倒數、今日課表、單字公式卡、本週學習。</small><button type="button">設定小工具</button>';
      d.querySelector('button').onclick = () => { try { window.__v15 && __v15.mobile && __v15.mobile.closeAll && __v15.mobile.closeAll(); } catch (e) {} open(); };
      const after = host.querySelector('.mxRecBlk') || host.querySelector('.mxLpBlk') || host.querySelector(id === 'settings' ? 'h2' : 'h3'); after ? after.insertAdjacentElement('afterend', d) : host.prepend(d); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject); else inject();
  setInterval(inject, 1500);

  /* ---------- 一鍵快問 ---------- */
  const Q = { el: null, img: '', q: undefined, sent: false, t: 0 };
  function qEl() {
    if (Q.el) return Q.el;
    const d = document.createElement('div'); d.id = 'mxQk';
    d.innerHTML = '<div class="cd"><div class="ph"><img alt="快問的照片"></div><div class="cp"><small>快問</small><span>整理照片…</span></div></div>';
    d.addEventListener('click', () => { if (d.classList.contains('peek')) d.classList.remove('peek'); else if (d.classList.contains('mini')) d.classList.add('peek'); });
    document.body.append(d); Q.el = d; return d;
  }
  const cap = (s, t) => { const e = qEl(); e.querySelector('.cp small').textContent = s; e.querySelector('.cp span').textContent = t; };
  function qShow() {
    const e = qEl(); clearTimeout(Q.t);
    try { close(); window.__mixLesson && __mixLesson.close && __mixLesson.close(); B.classList.remove('agmenu'); } catch (x) {}
    e.className = 'full read'; e.style.display = '';
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove('full')));
  }
  function qReset() { Q.img = ''; Q.q = undefined; Q.sent = false; }
  function qDone(delay) {
    const e = Q.el; if (!e) return; clearTimeout(Q.t);
    /* 分鏡出來之後再收起來（最多等 25 秒） */
    const t0 = Date.now();
    const step = () => { const showing = window.__mixShowing && window.__mixShowing();
      if (!showing && Date.now() - t0 < 25000) { Q.t = setTimeout(step, 300); return; }
      e.classList.remove('read'); e.classList.add('mini');
      Q.t = setTimeout(() => { if (!e.classList.contains('peek')) { e.classList.add('gone'); setTimeout(() => { if (e.classList.contains('gone')) e.style.display = 'none'; }, 500); } }, 6000); };
    Q.t = setTimeout(step, delay || 900);
  }
  function qSend() {
    if (Q.sent || !Q.img || Q.q === undefined) return; Q.sent = true;
    const q = String(Q.q || '').trim();
    cap(q ? '你問' : '快問', q || '直接教這題');
    const say = (q ? q + '\n\n' : '') + '（我用桌面的「快問」拍了上面這張照片' + (q ? '，問題就是上面這句' : '，沒有另外說問題，請直接教我這題') +
      '。請馬上開始：先用一句話說你看到的題目或內容，接著呼叫畫圖工具，邊畫邊一步一步講解；不要先問我要講解、解題還是重畫，也不要逐字念出照片內容。）';
    try {
      const L = window.__qlive ? __qlive() : {};
      /* 沒在通話中：用文字輸入模式開始（老師照樣出聲、畫圖，但不開麥克風，不會被環境聲音打斷）；要說話按語音鍵就回語音模式 */
      if (!L.want && window.__mixText && !__mixText.on()) __mixText.enter(false);
    } catch (e) {}
    /* 主程式還沒好（冷啟動、登入畫面）就等它，最多 60 秒 */
    const img = Q.img, t0 = Date.now();
    const go = () => {
      if (typeof window.__feed !== 'function') { if (Date.now() - t0 < 60000) { setTimeout(go, 300); return; } toast('App 還沒準備好，請再按一次快問'); return; }
      try { window.__feed([{ v: img }, { t: say, u: q || '（快問：拍了一張照片）' }]); } catch (e) { toast('送不出去：' + (e.message || e)); return; }
      try { hap(); } catch (e) {}
      qDone();
    };
    setTimeout(go, 450);
  }
  window.__quickAsk = o => {
    o = o || {};
    if (o.cancel) { if (Q.el && !Q.sent) Q.el.style.display = 'none'; qReset(); return; }
    if (o.fail) { toast(o.fail === 'cam' ? '打不開相機' : '照片讀不出來，再拍一次'); if (Q.el) Q.el.style.display = 'none'; qReset(); return; }
    if (o.wait) { qReset(); qShow(); cap('快問', D.quickVoice !== false ? '說出你想問什麼…' : '看題目中…'); return; }
    if (o.img) { if (Q.sent) qReset(); if (!Q.el || Q.el.style.display === 'none') qShow(); Q.img = o.img; const im = qEl().querySelector('img'); im.classList.remove('ok'); im.onload = () => im.classList.add('ok'); im.src = 'data:image/jpeg;base64,' + o.img; }
    if (o.q !== undefined) { Q.q = o.q; if (!Q.img) cap(o.q ? '你問' : '快問', o.q || '看題目中…'); }
    qSend();
  };
  /* App 裡的「現在試試」：外殼有快問就走外殼（相機→說問題）；沒有（網頁）就用檔案選擇 */
  function quickNow() {
    const n = NA(); if (n && n.quick) { n.quick(); return; }
    const f = fin(true); f.onchange = () => { const x = f.files && f.files[0]; f.remove(); if (!x) return; window.__quickAsk({ wait: 1 }); fileB64(x, 1600).then(b => window.__quickAsk({ img: b, q: '' })).catch(() => window.__quickAsk({ fail: 'img' })); }; f.click();
  }

  /* 從小工具點進來 */
  (function hookOpen(k) { const o = window.__agentOpen; if (typeof o !== 'function' && k < 40) { setTimeout(() => hookOpen(k + 1), 300); return; }
    window.__agentOpen = function (what, id) {
      const map = { w_exam: 'exams', w_class: 'classes', w_card: 'cards' };
      if (map[what]) { open(map[what]); return; }
      if (what === 'w_week') { open('week'); return; }
      return o ? o.apply(this, arguments) : undefined;
    }; })(0);

  window.__mxW = { open, close, push, data: () => D, week, quickNow };
})();
