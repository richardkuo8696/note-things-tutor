/* 展示頁專用（demo/build.py 放在每一頁最前面，正式版沒有這支）：
   App 程式一行都不改，只把「往外連」的路換成假的：伺服器、老師的聲音、麥克風、Google、選資料夾。什麼都不會送出去，也沒有登入、沒有金鑰。 */
(() => {
  'use strict';
  const W = window, nap = d => new Promise(r => setTimeout(r, d)), enc = new TextEncoder();
  const ROOT = /\/(app|app-phone)\.html$/.test(location.pathname);
  if (ROOT) { W.__ntDemo = 1; try { Object.defineProperty(W, 'parent', { configurable: true, get: () => W }); } catch (e) {} }   /* 外面那層是展示頁，不是 App 的外框 */
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

  /* ---------- 老師的假回答：一小段導數 ---------- */
  const SB = [{ title: '導數是什麼', plans: [{ name: '從速度看導數', secs: ['車子開多快', '把時間縮短', '切線斜率', '導數的定義', '算一題'] }], pick: 1, vars: { t: 2 }, frames: [{ say: '想像一台車，我們每隔一秒記下它走多遠。', show: { a: { kind: 'plot', fns: [{ y: 'x*x', label: '距離' }], x: [0, 4], y: [0, 16], xlabel: '時間 (s)', ylabel: '距離 (m)' } } }, { say: '你看，同樣一秒，後面走的距離比前面多很多。', show: { b: { kind: 'steps', items: ['第 1 秒走了 1 公尺', '第 2 秒走了 3 公尺', '第 3 秒走了 5 公尺'] } } }], ask: '你覺得第 4 秒會走幾公尺？' },
    { title: '把時間縮短', pick: 1, frames: [{ say: '沒錯，第四秒走了七公尺。', show: { c: { kind: 'bars', items: [1, 3, 5, 7].map((v, i) => ({ label: '第 ' + (i + 1) + ' 秒', v })) } } }, { say: '把間隔縮得越短，平均速度就越接近那一瞬間的速度。', show: { d: { kind: 'formula', tex: "f'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}" } } }], ask: '間隔縮到零的時候，會得到什麼？' }];
  let n = 0;
  const kind = b => { const s = JSON.stringify(b.system || ''); if (b.max_tokens === 0) return 'warm'; if (/這次只要先接一句話|白板的畫面和正式講解要再幾秒/.test(s)) return 'ack'; if (/haiku/.test(b.model)) { if (/科目分類|歸到左側/.test(s)) return 'topic'; if (/關鍵詞/.test(s)) return 'kt'; } if (/frames|分鏡|第 0 格/.test(s)) return 'draw'; if (b.tools && b.tools.length) return 'brain'; return /haiku/.test(b.model) ? 'small' : 'other'; };
  const words = b => { const k = kind(b); return k === 'topic' ? '{"subject":"微積分","title":"導數的意義","fixed":""}' : k === 'kt' ? '["導數","切線"]' : k === 'small' ? '{}' : k === 'draw' ? JSON.stringify(SB[n++ % 2]) : k === 'ack' ? '好，稍等一下。' : k === 'warm' ? '' : '好。導數就是瞬間的變化率，例如 $x^2$ 的導數是 $2x$。'; };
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

  /* ---------- 聽和說：不收音、不出聲；按麥克風，兩秒後當作你問了「導數是什麼」 ---------- */
  let asked = 0;
  class WS extends EventTarget {
    constructor(u) { super(); this.url = String(u); this.readyState = 0; this.binaryType = 'blob'; this.bufferedAmount = 0; setTimeout(() => { this.readyState = 1; this.fire('open', new Event('open')); }, 40); }
    fire(k, e) { if (typeof this['on' + k] === 'function') this['on' + k](e); this.dispatchEvent(e); }
    msg(d) { if (this.readyState === 1) this.fire('message', new MessageEvent('message', { data: typeof d === 'string' || d instanceof ArrayBuffer ? d : JSON.stringify(d) })); }
    send(m) { if (typeof m !== 'string') return; let j; try { j = JSON.parse(m); } catch (e) { return; } const h = j.header || {}, id = h.task_id, ev = (e, p = {}) => this.msg({ header: { event: e, task_id: id }, payload: p });
      if (h.action === 'run-task') { this.task = j.payload.task; setTimeout(() => ev('task-started'), 10); if (this.task === 'asr' && !asked) { asked = 1; const say = (t, end) => ev('result-generated', { output: { sentence: { text: t, sentence_end: end, end_time: end ? 1 : null } } }); setTimeout(() => say('導數', false), 1800); setTimeout(() => say('導數是什麼？', true), 2400); } }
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
