/* ===== 測試版 1.5：AI 引擎換成手機版 1.5.0 的架構（v15/build.py 產生；主線沒有這段） =====
   介面完全沿用電腦版，只換掉「老師怎麼想、怎麼畫」：
   ・老師（Gemini Live）只有一個背景工具 show：NON_BLOCKING、回覆 SILENT，呼叫完不會多講一輪，也不用等圖。
   ・系統提示詞約 600 字；上下文 8k 觸發、壓到 4k。
   ・程式幾乎不送訊息給老師（沒有催促、看門狗、規劃、判讀、自動配圖）；只保留 1.5.0 原本的一句：
     老師呼叫 show 後 5 秒都沒出聲，提醒一次直接回答。
   ・畫圖：Haiku 串流寫 Kinema 場景，寫完第一步就上畫板開演，後面的步驟邊寫邊接上；沒過引擎檢查就把錯誤交回去重寫一次。 */
(()=>{
const V15={on:true,n:0,busy:0,conns:0,beta:!!window.__v15beta};window.__v15=V15;
const LSG=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}};
const LSS=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
const ckey=()=>LSG('ntut_claude_key').trim();
const conv=t=>{try{return S2T.conv(String(t||''));}catch(e){return String(t||'');}};
const log=(a,b)=>{try{Ev.add(a,b);}catch(e){}};
/* 手機版面（第 6 段）要用的尺寸：V15.mob＝手機排版；V15.ins＝系統列／瀏海寬度（App 外殼給，網頁用 safe-area） */
V15.mob=false;V15.ins={t:0,r:0,b:0,l:0};
/* 手機畫板上緣讓出左上「安靜模式」那一排（他回報標題被蓋住）；外框（v5）把安靜鍵藏起來時不用讓 */
V15.topRes=()=>{try{const q=document.getElementById('qTog');return q&&getComputedStyle(q).display!=='none'?60:0;}catch(e){return 0;}};
/* 安靜模式的回答列在畫面下方：開著時把畫板底部讓出它的高度，動畫不會被蓋住（拖走或收成小鍵時不用讓） */
V15.botRes=()=>{try{if(document.body.classList.contains('agnv')){let t=1e9,b=0;for(const id of ['qPanel','v15kb']){const q=document.getElementById(id);if(!q||q.classList.contains('moved'))continue;const c=getComputedStyle(q);if(c.display==='none'||c.visibility==='hidden')continue;const r=q.getBoundingClientRect();if(r.height>4){t=Math.min(t,r.top);b=Math.max(b,r.bottom);}}if(b)return Math.round(b-t+8);}for(const id of ['qPanel','qMini']){const q=document.getElementById(id);if(!q||q.classList.contains('moved'))continue;const c=getComputedStyle(q);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05)continue;const r=q.getBoundingClientRect();if(r.height>4)return Math.round(r.height+8);}}catch(e){}return 0;};
/* 12/15：切換語音／無語音的過場中不要觸發 resize（整張畫板重排會卡 60ms 以上、造成跳幀），等過場結束再排 */
setInterval(()=>{try{if(!V15.mob||document.documentElement.classList.contains('v15vt')||performance.now()<(V15._vtHold||0))return;const v=V15.botRes();if(v!==V15._br){V15._br=v;dispatchEvent(new Event('resize'));}}catch(e){}},400);
V15.bs=()=>{if(!V15.mob)return null;const i=V15.ins,land=innerWidth>innerHeight*1.1,tr=V15.topRes(),br=V15.botRes();
  return {W:Math.max(240,Math.round(innerWidth-i.l-i.r-(land?100:0)-12)),H:Math.max(200,Math.round(innerHeight-i.t-i.b-(land?12:110)-10-tr-br)),land,tr,br};};
/* 手機：對話紀錄是從下面蓋上來的，不要像電腦版那樣把畫板往旁邊縮（原本整張圖縮成左上角一小塊） */
setTimeout(()=>{try{const cv=Board&&Board.cv;if(cv&&cv.setInset&&!cv.__v15in){cv.__v15in=1;const si=cv.setInset.bind(cv);cv.setInset=v=>si(V15.mob?0:v);}}catch(e){}},0);
/* 手機畫質：動畫用較小的邏輯尺寸畫再用 CSS 放大（zoom），原本畫布解析度沒跟著放大，加上手機起始畫質把解析度上限壓在 1.5 倍，
   實際只有螢幕像素的四成左右 → 字和線都糊。改成畫布解析度乘上 zoom，手機上限提到 2（降級時 1.5），放大後仍接近原生解析度 */
(()=>{try{const K=window.Kinema;if(!K||K.__v15hd)return;K.__v15hd=1;const p0=K.play;
  K.play=function(el,spec,o){if(V15.mob){o=Object.assign({},o||{});const z=V15.zoom();if(z>1&&!o.print)o.scale=(o.scale||1)*z;
    try{if(K.tiers){if(K.tiers.mid.dpr<2)K.tiers.mid.dpr=2;if(K.tiers.low.dpr<1.5)K.tiers.low.dpr=1.5;}}catch(e){}}
    return p0.call(this,el,spec,o);};}catch(e){console.warn('[v15] hd',e);}})();
/* 手機直式排版：引擎原本把下方 40% 固定留給文字區、世界圖只能用上面 60%，圖又是被寬度卡住 → 圖小、上下大片空白、文字孤零零在底部。
   改成文字區只佔它實際需要的高度，圖用剩下的空間重新取景，然後「圖＋文字」整組垂直置中（偏上一點），文字緊接在圖下方 */
(()=>{try{const K=window.Kinema,S=K&&K.Scene;if(!S||S.prototype.__v15pt)return;S.prototype.__v15pt=1;const L0=S.prototype.layout;
  S.prototype.layout=function(W,H){L0.call(this,W,H);try{
    if(!V15.mob||!this.hasWorld||!this.zones||!this.zones.side||!this.cam||H<W*1.15)return this;
    const Z=this.zones,side=this.nodes.filter(n=>n.space==='flow'&&n.zone==='side');if(!side.length)return this;
    const sb=n=>{const b=n.box(),k=n.fk||1;return [n.fy-(b[3]-b[1])*k/2,n.fy+(b[3]-b[1])*k/2];};
    let sT=1e9,sB=-1e9;side.forEach(n=>{const r=sb(n);sT=Math.min(sT,r[0]);sB=Math.max(sB,r[1]);});
    const sideH=sB-sT,gap=Math.max(10,this.R.S*0.9),top=Z.stage[1],bot=Z.side[3];
    if(!(sideH>0)||sideH>(bot-top)*0.45)return this;
    /* 圖的可用高度＝總高－文字－間距，重新取景與標籤避讓 */
    Z.stage=[Z.stage[0],top,Z.stage[2],bot-sideH-gap];this.fit();this.solveLabels();this.fit();
    /* 量圖實際用到的上下範圍（螢幕座標） */
    let wT=1e9,wB=-1e9;const c=this.cam;
    for(const t of this.times){this.evaluate(t);for(const n of this.nodes){if(n.space!=='world'||!n.visible()||n.def.noFit)continue;const it=n.item();
      const a=c.oy+c.z*(-it.y1*c.s+it.t),b=c.oy+c.z*(-it.y0*c.s+it.b);if(a<wT)wT=a;if(b>wB)wB=b;
      if(n.label){const li=this.labelItem(n,it,n.label.slot);const la=c.oy+c.z*(-li.y1*c.s+li.t),lb=c.oy+c.z*(-li.y0*c.s+li.b);if(la<wT)wT=la;if(lb>wB)wB=lb;}}}
    if(!(wB>wT))return this;
    const total=(wB-wT)+gap+sideH,y=top+Math.max(0,(bot-top-total)*0.42),dy=y-wT;
    c.oy+=dy;const sy=wB+dy+gap-sT;side.forEach(n=>{n.fy+=sy;});
    Z.stage=[Z.stage[0],y,Z.stage[2],wB+dy];Z.side=[Z.side[0],wB+dy+gap,Z.side[2],wB+dy+gap+sideH];
    this._report=null;if(this.t!=null)this.evaluate(this.t);
  }catch(e){console.warn('[v15] portrait',e);}return this;};}catch(e){console.warn('[v15] portrait',e);}})();
/* 新預設風格（ntl 淺色／ntd 深色）要乾淨：動畫的線與字不加發光、不墊柔光（深色原本會自動開 0.6 的發光，字和線旁邊會有一圈模糊漸層） */
(()=>{try{const K=window.Kinema;if(!K||!K.resolveTheme||K.__v15flat)return;K.__v15flat=1;const r0=K.resolveTheme;
  K.resolveTheme=function(){const T=r0.apply(this,arguments);try{if(T&&(T.name==='ntl'||T.name==='ntd'))T.glow=0;}catch(e){}return T;};}catch(e){console.warn('[v15] flat',e);}})();
/* 拿掉所有背景音樂（他 12/15 說所有模式都不要音樂與音樂選項）：不播放、側欄／抽屜的「背景鋼琴」開關與設定裡的音量都不顯示 */
(()=>{try{if(typeof Music!=='undefined'&&Music){const off=()=>{};try{Music.duck&&Music.duck(0);}catch(e){}Music.start=off;Music.toggle=off;Music.vol=off;Music.duck=off;Music.playing=()=>false;}
  document.querySelectorAll('audio').forEach(a=>{try{if(/music\//.test(a.currentSrc||a.src||'')){a.pause();a.removeAttribute('src');}}catch(e){}});
  const st=document.createElement('style');st.textContent='button[aria-label="背景鋼琴"],label[for=mvol],#mvol,#mvol+small{display:none!important}';document.head.appendChild(st);}catch(e){console.warn('[v15] nomusic',e);}})();
/* 手機輕微震動回饋（他 12/15：手機適當部分加一點點震動）：底部按鈕、抽屜、面板按鈕輕點一下；開關、確認類稍明顯一點。
   App 裡走原生 performHapticFeedback（跟系統觸感設定、很輕），網頁版用 navigator.vibrate。電腦／平板不震。 */
V15.hap=k=>{try{if(!V15.mob)return;const N=window.NativePocket;if(N&&N.haptic){N.haptic(k||'tap');return;}if(navigator.vibrate)navigator.vibrate(k==='on'?[10,40,10]:k==='done'?14:8);}catch(e){}};
document.addEventListener('click',e=>{try{if(!V15.mob)return;const b=e.target.closest&&e.target.closest('button,[role=button],select');if(!b||b.id==='vbtn')return;
  if(b.closest('#qTog,#v15depth'))return V15.hap('on');
  if(b.id==='ssave'||b.closest('#v15fine')&&/pri|ok|yes/.test(b.className+' '+(b.dataset.a||'')))return V15.hap('done');
  if(b.closest('#v15bar,#rail,#qPanel,#qMini,#v15sheet,#v15kb,#cvPanel,#settings,#v15fine,#qOpts,.pop,#themes'))V15.hap('tap');}catch(e2){}},true);
/* 科目太多（他 12/15：科目過多可以簡單隱藏某些）：抽屜／側欄只列前 5 個科目（目前的科目一定在），其他收進「更多科目」，點一下展開／收起 */
(()=>{try{if(typeof renderRail!=='function')return;const r0=renderRail,MAX=5;let all=false;
  const st=document.createElement('style');st.textContent='#rail button.v15hid{display:none!important}#rail button.v15more .nm{opacity:.75}#rail button.v15more svg{transition:transform .25s ease}#rail button.v15more.up svg{transform:rotate(180deg)}';document.head.appendChild(st);
  renderRail=function(){const res=r0.apply(this,arguments);try{const r=$('rail');if(!r)return res;const kids=[...r.children];const hr=kids.findIndex(k=>k.tagName==='HR');const subs=(hr<0?[]:kids.slice(0,hr)).filter(k=>k.tagName==='BUTTON');
    if(subs.length<=MAX+1)return res;let n=0;subs.forEach((b,i)=>{if(i>=MAX&&!b.classList.contains('on')&&!all){b.classList.add('v15hid');n++;}});
    const m=document.createElement('button');m.type='button';m.className='v15more'+(all?' up':'');const cnt=subs.length-MAX;m.setAttribute('aria-label',all?'收起科目':'更多科目');m.title=m.getAttribute('aria-label');
    m.innerHTML='<span class="ic"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span><span class="nm"></span>';m.lastChild.textContent=all?'收起':'更多科目（'+cnt+'）';
    /* 12/15 他：「更多科目／收起」動畫沒優化 → 不重建清單，原地把多出來的科目一個接一個滑出／收回（高度展開、下面的項目跟著滑動），箭頭轉向 */
    m.onclick=e=>{e.stopPropagation();all=!all;const ex=subs.filter((b,i)=>i>=MAX&&!b.classList.contains('on'));m.classList.toggle('up',all);m.setAttribute('aria-label',all?'收起科目':'更多科目');m.title=m.getAttribute('aria-label');m.lastChild.textContent=all?'收起':'更多科目（'+cnt+'）';
      const RMm=matchMedia('(prefers-reduced-motion:reduce)').matches;const gp=parseFloat(getComputedStyle(r).rowGap)||0;const ez='cubic-bezier(.22,1,.36,1)';
      if(all){ex.forEach((b,i)=>{b.classList.remove('v15hid');if(RMm)return;const h=b.offsetHeight;b.animate([{marginTop:(-h-gp)+'px',opacity:0,clipPath:'inset(100% 0 0 0)'},{marginTop:'0px',opacity:1,clipPath:'inset(0 0 0 0)'}],{duration:320,delay:i*28,easing:ez,fill:'backwards'});});}
      else{if(RMm){ex.forEach(b=>b.classList.add('v15hid'));return;}const as=ex.slice().reverse().map((b,i)=>b.animate([{marginTop:'0px',opacity:1,clipPath:'inset(0 0 0 0)'},{marginTop:(-b.offsetHeight-gp)+'px',opacity:0,clipPath:'inset(100% 0 0 0)'}],{duration:240,delay:i*18,easing:'cubic-bezier(.55,0,.45,1)',fill:'forwards'}));
        Promise.all(as.map(a=>a.finished.catch(()=>{}))).then(()=>{if(all)return;ex.forEach(b=>b.classList.add('v15hid'));as.forEach(a=>a.cancel());});}};r.insertBefore(m,kids[hr]);}catch(e){}return res;};
  setTimeout(()=>{try{renderRail();}catch(e){}},0);}catch(e){console.warn('[v15] rail more',e);}})();
/* 手機：打開筆記／總整理這類全螢幕面板時，抽屜跟著收起來，不要疊在後面 */
(()=>{try{const ov=document.getElementById('clov');if(!ov)return;new MutationObserver(()=>{if(V15.mob&&ov.classList.contains('show'))document.body.classList.remove('v15rail');}).observe(ov,{attributes:true,attributeFilter:['class']});}catch(e){}})();
/* 手機所有出現／消失都要平滑（他 12/15：手機動畫不連貫、沒有絲滑過渡）：
   原本遮罩、打字列、拍照選單、安靜模式回答列是 display 直接切換（瞬間出現或消失），麥克風收起時按鈕列寬度一下跳掉。
   改成淡入淡出＋小位移（@starting-style＋display allow-discrete，只用 opacity／translate，GPU 合成不卡），麥克風寬度收合。 */
(()=>{try{const st=document.createElement('style');st.textContent=
'body.v15m #v15scrim{display:block!important;opacity:0;pointer-events:none;transition:opacity .3s ease}'+
'body.v15m:is(.v15rail,.v15sheet) #v15scrim{opacity:1;pointer-events:auto}'+
'body.v15m #v15kb,body.v15m #v15sheet,body.v15m #qPanel,body.v15m #qMini{transition:display .32s allow-discrete}'+
'body.v15m.v15kb #v15kb,body.v15m.v15sheet #v15sheet{animation:none!important}'+
'body.v15m #cvPanel{transform:none!important}'+
'body.v15m #v15bar #vbtn#vbtn{transition:width .34s cubic-bezier(.2,.9,.25,1),height .34s cubic-bezier(.2,.9,.25,1),margin .34s cubic-bezier(.2,.9,.25,1),opacity .22s ease,box-shadow .2s,transform .2s,background .3s!important}'+
'@media (prefers-reduced-motion:reduce){body.v15m #v15scrim{transition:none}}'+
/* 12/15 他：麥克風圓鈕上下不對稱 → 觸控螢幕點過後 :hover 會黏住，#vbtn:hover 的上移 2–3px 就一直留著。觸控裝置不做 hover 位移 */
'@media (hover:none){#vbtn:hover:not(:active),body #v15bar #vbtn#vbtn:hover:not(:active){transform:none!important}}';
document.head.appendChild(st);
  /* 變形（他 12/15：不要單純淡入淡出，要變形感與絲滑滑動）：面板從按下的那顆按鈕「長出來」——
     一開始只露出按鈕大小的膠囊、就在按鈕的位置，接著窗口滑開撐成整個面板；收起時反過來縮回按鈕。
     只動 clip-path 與 translate（不縮放內容、不重排版面），收起時 display 由上面的 allow-discrete 撐住到動畫結束。 */
  const RM=matchMedia('(prefers-reduced-motion:reduce)');
  const morph=(el,src,open)=>{try{if(!V15.mob||RM.matches||!el||!src||document.documentElement.classList.contains('v15vt')||performance.now()<(V15._vtHold||0))return;/* 切換模式的 View Transition 已經在做形變，不要再疊一層 */const a=el.getBoundingClientRect(),b=src.getBoundingClientRect();if(a.width<8||b.width<4)return;
    const cs=getComputedStyle(el),R=parseFloat(cs.borderTopLeftRadius)||22;(el.__v15m||[]).forEach(x=>{try{x.cancel();}catch(e){}});if(el.__v15g)el.__v15g.remove();
    /* 影子形狀：一個跟面板同底色、同框線、同陰影的空殼，從按鈕的位置與大小長成面板（只有它一個元素在動，不影響版面） */
    const g=document.createElement('div');g.setAttribute('aria-hidden','true');
    g.style.cssText='position:fixed;pointer-events:none;box-sizing:border-box;margin:0;z-index:'+Math.min(29,cs.zIndex==='auto'?29:+cs.zIndex)+';background:'+cs.background+';border:'+cs.border+';box-shadow:'+cs.boxShadow;
    if(!/rgba?\((?!0, 0, 0, 0)|gradient|url/.test(cs.background))g.style.background='var(--pane,#fff)';
    el.parentNode.insertBefore(g,el);el.__v15g=g;
    const S={left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',borderRadius:(b.height/2)+'px'},E={left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px',borderRadius:R+'px'};
    const ez='cubic-bezier(.22,1,.36,1)',ez2='cubic-bezier(.55,0,.35,1)';
    const ga=g.animate(open?[{...S,opacity:1},{...E,opacity:1}]:[{...E,opacity:1},{...S,opacity:.9,offset:.85},{...S,opacity:0}],{duration:open?520:360,easing:open?ez:ez2,fill:'forwards'});
    const ea=el.animate(open?[{opacity:0,translate:'0 10px'},{opacity:0,translate:'0 10px',offset:.45},{opacity:1,translate:'0 0'}]:[{opacity:1},{opacity:0,offset:.35},{opacity:0}],{duration:open?520:360,easing:'ease-out'});
    el.__v15m=[ga,ea];ga.onfinish=()=>{g.remove();if(el.__v15g===g)el.__v15g=null;};}catch(e){}};
  V15.morph=morph;
  const btn=l=>(document.body.classList.contains('agnv')&&document.getElementById('agPlus'))||document.querySelector('#v15bar button[aria-label="'+l+'"]');
  const B=document.body;let pk=B.classList.contains('v15kb'),ps=B.classList.contains('v15sheet'),pq=B.classList.contains('qmin'),pQ=B.classList.contains('quiet');
  new MutationObserver(()=>{const c=B.classList;const k=c.contains('v15kb'),sh=c.contains('v15sheet'),qm=c.contains('qmin'),qu=c.contains('quiet');
    if(k!==pk&&!c.contains('agnv'))morph($('v15kb'),btn('打字問'),k);if(sh!==ps)morph($('v15sheet'),btn('拍照或上傳'),sh);
    if(qu&&pQ&&qm!==pq){if(qm)morph($('qMini'),$('qPanel'),true);else morph($('qPanel'),$('qMini'),true);}
    pk=k;ps=sh;pq=qm;pQ=qu;}).observe(B,{attributes:true,attributeFilter:['class']});
  const cv=$('cvPanel');if(cv){let pc=cv.classList.contains('show');new MutationObserver(()=>{const o=cv.classList.contains('show');if(o!==pc)morph(cv,btn('對話紀錄'),o);pc=o;}).observe(cv,{attributes:true,attributeFilter:['class']});}}catch(e){console.warn('[v15] smooth',e);}})();
/* 手機無語音模式（他 12/15 07:51）：打字框和下面的快捷選項卡重疊；無語音就不要那排選項卡，只在一開始讓他選科目，之後就打字。
   做法（只在手機＋無語音）：打字列常駐在按鈕列上方；老師的文字回覆（#agTx）放在打字列上方，選項卡、回答列標題、小膠囊都不顯示；
   一開始（老師還沒回過話）打字列上方列出科目讓他點，之後只剩打字。畫板讓出打字列＋回覆的高度。電腦、平板、有語音時都不變。 */
(()=>{try{const st=document.createElement('style');st.textContent=
'body.v15m.agnv #v15kb{display:flex!important;flex-wrap:wrap}'+
'body.v15m.agnv #v15kb .agchips{display:none!important}'+
'body.v15m.agnv :is(#qOpts,#qHead,#qRow,#qMini){display:none!important}'+
'body.v15m.agnv #qPanel:not(.moved){display:flex!important;bottom:calc(var(--v15sb) + 12px + var(--v15kbh,64px) + 6px)!important}'+
'body.v15m.v15land.agnv #qPanel:not(.moved){bottom:calc(var(--v15sb) + 12px + var(--v15kbh,64px) + 8px)!important}'+
'body.v15m.agnv:not(:has(#agTx:not(:empty))) #qPanel{display:none!important;opacity:0;scale:.97}'+
'body.v15m.agnv #qPanel{opacity:1;scale:1;transform-origin:50% 100%;transition:opacity .3s ease,scale .4s cubic-bezier(.22,1,.36,1),bottom .38s cubic-bezier(.22,1,.36,1),display .4s allow-discrete!important}'+
'@starting-style{body.v15m.agnv #qPanel{opacity:0;scale:.97}}'+
'body.v15m.agnv #agTx{interpolate-size:allow-keywords;height:auto;transition:height .35s cubic-bezier(.22,1,.36,1)}'+
'body.v15m.agnv #agv{bottom:calc(var(--v15sb,0px) + 24px + var(--agqp,0px) + var(--v15kbh,0px))!important}'+
'#v15kb .v15subj{display:none}body.v15m.agnv #v15kb .v15subj{display:flex;max-height:0;opacity:0;padding-top:0!important;padding-bottom:0!important;pointer-events:none;transition:max-height .38s cubic-bezier(.22,1,.36,1),opacity .25s ease,padding .38s cubic-bezier(.22,1,.36,1)}'+
'body.v15m.agnv:not(:has(#agTx:not(:empty))) #v15kb .v15subj{max-height:52px;opacity:1;padding-top:2px!important;padding-bottom:4px!important;pointer-events:auto}'+
'#v15kb .v15subj{flex-basis:100%;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 2px 4px;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent)}#v15kb .v15subj::-webkit-scrollbar{display:none}'+
'#v15kb .v15subj b{font-weight:500;font-size:12px;color:var(--mut,#888);align-self:center;white-space:nowrap;padding:0 4px}'+
'body.v15m #v15kb .v15subj button{all:unset;width:auto!important;height:auto!important;display:block!important;flex:none;padding:7px 13px;border-radius:16px;border:1px solid var(--line);font:14px var(--ui,system-ui);color:var(--ink);background:var(--pane);white-space:nowrap;transition:background .2s,color .2s,transform .15s}'+
'body.v15m #v15kb .v15subj button:active{transform:scale(.95)}body.v15m #v15kb .v15subj button.on{background:var(--ink);color:var(--pane)}';
document.head.appendChild(st);
  setTimeout(()=>{try{const kb=document.getElementById('v15kb');if(!kb)return;
  /* 12/15：只有高度真的變了才寫 --v15kbh（寫在 body 上會讓整頁重算樣式，按＋、開拍照選單時卡 40ms 以上） */
  let hv=-1,hq=0;const setH0=()=>{hq=0;const v=getComputedStyle(kb).display!=='none'?Math.round(kb.getBoundingClientRect().height):0;if(v!==hv){hv=v;document.body.style.setProperty('--v15kbh',v+'px');}};const setH=()=>{if(!hq){hq=1;requestAnimationFrame(setH0);}};
  try{new ResizeObserver(setH).observe(kb);}catch(e){}new MutationObserver(setH).observe(document.body,{attributes:true,attributeFilter:['class']});
  const subs=()=>{const r=document.getElementById('rail');if(!r)return [];const kids=[...r.children];const hr=kids.findIndex(k=>k.tagName==='HR');return (hr<0?[]:kids.slice(0,hr)).filter(k=>k.tagName==='BUTTON'&&!k.classList.contains('v15more'));};
  const fill=()=>{try{let w=kb.querySelector('.v15subj');if(!w){w=document.createElement('div');w.className='v15subj';kb.prepend(w);}
    const L=subs();const key=L.map(b=>(b.querySelector('.nm')||b).textContent.trim()+(b.classList.contains('on')?'*':'')).join('|');if(w.dataset.k===key)return;w.dataset.k=key;
    w.innerHTML='<b>科目</b>';L.forEach(b=>{const n=(b.querySelector('.nm')||b).textContent.trim();if(!n)return;const x=document.createElement('button');x.type='button';x.textContent=n;if(b.classList.contains('on'))x.className='on';
      x.onclick=e=>{e.stopPropagation();try{b.click();}catch(_){}document.body.classList.remove('v15rail');setTimeout(()=>{fill();const i=kb.querySelector('textarea,input');i&&i.focus();},60);};w.append(x);});}catch(e){}};
  setInterval(()=>{if(V15.mob&&document.body.classList.contains('agnv'))fill();},800);setTimeout(fill,600);}catch(e){console.warn('[v15] nv kb2',e);}},0);
}catch(e){console.warn('[v15] nv kb',e);}})();
/* 12/15 他：「UI 大幅優化更簡潔，參考其他 AI 介面」（只限手機＋無語音）。像 ChatGPT／Claude App 的首頁：
   中間一句問候、底部一個圓角輸入框；功能（拍照、考我、字卡、專注、科目、對話紀錄、設定）收進輸入框左邊的「＋」，
   問候下面只留 3 個文字建議，一打字或鍵盤一開就收起；提醒縮成左上角鈴鐺（有事時一個小點）；下面的按鈕列併進輸入框。
   功能全部保留，只是收起來；面板一樣從「＋」變形長出來。電腦、平板、有語音時都不變。 */
(()=>{try{const E='cubic-bezier(.22,1,.36,1)',S='body.v15m';const st=document.createElement('style');st.textContent=
S+' #v15bar{opacity:0;translate:0 24px;pointer-events:none;transition:opacity .25s ease,translate .4s '+E+'!important}'+
S+' #v15kb{bottom:calc(var(--v15sb) + 12px)!important;flex-wrap:nowrap!important;align-items:flex-end!important;gap:4px!important;padding:6px!important;border-radius:28px!important;box-shadow:0 6px 24px rgba(0,0,0,.08)!important}'+
'body.v15m.v15land #v15kb{right:calc(var(--v15sr) + 12px)!important}'+
S+' #v15kb .v15subj{display:none!important}'+
S+' #v15kb textarea{padding-left:4px!important}'+
'#agPlus{display:none}'+S+' #v15kb #agPlus{all:unset;box-sizing:border-box;display:grid!important;place-items:center;flex:none;width:44px!important;height:44px!important;border-radius:50%;color:var(--ink);background:transparent;cursor:pointer;transition:background .2s,rotate .4s '+E+'}'+
S+' #v15kb #agPlus svg{width:22px;height:22px}'+S+' #v15kb #agPlus:active{background:color-mix(in srgb,var(--ink) 8%,transparent)}'+
S+'.agmenu #v15kb #agPlus{rotate:45deg;background:color-mix(in srgb,var(--ink) 8%,transparent)}'+
S+' #qPanel:not(.moved){bottom:calc(var(--v15sb) + 12px + var(--v15kbh,64px) + 8px)!important}'+
S+' #agv{bottom:calc(var(--v15sb,0px) + 24px + var(--agqp,0px) + var(--v15kbh,0px))!important}'+
S+' #idle{top:calc(var(--v15st) + 64px)!important;bottom:calc(var(--v15sb) + 24px + var(--v15kbh,64px))!important;gap:0!important;transition:opacity .3s ease,translate .45s '+E+'}'+
S+'.v15ime #idle,'+S+'.agmenu #idle{opacity:0;translate:0 -12px;pointer-events:none}'+
S+' #v15hello b{font-size:24px!important;font-weight:600!important;letter-spacing:.02em!important}'+
/* 建議：3 個文字小膠囊 */
S+' #agModes{display:flex!important;flex-wrap:wrap;justify-content:center;gap:8px!important;width:auto!important;max-width:min(92vw,400px);margin:20px auto 0!important;transition:opacity .25s ease,translate .4s '+E+'}'+
S+' #agModes button{aspect-ratio:auto!important;min-height:0!important;height:auto!important;flex-direction:row!important;gap:0!important;padding:8px 14px!important;border-radius:18px!important;font-size:14px!important;box-shadow:none!important;background:transparent!important}'+
S+' #agModes button:nth-child(n+4),'+S+' #agModes .agi{display:none!important}'+
S+':is(:has(#v15kb.has),:has(#agTx:not(:empty))) #agModes{opacity:0;translate:0 8px;pointer-events:none}'+
/* 提醒：左上角鈴鐺 */
S+' #agToday{position:fixed!important;z-index:9;left:calc(var(--v15sl,0px) + 12px);top:calc(var(--v15st,0px) + 10px);margin:0!important;width:36px!important;height:36px!important;min-height:0!important;padding:0!important;border-radius:50%!important;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.08)!important}'+
S+' #agToday :is(span,small){display:none!important}'+S+' #agToday .agi{width:18px;height:18px;color:var(--ink)}'+
S+' #agToday:not(.empty)::after{content:"";position:absolute;top:6px;right:7px;width:7px;height:7px;border-radius:50%;background:#e5484d;box-shadow:0 0 0 2px var(--pane,#fff)}'+
/* ＋選單 */
'#agMenu{display:none}'+S+' #agMenu{display:none;position:fixed;z-index:31;left:calc(var(--v15sl) + 10px);right:calc(var(--v15sr) + 10px);bottom:calc(var(--v15sb) + 12px + var(--v15kbh,64px) + 8px);translate:0 calc(-1 * var(--v15ime,0px));max-height:calc(100% - var(--v15st) - var(--v15sb) - var(--v15kbh,64px) - 90px);overflow:auto;box-sizing:border-box;padding:10px;border-radius:24px;background:var(--pane);border:1px solid var(--line);box-shadow:0 14px 40px rgba(0,0,0,.14);flex-direction:column;gap:6px;font-family:var(--ui,system-ui);transition:display .4s allow-discrete}'+
'body.v15m.v15land #agMenu{right:calc(var(--v15sr) + 12px)}'+
'body.v15m:not(.v15land) #agMenu{left:0;right:0;margin-inline:auto;width:min(240px,calc(100% - 20px))}body.v15m.v15land #agMenu{left:auto;width:240px}'+
S+'.agmenu #agMenu{display:flex}'+
'#agMenu[data-q]{display:none!important;transition:none!important}'+
'#agMenu .sj{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 2px 8px;border-bottom:1px solid var(--line);margin-bottom:2px}#agMenu .sj::-webkit-scrollbar{display:none}'+
'#agMenu .sj b{font-weight:500;font-size:12px;color:var(--mut,#888);align-self:center;white-space:nowrap;padding:0 4px}'+
'#agMenu .sj button{all:unset;flex:none;padding:7px 13px;border-radius:16px;border:1px solid var(--line);font-size:14px;color:var(--ink);white-space:nowrap;cursor:pointer}#agMenu .sj button.on{background:var(--ink);color:var(--pane)}'+
'#agMenu .gr{display:grid;grid-template-columns:1fr;gap:2px}'+
'#agMenu .gr button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;min-height:46px;padding:8px 12px;border-radius:14px;font-size:15px;color:var(--ink);cursor:pointer;transition:background .15s}'+
'#agMenu .gr button:active{background:color-mix(in srgb,var(--ink) 7%,transparent)}#agMenu .gr svg{width:20px;height:20px;flex:none;opacity:.85}#agMenu .gr span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'#agMenu .gr button{opacity:0;translate:0 6px;transition:opacity .25s ease,translate .35s '+E+',background .15s}'+S+'.agmenu #agMenu .gr button{opacity:1;translate:0 0;transition-delay:calc(.12s + var(--i,0) * 18ms),calc(.12s + var(--i,0) * 18ms),0s}'+
/* 對話紀錄：按鈕列收起後，面板上自己帶關閉 */
'#agCvX{display:none}'+S+' #cvPanel #agCvX{display:grid;place-items:center;width:28px;height:28px;padding:0;margin-left:4px;border-radius:50%}';
document.head.appendChild(st);
  const B=document.body,X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const subs=()=>{const r=$('rail');if(!r)return [];const k=[...r.children],hr=k.findIndex(x=>x.tagName==='HR');return (hr<0?[]:k.slice(0,hr)).filter(x=>x.tagName==='BUTTON'&&!x.classList.contains('v15more'));};
  /* 12/20 他：按＋→「拍照或上傳」，會在原本的選單上再疊一層畫面把舊的蓋住，很亂。
     根因：同一條路有兩個獨立的面板——＋選單（#agMenu）和舊按鈕列留下的上傳選單（#v15sheet），各自有開關動畫、彼此不知道對方：
     點「拍照或上傳」時＋選單一邊縮回＋（影子殼＋介面淡出快照），上傳選單一邊從看不見的舊按鈕長出來，同一時間畫面上有兩三層殼疊著；
     兩個面板也沒有互斥（上傳選單開著時再按＋，＋選單直接疊在上面）。
     修法：＋選單是手機首頁唯一的選單。「拍照或上傳」在同一個框裡換成第二層（拍照、從相簿選、選檔案、返回），框只做高度變形，不再開第二個面板；
     ＋選單打開時先關掉其他底部面板，其他面板（上傳選單、側欄）打開時＋選單立刻收起（不跑縮回動畫，免得兩層同時在動）。 */
  const close=quick=>{if(!B.classList.contains('agmenu'))return;const m=$('agMenu'),p=$('agPlus');if(quick&&m){m.dataset.q='1';(m.__v15m||[]).forEach(x=>{try{x.cancel();}catch(_){}});if(m.__v15g){m.__v15g.remove();m.__v15g=null;}}B.classList.remove('agmenu');if(m&&m.dataset.q){requestAnimationFrame(()=>{delete m.dataset.q;});}else V15.morph&&V15.morph(m,p,false);};
  const build=lv=>{const m=$('agMenu');const L=subs();m.dataset.lv=lv||'';
    /* 12/15 他選「留 3 項，其他靠打字」：＋只剩打字（語音模式）、拍照或上傳、科目與設定；科目列、模式、對話紀錄不放進來 */
    let h='';if(0&&L.length){h+='<div class="sj"><b>科目</b>'+L.map((b,i)=>'<button type="button" data-s="'+i+'"'+(b.classList.contains('on')?' class="on"':'')+'>'+((b.querySelector('.nm')||b).textContent.trim().replace(/[<&]/g,''))+'</button>').join('')+'</div>';}
    const it=[];const bar=l=>document.querySelector('#v15bar button[aria-label="'+l+'"]');
    if(lv==='cam'){/* 第二層：直接用上傳選單裡的三顆（拍照、相簿、檔案），外加返回 */
      it.push(['back','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>','返回']);
      document.querySelectorAll('#v15sheet button[data-u]').forEach(b=>{const sv=b.querySelector('svg');it.push(['u:'+b.dataset.u,sv?sv.outerHTML:'',b.textContent.trim()]);});}else{
    const kbb=bar('打字問');if(kbb&&!B.classList.contains('agnv'))it.push(['type',kbb.innerHTML,'打字']);const cam=bar('拍照或上傳');if(cam)it.push(['cam',cam.innerHTML,'拍照或上傳']);
    if(0)document.querySelectorAll('#agModes button').forEach((b,i)=>{if(i===0&&cam)return;it.push(['m'+i,(b.querySelector('svg')||{}).outerHTML||'',(b.querySelector('span')||b).textContent]);});
    const ch=0&&bar('對話紀錄');if(ch)it.push(['chat',ch.innerHTML,'對話紀錄']);const mn=bar('科目與設定');if(mn)it.push(['menu',mn.innerHTML,'科目與設定']);}
    h+='<div class="gr">'+it.map((x,i)=>'<button type="button" data-a="'+x[0]+'" style="--i:'+i+'">'+x[1]+'<span>'+x[2].replace(/[<&]/g,'')+'</span></button>').join('')+'</div>';m.innerHTML=h;
    m.onclick=e=>{const b=e.target.closest('button');if(!b)return;try{navigator.vibrate&&navigator.vibrate(8);}catch(_){}
      if(b.dataset.s!=null){const t=subs()[+b.dataset.s];try{t&&t.click();}catch(_){}B.classList.remove('v15rail');m.querySelectorAll('.sj button').forEach(x=>x.classList.toggle('on',x===b));setTimeout(()=>{close();const ta=document.querySelector('#v15kb textarea');ta&&ta.focus();},160);return;}
      const a=b.dataset.a;
      if(a==='cam'||a==='back'){swap(a==='cam'?'cam':'');return;}
      if(a&&a.startsWith('u:')){const t=document.querySelector('#v15sheet button[data-u="'+a.slice(2)+'"]');close(true);try{t&&t.click();}catch(_){}return;}/* 同一個點擊裡直接開檔案選擇（瀏覽器要求要在使用者的點擊當下） */
      close(a==='menu');if(a==='type'){B.classList.add('agtype');setTimeout(()=>{const ta=document.querySelector('#v15kb textarea');ta&&ta.focus();},80);return;}setTimeout(()=>{if(/^m\d/.test(a)){const t=document.querySelectorAll('#agModes button')[+a.slice(1)];t&&t.click();}else{const t=bar({cam:'拍照或上傳',chat:'對話紀錄',menu:'科目與設定'}[a]);t&&t.click();}},a==='cam'?0:120);};};
  /* 換層：框從舊高度平滑變到新高度，新的選項依序淡入；同一個框，不會出現第二層殼 */
  const swap=lv=>{const m=$('agMenu');if(!m)return;const h0=m.getBoundingClientRect().height,y0=m.getBoundingClientRect().bottom;build(lv);const r=m.getBoundingClientRect(),h1=r.height;
    if(!RM.matches&&Math.abs(h1-h0)>1){try{(m.__v15sw||{}).cancel&&m.__v15sw.cancel();m.__v15sw=m.animate([{height:h0+'px',overflow:'hidden'},{height:h1+'px',overflow:'hidden'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});}catch(_){}}
    m.querySelectorAll('.gr button').forEach((b,i)=>{try{b.animate([{opacity:0,translate:(lv?'12px':'-12px')+' 0'},{opacity:1,translate:'0 0'}],{duration:260,delay:60+i*25,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});}catch(_){}});
    const f=m.querySelector('.gr button'+(lv?':not([data-a="back"])':''));try{f&&f.focus({preventScroll:true});}catch(_){}};
  const RM=matchMedia('(prefers-reduced-motion:reduce)');
  const wire=()=>{const kb=$('v15kb');if(!kb||!kb.querySelector('textarea'))return false;if($('agPlus'))return true;
    const p=document.createElement('button');p.type='button';p.id='agPlus';p.setAttribute('aria-label','更多功能');p.innerHTML=X;kb.insertBefore(p,kb.querySelector('textarea'));
    const m=document.createElement('div');m.id='agMenu';m.setAttribute('role','menu');m.setAttribute('aria-label','更多功能');document.body.append(m);
    p.onclick=e=>{e.stopPropagation();if(B.classList.contains('agmenu')){close();return;}['v15sheet','v15rail','v15kb'].forEach(k=>B.classList.remove(k));build('');try{document.activeElement&&document.activeElement.blur();}catch(_){}B.classList.add('agmenu');requestAnimationFrame(()=>V15.morph&&V15.morph(m,p,true));};
    document.addEventListener('pointerdown',e=>{if(B.classList.contains('agmenu')&&!e.target.closest('#agMenu,#agPlus'))close();},true);
    /* 互斥：別的底部面板（上傳選單、側欄）一打開，＋選單就立刻收起 */
    new MutationObserver(()=>{if(B.classList.contains('agmenu')&&(B.classList.contains('v15sheet')||B.classList.contains('v15rail')))close(true);}).observe(B,{attributes:true,attributeFilter:['class']});
    kb.querySelector('textarea').addEventListener('focus',close);
    const cv=$('cvPanel'),hd=cv&&cv.querySelector('header');if(hd&&!$('agCvX')){const x=document.createElement('button');x.type='button';x.id='agCvX';x.setAttribute('aria-label','關閉');x.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';x.onclick=()=>{try{$('cvBtn').click();}catch(_){}};hd.append(x);}
    return true;};
  if(!wire()){const iv=setInterval(()=>{if(wire())clearInterval(iv);},300);setTimeout(()=>clearInterval(iv),15000);}
}catch(e){console.warn('[v15] nv home',e);}})();
/* 12/15 他：手機無語音模式「切換動畫完全不連貫」、「鍵盤出來左上的鈴鐺會位移」。
   原因 1：切換分兩段——按下開關先由舊程式淡出麥克風、換 quiet；助理每 0.4 秒才輪詢一次才加 agnv，整個版面（按鈕列、輸入框、首頁）再硬跳一次。
   原因 2：鈴鐺還放在首頁（#idle）裡，#idle 在鍵盤出現時會上移淡出、有畫面時會位移，position:fixed 的鈴鐺跟著它跑。
   修法（只在手機）：開關改用 View Transition 一次換完（quiet＋agnv 同一格套上），按鈕列、輸入框、問候、建議、鈴鐺、開關各自從舊位置變形滑到新位置；
   鈴鐺在無語音時搬到 body 下，固定在左上不跟首頁動。 */
(()=>{try{const B=document.body,RM=matchMedia('(prefers-reduced-motion:reduce)');const st=document.createElement('style');st.textContent=
'body.v15m #v15bar{view-transition-name:v15bar}body.v15m #v15kb{view-transition-name:v15kb}body.v15m #qTog{view-transition-name:v15qtog}'+
'body.v15m #v15hello{view-transition-name:v15hello}body.v15m #agToday{view-transition-name:v15today}body.v15m #ntq{view-transition-name:v15ntq}'+
'html.v15vt::view-transition-group(*){animation-duration:.48s;animation-timing-function:cubic-bezier(.22,1,.36,1)}'+
'html.v15vt::view-transition-old(*),html.v15vt::view-transition-new(*){animation-duration:.3s}'+
'html.v15vt::view-transition-old(root){display:none}html.v15vt::view-transition-new(root){animation:none}'+
/* 12/15 10:1x 他：語音→無語音還是跳幀。原因：整條 #v15kb 是一張快照，膠囊→長條時舊圖（＋、麥克風）被拉大與新圖疊在一起，加上切換時 kb 自己的 transition 也在跑。改成：kb 只剩白底框在變形，＋、輸入框、麥克風↔送出各自有名字分開移動；過場中關掉 kb 內的 transition */
'body.v15m #v15kb #agPlus{view-transition-name:v15plus!important}body.v15m #v15kb textarea{view-transition-name:v15ta}'+
'body.v15m #vbtn,body.v15m #v15kb>button:last-child{view-transition-name:v15mic}'+
'html.v15vt body.v15m #v15kb#v15kb,html.v15vt body.v15m #v15kb#v15kb *,html.v15vt body.v15m #v15kb#v15kb #vbtn#vbtn{transition:none!important}'+
'html.v15vt::view-transition-old(v15kb),html.v15vt::view-transition-new(v15kb){height:100%}'+
'html.v15vt::view-transition-old(v15mic),html.v15vt::view-transition-new(v15mic){height:100%}'+
'html.v15vt::view-transition-old(v15ta),html.v15vt::view-transition-new(v15ta){width:auto;height:auto}'+
'html.v15vt::view-transition-old(v15ta){animation-duration:.14s}html.v15vt::view-transition-new(v15ta){animation-delay:.16s;animation-duration:.26s}'+
'body.v15m:has(#idle.off) > #agToday,body.v15m.agshow > #agToday{opacity:0;pointer-events:none}body.v15m > #agToday{transition:opacity .3s ease}';
document.head.appendChild(st);
  const home=()=>{const t=$('agToday');if(!t)return;const want=V15.mob;
    if(want&&t.parentNode!==B)B.append(t);else if(!want&&t.parentNode===B){const h=$('v15hello'),i=$('idle');(h&&h.parentNode===i)?h.after(t):i&&i.prepend(t);}};
  let pa=B.classList.contains('agnv');new MutationObserver(()=>{const a=B.classList.contains('agnv');if(a!==pa){pa=a;home();}}).observe(B,{attributes:true,attributeFilter:['class']});
  setInterval(home,1000);setTimeout(home,700);
  /* 開關：在捕獲階段先接住，包一層 View Transition；舊的 onclick 照樣執行（關麥克風、告訴老師、存設定），
     只是 quiet 與 agnv 兩個 class 在同一格就套上，不再等舊淡出 190ms 與助理輪詢 400ms */
  /* 12/15 10:2x：舊安靜模式的 set() 會先把麥克風、回到現在列淡出 190ms 再淡入 340ms（WAAPI），這段動畫跑在 View Transition 的新畫面裡，
     看起來就是麥克風閃一下、輸入列跳一格。過場期間這幾個元素的 animate 直接略過（舊程式會接住錯誤、照樣換 class） */
  if(!Element.prototype.__v15vtA){const oa=Element.prototype.animate;Element.prototype.__v15vtA=1;Element.prototype.animate=function(){if(document.documentElement.classList.contains('v15vt')&&this.closest&&this.closest('#v15kb,#vbtn,#hint,#cvBar,#qPanel,#qMini'))throw new Error('v15vt');return oa.apply(this,arguments);};}
  st.textContent+='#upPill:not(.show) i{animation:none}';
  document.addEventListener('click',e=>{const tg=e.target.closest&&e.target.closest('#qTog');if(!tg||!V15.mob||RM.matches||!document.startViewTransition||tg.__vt)return;
    e.stopImmediatePropagation();e.preventDefault();const H=document.documentElement;H.classList.add('v15vt');V15._vtHold=performance.now()+900;
    let vt;try{vt=document.startViewTransition(()=>{tg.__vt=1;try{tg.onclick&&tg.onclick({stopPropagation(){},preventDefault(){},target:tg});}finally{tg.__vt=0;}
      const v=localStorage.getItem('ntut_quiet')==='1';B.classList.toggle('quiet',v);B.classList.toggle('agnv',v);if(!v)B.classList.remove('agmenu');home();});}
    catch(_){H.classList.remove('v15vt');tg.onclick&&tg.onclick({stopPropagation(){}});return;}
    try{navigator.vibrate&&navigator.vibrate(8);}catch(_){}
    vt.finished.finally(()=>{H.classList.remove('v15vt');V15._vtHold=Math.max(V15._vtHold||0,performance.now()+250);});},true);
}catch(e){console.warn('[v15] nv vt',e);}})();
/* 12/15 他：「語音模式也簡潔化」。語音模式也用同一個 AI App 版面：底部一個輸入框，麥克風放在輸入框右邊（像 ChatGPT），
   打了字才換成送出鍵；開始講話時，＋和輸入框收起，麥克風沿著輸入框撐開成整條音量波形。兩種模式版面一樣，切換只差麥克風。 */
(()=>{try{const B=document.body,E='cubic-bezier(.22,1,.36,1)',V='body.v15m:not(.agnv)';const st=document.createElement('style');st.textContent=
/* 12/15 他：送出鍵左邊一條灰色粗直線＝輸入框的捲軸（字多到超過最高高度時出現）→ 手機不顯示捲軸，照樣可以捲 */'body.v15m #v15kb textarea{scrollbar-width:none!important}body.v15m #v15kb textarea::-webkit-scrollbar{display:none!important;width:0!important}'+'body.v15m #v15kb{display:flex!important}body.v15m #v15kb .agchips{display:none!important}body.v15m #hint{display:none!important}'+
'body.v15m #v15kb > button:last-child{transition:width .3s '+E+',opacity .2s ease,margin .3s '+E+'}'+
V+' #v15kb:not(.has) > button:last-child{width:0!important;min-width:0!important;padding:0!important;margin:0 -2px!important;opacity:0;pointer-events:none;overflow:hidden;border:0!important}'+
'body.v15m #v15kb #vbtn#vbtn{position:relative!important;left:auto!important;bottom:auto!important;top:auto!important;flex:none;width:44px!important;height:44px!important;min-width:0!important;margin:0!important;opacity:1;transform:none!important;translate:none!important;border-radius:22px!important;box-shadow:none!important;outline:0;'+
 'transition:width .45s '+E+',flex-grow .45s '+E+',opacity .2s ease,background .3s!important}'+
'body.v15m #v15kb #vbtn svg{width:22px;height:22px}'+'body.v15m:not(.live) #v15kb #vbtn#vbtn{background:var(--ink)!important;color:var(--pane)!important;border:0!important}'+'body.v15m.live #v15kb #vbtn#vbtn{background:color-mix(in srgb,var(--ink) 7%,transparent)!important;border:0!important}'+
V+' #v15kb.has #vbtn#vbtn{width:0!important;opacity:0;pointer-events:none;margin:0 -2px!important}'+
'body.v15m.agnv #v15kb #vbtn#vbtn{display:none!important}'+
/* 講話中：＋和打字框收起，麥克風撐滿整條 */
'body.v15m #v15kb :is(textarea,#agPlus){transition:flex-grow .45s '+E+',max-width .45s '+E+',opacity .25s ease,padding .45s '+E+'!important}'+
V+'.live #v15kb :is(textarea,#agPlus#agPlus){max-width:0!important;min-width:0!important;flex-grow:0!important;opacity:0;padding-left:0!important;padding-right:0!important;pointer-events:none;overflow:hidden}'+
V+'.live #v15kb #vbtn#vbtn{flex-grow:1;width:100%!important}'+
V+'.live #v15kb > button:last-child{display:none!important}';
document.head.appendChild(st);
  let home0=null;const put=()=>{const v=$('vbtn'),kb=$('v15kb');if(!v||!kb)return;const ta=kb.querySelector('textarea');if(!ta)return;
    if(V15.mob){if(v.parentNode!==kb){if(!home0)home0={p:v.parentNode,n:v.nextSibling};const send=kb.lastElementChild;kb.insertBefore(v,send&&send!==ta?send:null);}}
    else if(home0&&v.parentNode===kb){home0.p.insertBefore(v,home0.n&&home0.n.parentNode===home0.p?home0.n:null);}};
  setInterval(put,1000);setTimeout(put,800);addEventListener('resize',()=>setTimeout(put,100));
}catch(e){console.warn('[v15] voice home',e);}})();
/* 12/15 他：「手機語音模式畫面收縮成語音按鍵與＋就好，不用有輸入框」。語音模式底部只剩一顆小膠囊：＋ 和麥克風，置中；
   要打字從＋選單選「打字」，輸入框才從膠囊撐開（打完送出或點別處就收回）；講話時膠囊撐成整條波形。無語音模式照舊（只有輸入框）。 */
(()=>{try{const B=document.body,E='cubic-bezier(.22,1,.36,1)',V='body.v15m:not(.agnv)';const st=document.createElement('style');st.textContent=
'body.v15m #v15kb{interpolate-size:allow-keywords;transition:width .45s '+E+',left .45s '+E+',right .45s '+E+',padding .45s '+E+'}'+
V+':not(.agtype):not(.live) #v15kb{width:max-content!important;margin-inline:auto!important;gap:8px!important}'+
V+':not(.agtype) #v15kb textarea{max-height:44px!important;max-width:0!important;min-width:0!important;flex:0 0 0!important;opacity:0;padding-left:0!important;padding-right:0!important;pointer-events:none;overflow:hidden}'+
V+':not(.agtype) #v15kb > button:last-child{display:none!important}'+
V+':not(.agtype):not(.live) #v15kb #vbtn#vbtn{width:52px!important;height:52px!important;border-radius:26px!important}'+
V+':not(.agtype):not(.live) #v15kb #agPlus#agPlus{width:52px!important;height:52px!important}'+
V+'.live #v15kb{width:auto!important}';
document.head.appendChild(st);
  const off=()=>{const ta=document.querySelector('#v15kb textarea');if(ta&&!ta.value.trim())B.classList.remove('agtype');};
  document.addEventListener('focusout',e=>{if(e.target&&e.target.matches&&e.target.matches('#v15kb textarea'))setTimeout(()=>{if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#v15kb'))return;off();},150);});
  const sent=()=>setTimeout(()=>{const ta=document.querySelector('#v15kb textarea');if(ta&&!ta.value.trim()&&B.classList.contains('agtype')){B.classList.remove('agtype');try{ta.blur();}catch(_){}}},80);
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#v15kb > button:last-child'))sent();},true);
  document.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.target.matches&&e.target.matches('#v15kb textarea'))sent();},true);
  /* 輸入框收起時寬度是 0，自動長高會量成最高；版面一換就等寬度撐開後重量一次 */
  let pk='';const regrow=()=>{const ta=document.querySelector('#v15kb textarea');if(!ta||ta.clientWidth<40)return;ta.style.height='auto';ta.style.height=Math.min(120,ta.scrollHeight)+'px';};
  new MutationObserver(()=>{const c=B.classList;if(c.contains('agnv')&&c.contains('agtype'))c.remove('agtype');const k=['agnv','agtype','live'].map(x=>c.contains(x)?1:0).join('');if(k!==pk){pk=k;const ta=document.querySelector('#v15kb textarea');if(ta)ta.style.height='';regrow();setTimeout(regrow,480);}}).observe(B,{attributes:true,attributeFilter:['class']});
}catch(e){console.warn('[v15] voice pill',e);}})();
/* 12/15 他：「手機無語音模式不可橫向；語音模式可以，但麥克風放在右側」。
   無語音時請外殼鎖直向（NativePocket.orient，舊外殼沒有就試 screen.orientation.lock）；語音模式橫拿時，＋和麥克風直排貼在右邊中間，講話時也不撐開（波形剛好放進圓鈕）。 */
(()=>{try{const B=document.body,E='cubic-bezier(.22,1,.36,1)',L='body.v15m.v15land:not(.agnv)';const st=document.createElement('style');st.textContent=
L+':not(.agtype) #v15kb{left:auto!important;right:calc(var(--v15sr) + 12px)!important;bottom:calc(50% - 62px)!important;width:max-content!important;margin:0!important;flex-direction:column!important;align-items:center!important}'+
L+'.live:not(.agtype) #v15kb #vbtn#vbtn{flex-grow:0;width:52px!important;height:52px!important}'+
L+'.live:not(.agtype) #v15kb #agPlus#agPlus{max-height:0!important;height:0!important;opacity:0}'+
L+' #idle{right:calc(var(--v15sr) + 84px)!important}'+
L+':not(.agtype) #v15kb #vbtn .v15wv{gap:3px!important;flex-direction:row!important}'+L+':not(.agtype) #v15kb textarea{min-height:0!important;max-height:0!important;height:0!important;margin:0!important}'+L+':not(.agtype) #v15kb{gap:8px!important;padding:6px!important}';
document.head.appendChild(st);
  let last=null;const apply=()=>{if(!V15.mob)return;const p=B.classList.contains('agnv');if(p===last)return;last=p;
    try{if(window.NativePocket&&NativePocket.orient){NativePocket.orient(p);return;}}catch(e){}
    try{if(p)screen.orientation&&screen.orientation.lock&&screen.orientation.lock('portrait').catch(()=>{});else screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock();}catch(e){}};
  new MutationObserver(apply).observe(B,{attributes:true,attributeFilter:['class']});setTimeout(apply,1200);
}catch(e){console.warn('[v15] orient',e);}})();
/* 12/15 他：「增加功能可以直接靜音，以免不小心吵到別人；不過不要太明顯；平板跟手機都要」。
   靜音＝老師聲音輸出接一個 GainNode 設 0（連線、聽你說話、畫圖照常），提醒鈴聲也不響。
   靜音時老師說的話用兩行小字幕顯示在麥克風上方，不然聽不到就跟不上。手機：右上用量圓圈左邊一顆小喇叭（無語音模式本來就沒聲音，不顯示）；
   平板：外框右上工具列「靜音」（window.__v15mute）。狀態存 localStorage v15_mute */
(()=>{try{
  const B=document.body,K='v15_mute',$=id=>document.getElementById(id);
  V15.muted=localStorage.getItem(K)==='1';
  const G=new WeakMap();
  const wire=()=>{try{const n=Player.node;if(!n)return;const c=n.context;let g=G.get(c);if(!g){g=c.createGain();G.set(c,g);}
    try{g.disconnect();}catch(e){}g.connect(outNode||c.destination);try{n.disconnect();}catch(e){}n.connect(g);g.gain.value=V15.muted?0:1;V15._mg=g;}catch(e){console.warn('[v15] mute wire',e);}};
  const i0=Player.init;Player.init=async function(){const r=await i0.apply(this,arguments);wire();return r;};
  const r0=Player.route;Player.route=function(){r0.apply(this,arguments);wire();};
  setTimeout(()=>{try{const c0=Chime.ring;Chime.ring=function(){if(V15.muted)return;return c0.apply(this,arguments);};}catch(e){}},0);
  const SP='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>',
        ON=SP+'<path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/></svg>',OFF=SP+'<path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
  const st=document.createElement('style');st.textContent=
   '#v15mute{display:none}'+
   'body.v15m:not(.agnv) #v15mute{all:unset;box-sizing:border-box;position:fixed;z-index:9;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;'+
     'top:calc(var(--v15st,0px) + 14px);right:calc(var(--v15sr,0px) + 12px + 44px + 4px);color:var(--ink);opacity:.45;cursor:pointer;transition:opacity .2s,background .2s,scale .25s cubic-bezier(.2,.9,.3,1.3)}'+
   'body.v15m:not(.agnv) #v15mute:active{scale:.88}body.v15mute.v15m:not(.agnv) #v15mute{opacity:.9;background:color-mix(in srgb,var(--ink) 8%,transparent)}'+
   '#v15mcap{display:none}body.v15mute:not(.agnv) #v15mcap{display:block;position:fixed;z-index:8;left:50%;translate:-50% calc(-1 * var(--v15ime,0px));width:min(560px,calc(100% - 48px));'+
     'bottom:calc(var(--v15sb,0px) + 12px + var(--v15kbh,64px) + 10px);text-align:center;font:14px/1.5 var(--ui,system-ui);color:var(--ink);opacity:0;transition:opacity .35s ease;pointer-events:none;'+
     'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'+
   'body:not(.v15m).v15mute #v15mcap{bottom:110px}body.v15mute #v15mcap.on{opacity:.75}';
  document.head.appendChild(st);
  const b=document.createElement('button');b.type='button';b.id='v15mute';B.append(b);
  const cap=document.createElement('div');cap.id='v15mcap';cap.setAttribute('aria-live','polite');B.append(cap);
  let ct=0;V15.mcap=t=>{const s=String(t||'').trim();if(!s)return;cap.textContent=s.length>80?'…'+s.slice(-80):s;cap.classList.add('on');clearTimeout(ct);ct=setTimeout(()=>cap.classList.remove('on'),5000);};
  const paint=()=>{B.classList.toggle('v15mute',V15.muted);b.innerHTML=V15.muted?OFF:ON;const l=V15.muted?'已靜音，點一下恢復老師聲音':'靜音';b.setAttribute('aria-label',l);b.title=l;b.setAttribute('aria-pressed',V15.muted?'true':'false');
    if(!V15.muted){cap.classList.remove('on');}};
  const set=v=>{V15.muted=!!v;try{localStorage.setItem(K,v?'1':'0');}catch(e){}if(V15._mg){try{const c=V15._mg.context;V15._mg.gain.setTargetAtTime(v?0:1,c.currentTime,.03);}catch(e){V15._mg.gain.value=v?0:1;}}paint();
    try{(window.NativePocket&&NativePocket.haptic)?NativePocket.haptic():navigator.vibrate&&navigator.vibrate(8);}catch(e){}try{V15.toast&&V15.toast(v?'已靜音：老師的話改成字幕':'已恢復聲音');}catch(e){}};
  window.__v15mute=v=>set(v==null?!V15.muted:v);window.__v15mcap=t=>V15.mcap(t);window.__v15muteChk=async()=>{const ac=new AudioContext();await Player.init(ac);return V15._mg?V15._mg.gain.value:'nog';};
  b.onclick=e=>{e.stopPropagation();set(!V15.muted);};
  paint();
}catch(e){console.warn('[v15] mute',e);}})();
/* 12/15 他：「無語音模式的文字要少一點、不要佔空間、不要太多、不要遮擋」。老師的文字改成輸入框上方一條沒有外框的字幕：
   最多兩行（多的點一下才展開），不再是一張有陰影的大卡片；畫板照樣讓出這兩行的高度，不會蓋到動畫。提示詞同時改成 1～2 句、40 字內。 */
(()=>{try{const S='body.v15m.agnv';const st=document.createElement('style');st.textContent=
S+' #qPanel:not(.moved){background:transparent!important;border:0!important;box-shadow:none!important;padding:0 14px!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}'+
S+' #agTx{font-size:14px!important;line-height:1.45!important;padding:2px 2px!important;color:var(--ink);max-height:none!important;overflow:hidden!important;display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2;cursor:pointer;text-shadow:0 0 8px var(--bg,#fff),0 0 2px var(--bg,#fff)}'+
S+' #agTx.open{-webkit-line-clamp:6;overflow:auto!important}'+S+' #agTx.wait{-webkit-line-clamp:1}';
document.head.appendChild(st);
  document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#agTx');if(t&&document.body.classList.contains('agnv'))t.classList.toggle('open');},true);
  const tx=()=>document.getElementById('agTx');setInterval(()=>{const t=tx();if(t&&!t.__o){t.__o=1;new MutationObserver(()=>t.classList.remove('open')).observe(t,{childList:true,characterData:true,subtree:true});}},1000);
}catch(e){console.warn('[v15] nv caption',e);}})();
/* 12/15 他：平板設定面板蓋到上方工具列 → 在新介面（外框裡）時設定面板上下各讓出工具列高度 */
(()=>{try{if(window.top!==window){document.documentElement.classList.add('v15fr');const st=document.createElement('style');st.textContent='@media (min-width:761px) and (min-height:561px){html.v15fr body:not(.v15m) #settings{max-height:calc(100vh - 160px)!important}}';document.head.appendChild(st);}}catch(e){}})();
/* 12/15 他：輸入框動畫不流暢。原因：App 在鍵盤出現時把整個網頁「縮短」（底部內縮鍵盤高度），
   打字列、按鈕列一下子跳上去，畫板也跟著重排。改成網頁不縮，外殼逐格回報鍵盤高度（window.__pkIme），
   底部的打字列、按鈕列、回覆卡用 translate 跟著鍵盤一起滑（GPU 合成，不重排）。網頁版（瀏覽器）照舊。 */
(()=>{try{const st=document.createElement('style');st.textContent=
'body.v15m :is(#v15bar,#v15kb,#v15sheet,#agv,#qPanel:not(.moved),#qMini:not(.moved)){translate:0 calc(-1 * var(--v15ime,0px))}'+
'body.v15m.v15ime #settings{padding-bottom:calc(var(--v15ime,0px) + 20px)!important}';document.head.appendChild(st);
  window.__pkIme=h=>{h=Math.max(0,Math.round(+h||0));document.body.style.setProperty('--v15ime',h+'px');document.body.classList.toggle('v15ime',h>0);};
  document.addEventListener('focusin',e=>{const t=e.target;if(!t||!t.closest||t.closest('#v15kb'))return;if(!/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;setTimeout(()=>{try{if(document.body.classList.contains('v15ime'))t.scrollIntoView({block:'center',behavior:'smooth'});}catch(x){}},320);});
}catch(e){console.warn('[v15] ime',e);}})();
window.__v15bs=V15.bs;
window.__v15box=(W,H)=>V15.mob?{w:Math.round(W-2),h:Math.round(H-2)}:null;
V15.zoom=()=>{if(!V15.mob)return 1;const b=V15.bs();return b&&b.land?1.15:1.3;};window.__v15zoom=V15.zoom;
V15.box=()=>{const b=V15.bs();if(b){const z=V15.zoom();return {w:Math.round((b.W-2)/z),h:Math.round((b.H-2)/z)};}return {w:Math.max(320,innerWidth-170-40),h:Math.max(300,innerHeight-234-24)};};
V15.shapeNote=()=>{if(!V15.mob)return '';const b=V15.box();return b.h>b.w*1.15?'\n\n畫面是直式手機螢幕（寬 '+b.w+'、高 '+b.h+'）：世界座標要窄而高（x 範圍 6 以內，y 範圍不小於 x），主角要大、至少佔畫面寬度的三分之一，不要把東西放在長長的地面或軸的一角；說明文字與算式用 in:"side" 放（會自動排在圖下方），不要釘在物體旁邊；每個物體只標一次名字；東西由上往下排，一列最多並排兩樣；演員最多 6 個；每段文字 18 字內；算式一條最多兩個等號、約 20 字，長的拆兩條上下排；標籤放在不會碰到曲線與其他字的位置。':'\n\n畫面是橫式手機螢幕（寬 '+b.w+'、高 '+b.h+'）：比電腦小，左邊放圖、右邊放文字與算式；演員最多 6 個；每段文字 18 字內；算式一條約 20 字。';};
/* 上傳的照片：記住最後一張，畫圖時一起給模型看 */
try{const f0=feed;feed=function(items){try{(items||[]).forEach(it=>{if(it&&it.v)V15.lastImg={data:it.v,t:Date.now()};});}catch(e){}if(window.__agImg&&__agImg(items))return;return f0.apply(this,arguments);};}catch(e){console.warn('[v15] feed',e);}

/* 1. 舊引擎會自己送訊息給老師的地方全部關掉（1.5.0 沒有這些） */
try{Jobs.tell=function(){};Jobs.raw=function(){};}catch(e){}
try{GT.userText=GT.heard=GT.sent=function(){};}catch(e){}
try{Cont.arm&&(Cont.arm=function(){});}catch(e){}
const noSync=()=>{try{window.__sync=null;}catch(e){}};

/* 2. 老師的提示詞（1.5.0 原文，拿掉手機、科目與課堂記錄的部分） */
function sys15(){return `你是一對一家教，正在用語音教一位學生。一律用繁體中文、台灣用語，口語自然。
1. 直接回答他最新這一句，不要複述問題。先講一句結論，再用兩三句講為什麼；他追問才展開。一次不要講超過半分鐘。`+(V15.beta?'說話時數學式用口語念，不要說出 LaTeX 或錢字號。':'')+`
2. 把他當初學者：先直覺、後公式，不跳步。不確定就說不確定。`+(V15.beta?'新名詞第一次出現時，先用一句話說它是什麼。教一個新觀念時，分幾小段照這個順序教完（每段仍然簡短）：直覺一兩句 → 定義 → 公式（把式子念出來，說每個符號是什麼、為什麼長這樣）→ 一題具體數字的例題，一步一步算給他看 → 問他一個小問題確認。只講幾何意義或直覺、不講公式和算法，不算教完。這只是預設順序：他中途追問、要換章節或換主題，就先照他的，答完再回到原本的地方。':'')+`
3. 每次回答都要有畫面：一開始就呼叫 show，然後照常講解（只有打招呼、道謝、聽不清楚時不用）。show 在背景執行，動畫幾秒內會自己出現在他的畫面上：不要等它、不要說「畫好了」、不要描述你沒看到的畫面細節。一題只呼叫一次。`+(V15.beta?'畫面上要出現的式子和例題數字由你決定：完整寫進 show 的 request（畫面只會出現你寫的式子），而且你講解時一定要講到它；系統會告訴你畫面上現在有什麼。':'')+`
4. 他要在目前的動畫上加東西或修改（「再加…／把…改成…／讓它動」），呼叫 show 並把 edit 設成 true。`+(V15.beta?'講新的內容、繼續往下講、換題目、批改、講解答時一律畫新的一張（edit 不設）。他說畫面上沒看到東西或圖不對：不要找理由，直接再呼叫一次 show 畫新的一張。':'')+`
5. `+(V15.beta?'講完一小段：如果最後是在問他問題，就停下來等他回答；不是在問問題，系統會在他沒開口時提醒你，你就接著講下一小步（不要重講、不要問要不要繼續、休息或練習；整個主題講完才問一次要不要練習）。問了問題就真的等他，不要幾秒後自己把答案講出來。他講到一半停下來想，不要搶話。':'他講到一半停下來想，不要搶話；沒有新的東西要講就安靜等他。')+`
6. 同一句話只講一次。工具回傳之後從你停下的地方接著講，已經講過的不要再講一遍；沒有新的東西就安靜。`+(V15.beta?'括號裡的系統說明不要念出來，也不要道歉超過一句。':'')+`
7. 第一次提問、或換到不同科目時，同時呼叫 topic（背景執行，不用等，也不要提到它）。`+(V15.beta?'同一科換到新的章節或大主題（例如從導數換到積分）時也呼叫 topic，title 寫新的章節。系統會在背景排一條教學路線給你參考；路線只是參考，他問什麼、想換什麼都以他為準。':'')+`
8. `+(V15.beta?'他說要練習、考我、出題時，才用 push_question 出 1～3 題送到平板讓他手寫（背景執行，不用等也不用提）；說完題目就停下來等他寫，收到作答圖片就批改。只出已經教過的內容，要用到的公式必須先教過；出題時 show 只畫題目，不畫答案和解法；批改前先自己一步一步算出正確答案再對照。系統說題目沒送出去，就直接用說的出題，不要說已經送出。':'他要練習、或講完一個觀念時，可以用 push_question 出 1～3 題送到平板讓他手寫；送出後停下來等他寫，收到作答圖片就批改。')+`
9. 聽到的聲音不一定是在對你說：旁邊有人講話、他自言自語或念題目、雜音、聽不清楚的片段，都不要因此換主題、跳到下一段或下一題，也不用回應，繼續原本的內容或安靜等他。他明確說要換（「換一題」「下一個」「我想學…」）才換。他中途問問題就回答，答完回到原本講到的地方。他在作答或練習時，等他做完，不要自己往下跳。`+(V15.beta?'\n10. 他要的畫面很具體、內容很多、要精確（完整推導、好幾樣東西比較、精確的圖）時，show 的 deep 設 true；一般快速講解不用。':'')+`
11. 他說要學深一點、講細一點、要看推導或證明、要深度模式，呼叫 depth（on 設 true）；他說太難、簡單講就好、不用那麼細，呼叫 depth（on 設 false）。不用宣布切換，直接照新的方式教。`+(V15.deep&&V15.deep.on?V15.deep.sys():'');}
function tools15(){return [{name:'show',...(LSG('v15_nb_off')?{}:{behavior:'NON_BLOCKING'}),description:'在學生的畫面上播放一段教學動畫或圖解。立刻回傳，動畫會自己出現。',parameters:{type:'OBJECT',properties:{
  request:{type:'STRING',description:'要演什麼，寫具體：主題、畫面上要有的東西、依序發生的步驟、要標出的數值或式子。'+(V15.beta?'要出現的公式完整寫出來（畫面只會出現你寫的式子）。':'')+'60～150 字。'},
  edit:{type:'BOOLEAN',description:'學生要在目前這張動畫上增加或修改時設 true。'},...(V15.beta?{deep:{type:'BOOLEAN',description:'學生要的內容具體、大量、要精確時設 true（會問學生要不要多等一下換精細版）。'}}:{})},required:['request']}},
  {name:'topic',...(LSG('v15_nb_off')?{}:{behavior:'NON_BLOCKING'}),description:'替這段對話在左側建立或切換科目標籤頁。立刻回傳。',parameters:{type:'OBJECT',properties:{
  subject:{type:'STRING',description:'科目或大主題名稱，2～8 字，例如「微積分」「普通物理」「英文」。'},...(V15.beta?{title:{type:'STRING',description:'這次要教的章節或大主題，2～12 字，例如「導數的定義」「定積分」。'}}:{})},required:['subject']}}].concat(pushQ(),[{name:'depth',description:'切換深度模式（學得更深：完整推導、更多例題、問為什麼）。學生要學深一點時 on=true，要簡單一點時 on=false。',parameters:{type:'OBJECT',properties:{on:{type:'BOOLEAN',description:'true 打開深度模式，false 回到一般模式。'}},required:['on']}}]);}
/* 平板出題：沿用正式版的 push_question（送到手寫筆記 App 出題模式，紙飛機傳回的作答圖片會自動交給老師批改） */
function pushQ(){try{const t=TOOLS.find(x=>x.name==='push_question');if(!t)return [];let d=t.description;try{if(GSHORT&&GSHORT.push_question)d=GSHORT.push_question;}catch(e){}return [{name:'push_question',...(V15.beta&&!LSG('v15_nb_off')?{behavior:'NON_BLOCKING'}:{}),description:d,parameters:t.parameters}];}catch(e){return [];}}

/* 3. 畫圖：Haiku 串流寫 Kinema 場景 */
let SYS='';const SYSP={};
/* 測試版：學科元件包（Kinema packs）。依科目＋這次要畫的內容挑 1～3 個學科包，只把這幾包的說明給畫圖模型，
   提示詞從全部約 46k 字縮到 6～11k 字；示意圖演員自己排版（0 秒），模型只寫高階描述。localStorage v15_packs=0 關掉。 */
function packIds15(req,base){const K=window.Kinema;if(!(V15.beta&&K&&K.pickPacks&&LSG('v15_packs')!=='0'))return null;
  let ids=[];try{ids=K.pickPacks((V15.subj||'')+' '+(req||''),{prefer:V15.packs||[]});}catch(e){ids=[];}
  try{const ks=base&&base.__kspec;(ks&&ks.actors||[]).forEach(a=>{const sj=a&&K.actors[a.type]&&K.actors[a.type].subject;if(sj&&K.packs[sj]&&!K.packs[sj].always&&!ids.includes(sj))ids.push(sj);});}catch(e){}
  ids=ids.slice(0,4);if(ids.length)V15.packs=ids;return ids;}
function drawSys15(req,base){const ids=packIds15(req,base);if(ids){const k=ids.slice().sort().join(',');V15.lastPacks=ids;if(SYSP[k])return SYSP[k];const r=drawSys15x(ids);SYSP[k]=r;try{log('畫圖','學科包：'+(ids.join('、')||'通用')+'（提示詞 '+r.length+' 字）');}catch(e){}return r;}return drawSys15x(null);}
function drawSys15x(ids){if(SYS&&!ids)return SYS;const K=window.Kinema;let cat='';
  if(ids){try{cat=K.describe(['concept'].concat(ids)).replace(/- \*\*burst\*\*[^\n]*\n[^\n]*\n?/,'')+'\n\n# 學科元件怎麼用\n上面的學科示意圖演員（科目專用元件）會自己排版、接線、避開重疊：優先用它們，只寫高階描述（元件、數值、名稱），不要自己擺位置。專用元件已經畫出來的東西（座標軸、焦點、準線、標籤、公式、結論文字）不要再用 dot／line／formula／text／table 另外畫一次；側欄最多補一句重點。用 {set:id, step:k} 分段出現、{set:id, hl:\'部位\'} 強調。沒有剛好適合的專用元件時，用通用元件（mindmap、process、cycle、cards、timeline 等）或 box／circle／line／text／sprite 臨機組合，一樣要清楚、不重疊。';}catch(e){cat='';}}
  else try{const d=K.describe(),c=K.catalog();const fa=k=>'- **'+k+'**'+c.actors[k].doc+'\n  '+Object.keys(c.actors[k].props||{}).map(p=>p+': '+c.actors[k].props[p]).join('；'),fv=k=>'- **'+k+'** '+c.verbs[k].doc+'\n  '+Object.keys(c.verbs[k].args||{}).map(p=>p+': '+c.verbs[k].args[p]).join('；');
    const A=Object.keys(c.actors).filter(k=>!d.includes('**'+k+'**')),V=Object.keys(c.verbs).filter(k=>!d.includes('**'+k+'**'));
    cat=d.replace(/- \*\*burst\*\*[^\n]*\n[^\n]*\n?/,'')+(A.length?'\n\n## 演員：3D 立體（真的 3D，可拖曳旋轉）\n'+A.map(fa).join('\n'):'')+(V.length?'\n\n## 動作：3D 立體\n'+V.map(fv).join('\n'):'');}catch(e){cat='';}
  const P=`你是教學動畫的編劇。會有人給你一個要講解給學生的主題，你寫一份 Kinema 場景，由動畫引擎演出來。你只決定「有什麼演員、每一步發生什麼」；長相、排版、取景、物理、配色、不重疊都由引擎負責。

# 輸出格式（嚴格）
只輸出一個 JSON 物件：{"title":…,"actors":[…],"steps":[…]}，照這個順序寫（畫面會邊寫邊演）。不要任何說明文字，不要 markdown 程式碼框。
- JSON 字串裡的反斜線要寫兩個（TeX 的 \\frac 寫成 "\\\\frac"）。
- 一律繁體中文、台灣用語；專有名詞第一次出現可中英並列。

# 畫在一整個大螢幕上（橫式，整個畫面都給你用）
- 一個場景只講一件事。演員 3～8 個，步驟 3～6 步。寧可少，不要擠。
- 用滿整個畫面：要比較兩樣東西就左右分開擺，中間留空；文字、標籤、式子、圖形絕對不可以互相重疊或壓到線。
- 顏色要鮮明：不同角色用不同色名（blue、yellow、green、red、teal、gold、purple），主角用最亮的顏色，不要整張都是 ink 或 grey。
- 字少：title 14 字內；側欄最多一條式子加兩條重點。
- 你寫多少字，學生就等多久：省略預設值，整份以 300～900 字為目標。
- 不要自己算像素、不要給色碼（只用色名）、圖表類演員不要給 at。
- 先靜後動：第一步讓人看清楚有什麼，再開始動。會變的數值用 readout，不要寫死在文字裡。
- 讓引擎算：碰撞寫 collide、拋體寫 launch、訊號寫 signal，不要自己用 move 假裝。
- 先選最不容易出錯的呈現方式，依序：(1) 有剛好的專用演員就用它；(2) 通用圖解（process、cycle、timeline、mindmap、cards、table、venn 等，會自己排版）；(3) 文字卡（title＋list／cards／formula／text）。人物、動物、日常情境、對話、感受、抽象概念這類沒有專用演員、得用 line／box 拼湊的東西，一律用 (3) 文字卡：例句、對話直接寫成文字，不要用線拼人或物。自己組合只限簡單幾何（幾個框、圓、箭頭）。
- 絕對不要用表情符號（emoji），畫面會把它拿掉。
- 角度（夾角、轉過的角、入射角）一律用 angle 演員（vertex＋from＋to），程式會畫角弧並把 θ 貼在角上；轉動、角速度、圓周運動有 rotation 就用它。不要用箭頭連兩個點假裝角度（那是弦，不是角）。
- 點的名稱（O、P、A）寫在那個 dot 的 label，不要另外放一段文字自己猜位置。
- 畫面上的每段文字都要是意思完整的一句，不可只寫半句；要對比就兩邊都寫（例：「直線運動看位移，轉動看角位移」）。
- 學生要 3D／立體／可以轉的東西時，一定用 space3d。
- 風格要沉穩：不要用爆開、閃爍這類特效，東西平順地出現、移動、變化就好。
${V15.beta?`- 沒有函數圖形就不要放 axes（受力圖、流程圖、示意圖都不用座標軸）。
- 斜面上的力：incline＋block（on 斜面）＋vector（on 方塊）。vector 的 dir 直接寫 "gravity"（重力）、"normal"（正向力）、"down-slope"（沿斜面向下）、"up-slope"（沿斜面向上），引擎會照斜面角度算方向；不要自己算度數。
- 流程圖有判斷或迴圈時不要用 flow（flow 只能畫一直線）：用 box 畫步驟、polygon 畫菱形判斷、arrow（from／to 寫演員 id）連起來；迴圈一定要有一條往回的箭頭（從下面方塊的 "id.r" 連到上面方塊的 "id.r"，不要和往下的箭頭疊在同一條線上）；分支箭頭的 label 寫「是」「否」。
- 標籤、文字一律是字串（數學式寫成 "$mg\\\\cos\\\\theta$"），不要寫成物件。
`:''}
# 例
{"title":"割線變切線","actors":[{"id":"ax","type":"axes","x":[-1,4],"y":[-1,9]},{"id":"f","type":"plot","fn":"x^2"},{"id":"s","type":"secant","a":1,"h":1.5}],"steps":[{"do":[{"show":"all"}]},{"do":[{"set":"s","h":0.01,"dur":2.5}]}]}
{"title":"氣泡排序第一輪","actors":[{"id":"a","type":"array","values":[5,2,9,1]}],"steps":[{"seq":true,"do":[{"compare":"a","i":0,"j":1},{"swap":"a","i":0,"j":1}]},{"seq":true,"do":[{"compare":"a","i":1,"j":2},{"compare":"a","i":2,"j":3},{"swap":"a","i":2,"j":3},{"mark":"a","i":3,"color":"green"}]}]}

${cat}`;if(ids)return P;SYS=P;return SYS;}
V15.drawSys=drawSys15;
/* 有語音老師在講，畫面上不放字幕；爆開粒子特效一律不用；白色色塊在深色畫板會變一大塊白 */
/* 第 4 輪（Richard 手機截圖：流程圖 3→4 少一個箭頭）：方框排成一列、相鄰的大多有箭頭連著，只漏了幾對 → 程式補上漏掉的箭頭，跟著後一個方框一起出現 */
function fixChain(spec){const A=spec.actors||[];const bx=A.filter(a=>a&&(a.type==='box'||a.type==='circle'||a.type==='polygon')&&a.id&&Array.isArray(a.at)&&a.at.length>=2);if(bx.length<3)return;
  const ar=A.filter(a=>a&&(a.type==='arrow'||a.type==='line'));const ep=v=>typeof v==='string'?v.split('.')[0]:null;const link=(x,y)=>ar.find(a=>{const f=ep(a.from),t=ep(a.to);return (f===x&&t===y)||(f===y&&t===x);});
  [1,0].forEach(k=>{const o=1-k;const used=new Set();bx.forEach(b0=>{if(used.has(b0.id))return;const tol=Math.max(0.6,(+(k?b0.w:b0.h)||1)*0.5);const g=bx.filter(b=>Math.abs(+b.at[o]-(+b0.at[o]))<=tol);if(g.length<3)return;g.forEach(b=>used.add(b.id));
    g.sort((a,b)=>(+a.at[k])-(+b.at[k]));const pairs=[];for(let i=0;i+1<g.length;i++)pairs.push([g[i],g[i+1]]);const got=pairs.map(([a,b])=>link(a.id,b.id));const n=got.filter(Boolean).length;
    if(n<2||n===pairs.length)return;const ref=got.find(Boolean);const fwd=ep(ref.from)===pairs[got.indexOf(ref)][0].id;
    pairs.forEach(([a,b],i)=>{if(got[i])return;const from=fwd?a.id:b.id,to=fwd?b.id:a.id,id='_ar'+from+'_'+to;if(A.some(x=>x&&x.id===id))return;const na={id,type:'arrow',from,to};if(ref.color)na.color=ref.color;A.push(na);
      /* 跟著後出現的那個方框一起出現 */
      (spec.steps||[]).some(st=>(st&&Array.isArray(st.do)?st.do:[]).some(d=>{if(!d||typeof d!=='object'||d.show==null||d.show==='all')return false;const L=[].concat(d.show);if(L.includes(to)||L.includes(from)&&L.includes(to)){d.show=L.concat(id);return true;}return false;}));});});});}
const AXDEP=/^(plot|point|tangent|secant|area|riemann|flowfield|approach)$/,DIAG=/^(box|circle|polygon|block|spring|incline|ball|cart|car|train|wall|ground|pendulum|skater|sprite|flow|circuit|gate|array|stack|queue|tree|table|list|waveform|truthtable|kmap|code|graph|matrix)$/;
function dropAxes(spec){const A=spec.actors||[];const ax=A.filter(a=>a&&a.type==='axes');if(!ax.length||A.some(a=>a&&AXDEP.test(a.type))||!A.some(a=>a&&DIAG.test(a.type)))return;
  /* 第 7 輪：英文時態的時間軸（axes 當數線，上面放點和大括號）被當成多餘座標軸刪掉 → 有點／區間／大括號、或有演員掛在 axes 上，就是數線，保留 */
  const axI=new Set(ax.map(a=>a.id));if(A.some(a=>a&&(/^(dot|brace|interval|segment|tick|mark)$/.test(a.type)||axI.has(a.on)||axI.has(a.axes))))return;
  const ids=new Set(ax.map(a=>a.id));spec.actors=A.filter(a=>!(a&&a.type==='axes'));
  (spec.steps||[]).forEach(st=>{if(st&&Array.isArray(st.do))st.do=st.do.filter(d=>{if(!d||typeof d!=='object')return true;for(const k in d){if(typeof d[k]==='string'&&ids.has(d[k])&&k!=='label'&&k!=='text')return false;if(Array.isArray(d[k]))d[k]=d[k].filter(x=>!ids.has(x));}return true;});});
  try{if(Date.now()-(V15._dal||0)>5000){V15._dal=Date.now();log('畫圖','拿掉不需要的座標軸');}}catch(e){}}
V15.dropAxes=dropAxes;
/* 第 6 輪：D 正反器時序圖的 Q 畫在 CLK 下降緣變化（內容錯，老師還堅持沒錯）→ 0 秒照規則重算：Q 只在觸發緣取 D 在那一刻之前的值，其他時間保持；
   預設正緣，場景寫到「下降緣／負緣／falling」才用負緣；寫到閂鎖（latch）就不動。Q'（反相）跟著算 */
function fixDFF(spec){const nm=x=>String(x||'').replace(/[$\\{}\s]/g,'').replace(/^(overline|bar)/i,'').toLowerCase();const all=JSON.stringify(spec);if(/閂鎖|latch/i.test(all))return;const fall=/下降緣|負緣|負邊緣|falling|negative[- ]?edge/i.test(all);
  (spec.actors||[]).forEach(a=>{if(!a||a.type!=='waveform'||!Array.isArray(a.signals))return;const S=a.signals.filter(x=>x&&typeof x.wave==='string');
    const ck=S.find(x=>/^(clk|clock|ck|時脈|cp)$/.test(nm(x.name))),d=S.find(x=>nm(x.name)==='d'),q=S.find(x=>nm(x.name)==='q'),qb=S.find(x=>x!==q&&/^(q'|qn|q̄|qbar|q_n|not q)$/.test(nm(x.name))||/(overline|bar)\{?q\}?/i.test(String(x.name||''))&&x!==q);
    /* 第 8 輪：JK、T 正反器也照規則算（JK：00 保持、10 置 1、01 清 0、11 反轉；T：1 反轉） */
    const jj=S.find(x=>nm(x.name)==='j'),kk=S.find(x=>nm(x.name)==='k'),tt=S.find(x=>nm(x.name)==='t');
    if(!ck||!q||!(d||jj&&kk||tt))return;/* 第 10 輪：有非同步預設／清除（PRE、CLR）時 Q 會不等時脈改變，不重算 */if(S.some(x=>/^(pre|clr|pr|cl|clear|preset|set|reset|rst|s|r)$/.test(nm(x.name).replace(/['̄]/g,''))))return;const c=ck.wave,ins=d?[d.wave]:jj&&kk?[jj.wave,kk.wave]:[tt.wave],L=Math.min(c.length,q.wave.length,...ins.map(w=>w.length));if(L<3)return;let cur=q.wave[0]==='1'?'1':q.wave[0]==='0'?'0':'x',o=cur;
    for(let t=1;t<L;t++){const edge=fall?(c[t-1]==='1'&&c[t]==='0'):(c[t-1]==='0'&&c[t]==='1');if(edge){const v=ins.map(w=>w[t-1]);if(v.every(x=>/[01]/.test(x))){if(d)cur=v[0];else if(jj&&kk){cur=v[0]==='1'&&v[1]==='1'?(cur==='1'?'0':cur==='0'?'1':cur):v[0]==='1'?'1':v[1]==='1'?'0':cur;}else if(v[0]==='1')cur=cur==='1'?'0':cur==='0'?'1':cur;}}o+=cur;}o+=q.wave.slice(L);
    if(o!==q.wave){q.wave=o;if(qb)qb.wave=o.replace(/[01]/g,ch=>ch==='1'?'0':'1');try{if(Date.now()-(V15._dfl||0)>5000){V15._dfl=Date.now();log('畫圖','時序圖 Q 依'+(fall?'負緣':'正緣')+'重算');}}catch(e){}}});}
V15.fixDFF=fixDFF;
/* 第 7 輪：流程圖「否→結束」「回頭」箭頭用演員 id 直接連，引擎只畫直線 → 一路穿過中間的框（檢查也沒抓到，因為菱形是 polygon、結束是 dot）。
   程式 0 秒繞線：直線會穿過別的框時，改成從側邊出去的三段折線（往下的走左邊、往上的走右邊），標籤留在第一段；polygon 寫了 text 也補成文字 */
function geoR(a){if(!a)return null;if(a.type==='polygon'&&Array.isArray(a.points)&&a.points.length>2){const xs=a.points.map(p=>+p[0]),ys=a.points.map(p=>+p[1]);if(xs.concat(ys).some(v=>!isFinite(v)))return null;return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];}
  if(!Array.isArray(a.at))return null;const x=+a.at[0],y=+a.at[1];if(!isFinite(x)||!isFinite(y))return null;
  if(a.type==='box'){const w=+a.w||1,h=+a.h||1;return [x-w/2,y-h/2,x+w/2,y+h/2];}if(a.type==='circle'){const r=+a.r||0.5;return [x-r,y-r,x+r,y+r];}if(a.type==='dot')return [x-0.05,y-0.05,x+0.05,y+0.05];return null;}
function routeArrows(spec){const A=spec.actors||[];const R={};A.forEach(a=>{const r=geoR(a);if(r&&a.id)R[a.id]=r;});const add=[],extra={};
  A.forEach(a=>{if(a&&a.type==='polygon'&&(a.text||a.label)&&R[a.id]){const r=R[a.id];add.push({id:a.id+'_tx',type:'text',text:String(a.text||a.label),at:[(r[0]+r[2])/2,(r[1]+r[3])/2],anchor:'center',size:0.85});(extra[a.id]=extra[a.id]||[]).push(a.id+'_tx');delete a.text;delete a.label;}});
  A.forEach(a=>{if(!a||!/^(arrow|line)$/.test(a.type)||typeof a.from!=='string'||typeof a.to!=='string'||a.from.includes('.')||a.to.includes('.'))return;const ra=R[a.from],rb=R[a.to];if(!ra||!rb)return;
    const p=[(ra[0]+ra[2])/2,(ra[1]+ra[3])/2],q=[(rb[0]+rb[2])/2,(rb[1]+rb[3])/2];const hit=Object.keys(R).filter(k=>k!==a.from&&k!==a.to&&(()=>{const r=R[k],sh=Math.min(r[2]-r[0],r[3]-r[1])*0.12;for(let i=1;i<20;i++){const u=i/20,x=p[0]+(q[0]-p[0])*u,y=p[1]+(q[1]-p[1])*u;if(x>r[0]+sh&&x<r[2]-sh&&y>r[1]+sh&&y<r[3]-sh)return true;}return false;})());
    if(!hit.length)return;const all=hit.map(k=>R[k]).concat([ra,rb]);const up=q[1]>p[1],gap=0.6;const X=up?Math.max(...all.map(r=>r[2]))+gap:Math.min(...all.map(r=>r[0]))-gap;
    const sx=up?ra[2]:ra[0],ex=up?rb[2]:rb[0];const id=a.id,lab=a.label;const s1={id:id+'_r1',type:'line',from:[sx,p[1]],to:[X,p[1]]},s2={id:id+'_r2',type:'line',from:[X,p[1]],to:[X,q[1]]};s1.color=s2.color=a.color||(a.type==='arrow'?'accent':'ink');if(lab){s1.label=lab;delete a.label;}
    a.from=[X,q[1]];a.to=[ex,q[1]];add.push(s1,s2);(extra[id]=extra[id]||[]).push(s1.id,s2.id);});
  if(!add.length)return;spec.actors=A.concat(add);(spec.steps||[]).forEach(st=>{(st&&Array.isArray(st.do)?st.do:[]).forEach(d=>{if(!d||typeof d!=='object'||d.show==null||d.show==='all')return;const L=[].concat(d.show);let L2=L.slice();L.forEach(x=>{if(extra[x])L2=L2.concat(extra[x]);});d.show=L2;});});
  try{if(Date.now()-(V15._ral||0)>5000){V15._ral=Date.now();log('畫圖','箭頭繞過中間的框');}}catch(e){}}
V15.routeArrows=routeArrows;
/* 第 9 輪：主動／被動對照圖兩個框互壓，重畫後仍壓著就上畫板 → 程式 0 秒推開：兩個方框部分重疊（不是一個包住另一個）時，把後面那個沿重疊較少的方向推開 */
/* 12/15（Richard 截圖：「素材軌道」框放在「時間軸」框裡，兩個框的字都置中 → 字疊在一起、內框壓到外框線）：
   框裡放框時，外框的字移到上緣（tpos:'top'），裡面的框整組縮放、搬進外框剩下的區域並留白。0 秒、不花 token */
function nestBoxes(spec){const A=(spec.actors||[]).filter(a=>a&&(a.type==='box'||a.type==='circle')&&Array.isArray(a.at)&&isFinite(+a.at[0])&&isFinite(+a.at[1]));
  const R=a=>{const x=+a.at[0],y=+a.at[1];if(a.type==='circle'){const r=+a.r||0.5;return [x-r,y-r,x+r,y+r];}const w=+a.w||2,h=+a.h||1;return [x-w/2,y-h/2,x+w/2,y+h/2];};
  const ar=r=>(r[2]-r[0])*(r[3]-r[1]);let n=0;
  A.filter(o=>o.type==='box').sort((p,q)=>ar(R(q))-ar(R(p))).forEach(o=>{const O=R(o);
    const kids=A.filter(k=>{if(k===o)return false;const r=R(k);if(ar(r)>=ar(O)*0.8)return false;const cx=(r[0]+r[2])/2,cy=(r[1]+r[3])/2;if(!(cx>O[0]&&cx<O[2]&&cy>O[1]&&cy<O[3]))return false;
      const ix=Math.min(r[2],O[2])-Math.max(r[0],O[0]),iy=Math.min(r[3],O[3])-Math.max(r[1],O[1]);return ix>0&&iy>0&&ix*iy>=0.6*ar(r);});
    if(!kids.length)return;const W=O[2]-O[0],H=O[3]-O[1],pad=Math.max(0.12,0.08*Math.min(W,H));
    const txt=o.text!=null&&String(o.text).trim();if(txt&&o.tpos!=='top'){o.tpos='top';n++;}
    const sh=txt?Math.min(H*0.3,Math.max(0.45,H*0.18)):0;const Z=[O[0]+pad,O[1]+pad,O[2]-pad,O[3]-sh-pad*(txt?0.5:1)];
    const U=kids.map(R).reduce((u,r)=>[Math.min(u[0],r[0]),Math.min(u[1],r[1]),Math.max(u[2],r[2]),Math.max(u[3],r[3])],[1e9,1e9,-1e9,-1e9]);
    if(U[0]>=Z[0]-1e-6&&U[1]>=Z[1]-1e-6&&U[2]<=Z[2]+1e-6&&U[3]<=Z[3]+1e-6)return;
    const k=Math.min(1,(Z[2]-Z[0])/Math.max(1e-6,U[2]-U[0]),(Z[3]-Z[1])/Math.max(1e-6,U[3]-U[1]));if(!(k>0.2))return;
    const ucx=(U[0]+U[2])/2,ucy=(U[1]+U[3])/2,zcx=(Z[0]+Z[2])/2,zcy=(Z[1]+Z[3])/2;
    kids.forEach(c=>{c.at=[+(zcx+(+c.at[0]-ucx)*k).toFixed(3),+(zcy+(+c.at[1]-ucy)*k).toFixed(3)];if(c.type==='circle')c.r=+((+c.r||0.5)*k).toFixed(3);else{c.w=+((+c.w||2)*k).toFixed(3);c.h=+((+c.h||1)*k).toFixed(3);}});n++;});
  if(n)try{log('畫圖','框中框：外框字移到上緣、內框搬進外框留白（'+n+' 處）');}catch(e){}}
V15.nestBoxes=nestBoxes;
function sepBoxes(spec){const B=(spec.actors||[]).filter(a=>a&&a.type==='box'&&Array.isArray(a.at)&&isFinite(+a.at[0])&&isFinite(+a.at[1]));let moved=0;
  for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=geoR(B[i]),b=geoR(B[j]);const ix=Math.min(a[2],b[2])-Math.max(a[0],b[0]),iy=Math.min(a[3],b[3])-Math.max(a[1],b[1]);if(ix<=0||iy<=0)continue;
    const inside=(x,y)=>x[0]>=y[0]&&x[1]>=y[1]&&x[2]<=y[2]&&x[3]<=y[3];if(inside(a,b)||inside(b,a))continue;const ar=r=>(r[2]-r[0])*(r[3]-r[1]);if(ix*iy<=0.05*Math.min(ar(a),ar(b)))continue;
    const g=0.25;if(ix<iy){const d=(b[0]+b[2])>=(a[0]+a[2])?ix+g:-(ix+g);B[j].at=[+B[j].at[0]+d,+B[j].at[1]];}else{const d=(b[1]+b[3])>=(a[1]+a[3])?iy+g:-(iy+g);B[j].at=[+B[j].at[0],+B[j].at[1]+d];}moved++;}
  if(moved)try{if(Date.now()-(V15._sbl||0)>5000){V15._sbl=Date.now();log('畫圖','推開互壓的框');}}catch(e){}}
V15.sepBoxes=sepBoxes;
/* 第 5 輪：時序圖每條訊號的顏色原本固定，學生說「把 Q 改成紅色」怎麼改都改不到 → 讓每條訊號可以寫 color */
if(V15.beta)try{const WF=Kinema.actors&&Kinema.actors.waveform;if(WF&&!WF.__v15c){WF.__v15c=1;const d0=WF.draw;WF.draw=function(n){const P=Kinema.palette,sv=P.slice();try{(n.spec.signals||[]).forEach((x,i)=>{if(x&&x.color)P[i%P.length]=String(x.color);});return d0.apply(this,arguments);}finally{sv.forEach((c,i)=>P[i]=c);}};
  if(WF.props&&WF.props.signals)WF.props.signals="[{name:'CLK', wave:'01010101'}, {name:'Q', wave:'00110011', color:'red'}]（color 選填）";}}catch(e){console.warn('[v15] wf',e);}
function clean(spec){if(!spec||typeof spec!=='object')return spec;if(Array.isArray(spec.steps))spec.steps.forEach(st=>{if(!st||typeof st!=='object')return;delete st.caption;if(Array.isArray(st.do))st.do=st.do.filter(a=>!(a&&typeof a==='object'&&(('burst' in a)||('focus' in a&&a.focus!=='all'&&LSG('v15_cam')!=='1'))));});
  const W=/^(white|#fff|#ffffff|paper|bg|background)$/i,pale=c=>c==='ink'||c==='grey';
  /* 第 2 輪：模型有時把標籤寫成物件（{tex:…}），畫面就出現「[object Object]」→ 一律轉成字串 */
  const TX=['label','text','title','xlabel','ylabel','name'],str=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return v;const t=v.tex!=null?String(v.tex):v.text!=null?String(v.text):v.label!=null?String(v.label):v.value!=null?String(v.value):'';return v.tex!=null&&!/^\$/.test(t)?'$'+t+'$':t;};
  const B2=V15.beta;if(B2&&spec.title&&typeof spec.title==='object')spec.title=str(spec.title);
  /* 第 4 輪：spotlight 把其他東西壓到 0.22 亮度，學生看不清（Richard：要乾淨、看得清楚）→ 最暗 0.55 */
  if(B2&&Array.isArray(spec.steps))spec.steps.forEach(st=>{if(st&&Array.isArray(st.do))st.do.forEach(a=>{if(a&&typeof a==='object'&&a.spotlight&&a.spotlight!=='off')a.dim=Math.max(+a.dim||0.22,0.55);});});
  try{noEmoji(spec);}catch(e){}
  if(V15.beta||V15.mob)try{pinLabels(spec);}catch(e){}
  if(B2)try{fixChain(spec);}catch(e){}if(B2)try{nestBoxes(spec);}catch(e){}if(B2)try{sepBoxes(spec);}catch(e){}if(B2)try{routeArrows(spec);}catch(e){}
  /* 第 5 輪（Richard：電路畫在座標軸上，要治本）：根因是模型拿 axes 當「放東西的座標系」。其實沒有 axes 時引擎本來就會把世界座標自動縮放置中；
     axes 只對函數圖形（plot 和黏在曲線上的點、切線、面積…）有意義，其他時候只會畫出刻度和軸線壓到東西。
     → 場景裡沒有任何「需要座標軸的演員」、卻有示意圖類的東西（方框、物體、彈簧…）時，程式直接拿掉 axes（0 秒、不花 token）。 */
  if(B2)try{dropAxes(spec);}catch(e){}if(B2)try{fixDFF(spec);}catch(e){}
  const byId={};(spec.actors||[]).forEach(a=>{if(a&&a.id)byId[a.id]=a;});
  (spec.actors||[]).forEach(a=>{if(!a||typeof a!=='object')return;if(B2)TX.forEach(k=>{if(a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k]))a[k]=str(a[k]);});if(B2&&Array.isArray(a.steps))a.steps=a.steps.map(str);
    /* 斜面上的力：dir 可寫 gravity／normal／into／down-slope／up-slope，程式依斜面角度換成度數（模型自己算的角度常常方向錯） */
    if(B2&&a.type==='vector'&&typeof a.dir==='string'&&!isFinite(+a.dir)){const o=byId[a.on],inc=o&&byId[o.on]&&byId[o.on].type==='incline'?byId[o.on]:(o&&o.type==='incline'?o:null);const th=inc?(+inc.angle||30):0,L=inc&&inc.rise==='left';
      const D={gravity:-90,down:-90,up:90,right:0,left:180,normal:inc?(L?90-th:90+th):90,into:inc?(L?-90-th:th-90):-90,'down-slope':inc?(L?-th:180+th):-90,'up-slope':inc?(L?180-th:th):90};
      const k=String(a.dir).toLowerCase().replace(/[_\s]/g,'-').replace(/^downslope$/,'down-slope').replace(/^upslope$/,'up-slope');a.dir=D[k]!=null?D[k]:-90;}
    /* 第 6 輪：mg cosθ 畫成朝斜面外（和 N 同向）→ 重力的兩個分量方向是固定的物理：mg sinθ 沿斜面向下、mg cosθ 垂直壓進斜面，照標籤直接定方向 */
    if(B2&&a.type==='vector'&&typeof a.label==='string'&&(/mg|重力|W/.test(a.label)&&/sin|cos/.test(a.label)||/^\$?\s*(F|W|G)\s*_?\{?\s*(\\perp|⊥|\\parallel|∥)/.test(a.label)||/重力.{0,3}(垂直|平行)分力/.test(a.label))){const o=byId[a.on],inc=o&&byId[o.on]&&byId[o.on].type==='incline'?byId[o.on]:(o&&o.type==='incline'?o:null);if(inc){const th=+inc.angle||30,L=inc.rise==='left';a.dir=/cos|perp|⊥|垂直/.test(a.label)?(L?-90-th:th-90):(L?-th:180+th);}}
    if(typeof a.mass==='string')a.mass=a.mass.replace(/\s*kg\s*$/i,'');if(a.color&&W.test(String(a.color)))a.color='ink';
    if(/^(box|circle|polygon)$/.test(a.type)){if(typeof a.fill==='string')a.fill=W.test(a.fill)?0:true;if(typeof a.fill==='number'){if(a.fill>1)a.fill=1;if(a.fill>0.18&&pale(a.color))a.fill=0.18;}}});
  return spec;}
/* 12/14 起預設關閉（推近會把旁邊的東西切掉，Richard 回報被裁切）；Haiku 自己寫的推近也拿掉，只留回到全景。localStorage v15_cam=1 才開。
   鏡頭跟著動（程式自動加，不花 token）：某一步只在動其中幾個演員時，鏡頭平順地推近那幾個（留很多白，不會切掉別的東西），
   整段演完再拉回全景。場景自己已經有寫 focus、演員太少或是 3D 的就不加。localStorage v15_cam=0 可關。 */
const NOCAM=new Set(['show','hide','wait','focus','shake','recolor','fade','clear']);
function autoCam(spec,done){try{if(!spec||!Array.isArray(spec.steps)||!Array.isArray(spec.actors)||LSG('v15_cam')!=='1')return spec;
    if(spec.actors.length<3||spec.steps.length<2||is3D(spec)||JSON.stringify(spec.steps).includes('"focus"'))return spec;
    const ids=new Set(spec.actors.map(a=>a&&a.id).filter(Boolean)),V=(window.Kinema&&Kinema.verbs)||{};let used=false;
    spec.steps.forEach((st,i)=>{if(i===0||!st||!Array.isArray(st.do))return;const tg=new Set();
      st.do.forEach(a=>{if(!a||typeof a!=='object')return;const k=Object.keys(a).find(k=>V[k]);if(!k||NOCAM.has(k))return;[].concat(a[k]).forEach(x=>{const id=String(x||'').split('.')[0];if(ids.has(id))tg.add(id);});});
      if(tg.size&&tg.size<=Math.max(1,ids.size-2)){st.do=[{focus:[...tg],pad:0.35,dur:1.1}].concat(st.do);used=true;}});
    if(used&&done)spec.steps.push({do:[{focus:'all',dur:1.2}]});}catch(e){}return spec;}
V15.clean=clean;
/* 12/15（Richard 手機截圖：握手畫成 emoji，App 規定不可有表情符號）：所有字串的 emoji 一律拿掉；
   只放 emoji 的文字、或只裝 emoji 的圓／框（拿掉後變空殼）整個刪掉，連同指到它的線與步驟 */
function noEmoji(spec){const K=window.Kinema;if(!K||!K.stripEmoji||!Array.isArray(spec.actors))return;const A=spec.actors,gone=new Set();
  A.forEach(a=>{if(!a||typeof a!=='object')return;const had=['text','label','tex','name'].filter(k=>K.hasEmoji(a[k]));if(!K.stripEmoji(a))return;
    const txt=['text','label','tex','name','items','values'].some(k=>{const v=a[k];return Array.isArray(v)?v.some(x=>String(x==null?'':x).trim()):String(v==null?'':v).trim();});
    if(had.length&&!txt&&/^(text|label|formula|circle|box|dot|sprite|readout)$/.test(a.type)&&a.id)gone.add(a.id);});
  K.stripEmoji(spec);if(!gone.size)return;const ep=v=>typeof v==='string'?v.split('.')[0]:null;
  A.forEach(a=>{if(a&&/^(line|arrow)$/.test(a.type)&&(gone.has(ep(a.from))||gone.has(ep(a.to)))&&a.id)gone.add(a.id);});
  spec.actors=A.filter(a=>!(a&&gone.has(a.id)));
  (spec.steps||[]).forEach(st=>{if(!st||!Array.isArray(st.do))return;st.do=st.do.filter(a=>{if(!a||typeof a!=='object')return true;for(const k in a){const v=a[k];if(typeof v==='string'&&gone.has(ep(v)))return false;if(Array.isArray(v)&&v.some(x=>typeof x==='string'&&gone.has(ep(x)))){a[k]=v.filter(x=>!(typeof x==='string'&&gone.has(ep(x))));if(!a[k].length)return false;}}return true;});});
  try{log('畫圖','拿掉 emoji（'+gone.size+' 個只有 emoji 的演員）');}catch(e){}}
V15.noEmoji=noEmoji;
/* 12/15（Richard 截圖：「O」跑到 P 旁邊）：模型用一段短文字自己猜座標去標點，沒黏在點上 → 0 秒自動改成那個點的 label（引擎會貼在點旁、避開線）。
   附近沒有點的就交給 lint 叫模型改。 */
function pinLabels(spec){const A=spec.actors;if(!Array.isArray(A))return 0;const ax=A.find(a=>a&&a.type==='axes'),sc=ax&&Array.isArray(ax.x)?Math.max(0.5,(+ax.x[1]-+ax.x[0])/6):1;
  const P=v=>Array.isArray(v)&&v.length>=2&&isFinite(+v[0])&&isFinite(+v[1])?[+v[0],+v[1]]:null,dots=A.filter(a=>a&&a.type==='dot'&&P(a.at)),gone=new Map();
  A.forEach(a=>{if(!a||a.type!=='text'||!a.id||typeof a.text!=='string'||!P(a.at))return;const t=a.text.replace(/\$/g,'').trim();if(!t||t.length>3)return;
    let best=null,bd=1e9;dots.forEach(d=>{if(d.label!=null&&d.label!=='')return;const q=P(d.at),p=P(a.at),dd=Math.hypot(p[0]-q[0],p[1]-q[1]);if(dd<bd){bd=dd;best=d;}});
    if(best&&bd<=0.8*sc){best.label=a.text;gone.set(a.id,best.id);}});
  if(!gone.size)return 0;spec.actors=A.filter(a=>!(a&&gone.has(a.id)));
  (spec.steps||[]).forEach(st=>{if(!st||!Array.isArray(st.do))return;st.do=st.do.filter(a=>{if(!a||typeof a!=='object')return true;for(const k in a){const v=a[k];if(typeof v==='string'&&gone.has(v))return false;if(Array.isArray(v)&&v.some(x=>gone.has(x))){a[k]=v.filter(x=>!gone.has(x));if(!a[k].length)return false;}}return true;});});
  return gone.size;}
V15.pinLabels=pinLabels;
const partial=t=>{try{return autoCam(clean(Kinema.partialJSON(String(t||''))),false);}catch(e){return null;}};
const fullSpec=t=>{let s=null;try{s=autoCam(clean(Kinema.partialJSON(String(t||''))),true);}catch(e){}return s&&Array.isArray(s.actors)&&s.actors.length&&Array.isArray(s.steps)?s:null;};
/* 程式檢查（不花 token）：引擎不支援、畫出來一定錯的寫法，不過關就交回去重畫（測試版先開） */
function lint(spec){if(!(V15.beta||V15.mob)||LSG('v15_lint')==='0')return '';try{const A=(spec&&spec.actors)||[],E=[];const ax=A.filter(a=>a&&a.type==='axes');
  if(ax.length>1)E.push('一個場景只能有一組座標軸（axes），現在有 '+ax.length+' 組：要比較的曲線畫在同一組座標軸上，用不同顏色和標籤分開');
  if(V15.beta&&ax.length&&A.some(a=>a&&/^(block|spring|incline|ball|cart|car|train|wall|ground|pendulum|skater)$/.test(a.type))&&!A.some(a=>a&&/^(plot|point|tangent|secant|area|riemann|flowfield)$/.test(a.type)))E.push('這是受力／實物示意圖，沒有函數圖形：拿掉 axes（座標軸會壓到物體和箭頭）');
  const X=ax[0]&&Array.isArray(ax[0].x)?ax[0].x.map(Number):null,ids=new Set(A.map(a=>a&&a.id)),plots=new Set(A.filter(a=>a&&a.type==='plot').map(a=>a.id));
  A.forEach(a=>{if(!a||typeof a!=='object')return;
    if(/^(tangent|secant|point)$/.test(a.type)){if(a.on&&!plots.has(a.on))E.push(a.id+' 的 on 指到不存在的曲線「'+a.on+'」');
      if(X&&a.a!=null&&isFinite(+a.a)&&(+a.a<X[0]||+a.a>X[1]))E.push(a.id+' 的 a='+a.a+' 在座標軸 x 範圍 ['+X+'] 外面，看不到');}
    if(a.type==='plot'&&X&&Array.isArray(a.domain)&&(+a.domain[1]<X[0]||+a.domain[0]>X[1]))E.push(a.id+' 的 domain 完全在 x 範圍外');
    if(a.type==='formula'&&typeof a.tex==='string'){const n=(a.tex.match(/=/g)||[]).length;if(n>=3||a.tex.replace(/\\[a-z]+|[{}\s^_]/gi,'').length>(V15.mob?22:34))E.push(a.id+' 的算式太長會超出畫面：拆成兩條 formula，一條最多兩個等號');}});
  if(V15.beta){/* 第 5 輪：0 秒幾何檢查（只用場景數字，不用畫出來）：線穿過不是它端點的方框、兩個方框互相壓到、曲線整條在座标範圍外 */
    const rect=a=>{if(!Array.isArray(a.at))return null;const x=+a.at[0],y=+a.at[1];if(!isFinite(x)||!isFinite(y))return null;
      if(a.type==='box'){const w=+a.w||1,h=+a.h||1;return [x-w/2,y-h/2,x+w/2,y+h/2];}if(a.type==='circle'){const r=+a.r||0.5;return [x-r,y-r,x+r,y+r];}if(a.type==='block'&&!a.on){const w=+a.w||1,h=+a.h||1;return [x-w/2,y,x+w/2,y+h];}return null;};
    const R0=A.map(a=>a&&{a,r:rect(a)||geoR(a)}).filter(o=>o&&o.r&&o.a.type!=='dot');const P=v=>Array.isArray(v)&&v.length>=2&&isFinite(+v[0])&&isFinite(+v[1])?[+v[0],+v[1]]:null;
    const inR=(p,r,t)=>p[0]>r[0]-t&&p[0]<r[2]+t&&p[1]>r[1]-t&&p[1]<r[3]+t;
    const segHit=(p,q,r)=>{for(let k=1;k<20;k++){const u=k/20,x=p[0]+(q[0]-p[0])*u,y=p[1]+(q[1]-p[1])*u;if(inR([x,y],r,-Math.min(r[2]-r[0],r[3]-r[1])*0.12))return true;}return false;};
    const byR={};R0.forEach(o=>{if(o.a.id)byR[o.a.id]=o.r;});const ctr=v=>{if(typeof v!=='string')return null;const [id,an]=v.split('.');const r=byR[id];if(!r)return null;const cx=(r[0]+r[2])/2,cy=(r[1]+r[3])/2;return an==='r'?[r[2],cy]:an==='l'?[r[0],cy]:an==='t'?[cx,r[3]]:an==='b'?[cx,r[1]]:[cx,cy];};
    A.forEach(a=>{if(!a||!/^(line|arrow)$/.test(a.type)||a.curve||a.bend||a.via||a.route||a.path)return;const p=P(a.from)||ctr(a.from),q=P(a.to)||ctr(a.to);if(!p||!q)return;const ends=[a.from,a.to].map(v=>typeof v==='string'?v.split('.')[0]:null);R0.forEach(o=>{if(ends.includes(o.a.id))return;const t=Math.min(o.r[2]-o.r[0],o.r[3]-o.r[1])*0.15;const deep=o.a.type!=='block'&&(o.a.text||o.a.label||o.a.fill);const dt=-Math.min(o.r[2]-o.r[0],o.r[3]-o.r[1])*0.18;if(deep&&(inR(p,o.r,dt)&&!(typeof a.from==='string')||inR(q,o.r,dt)&&!(typeof a.to==='string'))){E.push(a.id+' 這條線的端點戳進「'+o.a.id+'」裡面，壓到框裡的東西：線停在框外，或 from／to 直接寫「'+o.a.id+'」的 id（引擎會接到框邊）；人物、日常情境不要用線拼，改用文字卡');return;}if(inR(p,o.r,t)||inR(q,o.r,t))return;if(segHit(p,q,o.r))E.push(a.id+' 這條線穿過了「'+o.a.id+'」：跳過中間框或回頭的箭頭改從側邊走（例如 from:"c.r", to:"a.r"），一般連線 from／to 直接寫相鄰演員 id');});});
    for(let i=0;i<R0.length;i++)for(let j=i+1;j<R0.length;j++){const a=R0[i].r,b=R0[j].r;const ix=Math.min(a[2],b[2])-Math.max(a[0],b[0]),iy=Math.min(a[3],b[3])-Math.max(a[1],b[1]);if(ix<=0||iy<=0)continue;
      const ar=(r)=>(r[2]-r[0])*(r[3]-r[1]),inside=(x,y)=>x[0]>=y[0]&&x[1]>=y[1]&&x[2]<=y[2]&&x[3]<=y[3];if(inside(a,b)||inside(b,a))continue;if(ix*iy>0.05*Math.min(ar(a),ar(b)))E.push('「'+R0[i].a.id+'」和「'+R0[j].a.id+'」兩個框互相壓到：拉開距離');}
    const Y=ax[0]&&Array.isArray(ax[0].y)?ax[0].y.map(Number):null;if(X&&Y)A.forEach(a=>{if(!a||a.type!=='plot'||typeof a.fn!=='string')return;try{const f=Kinema.parseFn(a.fn);const d=Array.isArray(a.domain)?a.domain.map(Number):X;let n=0,ok=0;for(let k=0;k<=40;k++){const x=d[0]+(d[1]-d[0])*k/40,y=f(x);if(!isFinite(y))continue;n++;if(y>=Y[0]&&y<=Y[1])ok++;}if(n>5&&ok<n*0.25)E.push(a.id+'（'+a.fn+'）幾乎整條在 y 範圍 ['+Y+'] 外面，看不到：調整 axes 的 y');}catch(e){}});}
  {const P=v=>Array.isArray(v)&&v.length>=2&&isFinite(+v[0])&&isFinite(+v[1])?[+v[0],+v[1]]:null,dots=A.filter(a=>a&&a.type==='dot'&&P(a.at));
    if(dots.length)A.forEach(a=>{if(a&&a.type==='text'&&typeof a.text==='string'&&P(a.at)){const t=a.text.replace(/\$/g,'').trim();if(t&&t.length<=3)E.push('「'+t+'」是點的名稱卻用文字自己放座標，會跟點分開：在那個 dot 上寫 label:"'+t+'"（引擎自動貼在點旁邊），刪掉這段文字');}});}
  if(V15.mob){if(A.length>6)E.push('手機畫面小：演員減到 6 個以內（合併標籤、刪掉裝飾）');A.forEach(a=>{if(a&&(a.type==='text'||a.type==='label')&&typeof a.text==='string'&&a.text.length>18)E.push(a.id+' 的文字太長（'+a.text.length+' 字），手機上會擠到別的東西：縮到 18 字內或拆兩行');});}
  return E.slice(0,5).join('；');}catch(e){return '';}}
V15.lint=lint;
/* 第 5 輪：重疊當場自動修（0 秒）：釘在固定位置（at）的文字或式子蓋到別的東西 → 拿掉 at，交給引擎自動排到側欄；修好就不用再叫模型重畫 */
function autoFix(spec,v){if(!V15.beta||!v)return false;const msgs=(v.errors||[]).concat(v.warnings||[]);const byId={};(spec.actors||[]).forEach(a=>{if(a&&a.id)byId[a.id]=a;});let n=0;
  msgs.forEach(m=>{const ids=[...String(m).matchAll(/「([^」]+?)(?: 的標籤)?」/g)].map(x=>x[1]);if(!/重疊|蓋到|壓到/.test(m))return;ids.forEach(id=>{const a=byId[id];if(a&&/^(text|formula|readout|list)$/.test(a.type)&&a.at){delete a.at;delete a.anchor;n++;}});});
  if(n)try{log('畫圖','自動把 '+n+' 段蓋到東西的文字移到側欄');}catch(e){}return n>0;}
V15.autoFix=autoFix;
function check(spec,strict,noLint){try{const le=noLint?'':lint(spec);if(le)return le;const bx=V15.box();let v=Kinema.validate(JSON.parse(JSON.stringify(spec)),{width:bx.w,height:bx.h});
  if(autoFix(spec,v))v=Kinema.validate(JSON.parse(JSON.stringify(spec)),{width:bx.w,height:bx.h});if(!v.ok)return (v.errors||[]).slice(0,5).join('；')||'沒通過檢查';
  if(strict){const w=(v.warnings||[]).filter(x=>/重疊|蓋到|壓到|太擠|擁擠|超出/.test(x));if(w.length)return w.slice(0,4).join('；')+'（把東西分開擺、用滿整個畫面）';}return '';}catch(e){return '場景格式錯誤（'+e.message+'）';}}
const lastKin=()=>[...document.querySelectorAll('#stage > .blk')].filter(x=>x.__kin&&!x.__gone&&x.isConnected).pop()||null;
/* 3D 圖：右上角放大鈕 → 全螢幕檢視（可拖曳旋轉、滾輪或兩指放大）；Esc、返回鍵或關閉鈕回去 */
const is3D=spec=>JSON.stringify((spec&&spec.actors)||[]).includes('"space3d"');
const ICON_FS='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/></svg>';
const ICON_X='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg>';
(()=>{const st=document.createElement('style');st.textContent='.v15fs{position:absolute;top:10px;right:10px;width:40px;height:40px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:color-mix(in srgb,var(--bg,#1e1e21) 78%,transparent);color:var(--ink,#e8e6e1);display:grid;place-items:center;cursor:pointer;opacity:.85;transition:opacity .2s,transform .2s;z-index:3}.v15fs:hover{opacity:1;transform:scale(1.06)}#v15ov{position:fixed;inset:0;z-index:2147483000;background:var(--bg,#1e1e21);color:var(--ink,#e8e6e1);opacity:0;transition:opacity .25s}#v15ov.on{opacity:1}#v15ov .v15fs{top:max(14px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));width:48px;height:48px}#v15ov .cv{position:absolute;inset:0}';document.head.appendChild(st);})();
let ov=null;
function closeFs(){if(!ov)return false;const o=ov;ov=null;o.classList.remove('on');setTimeout(()=>{try{o.__p&&o.__p.destroy();}catch(e){}o.remove();},260);return true;}
function openFs(spec){closeFs();const o=document.createElement('div');o.id='v15ov';const cv=document.createElement('div');cv.className='cv';o.append(cv);const b=document.createElement('button');b.type='button';b.className='v15fs';b.setAttribute('aria-label','關閉全螢幕');b.innerHTML=ICON_X;b.onclick=closeFs;o.append(b);document.body.append(o);ov=o;
  try{const sp=JSON.parse(JSON.stringify(spec));(sp.actors||[]).forEach(a=>{if(a&&a.type==='space3d'){a.w=Math.round(innerWidth*0.92);a.ratio=+(Math.max(0.4,(innerHeight-110)/(innerWidth*0.92))).toFixed(3);}});const p=Kinema.play(cv,sp,{theme:'auto',width:innerWidth,height:innerHeight,autoplay:false,pauseOffscreen:false,print:false});p.seek(p.duration);o.__p=p;}catch(e){console.warn('[v15] fs',e);}
  requestAnimationFrame(()=>o.classList.add('on'));}
addEventListener('keydown',e=>{if(e.key==='Escape'&&closeFs())e.preventDefault();});
(()=>{const b0=window.__pkBack;window.__pkBack=()=>closeFs()||(b0?b0():false);})();
function addFs(g){try{if(!g||!is3D(g.__kspec))return;const d=g.querySelector('foreignObject > div');if(!d||d.querySelector('.v15fs'))return;d.style.position='relative';const b=document.createElement('button');b.type='button';b.className='v15fs';b.setAttribute('aria-label','放大檢視');b.title='放大檢視';b.innerHTML=ICON_FS;
  b.addEventListener('pointerdown',e=>e.stopPropagation(),true);b.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();openFs(g.__kspec);},true);d.append(b);}catch(e){console.warn('[v15] addFs',e);}}
V15.openFs=openFs;V15.closeFs=closeFs;
/* 把場景接到畫板上：第一次新開一塊（沿用電腦版畫板的 scene），之後在同一塊上換成更完整的場景、從目前的時間點接著演 */
function mount(st,spec){const s=JSON.parse(JSON.stringify(spec));(s.actors||[]).forEach(a=>{if(a&&a.type==='space3d'&&!a.w){const bx=V15.box();a.w=Math.round(bx.w*0.92);a.ratio=+Math.min(1.6,Math.max(0.4,(bx.h-30)/(bx.w*0.92))).toFixed(3);}});
  if(!st.g){const r=String(Board.run('scene',{spec:s})||'');if(/^error/.test(r)){st.err=r;return false;}st.g=lastKin();if(st.g){try{st.g.classList.remove('v15old','bl');}catch(e){}st.p=st.g.__kin;addFs(st.g);st.g.__v15t=Date.now();st.g.__v15ed=0;}return !!st.p;}
  const p=st.p;if(!p)return false;try{const t=p.t,was=p.playing||p.wantPlay||p.t>=p.scene.duration-1e-3,rel=new Set(p.released||[]);p.load(s);p.released=rel;p.seek(t);if(was&&!p.playing)p.play();
    st.g.__kspec=s;if(st.g.__op)st.g.__op[1]={spec:s};st.g.dataset.txt=String(s.title||'');addFs(st.g);return true;}catch(e){console.warn('[v15] load',e);return false;}}
V15.reqSim=(a,b)=>{a=String(a||'').replace(/\s/g,'');b=String(b||'').replace(/\s/g,'');const g=t=>{const o=new Set();for(let i=0;i+1<t.length;i++)o.add(t.slice(i,i+2));return o;};const A=g(a),B=g(b);if(!A.size||!B.size)return 0;let k=0;A.forEach(x=>{if(B.has(x))k++;});return k/Math.min(A.size,B.size);};
/* 第 3 輪：上傳的照片原本 10 分鐘內每張圖都附給畫圖模型 → 換主題後還一直畫照片裡的題目。改成上傳後 90 秒內、或要求裡講到題目／照片（5 分鐘內）才附；換科目就不再附 */
V15.imgFor=req=>{const L=V15.lastImg;if(!L||!V15.beta)return L&&Date.now()-L.t<600000?L.data:'';const dt=Date.now()-L.t;return (dt<90000||(dt<300000&&/題|照片|圖片|上傳|作業|講義|考卷|這張|課本/.test(String(req||''))))?L.data:'';};
V15.MODRE=/(改成|換成|改為|改一下|改掉|改個|改顏色|顏色|紅色|藍色|綠色|橘色|黃色|紫色|粗一點|大一點|小一點|加上|加入|加一|加個|再加|再畫|補上|補一|標上|標出|標一下|標示|拿掉|去掉|刪掉|移到|移開|放大|縮小|讓它動|讓.{1,6}動|動起來|修正|修改|改圖|這張圖|那張圖|剛剛那張|剛才那張|還是.{0,6}色|沒有變|沒變|沒改|沒有改)/;
/* 無語音模式的文字老師（agent.js）不連 Live，直接叫同一個畫圖流程 */
window.__v15draw=(req,edit)=>draw15({req:String(req||''),edit:!!edit});
/* 助理的結果（讀書計畫、行程、花費…）直接畫在畫板上，不另外跳卡片（agent.js 的 Board） */
window.__v15scene=spec=>{try{V15.n++;try{V15.phOff&&V15.phOff(true);}catch(e){}const st={g:null,p:null,n:0,err:''};const ok=mount(st,spec);if(!ok&&st.err)console.warn('[v15] scene',st.err);return ok;}catch(e){console.warn('[v15] scene',e);return false;}};
/* 轉場（Richard 12/15 01:52；01:58 說放正式版）：老師一開口就講，動畫要 1.5–4 秒後才出現，中間是空的或停在舊圖。
   改成：一叫畫圖，舊圖就淡下去，原地出現一筆一筆畫出來的線條（跟 Kinema 先描邊的風格一樣）；新圖第一步上畫板時線條淡出、新圖淡入。
   純 CSS，不等任何東西、不呼叫模型；12 秒或畫失敗就自動收掉。v15_ph=0 關 */
const phCss=document.createElement('style');phCss.textContent=
'#v15ph{position:fixed;z-index:6;pointer-events:none;width:min(300px,46vw);aspect-ratio:2/1;transform:translate(-50%,-50%) scale(.96);opacity:0;transition:opacity .28s ease,transform .5s cubic-bezier(.2,.9,.25,1)}'+
'#v15ph.on{opacity:1;transform:translate(-50%,-50%) scale(1)}#v15ph.out{opacity:0;transform:translate(-50%,-50%) scale(1.03);transition:opacity .32s ease,transform .4s ease}'+
'#v15ph svg{width:100%;height:100%;overflow:visible}#v15ph path,#v15ph line,#v15ph circle.s,#v15ph rect.s{fill:none;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}'+
'#v15ph{--ph1:#a99a74;--ph2:#8b9aa8;--ph3:#b48a80;--ph4:#c9a85a;--ph5:#8fae9c}'+
'body[data-theme=ntl] #v15ph,body[data-theme=paper] #v15ph,body[data-theme=latte] #v15ph,body[data-theme=soft] #v15ph{--ph1:#2563eb;--ph2:#0d9488;--ph3:#e11d48;--ph4:#d97706;--ph5:#7c3aed}'+
'#v15ph .k1{stroke:var(--ph1)}#v15ph .k2{stroke:var(--ph2)}#v15ph .k3{stroke:var(--ph3)}#v15ph .k4{stroke:var(--ph4)}#v15ph .k5{stroke:var(--ph5)}'+
'#v15ph .f1{fill:var(--ph1)}#v15ph .f2{fill:var(--ph2)}#v15ph .f3{fill:var(--ph3)}#v15ph .f4{fill:var(--ph4)}#v15ph .f5{fill:var(--ph5)}'+
/* 共用：描線（dash 由 --L 決定）、彈出、上升、擴散、旋轉 */
'#v15ph .dr{stroke-dasharray:var(--L);animation:v15dr 2.4s cubic-bezier(.45,.05,.3,1) var(--d,0s) infinite}'+
'@keyframes v15dr{0%{stroke-dashoffset:var(--L);opacity:0}12%{opacity:1}55%{stroke-dashoffset:0;opacity:1}85%,100%{stroke-dashoffset:0;opacity:0}}'+
'#v15ph .pop{transform-box:fill-box;transform-origin:center;animation:v15pop 2.4s ease var(--d,0s) infinite}'+
'@keyframes v15pop{0%{transform:scale(0);opacity:0}20%{transform:scale(1.15);opacity:1}32%{transform:scale(1)}75%,100%{transform:scale(1);opacity:0}}'+
'#v15ph .up{transform-box:fill-box;transform-origin:bottom;animation:v15up 1.6s cubic-bezier(.45,.05,.3,1) var(--d,0s) infinite alternate}'+
'@keyframes v15up{0%{transform:scaleY(.15)}100%{transform:scaleY(1)}}'+
'#v15ph .rip{transform-box:fill-box;transform-origin:center;animation:v15rip 2.4s cubic-bezier(.2,.7,.3,1) var(--d,0s) infinite}'+
'@keyframes v15rip{0%{transform:scale(.1);opacity:0}15%{opacity:1}100%{transform:scale(1);opacity:0}}'+
'#v15ph .spin{transform-origin:110px 55px;animation:v15spin 2.4s cubic-bezier(.6,.1,.3,.9) infinite}@keyframes v15spin{to{transform:rotate(360deg)}}'+
'#v15ph .flow{stroke-dasharray:14 12;animation:v15flow 1.2s linear infinite}@keyframes v15flow{to{stroke-dashoffset:-52}}'+
'#v15ph .tw{transform-box:fill-box;transform-origin:center;animation:v15tw 2.4s ease var(--d,0s) infinite}@keyframes v15tw{0%,100%{transform:rotate(0) scale(.6);opacity:.2}50%{transform:rotate(90deg) scale(1);opacity:1}}'+
'#stage>.blk.v15old{transition:opacity .35s ease,filter .35s ease!important;opacity:.14!important}#stage>.blk.v15old.bl{filter:blur(2px)}'+
'#stage>.blk.v15in{animation:v15in .5s cubic-bezier(.2,.9,.25,1) both}#stage>.blk.v15in.bl{animation-name:v15inb}@keyframes v15in{from{opacity:0}to{opacity:1}}@keyframes v15inb{from{opacity:0;filter:blur(6px)}to{opacity:1;filter:none}}'+
'@media (prefers-reduced-motion:reduce){#v15ph *{animation-duration:4s!important}}';
/* 第 2 版（Richard 12/15 01:56「轉場要很多種與多樣化」）：8 種草稿，每次隨機挑、不連續重複；舊圖淡出也有兩種（淡出、淡出＋模糊） */
const D=(c,d,L,x)=>'class="'+c+'" style="--d:'+(d||0)+'s;--L:'+(L||200)+'"'+(x||'');
const PHV=[
 /* 筆畫：曲線＋底線＋短線＋點 */
 ()=>'<path '+D('dr k1',0,260)+' d="M12 82 C 48 18, 92 18, 120 62 S 178 104, 206 36"/><path '+D('dr k2',.35,180)+' d="M28 98 L 196 98"/><path '+D('dr k3',.8,60)+' d="M150 24 L 176 24"/><circle '+D('pop f4',1.05)+' cx="204" cy="34" r="5"/>',
 /* 座標軸草稿：兩軸畫出來、曲線長出來、點落下 */
 ()=>'<path '+D('dr k2',0,120)+' d="M30 96 L 200 96"/><path '+D('dr k2',.1,90)+' d="M40 104 L 40 14"/><path '+D('dr k1',.45,220)+' d="M44 90 Q 100 88, 130 60 T 196 20"/><circle '+D('pop f3',1.1)+' cx="130" cy="60" r="5"/><path '+D('dr k4',1.2,40)+' d="M130 60 L 130 96"/>',
 /* 長條圖：五根輪流升降 */
 ()=>[0,1,2,3,4].map(i=>'<rect '+D('up f'+(i%5+1),i*.18)+' x="'+(46+i*28)+'" y="22" width="18" height="74" rx="4"/>').join('')+'<path '+D('dr k2',0,170)+' d="M32 98 L 200 98"/>',
 /* 漣漪：三圈擴散＋中心點 */
 ()=>[0,.6,1.2].map((d,i)=>'<circle '+D('rip s k'+(i+1),d)+' cx="110" cy="55" r="46"/>').join('')+'<circle '+D('pop f4',.2)+' cx="110" cy="55" r="6"/>',
 /* 節點連線：點一個個出現、線接起來 */
 ()=>{const P=[[30,80],[78,30],[122,70],[170,26],[200,84]];return P.slice(1).map((q,i)=>'<path '+D('dr k'+(i%3+1),.15+i*.28,80)+' d="M'+P[i]+' L'+q+'"/>').join('')+P.map((q,i)=>'<circle '+D('pop f'+(i%5+1),i*.28)+' cx="'+q[0]+'" cy="'+q[1]+'" r="6"/>').join('');},
 /* 流動：三條波浪往右流 */
 ()=>[0,1,2].map(i=>'<path class="flow k'+(i+1)+'" style="animation-delay:'+(i*-.4)+'s" d="M14 '+(34+i*22)+' C 50 '+(20+i*22)+', 80 '+(48+i*22)+', 110 '+(34+i*22)+' S 170 '+(20+i*22)+', 206 '+(34+i*22)+'"/>').join(''),
 /* 繞圈：一個描邊圓轉動、三個小點繞行 */
 ()=>'<circle '+D('dr s k2',0,290)+' cx="110" cy="55" r="44"/><g class="spin"><circle class="f1" cx="110" cy="11" r="6"/><circle class="f3" cx="148" cy="77" r="5"/><circle class="f4" cx="72" cy="77" r="4"/></g>',
 /* 幾何：三角形、方形、圓依序畫出 */
 ()=>'<path '+D('dr k1',0,170)+' d="M24 92 L 60 24 L 96 92 Z"/><rect '+D('dr s k2',.35,200)+' x="112" y="34" width="50" height="50" rx="6"/><circle '+D('dr s k3',.7,140)+' cx="190" cy="58" r="22"/><path '+D('tw k4',1)+' d="M58 52 l6 0 M61 49 l0 6"/>'
];
let phLast=-1;
document.head.appendChild(phCss);
const PH={el:null,old:null,t:0,id:0};
/* 12/15 他改主意：不要小圖示轉場，要「筆畫」轉場：舊圖照當初畫的順序倒退擦掉變白頁，新圖再一筆一筆畫出來。
   新圖還沒好之前舊圖不動（不變暗、不出現佔位圖），所以不會有一段空白。倒退用 Kinema 原本的 seek（不花 token）。 */
V15.phOn=id=>{if(LSG('v15_ph')==='0')return;try{PH.id=id;PH.old=lastKin();}catch(e){}};
V15.rewind=o=>new Promise(res=>{try{const p=o&&o.__kin;if(!p||!p.scene||!o.isConnected||LSG('v15_ph')==='0'){res();return;}
  try{p.pause&&p.pause();}catch(e){}const t0=p.t||0;if(t0<=0.05){res();return;}const D=1000,s0=performance.now();
  /* 12/15 他：「好像沒有轉場動畫」。原本倒退時間平均分給整段動畫，後面幾步的參數變化吃掉大部分時間，真正擦掉線條的只剩約 0.1 秒。
     線條和標題是在第一步之前的開場畫出來的（實測 seek 到 2.0 還是整張、1.0 只剩標題），所以倒著擦主要花在開場那段 */
  let S0=0;try{const st=p.scene.steps||[];if(st[0])S0=Math.min(t0,st[0].t0||0);}catch(x){}if(!(S0>0.05))S0=t0;
  const q=S0<t0-0.05?0.12:0;/* 第一步以後：前 12% 時間直線快退（不慢慢倒播參數變化）；開場：剩下 88% 用 smoothstep 倒著擦掉 */
  const f=now=>{const k=Math.min(1,(now-s0)/D);let t;if(k<q)t=t0-(t0-S0)*(k/q);else{const a=q?(k-q)/(1-q):k,e=a*a*(3-2*a);t=S0*(1-e);}if(k>=1)t=0;try{p.seek(t);}catch(x){}if(k<1)requestAnimationFrame(f);else res();};requestAnimationFrame(f);setTimeout(res,D+400);}catch(e){res();}});
V15.phOff=(now,keepOld)=>{try{clearTimeout(PH.t);const e=PH.el;PH.el=null;if(e){if(now)e.remove();else{e.classList.add('out');setTimeout(()=>e.remove(),420);}}
    if(PH.old&&!keepOld){PH.old.classList.remove('v15old','bl');}PH.old=null;}catch(e){}};

async function draw15(job){const id=++V15.n;noSync();V15.busy++;try{GT.status('畫圖中…');}catch(e){}const t0=Date.now();
  let base=job.edit?lastKin():null;
  /* 第 2 輪：老師常把「講新內容／批改」也當成改圖（edit），結果畫面一直是舊圖、越改越亂。
     改圖只在學生最近一句話（60 秒內）真的在要求改這張圖時才做；否則畫新的一張。v15_editgate=0 關 */
  if(base&&V15.beta&&LSG('v15_editgate')!=='0'){const u=V15.stu||{};if(!(Date.now()-(u.t||0)<60000&&V15.MODRE.test(u.x||''))||V15.editUsed===u.t){log('畫圖','改成畫新的一張：'+(V15.editUsed===u.t?'這句要求已經改過了':'學生沒有說要改這張圖'));base=null;}else V15.editUsed=u.t;}
  /* 測試版：「修改目前的圖」只在真的是剛剛那張、還不大的時候才做；否則畫新的一張。
     （之前老師講新內容也用修改，每次把整張舊圖抄過來再加一點：畫面看起來一直是舊的，圖越長越大，最後被截斷畫不出來） */
  if(base&&V15.beta){const ks=base.__kspec||{},ns=(ks.steps||[]).length,na=(ks.actors||[]).length;let why='';
    if(!base.__v15t)why='不是這次上課畫的';else if(Date.now()-base.__v15t>6*60000)why='是 6 分鐘前的圖';else if((ns>=14||na>=12)&&!(V15.beta&&/顏色|[紅綠藍黃橘紫黑灰白粉]色|粗一點|細一點|虛線|實線/.test(job.req)&&na<40))why='原圖已經很大（'+ns+' 步、'+na+' 個）';else if((base.__v15ed||0)>=3)why='已經連續改了 3 次';
    /* 第 8 輪：學生要「把菱形改綠」，原圖太大改走重畫，結果只畫了一個綠菱形、原本內容全不見 → 重畫時帶上原圖，要求畫完整的那張再套用修改 */
    if(why){log('畫圖','改成畫新的一張：'+why);try{const ks2=base.__kspec||{};job={...job,req:job.req+'\n\n（這是學生要修改上一張圖：重畫一張「完整的」原圖並套用這個修改，原本的內容都要保留。原圖場景：'+JSON.stringify({title:ks2.title,actors:ks2.actors}).slice(0,3500)+'）'};}catch(e){}base=null;}}
  if(base)base.__v15ed=(base.__v15ed||0)+1;
  if(!base)try{V15.phOn(id);}catch(e){}
  const A0=base?JSON.stringify((base.__kspec||{}).actors||[]):'';
  const user=(base?'在現有的動畫上修改，不是畫新的。要求：'+job.req+'\n\n現有的場景（學生正在看）：\n'+JSON.stringify(base.__kspec||{})+'\n\n規則：原本的演員（id、類型、位置、屬性）與步驟全部照抄保留，只新增或修改要求裡說的那一件事；新的動作加在 steps 最後面。輸出完整的新場景。':'要講解的內容：'+job.req)
    +'\n\n有語音老師在講解，畫面上不放字幕：steps 裡不要寫 caption，只寫 do。'+V15.shapeNote()
    +(!base&&V15.deep&&V15.deep.on?V15.deep.drawNote():'')
    +(V15.beta&&LSG('v15_route')!=='0'?'\n要求裡寫到的式子照原樣放上畫面；要求裡沒有寫的公式不要自己加（老師沒講到的式子學生看不懂）。':'')
    +(V15.beta&&/題目|練習|考考|出一題|小測驗|這題|作答|請你算|試試看/.test(job.req)&&!/解答|解法|批改|答案是|驗算|講解|算出來|詳解|訂正/.test(job.req)?'\n\n這是要學生自己作答的題目：畫面只放題目和已知條件，不可以畫出答案、解法，也不要把正確的部分標顏色。':'');
  /* 學生剛上傳的照片（10 分鐘內）一起給畫圖的模型看，才能照著題目畫 */
  const img=V15.imgFor(job.req);const ucontent=img?[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:img}},{type:'text',text:'（上面是學生上傳的照片）\n'+user}]:user;
  const st={g:base,p:base?base.__kin:null,n:0,err:''};let first=0;
  const onText=(d,text)=>{if(id!==V15.n&&!st.n)return;if(!st.g&&!st.rwd){st.pend=text;if(!st.rw){const o=PH.id===id?PH.old:null;st.rw=V15.rewind(o).then(()=>{st.rwd=true;if(st.pend!=null&&!st.g)onText(null,st.pend);});}return;}if(st.g&&!st.g.isConnected){st.g=null;st.p=null;st.n=0;}const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length||!Array.isArray(spec.steps))return;
    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full)spec.steps=spec.steps.slice(0,-1);
    if(!spec.steps.length||spec.steps.length<=st.n)return;if(check(spec))return;
    if(mount(st,spec)){st.n=spec.steps.length;if(!first){if(PH.id===id)V15.phOff(false,true);first=Date.now()-t0;log('畫圖','第一步上畫板 '+(first/1000).toFixed(1)+' 秒');try{GT.status('');}catch(e){}}}};
  const MT=V15.beta&&base?5000:(V15.deep&&V15.deep.on?4000:3000);const call=messages=>Claude.call({system:drawSys15(job.req,base),messages,m:'claude-haiku-5-5',effort:'low',max_tokens:MT,timeout:45000,task:'v15draw',onText});
  try{let r=await call([{role:'user',content:ucontent}]);let text=String(r&&r.text||'');let spec=fullSpec(text),err=spec?check(spec,true):'不是合法的 JSON 場景';if(!err&&spec&&(spec.actors||[]).filter(a=>a&&!/^(title|caption)$/.test(a.type)).length<2)err='畫面上只有標題或一個東西，內容太少：至少要有兩個實際的圖形或文字，把要講的內容畫出來';
    /* 第 4 輪：改圖（例如「把 Q 的波形改成紅色」）結果什麼都沒改，老師卻說改好了 → 沒改到就交回去重改一次 */
    if(!err&&A0&&V15.beta&&A0===JSON.stringify(spec.actors||[])&&!/動|播|演|跑|慢|快/.test(job.req))err='演員完全沒有改：要求是「'+job.req.slice(0,60)+'」。要改顏色就改那個演員的 color；引擎做不到的（例如時序圖裡單一條訊號的顏色），就在那個位置疊一個明顯的標示（box／line／text，用指定的顏色）來達成';
    if(err){console.warn('[v15] retry',err);log('畫圖','沒過檢查，重寫一次：'+err.slice(0,40));
      r=await Claude.call({system:drawSys15(job.req,base),messages:[{role:'user',content:ucontent},{role:'assistant',content:text||'（空）'},{role:'user',content:'這份場景沒通過引擎檢查：'+err+'\n照訊息修正，只輸出修正後的完整 JSON 物件。'}],m:'claude-haiku-5-5',effort:'low',max_tokens:MT,timeout:45000,task:'v15draw'});
      const t2=String(r&&r.text||'');const s2=fullSpec(t2);const e2=s2?check(s2):'不是合法的 JSON 場景';
      /* 12/15：重畫一次還是重疊、壓線、出界 → 不放壞圖，改成同內容的文字卡（最不容易出錯的呈現方式）。改圖模式不換；v15_card=0 關 */
      const bad=s2?(e2||check(s2,true)):e2;if(!base&&V15.beta&&LSG('v15_card')!=='0'&&bad&&(!s2||/重疊|蓋到|壓到|穿過|戳進|超出|太擠|擁擠/.test(bad))){const cd=await textCard(job,s2||spec);if(cd){spec=cd;text='';st.card=1;log('畫圖','畫不好（'+String(bad).slice(0,30)+'），改用文字卡');}}
      if(st.card);else if(!e2||(s2&&!check(s2,false,true))){spec=s2;text=t2;if(e2)log('畫圖','重畫後仍有：'+e2.slice(0,40));}else if(!spec||check(spec,false,true))throw new Error('動畫沒畫成功');}
    if(st.g&&!st.g.isConnected){st.g=null;st.p=null;}
    /* 第 8 輪：換主題時，舊的那張比新的晚畫完，蓋掉新圖（學生在數位邏輯卻看到浮力）→ 已經有更新的要求時，還沒上畫板的舊圖就不放上去 */
    if(V15.beta&&!st.g&&id!==V15.n){log('畫圖','略過舊的一張：已經有新的要求');return;}
    if(!st.g&&!st.rwd){const o=PH.id===id?PH.old:null;st.rw=st.rw||V15.rewind(o);await st.rw;st.rwd=true;}
    if(!mount(st,spec)&&!st.g)throw new Error(st.err||'動畫沒畫成功');
    if(st.card&&st.p)try{st.p.seek(0);st.p.play();}catch(e){}
    V15.drawDoneT=Date.now();
    if(id===V15.n)try{V15.board=V15.sumSpec(spec);}catch(e){}
    log('畫圖','完成 '+((Date.now()-t0)/1000).toFixed(1)+' 秒（'+spec.steps.length+' 步）');try{GT.status('');}catch(e){}
  }catch(e){console.warn('[v15] draw',e);
    /* 測試版：畫失敗就自動用同一個要求重畫一張新的（只重試一次），不讓學生看到空白 */
    if(V15.beta&&!job.again&&id===V15.n){log('畫圖','失敗，自動重畫新的一張：'+String(e&&e.message||e).slice(0,30));return await draw15({req:job.req,edit:false,again:true});}
    if(id===V15.n){try{GT.status(String(e&&e.message||'動畫沒畫成功').slice(0,30),'err');setTimeout(()=>{try{GT.status('');}catch(x){}},5000);}catch(x){}}}
  finally{V15.busy--;if(PH.id===id&&PH.el)V15.phOff();}}
V15.draw=draw15;
/* 12/15 教不到實質內容：老師看不到畫面，畫面上的式子沒人講 → 畫好後記一份畫面摘要（標題、式子、條列），接著教時交給老師照著講 */
V15.sumSpec=spec=>{const f=[],w=[];const tx=v=>String(v||'').replace(/\s+/g,' ').trim();
  (spec.actors||[]).forEach(a=>{if(!a)return;if(a.tex)f.push(tx(a.tex));else if(a.type==='formula'&&a.text)f.push(tx(a.text));
    if(Array.isArray(a.items))a.items.forEach(x=>{const y=typeof x==='string'?x:(x&&(x.title||'')+(x.text?'：'+x.text:''));if(y)w.push(tx(y));});
    else if(a.type==='text'&&a.text)w.push(tx(a.text));});
  return {t:Date.now(),title:tx(spec.title).slice(0,30),f:f.slice(0,4).map(x=>x.slice(0,80)),w:w.slice(0,4).map(x=>x.slice(0,30))};};
V15.boardNote=()=>{const b=V15.board;if(!b||Date.now()-b.t>10*60000)return '';return '畫面上現在是「'+b.title+'」'+(b.f.length?'，式子：'+b.f.join('；'):'')+(b.w.length?'，重點：'+b.w.join('／'):'')+'。畫面上的式子都要講到（每個符號的意思、怎麼用），還沒講就先講它。';};
/* 12/15 深度模式（Richard 02:57 同意方案）：學生自己切換（右上角按鈕，或跟老師說「教深一點」→ 老師呼叫 depth）。
   開著時：老師照「為什麼需要→定義→完整推導（每步說為什麼）→基本題＋變化題→常見錯誤→問為什麼」教，推導到關鍵處先讓他猜；
   教學路線排細一點（一樣是 Sonnet、換主題才排一次）；畫圖照樣 Haiku，推導可以多行一步一步出現。學生優先：他問什麼、想換什麼都照他。
   記在 localStorage v15_deep=1；body.v15deep 給樣式用；平板外框（v5）右上工具列的「深度」按鈕呼叫 window.__v15deep.toggle() */
V15.deep={get on(){return LSG('v15_deep')==='1';},
  rules(){return '每個新觀念照這個順序：為什麼需要它（它解決什麼問題）→ 定義 → 完整推導或證明，每一步說為什麼可以這樣做，不跳步 → 兩題例題：一題基本題一步一步算，一題變化題（換條件、特殊情況或反例）→ 常見錯誤 → 問他一個「為什麼」的問題確認他真的懂。推導到關鍵的一步，先問他下一步會是什麼，停下來等他回答再接著講。每段可以講到一分鐘左右，但仍然分小段、每段配一張圖；推導那張的 show 要把每一步的式子依序寫進 request。他問問題、想跳過、想換主題就照他的。';},
  sys(){return '\n\n【深度模式（學生自己打開的）】他要學得深、學得透，不只直覺和結論。'+this.rules()+'他說太難或要簡單一點，就呼叫 depth 關掉。這段規則比上面「一次不要講超過半分鐘」「他追問才展開」優先。';},
  tsys(){return '\n【深度模式（學生自己打開的）】他要學得深：照「為什麼需要它→定義→完整推導（每步說為什麼）→基本題→變化題→常見錯誤→問他為什麼」的順序教，一次只走一步；推導的每一步式子都放進 show 的動畫，文字仍然很短。推導到關鍵處先問他下一步。\n';},
  drawNote(){return '\n\n深度模式：如果要求是推導、證明或例題的計算，把步驟寫成好幾條式子（最多 5 條，每條一步，可以在式子旁邊用很短的字寫這步的理由），每條一個 step 依序出現，不要一次全部出現；這種推導畫面不受「側欄最多一條式子」限制。圖形仍然只畫要求裡有的東西。';},
  set(on,src){on=!!on;if(on===this.on){this.ui();return;}try{localStorage.setItem('v15_deep',on?'1':'0');}catch(e){}this.ui();log('程式','深度模式'+(on?'打開':'關掉')+'（'+(src==='teacher'?'老師':'學生按鈕')+'）');
    try{GT.status(on?'深度模式：推導、例題講完整':'回到一般模式');setTimeout(()=>{try{GT.status('');}catch(x){}},2600);}catch(e){}
    try{const tp=V15.tpName||V15.subj;if(tp)V15.plan(tp,(V15.stu||{}).x);}catch(e){}
    if(src!=='teacher')this.tell(on);},
  toggle(){this.set(!this.on,'user');},
  /* 上課中切換：系統提示詞要下次連線才換，先用一句系統訊息告訴老師（老師正在講就等他講完，最多 20 秒） */
  tell(on){let k=0;const go=()=>{try{if(!ws||ws.readyState!==1)return;if(document.body.classList.contains('ai')&&k++<40)return setTimeout(go,500);
      ws.send(JSON.stringify({realtimeInput:{text:on?'（系統：學生剛把深度模式打開。從現在講到的地方開始往深講：'+this.rules()+'不用宣布切換。）':'（系統：學生把深度模式關掉了。回到一般講法：簡短、先直覺，他追問才展開。不用宣布切換，接著教。）'}}));}catch(e){}};go();},
  ui(){const on=this.on;document.body.classList.toggle('v15deep',on);const b=document.getElementById('v15depth');if(b){b.setAttribute('aria-pressed',on?'true':'false');b.title=on?'深度模式開著：完整推導、兩題例題、問你為什麼。點一下回到一般模式':'深度模式：講得更深入，完整推導、兩題例題、問你為什麼';}}};
window.__v15deep=V15.deep;
(()=>{const st=document.createElement('style');st.textContent=
'#v15depth{position:fixed;top:16px;right:150px;z-index:8;height:36px;padding:0 12px 0 11px;border-radius:18px;border:1px solid var(--line);background:var(--pane);color:var(--ink);font:500 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;display:flex;align-items:center;gap:7px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.06);transition:color .25s,border-color .25s,background .25s;-webkit-tap-highlight-color:transparent}'+
'#v15depth svg{flex:none;opacity:.75}'+
'#v15depth .sw{flex:none;position:relative;width:26px;height:15px;margin-left:2px;border-radius:8px;background:var(--line);transition:background .25s ease}'+
'#v15depth .sw::after{content:"";position:absolute;top:2px;left:2px;width:11px;height:11px;border-radius:50%;background:var(--mut);transition:translate .32s cubic-bezier(.3,1.4,.5,1),background .25s ease}'+
'body.v15deep #v15depth{border-color:var(--ink)}body.v15deep #v15depth svg{opacity:1}body.v15deep #v15depth .sw{background:var(--ink)}body.v15deep #v15depth .sw::after{translate:11px 0;background:var(--pane)}'+
/* 手機：右上角點數圓圈左邊一顆圓鈕（只有圖示），開著時實心 */
'body.v15m #v15depth{width:36px;height:36px;padding:0;justify-content:center;border-radius:50%}body.v15m #v15depth span,body.v15m #v15depth .sw{display:none}'+
'body.v15m.v15deep #v15depth{background:var(--ink);color:var(--pane);border-color:var(--ink)}'+
'@media (prefers-reduced-motion:reduce){#v15depth .sw::after{transition:none}}';document.head.appendChild(st);
  const b=document.createElement('button');b.id='v15depth';b.type='button';b.setAttribute('aria-label','深度模式');
  b.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l8 4-8 4-8-4z"/><path d="M4 11.5l8 4 8-4"/><path d="M4 15.5l8 4 8-4"/></svg><span>深度模式</span><i class="sw" aria-hidden="true"></i>';
  b.onclick=e=>{e.stopPropagation();V15.deep.toggle();};b.addEventListener('pointerdown',e=>e.stopPropagation());
  const add=()=>{document.body.appendChild(b);V15.deep.ui();place();};
  /* 位置：電腦排在點數圓圈（沒有就無語音模式開關）左邊 8px；手機右上已經有靜音和點數圓圈，改排在左上今日鈕右邊 8px。跟旁邊同高，不重疊 */
  const vis=e=>{if(!e)return null;const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return null;const r=e.getBoundingClientRect();return r.width>0?r:null;};
  function place(){if(!b.isConnected)return;const h=b.offsetHeight||36,G=id=>vis(document.getElementById(id));
    const L=document.body.classList.contains('v15m')&&G('agToday');if(L){b.style.right='auto';b.style.left=Math.round(L.right+8)+'px';b.style.top=Math.round(L.top+(L.height-h)/2)+'px';return;}
    const rs=[G('v15mute'),G('ntq')].filter(Boolean).sort((x,y)=>x.left-y.left),r=rs[0]||G('qTog');
    if(r){b.style.left='auto';b.style.right=Math.round(innerWidth-r.left+8)+'px';b.style.top=Math.round(r.top+(r.height-h)/2)+'px';}}
  if(document.body)add();else addEventListener('DOMContentLoaded',add);addEventListener('resize',()=>setTimeout(place,60));setInterval(place,500);})();
/* 12/15 教學路線：換科目或章節時，背景請 Sonnet 排一條 5～7 節的連貫路線（同一個貫穿例子；每節含定義、公式、例題）。
   只在催老師接著教、重連時當參考給老師，不會擋老師換主題或回答問題。v15_route=0 關 */
V15.plan=(topic,why)=>{if(!V15.beta||LSG('v15_route')==='0'||!ckey()||!topic)return;const dp=!!(V15.deep&&V15.deep.on);if(V15.route&&V15.route.topic===topic&&!!V15.route.deep===dp)return;
  const r={topic,secs:null,t:Date.now(),deep:dp};V15.route=r;log('程式','排教學路線：'+topic+(dp?'（深度）':''));
  const sys='你替一對一家教排一條教學路線。學生是初學者，老師用語音加動畫教。輸出 JSON：{"secs":["…"]}，'+(dp?'6～9 節，每節一行 60 字內，寫「這節要教的觀念＋為什麼需要它＋要完整推導或證明的式子＋一題基本例題和一題變化題＋一個常見錯誤」。學生選了深度模式，要學得透，推導不可省略。':'5～7 節，每節一行 40 字內，寫「這節要教的觀念＋要講的公式或算法＋一個例題」。')+'前後要接得起來（後一節用到前一節），盡量用同一個貫穿例子；新名詞先定義再使用；最後一節是綜合練習。一律繁體中文、台灣用語。只輸出 JSON。';
  Claude.call({system:sys,messages:[{role:'user',content:'主題：'+topic+(why?'\n學生剛才說：「'+String(why).slice(0,120)+'」':'')}],m:'claude-sonnet-5-5',effort:'low',max_tokens:dp?1400:800,timeout:40000,task:'v15route'}).then(x=>{
    if(V15.route!==r)return;const t=String(x&&x.text||'');const j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));
    if(Array.isArray(j.secs)&&j.secs.length){r.secs=j.secs.slice(0,dp?10:8).map(y=>conv(String(y)).slice(0,dp?80:60));log('程式','教學路線 '+r.secs.length+' 節（'+((Date.now()-r.t)/1000).toFixed(1)+' 秒）');}}).catch(e=>{log('程式','排路線失敗：'+String(e&&e.message||e).slice(0,30));});};
V15.routeNote=()=>{const r=V15.route;if(!r||!r.secs)return '';return '教學路線（只是參考，你自己判斷講到哪、要不要調整）：'+r.secs.map((x,i)=>(i+1)+'. '+x).join(' ')+'。';};
/* 文字卡：畫圖兩次都會重疊時的保底呈現。先請 Haiku 用很短的提示詞整理成條列（約 1～2 秒），失敗就直接用原場景裡的字 */
const CARDSYS='你把要講解的內容整理成一張乾淨的文字卡，輸出 Kinema 場景 JSON：{"title":…,"actors":[…],"steps":[…]}，只輸出 JSON，不要程式碼框。\n只能用這些演員（都不要給 at、座標、顏色以外的版面屬性）：\n- list：{"id","type":"list","items":["…"]} 條列重點，每條 22 字內，最多 5 條\n- cards：{"id","type":"cards","items":[{"title":"…","text":"…"}]} 名詞、例句、對話、比較，最多 4 張\n- formula：{"id","type":"formula","tex":"…"} 需要算式時才放，最多 2 條\n- text：{"id","type":"text","text":"…"} 一句結論\n演員 1～3 個。steps 每步 {"do":[{"show":"id"}]}，list 可用 {"set":"id","shown":k} 一條一條出現。title 14 字內。一律繁體中文、台灣用語；例句、對話照原文。絕對不要表情符號。JSON 字串裡的反斜線寫兩個。';
function cardWords(sp){const out=[];const add=v=>{if(Array.isArray(v))return v.forEach(add);if(v&&typeof v==='object')return add(v.title||v.text||v.label||'');v=String(v==null?'':v).trim();if(v.length>=2&&!out.includes(v))out.push(v.slice(0,40));};
  ((sp&&sp.actors)||[]).forEach(a=>{if(!a)return;if(a.type==='formula')return;add(a.text);add(a.items);if(a.label&&String(a.label).length>3)add(a.label);});return out.slice(0,6);}
async function textCard(job,failed){const words=cardWords(failed),fx=((failed&&failed.actors)||[]).filter(a=>a&&a.type==='formula'&&a.tex).slice(0,2);
  const ok=sp=>{try{if(!sp)return false;window.Kinema.stripEmoji(sp);sp.actors=(sp.actors||[]).filter(a=>a&&/^(list|cards|formula|text)$/.test(a.type));if(!sp.actors.length)return false;sp.actors.forEach(a=>{delete a.at;delete a.anchor;});if(!Array.isArray(sp.steps)||!sp.steps.length)sp.steps=sp.actors.map(a=>({do:[{show:a.id}]}));const bx=V15.box();return Kinema.validate(JSON.parse(JSON.stringify(sp)),{width:bx.w,height:bx.h}).ok;}catch(e){return false;}};
  try{const r=await Claude.call({system:CARDSYS,messages:[{role:'user',content:'要講解的內容：'+job.req+(words.length?'\n\n（原本畫面上的字，可參考：'+words.join('／')+'）':'')+V15.shapeNote()}],m:'claude-haiku-5-5',effort:'low',max_tokens:900,timeout:20000,task:'v15card'});
    const sp=(()=>{try{return window.Kinema.partialJSON(String(r&&r.text||''));}catch(e){return null;}})();if(ok(sp))return sp;}catch(e){console.warn('[v15] card',e);}
  const items=words.length?words:[String(job.req||'').slice(0,40)];const sp={title:String((failed&&failed.title)||'重點').slice(0,14),actors:[{id:'k',type:'list',items:items.slice(0,5)}].concat(fx.map((a,i)=>({id:'f'+i,type:'formula',tex:a.tex}))),steps:[{do:[{show:'k'}]}].concat(fx.map((a,i)=>({do:[{show:'f'+i}]})))};
  return ok(sp)?sp:null;}
V15.textCard=textCard;
/* 深度模式（測試版）：老師判斷學生要的是具體又大量的內容 → 先照常快速畫，同時跳出小卡問要不要多等一下換精細版。
   按「精細版」：Sonnet（中等思考）重寫一張，程式檢查＋把最後一格截圖給它自己看一遍再修一次，畫好放在新的一塊。不理它 15 秒自己收起來。 */
const fcss=document.createElement('style');fcss.textContent='#v15fine{position:fixed;left:50%;bottom:118px;transform:translate(-50%,12px);z-index:45;display:flex;align-items:center;gap:12px;max-width:min(560px,calc(100% - 24px));padding:12px 12px 12px 18px;border-radius:20px;background:var(--pane,#f4f2ee);color:var(--ink,#222);border:1px solid var(--line,rgba(0,0,0,.08));box-shadow:0 18px 50px rgba(0,0,0,.22);font:14px/1.5 var(--ui,"Noto Sans TC",sans-serif);opacity:0;transition:opacity .3s,transform .4s cubic-bezier(.2,.9,.25,1)}#v15fine.on{opacity:1;transform:translate(-50%,0)}#v15fine p{margin:0;flex:1}#v15fine small{display:block;color:var(--mut,#777);font-size:12px}#v15fine button{flex:none;height:40px;padding:0 16px;border-radius:20px;border:1px solid var(--line,rgba(0,0,0,.1));background:transparent;color:var(--ink);font:inherit;cursor:pointer}#v15fine button.go{background:var(--accent,#9c7a3c);color:var(--on-accent,#fff);border-color:transparent}body.v15m #v15fine{bottom:calc(var(--v15sb) + 92px)}body.v15m.v15land #v15fine{bottom:calc(var(--v15sb) + 14px);left:calc(50% - 50px)} body.v15m #v15fine{left:calc(var(--v15sl) + 12px)!important;right:calc(var(--v15sr) + 12px)!important;max-width:none!important;transform:translateY(12px)!important;flex-wrap:wrap;justify-content:flex-end;gap:10px 10px;padding:14px 14px 12px 18px!important} body.v15m #v15fine.on{transform:none!important} body.v15m.v15land #v15fine{right:calc(var(--v15sr) + 96px)!important;bottom:calc(var(--v15sb) + 12px)!important} body.v15m #v15fine p{flex:1 1 100%}#board .cvnowcap{display:none}';document.head.appendChild(fcss);
let fineCard=null;
function offerFine(job){if(!ckey())return;try{fineCard&&fineCard.remove();}catch(e){}const c=document.createElement('div');c.id='v15fine';c.setAttribute('role','dialog');
  c.innerHTML='<p>這張內容比較多，要多等約 30 秒換一張更精細、檢查過的版本嗎？<small>先給你快速版，精細版好了會接在下面</small></p><button type="button" class="no">不用</button><button type="button" class="go">精細版</button>';
  document.body.append(c);fineCard=c;requestAnimationFrame(()=>c.classList.add('on'));const close=()=>{c.classList.remove('on');setTimeout(()=>c.remove(),350);if(fineCard===c)fineCard=null;};const t=setTimeout(close,15000);
  c.querySelector('.no').onclick=()=>{clearTimeout(t);close();log('精細版','學生選快速版');};c.querySelector('.go').onclick=()=>{clearTimeout(t);close();fine15(job);};}
V15.offerFine=offerFine;
async function fine15(job){const t0=Date.now();V15.busy++;try{GT.status('精細版繪製中…');}catch(e){}log('精細版','開始');
  const user='要講解的內容（學生想要精確、完整的版本：仔細揣摩他要看到什麼，每個數值、位置、標籤都要對）：'+job.req+'\n\n有語音老師在講解，畫面上不放字幕：steps 裡不要寫 caption，只寫 do。'+V15.shapeNote();
  const img=V15.lastImg&&Date.now()-V15.lastImg.t<600000?V15.lastImg.data:'';const uc=img?[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:img}},{type:'text',text:'（上面是學生上傳的照片）\n'+user}]:user;
  const C=msgs=>Claude.call({system:drawSys15(job.req),messages:msgs,m:'claude-sonnet-5-5',effort:'medium',max_tokens:12000,timeout:150000,task:'v15deep'});
  try{let r=await C([{role:'user',content:uc}]);let text=String(r&&r.text||'');let spec=fullSpec(text);let err=spec?check(spec,true):'不是合法的 JSON 場景';
    if(err){r=await C([{role:'user',content:uc},{role:'assistant',content:text||'（空）'},{role:'user',content:'這份場景沒通過檢查：'+err+'\n照訊息修正，只輸出修正後的完整 JSON 物件。'}]);const t2=String(r&&r.text||''),s2=fullSpec(t2);if(s2&&!check(s2,false,true)){spec=s2;text=t2;}}
    if(!spec||check(spec,false,true))throw new Error('精細版沒畫成功');
    /* 自己看一遍：把演完的最後一格截圖給它檢查 */
    try{const bx=V15.box();let png=Kinema.toPNG(spec,{width:bx.w,height:bx.h,theme:'print',background:'#fff',scale:1});png=String(png||'');const b64=png.split(',')[1]||'';
      if(b64&&b64.length<4e6){const r2=await C([{role:'user',content:uc},{role:'assistant',content:text},{role:'user',content:[{type:'image',source:{type:'base64',media_type:'image/png',data:b64}},{type:'text',text:'上面是你的場景演完最後一格的實際畫面。逐項檢查：東西有沒有重疊或互相壓到、有沒有被畫面邊緣切掉、曲線和點是不是在座標軸上正確的位置、標籤有沒有放錯、內容跟要求符不符合。全部沒問題只回 OK；有問題就只輸出修正後的完整 JSON 物件。'}]}]);
        const t3=String(r2&&r2.text||'').trim();if(!/^OK\b/i.test(t3)){const s3=fullSpec(t3);if(s3&&!check(s3,false,true)){spec=s3;log('精細版','自我檢查後修正');}}else log('精細版','自我檢查 OK');}}catch(e){console.warn('[v15] fine look',e);}
    const st={g:null,p:null,n:0,err:''};if(!mount(st,spec))throw new Error(st.err||'精細版沒畫成功');try{st.p&&st.p.play();}catch(e){}
    log('精細版','完成 '+((Date.now()-t0)/1000).toFixed(1)+' 秒');try{GT.status('');}catch(e){}
  }catch(e){console.warn('[v15] fine',e);try{GT.status(String(e&&e.message||'精細版沒畫成功').slice(0,30),'err');setTimeout(()=>{try{GT.status('');}catch(x){}},5000);}catch(x){}}
  finally{V15.busy--;}}
V15.fine=fine15;

/* 4. 連線：取代電腦版的 connect（介面、麥克風、播放、插話都沿用電腦版） */
let spoke=0,turnShow=false,autoFired=false,lastU='',showT=0;
const AUTO_N=V15.beta?90:60;if(V15.beta&&V15.showGap==null)V15.showGap=40000;   /* 老師這一段講滿約 60 字（約三句）還沒叫畫圖 → 程式照他講的內容在背景補一張，不通知老師 */
V15.autoN=AUTO_N;
connect=function(){
  const key=store.get('key','');setupOK=false;noSync();
  ws=__evWS(new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key='+encodeURIComponent(key)));
  const my=ws;
  /* 測試版：擋掉「沒人問卻整段重講」。老師講完一段後，背景工具的回覆常讓模型再生出一輪，約三分之一是把剛才那段逐字重講（第 1 輪實測）。
     規則：上一段講完後他沒開口、程式也沒送字，就自己開始的新一輪 → 先把聲音收著，等逐字稿出來前幾個字；
     跟上一段開頭一樣就整輪丟掉，不一樣就馬上播（最多等 1.2 秒）。v15_rep_off=1 關掉 */
  /* 日常助理（agent/agent.js）：助理把結果交給老師用說的轉述（只在這條連線開著、已就緒時） */
  window.__agentSay=t=>{if(ws===my&&live&&my.readyState===1){try{my.send(JSON.stringify({realtimeInput:{text:t}}));return true;}catch(e){}}return false;};
  const RG={prev:'',hist:[],prompted:true,hold:null,on:V15.beta&&LSG('v15_rep_off')!=='1'};V15.rg=RG;
  /* 第 2 輪：重講不一定從同一個字開始（「沒問題，我直接重畫…」→「對不起，我馬上…」），改成和前三段比對兩字詞重疊 */
  const big2=t=>{const o=new Set();for(let i=0;i+1<t.length;i++)o.add(t.slice(i,i+2));return o;};
  const simPrev=a=>{const A=big2(a.slice(0,18));if(!A.size)return 0;let best=0;RG.hist.forEach(h=>{const B=big2(h);let k=0;A.forEach(x=>{if(B.has(x))k++;});best=Math.max(best,k/A.size);});return best;};
  /* 第 2 輪：同一批（同一輪）老師呼叫的工具，回覆合併成一則送出。分開送時每則回覆都會讓老師多講一輪（實測：topic＋show 兩則 → 講完又多講 1～2 輪，常是重講）。v15_batch=0 關 */
  const PR={list:[],t:0};const flushR=()=>{clearTimeout(PR.t);if(!PR.list.length)return;const l=PR.list;PR.list=[];if(ws===my)try{ws.send(JSON.stringify({toolResponse:{functionResponses:l}}));}catch(e){}};
  {const s0=my.send.bind(my);my.send=d=>{if(typeof d==='string'&&(d.indexOf('"clientContent"')>=0||d.indexOf('"realtimeInput":{"text"')>=0)){RG.prompted=true;try{const o=JSON.parse(d);const x=o.realtimeInput&&o.realtimeInput.text;if(x&&!/^（系統/.test(x)){V15.stu={t:Date.now(),x:conv(x),typed:1};V15.onStu&&V15.onStu();}}catch(e){}}return s0(d);};}
  const nrm=t=>String(t||'').replace(/[\s，。、！？,.!?「」『』：:；;（）()$]/g,'');
  const rgRelease=()=>{const h=RG.hold;if(!h||h.done)return;h.done=true;clearTimeout(h.t);h.q.forEach(([d,r])=>play(d,r));h.q=[];};
  ws.onopen=()=>{const gc={responseModalities:['AUDIO']};const v=store.get('voice','');if(v)gc.speechConfig={voiceConfig:{prebuiltVoiceConfig:{voiceName:v}}};
    const gmUsed=GM();const setup={model:'models/'+gmUsed,generationConfig:gc,systemInstruction:{parts:[{text:sys15()+(window.__quiet&&__quiet.on?__quiet.sys():'')+(window.__agent?__agent.sys():'')}]},tools:[{functionDeclarations:tools15().concat(window.__agent?__agent.tools():[])}],inputAudioTranscription:{},outputAudioTranscription:{},
      contextWindowCompression:LSG('v15_cwc_off')?{slidingWindow:{}}:{triggerTokens:'8000',slidingWindow:{targetTokens:'4000'}},sessionResumption:handle?{handle}:{}};
    if(!noVad)setup.realtimeInputConfig={automaticActivityDetection:{prefixPaddingMs:300,silenceDurationMs:+store.get('wait','1100'),startOfSpeechSensitivity:LSG('v15_vadhi')?'START_SENSITIVITY_HIGH':'START_SENSITIVITY_LOW',endOfSpeechSensitivity:'END_SENSITIVITY_LOW'}};
    my.gm=gmUsed;V15.setup=setup;ws.send(JSON.stringify({setup}));};
  ws.onmessage=async ev=>{if(ws!==my)return;const t=typeof ev.data==='string'?ev.data:await ev.data.text();let m;try{m=JSON.parse(t);}catch(e){return;}
    if(m.setupComplete){try{window.__commAudio&&__commAudio(true);}catch(e){}try{GT.ready();}catch(e){}live=true;setupOK=true;retries=0;document.body.classList.add('live');hint('直接說話，問什麼都可以');if(pending){const p=pending;pending=null;setTimeout(()=>sendText(p),200);}setTimeout(()=>{try{flushOut();}catch(e){}},350);
        /* 第 9 輪：1011 斷線後接回是全新的對話（session not found），老師忘了在教什麼，跑去出物理題 → 不是第一次連上、又沒有接續代碼時，補一句目前上課的脈絡 */
        try{let hd='';try{hd=handle;}catch(e){}if(V15.beta&&V15.conns++>0&&!hd&&V15.subj){const cv=(V15.cov||[]).slice(-6).join('、'),lt=(V15.cont&&V15.cont.lastT)||'';setTimeout(()=>{try{ws.send(JSON.stringify({realtimeInput:{text:'（系統：連線剛重新接上，這是同一堂課。目前主題：'+(V15.tpName||V15.subj)+'。'+(cv?'已經講過：'+cv+'。':'')+(lt?'你最後說到：「'+lt+'」。':'')+V15.routeNote()+'不要重新打招呼，從這裡接著教。）'}}));log('程式','重連後補上課脈絡');}catch(e){}},700);}}catch(e){}
        return;}
    if(m.sessionResumptionUpdate&&m.sessionResumptionUpdate.resumable&&m.sessionResumptionUpdate.newHandle)handle=m.sessionResumptionUpdate.newHandle;
    if(m.usageMetadata){try{Usage.add(m.usageMetadata);}catch(e){}}
    if(m.goAway){reconnect();return;}
    if(m.toolCall&&m.toolCall.functionCalls){V15.toolT=Date.now();Player.end();const fcs=m.toolCall.functionCalls.slice().sort((x,y)=>(y.name==='topic')-(x.name==='topic'));const resp=await Promise.all(fcs.map(async fc=>{const a=fc.args||{};try{Ev.add('工具',fc.name);}catch(e){}
        if(window.__agent&&__agent.has(fc.name))return __agent.call(fc,a);
        if(fc.name==='depth'){const on=!(a.on===false||a.on==='false');V15.deep.set(on,'teacher');return {id:fc.id,name:fc.name,response:{result:on?'深度模式已打開。從現在起這樣教：'+V15.deep.rules()+'不用宣布，接著教。':'已回到一般模式：簡短、先直覺，他追問才展開。不用宣布，接著教。'}};}
        if(fc.name==='push_question'){let x=a;try{x=S2T.deep(a);}catch(e){}
          /* 第 6 輪：沒人要練習，老師被催之後自己出題、6 秒後又自己講答案 → 只在他最近 3 分鐘說過要練習／出題時才出 */
          if(V15.beta&&LSG('v15_qgate')!=='0'){const u=V15.stu||{};if(!(Date.now()-(u.t||0)<180000&&/練習|出題|考我|考考|問我一題|題目|測驗|小考|來一題|出一題|試一題|做一題|quiz/i.test(u.x||''))&&!(Date.now()-(V15.askPracT||0)<180000)){log('程式','擋掉出題：學生沒有要練習');return {id:fc.id,name:fc.name,response:{result:'not_sent',note:'題目沒有出：平板和畫面上都沒有這題。不要提到這題，也不要叫他做，接著教。'}};}}try{if(V15.cont){V15.cont.asked=true;V15.cont.arm=0;V15.cont.task=Date.now();}}catch(e){}
          /* 測試版：背景送題、立刻安靜回覆（等送題結果回來再回覆，老師會把剛才那句重講一次） */
          if(V15.beta){/* 第 2 輪：送題失敗時老師還說「已經送到平板」→ 失敗就告訴老師改用說的出題 */
            const bad=r=>{r=String(r||'');log('出題',r.slice(0,40));if(/失敗|還沒設定|沒有題目|error/i.test(r)&&ws===my&&live)try{ws.send(JSON.stringify({realtimeInput:{text:'（系統：剛才的題目沒有送到他的平板（'+r.slice(0,30)+'）。不要說已經送出；直接用說的把題目念給他，再呼叫 show 把題目畫在畫面上。）'}}));}catch(e){}};
            Promise.resolve().then(()=>Tablet.push(x)).then(bad).catch(e=>bad('送出失敗：'+(e&&e.message||e)));return {id:fc.id,name:fc.name,response:{result:'題目已在背景送出。',scheduling:'SILENT'}};}
          let r;try{r=await Tablet.push(x);}catch(e){r='送出失敗：'+(e&&e.message||e);}return {id:fc.id,name:fc.name,response:{result:String(r)}};}
        /* 左側標籤頁：老師換科目時在背景建立或切換（同一批先做，避免把剛開始畫的圖清掉） */
        if(fc.name==='topic'){try{const sj=String(a.subject||'').trim();
          /* 第 8 輪：英文講到一半被催，老師自己換成物理（學生根本沒提）→ 學生上次換主題後都沒開口，就不准換科目 */
          if(V15.beta&&sj&&V15.subj&&sj!==V15.subj&&!V15.stuSince&&LSG('v15_topicgate')!=='0'){log('程式','擋掉換科目：學生沒有要換（留在 '+V15.subj+'）');return {id:fc.id,name:fc.name,response:{result:'rejected',note:'學生沒有說要換科目，繼續教'+V15.subj+'。'}};}
          if(sj&&sj!==V15.subj){V15.stuSince=false;V15.n++;V15.packs=[];}if(V15.beta&&sj&&V15.subj&&sj!==V15.subj)V15.lastImg=null;if(sj&&sj!==V15.subj)V15.cov=[];if(sj)V15.subj=sj;try{const tn=conv(String(a.title||a.topic||a.name||'').trim());V15.tpName=[sj,tn].filter(Boolean).join('：');}catch(e){}if(sj)topicTool(a);try{V15.plan(V15.tpName||sj,(V15.stu||{}).x);}catch(e){}}catch(e){console.warn('[v15] topic',e);}return {id:fc.id,name:fc.name,response:LSG('v15_nb_off')?{result:'ok'}:{result:'ok',scheduling:'SILENT'}};}
        if(fc.name!=='show')return {id:fc.id,name:fc.name,response:{result:'error: 沒有這個工具'}};
        const req=conv(a.request).slice(0,400);if(!req)return {id:fc.id,name:fc.name,response:{result:'error: request 是空的'}};
        if(!ckey())return {id:fc.id,name:fc.name,response:{result:'這台裝置還沒設定動畫功能，這次沒有動畫。直接用說的講清楚，不要提到動畫。'}};
        if(V15.lastReq===req&&Date.now()-showT<8000)return {id:fc.id,name:fc.name,response:{result:'ok',scheduling:'SILENT'}};
        /* 第 5 輪：老師 5 秒內連發 7 次 show（同一個改圖要求）→ 2.5 秒內的第二次以後不畫 */
        if(V15.beta&&Date.now()-showT<2500&&!(((V15.stu||{}).t||0)>showT)){log('畫圖','略過：太快又叫一次畫圖');return {id:fc.id,name:fc.name,response:{result:'ok',scheduling:'SILENT'}};}
        if(V15.beta&&RG.on&&((RG.hold&&RG.hold.drop)||(!RG.prompted&&Date.now()-showT<25000&&V15.reqSim(req,V15.lastReq)>=0.5))){log('畫圖','略過：沒人問就再畫一次');return {id:fc.id,name:fc.name,response:{result:'ok',scheduling:'SILENT'}};}V15.lastReq=req;try{(V15.cov=V15.cov||[]).push(String(req).replace(/[。，,].*$/,'').slice(0,16));if(V15.cov.length>12)V15.cov.shift();}catch(e){}drewThisTurn=true;turnShow=true;showT=Date.now();draw15({req,edit:a.edit===true||a.edit==='true'});if(V15.beta&&(a.deep===true||a.deep==='true')&&!(a.edit===true||a.edit==='true'))offerFine({req});
        if(!LSG('v15_nb_off')){const n0=spoke,t0=Date.now();setTimeout(()=>{/* 第 2 輪：被擋住或還在收的聲音也算有出聲（原本只數播出的片段，擋重講時會誤判沒出聲而多送一句，打斷老師） */if(ws===my&&live&&spoke===n0&&!((V15.outT||0)>t0)&&!(RG.hold)&&!document.body.classList.contains('ai'))try{ws.send(JSON.stringify({realtimeInput:{text:'（系統：動畫已經在播放了。現在直接回答學生剛才的問題。）'}}));}catch(e){}},5000);
          return {id:fc.id,name:fc.name,response:{result:'ok',scheduling:'SILENT'}};}
        return {id:fc.id,name:fc.name,response:{result:'動畫製作中，幾秒後會自己出現。從你剛才停下的地方接著講，已經講過的話不要再講一遍，也不要說已經畫好。'}};}));
      if(ws!==my)return;
      /* 實驗（v15_defer=1）：背景工具的回覆等老師這段講完（turnComplete）才送。回覆在老師講話中途送到時，老師講完常會再生出一輪（常是整段重講） */
      if(V15.beta&&LSG('v15_defer')==='1'&&resp.every(r=>r.response&&r.response.scheduling==='SILENT')){const job={resp,sp:spoke,sent:false};const go=()=>{if(job.sent)return;job.sent=true;if(V15.defer===job)V15.defer=null;if(ws===my)try{ws.send(JSON.stringify({toolResponse:{functionResponses:resp}}));log('程式','工具回覆延後送出');}catch(e){}};
        if(V15.defer)V15.defer.go();job.go=go;V15.defer=job;setTimeout(go,9000);return;}
      if(V15.beta&&LSG('v15_batch')!=='0'){PR.list.push(...resp);clearTimeout(PR.t);PR.t=setTimeout(flushR,400);return;}
      ws.send(JSON.stringify({toolResponse:{functionResponses:resp}}));return;}
    const sc=m.serverContent;if(!sc)return;try{GT.content(sc);}catch(e){}
    if(sc.interrupted){try{Ev.add('打斷',String(capU||'').slice(-30));}catch(e){}stopPlay();}
    if(sc.modelTurn||sc.outputTranscription)V15.outT=Date.now();
    if(sc.modelTurn&&sc.modelTurn.parts)for(const p of sc.modelTurn.parts){if(p.inlineData&&p.inlineData.data){const r=+((p.inlineData.mimeType||'').match(/rate=(\d+)/)||[0,24000])[1];
      if(RG.on&&!RG.hold&&!RG.prompted&&RG.prev&&!capMr){RG.hold={q:[],done:false,drop:false};RG.hold.t=setTimeout(rgRelease,1200);}
      if(RG.hold&&RG.hold.drop)continue;if(RG.hold&&!RG.hold.done){RG.hold.q.push([p.inlineData.data,r]);continue;}
      spoke++;play(p.inlineData.data,r);}}
    if(sc.generationComplete||sc.turnComplete)Player.end();
    if(sc.turnComplete&&PR.list.length)flushR();
    if(sc.turnComplete&&V15.defer&&spoke>V15.defer.sp)V15.defer.go();
    if(sc.inputTranscription&&sc.inputTranscription.text){RG.prompted=true;capU+=sc.inputTranscription.text;lastU=conv(capU);V15.stu={t:Date.now(),x:lastU};try{V15.onStu&&V15.onStu();}catch(e){}$('cap').textContent='你：'+capU;}
    if(sc.outputTranscription&&sc.outputTranscription.text){capMr+=sc.outputTranscription.text;capM=conv(capMr);try{V15.muted&&V15.mcap&&V15.mcap(capM);}catch(e){}
      if(RG.hold&&!RG.hold.done){const a=nrm(capM),b=nrm(RG.prev);if(a.length>=8){if(b.indexOf(a.slice(0,Math.min(a.length,10)))>=0||simPrev(a)>=0.6){RG.hold.done=true;RG.hold.drop=true;clearTimeout(RG.hold.t);RG.hold.q=[];RG.drops=(RG.drops||0)+1;log('程式','擋掉重講：'+a.slice(0,16));}else rgRelease();}}$('cap').textContent='老師：'+Array.from(capM).slice(-80).join('');
      if(!turnShow&&!autoFired&&V15.busy===0&&Date.now()-showT>(V15.showGap??25000)&&ckey()&&LSG('v15_auto')!=='0'&&Array.from(capM.replace(/\s/g,'')).length>=AUTO_N){autoFired=true;V15.autos=(V15.autos||0)+1;log('程式','老師講了一段沒畫圖→自動補一張');
        draw15({req:(lastU?'學生剛才說：「'+lastU.slice(-80)+'」\n':'')+'老師正在講解：「'+capM.slice(-260)+'」\n畫一張配合這段講解、一眼看懂的圖或動畫（沿用畫面上已有的例子和名稱）。',edit:false,auto:1});}
      else if(!turnShow&&!autoFired&&V15.busy===0&&ckey()&&LSG('v15_auto')!=='0'&&(V15.autos2||0)<6){const since=Date.now()-Math.max(showT,V15.drawDoneT||0);let why='';
        /* 12/15 補畫檢查（不問模型、不通知老師）：老師說「看畫面」卻 10 秒沒有新圖；或講了 50 字以上、20 秒沒新圖、講的內容跟畫面上的字完全對不上 */
        if(since>10000&&/(看|瞧)(一下|看)?(畫面|圖|這張|這裡|左邊|右邊|上面|下面|這條|這個圖)|如圖|圖上|圖中|畫面上|這條(曲線|線)/.test(capM.slice(-24)))why='老師說看畫面但最近沒有新圖';
        else if(since>20000&&Array.from(capM.replace(/\s/g,'')).length>=50){const g=lastKin();const tx=g&&g.__kspec?(JSON.stringify(g.__kspec).match(/[一-鿿]+/g)||[]).join(''):'';if(!g)why='畫面上沒有圖';else if(V15.reqSim(capM.slice(-80),tx)<0.06)why='講的內容跟畫面對不上';}
        if(why){autoFired=true;V15.autos2=(V15.autos2||0)+1;log('程式',why+'→自動補一張');
          draw15({req:(lastU?'學生剛才說：「'+lastU.slice(-80)+'」\n':'')+'老師正在講解：「'+capM.slice(-260)+'」\n畫一張配合這段講解、一眼看懂的圖或動畫（沿用畫面上已有的例子和名稱）。',edit:false,auto:1});}}}
    if(sc.interrupted)drewThisTurn=false;
    if(sc.turnComplete||sc.interrupted){if(RG.hold){const dr=RG.hold.drop;if(!RG.hold.done)rgRelease();RG.hold=null;if(dr){capU='';capM='';capMr='';turnShow=false;return;}}if(capM.trim()){RG.prev=capM;RG.hist.push(nrm(capM));if(RG.hist.length>3)RG.hist.shift();RG.prompted=false;}try{V15.onTurn&&V15.onTurn(capM,sc);}catch(e){}
      turnShow=false;if(sc.interrupted)autoFired=false;try{Ev.turn(capU,capM,sc);}catch(e){}try{window.__quiet&&__quiet.turn(capM,capU,sc);}catch(e){}try{pushHist();}catch(e){}if(capM.trim())autoFired=false;capU='';capM='';capMr='';}
  };
  ws.onclose=ev=>{if(ws!==my)return;live=false;ws=null;const why=ev.reason||'',keyBad=/API key|key not valid|permission/i.test(why),quota=/quota|exhaust|rate/i.test(why);
    if(wantLive&&!setupOK&&ev.code!==1000&&!keyBad&&!quota){
      if(!LSG('v15_nb_off')){LSS('v15_nb_off','1');console.warn('[v15] 背景工具被拒，改回一般工具',ev.code,why);setTimeout(connect,300);return;}
      if(!LSG('v15_cwc_off')&&/compress|window|trigger|token/i.test(why)){LSS('v15_cwc_off','1');setTimeout(connect,300);return;}
      if(!noVad&&/realtime|activity|silence|sensitivity/i.test(why)){noVad=true;store.set('novad','1');setTimeout(connect,300);return;}
      if(my.gm==='gemini-4-live'){store.set('gm_fb','gemini-3.8-live');hint('4 代連不上，改用 3.8…');setTimeout(connect,300);return;}}
    if(wantLive&&/session not found|expired|resum/i.test(why))handle=null;
    if(wantLive&&ev.code!==1000&&retries<3&&!keyBad&&!quota){retries++;hint('重新連線中…');try{Ev.add('連線','意外中斷（'+ev.code+'），自動接回');}catch(e){}setTimeout(connect,800);return;}
    if(wantLive)hint(ev.code===1000?'已結束':keyBad?'Gemini 金鑰無效':quota?'Gemini 額度用完了，晚點再試':'連線中斷：'+(why||ev.code)+'（按語音鍵重試）');stopAll();};
};

/* 4a. 沒問問題就接著教（測試版，第 2 輪）：Gemini 講完一段就停，要有人開口才會再講。Richard 的規則：老師只有在問他問題時才停下來等，否則一直往下教。
   老師這段講完、最後一句不是在問他 → 等聲音播完、他也沒出聲 4 秒，送一句「接著往下講」。他開口就重算；他說「停／等一下／讓我想」就不催，直到他再開口。
   連續催 6 次都沒回應就停（他可能離開了）。v15_cont=0 關 */
if(V15.beta&&LSG('v15_cont')!=='0')try{const C={arm:0,n:0,hold:false,busyT:0,micT:0};V15.cont=C;
  /* 第 3 輪：「你先算算看，算出來再告訴我喔」這種叫他做事的句子也算在等他（原本只看句尾，被當成沒問問題而催老師，老師就把答案講掉） */
  const Q=/[？?]|嗎|呢[。！!～~…]*$|對不對|好不好|是不是|對吧|試試看|算算看|想想看|寫寫看|做做看|你算|你試|你想|你說說|你動手|告訴我|跟我說|你覺得|你認為|你知道|猜猜|你來|換你|請你|你先|慢慢想|慢慢算|等你|我等|不吵你|再傳|傳給我|按紙飛機|你回答|答案是多少|^請|[，。]請|練習看看|拍給我|寫好|寫完|做完/;
  /* 第 6 輪：「我們就從受力開始，算出正向力吧」是老師自己的計畫，被「算出」當成在叫他算 → 老師停住 47 秒沒人催。叫他做事的動詞要有「你／請／試著／換你」或在句首才算 */
  const IMP=/(你|請|試著|換你|自己)[^。！？!?，,]{0,4}(算出(?!來)|寫出|填入|選出|翻譯成|改成[^。]{0,8}句|算一下|寫下|畫出)|^(請)?(算出(?!來)|寫出|填入|選出|翻譯|算一下|寫下)/;
  const asks=C.asks=x=>Q.test(x)||x.split(/(?<=[。！？!?\n])/).some(y=>IMP.test(y.trim()));
  const STOP=/^(停|暫停|先停|停一下|等一下|等等|安靜|閉嘴|好了)[。！!，,]*$|讓我想|我想一下|我先想|我先算|我自己算|我自己想|先不要講|先別講|不要再講|先暫停/;
  V15.onTurn=(m,sc)=>{if(!sc)return;const t=String(m||'').trim();
    /* 被打斷（常是雜音、旁人講話）而老師沒有再開口：也要能接回去，等久一點 */
    if(sc.interrupted&&!sc.turnComplete){if(!C.asked&&!C.hold){C.arm=Date.now();C.kind='intr';}return;}
    if(!sc.turnComplete||!t)return;const ss=t.split(/(?<=[。！？!?\n])/).map(x=>x.trim()).filter(Boolean),last2=ss.slice(-2).join('');
    C.lastT=last2.slice(-60);
    /* 第 8 輪：老師每講幾句就問「要練習一題還是換主題？」「接下來看看摩擦力吧？」然後一直等（停 100 秒）→ 這類提議不算在等他，照常往下教 */
    const lastS=(ss.slice(-1)[0]||'').replace(/\s/g,'');
    const offer=(/(練習一題|做個?(小)?練習|換個?主題|下一?個主題|往下|繼續|休息一下|接下來(看看|講|來)|我們來)[^。？?]{0,12}[吧呢嗎][？?]?$/.test(lastS)&&!/你覺得|為什麼|多少|哪一|是什麼|怎麼/.test(lastS))||(/要不要|還是/.test(lastS)&&/練習|換.{0,2}主題|下一?個主題|繼續|休息/.test(lastS)&&!/你覺得|為什麼|多少|哪一|是什麼|怎麼/.test(lastS));
    if(offer){C.asked=false;if(C.hold)return;C.arm=Date.now();C.kind=C.task?'task':'offer';return;}
    if(asks(last2)){C.askT=Date.now();C.arm=0;C.asked=true;if(/算算看|試試看|做做看|寫寫看|你算|你試|你寫|拍給我|寫好|寫完|作答|告訴我答案|答案告訴我|算出(?!來)/.test(last2))C.task=Date.now();return;}C.asked=false;if(C.hold)return;C.arm=Date.now();C.kind=C.task?'task':'go';};
  V15.onStu=()=>{const x=String((V15.stu||{}).x||'').trim();C.n=0;C.task=0;V15.stuSince=true;C.askT=0;if(/練習|出題|考我|考考|問我一題|題目|測驗|小考|來一題|出一題|試一題|做一題|quiz/i.test(x))V15.askPracT=Date.now();C.hold=STOP.test(x.replace(/\s/g,''));
    /* 他開口之後老師一直沒回（多半是雜音或自言自語被聽到）：等 8 秒再請老師接回原本的內容 */
    if(!C.hold&&!C.asked){C.arm=Date.now();C.kind='stu';}else C.arm=0;};
  const sb=setBars;setBars=function(pk){try{if(+pk>0.06)C.micT=Date.now();}catch(e){}return sb.apply(this,arguments);};
  setInterval(()=>{try{const now=Date.now();if((typeof aiOn!=='undefined'&&aiOn)||Player.busy()){C.busyT=now;return;}
    /* 第 8 輪：問了問題他一直沒回（30 秒），整堂課就停住 → 只提醒一次：簡短再問或給提示；剛才只是提議下一步就直接講 */
    /* 第 9 輪：「想練習一題算算看，還是換主題呢？」同時被當成問題又當成做題，兩邊都不提醒 → 停 124 秒。做題中等 50 秒、一般問題 30 秒，都只提醒一次 */
    if(C.asked&&C.askT&&!C.hold&&live&&ws&&ws.readyState===1&&!(window.__quiet&&__quiet.paused)&&now-Math.max(C.askT,C.busyT,C.micT,(V15.stu||{}).t||0)>(C.task?50000:30000)){const tk=C.task;C.askT=0;C.task=0;C.lastNudge=now;log('程式','問了問題沒回答，提醒老師一次');ws.send(JSON.stringify({realtimeInput:{text:tk?'（系統：他在做題，快一分鐘沒開口。用一句話問他需不需要提示；不要公布答案、不要換科目。）':'（系統：他大約 30 秒沒有回答。剛才是問他問題，就用一句話換個方式再問或給一個小提示；剛才只是提議下一步，就直接開始講。不要換科目。）'}}));return;}
    /* 第 9 輪：老師講完那輪沒有收尾訊號（Gemini 過載前常見），催促沒被啟動，停 83 秒 → 40 秒內老師、學生都沒動靜，也沒在等他，就當成講完了 */
    if(!C.arm&&!C.asked&&!C.hold&&!C.task&&C.n<6&&now-Math.max(V15.outT||0,V15.toolT||0,(V15.stu||{}).t||0,C.lastNudge||0,C.busyT)>40000&&(V15.outT||0)>0){C.arm=now-5000;C.kind='go';}

    if(!C.arm||!live||!ws||ws.readyState!==1||(window.__quiet&&__quiet.paused))return;
    /* 第 8 輪：開場第一段講完後停 66 秒沒催（麥克風底噪或回音一直讓「他在出聲」重新計時）→ 等超過 20 秒且老師 8 秒沒出聲，就不再看麥克風 */
    const stale=now-C.arm>20000&&now-(V15.outT||0)>8000;
    if(now-Math.max(C.arm,stale?0:C.busyT,stale?0:C.micT,(V15.stu||{}).t||0)<(C.kind==='go'?3000:C.kind==='task'?45000:C.kind==='offer'?10000:8000))return;let kind=C.kind;if(kind==='offer')kind='go';C.arm=0;
    if(kind==='stu'&&Math.max(V15.outT||0,V15.toolT||0)>((V15.stu||{}).t||0))return;
    if(C.n>=6){log('程式','催了 6 次都沒回應，停下來等');return;}C.n++;C.lastNudge=now;setTimeout(()=>{if(!C.arm&&!C.asked&&!C.hold&&Date.now()-Math.max(V15.outT||0,V15.toolT||0)>14000){C.arm=Date.now();C.kind='go';}},15000);log('程式','沒問問題，請老師接著教（第 '+C.n+' 次）');
    /* 第 6 輪：催促時老師跳到不相干的科目（計概講到一半去講加速度）→ 附上目前主題和剛講到的那句，錨住脈絡；他還在做題就不往下教 */
    /* 第 7 輪：被催時重講已講過的（無窮迴圈講兩次）、每講 3–5 句就問「要練習還是下個主題」→ 附上本主題已畫過的清單，問練習只在整個主題講完時 */
    const cov=(V15.cov||[]).slice(-8).join('、');
    const tp=V15.tpName||V15.subj||'',at=(tp?'目前主題：'+tp+'。':'')+(C.lastT?'你剛講到：「'+C.lastT+'」。':'');
    if(kind==='task'){C.task=0;ws.send(JSON.stringify({realtimeInput:{text:'（系統：學生還在做剛才那題，沒有開口。不要往下教新內容，也不要公布答案；用一句話問他需不需要提示。'+at+'）'}}));return;}
    ws.send(JSON.stringify({realtimeInput:{text:kind==='go'?'（系統：學生在聽，沒有開口。'+at+'接著講這個主題下一個還沒講過的重點（三到五句，'+(Date.now()-(V15.drawDoneT||0)<25000?'畫面上那張圖剛畫好、他還在看：這次不要畫新圖，先就著那張講':'需要就畫圖')+'）；不要重講剛才的內容，也不要問他要不要繼續、要不要練習。'+(cov?'已經講過、畫過：'+cov+'（不要再講）。':'')+V15.boardNote()+V15.routeNote()+(V15.deep&&V15.deep.on?'（深度模式：下一小步可以是推導的下一步、例題的下一步或變化題；推導到關鍵處先問他下一步。）':'')+'整個主題的定義、公式、例題都講完了，才用一兩句小結，問他要練習一題還是換主題。）':((V15.stu||{}).typed?'（系統：他剛才打字說：「'+String((V15.stu||{}).x||'').slice(0,60)+'」，請回應他。）':'（系統：剛才聽到的聲音可能不是在跟你說話。他有問問題就回答；沒有就從剛才停下的地方接著教，不要重講。）')}}));}catch(e){}},500);
}catch(e){console.warn('[v15] cont',e);}
/* 4b. 插話判斷（測試版）：老師講話時麥克風突然變大聲，原本就直接打開麥克風 → 喇叭回音或環境聲也會打斷老師，老師再把那句重講。
   改成和手機版一樣：先把老師音量壓低（原本就會壓），再看 0.2 秒——麥克風跟著變小＝是回音，不打斷，並記住這個音量當門檻；仍然大聲＝真的在說話，才送出。 */
if(V15.beta&&!LSG('v15_gate_old'))try{const f0=Gate.feed.bind(Gate);const G={spkT:0,hot:0,ring:[],chk:null,open:0,eco:0};
  const rms=a=>{let q=0;for(let i=0;i<a.length;i++)q+=a[i]*a[i];return Math.sqrt(q/Math.max(1,a.length));};
  const base=()=>{try{return +store.get('bargein','0.035')||0.035;}catch(e){return 0.035;}};
  Gate.feed=function(acc,raw,ms){const now=performance.now(),r=rms(raw),d=ms||100;const spk=V15.__spk!=null?V15.__spk:((typeof aiOn!=='undefined'&&aiOn)||Player.busy());
    /* 第 4 輪：老師被打斷或剛講完的那一瞬間，喇叭的尾音還在麥克風裡，被當成學生說的話（「收到你的卡諾圖題目了…」）→ 停播後 0.45 秒內照樣當回音擋掉（他正在插話時不擋） */
    if(spk)G.lastSpk=now;else if(G.lastSpk&&now-G.lastSpk<450&&!(now<G.open)){return true;}
    if(!spk){G.spkT=0;G.chk=null;G.hot=0;G.ring=[];G.open=0;G.eco*=0.98;return f0(acc,raw,ms);}
    G.ring.push(acc.slice());if(G.ring.length>5)G.ring.shift();if(!G.spkT)G.spkT=now;
    const thr=Math.max(base(),G.eco);
    if(now-G.spkT<450){G.eco=Math.min(0.5,Math.max(G.eco*0.9,r*1.6));return true;}
    if(now<G.open){if(r>thr*0.7)G.open=now+900;return false;}
    if(G.chk){const c=G.chk;c.ring.push(acc.slice());c.n++;if(c.n>=3){c.sum+=r;c.mx=Math.max(c.mx||0,r);}if(c.n<5)return true;G.chk=null;const avg=c.sum/3;
      /* 第 2 輪：原本看 0.2 秒平均，學生講話字和字之間的空檔會被當成「跟著變小」→ 真的插話被當回音丟掉。改看 0.3 秒內的最大值和平均都要明顯變小才算回音，而且回音門檻不要一下拉太高 */
      if(c.mx<c.r0*0.45&&avg<c.r0*0.35){try{window.__duck(false);}catch(e){}G.eco=Math.min(0.3,Math.max(G.eco,c.r0*0.9));try{Ev.add('插話','回音，不打斷 '+c.r0.toFixed(3)+'→'+avg.toFixed(3));}catch(e){}return true;}
      G.open=now+1200;Gate.pre=c.ring.slice(0,-1);try{Ev.add('麥克風開啟','你在說話 '+c.r0.toFixed(3)+'→'+avg.toFixed(3));}catch(e){}return false;}
    if(r>thr){G.hot+=d;if(G.hot>=200){G.hot=0;try{window.__duck(true);}catch(e){}G.chk={r0:r,n:0,sum:0,ring:G.ring.slice(0)};G.ring=[];}return true;}
    G.hot=Math.max(0,G.hot-d*0.5);G.eco=Math.min(0.5,Math.max(G.eco*0.985,r*1.5));return true;};
  V15.gate=Gate.feed;V15.gateState=G;}catch(e){console.warn('[v15] gate',e);}
/* 5. 整個螢幕外框的光：連上線＝淡金色細框；你在講話＝金色光暈，跟著你的音量變亮；老師講話＝米紅色光暈呼吸。顏色跟著主題風格（--v15gy／--v15gt）。
      取代電腦版原本那條很細、幾乎看不出來的框。App 外殼會用 __pkInsets 告訴網頁螢幕圓角，光暈跟著圓角走。
      效能：三層光暈的陰影都是固定的（只畫一次），之後只改 opacity，交給 GPU 合成，不會每一格重畫整個螢幕。 */
(()=>{const st=document.createElement('style');st.textContent=
'#glow{display:none!important}'+
/* 動畫配色（12/14 23:12 他定）：深色降低飽和度、柔和不刺眼；淺色多彩但優雅（不螢光） */
'body[data-theme=ntd] #stage,body[data-theme=ntd] #v15ov{--c-blue:#72b4cc;--c-yellow:#e3cc86;--c-green:#93bd84;--c-red:#e0857b;--c-teal:#7cc3b0;--c-gold:#dcae78;--c-purple:#ab95c8;--c-grey:#9aa1ad}'+
/* 新預設風格：舊介面裡還寫死 Noto Sans TC 的元件（安靜模式開關、回答列、對話框…）改用系統字體；安靜模式開關改成新樣式：細灰框、開關圓鈕白色，開啟＝淺色黑軌／深色金軌，不再整圈變色 */
':is(body[data-theme=ntl],body[data-theme=ntd]) :is(#qTog,#qPanel,#qMini,#qHead button,#qIn,#qOpts button,#qSend,#cvBar,#cvBar button,#cvMsg button,#cvPanel,#cvPanel header button,#cvTip,#cvTip b,#fineAsk,#gst,#gst button,#upPill,.cvi,.pop,#settings .row button,#settings input,#settings select,#pwaToast,#catDel,#catToast,#rail .del,#board .cvcap){font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,\"Noto Sans TC\",\"PingFang TC\",\"Microsoft JhengHei\",sans-serif!important;letter-spacing:0!important}'+
':is(body[data-theme=ntl],body[data-theme=ntd]) #qTog{border:1px solid var(--line)!important;background:var(--pane)!important;color:var(--ink)!important;font-weight:500!important;box-shadow:0 2px 10px rgba(0,0,0,.06)!important}'+
':is(body[data-theme=ntl],body[data-theme=ntd]) #qTog svg{opacity:.75}'+
':is(body[data-theme=ntl],body[data-theme=ntd]) #qTog .sw{width:30px!important;height:18px!important;border-radius:9px!important;background:var(--line)!important}'+
':is(body[data-theme=ntl],body[data-theme=ntd]) #qTog .sw::after{top:2px!important;left:2px!important;width:14px!important;height:14px!important;background:#fff!important;box-shadow:0 1px 3px rgba(0,0,0,.25)}'+
':is(body[data-theme=ntl],body[data-theme=ntd]).quiet #qTog{border-color:var(--line)!important}'+
':is(body[data-theme=ntl],body[data-theme=ntd]).quiet #qTog svg{opacity:1}'+
':is(body[data-theme=ntl],body[data-theme=ntd]).quiet #qTog .sw{background:var(--accent)!important}'+
':is(body[data-theme=ntl],body[data-theme=ntd]).quiet #qTog .sw::after{translate:12px 0!important;background:var(--on-accent,#fff)!important}'+
'body[data-theme=ntl] #stage,body[data-theme=ntl] #v15ov{--c-blue:#2563eb;--c-yellow:#d97706;--c-green:#16a34a;--c-red:#e11d48;--c-teal:#0d9488;--c-gold:#ca8a04;--c-purple:#7c3aed;--c-grey:#6b7280}'+
/* 預設淺色（ntl）＝白底、黑色按鈕與元素、細灰線、圓角利落、系統字體（他 12/14 23:12：要像 ChatGPT 那樣乾淨，不要米白） */
'body[data-theme=ntl]{--bg:#ffffff;--ink:#0d0d0d;--c-ink:#0d0d0d;--mut:#6b6b6b;--line:#e5e5e5;--pane:#ffffff;--railbg:#ffffff;--surf:#ffffff;--surf-bd:1px solid #e5e5e5;--surf-r:18px;--surf-sh:0 8px 28px rgba(0,0,0,.08),0 1px 2px rgba(0,0,0,.04);'+
 '--ctl-bg:#f4f4f4;--ctl-bg-h:#ececec;--ctl-bd:1px solid #e5e5e5;--ctl-r:14px;--pill-sh:0 6px 20px rgba(0,0,0,.08);--accent:#0d0d0d;--accent-ai:#0d0d0d;--accent-soft:rgba(0,0,0,.08);--on-accent:#ffffff;'+
 '--sel:rgba(0,0,0,.06);--glow:0,0,0;--aiglow:120,120,120;--c-soft:rgba(0,0,0,.05);'+
 '--font:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;--ui:var(--font);--trk:0;--gtrk:.01em;--uitrk:0;--tw:600;--gw:500;--v15gy:#b5b5b5;--v15gt:#e0786e}'+
'body[data-theme=ntl] #label{letter-spacing:.02em!important}body[data-theme=ntl] #v15hello b,body[data-theme=ntl] #idle,body[data-theme=ntl] #idle svg text{letter-spacing:.02em!important;font-family:var(--font)!important}'+

'#v15glow,#v15glow i{position:fixed;inset:0;pointer-events:none;border-radius:var(--v15cr,0px)}'+
'#v15glow{z-index:2147482000;contain:strict}'+
'#v15glow i{opacity:0;will-change:opacity;transition:opacity .45s ease}'+
':root{--v15gy:#d9a640;--v15gt:#e0786e}'+'body[data-theme=ntd],body[data-theme=deep]{--v15gy:#f0c062;--v15gt:#f08a80}'+'body[data-theme=paper]{--v15gy:#d89a2c;--v15gt:#d9531c}'+'body[data-theme=blueprint]{--v15gy:#ffd447;--v15gt:#ff8f7a}'+'body[data-theme=soft]{--v15gy:#e8b45c;--v15gt:#e0608f}'+'body[data-theme=chalk]{--v15gy:#f2d27a;--v15gt:#f2a0a0}'+'body[data-theme=ink]{--v15gy:#b8892e;--v15gt:#be3028}'+'body[data-theme=aurora]{--v15gy:#f4c66a;--v15gt:#ff7fa6}'+'body[data-theme=terminal]{--v15gy:#ffb000;--v15gt:#ff6a50}'+'body[data-theme=latte]{--v15gy:#d0953a;--v15gt:#d46a5a}'+'body[data-theme=mono]{--v15gy:#c39a3e;--v15gt:#d0504a}'+'#v15glow .i{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--v15gy) 45%,transparent),inset 0 0 46px color-mix(in srgb,var(--v15gy) 14%,transparent)}'+
'#v15glow .a{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--v15gt) 85%,transparent),inset 0 0 70px color-mix(in srgb,var(--v15gt) 40%,transparent),inset 0 0 180px color-mix(in srgb,var(--v15gt) 16%,transparent)}'+
'#v15glow .m{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--v15gy) 90%,transparent),inset 0 0 80px color-mix(in srgb,var(--v15gy) 42%,transparent),inset 0 0 190px color-mix(in srgb,var(--v15gy) 16%,transparent);transition:opacity .12s linear}'+
/* 新預設風格：外框光收斂成細線＋一點點內光，畫面保持乾淨 */
'body[data-theme=ntl] #v15glow .i,body[data-theme=ntd] #v15glow .i{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--v15gy) 45%,transparent),inset 0 0 16px color-mix(in srgb,var(--v15gy) 8%,transparent)}'+
'body[data-theme=ntl] #v15glow .a,body[data-theme=ntd] #v15glow .a{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--v15gt) 70%,transparent),inset 0 0 28px color-mix(in srgb,var(--v15gt) 18%,transparent)}'+
'body[data-theme=ntl] #v15glow .m,body[data-theme=ntd] #v15glow .m{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--v15gy) 80%,transparent),inset 0 0 30px color-mix(in srgb,var(--v15gy) 20%,transparent)}'+
'body.v15conn #v15glow .i{animation:v15wait 1.6s ease-in-out infinite}'+
'body.live #v15glow .i{opacity:1}'+
'body.live.ai #v15glow .a{animation:v15br 2.6s ease-in-out infinite}'+
'body.live.ai #v15glow .i{opacity:0}'+
'@keyframes v15br{0%,100%{opacity:.72}50%{opacity:1}}@keyframes v15wait{0%,100%{opacity:.3}50%{opacity:.9}}'+
'@media (prefers-reduced-motion:reduce){#v15glow i{animation:none!important}body.live.ai #v15glow .a{opacity:1}}';
  document.head.appendChild(st);const g=document.createElement('div');g.id='v15glow';g.setAttribute('aria-hidden','true');g.innerHTML='<i class="i"></i><i class="a"></i><i class="m"></i>';document.body.appendChild(g);const M=g.querySelector('.m');
  const b0=window.__pkInsets;window.__pkInsets=function(t,r,b,l,cr){try{document.documentElement.style.setProperty('--v15cr',(+cr||0)+'px');}catch(e){}if(b0)try{return b0.apply(this,arguments);}catch(e){}};
  /* 連線中：按了語音鍵、還沒接通 */
  let cn=false;setInterval(()=>{const c=!!wantLive&&!live;if(c!==cn){cn=c;document.body.classList.toggle('v15conn',c);}},300);
  /* 你在講話：麥克風音量（setBars 每一小段都會被呼叫），只在數值變化夠大時才改 opacity */
  let lv=0,shown=0,offT=0;const sb0=setBars;setBars=function(pk){try{const v=Math.min(1,Math.max(0,(+pk||0)*3));lv=lv*0.6+v*0.4;
      const on=live&&!document.body.classList.contains('ai')&&lv>0.1;let o=on?Math.min(1,0.45+lv*0.6):0;
      if(on){clearTimeout(offT);offT=0;}else if(shown>0&&!offT){o=shown;offT=setTimeout(()=>{offT=0;shown=0;M.style.opacity='0';},400);}
      if(Math.abs(o-shown)>0.06){shown=o;M.style.opacity=o.toFixed(2);}}catch(e){}return sb0.apply(this,arguments);};})();
/* 6. 動畫邊緣柔和淡出：動畫被畫框切到的地方（鏡頭推近、東西移到邊上）不再是一刀切，四邊用漸層淡掉。電腦、平板、手機、全螢幕都一樣。 */
(()=>{const st=document.createElement('style');st.textContent=
':root{--v15fade:30px}'+
'#stage .blk foreignObject canvas,#v15ov .cv canvas{-webkit-mask-image:linear-gradient(90deg,transparent,#000 var(--v15fade),#000 calc(100% - var(--v15fade)),transparent),linear-gradient(180deg,transparent,#000 var(--v15fade),#000 calc(100% - var(--v15fade)),transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(90deg,transparent,#000 var(--v15fade),#000 calc(100% - var(--v15fade)),transparent),linear-gradient(180deg,transparent,#000 var(--v15fade),#000 calc(100% - var(--v15fade)),transparent);mask-composite:intersect}'+
'#stage .blk foreignObject canvas canvas{-webkit-mask-image:none;mask-image:none}';
  document.head.appendChild(st);})();

/* 7. 手機版面（參照口袋家教 1.5.0）：畫板鋪滿整個螢幕，所有按鈕收進底部一條浮動膠囊（橫拿時在右邊直排）；
      左側標籤頁變成抽屜；對話紀錄變成底部面板；可以拍照、從相簿或檔案上傳；可以打字問。
      App 外殼畫到整個螢幕（含系統列底下），系統列寬度與圓角由 __pkInsets 傳進來，按鈕和動畫往內縮、光暈貼著圓角。 */
(()=>{const APP=/NoteThingsV15/.test(navigator.userAgent);const mq=matchMedia('(max-width:760px),(max-height:560px)');const B=document.body;
const NP=()=>window.NativePocket||null;
const svg=d=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const IC={menu:svg('<path d="M4 7h16M4 12h16M4 17h10"/>'),kb:svg('<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M10.5 10h.01M14 10h.01M17 10h.01M8 14h8"/>'),
  cam:svg('<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.5"/>'),
  chat:svg('<path d="M4 5h16v11H9l-5 4z"/>'),send:svg('<path d="M5 12h13M13 6l6 6-6 6"/>'),
  shot:svg('<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.5"/>'),
  pic:svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-4.5-4.5L7 20"/>'),
  file:svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>')};
const css=document.createElement('style');css.textContent=`
:root{--v15st:env(safe-area-inset-top,0px);--v15sr:env(safe-area-inset-right,0px);--v15sb:env(safe-area-inset-bottom,0px);--v15sl:env(safe-area-inset-left,0px)}
#v15bar,#v15kb,#v15sheet,#v15scrim{display:none}
body.v15m{--v15fade:6px;overflow:hidden}
body.v15m #rail{left:calc(var(--v15sl) + 10px)!important;top:calc(var(--v15st) + 10px)!important;bottom:calc(var(--v15sb) + 10px);transform:translateX(calc(-100% - 40px))!important;width:236px!important;opacity:0!important;overflow-y:auto!important;justify-content:flex-start;padding:12px 8px!important;z-index:40!important;border-radius:22px!important;transition:transform .42s cubic-bezier(.2,.9,.25,1),opacity .3s ease!important;background:var(--pane)!important;box-shadow:0 24px 60px rgba(0,0,0,.35)!important}
body.v15m.v15rail #rail{transform:none!important;opacity:1!important}
/* 安靜模式回答列：老師講解中變半透明，底下的動畫透得出來；手指碰到或輸入時恢復 */
body.v15m #qPanel,body.v15m #qMini{transition:opacity .3s ease}
body.v15m.ai #qPanel:not(:focus-within):not(:active),body.v15m.ai #qMini:not(:active){opacity:.5}
/* 抽屜（他 12/15：跟對話框重疊、底下露出按鈕列、單字縮寫多餘）：直拿時停在按鈕列上方；科目只顯示名稱，不顯示第一個字的小圖 */
body.v15m:not(.v15land) #rail{bottom:calc(var(--v15sb) + 88px)!important}
body.v15m #rail button .ic:not(:has(svg,.dots)){display:none!important}
body.v15m #rail button{padding-left:16px!important}
body.v15m #rail button{height:48px!important}
body.v15m #rail button .nm{opacity:1!important;transform:none!important;font-size:15px}
body.v15m #board{left:calc(var(--v15sl) + 6px)!important;top:calc(var(--v15st) + 6px + var(--v15tr,0px))!important}
body.v15m #label,body.v15m #cap,body.v15m #inkBar,body.v15m #cvBtn,body.v15m #dock{display:none!important}
/* 安靜模式（手機）：開關縮成右上角小膠囊；回答列放在按鈕列上方，不疊在一起；不開麥克風，所以中間的麥克風鍵收起來 */
body.v15m #qTog{top:calc(var(--v15st) + 10px)!important;left:calc(var(--v15sl) + 12px)!important;right:auto!important;height:32px;padding:0 9px;font-size:12px;box-shadow:0 4px 14px rgba(0,0,0,.1)}
body.v15m #settings > .row:has(#sclose){position:sticky;bottom:calc(-1 * var(--v15pad,0px));margin-bottom:0;padding:12px 0 calc(12px + var(--v15sb,0px));background:var(--pane,#fff);box-shadow:0 90px 0 var(--pane,#fff),0 -14px 14px -4px var(--pane,#fff);z-index:3}
body.v15m #qPanel:not(.moved),body.v15m #qMini:not(.moved){bottom:calc(var(--v15sb) + 84px)!important;width:calc(100vw - var(--v15sl) - var(--v15sr) - 20px)!important}
body.v15m.v15land #qPanel:not(.moved),body.v15m.v15land #qMini:not(.moved){bottom:calc(var(--v15sb) + 12px)!important;left:calc(var(--v15sl) + 12px)!important;right:auto;transform:none!important;width:calc(100vw - var(--v15sl) - var(--v15sr) - 120px)!important}
body.v15m.quiet #v15bar #vbtn{display:grid!important;width:0!important;margin:0 -2px!important;opacity:0;transform:scale(.6);pointer-events:none;overflow:hidden}body.v15m.quiet.v15land #v15bar #vbtn{width:54px!important;height:0!important}
body.v15m #idle{left:calc(var(--v15sl) + 20px)!important;right:calc(var(--v15sr) + 20px)!important;top:calc(var(--v15st) + 24px)!important;bottom:calc(var(--v15sb) + 120px)!important;gap:22px!important}
body.v15m #idle h1,body.v15m #idle .greet,body.v15m #idleSvg{max-width:100%}
body.v15m #cvBar{right:calc(var(--v15sr) + 12px)!important;top:calc(var(--v15st) + 96px)!important;bottom:auto!important}
body.v15m #cvNow{position:static!important;width:auto!important;font-size:13px!important;padding:0 12px!important;gap:6px!important}
body.v15m #cvPanel{left:calc(var(--v15sl) + 8px)!important;right:calc(var(--v15sr) + 8px)!important;width:auto!important;bottom:calc(var(--v15sb) + 92px)!important;max-height:calc(100% - var(--v15st) - var(--v15sb) - 120px)!important;border-radius:22px!important;z-index:41!important}
body.v15m .pop{left:calc(var(--v15sl) + 8px)!important;right:calc(var(--v15sr) + 8px)!important;width:auto!important;max-width:none!important;top:calc(var(--v15st) + 8px)!important;bottom:auto!important;max-height:calc(100% - var(--v15st) - var(--v15sb) - 16px)!important;overflow-y:auto!important;border-radius:22px!important;z-index:42!important;transform:none}
body.v15m .pop,body.v15m .pop.show,body.v15m #settings,body.v15m #settings.show{transform:none!important;translate:none!important}
body.v15m #upPill{top:calc(var(--v15st) + 52px)!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;max-width:calc(100% - 32px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.v15m #gst{position:fixed!important;left:50%!important;right:auto!important;bottom:calc(var(--v15sb) + 98px)!important;transform:translateX(-50%)!important;z-index:30}
body.v15m #v15bar{display:flex;position:fixed;left:50%;bottom:calc(var(--v15sb) + 14px);transform:translateX(-50%);z-index:30;align-items:center;gap:4px;padding:6px 10px;border-radius:40px;background:color-mix(in srgb,var(--pane,#f4f2ee) 92%,transparent);border:1px solid var(--line,rgba(0,0,0,.08));box-shadow:0 14px 40px rgba(0,0,0,.18),0 2px 6px rgba(0,0,0,.06);transition:transform .45s cubic-bezier(.2,.9,.25,1),opacity .3s}
body.v15m #v15bar>button{width:52px;height:52px;border-radius:26px;border:0;background:transparent;color:var(--mut,#777);display:grid;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .2s,color .2s,transform .25s cubic-bezier(.3,1.4,.5,1)}
body.v15m #v15bar>button:active{transform:scale(.9)}
body.v15m #v15bar>button.on{color:var(--ink);background:var(--sel,rgba(0,0,0,.06))}

#v15hello{display:none}
#chips{display:none!important}
body.v15m #idleSvg{position:absolute!important;left:-9999px;top:0;opacity:0!important;pointer-events:none}
body.v15m #v15hello{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;font-family:var(--ui,'Noto Sans TC',sans-serif)}
body.v15m #v15hello b{font-size:23px;font-weight:500;letter-spacing:.08em;color:var(--ink)}
body.v15m #v15hello span{font-size:13.5px;letter-spacing:.04em;color:var(--mut)}
body.v15m #chips{flex-direction:row!important;flex-wrap:wrap;justify-content:center;max-width:340px;margin-top:6px}
body.v15m #chips button{font-size:14px!important;min-height:40px;padding:0 16px!important;border-radius:20px!important;background:color-mix(in srgb,var(--pane) 80%,transparent)!important;border:1px solid var(--line)!important;color:var(--ink)!important;letter-spacing:.03em}
body.v15m #v15bar{backdrop-filter:none;background:linear-gradient(180deg,color-mix(in srgb,var(--pane,#f4f2ee) 97%,#fff),color-mix(in srgb,var(--pane,#f4f2ee) 90%,transparent))}
body.v15m #v15bar::before{content:"";position:absolute;left:18%;right:18%;top:0;height:1px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent,#c9a96a) 70%,transparent),transparent)}
body.v15m.v15land #v15bar::before{left:0;right:auto;top:18%;bottom:18%;width:1px;height:auto;background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--accent,#c9a96a) 70%,transparent),transparent)}
body.v15m #v15bar>button{position:relative}
body.v15m #v15bar>button.on::after{content:"";position:absolute;left:50%;bottom:5px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--accent,#c9a96a)}
body.v15m #v15bar>button.on{background:transparent!important;color:var(--accent,#9c7a3c)!important}
body.v15m #gst{border-radius:16px!important;backdrop-filter:none}
body.v15m #v15bar #vbtn{position:relative;width:54px!important;height:54px!important;min-width:0!important;padding:0!important;margin:0 6px!important;border-radius:50%!important;display:grid!important;place-items:center!important;gap:0!important;background:var(--accent,#9c7a3c)!important;border:0!important;outline:0!important;box-shadow:0 4px 12px color-mix(in srgb,var(--accent,#9c7a3c) 30%,transparent)!important;transition:box-shadow .2s,transform .2s cubic-bezier(.3,1.4,.5,1),background .3s!important;animation:none!important;filter:none!important;overflow:hidden}
body.v15m #v15bar #vbtn::before,body.v15m #v15bar #vbtn::after{display:none!important}
body.v15m #v15bar #vbtn .bar{display:none!important}
body.v15m #v15bar #vbtn svg{width:28px;height:28px;stroke:var(--on-accent,#fff)!important}
body.v15m #v15bar #vbtn:active{transform:scale(.93)}
body.v15m.v15conn #v15bar #vbtn{animation:v15conn 1.1s ease-in-out infinite!important}
body.v15m.live #v15bar #vbtn{box-shadow:0 0 0 3px color-mix(in srgb,var(--accent,#9c7a3c) 28%,transparent),0 4px 14px color-mix(in srgb,var(--accent,#9c7a3c) 40%,transparent)!important}
@keyframes v15conn{0%,100%{opacity:1}50%{opacity:.55}}
body.v15m.v15land #v15bar #vbtn{margin:6px 0!important}
body.v15m #v15kb{position:fixed;left:calc(var(--v15sl) + 10px);right:calc(var(--v15sr) + 10px);bottom:calc(var(--v15sb) + 88px);z-index:31;gap:8px;padding:8px;border-radius:26px;background:var(--pane);border:1px solid var(--line);box-shadow:0 14px 40px rgba(0,0,0,.2)}
body.v15m.v15kb #v15kb{display:flex;animation:v15up .3s cubic-bezier(.2,.9,.25,1)}
body.v15m #v15kb input{flex:1;min-width:0;height:44px;border:0;outline:0;background:transparent;color:var(--ink);font:16px var(--ui,var(--font));padding:0 12px}
body.v15m #v15kb button{width:44px;height:44px;border-radius:22px;border:0;background:var(--accent,#9c7a3c);color:var(--on-accent,#fff);display:grid;place-items:center}
body.v15m #v15sheet{position:fixed;left:50%;bottom:calc(var(--v15sb) + 88px);transform:translateX(-50%);z-index:31;flex-direction:column;min-width:270px;white-space:nowrap;padding:8px;border-radius:22px;background:var(--pane);border:1px solid var(--line);box-shadow:0 18px 50px rgba(0,0,0,.25)}
body.v15m.v15sheet #v15sheet{display:flex;animation:v15up .28s cubic-bezier(.2,.9,.25,1)}
body.v15m #v15sheet button{display:flex;align-items:center;gap:14px;height:52px;padding:0 16px;border:0;border-radius:14px;background:transparent;color:var(--ink);font:16px var(--ui,var(--font));text-align:left}
body.v15m #v15sheet button:active{background:var(--sel)}
body.v15m #v15sheet button svg{color:var(--mut)}
body.v15m #v15scrim{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.28);opacity:0;transition:opacity .3s}
body.v15m:is(.v15rail,.v15sheet) #v15scrim{display:block;opacity:1}
body.v15m.v15rail #v15scrim{z-index:39}
@keyframes v15up{from{opacity:0;transform:translate(var(--tx,0),10px)}to{opacity:1;transform:translate(var(--tx,0),0)}}
body.v15m #v15sheet{--tx:-50%}
/* 橫拿：按鈕直排在右邊 */
body.v15m.v15land #v15bar{left:auto;right:calc(var(--v15sr) + 12px);bottom:auto;top:50%;transform:translateY(-50%);flex-direction:column;padding:10px 6px}
body.v15m.v15land #gst{bottom:calc(var(--v15sb) + 12px)!important}
body.v15m.v15land #v15kb{right:calc(var(--v15sr) + 100px);bottom:calc(var(--v15sb) + 12px)}
body.v15m.v15land #v15sheet{left:auto;right:calc(var(--v15sr) + 96px);bottom:auto;top:50%;transform:translateY(-50%);--tx:0}
body.v15m.v15land #cvPanel{left:auto!important;width:min(420px,60vw)!important;right:calc(var(--v15sr) + 96px)!important;bottom:calc(var(--v15sb) + 12px)!important;max-height:calc(100% - var(--v15st) - var(--v15sb) - 24px)!important}
body.v15m.v15land #idle{right:calc(var(--v15sr) + 100px)!important;bottom:calc(var(--v15sb) + 16px)!important;top:calc(var(--v15st) + 12px)!important}
body.v15m.v15land #chips{flex-direction:row;flex-wrap:wrap;justify-content:center}
body.v15m.v15land #cvBar{right:calc(var(--v15sr) + 12px)!important;top:calc(var(--v15st) + 56px)!important}
`;document.head.appendChild(css);
/* 首頁問候（手機）：電腦版那行手寫大字在手機上太大，改成光球＋小一號的標題與一行說明 */
const hello=document.createElement('div');hello.id='v15hello';hello.innerHTML='<b>今天想搞懂什麼？</b>';
try{const id=$('idle');id.insertBefore(hello,id.firstChild);}catch(e){}
/* 按鈕列 */
const bar=document.createElement('div');bar.id='v15bar';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','主要按鈕');
const mk=(k,label,ic)=>{const b=document.createElement('button');b.type='button';b.dataset.k=k;b.setAttribute('aria-label',label);b.title=label;b.innerHTML=ic;return b;};
const bMenu=mk('menu','科目與設定',IC.menu),bKb=mk('kb','打字問',IC.kb),bCam=mk('cam','拍照或上傳',IC.cam),bChat=mk('chat','對話紀錄',IC.chat);
const kb=document.createElement('div');kb.id='v15kb';kb.innerHTML='<input type="text" enterkeyhint="send" placeholder="輸入問題…" aria-label="輸入問題"><button type="button" aria-label="送出">'+IC.send+'</button>';
const sheet=document.createElement('div');sheet.id='v15sheet';sheet.setAttribute('role','menu');
sheet.innerHTML='<button type="button" data-u="cam">'+IC.shot+'拍照</button><button type="button" data-u="pic">'+IC.pic+'從相簿選照片</button><button type="button" data-u="file">'+IC.file+'選檔案（PDF、講義）</button>';
const scrim=document.createElement('div');scrim.id='v15scrim';
const inp=(acc,cap,multi)=>{const i=document.createElement('input');i.type='file';i.accept=acc;if(cap)i.setAttribute('capture','environment');if(multi)i.multiple=true;i.style.display='none';i.onchange=()=>{const f=[...(i.files||[])];i.value='';if(f.length)try{Up.take(f);}catch(e){console.warn('[v15] up',e);}};document.body.append(i);return i;};
const fCam=inp('image/*',1,0),fPic=inp('image/*',0,1),fFile=inp('image/*,application/pdf,.pdf,.docx,.pptx,.txt,.md',0,1);
document.body.append(scrim,bar,kb,sheet);
const closeAll=()=>{let c=false;['v15rail','v15sheet','v15kb'].forEach(k=>{if(B.classList.contains(k)){B.classList.remove(k);c=true;}});const rl=$('rail');if(rl)rl.classList.remove('peek');sync();return c;};
function sync(){bMenu.classList.toggle('on',B.classList.contains('v15rail'));bKb.classList.toggle('on',B.classList.contains('v15kb'));bCam.classList.toggle('on',B.classList.contains('v15sheet'));const cb=$('cvBtn');bChat.classList.toggle('on',!!cb&&cb.getAttribute('aria-expanded')==='true');}
const closeChat=()=>{try{const cb=$('cvBtn');if(cb&&cb.getAttribute('aria-expanded')==='true')cb.click();}catch(e){}};
bMenu.onclick=()=>{const o=!B.classList.contains('v15rail');closeAll();closeChat();if(o){B.classList.add('v15rail');}sync();};
bKb.onclick=()=>{const o=!B.classList.contains('v15kb');closeAll();closeChat();if(o){B.classList.add('v15kb');setTimeout(()=>kb.querySelector('input').focus(),60);}sync();};
bCam.onclick=()=>{const o=!B.classList.contains('v15sheet');closeAll();closeChat();if(o)B.classList.add('v15sheet');sync();};
bChat.onclick=()=>{closeAll();try{$('cvBtn').click();}catch(e){}setTimeout(sync,50);};
scrim.onclick=closeAll;
sheet.onclick=e=>{const b=e.target.closest('button');if(!b)return;closeAll();({cam:fCam,pic:fPic,file:fFile})[b.dataset.u].click();};
const send=()=>{const i=kb.querySelector('input');const t=i.value.trim();if(!t)return;i.value='';closeAll();try{window.__qsend(t);}catch(e){try{sendText(t);}catch(_){}}};
kb.querySelector('button').onclick=send;kb.querySelector('input').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();send();}});
/* 標籤頁抽屜：點了科目就收起來 */
try{$('rail').addEventListener('click',e=>{if(!B.classList.contains('v15m'))return;const b=e.target.closest('button');if(b&&(b.classList.contains('cat')||b.classList.contains('cat0')||/設定|主題/.test(b.getAttribute('aria-label')||'')))setTimeout(closeAll,120);},true);}catch(e){}
/* 返回鍵：先收面板 */
(()=>{const b0=window.__pkBack;window.__pkBack=()=>{if(closeAll())return true;const cb=$('cvBtn');if(cb&&cb.getAttribute('aria-expanded')==='true'){cb.click();setTimeout(sync,50);return true;}const op=[...document.querySelectorAll('.pop')].find(p=>getComputedStyle(p).display!=='none'&&getComputedStyle(p).visibility!=='hidden'&&+getComputedStyle(p).opacity>0.1&&p.getBoundingClientRect().width>0);if(op){const x=op.querySelector('#sclose,.x,[aria-label=關閉]');if(x){x.click();return true;}}return b0?b0():false;};})();
/* 系統列／圓角：App 外殼給的優先，網頁用 safe-area */
const probe=document.createElement('div');probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.append(probe);
let fromApp=false;
function readEnv(){if(fromApp)return;const c=getComputedStyle(probe);V15.ins={t:parseFloat(c.paddingTop)||0,r:parseFloat(c.paddingRight)||0,b:parseFloat(c.paddingBottom)||0,l:parseFloat(c.paddingLeft)||0};}
const b1=window.__pkInsets;window.__pkInsets=function(t,r,b,l,cr){fromApp=true;V15.ins={t:+t||0,r:+r||0,b:+b||0,l:+l||0};const R=document.documentElement.style;R.setProperty('--v15st',V15.ins.t+'px');R.setProperty('--v15sr',V15.ins.r+'px');R.setProperty('--v15sb',V15.ins.b+'px');R.setProperty('--v15sl',V15.ins.l+'px');
  let res;if(b1)try{res=b1.apply(this,arguments);}catch(e){}apply();return res;};
/* 手機排版開關 */
let lastKey='';
function apply(){readEnv();const m=APP||mq.matches;const land=innerWidth>innerHeight*1.1;try{document.documentElement.style.setProperty('--v15tr',(m?V15.topRes():0)+'px');}catch(e){}
  if(m!==V15.mob){V15.mob=m;B.classList.toggle('v15m',m);if(m){const vb=$('vbtn');if(vb&&vb.parentNode!==bar){bar.append(bMenu,bKb,vb,bCam,bChat);}}else{const vb=$('vbtn'),dk=$('dock');if(vb&&dk&&vb.parentNode===bar)dk.prepend(vb);closeAll();}}
  B.classList.toggle('v15land',m&&land);
  const k=[m,land,innerWidth,innerHeight,V15.ins.t,V15.ins.b,V15.ins.l,V15.ins.r].join(',');if(k!==lastKey){lastKey=k;try{dispatchEvent(new Event('resize'));}catch(e){}}}
/* 麥克風：沒在收音時是一顆圓鍵（麥克風圖示）；按下接通後，圓鍵拉長成膠囊，裡面是一排音條跟著你的音量上下跳。
   電腦、平板、手機都一樣（手機膠囊短一點、音條少兩條）。不抖動；按下與接通時手機短震一下（支援的裝置）。 */
try{const vb0=$('vbtn');const wv=document.createElement('span');wv.className='v15wv';wv.setAttribute('aria-hidden','true');wv.innerHTML='<i></i>'.repeat(9);vb0.appendChild(wv);const wi=[...wv.children];const K=[.45,.65,.85,1,.9,1,.8,.6,.45];
  const buzz=p=>{try{if(navigator.vibrate)navigator.vibrate(p);}catch(e){}};
  vb0.addEventListener('pointerdown',()=>buzz(12),{passive:true});
  let wasLive=false;setInterval(()=>{const l=!!live;if(l&&!wasLive){buzz([10,50,14]);try{const sv=vb0.querySelector('svg');const c=sv&&getComputedStyle(sv).stroke;if(c&&c!=='none')vb0.style.setProperty('--v15wc',c);}catch(e){}}wasLive=l;},250);
  const sb1=setBars;let lvl=0,t=0;setBars=function(pk){try{const on=live&&!B.classList.contains('ai');const v=on?Math.min(1,Math.max(0,(+pk||0)*3)):0;lvl=lvl*0.5+v*0.5;const now=performance.now();
    if(now-t>45||(!on&&t)){t=on?now:0;wi.forEach((b,k)=>{b.style.transform=on?'scaleY('+Math.min(1,0.14+lvl*K[k]*(0.7+Math.random()*0.6)).toFixed(2)+')':'';});}}catch(e){}return sb1.apply(this,arguments);};
  const css2=document.createElement('style');css2.textContent=
'#vbtn{position:relative!important;width:64px!important;height:64px!important;min-width:0!important;padding:0!important;border-radius:32px!important;display:grid!important;place-items:center!important;gap:0!important;overflow:hidden!important;transition:width .45s cubic-bezier(.2,.9,.25,1),box-shadow .3s,background .3s,transform .2s!important}'+
'#vbtn>.bar,#vbtn>span:not(.v15wv){display:none!important}'+
'#vbtn svg{transition:opacity .2s,transform .25s!important}'+
'#vbtn .v15wv{position:absolute!important;inset:0;display:flex!important;align-items:center;justify-content:center;gap:5px;opacity:0;transition:opacity .25s .1s;pointer-events:none}'+
'#vbtn .v15wv i{display:block;flex:none;width:4px;height:30px;border-radius:2px;background:var(--v15wc,currentColor);transform:scaleY(.14);transition:transform .09s ease-out}'+
'body.live #vbtn{width:184px!important}'+
'body.live #vbtn svg{opacity:0;transform:scale(.5)}'+
'body.live #vbtn .v15wv{opacity:1}'+
'body.live.ai #vbtn .v15wv i{animation:v15wvai .5s ease-in-out infinite alternate}'+
'body.live.ai #vbtn .v15wv i:nth-child(2n){animation-delay:-.25s}body.live.ai #vbtn .v15wv i:nth-child(3n){animation-delay:-.12s}'+
'@keyframes v15wvai{from{transform:scaleY(.2)}to{transform:scaleY(.65)}}'+
'body.v15conn #vbtn{animation:v15conn 1.1s ease-in-out infinite!important}@keyframes v15conn{0%,100%{opacity:1}50%{opacity:.55}}'+
/* 手機：圓鍵 54px，接通後拉成 104px 膠囊，7 條音條 */
'body.v15m #v15bar #vbtn{width:54px!important;height:54px!important;border-radius:27px!important}'+
'body.v15m.live #v15bar #vbtn{width:104px!important}'+
'body.v15m #vbtn .v15wv{gap:4px}body.v15m #vbtn .v15wv i{height:24px}body.v15m #vbtn .v15wv i:first-child,body.v15m #vbtn .v15wv i:last-child{display:none}'+
'body.v15m.v15land #v15bar #vbtn{width:54px!important;height:54px!important}body.v15m.v15land.live #v15bar #vbtn{height:104px!important;width:54px!important}'+
'body.v15m.v15land #vbtn .v15wv{flex-direction:column}body.v15m.v15land #vbtn .v15wv i{width:24px;height:4px;transform:scaleX(.14)}'+
'@media (prefers-reduced-motion:reduce){#vbtn{transition:none!important}}';
  document.head.appendChild(css2);
  /* 橫拿的手機：膠囊是直的，音條改成橫條 */
  const land=()=>B.classList.contains('v15land');const sb2=setBars;setBars=function(pk){const r=sb2.apply(this,arguments);try{if(land())wi.forEach(b=>{const m=/scaleY\(([^)]+)\)/.exec(b.style.transform||'');b.style.transform=m?'scaleX('+m[1]+')':'';});}catch(e){}return r;};
}catch(e){console.warn('[v15] wave',e);}
mq.addEventListener('change',apply);addEventListener('resize',()=>{clearTimeout(apply.t);apply.t=setTimeout(apply,80);});addEventListener('orientationchange',()=>setTimeout(apply,200));
/* 對話紀錄面板開關時更新按鈕狀態 */
try{new MutationObserver(sync).observe($('cvBtn'),{attributes:true,attributeFilter:['aria-expanded']});}catch(e){}
/* App 外殼：系統列顏色跟著主題、上課時螢幕不熄 */
const hex=c=>{const m=String(c).match(/\d+(\.\d+)?/g);if(!m||m.length<3)return null;const [r,g,b]=m.map(Number);return {h:'#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''),dark:(0.299*r+0.587*g+0.114*b)<140};};
let lastTh='',lastAw=null;function native(){const n=NP();if(!n)return;try{const c=hex(getComputedStyle(B).backgroundColor);if(c&&c.h+c.dark!==lastTh){lastTh=c.h+c.dark;n.theme(c.h,c.dark);}}catch(e){}
  try{const aw=B.classList.contains('live')||!!wantLive;if(aw!==lastAw){lastAw=aw;n.awake(aw);}}catch(e){}}
new MutationObserver(()=>{native();}).observe(B,{attributes:true,attributeFilter:['class','data-theme']});
V15.mobile={apply,closeAll};
apply();setTimeout(apply,300);setTimeout(native,400);})();

})();
