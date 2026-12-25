/* 名字有標、但位置／方向／數值／順序畫錯（12/25 晚）。假圖，不連 AI。node mixa/test/wrong.js [資料檔.json]
   每題：[科目：說明, 老師寫的 have, 圖, 期待]；期待：fix＝程式直接改正，wrong＝退回重畫，ok＝不能動它 */
const { open, sleep } = require('../../app/test/h');
const F = (...f) => ({ kind: 'forces', body: 'box', forces: f.map(([dir, mag, label]) => ({ dir, mag, label })) }), C = (...c) => ({ kind: 'compare', cols: c.map(([title, ...items]) => ({ title, items })) }), B = (...b) => ({ kind: 'bars', items: b.map(([label, v, color]) => ({ label, v, ...(color ? { color } : {}) })) });
const P6 = { A: [0, 0], B: [1, 0], C: [2, 0], D: [2, 1], E: [1, 1], F: [0, 1] }, NL = { A: '', B: '', C: '', D: '', E: '', F: '' }, two = (l, r) => ({ kind: 'geo', points: P6, labels: NL, polys: [{ pts: ['A', 'B', 'E', 'F'], label: l }, { pts: ['B', 'C', 'D', 'E'], label: r }] });
const U = [
  ['物理：摩擦力方向反了', '箱子，往右箭頭標「推力」12 N，往左箭頭標「摩擦力」5 N', F(['right', 12, '推力'], ['right', 5, '摩擦力']), 'fix'],
  ['物理：對的', '箱子，往右箭頭標「推力」12 N，往左箭頭標「摩擦力」5 N', F(['right', 12, '推力'], ['left', 5, '摩擦力']), 'ok'],
  ['物理：兩個力的大小對調', '推力 = 12 N 向右，摩擦力 = 5 N 向左', F(['right', 5, '推力'], ['left', 12, '摩擦力']), 'fix'],
  ['物理：重力向上', '重力 mg 向下，正向力 N 向上', F(['up', 10, '重力'], ['down', 10, '正向力']), 'fix'],
  ['物理：斜向力有寫角度，不動', '拉力 F 斜向右上 30°，重力向下', F([30, 10, '拉力'], ['down', 10, '重力']), 'ok'],
  ['電路：電阻對調', '電池 V1 = 9 V，R1 = 100 Ω，R2 = 200 Ω 串聯', { kind: 'circuit', src: 'V1 n1 0 9V\nR1 n1 n2 200Ω\nR2 n2 0 100Ω' }, 'fix'],
  ['電路：單位不同但一樣大', 'R1 = 1 kΩ，R2 = 200 Ω', { kind: 'circuit', src: 'V1 n1 0 9V\nR1 n1 n2 1000\nR2 n2 0 200Ω' }, 'ok'],
  ['微積分：左右格標反', '兩個並排的正方形，左邊那格標「左格」，右邊那格標「右格」', two('右格', '左格'), 'wrong'],
  ['微積分：左右格對', '兩個並排的正方形，左邊那格標「左格」，右邊那格標「右格」', two('左格', '右格'), 'ok'],
  ['微積分：曲線走勢相反', '曲線 f 遞減，x 從 0 到 3', { kind: 'plot', curves: [{ id: 'f', f: 'exp(x)', label: 'f' }], x: [0, 3] }, 'wrong'],
  ['微積分：走勢對', '曲線 f 遞減，x 從 0 到 3', { kind: 'plot', curves: [{ id: 'f', f: 'exp(-x)', label: 'f' }], x: [0, 3] }, 'ok'],
  ['微積分：先增後減不判斷', '曲線 f 先遞增後遞減，頂點 (1,1)', { kind: 'plot', curves: [{ id: 'f', f: '2*x-x^2', label: 'f' }], x: [0, 2] }, 'ok'],
  ['微積分：開口反了', '拋物線 y 開口向下，頂點 (0,4)', { kind: 'plot', curves: [{ id: 'y', f: 'x^2+4', label: 'y' }], x: [-2, 2] }, 'wrong'],
  ['微積分：切點不在曲線上', '曲線 y = x^2，切點 (1,1)', { kind: 'plot', curves: [{ id: 'y', f: 'x^2', label: 'y' }], x: [0, 3], y: [0, 9], points: [{ at: [1, 2], label: '切點' }] }, 'wrong'],
  ['微積分：切點在曲線上', '曲線 y = x^2，切點 (1,1)', { kind: 'plot', curves: [{ id: 'y', f: 'x^2', label: 'y' }], x: [0, 3], y: [0, 9], points: [{ at: [1, 1], label: '切點' }] }, 'ok'],
  ['幾何：一個頂點放錯', '頂點 A (0,0)、B (4,0)、C (0,3)', { kind: 'geo', points: { A: [0, 0], B: [4, 0], C: [3, 0] }, polys: [{ pts: ['A', 'B', 'C'] }] }, 'fix'],
  ['幾何：整張縮小不算錯', '頂點 A (0,0)、B (4,0)、C (0,3)', { kind: 'geo', points: { A: [0, 0], B: [2, 0], C: [0, 1.5] }, polys: [{ pts: ['A', 'B', 'C'] }] }, 'ok'],
  ['幾何：角度標 60 畫 45', '三角形，角 A = 60°', { kind: 'geo', points: { A: [0, 0], B: [4, 0], C: [3, 3] }, polys: [{ pts: ['A', 'B', 'C'] }], angles: [{ at: 'A', from: 'B', to: 'C', label: '60°' }] }, 'wrong'],
  ['幾何：圓外的點畫在圓內', '圓 O 半徑 1，圓外一點 P', { kind: 'geo', points: { O: [0, 0], P: [.5, .2] }, circles: [{ c: 'O', r: 1 }] }, 'wrong'],
  ['化學：先後錯', '依序：滴定、變色、記錄體積', { kind: 'steps', items: ['變色', '滴定', '記錄體積'] }, 'wrong'],
  ['化學：先後對', '依序：滴定、變色、記錄體積', { kind: 'steps', items: ['滴定', '變色', '記錄體積'] }, 'ok'],
  ['生物：循環從別的地方開始可以', '循環順序：蒸發、凝結、降水、逕流', { kind: 'cycle', items: ['降水', '逕流', '蒸發', '凝結'] }, 'ok'],
  ['生物：對照放錯欄', '「動脈」：壁厚、血壓高；「靜脈」：有瓣膜、血壓低', C(['動脈', '壁厚', '有瓣膜'], ['靜脈', '血壓高', '血壓低']), 'wrong'],
  ['國文：對照對', '「譬喻」：用甲比乙、有喻詞；「借代」：用相關的事物代替', C(['譬喻', '用甲比乙', '有喻詞'], ['借代', '用相關的事物代替']), 'ok'],
  ['生物：心臟左右鏡像不判斷', '心臟剖面，左心房、右心房、左心室、右心室', { kind: 'scene', items: [{ id: 'a', dot: 'R', label: '右心房' }, { id: 'b', dot: 'L', label: '左心房' }] }, 'ok'],
  ['經濟：數值對調', '長條圖：需求 = 40，供給 = 60', B(['需求', 60], ['供給', 40]), 'fix'],
  ['統計：顏色跟老師說的不同', '長條圖：紅色「實驗組」= 8，藍色「對照組」= 5', B(['實驗組', 8, '藍'], ['對照組', 5, '紅']), 'fix'],
  ['數值在變化時不亂改', '長條圖：需求 從 40 變成 60', B(['需求', 60], ['供給', 40]), 'ok'],
  ['歷史：年代順序', '時間軸依序：1911 辛亥革命、1937 七七事變、1945 二戰結束', { kind: 'timeline', items: [{ t: '1937', label: '七七事變' }, { t: '1911', label: '辛亥革命' }, { t: '1945', label: '二戰結束' }] }, 'wrong'],
  ['情境：左右擺反', '左邊放「工廠」，右邊放「商店」，箭頭從工廠到商店', { kind: 'scene', layout: 'row', items: [{ id: 'b', icon: '商店', label: '商店' }, { id: 'a', icon: '工廠', label: '工廠' }], arrows: [{ from: 'a', to: 'b' }] }, 'wrong'],
  ['情境：左右對', '左邊放「工廠」，右邊放「商店」，箭頭從工廠到商店', { kind: 'scene', layout: 'row', items: [{ id: 'a', icon: '工廠', label: '工廠' }, { id: 'b', icon: '商店', label: '商店' }], arrows: [{ from: 'a', to: 'b' }] }, 'ok']];
(async () => { const L = process.argv[2] ? JSON.parse(require('fs').readFileSync(process.argv[2])) : U, a = await open({ quiet: 1, ls: { mic_sv: '0', mixa_arch: '1' } }); await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2500); /* 白板要打開，量得到位置 */ const bad = [], S = { fix: [0, 0], wrong: [0, 0], ok: [0, 0] }; let ms = 0;
  for (const [nm, have, p, w] of L) { const t = Date.now(), r = await a.L().evaluate(([h, p]) => __mixWrong(h, p), [have, p]); ms = Math.max(ms, Date.now() - t); const g = r.fix.length ? 'fix' : r.wrong.length ? 'wrong' : 'ok'; S[w][1]++; if (g === w || w !== 'ok' && g !== 'ok') S[w][0]++; else bad.push(nm + '：要 ' + w + '，得到 ' + g + ' ' + JSON.stringify([r.e, r.fix, r.wrong])); if (r.e) bad.push(nm + '：畫不出來 ' + r.e); if (w === 'fix' && r.wrong.length) bad.push(nm + '：改完還是錯 ' + JSON.stringify(r.wrong)); }
  /* 真 AI 那堂的圖全部對過一次：老師和圖說的一樣，不能被擋 */
  if (!process.argv[2]) { const D = require('./data/real-1225.json'); let n = 0; for (const t of D.turns) { const F = JSON.parse(t.tx).frames.filter(f => f.see); for (let i = 0; i < t.picks.length; i++) { const x = t.picks[i][t.picks[i].length - 1][1], m = x.match(/^\{"show":(\{.*?\}\})(?=,"|\}*,?")/), s = F[i] && F[i].see; let o = null; for (let e = x.length; e > 20 && !o; e--) try { o = JSON.parse(x.slice(0, e) + (x[e - 1] === '}' ? '' : '')); } catch (y) {} if (!o || !s || !o.show) continue; for (const id in o.show) { n++; const r = await a.L().evaluate(([h, p]) => __mixWrong(h, p), [typeof s.have === 'string' ? s.have : '', o.show[id]]); if (r.fix.length || r.wrong.length) console.log('那堂課被動到：', s.fig, JSON.stringify([r.fix, r.wrong]), String(s.have).slice(0, 160)); } } } console.log('那堂課 ' + n + ' 張圖'); }
  console.log('抓到的 ' + (S.fix[0] + S.wrong[0]) + '/' + (S.fix[1] + S.wrong[1]) + '，沒誤擋 ' + S.ok[0] + '/' + S.ok[1] + '，最慢一張 ' + ms + ' ms'); if (a.errs.length) bad.push(a.errs.join()); console.log(bad.length ? '有問題：\n' + bad.join('\n') : '全部通過'); await a.close(); process.exit(bad.length ? 1 : 0); })();
