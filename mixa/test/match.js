/* 圖和老師說的對不對得上（12/25 11:47 那堂課的圖直接拿來驗）。假 AI，不花錢。node mixa/test/match.js [全部範例也驗：all]
   看：4 N 畫成水平、兩條線疊住、標籤欄位不支援而不見、老師說到 dt 圖上沒有，都要擋；正常的圖不能被誤擋 */
const { open, sleep } = require('../../app/test/h'); const fs = require('fs'), path = require('path');
const G = { G: [0, 0], B: [6, 0], P: [1.5, 1.2], Q: [5.5, 1.2], R: [4.5, 1.2] }, LB = { G: '', B: '', P: '', Q: '', R: '' };
const BAD = [
  ['斜拉第一格：角的邊沒畫出來', { kind: 'geo', points: G, labels: LB, segs: [['G', 'B'], { from: 'G', to: 'B', label: '地面', arrow: false }], vecs: [{ from: 'P', len: 2.4, ang: 40, label: 'F = 5 N' }, { from: 'P', len: 3, ang: 0, label: '位移 2 m' }], angles: [{ at: 'P', from: 'Q', to: 'B', label: 'θ' }] }, []],
  ['斜拉第二格：4 N 是水平的', { kind: 'geo', points: G, labels: LB, segs: [{ from: 'P', to: 'R', label: '水平 3 N', dash: true }, { from: 'P', to: 'Q', label: '垂直 4 N', dash: true }], vecs: [{ from: 'P', len: 2.4, ang: 40, label: 'F = 5 N' }] }, []],
  ['小段的兩個邊：沒有直邊和 dt', { kind: 'geo', points: { P: [.5, .25], Q: [.6, .36], R: [.6, .25] }, labels: { P: '(0.5, 0.25)', Q: '(0.6, 0.36)' }, segs: [['P', 'R']] }, ['dt', '2t dt']],
  ['曲線切小段：老師說 dt、2t dt，圖上沒有', { kind: 'plot', x: [-.2, 1.2], y: [-.2, 1.2], curves: [{ id: 'f', f: 'x^2', label: 'y=x²' }] }, ['dt', '2t dt']],
  ['向量場沒標箭頭', { kind: 'plot', x: [0, 8], y: [0, 6], points: [{ at: [1, 1], label: '(1,1)' }] }, ['F(x,y)']]];
const GOOD = [
  ['直角三角形分力', { kind: 'geo', points: { O: [0, 0], A: [3, 0], C: [3, 4] }, labels: { O: '', A: '', C: '' }, segs: [{ from: 'O', to: 'A', label: '水平 3 N', arrow: true }, { from: 'A', to: 'C', label: '垂直 4 N', arrow: true }], vecs: [{ from: 'O', len: 5, ang: 53.13, label: 'F = 5 N' }], angles: [{ at: 'O', from: 'A', to: 'C', label: 'θ' }] }, ['F = 5 N', 'θ', '垂直 4 N']],
  ['小三角形', { kind: 'geo', points: { P: [0, 0], R: [3, 0], Q: [3, 3] }, labels: { P: '', Q: '', R: '' }, segs: [{ from: 'P', to: 'R', label: 'dt' }, { from: 'R', to: 'Q', label: '2t dt' }, { from: 'P', to: 'Q', label: 'dr' }], angles: [{ at: 'R', from: 'P', to: 'Q', right: true }] }, ['dt', '2t dt', 'dr']],
  ['推導', { kind: 'derive', steps: [{ l: 'F\\cdot dr', r: 't^2\\,dt+2t^2\\,dt' }, { r: '3t^2\\,dt' }] }, ['3t² dt']],
  ['拋體', { kind: 'projectile', v0: 20, angle: 30 }, []]];
(async () => { const a = await open({ quiet: 1, ls: { mic_sv: '0', mixa_arch: '1' } }), bad = []; a.st.claude = async () => JSON.stringify({ title: '一', frames: [{ say: '看。', see: { fig: '甲', want: '步驟', have: '一、二' } }] });
  await a.L().evaluate(() => document.querySelector('#vbtn').click()); await sleep(2000); a.say('教我積分怎麼算'); await sleep(6000);
  const t = (p, m) => a.L().evaluate(([p, m]) => __mixFigTry(p, m), [p, m]);
  for (const [n, p, m] of BAD) { const r = await t(p, m), hit = r.e || r.miss.length || r.lost.length; console.log((hit ? '擋下 ' : '漏掉 ') + n + '：' + (r.e || '少 ' + r.miss + ' 不見 ' + r.lost)); if (!hit) bad.push(n); }
  for (const [n, p, m] of GOOD) { const r = await t(p, m); if (r.e || r.miss.length || r.lost.length) { bad.push('誤擋 ' + n + '：' + JSON.stringify(r)); } }
  if (process.argv[2] === 'all') { const J = []; fs.readFileSync(path.join(__dirname, '../kinds.txt'), 'utf8').split('\n').forEach(l => { if (!l || /^(\/\/|==)/.test(l)) return; const q = l.split('¦').map(x => x.trim()), k = q[0].replace(/\{[\s\S]*$/, '').split('、')[0]; const m = (q[3] || '').match(/\{(?!\}).*\}$/); if (!m) return; m[0].split('｜').forEach(x => { try { J.push(Object.assign({ kind: k }, JSON.parse(x))); } catch (e) {} }); });
    let n = 0; const o = []; for (const p of J) { const r = await t(p, []); if (r.e || r.lost.length) { n++; o.push(p.kind + '：' + (r.e || r.lost.join('、'))); } } console.log(`說明書範例 ${J.length} 個，被擋 ${n} 個\n` + o.join('\n')); }
  console.log(bad.length ? '有問題：\n' + bad.join('\n') : '全部通過'); await a.close(); process.exit(bad.length ? 1 : 0); })();
