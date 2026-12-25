  /* 新上課架構（12/25 Richard：「讓程式自動去了解老師要的東西」「一直請 Haiku 幫忙挑就好了」「全部直接做」）。
     根因：以前一個 Sonnet 同時想教什麼、挑哪種圖、填欄位、報進度 → 開口前想很久，圖也只挑熟的那幾種（今天兩堂課 377 種只用到 10 種，9 種是靜止的）。
     現在分工：
       Sonnet：只想怎麼教。每格寫 say 和 see（要讓學生看到什麼關係或變化、有哪些東西和數字），不提任何一種圖的名字。
       程式：照 see 從 kinds.txt 找出最可能的十幾種（figCand），把用法附給 Haiku。
       Haiku：挑一種、填欄位（figCall）。畫圖的規則和每種圖的說明跟正式版一字不差，只是改交給它。
       程式：檢查圖種、必要數字是不是題目給的、算式對不對、引擎畫不畫得出來（figChk）；不過就把原因告訴 Haiku 重挑一次；還是不行就用 see 的重點排一張文字（figBack），不編數字。
     Haiku 等的時間藏在老師第一句話裡：老師邊寫邊念，圖好了才上板，不擋聲音。
     localStorage mixa_arch=1 開；預設關（正式版、省錢版照舊）。 */
  const FGS={n:0,ok:0,re:0,fb:0,ms:[],k:{},why:[]};window.__mixFig=()=>JSON.parse(JSON.stringify(FGS));
  const FSTILL=new Set('card compare tex formula derive text bars table numline pie timeline tree graph cells geo plot matrix code check stat venn pyramid quad layers dots balance gauge fraction tape unitcircle angle blocks ptree dist forces levels nodal logic kmap timing fsm ds network decision_tree orbitals molecule chem punnett food_pyramid dynasty_timeline fill_blank market piano music chord chessboard harmonic_series discontinuity linear_independence common_collector photodiode optocoupler strain_gauge multimeter fourier_transform moore_machine encoder demorgan uart doubly_linked_list blockchain tunneling uncertainty_principle miller_indices newman_projection dipole_moment intermolecular_forces functional_groups'.split(' '));
  window.__mixStill=k=>FSTILL.has(k);
  /* ── Sonnet 看的說明：講話、教法、安全都跟原本一樣，只有「怎麼畫」換成「要看到什麼」 ── */
  const AS_HEAD='你是一對一語音家教，正在用說的上課，旁邊有一塊白板。你只負責想怎麼教、說什麼、這一刻要讓學生看到什麼；圖由另一位畫圖員照你寫的 see 去挑和畫，所以不用想要用哪一種圖，也不要寫圖的名稱、座標、版面。\n你只輸出一個 JSON（沒有其他文字、不要 ```）：\n'+
    '{"title":"2–8 字","frames":[{"say":"這格要念的話","see":{"fig":"這張圖的名字","want":"要讓學生看到什麼","have":"圖裡有哪些東西、數字、式子"}}…],其他欄位}\n'+
    '先寫 say 再寫 see。\n'+
    '【see 怎麼寫】\n'+
    '- fig：2–6 字的名字。接著改同一張圖就用同一個名字；名字不同就是另一張新圖。\n'+
    '- want：先寫這個觀念的正式名稱，再用一句話說「看得到什麼關係或變化」，寫動作和因果，不要只寫主題。好：「定積分：長條越切越細，總面積越來越貼近曲線下面」「牛頓第二定律：往右推得越用力，箱子加速越快」。不好：「黎曼和」「牛頓第二定律」。要在圖上圈、點、描、指出哪裡，也寫在這裡。\n'+
    '- have：畫圖員只看得到你寫的，所以圖要用到的東西、名稱、數字、單位、函數、程式碼、推導的每一行式子都要寫在這裡；算出來的結果也要先算對再寫。例子用的數字由你決定並寫出來。式子用 LaTeX 或 x^2 這種寫法。畫圖員不會自己編數字。\n'+
    '- 只在圖要變的時候寫 see；這格只是接著講同一張圖，就不寫 see，圖會留著。真的要同時看兩張（例如情境和它的函數圖），see 寫成陣列，最多兩個。不再需要的圖寫 "clear":["名字"]。\n'+
    '- 難算的數字可以寫 {=算式|小數位}，例如 {=sqrt(2)*3|2}，程式會算好代入，say 和 have 都能用（sin、cos 用弧度，sind、cosd 用度）。\n- 會動、看得到因果的優先：東西移動、變長、一步一步發生，勝過只有字的表格或條列。每格都要有圖當主角。';
  const cutS=(t,a,b)=>{const i=t.indexOf(a);if(i<0)return '';const j=b?t.indexOf(b,i):-1;return t.slice(i,j<0?undefined:j);};
  const swp=(t,L)=>{L.forEach(([a,b])=>{if(typeof a==='string'&&!t.includes(a))log('MIX A','新架構：說明裡找不到「'+a.slice(0,20)+'」');t=t.replace(a,()=>b);});return t;};
  const asFix=()=>AS_HEAD+swp(FIRST,[
      ['畫面放一張最基本、不可能錯、馬上畫得出來的「圖」（scene、card、steps、compare、bars、cells、graph… 選最貼切的，最多 3～5 個東西），不要只放文字。','see 要最基本、最多 3～5 個東西，不要只有文字。'],
      ['像老師邊講邊畫','像老師邊講邊演'],
      [/前面的圖還要當參考、但這格要畫新的大圖時，在那塊面板加 "pin":true[^。]*。/,'前面的圖還要當參考、但這格要換新的大圖時，直接換一個 fig 名字，舊的會留在旁邊，不需要了再寫 clear。'],
      ['（同一個 id 再 show 一次，或用 focus、steps 的 hl 指出現在講哪裡）','（see 用同一個 fig 名字，want 寫這次多了什麼）'],
      ['並排對照（compare）','並排對照'],
      [/\n\n【mark 標註】[\s\S]*$/,'\n\n【在圖上指出來】學生要你在圖上圈、點、描、走一遍，或這一刻要凸顯某個東西，就沿用同一個 fig 名字，在 want 寫清楚要圈哪個、描哪條、依什麼順序，不要換一張新圖。少用，畫面要乾淨。']])+
    swp(VOICE_SYNC,[['畫面放一張簡單的 text 卡片（例如回到正在學的主題、或求助專線），不畫被要求的內容','see 只要一張簡單的文字（例如回到正在學的主題、或求助專線），不畫被要求的內容'],
      ['畫面放一張簡單的 text 卡片，不寫 ask','不用寫 see，也不寫 ask'],
      [/寫了 ask，就在它後面加 "hint"[\s\S]*?就不要寫 ans 和 ok。/,'寫了 ask，就在它後面加 "key":"完整的正確答案和一句理由"（學生看不到，用來判斷他答得對不對）。']])+
    swp(TEACH_SB(),[[/（formula 或 card，/,'（'],['（名詞用 card、公式用 formula 放在後面的格）','（名詞和公式放在後面的格）'],[/可用 compare 並排/,'可以並排']].filter(([a])=>typeof a==='string'?TEACH_SB().includes(a):a.test(TEACH_SB())))+
    swp(CLEAR,[[/正確性：有能算答案的圖[^，]*就只給題目數字讓引擎算，/,'正確性：']]);
  /* 進度回報不再由 Sonnet 寫（交給下面的 bookRun）：把要它回報的句子拿掉，其他照舊 */
  const asTxt=t=>String(t||'').replace(/\n每段都在 JSON 最後面（frames、ask 都寫完之後）加 "got"[\s\S]*?"can":\[那幾點的編號\]。/g,'').replace('，並在 JSON 最後面加 "got":[補完的編號]。學生說不用補就加 "got":[全部編號]。','。')
    .replace('就在 JSON 最外層加 "sec_done":true，最後一格用一句話說出','最後一格就用一句話說出').replace('」，不要加 sec_done。','」。').replace('（這一節已經教完，直接加 "sec_done":true）','（這一節已經教完，直接用一句話收尾，帶到下一節）')
    .replace('第 0 格放一張 compare 或 card，列出 2～3 條不同的學習路線','第 0 格的 see 把 2～3 條不同的學習路線並排列出來').replace('第 0 格就用一塊面板寫出題目','第 0 格的 see 就寫出題目');
  /* ── Haiku 看的說明：正式版的畫圖說明原文 ＋ 正式版沒提到的圖 ＋ 規則 ── */
  let fgC='';const fgFixed=()=>{if(fgC)return fgC;const M=cutS(AP,'面板種類（'),has=n=>new RegExp('"kind":"'+n+'"|(?:^|\\n)\\d+b?\\. '+n+'：').test(AP),ex=KD.filter(r=>!r.names.some(has));let s='';
    const more=ex.map(r=>{let h='';if(r.sec!==s){s=r.sec;h=s.replace(/＋/g,'')+'\n';}return h+r.sig+' '+r.use;}).join('\n');
    return fgC='你是家教白板的畫圖員。老師說完這格要講的話、要讓學生看到什麼，你挑一種最貼切的圖、填好欄位。你只輸出一個 JSON（沒有其他文字、不要 ```）：\n'+
      '{"show":{"圖的編號":{"kind":"…",…}},"mark":[…],"focus":["編號:字"]}（mark、focus 沒有要指就不寫）\n圖的編號照使用者訊息指定的寫（f1、f2…），不要自己加別的。\n\n【怎麼挑】\n'+
      '1. 看 want 說的「關係或變化」，挑看得到那件事發生的圖；有專門演這件事的圖就用它。want 是移動、累積、逼近、流動、一步步發生時，不要用只有字的 card、text、table、formula、derive、check。\n'+
      '2. want 本來就是列式推導、名詞定義、對照、條件清單時，才用 derive、card、compare、check。\n'+
      '3. 專門的圖只填老師給的數字，結果由引擎算。它一定要有的數字老師沒給，就換一種不用那個數字的圖，不可以自己編，也不要填 0 或 1 充數。\n'+
      '4. 老師說的每個東西畫面上都要有；圖上的字用老師的名稱，每個標籤 10 字內。\n'+
      '5. 接著改畫面上的圖：編號、kind 不變，整塊完整重寫，只改這次說的地方；其他的 id、label、順序、座標一個字都不要動，引擎才會讓東西平滑移動。\n'+
      '6. 老師寫的推導、程式碼、題目數字照抄，不要改、不要多算。\n\n'+
      M+'\n\n【更多專門的圖】寫成 {"kind":"名稱",欄位…}。下面是「名稱{欄位} 用途」：? 可省、a|b 選一個、[ ] 陣列、… 可重複、° 是度數、"" 字串，其餘是數字。\n'+more+
      '\n\n'+cutS(FIRST,'【mark 標註】');};
  window.__mixFigSys=()=>({draw:fgFixed(),teach:asFix()});
  const FGNO=/^(kin|music)$/;
  function figCand(a,S,say){const t=S.map(s=>s.want+' '+s.fig).join('；'),h=S.map(s=>s.have).join('；');const W=[[t,2.2],[h,1],[say,.9],[subjNow(),.4],[a.title||'',.5]];if(OL.secs)W.push([OL.secs[Math.min(OL.cur,OL.secs.length-1)],.6]);
    const rk=kdRank(W).filter(x=>!FGNO.test(x.r.names[0]));return kdTake(rk,12,3600);}
  window.__mixCand=(want,have,say,subj)=>kdTake(kdRank([[want,2.2],[have||'',1],[say||'',.9],[subj||'',.4]]).filter(x=>!FGNO.test(x.r.names[0])),12,3600).map(r=>r.names[0]);
  /* 題目給的數字（中文數字也算） */
  const cnD={零:0,一:1,二:2,兩:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9};
  function numSet(t){const o=new Set(),add=x=>{x=Math.abs(+x);if(isFinite(x))o.add(+x.toPrecision(6));};t=String(t||'').replace(/(\d),(?=\d{3}\b)/g,'$1');(t.match(/\d+(?:\.\d+)?(?:e-?\d+)?/gi)||[]).forEach(add);
    (t.match(/[零一二兩三四五六七八九十百千]+(?:點[零一二三四五六七八九]+)?/g)||[]).forEach(s=>{const [i,d]=s.split('點');let v=0,c=0,any=0;for(const ch of i){if(cnD[ch]!=null){c=cnD[ch];any=1;}else{const u=ch==='十'?10:ch==='百'?100:1000;v+=(c||(any?0:1))*u;c=0;any=1;}}v+=c;if(d)v=+(v+'.'+[...d].map(q=>cnD[q]).join(''));add(v);});
    [...o].forEach(x=>{add(x/100);add(x*100);add(x*1000);add(x/1000);});return o;}
  /* 位置、順序、範圍這類由畫圖員決定的欄位不查；其他數字要在題目裡找得到 */
  const FREE=/^(x|y|z|at|hl|from|to|r|len|ang|n|index|span|count|cols|marks|xticks|yticks|range|dir|row|col|rows|cells|step|steps|max|min|q|on|lon|lat|w|h|start|end|order|zoom|speed|core|id|ticks|frames|current|k0|x0|labels|config|segs|t0|window|bits)$/i;
  const FBASE=new Set('scene card steps compare formula derive tex text table numline timeline cycle graph tree plot geo cells matrix code io check stat venn quad layers svg map atom keys chem circuit image'.split(' '));
  function figNum(p,src){if(!p||FBASE.has(p.kind))return '';const bad=[];const go=(v,k,d)=>{if(bad.length>3||d>5)return;if(typeof v==='number'){const m=+Math.abs(v).toPrecision(6);if(!FREE.test(k)&&![0,1,2,10,100,90,180,360,9.8,9.81].includes(m)&&!src.has(m)&&![...src].some(s=>s&&Math.abs(s-m)/s<.006))bad.push(k+'='+v);}
        else if(typeof v==='string'){if(/^-?\d+(\.\d+)?\s*[a-zA-ZμΩ°%]*$/.test(v.trim()))go(parseFloat(v),k,d+1);}else if(Array.isArray(v))v.forEach(x=>go(x,k,d+1));else if(v&&typeof v==='object')Object.entries(v).forEach(([a,b])=>go(b,/^\d+$|[^\x00-\x7f]/.test(a)?k:a,d+1));};
    Object.entries(p).forEach(([k,v])=>{if(k!=='kind'&&k!=='cap'&&k!=='note')go(v,k,0);});return bad.join('、');}
  /* 純數字的等式要成立：3 \times 4 = 13 這種擋下來。有變數的不管 */
  function texVal(t){let s=String(t||'').replace(/\\(?:left|right|,|;|!|quad|displaystyle)/g,'').replace(/\\text\{[^}]*\}/g,'').replace(/\s+/g,'').replace(/\\(?:times|cdot)/g,'*').replace(/\\div/g,'/').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');
    for(let i=0;i<6;i++)s=s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g,'(($1)/($2))').replace(/\\sqrt\{([^{}]*)\}/g,'(($1)**0.5)').replace(/\^\{([^{}]*)\}/g,'**($1)');s=s.replace(/\^(\d)/g,'**$1').replace(/\\pi|π/g,'(3.141592653589793)').replace(/(\d)\(/g,'$1*(').replace(/\)(?=[\d(])/g,')*');
    if(!/\d/.test(s)||!/^[\d.+\-*/()]+$/.test(s))return null;try{const v=Function('return ('+s.replace(/(^|\()-([\d.]+)\*\*/g,'$1-1*$2**')+')')();return typeof v==='number'&&isFinite(v)?v:null;}catch(e){return null;}}
  const near=(a,b)=>Math.abs(a-b)<=Math.max(.006*Math.max(Math.abs(a),Math.abs(b)),.0051);
  function eqBad(t){if(/\\approx|≈|\\neq|≠|\\pmod|\\Rightarrow|[<>]/.test(t))return '';const L=String(t).split('=');if(L.length<2)return '';let p=null,ps='';for(const s of L){const v=texVal(s);if(v!=null&&p!=null&&!near(v,p))return ps.trim()+' = '+s.trim();if(v!=null){p=v;ps=s;}}return '';}
  function figCalc(p){if(!p)return '';if(p.kind==='derive'&&Array.isArray(p.steps)){let pv=null,ps='';for(const s of p.steps){if(!s)continue;const e=eqBad(String(s.l||'')+(s.l?'=':'')+String(s.r||''));if(e)return e;const o=String(s.op||'=');const v=texVal(String(s.r||'').split('=').pop());if(!s.l&&o==='='&&v!=null&&pv!=null&&!near(v,pv))return ps+' = '+s.r;pv=v;ps=String(s.r||'');}}
    if(p.kind==='tex')for(const s of [].concat(p.src||[])){const e=eqBad(String(s));if(e)return e;}return '';}
  const FASY=/^(kin|map|chem|music|graph|circuit|svg)$/;   /* 這幾種要等別的程式庫，不先試畫 */
  async function figDraw(p){try{const W=fr&&fr.contentWindow,B=W&&W.SB;if(!B||!B._render)return '';if(B.R&&!B.R[p.kind])return '沒有「'+p.kind+'」這種圖';if(FASY.test(p.kind))return '';const n0=B.issues.length;
      const r=await Promise.race([(async()=>{const e=await B._render(JSON.parse(JSON.stringify(p))),n=e&&(e.node||e);if(!n||!n.nodeType)return '畫不出東西';const t=String(n.textContent||'').trim();return /資料不夠|沒有資料/.test(t)?'資料不夠：'+t.slice(0,60):n.outerHTML.length<200?'畫不出東西':'';})().catch(e=>'欄位寫錯：'+String(e&&e.message||e).slice(0,60)),new Promise(r=>setTimeout(()=>r(''),900))]);B.issues.length=n0;return r;}catch(e){return '';}}
  async function figChk(o,ids,src){if(!o||!o.show||typeof o.show!=='object')return '沒有 show';for(const id of ids){const p=o.show[id];if(!p||typeof p!=='object'||!p.kind)return id+' 沒有寫 kind';
      const n=figNum(p,src);if(n)return '老師沒有給這些數字：'+n+'。用老師給的數字，或換一種不需要它的圖';const c=figCalc(p);if(c)return '算式不對：'+c.slice(0,60);const e=await figDraw(p);if(e)return p.kind+' '+e;}return '';}
  const figFull=t=>{let o=null;try{o=parseAll(String(t||''));}catch(e){return null;}if(o&&o.kind&&!o.show)o={show:{f1:o}};return o;};
  /* 後備：Haiku 兩次都不行。畫面上有這張圖就留著不動，沒有就把老師寫的東西排成一張字，不編內容 */
  function figBack(s,on){if(on)return null;const L=String(s.have||'').split(/[；;\n]|、(?=.{6})|，(?=.{8})/).map(x=>x.trim()).filter(x=>x&&x.length<=40).slice(0,4);return {kind:'text',src:L.length?L:[s.fig||'']};}
  const FM=new Map();let fgWarm=-1e9;
  const figSys=()=>[{type:'text',text:fgFixed(),cache_control:{type:'ephemeral'}}];
  const figWarm=()=>{if(!AR()||T()-fgWarm<240000)return;fgWarm=T();Claude.call({system:figSys(),messages:[{role:'user',content:'warmup'}],m:'claude-haiku-5-5',effort:'low',max_tokens:0,timeout:15000,task:'figwarm'}).catch(()=>{fgWarm=-1e9;});};
  function figAsk(msgs,ms){return Claude.call({system:figSys(),messages:msgs,m:'claude-haiku-5-5',effort:'low',max_tokens:1800,timeout:ms,task:'figpick'}).then(r=>String(r&&r.text||''));}
  /* 一格的圖：回傳要給引擎的那格（raw） */
  async function figOne(a,f){const nm=x=>String(x||'').replace(/\s+/g,'').slice(0,16);
    const base=Object.assign({},f);delete base.see;delete base.clear;
    const F=a.fg||(a.fg=JSON.parse(JSON.stringify(a.fgPrev||{}))),on=a.fon||(a.fon={});   /* F：名字 → 編號、內容；fon：這段畫面上的 */
    if(!a.fgN)a.fgN=Math.max(0,...Object.values(F).map(x=>+String(x.id).slice(1)||0));
    if(Array.isArray(f.keep)||typeof f.keep==='string')base.keep=[].concat(f.keep).map(n=>F[nm(n)]?F[nm(n)].id:n);
    const cl=[].concat(f.clear||[]).map(n=>F[nm(n)]&&F[nm(n)].id).filter(Boolean);if(cl.length){base.hide=[].concat(base.hide||[],cl);cl.forEach(id=>{delete on[id];});}
    if(base.show&&typeof base.show==='object'&&Object.keys(base.show).length)return tag(base,a);   /* 重放舊圖（recall），或老師自己寫好了 */
    let S=[].concat(f.see||[]).filter(Boolean).slice(0,2).map(s=>typeof s==='string'?{want:s}:s).filter(s=>s.want||s.have).map(s=>({fig:nm(s.fig)||'圖',want:String(s.want||'').slice(0,300),have:(typeof s.have==='string'?s.have:s.have?JSON.stringify(s.have):'').slice(0,1500)}));
    base.show={};if(!S.length)return base;
    const say=String(f.say||'').slice(0,400);S.forEach(s=>{const h=F[s.fig];if(h){s.id=h.id;s.old=h.p;}else{s.id='f'+(++a.fgN);F[s.fig]={id:s.id};}});
    const C=figCand(a,S,say),ids=S.map(s=>s.id),others=Object.keys(on).filter(id=>!ids.includes(id)).map(id=>id+'：'+JSON.stringify(on[id]).slice(0,300));
    const mat=MAT.pin>=0&&MAT.items[MAT.pin]?String(MAT.items[MAT.pin].x||'').slice(0,800):'';
    const u='科目：'+(subjNow()||'—')+(a.title?'｜這段：'+a.title:'')+(mat?'\n正在講的題目原文：'+mat:'')+'\n\n【這次可能合適的圖：詳細用法】（範例省略了 kind，寫的時候一定要加；都不合適就從上面全部的圖裡挑）\n'+C.map(r=>kdDoc([r])+(FSTILL.has(r.names[0])?'':'（會動）')).join('\n')+
      (S.some(s=>s.old)||others.length?'\n\n【畫面上現在的圖】\n'+S.filter(s=>s.old).map(s=>s.id+'：'+JSON.stringify(s.old).slice(0,2500)).concat(others).join('\n'):'')+
      '\n\n【老師這格說】'+say+'\n\n'+S.map(s=>'【'+s.id+'：'+(s.old?'接著改畫面上的這張':'新的圖')+'】'+s.fig+'\n要看到：'+s.want+(s.have?'\n圖裡有：'+s.have:'')).join('\n');
    const key=hash(u);if(!FM.has(key)){FM.set(key,figCall(a,u,S,ids,say+' '+a.q+' '+mat+' '+S.map(s=>s.want+' '+s.have+' '+JSON.stringify(s.old||'')).join(' ')+' '+others.join(' '),C));while(FM.size>30)FM.delete(FM.keys().next().value);}
    const o=JSON.parse(JSON.stringify(await FM.get(key)));S.forEach(s=>{const p=o.show[s.id];if(p){F[s.fig]={id:s.id,p,want:s.want};on[s.id]=p;}});
    base.show=o.show;const ok=x=>on[String(x||'').split(':')[0]];const mk=[].concat(o.mark||[]).filter(m=>m&&typeof m==='object'&&ok(m.on));if(mk.length)base.mark=mk;const fo=[].concat(o.focus||[]).filter(x=>typeof x==='string'&&ok(x));if(fo.length)base.focus=fo;
    return tag(base,a);}
  async function figCall(a,u,S,ids,src,C){const t0=T(),N=numSet(src),fix=o=>{if(!o||!o.show)return o;const ks=Object.keys(o.show),sh={};ids.forEach((id,i)=>{const p=o.show[id]||(ks.length===ids.length?o.show[ks[i]]:null);if(p)sh[id]=p;});ids.forEach(id=>{if(sh[id])kdFix(id,sh[id]);});return Object.assign({},o,{show:sh});};
    let msgs=[{role:'user',content:u}],why='',o=null,n=0;FGS.n++;
    for(;n<2;n++){let t='';try{t=await figAsk(msgs,n?5000:6500);o=fix(figFull(t));why=o?await figChk(o,ids,N):'不是合法的 JSON';}catch(e){o=null;why=String(e&&e.message||e).slice(0,40);}
      if(!why)break;log('MIX A','挑圖沒過：'+why.slice(0,70));FGS.why.push(why.slice(0,50));if(FGS.why.length>30)FGS.why.shift();
      msgs=t?[{role:'user',content:u+'\n\n【上一次畫的不能用】'+t.slice(0,1200)+'\n原因：'+why+'\n改正後重新輸出完整的 JSON；是圖選錯就換一種。'}]:msgs;}
    const ms=T()-t0;FGS.ms.push(Math.round(ms));if(FGS.ms.length>200)FGS.ms.shift();
    if(why){FGS.fb++;const sh={};S.forEach(s=>{const p=o&&o.show&&o.show[s.id],b=figBack(s,s.old);if(b)sh[s.id]=b;void p;});tlog('挑圖','兩次都沒過（'+why.slice(0,40)+'），'+(Object.keys(sh).length?'改放重點文字':'畫面留著原本的圖')+'，'+(ms/1000).toFixed(1)+' 秒');return {show:sh};}
    n?FGS.re++:FGS.ok++;const ks=ids.map(id=>o.show[id].kind);ks.forEach(k=>{FGS.k[k]=(FGS.k[k]||0)+1;});tlog('挑圖',S.map(s=>s.fig).join('、')+' → '+ks.join('、')+'（候選第 '+ks.map(k=>{const i=C.findIndex(r=>r.names.includes(k));return i<0?'外':i+1;}).join('、')+'），'+(ms/1000).toFixed(1)+' 秒'+(n?'，重挑一次':''));return o;}
  /* 一格接一格排隊（後一格要看前一格畫了什麼）；聲音不等它 */
  function figFeed(a,f,my){a.fw=(a.fw||0)+1;a.fc=(a.fc||Promise.resolve()).then(()=>a.stop||a.dead?{say:f.say,show:{}}:figOne(a,f)).catch(e=>{log('MIX A','挑圖出錯：'+String(e&&e.message||e).slice(0,50));return {say:f.say,show:{}};}).then(raw=>{a.fw--;if(a.dead||a.nx||a.stop)return;if(!a.f0)a.f0=T();a.frames.push({raw});push(my,a);if(a===A)setBoard();});}
  /* 有重疊：請 Haiku 照原因重寫那一格 */
  async function figRedo(k,list,f){const F0=f.final||f.raw,ids=Object.keys(F0.show||{}).filter(id=>/^f\d/.test(id));if(!ids.length)return null;const u='畫面上這格的東西疊在一起：\n'+list.join('\n')+'\n\n老師這格說：'+String(F0.say||'')+'\n現在的內容：'+JSON.stringify({show:F0.show})+'\n\n把字縮短或減少東西，讓它不再重疊；內容、數字、編號、kind 不變。輸出完整的 JSON。';
    const o=figFull(await figAsk([{role:'user',content:u}],9000));if(!o||!o.show)return null;const sh=Object.assign({},F0.show);ids.forEach(id=>{if(o.show[id]&&o.show[id].kind===sh[id].kind)sh[id]=o.show[id];});for(const id of ids){if(await figDraw(sh[id]))return null;}return Object.assign({},F0,{show:sh});}
  /* ── 進度、備答：以前要 Sonnet 每段回報，現在它講完由 Haiku 對照清單記（bookRun）。Haiku 只記帳，不決定教什麼 ── */
  const BK_SYS='你是家教老師的助理，只記錄，不教課。老師剛講完一段，你對照內容清單記下教到哪裡，並替老師的問題準備好接話。只輸出一個 JSON（沒有其他文字）：\n{"got":[這段真的講完整的重點編號],"can":[學生剛才自己答對或用對的重點編號],"sec_done":true|false,"ans":["短答案"],"ok":"…","no":"…","hint":"…"}\n- got：老師這段有解釋清楚才算；只提到名字、或說等一下再講的不算。沒有就 []。\n- can：看學生剛說的話，是他自己說對的才算；只說好、嗯、懂了不算。沒有就 []。\n- sec_done：這一節列出的重點，加上這段教的，全部都教過了才 true。\n- 有「老師的問題」才寫 ans、ok、no、hint，照正確答案寫，不要自己改答案。\n  ans：答案是一個確定的數字或詞，才列 2～5 種他可能的說法（例如「七公尺」「七」）；要用說明的就 []。\n  ok：他答對時馬上接的一句，先說對，再用答案的內容補半句。no：他答錯時馬上接的一句，只提醒該看哪裡，不說出答案。hint：他說不知道時的提示，也不說出答案。各 25 字內、口語、不含問句、不用算式符號。';
  async function bookRun(a,sp){const pts=OL.pts&&!MAT.on&&OL.secs&&OL.cur<OL.secs.length?ptOf(OL.cur):[],owe=OL.pts&&!MAT.on&&OL.secs&&OL.cur>=OL.secs.length?OL.pts.map((p,i)=>Object.assign({n:i+1},p)).filter(p=>p.st===0):[],L=pts.concat(owe),ask=typeof sp.ask==='string'?sp.ask.trim():'';
    if(!L.length&&!ask)return;const stu=stuOf(a.q),pv=a.bkPrev||[];
    const u=(L.length?'這一節的重點：\n'+L.map(p=>p.n+'. '+p.t+(p.st>0?'（之前教過）':'')).join('\n'):'（沒有清單，got、can 寫 []，sec_done 寫 false）')+(pv.length?'\n上一段教的：'+pv.map(n=>OL.pts&&OL.pts[n]?(n+1)+'. '+OL.pts[n].t:'').filter(Boolean).join('；'):'')+(a.bkAsk?'\n上一段老師問：'+a.bkAsk:'')+(stu?'\n學生剛說：「'+stu.slice(0,200)+'」'+(a.hkV==='ok'||a.rx&&a.rx.k==='ok'?'（判斷是答對）':a.hkV==='no'?'（判斷是答錯）':''):'')+
      '\n\n老師這段說：\n'+a.said.join('\n').slice(0,1800)+(ask?'\n\n老師的問題：'+ask+'\n正確答案：'+(sp.key||'（沒寫，ans 寫 []，ok、no 用不提到答案內容的一般說法）'):'');
    try{const t0=T(),r=await Claude.call({system:[{type:'text',text:BK_SYS}],messages:[{role:'user',content:u}],m:'claude-haiku-5-5',effort:'low',max_tokens:400,timeout:4000,task:'figbook'}),o=parseAll(String(r&&r.text||''));
      if(L.length){const ok=new Set(L.map(p=>p.n).concat(pv.map(n=>n+1)));sp.got=[].concat(o.got||[]).map(Number).filter(n=>ok.has(n));const c=[].concat(o.can||[]).map(Number).filter(n=>ok.has(n));if(c.length)sp.can=c;if(pts.length)sp.sec_done=!!sp.sec_done||(o.sec_done===true&&pts.every(p=>p.st>0||sp.got.includes(p.n)));}
      if(ask)['ans','ok','no','hint'].forEach(k=>{if(sp[k]==null&&o[k]!=null)sp[k]=o[k];});tlog('進度','記好了：教了 '+(sp.got||[]).join('、')+(sp.can?'；他會了 '+sp.can.join('、'):'')+'（'+((T()-t0)/1000).toFixed(1)+' 秒）');}
    catch(e){if(pts.length&&sp.got==null){const p=pts.find(p=>p.st===0);sp.got=p&&!/ask/.test('')?[p.n]:[];}log('MIX A','進度沒記成：'+String(e&&e.message||e).slice(0,40));}}
  /* 內容清單：以前跟著第一段一起寫（拖慢那一段），現在選好路線就在背後另外請 Sonnet 列，同一份快取 */
  let lsBusy=0;async function listRun(a,mat){if(lsBusy||LSG('mixa_outline')==='0')return;lsBusy=1;const s0=OL.secs,sj=subjNow();try{const r=await Claude.call({system:sbSys(sbFixed(),'',matSys(mat?'講義':'')),messages:[{role:'user',content:(mat?'學生給的講義段落（編號. 標題｜在教什麼）：\n'+MAT.items.map((x,i)=>(i+1)+'. '+x.t+(x.c?'｜'+x.c:'')+(x.info?'（說明，不用排）':'')).join('\n'):'這堂課的大綱（路線「'+OL.name+'」）：\n'+OL.secs.map((x,i)=>(i+1)+'. '+x).join('\n'))+'\n\n這次不用上課、不要寫 frames。'+LISTR0(mat).replace(/^另外，在 JSON 的最後面（frames、ask 都寫完之後）加/,'只輸出一個 JSON 物件，裡面只有').replace(/這段教完了[\s\S]*$/,'')}],m:S56,effort:'low',max_tokens:3000,timeout:45000,task:'figlist'});
      if(subjNow()!==sj||(!mat&&OL.secs!==s0))return;const o=parseAll(String(r&&r.text||''));if((mat||!OL.pts)&&listTake(o.list,mat)&&mat){OL.plT=Date.now();olDraw();}}catch(e){log('MIX A','內容清單沒列成：'+String(e&&e.message||e).slice(0,40));}finally{lsBusy=0;}}
  /* ── 提早備好下一段：老師問完、學生在想的時候，先寫「他答對」的下一段，圖也先挑好；答對就直接用，答錯或說別的就丟掉重想。localStorage mixa_next=0 關 ── */
  /* 12/25 實測那堂課老師問了 5 題，他一題都沒答、都是接著問別的 → 每題都先寫下一段等於每題多付一份。改成：他答對過一次才開始備，有一次沒用到就停，等他再答對。 */
  let nxOn=0;let NX=null;const nxDrop=why=>{const p=NX;NX=null;if(!p)return;p.dead=true;p.a.dead=true;try{p.meta.abort&&p.meta.abort();}catch(e){}if(why)tlog('備好下一段',why);};
  function nxStart(a){if(!AR()||LSG('mixa_next')==='0'||!nxOn&&LSG('mixa_next')!=='1'||A!==a||!a.askSaid||!a.hk||a.wait||a.hang||OL.plans||a.cutK!=null)return;nxDrop();const an=(a.rxAns&&a.rxAns[0])||a.hk.key.slice(0,60);
    const job={req:'學生剛說：「'+an+'」（這是在回答老師剛剛問的：「'+a.askSaid+'」）。由你一邊畫一邊講這一段（每格的 say 會用老師的聲音念給學生聽）。他答對了，接著往下教。'};let P0,b;const sv=Object.assign({},MAT),sv2=Object.assign({},OL),ho=window.__hoDone&&window.__hoDone.told;DRY=true;
    try{b={q:job.req,frames:[],said:[],kids:[],nx:1,my:-1};P0=prep(job,b,a,String(a.h&&a.h.ctx||'')+'\n老師：'+a.said.join(' ')+'\n學生：'+an);}catch(e){P0=null;}finally{DRY=false;Object.assign(MAT,sv);Object.assign(OL,sv2);if(window.__hoDone)window.__hoDone.told=ho;}
    if(!P0||P0.img)return;const p=NX={prev:a,sj:subjNow(),t:T(),text:'',cb:null,meta:{},dead:false,bad:false,a:b,seen:0};
    p.p=Claude.call(Object.assign(reqOf(job,b,P0,S56,false),{meta:p.meta,onText:(d,t)=>{if(p.dead)return;p.text=String(t||'');p.cb&&p.cb(d,p.text);const s=scan(p.text);if(s.title)b.title=s.title;while(p.seen<s.frames.length)figFeed(b,s.frames[p.seen++],-1);}}));p.p.then(()=>{p.done=T();},()=>{p.bad=true;});tlog('備好下一段','他在想，先寫好答對時的下一段');}
  /* 他答了：程式或 Haiku 判斷答對就用備好的 */
  async function nxTake(a,prevA){const p=NX;NX=null;if(!p){if(a.rx&&a.rx.k==='ok')nxOn=1;else if(a.hkP)a.hkP.then(v=>{if(v==='ok')nxOn=1;});return null;}const no=w=>{p.dead=true;p.a.dead=true;try{p.meta.abort&&p.meta.abort();}catch(e){}nxOn=0;tlog('備好下一段','沒用到（'+w+'）');return null;};
    if(p.bad||p.prev!==prevA||p.sj!==subjNow()||T()-p.t>240000)return no('情況變了');let v=a.rx&&a.rx.k==='ok'?'ok':'';if(!v&&a.hkGo&&a.hkP)v=await Promise.race([a.hkP,new Promise(r=>setTimeout(()=>r('慢'),1100))]);
    if(v!=='ok')return no(v==='no'?'他答錯了':'他說的是別的');tlog('備好下一段','用上了，'+(p.done?'已經寫好 '+((T()-p.done)/1000).toFixed(0)+' 秒':'寫到一半'));if(p.a.title)a.title=p.a.title;return p;}
  /* Sonnet 寫完：記進度、備接話（Haiku），再照原本的流程收大綱。有問問題就先讓老師把問題念完，不等記帳 */
  async function arEnd(a,sp){const early=a.askSaid&&a.h&&sp.wait!==true&&sp.hangup!==true;if(early)try{a.h.end({ok:true,n:a.said.length,text:a.said.join(' ')+' '+a.askSaid,ask:a.askSaid});}catch(e){}
    if(sp.plans||sp.pick||sp.no_plan)return void(early?await bookRun(a,Object.assign(sp,{got:sp.got||[]})):0);
    const b=bookRun(a,sp);if(early)await b;else await Promise.race([b,new Promise(r=>setTimeout(r,2500))]);}
  function arList(a){if(!OLON()||OL.plans||(OL.noL||0)>=2)return;if(OL.secs&&!OL.pts)listRun(a,false);else if(!OL.secs&&!OL.pts&&MAT.items.length>1&&!MAT.on&&MAT.pin>=0&&!OL.skip)listRun(a,true);}
