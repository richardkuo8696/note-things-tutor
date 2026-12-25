// 真 AI 上課測試（12/22 夜）：Claude 真的打，聽寫／念稿用假的（出聲＝第一句送去念的時間，不含念稿服務約 0.3–0.6 秒）。
// NT_TEST_ANTHROPIC_KEY=… WHO=core|elem|bug|final PAGE=/abs/app-learn.html node night/real.js <題目 rc|math|chi|logic|bio> <輸出資料夾> ；VW/VH 視窗大小
// 帳本 LEDGER（預設 /mnt/project-files/night-1222/ledger.jsonl），超過 WHO 的額度或總額 US$10 就擋掉請求。沒有金鑰就不跑。DRY=1 走假回應試流程。
const {chromium}=require('playwright');const fs=require('fs');
const [,,CASE,OUT]=process.argv;const MODE='sonnet';const DRY=!!process.env.DRY,AK=process.env.NT_TEST_ANTHROPIC_KEY;if(!AK&&!DRY){console.error('沒有 NT_TEST_ANTHROPIC_KEY');process.exit(2);}
const CAPS={core:4,elem:2,bug:1,final:3},WHO=process.env.WHO;if(!CAPS[WHO]){console.error('WHO 要是 '+Object.keys(CAPS));process.exit(2);}
const LEDGER=process.env.LEDGER||'/mnt/project-files/night-1222/ledger.jsonl';
const PR={'claude-sonnet-5-6':[2,10,.1],'claude-sonnet-5-5':[2,10,.1],'claude-haiku-5-5':[.1,.5,.01],'claude-opus-5-5':[4,20,.2]};
const usd=(m,u)=>{const p=PR[m]||[4,20,.2],w=u.cache_creation_input_tokens||0,h=Math.min(w,(u.cache_creation||{}).ephemeral_1h_input_tokens||0);return((u.input_tokens||0)*p[0]+(w-h)*p[0]*1.25+h*p[0]*2+(u.cache_read_input_tokens||0)*p[2]+(u.output_tokens||0)*p[1])/1e6+((u.server_tool_use||{}).web_search_requests||0)*.01;};
let mine=0,hold=0;const led=()=>{let a=0,b=0;try{for(const l of fs.readFileSync(LEDGER,'utf8').split('\n')){if(!l)continue;const o=JSON.parse(l);a+=o.usd;if(o.who===WHO)b+=o.usd;}}catch(e){}return{all:a,who:b};};const base=led();
const room=()=>Math.min(10-base.all,CAPS[WHO]-base.who)-mine-hold;
const Q={rc:['請你教我 RC 相移振盪器的原理','請你教我RC相移振盪器的原理。'],
 math:['請你推導一次泰勒展開，從頭推給我看','請你推導泰勒展開，從頭推給我看。'],
 logic:['教我 D 型正反器怎麼記住一個位元','教我 D 型正反器怎麼記住一個位元。'],
 bio:['為什麼天空是藍色的','為什麼天空是藍色的？'],
 chi:['請你教我李白的將進酒在寫什麼','請你教我李白的〈將進酒〉在寫什麼。']}[CASE];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch({...(DRY?{}:{proxy:{server:process.env.HTTPS_PROXY}}),args:['--allow-file-access-from-files','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--ignore-certificate-errors']});
const ctx=await b.newContext({viewport:{width:+(process.env.VW||1280),height:+(process.env.VH||800)},permissions:['microphone'],ignoreHTTPSErrors:true});
await ctx.addInitScript(()=>{try{localStorage.setItem('nt_srv_sess',JSON.stringify({token:'x',exp:Date.now()+9e9}));localStorage.setItem('mic_sv','0');localStorage.setItem('mixa_autotopic','1');}catch(e){}});
const T0=Date.now();const calls=[];const errs=[];let asr=null;const tts=[];let tQ=0;const resp=[];
await ctx.route(/qwen-relay\.richardkuo8696\.workers\.dev/,async r=>{const u=r.request().url();const m=u.match(/\/claude\/(.*)$/);if(!m)return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});
 let bd={};try{bd=JSON.parse(r.request().postData()||'{}');}catch(e){}
 const orig=bd.model;if(MODE==='haiku'&&bd.model&&!/haiku/.test(bd.model)){bd.model='claude-haiku-5-5';if(!bd.thinking||bd.thinking.type==='between_tools')bd.thinking={type:'disabled'};if(bd.output_config&&/max|xhigh/.test(bd.output_config.effort||''))bd.output_config.effort='high';}
 if(MODE==='haiku'&&Array.isArray(bd.messages))bd.messages.forEach(m=>{if(Array.isArray(m.content))m.content=m.content.filter(c=>c.type!=='thinking'&&c.type!=='redacted_thinking');});
 const sys=JSON.stringify(bd.system||'');const k=bd.max_tokens===0?'warm':/科目分類|歸到左側/.test(sys)?'topic':/關鍵詞/.test(sys)?'kt':(bd.tools&&bd.tools.length)?'brain':/frames|分鏡|第 0 格/.test(sys)?'sbdraw':'other';
 const rec={t:(Date.now()-T0)/1000,k,orig,model:bd.model,stream:!!bd.stream};calls.push(rec);
 const est=((JSON.stringify(bd).length/2)*2.5+Math.min(bd.max_tokens||0,6000)*10)/1e6*(/haiku/.test(bd.model)?.05:1);
 if(DRY||room()<est){rec.blocked=!DRY;const j=JSON.stringify({content:[{type:'text',text:'{}'}],usage:{}});return DRY?r.fulfill({status:200,contentType:'application/json',body:j}):r.fulfill({status:402,contentType:'application/json',body:'{"error":{"message":"測試額度用完"}}'});}
 rec.est=est;hold+=est;
 try{const hd=Object.assign({},r.request().headers());delete hd['authorization'];delete hd['host'];hd['x-api-key']=AK;hd['anthropic-version']='2023-06-01';hd['anthropic-dangerous-direct-browser-access']='true';hd['content-type']='application/json';
  return r.continue({url:'https://api.anthropic.com/'+m[1],headers:hd,postData:JSON.stringify(bd)});
 }catch(e){rec.err=String(e);return r.fulfill({status:500,body:'{}'});}});
await ctx.routeWebSocket(/qwen-relay\.richardkuo8696\.workers\.dev\/ws/,ws=>{let me={task:null,id:null};
 ws.onMessage(m=>{if(typeof m!=='string')return;let j;try{j=JSON.parse(m);}catch(e){return;}const h=j.header||{};
  if(h.action==='run-task'){me.task=j.payload.task;me.id=h.task_id;if(me.task==='asr'){asr={ws,id:h.task_id};}
   ws.send(JSON.stringify({header:{event:'task-started',task_id:h.task_id},payload:{}}));}
  else if(h.action==='continue-task'&&me.task==='tts'){const txt=String(((j.payload||{}).input||{}).text||'');tts.push({t:(Date.now()-T0)/1000,txt});const n=Math.max(1,Math.round(txt.length*0.22*24000*2/4800));
   (async()=>{for(let i=0;i<n;i++){const a=new Uint8Array(4800);for(let k=0;k<4800;k+=2){const v=Math.round(Math.sin(k/7)*300);a[k]=v&255;a[k+1]=(v>>8)&255;}try{ws.send(Buffer.from(a));}catch(e){return;}await sleep(15);}})();}
  else if(h.action==='finish-task'){setTimeout(()=>{try{ws.send(JSON.stringify({header:{event:'task-finished',task_id:h.task_id},payload:{}}));}catch(e){}},me.task==='tts'?400:50);}});});
const p=await ctx.newPage();p.on('requestfinished',async rq=>{if(!/api\.anthropic\.com/.test(rq.url()))return;try{const bd=JSON.parse(rq.postData()||'{}');const res=await rq.response();const txt=(await res.body()).toString();const sys=JSON.stringify(bd.system||'');const k=bd.max_tokens===0?'warm':/科目分類|歸到左側/.test(sys)?'topic':/關鍵詞/.test(sys)?'kt':(bd.tools&&bd.tools.length)?'brain':/frames|分鏡|第 0 格/.test(sys)?'sbdraw':'other';const isS=txt.startsWith('event:')||/^data:/m.test(txt);let U={};try{if(isS){for(const l of txt.split('\n'))if(l.startsWith('data:')){const o=JSON.parse(l.slice(5));if(o.type==='message_start')U={...o.message.usage};if(o.type==='message_delta')U={...U,...o.usage};}}else U=JSON.parse(txt).usage||{};}catch(e){}const c=usd(bd.model,U);mine+=c;const rc=calls.find(x=>x.est&&!x.done&&x.k===k&&x.model===bd.model);if(rc){rc.done=1;hold-=rc.est;}fs.appendFileSync(LEDGER,JSON.stringify({at:new Date().toISOString(),who:WHO,case:CASE,k,model:bd.model,usd:+c.toFixed(6),u:U})+'\n');const us=[...txt.matchAll(/"usage":(\{[^{}]*(\{[^{}]*\}[^{}]*)?\})/g)].map(x=>{try{return JSON.parse(x[1])}catch(e){return null}}).filter(Boolean);resp.push({t:(Date.now()-T0)/1000,k,model:bd.model,status:res.status(),usage:us,out:(k==='sbdraw'||k==='brain'||k==='other')?txt.slice(0,300000):'',err:res.status()!==200?txt.slice(0,400):''});}catch(e){resp.push({err:String(e)})}});p.on('pageerror',e=>errs.push('PE '+e.message.slice(0,150)));
await p.goto('file://'+process.env.PAGE);await sleep(3500);
const S=async(txt,fin)=>{if(!asr)return;asr.ws.send(JSON.stringify({header:{event:'result-generated',task_id:asr.id},payload:{output:{sentence:{text:txt,sentence_end:!!fin,end_time:fin?1:null}}}}));};
const vb=await p.$('#vbtn');if(vb)await vb.click();await sleep(4000);
const sbState=()=>p.evaluate(()=>{const f=[...document.querySelectorAll('iframe')].find(f=>/engine/.test(f.src||''));try{const SB=f&&f.contentWindow.SB;return SB?{fi:SB.fi,n:SB.frames.length,say:(SB.frames[SB.fi]||{}).say||''}:null;}catch(e){return null}});
const shots=[];let last='';let firstFrame=null;
const watch=async(tag,ms,stopIdle)=>{const end=Date.now()+ms;let quiet=0;while(Date.now()<end){const s=await sbState();const key=s?s.n+':'+s.fi:'';
  if(s&&s.fi>=0&&key!==last){last=key;await sleep(900);const t=(Date.now()-T0)/1000;if(firstFrame===null)firstFrame=t-0.9;const fn=tag+'-'+String(shots.length).padStart(2,'0')+'.jpg';await p.screenshot({path:OUT+'/'+fn,type:'jpeg',quality:80});shots.push({fn,t,fi:s.fi,n:s.n,say:s.say});}
  const busy=await p.evaluate(()=>{const L=window.__triLive;return L?(performance.now()<L.playEnd)||(L.turn&&!L.turn.over):false});
  quiet=busy?0:quiet+1;if(stopIdle&&quiet>12)break;await sleep(400);}};
tQ=(Date.now()-T0)/1000;await S(Q[0],0);await sleep(600);await S(Q[1],1);
await watch('q',110000,true);
const tC=(Date.now()-T0)/1000;await S('好，繼續',0);await sleep(400);await S('好，繼續。',1);const ffBefore=shots.length;
await watch('c',90000,true);
const log=await p.evaluate(()=>(window.__triLog&&window.__triLog.lines||[]).map(x=>typeof x==='string'?x:JSON.stringify(x)));
const aft=(a,t)=>{const x=a.find(x=>x.t>t);return x?+(x.t-t).toFixed(2):null;};const sum={case:CASE,who:WHO,firstSay:aft(tts,tQ),firstFrame:firstFrame===null?null:+(firstFrame-tQ).toFixed(2),contSay:aft(tts,tC),contFrame:shots[ffBefore]?+(shots[ffBefore].t-.9-tC).toFixed(2):null,shots:shots.length,usd:+mine.toFixed(4),blocked:calls.filter(c=>c.blocked).length,bad:resp.filter(r=>r.status&&r.status!==200).map(r=>r.status+' '+r.err.slice(0,120)),errs:errs.length};console.log(JSON.stringify(sum));
fs.writeFileSync(OUT+'/result.json',JSON.stringify({sum,MODE,CASE,tQ,tC,firstFrame,firstTts:(tts.find(x=>x.t>tQ)||{}).t,tts,shots,calls,resp,errs,log},null,1));
console.log('done',MODE,CASE,'shots',shots.length,'calls',calls.length,'errs',errs.length);await b.close();})();
