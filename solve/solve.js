/* 拍照解題模式（12/15 Richard：手機版專為解題加強）
   他傳一張題目照片 → AI 判斷是題目 → 先用動畫演出題目情境、讀題、問一個引導問題就停；
   提示由淺到深一次一個，等他回答才往下；他說不會或要看答案，才一步一步把解法講完（每一步一張新動畫、動作放慢）。

   做法（不動主程式與 engine.js，只包外層掛鉤）：
   1. window.__agImg（engine.js 的 feed 每次上傳都會先問它）：有 1～3 張圖片、不是平板作答、不是講義 PDF → 背景請較強的模型
      （Sonnet）把整題解好，產生「3 個提示＋分步驟解法＋答案」的參考（只給老師看）；串流讀到 problem:true 就顯示解題列。
   2. 語音模式：老師（Gemini）的系統提示多一段解題節奏，工具多一個 solve_ref（拿參考解法，沒好就等）。
      上傳時那句「問我要講解、解題，還是用動畫重畫」改成「是題目就照解題方式」。
   3. 無語音模式：文字老師的系統提示多一段解題節奏＋參考解法（agent.js TSYS 呼叫 __solve.tsys()）；上傳完自動請老師開始讀題。
   4. 解題期間畫圖的要求多一句：動作放慢、一樣一樣出現、只畫這一步（包 V15.shapeNote）。
   5. 解題列：給我提示／下一步／看答案／結束，按了就是替他對老師說那句話（__qsend，兩種模式都通）。
   localStorage solve_off=1 整個關掉。 */
(()=>{
const LSG=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}};
if(LSG('solve_off')==='1')return;
const S={on:false,state:'',plan:null,img:'',t:0,gen:0,hints:0,steps:0,wait:null};window.__solve=S;
const NV=()=>!!(window.__quiet&&__quiet.on);
const log=(a,b)=>{try{window.Ev&&Ev.add(a,b);}catch(e){}try{console.log('[solve]',a,b||'');}catch(e){}};
const ckey=()=>LSG('ntut_claude_key').trim();
const conv=t=>{try{return window.S2T?S2T.conv(String(t||'')):String(t||'');}catch(e){return String(t||'');}};

/* ---------- 1. 背景解題（較強的模型）：先輸出 problem 與 title，串流讀到就能先亮解題列 ---------- */
const SOLVER='你是很細心的解題老師。學生拍了一張照片。先判斷它是不是一道要解的題目（計算題、應用題、選擇題、填充、證明、作圖、閱讀理解題都算；講義內容、筆記、單純的圖片、課表、生活照片都不算）。\n'
 +'只輸出一個 JSON 物件，不要其他文字，欄位依照下面的順序寫：\n'
 +'{"problem":true或false,"title":"10 字內的題目名稱","statement":"把題目完整重述一次（含所有數值、單位、選項；有好幾小題就全部列出）","given":["已知條件，一條一句"],"find":"要求什麼","work":"你自己的完整計算草稿，每一步都要算對、檢查單位","hints":["提示 1：只點出方向或該用的觀念，不給算式","提示 2：給出關鍵式子或第一步怎麼列","提示 3：幾乎做到最後一步，但不說出答案"],"steps":[{"say":"這一步要講的內容（口語、60 字內、一個動作就好）","show":"這一步要畫的動畫（60～120 字：畫面上要有的東西、依序發生的動作、要標的數值或式子）"}],"answer":"最後答案（含單位；有好幾小題就分別寫）","pitfall":"這題最容易錯的地方，一句話"}\n'
 +'規則：\n- 不是題目就只輸出 {"problem":false,"title":"照片內容 10 字內"}，立刻結束。\n- 一律繁體中文（台灣用語）；式子用一般文字寫（例如 v² = v0² + 2as），不要 LaTeX、不要 Markdown。\n'
 +'- steps 3～6 步，每步只做一件事，照順序從題目情境一路做到答案；第一步的 show 是把題目描述的情境演出來（只放題目給的東西，未知量標問號）。\n'
 +'- 有好幾小題時，steps 依小題順序排，每步的 say 開頭標小題號。\n- 看不清楚的字或數值，在 statement 裡用「（看不清楚）」標出來，不要自己編。';
function pj(t){t=String(t||'');const a=t.indexOf('{');if(a<0)return null;let s=t.slice(a);const b=s.lastIndexOf('}');if(b<0)return null;s=s.slice(0,b+1);try{return JSON.parse(s);}catch(e){}try{return JSON.parse(s.replace(/,\s*([}\]])/g,'$1'));}catch(e){return null;}}
async function solve(img,note){const my=++S.gen;S.plan=null;S.state='solving';S.img=img;S.t=Date.now();S.hints=0;S.steps=0;S.early=false;
  let done=null;S.wait=new Promise(r=>done=r);
  if(!ckey()||!(window.__claude&&__claude.call)){S.state='';done(null);return;}
  const onText=(d,text)=>{if(my!==S.gen||S.early)return;const m=/"problem"\s*:\s*(true|false)/.exec(text);if(!m)return;
    if(m[1]==='false'){S.early=true;return;}const tm=/"title"\s*:\s*"([^"]{1,40})"/.exec(text);if(!tm)return;S.early=true;start(conv(tm[1]));};
  try{const r=await __claude.call({system:SOLVER,messages:[{role:'user',content:[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:img}},{type:'text',text:'這是學生剛拍的照片。'+(note?'他說：'+String(note).slice(0,200):'')}]}],m:'claude-sonnet-5-5',effort:'medium',max_tokens:4000,timeout:90000,task:'solve',onText});
    if(my!==S.gen)return;const p=pj(r&&r.text);
    if(!p||p.problem!==true){S.state='';log('解題','不是題目'+(p&&p.title?'：'+p.title:''));if(S.on)stop(true);done(null);return;}
    ['title','statement','find','answer','pitfall','work'].forEach(k=>{if(p[k]!=null)p[k]=conv(p[k]);});
    p.hints=(Array.isArray(p.hints)?p.hints:[]).map(conv).filter(Boolean).slice(0,4);
    p.steps=(Array.isArray(p.steps)?p.steps:[]).filter(x=>x&&(x.say||x.show)).map(x=>({say:conv(x.say||''),show:conv(x.show||'')})).slice(0,8);
    S.plan=p;S.state='ready';if(!S.on)start(p.title);else bar();log('解題','參考解法好了：'+p.steps.length+' 步、'+p.hints.length+' 個提示');done(p);
  }catch(e){if(my!==S.gen)return;console.warn('[solve]',e);S.state='fail';log('解題','背景解題失敗：'+String(e&&e.message||e).slice(0,40));done(null);bar();}}

/* ---------- 2. 給老師的規則與參考 ---------- */
const RULE='\n\n【拍照解題】他傳來的照片如果是一道要解的題目（計算、應用、選擇、證明等），而且他沒有說要做別的，就進入解題模式，放慢節奏、一次一小步：\n'
 +'1. 讀題：先呼叫 show 把題目描述的情境演出來（題目給的物體、數值、條件，要求的量標問號；不畫解法和答案），用一兩句口語說題目在講什麼、要求什麼，接著問他一個引導問題（例如「你覺得要先找什麼？」），然後停下來等他。不要一開始就解或說答案。\n'
 +'2. 給提示：由淺到深一次只給一個，給完就停下來等他想、等他回答。他答對就具體稱讚一句，再引導他做下一步；答錯就指出哪裡不對、為什麼，再給下一個提示。\n'
 +'3. 他說不會、要下一步，才講下一步；他說要看答案，才一步一步把完整解法講完。每一步都呼叫 show 畫新的一張，講完一步就停一下，問他這步懂不懂再往下。\n'
 +'4. 最後講完答案，用一句話提醒最容易錯的地方。題目照片不要交給助理處理。';
const refText=p=>'題目：'+p.statement+(p.given&&p.given.length?'\n已知：'+[].concat(p.given).join('；'):'')+'\n求：'+(p.find||'')
 +'\n提示（由淺到深，一次一個）：'+p.hints.map((h,i)=>'\n  '+(i+1)+'. '+h).join('')
 +'\n解法步驟：'+p.steps.map((s,i)=>'\n  第 '+(i+1)+' 步：'+s.say+(s.show?'（動畫：'+s.show+'）':'')).join('')
 +'\n答案：'+p.answer+(p.pitfall?'\n易錯：'+p.pitfall:'');
S.sysVoice=()=>RULE+'\n要給提示、判斷他的回答對不對、或講下一步之前，先呼叫 solve_ref 拿這題正確的參考解法（只給你看，不要整段念出來，也不要提到它）。';
S.tsys=()=>{let s=RULE;if(S.on&&S.plan)s+='\n\n【目前這題的參考解法】（只給你看：不要整段貼出來，照節奏一次只用一小部分；判斷他的回答以這裡為準）\n'+refText(S.plan)
  +'\n目前進度：已給 '+S.hints+' 個提示'+(S.steps?'、已講到第 '+S.steps+' 步':'')+'。';else if(S.on)s+='\n\n（這題的參考解法還在準備中：先讀題、問引導問題，不要自己急著解。）';return s;};
const TOOL={name:'solve_ref',description:'學生傳了題目照片、正在解題時：要給提示、判斷他的回答、或講下一步之前呼叫，拿這題的正確解法、提示和答案（只給你看）。',parameters:{type:'OBJECT',properties:{need:{type:'STRING',description:'這次要做什麼：hint（給提示）、check（判斷他的回答）、step（講下一步）、answer（講完整解法）'}}}};
async function ref(a){const need=String(a&&a.need||'');if(Date.now()-(S.btnT||0)>15000){if(need==='hint')S.hints++;else if(need==='step')S.steps++;else if(need==='answer')S.steps=99;}bar();
  if(!S.wait&&!S.plan)return {result:'目前沒有在解的題目。照平常方式回答。'};
  let p=S.plan;if(!p&&S.wait){p=await Promise.race([S.wait,new Promise(r=>setTimeout(()=>r(null),25000))]);}
  if(!p)return {result:'參考解法還沒好。先根據題目自己小心想，給一個方向性的提示或問他怎麼想，不要說出答案。'};
  return {result:refText(p),note:'照解題節奏用：'+(need==='hint'?'只給下一個提示（目前已給 '+(S.hints-1)+' 個），說完就停下來等他。':need==='check'?'對照答案判斷他的回答，對就稱讚並引導下一步，錯就說哪裡錯、再給一個提示。':need==='step'?'只講下一步並呼叫 show 畫這一步，講完問他懂不懂。':need==='answer'?'一步一步講完整解法，每一步呼叫 show。':'一次只用一小部分。')+'不要提到參考解法或工具。'};}

/* 語音老師：系統提示＋工具（包 __agent 的掛鉤；engine.js 連線時會把它們加進去） */
(function hookAgent(k){const A=window.__agent;if(!A||!A.sys){if(k<40)setTimeout(()=>hookAgent(k+1),250);return;}
  const sys0=A.sys,tools0=A.tools,has0=A.has,call0=A.call;
  A.sys=()=>sys0()+S.sysVoice();A.tools=()=>tools0().concat([TOOL]);A.has=n=>n==='solve_ref'||has0(n);
  A.call=(fc,a)=>fc.name==='solve_ref'?ref(a).then(r=>({id:fc.id,name:fc.name,response:r})).catch(e=>({id:fc.id,name:fc.name,response:{result:'error: '+(e&&e.message||e)}})):call0(fc,a);})(0);

/* ---------- 3. 上傳照片 ---------- */
const isAnswer=t=>/作答|批改|紙飛機/.test(t),isDoc=t=>/PDF《|講義|《[^》]+\.(pdf|docx?|pptx?|txt)》/i.test(t);
(function hookImg(k){const g0=window.__agImg;if(typeof g0!=='function'){if(k<40)setTimeout(()=>hookImg(k+1),250);return;}
  window.__agImg=function(items){let imgs=[],txt='';try{(items||[]).forEach(it=>{if(it&&it.v)imgs.push(it.v);else if(it&&it.t)txt+=it.t;});}catch(e){}
    const go=imgs.length>=1&&imgs.length<=3&&!isAnswer(txt)&&!isDoc(txt);
    /* 講義整理完的那句「問他要從哪一頁開始」：剛傳的是題目就不送（會打斷解題節奏） */
    if(!imgs.length&&(S.on||S.state==='solving')&&Date.now()-S.t<180000&&/講義整理好了|講義已建本機/.test(txt)){log('解題','略過講義整理通知');return true;}
    if(go){const G='如果是一道題目就照【拍照解題】的方式開始（先演情境、讀題、問一個引導問題就停）';
      try{(items||[]).forEach(it=>{if(it&&it.t&&!it.v)it.t=String(it.t).replace('再問我要講解、解題，還是用動畫重畫',G+'；不是題目才問我要講解還是用動畫重畫').replace('（用一句話跟我說收到了，問我要從哪裡開始。）','（'+G+'；不是題目就用一句話跟我說收到了，問我要從哪裡開始。）');});}catch(e){}
      solve(imgs[0]);}
    const r=g0.apply(this,arguments);
    /* 無語音模式：上傳完不等他打字，請文字老師直接看圖開始（是題目就照解題節奏讀題） */
    if(go&&r&&NV()){try{const T=window.__agent&&__agent.Text;if(T){setTimeout(()=>{try{T.send('（我剛拍了這張照片）');}catch(e){}},60);}}catch(e){}}
    return r;};})(0);

/* ---------- 4. 解題期間畫圖放慢、只畫這一步 ---------- */
(function hookDraw(k){const V=window.__v15;if(!V||!V.shapeNote){if(k<40)setTimeout(()=>hookDraw(k+1),250);return;}
  const n0=V.shapeNote;V.shapeNote=function(){let s='';try{s=n0.apply(this,arguments)||'';}catch(e){}
    if(S.on&&Date.now()-S.t<30*60000)s+='\n\n這是解題模式（學生正在一步一步解一道題目）：節奏放慢，讓他看得清楚。每個動作的 dur 設 1.5～2.5 秒，同一步的東西用 "seq": true 一樣一樣出現，步驟之間不要急；只畫這次要求的內容，不要先畫出後面的步驟或答案。題目給的數值要標在對應的物體旁邊，未知量標問號。';
    return s;};
  /* 解題列在畫板下方：畫板底部讓出它的高度，動畫不會被蓋住 */
  const b0=V.botRes;V.botRes=function(){let v=0;try{v=b0.apply(this,arguments)||0;}catch(e){}try{const el=document.getElementById('solveBar');if(el&&el.classList.contains('on')&&V.mob){const r=el.getBoundingClientRect();if(r.height>4)v+=Math.round(r.height+8);}}catch(e){}return v;};})(0);

/* ---------- 5. 解題列 ---------- */
const ICON={
  hint:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>',
  next:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12"/><path d="M13 6l6 6-6 6"/></svg>',
  ans:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  end:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
const SAY={hint:'給我一個提示就好，先不要講答案。',next:'我想不出來，帶我做下一步。',ans:'直接一步一步講完整解法和答案。'};
function el(){let b=document.getElementById('solveBar');if(b)return b;b=document.createElement('div');b.id='solveBar';b.setAttribute('role','toolbar');b.setAttribute('aria-label','解題');
  b.innerHTML='<div class="sbHead"><span class="sbDot" aria-hidden="true"></span><b class="sbTitle"></b><span class="sbStage"></span></div><div class="sbBtns">'
   +[['hint','給我提示'],['next','下一步'],['ans','看答案'],['end','結束']].map(([k,t])=>'<button type="button" data-k="'+k+'" aria-label="'+t+'">'+ICON[k]+'<span>'+t+'</span></button>').join('')+'</div>';
  b.addEventListener('click',e=>{const x=e.target.closest('button[data-k]');if(!x)return;const k=x.dataset.k;try{navigator.vibrate&&navigator.vibrate(8);}catch(_){}
    if(k==='end'){stop();return;}
    S.btnT=Date.now();if(k==='hint')S.hints++;else if(k==='next')S.steps++;else if(k==='ans')S.steps=99;bar();
    try{window.__qsend(SAY[k]);}catch(_){}});
  document.body.append(b);return b;}
function stage(){if(S.state==='solving'&&!S.plan)return '正在解這題…';if(S.state==='fail')return '老師自己解';const p=S.plan;if(!p)return '';
  if(S.steps>=99)return '完整解法';if(S.steps)return '步驟 '+Math.min(S.steps,p.steps.length)+'/'+p.steps.length;if(S.hints)return '提示 '+Math.min(S.hints,p.hints.length)+'/'+p.hints.length;return '讀題';}
function bar(){if(!S.on)return;const b=el();b.querySelector('.sbTitle').textContent=S.plan?S.plan.title:(S.title||'解題中');b.querySelector('.sbStage').textContent=stage();
  b.classList.toggle('busy',S.state==='solving');const p=S.plan;const hb=b.querySelector('[data-k=hint]');if(hb)hb.disabled=!!(p&&S.hints>=p.hints.length&&S.steps<99);place();}
function place(){const b=document.getElementById('solveBar');if(!b||!b.classList.contains('on'))return;
  const mob=document.body.classList.contains('v15m'),land=document.body.classList.contains('v15land');
  /* 跟無語音的回答列疊在一起時放在它上面，不重疊 */
  let anchor=null;for(const id of ['qPanel','qMini']){const q=document.getElementById(id);if(!q)continue;const c=getComputedStyle(q);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05)continue;const r=q.getBoundingClientRect();if(r.height>4){anchor=r;break;}}
  const st=b.style;st.left=st.right=st.bottom=st.width=st.transform='';
  if(anchor){st.left=Math.round(anchor.left)+'px';st.width=Math.round(anchor.width)+'px';st.bottom=Math.round(innerHeight-anchor.top+8)+'px';return;}
  if(mob&&land){st.left='calc(var(--v15sl,0px) + 12px)';st.width='calc(100vw - var(--v15sl,0px) - var(--v15sr,0px) - 120px)';st.bottom='calc(var(--v15sb,0px) + 12px)';return;}
  if(mob){st.left='50%';st.transform='translateX(-50%)';st.width='calc(100vw - var(--v15sl,0px) - var(--v15sr,0px) - 20px)';st.bottom='calc(var(--v15sb,0px) + 84px)';return;}
  st.left='50%';st.transform='translateX(-50%)';st.width='min(560px,calc(100vw - 24px))';st.bottom='96px';}
function start(title){S.on=true;S.title=title||'';S.t=Date.now();const b=el();b.classList.add('on');bar();requestAnimationFrame(()=>b.classList.add('show'));log('解題','進入解題模式：'+(title||''));
  try{dispatchEvent(new Event('resize'));}catch(e){}}
function stop(quiet){S.on=false;S.gen++;S.plan=null;S.state='';S.wait=null;const b=document.getElementById('solveBar');if(b){b.classList.remove('show');setTimeout(()=>{if(!S.on){b.classList.remove('on');try{dispatchEvent(new Event('resize'));}catch(e){}}},280);}if(!quiet)log('解題','結束解題');}
S.start=start;S.stop=stop;S.solve=solve;S.ref=ref;
addEventListener('resize',()=>{try{place();}catch(e){}});
setInterval(()=>{try{if(S.on)place();}catch(e){}if(S.on&&Date.now()-S.t>40*60000)stop();},500);
})();
