/* Note Things 2D（手機）：分鏡引擎 v2 即時版 ＋ Beta 的語音（ElevenLabs Scribe 聽寫、ElevenLabs 念稿）
   流程跟 engine-lab 試玩 v2 一樣：第 1 段 Sonnet effort low 串流邊寫邊播、背景看圖檢查只換沒播的格；
   第 2、3 段在前一段播放時 effort high 寫＋medium 看圖檢查。不同處：
   - 呼叫 Anthropic API（金鑰存手機 localStorage），不是 claude.ai 的 sample
   - 每格旁白用 ElevenLabs 念，念完才換下一格（engine.html 的 gate）
   - 用說的問：Scribe 即時聽寫，講完自動送出；上課中按麥克風＝停住畫面、接著問
   - 某段回來的不是 JSON 就重寫一次（試玩版會直接停） */
(() => {
'use strict';
const $ = i => document.getElementById(i);
const LS = { get(k, d = '') { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const kC = () => LS.get('ntut_claude_key').trim(), kE = () => LS.get('tri_el_key').trim();
const MODEL = 'claude-sonnet-5-5', EL = 'https://api.elevenlabs.io';
const VOICES = { EXAVITQu4vr4xnSDxMaL: 'Sarah（女）', FGY2WhTYpPnrIDTdsKH5: 'Laura（女）', cgSgspJ2msm6clMCkdW9: 'Jessica（女）', pFZP5JQG7iQjIQuC4Bku: 'Lily（女）', SAz9YHcvj6GT2YYXdXww: 'River（中性）', IKne3meq5aSn9XLyUdCD: 'Charlie（男）', bIHbv24MWmeRgasZH58o: 'Will（男）', nPczCjzI2devNBz1zQrb: 'Brian（男）', pqHfZKP75CyOlxlMGBBc: 'Bill（男）' };
const T = () => performance.now(); let T0 = T();
const sec = ms => (ms / 1000).toFixed(1) + ' 秒';
const LOG = []; const log = t => { const l = '[' + sec(T() - T0) + '] ' + String(t).replace(/sk-ant-[\w-]+/g, 'sk-ant-***'); LOG.push(l); if (LOG.length > 800) LOG.shift(); console.log('[sbv]', l); };
let toastT = 0; const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('v'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('v'), 3200); };
const muted = () => LS.get('sbv_mute') === '1';

/* ---------- Claude（串流） ---------- */
let spent = 0; const showCost = () => { $('cost').textContent = spent ? 'US$' + spent.toFixed(2) : ''; };
async function claude(input, o = {}) {
  if (!kC()) throw new Error('還沒設定 Anthropic 金鑰（右上齒輪）');
  const content = [{ type: 'text', text: input }];
  (o.images || []).forEach(d => content.push({ type: 'image', source: { type: 'base64', media_type: d.type, data: d.data } }));
  const body = { model: MODEL, max_tokens: 16000, stream: true, output_config: { effort: o.effort || 'high' }, messages: [{ role: 'user', content }] };
  let r, tries = 0;
  for (;;) {
    r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: o.signal, headers: { 'x-api-key': kC(), 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) });
    if (r.ok) break;
    const t = await r.text().catch(() => '');
    if ((r.status === 429 || r.status >= 500) && tries++ < 3) { log('API ' + r.status + '，' + (2 * tries) + ' 秒後重試'); await new Promise(s => setTimeout(s, 2000 * tries)); continue; }
    throw new Error(r.status === 401 ? 'Anthropic 金鑰無效' : 'API ' + r.status + ' ' + t.slice(0, 160));
  }
  let txt = '', buf = '', u = {}; const rd = r.body.getReader(), dec = new TextDecoder();
  for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) { const ln = buf.slice(0, i); buf = buf.slice(i + 1); if (!ln.startsWith('data:')) continue; let m; try { m = JSON.parse(ln.slice(5)); } catch (e) { continue; }
      if (m.type === 'message_start') Object.assign(u, m.message.usage || {}); else if (m.type === 'message_delta') Object.assign(u, m.usage || {});
      else if (m.delta && m.delta.type === 'text_delta') { txt += m.delta.text; o.onText && o.onText(txt); }
      else if (m.type === 'error') throw new Error((m.error && m.error.message) || 'API 錯誤'); } }
  spent += ((u.input_tokens || 0) * 2 + (u.output_tokens || 0) * 10 + (u.cache_creation_input_tokens || 0) * 2.5 + (u.cache_read_input_tokens || 0) * 0.2) / 1e6; showCost();
  return txt;
}

/* ---------- 念稿：每格一段 mp3，先抓好；念完才放下一格 ---------- */
const TTS = (() => {
  const cache = new Map(); let running = 0; const q = [];
  const model = () => { const m = LS.get('beta_tts', 'eleven_v4_turbo'); return LS.get('sbv_bad_' + m) === '1' ? 'eleven_multilingual_v2' : m; };
  const clean = t => { t = SPK.speakZH(String(t).replace(/\*\*/g, '').replace(/[`#|~]/g, '').replace(/\$+/g, '').replace(/\\[a-zA-Z]+/g, '')).text; return LS.get('tri_simp', '1') === '1' ? SPK.t2s(t) : t; };
  async function fetch1(text) {
    let m = model();
    for (let k = 0; k < 2; k++) {
      const body = { text: clean(text), model_id: m, voice_settings: { stability: 0.5, similarity_boost: 0.8, speed: +LS.get('tri_speed', '1') || 1 } };
      if (m !== 'eleven_multilingual_v2') body.language_code = 'zh';
      const r = await fetch(EL + '/v1/text-to-speech/' + encodeURIComponent(LS.get('tri_voice', 'EXAVITQu4vr4xnSDxMaL')) + '?output_format=mp3_44100_64', { method: 'POST', headers: { 'xi-api-key': kE(), 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) return URL.createObjectURL(await r.blob());
      const t = await r.text().catch(() => '');
      if (r.status === 401) throw new Error('ElevenLabs 金鑰無效');
      if (r.status === 400 || r.status === 422 || r.status === 403) { if (m === 'eleven_multilingual_v2') throw new Error('念稿 ' + r.status + ' ' + t.slice(0, 120)); log('念稿模型 ' + m + ' 不能用（' + r.status + '），改 Multilingual v2'); LS.set('sbv_bad_' + m, '1'); m = 'eleven_multilingual_v2'; continue; }
      if (r.status === 429 && k === 0) { await new Promise(s => setTimeout(s, 1200)); continue; }
      throw new Error('念稿 ' + r.status + ' ' + t.slice(0, 120));
    }
    throw new Error('念稿失敗');
  }
  function pump() { while (running < 2 && q.length) { const j = q.shift(); running++; fetch1(j.text).then(j.res, j.rej).finally(() => { running--; pump(); }); } }
  function get(text, urgent) { text = String(text || '').trim(); if (!text || !kE() || muted()) return null;
    if (!cache.has(text)) { const p = new Promise((res, rej) => { const j = { text, res, rej }; urgent ? q.unshift(j) : q.push(j); pump(); }); p.catch(() => {}); cache.set(text, p); }
    else if (urgent) { const i = q.findIndex(j => j.text === text); if (i > 0) q.unshift(q.splice(i, 1)[0]); }
    return cache.get(text); }
  return { get, ok: () => !!kE() && !muted(), clear() { q.length = 0; } };
})();
const audio = new Audio(); audio.preload = 'auto';

/* ---------- 引擎 iframe ---------- */
const eng = $('eng'), chk = $('chk'), wrap = $('wrap');
let ready = { eng: false, chk: false }, rid = 0; const pend = new Map();
const fit = () => { eng.style.transform = 'scale(' + (wrap.clientWidth / 1280) + ')'; }; new ResizeObserver(fit).observe(wrap); fit();
addEventListener('message', e => { const m = e.data || {}; const who = e.source === eng.contentWindow ? 'eng' : e.source === chk.contentWindow ? 'chk' : null; if (!who) return;
  if (m.ev === 'ready') { ready[who] = true; if (who === 'eng') { try { eng.contentDocument.getElementById('sub').style.display = 'none'; } catch (x) {} } return; }  /* 字幕改在畫面外面顯示 */
  if (who === 'eng' && m.ev === 'frame') onFrame(m);
  if (who === 'eng' && m.ev === 'end') onEnd();
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error)) : p.res(m); } });
const rpc = (fr, msg) => new Promise((res, rej) => { const id = ++rid; pend.set(id, { res, rej }); fr.contentWindow.postMessage(Object.assign({ id }, msg), '*'); });
let engQ = Promise.resolve(), extPend = null;
const engCmd = (cmd, spec, extra) => { if (cmd === 'extend') { if (extPend) { extPend.spec = spec; return extPend.p; } const o = { spec }; o.p = engQ.then(() => { extPend = null; return rpc(eng, { cmd: 'extend', spec: o.spec }); }); extPend = o; engQ = o.p.catch(() => {}); return o.p; }
  extPend = null; const p = engQ.then(() => rpc(eng, Object.assign({ cmd, spec }, extra || {}))); engQ = p.catch(() => {}); return p; };
const setGate = g => { if (ready.eng) eng.contentWindow.postMessage({ cmd: 'gate', gate: g, id: 0 }, '*'); };
let chkQ = Promise.resolve(); const inspect = spec => { const p = chkQ.then(() => rpc(chk, { cmd: 'inspect', spec })); chkQ = p.catch(() => {}); return p; };
const waitReady = () => new Promise(r => { const t = setInterval(() => { if (ready.eng && ready.chk) { clearInterval(t); r(); } }, 50); });

function parseAll(t) { t = t.replace(/```\w*|```/g, ''); const b = t.lastIndexOf('}'); const re = /\{\s*"/g; let m; while ((m = re.exec(t))) { try { return JSON.parse(t.slice(m.index, b + 1)); } catch (e) {} } throw new Error('回傳的不是 JSON'); }
function scan(t) { const out = { title: '', plan: null, frames: [] }; const mt = t.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/); if (mt) try { out.title = JSON.parse('"' + mt[1] + '"'); } catch (e) {}
  const mp = t.match(/"plan"\s*:\s*(\[(?:[^\[\]"]|"(?:[^"\\]|\\.)*")*\])/); if (mp) try { out.plan = JSON.parse(mp[1]); } catch (e) {}
  const fi = t.search(/"frames"\s*:\s*\[/); if (fi < 0) return out; let i = t.indexOf('[', fi) + 1, d = 0, s = -1, ins = false, esc = false;
  for (; i < t.length; i++) { const c = t[i]; if (ins) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') ins = false; continue; }
    if (c === '"') ins = true; else if (c === '{' || c === '[') { if (d === 0 && c === '{') s = i; d++; } else if (c === '}' || c === ']') { d--; if (d === 0 && c === '}' && s >= 0) { try { out.frames.push(JSON.parse(t.slice(s, i + 1))); } catch (e) {} s = -1; } if (d < 0) break; } }
  return out; }
const toB64 = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r({ type: b.type || 'image/png', data: fr.result.split(',')[1] }); fr.readAsDataURL(b); });

/* ---------- 一堂課 ---------- */
let L = null, run = 0, prevCtx = '';
const st = () => { if (!L) { $('st').textContent = ''; return; } $('st').innerHTML = ''; L.segs.forEach((s, k) => { const e = document.createElement('span'); e.textContent = (k + 1) + '. ' + (s.tm || s.status || ''); if (L.cur === k) e.style.color = '#111'; $('st').appendChild(e); }); };
const setSeg = (k, o) => { if (L && L.segs[k]) { Object.assign(L.segs[k], o); st(); } };
const wait = t => { const w = $('wait'); if (t) { w.innerHTML = ''; w.append(t); const d = document.createElement('span'); d.className = 'dots'; d.innerHTML = '<i></i><i></i><i></i>'; w.append(d); w.classList.add('v'); } else w.classList.remove('v'); };
async function checkSpec(q, spec, effort, my) { const { rep, imgs } = await inspect(spec); if (run !== my) return spec; const images = await Promise.all((imgs || []).map(toB64));
  const txt = await claude(SBP.CP + '\n\nquestion：' + q + '\n\n分鏡 JSON：\n' + JSON.stringify(spec) + '\n\nreport.json：\n' + JSON.stringify(rep) + (images.length ? '\n\n附上每一格截圖，依序是第 0 格起。' : ''), { effort, images });
  try { const f = parseAll(txt); if (f && Array.isArray(f.frames) && f.frames.length) return f; } catch (e) {} return spec; }
function prefetch(spec, from, n) { if (!TTS.ok() || !spec) return; spec.frames.slice(from, from + n).forEach(f => { if (f && f.say && !/\{=/.test(f.say)) TTS.get(f.say); }); }

async function start(text) {
  text = String(text || '').trim(); if (!text) return;
  if (!kC()) { toast('先到右上齒輪填 Anthropic 金鑰'); openSet(); return; }
  if (!prevCtx && L && L.ask) prevCtx = ctxOf(L);
  stop(true); const my = ++run; T0 = T(); document.body.classList.add('on'); $('homeb').hidden = false; $('q').value = ''; syncSend();
  const q = prevCtx ? prevCtx + '\n學生接著問：' + text : text; prevCtx = '';
  L = { q, ask: text, my, segs: [{ status: '寫分鏡中' }], cur: 0, plan: null, s1done: false, waitStart: 0, spec: null, fi: -1, voiceFi: -1 };
  $('say').textContent = '「' + text + '」'; st(); wait('老師在想怎麼畫'); log('問：' + text);
  await waitReady(); if (run !== my) return;
  let started = false, lastN = 0, title = '';
  const play1 = async spec => { if (!started) { started = true; const ms = T() - T0; setSeg(0, { status: '播放中', tm: '第一格 ' + sec(ms) }); log('第一格出現 ' + sec(ms)); wait(''); L.spec = spec; await engCmd('play', spec, { gate: TTS.ok() ? 0 : null }); } else { L.spec = spec; await engCmd('extend', spec); } };
  try {
    let txt = '';
    for (let tryN = 0; tryN < 2; tryN++) {
      txt = await claude(SBP.AP + SBP.SEG1 + '\n\n學生的問題：\n' + q, { effort: 'low', onText: t => { if (run !== my) return; const s = scan(t); title = s.title || title;
        if (s.plan && !L.plan) { L.plan = s.plan.slice(0, 3); log('整堂課 ' + L.plan.length + ' 段'); for (let k = 1; k < L.plan.length; k++) L.segs[k] = { status: '等前一段' }; st(); kick(1); }
        if (s.frames.length > lastN) { lastN = s.frames.length; const spec = { title: title || '', frames: s.frames }; play1(spec); prefetch(spec, 0, 2); } } });
      if (run !== my) return;
      try { parseAll(txt); break; } catch (e) { if (started || tryN) throw e; log('第 1 段格式不對，重寫'); }
    }
    const spec = parseAll(txt); L.spec1 = spec; L.s1done = true; log('第 1 段寫完 ' + spec.frames.length + ' 格');
    await play1(spec); if (!L.plan) { L.plan = [spec.title || text]; }
    const fixed = await checkSpec(q, spec, 'low', my); if (run !== my) return;
    L.spec1 = fixed; if (L.cur === 0) { L.spec = fixed; await engCmd('extend', fixed); log('第 1 段檢查回來，換掉還沒播的格'); }
  } catch (err) { if (run !== my) return; log('出錯：' + err.message); toast(err.message); setSeg(0, { status: '出錯' }); wait(''); if (!started) end('出錯了：' + err.message); }
}
async function kick(k) { if (!L || !L.plan || k >= L.plan.length || L.segs[k].job) return; const my = L.my, t = T(); L.segs[k].job = true; setSeg(k, { status: '背景準備中' });
  try { const prev = []; for (let j = 0; j < k; j++) { const sp = j === 0 ? (L.spec1 || null) : L.segs[j].spec; if (sp) prev.push(...sp.frames.map(f => f.say)); } if (!prev.length) prev.push('（第 1 段：' + L.plan[0] + '）');
    let spec = null;
    for (let tryN = 0; tryN < 2 && !spec; tryN++) { try { spec = parseAll(await claude(SBP.AP + SBP.SEGK(k + 1, L.plan.length, L.plan, prev) + '\n\n學生的問題：\n' + L.q, { effort: 'high' })); if (!Array.isArray(spec.frames) || !spec.frames.length) throw new Error('沒有 frames'); } catch (e) { spec = null; if (run !== my) return; log('第 ' + (k + 1) + ' 段格式不對（' + e.message + '），重寫'); if (tryN) throw e; } }
    if (run !== my) return;
    setSeg(k, { status: '背景檢查中' }); spec = await checkSpec(L.q, spec, 'medium', my); if (run !== my) return;
    L.segs[k].spec = spec; setSeg(k, { status: '準備好（' + sec(T() - t) + '）' }); log('第 ' + (k + 1) + ' 段準備好'); prefetch(spec, 0, 2);
    if (L.waitStart && L.cur === k - 1) playSeg(k);
    kick(k + 1);
  } catch (err) { if (!L || run !== my) return; setSeg(k, { status: '出錯' }); log('第 ' + (k + 1) + ' 段出錯：' + err.message); L.segs[k].dead = true; if (L.waitStart && L.cur === k - 1) end('後面一段出錯了，可以再問一次'); } }
function playSeg(k) { const s = L.segs[k]; const w = L.waitStart ? T() - L.waitStart : 0; L.waitStart = 0; L.cur = k; L.spec = s.spec; L.fi = -1; L.voiceFi = -1; wait('');
  setSeg(k, { status: '播放中', tm: w > 50 ? '等了 ' + sec(w) : '無縫接上' }); log('播第 ' + (k + 1) + ' 段' + (w > 50 ? '（等了 ' + sec(w) + '）' : '')); engCmd('play', s.spec, { gate: TTS.ok() ? 0 : null }); }
function onEnd() { if (!L) return; if (L.cur === 0 && !L.s1done) return; const k = L.cur + 1; setSeg(L.cur, { status: '播完' });
  if (!L.plan || k >= L.plan.length) { end(); return; }
  if (L.segs[k].spec) playSeg(k); else if (L.segs[k].dead) end('後面一段出錯了，可以再問一次'); else { L.waitStart = T(); setSeg(k, { status: '等待中' }); wait('下一段馬上來'); log('等第 ' + (k + 1) + ' 段'); } }
function ctxOf(l) { const sp = l.spec || l.spec1; const fr = sp && sp.frames || []; const last = l.fi >= 0 && fr[l.fi] ? fr[l.fi].say : (fr.length ? fr[fr.length - 1].say : '');
  return '（剛才在教「' + ((sp && sp.title) || l.ask) + '」，學生原本問：' + l.ask + '；講到這句：' + last + '）'; }
function end(msg) { if (!L) return; prevCtx = ctxOf(L);
  log(msg || ('整堂課播完，共 ' + sec(T() - T0))); if (msg) toast(msg); $('stop').disabled = true; L.done = true; wait(''); }
/* 每換一格：念這格旁白，念完才讓引擎播下一格 */
function onFrame(m) { if (!L) return; L.fi = m.fi; $('say').textContent = m.say || ''; if (L.spec) prefetch(L.spec, m.fi + 1, 2);
  if (!TTS.ok()) { setGate(null); return; }
  const my = run, cur = L.cur, fi = m.fi; L.voiceFi = fi; setGate(fi); const p = TTS.get(m.say, true);
  const next = () => { if (run === my && L && L.cur === cur && L.voiceFi === fi && !L.paused) setGate(fi + 1); };
  if (!p) { next(); return; }
  const to = setTimeout(() => { log('念稿太慢，先往下'); next(); }, 9000);
  p.then(url => { clearTimeout(to); if (run !== my || !L || L.cur !== cur || L.voiceFi !== fi) return; audio.src = url; audio.onended = next; audio.onerror = () => { log('音檔壞了'); next(); }; audio.play().catch(e => { if (e.name === 'AbortError') return; log('播放失敗 ' + e.message); next(); }); })
   .catch(e => { clearTimeout(to); log('念稿失敗：' + e.message); toast(e.message); next(); }); }
function stop(silent) { run++; audio.pause(); audio.onended = null; TTS.clear(); if (ready.eng) engCmd('stop').catch(() => {}); if (L && !L.done && !silent) end('已停止'); L = null; st(); wait(''); $('stop').disabled = false; }
function pause() { if (!L || L.done) return; L.paused = true; audio.pause(); setGate(Math.max(0, L.fi)); }
function resume() { if (!L || !L.paused) return; L.paused = false; if (audio.src && !audio.ended && audio.currentTime > 0) audio.play().catch(() => setGate(L.fi + 1)); else setGate(L.fi + 1); }

/* ---------- 聽寫：ElevenLabs Scribe 即時（跟 Beta 同一套） ---------- */
const STT = (() => {
  let ws = null, ctx = null, node = null, stream = null, live = false, partial = '', onCommit = null;
  const SR = 16000;
  const f2b64 = f => { const b = new Uint8Array(f.length * 2), v = new DataView(b.buffer); for (let i = 0; i < f.length; i++) { const s = Math.max(-1, Math.min(1, f[i])); v.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); } let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  async function startMic() {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    ctx = new AudioContext(); await ctx.audioWorklet.addModule('mic.js');
    const src = ctx.createMediaStreamSource(stream); node = new AudioWorkletNode(ctx, 'tutor-mic'); src.connect(node);
    node.port.onmessage = e => { const { pcm, peak } = e.data; $('mic').style.setProperty('--lv', Math.min(1, peak * 4).toFixed(2)); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: f2b64(pcm), commit: false, sample_rate: SR })); };
  }
  async function open() {
    const r = await fetch(EL + '/v1/single-use-token/realtime_scribe', { method: 'POST', headers: { 'xi-api-key': kE() } }).catch(() => { throw new Error('連不到語音辨識服務'); });
    if (!r.ok) throw new Error(r.status === 401 ? 'ElevenLabs 金鑰無效' : '語音辨識服務錯誤 ' + r.status);
    const tok = (await r.json()).token;
    const q = new URLSearchParams({ model_id: 'scribe_v2_realtime', token: tok, audio_format: 'pcm_16000', commit_strategy: 'vad', vad_silence_threshold_secs: LS.get('tri_vad', '0.6'), language_code: 'zh' });
    const w = new WebSocket('wss://api.elevenlabs.io/v1/speech-to-text/realtime?' + q); ws = w;
    await new Promise((res, rej) => { w.onopen = res; w.onerror = () => rej(new Error('語音辨識連線失敗')); setTimeout(() => rej(new Error('語音辨識連線逾時')), 8000); });
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } const ty = m.message_type;
      if (ty === 'partial_transcript') { partial = (m.text || '').trim(); $('q').value = partial; syncSend(); }
      else if (ty === 'committed_transcript') { const t = (m.text || '').trim(); if (t.replace(/[\s\p{P}]/gu, '').length >= 2) { const cb = onCommit; close(); cb && cb(t); } }
      else if (ty && /error|exceeded|limit|throttled|invalid/.test(ty)) { toast('聽寫：' + (m.error || ty)); } };
    w.onclose = () => { if (ws === w && live) close(); };
  }
  function close() { live = false; $('mic').classList.remove('live'); const w = ws; ws = null; try { w && w.close(1000); } catch (e) {} try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) {} try { ctx && ctx.close(); } catch (e) {} stream = ctx = node = null; }
  return {
    get live() { return live; },
    async start(cb) { if (!kE()) { toast('先到右上齒輪填 ElevenLabs 金鑰'); openSet(); return false; } onCommit = cb; live = true; partial = ''; $('mic').classList.add('live');
      try { await Promise.all([startMic(), open()]); log('開始聽'); return true; } catch (e) { toast(e.message || '麥克風打不開'); log('聽寫失敗：' + (e.message || e)); close(); return false; } },
    close
  };
})();

/* ---------- 介面 ---------- */
const syncSend = () => { $('send').disabled = !$('q').value.trim(); const q = $('q'); q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 120) + 'px'; };
$('q').addEventListener('input', syncSend);
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
function submit() { const t = $('q').value.trim(); if (!t) return; if (STT.live) STT.close(); start(t); }
$('send').onclick = submit;
$('chips').querySelectorAll('button').forEach(b => b.onclick = () => start(b.textContent));
$('mic').onclick = async () => {
  if (STT.live) { STT.close(); const t = $('q').value.trim(); if (t) start(t); else resume(); return; }
  try { audio.pause(); } catch (e) {}
  pause();
  const ok = await STT.start(t => start(t)); if (!ok) resume();
};
$('stop').onclick = () => { if (STT.live) STT.close(); stop(); };
$('homeb').onclick = () => { if (STT.live) STT.close(); stop(true); prevCtx = ''; document.body.classList.remove('on'); $('homeb').hidden = true; $('say').textContent = ''; };
const setMuteIcon = () => { $('muteb').querySelector('use').setAttribute('href', muted() ? '#i-mute' : '#i-vol'); $('muteb').setAttribute('aria-label', muted() ? '取消靜音' : '靜音'); };
$('muteb').onclick = () => { LS.set('sbv_mute', muted() ? '0' : '1'); setMuteIcon(); if (muted()) { audio.pause(); if (L && !L.paused) setGate(null); } toast(muted() ? '已靜音：只看字幕，畫面照自己的速度播' : '旁白恢復（從下一格開始念）'); };
setMuteIcon();
function openSet() { $('kC').value = kC(); $('kE').value = kE(); const cur = LS.get('tri_voice', 'EXAVITQu4vr4xnSDxMaL');
  $('voice').innerHTML = Object.keys(VOICES).map(v => '<option value="' + v + '">' + VOICES[v] + '</option>').join(''); $('voice').value = VOICES[cur] ? cur : 'EXAVITQu4vr4xnSDxMaL';
  $('ttsm').value = LS.get('beta_tts', 'eleven_v4_turbo'); $('spd').value = LS.get('tri_speed', '1'); $('vad').value = LS.get('tri_vad', '0.6'); $('set').classList.add('v'); }
$('gear').onclick = openSet; $('setx').onclick = () => $('set').classList.remove('v');
$('set').onclick = e => { if (e.target === $('set')) $('set').classList.remove('v'); };
$('save').onclick = () => { LS.set('ntut_claude_key', $('kC').value.trim()); LS.set('tri_el_key', $('kE').value.trim()); LS.set('tri_voice', $('voice').value); LS.set('beta_tts', $('ttsm').value); LS.set('sbv_bad_' + $('ttsm').value, ''); LS.set('tri_speed', $('spd').value); LS.set('tri_vad', $('vad').value); $('set').classList.remove('v'); toast('已儲存'); };
$('cpy').onclick = async () => { const t = LOG.join('\n'); try { await navigator.clipboard.writeText(t); toast('紀錄已複製'); } catch (e) { toast('複製失敗'); } };
$('ver').textContent = '版本 @@VER@@';
if (!kC() || !kE()) setTimeout(() => toast('第一次用：右上齒輪填 Anthropic 和 ElevenLabs 金鑰'), 600);
window.__sbv = { start, stop, get L() { return L; }, LOG };
})();
