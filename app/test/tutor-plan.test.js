// 家教模式排課的計算。TZ=Asia/Taipei node app/test/tutor-plan.test.js
const A = require('assert'), P = require('../tutor-plan.js');
const now = new Date(2026, 11, 22, 21, 30).getTime(), wk = { 1: { t: '20:00', min: 40 }, 2: { t: '20:00', min: 40 }, 4: { t: '20:00', min: 40 } };   // 週二晚上
const base = (o = {}) => P.upgrade(Object.assign({ avail: wk, off: [], days: [], lessons: [], exams: [{ id: 'a', exam: '2027-01-12', subject: '微積分', scope: 'x', level: '' }] }, o));
const mk = (n, e = 'a') => Array.from({ length: n }, (_, i) => ({ id: e + i, e, t: e + '第' + i, secs: ['a', 'b'], sec: 0, done: 0, at: 0, min: 0 })), rv = e => Object.assign(P.review(), { id: 'r' + e, e });
const day = x => x.at ? P.ymd(x.at) : '-';
// 時段
let s = P.slots(base(), now); A.equal(P.ymd(s[0].at), '2026-12-22'); A.equal(P.ymd(s[s.length - 1].at), '2027-01-11'); A.equal(s.length, 9); A(s.every(x => [1, 2, 4].includes(new Date(x.at).getDay())));
A.equal(P.slots(base({ days: ['2026-12-22'] }), now).length, 8); A.equal(P.slots(base({ off: ['2026-12-24'] }), now).length, 8); A.equal(P.slots(base({ exams: [] }), now).length, 0); A.equal(P.slots(base({ exams: [{ id: 'a', exam: 'xx' }] }), now).length, 0); A(isNaN(P.day0('2026-02-30')));
A.deepEqual(P.shape(9), { max: 7, review: 1, spare: 1 }); A.equal(P.shape(0).max, 0); A.equal(P.shape(300).max, 24);
// 額度
let f = P.afford(s, { cap: { month: 100 }, month: '2026-12', used: 40 }, 50); A.equal(f.slots.length, 3); A.equal(P.afford(s, { cap: { day: 20 } }, 50).slots.length, 0); A.equal(P.afford(s, null, 50).slots.length, 9);
// 舊資料（只有一場考試）
let o = P.upgrade({ exam: '2027-01-12', subject: '微積分', scope: 's', level: 'l', avail: wk, off: [], days: [], lessons: [{ t: '舊', secs: ['a', 'b'], done: 0, at: 0 }] }); A.equal(o.exams.length, 1); A.equal(o.lessons[0].e, o.exams[0].id); A(o.lessons[0].id);
// 一場：照順序、總複習最後、漏課往後移、沒事不動
let p = base(); p.lessons = mk(7).concat(rv('a')); let r = P.assign(p, now, s); A.deepEqual(r, { miss: 0, spare: 1 }); A.equal(day(p.lessons[7]), '2027-01-11'); A.deepEqual(p.lessons.slice(0, 7).map(x => x.id), mk(7).map(x => x.id));
let snap = JSON.stringify(p.lessons); P.assign(p, now + 6e5, P.slots(p, now)); A.equal(JSON.stringify(p.lessons), snap, '沒事不可以動');
const t2 = new Date(2026, 11, 25, 9).getTime(); let m = JSON.parse(JSON.stringify(p)); r = P.assign(m, t2, P.slots(m, t2)); A.equal(r.miss, 1); m = JSON.parse(JSON.stringify(p)); m.lessons[0].done = t2; r = P.assign(m, t2, P.slots(m, t2)); A.equal(r.miss, 0); A.equal(P.next(m).id, 'a1'); A.equal(day(m.lessons[1]), '2026-12-28');
// 搬到空的一天：只有它動
const others = (q, id) => JSON.stringify(q.lessons.filter(x => x.id !== id).map(x => [x.id, x.at]).sort()); let b = others(p, 'a2'); A(P.move(p, now, 'a2', '2027-01-02')); A.equal(others(p, 'a2'), b); P.assign(p, now, P.slots(p, now)); A.equal(others(p, 'a2'), b); A.equal(day(p.lessons.find(x => x.id === 'a2')), '2027-01-02');
// 搬到有課的一天：對調
const d3 = day(p.lessons.find(x => x.id === 'a3')), d4 = day(p.lessons.find(x => x.id === 'a4')); A(P.move(p, now, 'a3', d4)); A.equal(day(p.lessons.find(x => x.id === 'a3')), d4); A.equal(day(p.lessons.find(x => x.id === 'a4')), d3);
A(!P.move(p, now, 'a3', '2026-12-21')); A(!P.move(p, now, 'a3', '2027-01-12'), '不能搬到考試當天或之後'); A(!P.move(p, now, 'a3', d4));
// 重新排：釘子放開後回到原本的順序；釘住的過期會自己放開
p.lessons.forEach(x => { x.pin = 0; }); r = P.arrange(p, now, P.slots(p, now)); A.equal(r.miss, 0); let q = base(); q.lessons = mk(3); P.assign(q, now, s); P.move(q, now, 'a0', '2026-12-23'); P.assign(q, t2, P.slots(q, t2)); A(q.lessons.every(x => x.at >= P.day0('2026-12-25'))); A.equal(q.lessons[0].id, 'a0');
// 兩科：都排得下、都在自己的考試前、穿插
const two = () => base({ avail: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, { t: '20:00', min: 40 }])), exams: [{ id: 'a', exam: '2027-01-12' }, { id: 'b', exam: '2027-01-05' }] });
q = two(); q.lessons = mk(9).concat(rv('a'), mk(6, 'b'), rv('b')); r = P.assign(q, now, P.slots(q, now)); A.equal(r.miss, 0); A(q.lessons.every(x => x.at && x.at < P.limit(q, x))); A.equal(day(q.lessons.find(x => x.id === 'rb')), '2027-01-04'); A.equal(day(q.lessons.find(x => x.id === 'ra')), '2027-01-11'); A(q.lessons.slice(0, 5).some(x => x.e === 'a') && q.lessons.slice(0, 5).some(x => x.e === 'b')); A.equal(new Set(q.lessons.map(day)).size, q.lessons.length);
for (const [na, nb] of [[1, 13], [20, 1], [7, 14], [14, 6], [0, 5]]) { q = two(); q.lessons = mk(na).concat(mk(nb, 'b')); const S = P.slots(q, now), nB = S.filter(x => x.at < P.day0('2027-01-05')).length; r = P.arrange(q, now, S); const best = Math.max(0, nb - nB) + Math.max(0, na - (S.length - Math.min(nb, nB))); A.equal(r.miss, best, '排不下的堂數不是最少 ' + na + ',' + nb); }
// 還能排幾堂：不擠掉別科
q = two(); q.lessons = mk(9); P.assign(q, now, P.slots(q, now)); const n = P.room(q, now, P.slots(q, now), 'b'); q.lessons = q.lessons.concat(mk(n, 'b')); A.equal(P.arrange(q, now, P.slots(q, now)).miss, 0); A(n > 3); A.equal(P.room(base(), now, s, 'a'), 9);
// 自己加一堂
q = base(); let x = P.add(q, now, '2026-12-26', '鏈鎖律 ', 'a'); A.equal(P.hm(x.at), '20:00'); let y = P.add(q, now, '2026-12-26', '第二堂', 'a'); A.equal(P.hm(y.at), '20:50'); A.equal(P.add(q, now, '2027-01-12', '太晚', 'a'), null); A(P.add(q, now, '2027-02-12', '沒考試', '')); A.equal(P.assign(q, now, P.slots(q, now)).miss, 0);
// 不叫 AI 就聽得懂的話
const H = (k, t) => P.hear(k, t, now); A.deepEqual(H('exam', '一月十二號考微積分，極限到連鎖律'), { exam: '2027-01-12', subject: '微積分', scope: '極限到連鎖律' }); A.deepEqual(H('exam', '1/12'), { exam: '2027-01-12' }); A.deepEqual(H('exam', '十二月三十號'), { exam: '2026-12-30' }); A.deepEqual(H('exam', '沒有考試'), { no_exam: true }); A.equal(H('exam', '下禮拜吧'), null); A.equal(H('exam', '二月三十號'), null);
A.deepEqual(H('scope', '微積分，極限到連鎖律'), { subject: '微積分', scope: '極限到連鎖律' }); A.equal(H('scope', '微積分連鎖律'), null); A.deepEqual(H('avail', '平日晚上八點').avail.map(x => x.d + x.t), ['120:00', '220:00', '320:00', '420:00', '520:00']); A.deepEqual(H('avail', '週一三五下午四點半').avail[0], { d: 1, t: '16:30', min: 40 }); A.equal(H('avail', '看情況'), null); A.equal(H('avail', '週一到週五晚上八點'), null);
A.deepEqual(H('change', '週三不行'), { drop: [3] }); A.deepEqual(H('change', '12/24 不行'.replace(' ', '')), { off: ['2026-12-24'] }); A.equal(H('change', '第三堂太難'), null);
A.equal(P.lessons({ lessons: [{ t: 'x', secs: ['只有一節'] }] }, 5), null); A.equal(P.lessons(null, 5), null);
console.log('家教排課 全部通過');
// 亂按測試：隨機搬課、加課、改考試日、時間流逝、改有空的日子，每一步都要成立
{ let seed = 7; const R = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let g = 0; g < 400; g++) { let t = new Date(2026, 11, 1 + R(40), R(24)).getTime(); const D = n => P.ymd(P.addDays(P.day0(P.ymd(t)), n)), q = base({ exams: [{ id: 'a', exam: D(5 + R(30)) }, { id: 'b', exam: D(3 + R(40)) }] }); q.lessons = mk(R(12)).concat(rv('a'), mk(R(8), 'b'), rv('b')); const ids = q.lessons.length; let extra = 0;
    for (let k = 0; k < 25; k++) { const pins = new Map(q.lessons.filter(x => x.pin && !x.done).map(x => [x.id, x.at])), op = R(7); let moved = null;
      if (op === 0) t = P.addDays(t, 1 + R(4)); else if (op === 1) q.exams[R(2)].exam = D(R(30) - 2); else if (op === 2) { moved = q.lessons[R(q.lessons.length)].id; const w = D(R(30) - 3), hit = q.lessons.filter(x => !x.done && x.at && P.ymd(x.at) === w); P.move(q, t, moved, w); hit.forEach(x => pins.delete(x.id)); } else if (op === 3) { if (P.add(q, t, D(R(20)), '加', ['a', 'b', ''][R(3)])) extra++; } else if (op === 4) { const d = R(7); q.avail = Object.assign({}, q.avail); q.avail[d] ? delete q.avail[d] : q.avail[d] = { t: '19:30', min: 30 }; } else if (op === 5) { const x = P.next(q); if (x) { x.done = t; q.days.push(P.ymd(t)); } } else q.off.push(D(R(10)));
      const S = P.slots(q, t); P.assign(q, t, S); const today = P.day0(P.ymd(t)); A.equal(q.lessons.length, ids + extra, '課不可以憑空不見或變多');
      q.lessons.forEach(x => { if (x.done || !x.at) return; A(x.at >= today, '排到過去'); A(x.at < P.limit(q, x), '排到考試當天或之後'); }); const loose = q.lessons.filter(x => !x.done && x.at && !x.pin).map(day); A.equal(new Set(loose).size, loose.length, '自動排的撞在同一天');
      pins.forEach((v, id) => { const x = q.lessons.find(z => z.id === id); if (id === moved || x.done) return; if (v >= today && v < P.limit(q, x)) A.equal(x.at, v, '自己排的被改掉了'); });
      const now1 = JSON.stringify(q.lessons); P.assign(q, t, S); A.equal(JSON.stringify(q.lessons), now1, '再打開一次就跑掉'); } } }
console.log('亂按 400 份 × 25 步 通過');
