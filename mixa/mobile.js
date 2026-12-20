/* MIX A 手機版面整理（Richard 12/20 15:30 台灣：「說話時那條語音拉得太長，而且有些地方不對稱；橫向的格式也有問題」）
   根因（都在手機 body.v15m，平板、電腦不動）：
   1. 語音條拉滿整個螢幕：下方膠囊原本是「＋、輸入框、麥克風」一整條（左右貼齊螢幕）。後來首頁改成置中的小膠囊（只有＋和麥克風），
      但「通話中」那條規則還是舊的：膠囊寬度 auto（左右貼齊）＋語音鍵 flex-grow:1 → 一通話語音鍵就撐滿整個螢幕寬。
      ＋鈕收成寬 0 時旁邊的間距和內距還在 → 語音鍵左邊比右邊多一截，看起來偏一邊。
   2. 語音鍵外面那圈光（ux.js 的狀態光圈）往外長 8px、聽你說話時還會再跟著音量放大 16px，比膠囊的內距大 → 光圈凸出膠囊外框，
      只凸在語音鍵那一側，整個膠囊就左右不對稱。
   3. 橫向：膠囊是直的（＋在上、麥克風在下）。通話時＋只把「寬度」收成 0，直排時佔位的是「高度」→ 上半截空著，
      麥克風被擠到膠囊下緣、光圈凸到螢幕外。
   做法：通話中膠囊一樣置中、跟內容一樣寬（不貼齊螢幕），語音鍵改成固定寬度的膠囊形；＋收起時連間距一起收；
   光圈在手機上改成貼著語音鍵（不往外長、不跟音量放大，音量看鍵裡的音條），永遠在膠囊裡面。
   localStorage mixa_mobile=0 關掉這層（對照用）。 */
(() => {
  try { if (localStorage.getItem('mixa_mobile') === '0') return; } catch (e) {}
  const M = 'html body.v15m:not(.agnv):not(.agtype)';
  const css = [
    /* ---- 直向：通話中 ---- */
    `${M}.live:not(.v15land) #v15kb#v15kb{left:0!important;right:0!important;width:max-content!important;margin-inline:auto!important;gap:0!important;padding:6px!important}`,
    `${M}.live #v15kb#v15kb #agPlus#agPlus{width:0!important;height:0!important;max-width:0!important;max-height:0!important;margin:0!important;opacity:0;pointer-events:none;overflow:hidden}`,
    `${M}.live:not(.v15land) #v15kb#v15kb #vbtn#vbtn#vbtn{flex:none!important;width:148px!important;height:52px!important;border-radius:26px!important}`,
    /* ---- 橫向：直排膠囊，通話中只剩語音鍵，置中在膠囊裡 ---- */
    `${M}.v15land #v15kb#v15kb{padding:6px!important;gap:8px!important}`,
    `${M}.v15land.live #v15kb#v15kb{gap:0!important}`,
    `${M}.v15land.live #v15kb#v15kb #vbtn#vbtn#vbtn{flex:none!important;width:52px!important;height:96px!important;border-radius:26px!important}`,
    /* 橫向語音鍵裡的音條：原本有一條規則把它轉成橫排、另一條把每根改成橫的短線 → 變成一排橫線凸出鍵外。統一成直立細音條 */
    `${M}.v15land #vbtn#vbtn .v15wv{flex-direction:row!important;gap:3px!important}`,
    `${M}.v15land #vbtn#vbtn .v15wv i{width:3px!important;height:22px!important}`,
    /* 打字框在首頁膠囊裡寬 0 但還佔 22px 高，直排時把麥克風往下推 → 一起收掉 */
    `${M} #v15kb#v15kb textarea{height:0!important;min-height:0!important;max-height:0!important;padding:0!important;margin:0!important}`,
    /* ---- 光圈貼著語音鍵，不凸出膠囊（兩種方向都一樣） ---- */
    'html body.ux.v15m #v15kb #vbtn#vbtn#vbtn .uxR{inset:-1px!important;transform:none!important;--sx:1.07!important;--sy:1.07!important}',
    'html body.ux.v15m #v15kb #vbtn#vbtn#vbtn .uxR::before,html body.ux.v15m #v15kb #vbtn#vbtn#vbtn .uxR::after{inset:-1px!important}',
    /* ＋鈕跟麥克風同一套黑白（淺色＝白底黑按鈕），不再一綠一黑；文字輸入模式的輸入列也一樣（12/20 檢查：原本只套首頁膠囊，打字時＋又變綠） */
    `html body.ux.v15m #v15kb #agPlus#agPlus{background:color-mix(in srgb,var(--ink,#111) 7%,var(--pane,#fff))!important;color:var(--ink,#111)!important}`,
    'html body.ux.v15m #v15kb #agPlus#agPlus svg{stroke:var(--ink,#111)!important}',
    /* 12/20 檢查：左下測試用標籤（#btPill，App 裡已藏）在網頁手機直向會蓋住置中膠囊的＋鍵與文字輸入列（窄螢幕膠囊延伸到左下角）
       → 直向改放上排左上（圖層鈕右邊、靜音鈕左邊的空位；左上有今日鈕＋圖層鈕兩顆、到 92px，所以從 104px 起，58px 會蓋住圖層鈕）；橫向膠囊在右側，左下不衝突，照舊 */
    'html body.v15m:not(.v15land) #btPill#btPill{top:calc(18px + env(safe-area-inset-top,0px))!important;bottom:auto!important;left:calc(104px + env(safe-area-inset-left,0px))!important;max-width:calc(100vw - 210px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    /* 膠囊外框剪掉往外擴的水波，形狀永遠對稱 */
    'html body.v15m:not(.agnv):not(.agtype) #v15kb#v15kb{overflow:hidden!important}'
  ].join('\n');
  const st = document.createElement('style'); st.id = 'mixaMobile'; st.textContent = css;
  const put = () => document.head.appendChild(st);
  if (document.head) put(); else document.addEventListener('DOMContentLoaded', put);
})();
