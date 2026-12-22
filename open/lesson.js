/* 打開就上課：學習頁這一側（插在正式版學習頁的最後面，不改上課核心）。
   1. 給開場（open/opener.js）用的介面 window.__ntOpen：開麥克風、念開場、把開場放進對話紀錄、回報學生說了沒、老師的下一段出來了沒。
   2. 三分鐘短課：學生回答開場之後，前三段在「給分鏡老師的要求」最後面多加一段說明（接他的回答 → 講出為什麼 → 收尾並留一個懸念）。
      這三段不列路線選單（不用選）。學生說了別的要求就照他的。三段完出一張小卡：繼續上完整課／今天先到這裡。
   3. 準備下一次的開場：短課收尾後（或一般上課離開前）請 Sonnet 用這堂課的內容寫「一張圖＋一句話＋一個問題」，用老師的聲音念好存起來。
      系統提示詞跟分鏡同一份，讀快取，不多花整份的錢。連續三次打開都沒回答就先不準備。
   只在記憶體裡做：不改 localStorage 的上課設定，所以同一台裝置的正式版不受影響。 */
(() => {
  'use strict';
  if (window.__ntOpen || window.OPEN_PAGE === 'off') return;
  const B = document.body, $ = id => document.getElementById(id), now = () => Date.now();
  const LSg = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const log = t => { try { window.__mixBr.log('打開就上課', t); } catch (e) {} };
  const live = () => { try { return !!window.__qlive().live && !!window.__triLive; } catch (e) { return false; } };
  const want = () => { try { return !!window.__qlive().want; } catch (e) { return false; } };
  const typing = () => B.classList.contains('quiet');
  const C = { op: null, spoken: '', put: null, on: false, n: 0, t0: 0, seen: 0, end: false, sys: null, turns: 0, prepAt: 0 };

  /* ---------- 三分鐘短課期間不列路線選單、還沒回答前不預熱（預熱要花錢，他可能只是打開看一下） ---------- */
  const short = () => !!C.op && !C.end;   /* 開場之後、三段上完之前（學生還沒講完、搶先畫的那張也算） */
  const gi = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) { if (short() && k === 'mixa_outline' && this === window.localStorage) return '0'; return gi.call(this, k); };
  /* 短課不用另外排整個主題的教學路線（那是一次 Sonnet） */
  const hold = window.__mixPlanHold; if (hold) window.__mixPlanHold = function () { return short() ? true : hold.apply(this, arguments); };
  const warm = window.__mixCacheWarm;
  if (warm) window.__mixCacheWarm = why => { if (C.op && !C.n && !C.end && !/開口/.test(String(why))) return; return warm(why); };

  /* ---------- 把老師的開場放進對話，之後的講解才接得上 ---------- */
  const note = () => { const o = C.op; return '（系統：學生剛打開 App，還沒選任何東西，老師就用「' + o.topic + '」（' + o.subject + '）開場，這是一堂大約三分鐘的短課。' + (o.last ? '上次學到：' + o.last + '。' : '') + (o.fact ? '正確答案（給你核對，不要一開口就說完）：' + o.fact : '') + '）'; };
  function inject() { const L = window.__triLive; if (!C.op || !L || !live() || C.put === L) return; C.put = L;
    const G = window.__opG; if (G && Array.isArray(G.hist) && !G.hist.length) G.hist.push({ role: 'user', content: [{ type: 'text', text: note() }] }, { role: 'assistant', content: [{ type: 'text', text: C.spoken }] });
    else if (!C.turns) L.onText(note().replace(/）$/, '') + '。老師剛才說：「' + C.spoken + '」這是備註，不用回應。）');
    /* 讓語音那層知道老師剛說過這些話：喇叭的回音不會被當成學生說的，短短的回答（「會」「不換」）也算在回答這一題 */
    L.lastSpoken = C.spoken; L.cont = Object.assign({ n: 0 }, L.cont, { pending: true }); L.echoUntil = Math.max(L.echoUntil || 0, now() + 4000); }

  /* ---------- 三段的說明：接在分鏡老師收到的要求最後面 ---------- */
  const guide = () => { const o = C.op, k = C.n >= 2 || (C.n >= 1 && now() - C.t0 > 130000) ? 2 : C.n;
    const head = '\n\n【三分鐘短課】學生打開 App 就開始的短課，全長約三分鐘，只講清楚一件事：' + o.topic + '。老師用「' + o.question + '」開場。' + (o.fact ? '正確答案：' + o.fact : '') + '\n';
    const body = k === 0 ? '現在是第一段：先接住他的猜測（不打分數、不說猜錯了），再用看得到的例子讓他自己發現答案的一部分，不要一次講完。最後 ask 一個他猜得到的小問題。'
      : k === 1 ? '現在是第二段：接他剛才的回答，把「為什麼」講清楚、答案說完整；專有名詞到這裡才出現，用一句話定義。最後 ask 一個換個情況的小問題。'
      : '現在是最後一段：先接他剛才的回答，再用一句「所以…」收成一個重點。最後一格留一個懸念：從剛學的東西往前一步、他現在還答不出來的一個具體問題，只問、不給答案，並說下次打開就從這裡開始。這段不寫 ask，在 JSON 最外層加 "wait":true。';
    return head + body + '\n每段 2～3 格，每格一兩句。不要列學習路線、不要問他想學什麼。學生這次如果說了別的要求（換主題、講慢一點、問別的問題、要完整上課），一律照他說的做，這段說明就不算。'; };
  const K = window.__claude;
  if (K && K.call) { const c0 = K.call; K.call = function (o) {
    if (o && o.task === 'sbdraw' && !o.opn) { C.sys = o.system;
      if (short() && Array.isArray(o.messages) && o.messages.length) { const i = o.messages.length - 1, m = o.messages[i], g = guide(); C.last = /最後一段/.test(g);
        const content = typeof m.content === 'string' ? m.content + g : m.content.concat([{ type: 'text', text: g }]); o = Object.assign({}, o, { messages: o.messages.slice(0, i).concat([Object.assign({}, m, { content })]) }); } }
    return c0.call(this, o); }; }

  /* ---------- 看著上課進行：數段落、三段後出小卡 ---------- */
  let teach = 0, heardAt = 0, lastLive = 0;
  setInterval(() => { const L = window.__triLive; if (live()) { lastLive = now(); inject(); }
    const T = L && L.turn; if (!T) return;
    if (/學生|打字/.test(T.why || '') && !T.spec && C.op && !C.on && !C.end) { C.on = true; C.n = 0; C.t0 = now(); hideCard(); log('學生回答了，開始三分鐘短課'); }
    if (/學生|打字/.test(T.why || '') && !T.spec && C.turnId !== T.id) { C.turnId = T.id; heardAt = now(); if (C.end) hideCard(); }
    if (T.firstAudio && !T.cut && C.seen !== T.id) { C.seen = T.id; teach = now(); C.turns++; if (C.on) { C.n++; if (C.last) { C.on = false; C.end = true; C.endT = T; log('三分鐘短課最後一段（共 ' + C.n + ' 段，' + Math.round((now() - C.t0) / 1000) + ' 秒）'); } } }
    if (C.endT && (C.endT.over || C.endT.cut) && L.playEnd < now()) { const cut = C.endT.cut; C.endT = null; prep('短課收尾'); if (!cut) card(); }
  }, 150);

  /* ---------- 三段後的小卡 ---------- */
  const css = document.createElement('style');
  css.textContent = '#opEnd{position:fixed;left:0;right:0;margin:0 auto;z-index:60;display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;justify-content:center;width:fit-content;max-width:calc(100vw - 24px);box-sizing:border-box;padding:12px 14px;border-radius:26px;background:var(--pane,#fff);color:var(--ink,#111);box-shadow:0 8px 30px rgba(0,0,0,.16),inset 0 0 0 1px rgba(127,127,127,.25);opacity:0;transition:opacity .3s;font:15px/1.4 "Noto Sans TC","PingFang TC",system-ui,sans-serif}' +
    '#opEnd.on{opacity:1}#opEnd b{font-weight:600;padding:0 8px}@media(max-width:560px){#opEnd b{flex:1 0 100%;text-align:center}}html body #opEnd button{all:unset;box-sizing:border-box;height:44px;padding:0 18px;border-radius:22px;font-weight:600;white-space:nowrap;cursor:pointer;display:inline-flex;align-items:center;-webkit-tap-highlight-color:transparent}html body #opEnd button.p{background:var(--ink,#111);color:var(--pane,#fff)}html body #opEnd button.s{box-shadow:inset 0 0 0 1.5px rgba(127,127,127,.4)}html body #opEnd button:focus-visible{outline:2px solid currentColor;outline-offset:2px}';
  document.head.append(css); let cd = null, cdT = 0;
  function hideCard() { clearTimeout(cdT); if (!cd) return; const c = cd; cd = null; c.classList.remove('on'); setTimeout(() => c.remove(), 320); }
  function card() { hideCard(); cd = document.createElement('div'); cd.id = 'opEnd'; cd.setAttribute('role', 'dialog'); cd.setAttribute('aria-label', '三分鐘上完了');
    cd.innerHTML = '<b>三分鐘上完了</b><button type="button" class="p">繼續上完整課</button><button type="button" class="s">今天先到這裡</button>'; const [a, b] = cd.querySelectorAll('button');
    a.onclick = () => { hideCard(); window.__qsend('我想繼續，把「' + C.op.topic + '」完整學一遍。'); };
    b.onclick = () => { hideCard(); voice(false); };
    { const v = $('vbtn'), r = v && v.getBoundingClientRect(); cd.style.bottom = Math.round(r && r.width ? Math.max(24, innerHeight - r.top + 26) : 120) + 'px'; }
    B.append(cd); const me = cd; requestAnimationFrame(() => requestAnimationFrame(() => me.classList.add('on')));
    /* 一分鐘沒動作：關掉麥克風，不一直收音 */
    cdT = setTimeout(() => { hideCard(); if (now() - heardAt > 55000) voice(false); }, 60000); }

  /* ---------- 念稿：一次把幾句念成 PCM（跟上課同一個聲音） ---------- */
  const say1 = text => new Promise((res, rej) => { const br = window.__mixBr, q = br && br.qtts && br.qtts(); if (!q || (br.qwReady && !br.qwReady())) { rej(new Error('念稿還沒準備好')); return; }
    const parts = []; let n = 0, end = false; const tm = setTimeout(() => { if (end) return; end = true; try { h.cancel(); } catch (e) {} rej(new Error('念稿逾時')); }, 15000);
    const h = q.begin(b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); parts.push(u); n += u.length; },
      () => { if (end) return; end = true; clearTimeout(tm); if (!n) { rej(new Error('沒有聲音')); return; } const a = new Uint8Array(n - n % 2); let o = 0; parts.forEach(p => { a.set(p.subarray(0, Math.min(p.length, a.length - o)), o); o += p.length; }); res(trim(new Int16Array(a.buffer))); });
    h.text(text, true); h.end(); });
  /* 去掉頭尾的空白聲音：開口才會快 */
  const trim = p => { const th = 260, pad = 1200; let a = 0, b = p.length - 1; while (a < b && Math.abs(p[a]) < th) a++; while (b > a && Math.abs(p[b]) < th) b--; return p.slice(Math.max(0, a - pad), Math.min(p.length, b + pad * 2)); };
  const synth = ts => Promise.all(ts.map(say1));

  /* ---------- 準備下一次的開場 ---------- */
  const ASK = `
【這次的工作】不是接著講課。請寫「學生下次打開 App 時，老師主動開口的開場」：他不用選任何東西，看到圖、聽到你說兩句話、最後被問一個好奇的問題，忍不住想猜。
要求：
1. 接著這堂課學過的東西往前一步。老師最後如果留了懸念（一個沒有回答的問題），就用那個懸念。不要問「還記得嗎」這種考試題，也不要考定義。
2. 問題要具體、有畫面，不用算、用直覺就能猜，猜完會想知道答案。答案要正確、確定，不能有爭議。
3. 兩格就好。第一格用生活裡看得到的東西；第二格只多一樣東西。每格 say 一句，15～28 個字，口語，不打招呼、不說「上次我們」。圖要和 say 完全對得上，每格最多一塊面板，畫面簡單。不要用 kin、map、music，不要在畫面寫出答案。
4. question 10～28 個字，問號結尾，不要和 say 重複。
只輸出 JSON：{"subject":"科目（2～6 字）","topic":"這次要弄懂的一件事（4～14 字）","last":"他上次學到什麼（一句，20 字內）","fact":"問題的正確答案與理由（60 字內，只給老師看）","question":"問題","frames":[{"say":"…","show":{"a":{…}}},{"say":"…","show":{"a":{…}}}]}`;
  const hist = () => { const G = window.__opG; if (!G) return ''; return G.hist.slice(-24).map(m => { const t = (Array.isArray(m.content) ? m.content : []).filter(c => c.type === 'text').map(c => c.text).join(' ').replace(/\s+/g, ' ').trim(); return !t || (m.role === 'user' && /^（系統/.test(t) && !/開場/.test(t)) ? '' : (m.role === 'user' ? '學生：' : '老師：') + t.slice(0, 500); }).filter(Boolean).join('\n').slice(-5000); };
  const okOp = o => !!o && ['subject', 'topic', 'question'].every(k => typeof o[k] === 'string' && o[k].trim()) && /[？?]\s*$/.test(o.question) && o.question.length <= 60 && Array.isArray(o.frames) && o.frames.length >= 1 && o.frames.length <= 3 &&
    o.frames.every(f => f && typeof f.say === 'string' && f.say.trim() && f.say.length <= 80 && f.show && typeof f.show === 'object' && Object.values(f.show).length && Object.values(f.show).every(p => p && p.kind && !/^(kin|map|music)$/.test(p.kind)));
  /* 先在看不見的引擎裡試畫，畫不出來就不存（下次用通用開場，不會打開是壞的） */
  const tryDraw = frames => new Promise(res => { const f = document.createElement('iframe'); f.src = 'mixa/engine.html?nosub=1&w=1000&h=640'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1000px;height:640px;border:0;pointer-events:none';
    const fin = r => { removeEventListener('message', on); clearTimeout(tm); f.remove(); res(r); }, tm = setTimeout(() => fin('逾時'), 20000); let sent = 0;
    const on = e => { if (e.source !== f.contentWindow) return; const m = e.data || {}; if (m.ev === 'ready' && !sent) { sent = 1; f.contentWindow.postMessage({ cmd: 'describe', id: 't', spec: { title: '', frames } }, '*'); }
      if (m.id === 't') { const r = m.rep, bad = m.error || (r && (r.engine_issues || []).map(x => x && (x.msg || x.kind)).filter(Boolean)[0]) || ''; fin(String(bad || '')); } };
    addEventListener('message', on); document.body.append(f); });
  let busy = false;
  async function prep(why) { if (busy || !C.sys || !K || !hist()) return; let st = {}; try { st = JSON.parse(LSg('nt_open') || '{}'); } catch (e) {} if ((st.miss || 0) >= 3) { log('連續三次打開都沒回答，先不準備下一次'); return; }
    busy = true; C.prepAt = C.turns; const t = now();
    try { let msg = [{ role: 'user', content: '最近的對話（舊到新）：\n' + hist() + '\n' + ASK }], o = null, er = '';
      for (let i = 0; i < 2 && !o; i++) { const r = await K.call({ opn: 1, system: C.sys, messages: msg, m: 'claude-sonnet-5-6', effort: 'low', max_tokens: 3000, timeout: 60000, task: 'sbdraw' }); const x = String(r && r.text || ''), m = x.match(/\{[\s\S]*\}/); let j = null; try { j = m ? JSON.parse(m[0]) : null; } catch (e) {}
        er = !j ? '不是合法的 JSON' : !okOp(j) ? '格式不符合要求（字數、問號、面板種類）' : await tryDraw(j.frames); if (!er) o = j; else { log('下次的開場沒過檢查：' + er); msg = msg.slice(0, 1).concat([{ role: 'assistant', content: x || '（空）' }, { role: 'user', content: '這份不能用：' + er + '。照規定修正，只輸出完整 JSON。' }]); } }
      if (!o) return; const n = { id: 'prep-' + now(), at: now(), subject: o.subject.trim(), topic: o.topic.trim(), last: String(o.last || '').slice(0, 60), fact: String(o.fact || '').slice(0, 200), question: o.question.trim().replace(/以後/g, '之後') /* 「以後」是語音那層判斷「要改教法」的字，問題裡有它，短回答就不會直接畫圖 */, frames: o.frames.map(f => ({ say: f.say.trim(), show: f.show })) };
      n.pcm = await synth(n.frames.map(f => f.say).concat([n.question])); await window.__mixStudy.put('open/next', n);
      log('下次的開場準備好了（' + why + '，' + ((now() - t) / 1000).toFixed(1) + ' 秒）：' + n.question);
    } catch (e) { log('下次的開場沒準備成：' + (e && e.message || e)); } finally { busy = false; } }
  /* 一般上課（不是短課）：語音關掉、或切到別的 App 時，有新教的內容（兩段以上）才準備 */
  let was = false; setInterval(() => { const w = want(); if (was && !w && C.turns - C.prepAt >= 2) prep('語音關掉'); was = w; }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && C.turns - C.prepAt >= 2) prep('離開畫面'); });
  /* 通用開場的聲音：第一次閒下來時念一次存起來，之後打開都不用等 */
  async function starters() { if (!window.__mixStudy || want()) { setTimeout(starters, 15000); return; } if (!window.__opStarters) await new Promise(r => { const s = document.createElement('script'); s.src = 'open/starters.js?v=1'; s.onload = s.onerror = r; document.head.append(s); });
    for (const o of window.__opStarters || []) { const k = 'open/start/' + o.id; try { if (await window.__mixStudy.get(k)) continue; await window.__mixStudy.put(k, { pcm: await synth(o.frames.map(f => f.say).concat([o.question])) }); } catch (e) { return; } } }
  setTimeout(starters, 25000);

  /* ---------- 給開場用 ---------- */
  function voice(on) { try { if (on) { if (!want()) $('vbtn').click(); } else if (window.__voiceStop) window.__voiceStop(); } catch (e) {} }
  window.__ntOpen = { live, typing, voice, synth, prep, dbg: C,
    context: (o, spoken) => { if (C.op !== o) { C.op = o; C.spoken = spoken; C.put = null; C.on = C.end = false; C.n = 0; } },
    asked: () => { const L = window.__triLive; if (L) L.echoUntil = now() + 1500; },
    cancel: () => { C.op = null; C.on = false; voice(false); },
    type: t => { const go = () => window.__qsend(t); if (!typing() && !want() && window.__mixText) { window.__mixText.enter(false); setTimeout(go, 450); } else go(); },
    state: () => { const L = window.__triLive, T = L && L.turn, me = T && /學生|打字/.test(T.why || '') && !T.spec && C.op;
      return { turn: !!me, heard: me ? String(T.utt || window.__triHeard || '') : '', teaching: !!(me && T.firstAudio), failed: !!(me && T.over && !T.firstAudio), loud: L && L.V ? L.V.loud : 0 }; } };
})();
