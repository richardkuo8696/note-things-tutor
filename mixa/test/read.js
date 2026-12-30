// 破音字：讀音表寫得對不對、不會撞到別的詞、「行」判斷對不對。純文字檢查，不開瀏覽器、不用金鑰。
// node mixa/test/read.js ；看某一句會怎麼送：node mixa/test/read.js "第二行減掉第一行"（第二個參數放科目或前文）
const fs = require('fs'), path = require('path'), R = path.resolve(__dirname, '..', '..') + '/', src = fs.readFileSync(R + 'beta/say-read.js', 'utf8');
const X = (0, eval)(`(()=>{${src};return {SAY_READ,sayReadOk,sayReads,sayHang}})()`);
/* 跟千問一樣的比對：長的先、已經指定過的字不再改 */
const use = (t, more) => { const k = new Array(t.length).fill(''); X.sayReads(more).forEach(o => { const [w, p] = Object.entries(o)[0], s = p.split(' '); for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (![...w].some((_, j) => k[i + j])) s.forEach((x, j) => { k[i + j] = x; }); }); return [...t].map((c, i) => k[i] ? c + k[i] : c).join(''); };
if (process.argv[2]) { console.log(use(X.sayHang(process.argv[2], process.argv[3] || ''))); process.exit(); }
let bad = 0, n = 0; const no = (...a) => { bad++; console.log('不對', ...a); };
for (const [w, p] of Object.entries(X.SAY_READ)) { n++; if (!X.sayReadOk(w, p)) no('讀音表', w, p); }
const line = src.match(/const T = `([^`]*)`/)[1].trim().split(/[;\n]/).map(x => x.trim().split(' ')[0]); line.forEach((w, i) => { if (line.indexOf(w) !== i) no('讀音表重複', w); });
/* 行：[句子, 前文, 要換成航的位置數（用 # 標念ㄏㄤˊ的行）] */
const LA = '線性代數 矩陣';
const H = [['矩陣有三#兩列。', LA], ['第二#減掉第一#。', ''], ['把#換成列，就是轉置。', LA], ['#運算不會改變解。', LA], ['這個矩陣的#列式是二。', ''], ['#向量和#空間。', ''], ['對第一#進行運算。', LA], ['兩條線互相平行。', LA], ['平行四邊形的面積就是#列式。', LA], ['平行列出來。', LA], ['這個方法行不通。', LA], ['這樣不行，換一#試試。', LA], ['行，我們繼續。', ''], ['行嗎？', LA], ['程式執行到第三#。', ''], ['執行這一#程式。', '程式碼'], ['每一#都要加起來。', LA], ['交換兩#，#列式變號。', LA], ['行星繞太陽運行。', ''], ['第一#星號。', '程式碼'], ['一行人往前走。', ''], ['統一行動。', ''], ['採取同一行動。', ''], ['知行合一。', ''], ['五行相生相剋。', ''], ['第五#全部是零。', LA], ['左邊的列乘上右邊的#。', LA], ['有幾#就有幾個向量。', LA], ['琵琶行是白居易寫的。', ''], ['行行重行行，與君生別離。', ''], ['一#白鷺上青天。', ''], ['銀#的利率。', ''], ['#業的平均。', ''], ['只要它可逆就行。', LA], ['可行解的區域。', LA], ['#的個數等於列的個數。', LA], ['把 A 的#寫成列。', LA], ['三人行，必有我師焉。', ''], ['三行程式', '', 1], ['換#。', ''], ['航行的方向。', ''], ['進行列運算。', LA], ['這一#進行兩次。', LA], ['主元所在的#。', LA], ['旅行的行程。', ''], ['央#升息。', ''], ['中央行政機關。', ''], ['安排行程。', ''], ['他排#老二。', ''], ['走進車#，看到新車。', ''], ['火車行駛中。', ''], ['改#。', ''], ['寫成一#，上面是頭。', ''], ['十七，一#就寫完了。', ''], ['那行政院長呢？', ''], ['那行不行？', ''], ['卻是一#一#的寫。', ''], ['這一#是函數。', '']];
H.forEach(([t, cx, z]) => { if (z) t = t.replace('行', '#'); n++; const s = t.replace(/#/g, '行'), w = t.replace(/#/g, '航'), r = X.sayHang(s, cx); if (r !== w) no('行', s, '→', r, '應該', w); });
/* 讀音表：[句子, 一定要出現的片段]；沒有片段＝整句都不可以被指定 */
const Q = [['變成長方形。'], ['變成分數。', '成cheng2分fen1數shu4'], ['主要成分是矽。', '成cheng2分fen4'], ['時間接近零。', '間jian1接jie1'], ['間接測量。', '間jian4接jie1'], ['把聲音調大。', '調tiao2'], ['過了多少年。', '少shao3年nian2'], ['一千乘以三。'], ['拿著手機。'], ['因為零不能當分母。'], ['他還原本想去。', '還hai2'], ['還原成酒精。', '還huan2'], ['生命中的一天。', '中zhong1'], ['這三相加起來。', '相xiang1加jia1'], ['三相電源。', '相xiang4'], ['大家都共同相信。'], ['簡單相加。', '相xiang1'], ['東西藏在哪裡。', '藏cang2'], ['變化為什麼這麼大。', '為wei4什shen2'], ['體重數據。', '重zhong4'], ['電子彈開了。'], ['流量測量。', '測ce4量liang2'], ['質量測量。', '質zhi2量liang4測ce4量liang2'], ['時間差不多。', '差cha4'], ['負責任安排。'], ['親自傳授。'], ['天氣相當好。'], ['互相移動。'],
  ['學而時習之，不亦說乎。', '說yue4'], ['著我舊時裳。', '著zhuo2我wo3舊jiu4時shi2裳chang2'], ['行行重行行，與君生別離。', '重chong2'], ['葉公好龍。', '葉she4公gong1好hao4'], ['微積分的期末考。', '微wei2'], ['分數的分子。', '分fen1子zi3'], ['化成分子。', '分fen1'], ['知識分子。', '分fen4'], ['大部分子女。', '分fen4']];
Q.forEach(([t, w]) => { n++; const r = use(X.sayHang(t, '')); if (w ? !r.includes(w) : /\d/.test(r)) no('讀音', t, '→', r, w ? '應該有 ' + w : '不該指定'); });
/* 教案的 read 蓋過共用表；寫壞的不用 */
n += 2; if (!use('葉公來了。', { 葉公: 'ye4 gong1' }).includes('葉ye4')) no('教案的讀音沒有優先'); if (use('方程', { 方程: 'fang1', 程: 'x', '<b>': 'a1' }) !== '方程') no('寫壞的讀音沒有擋掉');
console.log(`read：${n - bad}/${n} 通過，讀音表 ${Object.keys(X.SAY_READ).length} 個詞，${JSON.stringify(X.sayReads()).length} 字元`); process.exit(bad ? 1 : 0);
