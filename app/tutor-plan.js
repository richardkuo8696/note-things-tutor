/* 家教模式：排課的計算（不碰畫面、不叫 AI，node 可以直接測）。
   分工：日期、時段、堂數、額度、預留都由這裡算，AI 只負責把範圍切成一堂一堂的內容 → 不會排出不存在的日期或超過額度的堂數。 */
(root => {
  'use strict';
  const DAY = 864e5, pad = n => String(n).padStart(2, '0');
  const ymd = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const day0 = s => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || '')); if (!m) return NaN; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 ? d.getTime() : NaN; };
  const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
  const WK = '日一二三四五六';
  const label = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + '（' + WK[d.getDay()] + '）'; };
  const hm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  /* 有空的時間 avail：{ 1:{t:'20:00',min:40}, … }，鍵是星期（0＝日） */
  const okAvail = a => { const o = {}; Object.keys(a || {}).forEach(k => { const x = a[k] || {}, m = /^(\d{1,2}):(\d{2})$/.exec(x.t || ''); if (/^[0-6]$/.test(k) && m && +m[1] < 24 && +m[2] < 60) o[k] = { t: pad(+m[1]) + ':' + m[2], min: Math.max(15, Math.min(120, Math.round(+x.min) || 40)) }; }); return o; };

  /* 舊資料只有一場考試（放在最外層）→ 整理成 exams 清單，每堂課記得自己是哪一場的（e）。lessons 的 id 是行事曆上搬動時認人用的 */
  let seq = 0; const uid = c => c + Date.now().toString(36) + (seq++).toString(36);
  function upgrade(P) {
    if (!Array.isArray(P.exams)) P.exams = P.exam && P.subject ? [{ id: uid('e'), exam: P.exam, noExam: P.noExam || 0, subject: P.subject, scope: P.scope || '', level: P.level || '' }] : [];
    if (!Array.isArray(P.lessons)) P.lessons = [];
    P.lessons.forEach(x => { if (!x.id) x.id = uid('l'); if (x.e === undefined) x.e = P.exams[0] ? P.exams[0].id : ''; }); return P;
  }
  const examOf = (P, x) => P.exams.find(e => e.id === x.e) || null;
  const limit = (P, x) => { const e = examOf(P, x); return e ? day0(e.exam) : Infinity; };   /* 沒有掛在考試底下的課，哪天都可以 */
  /* 最近一場還沒到的考試；都過了就給最後一場 */
  const nearest = (P, now) => { const t = day0(ymd(now)), a = P.exams.slice().sort((x, y) => day0(x.exam) - day0(y.exam)); return a.find(e => day0(e.exam) >= t) || a[a.length - 1] || null; };

  /* 考完的那一科：還沒上的課收進那場考試裡（rest），不再佔時段、也不算排不下；考試日往後改就放回來 */
  function retire(P, now) {
    const today = day0(ymd(now));
    P.exams.forEach(e => { if (day0(e.exam) > today) { if (e.rest) { P.lessons = P.lessons.concat(e.rest); delete e.rest; } return; }
      const out = P.lessons.filter(x => x.e === e.id && !x.done); if (out.length) { out.forEach(x => { x.at = 0; x.pin = 0; }); e.rest = (e.rest || []).concat(out); P.lessons = P.lessons.filter(x => !out.includes(x)); } });
  }
  /* AI 沒回應時也排得出來：照學生說的範圍切開，每段一堂 */
  function plain(e, max) {
    let a = String(e.scope || e.subject).split(/[、，,；;。\n]+|以及|還有|(?<=.{2})到(?=.{2})/).map(x => x.trim()).filter(x => x.length > 1); const s = (a[0] || e.subject).slice(0, 14);
    if (a.length < 2) a = [s + '：觀念', s + '：例題', s + '：練習']; if (a.length > max) a = a.slice(0, max - 1).concat(a.slice(max - 1).join('、'));
    return a.map(t => ({ t: t.slice(0, 24), secs: STEPS.slice(), sec: 0, done: 0, at: 0, min: 0 }));
  }

  /* 今天起到（最後一場）考試前一天，所有可以上課的時段。今天的時段就算過了幾小時也還算（同一天補上）；今天已經上過就不再排今天。 */
  function slots(P, now, until) {
    const today = day0(ymd(now)), end = until ? day0(until) : Math.max(0, ...P.exams.map(e => day0(e.exam) || 0)), A = okAvail(P.avail), off = new Set(P.off || []), used = new Set(P.days || []), out = [];
    if (!(end > today)) return out;
    for (let d = today, n = 0; d < end && n < 370; d = addDays(d, 1), n++) {
      const a = A[new Date(d).getDay()], k = ymd(d); if (!a || off.has(k) || used.has(k)) continue;
      out.push({ at: at(d, a.t), min: a.min });
    }
    return out;
  }
  const at = (d, t) => { const q = String(t).split(':'), x = new Date(d); x.setHours(+q[0] || 0, +q[1] || 0, 0, 0); return x.getTime(); };

  /* 額度：每月、每日上限各留兩成不排進去。沒有上限就全部能排。rate＝每小時幾點 */
  const KEEP = 0.2;
  function afford(list, U, rate) {
    const cap = (U && U.cap) || {}, month = cap.month || 0, dayCap = cap.day || 0, left = {}; let cut = 0;
    const out = list.filter(s => {
      const cost = s.min / 60 * rate; if (dayCap && cost > dayCap * (1 - KEEP)) { cut++; return false; }
      if (!month) return true;
      const m = ymd(s.at).slice(0, 7); if (left[m] === undefined) left[m] = month * (1 - KEEP) - (U.month === m ? U.used || 0 : 0);
      if (left[m] < cost) { cut++; return false; } left[m] -= cost; return true;
    });
    return { slots: out, cut };
  }

  /* n 個時段最多排幾堂：留約 15% 的時段補課（至少 1 次），三堂以上最後一次做總複習 */
  function shape(n) { const review = n >= 3 ? 1 : 0, spare = n >= 4 ? Math.max(1, Math.round(n * 0.15)) : 0; return { max: Math.min(24, Math.max(n ? 1 : 0, n - review - spare)), review, spare }; }

  /* 重新排：沒釘住的課全部重放。釘住（pin＝使用者自己搬過的）留在原地，過期或超過考試日才放開。
     每場考試的總複習先佔住考前最後一個時段；其他時段輪流給「剩下的課 ÷ 剩下的時段」最急的那一科，所以幾科會穿插著上。
     放不下的 at＝0。漏上的課在清單裡排前面，自動往後移並用掉預留的時段。 */
  function fill(G, S, fair) {
    const q = G.map(g => ({ g, n: 0 })), put = [];
    S.forEach((s, i) => { let best = null, top = -1; q.forEach(z => { const left = z.g.con.length - z.n; if (!left || s.at >= z.g.end) return; let room = 0; for (let j = i; j < S.length && S[j].at < z.g.end; j++) room++; const v = fair ? left / room : 1e9 - z.g.end / DAY; if (v > top + 1e-9) { top = v; best = z; } }); if (best) put.push([best.g.con[best.n++], s]); });
    return { put, miss: q.reduce((a, z) => a + z.g.con.length - z.n, 0) };
  }
  function arrange(P, now, list) {
    const today = day0(ymd(now)), L = P.lessons.filter(x => !x.done); L.forEach(x => { if (x.pin && !(x.at >= today && x.at < limit(P, x))) x.pin = 0; if (!x.pin) x.at = 0; });
    const held = new Set(L.filter(x => x.pin).map(x => ymd(x.at))), loose = L.filter(x => !x.pin), keys = [...new Set(loose.map(x => x.e))];
    let S = list.filter(s => !held.has(ymd(s.at))), miss = 0;
    const G = keys.map(k => { const a = loose.filter(x => x.e === k); return { end: limit(P, a[0]), con: a.filter(x => !x.review), rev: a.filter(x => x.review) }; }).sort((a, b) => a.end - b.end);
    G.forEach((g, i) => { const need = G.slice(0, i + 1).reduce((a, y) => a + y.con.length, 0); g.rev.forEach(x => { const before = S.filter(s => s.at < g.end); if (before.length > need) { const s = before[before.length - 1]; x.at = s.at; x.min = s.min; S = S.filter(y => y !== s); } else miss++; }); });
    let r = fill(G, S, true); if (r.miss && G.length > 1) { const z = fill(G, S, false); if (z.miss < r.miss) r = z; }
    r.put.forEach(([x, s]) => { x.at = s.at; x.min = s.min; }); order(P); return { miss: miss + r.miss, spare: Math.max(0, S.length - r.put.length) };
  }
  /* 清單順序＝上課順序：上完的在前，再照日期，排不下的最後 */
  const order = P => { P.lessons = P.lessons.map((x, i) => [x, i]).sort(([a, i], [b, j]) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : (a.at || Infinity) - (b.at || Infinity) || i - j).map(x => x[0]); };
  /* 目前的安排都還成立就一堂都不動；有課過期、時段沒了才重新排。所以平常打開行事曆，東西不會自己跑掉 */
  function settled(P, now, list) {
    const today = day0(ymd(now)), S = new Map(list.map(s => [s.at, s])), seen = new Set(), L = P.lessons.filter(x => !x.done);
    if (!L.every(x => { if (!x.at) return true; if (x.at < today || x.at >= limit(P, x)) return false; if (x.pin) return true; const s = S.get(x.at); if (!s || seen.has(x.at)) return false; seen.add(x.at); x.min = s.min; return true; })) return false;
    const busy = new Set(L.filter(x => x.at).map(x => ymd(x.at)));   /* 排不下的：只要還有空的時段放得進去，就重新排 */
    return L.every(x => x.at || !list.some(s => s.at < limit(P, x) && !busy.has(ymd(s.at))));
  }
  function assign(P, now, list) {
    if (!settled(P, now, list)) return arrange(P, now, list);
    order(P); const busy = new Set(P.lessons.filter(x => !x.done).map(x => ymd(x.at))); return { miss: P.lessons.filter(x => !x.done && !x.at).length, spare: list.filter(s => !busy.has(ymd(s.at))).length };
  }
  /* 這場考試還能排幾堂（別科已經排好的不能被擠掉） */
  function room(P, now, list, eid, keep) {
    const base = JSON.parse(JSON.stringify(P)); base.lessons = base.lessons.filter(x => !x.done && (x.e !== eid || (keep || []).includes(x.id))); const m0 = arrange(JSON.parse(JSON.stringify(base)), now, list).miss;
    let n = 0; for (; n < 60; n++) { const c = JSON.parse(JSON.stringify(base)); for (let i = 0; i <= n; i++) c.lessons.push({ id: 'z' + i, e: eid, t: '', secs: [], done: 0, at: 0, min: 0 }); if (arrange(c, now, list).miss > m0) break; } return n;
  }

  /* 使用者把一堂課搬到某一天。那天已經有課就兩堂對調；對調過去會超過那堂的考試日，就排在同一天的後面。 */
  function canMove(P, now, x, k) { const d = day0(k); return d >= day0(ymd(now)) && d < limit(P, x); }
  function move(P, now, id, k) {
    const x = P.lessons.find(y => y.id === id), d = day0(k); if (!x || x.done || !canMove(P, now, x, k)) return false;
    if (x.at && ymd(x.at) === k) return false;
    const A = okAvail(P.avail), a = A[new Date(d).getDay()], y = P.lessons.filter(z => !z.done && z.at && ymd(z.at) === k).sort((p, q) => p.at - q.at)[0], old = x.at;
    if (y && old && canMove(P, now, y, ymd(old))) { x.at = at(d, hm(y.at)); y.at = old; y.pin = 1; }
    else x.at = after(P, d, a ? a.t : old ? hm(old) : usual(P));
    if (!x.min) x.min = a ? a.min : 40; x.pin = 1; order(P); return true;
  }
  const usual = P => { const a = Object.values(okAvail(P.avail))[0]; return a ? a.t : '20:00'; };
  /* 那天的 t 開始；已經有課就接在最後一堂之後十分鐘 */
  const after = (P, d, t) => { const k = ymd(d), E = P.lessons.filter(z => !z.done && z.at && ymd(z.at) === k).map(z => z.at + (z.min || 40) * 6e4 + 6e5), v = Math.max(at(d, t), ...E); return ymd(v) === k ? v : at(d, '23:50'); };
  /* 自己加一堂：不叫 AI，節用通用的四步，老師上課時照主題講 */
  const STEPS = ['先看它在說什麼', '為什麼會這樣', '帶一個例子', '自己做一題'];
  function add(P, now, k, t, eid) {
    const d = day0(k), a = okAvail(P.avail)[new Date(d).getDay()], x = { id: uid('l'), e: eid || '', t: String(t).replace(/\s+/g, ' ').trim().slice(0, 24), secs: STEPS.slice(), sec: 0, done: 0, at: 0, min: a ? a.min : 40, pin: 1 };
    if (!x.t || !canMove(P, now, x, k)) return null; x.at = after(P, d, a ? a.t : usual(P)); P.lessons.push(x); order(P); return x;
  }

  /* 簡單的話直接聽懂，不用叫 AI。聽不懂回 null */
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const num = s => { if (/^\d+$/.test(s)) return +s; const m = /^([一二兩三四五]?)(十?)([一二兩三四五六七八九]?)$/.exec(s); if (!m || !s) return NaN; return m[2] ? (m[1] ? CN[m[1]] : 1) * 10 + (m[3] ? CN[m[3]] : 0) : s.length === 1 ? CN[s] : NaN; };
  const N = '(\\d{1,2}|[一二兩三四五六七八九十]{1,3})';
  function date(s, now) { const m = new RegExp('^' + N + '(?:月|/)' + N + '[日號号]?').exec(s); if (!m) return null; const mo = num(m[1]), d = num(m[2]), y = new Date(now).getFullYear(); for (const q of [y, y + 1]) { const t = day0(q + '-' + mo + '-' + d); if (t > day0(ymd(now))) return { k: ymd(t), rest: s.slice(m[0].length) }; } return null; }
  const cut = s => { const m = /^([^，,、。：:\s]{2,8})[，,、：:\s]+(.{2,300})$/.exec(s.trim()); return m ? { subject: m[1], scope: m[2].trim() } : null; };
  const wdays = s => { if (/^每天/.test(s)) return [[0, 1, 2, 3, 4, 5, 6], s.slice(2)]; if (/^平日/.test(s)) return [[1, 2, 3, 4, 5], s.slice(2)]; if (/^週末|^周末/.test(s)) return [[6, 0], s.slice(2)]; const m = /^(?:每?(?:週|周|星期|禮拜))([一二三四五六日天](?:[、和跟到]?(?:週|周|星期|禮拜)?[一二三四五六日天])*)/.exec(s); if (!m || /到/.test(m[1])) return null; return [[...new Set(m[1].replace(/天/g, '日').split('').map(c => WK.indexOf(c)).filter(i => i >= 0))], s.slice(m[0].length)]; };
  function hear(kind, text, now) {
    let s = String(text || '').replace(/^(我|我們|那|就)+/, '').replace(/[。！!？?]+$/, '').trim(); if (!s) return null;
    if (kind === 'exam') { if (/^(沒有|沒|不用|不)(要)?考(試)?$/.test(s)) return { no_exam: true }; const d = date(s, now); if (!d) return null; const r = d.rest.replace(/^(要)?(考試?|期末考?|期中考?)/, '').replace(/^[，,\s]+/, ''); if (!r) return { exam: d.k }; const c = cut(r); return c ? Object.assign({ exam: d.k }, c) : /^[^，,、\s]{2,6}$/.test(r) ? { exam: d.k, subject: r } : null; }
    if (kind === 'scope') return cut(s.replace(/^(要)?考/, ''));
    if (kind === 'level') return { level: s.slice(0, 80) };
    if (kind === 'avail') { const w = wdays(s); if (!w) return null; const m = new RegExp('^(?:的)?(早上|上午|中午|下午|傍晚|晚上)?' + N + '(?:點|:)(半|\\d\\d)?(?:左右)?(?:[，,\\s]*(?:一次|每次|上)?(\\d{2,3})分鐘?)?$').exec(w[1]); if (!m) return null; let h = num(m[2]); if (/下午|傍晚|晚上/.test(m[1] || '') && h < 12) h += 12; if (!(h < 24)) return null; return { avail: w[0].map(d => ({ d, t: pad(h) + ':' + (m[3] === '半' ? '30' : m[3] || '00'), min: +m[4] || 40 })) }; }
    if (kind === 'change') { const no = /^(不行|不可以|沒空|不能|有事|不能上課?|不上課?)$/; const d = date(s, now); if (d && no.test(d.rest)) return { off: [d.k] }; const w = wdays(s); if (w && no.test(w[1])) return { drop: w[0] }; }
    return null;
  }
  const points = (P, rate) => Math.round(P.lessons.filter(x => !x.done && x.at).reduce((a, x) => a + x.min / 60 * rate, 0));

  /* AI 回的一堂一堂內容 → 檢查、整理。內容不能用就回 null */
  function lessons(j, max) {
    const s = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n);
    const a = (j && Array.isArray(j.lessons) ? j.lessons : []).map(x => ({ t: s(x && x.t, 24), secs: (Array.isArray(x && x.secs) ? x.secs : []).map(y => s(y, 24)).filter(Boolean).slice(0, 6), sec: 0, done: 0, at: 0, min: 0 })).filter(x => x.t && x.secs.length >= 2);
    return a.length && a.length <= max ? a : null;
  }
  const review = () => ({ t: '考前總複習', secs: ['把整份範圍串成一條線', '最容易錯的地方', '綜合題練一遍'], sec: 0, done: 0, at: 0, min: 0, review: 1 });
  const next = P => P.lessons.filter(x => !x.done).sort((a, b) => (a.at || Infinity) - (b.at || Infinity) || (a.review || 0) - (b.review || 0))[0] || null;

  const api = { DAY, STEPS, retire, plain, ymd, day0, addDays, at, label, hm, WK, uid, upgrade, examOf, limit, nearest, okAvail, slots, afford, shape, arrange, settled, assign, order, room, canMove, move, add, hear, points, lessons, review, next };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.__ntPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
