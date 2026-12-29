/* Haiku 全包版（12/29 Richard：「全權由 Haiku 來製作包辦所有內容，質感、細節、完整度要和 Opus 相提並論」「你可以盡情的去揮霍、改變」）。
   只有 haiku.html 打開的分頁才載入；正式版、mix.html 不會讀到這支。
   根因：Haiku 一次寫完會輸，是因為同一口氣要顧「內容對不對、講不講得通、圖畫不畫得出來」，而且看不到自己畫的圖。
   做法：課的大綱一選好，後面幾節就在背後各走一條生產線：
     查證 → 兩份講稿 → 總編輯挑一份改好 → 兩種畫法各畫一份 → App 真的把每一格畫出來拍照 → 看圖抓錯挑一份 → 照錯誤單修 → 再拍一次，沒變差才換上
   上課的那一刻只有「說話」：直接照備好的教案念。第一節來不及走完整條，用一次寫完的快速版（高思考）。
   高思考只用在背後（寫教案、畫圖），講話不思考。示範教案（mixa/solo/）是開發時先寫好的固定範例，上課時沒有別的模型參與。 */
(function (root, make) { const f = make(); if (typeof module === 'object' && module.exports) module.exports = f; else root.__mixSolo = f; })(typeof window === 'object' ? window : globalThis, function () {
  'use strict';
  const GOLD = __SOLO_GOLD__, GUIDE = __SOLO_GUIDE__, P = __SOLO_PROMPTS__;
  const H = 'claude-haiku-5-5', AHEAD = 3, MAXRUN = 3;
  const isO = x => x && typeof x === 'object' && !Array.isArray(x), cp = x => JSON.parse(JSON.stringify(x)), str = x => x == null ? '' : String(x), nap = ms => new Promise(z => setTimeout(z, ms));
  /* 從回覆裡拿出教案 JSON：前面可能有分鏡、可能忘了寫 ```json、最外層可能多了 title。拿第一個讀得進去、有 beats 的 */
  const fence = t => { t = str(t); for (const m of t.matchAll(/\{\s*"/g)) { let d = 0, q = false, i = m.index; for (; i < t.length; i++) { const c = t[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && !--d) break; } const x = t.slice(m.index, i + 1); if (!/"beats"/.test(x)) continue; try { if (Array.isArray(JSON.parse(x).beats)) return x; } catch (e) { const y = mend(t.slice(m.index).replace(/```[\s\S]*$/, '')); return y; } } return ''; };
  /* 舞台：模型每一句只寫「台上有誰、站哪、什麼樣子」（on 是全部，沒寫到就不在台上），這裡換成引擎的 svg。
     根因：Haiku 寫「這格改了什麼」常漏改，舊的字、舊的位置就留在畫面上；寫「現在是什麼樣子」就不會。同一個演員同一個 id，引擎會自己補移動。 */
  const esc = t => str(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  /* 把位置算進每個座標，不用 transform：引擎判斷「字是不是在框裡」時看的是原始座標，兩個演員都以 0,0 為中心會被當成疊在一起，把別人的身體撐寬 */
  function bake(v, X, Y) {
    const n = z => +z.toFixed(2), DEF = { rect: ['x', 'y'], text: ['x', 'y'], tspan: [], image: ['x', 'y'], circle: ['cx', 'cy'], ellipse: ['cx', 'cy'], line: ['x1', 'y1', 'x2', 'y2'] };
    return v.replace(/<(\w+)((?:\s+[\w:-]+\s*=\s*(?:'[^']*'|"[^"]*"))*)\s*(\/?)>/g, (m, t, a, end) => {
      const put = (k, f) => { let hit = false; a = a.replace(new RegExp('(\\s' + k + '\\s*=\\s*)([\'"])(.*?)\\2'), (q, p, c, z) => { hit = true; return p + c + f(z) + c; }); return hit; }; t = t.toLowerCase();
      if (DEF[t]) (t === 'tspan' ? ['x', 'y'] : DEF[t]).forEach(k => { const d = /x/.test(k) ? X : Y; if (!put(k, z => n((parseFloat(z) || 0) + d)) && t !== 'tspan') a += ' ' + k + "='" + n(d) + "'"; });
      else if (/^poly/.test(t)) put('points', z => { let i = 0; return z.replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, q => n(+q + (i++ % 2 ? Y : X))); });
      else if (t === 'path') put('d', z => { let first = true; return z.replace(/([a-zA-Z])([^a-zA-Z]*)/g, (q, c, r) => { const L = (r.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number), abs = c === c.toUpperCase(), C = c.toUpperCase(); if (C === 'Z') return c; const o = L.map((w, i) => { if (!abs && !(first && C === 'M' && i < 2)) return w; if (C === 'H') return n(w + X); if (C === 'V') return n(w + Y); if (C === 'A') return i % 7 === 5 ? n(w + X) : i % 7 === 6 ? n(w + Y) : w; return n(w + (i % 2 ? Y : X)); }); first = false; return c + o.join(' ') + ' '; }).trim(); });
      return '<' + t + a + end + '>'; });
  }
  /* 括號少一個或多一個：照配對補上或拿掉（長 JSON 最常見的筆誤） */
  function mend(t) { try { JSON.parse(t); return t; } catch (e) { } let o = '', q = false; const S = []; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { o += c; if (c === '\\') o += t[++i] || ''; else if (c === '"') q = false; continue; } if (c === '"') q = true; if (c === '{' || c === '[') S.push(c === '{' ? '}' : ']'); if (c === '}' || c === ']') { if (!S.includes(c)) continue; if (S[S.length - 1] !== c) { o = o.replace(/,\s*$/, ''); while (S[S.length - 1] !== c) o += S.pop(); } S.pop(); } o += c; if (!S.length && o.length > 9) break; } while (S.length) o += S.pop(); o = o.replace(/,(\s*[}\]])/g, '$1'); try { JSON.parse(o); return o; } catch (e) { return t; } }
  function stageSrc(P, bad) {
    const V = Array.isArray(P.view) ? P.view.slice(-2).map(Number) : [], w = V[0] > 20 ? V[0] : 960, h = V[1] > 20 ? V[1] : 540, ids = Object.keys(P.cast || {}); let s = str(P.back);
    for (const [n, a0, nth] of Object.entries(P.on || {}).flatMap(([n, v]) => Array.isArray(v) && (Array.isArray(v[0]) || v[0] === null) ? v.map((z, i) => [n, z, i]) : [[n, v, 0]])) { if (a0 == null) continue; const a = Array.isArray(a0) ? a0 : isO(a0) ? [a0.x, a0.y, a0.look, a0.text] : [], c = (P.cast || {})[n], x = +a[0], y = +a[1]; if (c == null) { bad.push('台上有「' + n + '」，cast 裡卻沒有這個演員'); continue; } if (!isFinite(x) || !isFinite(y)) { bad.push('「' + n + '」沒寫位置'); continue; }
      let v = isO(c) ? c[a[2]] : c; if (v == null) { bad.push('「' + n + '」沒有「' + str(a[2]) + '」這個樣子（有：' + Object.keys(c).join('、') + '）'); v = Object.values(c)[0]; } const T = [a[2], a[3]].find(isO) || {}; v = str(v).replace(/\{(\w+)\}/g, (m, k) => { if (T[k] == null) { bad.push('「' + n + '」的 {' + k + '} 沒給值'); return ''; } return esc(T[k]); });
      if (x < 0 || y < 0 || x > w || y > h) bad.push('「' + n + '」站到畫面外（' + x + ',' + y + '）'); v = v.replace(/\sid=(['"]).*?\1/g, ''); s += "<g id='a" + ids.indexOf(n) + (nth ? '_' + nth : '') + "'" + (/transform=/.test(v) ? " transform='translate(" + x + ',' + y + ")'>" + v : '>' + bake(v, x, y)) + '</g>'; }
    return { viewBox: [0, 0, w, h], src: s, names: ids };
  }
  function compile(txt, R) {
    let o; try { o = JSON.parse(txt); } catch (e) { return txt; } if (!isO(o) || !Array.isArray(o.beats)) return txt; const S = {}; R = R || []; for (let i = o.beats.length - 1; i > 0; i--) if (isO(o.beats[i]) && !o.beats[i].core && isO(o.beats[i - 1])) { Object.assign(o.beats[i - 1], o.beats[i]); o.beats.splice(i, 1); }   /* 括號寫錯，題目被切成單獨一段：接回上一段 */
    const one = (id, p, at) => { if (!isO(p)) return p; const old = S[id]; if (p.kind && p.kind !== 'stage') { delete S[id]; return p; } if (!old && p.kind !== 'stage') return p; const P = p.kind && !old ? cp(p) : Object.assign({}, old, p, { cast: Object.assign({}, old && old.cast, p.cast) }); S[id] = P; const bad = [], z = stageSrc(P, bad); [...new Set(bad)].forEach(x => R.push(at + '：' + x)); return Object.assign({ kind: 'svg', viewBox: z.viewBox, src: z.src }, P.cap ? { cap: P.cap } : {}); };
    o.beats.forEach((b, i) => { if (!isO(b)) return; for (const id in b.fig || {}) b.fig[id] = b.fig[id] === true || b.fig[id] == null ? b.fig[id] : one(id, b.fig[id], '第 ' + (i + 1) + ' 段第 1 句');
      (Array.isArray(b.move) ? b.move : []).forEach((m, k) => { if (!isO(m)) return; for (const id in m) { const q = one(id, m[id], '第 ' + (i + 1) + ' 段第 ' + (k + 1) + ' 句'); if (q && q.src && S[id]) delete q.kind; m[id] = q; } }); });
    return JSON.stringify(o);
  }
  /* 文科拿文科的示範，計算類拿計算類的；每一種都留一份別類的，才不會只學到題材 */
  const LIT = /國文|中文|文學|歷史|公民|地理|英文|哲學|社會|語|藝術|美術|音樂/, LIFE = /生物|化學|醫|護理|營養|地科|環境|心理/;
  const kind = sj => LIT.test(sj) ? 'lit' : LIFE.test(sj) ? 'life' : 'calc';
  const pickMd = sj => ({ lit: ['a4', 'c4', 'a3'], life: ['a3', 'a6', 'c3', 'a1'], calc: ['a1', 'a2', 'a5', 'c1'] })[kind(str(sj))].map(k => GOLD.md[k]).filter(Boolean).join('\n\n══════ 另一份示範 ══════\n\n');
  const pickJs = sj => ({ lit: ['a4'], life: ['a3'], calc: ['a1', 'a5'] })[kind(str(sj))].map(k => GOLD.js[k]).filter(Boolean).join('\n\n');

  return function (X) {
    const FMT = () => X.lib()._t.NOTES, log = X.log || (() => { }), now = X.now || (() => Date.now()), J = new Map(), stat = { run: 0, done: 0, fast: 0, use: 0, fail: 0, calls: 0, ms: {}, inTok: 0, outTok: 0, cost: 0 };
    const key = (secs, k) => (secs || []).map(x => isO(x) ? x.t || x.name : x).join('|') + '#' + k, nm = (secs, k) => { const x = (secs || [])[k]; return str(isO(x) ? x.t || x.name : x).replace(/^\s*\d+[.、]\s*/, ''); };
    /* 一次呼叫：背後的都開高思考、用串流（連線才不會被當成閒置切掉）；忙線就等一下再試 */
    async function ask(j, name, system, content, o) {
      o = o || {}; const t0 = now();
      for (let k = 0; ; k++) {
        if (j.dead) throw new Error('作廢'); const meta = {}; j.meta.add(meta); stat.calls++;
        try {
          const r = await X.call(Object.assign({ m: H, system: system.map(x => typeof x === 'string' ? { type: 'text', text: x } : x), messages: [{ role: 'user', content }], effort: 'high', max_tokens: 24000, timeout: 420000, task: 'solo', stage: name, meta, onText: () => { } }, o));
          const s = (now() - t0) / 1000, u = r && r.usage || {}; (stat.ms[name] = stat.ms[name] || []).push(+s.toFixed(1)); const i = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); stat.inTok += i; stat.outTok += u.output_tokens || 0;
          stat.cost += ((u.input_tokens || 0) * .1 + (u.cache_creation_input_tokens || 0) * .125 + (u.cache_read_input_tokens || 0) * .01 + (u.output_tokens || 0) * .5) / 1e6 * (i > 1e5 ? 5 : 1);
          const t = str(r && r.text).trim(); if (!t) throw new Error('空的'); if (r.truncated) throw new Error('沒寫完'); return t;
        } catch (e) { const m = str(e && e.message || e); if (j.dead || k >= 2 || !/忙線|故障|連不到|逾時|空的|沒寫完|沒接上/.test(m)) throw e; if (o.tools) delete o.tools; await nap([3000, 9000][k]); } finally { j.meta.delete(meta); }
      }
    }
    const soft = p => p.then(v => v, e => { if (/作廢/.test(str(e && e.message))) throw e; log('備課', '有一步沒成功：' + str(e && e.message || e).slice(0, 60)); return ''; });

    /* 這一節是什麼：大綱、前面教過什麼、他說過什麼 */
    function topic(j) {
      const s = X.state(), secs = j.secs, k = j.k, prev = k && J.get(key(secs, k - 1)), near = !s.secs || key(s.secs, s.sec) === key(secs, k) || key(s.secs, s.sec) === key(secs, k - 1);
      return '科目：' + str(s.sj) + '\n這一節：第 ' + (k + 1) + ' 節「' + nm(secs, k) + '」\n\n【大綱' + (j.name ? '（' + j.name + '）' : '') + '】\n' + secs.map((x, i) => (i + 1) + '. ' + nm(secs, i) + (i === k ? '（現在這節）' : '')).join('\n')
        + (k ? '\n\n【前面的節會先教完】\n' + secs.slice(0, k).map((x, i) => '- ' + nm(secs, i)).join('\n') : '') + (prev && prev.script ? '\n\n【上一節的講稿】（第一句從它的結果接過來；它的名詞、符號、生活例子可以直接用；不要重教）\n' + prev.script.slice(-2600) : '')
        + (s.spoken && near ? '\n\n【最近講的話】\n' + str(s.spoken).slice(-1500) : '') + (s.turns ? '\n\n【他最近說的話】\n' + str(s.turns).slice(-600) : '') + (s.goal ? '\n\n【他一開始想學的】\n' + str(s.goal).slice(0, 300) : '') + (j.rules ? '\n\n【他要求過的事】（一直照做）\n' + j.rules : '');
    }
    const md = t => '\n\n【示範：頂尖老師的講稿】（學它一句推一句的走法，不要抄內容）\n\n' + t;

    /* ── 拍照：在看不見的畫面裡，用上課同一個引擎把每一句的畫面畫出來 ── */
    let cam = null, camQ = Promise.resolve(), camT = 0;
    async function camera() {
      if (cam) return cam; const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1280px;height:760px;border:0;pointer-events:none'; f.src = X.engine; document.body.appendChild(f);
      try { for (let t = now(); ; await nap(150)) { const W = f.contentWindow; if (W && W.__sbReady && W.htmlToImage && W.SB && W.SB.R && W.SB.R.solid) break; if (now() - t > 25000) throw new Error('備課畫面載入逾時'); } } catch (e) { f.remove(); throw e; }
      const W = f.contentWindow; let css = ''; try { css = await W.htmlToImage.getFontEmbedCSS(W.document.getElementById('stage')); } catch (e) { } return cam = { f, W, css };
    }
    const rest = () => { clearTimeout(camT); camT = setTimeout(() => { if (cam) { cam.f.remove(); cam = null; } }, 45000); };
    const shoot = (txt, j) => { const p = camQ.then(() => shoot1(txt, j)); camQ = p.catch(() => { }).then(rest); return p; };
    /* 先過 App 自己的核對（算錯、圖畫不出來會被丟掉），再一格一格畫 */
    async function shoot1(txt, j) {
      clearTimeout(camT); if (j.dead) throw new Error('作廢'); const R = []; txt = compile(txt, R); const lg = [], L = X.lib(), l = X.lib()._t; let raw = null; try { raw = JSON.parse(txt); } catch (e) { R.push('JSON 寫錯：' + str(e.message).slice(0, 120)); }
      const n0 = raw && Array.isArray(raw.beats) ? raw.beats.length : (l.readPack(txt, true).beats || []).length, M = L({ call: async () => ({ text: txt }), log: (a, b) => lg.push(str(b)), figErr: X.figErr, figText: X.figText, now, same: () => false }), st = { secs: j.secs, sec: j.k, sj: 'x', epoch: 0 };
      await M.notes(st, { outline: j.secs, sec: j.k, name: 'x', turns: [] }, { system: [] }); const s = M.sheet(st); [...new Set(lg.filter(x => !/備好|沒寫完/.test(x)))].forEach(x => R.push('App 核對：' + x)); if (!s) return { ok: false, R: R.concat('App 讀不到任何一段'), n: 99, img: [] };
      if (s.beats.length < n0) R.push('只剩 ' + s.beats.length + '/' + n0 + ' 段過關，被丟掉的段上課時不會出現'); if (!s.beats.some(b => b.ask)) R.push('整份沒有題目，最後一段要有一題');
      const last = {}, SP = s.beats.map(b => { const cur = {}, put = (id, d) => { const o = cur[id] || last[id]; return o ? l.fullFrames([{ show: { [id]: o } }, { show: { [id]: d } }])[1].show[id] : d; }; for (const [id, p] of Object.entries(b.fig || {})) { const q = isO(p) ? put(id, p) : last[id]; if (isO(q)) cur[id] = q; }
        const F = b.core.map((c, q) => { const sh = {}; if (!q) Object.assign(sh, cur); for (const [id, d] of Object.entries((b.move || [])[q] || {})) { if (!isO(d)) continue; cur[id] = put(id, d); sh[id] = cur[id]; } return Object.assign({ say: c }, Object.keys(sh).length ? { show: sh } : {}); }); Object.assign(last, cur); F.forEach(f => { for (const id in f.show || {}) { const p = f.show[id] = X.fix(cp(f.show[id])); if (p.kind === 'derive') (p.steps || []).forEach((x, i) => { if (i && x && !x.l && /=/.test(str(x.r).replace(/\{[^{}]*\}|_\{?\w+=/g, ''))) R.push('「' + b.goal + '」的 ' + id + ' 第 ' + (i + 1) + ' 行是新的式子卻沒寫 l，會被接成「上一行＝這一行」：等號左邊放 l、右邊放 r'); }); } }); return { title: b.goal, frames: F }; });
      const { W, css } = await camera(), SB = W.SB, stg = W.document.getElementById('stage'), img = []; let vis = '';
      for (let i = 0; i < SP.length; i++) {
        SB.issues.length = 0; await SB.load(SP[i]); SB.cueOn = false; { const f = SB.frames[SB.frames.length - 1]; f._end += 5; if (SB.total < f._end) SB.total = f._end; } const n = SP[i].frames.length, cols = n > 1 ? 2 : 1, cw = 900, ch = 534, cap = 74, cv = document.createElement('canvas'); cv.width = cw * cols + 8 * (cols + 1); cv.height = Math.ceil(n / cols) * (ch + cap + 8) + 8; const g = cv.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, cv.width, cv.height); let old = '';
        for (let k = 0; k < n; k++) {
          if (j.dead) throw new Error('作廢'); const end = SB.frames[k]._end - .05; for (let q = 0; SB.time < end - 1e-6 && q < 4000; q++) { SB.advance(Math.min(1 / 12, end - SB.time)); if (q % 12 === 11) await nap(0); }
          W.document.getAnimations().forEach(a => { try { if (isFinite(a.effect.getComputedTiming().endTime)) a.finish(); } catch (e) { } }); await nap(120);
          const at = '第 ' + (i + 1) + ' 段第 ' + (k + 1) + ' 句', say = SP[i].frames[k].say, x = 8 + (k % cols) * (cw + 8), y = 8 + (k / cols | 0) * (ch + cap + 8); let im = null; try { im = await W.htmlToImage.toCanvas(stg, { width: 1280, height: 760, pixelRatio: .75, backgroundColor: '#fff', fontEmbedCSS: css || undefined, skipFonts: !css }); } catch (e) { } g.fillStyle = '#fff'; g.fillRect(x, y, cw, ch + cap); if (im) g.drawImage(im, x, y, cw, ch);
          g.fillStyle = '#111'; g.font = '26px sans-serif'; const T = [...((k + 1) + '：' + say)], per = Math.floor((cw - 20) / 26); for (let q = 0; q < 2; q++) g.fillText(T.slice(q * per, (q + 1) * per).join(''), x + 10, y + ch + 30 + q * 32); g.fillStyle = '#000'; g.fillRect(x + cw - 34, y, 34, 30); g.fillStyle = '#fff'; g.fillText(String(k + 1), x + cw - 26, y + 24);
          const now1 = im ? im.toDataURL('image/jpeg', .5) : ''; if (k && now1 && now1 === old) R.push(at + '：畫面和上一句一模一樣'); old = now1; let words = '', small = 99, st9 = '', any = false, shown = 0;
          SB.panels.forEach((p, id) => { if (!p.el || !p.node) return; const c = W.getComputedStyle(p.el); if (c.display === 'none' || +c.opacity < .1) return; const b = p.el.getBoundingClientRect(); if (b.width < 4) return; any = true; shown++; if (b.right > 1284 || b.bottom > 764 || b.left < -4 || b.top < -4) R.push(at + '：' + id + ' 超出畫面');
            p.node.querySelectorAll('text,span,div,td,p,b').forEach(e => { if (![...e.childNodes].some(z => z.nodeType === 3 && z.data.replace(/[\u200b\u2060\s]/g, ''))) return; const r = e.getBoundingClientRect(), s9 = W.getComputedStyle(e); if (!r.width || s9.visibility === 'hidden' || +s9.opacity < .05) return; let z = parseFloat(s9.fontSize); if (e.ownerSVGElement) { const m = e.getScreenCTM(); if (m) z *= Math.hypot(m.a, m.b); } else z *= e.offsetHeight ? r.height / e.offsetHeight : 1; words += ' ' + e.textContent.replace(/\s+/g, ' ').trim(); if (z < small) { small = z; st9 = e.textContent.trim().slice(0, 12); } }); });
          SB.panels.forEach(p => { if (!p.node || !p.node.querySelectorAll) return; const G = [...p.node.querySelectorAll('g[data-k^="id:a"]')].filter(g => /^id:a[\d_]+$/.test(g.getAttribute('data-k'))).map(g => ({ g, t: [...g.querySelectorAll('text')].filter(e => e.textContent.trim()).map(e => ({ s: e.textContent.trim().slice(0, 10), r: e.getBoundingClientRect() })), s: [...g.querySelectorAll('rect,circle,ellipse,polygon,path,line')].map(e => e.getBoundingClientRect()) })); const hit = (a, b) => { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 3 && h > 3 ? w * h / (a.width * a.height || 1) : 0; }; const no = new Set();
            G.forEach((a, i) => G.forEach((b, q) => { if (i === q) return; a.t.forEach(t => { b.t.forEach(u => { if (i < q && hit(t.r, u.r) > .12) no.add('「' + t.s + '」和「' + u.s + '」兩個字疊在一起'); }); b.s.forEach(r => { const z = hit(t.r, r); if (z > .1 && z < .97 && q > i) no.add('「' + t.s + '」被別的演員蓋到'); }); }); })); [...no].slice(0, 3).forEach(x => R.push(at + '：' + x + '，把位置挪開')); });
          if (shown > 2) R.push(at + '：同時擺了 ' + shown + ' 塊圖，全部被擠小。最多兩塊：改同一個 id 的內容，或把這句挪到下一段的 fig');if (!any) R.push(at + '：畫面是空的'); if (small < 12) R.push(at + '：字太小（' + small.toFixed(0) + 'px「' + st9 + '」）'); if ([...say.replace(/[，。、！？「」\s]/g, '')].length > 42) R.push(at + '：太長，拆短');
          const see = l.nums(words).map(z => z.raw), miss = [...new Set(l.nums(say).map(z => z.raw))].filter(z => (z > 2 || z % 1) && !see.some(v => Math.abs(v - z) <= Math.abs(z) * .006)); for (const m of say.matchAll(/(\d+)\s*分之\s*(\d+)/g)) if (words.includes(m[1] + '/' + m[2]) && !words.includes(m[2] + '/' + m[1])) R.push(at + '：話說「' + m[0] + '」，畫面是 ' + m[1] + '/' + m[2] + '，分子分母念反了，應該念 ' + m[2] + ' 分之 ' + m[1]); if (miss.length) R.push(at + '：話裡念到 ' + miss.join('、') + '，畫面上看不到'); vis += at + '：' + words.slice(0, 260) + '\n'; await nap(60);
        }
        [...new Set(SB.issues.filter(z => !/label-ink|label-raster/.test(z.kind)).map(z => z.kind + '：' + str(z.msg).slice(0, 120)))].forEach(z => R.push('第 ' + (i + 1) + ' 段引擎：' + z)); img.push(cv.toDataURL('image/jpeg', .72).split(',')[1]);
      }
      const bad = R.reduce((n, x) => n + (/只剩|讀不到|JSON|畫不出來|沒有題目|空的/.test(x) ? 6 : /超出|一模一樣|同時擺了/.test(x) ? 2 : 1), 0); return { ok: true, R, n: bad, img, vis, beats: s.beats.length };
    }
    const pics = (S, tag) => [].concat(...S.img.map((d, i) => [{ type: 'text', text: tag + '第 ' + (i + 1) + ' 段（左到右、上到下是順序，每格下面印著那一句話）' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: d } }]));
    const rep = S => S.R.length ? '自動檢查抓到：\n- ' + S.R.slice(0, 24).join('\n- ') : '自動檢查沒有抓到問題';

    /* ── 完整生產線 ── */
    async function full(j) {
      const t = topic(j), sj = str(X.state().sj), step = s => { j.step = s; };
      step('查證'); const web = kind(sj) !== 'calc' ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }] } : {}; const C3 = (await Promise.all([0, 1, 2].map(i => soft(ask(j, '查證', [P.C], t, i ? {} : web))))).filter(Boolean), C = C3.length > 1 ? await soft(ask(j, '對答案', [P.C2], t + C3.map((x, i) => '\n\n【助教 ' + (i + 1) + (i ? '' : web.tools ? '（有上網查）' : '') + '】\n' + x).join(''))) || C3[0] : C3[0] || ''; const base = t + (C ? '\n\n【查證過的事實】（只能用這裡有的事實和原文；「不能說的話」一句都不能說）\n' + C : '');
      step('設計'); const Mo = await Promise.all(P.WAY.map(w => soft(ask(j, '設計', [P.M], base + '\n\n【找世界的方向】' + w))));
      step('講稿'); const W = (await Promise.all(P.WAY.map((w, i) => soft(ask(j, '講稿', [GUIDE + '\n\n' + P.W + md(pickMd(sj))], base + (Mo[i] ? '\n\n【小世界】\n' + Mo[i] : '\n\n【找例子的方向】' + w)))))).filter(Boolean); if (!W.length) throw new Error('講稿都沒寫成');
      step('定稿'); const E = await soft(ask(j, '定稿', [GUIDE + '\n\n' + P.E + md(pickMd(sj).split('══════')[0])], base + W.map((x, i) => '\n\n【草稿 ' + '甲乙'[i] + '】\n' + x).join(''))); j.script = (E.split(/^【定稿】\s*$/m).pop() || '').trim(); if (j.script.length < 200) j.script = W[0];
      step('畫圖'); const sys = X.sys(sj + ' ' + nm(j.secs, j.k) + ' ' + j.script), F0 = sys.concat({ type: 'text', text: FMT() + '\n\n' + P.F + '\n\n' + P.STAGE + '\n\n【示範：寫好的 JSON】（學它同一張主圖一句一句長出來）\n' + pickJs(sj), cache_control: { type: 'ephemeral' } }), kd = X.kinds(nm(j.secs, j.k) + ' ' + j.script.slice(0, 900), sj);
      const Fg = await Promise.all(P.ROAD.map(w => soft(ask(j, '畫圖', F0, base + '\n\n【定稿的講稿】\n' + j.script + (kd ? '\n\n【這一節最可能用得到的圖】（完整寫法；不合適就不用）\n' + kd : '') + '\n\n【這次的畫法】' + w)).then(fence))); let V = Fg.filter(Boolean).map(x => ({ x })); if (!V.length) throw new Error('圖都沒畫成');
      step('拍照'); for (const v of V) try { v.S = await shoot(v.x, j); } catch (e) { if (/作廢/.test(e.message)) throw e; log('備課', '拍照沒成功：' + str(e.message).slice(0, 60)); v.S = null; }
      const ok = V.filter(v => v.S && v.S.ok); if (!ok.length) { if (V.some(v => !v.S)) return V[0].x; throw new Error('畫出來的都過不了核對'); }
      step('抓錯'); const T2 = await soft(ask(j, '抓錯', [P.V], [{ type: 'text', text: base }].concat(...ok.map((v, i) => [{ type: 'text', text: '═══ 版本 ' + '甲乙'[i] + ' ═══\n' + rep(v.S) }].concat(pics(v.S, '版本' + '甲乙'[i] + ' ')))).concat({ type: 'text', text: '請照說明逐格檢查，最後寫【選】和【一定要改】。' })));
      const c = /【選】\s*[：:]?\s*(版本)?\s*乙/.test(T2) && ok[1] ? 1 : 0; let best = ok[c]; if (!/【選】/.test(T2) && ok[1] && ok[1].S.n < ok[0].S.n) best = ok[1]; const list = (T2.split(/【一定要改】/)[1] || '').trim(); j.pick = best.x; if (!list && !best.S.R.length) return best.x;
      step('修正'); const Xs = [{ type: 'text', text: FMT() + '\n\n' + P.X + '\n\n' + P.STAGE, cache_control: { type: 'ephemeral' } }]; let fixT = list;
      for (let r = 0; r < 2; r++) {
        const y = fence(await soft(ask(j, '修正', sys.concat(Xs), [{ type: 'text', text: base + '\n\n【定稿的講稿】\n' + j.script + (kd ? '\n\n【可以用的圖】\n' + kd : '') + '\n\n【現在的 JSON】\n' + best.x }].concat(pics(best.S, '現在的畫面 ')).concat({ type: 'text', text: rep(best.S) + (fixT ? '\n\n【看圖的人說一定要改】\n' + fixT : '') + '\n\n改好後輸出整份 JSON。' })))); if (!y) break;
        let S = null; try { S = await shoot(y, j); } catch (e) { if (/作廢/.test(e.message)) throw e; } if (!S || !S.ok || S.beats < best.S.beats || S.n > best.S.n + 3) { log('備課', '修過的比較差，留原本的'); break; }
        const v2 = await soft(ask(j, '複查', [P.V2], [{ type: 'text', text: base + '\n\n【上次說要改的】\n' + (fixT || '（沒有）') }].concat(pics(best.S, '改之前 ')).concat(pics(S, '改之後 ')).concat({ type: 'text', text: rep(S) }))); if (/【用】\s*[：:]?\s*改之前/.test(v2)) { log('備課', '複查說改之前比較好'); break; } best = { x: y, S }; fixT = (v2.split(/【還要改】/)[1] || '').trim(); if (!fixT || /^（?沒有/.test(fixT)) break;
      }
      return best.x;
    }
    /* 快速版：一次寫完 */
    async function fast(j) { const sj = str(X.state().sj), sys = X.sys(sj + ' ' + nm(j.secs, j.k)), kd = X.kinds(nm(j.secs, j.k), sj); const t = fence(await ask(j, '快速版', sys.concat({ type: 'text', text: GUIDE + '\n\n' + FMT() + '\n\n' + P.Q + '\n\n' + P.STAGE + '\n\n【示範：寫好的 JSON】\n' + pickJs(sj) }), topic(j) + (kd ? '\n\n【這一節最可能用得到的圖】\n' + kd : ''))); if (!t) throw new Error('沒有 JSON'); return t; }

    function start(secs, k, name, quick) {
      const id = key(secs, k); if (J.has(id)) return J.get(id); const s = X.state(), j = { id, secs: secs.slice(), k, name: name || '', quick: !!quick, rules: str(s.rules), t: now(), dead: false, step: '', meta: new Set(), script: '', run: true, text: '' }; J.set(id, j); stat.run++;
      j.p = (quick ? fast(j) : full(j)).catch(e => { if (j.dead) throw e; log('備課', '「' + nm(secs, k) + '」完整版沒做成（' + str(e && e.message || e).slice(0, 50) + '），改用' + (j.pick ? '修之前的' : '快速版')); return j.pick || fast(j); }).then(t => { t = compile(t); j.run = false; j.text = t; stat.run--; stat[quick ? 'fast' : 'done']++; log('備課', '「' + nm(secs, k) + '」' + (quick ? '快速版' : '完整版') + '備好了（' + ((now() - j.t) / 1000).toFixed(0) + ' 秒）'); return t; }, e => { j.run = false; stat.run--; if (!j.dead) { stat.fail++; J.delete(id); } return ''; });
      log('備課', '開始備「' + nm(secs, k) + '」' + (quick ? '（快速版）' : '')); return j;
    }
    const kill = j => { j.dead = true; J.delete(j.id); j.meta.forEach(m => { try { m.abort && m.abort(); } catch (e) { } }); };
    /* 每 1.5 秒看一次現在上到哪：在選路線就先備每條路線的第一節；選好了就往前備三節；換路線、換主題就把不用的停掉 */
    function tick() {
      let s; try { s = X.state(); } catch (e) { return; } if (!s || !s.on) return; const busy = () => [...J.values()].filter(j => j.run && !j.quick).length;
      if (s.plans && s.plans.length) { const ids = new Set(s.plans.map(p => key(p.secs, 0))); [...J.values()].forEach(j => { if (j.k === 0 && j.quick && j.run && !ids.has(j.id)) kill(j); }); s.plans.slice(0, 3).forEach(p => p.secs && p.secs.length && start(p.secs, 0, p.name, 1)); return; }
      if (!s.secs || !s.secs.length) return; const pre = key(s.secs, 0).slice(0, -1); [...J.values()].forEach(j => { if (!j.id.startsWith(pre)) kill(j); });
      if (s.sec === 0 && !J.has(key(s.secs, 0))) start(s.secs, 0, s.name, 1); for (let k = s.sec + 1; k <= s.sec + AHEAD && k < s.secs.length; k++) if (busy() < MAXRUN) start(s.secs, k, s.name);
    }
    /* 混合層要教案：備好的直接給；他後來改了要求，就拿備好的去改；沒備到的當場寫一次 */
    async function notes(o) {
      const st = o.st, j = st && J.get(key(st.secs, st.sec)), send = t => { try { o.onText && o.onText(t, t); } catch (e) { } return { text: t, model: H }; }, rules = str(X.state().rules); let t = '';
      const me = { dead: false, meta: new Set() }; if (o.meta) o.meta.abort = () => { me.dead = true; me.meta.forEach(m => { try { m.abort && m.abort(); } catch (e) { } }); };
      if (j) t = await j.p; if (t && j.rules === rules) { stat.use++; return send(t); }
      const last = o.messages[o.messages.length - 1].role === 'system' ? o.messages[o.messages.length - 2] : o.messages[o.messages.length - 1], u = typeof last.content === 'string' ? last.content : last.content.map(x => x.text || '').join('\n');
      stat.fast++; const sj = str(X.state().sj); return send(compile(fence(await ask(me, t ? '改要求' : '快速版', o.system.concat({ type: 'text', text: GUIDE + '\n\n' + P.Q + '\n\n' + P.STAGE + '\n\n【示範：寫好的 JSON】\n' + pickJs(sj) }), u + (t ? '\n\n【已經備好的一份】他剛剛改了要求，照新的要求改這一份，其他不動，輸出整份 JSON：\n' + t : '')))));
    }
    const call = o => o.task === 'mxnotes' ? notes(o) : X.call(Object.assign({}, o, /sonnet|opus/.test(str(o.m)) ? { m: H } : null));
    let iv = 0; const go = () => { if (!iv) iv = setInterval(tick, 1500); };
    return { compile, fence, call, go, stop: () => { clearInterval(iv); iv = 0;[...J.values()].forEach(kill); }, tick, start, shoot, stat, jobs: () => [...J.values()].map(j => ({ sec: j.k, name: nm(j.secs, j.k), step: j.run ? j.step || '寫' : '好了', quick: j.quick, s: Math.round((now() - j.t) / 1000), text: j.text })), P };
  };
});
