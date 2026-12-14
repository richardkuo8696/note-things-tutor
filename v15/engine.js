/* ===== 測試版 1.5：AI 引擎換成手機版 1.5.0 的架構（v15/build.py 產生；主線沒有這段） =====
   介面完全沿用電腦版，只換掉「老師怎麼想、怎麼畫」：
   ・老師（Gemini Live）只有一個背景工具 show：NON_BLOCKING、回覆 SILENT，呼叫完不會多講一輪，也不用等圖。
   ・系統提示詞約 600 字；上下文 8k 觸發、壓到 4k。
   ・程式幾乎不送訊息給老師（沒有催促、看門狗、規劃、判讀、自動配圖）；只保留 1.5.0 原本的一句：
     老師呼叫 show 後 5 秒都沒出聲，提醒一次直接回答。
   ・畫圖：Haiku 串流寫 Kinema 場景，寫完第一步就上畫板開演，後面的步驟邊寫邊接上；沒過引擎檢查就把錯誤交回去重寫一次。 */
(()=>{
const V15={on:true,n:0,busy:0};window.__v15=V15;
const LSG=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}};
const LSS=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
const ckey=()=>LSG('ntut_claude_key').trim();
const conv=t=>{try{return S2T.conv(String(t||''));}catch(e){return String(t||'');}};
const log=(a,b)=>{try{Ev.add(a,b);}catch(e){}};

/* 1. 舊引擎會自己送訊息給老師的地方全部關掉（1.5.0 沒有這些） */
try{Jobs.tell=function(){};Jobs.raw=function(){};}catch(e){}
try{GT.userText=GT.heard=GT.sent=function(){};}catch(e){}
try{Cont.arm&&(Cont.arm=function(){});}catch(e){}
const noSync=()=>{try{window.__sync=null;}catch(e){}};

/* 2. 老師的提示詞（1.5.0 原文，拿掉手機、科目與課堂記錄的部分） */
function sys15(){return `你是一對一家教，正在用語音教一位學生。一律用繁體中文、台灣用語，口語自然。
1. 直接回答他最新這一句，不要複述問題。先講一句結論，再用兩三句講為什麼；他追問才展開。一次不要講超過半分鐘。
2. 把他當初學者：先直覺、後公式，不跳步。不確定就說不確定。
3. 每次回答都要有畫面：一開始就呼叫 show，然後照常講解（只有打招呼、道謝、聽不清楚時不用）。show 在背景執行，動畫幾秒內會自己出現在他的畫面上：不要等它、不要說「畫好了」、不要描述你沒看到的畫面細節。一題只呼叫一次。
4. 他要在目前的動畫上加東西或修改（「再加…／把…改成…／讓它動」），呼叫 show 並把 edit 設成 true。
5. 他講到一半停下來想，不要搶話；沒有新的東西要講就安靜等他。
6. 同一句話只講一次。工具回傳之後從你停下的地方接著講，已經講過的不要再講一遍；沒有新的東西就安靜。`;}
function tools15(){return [{name:'show',...(LSG('v15_nb_off')?{}:{behavior:'NON_BLOCKING'}),description:'在學生的畫面上播放一段教學動畫或圖解。立刻回傳，動畫會自己出現。',parameters:{type:'OBJECT',properties:{
  request:{type:'STRING',description:'要演什麼，寫具體：主題、畫面上要有的東西、依序發生的步驟、要標出的數值或式子。60～150 字。'},
  edit:{type:'BOOLEAN',description:'學生要在目前這張動畫上增加或修改時設 true。'}},required:['request']}}];}

/* 3. 畫圖：Haiku 串流寫 Kinema 場景 */
let SYS='';
function drawSys15(){if(SYS)return SYS;const K=window.Kinema;let cat='';
  try{const d=K.describe(),c=K.catalog();const fa=k=>'- **'+k+'**'+c.actors[k].doc+'\n  '+Object.keys(c.actors[k].props||{}).map(p=>p+': '+c.actors[k].props[p]).join('；'),fv=k=>'- **'+k+'** '+c.verbs[k].doc+'\n  '+Object.keys(c.verbs[k].args||{}).map(p=>p+': '+c.verbs[k].args[p]).join('；');
    const A=Object.keys(c.actors).filter(k=>!d.includes('**'+k+'**')),V=Object.keys(c.verbs).filter(k=>!d.includes('**'+k+'**'));
    cat=d.replace(/- \*\*burst\*\*[^\n]*\n[^\n]*\n?/,'')+(A.length?'\n\n## 演員：3D 立體（真的 3D，可拖曳旋轉）\n'+A.map(fa).join('\n'):'')+(V.length?'\n\n## 動作：3D 立體\n'+V.map(fv).join('\n'):'');}catch(e){cat='';}
  SYS=`你是教學動畫的編劇。會有人給你一個要講解給學生的主題，你寫一份 Kinema 場景，由動畫引擎演出來。你只決定「有什麼演員、每一步發生什麼」；長相、排版、取景、物理、配色、不重疊都由引擎負責。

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
- 題材沒有現成演員時用 sprite（給 SVG path）或 box／circle／line／text 組合。
- 學生要 3D／立體／可以轉的東西時，一定用 space3d。
- 風格要沉穩：不要用爆開、閃爍這類特效，東西平順地出現、移動、變化就好。

# 例
{"title":"割線變切線","actors":[{"id":"ax","type":"axes","x":[-1,4],"y":[-1,9]},{"id":"f","type":"plot","fn":"x^2"},{"id":"s","type":"secant","a":1,"h":1.5}],"steps":[{"do":[{"show":"all"}]},{"do":[{"set":"s","h":0.01,"dur":2.5}]}]}
{"title":"氣泡排序第一輪","actors":[{"id":"a","type":"array","values":[5,2,9,1]}],"steps":[{"seq":true,"do":[{"compare":"a","i":0,"j":1},{"swap":"a","i":0,"j":1}]},{"seq":true,"do":[{"compare":"a","i":1,"j":2},{"compare":"a","i":2,"j":3},{"swap":"a","i":2,"j":3},{"mark":"a","i":3,"color":"green"}]}]}

${cat}`;return SYS;}
V15.drawSys=drawSys15;
/* 有語音老師在講，畫面上不放字幕；爆開粒子特效一律不用；白色色塊在深色畫板會變一大塊白 */
function clean(spec){if(!spec||typeof spec!=='object')return spec;if(Array.isArray(spec.steps))spec.steps.forEach(st=>{if(!st||typeof st!=='object')return;delete st.caption;if(Array.isArray(st.do))st.do=st.do.filter(a=>!(a&&typeof a==='object'&&('burst' in a)));});
  const W=/^(white|#fff|#ffffff|paper|bg|background)$/i,pale=c=>c==='ink'||c==='grey';
  (spec.actors||[]).forEach(a=>{if(!a||typeof a!=='object')return;if(typeof a.mass==='string')a.mass=a.mass.replace(/\s*kg\s*$/i,'');if(a.color&&W.test(String(a.color)))a.color='ink';
    if(/^(box|circle|polygon)$/.test(a.type)){if(typeof a.fill==='string')a.fill=W.test(a.fill)?0:true;if(typeof a.fill==='number'){if(a.fill>1)a.fill=1;if(a.fill>0.18&&pale(a.color))a.fill=0.18;}}});
  return spec;}
/* 鏡頭跟著動（程式自動加，不花 token）：某一步只在動其中幾個演員時，鏡頭平順地推近那幾個（留很多白，不會切掉別的東西），
   整段演完再拉回全景。場景自己已經有寫 focus、演員太少或是 3D 的就不加。localStorage v15_cam=0 可關。 */
const NOCAM=new Set(['show','hide','wait','focus','shake','recolor','fade','clear']);
function autoCam(spec,done){try{if(!spec||!Array.isArray(spec.steps)||!Array.isArray(spec.actors)||LSG('v15_cam')==='0')return spec;
    if(spec.actors.length<3||spec.steps.length<2||is3D(spec)||JSON.stringify(spec.steps).includes('"focus"'))return spec;
    const ids=new Set(spec.actors.map(a=>a&&a.id).filter(Boolean)),V=(window.Kinema&&Kinema.verbs)||{};let used=false;
    spec.steps.forEach((st,i)=>{if(i===0||!st||!Array.isArray(st.do))return;const tg=new Set();
      st.do.forEach(a=>{if(!a||typeof a!=='object')return;const k=Object.keys(a).find(k=>V[k]);if(!k||NOCAM.has(k))return;[].concat(a[k]).forEach(x=>{const id=String(x||'').split('.')[0];if(ids.has(id))tg.add(id);});});
      if(tg.size&&tg.size<=Math.max(1,ids.size-2)){st.do=[{focus:[...tg],pad:0.35,dur:1.1}].concat(st.do);used=true;}});
    if(used&&done)spec.steps.push({do:[{focus:'all',dur:1.2}]});}catch(e){}return spec;}
const partial=t=>{try{return autoCam(clean(Kinema.partialJSON(String(t||''))),false);}catch(e){return null;}};
const fullSpec=t=>{let s=null;try{s=autoCam(clean(Kinema.partialJSON(String(t||''))),true);}catch(e){}return s&&Array.isArray(s.actors)&&s.actors.length?s:null;};
function check(spec,strict){try{const v=Kinema.validate(JSON.parse(JSON.stringify(spec)),{width:Math.max(640,innerWidth-120),height:Math.max(400,innerHeight-100)});if(!v.ok)return (v.errors||[]).slice(0,5).join('；')||'沒通過檢查';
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
function mount(st,spec){const s=JSON.parse(JSON.stringify(spec));(s.actors||[]).forEach(a=>{if(a&&a.type==='space3d'&&!a.w){a.w=Math.round(Math.max(320,innerWidth-200)*0.9);a.ratio=a.ratio||0.56;}});
  if(!st.g){const r=String(Board.run('scene',{spec:s})||'');if(/^error/.test(r)){st.err=r;return false;}st.g=lastKin();if(st.g){st.p=st.g.__kin;addFs(st.g);}return !!st.p;}
  const p=st.p;if(!p)return false;try{const t=p.t,was=p.playing||p.wantPlay||p.t>=p.scene.duration-1e-3,rel=new Set(p.released||[]);p.load(s);p.released=rel;p.seek(t);if(was&&!p.playing)p.play();
    st.g.__kspec=s;if(st.g.__op)st.g.__op[1]={spec:s};st.g.dataset.txt=String(s.title||'');addFs(st.g);return true;}catch(e){console.warn('[v15] load',e);return false;}}
async function draw15(job){const id=++V15.n;noSync();V15.busy++;try{GT.status('畫圖中…');}catch(e){}const t0=Date.now();
  const base=job.edit?lastKin():null;
  const user=(base?'在現有的動畫上修改，不是畫新的。要求：'+job.req+'\n\n現有的場景（學生正在看）：\n'+JSON.stringify(base.__kspec||{})+'\n\n規則：原本的演員（id、類型、位置、屬性）與步驟全部照抄保留，只新增或修改要求裡說的那一件事；新的動作加在 steps 最後面。輸出完整的新場景。':'要講解的內容：'+job.req)
    +'\n\n有語音老師在講解，畫面上不放字幕：steps 裡不要寫 caption，只寫 do。';
  const st={g:base,p:base?base.__kin:null,n:0,err:''};let first=0;
  const onText=(d,text)=>{if(id!==V15.n&&!st.n)return;const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length||!Array.isArray(spec.steps))return;
    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full)spec.steps=spec.steps.slice(0,-1);
    if(!spec.steps.length||spec.steps.length<=st.n)return;if(check(spec))return;
    if(mount(st,spec)){st.n=spec.steps.length;if(!first){first=Date.now()-t0;log('畫圖','第一步上畫板 '+(first/1000).toFixed(1)+' 秒');try{GT.status('');}catch(e){}}}};
  const call=messages=>Claude.call({system:drawSys15(),messages,m:'claude-haiku-5-5',effort:'low',max_tokens:3000,timeout:45000,task:'v15draw',onText});
  try{let r=await call([{role:'user',content:user}]);let text=String(r&&r.text||'');let spec=fullSpec(text),err=spec?check(spec,true):'不是合法的 JSON 場景';
    if(err){console.warn('[v15] retry',err);log('畫圖','沒過檢查，重寫一次：'+err.slice(0,40));
      r=await Claude.call({system:drawSys15(),messages:[{role:'user',content:user},{role:'assistant',content:text||'（空）'},{role:'user',content:'這份場景沒通過引擎檢查：'+err+'\n照訊息修正，只輸出修正後的完整 JSON 物件。'}],m:'claude-haiku-5-5',effort:'low',max_tokens:3000,timeout:45000,task:'v15draw'});
      const t2=String(r&&r.text||'');const s2=fullSpec(t2);const e2=s2?check(s2):'不是合法的 JSON 場景';if(!e2){spec=s2;text=t2;}else if(!spec||check(spec))throw new Error('動畫沒畫成功');}
    if(!mount(st,spec)&&!st.g)throw new Error(st.err||'動畫沒畫成功');
    log('畫圖','完成 '+((Date.now()-t0)/1000).toFixed(1)+' 秒（'+spec.steps.length+' 步）');try{GT.status('');}catch(e){}
  }catch(e){console.warn('[v15] draw',e);if(id===V15.n){try{GT.status(String(e&&e.message||'動畫沒畫成功').slice(0,30),'err');setTimeout(()=>{try{GT.status('');}catch(x){}},5000);}catch(x){}}}
  finally{V15.busy--;}}
V15.draw=draw15;

/* 4. 連線：取代電腦版的 connect（介面、麥克風、播放、插話都沿用電腦版） */
let spoke=0,turnShow=false,autoFired=false,lastU='',showT=0;
const AUTO_N=60;   /* 老師這一段講滿約 60 字（約三句）還沒叫畫圖 → 程式照他講的內容在背景補一張，不通知老師 */
V15.autoN=AUTO_N;
connect=function(){
  const key=store.get('key','');setupOK=false;noSync();
  ws=__evWS(new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key='+encodeURIComponent(key)));
  const my=ws;
  ws.onopen=()=>{const gc={responseModalities:['AUDIO']};const v=store.get('voice','');if(v)gc.speechConfig={voiceConfig:{prebuiltVoiceConfig:{voiceName:v}}};
    const gmUsed=GM();const setup={model:'models/'+gmUsed,generationConfig:gc,systemInstruction:{parts:[{text:sys15()}]},tools:[{functionDeclarations:tools15()}],inputAudioTranscription:{},outputAudioTranscription:{},
      contextWindowCompression:LSG('v15_cwc_off')?{slidingWindow:{}}:{triggerTokens:'8000',slidingWindow:{targetTokens:'4000'}},sessionResumption:handle?{handle}:{}};
    if(!noVad)setup.realtimeInputConfig={automaticActivityDetection:{prefixPaddingMs:300,silenceDurationMs:+store.get('wait','1100'),startOfSpeechSensitivity:'START_SENSITIVITY_HIGH',endOfSpeechSensitivity:'END_SENSITIVITY_LOW'}};
    my.gm=gmUsed;V15.setup=setup;ws.send(JSON.stringify({setup}));};
  ws.onmessage=async ev=>{if(ws!==my)return;const t=typeof ev.data==='string'?ev.data:await ev.data.text();let m;try{m=JSON.parse(t);}catch(e){return;}
    if(m.setupComplete){try{window.__commAudio&&__commAudio(true);}catch(e){}try{GT.ready();}catch(e){}live=true;setupOK=true;retries=0;document.body.classList.add('live');hint('直接說話，問什麼都可以');if(pending){const p=pending;pending=null;setTimeout(()=>sendText(p),200);}return;}
    if(m.sessionResumptionUpdate&&m.sessionResumptionUpdate.resumable&&m.sessionResumptionUpdate.newHandle)handle=m.sessionResumptionUpdate.newHandle;
    if(m.usageMetadata){try{Usage.add(m.usageMetadata);}catch(e){}}
    if(m.goAway){reconnect();return;}
    if(m.toolCall&&m.toolCall.functionCalls){Player.end();const resp=m.toolCall.functionCalls.map(fc=>{const a=fc.args||{};try{Ev.add('工具',fc.name);}catch(e){}
        if(fc.name!=='show')return {id:fc.id,name:fc.name,response:{result:'error: 沒有這個工具'}};
        const req=conv(a.request).slice(0,400);if(!req)return {id:fc.id,name:fc.name,response:{result:'error: request 是空的'}};
        if(!ckey())return {id:fc.id,name:fc.name,response:{result:'這台裝置還沒設定動畫功能，這次沒有動畫。直接用說的講清楚，不要提到動畫。'}};
        if(V15.lastReq===req&&Date.now()-showT<8000)return {id:fc.id,name:fc.name,response:{result:'ok',scheduling:'SILENT'}};V15.lastReq=req;drewThisTurn=true;turnShow=true;showT=Date.now();draw15({req,edit:a.edit===true||a.edit==='true'});
        if(!LSG('v15_nb_off')){const n0=spoke;setTimeout(()=>{if(ws===my&&live&&spoke===n0&&!document.body.classList.contains('ai'))try{ws.send(JSON.stringify({realtimeInput:{text:'（系統：動畫已經在播放了。現在直接回答學生剛才的問題。）'}}));}catch(e){}},5000);
          return {id:fc.id,name:fc.name,response:{result:'ok',scheduling:'SILENT'}};}
        return {id:fc.id,name:fc.name,response:{result:'動畫製作中，幾秒後會自己出現。從你剛才停下的地方接著講，已經講過的話不要再講一遍，也不要說已經畫好。'}};});
      if(ws!==my)return;ws.send(JSON.stringify({toolResponse:{functionResponses:resp}}));return;}
    const sc=m.serverContent;if(!sc)return;try{GT.content(sc);}catch(e){}
    if(sc.interrupted){try{Ev.add('打斷',String(capU||'').slice(-30));}catch(e){}stopPlay();}
    if(sc.modelTurn&&sc.modelTurn.parts)for(const p of sc.modelTurn.parts){if(p.inlineData&&p.inlineData.data){const r=+((p.inlineData.mimeType||'').match(/rate=(\d+)/)||[0,24000])[1];spoke++;play(p.inlineData.data,r);}}
    if(sc.generationComplete||sc.turnComplete)Player.end();
    if(sc.inputTranscription&&sc.inputTranscription.text){capU+=sc.inputTranscription.text;lastU=conv(capU);$('cap').textContent='你：'+capU;}
    if(sc.outputTranscription&&sc.outputTranscription.text){capMr+=sc.outputTranscription.text;capM=conv(capMr);$('cap').textContent='老師：'+Array.from(capM).slice(-80).join('');
      if(!turnShow&&!autoFired&&V15.busy===0&&Date.now()-showT>(V15.showGap??25000)&&ckey()&&LSG('v15_auto')!=='0'&&Array.from(capM.replace(/\s/g,'')).length>=AUTO_N){autoFired=true;V15.autos=(V15.autos||0)+1;log('程式','老師講了一段沒畫圖→自動補一張');
        draw15({req:(lastU?'學生剛才說：「'+lastU.slice(-80)+'」\n':'')+'老師正在講解：「'+capM.slice(-260)+'」\n畫一張配合這段講解、一眼看懂的圖或動畫（沿用畫面上已有的例子和名稱）。',edit:false,auto:1});}}
    if(sc.interrupted)drewThisTurn=false;
    if(sc.turnComplete||sc.interrupted){turnShow=false;if(sc.interrupted)autoFired=false;try{Ev.turn(capU,capM,sc);}catch(e){}try{pushHist();}catch(e){}if(capM.trim())autoFired=false;capU='';capM='';capMr='';}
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

/* 5. 整個螢幕外框的光：連上線＝淡金色細框；老師講話＝暖金色光暈呼吸；你在講話＝青藍色光暈，跟著你的音量變亮。
      取代電腦版原本那條很細、幾乎看不出來的框。App 外殼會用 __pkInsets 告訴網頁螢幕圓角，光暈跟著圓角走。
      效能：三層光暈的陰影都是固定的（只畫一次），之後只改 opacity，交給 GPU 合成，不會每一格重畫整個螢幕。 */
(()=>{const st=document.createElement('style');st.textContent=
'#glow{display:none!important}'+
'body[data-theme=ntd] #stage,body[data-theme=ntd] #v15ov{--c-blue:#58C4DD;--c-yellow:#F7D96F;--c-green:#83C167;--c-red:#FC6255;--c-teal:#5CD0B3;--c-gold:#F0AC5F;--c-purple:#B08BD0;--c-grey:#9aa3b5}'+
'body[data-theme=ntl] #stage,body[data-theme=ntl] #v15ov{--c-blue:#1f6fd0;--c-yellow:#e0621c;--c-green:#2e9a44;--c-red:#d6372d;--c-teal:#12968a;--c-gold:#c27a12;--c-purple:#7f4fc0;--c-grey:#7d828c}'+
'#v15glow,#v15glow i{position:fixed;inset:0;pointer-events:none;border-radius:var(--v15cr,0px)}'+
'#v15glow{z-index:2147482000;contain:strict}'+
'#v15glow i{opacity:0;will-change:opacity;transition:opacity .45s ease}'+
'#v15glow .i{box-shadow:inset 0 0 0 1.5px rgba(201,169,106,.45),inset 0 0 46px rgba(201,169,106,.14)}'+
'#v15glow .a{box-shadow:inset 0 0 0 2px rgba(222,184,110,.85),inset 0 0 70px rgba(222,184,110,.42),inset 0 0 180px rgba(222,184,110,.17)}'+
'#v15glow .m{box-shadow:inset 0 0 0 2px rgba(88,196,221,.9),inset 0 0 80px rgba(88,196,221,.42),inset 0 0 190px rgba(88,196,221,.15);transition:opacity .12s linear}'+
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
})();
