/* 念稿前處理：把旁白裡的數字、單位、符號、希臘字母改成中文念法，念稿模型才不會亂念或念成英文。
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
  ['kHz', '千赫'], ['MHz', '百萬赫'], ['GHz', '吉赫'], ['Hz', '赫茲'], ['kΩ', '千歐姆'], ['MΩ', '百萬歐姆'], ['Ω', '歐姆'],
  ['mA', '毫安培'], ['μA', '微安培'], ['mV', '毫伏特'], ['kV', '千伏特'], ['kW', '千瓦'], ['μF', '微法拉'], ['uF', '微法拉'], ['nF', '奈法拉'], ['pF', '皮法拉'],
  ['mH', '毫亨利'], ['μH', '微亨利'], ['nH', '奈亨利'], ['μV', '微伏特'], ['nA', '奈安培'], ['mW', '毫瓦'], ['MW', '百萬瓦'], ['kJ', '千焦耳'], ['kN', '千牛頓'], ['kPa', '千帕'], ['Pa', '帕'], ['mol', '莫耳'], ['eV', '電子伏特'], ['mL', '毫升'], ['dB', '分貝'], ['rpm', '轉每分鐘'], ['Wb', '韋伯'],
  ['μs', '微秒'], ['ns', '奈秒'], ['ps', '皮秒'], ['μm', '微米'], ['nm', '奈米'], ['Ah', '安培小時'], ['kg', '公斤'], ['km', '公里'], ['cm', '公分'], ['mm', '毫米'], ['ms', '毫秒'], ['min', '分鐘'], ['rad', '弧度'], ['°C', '攝氏度'], ['℃', '攝氏度'],
  ['V', '伏特', 1], ['A', '安培', 1], ['W', '瓦特', 1], ['J', '焦耳'], ['N', '牛頓'], ['C', '庫侖'], ['F', '法拉'], ['H', '亨利'],
  ['T', '特斯拉'], ['L', '公升'], ['m', '公尺'], ['s', '秒'], ['g', '公克'], ['h', '小時'], ['°', '度', 1], ['%', '', 1]];
const ZH_GREEK = { α: '阿法', β: '貝塔', γ: '伽瑪', δ: '德爾塔', Δ: '德爾塔', ε: '艾普西隆', θ: '西塔', λ: '蘭姆達', μ: '謬', π: '派', ρ: '肉', σ: '西格瑪', Σ: '西格瑪', τ: '陶', φ: '斐', Φ: '斐', ω: '歐米茄', Ω: '歐姆', η: '伊塔', κ: '卡帕', ν: '紐', ξ: '克西', ψ: '普西', χ: '卡伊', ζ: '截塔' };
const ZH_OPS = { '=': '等於', '≈': '約等於', '≒': '約等於', '≠': '不等於', '≤': '小於等於', '≥': '大於等於', '×': '乘', '·': '乘', '⋅': '乘', '÷': '除以', '±': '正負', '√': '根號', '∫': '積分', '∑': '總和', '∞': '無限大', '∂': '偏', '∠': '角', '⊥': '垂直', '∥': '平行', '→': '到', '⇒': '所以' };
const ZH_SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', 'ⁿ': 'n', '⁻': '負' };
const ZH_SUB = { '₀': '零', '₁': '一', '₂': '二', '₃': '三', '₄': '四', '₅': '五', '₆': '六', '₇': '七', '₈': '八', '₉': '九' };
const zhPow = e => e === '2' ? '的平方' : e === '3' ? '的立方' : '的' + speakZH(e).text + '次方';
const AN = /[A-Za-z0-9)\]）]/;
/* 數字後面接的單位（tight＝不用空白也算） */
function zhUnitAt(after) { for (const [u, zh, tight] of ZH_UNITS) { const mm = new RegExp('^( ?)' + u.replace(/[\^/.]/g, '\\$&') + '(?![A-Za-z])').exec(after);
    if (mm && (mm[1] || tight || u.length > 1)) return { len: mm[0].length, zh, u }; } return null; }
/* 英文拼的希臘字母、ohm：整個字才換（不碰 alphabet、Betamax 之類） */
const ZH_WORDS = { alpha: '阿法', beta: '貝塔', gamma: '伽瑪', delta: '德爾塔', epsilon: '艾普西隆', theta: '西塔', lambda: '蘭姆達', sigma: '西格瑪', tau: '陶', phi: '斐', omega: '歐米茄', ohm: '歐姆', ohms: '歐姆' };
/* 工程寫法的倍數：10k、4.7K、2.2M（後面不是字母才算） */
const ZH_MULT = { k: 3, K: 3, M: 6 };
function zhScaled(ip, fp, e) { const d = (ip + (fp || '')).replace(/^0+(?=\d)/, ''), pt = ip.length + e; let I, F;
  if (d.length <= pt) { I = d + '0'.repeat(pt - d.length); F = ''; } else { I = d.slice(0, pt); F = d.slice(pt).replace(/0+$/, ''); }
  I = I.replace(/^0+(?=\d)/, '') || '0'; return zhNum(I, F); }

export function speakZH(src) {
  const s = String(src == null ? '' : src); let out = ''; const map = new Array(s.length + 1);
  const put = (i, len, t) => { for (let k = 0; k < len; k++) map[i + k] = out.length; out += t; };
  let i = 0;
  while (i < s.length) {
    const c = s[i], prev = i ? s[i - 1] : '', rest = s.slice(i);
    let m;
    /* 數字（含小數、年份、百分比、分數、單位） */
    if ((m = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?/.exec(rest))) {
      const all = m[0], ip = m[1].replace(/,/g, ''), fp = m[2]; let j = i + all.length, t;
      if (/^年/.test(s.slice(j)) && ip.length === 4 && !fp) t = zhDigits(ip);
      else if (!fp && (m = /^\/(\d+)(?![\d.])/.exec(s.slice(j)))) { t = zhInt(m[1]) + '分之' + zhInt(ip); j += m[0].length; }
      else t = zhNum(ip, fp);
      if (t === '二' && /^ ?[個次倍種條邊點張顆位項塊根隻件組段步秒分天週周頁題章節圈公千百萬]/.test(s.slice(j))) t = '兩';
      let after = s.slice(j), unit = '', um = zhUnitAt(after);
      if (!um && (m = /^([kKM])(?![A-Za-z])/.exec(after)) && !/年/.test(after[1] || '')) { t = zhScaled(ip, fp, ZH_MULT[m[1]]); j += 1; after = s.slice(j); um = zhUnitAt(after); }
      if (um) { if (um.u === '%') t = '百分之' + t; else if (um.zh === '攝氏度') t = '攝氏' + t + '度'; else unit = um.zh; j += um.len; }
      put(i, j - i, t + unit); i = j; continue; }
    /* 負號／減號：前面是開頭、空白、等號、括號 → 負；兩邊是運算元 → 減；數字-數字 → 到（範圍） */
    if (c === '-' || c === '−' || c === '–') {
      const nx = s[i + 1] || '';
      if (/\d/.test(nx) && (!prev || /[\s=(（，,：:＝]/.test(prev))) { put(i, 1, '負'); i++; continue; }
      if (/\d/.test(prev) && /\d/.test(nx) && c !== '−') { put(i, 1, '到'); i++; continue; }
      if ((AN.test(prev) && /[0-9(]/.test(nx)) || (/\s/.test(prev) && /\s/.test(nx)) || c === '−') { put(i, 1, '減'); i++; continue; }
      put(i, 1, c); i++; continue; }
    if (c === '+' && (AN.test(prev) || /\s/.test(prev)) ) { put(i, 1, '加'); i++; continue; }
    if (c === '*' && AN.test(prev) && AN.test(s[i + 1] || '')) { put(i, 1, '乘'); i++; continue; }
    if ((c === '<' || c === '>') && (AN.test(prev) || prev === ' ') && /[\sA-Za-z0-9(-]/.test(s[i + 1] || '')) {
      if (s[i + 1] === '=') { put(i, 2, c === '<' ? '小於等於' : '大於等於'); i += 2; } else { put(i, 1, c === '<' ? '小於' : '大於'); i++; } continue; }
    if (ZH_OPS[c]) { put(i, 1, ZH_OPS[c]); i++; continue; }
    /* 次方：x²、x^2、x^(n+1) */
    if (ZH_SUP[c]) { let j = i, e = ''; while (j < s.length && ZH_SUP[s[j]]) e += ZH_SUP[s[j++]]; put(i, j - i, zhPow(e)); i = j; continue; }
    if (c === '^' && (m = /^\^(?:\{([^}]{1,8})\}|\(([^)]{1,8})\)|(-?[A-Za-z0-9]+))/.exec(rest))) {
      const e = (m[1] || m[2] || m[3]).replace(/^-/, '負'); let j = i + m[0].length, t = zhPow(e);
      if (/\d/.test(prev)) { const um = zhUnitAt(s.slice(j)); if (um && um.u !== '%' && (um.len > 1 || um.u.length > 1)) { t += um.zh; j += um.len; } }
      put(i, j - i, t); i = j; continue; }
    /* 下標：v₀、x_1 */
    if (ZH_SUB[c]) { let j = i, t = ''; while (j < s.length && ZH_SUB[s[j]]) t += ZH_SUB[s[j++]]; put(i, j - i, t); i = j; continue; }
    if (c === '_' && /[A-Za-z]/.test(prev) && (m = /^_\{?([0-9]{1,3})\}?/.exec(rest))) { put(i, m[0].length, zhDigits(m[1])); i += m[0].length; continue; }
    /* 字母下標：V_CE、h_FE、V_out → 「V CE」連著念，不要念出底線 */
    if (c === '_' && /[A-Za-z0-9α-ωΑ-Ω]/.test(prev) && (m = /^_\{?([A-Za-z]{1,4}[0-9]{0,2})\}?/.exec(rest))) { put(i, m[0].length, ' ' + m[1] + ' '); i += m[0].length; continue; }
    if (c === '_') { put(i, 1, ' '); i++; continue; }
    /* 斜線：t/τ、V/R → 除以（km/h 這類單位前面已經換掉了） */
    if (c === '/' && /[A-Za-z0-9)）α-ωΑ-Ω]/.test(prev) && /[A-Za-z0-9(（α-ωΑ-Ω]/.test(s[i + 1] || '')) { put(i, 1, '除以'); i++; continue; }
    if (/[A-Za-z]/.test(c) && !/[A-Za-z]/.test(prev) && (m = /^([A-Za-z]+)/.exec(rest)) && ZH_WORDS[m[1].toLowerCase()] && (m[1] === m[1].toLowerCase() || m[1][0] === m[1][0].toUpperCase() && m[1].slice(1) === m[1].slice(1).toLowerCase())) {
      put(i, m[1].length, ZH_WORDS[m[1].toLowerCase()]); i += m[1].length; continue; }
    if (ZH_GREEK[c]) { put(i, 1, ZH_GREEK[c]); i++; continue; }
    put(i, 1, c); i++; }
  map[s.length] = out.length;
  return { text: out, map }; }
