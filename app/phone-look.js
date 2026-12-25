/* 手機的外觀（12/25 Richard：平板、桌面、手機風格要一致）。
   根因：紙本、深夜藍、黑板、自訂顏色寫在平板的外框（v5/shell.html），手機沒有外框，所以只有深淺色。
   色票直接取自外框那一段（app/build.py 把它放進下面的 PALETTE），只有一份，不會兩邊不同步。
   設定存在同一個鍵 nq:look。沒選過的人照原本的深淺色，不改他現在看到的樣子。 */
(() => {
  'use strict';
  const G = window.__ntGold; if (!G || !window.__ntLook) return;
  const win = () => null;   /* 外框會去問筆記頁有沒有別的風格，手機沒有 */
  /*PALETTE*/
  const nowId = () => { const L = look(); return L.style || (document.body.dataset.theme === 'ntd' ? 'dark' : 'light'); };
  function apply() {
    const L = look(); if (!L.style) return; const id = effId(L), base = ['system', 'light', 'dark'].includes(id), P = G.pal(palOf(L));
    window.__ntPL = base ? null : P.id; window.__ntLook(P); if (base) G.me && G.me(); try { window.NativeEdge && /^#[0-9a-f]{6}$/i.test(P.bg) && NativeEdge.color(P.bg); } catch (e) {}
    setTimeout(() => { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = P.bg; }, 60);   /* 換深淺色時舊的監看會先寫一次，要排在它後面 */
  }
  const save = o => { const L = Object.assign(look(), o, { auto: 'off' }); try { localStorage.setItem('nq:look', JSON.stringify(L)); } catch (e) {} apply(); };
  window.__ntPLook = {
    now: nowId, set: id => save({ style: id }), custom: () => Object.assign({}, CDEF, look().custom || {}), setCustom: c => save({ style: 'custom', custom: Object.assign({}, CDEF, look().custom || {}, c) }),
    list: () => STY.map(([id, n]) => { const c = Object.assign({}, CDEF, look().custom || {}), b = id === 'custom' ? c : G.pics[id] || PAL[id] || null; return { id, n: id === 'system' ? '自動' : n, d: b && b.d, s: b && b.s, a: b && (b.a || (lum(b.s) < .3 ? '#c9a96a' : '#a8884c')) }; })
  };
  apply(); sysDark.addEventListener('change', apply);
})();
