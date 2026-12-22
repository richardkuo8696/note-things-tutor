/* 先載看得到的那一頁（12/22 夜）
   根因：學習頁（3.9 MB）和筆記頁（4.2 MB）是同網域的 iframe，共用同一條執行緒。以前開 App 兩頁同時載，
   一段一段輪流跑，眼前那頁要等兩頁都差不多跑完才能用（平板速度約多等 1 倍）。
   做法：只載目前模式要用的那頁；它排好、而且手指停了一下，才在背景載另一頁。
   還沒載好就切過去／按檔案／並排 → 立刻載，好了接著做。兩頁互傳的訊息在對方載好前先排隊（以前會直接不見）。
   localStorage nt_lazy=0＝跟以前一樣兩頁一起載。 */
F.T.addEventListener('load',()=>lazy.ready('T'));F.N.addEventListener('load',()=>lazy.ready('N'));
['pointerdown','keydown'].forEach(t=>addEventListener(t,lazy.touch,true));
lazy.see();lazy.up=1;
{let off=false;try{off=localStorage.getItem('nt_lazy')==='0';}catch(e){}
  if(off){lazy.load('T');lazy.load('N');}
  const t0=performance.now(),tick=()=>{
    if(lazy.asked.T&&lazy.asked.N)return;
    const k=lazy.need(),el=performance.now()-t0;let ok=false;
    try{const h=win(k).document.documentElement;ok=ready[k]&&!h.classList.contains('ntBoot');}catch(e){}
    if(el>9000||(ok&&performance.now()-lazy.last>900&&++lazy.calm>=3)){lazy.load('T');lazy.load('N');return;}
    if(!ok)lazy.calm=0;setTimeout(tick,250);};
  setTimeout(tick,600);}
