/* 拍照解題模式（12/15 Richard：手機版專為解題加強；同日回報「解不出來、幾步後就錯、一下子就忘記我給他什麼、UI 很醜」後改版）
   他傳一張題目照片 → 先演題目情境（讀題中）→ 較強的模型把整題解好並自己代回驗算 → 之後每一步的文字和動畫都直接用這份驗算過的解法，
   畫圖時數字照抄不准重算；老師（語音 Gemini／無語音文字模型）只負責判斷他的回答、陪他想。提示一次一個，等他回答或按鍵才往下。

   改版重點（第 1 版的問題 → 這版的做法）：
   ・解不出來：強模型最多只能輸出 4000 字、被截斷就整份作廢、不重試 → 給足輸出、先在 work 欄算完並驗算、失敗自動重試一次。
   ・幾步後就錯：步驟交給老師自己講，老師（無語音後面幾輪是快模型、看不到照片）和畫圖模型都會自己重算 →
     「下一步／提示／答案」由程式直接拿驗算過的那一步：無語音直接顯示文字＋畫圖；語音把那一步交給老師用口語講。
   ・忘記題目：照片只在第一句給模型看、語音 2～3 分鐘就壓縮 → 解題期間每一輪（文字模型的提示詞、語音每次推進）都帶題目全文、
     已知、目前第幾步；他問到圖、原題、看不清楚時再把照片附上。
   ・UI：大卡片加四個框框鍵 → 輸入框上方一排細進度點＋三個小膠囊鍵（提示、下一步、答案）＋結束小叉。

   掛鉤（不改 engine.js）：window.__agImg（上傳）、__agent.sys/tools/has/call（語音老師的規則與 solve_step 工具）、
   agent.js 文字老師（TSYS 呼叫 __solve.tsys()、工具 __solve.ttools()／ttool()、附圖 __solve.imgFor()）、
   V15.shapeNote（解題時畫圖放慢、數字照抄）、V15.botRes（畫板讓出解題列高度）。localStorage solve_off=1 整個關掉。 */
(()=>{
const LSG=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}};
if(LSG('solve_off')==='1')return;
const S={on:false,state:'',plan:null,img:'',t:0,gen:0,hints:0,cur:0,wait:null,title:''};window.__solve=S;
const NV=()=>!!(window.__quiet&&__quiet.on);
const log=(a,b)=>{try{window.Ev&&Ev.add(a,b);}catch(e){}try{console.log('[solve]',a,b||'');}catch(e){}};
const ckey=()=>LSG('ntut_claude_key').trim();
const conv=t=>{try{return window.S2T?S2T.conv(String(t||'')):String(t||'');}catch(e){return String(t||'');}};
const T=()=>window.__agent&&__agent.Text;
const tell=t=>{try{window.__qtell&&__qtell(t);}catch(e){}};
const live=()=>{try{const q=window.__qlive&&__qlive();return !!(q&&q.live);}catch(e){return false;}};

/* ---------- 1. 背景解題（較強的模型）：先算完、代回驗算，再整理成提示與步驟 ---------- */
const SOLVER='你是很細心的解題老師。學生拍了一張照片。先判斷它是不是一道要解的題目（計算題、應用題、選擇題、填充、證明、作圖、閱讀理解題都算；講義內容、筆記、單純的圖片、課表、生活照片都不算）。\n'
 +'只輸出一個 JSON 物件，不要其他文字，欄位依照下面的順序寫：\n'
 +'{"problem":true或false,"title":"10 字內的題目名稱","statement":"把題目逐字完整抄一次（含所有數值、單位、選項、圖上標的數字；有好幾小題就全部列出）","given":["已知條件，一條一句"],"find":"要求什麼",'
 +'"work":"你自己的完整計算：一步一步算，每一步都寫出代入的數字與結果、檢查單位","verify":"把答案代回題目或用另一種方法再算一次，寫出驗算過程與結論（對或錯；錯就回 work 重算再寫）",'
 +'"hints":["提示 1：只點出方向或該用的觀念，不給算式","提示 2：給出關鍵式子或第一步怎麼列","提示 3：幾乎做到最後一步，但不說出答案"],'
 +'"steps":[{"say":"這一步要講的內容（口語、50 字內、一個動作就好，數字要跟 work 一致）","show":"這一步要畫的動畫（60～120 字：畫面上的東西、依序發生的動作、要標的數值與算式，數值與算式要完整寫出，跟 work 一致）","ask":"講完這步要問學生的一個小問題（20 字內，可空白）"}],'
 +'"answer":"最後答案（含單位；有好幾小題就分別寫）","pitfall":"這題最容易錯的地方，一句話"}\n'
 +'規則：\n- 不是題目就只輸出 {"problem":false,"title":"照片內容 10 字內"}，立刻結束。\n- 一律繁體中文（台灣用語）；式子用一般文字寫（例如 v² = v0² + 2as），不要 LaTeX、不要 Markdown。\n'
 +'- steps 3～7 步，每步只做一件事，照順序從題目情境一路做到答案；第一步是把題目描述的情境演出來（只放題目給的東西，未知量標問號）。最後一步一定是寫出答案。\n'
 +'- 有好幾小題時，steps 依小題順序排，每步的 say 開頭標小題號。\n- 看不清楚的字或數值，在 statement 裡用「（看不清楚）」標出來，不要自己編。\n- work 與 verify 一定要算完再寫 hints 和 steps；steps、hints、answer 裡的每個數字都要和驗算過的 work 一致。';
function pj(t){t=String(t||'');const a=t.indexOf('{');if(a<0)return null;let s=t.slice(a);const b=s.lastIndexOf('}');if(b<0)return null;s=s.slice(0,b+1);try{return JSON.parse(s);}catch(e){}try{return JSON.parse(s.replace(/,\s*([}\]])/g,'$1'));}catch(e){}try{return window.__mixJ?window.__mixJ(s):null;}catch(e){return null;}}
function clean(p){['title','statement','find','answer','pitfall','work','verify'].forEach(k=>{if(p[k]!=null)p[k]=conv(p[k]);});
  p.given=(Array.isArray(p.given)?p.given:p.given?[p.given]:[]).map(conv);
  p.hints=(Array.isArray(p.hints)?p.hints:[]).map(conv).filter(Boolean).slice(0,4);
  p.steps=(Array.isArray(p.steps)?p.steps:[]).filter(x=>x&&(x.say||x.show)).map(x=>({say:conv(x.say||''),show:conv(x.show||''),ask:conv(x.ask||'')})).slice(0,8);return p;}
async function solve(img,note){const my=++S.gen;S.plan=null;S.state='solving';S.img=img;S.t=Date.now();S.hints=0;S.cur=0;S.early=false;S.title='';
  let done=null;S.wait=new Promise(r=>done=r);
  if(!ckey()||!(window.__claude&&__claude.call)){S.state='';done(null);return;}
  const onText=(d,text)=>{if(my!==S.gen||S.early)return;const m=/"problem"\s*:\s*(true|false)/.exec(text);if(!m)return;
    if(m[1]==='false'){S.early=true;return;}const tm=/"title"\s*:\s*"([^"]{1,40})"/.exec(text);if(!tm)return;S.early=true;start(conv(tm[1]));};
  const ask=()=>__claude.call({system:SOLVER,messages:[{role:'user',content:[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:img}},{type:'text',text:'這是學生剛拍的照片。'+(note?'他說：'+String(note).slice(0,200):'')}]}],m:'claude-sonnet-5-5',effort:'medium',max_tokens:16000,timeout:150000,task:'solve',onText});
  let p=null,err='';
  for(let k=0;k<2&&!p;k++){try{const r=await ask();if(my!==S.gen)return;p=pj(r&&r.text);if(p&&p.problem===true){clean(p);if(!p.steps.length||!p.answer){err='解法不完整';p=null;}}else if(p&&p.problem===false)break;else{err='解法格式不對';p=null;}}
    catch(e){if(my!==S.gen)return;err=String(e&&e.message||e);p=null;}
    if(!p&&k===0)log('解題','第一次沒解好（'+err.slice(0,30)+'），重解一次');}
  if(my!==S.gen)return;
  if(!p||p.problem!==true){S.state=p?'':'fail';log('解題',p?'不是題目：'+(p.title||''):'背景解題失敗：'+err.slice(0,40));
    if(!p){if(!S.on)start('');bar();if(talk('這題我沒解出來。可以重拍清楚一點，或直接把題目念給我聽。',{wait:1}));else if(NV())say('這題我沒解出來，可以重拍清楚一點，或直接打字告訴我題目。');}else{if(S.on)stop(true);if(NV())say('收到照片了，想問它什麼？');}done(null);return;}
  S.plan=p;S.state='ready';if(!S.on)start(p.title);log('解題','解好了：'+p.steps.length+' 步、'+p.hints.length+' 個提示（已驗算）');done(p);
  /* 解好了：開始讀題（情境動畫在上傳時已經先畫了，這裡只問第一個引導問題） */
  const q='這題要求'+(p.find||'答案')+'。你覺得要先從哪裡下手？';
  if(talk('這題我算好了。'+q,{wait:1,ask:'你覺得要先從哪裡下手？'}));
  else if(NV()){say(q);}
  else if(live())tell('（系統：這題的解題資料準備好了。'+core()+'\n現在用一兩句口語說題目在講什麼、要求什麼，再問他「你覺得要先從哪裡下手？」，然後停下來等他。不要呼叫 show，也不要解。）');
  bar();}

/* ---------- 2. 一步一步：由程式拿驗算過的那一步 ---------- */
/* 12/22 夜（MIX A）：以前按「下一步」同時叫兩個 AI：一個照步驟畫圖、一個照步驟講話，兩份內容各寫各的，圖和聲音對不起來，還要等 3～5 秒。
   現在 MIX A 有 window.__solveSay（beta/bridge.js）：驗算過的那句話直接用老師的聲音念，畫圖的只畫那一步、一格。沒有 __solveSay 的頁面照舊。 */
const talk=(t,o)=>{try{return !!(window.__solveSay&&window.__solveSay(t,o||{}));}catch(e){return false;}};
const NUM='\n\n（解題第 {k} 步：畫面上所有數值和算式一律照上面寫的抄，不要自己重算或改數字。）';
function draw(req,k){try{window.__v15draw&&__v15draw(req+NUM.replace('{k}',k),false);}catch(e){console.warn('[solve] draw',e);}}
function say(t){try{const x=T();if(x&&x.put){x.put(t);try{x.hist.push({role:'assistant',content:t});if(x.hist.length>16)x.hist.splice(0,x.hist.length-16);}catch(e){}}}catch(e){}}
function core(){const p=S.plan;if(!p)return '';return '題目：'+p.statement+(p.given.length?'；已知：'+p.given.join('、'):'')+'；求：'+(p.find||'')+'。';}
function full(){const p=S.plan;if(!p)return '';return core()+'\n提示（由淺到深）：'+p.hints.map((h,i)=>' '+(i+1)+'. '+h).join('')
  +'\n解法：'+p.steps.map((s,i)=>' 第 '+(i+1)+' 步：'+s.say).join('')+'\n答案：'+p.answer+(p.pitfall?'\n易錯：'+p.pitfall:'');}
function progress(){const p=S.plan;if(!p)return '';return '目前進度：已給 '+S.hints+'/'+p.hints.length+' 個提示、已講 '+S.cur+'/'+p.steps.length+' 步'+(S.cur>=p.steps.length?'（答案已講完）':'，下一步是第 '+(S.cur+1)+' 步：'+p.steps[S.cur].say)+'。';}
/* 動作：hint／next／answer；回傳要說的話（給工具用）。按鍵時：無語音直接顯示，語音交給老師講 */
function act(k,from){const p=S.plan;S.t=Date.now();const btn=from==='btn'||from==='say';
  const out=(m,v,o)=>{if(S.lead){m=S.lead+m;S.lead='';}if(btn){if(talk(m,Object.assign({k,from},o)));else if(NV())say(m);else if(live())tell(v);}};
  if(!p){const m=S.state==='solving'?'還在解這題，再等我幾秒。':'這題我沒解出來，可以重拍清楚一點，或直接打字告訴我題目。';out(m,'（系統：學生按了按鍵，但解題資料'+(S.state==='solving'?'還在準備':'沒準備好')+'。用一句話跟他說「'+m+'」。）');return {result:m};}
  if(k==='hint'){if(S.hints>=p.hints.length)k='next';else{const h=p.hints[S.hints++];bar();
    out('提示 '+S.hints+'：'+h,'（系統：學生按了「提示」。'+core()+'\n用口語給他這個提示，不要多講、不要說答案：「'+h+'」說完停下來等他想。）',{ask:''});
    return {result:'提示 '+S.hints+'：'+h,note:'只講這個提示，說完停下來等他。不要說答案。'};}}
  if(S.cur>=p.steps.length){S.auto=false;const m='答案是 '+p.answer+'。'+(p.pitfall?'要小心：'+p.pitfall:'');out(m,'（系統：學生要看答案。用口語說：'+m+'）');return {result:m};}
  if(k==='answer')S.auto=true;
  const i=S.cur++,st=p.steps[i],mix=btn&&!!window.__solveSay;bar();if(st.show&&!mix)draw(st.show,i+1);
  const last=S.cur>=p.steps.length;const sy=/[。！？.!?]$/.test(st.say)?st.say:st.say+'。';const m=sy+(last?'答案：'+p.answer+'。':(st.ask&&!S.auto?st.ask:''));
  out(m,'（系統：學生按了「'+(k==='answer'?'答案':'下一步')+'」。'+core()+'\n現在講第 '+(i+1)+'/'+p.steps.length+' 步，畫面正在畫這一步（不要呼叫 show）。用口語講這一步，數字照這裡：「'+st.say+'」'+(last?'再說答案：'+p.answer+'。':(st.ask&&!S.auto?'講完問他：「'+st.ask+'」然後停下來等他。':'講完停一下。'))+'）',{ask:last||S.auto?'':st.ask||'這一步可以嗎？',tail:last?(p.pitfall?'要小心：'+p.pitfall.replace(/[。]+$/,'')+'。':'')+'要不要再來一題類似的？':S.auto||st.ask?'':'這一步可以嗎？'});if(st.show&&mix)draw(st.show,i+1);
  clearTimeout(S.autoT);if(S.auto&&!last&&window.__solveIdle&&window.__solveIdle(()=>{if(S.auto&&S.on)act('answer','btn');}));else if(S.auto&&!last)S.autoT=setTimeout(()=>{if(S.auto&&S.on)act('answer','btn');},NV()?9000:16000);else S.auto=false;
  return {result:'第 '+(i+1)+'/'+p.steps.length+' 步：'+st.say+(last?' 答案：'+p.answer:''),note:'畫面正在畫這一步（不要再呼叫 show）。用口語講這一步，數字照這裡，講完'+(last?'說答案。':'問他懂不懂就停下來等他。')};}

/* ---------- 3. 給老師的規則 ---------- */
const RULE='\n\n【拍照解題】他傳來的照片如果是一道要解的題目，而且他沒有說要做別的，就進入解題模式，放慢節奏、一次一小步：\n'
 +'1. 讀題：照片剛傳來時，用一兩句說你看到的題目在問什麼，說「我先把這題整理一下」，不要解、不要說答案（題目情境的動畫系統會自己畫，不用呼叫 show）。\n'
 +'2. 解題資料（系統用較強的模型解好並驗算過）會給你；之後所有數字、步驟、答案都以它為準，不要自己重算或改數字。\n'
 +'3. 陪他想：他說出想法或答案時，對照解題資料判斷；對就具體稱讚一句、引導下一步；錯就說哪裡不對、為什麼。要給提示、講下一步、講答案時呼叫 solve_step（hint／next／answer），程式會拿驗算過的那一步並畫好動畫，你照它回傳的內容用口語講，講完停下來等他。\n'
 +'4. 他沒說不會或要答案前，不要自己把解法講完。題目照片不要交給助理處理。';
S.sysVoice=()=>RULE;
S.tsys=()=>{let s=RULE.replace('（題目情境的動畫系統會自己畫，不用呼叫 show）','');
  if(S.on&&S.plan)s+='\n\n【目前這題】（驗算過的解題資料，只給你看：不要整段貼出來，判斷他的回答以這裡為準，不要自己重算）\n'+full()+'\n'+progress()+'\n他問的是這題就繼續這題；要推進就呼叫 solve_step，不要自己講下一步或畫新圖。';
  else if(S.on)s+='\n\n（這題的解題資料還在準備中：先說你看到的題目、問他想怎麼做，不要自己急著解。）';return s;};
const TOOL={name:'solve_step',description:'解題模式中要給提示、講下一步、或講答案時呼叫：程式拿驗算過的那一步、畫好動畫，回傳你要講的內容。',parameters:{type:'OBJECT',properties:{action:{type:'STRING',description:'hint（給下一個提示）、next（講下一步）、answer（他要看答案：從目前這步一路講到答案）、check（只拿題目、解法與進度來判斷他的回答）'}},required:['action']}};
async function step(a){const k=String(a&&a.action||'check');
  if(!S.on&&!S.plan&&!S.wait)return {result:'目前沒有在解的題目。照平常方式回答。'};
  if(!S.plan&&S.wait)await Promise.race([S.wait,new Promise(r=>setTimeout(r,30000))]);
  if(!S.plan)return {result:'解題資料還沒好。先問他怎麼想，不要自己解、不要說答案。'};
  if(k==='check')return {result:full()+'\n'+progress(),note:'對照這裡判斷他的回答，不要自己重算。不要提到解題資料或工具。'};
  return act(k==='answer'||k==='hint'?k:'next','tool');}
S.ttools=()=>S.on?[{name:'solve_step',description:TOOL.description,input_schema:{type:'object',properties:{action:{type:'string',enum:['hint','next','answer','check'],description:TOOL.parameters.properties.action.description}},required:['action']}}]:[];
S.ttool=async(name,input)=>{if(name!=='solve_step')return null;const r=await step(input||{});return r.result+(r.note?'\n（'+r.note+'）':'');};
/* 他問到圖、原題、看不清楚時，把照片再附給文字老師 */
S.imgFor=t=>S.on&&S.img&&/圖|照片|原題|看不清|第.小題|選項/.test(String(t||''))?S.img:'';

/* 語音老師：系統提示＋工具（包 __agent 的掛鉤；engine.js 連線時會把它們加進去） */
(function hookAgent(k){const A=window.__agent;if(!A||!A.sys){if(k<40)setTimeout(()=>hookAgent(k+1),250);return;}
  const sys0=A.sys,tools0=A.tools,has0=A.has,call0=A.call;
  A.sys=()=>sys0()+S.sysVoice();A.tools=()=>tools0().concat([TOOL]);A.has=n=>n==='solve_step'||has0(n);
  A.call=(fc,a)=>fc.name==='solve_step'?step(a).then(r=>({id:fc.id,name:fc.name,response:r})).catch(e=>({id:fc.id,name:fc.name,response:{result:'error: '+(e&&e.message||e)}})):call0(fc,a);})(0);

/* ---------- 4. 上傳照片 ---------- */
const isAnswer=t=>/作答|批改|紙飛機/.test(t),isDoc=t=>/PDF《|講義《|《[^》]+\.(pdf|docx?|pptx?|txt)》/i.test(t);
const SCENE='把照片裡這道題目描述的情境用動畫演出來：題目給的物體、數值、條件都標出來，要求的量標問號。只演題目本身，不要畫解法或答案。';
(function hookImg(k){const g0=window.__agImg;if(typeof g0!=='function'){if(k<40)setTimeout(()=>hookImg(k+1),250);return;}
  window.__agImg=function(items){let imgs=[],txt='';try{(items||[]).forEach(it=>{if(it&&it.v)imgs.push(it.v);else if(it&&it.t)txt+=it.t;});}catch(e){}
    /* 講義整理完的那句「問他要從哪一頁開始」：剛傳的是題目就不送（會打斷解題節奏） */
    if(!imgs.length&&(S.on||S.state==='solving')&&Date.now()-S.t<180000&&/講義整理好了|講義已建本機/.test(txt)){log('解題','略過講義整理通知');return true;}
    const go=imgs.length>=1&&imgs.length<=3&&!isAnswer(txt)&&!isDoc(txt);
    if(go){const G='如果是一道題目就照【拍照解題】的方式：用一兩句說題目在問什麼，說「我先把這題整理一下」就停，不要解';
      try{(items||[]).forEach(it=>{if(it&&it.t&&!it.v)it.t=String(it.t).replace('再問我要講解、解題，還是用動畫重畫',G+'；不是題目才問我要講解還是用動畫重畫').replace('（用一句話跟我說收到了，問我要從哪裡開始。）','（'+G+'；不是題目就用一句話跟我說收到了，問我要從哪裡開始。）');});}catch(e){}
      solve(imgs[0]);}
    const r=g0.apply(this,arguments);
    /* MIX A：老師讀題那一段自己會邊畫邊講題目情境，不用另外再畫一張沒聲音的（會被蓋掉） */
    if(go&&(r||!window.__solveSay))setTimeout(()=>{if(S.state==='solving'||S.on)draw(SCENE,1);},50);
    /* 無語音模式：不用等他打字，顯示讀題中；解好之後程式自己問第一個引導問題（照片留在解題資料裡，不另外送給文字老師） */
    if(go&&r&&NV()){try{const x=T();if(x)x.img=null;}catch(e){}say('讀題中…');}
    return r;};})(0);

/* ---------- 5. 解題期間畫圖放慢、只畫這一步 ---------- */
(function hookDraw(k){const V=window.__v15;if(!V||!V.shapeNote){if(k<40)setTimeout(()=>hookDraw(k+1),250);return;}
  const n0=V.shapeNote;V.shapeNote=function(){let s='';try{s=n0.apply(this,arguments)||'';}catch(e){}
    if((S.on||S.state==='solving')&&Date.now()-S.t<30*60000)s+='\n\n這是解題模式（學生正在一步一步解一道題目）：節奏放慢，讓他看得清楚。每個動作的 dur 設 1.5～2.5 秒，同一步的東西用 "seq": true 一樣一樣出現；只畫這次要求的內容，不要先畫出後面的步驟或答案。要求裡寫的數值與算式照抄，不要自己算、不要改。';
    return s;};
  const b0=V.botRes;V.botRes=function(){let v=0;try{v=b0.apply(this,arguments)||0;}catch(e){}try{const el=document.getElementById('solveBar');if(el&&el.classList.contains('on')&&V.mob){const r=el.getBoundingClientRect();if(r.height>4)v+=Math.round(r.height+6);}}catch(e){}return v;};})(0);

/* ---------- 6. 解題列：細進度點＋三個小膠囊鍵＋結束小叉 ---------- */
const ICON={
  hint:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>',
  next:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12"/><path d="M13 6l6 6-6 6"/></svg>',
  answer:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  end:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>'};
function el(){let b=document.getElementById('solveBar');if(b)return b;b=document.createElement('div');b.id='solveBar';b.setAttribute('role','toolbar');b.setAttribute('aria-label','解題');
  b.innerHTML='<div class="sbDots" aria-hidden="true"></div><span class="sbStage"></span><div class="sbBtns">'
   +[['hint','提示'],['next','下一步'],['answer','答案']].map(([k,t])=>'<button type="button" data-k="'+k+'" aria-label="'+t+'">'+ICON[k]+'<span>'+t+'</span></button>').join('')
   +'<button type="button" data-k="end" class="sbEnd" aria-label="結束解題">'+ICON.end+'</button></div>';
  b.addEventListener('click',e=>{const x=e.target.closest('button[data-k]');if(!x||x.disabled)return;const k=x.dataset.k;try{navigator.vibrate&&navigator.vibrate(8);}catch(_){}
    if(k==='end'){stop();return;}if(k!=='answer'){S.auto=false;clearTimeout(S.autoT);}act(k,'btn');});
  document.body.append(b);return b;}
/* 做到一半關掉 App：解題資料只在記憶體，重開說「繼續」老師手上沒有這題的數字和做到第幾步，只能憑對話重講。每動一步就存（不存照片），結束就刪；
   重開後第一句說「繼續」、「接著上次」而且還在同一個標籤，就接回來，把停下的那一步再講一次。只留 24 小時 */
const KP='mixa_solvekeep',tabN=()=>{try{const c=window.__qcur&&__qcur();return c&&c.name||'';}catch(e){return '';}};
function keep(){try{if(S.on&&S.plan&&S.cur<S.plan.steps.length+1)localStorage.setItem(KP,JSON.stringify({t:Date.now(),n:tabN(),title:S.title,plan:S.plan,cur:S.cur,hints:S.hints}));}catch(e){}}
function kept(){try{const o=JSON.parse(localStorage.getItem(KP)||'null');return o&&o.plan&&Array.isArray(o.plan.steps)&&Array.isArray(o.plan.hints)&&o.cur<o.plan.steps.length&&Date.now()-o.t<864e5&&o.n===tabN()?o:null;}catch(e){return null;}}
S.canBack=t=>!!(!S.on&&S.state!=='solving'&&window.__solveSay&&window.__mixResume&&__mixResume.wantBack&&__mixResume.wantBack(t)&&kept());
S.back=()=>{const o=kept();if(!o)return false;S.gen++;S.plan=o.plan;S.state='ready';S.img='';S.hints=o.hints||0;S.cur=Math.max(0,(o.cur||0)-1);S.auto=false;S.lead='我們接著做上次那題'+(o.title?'「'+o.title+'」':'')+'。'+(o.cur?'上次做到第 '+o.cur+' 步，我再講一次：':'');log('解題','接回上次做到一半的題目，第 '+(o.cur||0)+' 步');start(o.title);return true;};
function bar(){if(!S.on)return;keep();const b=el(),p=S.plan;
  const n=p?p.steps.length:4;let h='';for(let i=0;i<n;i++)h+='<i class="'+(i<S.cur?'done':i===S.cur&&p?'now':'')+'"></i>';b.querySelector('.sbDots').innerHTML=h;
  b.querySelector('.sbStage').textContent=!p?(S.state==='fail'?'沒解出來':'解題中'):S.cur>=p.steps.length?'完成':S.cur?'第 '+S.cur+'/'+n+' 步':S.hints?'提示 '+S.hints+'/'+p.hints.length:'讀題';
  b.classList.toggle('busy',!p&&S.state==='solving');
  b.querySelectorAll('button[data-k=hint],button[data-k=next],button[data-k=answer]').forEach(x=>{x.disabled=!p||(S.cur>=p.steps.length&&x.dataset.k!=='answer');});
  const hb=b.querySelector('[data-k=hint]');if(hb&&p)hb.disabled=S.hints>=p.hints.length||S.cur>=p.steps.length;place();}
function place(){const b=document.getElementById('solveBar');if(!b||!b.classList.contains('on'))return;
  const mob=document.body.classList.contains('v15m'),land=document.body.classList.contains('v15land');
  /* 放在畫面下方那一排（無語音回答列／打字列）的正上方，不重疊 */
  let anchor=null;for(const id of ['qPanel','qMini']){const q=document.getElementById(id);if(!q)continue;const c=getComputedStyle(q);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05)continue;const r=q.getBoundingClientRect();if(r.height>4){anchor=r;break;}}
  const st=b.style;st.left=st.right=st.bottom=st.width=st.transform='';
  if(anchor){st.left=Math.round(anchor.left)+'px';st.width=Math.round(anchor.width)+'px';st.bottom=Math.round(innerHeight-anchor.top+6)+'px';return;}
  if(mob&&land){st.left='calc(var(--v15sl,0px) + 12px)';st.width='calc(100vw - var(--v15sl,0px) - var(--v15sr,0px) - 120px)';st.bottom='calc(var(--v15sb,0px) + 12px)';return;}
  if(mob){st.left='50%';st.transform='translateX(-50%)';st.width='calc(100vw - var(--v15sl,0px) - var(--v15sr,0px) - 24px)';st.bottom='calc(var(--v15sb,0px) + 92px)';return;}
  st.left='50%';st.transform='translateX(-50%)';st.width='min(520px,calc(100vw - 24px))';st.bottom='96px';}
function start(title){S.on=true;S.title=title||'';S.t=Date.now();const b=el();b.classList.add('on');bar();requestAnimationFrame(()=>b.classList.add('show'));log('解題','進入解題模式：'+(title||''));
  try{dispatchEvent(new Event('resize'));}catch(e){}}
function stop(quiet){try{localStorage.removeItem(KP);}catch(e){}S.lead='';S.on=false;S.gen++;S.plan=null;S.state='';S.wait=null;S.auto=false;clearTimeout(S.autoT);const b=document.getElementById('solveBar');if(b){b.classList.remove('show');setTimeout(()=>{if(!S.on){b.classList.remove('on');try{dispatchEvent(new Event('resize'));}catch(e){}}},280);}if(!quiet)log('解題','結束解題');}
S.start=start;S.stop=stop;S.bar=bar;S.core=core;S.full=full;S.progress=progress;S.solve=solve;S.act=act;S.step=step;
addEventListener('resize',()=>{try{place();}catch(e){}});
setInterval(()=>{try{if(S.on)place();}catch(e){}if(S.on&&Date.now()-S.t>40*60000)stop();},500);
})();
