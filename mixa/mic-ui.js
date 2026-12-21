/* MIX A 麥克風控制（Richard 12/20 16:52 台灣：麥克風太靈敏，一點點外界聲音就收進去；要小聲講也聽得到、插話立刻停、他有最大控制權）
   1. 設定「麥克風」：靈敏度 低／中（預設）／高、人聲偵測開關、重新記住我的音量、目前狀態。
   2. 暫停收音鍵（平板：語音鍵右邊；手機：設定裡）：按了老師照講，但麥克風聽到什麼都不算，再按一次恢復。每次打開 App 都從「收音中」開始。
   狀態存 localStorage：mic_sens、mic_sv、mic_pause；人聲偵測本身在語音轉接層（beta/bridge.js 的 SV）。 */
(()=>{
  const LSg=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v;}catch(e){return d;}},LSs=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
  LSs('mic_pause','0');
  window.__micPaused=()=>LSg('mic_pause','0')==='1';
  const $=id=>document.getElementById(id);let B=document.body;
  const css=document.createElement('style');
  css.textContent='.mxMicBlk{margin:6px 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.35);border-radius:12px}'+
    '.mxMicBlk b{display:block;font-size:14px;font-weight:700!important;margin-bottom:4px}'+
    '.mxMicBlk label{display:flex!important;gap:10px;align-items:flex-start;font-size:14px!important;margin:8px 0!important;padding:0!important;cursor:pointer;text-align:left}'+
    '.mxMicBlk input[type=radio],.mxMicBlk input[type=checkbox]{width:18px!important;height:18px!important;min-height:0!important;margin:2px 0 0!important;padding:0!important;flex:none;accent-color:currentColor;box-shadow:none!important}'+
    '.mxMicBlk small{display:block;font-size:12px;opacity:.65;margin-top:2px}'+
    '.mxMicBlk .mxMicRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid rgba(127,127,127,.25);font-size:12px}'+
    '.mxMicBlk .mxMicRow button{all:unset;cursor:pointer;font-size:13px;padding:5px 12px;border-radius:999px;border:1px solid rgba(127,127,127,.45)}'+
    '.mxMicBlk .mxMicSt{opacity:.65;flex:1;min-width:140px}'+
    '#mxMicP{display:none}body:not(.v15m):not(.quiet) #mxMicP{all:unset;box-sizing:border-box;position:fixed;z-index:20;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;'+
      'background:var(--pane);color:var(--ink);border:1px solid var(--line);box-shadow:0 2px 10px rgba(0,0,0,.08);cursor:pointer;transition:opacity .2s,scale .25s cubic-bezier(.2,.9,.3,1.3),background-color .2s,color .2s}'+
    'body:not(.v15m):not(.quiet) #mxMicP:active{scale:.9}body.mxMicPaused:not(.v15m):not(.quiet) #mxMicP{background:var(--ink);color:var(--pane);border-color:var(--ink)}';
  /* 自己畫的圖示（不用表情符號）：麥克風＋暫停兩槓／麥克風＋斜線 */
  const ICON_ON='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="6" y="3" width="7" height="11" rx="3.5"/><path d="M3.5 11a6 6 0 0 0 12 0M9.5 17v3"/><path d="M18 5v6M21 5v6"/></svg>';
  const ICON_OFF='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="8.5" y="3" width="7" height="11" rx="3.5"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3M4 3l16 18"/></svg>';
  const setPause=v=>{LSs('mic_pause',v?'1':'0');sync();};
  const sync=()=>{const p=window.__micPaused();if(!B)return;B.classList.toggle('mxMicPaused',p);const b=$('mxMicP');
    if(b&&b.dataset.mxp!==String(p)){b.dataset.mxp=String(p);b.innerHTML=p?ICON_OFF:ICON_ON;const t=p?'暫停收音中：老師照講，麥克風聽到的都不算。按一下恢復':'暫停收音：老師照講，但麥克風先不聽';b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-pressed',p?'true':'false');}
    document.querySelectorAll('.mxMicBlk').forEach(d=>{d.querySelectorAll('input[type=radio]').forEach(r=>{r.checked=r.value===LSg('mic_sens','mid');});
      const c=d.querySelector('input[data-k=sv]');if(c)c.checked=LSg('mic_sv','1')!=='0';const q=d.querySelector('input[data-k=pause]');if(q)q.checked=p;
      const st=d.querySelector('.mxMicSt');if(st){const S=window.__sv,s=S?S.state():'off',L=S?S.level():0;
        const tx=(s==='on'?'人聲偵測運作中':s==='loading'?'人聲偵測載入中':s==='failed'?'人聲偵測載不到，暫時用音量判斷':'開始語音後啟動人聲偵測')+(L?'；已記住你的音量':'；講幾句後會記住你的音量');if(st.textContent!==tx)st.textContent=tx;}});};
  const mk=n=>{const d=document.createElement('div');d.className='mxMicBlk';
    d.innerHTML='<b>麥克風</b>'+
      '<label><input type="radio" name="'+n+'" value="low"><span>靈敏度：低<small>只聽清楚、夠大聲的你；吵的地方用</small></span></label>'+
      '<label><input type="radio" name="'+n+'" value="mid"><span>靈敏度：中（預設）<small>你小聲講也聽得到，雜音和遠處的人聲不算</small></span></label>'+
      '<label><input type="radio" name="'+n+'" value="high"><span>靈敏度：高<small>很小聲也聽；安靜的房間用</small></span></label>'+
      '<label><input type="checkbox" data-k="sv"><span>人聲偵測<small>在裝置上判斷是不是你在講話（不花 AI 費用）。關掉就回到只看音量大小的舊做法</small></span></label>'+
      '<label><input type="checkbox" data-k="pause"><span>暫停收音<small>老師照講，但麥克風聽到的都不算；下次打開 App 會自動恢復</small></span></label>'+
      '<div class="mxMicRow"><span class="mxMicSt"></span><button type="button" data-a="reset">重新記住我的音量</button></div>';
    d.querySelectorAll('input[type=radio]').forEach(r=>{r.onchange=()=>{if(r.checked)LSs('mic_sens',r.value);sync();};});
    d.querySelector('input[data-k=sv]').onchange=e=>{LSs('mic_sv',e.target.checked?'1':'0');sync();};
    d.querySelector('input[data-k=pause]').onchange=e=>setPause(e.target.checked);
    d.querySelector('[data-a=reset]').onclick=()=>{try{window.__sv&&window.__sv.reset();}catch(e){}sync();};
    return d;};
  const inject=()=>{if(!document.body)return;B=document.body;if(!css.parentNode)document.head.appendChild(css);
    ['settings','shSet'].forEach(id=>{const host=$(id);if(!host||host.querySelector('.mxMicBlk'))return;const d=mk('mxMic_'+id);
      const after=host.querySelector('.mxTiBlk')||host.querySelector('.mxTeachBlk');if(after)after.after(d);else{const h=host.querySelector('h2,h3');h?h.after(d):host.prepend(d);}});
    if(!$('mxMicP')&&$('vbtn')){const b=document.createElement('button');b.type='button';b.id='mxMicP';b.onclick=e=>{e.stopPropagation();setPause(!window.__micPaused());};B.append(b);}
    place();sync();};
  /* 平板：放在語音鍵右邊（小鍵盤在左邊，左右對稱） */
  /* 語音鍵的「排版位置」：不含 hover 上浮、按下縮小等 transform，旁邊的鍵照這個放才不會跟著晃（12/20 Richard：滑鼠移到麥克風，旁邊按鈕會晃） */const vbox=v=>{const p=v.offsetParent;if(!p)return v.getBoundingClientRect();const q=p.getBoundingClientRect(),l=q.left+p.clientLeft+v.offsetLeft,t=q.top+p.clientTop+v.offsetTop;return{left:l,top:t,width:v.offsetWidth,height:v.offsetHeight,right:l+v.offsetWidth,bottom:t+v.offsetHeight};};
  /* 12/21 他圈起語音膠囊說重疊：旁邊兩顆鍵（打字、暫停收音）離語音鍵外框只有 14px，
     但語音鍵自己在外框外面還畫一圈光環（外擴 11px），說話／思考時的波紋再往外擴到約 25px → 光環和波紋直接壓在兩顆鍵上。
     改成從光環外緣再留空：鍵離語音鍵外框 30px（打字鍵在 textmode.js 用同一個距離）。 */
  const GAP=30;
  let ro=null;const place=()=>{const b=$('mxMicP'),v=$('vbtn');if(!b||!v||!B||B.classList.contains('v15m'))return;
    /* 語音鍵變寬／變窄（聽、說時變膠囊）當下就重排，不等下一次 0.5 秒輪詢 */
    if(window.ResizeObserver&&(!ro||ro.v!==v)){try{ro&&ro.disconnect();ro=new ResizeObserver(()=>place());ro.v=v;ro.observe(v);}catch(e){}}
    const r=vbox(v);
    if(!r.width){b.style.visibility='hidden';return;}const L=Math.round(r.right+GAP)+'px',T=Math.round(r.top+r.height/2-22)+'px';if(b.style.left!==L)b.style.left=L;if(b.style.top!==T)b.style.top=T;b.style.visibility='';
    /* 12/21 他截圖：語音鍵變成寬膠囊（聽／說時）時，右邊的「畫圖中…」狀態標籤被這顆暫停收音鍵蓋住。
       根因：狀態標籤 #gst 寫死在畫面中線右邊 118px（當初只有一顆圓的語音鍵），之後加了這顆鍵、語音鍵也會變寬，標籤不知道。改成每次排這顆鍵時，標籤跟著排在它右邊 */
    const g=$('gst'),op=g&&g.offsetParent;if(op&&getComputedStyle(g).position==='absolute'){const gl=Math.round(r.right+(b.offsetWidth?GAP+b.offsetWidth:0)+10-op.getBoundingClientRect().left)+'px';if(g.style.left!==gl)g.style.left=gl;}};
  /* 12/20 Richard：學習模式切到檔案管理或筆記時，語音上課直接結束：老師停講、這回合中斷、麥克風關掉（跟按語音鍵結束一樣）。
     並排（學習還看得到）不結束。外框切換時會呼叫 __ntMode('notes'|'tutor'|'split')，App 內的 NativeMode 也是同一個事件。 */
  /* 老師的聲音用約 0.45 秒淡出再停（Richard：切頁時要漸漸變小，不要直接斷音；插話仍是立刻停） */
  let fading=0;const fadeStop=()=>{if(fading)return;fading=1;let k=0;const N=9;const step=()=>{k++;try{window.__voiceGain(Math.max(0,1-k/N));}catch(_){}
      if(k<N){setTimeout(step,50);return;}fading=0;try{window.__voiceStop('已切到筆記，語音上課先結束；回來按一下麥克風再開始');}catch(_){}try{window.__voiceGain(1);}catch(_){}};step();};
  document.addEventListener('nt-mode',e=>{if(e.detail!=='notes')return;try{if(window.__voiceOn&&window.__voiceOn()){fadeStop();}}catch(err){console.warn('[mixa] 切到筆記結束語音',err);}});
  const boot=()=>{inject();setInterval(inject,500);addEventListener('resize',place);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
