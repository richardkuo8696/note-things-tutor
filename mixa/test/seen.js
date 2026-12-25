/* 老師講的每一句，畫面上都要有（12/25 12:50 那堂 Green 定理，照當時的話和圖重播；再加別科）。假 AI，不花錢。node mixa/test/seen.js [截圖資料夾]
   一、逐句核對（seeChk）單獨驗：該擋的要擋、正常的不能誤擋。二、整堂重播：畫不出來 → 重畫一次 → 還是沒有就不照念；圖核對完才開口；下一段老師拿到的是實際畫面。 */
const { open, sleep } = require('../../app/test/h');
const FIELD = { kind: 'vector_field', F: ['-y', 'x'], range: 2 }, SQ = { kind: 'geo', points: { A: [0, 0], B: [1, 0], C: [1, 1], D: [0, 1] }, segs: [{ from: 'A', to: 'B', label: '下邊', arrow: true }, { from: 'B', to: 'C', label: '右邊', arrow: true }, { from: 'C', to: 'D', label: '上邊', arrow: true }, { from: 'D', to: 'A', label: '左邊', arrow: true }] };
/* [名稱, 話, at, 圖, 要擋的句（從 1 算）, 要補在旁邊的字] */
const U = [
  ['Green：先走下邊再走右邊，只有向量場', '先走下邊，y 是零，所以 P 是零。再走右邊，Q 等於一，得到一。', { 1: 'f1:下邊', 2: 'f1:右邊' }, FIELD, [1, 2], null],
  ['Green：向量場加方格路徑（那堂課 Haiku 的寫法）', '先走下邊，再走右邊，方向是逆時針。', { 1: 'f1:右邊' }, { ...FIELD, path: { square: [[0, 0], [1, 0], [1, 1], [0, 1]], label: 'C（逆時針）' } }, [], null],
  ['Green：方格四邊都有', '先走下邊，再走右邊。', { 1: 'f1:下邊' }, SQ, [], null],
  ['Haiku 亂說有', '沿著這條曲線往右走。', { 1: 'f1:曲線 C' }, FIELD, [1], null],
  ['P、Q 沒寫', '這次取 P 等於負 y，Q 等於 x。', { 1: '-' }, SQ, [], /P = −y.*Q = x/],
  ['結果沒寫', '四段相加，環繞量就是二。', { 1: '-' }, SQ, [], /= 2/],
  ['結果有寫', '四段相加，環繞量就是二。', { 1: 'f1:2' }, { kind: 'card', term: '環繞量', def: '0+1+1+0 = 2' }, [], false],
  ['物理：摩擦力箭頭沒畫', '看這支箭頭，摩擦力往左拉。', { 1: 'f1:摩擦力' }, { kind: 'text', src: ['F = 5 N'] }, [1], null],
  ['物理：有畫', '這支箭頭是推力，往右五牛頓。', { 1: 'f1:推力 5 N' }, { kind: 'geo', points: { O: [0, 0] }, vecs: [{ from: 'O', len: 5, ang: 0, label: '推力 5 N' }] }, [], false],
  ['電路：三角形的斜邊', '斜邊是五，對邊是三。', { 1: 'f1:斜邊' }, { kind: 'geo', points: { A: [0, 0], B: [4, 0], C: [4, 3] }, segs: [{ from: 'A', to: 'C', label: '斜邊 5' }] }, [1], null],
  ['化學：接話不擋', '好，我們接著看。', { 1: '-' }, { kind: 'text', src: ['NaCl'] }, [], false],
  ['國文：沒有圖形詞不擋', '這段話是在寫作者的無奈。', { 1: 'f1:無奈' }, { kind: 'card', term: '無奈', def: '想做卻做不到' }, [], false],
  ['微積分：這一小步 dt', '這一小步往右走 d t，往上走二 t d t。', { 1: 'f1:dt' }, { kind: 'geo', points: { P: [0, 0], R: [3, 0], Q: [3, 3] }, labels: { P: '', Q: '', R: '' }, segs: [{ from: 'P', to: 'R', label: 'dt' }, { from: 'R', to: 'Q', label: '2t dt' }] }, [], false],
  ['數學：二分之五有寫', '代入一減掉代入零，答案是二分之五。', { 1: '-' }, { kind: 'text', src: ['5/2'] }, [], false],
  ['電子：電流三毫安沒寫', '所以電流 I 等於三毫安。', { 1: '-' }, { kind: 'text', src: ['V = 6 V'] }, [], /I = 3 mA/],
  ['同一個符號換了值', '上邊的 y 是一，P 是負一，可是我們往左走，結果是正一。左邊的 x 是零，得到零。四段相加，環繞量就是二。', { 1: 'f1:上邊', 2: 'f1:左邊' }, { ...FIELD, note: 'P = 0', path: { square: 1 } }, [], /P = −1.*上邊 = 1.*左邊 = 0.*環繞量 = 2/],
  ['線代：A 乘 B', '矩陣 A 乘 B，得到 C。', { 1: 'f1:A' }, { kind: 'text', src: ['A', 'B'] }, [], /C/],
  ['等號左邊不算邊', '等號左邊是力，右邊是質量乘加速度。', { 1: 'f1:F = ma' }, { kind: 'text', src: ['F = ma'] }, [], false]];
(async () => { const a = await open({ quiet: 1, w: 1440, h: 860, ls: { mic_sv: '0', mixa_arch: '1' } }), bad = [], want = (x, m) => { if (!x) bad.push(m); }, seen = [], T = []; let n = 0, u3 = '', dead = 0;
  a.st.claude = async (b, k) => { const s = JSON.stringify(b.system || ''), u = JSON.stringify(b.messages);
    if (/稿子要跟畫面一致/.test(s)) { seen.push('fix'); return JSON.stringify({ 1: '', 2: '右邊那條線得到一。', 3: '看這條紅線。' }); }
    if (/家教白板的畫圖員/.test(s)) { if (b.max_tokens === 0) return ''; await sleep(500); const id = (u.match(/【(f\d+)：(?:新的圖|接著改)/g) || []).map(x => x.match(/f\d+/)[0])[0], again = /上一次畫的不能用/.test(u); seen.push(again ? 're' : 'pick');
      if (/四段相加/.test(u)) return JSON.stringify({ show: { [id]: again ? SQ : { ...FIELD, walk: { square: [[0, 0], [1, 0], [1, 1], [0, 1]], label: 'C（逆時針）' } } }, at: { 1: id + ':下邊', 2: id + ':右邊', 3: '+環繞量 = 2' } });
      if (/電子從左邊/.test(u)) return JSON.stringify({ show: { [id]: { kind: 'text', src: ['導線'] } }, at: { 1: id + ':箭頭', 2: '-' } });
      return JSON.stringify({ show: { [id]: SQ }, at: { 1: '-', 2: id + ':下邊' } }); }
    if (/只記錄，不教課/.test(s)) return JSON.stringify({ got: [], can: [], sec_done: false });
    if (/這次不用上課/.test(u)) return '{}';
    if (!/一對一語音家教，正在用說的上課，旁邊有一塊白板/.test(s) || k === 'warm' || b.max_tokens === 0) return null; n++; await sleep(400);
    if (n === 1) return JSON.stringify({ title: '小方格', plans: [{ name: '核心', secs: ['環繞量', '抵消', '公式'] }], pick: 1, frames: [{ say: '好，先看一個小方格。我們從下邊開始走一圈。', see: { fig: '小方格', want: '環繞量：沿著方格走一圈', have: '方格 (0,0)(1,0)(1,1)(0,1)，逆時針' } }, { say: '先走下邊，得到零。再走右邊，得到一。四段相加，環繞量就是二。', see: { fig: '小方格', want: '環繞量：在向量場裡走一圈', have: 'F=(-y,x)' } }] });
    u3 = u; return JSON.stringify({ title: '電流', frames: [{ say: '換一個例子。電子從左邊沿著這條導線往右走。', see: { fig: '導線', want: '電流：電子移動', have: '導線' } }] }); };
  await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000); a.say('教我平面 Green 定理'); await sleep(process.argv[2] ? 9000 : 7000);
  for (const [nm, say, at, p, H, S] of U) { const r = await a.L().evaluate(async ([say, at, p]) => { await __mixFigTry(p, []); const show = { f1: p }; return __mixSee(say, at, show, {}); }, [say, at, p]); const h = r.hard.map(x => x.i + 1).join(); const ok = h === H.join() && (S === null || (S === false ? !r.side.length : S.test(r.side.join('；')))); console.log((ok ? '對 ' : '錯 ') + nm + '：擋 [' + h + '] 旁邊 [' + r.side.join('；') + ']'); if (!ok) bad.push(nm); }
  if (process.argv[2]) await a.sh(process.argv[2] + '/green.png');
  await sleep(7000); if (process.argv[2]) await a.sh(process.argv[2] + '/green2.png');
  a.say('那電流呢'); await sleep(9000); if (process.argv[2]) await a.sh(process.argv[2] + '/wire.png');
  const r = await a.L().evaluate(() => ({ f: __mixFig(), l: __triLog.lines.slice() }));
  const L = r.l.filter(x => /挑圖|話圖|旁邊|同步|出錯/.test(x)); console.log(L.map(x => x.slice(0, 170)).join('\n')); console.log(seen.join(' '), JSON.stringify(r.f));
  want(seen.filter(x => x === 're').length >= 2, '圖形缺了沒有重畫'); want(r.f.why.some(x => /「walk」這個欄位/.test(x)), '沒抓到 path 沒畫出來'); want(L.some(x => /不照念.*電子從左邊/.test(x)), '電子那句沒被擋');
  want(/實際畫著/.test(u3) && /下邊/.test(u3), '下一段老師沒拿到實際畫面'); want(!a.errs.length, a.errs.join());
  console.log(bad.length ? '有問題：\n' + bad.join('\n') : '全部通過'); await a.close(); process.exit(bad.length ? 1 : 0); })();
