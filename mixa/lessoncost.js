/* 每堂課花多少、多快出聲（12/25 Richard 要在測試版自己看：一堂課的費用、秒數、Haiku 有沒有接到話）。
   - 一堂課＝語音連線打開到關掉；斷線 90 秒內接回來算同一堂。
   - 總額用伺服器帳本相減（跟 AI 用量同一份帳，含聽寫、念稿）；同一天別台裝置同時在用會混進來。
     讀不到帳本就用這台自己看到的 Claude 用量估算，畫面上標「估計」。
   - 秒數＝你說完到聽到老師第一個聲音；只算你開口或打字的回合，不算老師自己往下教的。
   只讀數字、不影響上課。存 localStorage mixa_cost，留最近 20 堂。 */
(function () {
  const KEY = 'mixa_cost', GAP = 90000, RATE = 33, PR = { sonnet: [2, 10, .1], haiku: [.1, .5, .01], opus: [4, 20, .2] };
  let L = [], C = null, up = 0;   // C：正在上的這堂
  try { L = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) {}
  const now = () => Date.now(), day = t => new Date(t + 8 * 3600e3).toISOString().slice(0, 10), log = m => { try { window.__triLog.add('費用', m); } catch (e) {} };
  const hk = () => window.__mixHk ? window.__mixHk() : null;
  const fg = () => window.__mixFig ? window.__mixFig() : null;
  /* 伺服器帳本現在的數字（今天各項的點數；1 點＝NT$1） */
  async function led() { try { const Q = window.NTQuota; if (!Q) return null; await Q.refresh(); const v = Q.view(); if (v.src !== 'server') return null; const o = { day: day(now()), pts: v.today.pts, it: {} }; (v.today.items || []).forEach(m => { o.it[m.item] = m.pts; }); return o; } catch (e) { return null; } }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(L.slice(-20))); } catch (e) {} };
  function start() { C = { t: now(), end: 0, on: 0, est: 0, m: {}, sec: [], h0: hk(), f0: fg(), ar: window.__mixAR && window.__mixAR() ? 1 : 0, kd: localStorage.getItem('mixa_kd') === '1' ? 1 : 0 }; const c = C; c.led = led().then(x => { c.l0 = x; }); }
  async function stop() { const c = C; C = null; if (!c) return; if (c.on < 20000 && !c.est) return;
    /* 最後一次呼叫的帳要等一下才記進去 */
    await c.led; await new Promise(r => setTimeout(r, 4000)); const l1 = c.l0 ? await led() : null, r = done(c, l1); L.push(r); if (L.length > 20) L = L.slice(-20); save(); log(text(r)); try { window.NTQuota.repaint && window.NTQuota.repaint(); } catch (e) {} }
  function done(c, l1) { const r = { t: c.t, min: +(c.on / 60000).toFixed(1), est: +(c.est * RATE).toFixed(2), m: c.m, g: c.g, cw: c.cw, tk: c.tk, sec: c.sec.slice(), kd: c.kd, ar: c.ar };
    { const f = fg(), g = c.f0 || { ms: [], k: {} }; if (c.ar && f && f.n > (g.n || 0)) { const ms = f.ms.slice(-(f.n - (g.n || 0))), k = {}; Object.keys(f.k).forEach(x => { const d = f.k[x] - ((g.k || {})[x] || 0); if (d > 0) k[x] = d; }); r.fig = { n: f.n - (g.n || 0), ok: f.ok - (g.ok || 0), re: f.re - (g.re || 0), fb: f.fb - (g.fb || 0), lack: (f.lack || 0) - (g.lack || 0), ms: med(ms), k, w: Object.fromEntries(['rms', 'xms', 'hold', 'gap'].map(q => [q, (f[q] || []).slice(((g[q] || []).length))])) }; } }
    if (c.l0 && l1 && l1.day === c.l0.day && l1.pts >= c.l0.pts) { r.nt = +(l1.pts - c.l0.pts).toFixed(2); r.voice = +['asr', 'tts'].reduce((a, k) => a + (l1.it[k] || 0) - (c.l0.it[k] || 0), 0).toFixed(2); }
    const a = hk(), b = c.h0 || {}; if (a) { r.hk = {}; Object.keys(a).forEach(k => { r.hk[k] = a[k] - (b[k] || 0); }); } return r; }
  const med = s => { if (!s.length) return null; const a = s.slice().sort((x, y) => x - y), n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
  const cost = r => r.nt != null ? r.nt : r.est, hour = r => r.min >= 1 ? Math.round(cost(r) / r.min * 60) : null;
  const n1 = x => x >= 10 ? x.toFixed(0) : x.toFixed(1);
  function parts(r) { const m = med(r.sec), o = []; o.push('約 NT$' + n1(cost(r)) + (r.nt == null ? '（估計，不含聽寫和念稿）' : '')); const h = hour(r); if (h != null) o.push('每小時約 NT$' + h); if (m != null) o.push('說完到出聲 ' + m.toFixed(1) + ' 秒（中位數，' + r.sec.length + ' 次）'); return o; }
  function more(r) { const o = [], S = r.m.sonnet, H = r.m.haiku, f = v => 'NT$' + (v * RATE).toFixed(1);
    if (S) o.push('Sonnet ' + S.n + ' 次' + (r.g ? '（' + Object.entries(r.g).map(x => x[0] + ' ' + x[1]).join('、') + '）' : '') + '：寫快取 ' + f(S.cw) + (r.cw ? '（' + Object.entries(r.cw).map(x => x[0] + ' ' + x[1][0] + ' 次共 ' + (x[1][1] / 1000).toFixed(1) + ' 千').join('、') + '）' : '') + '、讀快取 ' + f(S.cr) + '、新輸入 ' + f(S.i) + '、思考約 ' + f(S.th) + '、講稿和圖 ' + f(S.o)); if (H) o.push('Haiku ' + H.n + ' 次：NT$' + ((H.cw + H.cr + H.i + H.th + H.o) * RATE).toFixed(2)); if (r.voice != null) o.push('聽寫和念稿 NT$' + r.voice.toFixed(1));
    { const d = r.nt != null ? r.nt - r.est - (r.voice || 0) : 0; if (d > .5) o.push('同一段時間的其他花費（課後整理、別的分頁或裝置）約 NT$' + d.toFixed(1)); }
    if (r.hk && (r.hk.ok + r.hk.no + r.hk.skip)) o.push('Haiku 接話：判斷答對 ' + r.hk.ok + '、答錯 ' + r.hk.no + '、沒把握交給 Sonnet ' + r.hk.skip + (r.hk.diff ? '；和 Sonnet 判斷不同 ' + r.hk.diff + ' 次' : '')); if (r.fig) o.push('挑圖 ' + r.fig.n + ' 次：一次就對 ' + r.fig.ok + '、重挑 ' + r.fig.re + '、改放文字 ' + r.fig.fb + (r.fig.lack ? '、少標字 ' + r.fig.lack : '') + (r.fig.ms != null ? '，中位 ' + (r.fig.ms / 1000).toFixed(1) + ' 秒' : '') + '；用了 ' + Object.keys(r.fig.k).length + ' 種圖（' + Object.entries(r.fig.k).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0] + ' ' + x[1]).join('、') + '）'); if (r.tk) o.push('Haiku 分項：' + Object.entries(r.tk).map(x => x[0] + ' ' + x[1][0] + ' 次 NT$' + (x[1][1] * RATE).toFixed(2)).join('、'));
    if (r.fig && r.fig.w) { const w = r.fig.w, s = (n, L) => L && L.length ? n + ' ' + L.length + ' 次（中位 ' + (med(L) / 1000).toFixed(1) + '、最久 ' + (Math.max(...L) / 1000).toFixed(1) + ' 秒）' : n + ' 0 次', g = (w.gap || []).filter(x => x > 300); o.push('等待：' + [s('重畫多花', w.rms), s('改寫多花', w.xms), s('講到一半沒聲音', g)].join('、')); }
    if (r.ar) o.push('（新架構上的）'); if (r.kd) o.push('（用短說明上的）'); return o; }
  const when = t => new Date(t).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const text = r => when(r.t) + '，上了 ' + r.min + ' 分鐘，' + parts(r).join('，') + '。' + more(r).join('；');
  const all = () => (C ? [Object.assign(done(C, null), { live: 1 })] : []).concat(L.slice().reverse());
  window.__lessonCost = { list: all, text: () => { const a = all(); return a.length ? '每堂課的費用和秒數：\n' + a.map(r => (r.live ? '（正在上）' : '') + text(r)).join('\n') : ''; },
    html: () => { const a = all().slice(0, 5); if (!a.length) return ''; const li = r => '<li><span>' + (r.live ? '正在上這堂' : when(r.t)) + '，' + r.min + ' 分鐘<small>' + parts(r).slice(1).join('，') + '</small><small>' + more(r).join('<br>') + '</small></span><b>' + (r.nt == null ? '約 ' : '') + 'NT$' + n1(cost(r)) + '</b></li>';
      return '<h4 class="ntq-h">每堂課</h4><ul class="ntq-list">' + li(a[0]) + '</ul>' + (a.length > 1 ? '<details class="ntq-more"><summary>前幾堂</summary><ul class="ntq-list">' + a.slice(1).map(li).join('') + '</ul></details>' : ''); },
    /* bridge 每回合第一個聲音出來時叫一次 */
    lat: (s, why) => { if (C && /學生|打字/.test(why || '') && s > 0 && s < 60) C.sec.push(+s.toFixed(2)); } };
  /* 每次 Claude 呼叫：分成寫快取、讀快取、新輸入、思考、看得到的字 */
  const tap = window.__useTap, est = t => { t = String(t || ''); const c = (t.match(/[\u3000-\u9fff\uff00-\uffef]/g) || []).length; return c + (t.length - c) / 4; };
  window.__useTap = function (task, model, u, tx) { try { if (C && u) { const k = /haiku/.test(model || '') ? 'haiku' : /opus/.test(model || '') ? 'opus' : 'sonnet', p = PR[k], tg = C.g = C.g || {}, M = C.m[k] = C.m[k] || { n: 0, cw: 0, cr: 0, i: 0, th: 0, o: 0 }, out = u.output_tokens || 0, vis = Math.min(out, est(tx)), a = [(u.cache_creation_input_tokens || 0) * p[0] * 1.25, (u.cache_read_input_tokens || 0) * p[2], (u.input_tokens || 0) * p[0], (out - vis) * p[1], vis * p[1]].map(x => x / 1e6);
      M.n++; { const tk = C.tk = C.tk || {}, q = /^figpick/.test(task) ? '挑圖' : /^figre/.test(task) ? '重畫' : /^figfix/.test(task) ? '改寫對不上的話' : /^figbook/.test(task) ? '記進度' : ''; if (q) { const z = tk[q] = tk[q] || [0, 0]; z[0]++; z[1] += a.reduce((x, y) => x + y, 0); } } if (k === 'sonnet') { const w = /sbdraw/.test(task) ? '講課' : /大腦/.test(task) ? '大腦' : /warm/.test(task) ? '熱快取' : '其他'; tg[w] = (tg[w] || 0) + 1; if (u.cache_creation_input_tokens) { const cw = C.cw = C.cw || {}, q = cw[w] = cw[w] || [0, 0]; q[0]++; q[1] += u.cache_creation_input_tokens; } if (/sbdraw/.test(task) && !tx) tg['沒寫完就取消'] = (tg['沒寫完就取消'] || 0) + 1; } ['cw', 'cr', 'i', 'th', 'o'].forEach((q, j) => { M[q] += a[j]; }); C.est += a.reduce((x, y) => x + y, 0); } } catch (e) {} return tap && tap.apply(this, arguments); };
  let last = now(); setInterval(() => { const T = window.__triLive, on = !!(T && T.readyState === 1), t = now(), dt = Math.min(t - last, 5000); last = t;
    if (on) { up = t; if (!C) start(); C.on += dt; } else if (C && t - up > GAP) stop(); }, 1000);
  /* 直接關掉頁面：帳本來不及對，先用估計存起來 */
  addEventListener('pagehide', () => { if (C && (C.on > 20000 || C.est)) { L.push(done(C, null)); C = null; save(); } });
})();
