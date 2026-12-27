/* 英文版自己的規則：老師怎麼講、聽到的指令、念稿的念法。加別的語言就照這個檔另外寫一份。 */
window.__LXV = {
  hints: ['en'],
  /* 千問內建的英文聲音（qwen-audio-3.1-tts-flash，新加坡區可用，只會念英文）。第一個是預設 */
  voices: [['American', ['Brian', 'Andy', 'David', 'Ava', 'Abby', 'Annie', 'Beth', 'Betty', 'Cally', 'Cindy', 'Donna']], ['British', ['Eric', 'Luca', 'Emily', 'Luna']]], voiceId: n => n + '_v3.1',
  sample: "Hi! Today let's look at slope. If a line goes up three and across four, its slope is three over four. Does that make sense?",
  asrContext: t => t.replace('一對一家教課，學生用台灣國語跟老師說話', 'One-on-one tutoring; the student speaks English to the teacher').replace(/科目：/, 'Subject: ').replace(/專有名詞：/, 'Terms: ').replace(/。/g, '. ').replace(/、/g, ', '),
  /* 提示詞本體是中文寫的，這段放在最後，蓋過「一律繁體中文」 */
  system(b) { if (b.max_tokens === 0 && !b.system) return '';
    return '【LANGUAGE — this overrides every earlier instruction about Chinese】\nThe student uses the English version of this app and speaks English. Everything the student can hear or see must be natural, simple spoken English: every "say", "ask", title, plan name, section name, label, caption, axis name, table cell, list item, note, summary, hint and answer. Earlier rules that say 一律繁體中文 or 台灣用語 do not apply; do not write any Chinese in those fields, even if the earlier conversation, outline or records are in Chinese (translate them).\n'
      + 'Keep exactly as instructed: the output format, JSON keys, tags, tool names, `kind` names, ids, and any value you must pick from a given list (including subject names from a list, which stay in Chinese because the app translates them). Text in （系統：…） is a message from the app, not the student.\n'
      + 'Length limits given in 字 (Chinese characters): count about 0.6 English words per 字, and keep labels in figures short (1 to 4 words). End sentences with a period, question mark or exclamation mark. Use NT$ only if the student does. Teach Chinese-language subjects (such as 國文) in English and quote the original text.'; },
  make({ T, CJ }) {
    /* 學生說的整句指令 → 程式認得的中文。只比對整句，句子裡有別的內容就原樣交給老師。 */
    const C = [
      ['暫停', "pause|stop|stop talking|stop it|be quiet|quiet|shush|hold on|hold on a (second|sec|minute)|wait|wait a (second|sec|minute|moment)|one (second|sec|moment)|just a (second|sec|minute|moment)|hang on|give me a (second|sec|minute|moment)"],
      ['繼續', "continue|go on|carry on|keep going|resume|go ahead|proceed|move on|let's (continue|go on|keep going|move on)|next|and then|then what|what's next"],
      ['下一題', 'next (question|problem|one)|skip (this|the) (question|problem|one)|another (question|problem|one)|give me another (question|problem|one)'],
      ['下一節', 'next (section|part|topic|step)|go to the next (section|part|topic|step)'], ['跳過這一節', 'skip (this|the) (section|part|topic)'], ['上一節', '(previous section|go back|go back to the (last|previous) (section|part))'], ['從頭開始', '(start over|start from the beginning|from the beginning|restart)'],
      ['出一題考我', '(quiz me|test me|give me a (practice )?(question|problem)|ask me a question)'], ['看一下我的雲端硬碟', '((look at|check|open) my (google )?drive)'], ['整理成筆記', '((make|take|write) (me )?(some )?notes|turn this into notes|summarize this( class| lesson)?( into notes)?)'], ['做成影片', '(make (a|this into a) video|turn this into a video)'], ['你決定', '(you (choose|decide|pick)|up to you|whatever|either( one)?( is fine)?)'],
      ['跳過', 'skip|skip it|skip this|skip that'],
      ['再說一次', "(say (that|it) again|repeat( that| it)?|again|one more time|come again|pardon|pardon me|what did you say|i didn't (hear|catch) (that|you|it)|i (missed|didn't get) that|can you repeat( that| it)?|could you repeat( that| it)?|can you say (that|it) again|could you say (that|it) again)"],
      ['慢一點', '(slow down|slower|too fast|speak slower|talk slower|go slower|a (bit|little) slower|you\'re (going |talking )?too fast|speak more slowly|not so fast)'],
      ['快一點', '(speed up|faster|too slow|speak faster|talk faster|go faster|a (bit|little) faster|you\'re (going |talking )?too slow)'],
      ['大聲一點', '(louder|speak up|speak louder|a (bit|little) louder|turn it up|volume up|turn up the volume)'],
      ['小聲一點', '(quieter|softer|a (bit|little) (quieter|softer)|turn it down|volume down|turn down the volume)'],
      ['不知道', "(i don't know|i dunno|dunno|no idea|i have no idea|i'm not sure|not sure|no clue|i can't answer( that| it)?)"],
      ['不懂', "(i don't (understand|get it|get that)|i'm (lost|confused)|confused|i didn't (understand|get it))"],
      ['懂了', "(i understand|i get it|got it|i got it|understood|makes sense|that makes sense|i see|i've got it|now i get it|ah i see|oh i see)"],
      ['提示', "(hint|a hint|give me a hint|can i (get|have) a hint|i need a hint)"],
      ['舉例', "(give me an example|an example|example|for example|can you give me an example)"],
      ['為什麼', "(why|why's that|why is that|how come|but why)"],
      ['我有問題', "(i have a question|question|i've got a question|can i ask (something|a question|you something)|excuse me|teacher|hey teacher)"],
      ['沒事', "(never mind|nevermind|nothing|it's nothing|forget it)"],
      ['深度模式', "(deep mode|turn on deep mode|go deeper)"], ['關掉深度模式', '(turn off deep mode|exit deep mode|leave deep mode)'],
      ['放大這張圖', "(zoom in|enlarge (this|that|it|the figure|the picture)|make (it|this) bigger)"], ['縮小', '(zoom out|make (it|this) smaller)'],
      ['靜音', '(mute|mute yourself)'], ['取消靜音', '(unmute|unmute yourself)'], ['換成深色', '(dark mode|switch to dark mode|turn on dark mode)'], ['換成淺色', '(light mode|switch to light mode|turn on light mode)'],
      ['現在幾點', "(what time is it|what's the time)"], ['上到哪了', "(where are we|where were we)"], ['聽得到嗎', '(can you hear me|are you there|hello are you there)'],
      ['我先抄一下', "(let me (copy|write) (this|that|it) down|i'm (still )?(writing|copying)( it| this)?( down)?|don't change the (figure|picture|screen)|let me take notes)"],
      ['讓我想一下', "(let me think|let me think about (it|that)|i'm thinking|i need to think|give me time to think)"],
      ['休息一下', "(let's take a break|take a break|i need a break|can we take a break)"], ['我累了', "(i'm tired|i'm sleepy)"],
      ['下課', "(bye|goodbye|bye bye|see you|see you (later|tomorrow|next time)|that's (all|it|enough) for today|let's stop here|let's end here|end (the )?(class|lesson)|class is over|i('m| am) done for today|good night)"],
      ['對', '(yes|yeah|yep|yup|right|correct|that\'s right|exactly|true|uh huh|mm hmm|mhm)'], ['不對', '(no|nope|nah|wrong|that\'s wrong|false|incorrect)'], ['好', '(ok|okay|sure|alright|all right|fine|sounds good|great)'], ['嗯', '(um|uh|umm|uhh|hmm|hm|er|erm|ah|oh|mm)']
    ].map(([z, r]) => [z, new RegExp('^(?:' + r + ')$')]);
    const NUM = { one: '一', two: '二', three: '三', four: '四', five: '五', six: '六', seven: '七', eight: '八', first: '一', second: '二', third: '三', fourth: '四' };
    const ORD = '(one|two|three|four|five|six|seven|eight|[1-8])';
    const zhN = x => NUM[x] || '一二三四五六七八'[+x - 1];
    /* 有內容的句子裡，只有這幾種程式一定要認得：換主題、選路線、跳到第幾節 */
    const X = [[new RegExp('^(?:go to|skip to|jump to|go back to|start from) (?:section|part) ' + ORD + '$'), m => '跳到第' + zhN(m[1]) + '節'],
      [new RegExp("^(?:(?:the|i want the|i'll take the|let's do the|i choose the) )?(first|second|third|fourth)(?: (?:one|option|route|path|plan))?$"), m => '第' + zhN(m[1]) + '條'],
      [new RegExp("^(?:i'll take |i choose |let's do |i want )?(?:option|route|path|plan|number) " + ORD + '$'), m => '第' + zhN(m[1]) + '條'],
      [/^(?:i(?:'d like| want| would like|'d love) to (?:learn|study|review|go over|know|understand)|let's (?:learn|study|review|go over|talk about|do|switch to|move on to|start)|teach me|(?:switch|change) (?:the topic |the subject )?to|help me (?:learn|study|review|understand))(?: about| the topic of)? (?!(?:this|that|it|more|a|an|the (?:first|next|last)|step|slowly|again)\b)(.{2,80})$/, m => '我想學 ' + m[1]]];
    const PART = { '暫停': '等一下' }, SOFT = /^(對|不對|好|嗯|懂了|為什麼|不懂|等一下|再說一次)$/;
    const LEAD = /^(?:(?:um|uh|hmm|so|well|ok|okay|hey|please|teacher|can you|could you|can we|could we|would you|just)\s+)+/, TAIL = /(?:\s+(?:please|teacher|thanks|thank you|now|for me))+$/;
    /* fin=0：還在說，只換會影響「要不要停下老師」的短詞，其他等整句說完 */
    const cmd = (t, fin) => { if (!t || CJ.test(t) || t.length > 140) return t; const n = t.toLowerCase().replace(/[’]/g, "'").replace(/(\d)\.(?=\d)/g, '$1·').replace(/[^a-z0-9'·+\-/ ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!n) return t;
      const m2 = n.replace(LEAD, '').replace(TAIL, ''), hit = s => (C.find(([, r]) => r.test(s)) || [])[0]; let z = n.length <= 60 ? hit(n) || hit(m2) : '';
      if (!fin) { z = PART[z] || z; return z && SOFT.test(z) ? z : t; } if (z) return z;
      for (const [r, f] of X) { const m = m2.match(r); if (m) { if (/^我想學/.test(f(m))) { const k = t.toLowerCase().lastIndexOf(m[1].split(' ')[0]); return '我想學 ' + (k >= 0 ? t.slice(k) : m[1]).replace(/[.?!\s]+$/, ''); } return f(m); } }
      return t; };
    /* 是不是老師自己的聲音被收進來：比三個字連在一起的重複（中文版比字母，英文字母太容易撞） */
    const words = s => String(s).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
    const echo = (t, ref, wait) => { if (CJ.test(t)) return false; const a = words(t), r = words(ref).slice(-40); if (!a.length) return true; if (a.length < (wait ? 6 : 3)) return false; const S = new Set(); for (let i = 0; i + 1 < r.length; i++) S.add(r[i] + ' ' + r[i + 1]); let h = 0; for (let i = 0; i + 1 < a.length; i++) if (S.has(a[i] + ' ' + a[i + 1])) h++; return h / (a.length - 1) >= (wait ? 0.85 : 0.7); };
    const tail = (t, ref) => { const a = words(t), r = words(ref).slice(-34); if (!a.length) return true; if (a.join('').length < 2) return false; return (' ' + r.join(' ') + ' ').includes(' ' + a.join(' ') + ' ') || echo(t, ref, 0); };
    /* 他這句有沒有提到某條路線、某個科目 */
    const STOP = /^(the|and|for|with|from|what|when|that|this|into|your|about|want|learn|start|like|study)$/;
    const hit = (x, L) => { const S = new Set(words(x).filter(w => w.length > 3 && !STOP.test(w))); return L.some(l => words(l).some(w => S.has(w))); };
    const has = (x, sj) => { x = String(x).toLowerCase(); if (x.includes(String(sj).toLowerCase())) return true; const e = T(sj); return !!e && x.includes(e.toLowerCase()); };
    /* 念稿：符號換成念得出來的英文。數字交給念稿模型自己念 */
    const GK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', varphi: 'φ', Phi: 'Φ', chi: 'χ', psi: 'ψ', Psi: 'Ψ', omega: 'ω', Omega: 'Ω' };
    const GN = {}; Object.keys(GK).forEach(k => { GN[GK[k]] = k.replace(/^var/, '').toLowerCase(); });
    const FN = { sin: 'sine', cos: 'cosine', tan: 'tangent', ln: 'natural log', log: 'log', lim: 'the limit', infty: 'infinity', times: 'times', cdot: 'times', div: 'divided by', pm: 'plus or minus', approx: 'is about', neq: 'is not equal to', ne: 'is not equal to', leq: 'is at most', le: 'is at most', geq: 'is at least', ge: 'is at least', to: 'approaches', rightarrow: 'goes to', Rightarrow: ', so', implies: ', so', int: 'the integral of', sum: 'the sum of', partial: 'partial', circ: 'degrees', prime: 'prime', cdots: 'and so on', ldots: 'and so on', dots: 'and so on', parallel: 'in parallel with' };
    const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', SUB = '₀₁₂₃₄₅₆₇₈₉';
    const pow = x => { x = x.replace(/[−–]/g, '-').trim(); return x === '2' ? ' squared' : x === '3' ? ' cubed' : x === '-1' ? ' to the minus one' : ' to the power of ' + x.replace(/^-/, 'minus '); };
    const UN = [[/(\d)\s*k(?:Ω|ohms?\b)/g, '$1 kilohms'], [/(\d)\s*MΩ/g, '$1 megohms'], [/(\d)\s*Ω/g, '$1 ohms'], [/(\d)\s*[μµ]F\b/g, '$1 microfarads'], [/(\d)\s*nF\b/g, '$1 nanofarads'], [/(\d)\s*pF\b/g, '$1 picofarads'], [/(\d)\s*mH\b/g, '$1 millihenries'], [/(\d)\s*mA\b/g, '$1 milliamps'], [/(\d)\s*[μµ]A\b/g, '$1 microamps'], [/(\d)\s*mV\b/g, '$1 millivolts'], [/(\d)\s*kV\b/g, '$1 kilovolts'], [/(\d)\s*V\b/g, '$1 volts'], [/(\d)\s*A\b(?!\s*[a-z])/g, '$1 amps'], [/(\d)\s*kW\b/g, '$1 kilowatts'], [/(\d)\s*mW\b/g, '$1 milliwatts'], [/(\d)\s*W\b/g, '$1 watts'], [/(\d)\s*GHz\b/g, '$1 gigahertz'], [/(\d)\s*MHz\b/g, '$1 megahertz'], [/(\d)\s*kHz\b/g, '$1 kilohertz'], [/(\d)\s*Hz\b/g, '$1 hertz'],
      [/(\d)\s*m\/s(?:\^2|²)/g, '$1 meters per second squared'], [/(\d)\s*m\/s\b/g, '$1 meters per second'], [/(\d)\s*km\/h\b/g, '$1 kilometers per hour'], [/(\d)\s*kg\b/g, '$1 kilograms'], [/(\d)\s*cm\b/g, '$1 centimeters'], [/(\d)\s*mm\b/g, '$1 millimeters'], [/(\d)\s*km\b/g, '$1 kilometers'], [/(\d)\s*N\b/g, '$1 newtons'], [/(\d)\s*J\b/g, '$1 joules'], [/(\d)\s*m\b/g, '$1 meters'], [/(\d)\s*s\b/g, '$1 seconds'], [/(\d)\s*ms\b/g, '$1 milliseconds'], [/°C/g, ' degrees Celsius'], [/°F/g, ' degrees Fahrenheit'], [/°/g, ' degrees']];
    /* 程式自己讓老師說的固定中文句子（「好，我記下來。」「現在下午3點5分。」）：一句一句換 */
    const zhSay = t => { const e0 = T(t.trim()); if (e0 && !CJ.test(e0)) return e0; return t.replace(/[^。！？\n]*[\u3400-\u9fff][^。！？\n]*[。！？]?/g, m => { const c = m.trim().match(/^現在(凌晨|早上|中午|下午|晚上)(\d+)點(?:(\d+)分|整)。$/); if (c) return "It's " + c[2] + (c[3] ? ':' + c[3].padStart(2, '0') : " o'clock") + ' ' + { 凌晨: 'in the morning', 早上: 'in the morning', 中午: 'at noon', 下午: 'in the afternoon', 晚上: 'at night' }[c[1]] + '. '; const e = T(m.trim()); return e && !CJ.test(e) ? e + ' ' : m; }); };
    const topic = u => { const m = String(u || '').trim().match(/^我想學 ([^\u3400-\u9fff]{2,80})$/); return m ? m[1].trim() : ''; };
    /* 整句就是答案才算對：「It's zero」對「0」 */
    const NW = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
    const an = t => { let n = String(t).toLowerCase().replace(/[’]/g, "'").replace(/(\d)\.(?=\d)/g, '$1·').replace(/[.,!?]/g, ' ').replace(/·/g, '.').replace(/\b(minus|negative)\s+/g, '-').replace(/\s+/g, ' ').trim(), b; do { b = n; n = n.replace(/^(um+|uh+|so|well|ok|okay|i think|i guess|i believe|maybe|it is|it's|that's|that is|they are|the answer is|it goes|it equals|equals|is|are|the|a|an) (?=.)/, '').replace(/ (right|i think|i guess|maybe)$/, ''); } while (n !== b); return n.replace(/\b[a-z]+\b/g, w => { const i = NW.indexOf(w); return i < 0 ? w : String(i); }).replace(/\s*%/, ' percent').replace(/(\d)(?=[a-z])/g, '$1 ').replace(/\b(volt|amp|ohm|meter|second|watt|newton|joule)s\b/g, '$1').trim(); };
    const ans = (stu, L) => { if (String(stu).length > 60 || /\b(not|or|no|isn't|doesn't)\b|n't\b/i.test(stu)) return false; const n = an(stu); return !!n && L.some(x => an(x) === n); };
    const say = (t0, cx) => { let t = String(t0); if (CJ.test(t)) t = zhSay(t);
      const G = '\\{((?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*)\\}';
      t = t.replace(/\{=[^{}]*\}?/g, '').replace(/\\\\/g, ', ').replace(/\\(left|right|big|Big|bigg|Bigg|displaystyle|limits)(?![a-zA-Z])/g, '').replace(/\\(quad|qquad)/g, ', ').replace(/\\[,;:! ]/g, ' ').replace(/\\[()[\]]/g, '').replace(/\\%/g, '%').replace(/\\(begin|end)\{[^{}]*\}/g, '');
      for (let k = 0; k < 6; k++) { const o = t; t = t.replace(new RegExp('\\\\[dt]?frac\\s*' + G + '\\s*' + G, 'g'), (m, a, b) => ' ' + a + ' over ' + b + ' ').replace(new RegExp('\\\\sqrt\\s*' + G, 'g'), (m, a) => ' the square root of ' + a + ' ').replace(new RegExp('\\\\(?:text|textbf|mathrm|mathbf|mathit|operatorname|boxed|hat|tilde|underline)\\*?\\s*' + G, 'g'), '$1').replace(new RegExp('\\\\(?:vec|overrightarrow)\\s*' + G, 'g'), 'vector $1 ').replace(new RegExp('\\\\(?:bar|overline)\\s*' + G, 'g'), '$1 bar '); if (o === t) break; }
      t = t.replace(/\\lim\s*_\{?\s*([^{}\\]*?)\s*\\(?:to|rightarrow)\s*([^{}\s]*)\s*\}?/g, ' the limit as $1 approaches $2 of ').replace(/\\(int|sum)\s*_\{?([^{}^\s]*)\}?\s*\^\{?([^{}\s]*)\}?/g, (m, a, x, y) => ' the ' + (a === 'int' ? 'integral' : 'sum') + ' from ' + x + ' to ' + y + ' of ')
        .replace(/\^\s*\{?\\circ\}?/g, '°').replace(/\\([a-zA-Z]+)/g, (m, c) => GK[c] || (FN[c] ? ' ' + FN[c] + ' ' : ' '));
      t = t.replace(/\$(?!\d)/g, '').replace(new RegExp('([' + SUP + '⁻]+)', 'g'), m => '^{' + [...m].map(c => c === '⁻' ? '-' : SUP.indexOf(c)).join('') + '}').replace(new RegExp('([' + SUB + ']+)', 'g'), m => ' ' + [...m].map(c => SUB.indexOf(c)).join(''));
      UN.forEach(([r, x]) => { t = t.replace(r, x); });
      t = t.replace(/\^\{([^{}]*)\}/g, (m, x) => pow(x)).replace(/\^(-?\w)/g, (m, x) => pow(x)).replace(/_\{([^{}]*)\}/g, ' $1').replace(/([A-Za-z])_(\w)/g, '$1 $2').replace(/[{}]/g, '');
      t = t.replace(/([a-z])[′'](?=\()/g, '$1 prime').replace(/′/g, ' prime').replace(/√\s*\(?/g, ' the square root of ').replace(/\b(?=[01]*1[01]*1)[01]{4,}\b/g, m => [...m].join(' ')).replace(/\s[-−]\s+(?=\d|\(|[a-zA-Z]\b)/g, ' minus ').replace(/(^|[=(,]\s*|\s)[-−](?=[\da-zA-Zα-ω])/g, '$1minus ').replace(/−/g, ' minus ').replace(/\s*[=＝]\s*/g, ' equals ').replace(/\s*\+\s*/g, ' plus ').replace(/[×·⋅]/g, ' times ').replace(/(\d\s?)\*(?=\s?\d)/g, '$1 times ').replace(/÷/g, ' divided by ').replace(/≈/g, ' is about ').replace(/≠/g, ' is not equal to ').replace(/≤/g, ' is at most ').replace(/≥/g, ' is at least ').replace(/→|⇒/g, ' to ').replace(/∞/g, ' infinity').replace(/±/g, ' plus or minus ').replace(/%/g, ' percent').replace(/&/g, ' and ').replace(/\s<\s/g, ' is less than ').replace(/\s>\s/g, ' is greater than ')
        .replace(/[α-ωΑ-Ω]/g, c => ' ' + (GN[c] || c) + ' ').replace(/[*#`|~]/g, '').replace(/[\u{1F000}-\u{1FAFF}☀-➿]/gu, '').replace(/[，、]/g, ', ').replace(/。/g, '. ').replace(/([.,!?])\s*(?=[.,!?])/g, '').replace(/ {2,}/g, ' ').replace(/ ([,.!?])/g, '$1');
      return t; };
    return { cmd, echo, tail, hit, has, topic, ans, say }; } };
