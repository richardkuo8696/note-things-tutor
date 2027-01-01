/* 筆記頁：空的畫布不要每一格都疊到畫面上（1/1 Richard：平板會卡，外觀不變）。
   紙、筆跡、正在寫的那一層各是一張和螢幕一樣大的畫布。捲動時引擎改用現成的整頁圖，筆跡那張、正在寫的那張都是空的。
   空的畫布顯示卡照樣要一點一點疊。這裡只藏「引擎自己說是空的」：要用時在同一格先顯示再畫，看不到差別。用 visibility，位置和大小照舊量得到。 */
(() => {
  'use strict';
  let E = null; const ed = () => { try { return window.__hnqEditor(); } catch (e) { return null; } };
  const show = (c, on) => { const v = on ? '' : 'hidden'; if (c && c.style.visibility !== v) c.style.visibility = v; };
  setInterval(() => { const e = ed(); if (!e || e === E || !e.r || !e.r.drawLive) return; E = e; if (e.__thin) return; e.__thin = 1; const r = e.r, f = e.frame;
    /* 只在捲動、縮放的時候藏（引擎的 __glOn），停下來就放回去：平板寫字那層是低延遲的，要一直在，第一筆才不會慢 */
    const look = () => { const go = !!e.__glOn; show(r.ink, !go); show(r.live, !(go && r.__lb === 'E' && !e.draft)); };
    e.frame = function (t) { const v = f.call(this, t); look(); return v; }; look(); }, 500);
})();
