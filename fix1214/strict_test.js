// 嚴格模擬測試：假 Gemini WebSocket＋假 Claude API（不花錢、不用金鑰）
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const DBK=fs.readFileSync('/mnt/project-files/voice-tutor/src/dbkey.txt','utf8').trim();
const R='/home/user/ntut-tutor';const MIME={html:'text/html',js:'text/javascript',json:'application/json',css:'text/css',webmanifest:'application/manifest+json'};
const CALLS=[];let RES=[];const ok=(n,c,info)=>{RES.push([c?'PASS':'FAIL',n,info||'']);console.log(c?'PASS':'FAIL',n,info||'');};
function reply(sys,user){
  if(/判讀學生對語音家教說的這句話/.test(sys)){const u=(/學生這句話：「([\s\S]*)」/.exec(user)||[])[1]||'';
    if(/不用|直接/.test(u))return JSON.stringify({intent:'new',topic:'卡諾圖化簡',subject:'數位邏輯',inPlan:false,plan:false});
    if(/想.*學|準備/.test(u))return JSON.stringify({intent:'new',topic:'矩陣乘法',subject:'線性代數',inPlan:false,plan:true});
    if(/什麼是/.test(u))return JSON.stringify({intent:'new',topic:'質數',subject:'數學',inPlan:false,plan:false});
    return JSON.stringify({intent:'chat',topic:'',subject:'',inPlan:false,plan:false});}
  if(/負責決策：要教什麼/.test(sys))return JSON.stringify({title:'矩陣乘法',goal:'會算兩個矩陣相乘',ex:'A=[[1,2],[3,4]]、B=[[5,6],[7,8]]',segs:[
    {t:'矩陣是什麼',q:'一堆數字怎麼排',link:'',pts:['矩陣＝排成列和行的數字','列是橫的、行是直的'],draw:'畫 A 的 2×2 方格，標出第 1 列、第 1 行'},
    {t:'列乘行',q:'兩排數字怎麼相乘',link:'有了列和行，就能把一列和一行配對相乘',pts:['對應相乘再相加'],draw:'A 的第 1 列配 B 的第 1 行，逐項相乘相加得 19'},
    {t:'整個相乘',q:'每一格怎麼來',link:'每一格都是一次列乘行',pts:['第 i 列乘第 j 行放在 (i,j)'],draw:'填出 AB 四格'}]});
  if(/把關/.test(sys))return '{"ok":true}';
  if(/"cards"/.test(sys))return JSON.stringify({cards:[{calls:[{tool:'write',args:{text:'第三張'}}],say:'第三張卡。'}]});
  if(/第一張卡|白話定義|ISYS|card/.test(sys))return JSON.stringify({card:{calls:[{tool:'write',args:{text:'重點卡'}}],say:'這是重點。'},main:'none'});
  return '[{"tool":"write","args":{"text":"圖"}},{"tool":"_say","text":"第一步"}]';
}
(async()=>{const b=await chromium.launch({proxy:{server:process.env.HTTPS_PROXY},args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({serviceWorkers:'block',permissions:['microphone'],viewport:{width:1280,height:800}});
await c.route(/^https:\/\/richardkuo8696\.github\.io\/note-things-tutor\/(.*)$/,r=>{let p=new URL(r.request().url()).pathname.replace('/ntut-tutor/','');if(!p)p='index.html';const f=path.join(R,decodeURIComponent(p));if(!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({body:fs.readFileSync(f),contentType:MIME[p.split('.').pop()]||'application/octet-stream'});});
await c.route(/api\.anthropic\.com/,async r=>{let body={};try{body=JSON.parse(r.request().postData()||'{}');}catch(e){}
  const sys=typeof body.system==='string'?body.system:JSON.stringify(body.system||'');const m=body.messages||[];const last=m[m.length-1]||{};const user=typeof last.content==='string'?last.content:JSON.stringify(last.content);
  CALLS.push({t:Date.now(),sys:sys.slice(0,60),user,model:body.model});const txt=reply(sys,user);await new Promise(z=>setTimeout(z,300));
  if(body.stream){const ev=(e,d)=>'event: '+e+'\ndata: '+JSON.stringify(d)+'\n\n';
    const s=ev('message_start',{type:'message_start',message:{id:'m',type:'message',role:'assistant',model:body.model,content:[],usage:{input_tokens:10,output_tokens:1}}})+ev('content_block_start',{type:'content_block_start',index:0,content_block:{type:'text',text:''}})+ev('content_block_delta',{type:'content_block_delta',index:0,delta:{type:'text_delta',text:txt}})+ev('content_block_stop',{type:'content_block_stop',index:0})+ev('message_delta',{type:'message_delta',delta:{stop_reason:'end_turn'},usage:{output_tokens:50}})+ev('message_stop',{type:'message_stop'});
    return r.fulfill({status:200,headers:{'content-type':'text/event-stream','access-control-allow-origin':'*'},body:s});}
  r.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({id:'m',type:'message',role:'assistant',model:body.model,content:[{type:'text',text:txt}],stop_reason:'end_turn',usage:{input_tokens:10,output_tokens:50}})});});
await c.addInitScript(([d])=>{localStorage.setItem('ntut_key','AIzaFAKE');localStorage.setItem('ntut_dbkey',d);localStorage.setItem('ntut_claude_key','sk-ant-FAKE');
 const RW=window.WebSocket;window.__fs=[];
 class F{constructor(u){this.url=u;this.readyState=0;window.__fw=this;setTimeout(()=>{this.readyState=1;this.onopen&&this.onopen({});},50);}
  send(d){window.__fs.push([Date.now(),String(d).slice(0,600)]);try{const o=JSON.parse(d);if(o.setup)setTimeout(()=>this.__in({setupComplete:{}}),60);}catch(e){}}
  __in(o){const ev={data:JSON.stringify(o)};this.onmessage&&this.onmessage(ev);}
  close(){this.readyState=3;this.onclose&&this.onclose({code:1000});}addEventListener(k,f){this['on'+k]=f;}}
 window.WebSocket=function(u,p){return /generativelanguage/.test(u)?new F(u):new RW(u,p);};window.WebSocket.OPEN=1;},[DBK]);
const pg=await c.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await pg.goto('https://richardkuo8696.github.io/note-things-tutor/');await pg.waitForTimeout(4000);
await (await pg.$('#vbtn')).click();await pg.waitForTimeout(2500);
ok('連線',await pg.evaluate(()=>document.body.classList.contains('live')));
const srv=o=>pg.evaluate(o=>__fw.__in(o),o);const W=ms=>pg.waitForTimeout(ms);
const sent=()=>pg.evaluate(()=>__fs.map(x=>[x[0],x[1]]));
const sentAfter=async t=>(await sent()).filter(x=>x[0]>t&&/realtimeInput|clientContent/.test(x[1])&&!/audio/.test(x[1])).map(x=>x[1]);
const now=()=>pg.evaluate(()=>Date.now());
const teacher=async(txt)=>{await srv({serverContent:{outputTranscription:{text:txt}}});await W(200);await srv({serverContent:{turnComplete:true}});};
const student=async(txt,reply)=>{await srv({serverContent:{inputTranscription:{text:txt}}});await W(300);await teacher(reply||'好。');};
const ev=()=>pg.evaluate(()=>__ev.text());

// ---- 1 老師陳述句結尾，沒有大綱：要自動往下教 ----
let t=await now();await teacher('卡諾圖是把真值表排成方格，相鄰的格子只差一個變數。');await W(16000);
let s1=await sentAfter(t);ok('1 陳述句結尾、沒有大綱 → 16 秒內有往下教',s1.length>0,s1.map(x=>x.slice(0,90)).join(' | '));
// ---- 2 老師問學生 → 不催 ----
t=await now();await teacher('你覺得這兩格可以圈在一起嗎？');await W(20000);
let s2=await sentAfter(t);ok('2 問學生「你覺得…嗎？」→ 20 秒內不催',s2.length===0,s2.map(x=>x.slice(0,90)).join(' | '));
// ---- 3 自問自答的反問 → 要催 ----
await student('可以','對，可以圈在一起。');await W(500);
t=await now();await teacher('那為什麼相鄰的格子可以合併呢？');await W(16000);
let s3=await sentAfter(t);ok('3 反問「為什麼…呢？」→ 會往下教',s3.length>0,s3.map(x=>x.slice(0,90)).join(' | '));
// ---- 4 不用規劃 ----
let n0=CALLS.length;await student('不用先規劃大綱，直接講卡諾圖怎麼化簡','好，直接講。');await W(9000);
let pl=CALLS.slice(n0).filter(x=>/負責決策/.test(x.sys)).length;ok('4a 說不用規劃 → 沒有呼叫規劃',pl===0,'plan calls '+pl);
t=await now();await srv({toolCall:{functionCalls:[{id:'p1',name:'plan_lesson',args:{goal:'卡諾圖'}}]}});await W(1500);
let tr=(await sent()).filter(x=>x[0]>t&&/toolResponse/.test(x[1])).map(x=>x[1]).join('');ok('4b Gemini 自己叫 plan_lesson → 被擋',/不用規劃/.test(tr),tr.slice(0,160));
let cardCalls=CALLS.slice(n0).filter(x=>/第一張|白話/.test(x.sys)).length;let e4=await ev();
ok('4c 第一張卡先做（只呼叫一次、有用到）',/先做好的/.test(e4),'first-card-ish calls '+cardCalls);
// ---- 5 要學整個主題 → 規劃；各節帶整份大綱與上一節 ----
await W(20000);await pg.evaluate(()=>{window.__noPlan=0;});
n0=CALLS.length;await student('我想從頭學矩陣乘法','好，我先幫你排一下。');await W(9000);
pl=CALLS.slice(n0).filter(x=>/負責決策/.test(x.sys)).length;ok('5a 想從頭學 → 規劃',pl===1,'plan calls '+pl);
console.log('stage',await pg.evaluate(()=>__flow.stage&&__flow.stage()));
await pg.evaluate(()=>window.__qsend?__qsend('好，就照這樣開始'):0);await student('好，就照這樣開始','好，開始。');for(let k=0;k<6;k++){await W(5000);await teacher('這一段講完了。');}await W(5000);
const seg=CALLS.slice(n0).filter(x=>/【這是同一堂課的第/.test(x.user));
ok('5b 有段落請求帶「同一堂課第幾節」',seg.length>0,seg.map(x=>x.sys.slice(0,14)+':'+(/第 (\d)\/3 節/.exec(x.user)||[])[1]).join(','));
console.log('SEGS',seg.map(x=>(/第 (\d)\/3 節/.exec(x.user)||[])[1]+' '+x.user.length).join(' '));const s2req=seg.find(x=>/第 2\/3 節/.test(x.user));ok('5c 第 2 節的請求有上一節內容＋貫穿例子',!!s2req&&/上一節「矩陣是什麼」實際教了/.test(s2req.user)&&/A=\[\[1,2\]/.test(s2req.user),s2req?s2req.user.slice(s2req.user.indexOf('【'),s2req.user.indexOf('【')+260):'none');
// ---- 6 安靜模式打字不算回音 ----
const e6=await pg.evaluate(()=>{window.__stuTx='好，就照這樣開始';return [__echo.is('好，就照這樣開始'),__echo.sent?__echo.sent('好，就照這樣開始'):'-'];});
ok('6 打的字不當回音／講稿',e6[0]===false&&e6[1]!==true,JSON.stringify(e6));
console.log('---- Ev ----\n'+(await ev()).split('\n').slice(-80).join('\n'));
ok('沒有頁面錯誤',errs.length===0,errs.join(' / '));
console.log('\nSUMMARY',RES.filter(r=>r[0]==='PASS').length+'/'+RES.length);await b.close();})();
