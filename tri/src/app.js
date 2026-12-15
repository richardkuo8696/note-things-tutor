/* 三段式即時語音家教（測試）：ElevenLabs 即時辨識 → Claude 大腦（串流）→ ElevenLabs 串流念稿，同時 Kinema 畫動畫。
   插話規則：辨識出「真的有字」才算插話，雜音、回音不算。 build @@BUILD@@ */
'use strict';
const $ = id => document.getElementById(id);
const LS = { get(k, d = '') { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const s2t = t => { try { return window.S2T ? S2T.conv(String(t || '')) : String(t || ''); } catch (e) { return String(t || ''); } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const now = () => performance.now();
/* 模型：Richard 12/15 21:49 要測試頁全部用 Opus 5.5（取代「畫圖用 Haiku」），設定可切換比較 */
const MODELS = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-haiku-5-5': 'Haiku 5.5' };
const BRAIN_M = () => LS.get('tri_brain', 'claude-opus-5-5'), DRAW_M = () => LS.get('tri_drawm', 'claude-opus-5-5');
const EL = 'api.elevenlabs.io';
const DEF_VOICE = 'EXAVITQu4vr4xnSDxMaL';   /* Sarah（內建、會中文）。聲音庫的聲音（如 Hank）免費方案不能用 API 念 */
const LIB_PAID = 'Hank 這類聲音庫的聲音，ElevenLabs 免費方案不能透過 API 使用（要升級付費方案）；先改用內建、標「會中文」的聲音';
const ACC = { 'taiwan mandarin': '台灣口音', 'beijing mandarin': '北京口音', 'singapore mandarin': '新加坡口音', 'hong kong cantonese': '粵語', standard: '標準' };

const IC = { mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', pulse: '<path d="M3 12h4l2-6 4 12 2-6h6"/>', clr: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>' };
const ic = (n, s = 22) => `<svg class="i" viewBox="0 0 24 24" style="width:${s}px;height:${s}px">${IC[n]}</svg>`;
$('bSet').innerHTML = ic('gear'); $('bClr').innerHTML = ic('clr'); $('go').innerHTML = ic('up', 20); $('mic').innerHTML = ic('mic');
let tT = 0; function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 3200); }

/* ---------- 檢查面板：各段狀態＋紀錄（不含金鑰），可複製 ---------- */
const Dbg = (() => { const L = [], ST = {}, t0 = Date.now(); const NAMES = { stt: '聽寫', brain: '大腦', tts: '念稿', play: '播放', draw: '畫圖', mic: '麥克風' };
  const clean = x => String(x).replace(/sk_[A-Za-z0-9]{10,}/g, 'sk_***').replace(/sk-ant-[\w-]+/g, 'sk-ant-***').replace(/sutkn_[\w-]+/g, 'sutkn_***').replace(/(token=|single_use_token=)[^&\s]+/g, '$1***').replace(/\b[0-9a-f]{40}\b/g, '***').replace(/sk-api-[\w-]+/g, 'sk-api-***');
  function log(k, msg, bad) { const line = ((Date.now() - t0) / 1000).toFixed(2).padStart(7) + 's [' + (NAMES[k] || k) + '] ' + clean(msg); L.push((bad ? '! ' : '  ') + line); if (L.length > 400) L.shift(); if (bad) console.warn(line); if (open) draw(); }
  function set(k, msg, bad) { ST[k] = { msg: clean(msg), bad: !!bad }; log(k, msg, bad); }
  let open = false;
  function draw() { const g = $('dbgG'), l = $('dbgL'); if (!g) return;
    g.innerHTML = Object.keys(NAMES).map(k => `<div class="${ST[k] && ST[k].bad ? 'bad' : ''}"><b>${NAMES[k]}</b><span>${esc(ST[k] ? ST[k].msg : '—')}</span></div>`).join('');
    l.textContent = L.slice(-200).join('\n'); l.scrollTop = 1e9; }
  function text() { const env = ['頁面 build @@BUILD@@', '瀏覽器 ' + navigator.userAgent, '聲音 ' + LS.get('tri_voice', DEF_VOICE), '停頓 ' + VAD() + ' 秒', 'ElevenLabs 金鑰 ' + (kE() ? '有' : '沒有'), 'Anthropic 金鑰 ' + (kC() ? '有' : '沒有'), '聽寫 ' + (STT_P() === 'dg' ? 'Deepgram ' + LS.get('tri_dg_model', 'nova-3') + ' ' + LS.get('tri_dg_lang', 'zh-TW') + '（金鑰' + (kD() ? '有' : '沒有') + '）' : 'ElevenLabs Scribe'), '轉簡體念 ' + LS.get('tri_simp', '1'), '大腦 ' + BRAIN_M(), '畫圖 ' + DRAW_M(), '第一句先念 ' + LS.get('tri_first', '1'), '念稿 ' + (TTS_P() === 'mm' ? 'MiniMax ' + LS.get('tri_mm_model', 'speech-2.8-turbo') + ' ' + LS.get('tri_mm_voice', 'Chinese (Mandarin)_Soft_Girl') + '（金鑰' + (kM() ? '有' : '沒有') + '）' : TTS_P() === 'dg' ? 'Deepgram ' + LS.get('tri_dg_voice', 'flux-yuting-zh') + ' 先存 ' + LS.get('tri_dg_buf', '1.5') + ' 秒' : LS.get('tri_tts', 'eleven_multilingual_v2')), '音訊 ' + (actx ? actx.state + ' ' + actx.sampleRate + 'Hz' : '未開'), '回音迴路 ' + (outNode ? '開' : '關')];
    const conv = (typeof hist !== 'undefined' ? hist : []).map(m => (m.role === 'user' ? '學生：' : '老師：') + clean(m.content));
    return ['== 狀態 ==', ...env, ...Object.keys(NAMES).map(k => NAMES[k] + '：' + (ST[k] ? (ST[k].bad ? '[錯] ' : '') + ST[k].msg : '—')), '== 對話（完整） ==', ...conv, '== 紀錄 ==', ...L].join('\n'); }
  return { log, set, show(on) { open = on; $('dbg').classList.toggle('on', on); if (on) draw(); }, get open() { return open; }, text }; })();
$('bDbg').innerHTML = ic('pulse'); $('bDbg').onclick = () => Dbg.show(!Dbg.open); $('dbgX').onclick = () => Dbg.show(false);
$('dbgW').onclick = () => { const b = Breaks.wav(); if (!b) { toast('還沒有老師的聲音'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'teacher-' + Date.now() + '.wav'; a.click(); };
$('dbgC').onclick = async () => { const t = Dbg.text(); try { await navigator.clipboard.writeText(t); toast('已複製，貼給 Claude 就好'); } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); toast('已複製'); } catch (x) { toast('複製失敗，請長按紀錄全選'); } a.remove(); } };
window.addEventListener('error', e => Dbg.log('page', '程式錯誤：' + e.message + ' @' + (e.lineno || ''), true));
window.addEventListener('unhandledrejection', e => Dbg.log('page', '未處理錯誤：' + (e.reason && e.reason.message || e.reason), true));

/* ---------- 設定 ---------- */
const kD = () => LS.get('tri_dg_key').trim(), STT_P = () => LS.get('tri_stt', 'el');
const kE = () => LS.get('tri_el_key').trim(), kC = () => LS.get('ntut_claude_key').trim();
const VAD = () => +LS.get('tri_vad', '0.5') || 0.5;
function setTheme(t) { document.documentElement.dataset.ui = t; LS.set('tri_theme', t); document.querySelectorAll('#seg button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); if (Draw.spec) Draw.replay(); }
function voiceOpts(list) { const cur = LS.get('tri_voice', DEF_VOICE); const s = $('vSel');
  if (!list) list = JSON.parse(LS.get('tri_voices', '[]') || '[]');
  if (!list.length) list = [{ id: DEF_VOICE, name: 'Sarah（女・會中文）' }];
  if (!list.some(v => v.id === cur)) list.unshift({ id: cur, name: '目前使用的聲音' });
  s.innerHTML = list.map(v => `<option value="${esc(v.id)}"${v.id === cur ? ' selected' : ''}>${esc(v.name)}</option>`).join(''); }
async function loadVoices() { if (!$('kE').value.trim()) { toast('先貼 ElevenLabs 金鑰'); return; }
  try { const r = await fetch(`https://${EL}/v2/voices?page_size=100`, { headers: { 'xi-api-key': $('kE').value.trim() } });
    if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json();
    const zh = v => (v.verified_languages || []).some(l => l.language === 'zh') || (v.labels && v.labels.language === 'zh');
    const list = (j.voices || []).map(v => ({ id: v.voice_id, zh: zh(v), name: v.name + (v.labels && v.labels.gender ? '（' + (v.labels.gender === 'female' ? '女' : v.labels.gender === 'male' ? '男' : v.labels.gender) + '）' : '') + (zh(v) ? '・會中文' : '') })).sort((a, b) => b.zh - a.zh);
    LS.set('tri_voices', JSON.stringify(list)); voiceOpts(list); toast('載入 ' + list.length + ' 個聲音'); } catch (e) { toast('聲音清單載入失敗：' + e.message); } }
function ttsSeg() { const v = LS.get('tri_tts', 'eleven_multilingual_v2'); document.querySelectorAll('#ttsSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === v)); }
document.querySelectorAll('#ttsSeg button').forEach(b => b.onclick = () => { LS.set('tri_tts', b.dataset.m); ttsSeg(); TTS.close(); });
function sttSeg() { const v = STT_P(); document.querySelectorAll('#sttSeg button').forEach(b => b.classList.toggle('on', b.dataset.s === v)); }
document.querySelectorAll('#sttSeg button').forEach(b => b.onclick = () => { LS.set('tri_stt', b.dataset.s); sttSeg(); if (STT.on) toast('下次開麥克風換成 ' + b.textContent); });
function ttspSeg() { const v = TTS_P(); document.querySelectorAll('#ttspSeg button').forEach(b => b.classList.toggle('on', b.dataset.s === v)); }
document.querySelectorAll('#ttspSeg button').forEach(b => b.onclick = () => { LS.set('tri_ttsp', b.dataset.s); ttspSeg(); TTS.close(); });
function openSet() { ttsSeg(); sttSeg(); ttspSeg(); $('kM').value = kM(); $('mmV').innerHTML = Object.keys(MM_VOICES).map(v => `<option value="${v}">${MM_VOICES[v]}</option>`).join(''); $('mmV').value = LS.get('tri_mm_voice', 'Chinese (Mandarin)_Soft_Girl'); $('mmV').onchange = () => LS.set('tri_mm_voice', $('mmV').value); $('mmM').value = LS.get('tri_mm_model', 'speech-2.8-turbo'); $('mmM').onchange = () => LS.set('tri_mm_model', $('mmM').value); $('dgV').innerHTML = Object.keys(DG_VOICES).map(v => `<option value="${v}">${DG_VOICES[v]}</option>`).join(''); $('dgV').value = LS.get('tri_dg_voice', 'flux-yuting-zh'); $('dgV').onchange = () => { LS.set('tri_dg_voice', $('dgV').value); DG_TTS.close(); }; $('dgB').value = LS.get('tri_dg_buf', '1.5'); $('dgB').onchange = () => LS.set('tri_dg_buf', $('dgB').value); $('kD').value = kD(); $('dgM').value = LS.get('tri_dg_model', 'nova-3'); $('dgM').onchange = () => LS.set('tri_dg_model', $('dgM').value); ['mBrain', 'mDraw'].forEach((id, i) => { const el = $(id), k = i ? 'tri_drawm' : 'tri_brain'; el.innerHTML = Object.keys(MODELS).map(m => `<option value="${m}">${MODELS[m]}</option>`).join(''); el.value = LS.get(k, 'claude-opus-5-5'); el.onchange = () => LS.set(k, el.value); }); $('first').checked = LS.get('tri_first', '1') === '1'; $('first').onchange = () => LS.set('tri_first', $('first').checked ? '1' : '0'); $('simp').checked = LS.get('tri_simp', '1') === '1'; $('kE').value = kE(); $('kC').value = kC(); $('vad').value = VAD(); $('vadV').textContent = VAD().toFixed(2); voiceOpts(); setTheme(document.documentElement.dataset.ui); $('set').classList.add('on'); $('scrim').classList.add('on'); }
function closeSet() { LS.set('tri_el_key', $('kE').value.trim()); LS.set('tri_mm_key', $('kM').value.trim()); LS.set('tri_dg_key', $('kD').value.trim()); LS.set('ntut_claude_key', $('kC').value.trim());
  const v0 = LS.get('tri_voice', DEF_VOICE), vad0 = VAD(); LS.set('tri_voice', $('vSel').value || DEF_VOICE); LS.set('tri_vad', $('vad').value);
  $('set').classList.remove('on'); $('scrim').classList.remove('on');
  if (v0 !== LS.get('tri_voice')) TTS.close(); if (vad0 !== VAD() && STT.on) STT.restart(); }
/* 聲音庫（公開聲音）：只找會中文的，可試聽、加到帳號 */
let prevA = null;
async function libSearch() { const key = $('kE').value.trim(); if (!key) { toast('先貼 ElevenLabs 金鑰'); return; } const box = $('vLib'); box.innerHTML = '<div class="note">搜尋中…</div>';
  try { const q = new URLSearchParams({ page_size: '40', language: 'zh' }); const w = $('vQ').value.trim(); if (w) q.set('search', w); if ($('vTW').checked) q.set('accent', 'taiwan mandarin');
    const r = await fetch(`https://${EL}/v1/shared-voices?${q}`, { headers: { 'xi-api-key': key } }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json();
    const vs = (j.voices || []).filter(v => v.free_users_allowed !== false);
    box.innerHTML = vs.length ? vs.map((v, k) => `<div class="vr"><div><b>${esc(v.name)}</b><small>${v.gender === 'female' ? '女' : v.gender === 'male' ? '男' : ''}・${esc(ACC[v.accent] || v.accent || '')}</small></div><button class="btn g" data-p="${k}">試聽</button><button class="btn" data-a="${k}">使用</button></div>`).join('') : '<div class="note">找不到，換個關鍵字</div>';
    box.onclick = async e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.p) { const v = vs[+b.dataset.p]; try { prevA && prevA.pause(); prevA = new Audio(v.preview_url); prevA.play(); } catch (x) {} return; }
      const v = vs[+b.dataset.a]; b.textContent = '加入中';
      const r2 = await fetch(`https://${EL}/v1/voices/add/${v.public_owner_id}/${v.voice_id}`, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ new_name: v.name }) }).catch(() => null);
      let id = v.voice_id;
      if (r2 && r2.ok) { try { id = (await r2.json()).voice_id || id; } catch (x) {} }
      else { const t = r2 ? await r2.text() : ''; b.textContent = '使用';
        if (!/already|exists/i.test(t)) { toast(/voices_write|permission/.test(t) ? '這把金鑰沒有「新增聲音」權限：到 ElevenLabs 網站的 Voice Library 按 Add to my voices，再回來按「載入聲音」' : '加入失敗：' + (r2 ? r2.status : '連不到')); return; } }
      const list = JSON.parse(LS.get('tri_voices', '[]') || '[]').filter(x => x.id !== id); list.unshift({ id, zh: true, name: v.name + '・會中文' }); LS.set('tri_voices', JSON.stringify(list));
      LS.set('tri_voice', id); voiceOpts(list); $('vSel').value = id; b.textContent = '已選用'; toast('已選用：' + v.name); }; }
  catch (e) { box.innerHTML = '<div class="note">搜尋失敗：' + esc(e.message) + '</div>'; } }
$('vFind').onclick = libSearch; $('vQ').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); libSearch(); } };
$('simp').onchange = () => LS.set('tri_simp', $('simp').checked ? '1' : '0');
$('bSet').onclick = openSet; $('setOk').onclick = closeSet; $('scrim').onclick = closeSet; $('vLoad').onclick = loadVoices;
/* 試聽選單裡的聲音：用同一句家教台詞念一次（約 20 字點數），同一個聲音念過就留著不重念 */
const tryCache = {};
$('vTry').onclick = async () => { const v = $('vSel').value || DEF_VOICE, b = $('vTry'); if (!kE()) { toast('先貼上 ElevenLabs 金鑰'); return; }
  try { prevA && prevA.pause(); b.textContent = '產生中'; if (!tryCache[v]) { const r = await fetch(`https://${EL}/v1/text-to-speech/${encodeURIComponent(v)}?output_format=mp3_22050_32`, { method: 'POST', headers: { 'xi-api-key': kE(), 'content-type': 'application/json' }, body: JSON.stringify({ text: speakable('我們來看導數，它就是曲線在這一點的斜率。'), model_id: LS.get('tri_tts', 'eleven_multilingual_v2'), language_code: 'zh' }) });
      if (!r.ok) { const t = await r.text(); throw new Error(/library voices|paid_plan/.test(t) ? '這個聲音要付費方案才能念' : '試聽失敗 ' + r.status); } tryCache[v] = URL.createObjectURL(await r.blob()); }
    prevA = new Audio(tryCache[v]); prevA.play(); } catch (e) { toast(e.message); } finally { b.textContent = '試聽'; } };
$('vad').oninput = () => { $('vadV').textContent = (+$('vad').value).toFixed(2); };
document.querySelectorAll('#seg button').forEach(b => b.onclick = () => setTheme(b.dataset.t));

/* ---------- 對話紀錄（畫面） ---------- */
const log = $('log');
function addMsg(cls, t) { if (cls === 'sys') Dbg.log('page', t, /失敗|錯誤|無效|不|中斷|沒/.test(t)); const d = document.createElement('div'); d.className = 'm ' + cls; d.textContent = t; log.appendChild(d); log.scrollTop = 1e9; return d; }
let partEl = null;
function showPartial(t) { if (!t) { if (partEl) { partEl.remove(); partEl = null; } return; } if (!partEl) partEl = addMsg('u p', ''); partEl.textContent = t; log.appendChild(partEl); log.scrollTop = 1e9; }
function status(b, s) { $('stB').textContent = b; $('stS').textContent = s || ''; }
function refreshStatus() { if (!STT.on) { status('未連線', '點麥克風開始'); return; }
  if (turn && !turn.over) status(turn.heard ? '老師說話中' : '老師在想', '直接說話就能插話'); else status('在聽', '直接說，說完停一下'); }

/* ---------- 音訊：播放、回音消除、收音 ---------- */
let actx = null, outNode = null, micStream = null, micNode = null;
const Player = (() => { let node = null, on = false, gain = null;
  async function init(c) { node = null; on = false; try { let u = 'worklet.js'; try { const r = await fetch('worklet.js', { cache: 'no-cache' }); if (r.ok) u = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' })); } catch (e) {}
      await c.audioWorklet.addModule(u); node = new AudioWorkletNode(c, 'tutor-play', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
      node.port.onmessage = e => { if (e.data.t === 'on') { on = e.data.on; Dbg.set('play', on ? '開始播放' : '播完／停止（斷音 ' + (e.data.under || 0) + ' 次）'); if (on && turn && !turn.heard) { turn.heard = true; turn.playT0 = now(); markLat('voice'); refreshStatus(); } if (!on) checkTurnEnd(); } };
      gain = c.createGain(); node.connect(gain); gain.connect(outNode || c.destination); Dbg.set('play', '播放器就緒（' + (outNode ? '經回音迴路' : '直接輸出') + '，' + c.state + '）'); return true; } catch (e) { Dbg.set('play', '播放器載入失敗：' + e.message, true); node = null; return false; } }
  function push(b, rate) { if (!node) return; const bin = atob(b), n = bin.length >> 1, f = new Float32Array(n); for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; } node.port.postMessage({ t: 'push', d: f, r: rate, pr: 1 }, [f.buffer]); on = true; }
  return { init, push, busy: () => on, duck(v) { try { gain && gain.gain.setTargetAtTime(v, gain.context.currentTime, 0.03); } catch (e) {} }, end() { node && node.port.postMessage({ t: 'end' }); }, flush() { node && node.port.postMessage({ t: 'flush' }); on = false; }, reset() { try { node && node.disconnect(); gain && gain.disconnect(); } catch (e) {} node = null; gain = null; on = false; } }; })();
/* 讓瀏覽器的回音消除「聽得到」老師的聲音：播放經 WebRTC 迴路接到 <audio>（取自 lite） */
const AEC = (() => { let el = null, pcs = [];
  async function setup() { try { teardown(); const dst = actx.createMediaStreamDestination(); const a = new RTCPeerConnection(), b = new RTCPeerConnection(); pcs = [a, b];
      a.onicecandidate = e => e.candidate && b.addIceCandidate(e.candidate); b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate);
      const got = new Promise((res, rej) => { b.ontrack = e => res(e.streams[0] || new MediaStream([e.track])); setTimeout(() => rej(new Error('aec timeout')), 2500); });
      dst.stream.getTracks().forEach(t => a.addTrack(t, dst.stream)); const off = await a.createOffer(); off.sdp = off.sdp.replace(/a=fmtp:111 ([^\r\n]*)/, 'a=fmtp:111 $1;stereo=0;maxaveragebitrate=96000;useinbandfec=1');
      await a.setLocalDescription(off); await b.setRemoteDescription(off); const ans = await b.createAnswer(); await b.setLocalDescription(ans); await a.setRemoteDescription(ans);
      const st = await got; Dbg.log('play', '回音迴路建立'); el = new Audio(); el.autoplay = true; el.playsInline = true; el.srcObject = st; await el.play(); outNode = dst; return true; } catch (e) { Dbg.log('play', '回音迴路失敗，改直接輸出：' + e.message, true); teardown(); return false; } }
  function teardown() { pcs.forEach(p => { try { p.close(); } catch (e) {} }); pcs = []; if (el) { try { el.pause(); el.srcObject = null; } catch (e) {} el = null; } outNode = null; }
  return { setup, teardown }; })();
function b64(buf) { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
async function openAudio() { if (actx) return; try { actx = new AudioContext({ latencyHint: 'interactive' }); } catch (e) { actx = new AudioContext(); } try { await actx.resume(); } catch (e) {}
  if (!await Player.init(actx)) throw new Error('這個瀏覽器不支援語音播放'); }
async function openMic() { Dbg.set('mic', '要求麥克風');
  micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  if (await AEC.setup()) { Player.reset(); await Player.init(actx); }
  const src = actx.createMediaStreamSource(micStream); micNode = new AudioWorkletNode(actx, 'tutor-mic', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  const mb = $('mic'); micNode.port.onmessage = e => { const pk = e.data.peak; mb.style.setProperty('--lv', Math.min(1, pk * 3).toFixed(2)); STT.send(e.data.pcm); Duck.feed(pk); };
  src.connect(micNode); Dbg.set('mic', '麥克風開啟（' + (micStream.getAudioTracks()[0] || {}).label + '）'); }
/* 老師說話時你一出聲（音量明顯高於回音）就先把老師音量壓低；辨識出字才真的停（見 onPartial），沒字 1.2 秒後恢復 */
const Duck = (() => { let hot = 0, ema = 0.01, on = false, t = 0;
  function off() { if (on) { on = false; Player.duck(1); Dbg.log('play', '沒有辨識出字，恢復音量'); } }
  return { feed(pk) { if (!Player.busy() || !turn || turn.over) { hot = 0; if (on) off(); return; }
      const thr = Math.max(0.06, ema * 3);
      if (pk > thr) { if (++hot >= 2 && !on) { on = true; Player.duck(0.15); Dbg.log('play', '聽到你出聲，先降低老師音量'); } if (on) { clearTimeout(t); t = setTimeout(off, 1200); } }
      else { hot = 0; ema = ema * 0.95 + pk * 0.05; } },
    reset() { clearTimeout(t); hot = 0; if (on) { on = false; } Player.duck(1); } }; })();
function closeMic() { try { micNode && micNode.disconnect(); } catch (e) {} micNode = null; if (micStream) micStream.getTracks().forEach(t => t.stop()); micStream = null; AEC.teardown(); $('mic').style.setProperty('--lv', 0); }

/* ---------- 第一段：即時辨識（Scribe realtime，VAD 自動斷句） ---------- */
const EL_STT = (() => { let ws = null, wantOn = false, lastPartialAt = 0, retry = 0;
  async function token() { const r = await fetch(`https://${EL}/v1/single-use-token/realtime_scribe`, { method: 'POST', headers: { 'xi-api-key': kE() } }).catch(() => { throw new Error('連不到語音辨識服務'); });
    if (!r.ok) { const d = await r.text().catch(() => ''); Dbg.set('stt', '通行證失敗 ' + r.status + ' ' + d.slice(0, 200), true); throw new Error(r.status === 401 ? 'ElevenLabs 金鑰無效' : '語音辨識服務錯誤 ' + r.status); } return (await r.json()).token; }
  async function open() { Dbg.set('stt', '取得辨識通行證'); const t = await token(); Dbg.set('stt', '連線中');
    const q = new URLSearchParams({ model_id: 'scribe_v2_realtime', token: t, audio_format: 'pcm_16000', commit_strategy: 'vad', vad_silence_threshold_secs: String(VAD()) }); q.set('language_code', 'zh');   /* 一律鎖定中文（以前出錯會永久改成自動偵測，造成中文被認成外語，已拿掉） */
    const w = new WebSocket(`wss://${EL}/v1/speech-to-text/realtime?${q}`); ws = w;
    await new Promise((res, rej) => { w.onopen = res; w.onerror = () => rej(new Error('語音辨識連線失敗')); setTimeout(() => rej(new Error('語音辨識連線逾時')), 8000); });
    Dbg.set('stt', '已連線'); w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } onMsg(m); };
    w.onclose = ev => { Dbg.set('stt', '連線關閉 ' + ev.code + ' ' + (ev.reason || ''), ev.code !== 1000); if (ws !== w) return; ws = null; if (wantOn) { if (retry++ < 5) { addMsg('sys', '辨識連線中斷，重新連線…'); setTimeout(() => wantOn && open().then(() => { retry = 0; }).catch(err => { addMsg('sys', err.message); }), 600); } else stopCall(); } };
    w.onerror = null; }
  function onMsg(m) { const ty = m.message_type; if (ty === 'session_started') Dbg.set('stt', '辨識開始（語言 ' + ((m.config || {}).language_code || '自動') + '）'); else if (ty === 'committed_transcript') Dbg.set('stt', '一句講完：' + (s2t(m.text) || '（空）')); else if (ty !== 'partial_transcript') Dbg.log('stt', ty + ' ' + JSON.stringify(m).slice(0, 200), !!m.error);
    if (ty === 'partial_transcript') { const t = s2t(m.text || '').trim(); if (t) lastPartialAt = now(); onPartial(t); }
    else if (ty === 'committed_transcript') { const t = s2t(m.text || '').trim(); onCommit(t, lastPartialAt); lastPartialAt = 0; }
    else if (ty && ty !== 'session_started' && ty !== 'committed_transcript_with_timestamps' && (m.error || /error|exceeded|limit|throttled|terms|invalid/.test(ty))) { console.warn('stt', m); addMsg('sys', '辨識：' + (m.error || ty)); } }
  function send(f) { if (!ws || ws.readyState !== 1) return; const o = new Int16Array(f.length); for (let k = 0; k < o.length; k++) { const v = Math.max(-1, Math.min(1, f[k])); o[k] = v < 0 ? v * 32768 : v * 32767; }
    ws.send(JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: b64(o.buffer), commit: false, sample_rate: 16000 })); }
  function close() { wantOn = false; const w = ws; ws = null; try { w && w.close(1000); } catch (e) {} }
  return { get on() { return wantOn; }, async start() { wantOn = true; retry = 0; await open(); }, close, send, restart() { const w = ws; ws = null; try { w && w.close(1000); } catch (e) {} open().catch(e => addMsg('sys', e.message)); } }; })();
/* Deepgram 即時辨識（nova-3、zh-TW 繁體）：瀏覽器 WebSocket 不能帶標頭，金鑰走 Sec-WebSocket-Protocol ['token', 金鑰]。
   is_final 的片段累加，speech_final（停頓 endpointing 毫秒）或 UtteranceEnd 才算一句講完；中途結果當 partial，有字就能插話 */
const DG_STT = (() => { let ws = null, wantOn = false, lastPartialAt = 0, retry = 0, fin = '', ka = 0;
  const cjk = t => s2t(t || '').replace(/([　-鿿＀-￯])\s+(?=[　-鿿＀-￯])/g, '$1').trim();
  async function open() { if (!kD()) throw new Error('還沒設定 Deepgram 金鑰（右上角設定）'); Dbg.set('stt', 'Deepgram 連線中');
    const q = new URLSearchParams({ model: LS.get('tri_dg_model', 'nova-3'), language: LS.get('tri_dg_lang', 'zh-TW'), encoding: 'linear16', sample_rate: '16000', channels: '1', interim_results: 'true', punctuate: 'true', endpointing: String(Math.round(VAD() * 1000)), utterance_end_ms: '1000', vad_events: 'true' });
    const w = new WebSocket('wss://api.deepgram.com/v1/listen?' + q, ['token', kD()]); ws = w; fin = '';
    await new Promise((res, rej) => { w.onopen = res; w.onerror = () => rej(new Error('Deepgram 連線失敗（金鑰錯或沒有權限）')); setTimeout(() => rej(new Error('Deepgram 連線逾時')), 8000); });
    Dbg.set('stt', 'Deepgram 已連線（' + q.get('model') + ' ' + q.get('language') + '）'); clearInterval(ka); ka = setInterval(() => { try { ws === w && w.readyState === 1 && w.send('{"type":"KeepAlive"}'); } catch (e) {} }, 8000);
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } onMsg(m); };
    w.onclose = ev => { Dbg.set('stt', 'Deepgram 連線關閉 ' + ev.code + ' ' + (ev.reason || ''), ev.code !== 1000); if (ws !== w) return; ws = null; clearInterval(ka); if (wantOn) { if (retry++ < 5) { addMsg('sys', '辨識連線中斷，重新連線…'); setTimeout(() => wantOn && open().then(() => { retry = 0; }).catch(err => { addMsg('sys', err.message); }), 600); } else stopCall(); } };
    w.onerror = null; }
  function commit(why) { const t = fin.trim(); fin = ''; Dbg.set('stt', '一句講完（' + why + '）：' + (t || '（空）')); onCommit(t, lastPartialAt); lastPartialAt = 0; }
  function onMsg(m) { if (m.type === 'Results') { const t = cjk(((m.channel || {}).alternatives || [{}])[0].transcript);
      if (m.is_final) { if (t) { fin += t; lastPartialAt = now(); } onPartial(fin); if (m.speech_final && fin.trim()) commit('停頓'); }
      else if (t) { lastPartialAt = now(); onPartial(fin + t); } }
    else if (m.type === 'UtteranceEnd') { if (fin.trim()) commit('句尾'); }
    else if (m.type === 'SpeechStarted') {}
    else if (m.type === 'Metadata') Dbg.log('stt', 'Deepgram 開始 ' + (m.request_id || '').slice(0, 8));
    else { Dbg.log('stt', 'Deepgram ' + JSON.stringify(m).slice(0, 200), true); if (m.type === 'Error' || m.err_msg) addMsg('sys', '辨識：' + (m.description || m.err_msg || m.message || 'Deepgram 錯誤')); } }
  function send(f) { if (!ws || ws.readyState !== 1) return; const o = new Int16Array(f.length); for (let k = 0; k < o.length; k++) { const v = Math.max(-1, Math.min(1, f[k])); o[k] = v < 0 ? v * 32768 : v * 32767; } ws.send(o.buffer); }
  function close() { wantOn = false; clearInterval(ka); const w = ws; ws = null; try { w && w.readyState === 1 && w.send('{"type":"CloseStream"}'); w && w.close(1000); } catch (e) {} }
  return { get on() { return wantOn; }, async start() { wantOn = true; retry = 0; await open(); }, close, send, restart() { const w = ws; ws = null; try { w && w.close(1000); } catch (e) {} open().catch(e => addMsg('sys', e.message)); } }; })();
/* 聽寫服務切換（設定裡選）：通話中途換會在下次開麥克風生效 */
const STT = (() => { let cur = null; const pick = () => STT_P() === 'dg' ? DG_STT : EL_STT;
  return { get on() { return !!cur && cur.on; }, async start() { cur = pick(); Dbg.log('stt', '聽寫服務：' + (cur === DG_STT ? 'Deepgram' : 'ElevenLabs')); await cur.start(); }, close() { cur && cur.close(); }, send(f) { cur && cur.send(f); }, restart() { cur && cur.restart(); } }; })();

/* ---------- 第三段：串流念稿（multi-context WebSocket，一個回合一個 context） ---------- */
const EL_TTS = (() => { let ws = null, opening = null, authed = false, ctxN = 0; const handlers = {};
  function open() { if (ws && ws.readyState === 1) return Promise.resolve(ws); if (opening) return opening;
    return opening = (async () => { const voice = LS.get('tri_voice', DEF_VOICE);
    const q = new URLSearchParams({ model_id: LS.get('tri_tts', 'eleven_multilingual_v2'), output_format: 'pcm_24000', language_code: 'zh', inactivity_timeout: '180' });
    authed = false; try { const r = await fetch(`https://${EL}/v1/single-use-token/tts_websocket`, { method: 'POST', headers: { 'xi-api-key': kE() } }); if (r.ok) { q.set('single_use_token', (await r.json()).token); authed = true; } else Dbg.log('tts', '通行證失敗 ' + r.status + '，改用金鑰', true); } catch (e) { Dbg.log('tts', '通行證連不到：' + e.message, true); }
    Dbg.set('tts', '連線中（聲音 ' + voice + '）');
    const w = new WebSocket(`wss://${EL}/v1/text-to-speech/${encodeURIComponent(voice)}/multi-stream-input?${q}`);
    const p = new Promise((res, rej) => { w.onopen = () => { Dbg.set('tts', '已連線'); ws = w; opening = null; res(w); }; w.onerror = () => { opening = null; rej(new Error('念稿服務連線失敗')); }; setTimeout(() => { if (opening) { opening = null; rej(new Error('念稿服務連線逾時')); } }, 8000); });
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } const h = handlers[m.contextId || m.context_id];
      if (!m.audio) Dbg.log('tts', JSON.stringify(m).slice(0, 220), !!(m.error || m.message)); if (h && m.audio) h.n = (h.n || 0) + 1;
      if (m.error || m.message) { if (!h) addMsg('sys', m.error === 'voice_id_does_not_exist' ? '選的聲音還沒加到你的 ElevenLabs 帳號：到設定的「中文聲音庫」按使用，或到 ElevenLabs 網站 Voice Library 按 Add to my voices' : '念稿：' + (m.error || m.message)); }
      if (!h) return; if (m.audio) h.audio(m.audio, m.alignment || m.normalizedAlignment); if (m.isFinal || m.is_final) h.final(); };
    w.onclose = ev => { Dbg.set('tts', '連線關閉 ' + ev.code + ' ' + (ev.reason || ''), ev.code !== 1000 && ev.code !== 1005); if (ws === w) ws = null; Object.values(handlers).forEach(h => h.final()); if (ev.code !== 1000 && ev.reason) addMsg('sys', /voice_id .* does not exist/.test(ev.reason) ? '選的聲音還沒加到你的 ElevenLabs 帳號：到設定的「中文聲音庫」按使用，或到 ElevenLabs 網站 Voice Library 按 Add to my voices' : '念稿連線關閉：' + ev.reason); };
    return p; })(); }
  /* 有送字卻沒有聲音：用一般 API 念一個字，拿到真正的錯誤原因 */
  let probed = '';
  async function probe() { const v = LS.get('tri_voice', DEF_VOICE); if (probed === v) return; probed = v;
    try { const r = await fetch(`https://${EL}/v1/text-to-speech/${encodeURIComponent(v)}?output_format=pcm_16000`, { method: 'POST', headers: { 'xi-api-key': kE(), 'content-type': 'application/json' }, body: JSON.stringify({ text: '好', model_id: 'eleven_flash_v2_5' }) });
      if (r.ok) { Dbg.log('tts', '探測：一般 API 能念，問題在串流'); return; }
      const t = await r.text(); Dbg.log('tts', '探測：' + r.status + ' ' + t.slice(0, 300), true);
      addMsg('sys', /library voices|paid_plan/.test(t) ? LIB_PAID : '念稿失敗：' + r.status + ' ' + (t.match(/"message":"([^"]+)/) || [, ''])[1]);
      if (/library voices|paid_plan/.test(t) && v !== DEF_VOICE) { LS.set('tri_voice', DEF_VOICE); TTS.close(); addMsg('sys', '已自動換回內建聲音 Sarah，下一句就會有聲音'); } } catch (e) { Dbg.log('tts', '探測連不到：' + e.message, true); } }
  function snd(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  /* 開一段：回傳 { text(t, flush), end(), cancel() } */
  function begin(onAudio, onFinal) { const id = 'c' + (++ctxN) + '_' + Date.now().toString(36); let q = [], ready = false, dead = false;
    let got = 0, sent = '';
    handlers[id] = { audio: (a, al) => { if (!dead) { if (!got) Dbg.set('tts', '收到第一段聲音'); got++; onAudio(a, al); } }, final: () => { if (dead) return; dead = true; delete handlers[id]; Dbg.set('tts', '這段念完（' + got + ' 包聲音）', !got && sent.trim()); if (!got && sent.trim()) probe(); onFinal(); } };
    open().then(() => { if (dead) return; const init = { text: ' ', context_id: id, voice_settings: { stability: 0.5, similarity_boost: 0.8, speed: 1.0 } }; if (!authed) { init.xi_api_key = kE(); authed = true; }
      snd(init); ready = true; q.forEach(snd); q = []; }).catch(e => { addMsg('sys', e.message); handlers[id] && handlers[id].final(); });
    const put = o => ready ? snd(o) : q.push(o);
    return { text(t, flush) { if (dead) return; sent += t || ''; if (t) put({ text: t, context_id: id, flush: !!flush }); else if (flush) put({ context_id: id, flush: true }); },
      end() { if (!dead) { put({ context_id: id, flush: true }); put({ context_id: id, close_context: true }); } },  /* flush 後關 context：剩下的聲音送完才回 isFinal */
      cancel() { if (dead) return; dead = true; delete handlers[id]; put({ context_id: id, close_context: true }); } }; }
  return { begin, warm() { return open().catch(() => {}); }, close() { const w = ws; ws = null; opening = null; try { w && w.close(1000); } catch (e) {} } }; })();

/* Deepgram 念稿（Flux TTS，台灣口音聲音，Early Access）：wss://api.deepgram.com/v2/speak，金鑰走 subprotocol。
   一條連線一次一段：Speak 送字、Flush 結束這段（之後回 SpeechMetadata 當念完）、Interrupt 打斷（回 SpeechInterrupted 前的聲音丟掉）。
   12/15 實測聲音送來比播放慢，所以先存一段（tri_dg_buf 秒，0＝整段收完才播）再開始播，減少斷音 */
const DG_VOICES = { 'flux-yuting-zh': 'Yuting（台灣女聲）', 'flux-yawen-zh': 'Yawen（台灣女聲）', 'flux-chiaying-zh': 'Chiaying（台灣女聲）', 'flux-kuanyu-zh': 'Kuanyu（台灣男聲）', 'flux-lijuan-zh': 'Lijuan（大陸女聲）', 'flux-haoran-zh': 'Haoran（大陸男聲）' };
const DG_TTS = (() => { let ws = null, opening = null, cur = null, drain = false, waitQ = [];
  const voice = () => LS.get('tri_dg_voice', 'flux-yuting-zh');
  function open() { if (ws && ws.readyState === 1) return Promise.resolve(ws); if (opening) return opening;
    return opening = new Promise((res, rej) => { if (!kD()) { opening = null; return rej(new Error('還沒設定 Deepgram 金鑰（右上角設定）')); }
      Dbg.set('tts', 'Deepgram 念稿連線中（' + voice() + '）'); const t0 = now();
      const w = new WebSocket('wss://api.deepgram.com/v2/speak?' + new URLSearchParams({ model: voice(), encoding: 'linear16', sample_rate: '24000' }), ['token', kD()]); w.binaryType = 'arraybuffer';
      w.onopen = () => { Dbg.set('tts', 'Deepgram 念稿已連線（' + ((now() - t0) / 1000).toFixed(2) + ' 秒）'); ws = w; opening = null; res(w); };
      w.onerror = () => { if (opening) { opening = null; rej(new Error('Deepgram 念稿連線失敗（金鑰沒有念稿權限？）')); } };
      setTimeout(() => { if (opening && ws !== w) { opening = null; rej(new Error('Deepgram 念稿連線逾時')); } }, 8000);
      w.onmessage = e => { if (typeof e.data !== 'string') { if (!drain && cur) cur.audio(e.data); return; }
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.type === 'SpeechInterrupted') { drain = false; const q = waitQ; waitQ = []; q.forEach(f => f()); return; }
        if (m.type === 'SpeechMetadata') { if (cur) cur.final(); return; }
        if (m.type === 'Connected' || m.type === 'SpeechStarted' || m.type === 'Flushed') return;
        Dbg.log('tts', 'Deepgram ' + JSON.stringify(m).slice(0, 220), m.type === 'Error' || m.type === 'Warning'); if (m.type === 'Error') addMsg('sys', '念稿：' + (m.description || m.message || 'Deepgram 錯誤')); };
      w.onclose = ev => { Dbg.set('tts', 'Deepgram 念稿連線關閉 ' + ev.code + ' ' + (ev.reason || ''), ev.code !== 1000); if (ws === w) ws = null; drain = false; const q = waitQ; waitQ = []; q.forEach(f => f()); if (cur) cur.final(); }; }); }
  function snd(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  function begin(onAudio, onFinal) { let dead = false, started = false, ready = false, q = [], got = 0, held = [], heldMs = 0, t0 = now(), first = 0, aud = 0, sent = '', fin = false;
    const bufS = parseFloat(LS.get('tri_dg_buf', '1.5'));
    const out = ab => { onAudio(b64(ab), null); };
    const release = () => { if (started) return; started = true; Dbg.log('tts', '開始播放（先存了 ' + (heldMs / 1000).toFixed(2) + ' 秒聲音，等了 ' + ((now() - t0) / 1000).toFixed(2) + ' 秒）'); held.forEach(out); held = []; };
    const h = { audio(ab) { if (dead) return; got++; const ms = ab.byteLength / 48; aud += ms; if (!first) { first = now(); Dbg.set('tts', '收到第一段聲音（' + ((first - t0) / 1000).toFixed(2) + ' 秒）'); }
        if (started) out(ab); else { held.push(ab); heldMs += ms; if (bufS > 0 && heldMs >= bufS * 1000) release(); } },
      final() { if (dead) return; release(); dead = true; if (cur === h) cur = null; const el = (now() - (first || t0)) / 1000;
        Dbg.set('tts', '這段念完（' + got + ' 包、' + (aud / 1000).toFixed(1) + ' 秒聲音，收聲音花 ' + el.toFixed(1) + ' 秒，' + (el > aud / 1000 + 0.3 ? '比播放慢，會斷音' : '跟得上播放') + '）', !got && sent.trim()); onFinal(); } };
    const go = () => { if (dead) return; cur = h; ready = true; q.forEach(snd); q = []; };
    open().then(() => { if (drain) waitQ.push(go); else go(); }).catch(e => { addMsg('sys', e.message); h.final(); });
    const put = o => ready ? snd(o) : q.push(o);
    return { text(t) { if (dead || !t) return; sent += t; put({ type: 'Speak', text: t }); },   /* Deepgram 的 Flush 會結束這段，所以中途不 flush */
      end() { if (dead || fin) return; fin = true; if (!sent.trim()) { h.final(); return; } put({ type: 'Flush' }); setTimeout(() => h.final(), 60000); },
      cancel() { if (dead) return; dead = true; if (cur === h) { cur = null; drain = true; snd({ type: 'Interrupt' }); setTimeout(() => { if (drain) { drain = false; const q2 = waitQ; waitQ = []; q2.forEach(f => f()); } }, 1500); } } }; }
  return { begin, warm() { return open().catch(() => {}); }, close() { const w = ws; ws = null; opening = null; cur = null; try { w && w.close(1000); } catch (e) {} } }; })();
/* MiniMax 念稿（國際版 api.minimax.io）：WebSocket 要帶標頭、瀏覽器做不到，所以用 HTTP 串流（SSE，聲音是 hex）。
   一次請求念一段：第一句一到就送，之後累積到句尾且 40 字以上再送一段；下一段可以先開始合成，播放照順序接上 */
const kM = () => LS.get('tri_mm_key').trim();
const MM_VOICES = { 'Chinese (Mandarin)_Soft_Girl': '柔和女聲（南方口音）', 'Chinese (Mandarin)_Southern_Young_Man': '南方口音男聲', 'Chinese (Mandarin)_Warm_Girl': '溫暖女聲', 'Chinese (Mandarin)_Gentle_Youth': '溫和男聲', 'Chinese (Mandarin)_IntellectualGirl': '知性女聲', 'Chinese (Mandarin)_Sincere_Adult': '誠懇男聲', 'Chinese (Mandarin)_News_Anchor': '新聞主播女聲', 'Chinese (Mandarin)_Male_Announcer': '播音男聲' };
const MM_TTS = (() => {
  function req(text, seg, signal) { const t0 = now();
    return fetch('https://api.minimax.io/v1/t2a_v2', { method: 'POST', signal, headers: { Authorization: 'Bearer ' + kM(), 'content-type': 'application/json' },
      body: JSON.stringify({ model: LS.get('tri_mm_model', 'speech-2.8-turbo'), text, stream: true, stream_options: { exclude_aggregated_audio: true }, language_boost: 'Chinese', output_format: 'hex',
        voice_setting: { voice_id: LS.get('tri_mm_voice', 'Chinese (Mandarin)_Soft_Girl'), speed: 1, vol: 1, pitch: 0 }, audio_setting: { sample_rate: 24000, format: 'pcm', channel: 1 } }) })
    .then(async r => { const ct = r.headers.get('content-type') || '';
      if (!r.ok || !/event-stream/.test(ct)) { const t = await r.text().catch(() => ''); const m = (t.match(/"status_msg":"([^"]+)/) || [, r.status])[1]; Dbg.log('tts', 'MiniMax ' + r.status + ' ' + t.slice(0, 200), true); throw new Error(/balance/.test(t) ? 'MiniMax 帳戶餘額不足，要先儲值' : /invalid api key|login fail|authoriz/i.test(t) ? 'MiniMax 金鑰無效' : 'MiniMax 念稿錯誤：' + m); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) continue;
          let j; try { j = JSON.parse(d); } catch (e) { continue; } if (j.base_resp && j.base_resp.status_code) throw new Error('MiniMax：' + j.base_resp.status_msg);
          const a = j.data && j.data.audio; if (a && j.data.status !== 2) { const n = a.length >> 1, u = new Uint8Array(n); for (let k = 0; k < n; k++) u[k] = parseInt(a.substr(2 * k, 2), 16); if (!seg.first) seg.first = now() - t0; seg.chunks.push(u.buffer); seg.ms += n / 48; seg.wake(); } } }
      seg.took = now() - t0; }); }
  function begin(onAudio, onFinal) { let dead = false, ended = false, pend = '', segs = [], cur = 0, finalDone = false, got = 0, aud = 0; const ac = new AbortController(), t0 = now();
    const pump = () => { if (dead) return; while (cur < segs.length) { const g = segs[cur]; while (g.chunks.length) { const ab = g.chunks.shift(); if (!got) Dbg.set('tts', 'MiniMax 收到第一段聲音（' + ((now() - t0) / 1000).toFixed(2) + ' 秒）'); got++; aud += ab.byteLength / 48; onAudio(b64(ab), null); }
        if (!g.done) return; cur++; }
      if (ended && !finalDone) { finalDone = true; Dbg.set('tts', 'MiniMax 這段念完（' + segs.length + ' 次請求、' + (aud / 1000).toFixed(1) + ' 秒聲音；各段第一聲 ' + segs.map(g => g.first ? (g.first / 1000).toFixed(2) : '—').join('／') + ' 秒、合成花 ' + segs.map(g => g.took ? (g.took / 1000).toFixed(1) : '—').join('／') + ' 秒）', !got && segs.length > 0); onFinal(); } };
    const start = text => { if (!text.trim()) return; const g = { text, chunks: [], ms: 0, done: false, first: 0, took: 0, wake: pump }; segs.push(g);
      req(text, g, ac.signal).catch(e => { if (dead) return; addMsg('sys', e.message); }).finally(() => { g.done = true; pump(); }); };
    return { text(t, flush) { if (dead) return; pend += t || ''; if (flush || (segs.length && pend.length >= 40 && /[。！？!?；;\n]\s*$/.test(pend))) { start(pend); pend = ''; } },
      end() { if (dead || ended) return; start(pend); pend = ''; ended = true; pump(); },
      cancel() { if (dead) return; dead = true; try { ac.abort(); } catch (e) {} } }; }
  return { begin, warm() { return Promise.resolve(); }, close() {} }; })();
/* 念稿服務切換（設定裡選） */
const TTS_P = () => LS.get('tri_ttsp', 'el');
const TTS_X = () => TTS_P() === 'dg' ? DG_TTS : TTS_P() === 'mm' ? MM_TTS : EL_TTS;
const TTS = { begin: (a, f) => TTS_X().begin(a, f), warm: () => TTS_X().warm(), close() { EL_TTS.close(); DG_TTS.close(); } };

/* ---------- 第二段：大腦（Claude 串流；講話文字與畫圖標記分流） ---------- */
const SYS = `你是一位一對一的家教老師，正在跟學生「即時語音通話」，旁邊有一塊會自己動的黑板。

# 說話
- 你寫的每個字都會立刻被念出來。用口語、短句，像真人講話。不要用 markdown、條列符號、表情符號、LaTeX、括號註解；數學式用念的（例如「x 的平方」「f 撇 x」「二分之一」）。
- 一次講一小段：大約 2 到 4 句、80 字內，講完就停，讓學生有機會插話。
- 第一句要短（10 字左右），讓學生馬上聽到你開口。
- 教學路線要連貫，像一條有邏輯的路；新名詞先用一句話定義再用，不要跳步。
- 你問了學生問題，就停下等他回答。沒有問問題、還要接著講時，在這段最後寫 <next/>，系統會在你講完後讓你接著講下一段（學生一插話就中斷）。
- 學生的話是語音辨識的結果，可能有同音錯字，依上下文推測原意，不要糾正他的用字。
- 看到「（講到這裡被學生打斷）」：先回應學生剛說的，不要把被打斷的話整段重講。
- 學生答錯：說出錯在哪一步，給一個提示，再讓他試一次。

# 黑板
- 要畫圖時，在講那張圖的話「前面」放 <draw>給畫圖師的說明</draw>。說明要具體、自給自足：畫什麼、哪些函數或數值、標籤、怎麼動。例：<draw>畫 y=x^2 的圖，在 x=1 放一條割線，第二個點從 x=2.5 慢慢靠近 x=1 變成切線，旁邊顯示斜率數值</draw>
- 一個 <draw> 只講一件事。要在目前的圖上加東西或改，用 <edit>要改什麼</edit>。
- 圖要一兩秒才出來：放完標籤先講一句鋪陳，再講圖上的東西。黑板上已經有圖、要接著加東西時用 <edit>，不要重畫。
- 只要是在「教內容」，每一段都要畫：講新概念、定義、公式、有形狀、有變化、有步驟、有因果的東西都畫成會動的圖。只有寒暄、問學生程度、簡單確認時才不畫。
- 開始教一個主題時，第一段就先畫一張「這個主題長什麼樣子」的圖，讓學生一開口就有畫面。
- <draw> 盡量放在這一段的最開頭（第一句話之前），圖才能跟話同時出來。
- 標籤裡的字不會被念出來，也不要在說話裡念出標籤內容。

一律繁體中文、台灣用語。`;
let hist = [];              /* Claude 對話紀錄（user／assistant 交替） */
let turn = null, contN = 0, contT = 0;
function pushHist(role, text) { let last = hist[hist.length - 1];
  if (last && last.role === role) last.content += (role === 'user' ? '\n' : '') + text; else hist.push(last = { role, content: text });
  while (hist.length > 40 || (hist.length && hist[0].role !== 'user')) hist.shift(); return last; }
const T2S = (() => { const m = new Map(), a = Array.from('@@T2S@@'); for (let i = 0; i + 1 < a.length; i += 2) m.set(a[i], a[i + 1]); return m; })();
/* 念稿用：去掉符號；預設轉簡體（念稿模型對簡體字的聲調比較準，例如「電」不會念成「點」） */
const speakable = t => { t = t.replace(/[*_#`>|]/g, '').replace(/\$+/g, '').replace(/\\[a-zA-Z]+/g, ''); return LS.get('tri_simp', '1') === '1' && TTS_P() === 'el' ? Array.from(t, c => T2S.get(c) || c).join('') : t; };
const meaningful = t => t.replace(/[（(\[][^）)\]]*[）)\]]/g, '').replace(/[\s\p{P}\p{S}]/gu, '').length;
/* 回音：辨識出的字整串出現在老師剛講的話裡（連續的一段）才算回音。以前用「字有八成重疊」會把「等一下」這種常用字誤判成回音而不停 */
const norm = t => t.replace(/[\s\p{P}\p{S}]/gu, '');
/* 只有「嗯、對、好」這類附和詞：老師講話時不算插話（不中斷、不重問） */
const isFiller = t => /^[嗯恩啊阿呃额欸诶哦喔噢唔哎對对好是喔]{1,4}$/.test(norm(t));
function isEcho(t) { if (!turn || !turn.spoken) return false; const n = norm(t); if (!n) return true; return n.length >= 2 && norm(turn.spoken).includes(n); }

/* 延遲量測：說完（最後一個字被辨識）→ 斷句 → 大腦第一個字 → 第一聲 */
let lat = {};
function markLat(k) { if (!lat.t0) return; lat[k] = now(); if (k === 'voice') { showLat(); const f = x => lat[x] ? ((lat[x] - lat.t0) / 1000).toFixed(2) : '—'; Dbg.log('brain', '本輪延遲（聽寫 ' + (STT_P() === 'dg' ? 'Deepgram' : 'ElevenLabs') + '，' + (MODELS[BRAIN_M()] || BRAIN_M()) + '）：停頓判定 ' + (lat.vad != null ? (lat.vad / 1000).toFixed(2) : '—') + '　想→第一個字 ' + f('tok') + '　→出聲 ' + f('voice') + ' 秒'); } }
function showLat() { const f = k => lat[k] ? ((lat[k] - lat.t0) / 1000).toFixed(2) + ' 秒' : '—';
  $('lat').textContent = `上一輪：停頓判定 ${lat.vad != null ? (lat.vad / 1000).toFixed(2) + ' 秒' : '—'}　開始想→第一個字 ${f('tok')}　→聽到聲音 ${f('voice')}`; }

/* 鎖定中文後仍可能吐出日文假名、韓文等：這種不是他說的話，當雜音丟掉（英文術語保留） */
const foreign = t => /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f]/.test(t) && !/[\u4e00-\u9fff]{2,}/.test(t);
function onPartial(t) { if (foreign(t)) { Dbg.log('stt', '丟掉外語辨識：' + t); return; } showPartial(t);
  if (!meaningful(t)) return;
  clearTimeout(contT);
  if (turn && !turn.over && !isEcho(t) && !isFiller(t)) interrupt();   /* 辨識出真的字才算插話 */ }
function onCommit(t, lastPartialAt) { showPartial(''); if (foreign(t)) { Dbg.log('stt', '丟掉外語辨識：' + t); return; }
  if (!meaningful(t) || (turn && !turn.over && (isEcho(t) || isFiller(t)))) { if (meaningful(t)) Dbg.log('stt', '忽略（' + (isFiller(t) ? '附和詞' : '回音') + '）：' + t); return; }
  lat = { t0: now(), vad: lastPartialAt ? now() - lastPartialAt : null };
  userSay(t, true); }
function userSay(t, voice) { clearTimeout(contT); contN = 0; if (turn && !turn.over) interrupt();
  addMsg('u', t); pushHist('user', t); if (!voice) lat = { t0: now() }; startTurn(); }
function interrupt() { if (!turn || turn.over) return; Dbg.log('brain', '被打斷'); const T = turn; T.over = true; T.cut = true;
  try { T.ac.abort(); } catch (e) {} T.tts.cancel(); Player.flush(); Duck.reset();
  const k = heardIndex(T), said = T.saidText, heard = said.slice(0, k).trim(), rest = said.slice(k).trim();
  Dbg.log('brain', '學生聽到第 ' + norm(said.slice(0, k)).length + '／' + norm(said).length + ' 字');
  const put = x => { if (T.histE && hist.includes(T.histE) && T.histE.content.endsWith(T.histTxt)) T.histE.content = T.histE.content.slice(0, -T.histTxt.length) + x; else pushHist('assistant', x); };   /* 大腦已經寫進紀錄的話改寫成「聽到／沒聽到」，不要再加一次 */
  if (heard || T.tags.length) { put((T.tags.join('') + heard).trim() + (rest ? '（學生聽到這裡就插話了。後面這段他沒聽到，之後需要的話再講：' + rest + '）' : '（講到這裡被學生打斷）'));
    if (T.el) { T.el.innerHTML = esc(heard) + (rest ? '<span class="nh">' + esc(rest) + '</span>' : ''); T.el.classList.add('cut'); } }
  else { if (rest) put('（還沒開口就被學生打斷。原本要講：' + rest + '）'); if (T.el) T.el.remove(); }
  refreshStatus(); }

/* 算出學生實際聽到老師講到第幾個字（回傳 saidText 的位置） */
function heardIndex(T) { const said = T.saidText; if (!T.heard || !T.playT0) return 0;
  const el = now() - T.playT0 - 250; if (el <= 0) return 0;
  let n;   /* 聽到的「非空白、非符號」字數 */
  if (T.marks.length) n = norm(T.marks.filter(m => m.t <= el).map(m => m.c).join('')).length;
  else n = Math.round(norm(said).length * Math.min(1, el / Math.max(1, T.aud)));
  let c = 0; for (let i = 0; i < said.length; i++) { if (norm(said[i])) { if (c >= n) return i; c++; } } return said.length; }
function startTurn(cont) {
  const T = turn = { ac: new AbortController(), over: false, cut: false, heard: false, llmDone: false, ttsDone: false, next: false, raw: '', pend: '', saidText: '', spoken: '', tags: [], el: null, since: 0, marks: [], aud: 0, playT0: 0, segs: [], pk: [], pcm: [] };
  Duck.reset();
  T.tts = TTS.begin((a, al) => { if (turn !== T || T.cut) return; Player.push(a, 24000);
    /* 記下每個字在這回合聲音裡的時間，被打斷時算出學生聽到哪裡；也給斷句檢測用 */
    if (al && al.chars) al.chars.forEach((c, k) => T.marks.push({ t: T.aud + (al.charStartTimesMs[k] || 0), d: (al.charDurationsMs || [])[k] || 0, c }));
    const ms = (a.length * 3 / 4) / 2 / 24; T.pk.push({ at: now(), ms, from: T.aud }); T.pcm.push(a); T.aud += ms; }, () => { T.ttsDone = true; Player.end(); checkTurnEnd(); Breaks.check(T); });
  refreshStatus();
  brain(T).catch(e => { if (T.cut) return; Dbg.set('brain', '失敗：' + (e.message || e), true); addMsg('sys', e.message || '大腦沒有回應'); T.llmDone = true; T.tts.end(); if (!T.saidText) { T.ttsDone = true; } checkTurnEnd(); });
}
function say(T, s) { if (!s) return; T.saidText += s; if (!T.el) T.el = addMsg('a', ''); T.el.textContent = T.saidText.trim(); log.scrollTop = 1e9;
  const sp = speakable(s); T.spoken += s; T.since += sp.length;   /* spoken 留原字（繁體），給回音判斷比對 */
  /* 斷句送念：第一句要快（第一個逗號或句號就送），之後累積到 40 字以上的句尾才送一次，
     讓念稿拿到整段話、語調連貫（切太碎會一個音一個音、銜接不順）；回合結束再把剩下的送出 */
  const end = /[。！？!?；;\n]/.test(sp), clause = /[，,、：:]/.test(sp);
  const brk = !T.flushed && LS.get('tri_first', '1') === '1' && (end || clause) && T.since >= 6;   /* 之後不再切，回合結束一次送完：每切一刀就是一個斷句點 */
  if (!brk) { T.tts.text(sp, false); return; }
  /* 切在標點後面，不要把下一句的開頭（例如「導數就｜是」）黏進第一段 */
  let i = -1; for (let k = sp.length - 1; k >= 0; k--) if (/[，,、：:。！？!?；;\n]/.test(sp[k])) { i = k; break; }
  const head = sp.slice(0, i + 1), tail = sp.slice(i + 1);
  T.tts.text(head, true); if (tail) T.tts.text(tail, false); T.since = tail.length; T.flushed = true; T.segs.push(T.spoken.length - tail.length); }
/* 串流分流：一般文字→念稿；<draw>…</draw>／<edit>…</edit>→畫圖；<next/>→接著講 */
function feed(T, chunk, final) { T.pend += chunk;
  for (;;) { const i = T.pend.indexOf('<'); if (i < 0) { say(T, T.pend); T.pend = ''; return; }
    if (i > 0) { say(T, T.pend.slice(0, i)); T.pend = T.pend.slice(i); }
    const r = T.pend; let m;
    if ((m = r.match(/^<next\s*\/?>/))) { T.next = true; T.pend = r.slice(m[0].length); continue; }
    if ((m = r.match(/^<(draw|edit)>([\s\S]*?)<\/\1>/))) { T.tags.push(m[0]); T.pend = r.slice(m[0].length); Draw.ask(m[2].trim(), m[1] === 'edit', T); continue; }
    const maybe = /^<(d(r(aw?)?)?|e(d(it?)?)?|n(e(xt?)?)?)?$/.test(r) || /^<(draw|edit)>/.test(r) || /^<next\s*\/?$/.test(r);
    if (maybe && !final && r.length < 1200) return;
    say(T, r[0]); T.pend = r.slice(1); } }
async function brain(T) { const k = kC(); Dbg.set('brain', '送出（' + (MODELS[BRAIN_M()] || BRAIN_M()) + '，對話 ' + hist.length + ' 則）'); if (!k) throw new Error('還沒設定 Anthropic 金鑰（右上角設定）');
  const tmo = setTimeout(() => T.ac.abort(), 60000);
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: T.ac.signal,
    headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: BRAIN_M(), max_tokens: 700, stream: true, system: [{ type: 'text', text: SYS, cache_control: { type: 'ephemeral' } }], messages: hist.map(m => ({ role: m.role, content: m.content })), output_config: { effort: 'low' } }) })
    .catch(e => { clearTimeout(tmo); if (T.cut) return null; throw new Error('連不到大腦服務'); });
  if (!r) return;
  if (!r.ok) { clearTimeout(tmo); let d = ''; try { d = (await r.json()).error.message; } catch (e) {} Dbg.set('brain', '錯誤 ' + r.status + ' ' + d, true); throw new Error(r.status === 401 ? 'Anthropic 金鑰無效' : r.status === 429 ? '大腦服務忙線，稍後再試' : '大腦服務錯誤 ' + r.status + ' ' + d); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', first = true;
  const drain = () => { let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) continue;
      let j; try { j = JSON.parse(d); } catch (e) { continue; }
      if (j.type === 'message_delta' && j.delta && j.delta.stop_reason) Dbg.log('brain', '結束原因 ' + j.delta.stop_reason); if (j.type === 'error') Dbg.set('brain', '串流錯誤 ' + JSON.stringify(j.error).slice(0, 200), true);
      if (j.type === 'content_block_delta' && j.delta && j.delta.text) { if (first) { first = false; markLat('tok'); Dbg.set('brain', '開始回答'); } T.raw += j.delta.text; feed(T, j.delta.text, false); } } };
  try { for (;;) { const { value, done } = await rd.read(); if (done || T.cut) break; buf += dec.decode(value, { stream: true }).replace(/\r/g, ''); drain(); } }
  catch (e) { if (!T.cut) throw e; } finally { clearTimeout(tmo); }
  if (T.cut) return;
  buf += '\n\n'; drain(); feed(T, '', true);
  Dbg.log('brain', '內容：' + T.raw.replace(/\s+/g, ' ').slice(0, 160)); Dbg.set('brain', '回答完（' + T.raw.length + ' 字' + (T.tags.length ? '，畫圖 ' + T.tags.length : '') + (T.next ? '，接著講' : '') + '）'); T.llmDone = true; T.histTxt = (T.tags.join('') + T.saidText).trim() || '（畫圖）'; T.histE = pushHist('assistant', T.histTxt);
  if (T.spoken.trim()) T.tts.end(); else { T.tts.cancel(); T.ttsDone = true; }
  checkTurnEnd(); }
/* 斷句檢測：一回合念完後找出聽起來會斷的地方
   1. 切段點：送念稿時每切一刀，前後兩段是分開合成的，語調會斷
   2. 字中間的空白：兩個字之間停頓太久（不是標點卻停 >250ms、標點停 >800ms）
   3. 聲音供不上：下一包聲音到的時候，前面的聲音已經播完（會聽到空檔）
   每回合留一份老師聲音，可在檢查面板下載回放對照 */
const Breaks = (() => { let last = null;
  function check(T) { if (!T.pk.length) return; const out = [], sp = T.spoken;
    T.segs.forEach(i => out.push('切段：「…' + sp.slice(Math.max(0, i - 6), i) + '｜' + sp.slice(i, i + 6) + '…」'));
    const P = /[，,。！？!?；;、：:\s]/;
    for (let k = 0; k + 1 < T.marks.length; k++) { const a = T.marks[k], b = T.marks[k + 1]; const g = b.t - (a.t + a.d); const pu = P.test(a.c);
      if ((!pu && g > 250) || (pu && g > 800)) out.push((pu ? '標點後停太久 ' : '字中間停頓 ') + Math.round(g) + 'ms：「' + T.marks.slice(Math.max(0, k - 4), k + 1).map(m => m.c).join('') + '｜' + T.marks.slice(k + 1, k + 5).map(m => m.c).join('') + '」'); }
    const t0 = T.pk[0].at + 250; for (let k = 1; k < T.pk.length; k++) { const due = t0 + T.pk[k].from; const late = T.pk[k].at - due; if (late > 40) out.push('聲音供不上 ' + Math.round(late) + 'ms（第 ' + (k + 1) + ' 包）'); }
    last = { pcm: T.pcm.slice(), text: sp };
    Dbg.log('tts', '斷句檢測：' + (out.length ? out.length + ' 處' : '沒有發現'), out.length > 0); out.forEach(x => Dbg.log('tts', '　' + x, true)); }
  function wav() { if (!last) return null; const parts = last.pcm.map(b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; });
    const n = parts.reduce((x, u) => x + u.length, 0), h = new DataView(new ArrayBuffer(44)); const w = (o, t) => { for (let i = 0; i < t.length; i++) h.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); h.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, 24000, true); h.setUint32(28, 48000, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, n, true);
    return new Blob([h, ...parts], { type: 'audio/wav' }); }
  return { check, wav }; })();
function checkTurnEnd() { const T = turn; if (!T || T.over || !T.llmDone || !T.ttsDone || Player.busy()) return;
  T.over = true; refreshStatus();
  if (T.next && STT.on && contN < 6) { contT = setTimeout(() => { if (turn !== T) return; contN++; lat = {}; pushHist('user', '（學生在聽，沒有插話。接著講下一段。）'); startTurn(true); }, 250); } }

/* ---------- 黑板：畫圖模型寫 Kinema 場景，邊寫邊演 ---------- */
const KT = () => document.documentElement.dataset.ui === 'dark'
  ? { dark: true, glow: 0.15, bg: '#27272b', ink: '#ececef', blue: '#86a8dc', yellow: '#d9c07a', green: '#86bf98', red: '#e09a92', teal: '#7cc0b4', gold: '#c9a052', purple: '#ab98cf', grey: '#8d8d96', font: 'system-ui,"Noto Sans TC",sans-serif', lw: 2.2, radius: 10 }
  : { dark: false, glow: 0, bg: '#f4f4f5', ink: '#111113', blue: '#2563eb', yellow: '#e8590c', green: '#0f9d58', red: '#dc2626', teal: '#0891b2', gold: '#ca8a04', purple: '#9333ea', grey: '#80838a', font: 'system-ui,"Noto Sans TC",sans-serif', lw: 2.2, radius: 10 };
/* 畫圖提示詞：依這堂課的科目挑學科元件包（K.pickPacks），只把用得到的專用元件寫進提示詞；同一組包快取 */
const DSYS = {}; let lastPacks = [];
const PACK_TIP = '\n\n# 學科元件怎麼用\n上面的學科示意圖演員（科目專用元件）會自己排版、接線、避開重疊：優先用它們，只寫高階描述（元件、數值、名稱），不要自己擺位置。專用元件已經畫出來的東西（座標軸、標籤、公式、結論文字）不要再用 dot／line／formula／text 另外畫一次；側欄最多補一句重點。用 {set:id, step:k} 分段出現、{set:id, hl:\'部位\'} 強調。沒有剛好適合的專用元件時，用通用元件（mindmap、process、cycle、cards、timeline 等）或 box／circle／line／text 臨機組合，一樣要清楚、不重疊。';
function packIds(req) { const K = window.Kinema; if (!K || !K.pickPacks || LS.get('tri_packs', '1') === '0') return null;
  const ctx = hist.filter(m => m.role === 'user').slice(-3).map(m => m.content).join(' ');
  try { return K.pickPacks(ctx + ' ' + req, { prefer: lastPacks }); } catch (e) { return null; } }
function drawSys(req) { const ids = packIds(req), key = ids ? ids.slice().sort().join(',') : '*'; if (ids) lastPacks = ids;
  if (DSYS[key]) return DSYS[key]; let cat = '';
  try { cat = (ids ? Kinema.describe(['concept'].concat(ids)) : Kinema.describe()).replace(/- \*\*burst\*\*[^\n]*\n[^\n]*\n?/, '') + (ids ? PACK_TIP : ''); } catch (e) {}
  const t = `你是教學動畫的編劇。老師正在用語音講課，會給你一段要畫的說明，你寫一份 Kinema 場景，由動畫引擎邊寫邊演。你只決定「有什麼演員、每一步發生什麼」；長相、排版、取景、物理、配色、不重疊都由引擎負責。

# 輸出格式（嚴格）
只輸出一個 JSON 物件：{"title":…,"actors":[…],"steps":[…]}，照這個順序寫（畫面會邊寫邊演）。不要任何說明文字，不要 markdown 程式碼框。
- JSON 字串裡的反斜線要寫兩個（TeX 的 \\frac 寫成 "\\\\frac"）。
- 一律繁體中文、台灣用語。

# 一塊黑板（可能橫的或直的）
- 一個場景只講一件事。演員 3～6 個，步驟 3～6 步。寧可少，不要擠。
- 老師會用語音講解，畫面上不放字幕：steps 裡不要寫 caption，只寫 do。
- 字少：title 12 字內；側欄最多一條式子加兩條重點。文字、標籤、式子、圖形不可以互相重疊。
- 顏色要鮮明：不同角色用不同色名（blue、yellow、green、red、teal、gold、purple），只用色名。
- 你寫多少字，學生就等多久：省略預設值，整份以 300～700 字為目標。不要自己算像素、圖表類演員不要給 at。
- 第一步就讓主要的東西出現（越快有畫面越好），再開始動。會變的數值用 readout。
- 一定要有會動的圖，不可以只放一張文字卡。抽象概念也畫成圖：比喻的圖形（方塊、圓、箭頭、流程、左右對比、長條、數線、時間軸）讓東西出現、移動、變化；文字只當標籤。
- 數學要正確：函數、數值、標籤要跟說明一致。
- 絕對不要用表情符號。風格沉穩，不要爆開、閃爍的特效。

# 例
{"title":"割線變切線","actors":[{"id":"ax","type":"axes","x":[-1,4],"y":[-1,9]},{"id":"f","type":"plot","fn":"x^2"},{"id":"s","type":"secant","a":1,"h":1.5}],"steps":[{"do":[{"show":"all"}]},{"do":[{"set":"s","h":0.01,"dur":2.5}]}]}

${cat}`; DSYS[key] = t; Dbg.log('draw', '學科包：' + (ids ? ids.join('、') || '通用' : '全部') + '（提示詞 ' + t.length + ' 字）'); return t; }
async function haiku(messages, onText, signal, sys) { const k = kC();
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: DRAW_M(), max_tokens: 3000, stream: true, system: [{ type: 'text', text: sys, cache_control: { type: 'ephemeral' } }], messages, output_config: { effort: 'low' } }) });
  if (!r.ok) throw new Error(r.status === 401 ? '金鑰無效' : r.status === 429 ? '畫圖服務忙線' : '畫圖服務錯誤 ' + r.status);
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
  const drain = () => { let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const d = blk.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (!d) continue;
      let j; try { j = JSON.parse(d); } catch (e) { continue; } if (j.type === 'content_block_delta' && j.delta && j.delta.text) { text += j.delta.text; onText && onText(j.delta.text); } } };
  for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }).replace(/\r/g, ''); drain(); }
  buf += '\n\n'; drain(); return text; }
const parseSpec = t => { const s = Kinema.partialJSON(String(t || '')); return s && Array.isArray(s.actors) && s.actors.length ? s : null; };
const check = spec => { try { const v = Kinema.validate(JSON.parse(JSON.stringify(spec))); return v.ok ? '' : (v.errors || []).slice(0, 5).join('；') || '沒通過檢查'; } catch (e) { return '場景格式錯誤'; } };
/* 本機修正（取自沙盒 PR 113 的 A）：演員名稱照引擎建議改、太長的算式按等號拆開、側欄文字移位縮小；修好就不重畫 */
function splitTex(t) { const parts = String(t).split('='); if (parts.length <= 3) return null; const L = []; let cur = parts[0], n = 0; for (let i = 1; i < parts.length; i++) { if (n >= 2) { L.push(cur); cur = '=' + parts[i]; n = 1; } else { cur += '=' + parts[i]; n++; } } L.push(cur); return L.length > 1 ? L : null; }
function addRef(steps, id, ids) { const walk = v => { if (Array.isArray(v)) { const i = v.indexOf(id); if (i >= 0) v.splice(i + 1, 0, ...ids); v.forEach(walk); return v; } if (v && typeof v === 'object') { for (const k in v) { if (v[k] === id && k !== 'id') v[k] = [id, ...ids]; else walk(v[k]); } } return v; }; walk(steps); }
function quickFix(spec, err) { if (!spec || !Array.isArray(spec.actors) || !err || /不是合法|格式錯誤/.test(err)) return null; const s = JSON.parse(JSON.stringify(spec)); let n = 0;
  String(err).replace(/actors\[(\d+)\][^「]*沒有「([^」]+)」這種演員，是不是\s*([A-Za-z0-9_]+)/g, (m, i, bad, good) => { const a = s.actors[+i]; if (a && a.type === bad) { a.type = good; n++; } return m; });
  String(err).replace(/([A-Za-z0-9_\-]+) 的算式太長/g, (m, id) => { const k = s.actors.findIndex(a => a && a.id === id); const a = s.actors[k]; if (!a) return m; const key = a.tex != null ? 'tex' : (a.text != null ? 'text' : null); if (!key) return m; const L = splitTex(a[key]);
    if (!L) { a.size = Math.max(0.7, (+a.size || 1) * 0.8); n++; return m; } a[key] = L[0]; const ids = []; L.slice(1).forEach((t, j) => { const b = JSON.parse(JSON.stringify(a)); b.id = id + '_' + (j + 2); b[key] = t; delete b.at; ids.push(b.id); s.actors.splice(k + 1 + j, 0, b); }); if (Array.isArray(s.steps)) addRef(s.steps, id, ids); n++; return m; });
  (s.actors || []).forEach(a => { if (!a) return; if ((a.type === 'text' || a.type === 'formula' || a.type === 'list') && a.at && /超出|重疊|蓋到/.test(err)) { delete a.at; a.in = 'side'; n++; } });
  return n && !check(s) ? s : null; }
const keyPhrase = req => { let s = String(req || '').replace(/^(畫|請|幫我|用動畫)?(畫|展示|說明|講解|示範|呈現)?(一張|一個)?/, '').split(/[。，,；;\n]/)[0].trim(); if (s.length > 18) s = s.slice(0, 18) + '…'; return s || '下一張圖'; };
const Draw = (() => { let seq = 0, ac = null, cur = null, player = null; const stage = $('stage'); const cache = new Map();
  function mount() { $('empty') && $('empty').remove(); const old = cur; const m = document.createElement('div'); m.className = 'kin'; stage.appendChild(m); cur = m;
    const op = player; player = null;
    if (old) { old.classList.add('old'); setTimeout(() => { try { op && op.destroy(); } catch (e) {} old.remove(); }, 400); } return m; }
  function busy(on, t) { let b = stage.querySelector('.busy'); if (!on) { b && b.remove(); return; } if (!b) { b = document.createElement('div'); b.className = 'busy'; stage.appendChild(b); } b.textContent = t; }
  /* 佔位卡（沙盒 12）：叫圖的瞬間先出標題卡，畫面不空白；第一個演員寫完就先上板（沙盒 10／PR 113 的 B），步驟到了再換成正式播放 */
  function early(m, req) { const ph = document.createElement('div'); ph.className = 'ph'; ph.innerHTML = '<b>' + esc(keyPhrase(req)) + '</b><div class="shim"></div><div class="shim" style="width:45%"></div>'; m.appendChild(ph);
    let pv = null, pvBox = null, na = 0, lastT = 0, buf = '';
    return { t0: now(), feed(ch, st) { buf += ch;
        if (st.player) { if (ph.isConnected) ph.remove(); if (pvBox) { try { pv && pv.destroy(); } catch (e) {} pvBox.remove(); pvBox = null; pv = null; } return; }
        const sp = Kinema.partialJSON(buf); if (!sp || !Array.isArray(sp.actors)) return;
        const A = sp.actors.slice(0, -1).filter(a => a && a.type && a.type !== 'title'); if (!A.length || A.length <= na || now() - lastT < 250) return;
        const spec = { title: sp.title || '', actors: sp.actors.slice(0, -1), steps: [{ do: [{ show: 'all' }] }] }; if (check(spec)) return;
        try { if (!pvBox) { pvBox = document.createElement('div'); pvBox.className = 'kin'; stage.appendChild(pvBox); } else { try { pv && pv.destroy(); } catch (e) {} pvBox.innerHTML = ''; }
          pv = Kinema.play(pvBox, spec, { theme: KT(), print: false }); na = A.length; lastT = now(); if (ph.isConnected) ph.remove(); if (!this.t) { this.t = 1; Dbg.log('draw', '第一個演員上板（叫圖後 ' + ((now() - this.t0) / 1000).toFixed(2) + ' 秒）'); } } catch (e) {} },
      done() { if (ph.isConnected) ph.remove(); if (pvBox) { try { pv && pv.destroy(); } catch (e) {} pvBox.remove(); pvBox = null; } } }; }
  async function ask(req, edit, T) { if (!kC()) return; const my = ++seq; try { ac && ac.abort(); } catch (e) {} ac = new AbortController(); const sig = ac.signal;
    const base = edit && api.spec ? api.spec : null;
    const ckey = base ? '' : req.replace(/\s+/g, '');
    if (ckey && cache.has(ckey)) { const spec = cache.get(ckey); const m = mount(); player = Kinema.play(m, JSON.parse(JSON.stringify(spec)), { theme: KT(), print: false }); api.spec = spec; Dbg.set('draw', '同一張圖，直接拿出來：' + (spec.title || '')); return; }
    const ctx = hist.slice(-4).map(m => (m.role === 'user' ? '學生：' : '老師：') + m.content.replace(/<[^>]+>[^<]*<\/[^>]+>/g, '')).join('\n').slice(-600);
    const user = (base ? '在現有的動畫上修改，不是畫新的。要求：' + req + '\n\n現有的場景：\n' + JSON.stringify(base) + '\n\n原本的演員與步驟照抄保留，只新增或修改要求裡說的；新的動作加在 steps 最後面。輸出完整的新場景。' : '要畫的內容：' + req) + (ctx ? '\n\n（參考：最近的對話）\n' + ctx : '');
    busy(true, base ? '改圖中' : '畫圖中'); Dbg.set('draw', (base ? '改圖（' : '畫圖（') + (MODELS[DRAW_M()] || DRAW_M()) + '）：' + req.slice(0, 80));
    let st = null, broken = false, m = null, ea = null;
    try {
      const sys = drawSys(req);
      if (!base) { m = mount(); st = Kinema.stream(m, { theme: KT(), print: false }); ea = early(m, req); }
      const td = now(); let fch = 0;
      const text = await haiku([{ role: 'user', content: user }], ch => { if (!fch) { fch = 1; Dbg.log('draw', '開始收到圖（' + ((now() - td) / 1000).toFixed(2) + ' 秒）'); } if (my !== seq || broken || !st) return; try { st.push(ch); } catch (e) { broken = true; } try { ea && ea.feed(ch, st); } catch (e) {} }, sig, sys);
      if (my !== seq) return;
      let spec = parseSpec(text), err = spec ? check(spec) : '不是合法的 JSON 場景';
      if (err) { const f = quickFix(spec, err); if (f) { Dbg.log('draw', '本機修正，不重畫（' + err.slice(0, 40) + '）'); spec = f; err = ''; broken = true; } }
      if (err) { Dbg.log('draw', '沒過檢查，重畫：' + err.slice(0, 80), true); const t2 = await haiku([{ role: 'user', content: user }, { role: 'assistant', content: text || '（空）' }, { role: 'user', content: '這份場景沒通過引擎檢查：' + err + '\n照訊息修正，只輸出修正後的完整 JSON 物件。' }], null, sig, sys);
        if (my !== seq) return; spec = parseSpec(t2); err = spec ? check(spec) : '不是合法的 JSON 場景'; broken = true; if (err) throw new Error('這張圖沒畫成功'); }
      api.spec = spec; if (ckey) cache.set(ckey, spec);
      ea && ea.done();
      if (st && !broken) { try { st.end(); player = st.player; } catch (e) { broken = true; } }
      if (broken || !st || !player) { try { st && st.player && st.player.destroy(); } catch (e) {} if (!m) m = mount(); else { m.innerHTML = ''; } player = Kinema.play(m, JSON.parse(JSON.stringify(spec)), { theme: KT(), print: false }); }
      busy(false); Dbg.set('draw', '完成：' + (spec.title || '') + '（叫圖後 ' + ((now() - td) / 1000).toFixed(1) + ' 秒）' + (broken ? '（修正後重播）' : ''));
    } catch (e) { try { ea && ea.done(); } catch (x) {} if (!sig.aborted && my === seq) Dbg.set('draw', '失敗：' + (e.message || e), true); if (sig.aborted || my !== seq) return; console.warn('draw', e); busy(true, e.message || '這張圖沒畫成功'); setTimeout(() => my === seq && busy(false), 3000); try { st && st.player && st.player.destroy(); } catch (x) {} }
  }
  const api = { spec: null, ask, replay() { if (!api.spec || !cur) return; try { player && player.destroy(); } catch (e) {} cur.innerHTML = ''; player = Kinema.play(cur, JSON.parse(JSON.stringify(api.spec)), { theme: KT(), print: false }); },
    clear() { seq++; try { ac && ac.abort(); } catch (e) {} try { player && player.destroy(); } catch (e) {} player = null; cur = null; api.spec = null; stage.innerHTML = '<div class="empty" id="empty">按下麥克風直接說話。</div>'; } };
  return api; })();

/* ---------- 通話開關 ---------- */
async function startCall() {
  if ((!kE() && (STT_P() !== 'dg' || TTS_P() === 'el')) || !kC()) { openSet(); toast('先貼上金鑰'); return; }
  if (TTS_P() === 'mm' && !kM()) { openSet(); toast('念稿選了 MiniMax，先貼上 MiniMax 金鑰'); return; }
  if (TTS_P() === 'dg' && !kD()) { openSet(); toast('念稿選了 Deepgram，先貼上 Deepgram 金鑰'); return; }
  if (STT_P() === 'dg' && !kD()) { openSet(); toast('聽寫選了 Deepgram，先貼上 Deepgram 金鑰'); return; }
  status('連線中', '');
  try { await openAudio(); await openMic(); TTS.warm(); await STT.start(); document.body.classList.add('on'); $('mic').innerHTML = ic('stop'); $('mic').setAttribute('aria-label', '結束通話'); refreshStatus();
    if (!hist.length) addMsg('sys', '已連線，直接說話'); }
  catch (e) { console.warn(e); stopCall(); const n = e && e.name; addMsg('sys', { NotAllowedError: '麥克風被拒絕：到瀏覽器的網站設定改成允許', NotReadableError: '麥克風被別的程式占用', NotFoundError: '找不到麥克風' }[n] || (e.message || '開不起來')); }
}
function stopCall() { STT.close(); closeMic(); clearTimeout(contT); interrupt(); document.body.classList.remove('on'); $('mic').innerHTML = ic('mic'); $('mic').setAttribute('aria-label', '開始通話'); showPartial(''); refreshStatus(); }
$('mic').onclick = () => STT.on ? stopCall() : startCall();
function sendTyped() { Dbg.log('page', '打字送出'); const v = $('q').value.trim(); if (!v) return; $('q').value = ''; if (!kC()) { openSet(); return; }
  (async () => { try { await openAudio(); } catch (e) {} if (TTS_P() === 'dg' ? kD() : TTS_P() === 'mm' ? kM() : kE()) TTS.warm(); userSay(v, false); })(); }
$('go').onclick = sendTyped; $('q').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendTyped(); } };
$('bClr').onclick = () => { interrupt(); hist = []; log.innerHTML = ''; $('lat').textContent = ''; Draw.clear(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && STT.on) setTimeout(() => { if (document.hidden && STT.on) stopCall(); }, 60000); });
setTheme(document.documentElement.dataset.ui); refreshStatus();
window.TRI = { hist: () => hist, turn: () => turn, feed, Draw, onPartial, onCommit };
