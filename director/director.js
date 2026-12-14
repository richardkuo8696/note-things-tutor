/* ===== 導演（director）第一版：單一出口＋訊息來源記錄 =====
   所有「程式送給老師的話」都經過這裡（主程式 __evWS 掛鉤）。
   - 記錄（永遠開）：每一則送給老師的訊息、它的來源（呼叫它的函式）、學生的話、工具回傳、老師每一輪講了什麼，存在 localStorage ntut_tx。
   - 導演模式（預設開；設定裡的開關，或網址 ?director=1／?director=0）：
     一字不差的同一則 90 秒內不送第二次（催促類相似就算）；學生剛開口、老師還沒回他之前不催老師；學生說「停、等一下」後不催；
     老師正在講話時不插話，等他講完；上一則還沒被回應前不送下一則，一次只送一則；
     重新連線後的第一則催促附上「斷線前最後講到哪」，叫他不要重講。
   - 導演模式關著時是「影子模式」：照常送出，只記錄「如果開著會怎麼做」。 */
(()=>{
  const LSK='ntut_director';
  try{const q=new URLSearchParams(location.search);if(q.has('director'))localStorage.setItem(LSK,q.get('director')==='0'?'0':'1');}catch(e){}
  const ON=()=>localStorage.getItem(LSK)!=='0';
  const now=()=>Date.now();
  const nm=t=>String(t||'').replace(/^（系統：/,'').replace(/[\s，。、！？!?,.：:；;「」『』（）()…~～\-0-9]/g,'');
  const bg=t=>{const s=nm(t),b=new Set();for(let i=0;i<s.length-1;i++)b.add(s.slice(i,i+2));return b;};
  const dice=(a,b)=>{const A=bg(a),B=bg(b);if(!A.size||!B.size)return 0;let n=0;A.forEach(x=>{if(B.has(x))n++;});return 2*n/(A.size+B.size);};
  /* 重複＝去掉標點數字後一字不差；催促類（內容本來就差不多）才用相似度 0.8 判斷 */
  const same=(a,b)=>{const x=nm(a),y=nm(b);if(x===y)return true;return NUDGE.test(a)&&NUDGE.test(b)&&dice(a,b)>=0.8;};
  const NUDGE=/學生沒有開口|往下教|接著教|接著講|繼續往下|下一個「?新的?」?重點|剛剛等太久|你沒畫|沒有畫在畫板|把剛剛講的.{0,6}畫/;
  const STOP=/停一下|先停|停下|暫停|等一下|等等|先不要講|不要講了|安靜|讓我想|我想一下|想一想|我自己(看|算|寫|想)/;
  const KEEP=/已經被靜音|其實是系統給你|那是你自己的聲音/;   /* 這類更正一定要送，不擋 */

  /* ---------- 記錄 ---------- */
  let L=[];try{L=JSON.parse(localStorage.getItem('ntut_tx')||'[]');}catch(e){L=[];}
  let svT=0;const save=()=>{clearTimeout(svT);svT=setTimeout(()=>{try{localStorage.setItem('ntut_tx',JSON.stringify(L.slice(-220)));}catch(e){}},700);};
  const log=(k,x,dec,src)=>{L.push({t:now(),k,x:String(x||'').slice(0,240),d:dec||'',s:src||''});if(L.length>260)L=L.slice(-220);save();};
  function src(){try{const st=String(new Error().stack||'').split('\n').slice(1);const out=[];
      for(const l of st){const m=/at (?:async )?([^\s(]+)/.exec(l);if(!m)continue;const f=m[1];
        if(/^(Error|src|Object\.out|w\.send|out|send|__evWS|new Promise|Array\.)/.test(f)||/director/.test(l))continue;
        const p=/:(\d+):(\d+)\)?$/.exec(l);out.push(f.replace(/^Object\./,'')+(p?'@'+p[1]:''));if(out.length>=3)break;}
      return out.join(' < ')||'?';}catch(e){return '?';}}

  /* ---------- 狀態 ---------- */
  const S={tSpk:0,speaking:false,tStu:0,tEnd:0,stopped:false,stuBuf:'',inflight:null,lastNudge:0,sent:[],q:[],tail:'',buf:'',tReady:0,ready:0,tailUsed:true};
  const stat={sent:0,drop:{},hold:0,would:{}};
  const bump=(o,k)=>{o[k]=(o[k]||0)+1;};
  const busyNow=()=>{if(S.speaking&&now()-S.tSpk>8000)S.speaking=false;let ai=false;try{ai=document.body.classList.contains('ai');}catch(e){}return S.speaking||ai;};
  const stuPending=()=>S.tStu>S.tEnd&&now()-S.tStu<20000;
  function decide(t){
    if(KEEP.test(t))return 'send';
    const nudge=NUDGE.test(t),T=now();
    if(S.sent.some(x=>T-x.at<90000&&same(x.t,t)&&!(nudge&&S.tEnd>x.at)))return 'drop:重複';   /* 催促：老師在那之後講過一輪，就是新的一次沉默，不算重複 */
    if(nudge&&S.stopped)return 'drop:學生叫停';
    if(nudge&&stuPending())return 'drop:學生剛開口';
    if(nudge&&T-S.lastNudge<20000)return 'drop:催太密';
    if(busyNow())return 'hold:老師講話中';
    if(S.inflight&&T-S.inflight.at<12000)return 'hold:上一則還沒回應';
    return 'send';
  }
  function mark(t){const T=now();S.sent.push({t,at:T});S.sent=S.sent.filter(x=>T-x.at<120000);S.inflight={t,at:T};if(NUDGE.test(t))S.lastNudge=T;stat.sent++;}
  function withTail(t,d){
    if(!NUDGE.test(t)||S.tailUsed||now()-S.tReady>30000||!S.tail)return [t,d];
    S.tailUsed=true;const add='（重新連線前你最後講的是：「'+S.tail+'」。這段他已經聽過了，不要再講一遍，直接從後面新的內容開始。）';
    const t2=t+add;let d2=d;try{const o=JSON.parse(d);o.realtimeInput.text=t2;d2=JSON.stringify(o);}catch(e){}return [t2,d2];}

  let pumpT=0;
  function pump(){
    if(!S.q.length){clearInterval(pumpT);pumpT=0;return;}
    if(!ON()){const q=S.q;S.q=[];q.forEach(x=>{try{x.send(x.d);}catch(e){}});return;}
    const T=now();
    S.q=S.q.filter(x=>{if(NUDGE.test(x.t)&&(T-x.at>40000||S.stopped||stuPending())){bump(stat.drop,'過期的催促');log('程式',x.t,'丟掉（排隊時過期）',x.s);return false;}return true;});
    if(!S.q.length)return;
    if(busyNow())return;
    if(S.inflight&&T-S.inflight.at<12000)return;
    let i=S.q.findIndex(x=>!NUDGE.test(x.t));if(i<0)i=0;
    if(i>0||S.q.length>1){/* 有實質內容的訊息時，排隊中的催促全部丟掉 */
      const keep=S.q[i];S.q=S.q.filter(x=>x===keep||!NUDGE.test(x.t));if(S.q.length!==1){}
      i=S.q.indexOf(keep);}
    const it=S.q.splice(i,1)[0];
    if(S.sent.some(x=>T-x.at<90000&&same(x.t,it.t))){bump(stat.drop,'重複');log('程式',it.t,'丟掉（重複）',it.s);return;}
    const [t2,d2]=withTail(it.t,it.d);mark(t2);log('程式',t2,'排隊後送出（等了 '+((T-it.at)/1000).toFixed(1)+' 秒）',it.s);
    try{it.send(d2);}catch(e){}
  }

  const D={
    get on(){return ON();},set on(v){localStorage.setItem(LSK,v?'1':'0');try{btn();}catch(e){}},
    get stat(){return stat;},get state(){return S;},
    /* 主程式每一次 ws.send 都先問這裡；回傳 true＝導演接手（排隊或丟掉），主程式不要送 */
    out(d,send){
      let o=null;if(typeof d!=='string'||d[0]!=='{')return false;
      if(d.startsWith('{"toolResponse"')){try{o=JSON.parse(d);const fr=o.toolResponse.functionResponses||[];
          fr.forEach(f=>log('工具回傳',(f.name||'')+'：'+JSON.stringify(f.response||'').slice(0,200)));}catch(e){}S.inflight=null;return false;}
      if(!d.startsWith('{"realtimeInput":{"text"'))return false;
      try{o=JSON.parse(d);}catch(e){return false;}
      const t=String(o.realtimeInput.text||'');
      if(window.__dirU===t){window.__dirU=null;S.tStu=now();S.stopped=STOP.test(t);S.q=S.q.filter(x=>!NUDGE.test(x.t));log('學生(打字)',t);return false;}
      const sc=src(),dec=decide(t);
      if(!ON()){if(dec!=='send')bump(stat.would,dec);log('程式',t,dec==='send'?'送出':'送出（導演開著的話會：'+dec+'）',sc);if(dec==='send')mark(t);else{const T=now();S.sent.push({t,at:T});if(NUDGE.test(t))S.lastNudge=T;}return false;}
      if(dec==='send'){const [t2,d2]=withTail(t,d);mark(t2);log('程式',t2,'送出',sc);if(d2!==d){send(d2);return true;}return false;}
      if(dec.startsWith('drop')){bump(stat.drop,dec.slice(5));log('程式',t,'丟掉（'+dec.slice(5)+'）',sc);return true;}
      stat.hold++;S.q.push({t,d,send,at:now(),s:sc});log('程式',t,'排隊（'+dec.slice(5)+'）',sc);if(!pumpT)pumpT=setInterval(pump,300);return true;},
    /* 主程式每一則 serverContent 都告訴這裡 */
    sc(sc){if(!sc)return;
      if(sc.modelTurn||sc.outputTranscription){S.speaking=true;S.tSpk=now();S.inflight=null;}
      if(sc.outputTranscription&&sc.outputTranscription.text)S.buf+=sc.outputTranscription.text;
      if(sc.inputTranscription&&sc.inputTranscription.text){S.tStu=now();S.stuBuf+=sc.inputTranscription.text;S.stopped=STOP.test(S.stuBuf);}
      if(sc.interrupted){S.speaking=false;}
      if(sc.turnComplete||sc.generationComplete){S.speaking=false;}
      if(sc.turnComplete){S.tEnd=now();const b=S.buf.trim();if(b){S.tail=Array.from(b).slice(-80).join('');log('老師',(window.S2T?S2T.conv(b):b).slice(-240),b.length+' 字'+(sc.interrupted?'（被打斷）':''));}
        if(S.stuBuf.trim())log('學生(語音)',S.stuBuf.trim());S.buf='';S.stuBuf='';}},
    tool(names){S.inflight=null;S.speaking=false;log('老師呼叫工具',String(names||''));},
    ready(){S.ready++;S.tReady=now();S.tailUsed=S.ready<=1;S.speaking=false;S.inflight=null;if(S.ready>1)log('連線','重新連線（第 '+S.ready+' 次）');},
    text(){const p=x=>String(x).padStart(2,'0');const ts=t=>{const d=new Date(t);return p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds());};
      const w=Object.entries(stat.would).map(([k,v])=>k+' '+v).join('、'),dr=Object.entries(stat.drop).map(([k,v])=>k+' '+v).join('、');
      return '導演模式：'+(ON()?'開':'關（影子模式，只記錄）')+'｜送出 '+stat.sent+(ON()?'｜丟掉 '+(dr||0)+'｜排隊 '+stat.hold:'｜開著的話會擋：'+(w||'無'))+
        (()=>{try{const lg=(window.__lean&&__lean.log)||[];return lg.length?'\n重新連線（整理上下文）：'+lg.slice(-8).map(x=>new Date(x.t).toTimeString().slice(0,8)+' '+x.why+'（基準 '+x.base+'→'+x.from+'）').join('；'):'';}catch(e){return '';}})()+
        '\n送給老師的訊息（最近 70 筆，含來源）：\n'+L.slice(-70).map(r=>ts(r.t)+' '+r.k+(r.d?'［'+r.d+'］':'')+(r.s?'｛'+r.s+'｝':'')+'：'+String(r.x).replace(/\n/g,' ').slice(0,110)).join('\n');},
    clear(){L=[];save();}
  };
  window.__dir=D;

  /* ---------- 設定裡的開關 ---------- */
  function btn(){const b=document.getElementById('dirBtn');if(b)b.textContent='導演模式：'+(ON()?'開':'關');}
  function mount(){const pb=document.getElementById('perfBtn');if(!pb||document.getElementById('dirBtn'))return;
    const b=document.createElement('button');b.id='dirBtn';b.type='button';b.title='開：程式送給老師的話一次一則、不重複、你開口或叫停時不催老師。關：照舊，只記錄。';
    pb.parentNode.insertBefore(b,pb.nextSibling);b.onclick=()=>{D.on=!ON();};btn();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
/* ===== end director ===== */
