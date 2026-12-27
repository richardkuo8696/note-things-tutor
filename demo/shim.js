/* 展示頁專用（demo/build.py 放在每一頁最前面，正式版沒有這支）：
   App 程式一行都不改，只把「往外連」的路換成假的：伺服器、老師的聲音、麥克風、Google、選資料夾。什麼都不會送出去，也沒有登入、沒有金鑰。 */
(() => {
  'use strict';
  const W = window, nap = d => new Promise(r => setTimeout(r, d)), enc = new TextEncoder();
  const ROOT = /\/(app|app-phone)\.html$/.test(location.pathname);
  if (ROOT) { W.__ntDemo = 1; try { Object.defineProperty(W, 'parent', { configurable: true, get: () => W }); } catch (e) {} }   /* 外面那層是展示頁，不是 App 的外框 */
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

  /* ---------- 老師的假回答：為什麼會下雨（例子要大眾化，不用物理、微積分） ---------- */
  const SB = [{ title: '為什麼會下雨', plans: [{ name: '跟著一滴水走', secs: ['海水被曬熱', '水氣往上升', '變成雲', '掉下來', '流回海裡'] }], pick: 1, frames: [{ say: '我們跟著一滴水走一圈：太陽一曬，海水就變成看不見的水氣往上飄。', show: { a: { kind: 'water_cycle' } } }, { say: '越高越冷，水氣就縮回小水滴，聚在一起就是雲。', show: { b: { kind: 'steps', items: ['太陽曬，水變成水氣', '升高變冷，結成雲', '水滴太重，掉下來'] } } }], ask: '你覺得冬天玻璃上的霧，是從哪裡來的？' },
    { title: '生活裡的水氣', pick: 1, frames: [{ say: '沒錯，屋裡的水氣碰到冷玻璃，就變回小水滴，跟雲是同一件事。', show: { c: { kind: 'compare', cols: [{ title: '玻璃上的霧', items: ['屋裡的水氣', '碰到冷玻璃'] }, { title: '天上的雲', items: ['海上的水氣', '碰到高空冷空氣'] }] } } }], ask: '那冰飲料的杯子外面，為什麼會濕濕的？' }];
  let n = 0;
  const kind = b => { const s = JSON.stringify(b.system || ''); if (b.max_tokens === 0) return 'warm'; if (/這次只要先接一句話|白板的畫面和正式講解要再幾秒/.test(s)) return 'ack'; if (/haiku/.test(b.model)) { if (/科目分類|歸到左側/.test(s)) return 'topic'; if (/關鍵詞/.test(s)) return 'kt'; } if (/frames|分鏡|第 0 格/.test(s)) return 'draw'; if (b.tools && b.tools.length) return 'brain'; return /haiku/.test(b.model) ? 'small' : 'other'; };
  const words = b => { const k = kind(b); return k === 'topic' ? '{"subject":"自然","title":"為什麼會下雨","fixed":""}' : k === 'kt' ? '["水氣","雲"]' : k === 'small' ? '{}' : k === 'draw' ? JSON.stringify(SB[n++ % 2]) : k === 'ack' ? '好，稍等一下。' : k === 'warm' ? '' : '好。水被曬成水氣，升上去變成雲，太重就掉下來。'; };
  const claude = async b => {
    const t = words(b); await nap(/haiku/.test(b.model) ? 150 : 500); if (!b.stream) return J({ id: 'm', type: 'message', role: 'assistant', model: b.model, content: t ? [{ type: 'text', text: t }] : [], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } });
    const ev = (k, d) => enc.encode('event: ' + k + '\ndata: ' + JSON.stringify({ type: k, ...d }) + '\n\n');
    return new Response(new ReadableStream({ async start(c) { c.enqueue(ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], usage: { input_tokens: 1, output_tokens: 1 } } })); c.enqueue(ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })); for (let i = 0; i < t.length; i += 24) { c.enqueue(ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: t.slice(i, i + 24) } })); if (i % 240 === 0) await nap(15); } c.enqueue(ev('content_block_stop', { index: 0 })); c.enqueue(ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } })); c.enqueue(ev('message_stop', {})); c.close(); } }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  const F0 = W.fetch.bind(W);
  W.fetch = async (q, o = {}) => {
    const u = new URL(typeof q === 'string' ? q : q.url || String(q), location.href); if (u.origin === location.origin || /^(blob|data):$/.test(u.protocol)) return F0(q, o);
    if (/\/claude\//.test(u.pathname)) { let b = {}; try { b = JSON.parse(o.body || (q.text ? await q.clone().text() : '{}')); } catch (e) {} return claude(b); }
    if (!/demo\.invalid$/.test(u.hostname)) return /^(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)$/.test(u.hostname) ? F0(q, o) : Promise.reject(new TypeError('demo'));
    return J(/\/usage/.test(u.pathname) ? { ok: true, rate: 33, today: { pts: 12.4, items: [] }, thisMonth: { pts: 188, items: [] }, month: { pts: 188, items: [] }, cap: {} } : /\/me/.test(u.pathname) ? { ok: true, email: 'student@example.com' } : { ok: true });
  };

  /* ---------- 聽和說：不收音、不出聲；按麥克風，兩秒後當作你問了「為什麼會下雨」 ---------- */
  let asked = 0;
  class WS extends EventTarget {
    constructor(u) { super(); this.url = String(u); this.readyState = 0; this.binaryType = 'blob'; this.bufferedAmount = 0; setTimeout(() => { this.readyState = 1; this.fire('open', new Event('open')); }, 40); }
    fire(k, e) { if (typeof this['on' + k] === 'function') this['on' + k](e); this.dispatchEvent(e); }
    msg(d) { if (this.readyState === 1) this.fire('message', new MessageEvent('message', { data: typeof d === 'string' || d instanceof ArrayBuffer ? d : JSON.stringify(d) })); }
    send(m) { if (typeof m !== 'string') return; let j; try { j = JSON.parse(m); } catch (e) { return; } const h = j.header || {}, id = h.task_id, ev = (e, p = {}) => this.msg({ header: { event: e, task_id: id }, payload: p });
      if (h.action === 'run-task') { this.task = j.payload.task; setTimeout(() => ev('task-started'), 10); if (this.task === 'asr' && !asked) { asked = 1; const say = (t, end) => ev('result-generated', { output: { sentence: { text: t, sentence_end: end, end_time: end ? 1 : null } } }); setTimeout(() => say('為什麼', false), 1800); setTimeout(() => say('為什麼會下雨？', true), 2400); } }
      else if (h.action === 'continue-task' && this.task === 'tts') { const t = String(((j.payload || {}).input || {}).text || ''); if (t) (async () => { for (let i = 0, k = Math.max(1, Math.round(t.length * 2.2)); i < k; i++) { this.msg(new ArrayBuffer(4800)); await nap(12); } })(); }
      else if (h.action === 'finish-task') setTimeout(() => ev('task-finished'), this.task === 'tts' ? 400 : 40); }
    close() { if (this.readyState > 1) return; this.readyState = 3; this.fire('close', new CloseEvent('close', { code: 1000, wasClean: true })); }
  }
  ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach((k, i) => { WS[k] = i; WS.prototype[k] = i; }); W.WebSocket = WS;
  const MD = navigator.mediaDevices || {}; const gum = async o => { if (o && o.video) throw new DOMException('demo', 'NotAllowedError'); const c = new AudioContext(), d = c.createMediaStreamDestination(), g = c.createGain(), s = c.createOscillator(); g.gain.value = 0; s.connect(g).connect(d); s.start(); return d.stream; };
  try { Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: Object.assign(Object.create(MD), { getUserMedia: gum, enumerateDevices: async () => [], addEventListener() {}, removeEventListener() {} }) }); } catch (e) {}
  try { Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: null, ready: new Promise(() => {}), register: () => new Promise(() => {}), getRegistration: async () => undefined, getRegistrations: async () => [], addEventListener() {}, removeEventListener() {} } }); } catch (e) {}

  /* ---------- 連資料夾、Google：看得到動畫，不會真的連 ---------- */
  class Dir { constructor() { this.kind = 'directory'; this.name = '我的資料夾'; } async *values() {} async queryPermission() { return 'granted'; } async requestPermission() { return 'granted'; } async getFileHandle(m) { return { kind: 'file', name: m, createWritable: async () => ({ write: async () => {}, close: async () => {} }), getFile: async () => new File([], m) }; } }   /* 方法放在類別上，App 才存得進資料庫 */
  W.showDirectoryPicker = async () => { await nap(900); return new Dir(); };
  const wrap = (k, f) => { let v; Object.defineProperty(W, k, { configurable: true, get: () => v, set: x => { v = x; try { f(x); } catch (e) {} } }); };
  let on = false; wrap('__mixDrive', d => Object.assign(d, { inApp: false, ok: () => true, on: () => on, live: () => false, warm() {}, token: async () => { await nap(1500); return 't'; }, folder: () => on ? 'x' : '', auto: async () => { on = true; return 'x'; }, pick: async () => { on = true; return 'x'; }, sync: async () => {}, off: () => { on = false; }, fname: () => 'Note Things' }));
  wrap('__mixCloud', c => Object.assign(c, { list: async () => ({ files: [] }), upload: async () => ({}) }));
})();
