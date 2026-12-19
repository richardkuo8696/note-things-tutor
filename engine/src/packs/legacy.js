/* Kinema — 原本就有的學科也登記成學科包（關鍵字給 K.pickPacks 用） */
(function (K) {
  'use strict';
  const P = K.defPack;
  P('calculus', { name: '微積分', keys: ['微積分', '微分', '導數', '導函數', '積分', '極限', '切線', '割線', '黎曼', '羅必達', '泰勒', '級數', '連鎖律', '極值', '反導數', 'calculus', 'derivative', 'integral', 'limit', 'tangent', 'riemann', 'taylor', 'chain rule', '函數圖', '曲線下面積'] });
  P('physics', { name: '物理（力學）', keys: ['物理', '力學', '運動', '牛頓', '碰撞', '拋體', '速度', '加速度', '動量', '能量', '彈簧', '單擺', '摩擦', '斜面', '位移', '自由落體', '簡諧', '功', '轉動', '角位移', '角速度', '角加速度', '圓周運動', '等速圓周', '向心', '轉動慣量', '弧長', 'rotation', 'angular', 'circular motion', 'physics', 'force', 'momentum', 'velocity', 'acceleration', 'collision', 'pendulum', 'spring', 'projectile'], tip: '轉動、角位移、角速度、圓周運動一律用 rotation（給 dtheta、omega，角弧與 Δθ 由程式畫）；任何夾角用 angle 演員。' });
  P('logic', { name: '數位邏輯', keys: ['數位邏輯', '邏輯閘', '邏輯電路', '布林', '卡諾圖', 'k-map', 'k map', '卡諾', '真值表', '正反器', '多工器', '解碼器', '加法器', '時序', 'and閘', 'or閘', 'nand', 'nor', 'xor', 'flip-flop', 'boolean', 'karnaugh', 'kmap', 'logic gate', 'digital logic'], neg: ['卡諾循環', '卡諾熱機', '卡諾引擎'] });
  P('cs', { name: '計概／程式', keys: ['程式', '演算法', '資料結構', '排序', '堆疊', '佇列', '二元樹', '陣列', '遞迴', '計概', '計算機概論', '搜尋', '鏈結', '堆積', '雜湊', '二進位', 'stack', 'queue', 'array', 'sort', 'algorithm', 'binary', 'heap', 'tree', 'bst', 'recursion', 'python', 'c++', 'java', '迴圈'] });
  P('linalg', { name: '線性代數', keys: ['線性代數', '矩陣', '向量', '行列式', '特徵值', '特徵向量', '線性變換', '基底', '秩', '內積', 'linear algebra', 'matrix', 'vector', 'eigen', 'determinant', 'span'] });
  P('3d', { name: '立體（3D）', keys: ['3d', '立體', '三維', '空間圖形', '旋轉體', '曲面', '球體', '圓錐', '圓柱', '多面體', '可以轉', '3維'] });
})(Kinema);
