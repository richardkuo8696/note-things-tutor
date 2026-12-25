/* 念稿前處理：把旁白裡的數字、單位、符號改成中文念法，希臘字母改成英文名稱，英文單字、縮寫、變數定好怎麼念。
   speakZH(s) → { text: 要送去念的字, map: 原字位置 → 念稿字位置（長度 = 原字數 + 1） }
   這個檔案 cine/ 直接 import，beta/build.py 也會去掉 export 後內嵌進 bridge.js（兩邊共用同一份）。 */
const ZH_DG = '零一二三四五六七八九';
function zhU4(n) { const u = ['千', '百', '十', ''], d = [Math.floor(n / 1000), Math.floor(n / 100) % 10, Math.floor(n / 10) % 10, n % 10];
  let s = '', z = false, on = false;
  for (let k = 0; k < 4; k++) { if (d[k]) { if (z) s += '零'; s += ZH_DG[d[k]] + u[k]; z = false; on = true; } else if (on) z = true; }
  return s; }
function zhInt(str) {
  if (str.length > 1 && str[0] === '0' || str.length > 8) return Array.from(str, c => ZH_DG[+c]).join('');
  const n = +str; if (!n) return '零';
  let s;
  if (n < 1e4) s = zhU4(n);
  else { const hi = Math.floor(n / 1e4), lo = n % 1e4; s = zhU4(hi) + '萬'; if (lo) s += (lo < 1000 ? '零' : '') + zhU4(lo); }
  s = s.replace(/^一十/, '十').replace(/^二(?=[百千萬])/, '兩');
  return s; }
const zhDigits = str => Array.from(str, c => ZH_DG[+c] || c).join('');
const zhNum = (i, f) => zhInt(i) + (f ? '點' + zhDigits(f) : '');

/* 單位：數字後面才換。單字母單位很容易跟變數撞（2m 可能是 2 倍的 m），所以只有中間有空白才換，電學常用的 V A W Ω 例外 */
const ZH_UNITS = [['km/h', '公里每小時'], ['m/s²', '公尺每平方秒'], ['m/s^2', '公尺每平方秒'], ['m/s', '公尺每秒'], ['rad/s', '弧度每秒'],
  /* 字首（12/25 Richard：「不能念十千歐姆，要念十 K 歐姆」）：前面已經有數字，再接「千、百萬」會跟數字黏在一起。
     k、M、G 念字母，μ、n、p 念 micro、nano、pico，m 念「毫」；公里、公斤、毫米、微米、奈米、毫秒這種本來就是一個詞的照舊 */
  ['kHz', 'K 赫茲'], ['MHz', 'M 赫茲'], ['GHz', 'G 赫茲'], ['Hz', '赫茲'], ['kΩ', 'K 歐姆'], ['MΩ', 'M 歐姆'], ['Ω', '歐姆'],
  ['mA', '毫安'], ['μA', 'micro 安'], ['mV', '毫伏'], ['kV', 'K 伏特'], ['kW', 'K 瓦'], ['μF', 'micro 法拉'], ['uF', 'micro 法拉'], ['nF', 'nano 法拉'], ['pF', 'pico 法拉'],
  ['mH', '毫亨'], ['μH', 'micro 亨利'], ['nH', 'nano 亨利'], ['μV', 'micro 伏特'], ['nA', 'nano 安'], ['mW', '毫瓦'], ['MW', 'M 瓦'], ['kJ', 'K 焦耳'], ['kN', 'K 牛頓'], ['kPa', 'K 帕'], ['MPa', 'M 帕'], ['MJ', 'M 焦耳'], ['MV', 'M 伏特'], ['keV', 'K 電子伏特'], ['MeV', 'M 電子伏特'], ['GeV', 'G 電子伏特'], ['kcal', '大卡'], ['Pa', '帕'], ['mol', '莫耳'], ['eV', '電子伏特'], ['mL', '毫升'], ['dB', '分貝'], ['rpm', '轉每分鐘'], ['Wb', '韋伯'],
  ['μs', 'micro 秒'], ['ns', '奈秒'], ['ps', '皮秒'], ['μm', '微米'], ['nm', '奈米'], ['Ah', '安培小時'], ['kg', '公斤'], ['km', '公里'], ['cm', '公分'], ['mm', '毫米'], ['ms', '毫秒'], ['min', '分鐘'], ['rad', '弧度'], ['°C', '攝氏度'], ['℃', '攝氏度'],
  ['V', '伏特', 1], ['A', '安培', 1], ['W', '瓦特', 1], ['J', '焦耳'], ['N', '牛頓'], ['C', '庫侖'], ['F', '法拉'], ['H', '亨利'],
  ['T', '特斯拉'], ['L', '公升'], ['m', '公尺'], ['s', '秒'], ['g', '公克'], ['h', '小時'], ['°', '度', 1], ['%', '', 1]];
/* 希臘字母（12/25 Richard：「Epsilon 他都會念成艾普西隆」「所有的希臘字母、英文字一定要念對」）
   根因：這裡以前把字母和英文單字換成中文諧音（艾普西隆、嘎瑪、肉），大寫的 Γ Θ Λ Ξ Π Ψ 又沒列 → 現在一律送英文名稱，大小寫、異體字都在表裡。
   例外只有幾個：英文名稱剛好是中文拼音（pi、xi、mu、nu、chi），念稿模型可能念成「批、西、木」→ 寫成同音、不會看錯的字。要改哪個字母怎麼念，只改這一張表。 */
const GK_NAMES = { α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', ι: 'iota', κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', ο: 'omicron', π: 'pi', ρ: 'rho', σ: 'sigma', τ: 'tau', υ: 'upsilon', φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega' };
const GK_SAY = { pi: '派', chi: 'kai', mu: 'mew', nu: 'new', xi: 'ksai' };
const gkSay = n => ' ' + (GK_SAY[n] || n) + ' ';
const GK_SAME = { ϵ: 'ε', ϑ: 'θ', ϕ: 'φ', ϖ: 'π', ϱ: 'ρ', ς: 'σ', ϰ: 'κ', 'µ': 'μ' };
const gkOf = c => GK_NAMES[GK_SAME[c] || c.toLowerCase()];
const ZH_OPS = { '=': '等於', '≈': '約等於', '≒': '約等於', '≠': '不等於', '≤': '小於等於', '≥': '大於等於', '×': '乘', '·': '乘', '⋅': '乘', '÷': '除以', '±': '正負', '√': '根號', '∫': '積分', '∑': '總和', '∞': '無限大', '∂': '偏', '∠': '角', '⊥': '垂直', '∥': '平行', '→': '到', '⇒': '所以', '∩': '交集', '∪': '聯集', '∈': '屬於' };
const ZH_SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', 'ⁿ': 'n', '⁻': '負' };
const ZH_SUB = { '₀': '零', '₁': '一', '₂': '二', '₃': '三', '₄': '四', '₅': '五', '₆': '六', '₇': '七', '₈': '八', '₉': '九' };
const zhPow = e => e === '2' ? '的平方' : e === '3' ? '的立方' : '的' + speakNum(e).text + '次方';
const AN = /[A-Za-z0-9)\]）²³⁰¹⁴⁵⁶⁷⁸⁹ⁿ₀-₉]/;
/* 長度單位的平方、立方：念「平方公分」不念「公分的平方」 */
const ZH_LEN = /^(公里|公尺|公分|毫米|微米|奈米)$/;
/* 數字後面接的單位（tight＝不用空白也算） */
function zhUnitAt(after) { for (const [u, zh, tight] of ZH_UNITS) { const mm = new RegExp('^( ?)' + u.replace(/[\^/.]/g, '\\$&') + '(?![A-Za-z])').exec(after);
    if (mm && (mm[1] || tight || u.length > 1)) return { len: mm[0].length, zh, u }; } return null; }
/* 英文單字、縮寫、變數：送去念之前確定每一段英文該「整個念」還是「一個字母一個字母念」。只改寫法，不翻成中文 */
const EN_FN = { sin: 'sine', cos: 'cosine', tan: 'tangent', sec: 'secant', csc: 'cosecant', cot: 'cotangent', arcsin: 'arc sine', arccos: 'arc cosine', arctan: 'arc tangent', sinh: 'hyperbolic sine', cosh: 'hyperbolic cosine', tanh: 'hyperbolic tangent', ln: 'L N', det: 'determinant', exp: 'exponential' };
/* 大寫縮寫裡當成一個字念的；其他有母音的短縮寫（CE、IC、PID、ADC）一個字母一個字母念，沒有母音的（RC、BJT）本來就會這樣念 */
const EN_CAP = { MOSFET: 'mosfet', FET: 'fet', JFET: 'J fet', MOS: 'mos', CMOS: 'C mos', NMOS: 'N mos', PMOS: 'P mos', RAM: 'ram', ROM: 'rom', DRAM: 'D ram', SRAM: 'S ram', AND: 'and', OR: 'or', NOT: 'not', NOR: 'nor', NAND: 'nand', XOR: 'X or', XNOR: 'X nor', ASCII: 'ask key', JSON: 'Jason', NASA: 'nasa', LAN: 'lan', CAD: 'cad', FIFO: 'fifo', LIFO: 'lifo', NATO: 'nato', AIDS: 'aids', SPICE: 'spice', PIN: 'pin', ON: 'on', OFF: 'off', HIGH: 'high', LOW: 'low', TRUE: 'true', SET: 'set', YES: 'yes', NO: 'no', OK: 'OK', IF: 'if', ELSE: 'else', FOR: 'for', END: 'end', JOIN: 'join', FROM: 'from', INTO: 'into', LIKE: 'like', CASE: 'case' };
const EN_MIX = { dB: 'D B', pH: 'P H', pn: 'P N', npn: 'N P N', pnp: 'P N P', Vcc: 'V C C', Vdd: 'V D D', Vee: 'V E E', Vss: 'V S S', Vin: 'V in', Vout: 'V out', Vth: 'V T H', th: 'T H', WiFi: 'Wi-Fi', emf: 'E M F', mgh: 'M G H', dy: 'D Y', xy: 'X Y', yz: 'Y Z' };
const EN_KEEP = /^(is|it|in|on|of|or|to|do|go|no|so|we|he|me|my|by|be|up|us|ok|if|am|an|as|hi|oh|the|and|out|mod|max|min|log|lim|bar|bit)$/i;
const EN_OPB = /(等於|加|減|乘|除以|負|大於|小於|對|從|到|的?平方|立方|次方|[零一二三四五六七八九十兩])\s*$/, EN_OPA = /^\s*(等於|加|減|乘|除以|大於|小於|的平方|的立方|次方)/;
const spell = w => ' ' + Array.from(w.toUpperCase()).join(' ') + ' ';
function enSay(w, before, after) {
  const lo = w.toLowerCase(), cap = w === w.toUpperCase(), plain = w === lo || w[0] !== lo[0] && w.slice(1) === lo.slice(1);
  if (EN_MIX[w] && !(w === 'th' && /[A-Za-z]\s?$/.test(before) && !/(^|[^A-Za-z])[A-Za-z]\s$/.test(before))) return ' ' + EN_MIX[w] + ' ';
  if (EN_FN[w]) return ' ' + EN_FN[w] + ' ';
  if (plain && GK_SAY[lo] && w.length > 1) return gkSay(lo);
  if (w.length === 1) { if (!/[aeiou]/.test(w)) return null; const nx = /^\s+([A-Za-z]{2,})/.exec(after); return nx && !EN_FN[nx[1]] ? null : w.toUpperCase(); }   /* a → 不要念成「啊」；英文句子裡的 a pen 不動 */
  if (cap) { if (EN_CAP[w]) return ' ' + EN_CAP[w] + ' '; return w.length <= 4 && /[AEIOU]/.test(w) ? spell(w) : null; }
  if (EN_KEEP.test(w)) return null;
  if (w === lo && w.length <= 4 && !/[aeiouy]/.test(w)) return spell(w);   /* dx、kx、mg */
  if (w.length <= 2 && (EN_OPB.test(before) || EN_OPA.test(after)) && !(w[0] !== lo[0] && w[1] === lo[1])) return spell(w);   /* 式子裡的 at、ax、iR；NaCl、Ca 這類元素不動 */
  return null; }
/* 只看英文段落，回傳新字串和位置對照（畫面換格用） */
function enPass(t) { let out = '', i = 0; const map = new Array(t.length + 1), re = /[A-Za-z]+/g; let m;
  const cp = e => { while (i < e) { map[i++] = out.length; out += t[i - 1]; } };
  while ((m = re.exec(t))) { cp(m.index); const w = m[0], e = m.index + w.length; if (/['’]$/.test(t.slice(0, m.index)) || /^['’][a-z]/.test(t.slice(e))) { cp(e); continue; }
    const r = enSay(w, t.slice(Math.max(0, m.index - 24), m.index), t.slice(e, e + 24)); if (r == null) { cp(e); continue; } while (i < e) map[i++] = out.length; out += r; }
  cp(t.length); map[t.length] = out.length; return { out, map }; }
/* 工程寫法的倍數：10k、4.7K、2.2M（後面不是字母才算） */
const ZH_MULT = { k: 3, K: 3, M: 6 };
function zhScaled(ip, fp, e) { const d = (ip + (fp || '')).replace(/^0+(?=\d)/, ''), pt = ip.length + e; let I, F;
  if (d.length <= pt) { I = d + '0'.repeat(pt - d.length); F = ''; } else { I = d.slice(0, pt); F = d.slice(pt).replace(/0+$/, ''); }
  I = I.replace(/^0+(?=\d)/, '') || '0'; return zhNum(I, F); }

/* 兩步：先把數字、單位、符號寫成中文，再決定每段英文怎麼念 */
export function speakZH(src) { const a = speakNum(src), b = enPass(a.text); return { text: b.out, map: a.map.map(k => b.map[k]) }; }
function speakNum(src) {
  const s = String(src == null ? '' : src); let out = ''; const map = new Array(s.length + 1);
  const put = (i, len, t) => { for (let k = 0; k < len; k++) map[i + k] = out.length; out += t; };
  let i = 0;
  while (i < s.length) {
    const c = s[i], prev = i ? s[i - 1] : '', rest = s.slice(i);
    let m;
    /* 數字（含小數、年份、百分比、分數、單位） */
    if ((m = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?/.exec(rest))) {
      const all = m[0], ip = m[1].replace(/,/g, ''), fp = m[2]; let j = i + all.length, t;
      const af = s.slice(j), yr = n => +n >= 1000 && +n < 2100;
      if (!fp && ip.length === 4 && (/^ ?年/.test(af) && ip !== '1000' && !(/00$/.test(ip) && /^ ?年(前|後|內|來|間|歷史)/.test(af)) || yr(ip) && /^ ?[-–—~～至到] ?(\d{4})(?!\d)/.test(af) && yr(/\d{4}/.exec(af)[0]) || yr(ip) && /\d{4} ?[-–—~～至到] ?$/.test(s.slice(0, i)))) t = zhDigits(ip);
      else if (!fp && /^[01]{2,}$/.test(ip) && /^₂/.test(af)) { t = '二進位的' + zhDigits(ip); j++; }
      /* 8:30 是時間，3:1 是比例 */
      else if (!fp && +ip < 24 && (m = /^[:：]([0-5]\d)(?![\d:：.])/.exec(af)) && !/比[例值為是]?\s*$/.test(s.slice(0, i))) { t = (ip === '2' || ip === '02' ? '兩' : zhInt(String(+ip))) + '點' + (+m[1] ? (m[1][0] === '0' ? '零' : '') + zhInt(String(+m[1])) + '分' : ''); j += m[0].length; }
      else if (!fp && (m = /^\/(\d+)(?![\d.])/.exec(s.slice(j)))) { t = zhInt(m[1]) + '分之' + zhInt(ip); j += m[0].length; }
      else t = zhNum(ip, fp);
      if (t === '二' && !/第 ?$/.test(s.slice(0, i)) && !/^ ?(次(方|函數|方程|多項|曲線|微分|導|式|項|根)|分之)/.test(s.slice(j)) && /^ ?[個次倍種條邊點張顆位項塊根隻件組段步秒分天週周頁題章節圈公千百萬]/.test(s.slice(j))) t = '兩';
      let after = s.slice(j), unit = '', um = zhUnitAt(after);
      if (!um && (m = /^([kKM])(?![A-Za-z])/.exec(after)) && !/年/.test(after[1] || '')) { t = zhScaled(ip, fp, ZH_MULT[m[1]]); j += 1; after = s.slice(j); um = zhUnitAt(after); }
      if (um) { if (um.u === '%') t = '百分之' + t; else if (um.zh === '攝氏度') t = '攝氏' + t + '度'; else { unit = um.zh; if (t === '二' && um.zh !== '度') t = '兩'; const q = ZH_LEN.test(unit) && /^(?:([²³])|\^([23])(?!\d))/.exec(s.slice(j + um.len)); if (q) { unit = (/[²2]/.test(q[0]) ? '平方' : '立方') + unit; j += q[0].length; } } j += um.len; }
      put(i, j - i, t + unit); i = j; continue; }
    /* 負號／減號：前面是開頭、空白、等號、括號 → 負；兩邊是運算元 → 減；數字-數字 → 到（範圍） */
    if (c === '-' || c === '−' || c === '–') {
      const nx = s[i + 1] || '';
      if (/\d/.test(prev) && /[\^_][{(]?-?\w+[)}]?$/.test(s.slice(0, i)) && /[0-9A-Za-z(]/.test(nx)) { put(i, 1, '減'); i++; continue; }   /* b^2-4ac */
      if (/[A-Za-z]/.test(nx) && /[=＝(（]\s*$/.test(s.slice(0, i))) { put(i, 1, '負'); i++; continue; }   /* = -b */
      if (/\d/.test(nx) && (!prev || /[\s=(（，,：:＝]/.test(prev))) { put(i, 1, '負'); i++; continue; }
      if (/\d/.test(prev) && /\d/.test(nx) && /^[-−–]\d+(\.\d+)?\s*[=＝≈+×÷*]/.test(rest) || /[=＝+×÷*(]\s*\d+(\.\d+)?$/.test(s.slice(0, i)) && /\d/.test(nx)) { put(i, 1, '減'); i++; continue; }   /* 5-3=2 是減，3-5 天才是到 */
      if (/\d/.test(prev) && /\d/.test(nx) && c !== '−') { put(i, 1, '到'); i++; continue; }
      if ((AN.test(prev) && /[0-9(]/.test(nx)) || (/[²³⁴ⁿ)]/.test(prev) && /[A-Za-z]/.test(nx)) || (/\s/.test(prev) && /\s/.test(nx)) || c === '−') { put(i, 1, '減'); i++; continue; }
      put(i, 1, c); i++; continue; }
    if (c === '+' && (AN.test(prev) || /\s/.test(prev)) ) { put(i, 1, '加'); i++; continue; }
    if (c === '*' && AN.test(prev) && AN.test(s[i + 1] || '')) { put(i, 1, '乘'); i++; continue; }
    if ((c === '<' || c === '>') && (AN.test(prev) || prev === ' ') && /[\sA-Za-z0-9(=-]/.test(s[i + 1] || '')) {
      if (s[i + 1] === '=') { put(i, 2, c === '<' ? '小於等於' : '大於等於'); i += 2; } else { put(i, 1, c === '<' ? '小於' : '大於'); i++; } continue; }
    if (/[:：]/.test(c) && /\d/.test(prev) && /\d/.test(s[i + 1] || '')) { put(i, 1, '比'); i++; continue; }
    if (/[~～]/.test(c) && /\d/.test(prev) && /^. ?\d/.test(rest)) { put(i, 1, '到'); i++; continue; }
    if (c === '!' && /[0-9a-z)]/.test(prev) && /^!\s*([=＝+×÷*/)]|等於|是|的|除以|乘)/.test(rest)) { put(i, 1, '階乘'); i++; continue; }
    /* f'(x)、y''：念 prime（it's、don't 不動） */
    if (/['′’]/.test(c) && /(^|[^A-Za-z])[A-Za-z]$/.test(s.slice(0, i)) && (m = /^(['′’]+)(?![A-Za-z])/.exec(rest))) { put(i, m[0].length, (m[1].length > 1 ? ' double' : '') + ' prime '); i += m[0].length; continue; }
    if (ZH_OPS[c]) { put(i, 1, ZH_OPS[c]); i++; continue; }
    /* 次方：x²、x^2、x^(n+1) */
    /* 離子：Na⁺、Ca²⁺、SO₄²⁻（負號後面還有數字是次方，10⁻³） */
    if (/[A-Za-z)₀-₉]/.test(prev) && (m = /^([²³⁴]?)([⁺⁻])(?![⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ])/.exec(rest))) { put(i, m[0].length, (m[1] ? ZH_DG[+ZH_SUP[m[1]]] : '') + (m[2] === '⁺' ? '正' : '負')); i += m[0].length; continue; }
    if (ZH_SUP[c]) { let j = i, e = ''; while (j < s.length && ZH_SUP[s[j]]) e += ZH_SUP[s[j++]]; let t = zhPow(e);
      if (/(sin|cos|tan|cot|sec|csc|log|ln)$/.test(s.slice(0, i))) t = t.replace(/^的/, ' ') + ' ';
      if (/\d/.test(prev)) { const um = zhUnitAt(s.slice(j)); if (um && um.u !== '%' && (um.len > 1 || um.u.length > 1)) { t += um.zh; j += um.len; } }
      put(i, j - i, t); i = j; continue; }
    if (c === '^' && (m = /^\^(?:\{([^}]{1,8})\}|\(([^)]{1,8})\)|(-?[A-Za-z0-9]+))/.exec(rest))) {
      const e = (m[1] || m[2] || m[3]).replace(/^-/, '負'); let j = i + m[0].length, t = zhPow(e);
      if (/\d/.test(prev)) { const um = zhUnitAt(s.slice(j)); if (um && um.u !== '%' && (um.len > 1 || um.u.length > 1)) { t += um.zh; j += um.len; } }
      put(i, j - i, t); i = j; continue; }
    /* 下標：v₀、x_1 */
    if (ZH_SUB[c] && /log$/.test(s.slice(0, i)) && (m = /^[₀-₉]+/.exec(rest))) { put(i, m[0].length, '以' + zhInt(Array.from(m[0], x => ZH_DG.indexOf(ZH_SUB[x])).join('')) + '為底 '); i += m[0].length; continue; }
    if (ZH_SUB[c]) { let j = i, t = ''; while (j < s.length && ZH_SUB[s[j]]) t += ZH_SUB[s[j++]]; put(i, j - i, t); i = j; continue; }
    if (c === '_' && /[A-Za-z]/.test(prev) && (m = /^_\{?([0-9]{1,3})\}?/.exec(rest))) { put(i, m[0].length, zhDigits(m[1])); i += m[0].length; continue; }
    /* 字母下標：V_CE、h_FE、V_out → 「V CE」連著念，不要念出底線 */
    if (c === '_' && /[A-Za-z0-9α-ωΑ-Ω]/.test(prev) && (m = /^_\{?([A-Za-z]{1,4}[0-9]{0,2})\}?/.exec(rest))) { put(i, m[0].length, ' ' + m[1] + ' '); i += m[0].length; continue; }
    if (c === '_') { put(i, 1, ' '); i++; continue; }
    if (c === 'd' && !/[A-Za-z]/.test(prev) && (m = /^d([a-z])\/d([a-z])(?![A-Za-z])/.exec(rest))) { put(i, m[0].length, 'd ' + m[1] + ' d ' + m[2]); i += m[0].length; continue; }
    if (c === 'N' && !/[A-Za-z]/.test(prev) && (m = /^NT\$? ?(\d{1,3}(?:,\d{3})+|\d+)(?!\d)(?: ?元)?/.exec(rest))) { put(i, m[0].length, zhInt(m[1].replace(/,/g, '')) + '元'); i += m[0].length; continue; }
    /* 斜線：t/τ、V/R → 除以（km/h 這類單位前面已經換掉了） */
    if (c === '/' && /[A-Za-z0-9)）α-ωΑ-Ω]/.test(prev) && /[A-Za-z0-9(（α-ωΑ-Ω]/.test(s[i + 1] || '')) { put(i, 1, '除以'); i++; continue; }
    if (c === 'Ω' && /單位\S{0,3}\s*$/.test(s.slice(0, i))) { put(i, 1, '歐姆'); i++; continue; }
    if (gkOf(c)) { put(i, 1, gkSay(gkOf(c))); i++; continue; }
    put(i, 1, c); i++; }
  map[s.length] = out.length;
  return { text: out, map }; }

/* 念稿第一步（bridge.js 的 speakable 先呼叫，再處理 LaTeX）：LaTeX 的符號指令先換成符號，不然會整個被拿掉。檢查：node mixa/test/say.js */
const ZH_TEX = { cap: '∩', cup: '∪', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', emptyset: '∅', varnothing: '∅', forall: '∀', exists: '∃', land: '∧', wedge: '∧', lor: '∨', vee: '∨', neg: '¬', lnot: '¬', perp: '⊥', parallel: '∥', angle: '∠', triangle: '△', therefore: '∴', because: '∵', nabla: '∇', oint: '∮', equiv: '≡', propto: '∝', cong: '≅', iff: '⇔', Leftrightarrow: '⇔', leftrightarrow: '⇔', oplus: '⊕', mid: '|', vert: '|', lvert: '|', rvert: '|', arcsin: ' arcsin ', arccos: ' arccos ', arctan: ' arctan ', sec: ' sec ', csc: ' csc ', cot: ' cot ', max: ' max ', min: ' min ', det: ' det ' };
export function preTex(t) { if (!/\\/.test(t)) return t;
  t = t.replace(/\\[dt]?frac\s*\{\s*(d(?:\^\{?2\}?)?|\\partial(?:\s*\^\{?2\}?)?)\s*([a-zA-Z]?)\s*\}\s*\{\s*(?:d|\\partial)\s*([a-z])\s*(?:\^\{?2\}?)?\s*\}/g, (m, d, y, x) => { const D = /partial/.test(d) ? '∂' : 'd', q = /2/.test(d) ? '²' : ''; return D + q + y + '/' + D + x + q + ' '; });
  if (/\\begin\{[a-z]*(matrix|cases|aligned|array)/.test(t)) t = t.replace(/\s*&\s*/g, '，');
  return t.replace(/\\([a-zA-Z]+)/g, (m, c) => ZH_TEX[c] || m).replace(/\^\s*\{?\s*(?:T|\\top)\s*\}?(?![a-zA-Z])/g, 'ᵀ'); }

/* 第二步：speakZH 不認得的符號先寫成話。以前這些不是整個不念，就是念成別的意思
   （P(A|B) 念成 P(AB)、C# 念成 C、¹⁴C 念成「的十四次方 C」、J/(mol·K) 念成「除以 mol 乘 K」） */
const PZ_U = { m: '公尺', cm: '公分', mm: '毫米', km: '公里', nm: '奈米', s: '秒', ms: '毫秒', min: '分鐘', h: '小時', hr: '小時', g: '公克', kg: '公斤', mg: '毫克', mol: '莫耳', L: '公升', mL: '毫升', J: '焦耳', kJ: 'K 焦耳', N: '牛頓', kN: 'K 牛頓', W: '瓦特', kW: 'K 瓦', V: '伏特', kV: 'K 伏特', A: '安培', mA: '毫安', C: '庫侖', F: '法拉', H: '亨利', T: '特斯拉', K: ' K ', '°C': '攝氏度', '℃': '攝氏度', 'Ω': '歐姆', Pa: '帕', kPa: 'K 帕', cal: '卡', kcal: '大卡', rad: '弧度', eV: '電子伏特', Wb: '韋伯', M: ' M ' };
const PZ_UK = Object.keys(PZ_U).sort((a, b) => b.length - a.length).join('|'), PZ_1 = '(?:' + PZ_UK + ')(?:\\^?[23]|[²³])?', PZ_M = PZ_1 + '(?:[·⋅]' + PZ_1 + ')*', PZ_D = '(?:' + PZ_1 + '|\\(' + PZ_M + '\\))';
const PZ_RE = new RegExp('(^|[\\d⁰¹²³⁴⁵⁶⁷⁸⁹] ?|[^A-Za-z0-9²³_/·)] ?)(' + PZ_M + ')((?:/' + PZ_D + ')*)(?![A-Za-z0-9/^(²³⁻])', 'g');
const pzOne = u => { const m = /^(.*?)\^?([23²³])?$/.exec(u), z = PZ_U[m[1]] || m[1], p = m[2] ? /[2²]/.test(m[2]) ? '平方' : '立方' : ''; return !p ? z : /尺|分$|毫米|公里|奈米|^秒/.test(z) && z !== '公分鐘' ? p + z : z + p; };
const pzMul = s => s.split(/[·⋅]/).map(pzOne).join('');
const PZ_EL = { H: '氫', C: '碳', N: '氮', O: '氧', U: '鈾', K: '鉀', Co: '鈷', I: '碘', Na: '鈉', P: '磷', S: '硫', Cl: '氯', Ra: '鐳', Pu: '鈽', He: '氦', Th: '釷', Fe: '鐵', Sr: '鍶', Cs: '銫', Ar: '氬', Rn: '氡', Tc: '鎝', Pb: '鉛', Po: '釙' };
const PZ_FR = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };
const PZ_SY = { '∧': ' 而且 ', '∨': ' 或 ', '¬': ' 非 ', '∀': ' 對所有 ', '∃': ' 存在 ', '∉': ' 不屬於 ', '⊂': ' 包含於 ', '⊆': ' 包含於 ', '⊃': ' 包含 ', '⊇': ' 包含 ', '∅': '空集合', '∮': '封閉積分 ', '∴': '所以 ', '∵': '因為 ', '∝': ' 正比於 ', '≅': ' 全等於 ', '⇔': ' 若且唯若 ', '↔': ' 若且唯若 ', '⊕': ' XOR ', '∘': ' 合成 ', '△': '三角形 ', '⇌': ' 可逆反應 ', '⟶': '→', 'ᵀ': ' 轉置 ', '⁺': '正' };
const PZ_SB = { 'ₙ': ' n ', 'ᵢ': ' i ', 'ⱼ': ' j ', 'ₖ': ' k ', 'ₘ': ' m ', 'ₜ': ' t ', 'ₓ': ' x ', 'ₐ': ' a ', 'ₑ': ' e ', 'ₚ': ' p ', 'ₛ': ' s ', 'ₒ': ' o ', 'ᵣ': ' r ', '₊': '加', '₋': '減' };
const pzSD = s => Array.from(s, c => ({ '⁻': '-' })[c] || (ZH_SUP[c] || String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c)))).join('');
export function preZH(t) { t = String(t == null ? '' : t);
  const ch = /[A-Z][a-z]?[₂-₉]|[A-Z][a-z]?[²³]?[⁺⁻]/.test(t);
  t = t
    /* 直線：條件機率、集合、程式的「或者」 */
    .replace(/\b(P|Pr)\s*\(([^()|]{1,20})\|([^()|]{1,20})\)/g, (m, p, a, b) => p + '(' + a.trim() + ' 給定 ' + b.trim() + ')')
    .replace(/\{\s*([a-zA-Z])\s*[|:]\s*/g, '{所有的 $1，滿足 ').replace(/\s*\|\|\s*/g, ' 或者 ').replace(/\s*&&\s*/g, ' 而且 ').replace(/\s*!==?\s*/g, ' 不等於 ').replace(/\s*===?\s*(?=[^=\s])/g, ' = ').replace(/<=(?!>)/g, '≤').replace(/>=/g, '≥').replace(/\b([a-z])\+\+(?!\+)/g, '$1 加加').replace(/\b([a-z])--(?!-)/g, '$1 減減')
    .replace(/\b(TCP|AC|CPU|SSL|HTTP|CD|Linux)\/(IP|DC|GPU|TLS|HTTPS|DVD|Unix)\b|\b(I)\/(O)\b/g, (m, a, b, c, d) => (a || c) + ' ' + (b || d))
    /* 音名升降記號（要在拿掉 # 之前） */
    .replace(/(^|[^A-Za-z])C#(?=[^#]{0,6}(程式|語言|\.NET))/g, '$1C sharp').replace(/(程式語言|程式) ?C#/g, '$1 C sharp').replace(/(^|[^A-Za-z#])([A-G])[#♯](?![A-Za-z#])/g, '$1升 $2').replace(/(^|[^A-Za-z])([A-G])♭/g, '$1降 $2')
    /* 日期 */
    .replace(/(^|\D)((?:19|20)\d\d)([/-])(\d{1,2})\3(\d{1,2})(?!\d)/g, '$1$2 年 $4 月 $5 日').replace(/(^|[^\d/])(1[0-2]|[1-9])\/(3[01]|[12]\d|[1-9])(?= ?(是[^，。]{0,3}節|那天|當天|（[一二三四五六日]）|\([一二三四五六日]\)))/g, '$1$2 月 $3 日')
    /* 九位數以上 */
    .replace(/(^|[^\d,.])(\d{1,3}(?:,\d{3}){2,3}|[1-9]\d{4,7}0{4})(?![\d,]|\.\d)/g, (m, a, n) => { const d = n.replace(/,/g, ''); if (d.length < 9) return m; const lo = d.slice(-8).replace(/^0+/, ''); return a + d.slice(0, -8) + '億' + (lo ? (lo.length < 8 ? '零' : '') + lo : ''); })
    /* 帶分數、分數字元、1e-3、2x3 矩陣、1 : 2 */
    .replace(/(\d)([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, (m, a, f) => a + ' 又 ' + PZ_FR[f]).replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, f => PZ_FR[f] + ' ').replace(/(\d)[eE]([+-]?\d{1,3})(?![\dA-Za-z])/g, (m, a, e) => a + '×10^' + e.replace('+', '')).replace(/(^|[^\d.])(\d+) ?x ?(\d+)(?![\dA-Za-z])/g, (m, a, x, y) => x === '0' ? m : a + x + '×' + y).replace(/(\d)\s+:\s+(?=\d)/g, '$1:')
    /* 同位素、立方根 */
    .replace(/(^|[^A-Za-z0-9)\]）⁰¹²³⁴⁵⁶⁷⁸⁹₀-₉])([⁰¹²³⁴⁵⁶⁷⁸⁹]{1,3})[₀-₉]{0,3}([A-Z][a-z]?)(?![A-Za-z])/g, (m, a, n, e) => PZ_EL[e] ? a + PZ_EL[e] + (n.length > 2 ? Array.from(pzSD(n)).map(c => ZH_DG[+c]).join('') : pzSD(n) + ' ') : m)
    .replace(/(?:³√|∛)\s*(\([^()]+\)|[\w.]+)/g, '$1 的立方根 ').replace(/(?:⁴√|∜)\s*(\([^()]+\)|[\w.]+)/g, '$1 的四次方根 ')
    /* 微分、偏微分、梯度、定積分 */
    .replace(/(?:d|∂)²([a-zA-Z])\s*\/\s*(?:d|∂)([a-z])²/g, (m, y, x) => y + ' 對 ' + x + (m[0] === 'd' ? ' 的二階導數 ' : ' 的二階偏導數 ')).replace(/∂([a-zA-Z])\s*\/\s*∂([a-z])/g, '$1 對 $2 的偏導數 ').replace(/∂\s*\/\s*∂([a-z])/g, '對 $1 偏微分 ').replace(/(^|[^A-Za-z])d\s*\/\s*d([a-z])(?![a-z])/g, '$1對 $2 微分 ').replace(/∇\s*[·⋅]\s*([A-Za-z])/g, '$1 的散度 ').replace(/∇\s*×\s*([A-Za-z])/g, '$1 的旋度 ').replace(/∇²\s*([A-Za-z])/g, '$1 的拉普拉斯 ').replace(/∇\s*([A-Za-z])/g, '$1 的梯度 ').replace(/∇/g, '梯度 ')
    .replace(/∫\s*([₀-₉]+)\s*([⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]+)/g, (m, a, b) => '從 ' + pzSD(a) + ' 到 ' + pzSD(b) + ' 積分 ')
    /* 三角、對數 */
    .replace(/\b(sin|cos|tan)\s*(?:⁻¹|\^\{?-1\}?)/g, 'arc$1 ').replace(/\b(sin|cos|tan|sec|csc|cot)\s*\^\s*\{?2\}?/g, '$1²').replace(/\blog_\{?(\d{1,2})\}?/g, (m, n) => 'log' + Array.from(n, c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('')).replace(/\blim\s+([a-z])\s*→/g, '極限 $1 趨近 ')
    /* 複合單位：kJ/mol 念「千焦耳每莫耳」。沒有數字時，至少要有一個兩個字母以上的單位才算（m/V 是變數） */
    .replace(PZ_RE, (m, a, n, d) => { if (!d && !/[·⋅]/.test(n)) return m; const x = n + d, num = /[\d⁰¹²³⁴⁵⁶⁷⁸⁹] ?$/.test(a); if (/^(m\/s(²|\^2)?|km\/h|rad\/s)$/.test(x) && num) return m;
      if (!num && !/(^|[/·⋅(])(cm|mm|km|kg|mol|min|kJ|mL|Pa|rad)/.test(x)) return m; if (num && !/ $/.test(a) && /^[A-Za-z]([·⋅/][A-Za-z])+$/.test(x) && !/^(V\/m|N\/C|N\/m|J\/s|C\/s|J\/K|W\/m)$/.test(x)) return m; if (!d && !/^(N[·⋅]m|J[·⋅]s|A[·⋅]s|C[·⋅]m|V[·⋅]A|A[·⋅]h|W[·⋅]h|V[·⋅]s|T[·⋅]m.?)$/.test(x) && !/(kg|cm|mm|km|mol|min|Pa|kJ)/.test(x)) return m;
      return a + pzMul(n) + (d.match(/\/(\([^()]*\)|[^/]+)/g) || []).map(q => '每' + q.slice(1).replace(/[()]/g, '').split(/[·⋅]/).map(pzOne).join('每')).join('') + ' '; })
    .replace(/(\d+(?:\.\d+)?) ?°F/g, '華氏 $1 度').replace(/(\d) ?atm\b/g, '$1 大氣壓').replace(/(\d) ?kcal\b/g, '$1 大卡').replace(/(\d) ?cal\b/g, '$1 卡').replace(/(\d) ?kWh\b/g, '$1 千瓦小時').replace(/(\d) ?mmHg\b/g, '$1 毫米汞柱')
    /* 階乘、次方的範圍：(x+1)² 要聽得出整個括號一起平方；−3² 是先平方再加負號 */
    .replace(/(^|[^A-Za-z])([a-z])!(?![=A-Za-z])/g, '$1$2 階乘').replace(/(\([a-z] ?[-−+] ?\d\))!/g, '$1 階乘').replace(/\(([^()\u3400-\u9fff]{2,30})\)(?=\s*(?:[²³⁴⁵⁶⁷⁸⁹ⁿ]|\^))/g, '($1 括號)').replace(/(^|[=(+，：:]\s*)[-−]\s*(\d+(?:\.\d+)?|[a-z])(?=[²³])/g, '$1負的 $2')
    /* 化學：反應箭頭念「生成」，H₁₂ 念「H 十二」 */
    .replace(/([A-Za-z₀-₉)⁺⁻\d]|\([a-z]{1,2}\))\s*(?:→|⟶)\s*(?=\d*\s*[A-Z])/g, (m, a) => ch ? a + ' 生成 ' : m).replace(/([A-Z][a-z]?)([₁-₉][₀-₉])(?=[A-Z(]|\b|$)/g, (m, e, n) => ch ? e + zhInt(pzSD(n)) : m)
    .replace(/([A-Za-z])\u0305/g, '$1 bar ').replace(/([A-Z])['′](?=[A-Z])/g, '$1 prime ').replace(/([a-z]) ?- ?([a-z])(?=\s*[=)+])/g, (m, a, b) => a + ' 減 ' + b).replace(/([=(+]\s*[a-z]) ?- ?([a-z])(?![a-z])/g, '$1 減 $2')
    .replace(/≡(?=[^，。]{0,12}mod)/g, ' 同餘於 ').replace(/≡/g, ' 恆等於 ').replace(/([²³⁴⁵⁶⁷⁸⁹ⁿ₀-₉)])\s*\/\s*(?=[A-Za-z0-9(√πθ])/g, '$1 除以 ').replace(/0⁺/g, '0 的右邊').replace(/0⁻(?![⁰¹²³⁴⁵⁶⁷⁸⁹])/g, '0 的左邊');
  t = t.replace(/(^|[^\d.,^A-Za-z)])2 ?(?=(?:毫|千|微|奈|百萬)?(?:公|升|米|莫耳|焦耳|牛頓|伏特|安培|瓦特|庫侖|帕|弧度|特斯拉|大氣壓|大卡|卡(?!\S)))/g, '$1兩');
  return t.replace(/[∧∨¬∀∃∉⊂⊆⊃⊇∅∮∴∵∝≅⇔↔⊕∘△⇌⟶ᵀ]/g, c => PZ_SY[c]).replace(/[ₙᵢⱼₖₘₜₓₐₑₚₛₒᵣ₊₋]/g, c => PZ_SB[c]); }
