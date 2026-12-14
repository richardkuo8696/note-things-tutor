/* ===== quiet mode (安靜模式) =====
   圖書館／人多的地方用：不開麥克風。老師照樣用 Live 語音講（戴耳機聽）、畫板照樣畫；
   學生的每一個回應都可以「點選」（Haiku 依老師剛講的話預先寫好 4 個可能的回應），也可以打字。
   主程式只開了這幾個掛鉤（quiet/apply.py 補進去）：window.__qsend / __qtell / __qlive / __qstop / __qmicOff / __qkb / __qcur，
   以及 openMic 在安靜模式只開播放、connect 的系統提示加 __quiet.sys()、每輪結束呼叫 __quiet.turn()。 */
(function(){
  const LS='ntut_quiet',LM='ntut_quiet_min',HK='claude-haiku-5-5';
  const $=id=>document.getElementById(id);
  const ckey=()=>(localStorage.getItem('ntut_claude_key')||'').trim();
  let stage='subj',subj=null,topic='',shown=[],lastM='',gen=0,tmr=0,busy=false;
  /* 只有「幫我規劃步驟」可以觸發規劃大綱；其他選項避開 想學／要學／教我／帶我／入門／複習 這些會讓導演開始規劃的字 */
  const METHODS=[['從最基礎開始','請直接開始講「T」，從最基本的觀念講起，一步一步來，不用先規劃大綱。'],['直接講考試重點','請直接講「T」期末考會考的重點，不用規劃大綱。'],['用例題來講','請直接用例題講「T」，一題一題來，不用規劃大綱。'],['先考我程度','先出一題「T」的題目考我，看我程度。'],['幫我規劃步驟','我想學「T」，請幫我規劃學習步驟。']];
  const mtext=(t,m)=>subj.name+'：'+m.replace(/T/g,t);
  const GENERIC=[['繼續下一個重點','好，繼續講下一個重點。'],['舉個例子','可以舉一個具體的例子嗎？'],['畫圖給我看','可以畫圖或動畫給我看嗎？'],['我不太懂','這裡我不太懂，可以換個更簡單的方式講嗎？'],['出一題考我','出一題考我看看。'],['再講一次','剛剛那段可以再講一次嗎？']];
  const Q={get on(){return localStorage.getItem(LS)==='1';},
    sys(){return '\n\n【安靜模式（學生在圖書館或人多的地方，戴耳機上課）】學生聽得到你的聲音、看得到畫板，但他不會開口說話：他用點選畫面下方的選項或打字回覆你，你收到的文字就是他說的話。不要叫他「說出來／用講的」，需要他回答就說「選一個或打字告訴我」。問問題一次只問一個、問得具體，讓他用選的就能回答。不要提到選項或按鈕是怎麼產生的。其他照平常上課。';},
    turn(m,u,sc){if(!Q.on)return;const said=String(m||'').trim();if(sc&&sc.interrupted&&!sc.turnComplete)return;if(said.replace(/\s/g,'').length<6)return;lastM=said;stage='live';clearTimeout(tmr);const go=(k)=>{tmr=setTimeout(()=>{if(document.body.classList.contains('ai')&&k<20)return go(k+1);make(false);},k?700:1500);};go(0);}};
  window.__quiet=Q;

  /* ---------- UI ---------- */
  let tog,panel,mini,opts,inp,headT,moreB,endB;
  function build(){
    tog=document.createElement('button');tog.id='qTog';tog.type='button';tog.title='安靜模式：不開麥克風，用點選或打字回答老師（戴耳機聽老師講）';
    tog.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/></svg><span>安靜模式</span><i class="sw" aria-hidden="true"></i>';
    tog.onclick=e=>{e.stopPropagation();set(!Q.on);};tog.setAttribute('aria-pressed',Q.on?'true':'false');
    panel=document.createElement('div');panel.id='qPanel';panel.setAttribute('role','region');panel.setAttribute('aria-label','安靜模式：點選或打字回答');
    const I=(d,w)=>'<svg aria-hidden="true" width="'+(w||15)+'" height="'+(w||15)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
    const IK=I('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>'),IR=I('<path d="M20 11a8 8 0 0 0-14.6-4.5L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L21 15"/><path d="M21 20v-5h-5"/>'),ID=I('<path d="M6 9l6 6 6-6"/>',16),IX=I('<path d="M15 18l-6-6 6-6"/>',16);
    panel.innerHTML='<div id="qHead"><span id="qT"></span><span class="sp"></span><button type="button" id="qKb" title="改用打字回答">'+IK+'打字</button><button type="button" id="qMore" title="換一批選項">'+IR+'換一批</button><button type="button" id="qEnd">結束上課</button><button type="button" id="qMin" class="ic" title="收起來，不擋畫面" aria-label="收起回答列">'+ID+'</button></div><div id="qOpts" role="list"></div><div id="qRow"><button type="button" id="qBack" class="ic" title="回到選項" aria-label="回到選項" style="flex:none;width:34px;height:38px;border:0;border-radius:19px;background:transparent;color:var(--mut);cursor:pointer;display:flex;align-items:center;justify-content:center">'+IX+'</button><input id="qIn" type="text" autocomplete="off" enterkeyhint="send" placeholder="打字回答老師，Enter 送出"><button type="button" id="qSend">送出</button></div>';
    mini=document.createElement('button');mini.id='qMini';mini.type='button';mini.setAttribute('aria-label','展開回答列');
    mini.innerHTML=I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>',16)+'<span>點這裡回答老師</span><i></i>';
    document.body.append(tog,panel,mini);
    opts=$('qOpts');inp=$('qIn');headT=$('qT');moreB=$('qMore');endB=$('qEnd');
    panel.addEventListener('pointerdown',e=>e.stopPropagation());panel.addEventListener('click',e=>e.stopPropagation());
    $('qSend').onclick=()=>typed();inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&!e.isComposing){e.preventDefault();typed();}else if(e.key==='Escape')typing(false);});
    $('qKb').onclick=()=>typing(!panel.classList.contains('typing'));$('qBack').onclick=()=>typing(false);
    $('qMin').onclick=()=>setMin(true);mini.onclick=e=>{e.stopPropagation();setMin(false);};mini.addEventListener('pointerdown',e=>e.stopPropagation());
    moreB.onclick=()=>{if(stage==='live')make(true);else if(stage==='topic')topics(true);else draw();};
    endB.onclick=()=>{try{window.__qstop&&__qstop();}catch(e){}stage='subj';subj=null;draw();};
    let kn=0;setInterval(()=>{const L=window.__qlive?__qlive():{};endB.style.display=L.want?'':'none';if(stage==='subj'&&kb().length!==kn){kn=kb().length;draw();}},800);
    if(Q.on)document.body.classList.add('quiet');if(localStorage.getItem(LM)==='1')document.body.classList.add('qmin');draw();}
  /* ---------- 過渡動畫（只用 opacity／translate／scale，跑完就取消，不留常駐動畫） ---------- */
  const RM=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
  const EZ='cubic-bezier(.2,.8,.2,1)',SP='cubic-bezier(.2,.9,.3,1.12)';
  function fx(el,kf,ms,ez){if(!el||RM.matches||!el.animate||!el.getClientRects().length)return null;try{return el.animate(kf,{duration:ms,easing:ez||EZ,fill:'forwards'});}catch(e){return null;}}
  const done=a=>a.filter(Boolean).map(x=>x.finished.catch(()=>{}));
  const OUT=[{opacity:0,translate:'0 14px',scale:.94,offset:1}],IN=[{opacity:0,translate:'0 18px',scale:.96,offset:0}],FO=[{opacity:0,offset:1}],FI=[{opacity:0,offset:0}];
  let tok=0;
  /* 先讓舊的東西淡出下沉，再換 class，再讓新的東西彈上來 */
  async function morph(outs,flip,ins,fades){const t=++tok;const A=outs.map(e=>fx(e,OUT,190)),F=(fades||[]).map(e=>fx(e,FO,160));await Promise.all(done(A.concat(F)));
    if(t!==tok){A.concat(F).forEach(a=>a&&a.cancel());return;}flip();A.concat(F).forEach(a=>a&&a.cancel());
    const B=ins().map(e=>fx(e,IN,340,SP)),G=(fades||[]).map(e=>fx(e,FI,240));await Promise.all(done(B.concat(G)));B.concat(G).forEach(a=>a&&a.cancel());}
  const box=()=>document.body.classList.contains('qmin')?mini:panel;
  function setMin(m){if(!m)mini.querySelector('span').textContent='點這裡回答老師';localStorage.setItem(LM,m?'1':'0');if(!document.body.classList.contains('quiet')){document.body.classList.toggle('qmin',m);return;}
    morph([box()],()=>{document.body.classList.toggle('qmin',m);if(!m){mini.classList.remove('new');}},()=>[box()]);}
  function typing(on){panel.classList.toggle('typing',on);$('qKb').classList.toggle('on',on);if(on)setTimeout(()=>{try{inp.focus();}catch(e){}},30);}
  function set(v){localStorage.setItem(LS,v?'1':'0');tog.setAttribute('aria-pressed',v?'true':'false');const vb=[$('vbtn'),$('hint')].filter(Boolean);
    morph(v?vb:[box()],()=>document.body.classList.toggle('quiet',v),()=>v?[box()]:vb,[$('cvBar')]);const L=window.__qlive?__qlive():{};
    if(v){if(L.want){try{__qmicOff();}catch(e){}try{__qtell('（系統：學生剛切到安靜模式，麥克風關了。'+Q.sys().replace(/^\s+/,'')+'）');}catch(e){}stage=lastM?'live':'subj';}draw();if(stage==='live'&&lastM)make(false);}
    else if(L.want){try{__qstop();}catch(e){}}}
  function fresh(){panel.dataset.st=stage;opts.classList.remove('fresh');void opts.offsetWidth;opts.classList.add('fresh');opts.scrollLeft=0;}
  function msg(t){panel.dataset.st=stage;opts.classList.remove('fresh');opts.innerHTML='';const d=document.createElement('div');d.className='msg';d.textContent=t;opts.append(d);}
  function ph(n){panel.dataset.st=stage;opts.classList.remove('fresh');opts.innerHTML='';for(let i=0;i<n;i++){const d=document.createElement('div');d.className='ph';opts.append(d);}}
  function chips(list,back){opts.innerHTML='';list.forEach(([l,t,fn])=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','listitem');b.textContent=l;if(t&&t!==l)b.title=t;b.onclick=()=>fn?fn():send(t||l);opts.append(b);});
    if(back){const b=document.createElement('button');b.type='button';b.className='back';b.textContent='返回';b.onclick=back;opts.append(b);}fresh();}
  function send(t){t=String(t||'').trim();if(!t)return;gen++;stage='live';shown=[];headT.textContent='已送出';msg('老師講完會出現新的選項，也可以直接打字。');
    try{window.__qsend(t);}catch(e){console.warn('[quiet] send',e);}}
  function typed(){const t=inp.value.trim();if(!t)return;inp.value='';typing(false);if(stage==='subj'||stage==='topic'||stage==='method'){if(stage==='method'&&subj)return send(subj.name+'「'+topic+'」：'+t);if(stage==='topic'&&subj)return send(subj.name+'：'+t);}send(t);}

  /* ---------- 開始上課前：科目 → 主題 → 學法，全部可以點 ---------- */
  function kb(){return Array.isArray(window.__qkb)?__qkb:[];}
  function draw(){if(!panel)return;moreB.style.display='none';
    if(stage==='live'){if(shown.length)chips(shown.map(o=>[o.l,o.t]));else{headT.textContent='老師講完這一段會出現可以點的回應';msg('也可以直接在下面打字。');}moreB.style.display='';return;}
    if(stage==='method'){headT.textContent='「'+topic+'」想怎麼學？';chips(METHODS.map(([l,t])=>[l,mtext(topic,t),()=>send(mtext(topic,t))]),()=>{stage='topic';topics(false);});return;}
    if(stage==='topic'){topics(false);return;}
    headT.textContent='今天想學哪一科？點一下，或直接打字';const c=window.__qcur&&__qcur();
    const L=kb().map(k=>[k.name,'',()=>{subj=k;stage='topic';tcache=null;topics(false);}]);
    if(c&&c.name)L.unshift(['接著上次：'+c.name,'',()=>send('我們接著上次「'+c.name+'」的進度繼續上課。')]);
    L.push(['不知道從哪開始','',()=>send('我不知道今天要上哪個主題，請問我一個問題幫我決定。')]);chips(L);}
  let tcache=null,tseen=[];
  async function topics(more){headT.textContent=subj.name+'：想學哪個主題？';moreB.style.display='';const my=++gen;
    if(tcache&&!more){chips(tcache.map(t=>[t,'',()=>pickTopic(t)]),()=>{stage='subj';draw();});return;}
    const heads=(subj.lessons||[]).map(l=>l.id+' '+l.h).join('\n').slice(0,2500),exam=String(subj.exam||'').slice(0,1500);
    let list=[];
    if(ckey()){ph(6);try{const r=await window.__claude.call({system:'你幫一位大學生從他這學期某一科的上課記錄目錄和期末考範圍，挑出他可以點選學習的主題。只輸出 JSON：{"t":["主題",...]}，6 個，每個 4～14 字，具體（例如「連鎖律 Chain Rule」而不是「微分」），優先挑期末考範圍內的。繁體中文（台灣用語），國文不用英文。不要和「已經列過的」重複。',
        messages:[{role:'user',content:'科目：'+subj.name+'\n期末考範圍：\n'+exam+'\n上課記錄目錄：\n'+heads+(tseen.length?'\n已經列過的：'+tseen.join('、'):'')}],max_tokens:400,m:HK,effort:'low',task:'quiet',tag:'安靜模式主題',timeout:12000});
        const j=pj(r.text);if(j&&Array.isArray(j.t))list=j.t.map(x=>String(x).trim()).filter(Boolean).slice(0,6);}catch(e){console.warn('[quiet] topics',e);}}
    if(my!==gen)return;
    if(!list.length){const hs=(subj.lessons||[]).map(l=>String(l.h||'').replace(/^[\s\d.、:：L]+/,'').slice(0,16)).filter(Boolean);const k=more?tseen.length:0;list=hs.slice(k,k+6);if(!list.length)list=hs.slice(0,6);}
    tseen=tseen.concat(list).slice(-30);tcache=list;chips(list.map(t=>[t,'',()=>pickTopic(t)]),()=>{stage='subj';draw();});}
  function pickTopic(t){topic=t;stage='method';draw();}

  /* ---------- 上課中：老師每講完一段，Haiku 預先寫 4 個學生可能的回應 ---------- */
  const SYS='你替一位在圖書館上課、不能開口的大學生，預先寫好他可能想回老師的話，讓他用點的。只輸出 JSON：{"o":[{"l":"按鈕上的短字（最多 14 字）","t":"送給老師的完整一句話（學生口吻，最多 45 字）"}]}，剛好 4 個，彼此不同。\n規則：\n1. 老師最後問了問題（要他回答、選擇或計算）：其中一個是正確或最合理的回答（要真的寫出答案，不是「我知道」），一個是常見的錯誤或只對一半的回答（看起來要像真的，不要標示對錯），一個是「我不確定，給我一點提示」這類，一個是追問或請老師換個方式。四個的順序要打亂。\n2. 老師在問要不要照大綱／可不可以／要從哪裡開始：給「好，就照這樣開始」、「從第 N 個開始」、「我想改成……（具體）」、「先講考試會考的重點」這類。\n3. 老師沒問問題：給和剛剛內容直接相關、具體的選擇，例如：繼續下一個重點、針對某個具體名詞說「X 是什麼意思？」、請他舉例或畫圖、出一題考我、換更簡單的講法。不要空泛。\n4. 不要和「已經給過的選項」重複。繁體中文（台灣用語），專有名詞可中英並列（國文不用英文）。';
  function pj(t){t=String(t||'');const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)return null;try{return JSON.parse(t.slice(a,b+1));}catch(e){return null;}}
  async function make(more){if(!Q.on)return;const my=++gen;stage='live';moreB.style.display='';
    headT.textContent=more?'換一批…':'想怎麼回老師？點一下，或打字';
    if(!ckey()){const pool=GENERIC.slice();if(more)pool.push(pool.shift(),pool.shift());shown=pool.slice(0,4).map(([l,t])=>({l,t}));chips(shown.map(o=>[o.l,o.t]));return;}
    if(shown.length)opts.classList.add('old');else msg('正在想你可能的回應…');let hist='';try{hist=(window.__log?__log.since(Date.now()-20*60000):[]).slice(-6).map(e=>(e.u?'學生：'+e.u.slice(0,120)+'\n':'')+(e.m?'老師：'+e.m.slice(-300):'')).join('\n');}catch(e){}
    const prev=more?shown.map(o=>o.l):[];let out=[];
    try{const r=await window.__claude.call({system:SYS,messages:[{role:'user',content:(hist?'最近的對話：\n'+hist+'\n\n':'')+'老師最後講的這一段：\n'+lastM.slice(-700)+(prev.length?'\n\n已經給過的選項：'+prev.join('、'):'')}],max_tokens:600,m:HK,effort:'low',task:'quiet',tag:'安靜模式選項',timeout:12000});
      const j=pj(r.text);if(j&&Array.isArray(j.o))out=j.o.filter(o=>o&&o.l).map(o=>({l:String(o.l).slice(0,24),t:String(o.t||o.l).slice(0,120)})).slice(0,4);}catch(e){console.warn('[quiet] options',e);}
    if(my!==gen)return;opts.classList.remove('old');
    if(!out.length){out=GENERIC.slice(0,4).map(([l,t])=>({l,t}));headT.textContent='（選項產生失敗，先用通用的）';}
    shown=out;chips(shown.map(o=>[o.l,o.t]));if(document.body.classList.contains('qmin')){mini.classList.remove('new');void mini.offsetWidth;mini.classList.add('new');mini.querySelector('span').textContent='有新的回答選項';}}

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();
/* ===== end quiet mode ===== */
