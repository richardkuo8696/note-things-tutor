/* 語音上課的假後端：在學習頁裡執行（test9Voice），不連伺服器、不花 AI 費用、不用真的麥克風。
   伺服器、Claude、千問聽寫和念稿都換成假的回答；內容和 app/test/h.js 一樣，那份給 Chromium 用，這份在 iPad 模擬器的網頁裡跑。 */
(() => {
  const W = window; if (W.__say) return;
  const SB1 = { title: '導數是什麼', plans: [{ name: '從速度看導數', secs: ['車子開多快', '把時間縮短', '切線斜率', '導數的定義', '算一題'] }], pick: 1, vars: { t: 2 },
    frames: [{ say: '想像一台車，我們每隔一秒記下它走多遠。', show: { a: { kind: 'plot', fns: [{ y: 'x*x', label: '距離' }], x: [0, 4], y: [0, 16], xlabel: '時間 (s)', ylabel: '距離 (m)' } } },
      { say: '你看，同樣一秒，後面走的距離比前面多很多。', show: { b: { kind: 'steps', items: ['第 1 秒走了 1 公尺', '第 2 秒走了 3 公尺', '第 3 秒走了 5 公尺'] } } }], ask: '你覺得第 4 秒會走幾公尺？' };
  const SB2 = { title: '把時間縮短', pick: 1, frames: [{ say: '沒錯，第四秒走了七公尺。', show: { c: { kind: 'bars', items: [1, 3, 5, 7].map((v, i) => ({ label: '第 ' + (i + 1) + ' 秒', v })) } } },
    { say: '把間隔縮得越短，平均速度就越接近那一瞬間的速度。', show: { d: { kind: 'formula', tex: "f'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}" } } }], ask: '間隔縮到零的時候，會得到什麼？' };
  const wait = ms => new Promise(r => setTimeout(r, ms)); let boards = 0, asr = null;
  W.__calls = []; W.__tts = 0; W.__gum = 0;

  /* ---------- 伺服器和 Claude ---------- */
  function kind(bd) {
    const sys = JSON.stringify(bd.system || ''), haiku = /haiku/.test(bd.model); if (bd.max_tokens === 0) return 'warm';
    if (/這次只要先接一句話|白板的畫面和正式講解要再幾秒/.test(sys)) return 'ack';
    if (haiku && /科目分類|歸到左側/.test(sys)) return 'topic';
    if (haiku && /關鍵詞/.test(sys)) return 'words';
    if (/frames|分鏡|第 0 格/.test(sys)) return 'board';
    return bd.tools && bd.tools.length ? 'brain' : haiku ? 'other' : 'chat';
  }
  const ANSWER = { topic: () => '{"subject":"微積分","title":"導數的意義","fixed":""}', words: () => '["導數","切線"]', other: () => '{}', board: () => JSON.stringify(++boards === 1 ? SB1 : SB2), ack: () => '好，稍等一下。', warm: () => '' };
  const ev = d => 'event: ' + d.type + '\ndata: ' + JSON.stringify(d) + '\n\n';
  function stream(text) {
    let s = ev({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], usage: { input_tokens: 10, output_tokens: 1 } } }) + ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
    for (let i = 0; i < text.length; i += 24) s += ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: text.slice(i, i + 24) } });
    return s + ev({ type: 'content_block_stop', index: 0 }) + ev({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 20 } }) + ev({ type: 'message_stop' });
  }
  const json = x => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } }), realFetch = W.fetch.bind(W);
  W.fetch = async (u, o = {}) => {
    const url = typeof u === 'string' ? u : u.url || String(u); if (!/^https?:/.test(url) || /^http:\/\/127\.0\.0\.1/.test(url)) return realFetch(u, o);   // App 自己的檔案
    if (!/qwen-relay/.test(url)) throw new TypeError('測試時不連外部網站');
    if (/\/usage/.test(url)) return json({ ok: true, rate: 33, today: { pts: 1, items: [] }, thisMonth: { pts: 1, items: [] }, month: { pts: 1, items: [] }, cap: {} });
    if (!/\/claude\//.test(url)) return json({ ok: true, email: 'student@example.com' });
    let bd = {}; try { bd = JSON.parse(await new Response(o.body != null ? o.body : await u.text()).text()); } catch (e) {}
    const k = kind(bd), text = (ANSWER[k] || (() => '好。導數就是瞬間的變化率。'))(); W.__calls.push(k); await wait(/haiku/.test(bd.model) ? 200 : 700);
    if (bd.stream) return new Response(stream(text), { status: 200, headers: { 'content-type': 'text/event-stream' } });
    return json({ id: 'm', type: 'message', role: 'assistant', model: bd.model, content: text ? [{ type: 'text', text }] : [], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } });
  };

  /* ---------- 千問聽寫、念稿 ---------- */
  const BEEP = Int16Array.from({ length: 36000 }, (_, k) => Math.round(Math.sin(k / 3.5) * 800)).buffer;
  class FakeSocket extends EventTarget {
    constructor(url) { super(); Object.assign(this, { url, readyState: 0, binaryType: 'blob', bufferedAmount: 0, protocol: '', extensions: '' }); setTimeout(() => { this.readyState = 1; this.fire('open', new Event('open')); }, 20); }
    fire(n, e) { this.dispatchEvent(e); const h = this['on' + n]; if (h) h.call(this, e); }
    say(d) { if (this.readyState === 1) this.fire('message', new MessageEvent('message', { data: d instanceof ArrayBuffer && this.binaryType === 'blob' ? new Blob([d]) : d })); }
    event(event, id, payload = {}) { this.say(JSON.stringify({ header: { event, task_id: id }, payload })); }
    send(m) {
      if (typeof m !== 'string') return; let j; try { j = JSON.parse(m); } catch (e) { return; } const h = j.header || {};
      if (h.action === 'run-task') { this.task = j.payload.task; if (this.task === 'asr') asr = { ws: this, id: h.task_id }; setTimeout(() => this.event('task-started', h.task_id), 5); }
      else if (h.action === 'continue-task' && this.task === 'tts') this.saying = (this.saying || Promise.resolve()).then(() => this.speak(String(((j.payload || {}).input || {}).text || '')));
      else if (h.action === 'finish-task') Promise.resolve(this.saying).then(() => setTimeout(() => this.event('task-finished', h.task_id), this.task === 'tts' ? 400 : 50));   // 聲音送完才能說念完了，不然後半段會被丟掉
    }
    /* 每個字 1.5 秒，整段一分多鐘：雲端機器從「看到老師在講」到「真的點下去」可能隔二十幾秒，念太快會點在講完之後，App 就當成「說暫停」。
       聲音只算一次、每塊 1.5 秒，不要讓慢的機器忙著做假聲音 */
    async speak(t) { if (!t) return; W.__tts++; for (let i = 0; i < t.length; i++) { this.say(BEEP.slice(0)); await wait(15); } }
    close() { if (this.readyState > 1) return; this.readyState = 3; setTimeout(() => this.fire('close', new CloseEvent('close', { code: 1000 })), 0); }
  }
  ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach((k, v) => { FakeSocket[k] = FakeSocket.prototype[k] = v; });
  /* App 自己也有一層假連線；機器慢時這支會比它晚載入，不可以蓋掉它，只換掉真的要連出去的 */
  const Before = W.WebSocket; W.WebSocket = new Proxy(FakeSocket, { construct: (F, [url, p]) => /qwen-relay/.test(String(url)) ? new F(url) : new Before(url, p) });
  /* 學生說了一句話 */
  W.__say = (text, end = true) => { if (asr) asr.ws.event('result-generated', asr.id, { output: { sentence: { text, sentence_end: end, end_time: end ? 1 : null } } }); return !!asr; };

  /* ---------- 安靜的麥克風 ---------- */
  const quiet = async () => { W.__gum++; const c = W.__mic || (W.__mic = new AudioContext()), to = c.createMediaStreamDestination(), g = c.createGain(), o = c.createOscillator(); g.gain.value = 0; o.connect(g).connect(to); o.start(); c.resume().catch(() => {}); return to.stream; };
  MediaDevices.prototype.getUserMedia = quiet; const md = W.__md = navigator.mediaDevices; Object.defineProperty(md, 'getUserMedia', { configurable: true, writable: true, value: quiet });   // 留著 __md：WebKit 會回收沒人用的包裝物件，改過的方法就不見了
})();
