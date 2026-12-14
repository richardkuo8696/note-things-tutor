/* 學科包挑選檢查：node engine/test/route.js → 印出每句要畫的內容會挑到哪些包、給畫圖模型的說明有多長 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<html><body></body></html>'); await p.addScriptTag({ path: require('path').join(__dirname, '..', 'dist', 'kinema.js') });
  const r = await p.evaluate(() => {
    const K = window.Kinema, q = ['電路 串聯 並聯 電阻 求電流', '運算放大器 反相放大', '凸透鏡成像', '卡諾循環 效率', '狹義相對論 時間膨脹', '化學反應式平衡 丙烷燃燒', '細胞構造 粒線體', '孟德爾 遺傳 棋盤方格', '三角函數 單位圓', '餘弦定理 解三角形', '橢圓 焦點', '常態分配 標準差', '迴歸直線', '白努利定律 文氏管', '機翼 升力 攻角', '傅立葉級數 方波', '簡支樑 剪力彎矩', '控制系統 回授 方塊圖', '月相', '板塊 隱沒帶', '靜夜思 押韻', '論語 文言文 注釋', '英文 現在完成式', '句法樹 名詞片語', '西班牙文 動詞變化', '日文 五十音', '韓文', '唐朝 宋朝 朝代', '氣候圖 雨量', '供給 需求 均衡', '互補色 色相環', '兩點透視', '五線譜 C 大調', '鋼琴 和弦', 'Dijkstra 最短路徑', 'python 迴圈 追蹤', '微積分 導數 切線', '牛頓第二定律 斜面', 'K-map 化簡', '矩陣 線性變換', '心理學 馬斯洛 需求層次', '法律 三權分立', '烹飪 炒飯 步驟', '泡泡排序', '光合作用', '水循環'];
    const full = K.describe().length, base = K.describe(['concept']).length;
    const rows = q.map(t => { const ids = K.pickPacks(t); return [t, ids.join(','), K.describe(['concept'].concat(ids)).length]; });
    return { full, base, rows, packs: Object.keys(K.packs).length, actors: Object.keys(K.actors).length, list: K.packList().map(p => p.id + ':' + p.actors.length).join(' ') };
  });
  console.log('full', r.full, 'base', r.base, 'packs', r.packs, 'actors', r.actors); console.log(r.list); r.rows.forEach(x => console.log(x.join(' | ')));
  await b.close();
})();
