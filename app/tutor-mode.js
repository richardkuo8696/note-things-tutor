/* 家教模式（Richard 12/22：「在整個 UI 界面的旁邊增加一個家教模式的按鈕，就像一般老師在對學生上課，按下去以後才開始；沒有按下去就照目前這樣」）。
   1. 主畫面多一顆「家教模式」。沒按：什麼都不做，跟正式版一樣。
   2. 按下去：老師開口問四件事（什麼時候考、考什麼、現在會多少、哪些時間有空）。用說的、打字、點的都可以，一句話講完也可以。
   3. 排課：日期、時段、額度、預留由 app/tutor-plan.js 算；Sonnet 只把範圍切成一堂一堂。學生看過、可以討論修改，按了才定案。定案後問要不要做講義。
   4. 上課：用原本的語音上課流程。這堂的各節直接當成那堂課的大綱（畫板上方的進度條），不用再選路線；上到哪一節會記住，下次接著上。
   12/22 他試過測試版後說可以合併 → 由 app/build.py 放進 app-learn.html、app-phone.html。
   不改上課核心：只包住 __claude.call 的 sbdraw（在要求後面加這堂課的說明、在回來的 JSON 後面放這堂的大綱）和 __mixPlanHold。
   資料存 localStorage nt_tutor。nt_tutor_rate＝實際量到的每小時點數。 */
(() => {
  'use strict';
  const X = window.__ntPlan, K = window.__claude; if (window.__ntTutor || !X || !document.body) return;
  const B = document.body, $ = id => document.getElementById(id), now = () => Date.now();
  const LSg = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, LSs = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const log = t => { try { window.__mixBr.log('家教模式', t); } catch (e) {} };
  const trad = s => { try { return typeof window.__s2t === 'function' ? window.__s2t(s) || s : s; } catch (e) { return s; } };
  const typing = () => B.classList.contains('quiet'), muted = () => B.classList.contains('v15mute');
  const want = () => { try { return !!window.__qlive().want; } catch (e) { return false; } }, live = () => { try { return !!window.__qlive().live && !!window.__triLive; } catch (e) { return false; } };
  const M = 'claude-sonnet-5-6';

  /* ---------- 資料 ---------- */
  const blank = () => ({ v: 1, exam: '', noExam: 0, subject: '', scope: '', level: '', avail: null, off: [], days: [], lessons: [], ok: 0 });
  let P = blank(); try { const j = JSON.parse(LSg('nt_tutor') || 'null'); if (j && j.v === 1) P = Object.assign(blank(), j); } catch (e) {}
  const save = () => LSs('nt_tutor', JSON.stringify(P));
  const rate = () => { const r = +LSg('nt_tutor_rate'); return r > 0 ? Math.max(15, Math.min(150, r)) : 50; };   /* 每小時幾點：還沒量過先用 50（12/20 估 30～50） */
  let U = null; async function usage() { const S = window.__ntSrv; try { const r = await fetch(S.base + '/usage', { headers: { authorization: 'Bearer ' + S.token() } }), j = await r.json(); if (!j || !j.thisMonth) return null; return (U = { cap: j.cap || {}, month: j.month, used: +j.thisMonth.pts || 0, today: +(j.today || {}).pts || 0, day: j.day }); } catch (e) { return null; } }
  const place = () => { const all = X.slots(P, now()), a = X.afford(all, U, rate()), r = X.assign(P, now(), a.slots); return { all: all.length, n: a.slots.length, cut: a.cut, miss: r.miss, spare: r.spare }; };
  const no = x => P.lessons.indexOf(x) + 1;

  /* ---------- 老師說話（跟上課同一個聲音；邊收邊播） ---------- */
  let ac = null, voiceN = 0, srcs = [], tts = null;
  const hush = () => { voiceN++; try { tts && tts.cancel(); } catch (e) {} tts = null; srcs.forEach(s => { try { s.stop(); } catch (e) {} }); srcs = []; };
  function speak(text) { hush(); const me = voiceN, br = window.__mixBr, q = br && br.qtts && br.qtts(); if (muted() || !q || (br.qwReady && !br.qwReady())) return Promise.resolve(false);
    return new Promise(res => { let at = 0, any = false, done = false; const fin = ok => { if (!done) { done = true; clearTimeout(tm); res(ok && me === voiceN); } }, tm = setTimeout(() => { if (!any) { if (me === voiceN) hush(); fin(false); } }, 6000);
      try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return fin(false); }
      tts = q.begin(b64 => { if (me !== voiceN) return fin(false); const s = atob(b64), n = s.length >> 1; if (!n) return; const b = ac.createBuffer(1, n, 24000), f = b.getChannelData(0); for (let i = 0; i < n; i++) { const v = s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8; f[i] = (v > 32767 ? v - 65536 : v) / 32768; }
        const o = ac.createBufferSource(); o.buffer = b; o.connect(ac.destination); at = Math.max(at, ac.currentTime + (any ? 0 : .08)); any = true; o.start(at); at += b.duration; srcs.push(o); },
        () => { tts = null; if (me !== voiceN || !any) return fin(false); setTimeout(() => fin(true), Math.max(0, (at - ac.currentTime) * 1000) + 120); });
      tts.text(text, true); tts.end(); }); }

  /* ---------- 聽學生說（只在這個畫面用；上課時用原本的語音） ---------- */
  let ear = null;
  const WK = "class T extends AudioWorkletProcessor{constructor(){super();this.a=[];this.p=0}process(i){const c=i[0][0];if(!c)return true;const r=sampleRate/16000;while(this.p<c.length){let j=Math.floor(this.p),e=Math.min(c.length,Math.max(j+1,Math.floor(this.p+r))),s=0;for(let k=j;k<e;k++)s+=c[k];this.a.push(Math.max(-32768,Math.min(32767,s/(e-j)*32767)));this.p+=r}this.p-=c.length;if(this.a.length>=1600){const o=Int16Array.from(this.a);this.a=[];this.port.postMessage(o.buffer,[o.buffer])}return true}}registerProcessor('ntt-mic',T)";
  function deaf() { const e = ear; ear = null; if (e) e.stop(); if (el) el.classList.remove('hear'); }
  /* 開麥克風聽一句：講完（約 1 秒沒聲音）就回文字；8 秒沒開口就自己關，不一直收音 */
  async function listen(partial) { deaf(); hush(); let st = null, ctx = null, ws = null, txt = '', cur = '', tm = 0, over = false, res0;
    const S = window.__ntSrv, id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''), hdr = a => ({ action: a, task_id: id, streaming: 'duplex' });
    const p = new Promise(r => { res0 = r; });
    const stop = err => { if (over) return; over = true; clearTimeout(tm); if (ear === me) { ear = null; if (el) el.classList.remove('hear'); } try { st && st.getTracks().forEach(t => t.stop()); } catch (e) {} try { ctx && ctx.close(); } catch (e) {} try { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ header: hdr('finish-task'), payload: { input: {} } })); ws && setTimeout(() => ws.close(1000), 300); } catch (e) {} res0({ text: (txt + cur).trim(), err }); };
    const me = ear = { stop }, wait = ms => { clearTimeout(tm); tm = setTimeout(() => stop(), ms); };
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { stop('mic'); return p; }
    if (over) { st.getTracks().forEach(t => t.stop()); return p; }
    try { const buf = []; let go = false; ctx = new (window.AudioContext || window.webkitAudioContext)(); const u = URL.createObjectURL(new Blob([WK], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(u); URL.revokeObjectURL(u); if (over) { ctx.close(); return p; }
      const n = new AudioWorkletNode(ctx, 'ntt-mic', { numberOfOutputs: 0 }); ctx.createMediaStreamSource(st).connect(n); n.port.onmessage = e => { if (over) return; if (go) ws.send(e.data); else { buf.push(e.data); if (buf.length > 50) buf.shift(); } };
      ws = new WebSocket(S.base.replace(/^http/, 'ws') + '/ws?p=' + encodeURIComponent(S.token())); ws.binaryType = 'arraybuffer'; ws.onerror = () => stop('net'); ws.onclose = () => stop(txt || cur ? '' : 'net');
      ws.onopen = () => ws.send(JSON.stringify({ header: hdr('run-task'), payload: { task_group: 'audio', task: 'asr', function: 'recognition', model: LSg('qw_asr_model') || 'qwen-audio-3.1-asr-flash-streaming', parameters: { sample_rate: 16000, format: 'pcm', max_sentence_silence: 900, language_hints: ['zh', 'en'] }, input: {} } }));
      ws.onmessage = e => { if (typeof e.data !== 'string' || over) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } const ev = (m.header || {}).event;
        if (ev === 'task-started') { go = true; buf.splice(0).forEach(b => ws.send(b)); if (el) el.classList.add('hear'); wait(8000); }
        else if (ev === 'task-failed') stop('net');
        else if (ev === 'result-generated') { const s = ((m.payload || {}).output || {}).sentence; if (!s || s.heartbeat) return; const t = trad(String(s.text || '')).trim(); if (!t) return; const f = s.sentence_end === true || (s.sentence_end === undefined && s.end_time != null); if (f) { txt += t; cur = ''; } else cur = t; partial(txt + cur); wait(f ? 1200 : 6000); } };
      wait(10000);
    } catch (e) { stop('net'); }
    return p; }

  /* ---------- AI：聽懂學生的回答、排內容 ---------- */
  async function ask(system, user, max) { const r = await window.__mixBr.claude({ model: M, max_tokens: max, system: [{ type: 'text', text: system }], messages: [{ role: 'user', content: user }] });
    const t = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join(''), m = t.match(/\{[\s\S]*\}/); if (!m) throw new Error('沒有 JSON'); return (window.__mixJ || JSON.parse)(m[0]); }
  const availText = a => { const g = {}; Object.keys(X.okAvail(a)).forEach(k => { const v = a[k], s = v.t + ' 上 ' + v.min + ' 分鐘'; (g[s] = g[s] || []).push(k); }); return Object.keys(g).map(s => '週' + g[s].sort((x, y) => (+x || 7) - (+y || 7)).map(d => X.WK[d]).join('、') + ' ' + s).join('；'); };
  const facts = () => '今天：' + X.ymd(now()) + '（星期' + X.WK[new Date().getDay()] + '）\n考試日期：' + (P.exam || '還不知道') + (P.noExam ? '（沒有考試，這是自己訂的結束日）' : '') + '\n科目：' + (P.subject || '還不知道') + '\n範圍：' + (P.scope || '還不知道') + '\n程度：' + (P.level || '還不知道') + '\n有空的時間：' + (P.avail ? availText(P.avail) : '還不知道') + (P.off.length ? '\n不能上課的日子：' + P.off.join('、') : '');
  const HEAR = `你幫家教老師把學生說的話整理成排課資料。學生的話是語音辨識的文字，可能有同音錯字，照上下文推回正確的詞。只輸出 JSON，只放學生這次有說到的欄位，沒說到的不要寫、不要猜：
{"exam":"YYYY-MM-DD 考試日期（照今天換算，一定在今天之後）","no_exam":true（學生說沒有要考試）,"subject":"科目，2～8 字","scope":"考試範圍或想學的內容，照學生說的寫，不要自己加","level":"現在會多少，一句話","avail":[{"d":0到6的星期（0＝日）,"t":"HH:MM 24 小時制","min":一次幾分鐘}],"off":["YYYY-MM-DD 不能上課的日子"],"redo":"學生要怎麼改每堂課的內容（只有他在談內容、順序、堂數時才寫）","ok":true（學生同意這份進度）}
avail 一寫就是全部有空的日子（會取代原本的）：學生只說改其中一天，就把原本的其他天也一起寫出來；沒說幾點就用 20:00，沒說多久就用 40；「平日」＝1 到 5，「每天」＝0 到 6。`;
  function take(j) { if (!j) return false; let ch = false; const s = (k, n) => { const v = String(j[k] || '').trim().slice(0, n); if (v && v !== P[k]) { P[k] = v; ch = true; } };
    if (j.exam && X.day0(j.exam) > X.day0(X.ymd(now())) && X.day0(j.exam) < now() + 366 * X.DAY) { P.exam = X.ymd(X.day0(j.exam)); P.noExam = 0; ch = true; } else if (j.no_exam) { P.exam = X.ymd(X.addDays(X.day0(X.ymd(now())), 28)); P.noExam = 1; ch = true; }
    s('subject', 12); s('scope', 300); s('level', 80);
    if (Array.isArray(j.avail)) { const a = {}; j.avail.forEach(x => { if (x) a[x.d] = { t: String(x.t || '20:00'), min: x.min || 40 }; }); const o = X.okAvail(a); if (Object.keys(o).length) { P.avail = o; ch = true; } }
    if (Array.isArray(j.off)) { const o = j.off.map(d => X.day0(d)).filter(t => t > 0).map(X.ymd); if (o.length) { P.off = [...new Set(P.off.concat(o))]; ch = true; } }
    if (ch) save(); return ch; }
  const PLAN = `你是一對一家教老師，幫學生把要學的範圍切成一堂一堂的課。只輸出 JSON：{"lessons":[{"t":"這堂要弄懂的一件事（4～14 字）","secs":["這堂的小節（4～14 字）"]}],"say":"用老師的口吻跟學生說這樣排的理由，一句話，40 字內"}
規則：
- 只排學生說的範圍，不要自己加範圍外的章節，也不要說「老師說會考」。範圍寫得很籠統時，照這一科最基本的順序排。
- 前一堂是後一堂的基礎，由淺到深；每堂只有一個主題。照學生的程度決定起點：已經會的用一堂帶過。
- 堂數夠用就好，不可以超過上限；不夠用時先放最重要的，合併相近的主題。考前總複習和補課時段程式會另外留，不要排進去。
- 每一堂的節數照指定的數量，最後一節盡量是「自己做一題」之類的練習。`;
  async function makePlan(redo) { await usage(); const keep = redo ? P.lessons.filter(x => x.done || x.sec) : []; const a = X.afford(X.slots(P, now()), U, rate()), sh = X.shape(a.slots.length); if (!sh.max) return { none: a.cut ? 'pts' : 'time' };
    const mins = Object.values(P.avail).map(x => x.min).sort((x, y) => x - y), mid = mins[mins.length >> 1], ns = Math.max(2, Math.min(5, Math.round(mid / 9))); let prof = ''; try { const D = window.__mixLearner.data(), s = D.subjects && D.subjects[P.subject]; prof = s && s.text ? '\n\n以前上課的紀錄（教過的不用從頭排）：\n' + s.text.slice(0, 1500) : ''; } catch (e) {}
    const u = facts() + '\n\n最多 ' + sh.max + ' 堂，每堂約 ' + mid + ' 分鐘，每堂 ' + ns + ' 節。' + (keep.length ? '\n已經上過或上到一半的（不要再排）：' + keep.map(x => x.t).join('、') : '') + (redo ? '\n\n目前的安排：\n' + P.lessons.filter(x => !x.done && !x.review).map((x, i) => (i + 1) + '. ' + x.t + '：' + x.secs.join('／')).join('\n') + '\n學生要改：' + redo + '\n照他說的改，其他不要動，輸出完整的新安排。' : '') + prof;
    let L = null, say = ''; for (let i = 0; i < 2 && !L; i++) { const j = await ask(PLAN, u + (i ? '\n（上一份堂數超過上限或格式不對，請重寫）' : ''), 8000); L = X.lessons(j, i ? Math.max(24, sh.max) : sh.max);   /* 第二次還是超過堂數就收下：排不下的 place() 會說有幾堂，比整份失敗好 */ 
      say = String(j.say || '').slice(0, 80); }
    if (!L) throw new Error('排出來的內容不能用'); P.lessons = keep.concat(L); if (sh.review) P.lessons.push(X.review(P)); const r = place(); save(); return Object.assign(r, { say }); }

  /* ---------- 畫面 ---------- */
  const css = document.createElement('style'); css.textContent = `
  html body #nttBtn{all:unset;box-sizing:border-box;position:fixed;z-index:19;left:24px;bottom:76px;height:36px;padding:0 14px;border-radius:18px;display:flex;align-items:center;gap:8px;background:var(--pane,#fff);color:var(--ink,#111);border:1px solid var(--line,rgba(127,127,127,.3));box-shadow:0 2px 10px rgba(0,0,0,.08);font:600 13px/1 "Noto Sans TC","PingFang TC",system-ui,sans-serif;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:scale .15s,background-color .2s,color .2s}
  html body #nttBtn:active{scale:.95}html body #nttBtn:focus-visible,#ntt button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
  html body #nttBtn.on{background:var(--ink,#111);color:var(--pane,#fff);border-color:transparent}
  html body.v15m #nttBtn{left:50%;translate:-50% 0;bottom:auto;top:calc(var(--v15st,0px) + 13px)}
  #ntt{position:fixed;inset:0;z-index:2147470000;background:var(--pane,#fff);color:var(--ink,#111);font:16px/1.55 "Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;overflow:auto;opacity:0;pointer-events:none;visibility:hidden;transition:opacity .22s ease,visibility 0s .22s}
  #ntt.on{opacity:1;pointer-events:auto;visibility:visible;transition:opacity .22s ease}
  #ntt .in{box-sizing:border-box;width:min(640px,100%);min-height:100%;margin:0 auto;padding:84px 24px 40px;display:flex;flex-direction:column;gap:20px}
  #ntt h2{margin:0;font-size:30px;line-height:1.35;font-weight:700;text-wrap:balance}#ntt p{margin:0}#ntt .sub{opacity:.68;font-size:15px}
  #ntt button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;min-height:44px;padding:0 18px;border-radius:22px;font-size:15px;font-weight:600;line-height:1.3;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--ink,#111) 22%,transparent);transition:background-color .15s,color .15s,scale .15s}
  #ntt button:active{scale:.96}#ntt button.p,#ntt button.sel{background:var(--ink,#111);color:var(--pane,#fff);box-shadow:none}#ntt button.t{box-shadow:none;opacity:.68;padding:0 10px}#ntt button:disabled{opacity:.4;pointer-events:none}
  #ntt .x{position:absolute;top:14px;right:16px;width:44px;padding:0!important;box-shadow:none!important}
  #ntt .dt{position:relative;display:inline-flex;align-items:center;height:44px;padding:0 18px;border-radius:22px;font-size:15px;font-weight:600;background:var(--gdP,transparent);box-shadow:var(--gdPs,inset 0 0 0 1.5px color-mix(in srgb,var(--ink,#111) 22%,transparent));cursor:pointer}#ntt .dt input{position:absolute;inset:0;width:100%!important;height:100%!important;opacity:0;margin:0;padding:0;cursor:pointer}#ntt .dt:focus-within{outline:2px solid var(--ln,currentColor);outline-offset:2px}
  #ntt ol{order:1}   /* 進度清單放最後：課一多，「想改哪裡」那一欄才不會被擠到畫面外 */
  #ntt .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
  #ntt input{box-sizing:border-box;height:48px;padding:0 16px;border-radius:24px;border:1.5px solid color-mix(in srgb,var(--ink,#111) 22%,transparent);background:transparent;color:inherit;font:inherit;color-scheme:light dark;margin:0}#ntt input:focus{outline:0;border-color:var(--ink,#111)}
  #ntt form{display:flex;gap:10px;align-items:center;margin-top:auto;padding-top:12px}#ntt form input{flex:1;min-width:0}#ntt form button{flex:none;height:48px;border-radius:24px}#ntt form .mic{width:48px;padding:0}
  #ntt.hear .mic{background:#e5533d;color:#fff;box-shadow:none}#ntt.nomic .mic{display:none}
  #ntt .days{gap:6px;flex-wrap:nowrap}#ntt .days button{flex:0 1 44px;min-width:0;padding:0}#ntt .got{display:flex;flex-wrap:wrap;gap:8px}#ntt .got button{min-width:0;max-width:100%;font-weight:500;padding:0 14px}#ntt .got span{overflow:hidden;text-overflow:ellipsis}#ntt .got svg{flex:none;width:15px;height:15px;opacity:.55}
  #ntt form:has(input:placeholder-shown) .p{display:none}   /* 還沒打字就不放「送出」，不跟上面的選項搶 */
  #ntt .ln{display:block;height:2px;border-radius:1px;background:var(--gdLn,currentColor);transform-origin:0 50%;animation:nttLn 3s cubic-bezier(.2,.7,.3,1) both}#ntt .ln.lg{animation-duration:20s}@keyframes nttLn{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  #ntt ol{list-style:none;margin:0;padding:0}#ntt li{display:grid;grid-template-columns:104px 1fr;grid-template-rows:auto 1fr;gap:2px 16px;padding:14px 0;border-top:1px solid color-mix(in srgb,var(--ink,#111) 12%,transparent)}#ntt li time{font-size:14px;opacity:.68;font-variant-numeric:tabular-nums;padding-top:2px;grid-row:1/3}#ntt li b{font-weight:600}#ntt li small{grid-column:2;font-size:14px;opacity:.68}#ntt li.done{opacity:.45}#ntt li.bad time{color:#c2402b;opacity:1}
  #nttEnd{position:fixed;left:0;right:0;margin:0 auto;z-index:60;box-sizing:border-box;width:fit-content;max-width:calc(100vw - 24px);display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;justify-content:center;padding:12px 14px;border-radius:26px;background:var(--pane,#fff);color:var(--ink,#111);box-shadow:0 8px 30px rgba(0,0,0,.16),inset 0 0 0 1px rgba(127,127,127,.25);font:15px/1.4 "Noto Sans TC","PingFang TC",system-ui,sans-serif}#nttEnd b{font-weight:600;padding:0 8px}html body #nttEnd button{all:unset;box-sizing:border-box;height:44px;padding:0 18px;border-radius:22px;font-weight:600;white-space:nowrap;cursor:pointer;display:inline-flex;align-items:center;box-shadow:inset 0 0 0 1.5px rgba(127,127,127,.4)}html body #nttEnd button.p{background:var(--ink,#111);color:var(--pane,#fff);box-shadow:none}
  /* 一條線介面：放右上角「看不懂、慢一點」那個位置。原本在麥克風上方，老師最後問一題時會蓋到題目 */
  html.ln body #nttEnd#nttEnd{left:auto;right:68px;top:calc(var(--v15st,env(safe-area-inset-top,0px)) + 12px);bottom:auto!important;margin:0;padding:0;gap:8px;flex-wrap:nowrap;background:none;box-shadow:none;border-radius:0;animation:nttIn .35s cubic-bezier(.2,.8,.2,1)}html.ln.ln body #nttEnd#nttEnd button{border-radius:14px;padding:0 16px;font-size:14px}html.ln.lnZ body #nttEnd#nttEnd{display:none}html.ln body:has(#nttEnd) #lnSay#lnSay{opacity:0;visibility:hidden;pointer-events:none}@keyframes nttIn{from{opacity:0;translate:0 -6px}}
  @media(max-width:560px){html.ln #nttEnd b{display:none}}@media(max-width:900px){html.ln body.quiet:not(.v15m) #nttEnd b{display:none}}
  @media(max-width:560px){#ntt:not(.hear) form:has(input:not(:placeholder-shown)) .mic{display:none}#ntt .in{padding:68px 20px 24px}#ntt .row [type=time]{flex:1 0 100%}#ntt .row:has([type=time]) button{flex:1;padding:0 8px}#ntt h2{font-size:25px}#ntt li{grid-template-columns:86px 1fr;gap:2px 12px}#nttEnd b{flex:1 0 100%;text-align:center}}
  @media(max-height:480px){html #ntt#ntt .in{padding:16px 76px 16px 24px;gap:10px;justify-content:safe center}html #ntt#ntt h2{font-size:24px}html #ntt#ntt form{margin-top:0;padding-top:0}html #ntt#ntt :is(form input,form button){height:46px}html #ntt#ntt form .mic{width:46px}}
  @media(prefers-reduced-motion:reduce){#ntt{transition:none}#ntt .ln{animation:none}}`; document.head.append(css);
  const I = d => '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>', CAL = I('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4"/>'), PEN = I('<path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/>'), MIC = I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
  const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'nttBtn'; btn.innerHTML = CAL + '<span>家教模式</span>'; B.append(btn);
  const el = document.createElement('div'); el.id = 'ntt'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '家教模式'); el.innerHTML = '<div class="in"></div>'; B.append(el);
  const box = el.firstChild; let view = 0, open = false, spokeWay = 'tap';
  function show(html, wire) { view++; box.innerHTML = '<button type="button" class="x" data-a="x" aria-label="關閉">' + I('<path d="M6 6l12 12M18 6L6 18"/>') + '</button>' + html; el.scrollTop = 0; if (wire) wire(box); return view; }
  function close() { if (!open) return; open = false; view++; deaf(); hush(); el.classList.remove('on'); btn.focus({ preventScroll: true }); label(); }
  el.addEventListener('click', e => { if (e.target.closest('[data-a=x]')) close(); }); el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  /* 說或打字回答的那一列。onText 拿到學生的話 */
  const barHtml = ph => '<form><button type="button" class="mic" aria-label="用說的">' + MIC + '</button><input type="text" enterkeyhint="send" autocomplete="off" aria-label="' + ph + '" placeholder="' + ph + '"><button class="p">送出</button></form>';
  function bar(onText) { const f = box.querySelector('form'), i = f.querySelector('input'), m = f.querySelector('.mic'), v = view, ph = i.placeholder;
    const hear = async () => { i.value = ''; i.placeholder = '請說…'; const r = await listen(t => { if (v === view) i.value = t; }); if (v !== view) return; i.placeholder = ph; if (r.err === 'mic') { el.classList.add('nomic'); i.placeholder = '麥克風沒開，用打字的也可以'; return; } if (r.text) { spokeWay = 'voice'; onText(r.text); } else if (r.err) i.placeholder = '沒聽到，再說一次或用打字的'; };
    m.onclick = () => { if (ear) deaf(); else hear(); }; i.addEventListener('focus', () => { if (ear) deaf(); hush(); }); f.onsubmit = e => { e.preventDefault(); const t = i.value.trim(); if (t) { deaf(); hush(); spokeWay = 'type'; onText(t); } }; return hear; }
  /* 老師說完才開麥克風（不會聽到自己的聲音）。學生這次用打字、或打開就是文字輸入模式，就不自動開 */
  async function sayThenHear(t, hear) { const v = view; await speak(t); if (v === view && open && spokeWay !== 'type' && !typing() && !el.classList.contains('nomic') && document.activeElement !== box.querySelector('form input')) hear(); }

  /* ---------- 問四件事 ---------- */
  const need = () => !P.exam || !(X.day0(P.exam) > X.day0(X.ymd(now()))) ? 'exam' : !P.subject || !P.scope ? 'scope' : !P.level ? 'level' : !P.avail ? 'avail' : '';
  const Q = { exam: ['你什麼時候要考試？', '例如：一月十二號考微積分'], scope: ['這次考哪一科，範圍到哪裡？', '例如：微積分，極限到連鎖律'], level: ['這些內容你現在大概會多少？', '例如：課有上，但題目不太會'], avail: ['你哪幾天有空上課？', '例如：平日晚上八點'] };
  const got = () => { const a = []; if (P.exam) a.push(['exam', (P.noExam ? '上到 ' : '考試 ') + X.label(X.day0(P.exam))]); if (P.subject) a.push(['scope', P.subject + (P.scope ? '：' + P.scope : '')]); if (P.level) a.push(['level', P.level]);
    /* 答過的每一項都能按：按錯、說錯就點它重答，不用整個重來 */
    return a.length ? '<div class="got">' + a.map(x => '<button type="button" data-fix="' + x[0] + '" aria-label="重選：' + esc(x[1]) + '"><span>' + esc(x[1]) + '</span>' + PEN + '</button>').join('') + '</div>' : ''; };
  el.addEventListener('click', e => { const b = e.target.closest('[data-fix]'); if (!b) return; deaf(); hush(); spokeWay = 'tap'; const k = b.dataset.fix; if (k === 'exam') { P.exam = ''; P.noExam = 0; } else if (k === 'scope') P.subject = P.scope = ''; else P.level = ''; save(); interview(); });
  function interview(first, sorry) { const k = need(); if (!k) return build(); let q = Q[k][0], h = ''; if (k === 'scope' && P.subject) q = P.subject + '這次考到哪裡？'; if (k === 'scope' && P.noExam) q = P.subject ? P.subject + '想學哪些內容？' : '你想學哪一科，學哪些內容？';
    const day = X.day0(X.ymd(now()));
    if (k === 'exam') h = '<div class="row">' + [[7, '一週後'], [14, '兩週後'], [30, '一個月後']].map(x => '<button type="button" data-d="' + x[0] + '">' + x[1] + '</button>').join('') + '<label class="dt">選日期<input type="date" aria-label="選考試日期" min="' + X.ymd(X.addDays(day, 1)) + '" max="' + X.ymd(X.addDays(day, 365)) + '"></label><button type="button" class="t" data-d="0">沒有考試</button></div>';
    if (k === 'scope' && !P.subject) { let c = []; try { c = (window.__qcats() || []).map(x => String(x.name || '')).filter(Boolean).slice(-6); } catch (e) {} h = '<div class="row">' + c.map(n => '<button type="button" data-s="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>'; }
    if (k === 'level') h = '<div class="row">' + ['完全沒學過', '課有上，但不太會', '大致會，想複習'].map(x => '<button type="button" data-l="' + x + '">' + x + '</button>').join('') + '</div>';
    if (k === 'avail') h = '<div class="row days">' + [1, 2, 3, 4, 5, 6, 0].map(d => '<button type="button"' + (d > 0 && d < 6 ? ' class="sel" aria-pressed="true"' : ' aria-pressed="false"') + ' aria-label="星期' + X.WK[d] + '" data-w="' + d + '">' + X.WK[d] + '</button>').join('') + '</div><div class="row"><input type="time" aria-label="幾點開始" value="20:00">' + [20, 40, 60].map(m => '<button type="button" data-m="' + m + '"' + (m === 40 ? ' class="sel"' : '') + '>' + m + ' 分鐘</button>').join('') + '</div><div class="row"><button type="button" class="p" data-ok>就這些時間</button></div>';
    let hear; show(got() + '<h2>' + esc((sorry ? '我沒聽懂。' : '') + q) + '</h2>' + h + barHtml(Q[k][1]), b => { hear = bar(heard);
      b.querySelectorAll('[data-d]').forEach(x => { x.onclick = () => { const n = +x.dataset.d; tap(n ? { exam: X.ymd(X.addDays(day, n)) } : { no_exam: true }); }; });
      const dt = b.querySelector('[type=date]'); if (dt) dt.onclick = () => { try { dt.showPicker(); } catch (e) {} };   /* 空的日期欄顯示 mm/dd/yyyy 看不懂 → 蓋成一顆「選日期」 */
      if (dt) dt.onchange = () => { if (X.day0(dt.value) > day) tap({ exam: dt.value }); };
      b.querySelectorAll('[data-s]').forEach(x => { x.onclick = () => tap({ subject: x.dataset.s }); }); b.querySelectorAll('[data-l]').forEach(x => { x.onclick = () => tap({ level: x.dataset.l }); });
      if (k === 'avail') { let min = 40; const on = new Set(['1', '2', '3', '4', '5']) /* 先選好平日，多數人按一下就好 */, ok = b.querySelector('[data-ok]'); b.querySelectorAll('[data-w]').forEach(x => { x.onclick = () => { deaf(); hush(); const d = x.dataset.w, s = !on.has(d); s ? on.add(d) : on.delete(d); x.classList.toggle('sel', s); x.setAttribute('aria-pressed', s); ok.disabled = !on.size; }; }); b.querySelectorAll('[data-m]').forEach(x => { x.onclick = () => { min = +x.dataset.m; b.querySelectorAll('[data-m]').forEach(y => y.classList.toggle('sel', y === x)); }; }); ok.onclick = () => tap({ avail: [...on].map(d => ({ d, t: b.querySelector('[type=time]').value || '20:00', min })) }); } });
    sayThenHear((first ? '我們先約一下進度。' : sorry ? '不好意思，我沒聽懂。' : '') + q, hear); }
  const tap = j => { deaf(); hush(); spokeWay = 'tap'; take(j); interview(); };
  async function heard(t) { deaf(); busy('「' + t + '」'); const v = view, k = need(); let j = null; try { j = await ask(HEAR, facts() + '\n\n老師剛問：' + (Q[k] || ['這樣排可以嗎？'])[0] + '\n學生說：「' + t.slice(0, 600) + '」', 2500); } catch (e) { log('沒整理成：' + (e.message || e)); } if (v !== view) return;
    /* AI 沒回應時，範圍和程度直接用學生的原話，不卡住 */
    if (!j && k === 'scope' && P.subject) j = { scope: t }; if (!j && k === 'level') j = { level: t }; const ok = take(j); interview(false, !ok); }
  const busy = (t, s, long) => show('<h2>' + esc(t) + '</h2><p class="sub" role="status">' + esc(s || '老師在記…') + '</p><i class="ln' + (long ? ' lg' : '') + '" aria-hidden="true"></i>');

  /* ---------- 排好 → 討論 → 定案 ---------- */
  async function build(redo) { busy('我幫你排進度', '大約要十幾秒', 1); const v = view; let r; try { r = await makePlan(redo); } catch (e) { log('排進度失敗：' + (e.message || e)); if (v !== view) return; show('<h2>進度沒排成功</h2><p class="sub">你剛才說的都記著，再試一次就好。</p><div class="row"><button type="button" class="p">再試一次</button>' + (P.lessons.length ? '<button type="button" data-o>用原本的進度</button>' : '') + '</div>', b => { b.querySelector('.p').onclick = () => build(redo); const o = b.querySelector('[data-o]'); if (o) o.onclick = () => review(place()); }); return; }
    if (v !== view) return; if (r.none) { const pts = r.none === 'pts'; show(got() + '<h2>' + (pts ? '剩下的額度不夠排一堂課' : '考試前沒有可以上課的時間') + '</h2><p class="sub">' + (pts ? '可以改短每次的時間，或等額度更新再排。' : '換幾天有空的時間，我再排一次。') + '</p><div class="row"><button type="button" class="p">重新選時間</button></div>', b => { b.querySelector('.p').onclick = () => { P.avail = null; P.off = []; save(); interview(); }; }); return; }
    review(r, r.say); }
  const list = () => { const nx = X.next(P); return '<ol>' + P.lessons.slice().sort((a, b) => (b.done ? 1 : 0) - (a.done ? 1 : 0) || (a.review || 0) - (b.review || 0)).map(x => '<li class="' + (x.done ? 'done' : !x.at ? 'bad' : '') + '"' + (x === nx ? ' aria-current="step"' : '') + '><time>' + (x.done ? '上完了' : x.at ? X.label(x.at) + '<br>' + X.hm(x.at) : '排不下') + '</time><b>' + esc(x.t) + '</b><small>' + esc(x.secs.join('、')) + '</small></li>').join('') + '</ol>'; };
  function info(r) { const n = P.lessons.filter(x => !x.done && x.at).length, a = [n + ' 堂課' + (r.spare ? '，另外留 ' + r.spare + ' 次可以補課' : '')], pts = X.points(P, rate()); a.push('大約用 ' + pts + ' 點' + (U && (U.cap.month || U.cap.day) ? '，額度留了兩成沒排進去' : '')); if (r.cut) a.push('有 ' + r.cut + ' 個時段額度不夠，沒有排'); if (r.miss) a.push('有 ' + r.miss + ' 堂排不下，要多給幾個時間或減少範圍'); return a.map(x => '<p class="sub">' + x + '。</p>').join(''); }
  function review(r, say) { let hear; const chg = !!P.ok; show('<h2>' + (chg ? '改成這樣可以嗎？' : '這樣排可以嗎？') + '</h2><div>' + (say ? '<p>' + esc(say) + '</p>' : '') + info(r) + '</div><div class="row"><button type="button" class="p" data-ok>就照這個上</button><button type="button" class="t" data-re>全部重來</button></div>' + list() + barHtml('想改哪裡？例如：週三不行'), b => { hear = bar(discuss); b.querySelector('[data-ok]').onclick = agree; b.querySelector('[data-re]').onclick = () => { deaf(); hush(); P = blank(); save(); interview(); }; });
    sayThenHear((say || '') + '一共 ' + P.lessons.filter(x => !x.done && x.at).length + ' 堂，這樣可以嗎？', hear); }
  async function discuss(t) { deaf(); busy('「' + t + '」', '老師在看怎麼改…'); const v = view; let j = null; try { j = await ask(HEAR, facts() + '\n目前的課：' + P.lessons.filter(x => !x.done).map(x => (x.at ? X.label(x.at) + ' ' : '') + x.t).join('；') + '\n\n老師剛問：這樣排可以嗎？\n學生說：「' + t.slice(0, 600) + '」', 2500); } catch (e) {} if (v !== view) return;
    const exam0 = P.exam, sc0 = P.subject + P.scope + P.level, ch = take(j); if (j && j.ok && !ch && !j.redo) return agree(); if (!j || (!ch && !j.redo)) { review(place(), '我沒聽懂要改哪裡，再說一次好嗎？'); return; }
    /* 只換時間、內容放得下：直接換日期，不用再叫 AI */
    if (!j.redo && exam0 === P.exam && sc0 === P.subject + P.scope + P.level) { const r = place(); save(); if (!r.miss) return review(r, '時間改好了。'); }
    build(j.redo ? j.redo + '（原話：' + t.slice(0, 200) + '）' : '時間或範圍改了，照新的堂數上限重新安排'); }
  const hoOK = () => { try { const w = parent !== window && parent.document.getElementById('fN'); return !!(w && w.contentWindow.__ntHandout && parent.document.getElementById('bFolder')); } catch (e) { return false; } };
  function handout(topic) { close(); try { const D = parent.document, w = D.getElementById('fN').contentWindow; if (!(w.__ntFiles.shown && w.__ntFiles.shown())) D.getElementById('bFolder').click(); setTimeout(() => w.__ntHandout.open({ topic: topic.slice(0, 60) }), 450); } catch (e) { log('講義打不開：' + (e.message || e)); } }
  function agree() { deaf(); hush(); P.ok = P.ok || now(); save(); label(); const nx = X.next(P), ho = hoOK(); if (!nx) return home();
    const late = nx.at && nx.at < now(), when = nx.at && !late ? (X.ymd(nx.at) === X.ymd(now()) ? '今天 ' : X.label(nx.at) + ' ') + X.hm(nx.at) : ''; show('<h2>約好了' + (when ? '，<span style="white-space:nowrap">' + when + ' 見</span>' : late ? '，今天就可以開始' : '') + '</h2><p>第一堂是「' + esc(nx.t) + '」。' + (ho ? '要不要我先幫你做這堂的講義？' : '') + '</p><div class="row">' + (ho ? '<button type="button" class="p" data-h>做這堂的講義</button>' : '') + '<button type="button" data-g' + (ho ? '' : ' class="p"') + '>現在就上第一堂</button><button type="button" class="t" data-a="x">先這樣</button></div>', b => { const h = b.querySelector('[data-h]'); if (h) h.onclick = () => handout(P.subject + ' ' + nx.t); b.querySelector('[data-g]').onclick = () => start(nx); });
    speak('好，約好了。第一堂我們上' + nx.t + '。' + (ho ? '要不要我先幫你做這堂的講義？' : '')); }

  /* ---------- 約好之後按進來：今天上什麼 ---------- */
  function home() { const r = place(); save(); const nx = X.next(P), over = !(X.day0(P.exam) > X.day0(X.ymd(now())));
    if (!nx || over) { show('<h2>' + (nx ? '這份進度到期了' : '全部上完了') + '</h2>' + (nx ? '' : '<p>' + esc(P.subject) + '的 ' + P.lessons.length + ' 堂都上完了。</p>') + '<div class="row"><button type="button" class="p">排新的進度</button></div>' + list(), b => { b.querySelector('.p').onclick = () => { P = blank(); save(); label(); interview(true); }; }); return; }
    const on = C && C.x === nx, today = nx.at && X.ymd(nx.at) === X.ymd(now()), left = Math.round((X.day0(P.exam) - X.day0(X.ymd(now()))) / X.DAY), ho = hoOK();
    show('<div><p class="sub">' + (P.noExam ? '還有 ' : '離考試還有 ') + left + ' 天・' + (on ? '上課中' : today ? (nx.at < now() ? '今天的課還沒上' : '今天 ' + X.hm(nx.at)) : nx.at ? '下一堂 ' + X.label(nx.at) + ' ' + X.hm(nx.at) : '還沒排到時間') + '</p><h2>' + esc(nx.t) + '</h2></div><p>' + esc(nx.secs.map((s, i) => s + (i < nx.sec ? '（上過了）' : '')).join('、')) + '</p>' + (r.miss ? '<p>剩下的時間排不下 ' + r.miss + ' 堂。多給我幾個時間，或減少範圍。</p>' : '') +
      '<div class="row"><button type="button" class="p" data-g>' + (on ? '回去上課' : nx.sec ? '接著上' : today ? '開始上課' : '現在就先上') + '</button>' + (on ? '<button type="button" data-e>今天先到這裡</button>' : '<button type="button" data-c>改進度</button>') + (ho ? '<button type="button" data-h>做這堂的講義</button>' : '') + '</div>' + list(),
      b => { b.querySelector('[data-g]').onclick = () => on ? close() : start(nx); const e = b.querySelector('[data-e]'), c = b.querySelector('[data-c]'), h = b.querySelector('[data-h]'); if (e) e.onclick = () => finish(); if (c) c.onclick = () => review(place()); if (h) h.onclick = () => handout(P.subject + ' ' + nx.t); }); }
  function label() { const s = btn.querySelector('span'), t = C ? '第 ' + no(C.x) + ' 堂　' + Math.max(0, Math.ceil(C.min - C.ms / 60000)) + ' 分' : '家教模式'; if (s.textContent !== t) s.textContent = t; btn.classList.toggle('on', !!C); }
  btn.onclick = async () => { if (open) return; open = true; spokeWay = 'tap'; el.classList.remove('nomic'); el.classList.add('on'); try { if (want() && !C && window.__voiceStop) window.__voiceStop(); } catch (e) {}
    if (!window.__ntSrv || !window.__ntSrv.token()) { show('<h2>先登入才能排課</h2><p class="sub">關閉這一頁，登入後再按一次「家教模式」。</p>'); return; }
    if (P.ok && P.lessons.length) { home(); usage().then(u => { if (u && open && P.ok) { place(); save(); } }); } else if (!need() && P.lessons.length) review(place()); else interview(true); };

  /* ---------- 上課 ---------- */
  let C = null;   /* { x 這堂課, name 大綱名稱, base 這次從第幾節開始, min, ms 已上的毫秒, inst 大綱放進去了沒 } */
  const secs = () => C.x.secs.slice(C.base);
  async function start(x) { close(); hideCard(); C = { x, name: ('第 ' + no(x) + ' 堂 ' + x.t).slice(0, 40), base: Math.min(x.sec, x.secs.length - 1), min: x.min || Object.values(P.avail || {}).map(a => a.min)[0] || 40, ms: 0, last: 0, inst: false, u0: null }; label(); usage().then(u => { if (C && u) C.u0 = { p: u.used, m: u.month }; });
    try { window.__qaddCat(P.subject); const c = (window.__qcats() || []).find(y => y.name === P.subject), cur = window.__qcur && window.__qcur(); if (c && !(cur && cur.id === c.id)) window.__qpick(c.id); } catch (e) {} try { window.__mixOutlineReset(); } catch (e) {}
    const me = C, t0 = now(); if (!typing() && !want()) $('vbtn').click(); while (!typing() && !live() && now() - t0 < 9000) await new Promise(r => setTimeout(r, 120)); if (C !== me) return; if (!typing() && !live()) { try { window.__voiceStop && window.__voiceStop(); window.__mixText.enter(false); } catch (e) {} await new Promise(r => setTimeout(r, 450)); }
    if (C === me) { window.__qsend((x.sec ? '接著上「' : '開始上「') + x.t + '」這堂課。'); log('開始第 ' + no(x) + ' 堂「' + x.t + '」，從第 ' + (C.base + 1) + ' 節'); } }
  const timeup = () => C.ms > C.min * 60000;
  function guide() { const x = C.x, left = Math.round(C.min - C.ms / 60000), i = P.lessons.indexOf(x), pv = P.lessons.slice(0, i).filter(y => y.done).pop();
    return '\n\n【家教課】這是事先跟學生約好的一對一課程，第 ' + no(x) + ' 堂／共 ' + P.lessons.length + ' 堂：「' + x.t + '」（' + P.subject + '，範圍：' + P.scope.slice(0, 120) + '；學生程度：' + P.level + '）。' + (pv ? '上一堂上的是「' + pv.t + '」。' : '') +
      (C.inst ? '' : '\n這堂的大綱已經排好：' + secs().map((s, k) => (k + 1) + '. ' + s).join('　') + '。不要列學習路線、不要問他想學什麼，也不用寫 plans 和 pick：第 0 格一句話說這堂要弄懂什麼' + (pv && !C.base ? '、怎麼接上一堂' : '') + '，接著直接教第 1 節的第一小步。') +
      (timeup() ? '\n約好的時間到了：這段先接住他剛才的回答，再用兩三句話收成重點，最後說下次從哪裡接。不寫 ask，在 JSON 最外層加 "wait":true。' : left <= 5 ? '\n約好的時間剩約 ' + Math.max(1, left) + ' 分鐘：不要開新的大段落，把手上這一節收好。' : '') +
      '\n學生說的永遠優先：他要換成別的主題、或說今天不上這堂了，就照他說的做，並在 JSON 最外層加 "off_plan":true；只是問相關的問題不算。'; }
  const NOPLAN = /\n\n【開課先給路線】[\s\S]*?"no_plan":true）。/;
  if (K && K.call) { const c0 = K.call; K.call = function (o) { if (!C || !o || o.task !== 'sbdraw' || o.opn || !Array.isArray(o.messages) || !o.messages.length) return c0.call(this, o);
      const me = C, ol = (() => { try { return window.__mixOutline(); } catch (e) { return null; } })() || {}; if (me.inst && ol.name !== me.name && !ol.plans) { me.base = me.x.sec; me.inst = false; } if (me.base >= me.x.secs.length) me.inst = true;   /* 換科目把大綱清掉了：從記下的那一節補回去 */
      const put = !me.inst, up = me.up = timeup(), g = guide(), i = o.messages.length - 1, m = o.messages[i], fix = t => t.replace(NOPLAN, '');
      const content = typeof m.content === 'string' ? fix(m.content) + g : m.content.map(b => b.type === 'text' ? Object.assign({}, b, { text: fix(b.text) }) : b).concat([{ type: 'text', text: g }]);
      return Promise.resolve(c0.call(this, Object.assign({}, o, { messages: o.messages.slice(0, i).concat([Object.assign({}, m, { content })]) }))).then(r => { const t = String(r && r.text || ''); if (C !== me) return r;
        if (/"off_plan"\s*:\s*true/.test(t)) { log('學生要上別的，這堂先停在第 ' + (me.x.sec + 1) + ' 節'); stopLesson(); return r; } me.wrap = up;
        const e = t.lastIndexOf('}'); if (!put || e < 0 || !/"frames"/.test(t)) return r;
        /* 把這堂的大綱放進回來的 JSON 最後面：畫板的進度條、一節一節往下，都由原本的上課流程處理 */
        const L = secs(); if (L.length === 1) L.push('總整理'); me.inst = true; return Object.assign({}, r, { text: t.slice(0, e) + ',"plans":' + JSON.stringify([{ name: me.name, secs: L }]) + ',"pick":1' + t.slice(e) }); }); }; }
  const hold = window.__mixPlanHold; if (hold) window.__mixPlanHold = function () { return C ? true : hold.apply(this, arguments); };
  function measure() { const a = C; if (!a.u0 || a.ms < 480000) return; usage().then(u => { if (!u || u.month !== a.u0.m) return; const r = (u.used - a.u0.p) / (a.ms / 3600000); if (r > 5) LSs('nt_tutor_rate', String(Math.round(+LSg('nt_tutor_rate') > 0 ? rate() * .5 + r * .5 : r))); }); }
  /* 今天上過了：今天的時段用掉；沒上完的留著，下一個時段接著上 */
  function stopLesson() { if (!C) return; measure(); const d = X.ymd(now()); if ((C.ms > 300000 || C.x.done) && !P.days.includes(d)) P.days.push(d); C = null; place(); save(); hideCard(); label(); }
  function finish() { const x = C && C.x; stopLesson(); try { window.__voiceStop && window.__voiceStop(); } catch (e) {} const nx = X.next(P), ho = hoOK(); if (!x) return; open = true; el.classList.add('on');
    show('<h2>' + (x.done ? '第 ' + no(x) + ' 堂上完了' : '今天先到這裡') + '</h2><p>' + (nx && nx.at ? (nx === x ? '下次接著上「' : '下一堂「') + esc(nx.t) + '」，' + X.label(nx.at) + ' ' + X.hm(nx.at) + '。' : nx ? '剩下的時間排不下「' + esc(nx.t) + '」，要再多約一次。' : '這份進度全部上完了。') + '</p><div class="row"><button type="button" class="p" data-a="x">好</button>' + (nx && !nx.at ? '<button type="button" data-c>改進度</button>' : '') + (ho ? '<button type="button" data-h>把這堂做成講義</button>' : '') + '</div>', b => { const h = b.querySelector('[data-h]'), c = b.querySelector('[data-c]'); if (h) h.onclick = () => handout(P.subject + ' ' + x.t); if (c) c.onclick = () => review(place()); }); }
  let cd = null; function hideCard() { if (cd) { cd.remove(); cd = null; } }
  function card(why) { hideCard(); cd = document.createElement('div'); cd.id = 'nttEnd'; cd.setAttribute('role', 'dialog'); cd.setAttribute('aria-label', why); cd.innerHTML = '<b>' + why + '</b><button type="button" class="p">今天先到這裡</button><button type="button">再上十分鐘</button>'; const [a, b] = cd.querySelectorAll('button'); a.onclick = finish; b.onclick = () => { hideCard(); if (C) { C.min = Math.max(C.min, C.ms / 60000) + 10; C.wrap = false; C.done = 0; window.__qsend('我想繼續。'); } };
    const v = $('vbtn'), r = v && v.getBoundingClientRect(); cd.style.bottom = Math.round(r && r.width ? Math.max(24, innerHeight - r.top + 26) : 120) + 'px'; B.append(cd); }
  setInterval(() => { if (!C) return; const L = window.__triLive, T = L && L.turn, t = now(), busyT = !!(T && !T.over) || (L && L.playEnd > t), dt = C.last ? Math.min(2000, t - C.last) : 0; C.last = t; if (want() || typing()) { if (busyT) C.act = t; if (C.act && t - C.act < 120000) C.ms += dt; }   /* 兩分鐘沒動靜就不算上課時間 */
    let ol = null; try { ol = window.__mixOutline(); } catch (e) {}
    if (C.inst && ol && ol.secs) { if (ol.name !== C.name && ol.secs.length) { C.name = ol.name; C.base = 0; C.x.secs = ol.secs.slice(); C.x.sec = 0; log('學生改了這堂的內容'); }   /* 上課中學生說要換順序、加一節：照新的 */
      const k = Math.min(C.x.secs.length, C.base + ol.cur); if (k > C.x.sec) { C.x.sec = k; save(); } if (ol.cur >= ol.secs.length && !C.x.done) { C.x.done = t; save(); log('第 ' + no(C.x) + ' 堂每一節都上完了'); } }
    const fin = T && T.firstAudio && (T.over || T.cut) && L.playEnd < t; if (T && T.id !== C.tid) { C.tid = T.id; if (cd && /學生|打字/.test(T.why || '')) hideCard(); }
    if (fin && !T.cut && !cd && !open) { if (C.x.done && !C.done) { if (!C.dt) C.dt = T.id; if (C.dt !== T.id) { C.done = 1; card('這堂上完了'); } } else if (C.wrap && timeup() && C.wt !== T.id) { C.wt = T.id; card('約好的時間到了'); } }
    label(); }, 250);

  window.__ntTutor = { data: () => P, cur: () => C, start, _tick: ms => { if (C) C.ms += ms; } };
})();
