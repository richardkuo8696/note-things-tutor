/* 筆記重複功能合併，學習頁這一邊（說明在 app/merge.md）。不碰上課流程。 */
(() => {
  const N = () => { try { const f = parent !== window && parent.document.getElementById('fN'); return f && f.contentWindow; } catch (e) { return null; } };
  /* 筆記頁是用到才載：先按外框的「檔案」，等它好了再做 */
  const go = async f => { let w = N(); const b = (() => { try { return parent.document.getElementById('bFolder'); } catch (e) { return null; } })(); if (!b) return;
    const on = () => { w = N(); const c = parent.document.body.classList; return w && w.__ntFiles && w.__ntFiles.shown() && w.__ntMerge && (!c.contains('L') || c.contains('S')); }; if (!on()) b.click(); for (let i = 0; i < 150 && !on(); i++) await new Promise(r => setTimeout(r, 100)); if (on()) f(w); };
  window.__ntToNotes = n => { const x = document.getElementById('clovX'); if (x) x.click(); go(w => w.__ntMerge.openSum(n.id)); };
  /* 設定裡的「打開上課紀錄」「打開雲端空間」→ 都到檔案頁那一頁，不再有第二個畫面 */
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('.mxRecBlk button,.mxCloudBlk .mxBtn.pri'); if (!b || parent === window) return; e.stopPropagation(); e.preventDefault(); go(w => w.__ntFilesApi.go(b.closest('.mxRecBlk') ? 'vid' : 'sync')); }, true);
  /* 在學習頁加入的 PDF、Word、PPT：留一份給筆記頁變成筆記本（拍的題目照片不放） */
  const put = async (f, subj) => { const k = (f.name || '') + ':' + f.size; let S = []; try { S = JSON.parse(localStorage.getItem('nt_share_seen') || '[]'); } catch (e) {} if (S.includes(k)) return;
    const d = await new Promise((res, rej) => { const r = indexedDB.open('nt_share', 1); r.onupgradeneeded = () => r.result.createObjectStore('f', { autoIncrement: true }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').add({ name: f.name || '講義.pdf', subj, blob: f, t: Date.now() }); t.oncomplete = res; t.onerror = () => rej(t.error); }); d.close();
    try { localStorage.setItem('nt_share_seen', JSON.stringify(S.concat(k).slice(-300))); } catch (e) {} };
  let n = 0; const t = setInterval(() => { const C = window.__mixCloud; if (!C || !C.handout) { if (++n > 120) clearInterval(t); return; } clearInterval(t); const old = C.handout;
    C.handout = function (files, d) { try { [...files || []].forEach(f => { if (f && (f.type === 'application/pdf' || /\.(pdf|docx|pptx)$/i.test(f.name || ''))) put(f, d && d.subjName && d.subjName !== '未分類' ? d.subjName : '').catch(e => console.warn('[加入筆記]', e)); }); } catch (e) {} return old.apply(this, arguments); }; }, 500);
})();
