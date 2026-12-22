/* cine2／app.js：3D 測試版頁面。問一題 → 模型邊寫、第一格一寫完就播 → 3D 舞台與 2D 看板一起換格。 */
import { Stage } from './stage.js';
import { Screen } from './screen.js';
import { buildRig } from './rigs.js';
import { findModel } from './rigs-math.js';
import { step, usable, readSec, scan } from './lesson.js';
import { system } from './prompt.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const B = document.body; let dark = Q.has('dk') ? Q.get('dk') === '1' : get('c3_dark') === '1', mute = Q.has('mute') || get('c3_mute') === '1';
const LOG = []; const log = (m) => { LOG.push(m); console.log('[3D 測試版]', m); };
const stage = new Stage($('world'), { dark, log, manual: Q.has('manual') }), screen = new Screen($('screens'), { dark, log });

/* ---------- 版面：直式上下、橫式左右；3D 與看板的比例固定，換格時平滑滑過去 ---------- */
function layout() { const W = $('main').clientWidth, H = $('main').clientHeight, tall = W < 700 || H > W * 1.15, g = 12; const side = tall ? { x: g, y: Math.round(H * 0.56), w: W - 2 * g, h: Math.round(H * 0.44) - g } : { x: Math.round(W * 0.54), y: g, w: Math.round(W * 0.46) - g, h: H - 2 * g }; screen.layout(side, { x: g, y: g, w: W - 2 * g, h: H - 2 * g }); return tall ? { x: 0, y: 0, w: W, h: Math.round(H * 0.56) } : { x: 0, y: 0, w: Math.round(W * 0.54), h: H }; }
const rects = () => { const half = layout(), W = $('main').clientWidth, H = $('main').clientHeight; return { half, full: { x: 0, y: 0, w: W, h: H } }; };

/* ---------- 播放 ---------- */
const P = { frames: [], raw: 0, fi: -1, done: true, paused: false, tok: 0, title: '', t: 0, ask: '' };
function apply(fi, jump) { const f = P.frames[fi]; if (!f) return; P.fi = fi; const R = rects(); if (f.world) { stage.setRect(f.mode === 'both' ? R.half : R.full, fi ? 0.8 : 0); $('world').classList.remove('off'); stage.show(f.world, { hl: f.hl, view: f.view, dur: jump || fi === 0 ? 0 : undefined }); } else $('world').classList.add('off'); screen.goto(fi); screen.show(f.mode === 'both' ? 'side' : f.mode === 'flat' ? 'full' : 'off'); $('say').textContent = f.say + (P.done && fi === P.frames.length - 1 && P.ask ? ' ' + P.ask : ''); dots(); }
function dots() { const n = P.frames.length; $('dots').innerHTML = ''; for (let i = 0; i < n; i++) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', '第 ' + (i + 1) + ' 格'); b.className = i === P.fi ? 'on' : ''; b.onclick = () => go(i); $('dots').appendChild(b); } if (!P.done) { const s = document.createElement('i'); $('dots').appendChild(s); } $('prev').disabled = P.fi <= 0; $('next').disabled = P.fi >= n - 1; B.classList.toggle('paused', P.paused); B.classList.toggle('ended', P.done && P.fi === n - 1 && P.over); }
let voice = null; const synth = window.speechSynthesis; const pick = () => { try { const v = synth.getVoices(); voice = v.find(x => /zh[-_]TW/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null; } catch (e) {} }; if (synth) { pick(); synth.onvoiceschanged = pick; }
const speakText = (s) => s.replace(/[（(][^）)]*[）)]/g, '').replace(/m\/s²/g, '公尺每秒平方').replace(/m\/s/g, '公尺每秒').replace(/°/g, '度').replace(/≈/g, '大約').replace(/=/g, '等於');
function talk(f, tok) { const min = readSec(f.say) * 1000, t0 = performance.now(); return new Promise((ok) => { let done = false; const end = () => { if (done) return; done = true; ok(); }; const poll = () => { if (tok !== P.tok) return end(); if (P.paused) { setTimeout(poll, 200); return; } const el = performance.now() - t0; if (!f._speaking && el > (f._spoke ? 1200 : min)) return end(); if (el > min * 2.2 + 4000) return end(); setTimeout(poll, 100); };
    f._speaking = false; f._spoke = false; if (!mute && synth && voice && f.say) { try { synth.cancel(); const u = new SpeechSynthesisUtterance(speakText(f.say)); u.voice = voice; u.lang = voice.lang; u.rate = 1.05; f._speaking = true; const st = setTimeout(() => { if (!f._spoke) f._speaking = false; }, 1500); u.onstart = () => { f._spoke = true; clearTimeout(st); }; u.onend = u.onerror = () => { f._speaking = false; }; synth.speak(u); } catch (e) { f._speaking = false; } } poll(); }); }
async function run(from) { const tok = ++P.tok; P.over = false; for (let i = from; ; i++) { while (i >= P.frames.length) { if (P.done || tok !== P.tok) { if (tok === P.tok) { P.over = true; dots(); } return; } await new Promise(r => setTimeout(r, 80)); } if (tok !== P.tok) return; apply(i); await talk(P.frames[i], tok); if (tok !== P.tok) return; } }
function go(i) { try { synth && synth.cancel(); } catch (e) {} P.paused = false; run(Math.max(0, Math.min(P.frames.length - 1, i))); }
/* 素材庫的實物：先查有沒有，沒有就當成不能用，改放 2D */
const MODEL = new Map(); const finds = (w) => [].concat(w || []).filter(x => x && x.kind === 'model').flatMap(x => (Array.isArray(x.items) && x.items.length ? x.items : [x]).map(i => String(i.find || '')));
const can = (w) => { for (const f of finds(w)) if (!MODEL.get(f)) return '素材庫沒有「' + f + '」'; try { for (const s of [].concat(w)) buildRig(s, dark); return null; } catch (e) { return e.message; } };
let queue = Promise.resolve();
function add(f) { const need = finds(f.world).filter(x => !MODEL.has(x)), tk = P.gen; queue = queue.then(async () => { for (const x of need) MODEL.set(x, await findModel(x).catch(() => null)); if (tk === P.gen) push(f); }).catch(e => log(e.message)); return queue; }
function push(f) { const p = P.frames[P.frames.length - 1]; P.frames.push(step(p, f, { can, log })); screen.set(P.frames); if (P.frames.length === 1) { P.first = (performance.now() - P.t0) / 1000; requestAnimationFrame(() => requestAnimationFrame(() => { P.first = (performance.now() - P.t0) / 1000; $('ms').textContent = '第一格 ' + P.first.toFixed(1) + ' 秒'; log('第一格 ' + P.first.toFixed(2) + ' 秒'); })); B.classList.add('live'); B.classList.remove('think'); run(0); } dots(); }
function reset() { P.tok++; P.gen = (P.gen || 0) + 1; try { synth && synth.cancel(); } catch (e) {} P.frames = []; P.fi = -1; P.raw = 0; P.done = false; P.paused = false; P.over = false; P.title = ''; P.ask = ''; screen.reset(); stage.clear(); stage.title = ''; $('say').textContent = ''; $('ms').textContent = ''; $('err').textContent = ''; dots(); }

/* ---------- 吃模型的輸出（邊寫邊收，寫完整一格就播一格） ---------- */
function feed(text) { const j = scan(text); if (j.title && !P.title) { P.title = j.title.slice(0, 20); $('ttl').textContent = P.title; } while (P.raw < j.frames.length) { const f = j.frames[P.raw++]; if (usable(f)) add(f); } if (j.bad) P.bad = j.bad; P.ask = j.ask; }

let ctl = null; const HIST = [];
async function ask(q) { q = String(q || '').trim(); if (!q) return; if (ctl) ctl.abort(); const c = ctl = new AbortController(); reset(); P.t0 = performance.now(); P.q = q; B.classList.add('think', 'asked'); B.classList.remove('live'); $('ttl').textContent = q.length > 22 ? q.slice(0, 22) + '…' : q; let text = '';
  try { const h = HIST.slice(-2).map(x => '問：' + x.q + '\n講過：' + x.says).join('\n'); const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: c.signal, headers: { 'content-type': 'application/json', 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: 'claude-sonnet-5-6', max_tokens: 6000, stream: true, output_config: { effort: 'low' }, system: system(q), messages: [{ role: 'user', content: (h ? '前面講過的（不用重講，學生可能是接著問）：\n' + h + '\n\n' : '') + '學生的問題：' + q }] }) });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) {} throw new Error(m || '伺服器回應 ' + r.status); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l.startsWith('data:')) continue; let e; try { e = JSON.parse(l.slice(5)); } catch (x) { continue; } if (e.type === 'content_block_delta' && e.delta && e.delta.type === 'text_delta') { text += e.delta.text; if (/[}\]]/.test(e.delta.text)) feed(text); } else if (e.type === 'error') throw new Error((e.error && e.error.message) || '連線中斷'); } }
    if (c !== ctl) return; feed(text); await queue; if (c !== ctl) return; if (!P.frames.length) throw new Error('這題沒有產生畫面，請再試一次'); HIST.push({ q, says: P.frames.map(f => f.say).join(' ').slice(0, 300) });
  } catch (e) { if (e.name === 'AbortError' || c !== ctl) return; log('出錯：' + e.message); $('err').textContent = P.frames.length ? '後面的內容沒有收完：' + e.message : e.message; if (!P.frames.length) B.classList.remove('think', 'asked'); }
  finally { if (c === ctl) { P.done = true; B.classList.remove('think'); P.raws = text; dots(); if (P.fi >= 0 && P.ask && P.fi === P.frames.length - 1) $('say').textContent = P.frames[P.fi].say + ' ' + P.ask; } } }
/* 測試用：直接播寫好的分鏡 */
async function play(spec) { if (ctl) { ctl.abort(); ctl = null; } reset(); P.t0 = performance.now(); B.classList.add('asked'); P.title = spec.title || ''; $('ttl').textContent = P.title; P.ask = spec.ask || ''; for (const f of spec.frames) add(f); await queue; P.done = true; dots(); }

/* ---------- 介面 ---------- */
$('form').onsubmit = (e) => { e.preventDefault(); const q = $('q').value; $('q').value = ''; $('q').blur(); ask(q); };
$('prev').onclick = () => go(P.fi - 1); $('next').onclick = () => go(P.fi + 1);
$('pp').onclick = () => { if (P.over) return go(0); P.paused = !P.paused; stage.paused = P.paused; try { P.paused ? synth.pause() : synth.resume(); } catch (e) {} dots(); };
function theme() { B.classList.toggle('dark', dark); document.querySelector('meta[name=theme-color]').content = dark ? '#05070a' : '#ffffff'; }
$('dk').onclick = () => { dark = !dark; put('c3_dark', dark ? '1' : '0'); theme(); stage.setTheme(dark); const f = P.frames[P.fi]; stage.clear(); if (f && f.world) stage.show(f.world, { hl: f.hl, view: f.view, dur: 0 }); screen.theme(dark); };
const mu = () => { B.classList.toggle('mute', mute); $('mu').setAttribute('aria-label', mute ? '打開聲音' : '關掉聲音'); }; $('mu').onclick = () => { mute = !mute; put('c3_mute', mute ? '1' : '0'); if (mute) try { synth.cancel(); } catch (e) {} mu(); };
document.querySelectorAll('#eg button').forEach(b => { b.onclick = () => ask(b.textContent); });
let rz = 0; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { const f = P.frames[P.fi]; const R = rects(); if (f && f.world) stage.setRect(f.mode === 'both' ? R.half : R.full, 0); }, 120); }).observe($('main'));
theme(); mu(); layout(); setTimeout(() => screen.warm('side'), 600);
/* 先開好 3D 著色器，第一格不用等編譯 */
try { stage.show({ kind: 'incline' }, { dur: 0 }); stage.frame(0.01); stage.clear(); } catch (e) { log(e.message); }
if (!Q.has('nosw') && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
window.C3 = { P, stage, screen, ask, play, feed, go, apply, reset, log: LOG };
