/* 上課字幕（12/30 Richard：下方加一個高質感的字幕，風格和介面一致，不要太多、不要太長，剛剛好）。說明在 app/subs.md
   一次只有一行、一小句，跟著喇叭真的播到的地方換；放在圖卡和聲音線中間那條空白，不蓋圖。
   只在旁邊「看」語音橋（beta/bridge.js）送了什麼字、播到哪裡，核心的程式和時間都不改。靜音時還是原本那張字幕卡（type-ui.js），兩個不會同時出現。
   設定 › 教學 › 字幕 可以關（nt_sub=0）。 */
(() => {
  if (!window.__ntLine) return;
  const B = document.body, H = document.documentElement, $ = i => document.getElementById(i), has = k => B.classList.contains(k), now = () => performance.now();
  const on = () => { try { return localStorage.getItem('nt_sub') !== '0'; } catch (e) { return true; } };
  const css = document.createElement('style'); css.id = 'ntSubCss'; css.textContent = `
  #ntSub{--sbI:var(--gdInk,var(--ink,#111));position:fixed;z-index:20;left:50%;top:0;height:46px;width:0;pointer-events:none;contain:layout style}
  html.lnMx #ntSub{--sbI:#1d1d1f}html.lnMx.lnMxL #ntSub{--sbI:#f5f5f7}
  /* 一條液態玻璃，字在裡面：電腦和 lens.js 的鍵同一組光（--lqK、--lqE、--lqD），其他裝置用 glass.js 的靜態玻璃。底下沒有東西可以折射，所以不掛濾鏡 */
  #ntSub>span{position:absolute;left:0;top:0;translate:-50% 0;box-sizing:border-box;height:46px;border-radius:23px;white-space:nowrap;padding:0 26px;font-size:clamp(20px,1.5vw,24px);line-height:46px;font-weight:500;letter-spacing:.05em;text-indent:.05em;font-variant-numeric:tabular-nums;color:var(--sbI);text-shadow:none;visibility:hidden;transition:none!important;animation:none!important;
    background:var(--gdP,var(--pane,#fff));box-shadow:var(--lqS,var(--gdPs,0 0 0 1px rgba(0,0,0,.08)))}
  html.lqS #ntSub>span{background:none;box-shadow:var(--lqE),var(--lqD)}
  html.ntSbF #ntSub>span{font-family:NtSubL,NtSubT,NtSubX,"Noto Sans TC","Microsoft JhengHei",sans-serif}
  body.v15m #ntSub,body.v15m #ntSub>span{height:36px}body.v15m #ntSub>span{border-radius:18px;padding:0 16px;font-size:17px;line-height:36px;letter-spacing:.02em;text-indent:.02em}
  #ntSub>span.in{visibility:visible}   /* 換句直接跳切：沒有淡入淡出（12/30 Richard：「直接跳切就好了」） */
  html:is(.lnZ,.lnVw) #ntSub,body.v15mute #ntSub{visibility:hidden}html:is(.lnZ,.lnVw) #ntSub>span,body.v15mute #ntSub>span{visibility:hidden}`;
  document.head.append(css);
  const box = document.createElement('div'); box.id = 'ntSub'; box.setAttribute('aria-hidden', 'true'); B.append(box); const line = document.createElement('span'); box.append(line);
  /* Windows 內建的中文字型沒有中等粗細（只有細和粗），字會太粗又糊；只有 Windows 才下載這三個字型檔（約 1 MB，上課才抓），全部到齊才換，不會一半一半 */
  let fz = 0; const font = () => { if (fz || !/Windows/.test(navigator.userAgent) || !window.FontFace) return; fz = 1; Promise.all([['L', 'l'], ['T', 'tc'], ['X', 'x']].map(([n, f]) => new FontFace('NtSub' + n, 'url(vendor/subs-font/' + f + '.woff2)').load())).then(l => { l.forEach(f => document.fonts.add(f)); H.classList.add('ntSbF'); }).catch(() => { fz = 0; }); };

  /* ---------- 老師講了什麼、哪一段聲音是哪幾個字 ---------- */
  let turns = [], clkOff = 0;
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', n: 'ⁿ', '-': '⁻', '+': '⁺' }, GK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', omega: 'ω', Omega: 'Ω', infty: '∞', times: '×', cdot: '·', div: '÷', pm: '±', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', to: '→', rightarrow: '→', int: '∫', sum: 'Σ', partial: '∂', nabla: '∇', circ: '°', degree: '°' };
  /* 算式寫成一行看得懂的樣子；舞台說明、Markdown 記號不顯示（念稿也不念） */
  const plain = t => String(t).replace(/[（(【\[][^（()）【】\[\]]{0,30}(停下|停頓|暫停|等待|等你|換格|旁白|語氣)[^（()）【】\[\]]{0,30}[）)】\]]/g, '').replace(/\{=[^{}]*\}?/g, '')
    .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (m, a, b) => (/[-+ ]/.test(a) ? '(' + a + ')' : a) + '/' + (/[-+ ]/.test(b) ? '(' + b + ')' : b)).replace(/\\sqrt\s*\{([^{}]*)\}/g, (m, a) => a.length > 1 ? '√(' + a + ')' : '√' + a).replace(/\\(?:text|mathrm|vec|hat|bar|mathbf)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\([a-zA-Z]+)/g, (m, c) => GK[c] || (/^(sin|cos|tan|log|ln|lim|exp|max|min)$/.test(c) ? c : '')).replace(/\^\{?([-+]?[0-9n]+)\}?/g, (m, a) => [...a].map(c => SUP[c] || c).join('')).replace(/[$`#{}\\]/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ');
  const wrapT = T => { const t = T.tts; if (!t || !t.brk || t.__sb) return; t.__sb = 1; const b0 = t.brk; t.brk = function () { const r = b0.apply(this, arguments); if (r) { T.sb.cut.push({ pos: T.spC || 0, ch: T.sb.ch.length }); T.sb.v++; } return r; }; };
  const rec = T => T.sb || (T.sb = { ch: [], cut: [], au: [], brk: [], a: 0, end: 0, cur: null, v: 0, rate: 0 });
  const patch = P => { if (!P || P.__sb || !P.say || !P.playAudio) return; P.__sb = 1; const s0 = P.say, a0 = P.playAudio;
    P.say = function (T) { let r0 = 0, c0 = 0, S = null; try { S = rec(T); wrapT(T); r0 = (T.spoken || '').length; c0 = T.spC || 0; } catch (e) {} const v = s0.apply(this, arguments);
      try { const raw = (T.spoken || '').slice(r0), n = (T.spC || 0) - c0; if (raw && n > 0) { const L = [...plain(raw)]; L.forEach((c, i) => S.ch.push({ c, p: c0 + n * i / L.length })); S.v++; } } catch (e) {} return v; };
    P.playAudio = function (T, a, al) { let w = null; try { if (this.turn === T && !T.cut) w = Math.max(this.nomEnd || 0, now()); } catch (e) {} const v = a0.apply(this, arguments);
      try { if (w != null) { const S = rec(T), ms = (a.length * 3 / 4) / 48; if (al && al.brk) S.brk.push({ a: S.a, ms }); S.au.push([S.a, w, ms]); S.a += ms; if (!turns.includes(T)) { turns.push(T); font(); if (turns.length > 6) turns.shift(); } } } catch (e) {} return v; }; };
  { let v = window.__triLive || null; if (v) patch(Object.getPrototypeOf(v)); Object.defineProperty(window, '__triLive', { configurable: true, get: () => v, set: x => { v = x; if (x) { turns = []; clkOff = 0; try { patch(Object.getPrototypeOf(x)); } catch (e) {} } } }); }

  /* 喇叭現在播到哪（換算回核心排的時間線）：跟換圖用同一個時鐘，停住、調語速都對得上 */
  let hd = 0, fin = null; const wall = L => { let C = null; try { C = window.__playClk && window.__playClk.ok() ? window.__playClk : null; } catch (e) {} const M = L.pmap || [], e1 = M[M.length - 1], t = now(); if (L.held) { if (hd) clkOff += t - hd; hd = t; } else hd = 0;
    if (!C || !e1 || e1.ep !== C.epoch()) return e1 ? null : t - clkOff; clkOff = 0; const p = C.played(); for (let i = M.length - 1; i >= 0; i--) if (M[i].p <= p + .5) { const e = M[i], d = p - e.p; if (e !== e1 || d < e.ms - 30) { fin = null; return e.w + Math.min(e.ms, d); }
      if (!fin || fin.e !== e) fin = { e, t }; return e.w + e.ms + (L.held ? 0 : t - fin.t); } return null;   /* 送進去的聲音都播完了：從播完那刻起照時間走，字幕才知道要收 */ };
  const at = w => { for (let i = turns.length - 1; i >= 0; i--) { const T = turns[i], A = T.sb.au; if (T.cut || T.cueStop || !A.length || A[0][1] > w + 1) continue; for (let k = A.length - 1; k >= 0; k--) if (A[k][1] <= w + 1) return { T, x: A[k][0] + Math.min(A[k][2], w - A[k][1]), over: w - A[k][1] - A[k][2] }; } return null; };

  /* ---------- 切成一行一行 ---------- */
  const seg = (() => { try { return new Intl.Segmenter('zh-Hant', { granularity: 'word' }); } catch (e) { return null; } })();
  const wid = c => /[\u2e80-\uffef]/.test(c) ? 1 : c === ' ' ? .35 : .58, W = a => a.reduce((s, x) => s + wid(x.c), 0);
  const maxW = () => { const p = has('v15m'), g = stage(); return Math.max(9, Math.min(p ? 21 : 24, Math.floor((g - (p ? 48 : 84)) / (p ? 17.4 : 1.05 * Math.max(20, Math.min(24, innerWidth * .015)))))); };
  const stage = () => innerWidth;
  const END = /[。！？!?；;\n]/, MID = /[，、,：:—]/;
  /* 從第 i 個字開始的下一行：一句放得下就整句；放不下就挑最順的地方斷（逗號最好，其次詞和詞之間），而且每行長度接近，不留一兩個字的尾巴 */
  function next(S, i, open) { const lim = (S.cut.find(c => c.ch > i) || { ch: S.ch.length }).ch, mx = maxW(); while (i < lim && /[\s。，、；;,]/.test(S.ch[i].c)) i++; if (i >= lim) return null;
    let j = i; for (; j < lim; j++) if (END.test(S.ch[j].c)) { while (j + 1 < lim && /[。！？!?」』）)"”]/.test(S.ch[j + 1].c)) j++; j++; if (W(S.ch.slice(i, j)) > 4.5) break; j--; }   /* 「好。」這種太短的句子跟下一句放一起 */
    const L = S.ch.slice(i, j), all = W(L); if (all <= mx + 1) return { i, j };
    const txt = L.map(x => x.c).join(''), wb = new Set(); if (seg) { for (const g of seg.segment(txt)) wb.add([...txt.slice(0, g.index)].length); } else L.forEach((x, k) => wb.add(k));
    const n = Math.ceil(all / mx), goal = all / n, N = L.length, cost = Array(N + 1).fill(1e9), from = Array(N + 1).fill(0); cost[0] = 0; const pre = [0]; L.forEach(x => pre.push(pre[pre.length - 1] + wid(x.c)));
    for (let b = 1; b <= N; b++) { const q = L[b - 1].c, nx = L[b] && L[b].c, bc = b === N ? 0 : MID.test(q) || END.test(q) ? -14 : !wb.has(b) || /[\w.^=+\-×÷·/()√²³]/.test(q) && nx && /[\w.^=+\-×÷·/()√²³ ]/.test(nx) || nx && /[，。、！？；：,.!?」』）)]/.test(nx) ? 400 : /[的了在是和跟與會把被]/.test(q) || nx && /[的了嗎呢吧]/.test(nx) ? 80 : 45;
      for (let a = b - 1; a >= 0; a--) { const w = pre[b] - pre[a]; if (w > mx + 1) break; const c = cost[a] + bc + (w - goal) ** 2 * .16 + (w < 4 ? 30 : 0); if (c < cost[b]) { cost[b] = c; from[b] = a; } } }
    let b = N; if (cost[N] >= 1e9) return { i, j: i + Math.max(1, L.findIndex((x, k) => pre[k + 1] > mx)) }; while (from[b] > 0) b = from[b]; return { i, j: i + b }; }
  const show = L => L.map(x => x.c).join('').trim().replace(/[，。、；;,：:—\s]+$/, '').replace(/^[，。、；;,：:\s」』）]+/, '');

  /* 這一行從聲音的第幾毫秒開始：每一格的頭尾時間是確定的，中間照字數分，再對齊到真的停頓 */
  function when(T, S, i) { const pos = S.ch[i].p; let k = -1; while (k + 1 < S.cut.length && S.cut[k + 1].ch <= i) k++; const b = k < 0 ? null : S.brk[k]; if (k >= 0 && !b) return 1e12; const A0 = b ? b.a + b.ms : 0, P0 = k < 0 ? 0 : S.cut[k].pos, nb = S.brk[k + 1], nc = S.cut[k + 1];
    if (S.ch[i].p <= P0 + .01 || !i) return A0;
    /* 跟換圖用同一份對照（語音橋 spAt），兩個才不會各走各的。字幕的字數和念出來的字數不同（算式、數字），先對到最近的標點 */ const LV = window.__triLive; if (LV && LV.spAt && T.qw && T.pun) { const q = MID.test((S.ch[i - 1] || {}).c || '') || END.test((S.ch[i - 1] || {}).c || ''), u = q ? T.pun.reduce((b, x) => Math.abs(x[0] - pos) < Math.abs(b - pos) ? x[0] : b, 1e9) : 1e9; S.snap = null; return LV.spAt(T, Math.abs(u - pos) < 2.6 ? u : pos, !!(T.ttsDone || T.over)).a; }
    let an = S.anc && S.anc.k === k ? S.anc : { a: A0, p: P0 }; const done = nb || (!nc && (T.ttsDone || T.over)), A1 = nb ? nb.a : S.a, P1 = nc ? nc.pos : T.spC || 0; let r = 0;
    if (done && A1 - A0 > 600) { r = (P1 - an.p) / Math.max(200, A1 - 150 - an.a); S.rate = (P1 - P0) / (A1 - A0); } if (!(r > 0)) { try { r = S.rate || +localStorage.getItem('qw_rate') || .0045; } catch (e) { r = .0045; } } r = Math.max(.002, Math.min(.012, r));
    const est = an.a + (pos - an.p) / r, win = Math.min(900, 260 + (est - an.a) * .15); let best = null, bs = 1e9;
    /* 停頓清單是 [開口的時刻, 停多久]（語音橋 qwScan）。標點停得比較久，換氣、中英交界停得短：靠得近、停得久的優先 */
    const Z = ((T.qw && T.qw.sil) || []).filter(z => z[0] > an.a + 250 && Math.abs(z[0] - est) < win), mx = Math.max(1, ...Z.map(z => z[1])); Z.forEach(z => { const c = Math.abs(z[0] - est) - 500 * z[1] / mx; if (c < bs) { bs = c; best = z[0]; } });
    S.snap = best == null || !MID.test((S.ch[i - 1] || {}).c || '') && !END.test((S.ch[i - 1] || {}).c || '') ? null : { k, a: best, p: pos }; return S.snap ? best : est; }

  /* ---------- 畫 ---------- */
  let curTx = '', offAt = 0; const G = { y: 0 };
  const put = t => { if (t === curTx) return; curTx = t; if (t) line.textContent = t; line.className = t ? 'in' : ''; };
  /* 位置：聲音線（或打字列）上方固定的一行。跟著版面算，不跟著按鍵的出沒跳 */
  const place = () => { const st = window.__ntLine.v.geo(), m = has('v15m'), land = has('v15land'), q = !m && has('quiet') && [$('qPanel'), $('qMini')].find(e => e && e.offsetWidth), k = m && has('agnv') && $('v15kb'), kt = k && k.offsetHeight ? k.offsetTop : 0;
    const bot = q ? q.getBoundingClientRect().top - 8 : kt ? Math.min(kt - 8, st.LY - 20) : m ? st.LY - (land ? 8 : 20) : st.LY - 47, y = Math.round(bot - (m ? 36 : 46)), x = Math.round(m && land && !kt ? innerWidth / 2 : m || q ? innerWidth / 2 : st.cen); if (G.y !== y) { G.y = y; box.style.top = y + 'px'; } if (G.x !== x) { G.x = x; box.style.left = x + 'px'; } };
  /* 設定、選單這種大面板蓋到字幕的位置時先收起來，關掉再回來（1/1 14:32 Richard 的截圖：字幕壓在設定的「關閉、儲存」上） */
  const PAN = '#settings,#cvPanel,#clov,#lnMenu,#agMenu,#ntAgentPanel,#catDel,#ntt,.ntq-card,.mxCard,#lnTell'; let ct = 0, cv = false; const covered = () => { const t = now(); if (t - ct < 180) return cv; ct = t; place(); const x = G.x, y = G.y, w = Math.max(160, line.offsetWidth || 0) / 2; cv = [...document.querySelectorAll(PAN)].some(e => { if (!e.offsetWidth) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return c.visibility !== 'hidden' && +c.opacity > .05 && r.left < x + w && r.right > x - w && r.top < y + 46 && r.bottom > y; }); return cv; };
  const ime = () => parseFloat(B.style.getPropertyValue('--v15ime')) > 0;
  /* type-ui.js 用：字幕的上緣在哪（圖卡不要排到它底下）。上課期間一直留著，不會一句一跳 */
  window.__ntSubs = { top: () => on() && has('live') && !has('v15mute') && !ime() ? (place(), G.y) : null, now: () => curTx, turns: () => turns, set: v => { try { localStorage.setItem('nt_sub', v ? '1' : '0'); } catch (e) {} if (!v) put(''); } };
  const tick = () => { const L = window.__triLive; if (!L || !turns.length || !on() || has('v15mute') || !has('live') || ime()) { if (curTx) put(''); return; }
    const w = wall(L), h = w == null ? null : at(w); if (!h || h.over > 1400 && !L.held) { if (curTx && (!offAt && (offAt = now()), !h || now() - offAt > 250)) { put(''); offAt = 0; } return; } offAt = 0;
    const no = e => e && e.classList.contains('on') && !e.classList.contains('lnOff'); if (!L.held && (no($('lnWd')) || no($('triThink')))) return put(''); const hide = covered();   /* 聽到的字、「思考中」也在這個位置，一次只出現一個 */
    const S = h.T.sb; let tx = null; for (let g = 0; g < 40; g++) { const n = next(S, S.end); if (!n || when(h.T, S, n.i) > h.x + 60) break; if (S.snap) S.anc = S.snap; S.end = n.j; tx = show(S.ch.slice(n.i, n.j)) || tx; }
    if (tx == null) tx = S.tx || ''; else S.tx = tx; { place(); put(hide ? '' : tx); } };
  setInterval(() => { try { tick(); } catch (e) { if (!tick.e) { tick.e = 1; console.warn('[字幕]', e); } } }, 60); addEventListener('resize', () => curTx && place()); setInterval(() => curTx && place(), 300);
  /* 設定 › 教學 */
  setInterval(() => ['settings', 'shSet'].forEach(id => { const h = $(id), d = h && h.querySelector('.mxTiBlk'); if (!d || d.querySelector('.ntSubSw')) return; const l = document.createElement('label'); l.className = 'ntSubSw'; l.innerHTML = '<input type="checkbox"><span>字幕<small>老師說的話顯示在下方</small></span>'; const i = l.querySelector('input'); i.checked = on(); i.onchange = () => window.__ntSubs.set(i.checked); d.append(l); }), 700);
})();
