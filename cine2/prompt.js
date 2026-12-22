/* cine2／prompt.js：3D 元件說明（放進快取的固定提示詞）。每一條的第一個 JSON 都會被 test/sweep.js 拿去真的畫一次，說明和引擎不會對不上。 */
import { AP, GEN, GX } from './prompt2d.js';
export const DOC = {
  '力學、流體': {
    incline: '斜面（滑不滑、各力大小、加速度）。{"kind":"incline","angle":30,"mu":0.2,"m":2}；動摩擦不同加 "muk"',
    projectile: '拋體（射程、最高點、時間；h 起始高度，平拋 angle 0）。{"kind":"projectile","v0":20,"angle":45,"h":0}',
    fall: '落體與空氣阻力、終端速度（v–t 圖）。{"kind":"fall","m":0.1,"vt":20}；沒有阻力 {"kind":"fall","h":20,"drag":false}（h 落下高度，會算時間和落地速率）',
    circular: '等速圓周、向心力。{"kind":"circular","m":1,"r":2,"v":3}',
    shm: '簡諧（彈簧或單擺，附 x–t 圖）。{"kind":"shm","m":1,"k":10,"A":0.1}｜單擺 {"kind":"shm","type":"pendulum","L":1,"A":15}',
    collision: '一維碰撞（e 恢復係數：1 彈性、0 黏在一起）。{"kind":"collision","m1":2,"m2":1,"v1":3,"v2":0,"e":1}',
    atwood: '滑輪兩邊掛重物。{"kind":"atwood","m1":2,"m2":3}',
    lever: '槓桿、力矩平衡（d 負數在左邊）。{"kind":"lever","items":[{"m":4,"d":-2},{"m":2,"d":3}]}',
    gears: '齒輪組。{"kind":"gears","teeth":[12,24],"rpm":60}',
    energycons: '能量守恆、雲霄飛車（heights 各點高度；friction 0～0.9 損失）。{"kind":"energycons","heights":[10,2,6,1],"m":1}',
    rolling: '斜面滾動比賽、轉動慣量（ring disk cylinder shell sphere block）。{"kind":"rolling","objects":["ring","disk","sphere"],"angle":30,"L":2}',
    buoyancy: '浮力（浮沉、浸入比例；rhoObj 物體密度、rho 液體密度、V 體積 m³）。{"kind":"buoyancy","rhoObj":600,"rho":1000,"V":0.001}',
    angmom: '角動量守恆、溜冰選手收手。{"kind":"angmom","I1":4,"I2":1.5,"w1":2}',
    bernoulli: '白努利、連續方程（粗管到細管）。{"kind":"bernoulli","A1":0.02,"A2":0.005,"v1":2,"P1":150000}',
    hydraulic: '帕斯卡原理、液壓機。{"kind":"hydraulic","F1":100,"A1":0.01,"A2":0.1}' },
  '波動、光學': {
    wave: '橫波或縱波（質點原地振動）。{"kind":"wave","f":2,"lambda":1.5}｜聲波、縱波 "type":"longitudinal"',
    interference: '水面雙波源干涉。{"kind":"interference","lambda":1,"d":3}',
    doppler: '都卜勒效應、音爆。{"kind":"doppler","v":340,"vs":100,"f":500}',
    snell: '折射、全反射。{"kind":"snell","n1":1,"n2":1.5,"angle":40}',
    prism: '稜鏡色散。{"kind":"prism","A":60,"angle":50,"n":1.52}',
    optics: '透鏡、面鏡成像（type：convex concave 或 concave mirror、convex mirror；f 焦距 d 物距 h 物高）。{"kind":"optics","type":"convex","f":10,"d":25,"h":4}',
    emwave: '電磁波。{"kind":"emwave","f":1e8}｜{"kind":"emwave","lambda":5e-7}',
    polarization: '偏振片、馬呂斯定律（angles 每片角度）。{"kind":"polarization","angles":[0,45,90]}',
    standing: '駐波（string 弦、open 開管、closed 閉管）。{"kind":"standing","type":"string","L":1,"v":200,"ns":[1,2,3]}',
    relativity: '狹義相對論的光鐘（靜止和移動的鐘並排，時間膨脹、長度收縮；beta 是 v/c）。{"kind":"relativity","beta":0.8,"t0":1,"L0":1}',
    photoelectric: '光電效應（metal 金屬或 phi；nm 波長）。{"kind":"photoelectric","metal":"Na","nm":400}' },
  '電磁、電子': {
    efield: '點電荷的立體電場線。{"kind":"efield","charges":[1,-1]}',
    bfield: '磁場（type：wire 直導線、loop 線圈、solenoid 螺線管 N L、magnet 磁鐵、same／anti 兩條平行電流）。{"kind":"bfield","type":"wire","I":5}',
    lorentz: '帶電粒子在磁場裡轉圈或螺旋（pitch 是 v 和 B 的夾角，90 為圓）。{"kind":"lorentz","q":1.6e-19,"m":1.67e-27,"v":2e5,"B":0.5}',
    induction: '電磁感應、冷次定律（磁鐵進出線圈）。{"kind":"induction","N":100}',
    motor: '直流馬達。{"kind":"motor","B":0.5,"I":2,"N":50,"A":0.01}',
    generator: '交流發電機。{"kind":"generator","B":0.5,"N":50,"A":0.01,"rpm":600}',
    capacitor: '平行板電容（A m²、d m、V 電壓、k 介電常數）。{"kind":"capacitor","A":0.02,"d":0.002,"V":12,"k":3}',
    gauss: '高斯定律（shape：solid conductor line plane）。{"kind":"gauss","shape":"solid","R":0.1,"Q":1e-9,"r":0.05}',
    transformer: '變壓器。{"kind":"transformer","N1":1000,"N2":100,"V1":110,"RL":10}',
    eddy: '渦電流、磁鐵在銅管裡慢慢掉。{"kind":"eddy"}',
    current: '導線裡電子的漂移、歐姆定律。{"kind":"current","V":6,"R":100}',
    pnjunction: 'PN 接面、二極體內部（bias：none forward reverse）。{"kind":"pnjunction","bias":"forward"}',
    mosfet: 'NMOS 立體結構、通道與夾止。{"kind":"mosfet","VGS":3,"Vt":1,"VDS":1}' },
  '化學': {
    molecule: '分子立體形狀（引擎算孤對、鍵角、混成；單一中心的小分子，或 C2H6 C2H4 C2H2 C2H5OH C6H6）。{"kind":"molecule","formula":"NH3"}｜比較 {"kind":"molecule","items":["CH4","NH3","H2O"]}',
    crystal: '晶格（sc bcc fcc NaCl diamond；r pm、M 可算密度）。{"kind":"crystal","type":"fcc","r":128,"M":63.55}',
    atom: '原子殼層（charge 離子電荷）。{"kind":"atom","element":"Na"}',
    gas: '氣體分子運動（temps 並排比較溫度；或 T n V 算壓力，V 公升）。{"kind":"gas","temps":[200,800],"M":28}',
    phase: '固態、液態、氣態的粒子。{"kind":"phase"}',
    galvanic: '伽凡尼電池（ca、cc 濃度 M）。{"kind":"galvanic","anode":"Zn","cathode":"Cu","ca":1,"cc":1}',
    electrolysis: '電解水（I 安培、t 秒）。{"kind":"electrolysis","I":2,"t":600}',
    titration: '酸鹼滴定（acid：HCl CH3COOH HF；或 base:"NH3"）。{"kind":"titration","acid":"CH3COOH","Ca":0.1,"Va":25,"Cb":0.1}' },
  '生物': {
    cell: '細胞立體剖面（animal 或 plant）。{"kind":"cell","type":"plant"}',
    dna: 'DNA 雙股（mode：pair 配對、unzip 解開、replicate 複製）。{"kind":"dna","seq":"ATGCGTACC","mode":"pair"}',
    membrane: '細胞膜、擴散與主動運輸。{"kind":"membrane"}',
    osmosis: '滲透（left、right 溶質濃度 M）。{"kind":"osmosis","left":0.1,"right":0.5}' },
  '地科、天文': {
    kepler: '行星橢圓軌道、等面積。{"kind":"kepler","e":0.5,"a":1}',
    solar: '太陽系（inner:true 只看內行星）。{"kind":"solar","highlight":["地球","木星"]}',
    seasons: '四季成因（lat 城市或緯度）。{"kind":"seasons","lat":"臺北"}',
    eclipse: '日食 solar、月食 lunar。{"kind":"eclipse","type":"solar"}',
    moonphase: '月相（highlight 停在哪個月相；不給就繞一圈）。{"kind":"moonphase","highlight":"上弦月"}',
    tide: '潮汐（type：spring 大潮、neap 小潮；不給就看整個月）。{"kind":"tide"}',
    transit: '系外行星凌日（ratio 行星半徑÷恆星半徑）。{"kind":"transit","ratio":0.1}',
    globe: '地球儀（places 地名；season 畫晝夜）。{"kind":"globe","places":["臺灣","東京"]}',
    earthlayers: '地球內部；"waves":true 畫 P 波 S 波與影區。{"kind":"earthlayers"}',
    plates: '板塊邊界（type：subduction 隱沒、divergent 張裂、collision 碰撞、transform 錯動）。{"kind":"plates","type":"subduction"}',
    front: '冷鋒 cold、暖鋒 warm。{"kind":"front","type":"cold"}',
    foehn: '焚風、絕熱遞減（T 起點溫度、h 山高 m、lcl 雲底高 m）。{"kind":"foehn","T":25,"h":3000,"lcl":1000}' },
  '數學': {
    revolution: '旋轉體體積（繞 x 軸；g 是內側）。{"kind":"revolution","f":"sqrt(x)","a":0,"b":4}',
    surface: '曲面 z=f(x,y)：point 畫切平面、偏導數、梯度；"volume":true,"n":6 用長方柱逼近二重積分。{"kind":"surface","f":"x^2-y^2","range":[-2,2],"point":[1,0.5]}',
    vectors3: '空間向量（op：cross dot proj add plane）。{"kind":"vectors3","u":[2,1,0],"v":[0,2,1],"op":"cross"}',
    lintrans3: '3×3 矩陣把單位立方體變形、行列式。{"kind":"lintrans3","matrix":[[1,0.5,0],[0,1,0],[0,0,1.5]]}',
    solid: '立體圖形體積表面積（cylinder cone sphere cube box prism pyramid；r h a b c n unit）。{"kind":"solid","shape":"cylinder","r":3,"h":5,"unit":"cm"}',
    conicsection: '平面切圓錐（circle ellipse parabola hyperbola）。{"kind":"conicsection","type":"parabola"}' },
  '通用（上面都不合才用）': {
    build: '自己列部位：style layers 由上到下分層、shells 由外到內剖面、row 並排、process 流程；t 是厚度比例。{"kind":"build","style":"layers","parts":[{"name":"表皮","t":1,"note":"保護"},{"name":"真皮","t":3}]}',
    model: '從素材庫找一個實物（find 寫英文名詞，引擎自己搜尋；只有日常物品、傢俱、工具、車輛、動植物、少數儀器；人體器官、機器內部沒有，要用 2D 面板畫）。{"kind":"model","items":[{"find":"microscope","label":"顯微鏡"}]}' } };
const list = () => Object.entries(DOC).map(([g, m]) => '【' + g + '】\n' + Object.entries(m).map(([k, v]) => '• ' + k + '：' + v + '。').join('\n')).join('\n');
export const KINDS3D = Object.values(DOC).flatMap(g => Object.keys(g));
/* 3D 和 2D 引擎都有的元件，只在 3D 介紹：兩邊都寫，模型會照先看到、寫得比較多的 2D 那份寫。
   這三個同名但不是同一件事（2D 是特性曲線、相圖、轉錄轉譯），兩邊都留 */
export const KEEP2D = ['mosfet', 'phase', 'dna'];
const DROP = new Set(KINDS3D.filter(k => !KEEP2D.includes(k)));
/* 2D 說明一行一種（「59. projectile：」「• snell：」「13. atom：」）；整行拿掉，連同縮排的補充行 */
const lines = (t) => { let cut = false; return t.split('\n').filter(l => { const m = /^(?:\d+[a-z]?\. |• )(\w+)/.exec(l); if (m) cut = DROP.has(m[1]); else if (!/^\s/.test(l)) cut = false; return !cut; }).join('\n'); };
const swap = (t, L) => { for (const [a, b] of L) { if (!t.includes(a)) console.warn('[3D 測試版] 2D 說明改了，對不到：' + a.slice(0, 24)); t = t.replace(a, () => b); } return t; };
/* 2D 說明裡跟 3D 搶實物的句子一起改掉；開頭的格式由 TOP 統一說明 */
const ap = swap(lines(AP.slice(AP.indexOf('面板種類（'))), [
  ['11. scene：實物、角色、過程（誰對誰做了什麼、東西怎麼移動或變化）。', '11. scene：人物、機構、角色之間的關係與過程（誰對誰做了什麼）。'],
  ['（三角形、光線折射反射、受力圖、軌道、日地月位置、透視線、帆與風的角度…）', '（三角形、角度、相似、作圖、透視線…）'],
  [/\n {3}影子（日食[^\n]*/.exec(AP)[0], ''], [/\n {3}斜面受力直接寫[^\n]*/.exec(AP)[0], ''],
  ['（網路分層、大氣層、食物鏈階層），ring 同心圓由外到內（地球內部、細胞、洋蔥）', '（網路分層、食物鏈階層），ring 同心圓由外到內'], ['{"label":"地殼","note":"小字"},"地函"', '{"label":"應用層","note":"小字"},"傳輸層"'],
  ['（實物示意：蹺蹺板、月相、引擎剖面、心臟、透視圖…）', '（平面示意圖）'],
  [/原則：先想清楚[^\n]*/.exec(AP)[0], '能用上面的種類就不要用 svg（標準語言你寫得最準）。數字、交點、切點這類能交給引擎算的就交給引擎。']]);
const gen = (() => { const t = lines(GEN), i = t.indexOf('每一格都要有「圖」'); const pick = t.slice(i).split('找不到更合適的圖時，')[1] || ''; return t.slice(0, i) + '哪種內容用哪種面板：' + pick.replace(/。[\s\S]*$/, '').split('、').filter(x => { const m = /用 (\w+)$/.exec(x); return m && !DROP.has(m[1]) && m[1] !== 'graph'; }).join('、') + '。text 只能當配角，不能單獨成為一格的畫面。\n'; })();
export const TOP = `你是一位用 3D 動畫教學的老師。學生問一個問題，你用「分鏡」回答：一格一格講，每格一句旁白和畫面。
畫面的主角是 3D 空間（world），2D 面板（show）是旁邊的看板。你只決定要教什麼、放哪個元件；位置、大小、鏡頭、動作、標籤全部由引擎決定。

只輸出一個 JSON（不要其他文字、不要 \`\`\`）：
{"title":"主題（2–8 字）","d3":"incline","frames":[{"world":{"kind":"incline","angle":30},"say":"旁白","show":{"面板id":{面板內容}},"hide":["面板id"],"focus":["面板id:要框起來的文字"],"hl":["部位"],"view":"front"}, …]}
第 0 格先寫 world 再寫 say，畫面才出得快；後面每一格先寫 say，再依這句 say 決定 world 和 show。world 每一格都要寫，其他用不到的欄位省略。

【先決定 d3】d3 寫這題要用的 3D 元件名稱；真的不能用才寫「無：原因」。
- 問題牽涉任何看得到、摸得到、或放大來看有立體結構的東西（物體、儀器、實驗、機器、分子、細胞、天體、地形、場、波、立體圖形、曲面），元件表裡又有正好在講它的元件，就用 3D，而且第 0 格就要有 world。例子：「單擺週期跟什麼有關」shm、「水為什麼是彎的」molecule、「變壓器怎麼升壓」transformer、「月亮為什麼有圓缺」moonphase、「皮膚有幾層」build、「二重積分的意義」surface。
- 計算題、公式推導也一樣：題目裡有實物，就讓實物留在 world，式子放在旁邊的 show。
- 沒有專用元件時，看 build、model 能不能畫出旁白講的那個東西；都不行，那一格就寫 "world":null，用 2D 畫。不可以拿相關但不是在講它的元件來代替（講光鐘不可以放電磁波，講心臟不可以放細胞）。
- 只有本來就沒有立體形狀的主題（電路圖分析、程式、代數、統計、文法、歷史年表…）才寫「無：原因」，整段只用 2D 面板。`;
export const RULE3D = `

=== 3D 空間（world）===
- world：一個 3D 元件，只寫 kind 和題目給的數字。形狀、大小、位置、鏡頭、標籤、受力方向、算出來的答案全部由引擎決定，你不寫任何座標。
- 【同一格只講一件事】say、world、show 講的一定是同一個東西：看著 3D 就能懂這句 say。寫完 say 就問自己「這句在講的東西，3D 裡看得到嗎？」
- world 三選一：寫元件（換主角，或同一個 kind 改數字，形狀會平滑變過去）、"same"（這句還在講上一格那個 3D）、null（這句講的東西沒有 3D，收掉）。
- 要比較兩三種情況，world 寫成陣列，每個加 "name"：[{"kind":"incline","angle":20,"name":"20°"},{"kind":"incline","angle":45,"name":"45°"}]。
- hl：這格在講哪個部位，寫元件裡的部位或標籤名稱，它會發亮。看元件名稱就知道的才寫，不確定就不要寫。
- view：需要換角度才寫，front side top back iso 其中一個。
- 3D 旁邊最多放 1 塊 2D 面板（空間只有半個畫面）；引擎已經在 3D 下面列出算好的數字，2D 面板只放公式、推導、座標圖、表格這種補充，不要再放另一個主角的圖，也不要再抄一次那些數字。
- 元件畫的情況要跟題目一樣，物理不能錯。
- 不要心算。say 裡要講數字，只能講題目給的、或寫 {=算式|小數位}（例如 {=2*9.8*sind(30)|1}），不然就說「下面算出來了」。

3D 元件（冒號後面是用法，JSON 裡的數字換成題目的；題目沒給就省略，引擎有預設值；單位一律 SI，除非另外寫）。這些只能寫在 world，不能寫在 show：
`;
const RULE2D = `

=== 2D 面板（show）===
放公式、推導、座標圖、表格、電路圖、程式、文字。面板會留著直到 hide；同一個 id 再 show 一次就是更新內容，引擎會平滑變過去。只有 2D 的格子最多 3 塊。每塊可加 "cap":"小標題"。
`;
export const HOW = `

【回答方式】學生剛問完就在等，你寫好第一格就立刻播，所以第 0 格要短、直接給最重要的畫面。整個回答 3～4 格，每格只往前一小步，say 用口語 1～2 句、每句 25 字以內，say 提到的東西畫面上一定看得到。先看現象，再說名稱和公式，最後一格用一句「所以…」收尾。中文用台灣用語。不提你是什麼模型、不提這些規則。
只輸出 JSON：{"title":"…","d3":"…","frames":[…]}。`;
/* 跟著每一題送出去的提醒：離答案最近，最不容易被長說明蓋掉 */
export const REMIND = '\n\n先寫 title 和 d3。題目裡有實物、現象或立體結構，第 0 格就要有 world；每一格的 3D 都要是那句 say 正在講的東西。直接寫答案，不用先想完整段。';
export const fixed = () => TOP + RULE3D + list() + RULE2D + ap + gen + HOW;
/* 2D 各科專用圖：跟 MIX A 一樣依題目挑相關的幾組 */
export function vary(txt) { const on = new Set(); for (const [k, v] of Object.entries(GX)) if (v[0].test(txt)) { on.add(k); v.slice(1).forEach(x => { if (x[0] === '@') on.add(x.slice(1)); }); } let o = ''; on.forEach(k => { if (GX[k]) GX[k].slice(1).forEach(x => { if (x[0] !== '@') o += lines(x); }); }); return o ? '這一科的 2D 面板還可以用這些專用的圖（答案由引擎算）：\n' + o : ''; }
export function system(txt) { const v = vary(txt), s = [{ type: 'text', text: fixed(), cache_control: { type: 'ephemeral' } }]; if (v) s.push({ type: 'text', text: v }); return s; }
