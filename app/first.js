/* 第一次打開（12/27 Richard：一鍵匯入要在最一開始、還沒登入就能按）
   順序：一鍵匯入專案（可以跳過）→ 登入 → 開場引導（app/water.js）。
   畫面是筆記頁檔案頁的 app/move.js 那一頁，拿掉旁邊的東西變成全畫面；這裡只管要不要出現、先載筆記頁、做完切回學習頁。
   localStorage nt_first：new＝第一次、還沒做完；in＝做完或跳過；old＝這個功能之前就在用的人，不出現（判斷在 build.py 的 FIRST0，要比別的程式早）。 */
window.__ntFirst=(()=>{const H=document.documentElement,C=H.classList,on=()=>C.contains('ntFirst');
  const c=document.createElement('style');c.textContent='html.ntFirst :is(#nav,#more,#menu,#sdiv,#sx){visibility:hidden!important}html.ntFirstW #cover{opacity:1!important}';document.head.append(c);
  const done=()=>{if(!on())return;C.remove('ntFirst','ntFirstW');try{localStorage.setItem('nt_first','in');}catch(e){}set('L',false);};
  if(on()){set('N',false);setTimeout(()=>{if(C.contains('ntFirstW'))done();},20000);}   /* 筆記頁一直沒好：不要卡在這裡 */
  return {on,up:()=>C.remove('ntFirstW'),done};})();
