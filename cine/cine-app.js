/* Cine3D 測試頁：學生問 → Claude 串流寫場景 JSON → 引擎邊收邊畫 → 每段旁白念出來，畫面與聲音同步。
   金鑰只讀 localStorage（跟 Beta 同網域共用），不進 repo。 */
import { Cine, partialJSON } from './cine3d.js';
import { CINE_SYS, contextNote } from './cine-prompt.js';
import { iconSheet } from './cine-board.js';
import { waterIntro, waterTopic } from './cine-water.js';
import { warmLib } from './cine-lib.js';
import { speakZH } from './cine-speak.js';
import { T2S_PAIRS } from './cine-t2s.js';

const LS = { get(k, d = '') { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const $ = (s) => document.querySelector(s);
const now = () => performance.now();
function kC() { let k = LS.get('ntut_claude_key').trim(); if (k) return k; k = LS.get('nqt_nbrain_key').trim(); if (/^sk-ant-/.test(k)) return k;
  try { const c = JSON.parse(LS.get('nt_dev') || 'null'); if (c && c.text && /^sk-ant-/.test(c.text.key || '')) return c.text.key; } catch (e) {} return ''; }
const kE = () => LS.get('tri_el_key').trim();
const MODELS = { auto: '自動（Haiku 先寫，太難或檢查不過改 Sonnet）', 'claude-haiku-5-5': '只用 Haiku 5.5（最省）', 'claude-sonnet-5-5': '只用 Sonnet 5.5（品質）', 'claude-opus-5-5': '只用 Opus 5.5（最強、貴）' };
const MODEL = () => { const m = LS.get('cine_model3', 'claude-sonnet-5-5'); return MODELS[m] ? m : 'claude-sonnet-5-5'; };   // 12/16 Richard：先全部用 Sonnet 畫，成本之後再壓
const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-5';
/* Haiku 先寫：它自己判斷沒把握（多步推導、精確數值、複雜物理配置）就只回 {"hard":1}，改由 Sonnet 寫 */
const HARD_NOTE = '\n\n（快速模式）如果這題需要多步推導、精確計算或複雜的物理配置，你沒把握畫對講對，就只輸出 {"hard":1}，交給更強的模型；否則照常輸出。';
/* 用量表：每一輪實際的 token 與費用都記下來（設定裡的紀錄看得到，window.cineUsage 可讀） */
const PRICE = (m) => /haiku/.test(m) ? [0.1, 0.5] : /opus/.test(m) ? [4, 20] : [2, 10];
const meter = window.cineUsage = { t0: 0, calls: [], in: 0, cacheR: 0, cacheW: 0, out: 0, usd: 0, ttsChars: 0 };
function bill(model, u, why) {
  const p = PRICE(model), i = u.input_tokens || 0, r = u.cache_read_input_tokens || 0, w = u.cache_creation_input_tokens || 0, o = u.output_tokens || 0;
  const usd = (i * p[0] + r * p[0] * 0.1 + w * p[0] * 1.25 + o * p[1]) / 1e6;
  if (!meter.t0) meter.t0 = Date.now();
  Object.assign(meter, { in: meter.in + i, cacheR: meter.cacheR + r, cacheW: meter.cacheW + w, out: meter.out + o, usd: meter.usd + usd });
  meter.calls.push({ model: model.replace('claude-', ''), why, in: i, cacheR: r, cacheW: w, out: o, usd: +usd.toFixed(5) });
  log(`用量 ${why}：${model.replace('claude-', '')} 輸入 ${i}＋快取讀 ${r}＋快取寫 ${w}，輸出 ${o}，US$${usd.toFixed(4)}（累計 US$${meter.usd.toFixed(3)}${(() => { const h = (Date.now() - meter.t0) / 36e5; return h > 0.03 ? '，照這速度每小時約 NT$' + ((meter.usd + meter.ttsChars * TTS_USD) * 32 / h).toFixed(0) : ''; })()}）`);
  ring(); return usd;
}
const TTS_USD = 0.00005; // ElevenLabs Flash 約每字（估）
function ring() { spent = (meter.usd + meter.ttsChars * TTS_USD) * 32; const el = $('#ring'); if (el) el.textContent = spent.toFixed(1); }
const VOICE = () => LS.get('tri_voice', 'EXAVITQu4vr4xnSDxMaL');
/* 念稿模型：預設 v4 Turbo（ElevenLabs 最新、延遲跟 Flash 一樣約 0.1 秒）；舊設定鍵 cine_tts 存的是 Flash，所以換新鍵 */
const TTS_MODELS = { eleven_v4_turbo: 'v4 Turbo（新、快、準）', eleven_v4: 'v4（最準，較慢）', eleven_flash_v2_5: 'Flash v2.5（舊・最快）', eleven_multilingual_v2: 'Multilingual v2（舊・自然）' };
const TTSM = () => { const m = LS.get('cine_tts2', 'eleven_v4_turbo'); return TTS_MODELS[m] ? m : 'eleven_v4_turbo'; };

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
let AC = null, GAIN = null; const ac = () => { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); GAIN = AC.createGain(); GAIN.connect(AC.destination); GAIN.gain.value = muted() ? 0 : 1; } if (AC.state === 'suspended' && !held) AC.resume(); return AC; };
const muted = () => LS.get('cine_mute') === '1';
const plain = (s) => Cine.plain(s);
/* 念稿用的字：數字、單位、符號改成中文念法（cine-speak.js），再轉簡體（LS tri_simp=0 可關，跟 Beta 共用）。
   map 記原字第幾個 → 念稿字第幾個，關鍵詞變色、動作才對得準。 */
const T2S = (() => { const m = new Map(), a = Array.from(T2S_PAIRS); for (let i = 0; i + 1 < a.length; i += 2) m.set(a[i], a[i + 1]); return m; })();
function toSpeech(say) { const r = speakZH(plain(say)); if (LS.get('tri_simp', '1') === '1') r.text = Array.from(r.text, ch => T2S.get(ch) || ch).join(''); return r; }
/* 念稿請求：先用選的模型＋指定中文；不能用（例如方案不支援、模型不接受 language_code）就依序退回，記住能用的那組 */
let ttsWorks = null;
async function ttsPost(body) {
  const want = TTSM(), tries = [];
  const add = (model_id, lang) => { if (!tries.some(t => t.model_id === model_id && t.lang === lang)) tries.push({ model_id, lang }); };
  if (ttsWorks && ttsWorks.want === want) add(ttsWorks.model_id, ttsWorks.lang);
  add(want, true); add(want, false); add('eleven_flash_v2_5', true); add('eleven_flash_v2_5', false);
  let last = '';
  for (const t of tries) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOICE())}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST',
      headers: { 'xi-api-key': kE(), 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({}, body, { model_id: t.model_id }, t.lang ? { language_code: 'zh' } : {})) });
    if (r.ok) { if (!ttsWorks || ttsWorks.model_id !== t.model_id || ttsWorks.lang !== t.lang) { if (t.model_id !== want || !t.lang) log(`念稿：${want}${t.lang ? '' : '（不指定中文）'} 不能用（${last}），改用 ${t.model_id}${t.lang ? '＋指定中文' : ''}`); ttsWorks = { want, model_id: t.model_id, lang: t.lang }; } return r; }
    let d = ''; try { d = JSON.stringify((await r.json()).detail || '').slice(0, 160); } catch (e) {}
    last = r.status + ' ' + d;
    if (r.status === 401 || r.status === 429 || r.status >= 500) break; }
  throw new Error('念稿錯誤 ' + last); }
async function ttsEL(b, prev, next) {
  const sp = toSpeech(b.say), text = sp.text; if (!text.trim()) return { buf: null, dur: 0 };
  const r = await ttsPost({ text, previous_text: prev || undefined, next_text: next || undefined });
  const j = await r.json(); const bin = atob(j.audio_base64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const buf = await ac().decodeAudioData(u8.buffer);
  const al = j.alignment || j.normalized_alignment; let at = null;
  if (al && al.character_start_times_seconds) { const st = al.character_start_times_seconds, n = st.length;
    at = (i) => { const k = sp.map[Math.max(0, Math.min(sp.map.length - 1, i))] ?? i; return n === text.length ? st[Math.min(n - 1, k)] : st[Math.min(n - 1, Math.round(k / Math.max(1, text.length) * n))]; }; }
  return { buf, dur: buf.duration, at };
}
/* 念稿排隊：ElevenLabs 方案有「同時連線數」上限，一次全送會被拒絕（429）。照段落順序最多同時 2 個；
   被拒絕或伺服器忙就稍等重試；真的念不出來改用瀏覽器朗讀，不會只有字沒有聲音。 */
const ttsQ = []; let ttsRun = 0;
function pumpTTS() { while (ttsRun < 2 && ttsQ.length) { const job = ttsQ.shift(); ttsRun++; job().catch(() => {}).finally(() => { ttsRun--; pumpTTS(); }); } }
function prepVoice(b, i, beats) {
  if (b._tts) return;
  if (!kE()) { b._tts = 'web'; return; }
  b._tts = 'wait'; b._turn = turn; const prev = i > 0 && beats[i - 1] ? toSpeech(beats[i - 1].say).text : '';
  const nb = beats[i + 1], next = nb && typeof nb.say === 'string' ? toSpeech(nb.say).text : '';
  ttsQ.push(async () => { const t0 = now();
    for (let k = 0; ; k++) {
      if (b._tts !== 'wait' || b._turn !== turn) return;
      try { const v = await ttsEL(b, prev, next); if (b._tts !== 'wait') return; b._voice = v; b._audioDur = v.dur; if (v.at) b._at = v.at; b._tts = 'ok'; stat.tts.push(Math.round(now() - t0)); return; }
      catch (e) { const busyErr = /429|5\d\d|Failed to fetch|network/i.test(e.message);
        if (busyErr && k < 3) { await new Promise(r => setTimeout(r, 350 * (k + 1))); continue; }
        if (b._tts === 'wait') { b._tts = 'web'; log('念稿失敗，這段改用瀏覽器朗讀：' + e.message.slice(0, 90)); } return; } } });
  pumpTTS();
  setTimeout(() => { if (b._tts === 'wait') { b._tts = 'web'; log('念稿超過 8 秒，這段改用瀏覽器朗讀'); } }, 8000);
}
function speak(b) {
  said.push(plain(b.say)); if (said.length > 4) said.shift();
  if (b._tts === 'ok' && b._voice && b._voice.buf) return new Promise(res => { const s = ac().createBufferSource(); s.buffer = b._voice.buf; ac(); s.connect(GAIN); s.onended = () => { lastTalk = now(); if (cur.src === s) cur.src = null; res(); }; s.start(); cur.src = s; });
  if (b._tts === 'web' && !muted() && 'speechSynthesis' in window && plain(b.say).trim()) return new Promise(res => { const u = new SpeechSynthesisUtterance(speakZH(plain(b.say)).text); u.lang = 'zh-TW'; u.rate = 1.05; u.onend = () => { lastTalk = now(); res(); }; u.onerror = res; speechSynthesis.speak(u); setTimeout(res, 20000); });
  return null;
}
const cur = { src: null };

/* ---------- Claude 串流 ---------- */
async function claude({ model, system, messages, onText, signal, tools, onTool, onRound }) {
  // 有工具（查物件說明書）時：模型先呼叫工具 → 這裡執行、把結果接回去 → 模型繼續寫。只給查一輪（每多一輪就多等一次模型，約 5 秒）：查完的結果後面直接請它寫，再查就回「已經查過」
  messages = messages.slice(); const total = {};
  for (let round = 0; round < 3; round++) {
    const r = await claudeOnce({ model, system, messages, onText, signal, tools: round < 2 ? tools : undefined });
    for (const [k, v] of Object.entries(r.usage)) if (typeof v === 'number') total[k] = (total[k] || 0) + v;
    const calls = r.blocks.filter(b => b.type === 'tool_use');
    if (r.stop !== 'tool_use' || !calls.length || !onTool) break;
    messages.push({ role: 'assistant', content: r.blocks }); if (onRound) onRound();
    const results = []; for (const c of calls) { let content; try { content = round >= 1 ? [{ type: 'text', text: '說明書只能查一次，已經查過了。請直接輸出場景 JSON（沒查到的用基本形狀自己做）。' }] : await onTool(c.name, c.input || {}); if (round === 0) content = content.concat([{ type: 'text', text: '（查好了，接著直接輸出完整的場景 JSON，不要再查。）' }]); } catch (e) { content = [{ type: 'text', text: '查詢失敗：' + e.message }]; } results.push({ type: 'tool_result', tool_use_id: c.id, content }); }
    messages.push({ role: 'user', content: results });
  }
  return total;
}
async function claudeOnce({ model, system, messages, onText, signal, tools }) {
  // 頂層 cache_control：對話歷史自動快取，下一輪只付新訊息的錢
  const body = { model, max_tokens: 6000, stream: true, system, messages, output_config: { effort: 'low' }, cache_control: { type: 'ephemeral' } };
  if (tools) body.tools = tools;
  if (/sonnet/.test(model)) body.thinking = { type: 'between_tools' }; else if (/haiku/.test(model)) body.thinking = { type: 'disabled' };
  const go = () => fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal,
    headers: { 'x-api-key': kC(), 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) });
  let r = await go();
  if (r.status === 400 && body.cache_control) { let d = ''; try { d = (await r.clone().json()).error.message; } catch (e) {} if (/cache_control/.test(d)) { delete body.cache_control; r = await go(); } }
  if (!r.ok) { let d = ''; try { d = (await r.json()).error.message; } catch (e) {} throw new Error(r.status === 401 ? 'Anthropic 金鑰無效' : '模型錯誤 ' + r.status + ' ' + d); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', usage = {}, stop = null; const blocks = [];
  const drain = () => { let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) continue;
    let j; try { j = JSON.parse(d); } catch (e) { continue; }
    if (j.type === 'message_start' && j.message) usage = Object.assign({}, j.message.usage || {});
    else if (j.type === 'content_block_start') { const cb = Object.assign({}, j.content_block); if (cb.type === 'tool_use') { cb._json = ''; } blocks[j.index] = cb; }
    else if (j.type === 'content_block_delta' && j.delta) { const cb = blocks[j.index] || (blocks[j.index] = { type: 'text', text: '' }); const dl = j.delta;
      if (dl.type === 'text_delta') { cb.text = (cb.text || '') + dl.text; onText(dl.text); }
      else if (dl.type === 'input_json_delta') cb._json += dl.partial_json || '';
      else if (dl.type === 'thinking_delta') cb.thinking = (cb.thinking || '') + dl.thinking;
      else if (dl.type === 'signature_delta') cb.signature = (cb.signature || '') + dl.signature; }
    else if (j.type === 'content_block_stop') { const cb = blocks[j.index]; if (cb && cb.type === 'tool_use') { try { cb.input = cb._json ? JSON.parse(cb._json) : {}; } catch (e) { cb.input = {}; } delete cb._json; } }
    else if (j.type === 'message_delta') { if (j.usage) Object.assign(usage, j.usage); if (j.delta && j.delta.stop_reason) stop = j.delta.stop_reason; }
    else if (j.type === 'error') throw new Error('串流錯誤 ' + JSON.stringify(j.error).slice(0, 160)); } };
  for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }).replace(/\r/g, ''); drain(); }
  buf += '\n\n'; drain(); return { usage, stop, blocks: blocks.filter(Boolean) };
}

/* 物件說明書工具：模型寫場景前先查它要用的素材與圖示——真的載入、量尺寸、找部位、拍縮圖，看清楚再擺 */
const TOOLS = [{ name: 'look_up', description: '查素材庫物件的說明書（只能查一次，之後就要直接寫場景；每查一次學生要多等約 5 秒）。只有素材庫的模型（不在系統說明最後「內建物件說明書」裡的）要接線、指名部位、或擺放方向很重要時才查，把這些素材一次全部列上：回傳實際找到的是哪一個、真實尺寸、預設朝向、可指名的部位與位置、縮圖。內建物件（電阻、電池、電晶體、LED、燒杯、星球…）的尺寸和部位已經寫在說明書裡，就算要接線也不用查；基本形狀、看板圖示、電路符號也都不用查，直接寫。',
  input_schema: { type: 'object', properties: { objects: { type: 'array', items: { type: 'object', properties: { find: { type: 'string', description: '英文具體描述，之後場景裡寫一樣的 find' }, h: { type: 'number', description: '打算用的高度（公尺），不寫用真實大小' }, params: { type: 'object', description: '內建物件參數，例如 {"formula":"H2O"}' } }, required: ['find'] } }, icons: { type: 'array', items: { type: 'string' } } } } }];
/* 查過的說明書記下來（重點：找到哪個、尺寸、長軸、部位名稱），之後每輪附在問題前面，模型不用再查一次 */
const sheetMem = new Map();
function memNote() { if (!sheetMem.size) return ''; return '之前查過的說明書（直接用，不用再查；位置單位公分、相對底部中心）：\n' + [...sheetMem.values()].slice(-16).join('\n'); }
function remember(r) { if (!r || !r.find || r.error || r.found === false) return; const parts = r.parts ? Object.entries(r.parts).map(([k, v]) => k + JSON.stringify(v)).slice(0, 10).join(' ') : ''; sheetMem.delete(r.find.toLowerCase()); sheetMem.set(r.find.toLowerCase(), '- find "' + r.find + '" → ' + (r.name || r.id || '') + '，尺寸 ' + JSON.stringify(r.size_cm || '') + '，長軸 ' + (r.long_axis || '') + (parts ? '，部位 ' + parts : '') + (r.note ? '，' + r.note : '')); }
async function lookUp(name, input) {
  if (name !== 'look_up') return [{ type: 'text', text: '沒有這個工具' }];
  let objs = (Array.isArray(input.objects) ? input.objects : []).slice(0, 12), icons = (Array.isArray(input.icons) ? input.icons : []).slice(0, 12);
  const known = objs.filter(o => o && o.find && sheetMem.has(String(o.find).toLowerCase()) && !o.params); objs = objs.filter(o => !known.includes(o));
  const t0 = now(); const [S3, S2] = await Promise.all([Promise.all(objs.map(o => c.inspect(o.find, Object.assign({}, o.params || {}, o.h ? { h: o.h } : {})).catch(e => ({ find: o.find, error: e.message })))), Promise.all(icons.map(q => iconSheet(q).catch(e => ({ find: q, error: e.message }))))]);
  const out = [{ type: 'text', text: '說明書（尺寸與部位位置單位：公分，位置相對物件底部中心；x 右、y 上、z 朝前（朝鏡頭）。縮圖都從前方偏右上看。部位可在 look、label、arrow、wire through、move to 等地方寫成 "物件id.部位"）' }];
  for (const o of known) out.push({ type: 'text', text: '（之前查過）' + sheetMem.get(String(o.find).toLowerCase()) });
  for (const r of S3) { remember(r); const { img, ...rest } = r; out.push({ type: 'text', text: JSON.stringify(rest) }); if (img) out.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.split(',')[1] } }); }
  for (const r of S2) { const { img, ...rest } = r; out.push({ type: 'text', text: '圖示 ' + JSON.stringify(rest) }); if (img) out.push({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: img.split(',')[1] } }); }
  log('查說明書：' + (objs.map(o => o.find).concat(icons).join('、') || '（都查過了）') + (known.length ? '；沿用 ' + known.length + ' 份' : '') + '（' + ((now() - t0) / 1000).toFixed(1) + ' 秒）');
  return out;
}

/* ---------- 引擎 ---------- */
const stat = { tts: [] };
/* 模型的原始輸出存起來（設定→紀錄→複製會一起帶），出錯時分得出是模型寫錯、還是引擎做錯 */
const raws = window.cineRaw = [];
function raw(kind, text) { raws.push(new Date().toLocaleTimeString() + ' ' + kind + '：\n' + text); if (raws.length > 6) raws.shift(); }
const logs = [];
function log(s) { logs.push(new Date().toLocaleTimeString() + ' ' + s); if (logs.length > 200) logs.shift(); const el = $('#log'); if (el) el.textContent = logs.slice(-60).join('\n'); }
let c = null;
function makeCine() {
  c = window.cine = new Cine($('#stage'), { log, onBeatDone: beatDone, onEnd: () => setTimeout(lookCheck, 600), gate: (b) => !topicHold && !!b._tts && b._tts !== 'wait', onBeat: (b, i) => { if (i === stat.base && stat.ask && !stat.firstVoice) { stat.firstVoice = now() - stat.ask; show(); } return speak(b); } });
  const ub = () => { let top = $('#mic').getBoundingClientRect().top; const b = $('#bar'); if (getComputedStyle(b).display !== 'none') top = Math.min(top, b.getBoundingClientRect().top); c.uiBottom = innerHeight - top + 8; const rg = $('#ring').getBoundingClientRect(); c.uiTop = Math.max($('#tl').getBoundingClientRect().bottom, $('#tr').getBoundingClientRect().bottom, rg.left < innerWidth * 0.94 ? rg.bottom : 0) - innerHeight * 0.03; /* 右上角的用量圈若在左右留邊（6%）外面，不用讓整個畫面往下 */ }; ub(); addEventListener('resize', ub); window._ub = ub;
  c.setLook(LOOKS[LOOK()][1]); if (LOOKS[LOOK()][1].ink === 'dark') document.body.classList.add('light'); else document.body.classList.remove('light');
  // 還沒進 3D 前，鏡頭停在高處往下看；第一段鏡頭一動，就像從水面潛進這個世界
  c.cam.pos.set(3, 48, 30); c.cam.look.set(0, 0, -1.5); c.pause();
}

/* 歷史只留「講了什麼」：場景現況每輪由 contextNote 精簡送一次，不再重送整份舊 JSON（同場景只送變化） */
function compact(text) {
  const j = partialJSON(text); if (!j) return '{}';
  const o = {}; for (const k of ['topic', 'scene', 'plan', 'note', 'remove']) if (j[k] != null) o[k] = j[k];
  const ids = (a) => (Array.isArray(a) ? a : []).map(x => x && x.id).filter(Boolean);
  const objs = ids(j.objs); (j.beats || []).forEach(b => objs.push(...ids(b && b.objs))); if (objs.length) o.objs = objs;
  if (Array.isArray(j.beats)) o.beats = j.beats.map(b => ({ say: b && b.say }));
  return JSON.stringify(o);
}

/* ---------- 一問一答 ---------- */
const hist = []; let turn = 0, busy = false, spent = 0, pendingQ = '', abortC = null, curTopic = '', topicHold = false, topicSeen = false;
function show() { const p = []; if (stat.firstObj) p.push('第一個物件 ' + (stat.firstObj / 1000).toFixed(1) + ' 秒'); if (stat.firstVoice) p.push('開口 ' + (stat.firstVoice / 1000).toFixed(1) + ' 秒'); if (stat.done) p.push('寫完 ' + (stat.done / 1000).toFixed(1) + ' 秒'); $('#stat').textContent = p.join('　'); }
async function ask(q) {
  q = String(q || '').trim(); if (!q) return;
  if (busy) { pendingQ = q; if (abortC) abortC.abort(); return; }   // 插話：停掉還在寫的這一輪，寫完（或停掉）就接著問新的
  if (!kC()) { openSettings('請先填 Anthropic 金鑰'); return; }
  busy = true; ac(); document.body.classList.add('busy'); $('#q').value = ''; $('#heard').textContent = q;
  if (!document.body.classList.contains('in3d')) dive();
  Object.assign(stat, { ask: now(), firstObj: 0, firstVoice: 0, done: 0, tts: [] }); show(); watch.base = c.issues.length; watch.tries = 0;
  abortC = new AbortController(); const signal = abortC.signal;
  if (turn > 0) { try { cur.src && cur.src.stop(); } catch (e) {} cur.src = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); c.cut(); }
  const patch = turn > 0; turn++; look.shots = []; look.want = false; look.turn = turn;
  ttsQ.length = 0;
  const ctx = [contextNote(c), memNote()].filter(Boolean).join('\n\n'); const user = (ctx ? ctx + '\n\n' : '') + '學生：' + q;
  const messages = hist.concat([{ role: 'user', content: user }]);
  let text = '', last = 0, n0 = c.objs.size;
  const base = c._beatBase || 0; stat.base = base;
  topicSeen = false;
  const feed = (partial) => { if (!topicSeen) checkTopic(text); const spec = partialJSON(text); if (!spec) return; c.load(spec, { patch, partial });
    if (!stat.firstObj && c.objs.size > n0) { stat.firstObj = now() - stat.ask; show(); }
    const beats = Array.isArray(spec.beats) ? spec.beats : [];
    beats.forEach((b, i) => { const B = c.beats[base + i]; if (!B || typeof B.say !== 'string') return; const fin = !partial || i < beats.length - 1 || Object.keys(b).some(k => k !== 'say'); if (fin) prepVoice(B, base + i, c.beats); }); };
  const sys = [{ type: 'text', text: CINE_SYS, cache_control: { type: 'ephemeral' } }];
  const run = (model) => { text = ''; last = 0;
    const msgs = model === HAIKU && MODEL() === 'auto' ? hist.concat([{ role: 'user', content: user + HARD_NOTE }]) : messages;
    return claude({ model, system: sys, messages: msgs, signal, tools: TOOLS, onTool: lookUp, onRound: () => { text = ''; }, onText: (d) => { text += d; if (!/"(objs|beats|scene)"/.test(text)) return; if (now() - last > 80) { last = now(); feed(true); } } }); };
  try {
    let model = MODEL() === 'auto' ? HAIKU : MODEL();
    let usage = await run(model); bill(model, usage, '寫場景');
    const got = partialJSON(text);
    // Haiku 說太難，或寫出來的東西連段落都沒有 → 換 Sonnet 重寫
    if (model === HAIKU && MODEL() === 'auto' && (!got || got.hard || !Array.isArray(got.beats) || !got.beats.length)) {
      log(got && got.hard ? 'Haiku 判斷這題太難，改由 Sonnet 寫' : 'Haiku 沒寫出可用的場景，改由 Sonnet 寫');
      model = SONNET; usage = await run(model); bill(model, usage, '寫場景（升級）');
    }
    watch.model = model; raw('寫場景', text);
    feed(false); c.markFinal(); stat.done = now() - stat.ask; show();
    for (const b of c.beats.slice(base)) if (b._tts === 'ok') meter.ttsChars += plain(b.say).length; ring();
    log(`完成：${model} 念稿 ${stat.tts.join('/')} ms；問題 ${c.issues.slice(-5).join('；') || '無'}`);
    hist.push({ role: 'user', content: '學生：' + q }, { role: 'assistant', content: compact(text) }); while (hist.length > 8) hist.splice(0, 2);
    const got2 = partialJSON(text); look.want = !!(got2 && (Array.isArray(got2.objs) && got2.objs.length || (got2.beats || []).some(b => b && Array.isArray(b.objs) && b.objs.length)));   // 有搭東西才檢查：播完最後一段時把每段畫面一起給模型看
  } catch (e) { if (signal.aborted) log('學生插話，停掉這一輪'); else { log('錯誤：' + e.message); $('#stat').textContent = e.message; } }
  busy = false; abortC = null; document.body.classList.remove('busy');
  if (pendingQ) { const p = pendingQ; pendingQ = ''; ask(p); }
}

/* 引擎發現問題（做不出來、找不到、物理結果跟預期不同…）就把原因回傳給模型，讓它當場修正或改口。
   每一輪最多修 2 次，避免來回燒錢。 */
const ACTIONABLE = /做不出來|會穿過|重疊|陷進|短路|斷路|回路|找不到|沒有導線|沒有接線|打架|放不下|懸空|沒有動|掉出畫面|靜摩擦|看板圖|式子|物理|沒有寫 shape|是動作|沒有 nets|部位|接點|看不懂/;
const watch = { base: 0, tries: 0, timer: null, sent: new Set() };
/* 引擎已經自己放好的（東西少寫了高度，被放到下面那個東西的頂面上）不用再麻煩模型重寫整個場景 */
const SETTLED = /已自動疊到上面|已放到它上面/;
function newIssues() { return c ? c.issues.slice(watch.base).filter(x => ACTIONABLE.test(x) && !SETTLED.test(x) && !watch.sent.has(x)) : []; }
setInterval(() => { if (busy || !c || !hist.length || watch.tries >= 2) return; const iss = newIssues(); if (!iss.length) { clearTimeout(watch.timer); watch.timer = null; return; }
  if (!watch.timer) watch.timer = setTimeout(() => { watch.timer = null; repair(); }, 1200); }, 500);
/* 模型看得到畫面：每個新場景搭好、素材載完之後截一張全景小圖給模型，對照自己的重點與旁白找出畫錯的地方（不分科目） */
/* 模型看得到畫面：每一段播完的那一刻，拍下學生實際看到的畫面（3D＋標籤＋字幕）；整輪播完後把每段畫面排成一張對照表，
   連同每段旁白一起給模型檢查。為什麼逐段：物件是一段一段搭進來的，只拍某一刻會把「還沒出現」或「後面才移除」的東西誤判成畫錯。 */
const LOOK_MSG = '（系統，不是學生說的）上圖是剛才每一段播完那一刻學生實際看到的畫面（左上角是段號），下面列出每段的旁白。逐段對照：旁白講到的東西畫面上有沒有、方向位置大小對不對、該接上的有沒有接上、有沒有擋住重疊、標籤指的是不是對的東西、字看不看得清楚。全部相符只回 {"ok":1}。有錯就只輸出修正 JSON：{"objs":[只放錯的或缺的物件，同 id 取代舊的],"remove":[要拿掉的 id],"beats":[一兩段簡短補充，用新畫面把剛才講錯或沒演到的地方演一次]}。修正後的物件會立刻出現（不要寫 hide），對的不要重寫。方向寫 axis、位置用關係（"id.部位"、beside、on）。';
const look = { shots: [], want: false, turn: 0, done: 0 };
function beatDone(b, i) { if (!look.want || look.done === look.turn || LS.get('cine_look_check') === '0' || look.shots.length >= 8 || typeof b.say !== 'string') return;
  const cv = c.viewShot(384); if (cv) look.shots.push({ i: look.shots.length + 1, say: plain(b.say), cv }); }
function lookSheet() {
  const S = look.shots; if (!S.length) return null; const w = S[0].cv.width, h = S[0].cv.height, cols = S.length > 1 ? 2 : 1, rows = Math.ceil(S.length / cols);
  const cv = document.createElement('canvas'); cv.width = w * cols; cv.height = h * rows; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  S.forEach((s, k) => { const x = (k % cols) * w, y = Math.floor(k / cols) * h; g.drawImage(s.cv, x, y); g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x, y, 34, 26); g.fillStyle = '#ffd34d'; g.font = 'bold 18px sans-serif'; g.fillText(String(s.i), x + 10, y + 19); g.strokeStyle = '#555'; g.strokeRect(x + .5, y + .5, w - 1, h - 1); });
  return { img: cv.toDataURL('image/jpeg', 0.75), says: S.map(s => s.i + '. ' + s.say).join('\n') };
}
function lookCheck() {
  if (!c || !look.want || look.done === look.turn || LS.get('cine_look_check') === '0') return; const t0 = turn; const sh = lookSheet(); if (!sh) return; look.done = look.turn;
  const go = () => { if (turn !== t0) return; if (busy) return setTimeout(go, 800); repair(sh); }; go();
}
async function repair(look) {
  const iss = look ? [] : newIssues(); if ((!look && !iss.length) || busy) return; iss.forEach(x => watch.sent.add(x)); if (!look) watch.tries++;
  busy = true; abortC = new AbortController(); const signal = abortC.signal; if (iss.length) log('回報給模型修正：' + iss.join('；'));
  const msg = '（系統回報，不是學生說的）引擎在畫剛才的場景時發現：\n- ' + iss.join('\n- ') + '\n\n請只輸出一個修正用的 JSON：{"objs":[要重寫或補上的物件（同 id 只寫要改的欄位，其他照舊；要拿掉某個欄位寫 null）],"remove":[要拿掉的 id],"beats":[只有在剛才的旁白跟實際結果不一樣時，才加一兩段簡短改口或補充，格式同前，可放 play 等動作]}。不要重講整個場景。';
  const content = look ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: look.img.split(',')[1] } }, { type: 'text', text: [contextNote(c), memNote(), LOOK_MSG, '每段旁白：\n' + look.says].filter(Boolean).join('\n\n') }] : [memNote(), msg].filter(Boolean).join('\n\n');
  if (look) log('把每段畫面（' + look.says.split('\n').length + ' 張）給模型檢查跟旁白合不合');
  const messages = hist.concat([{ role: 'user', content }]); let text = '';
  try {
    // 檢查不過的修正一律交給 Sonnet（Haiku 寫錯的，由較強的模型補）
    const model = MODEL() === 'auto' ? SONNET : MODEL();
    const usage = await claude({ model, system: [{ type: 'text', text: CINE_SYS, cache_control: { type: 'ephemeral' } }], messages, signal, tools: TOOLS, onTool: lookUp, onRound: () => { text = ''; }, onText: (d) => { text += d; } });
    raw(look ? '看圖檢查' : '修正', text); const fix = partialJSON(text);
    if (look && fix && fix.ok) { log('看過截圖：畫面跟旁白相符'); bill(model, usage, '看圖檢查'); busy = false; abortC = null; if (pendingQ) { const p = pendingQ; pendingQ = ''; ask(p); } return; }
    if (fix) { const hasBeats = Array.isArray(fix.beats) && fix.beats.length; if (hasBeats) { c.final = false; c._ended = false; c.nextSegment(); }
      /* 修正是「改這幾個欄位」不是「從零重寫」：同 id 的物件把新欄位併進原本的設定（模型重寫時常漏掉原本的 pivot、slide、mesh、part，修好重疊卻把機構弄壞）。
         換了形狀（shape／find 不同）才整個取代；要拿掉某個欄位就寫成 null */
      if (Array.isArray(fix.objs)) fix.objs = fix.objs.map(o => { const old = o && o.id != null && c._get(String(o.id)); const os = old && old.spec; if (!os) return o;
        const sameKind = (o.shape == null || o.shape === os.shape) && (o.find == null || o.find === os.find); if (!sameKind) return o;
        const m = Object.assign({}, os, o); for (const k of Object.keys(m)) if (m[k] === null) delete m[k]; if (o.hide == null && (old._shown || (old.root && old.root.visible))) delete m.hide; return m; });   // 已經出現的物件不要因為併回舊設定又藏起來
      const base = c._beatBase || 0; c.load(Object.assign({ scene: c.zone }, fix), { patch: true });
      if (hasBeats) { c.beats.slice(base).forEach((b, i) => prepVoice(b, base + i, c.beats)); c.markFinal(); }
      log('已修正：' + (fix.objs || []).map(o => o.id).join('、') + (hasBeats ? '（加了 ' + fix.beats.length + ' 段說明）' : '')); }
    hist.push({ role: 'user', content: look ? '（系統）看過截圖後的修正' : msg }, { role: 'assistant', content: compact(text) }); while (hist.length > 10) hist.splice(0, 2);
    bill(model, usage, look ? '看圖修正' : '修正');
  } catch (e) { log(signal.aborted ? '學生插話，停掉修正' : '修正失敗：' + e.message); }
  busy = false; abortC = null;
  if (pendingQ) { const p = pendingQ; pendingQ = ''; ask(p); }
}

/* 第一次發問：首頁像水面一樣被打散，底下的 3D 世界浮上來（模型同時在寫，水波剛好蓋掉等待） */
function dive() {
  if (document.body.classList.contains('diving')) return;
  c.descend(9); c.resume();   // 穿過水面後鏡頭從高空慢慢降下來，第一段的鏡頭一來就順著接到畫面
  if (/[?&]nowater=1/.test(location.search)) { document.body.classList.add('in3d'); return; }
  document.body.classList.add('diving');
  const L = LOOKS[LOOK()][1], light = L.ink === 'dark';
  waterIntro(document.body, { text: $('#hello').textContent, bg: light ? '#ffffff' : '#111214', ink: light ? '#121316' : '#ffffff', onReveal: () => document.body.classList.add('in3d') })
    .then(() => document.body.classList.remove('diving'));
}

/* 換大主題（例如天文學 → 心理學）：浮出水面、水面上出現新主題、再潛進新的世界；同一個主題就直接在空間裡飛過去 */
function checkTopic(text) {
  const m = /"topic"\s*:\s*"([^"]{1,30})"/.exec(text); if (!m) { if (/"(scene|plan|objs)"/.test(text)) topicSeen = true; return; }
  topicSeen = true; const t = m[1].trim(), norm = (x) => x.replace(/\s/g, '').toLowerCase(); const prev = curTopic; curTopic = t;
  if (!prev || norm(prev) === norm(t) || /[?&]nowater=1/.test(location.search)) return;
  log('換主題：' + prev + ' → ' + t);
  const L = LOOKS[LOOK()][1], light = L.ink === 'dark'; topicHold = true;
  const release = () => { topicHold = false; };
  waterTopic(document.body, { text: t, bg: light ? '#ffffff' : '#111214', ink: light ? '#121316' : '#ffffff', onReveal: release }).then(release);
  setTimeout(release, 6000);
}

/* ---------- 麥克風：直播模式 ----------
   按一下就一直開著（再按一下關掉）；學生停頓約 1 秒就自動送出；老師講話時學生開口就打斷老師；
   喇叭的聲音被麥克風收進來（回音）會跟老師正在念的句子比對，像的就丟掉，不會自己打斷自己。 */
let rec = null, live = false;
const said = [];   // 最近念出來的句子（比對回音用）
function bigrams(t) { const s = String(t).replace(/[\s，。、！？,.!?「」【】：；]/g, ''); const a = []; for (let i = 0; i < s.length - 1; i++) a.push(s.slice(i, i + 2)); return a; }
function isEcho(t) { const g = bigrams(t); if (!g.length) return true; const ref = new Set(said.concat(c ? c.beats.slice(stat.base || 0).map(b => plain(b.say || '')) : []).flatMap(bigrams)); const hit = g.filter(x => ref.has(x)).length; return hit / g.length >= 0.6; }
let lastTalk = 0;
function talking() { const on = !!(cur.src || ('speechSynthesis' in window && speechSynthesis.speaking)); if (on) lastTalk = now(); return on || now() - lastTalk < 2500; }   // 聽寫結果會比聲音晚到，老師停嘴後 2.5 秒內仍當作可能是回音
/* 音量偵測（跟語音測試頁一樣）：老師講話時，麥克風一聽到學生出聲（約 0.15 秒），聲音和畫面立刻一起暫停；
   接著等聽寫：真的是學生在說話就打斷、改答新問題；只是回音或雜音，約 1.8 秒後從停下的地方繼續講。 */
let vad = null, held = false, holdT = null;
function playing() { return !!((cur.src && AC && AC.state !== 'closed') || ('speechSynthesis' in window && speechSynthesis.speaking)); }
/* 老師這一輪還在進行：在寫、在念、或動畫還在演，任何一個都算（以前只看「有沒有聲音在播」，念稿失敗沒聲音時就偵測不到） */
function teaching() { return playing() || busy || !!(c && c.beats.length && c.bi >= 0 && !c._ended); }
async function startVad() {
  if (vad || !navigator.mediaDevices) return;
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (!live) { st.getTracks().forEach(t => t.stop()); return; }
    const A = new (window.AudioContext || window.webkitAudioContext)(), an = A.createAnalyser(); an.fftSize = 1024; A.createMediaStreamSource(st).connect(an);
    const buf = new Float32Array(an.fftSize); let floor = 0.008, echo = 0, on = 0;
    vad = { st, A, t: 0 };
    const tick = () => { if (!vad) return; an.getFloatTimeDomainData(buf); let s2 = 0; for (let i = 0; i < buf.length; i++) s2 += buf[i] * buf[i]; const rms = Math.sqrt(s2 / buf.length);
      const sp = playing() && !held;
      if (!sp && !held) floor += (rms - floor) * (rms < floor ? 0.3 : 0.02);   // 安靜時慢慢學環境噪音
      if (sp) echo += (rms - echo) * (rms < echo ? 0.1 : 0.03); else echo *= 0.9;   // 喇叭漏進來的聲音（回音）的平均大小
      const loud = rms > Math.max(floor * (sp ? 4 : 3), sp ? echo * 2.5 : 0, 0.012);
      on = loud ? on + 1 : 0;
      if (!held && on >= 3 && teaching()) hold();
      if (held && loud) extendHold();
      vad.t = setTimeout(tick, 40); };
    tick(); log('音量偵測已開');
  } catch (e) { log('音量偵測開不起來：' + e.message); }
}
function stopVad() { if (!vad) return; clearTimeout(vad.t); vad.st.getTracks().forEach(t => t.stop()); try { vad.A.close(); } catch (e) {} vad = null; release(true); }
/* 聽寫一出現前幾個字、而且不是回音：確定是學生在插話，老師立刻停（聲音、動畫、還在寫的那一輪都停），等學生講完再回答 */
let cutDone = false;
function interrupt(t) {
  if (cutDone) return; cutDone = true; held = false; clearTimeout(holdT); log('插話（聽到「' + t + '」）：老師停下來聽');
  try { cur.src && cur.src.stop(); } catch (e) {} cur.src = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); if (AC && AC.state === 'suspended') AC.resume();
  ttsQ.length = 0; if (c) { c.cut(); c.resume(); } if (abortC) abortC.abort();
}
function hold() { held = true; log('聽到學生出聲，老師先停'); if (AC && AC.state === 'running') AC.suspend(); if ('speechSynthesis' in window && speechSynthesis.speaking) speechSynthesis.pause(); if (c && c.bi >= 0 && !c._ended) c.pause(); extendHold(); }
function extendHold() { clearTimeout(holdT); holdT = setTimeout(() => release(true, '只是雜音或回音，老師繼續'), 1800); }
function release(go, why) { if (!held) return; held = false; clearTimeout(holdT); if (why) log(why); if (AC && AC.state === 'suspended') AC.resume(); if ('speechSynthesis' in window) speechSynthesis.resume(); if (c && go) c.resume(); }
function mic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { $('#stat').textContent = '這個瀏覽器不支援語音輸入，請打字'; return; }
  if (live) { live = false; stopVad(); document.body.classList.remove('listening'); try { rec && rec.abort(); } catch (e) {} rec = null; $('#stat').textContent = '麥克風已關'; return; }
  live = true; ac(); document.body.classList.add('listening'); startRec(SR); startVad();
}
function startRec(SR) {
  if (!live) return; const r = rec = new SR(); r.lang = 'zh-TW'; r.interimResults = true; r.continuous = true;
  let used = 0, text = '', timer = null;
  const send = () => { timer = null; const t = text.trim(); text = ''; if (!t) return;
    const chars = t.replace(/[\s，。、！？,.!?]/g, '').length;
    if (!cutDone && (held || talking() || busy)) { if (chars < 2 || isEcho(t)) { log('略過（像回音或太短）：' + t); release(true, '老師繼續'); return; } log('插話：' + t); }
    cutDone = false; release(true); ask(t); };
  r.onresult = (e) => { let t = ''; for (let i = used; i < e.results.length; i++) t += e.results[i][0].transcript; text = t;
    if (held) extendHold();
    if (!cutDone && (held || teaching())) { const ch = t.replace(/[\s，。、！？,.!?]/g, '').length; if (ch >= 2 && !isEcho(t)) interrupt(t.trim()); }
    if (t.trim()) { $('#q').value = t; if (!document.body.classList.contains('in3d')) $('#heard').textContent = t; }
    clearTimeout(timer); timer = setTimeout(() => { used = e.results.length; send(); }, 800); };
  r.onerror = (e) => { if (e.error === 'no-speech' || e.error === 'aborted') return;
    const m = { 'not-allowed': '麥克風權限被擋住了，請在瀏覽器網址列旁允許麥克風', 'service-not-allowed': '這個瀏覽器不讓網頁用語音辨識，請按右上「對話」打字', network: '語音辨識連不上網路，請再試一次或改用打字', 'audio-capture': '找不到麥克風' };
    const msg = m[e.error] || ('語音辨識出錯：' + e.error); log(msg); if (e.error !== 'network') { live = false; document.body.classList.remove('listening'); } if (!document.body.classList.contains('in3d')) $('#heard').textContent = msg; else $('#stat').textContent = msg; };
  // 瀏覽器的聽寫每隔一陣子會自己停：直播模式下自動接回去
  r.onend = () => { if (timer) { clearTimeout(timer); send(); } if (rec === r) rec = null; if (live) setTimeout(() => { if (live && !rec) startRec(SR); }, 250); };
  try { r.start(); } catch (e) { live = false; document.body.classList.remove('listening'); rec = null; $('#heard').textContent = '語音辨識無法啟動，請按右上「對話」打字'; }
}

/* ---------- 設定 ---------- */
function openSettings(msg) {
  $('#kC').value = LS.get('ntut_claude_key') || kC(); $('#kE').value = kE();
  $('#model').innerHTML = Object.entries(MODELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join(''); $('#model').value = MODEL();
  $('#look').innerHTML = Object.entries(LOOKS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join(''); $('#look').value = LOOK();
  $('#tts').value = TTSM(); $('#smsg').textContent = msg || ''; $('#set').classList.add('on');
}
function saveSettings() {
  LS.set('ntut_claude_key', $('#kC').value.trim()); LS.set('tri_el_key', $('#kE').value.trim()); LS.set('cine_model3', $('#model').value); LS.set('cine_tts2', $('#tts').value);
  const lk = $('#look').value; const changed = lk !== LOOK(); LS.set('cine_look', lk); $('#set').classList.remove('on'); if (changed) location.reload();
}

addEventListener('DOMContentLoaded', () => {
  makeCine();
  $('#go').onclick = () => ask($('#q').value); $('#q').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) ask($('#q').value); };
  $('#mic').onclick = mic; $('#gear').onclick = () => { $('#set').classList.contains('on') ? $('#set').classList.remove('on') : openSettings(); }; $('#save').onclick = saveSettings; $('#close').onclick = () => $('#set').classList.remove('on');
  $('#logbtn').onclick = () => { $('#set').classList.remove('on'); $('#logp').classList.add('on'); }; $('#logx').onclick = () => $('#logp').classList.remove('on'); $('#copy').onclick = () => navigator.clipboard && navigator.clipboard.writeText(logs.join('\n') + (raws.length ? '\n\n===== 模型原始輸出（最近幾次）=====\n' + raws.join('\n\n') : ''));
  const toast = (t) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), 1600); };
  document.querySelectorAll('[data-na]').forEach(b => b.onclick = () => toast('3D 測試版只做「學習」的動畫，這個按鈕先不動作'));
  const setMute = () => { $('#mute').classList.toggle('on', muted()); if (GAIN) GAIN.gain.value = muted() ? 0 : 1; }; setMute();
  $('#mute').onclick = () => { LS.set('cine_mute', muted() ? '0' : '1'); setMute(); if (muted() && 'speechSynthesis' in window) speechSynthesis.cancel(); toast(muted() ? '靜音：只看字幕' : '開聲音'); };
  const setChat = () => { const on = LS.get('cine_chat') === '1'; document.body.classList.toggle('typing', on); $('#chat').classList.toggle('on', on); window._ub && window._ub(); }; setChat();
  $('#chat').onclick = () => { LS.set('cine_chat', LS.get('cine_chat') === '1' ? '0' : '1'); setChat(); if (LS.get('cine_chat') === '1') $('#q').focus(); };
  const q = new URLSearchParams(location.search).get('q'); if (q) ask(q);
});
window.cineAsk = ask;
setTimeout(() => { try { warmLib(); } catch (e) {} }, 3000);
window.__cineReady = true;
