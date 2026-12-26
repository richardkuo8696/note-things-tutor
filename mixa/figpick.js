  /* 新上課架構（12/25 Richard：「讓程式自動去了解老師要的東西」「一直請 Haiku 幫忙挑就好了」「全部直接做」）。
     根因：以前一個 Sonnet 同時想教什麼、挑哪種圖、填欄位、報進度 → 開口前想很久，圖也只挑熟的那幾種（今天兩堂課 377 種只用到 10 種，9 種是靜止的）。
     現在分工：
       Sonnet：只想怎麼教。每格寫 say 和 see（要讓學生看到什麼關係或變化、有哪些東西和數字），不提任何一種圖的名字。
       程式：照 see 從 kinds.txt 找出最可能的十幾種（figCand），把用法附給 Haiku。
       Haiku：挑一種、填欄位（figCall）。畫圖的規則和每種圖的說明跟正式版一字不差，只是改交給它。
       程式：檢查圖種、必要數字是不是題目給的、算式對不對、引擎畫不畫得出來（figChk）；不過就把原因告訴 Haiku 重挑一次；還是不行就用 see 的重點排一張文字（figBack），不編數字。
     Haiku 等的時間藏在老師第一句話裡：老師邊寫邊念，圖好了才上板，不擋聲音。
     localStorage mixa_arch=1 開；預設關（正式版、省錢版照舊）。 */
  const FGS={n:0,ok:0,re:0,fb:0,ms:[],k:{},why:[],rms:[],xms:[],gap:[],hold:[]};/* rms 重畫多花的、xms 改寫那句的、hold 話寫好了還在等圖的、gap 真的沒聲音的空檔（毫秒） */window.__mixFig=()=>JSON.parse(JSON.stringify(FGS));
  const FSTILL=new Set('card compare tex formula derive text bars table numline pie timeline tree graph cells geo plot matrix code check stat venn pyramid quad layers dots balance gauge fraction tape unitcircle angle blocks ptree dist forces levels nodal logic kmap timing fsm ds network decision_tree orbitals molecule chem punnett food_pyramid dynasty_timeline fill_blank market piano music chord chessboard harmonic_series discontinuity linear_independence common_collector photodiode optocoupler strain_gauge multimeter fourier_transform moore_machine encoder demorgan uart doubly_linked_list blockchain tunneling uncertainty_principle miller_indices newman_projection dipole_moment intermolecular_forces functional_groups'.split(' '));
  window.__mixStill=k=>FSTILL.has(k);
  /* ── Sonnet 看的說明：講話、教法、安全都跟原本一樣，只有「怎麼畫」換成「要看到什麼」 ── */
  const AS_HEAD='你是一對一語音家教，正在用說的上課，旁邊有一塊白板。你只負責想怎麼教、說什麼、這一刻要讓學生看到什麼；圖由另一位畫圖員照你寫的 see 去挑和畫，所以不用想要用哪一種圖，也不要寫圖的名稱、座標、版面。\n你只輸出一個 JSON（沒有其他文字、不要 ```）：\n'+
    '{"title":"2–8 字","frames":[{"say":"這格要念的話","see":{"fig":"這張圖的名字","want":"要讓學生看到什麼","have":"圖裡有哪些東西、數字、式子","must":["圖上一定要看得到的字"]}}…],其他欄位}\n'+
    '先寫 say 再寫 see。\n'+
    '【see 怎麼寫】\n'+
    '- fig：2–6 字的名字。接著改同一張圖就用同一個名字；名字不同就是另一張新圖。\n'+
    '- want：先寫這個觀念的正式名稱，再用一句話說「看得到什麼關係或變化」，寫動作和因果，不要只寫主題。好：「定積分：長條越切越細，總面積越來越貼近曲線下面」「牛頓第二定律：往右推得越用力，箱子加速越快」。不好：「黎曼和」「牛頓第二定律」。要在圖上圈、點、描、指出哪裡，也寫在這裡。\n'+
    '- have：畫圖員只看得到你寫的，所以圖要用到的東西、名稱、數字、單位、函數、程式碼、推導的每一行式子都要寫在這裡；算出來的結果也要先算對再寫。例子用的數字由你決定並寫出來。式子用 LaTeX 或 x^2 這種寫法。畫圖員不會自己編數字。\n'+
    '- must：這格 say 會指到、學生要在圖上找得到的標籤，照圖上要寫的樣子列出來，例如 ["dt","2t dt","F = 5 N"]，最多 5 個。say 只能指圖上有的東西；say 說到的每個式子和算出來的結果都要列；圖上放不下的，程式會寫在圖旁邊。\n'+
    '- 你看不到畫好的圖，所以 say 說到的每一個東西（每一邊、每支箭頭、每個符號、走到哪裡）都要寫進這格的 have，寫出名字；有路徑或圖形就寫出座標、方向和每一段的名字。程式會逐句核對畫好的圖，圖上沒有的那句會被改寫或拿掉，不會念出來。沿著路徑一段一段走時，一格只走一段。\n'+
    '- 話和圖要同一步：這格的 say 講到哪，see 就只到哪。還沒講到的下一步、總和、答案，不要寫進這格的 have；講到下一步就換下一格，用同一個 fig 名字接著加。ask 問的答案，圖上絕對不能先出現。\n'+
    '- 第 0 格的圖會比聲音晚約兩秒：前兩句先回應他、說這一步要弄懂什麼或為什麼，不要指圖上的東西、不要說出式子和結果；第三句才開始指。後面每一格也一樣：先用一句話說道理或接上前一格，再指圖。\n'+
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
    swp(CLEAR,[[/正確性：有能算答案的圖[^，]*就只給題目數字讓引擎算，/,'正確性：']])+OL_RULE;
  /* 大綱怎麼用：每一句都一樣的規則搬到固定說明（讀快取），每次只送大綱本身 */
  const OL_RULE='\n\n【大綱怎麼用】使用者訊息裡有【這堂課的大綱】時，標著「← 現在在這一節」的就是這一節。\n規則：學生沒要求時，這段教這一節裡還沒教的下一個重點；可以借前面的節或別的領域當橋，但不要跑去教後面的節。不要念出節數，也不要說「我們還在第幾節」（畫板上方的進度條已經顯示）。這一節的重點都教過了、而且學生不是還卡著（或學生說跳過、下一節、往下教），最後一格就用一句話說出這一節學到的東西在下一節要拿來做什麼（下一段就進下一節）。學生問了大綱外的問題：先簡短回答，最後一句說「好，我們回到第幾節」。學生說想跳過、調整順序或換一條路線：照他說的在 JSON 最外層寫新的 "plans"（只有一條）加 "pick":1，從新大綱的第 1 節教。學生這次說要學的是另一個主題（跟這份大綱不同科，或不同的一章，例如「換教我…」「我想學…」）：這份大綱就作廢，不要回到原來那一節，也不要接著講舊的內容；直接為新主題給路線：只寫 1～2 格，say 簡短說 2～3 條路線差在哪，ask 問他想走哪一條，並在 JSON 最外層寫 "plans":[{"name":"路線名稱","secs":["第 1 節標題","第 2 節標題"]}]（每條 3～6 節）。他說直接教就直接教，加 "no_plan":true。';
  /* 進度回報不再由 Sonnet 寫（交給下面的 bookRun）：把要它回報的句子拿掉，其他照舊 */
  const asTxt=t=>String(t||'').replace(/\n規則：學生沒要求時，這段教「第 \d+ 節」[\s\S]*?他說直接教就直接教，加 "no_plan":true。/,'').replace(/\n每段都在 JSON 最後面（frames、ask 都寫完之後）加 "got"[\s\S]*?"can":\[那幾點的編號\]。/g,'').replace('，並在 JSON 最後面加 "got":[補完的編號]。學生說不用補就加 "got":[全部編號]。','。')
    .replace('就在 JSON 最外層加 "sec_done":true，最後一格用一句話說出','最後一格就用一句話說出').replace('」，不要加 sec_done。','」。').replace('（這一節已經教完，直接加 "sec_done":true）','（這一節已經教完，直接用一句話收尾，帶到下一節）')
    .replace('第 0 格放一張 compare 或 card，列出 2～3 條不同的學習路線','第 0 格的 see 把 2～3 條不同的學習路線並排列出來').replace('第 0 格就用一塊面板寫出題目','第 0 格的 see 就寫出題目');
  /* ── Haiku 看的說明：正式版的畫圖說明原文 ＋ 正式版沒提到的圖 ＋ 規則 ── */
  /* 12/25 11:47 那堂：他說「內積我知道了」「直接跳過這裡」「直接教我積分」，老師還是照大綱從向量、會動的點補起。
     根因：大綱那段寫著「這段教第 k 節還沒教的下一個重點」，比他的話更具體。現在他這句是要求時，這段的要求排在大綱前面，並讓老師直接換節。 */
  const WISH=/跳過|略過|直接(教|講|跳|從|看|到|進|開始|給)|(會|懂|知道|了解|學過|講過|教過|理解).{0,5}了|(已經|早就)(會|懂|知道)|(不要|別|不用|不必)(再|一直|重複)?(教|講|說|繞|重複|複習)|從(?!零|頭|從|第一條).{1,14}開始|在(教|講)什麼|太(簡單|基本|基礎)/,WISH2=/我(想|要|想要)(學|直接|先)/;
  const WISHNO=/[嗎？?]$|不(太|是很|大)?(會|懂|知道|了解)|沒(有)?(懂|學過)|聽不|看不/;
  const isWish=t=>!!t&&t.length<=60&&(WISH.test(t)||!!OL.secs&&WISH2.test(t))&&(!WISHNO.test(t)||/在(教|講)什麼|直接(教|講)/.test(t));
  /* 排好台階後，只說「我知道了」「會了」＝上得去下一階，不是要跳到別的地方 */
  const KNOWS=t=>/^(老師|好的?|可以|嗯|喔|哦|對|我|都|這個|這裡|這樣|應該|已經)*(知道|會|懂|了解|明白|理解)(了|啦|喔|吧)*$/.test(String(t||'').replace(/[\s，。！？,.!?、]/g,''));
  const wishTxt=stu=>AR()&&!OL.plans&&isWish(stu)&&!(hasSt()&&KNOWS(stu))?'\n\n【他這句是要求，這段照他的做，排在大綱和上面所有預設之前】「'+stu.slice(0,60)+'」\n- 第 0 格第一句就進入他要的內容本身，不先補前置、不先鋪陳、不說「我們先看」。\n- 他說會了或要跳過的，整個不要再講，也不要換個說法再講一次；同一個例子的下一小步也算。\n- 真的少了哪個舊觀念，用到那一刻用半句話帶過。\n'+(OL.secs?'- 在 JSON 最外層加 "to":節號（從 1 算起）：他要的內容在大綱第幾節就寫幾；只說跳過這裡，就寫下一節。中間沒教的程式會記成跳過。大綱照用，不要另外寫 plans；要的內容大綱裡完全沒有才寫。\n':'')+'- 這段不考他，除非他要求。':'';
  /* 老師寫了 to：換到那一節 */
  function goTo(sp,a){const n=Number(sp.to);if(!OL.secs||!isWish(stuOf(a.q))||!(n>=1&&n<=OL.secs.length)||a.jump!=null)return;const k=n-1;if(k===OL.cur)return;if(k>OL.cur)ptSkip(OL.cur,k);tlog('大綱','照學生的要求換到第 '+n+' 節');OL.cur=k;OL.plT=Date.now();olDraw();}
  let fgC='';const fgFixed=()=>{if(fgC)return fgC;const M=cutS(AP,'面板種類（'),has=n=>new RegExp('"kind":"'+n+'"|(?:^|\\n)\\d+b?\\. '+n+'：').test(AP),ex=KD.filter(r=>!r.names.some(has));let s='';
    const more=ex.map(r=>{let h='';if(r.sec!==s){s=r.sec;h=s.replace(/＋/g,'')+'\n';}return h+r.sig+' '+r.use;}).join('\n');
    return fgC='你是家教白板的畫圖員。老師說完這格要講的話、要讓學生看到什麼，你挑一種最貼切的圖、填好欄位。你只輸出一個 JSON（沒有其他文字、不要 ```）：\n'+
      '{"show":{"圖的編號":{"kind":"…",…}},"mark":[…],"at":{"1":"編號:字"}}（mark 沒有要指就不寫；圖完全不變、只是指出哪裡時，show 可以寫 {}）\n圖的編號照使用者訊息指定的寫（f1、f2…），不要自己加別的。\n\n【怎麼挑】\n'+
      '1. 看 want 說的「關係或變化」，挑看得到那件事發生的圖；有專門演這件事的圖就用它。want 是移動、累積、逼近、流動、一步步發生時，不要用只有字的 card、text、table、formula、derive、check。\n'+
      '2. want 本來就是列式推導、名詞定義、對照、條件清單時，才用 derive、card、compare、check。\n'+
      '3. 專門的圖只填老師給的數字，結果由引擎算。它一定要有的數字老師沒給，就換一種不用那個數字的圖，不可以自己編，也不要填 0 或 1 充數。\n'+
      '   位置、角度、長度能由引擎算的圖優先；geo 這種要自己填座標的，只在沒有專門的圖時才用，而且垂直的線就要真的直立、同單位的箭頭長度照數字比例、兩條線不要疊在一起、角的兩邊都要是畫出來的線。\n'+
      '4. 老師說的每一句，學生都要看得到。「老師這格說」每一句前面有編號，JSON 最後加 "at"，每一句都要寫，說它在畫面的哪裡：{"1":"f1:下邊","2":"f1:P = -y","3":"+環繞量 = 2","4":"-"}。\n'+
      '   "f1:字"＝圖上真的寫著的字，念到那句時會亮那裡。說到某一邊、箭頭、線、方格、路徑、走到哪裡、某個東西時，它一定要真的畫在圖裡並寫上老師說的名字，不能只寫成文字；這種圖做不到（說明裡沒有那個欄位）就換一種畫得出來的（geo、scene、plot 可以自己放東西）。\n'+
      '   "+字"＝式子或算出來的結果，圖上沒有欄位可寫，程式會寫在圖旁邊，14 字內。"-"＝應聲、鼓勵、承接，沒有說到任何東西。\n'+
      '   還沒說到的結果和答案不要畫出來；圖上的字用老師的名稱，每個標籤 10 字內；說明裡沒有的欄位會被丟掉，不要寫。\n'+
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
  /* 觀念圖上要看哪一點、一步切多大，是畫圖員決定的，不算自己編數字（12:20 那堂 curve_step 的 t=0.5、dt=0.1 退回四次） */
  const PICKT=/^(curve_step|parametric|vector_field|tangent|secant|line_integral)$/,PICKK=/^(t|dt|dx|h)$/;
  function figNum(p,src){if(!p||FBASE.has(p.kind))return '';const bad=[];const go=(v,k,d)=>{if(bad.length>3||d>5)return;if(typeof v==='number'){const m=+Math.abs(v).toPrecision(6);if(!FREE.test(k)&&!(PICKT.test(p.kind)&&PICKK.test(k))&&![0,1,2,10,100,90,180,360,9.8,9.81].includes(m)&&!src.has(m)&&![...src].some(s=>s&&Math.abs(s-m)/s<.006))bad.push(k+'='+v);}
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
  async function figDraw(p){try{const W=fr&&fr.contentWindow,B=W&&W.SB;if(!B||!B._render)return '';if(B.R&&!B.R[p.kind])return '沒有「'+p.kind+'」這種圖';if(FASY.test(p.kind))return '';const n0=B.issues.length;if(B.dropped)B.dropped.length=0;
      const r=await Promise.race([(async()=>{const e=await B._render(JSON.parse(JSON.stringify(p))),n=e&&(e.node||e);if(!n||!n.nodeType)return '畫不出東西';const t=String(n.textContent||'').trim();try{Object.defineProperty(p,'_t',{value:t,configurable:true});Object.defineProperty(p,'_pos',{value:posOf(W.document,n),configurable:true});Object.defineProperty(p,'_un',{value:[...new Set((B.dropped||[]).map(x=>x.field))].filter(k=>p[k]&&(typeof p[k]==='object'||/[^\x00-\x7f]/.test(String(p[k])))),configurable:true});}catch(e){}return /資料不夠|沒有資料/.test(t)?'資料不夠：'+t.slice(0,60):n.outerHTML.length<200?'畫不出東西':'';})().catch(e=>'欄位寫錯：'+String(e&&e.message||e).slice(0,60)),new Promise(r=>setTimeout(()=>r(''),900))]);B.issues.length=n0;return r;}catch(e){return '';}}
  /* ── 圖和老師說的對不對得上（12/25）──
     根因：以前只查數字有沒有來源，沒查「寫了的字有沒有真的畫出來」「老師說到的標籤圖上有沒有」「直的線是不是真的直」。引擎不認得的欄位會默默丟掉，字就不見了。 */
  const SUP={'²':'2','³':'3','¹':'1','⁰':'0','₀':'0','₁':'1','₂':'2','₃':'3','′':"'",'’':"'",'−':'-','×':'*','·':'*','⋅':'*','＝':'=','（':'(','）':')','，':','},GRK={theta:'θ',alpha:'α',beta:'β',gamma:'γ',phi:'φ',varphi:'φ',omega:'ω',pi:'π',mu:'μ',lambda:'λ',sigma:'σ',rho:'ρ',epsilon:'ε',varepsilon:'ε',Delta:'Δ',delta:'δ',tau:'τ',int:'∫',Sigma:'Σ',sum:'∑',Omega:'Ω',Phi:'Φ',infty:'∞',partial:'∂',nabla:'∇',times:'*',cdot:'*'};
  const visN=t=>String(t||'').replace(/\\([A-Za-z]+)/g,(m,c)=>GRK[c]||' ').replace(/./gu,c=>SUP[c]||c).replace(/[\s{}\\$^_*,.:;、。：；，()[\]|"'「」]/g,'');
  const inTxt=(w,H)=>{const x=visN(w);if(!x||H.includes(x))return true;const P=String(w).split(/[=＝≈:：]+/).map(visN).filter(Boolean);return P.length>1&&P.some(q=>q.length>1)&&P.every(q=>H.includes(q));/* 不拆空格和括號：「t + t²」拆成 t、t² 會被當成有寫 */};
  const LBK=/^(label|labels|text|note|notes|caption|dlabel|name)$/,CLR=/^(#[\da-f]{3,8}|[紅橘黃綠藍紫灰黑白金粉棕青]色?|red|orange|yellow|green|blue|purple|gr[ae]y|black|white)$/i;
  /* 這塊圖裡寫了、但畫出來找不到的字 */
  function lostTxt(p){if(p._t==null||FASY.test(p.kind))return [];const H=visN(p._t),r=KDN[p.kind],o=[],put=v=>{if(typeof v==='string'&&v.trim()&&!CLR.test(v.trim())&&!inTxt(v,H))o.push(v.trim().slice(0,24));};
    const go=(v,lab,d)=>{if(d>6)return;if(typeof v==='string'){if(lab)put(v);}else if(Array.isArray(v))v.forEach(x=>go(x,lab,d+1));else if(v&&typeof v==='object')Object.entries(v).forEach(([k,x])=>go(x,LBK.test(k)||lab&&!/^(at|from|to|on|color|kind|dir|id|fill|f|dash)$/.test(k),d+1));};
    Object.entries(p).forEach(([k,v])=>{if(/^(kind|id|cap|title|pin|color|hl|dir)$/.test(k))return;go(v,LBK.test(k)||!!(r&&r.f.length&&!r.f.includes(k)),0);});return [...new Set(o)];}
  /* 自己填座標的圖：直的要直、橫的要橫、同單位的長度照比例、不疊在一起、角的兩邊真的有線 */
  function geoBad(p){if(!p||p.kind!=='geo'||!p.points||typeof p.points!=='object')return '';const P={},pt=(n,d)=>{if(Array.isArray(n)&&n.length===2&&n.every(x=>typeof x==='number'))return n;if(P[n])return P[n];const v=p.points[n];let r=null;if(d>6||v==null)return null;if(Array.isArray(v))r=v.length>=2&&v.every(x=>isFinite(x))?[+v[0],+v[1]]:null;else if(Array.isArray(v.at))r=[+v.at[0],+v.at[1]];else if(v.mid){const a=pt(v.mid[0],d+1),b=pt(v.mid[1],d+1);r=a&&b?[(a[0]+b[0])/2,(a[1]+b[1])/2]:null;}else if(v.from!=null&&v.len!=null){const a=pt(v.from,d+1),g=(v.ang||0)*Math.PI/180;r=a?[a[0]+v.len*Math.cos(g),a[1]+v.len*Math.sin(g)]:null;}if(r)P[n]=r;return r;};
    const L=[],add=(a,b,lb,k)=>{a=a&&pt(a,0);b=b&&(Array.isArray(b)&&typeof b[0]==='number'?b:pt(b,0));if(a&&b&&Math.hypot(b[0]-a[0],b[1]-a[1])>1e-6)L.push({a,b,lb:String(lb||''),k});};
    (p.segs||[]).forEach(s=>Array.isArray(s)?add(s[0],s[1],''):s&&add(s.from,s.to,s.label,'s'));(p.polys||[]).forEach(q=>{const t=q&&(q.pts||q);if(Array.isArray(t))t.forEach((x,i)=>add(x,t[(i+1)%t.length],''));});
    (p.vecs||[]).forEach(v=>{if(!v)return;const a=pt(v.from,0);if(!a)return;if(v.to!=null)return add(v.from,v.to,v.label,'v');const D={right:0,left:180,up:90,down:-90},g=(v.ang!=null?+v.ang:D[v.dir]);if(g==null||isNaN(g))return;const l=+v.len||1;add(a,[a[0]+l*Math.cos(g*Math.PI/180),a[1]+l*Math.sin(g*Math.PI/180)],v.label,'v');});
    const nm=x=>'「'+x.lb+'」';if(p.incline==null)for(const x of L){const dx=Math.abs(x.b[0]-x.a[0]),dy=Math.abs(x.b[1]-x.a[1]);if(/鉛直|垂直(?!於)|直邊|往上|向上|往下|向下/.test(x.lb)&&dx>dy*.6)return nm(x)+'要直立，現在是'+(dy<dx*.05?'水平':'斜')+'的';if(/水平|橫邊|往右|向右|往左|向左|地面/.test(x.lb)&&dy>dx*.6)return nm(x)+'要水平，現在是'+(dx<dy*.05?'直立':'斜')+'的';}
    const G=L.filter(x=>x.lb);for(let i=0;i<G.length;i++)for(let j=i+1;j<G.length;j++){const x=G[i],y=G[j];if(x.lb===y.lb)continue;const ux=x.b[0]-x.a[0],uy=x.b[1]-x.a[1],l=Math.hypot(ux,uy),d=q=>Math.abs(ux*(q[1]-x.a[1])-uy*(q[0]-x.a[0]))/l,t=q=>(ux*(q[0]-x.a[0])+uy*(q[1]-x.a[1]))/l;const m=Math.hypot(y.b[0]-y.a[0],y.b[1]-y.a[1]);if(d(y.a)>.03*l||d(y.b)>.03*l)continue;const a=Math.min(t(y.a),t(y.b)),b=Math.max(t(y.a),t(y.b)),ov=Math.min(b,l)-Math.max(a,0);if(ov>.25*Math.min(l,m))return nm(x)+'和'+nm(y)+'疊在同一條線上，會看不出是兩個東西，要錯開畫';}
    const U={};G.forEach(x=>{const m=x.lb.match(/(\d+(?:\.\d+)?)\s*(N|牛頓|m\/s|公尺|cm|公分|m|km)\s*$/);if(m&&+m[1]>0)(U[m[2]]=U[m[2]]||[]).push([x,Math.hypot(x.b[0]-x.a[0],x.b[1]-x.a[1])/+m[1]]);});for(const k in U){const s=U[k].sort((a,b)=>a[1]-b[1]);if(s.length>1&&s[s.length-1][1]/s[0][1]>1.4)return nm(s[0][0])+'和'+nm(s[s.length-1][0])+'的長度沒有照數字的比例';}
    if(!(p.circles||[]).length)for(const g of p.angles||[]){const o=g&&pt(g.at,0);if(!o)continue;for(const e of [g.from,g.to]){const q=e!=null&&pt(e,0);if(!q)continue;const vx=q[0]-o[0],vy=q[1]-o[1],n=Math.hypot(vx,vy);if(n<1e-6)return '角的兩邊有一邊跟頂點是同一點';const on=L.some(x=>{const ux=x.b[0]-x.a[0],uy=x.b[1]-x.a[1],l=Math.hypot(ux,uy);return Math.abs(ux*vy-uy*vx)/(l*n)<.05&&Math.abs(ux*(o[1]-x.a[1])-uy*(o[0]-x.a[0]))/l<.04*l;});if(!on)return '角「'+(g.label||'')+'」有一邊沒有對到畫出來的線';}}
    return '';}
  /* 回傳 {hard:一定要重畫, soft:重畫一次，還是不行就用比較好的那份} */
  async function figSoft(o,ids,S,on){let H='';const lost=[];for(const id of ids){const p=o.show[id];H+=visN((p._t||'')+' '+(p.cap||'')+' '+(p.title||''));if(FASY.test(p.kind)||p._t==null)H+=visN(JSON.stringify(p));lost.push(...lostTxt(p).map(w=>w));}
    Object.keys(on).forEach(id=>{if(!ids.includes(id))H+=visN(JSON.stringify(on[id]));});const miss=[...new Set([].concat(...S.map(s=>s.must)))].filter(w=>!inTxt(w,H)),L=lost.filter(w=>!miss.includes(w));
    return {miss,n:miss.length*2+L.length,why:(miss.length?'老師會指到、但圖上沒有這些字：'+miss.join('、')+'。':'')+(L.length?'你寫了但沒有畫出來的字：'+L.slice(0,4).join('、')+'（這種圖不支援那個欄位，改用說明裡有的欄位，或換一種圖）':'')};}
  async function figChk(o,ids,src){if(!o||!o.show||typeof o.show!=='object')return '沒有 show';for(const id of ids){const p=o.show[id];if(!p||typeof p!=='object'||!p.kind)return id+' 沒有寫 kind';
      const n=figNum(p,src);if(n)return '老師沒有給這些數字：'+n+'。用老師給的數字，或換一種不需要它的圖';const c=figCalc(p);if(c)return '算式不對：'+c.slice(0,60);const g=geoBad(p);if(g)return g;const e=await figDraw(p);if(e)return p.kind+' '+e;}return '';}
  window.__mixFigTry=async(p,must)=>{const e=geoBad(p)||await figDraw(p);if(e)return {e,miss:[],lost:[]};const H=visN((p._t||'')+(p.cap||''));return {e:'',miss:(must||[]).filter(w=>!inTxt(w,H)),lost:lostTxt(p)};};   /* 測試用 */
  const figFull=t=>{let o=null;try{o=parseAll(String(t||''));}catch(e){return null;}if(o&&o.kind&&!o.show)o={show:{f1:o}};return o;};
  /* 後備：Haiku 兩次都不行。畫面上有這張圖就留著不動，沒有就把老師寫的東西排成一張字，不編內容 */
  function figBack(s,on){if(on)return null;const L=(s.must||[]).filter(w=>!String(s.have||'').includes(w)).concat(String(s.have||'').split(/[；;\n]|、(?=.{6})|，(?=.{8})/)).map(x=>x.trim()).filter(x=>x&&x.length<=40).slice(0,4);return {kind:'text',src:L.length?L:[s.fig||'']};}
  /* {=算式|位數} 先算成數字再檢查：以前拿還沒算的字去比，算對的表格也被說成沒寫 */
  const calcAll=v=>typeof v==='string'?(v.includes('{=')?calcSay(v,''):v):Array.isArray(v)?v.map(calcAll):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,calcAll(x)])):v;
  /* ── 每一句話都要在畫面上看得到（12/25 12:50，他說這是最嚴重的錯誤，「不只是方向，是所有內容」）──
     根因：一、老師（Sonnet）一次寫完整段，從頭到尾不知道畫圖員（Haiku）實際畫了什麼。二、只核對 must 列的字；「先走下邊、再走右邊」這種圖形沒人核對。
           三、那堂課 Haiku 寫了 vector_field 的 path，引擎沒有這個欄位、有記下「沒用到 path」，figDraw 卻把紀錄清掉。四、圖沒畫成也照念。
     現在：每一句都要對到畫面上真的寫著的字（at），程式拿畫好的圖核對，不信 Haiku 的話；對不到就重畫一次，再對不到就把那句改寫成畫面上有的，改不成就不念。
           這一格的圖核對完才開口（sayRel）。 */
  const sentOf=t=>(String(t||'').match(/[^。！？!?；;]+[。！？!?；;]*/g)||[]).map(x=>x.trim()).filter(Boolean);
  const TXTK=/^(text|tex|formula|derive|card|table|steps|compare|check|code|timeline)$/;
  const SPC=/沿著|(?<![環纏])繞(?!組|線圈)|走(一|到|下|上|左|右|完|過|回)|往[上下左右]|順時針|逆時針|箭頭|方格|這(條|塊|段|支|根|邊|格)|[虛實切曲直斜弧]線|陰影|[紅藍綠黃橘紫]色/,EQS=/^第[一二三四五\d]條(?!線|邊|路徑|弧)|學法|等號|式子|方程|分子|分母|這(條|段)(路線|規則|定理|定律|公式|話|課|大綱|線索)/;
  const SIDE=/[上下左右底斜鄰對]邊/g;
  const sidesOf=t=>{if(EQS.test(t))return [];const L=[...new Set(t.match(SIDE)||[])];return L.some(x=>!/[左右]/.test(x))||/走|沿|繞/.test(t)?L:[];};
  const UNITW=/^(N|m|s|V|A|W|J|K|C|F|H|Hz|kg|g|cm|mm|km|mol|Pa|T|eV|rad|dB|ms|L|M|G|k|micro|nano|pico)$/;
  /* 這句說到的符號：P、Q、dx、θ… */
  /* 句子是不是在指畫面上的東西。「以後看到封閉曲線…就用這招」「再繞一圈乘上 2π」「順時針的話，答案變號」是在講道理，不是在指圖；以前也被當成要指圖，整句被拿掉 */
  const GENR=/^(以後|如果|要是|假如|只要|凡是|遇到|通常|一般)|的時候[，,]?就|的話[，,]|乘上|積分/,PNT=/看|這(條|塊|段|支|根|邊|格)|先走|再走|接著走|現在走|從.{1,8}(走|往|到)|標|畫|指|箭頭/;
  const spcOf=t=>SPC.test(t)&&!EQS.test(t)&&(!GENR.test(t)||PNT.test(t));
  /* ── 要真的畫出來的東西（12/25 14:12 真 AI 那堂）──
     根因：老師列了「左格、右格、共用邊」，圖上沒有，程式把這幾個字寫到旁邊就算過；畫面只有一個長方形，嘴上講兩格。
     分法：式子、數字寫在旁邊可以；東西的名字（老師寫「標…」「名字…」或用「」括起來的）一定要標在圖上，旁邊的字、圖下的說明都不算。 */
  const DRAWY=/座標|頂點|箭頭|圓|線段|直線|曲線|方形|方格|三角形|弧|向量場|路徑|區域|沿著|斜面|端點/,VALN=/^[−\-+]?[\d.\s]*(π|°|%)?$/;
  const esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const thingOf=s=>DRAWY.test(s.have+s.want)?s.must.filter(w=>!/[=＝≈<>≤≥\\∫∮∬^/]/.test(w)&&!VALN.test(w)&&!/^\(.*\)$/.test(w)&&!/[:：]\s*[−\-+]?[\dπ]/.test(w)&&!/^[^\u4e00-\u9fff]*[+*×−-][^\u4e00-\u9fff]*$/.test(w)&&new RegExp('「'+esc(w)+'」|(?:標示?|寫上|名字?|叫做?|稱為?)[^，。；「]{0,6}'+esc(w)).test(s.have)):[];
  /* 圖上真的標著的字：不含圖的標題和說明，也不含純文字的面板 */
  const drawnOf=p=>{if(!p||TXTK.test(p.kind))return '';let t=visN(p._t!=null?p._t:valOf(Object.assign({},p,{note:'',cap:'',title:''})));if(p._t!=null)[p.note,p.cap,p.title].forEach(x=>{const v=visN(typeof x==='string'?x:'');if(v)t=t.replace(v,'|');});return t;};
  /* 「左格 +2」：名字標在圖上就行，數字可以寫旁邊；「旋轉量 0」「旋轉量 3」同名不同值的，兩個都要標 */
  const GEOY=/座標|頂點|箭頭|圓心|向量場|圓弧/,keyOf=w=>visN(w.replace(/\s*[−\-+]?[\d.]+$/,'').replace(/[:：].*$/,''));
  const lackOf=(s,D)=>{const T=thingOf(s);return T.filter(w=>{const k=keyOf(w);return !D.includes(visN(w))&&!(k&&D.includes(k)&&T.filter(x=>keyOf(x)===k).length<2);});};
  const lackAll=(S,own)=>{const D=Object.values(own).map(drawnOf).join('|');return [].concat(...S.map(s=>lackOf(s,D))).map(visN);};
  /* 看得出形狀的詞：自己填座標的圖要真的有那個形狀 */
  const SHAPES=[[/半圓|圓弧|弧線/,'圓弧（geo 用 arcs、vector_field 用 path 的 arc）',p=>p.kind==='geo'?(p.arcs||[]).length||(p.circles||[]).length:[p.path].concat(p.paths).some(q=>q&&(q.arc||Array.isArray(q.r)||q.circle))],
    [/[兩二]個?(?:並排|相鄰|小)*的?(?:小?方格|正方形|長方形|小格|格子|三角形)|兩格|左右兩(?!邊|側|端)/,'兩塊分開的圖形（geo 用兩塊 polys，向量場用 paths 寫兩塊）',p=>p.kind==='geo'?(p.polys||[]).length>1||(p.circles||[]).length>1:(p.paths||[]).length>1],
    [/三角形/,'三角形',p=>p.kind==='geo'?(p.polys||[]).some(q=>(q.pts||q).length===3)||(p.segs||[]).length>2:p.path!=null]];
  function wantChk(S,S1,show,on){const own=Object.assign({},on,show),D=Object.values(own).map(drawnOf).join('|'),hard=[],un=[];const put=(name,why)=>{const k=keyOf(name),L=S1.map((t,i)=>i).filter(i=>k&&visN(S1[i]).includes(k));if(L.length)L.forEach(i=>hard.push({i,why}));else un.push(why);};
    S.forEach(s=>{const p=own[s.id];if(!p)return;if(!TXTK.test(p.kind)||GEOY.test(s.have)){const miss=lackOf(s,D);miss.forEach(w=>put(w,'要標在圖上的「'+w+'」沒有畫'));}
      if(p.kind==='geo'||p.kind==='vector_field'){const t=s.have+' '+s.want;SHAPES.forEach(([re,n,ok])=>{const m=t.match(re);if(m&&!ok(p)&&!/面積/.test(t.slice(m.index,m.index+m[0].length+3)))put(m[0].slice(0,2)==='左右'?'左右':m[0],'老師說的「'+m[0]+'」沒有畫出來，要有'+n);});}});
    return {hard,un};}
  /* 向量場的式子要是老師給的。那堂課老師說「水往上推、力是二」，圖卻是自己挑的 (−y, x) */
  const fnN=t=>String(t||'').replace(/[−–]/g,'-').replace(/負\s*(?=[\dA-Za-z])/g,'-').replace(/\\cdot|\\times|\\left|\\right|[\s*·{}$]/g,'').replace(/²/g,'^2').replace(/³/g,'^3').toLowerCase();
  const fieldBad=(p,src)=>{if(!p||p.kind!=='vector_field'||!Array.isArray(p.F))return '';const s=fnN(src),l=p.F.map(String).filter(c=>!/^[-\d.\s−]+$/.test(c)).map(fnN).filter(c=>c.length>1&&!s.includes(c));return l.length?'老師沒有給這個向量場：'+p.F.join('、')+'。照老師說的水流或力的方向寫，沒有給就不要用向量場':'';};
  /* ── 名字有標，但位置、方向、數值、順序畫錯（12/25 晚）──
     根因：以前只查「字在不在圖上」。往左的摩擦力畫成往右、左格右格標反、R1 和 R2 的數字對調，字都在，全部算通過。
     做法：老師在 have 裡寫清楚的事實（往哪邊、多少、什麼顏色、座標、左右上下、先後）拿來跟圖比。
           欄位裡直接改得掉的（方向、數字、顏色、座標）由程式照老師的改，不用重畫；改不掉的（左右標反、順序錯）退回重畫。
           老師沒寫清楚、一句裡有兩個名字或兩個數字分不出誰是誰的，一律不判斷，不亂擋。 */
  /* 第一張圖時白板還沒打開，量不到大小：svg 的圖改在外面這頁量（版面都寫在屬性裡，不靠樣式表） */
  function posOf(doc,n){try{if(!doc.defaultView.innerWidth){if(n.tagName.toLowerCase()!=='svg'||n.querySelector('foreignObject'))return [];doc=document;}const h=doc.createElement('div'),c=doc.importNode(n,true);h.style.cssText='position:fixed;left:-6000px;top:0;width:900px;visibility:hidden;pointer-events:none';h.appendChild(c);doc.body.appendChild(h);const o=[];
    c.querySelectorAll('text,td,th,b,p,li,.texl,span,div').forEach(e=>{if(e.children.length&&e.tagName.toLowerCase()!=='text'&&!e.classList.contains('texl')||e.parentElement&&e.parentElement.closest('.texl,text'))return;const t=visN(e.textContent);if(!t||t.length>24)return;const r=e.getBoundingClientRect();if(r.width>1)o.push({t,x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height});});h.remove();return o.slice(0,80);}catch(e){return [];}}
  const DIRW={右上:45,左上:135,左下:225,右下:315,上:90,下:270,左:180,右:0},DIRE={right:0,left:180,up:90,down:270},DIRN={0:'right',180:'left',90:'up',270:'down'},UPX={k:1e3,K:1e3,M:1e6,G:1e9,m:1e-3,'μ':1e-6,u:1e-6,n:1e-9,p:1e-12};
  const COLW={紅:'紅',橘:'橘',橙:'橘',黃:'黃',綠:'綠',藍:'藍',紫:'紫',灰:'灰',red:'紅',orange:'橘',yellow:'黃',green:'綠',blue:'藍',purple:'紫',gray:'灰',grey:'灰'},colOf=c=>{const t=String(c||'').trim().toLowerCase();return COLW[t]||COLW[t[0]]||'';};
  const numU=t=>{const m=String(t).match(/([−\-]?\d+(?:\.\d+)?)\s*([a-zA-ZμΩ°%]*)/);if(!m)return null;const u=m[2],q=/^[kKMGmμunp](?=[A-ZΩF]|Hz|ol)/.test(u)&&!/^(mol|min|pH|Pa)/.test(u)?UPX[u[0]]:/^[kKMμunp]$/.test(u)?UPX[u]:1;return {v:Math.abs(parseFloat(m[1].replace('−','-'))),q,u};};
  const sameN=(a,b)=>{const r=(x,y)=>Math.abs(x-y)<=.011*Math.max(Math.abs(x),Math.abs(y),1e-15);return (!a.u||!b.u)&&r(a.v,b.v)||r(a.v*a.q,b.v*b.q);};
  const VKEY=['mag','v','value','val','E','num'];
  /* 圖裡有名字的東西：名字、方向、數值、顏色、座標；set 是照老師的改掉 */
  function elsOf(p){const o=[],P={};if(p.kind==='circuit'&&typeof p.src==='string'){p.src.split('\n').forEach((l,i)=>{const m=l.trim().match(/^([RCLVI]\w*)\s+\S+\s+\S+\s+([\d.]+\s*\S*)$/);if(m)o.push({n:m[1],num:m[2],set:{num:x=>{const L=p.src.split('\n');L[i]=L[i].replace(m[2],x);p.src=L.join('\n');}}});});
      /* 只有一顆電容時，老師會直接寫 C，不寫 C1 */o.slice().forEach(e=>{const c=e.n[0];if(e.n.length>1&&o.filter(x=>x.n[0]===c).length===1)o.push(Object.assign({},e,{n:c}));});return o;}
    if(p.kind==='geo'&&p.points&&typeof p.points==='object')Object.entries(p.points).forEach(([k,v])=>{const at=Array.isArray(v)?v:v&&Array.isArray(v.at)?v.at:null;if(!at||!at.every(x=>typeof x==='number'))return;P[k]=at;const nm=p.labels&&p.labels[k]!=null?p.labels[k]:v.label||k;if(nm)o.push({n:nm,pt:at,set:{}});});
    const deg=(a,b)=>P[a]&&P[b]?(Math.atan2(P[b][1]-P[a][1],P[b][0]-P[a][0])*180/Math.PI+360)%360:null;
    const go=(v,d,k)=>{if(!v||typeof v!=='object'||d>5)return;if(Array.isArray(v))return v.forEach(x=>go(x,d+1,k));const nm=[v.label,v.name,v.title].find(x=>typeof x==='string'&&x.trim());
      if(nm&&d){const e={n:nm,o:v,set:{}},dk=v.dir!=null?'dir':v.ang!=null?'ang':'';if(dk&&p.incline==null){const g=DIRE[v[dk]]!=null?DIRE[v[dk]]:typeof v[dk]==='number'?(v[dk]%360+360)%360:null;if(g!=null){e.dir=g;e.set.dir=x=>{v[dk]=dk==='dir'&&DIRN[x]||x;};}}else if(p.kind==='geo'&&v.from!=null&&v.to!=null&&(v.arrow||k==='vecs'))e.dir=deg(v.from,v.to);
        const nk=VKEY.find(x=>typeof v[x]==='number'||typeof v[x]==='string'&&/^[−\-]?\d/.test(v[x]));if(nk){e.num=String(v[nk]);e.set.num=(x,q)=>{v[nk]=typeof v[nk]==='number'?(v[nk]<0?-1:1)*q:x;};}else{const m=nm.match(/^(.+?)\s*[=＝:：]\s*([−\-]?\d[\d.]*\s*[a-zA-ZμΩ°%]*)$/);if(m){e.n=m[1];e.num=m[2];e.set.num=x=>{['label','name','title'].forEach(q=>{if(v[q]===nm)v[q]=nm.replace(m[2],x);});};}}
        if(/^(plot|geo|bars|scene|compare)$/.test(p.kind)){e.col=colOf(v.color);e.set.col=x=>{v.color=x;};}if(Array.isArray(v.at)&&v.at.length===2&&v.at.every(x=>typeof x==='number')&&/^(plot|geo|vector_field)$/.test(p.kind)){e.pt=v.at;}o.push(e);}
      Object.entries(v).forEach(([q,x])=>{if(q!=='points'||p.kind!=='geo')go(x,d+1,q);});};go(p,0,'');return o;}
  /* 老師寫的事實：切成小段，一段只有一個名字才算數 */
  const clauseOf=t=>{const C=[];return String(t||'').replace(/[（(]\s*([−\-]?[\d.]+)\s*[,，]\s*([−\-]?[\d.]+)\s*[)）]/g,(m,a,b)=>{C.push([+a.replace('−','-'),+b.replace('−','-')]);return '⟦'+(C.length-1)+'⟧';}).split(/[，。；;、\n]|,(?!\d)/).map(x=>({t:x,pt:(x.match(/⟦(\d+)⟧/g)||[]).map(y=>C[+y.slice(1,-1)]),s:x.replace(/⟦\d+⟧/g,' ')})).filter(x=>x.t.trim());};
  const hasN=(t,n)=>{const k=visN(n);if(!k)return false;return /^[\x00-\x7f]+$/.test(k)||/^[α-ωΑ-Ω]/.test(k)?new RegExp('(^|[^A-Za-z0-9_])'+esc(String(n).trim())+'(?![A-Za-z0-9_\'′])').test(t):visN(t).includes(k);};
  const onlyN=(c,N)=>{const L=N.filter(n=>hasN(c.t,n)),M=L.filter(n=>!L.some(m=>m!==n&&visN(m).includes(visN(n))));return M.length===1?M[0]:'';};
  const cutN=(t,n)=>String(t).split(String(n).trim()).join(' ');
  function factOf(S,N){const F={};S.forEach(s=>clauseOf(s.have).forEach(c=>{const n=onlyN(c,N);if(!n)return;const f=F[n]=F[n]||{},t=cutN(c.s,n),put=(k,v)=>{if(k in f&&JSON.stringify(f[k])!==JSON.stringify(v))f[k]=null;else if(!(k in f))f[k]=v;};
      const D=[...t.matchAll(/(?:往|向|朝|指向|水平|鉛直|垂直)(?:正|著|水平|斜)?(右上|左上|右下|左下|上|下|左|右)(?!邊的|限|標|方的)/g)];if(D.length===1&&!/變|改|轉|不|再/.test(t))put('dir',DIRW[D[0][1]]);
      const V=[...t.matchAll(/[−\-]?\d+(?:\.\d+)?\s*[a-zA-ZμΩ°%]*/g)].map(x=>x[0].trim());if(V.length===1&&!/[\^+*×÷\/√]|變|增加|減少|倍|分之|\d\s*[秒分時天年次人點層]|第|次|[xyzt]\s*[=<>]|個|條|格|步/.test(t)&&new RegExp('^\\s*[「」：:=＝是為標示大小約有往向朝上下左右正人口量值\\s]*'+esc(V[0])).test(c.s.slice(c.s.indexOf(String(n).trim())+String(n).trim().length)))put('num',V[0]);
      const K=[...t.matchAll(/([紅橘橙黃綠藍紫灰])(?:色|線|箭頭|點)/g)];if(K.length===1)put('col',COLW[K[0][1]]);
      if(c.pt.length===1&&!/從|到|往|經過|中心|圓心|半徑|高|寬/.test(t))put('pt',c.pt[0]);}));return F;}
  /* 直接改得掉的就改：回傳改了什麼 */
  function fixWrong(S,show){const o=[];Object.values(show).forEach(p=>{if(!p||typeof p!=='object')return;try{const E=elsOf(p),N=[...new Set(E.map(e=>String(e.n)))],F=factOf(S,N),cnt=n=>E.filter(e=>String(e.n)===n).length;E.forEach(e=>{const f=F[e.n];if(!f||cnt(String(e.n))>1)return;
        if(f.dir!=null&&e.dir!=null&&e.set.dir){const d=Math.abs((e.dir-f.dir+540)%360-180);if(d>(f.dir%90?80:46)){e.set.dir(f.dir);e.dir=f.dir;o.push(e.n+' 的方向');}}
        if(f.num&&e.num&&e.set.num){const a=numU(f.num),b=numU(e.num);if(a&&b&&!sameN(a,b)){e.set.num(f.num,a.v);o.push(e.n+' 的數值 '+e.num+' → '+f.num);}}
        if(f.col&&e.set.col&&e.col!==f.col){e.set.col(f.col);if(e.col)o.push(e.n+' 的顏色');}});
      /* 座標：整張一起放大縮小是可以的；有的對有的不對才是畫錯 */
      if(p.kind==='geo'){const L=E.filter(e=>e.pt&&F[e.n]&&F[e.n].pt),df=k=>L.filter(e=>Math.hypot(e.pt[0]-k*F[e.n].pt[0],e.pt[1]-k*F[e.n].pt[1])>.02*Math.max(1,k)),off=df(1),K=L.filter(e=>Math.hypot(...F[e.n].pt)>.01).map(e=>Math.hypot(...e.pt)/Math.hypot(...F[e.n].pt)),same=K.some(k=>k>.01&&!df(k).length);if(!same&&off.length&&off.length<L.length&&L.length>2)off.forEach(e=>{e.pt[0]=F[e.n].pt[0];e.pt[1]=F[e.n].pt[1];o.push(e.n+' 的座標');});}}catch(e){}});return o;}
  const MIRR=/[左右](手|腳|眼|耳|腦|肺|腎|心|室|撇|派|翼)/;
  /* 改不掉的：左右上下標反、先後錯、對照表放錯欄、曲線走勢不對、點不在線上。回傳 [{n:名字,why}] */
  function wrongOf(S,p){const o=[],T=S.map(s=>s.want+'。'+s.have).join('。');if(!p)return o;const Q=p._pos||[],at=n=>{const k=visN(n),L=Q.filter(q=>q.t===k),M=L.length?L:Q.filter(q=>q.t.startsWith(k)||q.t.endsWith(k));return M.length===1||M.length>1&&M.every(q=>Math.abs(q.x-M[0].x)<30&&Math.abs(q.y-M[0].y)<160)?M[0]:null;},cmp=(a,b,ax,w)=>{const x=at(a),y=at(b);if(!x||!y||x===y)return;const d=ax==='x'?x.x-y.x:x.y-y.y,g=Math.max(6,(ax==='x'?Math.min(x.w,y.w):Math.min(x.h,y.h))*.5);if(d>g)o.push({n:a,m:b,why:'「'+a+'」要在「'+b+'」的'+w+'，現在反過來了'});};
    if(Q.length>1&&!MIRR.test(T)){const N=[...new Set(Q.map(q=>q.t))];
      N.forEach(a=>{[['左','右','x','左邊'],['上','下','y','上面']].forEach(([l,r,ax,w])=>{if(a.startsWith(l)&&a.length<9){const b=r+a.slice(1);if(N.includes(b))cmp(a,b,ax,w);}});});
      const X={左:[],右:[],上:[],下:[]};S.forEach(s=>clauseOf(s.have).forEach(c=>{const n=onlyN(c,N.filter(x=>x.length>1||/[A-Zα-ω\u4e00-\u9fff]/.test(x)));if(!n||/^[左右上下]/.test(n))return;const L=[...cutN(c.s,n).matchAll(/(往|向|朝|的)?(左|右|上|下)(邊|側|欄|半|方|面|圖|端)/g)];if(L.length===1&&!L[0][1])X[L[0][2]].push(n);}));
      const pr=(l,r,ax,w)=>{if(X[l].length===1&&X[r].length===1&&X[l][0]!==X[r][0])cmp(X[l][0],X[r][0],ax,w);};pr('左','右','x','左邊');pr('上','下','y','上面');}
    /* 先後 */if(/^(steps|timeline|cycle)$/.test(p.kind)&&Array.isArray(p.items)&&/→|依序|順序|先|接著|步|年/.test(T)){const H=visN(S.map(s=>s.have).join('。')),I=p.items.map(x=>visN(typeof x==='string'?x:x&&(x.label||x.t)||'')),K=I.map(x=>x&&H.split(x).length===2?H.indexOf(x):-1);
      if(I.length>2&&K.every(x=>x>=0)){let br=0;K.forEach((x,i)=>{if(i&&x<K[i-1])br++;});if(br>(p.kind==='cycle'?1:0))o.push({n:String(p.items[0].label||p.items[0]),why:'順序跟老師寫的不一樣'});}}
    /* 對照表：東西放錯欄 */if(p.kind==='compare'&&Array.isArray(p.cols)&&p.cols.length>1){const H=S.map(s=>s.have).join('；'),ts=p.cols.map(c=>String(c&&c.title||'').trim()),ix=ts.map(t=>t&&H.split(t).length===2?H.indexOf(t):-1);
      if(ix.every(x=>x>=0)){const seg=x=>{const k=visN(x);if(k.length<2)return -1;let r=-1,c=0;const od=ix.map((v,i)=>[v,i]).sort((a,b)=>a[0]-b[0]);od.forEach(([v,i],j)=>{const t=visN(H.slice(v,j+1<od.length?od[j+1][0]:undefined));if(t.includes(k)){r=i;c++;}});return c===1?r:-1;};p.cols.forEach((c,i)=>[].concat(c.items||[]).forEach(x=>{const g=typeof x==='string'?seg(x):-1;if(g>=0&&g!==i&&!o.length)o.push({n:x,why:'「'+x.slice(0,12)+'」要放在「'+ts[g]+'」那一欄'});}));}}
    /* 曲線 */if(p.kind==='plot'&&Array.isArray(p.curves)){const f=c=>{try{const e=String(c.f||'').replace(/\^/g,'**');if(!e||!exprOk(e,new Set(['x'])))return null;return new Function('x',HELP+'return ('+e+');');}catch(e){return null;}},R=Array.isArray(p.x)&&p.x.length===2?p.x:[-5,5],G=p.curves.map(c=>({c,f:f(c)})).filter(g=>g.f),N=G.map(g=>String(g.c.label||g.c.id||''));
      S.forEach(s=>clauseOf(s.have+'，'+s.want).forEach(c=>{const m=c.t.match(/遞增|遞減|開口(?:向|朝)[上下]/g);if(!m||m.length>1||/先|再|後|時|區間|半|段|[<>]|不|到/.test(c.t))return;const n=onlyN(c,N.filter(Boolean)),g=n?G[N.indexOf(n)]:G.length===1?G[0]:null;if(!g)return;const y=[];for(let i=0;i<=24;i++){const v=g.f(R[0]+(R[1]-R[0])*i/24);if(isFinite(v))y.push(v);}if(y.length<12)return;let ok=0,all=0;const up=/增|上/.test(m[0]);
        if(/遞/.test(m[0]))y.forEach((v,i)=>{if(i&&Math.abs(v-y[i-1])>1e-9){all++;if(v>y[i-1]===up)ok++;}});else y.forEach((v,i)=>{if(i>1){const d=v-2*y[i-1]+y[i-2];if(Math.abs(d)>1e-9){all++;if(d>0===up)ok++;}}});if(all>5&&ok/all<.2)o.push({n:N[G.indexOf(g)]||'曲線',why:'老師說曲線'+m[0]+'，畫的是相反的'});}));
      const Y=Array.isArray(p.y)&&p.y.length===2?p.y:null,H=Y?Y[1]-Y[0]:0;(p.points||[]).forEach(q=>{if(!q||!Array.isArray(q.at)||!/切點|交點|頂點|最[高低]點|極[大小]|曲線上/.test(String(q.label||'')))return;const d=G.map(g=>Math.abs(g.f(q.at[0])-q.at[1])).filter(isFinite).sort((a,b)=>a-b);const tol=Math.max(.02,(H||Math.abs(q.at[1])||1)*.03);if(d.length===G.length&&d.length&&d[0]>tol)o.push({n:String(q.label),why:'「'+q.label+'」沒有落在曲線上'});});}
    /* 圓裡圓外、角度 */if(p.kind==='geo'){const C=p.circles||[],E=elsOf(p);const xy=c=>Array.isArray(c)?c:p.points&&(Array.isArray(p.points[c])?p.points[c]:(p.points[c]||{}).at);if(C.length===1&&xy(C[0].c)&&+C[0].r>0){const c0=xy(C[0].c),N=E.filter(e=>e.pt).map(e=>String(e.n));S.forEach(s=>clauseOf(s.have).forEach(c=>{const m=c.t.match(/圓(內|裡|外|周上|上)/);if(!m||!N.length)return;const n=onlyN(c,N),e=n&&E.find(e=>e.pt&&String(e.n)===n);if(!e)return;const r=Math.hypot(e.pt[0]-c0[0],e.pt[1]-c0[1])/C[0].r,k=m[1];if(/內|裡/.test(k)&&r>.99||k==='外'&&r<1.01||/上/.test(k)&&Math.abs(r-1)>.04)o.push({n,why:'「'+n+'」要在圓'+k});}));}
      const pt=k=>{const v=p.points&&p.points[k];return Array.isArray(v)?v:v&&v.at;};(p.angles||[]).forEach(g=>{const m=String(g&&g.label||'').match(/^\D{0,6}(\d+(?:\.\d+)?)\s*(°|度)$/),a=g&&pt(g.at),b=g&&pt(g.from),c=g&&pt(g.to);if(!m||!a||!b||!c)return;let d=Math.abs(Math.atan2(b[1]-a[1],b[0]-a[0])-Math.atan2(c[1]-a[1],c[0]-a[0]))*180/Math.PI;if(d>180)d=360-d;if(Math.min(Math.abs(d-m[1]),Math.abs(360-d-m[1]))>6)o.push({n:g.label,why:'角標 '+g.label+'，畫出來是 '+Math.round(d)+'°'});});}
    return o.slice(0,3);}
  window.__mixWrong=async(have,p,want)=>{const S=[{id:'f1',want:want||'',have,must:[]}],q=JSON.parse(JSON.stringify(p)),fix=fixWrong(S,{f1:q}),e=await figDraw(q);return {e,fix,wrong:wrongOf(S,q),p:q};};   /* 測試用 */
  const symOf=t=>{const o=[];const re=/([A-Za-z]+)/g;let m;while((m=re.exec(t))){const w=m[1],pre=t.slice(0,m.index).trimEnd();if(UNITW.test(w)&&/[\d零一二兩三四五六七八九十百千半幾]$/.test(pre))continue;if(/^(ok|okay|app|ai|vs|etc|hi|yes|no)$/i.test(w))continue;o.push(GRK[w]||GRK[w.toLowerCase()]||w);}(t.match(/[α-ωΑ-Ω∂∇∫∮]/g)||[]).forEach(x=>o.push(x));return [...new Set(o)];};
  const RESN='(負)?((?:[零一二兩三四五六七八九十百千]+(?:點[零一二三四五六七八九]+)?(?:分之[零一二兩三四五六七八九十百]+)?)|\\d+(?:\\.\\d+)?)',RES=new RegExp('(?:等於|得到|就是|得出|得|答案是|算出來是|總共是?|剩下?|為)\\s*'+RESN+'(?=\\s*(?:[，。、；！？,.!?]|$|N\\b|m\\b|J\\b|V\\b|A\\b|公尺|公分|公斤|公克|焦耳|牛頓|伏特|安培|瓦特|歐姆|度|秒|莫耳|倍))','g');
  const resOf=t=>{const o=[];let m;RES.lastIndex=0;while((m=RES.exec(t)))o.push(m[2]);return o;};
  const cnV=x=>[...numSet(x)][0];
  const resIn=(x,V,N)=>/分之/.test(x)?x.split('分之').every(q=>N.has(cnV(q)))||N.has(+(cnV(x.split('分之')[1])/cnV(x.split('分之')[0])).toPrecision(6)):cnV(x)==null||N.has(cnV(x));
  /* 說法 → 式子：放在圖旁邊用。「P 等於負 y」→「P = −y」 */
  const cnFig=x=>/分之/.test(x)?x.split('分之').reverse().map(cnV).join('/'):String(cnV(x)??x);
  /* 一句裡每個小句各寫一行；「得到零」沒有主詞，就用前面說到的那一邊或那個符號 */
  function mathOf(t,b0){let sb=b0||'',sd=!!b0;const o=[];String(t).replace(/[。！？!?；;]/g,'').split(/，|,/).forEach(x=>{const m=x.match(SIDE);if(m){sb=m[0];sd=1;}const q=math1(x).replace(/^(這一?段|這條邊|兩邊合起來)(?= [=≈])/,()=>sd?'':'$1').trim();if(!sd&&/^[A-Za-zα-ω]/.test(q)&&!/^[=≈]/.test(q))sb=q.split(/[=≈]/)[0].trim();if(q&&/=|≈/.test(q)){if(/^[=≈]/.test(q)){if(sb)o.push(sb+' '+q);}else o.push(q);}});return o;}
  const UNZ={毫安:'mA',毫安培:'mA',安培:'A',伏特:'V',伏:'V',牛頓:'N',焦耳:'J',瓦特:'W',瓦:'W',歐姆:'Ω',公尺:'m',公斤:'kg',公分:'cm',秒:'s',毫秒:'ms'};
  /* 「P = −1」「右邊 = 1」這種一個名字配一個值的，整條都要看得到：只看到別處有 1 不算 */
  const PAIR=/^([A-Za-zα-ωΔ][A-Za-zα-ω']{0,2}|.?.?[上下左右底斜鄰對]邊|.{1,3}量) = (−?[\d.]+)/;
  function math1(t){let c=String(t);c=c.replace(/^(所以|那麼|這時候?|因此|結果|於是|這次取?|先|再|結果|可是|這裡|也就是|接著|然後|而|就|最後|四段相加)+/,'');
    c=c.replace(/([零一二兩三四五六七八九十百千]+)分之([零一二兩三四五六七八九十百千]+)/g,(m)=>cnFig(m)).replace(/(?<=等於|得到|就是|答案是|是|為|負|正|加|減|乘|除以|\s)[零一二兩三四五六七八九十百千]+(點[零一二三四五六七八九]+)?(?![個條步種直樣般定圈小整次段塊張格支])/g,cnFig).replace(/\s*(就等於|等於|答案是|就是|得到|(?:固定)?(?:是|為)(?=\s*[−負正\d]))\s*/g,' = ').replace(/\s*約 = /g,' ≈ ').replace(/\s*(加上?)\s*/g,' + ').replace(/\s*(減掉?|減去)\s*/g,' − ').replace(/\s*(乘上?|乘以)\s*/g,' × ').replace(/\s*除以\s*/g,' ÷ ').replace(/負\s*(?=[\dA-Za-zα-ω(])/g,'−').replace(/正(?=\d)/g,'').replace(/^(.{0,3}邊)的\s*(?=[A-Za-z])/,'').replace(/(\d)\s*(毫安培?|安培|伏特?|牛頓|焦耳|瓦特?|歐姆|公尺|公斤|公分|秒|毫秒)/g,(m,n,u)=>n+' '+UNZ[u]).replace(/\s*的?平方/g,'²').replace(/\s*的?三次方/g,'³').replace(/\bdelta\s*/gi,'Δ').replace(/\bd ([xytrsθ])\b/g,'d$1');for(const g in GRK)if(g.length>2&&/[α-ω]/.test(GRK[g]))c=c.replace(new RegExp('\\b'+g+'\\b','gi'),GRK[g]);return c.trim().slice(0,26);}
  /* 畫面上看得到的字：fig＝圖裡的（不含純文字面板），all＝全部 */
  /* 沒有畫過的樣本時只取內容值，不能整塊轉成文字：欄位名（points、from…）裡的字母會被當成畫面上有 */
  const valOf=v=>typeof v==='string'||typeof v==='number'?String(v):Array.isArray(v)?v.map(valOf).join(' ; '):v&&typeof v==='object'?Object.entries(v).map(([k,x])=>/^(kind|id|color|icon|dir|type|arrow|from|to|on)$/.test(k)?'':(/^[A-Z]'?$|[^\x00-\x7f]/.test(k)?k+' ':'')+valOf(x)).join(' ; '):'';
  function seenOf(show,on,side){const G=p=>(p._t!=null?p._t:valOf(p))+' '+(p.cap||'')+' '+(p.title||''),by={};Object.entries(Object.assign({},on,show)).forEach(([id,p])=>{if(p&&p.kind)by[id]={t:G(p),txt:TXTK.test(p.kind)};});const raw=Object.values(by).map(x=>x.t).concat(side||[]).join(' ; ');
    return {by,fig:visN(Object.values(by).filter(x=>!x.txt).map(x=>x.t).join(' ')),any:Object.values(by).some(x=>!x.txt),all:visN(raw),n:numSet(raw)};}
  /* 核對一格：回傳 hard（圖形缺了，要重畫）、side（字或結果缺了，寫在旁邊）、foc（每句亮哪裡） */
  function seeChk(S1,at,show,on){const side=[],hard=[],foc=[];const nA=at===null;at=at&&typeof at==='object'?at:{};let W=seenOf(show,on),b0='';
    S1.forEach((t,i)=>{const v=String(at[i+1]==null?'':at[i+1]).trim(),need=[],sd=sidesOf(t).filter(x=>!W.fig.includes(x)),spc=spcOf(t);let hit='';
      const m=v.match(/^(f\d+t?)\s*[:：]\s*(.+)$/);if(m&&W.by[m[1]]&&inTxt(m[2],visN(W.by[m[1]].t)))hit=m[1]+':'+m[2];
      if(sd.length)need.push('說到「'+sd.join('、')+'」，圖上沒有');
      else if(spc&&!W.any)need.push('在講圖形或走法，但畫面上只有文字');
      else if(spc&&v&&!hit&&/^f\d/.test(v))need.push('at 寫「'+v.slice(0,20)+'」，圖上找不到這幾個字');
      else if(spc&&!nA&&(!v||v==='!'||v==='-'&&/看.{0,3}(這|那|中間|[上下左右])|這(支|條|塊|段|根)/.test(t)))need.push('說的東西圖上沒有');
      if(need.length)hard.push({i,why:need.join('；')});
      if(/^\+/.test(v)&&v.length>1&&!inTxt(v.slice(1),W.all))side.push(v.slice(1).trim().slice(0,30));else if(m&&!hit&&!spc&&[...visN(m[2])].some(c=>visN(t).includes(c)))side.push(m[2].slice(0,24));
      const V1=visN(W.all+' '+side.join(' ')),N1=side.length?numSet(side.join(' ; ')):null,ms=symOf(t).filter(x=>!V1.includes(visN(x))),mr=resOf(t).filter(x=>!resIn(x,V1,W.n)&&!(N1&&resIn(x,V1,N1)));
      const MT=mathOf(t,b0);{const k=t.match(SIDE);if(k)b0=k[k.length-1];else if(/加起來|相加|合起來|總/.test(t))b0='';}const miss1=q=>{const p=q.match(PAIR);return p&&!V1.includes(visN(p[0]))&&!(/量$/.test(p[1])&&V1.includes(visN(p[1]))&&V1.includes('='+visN(p[2])));};if(ms.length||mr.length||MT.some(miss1)){const Q=MT.filter(q=>miss1(q)||ms.some(x=>visN(q).includes(visN(x)))||mr.some(x=>resIn(x,'',numSet(q))));Q.forEach(q=>side.push(q));const V2=visN(Q.join(' ')),N2=numSet(Q.join(' ; ')),l=ms.filter(x=>!V2.includes(visN(x))).concat(mr.filter(x=>!resIn(x,'',N2)&&!/^[零一]$/.test(x)).map(cnFig));if(l.length)side.push(l.join('、'));}
      if(hit)foc.push([i,hit]);else if(side.length&&/^\+/.test(v))foc.push([i,'+'+v.slice(1).trim().slice(0,30)]);});
    return {hard,side:side.filter((x,i)=>!side.some((y,j)=>j!==i&&(visN(y)===visN(x)?j<i:/[=≈]/.test(y)&&visN(y).startsWith(visN(x)+'=')))),foc};}
  window.__mixWant=(see,say,show,on)=>{const S=[].concat(see).map((x,i)=>Object.assign({id:'f1',want:'',have:'',must:[]},x));return Object.assign(wantChk(S,sentOf(say),show,on||{}),{field:Object.values(show).map(p=>fieldBad(p,S.map(x=>x.want+x.have).join()+say)).filter(Boolean),thing:S.map(thingOf)});};
  window.__mixSee=(say,at,show,on)=>seeChk(sentOf(say),at,show,on||{});
  const unusedOf=show=>Object.entries(show||{}).flatMap(([id,p])=>(p&&p._un||[]).map(k=>p.kind+' 沒有「'+k+'」這個欄位，你寫在裡面的東西沒有畫出來'));
  /* 圖補不出來的句子：請 Haiku 照畫面上有的改寫；改不成就不念 */
  const FX_SYS='老師念的稿子要跟畫面一致。給你畫面上看得到的字，和幾句「畫面上沒有」的話。把每一句改寫：道理、原因、數字、結論全部留著，只把「指著圖」的說法拿掉，不提畫面上沒有的邊、線、箭頭、顏色；要接得上前後句，口語，跟原句差不多長。每一句都要有內容，不可以留空。只輸出 JSON：{"句子編號":"改寫後的話"}';
  /* 改寫也不行：只拿掉指著圖的那幾個小句，講道理的留著；整句都在指圖才不念 */
  const cutSay=(t,W)=>{const L=t.replace(/[。！？!?；;]+$/,'').split(/，|,/).filter(x=>!(SPC.test(x)&&PNT.test(x))&&!(x.match(SIDE)||[]).some(y=>!W.all.includes(y)));const r=L.join('，').replace(/^(所以|但是|可是|而且|卻|也|就)/,'').trim();return r.replace(/[^\u4e00-\u9fff]/g,'').length>=5?r+(/[？?]$/.test(t)?'？':'。'):'';};
  const GEOD=()=>{const r=KDN.geo;return r?kdDoc([r]):'';};
  async function sayFix(S1,hard,show,on,side){const t0=T(),out=S1.slice(),W=seenOf(show,on,side);let o={};try{const r=await Claude.call({system:[{type:'text',text:FX_SYS}],messages:[{role:'user',content:'畫面上看得到：'+Object.values(W.by).map(x=>x.t.slice(0,500)).concat(side).join('；')+'\n\n整段話：'+S1.join('')+'\n\n要改的：\n'+hard.map(h=>(h.i+1)+'. '+S1[h.i]).join('\n')}],m:'claude-haiku-5-5',effort:'low',max_tokens:400,timeout:3000,task:'figfix'});o=parseAll(String(r&&r.text||''))||{};}catch(e){}
    hard.forEach(h=>{const q=String(o[h.i+1]||'').trim(),src=numSet(S1.join('')),ok=q&&!spcOf(q)&&!(q.match(SIDE)||[]).some(x=>!W.all.includes(x))&&!symOf(q).some(x=>!W.all.includes(visN(x)))&&!resOf(q).some(x=>!resIn(x,W.all,W.n)&&!resIn(x,'',src));out[h.i]=ok?(/[。！？!?；;]$/.test(q)?q:q+'。'):cutSay(S1[h.i],W);if(!out[h.i])FGS.cut=(FGS.cut||0)+1;});FGS.xms.push(Math.round(T()-t0));return out;}
  /* 老師要指、圖上沒有的式子：寫在圖旁邊，講到哪一步就多一行；換新圖就跟著收掉 */
  function figSide(base,S,F,on,miss){const s=S[S.length-1],h=F[s.fig];if(!h)return;const id=s.id+'t',old=s.old&&on[id]&&Array.isArray(on[id].src)?on[id].src:[],nw=miss.filter(w=>!old.some(x=>visN(x)===visN(w)));
    if(nw.length){/* 同一個名字換了新的值（P = 0 → P = −1）：舊的拿掉，不要兩個並排 */const lh=x=>(String(x).match(PAIR)||[])[1],nl=nw.map(lh).filter(Boolean),L=old.filter(x=>!nl.includes(lh(x))).concat(nw.filter((x,i)=>!lh(x)||nl.lastIndexOf(lh(x))===nw.slice(0,i+1).filter(lh).length-1)).slice(-6);on[id]=base.show[id]={kind:'text',src:L};tlog('挑圖','圖上沒有位置寫的，放在旁邊：'+nw.join('、').slice(0,60));}
    else if(old.length)base.show[id]=on[id];
    /* 換成別張圖：前一張旁邊的式子先收掉，畫面只留現在講的 */Object.keys(on).filter(k=>/^f\d+t$/.test(k)&&k!==id).forEach(k=>{delete on[k];base.hide=[].concat(base.hide||[],k);});return on[id]?id:'';}
  /* 給老師看的：畫面上實際畫了什麼（沒畫出來的欄位已經拿掉），不是他自己當初寫的要求 */
  const figHas=p=>{if(!p)return '';const o=[],go=(v,d,k)=>{if(o.length>24||d>6)return;if(typeof v==='string'){const t=v.trim();if(t&&t.length<=40&&!CLR.test(t)&&!/^(kind|id|color|from|to|on|dir|type|arrow|icon)$/.test(k))o.push(t);}else if(Array.isArray(v))v.forEach(x=>go(x,d+1,k));else if(v&&typeof v==='object')Object.entries(v).forEach(([a,x])=>go(x,d+1,a));};Object.entries(p).forEach(([k,v])=>{if(!/^(kind|id|pin)$/.test(k))go(v,0,k);});return (KDN[p.kind]?KDN[p.kind].use.split(/[；;，：]/)[0]+'｜':'')+[...new Set(o)].join('、').slice(0,200);};
  const FM=new Map();let fgWarm=-1e9;
  const figSys=()=>[{type:'text',text:fgFixed(),cache_control:{type:'ephemeral'}}];
  const figWarm=()=>{if(!AR()||T()-fgWarm<240000)return;fgWarm=T();Claude.call({system:figSys(),messages:[{role:'user',content:'warmup'}],m:'claude-haiku-5-5',effort:'low',max_tokens:0,timeout:15000,task:'figwarm'}).catch(()=>{fgWarm=-1e9;});};
  function figAsk(msgs,ms,task){return Claude.call({system:figSys(),messages:msgs,m:'claude-haiku-5-5',effort:'low',max_tokens:1800,timeout:ms,task:task||'figpick'}).then(r=>String(r&&r.text||''));}
  /* 一格的圖：回傳要給引擎的那格（raw） */
  async function figOne(a,f){const nm=x=>String(x||'').replace(/\s+/g,'').slice(0,16);
    const base=Object.assign({},f);delete base.see;delete base.clear;
    const F=a.fg||(a.fg=JSON.parse(JSON.stringify(a.fgPrev||{}))),on=a.fon||(a.fon={});   /* F：名字 → 編號、內容；fon：這段畫面上的 */
    if(!a.fgN)a.fgN=Math.max(0,...Object.values(F).map(x=>+String(x.id).slice(1)||0));
    if(Array.isArray(f.keep)||typeof f.keep==='string')base.keep=[].concat(f.keep).map(n=>F[nm(n)]?F[nm(n)].id:n);
    const cl=[].concat(f.clear||[]).map(n=>F[nm(n)]&&F[nm(n)].id).filter(Boolean);if(cl.length){base.hide=[].concat(base.hide||[],cl);cl.slice().forEach(id=>{delete on[id];if(on[id+'t']){delete on[id+'t'];base.hide.push(id+'t');}});}
    if(base.show&&typeof base.show==='object'&&Object.keys(base.show).length)return tag(base,a);   /* 重放舊圖（recall），或老師自己寫好了 */
    let S=[].concat(f.see||[]).filter(Boolean).slice(0,2).map(s=>typeof s==='string'?{want:s}:s).filter(s=>s.want||s.have).map(s=>({fig:nm(s.fig)||'圖',want:String(s.want||'').slice(0,300),have:(typeof s.have==='string'?s.have:s.have?JSON.stringify(s.have):'').slice(0,1500),must:[].concat(s.must||[]).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim().slice(0,24)).slice(0,5)})).map(s=>calcAll(s));
    base.show={};const say=calcSay(String(f.say||''),'').slice(0,600),S1=sentOf(say);
    /* 沒有換圖、接著講：說的東西也要在現在的畫面上 */
    const redoSay=S2=>{const k=a.frames.length,sp=a.said&&a.said[k]||'';let n=0,c='';while(n<S1.length&&c.length<sp.length)c+=S1[n++];base.say=(n?S1.slice(0,n).join(''):'')+S2.slice(n).filter(Boolean).join('');if(!base.say.trim())base.say='看旁邊寫的這一行。';base._fx=1;};
    if(!S.length){const L=Object.entries(F).filter(([n,x])=>on[x.id]),l=L[L.length-1];if(!l||!S1.length)return base;const c=seeChk(S1,null,{},on);if(c.side.length)figSide(base,[{id:l[1].id,fig:l[0],old:1}],F,on,c.side);
      if(c.hard.length){const S2=await sayFix(S1,c.hard,{},on,c.side);tlog('話圖','畫面上沒有，這句不照念：'+c.hard.map(h=>'「'+S1[h.i].slice(0,16)+'」'+(S2[h.i]?'改成「'+S2[h.i].slice(0,20)+'」':'拿掉')).join('；'));redoSay(S2);}return base;}S.forEach(s=>{const h=F[s.fig];if(h){s.id=h.id;s.old=h.p;}else{s.id='f'+(++a.fgN);F[s.fig]={id:s.id};}});
    S.forEach(s=>{if((a.ban||[]).length)s.must=s.must.filter(m=>!a.ban.some(w=>hasW(m,w)));});const C=figCand(a,S,say),ids=S.map(s=>s.id),others=Object.keys(on).filter(id=>!ids.includes(id)).map(id=>id+'：'+JSON.stringify(on[id]).slice(0,300));
    const mat=MAT.pin>=0&&MAT.items[MAT.pin]?String(MAT.items[MAT.pin].x||'').slice(0,800):'';
    const u='科目：'+(subjNow()||'—')+(a.title?'｜這段：'+a.title:'')+(mat?'\n正在講的題目原文：'+mat:'')+'\n\n【這次可能合適的圖：詳細用法】（範例省略了 kind，寫的時候一定要加；都不合適就從上面全部的圖裡挑）\n'+C.map(r=>kdDoc([r])+(FSTILL.has(r.names[0])?'':'（會動）')).join('\n')+
      (S.some(s=>s.old)||others.length?'\n\n【畫面上現在的圖】\n'+S.filter(s=>s.old).map(s=>s.id+'：'+JSON.stringify(s.old).slice(0,2500)).concat(others).join('\n'):'')+
      '\n\n【老師這格說】\n'+S1.map((x,i)=>(i+1)+'. '+x).join('\n')+'\n\n'+S.map(s=>'【'+s.id+'：'+(s.old?'接著改畫面上的這張':'新的圖')+'】'+s.fig+'\n要看到：'+s.want+(s.have?'\n圖裡有：'+s.have:'')+(s.must.length?'\n一定要看得到：'+s.must.join('、'):'')).join('\n')+((a.ban||[]).length?'\n\n【學生還沒學到，圖上不能寫、不能標】'+a.ban.join('、'):'');
    const key=hash(u);if(!FM.has(key)){FM.set(key,figCall(a,u,S,ids,say+' '+a.q+' '+mat+' '+S.map(s=>s.want+' '+s.have+' '+s.must.join(' ')+' '+JSON.stringify(s.old||'')).join(' ')+' '+others.join(' '),C,Object.assign({},on),S1));while(FM.size>30)FM.delete(FM.keys().next().value);}
    const o0=await FM.get(key),o=JSON.parse(JSON.stringify(o0));S.forEach(s=>{const p=o0.show[s.id];if(p&&p._t!=null&&o.show[s.id])Object.defineProperty(o.show[s.id],'_t',{value:p._t,configurable:true});});S.forEach(s=>{const p=o.show[s.id];if(p){F[s.fig]={id:s.id,p,want:s.want};on[s.id]=p;}});
    base.show=o.show;const sid=figSide(base,S,F,on,(o._m||[]).concat(o._side||[]).filter((LA=>w=>!LA.includes(visN(w)))(lackAll(S,Object.assign({},on,o.show)))));const ok=x=>on[String(x||'').split(':')[0]];const mv=x=>{const [i,...w]=String(x||'').split(':'),t=visN(w.join(':'));return sid&&t&&on[sid].src.some(y=>visN(y)===t)?sid+':'+on[sid].src.find(y=>visN(y)===t):x;};
    const mk=[].concat(o.mark||[]).filter(m=>m&&typeof m==='object'&&ok(m.on)).map(m=>Object.assign({},m,{on:mv(m.on)}));if(mk.length)base.mark=mk;
    /* 念到哪一句，就亮那一句說的東西（以前是一開始就輪流亮完，跟說話無關） */
    const S2=o._say||S1,fo=[],fa=[];(o._foc||[]).forEach(([i,x])=>{if(!S2[i])return;if(x[0]==='+'){if(!sid)return;x=mv(sid+':'+x.slice(1));}if(!ok(x)||fo[fo.length-1]===x)return;fo.push(x);fa.push(+Math.max(0,S2.slice(0,i).join('').length/4.6-1).toFixed(1));});if(fo.length){base.focus=fo;base.fat=fa;}
    /* 有改寫：已經念出去的那段不動，後面換成改過的 */
    if(o._say)redoSay(S2);
    return tag(base,a);}
  async function figCall(a,u,S,ids,src,C,on,S1){on=on||{};S1=S1||[];const t0=T(),N=numSet(src),fix=o=>{if(!o)return o;if(!o.show&&(o.mark||o.focus))o.show={};if(!o.show)return o;const ks=Object.keys(o.show),sh={};ids.forEach((id,i)=>{const p=o.show[id]||(ks.length===ids.length?o.show[ks[i]]:null);if(p)sh[id]=p;});
      /* 圖不變、只寫 mark 或 focus：以前算「沒有 show」退回重挑（那堂課最常見的退回原因），現在就用原本那張 */
      S.forEach(s=>{if(!sh[s.id]&&s.old)sh[s.id]=JSON.parse(JSON.stringify(s.old));});ids.forEach(id=>{if(sh[id]){sh[id]=calcAll(sh[id]);kdFix(id,sh[id]);}});if(LSG('mixa_wrong')!=='0'){const w=fixWrong(S.filter(q=>sh[q.id]),sh);if(w.length){FGS.auto=(FGS.auto||0)+w.length;tlog('挑圖','照老師說的改正：'+w.slice(0,4).join('、'));}}return Object.assign({},o,{show:sh});};
    let tR=0,msgs=[{role:'user',content:u}],why='',o=null,n=0,best=null,bad='',pre=null;FGS.n++;const rest=Object.fromEntries(Object.entries(on).filter(([id])=>!ids.includes(id)));
    const judge=(o,q)=>{const c=seeChk(S1,o.at,o.show,rest),un=unusedOf(o.show),w=wantChk(S,S1,o.show,rest);w.hard.forEach(h=>{const e=c.hard.find(x=>x.i===h.i);if(e){if(!e.why.includes(h.why))e.why+='；'+h.why;}else c.hard.push(h);});c.hard.sort((a,b)=>a.i-b.i);un.push(...w.un);{const vt=(a.ban||[]).length?Object.values(o.show).map(p=>(p._t!=null?p._t:valOf(p))+' '+(p.cap||'')+' '+(p.title||'')).join(' ; '):'';(a.ban||[]).filter(x=>hasW(vt,x)).slice(0,3).forEach(x=>un.push('「'+x+'」學生還沒學到，不要寫在圖上'));}ids.forEach(id=>{const f=fieldBad(o.show[id],src);if(f)un.push(f);});if(LSG('mixa_wrong')!=='0')ids.forEach(id=>wrongOf(S.filter(q=>q.id===id),o.show[id]).forEach(x=>{FGS.wr=(FGS.wr||0)+1;const L=S1.map((t,i)=>i).filter(i=>[x.n,x.m].some(n=>n&&hasN(S1[i],n)));L.length?L.forEach(i=>{const e=c.hard.find(y=>y.i===i);if(e)e.why+='；'+x.why;else c.hard.push({i,why:x.why});}):un.push(x.why);}));c.hard.sort((a,b)=>a.i-b.i);return {o,c,un,miss:q.miss,sc:c.hard.length*10+un.length*3+c.side.length};};
    for(;n<3;n++){if(n===2&&!(best&&best.c.hard.length))break;/* 第三次：只有還缺圖形時。同時先請 Haiku 改寫，第三次還是缺就不用再等一輪（約 0.7 秒） */if(n===2)pre={b:best,p:sayFix(S1,best.c.hard,best.o.show,rest,best.c.side)};let t='';bad='';try{t=await figAsk(msgs,n?5000:6500,n?'figre':'');o=fix(figFull(t));why=o?await figChk(o,ids,N):'不是合法的 JSON';if(!why){const q=await figSoft(o,ids,S,on);if(q.miss.length)FGS.lack=(FGS.lack||0)+1;const g=judge(o,q);if(!best||g.sc<best.sc)best=g;
          /* 圖形缺了才重畫；缺的只是字或結果，寫在旁邊就好，不白等一次 */if(g.c.hard.length||g.un.length)bad=[...g.c.hard.map(h=>'第 '+(h.i+1)+' 句'+h.why),...g.un].join('；');}}catch(e){o=null;why=String(e&&e.message||e).slice(0,40);}
      if(n)FGS.rms.push(Math.round(T()-tR));else tR=T();if(!why&&!bad)break;const w=why||bad;log('MIX A','挑圖沒過：'+w.slice(0,90));FGS.why.push(w.slice(0,110));if(FGS.why.length>30)FGS.why.shift();
      msgs=t?[{role:'user',content:u+'\n\n【上一次畫的不能用】'+t.slice(0,1500)+'\n原因：'+w+'\n改正後重新輸出完整的 JSON；'+(bad&&GEOD()&&!u.includes(GEOD())?'geo 的用法：'+GEOD()+'\n':'')+(bad?'老師說的每一邊、每條線、每支箭頭都要真的畫出來並寫上名字，這種圖沒有那個欄位就換 geo 自己畫。':'是圖選錯就換一種。')}]:msgs;}
    /* 換了圖反而少東西：畫面上原本那張說得清楚，就留著原本的 */
    if(S.length===1&&S[0].old&&(!best||best.c.hard.length)){const p=JSON.parse(JSON.stringify(S[0].old)),sh={[S[0].id]:p};await figDraw(p);const g=judge({show:sh,at:best&&best.o.at||{}},{miss:[]});if(!best||g.c.hard.length<best.c.hard.length){best=g;FGS.fb++;tlog('挑圖','新的圖少了老師說的東西，留著原本那張');}}
    if(best){why='';o=best.o;Object.values(o.show).forEach(p=>(p._un||[]).forEach(k=>delete p[k]));
      /* 這格說到兩段以上：不要整格只亮其中一段（嘴上說下邊、亮的是右邊），改成念到哪句亮哪個名字 */if(sidesOf(S1.join('')).length>1)Object.values(o.show).forEach(p=>{if(p.path&&typeof p.path==='object')delete p.path.on;if(p.kind==='geo'||p.kind==='vector_field')delete p.on;});const hd=best.c.hard;let sd=best.c.side;
      if(hd.length){const L=await(pre&&pre.b===best?pre.p:sayFix(S1,hd,o.show,rest,sd));Object.defineProperty(o,'_say',{value:L,configurable:true,enumerable:true});FGS.fix=(FGS.fix||0)+hd.length;tlog('話圖','畫面上沒有，這句不照念：'+hd.map(h=>'「'+S1[h.i].slice(0,16)+'」'+(L[h.i]?'改成「'+L[h.i].slice(0,20)+'」':'拿掉')).join('；'));}
      o._side=sd;o._foc=best.c.foc;o._miss=best.miss;}
    /* 12/25 12:20 那堂：31 次有 16 次重挑後還是少字。根因：line_integral、numline 這些圖根本沒有地方寫 dt、x²=2，重挑只是多等 1.2 秒。
       現在：圖對了就直接用，圖上沒有的式子由程式寫在旁邊的「算式」面板（figSide）。 */
    const ms=T()-t0;FGS.ms.push(Math.round(ms));if(FGS.ms.length>200)FGS.ms.shift();
    if(why){FGS.fb++;const sh={};S.forEach(s=>{/* 上一段的圖換段時已經收掉，以前這裡什麼都不放，畫面就空了（「目前沒有畫面」） */const b=on[s.id]?figBack(s,s.old):s.old&&!s.must.some(w=>!inTxt(w,visN(JSON.stringify(s.old))))?s.old:figBack(s,null);if(b)sh[s.id]=b;});tlog('挑圖','兩次都沒過（'+why.slice(0,40)+'），'+(Object.keys(sh).length?'改放重點文字':'畫面留著原本的圖')+'，'+(ms/1000).toFixed(1)+' 秒');/* 退回文字也一樣核對，不能照念圖上沒有的東西 */const c=seeChk(S1,null,sh,on),r={show:sh,_side:c.side,_foc:c.foc};if(c.hard.length)r._say=await sayFix(S1,c.hard,sh,on,c.side);return r;}
    n?FGS.re++:FGS.ok++;const ks=ids.map(id=>o.show[id].kind);ks.forEach(k=>{FGS.k[k]=(FGS.k[k]||0)+1;});tlog('挑圖',S.map(s=>s.fig).join('、')+' → '+ks.join('、')+'（候選第 '+ks.map(k=>{const i=C.findIndex(r=>r.names.includes(k));return i<0?'外':i+1;}).join('、')+'），'+(ms/1000).toFixed(1)+' 秒'+(n?'，重挑一次':''));o._m=o._miss||[];return o;}
  /* 一格接一格排隊（後一格要看前一格畫了什麼）；聲音不等它 */
  function figFeed(a,f,my){const fk=a.fkN=(a.fkN==null?0:a.fkN+1);a.fw=(a.fw||0)+1;dryTick(a);a.fc=(a.fc||Promise.resolve()).then(()=>a.stop||a.dead?{say:f.say,show:{}}:figOne(a,f)).catch(e=>{log('MIX A','挑圖出錯：'+String(e&&e.message||e).slice(0,50));return {say:f.say,show:{}};}).then(raw=>{a.fw--;if(a.dead||a.nx||a.stop)return;if(!a.f0)a.f0=T();a.frames.push({raw});push(my,a);if(a===A)setBoard();(a.fOk=a.fOk||[])[fk]=raw._fx?{say:raw.say}:{};sayRel(a);});}
  /* 開口的閘門：第 k 格的圖核對完，才念第 k 格。第 0 格的第一句（還沒指圖）先念，不拖慢開口 */
  function sayGap(a,k,w,had){try{if(!k&&!had||w.gp)return;w.gp=1;FGS.hold.push(Math.round(T()-(w.t1||T())));const L=window.__triLive;FGS.gap.push(L&&L.playEnd>0&&!L.playing2()?Math.round(performance.now()-L.playEnd):0);}catch(e){}}
  /* 不指圖、沒有式子和結果的句子，圖還沒好也可以先念。
     根因（14:12 那堂講到一半沒聲音 4 次，最久 3.5 秒）：只放第 0 格的第一句，約 2 秒就念完，圖要 4～5 秒才核對完；後面的格整格都要等。
     現在：聲音快念完、圖還沒好時，把這格開頭連續幾句不指圖的先念；說到圖的那句還是等圖。localStorage mixa_dry=0 關 */
  const safeS=t=>!(SPC.test(t)&&!EQS.test(t))&&!/看|這裡|那裡|圖|畫|兩邊|圈出|沿|垂直|[兩三四五]條|都是[零一二三四五六七八九十\d]/.test(t)&&!(t.match(SIDE)||[]).length&&!symOf(t).length&&!resOf(t).length;
  /* first：第 0 格的第一句照舊放寬（「先看這個」可以），其他句子說到圖就停 */
  function safeOf(t,n,first){let o='';for(const x of String(t).match(/[^。！？!?；;]+[。！？!?；;]+/g)||[]){if(!n--)break;const ok=safeS(x)||first&&!o&&!(SPC.test(x)&&!EQS.test(x)||symOf(x).length||resOf(x).length);if(!ok)break;o+=x;}return o;}
  window.__mixSafe=(t,k)=>safeOf(t,4,!k);
  const sayDry=()=>{if(LSG('mixa_dry')==='0')return false;const L=window.__triLive;return !!(L&&L.playEnd>0&&L.playEnd-performance.now()<1500);};
  function dryTick(a){if(a.dT)return;a.dT=setInterval(()=>{if(a.dead||a.stop||!a.fw||A!==a){clearInterval(a.dT);a.dT=0;return;}if(sayDry())sayRel(a);},250);}
  function sayRel(a,all){if(!a.h||!a.saw)return;for(let k=a.rk||0;k<a.saw.length;k++){const w=a.saw[k],g=(a.fOk||[])[k];let t=g&&g.say!=null&&w.done?g.say:w.t;if(!g&&!all){const dry=sayDry();if(k&&!dry)return;t=safeOf(w.t,dry?4:1,!k);if(!t)return;}else if(g&&g.say!=null&&!w.done)return;
      const had=a.said[k]||'';if(t.length>had.length&&t.startsWith(had)){sayGap(a,k,w,had);a.h.say(k,t.slice(had.length));a.said[k]=t;}else if(!had&&!t)a.said[k]='';if(!g&&!all||!w.done)return;a.rk=k+1;}
    if(a.askQ&&a.said.length){const q=a.askQ;a.askQ='';a.qok=1;qSay(a,q);}}
  /* 整段寫完：等圖都核對完、話都放出去，才算講完 */
  async function sayDone(a){try{await a.fc;}catch(e){}if(a.dead)return;sayRel(a,true);}
  /* 有重疊：請 Haiku 照原因重寫那一格 */
  async function figRedo(k,list,f){const F0=f.final||f.raw,ids=Object.keys(F0.show||{}).filter(id=>/^f\d/.test(id));if(!ids.length)return null;const u='畫面上這格的東西疊在一起：\n'+list.join('\n')+'\n\n老師這格說：'+String(F0.say||'')+'\n現在的內容：'+JSON.stringify({show:F0.show})+'\n\n把字縮短或減少東西，讓它不再重疊；內容、數字、編號、kind 不變。輸出完整的 JSON。';
    const o=figFull(await figAsk([{role:'user',content:u}],9000));if(!o||!o.show)return null;const sh=Object.assign({},F0.show);ids.forEach(id=>{if(o.show[id]&&o.show[id].kind===sh[id].kind)sh[id]=o.show[id];});for(const id of ids){if(await figDraw(sh[id]))return null;}return Object.assign({},F0,{show:sh});}
  /* ── 進度、備答：以前要 Sonnet 每段回報，現在它講完由 Haiku 對照清單記（bookRun）。Haiku 只記帳，不決定教什麼 ── */
  const BK_SYS='你是家教老師的助理，只記錄，不教課。老師剛講完一段，你對照內容清單記下教到哪裡，並替老師的問題準備好接話。只輸出一個 JSON（沒有其他文字）：\n{"got":[這段真的講完整的重點編號],"can":[學生剛才自己答對或用對的重點編號],"sec_done":true|false,"at":節號,"ans":["短答案"],"ok":"…","no":"…","hint":"…"}\n- got：老師這段有解釋清楚才算；只提到名字、或說等一下再講的不算。沒有就 []。\n- can：看學生剛說的話，是他自己說對的才算；只說好、嗯、懂了不算。沒有就 []。\n- sec_done：這一節列出的重點，加上這段教的，全部都教過了才 true。\n- at：有列大綱才寫。這段實際在教大綱的第幾節；看內容，不看目前記在哪一節。\n- 有「老師的問題」才寫 ans、ok、no、hint，照正確答案寫，不要自己改答案。\n  ans：答案是一個確定的數字或詞，才列 2～5 種他可能的說法（例如「七公尺」「七」）；要用說明的就 []。\n  ok：他答對時馬上接的一句，先說對，再用答案的內容補半句。no：他答錯時馬上接的一句，只提醒該看哪裡，不說出答案。hint：他說不知道時的提示，也不說出答案。各 25 字內、口語、不含問句、不用算式符號。';
  async function bookRun(a,sp){const pts=OL.pts&&!MAT.on&&OL.secs&&OL.cur<OL.secs.length?ptOf(OL.cur):[],owe=OL.pts&&!MAT.on&&OL.secs&&OL.cur>=OL.secs.length?OL.pts.map((p,i)=>Object.assign({n:i+1},p)).filter(p=>p.st===0):[],L=pts.concat(owe),ask=typeof sp.ask==='string'?sp.ask.trim():'';
    if(!L.length&&!ask)return;const stu=stuOf(a.q),pv=a.bkPrev||[];
    const u=(OL.secs&&!MAT.on?'大綱：'+OL.secs.map((x,i)=>(i+1)+'. '+x).join('；')+'\n目前記在第 '+(OL.cur+1)+' 節\n':'')+(L.length?'這一節的重點：\n'+L.map(p=>p.n+'. '+p.t+(p.st>0?'（之前教過）':'')).join('\n'):'（沒有清單，got、can 寫 []，sec_done 寫 false）')+(pv.length?'\n上一段教的：'+pv.map(n=>OL.pts&&OL.pts[n]?(n+1)+'. '+OL.pts[n].t:'').filter(Boolean).join('；'):'')+(a.bkAsk?'\n上一段老師問：'+a.bkAsk:'')+(stu?'\n學生剛說：「'+stu.slice(0,200)+'」'+(a.hkV==='ok'||a.rx&&a.rx.k==='ok'?'（判斷是答對）':a.hkV==='no'?'（判斷是答錯）':''):'')+
      '\n\n老師這段說：\n'+a.said.join('\n').slice(0,1800)+(ask?'\n\n老師的問題：'+ask+'\n正確答案：'+(sp.key||'（沒寫，ans 寫 []，ok、no 用不提到答案內容的一般說法）'):'');
    try{const t0=T(),r=await Claude.call({system:[{type:'text',text:BK_SYS}],messages:[{role:'user',content:u}],m:'claude-haiku-5-5',effort:'low',max_tokens:400,timeout:4000,task:'figbook'}),o=parseAll(String(r&&r.text||''));
      if(L.length){const ok=new Set(L.map(p=>p.n).concat(pv.map(n=>n+1)));sp.got=[].concat(o.got||[]).map(Number).filter(n=>ok.has(n));/* 一格最多算教完一個重點：以前一段三格就回報教完五點，整節被跳過 */sp.got=sp.got.slice(0,Math.max(1,a.said.length));const c=[].concat(o.can||[]).map(Number).filter(n=>ok.has(n));if(c.length)sp.can=c;if(pts.length)sp.sec_done=!!sp.sec_done||(o.sec_done===true&&pts.every(p=>p.st>0||sp.got.includes(p.n)));}
      if(ask)['ans','ok','no','hint'].forEach(k=>{if(sp[k]==null&&o[k]!=null)sp[k]=o[k];});/* 老師照他的話先講到後面的節：進度跟過去。只看到一次、而且這一節也有教到東西時先不動，連兩段都在同一節才換 */
      {const k=Number(o.at)-1,ahead=OL.secs&&!MAT.on&&Number.isInteger(k)&&k>OL.cur&&k<OL.secs.length&&a.jump==null;if(ahead&&(!(sp.got||[]).length||OL.ah===k)){ptSkip(OL.cur,k);tlog('大綱','老師已經教到第 '+(k+1)+' 節，進度跟上');OL.cur=k;OL.plT=Date.now();OL.ah=null;sp.sec_done=false;olDraw();}else OL.ah=ahead?k:null;}
      tlog('進度','記好了：教了 '+(sp.got||[]).join('、')+(sp.can?'；他會了 '+sp.can.join('、'):'')+'（'+((T()-t0)/1000).toFixed(1)+' 秒）');}
    catch(e){if(pts.length&&sp.got==null){const p=pts.find(p=>p.st===0);sp.got=p&&!/ask/.test('')?[p.n]:[];}log('MIX A','進度沒記成：'+String(e&&e.message||e).slice(0,40));}}
  /* ── 小台階（12/26）：Richard 上複變函數，老師剛講完 i 就跳到複數平面和 1+i。
     根因：沒有任何地方記「哪些東西介紹過了」，「不跳步」只是一句話。
     現在：選好路線就在背後把每一節拆成一階一階（一階一個新東西，寫明從前面哪裡接過來），一段只教一階；後面的階才會出現的名詞，這段的話、圖、題目用到就由程式擋下。localStorage mixa_steps=0 關 ── */
  const STON=()=>AR()&&LSG('mixa_steps')!=='0';
  const ST_ASK='只輸出一個 JSON 物件：{"list":[{"t":"節名","use":"這節要拿來當工具的舊觀念","can":"學完他能做什麼","k":[{"t":"這一階教什麼，4～18 字","new":["這一階第一次出現的名詞、符號、圖上的東西"],"from":"從哪裡接過來","gap":"手上的東西哪裡不夠用，所以需要它"}]}],"got":[老師已經講過的階]}\n這是給老師看的上課台階，學生看不到。學生當成第一次聽，規則：\n- 一節一個，節名和順序跟大綱一樣。每節 3～8 階，照順序走，前一階會了才上得去下一階。\n- 一階只有一個新東西。要用兩個還沒教過的東西才講得懂，就拆成兩階；連「這條線叫什麼、上面的點代表什麼」這種大人覺得不用講的，第一次出現也要自己一階。\n- from 寫前面哪一階的什麼（第一階寫生活裡本來就懂的）；gap 寫為什麼非往上不可，不能只寫「接著學」。\n- new 照老師會說出口的字寫，1～4 個，每個 2～8 字或一個符號；同一個東西只在第一次出現的那一階寫；日常用語不用寫。\n- 老師已經講過的內容也要排成階，並把編號寫進 got（所有節的 k 連著從 1 編號）；只提到名字、沒解釋的不算。\n例（只是示範細到什麼程度，跟這次的主題無關）：教斜率 → 「往右走一格」→「往上爬幾格」→「爬的格數除以走的格數，叫斜率」→「往下走是負的」→「曲線每一點都不一樣，所以只看一小段」。';
  async function stepRun(a){if(lsBusy||LSG('mixa_outline')==='0')return;lsBusy=1;const s0=OL.secs,sj=subjNow(),t0=T();try{const r=await Claude.call({system:sbSys(sbFixed(),'',matSys('')),messages:[{role:'user',content:'這堂課的大綱（路線「'+OL.name+'」）：\n'+OL.secs.map((x,i)=>(i+1)+'. '+x).join('\n')+(OL.cur?'\n現在在第 '+(OL.cur+1)+' 節。':'')+'\n\n老師剛才已經講了：\n'+(a.said.join('\n').slice(0,1500)||'（還沒講）')+'\n\n這次不用上課、不要寫 frames。'+ST_ASK}],m:S56,effort:'low',max_tokens:6000,timeout:60000,task:'figlist'});
      if(subjNow()!==sj||OL.secs!==s0||OL.pts)return;const o=parseAll(String(r&&r.text||''));if(!listTake(o.list,false))return;const G=[].concat(o.got||[]).map(n=>OL.pts[parseInt(n,10)-1]).filter(Boolean);G.slice(0,Math.max(1,a.said.length)).forEach(p=>{if(p.st===0){p.st=1;p.tr=1;}});tlog('大綱','台階排好了：'+OL.pts.length+' 階，第一段教了 '+G.length+' 階（'+((T()-t0)/1000).toFixed(1)+' 秒）');}
    catch(e){log('MIX A','台階沒排成：'+String(e&&e.message||e).slice(0,40));}finally{lsBusy=0;}}
  /* 這段教哪一階（他要快就兩階） */
  const hasSt=()=>STON()&&!!OL.pts&&OL.pts.some(p=>p.nw)&&!MAT.on;
  const stepNow=(k,fast)=>ptOf(k).filter(p=>p.st===0).slice(0,fast?2:1);
  /* 圖上、話裡有沒有這個詞：中文連著找；英文字母要是獨立的一個 */
  const hasW=(t,w)=>/^[α-ωΑ-Ω]$/.test(w)?symOf(String(t)).includes(w):/^[\x20-\x7eα-ωΑ-Ω²³]+$/.test(w)?new RegExp('(?<![A-Za-zα-ω])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![A-Za-zα-ω])').test(t):String(t).replace(/\s+/g,'').includes(w.replace(/\s+/g,''));
  /* 這段還不能出現的詞：後面的階才介紹的。學生自己說到、前面講過、節名路線名裡有的不算 */
  function banOf(k,stu,fast){if(!hasSt()||k>=OL.secs.length)return [];const now=stepNow(k,fast),ok=OL.pts.filter(p=>p.st>0||p.st===-1||now.some(q=>q.n===OL.pts.indexOf(p)+1)),okT=ok.map(p=>[p.t].concat(p.nw||[],p.from||'').join(' ')).concat(stu,subjNow(),OL.name,OL.secs[k]||'',HS.map(x=>x.said.join(' '))).join(' ; ');if(!now.length)return [];
    return [...new Set([].concat(...OL.pts.filter(p=>p.st===0&&!ok.includes(p)).map(p=>p.nw||[])))].filter(w=>(/^[\x20-\x7eα-ωΑ-Ω²³]+$/.test(w)||w.length>=2)&&!hasW(okT,w)).slice(0,24);}
  const PREV=/等一下|待會|等等|之後|下一(步|節|段)|後面|接下來|再過一會/;
  /* 這格從哪一句開始用到還沒教的東西：回傳前面可以留的話；沒有就 null。第 0 格第一句不擋（不然整段沒話說） */
  function stepAt(a,say,i){if(!(a.ban||[]).length||!say)return null;const S=String(say).match(/[^。！？!?；;]+[。！？!?；;]*/g)||[];for(let j=i?0:1;j<S.length;j++){if(PREV.test(S[j]))continue;const w=a.ban.find(w=>hasW(S[j],w));if(w){if(a.cutW!==w){a.cutW=w;tlog('台階','「'+w+'」還沒教，這段先停在前一步');}return {keep:S.slice(0,j).join('')};}}return null;}
  /* 用到還沒教的東西：從那裡收住，後面的格不要（後面都建立在它上面） */
  function stepF(a,f,i){if(!f||!(a.ban||[]).length)return f;if(a.cutN!=null&&i>=a.cutN)return null;const c=stepAt(a,f.say,i);if(!c)return f;a.cutN=i+(c.keep?1:0);return c.keep?Object.assign({},f,{say:c.keep}):null;}
  /* 收住之後（或題目本身用到還沒教的）：改問這一階 */
  const stepQ=a=>'先停在這裡。'+(a.stp&&a.stp[0]?'「'+a.stp[0].t+'」，用你自己的話說一次給我聽？':'剛剛這一步，用你自己的話說一次給我聽？');
  function stepAsk(a,q){if(!(a.ban||[]).length)return q;const w=q&&a.ban.find(w=>hasW(q,w));if(w&&a.cutN==null)tlog('台階','題目用到還沒教的「'+w+'」，換成問這一步');if(a.cutN==null&&!w)return q;a.qCh=1;return stepQ(a);}
  function stepEnd(a,sp){if(a.cutN==null&&!a.qCh)return;if(!a.askSaid){a.askSaid=stepQ(a);a.askQ=a.askSaid;a.qCh=1;}sp.ask=a.askSaid;sp.key=a.stp&&a.stp[0]?'說得出「'+a.stp[0].t+'」的意思就算對':'說得出剛剛那一步的意思就算對';['ans','ok','no','hint','sec_done'].forEach(k=>delete sp[k]);}
  /* 給老師的：這段教哪一階、怎麼鋪、哪些還不能用 */
  function stepTxt(k,job,no){const fast=PACE.v==='fast',N=stepNow(k,fast),L=ptOf(k),pv=L.filter(p=>p.st>0).pop(),ban=banOf(k,stuOf(job.req),fast);
    return '這段只教'+(N.length>1?'這兩階（他要快）':'這一階')+'：\n'+N.map(p=>p.n+'. '+p.t+((p.nw||[]).length?'｜新東西：'+p.nw.join('、'):'')+(p.from?'｜從這裡接過來：'+p.from:'')+(p.gap?'｜為什麼需要它：'+p.gap:'')).join('\n')+
      '\n照這個順序講，每一步都要說出口：手上有什麼 → 哪裡不夠用 → 所以有了這個新東西，它是什麼 → 在圖上指出來是哪裡、代表什麼 → 一個最小的例子。圖接著上一張往上加，不要換一張他沒看過的。最後的 ask 只考這一階，用前面的東西就答得出來。'+
      (ban.length?'\n後面的階才會介紹，這段的話、圖、題目都不能出現：'+ban.join('、')+'（程式會擋，寫了那裡之後就念不到）。':'')+
      (pv&&pv.st===1?'\n上一階「'+pv.t+'」他還沒自己答對過：他這次答錯、說不懂、或答非所問，就留在那一階把缺的補起來，不要往上。':'');}
  window.__mixStep=(ban,frames,ask)=>{const a={ban,stp:[{t:'這一步'}]};const out=frames.map((x,i)=>stepF(a,{say:x},i)).filter(Boolean).map(f=>f.say);return {out,ask:stepAsk(a,ask)};};   /* 測試用 */
  /* 內容清單：以前跟著第一段一起寫（拖慢那一段），現在選好路線就在背後另外請 Sonnet 列，同一份快取 */
  let lsBusy=0;async function listRun(a,mat){if(!mat&&STON())return stepRun(a);if(lsBusy||LSG('mixa_outline')==='0')return;lsBusy=1;const s0=OL.secs,sj=subjNow();try{const r=await Claude.call({system:sbSys(sbFixed(),'',matSys(mat?'講義':'')),messages:[{role:'user',content:(mat?'學生給的講義段落（編號. 標題｜在教什麼）：\n'+MAT.items.map((x,i)=>(i+1)+'. '+x.t+(x.c?'｜'+x.c:'')+(x.info?'（說明，不用排）':'')).join('\n'):'這堂課的大綱（路線「'+OL.name+'」）：\n'+OL.secs.map((x,i)=>(i+1)+'. '+x).join('\n'))+'\n\n這次不用上課、不要寫 frames。'+LISTR0(mat).replace(/^另外，在 JSON 的最後面（frames、ask 都寫完之後）加/,'只輸出一個 JSON 物件，裡面只有').replace(/這段教完了[\s\S]*$/,'')}],m:S56,effort:'low',max_tokens:3000,timeout:45000,task:'figlist'});
      if(subjNow()!==sj||(!mat&&OL.secs!==s0))return;const o=parseAll(String(r&&r.text||''));if((mat||!OL.pts)&&listTake(o.list,mat)&&mat){OL.plT=Date.now();olDraw();}}catch(e){log('MIX A','內容清單沒列成：'+String(e&&e.message||e).slice(0,40));}finally{lsBusy=0;}}
  /* ── 提早備好下一段：老師問完、學生在想的時候，先寫「他答對」的下一段，圖也先挑好；答對就直接用，答錯或說別的就丟掉重想。localStorage mixa_next=0 關 ── */
  /* 12/25 實測那堂課老師問了 5 題，他一題都沒答、都是接著問別的 → 每題都先寫下一段等於每題多付一份。改成：他答對過一次才開始備，有一次沒用到就停，等他再答對。 */
  let nxOn=0;let NX=null;const nxDrop=why=>{const p=NX;NX=null;if(!p)return;p.dead=true;p.a.dead=true;try{p.meta.abort&&p.meta.abort();}catch(e){}if(why)tlog('備好下一段',why);};
  function nxStart(a){if(!AR()||LSG('mixa_next')==='0'||!nxOn&&LSG('mixa_next')!=='1'||A!==a||!a.askSaid||!a.hk||a.wait||a.hang||OL.plans||a.cutK!=null)return;nxDrop();const an=(a.rxAns&&a.rxAns[0])||a.hk.key.slice(0,60);
    const job={req:'學生剛說：「'+an+'」（這是在回答老師剛剛問的：「'+a.askSaid+'」）。由你一邊畫一邊講這一段（每格的 say 會用老師的聲音念給學生聽）。他答對了，接著往下教。'};let P0,b;const sv=Object.assign({},MAT),sv2=Object.assign({},OL),ho=window.__hoDone&&window.__hoDone.told;DRY=true;
    try{b={q:job.req,frames:[],said:[],kids:[],nx:1,my:-1};P0=prep(job,b,a,String(a.h&&a.h.ctx||'')+'\n老師：'+a.said.join(' ')+'\n學生：'+an);}catch(e){P0=null;}finally{DRY=false;Object.assign(MAT,sv);Object.assign(OL,sv2);if(window.__hoDone)window.__hoDone.told=ho;}
    if(!P0||P0.img)return;const p=NX={prev:a,sj:subjNow(),t:T(),text:'',cb:null,meta:{},dead:false,bad:false,a:b,seen:0};
    p.p=Claude.call(Object.assign(reqOf(job,b,P0,S56,false),{meta:p.meta,onText:(d,t)=>{if(p.dead)return;p.text=String(t||'');p.cb&&p.cb(d,p.text);const s=scan(p.text);if(s.title)b.title=s.title;while(p.seen<s.frames.length){const f=stepF(b,s.frames[p.seen],p.seen);p.seen++;if(f)figFeed(b,f,-1);}}}));p.p.then(()=>{p.done=T();},()=>{p.bad=true;});tlog('備好下一段','他在想，先寫好答對時的下一段');}
  /* 他答了：程式或 Haiku 判斷答對就用備好的 */
  async function nxTake(a,prevA){const p=NX;NX=null;if(!p){if(a.rx&&a.rx.k==='ok')nxOn=1;else if(a.hkP)a.hkP.then(v=>{if(v==='ok')nxOn=1;});return null;}const no=w=>{p.dead=true;p.a.dead=true;try{p.meta.abort&&p.meta.abort();}catch(e){}nxOn=0;tlog('備好下一段','沒用到（'+w+'）');return null;};
    if(p.bad||p.prev!==prevA||p.sj!==subjNow()||T()-p.t>240000)return no('情況變了');let v=a.rx&&a.rx.k==='ok'?'ok':'';if(!v&&a.hkGo&&a.hkP)v=await Promise.race([a.hkP,new Promise(r=>setTimeout(()=>r('慢'),1100))]);
    if(v!=='ok')return no(v==='no'?'他答錯了':'他說的是別的');tlog('備好下一段','用上了，'+(p.done?'已經寫好 '+((T()-p.done)/1000).toFixed(0)+' 秒':'寫到一半'));if(p.a.title)a.title=p.a.title;a.ban=p.a.ban;a.stp=p.a.stp;return p;}
  /* Sonnet 寫完：記進度、備接話（Haiku），再照原本的流程收大綱。有問問題就先讓老師把問題念完，不等記帳 */
  async function arEnd(a,sp){stepEnd(a,sp);goTo(sp,a);await sayDone(a);const early=a.askSaid&&a.h&&sp.wait!==true&&sp.hangup!==true;if(early)try{a.h.end({ok:true,n:a.said.length,text:a.said.join(' ')+' '+a.askSaid,ask:a.askSaid});}catch(e){}
    if(sp.plans||sp.pick||sp.no_plan)return void(early?await bookRun(a,Object.assign(sp,{got:sp.got||[]})):0);
    const b=bookRun(a,sp);if(early)await b;else await Promise.race([b,new Promise(r=>setTimeout(r,2500))]);}
  function arList(a){if(!OLON()||OL.plans||(OL.noL||0)>=2)return;if(OL.secs&&!OL.pts)listRun(a,false);else if(!OL.secs&&!OL.pts&&MAT.items.length>1&&!MAT.on&&MAT.pin>=0&&!OL.skip)listRun(a,true);}
