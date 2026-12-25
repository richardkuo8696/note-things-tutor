// 老師念稿：畫面上的式子、單位、符號，念出來意思要一樣。純文字檢查，不開瀏覽器、不用金鑰。
// node mixa/test/say.js ；看某一句怎麼念：node mixa/test/say.js "P(A|B) = 0.5"
const fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '..', '..') + '/'; global.window = { __vlab: true };
const B = fs.readFileSync(R + 'beta/bridge.js', 'utf8').split('\n'), get = n => { const i = B.findIndex(l => l.startsWith('const ' + n + ' = ')); let j = i, s = B[i]; for (;;) { try { new Function(s); return s; } catch (e) { if (++j > i + 60) throw Error('找不到 ' + n); s += '\n' + B[j]; } } };
const C = fs.readFileSync(R + 'cine/cine-speak.js', 'utf8').replace(/^export /mg, '');
const f = (0, eval)(`(()=>{const LS={get:(k,d)=>d},VAR=()=>false,ALIAS=()=>[],T2S=new Map();${C};${['LTX', 'STAGE_RE', 'META_RE', 'WAIT_RE', 'TOOL_RE', 'texSay', 'speakable'].map(get).join('\n')};return speakable})()`);
if (process.argv[2]) { console.log(f(process.argv[2])); process.exit(); }
/* [原文, 念法]（比對時不管空白） */
const Q = [
  ['P(A|B) = 0.5', 'P(A給定B)等於零點五'], ['P(A∩B)', 'P(A交集B)'], ['p ∧ q', 'p而且q'], ['p ∨ q', 'p或q'], ['¬p', '非p'], ['∀x ∃y', '對所有x存在y'], ['x ∉ A', 'x不屬於A'], ['A ⊆ B', 'A包含於B'], ['{x | x > 0}', '所有的x，滿足x大於零'], ['|x − 2| < 3', 'x減二的絕對值小於三'],
  ['C# 和 D♭', '升C和降D'], ['我們用 C# 語言', '我們用C sharp語言'], ['½ 杯', '二分之一杯'], ['1½', '一又二分之一'], ['s = v₀t + ½at²', 's等於v零t加二分之一AT的平方'], ['½mv²', '二分之一MV的平方'],
  ['∫₀¹ x² dx', '從零到一積分x的平方DX'], ['$\\int_0^1 x^2 dx$', '從零到一積分x的平方DX'], ['d²y/dx²', 'y對x的二階導數'], ['$\\frac{dy}{dx}$', 'dydx'], ['$\\frac{\\partial f}{\\partial x}$', 'f對x的偏導數'], ['$\\frac{d}{dx}$ x²', '對x微分x的平方'], ['∇·E', 'E的散度'], ['∇×B', 'B的旋度'],
  ['$A \\cup B$', 'A聯集B'], ['$x \\in A$', 'x屬於A'], ['$\\frac{1}{2}$', '二分之一'], ['$\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}$', '一，二，三，四'],
  ['¹⁴C 的半衰期', '碳十四的半衰期'], ['²³⁵U', '鈾二三五'], ['C₆H₁₂O₆', 'C六H十二O六'], ['2H₂ + O₂ → 2H₂O', '二H二加O二生成二H二O'], ['DNA → RNA', 'DNA到RNA'], ['Ca²⁺', 'Ca二正'], ['∛27', '二十七的立方根'],
  ['8.314 J/(mol·K)', '八點三一四焦耳每莫耳每K'], ['1.2 kJ/mol', '一點二K焦耳每莫耳'], ['水的密度是 1 g/cm³', '水的密度是一公克每立方公分'], ['9.8 m/s²', '九點八公尺每平方秒'], ['72 km/h', '七十二公里每小時'], ['100 V/m', '一百伏特每公尺'], ['5 N·m', '五牛頓公尺'], ['10 mL/min', '十毫升每分鐘'], ['2 mol/L', '兩莫耳每公升'], ['2 atm', '兩大氣壓'], ['98.6°F', '華氏九十八點六度'], ['ρ = m/V', 'rho等於m除以V'], ['10 N/2 kg', '十牛頓除以兩公斤'],
  ['-3²', '負的三的平方'], ['(-3)²', '(負三括號)的平方'], ['(x+1)²', '(x加一括號)的平方'], ['x+1²', 'x加一的平方'], ['f(x)²', 'f(x)的平方'], ['x^2 + 3x - 4 = 0', 'x的平方加三x減四等於零'], ['v²/r', 'v的平方除以r'], ['1e-3', '一乘十的負三次方'], ['sin⁻¹x', 'arcsinex'], ['log_2 8', 'log以二為底八'], ['5! = 120', '五階乘等於一百二十'], ['n!', 'n階乘'],
  ['2x3 矩陣', '二乘三矩陣'], ['2x + 3', '二x加三'], ['0x1F', '零x一F'], ['1 : 2', '一比二'], ['12/25 是聖誕節', '十二月二十五日是聖誕節'], ['1/2 加 1/3', '二分之一加三分之一'], ['2023/12/25', '二零二三年十二月二十五日'], ['300,000,000 公尺', '三億公尺'], ['123,456,789', '一億兩千三百四十五萬六千七百八十九'], ['電話 0912345678', '電話零九一二三四五六七八'],
  ['x == 3 && y != 4', 'x等於三而且y不等於四'], ['a || b', 'A或者b'], ['i++', 'I加加'], ["A'B + C", 'AprimeB加C'],
  /* 12/25 Richard：希臘字母、英文字一定要念對（送英文名稱，不送中文諧音） */
  ['Epsilon 是 ε', 'Epsilon是epsilon'], ['α、β、γ、δ、ζ、η、θ、ι、κ、λ', 'alpha、beta、gamma、delta、zeta、eta、theta、iota、kappa、lambda'], ['μ、ν、ξ、ο、π、ρ、σ、τ、υ、φ、χ、ψ、ω', 'mew、new、ksai、omicron、派、rho、sigma、tau、upsilon、phi、kai、psi、omega'],
  ['Γ、Δ、Θ、Λ、Ξ、Π、Σ、Φ、Ψ、Ω、ϵ、ϕ、ϑ、ς', 'gamma、delta、theta、lambda、ksai、派、sigma、phi、psi、omega、epsilon、phi、theta、sigma'], ['$\\forall \\varepsilon > 0$', '對所有epsilon大於零'], ['$\\Gamma + \\upsilon$', 'gamma加upsilon'],
  ['|aₙ − L| < ε', 'An減L的絕對值小於epsilon'], ['0 < |x − a| < δ', '零小於x減A的絕對值小於delta'], ['5 μF 和 10 Ω', '五micro法拉和十歐姆'], ['sin θ 和 ln x', 'sinetheta和LNx'], ['F = ma', 'F等於MA'], ['f(x) = ax + b', 'f(x)等於AX加b'],
  ['V_CE、V_BE、h_FE、V_th、V_out、Vcc', 'VCE、VBE、hFE、VTH、Vout、VCC'], ['BJT、MOSFET、CMOS、PID、RC', 'BJT、mosfet、Cmos、PID、RC'], ['增益是 20 dB，用 dB 表示', '增益是二十分貝，用DB表示'], ['pH 值、pn 接面', 'PH值、PN接面'], ['I have a pen.', 'I have a pen.'], ['alphabet 和 Betamax', 'alphabet和Betamax'],
  /* 平常的話不可以被動到 */
  ['你看，這顆球越掉越快。', '你看，這顆球越掉越快。'], ['TCP/IP 和 I/O', 'TCPIP和IO'], ['他/她', '他/她'], ['A-B-O 血型', 'A-B-O血型'], ['Hello! How are you?', 'Hello! How are you?'], ['x-y 平面', 'x-y平面'], ['第 3-5 頁', '第三到五頁'], ['（上面這條）很重要', '（上面這條）很重要'], ['每分鐘 60 下', '每分鐘六十下'], ['It’s a well-known fact.', 'It’s a well-known fact.']
];
let bad = 0; const z = s => s.replace(/\s/g, ''); for (const [a, b] of Q) { const r = f(a); if (z(r) !== z(b)) { bad++; console.log('不對', a, '\n   念成', r, '\n   應該', b); } }
console.log(`say：${Q.length - bad}/${Q.length} 通過`); process.exit(bad ? 1 : 0);
