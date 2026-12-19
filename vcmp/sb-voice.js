/* ===== 對照版（vs.html）：畫圖換成分鏡引擎即時 v3（sbe/，engine-lab v3 web8） =====
   vcmp/build.py 插在 v15 的 draw15 前面（同一個作用域，可以用 V15、Claude、log、GT）。
   老師（三段式語音）照舊呼叫 show；這裡不交給 Kinema，改成：
   Sonnet effort low 串流寫分鏡 JSON → 第 0 格寫好立刻播 → 之後邊寫邊接上；
   引擎回報還有字疊字的格，還沒播到就在背景請 Sonnet low 重寫那一格（每格一次、不擋播放）。
   畫面是蓋在畫板上的一個 iframe（sbe/engine.html，1280×800 等比縮放），旁白字幕關掉（老師用說的）。 */
const SBV=(()=>{
  const AP=__SB_AP__, FIRST=__SB_FIRST__, RP=__SB_RP__;
  const VOICE='\n\n【這次的情況】有一位語音老師正在用說的講解，你的分鏡是配合老師講解的畫面：畫面上不顯示旁白字幕，say 只用來決定每格停多久，寫成老師這格大約會講的一兩句話就好。依照「要畫的內容」畫，沿用畫面上已有的例子和名稱。';
  const T=()=>performance.now();
  let fr=null,ov=null,ready=false,rid=0,run=0,A=null,engQ=Promise.resolve(),extPend=null;const pend=new Map(),H=[];
  function box(){try{if(V15.mob){const b=V15.bs(),i=V15.ins;if(b)return {l:i.l+6+(b.land?0:0),t:i.t+(b.tr||0)+6,w:b.W,h:b.H};}}catch(e){}
    return {l:110+30,t:64,w:Math.max(320,innerWidth-110-60),h:Math.max(240,innerHeight-64-170)};}
  function place(){if(!ov)return;const b=box(),k=Math.min(b.w/1280,b.h/800),w=Math.round(1280*k),h=Math.round(800*k);
    ov.style.left=Math.round(b.l+(b.w-w)/2)+'px';ov.style.top=Math.round(b.t+(b.h-h)/2)+'px';ov.style.width=w+'px';ov.style.height=h+'px';fr.style.transform='scale('+k+')';}
  function mount(){if(ov)return;
    ov=document.createElement('div');ov.id='sbOv';ov.style.cssText='position:fixed;display:none;overflow:hidden;border-radius:14px;background:#fff;box-shadow:0 4px 24px rgba(0,0,0,.18);pointer-events:none';
    fr=document.createElement('iframe');fr.src='sbe/engine.html?nosub=1';fr.title='分鏡動畫';fr.setAttribute('tabindex','-1');fr.style.cssText='position:absolute;left:0;top:0;width:1280px;height:800px;border:0;transform-origin:0 0;pointer-events:none';
    ov.appendChild(fr);const bd=document.getElementById('board');(bd&&bd.parentNode?bd:document.body.lastChild).after(ov);
    addEventListener('resize',place);place();
    addEventListener('message',e=>{if(!fr||e.source!==fr.contentWindow)return;const m=e.data||{};
      if(m.ev==='ready'){ready=true;return;}
      if(m.ev==='frame'&&A){A.fi=m.fi;}
      if(m.ev==='end'&&A&&!(A.sent<A.frames.length||!A.done))log('分鏡','播完（'+A.frames.length+' 格）');
      if(m.id&&pend.has(m.id)){const p=pend.get(m.id);pend.delete(m.id);m.error?p.rej(new Error(m.error)):p.res(m);}});}
  const rpc=(cmd,spec)=>new Promise((res,rej)=>{const id=++rid;pend.set(id,{res,rej});fr.contentWindow.postMessage({cmd,spec,id},'*');});
  const waitReady=()=>new Promise(r=>{const t0=T();const f=()=>{if(ready||T()-t0>15000)r();else setTimeout(f,60);};f();});
  const engCmd=(cmd,spec)=>{if(cmd==='extend'){if(extPend){extPend.spec=spec;return extPend.p;}const o={spec};o.p=engQ.then(()=>{extPend=null;return rpc('extend',o.spec);});extPend=o;engQ=o.p.catch(()=>{});return o.p;}
    extPend=null;const p=engQ.then(()=>rpc(cmd,spec));engQ=p.catch(()=>{});return p;};
  function parseAll(t){t=t.replace(/```\w*|```/g,'');const b=t.lastIndexOf('}');const re=/\{\s*"/g;let m;while((m=re.exec(t))){try{return JSON.parse(t.slice(m.index,b+1));}catch(e){}}throw new Error('回傳的不是 JSON');}
  function scan(t){const out={title:'',frames:[]};const mt=t.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);if(mt)try{out.title=JSON.parse('"'+mt[1]+'"');}catch(e){}
    const fi=t.search(/"frames"\s*:\s*\[/);if(fi<0)return out;let i=t.indexOf('[',fi)+1,d=0,s=-1,ins=false,esc=false;
    for(;i<t.length;i++){const c=t[i];if(ins){if(esc)esc=false;else if(c==='\\')esc=true;else if(c==='"')ins=false;continue;}
      if(c==='"')ins=true;else if(c==='{'||c==='['){if(d===0&&c==='{')s=i;d++;}else if(c==='}'||c===']'){d--;if(d===0&&c==='}'&&s>=0){try{out.frames.push(JSON.parse(t.slice(s,i+1)));}catch(e){}s=-1;}if(d<0)break;}}
    return out;}
  const okFrame=f=>f&&typeof f==='object'&&typeof f.say==='string';
  const shown=()=>A.frames.map(x=>x.final||x.raw);
  function setBoard(){try{const f=[],w=[];shown().forEach(x=>{Object.values(x.show||{}).forEach(p=>{if(p&&p.kind==='tex')[].concat(p.src||[]).forEach(s=>f.push(String(s).slice(0,60)));});if(x.say)w.push(String(x.say).slice(0,40));});
    V15.board={t:Date.now(),title:A.title||'',f:f.slice(-4),w:w.slice(-4)};}catch(e){}}
  function push(my){if(!A||A.my!==my)return;const n=A.frames.length;if(n<=A.sent)return;const spec={title:A.title||'',frames:shown()};const first=!A.sent;A.sent=n;const a=A;
    if(first){ov.style.display='block';place();try{Idle.hide();}catch(e){}const ms=T()-A.t0;log('分鏡','第一格上畫板 '+(ms/1000).toFixed(1)+' 秒');try{GT.status('');}catch(e){}
      try{window.__cmpFirst&&window.__cmpFirst();}catch(e){}try{window.__triGateOpen&&window.__triGateOpen();}catch(e){}
      engCmd('play',spec).then(r=>onOv(r,my,a)).catch(e=>log('分鏡','播放失敗：'+String(e.message||e).slice(0,40)));}
    else engCmd('extend',spec).then(r=>onOv(r,my,a)).catch(()=>{});
    setBoard();}
  function onOv(r,my,a){if(!r||!r.ov||A!==a||A.my!==my)return;
    r.ov.forEach((list,k)=>{if(!list||!list.length||k===0)return;const f=A.frames[k];if(!f||f.redo||(A.fi??0)>=k)return;f.redo=1;redo(k,list,my,a);});}
  async function redo(k,list,my,a){const t=T(),f=A.frames[k];log('分鏡','第 '+(k+1)+' 格有重疊，背景重寫');
    try{const prev=A.frames.slice(0,k).map(x=>x.final||x.raw);
      const r=await Claude.call({system:AP,messages:[{role:'user',content:RP.replace('{OV}',list.join('\n'))+'\n\n要畫的內容：'+A.q+'\n\n前面幾格：\n'+JSON.stringify(prev)+'\n\n這一格（第 '+k+' 格）：\n'+JSON.stringify(f.final||f.raw)}],m:'claude-sonnet-5-5',effort:'low',max_tokens:2500,timeout:40000,task:'sbredo'});
      if(A!==a||A.my!==my)return;let o=null;try{o=parseAll(String(r&&r.text||''));}catch(e){}
      const nf=o&&okFrame(o.frame)?o.frame:null;
      if(!nf||(A.fi??0)>=k){log('分鏡','第 '+(k+1)+' 格重寫'+(nf?'來不及（已經播到）':'失敗'));return;}
      f.final=nf;log('分鏡','第 '+(k+1)+' 格重寫好了（'+((T()-t)/1000).toFixed(1)+' 秒）');if(k<A.sent)engCmd('extend',{title:A.title||'',frames:shown()}).then(r2=>onOv(r2,my,a)).catch(()=>{});
    }catch(e){log('分鏡','第 '+(k+1)+' 格重寫失敗');}}
  async function draw(job){mount();const id=++V15.n,my=++run;V15.busy++;try{GT.status('畫圖中…');}catch(e){}
    const prevA=A;if(prevA&&prevA.frames.length)H.push({q:prevA.q,says:prevA.frames.map(x=>(x.final||x.raw).say)});while(H.length>3)H.shift();
    A={q:String(job.req||''),my,frames:[],sent:0,title:'',done:false,fi:-1,t0:T()};const a=A;
    try{await waitReady();if(A!==a)return;
      const ctx=H.length?'\n\n畫面上剛才已經畫過（這次是接著講或換題；不要重畫一樣的，直接畫新的內容）：\n'+H.map(h=>'畫過：'+h.q.slice(0,120)+'\n旁白：'+h.says.join(' / ').slice(0,300)).join('\n'):'';
      const img=V15.imgFor?V15.imgFor(job.req):null;const user='要畫的內容（老師的要求）：\n'+A.q+ctx;
      const content=img?[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:img}},{type:'text',text:'（上面是學生上傳的照片）\n'+user}]:user;
      for(let tryN=0;tryN<2;tryN++){let seen=0;
        try{const r=await Claude.call({system:AP+FIRST+VOICE,messages:[{role:'user',content}],m:'claude-sonnet-5-5',effort:'low',max_tokens:6000,timeout:60000,task:'sbdraw',
            onText:(d,text)=>{if(A!==a)return;const s=scan(String(text||''));if(s.title)A.title=s.title;while(seen<s.frames.length){const f=s.frames[seen++];if(okFrame(f)){A.frames.push({raw:f});push(my);}}}});
          if(A!==a)return;
          try{const sp=parseAll(String(r&&r.text||''));if(sp.title)A.title=sp.title;(sp.frames||[]).slice(seen).forEach(f=>{if(okFrame(f))A.frames.push({raw:f});});push(my);}catch(e){if(!A.frames.length)throw e;}
          if(A.frames.length)break;throw new Error('沒有任何一格');
        }catch(e){if(A!==a)return;log('分鏡','寫分鏡出錯（'+String(e.message||e).slice(0,40)+'）'+(tryN||A.frames.length?'':'，重寫一次'));if(tryN||A.frames.length){if(!A.frames.length)try{GT.status('動畫沒畫成功','err');setTimeout(()=>{try{GT.status('');}catch(x){}},5000);}catch(x){}break;}}}
      A.done=true;V15.drawDoneT=Date.now();log('分鏡','寫完 '+((T()-A.t0)/1000).toFixed(1)+' 秒（'+A.frames.length+' 格）');try{GT.status('');}catch(e){}
    }finally{V15.busy--;void id;}}
  /* 畫板被清掉（回到首頁問候）時把分鏡畫面收起來 */
  setInterval(()=>{try{if(!ov||ov.style.display==='none'||!A||T()-A.t0<4000)return;const i=document.getElementById('idle');if(i&&!i.classList.contains('off')){ov.style.display='none';engCmd('stop').catch(()=>{});}}catch(e){}},800);
  return {draw};
})();
window.__sbv=SBV;
