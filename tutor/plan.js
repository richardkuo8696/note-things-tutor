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

  /* 今天起到考試前一天，所有可以上課的時段。今天的時段就算過了幾小時也還算（同一天補上）；今天已經上過就不再排今天。 */
  function slots(P, now) {
    const today = day0(ymd(now)), end = day0(P.exam), A = okAvail(P.avail), off = new Set(P.off || []), used = new Set(P.days || []), out = [];
    if (!(end > today)) return out;
    for (let d = today, n = 0; d < end && n < 370; d = addDays(d, 1), n++) {
      const a = A[new Date(d).getDay()], k = ymd(d); if (!a || off.has(k) || used.has(k)) continue;
      const q = a.t.split(':'), t = new Date(d); t.setHours(+q[0], +q[1], 0, 0); out.push({ at: t.getTime(), min: a.min });
    }
    return out;
  }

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

  /* 把還沒上完的堂依序放進時段：新內容從最早的開始，總複習放最後一個。放不下的 at＝0。漏上的堂會自動往後移，用掉預留的時段。 */
  function assign(P, now, list) {
    const L = P.lessons.filter(x => !x.done), rev = L.filter(x => x.review), con = L.filter(x => !x.review);
    P.lessons.forEach(x => { if (!x.done) { x.at = 0; } });
    const S = list.slice(); let miss = 0;
    const last = rev.length && S.length > con.length ? S.pop() : null;
    con.forEach((x, i) => { if (S[i]) { x.at = S[i].at; x.min = S[i].min; } else miss++; });
    rev.forEach(x => { if (last) { x.at = last.at; x.min = last.min; } else miss++; });
    return { miss, spare: Math.max(0, S.length - con.length) };
  }
  const points = (P, rate) => Math.round(P.lessons.filter(x => !x.done && x.at).reduce((a, x) => a + x.min / 60 * rate, 0));

  /* AI 回的一堂一堂內容 → 檢查、整理。內容不能用就回 null */
  function lessons(j, max) {
    const s = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n);
    const a = (j && Array.isArray(j.lessons) ? j.lessons : []).map(x => ({ t: s(x && x.t, 24), secs: (Array.isArray(x && x.secs) ? x.secs : []).map(y => s(y, 24)).filter(Boolean).slice(0, 6), sec: 0, done: 0, at: 0, min: 0 })).filter(x => x.t && x.secs.length >= 2);
    return a.length && a.length <= max ? a : null;
  }
  const review = P => ({ t: '考前總複習', secs: ['把整份範圍串成一條線', '最容易錯的地方', '綜合題練一遍'], sec: 0, done: 0, at: 0, min: 0, review: 1 });
  const next = P => P.lessons.filter(x => !x.done).sort((a, b) => (a.review || 0) - (b.review || 0))[0] || null;

  const api = { DAY, ymd, day0, addDays, label, hm, WK, okAvail, slots, afford, shape, assign, points, lessons, review, next };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.__ntPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
