/* Note Things 實驗沙盒（lab.js）
   只給 sandbox/index.html 用：把「200 個點子」前 100 個（引擎與動畫）盡量全部加上去，每個一個開關，預設全開。
   不進正式版、不進商業版。開關存在 localStorage：lab_off_<編號>=1 關掉單一個；lab_all=0 全部關掉（等於原版）。
   所有量測寫在 window.__labM（測試台讀它）。 */
(function(){
'use strict';
const LG=k=>{try{return localStorage.getItem(k);}catch(e){return null;}},LS=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
/* ---------- 100 個點子：編號、名稱、狀態、說明 ----------
   狀態：on＝沙盒有實作；have＝正式版本來就有（沙盒沿用）；na＝瀏覽器沙盒做不到（要伺服器、別家模型或改產品），只列原因 */
const I=[
[1,'先骨架後細節','on','畫圖提示加一句：第一步只放主角，細節後面的步驟再出現'],
[2,'預測式預畫','on','老師講了 45 字還沒叫畫圖，就先在背景畫；老師真的叫畫圖且內容相近就直接用'],
[3,'本機模板直畫','on','函數圖（y=…）、真值表、二進位，本機直接產生場景，0 秒、不花錢'],
[4,'語意快取圖庫','on','畫好的圖存起來（兩字詞相似度 ≥0.8 算同一張），下次直接重播'],
[5,'雲端共享圖庫','na','要伺服器；沙盒用本機圖庫代替（4）'],
[6,'Claude 伺服器端對話','na','Message threads 是 beta，瀏覽器直連的格式未驗證'],
[7,'提示快取分層','have','正式版系統提示已經加 cache_control；沙盒只量命中率'],
[8,'只帶該科演員目錄','have','學科元件包已經按需載入'],
[9,'畫圖不思考（effort low）','have','正式版已是 effort low、thinking 關'],
[10,'逐演員串流上板','on','場景還沒寫到 steps 時，演員有 2 個就先上畫板（不等 steps）'],
[11,'壓縮輸出','on','要求 JSON 不換行、不縮排，少輸出 token'],
[12,'佔位卡','on','叫畫圖的同一瞬間，本機先放一張寫著重點的卡，正圖到了再換'],
[13,'Gemini 4 背景工具','have','show 已是 NON_BLOCKING＋SILENT'],
[14,'等待時回顧上一張','on','佔位卡加一行「剛才：上一張的標題」'],
[15,'雙抽搶快','on','每個主題的第一張圖同時發兩個請求，先出字的那個上板'],
[16,'預先連線','on','開頁就 preconnect 到兩家 API'],
[17,'選科目就預畫','on','老師換主題時，背景先畫一張主題總覽存進圖庫'],
[18,'大綱每節預畫','on','教學路線排好後，背景先畫前 3 節的第一張圖'],
[19,'擴散模型繪圖','na','要自架 GPU 伺服器'],
[20,'延遲儀表','on','實驗室面板記每張圖：來源、第一個畫面、完成、花費'],
[21,'約束排版','na','要改 Kinema 引擎核心；沙盒用 22 的本機修正代替'],
[22,'本機先修碰撞','on','檢查沒過時先在本機縮字、把文字移到側欄，過了就不必再問模型'],
[23,'語音同步高亮','on','老師講到畫面上某個字，那個字就閃一下'],
[24,'動畫速度跟語速','on','老師講得快，動畫播快一點（0.75–1.35 倍）'],
[25,'形變過渡','have','正式版已有「舊圖倒退擦掉、新圖一筆一筆畫出」'],
[26,'畫板歷史','on','面板列出這堂課畫過的每張圖，點一下重播'],
[27,'數值本機驗算','on','文字裡的「a 運算 b = c」本機重算，錯了就改；出現 0.00、NaN 記一筆'],
[28,'真值表本機算','on','併在 3：真值表一律用 truthtable 由引擎算'],
[29,'公式與圖同色','on','畫圖提示加一句：式子裡對應圖中物件的量，用同一個顏色標'],
[30,'截圖自我檢查','on','引擎有警告時，把圖截下來給 Haiku 看有沒有重疊、錯字（只記錄、不重畫）'],
[31,'同概念同色','on','同一個名稱整堂課用同一個顏色'],
[32,'語意版面','na','要改引擎核心'],
[33,'參數滑桿','on','圖上有 point／secant／vec 等可調參數時，面板出現滑桿可拖'],
[34,'3D 模板','have','已有 space3d'],
[35,'手寫描繪','have','Kinema 本來就先描邊再填色'],
[36,'圖說','on','每張圖下面一行圖說（老師要求的第一句）'],
[37,'這張不對','on','按一下記成壞例子並重畫'],
[38,'好圖當範例','on','按「這張很好」存起來，之後同科的圖提示裡附一個好例子'],
[39,'最小字級','on','文字 size 小於 13 的拉到 13'],
[40,'暫停倒帶','on','畫板下方：重播、暫停、0.5 倍、1 倍'],
[41,'三層記憶','on','由 43、44、47、50、51 組成'],
[42,'續接連線','have','正式版已有 sessionResumption 與 goAway 重連'],
[43,'釘住上傳內容','on','上傳的照片用 Haiku 抄成文字，整堂課（含重連）都帶著'],
[44,'結構化備忘','on','每 3 分鐘把主題、已畫、老師最後一句、學生最後一句塞回對話（不觸發回答）'],
[45,'重複偵測','on','老師這段跟前 20 段很像就提醒他往下教（60 秒最多一次）'],
[46,'記住問過的題','on','老師問過的題記下來，再問一樣的也提醒'],
[47,'概念掌握度','on','老師說「答對」「不對」就幫這個主題加減分，下次開場帶最弱的'],
[48,'錯題記憶','on','說「不對」時把題目和他的答案存起來'],
[49,'混合檢索','na','沙盒沒有筆記資料庫'],
[50,'時間記憶','on','記哪天學了什麼，開場告訴老師'],
[51,'下課整理','on','結束時用 Haiku 整理成下次開場白'],
[52,'規劃端壓縮','na','路線規劃是單次呼叫，用不到'],
[53,'概念圖譜','na','要另外建資料結構'],
[54,'手寫筆記進記憶','na','沙盒沒有筆記端'],
[55,'記憶頁','on','面板「記憶」分頁可看、可清'],
[56,'跨裝置同步','na','要伺服器'],
[57,'上下文用量條','on','面板顯示老師目前上下文 token（8000 會壓縮）'],
[58,'Haiku 10 萬門檻','on','每張圖的輸入 token 記下來，超過 10 萬警告'],
[59,'換千問語音','na','要另外串接與中轉'],
[60,'打字不連語音','have','無語音模式已不連 Live'],
[61,'沒講話不送音訊','na','會破壞 Gemini 自己的斷句判斷；成本估算見報告'],
[62,'換工具不破快取','na','畫圖呼叫沒有工具'],
[63,'批次半價','na','批次要幾分鐘到幾小時，不適合上課中'],
[64,'省點數模式','on','打開後關掉 2、15、17、18、30（預設關，因為跟預畫衝突）'],
[65,'每張圖花費','on','面板顯示'],
[66,'每小時成本警示','on','超過 NT$70／小時（約 US$2.2）面板變紅'],
[67,'圖庫命中不扣點','na','沙盒沒有點數'],
[68,'60 秒內同圖不重畫','on','跟 60 秒內畫過的要求相似度 ≥0.7，而學生沒開口，就不畫'],
[69,'一次講 20 秒內','on','老師提示詞加一句'],
[70,'上傳先壓縮','have','上傳已縮圖'],
[71,'級聯語音','na','要換整條語音架構'],
[72,'模型路由','na','沙盒只做手動切換（100）'],
[73,'前導語','on','提示詞：叫畫圖時先說一句「我畫給你看」，接著講'],
[74,'語意停頓','on','靜音判斷 1.1 秒改 1.5 秒（學生想事情時比較不會被搶話）'],
[75,'老師看得到畫面','on','每張圖畫好，截圖當影像送給老師'],
[76,'節奏自動調','on','提示詞：答對就加快、答錯就放慢換例子'],
[77,'每節小測','on','提示詞：每講完一小節問一題'],
[78,'本機 CAS 驗算','na','沙盒只做 27 的四則運算'],
[79,'批改二審','na','沙盒不測出題批改'],
[80,'不確定的值標虛線','on','畫圖提示加一句'],
[81,'閒置自動停','on','學生 6 分鐘沒開口就停下並存檔'],
[82,'挫折偵測','na','聽不到語氣'],
[83,'新名詞定義卡','on','畫圖提示：新名詞第一次出現就加一個小定義框'],
[84,'換個講法鍵','on','畫板下方一個鍵'],
[85,'自訂詞彙','na','Live 的轉錄不能給詞彙表'],
[86,'沿用學生符號','na','要讀筆記'],
[87,'主題後動作','on','提示詞：一個主題講完，自己決定小測、總結或下一節'],
[88,'事件回放','on','面板「歷史」可依序重播整堂課的圖'],
[89,'CI 回歸測試','na','repo 基礎建設，不是功能'],
[90,'夜間真模型測','na','同上'],
[91,'品質分數','on','每張圖記引擎警告數，面板算平均'],
[92,'錯誤回報','na','要伺服器'],
[93,'開關集中一頁','on','就是這個實驗室面板'],
[94,'斷網降級','on','畫圖失敗時從圖庫找最像的一張頂上'],
[95,'預快取元件包','have','已有 service worker'],
[96,'連線狀態燈','on','面板右上角的點'],
[97,'拆模組','na','重構，不是功能'],
[98,'A/B 實驗','on','就是 lab_all=0／1 與單項開關'],
[99,'首圖 1.5 秒目標','on','面板裡超過 1.5 秒的標紅'],
[100,'模型一鍵切換','on','面板可選畫圖模型（Haiku／Sonnet）']
];
const ST={};I.forEach(r=>ST[r[0]]=r[2]);
let LAB_GUARD=null;const LAB=window.LAB={I,enabled:LG('lab_all')!=='0'};
/* 實測後預設關掉的（有害）：83 定義小字害右側爆版、39 字最小 13 讓側欄超出、2 邊講邊預畫上課 7 分鐘白畫 40 張、一張都沒用上；在「100 個點子」分頁可再打開 */
const DEF_OFF=[83,39,2];LAB.defOff=DEF_OFF;
/* 正式版／商業版只開挑過的幾項：window.__labOnly=[…]（這時不顯示實驗室面板） */
const ONLY=Array.isArray(window.__labOnly)?window.__labOnly:null;LAB.only=ONLY;
LAB.on=n=>ONLY?(LAB.enabled&&ONLY.includes(n)):LAB.enabled&&ST[n]==='on'&&LG('lab_off_'+n)!=='1'&&!(DEF_OFF.includes(n)&&LG('lab_off_'+n)!=='0')&&!(LG('lab_save')==='1'&&[2,15,17,18,30].includes(n))&&!(n===64);
LAB.save=()=>LAB.enabled&&LG('lab_save')==='1';
const M=window.__labM={draws:[],claude:[],gem:{inText:0,inAudio:0,inImg:0,outText:0,outAudio:0,turns:0},events:[],t0:Date.now(),ctx:0};
const ev=(k,x)=>{M.events.push({t:+((Date.now()-M.t0)/1000).toFixed(1),k,x:String(x==null?'':x).slice(0,200)});if(M.events.length>800)M.events.shift();try{LAB.render&&LAB.render();}catch(e){}};LAB.ev=ev;
/* ---------- 工具 ---------- */
const nrm=t=>String(t||'').replace(/[\s，。、！？,.!?「」『』：:；;（）()$\\{}]/g,'');
const big=t=>{const o=new Set();for(let i=0;i+1<t.length;i++)o.add(t.slice(i,i+2));return o;};
/* 測試發現：兩字詞相似度把「串聯」和「並聯」當成 0.96 幾乎一樣，向量（embedding）也是 0.95 對 0.97 分不開 → 一律加「關鍵字護欄」：數字、英文代號、相反詞都要一樣才算同一張 */
const KEYS=t=>(String(t).match(/\d+(?:\.\d+)?|[A-Za-z]+\d*/g)||[]).map(x=>x.toLowerCase()).sort().join(',');
const PAIRS=['串','並','正','負','上升','下降','加速','減速','最大','最小','增加','減少','左','右','微分','積分','凸','凹','奇','偶','AND','OR','NAND','NOR','XOR','切線','割線','真值表','時序','靜','動','摩擦','光滑'];
const guard=(a,b)=>KEYS(a)===KEYS(b)&&PAIRS.every(w=>String(a).includes(w)===String(b).includes(w));LAB_GUARD=guard;
const sim=(a,b)=>{a=nrm(a);b=nrm(b);const A=big(a),B=big(b);if(!A.size||!B.size)return 0;let k=0;A.forEach(x=>{if(B.has(x))k++;});return 2*k/(A.size+B.size);};LAB.sim=sim;
const X=()=>window.__labX||{};
const V=()=>window.__v15||{};
const PRICE={'claude-haiku-5-5':{i:0.10,o:0.50,cr:0.01,cw:0.125},'claude-sonnet-5-5':{i:2,o:10,cr:0.10,cw:2.5}};
const usd=(m,u)=>{const p=PRICE[m]||PRICE['claude-haiku-5-5'];if(!u)return 0;let i=u.input_tokens||0,cr=u.cache_read_input_tokens||0,cw=u.cache_creation_input_tokens||0;const big100=(i+cr+cw)>100000?5:1;return big100*(i*p.i+cr*p.cr+cw*p.cw+(u.output_tokens||0)*p.o)/1e6;};
/* 16 預先連線 */
try{if(LAB.on(16))['https://api.anthropic.com','https://generativelanguage.googleapis.com'].forEach(h=>{const l=document.createElement('link');l.rel='preconnect';l.href=h;l.crossOrigin='anonymous';document.head.appendChild(l);});}catch(e){}
/* ---------- 量 Claude 用量（58、65、66） ---------- */
{const F0=window.fetch;window.fetch=async function(u,o){const url=String(u&&u.url||u);const r=await F0.apply(this,arguments);
  if(/api\.anthropic\.com\/v1\/messages/.test(url)){let model='',task=window.__labTask||'';try{model=JSON.parse(o.body).model;}catch(e){}
    try{r.clone().text().then(t=>{let us={};if(t.trim().startsWith('{')){try{const j=JSON.parse(t);us=j.usage||{};}catch(e){}}else for(const ln of t.split('\n')){if(!ln.startsWith('data:'))continue;try{const j=JSON.parse(ln.slice(5));if(j.type==='message_start'&&j.message&&j.message.usage)Object.assign(us,j.message.usage);else if(j.type==='message_delta'&&j.usage)Object.assign(us,j.usage);}catch(e){}}
      const c=usd(model,us);const inTok=(us.input_tokens||0)+(us.cache_read_input_tokens||0)+(us.cache_creation_input_tokens||0);M.claude.push({t:Date.now(),model,status:r.status,u:us,usd:c,inTok,task:window.__labTask||'draw'});
      if(LAB.on(58)&&inTok>100000)ev('成本','這次輸入 '+inTok+' token，超過 10 萬（單價變 5 倍）');}).catch(()=>{});}catch(e){}}
  return r;};}
LAB.cost=()=>{const c=M.claude.reduce((s,x)=>s+x.usd,0);const g=M.gem;const gu=(g.inText*0.75+g.inAudio*3+g.inImg*1+g.outText*4.5+g.outAudio*12)/1e6;return {claude:c,gemini:gu,total:c+gu,hours:(Date.now()-M.t0)/3600000};};
LAB.usage=u=>{try{const g=M.gem;g.turns++;(u.promptTokensDetails||[]).forEach(d=>{const n=d.tokenCount||0;if(d.modality==='AUDIO')g.inAudio+=n;else if(d.modality==='IMAGE'||d.modality==='VIDEO')g.inImg+=n;else g.inText+=n;});
  if(!(u.promptTokensDetails||[]).length)g.inText+=u.promptTokenCount||0;(u.responseTokensDetails||[]).forEach(d=>{const n=d.tokenCount||0;if(d.modality==='AUDIO')g.outAudio+=n;else g.outText+=n;});g.outText+=u.thoughtsTokenCount||0;M.ctx=u.promptTokenCount||M.ctx;}catch(e){}};
/* ---------- 圖庫（4、17、18、94）＋預畫（2） ---------- */
const CK='lab_cache';let CACHE=[];try{CACHE=JSON.parse(LG(CK)||'[]');}catch(e){CACHE=[];}
const cacheSave=()=>{try{LS(CK,JSON.stringify(CACHE.slice(-(ONLY?60:150))));}catch(e){CACHE=CACHE.slice(-60);try{LS(CK,JSON.stringify(CACHE));}catch(x){}}};
LAB.cacheFind=(req,th,vec)=>{let best=null,bs=0;CACHE.forEach(c=>{if(!guard(req,c.req))return;const s=vec&&c.v?cos(vec,c.v):sim(req,c.req);if(s>bs){bs=s;best=c;}});return bs>=(vec?0.9:th)?{c:best,s:bs}:null;};
const cos=(a,b)=>{let s=0,na=0,nb=0;for(let i=0;i<a.length&&i<b.length;i++){s+=a[i]*b[i];na+=a[i]*a[i];nb+=b[i]*b[i];}return na&&nb?s/Math.sqrt(na*nb):0;};
/* 向量：Gemini embedding（256 維，約 0.35 秒）。拿不到就退回兩字詞 */
const EMB={};LAB.embed=async t=>{t=String(t).slice(0,300);if(EMB[t])return EMB[t];const k=LG(window.__labGKey||'ntut_key');if(!k||k.length<10)return null;try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:embedContent',{method:'POST',headers:{'x-goog-api-key':k,'content-type':'application/json'},body:JSON.stringify({content:{parts:[{text:t}]},outputDimensionality:256})});const j=await r.json();const v=j&&j.embedding&&j.embedding.values;if(v){EMB[t]=v.map(x=>+x.toFixed(4));M.emb=(M.emb||0)+1;}return EMB[t]||null;}catch(e){return null;}};
LAB.cachePut=(req,spec,src)=>{if(!spec||!req)return;req=String(req).slice(0,300);CACHE=CACHE.filter(c=>!(guard(c.req,req)&&sim(c.req,req)>=0.95));const e={req,spec,src:src||'ai',t:Date.now()};CACHE.push(e);cacheSave();LAB.embed(req).then(v=>{if(v){e.v=v;cacheSave();}});};
LAB.cacheClear=()=>{CACHE=[];cacheSave();};
const PRE=[];/* {key,spec,t,why,p} */
const parseSpec=t=>{t=String(t||'');const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<=a)return null;try{return JSON.parse(t.slice(a,b+1));}catch(e){return null;}};
async function bgDraw(req,why){const x=X();if(!x.claude||!V().drawSys)return null;const p=(async()=>{window.__labTask='pre:'+why;try{const r=await x.claude({system:V().drawSys(req,null),messages:[{role:'user',content:'要講解的內容：'+req+'\n\n有語音老師在講解，畫面上不放字幕：steps 裡不要寫 caption，只寫 do。'+notes()}],m:drawModel(),effort:'low',max_tokens:3000,timeout:45000,task:'v15draw'});
    const s=parseSpec(r&&r.text);if(s&&x.check&&x.check(s,false,true))return null;return s;}catch(e){return null;}finally{window.__labTask='';}})();
  const e={key:req,why,t:Date.now(),p,spec:null};PRE.push(e);if(PRE.length>12)PRE.shift();p.then(s=>{e.spec=s;if(s)ev('預畫','好了（'+why+'）：'+String(s.title||req).slice(0,20));});ev('預畫','開始（'+why+'）：'+String(req).slice(0,30));return e;}
LAB.preFind=(req,th)=>{let best=null,bs=0;PRE.forEach(e=>{if(Date.now()-e.t>10*60000)return;if(KEYS(req)&&!KEYS(e.key).includes(KEYS(req)))return;const s=sim(req,e.key);if(s>bs){bs=s;best=e;}});return bs>=th?{e:best,s:bs}:null;};
/* ---------- 3 本機模板 ---------- */
const safeFn=src=>{let s=String(src).replace(/\s/g,'').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/²/g,'^2').replace(/³/g,'^3');if(!/^[0-9x+\-*/^().a-z]+$/.test(s))return null;if(/[a-wyz]/.test(s.replace(/sin|cos|tan|log|ln|exp|sqrt|abs|pi|e/g,'')))return null;
  const js=s.replace(/(\d)(x|\()/g,'$1*$2').replace(/\)(x|\d|\()/g,')*$1').replace(/x\(/g,'x*(').replace(/\^/g,'**').replace(/ln\(/g,'log(').replace(/\b(sin|cos|tan|log|exp|sqrt|abs)\(/g,'Math.$1(').replace(/\bpi\b/g,'Math.PI');
  try{const f=new Function('x','return '+js);f(1);return {f,kin:s};}catch(e){return null;}};
function tplPlot(req){const m=String(req).match(/(?:y|f\s*\(\s*x\s*\))\s*=\s*([0-9x+\-*/^().a-z×·÷²³\s]{1,30})/i);if(!m)return null;const fn=safeFn(m[1]);if(!fn)return null;
  let lo=1e9,hi=-1e9;for(let x=-4;x<=4;x+=0.05){const y=fn.f(x);if(isFinite(y)){lo=Math.min(lo,y);hi=Math.max(hi,y);}}if(!(hi>lo))return null;lo=Math.max(lo,-10);hi=Math.min(hi,10);const pad=Math.max(1,(hi-lo)*0.15);
  return {title:'$y='+fn.kin.replace(/\*/g,'')+'$ 的圖形',actors:[{id:'ax',type:'axes',x:[-4,4],y:[Math.floor(lo-pad),Math.ceil(hi+pad)]},{id:'f',type:'plot',fn:fn.kin,label:'$y='+fn.kin.replace(/\*/g,'')+'$',color:'blue'}],steps:[{do:[]}]};}
function tplTruth(req){if(!/真值表|truth\s*table/i.test(req))return null;const m=String(req).match(/(?:[A-Z]\s*=\s*)?([A-D(][A-D'’!+|&^·()\s]{2,30})/);if(!m)return null;const ex=m[1].replace(/’/g,"'").replace(/·/g,'').trim();const vars=[...new Set(ex.match(/[A-D]/g)||[])].sort();if(vars.length<1||vars.length>4)return null;
  return {title:'真值表：$F='+ex+'$',actors:[{id:'tt',type:'truthtable',vars,outputs:{F:ex}}],steps:[{do:[]}]};}
function tplBits(req){const m=String(req).match(/(\d{1,3})\s*(?:的|轉成|換成|化成)?\s*二進(?:位|制)/);if(!m)return null;const n=+m[1];if(n>255)return null;const b=n.toString(2).padStart(8,'0').split('').map(Number);
  return {title:n+' 的二進位',actors:[{id:'b',type:'bits',bits:b,weights:true},{id:'t',type:'text',text:n+' = '+n.toString(2)+'₂'}],steps:[{do:[]}]};}
LAB.template=req=>{for(const f of [tplTruth,tplPlot,tplBits]){const s=f(req);if(!s)continue;const x=X();if(x.check){const e=x.check(s,false,true);if(e){ev('模板','沒過檢查：'+String(e).slice(0,40));continue;}}return s;}return null;};
/* ---------- 畫圖提示的附加句（1、11、29、38、39、80、83） ---------- */
function notes(){let n='';
  if(LAB.on(1))n+='\n第一步只讓主角出現（座標軸、主要物件或主要的表），說明文字與細節放在後面的步驟才出現。';
  if(LAB.on(11))n+='\n輸出壓縮的 JSON：不要換行、不要縮排、不要多餘空白。';
  if(LAB.on(29))n+='\n式子裡如果有對應圖上物件的量（例如力、速度、某條線），在圖上和文字說明裡用同一個顏色。';
  if(LAB.on(80))n+='\n沒把握的數值不要寫死，寫成符號或加「約」。';
  if(LAB.on(83))n+='\n要求裡第一次出現的專有名詞，加一個短短的 text 寫它的定義（15 字內）。';
  if(LAB.on(38)){const g=goodFor();if(g)n+='\n\n參考一張學生覺得很好的圖（風格參考，不要照抄內容）：'+g;}
  return n;}
LAB.notes=notes;
const drawModel=()=>LAB.enabled&&LG('lab_model')==='sonnet'?'claude-sonnet-5-5':'claude-haiku-5-5';
/* ---------- 好圖／壞圖（37、38） ---------- */
const GOOD=()=>{try{return JSON.parse(LG('lab_good')||'[]');}catch(e){return [];}};
function goodFor(){const g=GOOD();if(!g.length)return '';const subj=String(V().subj||'');const c=g.filter(x=>!subj||x.subj===subj).slice(-1)[0]||g.slice(-1)[0];const s=JSON.stringify(c.spec);return s.length>2500?'':s;}
LAB.good=()=>{const r=LAB.cur;if(!r||!r.spec)return;const g=GOOD();g.push({subj:V().subj||'',req:r.req,spec:r.spec});LS('lab_good',JSON.stringify(g.slice(-8)));ev('好圖','存起來：'+String(r.spec.title||r.req).slice(0,20));};
LAB.bad=()=>{const r=LAB.cur;if(!r)return;let b=[];try{b=JSON.parse(LG('lab_bad')||'[]');}catch(e){}b.push({req:r.req,spec:r.spec,t:Date.now()});LS('lab_bad',JSON.stringify(b.slice(-20)));CACHE=CACHE.filter(c=>sim(c.req,r.req)<0.8);cacheSave();ev('壞圖','記下並重畫');
  try{V().draw({req:r.req+'\n（上一版學生說不對，換一種畫法，避開：'+String(r.spec&&r.spec.title||'').slice(0,30)+'）',edit:false});}catch(e){}};
/* ---------- 後處理（27、31、39）：每次上板前 ---------- */
const COL={};
LAB.post=spec=>{if(!LAB.enabled||!spec||!Array.isArray(spec.actors))return;
  spec.actors.forEach(a=>{if(!a||typeof a!=='object')return;
    if(LAB.on(39)&&+a.size>0&&+a.size<13)a.size=13;
    if(LAB.on(31)){const k=nrm(a.label||'');if(k&&k.length<=12){if(a.color){if(!COL[k])COL[k]=a.color;else if(COL[k]!==a.color){a.color=COL[k];}}else if(COL[k])a.color=COL[k];}}
    if(LAB.on(27))for(const key of ['text','tex','label']){if(typeof a[key]!=='string')continue;const s0=a[key];
      const s1=s0.replace(/(-?\d+(?:\.\d+)?)\s*([+\-×*\/÷])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)(?![\d.])/g,(all,p,op,q,r)=>{const A=+p,B=+q;let v=op==='+'?A+B:op==='-'?A-B:(op==='×'||op==='*')?A*B:B?A/B:NaN;if(!isFinite(v))return all;const d=(r.split('.')[1]||'').length;const vs=d?v.toFixed(d):(Math.abs(v-Math.round(v))<1e-9?String(Math.round(v)):String(+v.toFixed(3)));return Math.abs(+vs-+r)<1e-9?all:(p+' '+op+' '+q+' = '+vs);});
      if(s1!==s0){a[key]=s1;M.fix27=(M.fix27||0)+1;ev('驗算','改正：'+s0.slice(0,30)+' → '+s1.slice(0,30));}
      if(/(^|[^\d.])0\.00([^\d]|$)|NaN|undefined/.test(a[key])){M.bad27=(M.bad27||0)+1;ev('驗算','可疑數值：'+a[key].slice(0,30));}}});};
/* ---------- 22 本機修碰撞 ---------- */
LAB.localFix=(spec,err,check)=>{if(!LAB.on(22)||!spec||!/重疊|蓋到|壓到|穿過|超出|太擠|擁擠|太長/.test(err))return null;const s=JSON.parse(JSON.stringify(spec));let n=0;
  (s.actors||[]).forEach(a=>{if(!a)return;if((a.type==='text'||a.type==='formula'||a.type==='list')&&a.at){delete a.at;a.in='side';n++;}if(+a.size>14){a.size=Math.max(13,Math.round(a.size*0.85));n++;}});
  if(!n)return null;const e=check(s,true);if(e){M.fix22no=(M.fix22no||0)+1;return null;}M.fix22=(M.fix22||0)+1;ev('本機修正','重疊在本機修好（'+n+' 處），不用再問模型');return s;};
/* ---------- A（12/15 晚，Richard 同意）：沒過檢查不要整張重畫，本機修正後直接上畫板 ----------
   實測 biz 6 成的圖第一次沒過檢查（算式太長、標籤重疊、演員名稱寫錯），整張重畫多花 1.7–2.5 秒。
   這裡先在本機修：演員名稱照引擎建議改、太長的算式按等號拆成兩條、側欄文字移位縮小；
   修完嚴格檢查過就用；只剩小瑕疵（重疊、超出等警告）但引擎能畫，也直接用（速度優先）；真的畫不出來才交回重畫。 */
function splitTex(t){const parts=String(t).split('=');if(parts.length<=3)return null;const L=[];let cur=parts[0],n=0;for(let i=1;i<parts.length;i++){if(n>=2){L.push(cur);cur='='+parts[i];n=1;}else{cur+='='+parts[i];n++;}}L.push(cur);return L.length>1?L:null;}
function addRef(steps,id,ids){const walk=v=>{if(Array.isArray(v)){const i=v.indexOf(id);if(i>=0)v.splice(i+1,0,...ids);v.forEach(walk);return v;}if(v&&typeof v==='object'){for(const k in v){if(v[k]===id&&k!=='id')v[k]=[id,...ids];else walk(v[k]);}}return v;};walk(steps);}
LAB.quick=(spec,err,check)=>{if(!spec||!Array.isArray(spec.actors)||!err||/內容太少|沒有改|不是合法|格式錯誤/.test(err))return null;const s=JSON.parse(JSON.stringify(spec));let n=0;
  /* 演員名稱寫錯：「actors[1]：沒有「pointer」這種演員，是不是 point？」 */
  String(err).replace(/actors\[(\d+)\][^「]*沒有「([^」]+)」這種演員，是不是\s*([A-Za-z0-9_]+)/g,(m,i,bad,good)=>{const a=s.actors[+i];if(a&&a.type===bad){a.type=good;n++;}return m;});
  /* 算式太長：「eq 的算式太長會超出畫面」 → 按等號拆成兩條以上，步驟裡一起出現 */
  String(err).replace(/([A-Za-z0-9_\-]+) 的算式太長/g,(m,id)=>{const k=s.actors.findIndex(a=>a&&a.id===id);const a=s.actors[k];if(!a)return m;const key=a.tex!=null?'tex':(a.text!=null?'text':null);if(!key)return m;const L=splitTex(a[key]);
    if(!L){a.size=Math.max(0.7,(+a.size||1)*0.8);n++;return m;}a[key]=L[0];const ids=[];L.slice(1).forEach((t,j)=>{const b=JSON.parse(JSON.stringify(a));b.id=id+'_'+(j+2);b[key]=t;delete b.at;ids.push(b.id);s.actors.splice(k+1+j,0,b);});if(Array.isArray(s.steps))addRef(s.steps,id,ids);n++;return m;});
  /* 側欄、字太大（原本的 22） */
  (s.actors||[]).forEach(a=>{if(!a)return;if((a.type==='text'||a.type==='formula'||a.type==='list')&&a.at&&/超出|重疊|蓋到/.test(err)){delete a.at;a.in='side';n++;}if(+a.size>14){a.size=Math.max(13,Math.round(a.size*0.85));n++;}});
  if(!check(s,true)){M.fix22=(M.fix22||0)+1;ev('本機修正','修好 '+n+' 處，不重畫');return s;}
  if(!check(s,false,true)){M.quick=(M.quick||0)+1;ev('本機修正','剩小瑕疵，直接用不重畫（'+String(err).slice(0,30)+'）');return s;}
  return null;};
/* ---------- 12、14 佔位卡 ---------- */
function keyPhrase(req){let s=String(req||'').replace(/^(畫|請|幫我|用動畫|動畫)?(畫|展示|說明|講解|示範|呈現)?(一張|一個)?/,'').split(/[。，,；;\n]/)[0].trim();if(s.length>18)s=s.slice(0,18)+'…';return s||'下一張圖';}
function placeholder(req){const prev=LAB.cur&&LAB.cur.spec&&LAB.cur.spec.title;const A=[{id:'k',type:'text',text:'**'+keyPhrase(req).replace(/[*$]/g,'')+'**'}];if(LAB.on(14)&&prev)A.push({id:'p',type:'text',text:'剛才：'+String(prev).replace(/[*$]/g,'').slice(0,20),color:'grey'});return {title:'',actors:A,steps:[{do:[]}]};}
/* ---------- 主流程：老師叫 show ---------- */
let lastShows=[];LAB.cur=null;
function rec(req,src){const r={id:M.draws.length+1,req:String(req).slice(0,120),t0:Date.now(),src,first:null,done:null,ph:null,warn:null,usd:0,spec:null};M.draws.push(r);return r;}
/* 測試發現：__v15scene 不論成功都會把 V15.n 加一 → 圖庫那張掛不上時，正在畫的 AI 那張也被當成「舊的」丟掉，畫面只剩佔位卡。失敗就把號碼還回去。 */
function mountNow(spec){const v=V();const n0=v.n;let ok=false;try{if(window.__v15scene)ok=window.__v15scene(JSON.parse(JSON.stringify(spec)));}catch(e){}if(!ok&&v.n===n0+1){v.n=n0;M.mountFail=(M.mountFail||0)+1;ev('掛圖失敗','圖庫／模板那張掛不上，交回 AI');}return !!ok;}
LAB.show=job=>{const D=V().draw;if(!LAB.enabled)return D(job);const req=String(job.req||'');const now=Date.now();
  /* 68 */
  if(LAB.on(68)&&!job.edit){const st=(V().stu||{}).t||0;const dup=lastShows.find(s=>now-s.t<60000&&sim(s.req,req)>=0.7&&guard(s.req,req)&&st<s.t);if(dup){const r=rec(req,'略過(68)');r.first=r.done=0;ev('略過','60 秒內畫過相似的：'+req.slice(0,20));return;}}
  lastShows.push({req,t:now});lastShows=lastShows.slice(-10);
  if(!job.edit){
    /* 4 圖庫 */
    const h=LAB.on(4)&&LAB.cacheFind(req,0.8);if(h&&mountNow(h.c.spec)){const r=rec(req,'圖庫');r.first=r.done=Date.now()-now;r.spec=h.c.spec;LAB.cur=r;ev('圖庫','命中 '+h.s.toFixed(2)+'：'+req.slice(0,20));after(r);return;}
    /* 2、17、18 預畫 */
    if(LAB.on(2)||LAB.on(17)||LAB.on(18)){const p=LAB.preFind(req,0.4);if(p&&p.e.spec&&mountNow(p.e.spec)){const r=rec(req,'預畫('+p.e.why+')');r.first=r.done=Date.now()-now;r.spec=p.e.spec;LAB.cur=r;LAB.cachePut(req,p.e.spec,'pre');ev('預畫','用上 '+p.s.toFixed(2));PRE.splice(PRE.indexOf(p.e),1);after(r);return;}}
    /* 3 模板 */
    const t=LAB.on(3)&&LAB.template(req);if(t&&mountNow(t)){ev('模板',String(t.title).slice(0,24));
      /* 測試發現：「導數的幾何意義：割線變切線，y=x^2 在 x=1」被當成只畫函數圖 → 只有要求「就是畫這個函數／這張表」時才不叫 AI，其他情況模板只當佔位、AI 照畫 */
      if(nrm(req.replace(/(?:y|f\s*\(\s*x\s*\))\s*=\s*[0-9x+\-*/^().a-z×·÷²³\s]{1,30}/i,'').replace(/[A-D'’!+|&^·()]/g,'').replace(/畫出?|請|幫我|一下|的|圖形|圖|函數|曲線|真值表|二進[位制]|轉成|換成|是多少|表/g,'')).length<=2){const r=rec(req,'模板');r.first=r.done=Date.now()-now;r.spec=t;LAB.cur=r;LAB.cachePut(req,t,'tpl');after(r);return;}
      /* 測試發現：模板當佔位時原本另開一筆紀錄、永遠不會「完成」→ 改成跟 AI 同一筆，只記佔位用了模板 */
      job.__ph=Date.now()-now;job.__phk='模板';}
    /* 12 佔位卡 */
    else if(LAB.on(12)){if(mountNow(placeholder(req))){M.ph=(M.ph||0)+1;job.__ph=Date.now()-now;}}}
  const r=rec(req,'AI');if(job.__ph!=null){r.ph=job.__ph;r.phk=job.__phk||'佔位卡';}job.lab=r;job.req=req+notes();
  /* 4 的向量比對（約 0.35 秒）跟 AI 同時跑：命中就直接換上圖庫那張，AI 那張因為已經有更新的圖，引擎會自己丟掉（多花一張的錢，但不拖慢沒命中的時候） */
  if(LAB.on(4)&&!job.edit&&CACHE.some(c=>c.v))LAB.embed(req).then(v=>{if(!v||r.done!=null||Date.now()-r.t0>900)return;const h=LAB.cacheFind(req,0.9,v);if(h&&mountNow(h.c.spec)){r.src='圖庫(向量)';r.first=r.done=Date.now()-r.t0;r.spec=h.c.spec;r.hitS=h.s;LAB.cur=r;ev('圖庫','向量命中 '+h.s.toFixed(3)+'：'+req.slice(0,20));after(r);}});
  /* 15 每個主題的第一張：雙抽 */
  LAB.raceNext=LAB.on(15)&&(LAB.raceTopic!==(V().tpName||V().subj||''));if(LAB.raceNext)LAB.raceTopic=(V().tpName||V().subj||'');
  return D(job);};
LAB.race=(C,o)=>{o.m=o.m&&/sonnet/.test(o.m)?o.m:drawModel();if(!(LAB.enabled&&LAB.raceNext&&o.onText)){return C.call(o);}LAB.raceNext=false;let win=0;const mk=k=>C.call({...o,onText:(d,t)=>{if(!win)win=k;if(win===k)o.onText(d,t);}});
  const a=mk(1),b=mk(2);ev('雙抽','同時發兩個');return new Promise((res,rej)=>{let n=0,err=null;const fin=(k,p)=>p.then(r=>{if(!win)win=k;if(win===k)res(r);else if(++n>=2)res(r);}).catch(e=>{err=e;if(++n>=2||win===k)(win===k?rej:res)(e);});fin(1,a);fin(2,b);}).then(r=>{M.raceWin=(M.raceWin||[]).concat(win);return r;});};
LAB.done=(job,spec,first,t0)=>{const r=job&&job.lab;if(!r||/圖庫/.test(r.src))return;r.first=first||Date.now()-t0;r.done=Date.now()-t0;r.spec=spec;LAB.cur=r;if(LAB.on(4)||LAB.on(94))LAB.cachePut(r.req,spec,'ai');after(r);};
LAB.fail=(job,e)=>{const r=job&&job.lab;if(r)r.err=String(e&&e.message||e).slice(0,60);if(LAB.on(94)&&job&&!job.again){const h=LAB.cacheFind(r?r.req:job.req,0.45);if(h&&mountNow(h.c.spec)){ev('降級','畫圖失敗，用圖庫最像的一張');if(r){r.src+='→圖庫';r.done=Date.now()-r.t0;}return true;}}return false;};
/* 每張圖上板之後（30、36、75、91） */
function after(r){const K=window.Kinema;const spec=r.spec;if(!spec||!K)return;
  try{const bx=V().box?V().box():{w:900,h:500};const v=K.validate(JSON.parse(JSON.stringify(spec)),{width:bx.w,height:bx.h});r.warn=(v.errors||[]).length+(v.warnings||[]).length;r.wl=(v.errors||[]).concat(v.warnings||[]).slice(0,3);
    if(LAB.on(30)&&r.warn>0&&r.src==='AI')visCheck(r,spec,bx);}catch(e){}
  if(LAB.on(36))caption(r);
  if(LAB.on(75))sendFrame(spec);
  if(LAB.on(33))sliders(spec);
  try{LAB.render();}catch(e){}}
async function png(spec,w,h){const K=window.Kinema;try{const u=K.toPNG(JSON.parse(JSON.stringify(spec)),{width:w||800,height:h||450});return await new Promise(res=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0);res(c.toDataURL('image/jpeg',0.7).split(',')[1]);};im.onerror=()=>res('');im.src=u;});}catch(e){return '';}}
async function visCheck(r,spec,bx){const x=X();const d=await png(spec,Math.min(900,bx.w),Math.min(520,bx.h));if(!d||!x.claude)return;window.__labTask='vis';
  try{const a=await x.claude({system:'你是教學動畫的品質檢查員。只回 JSON：{"score":1到5,"issues":["…"]}。5＝乾淨正確；扣分項：文字重疊或壓線、字被切掉、數值或公式錯、圖和標題不符。',messages:[{role:'user',content:[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:d}},{type:'text',text:'這張圖要講的是：'+r.req}]}],m:'claude-haiku-5-5',effort:'low',max_tokens:300,timeout:30000,task:'lab'});
    const j=parseSpec(a&&a.text);if(j){r.vis=j.score;r.visIssues=(j.issues||[]).slice(0,3);ev('截圖檢查',j.score+' 分 '+(j.issues||[]).join('；').slice(0,60));}}catch(e){}finally{window.__labTask='';}}
LAB.png=png;
function sendFrame(spec){const x=X();const ws=x.ws&&x.ws();if(!ws||ws.readyState!==1)return;png(spec,768,432).then(d=>{if(!d)return;try{ws.send(JSON.stringify({realtimeInput:{video:{data:d,mimeType:'image/jpeg'}}}));M.frames=(M.frames||0)+1;ev('給老師看','送出畫面截圖');}catch(e){}});}
/* ---------- 36 圖說、40／84／37／38 按鈕列、33 滑桿 ---------- */
const css=document.createElement('style');css.textContent=
'#labCap{position:fixed;left:50%;transform:translateX(-50%);bottom:178px;z-index:7;max-width:70vw;font:500 14px/1.4 system-ui,sans-serif;color:var(--ink,#222);background:rgba(255,255,255,.86);border:1px solid rgba(0,0,0,.08);border-radius:10px;padding:4px 12px;pointer-events:none;transition:opacity .3s}'+
'#labBar{position:fixed;left:50%;transform:translateX(-50%);bottom:140px;z-index:7;display:flex;gap:6px;font:500 12px system-ui,sans-serif}#labBar button{border:1px solid rgba(0,0,0,.15);background:#fff;color:#111;border-radius:8px;padding:4px 9px;cursor:pointer}#labBar button:hover{background:#f2f2f2}'+
'#labSl{position:fixed;right:16px;bottom:140px;z-index:7;background:#fff;border:1px solid rgba(0,0,0,.12);border-radius:10px;padding:8px 10px;font:12px system-ui;display:none}#labSl.on{display:block}#labSl label{display:block;margin:2px 0}'+
'.labhl{animation:labhl 1.3s ease}@keyframes labhl{0%{filter:none}25%{filter:drop-shadow(0 0 6px #f5b301) drop-shadow(0 0 2px #f5b301)}100%{filter:none}}'+
'#labBtn{position:fixed;left:12px;bottom:12px;z-index:9999;border:0;border-radius:10px;background:#111;color:#fff;font:600 13px system-ui;padding:8px 12px;cursor:pointer}'+
'#labDot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#999;margin-left:6px;vertical-align:middle}'+
'#labP{position:fixed;left:12px;bottom:56px;z-index:9999;width:min(560px,94vw);max-height:74vh;overflow:auto;background:#fff;color:#111;border:1px solid #ddd;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.18);font:12.5px/1.45 system-ui,sans-serif;display:none}#labP.on{display:block}'+
'#labP .tb{display:flex;gap:4px;padding:8px;border-bottom:1px solid #eee;position:sticky;top:0;background:#fff}#labP .tb button{border:1px solid #ddd;background:#fff;border-radius:7px;padding:3px 9px;cursor:pointer}#labP .tb button.on{background:#111;color:#fff;border-color:#111}'+
'#labP .bd{padding:8px 10px}#labP table{border-collapse:collapse;width:100%}#labP td,#labP th{border-bottom:1px solid #f0f0f0;padding:3px 4px;text-align:left;vertical-align:top}#labP .st{font-size:11px;border-radius:5px;padding:0 5px}.st.on{background:#dff3e4}.st.have{background:#e3ecfb}.st.na{background:#eee;color:#777}#labP .red{color:#c62828;font-weight:600}';
document.head.appendChild(css);
function caption(r){let c=document.getElementById('labCap');if(!c){c=document.createElement('div');c.id='labCap';document.body.appendChild(c);}c.textContent=keyPhrase(r.req.replace(/\n[\s\S]*/,''));c.style.opacity='1';}
function bar(){if(document.getElementById('labBar')||!LAB.enabled)return;const b=document.createElement('div');b.id='labBar';const P=()=>{const g=X().lastKin&&X().lastKin();return g&&g.__kin;};
  const add=(n,t,f)=>{if(!LAB.on(n))return;const x=document.createElement('button');x.type='button';x.textContent=t;x.onclick=f;b.appendChild(x);};
  add(40,'重播',()=>{const p=P();if(p){p.seek(0);p.play();}});add(40,'暫停',()=>{const p=P();if(p){p.playing?p.pause():p.play();}});add(40,'0.5 倍',()=>{const p=P();if(p){p.speed=0.5;LAB.manualSpeed=Date.now();}});add(40,'1 倍',()=>{const p=P();if(p){p.speed=1;LAB.manualSpeed=0;}});
  add(37,'這張不對',()=>LAB.bad());add(38,'這張很好',()=>LAB.good());
  add(84,'換個講法',()=>{const ws=X().ws&&X().ws();if(ws&&ws.readyState===1){ws.send(JSON.stringify({realtimeInput:{text:'（學生按了「換個講法」：剛才那段他沒聽懂。換一個角度、用更簡單的例子重講，必要時呼叫 show 畫新的圖。）'}}));ev('換講法','送出');}});
  if(b.children.length)document.body.appendChild(b);}
function sliders(spec){let box=document.getElementById('labSl');if(!box){box=document.createElement('div');box.id='labSl';document.body.appendChild(box);}box.innerHTML='';
  const P=()=>{const g=X().lastKin&&X().lastKin();return g&&g.__kin;};const A=(spec.actors||[]).filter(a=>a&&a.id&&/^(point|tangent|secant|vec|area|riemann)$/.test(a.type)).slice(0,3);
  A.forEach(a=>{const k=a.type==='secant'?'h':a.type==='vec'?'vx':a.type==='area'?'to':a.type==='riemann'?'n':'a';const v0=+a[k]||(k==='n'?4:1);const lo=k==='n'?1:k==='h'?0.01:v0-4,hi=k==='n'?64:k==='h'?3:v0+4;
    const l=document.createElement('label');l.textContent=a.id+'.'+k+' ';const i=document.createElement('input');i.type='range';i.min=lo;i.max=hi;i.step=k==='n'?1:0.01;i.value=v0;i.oninput=()=>{const p=P();if(!p)return;try{const s=JSON.parse(JSON.stringify(p.scene&&p.scene.spec||spec));const t=s.actors.find(x=>x.id===a.id);if(t){t[k]=+i.value;p.load(s);p.seek(p.scene.duration||99);}}catch(e){}};l.appendChild(i);box.appendChild(l);});
  box.classList.toggle('on',A.length>0);}
/* ---------- 老師的話（2、23、24）、學生的話、回合結束（45、46、47、48） ---------- */
let saidBuf='',saidAll='',saidT=[],lastShowT=0;
LAB.said=t=>{if(!LAB.enabled||!t)return;saidBuf+=t;saidAll+=t;saidT.push({t:Date.now(),n:t.length});saidT=saidT.filter(x=>Date.now()-x.t<6000);
  /* 23 高亮 */
  if(LAB.on(23)){const g=X().lastKin&&X().lastKin();const tail=nrm(saidAll.slice(-24));if(g&&tail.length>=2){g.querySelectorAll('text,foreignObject div,span').forEach(e=>{if(e.children&&e.children.length>2)return;const w=nrm(e.textContent);if(w.length<2||w.length>10)return;if(tail.includes(w)&&!(e.__hl&&Date.now()-e.__hl<4000)){e.__hl=Date.now();const tg=e.closest('g')||e;tg.classList.remove('labhl');void tg.getBoundingClientRect();tg.classList.add('labhl');M.hl=(M.hl||0)+1;}});}}
  /* 24 語速 */
  if(LAB.on(24)&&!LAB.manualSpeed){const g=X().lastKin&&X().lastKin();const p=g&&g.__kin;const cps=saidT.reduce((s,x)=>s+x.n,0)/6;if(p&&cps>0.5){const sp=Math.max(0.75,Math.min(1.35,cps/5.5));p.speed=+sp.toFixed(2);}}
  /* 2 預測式預畫 */
  if(LAB.on(2)&&nrm(saidBuf).length>=45&&!(V().busy>0)&&Date.now()-lastShowT>4000&&!LAB.preBusy){const txt=saidBuf.slice(-200);saidBuf='';LAB.preBusy=true;bgDraw('老師正在講解：「'+txt+'」',  '預測').then(()=>{LAB.preBusy=false;});}};
LAB.showT=()=>{lastShowT=Date.now();saidBuf='';};
const TURNS=[],QS=[];let nudgeT=0,lastStuText='';
LAB.heard=t=>{lastStuText+=t;};
LAB.turn=(m,u,sc)=>{if(!LAB.enabled)return;const t=String(m||'').trim();if(u&&u.trim())lastStuText=u;
  if(sc&&sc.turnComplete&&t.length>=20){
    /* 45 重複 */
    if(LAB.on(45)){const best=TURNS.reduce((b,x)=>Math.max(b,sim(t,x)),0);if(best>=0.6){M.rep=(M.rep||0)+1;ev('重複','這段跟之前很像（'+best.toFixed(2)+'）');nudge('（系統：你剛才這段和前面講過的內容幾乎一樣。不要再重複，直接往下教新的內容。）');}}
    TURNS.push(t);if(TURNS.length>20)TURNS.shift();
    /* 46 問過的題 */
    if(LAB.on(46)){const qs=t.split(/(?<=[？?])/).filter(x=>/[？?]/.test(x)&&nrm(x).length>=8);qs.forEach(q=>{const d=QS.find(x=>sim(x,q)>=0.7);if(d){M.reQ=(M.reQ||0)+1;ev('重問','同一題又問了：'+q.slice(0,20));nudge('（系統：這題你剛才問過了，他也回答過。不要再問一樣的，往下教。）');}else QS.push(q);});}
    /* 47、48 */
    if(LAB.on(47)||LAB.on(48)){const tp=V().tpName||V().subj||'未分類';const mem=memGet();if(/^(答對|正確|沒錯|對了|很好|完全正確|太棒)/.test(t)&&LAB.on(47)){mem.mastery[tp]=(mem.mastery[tp]||0)+1;memSet(mem);}
      else if(/^(不對|錯了|不太對|差一點|再想想|不是喔|不是這樣)/.test(t)){if(LAB.on(47)){mem.mastery[tp]=(mem.mastery[tp]||0)-1;}if(LAB.on(48)){mem.wrong.push({d:new Date().toISOString().slice(0,10),tp,q:(TURNS[TURNS.length-2]||'').slice(-80),a:lastStuText.slice(-60)});mem.wrong=mem.wrong.slice(-20);}memSet(mem);ev('錯題','記一筆');}}}
  if(sc&&(sc.turnComplete||sc.interrupted))lastStuText='';};
function nudge(t){if(Date.now()-nudgeT<60000)return;const ws=X().ws&&X().ws();if(!ws||ws.readyState!==1)return;nudgeT=Date.now();try{ws.send(JSON.stringify({realtimeInput:{text:t}}));M.nudges=(M.nudges||0)+1;}catch(e){}}
/* ---------- 記憶（43、44、47、48、50、51、55） ---------- */
function memGet(){try{const m=JSON.parse(LG('lab_mem')||'{}');m.mastery=m.mastery||{};m.wrong=m.wrong||[];m.days=m.days||[];m.pins=m.pins||[];return m;}catch(e){return {mastery:{},wrong:[],days:[],pins:[]};}}
function memSet(m){LS('lab_mem',JSON.stringify(m));}LAB.memGet=memGet;LAB.memClear=()=>{LS('lab_mem','{}');ev('記憶','清除');};
LAB.sysAdd=()=>{if(!LAB.enabled)return '';const m=memGet();let s='';
  if(LAB.on(69))s+='\n- 一次講話不超過約 20 秒（大概 4 句），講完一段就停一下或問他一句。';
  if(LAB.on(73))s+='\n- 呼叫 show 的同時先說一句像「我畫給你看」的話，接著就往下講，不用等圖。';
  if(LAB.on(76))s+='\n- 他連續答對就加快、少講例子；答錯就放慢，換一個更簡單的例子。';
  if(LAB.on(77))s+='\n- 每講完一小節，問他一個小問題確認懂了再往下。';
  if(LAB.on(87))s+='\n- 一個主題講完時，自己判斷接小測驗、一句話總結，還是直接進下一節。';
  if(LAB.on(75))s+='\n- 你會收到畫面截圖（學生正在看的動畫）。照著畫面上的東西講，畫面上的式子要逐項說明。';
  const mem=[];if(LAB.on(50)&&m.days.length)mem.push('過去上課：'+m.days.slice(-5).map(d=>d.d+' '+d.tp).join('；'));
  if(LAB.on(47)){const w=Object.entries(m.mastery).filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]).slice(0,5).map(x=>x[0]);if(w.length)mem.push('比較弱的主題：'+w.join('、'));}
  if(LAB.on(48)&&m.wrong.length)mem.push('最近答錯：'+m.wrong.slice(-3).map(w=>w.tp+'（'+w.a.slice(0,20)+'）').join('；'));
  if(LAB.on(51)&&m.next)mem.push('上次結束時的整理：'+m.next.slice(0,300));
  if(LAB.on(43)&&m.pins.length)mem.push('學生上傳過的內容（全文，要記得）：\n'+m.pins.slice(-2).map(p=>p.text.slice(0,1500)).join('\n---\n'));
  if(mem.length)s+='\n\n關於這位學生（參考，不用一開場就全部講出來）：\n'+mem.join('\n');
  return s;};
LAB.setup=setup=>{if(!LAB.enabled)return;try{const p=setup.systemInstruction.parts[0];p.text+=LAB.sysAdd();}catch(e){}
  if(LAB.on(74)&&setup.realtimeInputConfig&&setup.realtimeInputConfig.automaticActivityDetection)setup.realtimeInputConfig.automaticActivityDetection.silenceDurationMs=1500;
  ev('連線','設定送出（系統提示 '+((setup.systemInstruction.parts[0].text||'').length)+' 字）');};
/* 43：盯著 V15.lastImg，新的上傳就抄成文字 */
let lastImgT=0;setInterval(async()=>{if(!LAB.on(43))return;const L=V().lastImg;if(!L||L.t===lastImgT)return;lastImgT=L.t;const x=X();if(!x.claude)return;window.__labTask='ocr';
  try{const r=await x.claude({system:'把圖片裡所有文字、題目、數字、單字一字不漏抄下來（繁體中文照抄、英文照抄），1500 字以內，不要解題、不要評論。',messages:[{role:'user',content:[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:L.data}},{type:'text',text:'抄下來。'}]}],m:'claude-haiku-5-5',effort:'low',max_tokens:1500,timeout:40000,task:'lab'});
    const t=String(r&&r.text||'').trim();if(t){const m=memGet();m.pins.push({t:Date.now(),text:t});m.pins=m.pins.slice(-4);memSet(m);ev('釘住上傳','抄成文字 '+t.length+' 字');ctxNote('（系統：學生剛上傳的內容全文如下，整堂課都要記得，不用回應這則：\n'+t.slice(0,1500)+'）');}}catch(e){}finally{window.__labTask='';}},2500);
function ctxNote(t){const ws=X().ws&&X().ws();if(!ws||ws.readyState!==1)return false;try{ws.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text:t}]}],turnComplete:false}}));M.notes=(M.notes||0)+1;return true;}catch(e){return false;}}
/* 44：每 3 分鐘結構化備忘 */
setInterval(()=>{if(!LAB.on(44))return;const v=V();const ws=X().ws&&X().ws();if(!ws||ws.readyState!==1||!(TURNS.length))return;const cov=(v.cov||[]).slice(-6).join('、');
  ctxNote('（系統備忘，不用回應：主題＝'+(v.tpName||v.subj||'未定')+'；已畫＝'+(cov||'無')+'；你最後說＝「'+String(TURNS[TURNS.length-1]||'').slice(-50)+'」；'+(v.board&&v.board.title?'畫面上＝「'+v.board.title+'」；':'')+(v.routeNote?v.routeNote().slice(0,200):'')+'）');ev('備忘','塞回對話');},180000);
/* 17、18：主題或路線一出現就預畫；50：記錄今天的主題 */
let seenTp='',seenRoute=null;setInterval(()=>{const v=V();const tp=v.tpName||v.subj||'';
  if(tp&&tp!==seenTp){seenTp=tp;if(LAB.on(50)){const m=memGet();const d=new Date().toISOString().slice(0,10);if(!m.days.some(x=>x.d===d&&x.tp===tp)){m.days.push({d,tp});m.days=m.days.slice(-30);memSet(m);}}
    if(LAB.on(17))bgDraw(tp+'：用一張圖總覽這個主題的核心概念（主角＋兩三個關鍵量）','主題');}
  if(LAB.on(18)&&v.route&&v.route!==seenRoute&&Array.isArray(v.route.secs)){seenRoute=v.route;v.route.secs.slice(0,3).forEach((s,i)=>setTimeout(()=>bgDraw((v.route.topic||tp)+'：'+s,'路線'+(i+1)),i*700));}},2000);
/* 51：結束時整理；81：閒置自動停 */
LAB.closed=async()=>{if(!LAB.on(51)||TURNS.length<3)return;const x=X();if(!x.claude)return;window.__labTask='sleep';
  try{const r=await x.claude({system:'整理一堂一對一家教課，給下一堂課的老師看。180 字內，條列：教到哪、學生懂了什麼、卡在哪、下次建議從哪開始。',messages:[{role:'user',content:'主題：'+(V().tpName||V().subj||'')+'\n老師最後幾段：\n'+TURNS.slice(-8).join('\n')}],m:'claude-haiku-5-5',effort:'low',max_tokens:500,timeout:30000,task:'lab'});
    const t=String(r&&r.text||'').trim();if(t){const m=memGet();m.next=t;memSet(m);ev('下課整理',t.slice(0,60));}}catch(e){}finally{window.__labTask='';}};
setInterval(()=>{if(!LAB.on(81))return;const v=V();const ws=X().ws&&X().ws();if(!ws||ws.readyState!==1)return;const st=(v.stu||{}).t||M.t0;if(Date.now()-st>6*60000&&!LAB.idleStop){LAB.idleStop=1;ev('閒置','學生 6 分鐘沒開口，停止');try{document.getElementById('vbtn').click();}catch(e){}}},15000);
/* ---------- 面板（20、26、55、57、65、66、88、91、93、96、99、100） ---------- */
let tab='dash';
LAB.render=()=>{const P=document.getElementById('labP');if(!P||!P.classList.contains('on'))return;const bd=P.querySelector('.bd');const c=LAB.cost();const ph=Math.max(c.hours,1/60);
  const dot=document.getElementById('labDot');
  if(tab==='ideas'){bd.innerHTML='<div style="margin-bottom:6px">總開關：<label><input type=checkbox id=labAll '+(LAB.enabled?'checked':'')+'> 沙盒功能全開（關掉＝原版）</label>　<label><input type=checkbox id=labSave '+(LG('lab_save')==='1'?'checked':'')+'> 64 省點數模式</label>　畫圖模型 <select id=labModel><option value=haiku>Haiku</option><option value=sonnet '+(LG('lab_model')==='sonnet'?'selected':'')+'>Sonnet</option></select></div><table><tr><th>#</th><th>點子</th><th>狀態</th><th>開</th></tr>'+
      I.map(r=>'<tr><td>'+r[0]+'</td><td><b>'+r[1]+'</b><br><span style="color:#666">'+r[3]+'</span></td><td><span class="st '+r[2]+'">'+({on:'已實作',have:'原本就有',na:'做不到'})[r[2]]+'</span></td><td>'+(r[2]==='on'&&r[0]!==64?'<input type=checkbox data-n="'+r[0]+'" '+(LAB.on(r[0])?'checked':'')+'>'+(DEF_OFF.includes(r[0])?' <span class=red>實測有害，預設關</span>':''):'')+'</td></tr>').join('')+'</table>';
    bd.querySelector('#labAll').onchange=e=>{LS('lab_all',e.target.checked?'1':'0');location.reload();};bd.querySelector('#labSave').onchange=e=>LS('lab_save',e.target.checked?'1':'0');bd.querySelector('#labModel').onchange=e=>LS('lab_model',e.target.value);
    bd.querySelectorAll('input[data-n]').forEach(i=>i.onchange=()=>LS('lab_off_'+i.dataset.n,i.checked?'0':'1'));return;}
  if(tab==='mem'){const m=memGet();bd.innerHTML='<p>老師記得的事（存在這台裝置）。<button id=labMc>全部清除</button>　<button id=labCc>清除圖庫（'+CACHE.length+' 張）</button></p><pre style="white-space:pre-wrap;font-size:11.5px">'+JSON.stringify({掌握度:m.mastery,答錯:m.wrong.slice(-5),上課紀錄:m.days.slice(-8),上次整理:m.next||'',上傳:m.pins.map(p=>p.text.slice(0,120))},null,1).replace(/</g,'&lt;')+'</pre>';bd.querySelector('#labMc').onclick=()=>{LAB.memClear();LAB.render();};bd.querySelector('#labCc').onclick=()=>{LAB.cacheClear();LAB.render();};return;}
  if(tab==='hist'){const H=M.draws.filter(d=>d.spec);bd.innerHTML='<p><button id=labRp>依序重播全部</button></p>'+H.map((d,i)=>'<div><button data-i="'+i+'">重播</button> '+String(d.spec.title||d.req).replace(/</g,'&lt;').slice(0,40)+' <span style="color:#888">'+d.src+'</span></div>').join('');
    bd.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>mountNow(H[+b.dataset.i].spec));bd.querySelector('#labRp').onclick=()=>{H.forEach((d,i)=>setTimeout(()=>mountNow(d.spec),i*4000));};return;}
  const D=M.draws;const ai=D.filter(d=>d.first!=null&&d.src!=='略過(68)');const avg=a=>a.length?(a.reduce((s,x)=>s+x,0)/a.length):0;const fv=ai.map(d=>d.ph!=null&&typeof d.ph==='number'?d.ph:d.first);
  const w=D.filter(d=>d.warn!=null);
  bd.innerHTML='<div>花費：Claude US$'+c.claude.toFixed(4)+'、語音 US$'+c.gemini.toFixed(4)+'，合計 <span class="'+(LAB.on(66)&&c.total/ph>2.2?'red':'')+'">每小時約 US$'+(c.total/ph).toFixed(2)+'</span>（'+(c.hours*60).toFixed(1)+' 分鐘）</div>'+
    '<div>老師上下文：'+(M.ctx||0)+' token <span style="display:inline-block;width:120px;height:7px;background:#eee;border-radius:4px;vertical-align:middle"><span style="display:block;height:7px;border-radius:4px;background:'+(M.ctx>7000?'#c62828':'#2e7d32')+';width:'+Math.min(100,(M.ctx||0)/80)+'%"></span></span>（8000 壓縮）</div>'+
    '<div>畫面第一次有東西：平均 '+(avg(fv)/1000).toFixed(2)+' 秒；圖完成：平均 '+(avg(ai.map(d=>d.done||0))/1000).toFixed(2)+' 秒；引擎警告平均 '+avg(w.map(d=>d.warn)).toFixed(2)+'</div>'+
    '<table><tr><th>#</th><th>要求</th><th>來源</th><th>第一個畫面</th><th>完成</th><th>警告</th><th>截圖分</th></tr>'+D.slice(-25).reverse().map(d=>{const f=d.ph!=null&&typeof d.ph==='number'?d.ph:d.first;return '<tr><td>'+d.id+'</td><td>'+d.req.replace(/</g,'&lt;').slice(0,34)+'</td><td>'+d.src+(d.ph&&typeof d.ph==='string'?'＋AI':'')+(d.err?' <span class=red>'+d.err+'</span>':'')+'</td><td class="'+(LAB.on(99)&&f>1500?'red':'')+'">'+(f==null?'…':(f/1000).toFixed(2))+'</td><td>'+(d.done==null?'…':(d.done/1000).toFixed(1))+'</td><td>'+(d.warn==null?'':d.warn)+'</td><td>'+(d.vis||'')+'</td></tr>';}).join('')+'</table>'+
    '<p style="color:#666">事件</p><div style="font-family:ui-monospace,monospace;font-size:11px">'+M.events.slice(-30).reverse().map(e=>e.t+'s ['+e.k+'] '+e.x.replace(/</g,'&lt;')).join('<br>')+'</div>';};
function panel(){if(ONLY||document.getElementById('labBtn'))return;const b=document.createElement('button');b.id='labBtn';b.type='button';b.innerHTML='實驗室<span id=labDot></span>';document.body.appendChild(b);
  const P=document.createElement('div');P.id='labP';P.innerHTML='<div class=tb><button data-t=dash class=on>儀表</button><button data-t=ideas>100 個點子</button><button data-t=hist>歷史</button><button data-t=mem>記憶</button></div><div class=bd></div>';document.body.appendChild(P);
  P.querySelectorAll('.tb button').forEach(x=>x.onclick=()=>{tab=x.dataset.t;P.querySelectorAll('.tb button').forEach(y=>y.classList.toggle('on',y===x));LAB.render();});
  b.onclick=()=>{P.classList.toggle('on');LAB.render();};
  setInterval(()=>{const d=document.getElementById('labDot');const ws=X().ws&&X().ws();if(d&&LAB.on(96))d.style.background=ws&&ws.readyState===1?'#2e7d32':ws?'#f9a825':'#999';},1000);}
const boot=()=>{panel();bar();};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
