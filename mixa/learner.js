/* MIX A 學生學習檔案（Richard 12/20 要的「專屬於自己的 skill」）。
   根因：老師每堂課都從零開始，沒有「這個學生是誰、學到哪」的長期記憶。
   做法（規則只有兩條：檔案有字數上限、超過就壓縮；學生自己寫的行 AI 不改）：
   - 一份「學生檔案」profile（教法偏好、喜歡的講法、適合的深度、常犯錯誤，約 1500 字內）
     ＋每科一份「科目檔案」（教過的主題與深度、例題、題目、錯題、做過的比較，約 3000 字內）。
   - 上課時：學生檔案＋這一科的科目檔案放進老師的系統提示詞（bridge 的 sysText 呼叫 block()）。
   - 每回合結束：把學生說的話、老師講的話、畫了什麼記進暫存（存在 localStorage，關掉頁面也不會丟）。
   - 暫存夠多（約 6 回合）、學生說「記住…」、下課（連線關閉）、頁面隱藏時：Haiku 讀「舊檔案＋暫存」改寫成新檔案。
     沒送成功（例如頁面已關）就留在暫存，下次開頁面再補。
   - 設定頁可以看、改、清除、匯出、匯入；以「我：」開頭的行是學生自己寫的，AI 不會改。
   存在這台裝置的瀏覽器（localStorage mixa_learner）；之後雲端硬碟同步就是同步這一份 JSON。
   localStorage mixa_lp=0 整個關掉（不讀、不記）。 */
(() => {
  'use strict';
  if (window.__mixLearner) return;
  const KEY = 'mixa_learner', P_MAX = 1500, S_MAX = 3000, BUF_MAX = 9000, EVERY = 6;
  const on = () => { try { return localStorage.getItem('mixa_lp') !== '0'; } catch (e) { return false; } };
  const blank = () => ({ v: 1, profile: '', subjects: {}, buf: [], upd: 0 });
  let D = blank();
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.v === 1) D = Object.assign(blank(), j); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
  const subj = () => { try { return String((window.__v15 || {}).subj || '').trim(); } catch (e) { return ''; } };
  const txt = c => (Array.isArray(c) ? c : [{ type: 'text', text: String(c || '') }]).filter(b => b && b.type === 'text').map(b => b.text).join(' ').replace(/\s+/g, ' ').trim();
  const cap = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n) : s; };
  let busy = false, shows = [], sinceTurns = 0;

  /* 給老師的系統提示詞：只放學生檔案＋目前這一科 */
  function block() {
    if (!on()) return '';
    const s = subj(), sf = s && D.subjects[s] ? D.subjects[s].text : '';
    if (!D.profile && !sf) return '';
    return '\n\n【這位學生的學習檔案（之前上課整理的，請照著調整教法與深度；教過的不要從頭重教，可以接著教、或用之前的例題和比較幫他連結；錯過的觀念要留意）】\n' +
      (D.profile ? '學生檔案：\n' + D.profile + '\n' : '') + (sf ? '科目「' + s + '」：\n' + sf + '\n' : '') +
      '（這份檔案是背景資料，不要念給學生聽，也不要說「根據你的檔案」。）';
  }

  /* 每回合結束記一筆（bridge maybeEnd 呼叫） */
  function turn(T, hist) {
    if (!on() || !T) return;
    let u = '';
    for (let i = hist.length - 1; i >= 0; i--) { const m = hist[i]; if (m.role !== 'user') continue; const t = txt(m.content); if (t && !/^（系統/.test(t)) { u = t; break; } }
    const said = String(T.spoken || '').replace(/\s+/g, ' ').trim();
    const drew = shows.splice(0).map(x => String(x || '').slice(0, 200)).filter(Boolean);
    if (!u && !said && !drew.length) return;
    const rec = { t: Date.now(), s: subj(), u: /學生|打字/.test(T.why || '') ? u.slice(0, 400) : '', a: said.slice(-600), d: drew };
    const last = D.buf[D.buf.length - 1];
    if (last && last.u === rec.u && last.a === rec.a) return;
    D.buf.push(rec);
    while (JSON.stringify(D.buf).length > BUF_MAX && D.buf.length > 1) D.buf.shift();
    save(); sinceTurns++;
    if (sinceTurns >= EVERY || /記住|記得我|以後都|以後請|我比較喜歡|我不喜歡|我喜歡/.test(rec.u)) flush('回合');
  }
  function show(input) { if (!on() || !input) return; const r = input.request || input.req || ''; if (r) shows.push(String(r)); }

  const SYS = `你幫一對一家教 App 維護「學生的學習檔案」，讓老師下次上課記得這位學生。
輸入：舊的學生檔案、舊的科目檔案、最近上課的紀錄。輸出：改寫後的新檔案。
學生檔案（跨科共用，最多 ${P_MAX} 字），用這幾個小標，每項一行條列：
教法偏好｜喜歡的講法與比喻｜適合的深度與速度｜常犯的錯與弱點｜其他（學生明說要記住的事）
科目檔案（只寫這一科，最多 ${S_MAX} 字），用這幾個小標，每項一行條列：
教過的內容（主題＋教到多深，例如「只講直覺」「推導過」「做過計算題」）｜用過的例題（一句話＋數值）｜出過的題目與他的表現｜錯題與誤解｜做過的比較與連結（例如 萬有引力↔庫侖定律）｜下次可以接著教
規則：
- 舊檔案的內容要保留，只加上新學到的、改掉被這次紀錄推翻的；重複的合併。快超過字數時，把最舊、最不重要的幾行壓成一行。
- 以「我：」開頭的行是學生自己寫的，一字不改、原樣保留。
- 只記紀錄裡真的發生的事，不要推測、不要編。紀錄裡看不出來的小標可以留空或省略。
- 學生明說的偏好（例如「記住我喜歡先看例題」）一定要記進學生檔案。
- 繁體中文、台灣用語，精簡。
只輸出 JSON：{"profile":"新的學生檔案全文","subject":"新的科目檔案全文"}，不要其他文字。`;

  async function flush(why) {
    if (!on() || busy || !D.buf.length) return false;
    const B = window.__mixBr; if (!B || !B.claude) return false;
    busy = true; sinceTurns = 0;
    const take = D.buf.slice(), groups = {};
    take.forEach(r => { const k = r.s || subj() || '一般'; (groups[k] = groups[k] || []).push(r); });
    try {
      for (const k of Object.keys(groups)) {
        const log = groups[k].map(r => (r.u ? '學生：' + r.u + '\n' : '') + (r.d.length ? '（畫面：' + r.d.join('；') + '）\n' : '') + (r.a ? '老師：' + r.a : '')).join('\n---\n');
        const old = D.subjects[k] ? D.subjects[k].text : '';
        const msg = '舊的學生檔案：\n' + (D.profile || '（還沒有）') + '\n\n科目：' + k + '\n舊的科目檔案：\n' + (old || '（還沒有）') + '\n\n最近上課的紀錄：\n' + log;
        const r = await B.claude({ model: B.HAIKU, max_tokens: 3000, system: [{ type: 'text', text: SYS }], messages: [{ role: 'user', content: msg }] });
        const raw = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join(''), m = raw.match(/\{[\s\S]*\}/);
        const o = m ? JSON.parse(m[0]) : null; if (!o) throw new Error('格式不對');
        /* 學生自己寫的行（我：）就算 AI 漏了也補回來 */
        const keepMine = (prev, next) => { const mine = String(prev || '').split('\n').filter(l => /^\s*我：/.test(l) && !String(next).includes(l.trim())); return mine.length ? String(next).trim() + '\n' + mine.join('\n') : String(next); };
        if (typeof o.profile === 'string' && o.profile.trim()) D.profile = cap(keepMine(D.profile, o.profile), P_MAX + 300);
        if (typeof o.subject === 'string' && o.subject.trim()) D.subjects[k] = { text: cap(keepMine(old, o.subject), S_MAX + 400), upd: Date.now() };
      }
      D.buf = D.buf.filter(r => !take.includes(r)); D.upd = Date.now(); save(); render();
      log('學習檔案', '已更新（' + why + '）'); return true;
    } catch (e) { log('學習檔案', '更新失敗，下次再試：' + (e.message || e)); return false; }
    finally { busy = false; }
  }
  const log = (a, b) => { try { const B = window.__mixBr; B && B.log ? B.log(a, b) : console.log('[' + a + ']', b); } catch (e) {} };

  /* 下課、頁面隱藏：試著更新（沒送成功就留到下次開頁面） */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush('離開頁面'); });
  setTimeout(() => { if (D.buf.length) flush('上次沒整理完'); }, 8000);

  /* ---------- 設定頁：看、改、清除、匯出、匯入 ---------- */
  const css = document.createElement('style');
  css.textContent = '.mxLpBlk{margin:6px 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.35);border-radius:12px;text-align:left}' +
    '.mxLpBlk b{display:block;font-size:14px;font-weight:700!important;margin-bottom:4px}' +
    '.mxLpBlk small{display:block;font-size:12px;opacity:.65;margin:2px 0 6px}' +
    '.mxLpBlk textarea{display:block;width:100%!important;box-sizing:border-box;min-height:96px!important;height:auto!important;font:13px/1.5 inherit!important;padding:8px!important;margin:4px 0 8px!important;border-radius:8px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;resize:vertical}' +
    '.mxLpBlk select{width:100%!important;min-height:0!important;height:34px!important;font-size:14px!important;margin:4px 0!important;padding:4px 8px!important;border-radius:8px;background:transparent;color:inherit}' +
    '.mxLpBlk .row{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}' +
    '.mxLpBlk .row button{flex:1 1 auto;min-height:34px!important;height:auto!important;padding:6px 10px!important;font-size:13px!important;border-radius:8px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;cursor:pointer;width:auto!important;margin:0!important}' +
    '.mxLpBlk label.sw{display:flex!important;gap:8px;align-items:center;font-size:14px!important;margin:4px 0 8px!important;padding:0!important}' +
    '.mxLpBlk label.sw input{width:18px!important;height:18px!important;min-height:0!important;margin:0!important;padding:0!important;flex:none;accent-color:currentColor;box-shadow:none!important}';
  const els = [];
  function mk() {
    const d = document.createElement('div'); d.className = 'mxLpBlk';
    d.innerHTML = '<b>學習檔案</b><small>老師每堂課開始會先讀這份檔案，下課自動更新。只存在這台裝置。以「我：」開頭的行是你自己寫的，AI 不會改。</small>' +
      '<label class="sw"><input type="checkbox" data-k="on"><span>開啟學習檔案</span></label>' +
      '<span>學生檔案（教法偏好、深度、常犯的錯）</span><textarea data-k="profile" maxlength="2400"></textarea>' +
      '<span>科目</span><select data-k="subj"></select><textarea data-k="stext" maxlength="4000"></textarea>' +
      '<div class="row"><button type="button" data-a="save">儲存修改</button><button type="button" data-a="now">現在整理</button>' +
      '<button type="button" data-a="exp">匯出</button><button type="button" data-a="imp">匯入</button><button type="button" data-a="clr">清除全部</button></div>' +
      '<small data-k="st"></small>';
    const q = s => d.querySelector(s);
    q('[data-k=on]').onchange = e => { try { localStorage.setItem('mixa_lp', e.target.checked ? '1' : '0'); } catch (x) {} render(); };
    q('[data-k=subj]').onchange = () => fill(d);
    q('[data-a=save]').onclick = () => {
      D.profile = cap(q('[data-k=profile]').value, 2400); const k = q('[data-k=subj]').value;
      if (k) { const t = cap(q('[data-k=stext]').value, 4000); if (t) D.subjects[k] = { text: t, upd: Date.now() }; else delete D.subjects[k]; }
      save(); render(); st(d, '已儲存'); };
    q('[data-a=now]').onclick = async () => { if (!D.buf.length) { st(d, '目前沒有新的上課內容要整理'); return; } st(d, '整理中…'); st(d, (await flush('手動')) ? '已整理' : '整理失敗，稍後再試'); };
    q('[data-a=exp]').onclick = () => { const b = new Blob([JSON.stringify({ v: 1, profile: D.profile, subjects: D.subjects }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'note-things-學習檔案.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    q('[data-a=imp]').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
      i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); if (typeof j.profile !== 'string' || typeof j.subjects !== 'object') throw 0;
          D.profile = cap(j.profile, 2400); D.subjects = {}; Object.keys(j.subjects || {}).slice(0, 60).forEach(k => { const v = j.subjects[k]; const t = cap(v && v.text, 4000); if (t) D.subjects[String(k).slice(0, 20)] = { text: t, upd: +v.upd || Date.now() }; });
          save(); render(); st(d, '已匯入'); } catch (e) { st(d, '檔案格式不對'); } }; i.click(); };
    let armed = 0;
    q('[data-a=clr]').onclick = e => { if (Date.now() - armed > 4000) { armed = Date.now(); e.target.textContent = '再按一次確定清除'; setTimeout(() => { e.target.textContent = '清除全部'; }, 4000); return; }
      D = blank(); save(); render(); e.target.textContent = '清除全部'; st(d, '已清除'); };
    return d;
  }
  const st = (d, s) => { const e = d.querySelector('[data-k=st]'); if (e) e.textContent = s; };
  function fill(d) { const k = d.querySelector('[data-k=subj]').value; d.querySelector('[data-k=stext]').value = k && D.subjects[k] ? D.subjects[k].text : ''; }
  function render() {
    els.forEach(d => { if (!d.isConnected) return; const a = document.activeElement; if (a && d.contains(a) && a.tagName === 'TEXTAREA') return;
      d.querySelector('[data-k=on]').checked = on();
      d.querySelector('[data-k=profile]').value = D.profile || '';
      const sel = d.querySelector('[data-k=subj]'), prev = sel.value, cur = subj(), names = Object.keys(D.subjects);
      if (cur && !names.includes(cur)) names.unshift(cur);
      sel.innerHTML = ''; (names.length ? names : ['']).forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n || '（還沒有科目）'; sel.appendChild(o); });
      sel.value = names.includes(prev) ? prev : (cur || names[0] || ''); fill(d);
      st(d, (D.buf.length ? '有 ' + D.buf.length + ' 回合還沒整理。' : '') + (D.upd ? '上次更新 ' + new Date(D.upd).toLocaleString('zh-TW', { hour12: false }) : '')); });
  }
  function inject() {
    if (!document.body) return; if (!css.parentNode) document.head.appendChild(css);
    ['settings', 'shSet'].forEach(id => { const host = document.getElementById(id); if (!host || host.querySelector('.mxLpBlk')) return;
      const d = mk(), after = host.querySelector('.mxTeachBlk') || host.querySelector('#btSetBlk') || host.querySelector(id === 'settings' ? 'h2' : 'h3');
      after ? after.insertAdjacentElement('afterend', d) : host.prepend(d); els.push(d); render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject); else inject();
  setInterval(inject, 1500);

  window.__mixLearner = { block, turn, show, flush, data: () => JSON.parse(JSON.stringify(D)) };
})();
