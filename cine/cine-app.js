/* Cine3D 測試頁：學生問 → Claude 串流寫場景 JSON → 引擎邊收邊畫 → 每段旁白念出來，畫面與聲音同步。
   金鑰只讀 localStorage（跟 Beta 同網域共用），不進 repo。 */
import { Cine, partialJSON } from './cine3d.js';
import { CINE_SYS, contextNote } from './cine-prompt.js';
import { waterIntro } from './cine-water.js';

const LS = { get(k, d = '') { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const $ = (s) => document.querySelector(s);
const now = () => performance.now();
function kC() { let k = LS.get('ntut_claude_key').trim(); if (k) return k; k = LS.get('nqt_nbrain_key').trim(); if (/^sk-ant-/.test(k)) return k;
  try { const c = JSON.parse(LS.get('nt_dev') || 'null'); if (c && c.text && /^sk-ant-/.test(c.text.key || '')) return c.text.key; } catch (e) {} return ''; }
const kE = () => LS.get('tri_el_key').trim();
const MODELS = { 'claude-sonnet-5-5': 'Sonnet 5.5（品質）', 'claude-haiku-5-5': 'Haiku 5.5（最快）', 'claude-opus-5-5': 'Opus 5.5（最強、慢）' };
const MODEL = () => { const m = LS.get('cine_model', 'claude-sonnet-5-5'); return MODELS[m] ? m : 'claude-sonnet-5-5'; };
const VOICE = () => LS.get('tri_voice', 'EXAVITQu4vr4xnSDxMaL');
const TTSM = () => LS.get('cine_tts', 'eleven_flash_v2_5');

/* 風格：12/16 收斂的 8 款（深1–4、淺1–4）。稜線不發光，只有自己會發光的東西才亮。 */
const D = (grid, o = {}) => Object.assign({ set: 'grid', bg: '#020406', setOpts: { bg: '#020406', floor: o.floor || '#05080c', mirror: o.mirror ?? 0.8, grid, gridGlow: 1, gridOpacity: o.go ?? 0.35, lineW: 0.8, cell: o.cell ?? 0.25, major: o.major ?? 4, minor: o.minor ?? 0.45, cross: o.cross ?? true, sky: ['#020406', '#0c1218'], fogNear: 3, fogFar: 18 }, exposure: 1.0, envI: 0.3, sunI: 1.8, ink: 'light', line: '#f1f3f5', bloom: { strength: 0.12, threshold: 1.6 }, dof: 0.25, lockSet: true }, o);
const L = (o = {}) => Object.assign({ set: 'grid', bg: '#ffffff', setOpts: { bg: '#ffffff', floor: o.floor || '#fbfcfe', mirror: o.mirror ?? 0.3, grid: o.grid || '#5b8fd9', gridGlow: 1, gridOpacity: o.go ?? 0.55, lineW: 0.8, cell: 0.25, major: 4, minor: 0.4, cross: true, wall: o.wall, wallColor: o.wall ? '#f7f9fc' : null, sky: o.sky || ['#ffffff', '#e6ecf4'], fogNear: 3.5, fogFar: 20, envI: 1.0, sunI: 2.6, sunColor: '#ffffff' }, exposure: 1.0, tone: 'neutral', envI: 0.9, sunI: 2.4, sunColor: '#ffffff', ink: 'dark', line: '#1b1d22', bloom: null, dof: 0.4, lockSet: true }, o);
const LOOKS = {
  a1: ['深1 D4 鏡面', D('#cfd8e3', { accent: '#f2c14e' })],
  a2: ['深2 全鏡面淡格', D('#cfd8e3', { accent: '#f2c14e', mirror: 0.95, go: 0.22, minor: 0.25, cross: false })],
  a3: ['深3 冰藍大格', D('#8fd3ff', { accent: '#ffd166', cell: 0.5 })],
  a4: ['深4 綠格', D('#5fe39a', { accent: '#f6e05e', go: 0.28 })],
  b1: ['淺1 倒影藍圖加牆', L({ accent: '#e4572e', wall: 4.5 })],
  b2: ['淺2 強倒影無牆', L({ accent: '#e4572e', mirror: 0.5, go: 0.45 })],
  b3: ['淺3 深藍藍圖', L({ accent: '#e63946', grid: '#3f7fe0', floor: '#f3f7fd', sky: ['#ffffff', '#dde7f5'], wall: 4.5 })],
  b4: ['淺4 灰格科技', L({ accent: '#0aa3a3', grid: '#7a8596', go: 0.65, wall: 4.5, sky: ['#ffffff', '#e3e6ea'] })],
};
const LOOK = () => { const k = LS.get('cine_look', 'a1'); return LOOKS[k] ? k : 'a1'; };

/* ---------- 聲音：每段旁白念出來；ElevenLabs 有逐字時間 → 關鍵詞、動作對準唸到的瞬間 ---------- */
let AC = null, GAIN = null; const ac = () => { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); GAIN = AC.createGain(); GAIN.connect(AC.destination); GAIN.gain.value = muted() ? 0 : 1; } if (AC.state === 'suspended') AC.resume(); return AC; };
const muted = () => LS.get('cine_mute') === '1';
const plain = (s) => Cine.plain(s);
async function ttsEL(b, prev, next) {
  const text = plain(b.say); if (!text.trim()) return { buf: null, dur: 0 };
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOICE())}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST',
    headers: { 'xi-api-key': kE(), 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: TTSM(), previous_text: prev || undefined, next_text: next || undefined }) });
  if (!r.ok) throw new Error('念稿錯誤 ' + r.status);
  const j = await r.json(); const bin = atob(j.audio_base64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const buf = await ac().decodeAudioData(u8.buffer);
  const al = j.alignment || j.normalized_alignment; let at = null;
  if (al && al.character_start_times_seconds) { const st = al.character_start_times_seconds, n = st.length;
    at = (i) => n === text.length ? st[i] : st[Math.min(n - 1, Math.round(i / Math.max(1, text.length) * n))]; }
  return { buf, dur: buf.duration, at };
}
function prepVoice(b, i, beats) {
  if (b._tts) return; const t0 = now();
  if (!kE()) { b._tts = 'web'; return; }
  b._tts = 'wait'; const prev = i > 0 && beats[i - 1] ? plain(beats[i - 1].say) : '';
  ttsEL(b, prev, '').then(v => { b._voice = v; b._audioDur = v.dur; if (v.at) b._at = v.at; b._tts = 'ok'; stat.tts.push(Math.round(now() - t0)); })
    .catch(e => { b._tts = 'fail'; log('念稿失敗：' + e.message); });
  setTimeout(() => { if (b._tts === 'wait') { b._tts = 'fail'; log('念稿超過 6 秒，先不念這段'); } }, 6000);
}
function speak(b) {
  if (b._tts === 'ok' && b._voice && b._voice.buf) return new Promise(res => { const s = ac().createBufferSource(); s.buffer = b._voice.buf; ac(); s.connect(GAIN); s.onended = res; s.start(); cur.src = s; });
  if (b._tts === 'web' && !muted() && 'speechSynthesis' in window && plain(b.say).trim()) return new Promise(res => { const u = new SpeechSynthesisUtterance(plain(b.say)); u.lang = 'zh-TW'; u.rate = 1.05; u.onend = res; u.onerror = res; speechSynthesis.speak(u); setTimeout(res, 20000); });
  return null;
}
const cur = { src: null };

/* ---------- Claude 串流 ---------- */
async function claude({ model, system, messages, onText, signal }) {
  const body = { model, max_tokens: 6000, stream: true, system, messages, output_config: { effort: 'low' } };
  if (/sonnet/.test(model)) body.thinking = { type: 'between_tools' }; else if (/haiku/.test(model)) body.thinking = { type: 'disabled' };
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal,
    headers: { 'x-api-key': kC(), 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) });
  if (!r.ok) { let d = ''; try { d = (await r.json()).error.message; } catch (e) {} throw new Error(r.status === 401 ? 'Anthropic 金鑰無效' : '模型錯誤 ' + r.status + ' ' + d); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', usage = {};
  const drain = () => { let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) continue;
    let j; try { j = JSON.parse(d); } catch (e) { continue; }
    if (j.type === 'message_start' && j.message) usage = j.message.usage || {};
    else if (j.type === 'content_block_delta' && j.delta && j.delta.type === 'text_delta') onText(j.delta.text);
    else if (j.type === 'message_delta' && j.usage) Object.assign(usage, j.usage);
    else if (j.type === 'error') throw new Error('串流錯誤 ' + JSON.stringify(j.error).slice(0, 160)); } };
  for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }).replace(/\r/g, ''); drain(); }
  buf += '\n\n'; drain(); return usage;
}

/* ---------- 引擎 ---------- */
const stat = { tts: [] };
const logs = [];
function log(s) { logs.push(new Date().toLocaleTimeString() + ' ' + s); if (logs.length > 200) logs.shift(); const el = $('#log'); if (el) el.textContent = logs.slice(-60).join('\n'); }
let c = null;
function makeCine() {
  c = window.cine = new Cine($('#stage'), { log, gate: (b) => !!b._tts && b._tts !== 'wait', onBeat: (b, i) => { if (i === stat.base && stat.ask && !stat.firstVoice) { stat.firstVoice = now() - stat.ask; show(); } return speak(b); } });
  const ub = () => { let top = $('#mic').getBoundingClientRect().top; const b = $('#bar'); if (getComputedStyle(b).display !== 'none') top = Math.min(top, b.getBoundingClientRect().top); c.uiBottom = innerHeight - top + 8; c.uiTop = Math.max($('#tl').getBoundingClientRect().bottom, $('#tr').getBoundingClientRect().bottom, $('#ring').getBoundingClientRect().bottom) - innerHeight * 0.03; }; ub(); addEventListener('resize', ub); window._ub = ub;
  c.setLook(LOOKS[LOOK()][1]); if (LOOKS[LOOK()][1].ink === 'dark') document.body.classList.add('light'); else document.body.classList.remove('light');
  // 還沒進 3D 前，鏡頭停在高處往下看；第一段鏡頭一動，就像從水面潛進這個世界
  c.cam.pos.set(0.2, 3.2, 1.6); c.cam.look.set(0, 0, 0); c.pause();
}

/* ---------- 一問一答 ---------- */
const hist = []; let turn = 0, busy = false, spent = 0;
function show() { const p = []; if (stat.firstObj) p.push('第一個物件 ' + (stat.firstObj / 1000).toFixed(1) + ' 秒'); if (stat.firstVoice) p.push('開口 ' + (stat.firstVoice / 1000).toFixed(1) + ' 秒'); if (stat.done) p.push('寫完 ' + (stat.done / 1000).toFixed(1) + ' 秒'); $('#stat').textContent = p.join('　'); }
async function ask(q) {
  q = String(q || '').trim(); if (!q || busy) return;
  if (!kC()) { openSettings('請先填 Anthropic 金鑰'); return; }
  busy = true; ac(); document.body.classList.add('busy'); $('#q').value = ''; $('#heard').textContent = q;
  if (!document.body.classList.contains('in3d')) dive();
  Object.assign(stat, { ask: now(), firstObj: 0, firstVoice: 0, done: 0, tts: [] }); show(); watch.base = c.issues.length; watch.tries = 0;
  if (turn > 0) { try { cur.src && cur.src.stop(); } catch (e) {} if ('speechSynthesis' in window) speechSynthesis.cancel(); c.cut(); }
  const patch = turn > 0; turn++;
  const ctx = contextNote(c); const user = (ctx ? ctx + '\n\n' : '') + '學生：' + q;
  const messages = hist.concat([{ role: 'user', content: user }]);
  let text = '', last = 0, n0 = c.objs.size;
  const base = c._beatBase || 0; stat.base = base;
  const feed = (partial) => { const spec = partialJSON(text); if (!spec) return; c.load(spec, { patch, partial });
    if (!stat.firstObj && c.objs.size > n0) { stat.firstObj = now() - stat.ask; show(); }
    const beats = Array.isArray(spec.beats) ? spec.beats : [];
    beats.forEach((b, i) => { const B = c.beats[base + i]; if (!B || typeof B.say !== 'string') return; const fin = !partial || i < beats.length - 1 || Object.keys(b).some(k => k !== 'say'); if (fin) prepVoice(B, base + i, c.beats); }); };
  try {
    const usage = await claude({ model: MODEL(), system: [{ type: 'text', text: CINE_SYS, cache_control: { type: 'ephemeral' } }], messages,
      onText: (d) => { text += d; if (now() - last > 80) { last = now(); feed(true); } } });
    feed(false); c.markFinal(); stat.done = now() - stat.ask; show();
    const pr = /haiku/.test(MODEL()) ? [0.1, 0.5] : /opus/.test(MODEL()) ? [4, 20] : [2, 10]; spent += ((usage.input_tokens || 0) * pr[0] + (usage.cache_read_input_tokens || 0) * pr[0] * 0.1 + (usage.cache_creation_input_tokens || 0) * pr[0] * 1.25 + (usage.output_tokens || 0) * pr[1]) / 1e6 * 32;
    for (const b of c.beats.slice(base)) if (b._tts === 'ok') spent += plain(b.say).length * 0.0001 * 32 * 0.5;
    $('#ring').textContent = spent.toFixed(1);
    log(`完成：${MODEL()} 輸入 ${usage.input_tokens || 0}（快取讀 ${usage.cache_read_input_tokens || 0}）輸出 ${usage.output_tokens || 0}；念稿 ${stat.tts.join('/')} ms；問題 ${c.issues.slice(-5).join('；') || '無'}`);
    hist.push({ role: 'user', content: user }, { role: 'assistant', content: text }); while (hist.length > 8) hist.splice(0, 2);
  } catch (e) { log('錯誤：' + e.message); $('#stat').textContent = e.message; }
  busy = false; document.body.classList.remove('busy');
}

/* 引擎發現問題（做不出來、找不到、物理結果跟預期不同…）就把原因回傳給模型，讓它當場修正或改口。
   每一輪最多修 2 次，避免來回燒錢。 */
const ACTIONABLE = /做不出來|找不到|沒有動|掉出畫面|靜摩擦|看板圖|式子|物理/;
const watch = { base: 0, tries: 0, timer: null, sent: new Set() };
function newIssues() { return c ? c.issues.slice(watch.base).filter(x => ACTIONABLE.test(x) && !watch.sent.has(x)) : []; }
setInterval(() => { if (busy || !c || !hist.length || watch.tries >= 2) return; const iss = newIssues(); if (!iss.length) { clearTimeout(watch.timer); watch.timer = null; return; }
  if (!watch.timer) watch.timer = setTimeout(() => { watch.timer = null; repair(); }, 1200); }, 500);
async function repair() {
  const iss = newIssues(); if (!iss.length || busy) return; iss.forEach(x => watch.sent.add(x)); watch.tries++;
  busy = true; log('回報給模型修正：' + iss.join('；'));
  const msg = '（系統回報，不是學生說的）引擎在畫剛才的場景時發現：\n- ' + iss.join('\n- ') + '\n\n請只輸出一個修正用的 JSON：{"objs":[要重寫或補上的物件（同 id 會取代舊的）],"remove":[要拿掉的 id],"beats":[只有在剛才的旁白跟實際結果不一樣時，才加一兩段簡短改口或補充，格式同前，可放 play 等動作]}。不要重講整個場景。';
  const messages = hist.concat([{ role: 'user', content: msg }]); let text = '';
  try {
    const usage = await claude({ model: MODEL(), system: [{ type: 'text', text: CINE_SYS, cache_control: { type: 'ephemeral' } }], messages, onText: (d) => { text += d; } });
    const fix = partialJSON(text);
    if (fix) { const hasBeats = Array.isArray(fix.beats) && fix.beats.length; if (hasBeats) { c.final = false; c._ended = false; c.nextSegment(); }
      const base = c._beatBase || 0; c.load(Object.assign({ scene: c.zone }, fix), { patch: true });
      if (hasBeats) { c.beats.slice(base).forEach((b, i) => prepVoice(b, base + i, c.beats)); c.markFinal(); }
      log('已修正：' + (fix.objs || []).map(o => o.id).join('、') + (hasBeats ? '（加了 ' + fix.beats.length + ' 段說明）' : '')); }
    hist.push({ role: 'user', content: msg }, { role: 'assistant', content: text || '{}' }); while (hist.length > 10) hist.splice(0, 2);
    const pr = /haiku/.test(MODEL()) ? [0.1, 0.5] : /opus/.test(MODEL()) ? [4, 20] : [2, 10]; spent += ((usage.input_tokens || 0) * pr[0] + (usage.cache_read_input_tokens || 0) * pr[0] * 0.1 + (usage.output_tokens || 0) * pr[1]) / 1e6 * 32; $('#ring').textContent = spent.toFixed(1);
  } catch (e) { log('修正失敗：' + e.message); }
  busy = false;
}

/* 第一次發問：首頁像水面一樣被打散，底下的 3D 世界浮上來（模型同時在寫，水波剛好蓋掉等待） */
function dive() {
  if (document.body.classList.contains('diving')) return;
  c.resume();
  if (/[?&]nowater=1/.test(location.search)) { document.body.classList.add('in3d'); return; }
  document.body.classList.add('diving');
  const L = LOOKS[LOOK()][1], light = L.ink === 'dark';
  waterIntro(document.body, { text: $('#hello').textContent, bg: light ? '#ffffff' : '#111214', ink: light ? '#121316' : '#ffffff', onReveal: () => document.body.classList.add('in3d') })
    .then(() => document.body.classList.remove('diving'));
}

/* ---------- 麥克風（瀏覽器內建聽寫；說完才送） ---------- */
let rec = null;
function mic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { $('#stat').textContent = '這個瀏覽器不支援語音輸入，請打字'; return; }
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'zh-TW'; rec.interimResults = true; rec.continuous = false; let fin = '';
  document.body.classList.add('listening');
  rec.onresult = (e) => { let t = ''; for (const r of e.results) { t += r[0].transcript; if (r.isFinal) fin = t; } $('#q').value = t; if (!document.body.classList.contains('in3d')) $('#heard').textContent = t; };
  rec.onend = () => { document.body.classList.remove('listening'); rec = null; const t = fin || $('#q').value; if (t.trim()) ask(t); };
  rec.onerror = () => {}; rec.start();
}

/* ---------- 設定 ---------- */
function openSettings(msg) {
  $('#kC').value = LS.get('ntut_claude_key') || kC(); $('#kE').value = kE();
  $('#model').innerHTML = Object.entries(MODELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join(''); $('#model').value = MODEL();
  $('#look').innerHTML = Object.entries(LOOKS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join(''); $('#look').value = LOOK();
  $('#tts').value = TTSM(); $('#smsg').textContent = msg || ''; $('#set').classList.add('on');
}
function saveSettings() {
  LS.set('ntut_claude_key', $('#kC').value.trim()); LS.set('tri_el_key', $('#kE').value.trim()); LS.set('cine_model', $('#model').value); LS.set('cine_tts', $('#tts').value);
  const lk = $('#look').value; const changed = lk !== LOOK(); LS.set('cine_look', lk); $('#set').classList.remove('on'); if (changed) location.reload();
}

addEventListener('DOMContentLoaded', () => {
  makeCine();
  $('#go').onclick = () => ask($('#q').value); $('#q').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) ask($('#q').value); };
  $('#mic').onclick = mic; $('#gear').onclick = () => { $('#set').classList.contains('on') ? $('#set').classList.remove('on') : openSettings(); }; $('#save').onclick = saveSettings; $('#close').onclick = () => $('#set').classList.remove('on');
  $('#logbtn').onclick = () => { $('#set').classList.remove('on'); $('#logp').classList.add('on'); }; $('#logx').onclick = () => $('#logp').classList.remove('on'); $('#copy').onclick = () => navigator.clipboard && navigator.clipboard.writeText(logs.join('\n'));
  const toast = (t) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 1600); };
  document.querySelectorAll('[data-na]').forEach(b => b.onclick = () => toast('3D 測試版只做「學習」的動畫，這個按鈕先不動作'));
  const setMute = () => { $('#mute').classList.toggle('on', muted()); if (GAIN) GAIN.gain.value = muted() ? 0 : 1; }; setMute();
  $('#mute').onclick = () => { LS.set('cine_mute', muted() ? '0' : '1'); setMute(); if (muted() && 'speechSynthesis' in window) speechSynthesis.cancel(); toast(muted() ? '靜音：只看字幕' : '開聲音'); };
  const setChat = () => { const on = LS.get('cine_chat') === '1'; document.body.classList.toggle('typing', on); $('#chat').classList.toggle('on', on); window._ub && window._ub(); }; setChat();
  $('#chat').onclick = () => { LS.set('cine_chat', LS.get('cine_chat') === '1' ? '0' : '1'); setChat(); if (LS.get('cine_chat') === '1') $('#q').focus(); };
  const q = new URLSearchParams(location.search).get('q'); if (q) ask(q);
});
window.cineAsk = ask;
