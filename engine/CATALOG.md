<!-- 這個檔案由 engine/tools/gen-catalog.js 自動產生，請勿手改 -->
# Kinema 演員與動作清單（v0.1.0）

這份內容也可以在執行時用 `Kinema.describe()`（全部）或 `Kinema.describe('physics')`（單科＋通用）取得，直接放進模型的系統提示。

# Kinema 場景格式
{ "title": "標題", "actors": [ {演員}, … ], "steps": [ { "caption": "字幕", "do": [ {動作}, … ] }, … ] }
- 演員沒給 at 的圖表類（text、table、array…）由引擎自動排版；世界類（火車、座標軸…）用世界座標，鏡頭自動取景。
- 沒被 show 點名的演員開場自動依序進場；要晚點出現就寫 "show": false，再用 {"show":"id"}。
- 同一步的動作同時進行（自動錯開 0.14 秒）；步驟加 "seq": true 則一個接一個。步驟加 "wait":"cue" 會停住等 player.next()。
- 顏色只能用色名：ink blue yellow green red teal gold purple grey、accent。文字可用 $TeX$ 與 **強調**。

## 學科元件包提示
- 物理（力學）：轉動、角位移、角速度、圓周運動一律用 rotation（給 dtheta、omega，角弧與 Δθ 由程式畫）；任何夾角用 angle 演員。
- 通用概念圖：任何科目都能用。沒有專屬元件時，用這些圖把概念、分類、順序、因果、比較畫出來。文字要短（一格 2～10 字）。
- 電路學：電路一律用 schematic：只寫元件串並聯結構，不要用 line／box 自己拼電路。數值給了（12V、4Ω）就加 solve:true，引擎自己算電流電壓，不要自己算了寫死。電流流動用 {run:id}。
- 電子學：運算放大器用 opamp（指定 mode），PN 接面用 pnjunction（bias），整流用 rectifier，能帶用 bands；一般電路仍用 schematic（含二極體 D、LED、電晶體 Q）。
- 電磁學：電場用 efield（給電荷位置與電量，場線程式自己算），磁場用 bfield，電磁感應用 induction，電磁波用 emwave，平行板電容用 platecap，右手定則／外積／勞倫茲力用 cross3。
- 光學：透鏡與面鏡成像一律用 lens（給 f 與物距 u，像的位置、大小、虛實由程式算），折射用 refraction，雙狹縫用 doubleslit。
- 熱學：P-V 圖與熱機循環用 pvcycle（process 指定），氣體分子運動用 gasbox（T 可用 set 改）。
- 近代物理（相對論、原子、量子）：相對論用 spacetime（時空圖）、lightclock（光鐘時間膨脹）；原子能階與光譜用 bohr；衰變用 halflife；量子井用 boxwave。數值都由程式算。
- 化學：反應式用 reaction（只寫未平衡的式子，程式自動平衡），分子用 molecule（常見分子直接寫化學式），原子用 atom、電子組態用 orbitals、週期表用 ptable、滴定用 titration、能量圖用 energyprofile、pH 用 phscale。
- 生物：細胞用 cell，DNA／RNA／轉錄轉譯用 dna（只給序列，互補股與胺基酸由程式算），遺傳用 punnett（只給親代基因型，比例由程式算），細胞分裂用 mitosis，神經用 neuron。生態、循環、分類用通用概念圖。
- 高中數學：數線／不等式用 numberline，三角函數用 unitcircle，解三角形用 triangle（只給已知的三個邊角，其餘程式算），圓錐曲線用 conic，分數用 fraction，機率用 probtree，數列用 sequence，排列組合用 combo。函數圖形用 axes＋plot。
- 統計與圖表：資料比較用 barchart、占比用 piechart、隨時間變化用 linechart；統計量（平均、中位數、標準差、迴歸線、機率）都由程式算，只要給原始數字。
- 流體力學：管子粗細變化與白努利用 pipeflow（給各段直徑，流速、壓力由程式算），浮沉用 buoyancy（給密度），小孔流出用 tank，水深壓力用 pressure，層流紊流用 flowprofile。
- 航空與空氣動力：機翼與升力用 airfoil（給攻角，流線、上下流速由程式算，會動），飛機受力與三軸用 aircraft。
- 工程數學：相量與交流用 phasor，傅立葉級數用 fourier（給波形與項數，程式算係數），一階微分方程用 slopefield（給 dy/dx 式子，解曲線由程式算），複數運算用 complexplane，摺積用 convolution（會動）。
- 工程（力學與控制）：樑受力用 beam（給支承與負載，反力、剪力圖、彎矩圖由程式算），控制系統用 blockdiagram（閉迴路轉移函數由程式寫），齒輪用 gears（轉速比由程式算，會轉），材料試驗用 stressstrain。
- 地球科學：地球內部用 earthlayers，大氣分層用 atmosphere，板塊用 plates（給邊界類型），循環類（岩石、水）用通用 cycle。
- 天文：月相用 moonphase，四季用 seasons，太陽系用 solarsystem，克卜勒第二定律用 kepler，恆星一生用 stellar（會動的都可用 run）。
- 國文：詩詞用 poem（直排、韻腳由程式標出），文言文逐字注釋用 gloss，文章結構用通用 hierarchy／mindmap，修辭比較用 cards。
- 英文：句子結構用 sentence（標 S/V/O/C/M 成分），單字拆解用 wordparts，時態用 tenses（時間軸由程式畫）。其他外語也可用這些。
- 語言學：句法結構用 syntaxtree（括號表示法，程式排版），母音位置用 vowelchart，構詞用 wordparts。
- 外語（日、韓、西、法、德…）：動詞變化用 conjugation（給各人稱的形式，詞尾由程式自動找出並上色），日文假名用 kana，韓文拼字用 hangul（字母組合由程式算），句子成分與單字拆解可用英文包的 sentence、wordparts。
- 歷史：朝代或時期長短用 dynasty（依年份比例畫，可用內建 preset），事件順序用通用 timeline，因果用 relation／process，比較用 cards。
- 地理：氣候用 climograph（月均溫折線＋雨量長條），人口結構用 poppyramid，地形用 contour（等高線與剖面由程式算），經緯度與位置用 globe。
- 經濟：供需與均衡用 supplydemand（給直線參數，均衡點、剩餘、價格管制的短缺過剩由程式算），機會成本用 ppf，廠商成本用 costcurves。
- 美術與繪畫：配色用 colorwheel（真實顏色，給主色與配色法），透視用 perspective，光影用 shading，人臉比例用 face，構圖用 composition。都附畫法步驟（step 可分段出現）。
- 音樂：音符位置用 staff（給音名，位置、加線、升降記號由程式算），和弦音階用 keyboard（給 chord 或 scale 名稱，組成音由程式算），調性關係用 fifths，節奏用 rhythm。
- 程式設計（圖論、程式追蹤）：圖與網路用 graph（只給邊，排版、BFS／DFS 順序、最短路徑由程式算；step 逐步走訪），程式執行過程用 code（語法上色、目前行、變數表）。陣列、堆疊、佇列、樹用 cs 包的元件。

## 演員：通用
- **text**（自動排版）文字。可混排 $數學式$ 與 **強調**。沒給 at 時自動排版（有世界演員時放側欄），給 at 就釘在世界座標
  text: 內容；size: 字級倍率（預設 1）；weight: 粗細；align: 'left'｜'center'；in: 'side'｜'stage'；at: [x,y]（選用）；anchor: 釘在 at 的哪一邊：'center'｜'left'｜'right'｜'top'｜'bottom'
- **formula**（自動排版）數學式（整段都是 TeX，不用加 $）。支援分數、上下標、根號、矩陣、\overline、\vec 等
  tex: TeX 內容；size: 字級倍率（預設 1.2）；in: 'side'｜'stage'
- **list**（自動排版）條列重點。用 {set:id, shown:k} 一條一條出現
  items: 字串陣列；shown: 一開始顯示幾條（預設全部）；numbered: true 用 1. 2. 3.
- **table**（自動排版）表格（真值表、比較表）。{set:id, hl:列號} 標出某一列；{set:id, shown:k} 一列一列出現
  head: 表頭陣列；rows: 二維陣列；hl: 標出的列（-1 沒有）；shown: 顯示幾列（預設全部）；hlCol: 標出的欄（-1 沒有）
- **readout**（自動排版）即時讀數，跟著某個演員的屬性變（例如速度）。text 裡的 {} 會換成數值
  text: 例如 'v = {} m/s'；watch: '演員id.屬性'，例如 'car.vx'；digits: 小數位數（預設 1）
- **box**（世界座標）方框（世界單位），字會自動縮到框內
  at: [x,y] 中心；w: 寬；h: 高；text: 框內文字；tpos: 'top' 字放在框的上緣（框裡面還要放別的框時用；引擎在框裡有別的框時會自動改成 top）；fill: 填色不透明度 0~1（預設 0.15；也可給色名。中性色 ink／grey 最多 0.18，不會變成一大塊白底）；radius: 圓角（世界單位）
- **circle**（世界座標）圓（世界單位），字會自動縮到圓內
  at: [x,y] 圓心；r: 半徑；text: 圓內文字；fill: 填色不透明度（預設 0.15）
- **dot**（世界座標）點（大小固定為 px，不隨鏡頭縮放）。標籤用 label，會自動避開其他東西
  at: [x,y]；r: 半徑 px（預設 5）；label: 標籤
- **line**（世界座標）線段。端點可以是座標或演員（會跟著演員動）
  from: [x,y] 或 '演員id' 或 '演員id.錨點'；to: 同上；dash: true 畫虛線；label: 標籤
- **arrow**（世界座標）箭頭。端點寫演員 id 時自動停在外框邊緣
  both: true 雙向箭頭；from: [x,y] 或 '演員id' 或 '演員id.錨點'；to: 同上；dash: true 畫虛線；label: 標籤
- **angle**（世界座標）角度記號：給頂點和兩邊上的點，程式畫角弧（90° 畫直角記號），標籤自動放在角平分線上、緊貼角弧。轉過的角、夾角、入射角都用它，不要用箭頭或文字自己拼
  vertex: 頂點 [x,y] 或演員 id；from: 第一邊上的點（起始邊）；to: 第二邊上的點（終邊）；deg: 沒有 to 時：從起始邊逆時針轉幾度（負的＝順時針）；label: 標籤（預設 'θ'；'' 不標）；rays: true 也畫出兩條邊；arrow: true 角弧加箭頭（表示轉動方向 from→to）；r: 角弧半徑（世界單位，預設自動）；reflex: true 畫大於 180° 的那一邊
- **polygon**（世界座標）多邊形（世界座標的點）
  points: [[x,y],…]；fill: 填色不透明度（預設 0.2）
- **brace**（世界座標）大括號，標出一段長度。label 自動放在括號外側
  from: [x,y]；to: [x,y]；label: 標籤；flip: true 換到另一側
- **sprite**（世界座標）自訂圖形：用 SVG path 字串畫（y 向下，單位隨意），引擎會縮放成 w 寬、底部中央對齊 at，並套用描邊→填色
  at: [x,y] 底部中央；w: 寬（世界單位）；parts: [{d:'M…', stroke:'色名', fill:'色名', fa:0.3}]（fa 是填色不透明度，沒給＝0.3 淡色；大面積的 ink／grey 最多 0.18。不要用填色當背景，畫布本身就是背景）；label: 標籤

## 演員：微積分
- **axes**（世界座標）座標軸。一個場景放一個，之後所有演員的座標就是圖上的座標
  x: [最小, 最大]；y: [最小, 最大]；xlabel: x 軸名稱（預設 x）；ylabel: y 軸名稱（預設 y）；grid: true 畫淡格線；step: [x 刻度間距, y 刻度間距]（選用）
- **plot**（世界座標）函數圖形（畫在 axes 上，超出 y 範圍的部分自動裁掉）。morph 動作可以讓它平滑變形成另一個函數
  fn: x 的函數，例如 'x^2'、'sin(x)'、'exp(-x)*cos(3x)'、'1/x'；domain: [從, 到]（預設整個 x 範圍）；label: 標籤（自動放在曲線尾端不擋線的地方）
- **point**（世界座標）曲線上的點。{set:id, a:新的x} 會沿著曲線滑過去
  on: 哪一條 plot（預設第一條）；a: x 座標；guides: true 畫到兩軸的虛線；label: 標籤
- **tangent**（世界座標）切線，跟著 a 滑動。斜率存在屬性 m，可用 readout 顯示（watch:"id.m"）
  on: 哪一條 plot；a: 切點的 x；len: 線長（x 方向的單位）；label: 標籤
- **secant**（世界座標）割線：通過 x=a 與 x=a+h 兩點。{set:id, h:0.01} 就會看到割線變成切線。斜率在屬性 m
  on: 哪一條 plot；a: 第一點的 x；h: 兩點的 x 距離；len: 線長
- **area**（世界座標）曲線下面積（著色）。{set:id, to:3} 會讓面積掃過去。面積值在屬性 val
  on: 哪一條 plot；from: 起點 x；to: 終點 x
- **riemann**（世界座標）黎曼和的長方形。{set:id, n:32} 長方形會越切越細。總和在屬性 sum
  on: 哪一條 plot；from: 起點 x；to: 終點 x；n: 幾個長方形；kind: 'left'｜'right'｜'mid'

## 演員：物理
- **ground**（世界座標）地面（一條線加斜紋）。沒寫範圍時自動涵蓋所有演員會到的地方
  y: 高度（預設 0）；from: 左端 x；to: 右端 x
- **wall**（世界座標）牆（垂直線加斜紋），彈簧可以接在上面
  at: [x, 底部 y]；h: 高度（預設 2）；face: 'right'（斜紋在左，預設）｜'left'
- **incline**（世界座標）斜面。其他演員寫 on:"斜面id", s:距離 就會貼在斜面上；用 slide 動作沿斜面滑
  at: [底邊中央 x, 底邊 y]；w: 底邊長（預設 4）；angle: 傾斜角（度，預設 30）；rise: 'right'（右邊高，預設）｜'left'
- **train**（世界座標）火車（車頭朝右；車輪會依移動距離轉動）。at 是車頭的底部中央
  at: [x, y]；cars: 後面掛幾節車廂（0~3）；face: 'left' 車頭朝左；label: 標籤；mass: 質量（collide 會用）
- **cart**（世界座標）實驗台車（平板＋兩個輪子），碰撞、牛頓定律題常用。at 是底部中央
  at: [x, y]；w: 長（預設 1.6）；mass: 質量，會寫在車上；text: 車上文字（取代質量）；label: 標籤；on: 斜面 id；s: 在斜面上的位置
- **car**（世界座標）小汽車（朝右）。at 是底部中央
  at: [x, y]；face: 'left' 朝左；label: 標籤；mass: 質量
- **block**（世界座標）方塊（木塊／物體）。at 是底部中央；mass 會寫在方塊上
  at: [x, y]；w: 寬（預設 1）；h: 高（預設 1）；mass: 質量；text: 方塊上的字；label: 標籤；on: 斜面 id；s: 在斜面上的位置（沿斜面距離）
- **ball**（世界座標）球。at 是球心（放在地上就把 y 設成半徑）。roll:true 會依移動距離滾動
  at: [x, y] 球心；r: 半徑（預設 0.3）；mass: 質量；text: 球上的字；roll: true 顯示滾動；label: 標籤
- **spring**（世界座標）彈簧，接在兩個東西之間，會跟著伸縮
  from: [x,y] 或 '演員id' 或 'id.錨點'（l r t b c）；to: 同上；coils: 圈數（預設 8）；label: 標籤（例如 k）
- **pendulum**（世界座標）單擺。at 是懸掛點；用 swing 動作讓它擺動，或 {set:id, angle:20}
  at: [x, y] 懸掛點；length: 擺長（預設 2）；angle: 起始角度（度，偏右為正）；r: 擺錘半徑；label: 標籤
- **skater**（世界座標）溜冰選手（正面看、繞鉛直軸自轉）。用 spin 動作讓他轉；spin 給 arms 就會收手／張手，轉速由角動量守恆自動算。可被 readout 讀：id.omega（圈/秒）、id.I（相對轉動慣量）
  at: [x, y] 腳的位置；arms: 手張開程度 0~1（預設 1 全開）；omega: 起始轉速（圈/秒，預設 0）；label: 標籤
- **vector**（世界座標）力／速度的箭頭，黏在某個演員上跟著走。標籤自動放在箭頭尖端外側
  on: 黏在哪個演員；from: 從演員的哪個錨點出發（'c' 中心，預設｜'t'｜'b'｜'l'｜'r'）；dir: 方向（度：0 向右、90 向上、-90 向下、180 向左）；len: 長度（公尺）；label: 標籤，例如 '$mg$'
- **wave**（世界座標）波。travel 行進波 y=A sin(kx−ωt)、standing 駐波（顯示節點）。用 run 動作讓它動起來；medium:true 會畫出介質上的點（只上下動，不跟著波跑）
  at: [x, y] 左端中心；length: 長度（預設 8）；amp: 振幅（預設 1）；wavelength: 波長（預設 2）；speed: 波速（單位/秒，預設 1；負的往左）；kind: 'travel'（預設）｜'standing'；medium: true 畫介質質點；label: 標籤
- **flowfield**（世界座標）平面向量場：格點上的箭頭＋順著場流動的粒子（看得出旋轉、發散、匯聚）。用 run 動作讓粒子流動。微積分的斜率場、物理的電場／流場都可以用
  fn: ['P(x,y)', 'Q(x,y)']，例如 ['-y','x']（旋轉）、['x','y']（發散）；at: [x, y] 中心；x: [-3,3]；y: [-3,3]；n: 每邊幾個箭頭（預設 9）；particles: 粒子數（預設 60，0 不畫）；label: 標籤
- **rotation**（自動排版）轉動／圓周運動：圓心 O、半徑從起始位置轉到終點位置，程式畫角弧與 Δθ（標在角平分線上）、點 P、可選弧長 s=rΔθ 與角速度 ω 弧形箭頭。{run:id} 讓半徑實際轉過去。角位移、角速度、角加速度、圓周運動、弧長都用它
  dtheta: 轉過的角度（弧度，例 4；或寫 "pi/2"）；deg: 改用度數給轉過的角度（例 90）；theta0: 起始位置的角度（度，預設 0＝正右方）；r: 半徑數值（例 2，只用來標字）；unit: 半徑單位（預設 'm'）；omega: 角速度數值（rad/s，選用，會畫 ω 弧形箭頭）；t: 經過時間（秒，選用）；arc: true＝把走過的弧長標成 s＝rΔθ；point: 點的名稱（預設 'P'）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'start'、'end'、'angle'、'arc'、'omega'、'P'；speed: 動畫速度倍率（預設 1）

## 演員：數位邏輯
- **circuit**（自動排版）邏輯電路。只要寫每個閘的種類和輸入來源，引擎自動分層擺放、直角走線（線不會穿過閘）。用 signal 動作改輸入值，訊號會一級一級傳到輸出
  inputs: 輸入名稱陣列，例如 ['A','B','C']；gates: [{id:'g1', kind:'and|or|not|nand|nor|xor|xnor', in:['A','B']}]（in 可以是輸入名稱或其他閘的 id）；outputs: {F:'g2'}（輸出名稱：來源）；values: 起始輸入值 {A:0,B:1}
- **gate**（自動排版）單一邏輯閘符號（介紹符號用）。名稱寫在下方
  kind: and｜or｜not｜nand｜nor｜xor｜xnor｜buf；name: 下方文字（預設是種類的大寫）；inputs: 輸入腳數（預設 2）
- **kmap**（自動排版）卡諾圖（2～4 變數，格雷碼順序）。groups 是要圈的組；{set:id, g:2} 依序圈出前 2 組（會處理跨邊界的圈）
  vars: 變數名稱，例如 ['A','B','C','D']（前一半是列）；ones: 值為 1 的最小項編號；dc: don't care 的編號（顯示 X）；groups: [{cells:[最小項編號…], color:色名}]；g: 一開始圈幾組（預設 0）
- **waveform**（自動排版）時序圖。每個訊號用一串 0/1 表示（'x' 表示未知）；書寫時由左往右掃出來。{set:id, cursor:3} 移動時間游標
  signals: [{name:'CLK', wave:'01010101'}, {name:'Q', wave:'00110011'}]；cursor: 游標位置（第幾格，-1 不顯示）
- **truthtable**（自動排版）真值表：給變數和布林式，引擎自動算出每一列。布林式寫法：A&B 或 AB（AND）、A|B 或 A+B（OR）、!A 或 A'（NOT）、A^B（XOR）。{set:id, hl:列號} 標出某一列
  vars: ['A','B','C']；outputs: {F:"A&B | !C"}（可以多個輸出欄）；hl: 標出的列；shown: 顯示幾列

## 演員：計概／程式
- **array**（自動排版）陣列。動作：swap（兩格弧線交換）、compare（比較兩格）、mark（標顏色，例如已排序）、write（改值）、pointer（下方的 i／j 指標）
  values: [5, 2, 9, 1]；items: 同 values（兩個名字都可以）；index: false 不顯示索引；name: 左邊的名稱（例如 arr）
- **stack**（自動排版）堆疊（後進先出）。動作：push（從上面掉進來）、pop（最上面那個飛走）
  items: 由底到頂的起始內容；name: 下方名稱；cap: 預留幾格高度
- **queue**（自動排版）佇列（先進先出）。動作：enqueue（從右邊排進來）、dequeue（最前面離開，其餘往前移）
  items: 由前到後的起始內容；name: 下方名稱；cap: 預留幾格
- **pqueue**（自動排版）優先佇列：每個項目是一張卡片（名稱＋說明＋優先度），自動依優先度排好，最優先的在最前面（左）。顏色依優先度自動給（最急紅色）。動作：insert（新項目從上方進來，插到該排的位置）、extract（最前面的離開）
  items: 由 {v:'A', note:'重症', pri:1} 組成的陣列（pri 越小越優先；也可只寫 'A'，優先度就是順序）；order: 'min'（預設，數字小的先）｜'max'（數字大的先）；name: 下方名稱；cap: 預留幾格；prilabel: 優先度前面的字（預設 '優先 '；給 '' 就只顯示數字）
- **tree**（自動排版）樹（二元樹或一般樹）。自動排版：值永遠在圓圈正中間、線停在圓圈邊緣、同一層的說明文字同高。節點可加 note（角色說明，放在圓圈正下方），links 畫兄弟之間的虛線。動作：visit（依序走訪）、frame／highlight 可指定單一節點（"樹id.節點"）
  root: 巢狀結構：{v:8, children:[{v:3, note:'子節點'}, {v:10, children:[{v:14}]}]}；二元樹可用 l／r；節點可加 color（色名）、fill:'solid'（實心，字會自動換成看得清楚的顏色）；items: 或給陣列（依層序，自動排成完全二元樹）；links: 兄弟／任意兩節點之間的虛線：[['B','C','兄弟節點']]；name: 下方名稱
- **heap**（自動排版）堆積（min-heap／max-heap）。給層序陣列，自動排成完全二元樹；值在圓圈正中間、線停在圓圈邊緣。動作：insert（放到最後一格，自動一路比較、上浮）、extract（取走根，最後一個補上來，自動下沉）。不用自己寫交換步驟
  items: 層序陣列，例如 [1,3,5,7,9]（要已經符合堆積性質）；order: 'min'（預設，最小的在上）｜'max'；name: 下方名稱；cap: 預留幾個節點
- **bits**（自動排版）一排位元（暫存器／二進位數）。weights:true 在上方顯示位權。動作：setbits（改值，變動的位元會翻過去）
  value: '1011' 或數字；width: 位元數（value 是數字時用）；weights: true 顯示 2ⁿ 位權；signed: true 最高位權顯示成負的（二補數）；name: 左邊名稱
- **flow**（自動排版）流程／管線／分層圖：一串方框用箭頭接起來。{set:id, at:2} 標出目前在哪一步
  steps: ['取指令','解碼','執行','寫回']；dir: 'right'（預設，放不下自動改直的）｜'down'；at: 目前步驟（-1 沒有）；arrows: false 不畫箭頭（分層圖）

## 演員：線性代數
- **plane**（世界座標）格線平面。用 transform 動作套用 2×2 矩陣，整個格線（和上面的 vec）會平滑變形。det 存在屬性 det，可用 readout 顯示
  x: [最小, 最大]（預設 [-5,5]）；y: [最小, 最大]（預設 [-3,3]）；basis: true 顯示基底向量 î ĵ；square: true 顯示單位正方形（看面積＝行列式）；matrix: 起始矩陣 [[a,b],[c,d]]
- **vec**（世界座標）平面上的向量（從原點或 from 出發）。有 plane 時會跟著矩陣變形。{set:id, vx:2, vy:1} 平滑改變
  v: [x, y]；from: [x, y] 起點（預設原點）；label: 標籤，例如 '$\vec{v}$'；fixed: true 不跟著 plane 變形；coords: true 在尖端顯示座標（改用 label 更自由）
- **matrix**（自動排版）矩陣（數字或 TeX）。setmatrix 把內容換成新的（有變的格子交叉淡化），可同時標出一列。{set:id, hlRow:1} 或 hlCol 標示
  rows: [[1,2],[3,4]]；name: 左邊的名稱，例如 'A ='；aug: 增廣矩陣的分隔線在第幾欄之前；hlRow: 標出的列（-1 沒有）；hlCol: 標出的欄

## 演員：立體（3D）
- **space3d**（自動排版）3D 視窗：可以用手指／滑鼠拖曳旋轉、兩指或滾輪縮放。裡面放 objects。座標 z 朝上。有 Three.js 時畫出光影曲面，沒有時自動改用線框投影。動作：orbit（轉視角）、grow（讓某個物件長出來／旋轉體掃出來）
  objects: 物件陣列，每個 {id, type, color, …}。type：surface {fn:'sin(x)*cos(y)', x:[-3,3], y:[-3,3]}｜revolve {fn:'sqrt(x)', range:[0,4], axis:'x'}（旋轉體）｜plane {normal:[1,1,1], d:0}｜vector {from:[0,0,0], to:[1,2,1], label:'$\\vec v$'}｜point {at:[1,1,1], label}｜line {from, to}｜curve {fn:['cos(t)','sin(t)','t/3'], range:[0,12]}｜field {fn:['-y','x','0'], n:4}｜sphere {at, r}｜box {at, size}｜cylinder {at, r, h}｜cone {at, r, h}｜torus {r, tube}。物件加 k:0 表示一開始還沒長出來（之後用 grow）；range: 座標範圍（±多少，預設 3）；yaw: 水平視角（度，預設 35）；pitch: 俯視角（度，預設 22）；zoom: 縮放（預設 1）；axes: false 不畫座標軸；w: 寬（px，預設自動）；ratio: 高寬比（預設 0.72）；name: 下方名稱

## 演員：通用概念圖
- **mindmap**（自動排版）心智圖：中心主題＋分支（每個分支可再帶幾個小項）。左右兩邊自動排開、不重疊
  center: 中心主題；branches: ['分支', {text:'分支', items:['小項','小項']}, …]（最多 8 個分支、每支最多 5 小項）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：分支文字
- **venn**（自動排版）文氏圖（2 或 3 個集合）。各區的元素寫在 items，引擎把字放進正確的區域
  sets: ['A','B'] 或 ['A','B','C']（集合名稱）；items: {A:['只屬於A'], B:[…], AB:['A和B都有'], ABC:[…], AC:[…], BC:[…]}（鍵用 A B C 的組合）；universe: 宇集名稱（選用，畫外框）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：集合字母 'A'、'B'、'AB'…
- **cycle**（自動排版）循環圖：幾個階段繞一圈、箭頭首尾相接（水循環、細胞週期、PDCA…）
  items: ['階段1','階段2',…]（3～8 個）；center: 中間的字（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：階段文字或序號 0,1,2…
- **timeline**（自動排版）時間軸：事件上下交錯排開（字不會互撞），可加時期色帶。歷史、文學史、科學史、生涯規劃都能用
  events: [{t:'1911', text:'辛亥革命'}, …]（t 可以是年份或任何短字）；eras: [{from:'1912', to:'1949', text:'民國時期'}]（選用）；scale: true＝依年份比例排（t 要是數字）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：事件的 t
- **pyramid**（自動排版）金字塔（由上到下：塔尖→底層）：馬斯洛需求、食物鏈能量塔、布魯姆認知層次…
  levels: ['塔尖',…,'底層']（2～7 層）；notes: 每層右邊的說明（選用，與 levels 對應）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：層的文字
- **process**（自動排版）流程步驟：一格一格往右（太多會自動換行成 S 形）。做法、實驗步驟、解題 SOP、歷史因果鏈
  items: ['步驟1','步驟2',…]（最多 10）；numbered: true＝每格前面加 1. 2. 3.；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：步驟文字或序號
- **hierarchy**（自動排版）階層樹（上到下）：分類、組織、文章結構、生物分類、句子成分。用巢狀 children 寫
  root: {text:'根', children:[{text:'子', children:[…]}, '葉子', …]}（最多 4 層、約 20 格）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：格子文字
- **relation**（自動排版）關係圖：人物關係、因果網、概念之間的連結。節點自動排成一圈或兩排，連線上的字自動避開
  nodes: ['甲','乙',…] 或 [{id:'a', text:'林黛玉'}]（最多 9 個）；links: [{from:'甲', to:'乙', text:'表兄妹', both:true}]（text 選用）；center: 放在正中間的節點（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：節點名稱
- **quadrant**（自動排版）四象限（2×2）：SWOT、重要/緊急、兩個條件交叉分類。兩軸可標名稱
  cells: ['左上','右上','左下','右下'] 或 [{title:'S 優勢', items:['…']}…]；x: 橫軸名稱（選用，例如 '緊急 →'）；y: 縱軸名稱（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：格子序號 0~3
- **cards**（自動排版）卡片牆：幾張並排的卡（標題＋一兩行說明），單字、名詞解釋、比較幾個東西都好用。自動排成整齊的格子
  items: [{title:'光合作用', text:'把光能變成化學能'}, …]（最多 9 張；也可以只給字串）；cols: 每列幾張（預設自動）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：卡片標題

## 演員：電路學
- **schematic**（自動排版）電路圖：只寫元件與串並聯結構，引擎自動排版、接線、轉角。元件寫法 'R1=4Ω'、'V=12V'、'C1=10μF'、'L1'、'SW'、'LAMP'、'AM'（安培計）、'VM'（伏特計）、'D'、'LED'、'Q'（電晶體）、'AC'、'I'（電流源）、'F'（保險絲）、'M'（馬達）。會動：{run:id} 電流流動
  loop: 整圈依序的元件，第一個通常是電源，例：['V=12V','R1=4Ω',{par:['R2=6Ω','R3=3Ω']},'SW']（par 裡每一項是一條支路，可再用陣列串聯）；solve: true＝引擎依歐姆定律算出每個電阻的電流與電壓並標出來（要有電源與電阻數值）；current: 電流方向箭頭：'cw' 順時針（預設）｜'none'；open: 開關斷開：true（開關 SW 畫成打開，solve 時視為斷路）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：元件 id（例如 'R1'）；speed: 動畫速度倍率（預設 1）

## 演員：電子學
- **opamp**（自動排版）運算放大器電路（自動畫好輸入電阻、回授、接地與公式；有數值時算出增益）
  mode: 'inverting' 反相｜'noninverting' 非反相｜'follower' 電壓隨耦｜'integrator' 積分器｜'differentiator' 微分器｜'summing' 加法器｜'comparator' 比較器；rin: 輸入電阻，例 '10k'；rf: 回授電阻，例 '100k'；vin: 輸入電壓（選用，數字）；formula: false＝不顯示公式；ladder: 反相放大器前加 RC 梯形網路，並從輸出接回網路起點（RC 相移振盪器、RC 濾波串）：{stages:3, series:'C', c:'10nF', r:'10k'}（series 'C'＝串聯電容、並聯電阻接地；'R' 反過來）。只用在 mode 'inverting'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'in' 輸入、'fb' 回授、'out' 輸出、'amp' 放大器、'ladder' RC 梯形網路（也可 'ladder1'～'ladder4' 單節）
- **pnjunction**（自動排版）PN 接面：P 區電洞、N 區電子、中間空乏區（偏壓改變寬度）。會動：{run:id} 載子移動（順偏時電流流過）
  bias: 'none' 無偏壓｜'forward' 順偏｜'reverse' 逆偏；battery: true 畫出外接電池；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'p'、'n'、'depletion'；speed: 動畫速度倍率（預設 1）
- **rectifier**（自動排版）整流波形：上面輸入正弦波、下面輸出（半波／全波，可加電容濾波看漣波）。會動：{run:id} 掃描線
  mode: 'half' 半波｜'full' 全波（橋式）；filter: true＝加電容濾波（畫出漣波）；cycles: 畫幾個週期（預設 3）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'in'、'out'；speed: 動畫速度倍率（預設 1）
- **bands**（自動排版）能帶圖：導體／半導體／絕緣體並排比較能隙；會動：{run:id} 電子被激發跳到導帶
  show: 要畫哪幾個：['conductor','semiconductor','insulator']（預設三個）；gap: 半導體能隙文字，例 '1.1 eV'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'conductor'、'semiconductor'、'insulator'；speed: 動畫速度倍率（預設 1）

## 演員：電磁學
- **efield**（自動排版）電場線：給點電荷的位置與電量，程式算出場線（從正電荷出發、到負電荷結束），線的疏密代表場強
  charges: [{q:1, at:[-2,0], label:'q₁'}, {q:-1, at:[2,0]}]（at 用格子單位，約 -4～4）；lines: 每單位電量幾條線（預設 8）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：電荷的 label 或 'q0','q1'…
- **bfield**（自動排版）磁場線：bar 條形磁鐵、wire 長直導線（電流進出紙面）、solenoid 螺線管、horseshoe 馬蹄形磁鐵。線的方向由程式依物理決定
  kind: 'bar'｜'wire'｜'solenoid'｜'horseshoe'；current: wire：'out' 出紙面（⊙）｜'in' 入紙面（⊗）；solenoid：'right'｜'left'（N 極那一邊）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'magnet'、'lines'
- **induction**（自動排版）電磁感應：磁鐵在線圈中進出，檢流計指針跟著磁通量變化率擺動（法拉第、冷次定律）。會動：{run:id}
  turns: 線圈匝數（畫的圈數，預設 6）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'coil'、'meter'、'magnet'；speed: 動畫速度倍率（預設 1）
- **emwave**（自動排版）電磁波：電場 E（上下）與磁場 B（前後，斜畫表示垂直紙面）同相位一起往前傳。會動：{run:id}
  cycles: 畫幾個波長（預設 2）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'E'、'B'；speed: 動畫速度倍率（預設 1）
- **platecap**（自動排版）平行板電容器：兩板電荷、板間均勻電場、可插介電質；公式 C=εA/d
  dielectric: true＝板間插介電質；v: 電壓文字，例 '12 V'；formula: false＝不顯示公式；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'plus'、'minus'、'field'、'dielectric'
- **cross3**（自動排版）外積（右手定則）：給 a、b 兩個 3D 向量，程式算出 a×b 並用斜視 3D 畫出三軸、三個向量與平行四邊形面積。勞倫茲力 F=qv×B、力矩 τ=r×F 都用它
  a: [x,y,z]；b: [x,y,z]；labels: 三個向量的名稱，例 ['\\vec v','\\vec B','\\vec F']；area: false＝不畫平行四邊形；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'a'、'b'、'c'

## 演員：光學
- **lens**（自動排版）透鏡／面鏡成像光路圖：給焦距 f 與物距 u，程式算出像距、放大率、虛實與正倒，畫出兩條主光線（虛像畫虛線延長）
  kind: 'convex' 凸透鏡｜'concave' 凹透鏡｜'concave-mirror' 凹面鏡｜'convex-mirror' 凸面鏡；f: 焦距（正數，例 2）；u: 物距（例 3）；h: 物高（預設 1）；info: false＝不顯示像的性質文字；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'object'、'image'、'ray1'、'ray2'
- **refraction**（自動排版）折射（司乃耳定律）：給兩介質折射率與入射角，程式算出折射角；超過臨界角自動變成全反射
  n1: 上方介質折射率（預設 1.0 空氣）；n2: 下方介質折射率（預設 1.5 玻璃）；angle: 入射角（度，預設 40）；names: 介質名稱 ['空氣','玻璃']；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'incident'、'refracted'、'reflected'
- **doubleslit**（自動排版）雙狹縫干涉：左邊光源、中間雙狹縫、右邊屏幕上的亮暗條紋與強度圖；會動：{run:id} 波前擴散
  d: 狹縫間距（相對值，預設 1）；wavelength: 波長（相對值，預設 1）；single: true＝改成單狹縫繞射；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'slits'、'screen'、'pattern'；speed: 動畫速度倍率（預設 1）

## 演員：熱學
- **pvcycle**（自動排版）P-V 圖：理想氣體的單一過程或熱機循環（曲線用 PV=nRT、PV^γ 算），標出狀態點、方向、淨功面積。會動：{run:id} 狀態點沿循環跑
  process: 'carnot'｜'otto'｜'diesel'｜'stirling'｜'isothermal'｜'adiabatic'｜'isobaric'｜'isochoric'；labels: true（預設）標出吸放熱與功；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'path'、'area'、狀態點 '1' '2' '3' '4'；speed: 動畫速度倍率（預設 1）
- **gasbox**（自動排版）氣體分子運動：盒子裡的分子亂跑，溫度越高跑越快（{set:id, T:2} 改溫度）；piston:true 時活塞高度跟著溫度變（等壓）。會動：{run:id}
  n: 分子數（預設 24）；T: 溫度（相對值，預設 1）；piston: true＝上面是可動活塞；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'box'、'piston'；speed: 動畫速度倍率（預設 1）

## 演員：近代物理（相對論、原子、量子）
- **spacetime**（自動排版）時空圖（ct 對 x）：45° 光錐、各種速度的世界線、另一個慣性座標系的斜軸（x′、ct′）與同時線。速度用光速的倍數
  lines: 世界線 [{v:0.5, label:'太空船'}]（v 在 -0.99～0.99）；frame: 畫出以速度 v 運動的座標系斜軸，例 0.5（選用）；events: 事件 [{x:1, ct:2, label:'A'}]（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'cone'、'frame'、世界線 label
- **lightclock**（自動排版）光鐘與時間膨脹：左邊靜止的光鐘（光上下跳）、右邊以速度 v 運動的光鐘（光走斜線、走比較久），程式算 γ。會動：{run:id}
  v: 速度（光速的倍數，預設 0.6）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'rest'、'moving'；speed: 動畫速度倍率（預設 1）
- **bohr**（自動排版）氫原子能階圖：E_n = −13.6/n² eV，標出躍遷箭頭與放出光子的波長（可見光用真實顏色），下面畫光譜線
  levels: 畫到第幾能階（預設 6）；transitions: 躍遷 [[3,2],[4,2]]（從高到低＝放光；從低到高＝吸收）；spectrum: false＝不畫光譜；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'n1'…'n6'、躍遷 '3-2'
- **halflife**（自動排版）放射性衰變：左邊原子方格（衰變的變灰），右邊 N(t)=N₀(1/2)^{t/T} 曲線與目前時間點；{set:id, t:3} 把時間推到第 3 個半衰期
  t: 目前經過幾個半衰期（預設 0；用 set 改，平滑過渡）；grid: 方格邊長（預設 10，共 100 顆）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'atoms'、'curve'；speed: 動畫速度倍率（預設 1）
- **boxwave**（自動排版）一維無限位能井：能階 E_n ∝ n²，每一階上畫出波函數 ψ_n（或機率 |ψ|²）。會動：{run:id} 駐波隨時間振盪
  levels: 畫幾個能階（預設 3）；prob: true＝畫 |ψ|²（機率密度）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'n1'、'n2'…；speed: 動畫速度倍率（預設 1）

## 演員：化學
- **atom**（自動排版）原子（波耳模型）：給元素符號或原子序，程式算出質子、中子、各層電子數與電子組態。會動：{run:id} 電子繞行
  element: 元素符號或原子序，例 'Na'、11；mass: 質量數（選用；預設取最接近的整數原子量）；ion: 離子電荷，例 1 或 -2（選用）；config: false＝不顯示電子組態文字；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'nucleus'、殼層 'n1' 'n2'…；speed: 動畫速度倍率（預設 1）
- **orbitals**（自動排版）電子組態軌域圖：每個軌域一格、箭頭上下代表自旋，照構築原理與洪德定則填（程式算）
  element: 元素符號或原子序；ion: 離子電荷（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：軌域名稱 '1s' '2p'…
- **ptable**（自動排版）週期表（118 個元素，位置由程式排）。可強調元素、族、週期或類別
  hl: 強調：元素符號陣列 ['Na','K']、'group1'～'group18'、'period3'、或類別 'alkali' 'alkaline' 'transition' 'halogen' 'noble' 'metalloid' 'nonmetal'；color: 'category'＝依類別上色（預設）｜'none'；upto: 只畫到第幾號元素（預設 118；高中常用 36 或 54）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）
- **molecule**（自動排版）分子結構式（路易斯結構）：常見分子直接寫化學式（H2O CO2 CH4 NH3 C2H4 C2H5OH C6H6…），程式排好位置並算出孤對電子；其他分子給 atoms＋bonds 自動排版
  formula: 例 'H2O'、'C2H5OH'、'C6H6'；atoms: 自訂：['C','O','H',…]；bonds: 自訂：[[0,1,2],[0,2,1]]（第幾個原子、第幾個原子、鍵級）；lone: false＝不畫孤對電子；name: 下方顯示的名稱（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：原子序號 'a0' 'a1'…或元素符號
- **reaction**（自動排版）化學反應式：只要寫未平衡的式子，程式自動算出平衡係數，並列出兩邊每種原子的數量（質量守恆）；particles:true 畫粒子圖
  equation: 例 'Fe + O2 -> Fe2O3'、'C3H8 + O2 -> CO2 + H2O'；counts: false＝不列原子數；particles: true＝畫出每個分子的粒子圖（係數小時用）；note: 反應條件，寫在箭頭上（例 "點燃"、"△"）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'equation'、'counts'、元素符號
- **titration**（自動排版）酸鹼滴定曲線：pH 對加入鹼的體積，程式用電荷平衡精確算出曲線、當量點（弱酸另標半當量點 pH=pKa）
  acid: 'strong'（預設，如 HCl）｜'weak'（如醋酸）；ka: 弱酸 Ka（預設 1.8e-5）；ca: 酸濃度 M（預設 0.1）；va: 酸體積 mL（預設 25）；cb: 鹼濃度 M（預設 0.1）；indicator: 'phenolphthalein' 酚酞｜'methyl orange' 甲基橙（畫變色範圍，選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'curve'、'eq'
- **energyprofile**（自動排版）反應能量圖（位能對反應進程）：反應物、過渡態、生成物，標出活化能 Ea 與反應熱 ΔH；catalyst:true 加上催化劑路徑（虛線，活化能較低）
  reactants: 反應物能量（相對值，預設 3）；products: 生成物能量（預設 1：放熱；比反應物大＝吸熱）；ea: 活化能（預設 4）；catalyst: true＝畫出催化劑路徑；names: ['反應物','生成物']（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'path'、'catalyst'、'Ea'、'dH'
- **phscale**（自動排版）pH 酸鹼度色條（0～14），標出常見物質的位置
  items: [{ph:2, text:'檸檬汁'}, {ph:7, text:'純水'}]（預設會放幾個常見的）；mark: 標出某個 pH 值（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'acid'、'base'、物質名稱；speed: 動畫速度倍率（預設 1）

## 演員：生物
- **cell**（自動排版）細胞構造圖：動物、植物或細菌細胞，胞器由程式擺好、標籤自動排在兩側不重疊
  kind: 'animal' 動物｜'plant' 植物｜'bacteria' 細菌；labels: false＝不標名稱；only: 只標這幾個：['粒線體','細胞核']（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：胞器名稱（細胞核、粒線體、葉綠體、液胞、細胞膜、細胞壁、核糖體、內質網、高基氏體、中心體、溶體、細胞質）
- **dna**（自動排版）DNA 雙股（互補股由程式配對 A-T、C-G）；transcribe:true 加上 mRNA（T→U）；translate:true 每 3 個鹼基一組密碼子並寫出胺基酸（由程式查密碼表）
  seq: 模板股或編碼股序列，例 'ATGGCTTAA'（最多 24 個）；transcribe: true＝畫出轉錄的 mRNA；translate: true＝畫出密碼子與胺基酸；helix: true＝畫成螺旋（預設梯子）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'top'、'bottom'、'mrna'、'protein'
- **punnett**（自動排版）棋盤方格（龐內特方格）：給兩個親代基因型，程式列出配子、填好每格，並算出基因型與表現型比例（大寫為顯性）
  p1: 親代 1，例 'Aa' 或 'AaBb'；p2: 親代 2；traits: 表現型名稱 {A:['高莖','矮莖'], B:['黃色','綠色']}（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：格子的基因型，例 'Aa'
- **mitosis**（自動排版）細胞分裂各時期（有絲分裂 5 期或減數分裂 6 格），染色體位置由程式畫；step 可一期一期出現
  kind: 'mitosis' 有絲分裂（預設）｜'meiosis' 減數分裂；n: 染色體對數（預設 2）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：時期名稱
- **neuron**（自動排版）神經元構造（樹突、細胞本體、軸突、髓鞘、蘭氏結、軸突末梢），標籤自動排開。會動：{run:id} 動作電位沿軸突傳導
  labels: false＝不標名稱；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'樹突'、'細胞本體'、'軸突'、'髓鞘'、'軸突末梢'；speed: 動畫速度倍率（預設 1）

## 演員：高中數學
- **numberline**（自動排版）數線：標點、畫區間或不等式的解（實心＝包含、空心＝不包含），範圍自動
  points: 要標的點 [-2, 0.5, '√2', {x:3, label:'A'}]；intervals: 區間或不等式 ['(-2,3]', 'x>=1', '-1<x<=4']，多個會分層畫；range: [最小, 最大]（選用，預設自動）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'iv0'、'iv1'（第幾個區間）、點的 label
- **unitcircle**（自動排版）單位圓：角度 θ 的終邊、cos θ（x 座標）與 sin θ（y 座標）投影、特別角的值由程式算；可標出所有特別角。會動：{run:id} 角度繞一圈，sin、cos 跟著變
  angle: 角度（度），例 60；tan: true＝也畫 tan θ；special: true＝標出所有特別角；radian: true＝角度用弧度表示；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'sin'、'cos'、'tan'、'angle'；speed: 動畫速度倍率（預設 1）
- **triangle**（自動排版）三角形：只給已知的三個條件（邊 a,b,c、角 A,B,C 度），其餘邊角、面積、外接圓半徑由程式用正弦／餘弦定理算出並標好。可加高、中線、外接圓、內切圓、重心
  a: 邊 a（對角 A）；b: 邊 b；c: 邊 c；A: 角 A（度）；B: 角 B；C: 角 C；show: 要畫的 ['height','median','circumcircle','incircle','centroid']；given: 標成已知的 ['a','B','c']（其他標成算出來的；預設照給的）；info: false＝不列算出來的數值；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'a'、'b'、'c'、'A'、'B'、'C'、'height'、'circumcircle'、'incircle'
- **conic**（自動排版）圓錐曲線：拋物線、橢圓、雙曲線、圓，焦點、準線、漸近線、頂點與方程式由程式算出並標好。會動：{run:id} 一點沿曲線走，顯示到焦點（與準線）距離的關係
  kind: 'parabola'｜'ellipse'｜'hyperbola'｜'circle'；eq: 直接給方程式最準：'y^2=8x'、'x^2=-12y'、'x^2/25+y^2/9=1'、'x^2/16-y^2/9=1'；a: 橢圓／雙曲線的 a（拋物線用 p：y²=4px）；b: b；p: 拋物線焦距 p（y²=8x 的 p 是 2）；r: 圓的半徑；vertical: true＝開口向上（拋物線）或焦點在 y 軸；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'curve'、'focus'、'directrix'、'asymptote'；speed: 動畫速度倍率（預設 1）
- **fraction**（自動排版）分數圖：圓餅或長條，一次可放幾個分數比較大小或相加（通分後的格子由程式切好）
  values: 分數 ['3/4', '2/3']；kind: 'pie' 圓餅（預設）｜'bar' 長條；op: 'add' 相加｜'compare' 比大小（選用，會寫出通分過程）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：第幾個分數：f0、f1
- **probtree**（自動排版）機率樹狀圖：每一層給事件與機率（可依前一層不同），每條路徑的乘積機率由程式算好列在最右邊
  levels: 每層的分支：[{'晴':0.6,'雨':0.4}, {'準時':0.9,'遲到':0.1}]；條件不同時第二層寫成 {'晴':{'準時':0.9,'遲到':0.1},'雨':{'準時':0.6,'遲到':0.4}}；target: 要加總的路徑結尾名稱，例 '遲到'（會算總機率）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：路徑名稱，例 "晴→遲到"
- **sequence**（自動排版）數列長條圖：等差或等比（或直接給數字），每一項的值、公差／公比、前 n 項和由程式算好
  kind: 'arith' 等差｜'geo' 等比｜'list' 直接給；a1: 首項；d: 公差；r: 公比；n: 項數（≤12）；list: 直接給的數列 [1,1,2,3,5,8]；sum: true＝寫出前 n 項和；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'a1'…'an'、'sum'
- **combo**（自動排版）排列組合：n 個東西選 r 個，畫出格子／球，算出 P(n,r)、C(n,r) 與公式；small 時列出全部情況
  n: 總數（≤10）；r: 選幾個；order: true＝排列（有順序），false＝組合；items: 東西的名字 ['甲','乙','丙','丁']（選用）；list: true＝列出所有情況（≤20 種時）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'slots'、'formula'、'list'

## 演員：統計與圖表
- **barchart**（自動排版）長條圖：一組或多組資料（分組並排），數值標在柱子上，座標刻度自動
  data: {蘋果:30, 香蕉:18} 或 [['一月',12],['二月',18]]；series: 多組時：{'2023':{北:3,南:5}, '2024':{北:4,南:6}}（取代 data）；unit: 單位（選用）'人'；horizontal: true＝橫的；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：類別名稱
- **piechart**（自動排版）圓餅圖：各部分的百分比由程式算好，標籤用引線排在兩側不重疊；donut:true 變甜甜圈
  data: {住宿:40, 飲食:25, 交通:15, 其他:20}；donut: true＝中空；center: 中間的字（donut 時）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：類別名稱
- **linechart**（自動排版）折線圖：一條或多條隨時間變化的資料，最高點、最低點自動標出，線尾標名稱
  x: 橫軸標籤 ['2019','2020','2021']；series: {'台北':[1,3,2], '高雄':[2,2,4]}（或 data:[1,3,2] 只有一條）；unit: 單位；marks: true＝標最高最低；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：線的名稱
- **histogram**（自動排版）直方圖：給原始資料（程式自動分組）或分好的次數；平均數、中位數、標準差由程式算並畫出位置
  data: 原始資料 [62,75,81,…]；bins: 組數（選用）或組界 [50,60,70,80,90,100]；counts: 已分好的次數 [2,5,9,4]（搭配 bins 組界）；stats: false＝不標平均與中位數；unit: 單位 '分'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'mean'、'median'
- **normal**（自動排版）常態分配：平均 μ、標準差 σ，塗出某個範圍並由程式算出機率（面積）；可標 68-95-99.7 規則
  mean: μ（預設 0）；sd: σ（預設 1）；from: 塗色範圍起點（可省略＝負無限）；to: 終點（可省略＝正無限）；rule: true＝標 68-95-99.7；compare: 再畫一條 {mean, sd}（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'area'、'curve'
- **scatter**（自動排版）散布圖：點、最小平方迴歸線、相關係數 r 與方程式由程式算出；residuals:true 畫殘差
  points: [[1,2],[2,3.1],[3,4.5],…]；fit: 'linear' 迴歸線（預設）｜false；xl: 橫軸名稱；yl: 縱軸名稱；residuals: true＝畫殘差；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'fit'、'points'
- **boxplot**（自動排版）盒狀圖：最小、Q1、中位數、Q3、最大與離群值由程式從原始資料算出；可放多組比較
  data: [12,15,18,…] 或 {甲班:[…], 乙班:[…]}；unit: 單位；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：組名
- **dice**（自動排版）骰子點數和的機率分配：n 顆骰子，每種點數和的機率與期望值由程式算（大數法則、中央極限的直觀）
  n: 骰子數（1–5，預設 2）；faces: 面數（預設 6）；hl: 要強調的點數和（例 7）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）

## 演員：流體力學
- **pipeflow**（自動排版）管流：每段管徑不同，連續方程式算流速（A₁v₁ = A₂v₂）、白努利算壓力，壓力計水柱高度與箭頭長度都由程式算。會動：{run:id} 流體粒子在細的地方跑得快
  d: 各段直徑 [2, 1, 2]（相對值，2–5 段）；v1: 第一段流速 m/s（預設 1）；rho: 密度 kg/m³（預設 1000）；gauges: false＝不畫壓力計水柱；labels: true（預設）寫出 v、P 數值；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'pipe'、'v1'、'v2'…、'p1'…；speed: 動畫速度倍率（預設 1）
- **buoyancy**（自動排版）浮力：物體與液體密度決定浮、懸、沉，浸入比例、重力與浮力箭頭由程式算（阿基米德原理）
  objects: [{name:'木塊', rho:600}, {name:'冰', rho:917}, {name:'鐵', rho:7870}]（最多 4 個）；fluid: 液體密度（預設 1000 水）；fluidName: '水'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：物體名稱
- **tank**（自動排版）托里切利定律：水箱側邊小孔流出，流速 v = √(2gh) 與水柱落地距離由程式算；可放多個孔比較射程
  H: 水深 m（預設 4）；holes: 小孔離地高度 [1, 2, 3]（m）；g: 重力加速度（預設 9.8）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'water'、'h1'…
- **pressure**（自動排版）靜水壓：P = P₀ + ρgh，壁面壓力箭頭隨深度變長、幾個深度的壓力值由程式算；也可畫連通管（不同形狀容器同深度同壓力）
  depth: 水深 m（預設 10）；rho: 密度（預設 1000）；points: 要標的深度 [2, 5, 10]；vessels: true＝畫不同形狀容器同水深（壓力相同）；atm: true＝加上大氣壓 101.3 kPa；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'arrows'、'water'
- **flowprofile**（自動排版）管內流速剖面：由密度、流速、管徑、黏滯係數算雷諾數 Re，自動判斷層流（拋物線剖面）或紊流（扁平剖面）。會動：{run:id}
  rho: 密度（預設 1000）；v: 平均流速 m/s（預設 0.05）；D: 管徑 m（預設 0.02）；mu: 黏滯係數 Pa·s（預設 0.001）；compare: true＝層流與紊流並排；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'laminar'、'turbulent'；speed: 動畫速度倍率（預設 1）

## 演員：航空與空氣動力
- **airfoil**（自動排版）機翼（翼型）流線：給攻角與彎度，程式用儒科夫斯基變換＋庫塔條件算出真實的流線、上下表面流速與升力方向；超過失速角會標示失速。會動：{run:id} 空氣粒子流過，上方明顯比較快
  aoa: 攻角（度，預設 6）；camber: 彎度 0–0.2（預設 0.08）；thick: 厚度 0.04–0.2（預設 0.1）；lift: false＝不畫升力箭頭；lines: 流線數（預設 13）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'wing'、'lift'、'upper'、'lower'；speed: 動畫速度倍率（預設 1）
- **aircraft**（自動排版）飛機受力（升力、重力、推力、阻力）與三軸（俯仰、滾轉、偏航）；給數值時合力與運動狀態（等速、加速、爬升）由程式判斷
  forces: {lift:10, weight:10, thrust:4, drag:4}（相對大小，選用）；axes: true＝畫三個旋轉軸；view: 'side' 側視（預設）｜'top' 俯視；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'lift'、'weight'、'thrust'、'drag'、'pitch'、'roll'、'yaw'

## 演員：工程數學
- **phasor**（自動排版）相量圖：每個相量是旋轉的箭頭（大小、相位），右邊是它們在時間軸上的正弦波；sum:true 首尾相接畫出合成相量。會動：{run:id} 一起旋轉，波形跟著畫
  phasors: [{mag:1, phase:0, label:'V'}, {mag:0.7, phase:-60, label:'I'}]（相位用度）；sum: true＝畫合成（頭尾相接）；wave: false＝不畫右邊波形；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：相量 label、"sum"；speed: 動畫速度倍率（預設 1）
- **fourier**（自動排版）傅立葉級數：方波、鋸齒波、三角波用前 N 項正弦相加逼近（係數由程式算），可畫出每一項與頻譜；step 逐項加上去
  wave: 'square'｜'saw'｜'triangle'；terms: 用到第幾個諧波（預設 7）；parts: true＝也畫出各項；spectrum: true＝下方畫振幅頻譜；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'target'、'sum'、'spectrum'
- **slopefield**（自動排版）一階微分方程 dy/dx = f(x, y) 的斜率場，給初始值時解曲線由程式用 RK4 算出（例 'x - y'、'y*(1-y)'、'-2*x*y'）
  f: dy/dx 的式子，例 'x - y'；x: [最小, 最大]（預設 [-3,3]）；y: [最小, 最大]（預設 [-3,3]）；init: 初始點 [[0,1],[0,-1]]（每個點一條解曲線）；grid: 格子密度（預設 17）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'field'、'sol0'、'sol1'…
- **complexplane**（自動排版）複數平面：點或向量 z = a+bi，程式算出模 |z|、幅角、極式；op 'add'／'mul'／'conj'／'powers' 把運算畫出來（乘法＝長度相乘、角度相加）
  z: ['3+4i', '1-2i'] 或 ['2∠30°']；op: 'add'｜'mul'｜'conj'｜'powers'（z 的 1~6 次方）｜'roots'（zⁿ=1 的 n 個根，配 n）；n: roots 用的 n；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'z1'、'z2'、'result'
- **convolution**（自動排版）摺積 y(t) = ∫ f(τ) g(t−τ) dτ：g 翻轉後滑過 f，重疊部分的面積就是 y(t)，下方曲線由程式數值積分畫出。會動：{run:id} 滑動
  f: 'rect'｜'tri'｜'exp'｜'step'；g: 同上；t: 靜態圖顯示的 t（預設 0.6）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'f'、'g'、'product'、'y'；speed: 動畫速度倍率（預設 1）

## 演員：工程（力學與控制）
- **beam**（自動排版）樑：簡支或懸臂，集中力、均布力、力矩；支承反力、剪力圖 V(x)、彎矩圖 M(x)、最大值位置全部由程式算並畫在樑下方
  L: 樑長 m（預設 6）；support: 'simple' 簡支（預設，兩端）｜'cantilever' 懸臂（左端固定）｜[a, b] 兩個支承位置；loads: [{P:10, at:2}（向下 kN）, {w:2, from:0, to:6}（kN/m）, {M:5, at:3}（逆時針 kN·m）]；diagrams: false＝只畫樑；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'beam'、'shear'、'moment'、'reactions'
- **blockdiagram**（自動排版）控制系統方塊圖：前向路徑的方塊、加總點、回授方塊，自動接線排版，閉迴路轉移函數 T(s) = G/(1+GH) 由程式寫出
  forward: 前向方塊 ['K', 'G(s)'] 或 ['控制器','受控體']；feedback: 回授方塊 'H(s)'（省略＝單位回授 1，false＝開迴路）；input: 'R(s)'；output: 'C(s)'；disturbance: 干擾 'D(s)'（選用，加在最後一個方塊前）；sign: '-'（負回授，預設）｜'+'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：方塊名稱、"feedback"
- **gears**（自動排版）齒輪系：一串互相咬合的齒輪（給齒數），每個的轉速、轉向、齒輪比由程式算（ω₁N₁ = ω₂N₂，相鄰反向）。會動：{run:id} 齒輪轉起來
  teeth: 各齒輪齒數 [12, 24, 18]（2–4 個）；rpm: 第一個的轉速 rpm（預設 60）；torque: 第一個的輸入扭矩 N·m（選用，算輸出扭矩）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'g1'、'g2'…；speed: 動畫速度倍率（預設 1）
- **stressstrain**（自動排版）應力–應變曲線：低碳鋼、鋁、脆性材料；彈性區、降伏點、應變硬化、頸縮、極限強度、斷裂點與楊氏係數 E 由程式標出；可比較多種材料
  material: 'steel'｜'aluminum'｜'brittle'（或陣列比較）；mark: false＝不標各點；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'elastic'、'yield'、'uts'、'fracture'

## 演員：地球科學
- **earthlayers**（自動排版）地球內部剖面：地殼、地函、外核、內核（比例照真實厚度），深度、狀態（固／液）、溫度由程式標好；waves:true 加 P 波、S 波與陰影區
  waves: true＝畫地震波路徑與陰影區；detail: true＝加岩石圈、軟流圈；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'地殼'、'地函'、'外核'、'內核'
- **atmosphere**（自動排版）大氣分層：對流層、平流層、中氣層、增溫層，溫度隨高度的曲線（依標準大氣）、臭氧層、各層特徵由程式畫好
  features: false＝不列特徵；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'對流層'、'平流層'、'中氣層'、'增溫層'、'臭氧層'
- **plates**（自動排版）板塊邊界剖面：張裂（中洋脊）、聚合（海洋隱沒到大陸下、形成海溝與火山）、錯動（轉形斷層，俯視），箭頭、地函對流、地名特徵由程式畫
  kind: 'divergent' 張裂｜'convergent' 聚合（預設）｜'continental' 陸陸碰撞｜'transform' 錯動；examples: true（預設）＝附上實例；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'plateA'、'plateB'、'magma'

## 演員：天文
- **moonphase**（自動排版）月相：太陽光從右邊照來，月球繞地球 8 個位置（一半被照亮），外圈畫出從地球看到的樣子與名稱（新月、上弦、滿月、下弦…）。會動：{run:id} 月球繞一圈，右下角顯示當下月相
  highlight: 強調某個月相 '上弦月'；view: false＝不畫外圈的地球視角；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：月相名稱，例 '滿月'；speed: 動畫速度倍率（預設 1）
- **seasons**（自動排版）四季成因：地球繞太陽公轉時地軸傾斜 23.5° 且方向不變，四個位置標夏至、秋分、冬至、春分，北半球受陽光直射的緯度與晝夜長短由程式標出
  focus: 'summer'｜'winter'（另畫一張放大的光照圖）；hemisphere: 'north'（預設）｜'south'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'夏至'、'秋分'、'冬至'、'春分'
- **solarsystem**（自動排版）太陽系：八大行星依序排列，大小與距離用壓縮比例（程式自動調整，標出實際距離 AU 與公轉週期）；orbits:true 畫成軌道俯視圖，會動
  orbits: true＝軌道俯視圖（會動）；only: 只畫前幾個 'inner'（內行星）；info: false＝不標數據；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：行星名稱；speed: 動畫速度倍率（預設 1）
- **kepler**（自動排版）克卜勒定律：橢圓軌道（太陽在焦點）、相同時間掃過相同面積（近日點快、遠日點慢），位置用克卜勒方程式算。會動：{run:id} 行星依真實速度變化繞行
  e: 離心率 0–0.9（預設 0.6）；sectors: 畫幾塊等時間面積（預設 2）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'orbit'、'sun'、'sector'；speed: 動畫速度倍率（預設 1）
- **stellar**（自動排版）恆星的一生：依初始質量分兩條路線（類太陽：紅巨星→行星狀星雲→白矮星；大質量：紅超巨星→超新星→中子星或黑洞），大小顏色由程式畫；hr:true 改畫赫羅圖（主序帶、巨星、白矮星區）
  hr: true＝赫羅圖；mark: 赫羅圖上要標的星 [{name:'太陽', T:5800, L:1}]；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'low'、'high'、各階段名稱

## 演員：國文
- **poem**（自動排版）詩詞：直排（由右到左）或橫排，每句一行，偶數句句尾的韻腳由程式標色；可在某些字旁加注解
  text: 全文，用，。分句：'床前明月光，疑是地上霜。舉頭望明月，低頭思故鄉。'；title: 題目；author: 作者；vertical: false＝橫排（預設直排）；notes: {'疑':'懷疑、好像', '霜':'白色的霜'}（字或詞旁的小注）；rhyme: false＝不標韻腳；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'line1'…、'rhyme'、注解的字
- **gloss**（自動排版）文言文逐字注釋：原文橫排，指定的字詞底下畫線並用引線把解釋排在下方（自動錯開不重疊），最後可附白話翻譯
  text: 原文 '學而時習之，不亦說乎'；notes: {'時':'按時', '習':'複習', '說':'同「悅」，高興'}；translation: 白話翻譯（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：注釋的字詞、"translation"

## 演員：英文
- **sentence**（自動排版）句子成分分析：每個詞組底下標上主詞 S、動詞 V、受詞 O、補語 C、修飾 M（顏色區分），修飾語可畫箭頭指向被修飾的詞；可放句型名稱。任何語言都適用
  parts: [['The tall boy','S'], ['gave','V'], ['me','IO'], ['a book','DO'], ['yesterday','M']]；pattern: 句型名稱（選用）'S + V + IO + DO'；mods: 修飾關係 [[修飾語序號, 被修飾序號]]（從 0 開始）；translation: 翻譯（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：詞組文字
- **wordparts**（自動排版）單字拆解：字首、字根、字尾分色方塊，各自的意思寫在下方，合起來的意思寫在最下面；可附同字根的其他單字
  word: 'unbelievable'；parts: [['un','不','prefix'], ['believ','相信','root'], ['able','能夠…的','suffix']]；meaning: 整個字的意思 '難以置信的'；related: 同字根單字 ['believer','disbelief']；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'prefix'、'root'、'suffix'
- **tenses**（自動排版）時態時間軸：過去、現在、未來一條線，每個時態的動作範圍（一點、持續、從過去到現在）由程式畫在軸上並附例句；可同時比較幾個時態
  tenses: ['simple past', 'present perfect']（英文名稱）；examples: 例句 {'present perfect':'I have lived here for 3 years.'}；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：時態名稱

## 演員：語言學
- **syntaxtree**（自動排版）句法樹：用括號表示法 '[S [NP the cat] [VP sat [PP on [NP the mat]]]]'，程式排版（字都在最底下一排、節點在子節點正上方）
  tree: 括號表示法字串；triangle: true＝最底層的詞組用三角形省略；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：節點標籤，例 "VP"
- **vowelchart**（自動排版）國際音標母音圖（梯形）：前／央／後、高／中／低，圓唇在右；給要標的母音（或語言 english 預設一組），位置由程式查表放好
  vowels: ['i','ɪ','e','æ','ʌ','ɑ','ɔ','u']（不給＝全部）；hl: 要強調的母音；lang: 'english'＝標出英語母音；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）

## 演員：外語（日、韓、西、法、德…）
- **conjugation**（自動排版）動詞變化表：給動詞與各人稱（可多個時態欄）的形式，程式自動找出共同詞幹，把變化的詞尾上色，一眼看出規則
  verb: 'hablar'；lang: '西班牙文'；persons: ['yo','tú','él/ella','nosotros','vosotros','ellos']；forms: {'現在式':['hablo','hablas','habla','hablamos','habláis','hablan'], '過去式':[…]}；meaning: '說'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：時態名稱
- **kana**（自動排版）日文五十音表（平假名或片假名），羅馬拼音由程式產生；可強調某幾行（例 か行）或某些字
  kind: 'hira' 平假名（預設）｜'kata' 片假名｜'both'；rows: 只顯示某幾行 ['a','k','s']（選用）；hl: 強調的字 ['し','つ']；romaji: false＝不標拼音；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）
- **hangul**（自動排版）韓文拼字：每個字拆成初聲＋中聲（＋終聲）字母，或把字母組成字（用 Unicode 規則由程式算），附羅馬拼音
  word: 要拆解的韓文 '한국어'；build: 要組合的字母 [['ㅎ','ㅏ','ㄴ']]（選用）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：每個字

## 演員：歷史
- **dynasty**（自動排版）朝代／時期長條：寬度依實際年數比例，重疊的時期自動分到上下層；可用 preset（china 中國、taiwan 台灣、europe 歐洲、japan 日本）或自己給，events 標事件年份
  preset: 'china'｜'taiwan'｜'europe'｜'japan'；periods: [['唐',618,907], ['宋',960,1279]]（年份，西元前用負數）；from: 只畫這年以後；to: 只畫這年以前；events: [[1911,'辛亥革命']]；hl: 要強調的時期；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）

## 演員：地理
- **climograph**（自動排版）氣候圖：12 個月的平均氣溫（折線，左軸）與降水量（長條，右軸），年均溫、年雨量、溫差由程式算，並大略判斷氣候類型
  temp: 月均溫 12 個 °C；rain: 月雨量 12 個 mm；place: 地名；south: true＝南半球；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'temp'、'rain'
- **poppyramid**（自動排版）人口金字塔：各年齡層男（左）女（右）人口比例，扶養比、老化指數、類型（擴張型、穩定型、收縮型）由程式算
  male: 各年齡層男性比例或人數（由年輕到老，每 5 或 10 歲一組）；female: 女性；groups: 年齡標籤 ['0-9','10-19',…]（選用）；title: 地區與年份；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'male'、'female'
- **contour**（自動排版）等高線地形圖：給幾座山（位置、高度、寬度），程式算出等高線（線越密坡越陡），並沿一條線畫出地形剖面圖
  hills: [{x:0.3,y:0.4,h:800,r:0.2}, …]（x、y 在 0–1）；interval: 等高距 m（預設 100）；section: 剖面線 [[0,0.4],[1,0.4]]（預設水平穿過第一座山）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'map'、'section'
- **globe**（自動排版）地球儀：經緯線（正射投影，可轉角度），赤道、回歸線、極圈，標出指定的地點（緯度、經度）；可顯示兩地的經度差＝時差
  places: [{name:'台北', lat:25, lon:121.5}, {name:'倫敦', lat:51.5, lon:0}]；center: 面向的經度（預設第一個地點）；tilt: 往北傾斜的角度（預設 20）；lines: false＝不標特殊緯線；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：地名

## 演員：經濟
- **supplydemand**（自動排版）供需圖：需求 P = a − bQ、供給 P = c + dQ，均衡價量、消費者剩餘、生產者剩餘由程式算並塗色；可畫需求或供給移動、價格上限／下限造成的短缺或過剩
  demand: [a, b]（預設 [10, 1]）；supply: [c, d]（預設 [2, 1]）；shift: {supply: 2} 供給增加（右移）、{demand: -2} 需求減少（左移）：正數＝增加，畫新線與新均衡；ceiling: 價格上限；floor: 價格下限；surplus: false＝不塗剩餘；labels: {x:'數量', y:'價格'}；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'demand'、'supply'、'cs'、'ps'、'eq'
- **ppf**（自動排版）生產可能曲線：凹向原點的曲線，標出有效率（曲線上）、無效率（內部）、無法達成（外部）的點，兩點間的機會成本由程式算；grow:true 畫經濟成長外移
  goods: ['A 產品','B 產品']；max: [A 最多, B 最多]（預設 [100, 80]）；points: [{a:60, b:50, label:'P'}]；grow: true＝曲線外移；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'curve'、點的 label
- **costcurves**（自動排版）廠商成本曲線：邊際成本 MC、平均總成本 ATC、平均變動成本 AVC（由總成本函數算），MC 穿過 ATC 與 AVC 的最低點自動標出；給價格時標出利潤最大產量與利潤／虧損
  fc: 固定成本（預設 100）；vc: 變動成本 [a, b, c]：VC = aQ − bQ² + cQ³（預設 [20, 2, 0.1]）；price: 市場價格（選用，完全競爭）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'MC'、'ATC'、'AVC'、'profit'

## 演員：美術與繪畫
- **colorwheel**（自動排版）色相環（12 色，真實顏色）：給主色與配色法，程式算出互補、類似、三角、分裂互補、四角配色的位置並連線；也可顯示明度／彩度變化
  base: 主色序號 0–11 或名稱（紅、橙、黃…）；scheme: 'complementary' 互補｜'analogous' 類似｜'triadic' 三角｜'split' 分裂互補｜'tetradic' 四角｜'none'；tints: true＝下方畫主色的明度、彩度變化；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'wheel'、'scheme'
- **perspective**（自動排版）透視畫法：一點或兩點透視的箱子，地平線、消失點、輔助線由程式算好；step 分段：1 地平線與消失點 → 2 前緣 → 3 拉到消失點的線 → 4 完成的形體
  kind: 'one' 一點透視｜'two' 兩點透視（預設）；boxes: 箱子數（1–3）；horizon: 'high'｜'mid'｜'low'（視角高低）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'horizon'、'vp'、'guides'、'box'
- **shading**（自動排版）光影（素描五大調子）：給光源方向，球體或方塊的亮面、高光、中間調、明暗交界線、反光、投影位置由程式算出並用真實漸層畫出、逐項標示
  light: 光源方向角度（度，0＝右、90＝上；預設 135 左上）；form: 'sphere' 球（預設）｜'cube' 方塊；labels: false＝不標；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'高光'、'亮面'、'明暗交界線'、'反光'、'投影'
- **face**（自動排版）人臉比例輔助線：正面（或側面）的眼睛在一半高度、眼距＝一個眼寬、鼻底與耳朵、嘴角對齊瞳孔等比例線由程式畫好；step 分段：1 外形 → 2 比例線 → 3 五官
  view: 'front' 正面（預設）｜'side' 側面；notes: false＝不寫比例說明；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'guides'、'eyes'、'nose'、'mouth'、'ears'
- **composition**（自動排版）構圖：三分法格線與四個交點、黃金螺旋、對角線、中心構圖；給主體位置時程式判斷是否落在強點附近
  kind: 'thirds' 三分法（預設）｜'golden' 黃金螺旋｜'diagonal' 對角線｜'center' 中心；subject: 主體位置 [x, y]（0–1）；ratio: 畫面比例（預設 1.5）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'grid'、'subject'

## 演員：音樂
- **staff**（自動排版）五線譜：給音名（C4、F#5、Bb3…）或和弦／音階名稱，音符位置、加線、升降記號由程式算；chord:true 疊成和弦；可標音名與唱名
  notes: ['C4','E4','G4'] 或 chord:'C major' 或 scale:'G major'；clef: 'treble' 高音譜號（預設）｜'bass' 低音；stack: true＝疊成和弦（同時發聲）；names: 'letter' 音名（預設）｜'solfege' 唱名｜false；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：音名
- **keyboard**（自動排版）鋼琴鍵盤：給和弦（C major、Am7、G7…）或音階（D minor、A pentatonic…）或直接給音，組成音由程式算出並在琴鍵上標色、寫出音名與音程（全音／半音）
  chord: 'C major'、'Am'、'G7'；scale: 'D major'、'A minor'；notes: ['C4','E4','G4']；octaves: 顯示幾個八度（預設 2）；from: 起始音 'C4'；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：音名
- **fifths**（自動排版）五度圈：12 個大調（外圈）與關係小調（內圈）、調號的升降記號數；給一個調時程式標出它的屬調、下屬調、關係小調
  key: 要強調的調 'G'；signatures: false＝不寫調號；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：調名
- **rhythm**（自動排版）節奏：給一串音符時值（w 全、h 二分、q 四分、e 八分、s 十六分、加 . 附點、r 休止），程式依拍號分小節、畫出比例長度的格子與數拍（1 & 2 &），檢查每小節拍數
  notes: ['q','q','e','e','q', 'h','h']；time: 拍號 '4/4'（預設）；count: false＝不寫數拍；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'bar1'…

## 演員：程式設計（圖論、程式追蹤）
- **graph**（自動排版）圖：給邊（可加權重、有向），節點位置由程式排（圓形或力導向），algo 可算 BFS、DFS 走訪順序或 Dijkstra／最短路徑，並用 step 一步一步亮起來
  edges: [['A','B',4], ['A','C',2], ['B','D',5]]（第三個數字＝權重，可省略）；directed: true＝有向圖；algo: 'bfs'｜'dfs'｜'dijkstra'｜'mst'（最小生成樹）；start: 起點 'A'；end: 終點（dijkstra 用）；layout: 'circle'｜'force'（預設自動）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：節點名稱、'path'
- **code**（自動排版）程式碼面板：等寬字、行號、關鍵字上色，箭頭指出正在執行的行，右邊變數表顯示目前的值（輸出也可以放）。要逐步執行時用多個 step 的 set 改 line 與 vars
  code: 程式碼（\n 換行，最多 24 行）；line: 目前執行到第幾行（從 1 開始）；vars: {i: 2, total: 3}；output: 輸出（選用）；lang: 'python'（只影響標題）；step: 分段出現：先只顯示第 1 段，之後 {set:id, step:2}…（預設全部顯示）；hl: 強調某部分：'L3'（第 3 行）、'vars'、'output'

## 動作：通用
- **show** 讓演員出現
  show: id 或 id 陣列；how: 'write'（預設，描邊再填色）｜'fade'｜'pop'（彈出）｜'slide'（從下方滑入）｜'drop'（掉下來彈一下）；dur: 秒；lag: 多個演員之間的間隔秒數
- **hide** 讓演員消失
  hide: id 或 id 陣列；how: 'fade'（預設）｜'shrink'（縮小消失）；dur: 秒
- **spotlight** 聚光：指定的演員保持明亮，其他全部變暗。講到哪裡就亮哪裡。{spotlight:'off'} 全部恢復
  spotlight: id、id 陣列，或 'off'；dim: 其他演員的亮度（預設 0.22）；dur: 秒
- **burst** 從演員身上噴出一圈彩色粒子（答對了、重點出現時用，不要濫用）
  burst: id 或 id 陣列；dur: 秒（預設 1.1）
- **move** 移動（世界座標）
  move: id；to: [x,y] 絕對位置；by: [dx,dy] 相對位移；dur: 秒（預設 1）；ease: 'smooth'｜'linear'｜'out'｜'in'｜'back'｜'bounce'；arc: 弧形路徑的高度
- **rotate** 旋轉（度，逆時針為正）
  rotate: id；to: 角度；by: 相對角度；dur: 秒
- **scale** 縮放
  scale: id；to: 倍率；dur: 秒
- **set** 改演員的屬性（數值會平滑過渡，例如切線的 x、黎曼和的 n）
  set: id；<屬性>: 新值；dur: 秒；ease: 緩動
- **highlight** 強調：外框亮一下（整個演員會輕微放大）。可指定部位：'樹id.節點值'
  highlight: id、'id.部位' 或陣列；dur: 秒
- **frame** 畫一個留著不消失的外框，框住演員或它的某個部位（框的位置由引擎照真實外框算，含留白）。off:true 拿掉
  frame: id 或 'id.部位'（例如 'tree.B'、'heap.3'、'pq.A'）；off: true 拿掉外框
- **pulse** 脈動一下（不亮框）
  pulse: id 或 id 陣列
- **shake** 左右抖動
  shake: id；amp: 幅度（世界單位，預設 0.08）
- **recolor** 換顏色（只能用主題色名）
  recolor: id；color: 色名
- **wait** 停一下
  wait: 秒
- **focus** 鏡頭推近到某些演員（"all" 回到全景）
  focus: id、id 陣列或 'all'；pad: 留白比例（預設 0.25）；dur: 秒
- **retext** 把 text／formula 的內容換掉（淡出→換→淡入；版面會預留最大的那個大小）
  retext: id；text: 新內容
- **run** 讓會自己動的演員（wave、flowfield、電流、流體、軌道…說明裡寫「會動」的）的時間往前走
  run: id 或 id 陣列；dur: 跑幾秒（預設 4）；speed: 時間流速（預設 1；0.5 慢動作）

## 動作：微積分
- **morph** 讓函數圖形平滑變形成另一個函數（例如 sin(x) 變成 sin(2x)、泰勒多項式一項一項逼近）
  morph: plot id；fn: 新的函數；dur: 秒

## 動作：物理
- **drive** 等速直線運動
  drive: id；v: 速度 m/s（負的往左）；dur: 秒；to: 或是給終點 x（自動算時間）
- **accelerate** 等加速度直線運動（x = x₀ + v₀t + ½at²）
  accelerate: id；a: 加速度 m/s²；v0: 初速（預設延續目前速度）；dur: 秒
- **launch** 拋體運動（真的拋物線，落到 ground 高度為止，並畫出虛線軌跡）
  launch: id；v: [vx, vy] 或用 speed＋angle；speed: 初速大小；angle: 仰角（度）；g: 重力加速度（預設 9.8）；ground: 落地高度（預設：球的半徑或 0）；trail: false 不畫軌跡
- **collide** 一維碰撞：兩個東西以各自的速度接近，引擎算出剛好碰到的時刻與碰後速度（動量守恆），並加上火花與震動
  collide: [左邊的id, 右邊的id]；v: [v₁, v₂] 碰前速度 m/s；e: 恢復係數：1 完全彈性、0 完全非彈性（黏在一起）、0~1 之間；after: 碰後再演幾秒（預設 1.5）；m: [m₁, m₂]（預設用演員的 mass）
- **oscillate** 簡諧運動：先拉到振幅處，再放手振盪（x = x₀ + A cos ωt）
  oscillate: id；amp: 振幅（公尺）；period: 週期（秒）；cycles: 幾個週期（預設 3）；damping: 阻尼（0 不衰減）；axis: 'x'（預設）｜'y'
- **swing** 單擺擺動（θ = θ₀ cos ωt）
  swing: 單擺 id；amp: 最大擺角（度）；period: 週期（秒，預設依擺長算 2π√(L/g)）；cycles: 幾個週期（預設 3）
- **slide** 沿斜面滑動（預設等加速往下滑）
  slide: id；on: 斜面 id；to: 終點（沿斜面距離 s）；dur: 秒；ease: 'in' 加速（預設）｜'linear' 等速
- **spin** 原地旋轉。對 skater：給 arms 就邊轉邊收手／張手，轉速依角動量守恆 Iω = 常數 自動變快變慢
  spin: id；turns: 轉幾圈（負的順時針；skater 不用給）；dur: 秒；arms: skater 專用：手要變成多開 0~1；omega: skater 專用：這一段開始時的轉速（圈/秒；不給就延續上一段，一開始預設 0.5）

## 動作：數位邏輯
- **signal** 改 circuit 的輸入值；引擎算出每個閘的新輸出，訊號沿著線一級一級傳過去
  signal: circuit 的 id；set: {A:1, B:0}（沒寫的輸入不變）；dur: 整段傳遞秒數（預設依層數）

## 動作：計概／程式
- **swap** 交換陣列的兩格（一個從上面繞、一個從下面繞）
  swap: array id；i: 位置；j: 位置；dur: 秒
- **compare** 比較兩格（暫時亮起來）
  compare: array id；i: 位置；j: 位置
- **mark** 把某幾格標上顏色（例如排好的標 green；color:null 取消）
  mark: array id；i: 位置或位置陣列；color: 色名
- **write** 改陣列某一格的值
  write: array id；i: 位置；value: 新值
- **pointer** 陣列下方的指標（i、j、low、high…），第一次出現會淡入，之後滑到新位置；at:null 收起來
  pointer: array id；name: 指標名稱；at: 指到第幾格
- **push** 推入堆疊
  push: stack id；value: 值
- **enqueue** 排進佇列尾端
  enqueue: queue id；value: 值
- **pop** 從堆疊頂端取出
  pop: stack id
- **dequeue** 佇列最前面的離開，其餘往前遞補
  dequeue: queue id
- **insert** 放進優先佇列或堆積。堆積：放到最後一格後自動比較、上浮。優先佇列：先出現在隊伍上方，滑到該排的位置，後面的讓開，再落進去
  insert: pqueue 或 heap 的 id；value: 名稱／數值；note: pqueue：說明（選用）；pri: pqueue：優先度
- **extract** 取出最優先的。堆積：根離開、最後一個補上、自動下沉。優先佇列：最前面離開，其餘遞補
  extract: pqueue 或 heap 的 id
- **visit** 依序走訪樹的節點（一個一個亮起來並留下顏色）
  visit: tree id；nodes: 節點的值（或 id）陣列，依走訪順序；color: 留下的顏色（預設 accent）；gap: 每個節點間隔秒數
- **setbits** 改 bits 的值；有變的位元會翻面
  setbits: bits id；value: '0110' 或數字

## 動作：線性代數
- **transform** 對 plane 套用矩陣（從目前的狀態平滑變到新矩陣；compose:true 表示「再乘上去」）
  transform: plane id；matrix: [[a,b],[c,d]]；compose: true：新矩陣 × 目前矩陣；dur: 秒（預設 2）
- **setmatrix** 把 matrix 的內容換成新的（列運算的結果）。有變的數字會淡出再淡入並短暫變色
  setmatrix: matrix id；rows: 新的二維陣列；hlRow: 同時標出哪一列（選用）；dur: 秒

## 動作：立體（3D）
- **orbit** 轉動 3D 視角（平滑）
  orbit: space3d id；yaw: 水平轉到幾度（或用 by 轉多少度）；by: 再轉幾度（例如 360 轉一圈）；pitch: 俯視角轉到幾度；zoom: 縮放到多少；dur: 秒
- **grow** 讓 3D 物件長出來：曲面從平面升起、旋轉體掃出來、向量伸出去。物件要先寫 k:0。寫法 'space3d的id.物件id'
  grow: '視窗id.物件id'（物件沒有 id 就用它的順序 0、1、2…）；to: 長到多少（0~1，預設 1）；dur: 秒

