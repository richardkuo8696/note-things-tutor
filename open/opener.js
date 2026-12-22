/* 打開就上課（Richard 12/22 選的測試版）：App 一打開，老師就用事先備好的圖和聲音先開口，學生只要回答。
   為什麼放在最前面：學習頁有 3.7 MB，要好幾秒才能用；開場的圖和聲音已經存在裝置裡，不用等它，也不用等 AI。
   流程：拿出備好的開場（IndexedDB mixa_study 的 open/next）→ 圖＋聲音 → 問一個問題 → 背景把 App 和麥克風準備好
        → 學生一回答，就交給正常的上課流程（open/lesson.js），老師的下一張圖出來時這一層淡掉。
   沒有備好的（第一次用）：用 open/starters.js 的通用開場。沒登入就不出現，直接走原本的登入。
   瀏覽器規定：網頁沒被碰過時可能不准出聲。被擋時圖和字先出來，碰畫面任何地方就開始說；App（APK）沒有這個限制。
   localStorage nt_open_off=1 關掉。記錄：nt_open = { miss 連續沒回答次數, last:{id:時間} }，nt_open_log = 最近 40 次的秒數與結果。 */
(() => {
  'use strict';
  if (window.__opener) return;
  const LSg = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, LSs = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const J = (k, d) => { try { return JSON.parse(LSg(k) || '') || d; } catch (e) { return d; } };
  let holdF = null, held = true; const release = () => { held = false; const f = holdF; holdF = null; if (f) f(); };
  window.__opHold = f => { if (held) holdF = f; else f(); };
  const sess = J('nt_srv_sess', null), logged = !!(sess && sess.token && sess.exp > Date.now() + 60e3);
  if (LSg('nt_open_off') === '1' || !logged) { held = false; window.__opener = { off: 1 }; return; }

  const T0 = Date.now(), ST = J('nt_open', { miss: 0, last: {} }), rec = { at: T0 };
  const sec = () => +((Date.now() - T0) / 1000).toFixed(2);
  const saveSt = () => LSs('nt_open', JSON.stringify(ST));
  const saveLog = () => { const a = J('nt_open_log', []), i = a.findIndex(x => x.at === T0); if (i >= 0) a[i] = rec; else a.push(rec); LSs('nt_open_log', JSON.stringify(a.slice(-40))); };
  /* 連續三次打開都沒回答：可能只是想用別的功能，之後只放圖和問題、不自己出聲，碰了才開始 */
  const shy = ST.miss >= 3;

  /* ---------- 顏色：用上次上課時畫板真正的底色；第一次照系統 ---------- */
  let pal = J('nt_open_pal', null) || (matchMedia('(prefers-color-scheme: dark)').matches ? { bg: '#111113', ink: '#f5f5f7', dark: true, lum: .07 } : { bg: '#ffffff', ink: '#111111', dark: false, lum: 1 });

  const el = (t, id, html) => { const e = document.createElement(t); if (id) e.id = id; if (html) e.innerHTML = html; return e; };
  const css = el('style');
  css.textContent = `
  #opn{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:var(--obg);color:var(--oink);font:16px/1.5 "Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;transition:opacity .4s ease;-webkit-tap-highlight-color:transparent;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);box-sizing:border-box}
  #opn.out{opacity:0;pointer-events:none}
  #opTop{flex:none;display:flex;justify-content:flex-end;padding:12px 16px 0}
  #opPic{flex:1;min-height:0;position:relative;margin:0 16px;overflow:hidden;opacity:0;transition:opacity .35s ease}#opPic.on{opacity:1}
  #opPic iframe{position:absolute;border:0;transform-origin:0 0;pointer-events:none}
  #opBot{flex:none;display:flex;flex-direction:column;align-items:center;gap:14px;padding:12px 16px 26px}
  #opSay{min-height:52px;max-width:680px;text-align:center;font-size:19px;line-height:1.4;text-wrap:balance;display:flex;align-items:center}
  #opRow{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap}
  #opn button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;height:44px;padding:0 18px;border-radius:22px;font-size:15px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;transition:background-color .2s,scale .15s}
  #opn button:active{scale:.95}#opn button:focus-visible{outline:2px solid var(--oacc);outline-offset:2px}
  #opn .q{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--oink) 22%,transparent)}
  #opn .n{font-weight:500;opacity:.65;padding:0 12px}
  #opn #opMain{min-width:176px;height:56px;border-radius:28px;gap:10px;background:var(--oink);color:var(--obg)}
  #opn[data-s=say] #opMain,#opn[data-s=load] #opMain,#opn[data-s=think] #opMain,#opn[data-s=listen] #opMain{cursor:default}
  #opMain i{display:none;gap:3px;align-items:center;height:20px}#opMain i b{width:3px;height:20px;border-radius:2px;background:currentColor;transform:scaleY(.2)}
  #opn[data-s=say] #opMain i,#opn[data-s=listen] #opMain i,#opn[data-s=think] #opMain i,#opn[data-s=load] #opMain i{display:flex}
  #opn[data-s=say] #opMain i b{animation:opB .7s ease-in-out infinite alternate}#opn[data-s=think] #opMain i b,#opn[data-s=load] #opMain i b{animation:opB 1.1s ease-in-out infinite alternate}
  #opMain i b:nth-child(2){animation-delay:-.35s!important}#opMain i b:nth-child(3){animation-delay:-.6s!important}#opMain i b:nth-child(4){animation-delay:-.2s!important}
  @keyframes opB{to{transform:scaleY(1)}}
  #opn[data-s=listen] #opMain{transition:none;background:var(--oacc);color:#fff}
  #opIn{display:none;width:min(560px,calc(100vw - 32px));height:52px;box-sizing:border-box;border-radius:26px;align-items:center;padding:0 6px 0 20px;box-shadow:inset 0 0 0 1.5px var(--oink)}
  #opn.ty #opIn{display:flex}#opn.ty #opRow{display:none}
  #opIn input{all:unset;flex:1;min-width:0;font-size:16px;height:100%;color:inherit}#opn #opIn button{height:40px;background:var(--oink);color:var(--obg)}
  @media(max-width:480px){#opRow{gap:8px;flex-wrap:nowrap}#opn button{padding:0 13px}#opn #opMain{min-width:0;padding:0 16px}}
  @media(prefers-reduced-motion:reduce){#opMain i b{animation:none!important;transform:scaleY(.6)}}`;
  const O = el('div', 'opn', '<div id="opTop"><button type="button" class="n" data-a="skip">先不上課</button></div><div id="opPic"></div><div id="opBot"><div id="opSay" aria-live="polite"></div><div id="opRow"><button type="button" class="q" data-a="type">打字回答</button><button type="button" id="opMain" data-a="main"><i aria-hidden="true"><b></b><b></b><b></b><b></b></i><span></span></button><button type="button" class="q" data-a="next">換一題</button></div><form id="opIn"><input type="text" aria-label="打字回答" placeholder="猜猜看，猜錯也沒關係" enterkeyhint="send"><button type="submit">送出</button></form></div>');
  O.setAttribute('role', 'dialog'); O.setAttribute('aria-label', '老師的開場');
  const Q = s => O.querySelector(s), pic = Q('#opPic'), sayE = Q('#opSay'), mainT = Q('#opMain span');
  const paint = () => { O.style.setProperty('--obg', pal.bg); O.style.setProperty('--oink', pal.ink); O.style.setProperty('--oacc', pal.dark ? '#b48f55' : '#e5533d'); };
  paint(); document.documentElement.append(css, O);
  let state = ''; const TXT = { load: '準備中', tap: '碰一下，聽老師說', say: '老師在說', mic: '開麥克風回答', listen: '換你，直接說', idle: '按一下再回答', think: '老師在想' };
  const set = s => { state = s; O.dataset.s = s; mainT.textContent = TXT[s] || ''; };
  set('load');

  /* ---------- 畫面：跟上課同一個分鏡引擎 ---------- */
  let fr = null, SW = 0, SH = 0, rid = 0; const pend = new Map(); let rdy; const engReady = new Promise(r => { rdy = r; });
  const place = () => { if (!fr) return; const w = pic.clientWidth, h = pic.clientHeight, k = Math.min(w / SW, h / SH); fr.style.transform = 'translate(' + ((w - SW * k) / 2) + 'px,' + ((h - SH * k) / 2) + 'px) scale(' + k + ')'; };
  const mount = () => { const w = Math.max(200, pic.clientWidth), h = Math.max(200, pic.clientHeight), k = Math.min(1, Math.max(.62, Math.min(w / 1280, h / 800)));
    SW = Math.round(Math.max(560, Math.min(2600, w / k))); SH = Math.round(Math.max(400, Math.min(2000, h / k)));
    fr = el('iframe'); fr.title = '老師的圖'; fr.tabIndex = -1; fr.src = 'mixa/engine.html?nosub=1&w=' + SW + '&h=' + SH + (pal.dark ? '&dk=1&lum=' + (+pal.lum || .07).toFixed(3) + '&bg=' + encodeURIComponent(pal.bg) : '');
    fr.style.width = SW + 'px'; fr.style.height = SH + 'px'; pic.append(fr); place(); };
  addEventListener('message', e => { if (!fr || e.source !== fr.contentWindow) return; const m = e.data || {}; if (m.ev === 'ready') rdy(); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  addEventListener('resize', place);
  const post = o => { try { fr.contentWindow.postMessage(o, '*'); } catch (e) {} };
  const show = async (frames, title) => { await engReady; const id = 'o' + (++rid); const p = new Promise(r => { pend.set(id, r); setTimeout(() => r({ error: '逾時' }), 6000); }); post({ cmd: 'play', id, spec: { title: title || '', frames, cue: true } }); const r = await p; pic.classList.add('on'); return r; };
  /* 開場的格：兩格鋪陳＋最後一格把問題寫在畫面上 */
  const framesOf = op => op.frames.concat([{ say: '', show: { ask: { kind: 'ask', q: op.question } }, focus: ['ask'] }]);
  const lines = op => op.frames.map(f => f.say).concat([op.question]);

  /* ---------- 存在裝置裡的開場 ---------- */
  const db = new Promise((res, rej) => { const r = indexedDB.open('mixa_study', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const get = async k => { try { const d = await db; return await new Promise(res => { const q = d.transaction('files').objectStore('files').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } };
  const put = async (k, v) => { try { const d = await db; d.transaction('files', 'readwrite').objectStore('files').put(v, k); } catch (e) {} };
  const starters = () => window.__opStarters ? Promise.resolve(window.__opStarters) : new Promise(r => { const s = el('script'); s.charset = 'utf-8'; s.src = 'open/starters.js?v=1'; s.onload = () => r(window.__opStarters || []); s.onerror = () => r([]); document.head.append(s); });
  async function pick(noPrep) {
    const n = noPrep ? null : await get('open/next');
    if (n && !n.used && (n.miss || 0) < 2 && Array.isArray(n.frames) && n.pcm) return Object.assign(n, { prep: 1 });
    const L = await starters(), a = L.slice().sort((x, y) => (ST.last[x.id] || 0) - (ST.last[y.id] || 0))[0];
    if (!a) return null; const au = await get('open/start/' + a.id); return Object.assign({}, a, { pcm: au && au.pcm || null });
  }

  /* ---------- 聲音 ---------- */
  let ac = null, src = null, run = 0;
  const canPlay = async () => { try { ac = ac || new AudioContext(); if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 250))]); return ac.state === 'running'; } catch (e) { return false; } };
  const clip = (pcm, my) => new Promise(res => { if (my !== run || !pcm || !pcm.length) return res(); const b = ac.createBuffer(1, pcm.length, 24000), f = b.getChannelData(0); for (let i = 0; i < pcm.length; i++) f[i] = pcm[i] / 32768; src = ac.createBufferSource(); src.buffer = b; src.connect(ac.destination); src.onended = () => res(); src.start(); });
  const hush = () => { run++; try { src && src.stop(); } catch (e) {} src = null; };

  /* ---------- 學習頁（open/lesson.js） ---------- */
  const learn = () => { try { if (window.__ntOpen) return window.__ntOpen; const f = document.getElementById('fT'); return f && f.contentWindow.__ntOpen || null; } catch (e) { return null; } };
  const learnReady = ms => new Promise(r => { const t = Date.now(); const f = () => { const L = learn(); if (L) return r(L); if (Date.now() - t > ms) return r(null); setTimeout(f, 80); }; f(); });

  let op = null, done = false, answered = false;
  const bye = () => { if (done) return; done = true; hush(); clearInterval(iv); O.classList.add('out'); release(); setTimeout(() => { O.remove(); css.remove(); try { ac && ac.close(); } catch (e) {} ac = null; }, 450); };

  async function begin(o) {
    hush(); const my = run; op = o; rec.id = o.prep ? 'prep' : o.id; answered = false; O.classList.remove('ty'); sayE.textContent = '';
    ST.last[o.id || 'prep'] = Date.now(); ST.miss++; saveSt(); if (o.prep) { o.miss = (o.miss || 0) + 1; put('open/next', o); }
    const r = await show(framesOf(o), o.topic); if (my !== run) return; if (rec.pic == null) { rec.pic = sec(); saveLog(); } release();
    if (r.error) console.warn('[open] 開場的圖畫不出來', r.error);
    if (shy && !rec.touched || !await canPlay()) { if (my !== run) return; if (!ac || ac.state !== 'running') rec.blocked = 1; sayE.textContent = lines(o)[0]; set('tap'); return; }
    speak(my);
  }
  async function speak(my) {
    const o = op, tx = lines(o); set('say');
    /* 第一次用：通用開場還沒有存好的聲音，等學習頁好了用老師的聲音現念（先把字放出來） */
    if (!o.pcm) { set('load'); sayE.textContent = tx[0]; const L = await learnReady(20000); if (my !== run) return; if (L) { try { o.pcm = await L.synth(tx); put('open/start/' + o.id, { pcm: o.pcm }); } catch (e) { console.warn('[open] 念不出來', e); } } if (my !== run) return; if (o.pcm) set('say'); }
    prepMic(my);
    for (let k = 0; k < tx.length; k++) { if (my !== run) return; if (k) post({ cmd: 'goto', fi: k }); sayE.textContent = k === tx.length - 1 ? '' : tx[k];
      if (o.pcm) { if (rec.voice == null) { rec.voice = sec(); saveLog(); } await clip(o.pcm[k], my); await new Promise(r => setTimeout(r, k < tx.length - 1 ? 260 : 0)); }
      else await new Promise(r => setTimeout(r, 900 + tx[k].length * 160)); }
    if (my !== run) return; const L = learn(); L && L.asked && L.asked(); if (state === 'say' || state === 'load') turnYou();
  }
  let micOk = false, askedAt = 0;
  const turnYou = () => { askedAt = Date.now(); const L = learn(); set(L && L.live() ? 'listen' : micOk ? 'load' : 'mic'); };
  /* 老師說話的同時就把 App 和麥克風接好，問完就能直接回答。只有以前允許過麥克風才自己開；沒允許過，問完才請他按。 */
  async function prepMic(my) { const L = await learnReady(30000); if (!L || my !== run) return; L.context(op, lines(op).join(''));
    let p = 'prompt'; try { p = (await navigator.permissions.query({ name: 'microphone' })).state; } catch (e) {} micOk = p === 'granted' && !L.typing(); if (my !== run || done) return; if (micOk) L.voice(true); }

  const answer = t => { if (answered) return; answered = true; hush(); ST.miss = 0; saveSt(); rec.ans = sec(); saveLog(); if (op.prep) { op.used = 1; put('open/next', op); } O.classList.remove('ty'); sayE.textContent = t ? '你：' + t : ''; set('think');
    try { window.__v5Bridge && document.getElementById('fT') && window.__v5Bridge(document.getElementById('fT').contentWindow).go('tutor'); } catch (e) {} };
  /* 每 0.1 秒看學習頁的狀態：聽到他回答 → 停下開場；老師的下一段出來 → 這一層淡掉 */
  const iv = setInterval(() => { const L = learn(); if (!L || done) return; const s = L.state();
    if (s.turn && !answered) answer(s.heard); else if (s.turn && s.heard && state === 'think') sayE.textContent = '你：' + s.heard;
    if (answered && s.teaching) { rec.next = sec(); saveLog(); bye(); return; }
    if (answered && s.failed) { bye(); return; }
    if (state === 'load' && askedAt && L.live()) set('listen');
    if (state === 'load' && askedAt && Date.now() - askedAt > 8000 && !answered) set('mic');
    if (state === 'listen' && !L.live()) set('idle');
    /* 問完一分鐘沒回答：關掉麥克風（不一直收音、不花錢） */
    if (state === 'listen' && Date.now() - Math.max(askedAt, s.loud || 0) > 60000) { L.voice(false); set('idle'); }
  }, 100);

  const startSound = async () => { if (state !== 'tap') return false; rec.touched = 1; try { ac = ac || new AudioContext(); await ac.resume(); } catch (e) {} speak(run); return true; };
  O.addEventListener('click', async e => { const b = e.target.closest('button'), a = b && b.dataset.a;
    if (a === 'skip') { const L = learn(); L && L.cancel(); rec.skip = 1; saveLog(); bye(); return; }
    if (a === 'next') { const o = await pick(true); if (o) { try { ac = ac || new AudioContext(); ac.resume(); } catch (x) {} rec.touched = 1; rec.next1 = 1; askedAt = 0; if (op && op.prep) { op.used = 1; put('open/next', op); } ST.miss = Math.max(0, ST.miss - 1); begin(o); } return; }
    if (a === 'type') { hush(); O.classList.add('ty'); sayE.textContent = op ? op.question : ''; const L = learn(); L && L.voice(false); Q('#opIn input').focus(); if (op) post({ cmd: 'goto', fi: op.frames.length }); set('mic'); return; }
    if (e.target.closest('#opIn')) return;
    if (await startSound()) return;
    if (a === 'main' && (state === 'mic' || state === 'idle')) { const L = await learnReady(15000); if (L) { L.context(op, lines(op).join('')); micOk = true; askedAt = Date.now(); set('load'); L.voice(true); } } });
  Q('#opIn').addEventListener('submit', async e => { e.preventDefault(); const i = Q('input'), t = i.value.trim(); if (!t) return; i.blur(); i.value = ''; answer(t); const L = await learnReady(20000); if (!L) { bye(); return; } L.context(op, lines(op).join('')); L.type(t); });

  /* 外框載好後換成目前真正的風格顏色（以外框的配色為準） */
  const look = () => { try { const P = window.__v5PalNow && window.__v5PalNow(); if (!P) return; const n = { bg: P.dark ? P.bg : '#ffffff', ink: P.ink, dark: !!P.dark, lum: P.dark ? .07 : 1 }; if (n.bg === pal.bg && n.ink === pal.ink) return; pal = n; LSs('nt_open_pal', JSON.stringify(n)); paint(); post({ cmd: 'theme', dark: n.dark, lum: n.lum, bg: n.bg }); } catch (e) {} };
  addEventListener('load', look);
  setTimeout(release, 2500);
  window.__opener = { rec, state: () => state, bye, get op() { return op; } };
  mount(); pick(false).then(o => { if (o) begin(o); else bye(); });
})();
