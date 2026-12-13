<!-- 這個檔案由 engine/tools/gen-catalog.js 自動產生，請勿手改 -->
# Kinema 演員與動作清單（v0.1.0）

這份內容也可以在執行時用 `Kinema.describe()`（全部）或 `Kinema.describe('physics')`（單科＋通用）取得，直接放進模型的系統提示。

# Kinema 場景格式
{ "title": "標題", "actors": [ {演員}, … ], "steps": [ { "caption": "字幕", "do": [ {動作}, … ] }, … ] }
- 演員沒給 at 的圖表類（text、table、array…）由引擎自動排版；世界類（火車、座標軸…）用世界座標，鏡頭自動取景。
- 沒被 show 點名的演員開場自動依序進場；要晚點出現就寫 "show": false，再用 {"show":"id"}。
- 同一步的動作同時進行（自動錯開 0.14 秒）；步驟加 "seq": true 則一個接一個。步驟加 "wait":"cue" 會停住等 player.next()。
- 顏色只能用色名：ink blue yellow green red teal gold purple grey、accent。文字可用 $TeX$ 與 **強調**。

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
  at: [x,y] 中心；w: 寬；h: 高；text: 框內文字；fill: 填色不透明度 0~1（預設 0.15；也可給色名。中性色 ink／grey 最多 0.18，不會變成一大塊白底）；radius: 圓角（世界單位）
- **circle**（世界座標）圓（世界單位），字會自動縮到圓內
  at: [x,y] 圓心；r: 半徑；text: 圓內文字；fill: 填色不透明度（預設 0.15）
- **dot**（世界座標）點（大小固定為 px，不隨鏡頭縮放）。標籤用 label，會自動避開其他東西
  at: [x,y]；r: 半徑 px（預設 5）；label: 標籤
- **line**（世界座標）線段。端點可以是座標或演員（會跟著演員動）
  from: [x,y] 或 '演員id' 或 '演員id.錨點'；to: 同上；dash: true 畫虛線；label: 標籤
- **arrow**（世界座標）箭頭。端點寫演員 id 時自動停在外框邊緣
  both: true 雙向箭頭；from: [x,y] 或 '演員id' 或 '演員id.錨點'；to: 同上；dash: true 畫虛線；label: 標籤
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
- **run** 讓會自己動的演員（wave、flowfield）的時間往前走
  run: id 或 id 陣列；dur: 跑幾秒（預設 4）；speed: 時間流速（預設 1；0.5 慢動作）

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

