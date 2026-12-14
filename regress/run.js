// 上線前固定回歸測試（第 1 層：免金鑰）
// 假 Gemini WebSocket＋假 Claude API，在無頭瀏覽器跑 index.html。
// 只看「App 送出了什麼、畫面出現什麼」，不碰程式內部流程，改流程時測試不用跟著改。
// 用法：node regress/run.js            全部跑（約 4 分鐘）
//       node regress/run.js 1 3 5      只跑指定編號
// 結果：每項 PASS／FAIL／TODO，結尾 SUMMARY；有 FAIL 時結束碼 1。紀錄寫到 regress/out/。
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');const OUT=path.join(__dirname,'out');fs.mkdirSync(OUT,{recursive:true});
const ONLY=process.argv.slice(2).map(Number).filter(Boolean);const want=n=>!ONLY.length||ONLY.includes(n);
const DBKF='/mnt/project-files/voice-tutor/src/dbkey.txt';const DBK=fs.existsSync(DBKF)?fs.readFileSync(DBKF,'utf8').trim():'';
const MIME={html:'text/html',js:'text/javascript',json:'application/json',css:'text/css',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',mp3:'audio/mpeg'};
const RES=[];const mark=(st,n,info)=>{RES.push([st,n,info||'']);console.log(st.padEnd(4),n,info?'— '+String(info).slice(0,300):'');};
const ok=(n,c,info)=>mark(c?'PASS':'FAIL',n,info);const todo=(n,info)=>mark('TODO',n,info);

/* ---- 假 Claude：依系統提示判斷是哪一種請求 ---- */
let NEXTN=0;const CALLS=[];
function reply(sys,user){
  if(/繪圖引擎/.test(sys))return '[{"tool":"title","args":{"text":"測試圖"}},{"tool":"svg","args":{"svg":"<svg viewBox=\\"0 0 800 450\\"><g stroke=\\"blue\\" fill=\\"none\\" stroke-width=\\"3\\"><rect x=\\"300\\" y=\\"150\\" width=\\"200\\" height=\\"150\\"/></g><text x=\\"400\\" y=\\"235\\" font-size=\\"24\\" text-anchor=\\"middle\\">方塊 A</text></svg>"}},{"tool":"_say","text":"畫好了方塊 A"}]';
  if(/判斷老師這段話最後是不是在等學生回應/.test(sys)){   // 下一步判斷（Haiku）
    const said=(/老師剛講完的話：「([\s\S]*)」/.exec(user)||[])[1]||'';const stu=(/學生最近說的話：「([\s\S]*?)」/.exec(user)||[])[1]||'';
    const wait=/(^|[，。\s])(停|暫停|先不要講|先別講|讓我想一下)/.test(stu)||/(你覺得|你認為|換你|算算看|嗎|呢)[？?]?$/.test(said.trim());
    return JSON.stringify({wait,next:wait?'':'接著講第 '+(++NEXTN)+' 個重點，沿用同一個例子'});}
  if(/判讀學生對語音家教說的這句話/.test(sys))return JSON.stringify({intent:'chat',topic:'',subject:'',inPlan:false,plan:false});
  if(/負責決策：要教什麼/.test(sys))return JSON.stringify({title:'測試',goal:'測試',ex:'',segs:[{t:'一',q:'',link:'',pts:['a'],draw:'畫一個方塊'}]});
  if(/把關/.test(sys))return '{"ok":true}';
  if(/"cards"/.test(sys))return JSON.stringify({cards:[{calls:[{tool:'write',args:{text:'卡片'}}],say:'卡片。'}]});
  if(/第一張卡|白話定義|ISYS/.test(sys))return JSON.stringify({card:{calls:[{tool:'write',args:{text:'重點卡'}}],say:'這是重點。'},main:'none'});
  if(/安靜模式|4 個回應|四個回應/.test(sys))return JSON.stringify({opts:['好','再講一次','給我提示','下一個']});
  return '[{"tool":"write","args":{"text":"測試圖：方塊 A"}},{"tool":"_say","text":"第一步"}]';
}
async function routeClaude(r){let body={};try{body=JSON.parse(r.request().postData()||'{}');}catch(e){}
  const sys=typeof body.system==='string'?body.system:JSON.stringify(body.system||'');const m=body.messages||[];const last=m[m.length-1]||{};
  const user=typeof last.content==='string'?last.content:JSON.stringify(last.content);CALLS.push({t:Date.now(),sys:sys.slice(0,80),model:body.model});
  const txt=reply(sys,user);await new Promise(z=>setTimeout(z,300));
  if(body.stream){const ev=(e,d)=>'event: '+e+'\ndata: '+JSON.stringify(d)+'\n\n';
    const s=ev('message_start',{type:'message_start',message:{id:'m',type:'message',role:'assistant',model:body.model,content:[],usage:{input_tokens:10,output_tokens:1}}})+ev('content_block_start',{type:'content_block_start',index:0,content_block:{type:'text',text:''}})+ev('content_block_delta',{type:'content_block_delta',index:0,delta:{type:'text_delta',text:txt}})+ev('content_block_stop',{type:'content_block_stop',index:0})+ev('message_delta',{type:'message_delta',delta:{stop_reason:'end_turn'},usage:{output_tokens:50}})+ev('message_stop',{type:'message_stop'});
    return r.fulfill({status:200,headers:{'content-type':'text/event-stream','access-control-allow-origin':'*'},body:s});}
  r.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({id:'m',type:'message',role:'assistant',model:body.model,content:[{type:'text',text:txt}],stop_reason:'end_turn',usage:{input_tokens:10,output_tokens:50}})});}

/* ---- 假 Gemini Live：記下 App 送出的每一則，測試可從伺服器端推訊息 ---- */
const FAKE_WS=([dbk,quiet])=>{localStorage.setItem('ntut_key','AIzaFAKE');localStorage.setItem('ntut_claude_key','sk-ant-FAKE');if(dbk)localStorage.setItem('ntut_dbkey',dbk);
  if(quiet)localStorage.setItem('ntut_quiet','1');else localStorage.removeItem('ntut_quiet');
  const RW=window.WebSocket;window.__fs=[];window.__wsN=0;
  class F{constructor(u){this.url=u;this.readyState=0;window.__fw=this;window.__wsN++;setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen({});},50);}
    send(d){const s=String(d);window.__fs.push([Date.now(),s.length>800?s.slice(0,800):s,window.__wsN]);try{const o=JSON.parse(d);if(o.setup)setTimeout(()=>this.__in({setupComplete:{}}),60);}catch(e){}}
    __in(o){this.onmessage&&this.onmessage({data:JSON.stringify(o)});}
    __drop(code){this.readyState=3;this.onclose&&this.onclose({code:code||1006,reason:''});}
    close(){this.readyState=3;this.onclose&&this.onclose({code:1000,reason:''});}addEventListener(k,f){this['on'+k]=f;}removeEventListener(){}}
  window.WebSocket=function(u,p){return /generativelanguage/.test(u)?new F(u):new RW(u,p);};window.WebSocket.OPEN=1;window.WebSocket.CLOSED=3;};

async function page(b,quiet){
  const c=await b.newContext({serviceWorkers:'block',permissions:['microphone'],viewport:{width:1280,height:800}});
  await c.route(/^https:\/\/richardkuo8696\.github\.io\/ntut-tutor\/(.*)$/,r=>{let p=new URL(r.request().url()).pathname.replace('/ntut-tutor/','');if(!p)p='index.html';const f=path.join(ROOT,decodeURIComponent(p));if(!f.startsWith(ROOT)||!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({body:fs.readFileSync(f),contentType:MIME[p.split('.').pop()]||'application/octet-stream'});});
  await c.route(/api\.anthropic\.com/,routeClaude);
  await c.addInitScript(FAKE_WS,[DBK,quiet?1:0]);
  const pg=await c.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e).slice(0,200)));
  await pg.goto('https://richardkuo8696.github.io/ntut-tutor/');await pg.waitForTimeout(3500);
  const H={pg,errs,c,
    W:ms=>pg.waitForTimeout(ms),now:()=>pg.evaluate(()=>Date.now()),
    srv:o=>pg.evaluate(o=>__fw.__in(o),o),
    sent:()=>pg.evaluate(()=>__fs.map(x=>[x[0],x[1],x[2]])),
    /* App 送給老師的文字（催促、系統訊息、學生打字），不含聲音 */
    textAfter:async t=>(await H.sent()).filter(x=>x[0]>t&&/realtimeInput|clientContent/.test(x[1])&&!/"audio"/.test(x[1])).map(x=>x[1]),
    audioAfter:async t=>(await H.sent()).filter(x=>x[0]>t&&/"audio"/.test(x[1])).length,
    teacher:async txt=>{await H.srv({serverContent:{outputTranscription:{text:txt}}});await H.W(150);await H.srv({serverContent:{turnComplete:true}});},
    student:async txt=>{await H.srv({serverContent:{inputTranscription:{text:txt}}});await H.W(300);},
    board:()=>pg.evaluate(()=>{const s=document.querySelector('#stage'),r=document.querySelector('#cvRegs');return ((s&&s.textContent)||'')+'|'+((r&&r.textContent)||'')+'|'+(s?s.querySelectorAll('*').length:0);}),
  };
  return H;}
const short=a=>a.map(x=>x.replace(/^\{"realtimeInput":\{"text":"/,'').slice(0,70)).join(' ｜ ');

(async()=>{
const b=await chromium.launch({proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const T0=Date.now();
/* ===== 語音模式 ===== */
const V=await page(b,false);
await (await V.pg.$('#vbtn')).click();await V.W(2500);
const live=await V.pg.evaluate(()=>document.body.classList.contains('live'));
if(want(8)){const setup=(await V.sent()).find(x=>/"setup"/.test(x[1]));ok('8a 載入後能連線並送出設定',live&&!!setup,live?'':'body 沒有 live');}
if(want(1)){ // 不亂停：老師沒問問題就要被叫著往下教，連續 20 輪都不能放棄
  let miss=[];for(let k=1;k<=20;k++){const t=await V.now();await V.teacher('這是第 '+k+' 段講解，相鄰的格子只差一個變數，所以可以合併。');
    let got=[];for(let w=0;w<20&&!got.length;w++){await V.W(1000);got=await V.textAfter(t);}if(!got.length)miss.push(k);if(miss.length>=2)break;}
  ok('1 不亂停：沒問問題時連續 20 輪都會往下教',!miss.length,miss.length?'第 '+miss.join('、')+' 輪 20 秒內沒有往下教（老師會停住）':'20 輪都有');}
if(want(2)){ // 有問才等
  const t=await V.now();await V.teacher('你覺得這兩格可以圈在一起嗎？');await V.W(25000);const s=await V.textAfter(t);
  ok('2 有問才等：老師問學生問題，25 秒內不催',!s.length,short(s));
  await V.student('可以');await V.teacher('對，可以圈在一起。');await V.W(500);}
if(want(3)){ // 叫停會停
  await V.student('停');await V.teacher('好，我先停下來。');const t=await V.now();await V.W(40000);const s=await V.textAfter(t);
  ok('3a 叫停會停：說「停」之後 40 秒都不催老師',!s.length,short(s));
  await V.student('好，繼續');const t2=await V.now();await V.teacher('好，我們接著講卡諾圖的圈法，每一圈的格子數要是 2 的次方。');
  let got=[];for(let w=0;w<20&&!got.length;w++){await V.W(1000);got=await V.textAfter(t2);}
  ok('3b 學生說繼續後，老師講完又會往下教',got.length>0,got.length?'':'20 秒內沒有往下教');}
if(want(4)){ // 圖會出現
  const b0=await V.board();const t=await V.now();
  await V.srv({toolCall:{functionCalls:[{id:'d1',name:'claude_draw',args:{title:'測試',request:'畫一個方塊 A'}}]}});
  let b1=b0,sec=0;for(;sec<15&&b1===b0;sec++){await V.W(1000);b1=await V.board();}
  const tr=(await V.sent()).filter(x=>x[0]>t&&/toolResponse/.test(x[1]));
  if(process.env.DBG)console.log('EV',(await V.pg.evaluate(()=>window.__ev?__ev.text():'')).split('\n').slice(-15).join('\n'));ok('4a 圖會出現：要求畫圖後 15 秒內畫板有新東西',b1!==b0,b1!==b0?sec+' 秒':'畫板沒變');
  ok('4b 畫圖工具有回覆老師（老師不會卡住等）',tr.length>0,'');}
if(want(5)){ // 斷線後接著教
  await V.W(1000);const n0=await V.pg.evaluate(()=>__wsN);const t=await V.now();
  await V.pg.evaluate(()=>__fw.__drop(1006));let n1=n0;for(let w=0;w<10&&n1===n0;w++){await V.W(1000);n1=await V.pg.evaluate(()=>__wsN);}
  ok('5a 意外斷線（1006）會自動接回',n1>n0,'');
  let s=[];for(let w=0;w<10&&!s.length;w++){await V.W(1000);s=(await V.textAfter(t)).filter(x=>!/"setup"/.test(x));}
  ok('5b 接回後會叫老師接著教',s.length>0,short(s));}
if(want(7)){ // 不重複：90 秒內同一句提醒不重送
  const L=(await V.sent()).filter(x=>/realtimeInput"?:\{"text"/.test(x[1])||/"text":/.test(x[1])&&/realtimeInput/.test(x[1])).map(x=>[x[0],x[1]]);
  const dup=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++)if(L[j][1]===L[i][1]&&L[j][0]-L[i][0]<90000){dup.push(L[i][1]);break;}
  ok('7 不重複：同一則訊息 90 秒內沒有重送',!dup.length,short([...new Set(dup)]));}
if(want(8))ok('8b 語音模式全程沒有頁面錯誤',!V.errs.length,V.errs.join(' / '));
fs.writeFileSync(path.join(OUT,'voice-sent.json'),JSON.stringify(await V.sent(),null,1));
await V.c.close();

/* ===== 安靜模式 ===== */
if(want(6)||want(8)){
  const Q=await page(b,true);
  await Q.pg.evaluate(()=>window.__qsend&&__qsend('我想學卡諾圖'));let lv=false;for(let w=0;w<10&&!lv;w++){await Q.W(1000);lv=await Q.pg.evaluate(()=>!!(window.__qlive&&__qlive().live));}
  if(want(6)){ok('6a 安靜模式能連線',lv,'');
    await Q.teacher('好，我們開始。');const t=await Q.now();await Q.W(45000);const a=await Q.audioAfter(t);const drop=await Q.pg.evaluate(()=>__wsN);
    ok('6b 安靜模式：45 秒沒說話也會送保活聲音（不被 Google 當閒置切斷）',a>0,a+' 則聲音、連線 '+drop+' 次');}
  if(want(8))ok('8c 安靜模式全程沒有頁面錯誤',!Q.errs.length,Q.errs.join(' / '));
  await Q.c.close();}

/* ===== 還沒做的功能：先列著 ===== */
if(want(9))todo('9 老師問了問題、學生 5–10 分鐘沒回應或一直講無關內容 → 停止並保存','功能還沒做；做好後把這項改成真的檢查');

if(process.env.DBG)console.log(JSON.stringify(CALLS.map(x=>x.model+" "+x.sys),null,1));
await b.close();
const n=s=>RES.filter(r=>r[0]===s).length;const sum='SUMMARY PASS '+n('PASS')+'／FAIL '+n('FAIL')+'／TODO '+n('TODO')+'（'+((Date.now()-T0)/1000|0)+' 秒）';
console.log('\n'+sum);fs.writeFileSync(path.join(OUT,'result.txt'),RES.map(r=>r.join('\t')).join('\n')+'\n'+sum+'\n');
process.exit(n('FAIL')?1:0);})().catch(e=>{console.error(e);process.exit(2);});
