/* 筆記的 AI 筆與「問問題」：每一次用剛好夠的模型與內容（Richard 12/28：「簡單的改 Haiku，然後難的改 Sonnet，但你必須讓他們自由切換，而且最快速的方式來切換」）
   說明、實測數字與費用在 app/ask-route.md。
   AI 筆：Sonnet 只負責看懂手寫、列出算式，數值由 App 的計算機算，一來一回就好。讀不出算式才走原本的流程。
   問問題：route() 用文字判斷，不必等 AI：
     op     要操作 App → 原本那一份完整請求（帶全部操作工具）
     sonnet 難題、要看頁面、接著問、或看不準 → Sonnet，只帶計算機
     haiku  名詞、公式、換算、翻譯這類短問題 → Haiku；它覺得難就只回 HANDOVER，畫面上不會出現，直接換 Sonnet
   localStorage nt_ask=old：全部退回原本的做法。 */
(function () {
  const HAIKU = 'claude-haiku-5-5', PASS = 'HANDOVER', SMALL = 3.6e5, WAIT = 7000;
  const off = () => { try { return localStorage.getItem('nt_ask') === 'old'; } catch (e) { return false; } };

  /* ── 分流 ── */
  const OP = [
    /筆記本|資料夾|印章|橡皮擦|螢光筆|工具列|行事曆|學期|底紋|格線|方格紙?|橫線|版面|背景|匯入|匯出|pdf|復原|封面|目錄/i,
    /(?:加|新增|插入|刪|刪掉|複製)[^，。]{0,6}(?:頁|空白)|(?:這|那|整|空白)頁?.{0,4}(?:刪|移到|搬)/,
    /(?:跳|翻|回|去)(?:到|去)?第?\s*[\d一二三四五六七八九十]+\s*頁|(?:上|下)一頁/,
    /筆.{0,6}(?:顏色|換|改|粗|細)|(?:換|改)成.{0,4}色|字體/,
    /出.{0,6}題|練習題|考題|小抄|讀書計畫|複習(?:計畫|材料)|摘要|改名|名稱|命名|(?:打開|開一|開新)/,
    /(?:設定|存|記住|提醒)/
  ];
  /* 要看頁面、看前面的對話 */
  const REF = /這(?:[題頁行個段張邊裡條句樣步圖式])|那(?:[題頁行個段張邊裡條句樣步圖式])|上面|下面|剛剛|剛才|前面|後面|第.{1,3}(?:行|題|步|式)|圈|紅筆|藍筆|圖|我(?:寫|算|畫|這|第|哪)|幫我(?:看|檢查|改)|答案|解答|然後|所以呢|再(?:講|說|來|解釋)|繼續|還是(?:不|看)|看不懂|不懂|^(?:那|為什麼|為啥|怎麼會|所以|但|可是|還有|如果)|整理/;
  /* 要推理、有條件、要確認說法、容易想錯 */
  const HARD = /為什麼|為何|為啥|怎麼會|證明|怎麼證|推導|過程|步驟|詳細|求|算出|設計|化簡|卡諾|Σ|∑|∫|√|極限|lim\b|趨近|→|特徵|eigen|對角化|拉氏|拉普拉斯.*解|卷積|convolution|共振|等效|戴維寧|諾頓|放大器|正反器設計|圍起來|繞.{0,3}軸|\w\^x\b|斜面|滾|拋|丟|碰撞|子彈|張力|摩擦|仰角|機率|平均|期望|盛行率|最多|最少|至少|剛好|多久|幾秒|幾次|會跑|回傳|輸出|印出|呼叫|bug|錯|還是|哪個|哪一(?!年)|比較|誰先|往哪|(?:變|升|升高|上升|增加).{0,3}(?:還|或)|對嗎|對吧|對ㄇ|是不是|是否|代表|等於.{0,6}嗎|嗎|吧|補數|溢位|週期|取樣|\bpH\b|緩衝|中和|det\(|\)\^|\^n|[;{}]|=\s*\[|sizeof|def |while|for ?\(/i;
  const nums = q => (q.replace(/[A-Za-z]\d+|\d+[xX]\d+/g, ' ').match(/\d+(?:\.\d+)?/g) || []).length;
  function route(q, c) {
    c = c || {}; q = String(q || '').trim(); if (!q) return 'sonnet';
    if (OP.some(r => r.test(q))) return 'op';
    if (c.kind && c.kind !== 'page') return 'sonnet';                 // 圈了東西、框了圖再問：一定要看圖
    if (REF.test(q) || HARD.test(q)) return 'sonnet';
    if (q.length > 40 || /\n/.test(q) || nums(q) > 3) return 'sonnet';
    return 'haiku';
  }

  /* ── 提示詞 ── */
  const EASY = `
你負責簡單的問題：名詞意思、公式、單位換算、單步計算、翻譯、常識。
後面有一位更強的老師。遇到下面任何一種，不要回答，第一個動作就交給他（只輸出 ${PASS} 這個字）：
- 要兩步以上的推理、推導、證明、比較、除錯，或題目給了好幾個條件
- 使用者說了一個說法要你確認（對嗎、是不是、…吧）
- 直覺答案可能是錯的陷阱題，或你有一點不確定
- 要看圖、看頁面或前面的內容才能回答，或是要你操作這個 App
交出去沒有壞處，答錯才有。`;
  const LIGHT = `
數值計算用 calculate 工具，不要心算。
使用者如果是要你操作這個 App（筆記本、頁面、筆、紙張、匯出、行事曆、產生練習題或小抄、改設定），或問 App 怎麼用，第一個動作就呼叫 app_action，不要先寫任何字。其他問題直接回答，不要呼叫它。`;
  const pen = vars => `圖片是學生在手寫筆記上圈起來的一塊，他要的是計算結果。你只負責看懂手寫、列出算式，不要算出答案，程式會用計算機算。
只輸出一個 JSON，不要其他文字：
{"read":"讀到的內容，數學式用 LaTeX","calc":"交給計算機的算式","unit":"答案的單位，沒有就空字串","sure":true}
- read 照紙上寫的抄，不要化簡、不要改數字。
- calc 只能用：數字 + - * / ^ ( ) ! |x| sqrt cbrt root(x,n) abs exp ln log(x) log(x,底) sin cos tan asin acos atan ncr(n,k) npr(n,k) pi e。角度有 ° 就在數字後面寫 ° ，例如 sin(30°)。帶分數寫成 (2+3/4)。${vars ? `\n- 紙上出現這些代號而沒有另外給數值時，可以直接用：${vars}。` : ''}
- 紙上是「已知幾個量、求一個量」或積分、換單位、進位制這類，就把它列成可以直接算的算式。單位換成 SI 的倍數寫進算式，例如 4.7 kΩ 寫 4.7e3，unit 寫 SI 單位。
- 有好幾個小題時，calc 用分號隔開，依紙上的順序。
- 要解未知數、化簡、證明、畫圖，或算不出一個數值的，calc 給空字串。
- 潦草字先看整條算式怎樣才合理再決定：注意 1 和 7、4 和 9、6 和 0、分數線的長短、上標的大小與高度、小數點和乘號。真的有兩種以上讀法時，sure 寫 false。`;

  /* ── 顯示數字 ── */
  const PRE = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'μ'], [1e-9, 'n'], [1e-12, 'p']], ENG = /^(?:A|V|Ω|F|H|W|Hz|J|s)$/;
  function num(v, unit) {
    unit = String(unit || '').trim().replace(/^ohms?$/i, 'Ω'); let pre = '';
    if (v && ENG.test(unit)) { const a = Math.abs(v), p = PRE.find(p => a >= p[0] * (1 - 1e-9) && !(unit === 's' && p[0] > 1)); if (p) { v /= p[0]; pre = p[1]; } }
    const a = Math.abs(v); let s;
    if (v === 0) s = '0'; else if (Number.isInteger(v) && a < 1e9) s = String(v);
    else if (a >= 1e9 || a < 1e-3) { const m = v.toExponential(5).split('e'); s = String(+m[0]) + '×10^' + +m[1]; }
    else s = String(+v.toPrecision(a >= 1e6 ? 9 : 6));
    return s + (unit ? ' ' + pre + unit : '');
  }
  /* 模型回的一行 JSON → 顯示的字；算不出來回 null（交給原本的流程） */
  function penText(raw, calc) {
    let j; const t = String(raw || ''), a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) return null;
    const src = t.slice(a, b + 1);
    try { j = JSON.parse(src); } catch (e) { try { j = JSON.parse(src.replace(/\\(?!["\\/])/g, '\\\\')); } catch (e2) { return null; } }
    /* LaTeX 只寫一條反斜線時，\frac、\times、\beta 會被 JSON 當成控制字元吃掉 */
    let read = String(j.read || '').replace(/\f/g, '\\f').replace(/\t/g, '\\t').replace(/[\b]/g, '\\b').replace(/\r/g, '\\r').replace(/\n(?=[a-z])/g, '\\n').trim();
    const parts = String(j.calc || '').split(/[;；]/).map(s => s.trim()).filter(Boolean); if (!parts.length || !read) return null;
    let out; try { out = parts.map(p => { const v = calc(p); if (!Number.isFinite(v)) throw 0; return num(v, j.unit); }); } catch (e) { return null; }
    if (!/[$]/.test(read)) read = /[\u3400-\u9fff]/.test(read) ? read : '$' + read.replace(/\n+/g, '$\n$') + '$';
    return read + (j.sure === false ? '\n這裡的字不太確定，請看一下讀對了沒。' : '') + '\n答案：' + (out.length > 1 ? out.map((s, i) => `(${i + 1}) ${s}`).join('　') : out[0]);
  }
  const shrink = async b => { try { const m = await createImageBitmap(b), tall = m.height > m.width * .6 ? 2 : 1, k = Math.min(1, Math.sqrt(SMALL * tall / (m.width * m.height)), 1000 / m.width);
    if (k >= 1) return b; const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(m.width * k)); c.height = Math.max(1, Math.round(m.height * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', .9)) || b; } catch (e) { return b; } };

  /* ── 送出 ──
     c：sample 模型呼叫、full 原本的請求、msgs(sys) 帶對話紀錄的訊息、kind／img 附的圖、q 使用者的字、tools 是否可用工具、calcTool 計算機工具、calc 算式→數值、vars 常數、base 共用提示詞、signal、show(text) */
  const sub = sig => { const k = new AbortController(); if (sig.aborted) k.abort(); else sig.addEventListener('abort', () => k.abort(), { once: true }); return k; };
  const stop = (c, e) => c.signal.aborted || /not_granted|sampling_disabled|rate_limited|session_expired/.test((e && e.code) || '');   // 換模型也沒用的錯：照原本的方式告訴使用者
  async function doPen(c) {
    const img = await shrink(c.img); let r;
    try { r = await c.sample(pen(c.vars), { images: [img], signal: c.signal, cache: false, modelTier: 'default', effort: 'low' }); } catch (e) { if (stop(c, e)) throw e; }
    const t = r && !r.truncated && penText(r.text, c.calc); if (!t) return c.full();
    c.show(t); return { text: t, truncated: false };
  }
  async function doLight(c) {
    let op = false; const k = sub(c.signal);
    const act = { name: 'app_action', description: '使用者要操作這個筆記 App，或問 App 怎麼用時呼叫。呼叫後會換成能操作 App 的助理接手。', inputSchema: { type: 'object', properties: {} }, execute() { op = true; k.abort(); return ''; } };
    try { return await c.sample(c.msgs(c.base + LIGHT), { images: c.img ? [c.img] : undefined, signal: k.signal, cache: false, modelTier: 'default', tools: [c.calcTool, act], onText: ({ text }) => { if (!op) c.show(text); } }); }
    catch (e) { if (!op || c.signal.aborted) throw e; c.show(''); return c.full(); }
  }
  async function doEasy(c) {
    const k = sub(c.signal); let pass = false, seen = false; const quit = () => { pass = true; k.abort(); };
    const tm = setTimeout(() => { if (!seen) quit(); }, WAIT);
    try {
      const r = await c.sample([{ role: 'user', content: c.base + '\n數值計算用 calculate 工具，不要心算。' + EASY }, { role: 'user', content: '使用者問：' + c.q }], { model: HAIKU, effort: 'low', signal: k.signal, cache: false, tools: [c.calcTool],
        onText: ({ text }) => { if (pass) return; const t = text.trim(); if (t.includes(PASS)) return quit(); if (PASS.startsWith(t)) return; seen = true; c.show(text); } });
      if (!pass && r.text.trim() && !r.text.includes(PASS)) return r;
    } catch (e) { if (!pass && stop(c, e)) throw e; } finally { clearTimeout(tm); }
    if (c.signal.aborted) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    if (seen) c.show(''); return doLight(c);
  }
  async function run(c) {
    if (off()) return c.full();
    if (c.solve) return /^(?:region|circle)$/.test(c.kind || '') && c.img && c.tools ? doPen(c) : c.full();
    if (!c.tools || c.quiz) return c.full();                          // 題目卡開著：要詳解，照原本的
    const w = route(c.q, c); window.__ntAskLast = w;
    return w === 'op' ? c.full() : w === 'haiku' ? doEasy(c) : doLight(c);
  }
  window.__ntAsk = { run, route, penText, num };
})();
