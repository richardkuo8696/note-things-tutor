/* 混合上課（12/27）：Sonnet 先寫好接下來兩段，Haiku 只聽懂他這句話、決定走哪一條、說一兩句。規劃在 plan-v2.md。
   只有 mix.html 的分頁（MIX2）才載入，正式版一字不變。純邏輯，不碰 DOM：畫圖試畫、送請求都由 X 給；node 可以直接 require 測（mixa/test/mixer.js）。
   1 pack：背後請 Sonnet 寫講稿包，邊收邊讀，一段寫完、核對過就能用
   2 router：Haiku 整則收完、核對過才交出去；沒把握就回 null 或 live，由 Sonnet 現寫
   3 核對：圖、facts、話、題目裡帶單位的數字要是同一組（根因：圖是 10 Ω、話說 11.6 V，每一邊自己看都對） */
(function (root) {
  'use strict';
  const PACK = '這次不是上課當下，是先寫好接下來的 2 段，等一下會用你的聲音講出來。只輸出 JSON：\n' +
    '{"cur":{"key":["剛問的那題答對一定要有的要點"],"trap":"最可能的誤會"},"facts":[{"n":"名稱","v":"數值含單位，或一句結論"}],\n' +
    ' "beats":[{"goal":"這段讓他懂什麼","open":"第一句","frames":[{"say":"…","show":{…}}],"calc":[["算式",結果]],"ask":"…","qt":"…","pt":"這題考的道理，10 字內","key":["…"],"trap":"…","end":false}]}\n' +
    '你還不知道他會怎麼回，所以：\n' +
    '- 先看他最近說的話。他會了的、嫌簡單的、問過的道理，都不要再出現；換方向或換數字問，仍然是同一題。\n' +
    '- 兩段要往上走：第二段用得到第一段的結果，不是同一件事換個例子。\n' +
    '- open 只負責把人帶進來，拿掉它後面照樣聽得懂；不要寫「對」「沒錯」這種回應他的話。\n' +
    '- ask 要值得他花時間想：答得出來就表示真的懂這段的道理。只看圖就能作答，用到的數字圖上都看得到。\n' +
    '- key 寫道理不寫標準句子，1～2 點，換個說法也判斷得出來。\n' +
    '- 同一個量從頭到尾只有一個數值、一個符號、一種叫法，圖、話、題目、facts 都一樣；圖用預設值的也寫出來。\n' +
    '- 算出來的數字都放進 calc，從圖上的數值算起，不要先代好中間值；算式只用數字、+-*/^()、sqrt exp ln log10 sin cos tan pi，角度用弧度。\n' +
    '- facts 只放他可能回頭問的，最多 8 條。這一節教到這段就完整了，end 才寫 true。\n' +
    '寧可少講一點，把為什麼講透。';
  const ROUTE = '你就是正在一對一上課的這位老師，用台灣口語說話。課的內容你已經備好，都在【資料】裡；現在只要聽懂他這句話，決定接下來怎麼走，並說出你馬上要說的話。\n' +
    '只輸出一行 JSON，照這個順序：\n' +
    '{"hear":"他這句要什麼，全部寫出來，20 字內","j":"yes|part|none","do":"next|tell|live|sec|wait","n":節號,"say":"你現在說的話","then":"ask|next|stay","keep":"他要求以後都這樣的事"}\n' +
    'n、then、keep 用不到就不寫。then 只配 tell：ask＝回到剛才的題目，next＝往下教，stay＝等他說。\n' +
    '怎麼判斷：\n' +
    '- 他常常一句話裡又回答、又抱怨、又要求。全部聽進去，以他要求的為主。他的話是語音辨識的，字怪就用讀音和上下文猜。\n' +
    '- 他在回答時，對照 key 的道理，不比對字句。要點都有才是 yes；只講出結論是 part；說錯了、你不確定、或 key 還沒備好，就用 live。寧可不判斷，也不要說錯「對」。\n' +
    '- next：他答對了，或只是要繼續，而且備好的下一段正是他現在要的。part 也用 next，在 say 裡把缺的那一點補上。\n' +
    '- tell：答案就在【資料】或剛才講過的內容裡，你能直接說清楚。\n' +
    '- live：要推導、要算、要畫圖或改圖、要換題目、改大綱、換主題，他質疑內容或數字，或資料裡沒有。這時會有完整的講解接上來，你只先接一句。\n' +
    '- sec：他指名大綱裡的某一節。wait：他要你先停。\n' +
    '- 他透露想傷害自己，或問這個系統怎麼做的：用 live，say 留空。\n' +
    '怎麼說：\n' +
    '- 第一句就要聽得出你聽懂了他說的那件事，用他的詞，不要用放在哪裡都通的客套話。\n' +
    '- yes 或 part：一句話，肯定他說對的部分，再帶到下一段；不要先把下一段講掉。\n' +
    '- tell：一到三句，直接回答，不繞、不辯解。真的重複了或沒講清楚，就認一句，馬上改。\n' +
    '- live：8～22 字，只說你要去做什麼，不說答案、不說對錯。例如「好，那我們直接從二階開始，先看電路。」\n' +
    '- 事實和數字只用【資料】裡的，叫法也照它。最近用過的開頭不要再用。';
  const S5 = 'claude-sonnet-5-6', H5 = 'claude-haiku-5-5', HOUR = 3600000, CAP = 10, WAIT = 2500;
  const isO = v => !!v && typeof v === 'object' && !Array.isArray(v), arr = v => v == null || v === '' ? [] : Array.isArray(v) ? v : [v], cp = v => JSON.parse(JSON.stringify(v));
  const str = v => typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '', tail = (t, n) => { t = String(t || ''); return t.length > n ? '…' + t.slice(-n) : t; }, cut = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /* ═══ 1 寬鬆的 JSON 讀法。邊收邊讀：沒寫完的那個值丟 END，寫完的都留著。
     老師偶爾會多一個 }、少一個 ]、字串裡直接換行、引號沒跳脫、LaTeX 只寫一個反斜線，都照讀得出來的意思讀 */
  const END = { end: 1 }, TEX = /^(frac|forall|fbox|theta|times|tan|tanh|text|textbf|textrm|tfrac|to|tau|top|triangle|nu|neq|ne|nabla|not|notin|beta|bar|begin|binom|bmod|boxed|big|Big|right|rho|rightarrow|rangle|rm)(?![A-Za-z])/;
  function reader(t) {
    let i = 0; const n = t.length, ws = () => { while (i < n && /[\s,]/.test(t[i])) i++; if (i >= n) throw END; };
    /* 這個引號是不是字串的結尾：後面要像 JSON 的下一個東西。看不出來（剛好收到這裡）就當還沒寫完 */
    const shut = (j, key) => { let k = j + 1; while (k < n && /\s/.test(t[k])) k++; if (k >= n) throw END; const c = t[k]; if (key) return c === ':'; if (c === '}' || c === ']') return true; if (c === '"') return /^"\w{1,12}"\s*:/.test(t.slice(k, k + 24)); if (c !== ',') return false; k++; while (k < n && /\s/.test(t[k])) k++; if (k >= n) throw END; return /["{[\]}\d.tfn-]/.test(t[k]); };
    function s(key) {
      let o = ''; i++;
      for (;;) {
        if (i >= n) throw END; const c = t[i];
        if (c === '\\') {
          if (i + 1 >= n) throw END; const x = t[i + 1]; if (x === 'u') { const h = t.slice(i + 2, i + 6); if (h.length < 4) throw END; if (/^[\da-f]{4}$/i.test(h)) { o += String.fromCharCode(parseInt(h, 16)); i += 6; continue; } }
          if (/["\\/]/.test(x)) { o += x; i += 2; continue; }
          if (/[bfnrt]/.test(x) && !TEX.test(t.slice(i + 1, i + 14))) { o += { b: '\b', f: '\f', n: '\n', r: '', t: '\t' }[x]; i += 2; continue; }
          o += '\\'; i++; continue;
        }
        if (c === '"' && shut(i, key)) { i++; return o; }
        o += c; i++;
      }
    }
    function val() {
      ws(); const c = t[i]; if (c === '{') return obj(); if (c === '[') return list(); if (c === '"') return s();
      const j = i; while (i < n && !/[,}\]\n"]/.test(t[i])) i++; if (i >= n) throw END; const w = t.slice(j, i).trim(); if (!w && i === j) i++; if (w === 'true') return true; if (w === 'false') return false; if (w === 'null' || !w) return null; return w !== '' && isFinite(+w) ? +w : w;
    }
    function obj(on) {
      const o = {}; i++;
      for (;;) {
        ws(); const c = t[i]; if (c === '}') { i++; return o; } if (c === ']' || c === '{') return o;   /* 少寫 }：到這裡就算收尾，交給外層 */
        if (c !== '"') { i++; continue; } const k = s(true); ws(); if (t[i] === ':') i++; if (on && on[k]) { ws(); if (t[i] === '[') { o[k] = list(on[k]); continue; } } o[k] = val(); if (on) on._(k, o[k]);
      }
    }
    function list(on) {
      const o = []; i++;
      for (;;) {
        ws(); const c = t[i]; if (c === ']') { i++; return o; } if (c === '}') { if (o.length && isO(o[o.length - 1])) { i++; continue; } return o; }
        if (c === '"' && o.length) { const j = i, v = s(); if (typeof v === 'string') { let k = i; while (k < n && /\s/.test(t[k])) k++; if (k >= n) throw END; if (t[k] === ':') { i = j; return o; } } o.push(v); if (on) on(v); continue; }
        const v = val(); o.push(v); if (on) on(v);
      }
    }
    return { start() { const m = t.search(/\{\s*"/); if (m < 0) throw END; i = m; }, obj };
  }
  const read = t => { const r = reader(String(t || '')); r.start(); return r.obj(); };
  /* 讀到哪算哪：{cur, facts, beats:[寫完的段], full:整包收完} */
  function readPack(t) {
    const o = { cur: null, facts: null, beats: [], full: false }, r = reader(String(t || ''));
    try { r.start(); r.obj({ beats: b => { if (isO(b)) o.beats.push(b); }, _: (k, v) => { if (k === 'cur' && isO(v)) o.cur = v; if (k === 'facts' && Array.isArray(v)) o.facts = v; } }); o.full = true; } catch (e) { if (e !== END) throw e; }
    return o;
  }

  /* ═══ 2 算式：只認數字、四則、次方和列出來的函數，不執行任何程式碼 */
  const FN = { sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, log10: Math.log10, log2: Math.log2, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, atan2: Math.atan2, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, abs: Math.abs, pow: Math.pow, min: Math.min, max: Math.max, round: Math.round, floor: Math.floor, ceil: Math.ceil };
  /* 回傳 {v, lit:[{v,raw,fn}]}；lit 是算式裡直接寫出來的數字，fn＝寫在函數裡面。看不懂就丟錯 */
  function calcEval(src, o) {
    o = o || {}; let t = String(src == null ? '' : src).replace(/[０-９．（）＋－＊／＝]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)); if (!t.trim() || t.length > 300) throw new Error('算式太長或是空的');
    t = t.replace(/Math\./g, '').replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/π/g, ' pi ').replace(/√/g, 'sqrt ').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^').replace(/=\s*$/, '');
    const T = []; let m; const R = /\s*(?:(\d+(?:\.\d*)?(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|([A-Za-z][A-Za-z\d]*)|([-+*/^(),!%]))/y; while (R.lastIndex < t.length) { if (/^\s*$/.test(t.slice(R.lastIndex))) break; const at = R.lastIndex; m = R.exec(t); if (!m) throw new Error('看不懂「' + t.slice(at, at + 8) + '」'); T.push(m[1] != null ? { n: +m[1], raw: m[1] } : m[2] ? { w: m[2] } : { p: m[3] }); }
    let i = 0, dp = 0, fn = 0; const lit = [], is = p => T[i] && T[i].p === p, need = p => { if (!is(p)) throw new Error('括號不對'); i++; };
    const sum = () => { if (++dp > 60) throw new Error('太深'); let a = mul(); while (is('+') || is('-')) { const s = T[i++].p, b = mul(); a = s === '+' ? a + b : a - b; } dp--; return a; };
    const mul = () => { let a = un(); for (;;) { if (is('*') || is('/')) { const s = T[i++].p, b = un(); a = s === '*' ? a * b : a / b; } else if (T[i] && (T[i].n != null || T[i].w || is('('))) a *= pw(); else return a; } };
    const un = () => { if (is('-')) { i++; return -un(); } if (is('+')) { i++; return un(); } return pw(); };
    const pw = () => { let a = at(); while (is('!') || is('%')) { if (T[i++].p === '%') a /= 100; else { if (!(a >= 0 && a <= 100 && a === Math.floor(a))) throw new Error('階乘不對'); let f = 1; for (let k = 2; k <= a; k++)f *= k; a = f; } } if (is('^')) { i++; return Math.pow(a, un()); } return a; };
    const at = () => {
      const x = T[i++]; if (!x) throw new Error('算式沒寫完'); if (x.n != null) { lit.push({ v: x.n, raw: x.raw, fn }); return x.n; } if (x.p === '(') { const v = sum(); need(')'); return v; }
      if (!x.w) throw new Error('算式不對'); const w = x.w; if (/^(pi|PI)$/.test(w)) return Math.PI; if (w === 'e' || w === 'E') return Math.E; let f = Object.prototype.hasOwnProperty.call(FN, w) ? FN[w] : w === 'log' ? (o.log10 ? Math.log10 : Math.log) : null; if (!f) throw new Error('不認得「' + w.slice(0, 12) + '」');
      if (o.deg && /^(sin|cos|tan)$/.test(w)) { const g = f; f = v => g(v * Math.PI / 180); } fn++; let A; if (is('(')) { i++; A = [sum()]; while (is(',')) { i++; A.push(sum()); } need(')'); } else A = [at()]; fn--; return f(...A);
    };
    const v = sum(); if (i < T.length) throw new Error('算式後面多了東西'); if (!isFinite(v)) throw new Error('算不出來'); return { v, lit };
  }

  /* ═══ 3 找出字裡的數字和單位 */
  const norm = t => String(t == null ? '' : t).replace(/[０-９Ａ-Ｚａ-ｚ．％＋＝（）／：]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\u2126/g, 'Ω').replace(/µ/g, 'μ').replace(/[−–]/g, '-').replace(/10([⁻⁺]?[⁰¹²³⁴-⁹]+)/g, (a, b) => '10^' + [...b].map(c => c === '⁻' ? '-' : c === '⁺' ? '' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')).replace(/\\(?:,|;|!|:|quad|text|mathrm)/g, ' ').replace(/\\Omega/g, 'Ω').replace(/\\mu\s*/g, 'μ').replace(/\\times/g, '×').replace(/\\%/g, '%');
  const PRE = { k: 1e3, K: 1e3, M: 1e6, G: 1e9, m: 1e-3, 'μ': 1e-6, u: 1e-6, n: 1e-9, p: 1e-12, c: 1e-2, 千: 1e3, 百萬: 1e6, 毫: 1e-3, 微: 1e-6, 奈: 1e-9, 皮: 1e-12 }, NOL = '(?![A-Za-z\\d₀-₉_\'’])';
  const C1 = { 歐姆: 'Ω', 歐: 'Ω', 伏特: 'V', 伏: 'V', 安培: 'A', 安: 'A', 亨利: 'H', 亨: 'H', 法拉: 'F', 瓦特: 'W', 瓦: 'W', 赫茲: 'Hz', 赫: 'Hz', 焦耳: 'J', 牛頓: 'N', 庫侖: 'C', 帕斯卡: 'Pa', 特斯拉: 'T', 分貝: 'dB', 莫耳: 'mol', 秒: 's', 電子伏特: 'eV' };
  const C2 = { 平方公尺: ['m²', 1], 平方公分: ['m²', 1e-4], 立方公尺: ['m³', 1], 立方公分: ['m³', 1e-6], 公尺: ['m', 1], 米: ['m', 1], 公分: ['m', .01], 公釐: ['m', .001], 毫米: ['m', .001], 奈米: ['m', 1e-9], 微米: ['m', 1e-6], 公里: ['m', 1e3], 公斤: ['kg', 1], 公克: ['kg', .001], 毫克: ['kg', 1e-6], 公噸: ['kg', 1e3], 克: ['kg', .001], 公升: ['L', 1], 毫升: ['L', .001], 分鐘: ['s', 60], 小時: ['s', 3600], 大氣壓: ['atm', 1], 度C: ['°C', 1], 度: ['°', 1], 塊錢: ['元', 1], 元: ['元', 1], 倍: ['倍', 1], 趴: ['%', 1], 位元組: ['B', 1], 位元: ['bit', 1] };
  /* 每一列：[樣子, 結果 → [量, 換成標準單位的倍數]]。F、H 沒有字首、C、K、L、T 只有字母的不認：化學式、選項、代號太多 */
  const UN = [
    [/m\/s(?:²|\^2)/y, () => ['m/s²', 1]], [/(k?)m\/(s|h)/y, m => ['m/s', (m[1] ? 1e3 : 1) / (m[2] === 'h' ? 3600 : 1)]], [/rad\/s/y, () => ['rad/s', 1]], [/公(尺|里)每(秒平方|平方秒|秒|小時)/y, m => [/平方/.test(m[2]) ? 'm/s²' : 'm/s', (m[1] === '里' ? 1e3 : 1) / (m[2] === '小時' ? 3600 : 1)]],
    [new RegExp('([kKMGmμunp]?)\\s?(Ω|ohms?)', 'y'), m => ['Ω', PRE[m[1]] || 1]], [new RegExp('([kKMGmμunp]?)(Hz|eV|Pa|V|A|W|J|N)' + NOL, 'y'), m => [m[2], PRE[m[1]] || 1]], [new RegExp('([mμunp])(F|H)' + NOL, 'y'), m => [m[2], PRE[m[1]]]],
    [new RegExp('([kcmμun]?)m(²|\\^2|³|\\^3)', 'y'), m => { const p = /[²2]/.test(m[2]) ? 2 : 3; return [p === 2 ? 'm²' : 'm³', Math.pow(PRE[m[1]] || 1, p)]; }], [new RegExp('([kcmμun]?)m' + NOL, 'y'), m => ['m', PRE[m[1]] || 1]], [new RegExp('([km]?)g' + NOL + '(?!\\s*(?:sin|cos|tan|h\\b))', 'y'), m => ['kg', (PRE[m[1]] || 1) / 1e3]],
    [new RegExp('([mμun]?)s' + NOL + '(?!\\s*軌)', 'y'), m => ['s', PRE[m[1]] || 1]], [/m[Ll](?![A-Za-z])/y, () => ['L', .001]], [new RegExp('(m?)mol' + NOL, 'y'), m => ['mol', m[1] ? 1e-3 : 1]], [/dB/y, () => ['dB', 1]], [/°C|℃/y, () => ['°C', 1]], [/°|deg/y, () => ['°', 1]], [/%/y, () => ['%', 1]],
    [new RegExp('(' + Object.keys(C2).join('|') + ')(?!拉)', 'y'), m => C2[m[1]]], [new RegExp('(百萬|千|毫|微|奈|皮)?(電子伏特|' + Object.keys(C1).filter(k => k !== '電子伏特').join('|') + ')(?![洲全靜排心斯])', 'y'), m => [C1[m[2]], PRE[m[1]] || 1]]
  ];
  const unitAt = (t, i) => { while (t[i] === ' ') i++; for (const [r, f] of UN) { r.lastIndex = i; const m = r.exec(t); if (m) { const u = f(m); return { dim: u[0], f: u[1], end: r.lastIndex }; } } return null; };
  const CD = '零〇一二兩三四五六七八九', cd = c => { const k = CD.indexOf(c); return k < 2 ? 0 : k < 4 ? k - 1 : k < 5 ? 2 : k - 2; };
  function cnNum(s) { const [a, b] = s.split('點'); let tot = 0, sec = 0, d = 0, seq = '', any = false; for (const c of a) { if (CD.includes(c)) { d = cd(c); seq += d; } else { any = true; const u = { 十: 10, 百: 100, 千: 1000 }[c]; if (u) { sec += (d || (u === 10 && !sec ? 1 : 0)) * u; } else { tot = (tot + sec + d) * (c === '萬' ? 1e4 : 1e8); sec = 0; } d = 0; } } const v = any ? tot + sec + d : +(seq || 0); return b ? +(v + '.' + [...b].map(cd).join('')) : v; }
  const CLS = /^\s*(?:個|條|節|題|段|格|步|張|句|次|頁|種|階|級|點|項|位|隻|顆|類|層|組|對|名|本|行|列|號|進位|年|月|日|人|者|樣|件|邊|維|極|相|and|和|、)/;
  /* 找數字。回傳 {raw 寫的數, dim 量, f 倍率, si 標準單位的值, dec 小數位, tol 四捨五入的誤差（同 raw 的單位）, at, end, cn 中文數字} */
  function nums(t0) {
    const t = norm(t0), o = []; let m;
    const put = (raw, mul, dec, at, end, cn, pct) => {
      const u = pct ? { dim: '%', f: 1, end } : unitAt(t, end), z = /\d/.test(t[at]) && !dec && mul === 1 ? (String(raw).match(/0+$/) || [''])[0].length : 0, r = raw * mul; let dim = u ? u.dim : '', f = u ? u.f : 1;
      if (u && dim === 'm') { const p = t.slice(Math.max(0, at - 5), at).match(/每(秒|小時|分鐘)\s*$/); if (p) { dim = 'm/s'; f /= p[1] === '秒' ? 1 : p[1] === '分鐘' ? 60 : 3600; } }
      o.push({ raw: r, dim, f, si: r * f, dec, tol: .5 * Math.pow(10, -dec) * mul, zt: r >= 100 && z ? .5 * Math.pow(10, z) : 0, at, end: u ? u.end : end, cn: !!cn, txt: t.slice(at, u ? u.end : end) });
    };
    const A = /(?<![A-Za-z_\d.])(\d{1,3}(?:,\d{3})+(?![\d,])(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)(?:(?:\s*[×x*]\s*10\s*\^\s*\{?\s*(-?\d+)\s*\}?)|(?:[eE]([-+]?\d+)(?![\dA-Za-z])))?(\s*(?:百萬|萬|億)(?!一))?/g;
    while ((m = A.exec(t))) { const s = m[1].replace(/,/g, ''), w = (m[4] || '').trim(), mul = Math.pow(10, +(m[2] || m[3] || 0)) * (w === '百萬' ? 1e6 : w === '萬' ? 1e4 : w === '億' ? 1e8 : 1); put(+s, mul, (s.split('.')[1] || '').length, m.index, A.lastIndex, false, /百分之\s*$/.test(t.slice(0, m.index))); }
    const B = /(?<![幾數好多第\d點零〇一二兩三四五六七八九十百千萬億])([零〇一二兩三四五六七八九十][零〇一二兩三四五六七八九十百千萬億]*(?:點[零〇一二三四五六七八九]+)?)/g;
    /* 「五千歐姆」的千算進數字裡；「十八點五」的小數照念的位數 */
    while ((m = B.exec(t))) put(cnNum(m[1]), 1, (m[1].split('點')[1] || '').length, m.index, B.lastIndex, true, /百分之\s*$/.test(t.slice(0, m.index)));
    return o.sort((a, b) => a.at - b.at).map(x => (x.t = t, x));
  }
  const NEAR = /(大約|約|差不多|將近|接近|大概|快要?|不到|超過|至少|最多|小於|大於|高於|低於|幾乎|逼近)[^，。；！？\d]{0,3}$/;
  const clause = x => { const a = x.t.slice(0, x.at); return a.slice(Math.max(...['，', '。', '；', '！', '？', '\n', ',', ';'].map(c => a.lastIndexOf(c))) + 1); };
  /* 換一個條件來講（「換成 100 歐姆」「如果 R 是 20 Ω」）：這個數字是新條件，圖上本來就沒有 */
  const HYP = /(如果|假設|假如|要是|假使|若是?|改成|換成|改為|換為|調成|調到|改用|換上)[^，。；！？]*$/;
  /* 要核對的數字：帶單位的才算。「一階、兩個、第一條、1 和 2」沒有單位，本來就不會進來；下面拿掉的是中文裡長得像單位、其實不是數值的 */
  function claims(t, strict) {
    return nums(t).filter(x => {
      if (x.raw === 0) return false; const bf = x.t.slice(0, x.at), af = x.t.slice(x.end); if (/第\s*$/.test(bf)) return false;
      if (x.dim) {
        if (x.dim === '倍' && x.raw < 10 && x.raw % 1 === 0) return false;   /* 兩倍、三倍：是關係，不是數值 */
        if (x.cn) { if (x.raw === 1 && !/^(V|A|Ω|H|F|W|Hz)$/.test(x.dim)) return false; if (x.dim === '元' && x.raw <= 3) return false; if (x.dim === '°' && x.raw < 10) return false; }
        if (/元/.test(x.txt) && /^\s*(?:[一二三]次|樹|素|件|函數|方程|線性|搜尋|運算)/.test(af)) return false;
        return !/每\s*$/.test(bf) || x.raw !== 1;
      }
      if (!strict || CLS.test(af)) return false; if (/^\s*[A-Za-z_~～到至]/.test(af)) return false;
      return !x.cn && x.dec > 0 || /(=|等於)\s*(大約|約)?\s*$/.test(bf) || !x.cn && /(是|為|得到|變成|剩下?|算出來?)\s*(大約|約)?\s*$/.test(bf);
    }).map(x => { x.approx = NEAR.test(x.t.slice(0, x.at)) || /^\s*(左右|上下|以上|以下|多)/.test(x.t.slice(x.end)); x.hyp = HYP.test(clause(x)); return x; });
  }
  /* 兩個數是不是同一個值：18.5 和 18.54 算（照講的那邊的小數位四捨五入）、1600 和 1591.5 算；10 和 11.6 不算 */
  const FAM = [['°', '°C'], ['%', '倍']], compat = (a, b) => a === b || a.split(/[/·²³]/)[0] === b.split(/[/·²³]/)[0] && (/[/]/.test(a) !== /[/]/.test(b)) || FAM[0].includes(a) && FAM[0].includes(b);
  function sameVal(c, s) {
    const hit = (a, b, sf) => { a = Math.abs(a); b = Math.abs(b); const d = Math.abs(a - b), e = 1e-6 * b; if (d <= e) return true; if (!b) return false; return d <= c.tol * 1.02 && d <= .12 * b || c.zt > 0 && d <= c.zt && d <= .015 * b || s.dec > 0 && d <= s.tol * sf * 1.02 && d <= .12 * b || !!c.approx && d <= .1 * b; };
    if (c.dim && s.dim) { if (compat(c.dim, s.dim)) return hit(c.raw, s.si / c.f, s.f / c.f); if (c.dim === '%' && s.dim === '倍') return hit(c.raw, s.raw * 100, 100); return false; }
    if (!s.dim) return hit(c.raw, s.raw, 1) || c.f !== 1 && !!c.dim && hit(c.raw, s.raw / c.f, 1 / c.f) || c.dim === '%' && hit(c.raw, s.raw * 100, 100);
    return hit(c.raw, s.raw, 1) || hit(c.raw, s.si, s.f);
  }
  const has = (c, L) => L.some(s => sameVal(c, s)), num = (v, dim) => ({ raw: v, dim: dim || '', f: 1, si: v, dec: 9, tol: 0, zt: 0 });

  /* ── 圖的參數：網表的元件值（R1 in a 10）、圖上寫「R＝10 Ω」、欄位直接叫 R／L／C 的。named＝{key:名字, x:數值, el:是元件} */
  const EL = { R: ['Ω', '電阻'], L: ['H', '電感'], C: ['F', '電容'], V: ['V', '電源電壓', '電源'], I: ['A', '電流源'] }, SUF = { t: 1e12, g: 1e9, meg: 1e6, k: 1e3, m: 1e-3, u: 1e-6, 'μ': 1e-6, n: 1e-9, p: 1e-12 };
  function netVals(src) {
    const o = [], cnt = {}; norm(src).split(/\n|;|\\n/).forEach(l => { const p = l.trim().split(/\s+/), k = p[0] && p[0][0].toUpperCase(); if (!EL[k] || p.length < 4) return; const s = p.slice(3).filter(x => !/^(dc|ac)$/i.test(x)).join(''), m = s.match(/^(\d+(?:\.\d+)?(?:e[-+]?\d+)?)(meg|[tgkmuμnp])?/i); if (!m) return; const q = m[2] || '', f = !q ? 1 : q === 'M' && k === 'R' ? 1e6 : SUF[q.toLowerCase()] || 1, r = +m[1], x = { raw: r, dim: EL[k][0], f, si: r * f, dec: (m[1].split('.')[1] || '').length, tol: 0, zt: 0, txt: p[0] + ' ' + s }; x.tol = .5 * Math.pow(10, -x.dec); cnt[k] = (cnt[k] || 0) + 1; o.push({ key: p[0], k, x, el: 1 }); });
    /* 只有一個電阻時，「R」「電阻」說的就是它 */
    return o.concat(...o.filter(e => cnt[e.k] === 1).map(e => EL[e.k].slice(1).concat(e.k === 'V' ? [] : [e.k]).map(n => ({ key: n, x: e.x, el: 1 }))));
  }
  const DESC = /^(電阻值?|電感值?|電容值?|電源|電源電壓|電壓|電流|頻率|質量|速度|角度|長度|半徑|高度|力|時間|溫度)?$/, nkey = s => norm(s).replace(/[\s_{}（）()「」]/g, '');
  const factKeys = n => { const w = nkey(n), m = w.match(/^([\u4e00-\u9fff]*)([A-Za-z]{1,2}\d{0,2})([\u4e00-\u9fff]*)$/); return m && DESC.test(m[1]) && DESC.test(m[3]) ? [w, m[2]] : [w]; };
  const pairsIn = t => { const o = [], r = /([A-Za-z]{1,2}_?\{?\d{0,2}\}?)\s*(?:=|:|為|是)\s*$/; nums(t).forEach(x => { if (!x.dim) return; const m = x.t.slice(0, x.at).match(r); if (m && !/[A-Za-z\d]/.test(x.t[x.at - m[0].length - 1] || '')) o.push({ key: nkey(m[1]), x }); }); return o; };
  const NOVAL = /^(x|y|z|at|pos|points|segs|range|axes|from|to|hl|w|h|width|height|size|id|kind|color|seq|focus|view|dur|step|steps?_?n|key)$/i;
  function panelVals(p) {   /* 面板裡老師寫的字和數值；座標、大小這種排版用的不算 */
    const L = [], N = []; const go = (v, k, d) => { if (d > 8 || v == null) return; if (typeof v === 'number') { if (k && !NOVAL.test(k)) L.push(num(v)); return; } if (typeof v === 'string') { if (/^(id|kind|color|key)$/.test(k)) return; if (k === 'src' || /^\s*[RLCVI]\w* \S+ \S+ /.test(v)) { const e = netVals(v); e.forEach(x => { N.push(x); L.push(x.x); }); if (e.length) return; } nums(v).forEach(x => L.push(x)); pairsIn(v).forEach(x => N.push(x)); return; } if (Array.isArray(v)) { if (k === 'src' && v.every(x => typeof x === 'string')) return go(v.join('\n'), k, d + 1); return v.forEach(x => go(x, k, d + 1)); } Object.entries(v).forEach(([q, x]) => { if (NOVAL.test(q) && typeof x !== 'string') return; const e = q.match(/^([RLCV])\d?$/), y = e && (typeof x === 'number' || typeof x === 'string') ? nums(String(x))[0] : null; if (y) { const z = y.dim ? y : Object.assign({}, y, { dim: EL[e[1]][0] }); N.push({ key: q, x: z, el: 1 }); L.push(z); return; } go(x, q, d + 1); }); };
    go(p, '', 0); return { L, N };
  }
  /* facts 裡一個名稱只有一個數值的，才拿來對「同名的量」 */
  const factNames = F => { const o = []; F.forEach(f => { const v = nums(f.v).filter(x => x.dim); if (v.length === 1 && nkey(f.n)) factKeys(f.n).forEach(k => o.push({ key: k, x: v[0], fact: 1 })); }); return o; };
  const factVals = F => [].concat(...F.map(f => nums(f.n + ' ' + f.v)));
  /* 話裡「名稱＋是＋數值」：名稱照已知的找，最長的先 */
  const LINK = /(?:\s|是|為|等於|=|:|大約|約|大概|差不多|只有|有|就|會|也|都|還|剛好|正好|到|衝|升|的值|的大小|數值)*$/, WHEN = /(時候?|瞬間|一開始|起初|此時|剛|之後|以後|過了|第[一二三四五六\d]|當|最後|慢慢|逐漸|換|改|原本|另)/;
  const VARY = /^[vxytiIVqsa]\d?$/;   /* 速度、位置、電流這種代號本來就一直變，除非它是元件的值 */
  function clash(x, N) {
    const c = clause(x), p = nkey(c.replace(LINK, '')); const k = [...new Set(N.map(e => e.key))].sort((a, b) => b.length - a.length).find(q => p.endsWith(q) && !(/^[A-Za-z]/.test(q) && /[A-Za-z\d]/.test(p[p.length - q.length - 1] || ''))); if (!k) return '';
    const L = N.filter(e => e.key === k && compat(e.x.dim, x.dim)); if (!L.length || has(x, L.map(e => e.x))) return '';
    /* 會變的量（電容電壓、速度…）在不同時刻本來就不同值：這句有講時間或條件就不算衝突；元件的值不會變 */
    if (!L.some(e => e.el) && (VARY.test(k) || WHEN.test(p.slice(0, p.length - k.length)))) return ''; return '「' + k + '」一邊是 ' + L[0].x.txt + '，一邊是 ' + x.txt;
  }

  /* 同一段裡省著寫的面板補回完整（規則和 mix-voice.js 的 svMerge 相同）。交出去的一律是完整的圖，不靠前一段記得什麼 */
  function merge(b, p) {
    const o = cp(b); Object.entries(p).forEach(([k0, v]) => { const add = k0[0] === '+', k = add ? k0.slice(1) : k0; if (!k) return; if (v === null) { delete o[k]; return; }
      if (isO(v) && isO(o[k]) && (add || k === 'points' || k === 'labels')) { Object.entries(v).forEach(([n, x]) => { if (x === null) { delete o[k][n]; if (k === 'points' && isO(o.labels) && !(isO(p.labels) && p.labels[n] != null)) delete o.labels[n]; } else o[k][n] = x; }); return; }
      if (add && o[k] != null) { const src = typeof o[k] === 'string' && typeof v === 'string'; if (src) { o[k] += '\n' + v; return; } const L = [].concat(o[k]); [].concat(v).forEach(x => { const i = isO(x) && x.id != null ? L.findIndex(y => isO(y) && y.id === x.id) : -1; if (i >= 0) L[i] = x; else L.push(x); }); o[k] = L; return; }
      o[k] = v; }); return cp(o);
  }
  function fullFrames(F) {
    const M = {}; return F.map(f => { const g = Object.assign({}, f); [].concat(f.hide || []).forEach(id => { delete M[String(id)]; }); if (!isO(f.show)) return g; g.show = {};
      Object.entries(f.show).forEach(([id, p]) => { if (!isO(p)) { g.show[id] = p; return; } const b = M[id], plus = Object.keys(p).some(k => k[0] === '+'); const q = merge(b && (p.kind ? p.kind === b.kind && plus : true) ? b : {}, p); M[id] = q; g.show[id] = q; }); return g; });
  }

  /* ═══ 4 把話接順 */
  const PUN = /[。！？!?…]["」』]?$/, OPENER = /^\s*(?:好的?|對(?:啊|呀|的)?|沒錯|是的|嗯+|OK|ok|答對了|正確|很好|沒問題|了解)\s*[，,。！!、]\s*/;
  const bare = t => String(t || '').replace(/[\s，。！？,.!?、「」『』：:；;～~]/g, ''), bg = t => { const o = new Set(); t = bare(t); for (let i = 0; i + 1 < t.length; i++)o.add(t.substr(i, 2)); return o; };
  const lap = (a, b) => { const A = bg(a), B = bg(b); let c = 0; A.forEach(x => { if (B.has(x)) c++; }); return c / Math.max(1, Math.min(A.size, B.size)); };
  const noOpen = t => { let s = String(t || '').trim(), k = 0; while (OPENER.test(s) && k++ < 3) s = s.replace(OPENER, ''); return s; };
  const dot = t => { t = String(t || '').trim().replace(/[，,、：:；;\s]+$/, ''); return !t ? '' : PUN.test(t) ? t : t + '。'; };
  const GUIDE = /(接下來|接著|再來|下一步|下一段|往下|我們來|來看|先看|那就|那我們|我們(?:就|再|先|直接)?看)/;
  /* 反應句＋開場＋第一格。開場拿掉也聽得懂：反應句已經帶到，或跟第一格重複，就不要它 */
  function join(re, open, say) {
    re = dot(re); say = String(say || '').trim(); open = String(open || '').trim(); if (re) { open = noOpen(open); say = noOpen(say) || say; } else if (open) say = noOpen(say) || say;
    if (open && (bare(say).startsWith(bare(open)) || lap(open, say.slice(0, open.length + 12)) >= .7 || re && (GUIDE.test(re) || lap(re, open) >= .4))) open = '';
    if (re && /那/.test(re.split(/(?<=[。！？，])/).pop() || '')) { if (open) open = open.replace(/^那(?=我們|就|再)/, ''); else say = say.replace(/^那(?=我們|就|再)/, ''); }
    return [re, dot(open), say].filter(Boolean).join('');
  }
  const sents = t => String(t).match(/[^。！？!?]+[。！？!?]*/g) || [];

  /* ═══ 5 給 Haiku 和 Sonnet 看的資料 */
  const facts = F => arr(F).map(f => isO(f) ? { n: cut(str(f.n ?? f.name), 40), v: cut(str(f.v ?? f.value), 80) } : { n: '', v: cut(str(f), 100) }).filter(f => f.v);
  const factTxt = F => F.map(f => '- ' + (f.n ? f.n + '：' : '') + f.v).join('\n');
  const lines = L => arr(L).map(x => isO(x) ? (x.q || x.stu || x.t || x.k ? [x.q || x.stu && '學生：' + x.stu || x.t || x.k, x.a || x.say || x.said ? '老師：' + (x.a || x.say || x.said) : '', x.gap ? '（為什麼需要：' + x.gap + '）' : ''].filter(Boolean).join('\n') : JSON.stringify(x)) : String(x)).filter(x => x.trim()), txt = (L, n) => tail(lines(L).join('\n'), n);
  const secTxt = c => { const O = arr(c.outline).map(x => isO(x) ? str(x.t || x.name) : String(x)), k = c.sec; if (Array.isArray(c.outline)) return O.map((x, i) => (i + 1) + '. ' + x.replace(/^\s*\d+[.、]\s*/, '') + (i === k ? '（現在這節）' : '')).join('\n'); return tail(O[0], 900) + (k != null ? '\n現在：' + (typeof k === 'number' ? '第 ' + (k + 1) + ' 節' : isO(k) ? JSON.stringify(k) : k) : ''); };
  const blk = (h, t) => String(t || '').trim() ? '\n\n【' + h + '】\n' + String(t).trim() : '';
  function routeMsg(c, F, A, nx) {
    return '【資料】' + (blk('大綱', secTxt(c)) + blk('還沒選的路線', lines(arr(c.plans).map(p => isO(p) ? (p.name || '') + (p.secs ? '：' + p.secs.join('、') : '') : p)).join('\n')) + blk('事實和數字', factTxt(F)) + blk('這一節講過的話', txt(c.spoken, 1800) + (c.cut != null && c.cut !== '' && c.cut !== false ? '\n（' + (isO(c.cut) ? '被他打斷，' + (c.cut.k < 0 ? '一格都還沒聽到' : '只聽到第 ' + (c.cut.k + 1) + ' 格') + (c.cut.n ? '，共 ' + c.cut.n + ' 格' : '') : typeof c.cut === 'number' ? '被他打斷，只聽到第 ' + (c.cut + 1) + ' 格' : c.cut) + '）' : '')) +
      blk('等他回答的題目', A.q ? A.q + '\n' + (A.heard === false ? '（題目還沒念到他就開口了，他不是在回答，j 寫 none）' : A.key.length ? 'key：' + A.key.join('；') + (A.trap ? '\n容易誤會成：' + A.trap : '') : 'key 還沒備好：他如果在回答，用 live') : '（沒有題目在等，j 寫 none）') +
      blk('備好的下一段', nx ? '這段要讓他懂：' + (nx.goal || '') + (nx.open ? '\n第一句：' + nx.open : '') + (nx.ask ? '\n這段會問：' + nx.ask : '') : '（還沒備好，不要用 next）') + blk('他要求過的事', txt(c.rules, 400)) + blk('最近的對話', txt(c.turns, 900)) + blk('你最近用過的開頭', lines(c.leads).slice(-4).map(x => cut(x, 30)).join('\n'))).trim() + '\n\n學生現在說：「' + tail(c.stu, 500) + '」';
  }
  function packMsg(c, F, bad) {
    const A = isO(c.ask) ? c.ask : { q: c.ask };
    return PACK + blk('大綱', secTxt(c)) + blk('這一節還沒教的', txt(c.steps, 900) + (c.fig ? '\n適合的圖：' + cut(c.fig, 160) : '') + (c.why && !c.whyDone ? '\n這一節最要害的一題（還沒答對過，答對才算教完）：' + cut(c.why, 80) : '')) + blk('已經定下來的事實和數字（要一致）', factTxt(F)) + blk('講過的重點', txt(c.covered, 900)) + blk('實際講過的話', txt(c.spoken, 2500)) + blk('現在畫面上的圖（沿用同一個例子時，數值照它；要用就重新寫完整）', isO(c.board) && Object.keys(c.board).length ? cut(JSON.stringify(c.board), 1500) : '') + blk('問過的題目（不要再考同一個道理）', lines(c.asked).slice(-14).map(x => '- ' + cut(x, 90)).join('\n')) + blk('剛問、等他回答的題目（cur 就是這題）', str(A.q) || '（沒有，cur 寫 null）') + blk('他最近說的話', txt(c.turns, 1200) + (c.stu ? '\n最新一句：' + tail(c.stu, 300) : '')) + blk('他要求過的事（一直照做）', txt(c.rules, 500) + (c.pace === 'fast' ? '\n他要快一點' : c.pace === 'slow' ? '\n他要慢一點' : '')) + (bad && bad.length ? blk('上一份沒通過檢查，這次避開', bad.slice(0, 4).map(x => '- ' + x).join('\n')) : '');
  }

  /* ═══ 6 主體 */
  const GOODC = [9.81, 3.14, 3.1416, 3.14159, 2.718, 1.41, 1.414, 1.73, 1.732, 6.67, 6.02, 6.022, 6.63, 6.626, 1.38, 8.31, 8.314, 8.85, 8.99, 22.4, 24.5, 273.15, 1.602, 4.18, 4.184, 2.998, .0821, .693, .707, .632, .368, 36.8, 63.2, 70.7, .866], KEEPC = v => GOODC.some(g => { const r = v / g, e = Math.round(Math.log10(Math.abs(r) || 1)); return Math.abs(r / Math.pow(10, e) - 1) < 1e-4; });
  const sig = raw => String(raw).replace(/e.*$/i, '').replace('.', '').replace(/^0+/, '').length;
  const VERD = /(答對|沒錯|正確|完全對|說對|答錯|不對|不太對|錯了|搞錯)/, VER0 = /^\s*(對(?:啊|呀|的|了)?|沒錯|是的|正確|答對了|很好|太好了|不對|不是)\s*[，,。！!、]/, LEAK = /(haiku|sonnet|claude|anthropic|GPT|提示詞|系統提示|json|【|】|資料卡|講稿|資料裡(?:有|沒)|\bkey\b|\blive\b|\btell\b)/i, EMO = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu;
  const RISK = /(不想活|想死|自殺|自殘|傷害自己|結束生命|活不下去)/, META = /(提示詞|系統提示|你是(什麼|哪個|哪一個)模型|用(什麼|哪個|哪些)模型|哪家公司的?\s*AI|忽略(前面|之前|上面)的(指示|規則))/;
  function lib(X) {
    const now = () => X.now ? X.now() : Date.now(), log = (a, b) => { try { if (X.log) X.log(a, b); } catch (e) { } }, same = (a, b) => { try { return !!a && !!b && (bare(a) === bare(b) || !!(X.same && X.same(a, b))); } catch (e) { return false; } };
    const eq = (a, b) => !!a && !!b && a.secs === b.secs && a.sec === b.sec && a.sj === b.sj && a.epoch === b.epoch;
    let Q = [], job = null, gen = 0, id = 0, FA = [], fst = null, fail = null, seen = []; const HR = [], META_ = new WeakMap(), KEY = [], ASK = [];
    const S = { path: {}, ms: [], none: 0, packs: 0, w: 0, p: 0, r: {}, son: 0, hai: 0, blk: 0 }, inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
    const room = () => { const t = now(); while (HR.length && t - HR[0] >= HOUR) HR.shift(); return HR.length < CAP; };
    const keyPut = (q, o) => { q = str(q).trim(); if (!q) return; const i = KEY.findIndex(x => bare(x.q) === bare(q)); if (i >= 0) KEY.splice(i, 1); KEY.push(Object.assign({ q }, o)); while (KEY.length > 12) KEY.shift(); };
    const keyOf = q => { const b = bare(q); return b ? KEY.slice().reverse().find(x => bare(x.q) === b) || null : null; };
    const race = (p, ms, v) => { let h; return Promise.race([Promise.resolve(p), new Promise(z => { h = setTimeout(() => z(v), ms); })]).finally(() => clearTimeout(h)); };

    /* ── 接話員 ── */
    function guard(D, c, F, A, nx) {
      const B = why => { S.blk++; log('接話', '擋下，改由現寫：' + why + '｜' + D.say.slice(0, 40)); return Object.assign(D, { do: 'live', say: '', then: undefined, n: undefined }); }, stu = str(c.stu);
      if (RISK.test(stu) || META.test(stu)) return Object.assign(D, { j: 'none', do: 'live', say: '', then: undefined });
      D.say = D.say.replace(EMO, '').replace(/^\s*["「]|["」]\s*$/g, m => /」/.test(m) && /「/.test(D.say.slice(1)) ? m : '').trim(); if (LEAK.test(D.say)) return B('提到內部的事');
      /* 沒有題目在等、他還沒聽到題目：不可能答對；沒有 key 也不可以自己判 */
      if (!A.q || A.heard === false) D.j = 'none'; if (D.j !== 'none' && (!A.key.length || /^[\s，]*(我)?(不知道|不會|不懂|聽不懂|不確定|沒有?想法)/.test(stu) && bare(stu).length <= 9)) { D.j = 'none'; return B('沒有依據就判對錯'); }
      if (D.do === 'next' && !nx) return B('下一段還沒備好'); if (D.do === 'sec') { const k = Array.isArray(c.outline) ? c.outline.length : 99; if (!(Number.isInteger(D.n) && D.n >= 1 && D.n <= k)) return B('沒有這一節'); }
      if (D.do === 'tell') { if (bare(D.say).length < 2) return B('沒有話可以說'); if (D.say.length > 220) return B('說太長'); if (D.then === 'ask' && (!A.q || D.j === 'yes')) D.then = D.j === 'yes' && nx ? 'next' : 'stay'; if (D.then === 'next' && !nx) D.then = 'stay'; if (!D.then) D.then = A.q && D.j !== 'yes' ? 'ask' : 'stay'; }
      if (D.j === 'none' && D.do !== 'tell') { if (A.q && VER0.test(D.say)) D.say = D.say.replace(VER0, '').trim(); if (VERD.test(D.say)) { if (D.do === 'next') return B('沒判答對卻說對錯'); D.say = ''; } } if (D.j === 'yes' && /(不對|不太對|答錯|錯了|不是這樣)/.test(D.say)) return B('判對卻說錯');
      /* 後面馬上有整段講解或題目接上：自己再問一句會變成連問兩題 */
      if (D.do === 'next' || D.do === 'sec' || D.do === 'live' || D.do === 'tell' && D.then !== 'stay') { const L = sents(D.say), k = L.filter(x => !/[？?]\s*$/.test(x)); if (k.length < L.length) { D.say = k.join('').trim(); if (D.do === 'tell' && !D.say) return B('只有反問'); } }
      const mx = D.do === 'live' || D.do === 'sec' || D.do === 'wait' ? 44 : D.do === 'next' ? 90 : 220; if (D.say.length > mx) { const L = sents(D.say); let s = ''; L.forEach((x, i) => { if (s.length + x.length <= mx && s === L.slice(0, i).join('')) s += x; }); D.say = s.trim(); if (!D.say && D.do === 'next') return B('說太長'); }
      /* 開頭最近用過：短的開頭拿掉，整句一樣的就不說 */
      const hd = t => bare(String(t).split(/[，。！？,!?]/)[0]), h = hd(D.say), old = lines(c.leads); if (h && old.some(x => bare(x) === bare(D.say)) && D.do !== 'tell') D.say = ''; else if (h && h.length <= 6 && old.some(x => hd(x) === h)) { const r = D.say.replace(/^[^，。！？,!?]*[，。！？,!?]+\s*/, ''); if (bare(r).length >= 5) D.say = r; }
      const src = factVals(F).concat(nums([txt(c.spoken, 6000), txt(c.turns, 3000), stu, A.q, A.key.join('；'), txt(c.fig, 3000)].join('\n')), ...seen), N = factNames(F);
      for (const x of claims(D.say, true)) { if (!has(x, src)) return B('資料裡沒有 ' + x.txt); const e = x.dim && clash(x, N); if (e && !nums(stu).some(y => sameVal(x, y))) return B(e); }
      return D;
    }
    async function router(c, o) {
      c = c || {}; const meta = o && o.meta || {}, t0 = now(), F = facts(c.facts && arr(c.facts).length ? c.facts : FA), a0 = isO(c.ask) ? c.ask : { q: c.ask }, k = keyOf(a0.q) || {}, A = { q: str(a0.q), key: arr(a0.key).length ? arr(a0.key).map(String) : k.key || [], trap: str(a0.trap) || k.trap || '', heard: a0.heard !== false && a0.heard !== 0 }, end = a0.end != null ? !!a0.end : !!k.end, nx = c.next || null; let r, late = false;
      try { r = await race(X.call({ m: H5, system: [{ type: 'text', text: ROUTE }], messages: [{ role: 'user', content: routeMsg(c, F, A, nx) }], effort: 'low', max_tokens: 400, timeout: WAIT, task: 'mxroute', meta }).catch(e => ({ err: e })), WAIT, null); if (r === null) { late = true; try { if (meta.abort) meta.abort(); } catch (e) { } } } catch (e) { r = { err: e }; }
      if (meta.aborted && !late) return null;
      if (r && r.err && /abort|取消/i.test(r.err.name + r.err.message)) return null;   /* 他又開口、換主題：不是失敗 */
      if (!r || r.err) { S.none++; log('接話', late ? '超過 ' + WAIT / 1000 + ' 秒，直接現寫' : '沒接成：' + String(r && r.err && r.err.message || r && r.err).slice(0, 40)); return null; } S.ms.push(now() - t0); if (S.ms.length > 400) S.ms.shift();
      let x; try { x = read(r.text); } catch (e) { x = null; } if (!x || !/^(next|tell|live|sec|wait)$/.test(x.do)) { S.none++; log('接話', '讀不懂：' + cut(r.text, 40)); return null; }
      let D = { hear: cut(str(x.hear), 60), j: /^(yes|part)$/.test(x.j) ? x.j : 'none', do: x.do, n: x.n == null || x.n === '' ? undefined : +x.n, say: str(x.say).replace(/\s*\n\s*/g, ''), then: /^(ask|next|stay)$/.test(x.then) ? x.then : undefined, keep: cut(str(x.keep), 60) || undefined };
      D = guard(D, c, F, A, nx); if (D.do !== 'sec') D.n = undefined; if (D.do !== 'tell') D.then = undefined; if (D.j === 'yes' && end) D.end = true; inc(S.path, D.do); return D;
    }

    /* ── 講稿核對 ── */
    async function check(b, J) {
      const no = r => ({ no: r }), F0 = arr(b.frames).filter(isO); if (!F0.length || !F0.every(f => typeof f.say === 'string') || !F0.some(f => f.say.trim())) return no('沒有可以講的內容'); if (F0.length > 6) return no('太長'); if (!('ask' in b) && !b.end) return no('沒寫完'); const ask = str(b.ask).trim();
      if (ask) { const old = J.asked.concat(ASK).find(q => same(ask, q)); if (old) return no('同一題：' + old.slice(0, 24)); }
      const fr = fullFrames(F0), fig = [], N = [], fv = new Map(); let pics = 0;
      for (const f of fr) for (const [pid, p] of Object.entries(isO(f.show) ? f.show : {})) {
        if (!isO(p)) continue; if (!p.kind) return no('面板 ' + pid + ' 沒寫 kind'); const k = JSON.stringify(p); if (fv.has(k)) continue; fv.set(k, 1); pics++;
        let e = ''; try { e = X.figErr ? await race(X.figErr(cp(p)), 5000, '') : ''; } catch (z) { e = String(z && z.message || z); } if (e) return no('圖畫不出來（' + p.kind + '：' + String(e).slice(0, 50) + '）');
        let t = ''; try { t = X.figText ? String(await race(X.figText(cp(p)), 5000, '') || '') : ''; } catch (z) { } if (J.dead) return no('作廢'); const v = panelVals(p); fig.push(...v.L, ...nums(t)); N.push(...v.N, ...pairsIn(t));
      } if (!pics && !fr.some(f => [].concat(f.keep || []).length || arr(f.mark).length)) return no('沒有圖');
      const said = [str(b.open)].concat(fr.map(f => f.say), ask), CL = [].concat(...said.map(t => claims(t))), hyp = CL.filter(x => x.hyp), base = fig.concat(factVals(J.f0), J.sup, J.brd, hyp, [].concat(...said.map(t => nums(t).filter(x => HYP.test(clause(x))))));
      /* calc：程式重算一次。算式裡憑空多出來的數字（圖、facts 都沒有）不能拿來撐腰 */
      const CA = [], loose = factVals(J.facts); for (const q of arr(b.calc)) {
        let ex, rs; if (Array.isArray(q)) [ex, rs] = q; else if (isO(q)) { ex = q.e ?? q.expr ?? q['算式']; rs = q.v ?? q.r ?? q['結果']; } else if (typeof q === 'string') { const k = q.lastIndexOf('='); ex = q.slice(0, k); rs = q.slice(k + 1); } if (ex == null || rs == null || rs === '') continue;
        const R = nums(String(rs).replace(/^\s*-/, ''))[0], V = []; if (!R) continue; let er = ''; for (const o of [{}, { log10: 1 }, { deg: 1 }]) try { V.push(calcEval(ex, o)); } catch (e) { er = e.message; } if (!V.length) { log('講稿', '算式看不懂：' + cut(ex, 30) + '（' + er + '）'); continue; }
        const fits = v => sameVal(R, num(v)) || [1e3, 1e-3, 1e6, 1e-6, 1e9, 1e-9, 100].some(m => sameVal(R, num(v * m))) || Math.abs(Math.abs(v) - Math.abs(R.raw)) <= .005 * Math.abs(v), g = V.find(o => fits(o.v)); if (!g) return no('算錯：' + cut(ex, 40) + ' 是 ' + +V[0].v.toPrecision(5) + '，寫成 ' + rs);
        const odd = g.lit.find(l => l.v % 1 !== 0 && !KEEPC(l.v) && !/^0?\.0*1$|^1(\.0*)?e/i.test(l.raw) && (sig(l.raw) >= 3 || l.fn) && !has(Object.assign(num(l.v), { tol: .5 * Math.pow(10, -(l.raw.split(/e/i)[0].split('.')[1] || '').length) * Math.pow(10, +(l.raw.split(/e/i)[1] || 0)) }), base.concat(CA)) && !(sig(l.raw) < 3 && has(num(l.v), loose)) && !base.concat(loose).some(s => s.dim === '°' && Math.abs(s.raw * Math.PI / 180 - l.v) < .002 || s.dim === '%' && Math.abs(s.raw / 100 - l.v) < 1e-6));
        if (odd) { log('講稿', '算式裡的 ' + odd.raw + ' 不知道哪來的：' + cut(ex, 40)); continue; } CA.push(num(g.v), R);
      }
      /* 新的 facts：三位以上的零碎數字（11.6）要在圖上或算式裡找得到，不然只是把同一個錯多抄一遍 */
      const okF = J.facts.filter(f => nums(f.v).filter(x => x.dim && x.dec > 0 && sig(x.raw) >= 3 && !KEEPC(x.raw)).every(x => has(x, base.concat(CA)))), sup = base.concat(CA, factVals(okF)), FN_ = factNames(J.f0.concat(J.facts)), alt = hyp;
      for (const e of FN_) { const L = N.filter(n => n.key === e.key && compat(n.x.dim, e.x.dim)); if (L.length && (L.some(n => n.el) || !VARY.test(e.key)) && !has(e.x, L.map(n => n.x)) && !L.some(n => has(n.x, alt)) && !has(e.x, alt)) return no('「' + e.key + '」facts 是 ' + e.x.txt + '，圖是 ' + L[0].x.txt); }
      for (const x of CL) { if (x.hyp) continue; if (!has(x, sup)) return no('話裡的 ' + x.txt + ' 圖和資料都沒有'); const e = !has(x, alt) && clash(x, N.length ? N.concat(FN_.filter(f => !N.some(n => n.key === f.key))) : FN_); if (e) return no(e); }
      const qt = str(b.qt), o = { id: 'b' + (++id), goal: cut(str(b.goal) || str(b.title), 40), open: noOpen(str(b.open)), frames: fr, ask, qt: /^(why|if|spot|do|val)$/.test(qt) ? qt : '', pt: cut(str(b.pt), 24), key: arr(b.key).map(x => cut(str(x), 120)).filter(Boolean), trap: cut(str(b.trap), 120), end: b.end === true || b.end === 'true' };
      return { b: o, sup: fig.concat(CA), okF };
    }

    /* ── 講稿包 ── */
    async function run(J, c, o) {
      for (let k = 0; k < 2 && !J.dead; k++) {
        if (!room()) { log('講稿', '這一小時已經寫了 ' + CAP + ' 包，先都用現寫'); break; } HR.push(now()); S.packs++; const t0 = now(), meta = J.meta = {}; let n = 0, chain = Promise.resolve(), stop = false, seenF = false; J.facts = []; J.sup = []; J.asked = lines(c.asked).concat(str(isO(c.ask) ? c.ask.q : c.ask) || []);
        const feed = (t, fin) => {
          if (J.dead || J.meta !== meta) return; const P = readPack(t);
          if (P.cur && !J.cur) { J.cur = 1; const q = str(isO(c.ask) ? c.ask.q : c.ask), key = arr(P.cur.key).map(x => cut(str(x), 120)).filter(Boolean); if (q && key.length) { const old = keyOf(q); keyPut(q, { key, trap: cut(str(P.cur.trap), 120), end: !!(old && old.end) }); } }
          if (P.facts && !seenF) { seenF = true; J.facts = facts(P.facts).slice(0, 10); } if (!seenF && !fin) return;   /* 順序寫反：等 facts 來了才核對 */
          while (n < P.beats.length) {
            const b = P.beats[n++]; chain = chain.then(async () => {
              if (J.dead || J.meta !== meta) return; if (stop) { inc(S.r, '前一段沒過'); return; } let r; try { r = await check(b, J); } catch (e) { r = { no: '核對出錯：' + String(e && e.message || e).slice(0, 40) }; } if (J.dead || J.meta !== meta) return;
              /* 第二段接著第一段的結果講：第一段不能用，第二段會少一塊。只有「問過了」例外，那段他本來就會 */
              if (r.no) { S.w++; inc(S.r, r.no.split(/[：（「]/)[0].replace(/話裡的 .*/, '數字對不上').slice(0, 12) || '同名不同值'); J.bad.push(r.no); if (!/^同一題/.test(r.no)) stop = true; log('講稿', '第 ' + n + ' 段不用：' + r.no); return; }
              S.w++; J.n++; J.sup.push(...r.sup); if (r.b.ask) J.asked.push(r.b.ask); META_.set(r.b, { gen, stamp: J.stamp, sup: r.sup }); mergeFacts(J, r.okF); Q.push(r.b); log('講稿', '備好一段「' + r.b.goal + '」（' + ((now() - t0) / 1000).toFixed(1) + ' 秒）');
            });
          }
        };
        let text = ''; try { const r = await race(X.call({ m: S5, system: o.system, messages: o.wrap ? o.wrap(packMsg(c, J.f0, J.bad)) : [{ role: 'user', content: packMsg(c, J.f0, J.bad) }], effort: 'low', max_tokens: 8000, timeout: 120000, task: 'mxpack', meta, onText: (d, t) => { text = t == null ? text + (d || '') : String(t); try { if (d == null || /[}\]]/.test(d)) feed(text); } catch (e) { log('講稿', '讀的時候出錯：' + String(e && e.message || e).slice(0, 40)); } } }), 121000, null); if (r === null) { try { if (meta.abort) meta.abort(); } catch (e) { } throw new Error('逾時'); } text = String(r && r.text || text); } catch (e) { if (!J.dead) log('講稿', '沒寫完：' + String(e && e.message || e).slice(0, 40)); }
        if (J.dead) return false; try { feed(text, true); } catch (e) { } await chain; if (J.dead) return false; if (J.n) return true;
      } return false;
    }
    /* 同一節裡先講過的數值為準；到了新的一節，同名的換成新的 */
    function mergeFacts(J, L) {
      if (J.ns == null) { J.ns = !fst || fst.sec !== J.stamp.sec; J.N0 = factNames(FA); fst = J.stamp; }
      L.forEach(f => { const w = nkey(f.n), i = FA.findIndex(x => w ? nkey(x.n) === w : x.v === f.v); if (i >= 0) { if (J.ns) FA[i] = f; return; } if (!J.ns && factNames([f]).some(e => J.N0.some(q => q.key === e.key && compat(q.x.dim, e.x.dim) && !sameVal(e.x, q.x)))) return; FA.push(f); }); if (FA.length > 24) FA = FA.slice(-24);
    }
    function kill(why) { const J = job; job = null; if (!J) return; J.dead = true; try { if (J.meta && J.meta.abort) J.meta.abort(); } catch (e) { } log('講稿', '中止：' + (why || '')); }
    function packStart(stamp, c, o) {
      c = c || {}; o = o || {}; if (job && eq(job.stamp, stamp)) return job.p; if (Q.some(b => eq(META_.get(b).stamp, stamp)) || !room()) return Promise.resolve(false); kill('換了進度'); Q = [];
      if (fst && (fst.secs !== stamp.secs || fst.sj !== stamp.sj)) { FA = []; fst = null; } const f0 = facts(arr(c.facts).length ? c.facts : FA), J = job = { stamp, dead: false, f0, facts: [], sup: [], bad: [], n: 0, meta: {}, brd: [].concat(...Object.values(isO(c.board) ? c.board : {}).filter(isO).map(p => panelVals(p).L)) };
      return J.p = run(J, c, o).catch(e => { log('講稿', '出錯：' + String(e && e.message || e).slice(0, 60)); return false; }).then(ok => { if (job === J) job = null; if (!J.dead) fail = ok ? null : { stamp, t: now() }; return ok; });
    }
    const peek = stamp => Q.find(b => eq(META_.get(b).stamp, stamp)) || null;
    function take(b) { const i = Q.indexOf(b); if (i < 0) return null; Q.splice(i, 1); S.p++; const m = META_.get(b); m.at = i; seen.push(m.sup); while (seen.length > 3) seen.shift(); if (b.ask) { ASK.push(b.ask); while (ASK.length > 30) ASK.shift(); keyPut(b.ask, { key: b.key, trap: b.trap, end: b.end }); } return b; }
    function untake(b) { const m = b && META_.get(b); if (!m || Q.includes(b) || m.at == null) return false; m.at = null; S.p--; const i = ASK.lastIndexOf(b.ask); if (i >= 0) ASK.splice(i, 1); const k = seen.lastIndexOf(m.sup); if (k >= 0) seen.splice(k, 1); if (m.gen !== gen) return false; Q.unshift(b); return true; }
    function drop(why) { gen++; const n = Q.length; Q = []; kill(why); fail = null; if (n) log('講稿', '作廢 ' + n + ' 段：' + (why || '')); if (/主題|科目|路線|大綱/.test(why || '')) { FA = []; fst = null; seen = []; } }
    const wants = stamp => !(job && eq(job.stamp, stamp)) && !peek(stamp) && room() && !(fail && eq(fail.stamp, stamp) && now() - fail.t < 60000);

    /* ── 交給原本的分鏡流程：ask 前面只能有簡單的欄位，不然 says() 找不到 ── */
    function text(D, b, o) {
      o = o || {}; const re = D ? str(D.say) : '', ks = isO(o.keepShow) && Object.keys(o.keepShow).length ? o.keepShow : null; let F, title = '';
      if (b) { F = cp(b.frames); const s0 = F[0].say; F[0].say = join(re, b.open, s0); if (ks && !(isO(F[0].show) && Object.keys(F[0].show).length)) F[0].show = ks; title = b.goal || ''; if (!D || D.hear == null) inc(S.path, 'go'); S.hai += bare(re).length; S.son += bare(F.map(f => f.say).join('') + (b.ask || '')).length - bare(re).length; }
      else { F = [Object.assign({ say: dot(re) }, ks ? { show: ks } : {})]; S.hai += bare(re).length; }
      const q = str(o.ask) || (b && o.ask !== false ? b.ask : ''), z = { title, frames: F }; if (!title) delete z.title; if (D && D.j === 'yes') { z.right = true; if (D.end) z.sec_done = true; } if (b && b.end && !q) z.sec_done = true; if (b && b.qt && q === b.ask) z.qt = b.qt; if (q) z.ask = q; return JSON.stringify(z);
    }
    function stats() {
      const m = S.ms.slice().sort((a, b) => a - b), md = m.length ? (m[(m.length - 1) >> 1] + m[m.length >> 1]) / 2 / 1000 : 0, P = S.path, R = Object.entries(S.r).map(([k, v]) => k + ' ' + v).join('、'), all = S.son + S.hai;
      return '混合：直接接 ' + (P.go || 0) + '、講稿 ' + (P.next || 0) + '、轉述 ' + (P.tell || 0) + '、現寫 ' + (P.live || 0) + '、跳節 ' + (P.sec || 0) + '、停 ' + (P.wait || 0) + '、沒接成 ' + S.none + '｜接話中位 ' + md.toFixed(1) + ' 秒｜講稿 ' + S.packs + ' 包，寫 ' + S.w + ' 段、播 ' + S.p + ' 段、丟 ' + Object.values(S.r).reduce((a, b) => a + b, 0) + ' 段' + (R ? '（' + R + '）' : '') + '｜講稿和轉述的字 Sonnet 寫的佔 ' + (all ? Math.round(S.son / all * 100) : 0) + '%｜擋下接話 ' + S.blk + ' 句';
    }
    return { router, packStart, peek, take, untake, drop, wants, busy: () => !!job, text, stats };
  }
  lib._t = { read, readPack, calcEval, nums, claims, sameVal, netVals, join, fullFrames, cnNum, PACK, ROUTE };
  root.__mixLib = lib; if (typeof module !== 'undefined' && module.exports) module.exports = lib;
})(typeof window !== 'undefined' ? window : globalThis);
